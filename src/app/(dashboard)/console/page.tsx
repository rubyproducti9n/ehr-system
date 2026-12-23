'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Building2,
  Users,
  Users2,
  Calendar,
  ChevronRight,
  Sparkles,
  Database,
  Sliders,
  Activity,
  CheckCircle2,
  Download,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Settings2,
} from 'lucide-react'
import { BillingModal } from '@/components/console/BillingModal'
import { AdminHospitalLimitsCard } from '@/components/console/AdminHospitalLimitsCard'
import { RegisterUserCard } from '@/components/console/RegisterUserCard'
import { useAllHospitals } from '@/hooks/useAllHospitals'
import { useAllAuditLogs } from '@/hooks/useAllAuditLogs'
import { formatDate, encodeEmailForFirebase } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { db } from '@/lib/firebase'
import { ref, get, set } from 'firebase/database'
import { exportAllSystemDataToPdf } from '@/lib/pdfExport'

interface StatCardProps {
  label: string
  value: number | string
  loading: boolean
  icon: React.ElementType
  colorClass?: string
}

function ConsoleStatCard({ label, value, loading, icon: Icon, colorClass = 'text-indigo-600 bg-indigo-50 border-indigo-100' }: StatCardProps) {
  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-3 shadow-xs">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          {label}
        </span>
        <div className={`p-2 rounded-lg border ${colorClass}`}>
          <Icon className="h-4 w-4 shrink-0" />
        </div>
      </div>
      <div>
        {loading ? (
          <Skeleton className="h-8 w-16 bg-slate-200" />
        ) : (
          <p className="text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
        )}
      </div>
    </div>
  )
}

export default function ConsolePage() {
  const { toast } = useToast()
  const [exporting, setExporting] = useState(false)
  const [backfillLoading, setBackfillLoading] = useState(false)
  const [selectedHospitalForBilling, setSelectedHospitalForBilling] = useState<{ id: string; name: string } | null>(null)

  const {
    hospitals,
    totalHospitals,
    totalPatients,
    totalStaff,
    totalAppointmentsToday,
    loading: hospitalsLoading,
  } = useAllHospitals()

  const { logs, loading: logsLoading } = useAllAuditLogs()

  const handleBackfillProviderEmails = async () => {
    setBackfillLoading(true)
    let count = 0
    let skipped = 0

    try {
      for (const hospital of hospitals) {
        const providersSnap = await get(ref(db, `hospitals/${hospital.hospitalId}/providers`))
        if (!providersSnap.exists()) continue

        const providers = Object.values(providersSnap.val()) as any[]
        for (const provider of providers) {
          if (!provider.email) continue
          const encoded = encodeEmailForFirebase(provider.email)
          const existing = await get(ref(db, `providerEmails/${encoded}`))
          if (existing.exists()) {
            skipped++
            continue
          }

          await set(ref(db, `providerEmails/${encoded}`), {
            hospitalId: hospital.hospitalId,
            providerName: provider.name ?? '',
            addedAt: new Date().toISOString(),
          })
          count++
        }
      }

      toast({
        title: 'Backfill complete',
        description: `Registered ${count} provider emails. ${skipped} already existed.`,
      })
    } catch (err: any) {
      console.error('Failed to backfill provider emails:', err)
      toast({
        title: 'Backfill error',
        description: err.message || 'Failed to complete backfill.',
        variant: 'destructive',
      })
    } finally {
      setBackfillLoading(false)
    }
  }

  const handleExportAllPdf = async () => {
    setExporting(true)
    try {
      const snap = await get(ref(db, 'hospitals'))
      if (!snap.exists()) {
        toast({
          title: 'No data',
          description: 'No hospital tenant records found in database.',
        })
        return
      }

      const rawHospitals = snap.val() as Record<string, any>
      const hospitalList: any[] = []
      const patientList: any[] = []
      const providerList: any[] = []
      const staffList: any[] = []

      Object.entries(rawHospitals).forEach(([hId, hData]) => {
        const hName = hData?.profile?.name || 'Unnamed Hospital'
        const hCode = hData?.profile?.hospitalCode || '—'

        hospitalList.push({
          id: hId,
          name: hName,
          code: hCode,
          staffCount: Object.keys(hData?.staff || {}).length,
          patientCount: Object.keys(hData?.patients || {}).length,
        })

        // Patients
        if (hData?.patients) {
          Object.entries(hData.patients).map(([pId, p]: [string, any]) => {
            patientList.push({
              name: p.name || 'Unnamed',
              gender: p.gender || '—',
              age: p.age || '—',
              status: p.status || 'active',
              patientType: p.patientType || '—',
              doctorName: p.currentDoctorId ? (hData?.providers?.[p.currentDoctorId]?.name || 'Assigned') : 'Unassigned',
              hospitalName: hName,
            })
          })
        }

        // Providers
        if (hData?.providers) {
          Object.entries(hData.providers).map(([prId, pr]: [string, any]) => {
            providerList.push({
              name: pr.name || '—',
              specialty: pr.specialty || '—',
              phone: pr.phone || '—',
              email: pr.email || '—',
              hospitalName: hName,
            })
          })
        }

        // Staff
        if (hData?.staff) {
          Object.entries(hData.staff).map(([sUid, s]: [string, any]) => {
            staffList.push({
              displayName: s.displayName || '—',
              email: s.email || '—',
              role: (s.role || '').toUpperCase(),
              status: s.isActive !== false ? 'Active' : 'Deactivated',
              hospitalName: hName,
            })
          })
        }
      })

      exportAllSystemDataToPdf({
        hospitals: hospitalList,
        patients: patientList,
        providers: providerList,
        staff: staffList,
      })

      toast({
        title: 'Master export generated',
        description: 'Complete multi-tenant system PDF downloaded successfully.',
      })
    } catch (err: unknown) {
      console.error('Error generating master export:', err)
      toast({
        variant: 'destructive',
        title: 'Export failed',
        description: err instanceof Error ? err.message : 'Failed to export master system data.',
      })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div
      className="p-6 space-y-8 min-h-full"
      style={{
        fontFamily: 'var(--font-dm-sans), sans-serif',
        backgroundColor: 'var(--paper)',
        color: 'var(--ink)',
      }}
    >
      {/* Top action header for Dev Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--line)' }}>
        <div>
          <h1
            className="text-2xl sm:text-3xl font-normal tracking-[-0.02em]"
            style={{ fontFamily: 'var(--font-fraunces), Georgia, serif', color: 'var(--ink)' }}
          >
            Developer Console
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Global system administration, live tenant telemetry, and master backup controls.
          </p>
        </div>
        <Button
          onClick={handleExportAllPdf}
          disabled={exporting || hospitalsLoading}
          className="gap-2 bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm font-semibold"
          title="Download all system data (Hospitals, Patients, Providers, Staff) in one PDF"
        >
          {exporting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating Full PDF...
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              Download All Data (PDF)
            </>
          )}
        </Button>
      </div>

      {/* Section 1: System Status Row */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            System Metrics Overview
          </h2>
          <span className="text-xs text-slate-400">Live multi-tenant telemetry</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <ConsoleStatCard
            label="Total Hospitals"
            value={totalHospitals}
            loading={hospitalsLoading}
            icon={Building2}
            colorClass="text-blue-600 bg-blue-50 border-blue-100"
          />
          <ConsoleStatCard
            label="Total Patients"
            value={totalPatients}
            loading={hospitalsLoading}
            icon={Users}
            colorClass="text-emerald-600 bg-emerald-50 border-emerald-100"
          />
          <ConsoleStatCard
            label="Total Staff"
            value={totalStaff}
            loading={hospitalsLoading}
            icon={Users2}
            colorClass="text-purple-600 bg-purple-50 border-purple-100"
          />
          <ConsoleStatCard
            label="Appointments Today"
            value={totalAppointmentsToday}
            loading={hospitalsLoading}
            icon={Calendar}
            colorClass="text-amber-600 bg-amber-50 border-amber-100"
          />
        </div>
      </div>

      {/* Section 2: Hospital Registry Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Registered Hospital Tenants
          </h2>
          <span className="text-xs text-slate-500">
            {hospitals.length} {hospitals.length === 1 ? 'tenant' : 'tenants'} active
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200/80 bg-slate-50/70 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Hospital ID</th>
                <th className="px-4 py-3 font-semibold">Hospital Name</th>
                <th className="px-4 py-3 font-semibold">Code</th>
                <th className="px-4 py-3 font-semibold text-right">Staff</th>
                <th className="px-4 py-3 font-semibold text-right">Patients</th>
                <th className="px-4 py-3 font-semibold">Registered</th>
                <th className="px-4 py-3 font-semibold text-center">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hospitalsLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i} className="bg-white">
                    <td className="px-4 py-3"><Skeleton className="h-4 w-24 bg-slate-100" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-36 bg-slate-100" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-16 bg-slate-100" /></td>
                    <td className="px-4 py-3 text-right"><Skeleton className="h-4 w-8 ml-auto bg-slate-100" /></td>
                    <td className="px-4 py-3 text-right"><Skeleton className="h-4 w-8 ml-auto bg-slate-100" /></td>
                    <td className="px-4 py-3"><Skeleton className="h-4 w-20 bg-slate-100" /></td>
                    <td className="px-4 py-3 text-center"><Skeleton className="h-4 w-12 mx-auto bg-slate-100" /></td>
                    <td className="px-4 py-3 text-right"><Skeleton className="h-4 w-16 ml-auto bg-slate-100" /></td>
                  </tr>
                ))
              ) : hospitals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400 italic">
                    No hospital tenants found in registry.
                  </td>
                </tr>
              ) : (
                hospitals.map((h) => (
                  <tr key={h.hospitalId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500 max-w-32 truncate" title={h.hospitalId}>
                      {h.hospitalId}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {h.name}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-indigo-600">
                      {h.hospitalCode}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700 font-mono">
                      {h.staffCount}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700 font-mono">
                      {h.patientCount}
                    </td>
                    <td className="px-4 py-3 text-slate-500 text-[11px]">
                      {h.createdAt ? formatDate(h.createdAt) : '—'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Active
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedHospitalForBilling({ id: h.hospitalId, name: h.name })}
                        className="h-7 px-2.5 text-[11px] gap-1.5 border-slate-200 hover:border-indigo-300 hover:text-indigo-600"
                        title="Manage billing and access control for this tenant"
                      >
                        <Settings2 className="h-3 w-3" />
                        Billing
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: Recent Activity Feed */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Recent System Activity (AI Extraction Audit Log)
          </h2>
          <span className="text-xs text-slate-500">
            Last {logs.length} events
          </span>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white overflow-hidden divide-y divide-slate-100 shadow-xs">
          {logsLoading ? (
            <div className="p-4 space-y-2">
              <Skeleton className="h-5 w-full bg-slate-100" />
              <Skeleton className="h-5 w-full bg-slate-100" />
              <Skeleton className="h-5 w-full bg-slate-100" />
            </div>
          ) : logs.length === 0 ? (
            <div className="p-6 text-center text-slate-400 italic text-xs">
              No recent audit log entries recorded.
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs transition-colors hover:bg-slate-50/80"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <span className="text-slate-400 text-[11px] font-mono shrink-0">
                    {log.timestamp ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'}
                  </span>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-normal bg-slate-100 text-slate-700 border-slate-200 shrink-0">
                    {log.hospitalName || log.hospitalId.substring(0, 8)}
                  </Badge>
                  <span className="text-slate-800 font-medium truncate">
                    {log.documentType || 'document'}
                  </span>
                  <span className="text-slate-400 truncate hidden md:inline">
                    by {log.performedBy}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-slate-500 text-[11px]">
                  <span className="font-mono text-slate-600">
                    {log.modelUsed || 'cloud-ai'}
                  </span>
                  {log.inferenceTimeMs !== undefined && (
                    <span className="font-mono">
                      {(log.inferenceTimeMs / 1000).toFixed(1)}s
                    </span>
                  )}
                  <span className="text-emerald-700 font-medium text-[10px] bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                    OK
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Section 4: Quick Links Row */}
      <div className="space-y-3 pt-2">
        <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Management Modules
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            href="/console/models"
            className="flex items-center justify-between p-4 rounded-xl border border-slate-200/80 bg-white hover:border-indigo-300 hover:shadow-sm transition-all group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors">
                  AI Models &amp; Benchmark
                </p>
                <p className="text-xs text-slate-500">
                  Select active local LLM, switch engines, test &amp; compare
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
          </Link>

          <Link
            href="/console/flags"
            className="flex items-center justify-between p-4 rounded-xl border border-slate-200/80 bg-white hover:border-indigo-300 hover:shadow-sm transition-all group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                <Sliders className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors">
                  Feature Flags &amp; Toggles
                </p>
                <p className="text-xs text-slate-500">
                  Control platform capabilities and UI visibility across tenants
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 transition-colors" />
          </Link>

          <Link
            href="/console/db"
            className="flex items-center justify-between p-4 rounded-xl border border-slate-200/80 bg-white hover:border-indigo-300 hover:shadow-sm transition-all group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <Database className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 group-hover:text-emerald-600 transition-colors">
                  Database Explorer
                </p>
                <p className="text-xs text-slate-500">
                  Read-only live inspection of database hierarchy and nodes
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-600 transition-colors" />
          </Link>
        </div>
      </div>

      {/* Register User (Developer Only) */}
      <RegisterUserCard />

      {/* Admin Hospital Limits (Developer Control) */}
      <AdminHospitalLimitsCard />

      {/* Utilities Section */}
      <div className="mt-6 border border-slate-200/80 bg-white rounded-xl p-4">
        <p className="text-xs text-slate-500 font-mono mb-2">// UTILITIES</p>
        <Button
          variant="outline"
          size="sm"
          className="font-mono text-xs gap-2"
          onClick={handleBackfillProviderEmails}
          disabled={backfillLoading}
        >
          {backfillLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Backfill provider email registry
        </Button>
        <p className="text-xs text-slate-500 mt-1">
          Run once after deploying provider email uniqueness. Registers all existing providers.
        </p>
      </div>

      {/* Billing & Access Control Modal for Devs */}
      <BillingModal
        hospitalId={selectedHospitalForBilling?.id || null}
        hospitalName={selectedHospitalForBilling?.name}
        open={Boolean(selectedHospitalForBilling)}
        onOpenChange={(open) => {
          if (!open) setSelectedHospitalForBilling(null)
        }}
      />
    </div>
  )
}
