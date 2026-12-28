import { OrthographicCamera, WebGLRenderer, type Texture } from 'three'
import type { Cloud } from './cloud'
import type { PhotoCloud } from './photo'
import { makeParticles } from './particles'
import { galleryHeight, portraitCenter, portraitHeight } from './cloud'

type Source = Cloud | PhotoCloud

/** One WebGL context, with a shared flow field spanning the two viewports. */
export function createStudio(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, flow: Texture) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: false })
  renderer.setClearColor(0x000000, 0)
  renderer.autoClear = false
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 12)
  camera.position.z = 4
  const views = new Map<Source, ReturnType<typeof makeParticles>>()
  let width = 0, height = 0
  let columns = 2

  return {
    retain(sources: Set<Source | null | undefined>) {
      for (const [source, view] of views) {
        if (sources.has(source)) continue
        view.dispose()
        views.delete(source)
      }
    },
    resize(profile: boolean, small: boolean) {
      const { clientWidth: w, clientHeight: h } = canvas
      columns = profile ? 1 : 2
      // Account for the scale applied by the passage timeline. Multisampling
      // is unnecessary since the point shader already filters its own edges.
      const ratio = profile ? (small ? 3.25 : Math.min(2.75, Math.max(2, devicePixelRatio * 1.45)))
        : Math.min(2.5, Math.max(1.65, devicePixelRatio))
      height = Math.max(1, Math.min(small ? 960 : 1550, Math.round(h * ratio)))
      width = Math.max(1, Math.round(w / columns * height / (h || 1)))
      if (canvas.width !== width * columns || canvas.height !== height) {
        renderer.setSize(width * columns, height, false)
      }
    },
    clear() { renderer.clear() },
    draw(source: Source, column: number, small: boolean, time: number, motion: boolean,
      strength = 1, assembly = 1, sweep = 3, yaw = 0, pitch = 0, lightX = 3, lightY = 3) {
      let view = views.get(source)
      if (!view) {
        view = makeParticles(source, flow)
        views.set(source, view)
      }
      view.density(small)
      const profile = columns === 1 || 'diameters' in source
      const span = profile ? portraitHeight : galleryHeight
      const center = profile ? portraitCenter : 0
      const { points, uniforms } = view
      uniforms.span.value = span
      uniforms.center.value = center
      uniforms.columnX.value = (column + .5 - columns * .5) * width / height
      uniforms.portrait.value = Number(columns === 1)
      uniforms.strength.value = strength
      uniforms.pixelUnit.value = height / span
      uniforms.motion.value = Number(motion)
      uniforms.time.value = time
      uniforms.assembly.value = assembly
      uniforms.sweep.value = sweep
      uniforms.gaze.value.set(yaw, pitch)
      uniforms.lamp.value.set(lightX, lightY)
      const extent = span * width / height / 2
      camera.left = -extent
      camera.right = extent
      camera.top = center + span / 2
      camera.bottom = center - span / 2
      camera.updateProjectionMatrix()
      renderer.setViewport(column * width, 0, width, height)
      renderer.render(points, camera)
    },
    dispose() {
      for (const view of views.values()) view.dispose()
      views.clear()
      renderer.dispose()
    },
  }
}
