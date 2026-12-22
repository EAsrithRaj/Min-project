// Abstract poses, unrelated to either developer's appearance.
export interface Study {
  seed: number
  turn: number
  inclination: number
  crown: number
  breadth: number
  shoulder: number
}

export const rising: Study = {
  seed: 712, turn: 1.22, inclination: -.12, crown: .035, breadth: .95, shoulder: 1,
}

export const resting: Study = {
  seed: 411, turn: -1.1, inclination: .105, crown: .087, breadth: 1.01, shoulder: 1.08,
}
