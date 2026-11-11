export interface PendingHospital {
  id: string
  hospitalName: string
  adminName: string
  adminEmail: string
  adminPhone: string
  adminPassword?: string
  address: string
  city: string
  state: string
  pincode: string
  hospitalType: 'clinic' | 'hospital' | 'multispeciality' | 'diagnostic' | string
  bedCount: number
  submittedAt: string
  status: 'pending' | 'approved' | 'rejected'
  rejectionReason?: string
  billingAmount?: number
  planType?: 'trial' | 'monthly' | 'annual' | 'custom' | string
  trialTenureDays?: number
  billingCycle?: 'monthly' | 'annual' | 'one-time' | string
  notes?: string
}

export interface BillingDetails {
  planType: 'trial' | 'monthly' | 'annual' | 'custom'
  trialTenureDays: number
  billingAmount: number
  billingCycle: 'monthly' | 'annual' | 'one-time'
  notes: string
}
