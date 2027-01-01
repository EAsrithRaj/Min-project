import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { profiles } from '../../data'
import { createMorphEngine, type MorphSceneLayout } from '../particle-portrait/morph-engine'
import { getCachedSurface } from '../particle-portrait/surface'

export interface MorphHandle {
  setProgress: (p: number) => void
  measure: () => void
}

interface Props {
  active: boolean
  reduced: boolean
  onHandle: (handle: MorphHandle | null) => void
  onReadyChange?: (ready: boolean) => void
}

/**
 * Computes the un-transformed rest geometry of both hands and both gallery bust columns
 * so the morph works identically even if loaded mid-scroll or resized.
 */
function measureMorphLayout(stage: HTMLElement): MorphSceneLayout | null {
  const vw = stage.clientWidth
  const vh = stage.clientHeight
  if (!vw || !vh) return null
  const adam = stage.querySelector<HTMLImageElement>('.hand--adam')
  const god = stage.querySelector<HTMLImageElement>('.hand--god')
  const exhibition = stage.querySelector<HTMLElement>('.exhibition')
  if (!adam || !god || !exhibition) return null

  const adamW = adam.offsetWidth
  const adamH = adam.offsetHeight
  const godW = god.offsetWidth
  const godH = god.offsetHeight
  const reaching = stage.querySelector<HTMLElement>('.reaching')
  const tipsRatio = reaching ? parseFloat(getComputedStyle(reaching).getPropertyValue('--tips')) / 100 || 0.35 : 0.35
  const tipsY = vh * tipsRatio

  // Match `opening.css` rest positions (.hand--adam: right 51%, translateY(-53%); .hand--god: left 51%, translateY(-50%)).
  const handLeft = { x: vw * 0.49 - adamW, y: tipsY - adamH * 0.53, w: adamW, h: adamH }
  const handRight = { x: vw * 0.51, y: tipsY - godH * 0.50, w: godW, h: godH }

  // Match `developers.css` rest geometry (.exhibition: left 50%, top var(--baseline), transform translate(-50%, -100%)).
  const exW = exhibition.offsetWidth
  const exH = exhibition.offsetHeight
  const exLeft = (vw - exW) * 0.5
  const exTop = exhibition.offsetTop - exH
  const colW = exW * 0.5
  if (!exW || !exH) return null

  return {
    vw,
    vh,
    handLeft,
    handRight,
    bustLeft: { x: exLeft, y: exTop, w: colW, h: exH },
    bustRight: { x: exLeft + colW, y: exTop, w: colW, h: exH },
  }
}

export function OpeningMorph({ active, reduced, onHandle, onReadyChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<ReturnType<typeof createMorphEngine>>(null)
  const [revision, restore] = useState(0)

  useLayoutEffect(() => {
    if (reduced || !active || !canvasRef.current) {
      onHandle(null)
      onReadyChange?.(false)
      return
    }
    const stage = canvasRef.current.closest<HTMLElement>('.stage')
    if (!stage) return

    const canvas = canvasRef.current
    const engine = createMorphEngine(canvas)
    engineRef.current = engine
    if (!engine) {
      onHandle(null)
      onReadyChange?.(false)
      return
    }
    const lost = (event: Event) => {
      event.preventDefault()
      onHandle(null)
      engineRef.current = null
      engine.dispose()
      onReadyChange?.(false)
    }
    const restored = () => restore(value => value + 1)
    canvas.addEventListener('webglcontextlost', lost)
    canvas.addEventListener('webglcontextrestored', restored)
    engine.handsReady.then(() => {
      if (engineRef.current === engine) measure()
    }).catch(() => {
      if (engineRef.current === engine) onReadyChange?.(false)
    })

    const measure = () => {
      const layout = measureMorphLayout(stage)
      if (layout) engine.setLayout(layout)
      onReadyChange?.(engine.isReady())
    }
    measure()

    const handle: MorphHandle = {
      setProgress(p: number) {
        engine.render(p)
      },
      measure,
    }
    onHandle(handle)

    const resize = new ResizeObserver(measure)
    resize.observe(stage)
    for (const image of stage.querySelectorAll('.reaching .hand')) resize.observe(image)

    return () => {
      resize.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      canvas.removeEventListener('webglcontextrestored', restored)
      onHandle(null)
      onReadyChange?.(false)
      engine.dispose()
      engineRef.current = null
    }
  }, [active, reduced, onHandle, onReadyChange, revision])

  // Load both GLBs lazily into the shared surface cache once the opening is painted (skipped on direct ?profile= loads).
  useEffect(() => {
    if (reduced || !active) return
    const controller = new AbortController()
    const sushanthPath = profiles.find(p => p.id === 'sushanth')?.portrait
    const asrithPath = profiles.find(p => p.id === 'asrith')?.portrait
    if (!sushanthPath?.endsWith('.glb') || !asrithPath?.endsWith('.glb')) return

    Promise.all([
      getCachedSurface(sushanthPath, controller.signal),
      getCachedSurface(asrithPath, controller.signal),
    ]).then(([sushanth, asrith]) => {
      if (controller.signal.aborted || !engineRef.current) return
      engineRef.current.setSurfaces(sushanth, asrith)
      onReadyChange?.(engineRef.current.isReady())
    }).catch(() => {
      if (!controller.signal.aborted) onReadyChange?.(false)
    })

    return () => controller.abort()
  }, [active, reduced, onReadyChange, revision])

  if (reduced || !active) return null

  return (
    <canvas
      ref={canvasRef}
      className="opening-morph"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 1 }}
      aria-hidden="true"
    />
  )
}
