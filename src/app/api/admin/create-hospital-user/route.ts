import { adminAuth, adminDb } from '@/lib/firebase-admin'
import { isDeveloper } from '@/lib/devAccess'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    if (!adminAuth || !adminDb) {
      return NextResponse.json(
        { error: 'Firebase Admin is not configured. Please check FIREBASE_SERVICE_ACCOUNT_KEY in .env.local.' },
        { status: 500 }
      )
    }

    const authHeader = request.headers.get('authorization') || ''
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let decoded
    try {
      decoded = await adminAuth.verifyIdToken(token)
    } catch {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { email, password, displayName, hospitalId, role } = await request.json()

    if (!email || !password || !hospitalId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const callerSnap = await adminDb.ref(`users/${decoded.uid}`).get()
    const callerData = callerSnap.exists() ? callerSnap.val() : null
    const isDev = isDeveloper(decoded.email || callerData?.email, callerData?.role)
    const isHospitalSuperAdmin = callerData?.hospitals?.[hospitalId]?.role === 'super_admin'

    if (!isDev && !isHospitalSuperAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // 1. Create or get Firebase Auth account
    let uid: string
    try {
      const userRecord = await adminAuth.createUser({
        email,
        password,
        displayName: displayName || email.split('@')[0],
        emailVerified: false,
      })
      uid = userRecord.uid
    } catch (createErr: any) {
      // If user already exists in auth, retrieve uid and link
      if (createErr.code === 'auth/email-already-exists') {
        const existingUser = await adminAuth.getUserByEmail(email)
        uid = existingUser.uid
      } else {
        throw createErr
      }
    }

    // 2. Fetch hospitalCode from database
    const codeSnap = await adminDb.ref(`hospitals/${hospitalId}/profile/hospitalCode`).get()
    const hospitalCode = codeSnap.exists() ? codeSnap.val() : ''
    const now = new Date().toISOString()
    const assignedRole = role ?? 'super_admin'

    // 3. Create or update user profile in /users/{uid}
    await adminDb.ref(`users/${uid}`).update({
      email,
      displayName: displayName || email.split('@')[0],
      activeHospitalId: hospitalId,
      activeHospitalCode: hospitalCode,
      isActive: true,
      role: assignedRole,
      createdAt: now,
      [`hospitals/${hospitalId}/role`]: assignedRole,
      [`hospitals/${hospitalId}/hospitalCode`]: hospitalCode,
      [`hospitals/${hospitalId}/joinedAt`]: now,
    })

    // 4. Also register user under /hospitals/{hospitalId}/staff/{uid}
    await adminDb.ref(`hospitals/${hospitalId}/staff/${uid}`).set({
      uid,
      email,
      displayName: displayName || email.split('@')[0],
      role: assignedRole,
      joinedAt: now,
      isActive: true,
    })

    return NextResponse.json({ uid, success: true })
  } catch (err: any) {
    console.error('create-hospital-user error:', err)
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 })
  }
}
