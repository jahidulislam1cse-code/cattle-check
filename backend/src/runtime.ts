import { Hono } from 'hono'
import { serveStatic } from '@hono/node-server/serve-static'
import { bodyLimit } from 'hono/body-limit'
import api from './app.ts'

// The listening server owns static assets and the internal Python bridge.
// The Vercel entry keeps using its native static hosting and Python function.
export function createRuntimeApp(root = './dist') {
  const app = new Hono()
  app.route('/', api)
  app.use('/api/predict', bodyLimit({ maxSize: 8192 }))
  app.post('/api/predict', async (context) => {
    const endpoint = process.env.ML_PREDICT_URL
    if (!endpoint) return context.json({ error: 'inference_unavailable' }, 503)
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: context.req.header('Authorization') || '',
          'Content-Type': 'application/json',
        },
        body: await context.req.text(),
        signal: AbortSignal.timeout(20_000),
        redirect: 'error',
      })
      return new Response(response.body, {
        status: response.status,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      })
    } catch {
      return context.json({ error: 'inference_unavailable' }, 503)
    }
  })
  app.all('/api/predict', (context) => context.json({ error: 'method_not_allowed' }, 405))
  app.all('/api/*', (context) => context.json({ error: 'not_found' }, 404))
  app.all('/api', (context) => context.json({ error: 'not_found' }, 404))
  app.use('*', serveStatic({ root }))
  app.get('*', async (context, next) => {
    if (/\.[^/]+$/.test(context.req.path)) return context.notFound()
    return serveStatic({ root, path: 'index.html' })(context, next)
  })
  return app
}
