import { auth } from './firebase'
import type { Alert, Cow, Telemetry } from '../types'

export type CloudNote = {
  id: string
  cowId: string
  cow: string
  date: string | null
  author: string
  text: string
  kind: string
}
export type LatestState = {
  collectedAt: string | null
  online: boolean
  behavior: string | null
  sensors: Record<string, number | null>
  device: Record<string, number | null>
  demo: boolean
} | null
export type Workspace = {
  farm: { id: string; name: string; demo: boolean }
  user: {
    uid: string
    email: string
    displayName: string
    role: 'admin' | 'farmer' | 'veterinarian'
  }
  cattle: Cow[]
  alerts: (Alert & { cowId: string })[]
  notes: CloudNote[]
  telemetryByCow: Record<string, Telemetry[]>
  latestByCow: Record<string, LatestState>
}
export type StaffMember = {
  uid: string
  email: string
  displayName: string
  role: 'admin' | 'farmer' | 'veterinarian'
  active: boolean
  assignedCowIds: string[]
}
export type RegisteredDevice = {
  id: string
  cowId: string
  label: string
  status: 'active' | 'revoked'
  createdAt: string | null
  lastSeenAt: string | null
  firmwareVersion: string | null
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const user = auth.currentUser
  if (!user) throw new Error('Sign in required')
  const token = await user.getIdToken()
  const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api/v1'}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })
  if (!response.ok) {
    const details = (await response.json().catch(() => ({}))) as { error?: string; reason?: string }
    throw new Error(
      details.reason || details.error?.replace(/_/g, ' ') || `Request failed (${response.status})`,
    )
  }
  return response.json()
}
