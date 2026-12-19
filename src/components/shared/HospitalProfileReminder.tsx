'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ref, get } from 'firebase/database'
import { db } from '@/lib/firebase'
import { useAppStore } from '@/store/useAppStore'
import { getHospitalProfileMissingFields } from '@/types/hospitalProfile'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { AlertTriangle } from 'lucide-react'

export function HospitalProfileReminder() {
  const router = useRouter()
  const hospitalId = useAppStore((state) => state.hospitalId)
  const userRole = useAppStore((state) => state.userRole)
  const previewRole = useAppStore((state) => state.previewRole)

  const [missingFields, setMissingFields] = useState<string[]>([])
  const [mode, setMode] = useState<'none' | 'card' | 'dialog'>('none')

  useEffect(() => {
    if (!hospitalId || previewRole || userRole !== 'super_admin') return

    const today = new Date().toISOString().slice(0, 10)
    const storageKey = `hp_reminder_seen_${hospitalId}_${today}`
    if (typeof window !== 'undefined' && localStorage.getItem(storageKey)) {
      return
    }

    let active = true
    async function checkProfile() {
      try {
        const snap = await get(ref(db, `hospitalProfiles/${hospitalId}`))
        if (!active) return
        const missing = getHospitalProfileMissingFields(snap.exists() ? snap.val() : null)
        if (missing.length > 0) {
          setMissingFields(missing)
          // Show either dialog OR card, never both
          setMode(Math.random() < 0.5 ? 'dialog' : 'card')
          if (typeof window !== 'undefined') {
            localStorage.setItem(storageKey, '1')
          }
        }
      } catch {
        // Non-blocking
      }
    }
    checkProfile()
    return () => {
      active = false
    }
  }, [hospitalId, userRole, previewRole])

  const handleConfigure = () => {
    setMode('none')
    router.push('/settings')
  }

  if (mode === 'none' || missingFields.length === 0) return null

  if (mode === 'card') {
    return (
      <Alert className="mb-4 border-amber-200 bg-amber-50 text-amber-950">
        <AlertTriangle className="h-4 w-4 text-amber-600" />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 w-full">
          <div>
            <AlertTitle>Hospital profile incomplete</AlertTitle>
            <AlertDescription className="text-amber-900/80">
              Missing required details: {missingFields.join(', ')}.
            </AlertDescription>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button size="sm" variant="outline" onClick={() => setMode('none')}>
              Dismiss
            </Button>
            <Button size="sm" onClick={handleConfigure}>
              Configure
            </Button>
          </div>
        </div>
      </Alert>
    )
  }

  return (
    <Dialog open={true} onOpenChange={(o) => !o && setMode('none')}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            Hospital profile incomplete
          </DialogTitle>
          <DialogDescription className="pt-2">
            Your prescription header is missing required details:{' '}
            <strong>{missingFields.join(', ')}</strong>. Please complete them in Settings.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setMode('none')}>
            Later
          </Button>
          <Button onClick={handleConfigure}>Configure</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
