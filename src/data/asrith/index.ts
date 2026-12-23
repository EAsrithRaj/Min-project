import { resting } from '../../assets/portraits/temporary/studies'
import type { Profile } from '../profile'
import { projects } from './projects'

export const asrith: Profile = {
  id: 'asrith',
  name: 'Asrith',
  role: 'Engineer',
  portrait: { kind: 'sculpture', study: resting },
  hand: 'adam',
  side: 'right',
  introduction: '',
  about: '',
  photograph: null,
  projects,
  skills: [],
  experience: [],
  education: [],
  interests: [{ name: 'Formula 1', illustration: 'flag' }],
  contact: {
    email: 'asrithraj@gmail.com',
    github: 'https://github.com/EAsrithRaj',
    linkedin: 'https://www.linkedin.com/in/asrith-raj-897558424',
  },
  cv: null,
}
