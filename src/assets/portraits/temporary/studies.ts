// Abstract poses, unrelated to either developer's appearance.
export interface Study {
  seed: number
  turn: number
  inclination: number
  crown: number
  breadth: number
  shoulder: number
  lean: number
}

export const rising: Study = {
  seed: 712, turn: 1.23, inclination: -.128, crown: .021, breadth: .94, shoulder: .96, lean: -.026,
}

export const resting: Study = {
  seed: 411, turn: -1.38, inclination: .16, crown: .139, breadth: 1.07, shoulder: 1.055, lean: .088,
}
