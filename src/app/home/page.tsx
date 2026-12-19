'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { onAuthStateChange } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Activity, Menu, X, Loader2 } from 'lucide-react'

export default function PublicHomePage() {
  const router = useRouter()
  const [authLoading, setAuthLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const unsub = onAuthStateChange((user) => {
      setIsAuthenticated(Boolean(user))
      setAuthLoading(false)
    })
    return () => unsub()
  }, [])

  const handleGoToConsole = () => {
    if (authLoading) return
    router.push(isAuthenticated ? '/' : '/login')
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Logo / Name */}
          <div className="flex items-center gap-2.5">
            <Activity className="h-5 w-5 text-primary shrink-0" />
            <span className="text-base font-bold tracking-tight font-lato">
              My Aarogyam
            </span>
          </div>

          {/* Center: Placeholder Nav (Desktop) */}
          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#about" className="hover:text-foreground transition-colors">
              About
            </a>
            <a href="#contact" className="hover:text-foreground transition-colors">
              Contact
            </a>
          </nav>

          {/* Right: Go to Console + Mobile Menu Toggle */}
          <div className="flex items-center gap-2">
            <Button
              onClick={handleGoToConsole}
              disabled={authLoading}
              size="sm"
              className="hidden sm:inline-flex gap-2"
            >
              {authLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Go to Console
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Collapsed Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t bg-card px-4 py-3 space-y-2">
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              Features
            </a>
            <a
              href="#about"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              About
            </a>
            <a
              href="#contact"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              Contact
            </a>
            <Button
              onClick={handleGoToConsole}
              disabled={authLoading}
              size="sm"
              className="w-full gap-2 mt-2"
            >
              {authLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Go to Console
            </Button>
          </div>
        )}
      </header>

      {/* Intentionally Empty Body Placeholder */}
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="text-center text-sm text-muted-foreground">
          My Aarogyam — Public Home (Placeholder)
        </div>
      </main>
    </div>
  )
}
