import { Hono } from 'hono'
import type { AppEnv } from '../types/http.ts'
import * as controller from '../controllers/workspace.controller.ts'
import { requireMember, requireAdmin, requireCowAccess } from '../middleware/auth.middleware.ts'
import { validateBody, validateIds } from '../middleware/validation.middleware.ts'
import {
  profileSchema,
  cowSchema,
  noteSchema,
  alertSchema,
} from '../validators/workspace.schema.ts'

const routes = new Hono<AppEnv>()
routes.get('/me', requireMember, controller.me)
routes.patch('/me', requireMember, validateBody(profileSchema), controller.updateMe)
routes.get('/workspace', requireMember, controller.workspace)
routes.get(
  '/cattle/:cowId/live',
  requireMember,
  validateIds('cowId'),
  requireCowAccess(),
  controller.live,
)
routes.post('/cattle', requireMember, requireAdmin, validateBody(cowSchema), controller.createCow)
routes.post(
  '/cattle/:cowId/notes',
  requireMember,
  validateIds('cowId'),
  requireCowAccess(false),
  validateBody(noteSchema),
  controller.createNote,
)
routes.patch(
  '/cattle/:cowId/alerts/:alertId',
  requireMember,
  validateIds('cowId', 'alertId'),
  requireCowAccess(),
  validateBody(alertSchema),
  controller.updateAlert,
)
export default routes
