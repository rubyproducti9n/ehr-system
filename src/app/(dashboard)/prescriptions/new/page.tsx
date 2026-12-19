'use client'

import React, { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { PrescriptionEditor } from '@/components/prescriptions/PrescriptionEditor'

function NewPrescriptionContent() {
  const searchParams = useSearchParams()
  const initialPatientId = searchParams.get('patientId') || undefined
  return <PrescriptionEditor initialPatientId={initialPatientId} />
}

export default function NewPrescriptionPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">New Prescription</h1>
        <p className="text-sm text-muted-foreground">
          Create a digital prescription for a patient.
        </p>
      </div>
      <Suspense fallback={null}>
        <NewPrescriptionContent />
      </Suspense>
    </div>
  )
}
