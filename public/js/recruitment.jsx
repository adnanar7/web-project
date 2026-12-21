import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Bookmark, BookmarkCheck, Send, Mail } from 'lucide-react'
import {
  date,
  label,
  Dialog,
  Field,
  Form,
  Options,
  Pager,
  Skills,
  State,
  Status,
  Title,
} from './common.jsx'
import { Report } from './reports.jsx'
import { useAction, useData, useSession } from './hooks.jsx'
import {
  getShortlist,
  updateShortlist,
  getInvitations,
  sendInvitation,
  respondToInvitation,
} from './recruitmentService.js'

// Load once per page, even when several project cards belong to the same student.
export function useShortlist() {
  const { me } = useSession()
  return useData(me?.role === 'recruiter' ? getShortlist : null)
}

function InviteDialog({ student, close }) {
  const { me, notify } = useSession()
  async function send(fields) {
    await sendInvitation({ ...fields, username: student.username })
    close()
    notify('Invitation sent')
  }
  return (
    <Dialog title={'Invite ' + student.name} close={close}>
      <Form submit="Send invitation" onSave={send}>
        <p>
          From {me.name} at {me.organization} to @{student.username}
        </p>
        <Field label="Opportunity">
          <select name="type">
            <option value="internship">Internship</option>
            <option value="job">Job</option>
          </select>
        </Field>
        <Field
          label="Position"
          name="title"
          placeholder="Frontend developer"
          minLength={2}
          maxLength={100}
          required
        />
        <Field
          label="Message"
          as="textarea"
          name="message"
          placeholder="Describe the role, location and next steps."
          maxLength={1000}
          required
        />
        <Field
          label="Reply email (optional)"
          type="email"
          name="replyEmail"
          maxLength={254}
          placeholder="hiring@example.com"
        />
        <small>
          Only this student receives your message and any reply email you enter. Track their
          decision in Invitations.
        </small>
      </Form>
    </Dialog>
  )
}

export function RecruitActions({ student, shortlist }) {
  const { me, notify } = useSession()
  const action = useAction()
  const [inviting, setInviting] = useState(false)
  if (me?.role !== 'recruiter') return null
  const saved = shortlist.data?.some((person) => person.username === student.username)

  async function toggle() {
    await updateShortlist(student.username, !saved)
    shortlist.reload()
    notify(saved ? 'Removed from shortlist' : 'Student shortlisted')
  }

  return (
    <div className="row recruiting">
      <button
        className="btn light"
        aria-pressed={Boolean(saved)}
        disabled={action.busy || !shortlist.data}
        onClick={() => action.run(toggle)}
      >
        {saved ? <BookmarkCheck /> : <Bookmark />}
        {saved ? 'Remove from shortlist' : 'Add to shortlist'}
      </button>
      <button className="btn" onClick={() => setInviting(true)}>
        <Send /> Invite
      </button>
      {inviting && <InviteDialog student={student} close={() => setInviting(false)} />}
      {shortlist.error && (
        <button className="textlink" onClick={shortlist.reload}>
          Retry shortlist
        </button>
      )}
      {action.alert}
    </div>
  )
}

export function Shortlist() {
  const shortlist = useShortlist()
  return (
    <div className="stack">
      <Title title="My shortlist" back="/discover" backText="Discover Talent">
        <Link className="textlink" to="/invitations">
          Sent invitations <ArrowUpRight />
        </Link>
      </Title>
      <p>Only you can see this list. Removing a student keeps your invitation history.</p>
      <State
        result={shortlist}
        empty={
          <Link className="textlink" to="/discover">
            Find students on Discover Talent <ArrowUpRight />
          </Link>
        }
      >
        {(people) => (
          <div className="cards">
            {people.map((student) => (
              <article key={student._id} className="panel stack candidate">
                <div className="row">
                  <span className="avatar">{student.name[0]}</span>
                  <div>
                    <h3>{student.name}</h3>
                    <p>@{student.username}</p>
                  </div>
                </div>
                <div>
                  {student.headline && <strong>{student.headline}</strong>}
                  {student.institution && <p>{student.institution}</p>}
                </div>
                <Skills items={student.skills} />
                <Link className="textlink" to={'/portfolio/' + student.username}>
                  View portfolio <ArrowUpRight />
                </Link>
                <RecruitActions student={student} shortlist={shortlist} />
              </article>
            ))}
          </div>
        )}
      </State>
    </div>
  )
}

function InvitationCard({ item, sent, reload }) {
  const { notify } = useSession()
  const action = useAction()
  const person = sent ? item.student : item.recruiter
  const destination = sent ? '/portfolio/' : '/users/'
  async function respond(status) {
    const verb = status === 'accepted' ? 'Accept' : 'Decline'
    if (!confirm(verb + ' this invitation for ' + item.title + '?')) return
    await respondToInvitation(item._id, status)
    notify('Invitation ' + status)
    reload()
  }
  return (
    <article className="panel stack invitation">
      <div className="between">
        <small>
          {label(item.type)} · {date(item.createdAt)}
        </small>
        <Status value={item.status} />
      </div>
      <div>
        <h2>{item.title}</h2>
        <p>{item.organization}</p>
      </div>
      {person ? (
        <Link className="textlink" to={destination + person.username}>
          {sent ? 'To' : 'From'} {person.name} (@{person.username}) <ArrowUpRight />
        </Link>
      ) : (
        <p>This account is inactive.</p>
      )}
      <p className="whitespace-pre-wrap">{item.message}</p>
      {item.replyEmail && person && (
        <a className="textlink" href={'mailto:' + item.replyEmail}>
          <Mail />
          {item.replyEmail}
        </a>
      )}
      {item.respondedAt && (
        <small>
          {label(item.status)} on {date(item.respondedAt)}
        </small>
      )}
      {!sent && item.status === 'pending' && (
        <div className="row">
          <button
            className="btn"
            disabled={!person || action.busy}
            onClick={() => action.run(() => respond('accepted'))}
          >
            Accept invitation
          </button>
          <button
            className="danger"
            disabled={action.busy}
            onClick={() => action.run(() => respond('declined'))}
          >
            Decline invitation
          </button>
        </div>
      )}
      {action.alert}
      {!sent && person && <Report user={person} />}
    </article>
  )
}

export function Invitations() {
  const { me } = useSession()
  const sent = me.role === 'recruiter'
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const result = useData(getInvitations, page, status)
  function refresh() {
    if (page > 1 && result.data?.length === 1 && status === 'pending') setPage(page - 1)
    else result.reload()
  }
  return (
    <div className="stack">
      <Title
        title={sent ? 'Sent invitations' : 'My invitations'}
        back="/discover"
        backText="Discover Talent"
      >
        <div className="row">
          <button className="textlink" onClick={result.reload}>
            Refresh
          </button>
          <select
            className="compact"
            aria-label="Filter invitations"
            value={status}
            onChange={(event) => {
              setPage(1)
              setStatus(event.target.value)
            }}
          >
            <Options values={['pending', 'accepted', 'declined']} empty="All statuses" />
          </select>
        </div>
      </Title>
      <p>
        {sent
          ? 'Track replies to job and internship invitations. You can send another invitation once the student responds.'
          : 'Recruiters provide their own organization details. Accepting shows interest and shares your decision. Your account email stays private.'}
      </p>
      <State
        result={result}
        empty={
          status ? (
            'No invitations match this status.'
          ) : sent ? (
            <Link className="textlink" to="/discover">
              Find students to invite <ArrowUpRight />
            </Link>
          ) : (
            'No invitations yet.'
          )
        }
      >
        {(items) =>
          items.map((item) => (
            <InvitationCard key={item._id} item={item} sent={sent} reload={refresh} />
          ))
        }
      </State>
      <Pager meta={result.meta} onPage={setPage} />
    </div>
  )
}
