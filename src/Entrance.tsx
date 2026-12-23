import { useCallback, useEffect, useRef, useState } from 'react'
import { useReducedMotion } from './animations/useReducedMotion'
import { useEntranceMotion } from './animations/useEntranceMotion'
import { Navigation } from './components/layout/Navigation'
import { ArchiveDialog, type Destination, type Panel } from './components/layout/ArchiveDialog'
import { SceneControls } from './components/layout/SceneControls'
import { Atmosphere } from './components/scenes/Atmosphere'
import { Opening } from './components/scenes/Opening'
import { Developers } from './components/scenes/Developers'
import { Guide } from './components/transitions/Guide'
import { TitlePlate } from './components/transitions/TitlePlate'
import { Portfolio } from './components/portfolio/Portfolio'
import type { Profile } from './data/profile'

export function Entrance() {
  const root = useRef<HTMLDivElement>(null)
  const distance = useRef<HTMLDivElement>(null)
  const passage = useRef<HTMLDivElement>(null)
  const focusAfterScroll = useRef<string | null>(null)
  const [selected, setSelected] = useState<Profile | null>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const systemReduced = useReducedMotion()
  const [override, setOverride] = useState<boolean | null>(null)
  const reduced = override ?? systemReduced
  const clear = useCallback(() => setSelected(null), [])
  const { phase, prepared, entered, onScreen } = useEntranceMotion(root, selected, reduced, clear)
  const choosing = phase === 'developers'
  const step = selected ? 3 : choosing ? 2 : 1

  function go(top: number, instant = false) {
    window.scrollTo({ top, behavior: reduced || instant ? 'instant' : 'smooth' })
  }

  // Move focus only after explicit navigation. Wheel and touch scrolling
  // never steal focus or replace the browser's normal scroll gestures.
  useEffect(() => {
    if (panel || !choosing || !focusAfterScroll.current) return
    const target = root.current!.querySelector<HTMLElement>(focusAfterScroll.current)
    target?.focus({ preventScroll: true })
    focusAfterScroll.current = null
  }, [panel, choosing, selected])

  const showChoices = useCallback(() => {
    focusAfterScroll.current = selected ? '[data-person="' + selected.id + '"]' : '.profile'
    go(distance.current!.offsetHeight, !!selected)
    clear()
  }, [selected, reduced, clear])

  useEffect(() => {
    if (!selected || panel) return
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') showChoices()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [selected, panel, showChoices])

  function navigate(destination: Destination) {
    setPanel(null)
    if (destination === 'opening') {
      focusAfterScroll.current = null
      go(0)
    } else if (destination === 'developers') {
      showChoices()
    } else {
      focusAfterScroll.current = '.advance'
      go(distance.current!.offsetHeight, true)
      setSelected(destination)
    }
  }

  function goToTitle() {
    go(distance.current!.offsetHeight + passage.current!.offsetHeight)
    root.current!.querySelector<HTMLElement>('.advance')?.focus({ preventScroll: true })
  }

  function advance() {
    if (step === 1) showChoices()
    else if (step === 2) navigate('opening')
    else if (entered) {
      const portfolio = root.current!.querySelector<HTMLElement>('.portfolio')!
      portfolio.focus({ preventScroll: true })
      portfolio.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' })
    } else goToTitle()
  }
  return (
    <main className="sequence" ref={root} data-still={reduced || undefined} data-selected={selected?.id}>
      <div className="entrance-track">
        <div className="stage" data-phase={phase}>
          <Navigation reduced={reduced} toggleMotion={() => setOverride(!reduced)} openPanel={setPanel}
            onReset={() => navigate('opening')} />
          <Opening />
          <Developers onChoose={navigate} selected={selected} prepared={prepared} active={onScreen && phase !== 'opening' && !panel}
            still={reduced} interactive={choosing && !selected} />
          {selected && <>
            <Guide key={selected.id} profile={selected} />
            <TitlePlate person={selected} visible={entered} />
          </>}
          <Atmosphere still={reduced || !!panel || !onScreen} />
          <SceneControls step={step} entered={entered} onAction={advance} onReturn={showChoices}
            onArtwork={() => setPanel('artwork')} />
          <p className="sr-only" role="status">
            {selected ? `${selected.name} selected. ${entered ? 'Portfolio title.' : 'Scroll to enter.'}` : choosing ? 'Select a developer.' : ''}
          </p>
        </div>
        <div ref={distance} className="approach" />
        {selected && <div className="passage" ref={passage} />}
      </div>
      {selected && <Portfolio key={selected.id} person={selected} active={entered} onTop={goToTitle} onChange={showChoices} />}
      {panel && <ArchiveDialog panel={panel} navigate={navigate} onDismiss={() => setPanel(null)} />}
    </main>
  )
}
