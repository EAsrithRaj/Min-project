import { lazy, Suspense, useState, type KeyboardEvent } from 'react'
import { profiles } from '../../data'
import type { Profile, ProfileId } from '../../data/profile'
import type { PortraitTravel } from '../particle-portrait/dither-engine'
import './developers.css'

const Portraits = lazy(() => import('../particle-portrait/Portraits'))

interface DevelopersProps {
  travel: PortraitTravel
  onChoose: (choice: Profile) => void
  selected: Profile | null
  prepared: boolean
  active: boolean
  interactive: boolean
  entered: boolean
  still: boolean
}

function pointToProfile(event: KeyboardEvent<HTMLDivElement>) {
  if (event.altKey || event.shiftKey || event.metaKey || event.ctrlKey) return
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  const buttons = event.currentTarget.querySelectorAll('button')
  buttons[event.key === 'ArrowLeft' ? 0 : 1].focus({ preventScroll: true })
}

export function Developers({ travel, onChoose, selected, prepared, active, interactive, entered, still }: DevelopersProps) {
  const [hover, setHover] = useState<ProfileId | null>(null)
  const [focus, setFocus] = useState<ProfileId | null>(null)
  const highlight = selected?.id ?? (interactive ? hover ?? focus : null)
  return (
    <section className="developers" aria-labelledby="developer-title" data-highlight={highlight}
      data-portrait={entered ? selected?.id : undefined} inert={!interactive && !entered} aria-hidden={!interactive}>
      <h2 id="developer-title" className="caption">Select a developer</h2>
      <p className="sr-only">Portraits of Sushanth and Asrith. Use the left or right arrow to change focus, then press Enter.</p>
      <div className="arrival">
        <div className="travel">
          <div className="exhibition">
            <div className="artwork">
              <div className="lights" aria-hidden="true">
                {profiles.map(({ id }) => <div key={id} className="light" data-lit={highlight && highlight === id} />)}
              </div>
              {prepared && <Suspense fallback={null}>
                <Portraits travel={travel} active={active} still={still} entered={entered}
                  selected={selected?.id ?? null} highlight={highlight} />
              </Suspense>}
            </div>
            <div className="choices" inert={!interactive} onKeyDown={pointToProfile}>
              {profiles.map(person => (
                <button
                  className="profile" key={person.id} data-person={person.id} data-lit={highlight && highlight === person.id}
                  onPointerEnter={event => { if (event.pointerType !== 'touch') setHover(person.id) }}
                  onPointerLeave={() => setHover(null)}
                  onFocus={event => {
                    if (event.currentTarget.matches(':focus-visible')) {
                      setHover(null)
                      setFocus(person.id)
                    }
                  }}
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
