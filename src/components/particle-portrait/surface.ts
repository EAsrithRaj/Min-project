import type { Study } from '../../assets/portraits/temporary/studies'

type Vec3 = [number, number, number]

// Transverse sections, from the plinth to the crown. Each row specifies
// elevation, half-width, front and back. Positive z faces the viewer.
const sections = [
  [-1.11, 1.16, .39, -.43], [-.92, 1.1, .46, -.44], [-.80, 1.05, .43, -.43],
  [-.68, .95, .4, -.40], [-.57, .72, .34, -.38], [-.46, .45, .268, -.36],
  [-.37, .329, .23, -.34], [-.22, .278, .188, -.335], [-.12, .256, .18, -.322],
  [-.073, .249, .253, -.305], [-.046, .253, .413, -.304], [-.006, .26, .508, -.307],
  [.064, .285, .51, -.318], [.112, .301, .482, -.325], [.18, .32, .501, -.36],
  [.24, .34, .454, -.395], [.29, .355, .458, -.442], [.35, .37, .452, -.49],
  [.44, .388, .43, -.53], [.50, .38, .421, -.54], [.585, .383, .47, -.54],
  [.676, .38, .467, -.526], [.78, .359, .431, -.488], [.87, .32, .37, -.42],
  [.96, .24, .282, -.32], [1.02, .15, .164, -.205], [1.05, .004, .012, -.016],
]
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}
const bell = (x: number, radius: number) => Math.exp(-((x / radius) ** 2))

export function sectionAt(y: number, study: Study) {
  let i = 0
  while (i < sections.length - 2 && sections[i + 1][0] < y) i++
  const a = sections[Math.max(i - 1, 0)], b = sections[i]
  const c = sections[i + 1], d = sections[Math.min(i + 2, sections.length - 1)]
  const t = Math.max(0, Math.min(1, (y - b[0]) / (c[0] - b[0])))
  function interpolate(k: number) {
    const m = (c[k] - a[k]) * (c[0] - b[0]) / (c[0] - a[0])
    const n = (d[k] - b[k]) * (c[0] - b[0]) / (d[0] - b[0])
    return b[k] + t * (m + t * (3 * (c[k] - b[k]) - 2 * m - n + t * (2 * (b[k] - c[k]) + m + n)))
  }
  const head = smooth((y + .38) / .36)
  const front = interpolate(2), back = interpolate(3)
  const width = interpolate(1) * (study.breadth * head + study.shoulder * (1 - head))
  const yaw = study.turn * (.29 + head * .71)
  const pitch = study.inclination * head
  const nose = .068 * bell(y - .32, .069) + .076 * bell(y - .395, .14)
  const crest = smooth((y - .63) / .32)

  return function ring(theta: number): Vec3 {
    const s = Math.sin(theta), c = Math.cos(theta)
    const x = width * s
    let z = (front + back) * .5 + (front - back) * .5 * c
    let h = y
    // Keep the features planar, like a sculptor's block study.
    if (head > 0 && c > 0) {
      z += nose * bell(s, .307) + .013 * bell(y - .388, .105) * bell(Math.abs(s) - .6, .26)
      z -= .023 * bell(y - .485, .052) * bell(Math.abs(s) - .44, .25)
      h += .085 * bell(y - .042, .183) * s * s
    }
    if (crest > 0) {
      const wave = .75 + (.33 * c + .24 * Math.sin(4 * theta + y * 6)) * (1 - smooth((y - .89) / .16))
      h += study.crown * crest * wave
      z += study.crown * crest * (.42 * c + .12 * Math.cos(4 * theta + y * 7)) * (1 - smooth((y - .91) / .14))
    }
    if (head < 1) {
      // Clavicle and the two sternomastoid ridges.
      z += (1 - head) * Math.max(0, c) * (.044 * bell(h - .17 * Math.abs(x) + .71, .052)
        + .026 * bell(Math.abs(x) - .296 - h * .4, .058))
      h -= .115 * s * s * smooth((-y - .4) * 3)
    }
    const depth = z * Math.cos(pitch) + h * Math.sin(pitch) + study.lean * head
    return [
      x * Math.cos(yaw) + depth * Math.sin(yaw),
      h * Math.cos(pitch) - z * Math.sin(pitch),
      depth * Math.cos(yaw) - x * Math.sin(yaw),
    ]
  }
}
