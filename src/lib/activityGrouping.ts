import type { ActivityLog } from '@/types'

export interface ActivityThread {
  id: string
  parent: ActivityLog
  children: ActivityLog[]
}

export interface ActivityDayGroup {
  dayKey: string
  label: string
  threads: ActivityThread[]
}

export function getClockTime(timestamp: string): string {
  const d = new Date(timestamp)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function buildThreadSummary(thread: ActivityThread): string {
  const all = [thread.parent, ...thread.children]
  const allAccess = all.every(
    (l) => l.action === 'staff.deactivate' || l.action === 'staff.reactivate'
  )
  if (allAccess) {
    const state =
      thread.parent.action === 'staff.deactivate' ? 'currently deactivated' : 'currently active'
    return `Access toggled ${all.length} times · ${state}`
  }

  let accessCount = 0
  let roleCount = 0
  let otherCount = 0
  for (const l of all) {
    if (l.action === 'staff.deactivate' || l.action === 'staff.reactivate') accessCount++
    else if (l.action === 'staff.role_change') roleCount++
    else otherCount++
  }

  const parts: string[] = []
  if (accessCount > 0) parts.push(`${accessCount} access ${accessCount === 1 ? 'change' : 'changes'}`)
  if (roleCount > 0) parts.push(`${roleCount} role ${roleCount === 1 ? 'change' : 'changes'}`)
  if (otherCount > 0) parts.push(`${otherCount} other ${otherCount === 1 ? 'action' : 'actions'}`)
  return parts.join(', ')
}

export function getRelativeTime(timestamp: string, now = Date.now()): string {
  const ts = new Date(timestamp).getTime()
  if (Number.isNaN(ts)) return ''
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000))
  if (diffSec < 60) return 'just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} min ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr} hr${diffHr === 1 ? '' : 's'} ago`
  const diffDays = Math.floor(diffHr / 24)
  return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`
}

export function getDayLabel(timestamp: string, nowDate = new Date()): string {
  const d = new Date(timestamp)
  if (Number.isNaN(d.getTime())) return 'Unknown date'

  const formatted = d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  const todayStr = nowDate.toDateString()
  const yesterday = new Date(nowDate)
  yesterday.setDate(nowDate.getDate() - 1)

  if (d.toDateString() === todayStr) return `Today · ${formatted}`
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday · ${formatted}`
  return formatted
}

function getCorrelationKey(log: ActivityLog): string {
  if (log.group_key) return log.group_key
  const actor = log.actor_id || log.performedBy?.uid || 'unknown'
  const targetType = log.target_type || log.entity?.type || 'unknown'
  const targetId = log.target_id || log.entity?.id || 'unknown'
  return `${actor}:${targetType}:${targetId}`
}

export function groupLogsByDayAndThread(logs: ActivityLog[]): ActivityDayGroup[] {
  const dayMap = new Map<string, { label: string; items: ActivityLog[] }>()

  for (const log of logs) {
    const d = new Date(log.timestamp)
    const dayKey = Number.isNaN(d.getTime()) ? 'unknown' : d.toISOString().slice(0, 10)
    if (!dayMap.has(dayKey)) {
      dayMap.set(dayKey, { label: getDayLabel(log.timestamp), items: [] })
    }
    dayMap.get(dayKey)!.items.push(log)
  }

  const result: ActivityDayGroup[] = []
  const THIRTY_MIN_MS = 30 * 60 * 1000

  for (const [dayKey, { label, items }] of Array.from(dayMap.entries())) {
    const threads: ActivityThread[] = []

    for (const log of items) {
      const key = getCorrelationKey(log)
      const logTs = new Date(log.timestamp).getTime()
      const existing = threads.find((t) => {
        if (getCorrelationKey(t.parent) !== key) return false
        if (log.group_key && t.parent.group_key === log.group_key) return true
        const parentTs = new Date(t.parent.timestamp).getTime()
        return Math.abs(parentTs - logTs) <= THIRTY_MIN_MS
      })

      if (existing) {
        existing.children.push(log)
      } else {
        threads.push({ id: log.id, parent: log, children: [] })
      }
    }

    result.push({ dayKey, label, threads })
  }

  return result
}
