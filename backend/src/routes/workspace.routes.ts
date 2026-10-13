import { Hono } from 'hono'
import type { AppEnv } from '../types/http'
import * as controller from '../controllers/workspace.controller'
import { requireMember, requireAdmin, requireCowAccess } from '../middleware/auth.middleware'
import { validateBody, validateIds } from '../middleware/validation.middleware'
import { profileSchema, cowSchema, noteSchema, alertSchema } from '../validators/workspace.schema'

const routes = new Hono<AppEnv>()
routes.get('/me', requireMember, controller.me)
routes.patch('/me', requireMember, validateBody(profileSchema), controller.updateMe)
routes.get('/workspace', requireMember, controller.workspace)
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
