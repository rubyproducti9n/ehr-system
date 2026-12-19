export interface PatientSnapshot {
  name: string
  age?: string
  gender?: string
  address?: string
  patientId: string
  phone?: string
}

export interface VitalsSnapshot {
  temp?: string
  bp?: string
  pulse?: string
  weight?: string
}

export interface DigitalPrescriptionMedicine {
  id: string
  medicineName: string
  dosagePattern: string
  timing: 'Before food' | 'After food' | 'Anytime'
  durationDays: number
  totalQty: number
  unit: string
  notes?: string
  price?: number
}

export interface DigitalPrescription {
  id: string
  hospitalId: string
  patientId: string
  patientSnapshot: PatientSnapshot
  doctorId: string
  dateTime: string
  vitals?: VitalsSnapshot
  diagnosis?: string
  medicines: DigitalPrescriptionMedicine[]
  advice?: string
  followUpDate?: string
  chartsEnabled: boolean
  status: 'draft' | 'final'
  createdAt: string
  updatedAt: string
  updatedBy: string
}
