'use client'

import React, { useEffect, useState } from 'react'
import { SphereLoader } from './SphereLoader'

interface PageLoaderProps {
  visible?: boolean
  inline?: boolean
  onExited?: () => void
}

export function PageLoader({ visible = true, inline = false, onExited }: PageLoaderProps) {
  const [phase, setPhase] = useState<'entering' | 'active' | 'exiting' | 'gone'>(
    visible ? 'entering' : 'gone'
  )
  const [slow, setSlow] = useState(false)

  // Inline compact variant (40px) for tables/patient lists
  if (inline) {
    return (
      <div className="w-full py-8 flex flex-col items-center justify-center gap-2.5">
        <SphereLoader size={40} />
        <p
          style={{
            fontFamily: 'var(--font-text)',
            fontSize: '12px',
            color: 'var(--ink-3)',
          }}
        >
          Loading
        </p>
      </div>
    )
  }

  useEffect(() => {
    if (!visible) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    // Trigger smooth fade-in on next frame
    const rafIn = requestAnimationFrame(() => {
      setPhase('active')
    })

    const shownAt = Date.now()
    const slowTimer = window.setTimeout(() => setSlow(true), 12000)

    const finish = () => {
      const elapsed = Date.now() - shownAt
      const remaining = Math.max(0, 900 - elapsed)
      window.setTimeout(() => {
        setPhase('exiting')
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.setTimeout(() => {
          setPhase('gone')
          onExited?.()
        }, reduced ? 150 : 450)
      }, remaining)
    }

    const timeoutFallback = window.setTimeout(finish, 2000)
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        window.clearTimeout(timeoutFallback)
        finish()
      })
    }

    return () => {
      cancelAnimationFrame(rafIn)
      document.body.style.overflow = prevOverflow
      window.clearTimeout(slowTimer)
      window.clearTimeout(timeoutFallback)
    }
  }, [visible, onExited])

  if (phase === 'gone') return null

  const isShown = phase === 'active'

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-4 px-6 text-center"
      style={{
        backgroundColor: 'var(--paper)',
        opacity: isShown ? 1 : 0,
        transition: phase === 'exiting' ? 'opacity 450ms ease-out' : 'opacity 350ms ease-out',
      }}
    >
      <div
        style={{
          transform: phase === 'exiting' ? 'scale(1.04)' : 'scale(1)',
          transition: 'transform 450ms ease-out',
        }}
      >
        <SphereLoader size={140} />
      </div>

      <p
        style={{
          fontFamily: 'var(--font-text)',
          fontSize: '13px',
          color: 'var(--ink-3)',
        }}
      >
        Loading
      </p>

      {slow && (
        <div className="space-y-2 pt-2">
          <p className="text-[13px]" style={{ color: 'var(--ink-2)' }}>
            This is taking longer than usual. Please check your connection.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="brand-focus brand-text-link text-[13px]"
          >
            Reload
          </button>
        </div>
      )}
    </div>
  )
}
