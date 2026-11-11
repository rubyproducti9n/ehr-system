'use client'

import { useState, useEffect } from 'react'
import { ref, get } from 'firebase/database'
import { db } from '@/lib/firebase'

export interface BillingStatus {
  loading: boolean
  isSuspended: boolean
  suspendMessage: string
  isTrial: boolean
  trialEndDate: string | null      // ISO date string e.g. "2026-11-15"
  daysUntilExpiry: number | null   // null if not trial, negative if expired
  isTrialExpiringSoon: boolean     // true if daysUntilExpiry >= 0 && <= 7
  isTrialExpired: boolean          // true if trialEndDate is in the past
}

const DEFAULT_BILLING_STATUS: BillingStatus = {
  loading: false,
  isSuspended: false,
  suspendMessage: '',
  isTrial: false,
  trialEndDate: null,
  daysUntilExpiry: null,
  isTrialExpiringSoon: false,
  isTrialExpired: false,
}

export function useBillingStatus(hospitalId: string | null | undefined = ''): BillingStatus {
  const normalizedHospitalId = typeof hospitalId === 'string' ? hospitalId.trim() : ''

  const [status, setStatus] = useState<BillingStatus>(() => ({
    ...DEFAULT_BILLING_STATUS,
    loading: Boolean(normalizedHospitalId),
  }))

  useEffect(() => {
    if (!normalizedHospitalId) {
      setStatus({ ...DEFAULT_BILLING_STATUS, loading: false })
      return
    }

    let isMounted = true
    setStatus((prev) => ({ ...prev, loading: true }))

    get(ref(db, `hospitals/${normalizedHospitalId}/billing`))
      .then((snapshot) => {
        if (!isMounted) return

        if (!snapshot.exists()) {
          setStatus({ ...DEFAULT_BILLING_STATUS, loading: false })
          return
        }

        const data = snapshot.val() || {}
        const isTrial = Boolean(data.isTrial)
        const trialEndDate: string | null = isTrial && data.trialEndDate ? String(data.trialEndDate) : null

        let isSuspended = Boolean(data.isSuspended)
        let suspendMessage = data.suspendMessage
          ? String(data.suspendMessage)
          : isSuspended
          ? 'Access to this portal has been temporarily suspended.'
          : ''

        let daysUntilExpiry: number | null = null
        let isTrialExpired = false
        let isTrialExpiringSoon = false

        if (isTrial && trialEndDate) {
          const trialEndMs = new Date(trialEndDate).getTime()
          if (!isNaN(trialEndMs)) {
            const rawDiff = Math.ceil((trialEndMs - Date.now()) / (1000 * 60 * 60 * 24))
            isTrialExpired = trialEndMs < Date.now()
            if (isTrialExpired) {
              daysUntilExpiry = rawDiff >= 0 ? -1 : rawDiff
            } else {
              daysUntilExpiry = Object.is(rawDiff, -0) ? 0 : rawDiff
            }
            isTrialExpiringSoon = !isTrialExpired && daysUntilExpiry >= 0 && daysUntilExpiry <= 7
          }
        }

        if (isTrialExpired) {
          isSuspended = true
          suspendMessage = 'Your trial period has ended. Please contact support to renew your subscription.'
        }

        setStatus({
          loading: false,
          isSuspended,
          suspendMessage,
          isTrial,
          trialEndDate,
          daysUntilExpiry,
          isTrialExpiringSoon,
          isTrialExpired,
        })
      })
      .catch((err) => {
        console.error('billing fetch error:', err)
        if (isMounted) {
          setStatus({ ...DEFAULT_BILLING_STATUS, loading: false })
        }
      })
      .finally(() => {
        if (isMounted) {
          setStatus((prev) => ({ ...prev, loading: false }))
        }
      })

    return () => {
      isMounted = false
    }
  }, [normalizedHospitalId])

  return status
}

export default useBillingStatus
