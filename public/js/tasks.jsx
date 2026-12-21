import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronRight, Plus } from 'lucide-react'
import {
  label,
  date,
  State,
  Pager,
  Title,
  Skills,
  Form,
  Field,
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
import { getTask, getMyTasks, closeTask, deleteTask, applyForTask } from './taskService.js'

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
  const submission = task.mySubmission
  const isStudent = me?.role === 'student'
  const applied = submission && submission.status !== 'withdrawn'
  const canApply = isStudent && !applied && task.status === 'open'

  async function handleApply(fields) {
    const { data } = await applyForTask(task._id, fields)
    notify('Application sent')
    navigate('/submissions/' + data._id)
  }

  async function handleClose() {
    if (
      !confirm('Close this task and end pending applications? Accepted students can still submit.')
    )
      return
    await closeTask(task._id)
    reload()
    notify('Task closed')
  }

  async function handleDelete() {
    if (!confirm('Delete this task and close any pending applications?')) return
    await deleteTask(task._id)
    navigate('/posted')
    notify('Task removed')
  }

  async function handleAdminRemoval() {
    if (!confirm('Remove task and withdraw active submissions?')) return
    await removeTask(task._id)
    navigate('/')
    notify('Task removed')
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
          {!me && task.status === 'open' && <SignInLink>Log in to apply</SignInLink>}
          {isStudent && applied && (
            <Link className="btn" to={'/submissions/' + submission._id}>
              {['pending', 'declined', 'closed'].includes(submission.status)
                ? 'View my application'
                : 'View my work'}
            </Link>
          )}
          {canApply && (
            <Form submit="Apply for task" onSave={handleApply}>
              <Field
                as="textarea"
                name="applicationMessage"
                label="Message to poster (optional)"
                placeholder="What makes you a good fit for this task?"
                maxLength={500}
              />
              <p>The poster will review your application before you can start work.</p>
            </Form>
          )}
          {owner && (
            <div className="row">
              {task.status !== 'closed' && (
                <>
                  {me.isVerified && (
                    <Link to={path + '/edit'} className="btn">
                      Edit task
                    </Link>
                  )}
                  <button className="btn light" onClick={() => action.run(handleClose)}>
                    Close task
                  </button>
                </>
              )}
              {!task.claimsCount && (
                <button className="danger" onClick={() => action.run(handleDelete)}>
                  Delete task
                </button>
              )}
            </div>
          )}
          {me?.role === 'admin' && (
            <button className="danger" onClick={() => action.run(handleAdminRemoval)}>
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
                  {t.pendingCount > 0 && (
                    <span className="status pending">{t.pendingCount} pending</span>
                  )}
                  <Status value={t.status} />
                  {t.status !== 'removed' && (
                    <span className="textlink">
                      Applicants &amp; work <ChevronRight />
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
