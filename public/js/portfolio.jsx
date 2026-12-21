import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BadgeCheck, Eye, EyeOff } from 'lucide-react'
import { label, date, State, Pager, Title, Skills, Rating, Share } from './common.jsx'
import { Identity } from './account.jsx'
import { useSession, useData, useAction } from './hooks.jsx'
import { getPortfolio, getEntry, updateVisibility } from './portfolioService.js'

function Proof({ entry, owner, reload, detail }) {
  const action = useAction()
  return (
    <article className="panel stack">
      <div className="between">
        <span className="row">
          <BadgeCheck className="verified" />
          {entry.posterOrganization}
        </span>
        <Rating value={entry.rating} />
      </div>
      <h3>{detail ? entry.title : <Link to={'/entries/' + entry._id}>{entry.title} ↗</Link>}</h3>
      <p>
        {date(entry.approvedAt)} · {entry.hoursSpent} hrs · {label(entry.category)}
      </p>
      <Skills items={entry.skillsDemonstrated} />
      {entry.posterFeedback && <blockquote>“{entry.posterFeedback}”</blockquote>}
      {owner && (
        <div className="between">
          <small>{entry.isPublic ? 'Public' : 'Hidden'}</small>
          <button
            className="subtle"
            disabled={action.busy}
            onClick={() =>
              action.run(async () => {
                await updateVisibility(entry._id, !entry.isPublic)
                reload()
              })
            }
          >
            {entry.isPublic ? (
              <>
                <EyeOff />
                Hide entry
              </>
            ) : (
              <>
                <Eye />
                Make public
              </>
            )}
          </button>
        </div>
      )}
      {action.alert}
    </article>
  )
}

export function Portfolio() {
  const { username } = useParams()
  const { me } = useSession()
  const [page, setPage] = useState(1)
  const result = useData(getPortfolio, username, page)
  return (
    <div className="stack">
      <Title title="Verified portfolio">
        <Share />
      </Title>
      <State result={result}>
        {({ profile, stats, entries }) => (
          <>
            <section className="panel columns">
              <Identity user={profile} />
              <div className="stack">
                <div className="stats">
                  {[
                    [stats.total, 'Entries'],
                    [stats.totalHours, 'Hours'],
                    [stats.averageRating, 'Avg. rating'],
                  ].map(([n, t]) => (
                    <div key={t}>
                      <strong>{n}</strong>
                      {t}
                    </div>
                  ))}
                </div>
                {stats.topSkills.length > 0 && (
                  <>
                    <b>Top skills</b>
                    <Skills items={stats.topSkills} />
                  </>
                )}
              </div>
            </section>
            {me?._id === profile._id && (
              <small>Your totals include hidden entries. Visitors only see public work.</small>
            )}
            <div className="cards">
              {entries.map((entry) => (
                <Proof
                  entry={entry}
                  key={entry._id}
                  owner={me?._id === profile._id}
                  reload={result.reload}
                />
              ))}
            </div>
            {!entries.length && <div className="panel center">No verified entries to show.</div>}
            <Pager meta={result.meta} onPage={setPage} />
          </>
        )}
      </State>
    </div>
  )
}

export function Entry() {
  const { id } = useParams()
  const result = useData(getEntry, id)
  const { me } = useSession()
  return (
    <div className="stack narrow">
      <State result={result}>
        {(entry) => (
          <>
            <Title
              title="Verified work"
              back={'/portfolio/' + entry.student.username}
              backText={entry.student.name + '’s portfolio'}
            >
              {entry.isPublic && <Share />}
            </Title>
            <Proof
              detail
              entry={entry}
              owner={me?._id === entry.student._id}
              reload={result.reload}
            />
          </>
        )}
      </State>
    </div>
  )
}
