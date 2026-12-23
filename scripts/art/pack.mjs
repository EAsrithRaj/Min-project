// The website ships small WebPs. Blender's intermediate RGBA renders stay local.
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const target = 'src/assets/portfolio'
await mkdir(target, { recursive: true })
const selected = process.argv.slice(2)
for (const name of selected.length ? selected : ['orbit', 'column', 'shell', 'flag', 'controller']) {
  const file = `${target}/${name}.webp`
  const input = sharp(`.cache/profiles/renders/${name}.png`)
  const { width, height, hasAlpha } = await input.metadata()
  if (!hasAlpha || width < 800 || height < 800) throw Error('Use the full, transparent render for ' + name)
  const { size } = await input.webp({ quality: 92, alphaQuality: 97, effort: 6 }).toFile(file)
  console.log(file, width, height, size)
}
