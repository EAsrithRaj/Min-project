import { galleryHeight, portraitCenter, portraitHeight, type Cloud } from './cloud'
import { GALLERY_FRAME, type BustProfileConfig } from './bust-config'
import type { PhotoCloud } from './photo'

const order = (x: number, y: number) => 2 * ((x ^ y) & 1) + (y & 1)
function smooth(min: number, max: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - min) / (max - min)))
  return t * t * (3 - 2 * t)
}

// A static version of the same registered print when WebGL is unavailable.
export function paintCloud(canvas: HTMLCanvasElement, cloud: Cloud, profile: boolean, config?: BustProfileConfig) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = Math.min(1536, Math.round(canvas.clientHeight * (profile ? 2.85 : 2)))
  const { positions, normals, shades, spacing } = cloud
  const key = String(positions.length / 3)
  if (!size || (canvas.dataset.paint === key && canvas.width === size)) return
  canvas.width = canvas.height = size
  const span = profile ? config?.profileSpan ?? portraitHeight : config ? GALLERY_FRAME.span : galleryHeight
  const center = profile ? config?.profileCenter ?? portraitCenter : config ? GALLERY_FRAME.center : 0
  const unit = size / span
  ctx.fillStyle = '#ffe7c4'
  for (let i = 0, j = 0; i < positions.length; i += 3, j += 2) {
    const x = positions[i], y = positions[i + 1] - center
    const nx = normals[i], ny = normals[i + 1], nz = normals[i + 2]
    const key = Math.max(0, -.464 * nx + .704 * ny + .54 * nz)
    const rim = Math.max(0, .78 * nx + .53 * ny - .34 * nz)
    const bounce = Math.max(0, .58 * nx + .075 * ny + .48 * nz)
    const eye = (1 - smooth(.021, .063, Math.abs(positions[i + 1] - .47))) * smooth(.142, .25, positions[i + 2])
    const reflection = smooth(.1, .78, nz) * smooth(.036, .34, shades[j])
    const light = .178 + .815 * key + .68 * rim + .163 * bounce + eye * (.089 + .122 * Math.max(0, nz))
    const luminance = shades[j] ** .76 * light + .24 * eye * reflection
    const tone = .029 + .957 * (.79 * smooth(.052, .928, luminance) + .21 * Math.min(1, 1.147 * luminance))
    const sx = Math.floor(x / spacing + .25), sy = Math.floor(y / spacing + .25)
    const threshold = (16 * order(sx, sy) + 4 * order(sx >> 1, sy >> 1) + order(sx >> 2, sy >> 2) + .5) / 64
    const cut = .879 * threshold + .121 * shades[j + 1]
    const coverage = smooth(cut - .123, cut + .123, tone)
    if (!coverage) continue
    const fade = profile ? smooth(-.481 * span, -.358 * span, y + (shades[j + 1] - .5) * .111 + .096 * x * x) : 1
    ctx.globalAlpha = coverage * fade
    const d = (.58 + .59 * coverage) * spacing * unit
    ctx.fillRect(size / 2 + x * unit - d / 2, size / 2 - y * unit - d / 2, d, d)
  }
  canvas.dataset.paint = key
}

// Keep the same photographed positions, tones and dot sizes without WebGL.
export function paintPhoto(canvas: HTMLCanvasElement, cloud: PhotoCloud, small: boolean) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = Math.min(1400, Math.round(canvas.clientHeight * 2.6))
  const count = small ? cloud.mobileCount : cloud.positions.length / 3
  if (!size || (canvas.dataset.paint === String(count) && canvas.width === size)) return
  canvas.width = canvas.height = size
  const unit = size / portraitHeight
  const { positions, diameters, shades } = cloud
  for (let i = 0; i < count; i++) {
    const energy = shades[2 * i]
    const value = Math.sqrt(energy)
    ctx.fillStyle = `rgb(${207 + 48 * value},${153 + 78 * value},${105 + 94 * value})`
    ctx.globalAlpha = Math.min(1, energy ** .65 * 1.08)
    ctx.beginPath()
    ctx.arc(size / 2 + positions[i * 3] * unit, size / 2 - (positions[i * 3 + 1] - portraitCenter) * unit,
      diameters[i * 2 + Number(small)] * unit / 2, 0, Math.PI * 2)
    ctx.fill()
  }
  canvas.dataset.paint = String(count)
}
