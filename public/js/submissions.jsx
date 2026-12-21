import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronRight, ArrowUpRight, ClipboardCheck } from 'lucide-react'
import {
  date,
  statuses,
  Form,
  Field,
  Options,
  Skills,
  State,
  Pager,
  Title,
  WorkStatus,
  workLabel,
  Rating,
  Organization,
} from './common.jsx'
import { Report } from './reports.jsx'
import { useSession, useData, useAction } from './hooks.jsx'
import {
  getSubmissions,
  getSubmission,
  decideApplication,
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
      <Options values={statuses} empty="All statuses" format={workLabel} />
    </select>
  )
  return (
    <div className="stack">
      {task ? (
        <div className="between">
          <h2>Applicants &amp; submissions</h2>
          {filter}
        </div>
      ) : (
        <Title title="My work">{filter}</Title>
      )}
      <State
        result={result}
        empty={
          task || status ? (
            'No matching applications or submissions.'
          ) : (
            <Link className="textlink" to="/">
              Find your first task
            </Link>
          )
        }
      >
        {(items) => (
          <div className="panel rows">
            {items.map((s) =>
              task ? (
                <Applicant key={s._id} item={s} />
              ) : (
                <Link className="item" key={s._id} to={'/submissions/' + s._id}>
                  <div>
                    <h3>{s.task.title}</h3>
                    <p>
                      {s.task.poster.organization} · Due {date(s.task.deadline)}
                    </p>
                  </div>
                  <div className="row">
                    <WorkStatus value={s.status} />
                    <ChevronRight />
                  </div>
                </Link>
              ),
            )}
          </div>
        )}
      </State>
      <Pager meta={result.meta} onPage={setPage} />
    </div>
  )
}

function Applicant({ item }) {
  const { student, ratingSummary } = item
  const path = '/submissions/' + item._id
  return (
    <article className="item applicant">
      <div className="stack">
        <div className="row">
          <Link to={path}>
            <h3>{student.name}</h3>
          </Link>
          <WorkStatus value={item.status} />
        </div>
        <div className="row">
          <Link className="textlink" to={'/portfolio/' + student.username}>
            @{student.username} · Portfolio <ArrowUpRight />
          </Link>
          {ratingSummary ? (
            <>
              <Rating value={Number(ratingSummary.average.toFixed(2))} />
              <span>
                {ratingSummary.count} public {ratingSummary.count === 1 ? 'project' : 'projects'}
              </span>
            </>
          ) : (
            <span>No public ratings yet</span>
          )}
        </div>
        {student.skills?.length > 0 && <Skills items={student.skills} />}
        {item.applicationMessage && item.status === 'pending' && <p>{item.applicationMessage}</p>}
      </div>
      <div className="stack">
        <p>Applied {date(item.appliedAt || item.claimedAt || item.createdAt)}</p>
        <Link className="textlink" to={path}>
          {item.status === 'pending' ? 'Review application' : 'View details'} <ChevronRight />
        </Link>
      </div>
    </article>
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
  const isPoster = me.role === 'poster'
  const isStudent = me.role === 'student'
  const expired = Date.parse(task.deadline) <= Date.now()
  const canDeliver = isStudent && ['claimed', 'revision_requested'].includes(status)
  const pending = status === 'pending'
  const canWithdraw = canDeliver || (isStudent && (pending || status === 'submitted'))
  const action = useAction()

  const backLinks = {
    student: { back: '/submissions', backText: 'My work' },
    poster: { back: '/tasks/' + task._id, backText: 'Applicants & submissions' },
    admin: { back: '/admin', backText: 'Dashboard' },
  }

  async function handleWithdraw() {
    if (!confirm(pending ? 'Withdraw this application?' : 'Withdraw this claim and free the slot?'))
      return
    await withdrawClaim(submission._id)
    notify(pending ? 'Application withdrawn' : 'Claim withdrawn')
    reload()
  }

  return (
    <div className="stack">
      <Title title={task.title} {...backLinks[me.role]}>
        <WorkStatus value={status} />
      </Title>
      <div className="columns">
        <section className="panel stack">
          <Link to={'/portfolio/' + student.username} className="textlink">
            <ClipboardCheck />
            {student.name} · Portfolio
          </Link>
          {pending && (
            <>
              {student.headline && <b>{student.headline}</b>}
              {student.skills?.length > 0 && <Skills items={student.skills} />}
              {submission.applicationMessage && (
                <>
                  <h3>Application message</h3>
                  <blockquote>{submission.applicationMessage}</blockquote>
                </>
              )}
              <hr />
              <h3>Project brief</h3>
            </>
          )}
          <p>{task.description}</p>
          <p>
            Due {new Date(task.deadline).toLocaleString()}
            {submission.claimedAt && ' · ' + submission.revisionCount + ' of 2 revisions'}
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
          {pending && isStudent && (
            <>
              <h2>Application sent</h2>
              <p>
                {task.status === 'filled'
                  ? 'All places are filled. Your application is still pending in case a place opens.'
                  : 'The poster will review your application. You can submit work once they accept you.'}
              </p>
              <button className="btn light" onClick={reload}>
                Check status
              </button>
            </>
          )}
          {pending && isPoster && <ApplicationReview submission={submission} reload={reload} />}
          {status === 'declined' && <p>The poster declined this application.</p>}
          {status === 'closed' && <p>This task closed before the application was accepted.</p>}
          {status === 'withdrawn' && <p>This application or claim was withdrawn.</p>}
          {isStudent && ['declined', 'closed', 'withdrawn'].includes(status) && (
            <Link className="textlink" to="/">
              Browse open tasks <ArrowUpRight />
            </Link>
          )}
          {isPoster && status === 'claimed' && <p>Waiting for the student to submit work.</p>}
          {canDeliver && expired && <p>The submission deadline has passed.</p>}
          {canDeliver && !expired && <DeliveryForm submission={submission} reload={reload} />}
          {canWithdraw && (
            <>
              {status === 'submitted' && <p>Your work is awaiting review.</p>}
              <button className="danger" onClick={() => action.run(handleWithdraw)}>
                {pending ? 'Withdraw application' : 'Withdraw claim'}
              </button>
              {action.alert}
            </>
          )}
          {isPoster && status === 'submitted' && (
            <ReviewForm submission={submission} expired={expired} reload={reload} />
          )}
          {status === 'approved' && (
            <Link className="textlink" to={'/portfolio/' + student.username}>
              View portfolio <ArrowUpRight />
            </Link>
          )}
          <Organization poster={task.poster} />
          <Report user={isStudent ? task.poster : student} />
        </aside>
      </div>
    </div>
  )
}

function ApplicationReview({ submission, reload }) {
  const { notify } = useSession()
  const action = useAction()
  const { task, student } = submission
  const remaining = task.maxClaims - task.claimsCount

  async function decide(decision) {
    if (decision === 'reject' && !confirm('Reject this application from ' + student.name + '?'))
      return
    await decideApplication(submission._id, decision)
    notify(decision === 'accept' ? 'Student accepted' : 'Application rejected')
    reload()
  }

  return (
    <>
      <h2>Review application</h2>
      <p>
        {remaining
          ? 'Accepting ' +
            student.name +
            ' reserves a place and unlocks submission. Places left: ' +
            remaining +
            '.'
          : 'All places are filled. You can leave this application pending in case a place opens.'}
      </p>
      <button
        className="btn"
        disabled={action.busy || !remaining}
        onClick={() => action.run(() => decide('accept'))}
      >
        Accept application
      </button>
      <button
        className="danger"
        disabled={action.busy}
        onClick={() => action.run(() => decide('reject'))}
      >
        Reject application
      </button>
      {action.alert}
    </>
  )
}

function DeliveryForm({ submission, reload }) {
  const { notify } = useSession()
  const button = submission.status === 'claimed' ? 'Submit work' : 'Resubmit work'

  async function handleSubmit(fields) {
    await submitWork(submission._id, fields)
    notify('Work submitted')
    reload()
  }

  return (
    <Form submit={button} onSave={handleSubmit}>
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
  )
}

function ReviewForm({ submission, expired, reload }) {
  const { notify } = useSession()
  const [decision, setDecision] = useState('approve')
  const approving = decision === 'approve'
  const canRevise = !expired && submission.revisionCount < 2

  async function handleReview(fields) {
    if (approving) fields.rating = Number(fields.rating)
    await reviewSubmission(submission._id, fields)
    notify('Review saved')
    reload()
  }

  return (
    <Form submit="Save review" onSave={handleReview}>
      <h2>Review work</h2>
      <Field label="Decision">
        <select name="decision" value={decision} onChange={(e) => setDecision(e.target.value)}>
          <option value="approve">Approve</option>
          {canRevise && <option value="revise">Request revision</option>}
          <option value="reject">Reject</option>
        </select>
      </Field>
      {approving && (
        <Field label="Rating">
          <select name="rating" required>
            <Options values={['5', '4', '3', '2', '1']} empty="Rate out of 5" />
          </select>
        </Field>
      )}
      <Field
        name="feedback"
        label={approving ? 'Feedback (optional)' : 'Feedback'}
        as="textarea"
        maxLength={1000}
        required={!approving}
      />
    </Form>
  )
}
