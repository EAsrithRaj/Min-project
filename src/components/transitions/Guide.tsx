import type { Profile } from '../../data/profile'
import { Hand } from '../hand/Hand'
import './guide.css'

export function Guide({ profile }: { profile: Profile }) {
  return (
    <div className="guide" aria-hidden="true">
      <Hand subject={profile.hand} />
    </div>
  )
}
