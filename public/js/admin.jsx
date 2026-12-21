import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { label, Options, State, Pager, Title, Status } from './common.jsx'
import { getStats, getUsers, verifyPoster, setUserStatus } from './adminService.js'
import { useSession, useData, useAction } from './hooks.jsx'

export function Admin() {
  const result = useData(getStats)
  return (
    <div className="stack">
      <Title title="Admin dashboard" />
      <State result={result}>
        {(stats) => (
          <>
            <div className="cards">
              <Link
                className="panel stack"
                to="/admin/users?role=poster&isVerified=false&isActive=true"
              >
                <h1>{stats.pendingPosters}</h1>
                <span className="textlink">
                  Posters awaiting verification <ArrowUpRight />
                </span>
              </Link>
              <Link className="panel stack" to="/admin/reports">
                <h1>{stats.pendingReports}</h1>
                <span className="textlink">
                  Pending reports <ArrowUpRight />
                </span>
              </Link>
              <section className="panel stack">
                <h1>{stats.approvalRate}%</h1>
                <p>Approval rate for final decisions</p>
              </section>
            </div>
            <div className="cards">
              {['users', 'tasks', 'submissions'].map((k) => (
                <section key={k} className="panel stack">
                  <h2>{label(k)}</h2>
                  {Object.entries(stats[k]).map(([key, n]) => (
                    <div className="between" key={key}>
                      <Status value={key} />
                      <b>{n}</b>
                    </div>
                  ))}
                  {k === 'users' && (
                    <Link to="/admin/users" className="textlink">
                      Manage users <ArrowUpRight />
                    </Link>
                  )}
                </section>
              ))}
            </div>
          </>
        )}
      </State>
    </div>
  )
}

function UserActions({ user, reload }) {
  const action = useAction()
  const { notify } = useSession()

  if (user.role === 'admin') return null

  async function toggleVerification() {
    await verifyPoster(user._id, { isVerified: !user.isVerified })
    reload()
    notify('User updated')
  }

  async function toggleAccount() {
    const verb = user.isActive ? 'Deactivate' : 'Activate'
    if (!confirm(verb + ' ' + user.name + '?')) return
    await setUserStatus(user._id, { isActive: !user.isActive })
    reload()
    notify('User updated')
  }

  return (
    <div className="row">
      {user.role === 'poster' && user.isActive && (
        <button className="btn light" onClick={() => action.run(toggleVerification)}>
          {user.isVerified ? 'Revoke verification' : 'Verify poster'}
        </button>
      )}
      <button
        className={user.isActive ? 'danger' : 'textlink'}
        onClick={() => action.run(toggleAccount)}
      >
        {user.isActive ? 'Deactivate' : 'Activate'}
      </button>
      {action.alert}
    </div>
  )
}

export function Users() {
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState(() => new URLSearchParams(location.search))
  const result = useData(getUsers, page, filters.toString())

  function handleFilter(event) {
    event.preventDefault()
    const next = new URLSearchParams()
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (value) next.set(name, value)
    }
    setPage(1)
    setFilters(next)
  }

  return (
    <div className="stack">
      <Title title="Manage users" back="/admin" backText="Dashboard" />
      <form className="panel filterrow" onSubmit={handleFilter}>
        <input
          name="search"
          aria-label="Search users"
          placeholder="Search users"
          defaultValue={filters.get('search') || ''}
        />
        <select name="role" aria-label="Role" defaultValue={filters.get('role') || ''}>
          <Options empty="All roles" values={['poster', 'student', 'recruiter', 'admin']} />
        </select>
        {['isVerified', 'isActive'].map((name, i) => (
          <select name={name} key={name} aria-label={name} defaultValue={filters.get(name) || ''}>
            <option value="">{i ? 'All accounts' : 'Any verification'}</option>
            <option value="true">{i ? 'Active' : 'Verified'}</option>
            <option value="false">{i ? 'Inactive' : 'Unverified'}</option>
          </select>
        ))}
        <button className="btn">Filter</button>
      </form>
      <State result={result} empty="No matching accounts.">
        {(users) => (
          <div className="panel rows">
            {users.map((u) => (
              <div className="item" key={u._id}>
                <div>
                  <b>
                    {u.name} {u.organization && ' · ' + u.organization}
                  </b>
                  <p>
                    {u.email} · @{u.username} · {u.role} · {u.isActive ? 'Active' : 'Inactive'}
                  </p>
                </div>
                <UserActions user={u} reload={result.reload} />
              </div>
            ))}
          </div>
        )}
      </State>
      <Pager meta={result.meta} onPage={setPage} />
    </div>
  )
}
