// Offline only. Use the top exposure of a studio sheet with a neutral backdrop.
// npm run portrait -- asrith [private-path-to-sheet]
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import sharp from 'sharp'

const person = process.argv[2]
if (!/^[a-z][a-z0-9-]*$/.test(person ?? '')) throw new Error('Supply a developer ID')
const source = process.argv[3] ?? `assets/photographs/${person}-sheet.png`
const desktop = 15900, mobile = 7200
const clamp = x => Math.min(1, Math.max(0, x))
function smooth(a, b, value) {
  const t = clamp((value - a) / (b - a))
  return t * t * (3 - 2 * t)
}
let seed = 6397421
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

// Only a run of light, nearly full-width rows below the shoulders can be a divider.
function topExposure(rgb, w, h) {
  let run = 0
  for (let y = Math.floor(h * .55); y < h * .94; y++) {
    let bright = 0
    for (let x = 0, i = y * w * 3; x < w; x++, i += 3) {
      if (Math.min(rgb[i], rgb[i + 1], rgb[i + 2]) > 222) bright++
    }
    run = bright >= .985 * w ? run + 1 : 0
    if (run >= 2) return y - run // Exclude the blended edge just above the divider.
  }
  throw new Error('Cannot identify the photo divider. Supply the full multi-view sheet.')
}

const { data: rgb, info } = await sharp(source).autoOrient().removeAlpha().toColourspace('srgb')
  .raw().toBuffer({ resolveWithObject: true })
const w = info.width, h = topExposure(rgb, w, info.height), length = w * h
if (w < 500 || h < 500 || w > 65535 || h > 65535) throw new Error('Unexpected portrait resolution')
const unit = h / 1125

// Flood inward from the outer border. Neutral highlights enclosed by hair or
// skin (particularly clear glasses) are part of the subject.
function foreground() {
  const backdrop = [0, 0, 0]
  let n = 0
  for (let y = 0; y < h * .3; y += 5) {
    for (let x = 0; x < w * .08; x += 5) {
      for (const pos of [y * w + x, y * w + w - 1 - x]) {
        for (let c = 0; c < 3; c++) backdrop[c] += rgb[3 * pos + c]
        n++
      }
    }
  }
  const [r, g, b] = backdrop.map(x => x / n)
  const matte = new Uint8Array(length).fill(255)
  const stack = new Int32Array(length)
  let size = 0
  function visit(i) {
    if (matte[i] !== 255) return
    const j = 3 * i
    const dist = Math.sqrt((rgb[j] - r) ** 2 + (rgb[j + 1] - g) ** 2 + (rgb[j + 2] - b) ** 2)
    if (dist >= 105) return
    matte[i] = Math.min(254, Math.round(255 * smooth(30, 96, dist)))
    stack[size++] = i
  }
  for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1) }
  for (let x = 0; x < w; x++) visit(x)
  while (size) {
    const i = stack[--size]
    if (i % w) visit(i - 1)
    if (i % w !== w - 1) visit(i + 1)
    if (i >= w) visit(i - w)
    if (i + w < length) visit(i + w)
  }
  return matte
}
const mask = foreground()
const luminance = new Uint8Array(length)
const reflections = new Uint8Array(length)
for (let i = 0; i < length; i++) {
  const k = i * 3
  const y = .34 * rgb[k] + .55 * rgb[k + 1] + .11 * rgb[k + 2]
  luminance[i] = Math.round(y * mask[i] / 255)
  // Reflections on a clear rim are nearly neutral, unlike the skin behind it.
  // Keep the narrow highlights even when the dot pitch exceeds the rim width.
  if (i / length > .22 && i / length < .51 && mask[i] === 255) {
    reflections[i] = Math.round(255 * smooth(148, 195, rgb[k + 2]) * smooth(70, 24, rgb[k] - rgb[k + 2]))
  }
}
function blur(plane, radius) {
  return sharp(plane, { raw: { width: w, height: h, channels: 1 } })
    .greyscale().blur(radius * unit).raw().toBuffer()
}
const [fine, middle, broad, silhouette, gleam, scatter] = await Promise.all([
  blur(luminance, 1.28), blur(luminance, 6), blur(luminance, 26), blur(mask, 18),
  blur(reflections, 1.25), blur(reflections, 10.25),
])

// One jittered candidate per small cell. Scale the spacing by local contrast.
// All feature and depth cues come from the top photograph, in its own coordinates.
const candidates = []
let area = 0
const step = Math.max(1, Math.round(1.8 * unit))
function sample(px, py) {
  const v = py / h
  const i = Math.floor(py) * w + Math.floor(px)
  if (mask[i] < 120) return
  const inset = silhouette[i] / 255
  const side = Math.abs(px / w - .5)
  const fade = (1 - smooth(.739, .965, v + .071 * smooth(.14, .52, side))) * (1 - smooth(.405, .5, side) * smooth(.65, .85, v))
  if (fade < .035) return
  const base = fine[i], edge = base - middle[i], contrast = middle[i] - broad[i]
  const crest = Math.max(0, luminance[i] - base)
  const exposed = base + .65 * edge + .365 * contrast + .55 * crest
  const dark = 1 - smooth(53, 99, middle[i])
  const ridge = (1 - inset) * (.63 - .47 * smooth(.30, .49, v) + .38 * smooth(.66, .8, v))
  const highlight = smooth(177, 222, luminance[i]) * smooth(7, 52, luminance[i] - middle[i])
  const specular = clamp(Math.max(reflections[i], gleam[i] * 1.6) / 203)
  // Retain smaller neutral highlights in the whites of the eyes.
  const neutral = smooth(59, 25, rgb[i * 3] - rgb[i * 3 + 2]) * smooth(69, 139, rgb[i * 3 + 2]) * inset
  const penumbra = smooth(.75, 34, scatter[i]) * (1 - neutral)
  const bright = smooth(25, 206, exposed)
  const shadows = .033 + .71 * smooth(13, 101, base + 1.18 * edge + .79 * contrast + crest)
  const tone = clamp((.042 + .93 * bright) * (1 - dark) + dark * shadows + ridge + highlight * .14)
  const light = Math.max(specular, .978 * neutral, tone * (1 - .69 * penumbra))
  const energy = light * fade * (mask[i] / 255) * (1 - .29 * smooth(.60, .82, v))
  const detail = smooth(3, 42, Math.abs(edge) + Math.abs(contrast) * .48 + crest)
  const density = .48 + .61 * Math.sqrt(light) + .23 * detail + .1 * highlight + .086 * specular + .225 * neutral
  const weight = density * (.36 + .64 * Math.sqrt(fade))
  const depth = clamp(.58 * inset + .42 * (broad[i] / 210))
  const priority = .18 * highlight + .18 * detail + .36 * neutral + 1.1 * specular
  const fixed = clamp(1.4 * detail + highlight + specular + neutral + 3 * (1 - inset))
  return { x: px, y: py, weight, energy, depth, priority, fixed }
}
for (let y = 0; y < h; y += step) {
  for (let x = 0; x < w; x += step) {
    const px = x + random() * step, py = y + random() * step
    if (px >= w || py >= h) continue
    const point = sample(px, py)
    if (!point) continue
    point.priority += random()
    candidates.push(point)
    area += point.weight ** 2 * step * step
  }
}

// Progressive variable-radius Poisson sampling. A phone takes a well-spaced
// prefix of the desktop points. Neither viewport samples again at runtime.
function place() {
  candidates.sort((a, b) => b.priority - a.priority)
  const targetPitch = Math.sqrt(area / desktop)
  const cell = targetPitch * 1.24
  const columns = Math.ceil(w / cell), rows = Math.ceil(h / cell)
  const grid = Array.from({ length: columns * rows }, () => [])
  const points = []
  let remaining = candidates
  for (let pitch = Math.sqrt(area / mobile) * 1.16; pitch > targetPitch * .36; pitch *= .935) {
    const pending = []
    for (const p of remaining) {
      const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell)
      const r = pitch / p.weight, range = Math.ceil(r / cell)
      let clear = true
      for (let y = Math.max(cy - range, 0); clear && y <= Math.min(rows - 1, cy + range); y++) {
        for (let x = Math.max(cx - range, 0); clear && x <= Math.min(columns - 1, cx + range); x++) {
          for (const q of grid[y * columns + x]) {
            if ((p.x - q.x) ** 2 + (p.y - q.y) ** 2 < r * r) { clear = false; break }
          }
        }
      }
      if (!clear) { pending.push(p); continue }
      points.push(p)
      grid[cy * columns + cx].push(p)
      if (points.length === desktop) return points
    }
    remaining = pending
  }
  throw new Error('Too few usable foreground samples')
}

const points = place()

// Use the coverage of each point's Voronoi cell to even out dot sizes
// in the cheeks and neck. Limit coverage near the cutout and fine edges.
function coverage(count, relax = 0) {
  const pitch = Math.sqrt(area / count)
  const nearest = new Int32Array(length).fill(-1)
  const distance = new Float32Array(length).fill(Infinity)
  const counts = new Uint32Array(count)
  for (let i = 0; i < count; i++) {
    const p = points[i], r = 1.15 * pitch / p.weight
    const right = Math.min(w, p.x + r), bottom = Math.min(h, p.y + r)
    for (let y = Math.max(0, Math.floor(p.y - r)); y < bottom; y++) {
      for (let x = Math.max(0, Math.floor(p.x - r)); x < right; x++) {
        const k = y * w + x, d = (x + .5 - p.x) ** 2 + (y + .5 - p.y) ** 2
        if (d < distance[k]) {
          distance[k] = d
          nearest[k] = i
        }
      }
    }
  }
  // Move samples in even tones towards the centre of their own cell.
  // Pin high-contrast detail and read colour again at the new location.
  const cx = new Float64Array(count), cy = new Float64Array(count)
  for (let k = 0; k < length; k++) {
    const i = nearest[k]
    if (i < 0) continue
    counts[i]++
    cx[i] += k % w + .5
    cy[i] += Math.floor(k / w) + .5
  }
  if (relax) {
    for (let i = 0; i < count; i++) {
      const p = points[i], amount = (1 - p.fixed) * relax
      if (!amount || !counts[i]) continue
      const q = sample(p.x + amount * (cx[i] / counts[i] - p.x), p.y + amount * (cy[i] / counts[i] - p.y))
      if (q) points[i] = q
    }
    return
  }
  const out = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    const p = points[i], nominal = pitch / p.weight
    const spacing = Math.min(1.24 * nominal, Math.sqrt(counts[i]))
    const diameter = (.14 * nominal + .86 * spacing) * (.432 + .418 * Math.sqrt(p.energy) + .168 * smooth(.961, 1, p.energy))
    out[i] = Math.round(255 * clamp(diameter / h * 50))
  }
  return out
}

// Relax both densities together so smaller screens use the same coordinates.
for (let i = 0; i < 3; i++) {
  coverage(mobile, .45)
  coverage(desktop, .9)
}
const large = coverage(desktop), small = coverage(mobile)

// DAP1 header, then 8 bytes per point. Positions are fixed-point fractions of
// the crop, followed by exposure, relief and the two relative dot diameters.
const output = Buffer.alloc(12 + 8 * desktop)
output.write('DAP1')
for (const [i, field] of [w, h, desktop, mobile].entries()) output.writeUInt16LE(field, 4 + i * 2)
for (const [i, p] of points.entries()) {
  const j = 12 + 8 * i
  output.writeUInt16LE(Math.round(65535 * p.x / w), j)
  output.writeUInt16LE(Math.round(65535 * p.y / h), j + 2)
  output[j + 4] = Math.round(255 * p.energy)
  output[j + 5] = Math.round(255 * p.depth)
  output[j + 6] = large[i]
  output[j + 7] = small[i] ?? 0
}
const folder = resolve('public/portraits')
await mkdir(folder, { recursive: true })
await writeFile(resolve(folder, person + '.points'), output)
console.log(`${person} · top crop ${w} × ${h} · ${desktop} desktop · ${mobile} mobile · ${output.length} bytes`)
