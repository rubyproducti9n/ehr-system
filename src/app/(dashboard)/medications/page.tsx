'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import * as XLSX from 'xlsx'
import { ref, onValue, push, update, runTransaction } from 'firebase/database'
import { db } from '@/lib/firebase'
import { useAppStore } from '@/store/useAppStore'
import { isDeveloper } from '@/lib/devAccess'
import { Medication } from '@/types/medication'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Pill,
  Upload,
  Download,
  Plus,
  Trash2,
  Search,
  ArrowUpDown,
  Loader2,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

type SortField = 'name' | 'strength' | 'form' | 'price'
type SortDir = 'asc' | 'desc'

const PAGE_SIZE = 20

export default function MedicationsPage() {
  const router = useRouter()
  const { toast } = useToast()
  const currentUser = useAppStore((state) => state.currentUser)
  const userRole = useAppStore((state) => state.userRole)
  const hospitalId = useAppStore((state) => state.hospitalId)

  const isAdmin =
    userRole === 'super_admin' ||
    userRole === 'admin' ||
    isDeveloper(currentUser, userRole)

  const [medications, setMedications] = useState<Medication[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [sortField, setSortField] = useState<SortField>('name')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [page, setPage] = useState(1)

  // Inline editing state
  const [editingCell, setEditingCell] = useState<{
    id: string
    field: 'name' | 'strength' | 'form' | 'price'
  } | null>(null)
  const [editValue, setEditValue] = useState('')

  // Add single medicine dialog
  const [addOpen, setAddOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newStrength, setNewStrength] = useState('')
  const [newForm, setNewForm] = useState('')
  const [newPrice, setNewPrice] = useState('')
  const [adding, setAdding] = useState(false)

  // Delete confirm dialog
  const [deleteTarget, setDeleteTarget] = useState<Medication | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Import dialog (3 steps)
  const [importOpen, setImportOpen] = useState(false)
  const [importStep, setImportStep] = useState<1 | 2 | 3>(1)
  const [parsedHeaders, setParsedHeaders] = useState<string[]>([])
  const [parsedRows, setParsedRows] = useState<Record<string, any>[]>([])
  const [colMap, setColMap] = useState<{
    name: string
    strength: string
    form: string
    price: string
  }>({ name: '', strength: '', form: '', price: '' })
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>('skip')
  const [importing, setImporting] = useState(false)

  useEffect(() => {
    if (currentUser && !isAdmin) {
      router.replace('/')
    }
  }, [currentUser, isAdmin, router])

  useEffect(() => {
    if (!hospitalId || !isAdmin) {
      setLoading(false)
      return
    }
    const medsRef = ref(db, `medications/${hospitalId}`)
    const unsub = onValue(
      medsRef,
      (snap) => {
        if (!snap.exists()) {
          setMedications([])
        } else {
          const val = snap.val() as Record<string, any>
          const list: Medication[] = Object.entries(val)
            .filter(([, m]) => !m?.isDeleted)
            .map(([id, m]) => ({
            id,
            name: m.name || '',
            strength: m.strength || '',
            form: m.form || '',
            price: typeof m.price === 'number' ? m.price : undefined,
            createdAt: m.createdAt || '',
            updatedAt: m.updatedAt || '',
          }))
          setMedications(list)
        }
        setLoading(false)
      },
      (err) => {
        console.error('Failed to load medications:', err)
        setLoading(false)
      }
    )
    return () => unsub()
  }, [hospitalId, isAdmin])

  const hasAnyPrice = useMemo(
    () => medications.some((m) => typeof m.price === 'number' && !Number.isNaN(m.price)),
    [medications]
  )

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = q
      ? medications.filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            (m.strength || '').toLowerCase().includes(q) ||
            (m.form || '').toLowerCase().includes(q)
        )
      : medications

    return [...filtered].sort((a, b) => {
      let cmp = 0
      if (sortField === 'price') {
        cmp = (a.price ?? -1) - (b.price ?? -1)
      } else {
        cmp = (a[sortField] || '').localeCompare(b[sortField] || '')
      }
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [medications, search, sortField, sortDir])

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginated = filteredAndSorted.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )

  if (!currentUser || !isAdmin) return null

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('asc')
    }
  }

  // Inline editing handlers
  const startEdit = (med: Medication, field: 'name' | 'strength' | 'form' | 'price') => {
    setEditingCell({ id: med.id, field })
    setEditValue(
      field === 'price'
        ? med.price !== undefined
          ? String(med.price)
          : ''
        : (med[field] || '')
    )
  }

  const cancelEdit = () => {
    setEditingCell(null)
    setEditValue('')
  }

  const saveEdit = async () => {
    if (!editingCell || !hospitalId) return
    const { id, field } = editingCell
    const target = medications.find((m) => m.id === id)
    if (!target) {
      cancelEdit()
      return
    }

    let parsedValue: string | number | null = editValue.trim()
    if (field === 'name' && !parsedValue) {
      toast({
        title: 'Name required',
        description: 'Medication name cannot be empty.',
        variant: 'destructive',
      })
      return
    }
    if (field === 'price') {
      if (parsedValue === '') {
        parsedValue = null
      } else {
        const num = Number(parsedValue)
        if (Number.isNaN(num) || num < 0) {
          toast({
            title: 'Invalid price',
            description: 'Price must be a valid non-negative number.',
            variant: 'destructive',
          })
          return
        }
        parsedValue = num
      }
    }

    const previous = [...medications]
    const now = new Date().toISOString()

    // Optimistic update
    setMedications((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              [field]: parsedValue === null ? undefined : parsedValue,
              updatedAt: now,
            }
          : m
      )
    )
    cancelEdit()

    try {
      await runTransaction(ref(db, `medications/${hospitalId}/${id}`), (current) => {
        if (!current || current.isDeleted) return current
        return {
          ...current,
          [field]: parsedValue,
          updatedAt: now,
        }
      })
    } catch (err: any) {
      setMedications(previous)
      toast({
        title: 'Update failed',
        description: err.message || 'Could not save change. Reverted.',
        variant: 'destructive',
      })
    }
  }

  // Add single medicine
  const handleAddMedicine = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!hospitalId || !newName.trim()) return

    let priceNum: number | undefined
    if (newPrice.trim()) {
      const n = Number(newPrice.trim())
      if (Number.isNaN(n) || n < 0) {
        toast({
          title: 'Invalid price',
          description: 'Please enter a valid non-negative price.',
          variant: 'destructive',
        })
        return
      }
      priceNum = n
    }

    setAdding(true)
    try {
      const now = new Date().toISOString()
      const newRef = push(ref(db, `medications/${hospitalId}`))
      await update(newRef, {
        name: newName.trim(),
        strength: newStrength.trim() || null,
        form: newForm.trim() || null,
        price: priceNum ?? null,
        createdAt: now,
        updatedAt: now,
      })
      toast({ title: 'Medication added', description: `${newName.trim()} added.` })
      setNewName('')
      setNewStrength('')
      setNewForm('')
      setNewPrice('')
      setAddOpen(false)
    } catch (err: any) {
      toast({
        title: 'Failed to add',
        description: err.message || 'Could not add medication.',
        variant: 'destructive',
      })
    } finally {
      setAdding(false)
    }
  }

  // Delete medicine
  const handleDelete = async () => {
    if (!deleteTarget || !hospitalId) return
    setDeleting(true)
    try {
      await update(ref(db, `medications/${hospitalId}/${deleteTarget.id}`), {
        isDeleted: true,
        deletedAt: new Date().toISOString(),
        deletedBy: currentUser?.uid || null,
      })
      toast({ title: 'Deleted', description: `${deleteTarget.name} removed.` })
      setDeleteTarget(null)
    } catch (err: any) {
      toast({
        title: 'Delete failed',
        description: err.message || 'Could not delete medication.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  // Export .xlsx / .csv
  const handleExport = (format: 'xlsx' | 'csv') => {
    const rows = filteredAndSorted.map((m) => ({
      Name: m.name,
      Strength: m.strength || '',
      Form: m.form || '',
      Price: m.price ?? '',
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Medications')
    XLSX.writeFile(wb, `medications.${format}`)
  }

  const handleDownloadTemplate = () => {
    const sample = [
      { Name: 'Paracetamol', Strength: '500mg', Form: 'Tab', Price: 2.5 },
      { Name: 'Amoxicillin', Strength: '250mg', Form: 'Cap', Price: 8.0 },
      { Name: 'Azithromycin', Strength: '200mg/5ml', Form: 'Syrup', Price: 45.0 },
    ]
    const ws = XLSX.utils.json_to_sheet(sample)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Template')
    XLSX.writeFile(wb, 'medications-template.csv')
  }

  // Import: Step 1 file parse
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'File too large',
        description: 'Please upload a file smaller than 5 MB.',
        variant: 'destructive',
      })
      return
    }
    try {
      const buf = await file.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array' })
      const sheetName = wb.SheetNames[0]
      const ws = wb.Sheets[sheetName]
      const json = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' })
      if (json.length > 2000) {
        toast({
          title: 'Too many rows',
          description: 'Please limit imports to 2,000 rows per file.',
          variant: 'destructive',
        })
        return
      }
      if (json.length === 0) {
        toast({
          title: 'Empty file',
          description: 'No rows found in the uploaded file.',
          variant: 'destructive',
        })
        return
      }
      const headers = Object.keys(json[0])
      setParsedHeaders(headers)
      setParsedRows(json)

      // Auto-guess column mapping
      const findCol = (candidates: string[]) =>
        headers.find((h) => candidates.some((c) => h.toLowerCase().includes(c))) || ''

      setColMap({
        name: findCol(['name', 'medicine', 'drug', 'medication']),
        strength: findCol(['strength', 'dose', 'mg', 'power']),
        form: findCol(['form', 'type', 'dosage']),
        price: findCol(['price', 'rate', 'mrp', 'cost']),
      })
      setImportStep(1)
    } catch (err: any) {
      toast({
        title: 'Parse error',
        description: err.message || 'Could not parse file.',
        variant: 'destructive',
      })
    }
  }

  // Validation summary for Step 3
  const validationSummary = useMemo(() => {
    if (!colMap.name) {
      return { valid: [], missingNames: parsedRows.length, invalidPrices: 0, duplicates: 0 }
    }
    const existingByName = new Map(
      medications.map((m) => [m.name.trim().toLowerCase(), m])
    )
    let missingNames = 0
    let invalidPrices = 0
    let duplicates = 0
    const valid: Array<{
      name: string
      strength?: string
      form?: string
      price?: number
      existingId?: string
    }> = []

    for (const row of parsedRows) {
      const name = String(row[colMap.name] ?? '').trim()
      if (!name) {
        missingNames++
        continue
      }
      let price: number | undefined
      if (colMap.price && String(row[colMap.price] ?? '').trim() !== '') {
        const n = Number(row[colMap.price])
        if (Number.isNaN(n) || n < 0) {
          invalidPrices++
          continue
        }
        price = n
      }
      const existing = existingByName.get(name.toLowerCase())
      if (existing) {
        duplicates++
      }
      valid.push({
        name,
        strength: colMap.strength ? String(row[colMap.strength] ?? '').trim() || undefined : undefined,
        form: colMap.form ? String(row[colMap.form] ?? '').trim() || undefined : undefined,
        price,
        existingId: existing?.id,
      })
    }
    return { valid, missingNames, invalidPrices, duplicates }
  }, [parsedRows, colMap, medications])

  const handleConfirmImport = async () => {
    if (!hospitalId) return
    setImporting(true)
    try {
      const now = new Date().toISOString()
      const updates: Record<string, any> = {}
      let count = 0

      for (const item of validationSummary.valid) {
        if (item.existingId) {
          if (duplicateMode === 'skip') continue
          updates[`${item.existingId}/name`] = item.name
          updates[`${item.existingId}/strength`] = item.strength ?? null
          updates[`${item.existingId}/form`] = item.form ?? null
          updates[`${item.existingId}/price`] = item.price ?? null
          updates[`${item.existingId}/updatedAt`] = now
          count++
        } else {
          const newKey = push(ref(db, `medications/${hospitalId}`)).key || `med_${Date.now()}_${count}`
          updates[`${newKey}/name`] = item.name
          updates[`${newKey}/strength`] = item.strength ?? null
          updates[`${newKey}/form`] = item.form ?? null
          updates[`${newKey}/price`] = item.price ?? null
          updates[`${newKey}/createdAt`] = now
          updates[`${newKey}/updatedAt`] = now
          count++
        }
      }

      if (Object.keys(updates).length > 0) {
        await update(ref(db, `medications/${hospitalId}`), updates)
      }

      toast({
        title: 'Import complete',
        description: `${count} medication(s) imported.`,
      })
      setImportOpen(false)
      setParsedRows([])
      setParsedHeaders([])
      setImportStep(1)
    } catch (err: any) {
      toast({
        title: 'Import failed',
        description: err.message || 'Could not import medications.',
        variant: 'destructive',
      })
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Pill className="h-6 w-6 text-primary" />
            Medications
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage your hospital medication catalog for prescription autocomplete and billing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setImportOpen(true)} className="gap-1.5">
            <Upload className="h-4 w-4" />
            Import Excel/CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport('xlsx')}
            disabled={medications.length === 0}
            className="gap-1.5"
          >
            <Download className="h-4 w-4" />
            .xlsx
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport('csv')}
            disabled={medications.length === 0}
            className="gap-1.5"
          >
            <Download className="h-4 w-4" />
            .csv
          </Button>
          <Button size="sm" onClick={() => setAddOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Add Medicine
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search medications..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(1)
          }}
          className="pl-9"
        />
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : medications.length === 0 ? (
        <div className="border rounded-xl p-12 text-center space-y-3 bg-card">
          <FileSpreadsheet className="h-10 w-10 mx-auto text-muted-foreground" />
          <h3 className="font-semibold text-lg">No medications yet</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Import your medication list from Excel/CSV or add medicines one by one.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Button onClick={() => setImportOpen(true)} className="gap-1.5">
              <Upload className="h-4 w-4" />
              Import Excel/CSV
            </Button>
            <Button variant="outline" onClick={() => setAddOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Add Medicine
            </Button>
          </div>
        </div>
      ) : (
        <div className="border rounded-xl bg-card overflow-hidden">
          <div className="max-h-[600px] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10 shadow-xs">
                <TableRow>
                  <TableHead>
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="flex items-center gap-1 font-semibold"
                    >
                      Name <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      onClick={() => toggleSort('strength')}
                      className="flex items-center gap-1 font-semibold"
                    >
                      Strength <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      onClick={() => toggleSort('form')}
                      className="flex items-center gap-1 font-semibold"
                    >
                      Form <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                  </TableHead>
                  {hasAnyPrice && (
                    <TableHead>
                      <button
                        type="button"
                        onClick={() => toggleSort('price')}
                        className="flex items-center gap-1 font-semibold"
                      >
                        Price <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </TableHead>
                  )}
                  <TableHead className="w-16 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map((med) => (
                  <TableRow key={med.id}>
                    {(['name', 'strength', 'form'] as const).map((field) => {
                      const isEditing =
                        editingCell?.id === med.id && editingCell?.field === field
                      return (
                        <TableCell
                          key={field}
                          onClick={() => !isEditing && startEdit(med, field)}
                          className="cursor-pointer hover:bg-muted/50"
                        >
                          {isEditing ? (
                            <Input
                              autoFocus
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') saveEdit()
                                if (e.key === 'Escape') cancelEdit()
                              }}
                              onBlur={saveEdit}
                              className="h-7 text-xs"
                            />
                          ) : (
                            <span className={!med[field] ? 'text-muted-foreground' : ''}>
                              {med[field] || '—'}
                            </span>
                          )}
                        </TableCell>
                      )
                    })}
                    {hasAnyPrice && (
                      <TableCell
                        onClick={() =>
                          !(editingCell?.id === med.id && editingCell?.field === 'price') &&
                          startEdit(med, 'price')
                        }
                        className="cursor-pointer hover:bg-muted/50"
                      >
                        {editingCell?.id === med.id && editingCell?.field === 'price' ? (
                          <Input
                            autoFocus
                            type="number"
                            step="0.01"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveEdit()
                              if (e.key === 'Escape') cancelEdit()
                            }}
                            onBlur={saveEdit}
                            className="h-7 text-xs w-24"
                          />
                        ) : (
                          <span>{med.price !== undefined ? med.price : '—'}</span>
                        )}
                      </TableCell>
                    )}
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteTarget(med)}
                        className="h-7 w-7 text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-4 py-3 border-t text-xs text-muted-foreground">
            <span>
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(currentPage * PAGE_SIZE, filteredAndSorted.length)} of{' '}
              {filteredAndSorted.length}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="px-2">
                Page {currentPage} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Add Medicine Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Medicine</DialogTitle>
            <DialogDescription>Add a single medication to your hospital catalog.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddMedicine} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="add-med-name">Name *</Label>
              <Input
                id="add-med-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="add-med-strength">Strength (optional)</Label>
              <Input
                id="add-med-strength"
                value={newStrength}
                onChange={(e) => setNewStrength(e.target.value)}
                placeholder="500mg"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="add-med-form">Form (optional)</Label>
              <Input
                id="add-med-form"
                value={newForm}
                onChange={(e) => setNewForm(e.target.value)}
                placeholder="Tab / Cap / Syrup / Inj"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="add-med-price">Price (optional)</Label>
              <Input
                id="add-med-price"
                type="number"
                step="0.01"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={adding}>
                {adding && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Add
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Medication</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deleteTarget?.name}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 3-Step Import Dialog */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Import Medications (Step {importStep} of 3)</DialogTitle>
            <DialogDescription>
              Upload an .xlsx, .xls, or .csv file.{' '}
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="underline text-primary font-medium"
              >
                Download sample template
              </button>
            </DialogDescription>
          </DialogHeader>

          {importStep === 1 && (
            <div className="space-y-4">
              <Input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} />
              {parsedRows.length > 0 && (
                <div className="max-h-56 overflow-auto border rounded-md text-xs">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {parsedHeaders.map((h) => (
                          <TableHead key={h}>{h}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parsedRows.slice(0, 5).map((r, idx) => (
                        <TableRow key={idx}>
                          {parsedHeaders.map((h) => (
                            <TableCell key={h}>{String(r[h] ?? '')}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
              <DialogFooter>
                <Button variant="outline" onClick={() => setImportOpen(false)}>
                  Cancel
                </Button>
                <Button disabled={parsedRows.length === 0} onClick={() => setImportStep(2)}>
                  Next: Map Columns
                </Button>
              </DialogFooter>
            </div>
          )}

          {importStep === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {(['name', 'strength', 'form', 'price'] as const).map((field) => (
                  <div key={field} className="space-y-1">
                    <Label className="capitalize text-xs">
                      {field} {field === 'name' ? '*' : '(optional)'}
                    </Label>
                    <select
                      value={colMap[field]}
                      onChange={(e) => setColMap({ ...colMap, [field]: e.target.value })}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs"
                    >
                      <option value="">-- Not mapped --</option>
                      {parsedHeaders.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setImportStep(1)}>
                  Back
                </Button>
                <Button disabled={!colMap.name} onClick={() => setImportStep(3)}>
                  Next: Validate
                </Button>
              </DialogFooter>
            </div>
          )}

          {importStep === 3 && (
            <div className="space-y-4 text-sm">
              <div className="rounded-lg border p-3 space-y-1 bg-muted/40 text-xs">
                <div>Valid rows ready: <strong>{validationSummary.valid.length}</strong></div>
                <div>Missing names (skipped): <strong>{validationSummary.missingNames}</strong></div>
                <div>Invalid prices (skipped): <strong>{validationSummary.invalidPrices}</strong></div>
                <div>Duplicates found: <strong>{validationSummary.duplicates}</strong></div>
              </div>

              {validationSummary.duplicates > 0 && (
                <div className="space-y-1">
                  <Label className="text-xs">Duplicate Handling</Label>
                  <select
                    value={duplicateMode}
                    onChange={(e) => setDuplicateMode(e.target.value as 'skip' | 'update')}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs"
                  >
                    <option value="skip">Skip duplicates</option>
                    <option value="update">Update existing by name</option>
                  </select>
                </div>
              )}

              <DialogFooter>
                <Button variant="outline" onClick={() => setImportStep(2)}>
                  Back
                </Button>
                <Button
                  onClick={handleConfirmImport}
                  disabled={importing || validationSummary.valid.length === 0}
                >
                  {importing && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                  Import Medications
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
