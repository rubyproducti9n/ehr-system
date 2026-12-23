"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Bell, Search, Menu, TerminalSquare, Stethoscope, Settings, Users2, ClipboardList, Building2, LogOut, CreditCard, BookOpen } from "lucide-react"
import { ref, onValue } from "firebase/database"
import { db } from "@/lib/firebase"
import { hasPermission } from "@/lib/roles"
import { formatActivityBadgeCount, getActivityBadgeAriaLabel } from "@/lib/activityLastSeen"
import { useAppStore } from "@/store/useAppStore"
import { isDeveloper } from "@/lib/devAccess"
import { useAuth } from "@/hooks/useAuth"
import { useBilling } from "@/context/BillingContext"
import { useHospitalSubscription } from "@/hooks/useHospitalSubscription"
import { logoutUser } from "@/lib/services/authService"
import { UserAvatar } from "@/components/shared/UserAvatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { GlobalSearch } from "@/components/search/GlobalSearch"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn, formatDisplayName } from "@/lib/utils"
import { getRoleDisplay, getRoleBadgeClass } from "@/lib/roleDisplay"

const PAGE_TITLES: Record<string, string> = {
  "/": "Dashboard",
  "/patients": "Patients",
  "/analyse": "Document Analysis",
  "/scheduling": "Scheduling",
  "/providers": "Providers",
  "/facilities": "Hospitals",
  "/staff": "Staff Management",
  "/activity": "Activity Log",
  "/settings": "Settings",
  "/docs": "Help & Docs",
  "/console": "Developer Console",
  "/console/flags": "Feature Flags",
  "/console/db": "Database Explorer",
  "/hospitals/new": "Add Hospital",
}

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  doctor: "Doctor",
  receptionist: "Receptionist",
  dev: "Developer",
}

interface HeaderProps {
  onMenuClick?: () => void
}

export function Header({ onMenuClick }: HeaderProps) {
  const pathname = usePathname()
  const router = useRouter()
  const currentUser = useAppStore((state) => state.currentUser)
  const hospitalName = useAppStore((state) => state.hospitalName)
  const userRole = useAppStore((state) => state.userRole)
  const newActivityCount = useAppStore((state) => state.newActivityCount)
  const { isTrial: legacyIsTrial, daysUntilExpiry: legacyDays } = useBilling()
  const { state: subState } = useHospitalSubscription()
  const isTrialActive =
    subState && 'trial_enabled' in subState ? subState.trial_enabled : legacyIsTrial
  const trialDaysLeft =
    subState && 'trial_enabled' in subState ? subState.days_to_go : legacyDays
  const hospitalId = useAppStore((state) => state.hospitalId)
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0)

  useEffect(() => {
    if (!hospitalId || !db) {
      setUnreadNotificationCount(0)
      return
    }
    const notifRef = ref(db, `notifications/${hospitalId}`)
    const unsub = onValue(notifRef, (snap) => {
      if (!snap.exists()) {
        setUnreadNotificationCount(0)
        return
      }
      const val = snap.val() as Record<string, { read?: boolean; resolved_at?: string | null; target_role?: string | null }>
      const count = Object.values(val).filter(
        (n) => !n.read && !n.resolved_at && (!n.target_role || n.target_role === userRole)
      ).length
      setUnreadNotificationCount(count)
    })
    return () => unsub()
  }, [hospitalId, userRole])

  const openNoticeCount = unreadNotificationCount
  const realRole = useAppStore((state) => state.realRole)
  const previewRole = useAppStore((state) => state.previewRole)
  const setPreviewRole = useAppStore((state) => state.setPreviewRole)
  const isDevUser = isDeveloper(currentUser, realRole ?? userRole)
  const clearSession = useAppStore((state) => state.clearSession)
  const sidebarCollapsed = useAppStore((state) => state.sidebarCollapsed)
  const [searchOpen, setSearchOpen] = useState(false)

  // Keyboard shortcut listener: Cmd+K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    document.addEventListener("keydown", handler)
    return () => document.removeEventListener("keydown", handler)
  }, [])

  // Match title or check prefix
  let pageTitle = PAGE_TITLES[pathname]
  if (!pageTitle) {
    if (pathname.startsWith('/patients/')) {
      pageTitle = 'Patient Profile'
    } else {
      const matchedPrefix = Object.keys(PAGE_TITLES).find(
        (path) => path !== "/" && pathname.startsWith(path)
      )
      pageTitle = matchedPrefix ? PAGE_TITLES[matchedPrefix] : "My Aarogyam"
    }
  }

  const handleSignOut = async () => {
    try {
      await logoutUser()
      clearSession()
      router.replace("/home")
    } catch {
      // Handled in auth hook
    }
  }

  const userInitials = (
    currentUser?.displayName ||
    currentUser?.email ||
    "U"
  )
    .slice(0, 2)
    .toUpperCase()

  const roleLabel = (userRole && ROLE_LABELS[userRole]) || (currentUser?.role && ROLE_LABELS[currentUser.role]) || "Doctor"

  return (
    <header
      className={cn(
        "fixed right-0 top-0 z-30 flex h-14 items-center justify-between border-b bg-card px-4 lg:px-6 transition-all duration-300 ease-in-out",
        sidebarCollapsed ? "left-0 lg:left-16" : "left-0 lg:left-60"
      )}
    >
      {/* Left: Hamburger (below lg) + Page Title */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onMenuClick}
          className="h-9 w-9 text-muted-foreground lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <h1 className="sr-only">
          {pageTitle}
        </h1>
      </div>

      {/* Center: Universal Search Bar */}
      <div className="flex w-full max-w-xs sm:max-w-md items-center mx-2 sm:mx-4">
        <div
          onClick={() => setSearchOpen(true)}
          className="relative w-full cursor-pointer group"
        >
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground group-hover:text-foreground transition-colors" />
          <div className="flex h-9 w-full select-none items-center rounded-md border border-input bg-muted/40 pl-9 pr-10 sm:pr-14 text-xs sm:text-sm text-muted-foreground group-hover:border-foreground/30 transition-colors truncate">
            Search patients, providers...
          </div>
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 hidden sm:inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
            <span className="text-xs">⌘</span>K
          </kbd>
        </div>
      </div>

      {/* Global Command Palette */}
      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />

      {/* Right: Notifications & Profile Dropdown */}
      <div className="flex items-center gap-2 sm:gap-3">
        {isDevUser && (
          <Button
            variant={previewRole === "doctor" ? "default" : "outline"}
            size="sm"
            onClick={() => setPreviewRole(previewRole === "doctor" ? null : "doctor")}
            className="hidden sm:inline-flex gap-1.5 h-8 text-xs"
          >
            <Stethoscope className="h-3.5 w-3.5" />
            {previewRole === "doctor" ? "Exit Doctor View" : "View as Doctor"}
          </Button>
        )}
        {userRole === 'super_admin' && isTrialActive && trialDaysLeft !== null && trialDaysLeft >= 0 && (
          <Link
            href="/billing"
            className="hidden sm:inline-flex items-center rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300 hover:bg-amber-500/20"
          >
            Trial: {trialDaysLeft}d left
          </Link>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push('/notifications')}
          className="relative h-9 w-9 text-muted-foreground"
          title={openNoticeCount > 0 ? `${openNoticeCount} unread notification(s)` : 'Notifications'}
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
          {openNoticeCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-semibold text-white ring-2 ring-background">
              {openNoticeCount > 9 ? '9+' : openNoticeCount}
            </span>
          )}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="relative h-8 w-8 rounded-full p-0"
              aria-label="User profile menu"
            >
              <UserAvatar
                name={currentUser?.displayName}
                email={currentUser?.email}
                userId={currentUser?.uid}
                size="sm"
                className="h-8 w-8"
              />
              {hasPermission(userRole, 'canViewActivityLog') && formatActivityBadgeCount(newActivityCount) && (
                <span
                  aria-label={getActivityBadgeAriaLabel(newActivityCount)}
                  className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground ring-2 ring-background"
                >
                  {formatActivityBadgeCount(newActivityCount)}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[288px] max-w-[calc(100vw-16px)] rounded-[12px] border border-border p-2 shadow-lg"
            style={{ fontFamily: 'var(--font-dm-sans), sans-serif' }}
            align="end"
            forceMount
          >
            {/* Horizontal Header */}
            <DropdownMenuLabel className="font-normal p-2">
              <div className="flex items-center gap-3">
                <UserAvatar
                  name={currentUser?.displayName}
                  email={currentUser?.email}
                  userId={currentUser?.uid}
                  size="lg"
                  className="h-11 w-11 text-sm"
                />
                <div className="min-w-0 flex-1 space-y-1 text-left">
                  <p className="truncate text-sm font-semibold leading-none text-foreground">
                    {formatDisplayName(currentUser?.displayName) || "Medical Staff"}
                  </p>
                  <div>
                    {(() => {
                      const roleInfo = getRoleDisplay(userRole || currentUser?.role)
                      return (
                        <Badge
                          variant="outline"
                          className={cn(
                            "role-pill-shimmer h-5 rounded-full px-2 text-[10px] font-medium",
                            getRoleBadgeClass(roleInfo.variant)
                          )}
                        >
                          {roleInfo.label}
                        </Badge>
                      )
                    })()}
                  </div>
                  <p
                    title={currentUser?.email || "user@ehr.local"}
                    className="truncate text-xs leading-none text-muted-foreground"
                  >
                    {currentUser?.email || "user@ehr.local"}
                  </p>
                </div>
              </div>
            </DropdownMenuLabel>

            {/* Workspace row (no divider above it) */}
            <div className="mt-1 flex items-center gap-2.5 px-2.5 py-2">
              <Building2 className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium leading-tight text-foreground">
                  {hospitalName || "Hospital"}
                </p>
                <p className="text-[11px] leading-tight text-muted-foreground">Hospital</p>
              </div>
            </div>

            <DropdownMenuSeparator className="my-1" />

            {/* Menu items */}
            <div className="space-y-1">
              {userRole === 'super_admin' && (
                <DropdownMenuItem asChild className={cn("h-10 rounded-md px-2.5", pathname === "/staff" && "bg-muted font-semibold")}>
                  <Link href="/staff" className="flex items-center gap-2.5 cursor-pointer text-sm">
                    <Users2 className="h-[18px] w-[18px] text-muted-foreground shrink-0" />
                    <span>Staff</span>
                  </Link>
                </DropdownMenuItem>
              )}
              {hasPermission(userRole, 'canViewActivityLog') && (
                <DropdownMenuItem asChild className={cn("h-10 rounded-md px-2.5", pathname === "/activity" && "bg-muted font-semibold")}>
                  <Link href="/activity" className="flex items-center justify-between gap-2.5 cursor-pointer text-sm">
                    <span className="flex items-center gap-2.5">
                      <ClipboardList className="h-[18px] w-[18px] text-muted-foreground shrink-0" />
                      <span>Activity Log</span>
                    </span>
                    {formatActivityBadgeCount(newActivityCount) && (
                      <span
                        aria-label={getActivityBadgeAriaLabel(newActivityCount)}
                        className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-muted px-1.5 text-[11px] font-semibold text-foreground"
                      >
                        {formatActivityBadgeCount(newActivityCount)}
                      </span>
                    )}
                  </Link>
                </DropdownMenuItem>
              )}
              {userRole === 'super_admin' && (
                <DropdownMenuItem asChild className={cn("h-10 rounded-md px-2.5", pathname === "/billing" && "bg-muted font-semibold")}>
                  <Link href="/billing" className="flex items-center gap-2.5 cursor-pointer text-sm">
                    <CreditCard className="h-[18px] w-[18px] text-muted-foreground shrink-0" />
                    <span>Billing &amp; Subscription</span>
                  </Link>
                </DropdownMenuItem>
              )}
              {(userRole === 'super_admin' || isDevUser) && (
                <DropdownMenuItem asChild className={cn("h-10 rounded-md px-2.5", pathname === "/settings" && "bg-muted font-semibold")}>
                  <Link href="/settings" className="flex items-center gap-2.5 cursor-pointer text-sm">
                    <Settings className="h-[18px] w-[18px] text-muted-foreground shrink-0" />
                    <span>Settings</span>
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild className={cn("h-10 rounded-md px-2.5", pathname.startsWith("/docs") && "bg-muted font-semibold")}>
                <Link href="/docs" className="flex items-center gap-2.5 cursor-pointer text-sm">
                  <BookOpen className="h-[18px] w-[18px] text-muted-foreground shrink-0" />
                  <span>Help &amp; Docs</span>
                </Link>
              </DropdownMenuItem>
              {isDevUser && (
                <DropdownMenuItem asChild className={cn("h-10 rounded-md px-2.5", pathname.startsWith("/console") && "bg-muted font-semibold")}>
                  <Link href="/console" className="flex items-center gap-2.5 cursor-pointer text-sm">
                    <TerminalSquare className="h-[18px] w-[18px] text-muted-foreground shrink-0" />
                    <span>Developer Console</span>
                  </Link>
                </DropdownMenuItem>
              )}
            </div>

            <DropdownMenuSeparator className="my-1" />

            <DropdownMenuItem
              onClick={handleSignOut}
              className="h-10 rounded-md px-2.5 flex items-center gap-2.5 cursor-pointer text-sm text-foreground hover:bg-destructive/10 hover:text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <LogOut className="h-[18px] w-[18px] shrink-0" />
              <span>Sign out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}

