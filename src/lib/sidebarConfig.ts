import { hasPermission, ROLE_PERMISSIONS } from '@/lib/roles'

export type SidebarCountKey = 'patients' | 'scheduling' | 'activity'

export interface SidebarItemConfig {
  label: string
  href: string
  permission?: keyof typeof ROLE_PERMISSIONS
  featureFlag?: string
  countKey?: SidebarCountKey
}

export const SIDEBAR_MAIN_ITEMS: SidebarItemConfig[] = [
  { label: 'Dashboard', href: '/' },
  { label: 'Patients', href: '/patients', permission: 'canViewPatients', countKey: 'patients' },
  { label: 'Prescriptions', href: '/prescriptions', permission: 'canViewClinicalRecords' },
  { label: 'Scheduling', href: '/scheduling', permission: 'canScheduleAppointments', featureFlag: 'scheduling_module', countKey: 'scheduling' },
  { label: 'Providers', href: '/providers', permission: 'canManageProviders' },
  { label: 'Hospitals', href: '/facilities', permission: 'canManageFacilities' },
  { label: 'Medication', href: '/medications', permission: 'canViewClinicalRecords' },
]

export const SIDEBAR_ADMIN_ITEMS: SidebarItemConfig[] = [
  { label: 'Staff', href: '/staff', permission: 'canManageStaff' },
  { label: 'Activity Log', href: '/activity', permission: 'canViewActivityLog', countKey: 'activity' },
]

export function formatBadgeCount(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null
  return count > 9 ? '9+' : String(Math.floor(count))
}

export function getVisibleSidebarItems(
  items: SidebarItemConfig[],
  role: string | null | undefined,
  isFeatureVisible?: (key: string) => boolean
): SidebarItemConfig[] {
  return items.filter((item) => {
    if (item.permission && !hasPermission(role, item.permission)) {
      return false
    }
    if (item.featureFlag && isFeatureVisible && !isFeatureVisible(item.featureFlag)) {
      return false
    }
    return true
  })
}

export function getSidebarPinKey(uid?: string | null): string {
  return uid ? `ehr-sidebar-pinned:${uid}` : 'ehr-sidebar-pinned:anon'
}

export function readSidebarPinned(uid?: string | null): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(getSidebarPinKey(uid)) === 'true'
  } catch {
    return false
  }
}

export function writeSidebarPinned(uid: string | null | undefined, pinned: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(getSidebarPinKey(uid), pinned ? 'true' : 'false')
  } catch {
    // Ignore storage errors
  }
}
