import { check } from '../middleware/http.js'
import bcrypt from 'bcryptjs'
import { User } from '../models/User.js'
import { signIn, signOut, publicUser } from '../middleware/requireAuth.js'

export async function registerUser(req, res, next) {
  const { name, email, username, password, role, organization } = req.body

  try {
    const existing = await User.findOne({ $or: [{ email }, { username }] })
    check(!existing, 409, 'Email or username already in use.')

    const hashed = await bcrypt.hash(password, 10)
    const user = await User.create({ name, email, username, password: hashed, role, organization })

    signIn(res, user)
    const data = publicUser(user)
    if (role === 'poster') data.message = 'Admin verification is required before publishing.'
    res.status(201).json({ success: true, data })
  } catch (err) {
    next(err)
  }
}

export async function loginUser(req, res, next) {
  const { email, password } = req.body

  try {
    const user = await User.findOne({ email }).select('+password +sessionVersion')
    check(user, 401, 'Invalid credentials')

    const isValid = await bcrypt.compare(password, user.password)
    check(isValid, 401, 'Invalid credentials')
    check(user.isActive, 403, 'Account deactivated')

    signIn(res, user)
    res.json({ success: true, data: publicUser(user) })
  } catch (err) {
    next(err)
  }
}

export function logoutUser(req, res) {
  signOut(res)
  res.json({ success: true, data: null })
}

export async function changePassword(req, res, next) {
  const { currentPassword, newPassword } = req.body
  try {
    const user = await User.findById(req.user.id).select('+password +sessionVersion')
    const isValid = await bcrypt.compare(currentPassword, user.password)
    check(isValid, 401, 'Current password is incorrect')

    user.password = await bcrypt.hash(newPassword, 10)
    user.sessionVersion++ // Older cookies stop working after this change.
    await user.save()
    signIn(res, user)
    res.json({ success: true, data: null })
  } catch (err) {
    next(err)
  }
}
