'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { ref, onValue, get } from 'firebase/database'
import { db } from '@/lib/firebase'
import { useAppStore } from '@/store/useAppStore'
import { isDeveloper } from '@/lib/devAccess'
import { DigitalPrescription } from '@/types/digitalPrescription'
import { HospitalProfile, DoctorProfile } from '@/types/hospitalProfile'
import { PrescriptionDocument } from '@/components/prescriptions/PrescriptionDocument'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FileText, Plus, Printer, Download, Pencil, Loader2 } from 'lucide-react'

interface PatientDigitalPrescriptionsSectionProps {
  patientId: string
}

export function PatientDigitalPrescriptionsSection({
  patientId,
}: PatientDigitalPrescriptionsSectionProps) {
  const hospitalId = useAppStore((state) => state.hospitalId)
  const currentUser = useAppStore((state) => state.currentUser)
  const userRole = useAppStore((state) => state.userRole)

  const canEdit =
    userRole === 'doctor' ||
    userRole === 'admin' ||
    userRole === 'super_admin' ||
    isDeveloper(currentUser, userRole)

  const [items, setItems] = useState<DigitalPrescription[]>([])
  const [loading, setLoading] = useState(true)
  const [viewingRx, setViewingRx] = useState<DigitalPrescription | null>(null)
  const [hospitalProfile, setHospitalProfile] = useState<Partial<HospitalProfile> | null>(null)
  const [doctorProfile, setDoctorProfile] = useState<Partial<DoctorProfile> | null>(null)

  useEffect(() => {
    if (!hospitalId || !patientId) {
      setLoading(false)
      return
    }
    const lookupRef = ref(db, `patientPrescriptions/${hospitalId}/${patientId}`)
    const unsub = onValue(
      lookupRef,
      async (snap) => {
        if (!snap.exists()) {
          setItems([])
          setLoading(false)
          return
        }
        const ids = Object.keys(snap.val() || {})
        const fetched = await Promise.all(
          ids.map(async (id) => {
            const rxSnap = await get(ref(db, `prescriptions/${hospitalId}/${id}`))
            return rxSnap.exists() ? ({ ...rxSnap.val(), id } as DigitalPrescription) : null
          })
        )
        const valid = fetched
          .filter((x): x is DigitalPrescription => Boolean(x))
          .sort((a, b) =>
            (b.dateTime || b.createdAt || '').localeCompare(a.dateTime || a.createdAt || '')
          )
        setItems(valid)
        setLoading(false)
      },
      () => setLoading(false)
    )
    return () => unsub()
  }, [hospitalId, patientId])

  const handleOpenRx = async (rx: DigitalPrescription) => {
    setViewingRx(rx)
    if (hospitalId) {
      const [hpSnap, dpSnap] = await Promise.all([
        get(ref(db, `hospitalProfiles/${hospitalId}`)),
        rx.doctorId ? get(ref(db, `doctorProfiles/${rx.doctorId}`)) : Promise.resolve(null),
      ])
      setHospitalProfile(hpSnap.exists() ? hpSnap.val() : null)
      setDoctorProfile(dpSnap && dpSnap.exists() ? dpSnap.val() : null)
    }
  }

  return (
    <div className="border rounded-xl bg-card p-4 space-y-3 mb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Digital Prescriptions</h3>
        </div>
        {canEdit && (
          <Button size="sm" asChild className="gap-1.5 h-8 text-xs">
            <Link href={`/prescriptions/new?patientId=${patientId}`}>
              <Plus className="h-3.5 w-3.5" />
              New Prescription
            </Link>
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground py-3">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Loading digital prescriptions...
        </div>
      ) : items.length === 0 ? (
        <p className="text-xs text-muted-foreground py-2">
          No digital prescriptions recorded for this patient yet.
        </p>
      ) : (
        <div className="divide-y">
          {items.map((rx) => (
            <div
              key={rx.id}
              onClick={() => handleOpenRx(rx)}
              className="py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-muted/40 px-2 rounded-md"
            >
              <div className="space-y-0.5">
                <div className="text-sm font-medium">
                  {(rx.dateTime || rx.createdAt || '').slice(0, 10)} —{' '}
                  {rx.diagnosis || 'Digital Prescription'}
                </div>
                <div className="text-xs text-muted-foreground">
                  {rx.medicines?.length || 0} medicine(s)
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={rx.status === 'final' ? 'default' : 'secondary'}>
                  {rx.status}
                </Badge>
                {canEdit && (
                  <Button
                    variant="ghost"
                    size="sm"
                    asChild
                    onClick={(e) => e.stopPropagation()}
                    className="h-7 text-xs gap-1"
                  >
                    <Link href={`/prescriptions/${rx.id}/edit`}>
                      <Pencil className="h-3 w-3" />
                      Edit
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Read-only view using shared PrescriptionDocument */}
      <Dialog open={Boolean(viewingRx)} onOpenChange={(o) => !o && setViewingRx(null)}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between gap-2 pr-6">
              <DialogTitle>Prescription Preview</DialogTitle>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                  className="gap-1.5 h-8 text-xs"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                  className="gap-1.5 h-8 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  PDF
                </Button>
                {canEdit && viewingRx && (
                  <Button size="sm" asChild className="gap-1.5 h-8 text-xs">
                    <Link href={`/prescriptions/${viewingRx.id}/edit`}>
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          </DialogHeader>
          {viewingRx && (
            <div className="prescription-print-area">
              <PrescriptionDocument
                prescription={viewingRx}
                hospitalProfile={hospitalProfile}
                doctorProfile={doctorProfile}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
