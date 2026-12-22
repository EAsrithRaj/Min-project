import { Atmosphere } from "./components/scenes/Atmosphere"
import { useReducedMotion } from "./animations/useReducedMotion"
import { Opening } from './components/scenes/Opening'

export function Entrance() {
  return (
    <main className="stage">
      <Opening />
      <Atmosphere still={useReducedMotion()} />
    </main>
  )
}
