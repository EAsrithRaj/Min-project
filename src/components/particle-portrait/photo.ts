import { portraitCenter, portraitHeight } from './particles'

export interface PhotoCloud {
  positions: Float32Array
  shades: Float32Array
  diameters: Float32Array
  mobileCount: number
}

// Both views bind this single array. A phone draws only its evenly spaced prefix.
export function decodePhoto(buffer: ArrayBuffer): PhotoCloud {
  const data = new DataView(buffer)
  if (buffer.byteLength < 12 || data.getUint32(0) !== 0x44415031) throw new Error('Expected DAP1 portrait')
  const width = data.getUint16(4, true), height = data.getUint16(6, true)
  const count = data.getUint16(8, true), mobileCount = data.getUint16(10, true)
  if (!width || !height || !mobileCount || mobileCount > count || buffer.byteLength !== 12 + count * 8) {
    throw new Error('Invalid portrait dimensions or point count')
  }

  const positions = new Float32Array(count * 3)
  const shades = new Float32Array(count * 2)
  const diameters = new Float32Array(count * 2)
  const span = portraitHeight * .968
  for (let i = 0, j = 12; i < count; i++, j += 8) {
    const x = data.getUint16(j, true), y = data.getUint16(j + 2, true)
    positions[3 * i] = (x / 65535 - .5) * span * width / height
    positions[3 * i + 1] = (.5 - y / 65535) * span + portraitCenter
    positions[3 * i + 2] = data.getUint8(j + 5) / 255
    shades[2 * i] = data.getUint8(j + 4) / 255
    // Deterministic phase scatters the ring release across the entire image.
    shades[2 * i + 1] = (Math.imul((x << 16) | y, 0x9e3779b1) >>> 0) / 4294967296
    diameters[2 * i] = data.getUint8(j + 6) * span / (255 * 50)
    diameters[2 * i + 1] = data.getUint8(j + 7) * span / (255 * 50)
  }
  return { positions, shades, diameters, mobileCount }
}

export async function loadPhoto(path: string, signal: AbortSignal) {
  const response = await fetch(path, { signal })
  if (!response.ok) throw new Error('Photo portrait unavailable')
  const buffer = await response.arrayBuffer()
  signal.throwIfAborted()
  return decodePhoto(buffer)
}
