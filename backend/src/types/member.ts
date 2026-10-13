export type Member = {
  uid: string
  email: string
  displayName: string
  farmId: string
  role: 'admin' | 'farmer' | 'veterinarian'
  assignedCowIds: string[]
}
