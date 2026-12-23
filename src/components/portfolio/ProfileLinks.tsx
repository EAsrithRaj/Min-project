import { emailHref, socialHref } from '../../data/links'
import type { Profile } from '../../data/profile'
import './links.css'

export function OutwardArrow() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none">
      <path d="M3 13 13 3M3.5 3H13v9.5" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  )
}

export function ProfileLinks({ contact, includeEmail = false }: { contact: Profile['contact']; includeEmail?: boolean }) {
  const links = [
    { label: 'GitHub', href: socialHref('github', contact.github) },
    { label: 'LinkedIn', href: socialHref('linkedin', contact.linkedin) },
    { label: 'Email', href: includeEmail && emailHref(contact.email) },
  ]
  if (!links.some(link => link.href)) return null
  return (
    <div className="profile-links">
      {links.map(({ label, href }) => href && (
        <a key={label} href={href} target={href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer">
          {label}<OutwardArrow />
        </a>
      ))}
    </div>
  )
}
