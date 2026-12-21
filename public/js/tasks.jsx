import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronRight, ArrowUpRight, Plus } from 'lucide-react'
import {
  label,
  date,
  State,
  Pager,
  Title,
  Skills,
  Status,
  Organization,
  SignInLink,
} from './common.jsx'
import { Save, Facts } from './taskUI.jsx'
import { Submissions } from './submissions.jsx'
import { Report } from './reports.jsx'
import { removeTask } from './adminService.js'
import { checkAuth } from './authService.js'
import { useSession, useData, useAction } from './hooks.jsx'
import { getTask, getMyTasks, closeTask, deleteTask, claimTask } from './taskService.js'

export function Task() {
  const { id } = useParams()
  const result = useData(getTask, id)
  return <State result={result}>{(task) => <Details task={task} reload={result.reload} />}</State>
}

function Details({ task, reload }) {
  const { me, notify } = useSession()
  const navigate = useNavigate()
  const action = useAction()
  const owner = me?._id === task.poster._id
  const path = '/tasks/' + task._id
  const submission = task.mySubmission?.status !== 'withdrawn' && task.mySubmission
  async function handleClaim() {
    const { data } = await claimTask(task._id)
    notify('Task claimed')
    navigate('/submissions/' + data._id)
  }
  function manage(kind) {
    const closing = kind === 'close'
    const admin = kind === 'remove'
    let question = 'Delete this task?'
    if (closing) question = 'Close this task to new claims?'
    if (admin) question = 'Remove task and withdraw active submissions?'
    if (!confirm(question)) return
    action.run(async () => {
      if (closing) await closeTask(task._id)
      else if (admin) await removeTask(task._id)
      else await deleteTask(task._id)
      if (closing) reload()
      else navigate(admin ? '/' : '/posted')
      notify(closing ? 'Task closed' : 'Task removed')
    })
  }
  return (
    <div className="stack">
      <Title
        title={task.title}
        back={owner ? '/posted' : '/'}
        backText={owner ? 'My tasks' : 'Task board'}
      >
        <Save task={task} />
      </Title>
      <div className="columns">
        <article className="panel stack">
          <div className="between">
            <Organization poster={task.poster} />
            <Status value={task.status} />
          </div>
          <hr />
          <h2>Project brief</h2>
          <p className="whitespace-pre-wrap">{task.description}</p>
          <b>{label(task.category)}</b>
          <Skills items={task.skillsRequired} />
          <Report task={task} />
        </article>
        <aside className="panel stack">
          <h2>Task details</h2>
          <Facts task={task} />
          <p>Deadline · {new Date(task.deadline).toLocaleString()}</p>
          {!me && task.status === 'open' && <SignInLink>Log in to claim</SignInLink>}
          {me?.role === 'student' &&
            (submission ? (
              <Link className="btn" to={'/submissions/' + submission._id}>
                View my submission
              </Link>
            ) : (
              task.status === 'open' && (
                <button
                  className="btn"
                  disabled={action.busy}
                  onClick={() => action.run(handleClaim)}
                >
                  Claim task <ArrowUpRight />
                </button>
              )
            ))}
          {owner && (
            <div className="row">
              {task.status !== 'closed' && (
                <>
                  {me.isVerified && (
                    <Link to={path + '/edit'} className="btn">
                      Edit task
                    </Link>
                  )}
                  <button className="btn light" onClick={() => manage('close')}>
                    Close task
                  </button>
                </>
              )}
              {!task.claimsCount && (
                <button className="danger" onClick={() => manage('delete')}>
                  Delete task
                </button>
              )}
            </div>
          )}
          {me?.role === 'admin' && (
            <button className="danger" onClick={() => manage('remove')}>
              Remove task
            </button>
          )}
          {action.alert}
        </aside>
      </div>
      {owner && <Submissions task={task} />}
    </div>
  )
}

export function Posted() {
  const [page, setPage] = useState(1)
  const result = useData(getMyTasks, page)
  const { me, setMe } = useSession()
  const action = useAction()
  return (
    <div className="stack">
      <Title title="My posted tasks">
        {me.isVerified && (
          <Link className="btn" to="/tasks/new">
            <Plus />
            Post a task
          </Link>
        )}
      </Title>
      {!me.isVerified && (
        <div className="panel stack">
          Your organization needs admin verification before you can publish.
          <button
            className="textlink"
            onClick={() => action.run(async () => setMe(await checkAuth()))}
          >
            Check verification
          </button>
          {action.alert}
        </div>
      )}
      <State result={result} empty="You haven’t posted any tasks yet.">
        {(tasks) => (
          <div className="panel rows">
            {tasks.map((t) => (
              <Link
                className="item"
                key={t._id}
                to={t.status === 'removed' ? '/posted' : '/tasks/' + t._id}
              >
                <div>
                  <h3>{t.title}</h3>
                  <p>
                    {t.claimsCount} / {t.maxClaims} claimed · Due {date(t.deadline)}
                  </p>
                </div>
                <div className="row">
                  <Status value={t.status} />
                  {t.status !== 'removed' && (
                    <span className="textlink">
                      Submissions <ChevronRight />
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </State>
      <Pager meta={result.meta} onPage={setPage} />
    </div>
  )
}
