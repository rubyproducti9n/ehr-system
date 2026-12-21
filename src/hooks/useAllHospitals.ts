'use client'

import { useState, useEffect } from 'react'
import { ref, get } from 'firebase/database'
import { db } from '@/lib/firebase'

export interface HospitalSummary {
  id: string
  hospitalId: string // Aliased for backwards compatibility
  name: string
  city?: string
  state?: string
  adminEmail?: string
  createdAt?: string
  status?: string
  hospitalCode?: string
  address?: string
  phone?: string
  staffCount?: number
  patientCount?: number
  appointmentTodayCount?: number
}

export function useAllHospitals(enabled = true) {
  const [hospitals, setHospitals] = useState<HospitalSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) {
      setLoading(false)
      return
    }
    get(ref(db, 'hospitals'))
      .then((snap) => {
        if (!snap.exists()) {
          setHospitals([])
          return
        }
        const list: HospitalSummary[] = []
        const todayStr = new Date().toISOString().split('T')[0]

        snap.forEach((child) => {
          const val = child.val() || {}
          const profile = val.profile || {}
          const staffObj = val.staff || {}
          const patientsObj = val.patients || {}
          const apptsObj = val.appointments || {}

          let apptToday = 0
          Object.values(apptsObj).forEach((appt) => {
            const scheduledDate = (appt as { scheduledDate?: string })?.scheduledDate
            if (scheduledDate && scheduledDate.startsWith(todayStr)) {
              apptToday++
            }
          })

          const key = child.key!
          list.push({
            id: key,
            hospitalId: key,
            name: profile.name ?? val.name ?? key,
            city: profile.city ?? val.city ?? '',
            state: profile.state ?? val.state ?? '',
            adminEmail: profile.adminEmail ?? val.adminEmail ?? '',
            createdAt: profile.createdAt ?? val.createdAt ?? '',
            status: profile.status ?? val.status ?? 'active',
            hospitalCode: profile.hospitalCode ?? val.hospitalCode ?? '—',
            address: profile.address ?? val.address ?? '—',
            phone: profile.phone ?? val.phone ?? '—',
            staffCount: Object.keys(staffObj).length,
            patientCount: Object.keys(patientsObj).length,
            appointmentTodayCount: apptToday,
          })
        })

        // Sort alphabetically by name
        list.sort((a, b) => a.name.localeCompare(b.name))
        setHospitals(list)
      })
      .catch((err) => {
        console.error('Failed to fetch hospitals in useAllHospitals:', err.message)
        setError(`Permission denied — confirm your account has role: "dev" in Firebase`)
        setHospitals([])
      })
      .finally(() => setLoading(false))
  }, [])

  // Aggregate stats computed for components that consume them
  const totalHospitals = hospitals.length
  const totalPatients = hospitals.reduce((sum, h) => sum + (h.patientCount || 0), 0)
  const totalStaff = hospitals.reduce((sum, h) => sum + (h.staffCount || 0), 0)
  const totalAppointmentsToday = hospitals.reduce((sum, h) => sum + (h.appointmentTodayCount || 0), 0)

  return {
    hospitals,
    totalHospitals,
    totalPatients,
    totalStaff,
    totalAppointmentsToday,
    loading,
    error,
  }
}

export default useAllHospitals
