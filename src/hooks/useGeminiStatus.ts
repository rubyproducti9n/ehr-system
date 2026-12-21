'use client'

import { useState, useEffect, useCallback } from 'react'
import { auth } from '@/lib/firebase'

export interface GeminiStatus {
  status: 'checking' | 'online' | 'offline' | 'key-missing'
  configured: boolean
  keyPreview: string | null
  model: string | null
  supportedModels?: string[]
  refetch?: () => Promise<void>
}

export function useGeminiStatus(
  userEmail?: string | null,
  userRole?: string | null,
  hospitalId?: string | null
): GeminiStatus {
  const [geminiState, setGeminiState] = useState<Omit<GeminiStatus, 'refetch'>>({
    status: 'checking',
    configured: false,
    keyPreview: null,
    model: null,
    supportedModels: [],
  })

  const checkStatus = useCallback(async () => {
    if (!userEmail) {
      setGeminiState({
        status: 'offline',
        configured: false,
        keyPreview: null,
        model: null,
        supportedModels: [],
      })
      return
    }

    try {
      const headers: Record<string, string> = {
        'x-user-email': userEmail,
        'x-hospital-id': hospitalId ?? '',
      }
      const token = await auth.currentUser?.getIdToken()
      if (token) {
        headers['Authorization'] = `Bearer ${token}`
      }
      if (userRole) {
        headers['x-user-role'] = userRole
      }

      const res = await fetch('/api/dev/gemini/status', {
        method: 'GET',
        headers,
        cache: 'no-store',
      })

      if (!res.ok) {
        setGeminiState({
          status: 'key-missing',
          configured: false,
          keyPreview: null,
          model: null,
          supportedModels: [],
        })
        return
      }

      const data = await res.json()
      if (data.configured) {
        setGeminiState({
          status: 'online',
          configured: true,
          keyPreview: data.key_preview ?? null,
          model: data.model ?? null,
          supportedModels: data.supported_models ?? [],
        })
      } else {
        setGeminiState({
          status: 'key-missing',
          configured: false,
          keyPreview: null,
          model: data.model ?? null,
          supportedModels: data.supported_models ?? [],
        })
      }
    } catch {
      setGeminiState({
        status: 'key-missing',
        configured: false,
        keyPreview: null,
        model: null,
        supportedModels: [],
      })
    }
  }, [userEmail, userRole])

  useEffect(() => {
    if (!userEmail) {
      setGeminiState({
        status: 'offline',
        configured: false,
        keyPreview: null,
        model: null,
        supportedModels: [],
      })
      return
    }

    checkStatus()
    const interval = setInterval(checkStatus, 30_000)

    return () => clearInterval(interval)
  }, [checkStatus, userEmail, userRole])

  return {
    ...geminiState,
    refetch: checkStatus,
  }
}
