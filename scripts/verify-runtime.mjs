import assert from 'node:assert/strict'

if (!process.env.FIREBASE_PROJECT_ID?.startsWith('demo-'))
  throw new Error('Runtime verification requires an isolated demo-* configuration')
const base = process.env.CATTLE_RUNTIME_URL || 'http://127.0.0.1:8787'
const check = async (path, status, options) => {
  const response = await fetch(new URL(path, base), options)
  assert.equal(response.status, status, path)
  console.log(`${options?.method || 'GET'} ${path}: ${response.status}`)
  return response
}
for (const path of ['/', '/monitoring']) {
  const response = await check(path, 200)
  assert.match(response.headers.get('Content-Type'), /text\/html/)
  assert.match(await response.text(), /<div id="root">/)
}
await check('/missing.js', 404)
await check('/api/missing', 404)
await check('/api/v1/health', 200)
await check('/api/v1/device/telemetry', 401, { method: 'POST' })
await check('/api/v1/device/evaluate/test-cow', 401, { method: 'POST' })
await check('/api/v1/analysis/periodic', 401)
await check('/api/predict', 405)
await check('/api/predict', 401, { method: 'POST', body: '{}' })
await check('/api/predict', 401, {
  method: 'POST',
  headers: { Authorization: 'Bearer incorrect-token', 'Content-Type': 'application/json' },
  body: '{}',
})
const headers = {
  Authorization: `Bearer ${process.env.ML_INTERNAL_TOKEN}`,
  'Content-Type': 'application/json',
}
await check('/api/predict', 422, { method: 'POST', headers, body: '{}' })
const response = await check('/api/predict', 200, {
  method: 'POST',
  headers,
  body: JSON.stringify({
    ambient_temp_c: 30,
    humidity_pct: 70,
    neck_surface_temp_c: 35,
    resting_min: 30,
    walking_min: 10,
    eating_min: 10,
    rumination_proxy_min: 10,
    activity_change_pct: 0,
    surface_temp_change_c: 0,
  }),
})
const result = await response.json()
assert.equal(result.model_version, process.env.ML_MODEL_VERSION || 'cloud-synthetic-1')
assert.equal(result.clinical_use, false)
assert.equal(result.diagnosis, false)
assert.deepEqual(Object.keys(result.scores).sort(), [
  'HEAT_LOAD',
  'LOW_ACTIVITY',
  'NORMAL',
  'RESTLESS',
])
assert(Math.abs(Object.values(result.scores).reduce((sum, value) => sum + value, 0) - 1) < 0.01)
console.log('Production routing, API protection, and real Python inference: OK')
