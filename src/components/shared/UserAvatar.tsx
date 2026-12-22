'use client'

import React from 'react'
import { cn } from '@/lib/utils'

export interface AvatarColorPair {
  light: string
  dark: string
}

// 12 calm, desaturated pastel pairs (WCAG AA >= 4.5:1)
export const AVATAR_PALETTE: AvatarColorPair[] = [
  {
    light: 'bg-[#DDE7F5] text-[#2F4A73]',
    dark: 'dark:bg-[#1E2E47] dark:text-[#C5D8F2]',
  },
  {
    light: 'bg-[#DCEFE6] text-[#2C5C45]',
    dark: 'dark:bg-[#1B382A] dark:text-[#BEE5D2]',
  },
  {
    light: 'bg-[#F3E3D6] text-[#7A4A26]',
    dark: 'dark:bg-[#3F2817] dark:text-[#F0D2BA]',
  },
  {
    light: 'bg-[#F2DFE3] text-[#7A3B4A]',
    dark: 'dark:bg-[#3F1E27] dark:text-[#F0C6D0]',
  },
  {
    light: 'bg-[#D9EEF0] text-[#26595F]',
    dark: 'dark:bg-[#17363A] dark:text-[#BCE4E8]',
  },
  {
    light: 'bg-[#EFEBD3] text-[#6B5F1F]',
    dark: 'dark:bg-[#383214] dark:text-[#EAE2B5]',
  },
  {
    light: 'bg-[#E3E6EE] text-[#3F4A63]',
    dark: 'dark:bg-[#242A38] dark:text-[#CBD2E3]',
  },
  {
    light: 'bg-[#F0E1EC] text-[#703A62]',
    dark: 'dark:bg-[#3A1D33] dark:text-[#ECC8E2]',
  },
  {
    light: 'bg-[#E0EDDA] text-[#3F5F2B]',
    dark: 'dark:bg-[#223519] dark:text-[#C7E3B9]',
  },
  {
    light: 'bg-[#DAE4EE] text-[#34506B]',
    dark: 'dark:bg-[#1D2C3B] dark:text-[#C2D6EA]',
  },
  {
    light: 'bg-[#E6ECEB] text-[#33524E]',
    dark: 'dark:bg-[#1D302E] dark:text-[#C3DCD9]',
  },
  {
    light: 'bg-[#EAE6DF] text-[#574E3E]',
    dark: 'dark:bg-[#302B22] dark:text-[#DFD8CC]',
  },
]

export function getAvatarColorIndex(userId?: string | null): number {
  if (!userId) return 0
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0
  }
  return hash % AVATAR_PALETTE.length
}

export function getUserInitials(name?: string | null, email?: string | null): string {
  const cleaned = (name ?? '').trim()
  if (cleaned) {
    const parts = cleaned.split(/\s+/)
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return parts[0].slice(0, 2).toUpperCase()
  }
  const emailClean = (email ?? '').trim()
  if (emailClean) return emailClean[0].toUpperCase()
  return '?'
}

const SIZE_CLASSES = {
  xs: 'h-4 w-4 text-[9px]',
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-10 w-10 text-xs',
} as const

export interface UserAvatarProps {
  name?: string | null
  email?: string | null
  userId?: string | null
  size?: keyof typeof SIZE_CLASSES
  badge?: React.ReactNode
  className?: string
}

export function UserAvatar({
  name,
  email,
  userId,
  size = 'md',
  badge,
  className,
}: UserAvatarProps) {
  const color = AVATAR_PALETTE[getAvatarColorIndex(userId || name || email)]
  const initials = getUserInitials(name, email)

  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={cn(
          'flex items-center justify-center rounded-full font-semibold select-none',
          SIZE_CLASSES[size],
          color.light,
          color.dark,
          className
        )}
      >
        {initials}
      </div>
      {badge}
    </div>
  )
}
