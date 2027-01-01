import { gsap } from 'gsap'

/**
 * Scroll timeline for Opening -> Choose the Developer (p in [0, 1]).
 * In full-motion mode, the WebGL2 particle morph canvas carries the hands' silhouettes
 * continuously into Sushanth and Asrith's 3D busts between p=0.05 and p=0.93; the final
 * static ordered-dither sculptures cross-dissolve underneath only after convergence.
 */
export function entranceTimeline(reduced: boolean) {
  const timeline = gsap.timeline({ paused: true, defaults: { ease: 'none' } })
  if (reduced) {
    return timeline
      .to('.title-block', { autoAlpha: 0, duration: .32 }, .06)
      .to('.reaching', { autoAlpha: 0, duration: .32 }, .14)
      .fromTo('.stage', { '--print-wash': 0 }, { '--print-wash': 1, duration: .35 }, .18)
      .fromTo('.developers', { autoAlpha: 0 }, { autoAlpha: 1, duration: .34 }, .34)
      .fromTo('.artwork', { autoAlpha: 0 }, { autoAlpha: 1, duration: .34 }, .34)
      .fromTo('.choices', { autoAlpha: 0 }, { autoAlpha: 1, duration: .26 }, .48)
      .fromTo('#developer-title', { autoAlpha: 0 }, { autoAlpha: 1, duration: .22 }, .64)
      .to('.opening', { autoAlpha: 0, duration: .12 }, .50)
  }

  return timeline
    // Phase 1: spark and central title recede as hands begin moving apart.
    .fromTo('.reaching', { '--spark': 1 }, { '--spark': 0, duration: .15 }, .0)
    .to('.title-block', { autoAlpha: 0, scale: .94, yPercent: -14, duration: .22, ease: 'power1.inOut' }, .02)
    // Hand images dissolve right behind the pixel-aligned particle silhouettes (which take over at p=0.05..0.19).
    .to('.opening .hand--adam, .opening .hand--god', { autoAlpha: 0, duration: .14 }, .15)
    .to('.opening', { autoAlpha: 0, duration: .06 }, .29)
    // Subtle deep-burgundy wash intensifies seamlessly around the emerging busts.
    .fromTo('.stage', { '--print-wash': 0 }, { '--print-wash': 1, duration: .65 }, .10)
    // Keep `.developers` layout active while particles morph, revealing final static busts cleanly after arrival.
    .fromTo('.developers', { autoAlpha: 0 }, { autoAlpha: 1, duration: .01 }, .01)
    .fromTo('.artwork', { autoAlpha: 0 }, { autoAlpha: 1, duration: .14, ease: 'power1.inOut' }, .79)
    .fromTo('.choices', { autoAlpha: 0 }, { autoAlpha: 1, duration: .16 }, .80)
    .fromTo('#developer-title', { autoAlpha: 0 }, { autoAlpha: 1, duration: .16 }, .84)
}

