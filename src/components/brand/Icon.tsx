import React from 'react'
import { ICON_DATA } from './iconData'
import { cn } from '@/lib/utils'

export type IconName = keyof typeof ICON_DATA

interface IconProps {
  name: IconName
  size?: 14 | 16 | 20 | 24 | 32
  className?: string
  style?: React.CSSProperties
}

export function Icon({ name, size = 20, className, style }: IconProps) {
  const icon = ICON_DATA[name]
  if (!icon) return null

  return (
    <svg
      viewBox={icon.viewBox}
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={cn('inline-block shrink-0', className)}
      style={style}
    >
      <path d={icon.d} />
    </svg>
  )
}
