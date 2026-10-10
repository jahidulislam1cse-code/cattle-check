import { Hono } from 'hono'
import { z } from 'zod'
import { authenticate } from '../auth'
import { createStaff, listStaff, updateStaff } from '../staff'

const newStaff = z.object({
  email: z.string().email().max(254),
  displayName: z.string().trim().min(2).max(80),
  role: z.enum(['farmer', 'veterinarian']),
  assignedCowIds: z.array(z.string()).max(100),
})
const staffUpdate = z
  .object({
    assignedCowIds: z.array(z.string()).max(100).optional(),
    active: z.boolean().optional(),
  })
  .refine((value) => value.assignedCowIds !== undefined || value.active !== undefined)

export function registerStaffRoutes(app: Hono) {
  app.get('/staff', async (context) => {
    const user = await authenticate(context.req.header('Authorization'))
    if (!user) return context.json({ error: 'unauthorized' }, 401)
    if (user.role !== 'admin') return context.json({ error: 'forbidden' }, 403)
    try {
      return context.json({ staff: await listStaff(user) })
    } catch {
      return context.json({ error: 'storage_unavailable' }, 503)
    }
  })
  app.post('/staff', async (context) => {
    const user = await authenticate(context.req.header('Authorization'))
    if (!user) return context.json({ error: 'unauthorized' }, 401)
    if (user.role !== 'admin') return context.json({ error: 'forbidden' }, 403)
    const input = newStaff.safeParse(await context.req.json().catch(() => null))
    if (!input.success) return context.json({ error: 'invalid_payload' }, 400)
    try {
      return context.json(await createStaff(user, input.data), 201)
    } catch (error) {
      if (error instanceof Error && error.message === 'email_exists')
        return context.json({ error: 'email_exists' }, 409)
      if (error instanceof Error && error.message === 'invalid_assignments')
        return context.json({ error: 'invalid_assignments' }, 400)
      return context.json({ error: 'storage_unavailable' }, 503)
    }
  })
  app.patch('/staff/:uid', async (context) => {
    const user = await authenticate(context.req.header('Authorization'))
    if (!user) return context.json({ error: 'unauthorized' }, 401)
    if (user.role !== 'admin') return context.json({ error: 'forbidden' }, 403)
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(context.req.param('uid')))
      return context.json({ error: 'invalid_path' }, 400)
    const input = staffUpdate.safeParse(await context.req.json().catch(() => null))
    if (!input.success) return context.json({ error: 'invalid_payload' }, 400)
    try {
      return context.json(await updateStaff(user, context.req.param('uid'), input.data))
    } catch (error) {
      if (error instanceof Error && error.message === 'not_found')
        return context.json({ error: 'not_found' }, 404)
      if (error instanceof Error && error.message === 'invalid_assignments')
        return context.json({ error: 'invalid_assignments' }, 400)
      return context.json({ error: 'storage_unavailable' }, 503)
    }
  })
}
