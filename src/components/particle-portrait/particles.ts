import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector2 } from 'three'
import type { Cloud } from './cloud'

// Both exports span -1..1. Frame the hair, face and mantle, leaving the
// pedestal out of the portrait. The loader's circle has this same centre.
export const portraitHeight = 1.66
export const portraitCenter = .23
export const assemblySeconds = 2.6
export const sweepSeconds = 1.85

const vertexShader = /* glsl */`
  attribute vec2 shade;
  uniform float time, motion, assembly, sweep, pixelUnit, scale;
  uniform vec2 gaze, lamp;
  varying vec3 ink;
  varying float opacity;

  void main() {
    float phase = shade.y;
    float grain = fract(phase * 273.19);
    float angle = phase * 6.2831853;
    // Rotate about the upper neck while keeping the pin and shoulders still.
    float neck = smoothstep(-.21, .135, position.y);
    vec2 spin = gaze * neck;
    vec2 c = cos(spin), s = sin(spin);
    mat3 turn = mat3(c.x,0.,-s.x, 0.,1.,0., s.x,0.,c.x)
              * mat3(1.,0.,0., 0.,c.y,s.y, 0.,-s.y,c.y);
    vec3 pivot = vec3(0., .045, -.035);
    vec3 home = turn * (position - pivot) + pivot;
    vec3 n = normalize(turn * normal);
    home += motion * (n * .00175 * sin(time * 1.36 + phase * 68.)
         + vec3(0., .0036, .0014) * sin(time * 1.18 + position.y * .7));

    // Start on the circumference at twelve o'clock, release in a clockwise
    // wave and arc toward the sculpted position at an independent depth.
    float t = clamp((assembly - phase * .44) / .56, 0., 1.);
    float settle = t < .5 ? 4. * t * t * t : 1. - 4. * pow(1. - t, 3.);
    vec2 radial = vec2(sin(angle), cos(angle));
    vec3 start = vec3(radial * (.259 + .012 * (grain - .5)) + vec2(0., .23), .36);
    float flight = sin(settle * 3.14159265);
    vec3 p = mix(start, home, settle);
    p += flight * vec3(.18 * sin(phase * 47. + time * .3), .18 * cos(phase * 38.), .2 + grain * .36);
    p.xy += flight * radial * (.03 + .14 * grain);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);

    float facing = smoothstep(-.28, .25, n.z);
    float key = max(0., dot(n, normalize(vec3(-.57, .83, .67))));
    float rim = pow(1. - clamp(abs(n.z), 0., 1.), 2.);
    vec3 ray = vec3(lamp, .81) - home;
    float highlight = max(dot(normalize(ray), n), 0.) / (1. + 5.2 * dot(ray, ray));
    float band = home.y - .52 * home.x - sweep;
    float shine = exp(-band * band * 75.);
    float value = pow(shade.x, .72) * (.37 + .52 * key + .54 * highlight + .19 * rim);
    value *= mix(.53, 1., facing);
    value = mix(.84, value, settle) + shine * (.085 + .3 * sqrt(value));
    ink = mix(vec3(.69, .48, .31), vec3(1., .91, .78), smoothstep(.13, .85, value));
    ink += vec3(.025, .05, .088) * shine;
    float fade = mix(1., smoothstep(-.594, -.33, position.y), settle);
    opacity = clamp(value * (1.08 + grain * .24), .035, 1.) * fade;
    float face = smoothstep(-.1, .07, position.y) * (1. - smoothstep(.57, .72, position.y)) * smoothstep(.17, .31, position.z);
    float diameter = mix(.0041 + .0052 * grain * grain, .00407 + .00215 * grain, face);
    diameter *= (1. + .22 * shine + flight * .32) * (.68 + .39 * min(1., value));
    gl_PointSize = max(1.14, pixelUnit * scale * diameter);
  }
`

const fragmentShader = /* glsl */`
  varying vec3 ink;
  varying float opacity;
  void main() {
    vec2 xy = gl_PointCoord * 2. - 1.;
    float d = dot(xy, xy);
    if (d > 1.) discard;
    gl_FragColor = vec4(ink, opacity * (1. - smoothstep(.2, 1., d)));
  }
`

export function makeParticles(cloud: Cloud) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(cloud.positions, 3))
  geometry.setAttribute('normal', new BufferAttribute(cloud.normals, 3))
  geometry.setAttribute('shade', new BufferAttribute(cloud.shades, 2))
  const uniforms = {
    time: { value: 0 }, motion: { value: 1 }, assembly: { value: 0 }, sweep: { value: 3 },
    pixelUnit: { value: 1 }, scale: { value: Math.sqrt(66000 / (cloud.positions.length / 3)) },
    gaze: { value: new Vector2() }, lamp: { value: new Vector2(-.24, .62) },
  }
  const material = new ShaderMaterial({
    vertexShader, fragmentShader, uniforms,
    transparent: true, depthTest: false, depthWrite: false,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  return { points, uniforms, dispose() { geometry.dispose(); material.dispose() } }
}
