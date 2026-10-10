import { cert, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore } from 'firebase-admin/firestore'

const base = process.env.CATTLE_API_BASE || 'http://127.0.0.1:8787/api/v1'
const suffix = process.env.CATTLE_ACCOUNT_PASSWORD_SUFFIX
if (!suffix) throw new Error('Set CATTLE_ACCOUNT_PASSWORD_SUFFIX')
const app = initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  }),
})
const db = getFirestore(app)
const auth = getAuth(app)
async function login(email, password) {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${process.env.VITE_FIREBASE_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  )
  if (!response.ok) throw new Error(`Sign-in failed: ${response.status}`)
  return (await response.json()).idToken
}
const adminToken = await login('admin@cattlecheck.com', `admin${suffix}`)
async function request(path, { token = adminToken, method = 'GET', body, deviceId } = {}) {
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
  if (deviceId) headers['X-Device-ID'] = deviceId
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body && JSON.stringify(body),
  })
  return { status: response.status, body: await response.json() }
}
const created = { cow: null, users: [], device: null }
try {
  const team = await request('/staff')
  if (team.status !== 200 || team.body.staff.length < 3) throw new Error('Admin team list failed')
  const cow = await request('/cattle', {
    method: 'POST',
    body: { name: 'Temporary feature check' },
  })
  if (cow.status !== 201) throw new Error(`Cow create: ${cow.status}`)
  created.cow = cow.body.id
  for (const role of ['farmer', 'veterinarian']) {
    const email = `cattle-check-${role}-${Date.now()}@example.com`
    const result = await request('/staff', {
      method: 'POST',
      body: { email, displayName: `Temporary ${role}`, role, assignedCowIds: [created.cow] },
    })
    if (result.status !== 201 || !result.body.temporaryPassword)
      throw new Error(`${role} create: ${result.status} ${JSON.stringify(result.body)}`)
    created.users.push(result.body.uid)
    const token = await login(email, result.body.temporaryPassword)
    const scope = await request('/workspace', { token })
    if (
      scope.status !== 200 ||
      scope.body.cattle.length !== 1 ||
      scope.body.cattle[0].id !== created.cow
    )
      throw new Error(`${role} scope failed`)
    const forbidden = await request('/staff', { token })
    if (forbidden.status !== 403) throw new Error(`${role} team permission failed`)
    const changed = await request(`/staff/${result.body.uid}`, {
      method: 'PATCH',
      body: { assignedCowIds: [] },
    })
    if (changed.status !== 200) throw new Error(`${role} assignment patch failed`)
    const empty = await request('/workspace', { token })
    if (empty.status !== 200 || empty.body.cattle.length)
      throw new Error(`${role} empty scope failed`)
    const disabled = await request(`/staff/${result.body.uid}`, {
      method: 'PATCH',
      body: { active: false },
    })
    if (disabled.status !== 200 || (await request('/me', { token })).status !== 401)
      throw new Error(`${role} disable failed`)
    console.log(`${role}: create, sign-in, cattle assignment, scope, disable OK`)
  }
  const registered = await request('/devices', {
    method: 'POST',
    body: { cowId: created.cow, label: 'Temporary collar' },
  })
  if (registered.status !== 201 || !registered.body.credential)
    throw new Error(`Device create: ${registered.status} ${JSON.stringify(registered.body)}`)
  created.device = registered.body.id
  const listed = await request('/devices')
  if (
    listed.status !== 200 ||
    !listed.body.devices.some(
      (device) => device.id === created.device && !('credentialHash' in device),
    )
  )
    throw new Error('Device list failed')
  const payload = {
    schemaVersion: 1,
    bootId: 'smoke-session-1',
    sequence: 1,
    collectedAt: new Date().toISOString(),
    timeValid: true,
    sensors: { ambientTemperatureC: 28.4, humidityPercent: 68, motionIntensity: 0.35 },
    behavior: { label: 'resting', confidence: 0.91, modelVersion: 'test' },
    device: { wifiRssiDbm: -65, batteryVoltageV: null, firmwareVersion: '0.1.0' },
  }
  const upload = await request('/device/telemetry', {
    token: registered.body.credential,
    deviceId: created.device,
    method: 'POST',
    body: payload,
  })
  if (upload.status !== 200 || upload.body.status !== 'stored')
    throw new Error(`Upload failed: ${upload.status} ${JSON.stringify(upload.body)}`)
  const duplicate = await request('/device/telemetry', {
    token: registered.body.credential,
    deviceId: created.device,
    method: 'POST',
    body: payload,
  })
  if (duplicate.status !== 200 || duplicate.body.status !== 'duplicate')
    throw new Error('Duplicate upload failed')
  const workspace = await request('/workspace')
  if (!workspace.body.latestByCow[created.cow]?.online)
    throw new Error('Device freshness not shown')
  const revoked = await request(`/devices/${created.device}`, {
    method: 'PATCH',
    body: { status: 'revoked' },
  })
  if (
    revoked.status !== 200 ||
    (
      await request('/device/telemetry', {
        token: registered.body.credential,
        deviceId: created.device,
        method: 'POST',
        body: { ...payload, sequence: 2 },
      })
    ).status !== 401
  )
    throw new Error('Device revocation failed')
  console.log('device: registration, scoped list, upload, duplicate, freshness, revoke OK')
} finally {
  if (created.device) await db.doc(`devices/${created.device}`).delete()
  for (const uid of created.users) {
    await db.doc(`farms/DEMO_FARM/members/${uid}`).delete()
    await db.doc(`users/${uid}`).delete()
    await auth.deleteUser(uid)
  }
  if (created.cow) await db.recursiveDelete(db.doc(`farms/DEMO_FARM/cattle/${created.cow}`))
  console.log('Temporary records removed')
}
