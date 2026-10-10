import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { authenticate, isFirebaseConfigured } from './auth'
import { parseTelemetry } from './telemetry'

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
app.get('/me', async (context) => {
  const user = await authenticate(context.req.header('Authorization'))
  if (!user) return context.json({ error: 'unauthorized' }, 401)
  return context.json({ uid: user.uid, role: 'unprovisioned', farms: [] })
})
app.post('/device/telemetry', async (context) => {
  const deviceId = context.req.header('X-Device-ID')
  const token = context.req.header('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!deviceId || !token) return context.json({ error: 'unauthorized' }, 401)
  if (!isFirebaseConfigured())
    return context.json(
      { error: 'storage_unavailable', message: 'Telemetry storage is not configured.' },
      503,
    )
  const result = parseTelemetry(await context.req.json().catch(() => null))
  if (!result.success)
    return context.json(
      {
        error: 'invalid_payload',
        issues: result.error.issues.map(({ path, code }) => ({ path, code })),
      },
      400,
    )
  return context.json(
    { error: 'device_unprovisioned', message: 'This device is not provisioned.' },
    403,
  )
})
app.post('/device/evaluate', async (context) => {
  if (!context.req.header('X-Device-ID') || !context.req.header('Authorization'))
    return context.json({ error: 'unauthorized' }, 401)
  return context.json(
    { status: 'unavailable', reason: 'Device provisioning and a validated model are required.' },
    503,
  )
})
app.post('/cattle', async (context) => {
  const user = await authenticate(context.req.header('Authorization'))
  if (!user) return context.json({ error: 'unauthorized' }, 401)
  return context.json(
    { error: 'forbidden', message: 'An active Admin membership is required.' },
    403,
  )
})
app.post('/predict', (context) => context.json({ error: 'not_found' }, 404))
app.notFound((context) => context.json({ error: 'not_found' }, 404))

export default app
