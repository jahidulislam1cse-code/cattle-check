import { z } from 'zod'

const telemetrySchema = z
  .object({
    schemaVersion: z.literal(1),
    bootId: z.string().min(8).max(80),
    sequence: z.number().int().nonnegative().max(2_000_000_000),
    collectedAt: z.string().datetime().nullable(),
    timeValid: z.boolean(),
    uptimeMs: z.number().int().nonnegative().optional(),
    sensors: z.object({
      neckTemperatureC: z.number().min(0).max(60).nullable().optional(),
      ambientTemperatureC: z.number().min(-30).max(70).nullable().optional(),
      humidityPercent: z.number().min(0).max(100).nullable().optional(),
      heartRateBpm: z.number().min(20).max(250).nullable().optional(),
      motionIntensity: z.number().min(0).max(1000).nullable().optional(),
    }),
    behavior: z
      .object({
        label: z.enum(['resting', 'walking', 'grazing', 'ruminating']).nullable(),
        confidence: z.number().min(0).max(1).nullable(),
        modelVersion: z.string().max(80).nullable(),
      })
      .optional(),
    device: z.object({
      wifiRssiDbm: z.number().int().min(-127).max(0).nullable().optional(),
      batteryVoltageV: z.number().min(0).max(30).nullable().optional(),
      firmwareVersion: z.string().max(80),
    }),
  })
  .strict()

export type TelemetryPayload = z.infer<typeof telemetrySchema>
export const parseTelemetry = (value: unknown) => telemetrySchema.safeParse(value)
export const telemetryRecordId = (
  deviceId: string,
  payload: Pick<TelemetryPayload, 'bootId' | 'sequence'>,
) =>
  `${deviceId}_${payload.bootId}_${payload.sequence}`.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 180)
export const isStale = (lastReceivedMs: number | null, nowMs = Date.now(), thresholdMs = 180_000) =>
  lastReceivedMs === null || nowMs - lastReceivedMs > thresholdMs
