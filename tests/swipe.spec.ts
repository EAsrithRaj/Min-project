import { expect, test } from '@playwright/test'

test('swipe and tap reach both titles with native vertical scrolling', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.advance')).toBeVisible()
  const errors: string[] = []
  page.on('pageerror', err => errors.push(err.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  const session = await page.context().newCDPSession(page)
  async function swipe() {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{x: 188, y: 705}] })
    for (let i = 1; i <= 14; i++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{x: 188, y: 705 - 40 * i}] })
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await swipe()
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(350)
  await swipe()
  for (const name of ['Sushanth', 'Asrith']) {
    await page.getByRole('button', { name: new RegExp(name) }).tap()
    await expect(page.getByRole('button', { name: 'Scroll to enter' })).toBeVisible()
    await swipe()
    await swipe()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Choose another' }).tap()
    await expect(page.locator('.passage')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})
