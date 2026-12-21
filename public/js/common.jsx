import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronRight,
  ChevronLeft,
  X,
  BadgeCheck,
  Copy,
  Check,
  Star,
  Search,
} from 'lucide-react'
import { useAction } from './hooks.jsx'

export const strong = {
  minLength: 8,
  pattern: '(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9]).{8,}',
  title: 'At least 8 characters including uppercase, lowercase and a digit',
}
export const label = (s) => s?.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase())
export const date = (s) =>
  new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
export const tags = (s) =>
  s
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
export const categories = ['development', 'design', 'data', 'writing', 'research', 'other']
export const statuses = [
  'pending',
  'declined',
  'closed',
  'claimed',
  'submitted',
  'revision_requested',
  'approved',
  'rejected',
  'withdrawn',
]

const workLabels = {
  pending: 'Pending approval',
  claimed: 'Accepted',
  declined: 'Application rejected',
  closed: 'Application closed',
}

export const workLabel = (value) => workLabels[value] || label(value)

export function WorkStatus({ value }) {
  return <span className={'status ' + value}>{workLabel(value)}</span>
}

export function SearchForm({ value, label, placeholder, onSearch }) {
  function handleSearch(event) {
    event.preventDefault()
    const text = event.currentTarget.elements.search.value.trim()
    onSearch({ search: text })
  }

  return (
    <form className="search" role="search" key={value} onSubmit={handleSearch}>
      <Search />
      <input
        name="search"
        type="search"
        aria-label={label}
        maxLength={100}
        placeholder={placeholder}
        defaultValue={value}
      />
      <button>Search</button>
    </form>
  )
}

export function Form({
  onSave,
  children,
  submit = 'Save changes',
  className = '',
  actions,
  autoComplete,
}) {
  const { run, busy, alert } = useAction()

  function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const fields = Object.fromEntries(form)
    run(() => onSave(fields))
  }

  return (
    <form autoComplete={autoComplete} className={'stack ' + className} onSubmit={handleSubmit}>
      {children}
      {alert}
      <div className="row">
        <button disabled={busy} className="btn">
          {busy ? 'Saving…' : submit}
        </button>
        {actions}
      </div>
    </form>
  )
}

export function Field({ label: caption, children, as: Tag = 'input', ...props }) {
  return (
    <label className="field">
      <span>{caption}</span>
      {children || <Tag {...props} />}
    </label>
  )
}

export function Options({ values, empty, format = label }) {
  return (
    <>
      {empty && <option value="">{empty}</option>}
      {values.map((v) => (
        <option key={v} value={v}>
          {format(v)}
        </option>
      ))}
    </>
  )
}

export function State({ result, children, empty = 'Nothing here yet.' }) {
  if (result.error)
    return (
      <div className="panel center">
        <p role="alert">{result.error}</p>
        <button className="textlink" onClick={result.reload}>
          Try again
        </button>
      </div>
    )
  if (!result.data)
    return (
      <div className="center" role="status">
        Loading…
      </div>
    )
  if (Array.isArray(result.data) && !result.data.length)
    return <div className="panel center">{empty}</div>
  return children(result.data)
}

export function Pager({ meta, onPage }) {
  if (!meta || meta.pages <= 1) return null
  return (
    <div className="pager row">
      <button
        className="icon"
        aria-label="Previous page"
        disabled={meta.page === 1}
        onClick={() => onPage(meta.page - 1)}
      >
        <ChevronLeft />
      </button>
      Page {meta.page} of {meta.pages}
      <button
        className="icon"
        aria-label="Next page"
        disabled={meta.page >= meta.pages}
        onClick={() => onPage(meta.page + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  )
}

export function Title({ title, children, back = '/', backText = 'Task board' }) {
  return (
    <>
      <Link className="back" to={back}>
        <ArrowLeft />
        {backText}
      </Link>
      <div className="between">
        <h1>{title}</h1>
        {children}
      </div>
    </>
  )
}

export function Dialog({ title, children, close }) {
  const ref = useRef()
  useEffect(() => {
    const el = ref.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-label={title}
    >
      <div className="stack panel">
        <div className="between">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Skills({ items = [] }) {
  return (
    <div className="tags">
      {items.map((t) => (
        <span key={t}>{t}</span>
      ))}
    </div>
  )
}

export function Status({ value }) {
  return <span className={'status ' + value}>{label(value)}</span>
}

export function Rating({ value }) {
  return (
    <span className="rating">
      <Star fill="currentColor" />
      {value} / 5
    </span>
  )
}

export function Organization({ poster }) {
  const name = poster.organization || poster.name
  const idx = ['Orbit Studio', 'Stackline', 'Datawave'].indexOf(name)
  return (
    <Link to={'/users/' + poster.username} className="org">
      <span className={'tile logo' + idx}>
        <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
          {[
            <g stroke="currentColor" strokeWidth="3" transform="rotate(-35 20 20)">
              <ellipse cx="20" cy="20" rx="18" ry="7" />
              <circle cx="20" cy="20" r="12" />
            </g>,
            <path
              fill="currentColor"
              d="M3 13 20 4l17 9-17 9zm0 7 5-2.6 12 6.4 12-6.4 5 2.6-17 9zm0 7 5-2.6 12 6.4 12-6.4 5 2.6-17 9z"
            />,
            <path
              stroke="currentColor"
              strokeWidth="4.5"
              strokeLinecap="round"
              d="M5 20v5m6-12v17m6-23v19m6-12v19m6-23v17m6-12v5"
            />,
          ][idx] || (
            <text x="20" y="29" fontSize="26" fill="currentColor" textAnchor="middle">
              {name[0]}
            </text>
          )}
        </svg>
      </span>
      {name}
      {poster.isVerified && <BadgeCheck className="verified" aria-label="Verified poster" />}
    </Link>
  )
}

export function Share() {
  const [copied, set] = useState(false)
  return (
    <button
      className="btn light"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(location.href)
          set(true)
          setTimeout(() => set(false), 1800)
        } catch {
          window.prompt('Copy link', location.href)
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? 'Copied' : 'Copy link'}
    </button>
  )
}

export function SignInLink({ children = 'Log in' }) {
  const location = useLocation()
  return (
    <Link className="btn" to="/login" state={{ from: location.pathname + location.search }}>
      {children}
    </Link>
  )
}
