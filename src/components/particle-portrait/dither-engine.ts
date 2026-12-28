import { profiles } from '../../data'
import type { ProfileId } from '../../data/profile'
import { BUST_CONFIG, DITHER_PALETTE, DITHER_TUNING, GALLERY_FRAME, type Vec3 } from './bust-config'
import { COMP_FRAG, FULLSCREEN_VERT, MESH_FRAG, MESH_VERT, SHADOW_FRAG, SHADOW_VERT, TRAIL_FRAG } from './dither-shaders'
import type { Surface } from './surface'

type Mat4 = Float32Array
type Prog = {
  p: WebGLProgram
  vs: WebGLShader
  fs: WebGLShader
  u: Record<string, WebGLUniformLocation | null>
  name: string
}
type GpuMesh = {
  vao: WebGLVertexArrayObject
  bufs: WebGLBuffer[]
  count: number
}

export interface DitherState {
  highlight: ProfileId | null
  selected: ProfileId | null
  active: boolean
  entered: boolean
  still: boolean
}

export type DitherSources = Partial<Record<ProfileId, Surface | null>>

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3)
const hex = (h: string): Vec3 => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
]
const normalize = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

function mat4(): Mat4 {
  const m = new Float32Array(16)
  m[0] = m[5] = m[10] = m[15] = 1
  return m
}
function mul(a: Mat4, b: Mat4): Mat4 {
  const out = new Float32Array(16)
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
    }
  }
  return out
}
function perspective(fovY: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovY / 2)
  const m = new Float32Array(16)
  m[0] = f / aspect
  m[5] = f
  m[10] = (far + near) / (near - far)
  m[11] = -1
  m[14] = (2 * far * near) / (near - far)
  return m
}
function ortho(l: number, r: number, b: number, t: number, n: number, f: number): Mat4 {
  const m = mat4()
  m[0] = 2 / (r - l)
  m[5] = 2 / (t - b)
  m[10] = -2 / (f - n)
  m[12] = -(r + l) / (r - l)
  m[13] = -(t + b) / (t - b)
  m[14] = -(f + n) / (f - n)
  return m
}
function lookAt(eye: Vec3, target: Vec3): Mat4 {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2]
  let l = Math.hypot(zx, zy, zz) || 1
  zx /= l; zy /= l; zz /= l
  // Up is (0, 1, 0)
  let xx = zz, xy = 0, xz = -zx
  l = Math.hypot(xx, xy, xz) || 1
  xx /= l; xy /= l; xz /= l
  const yx = zy * xz - zz * xy
  const yy = zz * xx - zx * xz
  const yz = zx * xy - zy * xx
  const m = mat4()
  m[0] = xx; m[4] = xy; m[8] = xz
  m[1] = yx; m[5] = yy; m[9] = yz
  m[2] = zx; m[6] = zy; m[10] = zz
  m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2])
  m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2])
  m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2])
  return m
}

const INK = hex(DITHER_PALETTE.ink)
const INK_DEEP = hex(DITHER_PALETTE.inkDeep)
const PAPER = hex(DITHER_PALETTE.paper)
const ACCENT = hex(DITHER_PALETTE.accent)
const RIM = normalize(DITHER_TUNING.rim)
const FILL = normalize(DITHER_TUNING.fill)

/**
 * 4-pass WebGL2 ordered-dither sculpture renderer.
 * - Gallery chooser mode: draws both busts completely static (no rAF loop, no pointer wake or movement).
 * - Individual profile mode: full neck-pivoted head tracking, subtle shoulder follow, cursor lighting,
 *   ping-pong wake disturbance with subtle curl swirl + sparks, intro assembly, and idle autopilot sweep.
 */
export function createDitherEngine(
  canvas: HTMLCanvasElement,
  root: HTMLDivElement,
  onLost: () => void,
  onRestored?: () => void,
) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: true,
    premultipliedAlpha: true,
    depth: false,
    powerPreference: 'high-performance',
  })
  if (!gl) return null

  const parallel = gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null
  let lost = false
  let ready = false
  let disposed = false
  let progs: { shadow: Prog; mesh: Prog; trail: Prog; comp: Prog } | null = null
  let emptyVao: WebGLVertexArrayObject | null = null
  const meshes = new Map<Surface, GpuMesh>()

  let shadow: { fbo: WebGLFramebuffer; tex: WebGLTexture; size: number } | null = null
  let scene: { fbo: WebGLFramebuffer; color: WebGLTexture; depth: WebGLTexture; w: number; h: number } | null = null
  let trail: { fbo: WebGLFramebuffer[]; tex: WebGLTexture[]; w: number; h: number; ping: number } | null = null

  let state: DitherState = { highlight: null, selected: null, active: false, entered: false, still: false }
  let sources: DitherSources = {}
  let small = false
  let vw = 0, vh = 0, dpr = 1, cellPx = 1
  let colW = 0, colCells = 0, rowsCells = 0

  // Animation & interaction state (used strictly in interactive profile mode)
  let raf = 0
  let lastT = 0
  let clock = 0
  let introStart = -1
  let introDoneFor: ProfileId | null = null
  let intro = 0
  let yaw = 0, yawV = 0
  let pitch = 0, pitchV = 0
  let follow = 0
  let lightDx = 0, lightDy = 0
  let shadowKey = ''
  let lastGalleryKey = ''
  const ptr = { x: 0, y: 0, ax: 0, ay: 0, has: false, lastMove: -99, dirty: false }

  const isProfile = () => !!state.selected && state.entered

  function compileProgram(name: string, vsSrc: string, fsSrc: string): Prog {
    const sh = (type: number, src: string) => {
      const s = gl!.createShader(type)!
      gl!.shaderSource(s, src)
      gl!.compileShader(s)
      return s
    }
    const vs = sh(gl!.VERTEX_SHADER, vsSrc)
    const fs = sh(gl!.FRAGMENT_SHADER, fsSrc)
    const p = gl!.createProgram()!
    gl!.attachShader(p, vs)
    gl!.attachShader(p, fs)
    gl!.linkProgram(p)
    return { p, vs, fs, u: {}, name }
  }

  function initGL() {
    progs = {
      shadow: compileProgram('shadow', SHADOW_VERT, SHADOW_FRAG),
      mesh: compileProgram('mesh', MESH_VERT, MESH_FRAG),
      trail: compileProgram('trail', FULLSCREEN_VERT, TRAIL_FRAG),
      comp: compileProgram('comp', FULLSCREEN_VERT, COMP_FRAG),
    }
    emptyVao = gl!.createVertexArray()
    ready = false
    shadowKey = ''
    lastGalleryKey = ''
  }

  function pollPrograms(): boolean {
    if (!progs) return false
    const all = Object.values(progs)
    if (parallel && !all.every(pr => gl!.getProgramParameter(pr.p, parallel.COMPLETION_STATUS_KHR))) {
      return false
    }
    for (const pr of all) {
      if (!gl!.getProgramParameter(pr.p, gl!.LINK_STATUS)) {
        const log = gl!.getProgramInfoLog(pr.p) || gl!.getShaderInfoLog(pr.vs) || gl!.getShaderInfoLog(pr.fs)
        throw new Error(`${pr.name} link failed: ${log}`)
      }
      const n = gl!.getProgramParameter(pr.p, gl!.ACTIVE_UNIFORMS) as number
      for (let i = 0; i < n; i++) {
        const info = gl!.getActiveUniform(pr.p, i)!
        pr.u[info.name.replace(/\[0\]$/, '')] = gl!.getUniformLocation(pr.p, info.name)
      }
    }
    ready = true
    return true
  }

  function uploadMesh(surface: Surface): GpuMesh {
    const existing = meshes.get(surface)
    if (existing) return existing
    const vao = gl!.createVertexArray()!
    const posBuf = gl!.createBuffer()!
    const normBuf = gl!.createBuffer()!
    const colBuf = gl!.createBuffer()!
    const idxBuf = gl!.createBuffer()!
    gl!.bindVertexArray(vao)

    gl!.bindBuffer(gl!.ARRAY_BUFFER, posBuf)
    gl!.bufferData(gl!.ARRAY_BUFFER, surface.position, gl!.STATIC_DRAW)
    gl!.enableVertexAttribArray(0)
    gl!.vertexAttribPointer(0, 3, gl!.FLOAT, false, 0, 0)

    gl!.bindBuffer(gl!.ARRAY_BUFFER, normBuf)
    gl!.bufferData(gl!.ARRAY_BUFFER, surface.normal, gl!.STATIC_DRAW)
    gl!.enableVertexAttribArray(1)
    gl!.vertexAttribPointer(1, 3, gl!.FLOAT, false, 0, 0)

    gl!.bindBuffer(gl!.ARRAY_BUFFER, colBuf)
    gl!.bufferData(gl!.ARRAY_BUFFER, surface.color, gl!.STATIC_DRAW)
    gl!.enableVertexAttribArray(2)
    gl!.vertexAttribPointer(2, 3, gl!.FLOAT, false, 0, 0)

    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, idxBuf)
    gl!.bufferData(gl!.ELEMENT_ARRAY_BUFFER, surface.index, gl!.STATIC_DRAW)
    gl!.bindVertexArray(null)

    const mesh: GpuMesh = { vao, bufs: [posBuf, normBuf, colBuf, idxBuf], count: surface.index.length }
    meshes.set(surface, mesh)
    return mesh
  }

  function retainMeshes() {
    const keep = new Set<Surface>()
    for (const s of Object.values(sources)) if (s) keep.add(s)
    for (const [s, m] of meshes) {
      if (keep.has(s)) continue
      gl!.deleteVertexArray(m.vao)
      for (const b of m.bufs) gl!.deleteBuffer(b)
      meshes.delete(s)
    }
  }

  function deleteTargets() {
    if (shadow) {
      gl!.deleteFramebuffer(shadow.fbo)
      gl!.deleteTexture(shadow.tex)
      shadow = null
    }
    if (scene) {
      gl!.deleteFramebuffer(scene.fbo)
      gl!.deleteTexture(scene.color)
      gl!.deleteTexture(scene.depth)
      scene = null
    }
    if (trail) {
      for (const f of trail.fbo) gl!.deleteFramebuffer(f)
      for (const t of trail.tex) gl!.deleteTexture(t)
      trail = null
    }
  }

  function ensureShadow(size: number) {
    if (shadow && shadow.size === size) return
    if (shadow) {
      gl!.deleteFramebuffer(shadow.fbo)
      gl!.deleteTexture(shadow.tex)
    }
    const tex = gl!.createTexture()!
    gl!.bindTexture(gl!.TEXTURE_2D, tex)
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.DEPTH_COMPONENT24, size, size, 0, gl!.DEPTH_COMPONENT, gl!.UNSIGNED_INT, null)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_COMPARE_MODE, gl!.COMPARE_REF_TO_TEXTURE)
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_COMPARE_FUNC, gl!.LEQUAL)
    const fbo = gl!.createFramebuffer()!
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo)
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.DEPTH_ATTACHMENT, gl!.TEXTURE_2D, tex, 0)
    gl!.drawBuffers([gl!.NONE])
    gl!.readBuffer(gl!.NONE)
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    shadow = { fbo, tex, size }
    shadowKey = ''
  }

  function allocTargets(): boolean {
    const rect = canvas.getBoundingClientRect()
    const w = Math.round(rect.width)
    const h = Math.round(rect.height)
    if (!w || !h) return false
    vw = w
    vh = h
    const profile = isProfile()
    dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1))
    // Keep halftone dots crisp across both 1x desktop displays and 2x-3x mobile screens.
    const W = Math.round(vw * dpr)
    const H = Math.round(vh * dpr)
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W
      canvas.height = H
    }
    const cols = profile ? 1 : 2
    // Keep fine detail on compact mobile screens (where busts are smaller in CSS px)
    // while preserving crisp 2x lithographic grain on desktop Retina displays.
    cellPx = Math.max(1, Math.round(dpr * (small ? 0.5 : 1.0)))
    colW = Math.floor(W / cols)
    colCells = Math.max(1, Math.ceil(colW / cellPx))
    rowsCells = Math.max(1, Math.ceil(H / cellPx))

    ensureShadow(small ? 1024 : 2048)

    if (!scene || scene.w !== colCells || scene.h !== rowsCells) {
      if (scene) {
        gl!.deleteFramebuffer(scene.fbo)
        gl!.deleteTexture(scene.color)
        gl!.deleteTexture(scene.depth)
      }
      const color = gl!.createTexture()!
      gl!.bindTexture(gl!.TEXTURE_2D, color)
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, colCells, rowsCells, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.NEAREST)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.NEAREST)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)

      const depth = gl!.createTexture()!
      gl!.bindTexture(gl!.TEXTURE_2D, depth)
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.DEPTH_COMPONENT24, colCells, rowsCells, 0, gl!.DEPTH_COMPONENT, gl!.UNSIGNED_INT, null)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.NEAREST)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.NEAREST)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_COMPARE_MODE, gl!.NONE)

      const fbo = gl!.createFramebuffer()!
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, fbo)
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, color, 0)
      gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.DEPTH_ATTACHMENT, gl!.TEXTURE_2D, depth, 0)
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
      scene = { fbo, color, depth, w: colCells, h: rowsCells }
    }

    const tw = Math.max(8, Math.ceil(vw / 4))
    const th = Math.max(8, Math.ceil(vh / 4))
    if (!trail || trail.w !== tw || trail.h !== th) {
      if (trail) {
        for (const f of trail.fbo) gl!.deleteFramebuffer(f)
        for (const t of trail.tex) gl!.deleteTexture(t)
      }
      const tex: WebGLTexture[] = []
      const fbo: WebGLFramebuffer[] = []
      for (let i = 0; i < 2; i++) {
        const t = gl!.createTexture()!
        gl!.bindTexture(gl!.TEXTURE_2D, t)
        gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, tw, th, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null)
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR)
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR)
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE)
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE)
        const f = gl!.createFramebuffer()!
        gl!.bindFramebuffer(gl!.FRAMEBUFFER, f)
        gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, t, 0)
        gl!.clearColor(0, 0.5, 0.5, 1)
        gl!.clear(gl!.COLOR_BUFFER_BIT)
        tex.push(t)
        fbo.push(f)
      }
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
      trail = { fbo, tex, w: tw, h: th, ping: 0 }
    }
    return true
  }

  function clearTrail() {
    if (!trail) return
    for (let i = 0; i < 2; i++) {
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, trail.fbo[i])
      gl!.clearColor(0, 0.5, 0.5, 1)
      gl!.clear(gl!.COLOR_BUFFER_BIT)
    }
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
  }

  function drawBust(
    id: ProfileId,
    surface: Surface,
    column: number,
    profile: boolean,
    interactive: boolean,
    alpha: number,
    dt: number,
    curYaw: number,
    curPitch: number,
    lDx: number,
    lDy: number,
    curIntro: number,
  ) {
    if (!progs || !scene || !shadow || !trail || !emptyVao) return
    const cfg = BUST_CONFIG[id]
    const mesh = uploadMesh(surface)
    const { shadow: pShadow, mesh: pMesh, trail: pTrail, comp: pComp } = progs

    const span = profile ? cfg.profileSpan : GALLERY_FRAME.span
    const centerY = profile ? cfg.profileCenter : GALLERY_FRAME.center
    const aspect = colCells / rowsCells
    const dist = span / (2 * Math.tan(DITHER_TUNING.fov / 2))
    const near = Math.max(0.2, dist - 2.2)
    const far = dist + 2.2
    const cam: Vec3 = [0, centerY, dist]
    const viewProj = mul(perspective(DITHER_TUNING.fov, aspect, near, far), lookAt(cam, [0, centerY, 0]))

    const az = DITHER_TUNING.lightAz + lDx * DITHER_TUNING.lightFollow
    const el = DITHER_TUNING.lightEl - lDy * DITHER_TUNING.lightFollow * 0.35
    const key: Vec3 = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]
    const sCenter: Vec3 = profile ? [0, cfg.profileCenter, 0] : [0, 0, 0]
    const sExtent = profile ? 0.96 : 1.18
    const eye: Vec3 = [sCenter[0] + key[0] * 3.5, sCenter[1] + key[1] * 3.5, sCenter[2] + key[2] * 3.5]
    const lightVP = mul(ortho(-sExtent, sExtent, -sExtent, sExtent, 1.2, 6.2), lookAt(eye, sCenter))

    const baseYaw = profile ? cfg.profileYaw : cfg.galleryYaw
    const headYaw = interactive ? curYaw : 0
    const bodyYaw = headYaw * cfg.bodyFollow
    const headPitch = interactive ? curPitch : 0
    const bodyPitch = headPitch * 0.25

    const setDeform = (pr: Prog) => {
      gl!.uniform1f(pr.u.uBaseYaw, baseYaw)
      gl!.uniform1f(pr.u.uHeadYaw, headYaw)
      gl!.uniform1f(pr.u.uBodyYaw, bodyYaw)
      gl!.uniform1f(pr.u.uHeadPitch, headPitch)
      gl!.uniform1f(pr.u.uBodyPitch, bodyPitch)
      gl!.uniform2f(pr.u.uNeck, cfg.neck[0], cfg.neck[1])
      gl!.uniform2f(pr.u.uNod, cfg.nod[0], cfg.nod[1])
    }

    // 1 — shadow map (skip re-rendering in profile mode when pose & light haven't moved)
    const poseKey = `${id}:${profile ? 1 : 0}:${headYaw.toFixed(4)}:${headPitch.toFixed(4)}:${az.toFixed(4)}:${el.toFixed(4)}:${shadow.size}`
    if (!profile || poseKey !== shadowKey) {
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, shadow.fbo)
      gl!.viewport(0, 0, shadow.size, shadow.size)
      gl!.enable(gl!.DEPTH_TEST)
      gl!.depthFunc(gl!.LEQUAL)
      gl!.disable(gl!.BLEND)
      gl!.disable(gl!.CULL_FACE)
      gl!.clear(gl!.DEPTH_BUFFER_BIT)
      gl!.enable(gl!.POLYGON_OFFSET_FILL)
      gl!.polygonOffset(1.8, 3.2)
      gl!.useProgram(pShadow.p)
      setDeform(pShadow)
      gl!.uniformMatrix4fv(pShadow.u.uLightVP, false, lightVP)
      gl!.bindVertexArray(mesh.vao)
      gl!.drawElements(gl!.TRIANGLES, mesh.count, gl!.UNSIGNED_INT, 0)
      gl!.disable(gl!.POLYGON_OFFSET_FILL)
      shadowKey = profile ? poseKey : ''
    }

    // 2 — lit sculpture into dither-cell color + 24-bit depth texture
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, scene.fbo)
    gl!.viewport(0, 0, scene.w, scene.h)
    gl!.enable(gl!.DEPTH_TEST)
    gl!.depthFunc(gl!.LEQUAL)
    gl!.disable(gl!.BLEND)
    gl!.disable(gl!.CULL_FACE)
    gl!.clearColor(0, 0, 0, 0)
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT)
    gl!.useProgram(pMesh.p)
    setDeform(pMesh)
    gl!.uniformMatrix4fv(pMesh.u.uViewProj, false, viewProj)
    gl!.uniformMatrix4fv(pMesh.u.uLightVP, false, lightVP)
    gl!.uniform3fv(pMesh.u.uKey, key)
    gl!.uniform3fv(pMesh.u.uRim, RIM)
    gl!.uniform3fv(pMesh.u.uFill, FILL)
    gl!.uniform3fv(pMesh.u.uCam, cam)
    gl!.uniform1f(pMesh.u.uShadowTexel, 1 / shadow.size)
    gl!.uniform1f(pMesh.u.uExposure, cfg.exposure)
    gl!.uniform1f(pMesh.u.uGamma, DITHER_TUNING.gamma)
    gl!.uniform1f(pMesh.u.uRimAmt, DITHER_TUNING.rimAmt)
    gl!.uniform1f(pMesh.u.uSheen, DITHER_TUNING.sheen)
    gl!.uniform1f(pMesh.u.uColorStrength, cfg.colorStrength)
    gl!.uniform1f(pMesh.u.uHemMode, profile ? 1 : 0)
    gl!.uniform2f(pMesh.u.uHemRange, centerY - span * 0.485, centerY - span * 0.25)
    gl!.activeTexture(gl!.TEXTURE0)
    gl!.bindTexture(gl!.TEXTURE_2D, shadow.tex)
    gl!.uniform1i(pMesh.u.uShadow, 0)
    gl!.bindVertexArray(mesh.vao)
    gl!.drawElements(gl!.TRIANGLES, mesh.count, gl!.UNSIGNED_INT, 0)
    gl!.bindVertexArray(null)
    gl!.disable(gl!.DEPTH_TEST)

    // 3 — ping-pong wake field (interactive profile mode only)
    if (interactive) {
      const kx = trail.w / vw
      const ky = trail.h / vh
      let strength = 0
      let dirX = 0, dirY = 0
      if (ptr.dirty && dt > 0) {
        const mx = ptr.x - ptr.ax
        const my = ptr.y - ptr.ay
        const dMove = Math.hypot(mx, my)
        const speed = dMove / dt
        strength = smoothstep(DITHER_TUNING.minSpeed, DITHER_TUNING.fullSpeed, speed) * 0.92
        if (dMove > 0.01) {
          dirX = mx / dMove
          dirY = -my / dMove
        }
      }
      const radius = DITHER_TUNING.wakeRadius * (0.85 + 0.4 * strength) * kx
      gl!.bindFramebuffer(gl!.FRAMEBUFFER, trail.fbo[1 - trail.ping])
      gl!.viewport(0, 0, trail.w, trail.h)
      gl!.useProgram(pTrail.p)
      gl!.activeTexture(gl!.TEXTURE0)
      gl!.bindTexture(gl!.TEXTURE_2D, trail.tex[trail.ping])
      gl!.uniform1i(pTrail.u.uPrev, 0)
      gl!.uniform2f(pTrail.u.uA, ptr.ax * kx, (vh - ptr.ay) * ky)
      gl!.uniform2f(pTrail.u.uB, ptr.x * kx, (vh - ptr.y) * ky)
      gl!.uniform1f(pTrail.u.uRadius, Math.max(1, radius))
      gl!.uniform1f(pTrail.u.uStrength, strength)
      gl!.uniform1f(pTrail.u.uDecay, Math.pow(0.5, dt / DITHER_TUNING.wakeHalfLife))
      gl!.uniform2f(pTrail.u.uDir, dirX, dirY)
      gl!.bindVertexArray(emptyVao)
      gl!.drawArrays(gl!.TRIANGLES, 0, 3)
      trail.ping = 1 - trail.ping
      ptr.ax = ptr.x
      ptr.ay = ptr.y
      ptr.dirty = false
    }

    // 4 — ordered-dither composite with screen-space AO/cavity and optional wake disturbance
    const cs = dpr / cellPx
    const vpX = profile ? 0 : column * colW
    const vpW = profile ? canvas.width : colW
    const aoRadius = Math.max(1, Math.min(3.2, (rowsCells / 360) * 1.15))
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    gl!.viewport(vpX, 0, vpW, canvas.height)
    gl!.useProgram(pComp.p)
    gl!.activeTexture(gl!.TEXTURE0)
    gl!.bindTexture(gl!.TEXTURE_2D, scene.color)
    gl!.uniform1i(pComp.u.uScene, 0)
    gl!.activeTexture(gl!.TEXTURE1)
    gl!.bindTexture(gl!.TEXTURE_2D, scene.depth)
    gl!.uniform1i(pComp.u.uDepth, 1)
    gl!.activeTexture(gl!.TEXTURE2)
    gl!.bindTexture(gl!.TEXTURE_2D, trail.tex[trail.ping])
    gl!.uniform1i(pComp.u.uTrail, 2)
    gl!.uniform2f(pComp.u.uCells, scene.w, scene.h)
    gl!.uniform1f(pComp.u.uVpOrigin, vpX)
    gl!.uniform1f(pComp.u.uCellPx, cellPx)
    gl!.uniform1f(pComp.u.uNear, near)
    gl!.uniform1f(pComp.u.uFar, far)
    gl!.uniform1f(pComp.u.uAoRadius, aoRadius)
    gl!.uniform1f(pComp.u.uTime, clock)
    gl!.uniform1f(pComp.u.uInteractive, interactive ? 1 : 0)
    gl!.uniform1f(pComp.u.uIntro, interactive ? Math.max(0, curIntro) : 0)
    gl!.uniform2f(pComp.u.uIntroCenter, scene.w * 0.5, scene.h * 0.62)
    gl!.uniform1f(pComp.u.uIntroRadius, Math.min(scene.w, scene.h) * 0.56)
    gl!.uniform1f(pComp.u.uScatter, DITHER_TUNING.scatter * cs)
    gl!.uniform1f(pComp.u.uSmear, DITHER_TUNING.smear * cs)
    gl!.uniform1f(pComp.u.uSwirl, DITHER_TUNING.swirl * cs)
    gl!.uniform1f(pComp.u.uLift, DITHER_TUNING.lift * cs)
    gl!.uniform1f(pComp.u.uDeep, DITHER_TUNING.deep)
    gl!.uniform1f(pComp.u.uSparks, DITHER_TUNING.sparks)
    gl!.uniform1f(pComp.u.uAlpha, alpha)
    gl!.uniform3fv(pComp.u.uInk, INK)
    gl!.uniform3fv(pComp.u.uInkDeep, INK_DEEP)
    gl!.uniform3fv(pComp.u.uPaper, PAPER)
    gl!.uniform3fv(pComp.u.uAccent, ACCENT)
    gl!.bindVertexArray(emptyVao)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
    gl!.bindVertexArray(null)
  }

  function renderGallery() {
    if (!ready || !scene || lost) return
    const key = [
      vw, vh, dpr, cellPx,
      state.selected ?? '',
      state.highlight ?? '',
      sources.sushanth ? 's1' : sources.sushanth === null ? 'sx' : 's0',
      sources.asrith ? 'a1' : sources.asrith === null ? 'ax' : 'a0',
    ].join('|')
    if (key === lastGalleryKey) return
    lastGalleryKey = key

    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    gl!.viewport(0, 0, canvas.width, canvas.height)
    gl!.clearColor(0, 0, 0, 0)
    gl!.clear(gl!.COLOR_BUFFER_BIT)

    let loaded = false
    let pending = false
    profiles.forEach(({ id }, i) => {
      if (state.selected && state.selected !== id) return
      const surface = sources[id]
      if (!surface) {
        pending ||= surface === undefined
        return
      }
      loaded = true
      const alpha = !state.highlight || state.highlight === id ? 1 : 0.45
      drawBust(id, surface, i, false, false, alpha, 0, 0, 0, 0, 0, 0)
    })
    const readyAttr = pending ? 'partial' : 'true'
    if (!loaded) delete canvas.dataset.ready
    else if (canvas.dataset.ready !== readyAttr) canvas.dataset.ready = readyAttr
    root.dataset.render = 'gallery'
  }

  function renderProfileFrame(dt: number, interactive: boolean) {
    if (!ready || !scene || lost || !state.selected) return
    const id = state.selected
    const surface = sources[id]
    if (!surface) {
      delete canvas.dataset.ready
      root.dataset.render = surface === null ? 'unavailable' : 'loading'
      return
    }
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null)
    gl!.viewport(0, 0, canvas.width, canvas.height)
    gl!.clearColor(0, 0, 0, 0)
    gl!.clear(gl!.COLOR_BUFFER_BIT)

    const phase = interactive && intro > 0.01 ? 'assembling' : 'settled'
    if (root.dataset.render !== phase) root.dataset.render = phase
    drawBust(id, surface, 0, true, interactive, 1, dt, yaw, pitch, lightDx, lightDy, intro)
    if (canvas.dataset.ready !== 'true') canvas.dataset.ready = 'true'
  }

  function updateProfileKinematics(id: ProfileId, dt: number) {
    const cfg = BUST_CONFIG[id]
    if (introStart < 0) introStart = clock
    if (introDoneFor === id) {
      intro = 0
    } else {
      const progress = (clock - introStart - DITHER_TUNING.introDelay) / DITHER_TUNING.introDuration
      intro = 1 - easeOut(progress)
      if (progress >= 1) {
        intro = 0
        introDoneFor = id
      }
    }

    const idle = !ptr.has || clock - ptr.lastMove > DITHER_TUNING.idleAfter
    follow += ((idle ? 0 : 1) - follow) * (1 - Math.exp(-dt * (idle ? 0.9 : 5.2)))

    const dx = clamp((ptr.x - vw * 0.5) / (vw * 0.5 || 1), -1.15, 1.15)
    const dy = clamp((ptr.y - vh * 0.42) / (vh * 0.5 || 1), -1, 1)
    const yawF = dx < 0 ? -Math.pow(-dx, 1.06) * cfg.yawLeft : Math.pow(dx, 1.06) * cfg.yawRight
    const pitchF = dy * cfg.pitch

    // Gentle idle autopilot sweep after the pointer rests (starts once settled).
    const autoActive = clock > DITHER_TUNING.idleAfter
    const ph = ((clock - DITHER_TUNING.idleAfter) / DITHER_TUNING.autoPeriod) * Math.PI * 2
    const yawA = autoActive ? Math.sin(ph) * cfg.autoAmp : 0
    const pitchA = autoActive ? Math.sin(ph * 0.5 + 1.1) * DITHER_TUNING.autoPitchAmp : 0

    const yawT = yawA + (yawF - yawA) * follow
    const pitchT = pitchA + (pitchF - pitchA) * follow

    // Critically damped springs (sub-stepped for frame-rate independence).
    const w = DITHER_TUNING.stiffness * (intro > 0.02 ? 0.72 : 1)
    const steps = Math.ceil(dt / (1 / 120))
    const h = dt / Math.max(1, steps)
    for (let i = 0; i < steps; i++) {
      yawV += ((yawT - yaw) * w * w - yawV * 2 * w) * h
      yaw += yawV * h
      pitchV += ((pitchT - pitch) * w * w * 0.65 - pitchV * 2 * w * 0.8) * h
      pitch += pitchV * h
    }

    const ldx = follow * dx + (1 - follow) * clamp(yawA / Math.max(cfg.yawLeft, cfg.yawRight), -1, 1)
    const ldy = follow * dy
    const k = 1 - Math.exp(-dt * 3.2)
    lightDx += (ldx - lightDx) * k
    lightDy += (ldy - lightDy) * k
  }

  function stopLoop() {
    if (raf) {
      cancelAnimationFrame(raf)
      raf = 0
    }
    lastT = 0
  }

  function scheduleLoop() {
    if (!raf && !disposed && !lost && state.active && !document.hidden) {
      raf = requestAnimationFrame(tick)
    }
  }

  function tick(now: number) {
    raf = 0
    if (disposed || lost || !state.active || document.hidden) return
    if (!ready) {
      try {
        if (!pollPrograms()) {
          scheduleLoop()
          return
        }
      } catch (err) {
        console.error('[dark-archive] shader link failed', err)
        lost = true
        onLost()
        return
      }
      if (!allocTargets()) return
      if (!isProfile()) {
        renderGallery()
        return
      }
      if (state.still) {
        renderProfileFrame(0, false)
        return
      }
    }

    if (!isProfile()) {
      renderGallery()
      return
    }
    const id = state.selected!
    if (!sources[id]) {
      renderProfileFrame(0, false)
      return
    }
    if (state.still) {
      renderProfileFrame(0, false)
      return
    }

    const t = now / 1000
    const dt = lastT ? clamp(t - lastT, 0, 1 / 20) : 1 / 60
    lastT = t
    clock += dt
    updateProfileKinematics(id, dt)
    renderProfileFrame(dt, true)
    scheduleLoop()
  }

  function resetMotion(forProfile: ProfileId | null) {
    ptr.has = false
    ptr.dirty = false
    ptr.lastMove = -99
    clock = 0
    lastT = 0
    follow = 0
    lightDx = lightDy = 0
    pitch = pitchV = 0
    clearTrail()
    shadowKey = ''
    if (forProfile && !state.still && introDoneFor !== forProfile) {
      introStart = -1
      intro = 1
      yaw = DITHER_TUNING.introFromYaw
      yawV = 0
    } else {
      if (forProfile && state.still) introDoneFor = forProfile
      introStart = 0
      intro = 0
      yaw = yawV = 0
    }
  }

  function sync() {
    stopLoop()
    lastGalleryKey = ''
    if (disposed || lost || !state.active || document.hidden) return
    if (!allocTargets()) return
    if (!ready) {
      scheduleLoop()
      return
    }
    if (!isProfile()) {
      renderGallery()
      return
    }
    if (state.still || !sources[state.selected!]) {
      renderProfileFrame(0, false)
      return
    }
    scheduleLoop()
  }

  function updatePointer(clientX: number, clientY: number) {
    if (!isProfile() || state.still || !state.active || document.hidden || lost) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    // Map pointer coords into canvas-local CSS px (handles GSAP scale transforms automatically).
    const sx = vw / rect.width
    const sy = vh / rect.height
    const lx = (clientX - rect.left) * sx
    const ly = (clientY - rect.top) * sy
    // Ignore pointer positions completely outside the portrait stage area (e.g., far top corners).
    const outsidePortrait = lx < -vw * 0.55 || lx > vw * 1.55 || ly < -vh * 0.4 || ly > vh * 1.4
    if (outsidePortrait) return
    if (!ptr.has) {
      ptr.ax = lx
      ptr.ay = ly
    }
    ptr.x = lx
    ptr.y = ly
    ptr.has = true
    ptr.lastMove = clock
    ptr.dirty = true
    scheduleLoop()
  }

  function onPointerMove(e: PointerEvent) {
    if (!e.isPrimary) return
    // Keep chooser mode strictly static — zero cursor tracking or wake.
    if (!isProfile() || state.still) return
    updatePointer(e.clientX, e.clientY)
  }

  function onPointerDown(e: PointerEvent) {
    if (!e.isPrimary || !isProfile() || state.still) return
    if ((e.target as Element | null)?.closest?.('a,button')) return
    // Optional click shockwave intentionally disabled; just anchor pointer for smooth touch drags.
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const lx = (e.clientX - rect.left) * (vw / rect.width)
    const ly = (e.clientY - rect.top) * (vh / rect.height)
    ptr.ax = lx
    ptr.ay = ly
    ptr.x = lx
    ptr.y = ly
    ptr.has = true
    ptr.lastMove = clock
  }

  function onPointerLeave() {
    if (!isProfile()) return
    ptr.lastMove = Math.min(ptr.lastMove, clock - DITHER_TUNING.idleAfter + 0.6)
  }

  function onVisibility() {
    sync()
  }

  function onContextLost(e: Event) {
    e.preventDefault()
    stopLoop()
    lost = true
    ready = false
    delete canvas.dataset.ready
    progs = null
    emptyVao = null
    meshes.clear()
    shadow = null
    scene = null
    trail = null
    onLost()
  }

  function onContextRestored() {
    if (disposed) return
    lost = false
    initGL()
    onRestored?.()
    sync()
  }

  initGL()

  const resize = new ResizeObserver(sync)
  resize.observe(canvas)
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  window.addEventListener('pointerdown', onPointerDown, { passive: true })
  window.addEventListener('pointerup', onPointerLeave, { passive: true })
  window.addEventListener('pointercancel', onPointerLeave)
  window.addEventListener('blur', onPointerLeave)
  document.documentElement.addEventListener('pointerleave', onPointerLeave)
  document.addEventListener('visibilitychange', onVisibility)
  canvas.addEventListener('webglcontextlost', onContextLost)
  canvas.addEventListener('webglcontextrestored', onContextRestored)

  return {
    update(next: DitherState, nextSources: DitherSources, compact: boolean) {
      const prevSelected = state.selected
      const prevEntered = state.entered
      const prevStill = state.still
      if (next.selected !== prevSelected && next.selected === null) {
        introDoneFor = null
      }
      state = next
      sources = nextSources
      small = compact
      retainMeshes()
      if (next.selected !== prevSelected || next.entered !== prevEntered || next.still !== prevStill) {
        resetMotion(next.selected && next.entered ? next.selected : null)
      }
      sync()
    },
    isLost: () => lost,
    dispose() {
      disposed = true
      stopLoop()
      resize.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerLeave)
      window.removeEventListener('pointercancel', onPointerLeave)
      window.removeEventListener('blur', onPointerLeave)
      document.documentElement.removeEventListener('pointerleave', onPointerLeave)
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      if (!lost) {
        deleteTargets()
        for (const m of meshes.values()) {
          gl.deleteVertexArray(m.vao)
          for (const b of m.bufs) gl.deleteBuffer(b)
        }
        if (emptyVao) gl.deleteVertexArray(emptyVao)
        if (progs) {
          for (const pr of Object.values(progs)) {
            gl.deleteProgram(pr.p)
            gl.deleteShader(pr.vs)
            gl.deleteShader(pr.fs)
          }
        }
      }
      meshes.clear()
      delete canvas.dataset.ready
    },
  }
}
