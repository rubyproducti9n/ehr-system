'use client'

import { useState, useEffect } from 'react'
import { ref, onValue, Unsubscribe } from 'firebase/database'
import { db } from '@/lib/firebase'
import { PendingHospital } from '@/types/pendingHospital'

export type { PendingHospital }

export function usePendingHospitals() {
  const [pending, setPending] = useState<PendingHospital[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const r = ref(db, 'pendingHospitals')
    const unsubscribe: Unsubscribe = onValue(
      r,
      (snap) => {
        if (!snap.exists()) {
          setPending([])
          setLoading(false)
          return
        }
        const list = Object.entries(snap.val()).map(([id, val]: any) => ({
          id,
          ...val,
        }))
        // Sort: pending first, then by submittedAt desc
        list.sort((a: PendingHospital, b: PendingHospital) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1
          if (a.status !== 'pending' && b.status === 'pending') return 1
          return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
        })
        setPending(list)
        setLoading(false)
      },
      (err) => {
        console.error('Failed to stream pending hospitals:', err)
        setLoading(false)
      }
    )

    return () => {
      unsubscribe()
    }
  }, [])

  return { pending, loading }
}
