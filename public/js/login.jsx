import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { strong, Form, Field } from './common.jsx'
import { loginUser, registerUser } from './authService.js'
import { useSession } from './hooks.jsx'
import mark from '../images/mark.svg'

export function Auth({ register = false }) {
  const { setMe, notify } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const requested = params.get('role')
  const [role, setRole] = useState(
    ['poster', 'recruiter'].includes(requested) ? requested : 'student',
  )
  async function save(fields) {
    const { data } = register ? await registerUser(fields) : await loginUser(fields)
    setMe(data)
    if (data.message) notify(data.message)
    let home = '/'
    if (data.role === 'poster') home = '/posted'
    if (data.role === 'recruiter') home = '/discover'
    if (data.role === 'admin') home = '/admin'
    navigate(location.state?.from || home)
  }
  return (
    <div className="auth panel stack" key={String(register)}>
      <img width="46" src={mark} alt="" />
      <h1>{register ? 'Create an account' : 'Welcome back'}</h1>
      <Form onSave={save} submit={register ? 'Create account' : 'Log in'}>
        {register && (
          <>
            <Field label="I want to">
              <select value={role} name="role" onChange={(e) => setRole(e.target.value)}>
                <option value="student">Complete tasks as a student</option>
                <option value="poster">Post tasks for an organization</option>
                <option value="recruiter">Recruit students for jobs or internships</option>
              </select>
            </Field>
            {role !== 'student' && (
              <>
                <Field required name="organization" label="Organization" maxLength={80} />
                <small>
                  {role === 'poster'
                    ? 'Admin verification is required to publish tasks.'
                    : 'Students will see your name and organization on invitations.'}
                </small>
              </>
            )}
            <Field name="name" required label="Full name" minLength={2} maxLength={60} />
            <Field
              name="username"
              required
              label="Username"
              pattern="[a-zA-Z0-9_]{3,30}"
              title="Use 3–30 letters, digits or underscores"
            />
          </>
        )}
        <Field name="email" label="Email" type="email" required autoComplete="email" />
        <Field
          name="password"
          label="Password"
          type="password"
          required
          autoComplete={register ? 'new-password' : 'current-password'}
          {...(register ? strong : {})}
        />
        {register && <small>{strong.title}</small>}
      </Form>
      <p>
        {register ? 'Already registered? ' : 'New to ProofOfWork? '}
        <Link className="textlink" state={location.state} to={register ? '/login' : '/register'}>
          {register ? 'Log in' : 'Create account'}
        </Link>
      </p>
    </div>
  )
}
