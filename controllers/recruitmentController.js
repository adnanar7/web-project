import { User } from '../models/User.js'
import { Invitation } from '../models/Invitation.js'
import { check, list, pageQuery } from '../middleware/http.js'
import { invitationFilters } from '../middleware/validators.js'

async function findStudent(username) {
  const student = await User.findOne({ username, role: 'student', isActive: true }).select('_id')
  check(student, 404, 'Student not found')
  return student
}

export async function getShortlist(req, res, next) {
  try {
    const recruiter = await User.findById(req.user.id)
      .select('shortlist')
      .populate({
        path: 'shortlist',
        match: { role: 'student', isActive: true },
        select: 'name username headline institution skills',
      })
    res.json({ success: true, data: (recruiter.shortlist || []).reverse() })
  } catch (err) {
    next(err)
  }
}

export async function saveStudent(req, res, next) {
  try {
    const student = await findStudent(req.params.username)
    await User.updateOne({ _id: req.user.id }, { $addToSet: { shortlist: student._id } })
    res.json({ success: true, data: null })
  } catch (err) {
    next(err)
  }
}

export async function removeStudent(req, res, next) {
  try {
    const student = await findStudent(req.params.username)
    await User.updateOne({ _id: req.user.id }, { $pull: { shortlist: student._id } })
    res.json({ success: true, data: null })
  } catch (err) {
    next(err)
  }
}

export async function sendInvitation(req, res, next) {
  try {
    const { username, type, title, message, replyEmail } = req.body
    const student = await findStudent(username)
    const invitation = await Invitation.create({
      recruiter: req.user._id,
      organization: req.user.organization,
      student: student._id,
      type,
      title,
      message,
      replyEmail,
    })
    res.status(201).json({ success: true, data: invitation })
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ success: false, error: 'You already have a pending invitation for this student.' })
    }
    next(err)
  }
}

export async function getInvitations(req, res, next) {
  try {
    const role = req.user.role
    check(role === 'student' || role === 'recruiter', 403, 'Access denied')
    const options = pageQuery(req, invitationFilters)
    // A student's inbox and a recruiter's sent list share the same records.
    const filter = { [role]: req.user._id }
    if (options.status) filter.status = options.status
    const other = role === 'student' ? 'recruiter' : 'student'
    const invitations = Invitation.find(filter).populate({
      path: other,
      match: { isActive: true },
      select: 'name username',
    })
    await list(res, invitations, options)
  } catch (err) {
    next(err)
  }
}

export async function respondToInvitation(req, res, next) {
  try {
    const target = { _id: req.params.id, student: req.user._id }
    const invitation = await Invitation.findOne(target)
    check(invitation, 404, 'Invitation not found')
    if (req.body.status === 'accepted') {
      const active = await User.exists({ _id: invitation.recruiter, isActive: true })
      check(active, 409, 'This recruiter is no longer active')
    }
    // Only the first response to this invitation can succeed.
    const result = await Invitation.findOneAndUpdate(
      { ...target, status: 'pending' },
      { $set: { status: req.body.status, respondedAt: new Date() } },
      { new: true },
    )
    check(result, 409, 'You already answered this invitation')
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}
