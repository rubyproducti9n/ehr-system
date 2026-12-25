'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { Instrument_Sans } from 'next/font/google'

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
})
import { auth } from '@/lib/firebase'
import { formatDate, cn } from '@/lib/utils'
import type { SubscriptionState, SubscriptionPayment } from '@/lib/services/subscriptionServer'
import type { RestrictionMode, SubscriptionCycle } from '@/lib/subscriptionRules'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Search,
  Pencil,
  Trash2,
  Copy,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react'

interface OverviewItem {
  hospitalId: string
  name: string
  code: string
  staffCount: number
  patientCount: number
  state: SubscriptionState
  lastPayment: SubscriptionPayment | null
}

type DerivedStatus = 'Suspended' | 'Trial' | 'Restricted' | 'Overdue' | 'Due soon' | 'Active'

function getDerivedStatus(s: SubscriptionState): DerivedStatus {
  if (s.suspended) return 'Suspended'
  if (s.trial_enabled) return 'Trial'
  if (s.stage === 'restricted') return 'Restricted'
  if (s.stage === 'overdue' || s.stage === 'due') return 'Overdue'
  if (s.stage === 'upcoming') return 'Due soon'
  return 'Active'
}

const STATUS_PRIORITY: Record<DerivedStatus, number> = {
  Suspended: 0,
  Restricted: 1,
  Overdue: 2,
  'Due soon': 3,
  Trial: 4,
  Active: 5,
}

function getStatusBadgeClass(status: DerivedStatus): string {
  switch (status) {
    case 'Suspended':
      return 'bg-muted text-muted-foreground border-border'
    case 'Trial':
      return 'bg-sky-500/10 text-sky-700 border-sky-500/20 dark:text-sky-300'
    case 'Restricted':
      return 'bg-destructive/10 text-destructive border-destructive/20'
    case 'Overdue':
    case 'Due soon':
      return 'bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300'
    default:
      return 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300'
  }
}

function formatDaysToGo(s: SubscriptionState): string {
  if (s.trial_enabled) {
    if (s.days_to_go === 0) return 'Trial ends today'
    if (s.days_to_go > 0) return `Trial ends in ${s.days_to_go} day${s.days_to_go === 1 ? '' : 's'}`
    return `Trial expired ${Math.abs(s.days_to_go)}d ago`
  }
  if (s.days_to_go === 0) return 'Today'
  if (s.days_to_go > 0) return `in ${s.days_to_go} day${s.days_to_go === 1 ? '' : 's'}`
  return `Overdue by ${Math.abs(s.days_to_go)} day${Math.abs(s.days_to_go) === 1 ? '' : 's'}`
}

export function SubscriptionSettingsPanel() {
  const { toast } = useToast()
  const [items, setItems] = useState<OverviewItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'urgent' | 'due_date' | 'name'>('urgent')

  const [editingItem, setEditingItem] = useState<OverviewItem | null>(null)
  const [archiveItem, setArchiveItem] = useState<OverviewItem | null>(null)
  const [archiveCodeInput, setArchiveCodeInput] = useState('')
  const [archiveReason, setArchiveReason] = useState('')

  // Edit dialog form state
  const [cycle, setCycle] = useState<SubscriptionCycle>('1_month')
  const [amount, setAmount] = useState('0')
  const [currency, setCurrency] = useState('INR')
  const [taxIncluded, setTaxIncluded] = useState(true)
  const [nextDueDate, setNextDueDate] = useState('')
  const [dateReason, setDateReason] = useState('')
  const [restrictionMode, setRestrictionMode] = useState<RestrictionMode>('read_only')
  const [graceDays, setGraceDays] = useState('3')
  const [manualWarningEnabled, setManualWarningEnabled] = useState(false)
  const [manualWarningNote, setManualWarningNote] = useState('')
  const [trialEnabled, setTrialEnabled] = useState(false)
  const [trialEndDate, setTrialEndDate] = useState('')
  const [suspended, setSuspended] = useState(false)
  const [suspendedReason, setSuspendedReason] = useState('')
  const [saving, setSaving] = useState(false)

  const [renewOpen, setRenewOpen] = useState(false)
  const [convertOpen, setConvertOpen] = useState(false)
  const [renewRef, setRenewRef] = useState('')

  const fetchOverview = async () => {
    setLoading(true)
    setError(null)
    try {
      const token = await auth.currentUser?.getIdToken()
      const res = await fetch('/api/console/billing/overview', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error('Unable to load billing overview.')
      const data = await res.json()
      setItems(data.items || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load billing overview.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOverview()
  }, [])

  const openEdit = (item: OverviewItem) => {
    const s = item.state
    setEditingItem(item)
    setCycle(s.cycle)
    setAmount(String(s.amount_due ?? 0))
    setCurrency(s.currency || 'INR')
    setTaxIncluded(s.tax_included)
    setNextDueDate(s.next_due_date)
    setDateReason('')
    setRestrictionMode(s.restriction_mode)
    setGraceDays(String(s.grace_days ?? 3))
    setManualWarningEnabled(s.manual_warning_enabled)
    setManualWarningNote(s.manual_warning_note || '')
    setTrialEnabled(s.trial_enabled)
    setTrialEndDate(s.trial_end_date || '')
    setSuspended(s.suspended)
    setSuspendedReason(s.suspended_reason || '')
  }

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: 0,
      Suspended: 0,
      Trial: 0,
      Restricted: 0,
      Overdue: 0,
      'Due soon': 0,
      Active: 0,
      Archived: 0,
    }
    for (const item of items) {
      if (item.state.archived_at) {
        counts.Archived++
      } else {
        counts.all++
        counts[getDerivedStatus(item.state)]++
      }
    }
    return counts
  }, [items])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = items.filter((item) => {
      const isArchived = Boolean(item.state.archived_at)
      if (statusFilter === 'Archived') {
        if (!isArchived) return false
      } else {
        if (isArchived) return false
        if (statusFilter !== 'all' && getDerivedStatus(item.state) !== statusFilter) return false
      }
      if (q) {
        const hay = `${item.name} ${item.code} ${item.hospitalId}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    list.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name)
      if (sortBy === 'due_date') return a.state.next_due_date.localeCompare(b.state.next_due_date)
      const pa = STATUS_PRIORITY[getDerivedStatus(a.state)]
      const pb = STATUS_PRIORITY[getDerivedStatus(b.state)]
      if (pa !== pb) return pa - pb
      return a.state.days_to_go - b.state.days_to_go
    })
    return list
  }, [items, search, statusFilter, sortBy])

  const handleSave = async () => {
    if (!editingItem) return
    setSaving(true)
    try {
      const token = await auth.currentUser?.getIdToken()
      const res = await fetch('/api/subscription', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          hospitalId: editingItem.hospitalId,
          cycle,
          amount: Number(amount) || 0,
          currency,
          tax_included: taxIncluded,
          ...(nextDueDate !== editingItem.state.next_due_date
            ? { next_due_date: nextDueDate, date_change_reason: dateReason }
            : {}),
          restriction_mode: restrictionMode,
          grace_days: Number(graceDays) || 3,
          manual_warning_enabled: manualWarningEnabled,
          manual_warning_note: manualWarningNote,
          trial_enabled: trialEnabled,
          trial_end_date: trialEndDate || null,
          suspended,
          suspended_reason: suspendedReason,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to save changes')
      toast({ title: 'Saved', description: `${editingItem.name} billing updated.` })
      setEditingItem(null)
      await fetchOverview()
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save changes.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleRenewOrConvert = async (isConvert: boolean) => {
    if (!editingItem) return
    setSaving(true)
    try {
      const token = await auth.currentUser?.getIdToken()
      const endpoint = isConvert ? '/api/subscription/convert-trial' : '/api/subscription/renew'
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ hospitalId: editingItem.hospitalId, reference: renewRef || null }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Operation failed')
      toast({
        title: isConvert ? 'Trial converted to paid' : 'Subscription renewed',
        description: `New due date: ${formatDate(data.next_due_date)}`,
      })
      setRenewOpen(false)
      setConvertOpen(false)
      setRenewRef('')
      setEditingItem(null)
      await fetchOverview()
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Failed',
        description: err instanceof Error ? err.message : 'Operation failed.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleArchive = async () => {
    if (!archiveItem) return
    setSaving(true)
    try {
      const token = await auth.currentUser?.getIdToken()
      const res = await fetch('/api/subscription/archive', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ hospitalId: archiveItem.hospitalId, reason: archiveReason }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to archive')
      toast({ title: 'Hospital archived', description: `${archiveItem.name} has been archived.` })
      setArchiveItem(null)
      setArchiveCodeInput('')
      setArchiveReason('')
      await fetchOverview()
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Archive blocked',
        description: err instanceof Error ? err.message : 'Unable to archive hospital.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleRestore = async (item: OverviewItem) => {
    try {
      const token = await auth.currentUser?.getIdToken()
      const res = await fetch('/api/subscription/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ hospitalId: item.hospitalId }),
      })
      if (!res.ok) throw new Error('Failed to restore')
      toast({ title: 'Hospital restored', description: `${item.name} is active in the table.` })
      await fetchOverview()
    } catch {
      toast({ variant: 'destructive', title: 'Restore failed' })
    }
  }

  return (
    <div
      className="space-y-4 rounded-xl border p-5"
      style={{
        fontFamily: 'var(--font-dm-sans), sans-serif',
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--line)',
        color: 'var(--ink)',
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            className="text-xl font-normal tracking-[-0.02em]"
            style={{ fontFamily: 'var(--font-fraunces), Georgia, serif', color: 'var(--ink)' }}
          >
            Billing &amp; Access Control
          </h2>
          <p className="text-xs text-muted-foreground">
            Manage hospital plans, due dates, trials, suspensions, and archives.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or code..."
              className="h-8 w-52 pl-8 text-xs"
            />
          </div>
          <select
            aria-label="Sort hospitals"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground"
          >
            <option value="urgent">Most urgent first</option>
            <option value="due_date">Next due date</option>
            <option value="name">Hospital name</option>
          </select>
        </div>
      </div>

      {/* Status filter chips */}
      <div className="flex flex-wrap gap-1.5">
        {(['all', 'Suspended', 'Restricted', 'Overdue', 'Due soon', 'Trial', 'Active', 'Archived'] as const).map(
          (key) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
                statusFilter === key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              <span>{key === 'all' ? 'All' : key}</span>
              <span className="opacity-75">{statusCounts[key] ?? 0}</span>
            </button>
          )
        )}
      </div>

      {/* Overview Table */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full rounded-md" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-xs text-destructive">
          {error}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-md border border-border p-6 text-center text-xs text-muted-foreground">
          No hospitals match the current filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="py-2 pr-3">Hospital</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Plan</th>
                <th className="py-2 pr-3">Amount</th>
                <th className="py-2 pr-3">Last Payment</th>
                <th className="py-2 pr-3">Next Due</th>
                <th className="py-2 pr-3">Days to Go</th>
                <th className="py-2 pr-3">Usage</th>
                <th className="py-2 pr-3">Notice</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const status = getDerivedStatus(item.state)
                const maskedId = `${item.hospitalId.slice(0, 6)}...`
                return (
                  <tr
                    key={item.hospitalId}
                    onClick={() => openEdit(item)}
                    className="cursor-pointer border-b border-border/60 hover:bg-muted/40"
                  >
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-foreground">{item.name}</div>
                      <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <span>{item.code}</span>
                        <span>·</span>
                        <span>{maskedId}</span>
                        <button
                          type="button"
                          aria-label="Copy hospital ID"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigator.clipboard.writeText(item.hospitalId)
                            toast({ title: 'Copied hospital ID' })
                          }}
                          className="hover:text-foreground"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <Badge variant="outline" className={cn('text-[11px]', getStatusBadgeClass(status))}>
                        {status}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-3">{item.state.cycle.replace('_', ' ')}</td>
                    <td className="py-2.5 pr-3">
                      <div>
                        {item.state.currency} {item.state.amount_due}
                      </div>
                      {item.state.tax_included && (
                        <div className="text-[10px] text-muted-foreground">tax incl.</div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {item.lastPayment ? formatDate(item.lastPayment.payment_date) : '—'}
                    </td>
                    <td className="py-2.5 pr-3">
                      {formatDate(
                        item.state.trial_enabled && item.state.trial_end_date
                          ? item.state.trial_end_date
                          : item.state.next_due_date
                      )}
                    </td>
                    <td className="py-2.5 pr-3">{formatDaysToGo(item.state)}</td>
                    <td className="py-2.5 pr-3 text-muted-foreground">
                      {item.staffCount} staff · {item.patientCount} pts
                    </td>
                    <td className="py-2.5 pr-3">
                      {item.state.manual_warning_enabled && (
                        <span title={item.state.manual_warning_note || 'Manual warning active'}>
                          <AlertTriangle className="h-4 w-4 text-amber-600" />
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        {item.state.archived_at ? (
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label="Restore hospital"
                            onClick={() => handleRestore(item)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        ) : (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label="Edit billing"
                              onClick={() => openEdit(item)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label="Archive hospital"
                              onClick={() => setArchiveItem(item)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Sectioned Edit Dialog */}
      <Dialog open={!!editingItem} onOpenChange={(o) => !o && setEditingItem(null)}>
        <DialogContent className={`${instrumentSans.className} max-h-[90vh] overflow-y-auto sm:max-w-2xl rounded-[12px] border border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] p-6 sm:p-7 space-y-5`}>
          {editingItem && (
            <>
              <DialogHeader className="border-b border-[var(--line)] pb-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <DialogTitle
                      className="text-2xl font-medium tracking-[-0.02em] text-[var(--ink)]"
                      style={{ fontFamily: 'var(--font-fraunces), Georgia, serif' }}
                    >
                      {editingItem.name}
                    </DialogTitle>
                    <DialogDescription className="mt-0.5 font-mono text-xs text-[var(--ink-3)]">
                      {editingItem.code}
                    </DialogDescription>
                  </div>
                  <Badge variant="outline" className={getStatusBadgeClass(getDerivedStatus(editingItem.state))}>
                    {getDerivedStatus(editingItem.state)}
                  </Badge>
                </div>
              </DialogHeader>

              {suspended && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                  This hospital is suspended{editingItem.state.suspended_at ? ` since ${formatDate(editingItem.state.suspended_at)}` : ''}. Reason: {suspendedReason || '—'}
                </div>
              )}

              <div className="space-y-5 text-xs">
                {/* A. Plan */}
                <fieldset disabled={suspended} className="space-y-4 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 disabled:opacity-60">
                  <legend className="px-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)]">A. Plan</legend>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <Label className="text-xs font-medium text-[var(--ink-2)]">Cycle</Label>
                      <select
                        value={cycle}
                        onChange={(e) => setCycle(e.target.value as SubscriptionCycle)}
                        className="mt-1.5 h-10 w-full rounded-[6px] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                      >
                        <option value="1_month">1 Month</option>
                        <option value="6_months">6 Months</option>
                        <option value="1_year">1 Year</option>
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs font-medium text-[var(--ink-2)]">Amount ({currency})</Label>
                      <Input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1.5 h-10 rounded-[6px] border-[var(--line)] bg-[var(--surface)]" />
                    </div>
                    <div className="flex items-center gap-2.5 pt-7">
                      <input id="ed-tax" type="checkbox" checked={taxIncluded} onChange={(e) => setTaxIncluded(e.target.checked)} className="h-4 w-4 accent-[var(--cypress)]" />
                      <Label htmlFor="ed-tax" className="text-xs font-medium text-[var(--ink)]">Tax included</Label>
                    </div>
                  </div>
                  <p className="text-[11px] text-[var(--ink-3)]">Cycle or amount changes apply from the next renewal only.</p>
                </fieldset>

                {/* B. Dates */}
                <fieldset disabled={suspended} className="space-y-4 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 disabled:opacity-60">
                  <legend className="px-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)]">B. Dates</legend>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label className="text-xs font-medium text-[var(--ink-2)]">Next Due Date</Label>
                      <Input type="date" value={nextDueDate} onChange={(e) => setNextDueDate(e.target.value)} className="mt-1.5 h-10 rounded-[6px] border-[var(--line)] bg-[var(--surface)]" />
                    </div>
                    <div>
                      <Label className="text-xs font-medium text-[var(--ink-2)]">Last Payment Date</Label>
                      <p className="mt-2.5 font-mono text-xs font-medium text-[var(--ink)]">
                        {editingItem.lastPayment ? formatDate(editingItem.lastPayment.payment_date) : '—'}
                      </p>
                    </div>
                  </div>
                  {nextDueDate !== editingItem.state.next_due_date && (
                    <div>
                      <Label className="text-xs font-medium text-[var(--ink-2)]">Reason for manual date change (required)</Label>
                      <Input value={dateReason} onChange={(e) => setDateReason(e.target.value)} className="mt-1.5 h-10 rounded-[6px] border-[var(--line)] bg-[var(--surface)]" />
                    </div>
                  )}
                  <div>
                    {trialEnabled ? (
                      <Button type="button" size="sm" onClick={() => setConvertOpen(true)} className="rounded-[6px] bg-[var(--cypress)] hover:bg-[var(--cypress-hover)] text-[var(--paper)]">
                        Convert to paid (record payment today)
                      </Button>
                    ) : (
                      <Button type="button" size="sm" variant="outline" onClick={() => setRenewOpen(true)} className="rounded-[6px] border-[var(--line)] text-[var(--ink)] hover:bg-[var(--paper-2)]">
                        Renew
                      </Button>
                    )}
                  </div>
                </fieldset>

                {/* C. Access Restriction */}
                <fieldset disabled={suspended} className="space-y-4 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 disabled:opacity-60">
                  <legend className="px-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)]">C. Access Restriction</legend>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label className="text-xs font-medium text-[var(--ink-2)]">Restriction Mode</Label>
                      <select
                        value={restrictionMode}
                        onChange={(e) => setRestrictionMode(e.target.value as RestrictionMode)}
                        className="mt-1.5 h-10 w-full rounded-[6px] border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)]"
                      >
                        <option value="read_only">Read only</option>
                        <option value="full_block">Full block</option>
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs font-medium text-[var(--ink-2)]">Grace Days</Label>
                      <Input type="number" min="0" value={graceDays} onChange={(e) => setGraceDays(e.target.value)} className="mt-1.5 h-10 rounded-[6px] border-[var(--line)] bg-[var(--surface)]" />
                    </div>
                  </div>
                </fieldset>

                {/* D. Billing Warning */}
                <fieldset disabled={suspended} className="space-y-3 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 disabled:opacity-60">
                  <legend className="px-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)]">D. Billing Warning</legend>
                  <div className="flex items-center gap-2.5">
                    <input
                      id="ed-warn"
                      type="checkbox"
                      checked={manualWarningEnabled}
                      onChange={(e) => setManualWarningEnabled(e.target.checked)}
                      className="h-4 w-4 accent-[var(--cypress)]"
                    />
                    <Label htmlFor="ed-warn" className="text-xs font-medium text-[var(--ink)]">Show manual warning to Admin</Label>
                  </div>
                  {manualWarningEnabled && (
                    <div>
                      <Input
                        maxLength={500}
                        value={manualWarningNote}
                        onChange={(e) => setManualWarningNote(e.target.value)}
                        placeholder="Warning note (max 500 chars)"
                        className="h-10 rounded-[6px] border-[var(--line)] bg-[var(--surface)]"
                      />
                      <p className="mt-1 font-mono text-[11px] text-[var(--ink-3)]">{manualWarningNote.length}/500</p>
                    </div>
                  )}
                </fieldset>

                {/* E. Trial */}
                <fieldset disabled={suspended || editingItem.state.trial_used} className="space-y-3 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 disabled:opacity-60">
                  <legend className="px-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)]">E. Trial Account</legend>
                  <div className="flex items-center gap-2.5">
                    <input
                      id="ed-trial"
                      type="checkbox"
                      checked={trialEnabled}
                      disabled={suspended || editingItem.state.trial_used}
                      onChange={(e) => setTrialEnabled(e.target.checked)}
                      className="h-4 w-4 accent-[var(--cypress)]"
                    />
                    <Label htmlFor="ed-trial" className="text-xs font-medium text-[var(--ink)]">Enable trial</Label>
                  </div>
                  {editingItem.state.trial_used && (
                    <p className="text-[11px] text-[var(--ink-3)]">
                      Trial already used{editingItem.state.trial_converted_at ? ` on ${formatDate(editingItem.state.trial_converted_at)}` : ''}.
                    </p>
                  )}
                  {trialEnabled && (
                    <div>
                      <Label className="text-xs font-medium text-[var(--ink-2)]">Trial End Date</Label>
                      <Input type="date" value={trialEndDate} onChange={(e) => setTrialEndDate(e.target.value)} className="mt-1.5 h-10 rounded-[6px] border-[var(--line)] bg-[var(--surface)]" />
                    </div>
                  )}
                </fieldset>

                {/* F. Danger Zone: Suspend */}
                <div className="space-y-3 rounded-[12px] border border-destructive/40 bg-destructive/5 p-4 sm:p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-destructive">F. Danger Zone — Suspend Account</p>
                  <div className="flex items-center gap-2.5">
                    <input
                      id="ed-suspend"
                      type="checkbox"
                      checked={suspended}
                      onChange={(e) => setSuspended(e.target.checked)}
                      className="h-4 w-4 accent-destructive"
                    />
                    <Label htmlFor="ed-suspend" className="text-xs font-medium text-[var(--ink)]">Suspend this hospital (locks out all users immediately)</Label>
                  </div>
                  {suspended && (
                    <div>
                      <Label className="text-xs font-medium text-[var(--ink-2)]">Suspension Reason (required)</Label>
                      <Input
                        value={suspendedReason}
                        onChange={(e) => setSuspendedReason(e.target.value)}
                        placeholder="Reason for suspension"
                        className="mt-1.5 h-10 rounded-[6px] border-[var(--line)] bg-[var(--surface)]"
                      />
                    </div>
                  )}
                </div>
              </div>

              <DialogFooter className="border-t border-[var(--line)] pt-4 gap-2">
                <Button variant="outline" onClick={() => setEditingItem(null)} className="rounded-[6px] border-[var(--line)] text-[var(--ink)] hover:bg-[var(--paper-2)]">
                  Cancel
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={saving || (suspended && !suspendedReason.trim())}
                  className="rounded-[6px] bg-[var(--cypress)] hover:bg-[var(--cypress-hover)] text-[var(--paper)]"
                >
                  Save changes
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Renew / Convert Confirmation */}
      <Dialog open={renewOpen || convertOpen} onOpenChange={(o) => { if (!o) { setRenewOpen(false); setConvertOpen(false) } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{convertOpen ? 'Convert Trial to Paid' : 'Confirm Renewal'}</DialogTitle>
            <DialogDescription>
              Record payment of {currency} {amount} ({cycle.replace('_', ' ')}) for today?
            </DialogDescription>
          </DialogHeader>
          <Input
            value={renewRef}
            onChange={(e) => setRenewRef(e.target.value)}
            placeholder="Payment reference (optional)"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRenewOpen(false); setConvertOpen(false) }}>
              Cancel
            </Button>
            <Button onClick={() => handleRenewOrConvert(convertOpen)} disabled={saving}>
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Archive Confirmation */}
      <Dialog open={!!archiveItem} onOpenChange={(o) => !o && setArchiveItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive {archiveItem?.name}</DialogTitle>
            <DialogDescription>
              This hospital has {archiveItem?.staffCount} staff and {archiveItem?.patientCount} patients. Type <strong>{archiveItem?.code}</strong> and a reason to archive.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Input
              value={archiveCodeInput}
              onChange={(e) => setArchiveCodeInput(e.target.value)}
              placeholder={`Type ${archiveItem?.code} to confirm`}
            />
            <Input
              value={archiveReason}
              onChange={(e) => setArchiveReason(e.target.value)}
              placeholder="Reason for archiving (required)"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setArchiveItem(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleArchive}
              disabled={saving || archiveCodeInput !== archiveItem?.code || !archiveReason.trim()}
            >
              Archive Hospital
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
