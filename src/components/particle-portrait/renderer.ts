import { profiles } from '../../data'
import type { ProfileId } from '../../data/profile'
import type { Cloud } from './cloud'
import type { PhotoCloud } from './photo'
import { assemblySeconds, portraitCenter, portraitHeight, sweepSeconds } from './particles'
import { paintCloud, paintPhoto } from './poster'
import { createStudio } from './studio'
import { createFlow } from './flow'

export interface Lighting {
  highlight: ProfileId | null
  selected: ProfileId | null
  active: boolean
  entered: boolean
  still: boolean
}

type Points = Cloud | PhotoCloud
export type Gallery = Partial<Record<ProfileId, Points | null>>

export function makeRenderer(root: HTMLDivElement) {
  const canvas = root.querySelector<HTMLCanvasElement>('.sculptures')!
  const posters = root.querySelectorAll<HTMLCanvasElement>('.poster')
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' })
  const flow = createFlow()
  let studio = context ? createStudio(canvas, context, flow.texture) : null
  let state: Lighting
  let models: Gallery = {}
  let cloud: Points | undefined
  let small = false
  let frame = 0, last = 0, elapsed = 0, clock = 0
  let yaw = 0, pitch = 0, lightX = 3, lightY = 3
  let pointer = false, x = 0, y = 0
  const profile = () => !!state.selected && state.entered
  const canAnimate = () => !!studio && state?.active && !state.still && !document.hidden &&
    (!state.selected || (state.entered && !!cloud))

  function wake() {
    if (!frame && canAnimate()) frame = requestAnimationFrame(tick)
  }

  function release() {
    pointer = false
    flow.release()
    wake()
  }

  function point(event: PointerEvent) {
    if (!event.isPrimary || !canAnimate()) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.height) return
    const u = (event.clientX - rect.left - rect.width / 2) / rect.height
    const v = (rect.top + rect.height / 2 - event.clientY) / rect.height
    const edge = profile() ? .52 : rect.width / rect.height * .5
    const top = .53
    if (Math.abs(u) > edge || Math.abs(v) > top) {
      if (pointer) {
        // Include the last segment even if a fast swipe leaves the canvas.
        const end = Math.min(
          Math.abs(u) > edge ? (Math.sign(u) * edge - x) / (u - x) : 1,
          Math.abs(v) > top ? (Math.sign(v) * top - y) / (v - y) : 1,
        )
        flow.move(x + (u - x) * end, y + (v - y) * end)
        release()
      }
      return
    }
    x = u
    y = v
    pointer = true
    flow.move(x, y)
    wake()
  }

  function lift(event: PointerEvent) {
    if (event.isPrimary && event.pointerType !== 'mouse') release()
  }

  function tick(now: number) {
    frame = 0
    if (!studio || !state.active || document.hidden) return
    const dt = last ? Math.min(.08, Math.max(0, (now - last) / 1000)) : 1 / 60
    const idle = profile() && elapsed >= assemblySeconds + sweepSeconds && !flow.moving
    if (last && dt < 1 / (idle ? 30 : 60) - .001 && !state.still) { wake(); return }
    last = now
    clock += dt
    const { still, selected, highlight } = state
    const disturbed = !still && flow.step(dt)
    studio.clear()
    if (profile()) {
      if (!cloud) return
      elapsed = still ? assemblySeconds + sweepSeconds : elapsed + dt
      const blend = 1 - Math.exp(-dt * 5.2)
      const proximity = pointer ? Math.max(0, Math.min(1, (.52 - Math.hypot(x, y - .1)) * 5)) : 0
      const u = proximity * Math.tanh(x * 3)
      const v = proximity * Math.tanh((y - .1) * 3)
      yaw += (.073 * u - yaw) * blend
      pitch += (-.036 * v - pitch) * blend
      lightX += ((pointer ? x * portraitHeight : 3) - lightX) * blend
      lightY += ((pointer ? portraitCenter + y * portraitHeight : 3) - lightY) * blend
      const assembly = Math.min(1, elapsed / assemblySeconds)
      const sweep = Math.max(0, (elapsed - assemblySeconds) / sweepSeconds)
      const phase = assembly < 1 ? 'assembling' : sweep < 1 ? 'sweep' : 'settled'
      if (root.dataset.render !== phase) root.dataset.render = phase
      studio.draw(cloud, 0, small, clock, !still, 1, assembly, sweep < 1 ? 1.58 - 2.7 * sweep : 3,
        still ? 0 : yaw, still ? 0 : pitch, still ? 3 : lightX, still ? 3 : lightY)
      if (canvas.dataset.ready !== 'true') canvas.dataset.ready = 'true'
      wake()
      return
    }
    let loaded = false, pending = false
    profiles.forEach(({ id }, i) => {
      if (selected && selected !== id) return
      const source = models[id]
      if (!source) { pending ||= source === undefined; return }
      loaded = true
      studio!.draw(source, i, small, clock, !still && !selected, !highlight || highlight === id ? 1 : .45)
    })
    const ready = pending ? 'partial' : 'true'
    if (!loaded) delete canvas.dataset.ready
    else if (canvas.dataset.ready !== ready) canvas.dataset.ready = ready
    if (disturbed) wake()
    else last = 0
  }

  function resetPointer() {
    pointer = false
    flow.reset()
    yaw = pitch = 0
    lightX = lightY = 3
  }

  function render() {
    cancelAnimationFrame(frame)
    frame = last = 0
    if (!state?.active || document.hidden) { resetPointer(); return }
    if (!profile()) root.dataset.render = 'gallery'
    else if (!cloud) root.dataset.render = models[state.selected!] === null ? 'unavailable' : 'loading'
    if (studio) {
      studio.retain(new Set([cloud, ...Object.values(models)]))
      studio.resize(profile(), small)
      if (profile() && !cloud) delete canvas.dataset.ready
      tick(performance.now())
      return
    }
    if (profile() && cloud) root.dataset.render = 'settled'
    profiles.forEach(({ id }, i) => {
      const source = profile() ? cloud : models[id]
      const poster = posters[i]
      if (!source || (state.selected && state.selected !== id)) {
        poster.width = 0
        delete poster.dataset.paint
      } else if ('diameters' in source) paintPhoto(poster, source, small)
      else paintCloud(poster, source, profile())
    })
  }

  function contextLost(event: Event) {
    event.preventDefault()
    studio?.dispose()
    studio = null
    delete canvas.dataset.ready
    resetPointer()
    render()
  }
  function restore() {
    if (!context) return
    studio = createStudio(canvas, context, flow.texture)
    render()
  }

  const resize = new ResizeObserver(render)
  resize.observe(canvas)
  window.addEventListener('pointermove', point, { passive: true })
  window.addEventListener('pointerdown', point, { passive: true })
  window.addEventListener('pointerup', lift, { passive: true })
  window.addEventListener('pointercancel', release)
  window.addEventListener('blur', release)
  document.documentElement.addEventListener('pointerleave', release)
  document.addEventListener('visibilitychange', render)
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', restore)

  return {
    update(next: Lighting, sources: Gallery, points: Points | undefined, compact: boolean) {
      if (next.selected !== state?.selected) elapsed = 0
      if (next.still || next.selected !== state?.selected || next.entered !== state?.entered) resetPointer()
      state = next
      small = compact
      models = sources
      cloud = points
      if (cloud && state.entered) {
        const count = small && 'diameters' in cloud ? cloud.mobileCount : cloud.positions.length / 3
        root.dataset.points = String(count)
      } else delete root.dataset.points
      render()
    },
    dispose() {
      cancelAnimationFrame(frame)
      resize.disconnect()
      window.removeEventListener('pointermove', point)
      window.removeEventListener('pointerdown', point)
      window.removeEventListener('pointerup', lift)
      window.removeEventListener('pointercancel', release)
      window.removeEventListener('blur', release)
      document.documentElement.removeEventListener('pointerleave', release)
      document.removeEventListener('visibilitychange', render)
      canvas.removeEventListener('webglcontextlost', contextLost)
      canvas.removeEventListener('webglcontextrestored', restore)
      studio?.dispose()
      flow.dispose()
      delete canvas.dataset.ready
    },
  }
}
