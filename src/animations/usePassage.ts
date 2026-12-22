import { useLayoutEffect, useState, type RefObject } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type { Profile } from '../data/profile'

/** Move the sculpture, foreground hand, light and title at different depths. */
export function usePassage(
  root: RefObject<HTMLElement | null>,
  selected: Profile | null,
  reduced: boolean,
  leave: () => void,
) {
  const [entered, setEntered] = useState(false)

  useLayoutEffect(() => {
    if (!selected) {
      setEntered(false)
      return
    }
    const container = root.current!
    const get = (selector: string) => container.querySelector<HTMLElement>(selector)!
    const direction = selected.side === 'right' ? 1 : -1
    const near = get('.approach'), far = get('.passage')
    const stage = get('.stage'), exhibition = get('.exhibition')
    const media = gsap.matchMedia()
    media.add({ landscape: '(min-aspect-ratio: 1/1)', portrait: '(max-aspect-ratio: 1/1)' }, ctx => {
      const compact = ctx.conditions!.portrait
      const origin = direction === 1 ? '75% 50%' : '25% 50%'
      const timeline = gsap.timeline({ paused: true, defaults: { ease: 'none' } })
      timeline.to('.choices', { autoAlpha: 0, duration: .26 }, .03)
      if (reduced) {
        timeline
          .to('.guide', { autoAlpha: 0, duration: .27 }, 0)
          .to('.artwork', { autoAlpha: 0, duration: .2 }, .19)
          .to('.artwork', { autoAlpha: 1, duration: .26 }, .4)
      } else {
        timeline
          .to('.guide', {
            xPercent: compact ? 0 : -direction * 74, yPercent: compact ? -21 : 0,
            scale: 1.32, autoAlpha: 0, duration: .67, ease: 'power1.inOut',
          }, 0)
          .fromTo('.title-plate', { xPercent: compact ? 0 : direction * 58, yPercent: compact ? 16 : 0 },
            { xPercent: 0, yPercent: 0, ease: 'power2.out', duration: .68 }, .32)
          .fromTo('.inscription .caption', { yPercent: 80 }, { yPercent: 0, duration: .36 }, .57)
      }
      const move = { duration: reduced ? .001 : .94, ease: 'power1.inOut' }
      timeline
        .to('.travel', {
          x: () => -direction * (exhibition.offsetWidth / 4 + (compact ? 0 : stage.clientWidth * .244)),
          y: () => stage.clientHeight * (compact ? -.25 : -.17) + exhibition.offsetHeight / 2,
          ...move,
        }, reduced ? .39 : 0)
        .to('.artwork', {
          scale: () => Math.min(1.55, stage.clientHeight * (compact ? .47 : .76) / exhibition.offsetHeight,
            stage.clientWidth * (compact ? .8 : .56) / exhibition.offsetHeight),
          transformOrigin: origin, ...move,
        }, reduced ? .39 : 0)
        .fromTo('.title-plate', { autoAlpha: 0 }, { autoAlpha: 1, duration: .39 }, .42)
        .set('.guide', { visibility: 'hidden' }, 1)

      function render(progress: number) {
        timeline.progress(progress)
        setEntered(progress > .82)
      }
      const trigger = ScrollTrigger.create({
        start: () => near.offsetHeight,
        end: () => near.offsetHeight + far.offsetHeight,
        onUpdate: self => render(self.progress),
        onRefresh: self => { timeline.invalidate(); render(self.progress) },
      })
      render(trigger.progress)
      ScrollTrigger.create({
        start: () => near.offsetHeight - 24, end: () => near.offsetHeight,
        onLeaveBack: leave,
      })
    }, container)
    return () => media.revert()
  }, [root, reduced, selected, leave])
  return entered
}
