import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUpRight, BadgeCheck, ChevronDown, SlidersHorizontal } from 'lucide-react'
import {
  categories,
  date,
  Field,
  label,
  Options,
  Pager,
  Rating,
  SearchForm,
  State,
} from './common.jsx'
import { useData, useFilters } from './hooks.jsx'
import { getTalentFeed } from './portfolioService.js'
import { RecruitActions, useShortlist } from './recruitment.jsx'

function ProjectPost({ entry, filterSkill, shortlist }) {
  const { student } = entry
  const portfolio = '/portfolio/' + student.username
  const project = '/entries/' + entry._id
  const initials = student.name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
  return (
    <article className="panel stack project-post">
      <div className="post-author">
        <span className="avatar" aria-hidden="true">
          {initials}
        </span>
        <div>
          <Link className="student-link" to={portfolio}>
            <b>{student.name}</b> <span>@{student.username}</span>
          </Link>
          {student.headline && <div>{student.headline}</div>}
          {student.institution && <small>{student.institution}</small>}
        </div>
        <time dateTime={entry.approvedAt}>{date(entry.approvedAt)}</time>
      </div>
      <div className="post-project">
        <div className="between">
          <h3>
            <Link to={project}>{entry.title}</Link>
          </h3>
          <Rating value={entry.rating} />
        </div>
        <div className="row post-meta">
          <span className="row">
            <BadgeCheck className="verified" />
            Approved by {entry.posterOrganization}
          </span>
          <span>{label(entry.category)}</span>
          <span>{entry.hoursSpent} hrs estimated</span>
        </div>
      </div>
      {entry.skillsDemonstrated.length > 0 && (
        <div className="tags">
          {entry.skillsDemonstrated.map((skill) => (
            <button
              key={skill}
              aria-label={'Filter by ' + skill}
              onClick={() => filterSkill(skill)}
            >
              {skill}
            </button>
          ))}
        </div>
      )}
      {entry.posterFeedback && <blockquote>“{entry.posterFeedback}”</blockquote>}
      <RecruitActions student={student} shortlist={shortlist} />
      <div className="between cardfoot">
        <Link className="textlink" to={project}>
          View project <ArrowUpRight />
        </Link>
        <Link className="btn light" to={portfolio}>
          View portfolio <ArrowUpRight />
        </Link>
      </div>
    </article>
  )
}

function Filters({ params, apply, clear }) {
  const [open, setOpen] = useState(false)
  const count = ['category', 'skill', 'minRating'].filter((key) => params.get(key)).length
  function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    apply({ ...fields, skill: fields.skill.trim() })
    setOpen(false)
  }
  return (
    <aside className="panel talent-filters">
      <div className="between">
        <h2 className="row">
          <SlidersHorizontal />
          Filters
        </h2>
        <button className="row show-filters" aria-expanded={open} onClick={() => setOpen(!open)}>
          <SlidersHorizontal />
          Filters {count ? '(' + count + ')' : ''}
          <ChevronDown />
        </button>
        <button className="textlink" onClick={clear}>
          Reset all
        </button>
      </div>
      <form className={'stack' + (open ? ' expanded' : '')} onSubmit={submit}>
        <Field label="Category">
          <select name="category" defaultValue={params.get('category') || ''}>
            <Options values={categories} empty="All categories" />
          </select>
        </Field>
        <Field
          name="skill"
          label="Project skill"
          maxLength={30}
          placeholder="e.g. React"
          defaultValue={params.get('skill') || ''}
        />
        <Field label="Minimum rating">
          <select name="minRating" defaultValue={params.get('minRating') || ''}>
            <option value="">Any rating</option>
            <option value="5">5 stars</option>
            <option value="4">4 stars and up</option>
            <option value="3">3 stars and up</option>
            <option value="2">2 stars and up</option>
          </select>
        </Field>
        <button className="btn">Apply filters</button>
      </form>
    </aside>
  )
}

export function Discover() {
  const shortlist = useShortlist()
  const { params, applyFilters, clearFilters } = useFilters()
  const location = useLocation()
  const query = new URLSearchParams(params)
  query.set('limit', 6)
  const result = useData(getTalentFeed, query.toString())
  function apply(changes) {
    applyFilters(changes)
    window.scrollTo(0, 0)
  }
  return (
    <div className="stack discover" key={location.key}>
      <section className="talent-banner">
        <div>
          <h1>
            Discover <em>Talent</em>
          </h1>
          <p>Explore student work approved by organizations.</p>
        </div>
        <SearchForm
          label="Search student projects"
          placeholder="Name, @user or skill"
          value={params.get('search') || ''}
          onSearch={apply}
        />
      </section>
      <div className="talent-layout">
        <Filters params={params} apply={apply} clear={clearFilters} />
        <section className="stack talent-feed" aria-label="Student projects">
          <div className="between toolbar">
            <h2 aria-live="polite">Projects {result.meta && <span>{result.meta.total}</span>}</h2>
            <div className="sort">
              <select
                aria-label="Sort projects"
                value={params.get('sort') || 'recent'}
                onChange={(event) => apply({ sort: event.target.value })}
              >
                <option value="recent">Most recent</option>
                <option value="rating">Highest rated</option>
              </select>
              <ChevronDown />
            </div>
          </div>
          <State
            result={result}
            empty={
              <>
                <span>No public projects found.</span>
                {params.size > 0 && (
                  <button className="textlink" onClick={clearFilters}>
                    Clear filters
                  </button>
                )}
              </>
            }
          >
            {(entries) =>
              entries.map((entry) => (
                <ProjectPost
                  key={entry._id}
                  shortlist={shortlist}
                  entry={entry}
                  filterSkill={(skill) => apply({ skill })}
                />
              ))
            }
          </State>
          <Pager meta={result.meta} onPage={(page) => apply({ page })} />
        </section>
      </div>
    </div>
  )
}
