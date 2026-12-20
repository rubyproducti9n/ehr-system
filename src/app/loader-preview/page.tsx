'use client'

import React from 'react'
import { SphereLoader } from '@/components/brand/SphereLoader'

export default function LoaderPreviewPage() {
  return (
    <div
      className="brand-root min-h-screen w-full flex flex-col items-center justify-center gap-12 px-6 py-16 text-center"
      style={{ backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
    >
      {/* Full-size 140px Sphere Loader (no branding text) */}
      <div className="flex flex-col items-center gap-4">
        <SphereLoader size={140} />
        <p
          style={{
            fontFamily: 'var(--font-text)',
            fontSize: '13px',
            color: 'var(--ink-3)',
          }}
        >
          Loading (140px preview — runs infinitely)
        </p>
      </div>

      {/* Inline 40px preview */}
      <div
        className="pt-8 border-t flex flex-col items-center gap-2.5"
        style={{ borderColor: 'var(--line)' }}
      >
        <SphereLoader size={40} />
        <p
          style={{
            fontFamily: 'var(--font-text)',
            fontSize: '12px',
            color: 'var(--ink-3)',
          }}
        >
          Inline variant (40px)
        </p>
      </div>
    </div>
  )
}
