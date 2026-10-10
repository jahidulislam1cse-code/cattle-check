import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { isFirebaseConfigured } from './auth'
import { registerWorkspaceRoutes } from './routes/workspace'
import { registerStaffRoutes } from './routes/staff'
import { registerDeviceRoutes } from './routes/devices'

const app = new Hono().basePath('/api/v1')
app.use(
  '*',
  cors({
    origin: (origin) => {
      if (!origin) return ''
      const allowed = (process.env.ALLOWED_ORIGINS ?? '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean)
      return allowed.includes(origin) ? origin : ''
    },
    allowHeaders: ['Authorization', 'Content-Type', 'X-Device-ID'],
    allowMethods: ['GET', 'POST', 'PATCH'],
  }),
)
app.use('*', async (context, next) => {
  context.header('X-Content-Type-Options', 'nosniff')
  context.header('Referrer-Policy', 'strict-origin-when-cross-origin')
  context.header('X-Frame-Options', 'DENY')
  await next()
})
app.get('/health', (context) =>
  context.json({
    status: 'ok',
    service: 'cattle-check-api',
    storage: isFirebaseConfigured() ? 'unverified' : 'unavailable',
    mode: 'prototype',
  }),
)
registerWorkspaceRoutes(app)
registerStaffRoutes(app)
registerDeviceRoutes(app)
app.notFound((context) => context.json({ error: 'not_found' }, 404))

export default app
