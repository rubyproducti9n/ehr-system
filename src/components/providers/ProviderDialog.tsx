'use client'

import { useState, useEffect } from 'react'
import { Provider } from '@/types'
import {
  createProvider,
  updateProvider,
  checkProviderEmailAvailable,
  registerProviderEmail,
  unregisterProviderEmail,
} from '@/lib/services/providerService'
import { Loader2 } from 'lucide-react'
import { useFacilities } from '@/hooks/useFacilities'
import { useAppStore } from '@/store/useAppStore'
import { useToast } from '@/hooks/use-toast'
import { validatePhone, validateEmail, addDrPrefix } from '@/lib/utils'
import { writeActivityLog, buildPerformedBy } from '@/lib/services/activityLogService'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'

interface ProviderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  provider?: Provider
}

export function ProviderDialog({
  open,
  onOpenChange,
  provider,
}: ProviderDialogProps) {
  const hospitalId = useAppStore((state) => state.hospitalId)
  const hospitalName = useAppStore((state) => state.hospitalName)
  const currentUser = useAppStore((state) => state.currentUser)
  const userRole = useAppStore((state) => state.userRole)
  const isEdit = !!provider
  const { toast } = useToast()
  const { facilities: rawFacilities, loading: facilitiesLoading } = useFacilities()
  const facilities =
    rawFacilities.length > 0
      ? rawFacilities
      : hospitalId
      ? [{ id: hospitalId, name: hospitalName || 'Main Hospital' }]
      : []

  const [name, setName] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [facilityId, setFacilityId] = useState('')

  const [errors, setErrors] = useState<{
    name?: string
    specialty?: string
    phone?: string
    email?: string
    facilityId?: string
  }>({})
  const [submitting, setSubmitting] = useState(false)
  const [emailConflict, setEmailConflict] = useState(false)
  const [checkingEmail, setCheckingEmail] = useState(false)

  useEffect(() => {
    if (provider) {
      setName(provider.name || '')
      setSpecialty(provider.specialty || '')
      setPhone(provider.phone || '')
      setEmail(provider.email || '')
      setFacilityId(provider.facilityId || '')
    } else {
      setName('')
      setSpecialty('')
      setPhone('')
      setEmail('')
      setFacilityId('')
    }
    setErrors({})
    setEmailConflict(false)
    setCheckingEmail(false)
  }, [provider, open])

  const handleEmailBlur = async (emailVal: string) => {
    const trimmed = emailVal.trim()
    if (!trimmed || validateEmail(trimmed) || !hospitalId) {
      if (!trimmed) setEmailConflict(false)
      return
    }

    if (isEdit && provider && provider.email?.toLowerCase().trim() === trimmed.toLowerCase()) {
      setEmailConflict(false)
      return
    }

    setCheckingEmail(true)
    try {
      const result = await checkProviderEmailAvailable(trimmed, hospitalId)
      setEmailConflict(!result.available)
    } catch {
      setEmailConflict(false)
    } finally {
      setCheckingEmail(false)
    }
  }

  // Auto-select single facility if only one exists
  useEffect(() => {
    if (facilities.length === 1 && !facilityId) {
      setFacilityId(facilities[0].id)
    }
  }, [facilities, facilityId])

  const validate = () => {
    const newErrors: {
      name?: string
      specialty?: string
      phone?: string
      email?: string
      facilityId?: string
    } = {}

    if (!name.trim()) {
      newErrors.name = 'Name is required'
    } else if (name.trim().length < 2) {
      newErrors.name = 'Name must be at least 2 characters'
    }

    if (!specialty.trim()) {
      newErrors.specialty = 'Specialty is required'
    }

    if (!phone.trim()) {
      newErrors.phone = 'Phone is required'
    } else {
      const phoneErr = validatePhone(phone)
      if (phoneErr) newErrors.phone = phoneErr
    }

    if (!email.trim()) {
      newErrors.email = 'Email is required'
    } else {
      const emailErr = validateEmail(email)
      if (emailErr) newErrors.email = emailErr
    }

    if (!facilityId) {
      newErrors.facilityId = 'Hospital is required'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate() || !hospitalId || emailConflict || checkingEmail) return

    const formattedName = addDrPrefix(name)
    setName(formattedName)

    setSubmitting(true)
    try {
      if (isEdit && provider) {
        const originalEmail = provider.email
        await updateProvider(hospitalId, provider.id, {
          name: formattedName,
          specialty: specialty.trim(),
          phone: phone.trim(),
          email: email.trim(),
          facilityId,
        })

        // If email changed — unregister old, register new
        if (originalEmail && originalEmail.toLowerCase().trim() !== email.toLowerCase().trim()) {
          try {
            await unregisterProviderEmail(originalEmail)
            await registerProviderEmail(email.trim(), hospitalId, formattedName)
          } catch (regErr) {
            console.error('Failed to update provider email registry:', regErr)
          }
        }

        if (currentUser && userRole) {
          await writeActivityLog({
            hospitalId,
            action: 'provider.update',
            performedBy: buildPerformedBy(currentUser, userRole),
            entity: { type: 'provider', id: provider.id, label: formattedName },
            summary: `Updated provider ${formattedName}`,
          })
        }

        toast({
          title: 'Provider updated',
          description: 'Provider details have been updated successfully.',
        })
      } else {
        const newProvider = await createProvider(hospitalId, {
          name: formattedName,
          specialty: specialty.trim(),
          phone: phone.trim(),
          email: email.trim(),
          facilityId,
        })

        try {
          await registerProviderEmail(email.trim(), hospitalId, formattedName)
        } catch (regErr) {
          console.error('Failed to register provider email in registry:', regErr)
        }

        if (currentUser && userRole) {
          await writeActivityLog({
            hospitalId,
            action: 'provider.create',
            performedBy: buildPerformedBy(currentUser, userRole),
            entity: { type: 'provider', id: newProvider.id, label: formattedName },
            summary: `Added provider ${formattedName}`,
          })
        }

        toast({
          title: 'Provider added',
          description: 'New healthcare provider has been added successfully.',
        })
      }
      onOpenChange(false)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save provider.'
      toast({
        variant: 'destructive',
        title: 'Error saving provider',
        description: message,
      })
    } finally {
      setSubmitting(false)
    }
  }


  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-[480px]'>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Provider' : 'Add Provider'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className='space-y-4 pt-2'>
          <div className='space-y-1.5'>
            <Label htmlFor='provider-name'>Name</Label>
            <Input
              id='provider-name'
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder='e.g. Dr. Sarah Jenkins, MD'
              disabled={submitting}
            />
            {errors.name && (
              <p className='text-xs text-destructive'>{errors.name}</p>
            )}
          </div>

          <div className='space-y-1.5'>
            <Label htmlFor='provider-specialty'>Specialty</Label>
            <Input
              id='provider-specialty'
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder='e.g. Cardiology'
              disabled={submitting}
            />
            {errors.specialty && (
              <p className='text-xs text-destructive'>{errors.specialty}</p>
            )}
          </div>

          <div className='grid grid-cols-2 gap-4'>
            <div className='space-y-1.5'>
              <Label htmlFor='provider-phone'>Phone</Label>
              <Input
                id='provider-phone'
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder='e.g. +1 555-0145'
                disabled={submitting}
              />
              {errors.phone && (
                <p className='text-xs text-destructive'>{errors.phone}</p>
              )}
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='provider-email'>Email</Label>
              <Input
                id='provider-email'
                type='email'
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (!e.target.value.trim()) setEmailConflict(false)
                }}
                onBlur={(e) => handleEmailBlur(e.target.value)}
                placeholder='sjenkins@clinic.org'
                disabled={submitting}
              />
              {checkingEmail && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" /> Checking availability...
                </p>
              )}
              {emailConflict && !checkingEmail && (
                <p className="text-xs text-red-600">
                  This email is already registered as a provider at another hospital.
                </p>
              )}
              {errors.email && !emailConflict && !checkingEmail && (
                <p className='text-xs text-destructive'>{errors.email}</p>
              )}
            </div>
          </div>

          <div className='space-y-1.5'>
            <Label htmlFor='provider-facility'>Hospital</Label>
            <select
              id='provider-facility'
              value={facilityId}
              onChange={(e) => setFacilityId(e.target.value)}
              disabled={submitting || facilitiesLoading}
              className='flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
            >
              <option value=''>
                {facilitiesLoading
                  ? 'Loading hospitals...'
                  : facilities.length === 0
                  ? 'No hospitals registered yet'
                  : 'Select a hospital'}
              </option>
              {facilities.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.name}
                </option>
              ))}
            </select>
            {errors.facilityId && (
              <p className='text-xs text-destructive'>{errors.facilityId}</p>
            )}
          </div>

          <DialogFooter className='pt-3'>
            <Button
              type='button'
              variant='outline'
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type='submit'
              disabled={submitting || emailConflict || checkingEmail}
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : isEdit ? (
                'Save Changes'
              ) : (
                'Add Provider'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
