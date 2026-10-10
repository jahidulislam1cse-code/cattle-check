import { adminAuth, firestore, isFirebaseConfigured } from './firebase'

export { isFirebaseConfigured }
export type Member = {
  uid: string
  email: string
  displayName: string
  farmId: string
  role: 'admin' | 'farmer' | 'veterinarian'
  assignedCowIds: string[]
}

export async function authenticate(header?: string): Promise<Member | null> {
  if (!header?.startsWith('Bearer ') || !isFirebaseConfigured()) return null
  try {
    const token = await adminAuth().verifyIdToken(header.slice(7), true)
    const profile = await firestore().doc(`users/${token.uid}`).get()
    const user = profile.data()
    if (!user?.farmId || !['admin', 'farmer', 'veterinarian'].includes(user.role)) return null
    const membership = await firestore().doc(`farms/${user.farmId}/members/${token.uid}`).get()
    const member = membership.data()
    if (!member?.active || member.role !== user.role) return null
    return {
      uid: token.uid,
      email: token.email ?? '',
      displayName: user.displayName ?? token.name ?? token.email ?? 'User',
      farmId: user.farmId,
      role: user.role,
      assignedCowIds: Array.isArray(member.assignedCowIds) ? member.assignedCowIds : [],
    }
  } catch {
    return null
  }
}

export function canAccessCow(member: Member, cowId: string) {
  return member.role === 'admin' || member.assignedCowIds.includes(cowId)
}
