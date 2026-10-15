import { cors } from 'hono/cors'
import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../types/http.ts'

export const corsMiddleware = cors({
  origin: (origin) => {
    const allowed = (process.env.ALLOWED_ORIGINS ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
    return allowed.includes(origin) ? origin : ''
  },
  allowHeaders: ['Authorization', 'Content-Type', 'X-Device-ID'],
  allowMethods: ['GET', 'POST', 'PATCH'],
})

export const securityHeaders = createMiddleware<AppEnv>(async (context, next) => {
  context.header('X-Content-Type-Options', 'nosniff')
  context.header('Referrer-Policy', 'strict-origin-when-cross-origin')
  context.header('X-Frame-Options', 'DENY')
  context.header('Cache-Control', 'no-store')
  await next()
})
