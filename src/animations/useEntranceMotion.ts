import { useLayoutEffect, useState, type RefObject } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)
type Phase = 'opening' | 'reveal' | 'developers'

/** The stage is sticky in CSS. Only the native document scroll controls progress. */
export function useEntranceMotion(root: RefObject<HTMLElement | null>, reduced: boolean) {
  const [phase, setPhase] = useState<Phase>('opening')
  const [prepared, setPrepared] = useState(false)
  useLayoutEffect(() => {
    const stage = root.current!
    const distance = stage.querySelector<HTMLElement>('.approach')!
    const context = gsap.context(() => {
      const timeline = gsap.timeline({ paused: true, defaults: { ease: 'none' } })
      if (!reduced) {
        timeline
          .to('.reaching', { scale: .21, yPercent: -21, ease: 'power1.out', duration: .81 }, 0)
          .to('.title-block', { scale: .73, yPercent: -55, duration: .65 }, 0)
          .fromTo('.arrival', { scale: .8, yPercent: 20 }, { scale: 1, yPercent: 0, duration: .57, ease: 'power1.out' }, .34)
      }
      timeline
        .to('.title-block', { autoAlpha: 0, duration: .37 }, .045)
        .to('.reaching', { autoAlpha: 0, duration: reduced ? .26 : .34 }, reduced ? .24 : .45)
        .fromTo('.developers', { autoAlpha: 0 }, { autoAlpha: 1, duration: .37 }, .34)
        .fromTo('.choices', { autoAlpha: 0 }, { autoAlpha: 1, duration: .24 }, .5)
        .fromTo('#developer-title', { autoAlpha: 0 }, { autoAlpha: 1, duration: .2 }, .72)
        .to('.opening', { autoAlpha: 0, duration: .01 }, .8)
        .set('.opening', { visibility: 'hidden' }, 1)

      function render(progress: number) {
        timeline.progress(progress)
        if (progress > .02) setPrepared(true)
        setPhase(progress >= .72 ? 'developers' : progress >= .32 ? 'reveal' : 'opening')
      }
      const trigger = ScrollTrigger.create({
        trigger: stage,
        start: 'top top',
        end: () => '+=' + distance.offsetHeight,
        onUpdate: self => render(self.progress),
        onRefresh: self => render(self.progress),
      })
      render(trigger.progress)
    }, stage)
    return () => context.revert()
  }, [root, reduced])
  return { phase, prepared }
}
