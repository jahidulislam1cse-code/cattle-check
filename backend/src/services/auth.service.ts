import { adminAuth, isFirebaseConfigured } from '../config/firebase'
import { findActiveMember } from '../models/member.model'
import type { Member } from '../types/member'

export async function authenticate(header?: string): Promise<Member | null> {
  if (!header?.startsWith('Bearer ') || !isFirebaseConfigured()) return null
  try {
    const token = await adminAuth().verifyIdToken(header.slice(7), true)
    return await findActiveMember(token.uid, token.email ?? '', token.name)
  } catch {
    return null
  }
}
