'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { ref, push, set } from 'firebase/database'
import { db } from '@/lib/firebase'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { CheckCircle2, Building2, ArrowRight, ArrowLeft, Loader2, Check, Copy } from 'lucide-react'

export default function RegisterHospitalPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [submitting, setSubmitting] = useState(false)
  const [submittedRefKey, setSubmittedRefKey] = useState<string | null>(null)
  const [copiedRef, setCopiedRef] = useState(false)

  // Step 1: Hospital Details
  const [hospitalName, setHospitalName] = useState('')
  const [hospitalType, setHospitalType] = useState<'clinic' | 'hospital' | 'multispeciality' | 'diagnostic'>('hospital')
  const [bedCount, setBedCount] = useState<number | ''>(10)
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [pincode, setPincode] = useState('')

  // Step 2: Admin Details
  const [adminName, setAdminName] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPhone, setAdminPhone] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // Step 3: Confirmation
  const [agreed, setAgreed] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const validateStep1 = () => {
    if (!hospitalName.trim()) return 'Hospital name is required.'
    if (!hospitalType) return 'Please select a hospital type.'
    if (bedCount === '' || Number(bedCount) < 1) return 'Bed count must be at least 1.'
    if (!address.trim()) return 'Address is required.'
    if (!city.trim()) return 'City is required.'
    if (!state.trim()) return 'State is required.'
    if (!/^\d{6}$/.test(pincode.trim())) return 'Pincode must be exactly 6 digits.'
    return ''
  }

  const validateStep2 = () => {
    if (!adminName.trim()) return 'Administrator full name is required.'
    if (!adminEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail.trim())) {
      return 'Valid administrator email is required.'
    }
    if (!/^\d{10}$/.test(adminPhone.replace(/\D/g, ''))) {
      return 'Phone number must be 10 digits.'
    }
    if (!adminPassword || adminPassword.length < 6) {
      return 'Password must be at least 6 characters long.'
    }
    if (adminPassword !== confirmPassword) {
      return 'Passwords do not match.'
    }
    return ''
  }

  const handleNext = () => {
    setErrorMsg('')
    if (step === 1) {
      const err = validateStep1()
      if (err) {
        setErrorMsg(err)
        return
      }
      setStep(2)
    } else if (step === 2) {
      const err = validateStep2()
      if (err) {
        setErrorMsg(err)
        return
      }
      setStep(3)
    }
  }

  const handleBack = () => {
    setErrorMsg('')
    if (step === 2) setStep(1)
    if (step === 3) setStep(2)
  }

  const handleSubmit = async () => {
    setErrorMsg('')
    if (!agreed) {
      setErrorMsg('Please agree that the information provided is accurate.')
      return
    }

    setSubmitting(true)
    try {
      const newRef = push(ref(db, 'pendingHospitals'))
      await set(newRef, {
        hospitalName: hospitalName.trim(),
        adminName: adminName.trim(),
        adminEmail: adminEmail.trim().toLowerCase(),
        adminPhone: adminPhone.trim(),
        adminPassword: adminPassword, // Temporary: used once during approval to create Firebase Auth account
        address: address.trim(),
        city: city.trim(),
        state: state.trim(),
        pincode: pincode.trim(),
        hospitalType,
        bedCount: Number(bedCount),
        submittedAt: new Date().toISOString(),
        status: 'pending',
        rejectionReason: '',
        billingAmount: 0,
        planType: 'trial',
        trialTenureDays: 30,
        billingCycle: 'monthly',
        notes: '',
      })

      setSubmittedRefKey(newRef.key)
    } catch (err: any) {
      console.error('Failed to submit registration:', err)
      setErrorMsg(err?.message || 'Failed to submit registration. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  // Full-page success state
  if (submittedRefKey) {
    const shortRefId = submittedRefKey.replace(/-/g, '').slice(0, 6)
    const handleCopyRef = async () => {
      await navigator.clipboard.writeText(shortRefId)
      setCopiedRef(true)
      setTimeout(() => setCopiedRef(false), 2000)
    }

    return (
      <div className="w-full max-w-xl mx-auto py-12 px-4">
        <Card className="text-center p-8 sm:p-12 shadow-lg border-emerald-100">
          <div className="flex justify-center mb-6">
            <div className="h-20 w-20 rounded-full bg-emerald-50 flex items-center justify-center border border-emerald-200">
              <CheckCircle2 className="h-12 w-12 text-emerald-600" />
            </div>
          </div>
          <CardTitle className="text-2xl sm:text-3xl font-bold text-slate-900 mb-3">
            Registration Submitted
          </CardTitle>
          <CardDescription className="text-base text-slate-600 max-w-md mx-auto mb-6">
            Your hospital registration request has been received. Our team will review and contact you within 2–3 business days.
          </CardDescription>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 max-w-sm mx-auto mb-8 flex items-center justify-between gap-3 text-left">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Reference ID</p>
              <p className="font-mono text-sm font-semibold text-slate-800 break-all">{shortRefId}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyRef}
              className="gap-1.5 shrink-0 h-8 text-xs"
            >
              {copiedRef ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedRef ? 'Copied' : 'Copy'}
            </Button>
          </div>

          <div className="pt-2">
            <Link href="/login">
              <Button variant="outline" className="w-full sm:w-auto">
                Back to Login
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="w-full max-w-2xl mx-auto py-8 px-4">
      <Card className="shadow-lg border-slate-200">
        <CardHeader className="space-y-3 pb-6 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Building2 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <CardTitle className="text-xl sm:text-2xl font-bold">Register Your Hospital</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Join our EHR network to digitize clinical records and hospital workflows.
                </CardDescription>
              </div>
            </div>
          </div>

          {/* Step indicator */}
          <div className="pt-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
              <span className={step >= 1 ? 'text-primary font-bold' : ''}>1. Hospital Details</span>
              <span className={step >= 2 ? 'text-primary font-bold' : ''}>2. Administrator</span>
              <span className={step >= 3 ? 'text-primary font-bold' : ''}>3. Review & Submit</span>
            </div>
            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
              <div
                className="bg-primary h-full transition-all duration-300"
                style={{ width: `${(step / 3) * 100}%` }}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-6 space-y-5">
          {errorMsg && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-sm rounded-md">
              {errorMsg}
            </div>
          )}

          {/* STEP 1: Hospital Details */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="hospitalName">
                  Hospital Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="hospitalName"
                  placeholder="e.g. City General Hospital"
                  value={hospitalName}
                  onChange={(e) => setHospitalName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="hospitalType">
                    Hospital Type <span className="text-destructive">*</span>
                  </Label>
                  <select
                    id="hospitalType"
                    value={hospitalType}
                    onChange={(e) => setHospitalType(e.target.value as any)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <option value="clinic">Clinic</option>
                    <option value="hospital">Hospital</option>
                    <option value="multispeciality">Multispeciality</option>
                    <option value="diagnostic">Diagnostic Centre</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bedCount">
                    Number of Beds <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="bedCount"
                    type="number"
                    min={1}
                    placeholder="e.g. 50"
                    value={bedCount}
                    onChange={(e) => setBedCount(e.target.value === '' ? '' : Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="address">
                  Address <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="address"
                  rows={2}
                  placeholder="Street address, building, locality"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="city">
                    City <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="city"
                    placeholder="e.g. Mumbai"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="state">
                    State <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="state"
                    placeholder="e.g. Maharashtra"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pincode">
                    Pincode <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="pincode"
                    placeholder="6-digit code"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Administrator Details */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="adminName">
                  Administrator Full Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="adminName"
                  placeholder="e.g. Dr. Rajesh Sharma"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="adminEmail">
                  Administrator Email <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="adminEmail"
                  type="email"
                  placeholder="admin@hospital.org"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  This email will be configured as the super-admin account for initial login upon approval.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="adminPhone">
                  Phone Number <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="adminPhone"
                  placeholder="10-digit mobile number"
                  maxLength={10}
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value.replace(/\D/g, ''))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="adminPassword">
                    Admin Password <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="adminPassword"
                    type="password"
                    placeholder="Min 6 characters"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">
                    Confirm Password <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="Repeat password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Review & Submit */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-4 text-sm">
                <div className="border-b pb-3">
                  <h4 className="font-semibold text-slate-900 mb-2">Hospital Details</h4>
                  <div className="grid grid-cols-2 gap-2 text-slate-700">
                    <div><span className="text-muted-foreground">Name:</span> {hospitalName}</div>
                    <div><span className="text-muted-foreground">Type:</span> <span className="capitalize">{hospitalType}</span></div>
                    <div><span className="text-muted-foreground">Beds:</span> {bedCount}</div>
                    <div><span className="text-muted-foreground">City/State:</span> {city}, {state}</div>
                    <div className="col-span-2"><span className="text-muted-foreground">Address:</span> {address} - {pincode}</div>
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold text-slate-900 mb-2">Administrator Details</h4>
                  <div className="grid grid-cols-2 gap-2 text-slate-700">
                    <div><span className="text-muted-foreground">Name:</span> {adminName}</div>
                    <div><span className="text-muted-foreground">Phone:</span> {adminPhone}</div>
                    <div className="col-span-2"><span className="text-muted-foreground">Email:</span> {adminEmail}</div>
                  </div>
                </div>
              </div>

              <div className="flex items-start space-x-3 pt-2">
                <Checkbox
                  id="agreeCheckbox"
                  checked={agreed}
                  onCheckedChange={(checked) => setAgreed(Boolean(checked))}
                />
                <Label htmlFor="agreeCheckbox" className="text-sm font-normal leading-tight cursor-pointer">
                  I agree that the information provided is accurate and I am authorized to register this healthcare organization.
                </Label>
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex items-center justify-between border-t pt-4">
          {step > 1 ? (
            <Button variant="outline" onClick={handleBack} disabled={submitting}>
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
            </Button>
          ) : (
            <Link href="/login">
              <Button variant="ghost" className="text-xs">
                Already registered? Sign in
              </Button>
            </Link>
          )}

          {step < 3 ? (
            <Button onClick={handleNext}>
              Next <ArrowRight className="h-4 w-4 ml-1.5" />
            </Button>
          ) : (
            <Button onClick={handleSubmit} disabled={!agreed || submitting}>
              {submitting && <Loader2 className="animate-spin h-4 w-4 mr-2" />}
              {submitting ? 'Submitting...' : 'Submit Registration'}
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  )
}
