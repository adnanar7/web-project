import { taskFilters, submissionFilters } from '../middleware/validators.js'
import { Task } from '../models/Task.js'
import { summary } from '../models/User.js'
import { Submission, active, closeApplications } from '../models/Submission.js'
import { PortfolioEntry } from '../models/PortfolioEntry.js'
import { transaction } from '../db/db.js'
import { check, list, pageInfo, pageQuery, escapeRegex, exactSkill } from '../middleware/http.js'

export async function closeExpiredTasks() {
  const expired = { status: { $in: ['open', 'filled'] }, deadline: { $lte: new Date() } }
  if (!(await Task.exists(expired))) return
  await transaction(async (session) => {
    const ids = await Task.find(expired).session(session).distinct('_id')
    await Task.updateMany({ _id: { $in: ids } }, { $set: { status: 'closed' } }, { session })
    await closeApplications({ $in: ids }, session)
  })
}

function buildTaskFilter(options) {
  const filter = { status: 'open', deadline: { $gt: new Date() } }
  if (options.ids) filter._id = { $in: options.ids }
  if (options.category) filter.category = options.category
  if (options.skills) {
    const skills = options.skills.split(',').map(exactSkill)
    filter.skillsRequired = { $in: skills }
  }
  if (options.minHours != null || options.maxHours != null) {
    const min = options.minHours ?? 0
    const max = options.maxHours ?? 40
    check(min <= max, 400, 'Minimum hours must not exceed maximum')
    filter.estimatedHours = { $gte: min, $lte: max }
  }
  if (options.search) {
    const pattern = new RegExp(escapeRegex(options.search), 'i')
    filter.$or = [{ title: pattern }, { description: pattern }, { skillsRequired: pattern }]
  }
  return filter
}

export async function getTasks(req, res, next) {
  try {
    const options = pageQuery(req, taskFilters)
    const filter = buildTaskFilter(options)
    const tasks = Task.find(filter).populate('poster', summary)
    const sort = {
      newest: { createdAt: -1, _id: -1 },
      deadline: { deadline: 1, _id: -1 },
      hours: { estimatedHours: 1, _id: -1 },
    }
    await list(res, tasks, options, sort[options.sort])
  } catch (err) {
    next(err)
  }
}

export async function getMyTasks(req, res, next) {
  try {
    await closeExpiredTasks()
    const tasks = Task.find({ poster: req.user.id })
      .populate('poster', summary)
      .populate('pendingCount')
      .lean()
    await list(res, tasks, pageQuery(req))
  } catch (err) {
    next(err)
  }
}

export async function getTask(req, res, next) {
  try {
    await closeExpiredTasks()
    const task = await Task.findOne({ _id: req.params.id, status: { $ne: 'removed' } })
      .populate('poster', summary)
      .lean()
    check(task, 404, 'Task not found')
    if (req.user?.role === 'student')
      task.mySubmission = await Submission.findOne({ task: task._id, student: req.user.id }).select(
        'status',
      )
    res.json({ success: true, data: task })
  } catch (err) {
    next(err)
  }
}

export async function createTask(req, res, next) {
  try {
    const result = await Task.create({ ...req.body, poster: req.user.id })
    res.status(201).json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

async function getOwnedTask(req, session) {
  const task = await Task.findById(req.params.id).session(session)
  check(task && task.status !== 'removed', 404, 'Task not found')
  check(task.poster.equals(req.user._id), 403, 'Only the poster can do this')
  return task
}

export async function updateTask(req, res, next) {
  try {
    const result = await transaction(async (session) => {
      const task = await getOwnedTask(req, session)
      check(task.deadline > Date.now() && task.status !== 'closed', 409, 'Task is closed')
      if (task.claimsCount)
        check(
          Object.keys(req.body).every((k) => ['title', 'description'].includes(k)),
          409,
          'Only title and description can change after claims',
        )
      Object.assign(task, req.body)
      return task.save({ session })
    })
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

export async function closeTask(req, res, next) {
  try {
    const result = await transaction(async (session) => {
      const task = await getOwnedTask(req, session)
      check(task.status !== 'closed' && task.deadline > Date.now(), 409, 'Already closed')
      await closeApplications(task.id, session)
      task.status = 'closed'
      return task.save({ session })
    })
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

export async function deleteTask(req, res, next) {
  try {
    const result = await transaction(async (session) => {
      const task = await getOwnedTask(req, session)
      check(!task.claimsCount, 409, 'Cannot delete a task with claims')
      await closeApplications(task.id, session)
      task.status = 'removed'
      return task.save({ session })
    })
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}

export async function getTaskSubmissions(req, res, next) {
  try {
    const task = await getOwnedTask(req, null)
    const options = pageQuery(req, submissionFilters)
    const filter = { task: task.id }
    if (options.status) filter.status = options.status
    const { page, limit } = options
    const total = await Submission.countDocuments(filter)
    const data = await Submission.find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('student', summary + ' headline skills')
      .lean()

    // Summarize only public work for the students on this page.
    const students = data.map((item) => item.student._id)
    const ratings = await PortfolioEntry.aggregate([
      { $match: { student: { $in: students }, isPublic: true } },
      { $group: { _id: '$student', average: { $avg: '$rating' }, count: { $sum: 1 } } },
    ])
    for (const item of data) {
      item.ratingSummary = ratings.find((rating) => rating._id.equals(item.student._id))
    }
    res.json({ success: true, data, meta: pageInfo(page, limit, total) })
  } catch (err) {
    next(err)
  }
}

export async function checkStudentLimit(student, session) {
  const count = await Submission.countDocuments({ student, status: { $in: active } }).session(
    session,
  )
  check(count < 3, 409, 'This student already has three active tasks')
}

export async function applyForTask(req, res, next) {
  try {
    const student = req.user._id
    const submission = await transaction(async (session) => {
      // Touch the task so a concurrent closure or final acceptance must be rechecked.
      const task = await Task.findByIdAndUpdate(
        req.params.id,
        { $inc: { __v: 1 } },
        { session, timestamps: false },
      )
      check(task && task.status !== 'removed', 404, 'Task not found')
      const open = task.status === 'open' && task.deadline > Date.now()
      check(open && task.claimsCount < task.maxClaims, 409, 'Applications are closed')
      const match = { task: task._id, student }
      const previous = await Submission.findOne(match).session(session)
      check(!previous || previous.status === 'withdrawn', 409, 'You already applied for this task')
      await checkStudentLimit(student, session)

      // Reapplying after withdrawal still requires approval. Preserve the revision limit.
      const application = previous || new Submission(match)
      application.status = 'pending'
      application.applicationMessage = req.body.applicationMessage
      application.appliedAt = new Date()
      application.claimedAt = undefined
      application.submittedAt = undefined
      application.reviewedAt = undefined
      application.submissionLink = undefined
      application.feedback = undefined
      application.note = ''
      return application.save({ session })
    })
    res.status(201).json({ success: true, data: submission })
  } catch (err) {
    next(err)
  }
}
