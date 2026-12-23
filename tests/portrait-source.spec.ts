import { test, expect } from '@playwright/test'
import { createServer } from 'vite'
import { profiles } from '../src/data'

test('both local GLBs decode to distinct weighted 3D surfaces and usable portrait samples', async ({ page, request }) => {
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
        const cloud = sculpt({ surface, count: 26000 }, () => {})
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
    }, profiles.map(profile => profile.portrait))
    expect(results[0].vertices).not.toBe(results[1].vertices)
    for (const model of results) {
      expect(model.triangles).toBeGreaterThan(100000)
      expect(model.valid && model.masked).toBe(true)
      expect(model.depth).toBeGreaterThan(.3)
      expect(model.points).toBe(26000)
    }
  } finally {
    await dev.close()
  }
})

test('a profile loads one GLB, assembles once, and releases its points on return', async ({ page }) => {
  const models: string[] = []
  page.on('request', req => {
    if (req.url().endsWith('.glb')) models.push(new URL(req.url()).pathname)
  })
  await page.goto('/?profile=asrith')
  const portraits = page.locator('.portraits')
  await expect(page.locator('.assembly-ring')).toBeVisible()
  await expect(portraits).toHaveAttribute('data-render', 'assembling')
  await expect(portraits).toHaveAttribute('data-points', '66000')
  await expect(portraits).toHaveAttribute('data-render', 'sweep')
  await expect(portraits).toHaveAttribute('data-render', 'settled')
  expect(models).toEqual(['/models/asrith-bust.glb'])
  await page.keyboard.press('Escape')
  await expect(portraits).toHaveAttribute('data-render', 'marble')
  await expect(portraits).not.toHaveAttribute('data-points')
  await expect.poll(() => models).toEqual(['/models/asrith-bust.glb', '/models/sushanth-bust.glb'])
})

test('one missing bust leaves the other sculpture and both navigation paths available', async ({ page }) => {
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
