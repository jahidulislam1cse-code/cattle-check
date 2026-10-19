// Generated scenario inputs, never model predictions. End-of-interval timestamps match firmware.
export const testFarmId = 'integration-test'
export const testCowId = 'willow'
export const testDeviceId = 'CC-SYNTHETIC-TEST'
const profiles = [
  { minutes: [30, 10, 12, 8], air: 28, humidity: 70, neck: 35, motion: 1.2 },
  { minutes: [38, 5, 12, 5], air: 38, humidity: 85, neck: 37, motion: 0.8 },
  { minutes: [45, 3, 7, 5], air: 29, humidity: 72, neck: 35.5, motion: 0.4 },
  { minutes: [20, 25, 10, 5], air: 29, humidity: 70, neck: 35.4, motion: 1.2 },
  { minutes: [30, 10, 12, 8], air: 28, humidity: 69, neck: 35.1, motion: 1.1 },
  { minutes: [29, 11, 12, 8], air: 28.5, humidity: 70, neck: 35.2, motion: 1.1 },
]
const labels = ['RESTING', 'WALKING', 'EATING', 'RUMINATING'] as const
export function* generatedTelemetry(end: number) {
  const start = end - 6 * 3_600_000
  for (let index = 0; index < 2160; index++) {
    const hourIndex = Math.floor(index / 360),
      slot = index % 360
    const profile = profiles[hourIndex]
    const counts = Object.fromEntries(labels.map((label) => [label, 0]))
    let lastLabel: (typeof labels)[number] = 'RESTING'
    for (let w = slot * 2; w < slot * 2 + 2; w++) {
      let threshold = 0
      for (let b = 0; b < labels.length; b++) {
        threshold += profile.minutes[b] * 12
        if (w < threshold) {
          lastLabel = labels[b]
          counts[lastLabel] += 5
          break
        }
      }
    }
    const wave = Math.sin((slot / 360) * 2 * Math.PI)
    const motion = profile.motion * (1 + 0.12 * wave)
    yield {
      schema_version: 1,
      firmware_version: 'synthetic-test-1',
      device_id: testDeviceId,
      boot_id: 20261019,
      sequence: index + 1,
      uptime_ms: (index + 1) * 10000,
      timestamp_unix: (start + (index + 1) * 10000) / 1000,
      sensors: {
        ambient_temperature_c: profile.air + 0.5 * wave,
        ambient_humidity_pct: profile.humidity - 2 * wave,
        ambient_pressure_hpa: null,
        collar_temperature_c: profile.neck + 0.1 * wave,
        imu: {
          ax_ms2: null,
          ay_ms2: null,
          az_ms2: null,
          gx_rads: null,
          gy_rads: null,
          gz_rads: null,
        },
        optical_pulse: {
          ir_raw: null,
          signal_present: false,
          bpm_estimate: null,
          validated_for_cattle: false,
        },
      },
      movement: {
        dynamic_accel_rms_ms2: motion,
        gyro_rms_rads: null,
        samples: 250,
        activity: 'UNKNOWN',
        model: 'synthetic-scenario-1',
      },
      behavior_ai: {
        model_loaded: true,
        model_version: 'synthetic-scenario-1',
        window_samples: 250,
        sampling_hz_target: 50,
        valid_window: true,
        label: lastLabel,
        vote_fraction_unvalidated: null,
        clinical_use: false,
        training_data: 'SYNTHETIC_ONLY',
        dropped_windows: 0,
        features_v3_1: [],
        observed_seconds: counts,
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
  }
}
