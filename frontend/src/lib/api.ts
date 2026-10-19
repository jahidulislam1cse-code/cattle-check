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
  dataOrigin: string
  timeValid: boolean
  receivedAt: string | null
  behaviorModelVersion: string | null
  behavior: string | null
  sensors: Record<string, number | null>
  device: { wifiRssiDbm?: number | null; batteryVoltageV?: number | null; firmwareVersion?: string }
  motionUnit: string | null
  demo: boolean
} | null
export type CloudPrediction = {
  id: string
  status: string
  reason: string | null
  pattern: string | null
  scores: Record<string, number> | null
  features: Record<string, number> | null
  windowEnd: string | null
  createdAt: string | null
  modelVersion: string
  dataOrigin: string | null
  trainingDataOrigin: string | null
  clinicalUse: false
}
export type Workspace = {
  farm: {
    id: string
    name: string
    demo: boolean
    environment: 'test' | 'production'
    dataOrigin: string
  }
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
  predictionsByCow: Record<string, CloudPrediction[]>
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
  return response.json() as Promise<T>
}
