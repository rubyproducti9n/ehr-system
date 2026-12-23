'use client'

import React from 'react'
import Link from 'next/link'
import { BrandSection, BrandEyebrow, BrandButton } from '@/components/brand'
import { Icon } from '@/components/brand/Icon'

interface HomeBottomSectionsProps {
  authLoading: boolean
  onGoToConsole: () => void
}

const UPDATES = [
  {
    tag: 'Clinical',
    title: 'A4 Digital Prescriptions',
    description:
      'Auto-injected hospital & doctor headers with real-time preview, dosage math, and clean print/PDF output.',
    href: '#workflow',
  },
  {
    tag: 'Pharmacy',
    title: 'Bulk Medication Import',
    description:
      'Upload .xlsx, .xls, or .csv formularies with column mapping, duplicate checks, and inline cell editing.',
    href: '#workflow',
  },
  {
    tag: 'Platform',
    title: 'Role-Based Multi-Hospital Control',
    description:
      'Dedicated Super Admin, Doctor, and Receptionist views with per-hospital data isolation.',
    href: '#security',
  },
]

const JOURNEY_STEPS = [
  {
    num: '01',
    title: 'Check-in',
    description: 'Register or find a patient record at reception in seconds.',
  },
  {
    num: '02',
    title: 'Vitals',
    description: 'Record temperature, blood pressure, pulse, and weight before consultation.',
  },
  {
    num: '03',
    title: 'Digital Rx',
    description: 'Write prescriptions with autocomplete and automatic dosage quantity math.',
  },
  {
    num: '04',
    title: 'Print / PDF',
    description: 'Generate clean A4 prescriptions with hospital and doctor headers injected.',
  },
]

export function HomeBottomSections({
  authLoading,
  onGoToConsole,
}: HomeBottomSectionsProps) {
  return (
    <>
      {/* 1. Product updates / Recently shipped */}
      <BrandSection surface="paper" className="border-t border-[var(--line)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-4 space-y-4">
            <BrandEyebrow>Product updates</BrandEyebrow>
            <h2
              style={{
                fontFamily: 'var(--font-fraunces), Georgia, serif',
                fontSize: 'clamp(2rem, 3.6vw, 3.25rem)',
                lineHeight: 1.08,
                fontWeight: 400,
                letterSpacing: '-0.02em',
                color: 'var(--ink)',
              }}
            >
              Recently shipped
            </h2>
          </div>

          <div className="lg:col-span-8 border-t" style={{ borderColor: 'var(--line)' }}>
            {UPDATES.map((item) => (
              <div
                key={item.title}
                className="py-7 border-b space-y-2.5"
                style={{ borderColor: 'var(--line)' }}
              >
                <p
                  className="brand-data uppercase text-xs font-medium"
                  style={{ color: 'var(--brass-text)', letterSpacing: '0.1em' }}
                >
                  {item.tag}
                </p>
                <h3
                  style={{
                    fontFamily: 'var(--font-fraunces), Georgia, serif',
                    fontSize: '1.5rem',
                    fontWeight: 400,
                    letterSpacing: '-0.02em',
                    color: 'var(--ink)',
                  }}
                >
                  {item.title}
                </h3>
                <p className="text-[0.95rem] leading-relaxed" style={{ color: 'var(--ink-2)', maxWidth: '60ch' }}>
                  {item.description}
                </p>
                <div className="pt-1">
                  <BrandButton variant="link" href={item.href} className="group">
                    {item.title === 'Bulk Medication Import' && (
                      <Icon name="cloud-queue" size={16} />
                    )}
                    Explore feature
                    <Icon
                      name="chevron-right"
                      size={14}
                      className="transition-transform duration-150 ease-out group-hover:translate-x-[3px]"
                    />
                  </BrandButton>
                </div>
              </div>
            ))}
          </div>
        </div>
      </BrandSection>

      {/* 2. Common Use Cases (THE ONE dark cypress section) */}
      <BrandSection surface="cypress" id="use-cases" className="scroll-mt-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div
              className="inline-flex items-center gap-3 uppercase"
              style={{
                fontFamily: 'var(--font-text)',
                fontSize: '0.75rem',
                letterSpacing: '0.12em',
                color: 'rgba(247, 244, 238, 0.72)',
                fontWeight: 600,
              }}
            >
              <span
                aria-hidden="true"
                className="inline-block h-px w-6 shrink-0"
                style={{ backgroundColor: 'var(--brass)' }}
              />
              <span>Common use cases</span>
            </div>

            <h2
              style={{
                fontFamily: 'var(--font-fraunces), Georgia, serif',
                fontSize: 'clamp(2rem, 3.6vw, 3.25rem)',
                lineHeight: 1.08,
                fontWeight: 400,
                letterSpacing: '-0.02em',
                color: 'var(--paper)',
              }}
            >
              One platform from single clinics to multi-branch hospitals
            </h2>

            <p
              className="text-[1rem] leading-relaxed"
              style={{ color: 'rgba(247, 244, 238, 0.8)', maxWidth: '52ch' }}
            >
              Whether you run a solo practice, a growing polyclinic, or a network of hospitals, My
              Aarogyam adapts to your team without extra complexity.
            </p>

            <div className="pt-2">
              <button
                type="button"
                onClick={onGoToConsole}
                disabled={authLoading}
                className="brand-focus inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium transition-colors duration-150 ease-out hover:bg-white/10"
                style={{
                  color: 'var(--paper)',
                  border: '1px solid var(--paper)',
                  borderRadius: 'var(--radius-control)',
                  backgroundColor: 'transparent',
                }}
              >
                Open console
              </button>
            </div>
          </div>

          {/* 4-step journey: horizontal on desktop, vertical timeline on mobile */}
          <div className="lg:col-span-7 lg:pt-8">
            <div className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-5">
              {/* Thin horizontal connecting line (desktop only) */}
              <div
                aria-hidden="true"
                className="hidden lg:block absolute top-[22px] left-6 right-6 h-px"
                style={{ backgroundColor: 'rgba(247, 244, 238, 0.25)' }}
              />
              {JOURNEY_STEPS.map((step) => (
                <div
                  key={step.num}
                  className="relative space-y-2.5 pl-6 lg:pl-0 border-l lg:border-l-0"
                  style={{ borderColor: 'rgba(247, 244, 238, 0.25)' }}
                >
                  <span
                    className="inline-block pr-2"
                    style={{
                      fontFamily: 'var(--font-fraunces), Georgia, serif',
                      fontSize: '2.5rem',
                      lineHeight: 1,
                      fontWeight: 400,
                      color: 'var(--brass)',
                      backgroundColor: 'var(--cypress)',
                    }}
                  >
                    {step.num}
                  </span>
                  <h3
                    style={{
                      fontFamily: 'var(--font-fraunces), Georgia, serif',
                      fontSize: '1.25rem',
                      fontWeight: 400,
                      color: 'var(--paper)',
                    }}
                  >
                    {step.title}
                  </h3>
                  <p className="text-[13.5px] leading-relaxed" style={{ color: 'rgba(247, 244, 238, 0.78)' }}>
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </BrandSection>

      {/* 3. Final CTA (centered on --paper) */}
      <BrandSection surface="paper">
        <div className="max-w-2xl mx-auto text-center space-y-5">
          <h2
            style={{
              fontFamily: 'var(--font-fraunces), Georgia, serif',
              fontSize: 'clamp(2rem, 3.6vw, 3.25rem)',
              lineHeight: 1.08,
              fontWeight: 400,
              letterSpacing: '-0.02em',
              color: 'var(--ink)',
            }}
          >
            Get started with My Aarogyam today
          </h2>
          <p className="mx-auto" style={{ color: 'var(--ink-2)', fontSize: '1.0625rem' }}>
            Streamline your clinic workflows in minutes.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-5 pt-2">
            <BrandButton variant="primary" onClick={onGoToConsole} disabled={authLoading}>
              Go to console
            </BrandButton>
            <BrandButton variant="link" href="#contact">
              Talk to us
            </BrandButton>
          </div>
        </div>
      </BrandSection>

      {/* 4. Footer (--paper-2, 4 columns) */}
      <footer
        style={{
          backgroundColor: 'var(--paper-2)',
          borderTop: '1px solid var(--line)',
          color: 'var(--ink-2)',
          fontFamily: 'var(--font-text)',
          fontSize: '14px',
        }}
        className="w-full py-14"
      >
        <div className="mx-auto w-full max-w-[1200px] px-6 lg:px-10 space-y-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
            {/* Col 1: Wordmark + 1-line description */}
            <div className="space-y-2.5">
              <div
                className="inline-flex items-center gap-2.5"
                style={{
                  fontFamily: 'var(--font-fraunces), Georgia, serif',
                  fontWeight: 500,
                  fontSize: '20px',
                  color: 'var(--ink)',
                  letterSpacing: '-0.02em',
                }}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 shrink-0"
                  style={{ backgroundColor: 'var(--brass)' }}
                />
                <span>My Aarogyam</span>
              </div>
              <p className="text-[14px] leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                Electronic health records for clinics and hospital groups.
              </p>
            </div>

            {/* Col 2: Product */}
            <div className="space-y-2.5">
              <p className="font-semibold text-[13px] uppercase tracking-wider" style={{ color: 'var(--ink)' }}>
                Product
              </p>
              <ul className="space-y-2">
                <li>
                  <a href="#features" className="brand-focus hover:text-[var(--ink)] transition-colors">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#workflow" className="brand-focus hover:text-[var(--ink)] transition-colors">
                    Workflow
                  </a>
                </li>
                <li>
                  <a href="#security" className="brand-focus hover:text-[var(--ink)] transition-colors">
                    Security
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 3: Company */}
            <div className="space-y-2.5">
              <p className="font-semibold text-[13px] uppercase tracking-wider" style={{ color: 'var(--ink)' }}>
                Company
              </p>
              <ul className="space-y-2">
                <li>
                  <a href="#contact" className="brand-focus hover:text-[var(--ink)] transition-colors">
                    Contact
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 4: Access */}
            <div className="space-y-2.5">
              <p className="font-semibold text-[13px] uppercase tracking-wider" style={{ color: 'var(--ink)' }}>
                Access
              </p>
              <ul className="space-y-2">
                <li>
                  <Link href="/login" className="brand-focus hover:text-[var(--ink)] transition-colors">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link href="/register-hospital" className="brand-focus hover:text-[var(--ink)] transition-colors">
                    Request access
                  </Link>
                </li>
                <li>
                  <a
                    href="mailto:my.aarogyam.in@gmail.com"
                    className="brand-focus hover:text-[var(--ink)] transition-colors"
                  >
                    my.aarogyam.in@gmail.com
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div
            className="pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px]"
            style={{ borderColor: 'var(--line)', color: 'var(--ink-3)' }}
          >
            <p>© {new Date().getFullYear()} My Aarogyam. All rights reserved.</p>
            <p>Patient data stays isolated per hospital.</p>
          </div>
        </div>
      </footer>
    </>
  )
}
