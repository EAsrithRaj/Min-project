import { useState } from 'react'
import { localFile, projectHref } from '../../data/links'
import type { Project } from '../../data/profile'
import { OutwardArrow } from './ProfileLinks'
import './projects.css'

interface ProjectCardProps {
  project: Project
  number: number
  ornament: string
}

export function ProjectCard({ project, number, ornament }: ProjectCardProps) {
  const [failed, setFailed] = useState<string>()
  const title = project.title?.trim()
  const contribution = project.contribution?.trim()
  const published = Boolean(title && contribution)
  const preview = published ? localFile(project.thumbnail?.src) : null
  const label = String(number).padStart(2, '0')
  const tags = project.technologies?.filter(tag => tag.trim())
  const links = [
    { label: 'Live site', href: projectHref('live', project.liveUrl) },
    { label: 'GitHub', href: projectHref('github', project.githubUrl) },
    { label: 'Case study', href: projectHref('caseStudy', project.caseStudyUrl) },
  ].filter((link): link is { label: string; href: string } => Boolean(link.href))

  return (
    <article className="project-card" data-reserved={!published || undefined}
      aria-label={published ? title : 'Reserved project slot ' + label}>
      <div className="display-case">
        {preview && preview !== failed ? (
          <img className="project-image" loading="lazy" src={preview} alt={project.thumbnail?.alt ?? ''}
            onError={() => setFailed(preview)} />
        ) : (
          <img className="ornament" loading="lazy" width="960" height="960" src={ornament} alt="" />
        )}
        {!published && <>
          <span className="case-number caption" aria-hidden="true">Nº {label}</span>
          <span className="case-status caption">Reserved</span>
        </>}
      </div>
      {published && <div className="project-record">
        {(project.category?.trim() || project.year?.trim()) && (
          <p className="caption">{[project.category, project.year].filter(item => item?.trim()).join(' · ')}</p>
        )}
        <h3>{title}</h3>
        {project.description?.trim() && <p>{project.description}</p>}
        <p><strong>Contribution</strong> {contribution}</p>
        {!!tags?.length && <ul aria-label="Technologies">{tags.map(tag => <li key={tag}>{tag}</li>)}</ul>}
        {!!links.length && <div className="project-actions">
          {links.map(({ label, href }) => <a key={label} href={href}
            target={href.startsWith('/') ? undefined : '_blank'} rel="noopener noreferrer">
            {label}<OutwardArrow />
          </a>)}
        </div>}
      </div>}
    </article>
  )
}
