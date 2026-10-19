import analysisRoutes from './analysis.routes.ts'
import { Hono } from 'hono'
import type { AppEnv } from '../types/http.ts'
import { health } from '../controllers/health.controller.ts'
import workspaceRoutes from './workspace.routes.ts'
import staffRoutes from './staff.routes.ts'
import { deviceRoutes, telemetryRoutes } from './device.routes.ts'

const routes = new Hono<AppEnv>()
routes.get('/health', health)
routes.route('/', analysisRoutes)
routes.route('/staff', staffRoutes)
routes.route('/devices', deviceRoutes)
routes.route('/device', telemetryRoutes)
routes.route('/', workspaceRoutes)
export default routes
