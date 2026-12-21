import { z } from 'zod'
import { Submission, active, states } from '../models/Submission.js'
import { summary } from '../models/User.js'
import { Task } from '../models/Task.js'
import { PortfolioEntry, snapshot } from '../models/PortfolioEntry.js'
import { transaction } from '../db/db.js'
import { check, list, pageQuery } from '../middleware/http.js'

export async function getMySubmissions(req, res, next) {
  try {
    const q = pageQuery(req, { status: z.enum(states).optional() })
    await list(
      res,
      Submission.find({ student: req.user.id, ...(q.status ? { status: q.status } : {}) }).populate(
        {
          path: 'task',
          populate: { path: 'poster', select: summary },
        },
      ),
      q,
      { updatedAt: -1 },
    )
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
    const { submission } = await getAuthorizedSubmission(req, null)
    await submission.populate([
      { path: 'student', select: summary },
      { path: 'task', populate: { path: 'poster', select: summary } },
    ])
    res.json({ success: true, data: submission })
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
      Object.assign(submission, req.body, { status: 'submitted', submittedAt: new Date() })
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
      check(active.includes(submission.status), 409, 'Claim is no longer active')
      submission.status = 'withdrawn'
      await releaseSlot(task, session)
      return submission.save({ session })
    })
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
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
        entry = await new PortfolioEntry(snapshot(task, submission, req.user)).save({ session })
      } else if (decision === 'revise') {
        check(submission.revisionCount < 2, 409, 'Two revisions already requested')
        check(task.deadline > Date.now(), 409, 'Deadline passed. Approve or reject the work.')
        submission.status = 'revision_requested'
        submission.revisionCount++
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
