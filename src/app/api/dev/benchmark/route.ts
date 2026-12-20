import { requireDeveloper } from '@/lib/api-auth'
import { NextRequest, NextResponse } from 'next/server'
import { getBackendBaseUrl } from '@/lib/backendUrl'

// POST /api/dev/benchmark: run multi-engine comparison & pipeline benchmark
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
    const res = await fetch(`${backendUrl}/dev/benchmark`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      // Generous 5-minute (300s) timeout: allows cold loading large Safetensors or GGUF models
      // and running deep autoregressive inference on CPU/GPU without premature abortion.
      signal: AbortSignal.timeout(300_000),
    })
    const data = await res.json()
    return NextResponse.json(data, { status: res.status })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json(
      { success: false, error: `Benchmark execution failed: ${message}` },
      { status: 500 }
    )
  }
}
