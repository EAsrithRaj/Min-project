import type { Profile } from '../../data/profile'
import { emailHref } from '../../data/links'
import { OutwardArrow, ProfileLinks } from './ProfileLinks'
import { Projects } from './Projects'
import './portfolio.css'

interface PortfolioProps {
  person: Profile
  active: boolean
  onTop: () => void
  onChange: () => void
}

export function Portfolio({ person, active, onTop, onChange }: PortfolioProps) {
  const mailto = emailHref(person.contact.email)
  return (
    <section tabIndex={-1} aria-label={person.name + ' portfolio'} inert={!active} className="portfolio">
      {person.introduction.trim() && <p className="introduction">{person.introduction}</p>}
      <Projects person={person} />
      <footer className="contact" aria-labelledby="contact-heading">
        <h2 className="caption" id="contact-heading">Contact · {person.name}</h2>
        {mailto && <a className="mail" href={mailto}>{person.contact.email}<OutwardArrow /></a>}
        <ProfileLinks contact={person.contact} />
        <div className="end-links">
          <button onClick={onChange}>Switch profile</button>
          <button onClick={onTop}>Back to top ↑</button>
        </div>
      </footer>
    </section>
  )
}
