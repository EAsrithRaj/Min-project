import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useReducedMotion } from './animations/useReducedMotion'
import { useEntranceMotion } from './animations/useEntranceMotion'
import { Navigation } from './components/layout/Navigation'
import { ArchiveDialog, type Destination, type Panel } from './components/layout/ArchiveDialog'
import { SceneControls } from './components/layout/SceneControls'
import { Atmosphere } from './components/scenes/Atmosphere'
import { Opening } from './components/scenes/Opening'
import { OpeningMorph, type MorphHandle } from './components/scenes/OpeningMorph'
import { Developers } from './components/scenes/Developers'
import { Guide } from './components/transitions/Guide'
import { TitlePlate } from './components/transitions/TitlePlate'
import { Portfolio } from './components/portfolio/Portfolio'
import type { PortraitTravel } from './components/particle-portrait/dither-engine'
import { profiles } from './data'
import type { Profile } from './data/profile'

const archiveTitle = document.title

function linkedProfile() {
  const id = new URLSearchParams(location.search).get('profile')
  return profiles.find(person => person.id === id) ?? null
}

export function Entrance() {
  const root = useRef<HTMLElement>(null)
  const distance = useRef<HTMLDivElement>(null)
  const passage = useRef<HTMLDivElement>(null)
  const focusAfterScroll = useRef<string | null>(null)
  const morphRef = useRef<MorphHandle | null>(null)
  const travel = useRef<PortraitTravel>({ progress: 0, scale: 1 }).current
  const [morphReady, setMorphReady] = useState(false)
  const [selected, setSelected] = useState<Profile | null>(linkedProfile)
  const [panel, setPanel] = useState<Panel | null>(null)
  const systemReduced = useReducedMotion()
  const [override, setOverride] = useState<boolean | null>(null)
  const reduced = override ?? systemReduced
  const clear = useCallback(() => setSelected(null), [])
  const setMorphHandle = useCallback((handle: MorphHandle | null) => {
    morphRef.current = handle
    if (handle && distance.current) {
      const p = Math.min(Math.max(0, window.scrollY) / Math.max(1, distance.current.offsetHeight), 1)
      handle.setProgress(p)
    }
  }, [])
  // A shared profile URL opens at the name. The ordinary URL still starts
  // with the fresco and both paths still support reverse scrolling.
  useLayoutEffect(() => {
    if (passage.current) {
      window.scrollTo({ top: distance.current!.offsetHeight + passage.current.offsetHeight, behavior: 'instant' })
    }
  }, [])

  useEffect(() => {
    document.title = selected ? selected.name + ' — ' + selected.role + ' | The Dark Archive' : archiveTitle
    const url = new URL(location.href)
    if (selected) url.searchParams.set('profile', selected.id)
    else url.searchParams.delete('profile')
    if (url.href !== location.href) history.replaceState(history.state, '', url)
  }, [selected])

  const { phase, prepared, entered, onScreen, controller } = useEntranceMotion(root, selected, reduced, clear, travel, morphRef, morphReady)
  const choosing = phase === 'developers'
  const step = selected ? 3 : choosing ? 2 : 1

  function go(top: number, instant = false) {
    controller.current?.stop(instant)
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
    } else if (destination === selected) {
      goToTitle()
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

  function showSection(target: HTMLElement) {
    controller.current?.stop()
    target.tabIndex = -1
    target.focus({ preventScroll: true })
    target.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' })
  }

  function visitSection(id: string) {
    setPanel(null)
    // Let the native dialog restore focus before moving to the chosen section.
    requestAnimationFrame(() => {
      const section = document.getElementById(id)
      if (section) showSection(section)
    })
  }

  function advance() {
    if (step === 1) showChoices()
    else if (step === 2) navigate('opening')
    else if (entered) showSection(root.current!.querySelector<HTMLElement>('.portfolio')!)
    else goToTitle()
  }
  return (
    <main className="sequence" ref={root} data-still={reduced || undefined} data-selected={selected?.id}>
      <div className="entrance-track">
        <div className="stage" data-phase={phase}>
          <Navigation reduced={reduced} hideUtilities={step === 1} toggleMotion={() => setOverride(!reduced)} openPanel={setPanel}
            onReset={() => navigate('opening')} />
          <Opening />
          <OpeningMorph active={!selected} reduced={reduced} onHandle={setMorphHandle} onReadyChange={setMorphReady} />
          <Developers travel={travel} onChoose={navigate} selected={selected} prepared={prepared} active={onScreen && phase !== 'opening' && !panel}
            still={reduced} entered={entered} interactive={choosing && !selected} />
          {selected && <>
            <Guide key={selected.id} profile={selected} />
            <TitlePlate person={selected} visible={entered} />
          </>}
          {(!choosing || entered) && <Atmosphere still={reduced || !!panel || !onScreen} />}
          <SceneControls step={step} entered={entered} onAction={advance} onReturn={showChoices}
            onArtwork={() => setPanel('artwork')} />
          <p className="sr-only" role="status">
            {selected ? `${selected.name} selected. ${entered ? 'Portfolio title.' : 'Opening profile.'}` : choosing ? 'Select a developer.' : ''}
          </p>
        </div>
        <div ref={distance} className="approach" />
        {selected && <>
          <div className="passage" ref={passage} />
          <div className="hero-exit" aria-hidden="true" />
        </>}
      </div>
      {selected && <Portfolio key={selected.id} person={selected} active={entered} onTop={goToTitle} onChange={showChoices} />}
      {panel && <ArchiveDialog panel={panel} navigate={navigate} visitSection={visitSection} onDismiss={() => setPanel(null)} />}
    </main>
  )
}
