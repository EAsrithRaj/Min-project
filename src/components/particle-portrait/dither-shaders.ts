/* GLSL ES 3.00 shaders adapted from Heliotrope's 4-pass ordered-dither pipeline. */

/** Shared vertex deformation: head turns on the neck band (uNeck), chest follows slightly. */
const DEFORM = /* glsl */ `
uniform float uBaseYaw;
uniform float uHeadYaw;
uniform float uBodyYaw;
uniform float uHeadPitch;
uniform float uBodyPitch;
uniform vec2 uNeck;
uniform vec3 uPivot;

vec3 yawRot(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
vec3 pitchDir(vec3 v, float a) {
  float c = cos(a), s = sin(a);
  return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z);
}
void deform(inout vec3 p, inout vec3 n) {
  float w = smoothstep(uNeck.x, uNeck.y, p.y);
  float a = mix(uBodyYaw, uHeadYaw, w) + uBaseYaw;
  float b = mix(uBodyPitch, uHeadPitch, w);
  // Two rigid regions with a narrow transition confined to the neck.
  vec3 q = yawRot(p - uPivot, a);
  vec3 normal = yawRot(n, a);
  float t = clamp((p.y - uNeck.x) / (uNeck.y - uNeck.x), 0., 1.);
  float dw = 6. * t * (1. - t) / (uNeck.y - uNeck.x);
  // Inverse transpose of the height-dependent turn in the blend region.
  vec3 bend = dw * (vec3(q.z, 0., -q.x) * (uHeadYaw - uBodyYaw)
                  + vec3(0., -q.z, q.y) * (uHeadPitch - uBodyPitch));
  normal.y -= dot(normal, bend) / max(0.5, 1. + bend.y);
  p = pitchDir(q, b) + uPivot;
  n = normalize(pitchDir(normal, b));
}
`;

export const SHADOW_VERT = /* glsl */ `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uLightVP;
${DEFORM}
void main() {
  vec3 p = aPos;
  vec3 n = aNormal;
  deform(p, n);
  gl_Position = uLightVP * vec4(p, 1.);
}`;

export const SHADOW_FRAG = /* glsl */ `#version 300 es
precision mediump float;
out vec4 o;
void main() { o = vec4(1.); }`;

export const MESH_VERT = /* glsl */ `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
uniform mat4 uViewProj;
uniform mat4 uLightVP;
${DEFORM}
out vec3 vP;
out vec3 vN;
out float vTone;
out float vLocalY;
out float vLocalX;
out vec4 vShadow;
void main() {
  vec3 p = aPos;
  vec3 n = aNormal;
  vLocalY = aPos.y;
  vLocalX = aPos.x;
  deform(p, n);
  vP = p;
  vN = n;
  vTone = dot(aColor, vec3(0.299, 0.587, 0.114));
  vShadow = uLightVP * vec4(p + n * 0.009, 1.);
  gl_Position = uViewProj * vec4(p, 1.);
}`;

/**
 * Renders the lit sculpture at dither-cell resolution:
 * R = marble tone (shadow PCF, wrapped key, sky/fill, vertex relief, specular, rim)
 * G = subtle rim/specular highlight sheen
 * B = coverage taper at scan edges and the lower profile hem
 * A = coverage
 */
export const MESH_FRAG = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 vP;
in vec3 vN;
in float vTone;
in float vLocalY;
in float vLocalX;
in vec4 vShadow;
uniform vec3 uKey;
uniform vec3 uRim;
uniform vec3 uFill;
uniform vec3 uCam;
uniform sampler2DShadow uShadow;
uniform float uShadowTexel;
uniform float uExposure;
uniform float uGamma;
uniform float uRimAmt;
uniform float uSheen;
uniform float uColorStrength;
uniform float uHemMode;
uniform vec2 uHemRange;
uniform vec2 uRightEdge;
out vec4 o;

float shadowAt(vec4 lp) {
  vec3 c = lp.xyz / lp.w * 0.5 + 0.5;
  if (c.x < 0. || c.y < 0. || c.x > 1. || c.y > 1. || c.z > 1.) return 1.;
  float k = uShadowTexel * 1.25;
  float s = texture(uShadow, vec3(c.xy + vec2(-k, -k), c.z));
  s += texture(uShadow, vec3(c.xy + vec2(k, -k), c.z));
  s += texture(uShadow, vec3(c.xy + vec2(-k, k), c.z));
  s += texture(uShadow, vec3(c.xy + vec2(k, k), c.z));
  return smoothstep(0., 1., s * 0.25);
}

void main() {
  vec3 N = normalize(vN);
  bool back = !gl_FrontFacing;
  if (back) N = -N;
  vec3 V = normalize(uCam - vP);
  float sh = shadowAt(vShadow);

  // Subtle marble tonal variation from GLB vertex colors (eyes, brows, locks, crevices).
  float marble = mix(1., pow(clamp(vTone, 0.04, 1.), 0.72), uColorStrength);

  float ndl = dot(N, uKey);
  float wrapK = clamp((ndl + 0.26) / 1.26, 0., 1.);
  float key = pow(wrapK, 1.38) * mix(0.49, 1., sh);
  float sky = 0.5 + 0.5 * N.y;
  float fill = max(dot(N, uFill), 0.);
  float facing = max(dot(N, V), 0.);
  float fres = pow(max(0., 1. - facing), 2.5);
  float rim = fres * smoothstep(-0.32, 0.48, dot(N, uRim));

  float lum = key * 0.88 * mix(0.45, 1., marble);
  lum += (sky * 0.16 + fill * 0.13) * marble;
  vec3 H = normalize(uKey + V);
  float spec = pow(max(dot(N, H), 0.), 28.) * sh * marble;
  lum += spec * 0.065 + rim * uRimAmt;

  lum = pow(clamp(lum * uExposure, 0., 1.), uGamma);
  float sheen = clamp(rim * 1.1 + spec * 0.45 * smoothstep(0.68, 1., lum), 0., 1.) * uSheen;
  if (back) {
    lum *= 0.18;
    sheen = 0.;
  }
  // The edge of the scan is visible on one shoulder. Feather it in model
  // space so the finish stays attached to the sculpture while it turns.
  float edge = 1. - smoothstep(uRightEdge.x, uRightEdge.y, vLocalX);
  float hem = mix(1., smoothstep(uHemRange.x, uHemRange.y, vLocalY - 0.16 * vLocalX * vLocalX), uHemMode);
  hem *= edge;
  if (hem < 0.005) discard;
  o = vec4(lum, sheen, hem, 1.);
}`;

export const FULLSCREEN_VERT = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

/** Ping-pong RGBA8 wake field: R = intensity, GB = encoded travel direction (0.5 = none). */
export const TRAIL_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uPrev;
uniform vec2 uA;
uniform vec2 uB;
uniform float uRadius;
uniform float uStrength;
uniform float uDecay;
uniform float uStep;
uniform vec2 uDir;
out vec4 o;
void main() {
  // Advect the previous stroke along its tangent, with a slow upward drift.
  vec2 px = 1. / vec2(textureSize(uPrev, 0));
  vec4 field = texture(uPrev, vUv);
  vec2 drift = (field.gb * 2. - 1.) * 10. + vec2(0., 4.);
  vec4 p = texture(uPrev, vUv - drift * field.r * uStep * px);
  float r = max(p.r * uDecay - 0.18 * uStep, 0.);
  vec2 vel = (p.gb * 2. - 1.) * uDecay;
  vec2 fc = gl_FragCoord.xy;
  vec2 pa = fc - uA;
  vec2 ba = uB - uA;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-3), 0., 1.);
  vec2 offset = (pa - ba * h) / uRadius;
  float s = exp(-dot(offset, offset) * 1.6) * uStrength;
  float add = clamp(s, 0., 1.);
  r = r + add * (1. - r);
  vec2 curl = vec2(-offset.y, offset.x);
  vel = mix(vel, normalize(uDir + curl * 0.85 + vec2(0., 0.0001)), clamp(s * 1.6, 0., 1.));
  o = vec4(r, vel * 0.5 + 0.5, 1.);
}`;

/**
 * Final print pass:
 * - Screen-space depth AO + cavity crease/ridge shading from 24-bit depth buffer
 * - 4x4 Bayer ordered dither into deep burgundy ink + warm ivory dots
 * - In interactive profile mode: coherent wake displacement with directional smear,
 *   curl, lift, and an intro that settles from the face outward.
 */
export const COMP_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform highp sampler2D uDepth;
uniform sampler2D uTrail;
uniform vec2 uCells;
uniform float uVpOrigin;
uniform float uCellPx;
uniform float uNear;
uniform float uFar;
uniform float uAoRadius;
uniform float uTime;
uniform float uInteractive;
uniform float uIntro;
uniform vec2 uIntroCenter;
uniform float uIntroRadius;
uniform float uScatter;
uniform float uSmear;
uniform float uSwirl;
uniform float uLift;
uniform float uDeep;
uniform float uSparks;
uniform float uAlpha;
uniform vec3 uInk;
uniform vec3 uInkDeep;
uniform vec3 uPaper;
uniform vec3 uAccent;
out vec4 o;

const float BAYER[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
float bayer(vec2 c) {
  ivec2 p = ivec2(mod(c, 4.));
  return (BAYER[p.x + p.y * 4] + 0.5) / 16.;
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float linearize(float d) {
  float ndc = d * 2. - 1.;
  return (2. * uNear * uFar) / (uFar + uNear - ndc * (uFar - uNear));
}

// Lightweight 8-tap screen-space AO and signed cavity shading derived from the 24-bit depth buffer.
vec2 depthShading(ivec2 sc, float z0) {
  ivec2 maxC = ivec2(uCells) - 1;
  float ao = 0.;
  float cav = 0.;
  float wSum = 0.;
  int r1 = max(1, int(round(uAoRadius)));
  int r2 = max(2, int(round(uAoRadius * 2.5)));
  const ivec2 DIRS[8] = ivec2[8](
    ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1),
    ivec2(1, 1), ivec2(-1, 1), ivec2(1, -1), ivec2(-1, -1)
  );
  for (int i = 0; i < 8; i++) {
    int rad = i < 4 ? r1 : r2;
    ivec2 tc = clamp(sc + DIRS[i] * rad, ivec2(0), maxC);
    float d = texelFetch(uDepth, tc, 0).r;
    if (d >= 0.9999) continue;
    float dz = z0 - linearize(d); // positive when neighbour is closer to camera (occlusion/crease)
    float range = i < 4 ? 0.095 : 0.19;
    float fade = 1. - smoothstep(range * 0.45, range, abs(dz));
    if (fade <= 0.) continue;
    float w = i < 4 ? 1.0 : 0.72;
    ao += clamp(dz * 7.5, 0., 1.) * fade * w;
    cav += dz * fade * w;
    wSum += w;
  }
  if (wSum < 0.001) return vec2(1., 0.);
  float occ = clamp(1. - (ao / wSum) * 0.72, 0.38, 1.);
  float cavity = clamp((cav / wSum) * 14.0, -1., 1.);
  return vec2(occ, cavity);
}

void main() {
  vec2 cell = floor((gl_FragCoord.xy - vec2(uVpOrigin, 0.)) / uCellPx);
  vec2 uv = (cell + 0.5) / uCells;

  float t = 0.;
  vec2 sc = cell;
  vec2 grain = hash22(cell);
  vec2 h = vec2(0.5);
  vec2 g = vec2(0.5);

  if (uInteractive > 0.5) {
    vec4 tr = texture(uTrail, uv);
    t = smoothstep(0.018, 0.96, tr.r);
    // Intro: dust settles outward from the face while keeping the silhouette coherent.
    float dist = length((cell - uIntroCenter) / uIntroRadius);
    float assembly = smoothstep(0., 1., uIntro * 1.65 + dist * 0.65 - 0.66);
    t = max(t, assembly * 0.85 * smoothstep(0., .24, uIntro));

    if (t > 0.001) {
      // Coherent motion instead of rerolling every displaced dot at 30 Hz.
      float phase = uTime * (3.8 + grain.y * 3.) + grain.x * 6.2831853;
      h = vec2(cos(phase), sin(phase)) * 0.5 + 0.5;
      g = hash22(cell.yx * 1.37 + 17.);
      vec2 dir = tr.gb * 2. - 1.;
      vec2 perp = vec2(-dir.y, dir.x);
      float eddy = sin(dot(cell, vec2(.061, .038)) - uTime * 4.);
      vec2 swirl = perp * eddy * uSwirl * t * (0.45 + 0.55 * g.y);
      float tt = t * t;
      vec2 off = (h - 0.5) * (0.6 + 1.8 * g.y) * uScatter * t
        - dir * uSmear * tt * g.x
        + swirl
        + vec2(0., -uLift * tt * g.y);
      // Leave some original marks in the wake to anchor the eyes, glasses
      // and outer contour, especially on a narrow touch screen.
      float mobile = 1. - smoothstep(340., 560., uCells.y);
      float loose = smoothstep(.16 + mobile * .11, .45, grain.y);
      sc = clamp(cell + round(off * loose), vec2(0.), uCells - 1.);
    }
  }

  ivec2 sci = ivec2(sc);
  vec4 s = texelFetch(uScene, sci, 0);
  if (s.a < 0.5) {
    o = vec4(0.);
    return;
  }

  float lum = s.r;
  float z0 = linearize(texelFetch(uDepth, sci, 0).r);
  vec2 dc = depthShading(sci, z0);
  // Dead zone keeps smooth forehead/cheek skin clean while deepening carved creases and ridges.
  float crease = smoothstep(0.18, 0.85, dc.y);
  float ridge = smoothstep(0.24, 0.90, -dc.y);
  lum *= mix(0.84, 1., dc.x);
  lum *= 1. - crease * 0.16;
  lum = clamp(lum + ridge * 0.026, 0., 1.);

  // An independent, stationary grain avoids locking the hem to the
  // Bayer screen. The taper has no repeating horizontal cut lines.
  float hem = smoothstep(grain.y * 0.46, 0.54 + grain.y * 0.46, s.b);
  float screen = bayer(cell) + (grain.x - .5) * .065;
  float threshold = mix(screen, g.x, smoothstep(0.03, 0.69, t) * 0.86);
  float print = smoothstep(threshold - 0.075, threshold + 0.075, lum);
  float sheen = smoothstep(0.18, 0.60, s.g) * 0.36;
  float spark = step(1. - uSparks * t * t, grain.x) * t * smoothstep(.35, .9, h.y);
  print = max(print, spark);
  vec3 stone = mix(uPaper, uAccent, max(sheen, spark));
  vec3 ink = mix(uInkDeep, uInk, smoothstep(0., uDeep, lum));
  // Keep the ground integrated with the site background, especially during
  // scattering so the wake looks like dust rather than rectangular holes.
  float inkAlpha = mix(0.70, 0.30, t);
  float alpha = mix(inkAlpha, 1., print) * hem * uAlpha;
  vec3 color = mix(ink * inkAlpha, stone, print);
  o = vec4(color * hem * uAlpha, alpha);
}`;
