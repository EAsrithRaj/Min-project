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
  const [onScreen, setOnScreen] = useState(true)

  useLayoutEffect(() => {
    const container = root.current!
    const approach = container.querySelector<HTMLElement>('.approach')!
    const passage = container.querySelector<HTMLElement>('.passage')
    const stage = container.querySelector<HTMLElement>('.stage')!
    let near = approach.offsetHeight, far = passage?.offsetHeight ?? 0
    let width = stage.clientWidth
    let position = 0, readingProgress = 0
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
      // Cache the position before rotation. Mobile browsers can change scrollY
      // by a few pixels or clamp it entirely before ResizeObserver runs.
      const extra = document.documentElement.scrollHeight - innerHeight - near - far
      readingProgress = far && extra > 0 ? gsap.utils.clamp(0, 1, (y - near - far) / extra) : 0
      position = y <= near || !far ? Math.min(y / near, 1) : Math.min(2, 1 + (y - near) / far)
      entry.progress(Math.min(position, 1))
      path?.progress(Math.max(0, position - 1))
      if (position > .02) setPrepared(true)
      setPhase(position >= .72 ? 'developers' : position >= .32 ? 'reveal' : 'opening')
      // Enable the portfolio as the name finishes appearing. A visitor can
      // pause or tap during the last part of the scroll, especially on touch.
      setEntered(position >= (reduced ? 1.5 : 1.72))
      if (selected && previous >= .97 && position < .97) leave()
    }
    // A full ScrollTrigger refresh briefly scrolls to zero for measurement.
    // Read the restored position before deciding that a visitor has left.
    let disposed = false, queued = false
    function scheduleSync() {
      if (queued) return
      queued = true
      queueMicrotask(() => {
        queued = false
        if (!disposed) sync()
      })
    }
    const trigger = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: scheduleSync, onRefresh: scheduleSync })
    sync()

    const visibility = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting))
    visibility.observe(stage)
    const resize = new ResizeObserver(() => {
      if (approach.offsetHeight === near && stage.clientWidth === width) return
      near = approach.offsetHeight
      far = passage?.offsetHeight ?? 0
      width = stage.clientWidth
      const extra = Math.max(0, document.documentElement.scrollHeight - innerHeight - near - far)
      const top = position < 1 ? near * position : near + (position - 1) * far + extra * readingProgress
      scene.revert()
      scene = build()
      window.scrollTo({ top, behavior: 'instant' })
      trigger.refresh()
      sync()
    })
    resize.observe(stage)
    resize.observe(approach)
    return () => {
      disposed = true
      resize.disconnect()
      visibility.disconnect()
      trigger.kill()
      scene.revert()
    }
  }, [root, selected, reduced, leave])
  return { phase, prepared, entered, onScreen }
}
