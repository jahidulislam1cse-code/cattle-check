import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { z } from 'zod'

const app = new Hono().basePath('/api/v1')
app.use('*', cors({ origin: (origin) => {
  if (!origin) return ''
  const allowed = (process.env.ALLOWED_ORIGINS ?? '').split(',').map((value) => value.trim()).filter(Boolean)
  return allowed.includes(origin) ? origin : ''
}, allowHeaders: ['Authorization', 'Content-Type', 'X-Device-ID'], allowMethods: ['GET', 'POST', 'PATCH'] }))
app.use('*', async (context, next) => {
  context.header('X-Content-Type-Options', 'nosniff')
  context.header('Referrer-Policy', 'strict-origin-when-cross-origin')
  context.header('X-Frame-Options', 'DENY')
  await next()
})

app.get('/health', (context) => context.json({ status: 'ok', service: 'cattle-check-api', storage: isFirebaseConfigured() ? 'configured' : 'unavailable', mode: 'prototype' }))
app.get('/me', async (context) => {
  const user = await authenticate(context.req.header('Authorization'))
  if (!user) return context.json({ error: 'unauthorized' }, 401)
  return context.json({ uid: user.uid, role: 'unprovisioned', farms: [] })
})
app.post('/device/telemetry', async (context) => {
  const deviceId = context.req.header('X-Device-ID')
  const token = context.req.header('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!deviceId || !token) return context.json({ error: 'unauthorized' }, 401)
  if (!isFirebaseConfigured()) return context.json({ error: 'storage_unavailable', message: 'Telemetry storage is not configured.' }, 503)
  const result = parseTelemetry(await context.req.json().catch(() => null))
  if (!result.success) return context.json({ error: 'invalid_payload', issues: result.error.issues.map(({ path, code }) => ({ path, code })) }, 400)
  return context.json({ error: 'device_unprovisioned', message: 'This device is not provisioned.' }, 403)
})
app.post('/device/evaluate', async (context) => {
  if (!context.req.header('X-Device-ID') || !context.req.header('Authorization')) return context.json({ error: 'unauthorized' }, 401)
  return context.json({ status: 'unavailable', reason: 'Device provisioning and a validated model are required.' }, 503)
})
app.post('/cattle', async (context) => {
  const user = await authenticate(context.req.header('Authorization'))
  if (!user) return context.json({ error: 'unauthorized' }, 401)
  return context.json({ error: 'forbidden', message: 'An active Admin membership is required.' }, 403)
})
app.post('/predict', (context) => context.json({ error: 'not_found' }, 404))
app.notFound((context) => context.json({ error: 'not_found' }, 404))

const telemetrySchema = z.object({
  schemaVersion: z.literal(1), bootId: z.string().min(8).max(80), sequence: z.number().int().nonnegative().max(2_000_000_000),
  collectedAt: z.string().datetime().nullable(), timeValid: z.boolean(), uptimeMs: z.number().int().nonnegative().optional(),
  sensors: z.object({ neckTemperatureC: z.number().min(0).max(60).nullable().optional(), ambientTemperatureC: z.number().min(-30).max(70).nullable().optional(), humidityPercent: z.number().min(0).max(100).nullable().optional(), heartRateBpm: z.number().min(20).max(250).nullable().optional(), motionIntensity: z.number().min(0).max(1000).nullable().optional() }),
  behavior: z.object({ label: z.enum(['resting', 'walking', 'grazing', 'ruminating']).nullable(), confidence: z.number().min(0).max(1).nullable(), modelVersion: z.string().max(80).nullable() }).optional(),
  device: z.object({ wifiRssiDbm: z.number().int().min(-127).max(0).nullable().optional(), batteryVoltageV: z.number().min(0).max(30).nullable().optional(), firmwareVersion: z.string().max(80) }),
}).strict()

export type TelemetryPayload = z.infer<typeof telemetrySchema>
export const parseTelemetry = (value: unknown) => telemetrySchema.safeParse(value)
export const telemetryRecordId = (deviceId: string, payload: Pick<TelemetryPayload, 'bootId' | 'sequence'>) => `${deviceId}_${payload.bootId}_${payload.sequence}`.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 180)
export const isStale = (lastReceivedMs: number | null, nowMs = Date.now(), thresholdMs = 180_000) => lastReceivedMs === null || nowMs - lastReceivedMs > thresholdMs
const isFirebaseConfigured = () => Boolean(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY)
async function authenticate(header?: string): Promise<{ uid: string } | null> {
  if (!header?.startsWith('Bearer ') || !isFirebaseConfigured()) return null
  try {
    const { initializeApp, cert, getApps } = await import('firebase-admin/app')
    const { getAuth } = await import('firebase-admin/auth')
    const app = getApps()[0] ?? initializeApp({ credential: cert({ projectId: process.env.FIREBASE_PROJECT_ID, clientEmail: process.env.FIREBASE_CLIENT_EMAIL, privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n') }) })
    const decoded = await getAuth(app).verifyIdToken(header.slice(7), true)
    return { uid: decoded.uid }
  } catch { return null }
}

export default app
