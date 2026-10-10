export const isFirebaseConfigured = () =>
  Boolean(
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY,
  )
export async function authenticate(header?: string): Promise<{ uid: string } | null> {
  if (!header?.startsWith('Bearer ') || !isFirebaseConfigured()) return null
  try {
    const { initializeApp, cert, getApps } = await import('firebase-admin/app')
    const { getAuth } = await import('firebase-admin/auth')
    const app =
      getApps()[0] ??
      initializeApp({
        credential: cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        }),
      })
    const decoded = await getAuth(app).verifyIdToken(header.slice(7), true)
    return { uid: decoded.uid }
  } catch {
    return null
  }
}
