import type { Study } from '../assets/portraits/temporary/studies'

export type ProfileId = 'sushanth' | 'asrith'
export type PortraitSource =
  | { kind: 'sculpture'; study: Study }
  | { kind: 'photograph'; src: string; fallback: Study }

export interface ImageAsset {
  src: string
  alt: string
}

// A record without a confirmed title and contribution is a reserved space.
export interface Project {
  title?: string
  thumbnail?: ImageAsset | null
  description?: string
  category?: string
  year?: string
  technologies?: string[]
  contribution?: string
  liveUrl?: string
  githubUrl?: string
  caseStudyUrl?: string
}

export interface HistoryEntry {
  title: string
  organization?: string
  period?: string
  description?: string
}

export interface Interest {
  name: string
  illustration?: 'flag' | 'controller'
  description?: string
}

export interface Profile {
  id: ProfileId
  name: string
  role: string
  portrait: PortraitSource
  hand: 'adam' | 'god'
  side: 'left' | 'right'
  introduction: string
  about: string
  photograph: ImageAsset | null
  projects: Project[]
  skills: { category: string; items: string[] }[]
  experience: HistoryEntry[]
  education: HistoryEntry[]
  interests: Interest[]
  contact: { email: string; github: string; linkedin: string }
  cv: string | null
}
