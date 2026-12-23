'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ref, set, update } from 'firebase/database'
import { db, auth } from '@/lib/firebase'
import { useAppStore } from '@/store/useAppStore'
import { isDeveloper } from '@/lib/devAccess'
import { usePendingHospitals, PendingHospital } from '@/hooks/usePendingHospitals'
import { useAllHospitals } from '@/hooks/useAllHospitals'
import { BillingManagement } from '@/components/billing/BillingManagement'
import { BillingDetails } from '@/types/pendingHospital'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Terminal, CheckCircle2, Clock, Loader2, Building2, ChevronLeft, ShieldX } from 'lucide-react'
import { generateUniqueCode } from '@/lib/hospitalCode'
import { cn } from '@/lib/utils'

export default function DevConsolePage() {
  const router = useRouter()
  const userRole = useAppStore((state) => state.userRole)
  const currentUser = useAppStore((state) => state.currentUser)
  const { pending, loading } = usePendingHospitals()
  const { hospitals, loading: hospitalsLoading, error: hospitalsError } = useAllHospitals()

  // Developer role check (only developer can access)
  const isAuthorized =
    (userRole as string) === 'developer' ||
    (userRole as string) === 'dev' ||
    isDeveloper(currentUser?.email, userRole)

  // Billing tab state
  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(null)
  const [selectedHospitalName, setSelectedHospitalName] = useState<string>('')

  // Dialog states
  const [selectedHospital, setSelectedHospital] = useState<PendingHospital | null>(null)
  const [approvalDialogOpen, setApprovalDialogOpen] = useState(false)
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)

  // Approval Form fields
  const [planType, setPlanType] = useState<'trial' | 'monthly' | 'annual' | 'custom'>('trial')
  const [trialTenureDays, setTrialTenureDays] = useState<number>(30)
  const [billingAmount, setBillingAmount] = useState<number>(0)
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual' | 'one-time'>('monthly')
  const [notes, setNotes] = useState('')

  // Rejection Form fields
  const [rejectionReason, setRejectionReason] = useState('')

  if (!isAuthorized && typeof window !== 'undefined') {
    router.replace('/')
    return null
  }

  const pendingList = pending.filter((h) => h.status === 'pending')
  const approvedList = pending.filter((h) => h.status === 'approved')
  const rejectedList = pending.filter((h) => h.status === 'rejected')

  const openApprovalDialog = (hospital: PendingHospital) => {
    setSelectedHospital(hospital)
    setPlanType((hospital.planType as any) || 'trial')
    setTrialTenureDays(hospital.trialTenureDays || 30)
    setBillingAmount(hospital.billingAmount || 0)
    setBillingCycle((hospital.billingCycle as any) || 'monthly')
    setNotes(hospital.notes || '')
    setApprovalDialogOpen(true)
  }

  const openRejectDialog = (hospital: PendingHospital) => {
    setSelectedHospital(hospital)
    setRejectionReason('')
    setRejectDialogOpen(true)
  }

  const handleConfirmApproval = async () => {
    if (!selectedHospital) return
    setActionLoading(true)

    try {
      const today = new Date().toISOString().split('T')[0]
      const trialEndDate =
        planType === 'trial'
          ? new Date(Date.now() + trialTenureDays * 86400000).toISOString().split('T')[0]
          : ''

      const billingDetails: BillingDetails = {
        planType,
        trialTenureDays: planType === 'trial' ? trialTenureDays : 0,
        billingAmount: planType !== 'trial' ? billingAmount : 0,
        billingCycle,
        notes: notes.trim(),
      }

      // 1. Generate unique hospital code
      const hospitalCode = await generateUniqueCode()

      // 2. Create hospital record
      await set(ref(db, `hospitals/${selectedHospital.id}`), {
        name: selectedHospital.hospitalName,
        adminEmail: selectedHospital.adminEmail,
        adminName: selectedHospital.adminName,
        phone: selectedHospital.adminPhone,
        address: selectedHospital.address,
        city: selectedHospital.city,
        state: selectedHospital.state,
        pincode: selectedHospital.pincode,
        hospitalType: selectedHospital.hospitalType,
        bedCount: selectedHospital.bedCount,
        createdAt: today,
        status: 'active',
        profile: {
          name: selectedHospital.hospitalName,
          address: selectedHospital.address,
          phone: selectedHospital.adminPhone,
          email: selectedHospital.adminEmail,
          hospitalCode: hospitalCode,
          createdAt: today,
        },
      })

      // 3. Register hospitalCode lookup & store on pendingHospitals record
      await set(ref(db, `hospitalCodes/${hospitalCode}`), selectedHospital.id)
      await update(ref(db, `pendingHospitals/${selectedHospital.id}`), {
        hospitalCode,
      })

      // 4. Create billing node
      await set(ref(db, `hospitals/${selectedHospital.id}/billing`), {
        isTrial: planType === 'trial',
        trialEndDate,
        isSuspended: false,
        suspendMessage: '',
        setupDate: today,
        trialTenureDays: billingDetails.trialTenureDays,
        planType: billingDetails.planType,
        billingAmount: billingDetails.billingAmount,
        billingCycle: billingDetails.billingCycle,
        lastBillDate: '',
        nextBillDate:
          planType !== 'trial'
            ? new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]
            : '',
        billStatus: 'pending',
        notes: billingDetails.notes,
      })

      // 5. Create Firebase Auth account and user profile via API route
      if (selectedHospital.adminPassword) {
        const token = await auth.currentUser?.getIdToken()
        const res = await fetch('/api/admin/create-hospital-user', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            email: selectedHospital.adminEmail,
            password: selectedHospital.adminPassword,
            displayName: selectedHospital.adminName,
            hospitalId: selectedHospital.id,
            role: 'super_admin',
          }),
        })

        if (!res.ok) {
          const err = await res.json()
          console.warn('Could not auto-create auth account via admin SDK:', err?.error)
        }
      }

      // 6. Update pending record status
      await update(ref(db, `pendingHospitals/${selectedHospital.id}`), {
        status: 'approved',
        ...billingDetails,
      })

      setApprovalDialogOpen(false)
      setSelectedHospital(null)
    } catch (err: any) {
      console.error('Failed to approve hospital:', err)
      alert(err?.message || 'Failed to approve hospital')
    } finally {
      setActionLoading(false)
    }
  }

  const handleConfirmRejection = async () => {
    if (!selectedHospital || !rejectionReason.trim()) return
    setActionLoading(true)

    try {
      await update(ref(db, `pendingHospitals/${selectedHospital.id}`), {
        status: 'rejected',
        rejectionReason: rejectionReason.trim(),
      })

      setRejectDialogOpen(false)
      setSelectedHospital(null)
    } catch (err) {
      console.error('Failed to reject hospital:', err)
    } finally {
      setActionLoading(false)
    }
  }

  const isApprovalValid =
    planType === 'trial'
      ? trialTenureDays > 0
      : billingAmount > 0 && Boolean(billingCycle)

  const renderHospitalCard = (hospital: PendingHospital) => {
    const formattedDate = hospital.submittedAt
      ? new Date(hospital.submittedAt).toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '—'

    return (
      <Card key={hospital.id} className="shadow-xs hover:border-slate-300 transition-all">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-bold">{hospital.hospitalName}</CardTitle>
              <CardDescription className="capitalize">
                {hospital.city}, {hospital.state} · {hospital.hospitalType}
              </CardDescription>
            </div>
            <Badge
              variant={
                hospital.status === 'pending'
                  ? 'outline'
                  : hospital.status === 'approved'
                  ? 'default'
                  : 'destructive'
              }
              className={
                hospital.status === 'pending'
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : hospital.status === 'approved'
                  ? 'bg-emerald-600 text-white'
                  : ''
              }
            >
              {hospital.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pb-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm bg-slate-50/70 p-3 rounded-lg border border-slate-100">
            <div>
              <span className="text-muted-foreground">Admin:</span>{' '}
              <span className="font-medium text-slate-800">{hospital.adminName}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Email:</span>{' '}
              <span className="font-medium text-slate-800">{hospital.adminEmail}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Phone:</span>{' '}
              <span className="font-medium text-slate-800">{hospital.adminPhone}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Beds:</span>{' '}
              <span className="font-medium text-slate-800">{hospital.bedCount}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Submitted:</span>{' '}
              <span className="font-medium text-slate-800">{formattedDate}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Ref ID:</span>{' '}
              <span className="font-mono text-xs text-slate-600">{hospital.id}</span>
            </div>
            {(hospital as any).hospitalCode && (
              <div className="sm:col-span-2 flex items-center justify-between gap-2 pt-1 mt-1 border-t border-slate-200/80">
                <div>
                  <span className="text-muted-foreground">Hospital ID:</span>{' '}
                  <span className="font-mono font-semibold text-emerald-700">
                    {(hospital as any).hospitalCode}
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => navigator.clipboard.writeText((hospital as any).hospitalCode)}
                >
                  Copy Hospital ID
                </Button>
              </div>
            )}
            {hospital.rejectionReason && (
              <div className="col-span-full pt-1 text-destructive">
                <span className="font-semibold">Rejection Reason:</span> {hospital.rejectionReason}
              </div>
            )}
          </div>
        </CardContent>
        {hospital.status === 'pending' && (
          <CardFooter className="gap-2 border-t pt-3">
            <Button size="sm" onClick={() => openApprovalDialog(hospital)}>
              Review &amp; Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-destructive hover:bg-destructive/10"
              onClick={() => openRejectDialog(hospital)}
            >
              Reject
            </Button>
          </CardFooter>
        )}
      </Card>
    )
  }

  return (
    <div
      className="w-full min-h-full py-5 px-4 sm:px-6 space-y-5"
      style={{
        fontFamily: 'var(--font-dm-sans), sans-serif',
        backgroundColor: 'var(--paper)',
        color: 'var(--ink)',
      }}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--line)' }}>
        <p className="text-sm text-muted-foreground">
          Review hospital registrations and manage tenant billing access.
        </p>
        <div>
          <Badge
            variant={pendingList.length > 0 ? 'default' : 'outline'}
            className={
              pendingList.length > 0
                ? 'bg-amber-500 hover:bg-amber-600 text-white gap-1 px-3 py-1'
                : 'text-muted-foreground gap-1 px-3 py-1'
            }
          >
            <Clock className="h-3.5 w-3.5" />
            {pendingList.length} pending
          </Badge>
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        defaultValue="pending"
        className="w-full"
        onValueChange={(val) => {
          if (val !== 'billing') setSelectedHospitalId(null)
        }}
      >
        <TabsList className="grid w-full sm:w-[480px] grid-cols-4">
          <TabsTrigger value="pending">
            Pending ({pendingList.length})
          </TabsTrigger>
          <TabsTrigger value="approved">
            Approved ({approvedList.length})
          </TabsTrigger>
          <TabsTrigger value="rejected">
            Rejected ({rejectedList.length})
          </TabsTrigger>
          <TabsTrigger value="billing">
            Billing
          </TabsTrigger>
        </TabsList>

        {loading ? (
          <div className="space-y-4 mt-6">
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </div>
        ) : (
          <>
            <TabsContent value="pending" className="mt-6 space-y-4">
              {pendingList.length === 0 ? (
                <div className="text-center py-12 border rounded-xl bg-slate-50/50">
                  <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
                  <p className="text-base font-semibold text-slate-800">No pending registrations</p>
                  <p className="text-xs text-muted-foreground">All hospital submissions have been reviewed.</p>
                </div>
              ) : (
                pendingList.map(renderHospitalCard)
              )}
            </TabsContent>

            <TabsContent value="approved" className="mt-6 space-y-4">
              {approvedList.length === 0 ? (
                <div className="text-center py-12 border rounded-xl bg-slate-50/50">
                  <p className="text-sm text-muted-foreground">No approved hospitals yet.</p>
                </div>
              ) : (
                approvedList.map(renderHospitalCard)
              )}
            </TabsContent>

            <TabsContent value="rejected" className="mt-6 space-y-4">
              {rejectedList.length === 0 ? (
                <div className="text-center py-12 border rounded-xl bg-slate-50/50">
                  <p className="text-sm text-muted-foreground">No rejected hospitals.</p>
                </div>
              ) : (
                rejectedList.map(renderHospitalCard)
              )}
            </TabsContent>

            {/* Billing Tab Content: Two-panel layout */}
            <TabsContent value="billing" className="mt-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* LEFT PANEL — Hospital list */}
                <div className="md:col-span-1">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold">Hospitals</CardTitle>
                      <CardDescription className="text-xs">
                        {hospitals.length} hospital{hospitals.length !== 1 ? 's' : ''} registered
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                      {hospitalsLoading ? (
                        <div className="p-4 space-y-2">
                          {[1, 2, 3].map((i) => (
                            <Skeleton key={i} className="h-12 w-full" />
                          ))}
                        </div>
                      ) : hospitalsError ? (
                        <div className="p-4 space-y-3">
                          <div className="flex items-start gap-2 text-destructive">
                            <ShieldX size={16} className="mt-0.5 shrink-0" />
                            <div>
                              <p className="text-xs font-semibold">Permission denied</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                Your account role must be <code className="bg-muted px-1 rounded">dev</code> in Firebase to access hospital data.
                              </p>
                            </div>
                          </div>
                          <div className="text-xs text-muted-foreground font-mono bg-muted rounded p-2 break-all">
                            Fix: Firebase Console → users → {'{your uid}'} → role → set to &quot;dev&quot;
                          </div>
                        </div>
                      ) : hospitals.length === 0 ? (
                        <div className="p-6 text-center text-sm text-muted-foreground">
                          No hospitals found
                        </div>
                      ) : (
                        <div className="divide-y max-h-[600px] overflow-y-auto">
                          {hospitals.map((h) => (
                            <button
                              key={h.id}
                              onClick={() => {
                                setSelectedHospitalId(h.id)
                                setSelectedHospitalName(h.name)
                              }}
                              className={cn(
                                'w-full text-left px-4 py-3 hover:bg-muted transition-colors cursor-pointer',
                                selectedHospitalId === h.id && 'bg-muted border-l-2 border-primary'
                              )}
                            >
                              <p className="text-sm font-medium truncate">{h.name}</p>
                              <p className="text-xs text-muted-foreground truncate">
                                {[h.city, h.state].filter(Boolean).join(', ') || h.id}
                              </p>
                            </button>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* RIGHT PANEL — Billing detail */}
                <div className="md:col-span-2">
                  {!selectedHospitalId ? (
                    <Card className="h-full">
                      <CardContent className="flex flex-col items-center justify-center h-64 text-center">
                        <Building2 className="text-muted-foreground mb-3" size={40} />
                        <p className="text-sm font-medium">Select a hospital</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Choose a hospital from the list to view and edit its billing settings
                        </p>
                      </CardContent>
                    </Card>
                  ) : (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedHospitalId(null)}
                          className="text-muted-foreground"
                        >
                          <ChevronLeft size={16} />
                        </Button>
                        <h3 className="font-semibold text-sm">{selectedHospitalName}</h3>
                        <Badge variant="outline" className="text-xs font-mono ml-auto">
                          {selectedHospitalId}
                        </Badge>
                      </div>
                      <BillingManagement hospitalId={selectedHospitalId} />
                    </div>
                  )}
                </div>
              </div>
            </TabsContent>
          </>
        )}
      </Tabs>

      {/* Approval Dialog */}
      <Dialog open={approvalDialogOpen} onOpenChange={setApprovalDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Approve — {selectedHospital?.hospitalName}</DialogTitle>
            <DialogDescription>
              Set up the subscription plan and access tenure for this new hospital tenant.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="dialogPlanType">Plan Type *</Label>
              <select
                id="dialogPlanType"
                value={planType}
                onChange={(e) => setPlanType(e.target.value as any)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="trial">Trial</option>
                <option value="monthly">Monthly</option>
                <option value="annual">Annual</option>
                <option value="custom">Custom</option>
              </select>
            </div>

            {planType === 'trial' ? (
              <div className="space-y-2">
                <Label htmlFor="dialogTrialTenure">Trial Tenure (days) *</Label>
                <Input
                  id="dialogTrialTenure"
                  type="number"
                  min={1}
                  max={365}
                  value={trialTenureDays}
                  onChange={(e) => setTrialTenureDays(Number(e.target.value) || 0)}
                />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="dialogBillingAmount">Billing Amount (₹) *</Label>
                  <Input
                    id="dialogBillingAmount"
                    type="number"
                    min={1}
                    value={billingAmount || ''}
                    placeholder="e.g. 5000"
                    onChange={(e) => setBillingAmount(Number(e.target.value) || 0)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dialogBillingCycle">Billing Cycle *</Label>
                  <select
                    id="dialogBillingCycle"
                    value={billingCycle}
                    onChange={(e) => setBillingCycle(e.target.value as any)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                    <option value="one-time">One-time</option>
                  </select>
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label htmlFor="dialogNotes">Internal Notes (optional)</Label>
              <Textarea
                id="dialogNotes"
                rows={3}
                placeholder="Internal onboarding notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setApprovalDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleConfirmApproval}
              disabled={!isApprovalValid || actionLoading}
            >
              {actionLoading && <Loader2 className="animate-spin h-4 w-4 mr-2" />}
              Confirm Approval
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rejection Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject — {selectedHospital?.hospitalName}</DialogTitle>
            <DialogDescription>
              State the reason for rejecting this hospital registration request.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-2">
            <Label htmlFor="rejectionReason">Reason for rejection *</Label>
            <Textarea
              id="rejectionReason"
              rows={3}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="e.g. Unverified clinical credentials or missing registration documents..."
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmRejection}
              disabled={!rejectionReason.trim() || actionLoading}
            >
              {actionLoading && <Loader2 className="animate-spin h-4 w-4 mr-2" />}
              Confirm Rejection
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
