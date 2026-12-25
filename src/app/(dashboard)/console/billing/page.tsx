'use client'

import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAppStore } from '@/store/useAppStore'
import { isDeveloper } from '@/lib/devAccess'
import { SubscriptionSettingsPanel } from '@/components/console/SubscriptionSettingsPanel'

export default function ConsoleBillingPage() {
  const router = useRouter()
  const currentUser = useAppStore((s) => s.currentUser)
  const userRole = useAppStore((s) => s.userRole)
  const realRole = useAppStore((s) => s.realRole)
  const isDev = isDeveloper(currentUser, realRole ?? userRole)

  useEffect(() => {
    if (userRole && !isDev) {
      router.replace('/')
    }
  }, [userRole, isDev, router])

  if (!isDev) return null

  return (
    <div
      className="min-h-screen -mx-4 sm:-mx-6 px-4 sm:px-8 pt-6 pb-10 space-y-6"
      style={{
        backgroundColor: 'var(--paper)',
        color: 'var(--ink)',
      }}
    >
      <SubscriptionSettingsPanel />
    </div>
  )
}
