import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api-auth'
import { adminDb } from '@/lib/firebase-admin'
import { hasPermission } from '@/lib/roles'

export async function GET(request: NextRequest) {
  const serverTime = new Date().toISOString()
  try {
    const authResult = await requireAuth(request)
    if (!authResult.authenticated || !authResult.uid) {
      return NextResponse.json({ count: 0, serverTime })
    }

    const { searchParams } = new URL(request.url)
    const since = searchParams.get('since')
    const hospitalId = searchParams.get('hospitalId') || authResult.hospitalId

    if (!since || !hospitalId) {
      return NextResponse.json({ count: 0, serverTime })
    }

    let role = authResult.role as any
    if (!role || !hasPermission(role, 'canViewActivityLog')) {
      const hospRoleSnap = await adminDb
        .ref(`users/${authResult.uid}/hospitals/${hospitalId}/role`)
        .once('value')
      if (hospRoleSnap.exists()) {
        role = hospRoleSnap.val()
      }
    }
    if (!hasPermission(role, 'canViewActivityLog')) {
      return NextResponse.json({ count: 0, serverTime })
    }

    const snap = await adminDb
      .ref(`hospitals/${hospitalId}/activityLog`)
      .orderByChild('timestamp')
      .startAfter(since)
      .limitToLast(50)
      .once('value')

    if (!snap.exists()) {
      return NextResponse.json({ count: 0, serverTime })
    }

    let count = 0
    snap.forEach((child) => {
      if (count >= 10) return
      const val = child.val()
      if (!val) return
      const actorUid = val.actor_id || val.performedBy?.uid
      if (actorUid === authResult.uid) return
      if (val.timestamp && val.timestamp > since) {
        count++
      }
    })

    return NextResponse.json({ count: Math.min(10, count), serverTime })
  } catch {
    return NextResponse.json({ count: 0, serverTime })
  }
}
