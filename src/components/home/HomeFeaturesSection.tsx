'use client'

import React from 'react'
import { BrandSection, BrandEyebrow, BrandBadge } from '@/components/brand'

interface FeatureRowItem {
  num: string
  title: string
  description: string
  href: string
  beta?: boolean
}

const RUN_THE_CLINIC: FeatureRowItem[] = [
  {
    num: '01',
    title: 'Patient Records & History',
    description:
      'Keep demographics, allergies, vitals, lab results, encounters, and documents together in one chronological chart.',
    href: '#workflow',
  },
  {
    num: '02',
    title: 'Digital A4 Prescriptions',
    description:
      'Write prescriptions with auto-filled hospital headers, dosage math, live preview, and clean print-ready PDF output.',
    href: '#workflow',
  },
  {
    num: '03',
    title: 'Medication Catalog & Autocomplete',
    description:
      'Import Excel or CSV formularies, edit prices inline, and surface instant read-only suggestions for doctors.',
    href: '#workflow',
  },
]

const SCALE_ACROSS_BRANCHES: FeatureRowItem[] = [
  {
    num: '04',
    title: 'Multi-Hospital Console',
    description:
      'Manage hospital accounts, admin limits, pending requests, and strict per-tenant isolation from a single console.',
    href: '#security',
  },
  {
    num: '05',
    title: 'Appointments & Scheduling',
    description:
      'Track daily queues, provider availability, and follow-up visits cleanly across reception and consultation desks.',
    href: '#workflow',
  },
  {
    num: '06',
    title: 'AI Document Extraction',
    description:
      'Extract structured fields from scanned clinical documents using local OCR with optional Gemini assistance.',
    href: '#workflow',
    beta: true,
  },
]

function FeatureGroup({
  heading,
  items,
}: {
  heading: string
  items: FeatureRowItem[]
}) {
  return (
    <div className="space-y-3">
      <h3
        className="uppercase"
        style={{
          fontFamily: 'var(--font-text)',
          fontSize: '0.75rem',
          fontWeight: 600,
          letterSpacing: '0.12em',
          color: 'var(--ink-3)',
        }}
      >
        {heading}
      </h3>
      <div className="border-t" style={{ borderColor: 'var(--line)' }}>
        {items.map((item) => (
          <a
            key={item.num}
            href={item.href}
            className="group brand-focus block border-b transition-colors duration-150 ease-out hover:bg-[var(--paper)] px-2 sm:px-4 -mx-2 sm:-mx-4"
            style={{ borderColor: 'var(--line)' }}
          >
            <div className="py-6 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-baseline">
              {/* Numeral */}
              <div className="md:col-span-1">
                <span
                  className="transition-colors duration-150 ease-out text-[var(--brass)] group-hover:text-[var(--cypress)]"
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '2.5rem',
                    lineHeight: 1,
                    fontWeight: 400,
                  }}
                >
                  {item.num}
                </span>
              </div>

              {/* Title */}
              <div className="md:col-span-4 flex flex-wrap items-center gap-2.5">
                <span
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.5rem',
                    lineHeight: 1.2,
                    fontWeight: 400,
                    color: 'var(--ink)',
                    letterSpacing: '-0.02em',
                  }}
                >
                  {item.title}
                </span>
                {item.beta && (
                  <BrandBadge
                    variant="sage"
                    className="text-[12px] py-0.5 px-2"
                    style={{ backgroundColor: 'var(--sage)', color: 'var(--ink)' }}
                  >
                    Beta
                  </BrandBadge>
                )}
              </div>

              {/* Description */}
              <div className="md:col-span-5">
                <p
                  className="text-[0.95rem] leading-relaxed"
                  style={{ color: 'var(--ink-2)', maxWidth: '54ch' }}
                >
                  {item.description}
                </p>
              </div>

              {/* Learn more link */}
              <div className="md:col-span-2 md:text-right pt-1 md:pt-0">
                <span className="brand-text-link text-sm">Learn more</span>
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  )
}

export function HomeFeaturesSection() {
  return (
    <BrandSection
      id="features"
      surface="paper-2"
      className="scroll-mt-20 border-t"
      style={{
        backgroundColor: 'var(--paper-2)',
        color: 'var(--ink)',
        borderColor: 'var(--line)',
        paddingTop: 'clamp(4.5rem, 9vw, 8rem)',
        paddingBottom: 'clamp(4.5rem, 9vw, 8rem)',
      }}
    >
      <div className="space-y-14">
        {/* 5/7 Section Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end">
          <div className="lg:col-span-5 space-y-4">
            <BrandEyebrow>What it does</BrandEyebrow>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2rem, 3.6vw, 3.25rem)',
                lineHeight: 1.08,
                fontWeight: 400,
                letterSpacing: '-0.02em',
                color: 'var(--ink)',
                textWrap: 'balance',
              }}
            >
              Built around how clinical teams actually work.
            </h2>
          </div>
          <div className="lg:col-span-7 lg:pl-8">
            <p
              style={{
                color: 'var(--ink-2)',
                fontSize: '1.0625rem',
                lineHeight: 1.65,
                maxWidth: '60ch',
              }}
            >
              Every module is designed to reduce repetitive typing at the consultation desk while
              giving hospital administrators clear, isolated control across every branch.
            </p>
          </div>
        </div>

        {/* One editorial feature list grouped under two sub-headings */}
        <div className="space-y-12">
          <FeatureGroup heading="Run the clinic" items={RUN_THE_CLINIC} />
          <FeatureGroup heading="Scale across branches" items={SCALE_ACROSS_BRANCHES} />
        </div>
      </div>
    </BrandSection>
  )
}
