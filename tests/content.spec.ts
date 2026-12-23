import { expect, test } from '@playwright/test'
import { profiles } from '../src/data'
import { emailHref, localFile, projectHref, socialHref } from '../src/data/links'

test('profile order, contact mapping and interests match the approved records', () => {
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
})
