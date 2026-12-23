import {
  DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, NeutralToneMapping,
  OrthographicCamera, PCFShadowMap, Scene, SpotLight, WebGLRenderer,
} from 'three'
import type { ProfileId } from '../../data/profile'
import { geometryOf, type Surface } from './surface'
import { makeParticles, portraitCenter, portraitHeight } from './particles'
import type { Cloud } from './cloud'

/** One context. Each plinth has its own viewport and light direction. */
export function createStudio(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.setClearColor(0x000000, 0)
  renderer.autoClear = false
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 12)
  camera.position.z = 4
  const gallery = new Scene()
  const key = new SpotLight(0xfff2e4, 2.58, 0, .46, .83, 0)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.camera.near = 1
  key.shadow.camera.far = 6
  key.shadow.normalBias = .003
  key.shadow.bias = -.00025
  key.shadow.radius = 5
  key.target.position.y = .17
  const fill = new DirectionalLight(0xe1e5f0, .53)
  const rim = new DirectionalLight(0xffdfb7, 2.55)
  gallery.add(key, key.target, fill, rim, new HemisphereLight(0xfff6ed, 0x88756c, .67))
  const stone = new MeshStandardMaterial({ roughness: .78, metalness: 0, vertexColors: true })
  const busts = new Map<ProfileId, Mesh>()
  let particles: ReturnType<typeof makeParticles> | undefined
  let half = 0, height = 0

  function frame(column: number, span: number, center: number) {
    const extent = span * half / height / 2
    camera.left = -extent
    camera.right = extent
    camera.top = center + span / 2
    camera.bottom = center - span / 2
    camera.updateProjectionMatrix()
    renderer.setViewport(column * half, 0, half, height)
  }

  return {
    begin(profile: boolean) {
      // The profile fills just its own column, enlarged by the GSAP passage.
      const { clientWidth: w, clientHeight: h } = canvas
      const columns = profile ? 1 : 2
      const ratio = Math.min(2, devicePixelRatio) * (profile ? 1.55 : 1.12)
      height = Math.max(1, Math.min(1800, Math.round(h * ratio)))
      half = Math.max(1, Math.round(w / columns * height / (h || 1)))
      if (canvas.width !== half * columns || canvas.height !== height) {
        renderer.setSize(half * columns, height, false)
      }
      renderer.setClearAlpha(0)
      renderer.clear()
    },

    marble(id: ProfileId, surface: Surface, column: number, highlighted: ProfileId | null) {
      let bust = busts.get(id)
      const side = column === 0 ? 1 : -1
      if (!bust) {
        bust = new Mesh(geometryOf(surface), stone)
        bust.castShadow = bust.receiveShadow = true
        bust.rotation.y = side * .16
        busts.set(id, bust)
      }
      const strength = !highlighted ? 1 : highlighted === id ? 1.31 : .39
      key.position.set(-1.58 * side, 2.65, 2.32)
      fill.position.set(2.1 * side, .26, 1.28)
      rim.position.set(1.2 * side, 1.47, -1.37)
      stone.color.setScalar(strength)
      frame(column, 2.19, 0)
      gallery.add(bust)
      renderer.render(gallery, camera)
      gallery.remove(bust)
    },

    setCloud(cloud?: Cloud) {
      particles?.dispose()
      particles = cloud && makeParticles(cloud)
    },

    portrait(time: number, assembly: number, sweep: number, still: boolean,
      yaw: number, pitch: number, lightX: number, lightY: number) {
      if (!particles) return
      const { points, uniforms } = particles
      uniforms.pixelUnit.value = height / portraitHeight
      uniforms.motion.value = still ? 0 : 1
      uniforms.time.value = time
      uniforms.assembly.value = assembly
      uniforms.sweep.value = sweep
      uniforms.gaze.value.set(yaw, pitch)
      uniforms.lamp.value.set(lightX, lightY)
      frame(0, portraitHeight, portraitCenter)
      renderer.render(points, camera)
    },

    dispose() {
      particles?.dispose()
      for (const bust of busts.values()) bust.geometry.dispose()
      busts.clear()
      stone.dispose()
      key.shadow.dispose()
      renderer.dispose()
    },
  }
}
