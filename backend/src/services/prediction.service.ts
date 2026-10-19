import { z } from 'zod'
import { createHash, randomUUID } from 'node:crypto'
import { Timestamp } from 'firebase-admin/firestore'
import { firestore } from '../config/firebase.ts'
import { HOUR_MS, summarizeHours } from './aggregation.ts'
export { summarizeHours } from './aggregation.ts'

const patterns = ['NORMAL', 'HEAT_LOAD', 'LOW_ACTIVITY', 'RESTLESS'] as const
const predictionSchema = z
  .object({
    pattern: z.enum(patterns),
    scores: z.object({
      NORMAL: z.number().min(0).max(1),
      HEAT_LOAD: z.number().min(0).max(1),
      LOW_ACTIVITY: z.number().min(0).max(1),
      RESTLESS: z.number().min(0).max(1),
    }),
    data_origin: z.enum(['SYNTHETIC', 'REAL']),
    model_version: z.string(),
    clinical_use: z.literal(false),
    diagnosis: z.literal(false),
    notice: z.string(),
  })
  .refine((value) => Math.abs(Object.values(value.scores).reduce((a, b) => a + b, 0) - 1) < 0.01)
export async function evaluateCow(
  farmId: string,
  cowId: string,
  windowEnd?: number,
): Promise<Record<string, any>> {
  const endpoint = process.env.ML_PREDICT_URL,
    token = process.env.ML_INTERNAL_TOKEN
  if (!endpoint || !token)
    return { status: 'unavailable', reason: 'Cloud inference is not configured.' }
  const end = windowEnd ?? Math.floor((Date.now() - 300_000) / HOUR_MS) * HOUR_MS
  if (!Number.isInteger(end / HOUR_MS) || end > Date.now())
    return { status: 'unavailable', reason: 'Invalid analysis window.' }
  const version = process.env.ML_MODEL_VERSION || 'cloud-synthetic-1'
  const root = firestore().doc(`farms/${farmId}/cattle/${cowId}`)
  const record = root.collection('predictions').doc(`${end}_${encodeURIComponent(version)}`)
  const metadata = await Promise.all([
    root
      .collection('hours')
      .doc(String(end / HOUR_MS - 2))
      .get(),
    root
      .collection('hours')
      .doc(String(end / HOUR_MS - 1))
      .get(),
  ])
  const revision = metadata.map((doc) => doc.data()?.revision ?? 0).join(':')
  const owner = randomUUID(),
    now = Date.now()
  const claim = await firestore().runTransaction(async (tx) => {
    const existing = (await tx.get(record)).data()
    if (existing?.sourceRevision === revision && existing.modelVersion === version) {
      if (existing.status === 'ok') return { ...existing, cached: true }
      if (existing.leaseUntil?.toMillis?.() > now)
        return { status: 'pending', reason: 'Analysis is already running.' }
      if (existing.retryAfter?.toMillis?.() > now)
        return { status: 'unavailable', reason: existing.reason }
    }
    tx.set(record, {
      status: 'pending',
      sourceRevision: revision,
      modelVersion: version,
      windowEnd: Timestamp.fromMillis(end),
      owner,
      leaseUntil: Timestamp.fromMillis(now + 60_000),
    })
    return null
  })
  if (claim) return claim
  let result: Record<string, any>
  try {
    const snapshot = await root
      .collection('telemetry')
      .where('collectedAt', '>', new Date(end - 2 * HOUR_MS))
      .where('collectedAt', '<=', new Date(end))
      .orderBy('collectedAt', 'asc')
      .limit(1501)
      .get()
    const rows = snapshot.docs.map((doc) => doc.data())
    const features = snapshot.size <= 1500 ? summarizeHours(rows, end) : null
    if (!features)
      result = {
        status: 'unavailable',
        reason:
          'Two hours with at least 59 observed minutes each and complete sensor inputs are required.',
      }
    else {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(features),
        signal: AbortSignal.timeout(20_000),
        redirect: 'error',
      })
      if (!response.ok) throw new Error(`Inference returned ${response.status}`)
      const prediction = predictionSchema.parse(await response.json())
      if (prediction.model_version !== version) throw new Error('Model version mismatch')
      result = {
        status: 'ok',
        ...prediction,
        features,
        dataOrigin: rows[0]?.dataOrigin ?? 'DEVICE',
        sourceRevision: revision,
        windowEnd: Timestamp.fromMillis(end),
        modelVersion: version,
        createdAt: Timestamp.now(),
      }
    }
  } catch {
    result = {
      status: 'unavailable',
      reason: 'Cloud model could not execute or returned an incompatible response.',
    }
  }
  await firestore().runTransaction(async (tx) => {
    const stored = (await tx.get(record)).data()
    if (stored?.owner !== owner) return
    if (result.status === 'ok') {
      const latestRef = root.collection('latest').doc('prediction')
      const alert = root
        .collection('alerts')
        .doc(
          `pattern_${createHash('sha256').update(`${farmId}/${cowId}/${end}`).digest('hex').slice(0, 24)}`,
        )
      const [prior, latest] = await Promise.all([tx.get(alert), tx.get(latestRef)])
      if (result.pattern !== 'NORMAL' && result.scores[result.pattern] >= 0.65) {
        tx.set(alert, {
          title: `${result.pattern.replaceAll('_', ' ').toLowerCase()} pattern`,
          detail: 'Experimental model signal. Review observations; not a diagnosis.',
          severity: 'warning',
          status: prior.data()?.status ?? 'open',
          createdAt: prior.data()?.createdAt ?? Timestamp.now(),
          updatedAt: Timestamp.now(),
          windowEnd: Timestamp.fromMillis(end),
          predictionId: record.id,
          dataOrigin: result.dataOrigin,
          experimental: true,
          clinicalUse: false,
          signalActive: true,
        })
      } else if (prior.exists)
        tx.update(alert, {
          signalActive: false,
          status: 'resolved',
          updatedAt: Timestamp.now(),
          detail: 'Reanalysis no longer meets the experimental signal threshold.',
        })
      if ((latest.data()?.windowEnd?.toMillis?.() ?? 0) <= end)
        tx.set(latestRef, { ...result, predictionId: record.id })
    }
    tx.set(record, {
      ...result,
      sourceRevision: revision,
      modelVersion: version,
      windowEnd: Timestamp.fromMillis(end),
      retryAfter: Timestamp.fromMillis(Date.now() + 300_000),
    })
  })
  return result
}
