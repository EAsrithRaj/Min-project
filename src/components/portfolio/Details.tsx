import { useState } from 'react'
import { localFile } from '../../data/links'
import type { HistoryEntry, Profile } from '../../data/profile'
import './details.css'

function History({ heading, entries }: { heading: 'Experience' | 'Education'; entries: HistoryEntry[] }) {
  const rows = entries.filter(item => item.title.trim())
  if (!rows.length) return null
  const id = heading.toLowerCase()
  return (
    <section id={id} className="details" aria-labelledby={id + '-heading'}>
      <h2 id={id + '-heading'}>{heading}</h2>
      <ol className="history">
        {rows.map((item, i) => (
          <li key={i}>
            {item.period?.trim() && <p className="caption">{item.period}</p>}
            <h3>{item.title}</h3>
            {item.organization?.trim() && <p className="organization">{item.organization}</p>}
            {item.description?.trim() && <p>{item.description}</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}

export function Details({ person }: { person: Profile }) {
  const [failed, setFailed] = useState<string>()
  const src = localFile(person.photograph?.src)
  const showPhoto = src && src !== failed
  const skills = person.skills.map(group => ({
    category: group.category.trim(),
    items: group.items.filter(item => item.trim()),
  })).filter(group => group.items.length)

  return (
    <>
      {(person.about.trim() || showPhoto) && (
        <section id="about" className="details" aria-labelledby="about-heading">
          <h2 id="about-heading">About</h2>
          <div className="about-copy">
            {showPhoto && <img loading="lazy" src={src} alt={person.photograph?.alt ?? ''}
              onError={() => setFailed(src)} />}
            {person.about.trim() && <p>{person.about}</p>}
          </div>
        </section>
      )}
      {!!skills.length && (
        <section id="skills" className="details" aria-labelledby="skills-heading">
          <h2 id="skills-heading">Technical <em>skills</em></h2>
          <dl className="skill-list">
            {skills.map(({ category, items }, i) => (
              <div key={i}>
                <dt className={category ? 'caption' : 'sr-only'}>{category || 'Skills'}</dt>
                <dd>{items.join(' · ')}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <History heading="Experience" entries={person.experience} />
      <History heading="Education" entries={person.education} />
    </>
  )
}
