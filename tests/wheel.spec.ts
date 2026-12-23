import { expect, test } from '@playwright/test'

test('a native wheel can advance and reverse without a scroll lock', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.advance')).toBeVisible()
  const h = page.viewportSize()!.height
  await page.mouse.wheel(0, h * .35)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(h * .1)
  await expect(page.locator('.stage')).toBeInViewport()
  await page.mouse.wheel(0, h)
  await expect(page.getByRole('button', { name: /Sushanth/ })).toBeVisible()
  await page.locator('[data-person=sushanth]').click()
  await page.mouse.wheel(0, h * 1.5)
  await expect(page.getByRole('heading', { name: 'Sushanth', exact: true })).toBeVisible()
  await page.mouse.wheel(0, -h * 3)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.locator('.passage')).toHaveCount(0)
  await expect(page.locator('.opening')).toBeVisible()
})
