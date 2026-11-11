'use client'

import React from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ShieldCheck, ShieldAlert, Clock, AlertTriangle } from 'lucide-react'
import { useBilling } from '@/context/BillingContext'
import { useAppStore } from '@/store/useAppStore'
import { isDeveloper } from '@/lib/devAccess'

export function BillingStatusCard() {
  const billing = useBilling()
  const userRole = useAppStore((state) => state.userRole)
  const currentUser = useAppStore((state) => state.currentUser)

  const isSuperAdmin = (userRole as string) === 'super_admin' || (userRole as string) === 'superAdmin'
  const isDev = isDeveloper(currentUser?.email, userRole)
  if (!isSuperAdmin && !isDev) return null

  const formattedDate = billing.trialEndDate
    ? new Date(billing.trialEndDate).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—'

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold">Subscription &amp; Billing Details</CardTitle>
            <CardDescription className="text-xs">
              Account status and tenure for this hospital.
            </CardDescription>
          </div>
          {billing.isSuspended ? (
            <Badge variant="destructive" className="gap-1.5 font-medium">
              <ShieldAlert className="h-3.5 w-3.5" />
              Suspended
            </Badge>
          ) : billing.isTrial ? (
            billing.isTrialExpired ? (
              <Badge variant="destructive" className="gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5" />
                Trial Expired
              </Badge>
            ) : billing.isTrialExpiringSoon ? (
              <Badge className="bg-amber-500 text-white gap-1.5 font-medium hover:bg-amber-600">
                <Clock className="h-3.5 w-3.5" />
                Trial Ending Soon
              </Badge>
            ) : (
              <Badge variant="secondary" className="gap-1.5 font-medium bg-blue-50 text-blue-700 border-blue-200">
                <Clock className="h-3.5 w-3.5" />
                Trial Active
              </Badge>
            )
          ) : (
            <Badge className="bg-emerald-600 text-white gap-1.5 font-medium hover:bg-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Active Subscription
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3 rounded-lg bg-muted/50 border space-y-1">
            <span className="text-muted-foreground block font-medium">Plan Type</span>
            <span className="font-semibold text-foreground text-sm">
              {billing.isTrial ? 'Trial Account' : 'Standard License'}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-muted/50 border space-y-1">
            <span className="text-muted-foreground block font-medium">Tenure End Date</span>
            <span className="font-semibold text-foreground text-sm">
              {billing.isTrial ? formattedDate : 'Unlimited / Ongoing'}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-muted/50 border space-y-1">
            <span className="text-muted-foreground block font-medium">Days Remaining</span>
            <span className="font-semibold text-foreground text-sm">
              {billing.isTrial
                ? billing.daysUntilExpiry !== null
                  ? billing.daysUntilExpiry > 0
                    ? `${billing.daysUntilExpiry} days`
                    : 'Expired'
                  : '—'
                : 'Active'}
            </span>
          </div>
        </div>

        {billing.isSuspended && (
          <div className="mt-3 p-2.5 rounded-md bg-destructive/10 border border-destructive/20 text-xs text-destructive">
            <span className="font-semibold">Reason:</span> {billing.suspendMessage || 'Account access is temporarily restricted.'}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
