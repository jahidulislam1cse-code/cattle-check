import type { ErrorHandler } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'
import type { AppEnv } from '../types/http.ts'

const statusByCode: Record<string, ContentfulStatusCode> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  cow_not_found: 404,
  email_exists: 409,
  device_assigned: 409,
  invalid_assignments: 400,
  invalid_time: 400,
}

export const handleError: ErrorHandler<AppEnv> = (error, context) => {
  const status = statusByCode[error.message]
  return status
    ? context.json({ error: error.message }, status)
    : context.json({ error: 'storage_unavailable' }, 503)
}
