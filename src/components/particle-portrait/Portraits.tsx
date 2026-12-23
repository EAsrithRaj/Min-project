import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { profiles } from '../../data'
import type { ProfileId } from '../../data/profile'
import type { Cloud, SampleJob } from './cloud'
import { loadSurface, type Surface } from './surface'
import { makeRenderer, type Lighting } from './renderer'

type Models = Partial<Record<ProfileId, Surface | null>>
type Sample = { id: ProfileId; count: number; cloud: Cloud }
const compact = '(max-width: 640px), (pointer: coarse) and (max-height: 540px)'
const pointCount = () => matchMedia(compact).matches ? 26000 : 66000

function sample(job: SampleJob, progress: (fraction: number) => void, done: (cloud: Cloud) => void) {
  let worker: Worker | undefined
  let cancelled = false
  async function local() {
    worker?.terminate()
    const { sculpt } = await import('./cloud')
    if (!cancelled) done(sculpt(job, progress))
  }
  try {
    worker = new Worker(new URL('./sculpt.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<number | Cloud>) => {
      if (typeof data === 'number') progress(data)
      else {
        worker?.terminate()
        done(data)
      }
    }
    worker.onerror = event => { event.preventDefault(); void local() }
    // Keep the original arrays attached to the static meshes for reverse travel.
    worker.postMessage(job)
  } catch {
    void local()
  }
  return () => { cancelled = true; worker?.terminate() }
}

export default function Portraits({ active, selected, entered, still, highlight }: Lighting) {
  const group = useRef<HTMLDivElement>(null)
  const renderer = useRef<ReturnType<typeof makeRenderer> | null>(null)
  const requests = useRef(new Map<ProfileId, AbortController>())
  const [models, setModels] = useState<Models>({})
  const [count, setCount] = useState(pointCount)
  const [sampled, setSampled] = useState<Sample>()
  const [progress, setProgress] = useState(0)
  const portrait = selected && entered ? selected : null
  const model = portrait ? models[portrait] : undefined
  const cloud = sampled && sampled.id === selected && sampled.count === count ? sampled.cloud : undefined

  useLayoutEffect(() => {
    const view = makeRenderer(group.current!)
    renderer.current = view
    const media = matchMedia(compact)
    const resize = () => setCount(pointCount())
    media.addEventListener('change', resize)
    const pending = requests.current
    return () => {
      media.removeEventListener('change', resize)
      for (const request of pending.values()) request.abort()
      pending.clear()
      view.dispose()
      renderer.current = null
    }
  }, [])

  useEffect(() => {
    // A direct profile URL only needs one model. Fetch the other on return.
    const start = requestAnimationFrame(() => {
      for (const { id, portrait } of profiles) {
        if ((selected && id !== selected) || models[id] || requests.current.has(id)) continue
        const request = new AbortController()
        requests.current.set(id, request)
        loadSurface(portrait, request.signal).then(surface => {
          if (!request.signal.aborted) setModels(prev => ({ ...prev, [id]: surface }))
        }).catch(() => {
          if (!request.signal.aborted) setModels(prev => ({ ...prev, [id]: null }))
        })
      }
    })
    return () => cancelAnimationFrame(start)
  }, [selected, models])

  useEffect(() => {
    if (!selected) setSampled(undefined)
    if (!portrait || !model || cloud) return
    let release = 0, frame = 0, target = .18
    const start = performance.now()
    // Keep the circumference and the number in sync, even on a cache hit.
    function drawProgress(now: number) {
      const shown = Math.min(target, Math.max(0, now - start) / 310)
      setProgress(shown)
      if (shown < 1) frame = requestAnimationFrame(drawProgress)
    }
    if (!still) frame = requestAnimationFrame(drawProgress)
    const cancel = sample({ surface: model, count }, value => { target = .18 + value * .82 }, result => {
      target = 1
      release = window.setTimeout(() => setSampled({ id: portrait, count, cloud: result }), still ? 0 : 380)
    })
    return () => { cancel(); clearTimeout(release); cancelAnimationFrame(frame); setProgress(0) }
  }, [selected, portrait, model, cloud, count, still])

  useLayoutEffect(() => {
    renderer.current?.update({ active, selected, entered, still, highlight }, models, cloud)
  }, [active, selected, entered, still, highlight, models, cloud])

  return (
    <div className="portraits" ref={group} aria-hidden="true">
      {profiles.map(person => (
        <canvas className="poster" key={person.id} data-lit={highlight && highlight === person.id} />
      ))}
      <canvas className="sculptures" />
      {profiles.map(({ id }) => {
        if (selected && selected !== id) return null
        if (models[id] === null) return <span key={id} className="bust-error caption" data-person-id={id}>Portrait unavailable</span>
        if (portrait !== id || cloud || still) return null
        return (
          <div key={id} className="assembly-ring" data-person-id={id}>
            <svg viewBox="0 0 100 100" fill="none">
              <circle cx="50" cy="50" r="48" stroke="currentColor" strokeOpacity=".18" />
              <circle cx="50" cy="50" r="48" pathLength="1" stroke="currentColor"
                strokeDasharray="1" strokeDashoffset={1 - progress} transform="rotate(-90 50 50)" />
            </svg>
            <span className="caption">{Math.round(progress * 100)}%</span>
          </div>
        )
      })}
    </div>
  )
}
