import { adminDb } from '@/lib/firebase-admin'
import { isDeveloper } from '@/lib/devAccess'
import {
  addCycle,
  computeNextDueDateOnRenew,
  computeStage,
  diffDays,
  getTodayInTimeZone,
  type NoticeKind,
  type RestrictionMode,
  type SubscriptionCycle,
  type SubscriptionStage,
} from '@/lib/subscriptionRules'

export interface SubscriptionRecord {
  hospital_id: string
  cycle: SubscriptionCycle
  amount: number
  currency: string
  tax_included: boolean
  next_due_date: string
  manual_warning_enabled: boolean
  manual_warning_note: string
  restriction_mode: RestrictionMode
  grace_days: number
  trial_enabled?: boolean
  trial_end_date?: string | null
  trial_used?: boolean
  trial_converted_at?: string | null
  suspended?: boolean
  suspended_reason?: string | null
  suspended_at?: string | null
  suspended_by?: string | null
  archived_at?: string | null
  archived_reason?: string | null
  created_at: string
  updated_at: string
}

export interface SubscriptionPayment {
  id: string
  hospital_id: string
  payment_date: string
  amount: number
  currency: string
  cycle: SubscriptionCycle
  period_start: string
  period_end: string
  previous_due_date: string
  reference: string | null
  recorded_by: string
  recorded_by_name: string
  voided: boolean
  void_reason: string | null
  created_at: string
}

export interface SubscriptionNotice {
  id: string
  hospital_id: string
  kind: NoticeKind
  title: string
  message: string
  severity: 'warning' | 'critical'
  created_by: string | null
  created_at: string
  resolved_at: string | null
}

export interface SubscriptionState {
  hospital_id: string
  stage: SubscriptionStage
  days_to_go: number
  amount_due: number
  currency: string
  tax_included: boolean
  cycle: SubscriptionCycle
  next_due_date: string
  manual_warning_enabled: boolean
  manual_warning_note: string
  restriction_mode: RestrictionMode
  grace_days: number
  trial_enabled: boolean
  trial_end_date: string | null
  trial_used: boolean
  trial_converted_at: string | null
  suspended: boolean
  suspended_reason: string | null
  suspended_at: string | null
  suspended_by: string | null
  archived_at: string | null
  archived_reason: string | null
  updated_at: string
  notices: SubscriptionNotice[]
  payments: SubscriptionPayment[]
}

function sanitizePlainText(input: string, maxLen = 500): string {
  return input.replace(/[<>]/g, '').trim().slice(0, maxLen)
}

async function ensureSubscriptionRow(hospitalId: string): Promise<SubscriptionRecord> {
  const ref = adminDb.ref(`subscriptions/${hospitalId}`)
  const snap = await ref.once('value')
  if (snap.exists()) {
    return snap.val() as SubscriptionRecord
  }
  const today = getTodayInTimeZone()
  const now = new Date().toISOString()
  const defaultRow: SubscriptionRecord = {
    hospital_id: hospitalId,
    cycle: '1_month',
    amount: 0,
    currency: 'INR',
    tax_included: true,
    next_due_date: addCycle(today, '1_month'),
    manual_warning_enabled: false,
    manual_warning_note: '',
    restriction_mode: 'read_only',
    grace_days: 3,
    created_at: now,
    updated_at: now,
  }
  await ref.set(defaultRow)
  return defaultRow
}

async function createNoticeAndBell(
  hospitalId: string,
  kind: NoticeKind,
  title: string,
  message: string,
  severity: 'warning' | 'critical',
  createdBy: string | null
): Promise<void> {
  const noticesRef = adminDb.ref(`subscription_notices/${hospitalId}`)
  const snap = await noticesRef.once('value')
  let alreadyOpen = false
  if (snap.exists()) {
    snap.forEach((child) => {
      const val = child.val() as SubscriptionNotice
      if (val && val.kind === kind && !val.resolved_at) {
        alreadyOpen = true
      }
    })
  }
  if (alreadyOpen) return

  const now = new Date().toISOString()
  const newNoticeRef = noticesRef.push()
  const notice: SubscriptionNotice = {
    id: newNoticeRef.key!,
    hospital_id: hospitalId,
    kind,
    title,
    message,
    severity,
    created_by: createdBy,
    created_at: now,
    resolved_at: null,
  }
  await newNoticeRef.set(notice)

  // Create high-priority in-app bell notification for Admin users of this hospital
  const notifRef = adminDb.ref(`notifications/${hospitalId}`).push()
  await notifRef.set({
    id: notifRef.key!,
    hospital_id: hospitalId,
    notice_id: notice.id,
    kind,
    title,
    message,
    severity,
    priority: 'high',
    target_role: 'super_admin',
    read: false,
    resolved_at: null,
    created_at: now,
  })
}

async function resolveNoticesByKinds(hospitalId: string, kinds: NoticeKind[]): Promise<void> {
  const now = new Date().toISOString()
  const noticesRef = adminDb.ref(`subscription_notices/${hospitalId}`)
  const snap = await noticesRef.once('value')
  if (snap.exists()) {
    const updates: Record<string, any> = {}
    snap.forEach((child) => {
      const val = child.val() as SubscriptionNotice
      if (val && kinds.includes(val.kind) && !val.resolved_at) {
        updates[`${child.key}/resolved_at`] = now
      }
    })
    if (Object.keys(updates).length > 0) {
      await noticesRef.update(updates)
    }
  }

  const notifRef = adminDb.ref(`notifications/${hospitalId}`)
  const notifSnap = await notifRef.once('value')
  if (notifSnap.exists()) {
    const updates: Record<string, any> = {}
    notifSnap.forEach((child) => {
      const val = child.val()
      if (val && kinds.includes(val.kind) && !val.resolved_at) {
        updates[`${child.key}/resolved_at`] = now
      }
    })
    if (Object.keys(updates).length > 0) {
      await notifRef.update(updates)
    }
  }
}

export async function getSubscriptionState(hospitalId: string): Promise<SubscriptionState> {
  const sub = await ensureSubscriptionRow(hospitalId)
  const today = getTodayInTimeZone()
  const activeDate = sub.trial_enabled && sub.trial_end_date ? sub.trial_end_date : sub.next_due_date
  const days_to_go = diffDays(today, activeDate)
  const stage = computeStage(days_to_go, sub.grace_days ?? 3)

  // Pause automatic billing notices while suspended or archived
  if (!sub.suspended && !sub.archived_at) {
    if (stage === 'upcoming') {
      await createNoticeAndBell(
        hospitalId,
        'auto_upcoming',
        sub.trial_enabled ? 'Trial ending soon' : 'Subscription payment due soon',
        `Your ${sub.trial_enabled ? 'trial' : 'subscription payment'} ends in ${days_to_go} day${days_to_go === 1 ? '' : 's'} (${activeDate}).`,
        'warning',
        null
      )
    } else if (stage === 'overdue' || stage === 'due') {
      const overdueDays = Math.abs(days_to_go)
      await createNoticeAndBell(
        hospitalId,
        'auto_overdue',
        sub.trial_enabled ? 'Trial expired' : 'Subscription payment overdue',
        overdueDays === 0
          ? `Your ${sub.trial_enabled ? 'trial' : 'subscription payment'} is due today (${activeDate}).`
          : `Your ${sub.trial_enabled ? 'trial' : 'subscription payment'} is overdue by ${overdueDays} day${overdueDays === 1 ? '' : 's'}.`,
        'warning',
        null
      )
    } else if (stage === 'restricted') {
      const overdueDays = Math.abs(days_to_go)
      await createNoticeAndBell(
        hospitalId,
        'auto_restricted',
        'Hospital access restricted',
        `Your subscription is overdue by ${overdueDays} days. Please contact support to restore full access.`,
        'critical',
        null
      )
    }
  }

  const [noticesSnap, paymentsSnap] = await Promise.all([
    adminDb.ref(`subscription_notices/${hospitalId}`).once('value'),
    adminDb.ref(`subscription_payments/${hospitalId}`).once('value'),
  ])

  const notices: SubscriptionNotice[] = []
  if (noticesSnap.exists()) {
    noticesSnap.forEach((c) => {
      notices.push({ id: c.key!, ...c.val() })
    })
    notices.sort((a, b) => b.created_at.localeCompare(a.created_at))
  }

  const payments: SubscriptionPayment[] = []
  if (paymentsSnap.exists()) {
    paymentsSnap.forEach((c) => {
      payments.push({ id: c.key!, ...c.val() })
    })
    payments.sort((a, b) => b.created_at.localeCompare(a.created_at))
  }

  return {
    hospital_id: hospitalId,
    stage,
    days_to_go,
    amount_due: sub.amount,
    currency: sub.currency || 'INR',
    tax_included: Boolean(sub.tax_included),
    cycle: sub.cycle,
    next_due_date: sub.next_due_date,
    manual_warning_enabled: Boolean(sub.manual_warning_enabled),
    manual_warning_note: sub.manual_warning_note || '',
    restriction_mode: sub.restriction_mode || 'read_only',
    grace_days: sub.grace_days ?? 3,
    trial_enabled: Boolean(sub.trial_enabled),
    trial_end_date: sub.trial_end_date || null,
    trial_used: Boolean(sub.trial_used),
    trial_converted_at: sub.trial_converted_at || null,
    suspended: Boolean(sub.suspended),
    suspended_reason: sub.suspended_reason || null,
    suspended_at: sub.suspended_at || null,
    suspended_by: sub.suspended_by || null,
    archived_at: sub.archived_at || null,
    archived_reason: sub.archived_reason || null,
    updated_at: sub.updated_at,
    notices,
    payments,
  }
}

export async function writeSubscriptionActivityLog(
  hospitalId: string,
  caller: { uid: string; email: string; displayName?: string; role: string },
  action: string,
  summary: string,
  changes?: Record<string, { from: any; to: any }>
): Promise<void> {
  await adminDb.ref(`hospitals/${hospitalId}/activityLog`).push({
    timestamp: new Date().toISOString(),
    action,
    performedBy: {
      uid: caller.uid,
      email: caller.email,
      displayName: caller.displayName || caller.email,
      role: caller.role,
    },
    entity: { type: 'subscription', id: hospitalId, label: 'Subscription' },
    summary,
    category: 'system',
    severity: action === 'subscription.void' || action === 'subscription.warning' ? 'warning' : 'info',
    status: 'success',
    actor_id: caller.uid,
    actor_name: caller.displayName || caller.email,
    actor_email: caller.email,
    actor_role: caller.role,
    target_type: 'subscription',
    target_id: hospitalId,
    target_name: 'Subscription',
    changes: changes ?? null,
  })
}

export async function renewSubscription(
  hospitalId: string,
  caller: { uid: string; email: string; displayName?: string; role: string },
  reference?: string | null
): Promise<{ next_due_date: string; payment: SubscriptionPayment }> {
  const sub = await ensureSubscriptionRow(hospitalId)
  const today = getTodayInTimeZone()
  const nowMs = Date.now()
  const cleanRef = reference ? sanitizePlainText(reference, 120) : null

  const paymentsRef = adminDb.ref(`subscription_payments/${hospitalId}`)
  const paymentsSnap = await paymentsRef.once('value')
  if (paymentsSnap.exists()) {
    let duplicateError: string | null = null
    paymentsSnap.forEach((c) => {
      const p = c.val() as SubscriptionPayment
      if (!p || p.voided) return
      if (nowMs - new Date(p.created_at).getTime() < 60_000) {
        duplicateError = 'A renewal was already recorded within the last 60 seconds.'
      }
      if (cleanRef && p.reference && p.reference.toLowerCase() === cleanRef.toLowerCase()) {
        duplicateError = 'A payment with this reference already exists.'
      }
    })
    if (duplicateError) {
      throw new Error(duplicateError)
    }
  }

  const previousDueDate = sub.next_due_date
  const newDueDate = computeNextDueDateOnRenew(previousDueDate, today, sub.cycle)
  const now = new Date().toISOString()

  const newPayRef = paymentsRef.push()
  const payment: SubscriptionPayment = {
    id: newPayRef.key!,
    hospital_id: hospitalId,
    payment_date: today,
    amount: sub.amount,
    currency: sub.currency || 'INR',
    cycle: sub.cycle,
    period_start: previousDueDate < today ? today : previousDueDate,
    period_end: newDueDate,
    previous_due_date: previousDueDate,
    reference: cleanRef,
    recorded_by: caller.uid,
    recorded_by_name: caller.displayName || caller.email,
    voided: false,
    void_reason: null,
    created_at: now,
  }

  await Promise.all([
    newPayRef.set(payment),
    adminDb.ref(`subscriptions/${hospitalId}`).update({
      next_due_date: newDueDate,
      updated_at: now,
    }),
    resolveNoticesByKinds(hospitalId, ['auto_upcoming', 'auto_overdue', 'auto_restricted']),
    writeSubscriptionActivityLog(
      hospitalId,
      caller,
      'subscription.renew',
      `Renewed subscription (${sub.currency} ${sub.amount})`,
      { next_due_date: { from: previousDueDate, to: newDueDate } }
    ),
  ])

  return { next_due_date: newDueDate, payment }
}

export async function voidLastPayment(
  hospitalId: string,
  caller: { uid: string; email: string; displayName?: string; role: string },
  reason: string
): Promise<{ restored_due_date: string }> {
  const cleanReason = sanitizePlainText(reason, 300)
  if (!cleanReason) {
    throw new Error('A reason is required to void the last payment.')
  }

  const paymentsRef = adminDb.ref(`subscription_payments/${hospitalId}`)
  const snap = await paymentsRef.once('value')
  if (!snap.exists()) {
    throw new Error('No payments found to void.')
  }

  const list: SubscriptionPayment[] = []
  snap.forEach((c) => {
    const val = c.val() as SubscriptionPayment
    if (val && !val.voided) list.push({ ...val, id: c.key! })
  })
  list.sort((a, b) => b.created_at.localeCompare(a.created_at))

  const latest = list[0]
  if (!latest) {
    throw new Error('No active payment found to void.')
  }

  const now = new Date().toISOString()
  const sub = await ensureSubscriptionRow(hospitalId)

  await Promise.all([
    paymentsRef.child(latest.id).update({
      voided: true,
      void_reason: cleanReason,
    }),
    adminDb.ref(`subscriptions/${hospitalId}`).update({
      next_due_date: latest.previous_due_date,
      updated_at: now,
    }),
    writeSubscriptionActivityLog(
      hospitalId,
      caller,
      'subscription.void',
      `Voided last subscription payment: ${cleanReason}`,
      { next_due_date: { from: sub.next_due_date, to: latest.previous_due_date } }
    ),
  ])

  return { restored_due_date: latest.previous_due_date }
}

export async function updateSubscriptionSettings(
  hospitalId: string,
  caller: { uid: string; email: string; displayName?: string; role: string },
  updates: {
    cycle?: SubscriptionCycle
    amount?: number
    currency?: string
    tax_included?: boolean
    next_due_date?: string
    date_change_reason?: string
    restriction_mode?: RestrictionMode
    grace_days?: number
    manual_warning_enabled?: boolean
    manual_warning_note?: string
    trial_enabled?: boolean
    trial_end_date?: string | null
    suspended?: boolean
    suspended_reason?: string
  }
): Promise<SubscriptionRecord> {
  const sub = await ensureSubscriptionRow(hospitalId)
  const now = new Date().toISOString()
  const patch: Partial<SubscriptionRecord> = { updated_at: now }
  const changes: Record<string, { from: any; to: any }> = {}

  if (updates.cycle && updates.cycle !== sub.cycle) {
    patch.cycle = updates.cycle
    changes.cycle = { from: sub.cycle, to: updates.cycle }
  }
  if (typeof updates.amount === 'number' && updates.amount >= 0 && updates.amount !== sub.amount) {
    patch.amount = updates.amount
    changes.amount = { from: sub.amount, to: updates.amount }
  }
  if (updates.currency && updates.currency !== sub.currency) {
    patch.currency = updates.currency
    changes.currency = { from: sub.currency, to: updates.currency }
  }
  if (typeof updates.tax_included === 'boolean' && updates.tax_included !== sub.tax_included) {
    patch.tax_included = updates.tax_included
    changes.tax_included = { from: sub.tax_included, to: updates.tax_included }
  }
  if (updates.restriction_mode && updates.restriction_mode !== sub.restriction_mode) {
    patch.restriction_mode = updates.restriction_mode
    changes.restriction_mode = { from: sub.restriction_mode, to: updates.restriction_mode }
  }
  if (typeof updates.grace_days === 'number' && updates.grace_days >= 0 && updates.grace_days !== sub.grace_days) {
    patch.grace_days = updates.grace_days
    changes.grace_days = { from: sub.grace_days, to: updates.grace_days }
  }
  if (typeof updates.trial_enabled === 'boolean' && updates.trial_enabled !== Boolean(sub.trial_enabled)) {
    if (updates.trial_enabled && sub.trial_used) {
      throw new Error('Trial has already been used for this hospital.')
    }
    patch.trial_enabled = updates.trial_enabled
    if (!updates.trial_enabled) {
      patch.trial_used = true
    }
    changes.trial_enabled = { from: Boolean(sub.trial_enabled), to: updates.trial_enabled }
  }
  if (updates.trial_end_date !== undefined && updates.trial_end_date !== sub.trial_end_date) {
    patch.trial_end_date = updates.trial_end_date
    changes.trial_end_date = { from: sub.trial_end_date ?? null, to: updates.trial_end_date }
  }
  if (typeof updates.suspended === 'boolean' && updates.suspended !== Boolean(sub.suspended)) {
    if (updates.suspended) {
      const reason = sanitizePlainText(updates.suspended_reason || '', 300)
      if (!reason) throw new Error('A reason is required to suspend a hospital.')
      patch.suspended = true
      patch.suspended_reason = reason
      patch.suspended_at = now
      patch.suspended_by = caller.uid
    } else {
      patch.suspended = false
      patch.suspended_reason = null
      patch.suspended_at = null
      patch.suspended_by = null
    }
    changes.suspended = { from: Boolean(sub.suspended), to: updates.suspended }
  }

  if (updates.next_due_date && updates.next_due_date !== sub.next_due_date) {
    const today = getTodayInTimeZone()
    if (diffDays(today, updates.next_due_date) < -365) {
      throw new Error('Due date cannot be set more than 1 year in the past.')
    }
    const reason = sanitizePlainText(updates.date_change_reason || '', 300)
    if (!reason) {
      throw new Error('A reason is required for manual due date changes.')
    }
    patch.next_due_date = updates.next_due_date
    changes.next_due_date = { from: sub.next_due_date, to: updates.next_due_date }
  }

  if (typeof updates.manual_warning_enabled === 'boolean') {
    patch.manual_warning_enabled = updates.manual_warning_enabled
    if (updates.manual_warning_enabled !== sub.manual_warning_enabled) {
      changes.manual_warning_enabled = {
        from: sub.manual_warning_enabled,
        to: updates.manual_warning_enabled,
      }
    }
  }
  if (typeof updates.manual_warning_note === 'string') {
    const cleanNote = sanitizePlainText(updates.manual_warning_note, 500)
    patch.manual_warning_note = cleanNote
    if (cleanNote !== sub.manual_warning_note) {
      changes.manual_warning_note = { from: sub.manual_warning_note, to: cleanNote }
    }
  }

  await adminDb.ref(`subscriptions/${hospitalId}`).update(patch)

  const finalWarningEnabled =
    typeof patch.manual_warning_enabled === 'boolean'
      ? patch.manual_warning_enabled
      : sub.manual_warning_enabled
  const finalWarningNote =
    typeof patch.manual_warning_note === 'string'
      ? patch.manual_warning_note
      : sub.manual_warning_note

  if (finalWarningEnabled && finalWarningNote) {
    await createNoticeAndBell(
      hospitalId,
      'manual',
      'Billing notice',
      finalWarningNote,
      'warning',
      caller.uid
    )
  } else if (updates.manual_warning_enabled === false) {
    await resolveNoticesByKinds(hospitalId, ['manual'])
  }

  if (Object.keys(changes).length > 0) {
    const action = changes.next_due_date
      ? 'subscription.date_change'
      : changes.manual_warning_enabled || changes.manual_warning_note
      ? 'subscription.warning'
      : 'subscription.update'
    await writeSubscriptionActivityLog(
      hospitalId,
      caller,
      action,
      `Updated subscription settings`,
      changes
    )
  }

  return { ...sub, ...patch } as SubscriptionRecord
}

export async function checkSubscriptionRestriction(
  hospitalId: string,
  callerEmail?: string | null,
  callerRole?: string | null,
  isWrite = true
): Promise<{ allowed: true } | { allowed: false; status: number; message: string }> {
  if (!hospitalId) return { allowed: true }
  if (isDeveloper(callerEmail, callerRole)) return { allowed: true }

  const state = await getSubscriptionState(hospitalId)
  if (state.stage !== 'restricted') return { allowed: true }

  if (state.restriction_mode === 'read_only' && !isWrite) {
    return { allowed: true }
  }

  return {
    allowed: false,
    status: 402,
    message:
      'Your hospital subscription is currently restricted due to an overdue payment. Please contact your administrator or support.',
  }
}

export async function convertTrialToPaid(
  hospitalId: string,
  caller: { uid: string; email: string; displayName?: string; role: string },
  reference?: string | null
): Promise<{ next_due_date: string; payment: SubscriptionPayment }> {
  const sub = await ensureSubscriptionRow(hospitalId)
  if (!sub.trial_enabled) {
    throw new Error('Trial is not currently active for this hospital.')
  }
  if (!sub.amount || sub.amount <= 0) {
    throw new Error('Please set a valid plan amount (> 0) before converting.')
  }

  const today = getTodayInTimeZone()
  const newDueDate = addCycle(today, sub.cycle)
  const now = new Date().toISOString()
  const cleanRef = reference ? sanitizePlainText(reference, 120) : null

  const newPayRef = adminDb.ref(`subscription_payments/${hospitalId}`).push()
  const payment: SubscriptionPayment = {
    id: newPayRef.key!,
    hospital_id: hospitalId,
    payment_date: today,
    amount: sub.amount,
    currency: sub.currency || 'INR',
    cycle: sub.cycle,
    period_start: today,
    period_end: newDueDate,
    previous_due_date: sub.next_due_date,
    reference: cleanRef,
    recorded_by: caller.uid,
    recorded_by_name: caller.displayName || caller.email,
    voided: false,
    void_reason: null,
    created_at: now,
  }

  await Promise.all([
    newPayRef.set(payment),
    adminDb.ref(`subscriptions/${hospitalId}`).update({
      next_due_date: newDueDate,
      trial_enabled: false,
      trial_used: true,
      trial_converted_at: now,
      updated_at: now,
    }),
    resolveNoticesByKinds(hospitalId, ['auto_upcoming', 'auto_overdue', 'auto_restricted']),
    writeSubscriptionActivityLog(
      hospitalId,
      caller,
      'subscription.convert_trial',
      `Converted trial to paid (${sub.currency} ${sub.amount})`,
      { next_due_date: { from: sub.next_due_date, to: newDueDate }, trial_enabled: { from: true, to: false } }
    ),
  ])

  return { next_due_date: newDueDate, payment }
}

export async function archiveHospital(
  hospitalId: string,
  caller: { uid: string; email: string; displayName?: string; role: string },
  reason: string
): Promise<void> {
  const cleanReason = sanitizePlainText(reason, 300)
  if (!cleanReason) throw new Error('A reason is required to archive a hospital.')

  const sub = await ensureSubscriptionRow(hospitalId)
  const [patientsSnap, staffSnap] = await Promise.all([
    adminDb.ref(`hospitals/${hospitalId}/patients`).once('value'),
    adminDb.ref(`hospitals/${hospitalId}/staff`).once('value'),
  ])
  const hasUsersOrPatients = patientsSnap.exists() || staffSnap.exists()
  if (!sub.suspended && hasUsersOrPatients) {
    throw new Error('Suspend this hospital first')
  }

  const now = new Date().toISOString()
  await Promise.all([
    adminDb.ref(`subscriptions/${hospitalId}`).update({
      archived_at: now,
      archived_reason: cleanReason,
      updated_at: now,
    }),
    writeSubscriptionActivityLog(
      hospitalId,
      caller,
      'subscription.archive',
      `Archived hospital: ${cleanReason}`,
      { archived_at: { from: null, to: now } }
    ),
  ])
}

export async function restoreHospital(
  hospitalId: string,
  caller: { uid: string; email: string; displayName?: string; role: string }
): Promise<void> {
  const now = new Date().toISOString()
  await Promise.all([
    adminDb.ref(`subscriptions/${hospitalId}`).update({
      archived_at: null,
      archived_reason: null,
      updated_at: now,
    }),
    writeSubscriptionActivityLog(
      hospitalId,
      caller,
      'subscription.restore',
      'Restored archived hospital',
      { archived_at: { from: 'archived', to: null } }
    ),
  ])
}
