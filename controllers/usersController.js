import { User, profile } from '../models/User.js'
import { publicUser, signOut } from '../middleware/requireAuth.js'
import { check } from '../middleware/http.js'

export async function getUser(req, res, next) {
  try {
    const user = await User.findOne({ username: req.params.username, isActive: true }).select(
      profile,
    )
    check(user, 404, 'User not found')
    res.json({ success: true, data: user })
  } catch (err) {
    next(err)
  }
}

export async function updateProfile(req, res, next) {
  try {
    if (req.body.headline !== undefined)
      check(req.user.role === 'student', 403, 'Only students can set a headline')
    Object.assign(req.user, req.body)
    res.json({ success: true, data: publicUser(await req.user.save()) })
  } catch (err) {
    next(err)
  }
}

export async function deactivateAccount(req, res, next) {
  try {
    check(req.user.role !== 'admin', 403, 'Admin accounts cannot be deactivated')
    await User.updateOne(
      { _id: req.user._id },
      { $set: { isActive: false }, $inc: { sessionVersion: 1 } },
    )
    signOut(res)
    res.json({ success: true, data: null })
  } catch (err) {
    next(err)
  }
}
