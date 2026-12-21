import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Flag } from 'lucide-react'
import {
  label,
  date,
  Form,
  Field,
  Options,
  State,
  Pager,
  Title,
  Dialog,
  Status,
} from './common.jsx'
import { useSession, useData } from './hooks.jsx'
import { createReport, getReports, resolveReport } from './reportService.js'

export function Report({ user, task }) {
  const { me, notify } = useSession()
  const [show, setShow] = useState(false)
  const ownerId = task ? task.poster?._id : user?._id
  if (!me || me._id === ownerId) return null

  async function handleReport(fields) {
    if (task) fields.reportedTask = task._id
    else fields.reportedUser = user._id
    await createReport(fields)
    setShow(false)
    notify('Report sent for review')
  }

  const title = task ? 'Report task' : 'Report user'
  return (
    <>
      <button className="subtle" onClick={() => setShow(true)}>
        <Flag />
        {title}
      </button>
      {show && (
        <Dialog title={title} close={() => setShow(false)}>
          <Form submit="Send report" onSave={handleReport}>
            <Field label="Reason">
              <select name="reason" required>
                <Options
                  values={[
                    'spam',
                    'fake_poster',
                    'inappropriate_content',
                    'misleading_task',
                    'other',
                  ]}
                  empty="Choose a reason"
                />
              </select>
            </Field>
            <Field label="Details (optional)" as="textarea" maxLength={500} name="details" />
          </Form>
        </Dialog>
      )}
    </>
  )
}

function Decision({ report, reload }) {
  const [choice, setChoice] = useState('resolve')
  const { notify } = useSession()

  async function handleDecision(fields) {
    if (!fields.action) delete fields.action
    if (fields.action && !confirm('Apply this moderation action?')) return
    await resolveReport(report._id, fields)
    notify('Report updated')
    reload()
  }

  return (
    <Form submit="Save decision" onSave={handleDecision}>
      <div className="pair">
        <Field label="Decision">
          <select name="decision" value={choice} onChange={(e) => setChoice(e.target.value)}>
            <Options values={['resolve', 'dismiss']} />
          </select>
        </Field>
        {choice === 'resolve' && (
          <Field label="Action">
            <select name="action">
              <option value="">No further action</option>
              {report.reportedTask ? (
                <option value="removeTask">Remove task</option>
              ) : (
                <option value="deactivateUser">Deactivate user</option>
              )}
            </select>
          </Field>
        )}
      </div>
      <Field label="Resolution note" name="note" as="textarea" maxLength={500} />
    </Form>
  )
}

export function Reports({ admin = false }) {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('pending')
  const result = useData(getReports, page, admin ? status : null)
  return (
    <div className="stack narrow">
      <Title
        title={admin ? 'Moderation queue' : 'My reports'}
        back={admin ? '/admin' : '/'}
        backText={admin ? 'Dashboard' : 'Task board'}
      >
        {admin && (
          <select
            className="compact"
            aria-label="Report status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(1)
            }}
          >
            <Options values={['pending', 'resolved', 'dismissed']} />
          </select>
        )}
      </Title>
      <State result={result} empty="No reports here.">
        {(items) =>
          items.map((r) => (
            <article className="stack panel" key={r._id}>
              <div className="between">
                <h3>{label(r.reason)}</h3>
                <Status value={r.status} />
              </div>
              <small>
                {date(r.createdAt)} {admin && ' · Reported by @' + r.reporter.username}
              </small>
              {r.reportedTask ? (
                <Link className="textlink" to={'/tasks/' + r.reportedTask._id}>
                  {r.reportedTask.title}
                </Link>
              ) : (
                <Link className="textlink" to={'/users/' + r.reportedUser.username}>
                  @{r.reportedUser.username}
                </Link>
              )}
              <p>{r.details}</p>
              {r.resolutionNote && <blockquote>{r.resolutionNote}</blockquote>}
              {admin && r.status === 'pending' && <Decision report={r} reload={result.reload} />}
            </article>
          ))
        }
      </State>
      <Pager meta={result.meta} onPage={setPage} />
    </div>
  )
}
