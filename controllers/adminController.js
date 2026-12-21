import { z } from 'zod'
import { Task } from '../models/Task.js'
import { User, summary } from '../models/User.js'
import { Submission, active } from '../models/Submission.js'
import { Report, reportStates } from '../models/Report.js'
import { transaction } from '../db/db.js'
import { check, list, pageQuery, escapeRegex } from '../middleware/http.js'
import { reports } from './reportsController.js'
import { closeExpiredTasks } from './tasksController.js'

async function counts(model, key) {
  const rows = await model.aggregate([{ $sortByCount: '$' + key }])
  return Object.fromEntries(rows.map((r) => [r._id, r.count]))
}

export async function getStats(req, res, next) {
  try {
    await closeExpiredTasks()
    const [users, tasks, subs, pendingReports, pendingPosters] = await Promise.all([
      counts(User, 'role'),
      counts(Task, 'status'),
      counts(Submission, 'status'),
      Report.countDocuments({ status: 'pending' }),
      User.countDocuments({ role: 'poster', isActive: true, isVerified: false }),
    ])
    const approvals = subs.approved || 0
    const decisions = approvals + (subs.rejected || 0)
    res.json({
      success: true,
      data: {
        users,
        tasks,
        submissions: subs,
        pendingReports,
        pendingPosters,
        approvalRate: decisions ? Math.round((100 * approvals) / decisions) : 0,
      },
    })
  } catch (err) {
    next(err)
  }
}

export async function getUsers(req, res, next) {
  try {
    const flag = z.enum(['true', 'false']).optional()
    const q = pageQuery(req, {
      role: z.enum(['admin', 'poster', 'student']).optional(),
      isVerified: flag,
      isActive: flag,
      search: z.string().max(100).optional(),
    })
    const filter = {}
    for (const key of ['role', 'isActive', 'isVerified']) if (q[key]) filter[key] = q[key]
    if (q.search)
      filter.$or = ['username', 'name', 'organization', 'email'].map((k) => ({
        [k]: new RegExp(escapeRegex(q.search), 'i'),
      }))
    await list(res, User.find(filter), q)
  } catch (err) {
    next(err)
  }
}

export async function verifyPoster(req, res, next) {
  try {
    const user = await User.findById(req.params.id)
    check(user, 404, 'User not found')
    check(user.role === 'poster' && user.isActive, 409, 'Select an active poster')
    user.isVerified = req.body.isVerified
    const result = await user.save()
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

async function setActive(id, isActive, session) {
  const user = await User.findById(id).session(session)
  check(user, 404, 'User not found')
  check(user.role !== 'admin', 403, 'Admin status cannot be changed')
  return User.findByIdAndUpdate(
    id,
    { $set: { isActive }, $inc: { sessionVersion: 1 } },
    { new: true, session },
  )
}

export async function setUserStatus(req, res, next) {
  try {
    const result = await setActive(req.params.id, req.body.isActive, null)
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

export async function getReports(req, res, next) {
  try {
    const q = pageQuery(req, { status: z.enum(reportStates).optional() })
    await list(
      res,
      reports(q.status ? { status: q.status } : {}).populate('reporter resolvedBy', summary),
      q,
    )
  } catch (err) {
    next(err)
  }
}

async function takeDown(id, session) {
  const task = await Task.findById(id).session(session)
  check(task, 404, 'Task not found')
  const result = await Submission.updateMany(
    { task: id, status: { $in: active } },
    { $set: { status: 'withdrawn' } },
    { session },
  )
  task.claimsCount -= result.modifiedCount
  task.status = 'removed'
  return task.save({ session })
}

export async function removeTask(req, res, next) {
  try {
    const result = await transaction((session) => takeDown(req.params.id, session))
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

export async function resolveReport(req, res, next) {
  try {
    const { decision, action, note } = req.body
    const result = await transaction(async (session) => {
      const report = await Report.findById(req.params.id).session(session)
      check(report, 404, 'Report not found')
      check(report.status === 'pending', 409, 'Report already handled')
      if (decision === 'resolve' && action) {
        if (action === 'removeTask') {
          check(report.reportedTask, 400, 'Select a task report')
          await takeDown(report.reportedTask, session)
        } else {
          check(report.reportedUser, 400, 'Select a user report')
          await setActive(report.reportedUser, false, session)
        }
      }
      Object.assign(report, {
        status: decision === 'resolve' ? 'resolved' : 'dismissed',
        resolvedBy: req.user.id,
        resolvedAt: new Date(),
        resolutionNote: note,
      })
      return report.save({ session })
    })
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}
