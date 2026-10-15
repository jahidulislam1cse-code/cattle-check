import { Hono } from 'hono'
import type { AppEnv } from '../types/http.ts'
import * as controller from '../controllers/staff.controller.ts'
import { requireMember, requireAdmin } from '../middleware/auth.middleware.ts'
import { validateBody, validateUid } from '../middleware/validation.middleware.ts'
import { newStaffSchema, staffUpdateSchema } from '../validators/staff.schema.ts'

const routes = new Hono<AppEnv>()
routes.use('*', requireMember, requireAdmin)
routes.get('/', controller.list)
routes.post('/', validateBody(newStaffSchema), controller.create)
routes.patch('/:uid', validateUid, validateBody(staffUpdateSchema), controller.update)
export default routes
