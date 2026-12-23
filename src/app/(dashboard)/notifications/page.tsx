'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { ref, onValue, update } from 'firebase/database'
import { db } from '@/lib/firebase'
import { useAppStore } from '@/store/useAppStore'
import { Bell, CheckCheck, AlertTriangle, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/shared/EmptyState'
import { cn } from '@/lib/utils'

interface NotificationItem {
  id: string
  title: string
  message: string
  severity?: 'warning' | 'critical' | 'info'
  priority?: string
  target_role?: string | null
  read?: boolean
  resolved_at?: string | null
  created_at: string
  kind?: string
}

export default function NotificationsPage() {
  const hospitalId = useAppStore((s) => s.hospitalId)
  const userRole = useAppStore((s) => s.userRole)
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!hospitalId) {
      setLoading(false)
      return
    }
    const notifRef = ref(db, `notifications/${hospitalId}`)
    const unsub = onValue(
      notifRef,
      (snap) => {
        if (!snap.exists()) {
          setItems([])
          setLoading(false)
          return
        }
        const list: NotificationItem[] = []
        snap.forEach((child) => {
          const val = child.val() as NotificationItem
          if (!val) return
          if (val.target_role && userRole && val.target_role !== userRole && userRole !== 'dev') {
            return
          }
          list.push({ ...val, id: child.key! })
        })
        list.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
        setItems(list)
        setLoading(false)
      },
      () => setLoading(false)
    )
    return () => unsub()
  }, [hospitalId, userRole])

  const unreadCount = items.filter((n) => !n.read && !n.resolved_at).length

  const markAsRead = async (id: string) => {
    if (!hospitalId) return
    await update(ref(db, `notifications/${hospitalId}/${id}`), { read: true })
  }

  const markAllAsRead = async () => {
    if (!hospitalId) return
    const updates: Record<string, any> = {}
    for (const n of items) {
      if (!n.read) updates[`${n.id}/read`] = true
    }
    if (Object.keys(updates).length > 0) {
      await update(ref(db, `notifications/${hospitalId}`), updates)
    }
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Notifications
          </h1>
          <p className="text-sm text-muted-foreground">
            Alerts, billing notices, and system updates for your account.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllAsRead}>
            <CheckCheck className="mr-2 h-4 w-4" />
            Mark all as read
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-lg" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="You're all caught up."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => {
            const isCritical = n.severity === 'critical'
            const isUnread = !n.read && !n.resolved_at
            return (
              <div
                key={n.id}
                onClick={() => isUnread && markAsRead(n.id)}
                className={cn(
                  'flex items-start justify-between gap-3 rounded-lg border p-4 transition-colors',
                  isUnread ? 'border-border bg-card cursor-pointer hover:bg-muted/40' : 'border-border/60 bg-muted/20 opacity-80',
                  isCritical && isUnread && 'border-destructive/40 bg-destructive/5'
                )}
              >
                <div className="flex items-start gap-3">
                  {isCritical ? (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">{n.title}</p>
                      {isUnread && <Badge variant="secondary" className="text-[10px]">New</Badge>}
                      {n.resolved_at && <Badge variant="outline" className="text-[10px]">Resolved</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">{n.message}</p>
                    {n.kind && n.kind.startsWith('auto_') || n.kind === 'manual' ? (
                      <Link href="/billing" className="inline-block pt-1 text-xs font-medium text-primary hover:underline">
                        View billing details →
                      </Link>
                    ) : null}
                  </div>
                </div>
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {new Date(n.created_at).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                  })}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
