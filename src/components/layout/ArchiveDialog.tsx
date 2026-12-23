import { useLayoutEffect, useRef, useState } from 'react'
import { profiles } from '../../data'
import type { Profile } from '../../data/profile'
import { Hand } from '../hand/Hand'
import './dialog.css'

export type Panel = 'index' | 'artwork'
export type Destination = 'opening' | 'developers' | Profile

interface DialogProps {
  panel: Panel
  onDismiss: () => void
  navigate: (destination: Destination) => void
  visitSection: (id: string) => void
}

export function ArchiveDialog({ panel, onDismiss, navigate, visitSection }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [sections, setSections] = useState<string[]>([])
  useLayoutEffect(() => {
    const sheet = dialog.current!
    if (panel === 'index') {
      // The rendered portfolio is the source of truth for optional sections.
      const targets = document.querySelectorAll('.portfolio:not([inert]) > [id]')
      setSections(Array.from(targets, target => target.id))
    }
    sheet.showModal()
    return () => sheet.close()
  }, [panel])

  return (
    <dialog className="archive-dialog" ref={dialog} aria-labelledby="panel-title" onCancel={onDismiss}
      onClick={event => { if (event.target === dialog.current) onDismiss() }}>
      <div className="sheet">
        <div className="sheet-header">
          <span className="caption">The Dark Archive</span>
          <button className="close" onClick={onDismiss} aria-label="Close">
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
              <path d="M2 2 20 20M20 2 2 20" stroke="currentColor" strokeWidth="1.4" />
            </svg>
          </button>
        </div>
        {panel === 'index' ? (
          <nav className="archive-index" aria-label="Archive index" data-portfolio={!!sections.length || undefined}>
            <h2 id="panel-title">Index</h2>
            {!!sections.length && <div className="section-links" role="group" aria-label="This portfolio">
              {sections.map(id => <button key={id} onClick={() => visitSection(id)}>
                {id.charAt(0).toUpperCase() + id.slice(1)} <span aria-hidden="true">↓</span>
              </button>)}
            </div>}
            <button onClick={() => navigate('opening')}><small>01</small>Opening</button>
            <button onClick={() => navigate('developers')}><small>02</small>Developers</button>
            {profiles.map(person => (
              <button key={person.id} onClick={() => navigate(person)}>
                <small aria-hidden="true">{person.side === 'left' ? '←' : '→'}</small>
                {person.name}
              </button>
            ))}
          </nav>
        ) : (
          <section className="artwork-info">
            <div className="detail" aria-hidden="true">
              <Hand subject="adam" />
              <Hand subject="god" />
            </div>
            <h2 id="panel-title">The Creation <em>of Adam</em></h2>
            <p className="artist">Michelangelo Buonarroti, c. 1511</p>
            <p>Fresco on the ceiling of the Sistine Chapel, Vatican City.</p>
            <p>Two details from the fresco guide you through the archive. Adam’s hand points toward Asrith. God’s hand points toward Sushanth.</p>
            <p className="credit">Public domain · Wikimedia Commons</p>
          </section>
        )}
      </div>
    </dialog>
  )
}
