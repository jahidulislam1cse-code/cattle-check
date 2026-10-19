import { serve } from '@hono/node-server'
import { createRuntimeApp } from './runtime.ts'

const app = createRuntimeApp()
const hostname = process.env.HOST || '127.0.0.1'

serve({ fetch: app.fetch, port: Number(process.env.PORT || 8787), hostname }, (info) => {
  console.log(`Cattle Check listening on http://${hostname}:${info.port}`)
})
