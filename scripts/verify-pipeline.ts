import assert from 'node:assert/strict'
import type { Workspace } from '../frontend/src/lib/api.ts'
import { seedTest, assertTestEnvironment } from './seed-test.ts'
import { generatedTelemetry, testCowId, testDeviceId, testFarmId } from './test-data.ts'
import { firestore, adminAuth } from '../backend/src/config/firebase.ts'
import { evaluateCow } from '../backend/src/services/prediction.service.ts'
import { aggregateHour } from '../backend/src/services/aggregation.ts'
import app from '../backend/src/app.ts'

assertTestEnvironment()
const seeded = await seedTest()
const repeated = await seedTest()
assert.equal(repeated.stored, 0)
assert.equal(repeated.duplicates, 2160)
const root = firestore().doc(`farms/${testFarmId}/cattle/${testCowId}`)
assert.equal((await root.collection('telemetry').count().get()).data().count, 2160)
const rows = (await root.collection('telemetry').orderBy('collectedAt').get()).docs.map((doc) =>
  doc.data(),
)
const summary = aggregateHour(rows, seeded.end - 3_600_000)!
assert.equal(summary.coverageSeconds, 3600)
assert.equal(summary.dataOrigin, 'SYNTHETIC')
assert(Math.abs(summary.seconds.reduce((a, b) => a + b, 0) - 3600) < 0.01)
const cached = await evaluateCow(testFarmId, testCowId, seeded.end)
assert.equal(cached.cached, true)
const predictions = await root.collection('predictions').get()
assert.equal(predictions.size, 5)
assert(
  predictions.docs.every(
    (doc) => doc.data().status === 'ok' && doc.data().dataOrigin === 'SYNTHETIC',
  ),
)
const alerts = await root.collection('alerts').get()
assert(
  alerts.size > 0,
  'At least one actual model signal should cross the experimental alert threshold',
)
assert(alerts.docs.every((doc) => doc.data().experimental && doc.data().clinicalUse === false))

const signIn = async (email: string, password: string) => {
  const response = await fetch(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  )
  assert.equal(response.status, 200)
  return ((await response.json()) as { idToken: string }).idToken as string
}
const token = await signIn(process.env.TEST_ADMIN_EMAIL!, process.env.TEST_ADMIN_PASSWORD!)
const memberRequest = (path: string, idToken = token, method = 'GET', value?: unknown) =>
  app.request(`/api/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
    ...(value ? { body: JSON.stringify(value) } : {}),
  })
const workspaceResponse = await memberRequest('/workspace')
assert.equal(workspaceResponse.status, 200)
const workspace = (await workspaceResponse.json()) as Workspace
assert.equal(workspace.farm.environment, 'test')
assert.equal(workspace.latestByCow[testCowId]!.dataOrigin, 'SYNTHETIC')
assert.equal(workspace.latestByCow[testCowId]!.sensors.heartRateBpm, null)
assert.equal(workspace.latestByCow[testCowId]!.sensors.ambientTemperatureC != null, true)
assert.equal(workspace.predictionsByCow[testCowId].length, 5)
assert.equal(workspace.telemetryByCow[testCowId].length, 24)
assert(workspace.alerts.length > 0)
assert.equal((await app.request('/api/v1/workspace')).status, 401)
assert.equal((await app.request('/api/v1/analysis/periodic')).status, 401)

// Verify real Auth tokens and membership checks for an unassigned farmer.
const uid = 'cc-unassigned-test'
try {
  await adminAuth().getUser(uid)
} catch {
  await adminAuth().createUser({
    uid,
    email: 'unassigned@cattle.test',
    password: process.env.TEST_ADMIN_PASSWORD,
  })
}
await firestore().doc(`users/${uid}`).set({ role: 'farmer', farmId: testFarmId })
await firestore()
  .doc(`farms/${testFarmId}/members/${uid}`)
  .set({ role: 'farmer', active: true, assignedCowIds: [] })
const farmerToken = await signIn('unassigned@cattle.test', process.env.TEST_ADMIN_PASSWORD!)
assert.equal(
  (await memberRequest(`/device/evaluate/${testCowId}`, farmerToken, 'POST')).status,
  403,
)
assert.equal(
  (await memberRequest('/devices', farmerToken, 'POST', { cowId: testCowId, label: 'Forbidden' }))
    .status,
  403,
)
assert.equal(
  ((await (await memberRequest('/workspace', farmerToken)).json()) as Workspace).cattle.length,
  0,
)

// Offline duplicate upload must not replace the newest collected measurement.
const oldPayload = generatedTelemetry(seeded.end).next().value!
const oldResponse = await app.request('/api/v1/device/telemetry', {
  method: 'POST',
  headers: {
    'X-Device-ID': testDeviceId,
    Authorization: `Bearer ${process.env.TEST_DEVICE_SECRET}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(oldPayload),
})
assert.equal(((await oldResponse.json()) as { status: string }).status, 'duplicate')
assert.equal(
  (await root.collection('latest').doc('state').get()).data()!.collectedAt.toMillis(),
  seeded.end,
)
const beforeAlerts = alerts.size
await evaluateCow(testFarmId, testCowId, seeded.end)
assert.equal((await root.collection('alerts').get()).size, beforeAlerts)
console.log(
  JSON.stringify({
    verified:
      'telemetry → Firestore → aggregation → actual Python model → persisted predictions → authorized dashboard API',
    telemetry: 2160,
    predictions: 5,
    experimentalAlerts: alerts.size,
    seedIdempotent: true,
    inferenceCached: true,
    authAndRoles: true,
  }),
)
