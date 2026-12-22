"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Bell, Search, Menu, TerminalSquare, Stethoscope, Settings, Users2, ClipboardList } from "lucide-react"
import { hasPermission } from "@/lib/roles"
import { formatActivityBadgeCount, getActivityBadgeAriaLabel } from "@/lib/activityLastSeen"
import { useAppStore } from "@/store/useAppStore"
import { isDeveloper } from "@/lib/devAccess"
import { useAuth } from "@/hooks/useAuth"
import { logoutUser } from "@/lib/services/authService"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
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
import { UserAvatar } from "@/components/shared/UserAvatar"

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
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-muted-foreground"
          title="Notifications (placeholder)"
          aria-label="Notifications"
        >
          <Bell className="h-4 w-4" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="relative h-8 w-8 rounded-full p-0"
              aria-label="User profile menu"
            >
              <Avatar
                className={cn(
                  "h-8 w-8 ring-2",
                  userRole === "super_admin"
                    ? "ring-purple-700 dark:ring-purple-400"
                    : userRole === "dev" || isDevUser
                    ? "ring-orange-600 dark:ring-orange-400"
                    : "ring-slate-600 dark:ring-slate-400"
                )}
              >
                <AvatarFallback
                  className={cn(
                    "text-xs font-semibold",
                    userRole === "super_admin"
                      ? "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200"
                      : userRole === "dev" || isDevUser
                      ? "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-200"
                      : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                  )}
                >
                  {userInitials}
                </AvatarFallback>
              </Avatar>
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
          <DropdownMenuContent className="w-72 rounded-[10px] p-2.5 shadow-xl border-border/80" align="end" forceMount>
            <DropdownMenuLabel className="font-normal px-2.5 py-2.5">
              <div className="flex flex-col items-center text-center space-y-2">
                <Avatar
                  className={cn(
                    "h-11 w-11 shrink-0 ring-2",
                    userRole === "super_admin"
                      ? "ring-purple-700 dark:ring-purple-400"
                      : userRole === "dev" || isDevUser
                      ? "ring-orange-600 dark:ring-orange-400"
                      : "ring-slate-600 dark:ring-slate-400"
                  )}
                >
                  <AvatarFallback
                    className={cn(
                      "text-sm font-semibold",
                      userRole === "super_admin"
                        ? "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200"
                        : userRole === "dev" || isDevUser
                        ? "bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-200"
                        : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                    )}
                  >
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
                <div className="w-full space-y-1.5">
                  <p className="text-sm font-semibold leading-none truncate text-foreground">
                    {formatDisplayName(currentUser?.displayName) || "Medical Staff"}
                  </p>
                  <div className="flex justify-center">
                    {(() => {
                      const roleInfo = getRoleDisplay(userRole || currentUser?.role)
                      return (
                        <Badge
                          variant="outline"
                          className={cn(
                            "role-pill-shimmer text-[10px] px-2.5 py-0.5 h-5 font-medium rounded-full shrink-0",
                            getRoleBadgeClass(roleInfo.variant)
                          )}
                        >
                          {roleInfo.label}
                        </Badge>
                      )
                    })()}
                  </div>
                  <p className="text-xs leading-none text-muted-foreground truncate pt-0.5">
                    {currentUser?.email || "user@ehr.local"}
                  </p>
                </div>
                <div className="w-full pt-1.5 border-t border-border/40">
                  <p className="text-[11px] leading-tight text-muted-foreground font-medium truncate">
                    {hospitalName || "Hospital"}
                  </p>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator className="my-1.5" />
            {userRole === 'super_admin' && (
              <DropdownMenuItem asChild className="rounded-lg px-2.5 py-2">
                <Link
                  href="/staff"
                  className="flex items-center gap-2.5 cursor-pointer font-medium text-slate-700 dark:text-slate-200"
                >
                  <Users2 className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span>Staff</span>
                </Link>
              </DropdownMenuItem>
            )}
            {hasPermission(userRole, 'canViewActivityLog') && (
              <DropdownMenuItem asChild className="rounded-lg px-2.5 py-2">
                <Link
                  href="/activity"
                  className="flex items-center justify-between gap-2.5 cursor-pointer font-medium text-slate-700 dark:text-slate-200"
                >
                  <span className="flex items-center gap-2.5">
                    <ClipboardList className="h-4 w-4 text-muted-foreground shrink-0" />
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
            <DropdownMenuItem asChild className="rounded-lg px-2.5 py-2">
              <Link
                href="/settings"
                className="flex items-center gap-2.5 cursor-pointer font-medium text-slate-700 dark:text-slate-200"
              >
                <Settings className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>Settings</span>
              </Link>
            </DropdownMenuItem>
            {isDevUser && (
              <>
                <DropdownMenuItem asChild className="rounded-lg px-2.5 py-2">
                  <Link
                    href="/console"
                    className="flex items-center gap-2.5 cursor-pointer font-medium text-slate-700 dark:text-slate-200"
                  >
                    <TerminalSquare className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>Developer Console</span>
                  </Link>
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuSeparator className="my-2" />
            <DropdownMenuItem
              onClick={handleSignOut}
              className="mt-1 justify-center rounded-lg bg-red-500/85 px-3 py-2 text-center font-medium text-white cursor-pointer hover:bg-red-500 focus:bg-red-500 focus:text-white"
            >
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}

