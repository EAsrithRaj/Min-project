import type { Panel } from './ArchiveDialog'

interface Props {
  reduced: boolean
  hideUtilities?: boolean
  toggleMotion: () => void
  openPanel: (panel: Panel) => void
  onReset: () => void
}

export function Navigation({ reduced, hideUtilities, toggleMotion, openPanel, onReset }: Props) {
  return (
    <header className="masthead">
      <button className="home" aria-label="Return to the opening" onClick={onReset}>
        <img src="/archive.svg" alt="" width="42" height="40" />
      </button>
      <div className="utilities" data-hidden={hideUtilities || undefined} inert={hideUtilities}>
        <button className="motion" aria-pressed={!reduced} onClick={toggleMotion}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            {reduced ? <path d="M5 2.5v13l10-6.5z" fill="currentColor" /> :
              <path d="M6 2.5v13m6-13v13" strokeWidth="2" stroke="currentColor"/>}
          </svg>
          <span>Motion <span className="setting">{reduced ? 'off' : 'on'}</span></span>
        </button>
        <button className="menu" aria-haspopup="dialog" onClick={() => openPanel('index')}>
          Index
          <svg width="24" height="14" viewBox="0 0 24 14" aria-hidden="true">
            <path d="M0 3H24M0 11H24" stroke="currentColor" strokeWidth="1.2" />
          </svg>
        </button>
      </div>
    </header>
  )
}
