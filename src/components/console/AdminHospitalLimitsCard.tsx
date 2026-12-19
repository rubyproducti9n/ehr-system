'use client'

import React, { useEffect, useState } from 'react'
import { ref, get, set } from 'firebase/database'
import { db } from '@/lib/firebase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { Loader2, Building2 } from 'lucide-react'

interface AdminOption {
  uid: string
  email: string
  displayName: string
  role: string
  hospitalCount: number
}

export function AdminHospitalLimitsCard() {
  const { toast } = useToast()
  const [admins, setAdmins] = useState<AdminOption[]>([])
  const [loadingAdmins, setLoadingAdmins] = useState(true)
  const [selectedUid, setSelectedUid] = useState('')
  const [maxHospitals, setMaxHospitals] = useState<number>(1)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    async function loadAdmins() {
      try {
        const usersSnap = await get(ref(db, 'users'))
        if (!active) return
        if (usersSnap.exists()) {
          const val = usersSnap.val() as Record<string, any>
          const list: AdminOption[] = Object.entries(val)
            .filter(([, u]) => u?.role === 'super_admin' || u?.role === 'admin')
            .map(([uid, u]) => ({
              uid,
              email: u.email || uid,
              displayName: u.displayName || u.email || uid,
              role: u.role || 'admin',
              hospitalCount: u.hospitals ? Object.keys(u.hospitals).length : 0,
            }))
            .sort((a, b) => a.email.localeCompare(b.email))
          setAdmins(list)
          if (list.length > 0) {
            setSelectedUid(list[0].uid)
          }
        }
      } catch (err) {
        console.error('Failed to load admins:', err)
      } finally {
        if (active) setLoadingAdmins(false)
      }
    }
    loadAdmins()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!selectedUid) return
    let active = true
    async function loadLimit() {
      try {
        const snap = await get(ref(db, `accountLimits/${selectedUid}/maxHospitals`))
        if (!active) return
        setMaxHospitals(snap.exists() && typeof snap.val() === 'number' ? snap.val() : 1)
      } catch {
        if (active) setMaxHospitals(1)
      }
    }
    loadLimit()
    return () => {
      active = false
    }
  }, [selectedUid])

  const handleSave = async () => {
    if (!selectedUid) return
    const parsed = Math.max(1, Math.floor(Number(maxHospitals) || 1))
    setSaving(true)
    try {
      await set(ref(db, `accountLimits/${selectedUid}`), {
        maxHospitals: parsed,
        updatedAt: new Date().toISOString(),
      })
      setMaxHospitals(parsed)
      toast({
        title: 'Limit updated',
        description: `maxHospitals set to ${parsed} for selected admin.`,
      })
    } catch (err: any) {
      toast({
        title: 'Failed to update limit',
        description: err.message || 'Could not save account limit.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-6 border border-slate-200/80 bg-white rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Building2 className="h-4 w-4 text-indigo-600" />
        <p className="text-xs text-slate-500 font-mono">// ADMIN HOSPITAL LIMITS</p>
      </div>
      {loadingAdmins ? (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Loading admins...
        </div>
      ) : admins.length === 0 ? (
        <p className="text-xs text-slate-500">No admin accounts found.</p>
      ) : (
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1 min-w-[260px] flex-1">
            <Label htmlFor="admin-limit-select" className="text-xs">
              Admin Account
            </Label>
            <select
              id="admin-limit-select"
              value={selectedUid}
              onChange={(e) => setSelectedUid(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {admins.map((a) => (
                <option key={a.uid} value={a.uid}>
                  {a.displayName} ({a.email}) — {a.hospitalCount} hospital(s)
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1 w-32">
            <Label htmlFor="max-hospitals-input" className="text-xs">
              Max Hospitals
            </Label>
            <Input
              id="max-hospitals-input"
              type="number"
              min={1}
              value={maxHospitals}
              onChange={(e) => setMaxHospitals(Math.max(1, parseInt(e.target.value || '1', 10)))}
              className="h-9 text-xs"
            />
          </div>
          <Button size="sm" onClick={handleSave} disabled={saving} className="h-9 text-xs gap-1.5">
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save Limit
          </Button>
        </div>
      )}
    </div>
  )
}
