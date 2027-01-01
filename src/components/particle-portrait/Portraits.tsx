import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { profiles } from '../../data'
import type { ProfileId } from '../../data/profile'
import { sculpt, type Cloud } from './cloud'
import { BUST_CONFIG } from './bust-config'
import { createDitherEngine, type DitherState, type PortraitTravel } from './dither-engine'
import { getCachedSurface, type Surface } from './surface'
import { loadPhoto, type PhotoCloud } from './photo'

type Source = Surface | PhotoCloud | null
type Models = Partial<Record<ProfileId, Source>>
type FallbackClouds = Partial<Record<ProfileId, Cloud>>

const compact = '(max-width: 640px), (pointer: coarse) and (max-height: 540px)'
const isCompact = () => matchMedia(compact).matches

export default function Portraits({ active, selected, entered, still, highlight, travel }: DitherState & { travel: PortraitTravel }) {
  const group = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engine = useRef<ReturnType<typeof createDitherEngine>>(null)
  const requests = useRef(new Map<ProfileId, AbortController>())
  const [models, setModels] = useState<Models>({})
  const [small, setSmall] = useState(isCompact)
  const [fallback, setFallback] = useState(false)
  const [fallbackClouds, setFallbackClouds] = useState<FallbackClouds>({})
  const [profileCloud, setProfileCloud] = useState<{ id: ProfileId; cloud: Cloud }>()
  const portrait = selected && entered ? selected : null

  useLayoutEffect(() => {
    const view = createDitherEngine(
      canvasRef.current!,
      group.current!,
      travel,
      () => setFallback(true),
      () => setFallback(false),
    )
    engine.current = view
    if (!view) setFallback(true)
    const media = matchMedia(compact)
    const resize = () => setSmall(media.matches)
    media.addEventListener('change', resize)
    const pending = requests.current
    return () => {
      media.removeEventListener('change', resize)
      for (const request of pending.values()) request.abort()
      pending.clear()
      view?.dispose()
      engine.current = null
    }
  }, [travel])

  useEffect(() => {
    // Direct profile links need only one source. Fetch the sibling on return.
    const start = requestAnimationFrame(() => {
      for (const { id, portrait: path } of profiles) {
        if ((selected && id !== selected) || models[id] !== undefined || requests.current.has(id)) continue
        const request = new AbortController()
        requests.current.set(id, request)
        const load = path.endsWith('.points') ? loadPhoto : getCachedSurface
        load(path, request.signal).then(surface => {
          if (!request.signal.aborted) setModels(prev => ({ ...prev, [id]: surface }))
        }).catch(() => {
          if (!request.signal.aborted) setModels(prev => ({ ...prev, [id]: null }))
        })
      }
    })
    return () => cancelAnimationFrame(start)
  }, [selected, models])

  useLayoutEffect(() => {
    const surfaces: Partial<Record<ProfileId, Surface | null>> = {}
    for (const { id } of profiles) {
      const m = models[id]
      if (m === null) surfaces[id] = null
      else if (m && !('diameters' in m)) surfaces[id] = m
    }
    engine.current?.update({ active, selected, entered, still, highlight }, surfaces, small)
  }, [active, selected, entered, still, highlight, models, small])

  // Lazy 2D halftone fallback: imported and sampled only when WebGL2 is unavailable or lost.
  useEffect(() => {
    if (!fallback || !active) return
    let cancelled = false
    let resize: ResizeObserver | undefined
    import('./poster').then(({ paintCloud, paintPhoto }) => {
      if (cancelled || !group.current) return
      const posters = group.current.querySelectorAll<HTMLCanvasElement>('.poster')
      const targetProfile = portrait
      const renderFallback = () => {
        if (targetProfile) group.current!.dataset.render = models[targetProfile] === null ? 'unavailable' : 'settled'
        else group.current!.dataset.render = 'gallery'
        profiles.forEach(({ id }, i) => {
          const poster = posters[i]
          if (!poster) return
          const src = models[id]
          if (!src || (selected && selected !== id)) {
            poster.width = 0
            delete poster.dataset.paint
            return
          }
          if ('diameters' in src) {
            paintPhoto(poster, src, small)
            return
          }
          const config = BUST_CONFIG[id]
          if (targetProfile === id) {
            let c = profileCloud?.id === id ? profileCloud.cloud : undefined
            if (!c) {
              c = sculpt({ surface: src, count: small ? 18000 : 32000, angle: config.profileYaw, profile: true, config }, () => {})
              if (!cancelled) setProfileCloud({ id, cloud: c })
            }
            paintCloud(poster, c, true, config)
          } else {
            let c = fallbackClouds[id]
            if (!c) {
              c = sculpt({ surface: src, count: small ? 11000 : 20000, angle: config.galleryYaw, profile: false, config }, () => {})
              if (!cancelled) setFallbackClouds(prev => ({ ...prev, [id]: c }))
            }
            paintCloud(poster, c, false, config)
          }
        })
      }
      renderFallback()
      resize = new ResizeObserver(renderFallback)
      resize.observe(group.current)
    })
    return () => {
      cancelled = true
      resize?.disconnect()
    }
  }, [fallback, active, selected, portrait, models, small, fallbackClouds, profileCloud])

  return (
    <div className="portraits" ref={group} aria-hidden="true">
      {profiles.map(({ id, portrait: path }) => {
        const staticPhoto = !selected && path.endsWith('.points')
        return <canvas key={id} className="poster" data-lit={staticPhoto ? undefined : highlight && highlight === id} />
      })}
      <canvas ref={canvasRef} className="sculptures" />
      {profiles.map(({ id }) => {
        if (selected && selected !== id) return null
        if (models[id] === null) return <span key={id} className="bust-error caption" data-person-id={id}>Portrait unavailable</span>
        if (portrait !== id || models[id] !== undefined || still) return null
        return (
          <div key={id} className="assembly-ring" data-person-id={id}>
            <svg viewBox="0 0 100 100" fill="none">
              <circle cx="50" cy="50" r="48" stroke="currentColor" strokeOpacity=".22" />
            </svg>
            <span className="caption">Loading</span>
          </div>
        )
      })}
    </div>
  )
}
