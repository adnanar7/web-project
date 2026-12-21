import { useEffect, useState } from 'react'
import { Link, useLocation, NavLink, useNavigate } from 'react-router-dom'
import { X, Flag, ArrowUpRight, Menu, ChevronDown, Bookmark, LogOut, UserRound } from 'lucide-react'
import { logoutUser } from './authService.js'
import { useSession } from './hooks.jsx'
import mark from '../images/mark.svg'

export function Logo() {
  return (
    <Link to="/" className="brand">
      <img src={mark} alt="" />
      ProofOfWork
    </Link>
  )
}

export function Header() {
  const { me, setMe, notify } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const [menu, setMenu] = useState(false)
  const [account, setAccount] = useState(false)
  useEffect(() => {
    setMenu(false)
    setAccount(false)
    window.scrollTo(0, 0)
  }, [location.pathname])
  async function logout() {
    try {
      await logoutUser()
      setMe(null)
      setAccount(false)
      navigate('/')
    } catch (e) {
      notify(e.message)
    }
  }
  return (
    <header>
      <div className="wrap top">
        <Logo />
        <nav className={menu ? 'open' : ''} onClick={() => setMenu(false)}>
          <NavLink to="/">Task board</NavLink>
          <NavLink to="/discover">Discover Talent</NavLink>
          {me?.role === 'student' && (
            <>
              <NavLink to="/submissions">My work</NavLink>
              <NavLink to={'/portfolio/' + me.username}>Portfolio</NavLink>
            </>
          )}
          {me?.role === 'poster' && <NavLink to="/posted">My tasks</NavLink>}
          {me?.role === 'recruiter' && <NavLink to="/shortlist">Shortlist</NavLink>}
          {['student', 'recruiter'].includes(me?.role) && (
            <NavLink to="/invitations">Invitations</NavLink>
          )}
          {me?.role === 'admin' && (
            <>
              <NavLink to="/admin" end>
                Dashboard
              </NavLink>
              <NavLink to="/admin/users">Users</NavLink>
              <NavLink to="/admin/reports">Reports</NavLink>
            </>
          )}
          {me?.role !== 'admin' && (
            <NavLink to="/saved">
              <Bookmark />
              Saved
            </NavLink>
          )}
          {!me && <NavLink to="/how">How it works</NavLink>}
        </nav>
        <div className="row userbar">
          {!me ? (
            <>
              <Link to="/login" className="login">
                Log in
              </Link>
              <Link to="/register" className="btn">
                Get started <ArrowUpRight />
              </Link>
            </>
          ) : (
            <>
              {me.role === 'poster' && me.isVerified && (
                <Link to="/tasks/new" className="btn">
                  Post task
                </Link>
              )}
              <button
                aria-expanded={account}
                aria-label="Account menu"
                className="row"
                onClick={() => {
                  setAccount(!account)
                  setMenu(false)
                }}
              >
                <span className="avatar">{me.name[0]}</span>
                <ChevronDown />
              </button>
              {account && (
                <>
                  <button
                    aria-label="Close menu"
                    className="scrim"
                    onClick={() => setAccount(false)}
                  />
                  <div className="popover panel" onClick={() => setAccount(false)}>
                    <b>{me.name}</b>
                    <small>
                      @{me.username} · {me.role}
                    </small>
                    <Link to="/settings">
                      <UserRound />
                      My profile
                    </Link>
                    <Link to="/reports">
                      <Flag />
                      My reports
                    </Link>
                    <button onClick={logout}>
                      <LogOut />
                      Log out
                    </button>
                  </div>
                </>
              )}
            </>
          )}
          <button className="mobile" aria-label="Toggle navigation" onClick={() => setMenu(!menu)}>
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  )
}
