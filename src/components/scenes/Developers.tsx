import { useState } from 'react'
import { profiles } from '../../data'
import type { Profile, ProfileId } from '../../data/profile'
import { Portraits } from '../particle-portrait/Portraits'
import './developers.css'

interface DevelopersProps {
  onChoose: (choice: Profile) => void
  selected: Profile | null
  prepared: boolean
  active: boolean
  interactive: boolean
  still: boolean
}

export function Developers({ onChoose, selected, prepared, active, interactive, still }: DevelopersProps) {
  const [hover, setHover] = useState<ProfileId | null>(null)
  const [focus, setFocus] = useState<ProfileId | null>(null)
  const highlight = selected?.id ?? (interactive ? hover ?? focus : null)
  return (
    <section className="developers" aria-labelledby="developer-title" data-highlight={highlight} inert={!interactive}>
      <h2 id="developer-title" className="caption">Select a developer</h2>
      <div className="arrival">
      <div className="travel">
      <div className="exhibition">
        <div className="artwork">
        <div className="lights" aria-hidden="true">
          {profiles.map(({ id }) => <div key={id} className="light" />)}
        </div>
        {prepared && <Portraits active={active} still={still} selected={selected?.id ?? null} highlight={highlight} />}
        </div>
        <div className="choices">
          {profiles.map(person => (
            <button
              className="profile" key={person.id} data-person={person.id}
              onPointerEnter={event => { if (event.pointerType !== 'touch') setHover(person.id) }}
              onPointerLeave={() => setHover(null)}
              onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setFocus(person.id) }}
              onBlur={() => setFocus(null)}
              onClick={() => { setHover(null); setFocus(null); onChoose(person) }}
            >
              <span className="profile-name">{person.name}</span>
              <span className="role caption">{person.role}</span>
            </button>
          ))}
        </div>
      </div>
      </div>
      </div>
    </section>
  )
}
