import { Box3, Matrix3, Vector3, type Mesh } from 'three'

export interface Surface {
  position: Float32Array
  normal: Float32Array
  color: Float32Array
  density: Float32Array
  index: Uint32Array
}

const surfaceCache = new Map<string, Promise<Surface>>()

/** Share decoded GLB geometry across the opening morph, chooser and profiles so each model downloads once. */
export function getCachedSurface(path: string, signal?: AbortSignal): Promise<Surface> {
  let pending = surfaceCache.get(path)
  if (!pending) {
    // Pass an internal controller so one caller's abort doesn't cancel a shared preload.
    pending = loadSurface(path, new AbortController().signal).catch(err => {
      surfaceCache.delete(path)
      throw err
    })
    surfaceCache.set(path, pending)
  }
  if (!signal) return pending
  if (signal.aborted) return Promise.reject(signal.reason ?? new DOMException('Aborted', 'AbortError'))
  return new Promise<Surface>((resolve, reject) => {
    const onAbort = () => reject(signal.reason ?? new DOMException('Aborted', 'AbortError'))
    signal.addEventListener('abort', onAbort, { once: true })
    pending!.then(
      value => { signal.removeEventListener('abort', onAbort); resolve(value) },
      err => { signal.removeEventListener('abort', onAbort); reject(err) },
    )
  })
}

/** Expand quantized, indexed GLB parts into one shared Y-up surface. Applying
 * each node's transform in floating point also undoes meshopt's local scale. */
export async function loadSurface(path: string, signal: AbortSignal): Promise<Surface> {
  const response = await fetch(path, { signal })
  if (!response.ok) throw new Error('Sculpture unavailable')
  const [buffer, { GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    response.arrayBuffer(),
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
  ])
  signal.throwIfAborted()
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene } = await loader.parseAsync(buffer, '')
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
    // Map both metre-scale and unit-scale sculptures to a two-unit height.
    const bounds = new Box3().setFromObject(scene, true)
    const scale = 2 / (bounds.max.y - bounds.min.y)
    if (!Number.isFinite(scale)) throw new Error('Invalid sculpture height')
    const centerY = (bounds.max.y + bounds.min.y) / 2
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
        v.fromBufferAttribute(a.position, i).applyMatrix4(matrixWorld)
        v.y -= centerY
        v.multiplyScalar(scale).toArray(position, start)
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
