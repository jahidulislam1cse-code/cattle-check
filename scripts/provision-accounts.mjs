import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'

const roles = ['admin', 'farmer', 'veterinarian']
const suffix = process.env.CATTLE_ACCOUNT_PASSWORD_SUFFIX
const apply = process.argv.includes('--apply')
if (!suffix && apply) throw new Error('Set CATTLE_ACCOUNT_PASSWORD_SUFFIX')
const farmId = 'DEMO_FARM'
if (!apply) {
  console.log(`Dry run: provision ${roles.join(', ')} for ${farmId}`)
  process.exit(0)
}
const app =
  getApps()[0] ??
  initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }),
  })
const auth = getAuth(app)
const db = getFirestore(app)
if (!(await db.doc(`farms/${farmId}`).get()).exists)
  throw new Error(`Seed ${farmId} before provisioning accounts`)
const assignedCowIds = ['cow-001', 'cow-002', 'cow-003']
for (const role of roles) {
  const email = `${role}@cattlecheck.com`
  let user
  let created = false
  try {
    user = await auth.getUserByEmail(email)
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error
    user = await auth.createUser({
      email,
      password: `${role}${suffix}`,
      displayName:
        role === 'admin' ? 'Farm Admin' : role === 'farmer' ? 'Farm Farmer' : 'Farm Veterinarian',
      emailVerified: false,
    })
    created = true
  }
  const profile = db.doc(`users/${user.uid}`)
  const membership = db.doc(`farms/${farmId}/members/${user.uid}`)
  const [profileSnapshot, membershipSnapshot] = await Promise.all([profile.get(), membership.get()])
  if (
    (profileSnapshot.exists || membershipSnapshot.exists) &&
    !(
      profileSnapshot.exists &&
      membershipSnapshot.exists &&
      profileSnapshot.data()?.role === role &&
      membershipSnapshot.data()?.role === role
    )
  ) {
    throw new Error(
      `Existing account ${email} has conflicting provisioning; no overwrite performed`,
    )
  }
  if (!profileSnapshot.exists) {
    const batch = db.batch()
    batch.create(profile, {
      email,
      displayName: user.displayName,
      role,
      farmId,
      createdAt: Timestamp.now(),
    })
    batch.create(membership, {
      role,
      assignedCowIds: role === 'admin' ? [] : assignedCowIds,
      active: true,
      joinedAt: Timestamp.now(),
    })
    try {
      await batch.commit()
    } catch (error) {
      if (created) await auth.deleteUser(user.uid)
      throw error
    }
  }
  console.log(`${role}: ${created ? 'created' : 'already exists and verified'}`)
}
