'use client'

import React, { useState } from 'react'
import { X, AlertTriangle } from 'lucide-react'
import { hasCardDismissedToday, setCardDismissedToday } from '@/lib/billingStorage'

export interface TrialWarningCardProps {
  hospitalId: string
  daysUntilExpiry: number
  trialEndDate: string
}

export function TrialWarningCard({
  hospitalId,
  daysUntilExpiry,
  trialEndDate,
}: TrialWarningCardProps) {
  const [dismissed, setDismissed] = useState(() => hasCardDismissedToday(hospitalId))

  if (dismissed) {
    return null
  }

  const formattedDate = new Date(trialEndDate).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  const handleDismiss = () => {
    setCardDismissedToday(hospitalId)
    setDismissed(true)
  }

  return (
    <div className="relative border border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 rounded-lg p-4 mb-4">
      {/* Dismiss button — top right */}
      <button
        type="button"
        onClick={handleDismiss}
        className="absolute top-3 right-3 text-muted-foreground hover:text-foreground"
        aria-label="Dismiss"
      >
        <X size={16} />
      </button>

      {/* Content row */}
      <div className="flex items-start gap-3 pr-6">
        <AlertTriangle size={20} className="text-amber-500 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-semibold text-amber-800 dark:text-amber-400">
            Trial Ending Soon
          </p>
          <p className="text-sm text-amber-700 dark:text-amber-500 mt-0.5">
            Your hospital&apos;s trial period expires in {daysUntilExpiry} day
            {daysUntilExpiry === 1 ? '' : 's'} on {formattedDate}. Contact your administrator to renew.
          </p>
        </div>
      </div>
    </div>
  )
}

export default TrialWarningCard
