import React from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'

/* Icon slot placeholder — no icons rendered yet */
export function IconSlot({ name, className }: { name: string; className?: string }) {
  return (
    <span
      data-icon={name}
      aria-hidden="true"
      className={cn('inline-block h-4 w-4 shrink-0', className)}
    />
  )
}

/* Section wrapper: 8px scale, clamp(4.5rem, 9vw, 8rem) vertical padding, 1200px container */
interface BrandSectionProps extends React.HTMLAttributes<HTMLElement> {
  surface?: 'paper' | 'paper-2' | 'cypress' | 'hero'
}

export function BrandSection({
  surface = 'paper',
  className,
  children,
  ...props
}: BrandSectionProps) {
  const bgStyle: React.CSSProperties =
    surface === 'paper-2'
      ? { backgroundColor: 'var(--paper-2)', color: 'var(--ink)' }
      : surface === 'cypress'
      ? { backgroundColor: 'var(--cypress)', color: 'var(--paper)' }
      : surface === 'hero'
      ? { color: 'var(--ink)' }
      : { backgroundColor: 'var(--paper)', color: 'var(--ink)' }

  return (
    <section
      style={{
        paddingTop: 'clamp(4.5rem, 9vw, 8rem)',
        paddingBottom: 'clamp(4.5rem, 9vw, 8rem)',
        ...bgStyle,
      }}
      className={cn(surface === 'hero' && 'brand-hero-tint', className)}
      {...props}
    >
      <div className="mx-auto w-full max-w-[1200px] px-6 lg:px-10">{children}</div>
    </section>
  )
}

/* Eyebrow label: Instrument Sans, 0.75rem, uppercase, 0.12em tracking, ink-3, 24px brass rule */
export function BrandEyebrow({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn('inline-flex items-center gap-3 uppercase', className)}
      style={{
        fontFamily: 'var(--font-text)',
        fontSize: '0.75rem',
        letterSpacing: '0.12em',
        color: 'var(--ink-3)',
        fontWeight: 600,
      }}
    >
      <span
        aria-hidden="true"
        className="inline-block h-px w-6 shrink-0"
        style={{ backgroundColor: 'var(--brass)' }}
      />
      <span>{children}</span>
    </div>
  )
}

/* Button primitive: primary (cypress fill), secondary (1px ink border), link (animated underline) */
interface BrandButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'link'
  href?: string
}

export function BrandButton({
  variant = 'primary',
  href,
  className,
  children,
  ...props
}: BrandButtonProps) {
  const baseClass =
    'brand-focus inline-flex items-center justify-center gap-2 text-sm font-medium transition-colors duration-150 ease-out'

  if (variant === 'link') {
    const linkStyle: React.CSSProperties = { fontFamily: 'var(--font-dm-sans), sans-serif' }
    if (href) {
      return (
        <Link href={href} style={linkStyle} className={cn('brand-focus brand-text-link text-sm', className)}>
          {children}
        </Link>
      )
    }
    return (
      <button type="button" style={linkStyle} className={cn('brand-focus brand-text-link text-sm', className)} {...props}>
        {children}
      </button>
    )
  }

  const variantStyle: React.CSSProperties =
    variant === 'primary'
      ? {
          fontFamily: 'var(--font-dm-sans), sans-serif',
          backgroundColor: 'var(--cypress)',
          color: 'var(--paper)',
          borderRadius: 'var(--radius-control)',
          border: '1px solid var(--cypress)',
        }
      : {
          fontFamily: 'var(--font-dm-sans), sans-serif',
          backgroundColor: 'transparent',
          color: 'var(--ink)',
          borderRadius: 'var(--radius-control)',
          border: '1px solid var(--ink)',
        }

  if (href) {
    return (
      <Link
        href={href}
        style={variantStyle}
        className={cn(
          baseClass,
          'px-5 py-2.5',
          variant === 'primary'
            ? 'hover:bg-[var(--cypress-hover)]'
            : 'hover:bg-[var(--paper-2)]',
          className
        )}
      >
        {children}
      </Link>
    )
  }

  return (
    <button
      style={variantStyle}
      className={cn(
        baseClass,
        'px-5 py-2.5',
        variant === 'primary'
          ? 'hover:bg-[var(--cypress-hover)]'
          : 'hover:bg-[var(--paper-2)]',
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

/* Card primitive: 12px radius, 1px hairline border, single soft elevation */
export function BrandCard({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      style={{
        backgroundColor: 'var(--surface)',
        border: '1px solid var(--line)',
        borderRadius: 'var(--radius-card)',
        boxShadow: 'var(--shadow-soft)',
      }}
      className={cn('p-6', className)}
      {...props}
    >
      {children}
    </div>
  )
}

/* Badge primitive */
interface BrandBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'sage' | 'brass' | 'success' | 'danger' | 'outline'
}

export function BrandBadge({
  variant = 'sage',
  className,
  children,
  ...props
}: BrandBadgeProps) {
  const styles: Record<NonNullable<BrandBadgeProps['variant']>, React.CSSProperties> = {
    sage: { backgroundColor: 'var(--sage)', color: 'var(--cypress)' },
    brass: { backgroundColor: '#F3EBDC', color: '#7A5B23', border: '1px solid var(--brass)' },
    success: { backgroundColor: '#E6F2EC', color: 'var(--success)' },
    danger: { backgroundColor: '#F8E9E6', color: 'var(--danger)' },
    outline: { backgroundColor: 'transparent', color: 'var(--ink-2)', border: '1px solid var(--line)' },
  }

  return (
    <span
      style={{
        ...styles[variant],
        borderRadius: 'var(--radius-control)',
        fontFamily: 'var(--font-text)',
        fontSize: '0.75rem',
        fontWeight: 500,
      }}
      className={cn('inline-flex items-center px-2.5 py-1', className)}
      {...props}
    >
      {children}
    </span>
  )
}
