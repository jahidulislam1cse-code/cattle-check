import { Hono } from 'hono'
import type { AppEnv } from '../types/http'
import { health } from '../controllers/health.controller'
import workspaceRoutes from './workspace.routes'
import staffRoutes from './staff.routes'
import { deviceRoutes, telemetryRoutes } from './device.routes'

const routes = new Hono<AppEnv>()
routes.get('/health', health)
routes.route('/staff', staffRoutes)
routes.route('/devices', deviceRoutes)
routes.route('/device', telemetryRoutes)
routes.route('/', workspaceRoutes)
export default routes
