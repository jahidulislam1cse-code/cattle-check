import { isStale } from './telemetry.ts'
export const asIso = (value: any): string | null => value?.toDate?.()?.toISOString?.() ?? null
export const serializeLatest = (state: any) =>
  !state || state.demo === true
    ? null
    : {
        collectedAt: asIso(state.collectedAt),
        receivedAt: asIso(state.receivedAt),
        timeValid: state.timeValid === true,
        online:
          state.dataOrigin !== 'SYNTHETIC' &&
          !isStale(state.collectedAt?.toMillis?.() ?? null) &&
          !isStale(state.receivedAt?.toMillis?.() ?? null),
        dataOrigin: state.dataOrigin ?? 'DEVICE',
        motionUnit: state.firmware ? 'm/s²' : null,
        behavior: state.behavior?.label ?? null,
        behaviorModelVersion: state.behavior?.modelVersion ?? null,
        sensors: state.sensors ?? {},
        device: state.device ?? {},
        demo: false,
      }
export const serializePrediction = (id: string, item: any) =>
  !item
    ? null
    : {
        id,
        status: item.status,
        reason: item.reason ?? null,
        pattern: item.pattern ?? null,
        scores: item.scores ?? null,
        features: item.features ?? null,
        windowEnd: asIso(item.windowEnd),
        createdAt: asIso(item.createdAt),
        modelVersion: item.modelVersion,
        dataOrigin: item.dataOrigin ?? null,
        trainingDataOrigin: item.data_origin ?? null,
        clinicalUse: false,
      }
