import sharp from 'sharp'
import { mkdir, readFile } from 'node:fs/promises'

const source = 'assets/artwork/original/creation-of-adam.jpg'
const working = 'assets/artwork/processed'
const target = 'src/assets/hands'
await mkdir(target, { recursive: true })

// Coordinates in each mask are in this single, unscaled detail of the fresco.
const detail = await sharp(source)
  .extract({ left: 900, top: 1180, width: 1100, height: 340 })
  .png()
  .toBuffer()

for (const [name, left, width] of [['adam', 0, 550], ['god', 546, 554]]) {
  const mask = await readFile(`${working}/${name}.svg`)
  const { data, info } = await sharp(detail)
    .extract({ left, top: 0, width, height: 340 })
    .resize(width * 3, 340 * 3)
    .sharpen({ sigma: 1.9, m1: .14, m2: .26 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  // A warm, near-monochrome print. Keep cracked plaster and brushwork visible.
  const soft = await sharp(data, { raw: info }).blur(12).raw().toBuffer()
  let seed = 1751
  function noise() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296 - .5
  }
  for (let i = 0; i < data.length; i += 3) {
    const light = data[i] * .24 + data[i+1] * .50 + data[i+2] * .26
    const local = soft[i] * .24 + soft[i+1] * .50 + soft[i+2] * .26
    const tone = Math.max(0, Math.min(1, (light - 42 + (light - local) * .28) / 212))
    const grain = (noise() + noise()) * 31
    const value = Math.pow(tone, 1.8)
    const shade = [8 + value * 241, 7 + value ** 1.07 * 222, 7 + value ** 1.15 * 199]
    for (let c = 0; c < 3; c++) {
      data[i + c] = Math.max(0, Math.min(255, Math.round(shade[c] + grain)))
    }
  }

  const file = `${target}/${name}.webp`
  await sharp(data, { raw: info })
    .composite([{ input: mask, blend: 'dest-in' }])
    .webp({ quality: 88, alphaQuality: 95, effort: 5 })
    .toFile(file)
  const { channels } = await sharp(file).stats()
  if (channels[3]?.min !== 0 || channels[3].max !== 255) throw Error(`Missing mask in ${file}`)
  console.log(`${file} — ${info.width} × ${info.height}, alpha verified`)
}
