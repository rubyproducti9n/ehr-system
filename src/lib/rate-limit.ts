import { NextResponse } from 'next/server'

interface RateEntry {
  count: number
  resetAt: number
}

const store = new Map<string, RateEntry>()

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return request.headers.get('x-real-ip') || 'unknown'
}

export function checkRateLimit(
  request: Request,
  keyPrefix: string,
  limit = 10,
  windowMs = 60_000
): NextResponse | null {
  const ip = getClientIp(request)
  const key = `${keyPrefix}:${ip}`
  const now = Date.now()
  const entry = store.get(key)

  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs })
    return null
  }

  if (entry.count >= limit) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000)
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.max(1, retryAfter)) },
      }
    )
  }

  entry.count += 1
  return null
}
