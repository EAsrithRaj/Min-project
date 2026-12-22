import { Hand } from '../hand/Hand'
import './opening.css'

export function Opening() {
  return (
    <section className="opening" aria-labelledby="archive-title">
      <div className="reaching" role="img" aria-label="Two hands nearly touch in a detail from Michelangelo’s The Creation of Adam.">
        <Hand subject="adam" />
        <Hand subject="god" />
      </div>
      <div className="title-block">
        <h1 id="archive-title">The <em>Dark</em> Archive</h1>
        <p className="byline">
          Sushanth <span aria-hidden="true"/><span className="sr-only"> and </span> Asrith
        </p>
      </div>
    </section>
  )
}
