import type { Profile } from '../../data/profile'
import { cvHref, emailHref, socialHref } from '../../data/links'
import { OutwardArrow, ProfileLinks } from './ProfileLinks'
import { Projects } from './Projects'
import { Details } from './Details'
import { Interests } from './Interests'
import './portfolio.css'

interface PortfolioProps {
  person: Profile
  active: boolean
  onTop: () => void
  onChange: () => void
}

export function Portfolio({ person, active, onTop, onChange }: PortfolioProps) {
  const mailto = emailHref(person.contact.email)
  const cv = cvHref(person.cv)
  const showContact = Boolean(mailto || cv || socialHref('github', person.contact.github)
    || socialHref('linkedin', person.contact.linkedin))
  return (
    <section tabIndex={-1} aria-label={person.name + ' portfolio'} inert={!active} className="portfolio">
      {person.introduction.trim() && <section id="introduction" className="introduction" aria-label="Introduction">
        <p>{person.introduction}</p>
      </section>}
      <Projects person={person} />
      <Details person={person} />
      <Interests entries={person.interests} />
      <footer id={showContact ? 'contact' : undefined} className="contact"
        aria-labelledby={showContact ? 'contact-heading' : undefined}>
        {showContact && <h2 className="caption" id="contact-heading">Contact · {person.name}</h2>}
        {mailto && <a className="mail" href={mailto}>{person.contact.email}<OutwardArrow /></a>}
        <div className="contact-links">
          <ProfileLinks contact={person.contact} />
          {cv && <a className="download-cv" href={cv} download={person.name + '-CV.pdf'}>
            Download CV
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="none">
              <path d="M8 1v10M4 7l4 4 4-4M2 12v3h12v-3" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </a>}
        </div>
        <div className="end-links">
          <button onClick={onChange}>Switch profile</button>
          <button onClick={onTop}>Back to top ↑</button>
        </div>
      </footer>
    </section>
  )
}
