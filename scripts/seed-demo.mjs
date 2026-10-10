import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'

const apply = process.argv.includes('--apply')
const farmId = 'DEMO_FARM'
const cattle = [
  {
    id: 'cow-001',
    name: 'Daisy',
    tag: 'ULAB-001',
    breed: 'Holstein Friesian',
    age: '4 years',
    collar: 'CC-001',
    status: 'Healthy',
  },
  {
    id: 'cow-002',
    name: 'Clover',
    tag: 'ULAB-002',
    breed: 'Sahiwal cross',
    age: '3 years',
    collar: 'CC-002',
    status: 'Attention',
  },
  {
    id: 'cow-003',
    name: 'Maple',
    tag: 'ULAB-003',
    breed: 'Red Chittagong',
    age: '5 years',
    collar: 'CC-003',
    status: 'Monitoring',
  },
]
const required = ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY']
if (apply && required.some((key) => !process.env[key])) {
  throw new Error(`Missing ${required.filter((key) => !process.env[key]).join(', ')}`)
}
const now = Date.now()
const docs = [
  [
    `farms/${farmId}`,
    {
      name: 'ULAB Research Farm (demo)',
      region: 'Dhaka, Bangladesh',
      demo: true,
      qualityFlags: ['example_data_only'],
      createdAt: Timestamp.fromMillis(now),
    },
  ],
]
for (const cow of cattle) {
  const root = `farms/${farmId}/cattle/${cow.id}`
  docs.push([root, { ...cow, farmId, demo: true, qualityFlags: ['example_data_only'] }])
  let latest
  for (let i = 0; i < 24; i++) {
    const collectedAt = Timestamp.fromMillis(now - (23 - i) * 3_600_000)
    const activity = Math.max(
      0,
      Math.min(100, Math.round(36 + 19 * Math.sin(i * 0.75 + cattle.indexOf(cow)))),
    )
    const ambientTemperatureC = Number((26 + 1.5 * Math.sin(i / 3)).toFixed(1))
    const humidityPercent = Math.round(65 + 8 * Math.cos(i / 4))
    latest = {
      farmId,
      cowId: cow.id,
      deviceId: `DEMO-${cow.collar}`,
      bootId: 'demo-session',
      sequence: i + 1,
      collectedAt,
      receivedAt: collectedAt,
      timeValid: true,
      sensors: {
        neckTemperatureC: null,
        ambientTemperatureC,
        humidityPercent,
        heartRateBpm: null,
        motionIntensity: activity / 100,
      },
      behavior: {
        label: activity < 30 ? 'resting' : 'walking',
        confidence: null,
        modelVersion: 'demo-unvalidated',
      },
      device: { wifiRssiDbm: null, batteryPercent: null },
      demo: true,
      qualityFlags: ['example_data_only'],
      schemaVersion: 1,
    }
    docs.push([`${root}/telemetry/demo-${String(i + 1).padStart(2, '0')}`, latest])
  }
  docs.push([`${root}/latest/state`, { ...latest, online: false, demo: true }])
}
docs.push([
  `farms/${farmId}/cattle/cow-002/alerts/demo-activity`,
  {
    title: 'Activity below daily baseline',
    severity: 'warning',
    status: 'open',
    createdAt: Timestamp.fromMillis(now - 12 * 60_000),
    demo: true,
    qualityFlags: ['example_data_only'],
  },
])
docs.push([
  `farms/${farmId}/cattle/cow-001/veterinaryNotes/demo-routine`,
  {
    text: 'Routine observation for demonstration only. No examination record is connected.',
    author: 'Demo veterinarian',
    kind: 'Routine check',
    createdAt: Timestamp.fromMillis(now - 86_400_000),
    demo: true,
    qualityFlags: ['example_data_only'],
  },
])

if (!apply) {
  console.log(
    `Dry run: ${docs.length} demo documents prepared for ${farmId}. Run with --apply to seed Firestore.`,
  )
  process.exit(0)
}
const app =
  getApps()[0] ??
  initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
  })
const db = getFirestore(app)
const marker = db.doc(`farms/${farmId}`)
try {
  const existing = await marker.get()
  if (existing.exists) {
    console.log(`${farmId} already exists; no documents changed.`)
    process.exit(0)
  }
  const batch = db.batch()
  for (const [path, value] of docs) batch.create(db.doc(path), value)
  await batch.commit()
  console.log(`Seeded ${docs.length} demo documents in ${farmId}.`)
} catch (error) {
  console.error(`Firestore seed failed: ${error.reason ?? error.code ?? error.message}`)
  process.exitCode = 1
}
