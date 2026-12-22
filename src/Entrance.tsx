import { useCallback, useRef, useState } from 'react'
import { useReducedMotion } from './animations/useReducedMotion'
import { useEntranceMotion } from './animations/useEntranceMotion'
import { usePassage } from './animations/usePassage'
import { Atmosphere } from './components/scenes/Atmosphere'
import { Opening } from './components/scenes/Opening'
import { Developers } from './components/scenes/Developers'
import { Guide } from './components/transitions/Guide'
import { TitlePlate } from './components/transitions/TitlePlate'
import { SceneControls } from './components/layout/SceneControls'
import type { Profile } from './data/profile'

export function Entrance() {
  const root = useRef<HTMLDivElement>(null)
  const distance = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<Profile | null>(null)
  const reduced = useReducedMotion()
  const { phase, prepared } = useEntranceMotion(root, reduced)
  const clear = useCallback(() => setSelected(null), [])
  const entered = usePassage(root, selected, reduced, clear)
  const choosing = phase === 'developers'
  const step = selected ? 3 : choosing ? 2 : 1

  function go(top: number, instant = false) {
    window.scrollTo({ top, behavior: reduced || instant ? 'instant' : 'smooth' })
  }
  function select(person: Profile) {
    go(distance.current!.offsetHeight, true)
    setSelected(person)
  }
  function showChoices() {
    go(distance.current!.offsetHeight, !!selected)
    clear()
  }
  function advance() {
    if (entered || step === 1) showChoices()
    else if (step === 2) go(0)
    else go(document.documentElement.scrollHeight)
  }
  return (
    <div className="sequence" ref={root} data-still={reduced || undefined} data-selected={selected?.id}>
      <main className="stage" data-phase={phase}>
        <Opening />
        <Developers onChoose={select} selected={selected} prepared={prepared} active={phase !== 'opening'}
          still={reduced} interactive={choosing && !selected} />
        {selected && <>
          <Guide key={selected.id} profile={selected} />
          <TitlePlate person={selected} visible={entered} />
        </>}
        <Atmosphere still={reduced} />
        <SceneControls step={step} entered={entered} onAction={advance} onReset={() => go(0)} />
        <p className="sr-only" role="status">
          {selected ? `${selected.name} selected. ${entered ? 'Portfolio title.' : 'Scroll to enter.'}` : choosing ? 'Select a developer.' : ''}
        </p>
      </main>
      <div ref={distance} className="approach" />
      {selected && <div className="passage" />}
    </div>
  )
}
