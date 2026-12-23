'use client'

import React from 'react'
import Link from 'next/link'
import { AlertTriangle, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import type { SubscriptionState } from '@/lib/services/subscriptionServer'

interface SubscriptionBannerProps {
  state: SubscriptionState
}

export function SubscriptionBanner({ state }: SubscriptionBannerProps) {
  const showAuto =
    state.stage === 'upcoming' ||
    state.stage === 'due' ||
    state.stage === 'overdue' ||
    state.stage === 'restricted'

  if (!showAuto && !state.manual_warning_enabled) return null

  const isCritical = state.stage === 'restricted'
  const headline =
    state.stage === 'upcoming'
      ? `Payment due in ${state.days_to_go} day${state.days_to_go === 1 ? '' : 's'}`
      : state.stage === 'due'
      ? 'Payment due today'
      : state.stage === 'overdue' || state.stage === 'restricted'
      ? `Payment overdue by ${Math.abs(state.days_to_go)} day${Math.abs(state.days_to_go) === 1 ? '' : 's'}`
      : 'Billing notice'

  return (
    <div className="space-y-3">
      {showAuto && (
        <div
          role={isCritical ? 'alert' : 'status'}
          className={cn(
            'flex flex-col gap-3 rounded-lg border border-l-4 p-4 sm:flex-row sm:items-center sm:justify-between',
            isCritical
              ? 'border-destructive/30 border-l-destructive bg-destructive/10 text-foreground'
              : 'border-amber-500/30 border-l-amber-500 bg-amber-500/10 text-foreground'
          )}
        >
          <div className="flex items-start gap-3">
            {isCritical ? (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
            ) : (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            )}
            <div>
              <p className="text-sm font-semibold">{headline}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Due date: {state.next_due_date} · Amount: {state.currency} {state.amount_due}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" variant={isCritical ? 'destructive' : 'default'}>
              <Link href="/home#contact">Contact us</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/billing">View billing details</Link>
            </Button>
          </div>
        </div>
      )}

      {state.manual_warning_enabled && state.manual_warning_note && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-lg border border-amber-500/30 border-l-4 border-l-amber-500 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="text-sm font-semibold">Notice from My Aarogyam</p>
              <p className="mt-0.5 text-xs text-foreground/90">{state.manual_warning_note}</p>
            </div>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/billing">View billing details</Link>
          </Button>
        </div>
      )}
    </div>
  )
}
