import { createMiddleware } from 'hono/factory'
import { authenticate } from '../services/auth.service.ts'
import { canAccessCow } from '../utils/permissions.ts'
import type { AppEnv } from '../types/http.ts'

export const requireMember = createMiddleware<AppEnv>(async (context, next) => {
  const member = await authenticate(context.req.header('Authorization'))
  if (!member) return context.json({ error: 'unauthorized' }, 401)
  context.set('member', member)
  await next()
})

export const requireAdmin = createMiddleware<AppEnv>(async (context, next) => {
  if (context.get('member').role !== 'admin') return context.json({ error: 'forbidden' }, 403)
  await next()
})

export const requireCowAccess = (allowFarmer = true) =>
  createMiddleware<AppEnv>(async (context, next) => {
    const member = context.get('member')
    if (
      !canAccessCow(member, context.req.param('cowId') ?? '') ||
      (!allowFarmer && member.role === 'farmer')
    ) {
      return context.json({ error: 'forbidden' }, 403)
    }
    await next()
  })

export const requireDeviceCredentials = createMiddleware<AppEnv>(async (context, next) => {
  const id = context.req.header('X-Device-ID') ?? ''
  const credential = context.req.header('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || !credential)
    return context.json({ error: 'unauthorized' }, 401)
  context.set('deviceCredentials', { id, credential })
  await next()
})
