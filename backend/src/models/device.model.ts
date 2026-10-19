import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { FieldValue, Timestamp } from 'firebase-admin/firestore'
import { firestore } from '../config/firebase.ts'
import type { TelemetryPayload } from '../validators/telemetry.schema.ts'
import { telemetryRecordId } from '../utils/telemetry.ts'
import type { Member } from '../types/member.ts'

const db = () => firestore()
const digest = (secret: string) => createHash('sha256').update(secret).digest('hex')
const matches = (left: string, right: string) => {
  const a = Buffer.from(left, 'hex')
  const b = Buffer.from(right, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function listDevices(member: Member) {
  const snapshot = await db().collection('devices').where('farmId', '==', member.farmId).get()
  return snapshot.docs
    .filter((doc) => member.role === 'admin' || member.assignedCowIds.includes(doc.data().cowId))
    .map((doc) => {
      const data = doc.data()
      return {
        id: doc.id,
        cowId: data.cowId,
        label: data.label,
        status: data.status,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() ?? null,
        lastSeenAt: data.lastSeenAt?.toDate?.()?.toISOString?.() ?? null,
        firmwareVersion: data.firmwareVersion ?? null,
      }
    })
}

export async function registerDevice(admin: Member, input: { cowId: string; label: string }) {
  const id = `CC-${randomBytes(6).toString('hex').toUpperCase()}`
  const secret = randomBytes(32).toString('base64url')
  const cow = db().doc(`farms/${admin.farmId}/cattle/${input.cowId}`)
  const device = db().doc(`devices/${id}`)
  await db().runTransaction(async (tx) => {
    const [cowDoc, deviceDoc] = await Promise.all([tx.get(cow), tx.get(device)])
    if (!cowDoc.exists) throw new Error('cow_not_found')
    if (deviceDoc.exists || cowDoc.data()?.deviceId) throw new Error('device_assigned')
    tx.create(device, {
      farmId: admin.farmId,
      cowId: input.cowId,
      label: input.label,
      status: 'active',
      credentialHash: digest(secret),
      createdAt: Timestamp.now(),
      createdBy: admin.uid,
      lastSeenAt: null,
      firmwareVersion: null,
    })
    tx.update(cow, { deviceId: id, collar: id })
  })
  return { id, cowId: input.cowId, label: input.label, status: 'active', credential: secret }
}

export async function revokeDevice(admin: Member, id: string) {
  const device = db().doc(`devices/${id}`)
  await db().runTransaction(async (tx) => {
    const snapshot = await tx.get(device)
    const data = snapshot.data()
    if (!data || data.farmId !== admin.farmId) throw new Error('not_found')
    const cow = db().doc(`farms/${admin.farmId}/cattle/${data.cowId}`)
    const cowDoc = await tx.get(cow)
    tx.update(device, { status: 'revoked', revokedAt: Timestamp.now(), revokedBy: admin.uid })
    if (cowDoc.exists && cowDoc.data()?.deviceId === id)
      tx.update(cow, { deviceId: FieldValue.delete(), collar: 'Unassigned' })
  })
}

export async function ingestTelemetry(
  deviceId: string,
  credential: string,
  payload: TelemetryPayload,
) {
  const device = db().doc(`devices/${deviceId}`)
  const snapshot = await device.get()
  const data = snapshot.data()
  if (
    !data?.credentialHash ||
    data.status !== 'active' ||
    !matches(data.credentialHash, digest(credential))
  )
    throw new Error('unauthorized')
  if ('firmware' in payload && payload.firmware.device_id !== deviceId)
    throw new Error('unauthorized')
  const now = Timestamp.now()
  const collected =
    payload.timeValid && payload.collectedAt
      ? Timestamp.fromDate(new Date(payload.collectedAt))
      : null
  if (payload.timeValid && (!collected || collected.toMillis() > now.toMillis() + 300_000))
    throw new Error('invalid_time')
  const root = db().doc(`farms/${data.farmId}/cattle/${data.cowId}`)
  const record = root.collection('telemetry').doc(telemetryRecordId(deviceId, payload))
  const latest = root.collection('latest').doc('state')
  const hourMeta = collected
    ? root.collection('hours').doc(String(Math.floor((collected.toMillis() - 1) / 3_600_000)))
    : null
  let duplicate = false
  await db().runTransaction(async (tx) => {
    const [liveDevice, previous, current] = await Promise.all([
      tx.get(device),
      tx.get(record),
      tx.get(latest),
    ])
    if (
      liveDevice.data()?.status !== 'active' ||
      !matches(liveDevice.data()?.credentialHash ?? '', digest(credential))
    )
      throw new Error('unauthorized')
    if (previous.exists) {
      duplicate = true
      return
    }
    const metadata = hourMeta ? await tx.get(hourMeta) : null
    const reading = {
      farmId: data.farmId,
      cowId: data.cowId,
      deviceId,
      bootId: payload.bootId,
      sequence: payload.sequence,
      collectedAt: collected,
      receivedAt: now,
      timeValid: payload.timeValid,
      sensors: payload.sensors,
      behavior: payload.behavior ?? null,
      device: payload.device,
      schemaVersion: payload.schemaVersion,
      firmware: 'firmware' in payload ? payload.firmware : null,
      qualityFlags: payload.timeValid ? [] : ['device_clock_invalid'],
      demo: false,
      dataOrigin: data.dataOrigin === 'SYNTHETIC' ? 'SYNTHETIC' : 'DEVICE',
    }
    tx.create(record, reading)
    const previousTime =
      current.data()?.collectedAt?.toMillis?.() ?? current.data()?.receivedAt?.toMillis?.() ?? 0
    const incomingTime = collected?.toMillis() ?? now.toMillis()
    const newerSequence =
      current.data()?.deviceId !== deviceId ||
      current.data()?.bootId !== payload.bootId ||
      payload.sequence > current.data()?.sequence
    if (
      newerSequence &&
      (collected || !current.data()?.collectedAt) &&
      incomingTime >= previousTime
    )
      tx.set(latest, reading)
    if (hourMeta)
      tx.set(hourMeta, { revision: (metadata?.data()?.revision ?? 0) + 1, updatedAt: now })
    tx.update(device, { lastSeenAt: now, firmwareVersion: payload.device.firmwareVersion })
  })
  return { status: duplicate ? 'duplicate' : 'stored', recordId: record.id }
}
