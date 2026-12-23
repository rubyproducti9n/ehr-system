'use client'

import React, { useState, useEffect } from 'react'
import { ref, get, set } from 'firebase/database'
import { db } from '@/lib/firebase'
import { useAllHospitals } from '@/hooks/useAllHospitals'
import { SubscriptionSettingsPanel } from '@/components/console/SubscriptionSettingsPanel'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  CreditCard,
  Building2,
  Calendar,
  AlertTriangle,
  CheckCircle,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  Clock,
  RefreshCw,
} from 'lucide-react'

interface HospitalBillingRecord {
  isTrial?: boolean
  trialEndDate?: string | null
  isSuspended?: boolean
  suspendMessage?: string | null
}

export default function ConsoleBillingPage() {
  const { hospitals, loading: hospitalsLoading } = useAllHospitals()
  const [billingData, setBillingData] = useState<Record<string, HospitalBillingRecord>>({})
  const [loadingBilling, setLoadingBilling] = useState(true)

  // Selected hospital for editing
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>('')
  const [isTrial, setIsTrial] = useState(false)
  const [trialEndDate, setTrialEndDate] = useState('')
  const [isSuspended, setIsSuspended] = useState(false)
  const [suspendMessage, setSuspendMessage] = useState('')

  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)

  const todayStr = new Date().toISOString().split('T')[0]

  // Fetch billing nodes of all hospitals
  useEffect(() => {
    const hospitalsRef = ref(db, 'hospitals')
    get(hospitalsRef)
      .then((snapshot) => {
        if (!snapshot.exists()) {
          setBillingData({})
          setLoadingBilling(false)
          return
        }
        const data = snapshot.val() as Record<string, any>
        const bMap: Record<string, HospitalBillingRecord> = {}
        Object.entries(data).forEach(([hid, hval]) => {
          if (hval?.billing) {
            bMap[hid] = {
              isTrial: Boolean(hval.billing.isTrial),
              trialEndDate: hval.billing.trialEndDate || null,
              isSuspended: Boolean(hval.billing.isSuspended),
              suspendMessage: hval.billing.suspendMessage || null,
            }
          } else {
            bMap[hid] = {
              isTrial: false,
              trialEndDate: null,
              isSuspended: false,
              suspendMessage: null,
            }
          }
        })
        setBillingData(bMap)
        setLoadingBilling(false)
      })
      .catch((err) => {
        console.error('billing data fetch failed:', err.message)
        setBillingData({})
        setLoadingBilling(false)
      })
  }, [])

  // When a hospital is selected or billing data loads, update the editor form
  useEffect(() => {
    if (!selectedHospitalId && hospitals.length > 0) {
      setSelectedHospitalId(hospitals[0].hospitalId)
    }
  }, [hospitals, selectedHospitalId])

  useEffect(() => {
    if (!selectedHospitalId) return
    const current = billingData[selectedHospitalId] || {
      isTrial: false,
      trialEndDate: '',
      isSuspended: false,
      suspendMessage: '',
    }
    setIsTrial(Boolean(current.isTrial))
    setTrialEndDate(current.trialEndDate || '')
    setIsSuspended(Boolean(current.isSuspended))
    setSuspendMessage(current.suspendMessage || '')
    setSaveSuccess(false)
  }, [selectedHospitalId, billingData])

  const selectedHospital = hospitals.find((h) => h.hospitalId === selectedHospitalId)

  const handleSave = async () => {
    if (!selectedHospitalId) return
    setSaving(true)
    setSaveSuccess(false)

    try {
      await set(ref(db, `hospitals/${selectedHospitalId}/billing`), {
        isTrial: Boolean(isTrial),
        trialEndDate: isTrial ? trialEndDate : null,
        isSuspended: Boolean(isSuspended),
        suspendMessage: isSuspended ? suspendMessage.trim() : null,
      })
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 3000)
    } catch (err) {
      console.error('Failed to save billing settings:', err)
    } finally {
      setSaving(false)
    }
  }

  const isSaveDisabled =
    saving ||
    (isTrial && !trialEndDate) ||
    (isSuspended && !suspendMessage.trim())

  const loading = hospitalsLoading || loadingBilling

  return (
    <div
      className="p-6 space-y-6 min-h-full"
      style={{
        fontFamily: 'var(--font-dm-sans), sans-serif',
        backgroundColor: 'var(--paper)',
        color: 'var(--ink)',
      }}
    >
      <SubscriptionSettingsPanel />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2.5">
            <CreditCard className="h-6 w-6 text-indigo-600" />
            Billing &amp; Access Control
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Global management of trial tenure, plan renewals, and hospital account suspension.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full bg-slate-200" />
          <Skeleton className="h-60 w-full bg-slate-200" />
        </div>
      ) : hospitals.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-slate-500 italic text-sm">
            No hospital tenants found in database.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Hospital Selection List */}
          <div className="lg:col-span-5 space-y-3">
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Hospital Tenants ({hospitals.length})
            </h2>

            <div className="bg-white border border-slate-200/80 rounded-xl divide-y divide-slate-100 overflow-hidden shadow-xs">
              {hospitals.map((h) => {
                const b = billingData[h.hospitalId] || {}
                const isSelected = h.hospitalId === selectedHospitalId

                let statusBadge = (
                  <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-normal text-[10px] gap-1">
                    <ShieldCheck className="h-3 w-3" /> Active License
                  </Badge>
                )

                if (b.isSuspended) {
                  statusBadge = (
                    <Badge variant="destructive" className="font-normal text-[10px] gap-1">
                      <ShieldAlert className="h-3 w-3" /> Suspended
                    </Badge>
                  )
                } else if (b.isTrial) {
                  const isExpired = b.trialEndDate && new Date(b.trialEndDate).getTime() < Date.now()
                  if (isExpired) {
                    statusBadge = (
                      <Badge variant="destructive" className="font-normal text-[10px] gap-1">
                        <AlertTriangle className="h-3 w-3" /> Trial Expired
                      </Badge>
                    )
                  } else {
                    statusBadge = (
                      <Badge variant="secondary" className="bg-blue-50 text-blue-700 border-blue-200 font-normal text-[10px] gap-1">
                        <Clock className="h-3 w-3" /> Trial Active
                      </Badge>
                    )
                  }
                }

                return (
                  <button
                    key={h.hospitalId}
                    type="button"
                    onClick={() => setSelectedHospitalId(h.hospitalId)}
                    className={`w-full text-left p-4 transition-all flex items-start justify-between gap-3 ${
                      isSelected
                        ? 'bg-indigo-50/70 border-l-4 border-indigo-600'
                        : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Building2 className={`h-4 w-4 shrink-0 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {h.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                        <span>Code: {h.hospitalCode}</span>
                        <span>•</span>
                        <span className="truncate max-w-[120px]">{h.hospitalId}</span>
                      </div>
                    </div>
                    <div className="shrink-0">{statusBadge}</div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Right Column: Billing Editor for Selected Hospital */}
          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Manage Access &amp; Billing Tenure
            </h2>

            {selectedHospital ? (
              <Card className="bg-white border-slate-200/80 shadow-xs">
                <CardHeader className="border-b border-slate-100 pb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg font-bold text-slate-900">
                        {selectedHospital.name}
                      </CardTitle>
                      <CardDescription className="text-xs text-slate-500 font-mono mt-0.5">
                        ID: {selectedHospital.hospitalId} | Code: {selectedHospital.hospitalCode}
                      </CardDescription>
                    </div>
                    <Badge variant="outline" className="font-mono text-xs">
                      {selectedHospital.staffCount} Staff • {selectedHospital.patientCount} Patients
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="space-y-6 pt-5">
                  {/* — Trial Period Section — */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label className="text-sm font-semibold text-slate-900">Trial Account</Label>
                        <p className="text-xs text-slate-500">
                          Enable trial mode with an expiration date for this hospital.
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
                      <div className="space-y-2 pt-2 pb-1 bg-slate-50/80 p-3.5 rounded-lg border border-slate-200/70">
                        <Label htmlFor="c-trialEndDate" className="text-xs font-semibold text-slate-700">
                          Trial End Date <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="c-trialEndDate"
                          type="date"
                          min={todayStr}
                          value={trialEndDate}
                          onChange={(e) => setTrialEndDate(e.target.value)}
                          className="max-w-xs h-9 text-xs bg-white"
                        />
                        <p className="text-[11px] text-slate-500">
                          Warning dialog appears to Super Admins 7 days before this date.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-100" />

                  {/* — Suspend Section — */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label className="text-sm font-semibold text-slate-900">Suspend Account</Label>
                        <p className="text-xs text-slate-500">
                          Immediately lock all users out of this hospital&apos;s EHR portal.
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
                      <div className="space-y-2 pt-2 pb-1 bg-slate-50/80 p-3.5 rounded-lg border border-slate-200/70">
                        <Label htmlFor="c-suspendMessage" className="text-xs font-semibold text-slate-700">
                          Suspension Reason / Message <span className="text-destructive">*</span>
                        </Label>
                        <Textarea
                          id="c-suspendMessage"
                          rows={3}
                          value={suspendMessage}
                          onChange={(e) => setSuspendMessage(e.target.value)}
                          placeholder="e.g. Account suspended due to expired license. Contact support@myaarogyam.com to renew."
                          maxLength={500}
                          className="text-xs bg-white"
                        />
                        <div className="flex justify-between items-center text-[10px] text-slate-500">
                          <span>Displayed on full-screen red overlay to hospital users.</span>
                          <span>{suspendMessage.length}/500</span>
                        </div>
                      </div>
                    </div>

                    {isSuspended && (
                      <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription className="text-xs leading-relaxed">
                          Saving with suspension enabled will block all doctors, receptionists, and super admins of this hospital on login.
                        </AlertDescription>
                      </Alert>
                    )}
                  </div>
                </CardContent>

                <CardFooter className="flex items-center justify-between border-t border-slate-100 pt-4 bg-slate-50/50">
                  <div>
                    {saveSuccess && (
                      <span className="text-xs text-emerald-600 flex items-center gap-1.5 font-medium">
                        <CheckCircle size={14} /> Settings updated successfully in Firebase
                      </span>
                    )}
                  </div>
                  <Button
                    onClick={handleSave}
                    disabled={isSaveDisabled}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs h-9 px-4"
                  >
                    {saving && <Loader2 className="animate-spin mr-1.5" size={14} />}
                    {saving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </CardFooter>
              </Card>
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}
