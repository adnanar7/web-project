import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { Link, BrowserRouter, Route, Routes, Navigate, Outlet } from 'react-router-dom'
import { ArrowUpRight, CheckCircle2 } from 'lucide-react'
import { Title, SignInLink } from './common.jsx'
import { Logo, Header } from './authUI.jsx'
import { Auth } from './login.jsx'
import { Settings, Profile } from './account.jsx'
import { Portfolio, Entry } from './portfolio.jsx'
import { Discover } from './discover.jsx'
import { Shortlist, Invitations } from './recruitment.jsx'
import { Board } from './taskUI.jsx'
import { Task, Posted } from './tasks.jsx'
import { Editor } from './taskForm.jsx'
import { Submissions, Submission } from './submissions.jsx'
import { Admin, Users } from './admin.jsx'
import { Reports } from './reports.jsx'
import { checkAuth } from './authService.js'
import { Session, useSession } from './hooks.jsx'
import '@fontsource-variable/dm-sans/index.css'
import '@fontsource-variable/manrope/index.css'
import '../css/index.css'

function How() {
  return (
    <div className="stack">
      <Title title="How ProofOfWork works" />
      <div className="cards">
        {[
          [
            'Apply for a task',
            'Choose a project and send the poster a short message if you like. Check My work for their decision.',
          ],
          [
            'Share your work',
            'Once accepted, submit a link before the deadline. You can have up to three active tasks. Posters can request two revisions.',
          ],
          [
            'Build your portfolio',
            'Approved projects appear in Discover Talent. Hide individual entries from your portfolio to keep them private.',
          ],
        ].map(([title, text], i) => (
          <div className="panel stack" key={title}>
            <span className="avatar">{i + 1}</span>
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
        ))}
      </div>
      <div className="panel stack">
        <h2>Have a project for a student?</h2>
        <p>
          Register as a poster. Once an admin verifies your organization, publish a task of 1–40
          hours for up to five students. Review applicant portfolios and accept students to reserve
          their places.
        </p>
        <Link className="btn" to="/register?role=poster">
          Register as a poster <ArrowUpRight />
        </Link>
      </div>
      <div className="panel stack">
        <h2>Hiring for your team?</h2>
        <p>
          Explore approved projects in Discover Talent, shortlist students and send internship or
          job invitations. Students can accept or decline in Invitations.
        </p>
        <Link className="btn" to="/register?role=recruiter">
          Register as a recruiter <ArrowUpRight />
        </Link>
      </div>
    </div>
  )
}

function Protected({ roles }) {
  const { me } = useSession()
  if (!me)
    return (
      <div className="panel center">
        <SignInLink>Log in to continue</SignInLink>
      </div>
    )
  if (roles && !roles.includes(me.role)) return <Navigate to="/" replace />
  return <Outlet />
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Board />} />
      <Route path="/discover" element={<Discover />} />
      <Route path="/saved" element={<Board bookmarks />} />
      <Route path="/how" element={<How />} />
      <Route path="/login" element={<Auth />} />
      <Route path="/register" element={<Auth register />} />
      <Route path="/tasks/:id" element={<Task />} />
      <Route path="/users/:username" element={<Profile />} />
      <Route path="/portfolio/:username" element={<Portfolio />} />
      <Route path="/entries/:id" element={<Entry />} />
      <Route element={<Protected />}>
        <Route path="/settings" element={<Settings />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/submissions/:id" element={<Submission />} />
      </Route>

      <Route element={<Protected roles={['student']} />}>
        <Route path="/submissions" element={<Submissions />} />
      </Route>

      <Route element={<Protected roles={['recruiter']} />}>
        <Route path="/shortlist" element={<Shortlist />} />
      </Route>
      <Route element={<Protected roles={['student', 'recruiter']} />}>
        <Route path="/invitations" element={<Invitations />} />
      </Route>

      <Route element={<Protected roles={['poster']} />}>
        <Route path="/tasks/new" element={<Editor />} />
        <Route path="/tasks/:id/edit" element={<Editor />} />
        <Route path="/posted" element={<Posted />} />
      </Route>

      <Route element={<Protected roles={['admin']} />}>
        <Route path="/admin" element={<Admin />} />
        <Route path="/admin/users" element={<Users />} />
        <Route path="/admin/reports" element={<Reports admin />} />
      </Route>

      <Route
        path="*"
        element={
          <div className="panel center">
            Page not found.{' '}
            <Link className="textlink" to="/">
              Browse tasks
            </Link>
          </div>
        }
      />
    </Routes>
  )
}

function App() {
  const [me, setMe] = useState()
  const [toast, notify] = useState('')
  const [saved, setSaved] = useState(() => JSON.parse(localStorage.getItem('pow-saved') || '[]'))
  useEffect(() => {
    checkAuth().then(setMe)
    function expired() {
      setMe(null)
      notify('Session expired. Please log in again.')
    }
    window.addEventListener('session-expired', expired)
    return () => window.removeEventListener('session-expired', expired)
  }, [])
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => notify(''), 2800)
      return () => clearTimeout(t)
    }
  }, [toast])
  function toggle(id) {
    let next
    if (saved.includes(id)) {
      next = saved.filter((taskId) => taskId !== id)
    } else {
      next = [id, ...saved].slice(0, 50)
    }
    localStorage.setItem('pow-saved', JSON.stringify(next))
    setSaved(next)
  }
  if (me === undefined) return <div className="center">Loading…</div>
  return (
    <Session.Provider value={{ me, setMe, notify, saved, toggle }}>
      <Header />
      <main className="wrap">
        <AppRoutes />
      </main>
      <footer className="wrap between">
        <Logo />
        <Link to="/how">How it works</Link>
      </footer>
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 />
          {toast}
        </div>
      )}
    </Session.Provider>
  )
}
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
