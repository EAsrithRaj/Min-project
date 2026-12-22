import type { PortraitSource } from '../../data/profile'
import { randomFrom, sculpt, type Cloud } from './cloud'

// Optional, local cutout with alpha. Luminance gives a shallow relief, not
// an estimate of a real person's 3D anatomy.
async function sampleCutout(src: string, compact: boolean): Promise<Cloud> {
  const url = new URL(src, location.href)
  if (url.origin !== location.origin) throw new Error('Local portrait required')
  const image = new Image()
  image.src = url.href
  await image.decode()
  const canvas = document.createElement('canvas')
  const size = compact ? 224 : 384
  const scale = size / Math.max(image.width, image.height)
  const width = canvas.width = Math.round(image.width * scale)
  const height = canvas.height = Math.round(image.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0, width, height)
  const { data } = ctx.getImageData(0, 0, width, height)
  const positions: number[] = [], attributes: number[] = []
  const random = randomFrom(379)
  const unit = 2.22 / size
  let background = 0
  for (let pixel = 0; pixel < width * height; pixel++) {
    const i = pixel * 4
    if (data[i + 3] < 32) {
      background++
      continue
    }
    if (random() > .55) continue
    const light = (.2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2]) / 255
    const x = (pixel % width + random() - width / 2) * unit
    const y = (height / 2 - Math.floor(pixel / width) - random()) * unit
    positions.push(x, y, light * .23 + random() * .035)
    attributes.push((.08 + light) * data[i + 3] / 255, unit * (.85 + random()), random() * Math.PI * 2)
  }
  if (positions.length < 3000 || background < width * height * .01) throw new Error('Prepare a cutout with alpha')
  return { positions: new Float32Array(positions), attributes: new Float32Array(attributes) }
}

export async function createCloud(source: PortraitSource, compact: boolean) {
  if (source.kind === 'sculpture') return sculpt(source.study, compact)
  try {
    return await sampleCutout(source.src, compact)
  } catch {
    return sculpt(source.fallback, compact)
  }
}
