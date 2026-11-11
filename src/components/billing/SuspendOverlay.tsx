'use client'

import React from 'react'
import { ShieldX } from 'lucide-react'

export interface SuspendOverlayProps {
  message: string
}

export function SuspendOverlay({ message }: SuspendOverlayProps) {
  return (
    <div className="fixed inset-0 z-[9999] bg-background flex flex-col items-center justify-center p-8">
      <div className="flex items-center justify-center rounded-full bg-destructive/10 p-4">
        <ShieldX size={64} className="text-destructive" />
      </div>

      <h1 className="text-2xl font-bold mt-6">Account Suspended</h1>

      <p className="text-muted-foreground mt-2 text-center text-sm sm:text-base">
        Access to this portal has been temporarily suspended.
      </p>

      <div className="border border-destructive/30 bg-destructive/5 rounded-lg p-4 mt-4 max-w-md text-center text-sm">
        {message}
      </div>

      <p className="text-xs text-muted-foreground mt-8 text-center">
        Please contact MyAarogyam support to resolve this issue.
      </p>
    </div>
  )
}

export default SuspendOverlay
