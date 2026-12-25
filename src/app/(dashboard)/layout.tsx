"use client"

import React, { useState, useEffect, useMemo } from "react"
import { usePathname } from "next/navigation"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Toaster } from "@/components/ui/toaster"
import { Sidebar } from "@/components/layout/Sidebar"
import { Header } from "@/components/layout/Header"
import { ErrorBoundary } from "@/components/error/ErrorBoundary"
import { useAppStore } from "@/store/useAppStore"
import { useAuth } from "@/hooks/useAuth"
import { subscribeToSettings } from "@/lib/services/settingsService"
import { subscribeToFlags } from "@/lib/services/featureFlagService"
import { cn } from "@/lib/utils"
import { ref, get, onValue } from "firebase/database"
import { db, auth } from "@/lib/firebase"
import { signOut } from "firebase/auth"
import { Loader2 } from "lucide-react"
import { PageLoader } from "@/components/brand/PageLoader"
import { SphereLoader } from "@/components/brand/SphereLoader"
import { migrateUserStructureIfNeeded } from "@/lib/services/authService"
import { isDeveloper } from "@/lib/devAccess"
import { useBillingStatus } from "@/hooks/useBillingStatus"
import { useHospitalSubscription } from "@/hooks/useHospitalSubscription"
import type { SubscriptionState } from "@/lib/services/subscriptionServer"
import { SuspendOverlay } from "@/components/billing/SuspendOverlay"
import { TrialExpiryDialog } from "@/components/billing/TrialExpiryDialog"
import { hasAcknowledgedDialogToday, setDialogAcknowledgedToday } from "@/lib/billingStorage"
import { BillingProvider } from "@/context/BillingContext"
import { hasPermission } from "@/lib/roles"
import { getLastSeenKey, initLastSeenIfMissing, readLastSeen } from "@/lib/activityLastSeen"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()

  useEffect(() => {
    const ROUTE_TITLES: Record<string, string> = {
      "/": "My Aarogyam",
      "/home": "My Aarogyam",
      "/dashboard": "Dashboard | My Aarogyam",
      "/patients": "Patients | My Aarogyam",
      "/providers": "Providers | My Aarogyam",
      "/scheduling": "Scheduling | My Aarogyam",
      "/facilities": "Hospitals | My Aarogyam",
      "/staff": "Staff Management | My Aarogyam",
      "/activity": "Activity Log | My Aarogyam",
      "/settings": "Settings | My Aarogyam",
      "/hospital-profile": "Hospital Profile | My Aarogyam",
      "/console": "Console | My Aarogyam",
    }
    if (ROUTE_TITLES[pathname]) {
      document.title = ROUTE_TITLES[pathname]
    } else if (pathname.startsWith("/patients/")) {
      document.title = "Patient Details | My Aarogyam"
    } else if (pathname.startsWith("/console")) {
      document.title = "Console | My Aarogyam"
    }
  }, [pathname])

  const { user, loading } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [readOnlyDialogOpen, setReadOnlyDialogOpen] = useState(false)
  const [isRehydrating, setIsRehydrating] = useState(false)
  const [showTrialDialog, setShowTrialDialog] = useState(false)

  const sidebarCollapsed = useAppStore((state) => state.sidebarCollapsed)
  const setAppSettings = useAppStore((state) => state.setAppSettings)
  const setBackendUrl = useAppStore((state) => state.setBackendUrl)
  const setTranscriptionUrl = useAppStore((state) => state.setTranscriptionUrl)
  const setFeatureFlags = useAppStore((state) => state.setFeatureFlags)
  const currentUser = useAppStore((state) => state.currentUser)
  const rawHospitalId = useAppStore((state) => state.hospitalId)
  const hospitalId = typeof rawHospitalId === 'string' ? rawHospitalId.trim() : ''
  const billing = useBillingStatus(hospitalId)
  const { loading: billingLoading, isTrialExpiringSoon, isSuspended, isTrial, isTrialExpired, trialEndDate, daysUntilExpiry, suspendMessage } = billing
  const { state: subState } = useHospitalSubscription(hospitalId)

  const billingValue = useMemo(
    () => ({
      loading: billingLoading,
      isSuspended,
      suspendMessage,
      isTrial,
      trialEndDate,
      daysUntilExpiry,
      isTrialExpiringSoon,
      isTrialExpired,
    }),
    [
      billingLoading,
      isSuspended,
      suspendMessage,
      isTrial,
      trialEndDate,
      daysUntilExpiry,
      isTrialExpiringSoon,
      isTrialExpired,
    ]
  )

  const setHospitalId = useAppStore((state) => state.setHospitalId)
  const setHospitalCode = useAppStore((state) => state.setHospitalCode)
  const setHospitalName = useAppStore((state) => state.setHospitalName)
  const userRole = useAppStore((state) => state.userRole)
  const previewRole = useAppStore((state) => state.previewRole)
  const setPreviewRole = useAppStore((state) => state.setPreviewRole)
  const setUserRole = useAppStore((state) => state.setUserRole)
  const setAvailableHospitals = useAppStore((state) => state.setAvailableHospitals)
  const isHospitalSwitching = useAppStore((state) => state.isHospitalSwitching)
  const isDeactivated = useAppStore((state) => state.isDeactivated)
  const setNewActivityCount = useAppStore((state) => state.setNewActivityCount)

  useEffect(() => {
    if (!currentUser?.uid || !hospitalId || !hasPermission(userRole, 'canViewActivityLog')) {
      setNewActivityCount(0)
      return
    }

    const { initialized } = initLastSeenIfMissing(hospitalId, currentUser.uid)
    if (initialized) {
      setNewActivityCount(0)
    }

    const fetchNewCount = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
      if (pathname === '/activity') {
        setNewActivityCount(0)
        return
      }
      const since = readLastSeen(hospitalId, currentUser.uid)
      if (!since) return
      try {
        const token = await auth.currentUser?.getIdToken()
        if (!token) return
        const res = await fetch(
          `/api/activity-log/new-count?since=${encodeURIComponent(since)}&hospitalId=${encodeURIComponent(hospitalId)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        )
        if (res.ok) {
          const data = await res.json()
          if (typeof data.count === 'number') {
            setNewActivityCount(data.count)
          }
        }
      } catch {
        // Ignore polling errors
      }
    }

    fetchNewCount()
    const interval = setInterval(fetchNewCount, 60000)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchNewCount()
      }
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === getLastSeenKey(hospitalId, currentUser.uid)) {
        setNewActivityCount(0)
      }
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('storage', onStorage)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('storage', onStorage)
    }
  }, [currentUser?.uid, hospitalId, userRole, pathname, setNewActivityCount])

  const isSuperAdmin = (userRole as string) === 'super_admin' || (userRole as string) === 'superAdmin'

  // Trigger dialog once billing resolves
  useEffect(() => {
    if (
      !billingLoading &&
      isTrialExpiringSoon &&
      isSuperAdmin &&
      hospitalId &&
      !hasAcknowledgedDialogToday(hospitalId)
    ) {
      setShowTrialDialog(true)
    }
  }, [billingLoading, isTrialExpiringSoon, isSuperAdmin, hospitalId])

  useEffect(() => {
    if (!hospitalId) return

    const unsub = subscribeToFlags((flags) => {
      const flagMap: Record<string, any> = {}
      for (const flag of flags) flagMap[flag.key] = flag
      setFeatureFlags(flagMap)
    })

    return () => unsub()
  }, [hospitalId, setFeatureFlags])

  useEffect(() => {
    if (!currentUser?.uid) return

    const userRef = ref(db, `users/${currentUser.uid}`)
    const unsubscribe = onValue(userRef, async (snap) => {
      if (!snap.exists()) {
        await signOut(auth)
        return
      }

      const userData = snap.val()

      // Run migration if user has old structure
      if (!userData.activeHospitalId && userData.hospitalId) {
        await migrateUserStructureIfNeeded(currentUser.uid, userData)
        return
      }

      const activeHospitalId = userData.activeHospitalId
      if (!activeHospitalId) {
        const devUser = isDeveloper(userData.email || currentUser.email, userData.role)
        if (devUser) {
          setHospitalId(null)
          setHospitalCode(null)
          setUserRole(userData.role || 'dev')
          setAvailableHospitals([])
          setIsRehydrating(false)
          return
        }
        await signOut(auth)
        return
      }

      const hospitalEntry = userData.hospitals?.[activeHospitalId]
      const isDeactivatedUser =
        userData.isActive === false ||
        userData.isDeleted === true ||
        hospitalEntry?.isActive === false ||
        hospitalEntry?.isDeleted === true

      if (isDeactivatedUser) {
        useAppStore.getState().setIsDeactivated(true)
        setHospitalId(null)
        setHospitalCode(null)
        setHospitalName(null)
        setUserRole(null)
        setAvailableHospitals([])
        setIsRehydrating(false)
        return
      }

      const role = userData.role ?? hospitalEntry?.role ?? 'doctor'

      setHospitalId(activeHospitalId)
      setHospitalCode(userData.activeHospitalCode ?? '')
      setUserRole(role)

      // Build available hospitals list
      const availableHospitals = Object.entries(userData.hospitals ?? {}).map(
        ([hid, hdata]: [string, any]) => ({
          hospitalId: hid,
          hospitalCode: hdata.hospitalCode ?? '',
          role: hdata.role ?? 'doctor',
        })
      )
      setAvailableHospitals(availableHospitals)

      // Fetch hospital name
      const profileSnap = await get(ref(db, `hospitals/${activeHospitalId}/profile/name`))
      if (profileSnap.exists()) {
        setHospitalName(profileSnap.val())
      }
      setIsRehydrating(false)
    })

    return () => unsubscribe()
  }, [currentUser?.uid, setHospitalId, setHospitalCode, setUserRole, setAvailableHospitals, setHospitalName])

  useEffect(() => {
    if (!hospitalId) return
    const unsubscribe = subscribeToSettings(hospitalId, (settings) => {
      setAppSettings(settings)
      setBackendUrl(settings.backendUrl ?? null)
      setTranscriptionUrl(settings.transcriptionUrl ?? null)
    })
    return () => unsubscribe()
  }, [hospitalId, setAppSettings, setBackendUrl, setTranscriptionUrl])

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
          },
        },
      })
  )

  // Gate 1: deactivated user account (must run before loading, !user, and billingLoading)
  if (isDeactivated) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#F7F4EE] p-4">
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="deactivated-title"
          aria-describedby="deactivated-desc"
          className="w-full max-w-md rounded-lg border border-[#D9D3C5] bg-white p-6 shadow-lg"
        >
          <h2 id="deactivated-title" className="text-lg font-semibold text-[#10231F]">
            Account Deactivated
          </h2>
          <p id="deactivated-desc" className="mt-2 text-sm text-[#4A5A55]">
            Your access to this hospital has been deactivated by an administrator. You cannot view or manage any hospital data.
          </p>
          <div className="mt-6">
            <Button
              className="w-full"
              onClick={async () => {
                try {
                  await signOut(auth)
                } finally {
                  useAppStore.getState().clearSession()
                  window.location.href = "/"
                }
              }}
            >
              Log out &amp; Return to Home
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Session loading or rehydration
  if (loading || isRehydrating) {
    return <PageLoader />
  }

  // If user is not authenticated and not loading, render clean full-screen wrapper for landing page
  if (!loading && !user) {
    return (
      <BillingProvider value={billingValue}>
        <QueryClientProvider client={queryClient}>
          <ErrorBoundary>{children}</ErrorBoundary>
          <Toaster />
        </QueryClientProvider>
      </BillingProvider>
    )
  }

  // Gate 2: loading
  if (billingLoading) {
    return <PageLoader />
  }

  const isDevUser = isDeveloper(currentUser, userRole)
  const isRestrictedStage =
    !isDevUser &&
    subState &&
    (('stage' in subState && subState.stage === 'restricted') ||
      ('restricted' in subState && Boolean(subState.restricted))) &&
    !pathname.startsWith('/billing') &&
    !pathname.startsWith('/docs')

  // Gate 3: suspended (includes expired trial) or full_block restriction
  if (isSuspended || (isRestrictedStage && subState.restriction_mode === 'full_block')) {
    return (
      <SuspendOverlay
        message={
          suspendMessage ||
          'Access to this hospital is currently restricted due to an overdue balance. Please contact your administrator.'
        }
      />
    )
  }

  const isReadOnlyRestricted = Boolean(isRestrictedStage && subState.restriction_mode === 'read_only')

  // Gate 3.5: restricted subscription for Admin (except on /billing)
  const isSubRestrictedForAdmin =
    userRole === 'super_admin' &&
    pathname !== '/billing' &&
    subState &&
    'stage' in subState &&
    subState.stage === 'restricted'

  if (isSubRestrictedForAdmin) {
    const sub = subState as SubscriptionState
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-4 backdrop-blur-sm">
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="restricted-title"
          aria-describedby="restricted-desc"
          className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-lg"
        >
          <h2 id="restricted-title" className="text-lg font-semibold text-foreground">
            Your subscription payment is overdue
          </h2>
          <p id="restricted-desc" className="mt-2 text-sm text-muted-foreground">
            Your hospital&apos;s subscription is overdue by {Math.abs(sub.days_to_go)} days. Amount due: {sub.currency} {sub.amount_due}.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <Button asChild className="w-full">
              <a href="/home#contact">Contact us</a>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <a href="/billing">View billing details</a>
            </Button>
            <Button
              variant="ghost"
              className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={async () => {
                try {
                  await signOut(auth)
                } finally {
                  useAppStore.getState().clearSession()
                  window.location.href = "/home"
                }
              }}
            >
              Sign out
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Gate 3: normal render with optional trial dialog
  return (
    <BillingProvider value={billingValue}>
      <QueryClientProvider client={queryClient}>
        <div className="min-h-screen bg-background relative">
          {isHospitalSwitching && (
            <div className="fixed inset-0 bg-[var(--paper)]/90 backdrop-blur-sm z-50 flex flex-col items-center justify-center gap-3">
              <SphereLoader size={40} />
              <span className="text-sm text-[var(--ink-2)]">Switching hospital...</span>
            </div>
          )}

          {/* Responsive Sidebar (desktop fixed 240px or 64px, mobile Sheet) */}
          <Sidebar
            mobileOpen={mobileOpen}
            onMobileOpenChange={setMobileOpen}
          />

          {/* Top Header */}
          <Header onMenuClick={() => setMobileOpen(true)} />

          {/* Main Content Area: offset 240px/64px from left on desktop, 56px from top */}
          <main
            className={cn(
              "pt-14 transition-all duration-200 ease-out motion-reduce:transition-none",
              sidebarCollapsed ? "md:pl-[72px]" : "md:pl-[260px]"
            )}
          >
            {previewRole === 'doctor' && (
              <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 flex items-center justify-between text-xs text-amber-900">
                <span>
                  <strong>Previewing as Doctor</strong> — UI permissions and navigation reflect the Doctor POV.
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewRole(null)}
                  className="font-semibold underline hover:text-amber-950"
                >
                  Exit Preview
                </button>
              </div>
            )}
            <div
              className="p-4 sm:p-6"
              onSubmitCapture={(e) => {
                if (isReadOnlyRestricted) {
                  e.preventDefault()
                  e.stopPropagation()
                  setReadOnlyDialogOpen(true)
                }
              }}
              onClickCapture={(e) => {
                if (!isReadOnlyRestricted) return
                const target = (e.target as HTMLElement | null)?.closest('button, a')
                if (!target) return
                const href = target.getAttribute('href') || ''
                const text = (target.textContent || '').trim().toLowerCase()
                const isWriteAction =
                  href.includes('/prescriptions/new') ||
                  /^(add|new|register|schedule|import|create|edit|delete|save|upload)\b/.test(text) ||
                  /\b(add |new |register |schedule |import |create )/.test(text)
                if (isWriteAction) {
                  e.preventDefault()
                  e.stopPropagation()
                  setReadOnlyDialogOpen(true)
                }
              }}
            >
              <Dialog open={readOnlyDialogOpen} onOpenChange={setReadOnlyDialogOpen}>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Read-Only Mode Active</DialogTitle>
                    <DialogDescription>
                      Adding or modifying records (such as patients, prescriptions, staff, or medications) is currently
                      disabled. Please contact your hospital Admin to restore full access.
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <Button type="button" onClick={() => setReadOnlyDialogOpen(false)}>
                      OK
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              {userRole !== 'super_admin' &&
                userRole !== 'dev' &&
                subState &&
                'restricted' in subState &&
                subState.restricted && (
                  <div
                    role="status"
                    className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-foreground"
                  >
                    Account is in restricted mode. Please contact your administrator.
                  </div>
                )}
              {(() => {
                const BREADCRUMB_LABELS: Record<string, string> = {
                  '/patients': 'Patients',
                  '/prescriptions': 'Prescriptions',
                  '/scheduling': 'Scheduling',
                  '/providers': 'Providers',
                  '/facilities': 'Hospitals',
                  '/medications': 'Medication',
                  '/staff': 'Staff',
                  '/activity': 'Activity Log',
                  '/billing': 'Billing & Subscription',
                  '/notifications': 'Notifications',
                  '/settings': 'Settings',
                  '/hospital-profile': 'Hospital Profile',
                }
                const matched = Object.keys(BREADCRUMB_LABELS).find(
                  (p) => pathname === p || pathname.startsWith(`${p}/`)
                )
                if (!matched) return null
                return (
                  <nav
                    aria-label="Breadcrumb"
                    className="mb-4 text-xs text-muted-foreground"
                    style={{ fontFamily: 'var(--font-dm-sans), sans-serif' }}
                  >
                    <a href="/dashboard" className="hover:text-foreground">
                      Dashboard
                    </a>
                    <span className="mx-1.5">/</span>
                    <span className="text-foreground">{BREADCRUMB_LABELS[matched]}</span>
                  </nav>
                )
              })()}
              <ErrorBoundary>{children}</ErrorBoundary>
            </div>
          </main>
        </div>

        {/* Trial dialog — superAdmin only, once per day */}
        {showTrialDialog && billing.trialEndDate && (
          <TrialExpiryDialog
            hospitalId={hospitalId || ''}
            daysUntilExpiry={billing.daysUntilExpiry!}
            trialEndDate={billing.trialEndDate}
            onDismiss={() => {
              if (hospitalId) {
                setDialogAcknowledgedToday(hospitalId)
              }
              setShowTrialDialog(false)
            }}
          />
        )}

        <Toaster />
      </QueryClientProvider>
    </BillingProvider>
  )
}
