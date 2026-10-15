import type { Member } from '../types/member.ts'

export function canAccessCow(member: Member, cowId: string) {
  return member.role === 'admin' || member.assignedCowIds.includes(cowId)
}
