'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { onAuthStateChange } from '@/lib/auth'
import { HomeHeroHeader } from '@/components/home/HomeHeroHeader'
import { HomeFeaturesSection } from '@/components/home/HomeFeaturesSection'
import { HomeBottomSections } from '@/components/home/HomeBottomSections'
import { HomeWorkflowSecurityContact } from '@/components/home/HomeWorkflowSecurityContact'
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
    <div
      className="min-h-screen flex flex-col bg-white text-slate-900 font-sans"
      style={{ fontFamily: 'var(--font-dm-sans), sans-serif' }}
    >
      <style jsx global>{`
        html {
          scroll-behavior: smooth;
        }
      `}</style>
      <HomeHeroHeader authLoading={authLoading} isAuthenticated={isAuthenticated} onGoToConsole={handleGoToConsole} />
      <main id="main-content" className="flex-1">
        <HomeFeaturesSection />
        <HomeWorkflowSecurityContact />
      </main>
      <HomeBottomSections authLoading={authLoading} onGoToConsole={handleGoToConsole} />
    </div>
  )
}
