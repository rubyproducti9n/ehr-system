import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { Lato, Fraunces, Instrument_Sans, IBM_Plex_Mono, DM_Sans } from 'next/font/google'
import { Suspense } from 'react'
import { TopProgressBar } from '@/components/layout/TopProgressBar'
import './globals.css'

const geistSans = localFont({
  src: './fonts/GeistVF.woff',
  variable: '--font-geist-sans',
  weight: '100 900',
})
const geistMono = localFont({
  src: './fonts/GeistMonoVF.woff',
  variable: '--font-geist-mono',
  weight: '100 900',
})
const lato = Lato({
  subsets: ['latin'],
  weight: ['400', '700', '900'],
  variable: '--font-lato',
  display: 'swap',
})
const fraunces = Fraunces({
  subsets: ['latin'],
  axes: ['opsz', 'SOFT'],
  variable: '--font-fraunces',
  display: 'swap',
})
const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-instrument-sans',
  display: 'swap',
})
const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-ibm-plex-mono',
  display: 'swap',
})
const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-dm-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'My Aarogyam',
    template: '%s | My Aarogyam',
  },
  description:
    'Unified patient records, instant A4 digital prescriptions, smart scheduling, and AI-assisted document extraction—built for modern clinics and multi-hospital teams.',
  keywords: [
    'My Aarogyam',
    'EHR platform',
    'electronic health records',
    'digital prescriptions',
    'hospital management',
    'clinic management software',
    'patient records',
    'medical scheduling',
  ],
  authors: [{ name: 'My Aarogyam' }],
  creator: 'My Aarogyam',
  publisher: 'My Aarogyam',
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/logo.png?v=2',
    shortcut: '/logo.png?v=2',
    apple: '/logo.png?v=2',
  },
  openGraph: {
    type: 'website',
    siteName: 'My Aarogyam',
    title: 'My Aarogyam',
    description:
      'Unified patient records, instant A4 digital prescriptions, smart scheduling, and AI-assisted document extraction—built for modern clinics and multi-hospital teams.',
    images: [
      {
        url: '/logo.png',
        alt: 'My Aarogyam Logo',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'My Aarogyam',
    description:
      'Unified patient records, instant A4 digital prescriptions, smart scheduling, and AI-assisted document extraction—built for modern clinics and multi-hospital teams.',
    images: ['/logo.png'],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${lato.variable} ${fraunces.variable} ${instrumentSans.variable} ${ibmPlexMono.variable} ${dmSans.variable} antialiased min-h-screen font-sans`}
      >
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        {children}
      </body>
    </html>
  )
}
