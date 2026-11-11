'use client'

import React, { useState, useEffect } from 'react'
import { ref, get, set } from 'firebase/database'
import { db } from '@/lib/firebase'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { AlertTriangle, CheckCircle, Loader2 } from 'lucide-react'

interface BillingModalProps {
  hospitalId: string | null
  hospitalName?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function BillingModal({
  hospitalId,
  hospitalName,
  open,
  onOpenChange,
  onSuccess,
}: BillingModalProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)

  // Form states
  const [isTrial, setIsTrial] = useState(false)
  const [trialEndDate, setTrialEndDate] = useState('')
  const [isSuspended, setIsSuspended] = useState(false)
  const [suspendMessage, setSuspendMessage] = useState('')

  const todayStr = new Date().toISOString().split('T')[0]

  useEffect(() => {
    if (!open || !hospitalId) return

    let isMounted = true
    async function loadBilling() {
      try {
        setLoading(true)
        const snap = await get(ref(db, `hospitals/${hospitalId}/billing`))
        if (!isMounted) return

        if (snap.exists()) {
          const data = snap.val() || {}
          setIsTrial(Boolean(data.isTrial))
          setTrialEndDate(data.trialEndDate || '')
          setIsSuspended(Boolean(data.isSuspended))
          setSuspendMessage(data.suspendMessage || '')
        } else {
          setIsTrial(false)
          setTrialEndDate('')
          setIsSuspended(false)
          setSuspendMessage('')
        }
      } catch (err) {
        console.error('Failed to load hospital billing configuration:', err)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    loadBilling()
    return () => {
      isMounted = false
    }
  }, [open, hospitalId])

  const handleSave = async () => {
    if (!hospitalId) return
    setSaving(true)
    setSaveSuccess(false)

    try {
      await set(ref(db, `hospitals/${hospitalId}/billing`), {
        isTrial: Boolean(isTrial),
        trialEndDate: isTrial ? trialEndDate : null,
        isSuspended: Boolean(isSuspended),
        suspendMessage: isSuspended ? suspendMessage.trim() : null,
      })
      setSaveSuccess(true)
      if (onSuccess) onSuccess()
      setTimeout(() => {
        setSaveSuccess(false)
        onOpenChange(false)
      }, 1000)
    } catch (err) {
      console.error('Failed to update hospital billing settings:', err)
    } finally {
      setSaving(false)
    }
  }

  const isSaveDisabled =
    saving ||
    (isTrial && !trialEndDate) ||
    (isSuspended && !suspendMessage.trim())

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">
            Billing & Access Control
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Manage trial tenure and account access for {hospitalName || hospitalId}.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="space-y-4 py-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <div className="space-y-5 py-2">
            {/* — Trial Period Section — */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm font-medium">Trial Account</Label>
                  <p className="text-xs text-muted-foreground">
                    Enable time-limited trial access.
                  </p>
                </div>
                <Switch
                  checked={isTrial}
                  onCheckedChange={(checked) => setIsTrial(checked)}
                />
              </div>

              <div
                className={`transition-all duration-200 overflow-hidden ${
                  isTrial ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
                }`}
              >
                <div className="space-y-2 pt-1 pb-1">
                  <Label htmlFor="modal-trialEndDate" className="text-xs font-semibold">
                    Trial End Date <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="modal-trialEndDate"
                    type="date"
                    min={todayStr}
                    value={trialEndDate}
                    onChange={(e) => setTrialEndDate(e.target.value)}
                    className="h-9 text-xs"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Warning appears to hospital members 7 days before this date.
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t" />

            {/* — Suspend Section — */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm font-medium">Suspend Account</Label>
                  <p className="text-xs text-muted-foreground">
                    Block portal access for this hospital.
                  </p>
                </div>
                <Switch
                  checked={isSuspended}
                  onCheckedChange={(checked) => setIsSuspended(checked)}
                />
              </div>

              <div
                className={`transition-all duration-200 overflow-hidden ${
                  isSuspended ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'
                }`}
              >
                <div className="space-y-2 pt-1 pb-1">
                  <Label htmlFor="modal-suspendMessage" className="text-xs font-semibold">
                    Suspension Message <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id="modal-suspendMessage"
                    rows={3}
                    value={suspendMessage}
                    onChange={(e) => setSuspendMessage(e.target.value)}
                    placeholder="Reason or message displayed to locked-out users..."
                    maxLength={500}
                    className="text-xs"
                  />
                  <div className="flex justify-between items-center text-[10px] text-muted-foreground">
                    <span>Shown on full-screen overlay to users.</span>
                    <span>{suspendMessage.length}/500</span>
                  </div>
                </div>
              </div>

              {isSuspended && (
                <Alert variant="destructive" className="py-2.5">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="text-xs leading-tight">
                    Saving will immediately lock all users out of this hospital&apos;s portal.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="flex sm:justify-between items-center border-t pt-3">
          <div className="text-left">
            {saveSuccess && (
              <span className="text-xs text-green-600 flex items-center gap-1 font-medium">
                <CheckCircle size={13} /> Saved successfully
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={saving}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={isSaveDisabled}
              className="text-xs font-semibold"
            >
              {saving && <Loader2 className="animate-spin mr-1.5" size={13} />}
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
