import { test, expect } from '@playwright/test'
import { createServer } from 'vite'
import { resting } from '../src/assets/portraits/temporary/studies'

// Exercise the input adapter directly without shipping a test route or a photo.
test('local cutouts become particles and unusable input returns to the anonymous study', async ({ page, request }) => {
  const dev = await createServer({
    server: { host: '127.0.0.1', port: 4179, hmr: false },
    cacheDir: '.cache/portrait-test', logLevel: 'silent',
  })
  try {
    await dev.listen()
    const url = dev.resolvedUrls!.local[0]
    expect((await request.get(url + 'assets/photographs/README.md')).status()).toBe(403)
    expect((await request.get(url + 'assets/project-imagery/README.md')).status()).toBe(403)
    await page.goto(url)
    const results = await page.evaluate(async study => {
      const modulePath = '/src/components/particle-portrait/photograph.ts'
      const { createCloud }: typeof import('../src/components/particle-portrait/photograph') = await import(modulePath)
      const invalid = URL.createObjectURL(new Blob(['invalid'], { type: 'image/png' }))
      const samples = []
      for (const compact of [true, false]) {
        const load = (src: string) => createCloud({ kind: 'photograph', src, fallback: study }, compact)
        const reference = await createCloud({ kind: 'sculpture', study }, compact)
        // A hand crop is a non-personal, alpha-masked fixture.
        const sample = await load('/src/assets/hands/adam.webp')
        const fallback = await Promise.all([load('/src/assets/surface/grain.webp'), load(invalid)])
        const depth = sample.positions.filter((_, index) => index % 3 === 2)
        samples.push({
          points: depth.length,
          studyPoints: reference.positions.length / 3,
          finite: sample.positions.every(Number.isFinite) && sample.attributes.every(Number.isFinite),
          relief: Math.max(...depth) - Math.min(...depth),
          recovered: fallback.every(cloud => cloud.positions.length === reference.positions.length &&
            cloud.positions.every((value, index) => value === reference.positions[index])),
        })
      }
      URL.revokeObjectURL(invalid)
      return samples
    }, resting)
    for (const sample of results) {
      expect(sample.finite && sample.recovered).toBe(true)
      expect(sample.points).toBeGreaterThan(1000)
      expect(sample.points).not.toBe(sample.studyPoints)
      expect(sample.relief).toBeGreaterThan(.1)
      expect(sample.relief).toBeLessThan(.27)
    }
    expect(results[0].points).toBeLessThan(results[1].points)
  } finally {
    await dev.close()
  }
})
