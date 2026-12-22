'use client'

import { useEffect } from 'react'

export default function GlobalError() {
  useEffect(() => {
    window.location.replace('/errors/500.html')
  }, [])

  return (
    <html lang="en">
      <body
        style={{
          minHeight: '100vh',
          margin: 0,
          backgroundColor: '#F7F4EE',
          color: '#10231F',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily: 'sans-serif',
          textAlign: 'center',
        }}
      >
        <h1 style={{ fontSize: '2rem', fontWeight: 400, marginBottom: '12px' }}>
          Something went wrong.
        </h1>
        <p style={{ color: '#4A5A55', marginBottom: '24px' }}>
          An unexpected error occurred. Please return to the home page.
        </p>
        <a
          href="/"
          style={{
            backgroundColor: '#0F3D3A',
            color: '#F7F4EE',
            padding: '12px 22px',
            borderRadius: '6px',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: '15px',
          }}
        >
          Return to home
        </a>
      </body>
    </html>
  )
}
