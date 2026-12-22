import type { Study } from '../../assets/portraits/temporary/studies'
import { sectionAt } from './surface'

export const viewHeight = 2.6
export interface Cloud {
  positions: Float32Array
  // Per particle brightness, diameter in model units and independent phase.
  attributes: Float32Array
}

export function randomFrom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function sculpt(study: Study, compact: boolean): Cloud {
  const random = randomFrom(study.seed)
  const rows = compact ? 139 : 214
  const columns = compact ? 166 : 268
  const dt = 2.16 / rows
  const positions: number[] = [], attributes: number[] = []
  const direction = Math.sign(study.turn)
  for (let row = 0; row < rows; row++) {
    const elevation = -1.11 + (row + .5) * dt
    const base = sectionAt(elevation, study)
    const next = sectionAt(elevation + .003, study)
    for (let j = 0; j < columns; j++) {
      const angle = (j + random()) * 2 * Math.PI / columns
      const [x, y, z] = base(angle)
      const [ax, ay, az] = base(angle + .005)
      const [bx, by, bz] = next(angle)

      // The surface normal comes from two local tangents. Bake a soft
      // overhead key and rim into the same points used in both renderers.
      const u = (ay - y) * (bz - z) - (az - z) * (by - y)
      const v = (az - z) * (bx - x) - (ax - x) * (bz - z)
      const w = (ax - x) * (by - y) - (ay - y) * (bx - x)
      const length = Math.hypot(u, v, w) || 1
      const nx = u / length, ny = v / length, nz = w / length
      if (nz < -.14 && random() < .88) continue
      const key = Math.max(0, nx * direction * .53 + ny * .82 + nz * .26)
      const rim = (1 - Math.abs(nz)) ** 2 * .48
      const opacity = Math.min(1, Math.max(0, (y + 1.21 + Math.abs(x) * -.06) / .47))
      const tone = (.095 + key ** 1.3 * .96 + rim) * (nz < -.14 ? .17 : 1) * opacity
      // Keep some points separate from the surface, especially near the base.
      const loose = random() < .073 ? random() ** 2 * .25 : 0
      const jitter = dt * .76 + loose
      positions.push(x + (random() - .5) * jitter, y + (random() - .5) * jitter, z + (random() - .5) * jitter)
      const size = (.005 + random() ** 2 * .008) * (compact ? 1.45 : 1)
      attributes.push(tone * (.52 + random() * .77), size, random() * Math.PI * 2)
    }
  }
  return { positions: new Float32Array(positions), attributes: new Float32Array(attributes) }
}
