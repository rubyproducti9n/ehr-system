'use client'

import React, { useState, useEffect } from 'react'
import { ref, onValue, set, Unsubscribe } from 'firebase/database'
import { db } from '@/lib/firebase'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { AlertTriangle, CheckCircle, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface BillingManagementProps {
  hospitalId: string | null
}

export function BillingManagement({ hospitalId }: BillingManagementProps) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)

  // Form states (Existing)
  const [isTrial, setIsTrial] = useState(false)
  const [trialEndDate, setTrialEndDate] = useState('')
  const [isSuspended, setIsSuspended] = useState(false)
  const [suspendMessage, setSuspendMessage] = useState('')

  // Form states (New tracking fields)
  const [setupDate, setSetupDate] = useState('')
  const [trialTenureDays, setTrialTenureDays] = useState<number>(30)
  const [planType, setPlanType] = useState<'trial' | 'monthly' | 'annual' | 'custom'>('trial')
  const [billingAmount, setBillingAmount] = useState<number>(0)
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual' | 'one-time'>('monthly')
  const [lastBillDate, setLastBillDate] = useState('')
  const [nextBillDate, setNextBillDate] = useState('')
  const [billStatus, setBillStatus] = useState<'paid' | 'pending' | 'overdue'>('pending')
  const [notes, setNotes] = useState('')

  const todayStr = new Date().toISOString().split('T')[0]

  useEffect(() => {
    if (!hospitalId) {
      setLoading(false)
      return
    }

    setLoading(true)
    const billingRef = ref(db, `hospitals/${hospitalId}/billing`)
    const unsubscribe: Unsubscribe = onValue(
      billingRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.val() || {}
          // Existing fields
          setIsTrial(Boolean(data.isTrial))
          setTrialEndDate(data.trialEndDate || '')
          setIsSuspended(Boolean(data.isSuspended))
          setSuspendMessage(data.suspendMessage || '')

          // New tracking fields
          setSetupDate(data.setupDate ?? new Date().toISOString().split('T')[0])
          setTrialTenureDays(data.trialTenureDays ?? 30)
          setPlanType(data.planType ?? 'trial')
          setBillingAmount(data.billingAmount ?? 0)
          setBillingCycle(data.billingCycle ?? 'monthly')
          setLastBillDate(data.lastBillDate ?? '')
          setNextBillDate(data.nextBillDate ?? '')
          setBillStatus(data.billStatus ?? 'pending')
          setNotes(data.notes ?? '')
        } else {
          setIsTrial(false)
          setTrialEndDate('')
          setIsSuspended(false)
          setSuspendMessage('')

          setSetupDate(new Date().toISOString().split('T')[0])
          setTrialTenureDays(30)
          setPlanType('trial')
          setBillingAmount(0)
          setBillingCycle('monthly')
          setLastBillDate('')
          setNextBillDate('')
          setBillStatus('pending')
          setNotes('')
        }
        setLoading(false)
      },
      (err) => {
        console.error('Failed to stream hospital billing configuration:', err)
        setLoading(false)
      }
    )

    return () => {
      unsubscribe()
    }
  }, [hospitalId])

  const handleSave = async () => {
    if (!hospitalId) return
    setSaving(true)
    setSaveSuccess(false)

    try {
      await set(ref(db, `hospitals/${hospitalId}/billing`), {
        // existing fields
        isTrial,
        trialEndDate: isTrial ? trialEndDate : '',
        isSuspended,
        suspendMessage: isSuspended ? suspendMessage : '',

        // new fields
        setupDate,
        trialTenureDays: isTrial ? trialTenureDays : 0,
        planType,
        billingAmount,
        billingCycle,
        lastBillDate,
        nextBillDate,
        billStatus,
        notes,
      })
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 4000)
    } catch (err) {
      console.error('Failed to update hospital billing settings:', err)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48 mb-2" />
          <Skeleton className="h-4 w-72" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    )
  }

  const isSaveDisabled =
    saving ||
    (isTrial && !trialEndDate) ||
    (isSuspended && !suspendMessage.trim()) ||
    (planType !== 'trial' && billingAmount === 0) ||
    (planType !== 'trial' && !nextBillDate)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Billing & Access Control</CardTitle>
        <CardDescription>
          Manage trial period and account access.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Billing summary strip */}
        <div className="grid grid-cols-3 gap-3 mb-4 p-3 bg-muted rounded-lg text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Plan</p>
            <p className="font-medium capitalize">{planType}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Bill Status</p>
            <p
              className={cn(
                'font-medium capitalize',
                billStatus === 'paid' && 'text-green-600',
                billStatus === 'pending' && 'text-amber-600',
                billStatus === 'overdue' && 'text-destructive'
              )}
            >
              {billStatus}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Next Bill</p>
            <p className="font-medium">
              {nextBillDate
                ? new Date(nextBillDate).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })
                : '—'}
            </p>
          </div>
        </div>

        {/* — Trial Period Section — */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-sm font-medium">Trial Account</Label>
              <p className="text-xs text-muted-foreground">
                Enable time-limited trial access for this hospital organization.
              </p>
            </div>
            <Switch
              checked={isTrial}
              onCheckedChange={(checked) => setIsTrial(checked)}
            />
          </div>

          <div
            className={`transition-all duration-200 overflow-hidden ${
              isTrial ? 'max-h-[500px] opacity-100' : 'max-h-0 opacity-0'
            }`}
          >
            <div className="space-y-4 pt-2 pb-1">
              <div className="space-y-2">
                <Label htmlFor="trialEndDate" className="text-sm font-medium">
                  Trial End Date <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="trialEndDate"
                  type="date"
                  min={todayStr}
                  value={trialEndDate}
                  onChange={(e) => setTrialEndDate(e.target.value)}
                  className="max-w-xs"
                />
                <p className="text-xs text-muted-foreground">
                  Warning will appear to users 7 days before this date.
                </p>
              </div>

              {/* Section: Trial Details */}
              <div className="space-y-2">
                <Label htmlFor="trialTenureDays" className="text-sm font-medium">
                  Trial Tenure (days)
                </Label>
                <Input
                  id="trialTenureDays"
                  type="number"
                  min="1"
                  max="365"
                  value={trialTenureDays}
                  onChange={(e) => setTrialTenureDays(Number(e.target.value) || 0)}
                  className="max-w-xs"
                />
                <p className="text-xs text-muted-foreground">
                  Total number of days for the trial period.
                </p>
              </div>
            </div>
          </div>
        </div>

        <Separator className="my-4" />

        {/* Section: Account Setup */}
        <div className="space-y-2">
          <Label htmlFor="setupDate" className="text-sm font-medium">
            Setup Date
          </Label>
          <Input
            id="setupDate"
            type="date"
            value={setupDate}
            onChange={(e) => setSetupDate(e.target.value)}
            className="max-w-xs"
          />
          <p className="text-xs text-muted-foreground">
            Date this hospital account was created/onboarded.
          </p>
        </div>

        {/* Section: Plan & Billing */}
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="planType" className="text-sm font-medium">
              Plan Type
            </Label>
            <select
              id="planType"
              value={planType}
              onChange={(e) =>
                setPlanType(e.target.value as 'trial' | 'monthly' | 'annual' | 'custom')
              }
              className="flex h-10 w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="trial">Trial</option>
              <option value="monthly">Monthly</option>
              <option value="annual">Annual</option>
              <option value="custom">Custom</option>
            </select>
          </div>

          {planType !== 'trial' && (
            <div className="space-y-4 pt-1">
              <div className="space-y-2">
                <Label htmlFor="billingAmount" className="text-sm font-medium">
                  Billing Amount (₹) <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="billingAmount"
                  type="number"
                  min="0"
                  value={billingAmount || ''}
                  onChange={(e) => setBillingAmount(Number(e.target.value) || 0)}
                  placeholder="0"
                  className="max-w-xs"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="billingCycle" className="text-sm font-medium">
                  Billing Cycle
                </Label>
                <select
                  id="billingCycle"
                  value={billingCycle}
                  onChange={(e) =>
                    setBillingCycle(e.target.value as 'monthly' | 'annual' | 'one-time')
                  }
                  className="flex h-10 w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annually</option>
                  <option value="one-time">One-time</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg">
                <div className="space-y-2">
                  <Label htmlFor="lastBillDate" className="text-sm font-medium">
                    Last Bill Date
                  </Label>
                  <Input
                    id="lastBillDate"
                    type="date"
                    value={lastBillDate}
                    onChange={(e) => setLastBillDate(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nextBillDate" className="text-sm font-medium">
                    Next Bill Date <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="nextBillDate"
                    type="date"
                    value={nextBillDate}
                    onChange={(e) => setNextBillDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="billStatus" className="text-sm font-medium">
                  Bill Status
                </Label>
                <select
                  id="billStatus"
                  value={billStatus}
                  onChange={(e) =>
                    setBillStatus(e.target.value as 'paid' | 'pending' | 'overdue')
                  }
                  className={cn(
                    'flex h-10 w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm font-medium ring-offset-background file:border-0 file:bg-transparent file:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
                    billStatus === 'paid' && 'text-green-600',
                    billStatus === 'pending' && 'text-amber-600',
                    billStatus === 'overdue' && 'text-destructive'
                  )}
                >
                  <option value="paid" className="text-green-600">✓ Paid</option>
                  <option value="pending" className="text-amber-600">⏳ Pending</option>
                  <option value="overdue" className="text-destructive">⚠ Overdue</option>
                </select>
              </div>
            </div>
          )}
        </div>

        <Separator className="my-4" />

        {/* — Suspend Section — */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-sm font-medium">Suspend Account</Label>
              <p className="text-xs text-muted-foreground">
                Temporarily revoke portal access for all hospital members.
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
            <div className="space-y-2 pt-2 pb-1">
              <Label htmlFor="suspendMessage" className="text-sm font-medium">
                Suspension Message <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="suspendMessage"
                rows={3}
                value={suspendMessage}
                onChange={(e) => setSuspendMessage(e.target.value)}
                placeholder="Enter the reason or message shown to users..."
                maxLength={500}
              />
              <div className="flex justify-between items-center text-xs text-muted-foreground">
                <span>This message will be shown on a full-screen overlay to all users.</span>
                <span>{suspendMessage.length}/500</span>
              </div>
            </div>
          </div>

          {/* Danger warning when suspended */}
          {isSuspended && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Saving with suspension enabled will immediately lock all users out of this hospital&apos;s portal.
              </AlertDescription>
            </Alert>
          )}
        </div>

        {/* Section: Dev Notes */}
        <div className="space-y-2 pt-2">
          <Label htmlFor="internalNotes" className="text-sm font-medium">
            Internal Notes
          </Label>
          <Textarea
            id="internalNotes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={1000}
            placeholder="Internal notes about this hospital account (not visible to hospital users)..."
          />
          <div className="flex justify-end text-xs text-muted-foreground">
            <span>{notes.length}/1000</span>
          </div>
        </div>
      </CardContent>

      <CardFooter className="flex items-center justify-between border-t pt-4">
        <div>
          {saveSuccess && (
            <span className="text-sm text-green-600 flex items-center gap-1 font-medium">
              <CheckCircle size={14} /> Saved successfully
            </span>
          )}
        </div>
        <Button onClick={handleSave} disabled={isSaveDisabled}>
          {saving && <Loader2 className="animate-spin mr-2" size={14} />}
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </CardFooter>
    </Card>
  )
}
