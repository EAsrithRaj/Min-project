import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector2, type Texture } from 'three'
import type { Cloud } from './cloud'
import type { PhotoCloud } from './photo'
export { portraitCenter, portraitHeight } from './cloud'

export const assemblySeconds = 1.95
export const sweepSeconds = 1.45

const vertexShader = /* glsl */`
  attribute vec2 shade;
  #ifdef PHOTO
    attribute vec2 diameters;
    uniform float compact;
  #endif
  uniform float time, assembly, sweep, pixelUnit, spacing, span, center, columnX;
  uniform float strength, motion, portrait;
  uniform vec2 gaze, lamp;
  uniform sampler2D flow;
  varying vec3 ink;
  varying float opacity, diameter, roundness;

  // Ordered halftone. Neighbouring cells exchange coverage in the midtones,
  // leaving rows of tiny negative dots in the highlights.
  float screen2(vec2 p) {
    p = mod(p, 2.);
    return 2. * abs(p.x - p.y) + p.y;
  }
  float threshold(vec2 p) {
    return (16. * screen2(p) + 4. * screen2(floor(p * .5))
      + screen2(floor(p * .25)) + .5) / 64.;
  }

  void main() {
    float phase = shade.y;
    float grain = fract(phase * 273.19);
    float speck = fract(phase * 1773.27);
    float angle = phase * 6.2831853;
    vec3 home = position;
    float value;
    float band = position.y - .49 * position.x - sweep;
    float shine = exp(-band * band * 71.);
    #ifdef PHOTO
      home.xy += motion * gaze * vec2(.073, -.103) * (position.z - .41);
      value = shade.x;
      diameter = mix(diameters.x, diameters.y, compact) * pixelUnit;
      opacity = min(1., pow(value,.65) * 1.08);
      roundness = 1.;
    #else
      // Register the screen to each sample's rest position. Hatching stays
      // locked to the face as the relief turns around the upper neck.
      vec2 spin = gaze * smoothstep(-.15,.19,position.y);
      vec2 c = cos(spin), s = sin(spin);
      mat3 turn = mat3(c.x,0.,-s.x, 0.,1.,0., s.x,0.,c.x)
                * mat3(1.,0.,0., 0.,c.y,s.y, 0.,-s.y,c.y);
      vec3 pivot = vec3(0., .174, .195);
      home = turn * (position - pivot) + pivot;
      vec3 n = normalize(turn * normal);
      vec3 key = normalize(vec3(-.56, .85, .65));
      float sun = max(0., dot(n, key));
      float bounce = max(0., dot(n, vec3(.58,.075,.48)));
      float rim = max(0., dot(n, vec3(.78,.53,-.34)));
      float marble = pow(shade.x, .76);
      vec2 delta = lamp - home.xy;
      float glint = exp(-dot(delta,delta) * 12.) * max(0., dot(n, normalize(vec3(delta,.63))));
      float light = .139 + .815 * sun + .163 * bounce + .68 * rim;
      // A broad reflected light opens the eye sockets without lifting the
      // darkest carved lines and pupils out of the red ground.
      float eye = 1. - smoothstep(.021, .063, abs(position.y - .47));
      eye *= smoothstep(.142, .25, position.z);
      float reflection = smoothstep(.1,.78,n.z) * smoothstep(.036,.34,shade.x);
      float luminance = marble * (light + .039 + eye * (.089 + .122 * max(n.z,0.))) + .24 * eye * reflection;
      value = mix(smoothstep(.052,.928,luminance),min(1.,1.147*luminance),.21);
      value = .029 + .957 * value + (.12 * glint + .176 * shine) * (.28 + .72 * marble);
      vec2 cell = floor((position.xy - vec2(0.,center)) / spacing + 1024.25);
      float order = threshold(cell);
      float tone = value + .102 * (speck - .5) + .063 * (grain - .5);
      float cut = mix(order, phase, .121);
      float coverage = smoothstep(cut - .123, cut + .123, tone);
      float fill = .47 + .601 * coverage + .092 * value;
      diameter = spacing * pixelUnit * fill * (.909 + .164 * grain);
      opacity = (.125 + .875 * coverage) * smoothstep(cut - .218,cut + .001,tone);
      float hem = smoothstep(center - span * .481,center - span * .358,position.y + (grain - .5) * .111 + .096 * position.x * position.x);
      opacity *= mix(1.,hem,portrait);
      roundness = mix(.95,.14,smoothstep(.42,.93,coverage)) * (.59 + .41 * speck);
      home.xy += spacing * (vec2(grain,speck)-.5) * (.101 + .117 * (1. - value));
    #endif

    float t = clamp((assembly - phase * .43) / .57, 0., 1.);
    float settle = t*t*(3.-2.*t);
    float flight = 4. * settle * (1. - settle);
    vec2 radial = vec2(sin(angle),cos(angle));
    vec3 start = vec3(radial * (span*.157 + .008 * (grain - .5)) + vec2(0.,center), .36);
    vec3 p = mix(start, home, settle);
    p += flight * vec3(.125 * sin(phase * 47. + time), .146 * cos(phase * 38.), .2 + grain * .36);
    p.xy += flight * radial * (.03 + .15 * grain);

    vec2 uv = (home.xy - vec2(0.,center)) / span;
    vec4 wake = texture2D(flow, vec2(.5 + (uv.x + columnX) * .25, uv.y + .5));
    vec2 drift = (wake.rg * 255. - 128.) / 127.;
    float energy = wake.b * settle * motion;
    float velocity = wake.a * settle * motion;
    float lift = smoothstep(.045,.62,energy + .56*velocity);
    // A fraction of the carving stays in focus beneath the moving dust.
    float facial = smoothstep(.078,.234,position.y) * (1. - smoothstep(.537,.698,position.y));
    float mobility = smoothstep(.164 + .239 * facial,.705,fract(phase * 159.67));
    float spinAngle = 6.2831853 * grain + time * (1. + 2.7 * speck)
      + dot(uv,vec2(12.1,17.4)) + 4.1 * energy;
    vec2 swirl = vec2(cos(spinAngle),sin(spinAngle));
    vec2 curl = vec2(sin(uv.y * 32. + 2.1 * time + 2. * uv.x),cos(uv.x * 28. - time * 1.64));
    vec2 spray = swirl * (.18 + 1.36*speck*speck) + curl * .333;
    float spread = (.082*energy + .086*velocity);
    p.xy += span * mobility * (spray * spread + drift * (.060 + .019 * speck) * motion * settle);
    p.z += spread * (phase - .5) * mobility;
    p.y += .0023 * motion * portrait * sin(time * 1.06 + position.y * .75);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);

    float dust = lift * mobility;
    opacity = mix(.32 + .32*grain,opacity,settle);
    opacity = mix(opacity, max(.36 + .36 * grain, opacity), dust * .58) * strength;
    diameter = mix(pixelUnit*.0035,diameter,settle) * (1. - .29*dust);
    diameter = max(.64,diameter);
    roundness = max(roundness, max(flight, dust));
    ink = mix(vec3(.948,.824,.706),vec3(1.,.952,.855),clamp(.21+.38*value+.31*grain+.18*shine,0.,1.));
    gl_PointSize = diameter + 1.33;
    if (opacity < .012) gl_Position = vec4(2.,2.,2.,1.);
  }
`

const fragmentShader = /* glsl */`
  varying vec3 ink;
  varying float opacity, diameter, roundness;
  void main() {
    vec2 xy = abs(gl_PointCoord * 2. - 1.);
    float shape = mix(max(xy.x,xy.y), length(xy),roundness);
    float edge = .5 * (shape * (diameter + 1.33) - diameter);
    gl_FragColor = vec4(ink, opacity * (1. - smoothstep(-.53,.53,edge)));
  }
`

export function makeParticles(cloud: Cloud | PhotoCloud, flow: Texture) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(cloud.positions, 3))
  const photo = 'diameters' in cloud
  if (photo) geometry.setAttribute('diameters', new BufferAttribute(cloud.diameters, 2))
  else geometry.setAttribute('normal', new BufferAttribute(cloud.normals, 3))
  geometry.setAttribute('shade', new BufferAttribute(cloud.shades, 2))
  const uniforms = {
    time: { value: 0 }, motion: { value: 1 }, assembly: { value: 1 }, sweep: { value: 3 },
    compact: { value: 0 }, pixelUnit: { value: 1 }, spacing: { value: photo ? 0 : cloud.spacing },
    span: { value: 1 }, center: { value: 0 }, columnX: { value: 0 }, flow: { value: flow },
    strength: { value: 1 }, portrait: { value: 0 },
    gaze: { value: new Vector2() }, lamp: { value: new Vector2(-.24, .62) },
  }
  const material = new ShaderMaterial({
    vertexShader, fragmentShader, uniforms, defines: photo ? { PHOTO: 1 } : {},
    transparent: true, depthTest: false, depthWrite: false,
  })
  const points = new Points(geometry, material)
  points.frustumCulled = false
  return {
    points, uniforms,
    density(small: boolean) {
      if (!photo) return
      uniforms.compact.value = small ? 1 : 0
      geometry.setDrawRange(0, small ? cloud.mobileCount : cloud.positions.length / 3)
    },
    dispose() { geometry.dispose(); material.dispose() },
  }
}
