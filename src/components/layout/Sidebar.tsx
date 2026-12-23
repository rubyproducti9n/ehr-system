"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Users,
  Calendar,
  UserCheck,
  Building2,
  Activity,
  ChevronLeft,
  ChevronRight,
  Users2,
  ClipboardList,
  Pill,
  FileText,
  HelpCircle,
} from "lucide-react"
import { useAppStore } from "@/store/useAppStore"
import { usePatients } from "@/hooks/usePatients"
import { useAppointments } from "@/hooks/useAppointments"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"
import { Tooltip } from "@/components/ui/tooltip"
import { HospitalSwitcher } from "@/components/layout/HospitalSwitcher"
import { cn } from "@/lib/utils"
import {
  SIDEBAR_MAIN_ITEMS,
  SIDEBAR_ADMIN_ITEMS,
  formatBadgeCount,
  getVisibleSidebarItems,
  readSidebarPinned,
  writeSidebarPinned,
  type SidebarItemConfig,
} from "@/lib/sidebarConfig"

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  "/": LayoutDashboard,
  "/patients": Users,
  "/prescriptions": FileText,
  "/scheduling": Calendar,
  "/providers": UserCheck,
  "/facilities": Building2,
  "/medications": Pill,
  "/staff": Users2,
  "/activity": ClipboardList,
}

interface SidebarProps {
  mobileOpen?: boolean
  onMobileOpenChange?: (open: boolean) => void
}

export function Sidebar({ mobileOpen = false, onMobileOpenChange }: SidebarProps) {
  const pathname = usePathname()
  const currentUser = useAppStore((state) => state.currentUser)
  const userRole = useAppStore((state) => state.userRole)
  const hospitalId = useAppStore((state) => state.hospitalId)
  const isFeatureVisible = useAppStore((state) => state.isFeatureVisible)
  const sidebarCollapsed = useAppStore((state) => state.sidebarCollapsed)
  const setSidebarCollapsed = useAppStore((state) => state.setSidebarCollapsed)
  const newActivityCount = useAppStore((state) => state.newActivityCount)

  const { patients } = usePatients()
  const { appointments } = useAppointments()
  const [patientsLastSeen, setPatientsLastSeen] = useState<string | null>(null)
  const [flyoutOpen, setFlyoutOpen] = useState(false)

  const hoverOpenTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const navRef = useRef<HTMLElement | null>(null)

  // Initialize pin state per user from localStorage (default unpinned => sidebarCollapsed = true)
  useEffect(() => {
    const pinned = readSidebarPinned(currentUser?.uid)
    setSidebarCollapsed(!pinned)
  }, [currentUser?.uid, setSidebarCollapsed])

  // Track patients lastSeen in localStorage
  useEffect(() => {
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

  const patientCount = useMemo(() => {
    if (!patientsLastSeen || pathname === "/patients" || pathname.startsWith("/patients/")) {
      return 0
    }
    return patients.filter((p) => (p.createdAt ?? "") > patientsLastSeen).length
  }, [patients, patientsLastSeen, pathname])

  const todayIso = new Date().toISOString().slice(0, 10)
  const upcomingScheduleCount = useMemo(() => {
    return appointments.filter((apt) => {
      const st = (apt.status ?? "").toLowerCase()
      const aptDate = (apt.scheduledDate ?? "").slice(0, 10)
      const isUpcoming = (st === "scheduled" || st === "confirmed") && aptDate >= todayIso
      if (!isUpcoming) return false
      if (userRole !== "doctor" || !currentUser) return false
      const docName = (apt.providerName ?? "").toLowerCase()
      const myName = (currentUser.displayName ?? "").toLowerCase()
      return apt.providerId === currentUser.uid || (myName && docName.includes(myName))
    }).length
  }, [appointments, todayIso, userRole, currentUser])

  const getCountForItem = (item: SidebarItemConfig): number => {
    if (item.countKey === "patients") return patientCount
    if (item.countKey === "scheduling") return upcomingScheduleCount
    if (item.countKey === "activity") return newActivityCount
    return 0
  }

  // Close mobile drawer on route change
  useEffect(() => {
    if (onMobileOpenChange) {
      onMobileOpenChange(false)
    }
    setFlyoutOpen(false)
  }, [pathname, onMobileOpenChange])

  const isPinned = !sidebarCollapsed
  const isExpanded = isPinned || flyoutOpen

  const handleTogglePin = () => {
    const nextPinned = !isPinned
    writeSidebarPinned(currentUser?.uid, nextPinned)
    setSidebarCollapsed(!nextPinned)
    if (!nextPinned) {
      setFlyoutOpen(false)
    }
  }

  const clearTimers = () => {
    if (hoverOpenTimer.current) {
      clearTimeout(hoverOpenTimer.current)
      hoverOpenTimer.current = null
    }
    if (hoverCloseTimer.current) {
      clearTimeout(hoverCloseTimer.current)
      hoverCloseTimer.current = null
    }
  }

  const handleMouseEnter = () => {
    if (isPinned) return
    clearTimers()
    hoverOpenTimer.current = setTimeout(() => {
      setFlyoutOpen(true)
    }, 150)
  }

  const handleMouseLeave = () => {
    if (isPinned) return
    clearTimers()
    hoverCloseTimer.current = setTimeout(() => {
      setFlyoutOpen(false)
    }, 120)
  }

  const handleFocusCapture = () => {
    if (isPinned) return
    clearTimers()
    setFlyoutOpen(true)
  }

  const handleBlurCapture = (e: React.FocusEvent<HTMLElement>) => {
    if (isPinned) return
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      clearTimers()
      hoverCloseTimer.current = setTimeout(() => {
        setFlyoutOpen(false)
      }, 120)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Escape" && flyoutOpen && !isPinned) {
      setFlyoutOpen(false)
      return
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const links = navRef.current?.querySelectorAll<HTMLAnchorElement>("a[href]")
      if (!links || links.length === 0) return
      const arr = Array.from(links)
      const idx = arr.indexOf(document.activeElement as HTMLAnchorElement)
      if (idx === -1) return
      e.preventDefault()
      const nextIdx = e.key === "ArrowDown" ? (idx + 1) % arr.length : (idx - 1 + arr.length) % arr.length
      arr[nextIdx]?.focus()
    }
  }

  const visibleMainItems = useMemo(
    () => getVisibleSidebarItems(SIDEBAR_MAIN_ITEMS, userRole, isFeatureVisible),
    [userRole, isFeatureVisible]
  )
  const visibleAdminItems = useMemo(
    () => getVisibleSidebarItems(SIDEBAR_ADMIN_ITEMS, userRole, isFeatureVisible),
    [userRole, isFeatureVisible]
  )

  const renderNavItem = (item: SidebarItemConfig, expanded: boolean) => {
    const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
    const Icon = ICON_MAP[item.href] || LayoutDashboard
    const rawCount = getCountForItem(item)
    const badgeText = formatBadgeCount(rawCount)
    const ariaLabel = badgeText ? `${item.label}, ${rawCount} new` : item.label

    const linkEl = (
      <Link
        href={item.href}
        aria-label={ariaLabel}
        aria-current={isActive ? "page" : undefined}
        onClick={() => {
          if (onMobileOpenChange) onMobileOpenChange(false)
        }}
        className={cn(
          "relative flex items-center text-sm font-medium transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          expanded
            ? "h-10 w-full gap-3 rounded-[10px] px-3"
            : "mx-auto h-11 w-11 justify-center rounded-[10px]",
          isActive
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
        )}
      >
        <Icon className="h-5 w-5 shrink-0 stroke-[1.75]" aria-hidden="true" />
        {expanded && (
          <span className="flex-1 truncate transition-opacity duration-150 motion-reduce:transition-none">
            {item.label}
          </span>
        )}
        {expanded && badgeText && (
          <span
            className={cn(
              "ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
              isActive
                ? "bg-primary-foreground/20 text-primary-foreground"
                : "bg-muted text-foreground"
            )}
          >
            {badgeText}
          </span>
        )}
        {!expanded && badgeText && (
          <span
            className={cn(
              "absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-semibold ring-2 ring-card",
              isActive
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-foreground"
            )}
          >
            {badgeText}
          </span>
        )}
      </Link>
    )

    if (!expanded) {
      return (
        <div key={item.href} className="flex justify-center">
          <Tooltip content={item.label} side="right">
            {linkEl}
          </Tooltip>
        </div>
      )
    }

    return <React.Fragment key={item.href}>{linkEl}</React.Fragment>
  }

  const renderContent = (isMobile = false) => {
    const expanded = isMobile ? true : isExpanded
    const isDocsActive = pathname.startsWith("/docs")

    return (
      <div className="flex h-full flex-col bg-card relative">
        {/* Brand Header */}
        <div
          className={cn(
            "flex h-14 items-center border-b border-border transition-all duration-150 motion-reduce:transition-none",
            expanded ? "justify-between px-4" : "justify-center px-2"
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Activity className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
            {expanded && (
              <div className="min-w-0 flex-1">
                <span className="text-sm font-bold text-foreground truncate block leading-tight tracking-tight">
                  EHR Platform
                </span>
                <span
                  style={{ fontFamily: "var(--font-fraunces), Georgia, serif" }}
                  className="text-[11px] text-muted-foreground truncate block leading-tight font-medium tracking-[-0.02em] mt-0.5"
                >
                  Powered by My Aarogyam
                </span>
              </div>
            )}
          </div>

          {!isMobile && expanded && (
            <button
              type="button"
              onClick={handleTogglePin}
              aria-label={isPinned ? "Unpin sidebar" : "Pin sidebar"}
              title={isPinned ? "Unpin sidebar" : "Pin sidebar"}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {isPinned ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
          )}
        </div>

        {/* Workspace Row */}
        <div className={cn("border-b border-border", expanded ? "pb-1" : "pb-2")}>
          <HospitalSwitcher collapsed={!expanded} />
        </div>

        {/* Main Navigation */}
        <nav
          ref={navRef}
          role="navigation"
          aria-label="Main"
          onKeyDown={handleKeyDown}
          className="flex-1 space-y-2 overflow-y-auto p-3"
        >
          {visibleMainItems.map((item) => renderNavItem(item, expanded))}

          {visibleAdminItems.length > 0 && (
            <>
              <Separator className="my-2" />
              {visibleAdminItems.map((item) => renderNavItem(item, expanded))}
            </>
          )}
        </nav>

        {/* Bottom: Help & Docs only (no user account block) */}
        <div className="border-t border-border p-3">
          {!expanded ? (
            <div className="flex justify-center">
              <Tooltip content="Help & Docs" side="right">
                <Link
                  href="/docs"
                  aria-label="Help & Docs"
                  aria-current={isDocsActive ? "page" : undefined}
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-[10px] transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                    isDocsActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                  )}
                >
                  <HelpCircle className="h-5 w-5 shrink-0 stroke-[1.75]" aria-hidden="true" />
                </Link>
              </Tooltip>
            </div>
          ) : (
            <Link
              href="/docs"
              aria-current={isDocsActive ? "page" : undefined}
              onClick={() => {
                if (onMobileOpenChange) onMobileOpenChange(false)
              }}
              className={cn(
                "flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                isDocsActive
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
              )}
            >
              <HelpCircle className="h-5 w-5 shrink-0 stroke-[1.75]" aria-hidden="true" />
              <span className="truncate">Help &amp; Docs</span>
            </Link>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Desktop & Tablet Rail / Flyout (md and above) */}
      <aside
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
        className={cn(
          "fixed left-0 top-0 z-40 hidden h-screen flex-col border-r border-border bg-card transition-[width,box-shadow] duration-200 ease-out motion-reduce:transition-none md:flex",
          isExpanded ? "w-[260px]" : "w-[72px]",
          !isPinned && flyoutOpen && "shadow-xl"
        )}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer (below md / 768px) */}
      {mobileOpen && (
        <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
          <SheetContent side="left" className="p-0 w-[260px]">
            {renderContent(true)}
          </SheetContent>
        </Sheet>
      )}
    </>
  )
}
