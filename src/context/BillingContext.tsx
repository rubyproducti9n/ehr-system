'use client'

import React, { createContext, useContext } from 'react'
import { BillingStatus } from '@/hooks/useBillingStatus'

const defaultBillingStatus: BillingStatus = {
  loading: false,
  isSuspended: false,
  suspendMessage: '',
  isTrial: false,
  trialEndDate: null,
  daysUntilExpiry: null,
  isTrialExpiringSoon: false,
  isTrialExpired: false,
}

const BillingContext = createContext<BillingStatus | null>(null)

export const BillingProvider = ({
  value,
  children,
}: {
  value: BillingStatus
  children: React.ReactNode
}) => (
  <BillingContext.Provider value={value}>
    {children}
  </BillingContext.Provider>
)

export const useBilling = () => {
  const ctx = useContext(BillingContext)
  return ctx || defaultBillingStatus
}

export default BillingContext
