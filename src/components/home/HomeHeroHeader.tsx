'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BrandButton, BrandEyebrow, BrandBadge } from '@/components/brand'
import { Icon } from '@/components/brand/Icon'
import { cn } from '@/lib/utils'

interface HomeHeroHeaderProps {
  authLoading: boolean
  isAuthenticated: boolean
  onGoToConsole: () => void
}

const NAV_LINKS = [
  { id: 'features', label: 'Features', href: '#features' },
  { id: 'workflow', label: 'Workflow', href: '#workflow' },
  { id: 'security', label: 'Security', href: '#security' },
  { id: 'contact', label: 'Contact', href: '#contact' },
]

export function HomeHeroHeader({
  authLoading,
  isAuthenticated,
  onGoToConsole,
}: HomeHeroHeaderProps) {
  const router = useRouter()
  const [announcementVisible, setAnnouncementVisible] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState<string>('')

  useEffect(() => {
    try {
      const dismissed = localStorage.getItem('ma_home_announcement_dismissed')
      if (!dismissed) setAnnouncementVisible(true)
    } catch {
      setAnnouncementVisible(true)
    }
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const ids = NAV_LINKS.map((l) => l.id)
    const observers: IntersectionObserver[] = []
    ids.forEach((id) => {
      const el = document.getElementById(id)
      if (!el) return
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) setActiveSection(id)
          })
        },
        { rootMargin: '-35% 0px -55% 0px', threshold: 0 }
      )
      obs.observe(el)
      observers.push(obs)
    })
    return () => observers.forEach((o) => o.disconnect())
  }, [])

  const dismissAnnouncement = () => {
    setAnnouncementVisible(false)
    try {
      localStorage.setItem('ma_home_announcement_dismissed', '1')
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <>
      <style jsx global>{`
        @keyframes maFadeRise {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .ma-rise {
          opacity: 0;
          animation: maFadeRise 500ms ease-out forwards;
        }
        .ma-delay-1 {
          animation-delay: 80ms;
        }
        .ma-delay-2 {
          animation-delay: 160ms;
        }
        .ma-delay-3 {
          animation-delay: 240ms;
        }
        @media (prefers-reduced-motion: reduce) {
          .ma-rise {
            opacity: 1 !important;
            animation: none !important;
            transform: none !important;
          }
        }
      `}</style>

      {/* Skip to content link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:text-sm focus:font-medium brand-focus"
        style={{
          backgroundColor: 'var(--cypress)',
          color: 'var(--paper)',
          borderRadius: 'var(--radius-control)',
        }}
      >
        Skip to main content
      </a>

      {/* ANNOUNCEMENT BAR */}
      {announcementVisible && (
        <div
          style={{
            backgroundColor: 'var(--sage)',
            color: 'var(--ink)',
            fontFamily: 'var(--font-text)',
          }}
          className="min-h-[36px] text-[13px] px-4 sm:px-6 lg:px-10 py-1.5 flex items-center justify-between gap-4 border-b border-[var(--line)]"
        >
          <div className="mx-auto w-full max-w-[1200px] flex items-center justify-between gap-4">
            <p className="text-left leading-snug inline-flex items-center gap-2 flex-wrap">
              <Icon name="flare" size={16} style={{ color: 'var(--brass)' }} />
              <span>
                New: Digital prescriptions and the medication catalog are live across all hospitals.{' '}
                <a
                  href="#features"
                  className="underline underline-offset-2 font-medium brand-focus hover:text-[var(--cypress)]"
                >
                  Read the update
                </a>
              </span>
            </p>
            <button
              type="button"
              onClick={dismissAnnouncement}
              className="brand-focus shrink-0 text-[12px] font-medium underline-offset-2 hover:underline text-[var(--ink-2)] hover:text-[var(--ink)]"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* HEADER */}
      <header
        style={{
          backgroundColor: scrolled ? 'rgba(247, 244, 238, 0.88)' : 'var(--paper)',
          borderBottom: '1px solid var(--line)',
          height: '68px',
        }}
        className={cn(
          'sticky top-0 z-40 transition-all duration-150 ease-out',
          scrolled && 'backdrop-blur-md'
        )}
      >
        <div className="mx-auto w-full max-w-[1200px] h-full px-6 lg:px-10 flex items-center justify-between gap-4">
          {/* Wordmark */}
          <Link
            href="/home"
            className="brand-focus inline-flex items-center gap-2.5 shrink-0"
            style={{
              fontFamily: 'var(--font-fraunces), Georgia, serif',
              fontWeight: 500,
              fontSize: '20px',
              color: 'var(--ink)',
              letterSpacing: '-0.02em',
            }}
          >
            <Icon name="earthquake" size={20} style={{ color: 'var(--cypress)' }} />
            <span>My Aarogyam</span>
          </Link>

          {/* Center Nav */}
          <nav className="hidden md:flex items-center gap-7">
            {NAV_LINKS.map((item) => {
              const isActive = activeSection === item.id
              return (
                <a
                  key={item.id}
                  href={item.href}
                  style={{
                    fontFamily: 'var(--font-text)',
                    fontSize: '15px',
                    color: isActive ? 'var(--ink)' : 'var(--ink-2)',
                  }}
                  className={cn(
                    'brand-focus brand-text-link hover:text-[var(--ink)]',
                    isActive && 'font-medium'
                  )}
                >
                  {item.label}
                </a>
              )
            })}
          </nav>

          {/* Right CTAs */}
          <div className="hidden sm:flex items-center gap-5 shrink-0">
            {authLoading ? (
              <span className="text-xs" style={{ color: 'var(--ink-3)' }}>
                Loading...
              </span>
            ) : isAuthenticated ? (
              <BrandButton variant="primary" onClick={onGoToConsole}>
                Go to Console
              </BrandButton>
            ) : (
              <>
                <BrandButton variant="link" href="/login" className="text-[15px]">
                  Sign in
                </BrandButton>
                <BrandButton variant="primary" href="/register-hospital">
                  Request access
                </BrandButton>
              </>
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="brand-focus md:hidden inline-flex items-center justify-center min-h-[48px] min-w-[48px] px-2 text-sm font-medium"
            style={{ color: 'var(--ink)' }}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileMenuOpen ? 'Close' : <Icon name="menu" size={24} />}
          </button>
        </div>

        {/* Mobile Full-Width Sheet Menu */}
        {mobileMenuOpen && (
          <div
            style={{
              backgroundColor: 'var(--paper)',
              borderBottom: '1px solid var(--line)',
            }}
            className="md:hidden w-full px-6 py-4 space-y-1 shadow-sm"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="brand-focus flex items-center min-h-[48px] text-[15px] border-b border-[var(--line)]"
                style={{ color: 'var(--ink)' }}
              >
                {item.label}
              </a>
            ))}
            <div className="pt-4 space-y-2">
              {isAuthenticated ? (
                <BrandButton
                  variant="primary"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    onGoToConsole()
                  }}
                  className="w-full min-h-[48px]"
                >
                  Go to Console
                </BrandButton>
              ) : (
                <>
                  <BrandButton
                    variant="secondary"
                    onClick={() => {
                      setMobileMenuOpen(false)
                      router.push('/login')
                    }}
                    className="w-full min-h-[48px]"
                  >
                    Sign in
                  </BrandButton>
                  <BrandButton
                    variant="primary"
                    onClick={() => {
                      setMobileMenuOpen(false)
                      router.push('/register-hospital')
                    }}
                    className="w-full min-h-[48px]"
                  >
                    Request access
                  </BrandButton>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* HERO (Light editorial, 7/5 split) */}
      <section
        style={{
          background:
            'radial-gradient(circle at 85% 90%, var(--paper-2) 0%, var(--paper) 60%)',
          color: 'var(--ink)',
          paddingTop: 'clamp(3.5rem, 7vw, 6.5rem)',
          paddingBottom: 'clamp(3.5rem, 7vw, 6.5rem)',
        }}
        className="w-full overflow-x-clip border-b border-[var(--line)] lg:min-h-[80vh] flex items-center"
      >
        <div className="mx-auto w-full max-w-[1200px] px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left Column (7/12) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="ma-rise">
              <BrandEyebrow>
                Electronic health records for clinics and hospital groups
              </BrandEyebrow>
            </div>

            <h1
              className="ma-rise ma-delay-1"
              style={{
                fontFamily: 'var(--font-fraunces), Georgia, serif',
                fontWeight: 400,
                fontSize: 'clamp(2.25rem, 5vw, 4.5rem)',
                lineHeight: 1.04,
                letterSpacing: '-0.02em',
                textWrap: 'balance',
                color: 'var(--ink)',
              }}
            >
              Every patient record, prescription and appointment. One{' '}
              <em style={{ color: 'var(--cypress)', fontStyle: 'italic' }}>calm</em> system.
            </h1>

            <p
              className="ma-rise ma-delay-2"
              style={{
                fontFamily: 'var(--font-text)',
                fontSize: '1.0625rem',
                lineHeight: 1.65,
                color: 'var(--ink-2)',
                maxWidth: '52ch',
              }}
            >
              Unified patient records, instant A4 digital prescriptions, smart scheduling and
              AI-assisted document extraction, built for modern clinics and multi-hospital teams.
            </p>

            <div className="ma-rise ma-delay-3 flex flex-wrap items-center gap-3 pt-1">
              <BrandButton variant="primary" onClick={onGoToConsole}>
                Get started in console
              </BrandButton>
              <BrandButton variant="secondary" href="#features">
                Explore features
              </BrandButton>
            </div>

            <div
              className="ma-rise ma-delay-3 pt-6 mt-2 border-t flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]"
              style={{ borderColor: 'var(--line)', color: 'var(--ink-2)' }}
            >
              <span className="inline-flex items-center gap-2">
                <Icon name="lock" size={20} style={{ color: 'var(--cypress)' }} />
                Strict per-hospital data isolation
              </span>
              <span aria-hidden="true" style={{ color: 'var(--line)' }}>
                |
              </span>
              <span className="inline-flex items-center gap-2">
                <Icon name="verified-user" size={20} style={{ color: 'var(--cypress)' }} />
                Role-based access
              </span>
              <span aria-hidden="true" style={{ color: 'var(--line)' }}>
                |
              </span>
              <span className="inline-flex items-center gap-2">
                <Icon name="print" size={20} style={{ color: 'var(--cypress)' }} />
                Print-ready A4 prescriptions
              </span>
            </div>
          </div>

          {/* Right Column (5/12): Realistic HTML/CSS Prescription Mock */}
          <div
            className="lg:col-span-5 relative py-4 lg:py-0 ma-rise ma-delay-2"
            aria-label="Illustrative example of a digital prescription"
          >
            {/* Smaller offset appointment list card behind */}
            <div
              style={{
                backgroundColor: 'var(--paper-2)',
                border: '1px solid var(--line)',
                borderRadius: 'var(--radius-card)',
                boxShadow: 'var(--shadow-soft)',
              }}
              className="hidden sm:block absolute -bottom-6 -right-3 w-[82%] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between border-b pb-1.5" style={{ borderColor: 'var(--line)' }}>
                <span className="text-[11px] font-medium" style={{ color: 'var(--ink-2)' }}>
                  Today&apos;s Queue
                </span>
                <span className="brand-data text-[10px]" style={{ color: 'var(--ink-3)' }}>
                  3 visits
                </span>
              </div>
              {[
                { time: '09:30', initials: 'A.K.', status: 'Checked in', variant: 'sage' as const },
                { time: '10:00', initials: 'M.S.', status: 'Scheduled', variant: 'outline' as const },
                { time: '10:15', initials: 'R.D.', status: 'Completed', variant: 'success' as const },
              ].map((row) => (
                <div key={row.time} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <span className="brand-data text-[11px]" style={{ color: 'var(--ink-3)' }}>
                      {row.time}
                    </span>
                    <span className="font-medium" style={{ color: 'var(--ink)' }}>
                      {row.initials}
                    </span>
                  </div>
                  <BrandBadge variant={row.variant} className="text-[10px] py-0.5 px-2">
                    {row.status}
                  </BrandBadge>
                </div>
              ))}
            </div>

            {/* Main A4 Digital Prescription Mock */}
            <div
              style={{
                backgroundColor: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 'var(--radius-card)',
                boxShadow: 'var(--shadow-soft)',
                color: 'var(--ink)',
              }}
              className="relative z-10 p-5 sm:p-6 space-y-4"
            >
              {/* Header */}
              <div
                className="flex items-start justify-between gap-3 pb-3 border-b"
                style={{ borderColor: 'var(--line)' }}
              >
                <div>
                  <p
                    style={{
                      fontFamily: 'var(--font-fraunces), Georgia, serif',
                      fontSize: '15px',
                      fontWeight: 500,
                      color: 'var(--cypress)',
                    }}
                  >
                    Sunrise Multispeciality Hospital
                  </p>
                  <p className="text-[10px]" style={{ color: 'var(--ink-3)' }}>
                    09:00 AM – 02:00 PM · Closed Thursday
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] font-semibold">Dr. Ananya Rao</p>
                  <p className="brand-data text-[9px]" style={{ color: 'var(--ink-3)' }}>
                    Reg. MMC-20481
                  </p>
                </div>
              </div>

              {/* Patient row */}
              <div
                className="flex items-center justify-between text-[11px] pb-2 border-b"
                style={{ borderColor: 'var(--line)', color: 'var(--ink-2)' }}
              >
                <span>
                  <strong style={{ color: 'var(--ink)' }}>R. Verma</strong> · 42 / M
                </span>
                <span className="brand-data text-[10px]" style={{ color: 'var(--ink-3)' }}>
                  BP 122/78 · 98.4°F
                </span>
              </div>

              {/* Rx mark + 3 medication lines */}
              <div className="space-y-2.5">
                <p
                  style={{
                    fontFamily: 'var(--font-fraunces), Georgia, serif',
                    fontSize: '1.35rem',
                    fontStyle: 'italic',
                    color: 'var(--cypress)',
                    lineHeight: 1,
                  }}
                >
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

              {/* Signature line */}
              <div className="pt-4 flex items-end justify-between text-[10px]">
                <span style={{ color: 'var(--ink-3)' }}>Digitally generated</span>
                <div className="text-right">
                  <div className="w-24 border-b mb-1 ml-auto" style={{ borderColor: 'var(--ink)' }} />
                  <span className="font-medium" style={{ color: 'var(--ink)' }}>
                    Dr. Ananya Rao
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
