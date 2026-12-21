import { submissionFilters } from '../middleware/validators.js'
import { Submission, active } from '../models/Submission.js'
import { User, summary } from '../models/User.js'
import { checkStudentLimit, closeExpiredTasks } from './tasksController.js'
import { Task } from '../models/Task.js'
import { PortfolioEntry, snapshot } from '../models/PortfolioEntry.js'
import { transaction } from '../db/db.js'
import { check, list, pageQuery } from '../middleware/http.js'

export async function getMySubmissions(req, res, next) {
  try {
    await closeExpiredTasks()
    const options = pageQuery(req, submissionFilters)
    const filter = { student: req.user.id }
    if (options.status) filter.status = options.status
    const submissions = Submission.find(filter).populate({
      path: 'task',
      populate: { path: 'poster', select: summary },
    })
    await list(res, submissions, options, { updatedAt: -1 })
  } catch (err) {
    next(err)
  }
}

async function getAuthorizedSubmission(req, session) {
  const submission = await Submission.findById(req.params.id).session(session)
  check(submission, 404, 'Submission not found')
  const task = await Task.findById(submission.task).session(session)
  const isStudent = submission.student.equals(req.user._id)
  const isPoster = task.poster.equals(req.user._id)
  check(isStudent || isPoster || req.user.role === 'admin', 403, 'Access denied')
  return { submission, task }
}

export async function getSubmission(req, res, next) {
  try {
    await closeExpiredTasks()
    const { submission } = await getAuthorizedSubmission(req, null)
    await submission.populate([
      { path: 'student', select: summary + ' headline skills' },
      { path: 'task', populate: { path: 'poster', select: summary } },
    ])
    res.json({ success: true, data: submission })
  } catch (err) {
    next(err)
  }
}

async function acceptApplicant(submission, task, session) {
  check(task.status === 'open' && task.claimsCount < task.maxClaims, 409, 'No available slots')
  // Concurrent acceptances for the same student must recheck the three-task limit.
  const student = await User.findOneAndUpdate(
    { _id: submission.student, isActive: true, role: 'student' },
    { $inc: { __v: 1 } },
    { session, timestamps: false },
  )
  check(student, 409, 'Student account is inactive')
  await checkStudentLimit(student._id, session)

  task.claimsCount++
  if (task.claimsCount === task.maxClaims) task.status = 'filled'
  await task.save({ session })
  submission.status = 'claimed'
  submission.claimedAt = new Date()
}

export async function decideApplication(req, res, next) {
  try {
    const result = await transaction(async (session) => {
      const { submission, task } = await getAuthorizedSubmission(req, session)
      check(submission.status === 'pending', 409, 'Application is no longer pending')
      check(
        ['open', 'filled'].includes(task.status) && task.deadline > Date.now(),
        409,
        'Applications are closed',
      )
      if (req.body.decision === 'accept') {
        await acceptApplicant(submission, task, session)
      } else {
        submission.status = 'declined'
      }
      return submission.save({ session })
    })
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

export async function submitWork(req, res, next) {
  try {
    const result = await transaction(async (session) => {
      const { submission, task } = await getAuthorizedSubmission(req, session)
      check(
        ['claimed', 'revision_requested'].includes(submission.status),
        409,
        'Work cannot be submitted at this stage',
      )
      check(task.deadline > Date.now() && task.status !== 'removed', 409, 'Deadline has passed')
      submission.submissionLink = req.body.submissionLink
      submission.note = req.body.note
      submission.status = 'submitted'
      submission.submittedAt = new Date()
      return submission.save({ session })
    })
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

async function releaseSlot(task, session) {
  task.claimsCount--
  if (task.status === 'filled') task.status = task.deadline > Date.now() ? 'open' : 'closed'
  await task.save({ session })
}

export async function withdrawClaim(req, res, next) {
  try {
    const result = await transaction(async (session) => {
      const { submission, task } = await getAuthorizedSubmission(req, session)
      const pending = submission.status === 'pending'
      check(pending || active.includes(submission.status), 409, 'Cannot withdraw at this stage')
      if (!pending) await releaseSlot(task, session)
      submission.status = 'withdrawn'
      return submission.save({ session })
    })
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

function requestRevision(submission, task) {
  check(submission.revisionCount < 2, 409, 'Two revisions already requested')
  check(task.deadline > Date.now(), 409, 'Deadline passed. Approve or reject the work.')
  submission.status = 'revision_requested'
  submission.revisionCount++
}

export async function reviewSubmission(req, res, next) {
  try {
    // Approval and its portfolio entry must both succeed or both roll back.
    const { decision, feedback = '', rating } = req.body
    const result = await transaction(async (session) => {
      const { submission, task } = await getAuthorizedSubmission(req, session)
      check(submission.status === 'submitted', 409, 'Submission is not awaiting review')
      submission.reviewedAt = new Date()
      submission.feedback = feedback
      let entry
      if (decision === 'approve') {
        submission.status = 'approved'
        submission.rating = rating
        const details = snapshot(task, submission, req.user)
        entry = new PortfolioEntry(details)
        await entry.save({ session })
      } else if (decision === 'revise') {
        requestRevision(submission, task)
      } else {
        submission.status = 'rejected'
        await releaseSlot(task, session)
      }
      await submission.save({ session })
      return { submission, portfolioEntryId: entry?.id }
    })
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}
