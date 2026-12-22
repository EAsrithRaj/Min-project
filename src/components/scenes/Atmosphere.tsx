import { useEffect, useRef } from 'react'

/** A faint two-dimensional dust layer. It doesn't need a WebGL context. */
export function Atmosphere({ still }: { still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const context = canvas.getContext('2d')
    if (!context) return

    let width = 0, height = 0, frame = 0, last = -100
    // Keep the pattern steady when the browser's address bar resizes the viewport.
    let seed = 133
    const rand = () => ((seed = Math.imul(16807, seed) >>> 0) / 4294967296)
    const dust = Array.from({ length: 350 }, () => ({
      x: rand(), y: rand(), z: rand(), phase: rand() * 6.283, strength: rand(),
    }))

    function paint(ms: number) {
      const ctx = context!
      const time = ms * .001
      const count = Math.min(dust.length, 72 + Math.round(width * height / 5200))
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = '#e7ceab'
      for (let i = 0; i < count; i++) {
        const { x, y, z, phase, strength } = dust[i]
        const fade = Math.sin(time * .52 + phase)
        const px = width * x + 11 * z * Math.cos(time * .21 + phase)
        const py = ((height * y - time * (.7 + z * 2.6)) % height + height) % height
        const radius = .45 + z ** 5 * 1.12
        ctx.globalAlpha = (.07 + strength ** 3 * .56) * (.7 + .3 * fade)
        ctx.beginPath()
        ctx.arc(px, py, radius, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    function tick(ms: number) {
      if (ms - last >= 1000 / 24) {
        paint(ms)
        last = ms
      }
      frame = requestAnimationFrame(tick)
    }

    const resize = new ResizeObserver(() => {
      const ratio = Math.min(1.5, window.devicePixelRatio)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = width * ratio
      canvas.height = height * ratio
      context.scale(ratio, ratio)
      paint(still ? 0 : performance.now())
    })
    resize.observe(canvas)
    if (!still) frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
    }
  }, [still])

  return <canvas ref={ref} className="dust" aria-hidden="true" />
}
