import React from 'react'
import Link from 'next/link'
import { Icon } from '@/components/brand/Icon'

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="brand-root min-h-screen w-full grid grid-cols-1 lg:grid-cols-12">
      {/* Form Side (7/12 on desktop, full width on mobile/tablet) */}
      <div
        className="lg:col-span-7 flex flex-col justify-between min-h-screen px-6 py-5 sm:px-10 lg:px-12"
        style={{ backgroundColor: 'var(--paper)', color: 'var(--ink)' }}
      >
        {/* Top-left wordmark */}
        <div>
          <Link
            href="/home"
            className="brand-focus inline-flex items-center gap-2.5"
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 500,
              fontSize: '20px',
              color: 'var(--ink)',
              letterSpacing: '-0.02em',
            }}
          >
            <Icon name="earthquake" size={20} style={{ color: 'var(--cypress)' }} />
            <span>My Aarogyam</span>
          </Link>
        </div>

        {/* Centered form container (wider so registration fits comfortably) */}
        <main className="w-full max-w-[640px] mx-auto my-auto py-4">
          {children}
        </main>

        {/* Bottom links */}
        <footer
          className="flex flex-wrap items-center justify-between gap-2 text-[13px]"
          style={{ color: 'var(--ink-3)', fontFamily: 'var(--font-text)' }}
        >
          <Link href="/home" className="brand-focus brand-text-link text-[13px]" style={{ color: 'var(--ink-3)' }}>
            Back to website
          </Link>
          <span>© {new Date().getFullYear()} My Aarogyam</span>
        </footer>
      </div>

      {/* Brand Side (5/12 on desktop, hidden below 1024px) */}
      <aside
        className="hidden lg:flex lg:col-span-5 relative overflow-hidden flex-col justify-center"
        style={{
          backgroundColor: 'var(--cypress)',
          color: 'var(--paper)',
          padding: '3rem 3.5rem 12rem 3.5rem',
        }}
      >
        <div className="relative z-10 w-full max-w-[440px] mx-auto space-y-5">
          {/* Eyebrow */}
          <div
            className="inline-flex items-center gap-3 uppercase"
            style={{
              fontFamily: 'var(--font-text)',
              fontSize: '0.75rem',
              letterSpacing: '0.12em',
              color: 'rgba(247, 244, 238, 0.7)',
              fontWeight: 600,
            }}
          >
            <span
              aria-hidden="true"
              className="inline-block h-px w-6 shrink-0"
              style={{ backgroundColor: 'var(--brass)' }}
            />
            <span>Hospital Platform</span>
          </div>

          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '2.5rem',
              lineHeight: 1.08,
              fontWeight: 400,
              letterSpacing: '-0.02em',
              color: 'var(--paper)',
              textWrap: 'balance',
            }}
          >
            Every record, in the right hands.
          </h2>

          <p
            style={{
              fontFamily: 'var(--font-text)',
              fontSize: '1.0625rem',
              lineHeight: 1.6,
              color: 'rgba(247, 244, 238, 0.8)',
              maxWidth: '46ch',
            }}
          >
            Sign in to manage patients, prescriptions and appointments for your hospital.
          </p>

          <p
            className="inline-flex items-center gap-2 pt-2 text-[13px]"
            style={{ color: 'rgba(247, 244, 238, 0.75)' }}
          >
            <Icon name="lock" size={20} style={{ color: 'var(--paper)' }} />
            <span>Your data stays isolated per hospital.</span>
          </p>
        </div>

        {/* Decorative A4 Prescription Mock anchored bottom-right, partly cropped */}
        <div
          aria-hidden="true"
          style={{
            backgroundColor: 'var(--surface)',
            border: '1px solid var(--line)',
            borderRadius: 'var(--radius-card)',
            boxShadow: 'var(--shadow-soft)',
            transform: 'rotate(-2deg) scale(0.75)',
            transformOrigin: 'bottom right',
            color: 'var(--ink)',
          }}
          className="absolute -bottom-8 -right-6 w-[380px] p-6 space-y-4 pointer-events-none select-none"
        >
          <div className="flex items-start justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--line)' }}>
            <div>
              <p style={{ fontFamily: 'var(--font-display)', fontSize: '15px', fontWeight: 500, color: 'var(--cypress)' }}>
                Sunrise Multispeciality Hospital
              </p>
              <p className="text-[10px]" style={{ color: 'var(--ink-3)' }}>
                09:00 AM – 02:00 PM · Closed Thursday
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[11px] font-semibold">Dr. Ananya Rao</p>
              <p className="brand-data text-[9px]" style={{ color: 'var(--ink-3)' }}>Reg. MMC-20481</p>
            </div>
          </div>
          <div className="space-y-2.5">
            <p style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', fontStyle: 'italic', color: 'var(--cypress)', lineHeight: 1 }}>
              Rx
            </p>
            <div className="space-y-2 brand-data text-[10.5px]" style={{ color: 'var(--ink)' }}>
              <div className="pb-1.5 border-b border-dashed" style={{ borderColor: 'var(--line)' }}>
                Tab. Metformin 500 mg, 1-0-1, 30 days
              </div>
              <div className="pb-1.5 border-b border-dashed" style={{ borderColor: 'var(--line)' }}>
                Tab. Pantoprazole 40 mg, 1-0-0, 14 days
              </div>
              <div>Tab. Vitamin D3 60000 IU, 1/week, 8 weeks</div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}
