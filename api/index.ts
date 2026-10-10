// Vercel entry point. Route handlers and contracts live in server/.
export { default } from '../server/app'
export { parseTelemetry, telemetryRecordId, isStale } from '../server/telemetry'
export type { TelemetryPayload } from '../server/telemetry'
