'use client'

import React from 'react'
import { useParams } from 'next/navigation'
import { PrescriptionEditor } from '@/components/prescriptions/PrescriptionEditor'

export default function EditPrescriptionPage() {
  const params = useParams()
  const id = typeof params?.id === 'string' ? params.id : ''

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Edit Prescription</h1>
        <p className="text-sm text-muted-foreground">
          Update draft or finalized prescription details.
        </p>
      </div>
      <PrescriptionEditor prescriptionId={id} />
    </div>
  )
}
