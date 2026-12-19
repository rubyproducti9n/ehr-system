'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Terminal } from 'lucide-react'
import { usePendingHospitals } from '@/hooks/usePendingHospitals'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

const CONSOLE_NAV_ITEMS = [
  { label: 'Overview', href: '/console' },
  { label: 'Requests', href: '/console/requests' },
  { label: 'AI Models & Benchmark', href: '/console/models' },
  { label: 'Billing & Access', href: '/console/billing' },
  { label: 'Feature Flags', href: '/console/flags' },
  { label: 'Database', href: '/console/db' },
  { label: 'Beta', href: '/console/beta' },
]

export function ConsoleHeader() {
  const pathname = usePathname()
  const { pending } = usePendingHospitals()
  const pendingCount = pending.filter((h) => h.status === 'pending').length
  const [utcTime, setUtcTime] = useState<string>('')

  useEffect(() => {
    const updateTime = () => {
      const now = new Date()
      setUtcTime(now.toISOString().replace('T', ' ').substring(0, 19) + ' UTC')
    }
    updateTime()
    const timer = setInterval(updateTime, 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="bg-white border-b border-slate-200 text-slate-900 px-4 sm:px-6 pt-3 pb-0 shadow-xs">
      {/* Top row: Subtitle Warning + Live UTC Clock */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3">
        <p className="text-xs text-slate-500 leading-relaxed">
          Authorized access only. System-wide configuration and telemetry controls across all hospital tenants.
        </p>

        <div className="text-xs text-slate-500 font-mono bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200/80 w-fit shrink-0">
          <span className="text-slate-400 font-sans mr-1">Time:</span>
          {utcTime || '—'}
        </div>
      </div>

      {/* Sub-nav row */}
      <div className="flex items-center gap-6 border-t border-slate-100 pt-2">
        {CONSOLE_NAV_ITEMS.map((item) => {
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'text-xs font-medium pb-2.5 transition-all border-b-2',
                isActive
                  ? 'text-indigo-600 border-indigo-600 font-semibold'
                  : 'text-slate-500 hover:text-slate-800 border-transparent hover:border-slate-300'
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                {item.label}
                {item.href === '/console/requests' && pendingCount > 0 && (
                  <Badge className="h-4 min-w-[16px] px-1 text-[10px] leading-none bg-amber-500 hover:bg-amber-500 text-white">
                    {pendingCount}
                  </Badge>
                )}
              </span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
