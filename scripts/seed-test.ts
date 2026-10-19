import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { adminAuth, firestore } from '../backend/src/config/firebase.ts'
import app from '../backend/src/app.ts'
import { evaluateCow } from '../backend/src/services/prediction.service.ts'
import { generatedTelemetry, testFarmId, testCowId, testDeviceId } from './test-data.ts'

export function assertTestEnvironment() {
  if (
    !process.env.FIREBASE_PROJECT_ID?.startsWith('demo-') ||
    process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8080' ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099'
  )
    throw new Error(
      'Seeding is restricted to the isolated local demo-* emulator project. Never use production .env.',
    )
  if (
    !process.env.TEST_DEVICE_SECRET ||
    !process.env.TEST_ADMIN_PASSWORD ||
    !process.env.TEST_ADMIN_EMAIL
  )
    throw new Error('Run npm run test:env first and load .env.test')
}
export async function seedTest() {
  assertTestEnvironment()
  const db = firestore(),
    farm = db.doc(`farms/${testFarmId}`),
    root = db.doc(`farms/${testFarmId}/cattle/${testCowId}`)
  const anchor = Math.floor((Date.now() - 300_000) / 3_600_000) * 3_600_000
  const end = await db.runTransaction(async (tx) => {
    const existing = await tx.get(farm)
    if (existing.exists) {
      if (existing.data()?.seedVersion !== 1 || existing.data()?.environment !== 'test')
        throw new Error('Existing workspace is not this test seed')
      return existing.data()!.anchorEnd as number
    }
    tx.create(farm, {
      name: 'Cattle Check Research',
      environment: 'test',
      dataOrigin: 'SYNTHETIC',
      seedVersion: 1,
      anchorEnd: anchor,
    })
    tx.create(root, {
      id: testCowId,
      farmId: testFarmId,
      name: 'Willow',
      tag: 'CC-T01',
      breed: 'Sahiwal cross',
      age: '4 years',
      collar: testDeviceId,
      deviceId: testDeviceId,
      status: 'Monitoring',
      dataOrigin: 'SYNTHETIC',
    })
    tx.create(db.doc(`devices/${testDeviceId}`), {
      farmId: testFarmId,
      cowId: testCowId,
      label: 'Research collar',
      status: 'active',
      dataOrigin: 'SYNTHETIC',
      credentialHash: createHash('sha256').update(process.env.TEST_DEVICE_SECRET!).digest('hex'),
    })
    return anchor
  })
  const uid = 'cc-test-admin'
  try {
    await adminAuth().getUser(uid)
  } catch (error: any) {
    if (error.code !== 'auth/user-not-found') throw error
    await adminAuth().createUser({
      uid,
      email: process.env.TEST_ADMIN_EMAIL,
      password: process.env.TEST_ADMIN_PASSWORD,
      displayName: 'Research Admin',
    })
  }
  const batch = db.batch()
  batch.set(db.doc(`users/${uid}`), {
    farmId: testFarmId,
    role: 'admin',
    displayName: 'Research Admin',
  })
  batch.set(db.doc(`farms/${testFarmId}/members/${uid}`), {
    active: true,
    role: 'admin',
    assignedCowIds: [testCowId],
  })
  await batch.commit()
  let stored = 0,
    duplicates = 0
  for (const payload of generatedTelemetry(end)) {
    const response = await app.request('/api/v1/device/telemetry', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Device-ID': testDeviceId,
        Authorization: `Bearer ${process.env.TEST_DEVICE_SECRET}`,
      },
      body: JSON.stringify(payload),
    })
    if (!response.ok)
      throw new Error(`Telemetry failed: ${response.status} ${await response.text()}`)
    const result = (await response.json()) as { status: string }
    result.status === 'stored' ? stored++ : duplicates++
    if ((stored + duplicates) % 720 === 0)
      console.log(`Processed ${stored + duplicates}/2160 telemetry records`)
  }
  const predictions = []
  for (let i = 4; i >= 0; i--) {
    const result = await evaluateCow(testFarmId, testCowId, end - i * 3_600_000)
    if (result.status !== 'ok')
      throw new Error(`Real model inference failed: ${JSON.stringify(result)}`)
    predictions.push(result.pattern)
  }
  console.log(
    JSON.stringify({
      farmId: testFarmId,
      stored,
      duplicates,
      predictions,
      end: new Date(end).toISOString(),
    }),
  )
  return { end, stored, duplicates, predictions }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv.includes('--apply')) {
    assertTestEnvironment()
    console.log(
      'Dry run: six synthetic hours, one isolated cow, five real model analyses. Add --apply to seed local emulators.',
    )
  } else await seedTest()
}
