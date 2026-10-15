import { firestore } from '../config/firebase.ts'
import type { Member } from '../types/member.ts'

export async function findActiveMember(
  uid: string,
  email: string,
  tokenName?: string,
): Promise<Member | null> {
  const profile = await firestore().doc(`users/${uid}`).get()
  const user = profile.data()
  if (!user?.farmId || !['admin', 'farmer', 'veterinarian'].includes(user.role)) return null
  const membership = await firestore().doc(`farms/${user.farmId}/members/${uid}`).get()
  const member = membership.data()
  if (!member?.active || member.role !== user.role) return null
  return {
    uid,
    email,
    displayName: user.displayName ?? tokenName ?? email ?? 'User',
    farmId: user.farmId,
    role: user.role,
    assignedCowIds: Array.isArray(member.assignedCowIds) ? member.assignedCowIds : [],
  }
}
