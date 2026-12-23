'use client'

import { useState, useEffect, useCallback } from 'react'
import { auth } from '@/lib/firebase'
import { useAppStore } from '@/store/useAppStore'
import type { SubscriptionState } from '@/lib/services/subscriptionServer'

export interface MinimalRestrictionState {
  hospital_id: string
  restricted: boolean
  restriction_mode: 'read_only' | 'full_block'
}

export function useHospitalSubscription(overrideHospitalId?: string | null) {
  const storeHospitalId = useAppStore((s) => s.hospitalId)
  const hospitalId = overrideHospitalId ?? storeHospitalId
  const [state, setState] = useState<SubscriptionState | MinimalRestrictionState | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchState = useCallback(async () => {
    if (!hospitalId) {
      setState(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const token = await auth.currentUser?.getIdToken()
      if (!token) {
        setLoading(false)
        return
      }
      const res = await fetch(`/api/subscription?hospitalId=${encodeURIComponent(hospitalId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        throw new Error('Unable to load subscription details.')
      }
      const data = await res.json()
      setState(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load subscription details.')
    } finally {
      setLoading(false)
    }
  }, [hospitalId])

  useEffect(() => {
    fetchState()
  }, [fetchState])

  return { state, loading, error, refetch: fetchState }
}
