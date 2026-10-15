import { randomBytes } from 'node:crypto'
import { Timestamp } from 'firebase-admin/firestore'
import { adminAuth, firestore } from '../config/firebase.ts'
import type { Member } from '../types/member.ts'

export type StaffRole = 'farmer' | 'veterinarian'
const db = () => firestore()

async function validateAssignments(farmId: string, ids: string[]) {
  if (ids.length > 100 || ids.some((id) => !/^[A-Za-z0-9_-]{1,80}$/.test(id)))
    throw new Error('invalid_assignments')
  if (!ids.length) return
  const docs = await db().getAll(...ids.map((id) => db().doc(`farms/${farmId}/cattle/${id}`)))
  if (docs.some((doc) => !doc.exists)) throw new Error('invalid_assignments')
}

export async function listStaff(admin: Member) {
  const members = await db().collection(`farms/${admin.farmId}/members`).get()
  const profiles = await db().getAll(...members.docs.map((doc) => db().doc(`users/${doc.id}`)))
  return members.docs.map((doc, index) => {
    const member = doc.data()
    const profile = profiles[index].data()
    return {
      uid: doc.id,
      email: profile?.email ?? '',
      displayName: profile?.displayName ?? '',
      role: member.role,
      active: member.active === true,
      assignedCowIds: Array.isArray(member.assignedCowIds) ? member.assignedCowIds : [],
    }
  })
}

export async function createStaff(
  admin: Member,
  input: {
    email: string
    displayName: string
    role: StaffRole
    assignedCowIds: string[]
  },
) {
  const assignedCowIds = [...new Set(input.assignedCowIds)]
  await validateAssignments(admin.farmId, assignedCowIds)
  const password = randomBytes(18).toString('base64url')
  let user
  try {
    user = await adminAuth().createUser({
      email: input.email.toLowerCase(),
      displayName: input.displayName,
      password,
      emailVerified: false,
    })
  } catch (error) {
    if ((error as { code?: string }).code === 'auth/email-already-exists')
      throw new Error('email_exists')
    throw error
  }
  const batch = db().batch()
  batch.create(db().doc(`users/${user.uid}`), {
    email: input.email.toLowerCase(),
    displayName: input.displayName,
    role: input.role,
    farmId: admin.farmId,
    createdAt: Timestamp.now(),
    createdBy: admin.uid,
  })
  batch.create(db().doc(`farms/${admin.farmId}/members/${user.uid}`), {
    role: input.role,
    assignedCowIds,
    active: true,
    joinedAt: Timestamp.now(),
    createdBy: admin.uid,
  })
  try {
    await batch.commit()
  } catch (error) {
    await adminAuth().deleteUser(user.uid)
    throw error
  }
  return {
    uid: user.uid,
    email: input.email.toLowerCase(),
    displayName: input.displayName,
    role: input.role,
    assignedCowIds,
    active: true,
    temporaryPassword: password,
  }
}

export async function updateStaff(
  admin: Member,
  uid: string,
  input: {
    assignedCowIds?: string[]
    active?: boolean
  },
) {
  const ref = db().doc(`farms/${admin.farmId}/members/${uid}`)
  const member = await ref.get()
  if (!member.exists || !['farmer', 'veterinarian'].includes(member.data()?.role))
    throw new Error('not_found')
  const patch: Record<string, unknown> = { updatedAt: Timestamp.now(), updatedBy: admin.uid }
  if (input.assignedCowIds) {
    patch.assignedCowIds = [...new Set(input.assignedCowIds)]
    await validateAssignments(admin.farmId, patch.assignedCowIds as string[])
  }
  if (input.active !== undefined) patch.active = input.active
  await ref.update(patch)
  return { uid, ...patch }
}

export async function updateProfile(member: Member, displayName: string) {
  await db().doc(`users/${member.uid}`).update({ displayName, updatedAt: Timestamp.now() })
  await adminAuth().updateUser(member.uid, { displayName })
  return { displayName }
}
