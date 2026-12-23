// Only canonical public profile URLs, with no query, credentials or fragment.
// Return the original value so handles and trailing slashes stay as supplied.
const profilePaths = {
  github: /^https:\/\/github\.com\/[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}\/?$/i,
  linkedin: /^https:\/\/www\.linkedin\.com\/in\/[a-z\d][a-z\d-]{1,98}[a-z\d]\/?$/i,
}

export function socialHref(site: keyof typeof profilePaths, value: string) {
  return profilePaths[site].test(value) ? value : null
}

export function emailHref(email: string) {
  return /^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(email) ? 'mailto:' + email : null
}

export function localFile(value?: string | null) {
  if (!value || !/^\/(?!\/)/.test(value) || /[\s\\]/.test(value)) return null
  return value
}

export function cvHref(value: string | null) {
  const file = localFile(value)
  // Vite keeps ?no-inline on development URLs. Check the file extension
  // on the path alone and retain the import's full URL for the download.
  return file && /\.pdf$/i.test(file.split(/[?#]/, 1)[0]) ? file : null
}

export function projectHref(kind: 'live' | 'github' | 'caseStudy', value?: string) {
  if (!value || /[\s\\]/.test(value)) return null
  if (kind === 'caseStudy' && localFile(value)) return value
  if (!/^https:\/\/[^/]/i.test(value) || !URL.canParse(value)) return null
  const url = new URL(value)
  if (url.username || url.password) return null
  if (kind === 'github' && (url.host !== 'github.com' || !/^\/[\w-]+\/[\w.-]+\/?$/.test(url.pathname))) return null
  return value
}
