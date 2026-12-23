import { expect, test } from '@playwright/test'
import { readProfiles } from './read-profiles'
import { cvHref, emailHref, localFile, projectHref, socialHref } from '../src/data/links'

test('profile order, contact mapping and interests match the approved records', async () => {
  const profiles = await readProfiles()
  expect(profiles.map(p => p.name)).toEqual(['Sushanth', 'Asrith'])
  const expected = [
    ['Video games', 'sushanthbaikani@gmail.com', 'https://github.com/sushanth376',
      'https://www.linkedin.com/in/sushanth-baikani-9a6aa13bb/'],
    ['Formula 1', 'asrithraj@gmail.com', 'https://github.com/EAsrithRaj',
      'https://www.linkedin.com/in/asrith-raj-897558424'],
  ]
  profiles.forEach(({ role, interests, contact }, i) => {
    const [interest, email, github, linkedin] = expected[i]
    expect(role).toBe('Engineer')
    expect(interests[0].name).toBe(interest)
    expect(socialHref('github', contact.github)).toBe(github)
    expect(socialHref('linkedin', contact.linkedin)).toBe(linkedin)
    expect(emailHref(contact.email)).toBe('mailto:' + email)
  })
  expect(profiles[0].projects).not.toBe(profiles[1].projects)
})

test('invalid contact, download and project destinations do not become links', () => {
  for (const href of ['', 'javascript:void(0)', '//github.com/user', 'https://user@github.com/user',
    'http://github.com/user', 'https://github.com/user/project', 'https://github.com.example.org/user',
    'https://www.linkedin.com/groups/user', 'https://www.linkedin.com/in/../other']) {
    expect(socialHref('github', href)).toBeNull()
    expect(socialHref('linkedin', href)).toBeNull()
  }
  expect(emailHref('user@example.org?subject=hi')).toBeNull()
  expect(projectHref('github', 'https://github.com/user')).toBeNull()
  expect(projectHref('live', 'javascript:alert(1)')).toBeNull()
  expect(projectHref('caseStudy', '//example.org')).toBeNull()
  expect(projectHref('caseStudy', '/work/test')).toBe('/work/test')
  expect(localFile('https://example.org/cv.pdf')).toBeNull()
  expect(localFile('/assets/cv.pdf')).toBe('/assets/cv.pdf')
  expect(cvHref('/assets/cv.pdf?no-inline')).toBe('/assets/cv.pdf?no-inline')
  expect(cvHref('/assets/image.webp?name=cv.pdf')).toBeNull()
  expect(cvHref('https://example.org/cv.pdf')).toBeNull()
})

test('a standalone card publishes all ten fields only after attribution', async ({ page }) => {
  const { createServer } = await import('vite')
  const { createElement } = await import('react')
  const { renderToStaticMarkup } = await import('react-dom/server')
  const dev = await createServer({
    server: { middlewareMode: true, hmr: false }, cacheDir: '.cache/content-test', logLevel: 'silent',
  })
  try {
    const { ProjectCard } = await dev.ssrLoadModule('/src/components/portfolio/ProjectCard.tsx')
    // Render outside the application. These test values never belong to a profile.
    const fields = {
      title: 'TITLE', thumbnail: { src: '/preview.webp', alt: 'PREVIEW' },
      description: 'DESCRIPTION', category: 'CATEGORY', year: 'YEAR', technologies: ['TECH_1', 'TECH_2'],
      liveUrl: 'https://example.org/', githubUrl: 'https://github.com/example/fixture', caseStudyUrl: '/case-study',
    }
    const render = (contribution: string) => renderToStaticMarkup(createElement(ProjectCard, {
      project: { ...fields, contribution }, number: 7, ornament: '/ornament.webp',
    }))
    await page.setContent(render('  '))
    await expect(page.getByRole('article')).toHaveAccessibleName('Reserved project slot 07')
    await expect(page.getByRole('link')).toHaveCount(0)
    await expect(page.getByText('TITLE')).toHaveCount(0)
    await expect(page.locator('img')).toHaveAttribute('src', '/ornament.webp')
    await page.setContent(render('CONTRIBUTION'))
    await expect(page.getByRole('heading')).toHaveText('TITLE')
    await expect(page.getByRole('img', { name: 'PREVIEW' })).toHaveAttribute('src', '/preview.webp')
    for (const text of ['DESCRIPTION', 'CATEGORY', 'YEAR', 'TECH_1', 'TECH_2', 'CONTRIBUTION']) {
      await expect(page.getByRole('article')).toContainText(text)
    }
    const links = await page.getByRole('link').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')))
    expect(links).toEqual([fields.liveUrl, fields.githubUrl, fields.caseStudyUrl])
  } finally {
    await dev.close()
  }
})

test('optional sections hide cleanly and can each be filled without editing the UI', async ({ page }) => {
  const profiles = await readProfiles()
  const { createServer } = await import('vite')
  const { createElement } = await import('react')
  const { renderToStaticMarkup } = await import('react-dom/server')
  const dev = await createServer({
    server: { middlewareMode: true, hmr: false }, cacheDir: '.cache/content-test', logLevel: 'silent',
  })
  try {
    const { Portfolio } = await dev.ssrLoadModule('/src/components/portfolio/Portfolio.tsx')
    const blank = {
      ...profiles[0], name: 'TEST', introduction: ' ', about: ' ', photograph: null, projects: [], interests: [],
      skills: [{ category: 'CATEGORY', items: ['  '] }], experience: [{ title: ' ' }],
      education: [], cv: '//example.org/file.pdf', contact: { email: '', github: '', linkedin: '' },
    }
    const render = (person: typeof profiles[number]) => renderToStaticMarkup(createElement(Portfolio, {
      person, active: true, onTop() {}, onChange() {},
    }))
    await page.setContent(render(blank))
    await expect(page.locator('.portfolio section')).toHaveCount(0)
    await expect(page.locator('#contact, .portfolio a, .portfolio img')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Switch profile' })).toBeVisible()
    await page.setContent(render({
      ...blank, introduction: 'INTRO', about: 'ABOUT', photograph: { src: '/photo.webp', alt: 'PHOTO' },
      skills: [{ category: 'CATEGORY', items: ['SKILL'] }],
      experience: [{ title: 'ROLE', organization: 'ORG', period: 'PERIOD', description: 'DETAIL' }],
      education: [{ title: 'COURSE' }], cv: '/file.pdf',
    }))
    await expect(page.getByRole('region', { name: 'Introduction' })).toHaveText('INTRO')
    await expect(page.locator('#about')).toContainText('ABOUT')
    await expect(page.getByRole('img', { name: 'PHOTO' })).toHaveAttribute('src', '/photo.webp')
    await expect(page.locator('#skills')).toContainText('SKILL')
    await expect(page.locator('#experience')).toContainText('DETAIL')
    await expect(page.locator('#education')).toContainText('COURSE')
    await expect(page.getByRole('link', { name: 'Download CV' })).toHaveAttribute('href', '/file.pdf')
    await expect(page.locator('a[download]')).toHaveAttribute('download', 'TEST-CV.pdf')
  } finally {
    await dev.close()
  }
})
