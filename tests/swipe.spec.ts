import { expect, test } from '@playwright/test'

test('touch swipes respect the cap, reverse and hand off at the hero boundary', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.advance')).toBeVisible()
  const errors: string[] = []
  page.on('pageerror', err => errors.push(err.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  const session = await page.context().newCDPSession(page)
  async function swipe(direction = 1, steps = 14) {
    const y = direction === 1 ? 705 : 145
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 188, y }] })
    for (let i = 1; i <= steps; i++) {
      const touchPoints = [{ x: 188, y: y - direction * 40 * i }]
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints })
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  const scrollY = () => page.evaluate(() => window.scrollY)
  const height = (s: string) => page.locator(s).evaluate(node => (node as HTMLElement).offsetHeight)
  const near = await height('.approach')
  await swipe()
  await page.waitForTimeout(250)
  const first = await scrollY()
  expect(first).toBeGreaterThan(0)
  expect(first).toBeLessThan(near * .3)
  const chooser = page.getByRole('button', { name: /Sushanth/ })
  await expect(chooser).toBeHidden()
  await swipe(-1, 6)
  await page.waitForTimeout(250)
  expect(await scrollY()).toBeLessThan(first)
  await page.evaluate(y => window.scrollTo(0, y), near * .57)
  await swipe()
  await expect(chooser).toBeVisible()
  for (const name of ['Sushanth', 'Asrith']) {
    await page.getByRole('button', { name: new RegExp(name) }).tap()
    const start = near + await height('.passage')
    const hold = await height('.hero-exit')
    await expect.poll(scrollY).toBe(start)
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await swipe()
    await page.waitForTimeout(250)
    expect(await scrollY()).toBeGreaterThan(start)
    expect(await scrollY()).toBeLessThan(start + hold * .55)
    await page.evaluate(y => window.scrollTo(0, y), start + hold * .57)
    await swipe()
    await expect.poll(scrollY).toBe(start + hold)
    await swipe(1, 6)
    await expect.poll(scrollY).toBeGreaterThan(start + hold + 100)
    // A native swipe starting in the portfolio must stop at the pinned edge.
    await page.evaluate(y => window.scrollTo(0, y), start + hold + 100)
    await page.waitForTimeout(100)
    await swipe(-1)
    await page.waitForTimeout(250)
    expect(await scrollY()).toBe(start + hold)
    await swipe(-1, 6)
    await expect.poll(scrollY).toBeLessThan(start + hold)
    await page.keyboard.press('Escape')
    await expect(page.locator('.passage')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})
