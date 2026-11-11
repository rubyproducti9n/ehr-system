import { getApps, initializeApp, cert, type App } from 'firebase-admin/app'
import { getAuth, type Auth } from 'firebase-admin/auth'
import { getDatabase, type Database } from 'firebase-admin/database'

function getServiceAccount() {
  const serviceAccountKey =
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY || process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT
  if (!serviceAccountKey) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY or FIREBASE_ADMIN_SERVICE_ACCOUNT environment variable is not defined')
  }

  try {
    return JSON.parse(serviceAccountKey)
  } catch {
    try {
      const decoded = Buffer.from(serviceAccountKey.trim(), 'base64').toString('utf-8')
      return JSON.parse(decoded)
    } catch {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY is not a valid JSON or base64 string')
    }
  }
}

let adminApp: App | undefined

if (!getApps().length) {
  try {
    const creds = getServiceAccount()
    adminApp = initializeApp({
      credential: cert(creds),
      databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
    })
  } catch (e: any) {
    console.warn('Firebase Admin failed to initialize:', e?.message)
  }
} else {
  adminApp = getApps()[0]
}

export const adminAuth: Auth = adminApp ? getAuth(adminApp) : (null as unknown as Auth)
export const adminDb: Database = adminApp ? getDatabase(adminApp) : (null as unknown as Database)
export default adminApp
