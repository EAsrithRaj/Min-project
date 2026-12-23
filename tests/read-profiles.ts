import type { Profile } from '../src/data/profile'

let records: readonly Profile[] | undefined

// Plain Node cannot import the images and PDFs that an editor can add to
// a profile. Read those records through the same asset pipeline as the site.
export async function readProfiles(): Promise<readonly Profile[]> {
  if (records) return records
  const { createServer } = await import('vite')
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false }, cacheDir: '.cache/profile-test', logLevel: 'silent',
  })
  try {
    const { profiles } = await vite.ssrLoadModule('/src/data/index.ts')
    records = profiles
    return profiles
  } finally {
    await vite.close()
  }
}
