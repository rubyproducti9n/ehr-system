import { put } from '@vercel/blob'
import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/api-auth'
import { isDeveloper } from '@/lib/devAccess'
import { checkRateLimit } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function sanitizeSegment(input: string): string {
  return input.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/\.{2,}/g, '_')
}

export async function POST(request: Request): Promise<NextResponse> {
  const limited = checkRateLimit(request, 'documents-upload', 10, 60_000)
  if (limited) return limited

  const authCheck = await requireAuth(request)
  if ('response' in authCheck) return authCheck.response

  try {
    const { searchParams } = new URL(request.url)
    const rawHospitalId = searchParams.get('hospitalId') || ''
    const rawPatientId = searchParams.get('patientId') || ''
    const rawFilename = searchParams.get('filename') || ''

    if (!rawHospitalId || !rawPatientId || !rawFilename) {
      return NextResponse.json(
        { error: 'hospitalId, patientId, and filename are required' },
        { status: 400 }
      )
    }

    const { caller } = authCheck
    const isDev = isDeveloper(caller.email, caller.role)
    const belongsToHospital = Boolean(
      caller.userData?.hospitals && caller.userData.hospitals[rawHospitalId]
    )

    if (!isDev && !belongsToHospital) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    if (!request.body) {
      return NextResponse.json({ error: 'Missing file body' }, { status: 400 })
    }

    const hospitalId = sanitizeSegment(rawHospitalId)
    const patientId = sanitizeSegment(rawPatientId)
    const filename = sanitizeSegment(rawFilename)

    if (!/\.(jpe?g|png|webp|gif|pdf)$/i.test(filename)) {
      return NextResponse.json(
        { error: 'Only image and PDF files are allowed.' },
        { status: 400 }
      )
    }

    const contentLength = Number(request.headers.get('content-length') || '0')
    if (contentLength > 2 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'File size must not exceed 2 MB.' },
        { status: 413 }
      )
    }

    const blobPath = `${hospitalId}/${patientId}/${Date.now()}-${filename}`

    const blob = await put(blobPath, request.body, {
      access: 'public',
    })

    return NextResponse.json({
      url: blob.url,
      pathname: blob.pathname,
    })
  } catch (err: any) {
    console.error('Document upload error:', err)
    return NextResponse.json(
      { error: err.message || 'Upload failed' },
      { status: 500 }
    )
  }
}
