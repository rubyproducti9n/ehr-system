import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api-auth'
import { adminDb } from '@/lib/firebase-admin'

export async function POST(request: Request) {
  const authResult = await requireAuth(request)
  if ('response' in authResult) return authResult.response

  const { caller } = authResult
  const role = (caller.role || '').toLowerCase()
  const isAllowed = role === 'super_admin' || role === 'admin' || role === 'dev' || role === 'developer'
  if (!isAllowed) {
    return NextResponse.json({ error: 'Permission denied' }, { status: 403 })
  }

  try {
    const body = await request.json()
    const { hospitalId, profile } = body || {}
    if (!hospitalId || typeof hospitalId !== 'string' || !profile || typeof profile !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }

    const ref = adminDb!.ref(`hospitalProfiles/${hospitalId}`)
    const snap = await ref.get()
    const current = snap.exists() ? snap.val() : {}

    await ref.set({
      ...current,
      ...profile,
      updatedAt: new Date().toISOString(),
    })

    return NextResponse.json({ ok: true })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to save hospital profile' }, { status: 500 })
  }
}
