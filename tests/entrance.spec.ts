import { expect, test as base, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readProfiles } from './read-profiles'
import { cvHref } from '../src/data/links'

const test = base.extend<{ live: Page }>({
  live: async ({ page, baseURL }, use) => {
    const errors: string[] = []
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => { if (!response.ok() && response.status() >= 400) errors.push(response.url()) })
    page.on('request', request => {
      if (request.url().startsWith('http') && !request.url().startsWith(baseURL!)) errors.push('Remote resource ' + request.url())
    })
    await use(page)
    expect(errors).toEqual([])
  },
})

async function open(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'The Dark Archive' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function scroll(page: Page, position: number) {
  await page.evaluate(t => {
    const intro = document.querySelector<HTMLElement>('.approach')!.offsetHeight
    const guide = document.querySelector<HTMLElement>('.passage')?.offsetHeight || 0
    window.scrollTo(0, t <= 1 ? intro * t : intro + guide * (t - 1))
  }, position)
  await page.evaluate(() => new Promise<void>(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
}

async function checkBounds(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
  const boxes = await page.locator('.stage').locator('button:visible:not([inert] button), h1:visible, #chosen-name:visible')
    .evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect()).map(({left,right,top,bottom}) => ({left,right,top,bottom})))
  for (const box of boxes) {
    expect(box.left).toBeGreaterThanOrEqual(-1)
    expect(box.top).toBeGreaterThanOrEqual(-1)
    expect(box.bottom).toBeLessThanOrEqual(page.viewportSize()!.height + 1)
    expect(box.right).toBeLessThanOrEqual(page.viewportSize()!.width + 1)
  }
}

test('local opening, scroll recession, reveal and reverse', async ({ live: page }) => {
  await open(page)
  await checkBounds(page)
  await expect(page.locator('.byline')).toHaveCount(0)
  await expect(page.locator('.utilities')).toBeHidden()
  await expect(page.locator('.step')).toBeHidden()
  await expect(page.locator('.corner')).toBeHidden()
  await expect(page.locator('.home')).toBeVisible()
  await expect(page.locator('.advance')).toContainText(/scroll to explore/i)
  const hands = page.locator('.reaching .hand')
  expect(await hands.evaluateAll(images => images.map(img => (img as HTMLImageElement).naturalWidth))).toEqual([1650, 1662])
  const startLeft = (await hands.first().boundingBox())!
  const startRight = (await hands.last().boundingBox())!
  await scroll(page, .16)
  const movedLeft = (await hands.first().boundingBox())!
  const movedRight = (await hands.last().boundingBox())!
  expect(movedLeft.x).toBeLessThan(startLeft.x - 10)
  expect(movedLeft.y).toBeGreaterThan(startLeft.y + 5)
  expect(movedRight.x).toBeGreaterThan(startRight.x + 10)
  await scroll(page, .45)
  await expect(page.locator('.opening-morph')).toHaveAttribute('data-morph-ready', 'true')
  await scroll(page, 1)
  await expect(page.getByRole('button', { name: /Sushanth/ })).toBeVisible()
  await expect(page.locator('.utilities')).toBeVisible()
  await expect(page.locator('.step')).toBeVisible()
  await expect(page.locator('.corner')).toBeVisible()
  await expect(page.locator('.opening')).toBeHidden()
  await expect(page.locator('.sculptures[data-ready]')).toBeVisible()
  await expect(page.locator('.portraits')).toHaveAttribute('data-render', 'gallery')
  await expect(page.locator('.portraits')).not.toHaveAttribute('data-points')
  await expect(page.locator('.dust')).toHaveCount(0)
  const [left, right] = await page.locator('.profile').all()
  expect((await left.boundingBox())!.x).toBeLessThan((await right.boundingBox())!.x)
  await checkBounds(page)
  await scroll(page, 0)
  await expect(page.locator('#archive-title')).toBeVisible()
  await expect(page.locator('.utilities')).toBeHidden()
  expect((await hands.first().boundingBox())!.width).toBeCloseTo(startLeft.width, 1)
  expect((await hands.first().boundingBox())!.x).toBeCloseTo(startLeft.x, 1)
})

for (const [name, hand, direction] of [['Asrith', 'adam', 1], ['Sushanth', 'god', -1]] as const) {
  test(name + ' selection, guide direction, title and return', async ({ live: page }, info) => {
    const tap = info.project.use.hasTouch
    const activate = async (key: RegExp) => {
      const button = page.getByRole('button', { name: key })
      if (tap) await button.tap()
      else await button.click()
    }
    await open(page)
    await scroll(page, 1)
    await activate(new RegExp(name))
    await expect(page.locator('.guide .hand--' + hand)).toBeVisible()
    await expect(page.locator('.sequence')).toHaveAttribute('data-selected', name.toLowerCase())
    await expect(page.getByRole('button', { name: 'View profile' })).toBeFocused()
    const width = page.viewportSize()!.width
    const first = (await page.locator('.travel').boundingBox())!
    await scroll(page, 1.53)
    const middle = (await page.locator('.travel').boundingBox())!
    expect(direction * (middle.x - first.x)).toBeLessThan(-10)
    if (tap) expect(middle.y).toBeLessThan(0)
    else {
      const incoming = (await page.locator('.title-plate').boundingBox())!
      expect(incoming.x * direction).toBeGreaterThan(0)
    }
    await scroll(page, 2)
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(page.locator('.guide')).toBeHidden()
    await expect(page.locator('.portraits')).toHaveAttribute('data-render', /assembling|settled/)
    await expect(page.locator('.sculptures')).toHaveAttribute('data-ready', 'true')
    const title = (await page.locator('#chosen-name').boundingBox())!
    if (tap) expect(title.x + title.width / 2).toBeCloseTo(width / 2, 0)
    else expect((title.x + title.width / 2 - width / 2) * direction).toBeGreaterThan(width * .15)
    await checkBounds(page)
    await activate(/Choose another/)
    await expect(page.locator('.passage')).toHaveCount(0)
    await expect(page.getByRole('button', { name: new RegExp(name) })).toBeFocused()
    await scroll(page, 0)
    await expect(page.locator('.developers')).toBeHidden()
    await expect(page.locator('#archive-title')).toBeVisible()
  })
}

async function audit(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter(animation => animation.effect?.getTiming().iterations !== Infinity)
    .map(animation => animation.finished.catch(() => {}))))
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
  expect(violations.map(v => [v.id, v.nodes.map(node => [node.target, node.failureSummary])])).toEqual([])
}

test('automatic WCAG checks across the entrance, dialogs and chosen title', async ({ live: page }) => {
  await open(page)
  await audit(page)
  await scroll(page, 1)
  await page.getByRole('button', { name: 'Artwork info' }).click()
  await audit(page)
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Index' }).click()
  await expect(page.getByRole('group', { name: 'This portfolio' })).toHaveCount(0)
  await audit(page)
  await page.getByRole('button', { name: 'Close' }).click()
  await scroll(page, 1)
  await audit(page)
  await page.locator('.profile').last().click()
  await scroll(page, 2)
  await audit(page)
})

test('automatic WCAG checks across both exhibitions, interests and contact areas', async ({ live: page }) => {
  for (const id of ['asrith', 'sushanth']) {
    await page.goto('/?profile=' + id)
    await expect(page.locator('.portfolio')).toBeAttached()
    await page.evaluate(() => document.fonts.ready)
    for (const target of await page.locator('.portfolio > [id]').all()) {
      await target.evaluate(section => section.scrollIntoView({ behavior: 'instant' }))
      await expect(target).toBeInViewport()
      await audit(page)
    }
  }
})

test('profile index offers only visible sections and sends keyboard focus there', async ({ live: page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?profile=sushanth')
  const menu = page.getByRole('button', { name: 'Index' })
  const group = page.getByRole('group', { name: 'This portfolio' })
  await expect(page.locator('#contact')).toBeAttached()
  const names = await page.locator('.portfolio > [id]').evaluateAll(nodes =>
    nodes.map(node => node.id[0].toUpperCase() + node.id.slice(1)))
  expect(names).toContain('Interests')
  for (const section of names) {
    await menu.click()
    await expect(group.getByRole('button')).toHaveCount(names.length)
    if (section === names[0]) await audit(page)
    const shortcut = group.getByRole('button', { name: section, exact: true })
    await shortcut.focus()
    await page.keyboard.press('Enter')
    const destination = page.locator('#' + section.toLowerCase())
    await expect(destination).toBeFocused()
    await expect(destination).toBeInViewport()
    if (section !== 'Contact') {
      await page.getByRole('button', { name: 'Back to top' }).click()
      await expect(menu).toBeInViewport()
    }
  }
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(page.locator('#contact')).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Switch profile' })).toBeInViewport()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('#contact')).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Switch profile' })).toBeInViewport()
})

test('motion preference disables GPU animation and partial scroll transforms', async ({ live: page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  const hands = page.locator('.reaching')
  const start = (await hands.boundingBox())!
  await scroll(page, .32)
  expect((await hands.boundingBox())!.width).toBeCloseTo(start.width)
  await scroll(page, 1)
  await expect(page.getByRole('button', { name: 'Motion off' })).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('button', { name: /Sushanth/ })).toBeVisible()
  await expect(page.locator('.sculptures[data-ready]')).toBeVisible()
  await expect(page.locator('.portraits')).toHaveAttribute('data-render', 'gallery')
  await page.locator('[data-person=asrith]').click()
  await expect(page.locator('.guide .hand')).toHaveCSS('animation-name', 'none')
  // A visitor may pause anywhere, including where the static portrait
  // swaps sides. The incoming name must cover that change of position.
  for (const position of [1.35, 1.48, 1.52, 1.55, 1.6, 1.7]) {
    await scroll(page, position)
    const opacities = await page.locator('.artwork, .title-plate').evaluateAll(elements =>
      elements.map(element => Number(getComputedStyle(element).opacity)))
    expect(opacities[0] + opacities[1]).toBeGreaterThan(.4)
  }
  await page.locator('.advance').click()
  await expect(page.getByRole('heading', { name: 'Asrith', exact: true })).toBeVisible()
  await expect(page.locator('.portraits')).toHaveAttribute('data-render', 'settled')
  await expect(page.locator('.assembly-ring')).toHaveCount(0)
  await page.getByRole('button', { name: 'Motion off' }).click()
  await expect(page.locator('.sculptures[data-ready]')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Asrith', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Motion on' }).click()
  await expect(page.locator('.portraits')).toHaveAttribute('data-render', 'settled')
  const portrait = page.locator('.sculptures')
  const still = await portrait.screenshot()
  await page.mouse.move(12, 12)
  expect((await portrait.screenshot()).equals(still)).toBe(true)
  await expect(page.getByRole('heading', { name: 'Asrith', exact: true })).toBeVisible()
})

test('fallback keeps both profiles and both paths without WebGL', async ({ live: page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, id: string, ...args: unknown[]) {
        if (id.includes('webgl')) return null
        return Reflect.apply(getContext, this, [id, ...args])
      },
    })
  })
  await open(page)
  await scroll(page, 1)
  await expect(page.locator('.sculptures')).toBeHidden()
  await expect.poll(async () => Number(await page.locator('.poster').nth(1).getAttribute('data-paint')))
    .toBeGreaterThan(9000)
  await expect.poll(() => page.locator('.poster').evaluateAll(canvases => canvases.every(node => {
    const canvas = node as HTMLCanvasElement
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
    return data.some((value, i) => i % 4 === 3 && value > 100)
  }))).toBe(true)
  for (const name of ['Sushanth', 'Asrith']) {
    await page.getByRole('button', { name: new RegExp(name) }).click()
    await scroll(page, 2)
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Choose another' }).click()
  }
})

test('keyboard progression, focused spotlights, exit and replay', async ({ live: page, browserName }) => {
  await open(page)
  const next = page.locator('.advance')
  const left = page.locator('[data-person=sushanth]')
  const right = page.locator('[data-person=asrith]')
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(left).toBeFocused()
  await expect(page.locator('.developers')).toHaveAttribute('data-highlight', 'sushanth')
  await page.keyboard.press('ArrowRight')
  await expect(right).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(left).toBeFocused()
  // macOS WebKit defaults to Option + Tab for non-text controls.
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  await page.keyboard.press(tab)
  await expect(right).toBeFocused()
  await expect(page.locator('.developers')).toHaveAttribute('data-highlight', 'asrith')
  await page.keyboard.press('Space')
  await expect(page.locator('.guide .hand--adam')).toBeVisible()
  await expect(next).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(right).toBeFocused()
  await page.keyboard.press('Shift+' + tab)
  await page.keyboard.press('Enter')
  await expect(page.locator('.guide .hand--god')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Sushanth', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(left).toBeFocused()
})

test('artwork attribution, dismiss, index and reverse scroll', async ({ live: page }) => {
  await open(page)
  await scroll(page, 1)
  await page.getByRole('button', { name: 'Artwork info' }).click()
  await expect(page.getByRole('dialog')).toContainText('Public domain')
  await expect(page.getByRole('dialog')).toContainText('Michelangelo')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Index' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Asrith' }).click()
  await expect(page.locator('.guide .hand--adam')).toBeVisible()
  await scroll(page, 2)
  await expect(page.getByRole('heading', { name: 'Asrith', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Index' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Sushanth' }).click()
  await expect(page.locator('.guide .hand--god')).toBeVisible()
  await scroll(page, 1.65)
  await scroll(page, .9)
  await expect(page.locator('.passage')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Sushanth/ })).toBeHidden()
  await scroll(page, 1)
  await expect(page.getByRole('button', { name: /Sushanth/ })).toBeVisible()
  await page.getByRole('button', { name: 'Back to opening' }).click()
  await expect(page.locator('#archive-title')).toBeVisible()
})

test('pointer light follows hover on either side', async ({ live: page }) => {
  await open(page)
  await scroll(page, 1)
  const lamps = page.locator('.light')
  for (const i of [0, 1]) {
    await page.locator('.profile').nth(i).hover()
    await expect(lamps.nth(i)).toHaveCSS('opacity', '1')
    await expect(lamps.nth(1 - i)).toHaveCSS('opacity', '0.45')
    await expect(page.locator('.profile').nth(i)).toHaveCSS('color', 'rgb(255, 255, 255)')
  }
  await page.mouse.move(5, 5)
  await expect(lamps.first()).toHaveCSS('opacity', '0.75')
})

test('preserves the active selection and recenters after rotation', async ({ live: page }) => {
  await open(page)
  await scroll(page, 1)
  await page.locator('[data-person=asrith]').click()
  await scroll(page, 2)
  await expect(page.getByRole('heading', { name: 'Asrith', exact: true })).toBeInViewport()
  for (const [width, height] of [[844, 390], [390, 844], [768, 1024]]) {
    await page.setViewportSize({ width, height })
    // The title holds at the start of its release, even when rotating.
    await expect.poll(() => page.evaluate(() =>
      Math.abs(document.querySelector('.hero-exit')!.getBoundingClientRect().top - innerHeight))).toBeLessThanOrEqual(1)
    await expect(page.getByRole('heading', { name: 'Asrith', exact: true })).toBeVisible()
    const portrait = page.locator('.artwork')
    const expected = width * (width < height ? .5 : .256)
    await expect.poll(async () => {
      const box = (await portrait.boundingBox())!
      return Math.abs(box.x + box.width * .75 - expected)
    }).toBeLessThan(2)
    await checkBounds(page)
  }
  await page.getByRole('button', { name: 'Choose another' }).click()
  await expect(page.getByRole('button', { name: /Asrith/ })).toBeFocused()
})

test('portfolio contact follows each selection and returns to the right title and profile', async ({ live: page }) => {
  const profiles = await readProfiles()
  await open(page)
  await scroll(page, 1)
  for (const [name, email, handle, linkedin] of [
    ['Sushanth', 'sushanthbaikani@gmail.com', 'sushanth376', 'sushanth-baikani-9a6aa13bb/'],
    ['Asrith', 'asrithraj@gmail.com', 'EAsrithRaj', 'asrith-raj-897558424'],
  ]) {
    await page.getByRole('button', { name: name + ' Engineer' }).click()
    await page.getByRole('button', { name: 'View profile' }).click()
    const hero = page.locator('.inscription')
    const portfolio = page.getByRole('region', { name: name + ' portfolio', exact: true })
    await expect(hero.getByRole('link', { name: 'Email' })).toHaveAttribute('href', 'mailto:' + email)
    for (const link of await hero.getByRole('link').all()) await link.click({ trial: true })
    for (const section of [hero, portfolio.locator('footer')]) {
      await expect(section.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/' + handle)
      await expect(section.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/' + linkedin)
    }
    await page.getByRole('button', { name: 'Explore portfolio' }).click()
    await expect(portfolio).toBeFocused()
    await expect(portfolio).toBeInViewport()
    const mail = portfolio.getByRole('link', { name: email })
    await expect(mail).toHaveAttribute('href', 'mailto:' + email)
    await mail.scrollIntoViewIfNeeded()
    await expect(mail).toBeInViewport({ ratio: .99 })
    const person = profiles.find(profile => profile.name === name)!
    await expect(portfolio.getByRole('link', { name: 'Download CV' })).toHaveCount(cvHref(person.cv) ? 1 : 0)
    await portfolio.getByRole('button', { name: 'Back to top' }).click()
    await expect(hero).toBeInViewport({ ratio: .99 })
    await expect(page.locator('.advance')).toBeFocused()
    await portfolio.getByRole('button', { name: 'Switch profile' }).click()
    await expect(portfolio).toHaveCount(0)
    await expect(page.getByRole('button', { name: name + ' Engineer' })).toBeFocused()
  }
})

test('static portraits survive a lost graphics context and resume after restoration', async ({ live: page }) => {
  await open(page)
  await scroll(page, 1)
  const gpu = page.locator('.sculptures')
  await expect(gpu).toHaveAttribute('data-ready', 'true')
  const extension = await gpu.evaluateHandle(node => {
    const gl = (node as HTMLCanvasElement).getContext('webgl2')!
    const extension = gl.getExtension('WEBGL_lose_context')
    if (extension) extension.loseContext()
    else node.dispatchEvent(new Event('webglcontextlost'))
    return extension
  })
  await expect(gpu).toBeHidden()
  await expect(page.locator('.poster[data-paint]').first()).toBeVisible()
  await page.locator('[data-person=sushanth]').click()
  await scroll(page, 2)
  await expect(page.getByRole('heading', { name: 'Sushanth', exact: true })).toBeVisible()
  if (await extension.evaluate(ext => !!ext)) {
    await extension.evaluate(ext => ext!.restoreContext())
    await expect(gpu).toHaveAttribute('data-ready', 'true')
    await expect(page.locator('.poster').first()).toBeHidden()
  }
  await extension.dispose()
})

test('hero pullback holds the stage, releases into normal scroll and reverses', async ({ live: page }) => {
  await page.goto('/?profile=asrith')
  const release = page.locator('.hero-exit')
  const hero = page.locator('.arrival')
  await expect(page.locator('.sculptures')).toHaveAttribute('data-ready', 'true')
  const distance = await release.evaluate(node => (node as HTMLElement).offsetHeight)
  const start = await page.evaluate(() => scrollY)
  const height = page.viewportSize()!.height
  expect(distance).toBeGreaterThan(height * .25)
  expect(distance).toBeLessThan(height * .65)
  const scale = () => hero.evaluate(node => new DOMMatrix(getComputedStyle(node).transform).a)
  await page.evaluate(y => scrollTo(0, y), start + distance * .85)
  await expect.poll(scale).toBeLessThan(.98)
  await expect(page.locator('.stage')).toBeInViewport({ ratio: .99 })
  await page.evaluate(y => scrollTo(0, y), start + distance + height / 2)
  await expect.poll(async () => Math.abs((await page.locator('.portfolio').boundingBox())!.y - height / 2)).toBeLessThan(2)
  await page.evaluate(y => scrollTo(0, y), start)
  await expect.poll(scale).toBeCloseTo(1, 3)
  await expect(page.locator('#chosen-name')).toBeInViewport()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(release).toHaveCSS('height', '0px')
})

test('each portfolio uses its own interest and project records, and reserved slots stay inert', async ({ live: page }) => {
  const profiles = await readProfiles()
  await open(page)
  await scroll(page, 1)
  for (const [name, interest, illustration] of [['Asrith', 'Formula 1', 'flag'], ['Sushanth', 'Video games', 'controller']]) {
    await page.getByRole('button', { name: name + ' Engineer' }).click()
    await scroll(page, 2)
    const portfolio = page.getByRole('region', { name: name + ' portfolio', exact: true })
    await expect(portfolio).toBeAttached()
    await page.getByRole('button', { name: 'Explore portfolio' }).click()
    const person = profiles.find(profile => profile.name === name)!
    await expect(portfolio.locator('.introduction')).toHaveCount(person.introduction.trim() ? 1 : 0)
    await expect(portfolio.locator('#projects')).toHaveCount(person.projects.length ? 1 : 0)
    if (person.projects.length && !person.introduction.trim()) {
      await expect(portfolio.locator('#projects-heading')).toBeInViewport()
    }
    const cards = portfolio.getByRole('article')
    await expect(cards).toHaveCount(person.projects.length)
    for (const [index, record] of person.projects.entries()) {
      const card = cards.nth(index)
      if (record.title?.trim() && record.contribution?.trim()) {
        await expect(card.getByRole('heading')).toHaveText(record.title.trim())
        await expect(card).toContainText(record.contribution.trim())
      } else {
        await expect(card).toHaveAttribute('data-reserved', 'true')
        await expect(card.locator('a, button, .project-record')).toHaveCount(0)
      }
    }
    for (const image of await portfolio.locator('.project-card img').all()) {
      await image.scrollIntoViewIfNeeded()
      await expect.poll(() => image.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    }
    await expect(portfolio.locator('.interest h2').first()).toHaveText(interest)
    const art = portfolio.locator('.interest img').first()
    await art.scrollIntoViewIfNeeded()
    await expect(art).toHaveAttribute('src', new RegExp(illustration + '-.*webp'))
    await expect.poll(() => art.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width)
    await page.keyboard.press('Escape')
    await expect(portfolio).toHaveCount(0)
  }
})

test('direct profile URLs open the correct title and return to the shared entrance', async ({ live: page }) => {
  for (const name of ['Asrith', 'Sushanth']) {
    await page.goto('/?profile=' + name.toLowerCase())
    await expect(page).toHaveTitle(name + ' — Engineer | The Dark Archive')
    await expect(page.getByRole('heading', { name, exact: true })).toBeInViewport({ ratio: .99 })
    await expect(page.locator('.sculptures[data-ready]')).toBeVisible()
    await page.getByRole('button', { name: 'Choose another' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('button', { name: name + ' Engineer' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(new RegExp('profile=' + name.toLowerCase() + '$'))
    await page.getByRole('button', { name: 'Return to the opening' }).click()
    await expect(page.locator('#archive-title')).toBeInViewport()
    await expect(page).toHaveTitle('The Dark Archive — Sushanth & Asrith')
  }
  await page.goto('/?profile=unknown')
  await expect(page.locator('#archive-title')).toBeInViewport()
  await expect(page.locator('.portfolio')).toHaveCount(0)
})
