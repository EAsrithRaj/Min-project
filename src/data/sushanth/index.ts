import { rising } from '../../assets/portraits/temporary/studies'
import type { Profile } from '../profile'
import { projects } from './projects'

export const sushanth: Profile = {
  id: 'sushanth',
  name: 'Sushanth',
  role: 'Engineer',
  portrait: { kind: 'sculpture', study: rising },
  hand: 'god',
  side: 'left',
  introduction: '',
  about: '',
  photograph: null,
  projects,
  skills: [],
  experience: [],
  education: [],
  interests: [{ name: 'Video games', illustration: 'controller' }],
  contact: {
    email: 'sushanthbaikani@gmail.com',
    github: 'https://github.com/sushanth376',
    linkedin: 'https://www.linkedin.com/in/sushanth-baikani-9a6aa13bb/',
  },
  cv: null,
}
