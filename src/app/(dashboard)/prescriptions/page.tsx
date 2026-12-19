'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ref, onValue } from 'firebase/database'
import { db } from '@/lib/firebase'
import { useAppStore } from '@/store/useAppStore'
import { isDeveloper } from '@/lib/devAccess'
import { DigitalPrescription } from '@/types/digitalPrescription'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { FileText, Plus, Search, Loader2, Pencil } from 'lucide-react'

export default function PrescriptionsPage() {
  const router = useRouter()
  const currentUser = useAppStore((state) => state.currentUser)
  const userRole = useAppStore((state) => state.userRole)
  const hospitalId = useAppStore((state) => state.hospitalId)

  const canAccess =
    userRole === 'doctor' ||
    userRole === 'admin' ||
    userRole === 'super_admin' ||
    isDeveloper(currentUser, userRole)

  const [prescriptions, setPrescriptions] = useState<DigitalPrescription[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [patientFilter, setPatientFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'final'>('all')

  useEffect(() => {
    if (currentUser && !canAccess) {
      router.replace('/')
    }
  }, [currentUser, canAccess, router])

  useEffect(() => {
    if (!hospitalId || !canAccess) {
      setLoading(false)
      return
    }
    const rxRef = ref(db, `prescriptions/${hospitalId}`)
    const unsub = onValue(
      rxRef,
      (snap) => {
        if (!snap.exists()) {
          setPrescriptions([])
        } else {
          const val = snap.val() as Record<string, any>
          const list: DigitalPrescription[] = Object.entries(val)
            .map(([id, p]) => ({ ...p, id }))
            .sort((a, b) => (b.dateTime || b.createdAt || '').localeCompare(a.dateTime || a.createdAt || ''))
          setPrescriptions(list)
        }
        setLoading(false)
      },
      () => setLoading(false)
    )
    return () => unsub()
  }, [hospitalId, canAccess])

  const uniquePatients = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of prescriptions) {
      if (p.patientId && p.patientSnapshot?.name) {
        map.set(p.patientId, p.patientSnapshot.name)
      }
    }
    return Array.from(map.entries())
  }, [prescriptions])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return prescriptions.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (patientFilter && p.patientId !== patientFilter) return false
      if (dateFilter && !(p.dateTime || p.createdAt || '').startsWith(dateFilter)) return false
      if (q) {
        const nameMatch = (p.patientSnapshot?.name || '').toLowerCase().includes(q)
        const diagMatch = (p.diagnosis || '').toLowerCase().includes(q)
        const medMatch = (p.medicines || []).some((m) =>
          (m.medicineName || '').toLowerCase().includes(q)
        )
        if (!nameMatch && !diagMatch && !medMatch) return false
      }
      return true
    })
  }, [prescriptions, search, statusFilter, patientFilter, dateFilter])

  if (!currentUser || !canAccess) return null

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" />
            Prescriptions
          </h1>
          <p className="text-sm text-muted-foreground">
            Create, manage, and review digital prescriptions.
          </p>
        </div>
        <Button asChild className="gap-1.5">
          <Link href="/prescriptions/new">
            <Plus className="h-4 w-4" />
            New Prescription
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search patient, diagnosis, medicine..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          aria-label="Filter by date"
        />
        <select
          value={patientFilter}
          onChange={(e) => setPatientFilter(e.target.value)}
          className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
        >
          <option value="">All Patients</option>
          {uniquePatients.map(([pid, pname]) => (
            <option key={pid} value={pid}>
              {pname}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'draft' | 'final')}
          className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="final">Final</option>
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="border rounded-xl p-12 text-center space-y-3 bg-card">
          <FileText className="h-10 w-10 mx-auto text-muted-foreground" />
          <h3 className="font-semibold text-lg">No prescriptions found</h3>
          <p className="text-sm text-muted-foreground">
            Create a new digital prescription to get started.
          </p>
          <Button asChild className="gap-1.5">
            <Link href="/prescriptions/new">
              <Plus className="h-4 w-4" />
              New Prescription
            </Link>
          </Button>
        </div>
      ) : (
        <div className="border rounded-xl bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Diagnosis</TableHead>
                <TableHead>Medicines</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((rx) => (
                <TableRow key={rx.id}>
                  <TableCell className="text-xs text-muted-foreground">
                    {(rx.dateTime || rx.createdAt || '').slice(0, 10)}
                  </TableCell>
                  <TableCell className="font-medium">
                    {rx.patientSnapshot?.name || rx.patientId}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {rx.diagnosis || '—'}
                  </TableCell>
                  <TableCell className="text-sm">
                    {rx.medicines?.length || 0} item(s)
                  </TableCell>
                  <TableCell>
                    <Badge variant={rx.status === 'final' ? 'default' : 'secondary'}>
                      {rx.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" asChild className="gap-1">
                      <Link href={`/prescriptions/${rx.id}/edit`}>
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
