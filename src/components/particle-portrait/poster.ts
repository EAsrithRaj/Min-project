import { viewHeight, type Cloud } from './cloud'

/** Static orthographic projection, including for browsers without WebGL 2. */
export function paintPoster(canvas: HTMLCanvasElement, cloud: Cloud) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = Math.min(1200, Math.round(canvas.clientHeight * Math.min(2, devicePixelRatio)))
  if (!size) return
  canvas.width = canvas.height = size
  ctx.fillStyle = '#f0dfc6'
  ctx.globalCompositeOperation = 'source-over'
  const { positions, attributes } = cloud
  const unit = size / viewHeight
  for (let i = 0; i < positions.length; i += 3) {
    ctx.globalAlpha = Math.min(1, attributes[i])
    const x = size / 2 + positions[i] * unit
    const y = size / 2 - positions[i + 1] * unit
    ctx.beginPath()
    ctx.arc(x, y, attributes[i + 1] * unit / 2, 0, 2 * Math.PI)
    ctx.fill()
  }
}
