import { Hono } from 'hono'
import { z } from 'zod'
import { authenticate } from '../auth'
import { createCow, createNote, readWorkspace, updateAlert } from '../workspace'
import { updateProfile } from '../staff'

const validId = (value: string) => /^[A-Za-z0-9_-]{1,80}$/.test(value)

export function registerWorkspaceRoutes(app: Hono) {
  app.get('/me', async (context) => {
    const user = await authenticate(context.req.header('Authorization'))
    if (!user) return context.json({ error: 'unauthorized' }, 401)
    return context.json({
      uid: user.uid,
      role: user.role,
      farmId: user.farmId,
      displayName: user.displayName,
      email: user.email,
      assignedCowIds: user.assignedCowIds,
    })
  })
  app.patch('/me', async (context) => {
    const user = await authenticate(context.req.header('Authorization'))
    if (!user) return context.json({ error: 'unauthorized' }, 401)
    const input = z
      .object({ displayName: z.string().trim().min(2).max(80) })
      .safeParse(await context.req.json().catch(() => null))
    if (!input.success) return context.json({ error: 'invalid_payload' }, 400)
    try {
      return context.json(await updateProfile(user, input.data.displayName))
    } catch {
      return context.json({ error: 'storage_unavailable' }, 503)
    }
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
  app.post('/cattle', async (context) => {
    const user = await authenticate(context.req.header('Authorization'))
    if (!user) return context.json({ error: 'unauthorized' }, 401)
    if (user.role !== 'admin') return context.json({ error: 'forbidden' }, 403)
    const input = z
      .object({ name: z.string().trim().min(1).max(80) })
      .safeParse(await context.req.json().catch(() => null))
    if (!input.success) return context.json({ error: 'invalid_payload' }, 400)
    try {
      return context.json(await createCow(user, input.data.name), 201)
    } catch {
      return context.json({ error: 'storage_unavailable' }, 503)
    }
  })
  app.post('/cattle/:cowId/notes', async (context) => {
    const user = await authenticate(context.req.header('Authorization'))
    if (!user) return context.json({ error: 'unauthorized' }, 401)
    const cowId = context.req.param('cowId')
    if (!validId(cowId)) return context.json({ error: 'invalid_path' }, 400)
    if (user.role === 'farmer' || (user.role !== 'admin' && !user.assignedCowIds.includes(cowId)))
      return context.json({ error: 'forbidden' }, 403)
    const input = z
      .object({ text: z.string().trim().min(1).max(2000) })
      .safeParse(await context.req.json().catch(() => null))
    if (!input.success) return context.json({ error: 'invalid_payload' }, 400)
    try {
      return context.json(await createNote(user, cowId, input.data.text), 201)
    } catch (error) {
      return error instanceof Error && error.message === 'not_found'
        ? context.json({ error: 'not_found' }, 404)
        : context.json({ error: 'storage_unavailable' }, 503)
    }
  })
  app.patch('/cattle/:cowId/alerts/:alertId', async (context) => {
    const user = await authenticate(context.req.header('Authorization'))
    if (!user) return context.json({ error: 'unauthorized' }, 401)
    const { cowId, alertId } = context.req.param()
    if (!validId(cowId) || !validId(alertId)) return context.json({ error: 'invalid_path' }, 400)
    if (user.role !== 'admin' && !user.assignedCowIds.includes(cowId))
      return context.json({ error: 'forbidden' }, 403)
    const input = z
      .object({ status: z.enum(['acknowledged', 'resolved']) })
      .safeParse(await context.req.json().catch(() => null))
    if (!input.success) return context.json({ error: 'invalid_payload' }, 400)
    try {
      await updateAlert(user, cowId, alertId, input.data.status)
      return context.json({ status: 'ok' })
    } catch (error) {
      return error instanceof Error && error.message === 'not_found'
        ? context.json({ error: 'not_found' }, 404)
        : context.json({ error: 'storage_unavailable' }, 503)
    }
  })
}
