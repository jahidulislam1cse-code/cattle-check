import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { FieldValue } from 'firebase-admin/firestore'
import app from '../backend/src/app.ts'
import { firestore } from '../backend/src/config/firebase.ts'
import { evaluateCow } from '../backend/src/services/prediction.service.ts'
import { assertTestEnvironment } from './seed-test.ts'
import { generatedTelemetry, testFarmId, testCowId, testDeviceId } from './test-data.ts'

assertTestEnvironment()
const db = firestore(),
  root = db.doc(`farms/${testFarmId}/cattle/${testCowId}`)
const end = (await db.doc(`farms/${testFarmId}`).get()).data()!.anchorEnd as number
const payload = generatedTelemetry(end).next().value!
const upload = (body: unknown, secret = process.env.TEST_DEVICE_SECRET) =>
  app.request('/api/v1/device/telemetry', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Device-ID': testDeviceId,
      Authorization: `Bearer ${secret}`,
    },
    body: JSON.stringify(body),
  })
assert.equal((await upload(payload, 'wrong')).status, 401)
assert.equal((await upload({ ...payload, device_id: 'CC-OTHER' })).status, 401)
assert.equal(
  (await upload({ ...payload, timestamp_unix: Math.floor(Date.now() / 1000) + 600 })).status,
  400,
)
const temp: string[] = []
try {
  for (const body of [
    { ...payload, sequence: 3001, timestamp_unix: payload.timestamp_unix - 10 },
    { ...payload, sequence: 3002, timestamp_unix: null },
  ]) {
    const response = await upload(body)
    assert.equal(response.status, 200)
    const record = (await response.json()) as { recordId: string; status: string }
    assert.equal(record.status, 'stored')
    temp.push(record.recordId)
  }
  assert.equal(
    (await root.collection('latest').doc('state').get()).data()!.collectedAt.toMillis(),
    end,
  )
  const unclocked = (await root.collection('telemetry').doc(temp[1]).get()).data()!
  assert.equal(unclocked.collectedAt, null)
  assert(unclocked.qualityFlags.includes('device_clock_invalid'))
} finally {
  for (const id of temp) await root.collection('telemetry').doc(id).delete()
}
const periodic = await app.request('/api/v1/analysis/periodic', {
  headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
})
assert.equal(periodic.status, 200)

// Force an old, real analysis to be recomputed concurrently; a forwarding proxy counts executions.
const oldEnd = end - 4 * 3_600_000
const oldRecord = root
  .collection('predictions')
  .doc(`${oldEnd}_${process.env.ML_MODEL_VERSION || 'cloud-synthetic-1'}`)
const endpoint = process.env.ML_PREDICT_URL!
let calls = 0
const proxy = createServer(async (request, response) => {
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(Buffer.from(chunk))
  calls++
  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: request.headers.authorization ?? '',
      'Content-Type': 'application/json',
    },
    body: Buffer.concat(chunks),
  })
  response.writeHead(upstream.status, { 'Content-Type': 'application/json' })
  response.end(await upstream.text())
})
proxy.listen(0, '127.0.0.1')
await once(proxy, 'listening')
const address = proxy.address()
assert(address && typeof address !== 'string')
process.env.ML_PREDICT_URL = `http://127.0.0.1:${address.port}/api/predict`
try {
  await oldRecord.delete()
  const results = await Promise.all([
    evaluateCow(testFarmId, testCowId, oldEnd),
    evaluateCow(testFarmId, testCowId, oldEnd),
  ])
  assert(results.some((result) => result.status === 'ok'))
  assert.equal(calls, 1, 'Concurrent requests must execute Python inference once')
  assert.equal((await oldRecord.get()).data()!.status, 'ok')
} finally {
  process.env.ML_PREDICT_URL = endpoint
  proxy.close()
  await once(proxy, 'close')
}

// A late correction invalidates the source revision. Restore every test change even on failure.
const firstHour = oldEnd - 2 * 3_600_000
const removed = (
  await root
    .collection('telemetry')
    .where('collectedAt', '>', new Date(firstHour))
    .orderBy('collectedAt')
    .limit(7)
    .get()
).docs
const metadata = root.collection('hours').doc(String(firstHour / 3_600_000))
const remove = db.batch()
for (const row of removed) remove.delete(row.ref)
remove.update(metadata, { revision: FieldValue.increment(7) })
await remove.commit()
try {
  assert.equal((await evaluateCow(testFarmId, testCowId, oldEnd)).status, 'unavailable')
} finally {
  const restore = db.batch()
  for (const row of removed) restore.set(row.ref, row.data())
  restore.update(metadata, { revision: FieldValue.increment(7) })
  await restore.commit()
  assert.equal((await evaluateCow(testFarmId, testCowId, oldEnd)).status, 'ok')
}
assert.equal((await root.collection('telemetry').count().get()).data().count, 2160)
console.log(
  'Offline and unclocked uploads, bad credentials, future timestamps, periodic analysis, single concurrent model execution, and late-data cache invalidation: OK',
)
await db.terminate()
// All assertions and writes are complete; Bun can retain SDK HTTP/gRPC handles.
process.exit(0)
