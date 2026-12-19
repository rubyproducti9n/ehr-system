'use client'

import React from 'react'
import { FileText } from 'lucide-react'
import { DigitalPrescription } from '@/types/digitalPrescription'

interface PrescriptionPreviewPlaceholderProps {
  prescription: Partial<DigitalPrescription>
}

export function PrescriptionPreviewPlaceholder({
  prescription,
}: PrescriptionPreviewPlaceholderProps) {
  return (
    <div className="border rounded-xl bg-card p-6 space-y-4 sticky top-20">
      <div className="flex items-center gap-2 text-muted-foreground border-b pb-3">
        <FileText className="h-4 w-4" />
        <span className="text-xs font-semibold uppercase tracking-wider">
          Live Prescription Preview (Placeholder)
        </span>
      </div>
      <div className="text-sm space-y-2 text-muted-foreground">
        <p>
          <strong>Patient:</strong>{' '}
          {prescription.patientSnapshot?.name || 'Not selected'}
        </p>
        <p>
          <strong>Medicines:</strong> {prescription.medicines?.length || 0} item(s)
        </p>
        <p>
          <strong>Status:</strong> {prescription.status || 'draft'}
        </p>
        <p className="text-xs pt-2 border-t">
          Full printable A4/A5 prescription preview will be rendered here in Chunk 6.
        </p>
      </div>
    </div>
  )
}
