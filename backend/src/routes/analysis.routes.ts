import { Hono } from 'hono'
import { timingSafeEqual } from 'node:crypto'
import type { AppEnv } from '../types/http.ts'
import { firestore } from '../config/firebase.ts'
import { evaluateCow } from '../services/prediction.service.ts'

const routes = new Hono<AppEnv>()
// One daily Hobby-compatible run; open dashboards also request the latest completed hour.
routes.get('/analysis/periodic', async (context) => {
  const secret = process.env.CRON_SECRET
  const supplied = context.req.header('Authorization') ?? ''
  const expected = `Bearer ${secret}`
  if (
    !secret ||
    Buffer.byteLength(supplied) !== Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))
  )
    return context.json({ error: 'unauthorized' }, 401)
  const farmId = process.env.ANALYSIS_FARM_ID
  if (!farmId || !/^[A-Za-z0-9_-]{1,80}$/.test(farmId))
    return context.json({ error: 'analysis_farm_not_configured' }, 503)
  const cattle = await firestore().collection(`farms/${farmId}/cattle`).orderBy('id').limit(3).get()
  const results = await Promise.all(
    cattle.docs.map(async (cow) => ({
      cowId: cow.id,
      status: (await evaluateCow(farmId, cow.id)).status,
    })),
  )
  return context.json({ results })
})
export default routes
