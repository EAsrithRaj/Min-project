import controller from '../../assets/portfolio/controller.webp'
import flag from '../../assets/portfolio/flag.webp'
import type { Interest } from '../../data/profile'
import './interests.css'

const illustrations = { controller, flag }

export function Interests({ entries }: { entries: Interest[] }) {
  const interests = entries.filter(entry => entry.name.trim())
  if (!interests.length) return null
  return (
    <section className="interests" id="interests" aria-label="Personal interests">
      {interests.map(({ name, illustration, description }, index) => (
        <div key={index} className="interest" data-illustration={illustration}>
          {illustration && <img alt="" loading="lazy" decoding="async" width="1440" height="1440"
            src={illustrations[illustration]} />}
          <div className="interest-copy">
            <p className="caption">Personal interest</p>
            <h2>{name}</h2>
            {description?.trim() && <p className="interest-note">{description}</p>}
          </div>
        </div>
      ))}
    </section>
  )
}
