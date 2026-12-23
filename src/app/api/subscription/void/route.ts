import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api-auth'
import { isDeveloper } from '@/lib/devAccess'
import { getSubscriptionState, voidLastPayment } from '@/lib/services/subscriptionServer'

export async function POST(request: NextRequest) {
  const authResult = await requireAuth(request)
  if ('response' in authResult) return authResult.response
  const { caller } = authResult

  if (!isDeveloper(caller.email, caller.role)) {
    return NextResponse.json({ error: 'Forbidden: Developer access required' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { hospitalId, reason } = body
    if (!hospitalId) {
      return NextResponse.json({ error: 'hospitalId is required' }, { status: 400 })
    }

    const result = await voidLastPayment(
      hospitalId,
      {
        uid: caller.uid,
        email: caller.email || '',
        displayName: caller.email || 'Developer',
        role: caller.role || 'dev',
      },
      reason || ''
    )
    const state = await getSubscriptionState(hospitalId)
    return NextResponse.json({ ...result, state })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to void payment' },
      { status: 400 }
    )
  }
}
