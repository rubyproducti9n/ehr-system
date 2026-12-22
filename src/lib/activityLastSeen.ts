export function getLastSeenKey(tenantId: string, userId: string): string {
  return `activityLog:lastSeen:${tenantId}:${userId}`
}

export function readLastSeen(tenantId?: string | null, userId?: string | null): string | null {
  if (!tenantId || !userId || typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(getLastSeenKey(tenantId, userId))
  } catch {
    return null
  }
}

export function writeLastSeen(
  tenantId?: string | null,
  userId?: string | null,
  isoTimestamp?: string
): string | null {
  if (!tenantId || !userId || typeof window === 'undefined') return null
  const value = isoTimestamp || new Date().toISOString()
  try {
    window.localStorage.setItem(getLastSeenKey(tenantId, userId), value)
    return value
  } catch {
    return null
  }
}

export function initLastSeenIfMissing(
  tenantId?: string | null,
  userId?: string | null
): { initialized: boolean; value: string | null } {
  const existing = readLastSeen(tenantId, userId)
  if (existing) {
    return { initialized: false, value: existing }
  }
  const value = writeLastSeen(tenantId, userId)
  return { initialized: true, value }
}

export function formatActivityBadgeCount(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null
  if (count >= 10) return '9+'
  return String(Math.floor(count))
}

export function getActivityBadgeAriaLabel(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return ''
  if (count >= 10) return 'More than 9 new activity log entries'
  return `${Math.floor(count)} new activity log ${Math.floor(count) === 1 ? 'entry' : 'entries'}`
}
