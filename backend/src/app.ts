import { Hono } from 'hono'
import type { AppEnv } from './types/http.ts'
import routes from './routes/index.ts'
import { corsMiddleware, securityHeaders } from './middleware/security.middleware.ts'
import { handleError } from './middleware/error.middleware.ts'

const app = new Hono<AppEnv>().basePath('/api/v1')
app.use('*', corsMiddleware, securityHeaders)
app.onError(handleError)
app.route('/', routes)
app.notFound((context) => context.json({ error: 'not_found' }, 404))
export default app
