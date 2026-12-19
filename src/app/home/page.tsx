'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { onAuthStateChange } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import {
  Activity,
  Menu,
  X,
  Loader2,
  ShieldCheck,
  Users,
  FileText,
  Pill,
  Building2,
  Calendar,
  Sparkles,
  ArrowRight,
  FileSpreadsheet,
  Printer,
  Globe,
  Smartphone,
  Cloud,
  Lock,
  CheckCircle2,
  Clock,
  Download,
  ClipboardList,
} from 'lucide-react'
import { cn } from '@/lib/utils'

const WORKFLOW_TABS = [
  {
    id: 'patient',
    label: 'Register a patient',
    title: 'Fast Patient Registration',
    description: 'Capture demographics, contact details, allergies, and medical history in seconds—or register inline while writing a prescription.',
    preview: (
      <div className="space-y-3 text-xs">
        <div className="flex items-center justify-between border-b border-slate-700 pb-2">
          <span className="font-semibold text-white">New Patient Record</span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-400/20 text-sky-300">Active</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-slate-800/80 rounded-md p-2.5">
            <p className="text-slate-400 text-[10px]">Name</p>
            <p className="text-white font-medium mt-0.5">Aarav Deshmukh</p>
          </div>
          <div className="bg-slate-800/80 rounded-md p-2.5">
            <p className="text-slate-400 text-[10px]">Age / Gender</p>
            <p className="text-white font-medium mt-0.5">34 yrs / Male</p>
          </div>
          <div className="bg-slate-800/80 rounded-md p-2.5 col-span-2">
            <p className="text-slate-400 text-[10px]">Allergies</p>
            <p className="text-white font-medium mt-0.5">None reported</p>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'rx',
    label: 'Write a digital prescription',
    title: 'Auto-Filled Digital Rx',
    description: 'Pick a patient, type medicines with instant autocomplete, calculate total quantities from dosage × days, and print clean A4 PDFs.',
    preview: (
      <div className="space-y-3 text-xs">
        <div className="flex items-center justify-between border-b border-slate-700 pb-2">
          <span className="font-semibold text-white">Rx Preview</span>
          <span className="text-[10px] text-slate-400">A4 Print Ready</span>
        </div>
        <div className="space-y-2">
          <div className="bg-slate-800/80 rounded-md p-2.5 flex justify-between items-center">
            <div>
              <p className="text-white font-medium">1. Paracetamol 500mg</p>
              <p className="text-slate-400 text-[10px]">1-0-1-0 • After food</p>
            </div>
            <span className="text-slate-300 font-mono">5 days (10 Tab)</span>
          </div>
          <div className="bg-slate-800/80 rounded-md p-2.5 flex justify-between items-center">
            <div>
              <p className="text-white font-medium">2. Pantoprazole 40mg</p>
              <p className="text-slate-400 text-[10px]">1-0-0-0 • Before food</p>
            </div>
            <span className="text-slate-300 font-mono">5 days (5 Cap)</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'meds',
    label: 'Import medication catalog',
    title: '3-Step Excel & CSV Import',
    description: 'Upload your hospital formulary, map columns visually, review validation summaries, and edit prices or strengths inline.',
    preview: (
      <div className="space-y-3 text-xs">
        <div className="flex items-center justify-between border-b border-slate-700 pb-2">
          <span className="font-semibold text-white">formulary.xlsx</span>
          <span className="text-[10px] text-emerald-400">Validated</span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-[10px]">
          <div className="bg-slate-800/80 p-2 rounded-md">
            <p className="text-slate-400">Valid rows</p>
            <p className="text-white text-sm font-bold mt-0.5">420</p>
          </div>
          <div className="bg-slate-800/80 p-2 rounded-md">
            <p className="text-slate-400">Duplicates</p>
            <p className="text-amber-400 text-sm font-bold mt-0.5">12</p>
          </div>
          <div className="bg-slate-800/80 p-2 rounded-md">
            <p className="text-slate-400">Missing</p>
            <p className="text-slate-300 text-sm font-bold mt-0.5">0</p>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'header',
    label: 'Configure hospital header',
    title: 'One-Time Letterhead Setup',
    description: 'Admins configure hospital logo, timings, closed days, registration numbers, and doctor signatures once—auto-injected into every Rx.',
    preview: (
      <div className="space-y-3 text-xs">
        <div className="bg-white text-slate-900 rounded-md p-3 space-y-1.5">
          <div className="flex justify-between items-start border-b border-slate-200 pb-2">
            <div>
              <p className="font-bold text-primary text-xs">My Aarogyam Hospital</p>
              <p className="text-[10px] text-slate-500">Timings: 09:00 AM - 02:00 PM</p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-[11px]">Dr. Priya Kulkarni</p>
              <p className="text-[10px] text-slate-500">M.B.B.S., M.D.</p>
            </div>
          </div>
          <p className="text-[10px] text-emerald-600 font-medium">✓ Prescription header complete</p>
        </div>
      </div>
    ),
  },
  {
    id: 'roles',
    label: 'Switch roles & hospitals',
    title: 'Isolated Multi-Tenant Control',
    description: 'Strict role-based access for Developers, Super Admins, Doctors, and Receptionists—plus instant hospital switching for platform admins.',
    preview: (
      <div className="space-y-2 text-xs">
        {[
          { role: 'Developer', access: 'Global Console, Beta Tools, Account Limits' },
          { role: 'Super Admin', access: 'Hospital Profile, Medications, Prescriptions' },
          { role: 'Doctor', access: 'Patients, Prescriptions, Clinical Records' },
          { role: 'Receptionist', access: 'Patient Registration & Scheduling' },
        ].map((item) => (
          <div key={item.role} className="bg-slate-800/80 rounded-md px-3 py-2 flex justify-between items-center gap-2">
            <span className="font-medium text-white shrink-0">{item.role}</span>
            <span className="text-[10px] text-slate-400 text-right">{item.access}</span>
          </div>
        ))}
      </div>
    ),
  },
]

export default function PublicHomePage() {
  const router = useRouter()
  const [authLoading, setAuthLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activeTab, setActiveTab] = useState(WORKFLOW_TABS[0].id)

  useEffect(() => {
    const unsub = onAuthStateChange((user) => {
      setIsAuthenticated(Boolean(user))
      setAuthLoading(false)
    })
    return () => unsub()
  }, [])

  const handleGoToConsole = () => {
    if (authLoading) return
    router.push(isAuthenticated ? '/' : '/login')
  }

  const currentTab = WORKFLOW_TABS.find((t) => t.id === activeTab) || WORKFLOW_TABS[0]

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 font-sans">
      <style jsx global>{`
        html {
          scroll-behavior: smooth;
        }
      `}</style>
      {/* 1. Sticky Top App Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Activity className="h-5 w-5 text-primary shrink-0" />
            <span className="text-base font-bold tracking-tight font-lato text-slate-900">
              My Aarogyam
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 transition-colors">
              Features
            </a>
            <a href="#workflow" className="hover:text-slate-900 transition-colors">
              Workflow
            </a>
            <a href="#security" className="hover:text-slate-900 transition-colors">
              Security
            </a>
            <a href="#contact" className="hover:text-slate-900 transition-colors">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {authLoading ? (
              <Button disabled size="sm" className="hidden sm:inline-flex gap-2 rounded-full px-5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              </Button>
            ) : isAuthenticated ? (
              <Button
                onClick={handleGoToConsole}
                size="sm"
                className="hidden sm:inline-flex gap-2 rounded-full px-5"
              >
                Go to Console
              </Button>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push('/login')}
                  className="rounded-full px-5"
                >
                  Sign In
                </Button>
                <Button
                  size="sm"
                  onClick={() => router.push('/register-hospital')}
                  className="rounded-full px-5"
                >
                  Sign Up
                </Button>
              </div>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t bg-white px-4 py-3 space-y-2">
            {['Features', 'Workflow', 'Security', 'Contact'].map((label) => (
              <a
                key={label}
                href={`#${label.toLowerCase()}`}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-1.5 text-sm text-slate-600 hover:text-slate-900"
              >
                {label}
              </a>
            ))}
            {isAuthenticated ? (
              <Button
                onClick={handleGoToConsole}
                disabled={authLoading}
                size="sm"
                className="w-full gap-2 mt-2 rounded-full"
              >
                {authLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Go to Console
              </Button>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    router.push('/login')
                  }}
                  className="rounded-full"
                >
                  Sign In
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    router.push('/register-hospital')
                  }}
                  className="rounded-full"
                >
                  Sign Up
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Announcement Strip */}
        <div className="bg-primary/10 border-t border-primary/15 px-4 py-2 text-center text-xs text-slate-800">
          Digital Prescriptions &amp; Medication Catalog are now live across all hospitals.{' '}
          <a href="#features" className="font-semibold text-primary hover:underline">
            Learn more
          </a>
        </div>
      </header>

      <main className="flex-1">
        {/* 2. Hero Section (Dark Slate) */}
        <section className="bg-slate-950 text-white py-20 sm:py-28 px-4 sm:px-6">
          <div className="max-w-4xl mx-auto text-center space-y-6">
            <h1 className="text-4xl sm:text-6xl font-bold tracking-tight font-lato leading-tight">
              Make your hospital{' '}
              <span className="inline-flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-sky-400/20 text-sky-300 align-middle mx-1">
                <ShieldCheck className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>{' '}
              <span className="inline-flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-emerald-500/20 text-emerald-400 align-middle mx-1">
                <Activity className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>{' '}
              smarter with My Aarogyam EHR
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
              Unified patient records, instant A4 digital prescriptions, smart scheduling, and
              AI-assisted document extraction—designed for modern clinics and multi-hospital teams.
            </p>
            <p className="text-sm text-slate-400 max-w-xl mx-auto">
              Built for speed, strict per-hospital privacy, and effortless day-to-day clinical workflows.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-4">
              <Button
                size="lg"
                onClick={handleGoToConsole}
                disabled={authLoading}
                className="rounded-full px-8 gap-2 bg-white text-slate-950 hover:bg-slate-100"
              >
                {authLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                Get started in console
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="rounded-full px-7 border-slate-700 bg-transparent text-white hover:bg-slate-800 hover:text-white"
              >
                <a href="#features">Explore features</a>
              </Button>
            </div>
          </div>
        </section>

        {/* 3. Two-Pillar Feature Overview (Dark Slate) */}
        <section id="features" className="scroll-mt-28 bg-slate-950 text-white pb-20 px-4 sm:px-6 border-t border-slate-800/80">
          <div className="max-w-6xl mx-auto pt-16 grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-16">
            {/* MANAGE */}
            <div className="space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-mono uppercase tracking-widest text-sky-400">Manage</p>
                <h2 className="text-2xl sm:text-3xl font-bold font-lato">
                  Run clinical operations with clarity and speed
                </h2>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Everything doctors and front-desk teams need from patient check-in to final printed prescription.
                </p>
              </div>
              <div className="divide-y divide-slate-800">
                {[
                  { icon: Users, label: 'Patient Records & History' },
                  { icon: FileText, label: 'Digital A4 Prescriptions' },
                  { icon: Pill, label: 'Medication Catalog & Autocomplete' },
                ].map((item) => {
                  const Icon = item.icon
                  return (
                    <div key={item.label} className="py-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div className="w-9 h-9 rounded-full bg-sky-400/15 text-sky-300 flex items-center justify-center shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-medium text-slate-100">{item.label}</span>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-500" />
                    </div>
                  )
                })}
              </div>
            </div>

            {/* SCALE */}
            <div className="space-y-6 md:border-l md:border-slate-800 md:pl-16">
              <div className="space-y-2">
                <p className="text-xs font-mono uppercase tracking-widest text-emerald-400">Scale</p>
                <h2 className="text-2xl sm:text-3xl font-bold font-lato">
                  Manage every hospital branch from one console
                </h2>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Centralized administration with tenant isolation, role-based access, and smart scheduling.
                </p>
              </div>
              <div className="divide-y divide-slate-800">
                {[
                  { icon: Building2, label: 'Multi-Hospital Console' },
                  { icon: Calendar, label: 'Appointments & Scheduling' },
                  { icon: Sparkles, label: 'AI Document Extraction (Beta)' },
                ].map((item) => {
                  const Icon = item.icon
                  return (
                    <div key={item.label} className="py-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-medium text-slate-100">{item.label}</span>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-500" />
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 4. AI & Smart Clinical Highlight (Light) */}
        <section className="bg-white py-20 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-100 p-6 rounded-2xl border border-slate-200">
                <div className="bg-white rounded-xl p-6 text-center space-y-3 border border-slate-200">
                  <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-sm text-slate-900">Structured OCR Intake</h3>
                  <p className="text-xs text-slate-500">Local OCR with optional Gemini extraction.</p>
                </div>
                <div className="bg-white rounded-xl p-6 text-center space-y-3 border border-slate-200">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
                    <FileText className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-sm text-slate-900">Live Rx Engine</h3>
                  <p className="text-xs text-slate-500">Auto-injected headers &amp; vitals trend charts.</p>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs font-mono uppercase tracking-widest text-primary">Smart Workflows</p>
                <h2 className="text-2xl sm:text-3xl font-bold font-lato tracking-tight text-slate-900">
                  Built with modern AI to save doctors time on every visit
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Spend less time typing repetitive headers and medicine lists—focus more on patient care.
                </p>
                <Button variant="outline" className="rounded-full" asChild>
                  <a href="#workflow">See how it works</a>
                </Button>
              </div>
            </div>

            {/* Everyday Tools Strip */}
            <div className="text-center space-y-6 pt-4 border-t border-slate-100">
              <p className="text-xs font-mono uppercase tracking-widest text-slate-500">
                Works with your clinic&apos;s everyday tools
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-6 text-slate-600">
                {[
                  { icon: FileSpreadsheet, label: 'Excel / CSV' },
                  { icon: Printer, label: 'A4 Print & PDF' },
                  { icon: Globe, label: 'Chrome / Edge' },
                  { icon: Smartphone, label: 'Mobile & Tablet' },
                  { icon: Cloud, label: 'Cloud Sync' },
                  { icon: Lock, label: 'Role-Based Access' },
                ].map((tool) => {
                  const Icon = tool.icon
                  return (
                    <div key={tool.label} className="flex flex-col items-center gap-2">
                      <Icon className="h-6 w-6 text-slate-700" />
                      <span className="text-xs font-medium">{tool.label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 5. Interactive Workflow Showcase */}
        <section id="workflow" className="scroll-mt-28 bg-slate-50 py-20 px-4 sm:px-6 border-y border-slate-200">
          <div className="max-w-6xl mx-auto space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <h2 className="text-3xl sm:text-4xl font-bold font-lato tracking-tight text-slate-900">
                Simple for doctors, powerful for hospital admins
              </h2>
              <p className="text-sm text-slate-600">
                Explore how everyday workflows fit together seamlessly across your hospital.
              </p>
            </div>

            <div className="bg-slate-950 text-white rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-5 divide-y divide-slate-800">
                {WORKFLOW_TABS.map((tab) => {
                  const isActive = tab.id === activeTab
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'w-full py-3.5 text-left flex items-center justify-between text-sm transition-colors',
                        isActive ? 'text-sky-400 font-semibold' : 'text-slate-300 hover:text-white'
                      )}
                    >
                      <span>{tab.label}</span>
                      <ArrowRight className={cn('h-4 w-4 transition-transform', isActive && 'translate-x-0.5')} />
                    </button>
                  )
                })}
              </div>

              <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-white">{currentTab.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{currentTab.description}</p>
                </div>
                {currentTab.preview}
              </div>
            </div>
          </div>
        </section>

        {/* 6. What's New (3-Column Cards) */}
        <section className="bg-white py-20 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="text-center space-y-2">
              <p className="text-xs font-mono uppercase tracking-widest text-slate-500">What&apos;s New</p>
              <h2 className="text-3xl font-bold font-lato tracking-tight text-slate-900">
                Latest additions to My Aarogyam
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  title: 'A4 Digital Prescriptions',
                  description: 'Auto-injected hospital & doctor headers with real-time preview, dosage math, and clean print/PDF output.',
                  tag: 'Clinical',
                },
                {
                  title: 'Bulk Medication Import',
                  description: 'Upload .xlsx, .xls, or .csv formularies with column mapping, duplicate checks, and inline cell editing.',
                  tag: 'Pharmacy',
                },
                {
                  title: 'Role-Based Multi-Hospital Control',
                  description: 'Dedicated Developer, Super Admin, Doctor, and Receptionist views with per-hospital data isolation.',
                  tag: 'Platform',
                },
              ].map((card) => (
                <div key={card.title} className="border border-slate-200 rounded-xl overflow-hidden flex flex-col bg-white">
                  <div className="h-32 bg-slate-950 p-5 flex flex-col justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-sky-400">{card.tag}</span>
                    <p className="text-white font-semibold text-sm">{card.title}</p>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <p className="text-sm text-slate-600 leading-relaxed">{card.description}</p>
                    <a
                      href="#workflow"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                    >
                      Explore feature <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Built for Reliability & Trust (Replaces Fake Logos) */}
        <section id="security" className="scroll-mt-28 bg-slate-50 py-20 px-4 sm:px-6 border-t border-slate-200">
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <h2 className="text-3xl font-bold font-lato tracking-tight text-slate-900">
                Designed for real-world clinical reliability
              </h2>
              <p className="text-sm text-slate-600">
                Built from the ground up with strict security, speed, and data ownership in mind.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                { icon: ShieldCheck, title: 'Multi-Tenant Isolation', desc: 'Strict per-hospital Firebase rules prevent cross-hospital access.' },
                { icon: Lock, title: 'Role-Based Access Control', desc: 'Granular permissions for Dev, Super Admin, Doctor, and Receptionist.' },
                { icon: Clock, title: 'Instant Cloud Sync', desc: 'Real-time updates across reception, consultation rooms, and admins.' },
                { icon: Printer, title: 'Print-Ready A4 Output', desc: 'Shared preview & print template so output never drifts.' },
                { icon: ClipboardList, title: 'Audit & Activity Trail', desc: 'Tracks key clinical and administrative updates automatically.' },
                { icon: Download, title: 'Zero Lock-In Data', desc: 'Export your medication catalogs in .xlsx or .csv anytime.' },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div key={item.title} className="bg-white border border-slate-200 rounded-xl p-5 flex items-start gap-3.5">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* 8. Common Use Cases (Dark Slate) */}
        <section className="bg-slate-950 text-white py-20 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-mono uppercase tracking-widest text-slate-400">Common Use Cases</p>
              <h2 className="text-2xl sm:text-3xl font-bold font-lato">
                One platform from single clinics to multi-branch hospitals
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                Whether you run a solo practice, a growing polyclinic, or a network of hospitals, My Aarogyam adapts to your team without extra complexity.
              </p>
              <Button
                variant="outline"
                onClick={handleGoToConsole}
                disabled={authLoading}
                className="rounded-full border-slate-700 bg-transparent text-white hover:bg-slate-800 hover:text-white"
              >
                Open console
              </Button>
            </div>

            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {[
                  { step: '01', label: 'Check-in', icon: Users },
                  { step: '02', label: 'Vitals', icon: Activity },
                  { step: '03', label: 'Digital Rx', icon: FileText },
                  { step: '04', label: 'Print / PDF', icon: CheckCircle2 },
                ].map((s) => {
                  const Icon = s.icon
                  return (
                    <div key={s.step} className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                      <span className="text-[10px] font-mono text-sky-400">{s.step}</span>
                      <Icon className="h-5 w-5 mx-auto text-slate-200" />
                      <p className="text-xs font-medium text-slate-200">{s.label}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 9. Closing CTA Band (Dark Slate) */}
        <section id="contact" className="scroll-mt-28 bg-slate-950 text-white py-20 px-4 sm:px-6 border-t border-slate-800/80 text-center">
          <div className="max-w-xl mx-auto space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-sky-400/15 text-sky-300 flex items-center justify-center mx-auto">
              <Activity className="h-6 w-6" />
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold font-lato">
              Get started with My Aarogyam today
            </h2>
            <p className="text-sm text-slate-300">
              Streamline your clinic workflows in minutes.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button
                size="lg"
                onClick={handleGoToConsole}
                disabled={authLoading}
                className="rounded-full px-8 bg-white text-slate-950 hover:bg-slate-100"
              >
                Go to Console
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* 10. Clean Footer & Module Directory */}
      <footer className="bg-white border-t border-slate-200 py-14 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                <span className="text-lg font-bold font-lato text-slate-900">
                  All My Aarogyam modules
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Complete EHR platform for modern Indian healthcare.
              </p>
            </div>

            <div className="space-y-2 text-sm text-slate-600">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-900 mb-3">Clinical</p>
              <p>Patient Records</p>
              <p>Digital Prescriptions</p>
              <p>Appointments &amp; Scheduling</p>
              <p>Clinical Encounters</p>
              <p>Lab Results &amp; ADT Events</p>
            </div>

            <div className="space-y-2 text-sm text-slate-600">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-900 mb-3">Administration</p>
              <p>Multi-Hospital Console</p>
              <p>Medication Catalog</p>
              <p>Hospital Profile &amp; Letterhead</p>
              <p>Staff &amp; Role Management</p>
              <p>Activity &amp; Audit Logs</p>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>© {new Date().getFullYear()} My Aarogyam. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
