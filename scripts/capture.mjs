import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const output = 'docs/screenshots'
await mkdir(output, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 4180 } })
const browser = await chromium.launch({ channel: 'chromium' })
const errors = []

async function capture(width, height, prefix, fallback = false) {
  const touch = width < height
  const page = await browser.newPage({
    viewport: { width, height }, hasTouch: touch, isMobile: touch,
    deviceScaleFactor: touch ? 2 : 1,
  })
  page.on('pageerror', err => errors.push(err.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  if (fallback) {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type.includes('webgl') ? null : get.call(this, type, ...args)
      }
    })
  }
  await page.goto(server.resolvedUrls.local[0])
  await page.evaluate(() => document.fonts.ready)
  async function shot(label) {
    await page.evaluate(() => Promise.all(document.getAnimations()
      .filter(a => a.effect.getTiming().iterations !== Infinity)
      .map(a => a.finished.catch(() => {}))))
    const path = `${output}/${prefix}-${label}.jpg`
    await page.screenshot({ path, scale: 'css', type: 'jpeg', quality: 97 })
    console.log(path)
  }
  async function scroll(position) {
    await page.evaluate(p => {
      const entrance = document.querySelector('.approach').offsetHeight
      const passage = document.querySelector('.passage')?.offsetHeight ?? 0
      scrollTo(0, p < 1 ? p * entrance : entrance + (p - 1) * passage)
    }, position)
    await page.waitForTimeout(180)
  }

  await shot('opening')
  if (fallback) {
    await page.locator('.corner').click()
    await shot('artwork')
    await page.keyboard.press('Escape')
  }
  if (!touch && !fallback) {
    await scroll(.53)
    await page.waitForSelector('.sculptures[data-ready]')
    await shot('recession')
  }
  await scroll(1)
  await page.waitForSelector(fallback ? '.poster[width]' : '.sculptures[data-ready]')
  await shot(fallback ? 'fallback' : 'selection')
  if (!fallback) {
    if (!touch) {
      await page.locator('.profile').first().hover()
      await page.waitForTimeout(800)
      await shot('spotlight')
    }
    for (const id of ['asrith', 'sushanth']) {
      const choice = page.locator('[data-person="' + id + '"]')
      if (touch) await choice.tap()
      else await choice.click()
      await page.waitForSelector('.guide .hand')
      await page.waitForTimeout(1050)
      await shot(id + '-guide')
      if (!touch) {
        // Keep the incoming name legible while it is still moving.
        await scroll(1.70)
        await shot(id + '-passage')
      }
      await scroll(2)
      await page.waitForSelector('#chosen-name')
      assert.equal((await page.locator('#chosen-name').innerText()).toLowerCase(), id)
      await shot(id + '-title')
      await page.getByRole('button', { name: 'Choose another' }).click()
      await page.waitForSelector('.passage', { state: 'detached' })
    }
  }
  await page.close()
}

try {
  await capture(1440, 900, 'desktop')
  await capture(1280, 800, 'laptop', true)
  await capture(390, 844, 'mobile')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
