import { sampleAlerts, sampleCattle, sampleTelemetry } from '../data/demo'
import type { Alert, Cow, Role, Telemetry } from '../types'

export type DemoNote = {
  id: string
  cow: string
  date: string
  author: string
  text: string
  kind: string
}
export type DemoState = {
  cattle: Cow[]
  alerts: Alert[]
  telemetry: Telemetry[]
  notes: DemoNote[]
  selectedCow: string
  role: Role
  dark: boolean
  online: boolean
}

export function freshDemoState(): DemoState {
  return {
    cattle: structuredClone(sampleCattle),
    alerts: structuredClone(sampleAlerts),
    telemetry: structuredClone(sampleTelemetry),
    notes: [
      {
        id: 'note-1',
        cow: 'Daisy',
        date: 'Oct 09, 2026 · 10:42 AM',
        author: 'Dr. N. Chowdhury',
        text: 'Routine observation: appetite and movement appeared within expected range during the scheduled visit.',
        kind: 'Routine check',
      },
      {
        id: 'note-2',
        cow: 'Clover',
        date: 'Oct 09, 2026 · 03:15 PM',
        author: 'Dr. N. Chowdhury',
        text: 'Follow-up recommended. Demo note only; no examination record is connected.',
        kind: 'Follow-up',
      },
    ],
    selectedCow: 'cow-001',
    role: 'Admin',
    dark: false,
    online: true,
  }
}

const DB_NAME = 'cattle-check-demo'
const STORE = 'workspace'

function openDemoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB is unavailable'))
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveDemoState(state: DemoState): Promise<void> {
  const db = await openDemoDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, 'readwrite')
      transaction.objectStore(STORE).put(state, 'main')
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
    })
  } finally {
    db.close()
  }
}

export async function loadDemoState(): Promise<DemoState> {
  const db = await openDemoDb()
  let state: DemoState | undefined
  try {
    state = await new Promise<DemoState | undefined>((resolve, reject) => {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get('main')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  } finally {
    db.close()
  }
  if (state) return state
  const seeded = freshDemoState()
  await saveDemoState(seeded)
  return seeded
}
