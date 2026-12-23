import type { Cloud } from './cloud'
import { portraitCenter, portraitHeight } from './particles'
import type { Surface } from './surface'

/** No WebGL or a lost context. Rasterise the very same triangles using a
 * small depth buffer so the chooser remains usable without substitute art. */
export function paintMarble(canvas: HTMLCanvasElement, surface: Surface, side: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = Math.min(1050, Math.round(canvas.clientHeight * 2))
  if (!size) return
  if (canvas.dataset.paint === 'marble' && canvas.width === size) return
  canvas.width = canvas.height = size
  const pixels = ctx.createImageData(size, size)
  const depths = new Float32Array(size * size).fill(-Infinity)
  const { position, normal, index, color } = surface
  const unit = size / 2.19
  const c = Math.cos(.16), s = side * Math.sin(.16)
  const x = new Float32Array(position.length / 3)
  const y = new Float32Array(x.length), z = new Float32Array(x.length), tone = new Float32Array(x.length)
  for (let i = 0, j = 0; i < x.length; i++, j += 3) {
    x[i] = size / 2 + (c * position[j] + s * position[j + 2]) * unit
    y[i] = size / 2 - position[j + 1] * unit
    z[i] = c * position[j + 2] - s * position[j]
    const nx = (c * normal[j] + s * normal[j + 2]) * side
    const ny = normal[j + 1], nz = c * normal[j + 2] - s * normal[j]
    const key = Math.max(0, -.44 * nx + .68 * ny + .57 * nz)
    const rim = Math.max(0, .52 * nx + .59 * ny - .6 * nz)
    tone[i] = Math.sqrt(color[j] * (.14 + key * .85 + rim * .64 + Math.max(0, nx) * .17)) * 235
  }
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], d = index[i + 2]
    const bx = x[b] - x[a], by = y[b] - y[a], dx = x[d] - x[a], dy = y[d] - y[a]
    const area = bx * dy - by * dx
    if (area >= 0) continue
    const left = Math.ceil(Math.min(x[a], x[b], x[d])), right = Math.max(x[a], x[b], x[d])
    const top = Math.ceil(Math.min(y[a], y[b], y[d])), bottom = Math.max(y[a], y[b], y[d])
    for (let py = top; py <= bottom; py++) {
      for (let px = left; px <= right; px++) {
        const u = ((px - x[a]) * dy - (py - y[a]) * dx) / area
        const v = (bx * (py - y[a]) - by * (px - x[a])) / area
        const w = 1 - u - v
        if (u < 0 || v < 0 || w < 0) continue
        const k = py * size + px
        const depth = z[a] * w + z[b] * u + z[d] * v
        if (depth <= depths[k]) continue
        depths[k] = depth
        const light = tone[a] * w + tone[b] * u + tone[d] * v
        pixels.data[4 * k] = light
        pixels.data[4 * k + 1] = .89 * light
        pixels.data[4 * k + 2] = .76 * light
        pixels.data[4 * k + 3] = 255
      }
    }
  }
  ctx.putImageData(pixels, 0, 0)
  canvas.dataset.paint = 'marble'
}

export function paintCloud(canvas: HTMLCanvasElement, cloud: Cloud) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.dataset.paint = 'points'
  const size = Math.min(1400, Math.round(canvas.clientHeight * 2.6))
  canvas.width = canvas.height = size
  const unit = size / portraitHeight
  const { positions, normals, shades } = cloud
  const scale = unit * Math.sqrt(66000 / (positions.length / 3))
  ctx.fillStyle = '#ffe5c6'
  for (let i = 0, j = 0; i < positions.length; i += 3, j += 2) {
    const y = positions[i + 1]
    const key = Math.max(0, -.44 * normals[i] + .64 * normals[i + 1] + .6 * normals[i + 2])
    const fade = Math.max(0, Math.min(1, (y + .59) / .25))
    ctx.globalAlpha = Math.min(1, (.35 + .76 * key) * shades[j] ** .7) * fade
    ctx.beginPath()
    ctx.arc(size / 2 + positions[i] * unit, size / 2 - (y - portraitCenter) * unit,
      (.0015 + .002 * shades[j + 1] ** 2) * scale, 0, Math.PI * 2)
    ctx.fill()
  }
}
