import { afterEach, describe, expect, it } from 'vitest'
import app from '../src/app'
import { isStale, telemetryRecordId } from '../src/utils/telemetry'
import { parseTelemetry } from '../src/validators/telemetry.schema'

const validTelemetry = {
  schemaVersion: 1,
  bootId: 'boot-session-001',
  sequence: 14,
  collectedAt: '2026-10-10T08:30:00.000Z',
  timeValid: true,
  sensors: {
    neckTemperatureC: null,
    ambientTemperatureC: 28.4,
    humidityPercent: 68,
    heartRateBpm: null,
    motionIntensity: 0.35,
  },
  behavior: { label: 'resting', confidence: 0.91, modelVersion: 'behavior-v1' },
  device: { wifiRssiDbm: -65, batteryVoltageV: null, firmwareVersion: '0.1.0' },
}

afterEach(() => {
  delete process.env.FIREBASE_PROJECT_ID
  delete process.env.FIREBASE_CLIENT_EMAIL
  delete process.env.FIREBASE_PRIVATE_KEY
})

describe('telemetry contract', () => {
  it('accepts a valid nullable sensor payload', () => {
    expect(parseTelemetry(validTelemetry).success).toBe(true)
  })

  it('rejects out-of-range measurements and unknown fields', () => {
    expect(
      parseTelemetry({
        ...validTelemetry,
        sensors: { ...validTelemetry.sensors, humidityPercent: 101 },
      }).success,
    ).toBe(false)
    expect(parseTelemetry({ ...validTelemetry, rumenPh: 6.5 }).success).toBe(false)
  })

  it('creates stable record IDs from a device boot and sequence', () => {
    const record = { bootId: 'boot-session-001', sequence: 14 }
    expect(telemetryRecordId('COLLAR-1', record)).toBe(telemetryRecordId('COLLAR-1', record))
    expect(telemetryRecordId('COLLAR-1', record)).not.toBe(telemetryRecordId('COLLAR-2', record))
  })
})

describe('API safety and freshness', () => {
  it('marks missing and older-than-three-minute readings stale', () => {
    expect(isStale(null, 1_000_000)).toBe(true)
    expect(isStale(800_000, 1_000_000)).toBe(true)
    expect(isStale(900_000, 1_000_000)).toBe(false)
  })

  it('exposes minimal health without configuration details', async () => {
    const response = await app.request('/api/v1/health')
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      status: 'ok',
      service: 'cattle-check-api',
      storage: 'unavailable',
      mode: 'development',
    })
  })

  it('does not report storage as working from credential presence alone', async () => {
    process.env.FIREBASE_PROJECT_ID = 'test-project'
    process.env.FIREBASE_CLIENT_EMAIL = 'test@example.invalid'
    process.env.FIREBASE_PRIVATE_KEY = 'test-key'
    const response = await app.request('/api/v1/health')
    expect(response.status).toBe(200)
    expect((await response.json()).storage).toBe('unverified')
  })

  it('rejects anonymous access to the user profile', async () => {
    const response = await app.request('/api/v1/me')
    expect(response.status).toBe(401)
  })

  it('rejects unauthenticated collar telemetry', async () => {
    const response = await app.request('/api/v1/device/telemetry', {
      method: 'POST',
      body: JSON.stringify(validTelemetry),
      headers: { 'Content-Type': 'application/json' },
    })
    expect(response.status).toBe(401)
  })
})
