import { Hono } from 'hono'
import { z } from 'zod'
import { authenticate } from '../auth'
import { ingestTelemetry, listDevices, registerDevice, revokeDevice } from '../devices'
import { parseTelemetry } from '../telemetry'

const validId = (value: string) => /^[A-Za-z0-9_-]{1,80}$/.test(value)
export function registerDeviceRoutes(app: Hono) {
  app.get('/devices', async (context) => {
    const user = await authenticate(context.req.header('Authorization'))
    if (!user) return context.json({ error: 'unauthorized' }, 401)
    try {
      return context.json({ devices: await listDevices(user) })
    } catch {
      return context.json({ error: 'storage_unavailable' }, 503)
    }
  })
  app.post('/devices', async (context) => {
    const user = await authenticate(context.req.header('Authorization'))
    if (!user) return context.json({ error: 'unauthorized' }, 401)
    if (user.role !== 'admin') return context.json({ error: 'forbidden' }, 403)
    const input = z
      .object({
        cowId: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),
        label: z.string().trim().min(2).max(80),
      })
      .safeParse(await context.req.json().catch(() => null))
    if (!input.success) return context.json({ error: 'invalid_payload' }, 400)
    try {
      return context.json(await registerDevice(user, input.data), 201)
    } catch (error) {
      if (error instanceof Error && error.message === 'cow_not_found')
        return context.json({ error: 'cow_not_found' }, 404)
      if (error instanceof Error && error.message === 'device_assigned')
        return context.json({ error: 'device_assigned' }, 409)
      return context.json({ error: 'storage_unavailable' }, 503)
    }
  })
  app.patch('/devices/:id', async (context) => {
    const user = await authenticate(context.req.header('Authorization'))
    if (!user) return context.json({ error: 'unauthorized' }, 401)
    if (user.role !== 'admin') return context.json({ error: 'forbidden' }, 403)
    if (!validId(context.req.param('id'))) return context.json({ error: 'invalid_path' }, 400)
    const input = z
      .object({ status: z.literal('revoked') })
      .safeParse(await context.req.json().catch(() => null))
    if (!input.success) return context.json({ error: 'invalid_payload' }, 400)
    try {
      await revokeDevice(user, context.req.param('id'))
      return context.json({ status: 'revoked' })
    } catch (error) {
      return error instanceof Error && error.message === 'not_found'
        ? context.json({ error: 'not_found' }, 404)
        : context.json({ error: 'storage_unavailable' }, 503)
    }
  })
  app.post('/device/telemetry', async (context) => {
    const id = context.req.header('X-Device-ID') ?? ''
    const credential = context.req.header('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
    if (!validId(id) || !credential) return context.json({ error: 'unauthorized' }, 401)
    const input = parseTelemetry(await context.req.json().catch(() => null))
    if (!input.success)
      return context.json(
        {
          error: 'invalid_payload',
          issues: input.error.issues.map(({ path, code }) => ({ path, code })),
        },
        400,
      )
    try {
      return context.json(await ingestTelemetry(id, credential, input.data))
    } catch (error) {
      if (error instanceof Error && error.message === 'unauthorized')
        return context.json({ error: 'unauthorized' }, 401)
      if (error instanceof Error && error.message === 'invalid_time')
        return context.json({ error: 'invalid_time' }, 400)
      return context.json({ error: 'storage_unavailable' }, 503)
    }
  })
  app.post('/device/evaluate', (context) =>
    context.json({ status: 'unavailable', reason: 'A validated model is not configured.' }, 503),
  )
}
