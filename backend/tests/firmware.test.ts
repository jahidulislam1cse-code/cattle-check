import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { parseTelemetry } from '../src/validators/telemetry.schema'
import { summarizeHours } from '../src/services/prediction.service'

// Contract fixture follows makePayload(), not recorded physical sensor measurements.
export const firmwarePayload = {
  schema_version: 1,
  firmware_version: '2.0',
  device_id: 'CC-TEST',
  boot_id: 4294967295,
  sequence: 1,
  uptime_ms: 10000,
  timestamp_unix: null,
  sensors: {
    ambient_temperature_c: null,
    ambient_humidity_pct: null,
    ambient_pressure_hpa: null,
    collar_temperature_c: null,
    imu: { ax_ms2: null, ay_ms2: null, az_ms2: null, gx_rads: null, gy_rads: null, gz_rads: null },
    optical_pulse: {
      ir_raw: null,
      signal_present: false,
      bpm_estimate: null,
      validated_for_cattle: false,
    },
  },
  movement: {
    dynamic_accel_rms_ms2: null,
    gyro_rms_rads: null,
    samples: 0,
    activity: 'UNKNOWN',
    model: 'heuristic-v1',
  },
  behavior_ai: {
    model_loaded: true,
    model_version: 'v3.1-15-feature-synthetic',
    window_samples: 0,
    sampling_hz_target: 50,
    valid_window: false,
    label: null,
    vote_fraction_unvalidated: null,
    clinical_use: false,
    training_data: 'SYNTHETIC_ONLY',
    dropped_windows: 0,
    features_v3_1: [],
    observed_seconds: { RESTING: 0, WALKING: 0, EATING: 0, RUMINATING: 0 },
  },
  status: {
    mpu6050: false,
    bme280: false,
    ds18b20: false,
    max30102: false,
    oled: false,
    micro_sd: false,
    wifi_connected: false,
    rssi_dbm: 0,
  },
}

describe('firmware wire contract', () => {
  it('preserves absent readings and diagnostics without inventing behavior or confidence', () => {
    const result = parseTelemetry(firmwarePayload)
    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.sensors.motionIntensity).toBeNull()
    expect(result.data.behavior?.label).toBeNull()
    expect(result.data.bootId).toBe('esp32-ffffffff')
    expect(result.data.device.wifiRssiDbm).toBeNull()
    expect('firmware' in result.data && result.data.firmware).toEqual(firmwarePayload)
  })
  it('maps EATING and unix timestamps while leaving unvalidated scores out of confidence', () => {
    const result = parseTelemetry({
      ...firmwarePayload,
      timestamp_unix: 1800000000,
      behavior_ai: {
        ...firmwarePayload.behavior_ai,
        valid_window: true,
        label: 'EATING',
        vote_fraction_unvalidated: 0.8,
      },
    })
    expect(result.success).toBe(true)
    if (!result.success) return
    expect(result.data.behavior?.label).toBe('grazing')
    expect(result.data.behavior?.confidence).toBeNull()
    expect(result.data.collectedAt).toBe(new Date(1800000000000).toISOString())
  })
  it('rejects malformed diagnostics and retains matching upload headers in source', () => {
    expect(
      parseTelemetry({
        ...firmwarePayload,
        behavior_ai: { ...firmwarePayload.behavior_ai, vote_fraction_unvalidated: -1 },
      }).success,
    ).toBe(false)
    const source = readFileSync('firmware/CattleCheck/CattleCheck.ino', 'utf8')
    expect(source).toContain('http.addHeader("X-Device-ID",DEVICE_ID)')
    expect(source).toContain('http.addHeader("Authorization",String("Bearer ")+DEVICE_API_KEY)')
  })
})

describe('hourly aggregation', () => {
  const end = 3 * 3600000
  const rows = Array.from({ length: 720 }, (_, i) => ({
    deviceId: 'CC-TEST',
    collectedAt: { toMillis: () => 3600000 + (i + 1) * 10000 },
    timeValid: true,
    sensors: {
      ambientTemperatureC: 30,
      humidityPercent: 70,
      neckTemperatureC: 35,
      motionIntensity: i < 360 ? 1 : 2,
    },
    firmware: {
      behavior_ai: {
        model_loaded: true,
        model_version: 'test',
        observed_seconds: { RESTING: 10, WALKING: 0, EATING: 0, RUMINATING: 0 },
      },
    },
  }))
  it('uses observed minutes and measured changes only', () => {
    expect(summarizeHours(rows, end)).toMatchObject({
      resting_min: 60,
      activity_change_pct: 100,
      surface_temp_change_c: 0,
    })
  })
  it('rejects missing, seeded, unclocked, overlapping or incomplete coverage', () => {
    expect(summarizeHours([], end)).toBeNull()
    expect(summarizeHours(rows.slice(20), end)).toBeNull()
    expect(
      summarizeHours(
        rows.map((r) => ({ ...r, demo: true })),
        end,
      ),
    ).toBeNull()
    expect(
      summarizeHours(
        rows.map((r) => ({ ...r, timeValid: false })),
        end,
      ),
    ).toBeNull()
    expect(summarizeHours([...rows, rows[0]], end)).toBeNull()
  })
})

describe('aggregation integrity', () => {
  const end = 3 * 3600000
  const rows = Array.from({ length: 720 }, (_, i) => ({
    deviceId: 'TEST',
    dataOrigin: 'SYNTHETIC',
    collectedAt: { toMillis: () => 3600000 + (i + 1) * 10000 },
    timeValid: true,
    sensors: {
      motionIntensity: 1,
      ambientTemperatureC: 30,
      neckTemperatureC: 35,
      humidityPercent: 70,
    },
    firmware: {
      behavior_ai: {
        model_loaded: true,
        model_version: 'test',
        observed_seconds: { RESTING: 10, WALKING: 0, EATING: 0, RUMINATING: 0 },
      },
    },
  }))
  it('keeps absent measurements unavailable', () => {
    expect(
      summarizeHours(
        rows.map((row) => ({ ...row, sensors: { ...row.sensors, neckTemperatureC: null } })),
        end,
      ),
    ).toBeNull()
  })
  it('rejects mixed devices or provenance and negative durations', () => {
    expect(
      summarizeHours(
        rows.map((row, i) => (i === 1 ? { ...row, deviceId: 'OTHER' } : row)),
        end,
      ),
    ).toBeNull()
    expect(
      summarizeHours(
        rows.map((row, i) => (i === 1 ? { ...row, dataOrigin: 'DEVICE' } : row)),
        end,
      ),
    ).toBeNull()
    expect(
      summarizeHours(
        rows.map((row) => ({
          ...row,
          firmware: {
            behavior_ai: {
              ...row.firmware.behavior_ai,
              observed_seconds: { RESTING: -5, WALKING: 15, EATING: 0, RUMINATING: 0 },
            },
          },
        })),
        end,
      ),
    ).toBeNull()
  })
  it('accepts out-of-order offline uploads after sorting by collection time', () => {
    expect(summarizeHours(rows.slice().reverse(), end)?.resting_min).toBe(60)
  })
})
