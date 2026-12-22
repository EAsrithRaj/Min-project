import type { Study } from '../assets/portraits/temporary/studies'

export type ProfileId = 'sushanth' | 'asrith'
export type PortraitSource =
  | { kind: 'sculpture'; study: Study }
  | { kind: 'photograph'; src: string; fallback: Study }

export interface Profile {
  id: ProfileId
  name: string
  role: string
  portrait: PortraitSource
  hand: 'adam' | 'god'
  side: 'left' | 'right'
}
