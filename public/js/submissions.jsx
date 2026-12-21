import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronRight, ArrowUpRight, ClipboardCheck } from 'lucide-react'
import {
  date,
  statuses,
  Form,
  Field,
  Options,
  State,
  Pager,
  Title,
  Status,
  Rating,
  Organization,
} from './common.jsx'
import { Report } from './reports.jsx'
import { useSession, useData, useAction } from './hooks.jsx'
import {
  getSubmissions,
  getSubmission,
  submitWork,
  withdrawClaim,
  reviewSubmission,
} from './submissionService.js'

export function Submissions({ task }) {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const result = useData(getSubmissions, task?._id, page, status)
  const filter = (
    <select
      aria-label="Filter submissions"
      className="compact"
      value={status}
      onChange={(e) => {
        setStatus(e.target.value)
        setPage(1)
      }}
    >
      <Options values={statuses} empty="All statuses" />
    </select>
  )
  return (
    <div className="stack">
      {task ? (
        <div className="between">
          <h2>Submissions</h2>
          {filter}
        </div>
      ) : (
        <Title title="My work">{filter}</Title>
      )}
      <State
        result={result}
        empty={
          task || status ? (
            'No matching submissions.'
          ) : (
            <Link className="textlink" to="/">
              Find your first task
            </Link>
          )
        }
      >
        {(items) => (
          <div className="panel rows">
            {items.map((s) => (
              <Link className="item" key={s._id} to={'/submissions/' + s._id}>
                <div>
                  <h3>{task ? s.student.name : s.task.title}</h3>
                  <p>
                    {task
                      ? 'Claimed ' + date(s.claimedAt)
                      : s.task.poster.organization + ' · Due ' + date(s.task.deadline)}
                  </p>
                </div>
                <div className="row">
                  <Status value={s.status} />
                  <ChevronRight />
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

export function Submission() {
  const { id } = useParams()
  const result = useData(getSubmission, id)
  return (
    <State result={result}>
      {(submission) => <SubmissionView submission={submission} reload={result.reload} />}
    </State>
  )
}

function SubmissionView({ submission, reload }) {
  const { me, notify } = useSession()
  const { task, student, status } = submission
  const poster = me.role === 'poster'
  const owner = me.role === 'student'
  const action = useAction()
  const [decision, set] = useState('approve')
  const expired = Date.parse(task.deadline) <= Date.now()
  async function update(name, fields) {
    if (name === 'submit') await submitWork(submission._id, fields)
    else if (name === 'review') await reviewSubmission(submission._id, fields)
    else await withdrawClaim(submission._id)
    notify({ submit: 'Work submitted', review: 'Review saved', withdraw: 'Claim withdrawn' }[name])
    reload()
  }
  return (
    <div className="stack">
      <Title
        back={owner ? '/submissions' : poster ? '/tasks/' + task._id : '/admin'}
        backText={owner ? 'My work' : poster ? 'Submissions' : 'Dashboard'}
        title={task.title}
      >
        <Status value={status} />
      </Title>
      <div className="columns">
        <section className="panel stack">
          <Link to={'/portfolio/' + student.username} className="textlink">
            <ClipboardCheck />
            {student.name} · Portfolio
          </Link>
          <p>{task.description}</p>
          <p>
            Due {new Date(task.deadline).toLocaleString()} · {submission.revisionCount} of 2
            revisions
          </p>
          {task.status !== 'removed' && (
            <Link className="textlink" to={'/tasks/' + task._id}>
              Task details <ArrowUpRight />
            </Link>
          )}
          {submission.submissionLink && (
            <>
              <hr />
              <h2>Submitted work</h2>
              <a
                href={submission.submissionLink}
                target="_blank"
                rel="noopener noreferrer"
                className="textlink"
              >
                {submission.submissionLink} <ArrowUpRight />
              </a>
              <p>{submission.note}</p>
            </>
          )}
          {submission.feedback && (
            <>
              <b>Poster feedback</b>
              <blockquote>{submission.feedback}</blockquote>
            </>
          )}
          {submission.rating && <Rating value={submission.rating} />}
        </section>
        <aside className="panel stack">
          {owner &&
            ['claimed', 'revision_requested'].includes(status) &&
            (expired ? (
              <p>The submission deadline has passed.</p>
            ) : (
              <Form
                submit={status === 'claimed' ? 'Submit work' : 'Resubmit work'}
                onSave={(fields) => update('submit', fields)}
              >
                <h2>Deliver your work</h2>
                <Field
                  label="Project link"
                  name="submissionLink"
                  type="url"
                  required
                  placeholder="https://"
                  maxLength={500}
                  defaultValue={submission.submissionLink}
                />
                <Field
                  label="Note (optional)"
                  name="note"
                  as="textarea"
                  defaultValue={submission.note}
                  maxLength={1000}
                />
              </Form>
            ))}
          {owner && ['claimed', 'submitted', 'revision_requested'].includes(status) && (
            <>
              {status === 'submitted' && <p>Your work is awaiting review.</p>}
              <button
                className="danger"
                onClick={() =>
                  confirm('Withdraw this claim and free the slot?') &&
                  action.run(() => update('withdraw'))
                }
              >
                Withdraw claim
              </button>
              {action.alert}
            </>
          )}
          {poster && status === 'submitted' && (
            <Form
              submit="Save review"
              onSave={(fields) =>
                update('review', {
                  ...fields,
                  ...(fields.rating ? { rating: Number(fields.rating) } : {}),
                })
              }
            >
              <h2>Review work</h2>
              <Field label="Decision">
                <select name="decision" value={decision} onChange={(e) => set(e.target.value)}>
                  <option value="approve">Approve</option>
                  {!expired && submission.revisionCount < 2 && (
                    <option value="revise">Request revision</option>
                  )}
                  <option value="reject">Reject</option>
                </select>
              </Field>
              {decision === 'approve' && (
                <Field label="Rating">
                  <select name="rating" required>
                    <Options values={['5', '4', '3', '2', '1']} empty="Rate out of 5" />
                  </select>
                </Field>
              )}
              <Field
                name="feedback"
                label={decision === 'approve' ? 'Feedback (optional)' : 'Feedback'}
                as="textarea"
                maxLength={1000}
                required={decision !== 'approve'}
              />
            </Form>
          )}
          {status === 'approved' && (
            <Link className="textlink" to={'/portfolio/' + student.username}>
              View portfolio <ArrowUpRight />
            </Link>
          )}
          <Organization poster={task.poster} />
          <Report user={owner ? task.poster : student} />
        </aside>
      </div>
    </div>
  )
}
