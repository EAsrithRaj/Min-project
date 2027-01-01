import { gsap } from 'gsap'
import type { PortraitTravel } from '../components/particle-portrait/dither-engine'
import type { Profile } from '../data/profile'

/** Track the sculpture, foreground hand and name at different depths. */
export function passageTimeline(root: HTMLElement, person: Profile, reduced: boolean, travel: PortraitTravel) {
  const stage = root.querySelector<HTMLElement>('.stage')!
  const exhibition = root.querySelector<HTMLElement>('.exhibition')!
  const { clientWidth: width, clientHeight: height } = stage
  const compact = matchMedia('(max-aspect-ratio: 1/1)').matches
  const direction = person.side === 'right' ? 1 : -1
  const origin = direction === 1 ? '75% 50%' : '25% 50%'
  travel.scale = Math.min(1.61, height * (compact ? .46 : .78) / exhibition.offsetHeight,
    width * (compact ? .86 : .52) / exhibition.offsetHeight)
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
  // On a phone, recenter the portrait above the incoming name. In landscape
  // it crosses the midpoint to make space on the selected developer's side.
  const move = { duration: reduced ? .001 : .94, ease: 'power1.inOut' }
  return timeline
    .to('.travel', {
      x: -direction * (exhibition.offsetWidth / 4 + (compact ? 0 : width * .244)),
      y: height * (compact ? .325 : .46) - exhibition.offsetTop + exhibition.offsetHeight / 2,
      ...move,
    }, reduced ? .39 : 0)
    .to('.artwork', {
      scale: travel.scale,
      transformOrigin: origin, ...move,
    }, reduced ? .39 : 0)
    // Fill the gap while the still portrait is invisible and changes sides.
    .fromTo('.title-plate', { autoAlpha: 0 }, { autoAlpha: 1, duration: reduced ? .21 : .39 },
      reduced ? .29 : .42)
}

/** The sticky stage releases into ordinary document flow after this short pullback. */
export function heroExitTimeline(person: Profile) {
  const compact = matchMedia('(max-aspect-ratio: 1/1)').matches
  const origin = compact ? '50% 32.5%' : person.side === 'right' ? '25.6% 46%' : '74.4% 46%'
  return gsap.timeline({ paused: true, defaults: { ease: 'power1.in', duration: 1 } })
    .to('.arrival', { transformOrigin: origin, scale: .925, yPercent: compact ? -3 : -4 }, 0)
    .fromTo('.inscription', { '--lift': '0svh' }, { '--lift': compact ? '-5svh' : '-9svh' }, 0)
}
