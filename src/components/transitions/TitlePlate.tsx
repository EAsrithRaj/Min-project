import type { Profile } from '../../data/profile'
import { ProfileLinks } from '../portfolio/ProfileLinks'

export function TitlePlate({ person, visible }: { person: Profile; visible: boolean }) {
  return (
    <section className="title-plate" inert={!visible} aria-labelledby="chosen-name">
      <div className="inscription">
        <p className="caption">{person.role}</p>
        <h2 id="chosen-name">{person.name}</h2>
        <ProfileLinks contact={person.contact} includeEmail />
      </div>
    </section>
  )
}
