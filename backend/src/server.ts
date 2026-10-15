import { serve } from '@hono/node-server'
import app from './app.ts'

serve(
  { fetch: app.fetch, port: Number(process.env.PORT || 8787), hostname: '127.0.0.1' },
  (info) => {
    console.log(`Cattle Check API listening on http://127.0.0.1:${info.port}`)
  },
)
