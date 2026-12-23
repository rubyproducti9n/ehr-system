'use client'

import React from 'react'
import Link from 'next/link'
import { Wrench, ClipboardList, Sparkles, Home, ArrowRight } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

const BETA_FEATURES = [
  {
    title: 'Dev Sandbox',
    description: 'Testing sandbox for clinical AI extraction and document workflows.',
    href: '/dev',
    icon: Wrench,
  },
  {
    title: 'Corrections',
    description: 'Review and manage AI field corrections and feedback logs.',
    href: '/dev/corrections',
    icon: ClipboardList,
  },
  {
    title: 'Gemini Extraction',
    description: 'Experimental Gemini-powered OCR and structured medical extraction.',
    href: '/dev/gemini',
    icon: Sparkles,
  },
  {
    title: 'Home',
    description: 'Public landing page placeholder currently in development.',
    href: '/home',
    icon: Home,
  },
]

export default function ConsoleBetaPage() {
  return (
    <div
      className="w-full min-h-full py-5 px-4 sm:px-6 space-y-5"
      style={{
        fontFamily: 'var(--font-dm-sans), sans-serif',
        backgroundColor: 'var(--paper)',
        color: 'var(--ink)',
      }}
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--line)' }}>
        <p className="text-sm text-muted-foreground">
          Features currently in the testing phase. Developer access only.
        </p>
        <Badge variant="outline" className="text-[10px] uppercase tracking-wider">
          Beta
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {BETA_FEATURES.map((item) => {
          const Icon = item.icon
          return (
            <Link key={item.href} href={item.href} className="group block">
              <Card className="h-full transition-colors group-hover:border-primary/50">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-4 w-4" />
                      </div>
                      <CardTitle className="text-base">{item.title}</CardTitle>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                </CardHeader>
                <CardContent>
                  <CardDescription>{item.description}</CardDescription>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
