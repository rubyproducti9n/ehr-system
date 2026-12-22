export function getFriendlyErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  console.error('[AppError]', err)

  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : ''
  const lower = raw.toLowerCase()

  if (lower.includes('permission_denied') || lower.includes('permission-denied') || lower.includes('permission denied')) {
    return 'You do not have permission to perform this action.'
  }
  if (lower.includes('auth/invalid-credential') || lower.includes('auth/wrong-password') || lower.includes('auth/user-not-found')) {
    return 'Invalid email or password. Please check your credentials and try again.'
  }
  if (lower.includes('auth/email-already-in-use')) {
    return 'An account with this email address already exists.'
  }
  if (lower.includes('auth/too-many-requests')) {
    return 'Too many attempts. Please wait a few minutes before trying again.'
  }
  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return 'Unable to connect. Please check your internet connection and try again.'
  }

  return fallback
}
