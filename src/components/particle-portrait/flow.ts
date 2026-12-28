import { DataTexture, LinearFilter } from 'three'

// One velocity field spans both columns. Coordinates are measured in canvas
// heights so a circular disturbance stays circular through the GSAP travel.
const rows = 72, cols = rows * 4
const decay = (rate: number, seconds: number) => Math.exp(-rate * seconds)

export function createFlow() {
  const pixels = new Uint8Array(rows * cols * 4)
  const texture = new DataTexture(pixels, cols, rows)
  texture.magFilter = texture.minFilter = LinearFilter
  const field = new Float32Array(pixels.length)
  let x = 0, y = 0, lastX = 0, lastY = 0
  let vx = 0, vy = 0, speed = 0
  let active = false, changed = false, alive = 0

  function reset() {
    x = y = lastX = lastY = speed = vx = vy = alive = 0
    active = changed = false
    field.fill(0)
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = pixels[i + 1] = 128
      pixels[i + 2] = pixels[i + 3] = 0
    }
    texture.needsUpdate = true
  }
  reset()

  function move(px: number, py: number) {
    if (!active && !changed) {
      lastX = px
      lastY = py
      vx = vy = speed = 0
    }
    x = px
    y = py
    changed = active = true
  }

  function step(seconds: number) {
    if (!active && !changed && !alive) return false
    const dt = Math.min(.075, Math.max(.005, seconds))
    const dx = x - lastX, dy = y - lastY
    const length2 = dx * dx + dy * dy
    const length = Math.sqrt(length2)
    const impulse = Math.min(1, length / (dt * 2.25))
    const retain = decay(9, dt)
    speed = Math.max(impulse, speed * retain)
    vx *= retain
    vy *= retain
    if (length > .00001) {
      const push = (1 - retain) * impulse / length
      vx += dx * push
      vy += dy * push
    }
    const radius = .094 + .056 * speed
    const inverse = 1 / radius
    const recovery = decay(4.65, dt)
    const rush = decay(6.8, dt)
    const inject = 1 - decay(21, dt)
    let peak = 0
    // Sweep a vortex along the whole segment between paints. Quick swipes
    // leave an unbroken wake, even if the browser coalesces pointer events.
    for (let i = 0; i < rows; i++) {
      const ry = (i + .5) / rows - .5 - lastY
      for (let j = 0; j < cols; j++) {
        const k = (i * cols + j) * 4
        const rx = (j + .5) / rows - 2 - lastX
        const t = length2 > 0 ? Math.min(1, Math.max(0, (rx * dx + ry * dy) / length2)) : 1
        const u = (rx - dx * t) * inverse, v = (ry - dy * t) * inverse
        const d = u * u + v * v
        const pressure = (active || changed) && d < 2.3 ? Math.exp(-1.56 * d) * (1 - .19 * d) : 0
        const flow = pressure * (.73 + .27 * speed)
        let a = field[k + 2] * recovery
        let b = field[k + 3] * rush
        let fx = field[k] * rush, fy = field[k + 1] * rush
        if (pressure > .002) {
          a += Math.max(0, flow - a) * (changed ? .86 : inject)
          b = Math.max(b, pressure * speed)
          const curl = 1.19 + .63 * speed
          const response = (changed ? .58 : inject) * pressure
          fx += (vx * 1.27 + u * .62 - v * curl - fx) * response
          fy += (vy * 1.27 + v * .62 + u * curl - fy) * response
        }
        field[k] = fx
        field[k + 1] = fy
        field[k + 2] = a
        field[k + 3] = b
        pixels[k] = 128 + Math.round(Math.max(-1, Math.min(1, fx)) * 127)
        pixels[k + 1] = 128 + Math.round(Math.max(-1, Math.min(1, fy)) * 127)
        pixels[k + 2] = Math.round(a * 255)
        pixels[k + 3] = Math.round(b * 255)
        peak = Math.max(peak, a, b, Math.abs(fx), Math.abs(fy))
      }
    }
    lastX = x
    lastY = y
    changed = false
    texture.needsUpdate = true
    alive = peak > .0019 ? peak : 0
    return !!alive
  }

  return {
    texture, move, step, reset,
    get moving() { return active || changed || alive > 0 },
    release() { active = false },
    dispose() { texture.dispose() },
  }
}
