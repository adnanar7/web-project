import { User, summary } from '../models/User.js'
import { Task } from '../models/Task.js'
import { Report } from '../models/Report.js'
import { check, pageQuery, list } from '../middleware/http.js'

export async function createReport(req, res, next) {
  try {
    const { reportedTask, reportedUser } = req.body
    let ownerId
    if (reportedTask) {
      const task = await Task.findOne({ _id: reportedTask, status: { $ne: 'removed' } })
      check(task, 404, 'Task not found')
      ownerId = task.poster
    } else {
      const user = await User.findOne({ _id: reportedUser, isActive: true })
      check(user, 404, 'User not found')
      ownerId = user._id
    }
    check(!ownerId.equals(req.user._id), 400, 'You cannot report yourself or your own task')
    const result = await Report.create({ ...req.body, reporter: req.user.id })
    res.status(201).json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

export function reports(filter) {
  return Report.find(filter)
    .populate('reportedTask', 'title status')
    .populate('reportedUser', summary)
}

export async function getMyReports(req, res, next) {
  try {
    await list(res, reports({ reporter: req.user.id }), pageQuery(req))
  } catch (err) {
    next(err)
  }
}
