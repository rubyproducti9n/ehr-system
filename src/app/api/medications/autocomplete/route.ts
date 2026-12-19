import { NextResponse } from 'next/server'
import { adminAuth, adminDb } from '@/lib/firebase-admin'
import { isDeveloper } from '@/lib/devAccess'

export async function GET(request: Request) {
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
    const uid = decoded.uid

    const { searchParams } = new URL(request.url)
    const requestedHospitalId = searchParams.get('hospitalId') || ''

    const userSnap = await adminDb.ref(`users/${uid}`).get()
    if (!userSnap.exists()) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const userData = userSnap.val()
    const hospitalId = requestedHospitalId || userData.activeHospitalId || userData.hospitalId || ''
    if (!hospitalId) {
      return NextResponse.json({ error: 'hospitalId is required' }, { status: 400 })
    }

    const isDev = isDeveloper(decoded.email || userData.email, userData.role)
    const belongsToHospital = Boolean(userData.hospitals && userData.hospitals[hospitalId])

    if (!isDev && !belongsToHospital) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const medsSnap = await adminDb.ref(`medications/${hospitalId}`).get()
    if (!medsSnap.exists()) {
      return NextResponse.json({ medications: [] })
    }

    const raw = medsSnap.val() as Record<string, any>
    const medications = Object.entries(raw).map(([id, m]) => ({
      id,
      name: m.name || '',
      strength: m.strength || '',
      form: m.form || '',
      price: typeof m.price === 'number' ? m.price : undefined,
    }))

    return NextResponse.json({ medications })
  } catch (err: any) {
    console.error('medications autocomplete error:', err)
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    )
  }
}
