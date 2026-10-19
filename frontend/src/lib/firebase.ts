import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'

const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
})

export const auth = getAuth(app)

if (import.meta.env.VITE_USE_FIREBASE_EMULATORS === 'true') {
  if (!import.meta.env.VITE_FIREBASE_PROJECT_ID?.startsWith('demo-'))
    throw new Error('Emulators require a demo project')
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
}
