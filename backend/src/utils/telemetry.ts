import type { TelemetryPayload } from '../validators/telemetry.schema.ts'

export const telemetryRecordId = (
  deviceId: string,
  payload: Pick<TelemetryPayload, 'bootId' | 'sequence'>,
) =>
  `${deviceId}_${payload.bootId}_${payload.sequence}`.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 180)
export const isStale = (lastReceivedMs: number | null, nowMs = Date.now(), thresholdMs = 180_000) =>
  lastReceivedMs === null || nowMs - lastReceivedMs > thresholdMs
