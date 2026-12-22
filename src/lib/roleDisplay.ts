export type RoleDisplayVariant = 'admin' | 'developer' | 'default'

export interface RoleDisplay {
  label: string
  variant: RoleDisplayVariant
}

export function getRoleDisplay(role?: string | null): RoleDisplay {
  const normalized = (role ?? '').trim().toLowerCase()
  if (!normalized) {
    return { label: 'User', variant: 'default' }
  }
  if (normalized === 'super_admin') {
    return { label: 'Admin', variant: 'admin' }
  }
  if (normalized === 'developer' || normalized === 'dev') {
    return { label: 'Developer', variant: 'developer' }
  }
  const prettified = normalized
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
  return { label: prettified, variant: 'default' }
}

export function getRoleBadgeClass(variant: RoleDisplayVariant): string {
  switch (variant) {
    case 'admin':
      return 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-200 dark:border-purple-800'
    case 'developer':
      return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-200 dark:border-orange-800'
    default:
      return 'bg-background text-muted-foreground border-border'
  }
}

export function formatRoleText(text: string): string {
  if (!text) return text
  return text
    .replace(/\bsuper_admin\b/gi, 'Admin')
    .replace(/\bdeveloper\b/gi, 'Developer')
    .replace(/\bdev\b/gi, 'Developer')
}
