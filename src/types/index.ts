export interface Patient {
  id: string
  name: string
  gender: 'male' | 'female' | 'other'
  dob: string           // ISO date string
  age: number
  allergies: string[]
  lastVisitDate: string | null
  currentDoctorId: string | null
  status: 'active' | 'inactive' | 'discharged'
  facilityId: string
  patientType?: 'in-patient' | 'out-patient' | null
  admitDate?: string | null
  createdAt: string
  updatedAt: string
}

export interface Provider {
  id: string
  name: string
  phone: string
  email: string
  specialty: string
  facilityId: string
  createdAt: string
  isImported?: boolean
  authProvisioned?: boolean
}

export interface Facility {
  id: string
  name: string
  address: string
  phone: string
  createdAt: string
}

export interface Appointment {
  id: string
  patientId: string
  patientName: string
  providerId: string
  providerName: string
  facilityId: string
  scheduledDate: string   // ISO datetime string
  status: 'scheduled' | 'completed' | 'cancelled'
  notes: string
  createdAt: string
}

export interface AdtEvent {
  id: string
  patientId: string
  admitDate: string | null
  dischargedDate: string | null
  reAdmitDate: string | null
  effectiveDate: string | null
  notes: string
  createdAt: string
}

export interface LabResult {
  id: string
  patientId: string
  title: string
  content: string         // free text
  resultDate: string
  providerId: string
  createdAt: string
}

export interface Prescription {
  id: string
  patientId: string
  medicationName: string
  dosage: string
  frequency: string
  route: string
  prescribingDoctorId: string
  prescribedDate: string
  status: 'active' | 'completed' | 'discontinued'
  notes: string
  createdAt: string
}

export interface Document {
  id: string
  patientId: string
  title: string
  documentType: 'billing' | 'clinical' | 'administrative' | 'lab' | 'other'
  annotation: string
  fileUrl: string         // placeholder for Phase 2 file storage
  uploadedAt: string
  uploadedBy: string
}

export * from './encounter'

export interface AppUser {
  uid: string
  email: string
  displayName: string
  role: 'super_admin' | 'admin' | 'doctor' | 'receptionist' | 'dev'
  hospitalId: string
  hospitalCode: string
}

export interface HospitalProfile {
  name: string
  address: string
  phone: string
  email: string
  createdAt: string
  superAdminUid: string
  hospitalCode: string
}

export interface StaffMember {
  uid: string
  email: string
  displayName: string
  role: 'super_admin' | 'admin' | 'doctor' | 'receptionist' | 'dev'
  joinedAt: string
  isActive: boolean
}

export interface ExtractionAuditLog {
  id: string
  timestamp: string
  documentType: string
  patientId: string
  performedBy: string
  ocrConfidence: number
  totalFields: number
  autoApprovedFields: number
  manuallyApprovedFields: number
  editedFields: number
  modelUsed: string
  inferenceTimeMs: number
  preprocessingApplied: string[]
  rawModelOutput: string | null
  finalData: Record<string, unknown>
}

export interface FieldCorrection {
  id: string
  auditLogId: string
  fieldPath: string
  originalValue: string | null
  correctedValue: string
  correctedBy: string
  correctedAt: string
  confidence: string
  documentType: string
  patientId: string
}

export interface AppSettings {
  storageLocation: string | null
  storageLocationSetAt: string | null
  storageLocationSetBy: string | null
  extractionMode?: 'online' | 'offline' | null
  aiModel?: string | null
  backendUrl?: string | null
  backendUrlSetAt?: string | null
  backendUrlSetBy?: string | null
  transcriptionUrl?: string | null
  transcriptionUrlSetAt?: string | null
  transcriptionUrlSetBy?: string | null
}

export interface FeatureFlag {
  key: string
  label: string
  description: string
  enabled: boolean
  visible: boolean
  category: 'ai' | 'clinical' | 'admin' | 'dev' | 'experimental'
  updatedAt: string
  updatedBy: string
}

export type ActivityAction =
  | 'patient.create'
  | 'patient.update'
  | 'patient.delete'
  | 'patient.status_change'
  | 'provider.create'
  | 'provider.update'
  | 'provider.delete'
  | 'provider.import'
  | 'facility.create'
  | 'facility.update'
  | 'facility.delete'
  | 'appointment.create'
  | 'appointment.update'
  | 'appointment.status_change'
  | 'appointment.delete'
  | 'prescription.create'
  | 'prescription.update'
  | 'prescription.status_change'
  | 'prescription.delete'
  | 'lab_result.create'
  | 'lab_result.update'
  | 'lab_result.delete'
  | 'document.create'
  | 'document.update'
  | 'document.delete'
  | 'encounter.create'
  | 'encounter.update'
  | 'encounter.delete'
  | 'adt_event.create'
  | 'adt_event.update'
  | 'adt_event.delete'
  | 'staff.role_change'
  | 'staff.deactivate'
  | 'staff.reactivate'
  | 'staff.provision'
  | 'settings.update'
  | 'auth.login'
  | 'auth.logout'
  | 'auth.register_hospital'
  | 'auth.register_staff'

export type ActivityCategory = 'staff' | 'patient' | 'security' | 'system' | 'other'
export type ActivitySeverity = 'info' | 'warning' | 'critical'
export type ActivityStatus = 'success' | 'failed'

export interface ActivityChangeEntry {
  from: string | number | boolean | null
  to: string | number | boolean | null
}

export interface ActivityLog {
  id: string
  timestamp: string
  action: ActivityAction
  performedBy: {
    uid: string
    email: string
    displayName: string
    role: string
  }
  entity: {
    type: string
    id: string
    label: string       // human readable — patient name, provider name, etc
  }
  summary: string       // plain English one-line description
  metadata?: Record<string, any>  // optional extra context — old value, new value, etc
  // Extended additive fields (all optional/nullable for backward compatibility)
  category?: ActivityCategory | null
  severity?: ActivitySeverity | null
  status?: ActivityStatus | null
  actor_id?: string | null
  actor_name?: string | null
  actor_email?: string | null
  actor_role?: string | null
  target_type?: string | null
  target_id?: string | null
  target_name?: string | null
  changes?: Record<string, ActivityChangeEntry> | null
  ip_address?: string | null
  user_agent?: string | null
  browser?: string | null
  os?: string | null
  session_id?: string | null
  request_id?: string | null
  group_key?: string | null
}




export interface BillingStatus {
  loading: boolean
  isSuspended: boolean
  suspendMessage: string
  isTrial: boolean
  trialEndDate: string | null      // ISO date string e.g. "2026-11-15"
  daysUntilExpiry: number | null   // null if not trial, negative if expired
  isTrialExpiringSoon: boolean     // true if daysUntilExpiry >= 0 && <= 7
  isTrialExpired: boolean          // true if trialEndDate is in the past
}
