import { isFirebaseConfigured } from '../config/firebase'
import type { AppContext } from '../types/http'

export const health = (context: AppContext) =>
  context.json({
    status: 'ok',
    service: 'cattle-check-api',
    storage: isFirebaseConfigured() ? 'unverified' : 'unavailable',
    mode: 'prototype',
  })
