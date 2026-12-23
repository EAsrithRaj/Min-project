import { BufferAttribute, BufferGeometry, Matrix3, Vector3, type Mesh } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

export interface Surface {
  position: Float32Array
  normal: Float32Array
  color: Float32Array
  density: Float32Array
  index: Uint32Array
}

export function geometryOf(surface: Surface) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(surface.position, 3))
  geometry.setAttribute('normal', new BufferAttribute(surface.normal, 3))
  geometry.setAttribute('color', new BufferAttribute(surface.color, 3))
  geometry.setAttribute('density', new BufferAttribute(surface.density, 1))
  geometry.setIndex(new BufferAttribute(surface.index, 1))
  return geometry
}

/** Expand quantized, indexed GLB parts into one shared Y-up surface. Applying
 * each node's transform in floating point also undoes meshopt's local scale. */
export async function loadSurface(path: string, signal: AbortSignal): Promise<Surface> {
  const response = await fetch(path, { signal })
  if (!response.ok) throw new Error('Sculpture unavailable')
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(await response.arrayBuffer(), '')
  scene.updateMatrixWorld(true)
  const parts: Mesh[] = []
  let vertices = 0, indices = 0
  scene.traverse(node => {
    const part = node as Mesh
    if (!part.isMesh) return
    const { attributes, index } = part.geometry
    vertices += attributes.position.count
    indices += index?.count ?? attributes.position.count
    parts.push(part)
  })
  try {
    signal.throwIfAborted()
    if (!indices) throw new Error('Empty sculpture')
    const position = new Float32Array(vertices * 3)
    const normal = new Float32Array(vertices * 3)
    const color = new Float32Array(vertices * 3)
    const density = new Float32Array(vertices)
    const index = new Uint32Array(indices)
    const v = new Vector3()
    let offset = 0, cursor = 0
    for (const { geometry, matrixWorld } of parts) {
      if (!geometry.attributes.normal) geometry.computeVertexNormals()
      const a = geometry.attributes
      const transform = new Matrix3().getNormalMatrix(matrixWorld)
      const count = a.position.count
      for (let i = 0; i < count; i++) {
        const start = (offset + i) * 3
        v.fromBufferAttribute(a.position, i).applyMatrix4(matrixWorld).toArray(position, start)
        v.fromBufferAttribute(a.normal, i).applyNormalMatrix(transform).toArray(normal, start)
        if (a.color) v.fromBufferAttribute(a.color, i).toArray(color, start)
        else color.fill(1, start, start + 3)
        // Baked exposure to the portrait's viewing cone excludes the plinth,
        // reverse and hidden surfaces. Plain replacement GLBs can omit it.
        density[offset + i] = a._density?.getX(i) ?? Math.max(0, normal[start + 2])
      }
      const elements = geometry.index?.count ?? count
      for (let i = 0; i < elements; i++) index[cursor++] = offset + (geometry.index?.getX(i) ?? i)
      offset += count
    }
    return { position, normal, color, index, density }
  } finally {
    for (const { geometry, material } of parts) {
      geometry.dispose()
      for (const part of Array.isArray(material) ? material : [material]) part.dispose()
    }
  }
}
