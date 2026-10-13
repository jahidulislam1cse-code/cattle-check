import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'

const suffix = process.env.CATTLE_ACCOUNT_PASSWORD_SUFFIX
if (!suffix) throw new Error('Set CATTLE_ACCOUNT_PASSWORD_SUFFIX')
const base = 'http://127.0.0.1:8787/api/v1'
const tokens = new Map()
for (const role of ['admin', 'farmer', 'veterinarian']) {
  const email = `${role}@cattlecheck.com`
  const signIn = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${process.env.VITE_FIREBASE_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: `${role}${suffix}`, returnSecureToken: true }),
    },
  )
  if (!signIn.ok) throw new Error(`${role} sign-in failed: ${signIn.status}`)
  const { idToken } = await signIn.json()
  tokens.set(role, idToken)
  const headers = { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' }
  const [me, workspace] = await Promise.all([
    fetch(`${base}/me`, { headers }),
    fetch(`${base}/workspace`, { headers }),
  ])
  if (!me.ok || !workspace.ok)
    throw new Error(`${role} API failed: /me ${me.status}, /workspace ${workspace.status}`)
  const profile = await me.json()
  const data = await workspace.json()
  if (
    profile.role !== role ||
    data.user.role !== role ||
    (role !== 'admin' && data.cattle.some((cow) => !profile.assignedCowIds.includes(cow.id)))
  )
    throw new Error(`${role} membership or cattle scope is wrong`)
  const cattleWrite = await fetch(`${base}/cattle`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ name: '' }),
  })
  if (cattleWrite.status !== (role === 'admin' ? 400 : 403))
    throw new Error(`${role} cattle permission wrong: ${cattleWrite.status}`)
  console.log(
    `${role}: sign-in OK; API role OK; ${data.cattle.length} cattle; ${Object.values(data.telemetryByCow).reduce((n, a) => n + a.length, 0)} readings`,
  )
}
const headers = (role) => ({
  Authorization: `Bearer ${tokens.get(role)}`,
  'Content-Type': 'application/json',
})
const farmerNote = await fetch(`${base}/cattle/cow-001/notes`, {
  method: 'POST',
  headers: headers('farmer'),
  body: JSON.stringify({ text: 'Denied note' }),
})
if (farmerNote.status !== 403) throw new Error('Farmer note permission was not denied')
const app = initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  }),
})
const db = getFirestore(app)
let testCowId
try {
  const response = await fetch(`${base}/cattle`, {
    method: 'POST',
    headers: headers('admin'),
    body: JSON.stringify({ name: 'Temporary API smoke test cow' }),
  })
  if (response.status !== 201) throw new Error(`Admin cattle creation failed: ${response.status}`)
  testCowId = (await response.json()).id
  const workspace = await (await fetch(`${base}/workspace`, { headers: headers('admin') })).json()
  if (!workspace.cattle.some((item) => item.id === testCowId))
    throw new Error('New cattle record not readable')
  console.log('Admin cattle creation and Firestore write: OK')
} finally {
  if (testCowId) await db.doc(`farms/DEMO_FARM/cattle/${testCowId}`).delete()
}
let noteId
try {
  const note = await fetch(`${base}/cattle/cow-001/notes`, {
    method: 'POST',
    headers: headers('veterinarian'),
    body: JSON.stringify({ text: 'Temporary API smoke test note' }),
  })
  if (note.status !== 201) throw new Error(`Veterinarian note creation failed: ${note.status}`)
  noteId = (await note.json()).id
  const workspace = await (
    await fetch(`${base}/workspace`, { headers: headers('veterinarian') })
  ).json()
  if (!workspace.notes.some((item) => item.id === noteId)) throw new Error('New note not readable')
  console.log('note permissions and Firestore write: OK')
} finally {
  if (noteId) await db.doc(`farms/DEMO_FARM/cattle/cow-001/veterinaryNotes/${noteId}`).delete()
}
const alertRef = db.doc('farms/DEMO_FARM/cattle/cow-002/alerts/demo-activity')
try {
  const response = await fetch(`${base}/cattle/cow-002/alerts/demo-activity`, {
    method: 'PATCH',
    headers: headers('farmer'),
    body: JSON.stringify({ status: 'acknowledged' }),
  })
  if (!response.ok) throw new Error(`Farmer alert update failed: ${response.status}`)
  const updated = await alertRef.get()
  if (updated.data()?.status !== 'acknowledged') throw new Error('Alert status did not persist')
  console.log('alert acknowledgment and Firestore write: OK')
} finally {
  await alertRef.update({
    status: 'open',
    updatedAt: FieldValue.delete(),
    updatedBy: FieldValue.delete(),
  })
}
