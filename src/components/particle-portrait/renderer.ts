import {
  BufferAttribute, BufferGeometry, OrthographicCamera, Points, Scene,
  ShaderMaterial, WebGLRenderer,
} from 'three'
import { profiles } from '../../data'
import type { ProfileId } from '../../data/profile'
import { type Cloud, viewHeight } from './cloud'

export interface Lighting {
  highlight: ProfileId | null
  selected: ProfileId | null
  active: boolean
}

const vertexShader = /* glsl */`
  attribute vec3 particle;
  uniform float clock;
  uniform float pixelUnit;
  uniform float exposure;
  varying float light;
  void main() {
    float seed = particle.z;
    float phase = seed + position.x * 4.0 + position.y * 3.0;
    float breath = sin(clock * .67 + phase);
    vec3 p = position;
    p.x += .006 * sin(clock * .47 + phase);
    p.y += .009 * breath;
    p.z += .01 * cos(clock * .54 + seed);
    // A narrower overhead cone lifts the top surfaces first on approach.
    float cone = 1.0 - smoothstep(.15, .82, length(p.xz) / (1.75 - .63 * p.y));
    float beam = exposure + max(0., exposure - 1.0) * (cone - .63);
    light = particle.x * beam * (1.0 + breath * .12);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = max(1.2, particle.y * pixelUnit + .5);
  }
`

const fragmentShader = /* glsl */`
  varying float light;
  void main() {
    float r = length(gl_PointCoord * 2.0 - 1.0);
    float coverage = 1.0 - smoothstep(.47, 1.0, r);
    gl_FragColor = vec4(mix(vec3(.84,.73,.59), vec3(1.,.973,.91), min(light,1.)), min(1., light) * coverage);
  }
`

function makeBust(cloud: Cloud) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(cloud.positions, 3))
  geometry.setAttribute('particle', new BufferAttribute(cloud.attributes, 3))
  const material = new ShaderMaterial({
    vertexShader, fragmentShader, transparent: true, depthWrite: false,
    uniforms: { clock: { value: 0 }, pixelUnit: { value: 1 }, exposure: { value: 1 } },
  })
  return new Points(geometry, material)
}

// One orthographic camera and a single GPU context for both sculptures.
export function makeRenderer(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, clouds: Cloud[]) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, viewHeight / 2, -viewHeight / 2, .1, 12)
  camera.position.z = 5
  const busts = clouds.map(makeBust)
  scene.add(...busts)
  let lighting: Lighting = { active: false, selected: null, highlight: null }
  let frame = 0, last = 0
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!h || !w) return
    const halfWidth = viewHeight / 2 * w / h
    camera.left = -halfWidth
    camera.right = halfWidth
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    renderer.setSize(w, h, false)
    busts.forEach((bust, i) => {
      bust.position.x = (i === 0 ? -.5 : .5) * halfWidth
      bust.material.uniforms.pixelUnit.value = canvas.height / viewHeight
    })
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  function draw(now: number) {
    frame = requestAnimationFrame(draw)
    const dt = now - last
    if (dt < 1000 / 30 - .5) return
    last = now
    const t = now / 1000
    const ease = 1 - Math.exp(-Math.min(dt, 64) / 180)
    const focus = lighting.selected ?? lighting.highlight
    busts.forEach((bust, i) => {
      const lit = profiles[i].id === focus
      const uniforms = bust.material.uniforms
      const exposure = uniforms.exposure
      const target = lit ? 1.44 : !focus ? 1 : lighting.selected ? 0 : .46
      if (!canvas.dataset.ready) exposure.value = target
      else exposure.value += (target - exposure.value) * (target === 0 ? ease * 1.7 : ease)
      bust.visible = exposure.value > .015
      uniforms.clock.value = t
      const turn = Math.sin(.32 * t + i * 2) * .032 + (lit ? (i ? .041 : -.041) : 0)
      bust.rotation.y += (turn - bust.rotation.y) * ease
      bust.scale.setScalar(bust.scale.x + ((lit ? 1.033 : 1) - bust.scale.x) * ease)
    })
    renderer.render(scene, camera)
    if (!canvas.dataset.ready) canvas.dataset.ready = 'true'
  }

  return {
    update(next: Lighting) {
      lighting = next
      if (next.active && !frame) frame = requestAnimationFrame(draw)
      if (!next.active && frame) {
        cancelAnimationFrame(frame)
        frame = 0
      }
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      for (const bust of busts) {
        bust.geometry.dispose()
        bust.material.dispose()
      }
      renderer.dispose()
      delete canvas.dataset.ready
    },
  }
}
