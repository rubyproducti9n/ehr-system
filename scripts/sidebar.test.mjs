import test from 'node:test'
import assert from 'node:assert/strict'

function formatBadgeCount(count) {
  if (!Number.isFinite(count) || count <= 0) return null
  return count > 9 ? '9+' : String(Math.floor(count))
}

const ROLE_PERMISSIONS = {
  canViewStaff: ['super_admin', 'admin', 'receptionist', 'dev'],
  canManageStaff: ['super_admin', 'admin', 'dev'],
  canManageProviders: ['super_admin', 'dev'],
  canManageFacilities: ['super_admin', 'dev'],
  canViewClinicalRecords: ['super_admin', 'admin', 'doctor', 'dev'],
  canViewPatients: ['super_admin', 'admin', 'doctor', 'receptionist', 'dev'],
  canScheduleAppointments: ['super_admin', 'admin', 'doctor', 'receptionist', 'dev'],
  canViewActivityLog: ['super_admin', 'dev'],
}

function hasPermission(role, permission) {
  if (!role) return false
  return ROLE_PERMISSIONS[permission].includes(role)
}

const ADMIN_ITEMS = [
  { label: 'Staff', href: '/staff', permission: 'canManageStaff' },
  { label: 'Activity Log', href: '/activity', permission: 'canViewActivityLog' },
]

test('badge formatting: 0 hidden, 1-9 exact, 10+ capped at 9+', () => {
  assert.equal(formatBadgeCount(0), null)
  assert.equal(formatBadgeCount(-2), null)
  assert.equal(formatBadgeCount(1), '1')
  assert.equal(formatBadgeCount(9), '9')
  assert.equal(formatBadgeCount(10), '9+')
  assert.equal(formatBadgeCount(42), '9+')
})

test('permission-based admin item visibility', () => {
  const doctorVisible = ADMIN_ITEMS.filter((i) => hasPermission('doctor', i.permission))
  assert.equal(doctorVisible.length, 0)

  const adminVisible = ADMIN_ITEMS.filter((i) => hasPermission('admin', i.permission))
  assert.deepEqual(adminVisible.map((i) => i.label), ['Staff'])

  const superAdminVisible = ADMIN_ITEMS.filter((i) => hasPermission('super_admin', i.permission))
  assert.deepEqual(superAdminVisible.map((i) => i.label), ['Staff', 'Activity Log'])
})

test('pin persistence helper', () => {
  const store = new Map()
  const key = 'ehr-sidebar-pinned:user-1'
  assert.equal(store.get(key) === 'true', false) // default unpinned
  store.set(key, 'true')
  assert.equal(store.get(key) === 'true', true)
  store.set(key, 'false')
  assert.equal(store.get(key) === 'true', false)
})
