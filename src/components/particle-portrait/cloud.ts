import type { BustProfileConfig } from './bust-config'
import { GALLERY_FRAME } from './bust-config'
import type { Surface } from './surface'

export interface Cloud {
  positions: Float32Array
  normals: Float32Array
  shades: Float32Array
  spacing: number
}

export interface SampleJob {
  surface: Surface
  count: number
  angle: number
  profile: boolean
  config?: BustProfileConfig
}

export const galleryHeight = 2.15
export const portraitHeight = 1.475
export const portraitCenter = .338

// Project a regular print screen onto the actual triangles. A depth test keeps
// the front hit at each cell, including the rims of the spectacles. Preserve
// world depth and interpolated normals for motion and relighting in the GPU.
export function sculpt({ surface, count, angle, profile, config }: SampleJob, progress: (fraction: number) => void): Cloud {
  const { position, normal, index, color } = surface
  const sin = Math.sin(angle), cos = Math.cos(angle)
  const span = profile ? config?.profileSpan ?? portraitHeight : config ? GALLERY_FRAME.span : galleryHeight
  const center = profile ? config?.profileCenter ?? portraitCenter : config ? GALLERY_FRAME.center : 0
  const spacing = Math.sqrt((profile && !config ? .91 : 1.58) / count)
  const pivotX = config?.pivot[0] ?? 0, pivotZ = config?.pivot[2] ?? .12
  const rows = Math.ceil(span / spacing), cols = Math.ceil(1.76 / spacing)
  const size = rows * cols
  const depth = new Float32Array(size).fill(-Infinity)
  const stone = new Float32Array(size)
  const direction = new Float32Array(size * 3)
  const vertices = position.length / 3
  const x = new Float32Array(vertices), y = new Float32Array(vertices), z = new Float32Array(vertices)
  for (let i = 0, j = 0; i < vertices; ++i, j += 3) {
    x[i] = (pivotX + cos * (position[j] - pivotX) + sin * (position[j + 2] - pivotZ)) / spacing + cols / 2
    y[i] = (position[j + 1] - center) / spacing + rows / 2
    z[i] = cos * position[j + 2] - sin * position[j]
  }
  let hits = 0
  for (let i = 0; i < index.length; i += 3) {
    if (i % 98304 === 0) progress(i / index.length * .73)
    const a = index[i], b = index[i + 1], c = index[i + 2]
    const ax = x[a], ay = y[a]
    const bx = x[b] - ax, by = y[b] - ay, cx = x[c] - ax, cy = y[c] - ay
    const det = bx * cy - cx * by
    if (det <= 1e-7) continue
    const left = Math.max(0, Math.ceil(Math.min(ax, x[b], x[c])))
    const right = Math.min(cols - 1, Math.floor(Math.max(ax, x[b], x[c])))
    const start = Math.max(0, Math.ceil(Math.min(ay, y[b], y[c])))
    const end = Math.min(rows - 1, Math.floor(Math.max(ay, y[b], y[c])))
    for (let py = start; py <= end; py++) {
      for (let px = left; px <= right; px++) {
        const u = ((px - ax) * cy - (py - ay) * cx) / det
        const v = (bx * (py - ay) - by * (px - ax)) / det
        const w = 1 - u - v
        if (u < 0 || v < 0 || w < 0) continue
        const k = py * cols + px
        const d = w * z[a] + u * z[b] + v * z[c]
        if (d <= depth[k]) continue
        if (depth[k] === -Infinity) hits++
        depth[k] = d
        stone[k] = color[3 * a] * w + color[3 * b] * u + color[3 * c] * v
        for (let t = 0; t < 3; t++) {
          direction[3 * k + t] = normal[3 * a + t] * w + normal[3 * b + t] * u + normal[3 * c + t] * v
        }
      }
    }
  }
  if (!hits) throw new Error('No visible sculpture surface')
  progress(.74)
  const positions = new Float32Array(hits * 3), normals = new Float32Array(hits * 3)
  const shades = new Float32Array(hits * 2)
  // Short-range horizon occlusion brings out chisel cuts at the brow, lips,
  // locks and folds. Measure above the local tangent to avoid darkening slopes.
  const taps: { offset: number; dx: number; dy: number; dist: number }[] = []
  for (const r of [.012, .041, .108]) {
    for (let i = 0; i < 8; ++i) {
      const dx = Math.round(Math.cos(i * Math.PI / 4) * r / spacing)
      const dy = Math.round(Math.sin(i * Math.PI / 4) * r / spacing)
      taps.push({ offset: dx + dy * cols, dx: dx * spacing, dy: dy * spacing, dist: r })
    }
  }
  let p = 0
  for (let i = 0; i < size; ++i) {
    if (depth[i] === -Infinity) continue
    const j = i * 3
    const nx = cos * direction[j] + sin * direction[j + 2]
    const ny = direction[j + 1]
    const nz = cos * direction[j + 2] - sin * direction[j]
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
    const px = i % cols, py = Math.floor(i / cols)
    positions[p * 3] = (px - cols / 2) * spacing
    positions[p * 3 + 1] = (py - rows / 2) * spacing + center
    positions[p * 3 + 2] = depth[i]
    normals[p * 3] = nx / len
    normals[p * 3 + 1] = ny / len
    normals[p * 3 + 2] = nz / len
    let occlusion = 0
    for (const { offset, dx, dy, dist } of taps) {
      const dz = depth[i + offset] - depth[i]
      if (!(Math.abs(dz) < dist * 4)) continue
      occlusion += Math.max(0, (nx * dx + ny * dy + nz * dz) / Math.sqrt(dist * dist + dz * dz) - .06)
    }
    shades[2 * p] = Math.max(.012, stone[i] * Math.max(.23, 1 - occlusion * .096))
    // Stable, non-sequential phases keep pixels attached to the same particle.
    let seed = Math.imul(i ^ (i >>> 16), 0x7feb352d)
    seed = Math.imul(seed ^ (seed >>> 15), 0x846ca68b)
    shades[2 * p + 1] = ((seed ^ (seed >>> 16)) >>> 0) / 4294967296
    ++p
  }
  progress(1)
  return { positions, normals, shades, spacing }
}
