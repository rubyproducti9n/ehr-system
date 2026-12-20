'use client'

import React, { useEffect, useRef } from 'react'

interface SphereLoaderProps {
  size?: number
  className?: string
}

/**
 * Minimal dot-matrix sphere loader using design tokens only.
 * Respects prefers-reduced-motion with a static breathing fallback.
 */
export function SphereLoader({ size = 200, className }: SphereLoaderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = size * dpr
    canvas.height = size * dpr
    ctx.scale(dpr, dpr)

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const radius = size * 0.42
    const cx = size / 2
    const cy = size / 2
    const count = size >= 120 ? 160 : 72

    // Fibonacci sphere points
    const pts: Array<{ x: number; y: number; z: number }> = []
    const golden = Math.PI * (3 - Math.sqrt(5))
    for (let i = 0; i < count; i++) {
      const y = 1 - (i / (count - 1)) * 2
      const r = Math.sqrt(1 - y * y)
      const theta = golden * i
      pts.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r })
    }

    let rafId = 0
    let start = performance.now()

    const render = (now: number) => {
      const t = (now - start) / 1000
      const angle = reducedMotion ? 0.35 : t * 1.014
      const cosA = Math.cos(angle)
      const sinA = Math.sin(angle)

      ctx.clearRect(0, 0, size, size)

      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]
        const rx = p.x * cosA - p.z * sinA
        const rz = p.x * sinA + p.z * cosA
        const depth = (rz + 1) / 2 // 0 (back) .. 1 (front)
        const px = cx + rx * radius
        const py = cy + p.y * radius
        const dotR = (size >= 120 ? 1.2 : 0.9) + depth * (size >= 120 ? 1.6 : 1.0)
        const alpha = 0.16 + depth * 0.78

        ctx.beginPath()
        ctx.arc(px, py, dotR, 0, Math.PI * 2)
        // Smooth fade-in/out blend from cypress (15,61,58) to brass (181,138,62)
        const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
        const smooth = (v: number) => v * v * (3 - 2 * v)
        const dBlend = smooth(clamp01((depth - 0.72) / 0.23))
        const yBlend = smooth(clamp01((0.05 - p.y) / 0.4))
        const pulse = reducedMotion ? 1 : 0.7 + 0.3 * Math.sin(t * 1.4)
        const brassMix = dBlend * yBlend * pulse
        const r = Math.round(15 + (181 - 15) * brassMix)
        const g = Math.round(61 + (138 - 61) * brassMix)
        const b = Math.round(58 + (62 - 58) * brassMix)
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`
        ctx.fill()
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render)
      }
    }

    rafId = requestAnimationFrame(render)
    return () => cancelAnimationFrame(rafId)
  }, [size])

  return (
    <div
      role="status"
      aria-label="Loading"
      className={className}
      style={{ width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
    >
      <canvas ref={canvasRef} style={{ width: size, height: size }} />
    </div>
  )
}
