import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit } from '@/lib/rate-limit'

export async function POST(req: NextRequest) {
  const limited = checkRateLimit(req, 'check-imported-provider', 10, 60_000)
  if (limited) return limited

  try {
    const body = await req.json()
    const res = await fetch('http://127.0.0.1:8765/auth/check-imported-provider', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    })
    const data = await res.json()
    return NextResponse.json(data, { status: res.status })
  } catch {
    return NextResponse.json({ found: false }, { status: 503 })
  }
}
