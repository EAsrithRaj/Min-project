import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { createServer } from 'vite'
import { profiles } from '../src/data'
import { decodePhoto } from '../src/components/particle-portrait/photo'
import { createFlow } from '../src/components/particle-portrait/flow'

test('the optional photo decoder accepts both densities of the legacy front crop', () => {
  const bytes = readFileSync('public/portraits/asrith.points')
  const buffer = new Uint8Array(bytes).buffer
  expect([bytes.readUInt16LE(4), bytes.readUInt16LE(6)]).toEqual([1086, 1125])
  const { positions, diameters, shades, mobileCount } = decodePhoto(buffer)
  expect(positions.length / 3).toBe(15900)
  expect(mobileCount).toBe(7200)
  expect(positions.every(Number.isFinite)).toBe(true)
  expect(shades.every(v => v >= 0 && v <= 1)).toBe(true)
  expect(diameters.every((d, i) => i % 2 && i >= mobileCount * 2 ? d === 0 : d > 0)).toBe(true)
  expect(() => decodePhoto(buffer.slice(0, -1))).toThrow(/count/)
  expect(() => decodePhoto(new ArrayBuffer(12))).toThrow(/DAP1/)
})

test('a fast swipe stirs a continuous local wake, curls on opposite sides and settles', () => {
  const flow = createFlow()
  const { data, width, height } = flow.texture.image
  if (!data) throw new Error('Missing flow texture')
  const sample = (x: number, y: number) => {
    const i = 4 * (Math.floor(height * (.5 + y)) * width + Math.floor(width / 2 + height * x))
    return { dx: data[i] - 128, energy: data[i + 2], speed: data[i + 3] }
  }
  const step = () => flow.step(1 / 60)
  flow.move(0, 0)
  step()
  const hover = sample(0, 0)
  expect(hover.energy).toBeGreaterThan(0)
  flow.reset()
  flow.move(-.25, 0)
  step()
  flow.move(.25, 0)
  step()
  for (const x of [-.2, 0, .2]) {
    expect(sample(x, 0).energy).toBeGreaterThan(hover.energy)
    expect(sample(x, 0).speed).toBeGreaterThan(hover.speed)
  }
  expect(sample(0, .06).dx).toBeLessThan(0)
  expect(sample(0, -.06).dx).toBeGreaterThan(0)
  expect(sample(0, .32).energy).toBe(0)
  flow.release()
  const peak = sample(0, 0).energy
  step()
  expect(sample(0, 0).energy).toBeLessThan(peak)
  expect(sample(0, 0).energy).toBeGreaterThan(0)
  for (let i = 0; i < 120 && flow.moving; i++) step()
  expect(flow.moving).toBe(false)
  expect(sample(0, 0)).toEqual({ dx: 0, energy: 0, speed: 0 })
  flow.dispose()
})

test('private photos stay inaccessible and both local busts yield detailed 3D prints', async ({ page, request }) => {
  const dev = await createServer({
    server: { host: '127.0.0.1', port: 4179, hmr: false },
    cacheDir: '.cache/portrait-test', logLevel: 'silent',
  })
  try {
    await dev.listen()
    const url = dev.resolvedUrls!.local[0]
    for (const folder of ['photographs', 'project-imagery']) {
      expect((await request.get(url + 'assets/' + folder + '/README.md')).status()).toBe(403)
    }
    await page.goto(url)
    const results = await page.evaluate(async paths => {
      const root = '/src/components/particle-portrait/'
      const { loadSurface }: typeof import('../src/components/particle-portrait/surface') = await import(root + 'surface.ts')
      const { sculpt }: typeof import('../src/components/particle-portrait/cloud') = await import(root + 'cloud.ts')
      const results = []
      for (const path of paths) {
        const surface = await loadSurface(path, new AbortController().signal)
        const { position, normal, density, index } = surface
        const cloud = sculpt({ surface, count: 26000, angle: .2, profile: true }, () => {})
        const depth = cloud.positions.filter((_, i) => i % 3 === 2)
        results.push({
          vertices: position.length / 3,
          triangles: index.length / 3,
          valid: index.every(i => i < density.length) && position.length === normal.length &&
            [position, normal, density, cloud.normals, cloud.shades, cloud.positions].every(a => a.every(Number.isFinite)),
          masked: density.includes(0) && density.some(d => d > .1),
          points: depth.length,
          depth: Math.max(...depth) - Math.min(...depth),
        })
      }
      return results
    }, profiles.map(profile => profile.portrait).filter(path => path.endsWith('.glb')))
    expect(results).toHaveLength(2)
    for (const model of results) {
      expect(model.vertices).toBeGreaterThan(0)
      expect(model.triangles).toBeGreaterThan(100000)
      expect(model.valid && model.masked).toBe(true)
      expect(model.depth).toBeGreaterThan(.3)
      expect(model.points).toBeGreaterThan(20000)
      expect(model.points).toBeLessThan(45000)
    }
  } finally {
    await dev.close()
  }
})

for (const id of ['asrith', 'sushanth']) {
  test(id + ' assembles once and keeps its own sculpture through resizing and reverse travel', async ({ page }) => {
    const models: string[] = []
    page.on('request', req => {
      const path = new URL(req.url()).pathname
      if (/\.(glb|points)$/.test(path)) models.push(path)
    })
    const source = '/models/' + id + '-bust.glb'
    const other = id === 'asrith' ? 'sushanth' : 'asrith'
    await page.goto('/?profile=' + id)
    const portraits = page.locator('.portraits')
    await expect(portraits).toHaveAttribute('data-render', 'assembling')
    await expect(page.locator('.sculptures')).toHaveAttribute('data-ready', 'true')
    await expect(portraits).toHaveAttribute('data-render', 'settled')
    expect(models).toEqual([source])
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(portraits).toHaveAttribute('data-render', 'settled')
    await expect(page.locator('.sculptures')).toHaveAttribute('data-ready', 'true')
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(portraits).toHaveAttribute('data-render', 'settled')
    await page.locator('.approach').evaluate(node => scrollTo(0, (node as HTMLElement).offsetHeight))
    await expect(portraits).toHaveAttribute('data-render', 'gallery')
    await page.evaluate(() => scrollTo(0, document.querySelector<HTMLElement>('.approach')!.offsetHeight
      + document.querySelector<HTMLElement>('.passage')!.offsetHeight))
    await expect(portraits).toHaveAttribute('data-render', 'settled')
    expect(models).toEqual([source])
    await page.keyboard.press('Escape')
    await expect(portraits).toHaveAttribute('data-render', 'gallery')
    await expect(portraits).not.toHaveAttribute('data-points')
    await expect(page.locator('.sculptures')).toHaveAttribute('data-ready', 'true')
    await expect.poll(() => models).toEqual([source, '/models/' + other + '-bust.glb'])
  })
}

test('gallery chooser sculptures stay completely static under pointer movement', async ({ page }) => {
  await page.goto('/')
  await page.locator('.approach').evaluate(node => scrollTo(0, (node as HTMLElement).offsetHeight))
  const gpu = page.locator('.sculptures')
  await expect(gpu).toHaveAttribute('data-ready', 'true')
  await expect(page.locator('.portraits')).toHaveAttribute('data-render', 'gallery')
  const first = page.locator('[data-person="sushanth"]')
  const box = (await first.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.35)
  await expect(page.locator('.developers')).toHaveAttribute('data-highlight', 'sushanth')
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter(a => a.effect?.getTiming().iterations !== Infinity)
    .map(a => a.finished.catch(() => {}))))
  const before = await gpu.screenshot()
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.25, { steps: 10 })
  await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.45, { steps: 10 })
  await page.waitForTimeout(250)
  await expect(page.locator('.developers')).toHaveAttribute('data-highlight', 'sushanth')
  expect((await gpu.screenshot()).equals(before)).toBe(true)
})

test('a missing GLB leaves the other sculpture and both navigation paths available', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/models/asrith-bust.glb', route => route.fulfill({ status: 404, body: '' }))
  await page.goto('/')
  await page.locator('.advance').click()
  await expect(page.locator('.bust-error[data-person-id=asrith]')).toBeVisible()
  await expect(page.locator('.sculptures[data-ready=true]')).toBeVisible()
  for (const id of ['asrith', 'sushanth']) {
    await page.locator('[data-person=' + id + ']').click()
    await page.locator('.advance').click()
    await expect(page.locator('.portraits')).toHaveAttribute('data-render', id === 'asrith' ? 'unavailable' : 'settled')
    await expect(page.locator('#chosen-name')).toHaveText(new RegExp(id, 'i'))
    await page.keyboard.press('Escape')
  }
})
