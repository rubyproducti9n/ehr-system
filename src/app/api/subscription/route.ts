import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api-auth'
import { isDeveloper } from '@/lib/devAccess'
import { adminDb } from '@/lib/firebase-admin'
import {
  getSubscriptionState,
  updateSubscriptionSettings,
} from '@/lib/services/subscriptionServer'

async function resolveHospitalRole(uid: string, hospitalId: string, topRole: string | null) {
  if (topRole) return topRole
  const snap = await adminDb.ref(`users/${uid}/hospitals/${hospitalId}/role`).once('value')
  return snap.exists() ? (snap.val() as string) : null
}

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request)
  if ('response' in authResult) return authResult.response
  const { caller } = authResult

  const { searchParams } = new URL(request.url)
  const hospitalId = searchParams.get('hospitalId')
  if (!hospitalId) {
    return NextResponse.json({ error: 'hospitalId is required' }, { status: 400 })
  }

  const dev = isDeveloper(caller.email, caller.role)
  const role = await resolveHospitalRole(caller.uid, hospitalId, caller.role)

  if (!dev && !role) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const state = await getSubscriptionState(hospitalId)

  if (dev || role === 'super_admin') {
    return NextResponse.json(state)
  }

  // Non-admin roles receive only minimal restriction info
  return NextResponse.json({
    hospital_id: state.hospital_id,
    restricted: state.stage === 'restricted',
    restriction_mode: state.restriction_mode,
  })
}

export async function PATCH(request: NextRequest) {
  const authResult = await requireAuth(request)
  if ('response' in authResult) return authResult.response
  const { caller } = authResult

  if (!isDeveloper(caller.email, caller.role)) {
    return NextResponse.json({ error: 'Forbidden: Developer access required' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { hospitalId, ...updates } = body
    if (!hospitalId) {
      return NextResponse.json({ error: 'hospitalId is required' }, { status: 400 })
    }
    const updated = await updateSubscriptionSettings(
      hospitalId,
      {
        uid: caller.uid,
        email: caller.email || '',
        displayName: caller.email || 'Developer',
        role: caller.role || 'dev',
      },
      updates
    )
    const state = await getSubscriptionState(hospitalId)
    return NextResponse.json({ subscription: updated, state })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update subscription' },
      { status: 400 }
    )
  }
}
