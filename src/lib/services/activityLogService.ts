import { ref, push, get, update } from 'firebase/database'
import db from '@/lib/firebase'
import type {
  ActivityAction,
  ActivityCategory,
  ActivityChangeEntry,
  ActivitySeverity,
  ActivityStatus,
} from '@/types'

export interface LogParams {
  hospitalId: string
  action: ActivityAction
  performedBy: {
    uid: string
    email: string
    displayName: string
    role: string
  }
  entity: {
    type: string
    id: string
    label: string
  }
  summary: string
  metadata?: Record<string, any>
  category?: ActivityCategory
  severity?: ActivitySeverity
  status?: ActivityStatus
  changes?: Record<string, ActivityChangeEntry> | null
  ip_address?: string | null
  group_key?: string | null
}

const SENSITIVE_KEYS = new Set([
  'password',
  'token',
  'secret',
  'ssn',
  'dob',
  'diagnosis',
  'notes',
  'medications',
  'prescription',
  'clinicalnotes',
])

export function deriveCategory(action: string): ActivityCategory {
  if (action.startsWith('staff.')) return 'staff'
  if (
    action.startsWith('patient.') ||
    action.startsWith('adt_event.') ||
    action.startsWith('lab_result.') ||
    action.startsWith('document.') ||
    action.startsWith('encounter.') ||
    action.startsWith('prescription.') ||
    action.startsWith('appointment.')
  ) {
    return 'patient'
  }
  if (action.startsWith('auth.')) return 'security'
  if (
    action.startsWith('settings.') ||
    action.startsWith('facility.') ||
    action.startsWith('provider.')
  ) {
    return 'system'
  }
  return 'other'
}

export function deriveSeverity(
  action: string,
  status: ActivityStatus = 'success'
): ActivitySeverity {
  if (status === 'failed') return 'warning'
  if (
    action === 'staff.deactivate' ||
    action === 'patient.delete' ||
    action === 'facility.delete' ||
    action === 'provider.delete' ||
    action === 'auth.failed_login'
  ) {
    return 'critical'
  }
  if (action === 'staff.role_change' || action.startsWith('settings.')) {
    return 'warning'
  }
  return 'info'
}

export function parseUserAgent(ua?: string | null): {
  user_agent: string | null
  browser: string | null
  os: string | null
} {
  const raw =
    ua ?? (typeof navigator !== 'undefined' ? navigator.userAgent : null)
  if (!raw) return { user_agent: null, browser: null, os: null }

  let browser = 'Unknown'
  if (raw.includes('Edg/')) browser = 'Edge'
  else if (raw.includes('Chrome/') && !raw.includes('Edg/')) browser = 'Chrome'
  else if (raw.includes('Firefox/')) browser = 'Firefox'
  else if (raw.includes('Safari/') && !raw.includes('Chrome/')) browser = 'Safari'

  let os = 'Unknown'
  if (raw.includes('Windows')) os = 'Windows'
  else if (raw.includes('Mac OS X')) os = 'macOS'
  else if (raw.includes('Android')) os = 'Android'
  else if (raw.includes('iPhone') || raw.includes('iPad')) os = 'iOS'
  else if (raw.includes('Linux')) os = 'Linux'

  return { user_agent: raw, browser, os }
}

function getSessionId(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const key = 'aarogyam_session_id'
    let sid = window.sessionStorage.getItem(key)
    if (!sid) {
      sid =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      window.sessionStorage.setItem(key, sid)
    }
    return sid
  } catch {
    return null
  }
}

function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
}

export function sanitizeChanges(
  changes?: Record<string, ActivityChangeEntry> | null,
  metadata?: Record<string, any>
): Record<string, ActivityChangeEntry> | null {
  const result: Record<string, ActivityChangeEntry> = {}

  if (changes) {
    for (const [key, val] of Object.entries(changes)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        result[key] = { from: '***', to: '***' }
      } else {
        result[key] = val
      }
    }
  } else if (metadata && ('oldRole' in metadata || 'newRole' in metadata)) {
    result.role = {
      from: metadata.oldRole ?? null,
      to: metadata.newRole ?? null,
    }
  }

  return Object.keys(result).length > 0 ? result : null
}

export async function logActivity(params: LogParams): Promise<void> {
  if (!params.hospitalId || !params.performedBy.uid) return

  try {
    const status: ActivityStatus = params.status ?? 'success'
    const category = params.category ?? deriveCategory(params.action)
    const severity = params.severity ?? deriveSeverity(params.action, status)
    const { user_agent, browser, os } = parseUserAgent()
    const session_id = getSessionId()
    const request_id = generateRequestId()
    const changes = sanitizeChanges(params.changes, params.metadata)
    const group_key =
      params.group_key ??
      `${params.performedBy.uid}:${params.entity.type}:${params.entity.id}`

    const logRef = ref(db, `hospitals/${params.hospitalId}/activityLog`)
    await push(logRef, {
      // Original fields (unchanged)
      timestamp: new Date().toISOString(),
      action: params.action,
      performedBy: params.performedBy,
      entity: params.entity,
      summary: params.summary,
      metadata: params.metadata ?? null,
      // New optional/nullable fields
      category,
      severity,
      status,
      actor_id: params.performedBy.uid,
      actor_name: params.performedBy.displayName || params.performedBy.email,
      actor_email: params.performedBy.email,
      actor_role: params.performedBy.role,
      target_type: params.entity.type,
      target_id: params.entity.id,
      target_name: params.entity.label,
      changes,
      ip_address: params.ip_address ?? null,
      user_agent,
      browser,
      os,
      session_id,
      request_id,
      group_key,
    })
  } catch (err) {
    // Log failures must never break the main operation
    console.warn('[ActivityLog] Failed to write log:', err)
  }
}

// Backward-compatible alias used by all existing call sites
export const writeActivityLog = logActivity

export function buildPerformedBy(
  currentUser: {
    uid: string
    email: string
    displayName?: string
  },
  userRole: string
): LogParams['performedBy'] {
  return {
    uid: currentUser.uid,
    email: currentUser.email,
    displayName: currentUser.displayName ?? currentUser.email,
    role: userRole,
  }
}

/**
 * Safe additive backfill for existing activityLog entries.
 * Never modifies or deletes original fields; only populates missing `category`
 * and `changes` (for role-change summaries).
 */
export async function backfillActivityLogs(hospitalId: string): Promise<number> {
  if (!hospitalId) return 0
  const logRef = ref(db, `hospitals/${hospitalId}/activityLog`)
  const snap = await get(logRef)
  if (!snap.exists()) return 0

  const updates: Record<string, any> = {}
  let count = 0

  snap.forEach((child) => {
    const val = child.val()
    if (!val) return
    if (!val.category && val.action) {
      updates[`${child.key}/category`] = deriveCategory(val.action)
      count++
    }
    if (!val.changes && val.action === 'staff.role_change' && typeof val.summary === 'string') {
      const match = val.summary.match(/from\s+(\S+)\s+to\s+(\S+)/i)
      if (match) {
        updates[`${child.key}/changes`] = {
          role: { from: match[1], to: match[2] },
        }
      }
    }
  })

  if (Object.keys(updates).length > 0) {
    await update(logRef, updates)
  }
  return count
}
