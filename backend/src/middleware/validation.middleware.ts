import { createMiddleware } from 'hono/factory'
import type { ZodTypeAny, z } from 'zod'
import type { AppContext, AppEnv } from '../types/http.ts'

export function validateBody(schema: ZodTypeAny, includeIssues = false) {
  return createMiddleware<AppEnv>(async (context, next) => {
    const result = schema.safeParse(await context.req.json().catch(() => null))
    if (!result.success)
      return context.json(
        {
          error: 'invalid_payload',
          ...(includeIssues
            ? { issues: result.error.issues.map(({ path, code }) => ({ path, code })) }
            : {}),
        },
        400,
      )
    context.set('validatedBody', result.data)
    await next()
  })
}

export function body<T extends ZodTypeAny>(context: AppContext, _schema: T): z.infer<T> {
  return context.get('validatedBody') as z.infer<T>
}

export function validateIds(...names: string[]) {
  return createMiddleware<AppEnv>(async (context, next) => {
    if (names.some((name) => !/^[A-Za-z0-9_-]{1,80}$/.test(context.req.param(name) ?? ''))) {
      return context.json({ error: 'invalid_path' }, 400)
    }
    await next()
  })
}

export const validateUid = createMiddleware<AppEnv>(async (context, next) => {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(context.req.param('uid') ?? ''))
    return context.json({ error: 'invalid_path' }, 400)
  await next()
})
