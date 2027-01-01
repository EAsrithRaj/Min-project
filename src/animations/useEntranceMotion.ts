import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type { Profile } from '../data/profile'
import { handSeparation } from '../components/particle-portrait/morph-engine'
import type { MorphHandle } from '../components/scenes/OpeningMorph'
import { entranceTimeline } from './entrance'
import type { PortraitTravel } from '../components/particle-portrait/dither-engine'
import { heroExitTimeline, passageTimeline } from './passage'
import { observeResistedScroll } from './resistedScroll'

gsap.registerPlugin(ScrollTrigger)
type Phase = 'opening' | 'reveal' | 'developers'

/** One playhead drives the existing sticky stage. Integer positions mark the
 * opening (0), chooser (1), profile title (2) and native portfolio boundary (3). */
export function useEntranceMotion(
  root: RefObject<HTMLElement | null>,
  selected: Profile | null,
  reduced: boolean,
  leave: () => void,
  travel: PortraitTravel,
  morphRef: RefObject<MorphHandle | null>,
  morphReady: boolean,
) {
  const [phase, setPhase] = useState<Phase>('opening')
  const [prepared, setPrepared] = useState(false)
  const [entered, setEntered] = useState(false)
  const [onScreen, setOnScreen] = useState(true)
  const controller = useRef<ReturnType<typeof observeResistedScroll> | null>(null)
  const gesture = useRef({ blockedDirection: 0, lastWheel: -Infinity, touchUntil: 0 })
  const position = useRef(0)
  const entry = useRef<gsap.core.Timeline | null>(null)
  const fallback = reduced || (!selected && !morphReady)

  // The GLBs may finish loading during a gesture. Swap just the opening
  // timeline so the active input and its velocity survive that change.
  useLayoutEffect(() => {
    const context = gsap.context(() => {
      entry.current = entranceTimeline(fallback).progress(Math.min(1, position.current))
    }, root)
    return () => context.revert()
  }, [root, selected, fallback])

  useLayoutEffect(() => {
    const container = root.current!
    const approach = container.querySelector<HTMLElement>('.approach')!
    const passage = container.querySelector<HTMLElement>('.passage')
    const exit = container.querySelector<HTMLElement>('.hero-exit')
    const stage = container.querySelector<HTMLElement>('.stage')!
    const adam = container.querySelector<HTMLElement>('.opening .hand--adam')
    const god = container.querySelector<HTMLElement>('.opening .hand--god')
    let near = approach.offsetHeight, far = passage?.offsetHeight ?? 0
    let hold = exit?.offsetHeight ?? 0
    const total = () => near + far + hold
    let width = stage.clientWidth
    let readingProgress = 0, lastWritten = NaN
    let measuring = false
    let path: gsap.core.Timeline | undefined
    let pullback: gsap.core.Timeline | undefined

    function applyHands(p: number) {
      if (!adam || !god) return
      const sep = handSeparation(p, stage.clientWidth, stage.clientHeight)
      adam.style.transform = `translate(${sep.left.x.toFixed(2)}px, ${sep.left.y.toFixed(2)}px) translateY(-53%) scale(${sep.left.scale.toFixed(4)})`
      god.style.transform = `translate(${sep.right.x.toFixed(2)}px, ${sep.right.y.toFixed(2)}px) translateY(-50%) scale(${sep.right.scale.toFixed(4)})`
    }

    function build() {
      return gsap.context(() => {
        path = selected ? passageTimeline(container, selected, reduced, travel) : undefined
        pullback = selected && !reduced ? heroExitTimeline(selected) : undefined
      }, container)
    }
    let scene = build()
    travel.draw?.()

    function render(next: number) {
      position.current = next
      const ent = Math.min(next, 1)
      entry.current!.progress(ent)
      if (!selected && !reduced) {
        applyHands(ent)
        morphRef.current?.setProgress(ent)
      }
      if (next > .02) setPrepared(true)
      if (path) {
        const progress = gsap.utils.clamp(0, 1, next - 1)
        path.progress(progress)
        const t = gsap.utils.clamp(0, 1, (progress - .06) / .65)
        const turn = reduced ? Number(progress >= .39) : t * t * (3 - 2 * t)
        if (travel.progress !== turn) {
          travel.progress = turn
          travel.draw?.()
        }
        pullback?.progress(Math.max(0, next - 2))
      }
      setPhase(next >= 1 ? 'developers' : next >= .14 ? 'reveal' : 'opening')
      setEntered(next >= (reduced ? 1.5 : 1.72))
    }

    function scrollTop(progress: number) {
      if (progress <= 1) return near * progress
      if (progress <= 2) return near + far * (progress - 1)
      return near + far + hold * (progress - 2)
    }

    function progressAt(y: number) {
      if (y < near - 1) return y / near
      if (!far || y <= near) return 1
      if (y < near + far) return 1 + (y - near) / far
      return hold ? 2 + Math.min(1, (y - near - far) / hold) : 2
    }

    function writeScroll(top: number) {
      window.scrollTo({ top, behavior: 'instant' })
      lastWritten = window.scrollY
    }

    const input = reduced ? null : observeResistedScroll({
      get progress() { return position.current },
      get end() { return total() },
      selected: !!selected,
      move(next) {
        // Mirror the unrounded playhead for sticky positioning and native handoff.
        writeScroll(scrollTop(next))
        render(next)
        if (selected && next <= 1) leave()
      },
    }, gesture.current)
    controller.current = input

    function trackScroll() {
      // ScrollTrigger also sees the controller's own writes. Only external
      // scrolls (navigation, scrollbar, accessibility) can reposition it.
      const y = Math.max(0, window.scrollY)
      if (y === lastWritten || measuring || input?.nativeTouch) return
      if (near !== approach.offsetHeight || width !== stage.clientWidth || hold !== (exit?.offsetHeight ?? 0)) return
      const previous = position.current
      input?.stop()
      lastWritten = y
      const next = progressAt(y)
      if (next !== previous) render(next)
      if (selected && previous >= 1 && next < 1) leave()
    }

    function trackReading() {
      // Native momentum can cross the sticky edge repeatedly at the same
      // offset. Clamp every scroll event, even if ScrollTrigger hasn't changed.
      if (input?.nativeTouch && window.scrollY !== lastWritten &&
          (position.current < 3 || window.scrollY < total())) {
        writeScroll(scrollTop(position.current))
      }
      if (!selected) return
      const extra = document.documentElement.scrollHeight - innerHeight - total()
      readingProgress = extra > 0 ? gsap.utils.clamp(0, 1, (window.scrollY - total()) / extra) : 0
    }

    const trigger = ScrollTrigger.create({
      start: 0, end: total, onUpdate: trackScroll,
      onRefreshInit: () => { measuring = true },
      onRefresh: () => { measuring = false },
    })
    render(progressAt(Math.max(0, window.scrollY)))
    lastWritten = window.scrollY
    if (selected && position.current === 1) {
      if (input) input.playSelection()
      else {
        writeScroll(scrollTop(2))
        render(2)
      }
    }
    trackReading()
    window.addEventListener('scroll', trackReading, { passive: true })

    const visibility = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting))
    visibility.observe(stage)
    const resize = new ResizeObserver(() => {
      if (approach.offsetHeight === near && stage.clientWidth === width &&
          far === (passage?.offsetHeight ?? 0) && hold === (exit?.offsetHeight ?? 0)) return
      near = approach.offsetHeight
      far = passage?.offsetHeight ?? 0
      hold = exit?.offsetHeight ?? 0
      width = stage.clientWidth
      const extra = Math.max(0, document.documentElement.scrollHeight - innerHeight - total())
      scene.revert()
      scene = build()
      travel.draw?.()
      writeScroll(scrollTop(position.current) + extra * readingProgress)
      trigger.refresh()
      render(position.current)
    })
    resize.observe(stage)
    resize.observe(approach)
    if (exit) resize.observe(exit)
    return () => {
      controller.current = null
      input?.dispose()
      window.removeEventListener('scroll', trackReading)
      resize.disconnect()
      visibility.disconnect()
      trigger.kill()
      scene.revert()
      if (adam) adam.style.transform = ''
      if (god) god.style.transform = ''
    }
  }, [root, selected, reduced, leave, travel, morphRef])
  return { phase, prepared, entered, onScreen, controller }
}
