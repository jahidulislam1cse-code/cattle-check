import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { z } from 'zod'
import { authenticate, isFirebaseConfigured } from './auth'
import { parseTelemetry } from './telemetry'
import { createCow, createNote, readWorkspace, updateAlert } from './workspace'

const app = new Hono().basePath('/api/v1')
const validDocumentId = (value: string) => /^[A-Za-z0-9_-]{1,80}$/.test(value)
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
  return context.json({
    uid: user.uid,
    role: user.role,
    farmId: user.farmId,
    displayName: user.displayName,
    assignedCowIds: user.assignedCowIds,
  })
})
app.get('/workspace', async (context) => {
  const user = await authenticate(context.req.header('Authorization'))
  if (!user) return context.json({ error: 'unauthorized' }, 401)
  try {
    return context.json(await readWorkspace(user))
  } catch {
    return context.json({ error: 'storage_unavailable' }, 503)
  }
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
  if (user.role !== 'admin') return context.json({ error: 'forbidden' }, 403)
  const result = z
    .object({ name: z.string().trim().min(1).max(80) })
    .safeParse(await context.req.json().catch(() => null))
  if (!result.success) return context.json({ error: 'invalid_payload' }, 400)
  try {
    return context.json(await createCow(user, result.data.name), 201)
  } catch {
    return context.json({ error: 'storage_unavailable' }, 503)
  }
})
app.post('/cattle/:cowId/notes', async (context) => {
  const user = await authenticate(context.req.header('Authorization'))
  if (!user) return context.json({ error: 'unauthorized' }, 401)
  if (!validDocumentId(context.req.param('cowId')))
    return context.json({ error: 'invalid_path' }, 400)
  if (
    user.role === 'farmer' ||
    (user.role !== 'admin' && !user.assignedCowIds.includes(context.req.param('cowId')))
  )
    return context.json({ error: 'forbidden' }, 403)
  const result = z
    .object({ text: z.string().trim().min(1).max(2000) })
    .safeParse(await context.req.json().catch(() => null))
  if (!result.success) return context.json({ error: 'invalid_payload' }, 400)
  try {
    return context.json(await createNote(user, context.req.param('cowId'), result.data.text), 201)
  } catch (error) {
    return error instanceof Error && error.message === 'not_found'
      ? context.json({ error: 'not_found' }, 404)
      : context.json({ error: 'storage_unavailable' }, 503)
  }
})
app.patch('/cattle/:cowId/alerts/:alertId', async (context) => {
  const user = await authenticate(context.req.header('Authorization'))
  if (!user) return context.json({ error: 'unauthorized' }, 401)
  if (
    !validDocumentId(context.req.param('cowId')) ||
    !validDocumentId(context.req.param('alertId'))
  )
    return context.json({ error: 'invalid_path' }, 400)
  if (user.role !== 'admin' && !user.assignedCowIds.includes(context.req.param('cowId')))
    return context.json({ error: 'forbidden' }, 403)
  const result = z
    .object({ status: z.enum(['acknowledged', 'resolved']) })
    .safeParse(await context.req.json().catch(() => null))
  if (!result.success) return context.json({ error: 'invalid_payload' }, 400)
  try {
    await updateAlert(
      user,
      context.req.param('cowId'),
      context.req.param('alertId'),
      result.data.status,
    )
    return context.json({ status: 'ok' })
  } catch (error) {
    return error instanceof Error && error.message === 'not_found'
      ? context.json({ error: 'not_found' }, 404)
      : context.json({ error: 'storage_unavailable' }, 503)
  }
})
app.post('/predict', (context) => context.json({ error: 'not_found' }, 404))
app.notFound((context) => context.json({ error: 'not_found' }, 404))

export default app
