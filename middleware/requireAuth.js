import 'dotenv/config'
import jwt from 'jsonwebtoken'
import { randomBytes } from 'node:crypto'
import { User } from '../models/User.js'
import { AppError } from './http.js'
const secret = process.env.JWT_SECRET || randomBytes(48).toString('hex')
const cookie = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.COOKIE_SECURE === 'true',
  path: '/',
}

export function signIn(res, user) {
  const token = jwt.sign(
    { id: user.id, role: user.role, version: user.sessionVersion || 0 },
    secret,
    { expiresIn: '1h' },
  )
  res.cookie('token', token, { ...cookie, maxAge: 3600000 })
}
export const signOut = (res) => res.clearCookie('token', cookie)

export function publicUser(user) {
  const data = user.toObject()
  delete data.password
  delete data.sessionVersion
  delete data.__v
  return data
}

async function findLoggedInUser(req) {
  const token = req.headers.authorization?.replace(/^Bearer /i, '') || req.cookies.token
  if (!token) return null

  const claims = jwt.verify(token, secret, { algorithms: ['HS256'] })
  const user = await User.findById(claims.id).select('+sessionVersion')
  if (!user || claims.version !== user.sessionVersion) return null
  return user
}

export async function requireAuth(req, res, next) {
  try {
    const user = await findLoggedInUser(req)
    if (!user) return res.status(401).json({ success: false, error: 'Please log in' })
    if (!user.isActive)
      return res.status(403).json({ success: false, error: 'Account deactivated' })

    // Later middleware and controllers can now use req.user.id.
    req.user = user
    next()
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError)
      return next(new AppError(401, 'Session expired, please log in again'))
    if (err instanceof jwt.JsonWebTokenError) return next(new AppError(401, 'Invalid token'))
    next(err)
  }
}

// Public pages give the owner extra information, such as hidden entries.

export async function optionalAuth(req, res, next) {
  try {
    const user = await findLoggedInUser(req)
    if (user?.isActive) req.user = user
    next()
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) return next()
    next(err)
  }
}

export function requireRole(role) {
  return function (req, res, next) {
    if (req.user.role !== role)
      return res.status(403).json({ success: false, error: 'Access denied' })
    next()
  }
}

export function requireVerifiedPoster(req, res, next) {
  if (!req.user.isVerified)
    return res.status(403).json({ success: false, error: 'Account awaiting admin verification' })
  next()
}
