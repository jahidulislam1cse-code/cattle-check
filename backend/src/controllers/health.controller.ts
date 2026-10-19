import { isFirebaseConfigured } from '../config/firebase.ts'
import type { AppContext } from '../types/http.ts'

export const health = (context: AppContext) =>
  context.json({
    status: 'ok',
    service: 'cattle-check-api',
    storage: isFirebaseConfigured() ? 'unverified' : 'unavailable',
    mode: process.env.FIRESTORE_EMULATOR_HOST
      ? 'test'
      : process.env.APP_ENV === 'production' || process.env.VERCEL_ENV === 'production'
        ? 'production'
        : 'development',
  })
