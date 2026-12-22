'use client'

import { useEffect } from 'react'

function resolveErrorPage(error: Error & { digest?: string; status?: number }): string {
  const msg = error?.message?.toLowerCase() || ''
  const status = error?.status

  if (status === 401 || msg.includes('401') || msg.includes('unauthorized')) {
    return '/errors/401.html'
  }
  if (status === 403 || msg.includes('403') || msg.includes('forbidden')) {
    return '/errors/403.html'
  }
  if (status === 404 || msg.includes('404') || msg.includes('not found')) {
    return '/errors/404.html'
  }
  if (status === 504 || msg.includes('504') || msg.includes('timeout') || msg.includes('timed out')) {
    return '/errors/504.html'
  }
  return '/errors/500.html'
}

export default function ErrorPage({
  error,
}: {
  error: Error & { digest?: string; status?: number }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[AppError]', error)
    if (process.env.NODE_ENV === 'production') {
      const target = resolveErrorPage(error)
      window.location.replace(target)
    }
  }, [error])

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#F7F4EE',
        color: '#10231F',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        fontFamily: 'var(--font-dm-sans), sans-serif',
        textAlign: 'center',
      }}
    >
      <h1
        style={{
          fontFamily: 'var(--font-fraunces), Georgia, serif',
          fontSize: '2rem',
          fontWeight: 400,
          marginBottom: '12px',
        }}
      >
        Something went wrong.
      </h1>
      <p style={{ color: '#4A5A55', marginBottom: '24px', maxWidth: '44ch' }}>
        An unexpected error occurred. Please return to the home page or try again.
      </p>
      <a
        href="/"
        style={{
          backgroundColor: '#0F3D3A',
          color: '#F7F4EE',
          padding: '12px 22px',
          borderRadius: '6px',
          textDecoration: 'none',
          fontWeight: 600,
          fontSize: '15px',
        }}
      >
        Return to home
      </a>
    </div>
  )
}
