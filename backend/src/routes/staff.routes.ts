import { Hono } from 'hono'
import type { AppEnv } from '../types/http'
import * as controller from '../controllers/staff.controller'
import { requireMember, requireAdmin } from '../middleware/auth.middleware'
import { validateBody, validateUid } from '../middleware/validation.middleware'
import { newStaffSchema, staffUpdateSchema } from '../validators/staff.schema'

const routes = new Hono<AppEnv>()
routes.use('*', requireMember, requireAdmin)
routes.get('/', controller.list)
routes.post('/', validateBody(newStaffSchema), controller.create)
routes.patch('/:uid', validateUid, validateBody(staffUpdateSchema), controller.update)
export default routes
