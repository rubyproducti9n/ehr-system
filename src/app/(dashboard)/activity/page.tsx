'use client'

import React, { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import * as XLSX from 'xlsx'
import {
  ClipboardList,
  Search,
  Download,
  ChevronDown,
  ChevronRight,
  MoreVertical,
  Copy,
  Users2,
  UserCheck,
  Shield,
  Activity,
  AlertTriangle,
  XCircle,
  UserX,
  UserPlus,
  LogIn,
  FileEdit,
  Eye,
  Trash2,
  Clock,
  Calendar,
} from 'lucide-react'
import { useActivityLogs } from '@/hooks/useActivityLogs'
import { useAppStore } from '@/store/useAppStore'
import { isDeveloper } from '@/lib/devAccess'
import { hasPermission } from '@/lib/roles'
import { readLastSeen, writeLastSeen } from '@/lib/activityLastSeen'
import { deriveCategory } from '@/lib/services/activityLogService'
import {
  getRelativeTime,
  getClockTime,
  buildThreadSummary,
  groupLogsByDayAndThread,
  type ActivityThread,
} from '@/lib/activityGrouping'
import type { ActivityLog } from '@/types'
import { cn, formatDisplayName } from '@/lib/utils'
import { getRoleDisplay, getRoleBadgeClass, formatRoleText } from '@/lib/roleDisplay'
import {
  getActionDisplay,
  getActionChipClass,
  maskEmail,
  buildContextLine,
  buildActionSentenceParts,
  type ActionIconName,
} from '@/lib/actionDisplay'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { EmptyState } from '@/components/shared/EmptyState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'

function getTargetHref(log: ActivityLog): string | null {
  const type = log.target_type || log.entity?.type
  const id = log.target_id || log.entity?.id
  if (!id) return null
  if (type === 'patient') return `/patients/${id}`
  if (type === 'staff') return '/staff'
  if (type === 'facility') return '/facilities'
  if (type === 'provider') return '/providers'
  if (type === 'appointment') return '/scheduling'
  return null
}

function renderActionIcon(name: ActionIconName) {
  switch (name) {
    case 'user-x':
      return <UserX className="h-2.5 w-2.5" />
    case 'user-check':
      return <UserCheck className="h-2.5 w-2.5" />
    case 'user-plus':
      return <UserPlus className="h-2.5 w-2.5" />
    case 'shield':
      return <Shield className="h-2.5 w-2.5" />
    case 'log-in':
      return <LogIn className="h-2.5 w-2.5" />
    case 'alert-triangle':
      return <AlertTriangle className="h-2.5 w-2.5" />
    case 'file-edit':
      return <FileEdit className="h-2.5 w-2.5" />
    case 'eye':
      return <Eye className="h-2.5 w-2.5" />
    case 'trash':
      return <Trash2 className="h-2.5 w-2.5" />
    case 'download':
      return <Download className="h-2.5 w-2.5" />
    default:
      return <Activity className="h-2.5 w-2.5" />
  }
}

export default function ActivityLogPage() {
  const router = useRouter()
  const { userRole, hospitalId, currentUser, setNewActivityCount } = useAppStore()
  const [limit, setLimit] = useState(200)
  const [visibleThreadsCount, setVisibleThreadsCount] = useState(10)
  const [previousLastSeen, setPreviousLastSeen] = useState<string | null>(null)
  const { logs, loading, error } = useActivityLogs(limit)

  useEffect(() => {
    if (!hospitalId || !currentUser?.uid) return
    const prev = readLastSeen(hospitalId, currentUser.uid)
    setPreviousLastSeen(prev)
    writeLastSeen(hospitalId, currentUser.uid)
    setNewActivityCount(0)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        writeLastSeen(hospitalId, currentUser.uid)
        setNewActivityCount(0)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [hospitalId, currentUser?.uid, setNewActivityCount])

  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [timeRange, setTimeRange] = useState<'all' | 'today' | '7d' | '30d'>('all')
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [collapsedThreads, setCollapsedThreads] = useState<Set<string>>(new Set())
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [revealedEmailIds, setRevealedEmailIds] = useState<Set<string>>(new Set())
  const [hoveredActorId, setHoveredActorId] = useState<string | null>(null)

  if (userRole && !hasPermission(userRole, 'canViewActivityLog')) {
    router.replace('/')
    return null
  }

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleThread = (id: string) => {
    setCollapsedThreads((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 1500)
    } catch {
      // Ignore clipboard errors
    }
    setMenuOpenId(null)
  }

  // Stats
  const stats = useMemo(() => {
    const now = new Date()
    const todayStr = now.toDateString()
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime()

    let actionsToday = 0
    let actionsMonth = 0
    const userCounts: Record<string, { count: number; name: string; uid: string; email: string }> = {}
    const actionCounts: Record<string, number> = {}

    for (const log of logs) {
      const d = new Date(log.timestamp)
      if (!Number.isNaN(d.getTime())) {
        if (d.toDateString() === todayStr) actionsToday++
        if (d.getTime() >= monthStart) actionsMonth++
      }
      const uid = log.actor_id || log.performedBy?.uid || 'unknown'
      const rawName = log.actor_name || log.performedBy?.displayName || log.actor_email || log.performedBy?.email || 'Unknown'
      const name = formatDisplayName(rawName) || rawName
      const email = log.actor_email || log.performedBy?.email || ''
      if (!userCounts[uid]) {
        userCounts[uid] = { count: 0, name, uid, email }
      }
      userCounts[uid].count++
      actionCounts[log.action] = (actionCounts[log.action] || 0) + 1
    }

    const topUser = Object.values(userCounts).sort((a, b) => b.count - a.count)[0] || null
    const topActionCode = Object.entries(actionCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null
    const topActionLabel = topActionCode ? getActionDisplay(topActionCode).label : '—'

    return { actionsToday, actionsMonth, topUser, topActionLabel }
  }, [logs])

  // Base logs matching search, role, and time (used for live category counts)
  const baseFilteredLogs = useMemo(() => {
    const now = Date.now()
    const q = search.trim().toLowerCase()

    return logs.filter((log) => {
      if (!isDeveloper(currentUser, userRole) && isDeveloper(log.performedBy?.email, log.performedBy?.role || log.actor_role)) {
        return false
      }
      const role = log.actor_role || log.performedBy?.role || ''
      if (roleFilter !== 'all' && role !== roleFilter) return false

      if (timeRange !== 'all') {
        const ts = new Date(log.timestamp).getTime()
        if (Number.isNaN(ts)) return false
        if (timeRange === 'today') {
          if (new Date(ts).toDateString() !== new Date().toDateString()) return false
        } else if (timeRange === '7d') {
          if (now - ts > 7 * 24 * 60 * 60 * 1000) return false
        } else if (timeRange === '30d') {
          if (now - ts > 30 * 24 * 60 * 60 * 1000) return false
        }
      }

      if (q) {
        const roleLabel = getRoleDisplay(role).label
        const actionLabel = getActionDisplay(log.action).label
        const hay = [
          formatRoleText(log.summary),
          log.action,
          actionLabel,
          log.actor_name || log.performedBy?.displayName,
          log.actor_email || log.performedBy?.email,
          log.target_name || log.entity?.label,
          roleLabel,
          log.id,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }

      return true
    })
  }, [logs, search, roleFilter, timeRange])

  const categoryCounts = useMemo(() => {
    const counts = { all: baseFilteredLogs.length, staff: 0, patient: 0, security: 0, system: 0 }
    for (const log of baseFilteredLogs) {
      const cat = log.category || deriveCategory(log.action)
      if (cat === 'staff') counts.staff++
      else if (cat === 'patient') counts.patient++
      else if (cat === 'security') counts.security++
      else if (cat === 'system') counts.system++
    }
    return counts
  }, [baseFilteredLogs])

  const filteredLogs = useMemo(() => {
    if (categoryFilter === 'all') return baseFilteredLogs
    return baseFilteredLogs.filter((log) => (log.category || deriveCategory(log.action)) === categoryFilter)
  }, [baseFilteredLogs, categoryFilter])

  const newSinceLastVisitCount = useMemo(() => {
    if (!previousLastSeen) return 0
    return filteredLogs.filter((l) => {
      const actor = l.actor_id || l.performedBy?.uid
      if (actor && actor === currentUser?.uid) return false
      return l.timestamp > previousLastSeen
    }).length
  }, [filteredLogs, previousLastSeen, currentUser?.uid])

  const dayGroups = useMemo(() => groupLogsByDayAndThread(filteredLogs), [filteredLogs])

  const totalThreadsCount = useMemo(
    () => dayGroups.reduce((acc, g) => acc + g.threads.length, 0),
    [dayGroups]
  )

  const visibleDayGroups = useMemo(() => {
    let remaining = visibleThreadsCount
    const sliced = []
    for (const group of dayGroups) {
      if (remaining <= 0) break
      const threads = group.threads.slice(0, remaining)
      remaining -= threads.length
      if (threads.length > 0) {
        sliced.push({ ...group, threads })
      }
    }
    return sliced
  }, [dayGroups, visibleThreadsCount])

  const handleExportCsv = () => {
    const rows = filteredLogs.map((log) => {
      const rawRole = log.actor_role || log.performedBy?.role || ''
      return {
        Timestamp: log.timestamp,
        'Performed By': formatDisplayName(log.actor_name || log.performedBy?.displayName) || '',
        Email: log.actor_email || log.performedBy?.email || '',
        Role: getRoleDisplay(rawRole).label,
        Category: log.category || deriveCategory(log.action),
        Severity: log.severity || 'info',
        Status: log.status || 'success',
        Action: getActionDisplay(log.action).label,
        'Action Code': log.action,
        Target: formatDisplayName(log.target_name || log.entity?.label) || '',
        Summary: formatRoleText(log.summary),
        Changes: log.changes ? formatRoleText(JSON.stringify(log.changes)) : '',
        'IP Address': log.ip_address || '',
        Browser: log.browser || '',
        OS: log.os || '',
        'Session ID': log.session_id || '',
        'Log ID': log.id,
      }
    })
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Activity Log')
    XLSX.writeFile(wb, `activity-log-${new Date().toISOString().slice(0, 10)}.csv`)
  }

  const renderEntry = (
    log: ActivityLog,
    isChild = false,
    sameActorAsParent = false,
    showRolePill = true
  ) => {
    const rawActorName = log.actor_name || log.performedBy?.displayName
    const actorName = rawActorName
      ? formatDisplayName(rawActorName)
      : log.actor_email || log.performedBy?.email || 'Unknown user'
    const actorEmail = log.actor_email || log.performedBy?.email || ''
    const actorRole = log.actor_role || log.performedBy?.role || ''
    const rawTargetName = log.target_name || log.entity?.label || ''
    const targetName = rawTargetName ? formatDisplayName(rawTargetName) : ''
    const targetHref = getTargetHref(log)
    const isExpanded = expandedIds.has(log.id)
    const isFailed = log.status === 'failed'
    const isCritical = log.severity === 'critical'
    const changesEntries = log.changes ? Object.entries(log.changes) : []
    const actionInfo = getActionDisplay(log.action)
    const contextLine = buildContextLine(log)
    const sentence = buildActionSentenceParts(log, targetName)
    const isEmailRevealed = revealedEmailIds.has(log.id)
    const isAdmin = userRole === 'super_admin'
    const isDev = userRole === 'dev'
    const clockTime = getClockTime(log.timestamp)
    const timeTooltip = `${getRelativeTime(log.timestamp)} · ${new Date(log.timestamp).toLocaleString()}`

    const targetLink = targetName ? (
      targetHref ? (
        <Link
          href={targetHref}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1.5 font-medium text-foreground hover:underline"
        >
          <UserAvatar name={targetName} userId={log.target_id || log.entity?.id} size="xs" />
          {targetName}
        </Link>
      ) : (
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
          {targetName}
        </span>
      )
    ) : null

    const sentenceNode = (
      <span className="text-sm text-foreground/90">
        {sentence.prefix}
        {targetLink}
        {sentence.suffix}
        {sentence.fromRole && sentence.toRole && (
          <>
            {' from '}
            <span className="text-muted-foreground">{sentence.fromRole}</span>
            {' → '}
            <span className="font-medium text-foreground">{sentence.toRole}</span>
          </>
        )}
      </span>
    )

    return (
      <div
        key={log.id}
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        onClick={() => toggleExpand(log.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            toggleExpand(log.id)
          }
        }}
        className={cn(
          'group cursor-pointer rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          isChild ? 'thread-child px-2.5 py-2 hover:bg-muted/40' : 'p-2.5 hover:bg-muted/30',
          isCritical && !isChild && 'bg-destructive/5'
        )}
      >
        <div className="flex items-start gap-3">
          {/* Avatar column */}
          <UserAvatar
            name={actorName}
            email={actorEmail}
            userId={log.actor_id || log.performedBy?.uid}
            size={isChild ? 'md' : 'lg'}
            className={isChild ? 'h-8 w-8 text-[11px]' : undefined}
            badge={
              !isChild ? (
                <span
                  aria-label={actionInfo.label}
                  title={actionInfo.label}
                  className={cn(
                    'absolute -bottom-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full ring-2 ring-background',
                    getActionChipClass(actionInfo.tone)
                  )}
                >
                  {renderActionIcon(actionInfo.icon)}
                </span>
              ) : undefined
            }
          />

          {/* Content column (all lines share same left edge) */}
          <div className="min-w-0 flex-1">
            {isChild && sameActorAsParent ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">{sentenceNode}</div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span title={timeTooltip} className="text-xs text-muted-foreground">
                    {clockTime}
                  </span>
                  <div
                    className="relative flex items-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      aria-label="Log actions"
                      onClick={() => setMenuOpenId(menuOpenId === log.id ? null : log.id)}
                      className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                    {menuOpenId === log.id && (
                      <div className="absolute right-0 top-6 z-20 w-40 rounded-md border border-border bg-popover p-1 shadow-md">
                        <button
                          type="button"
                          onClick={() => handleCopy(log.id, log.id)}
                          className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-xs text-popover-foreground hover:bg-accent"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          {copiedId === log.id ? 'Copied!' : 'Copy log ID'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(`${log.timestamp} | ${actorName} | ${log.action} | ${log.summary}`, log.id)
                          }
                          className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-xs text-popover-foreground hover:bg-accent"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy details
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Header line */}
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="relative inline-block"
                      onClick={(e) => e.stopPropagation()}
                      onMouseEnter={() => setHoveredActorId(log.id)}
                      onMouseLeave={() => setHoveredActorId((prev) => (prev === log.id ? null : prev))}
                    >
                      <button
                        type="button"
                        onFocus={() => setHoveredActorId(log.id)}
                        onBlur={() => setHoveredActorId((prev) => (prev === log.id ? null : prev))}
                        className="rounded-sm font-semibold text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {actorName}
                      </button>
                      {hoveredActorId === log.id && (
                        <div className="absolute left-0 top-full z-30 mt-1.5 w-60 rounded-lg border border-border bg-popover p-3 text-xs shadow-md">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar
                              name={actorName}
                              email={actorEmail}
                              userId={log.actor_id || log.performedBy?.uid}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-semibold text-popover-foreground">{actorName}</div>
                              {actorEmail && (
                                <div className="truncate text-muted-foreground">{maskEmail(actorEmail)}</div>
                              )}
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
                            {actorRole && (() => {
                              const r = getRoleDisplay(actorRole)
                              return (
                                <Badge
                                  variant="outline"
                                  className={cn('h-5 rounded-full px-2 text-[10px] font-medium', getRoleBadgeClass(r.variant))}
                                >
                                  {r.label}
                                </Badge>
                              )
                            })()}
                            <span className="text-[11px] text-muted-foreground">
                              Active {getRelativeTime(log.timestamp)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                    {showRolePill && actorRole && (() => {
                      const roleInfo = getRoleDisplay(actorRole)
                      return (
                        <Badge
                          variant="outline"
                          className={cn('h-5 rounded-full px-2 text-[11px] font-medium', getRoleBadgeClass(roleInfo.variant))}
                        >
                          {roleInfo.label}
                        </Badge>
                      )
                    })()}
                    {isFailed && (
                      <Badge variant="destructive" className="h-5 gap-1 px-1.5 text-[11px]">
                        <XCircle className="h-3 w-3" />
                        Failed
                      </Badge>
                    )}
                    {isCritical && !isFailed && (
                      <Badge variant="outline" className="h-5 gap-1 border-destructive/40 px-1.5 text-[11px] text-destructive">
                        <AlertTriangle className="h-3 w-3" />
                        Critical
                      </Badge>
                    )}
                  </div>

                  {/* Right: clock time + hover-only kebab/chevron */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span title={timeTooltip} className="text-xs text-muted-foreground">
                      {clockTime}
                    </span>
                    <div
                      className="relative flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        aria-label="Log actions"
                        onClick={() => setMenuOpenId(menuOpenId === log.id ? null : log.id)}
                        className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>
                      {menuOpenId === log.id && (
                        <div className="absolute right-6 top-6 z-20 w-40 rounded-md border border-border bg-popover p-1 shadow-md">
                          <button
                            type="button"
                            onClick={() => handleCopy(log.id, log.id)}
                            className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-xs text-popover-foreground hover:bg-accent"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            {copiedId === log.id ? 'Copied!' : 'Copy log ID'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(`${log.timestamp} | ${actorName} | ${log.action} | ${log.summary}`, log.id)
                            }
                            className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-xs text-popover-foreground hover:bg-accent"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            Copy details
                          </button>
                        </div>
                      )}
                      <ChevronDown
                        className={cn(
                          'h-3.5 w-3.5 text-muted-foreground transition-transform duration-150',
                          isExpanded && 'rotate-180'
                        )}
                      />
                    </div>
                  </div>
                </div>

                {/* Sentence line */}
                <div className="mt-0.5">{sentenceNode}</div>

                {/* Context line (only when it adds new info) */}
                {contextLine && (
                  <div className="mt-0.5 text-xs text-muted-foreground">{contextLine}</div>
                )}
              </>
            )}

            {/* Expanded details */}
            {isExpanded && (
              <div
                className="mt-2.5 space-y-1.5 border-t border-border/70 pt-2 text-xs text-muted-foreground"
                onClick={(e) => e.stopPropagation()}
              >
                {changesEntries.length > 0 && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {changesEntries.map(([field, diff]) => (
                      <span key={field} className="inline-flex items-center gap-1.5">
                        <span className="capitalize">{field}:</span>
                        <span>{field === 'role' && diff.from ? getRoleDisplay(String(diff.from)).label : String(diff.from ?? '—')}</span>
                        <span>→</span>
                        <span className="font-medium text-foreground">
                          {field === 'role' && diff.to ? getRoleDisplay(String(diff.to)).label : String(diff.to ?? '—')}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {actorEmail && (
                    <span className="inline-flex items-center gap-1.5">
                      Email: {isAdmin && isEmailRevealed ? actorEmail : maskEmail(actorEmail)}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedEmailIds((prev) => {
                              const next = new Set(prev)
                              if (next.has(log.id)) next.delete(log.id)
                              else next.add(log.id)
                              return next
                            })
                          }
                          className="font-medium text-foreground underline hover:opacity-80"
                        >
                          {isEmailRevealed ? 'Hide' : 'Reveal'}
                        </button>
                      )}
                    </span>
                  )}
                  {log.ip_address && <span>IP: {log.ip_address}</span>}
                  {(log.browser || log.os) && (
                    <span>Device: {[log.browser, log.os].filter(Boolean).join(' · ')}</span>
                  )}
                </div>
                {isDev && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border/50 pt-1.5 text-[11px]">
                    <span className="font-medium text-foreground">Technical details:</span>
                    <span>Code: {log.action}</span>
                    {log.session_id && <span>Session: {log.session_id.slice(0, 8)}</span>}
                    <span>Log ID: {log.id}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  const renderThread = (thread: ActivityThread, showParentRolePill: boolean) => {
    if (thread.children.length === 0) {
      return renderEntry(thread.parent, false, false, showParentRolePill)
    }

    const isOpen = !collapsedThreads.has(thread.id)
    const rawTarget = thread.parent.target_name || thread.parent.entity?.label || 'Record'
    const targetName = formatDisplayName(rawTarget) || 'Record'
    const hiddenCount = thread.children.length
    const summaryLine = buildThreadSummary(thread)

    return (
      <div key={thread.id} className="space-y-1">
        {renderEntry(thread.parent, false, false, showParentRolePill)}
        <div className="thread-children">
          <button
            type="button"
            aria-expanded={isOpen}
            onClick={() => toggleThread(thread.id)}
            className={cn(
              'thread-toggle mb-1 inline-flex flex-wrap items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isOpen && 'thread-toggle-open'
            )}
          >
            <ChevronRight
              className={cn('h-3.5 w-3.5 transition-transform duration-150', isOpen && 'rotate-90')}
            />
            <span>
              {hiddenCount} earlier {hiddenCount === 1 ? 'action' : 'actions'} on {targetName} ·{' '}
              {isOpen ? 'Hide' : 'Show'}
            </span>
            {summaryLine && (
              <span className="font-normal text-muted-foreground/80">· {summaryLine}</span>
            )}
          </button>
          {isOpen && (
            <div className="space-y-0.5">
              {thread.children.map((child) => {
                const parentActor = thread.parent.actor_id || thread.parent.performedBy?.uid
                const childActor = child.actor_id || child.performedBy?.uid
                const sameActor = Boolean(parentActor && childActor && parentActor === childActor)
                return renderEntry(child, true, sameActor, !sameActor)
              })}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className="space-y-5"
      style={{ fontFamily: 'var(--font-dm-sans), sans-serif' }}
    >
      {/* Breadcrumb + Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Activity Log
          </h1>
          <p className="text-sm text-muted-foreground">
            Audit trail of clinical, staff, and security actions across your hospital.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={filteredLogs.length === 0}>
          <Download className="mr-2 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Compact stat chips */}
      <div className="flex flex-wrap gap-2.5">
        <div className="inline-flex items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-1.5 text-xs">
          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">Actions Today</span>
          <span className="font-semibold text-foreground">{stats.actionsToday}</span>
          {stats.actionsToday === 0 && (
            <span className="text-muted-foreground/80">since 12:00 AM</span>
          )}
        </div>
        <div className="inline-flex items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-1.5 text-xs">
          <Users2 className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">Most Active User</span>
          {stats.topUser ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <UserAvatar
                name={stats.topUser.name}
                email={stats.topUser.email}
                userId={stats.topUser.uid}
                size="xs"
              />
              {stats.topUser.name}
            </span>
          ) : (
            <span className="font-semibold text-foreground">—</span>
          )}
        </div>
        <div className="inline-flex items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-1.5 text-xs">
          <Activity className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">Top Action Type</span>
          <span className="font-semibold text-foreground">{stats.topActionLabel}</span>
        </div>
        <div className="inline-flex items-center gap-2 rounded-md border border-border bg-muted/30 px-3 py-1.5 text-xs">
          <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">Actions This Month</span>
          <span className="font-semibold text-foreground">{stats.actionsMonth}</span>
        </div>
      </div>

      {/* Filter bar */}
      <div className="max-w-[960px] space-y-3 rounded-lg border border-border bg-card p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, action, target..."
              className="h-8 pl-8 text-xs"
            />
          </div>
          <div className="relative">
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-8 appearance-none rounded-md border border-border bg-background pl-3 pr-7 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All Roles</option>
              <option value="super_admin">Admin</option>
              <option value="doctor">Doctor</option>
              <option value="receptionist">Receptionist</option>
              <option value="dev">Developer</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <div className="relative">
            <select
              aria-label="Filter by time range"
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value as any)}
              className="h-8 appearance-none rounded-md border border-border bg-background pl-3 pr-7 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-2 h-3.5 w-3.5 text-muted-foreground" />
          </div>
          <span className="ml-auto text-xs text-muted-foreground">
            Showing {filteredLogs.length} of {logs.length} logs
          </span>
        </div>

        {/* Category pills with live counts */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'all', label: 'All', count: categoryCounts.all },
              { key: 'staff', label: 'Staff', count: categoryCounts.staff },
              { key: 'patient', label: 'Patients', count: categoryCounts.patient },
              { key: 'security', label: 'Security', count: categoryCounts.security },
              { key: 'system', label: 'System', count: categoryCounts.system },
            ] as const
          ).map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategoryFilter(cat.key)}
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
                categoryFilter === cat.key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              <span>{cat.label}</span>
              <span className="opacity-75">{cat.count}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Feed (capped at 960px, left-aligned) */}
      <div className="max-w-[960px]">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-20 w-full rounded-lg" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-center text-sm text-destructive">
            Unable to load activity logs right now. Please refresh the page or try again later.
          </div>
        ) : visibleDayGroups.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No activity logs found"
            description="Try adjusting your search or filter criteria."
          />
        ) : (
          <div className="space-y-8">
            {newSinceLastVisitCount > 0 && (
              <div className="flex items-center gap-3 py-1">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs font-medium text-muted-foreground">
                  {newSinceLastVisitCount} new since your last visit
                </span>
                <div className="h-px flex-1 bg-border" />
              </div>
            )}
            {visibleDayGroups.map((group) => {
              let prevActor: string | null = null
              return (
                <section key={group.dayKey} className="space-y-4">
                  <div className="sticky top-0 z-10 bg-background/95 py-1.5 backdrop-blur">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </h2>
                  </div>
                  <div className="space-y-6">
                    {group.threads.map((thread) => {
                      const actor =
                        thread.parent.actor_id || thread.parent.performedBy?.uid || null
                      const showPill = !actor || actor !== prevActor
                      prevActor = actor
                      return renderThread(thread, showPill)
                    })}
                  </div>
                </section>
              )
            })}

            {(visibleThreadsCount < totalThreadsCount || logs.length >= limit) && (
              <div className="flex justify-center pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (visibleThreadsCount < totalThreadsCount) {
                      setVisibleThreadsCount((c) => c + 10)
                    } else {
                      setLimit((l) => l + 200)
                      setVisibleThreadsCount((c) => c + 10)
                    }
                  }}
                >
                  Load more (10)
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
