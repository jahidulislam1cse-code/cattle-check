import { Hono } from 'hono'
import type { AppEnv } from '../types/http.ts'
import * as controller from '../controllers/device.controller.ts'
import {
  requireMember,
  requireCowAccess,
  requireAdmin,
  requireDeviceCredentials,
} from '../middleware/auth.middleware.ts'
import { validateBody, validateIds } from '../middleware/validation.middleware.ts'
import { deviceSchema, revokeDeviceSchema } from '../validators/device.schema.ts'
import { telemetrySchema } from '../validators/telemetry.schema.ts'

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
telemetryRoutes.post(
  '/evaluate/:cowId',
  requireMember,
  validateIds('cowId'),
  requireCowAccess(),
  controller.evaluate,
)
