import { useLayoutEffect, useState, type RefObject } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type { Profile } from '../data/profile'
import { entranceTimeline } from './entrance'
import { passageTimeline } from './passage'

gsap.registerPlugin(ScrollTrigger)
type Phase = 'opening' | 'reveal' | 'developers'

/** Native scrolling drives one sticky stage. The first unit is the entrance
 * and the second exists only while a developer is selected. */
export function useEntranceMotion(
  root: RefObject<HTMLElement | null>,
  selected: Profile | null,
  reduced: boolean,
  leave: () => void,
) {
  const [phase, setPhase] = useState<Phase>('opening')
  const [prepared, setPrepared] = useState(false)
  const [entered, setEntered] = useState(false)

  useLayoutEffect(() => {
    const container = root.current!
    const approach = container.querySelector<HTMLElement>('.approach')!
    const passage = container.querySelector<HTMLElement>('.passage')
    const stage = container.querySelector<HTMLElement>('.stage')!
    let near = approach.offsetHeight, far = passage?.offsetHeight ?? 0
    let width = stage.clientWidth
    let position = 0
    let entry: gsap.core.Timeline, path: gsap.core.Timeline | undefined

    function build() {
      return gsap.context(() => {
        entry = entranceTimeline(reduced)
        path = selected ? passageTimeline(container, selected, reduced) : undefined
      }, container)
    }
    let scene = build()

    function sync() {
      // A resize can clamp scrollY before the ResizeObserver fires. Preserve
      // the last position from the original layout until the new one is ready.
      if (near !== approach.offsetHeight || width !== stage.clientWidth) return
      const previous = position
      const y = Math.max(0, window.scrollY)
      position = y <= near || !far ? Math.min(y / near, 1) : 1 + (y - near) / far
      entry.progress(Math.min(position, 1))
      path?.progress(Math.max(0, position - 1))
      if (position > .02) setPrepared(true)
      setPhase(position >= .72 ? 'developers' : position >= .32 ? 'reveal' : 'opening')
      setEntered(position > 1.82)
      if (selected && previous >= .97 && position < .97) leave()
    }
    const trigger = ScrollTrigger.create({ start: 0, end: () => near + far, onUpdate: sync, onRefresh: sync })
    sync()

    const resize = new ResizeObserver(() => {
      if (approach.offsetHeight === near && stage.clientWidth === width) return
      near = approach.offsetHeight
      far = passage?.offsetHeight ?? 0
      width = stage.clientWidth
      const top = position < 1 ? near * position : near + (position - 1) * far
      scene.revert()
      scene = build()
      window.scrollTo({ top, behavior: 'instant' })
      trigger.refresh()
      sync()
    })
    resize.observe(stage)
    resize.observe(approach)
    return () => {
      resize.disconnect()
      trigger.kill()
      scene.revert()
    }
  }, [root, selected, reduced, leave])
  return { phase, prepared, entered }
}
