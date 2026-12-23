export type SubscriptionCycle = '1_month' | '6_months' | '1_year'
export type SubscriptionStage = 'active' | 'upcoming' | 'due' | 'overdue' | 'restricted'
export type RestrictionMode = 'read_only' | 'full_block'
export type NoticeKind = 'auto_upcoming' | 'auto_overdue' | 'auto_restricted' | 'manual'

export function getTodayInTimeZone(timeZone = 'Asia/Kolkata'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const m = parts.find((p) => p.type === 'month')?.value ?? '01'
  const d = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${y}-${m}-${d}`
}

function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.split('-').map(Number)
  return { year: y, month: m, day: d }
}

function daysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate()
}

function formatDateParts(year: number, month1Based: number, day: number): string {
  const mm = String(month1Based).padStart(2, '0')
  const dd = String(day).padStart(2, '0')
  return `${year}-${mm}-${dd}`
}

/**
 * Adds a billing cycle to a YYYY-MM-DD date while clamping to month-end
 * (e.g. Jan 31 + 1 month -> Feb 28/29; Feb 29 + 1 year -> Feb 28).
 */
export function addCycle(dateStr: string, cycle: SubscriptionCycle): string {
  const { year, month, day } = parseDateParts(dateStr)
  const monthsToAdd = cycle === '1_month' ? 1 : cycle === '6_months' ? 6 : 12
  const totalMonths = year * 12 + (month - 1) + monthsToAdd
  const targetYear = Math.floor(totalMonths / 12)
  const targetMonth = (totalMonths % 12) + 1
  const maxDay = daysInMonth(targetYear, targetMonth)
  return formatDateParts(targetYear, targetMonth, Math.min(day, maxDay))
}

/**
 * Returns (toDateStr - fromDateStr) in whole calendar days.
 */
export function diffDays(fromDateStr: string, toDateStr: string): number {
  const a = parseDateParts(fromDateStr)
  const b = parseDateParts(toDateStr)
  const utcA = Date.UTC(a.year, a.month - 1, a.day)
  const utcB = Date.UTC(b.year, b.month - 1, b.day)
  return Math.round((utcB - utcA) / (24 * 60 * 60 * 1000))
}

/**
 * Anchors next_due_date to previousDueDate so recurring billing dates never drift.
 * Exception: if the account is overdue by more than one full cycle
 * (i.e. addCycle(previousDueDate, cycle) < paymentDate), anchor to paymentDate
 * instead so the new due date is never already in the past.
 */
export function computeNextDueDateOnRenew(
  previousDueDate: string,
  paymentDate: string,
  cycle: SubscriptionCycle
): string {
  const anchored = addCycle(previousDueDate, cycle)
  if (anchored < paymentDate) {
    return addCycle(paymentDate, cycle)
  }
  return anchored
}

export function computeStage(daysToGo: number, graceDays = 3): SubscriptionStage {
  if (daysToGo > 7) return 'active'
  if (daysToGo > 0) return 'upcoming'
  if (daysToGo === 0) return 'due'
  if (daysToGo >= -graceDays) return 'overdue'
  return 'restricted'
}
