import type { Profile } from '../../data/profile'

/** End of the entrance. The portfolio can take over this slot in the next milestone. */
export function TitlePlate({ person, visible }: { person: Profile; visible: boolean }) {
  return (
    <section className="title-plate" inert={!visible} aria-labelledby="chosen-name">
      <div className="inscription">
        <p className="caption">Developer portfolio</p>
        <h2 id="chosen-name">{person.name}</h2>
      </div>
    </section>
  )
}
