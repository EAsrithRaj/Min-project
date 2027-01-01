import adamSrc from '../../assets/hands/adam.webp'
import godSrc from '../../assets/hands/god.webp'
import type { ProfileId } from '../../data/profile'
import { BUST_CONFIG, DITHER_PALETTE, DITHER_TUNING, GALLERY_FRAME } from './bust-config'
import type { Surface } from './surface'

export interface HandPose {
  x: number
  y: number
  scale: number
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
const hex = (h: string): [number, number, number] => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
]

/**
 * Shared Phase 1 separation curve used identically by both the HTML hand images
 * and the GPU particle morph shader so there is zero jump during hand-to-particle takeover.
 */
export function handSeparation(progress: number, vw: number, vh: number): { left: HandPose; right: HandPose } {
  const t = smoothstep(0.0, 0.30, progress)
  const sep = t * t * (3 - 2 * t) * 0.35 + t * 0.65 // slightly weighted start so motion responds right away
  return {
    left: {
      x: -Math.min(vw * 0.145, 210) * sep,
      y: Math.min(vh * 0.135, 130) * sep,
      scale: 1 - 0.12 * sep,
    },
    right: {
      x: Math.min(vw * 0.155, 220) * sep,
      y: Math.min(vh * 0.025, 28) * sep,
      scale: 1 - 0.12 * sep,
    },
  }
}

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
]

function bayer4(x: number, y: number) {
  return (BAYER_4X4[(x & 3) + ((y & 3) << 2)] + 0.5) / 16
}

/** Deterministic PRNG for repeatable, flicker-free sampling across resizes. */
function makeRng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 0x85ebca6b) + 0x9e3779b9) >>> 0
    return s / 4294967296
  }
}

interface SampledPoint {
  x: number
  y: number
  z: number
  nx: number
  ny: number
  nz: number
  tone: number
  /** 0 near fingertips / top, 1 toward forearm / bottom for progressive dissolve. */
  order: number
  sortKey: number
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

/** Match the horizontal mask-image gradient applied to `.hand--adam` and `.hand--god` in `opening.css`. */
function maskAlpha(u: number, side: -1 | 1): number {
  const t = side === -1 ? u : 1 - u
  if (t <= 0.02) return 0
  if (t <= 0.28) return ((t - 0.02) / 0.26) * 0.2
  if (t <= 0.54) return 0.2 + ((t - 0.28) / 0.26) * 0.53
  if (t <= 0.78) return 0.73 + ((t - 0.54) / 0.24) * 0.27
  return 1
}

function sampleHand(
  img: HTMLImageElement,
  side: -1 | 1,
  rect: { x: number; y: number; w: number; h: number },
  targetCount: number,
  seed: number,
): SampledPoint[] {
  const cols = targetCount > 16000 ? 280 : 196
  const rows = Math.max(40, Math.round((cols * rect.h) / Math.max(1, rect.w)))
  const off = document.createElement('canvas')
  off.width = cols
  off.height = rows
  const ctx = off.getContext('2d', { willReadFrequently: true })
  if (!ctx) return []
  ctx.drawImage(img, 0, 0, cols, rows)
  const { data } = ctx.getImageData(0, 0, cols, rows)

  const candidates: SampledPoint[] = []
  const rng = makeRng(seed)
  let minY = Infinity, maxY = -Infinity

  for (let r = 0; r < rows; r++) {
    const v = (r + 0.5) / rows
    for (let c = 0; c < cols; c++) {
      const u = (c + 0.5) / cols
      const i = (r * cols + c) * 4
      const a = (data[i + 3] / 255) * maskAlpha(u, side)
      if (a < 0.08) continue
      const lum = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255
      const tone = clamp(lum * a, 0, 1)
      if (tone < 0.055) continue
      // Bayer ordered-dither importance sampling preserves the hand's exact halftone silhouette.
      const weight = Math.pow(tone, 0.72)
      const keep = weight > bayer4(c, r) * 0.78 || rng() < weight * 0.42
      if (!keep) continue
      const sx = rect.x + u * rect.w
      const sy = rect.y + v * rect.h
      if (sy < minY) minY = sy
      if (sy > maxY) maxY = sy
      // Fingertips sit near the inner edge (u=1 for left hand, u=0 for right hand).
      const order = side === -1 ? 1 - u : u
      candidates.push({
        x: sx, y: sy, z: 0,
        nx: 0, ny: 0, nz: 1,
        tone: clamp(Math.pow(lum, 0.85) * Math.min(1, a * 1.15), 0.06, 1),
        order,
        sortKey: 0,
      })
    }
  }

  if (!candidates.length) return []
  const spanY = Math.max(1, maxY - minY)
  const rngSort = makeRng(seed + 17)
  // Pick exactly `targetCount` particles (deterministic stride + slight jitter if downsampling,
  // or jittered micro-duplicates if upsampling on tiny mobile hand crops).
  const out: SampledPoint[] = []
  if (candidates.length >= targetCount) {
    // Shuffle deterministically before slicing so density stays evenly distributed across the entire hand.
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rngSort() * (i + 1))
      const tmp = candidates[i]; candidates[i] = candidates[j]; candidates[j] = tmp
    }
    for (let i = 0; i < targetCount; i++) out.push(candidates[i])
  } else {
    for (let i = 0; i < targetCount; i++) {
      const src = candidates[Math.floor((i / targetCount) * candidates.length)]
      out.push({
        ...src,
        x: src.x + (rngSort() - 0.5) * 1.6,
        y: src.y + (rngSort() - 0.5) * 1.6,
      })
    }
  }

  // Coherent spatial sort: serpentine vertical bands map fingertips/palm to crown/face and forearm to socle.
  const bands = 24
  for (const pt of out) {
    const ny = (pt.y - minY) / spanY
    const nx = (pt.x - rect.x) / Math.max(1, rect.w)
    const band = Math.min(bands - 1, Math.max(0, Math.floor(ny * bands)))
    const horiz = band & 1 ? 1 - nx : nx
    pt.sortKey = band * 2 + horiz + (rngSort() - 0.5) * 0.04
  }
  out.sort((a, b) => a.sortKey - b.sortKey)
  return out
}

function sampleBust(
  surface: Surface,
  id: ProfileId,
  colRect: { x: number; y: number; w: number; h: number },
  count: number,
  seed: number,
): SampledPoint[] {
  const { position, normal, color, index } = surface
  const cfg = BUST_CONFIG[id]
  const cYaw = Math.cos(cfg.galleryYaw)
  const sYaw = Math.sin(cfg.galleryYaw)
  const span = GALLERY_FRAME.span
  const centerY = GALLERY_FRAME.center
  const halfTan = Math.tan(DITHER_TUNING.fov / 2)
  const dist = span / (2 * halfTan)
  const aspect = colRect.w / Math.max(1, colRect.h)

  // Build CDF over triangles weighted by area and front-facing normal exposure.
  const triCount = Math.floor(index.length / 3)
  const cdf = new Float64Array(triCount)
  let total = 0
  for (let t = 0; t < triCount; t++) {
    const a = index[t * 3] * 3
    const b = index[t * 3 + 1] * 3
    const c = index[t * 3 + 2] * 3
    const ax = position[a], ay = position[a + 1], az = position[a + 2]
    const abx = position[b] - ax, aby = position[b + 1] - ay, abz = position[b + 2] - az
    const acx = position[c] - ax, acy = position[c + 1] - ay, acz = position[c + 2] - az
    const crx = aby * acz - abz * acy
    const cry = abz * acx - abx * acz
    const crz = abx * acy - aby * acx
    const area2 = Math.hypot(crx, cry, crz)
    if (area2 < 1e-10) {
      cdf[t] = total
      continue
    }
    const anx = normal[a], anz = normal[a + 2]
    const rnz = -sYaw * anx + cYaw * anz
    const front = rnz > -0.18 ? 0.35 + 1.85 * Math.pow(Math.max(0, rnz), 0.72) : 0.015
    total += area2 * front
    cdf[t] = total
  }
  if (total <= 0) return []

  const rng = makeRng(seed)
  const out: SampledPoint[] = new Array(count)
  let minY = Infinity, maxY = -Infinity

  for (let i = 0; i < count; i++) {
    const pick = rng() * total
    let lo = 0, hi = triCount - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cdf[mid] < pick) lo = mid + 1
      else hi = mid
    }
    const ia = index[lo * 3] * 3
    const ib = index[lo * 3 + 1] * 3
    const ic = index[lo * 3 + 2] * 3
    let u = rng(), v = rng()
    if (u + v > 1) { u = 1 - u; v = 1 - v }
    const w = 1 - u - v

    const lx = position[ia] * w + position[ib] * u + position[ic] * v
    const ly = position[ia + 1] * w + position[ib + 1] * u + position[ic + 1] * v
    const lz = position[ia + 2] * w + position[ib + 2] * u + position[ic + 2] * v

    const lnx = normal[ia] * w + normal[ib] * u + normal[ic] * v
    const lny = normal[ia + 1] * w + normal[ib + 1] * u + normal[ic + 1] * v
    const lnz = normal[ia + 2] * w + normal[ib + 2] * u + normal[ic + 2] * v

    // Apply exact `galleryYaw` rotation used by `dither-engine.ts`.
    const rx = cfg.pivot[0] + cYaw * (lx - cfg.pivot[0]) + sYaw * (lz - cfg.pivot[2])
    const rz = cfg.pivot[2] - sYaw * (lx - cfg.pivot[0]) + cYaw * (lz - cfg.pivot[2])
    const rnx = cYaw * lnx + sYaw * lnz
    const rnz = -sYaw * lnx + cYaw * lnz
    const nl = Math.hypot(rnx, lny, rnz) || 1

    // Exact perspective projection matching `dither-engine.ts` gallery camera.
    const vz = dist - rz
    const ndcX = rx / (vz * halfTan * aspect)
    const ndcY = (ly - centerY) / (vz * halfTan)
    const sx = colRect.x + (ndcX * 0.5 + 0.5) * colRect.w
    const sy = colRect.y + (0.5 - ndcY * 0.5) * colRect.h
    if (sy < minY) minY = sy
    if (sy > maxY) maxY = sy

    const r = color[ia] * w + color[ib] * u + color[ic] * v
    const g = color[ia + 1] * w + color[ib + 1] * u + color[ic + 1] * v
    const b = color[ia + 2] * w + color[ib + 2] * u + color[ic + 2] * v
    const tone = clamp(r * 0.299 + g * 0.587 + b * 0.114, 0.04, 1)

    out[i] = {
      x: sx, y: sy, z: rz,
      nx: rnx / nl, ny: lny / nl, nz: rnz / nl,
      tone,
      order: 0,
      sortKey: 0,
    }
  }

  // Match the exact same serpentine vertical banding as `sampleHand`.
  const spanY = Math.max(1, maxY - minY)
  const bands = 24
  for (const pt of out) {
    const ny = (pt.y - minY) / spanY
    const nx = (pt.x - colRect.x) / Math.max(1, colRect.w)
    const band = Math.min(bands - 1, Math.max(0, Math.floor(ny * bands)))
    const horiz = band & 1 ? 1 - nx : nx
    pt.sortKey = band * 2 + horiz + (rng() - 0.5) * 0.04
  }
  out.sort((a, b) => a.sortKey - b.sortKey)
  return out
}

const MORPH_VERT = /* glsl */ `#version 300 es
precision highp float;

layout(location = 0) in vec2 aStart;
layout(location = 1) in vec3 aTarget;
layout(location = 2) in vec3 aNormal;
layout(location = 3) in vec2 aTone;     // x = hand luminance, y = bust GLB vertex luminance
layout(location = 4) in vec4 aMeta;     // x = side (-1/+1), y = dissolveOrder (0..1), z = seedA, w = seedB

uniform vec2 uRes;
uniform float uDpr;
uniform float uProgress;
uniform vec3 uSepLeft;   // dx, dy, scale
uniform vec3 uSepRight;  // dx, dy, scale
uniform vec2 uCenterLeft;
uniform vec2 uCenterRight;
uniform vec2 uBustLeft;
uniform vec2 uBustRight;
uniform vec3 uKey;
uniform vec3 uRim;
uniform vec3 uFill;
uniform float uExposureLeft;
uniform float uExposureRight;
uniform float uColorLeft;
uniform float uColorRight;
uniform float uSwirlAmp;

out float vLum;
out float vMorph;
out float vAlpha;
out float vSpark;
out vec2 vCell;

float easeInOutCubic(float t) {
  return t < 0.5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.;
}
float easeOutCubic(float t) {
  return 1. - pow(1. - t, 3.);
}

void main() {
  float p = clamp(uProgress, 0., 1.);
  bool isLeft = aMeta.x < 0.;
  vec3 sep = isLeft ? uSepLeft : uSepRight;
  vec2 handCenter = isLeft ? uCenterLeft : uCenterRight;
  vec2 bustCenter = isLeft ? uBustLeft : uBustRight;

  // Phase 1: exact lockstep separation with the real HTML hand images.
  vec2 startPos = handCenter + (aStart - handCenter) * sep.z + sep.xy;

  // Stagger particles so reaching fingertips lead the dissolve and the outer forearm trails.
  float delay = aMeta.y * 0.14 + aMeta.z * 0.08;
  float dissolve = smoothstep(0.10 + delay * 0.36, 0.34 + delay * 0.36, p);
  float mRaw = clamp((p - (0.18 + delay * 0.48)) / 0.58, 0., 1.);
  float morph = easeInOutCubic(mRaw);

  // Phase 2 & 3: smooth arched interpolation + controlled swirling vortex (never an explosion).
  vec2 pos = mix(startPos, aTarget.xy, morph);
  float env = sin(morph * 3.14159265);
  float dEnv = dissolve * (1. - easeOutCubic(mRaw));

  vec2 toMid = aTarget.xy - startPos;
  float span = max(length(toMid), 1.);
  vec2 dir = toMid / span;
  vec2 perp = vec2(-dir.y, dir.x);

  float angle = aMeta.z * 6.2831853 + morph * 3.14159265 * (aMeta.x > 0. ? -1. : 1.);
  vec2 radial = vec2(cos(angle), sin(angle));
  // Subtle vortex arc draws particles gracefully inward toward each bust's axis.
  vec2 swirl = perp * (sin(angle * 1.15 + aMeta.w * 4.2) * 0.65 + aMeta.x * 0.35) * uSwirlAmp * env * (0.45 + 0.55 * aMeta.w);
  vec2 drift = radial * (uSwirlAmp * 0.48) * (dEnv + env * 0.55) * (0.3 + 0.7 * aMeta.z);
  vec2 arc = vec2(0., -uSwirlAmp * 0.42 * env * (0.5 + 0.5 * aMeta.w));
  pos += swirl + drift + arc;

  // Real 3D classical marble lighting fades in seamlessly as particles approach the GLB surface.
  vec3 N = normalize(aNormal);
  float colorStrength = isLeft ? uColorLeft : uColorRight;
  float exposure = isLeft ? uExposureLeft : uExposureRight;
  float marble = mix(1., pow(clamp(aTone.y, 0.04, 1.), 0.72), colorStrength);
  float wrapK = clamp((dot(N, uKey) + 0.26) / 1.26, 0., 1.);
  float key = pow(wrapK, 1.38);
  float sky = 0.5 + 0.5 * N.y;
  float fill = max(dot(N, uFill), 0.);
  float fres = pow(1. - max(N.z, 0.), 2.5);
  float rim = fres * smoothstep(-0.32, 0.48, dot(N, uRim));
  float bustLum = (key * 0.88 * mix(0.45, 1., marble) + (sky * 0.16 + fill * 0.13) * marble + rim * 0.24) * exposure;
  bustLum = pow(clamp(bustLum, 0., 1.), 0.90);

  vLum = mix(aTone.x, bustLum, smoothstep(0.28, 0.84, morph));
  vMorph = morph;
  vSpark = env * step(0.955, aMeta.w);
  // Subtle fade-in as the real hand images soften behind the halftone dots; full presence through Phase 2-3.
  float inAlpha = smoothstep(0.05, 0.19, p);
  float bustAlpha = mix(1., smoothstep(0.02, 0.18, bustLum + 0.10), smoothstep(0.50, 0.90, morph));
  vAlpha = inAlpha * bustAlpha;

  vec2 clip = (pos / uRes) * 2. - 1.;
  clip.y = -clip.y;
  gl_Position = vec4(clip, -aTarget.z * 0.05 * morph, 1.);

  // Delicate dot sizing: fine halftone dots on hand, slight airy grain mid-flight, crisp cell dots on bust.
  float midPop = 1. + 0.35 * env * aMeta.z;
  float basePx = mix(1.45, 2.35, vLum) * midPop * (uRes.x < 680. ? 0.84 : 1.0);
  gl_PointSize = clamp(basePx * uDpr, 1.0, 5.5);
  vCell = floor(pos);
}
`

const MORPH_FRAG = /* glsl */ `#version 300 es
precision highp float;

uniform vec3 uInk;
uniform vec3 uInkDeep;
uniform vec3 uPaper;
uniform vec3 uAccent;
uniform float uGlobalAlpha;

in float vLum;
in float vMorph;
in float vAlpha;
in float vSpark;
in vec2 vCell;

out vec4 o;

const float BAYER[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
float bayer(vec2 c) {
  ivec2 p = ivec2(mod(c, 4.));
  return (BAYER[p.x + p.y * 4] + 0.5) / 16.;
}

void main() {
  vec2 d = gl_PointCoord * 2. - 1.;
  float dist = length(d);
  if (dist > 1.) discard;
  float shape = mix(dist, max(abs(d.x), abs(d.y)), smoothstep(0.45, 0.90, vMorph) * 0.65);
  float edge = 1. - smoothstep(0.45, 1., shape);

  // Ordered-dither two-tone print emerges seamlessly as particles form the 3D busts.
  float th = bayer(vCell);
  vec3 col = vLum > th * 0.85 ? uPaper : (vLum < 0.24 * th ? uInkDeep : uInk);
  col = mix(col, uPaper, smoothstep(0.0, 0.45, 1. - vMorph) * 0.65);
  if (vSpark > 0.25) col = mix(col, uAccent, clamp(vSpark, 0., 1.));

  float alpha = edge * vAlpha * uGlobalAlpha * mix(0.62, 0.98, clamp(vLum + 0.22, 0., 1.));
  if (alpha < 0.015) discard;
  o = vec4(col * alpha, alpha);
}
`

const INK = hex(DITHER_PALETTE.ink)
const INK_DEEP = hex(DITHER_PALETTE.inkDeep)
const PAPER = hex(DITHER_PALETTE.paper)
const ACCENT = hex(DITHER_PALETTE.accent)
const KEY = (() => {
  const az = DITHER_TUNING.lightAz
  const el = DITHER_TUNING.lightEl
  return [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)] as [number, number, number]
})()
const norm3 = (v: readonly number[]): [number, number, number] => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
const RIM = norm3(DITHER_TUNING.rim)
const FILL = norm3(DITHER_TUNING.fill)

export interface MorphSceneLayout {
  vw: number
  vh: number
  handLeft: { x: number; y: number; w: number; h: number }
  handRight: { x: number; y: number; w: number; h: number }
  bustLeft: { x: number; y: number; w: number; h: number }
  bustRight: { x: number; y: number; w: number; h: number }
}

/**
 * Pure scroll-driven WebGL2 particle morph connecting both Creation of Adam hands
 * directly to the actual sampled triangle surfaces of Sushanth and Asrith's GLB busts.
 * Renders strictly on demand when `progress` changes (zero idle rAF loop).
 */
export function createMorphEngine(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
    depth: false,
    powerPreference: 'high-performance',
  })
  if (!gl) return null

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || 'morph shader compile failed')
    }
    return s
  }

  let prog: WebGLProgram
  let vs: WebGLShader
  let fs: WebGLShader
  try {
    vs = compile(gl.VERTEX_SHADER, MORPH_VERT)
    fs = compile(gl.FRAGMENT_SHADER, MORPH_FRAG)
    prog = gl.createProgram()!
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) || 'morph link failed')
    }
  } catch (err) {
    console.warn('[dark-archive] opening morph disabled:', err)
    return null
  }

  const u: Record<string, WebGLUniformLocation | null> = {}
  const nUniforms = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number
  for (let i = 0; i < nUniforms; i++) {
    const info = gl.getActiveUniform(prog, i)!
    u[info.name] = gl.getUniformLocation(prog, info.name)
  }

  const vao = gl.createVertexArray()!
  const vbo = gl.createBuffer()!
  const STRIDE = 14 * 4 // 2 start + 3 target + 3 normal + 2 tone + 4 meta
  let count = 0
  let layout: MorphSceneLayout | null = null
  let handImgs: { adam: HTMLImageElement; god: HTMLImageElement } | null = null
  let surfaces: { sushanth: Surface; asrith: Surface } | null = null
  let lastProgress = 0
  let dpr = 1
  let disposed = false
  let ready = false

  // Pre-decode both hand artwork images once (same-origin Vite imports).
  const handsPromise = Promise.all([loadImage(adamSrc), loadImage(godSrc)]).then(([adam, god]) => {
    handImgs = { adam, god }
    if (!disposed) rebuild()
  })

  function rebuild() {
    if (disposed || !layout || !handImgs || !surfaces || !layout.handLeft.h || !layout.handRight.h || gl!.isContextLost()) return
    const compact = layout.vw < 680 || layout.vw / layout.vh < 0.85
    const perSide = compact ? 13500 : 30000
    const leftHand = sampleHand(handImgs.adam, -1, layout.handLeft, perSide, 101)
    const rightHand = sampleHand(handImgs.god, 1, layout.handRight, perSide, 202)
    const leftBust = sampleBust(surfaces.sushanth, 'sushanth', layout.bustLeft, leftHand.length, 303)
    const rightBust = sampleBust(surfaces.asrith, 'asrith', layout.bustRight, rightHand.length, 404)

    const total = Math.min(leftHand.length, leftBust.length) + Math.min(rightHand.length, rightBust.length)
    const data = new Float32Array(total * 14)
    const rng = makeRng(777)
    let o = 0

    const pack = (handPts: SampledPoint[], bustPts: SampledPoint[], side: -1 | 1) => {
      const n = Math.min(handPts.length, bustPts.length)
      for (let i = 0; i < n; i++) {
        const h = handPts[i]
        const b = bustPts[i]
        data[o++] = h.x
        data[o++] = h.y
        data[o++] = b.x
        data[o++] = b.y
        data[o++] = b.z
        data[o++] = b.nx
        data[o++] = b.ny
        data[o++] = b.nz
        data[o++] = h.tone
        data[o++] = b.tone
        data[o++] = side
        data[o++] = h.order
        data[o++] = rng()
        data[o++] = rng()
      }
    }
    pack(leftHand, leftBust, -1)
    pack(rightHand, rightBust, 1)
    count = total

    gl!.bindVertexArray(vao)
    gl!.bindBuffer(gl!.ARRAY_BUFFER, vbo)
    gl!.bufferData(gl!.ARRAY_BUFFER, data, gl!.STATIC_DRAW)
    gl!.enableVertexAttribArray(0); gl!.vertexAttribPointer(0, 2, gl!.FLOAT, false, STRIDE, 0)
    gl!.enableVertexAttribArray(1); gl!.vertexAttribPointer(1, 3, gl!.FLOAT, false, STRIDE, 8)
    gl!.enableVertexAttribArray(2); gl!.vertexAttribPointer(2, 3, gl!.FLOAT, false, STRIDE, 20)
    gl!.enableVertexAttribArray(3); gl!.vertexAttribPointer(3, 2, gl!.FLOAT, false, STRIDE, 32)
    gl!.enableVertexAttribArray(4); gl!.vertexAttribPointer(4, 4, gl!.FLOAT, false, STRIDE, 40)
    gl!.bindVertexArray(null)

    dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1))
    canvas.width = Math.max(1, Math.round(layout.vw * dpr))
    canvas.height = Math.max(1, Math.round(layout.vh * dpr))
    ready = count > 0
    if (ready) canvas.dataset.morphReady = 'true'
    draw(lastProgress, true)
  }

  function draw(progress: number, force = false) {
    if (!force && progress === lastProgress) return
    lastProgress = progress
    if (disposed || !ready || !layout || document.hidden) return
    gl!.viewport(0, 0, canvas.width, canvas.height)
    gl!.clearColor(0, 0, 0, 0)
    gl!.clear(gl!.COLOR_BUFFER_BIT)
    // Skip rendering completely at rest on Opening (0) or settled Choose Developer (1).
    if (progress <= 0.05 || progress >= 0.93) return

    const sep = handSeparation(progress, layout.vw, layout.vh)
    // Smooth fade-out only right after the static WebGL2 ordered-dither sculptures fade in cleanly underneath.
    const globalAlpha = 1 - smoothstep(0.79, 0.93, progress)
    if (globalAlpha <= 0.005) return

    gl!.enable(gl!.BLEND)
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA) // premultiplied alpha
    gl!.disable(gl!.DEPTH_TEST)
    gl!.useProgram(prog)
    gl!.uniform2f(u.uRes, layout.vw, layout.vh)
    gl!.uniform1f(u.uDpr, dpr)
    gl!.uniform1f(u.uProgress, progress)
    gl!.uniform3f(u.uSepLeft, sep.left.x, sep.left.y, sep.left.scale)
    gl!.uniform3f(u.uSepRight, sep.right.x, sep.right.y, sep.right.scale)
    gl!.uniform2f(u.uCenterLeft, layout.handLeft.x + layout.handLeft.w * 0.70, layout.handLeft.y + layout.handLeft.h * 0.50)
    gl!.uniform2f(u.uCenterRight, layout.handRight.x + layout.handRight.w * 0.30, layout.handRight.y + layout.handRight.h * 0.50)
    gl!.uniform2f(u.uBustLeft, layout.bustLeft.x + layout.bustLeft.w * 0.5, layout.bustLeft.y + layout.bustLeft.h * 0.5)
    gl!.uniform2f(u.uBustRight, layout.bustRight.x + layout.bustRight.w * 0.5, layout.bustRight.y + layout.bustRight.h * 0.5)
    gl!.uniform3fv(u.uKey, KEY)
    gl!.uniform3fv(u.uRim, RIM)
    gl!.uniform3fv(u.uFill, FILL)
    gl!.uniform1f(u.uExposureLeft, BUST_CONFIG.sushanth.exposure)
    gl!.uniform1f(u.uExposureRight, BUST_CONFIG.asrith.exposure)
    gl!.uniform1f(u.uColorLeft, BUST_CONFIG.sushanth.colorStrength)
    gl!.uniform1f(u.uColorRight, BUST_CONFIG.asrith.colorStrength)
    gl!.uniform1f(u.uSwirlAmp, Math.min(layout.vw, layout.vh) * (layout.vw < 680 ? 0.11 : 0.085))
    gl!.uniform3fv(u.uInk, INK)
    gl!.uniform3fv(u.uInkDeep, INK_DEEP)
    gl!.uniform3fv(u.uPaper, PAPER)
    gl!.uniform3fv(u.uAccent, ACCENT)
    gl!.uniform1f(u.uGlobalAlpha, globalAlpha)
    gl!.bindVertexArray(vao)
    gl!.drawArrays(gl!.POINTS, 0, count)
    gl!.bindVertexArray(null)
    gl!.disable(gl!.BLEND)
  }

  const resume = () => { if (!document.hidden) draw(lastProgress, true) }
  document.addEventListener('visibilitychange', resume)
  return {
    handsReady: handsPromise,
    setSurfaces(sushanth: Surface, asrith: Surface) {
      surfaces = { sushanth, asrith }
      rebuild()
    },
    setLayout(next: MorphSceneLayout) {
      if (
        layout &&
        Math.abs(layout.vw - next.vw) < 1 &&
        Math.abs(layout.vh - next.vh) < 1 &&
        Math.abs(layout.handLeft.h - next.handLeft.h) < 1 &&
        Math.abs(layout.handRight.h - next.handRight.h) < 1 &&
        Math.abs(layout.bustLeft.x - next.bustLeft.x) < 1 &&
        Math.abs(layout.bustLeft.y - next.bustLeft.y) < 1
      ) return
      layout = next
      rebuild()
    },
    render: draw,
    isReady: () => ready,
    dispose() {
      if (disposed) return
      disposed = true
      ready = false
      document.removeEventListener('visibilitychange', resume)
      delete canvas.dataset.morphReady
      if (gl.isContextLost()) return
      gl.deleteVertexArray(vao)
      gl.deleteBuffer(vbo)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    },
  }
}
