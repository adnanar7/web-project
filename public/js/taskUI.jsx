import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  X,
  ArrowUpRight,
  ChevronDown,
  Bookmark,
  Search,
  Clock3,
  Users,
  CalendarDays,
  SlidersHorizontal,
  LayoutGrid,
  CodeXml,
  PenTool,
  ChartNoAxesColumn,
  Feather,
  Telescope,
  Ellipsis,
} from 'lucide-react'
import {
  label,
  categories,
  Form,
  Field,
  State,
  Pager,
  Dialog,
  Skills,
  Organization,
} from './common.jsx'
import { useSession, useData } from './hooks.jsx'
import { getTasks } from './taskService.js'
import hero from '../images/hero.svg'

const icons = [LayoutGrid, CodeXml, PenTool, ChartNoAxesColumn, Feather, Telescope, Ellipsis]

export function Save({ task }) {
  const { saved, toggle } = useSession()
  const active = saved.includes(task._id)
  return (
    <button
      className={'save ' + (active ? 'marked' : '')}
      aria-pressed={active}
      aria-label={active ? 'Unsave task' : 'Save task'}
      onClick={() => toggle(task._id)}
    >
      <Bookmark fill={active ? 'currentColor' : 'none'} />
    </button>
  )
}

export function Facts({ task }) {
  const left = task.maxClaims - task.claimsCount
  return (
    <div className="facts">
      <span>
        <Clock3 />
        {task.estimatedHours} hrs
      </span>
      <span>
        <CalendarDays />
        Due{' '}
        {new Date(task.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
      </span>
      <span>
        <Users />
        {left} {left === 1 ? 'spot' : 'spots'} left
      </span>
    </div>
  )
}

function Card({ task }) {
  return (
    <article className="card panel">
      <div className="between">
        <Organization poster={task.poster} />
        <Save task={task} />
      </div>
      <h3>
        <Link to={'/tasks/' + task._id}>{task.title}</Link>
      </h3>
      <Skills items={task.skillsRequired} />
      <Facts task={task} />
      <div className="between cardfoot">
        <span className={'cat ' + task.category}>
          <i />
          {label(task.category)}
        </span>
        <Link to={'/tasks/' + task._id} className="textlink">
          View task <ArrowUpRight />
        </Link>
      </div>
    </article>
  )
}

export function Board({ bookmarks = false }) {
  const { saved } = useSession()
  const [filters, show] = useState(false)
  const [params, set] = useSearchParams()
  const search = params.get('search') || ''
  const category = params.get('category') || ''
  const sort = params.get('sort') || 'newest'
  function applySearchFilter(changes) {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries({ page: '', ...changes }))
      if (v) next.set(k, v)
      else next.delete(k)
    set(next)
  }
  const query = new URLSearchParams(params)
  query.set('limit', 12)
  if (bookmarks && saved.length) query.set('ids', saved.join(','))
  const none = bookmarks && !saved.length
  const data = useData(none ? null : getTasks, query.toString())
  const result = none ? { data: [], meta: { total: 0 } } : data
  const count = ['minHours', 'maxHours', 'skills'].filter((k) => params.get(k)).length
  return (
    <>
      {!bookmarks && (
        <section className="hero">
          <img src={hero} alt="" />
          <div>
            <h1>
              Small tasks. <em>Big proof.</em>
            </h1>
            <p>Take on real projects and build a verified portfolio.</p>
            <form
              className="search"
              key={search}
              onSubmit={(e) => {
                e.preventDefault()
                applySearchFilter({ search: e.target.search.value.trim() })
              }}
            >
              <Search />
              <input
                name="search"
                defaultValue={search}
                type="search"
                aria-label="Search tasks"
                maxLength="100"
                placeholder="Search tasks or skills…"
              />
              <button>Search</button>
            </form>
          </div>
        </section>
      )}
      <section className="board">
        <div className="between toolbar">
          <h2>
            {bookmarks ? 'Saved tasks' : search ? 'Search results' : 'Open tasks'}
            {result.meta && <span>{result.meta.total}</span>}
          </h2>
          <div className="row">
            <button className={'btn light ' + (count ? 'selected' : '')} onClick={() => show(true)}>
              <SlidersHorizontal />
              Filters{count ? ' (' + count + ')' : ''}
            </button>
            <div className="sort">
              <select
                aria-label="Sort tasks"
                value={sort}
                onChange={(e) => applySearchFilter({ sort: e.target.value })}
              >
                <option value="newest">Newest first</option>
                <option value="deadline">Due soonest</option>
                <option value="hours">Fewest hours</option>
              </select>
              <ChevronDown />
            </div>
          </div>
          <div className="categories">
            {['', ...categories].map((key, i) => {
              const Icon = icons[i]
              return (
                <button
                  key={key}
                  className={category === key ? 'active' : ''}
                  aria-pressed={category === key}
                  onClick={() => applySearchFilter({ category: key })}
                >
                  <Icon />
                  {label(key) || 'All tasks'}
                </button>
              )
            })}
          </div>
        </div>
        {(search || count > 0) && (
          <div className="row mb-5">
            {search && (
              <button className="subtle" onClick={() => applySearchFilter({ search: '' })}>
                “{search}” <X />
              </button>
            )}
            <button className="textlink" onClick={() => set({})}>
              Clear filters
            </button>
          </div>
        )}
        <State
          result={result}
          empty={
            none ? (
              <>
                Bookmark a task and it will appear here while it’s open.{' '}
                <Link className="textlink" to="/">
                  Browse tasks
                </Link>
              </>
            ) : (
              <>
                No open tasks match these filters.{' '}
                <button className="textlink" onClick={() => set({})}>
                  Reset filters
                </button>
              </>
            )
          }
        >
          {(tasks) => (
            <div className="cards">
              {tasks.map((task) => (
                <Card task={task} key={task._id} />
              ))}
            </div>
          )}
        </State>
        <Pager
          meta={result.meta}
          onPage={(page) => {
            applySearchFilter({ page })
            document.querySelector('.board').scrollIntoView()
          }}
        />
      </section>
      {filters && (
        <Dialog title="Filter tasks" close={() => show(false)}>
          <Form
            onSave={(fields) => {
              applySearchFilter(fields)
              show(false)
            }}
            submit="Apply filters"
            actions={
              <button
                className="subtle"
                type="button"
                onClick={() => {
                  applySearchFilter({ skills: '', minHours: '', maxHours: '' })
                  show(false)
                }}
              >
                Reset
              </button>
            }
          >
            <Field
              label="Skills (comma separated)"
              name="skills"
              defaultValue={params.get('skills') || ''}
              placeholder="React, Figma"
            />
            <div className="pair">
              {['minHours', 'maxHours'].map((key, i) => (
                <Field
                  key={key}
                  label={i ? 'Maximum hours' : 'Minimum hours'}
                  type="number"
                  min="1"
                  max="40"
                  name={key}
                  defaultValue={params.get(key) || ''}
                  placeholder={i ? '40' : '1'}
                />
              ))}
            </div>
          </Form>
        </Dialog>
      )}
    </>
  )
}
