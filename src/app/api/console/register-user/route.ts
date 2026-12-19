import { NextResponse } from 'next/server'
import { adminAuth, adminDb } from '@/lib/firebase-admin'
import { isDeveloper } from '@/lib/devAccess'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    if (!adminAuth || !adminDb) {
      return NextResponse.json(
        { error: 'Firebase Admin is not configured.' },
        { status: 500 }
      )
    }

    const authHeader = request.headers.get('authorization') || ''
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const decoded = await adminAuth.verifyIdToken(token)
    const callerUid = decoded.uid
    const callerSnap = await adminDb.ref(`users/${callerUid}/role`).get()
    const callerRole = callerSnap.exists() ? callerSnap.val() : null

    if (!isDeveloper(decoded.email, callerRole)) {
      return NextResponse.json({ error: 'Forbidden: Developer role required' }, { status: 403 })
    }

    const { fullName, email, role, hospitalId, password } = await request.json()
    const cleanName = (fullName || '').trim()
    const cleanEmail = (email || '').trim().toLowerCase()
    const assignedRole = role === 'dev' ? 'dev' : 'super_admin'

    if (!cleanName || !cleanEmail || !password || password.length < 6) {
      return NextResponse.json(
        { error: 'Full name, valid email, and password (min 6 characters) are required.' },
        { status: 400 }
      )
    }

    if (assignedRole === 'super_admin' && !hospitalId) {
      return NextResponse.json(
        { error: 'Hospital selection is required for Admin role.' },
        { status: 400 }
      )
    }

    // Check email uniqueness
    try {
      await adminAuth.getUserByEmail(cleanEmail)
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      )
    } catch (err: any) {
      if (err.code !== 'auth/user-not-found') {
        throw err
      }
    }

    // Fetch hospitalCode and hospitalName if hospitalId is provided
    let hospitalCode = ''
    let hospitalName = ''
    if (hospitalId) {
      const profileSnap = await adminDb.ref(`hospitals/${hospitalId}/profile`).get()
      if (!profileSnap.exists()) {
        return NextResponse.json({ error: 'Selected hospital not found.' }, { status: 404 })
      }
      const profile = profileSnap.val()
      hospitalCode = profile.hospitalCode || ''
      hospitalName = profile.name || hospitalId
    }

    // Create Firebase Auth user
    const userRecord = await adminAuth.createUser({
      email: cleanEmail,
      password,
      displayName: cleanName,
      emailVerified: false,
    })
    const uid = userRecord.uid
    const now = new Date().toISOString()

    // Mirror existing /users/{uid} structure
    const userPayload: Record<string, any> = {
      email: cleanEmail,
      displayName: cleanName,
      isActive: true,
      role: assignedRole,
      createdAt: now,
    }

    if (hospitalId) {
      userPayload.activeHospitalId = hospitalId
      userPayload.activeHospitalCode = hospitalCode
      userPayload[`hospitals/${hospitalId}/role`] = assignedRole
      userPayload[`hospitals/${hospitalId}/hospitalCode`] = hospitalCode
      userPayload[`hospitals/${hospitalId}/joinedAt`] = now
    }

    await adminDb.ref(`users/${uid}`).update(userPayload)

    // Register under /hospitals/{hospitalId}/staff/{uid} if hospitalId is set
    if (hospitalId) {
      await adminDb.ref(`hospitals/${hospitalId}/staff/${uid}`).set({
        uid,
        email: cleanEmail,
        displayName: cleanName,
        role: assignedRole,
        joinedAt: now,
        isActive: true,
      })
    }

    // Record in /consoleCreatedUsers/{uid} for Developer-only listing
    const createdRecord = {
      uid,
      fullName: cleanName,
      email: cleanEmail,
      role: assignedRole,
      hospitalId: hospitalId || null,
      hospitalName: hospitalName || null,
      createdByUid: callerUid,
      createdAt: now,
    }
    await adminDb.ref(`consoleCreatedUsers/${uid}`).set(createdRecord)

    return NextResponse.json({ success: true, user: createdRecord })
  } catch (err: any) {
    console.error('console register-user error:', err)
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    )
  }
}
