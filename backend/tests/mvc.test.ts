import { beforeEach, describe, expect, it, vi } from 'vitest'
import app from '../src/app'
import entry from '../../api/index'
import type { Member } from '../src/types/member'

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  evaluateCow: vi.fn(),
  createStaff: vi.fn(),
  listStaff: vi.fn(),
  updateStaff: vi.fn(),
  readWorkspace: vi.fn(),
  createCow: vi.fn(),
  createNote: vi.fn(),
  updateAlert: vi.fn(),
  updateProfile: vi.fn(),
  listDevices: vi.fn(),
  registerDevice: vi.fn(),
  revokeDevice: vi.fn(),
  ingestTelemetry: vi.fn(),
}))
vi.mock('../src/services/prediction.service', () => ({ evaluateCow: mocks.evaluateCow }))
vi.mock('../src/services/auth.service', () => ({ authenticate: mocks.authenticate }))
vi.mock('../src/models/staff.model', () => ({
  createStaff: mocks.createStaff,
  listStaff: mocks.listStaff,
  updateStaff: mocks.updateStaff,
  updateProfile: mocks.updateProfile,
}))
vi.mock('../src/models/workspace.model', () => ({
  readWorkspace: mocks.readWorkspace,
  createCow: mocks.createCow,
  createNote: mocks.createNote,
  updateAlert: mocks.updateAlert,
}))
vi.mock('../src/models/device.model', () => ({
  listDevices: mocks.listDevices,
  registerDevice: mocks.registerDevice,
  revokeDevice: mocks.revokeDevice,
  ingestTelemetry: mocks.ingestTelemetry,
}))

const member: Member = {
  uid: 'test-user',
  email: 'test@example.com',
  displayName: 'Test User',
  farmId: 'farm-1',
  role: 'admin',
  assignedCowIds: ['cow-1'],
}
const staffPayload = {
  email: 'new@example.com',
  displayName: ' New User ',
  role: 'farmer',
  assignedCowIds: ['cow-1'],
}
const telemetry = {
  schemaVersion: 1,
  bootId: 'test-boot-001',
  sequence: 1,
  collectedAt: null,
  timeValid: false,
  sensors: {},
  device: { firmwareVersion: 'test' },
}
const jsonRequest = (method: string, json: unknown, headers: Record<string, string> = {}) => ({
  method,
  body: JSON.stringify(json),
  headers: { 'Content-Type': 'application/json', ...headers },
})

beforeEach(() => {
  Object.values(mocks).forEach((mock) => mock.mockReset())
  mocks.authenticate.mockResolvedValue(member)
})

describe('MVC authorization and validation', () => {
  it('keeps health public and unknown API routes as JSON 404s', async () => {
    mocks.authenticate.mockResolvedValue(null)
    expect((await app.request('/api/v1/health')).status).toBe(200)
    const missing = await app.request('/api/v1/missing')
    expect(missing.status).toBe(404)
    expect(await missing.json()).toEqual({ error: 'not_found' })
    expect(mocks.authenticate).not.toHaveBeenCalled()
  })
  it('rejects missing membership before the model runs', async () => {
    mocks.authenticate.mockResolvedValue(null)
    expect((await app.request('/api/v1/workspace')).status).toBe(401)
    expect(mocks.readWorkspace).not.toHaveBeenCalled()
  })
  it.each(['farmer', 'veterinarian'] as const)(
    'blocks %s from account administration',
    async (role) => {
      mocks.authenticate.mockResolvedValue({ ...member, role })
      expect((await app.request('/api/v1/staff', jsonRequest('POST', staffPayload))).status).toBe(
        403,
      )
      expect(mocks.createStaff).not.toHaveBeenCalled()
    },
  )
  it('rejects invalid bodies before creating staff', async () => {
    expect(
      (await app.request('/api/v1/staff', jsonRequest('POST', { email: 'invalid' }))).status,
    ).toBe(400)
    expect(mocks.createStaff).not.toHaveBeenCalled()
  })
  it('passes validated inputs and authenticated membership to the staff model', async () => {
    mocks.createStaff.mockResolvedValue({ uid: 'new-user' })
    const result = await app.request('/api/v1/staff', jsonRequest('POST', staffPayload))
    expect(result.status).toBe(201)
    expect(mocks.createStaff).toHaveBeenCalledWith(member, {
      ...staffPayload,
      displayName: 'New User',
    })
  })
  it('maps known model failures without exposing internal error messages', async () => {
    mocks.createStaff.mockRejectedValueOnce(new Error('email_exists'))
    expect((await app.request('/api/v1/staff', jsonRequest('POST', staffPayload))).status).toBe(409)
    mocks.createStaff.mockRejectedValueOnce(new Error('private database details'))
    const result = await app.request('/api/v1/staff', jsonRequest('POST', staffPayload))
    expect(result.status).toBe(503)
    expect(await result.json()).toEqual({ error: 'storage_unavailable' })
  })
  it('blocks farmers from veterinary notes even for assigned cattle', async () => {
    mocks.authenticate.mockResolvedValue({ ...member, role: 'farmer' })
    expect(
      (
        await app.request(
          '/api/v1/cattle/cow-1/notes',
          jsonRequest('POST', { text: 'Observation' }),
        )
      ).status,
    ).toBe(403)
    expect(mocks.createNote).not.toHaveBeenCalled()
  })
  it('blocks veterinarians from unassigned cattle', async () => {
    mocks.authenticate.mockResolvedValue({ ...member, role: 'veterinarian' })
    expect(
      (
        await app.request(
          '/api/v1/cattle/cow-2/notes',
          jsonRequest('POST', { text: 'Observation' }),
        )
      ).status,
    ).toBe(403)
    expect(mocks.createNote).not.toHaveBeenCalled()
  })
  it('allows veterinarians to create notes for assigned cattle', async () => {
    const vet = { ...member, role: 'veterinarian' as const }
    mocks.authenticate.mockResolvedValue(vet)
    mocks.createNote.mockResolvedValue({ id: 'note-1' })
    expect(
      (
        await app.request(
          '/api/v1/cattle/cow-1/notes',
          jsonRequest('POST', { text: 'Observation' }),
        )
      ).status,
    ).toBe(201)
    expect(mocks.createNote).toHaveBeenCalledWith(vet, 'cow-1', 'Observation')
  })
  it('validates path IDs before a model query', async () => {
    expect(
      (await app.request('/api/v1/staff/invalid%20id', jsonRequest('PATCH', { active: false })))
        .status,
    ).toBe(400)
    expect(mocks.updateStaff).not.toHaveBeenCalled()
  })
  it('blocks farmers from registering devices', async () => {
    mocks.authenticate.mockResolvedValue({ ...member, role: 'farmer' })
    expect(
      (
        await app.request(
          '/api/v1/devices',
          jsonRequest('POST', { cowId: 'cow-1', label: 'Collar' }),
        )
      ).status,
    ).toBe(403)
    expect(mocks.registerDevice).not.toHaveBeenCalled()
  })
})

describe('device and Vercel entry points', () => {
  const headers = { 'X-Device-ID': 'CC-TEST', Authorization: 'Bearer test-credential' }
  it('validates telemetry before the model stores it', async () => {
    expect(
      (await app.request('/api/v1/device/telemetry', jsonRequest('POST', {}, headers))).status,
    ).toBe(400)
    expect(mocks.ingestTelemetry).not.toHaveBeenCalled()
  })
  it('passes device credentials without requiring a user session', async () => {
    mocks.ingestTelemetry.mockResolvedValue({ status: 'stored' })
    const result = await app.request(
      '/api/v1/device/telemetry',
      jsonRequest('POST', telemetry, headers),
    )
    expect(result.status).toBe(200)
    expect(mocks.ingestTelemetry).toHaveBeenCalledWith('CC-TEST', 'test-credential', telemetry)
    expect(mocks.authenticate).not.toHaveBeenCalled()
  })
  it('rejects revoked or invalid device credentials through centralized error handling', async () => {
    mocks.ingestTelemetry.mockRejectedValue(new Error('unauthorized'))
    expect(
      (await app.request('/api/v1/device/telemetry', jsonRequest('POST', telemetry, headers)))
        .status,
    ).toBe(401)
  })
  it('serves a native Web Request through the deployment entry with security headers', async () => {
    const result = await entry.fetch(new Request('https://cattle.example/api/v1/health'))
    expect(result.status).toBe(200)
    expect((await result.json()).service).toBe('cattle-check-api')
    expect(result.headers.get('Cache-Control')).toBe('no-store')
    expect(result.headers.get('X-Content-Type-Options')).toBe('nosniff')
  })
})

describe('cloud inference permissions', () => {
  it('requires a farm member and assigned cow before inference', async () => {
    mocks.authenticate.mockResolvedValue(null)
    expect((await app.request('/api/v1/device/evaluate/cow-1', { method: 'POST' })).status).toBe(
      401,
    )
    mocks.authenticate.mockResolvedValue({ ...member, role: 'farmer', assignedCowIds: [] })
    expect((await app.request('/api/v1/device/evaluate/cow-1', { method: 'POST' })).status).toBe(
      403,
    )
    expect(mocks.evaluateCow).not.toHaveBeenCalled()
  })
  it('uses the authorized farm and returns unavailable without inventing a prediction', async () => {
    mocks.evaluateCow.mockResolvedValue({ status: 'unavailable', reason: 'Missing measured data' })
    const result = await app.request('/api/v1/device/evaluate/cow-1', { method: 'POST' })
    expect(result.status).toBe(503)
    expect(await result.json()).toEqual({ status: 'unavailable', reason: 'Missing measured data' })
    expect(mocks.evaluateCow).toHaveBeenCalledWith('farm-1', 'cow-1')
  })
})
