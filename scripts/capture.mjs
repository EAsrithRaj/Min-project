import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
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
    const data = await page.screenshot({ path, scale: 'css', type: 'jpeg', quality: 97 })
    const { channels } = await sharp(data).stats()
    assert(channels[0].stdev > 5, 'Empty capture at ' + path)
    // A successfully decoded image can still fail to paint. Inspect the
    // middle of every fully visible reserved ornament in the resulting frame.
    if (label.endsWith('-projects') || label.endsWith('-portfolio')) {
      const boxes = await page.locator('[data-reserved] .ornament').evaluateAll(nodes =>
        nodes.map(node => node.getBoundingClientRect()).filter(box => box.top >= 0 && box.bottom <= innerHeight))
      for (const box of boxes) {
        const center = await sharp(data).extract({
          left: Math.round(box.x + box.width / 4), top: Math.round(box.y + box.height / 4),
          width: Math.floor(box.width / 2), height: Math.floor(box.height / 2),
        }).png().toBuffer()
        assert((await sharp(center).stats()).channels[0].max > 120, 'Unpainted ornament at ' + path)
      }
    }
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
  async function section(selector, label) {
    await page.locator(selector).evaluate(element => element.scrollIntoView({ behavior: 'instant' }))
    await page.waitForTimeout(180)
    await shot(label)
  }
  async function decodeImages() {
    // Include lazy images below the fold before recording full-length views.
    await page.locator('.portfolio img').evaluateAll(images => Promise.all(images.map(image => {
      image.loading = 'eager'
      return image.decode()
    })))
  }
  async function tallPortfolio(id) {
    // A clipped, full-page capture can change the mobile scroll position
    // mid-frame. Give the browser the full height before moving to the gallery.
    const portfolio = page.locator('.portfolio')
    for (let i = 0; i < 3; i++) {
      const actual = await portfolio.evaluate(node => Math.ceil(node.getBoundingClientRect().height))
      if (actual === page.viewportSize().height) break
      await page.setViewportSize({ width, height: actual })
      await page.waitForTimeout(180)
    }
    await page.mouse.move(2, 2)
    await section('.portfolio', id + '-portfolio')
    const bounds = await portfolio.boundingBox()
    assert(Math.abs(bounds.y) <= 1 && Math.abs(bounds.height - page.viewportSize().height) <= 1)
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(200)
  }

  await shot('opening')
  if (fallback) {
    await page.locator('.corner').click()
    await shot('artwork')
    await page.keyboard.press('Escape')
  }
  if (!touch && !fallback) {
    await scroll(.53)
    await page.waitForSelector('.sculptures[data-ready="true"]')
    await shot('recession')
  }
  await scroll(1)
  await page.waitForSelector(fallback ? '.poster[width]' : '.sculptures[data-ready="true"]')
  await shot(fallback ? 'fallback' : 'selection')
  if (fallback) {
    await page.locator('[data-person="sushanth"]').click()
    await scroll(2)
    await page.waitForSelector('#chosen-name')
    await page.waitForSelector('.portraits[data-render="settled"]')
    await shot('sushanth-title')
    await decodeImages()
    await section('#projects', 'sushanth-projects')
  } else {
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
      await page.waitForSelector('.portraits[data-render="settled"]')
      assert.equal((await page.locator('#chosen-name').innerText()).toLowerCase(), id)
      await shot(id + '-title')
      if (id === 'asrith') {
        await page.getByRole('button', { name: 'Index' }).click()
        await page.getByRole('group', { name: 'This portfolio' }).waitFor()
        await shot('portfolio-index')
        await page.keyboard.press('Escape')
      }
      await decodeImages()
      await page.mouse.move(2, 2)
      await section('#projects', id + '-projects')
      await section('#interests', id + '-interest')
      if (touch) await tallPortfolio(id)
      else await section('#contact', id + '-contact')
      await scroll(2)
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
