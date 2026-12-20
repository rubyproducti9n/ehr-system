import { NextResponse } from 'next/server'
import { adminAuth, adminDb } from '@/lib/firebase-admin'
import { isDeveloper } from '@/lib/devAccess'

export interface VerifiedCaller {
  uid: string
  email: string | undefined
  role: string | null
  userData: Record<string, any> | null
}

export async function requireAuth(
  request: Request
): Promise<{ caller: VerifiedCaller } | { response: NextResponse }> {
  if (!adminAuth || !adminDb) {
    return {
      response: NextResponse.json(
        { error: 'Firebase Admin is not configured.' },
        { status: 500 }
      ),
    }
  }

  const authHeader = request.headers.get('authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token) {
    return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token)
    const snap = await adminDb.ref(`users/${decoded.uid}`).get()
    const userData = snap.exists() ? snap.val() : null
    return {
      caller: {
        uid: decoded.uid,
        email: decoded.email || userData?.email,
        role: userData?.role || null,
        userData,
      },
    }
  } catch {
    return { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  }
}

export async function requireDeveloper(
  request: Request
): Promise<{ caller: VerifiedCaller } | { response: NextResponse }> {
  const authResult = await requireAuth(request)
  if ('response' in authResult) return authResult

  const { caller } = authResult
  if (!isDeveloper(caller.email, caller.role)) {
    return { response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }
  return { caller }
}
