'use client'

import React, { useEffect, useRef, useState } from 'react'
import { BrandSection, BrandEyebrow, BrandButton, BrandCard } from '@/components/brand'
import { Icon } from '@/components/brand/Icon'

const WORKFLOW_STEPS = [
  { num: '01', title: 'Check-in', desc: 'Register or pull up a patient record at reception in seconds.' },
  { num: '02', title: 'Vitals', desc: 'Log temperature, blood pressure, pulse, and weight before the visit.' },
  { num: '03', title: 'Consultation', desc: 'Review history, encounters, labs, and record diagnosis notes.' },
  { num: '04', title: 'Digital prescription', desc: 'Add medicines with autocomplete and automatic dosage quantity math.' },
  { num: '05', title: 'Print or PDF', desc: 'Output a clean A4 prescription with hospital and doctor headers injected.' },
]

const ACCESS_MATRIX = [
  {
    role: 'Super Admin',
    profile: 'Own hospital only',
    medications: 'Own hospital only',
    prescriptions: 'Own hospital only',
    console: 'No',
  },
  {
    role: 'Doctor',
    profile: 'No',
    medications: 'No',
    prescriptions: 'Own hospital only',
    console: 'No',
  },
  {
    role: 'Receptionist',
    profile: 'No',
    medications: 'No',
    prescriptions: 'No',
    console: 'No',
  },
]

const INITIAL_FORM = {
  name: '',
  workEmail: '',
  hospitalName: '',
  message: '',
}

export function HomeWorkflowSecurityContact() {
  const [activeStep, setActiveStep] = useState(0)
  const stepRefs = useRef<Array<HTMLDivElement | null>>([])

  // Contact form state (exact backend contract keys)
  const [formData, setFormData] = useState(INITIAL_FORM)
  const [errors, setErrors] = useState<Partial<Record<keyof typeof INITIAL_FORM, string>>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    const observers: IntersectionObserver[] = []
    stepRefs.current.forEach((el, idx) => {
      if (!el) return
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) setActiveStep(idx)
          })
        },
        { rootMargin: '-30% 0px -50% 0px', threshold: 0.1 }
      )
      obs.observe(el)
      observers.push(obs)
    })
    return () => observers.forEach((o) => o.disconnect())
  }, [])

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return

    const nextErrors: Partial<Record<keyof typeof INITIAL_FORM, string>> = {}
    if (!formData.name.trim()) {
      nextErrors.name = 'Please enter your name.'
    }
    if (!formData.workEmail.trim() || !/^[^@]+@[^@]+\.[^@]+$/.test(formData.workEmail.trim())) {
      nextErrors.workEmail = 'Please enter a valid work email.'
    } else if (formData.workEmail.trim().toLowerCase().endsWith('@gmail.com')) {
      nextErrors.workEmail = 'Please use your work email.'
    }
    if (!formData.hospitalName.trim()) {
      nextErrors.hospitalName = 'Please enter your hospital or clinic name.'
    }
    if (!formData.message.trim()) {
      nextErrors.message = 'Please enter a short message.'
    } else if (formData.message.trim().length > 2000) {
      nextErrors.message = 'Message must be 2,000 characters or fewer.'
    }

    // Only surface the "> 2 characters" error if it's the only issue stopping the form
    if (Object.keys(nextErrors).length === 0) {
      if (formData.name.trim().length <= 2) {
        nextErrors.name = 'Please enter your name (more than 2 characters).'
      } else if (formData.hospitalName.trim().length <= 2) {
        nextErrors.hospitalName = 'Please enter your hospital or clinic name (more than 2 characters).'
      }
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const SCRIPT_URL =
      process.env.NEXT_PUBLIC_CONTACT_SCRIPT_URL ||
      'https://script.google.com/macros/s/AKfycbz_6prk9iw5ZznYxd8M-wNcPe35RhehMxALgVjHIQ77jacw5GVcw7_2d7m-2GtvRXRerg/exec'

    // Client-side cooldown: 60s between contact submissions
    try {
      const last = Number(localStorage.getItem('ma_contact_last_sent') || '0')
      if (Date.now() - last < 60_000) {
        setSubmitError('Please wait a minute before sending another message.')
        return
      }
    } catch {
      // Ignore storage errors
    }
    if (!SCRIPT_URL) {
      console.error('NEXT_PUBLIC_CONTACT_SCRIPT_URL is not configured.')
      setSubmitError('Something went wrong. Please try again.')
      return
    }

    setSubmitting(true)
    setSubmitError(null)

    try {
      const payload = {
        name: formData.name.trim(),
        workEmail: formData.workEmail.trim(),
        hospitalName: formData.hospitalName.trim(),
        message: formData.message.trim(),
      }

      await fetch(SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      setSubmitted(true)
      setFormData(INITIAL_FORM)
      try {
        localStorage.setItem('ma_contact_last_sent', String(Date.now()))
      } catch {
        // Ignore storage errors
      }
    } catch (err) {
      console.error(err)
      setSubmitError('Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      {/* WORKFLOW (--paper) */}
      <BrandSection id="workflow" surface="paper" className="scroll-mt-20 border-t border-[var(--line)]">
        <div className="space-y-14">
          <div className="space-y-4 max-w-2xl">
            <BrandEyebrow>Workflow</BrandEyebrow>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2rem, 3.6vw, 3.25rem)',
                lineHeight: 1.08,
                fontWeight: 400,
                letterSpacing: '-0.02em',
                color: 'var(--ink)',
              }}
            >
              From check-in to printed prescription.
            </h2>
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-5 gap-8 md:gap-5">
            {/* Thin connecting line (desktop) */}
            <div
              aria-hidden="true"
              className="hidden md:block absolute top-[22px] left-4 right-4 h-px"
              style={{ backgroundColor: 'var(--line)' }}
            />
            {WORKFLOW_STEPS.map((step, idx) => {
              const isActive = idx === activeStep
              return (
                <div
                  key={step.num}
                  ref={(el) => {
                    stepRefs.current[idx] = el
                  }}
                  onMouseEnter={() => setActiveStep(idx)}
                  className="relative space-y-2.5 pl-6 md:pl-0 border-l md:border-l-0 transition-colors duration-150 ease-out"
                  style={{ borderColor: isActive ? 'var(--brass)' : 'var(--line)' }}
                >
                  <span
                    className="inline-block pr-2 transition-colors duration-150 ease-out"
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: '2.25rem',
                      lineHeight: 1,
                      fontWeight: 400,
                      color: isActive ? 'var(--cypress)' : 'var(--brass)',
                      backgroundColor: 'var(--paper)',
                    }}
                  >
                    {step.num}
                  </span>
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: '1.2rem',
                      fontWeight: 400,
                      color: 'var(--ink)',
                    }}
                  >
                    {step.title}
                  </h3>
                  <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-2)' }}>
                    {step.desc}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </BrandSection>

      {/* SECURITY (--paper-2) */}
      <BrandSection id="security" surface="paper-2" className="scroll-mt-20 border-t border-[var(--line)]">
        {/* TODO: Insert verified compliance, data residency, backup, and hosting details here */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-6">
            <BrandEyebrow>Security</BrandEyebrow>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2rem, 3.6vw, 3.25rem)',
                lineHeight: 1.08,
                fontWeight: 400,
                letterSpacing: '-0.02em',
                color: 'var(--ink)',
              }}
            >
              Each hospital&apos;s data stays its own.
            </h2>

            <div className="space-y-4 text-[0.95rem] leading-relaxed" style={{ color: 'var(--ink-2)' }}>
              <p className="flex items-start gap-2">
                <Icon name="lock" size={20} style={{ color: 'var(--cypress)' }} className="mt-0.5" />
                <span>
                  <strong style={{ color: 'var(--ink)' }}>Tenant isolation:</strong> Hospital records,
                  medications, profiles, and prescriptions are separated by hospital ID and guarded by
                  database rules.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <Icon name="verified-user" size={20} style={{ color: 'var(--cypress)' }} className="mt-0.5" />
                <span>
                  <strong style={{ color: 'var(--ink)' }}>Role-based access:</strong> Distinct
                  permissions separate Super Admin, Doctor, and Receptionist accounts on
                  both the interface and data layer.
                </span>
              </p>
              <p>
                <strong style={{ color: 'var(--ink)' }}>Controlled access:</strong> Server routes
                verify Firebase ID tokens before creating accounts, registering hospitals, or serving
                read-only medication lists.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <BrandCard className="p-0 overflow-hidden">
              <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--line)' }}>
                <h3
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.25rem',
                    fontWeight: 400,
                    color: 'var(--ink)',
                  }}
                >
                  Who can see what
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr
                      className="border-b text-xs uppercase tracking-wider"
                      style={{ borderColor: 'var(--line)', color: 'var(--ink-3)' }}
                    >
                      <th className="py-3 px-4 font-semibold">Role</th>
                      <th className="py-3 px-4 font-semibold">Hospital Profile</th>
                      <th className="py-3 px-4 font-semibold">Medications</th>
                      <th className="py-3 px-4 font-semibold">Prescriptions</th>
                      <th className="py-3 px-4 font-semibold">Console</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ACCESS_MATRIX.map((row) => (
                      <tr
                        key={row.role}
                        className="border-b last:border-b-0"
                        style={{ borderColor: 'var(--line)' }}
                      >
                        <td className="py-3.5 px-4 font-medium" style={{ color: 'var(--ink)' }}>
                          {row.role}
                        </td>
                        <td className="py-3.5 px-4 text-xs" style={{ color: 'var(--ink-2)' }}>
                          {row.profile}
                        </td>
                        <td className="py-3.5 px-4 text-xs" style={{ color: 'var(--ink-2)' }}>
                          {row.medications}
                        </td>
                        <td className="py-3.5 px-4 text-xs" style={{ color: 'var(--ink-2)' }}>
                          {row.prescriptions}
                        </td>
                        <td className="py-3.5 px-4 text-xs" style={{ color: 'var(--ink-2)' }}>
                          {row.console}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </BrandCard>
          </div>
        </div>
      </BrandSection>

      {/* CONTACT (--paper, 2-column form) */}
      <BrandSection id="contact" surface="paper" className="scroll-mt-20 border-t border-[var(--line)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <BrandEyebrow>Contact</BrandEyebrow>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2rem, 3.6vw, 3.25rem)',
                lineHeight: 1.08,
                fontWeight: 400,
                letterSpacing: '-0.02em',
                color: 'var(--ink)',
              }}
            >
              Talk with our team.
            </h2>
            <p className="text-[1rem] leading-relaxed" style={{ color: 'var(--ink-2)', maxWidth: '48ch' }}>
              Questions about onboarding your clinic or managing multiple hospitals? Leave a note
              and we will follow up.
            </p>
          </div>

          <div className="lg:col-span-7">
            <BrandCard>
              {submitted ? (
                <div className="py-6 space-y-3">
                  <h3 className="flex items-center gap-2" style={{ fontFamily: 'var(--font-display)', color: 'var(--cypress)' }}>
                    <Icon name="check-circle" size={20} style={{ color: 'var(--success)' }} />
                    Message received
                  </h3>
                  <p className="text-sm" style={{ color: 'var(--ink-2)' }}>
                    Thank you! Your message has been sent.
                  </p>
                  <BrandButton
                    variant="secondary"
                    onClick={() => {
                      setSubmitted(false)
                      setSubmitError(null)
                    }}
                  >
                    Send another message
                  </BrandButton>
                </div>
              ) : (
                <form id="contactForm" onSubmit={handleContactSubmit} noValidate className="space-y-4">
                  {submitError && (
                    <div
                      className="p-3 text-sm rounded-[6px]"
                      style={{
                        backgroundColor: '#F8E9E6',
                        color: 'var(--danger)',
                        border: '1px solid var(--danger)',
                      }}
                    >
                      {submitError}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="name"
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: 'var(--ink)' }}
                    >
                      Name
                    </label>
                    <input
                      id="name"
                      name="name"
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      style={{
                        height: '48px',
                        borderRadius: 'var(--radius-control)',
                        border: `1px solid ${errors.name ? 'var(--danger)' : 'var(--line)'}`,
                        backgroundColor: 'var(--surface)',
                        color: 'var(--ink)',
                      }}
                      className="brand-focus w-full px-3.5 text-sm"
                    />
                    {errors.name && (
                      <p className="text-xs mt-1" style={{ color: 'var(--danger)' }}>
                        {errors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="workEmail"
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: 'var(--ink)' }}
                    >
                      Work email
                    </label>
                    <input
                      id="workEmail"
                      name="workEmail"
                      type="email"
                      required
                      value={formData.workEmail}
                      onChange={(e) => setFormData({ ...formData, workEmail: e.target.value })}
                      style={{
                        height: '48px',
                        borderRadius: 'var(--radius-control)',
                        border: `1px solid ${errors.workEmail ? 'var(--danger)' : 'var(--line)'}`,
                        backgroundColor: 'var(--surface)',
                        color: 'var(--ink)',
                      }}
                      className="brand-focus w-full px-3.5 text-sm"
                    />
                    {errors.workEmail && (
                      <p className="text-xs mt-1" style={{ color: 'var(--danger)' }}>
                        {errors.workEmail}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="hospitalName"
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: 'var(--ink)' }}
                    >
                      Hospital or clinic name
                    </label>
                    <input
                      id="hospitalName"
                      name="hospitalName"
                      type="text"
                      required
                      value={formData.hospitalName}
                      onChange={(e) => setFormData({ ...formData, hospitalName: e.target.value })}
                      style={{
                        height: '48px',
                        borderRadius: 'var(--radius-control)',
                        border: `1px solid ${errors.hospitalName ? 'var(--danger)' : 'var(--line)'}`,
                        backgroundColor: 'var(--surface)',
                        color: 'var(--ink)',
                      }}
                      className="brand-focus w-full px-3.5 text-sm"
                    />
                    {errors.hospitalName && (
                      <p className="text-xs mt-1" style={{ color: 'var(--danger)' }}>
                        {errors.hospitalName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="message"
                      className="block text-sm font-medium mb-1.5"
                      style={{ color: 'var(--ink)' }}
                    >
                      Message
                    </label>
                    <textarea
                      id="message"
                      name="message"
                      rows={5}
                      maxLength={2000}
                      required
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      style={{
                        borderRadius: 'var(--radius-control)',
                        border: `1px solid ${errors.message ? 'var(--danger)' : 'var(--line)'}`,
                        backgroundColor: 'var(--surface)',
                        color: 'var(--ink)',
                      }}
                      className="brand-focus w-full p-3.5 text-sm"
                    />
                    <div className="flex items-center justify-between mt-1">
                      {errors.message ? (
                        <p className="text-xs" style={{ color: 'var(--danger)' }}>
                          {errors.message}
                        </p>
                      ) : (
                        <span />
                      )}
                      <span className="brand-data text-[11px]" style={{ color: 'var(--ink-3)' }}>
                        {formData.message.length}/2000
                      </span>
                    </div>
                  </div>

                  <div className="pt-1">
                    <BrandButton
                      id="submitBtn"
                      type="submit"
                      variant="primary"
                      disabled={submitting}
                      className="min-h-[48px]"
                    >
                      {submitting ? 'Sending...' : 'Send message'}
                    </BrandButton>
                  </div>
                </form>
              )}
            </BrandCard>
          </div>
        </div>
      </BrandSection>
    </>
  )
}
