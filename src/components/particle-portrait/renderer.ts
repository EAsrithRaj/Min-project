import { profiles } from '../../data'
import type { ProfileId } from '../../data/profile'
import type { Cloud } from './cloud'
import type { Surface } from './surface'
import { assemblySeconds, portraitCenter, portraitHeight, sweepSeconds } from './particles'
import { paintCloud, paintMarble } from './poster'
import { createStudio } from './studio'

export interface Lighting {
  highlight: ProfileId | null
  selected: ProfileId | null
  active: boolean
  entered: boolean
  still: boolean
}

export function makeRenderer(root: HTMLDivElement) {
  const canvas = root.querySelector<HTMLCanvasElement>('.sculptures')!
  const posters = root.querySelectorAll<HTMLCanvasElement>('.poster')
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  let studio = context ? createStudio(canvas, context) : null
  let state: Lighting
  let models: Partial<Record<ProfileId, Surface | null>>
  let cloud: Cloud | undefined
  let frame = 0, last = 0, elapsed = 0
  let pitch = 0, yaw = 0, lightX = -.24, lightY = .62
  let x = 0, y = 0, pointerUntil = 0

  function point(event: PointerEvent) {
    if (!state?.active || !state.entered || !cloud || !studio || state.still) return
    const rect = canvas.getBoundingClientRect()
    x = (event.clientX - rect.left - rect.width / 2) / rect.height * portraitHeight
    y = (rect.top + rect.height / 2 - event.clientY) / rect.height * portraitHeight
    pointerUntil = event.pointerType === 'touch' ? performance.now() + 1500 : Infinity
  }

  function release() { pointerUntil = 0 }

  function tick(now: number) {
    if (!studio || !cloud) return
    const dt = last ? Math.min(.25, (now - last) / 1000) : 0
    if (last && dt < 1 / 60 - .001) {
      frame = requestAnimationFrame(tick)
      return
    }
    const { still } = state
    last = now
    elapsed = still ? assemblySeconds + sweepSeconds : elapsed + dt
    const follow = now < pointerUntil
    const ease = 1 - Math.exp(-dt * 3.4)
    const targetX = follow ? Math.tanh(x * 1.6) : .24 * Math.sin(elapsed * .41)
    const targetY = follow ? Math.tanh((y - .21) * 1.8) : .19 * Math.sin(elapsed * .37)
    yaw += (.32 * targetX - yaw) * ease
    pitch += (-.13 * targetY - pitch) * ease
    lightX += ((follow ? Math.tanh(x) : -.18 + targetX) - lightX) * (1 - Math.exp(-dt * 6))
    lightY += ((follow ? portraitCenter + Math.tanh(y) : .56 + targetY) - lightY) * (1 - Math.exp(-dt * 6))
    const assembly = Math.min(1, elapsed / assemblySeconds)
    const sweep = Math.max(0, (elapsed - assemblySeconds) / sweepSeconds)
    const phase = assembly < 1 ? 'assembling' : sweep < 1 ? 'sweep' : 'settled'
    if (root.dataset.render !== phase) root.dataset.render = phase
    studio.begin(true)
    studio.portrait(elapsed, assembly, sweep < 1 ? 1.5 - 2.8 * sweep : 3, still,
      still ? 0 : yaw, still ? 0 : pitch, still ? -.24 : lightX, still ? .62 : lightY)
    canvas.dataset.ready = 'true'
    if (!still) frame = requestAnimationFrame(tick)
  }

  function render() {
    cancelAnimationFrame(frame)
    last = 0
    if (!state?.active || document.hidden) return
    const { selected, highlight, entered } = state
    const portrait = selected && entered
    if (portrait && cloud && studio) {
      tick(performance.now())
      return
    }
    // The gallery and guide are rendered only when something changes.
    studio?.begin(!!portrait)
    root.dataset.render = !portrait ? 'marble' : cloud ? 'settled' : 'loading'
    let loaded = false, pending = false
    profiles.forEach(({ id }, i) => {
      const surface = models[id]
      if (selected && id !== selected) return
      if (!surface) {
        if (surface === undefined) pending = true
        else if (portrait) root.dataset.render = 'unavailable'
        return
      }
      loaded = true
      if (portrait) {
        if (cloud) paintCloud(posters[i], cloud)
        else posters[i].width = 0
      } else if (studio) studio.marble(id, surface, i, highlight)
      else paintMarble(posters[i], surface, i === 0 ? 1 : -1)
    })
    if (studio && loaded) canvas.dataset.ready = pending ? 'partial' : 'true'
  }

  function contextLost(event: Event) {
    event.preventDefault()
    studio?.dispose()
    studio = null
    delete canvas.dataset.ready
    render()
  }
  function restore() {
    if (!context) return
    studio = createStudio(canvas, context)
    studio.setCloud(cloud)
    render()
  }

  const resize = new ResizeObserver(render)
  resize.observe(canvas)
  window.addEventListener('pointermove', point, { passive: true })
  window.addEventListener('pointerdown', point, { passive: true })
  document.documentElement.addEventListener('pointerleave', release)
  document.addEventListener('visibilitychange', render)
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', restore)

  return {
    update(next: Lighting, surfaces: typeof models, points?: Cloud) {
      state = next
      models = surfaces
      if (points !== cloud) {
        cloud = points
        studio?.setCloud(cloud)
        elapsed = yaw = pitch = pointerUntil = 0
        lightX = -.24
        lightY = .62
      }
      if (cloud && state.entered) root.dataset.points = String(cloud.positions.length / 3)
      else delete root.dataset.points
      render()
    },
    dispose() {
      cancelAnimationFrame(frame)
      resize.disconnect()
      window.removeEventListener('pointermove', point)
      window.removeEventListener('pointerdown', point)
      document.documentElement.removeEventListener('pointerleave', release)
      document.removeEventListener('visibilitychange', render)
      canvas.removeEventListener('webglcontextlost', contextLost)
      canvas.removeEventListener('webglcontextrestored', restore)
      studio?.dispose()
      delete canvas.dataset.ready
    },
  }
}
