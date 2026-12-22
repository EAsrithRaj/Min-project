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
    const compact = matchMedia('(max-width: 640px)').matches
    const sources = profiles.map(profile => profile.portrait)
    let cancelled = false
    let worker: Worker | undefined
    const finish = (clouds: Cloud[]) => {
      worker?.terminate()
      if (!cancelled) setClouds(clouds)
    }
    // Photographs use the DOM decoder. Procedural profiles can generate
    // and transfer both arrays off the scrolling thread.
    const local = () => Promise.all(sources.map(source => createCloud(source, compact))).then(finish)
    const start = requestAnimationFrame(() => {
      if (!sources.every(source => source.kind === 'sculpture') || !window.Worker) {
        void local()
        return
      }
      try {
        worker = new Worker(new URL('./sculpt.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = (event: MessageEvent<Cloud[]>) => finish(event.data)
        worker.onerror = event => { event.preventDefault(); void local() }
        worker.postMessage({ studies: sources.map(source => source.study), compact })
      } catch {
        void local()
      }
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(start)
      worker?.terminate()
    }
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
      {profiles.map(person => <canvas key={person.id} className="poster" data-lit={highlight && highlight === person.id} />)}
      <canvas className="sculptures" ref={surface} />
    </div>
  )
}
