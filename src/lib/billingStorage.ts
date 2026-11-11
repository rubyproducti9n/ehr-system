const getKey = (type: 'dialog' | 'card', hospitalId: string) => {
  const today = new Date().toISOString().split('T')[0] // "2026-11-04"
  return `trial_${type}_dismissed_${hospitalId}_${today}`
}

export function hasAcknowledgedDialogToday(hospitalId: string): boolean {
  try {
    if (typeof window === 'undefined') return false
    return localStorage.getItem(getKey('dialog', hospitalId)) === 'true'
  } catch {
    return false
  }
}

export function setDialogAcknowledgedToday(hospitalId: string): void {
  try {
    if (typeof window === 'undefined') return
    localStorage.setItem(getKey('dialog', hospitalId), 'true')
  } catch {
    /* ignore */
  }
}

export function hasCardDismissedToday(hospitalId: string): boolean {
  try {
    if (typeof window === 'undefined') return false
    return localStorage.getItem(getKey('card', hospitalId)) === 'true'
  } catch {
    return false
  }
}

export function setCardDismissedToday(hospitalId: string): void {
  try {
    if (typeof window === 'undefined') return
    localStorage.setItem(getKey('card', hospitalId), 'true')
  } catch {
    /* ignore */
  }
}
