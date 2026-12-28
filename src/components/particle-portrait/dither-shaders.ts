/* GLSL ES 3.00 shaders adapted from Heliotrope's 4-pass ordered-dither pipeline. */

/** Shared vertex deformation: head turns on the neck band (uNeck), chest follows slightly. */
const DEFORM = /* glsl */ `
uniform float uBaseYaw;
uniform float uHeadYaw;
uniform float uBodyYaw;
uniform float uHeadPitch;
uniform float uBodyPitch;
uniform vec2 uNeck;
uniform vec2 uNod;

vec3 yawRot(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
vec3 pitchPos(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  vec3 q = p - vec3(0., uNod.x, uNod.y);
  q = vec3(q.x, c * q.y - s * q.z, s * q.y + c * q.z);
  return q + vec3(0., uNod.x, uNod.y);
}
vec3 pitchDir(vec3 v, float a) {
  float c = cos(a), s = sin(a);
  return vec3(v.x, c * v.y - s * v.z, s * v.y + c * v.z);
}
void deform(inout vec3 p, inout vec3 n) {
  float w = smoothstep(uNeck.x, uNeck.y, p.y);
  float a = mix(uBodyYaw, uHeadYaw, w) + uBaseYaw;
  float b = mix(uBodyPitch, uHeadPitch, w);
  p = pitchPos(yawRot(p, a), b);
  n = normalize(pitchDir(yawRot(n, a), b));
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
  vShadow = uLightVP * vec4(p + n * 0.0055, 1.);
  gl_Position = uViewProj * vec4(p, 1.);
}`;

/**
 * Renders the lit sculpture at dither-cell resolution:
 * R = marble tone (shadow PCF, wrapped key, sky/fill, vertex relief, specular, rim)
 * G = subtle rim/specular highlight sheen
 * B = soft bottom hem mask in profile mode (1.0 everywhere in gallery mode)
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
out vec4 o;

float shadowAt(vec4 lp) {
  vec3 c = lp.xyz / lp.w * 0.5 + 0.5;
  if (c.x < 0. || c.y < 0. || c.x > 1. || c.y > 1. || c.z > 1.) return 1.;
  float k = uShadowTexel * 1.25;
  float s = texture(uShadow, vec3(c.xy + vec2(-k, -k), c.z));
  s += texture(uShadow, vec3(c.xy + vec2(k, -k), c.z));
  s += texture(uShadow, vec3(c.xy + vec2(-k, k), c.z));
  s += texture(uShadow, vec3(c.xy + vec2(k, k), c.z));
  return s * 0.25;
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
  float key = pow(wrapK, 1.38) * mix(0.20, 1., sh);
  float sky = 0.5 + 0.5 * N.y;
  float fill = max(dot(N, uFill), 0.);
  float facing = max(dot(N, V), 0.);
  float fres = pow(1. - facing, 2.5);
  float rim = fres * smoothstep(-0.32, 0.48, dot(N, uRim));

  float lum = key * 0.88 * mix(0.45, 1., marble);
  lum += (sky * 0.16 + fill * 0.13) * marble;
  vec3 H = normalize(uKey + V);
  float spec = pow(max(dot(N, H), 0.), 28.) * sh * marble;
  lum += spec * 0.15 + rim * uRimAmt;

  lum = pow(clamp(lum * uExposure, 0., 1.), uGamma);
  float sheen = clamp(rim * 1.1 + spec * 0.45 * smoothstep(0.68, 1., lum), 0., 1.) * uSheen;
  if (back) {
    lum *= 0.18;
    sheen = 0.;
  }
  // Curved shoulder vignette mask so profile busts dissolve organically with no flat cut line.
  float hem = mix(1., smoothstep(uHemRange.x, uHemRange.y, vLocalY + 0.19 * vLocalX * vLocalX), uHemMode);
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
uniform vec2 uDir;
out vec4 o;
void main() {
  vec4 p = texture(uPrev, vUv);
  float r = max(p.r * uDecay - 0.0045, 0.);
  vec2 vel = (p.gb * 2. - 1.) * uDecay;
  vec2 fc = gl_FragCoord.xy;
  vec2 pa = fc - uA;
  vec2 ba = uB - uA;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-3), 0., 1.);
  float d = length(pa - ba * h);
  float s = exp(-(d * d) / (uRadius * uRadius)) * uStrength;
  float add = clamp(s, 0., 1.);
  r = r + add * (1. - r);
  vel = mix(vel, uDir, clamp(s * 1.45, 0., 1.));
  o = vec4(r, vel * 0.5 + 0.5, 1.);
}`;

/**
 * Final print pass:
 * - Screen-space depth AO + cavity crease/ridge shading from 24-bit depth buffer
 * - 4x4 Bayer ordered dither into deep burgundy ink + warm ivory dots
 * - In interactive profile mode: wake-driven 30 Hz fizzing grain with directional smear,
 *   subtle curl swirl, upward lift, rare warm sparks, and intro assembly settling outward.
 */
export const COMP_FRAG = /* glsl */ `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uDepth;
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
  vec2 h = vec2(0.5);
  vec2 g = vec2(0.5);

  if (uInteractive > 0.5) {
    vec4 tr = texture(uTrail, uv);
    t = smoothstep(0.025, 0.9, tr.r);
    // Intro: dust settles outward from the face while keeping the silhouette coherent.
    float dist = length((cell - uIntroCenter) / uIntroRadius);
    t = max(t, clamp(uIntro * 2.35 - dist * 0.85, 0., 1.));

    if (t > 0.001) {
      float frame = floor(uTime * 30.);
      h = hash22(cell + frame * vec2(7.31, 3.17));
      g = hash22(cell.yx * 1.37 + frame * vec2(1.93, 5.29));
      vec2 dir = tr.gb * 2. - 1.;
      vec2 perp = vec2(-dir.y, dir.x);
      float eddy = sin(dot(uv, vec2(18., 13.)) + uTime * 3.8 + h.x * 6.2831);
      vec2 swirl = perp * eddy * uSwirl * t * (0.45 + 0.55 * g.y);
      float tt = t * t;
      vec2 off = (h - 0.5) * 2. * uScatter * t
        - dir * uSmear * tt * g.x
        + swirl
        + vec2(0., -uLift * tt * g.y);
      sc = clamp(cell + off, vec2(0.), uCells - 1.);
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
  lum *= mix(0.62, 1., dc.x);
  lum *= 1. - crease * 0.42;
  lum = clamp(lum + ridge * 0.065, 0., 1.);

  // Softly dissolve the lower shoulders in profile view via ordered dither and tone falloff.
  float hem = s.b;
  if (hem < 0.999) {
    float hemThreshold = bayer(cell + vec2(3., 1.));
    if (hem + 0.12 * t < hemThreshold) {
      o = vec4(0.);
      return;
    }
    lum *= mix(0.42, 1., hem);
  }

  float th = t > 0.001 ? mix(bayer(cell), g.x, smoothstep(0.04, 0.45, t)) : bayer(cell);
  vec3 col;
  if (lum > th) {
    col = uPaper;
    if (s.g > bayer(cell + vec2(2., 1.))) col = uAccent;
    if (uInteractive > 0.5 && h.y > 1. - uSparks * t * t) col = uAccent;
  } else {
    col = lum < uDeep * bayer(cell + vec2(1., 3.)) ? uInkDeep : uInk;
  }
  o = vec4(col * uAlpha, uAlpha);
}`;
