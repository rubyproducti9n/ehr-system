'use client'

import React, { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'

export interface TrialExpiryDialogProps {
  hospitalId: string
  daysUntilExpiry: number
  trialEndDate: string
  open?: boolean
  onDismiss: () => void
}

export function TrialExpiryDialog({
  hospitalId: _hospitalId,
  daysUntilExpiry,
  trialEndDate,
  open = true,
  onDismiss,
}: TrialExpiryDialogProps) {
  const [acknowledged, setAcknowledged] = useState(false)

  const formattedDate = new Date(trialEndDate).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        hideCloseButton
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
        className="sm:max-w-md"
      >
        <DialogHeader className="flex flex-col items-center justify-center space-y-3 text-center sm:text-center">
          <div className="flex items-center justify-center text-amber-500">
            <AlertTriangle size={48} />
          </div>
          <DialogTitle className="text-xl font-bold text-center">
            Trial Period Ending Soon
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-center text-sm text-muted-foreground mt-2">
          <p>
            Your hospital&apos;s trial period expires in {daysUntilExpiry} day
            {daysUntilExpiry === 1 ? '' : 's'} on {formattedDate}.
          </p>
          <p>
            To avoid interruption of service, please contact MyAarogyam support to upgrade your account before the trial ends.
          </p>
        </div>

        <div className="border rounded-lg p-3 bg-muted mt-2 text-sm text-center">
          Contact: my.aarogyam.in@gmail.com
        </div>

        <div className="flex items-start gap-3 mt-4 p-3 border rounded-lg">
          <Checkbox
            id="trial-ack"
            checked={acknowledged}
            onCheckedChange={(v) => setAcknowledged(!!v)}
          />
          <label htmlFor="trial-ack" className="text-sm cursor-pointer select-none leading-normal">
            I understand that the trial is ending and will contact support to renew.
          </label>
        </div>

        <Button
          type="button"
          className="w-full mt-4 bg-primary text-primary-foreground disabled:opacity-50"
          disabled={!acknowledged}
          onClick={onDismiss}
        >
          Got it, dismiss
        </Button>
      </DialogContent>
    </Dialog>
  )
}

export default TrialExpiryDialog
