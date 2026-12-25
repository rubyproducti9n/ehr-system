'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ref, get, runTransaction } from 'firebase/database'
import { db, auth } from '@/lib/firebase'
import { useAppStore } from '@/store/useAppStore'
import { isDeveloper } from '@/lib/devAccess'
import {
  HospitalProfile,
  DoctorProfile,
  getHospitalProfileMissingFields,
} from '@/types/hospitalProfile'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Building2,
  Stethoscope,
  Save,
} from 'lucide-react'

const EMPTY_HOSPITAL_PROFILE: HospitalProfile = {
  hospitalName: '',
  tagline: '',
  logoUrl: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  phone: '',
  email: '',
  website: '',
  registrationNumber: '',
  timings: '',
  closedDays: '',
  footerNote: '',
  defaultAdviceFooter: '',
  signatureImageUrl: '',
  showLogo: true,
  showTimings: true,
  showRegistrationNumber: true,
  gstin: '',
  emergencyContact: '',
}

interface StaffMember {
  uid: string
  displayName: string
  email: string
  role: string
}

export default function HospitalProfilePage() {
  const router = useRouter()
  const { toast } = useToast()
  const currentUser = useAppStore((state) => state.currentUser)
  const userRole = useAppStore((state) => state.userRole)
  const hospitalId = useAppStore((state) => state.hospitalId)
  const hospitalNameFromStore = useAppStore((state) => state.hospitalName)

  const isAdmin =
    userRole === 'super_admin' ||
    userRole === 'admin' ||
    isDeveloper(currentUser, userRole)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [profile, setProfile] = useState<HospitalProfile>(EMPTY_HOSPITAL_PROFILE)

  // Doctor profiles management (Admin can edit all doctors in their hospital)
  const [doctors, setDoctors] = useState<StaffMember[]>([])
  const [selectedDoctorUid, setSelectedDoctorUid] = useState('')
  const [doctorProfile, setDoctorProfile] = useState<DoctorProfile>({
    uid: '',
    qualifications: '',
    registrationNumber: '',
    mobile: '',
    speciality: '',
    signatureUrl: '',
  })
  const [savingDoctor, setSavingDoctor] = useState(false)

  useEffect(() => {
    if (currentUser && !isAdmin) {
      router.replace('/')
    }
  }, [currentUser, isAdmin, router])

  useEffect(() => {
    if (!hospitalId || !isAdmin) {
      setLoading(false)
      return
    }
    let active = true
    async function load() {
      try {
        const [hpSnap, staffSnap] = await Promise.all([
          get(ref(db, `hospitalProfiles/${hospitalId}`)),
          get(ref(db, `hospitals/${hospitalId}/staff`)),
        ])
        if (!active) return
        if (hpSnap.exists()) {
          setProfile({ ...EMPTY_HOSPITAL_PROFILE, ...hpSnap.val() })
        } else {
          setProfile({
            ...EMPTY_HOSPITAL_PROFILE,
            hospitalName: hospitalNameFromStore || '',
          })
        }

        if (staffSnap.exists()) {
          const val = staffSnap.val() as Record<string, any>
          const docList: StaffMember[] = Object.entries(val)
            .filter(([, s]) => s && (s.role === 'doctor' || s.role === 'super_admin' || s.role === 'admin'))
            .map(([uid, s]) => ({
              uid,
              displayName: s.displayName || s.email || uid,
              email: s.email || '',
              role: s.role || 'doctor',
            }))
          setDoctors(docList)
          if (docList.length > 0) {
            setSelectedDoctorUid(docList[0].uid)
          }
        }
      } catch (err) {
        console.error('Failed to load hospital profile:', err)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [hospitalId, isAdmin, hospitalNameFromStore])

  useEffect(() => {
    if (!selectedDoctorUid) return
    let active = true
    async function loadDoctor() {
      try {
        const snap = await get(ref(db, `doctorProfiles/${selectedDoctorUid}`))
        if (!active) return
        if (snap.exists()) {
          setDoctorProfile({
            uid: selectedDoctorUid,
            qualifications: '',
            registrationNumber: '',
            mobile: '',
            speciality: '',
            signatureUrl: '',
            ...snap.val(),
          })
        } else {
          setDoctorProfile({
            uid: selectedDoctorUid,
            qualifications: '',
            registrationNumber: '',
            mobile: '',
            speciality: '',
            signatureUrl: '',
          })
        }
      } catch {
        // Ignore
      }
    }
    loadDoctor()
    return () => {
      active = false
    }
  }, [selectedDoctorUid])

  if (!currentUser || !isAdmin) return null

  const missingFields = getHospitalProfileMissingFields(profile)
  const isComplete = missingFields.length === 0

  const handleSaveHospitalProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!hospitalId) return

    if (missingFields.length > 0) {
      toast({
        title: 'Required fields missing',
        description: `Please fill in: ${missingFields.join(', ')}`,
        variant: 'destructive',
      })
      return
    }

    const isSafeUrl = (u?: string) => !u?.trim() || /^https?:\/\//i.test(u.trim())
    if (!isSafeUrl(profile.logoUrl) || !isSafeUrl(profile.signatureImageUrl) || !isSafeUrl(profile.website)) {
      toast({
        title: 'Invalid URL',
        description: 'Logo, signature, and website URLs must start with http:// or https://.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      const token = await auth.currentUser?.getIdToken()
      if (!token) {
        throw new Error('Not authenticated')
      }
      const res = await fetch('/api/hospital-profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ hospitalId, profile }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || 'Could not save hospital profile.')
      }
      toast({
        title: 'Hospital profile saved',
        description: 'Prescription header & settings updated successfully.',
      })
    } catch (err: any) {
      toast({
        title: 'Save failed',
        description: err.message || 'Could not save hospital profile.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleSaveDoctorProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedDoctorUid) return
    if (
      !doctorProfile.qualifications.trim() ||
      !doctorProfile.registrationNumber.trim() ||
      !doctorProfile.mobile.trim() ||
      !doctorProfile.speciality.trim()
    ) {
      toast({
        title: 'Required doctor fields missing',
        description: 'Qualifications, registration number, mobile, and speciality are required.',
        variant: 'destructive',
      })
      return
    }

    setSavingDoctor(true)
    try {
      await runTransaction(ref(db, `doctorProfiles/${selectedDoctorUid}`), (current) => ({
        ...(current || {}),
        ...doctorProfile,
        uid: selectedDoctorUid,
        updatedAt: new Date().toISOString(),
      }))
      toast({
        title: 'Doctor profile saved',
        description: 'Doctor prescription details updated.',
      })
    } catch (err: any) {
      toast({
        title: 'Save failed',
        description: err.message || 'Could not save doctor profile.',
        variant: 'destructive',
      })
    } finally {
      setSavingDoctor(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div
      className="max-w-4xl mx-auto space-y-6 rounded-xl border p-6 sm:p-8"
      style={{
        fontFamily: 'var(--font-dm-sans), sans-serif',
        backgroundColor: 'var(--paper)',
        borderColor: 'var(--line)',
        color: 'var(--ink)',
      }}
    >
      <div>
        <h1
          className="text-2xl sm:text-3xl font-normal tracking-[-0.02em]"
          style={{ fontFamily: 'var(--font-fraunces), Georgia, serif', color: 'var(--ink)' }}
        >
          Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure your hospital header, timings, and doctor details auto-injected into digital prescriptions.
        </p>
      </div>

      {/* Completeness Indicator */}
      {isComplete ? (
        <Alert className="border-emerald-200 bg-emerald-50/70 text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <AlertTitle>Prescription header complete</AlertTitle>
          <AlertDescription>
            All required hospital details are configured and ready for digital prescriptions.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Prescription header incomplete</AlertTitle>
          <AlertDescription>
            Prescription header incomplete: missing {missingFields.join(', ')}.
          </AlertDescription>
        </Alert>
      )}

      {/* Hospital Profile Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Building2 className="h-5 w-5 text-primary" />
            Hospital & Prescription Header
          </CardTitle>
          <CardDescription>
            Configure your hospital&apos;s header details for digital prescriptions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveHospitalProfile} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="hp-name">Hospital Name *</Label>
                <Input
                  id="hp-name"
                  value={profile.hospitalName}
                  onChange={(e) => setProfile({ ...profile, hospitalName: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-tagline">Tagline (optional)</Label>
                <Input
                  id="hp-tagline"
                  value={profile.tagline || ''}
                  onChange={(e) => setProfile({ ...profile, tagline: e.target.value })}
                  placeholder="Compassionate Care, Every Day"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-logo">Logo URL (optional)</Label>
                <Input
                  id="hp-logo"
                  value={profile.logoUrl || ''}
                  onChange={(e) => setProfile({ ...profile, logoUrl: e.target.value })}
                  placeholder="https://..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-reg">Registration / Licence Number *</Label>
                <Input
                  id="hp-reg"
                  value={profile.registrationNumber}
                  onChange={(e) => setProfile({ ...profile, registrationNumber: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="hp-address">Address *</Label>
                <Input
                  id="hp-address"
                  value={profile.address}
                  onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-city">City *</Label>
                <Input
                  id="hp-city"
                  value={profile.city}
                  onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-state">State *</Label>
                <Input
                  id="hp-state"
                  value={profile.state}
                  onChange={(e) => setProfile({ ...profile, state: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-pincode">Pincode *</Label>
                <Input
                  id="hp-pincode"
                  value={profile.pincode}
                  onChange={(e) => setProfile({ ...profile, pincode: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-phone">Phone *</Label>
                <Input
                  id="hp-phone"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-emergency">Emergency Contact Number *</Label>
                <Input
                  id="hp-emergency"
                  value={profile.emergencyContact}
                  onChange={(e) => setProfile({ ...profile, emergencyContact: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-email">Email *</Label>
                <Input
                  id="hp-email"
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-website">Website (optional)</Label>
                <Input
                  id="hp-website"
                  value={profile.website || ''}
                  onChange={(e) => setProfile({ ...profile, website: e.target.value })}
                  placeholder="https://..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-gstin">GSTIN (optional)</Label>
                <Input
                  id="hp-gstin"
                  value={profile.gstin || ''}
                  onChange={(e) => setProfile({ ...profile, gstin: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-timings">Timings *</Label>
                <Input
                  id="hp-timings"
                  value={profile.timings}
                  onChange={(e) => setProfile({ ...profile, timings: e.target.value })}
                  placeholder="09:00 AM - 02:00 PM"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-closed">Closed Days *</Label>
                <Input
                  id="hp-closed"
                  value={profile.closedDays}
                  onChange={(e) => setProfile({ ...profile, closedDays: e.target.value })}
                  placeholder="Thursday"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-sig">Hospital Signature Image URL (optional)</Label>
                <Input
                  id="hp-sig"
                  value={profile.signatureImageUrl || ''}
                  onChange={(e) => setProfile({ ...profile, signatureImageUrl: e.target.value })}
                  placeholder="https://..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hp-footer">Footer Note (optional)</Label>
                <Input
                  id="hp-footer"
                  value={profile.footerNote || ''}
                  onChange={(e) => setProfile({ ...profile, footerNote: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="hp-advice">Default Advice Footer (optional)</Label>
                <Textarea
                  id="hp-advice"
                  value={profile.defaultAdviceFooter || ''}
                  onChange={(e) => setProfile({ ...profile, defaultAdviceFooter: e.target.value })}
                  placeholder="Follow up after 5 days or earlier if symptoms worsen."
                  rows={2}
                />
              </div>
            </div>

            {/* Show/Hide Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t">
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="toggle-logo" className="text-xs cursor-pointer">
                  Show Logo
                </Label>
                <Switch
                  id="toggle-logo"
                  checked={profile.showLogo}
                  onCheckedChange={(v) => setProfile({ ...profile, showLogo: v })}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="toggle-timings" className="text-xs cursor-pointer">
                  Show Timings
                </Label>
                <Switch
                  id="toggle-timings"
                  checked={profile.showTimings}
                  onCheckedChange={(v) => setProfile({ ...profile, showTimings: v })}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3">
                <Label htmlFor="toggle-reg" className="text-xs cursor-pointer">
                  Show Reg. Number
                </Label>
                <Switch
                  id="toggle-reg"
                  checked={profile.showRegistrationNumber}
                  onCheckedChange={(v) => setProfile({ ...profile, showRegistrationNumber: v })}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving} className="gap-2">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Hospital Profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Doctor Profiles Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Stethoscope className="h-5 w-5 text-primary" />
            Doctor Prescription Profiles
          </CardTitle>
          <CardDescription>
            Admins can edit all doctors in their hospital.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {doctors.length === 0 ? (
            <p className="text-sm text-muted-foreground">No doctors found in this hospital.</p>
          ) : (
            <form onSubmit={handleSaveDoctorProfile} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="doc-select">Select Doctor</Label>
                <select
                  id="doc-select"
                  value={selectedDoctorUid}
                  onChange={(e) => setSelectedDoctorUid(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {doctors.map((d) => (
                    <option key={d.uid} value={d.uid}>
                      {d.displayName} ({d.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="doc-qual">Qualifications *</Label>
                  <Input
                    id="doc-qual"
                    value={doctorProfile.qualifications}
                    onChange={(e) => setDoctorProfile({ ...doctorProfile, qualifications: e.target.value })}
                    placeholder="M.B.B.S., M.D."
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="doc-reg">Registration Number *</Label>
                  <Input
                    id="doc-reg"
                    value={doctorProfile.registrationNumber}
                    onChange={(e) => setDoctorProfile({ ...doctorProfile, registrationNumber: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="doc-mobile">Mobile *</Label>
                  <Input
                    id="doc-mobile"
                    value={doctorProfile.mobile}
                    onChange={(e) => setDoctorProfile({ ...doctorProfile, mobile: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="doc-spec">Speciality *</Label>
                  <Input
                    id="doc-spec"
                    value={doctorProfile.speciality}
                    onChange={(e) => setDoctorProfile({ ...doctorProfile, speciality: e.target.value })}
                    placeholder="General Medicine"
                    required
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <Label htmlFor="doc-sig">Signature Image URL (optional)</Label>
                  <Input
                    id="doc-sig"
                    value={doctorProfile.signatureUrl || ''}
                    onChange={(e) => setDoctorProfile({ ...doctorProfile, signatureUrl: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={savingDoctor} className="gap-2">
                  {savingDoctor ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Doctor Profile
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
