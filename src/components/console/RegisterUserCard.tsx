'use client'

import React, { useEffect, useState } from 'react'
import { ref, onValue } from 'firebase/database'
import { auth, db } from '@/lib/firebase'
import { useAllHospitals } from '@/hooks/useAllHospitals'
import { useAppStore } from '@/store/useAppStore'
import { isDeveloper } from '@/lib/devAccess'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  UserPlus,
  Loader2,
  Eye,
  EyeOff,
  Copy,
  Check,
  KeyRound,
  CheckCircle2,
} from 'lucide-react'

interface CreatedUserRecord {
  uid: string
  fullName: string
  email: string
  role: string
  hospitalId?: string | null
  hospitalName?: string | null
  createdAt: string
}

function generateStrongPassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghijkmnopqrstuvwxyz'
  const digits = '23456789'
  const symbols = '!@#$%^&*'
  const all = upper + lower + digits + symbols
  const pick = (set: string) => set[Math.floor(Math.random() * set.length)]
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)]
  for (let i = 0; i < 10; i++) {
    chars.push(pick(all))
  }
  return chars.sort(() => Math.random() - 0.5).join('')
}

export function RegisterUserCard() {
  const { toast } = useToast()
  const currentUser = useAppStore((state) => state.currentUser)
  const userRole = useAppStore((state) => state.userRole)
  const { hospitals } = useAllHospitals()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'super_admin' | 'dev'>('super_admin')
  const [hospitalId, setHospitalId] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [copiedPassword, setCopiedPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [sharedCredentials, setSharedCredentials] = useState<{
    fullName: string
    email: string
    role: string
    hospitalName?: string | null
    password: string
  } | null>(null)
  const [copiedCreds, setCopiedCreds] = useState(false)

  const [createdUsers, setCreatedUsers] = useState<CreatedUserRecord[]>([])

  const isDev = isDeveloper(currentUser, userRole)

  useEffect(() => {
    if (!hospitalId && hospitals.length > 0) {
      setHospitalId(hospitals[0].id)
    }
  }, [hospitals, hospitalId])

  useEffect(() => {
    if (!isDev) return
    const listRef = ref(db, 'consoleCreatedUsers')
    const unsub = onValue(listRef, (snap) => {
      if (!snap.exists()) {
        setCreatedUsers([])
        return
      }
      const val = snap.val() as Record<string, CreatedUserRecord>
      const items = Object.values(val).sort((a, b) =>
        (b.createdAt || '').localeCompare(a.createdAt || '')
      )
      setCreatedUsers(items)
    })
    return () => unsub()
  }, [isDev])

  if (!isDev) return null

  const handleGeneratePassword = () => {
    setPassword(generateStrongPassword())
    setShowPassword(true)
  }

  const handleCopyPassword = async () => {
    if (!password) return
    await navigator.clipboard.writeText(password)
    setCopiedPassword(true)
    setTimeout(() => setCopiedPassword(false), 2000)
  }

  const handleCopyCredentials = async () => {
    if (!sharedCredentials) return
    const text = [
      `Name: ${sharedCredentials.fullName}`,
      `Email: ${sharedCredentials.email}`,
      `Role: ${sharedCredentials.role === 'dev' ? 'Developer' : 'Admin'}`,
      sharedCredentials.hospitalName ? `Hospital: ${sharedCredentials.hospitalName}` : null,
      `Temporary Password: ${sharedCredentials.password}`,
    ]
      .filter(Boolean)
      .join('\n')
    await navigator.clipboard.writeText(text)
    setCopiedCreds(true)
    setTimeout(() => setCopiedCreds(false), 2000)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim() || !email.trim() || !password) {
      toast({
        title: 'Missing fields',
        description: 'Please fill in full name, email, and temporary password.',
        variant: 'destructive',
      })
      return
    }
    if (role === 'super_admin' && !hospitalId) {
      toast({
        title: 'Hospital required',
        description: 'Please select a hospital for the Admin account.',
        variant: 'destructive',
      })
      return
    }

    setSubmitting(true)
    try {
      const idToken = await auth.currentUser?.getIdToken()
      if (!idToken) {
        throw new Error('Authentication session expired. Please sign in again.')
      }

      const res = await fetch('/api/console/register-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          role,
          hospitalId: role === 'super_admin' ? hospitalId : null,
          password,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to register user')
      }

      setSharedCredentials({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        role,
        hospitalName: data.user?.hospitalName || null,
        password,
      })

      toast({
        title: 'User registered',
        description: `${fullName.trim()} (${email.trim()}) has been created.`,
      })

      setFullName('')
      setEmail('')
      setPassword('')
    } catch (err: any) {
      toast({
        title: 'Registration failed',
        description: err.message || 'Could not register user.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mt-6 border border-slate-200/80 bg-white rounded-xl p-5 space-y-5">
      <div className="flex items-center gap-2">
        <UserPlus className="h-4 w-4 text-indigo-600" />
        <p className="text-xs text-slate-500 font-mono">// REGISTER USER (DEVELOPER)</p>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="reg-full-name" className="text-xs">
            Full Name
          </Label>
          <Input
            id="reg-full-name"
            placeholder="Dr. Priya Sharma"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-email" className="text-xs">
            Email Address
          </Label>
          <Input
            id="reg-email"
            type="email"
            placeholder="priya@hospital.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-role" className="text-xs">
            Role
          </Label>
          <select
            id="reg-role"
            value={role}
            onChange={(e) => setRole(e.target.value as 'super_admin' | 'dev')}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="super_admin">Admin (super_admin)</option>
            <option value="dev">Developer (dev)</option>
          </select>
        </div>

        {role === 'super_admin' && (
          <div className="space-y-1.5">
            <Label htmlFor="reg-hospital" className="text-xs">
              Hospital
            </Label>
            <select
              id="reg-hospital"
              value={hospitalId}
              onChange={(e) => setHospitalId(e.target.value)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              required
            >
              <option value="" disabled>
                Select a hospital...
              </option>
              {hospitals.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.hospitalCode})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="reg-password" className="text-xs">
            Temporary Password
          </Label>
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Min 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="pr-10 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={handleGeneratePassword} className="gap-1.5">
              <KeyRound className="h-3.5 w-3.5" />
              Generate Strong Password
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleCopyPassword} disabled={!password} className="gap-1.5">
              {copiedPassword ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedPassword ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>

        <div className="md:col-span-2 flex justify-end">
          <Button type="submit" disabled={submitting} className="gap-2">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Register User
          </Button>
        </div>
      </form>

      {sharedCredentials && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
              <CheckCircle2 className="h-4 w-4" />
              Account Created — Share Credentials Once
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" variant="outline" onClick={handleCopyCredentials} className="h-7 text-xs gap-1.5 bg-white">
                {copiedCreds ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                {copiedCreds ? 'Copied' : 'Copy All'}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setSharedCredentials(null)} className="h-7 text-xs">
                Dismiss
              </Button>
            </div>
          </div>
          <div className="text-xs font-mono text-emerald-950 space-y-1">
            <div>Name: {sharedCredentials.fullName}</div>
            <div>Email: {sharedCredentials.email}</div>
            <div>Role: {sharedCredentials.role === 'dev' ? 'Developer' : 'Admin'}</div>
            {sharedCredentials.hospitalName && <div>Hospital: {sharedCredentials.hospitalName}</div>}
            <div>Temporary Password: {sharedCredentials.password}</div>
          </div>
        </div>
      )}

      {/* List of users created from this form */}
      <div className="pt-2 border-t border-slate-100 space-y-2">
        <p className="text-xs font-semibold text-slate-600">
          Users Registered via Console ({createdUsers.length})
        </p>
        {createdUsers.length === 0 ? (
          <p className="text-xs text-slate-400">No users registered from this form yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b text-slate-500">
                  <th className="py-2 pr-3 font-medium">Name</th>
                  <th className="py-2 pr-3 font-medium">Email</th>
                  <th className="py-2 pr-3 font-medium">Role</th>
                  <th className="py-2 font-medium">Hospital</th>
                </tr>
              </thead>
              <tbody>
                {createdUsers.map((u) => (
                  <tr key={u.uid} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-medium text-slate-800">{u.fullName}</td>
                    <td className="py-2 pr-3 text-slate-600 font-mono">{u.email}</td>
                    <td className="py-2 pr-3">
                      <Badge variant="outline" className="text-[10px]">
                        {u.role === 'dev' ? 'Developer' : 'Admin'}
                      </Badge>
                    </td>
                    <td className="py-2 text-slate-600">{u.hospitalName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
