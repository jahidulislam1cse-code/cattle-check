import type { Member } from '../types/member'

export function canAccessCow(member: Member, cowId: string) {
  return member.role === 'admin' || member.assignedCowIds.includes(cowId)
}
