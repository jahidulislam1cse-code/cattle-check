import { Hono } from 'hono'
import type { AppEnv } from '../types/http'
import * as controller from '../controllers/device.controller'
import {
  requireMember,
  requireAdmin,
  requireDeviceCredentials,
} from '../middleware/auth.middleware'
import { validateBody, validateIds } from '../middleware/validation.middleware'
import { deviceSchema, revokeDeviceSchema } from '../validators/device.schema'
import { telemetrySchema } from '../validators/telemetry.schema'

export const deviceRoutes = new Hono<AppEnv>()
deviceRoutes.use('*', requireMember)
deviceRoutes.get('/', controller.list)
deviceRoutes.post('/', requireAdmin, validateBody(deviceSchema), controller.register)
deviceRoutes.patch(
  '/:id',
  requireAdmin,
  validateIds('id'),
  validateBody(revokeDeviceSchema),
  controller.revoke,
)

export const telemetryRoutes = new Hono<AppEnv>()
telemetryRoutes.post(
  '/telemetry',
  requireDeviceCredentials,
  validateBody(telemetrySchema, true),
  controller.ingest,
)
telemetryRoutes.post('/evaluate', controller.evaluate)
