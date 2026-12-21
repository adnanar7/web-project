import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { strong, label, tags, Form, Field, State, Title, Skills } from './common.jsx'
import { Report } from './reports.jsx'
import { changePassword } from './authService.js'
import { useSession, useData, useAction } from './hooks.jsx'
import { getUser, updateProfile, deactivateAccount } from './userService.js'

export function Settings() {
  const { me, setMe, notify } = useSession()
  const navigate = useNavigate()
  const action = useAction()
  return (
    <div className="stack">
      <Title title="My profile" />
      <div className="columns">
        <Form
          className="panel"
          onSave={async (fields) => {
            const { data } = await updateProfile({
              ...fields,
              skills: tags(fields.skills),
            })
            setMe(data)
            notify('Profile updated')
          }}
        >
          <h2>@{me.username}</h2>
          <p>
            {me.email} · {label(me.role)}
          </p>
          <Field
            label="Full name"
            required
            name="name"
            defaultValue={me.name}
            minLength={2}
            maxLength={60}
          />
          {me.role === 'poster' ? (
            <Field
              label="Organization"
              required
              name="organization"
              defaultValue={me.organization}
              maxLength={80}
            />
          ) : (
            <Field
              label="Institution"
              name="institution"
              defaultValue={me.institution}
              maxLength={80}
            />
          )}
          {me.role === 'student' && (
            <Field
              label="Professional headline (public)"
              name="headline"
              defaultValue={me.headline || ''}
              placeholder="Frontend developer | React & JavaScript"
              maxLength={100}
            />
          )}
          <Field label="Bio" name="bio" as="textarea" maxLength={300} defaultValue={me.bio} />
          <Field
            label="Skills (up to 15, comma separated)"
            name="skills"
            defaultValue={me.skills.join(', ')}
          />
        </Form>
        <div className="stack">
          <Form
            className="panel"
            submit="Change password"
            onSave={async (fields) => {
              await changePassword(fields)
              notify('Password updated')
              navigate('/')
            }}
          >
            <h2>Account security</h2>
            <Field required type="password" label="Current password" name="currentPassword" />
            <Field required type="password" label="New password" name="newPassword" {...strong} />
            <small>{strong.title}</small>
          </Form>
          {me.role !== 'admin' && (
            <div className="panel stack">
              <p>Only an admin can reactivate your account.</p>
              {action.alert}
              <button
                className="danger"
                onClick={() =>
                  confirm('Deactivate your account and log out?') &&
                  action.run(async () => {
                    await deactivateAccount()
                    setMe(null)
                    navigate('/')
                  })
                }
              >
                Deactivate account
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function Identity({ user }) {
  return (
    <div className="stack">
      <div className="row">
        <span className="avatar large">{user.name[0]}</span>
        <div>
          <h2>{user.role === 'poster' ? user.organization : user.name}</h2>
          {user.headline && <strong>{user.headline}</strong>}
          <p>
            @{user.username} · {user.institution || label(user.role)}{' '}
            {user.isVerified && ' · Verified'}
          </p>
        </div>
      </div>
      {user.bio && <p>{user.bio}</p>}
      <Skills items={user.skills} />
      <Report user={user} />
    </div>
  )
}

export function Profile() {
  const { username } = useParams()
  const result = useData(getUser, username)
  return (
    <div className="stack">
      <Title title="Public profile" />
      <State result={result}>
        {(user) => (
          <div className="panel stack">
            <Identity user={user} />
            {user.role === 'student' && (
              <Link className="btn" to={'/portfolio/' + username}>
                View portfolio <ArrowUpRight />
              </Link>
            )}
          </div>
        )}
      </State>
    </div>
  )
}
