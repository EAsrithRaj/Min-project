import column from '../../assets/portfolio/column.webp'
import orbit from '../../assets/portfolio/orbit.webp'
import shell from '../../assets/portfolio/shell.webp'
import type { Profile } from '../../data/profile'
import { ProjectCard } from './ProjectCard'

export function Projects({ person }: { person: Profile }) {
  if (!person.projects.length) return null
  const decoration = person.side === 'left' ? [shell, column, orbit] : [orbit, column, shell]
  return (
    <section id="projects" className="projects" aria-labelledby="projects-heading">
      <div className="collection-heading">
        <h2 id="projects-heading">Project <em>exhibition</em></h2>
        <p className="caption">{person.name} <span aria-hidden="true">◆</span> {person.role}</p>
      </div>
      <div className="project-grid">
        {person.projects.map((project, i) =>
          <ProjectCard key={i} project={project} number={i + 1} ornament={decoration[i % decoration.length]} />)}
      </div>
    </section>
  )
}
