'use client'

import React from 'react'
import Link from 'next/link'
import { useAppStore } from '@/store/useAppStore'
import { useHospitalSubscription } from '@/hooks/useHospitalSubscription'
import type { SubscriptionState } from '@/lib/services/subscriptionServer'
import { formatDate } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'

export default function BillingDetailsPage() {
  const userRole = useAppStore((s) => s.userRole)
  const { state, loading, error } = useHospitalSubscription()

  if (userRole !== 'super_admin' && userRole !== 'dev') {
    return (
      <div
        className="rounded-xl border p-6 text-sm"
        style={{
          fontFamily: 'var(--font-dm-sans), sans-serif',
          backgroundColor: 'var(--paper)',
          borderColor: 'var(--line)',
          color: 'var(--ink-2)',
        }}
      >
        Billing details are only available to hospital administrators.
      </div>
    )
  }

  if (loading) {
    return (
      <div className="space-y-4 max-w-4xl">
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    )
  }

  if (error || !state || !('next_due_date' in state)) {
    return (
      <div
        className="rounded-xl border p-6 text-sm"
        style={{
          fontFamily: 'var(--font-dm-sans), sans-serif',
          backgroundColor: 'var(--paper)',
          borderColor: 'var(--danger)',
          color: 'var(--danger)',
        }}
      >
        {error || 'Unable to load billing details.'}
      </div>
    )
  }

  const sub = state as SubscriptionState

  return (
    <div
      className="max-w-4xl space-y-6 rounded-xl border p-6 sm:p-8"
      style={{
        fontFamily: 'var(--font-dm-sans), sans-serif',
        backgroundColor: 'var(--paper)',
        borderColor: 'var(--line)',
        color: 'var(--ink)',
      }}
    >
      <div className="flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-center sm:justify-between" style={{ borderColor: 'var(--line)' }}>
        <div>
          <h1
            className="text-2xl sm:text-3xl font-normal tracking-[-0.02em]"
            style={{ fontFamily: 'var(--font-fraunces), Georgia, serif', color: 'var(--ink)' }}
          >
            Billing &amp; Subscription
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--ink-2)' }}>
            Read-only overview of your hospital&apos;s subscription plan, notices, and payment history.
          </p>
        </div>
        <Link
          href="/home#contact"
          className="inline-flex h-10 items-center justify-center rounded-[6px] px-5 text-sm font-medium transition-colors"
          style={{
            backgroundColor: 'var(--cypress)',
            color: 'var(--paper)',
          }}
        >
          Contact us
        </Link>
      </div>

      {/* Summary card */}
      <div
        className="grid gap-4 rounded-xl border p-5 sm:grid-cols-2 lg:grid-cols-4"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line)' }}
      >
        <div>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--ink-3)' }}>Cycle</p>
          <p className="mt-1 text-sm font-semibold capitalize" style={{ color: 'var(--ink)' }}>
            {sub.cycle.replace('_', ' ')}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--ink-3)' }}>Amount</p>
          <p
            className="mt-1 text-sm font-medium"
            style={{ fontFamily: 'var(--font-ibm-plex-mono), monospace', color: 'var(--ink)' }}
          >
            {sub.currency} {Number(sub.amount_due || 0).toLocaleString('en-IN')}{' '}
            {sub.tax_included && <span className="text-xs font-normal" style={{ color: 'var(--ink-3)' }}>(tax incl.)</span>}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--ink-3)' }}>Next Due Date</p>
          <p
            className="mt-1 text-sm font-medium"
            style={{ fontFamily: 'var(--font-ibm-plex-mono), monospace', color: 'var(--ink)' }}
          >
            {formatDate(sub.next_due_date)}
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wider" style={{ color: 'var(--ink-3)' }}>Status</p>
          <div className="mt-1 flex items-center gap-2">
            <span
              className="inline-flex rounded-md px-2 py-0.5 text-xs font-medium capitalize"
              style={{
                backgroundColor: sub.stage === 'restricted' ? 'rgba(179, 64, 47, 0.12)' : 'var(--sage)',
                color: sub.stage === 'restricted' ? 'var(--danger)' : 'var(--ink)',
              }}
            >
              {sub.trial_enabled ? 'Trial' : sub.stage}
            </span>
            <span className="text-xs" style={{ color: 'var(--ink-2)' }}>
              {sub.days_to_go >= 0
                ? `${sub.days_to_go} days left`
                : `${Math.abs(sub.days_to_go)} days overdue`}
            </span>
          </div>
        </div>
      </div>

      {/* Billing Notices */}
      <div
        className="space-y-3 rounded-xl border p-5"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line)' }}
      >
        <h2
          className="text-lg font-normal"
          style={{ fontFamily: 'var(--font-fraunces), Georgia, serif', color: 'var(--ink)' }}
        >
          Billing Notices
        </h2>
        {sub.notices.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--ink-2)' }}>No billing notices recorded.</p>
        ) : (
          <div className="space-y-2.5">
            {sub.notices.map((n) => (
              <div
                key={n.id}
                className="flex flex-col gap-1 rounded-lg border p-3.5 text-sm"
                style={{ backgroundColor: 'var(--paper)', borderColor: 'var(--line)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium" style={{ color: 'var(--ink)' }}>{n.title}</span>
                  <span
                    className="rounded px-2 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: n.resolved_at ? 'var(--paper-2)' : 'var(--sage)',
                      color: 'var(--ink)',
                    }}
                  >
                    {n.resolved_at ? 'Resolved' : 'Active'}
                  </span>
                </div>
                <p className="text-xs" style={{ color: 'var(--ink-2)' }}>{n.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payment History */}
      <div
        className="space-y-3 rounded-xl border p-5"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line)' }}
      >
        <h2
          className="text-lg font-normal"
          style={{ fontFamily: 'var(--font-fraunces), Georgia, serif', color: 'var(--ink)' }}
        >
          Payment History
        </h2>
        {sub.payments.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--ink-2)' }}>No payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--line)', color: 'var(--ink-3)' }}>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Cycle</th>
                  <th className="py-2 pr-3">Period</th>
                  <th className="py-2 pr-3">Reference</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {sub.payments.map((p) => (
                  <tr key={p.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--line)' }}>
                    <td className="py-2.5 pr-3" style={{ fontFamily: 'var(--font-ibm-plex-mono), monospace' }}>
                      {formatDate(p.payment_date)}
                    </td>
                    <td className="py-2.5 pr-3" style={{ fontFamily: 'var(--font-ibm-plex-mono), monospace' }}>
                      {p.currency} {Number(p.amount || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 pr-3 capitalize">{p.cycle.replace('_', ' ')}</td>
                    <td className="py-2.5 pr-3" style={{ fontFamily: 'var(--font-ibm-plex-mono), monospace' }}>
                      {formatDate(p.period_start)} → {formatDate(p.period_end)}
                    </td>
                    <td className="py-2.5 pr-3">{p.reference || '—'}</td>
                    <td className="py-2.5">
                      <span
                        className="rounded px-2 py-0.5 text-[11px] font-medium"
                        style={{
                          backgroundColor: p.voided ? 'rgba(179, 64, 47, 0.12)' : 'var(--sage)',
                          color: p.voided ? 'var(--danger)' : 'var(--ink)',
                        }}
                      >
                        {p.voided ? 'Voided' : 'Paid'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
