"use client"

import React, { useEffect } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutDashboard,
  Users,
  Calendar,
  UserCheck,
  Building2,
  LogOut,
  Activity,
  Wrench,
  Settings,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Users2,
  ScanSearch,
  TerminalSquare,
  Terminal,
  ClipboardList,
  Pill,
  FileText,
} from "lucide-react"
import { useAppStore } from "@/store/useAppStore"
import { usePatients } from "@/hooks/usePatients"
import { useAppointments } from "@/hooks/useAppointments"
import { useAuth } from "@/hooks/useAuth"
import { isDeveloper } from "@/lib/devAccess"
import { hasPermission } from "@/lib/roles"
import { logoutUser } from "@/lib/services/authService"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"
import { Tooltip } from "@/components/ui/tooltip"
import { HospitalSwitcher } from "@/components/layout/HospitalSwitcher"
import { cn, formatDisplayName } from "@/lib/utils"
import { getRoleDisplay } from "@/lib/roleDisplay"
import { UserAvatar } from "@/components/shared/UserAvatar"

const NAV_ITEMS = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Patients", href: "/patients", icon: Users },
  { label: "Prescriptions", href: "/prescriptions", icon: FileText },
  { label: "Analyse Document", href: "/analyse", icon: ScanSearch },
  { label: "Scheduling", href: "/scheduling", icon: Calendar },
]

const ADMIN_NAV_ITEMS = [
  { label: "Providers", href: "/providers", icon: UserCheck },
  { label: "Hospitals", href: "/facilities", icon: Building2 },
  { label: "Medication", href: "/medications", icon: Pill },
]

interface SidebarProps {
  mobileOpen?: boolean
  onMobileOpenChange?: (open: boolean) => void
}

export function Sidebar({ mobileOpen = false, onMobileOpenChange }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const currentUser = useAppStore((state) => state.currentUser)
  const userRole = useAppStore((state) => state.userRole)
  const hospitalId = useAppStore((state) => state.hospitalId)
  const { patients } = usePatients()
  const [patientsLastSeen, setPatientsLastSeen] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!hospitalId || !currentUser?.uid || typeof window === "undefined") return
    const key = `patients:lastSeen:${hospitalId}:${currentUser.uid}`
    try {
      if (pathname === "/patients" || pathname.startsWith("/patients/")) {
        const now = new Date().toISOString()
        window.localStorage.setItem(key, now)
        setPatientsLastSeen(now)
      } else {
        let existing = window.localStorage.getItem(key)
        if (!existing) {
          existing = new Date().toISOString()
          window.localStorage.setItem(key, existing)
        }
        setPatientsLastSeen(existing)
      }
    } catch {
      // Ignore storage errors
    }
  }, [hospitalId, currentUser?.uid, pathname])

  const patientCount = React.useMemo(() => {
    if (!patientsLastSeen || pathname === "/patients" || pathname.startsWith("/patients/")) {
      return 0
    }
    return patients.filter((p) => (p.createdAt ?? "") > patientsLastSeen).length
  }, [patients, patientsLastSeen, pathname])
  const { appointments } = useAppointments()
  const todayIso = new Date().toISOString().slice(0, 10)
  const upcomingScheduleCount = appointments.filter((apt) => {
    const st = (apt.status ?? "").toLowerCase()
    const aptDate = (apt.scheduledDate ?? "").slice(0, 10)
    const isUpcoming = (st === "scheduled" || st === "confirmed") && aptDate >= todayIso
    if (!isUpcoming) return false
    if (userRole !== "doctor" || !currentUser) return false
    const docName = (apt.providerName ?? "").toLowerCase()
    const myName = (currentUser.displayName ?? "").toLowerCase()
    return apt.providerId === currentUser.uid || (myName && docName.includes(myName))
  }).length
  const previewRole = useAppStore((state) => state.previewRole)
  const isEffectiveDev = !previewRole && isDeveloper(currentUser, userRole)
  const hospitalName = useAppStore((state) => state.hospitalName)
  const clearSession = useAppStore((state) => state.clearSession)
  const isFeatureVisible = useAppStore((state) => state.isFeatureVisible)
  const sidebarCollapsed = useAppStore((state) => state.sidebarCollapsed)
  const toggleSidebar = useAppStore((state) => state.toggleSidebar)

  // Close mobile drawer on route change
  useEffect(() => {
    if (onMobileOpenChange) {
      onMobileOpenChange(false)
    }
  }, [pathname, onMobileOpenChange])

  const handleSignOut = async () => {
    try {
      await logoutUser()
      clearSession()
      router.replace("/home")
    } catch {
      // Handled in auth hook
    }
  }


  const renderContent = (isMobile = false) => {
    const collapsed = isMobile ? false : sidebarCollapsed

    return (
      <div className="flex h-full flex-col bg-card relative">
        {/* App Header / Brand */}
        <div
          className={cn(
            "flex h-14 items-center border-b transition-all duration-300",
            collapsed ? "justify-center px-2" : "gap-2 px-6"
          )}
        >
          {collapsed ? (
            <Activity className="h-5 w-5 text-primary shrink-0" />
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              <Activity className="h-5 w-5 text-primary shrink-0" />
              <div className="min-w-0 flex-1">
                <span className="text-sm font-bold text-foreground truncate block leading-tight font-lato tracking-tight">
                  EHR Platform
                </span>
                <span
                  style={{ fontFamily: 'var(--font-fraunces), Georgia, serif' }}
                  className="text-[11px] text-muted-foreground truncate block leading-tight font-medium tracking-[-0.02em] mt-0.5"
                >
                  Powered by My Aarogyam
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Hospital switcher — below app name */}
        <div className={cn("border-b border-border", collapsed ? "pb-2" : "pb-1")}>
          <HospitalSwitcher collapsed={collapsed} />
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            if (item.href === "/prescriptions" && !['doctor', 'admin', 'super_admin', 'dev'].includes(userRole || '') && !isDeveloper(currentUser, userRole)) {
              return null
            }
            if (item.href === "/scheduling" && !isFeatureVisible("scheduling_module")) {
              return null
            }
            if (item.href === "/analyse" && (!isFeatureVisible("ai_document_analysis") || !isEffectiveDev)) {
              return null
            }

            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href)
            const Icon = item.icon

            const linkContent = (
              <Link
                href={item.href}
                onClick={() => {
                  if (onMobileOpenChange) onMobileOpenChange(false)
                }}
                className={cn(
                  "flex items-center rounded-md text-sm font-medium transition-colors cursor-pointer",
                  collapsed
                    ? "h-10 w-10 justify-center mx-auto"
                    : "gap-3 px-3 py-2",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                {!collapsed && item.href === "/patients" && patientCount > 0 && (
                  <span
                    className={cn(
                      "ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
                      isActive
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-muted text-foreground"
                    )}
                  >
                    {patientCount}
                  </span>
                )}
                {!collapsed && item.href === "/scheduling" && upcomingScheduleCount > 0 && (
                  <span
                    className={cn(
                      "ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
                      isActive
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-muted text-foreground"
                    )}
                  >
                    {upcomingScheduleCount > 9 ? "9+" : upcomingScheduleCount}
                  </span>
                )}
              </Link>
            )

            if (collapsed) {
              return (
                <div key={item.href} className="flex justify-center">
                  <Tooltip content={item.label} side="right">
                    {linkContent}
                  </Tooltip>
                </div>
              )
            }

            return <React.Fragment key={item.href}>{linkContent}</React.Fragment>
          })}

          {/* Providers & Hospitals - Super Admin / Dev only */}
          {(userRole === 'super_admin' || userRole === 'dev') &&
            ADMIN_NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href)
              const Icon = item.icon

              const linkContent = (
                <Link
                  href={item.href}
                  onClick={() => {
                    if (onMobileOpenChange) onMobileOpenChange(false)
                  }}
                  className={cn(
                    "flex items-center rounded-md text-sm font-medium transition-colors cursor-pointer",
                    collapsed
                      ? "h-10 w-10 justify-center mx-auto"
                      : "gap-3 px-3 py-2",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span>{item.label}</span>}
                </Link>
              )

              if (collapsed) {
                return (
                  <div key={item.href} className="flex justify-center">
                    <Tooltip content={item.label} side="right">
                      {linkContent}
                    </Tooltip>
                  </div>
                )
              }

              return <React.Fragment key={item.href}>{linkContent}</React.Fragment>
            })}

        </nav>
      </div>
    )
  }

  return (
    <>
      {/* Desktop Sidebar (lg and above) */}
      <aside
        className={cn(
          "fixed left-0 top-0 z-40 hidden h-screen flex-col border-r bg-card transition-all duration-300 ease-in-out lg:flex",
          sidebarCollapsed ? "w-16" : "w-60"
        )}
      >
        {/* Collapse toggle button on desktop */}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="absolute -right-3 top-4 z-50 hidden h-6 w-6 items-center justify-center rounded-full border border-border bg-background shadow-sm hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer transition-colors lg:flex"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>

        {renderContent(false)}
      </aside>

      {/* Mobile Drawer Sidebar (below lg) - only mounted when opened */}
      {mobileOpen && (
        <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
          <SheetContent side="left" className="p-0 w-[240px]">
            {renderContent(true)}
          </SheetContent>
        </Sheet>
      )}
    </>
  )
}
