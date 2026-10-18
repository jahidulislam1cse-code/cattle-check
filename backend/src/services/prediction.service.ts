import { z } from 'zod'
import { firestore } from '../config/firebase.ts'

const hour = 3_600_000
const labels = ['RESTING', 'WALKING', 'EATING', 'RUMINATING'] as const
export function summarizeHours(readings: any[], end: number) {
  const buckets = [[], []] as any[][]
  for (const row of readings) {
    if (row.demo || !row.timeValid || !row.firmware?.behavior_ai?.model_loaded) continue
    const time = row.collectedAt?.toMillis?.()
    if (time >= end - 2 * hour && time < end) buckets[time < end - hour ? 0 : 1].push(row)
  }
  const summarize = (rows: any[]) => {
    rows.sort((a, b) => a.collectedAt.toMillis() - b.collectedAt.toMillis())
    const seconds = [0, 0, 0, 0]
    let motion = 0,
      neck = 0,
      air = 0,
      humidity = 0
    let previous = 0
    const versions = new Set<string>(),
      devices = new Set<string>()
    for (const row of rows) {
      const time = row.collectedAt.toMillis()
      const observed = row.firmware.behavior_ai.observed_seconds
      const sensor = row.sensors
      if (
        !observed ||
        ![
          sensor.motionIntensity,
          sensor.neckTemperatureC,
          sensor.ambientTemperatureC,
          sensor.humidityPercent,
        ].every(Number.isFinite)
      )
        return null
      const duration = labels.reduce((sum, label) => sum + observed[label], 0)
      // Reject overlapping, impossible or backlog durations; never impute unobserved minutes.
      if (
        !Number.isFinite(duration) ||
        duration < 0 ||
        duration > 20 ||
        (previous && time - previous < duration * 1000)
      )
        return null
      previous = time
      versions.add(row.firmware.behavior_ai.model_version)
      devices.add(row.deviceId)
      labels.forEach((label, i) => {
        seconds[i] += observed[label]
      })
      motion += sensor.motionIntensity
      neck += sensor.neckTemperatureC
      air += sensor.ambientTemperatureC
      humidity += sensor.humidityPercent
    }
    const total = seconds.reduce((a, b) => a + b, 0)
    if (total < 3540 || total > 3600 || versions.size !== 1 || devices.size !== 1) return null
    return {
      seconds,
      motion: motion / rows.length,
      neck: neck / rows.length,
      air: air / rows.length,
      humidity: humidity / rows.length,
      version: [...versions][0],
      device: [...devices][0],
    }
  }
  const before = summarize(buckets[0]),
    current = summarize(buckets[1])
  if (
    !before ||
    !current ||
    before.motion <= 0 ||
    before.version !== current.version ||
    before.device !== current.device
  )
    return null
  return {
    ambient_temp_c: current.air,
    humidity_pct: current.humidity,
    neck_surface_temp_c: current.neck,
    resting_min: current.seconds[0] / 60,
    walking_min: current.seconds[1] / 60,
    eating_min: current.seconds[2] / 60,
    rumination_proxy_min: current.seconds[3] / 60,
    activity_change_pct: (current.motion / before.motion - 1) * 100,
    surface_temp_change_c: current.neck - before.neck,
  }
}
const predictionSchema = z
  .object({
    pattern: z.string().min(1).max(80),
    scores: z.record(z.number().finite().min(0).max(1)),
    data_origin: z.enum(['SYNTHETIC', 'REAL']),
    model_version: z.string().nullable(),
    clinical_use: z.literal(false),
    diagnosis: z.literal(false),
    notice: z.string(),
  })
  .refine(
    (value) =>
      Object.hasOwn(value.scores, value.pattern) &&
      Math.abs(Object.values(value.scores).reduce((a, b) => a + b, 0) - 1) < 0.01,
  )
export async function evaluateCow(farmId: string, cowId: string) {
  const endpoint = process.env.ML_PREDICT_URL,
    token = process.env.ML_INTERNAL_TOKEN
  if (!endpoint || !token)
    return { status: 'unavailable', reason: 'Cloud inference is not configured.' }
  const end = Math.floor(Date.now() / hour) * hour
  const root = firestore().doc(`farms/${farmId}/cattle/${cowId}`)
  const snapshot = await root
    .collection('telemetry')
    .where('collectedAt', '>=', new Date(end - 2 * hour))
    .where('collectedAt', '<', new Date(end))
    .orderBy('collectedAt', 'asc')
    .limit(3001)
    .get()
  if (snapshot.size > 3000)
    return { status: 'unavailable', reason: 'Telemetry window exceeds the supported size.' }
  const summary = summarizeHours(
    snapshot.docs.map((doc) => doc.data()),
    end,
  )
  if (!summary)
    return {
      status: 'unavailable',
      reason:
        'Two complete hours of measured sensors and observed behavior durations are required.',
    }
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(summary),
      signal: AbortSignal.timeout(20_000),
      redirect: 'error',
    })
    if (!response.ok)
      return {
        status: 'unavailable',
        reason: 'Cloud model or hourly summary is unavailable or incompatible.',
      }
    const result = predictionSchema.parse(await response.json())
    return { status: 'ok', ...result, windowEnd: new Date(end).toISOString() }
  } catch {
    return { status: 'unavailable', reason: 'Cloud inference could not be verified.' }
  }
}
