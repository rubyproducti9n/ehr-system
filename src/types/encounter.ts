export interface Encounter {
  id: string
  patientId: string
  visitDate: string
  providerId?: string
  providerName: string
  providerUid: string
  summary: string
  visitSummary?: string
  transcript: string      // free text, populated by AI in Phase 2
  createdAt: string
  updatedAt: string
}
