import type { ProfileId } from '../../data/profile'

export type Vec3 = [number, number, number]

export interface BustProfileConfig {
  /** Base yaw in gallery chooser (radians; +Y axis turns front face toward +X / screen right). */
  galleryYaw: number
  /** Base yaw in individual profile view so the bust faces subtly toward the title plate. */
  profileYaw: number
  /** Normalized Y band [bottom, top] over which body turn blends smoothly into head turn. */
  neck: [number, number]
  /** Rotation centre (x, y, z) inside the neck, measured after uniform normalization. */
  pivot: Vec3
  /** Max yaw from center toward screen left / screen right (radians). */
  yawLeft: number
  yawRight: number
  /** Max head pitch up/down (radians). */
  pitch: number
  /** Fraction of head rotation carried by the chest/shoulders. */
  bodyFollow: number
  /** Camera framing span and Y center in profile view (model height = 2.0). */
  profileSpan: number
  profileCenter: number
  /** How strongly the GLB's vertex COLOR_0 modulates lighting (preserves sculpted eyes/hair/crevices). */
  colorStrength: number
  /** Subtle exposure tweak so both busts share balanced ivory density. */
  exposure: number
  /** Start and end of the feather at a cut shoulder edge, in model space. */
  rightEdge?: [number, number]
}

/**
 * Shared deep burgundy-red & warm ivory palette.
 * Keep in sync with `--print-wash` and typography colours in `src/components/scenes/developers.css`.
 */
export const DITHER_PALETTE = {
  /** Dark burgundy-red halftone shadow ink (dark enough for warm ivory dots to carry the form). */
  ink: '#2d090e',
  /** Deepest crevices and occluded shadows so the sculpture reads as a solid 3D form. */
  inkDeep: '#140305',
  /** Primary warm ivory halftone ink. */
  paper: '#efe5d4',
  /** Subtle bright champagne-ivory for rim sheen and occasional wake sparks. */
  accent: '#fff9ed',
} as const

export const DITHER_TUNING = {
  /** Light angles in view space (radians); key leans toward the cursor by `follow`. */
  lightAz: -0.68,
  lightEl: 0.48,
  lightFollow: 0.34,
  rim: [0.82, 0.38, -0.46] as Vec3,
  fill: [0.58, -0.14, 0.78] as Vec3,
  /** Tone curve and dither styling. */
  gamma: 0.90,
  rimAmt: 0.25,
  sheen: 0.36,
  deep: 0.26,
  /** Wake geometry and disturbance distances (CSS px). */
  wakeRadius: 47,
  wakeHalfLife: 0.32,
  minSpeed: 32,
  fullSpeed: 1050,
  scatter: 6.5,
  smear: 10,
  swirl: 5,
  lift: 8,
  sparks: 0.03,
  /** Critically damped head tracking on the front-facing scans. */
  stiffness: 9,
  idleDelay: 3.2,
  /** Intro particle assembly settling from the face outward. */
  introDelay: 0.08,
  introDuration: 1.65,
  /** Telephoto FOV avoids exaggerated perspective distortion on the face. */
  fov: (18 * Math.PI) / 180,
} as const

/** Per-model calibration matching the normalized [-1, +1] Y-up space returned by `loadSurface`. */
export const BUST_CONFIG: Record<ProfileId, BustProfileConfig> = {
  sushanth: {
    galleryYaw: 0.19,
    profileYaw: -0.17,
    neck: [-0.57, -0.245],
    pivot: [0.036, -0.315, -0.035],
    yawLeft: 0.17,
    yawRight: 0.21,
    pitch: 0.052,
    bodyFollow: 1 / 3,
    profileSpan: 2.06,
    profileCenter: 0.046,
    colorStrength: 0.89,
    exposure: 1.08,
    rightEdge: [0.635, 0.743],
  },
  asrith: {
    galleryYaw: -0.19,
    profileYaw: 0.16,
    neck: [-0.56, -0.265],
    pivot: [0.02, -0.33, -0.015],
    yawLeft: 0.21,
    yawRight: 0.17,
    pitch: 0.052,
    bodyFollow: 1 / 3,
    profileSpan: 2.10,
    profileCenter: 0.055,
    colorStrength: 0.86,
    exposure: 1.12,
  },
}

/** Gallery chooser framing so the base/socle rests squarely on `.light::after` (91.75% from top). */
export const GALLERY_FRAME = {
  span: 2.31,
  center: -0.07,
} as const
