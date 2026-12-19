import { NextResponse } from 'next/server'
import { adminAuth, adminDb } from '@/lib/firebase-admin'
import { isDeveloper } from '@/lib/devAccess'

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

export async function POST(request: Request) {
  try {
    if (!adminAuth || !adminDb) {
      return NextResponse.json(
        { error: 'Firebase Admin is not configured.' },
        { status: 500 }
      )
    }

    const authHeader = request.headers.get('authorization') || ''
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const decoded = await adminAuth.verifyIdToken(token)
    const uid = decoded.uid

    const { hospitalName, address, phone, hospitalEmail } = await request.json()
    if (!hospitalName?.trim() || !address?.trim() || !phone?.trim()) {
      return NextResponse.json({ error: 'Missing required hospital fields' }, { status: 400 })
    }

    // Read user record and accountLimits
    const [userSnap, limitSnap] = await Promise.all([
      adminDb.ref(`users/${uid}`).get(),
      adminDb.ref(`accountLimits/${uid}`).get(),
    ])

    const userData = userSnap.exists() ? userSnap.val() : {}
    const userRole = userData.role || null
    const isDev = isDeveloper(decoded.email || userData.email, userRole)

    const ownedHospitals = userData.hospitals ? Object.keys(userData.hospitals) : []
    const ownedCount = ownedHospitals.length
    const maxHospitals =
      limitSnap.exists() && typeof limitSnap.val()?.maxHospitals === 'number'
        ? limitSnap.val().maxHospitals
        : 1

    if (!isDev && ownedCount >= maxHospitals) {
      return NextResponse.json(
        {
          error: 'HOSPITAL_LIMIT_REACHED',
          maxHospitals,
          ownedCount,
        },
        { status: 403 }
      )
    }

    // Generate unique hospital code
    let newCode = generateCode()
    for (let i = 0; i < 10; i++) {
      const existing = await adminDb.ref(`hospitalCodes/${newCode}`).get()
      if (!existing.exists()) break
      newCode = generateCode()
    }

    const newHospitalRef = adminDb.ref('hospitals').push()
    const newId = newHospitalRef.key || `hosp_${Date.now()}`
    const now = new Date().toISOString()

    await adminDb.ref(`users/${uid}`).update({
      [`hospitals/${newId}/role`]: 'super_admin',
      [`hospitals/${newId}/hospitalCode`]: newCode,
      [`hospitals/${newId}/joinedAt`]: now,
    })

    await adminDb.ref(`hospitals/${newId}`).update({
      'profile/name': hospitalName.trim(),
      'profile/address': address.trim(),
      'profile/phone': phone.trim(),
      'profile/email': (hospitalEmail || '').trim().toLowerCase(),
      'profile/createdAt': now,
      'profile/superAdminUid': uid,
      'profile/hospitalCode': newCode,
      [`staff/${uid}/uid`]: uid,
      [`staff/${uid}/email`]: decoded.email || userData.email || '',
      [`staff/${uid}/displayName`]: userData.displayName || decoded.name || 'Super Admin',
      [`staff/${uid}/role`]: 'super_admin',
      [`staff/${uid}/joinedAt`]: now,
      [`staff/${uid}/isActive`]: true,
      [`facilities/${newId}_default/id`]: `${newId}_default`,
      [`facilities/${newId}_default/name`]: hospitalName.trim(),
      [`facilities/${newId}_default/address`]: address.trim(),
      [`facilities/${newId}_default/phone`]: phone.trim(),
      [`facilities/${newId}_default/createdAt`]: now,
    })

    await adminDb.ref(`hospitalCodes/${newCode}`).set(newId)

    return NextResponse.json({
      id: newId,
      code: newCode,
      name: hospitalName.trim(),
    })
  } catch (err: any) {
    console.error('create hospital error:', err)
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    )
  }
}
