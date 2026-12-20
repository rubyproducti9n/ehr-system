import { requireDeveloper } from '@/lib/api-auth'
import { NextRequest, NextResponse } from 'next/server'
import { getBackendBaseUrl } from '@/lib/backendUrl'

// POST /api/dev/pipeline-mode: update pipeline architecture mode ('all_in_one' | 'modular')
export async function POST(req: NextRequest) {
  const authCheck = await requireDeveloper(req)
  if ('response' in authCheck) return authCheck.response

  const email = req.headers.get('x-user-email')
  if (!email || !email.trim()) {
    return NextResponse.json({ error: 'Unauthorized: User email required' }, { status: 401 })
  }

  const backendUrl = getBackendBaseUrl(null)
  try {
    const body = await req.json()
    const res = await fetch(`${backendUrl}/pipeline-mode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    })
    const data = await res.json()
    return NextResponse.json(data, { status: res.status })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json(
      { success: false, error: `Failed to set pipeline mode: ${message}` },
      { status: 500 }
    )
  }
}
