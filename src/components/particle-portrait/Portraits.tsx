import { useEffect, useRef, useState } from 'react'
import { profiles } from '../../data'
import { createCloud } from './photograph'
import { paintPoster } from './poster'
import type { Cloud } from './cloud'
import type { Lighting, makeRenderer } from './renderer'

type Renderer = ReturnType<typeof makeRenderer>

export function Portraits({ still, active, highlight, selected }: Lighting & { still: boolean }) {
  const group = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLCanvasElement>(null)
  const [clouds, setClouds] = useState<Cloud[]>()
  const [renderer, setRenderer] = useState<Renderer>()

  useEffect(() => {
    let cancelled = false
    const compact = matchMedia('(max-width: 640px)').matches
    const start = requestAnimationFrame(async () => {
      const data = await Promise.all(profiles.map(person => createCloud(person.portrait, compact)))
      if (!cancelled) setClouds(data)
    })
    return () => { cancelled = true; cancelAnimationFrame(start) }
  }, [])

  useEffect(() => {
    if (!clouds) return
    const posters = group.current!.querySelectorAll<HTMLCanvasElement>('.poster')
    const resize = new ResizeObserver(() => {
      posters.forEach((canvas, i) => paintPoster(canvas, clouds[i]))
    })
    resize.observe(group.current!)
    return () => resize.disconnect()
  }, [clouds])

  useEffect(() => {
    if (!clouds || still) return
    const canvas = surface.current!
    const context = canvas.getContext('webgl2', { alpha: true, powerPreference: 'low-power' })
    if (!context) return
    let disposed = false
    let engine: Renderer | undefined
    function stop() {
      disposed = true
      engine?.dispose()
      setRenderer(undefined)
    }
    canvas.addEventListener('webglcontextlost', stop)
    import('./renderer').then(({ makeRenderer }) => {
      if (disposed) return
      engine = makeRenderer(canvas, context, clouds)
      setRenderer(engine)
    }).catch(stop)
    return () => {
      canvas.removeEventListener('webglcontextlost', stop)
      stop()
    }
  }, [clouds, still])

  useEffect(() => {
    renderer?.update({ active, highlight, selected })
  }, [renderer, active, highlight, selected])

  return (
    <div ref={group} className="portraits" aria-hidden="true">
      {profiles.map(person => <canvas key={person.id} className="poster" />)}
      <canvas className="sculptures" ref={surface} />
    </div>
  )
}
