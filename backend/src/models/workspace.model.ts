import { firestore } from '../config/firebase.ts'
import type { Member } from '../types/member.ts'
import { canAccessCow } from '../utils/permissions.ts'
import { asIso, serializeLatest, serializePrediction } from '../utils/workspace.ts'

const db = () => firestore()
const formatTime = (value: any) => {
  const date = value?.toDate?.()
  return date
    ? new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Dhaka',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(date)
    : '--:--'
}

export async function readWorkspace(member: Member) {
  const farm = await db().doc(`farms/${member.farmId}`).get()
  if (!farm.exists) throw new Error('Farm is unavailable')
  const cattleDocs =
    member.role !== 'admin' && member.assignedCowIds.length === 0
      ? []
      : member.role === 'admin'
        ? (await db().collection(`farms/${member.farmId}/cattle`).get()).docs
        : (
            await db().getAll(
              ...member.assignedCowIds.map((id) => db().doc(`farms/${member.farmId}/cattle/${id}`)),
            )
          ).filter((doc) => doc.exists)
  const cattle = cattleDocs.map((doc) => ({ id: doc.id, ...doc.data() }))
  const alerts: any[] = []
  const notes: any[] = []
  const telemetryByCow: Record<string, any[]> = {}
  const latestByCow: Record<string, any> = {}
  const predictionsByCow: Record<string, any[]> = {}
  await Promise.all(
    cattleDocs.map(async (cow) => {
      const root = cow.ref
      const [latest, telemetry, alertDocs, noteDocs, predictionDocs] = await Promise.all([
        root.collection('latest').doc('state').get(),
        root.collection('telemetry').orderBy('collectedAt', 'desc').limit(24).get(),
        root.collection('alerts').orderBy('createdAt', 'desc').limit(50).get(),
        root.collection('veterinaryNotes').orderBy('createdAt', 'desc').limit(50).get(),
        root.collection('predictions').orderBy('windowEnd', 'desc').limit(12).get(),
      ])
      latestByCow[cow.id] = serializeLatest(latest.data())
      predictionsByCow[cow.id] = predictionDocs.docs.map((doc) =>
        serializePrediction(doc.id, doc.data()),
      )
      telemetryByCow[cow.id] = telemetry.docs
        .filter((doc) => doc.data().demo !== true)
        .reverse()
        .map((doc) => {
          const item = doc.data()
          return {
            time: formatTime(item.collectedAt ?? item.receivedAt),
            temperature: item.sensors?.ambientTemperatureC ?? null,
            activity: item.sensors?.motionIntensity ?? null,
            humidity: item.sensors?.humidityPercent ?? null,
            behavior: item.behavior?.label ?? null,
          }
        })
      alertDocs.docs.forEach((doc) => {
        const item = doc.data()
        if (item.demo === true) return
        alerts.push({
          id: doc.id,
          cowId: cow.id,
          cow: cow.data()?.name ?? cow.id,
          title: item.title ?? 'Alert',
          detail: item.detail ?? 'No additional detail',
          severity:
            item.severity === 'high' ? 'High' : item.severity === 'info' ? 'Info' : 'Warning',
          time: asIso(item.createdAt),
          status:
            item.status === 'resolved'
              ? 'Resolved'
              : item.status === 'acknowledged'
                ? 'Acknowledged'
                : 'Open',
        })
      })
      noteDocs.docs.forEach((doc) => {
        const item = doc.data()
        if (item.demo === true) return
        notes.push({
          id: doc.id,
          cowId: cow.id,
          cow: cow.data()?.name ?? cow.id,
          date: asIso(item.createdAt),
          author: item.author ?? 'Unknown',
          text: item.text ?? '',
          kind: item.kind ?? 'Observation',
        })
      })
    }),
  )
  return {
    farm: {
      id: farm.id,
      name: farm.data()?.name ?? farm.id,
      demo: farm.data()?.demo === true,
      environment: farm.data()?.environment === 'test' ? 'test' : 'production',
      dataOrigin: farm.data()?.dataOrigin ?? 'DEVICE',
    },
    user: {
      uid: member.uid,
      email: member.email,
      displayName: member.displayName,
      role: member.role,
    },
    cattle,
    alerts,
    notes,
    telemetryByCow,
    latestByCow,
    predictionsByCow,
  }
}

export async function createCow(member: Member, name: string) {
  if (member.role !== 'admin') throw new Error('forbidden')
  const ref = db().collection(`farms/${member.farmId}/cattle`).doc()
  const cow = {
    id: ref.id,
    farmId: member.farmId,
    name,
    tag: `CC-${ref.id.slice(0, 6).toUpperCase()}`,
    breed: 'Not specified',
    age: 'Not specified',
    collar: 'Unassigned',
    status: 'Monitoring',
    demo: false,
  }
  await ref.create(cow)
  return cow
}

export async function createNote(member: Member, cowId: string, text: string) {
  if (member.role === 'farmer' || !canAccessCow(member, cowId)) throw new Error('forbidden')
  const cow = db().doc(`farms/${member.farmId}/cattle/${cowId}`)
  if (!(await cow.get()).exists) throw new Error('not_found')
  const ref = cow.collection('veterinaryNotes').doc()
  await ref.create({
    text,
    author: member.displayName,
    authorUid: member.uid,
    kind: 'Observation',
    createdAt: new Date(),
    demo: false,
  })
  return { id: ref.id }
}

export async function updateAlert(member: Member, cowId: string, alertId: string, status: string) {
  if (!canAccessCow(member, cowId)) throw new Error('forbidden')
  const ref = db().doc(`farms/${member.farmId}/cattle/${cowId}/alerts/${alertId}`)
  if (!(await ref.get()).exists) throw new Error('not_found')
  await ref.update({ status, updatedAt: new Date(), updatedBy: member.uid })
}

export async function readCowLive(member: Member, cowId: string) {
  if (!canAccessCow(member, cowId)) throw new Error('forbidden')
  const root = db().doc(`farms/${member.farmId}/cattle/${cowId}`)
  const [state, prediction] = await Promise.all([
    root.collection('latest').doc('state').get(),
    root.collection('latest').doc('prediction').get(),
  ])
  return {
    latest: serializeLatest(state.data()),
    prediction: serializePrediction(
      prediction.data()?.predictionId ?? prediction.id,
      prediction.data(),
    ),
  }
}
