import { z } from 'zod'

const number = z.number().finite().nullable()
const labels = z.enum(['RESTING', 'WALKING', 'EATING', 'RUMINATING'])
// Mirrors makePayload() in firmware/CattleCheck/CattleCheck.ino. Keep raw diagnostics.
export const firmwareSchema = z
  .object({
    schema_version: z.literal(1),
    firmware_version: z.string().max(80),
    device_id: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),
    boot_id: z.number().int().min(0).max(0xffffffff),
    sequence: z.number().int().min(1).max(0xffffffff),
    uptime_ms: z.number().int().nonnegative(),
    timestamp_unix: z.number().int().min(1700000000).max(253402300799).nullable(),
    sensors: z.object({
      ambient_temperature_c: number,
      ambient_humidity_pct: z.number().min(0).max(100).nullable(),
      ambient_pressure_hpa: number,
      collar_temperature_c: number,
      imu: z.object({
        ax_ms2: number,
        ay_ms2: number,
        az_ms2: number,
        gx_rads: number,
        gy_rads: number,
        gz_rads: number,
      }),
      optical_pulse: z.object({
        ir_raw: number,
        signal_present: z.boolean(),
        bpm_estimate: number,
        validated_for_cattle: z.boolean(),
      }),
    }),
    movement: z.object({
      dynamic_accel_rms_ms2: z.number().min(0).nullable(),
      gyro_rms_rads: number,
      samples: z.number().int().nonnegative(),
      activity: z.string(),
      model: z.string(),
    }),
    behavior_ai: z.object({
      model_loaded: z.boolean(),
      model_version: z.string(),
      window_samples: z.number().int(),
      sampling_hz_target: z.number(),
      valid_window: z.boolean(),
      label: labels.or(z.literal('UNKNOWN')).nullable(),
      vote_fraction_unvalidated: z.number().min(0).max(1).nullable(),
      clinical_use: z.literal(false),
      training_data: z.string(),
      dropped_windows: z.number().int().nonnegative(),
      features_v3_1: z.array(z.number().finite()).max(15),
      observed_seconds: z
        .object({
          RESTING: z.number().int().nonnegative(),
          WALKING: z.number().int().nonnegative(),
          EATING: z.number().int().nonnegative(),
          RUMINATING: z.number().int().nonnegative(),
        })
        .optional(),
    }),
    status: z.object({
      mpu6050: z.boolean(),
      bme280: z.boolean(),
      ds18b20: z.boolean(),
      max30102: z.boolean(),
      oled: z.boolean(),
      micro_sd: z.boolean(),
      wifi_connected: z.boolean(),
      rssi_dbm: z.number().int().min(-127).max(0),
    }),
  })
  .strict()
  .transform((raw) => ({
    schemaVersion: 1 as const,
    bootId: `esp32-${raw.boot_id.toString(16).padStart(8, '0')}`,
    sequence: raw.sequence,
    collectedAt:
      raw.timestamp_unix === null ? null : new Date(raw.timestamp_unix * 1000).toISOString(),
    timeValid: raw.timestamp_unix !== null,
    uptimeMs: raw.uptime_ms,
    sensors: {
      neckTemperatureC: raw.sensors.collar_temperature_c,
      ambientTemperatureC: raw.sensors.ambient_temperature_c,
      humidityPercent: raw.sensors.ambient_humidity_pct,
      heartRateBpm: raw.sensors.optical_pulse.signal_present
        ? raw.sensors.optical_pulse.bpm_estimate
        : null,
      motionIntensity: raw.movement.dynamic_accel_rms_ms2,
    },
    behavior: {
      label:
        raw.behavior_ai.model_loaded && raw.behavior_ai.valid_window
          ? (
              {
                RESTING: 'resting',
                WALKING: 'walking',
                EATING: 'grazing',
                RUMINATING: 'ruminating',
                UNKNOWN: null,
              } as const
            )[raw.behavior_ai.label ?? 'UNKNOWN']
          : null,
      confidence: null, // Unvalidated vote fractions are preserved in raw diagnostics only.
      modelVersion: raw.behavior_ai.model_loaded ? raw.behavior_ai.model_version : null,
    },
    device: {
      wifiRssiDbm: raw.status.wifi_connected ? raw.status.rssi_dbm : null,
      batteryVoltageV: null,
      firmwareVersion: raw.firmware_version,
    },
    firmware: raw,
  }))
