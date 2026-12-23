'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ref, get, push, set, runTransaction } from 'firebase/database'
import { auth, db } from '@/lib/firebase'
import { useAppStore } from '@/store/useAppStore'
import { usePatients } from '@/hooks/usePatients'
import { isDeveloper } from '@/lib/devAccess'
import {
  DigitalPrescription,
  DigitalPrescriptionMedicine,
  PatientSnapshot,
  VitalsSnapshot,
} from '@/types/digitalPrescription'
import { getHospitalProfileMissingFields, HospitalProfile, DoctorProfile } from '@/types/hospitalProfile'
import { NewPatientSheet } from '@/components/patients/NewPatientSheet'
import { PrescriptionDocument, VitalsPoint } from '@/components/prescriptions/PrescriptionDocument'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertTriangle,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  CheckCircle2,
  Loader2,
  UserPlus,
  Printer,
  Download,
} from 'lucide-react'

interface AutocompleteMed {
  id: string
  name: string
  strength?: string
  form?: string
  price?: number
}

function calcQtyFromDosage(pattern: string, days: number): number {
  const parts = pattern
    .split('-')
    .map((p) => {
      const trimmed = p.trim()
      if (trimmed.includes('/')) {
        const [a, b] = trimmed.split('/').map(Number)
        return b ? a / b : 0
      }
      const n = Number(trimmed)
      return Number.isNaN(n) ? 0 : n
    })
  const daily = parts.reduce((sum, v) => sum + v, 0)
  return Math.max(0, Math.round(daily * (days || 0) * 10) / 10)
}

interface PrescriptionEditorProps {
  prescriptionId?: string
  initialPatientId?: string
}

export function PrescriptionEditor({ prescriptionId, initialPatientId }: PrescriptionEditorProps) {
  const router = useRouter()
  const { toast } = useToast()
  const currentUser = useAppStore((state) => state.currentUser)
  const userRole = useAppStore((state) => state.userRole)
  const hospitalId = useAppStore((state) => state.hospitalId)
  const { patients } = usePatients()

  const isAdmin =
    userRole === 'super_admin' ||
    userRole === 'admin' ||
    isDeveloper(currentUser, userRole)
  const canAccess = userRole === 'doctor' || isAdmin

  const [loading, setLoading] = useState(Boolean(prescriptionId))
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  // Hospital profile completeness warning & profiles for preview
  const [missingProfileFields, setMissingProfileFields] = useState<string[]>([])
  const [profileLoaded, setProfileLoaded] = useState(false)
  const [hospitalProfile, setHospitalProfile] = useState<Partial<HospitalProfile> | null>(null)
  const [doctorProfile, setDoctorProfile] = useState<Partial<DoctorProfile> | null>(null)
  const [vitalsHistory, setVitalsHistory] = useState<VitalsPoint[]>([])

  // Patient selection
  const [patientSearch, setPatientSearch] = useState('')
  const [patientDropdownOpen, setPatientDropdownOpen] = useState(false)
  const patientDropdownRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!patientDropdownOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (patientDropdownRef.current && !patientDropdownRef.current.contains(e.target as Node)) {
        setPatientDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [patientDropdownOpen])
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [patientSnapshot, setPatientSnapshot] = useState<PatientSnapshot>({
    name: '',
    patientId: '',
  })
  const [newPatientOpen, setNewPatientOpen] = useState(false)
  const prevPatientIdsRef = useRef<Set<string>>(new Set())

  // Clinical fields
  const [dateTime, setDateTime] = useState(() => new Date().toISOString().slice(0, 16))
  const [vitals, setVitals] = useState<VitalsSnapshot>({})
  const [diagnosis, setDiagnosis] = useState('')
  const [medicines, setMedicines] = useState<DigitalPrescriptionMedicine[]>([])
  const [advice, setAdvice] = useState('')
  const [followUpDate, setFollowUpDate] = useState('')
  const [chartsEnabled, setChartsEnabled] = useState(false)
  const [status, setStatus] = useState<'draft' | 'final'>('draft')

  // Medicine autocomplete
  const [medCatalog, setMedCatalog] = useState<AutocompleteMed[]>([])
  const [activeMedRowId, setActiveMedRowId] = useState<string | null>(null)

  useEffect(() => {
    if (currentUser && !canAccess) {
      router.replace('/')
    }
  }, [currentUser, canAccess, router])

  // Unsaved changes guard
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  // Load hospital profile completeness & medication autocomplete
  useEffect(() => {
    if (!hospitalId || !canAccess) return
    let active = true
    async function loadMeta() {
      try {
        const [hpSnap, dpSnap] = await Promise.all([
          get(ref(db, `hospitalProfiles/${hospitalId}`)),
          currentUser?.uid ? get(ref(db, `doctorProfiles/${currentUser.uid}`)) : Promise.resolve(null),
        ])
        if (active) {
          const hpVal = hpSnap.exists() ? hpSnap.val() : null
          setHospitalProfile(hpVal)
          setMissingProfileFields(getHospitalProfileMissingFields(hpVal))
          setProfileLoaded(true)
          if (dpSnap && dpSnap.exists()) {
            setDoctorProfile(dpSnap.val())
          }
        }
        const token = await auth.currentUser?.getIdToken()
        if (token && active) {
          const res = await fetch(`/api/medications/autocomplete?hospitalId=${hospitalId}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          if (res.ok) {
            const data = await res.json()
            if (active) setMedCatalog(data.medications || [])
          }
        }
      } catch {
        if (active) {
          setMissingProfileFields(getHospitalProfileMissingFields(null))
          setProfileLoaded(true)
        }
      }
    }
    loadMeta()
    return () => {
      active = false
    }
  }, [hospitalId, canAccess])

  // Load existing prescription if editing
  useEffect(() => {
    if (!prescriptionId || !hospitalId) {
      setLoading(false)
      return
    }
    let active = true
    async function loadRx() {
      try {
        const snap = await get(ref(db, `prescriptions/${hospitalId}/${prescriptionId}`))
        if (!active) return
        if (snap.exists()) {
          const rx = snap.val() as DigitalPrescription
          setSelectedPatientId(rx.patientId || '')
          setPatientSnapshot(rx.patientSnapshot || { name: '', patientId: rx.patientId || '' })
          setDateTime((rx.dateTime || rx.createdAt || new Date().toISOString()).slice(0, 16))
          setVitals(rx.vitals || {})
          setDiagnosis(rx.diagnosis || '')
          setMedicines(rx.medicines || [])
          setAdvice(rx.advice || '')
          setFollowUpDate(rx.followUpDate || '')
          setChartsEnabled(Boolean(rx.chartsEnabled))
          setStatus(rx.status || 'draft')
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    loadRx()
    return () => {
      active = false
    }
  }, [prescriptionId, hospitalId])

  // Pre-select patient when initialPatientId is provided
  useEffect(() => {
    if (initialPatientId && !selectedPatientId && patients.length > 0) {
      const match = patients.find((p) => p.id === initialPatientId)
      if (match) {
        selectPatient(match)
      }
    }
  }, [initialPatientId, selectedPatientId, patients])

  // Auto-select newly registered patient when NewPatientSheet closes
  useEffect(() => {
    if (!newPatientOpen && prevPatientIdsRef.current.size > 0) {
      const newlyAdded = patients.find((p) => !prevPatientIdsRef.current.has(p.id))
      if (newlyAdded) {
        selectPatient(newlyAdded)
      }
      prevPatientIdsRef.current = new Set()
    }
  }, [patients, newPatientOpen])

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase()
    if (!q) return patients.slice(0, 15)
    return patients
      .filter((p) => {
        const full = (p.name || '').toLowerCase()
        const phone = String((p as any).phone || '').toLowerCase()
        return (
          full.includes(q) ||
          (p.id || '').toLowerCase().includes(q) ||
          phone.includes(q)
        )
      })
      .slice(0, 15)
  }, [patients, patientSearch])

  if (!currentUser || !canAccess) return null

  const selectPatient = (p: any) => {
    const fullName = `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.name || p.id
    setSelectedPatientId(p.id)
    setPatientSnapshot({
      name: fullName,
      age: p.age ? String(p.age) : p.dob ? String(p.dob) : '',
      gender: p.gender || '',
      address: p.address || '',
      patientId: p.id,
      phone: p.phone || '',
    })
    setPatientSearch(fullName)
    setPatientDropdownOpen(false)
    setDirty(true)
  }

  const addMedicineRow = () => {
    setMedicines((prev) => [
      ...prev,
      {
        id: `med_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        medicineName: '',
        dosagePattern: '1-0-1-0',
        timing: 'After food',
        durationDays: 5,
        totalQty: 10,
        unit: 'Tab',
        notes: '',
      },
    ])
    setDirty(true)
  }

  const updateMedicineRow = (
    id: string,
    patch: Partial<DigitalPrescriptionMedicine>,
    recalcQty = false
  ) => {
    setMedicines((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m
        const next = { ...m, ...patch }
        if (recalcQty) {
          next.totalQty = calcQtyFromDosage(next.dosagePattern, next.durationDays)
        }
        return next
      })
    )
    setDirty(true)
  }

  const removeMedicineRow = (id: string) => {
    setMedicines((prev) => prev.filter((m) => m.id !== id))
    setDirty(true)
  }

  const moveMedicineRow = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= medicines.length) return
    setMedicines((prev) => {
      const copy = [...prev]
      const [item] = copy.splice(index, 1)
      copy.splice(target, 0, item)
      return copy
    })
    setDirty(true)
  }

  const handleSave = async (targetStatus: 'draft' | 'final') => {
    if (!hospitalId || !currentUser?.uid) return

    if (targetStatus === 'final') {
      if (!selectedPatientId) {
        toast({
          title: 'Patient required',
          description: 'Please select a patient before finalizing.',
          variant: 'destructive',
        })
        return
      }
      if (medicines.length === 0 || medicines.some((m) => !m.medicineName.trim())) {
        toast({
          title: 'Medicines required',
          description: 'Add at least one medicine with a valid name before finalizing.',
          variant: 'destructive',
        })
        return
      }
    }

    setSaving(true)
    try {
      const now = new Date().toISOString()
      const rxId =
        prescriptionId ||
        push(ref(db, `prescriptions/${hospitalId}`)).key ||
        `rx_${Date.now()}`

      const payload: DigitalPrescription = {
        id: rxId,
        hospitalId,
        patientId: selectedPatientId,
        patientSnapshot,
        doctorId: currentUser.uid,
        dateTime,
        vitals,
        diagnosis: diagnosis.trim(),
        medicines,
        advice: advice.trim(),
        followUpDate,
        chartsEnabled,
        status: targetStatus,
        createdAt: prescriptionId ? now : now,
        updatedAt: now,
        updatedBy: currentUser.uid,
      }

      await runTransaction(ref(db, `prescriptions/${hospitalId}/${rxId}`), (current) => {
        if (current?.isDeleted) return current
        return {
          ...(current || {}),
          ...payload,
          createdAt: current?.createdAt || payload.createdAt,
        }
      })
      if (selectedPatientId) {
        await set(
          ref(db, `patientPrescriptions/${hospitalId}/${selectedPatientId}/${rxId}`),
          true
        )
      }

      setStatus(targetStatus)
      setDirty(false)
      toast({
        title: targetStatus === 'final' ? 'Prescription finalized' : 'Draft saved',
        description: 'Prescription saved successfully.',
      })
      router.push('/prescriptions')
    } catch (err: any) {
      toast({
        title: 'Save failed',
        description: err.message || 'Could not save prescription.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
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
    <div className="space-y-4">
      {missingProfileFields.length > 0 && (
        <Alert className="border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 [&>svg]:text-amber-600 dark:[&>svg]:text-amber-400">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Hospital prescription header incomplete</AlertTitle>
          <AlertDescription>
            Missing: {missingProfileFields.join(', ')}.{' '}
            {isAdmin ? (
              <Link href="/hospital-profile" className="underline font-medium">
                Complete Hospital Profile
              </Link>
            ) : (
              <span>
                Please contact your hospital Admin to fill in the required hospital details. Print and download are disabled until completed.
              </span>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Form */}
        <div className="lg:col-span-7 space-y-5">
          {/* Patient Selector */}
          <div className="border rounded-xl bg-card p-4 space-y-3">
            <Label className="text-xs font-semibold uppercase text-muted-foreground">
              Patient *
            </Label>
            <div className="relative" ref={patientDropdownRef}>
              <Input
                placeholder="Search patient by name or phone..."
                value={patientSearch}
                onFocus={() => setPatientDropdownOpen(true)}
                onChange={(e) => {
                  setPatientSearch(e.target.value)
                  setPatientDropdownOpen(true)
                }}
              />
              {patientDropdownOpen && (
                <div className="absolute z-20 mt-1 w-full rounded-md border bg-popover shadow-md max-h-60 overflow-auto">
                  {filteredPatients.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => selectPatient(p)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-muted flex items-center justify-between"
                    >
                      <span>{p.name || 'Patient'}</span>
                      {(p as any).phone && (
                        <span className="text-xs text-muted-foreground">{(p as any).phone}</span>
                      )}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      prevPatientIdsRef.current = new Set(patients.map((p) => p.id))
                      setPatientDropdownOpen(false)
                      setNewPatientOpen(true)
                    }}
                    className="w-full text-left px-3 py-2 text-sm font-medium text-primary hover:bg-muted border-t flex items-center gap-1.5 sticky bottom-0 bg-popover"
                  >
                    <UserPlus className="h-4 w-4" />+ Register new patient
                  </button>
                </div>
              )}
            </div>
            {selectedPatientId && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-muted-foreground bg-muted/40 p-2.5 rounded-md">
                <div><strong>Age:</strong> {patientSnapshot.age || '—'}</div>
                <div><strong>Gender:</strong> {patientSnapshot.gender || '—'}</div>
                <div><strong>Address:</strong> {patientSnapshot.address || '—'}</div>
              </div>
            )}
          </div>

          {/* Date & Vitals */}
          <div className="border rounded-xl bg-card p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Date & Time</Label>
                <Input
                  type="datetime-local"
                  value={dateTime}
                  onChange={(e) => {
                    setDateTime(e.target.value)
                    setDirty(true)
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Diagnosis / Complaints (optional)</Label>
                <Input
                  value={diagnosis}
                  onChange={(e) => {
                    setDiagnosis(e.target.value)
                    setDirty(true)
                  }}
                  placeholder="Viral fever, URI"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Input
                placeholder="Temp (°C)"
                value={vitals.temp || ''}
                onChange={(e) => {
                  setVitals({ ...vitals, temp: e.target.value })
                  setDirty(true)
                }}
              />
              <Input
                placeholder="BP (120/80)"
                value={vitals.bp || ''}
                onChange={(e) => {
                  setVitals({ ...vitals, bp: e.target.value })
                  setDirty(true)
                }}
              />
              <Input
                placeholder="Pulse (bpm)"
                value={vitals.pulse || ''}
                onChange={(e) => {
                  setVitals({ ...vitals, pulse: e.target.value })
                  setDirty(true)
                }}
              />
              <Input
                placeholder="Weight (kg)"
                value={vitals.weight || ''}
                onChange={(e) => {
                  setVitals({ ...vitals, weight: e.target.value })
                  setDirty(true)
                }}
              />
            </div>
          </div>

          {/* Medicines */}
          <div className="border rounded-xl bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-semibold uppercase text-muted-foreground">
                Medicines
              </Label>
              <Button type="button" size="sm" variant="outline" onClick={addMedicineRow} className="gap-1">
                <Plus className="h-3.5 w-3.5" />
                Add Medicine
              </Button>
            </div>

            {medicines.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                No medicines added yet. Click &ldquo;Add Medicine&rdquo; above.
              </p>
            ) : (
              <div className="space-y-3">
                {medicines.map((med, idx) => {
                  const q = med.medicineName.trim().toLowerCase()
                  const suggestions =
                    activeMedRowId === med.id && q.length > 0
                      ? medCatalog
                          .filter((c) => c.name.toLowerCase().includes(q))
                          .slice(0, 8)
                      : []

                  return (
                    <div key={med.id} className="border rounded-lg p-3 space-y-2 bg-muted/20">
                      <div className="flex items-center justify-between gap-2">
                        <div className="relative flex-1">
                          <Input
                            placeholder="Medicine name..."
                            value={med.medicineName}
                            onFocus={() => setActiveMedRowId(med.id)}
                            onBlur={() => setTimeout(() => setActiveMedRowId(null), 150)}
                            onChange={(e) => {
                              updateMedicineRow(med.id, { medicineName: e.target.value })
                              setActiveMedRowId(med.id)
                            }}
                          />
                          {suggestions.length > 0 && (
                            <div className="absolute z-20 mt-1 w-full rounded-md border bg-popover shadow-md max-h-44 overflow-auto">
                              {suggestions.map((s) => (
                                <button
                                  key={s.id}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault()
                                    updateMedicineRow(med.id, {
                                      medicineName: s.strength
                                        ? `${s.name} ${s.strength}`
                                        : s.name,
                                      unit: s.form || med.unit,
                                      price: s.price,
                                    })
                                    setActiveMedRowId(null)
                                  }}
                                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-muted flex justify-between"
                                >
                                  <span>
                                    {s.name} {s.strength ? `(${s.strength})` : ''}
                                  </span>
                                  <span className="text-muted-foreground">{s.form || ''}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={idx === 0}
                            onClick={() => moveMedicineRow(idx, -1)}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={idx === medicines.length - 1}
                            onClick={() => moveMedicineRow(idx, 1)}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => removeMedicineRow(med.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        <Input
                          placeholder="1-0-1-0"
                          value={med.dosagePattern}
                          onChange={(e) =>
                            updateMedicineRow(med.id, { dosagePattern: e.target.value }, true)
                          }
                        />
                        <select
                          value={med.timing}
                          onChange={(e) =>
                            updateMedicineRow(med.id, {
                              timing: e.target.value as DigitalPrescriptionMedicine['timing'],
                            })
                          }
                          className="flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-xs"
                        >
                          <option value="Before food">Before food</option>
                          <option value="After food">After food</option>
                          <option value="Anytime">Anytime</option>
                        </select>
                        <Input
                          type="number"
                          min={1}
                          placeholder="Days"
                          value={med.durationDays}
                          onChange={(e) =>
                            updateMedicineRow(
                              med.id,
                              { durationDays: parseInt(e.target.value || '0', 10) },
                              true
                            )
                          }
                        />
                        <Input
                          type="number"
                          min={0}
                          step="0.5"
                          placeholder="Qty"
                          value={med.totalQty}
                          onChange={(e) =>
                            updateMedicineRow(med.id, {
                              totalQty: parseFloat(e.target.value || '0'),
                            })
                          }
                        />
                        <Input
                          placeholder="Unit (Tab)"
                          value={med.unit}
                          onChange={(e) => updateMedicineRow(med.id, { unit: e.target.value })}
                        />
                      </div>
                      <Input
                        placeholder="Notes (optional)"
                        value={med.notes || ''}
                        onChange={(e) => updateMedicineRow(med.id, { notes: e.target.value })}
                        className="text-xs"
                      />
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Advice & Follow-up */}
          <div className="border rounded-xl bg-card p-4 space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Advice</Label>
              <Textarea
                rows={2}
                value={advice}
                onChange={(e) => {
                  setAdvice(e.target.value)
                  setDirty(true)
                }}
                placeholder="Drink plenty of fluids, rest..."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="space-y-1">
                <Label className="text-xs">Follow-up Date</Label>
                <Input
                  type="date"
                  value={followUpDate}
                  onChange={(e) => {
                    setFollowUpDate(e.target.value)
                    setDirty(true)
                  }}
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border p-3 mt-4 sm:mt-0">
                <Label htmlFor="charts-enabled" className="text-xs cursor-pointer">
                  Enable Charts
                </Label>
                <Switch
                  id="charts-enabled"
                  checked={chartsEnabled}
                  onCheckedChange={(v) => {
                    setChartsEnabled(v)
                    setDirty(true)
                  }}
                />
              </div>
            </div>
          </div>

          {/* Save Actions */}
          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => handleSave('draft')}
              className="gap-1.5"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Draft
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => handleSave('final')}
              className="gap-1.5"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              Save &amp; Finalize
            </Button>
          </div>
        </div>

        {/* Right: Live Preview & Print/PDF */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Preview
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!profileLoaded || missingProfileFields.length > 0}
                onClick={() => window.print()}
                className="gap-1.5 h-8 text-xs"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!profileLoaded || missingProfileFields.length > 0}
                onClick={() => window.print()}
                className="gap-1.5 h-8 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </Button>
            </div>
          </div>
          <div className="prescription-print-area">
            <PrescriptionDocument
              prescription={{
                patientId: selectedPatientId,
                patientSnapshot,
                dateTime,
                vitals,
                diagnosis,
                medicines,
                advice,
                followUpDate,
                chartsEnabled,
                status,
              }}
              hospitalProfile={hospitalProfile}
              doctorProfile={doctorProfile}
              doctorName={currentUser?.displayName || currentUser?.email || 'Doctor'}
              vitalsHistory={vitalsHistory}
            />
          </div>
        </div>
      </div>

      {/* Existing New Patient Modal */}
      <NewPatientSheet open={newPatientOpen} onOpenChange={setNewPatientOpen} />
    </div>
  )
}
