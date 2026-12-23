import { Color, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { geometryOf, type Surface } from './surface'

export interface Cloud {
  positions: Float32Array
  normals: Float32Array
  // Stone value and independent phase, two floats per particle.
  shades: Float32Array
}

export interface SampleJob {
  surface: Surface
  count: number
}

export function sculpt({ surface, count }: SampleJob, progress: (fraction: number) => void): Cloud {
  const mesh = new Mesh(geometryOf(surface), new MeshBasicMaterial())
  try {
    const sampler = new MeshSurfaceSampler(mesh).setWeightAttribute('density').build()
    const positions = new Float32Array(count * 3)
    const normals = new Float32Array(count * 3)
    const shades = new Float32Array(count * 2)
    const p = new Vector3(), n = new Vector3(), stone = new Color()
    // Check neighbouring cells in projection, retaining depth in the distance
    // test so thin frames can sit above the face. The grid spans the 2-unit GLB.
    const cell = .0044 * Math.sqrt(66000 / count)
    const stride = Math.ceil(2 / cell) + 4
    const grid = new Int32Array(stride * stride).fill(-1)
    const next = new Int32Array(count)
    const offsets = [-stride - 1, -stride, -stride + 1, -1, 0, 1, stride - 1, stride, stride + 1]
    function crowded(key: number) {
      const radius = cell * (p.y > -.055 && p.y < .68 && p.z > .18 ? .46 : 1)
      for (const offset of offsets) {
        for (let j = grid[key + offset]; j >= 0; j = next[j]) {
          const dx = p.x - positions[j * 3], dy = p.y - positions[j * 3 + 1]
          const dz = p.z - positions[j * 3 + 2]
          if (dx * dx + dy * dy + .36 * dz * dz < radius * radius) return true
        }
      }
      return false
    }
    let used = 0
    for (let trial = 0; used < count; trial++) {
      sampler.sample(p, n, stone)
      const key = Math.floor((p.x + 1) / cell) + 2 + (Math.floor((p.y + 1) / cell) + 2) * stride
      if (trial < count * 5 && crowded(key)) continue
      next[used] = grid[key]
      grid[key] = used
      p.toArray(positions, used * 3)
      n.toArray(normals, used * 3)
      shades[used * 2] = stone.r
      shades[used * 2 + 1] = Math.random()
      if (++used % 2048 === 0) progress(used / count)
    }
    return { positions, normals, shades }
  } finally {
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
}
