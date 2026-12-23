import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api-auth'
import { isDeveloper } from '@/lib/devAccess'
import { adminDb } from '@/lib/firebase-admin'
import { getSubscriptionState } from '@/lib/services/subscriptionServer'

export async function GET(request: NextRequest) {
  const authResult = await requireAuth(request)
  if ('response' in authResult) return authResult.response
  const { caller } = authResult

  if (!isDeveloper(caller.email, caller.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    const hospitalsSnap = await adminDb.ref('hospitals').once('value')
    if (!hospitalsSnap.exists()) {
      return NextResponse.json({ items: [] })
    }

    const entries: { hospitalId: string; name: string; code: string; staffCount: number; patientCount: number }[] = []
    hospitalsSnap.forEach((child) => {
      const val = child.val() || {}
      const profile = val.profile || {}
      const staffCount = val.staff ? Object.keys(val.staff).length : 0
      const patientCount = val.patients ? Object.keys(val.patients).length : 0
      entries.push({
        hospitalId: child.key!,
        name: profile.name || val.name || 'Unnamed Hospital',
        code: profile.hospitalCode || val.hospitalCode || '—',
        staffCount,
        patientCount,
      })
    })

    const items = await Promise.all(
      entries.map(async (e) => {
        const state = await getSubscriptionState(e.hospitalId)
        const lastPayment = state.payments.find((p) => !p.voided) || null
        return {
          ...e,
          state,
          lastPayment,
        }
      })
    )

    return NextResponse.json({ items })
  } catch {
    return NextResponse.json({ error: 'Failed to load billing overview' }, { status: 500 })
  }
}
