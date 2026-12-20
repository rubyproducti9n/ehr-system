import React from 'react'
import {
  BrandSection,
  BrandEyebrow,
  BrandButton,
  BrandCard,
  BrandBadge,
  IconSlot,
} from '@/components/brand'

const COLORS = [
  { name: '--paper', hex: '#F7F4EE', role: 'Page background (warm ivory)' },
  { name: '--paper-2', hex: '#EFEAE0', role: 'Alternate section background' },
  { name: '--surface', hex: '#FFFFFF', role: 'Cards and inputs' },
  { name: '--ink', hex: '#10231F', role: 'Primary text' },
  { name: '--ink-2', hex: '#4A5A55', role: 'Secondary text' },
  { name: '--ink-3', hex: '#7B8884', role: 'Muted text & captions' },
  { name: '--cypress', hex: '#0F3D3A', role: 'Primary brand & dark band' },
  { name: '--cypress-hover', hex: '#0B2F2D', role: 'Primary hover' },
  { name: '--sage', hex: '#DCE8E1', role: 'Soft tint for badges' },
  { name: '--brass', hex: '#B58A3E', role: 'Accent markers & underlines' },
  { name: '--line', hex: '#D9D3C5', role: 'Hairline borders' },
  { name: '--success', hex: '#2F7D5B', role: 'Success state' },
  { name: '--danger', hex: '#B3402F', role: 'Danger state' },
]

export default function StyleguidePage() {
  return (
    <div className="brand-root min-h-screen">
      {/* Intro Hero */}
      <BrandSection surface="hero">
        <div className="space-y-6">
          <BrandEyebrow>Design System Foundation</BrandEyebrow>
          <h1>My Aarogyam Style Guide</h1>
          <p style={{ color: 'var(--ink-2)' }}>
            Editorial clinical tokens, fluid type scale, reusable layout primitives, and color
            swatches. No icons or emojis are rendered; placeholder slots reserve space for a
            consistent icon set.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <BrandButton variant="primary">Primary Action</BrandButton>
            <BrandButton variant="secondary">Secondary Action</BrandButton>
            <BrandButton variant="link" href="/home">
              View Public Home
              <IconSlot name="arrow-right" />
            </BrandButton>
          </div>
        </div>
      </BrandSection>

      {/* Colors */}
      <BrandSection surface="paper">
        <div className="space-y-8">
          <div className="space-y-3">
            <BrandEyebrow>Palette</BrandEyebrow>
            <h2>Color Tokens</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {COLORS.map((c) => (
              <BrandCard key={c.name} className="p-4 space-y-3">
                <div
                  className="h-16 w-full rounded-[6px]"
                  style={{
                    backgroundColor: `var(${c.name})`,
                    border: '1px solid var(--line)',
                  }}
                />
                <div>
                  <p className="brand-data text-xs font-medium" style={{ color: 'var(--ink)' }}>
                    {c.name}
                  </p>
                  <p className="brand-data text-xs" style={{ color: 'var(--ink-3)' }}>
                    {c.hex}
                  </p>
                  <p className="brand-small mt-1" style={{ color: 'var(--ink-2)' }}>
                    {c.role}
                  </p>
                </div>
              </BrandCard>
            ))}
          </div>
        </div>
      </BrandSection>

      {/* Typography */}
      <BrandSection surface="paper-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-3">
            <BrandEyebrow>Typography</BrandEyebrow>
            <h2>Fluid Type Scale</h2>
            <p className="brand-small" style={{ color: 'var(--ink-2)' }}>
              Fraunces (display), Instrument Sans (UI &amp; body), and IBM Plex Mono (data only).
            </p>
          </div>
          <div className="lg:col-span-7 space-y-6">
            <div className="border-b pb-4" style={{ borderColor: 'var(--line)' }}>
              <span className="brand-data text-xs" style={{ color: 'var(--ink-3)' }}>
                H1 — Fraunces — clamp(2.75rem, 5.5vw, 5rem)
              </span>
              <h1>Clinical clarity.</h1>
            </div>
            <div className="border-b pb-4" style={{ borderColor: 'var(--line)' }}>
              <span className="brand-data text-xs" style={{ color: 'var(--ink-3)' }}>
                H2 — Fraunces — clamp(2rem, 3.6vw, 3.25rem)
              </span>
              <h2>Calm, reliable workflows.</h2>
            </div>
            <div className="border-b pb-4" style={{ borderColor: 'var(--line)' }}>
              <span className="brand-data text-xs" style={{ color: 'var(--ink-3)' }}>
                H3 — Fraunces — 1.5rem
              </span>
              <h3>Digital Prescription Header</h3>
            </div>
            <div className="border-b pb-4" style={{ borderColor: 'var(--line)' }}>
              <span className="brand-data text-xs" style={{ color: 'var(--ink-3)' }}>
                Body — Instrument Sans — 1.0625rem / 1.65
              </span>
              <p style={{ color: 'var(--ink-2)' }}>
                Paragraphs are capped at 66 characters for comfortable clinical reading across
                desktop and tablet displays.
              </p>
            </div>
            <div>
              <span className="brand-data text-xs" style={{ color: 'var(--ink-3)' }}>
                Data — IBM Plex Mono — IDs, dosages, timestamps
              </span>
              <p className="brand-data text-sm mt-1" style={{ color: 'var(--ink)' }}>
                RX-2026-0412 · Paracetamol 500mg · 1-0-1-0 · 5 days
              </p>
            </div>
          </div>
        </div>
      </BrandSection>

      {/* Components */}
      <BrandSection surface="paper">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-6">
            <BrandEyebrow>Components</BrandEyebrow>
            <h2>Buttons &amp; Badges</h2>
            <div className="flex flex-wrap gap-3">
              <BrandButton variant="primary">Primary Button</BrandButton>
              <BrandButton variant="secondary">Secondary Button</BrandButton>
              <BrandButton variant="link">Text Link</BrandButton>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <BrandBadge variant="sage">Active</BrandBadge>
              <BrandBadge variant="brass">Pending Review</BrandBadge>
              <BrandBadge variant="success">Complete</BrandBadge>
              <BrandBadge variant="danger">Incomplete</BrandBadge>
              <BrandBadge variant="outline">Draft</BrandBadge>
            </div>
          </div>
          <div className="lg:col-span-7">
            <BrandCard className="space-y-4">
              <div className="flex items-center justify-between">
                <BrandEyebrow>Card Primitive</BrandEyebrow>
                <BrandBadge variant="sage">12px Radius</BrandBadge>
              </div>
              <h3>Soft elevation, hairline border</h3>
              <p className="brand-small" style={{ color: 'var(--ink-2)' }}>
                Cards use pure white surface against warm ivory paper with a single 1px border and
                subtle shadow—no glow effects.
              </p>
              <div className="pt-2">
                <span className="brand-data text-xs" style={{ color: 'var(--ink-3)' }}>
                  HOSP-94K2LM · 2026-12-20 10:36 IST
                </span>
              </div>
            </BrandCard>
          </div>
        </div>
      </BrandSection>
    </div>
  )
}
