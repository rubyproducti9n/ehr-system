import type { ActivityLog } from '@/types'
import { getRoleDisplay, formatRoleText } from '@/lib/roleDisplay'

export type ActionTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

export type ActionIconName =
  | 'user-x'
  | 'user-check'
  | 'user-plus'
  | 'shield'
  | 'log-in'
  | 'alert-triangle'
  | 'file-edit'
  | 'eye'
  | 'trash'
  | 'download'
  | 'activity'

export interface ActionDisplay {
  label: string
  tone: ActionTone
  icon: ActionIconName
}

const ACTION_MAP: Record<string, ActionDisplay> = {
  'staff.deactivate': { label: 'Access removed', tone: 'warning', icon: 'user-x' },
  'staff.reactivate': { label: 'Access restored', tone: 'success', icon: 'user-check' },
  'staff.role_change': { label: 'Permissions changed', tone: 'info', icon: 'shield' },
  'auth.login': { label: 'Signed in', tone: 'neutral', icon: 'log-in' },
  'auth.login_failed': { label: 'Failed sign-in', tone: 'danger', icon: 'alert-triangle' },
  'auth.failed_login': { label: 'Failed sign-in', tone: 'danger', icon: 'alert-triangle' },
  'auth.register': { label: 'Account registered', tone: 'success', icon: 'user-plus' },
  'patient.create': { label: 'Patient registered', tone: 'success', icon: 'user-plus' },
  'patient.update': { label: 'Record updated', tone: 'info', icon: 'file-edit' },
  'patient.view': { label: 'Record viewed', tone: 'neutral', icon: 'eye' },
  'patient.delete': { label: 'Record deleted', tone: 'danger', icon: 'trash' },
  'export.csv': { label: 'Data exported', tone: 'warning', icon: 'download' },
  'provider.create': { label: 'Provider added', tone: 'success', icon: 'user-plus' },
  'provider.update': { label: 'Provider updated', tone: 'info', icon: 'file-edit' },
  'provider.delete': { label: 'Provider removed', tone: 'danger', icon: 'trash' },
  'facility.create': { label: 'Facility added', tone: 'success', icon: 'user-plus' },
  'facility.update': { label: 'Facility updated', tone: 'info', icon: 'file-edit' },
  'facility.delete': { label: 'Facility removed', tone: 'danger', icon: 'trash' },
  'appointment.create': { label: 'Appointment scheduled', tone: 'success', icon: 'activity' },
  'appointment.update': { label: 'Appointment updated', tone: 'info', icon: 'file-edit' },
  'appointment.cancel': { label: 'Appointment cancelled', tone: 'warning', icon: 'alert-triangle' },
  'prescription.create': { label: 'Prescription issued', tone: 'success', icon: 'file-edit' },
  'prescription.update': { label: 'Prescription updated', tone: 'info', icon: 'file-edit' },
  'lab_result.create': { label: 'Lab result added', tone: 'info', icon: 'activity' },
  'document.upload': { label: 'Document uploaded', tone: 'info', icon: 'activity' },
  'encounter.create': { label: 'Encounter recorded', tone: 'info', icon: 'activity' },
  'adt_event.create': { label: 'ADT event recorded', tone: 'info', icon: 'activity' },
  'settings.update': { label: 'Settings updated', tone: 'info', icon: 'shield' },
  'subscription.renew': { label: 'Subscription renewed', tone: 'success', icon: 'user-check' },
  'subscription.void': { label: 'Subscription payment voided', tone: 'warning', icon: 'alert-triangle' },
  'subscription.date_change': { label: 'Subscription date changed', tone: 'info', icon: 'file-edit' },
  'subscription.update': { label: 'Subscription updated', tone: 'info', icon: 'shield' },
  'subscription.warning': { label: 'Billing warning sent', tone: 'warning', icon: 'alert-triangle' },
  'subscription.convert_trial': { label: 'Trial converted to paid', tone: 'success', icon: 'user-check' },
  'subscription.suspend': { label: 'Hospital suspended', tone: 'danger', icon: 'alert-triangle' },
  'subscription.unsuspend': { label: 'Hospital reactivated', tone: 'success', icon: 'user-check' },
  'subscription.archive': { label: 'Hospital archived', tone: 'warning', icon: 'trash' },
  'subscription.restore': { label: 'Hospital restored', tone: 'success', icon: 'user-check' },
}

export function getActionDisplay(actionCode?: string | null): ActionDisplay {
  const code = (actionCode ?? '').trim().toLowerCase()
  if (!code) {
    return { label: 'Activity recorded', tone: 'neutral', icon: 'activity' }
  }
  if (ACTION_MAP[code]) {
    return ACTION_MAP[code]
  }
  const prettified = code
    .replace(/[._]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
  return { label: prettified, tone: 'neutral', icon: 'activity' }
}

export function getActionChipClass(tone: ActionTone): string {
  switch (tone) {
    case 'success':
      return 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300'
    case 'warning':
      return 'bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300'
    case 'danger':
      return 'bg-destructive/10 text-destructive border-destructive/20'
    case 'info':
      return 'bg-sky-500/10 text-sky-700 border-sky-500/20 dark:text-sky-300'
    default:
      return 'bg-muted text-muted-foreground border-border'
  }
}

export function maskEmail(email?: string | null): string {
  const raw = (email ?? '').trim()
  if (!raw || !raw.includes('@')) return ''
  const [local, domain] = raw.split('@')
  if (!local) return `***@${domain}`
  return `${local[0]}***@${domain}`
}

export function buildContextLine(log: ActivityLog): string | null {
  const action = (log.action ?? '').toLowerCase()

  if (action.startsWith('auth.')) {
    const device = [log.browser, log.os].filter(Boolean).join(' on ')
    const city = log.metadata?.city as string | undefined
    const parts = [device, city].filter(Boolean)
    return parts.length > 0 ? parts.join(' · ') : null
  }

  if (action.startsWith('patient.')) {
    const pid = log.target_id || log.entity?.id
    return pid ? `Patient ID #${pid}` : null
  }

  return null
}

export interface ActionSentenceParts {
  prefix: string
  suffix: string
  fromRole?: string | null
  toRole?: string | null
}

export function buildActionSentenceParts(
  log: ActivityLog,
  targetName: string
): ActionSentenceParts {
  const action = (log.action ?? '').toLowerCase()

  if (action === 'staff.deactivate') {
    return { prefix: targetName ? 'Deactivated staff account of ' : 'Deactivated staff account', suffix: '' }
  }
  if (action === 'staff.reactivate') {
    return { prefix: targetName ? 'Reactivated staff account of ' : 'Reactivated staff account', suffix: '' }
  }
  if (action === 'staff.role_change') {
    const fromRaw = (log.changes?.role?.from ?? log.metadata?.oldRole) as string | undefined
    const toRaw = (log.changes?.role?.to ?? log.metadata?.newRole) as string | undefined
    const fromRole = fromRaw ? getRoleDisplay(fromRaw).label : null
    const toRole = toRaw ? getRoleDisplay(toRaw).label : null
    return {
      prefix: targetName ? 'Changed ' : 'Changed role',
      suffix: targetName ? "'s role" : '',
      fromRole,
      toRole,
    }
  }
  if (action === 'auth.login') {
    return { prefix: 'Signed in', suffix: '' }
  }
  if (action === 'auth.login_failed' || action === 'auth.failed_login') {
    return { prefix: 'Failed sign-in attempt', suffix: '' }
  }
  if (action === 'patient.create') {
    return { prefix: targetName ? 'Registered patient ' : 'Registered patient', suffix: '' }
  }
  if (action === 'patient.update') {
    return { prefix: targetName ? 'Updated patient record for ' : 'Updated patient record', suffix: '' }
  }
  if (action === 'patient.view') {
    return { prefix: targetName ? 'Viewed patient record for ' : 'Viewed patient record', suffix: '' }
  }
  if (action === 'patient.delete') {
    return { prefix: targetName ? 'Deleted patient record for ' : 'Deleted patient record', suffix: '' }
  }

  let cleaned = formatRoleText(log.summary || getActionDisplay(log.action).label)
  if (targetName) {
    const escaped = targetName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    cleaned = cleaned.replace(new RegExp(`\\s*${escaped}\\s*$`, 'i'), ' ')
  }
  return { prefix: cleaned, suffix: '' }
}
