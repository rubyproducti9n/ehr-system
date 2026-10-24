'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import {
  Edit,
  Trash2,
  ChevronDown,
  Loader2,
  Calendar,
} from 'lucide-react'
import { Encounter } from '@/types'
import { updateEncounter, deleteEncounter } from '@/lib/services/encounterService'
import { writeActivityLog, buildPerformedBy } from '@/lib/services/activityLogService'
import { useProviders } from '@/hooks/useProviders'
import { formatDate, cn } from '@/lib/utils'
import { useToast } from '@/hooks/use-toast'
import { useAppStore } from '@/store/useAppStore'
import { TranscriptionPanel } from './TranscriptionPanel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { parseVisitSummary } from '@/lib/parseSummary'

interface EncounterCardProps {
  encounter: Encounter
  patientId: string
  onDeleted?: () => void
}

function toDateInputValue(isoDate: string | null | undefined): string {
  if (!isoDate) return ''
  try {
    const d = new Date(isoDate)
    if (isNaN(d.getTime())) return ''
    return d.toISOString().split('T')[0]
  } catch {
    return ''
  }
}

function parseKeyValueLines(body: string): { key: string; value: string }[] {
  return body
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const colonIndex = line.indexOf(':')
      if (colonIndex === -1) {
        return { key: line, value: '' }
      }
      return {
        key: line.slice(0, colonIndex).trim(),
        value: line.slice(colonIndex + 1).trim(),
      }
    })
}

export function EncounterCard({
  encounter,
  patientId,
  onDeleted,
}: EncounterCardProps) {
  const { providers, loading: providersLoading } = useProviders()
  const { toast } = useToast()
  const isFeatureVisible = useAppStore((state) => state.isFeatureVisible)
  const showLiveTranscription = isFeatureVisible('live_transcription')

  const [expanded, setExpanded] = useState(false)
  const [mode, setMode] = useState<'read' | 'edit'>('read')
  const [showTranscript, setShowTranscript] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [discardConfirm, setDiscardConfirm] = useState(false)

  // Edit form state
  const [visitDate, setVisitDate] = useState('')
  const [providerId, setProviderId] = useState('')
  const [summary, setSummary] = useState('')
  const [transcript, setTranscript] = useState('')

  const [userHasManuallyEdited, setUserHasManuallyEdited] = useState(false)
  const lastAutoText = useRef('')

  const [errors, setErrors] = useState<{
    visitDate?: string
    providerId?: string
    summary?: string
  }>({})
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Pre-fill on mount / encounter change
  useEffect(() => {
    if (encounter) {
      setVisitDate(toDateInputValue(encounter.visitDate))
      setProviderId(encounter.providerId || '')
      setSummary(encounter.summary || '')
      setTranscript(encounter.transcript || '')
    }
    setErrors({})
    setDiscardConfirm(false)
    setDeleteConfirm(false)
    setUserHasManuallyEdited(false)
    lastAutoText.current = ''
  }, [encounter, mode])

  // Track if edit form was modified
  const isDirty = useMemo(() => {
    return (
      visitDate !== toDateInputValue(encounter.visitDate) ||
      providerId !== (encounter.providerId || '') ||
      summary !== (encounter.summary || '') ||
      transcript !== (encounter.transcript || '')
    )
  }, [visitDate, providerId, summary, transcript, encounter])

  const providerMap = useMemo(() => {
    const map = new Map<string, string>()
    providers.forEach((p) => map.set(p.id, p.name))
    return map
  }, [providers])

  const doctorName = encounter.providerName
    ? encounter.providerName
    : encounter.providerId
    ? providerMap.get(encounter.providerId) || 'Doctor'
    : 'Doctor'

  const formattedDoctorName = doctorName.toLowerCase().startsWith('dr')
    ? doctorName
    : `Dr. ${doctorName}`

  const handleCancelEdit = () => {
    if (isDirty) {
      setDiscardConfirm(true)
    } else {
      setMode('read')
    }
  }

  const handleConfirmDiscard = () => {
    setDiscardConfirm(false)
    setMode('read')
  }

  const validate = () => {
    const newErrors: {
      visitDate?: string
      providerId?: string
      summary?: string
    } = {}

    if (!visitDate) {
      newErrors.visitDate = 'Visit date is required'
    } else {
      const selected = new Date(visitDate)
      const now = new Date()
      now.setHours(23, 59, 59, 999)
      if (selected > now) {
        newErrors.visitDate = 'Visit date cannot be in the future'
      }
    }

    if (!providerId) {
      newErrors.providerId = 'Attending provider is required'
    }

    if (!summary.trim()) {
      newErrors.summary = 'Visit summary is required'
    } else if (summary.trim().length < 10) {
      newErrors.summary = 'Visit summary must be at least 10 characters'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const hospitalId = useAppStore((state) => state.hospitalId)
  const currentUser = useAppStore((state) => state.currentUser)
  const userRole = useAppStore((state) => state.userRole)

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    if (!hospitalId) return

    setSaving(true)
    try {
      await updateEncounter(hospitalId, patientId, encounter.id, {
        visitDate: new Date(visitDate).toISOString(),
        providerId,
        summary: summary.trim(),
        transcript: transcript.trim(),
      })

      if (currentUser && userRole) {
        await writeActivityLog({
          hospitalId,
          action: 'encounter.update',
          performedBy: buildPerformedBy(currentUser, userRole),
          entity: {
            type: 'encounter',
            id: encounter.id,
            label: `Encounter (${formatDate(encounter.visitDate)})`,
          },
          summary: `Updated encounter notes for visit on ${formatDate(encounter.visitDate)}`,
        })
      }

      toast({
        title: 'Encounter updated',
        description: 'Encounter notes have been saved.',
      })

      setMode('read')
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: err?.message || 'Error occurred while updating encounter.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!hospitalId) return
    setDeleting(true)
    try {
      await deleteEncounter(hospitalId, patientId, encounter.id)

      if (currentUser && userRole) {
        await writeActivityLog({
          hospitalId,
          action: 'encounter.delete',
          performedBy: buildPerformedBy(currentUser, userRole),
          entity: {
            type: 'encounter',
            id: encounter.id,
            label: `Encounter (${formatDate(encounter.visitDate)})`,
          },
          summary: `Deleted encounter record from ${formatDate(encounter.visitDate)}`,
        })
      }

      toast({
        title: 'Encounter deleted',
        description: 'The encounter record has been permanently removed.',
      })
      if (onDeleted) onDeleted()
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Delete Failed',
        description: err?.message || 'Error occurred while removing encounter.',
      })
      setDeleting(false)
    }
  }

  // ================= READ MODE (COLLAPSIBLE) =================
  if (mode === 'read') {
    const summaryText = (encounter as any).visitSummary ?? encounter.summary ?? ''
    const parsedSections = parseVisitSummary(summaryText)
    const isFallbackOnly =
      parsedSections.length === 1 && parsedSections[0].heading === 'Visit Notes'

    return (
      <div className='rounded-lg border bg-card shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-colors overflow-hidden'>
        {/* Collapsed Header Row (always visible, toggles expansion on click) */}
        <div
          role='button'
          tabIndex={0}
          onClick={() => setExpanded((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setExpanded((prev) => !prev)
            }
          }}
          className='flex items-center justify-between gap-4 p-4 cursor-pointer select-none hover:bg-muted/30 transition-colors'
        >
          {/* Left: Visit Date */}
          <div className='flex items-center gap-2 min-w-0 flex-shrink-0'>
            <Calendar className='h-4 w-4 text-muted-foreground flex-shrink-0' />
            <span className='text-sm font-semibold text-foreground whitespace-nowrap'>
              {formatDate(encounter.visitDate)}
            </span>
          </div>

          {/* Middle: Provider Name */}
          <div className='flex-1 text-center min-w-0 px-2'>
            <span className='text-sm font-medium text-foreground truncate block'>
              {formattedDoctorName}
            </span>
          </div>

          {/* Right: Actions + Chevron */}
          <div className='flex items-center gap-1.5 flex-shrink-0'>
            {deleteConfirm ? (
              <div
                className='flex items-center gap-2 bg-destructive/10 border border-destructive/20 px-2.5 py-1 rounded-md'
                onClick={(e) => e.stopPropagation()}
              >
                <span className='text-xs font-medium text-destructive'>
                  Confirm delete?
                </span>
                <Button
                  size='sm'
                  variant='destructive'
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className='h-6 px-2 text-xs'
                >
                  {deleting ? (
                    <Loader2 className='h-3 w-3 animate-spin' />
                  ) : (
                    'Yes'
                  )}
                </Button>
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => setDeleteConfirm(false)}
                  disabled={deleting}
                  className='h-6 px-2 text-xs'
                >
                  No
                </Button>
              </div>
            ) : (
              <div
                className='flex items-center gap-1'
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  onClick={() => setMode('edit')}
                  className='h-8 w-8 text-muted-foreground hover:text-foreground'
                  title='Edit Encounter'
                >
                  <Edit className='h-4 w-4' />
                </Button>
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  onClick={() => setDeleteConfirm(true)}
                  className='h-8 w-8 text-muted-foreground hover:text-destructive'
                  title='Delete Encounter'
                >
                  <Trash2 className='h-4 w-4' />
                </Button>
              </div>
            )}

            <ChevronDown
              className={cn(
                'h-4 w-4 text-muted-foreground transition-transform duration-200 ml-1',
                expanded && 'rotate-180'
              )}
            />
          </div>
        </div>

        {/* Collapsible Content Area */}
        <div
          className={cn(
            'transition-all duration-200 overflow-hidden',
            expanded ? 'max-h-[500px] border-t overflow-y-auto' : 'max-h-0'
          )}
        >
          <div className='px-4 pb-4 pt-2 space-y-3'>
            {/* Parsed Summary Content */}
            {!summaryText.trim() ? (
              <p className='text-sm text-muted-foreground italic'>
                No summary recorded.
              </p>
            ) : isFallbackOnly ? (
              <p className='text-sm text-foreground leading-relaxed whitespace-pre-line'>
                {parsedSections[0].body}
              </p>
            ) : (
              <div>
                {parsedSections.map((sec, idx) => (
                  <div key={idx}>
                    {idx > 0 && <Separator className='my-3' />}
                    {sec.isKeyValue ? (
                      <div>
                        <h5 className='text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1'>
                          {sec.heading}
                        </h5>
                        <div className='grid grid-cols-2 gap-x-4 gap-y-1'>
                          {parseKeyValueLines(sec.body).map((pair, pIdx) => (
                            <div
                              key={pIdx}
                              className='flex items-baseline gap-1.5 min-w-0'
                            >
                              <span className='font-medium text-muted-foreground text-xs shrink-0'>
                                {pair.key}:
                              </span>
                              <span className='text-sm text-foreground break-words'>
                                {pair.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <h5 className='text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-1'>
                          {sec.heading}
                        </h5>
                        <p className='text-sm text-foreground leading-relaxed whitespace-pre-line'>
                          {sec.body}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Nested Transcript Disclosure */}
            {encounter.transcript && encounter.transcript.trim().length > 0 && (
              <div className='pt-2'>
                <Separator className='mb-3' />
                <Button
                  type='button'
                  variant='ghost'
                  size='sm'
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowTranscript((prev) => !prev)
                  }}
                  className='h-7 px-2 text-xs text-muted-foreground hover:text-foreground gap-1.5'
                >
                  <span>Transcript {showTranscript ? '▴' : '▾'}</span>
                </Button>

                {showTranscript && (
                  <div className='mt-2 rounded-md bg-muted/40 p-3 font-mono text-xs text-foreground/90 whitespace-pre-wrap leading-relaxed border border-border/50'>
                    {encounter.transcript}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // ================= EDIT MODE (INLINE) =================
  return (
    <div className='rounded-lg border-2 border-primary/40 bg-card p-5 shadow-md space-y-4'>
      {/* Header: Editing label + Save / Cancel */}
      <div className='flex items-center justify-between gap-2 border-b pb-3'>
        <span className='text-sm text-muted-foreground italic font-medium'>
          Editing encounter
        </span>

        <div>
          {discardConfirm ? (
            <div className='flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-md'>
              <span className='text-xs font-medium text-amber-700 dark:text-amber-400'>
                Discard changes?
              </span>
              <Button
                size='sm'
                variant='destructive'
                onClick={handleConfirmDiscard}
                className='h-6 px-2 text-xs'
              >
                Yes
              </Button>
              <Button
                size='sm'
                variant='outline'
                onClick={() => setDiscardConfirm(false)}
                className='h-6 px-2 text-xs'
              >
                No
              </Button>
            </div>
          ) : (
            <div className='flex items-center gap-2'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={handleCancelEdit}
                disabled={saving}
                className='h-8 text-xs'
              >
                Cancel
              </Button>
              <Button
                type='button'
                size='sm'
                onClick={handleSaveEdit}
                disabled={saving}
                className='h-8 text-xs'
              >
                {saving ? (
                  <>
                    <Loader2 className='mr-1.5 h-3.5 w-3.5 animate-spin' />
                    Saving...
                  </>
                ) : (
                  'Save'
                )}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Edit Form Body */}
      <form onSubmit={handleSaveEdit} className='space-y-4 pt-1'>
        <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
          <div className='space-y-1.5'>
            <Label htmlFor={'edit-visitDate-' + encounter.id}>
              Visit Date <span className='text-destructive'>*</span>
            </Label>
            <Input
              id={'edit-visitDate-' + encounter.id}
              type='date'
              min='1900-01-01'
              max='2100-12-31'
              value={visitDate}
              onChange={(e) => setVisitDate(e.target.value)}
              disabled={saving}
            />
            {errors.visitDate && (
              <p className='text-xs text-destructive'>{errors.visitDate}</p>
            )}
          </div>

          <div className='space-y-1.5'>
            <Label htmlFor={'edit-provider-' + encounter.id}>
              Provider <span className='text-destructive'>*</span>
            </Label>
            <select
              id={'edit-provider-' + encounter.id}
              value={providerId}
              onChange={(e) => setProviderId(e.target.value)}
              disabled={saving || providersLoading}
              className='flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
            >
              <option value=''>
                {providersLoading
                  ? 'Loading providers...'
                  : providers.length === 0
                  ? 'No providers found'
                  : 'Select a provider'}
              </option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.specialty})
                </option>
              ))}
            </select>
            {errors.providerId && (
              <p className='text-xs text-destructive'>{errors.providerId}</p>
            )}
          </div>
        </div>

        <div className='space-y-1.5'>
          <Label htmlFor={'edit-summary-' + encounter.id}>
            Visit Summary <span className='text-destructive'>*</span>
          </Label>
          <textarea
            id={'edit-summary-' + encounter.id}
            rows={5}
            placeholder='Describe the visit, findings, and plan...'
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            disabled={saving}
            className='flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
          />
          {errors.summary && (
            <p className='text-xs text-destructive'>{errors.summary}</p>
          )}
        </div>

        <div className='space-y-2'>
          <div className='flex items-center justify-between'>
            <Label htmlFor={'edit-transcript-' + encounter.id}>Transcript</Label>
            {userHasManuallyEdited && (
              <Button
                type='button'
                variant='link'
                size='sm'
                onClick={() => {
                  setUserHasManuallyEdited(false)
                  if (lastAutoText.current) {
                    setTranscript(lastAutoText.current)
                  }
                }}
                className='h-auto p-0 text-xs text-primary font-medium'
              >
                Resume auto-fill
              </Button>
            )}
          </div>

          {showLiveTranscription && (
            <TranscriptionPanel
              onTranscriptUpdate={(text) => {
                if (!userHasManuallyEdited) {
                  lastAutoText.current = text
                  setTranscript(text)
                }
              }}
              disabled={!showLiveTranscription}
              patientId={patientId}
            />
          )}

          <div className='space-y-1'>
            <textarea
              id={'edit-transcript-' + encounter.id}
              rows={4}
              placeholder='Type or record the visit transcript...'
              value={transcript}
              onChange={(e) => {
                setTranscript(e.target.value)
                if (e.target.value !== lastAutoText.current) {
                  setUserHasManuallyEdited(true)
                }
              }}
              disabled={saving}
              className='flex min-h-[90px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
            />
            <p className='text-xs text-muted-foreground italic'>
              Type manually or use live transcription above
            </p>
          </div>
        </div>
      </form>
    </div>
  )
}
