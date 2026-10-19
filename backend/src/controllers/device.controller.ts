import { evaluateCow } from '../services/prediction.service.ts'
import type { AppContext } from '../types/http.ts'
import * as Device from '../models/device.model.ts'
import { body } from '../middleware/validation.middleware.ts'
import { deviceSchema } from '../validators/device.schema.ts'
import { telemetrySchema } from '../validators/telemetry.schema.ts'

export const list = async (context: AppContext) =>
  context.json({ devices: await Device.listDevices(context.get('member')) })
export const register = async (context: AppContext) =>
  context.json(await Device.registerDevice(context.get('member'), body(context, deviceSchema)), 201)
export const revoke = async (context: AppContext) => {
  await Device.revokeDevice(context.get('member'), context.req.param('id')!)
  return context.json({ status: 'revoked' })
}
export const ingest = async (context: AppContext) => {
  const { id, credential } = context.get('deviceCredentials')
  return context.json(await Device.ingestTelemetry(id, credential, body(context, telemetrySchema)))
}
export const evaluate = async (context: AppContext) => {
  const result = await evaluateCow(context.get('member').farmId, context.req.param('cowId')!)
  return context.json(result, result.status === 'ok' ? 200 : 503)
}
