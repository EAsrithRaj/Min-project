import { expect, test, type Page } from '@playwright/test'

const top = (page: Page) => page.evaluate(() => window.scrollY)
const height = (page: Page, selector: string) =>
  page.locator(selector).evaluate(node => (node as HTMLElement).offsetHeight)

async function seek(page: Page, y: number) {
  await page.evaluate(y => window.scrollTo(0, y), y)
  await page.evaluate(() => new Promise<void>(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
}

// Keep sending a large trackpad-like stream until reaching a specific position.
async function drive(page: Page, target: number, tail = 0) {
  return page.evaluate(async ({ target, tail }) => {
    const start = performance.now()
    const direction = Math.sign(target - scrollY)
    while ((target - scrollY) * direction > 0 || tail-- > 0) {
      if (performance.now() - start > 9000) throw Error('Scroll stalled at ' + scrollY)
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: 500 * direction, cancelable: true }))
      await new Promise(requestAnimationFrame)
    }
    return performance.now() - start
  }, { target, tail })
}

// Read the exact position at the reversal event, before the next animation frame.
async function interrupt(page: Page) {
  const before = await page.evaluate(() => {
    window.dispatchEvent(new WheelEvent('wheel', { deltaY: -800, cancelable: true }))
    return window.scrollY
  })
  await page.waitForTimeout(260)
  const stopped = await top(page)
  expect(stopped).toBeLessThan(before)
  await page.waitForTimeout(200)
  expect(await top(page)).toBe(stopped)
  return stopped
}

test('velocity cap, interrupted opening, gated chooser and automatic profile entry', async ({ page }) => {
  await page.goto('/')
  const near = await height(page, '.approach')
  const chooser = page.getByRole('button', { name: /Sushanth/ })
  await page.mouse.wheel(0, 100000)
  await page.waitForTimeout(300)
  const afterFlick = await top(page)
  expect(afterFlick).toBeGreaterThan(0)
  expect(afterFlick).toBeLessThan(near * .1)
  await page.waitForTimeout(200)
  expect(await top(page)).toBe(afterFlick)

  const duration = await drive(page, near * .61)
  expect(duration).toBeGreaterThan(1000 * (.61 - afterFlick / near) / .36 - 50)
  await page.waitForFunction(y => scrollY > y, near * .7)
  await expect(page.locator('.stage')).toHaveAttribute('data-phase', 'reveal')
  await expect(chooser).toBeHidden()
  expect(await interrupt(page)).toBeGreaterThan(near * .6)
  await drive(page, near * .56)
  await page.waitForTimeout(240)
  expect(await top(page)).toBeLessThan(near * .6)
  await drive(page, near * .61)
  await expect(chooser).toBeVisible()
  expect(await top(page)).toBe(near)

  await chooser.click()
  const far = await height(page, '.passage')
  await page.waitForFunction(y => scrollY > y, near + far * .3)
  expect(await interrupt(page)).toBeGreaterThan(near)
  await page.mouse.wheel(0, 300)
  await expect.poll(() => top(page)).toBe(near + far)
  await expect(page.locator('#chosen-name')).toBeVisible()
  await drive(page, near, 10)
  await page.waitForTimeout(250)
  expect(await top(page)).toBe(near)
  await expect(chooser).toBeVisible()
  await page.mouse.wheel(0, -500)
  await expect.poll(() => top(page)).toBeLessThan(near)
})

test('both heroes brake, rewind during completion and hand off to native scrolling', async ({ page }) => {
  for (const id of ['asrith', 'sushanth']) {
    await page.goto('/?profile=' + id)
    await expect(page.locator('#chosen-name')).toBeVisible()
    const start = await top(page)
    const hold = await height(page, '.hero-exit')
    const end = start + hold
    await page.mouse.wheel(0, 4000)
    await page.waitForTimeout(300)
    expect(await top(page)).toBeGreaterThan(start)
    expect(await top(page)).toBeLessThan(start + hold * .12)
    await seek(page, start + hold * .599)
    await page.mouse.wheel(0, 400)
    await page.waitForFunction(y => scrollY > y, start + hold * .73)
    expect(await interrupt(page)).toBeGreaterThan(start + hold * .6)
    await page.mouse.wheel(0, 200)
    await expect.poll(() => top(page)).toBe(end)
    await expect(page.locator('.stage')).toBeInViewport({ ratio: .99 })
    await page.mouse.wheel(0, 240)
    await expect.poll(() => top(page)).toBe(end + 240)
    await page.mouse.wheel(0, -2000)
    await expect.poll(() => top(page)).toBe(end)
    await page.mouse.wheel(0, -2000)
    await expect.poll(() => top(page)).toBeLessThan(end)
    expect(await top(page)).toBeGreaterThan(start)
  }
})
