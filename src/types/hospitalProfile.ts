export interface HospitalProfile {
  hospitalName: string
  tagline?: string
  logoUrl?: string
  address: string
  city: string
  state: string
  pincode: string
  phone: string
  email: string
  website?: string
  registrationNumber: string
  timings: string
  closedDays: string
  footerNote?: string
  defaultAdviceFooter?: string
  signatureImageUrl?: string
  showLogo: boolean
  showTimings: boolean
  showRegistrationNumber: boolean
  gstin?: string
  emergencyContact: string
  updatedAt?: string
}

export interface DoctorProfile {
  uid: string
  qualifications: string
  registrationNumber: string
  mobile: string
  speciality: string
  signatureUrl?: string
  updatedAt?: string
}

export const REQUIRED_HOSPITAL_PROFILE_FIELDS: Array<{
  key: keyof HospitalProfile
  label: string
}> = [
  { key: 'hospitalName', label: 'hospital name' },
  { key: 'address', label: 'address' },
  { key: 'city', label: 'city' },
  { key: 'state', label: 'state' },
  { key: 'pincode', label: 'pincode' },
  { key: 'phone', label: 'phone' },
  { key: 'email', label: 'email' },
  { key: 'registrationNumber', label: 'registration number' },
  { key: 'timings', label: 'timings' },
  { key: 'closedDays', label: 'closed days' },
  { key: 'emergencyContact', label: 'emergency contact' },
]

export function getHospitalProfileMissingFields(
  profile: Partial<HospitalProfile> | null | undefined
): string[] {
  if (!profile) {
    return REQUIRED_HOSPITAL_PROFILE_FIELDS.map((f) => f.label)
  }
  return REQUIRED_HOSPITAL_PROFILE_FIELDS.filter((f) => {
    const val = profile[f.key]
    return typeof val !== 'string' || val.trim().length === 0
  }).map((f) => f.label)
}
