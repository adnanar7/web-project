import { z } from 'zod'
import { Task, categories } from '../models/Task.js'
import { User, summary } from '../models/User.js'
import { Submission, active, states } from '../models/Submission.js'
import { transaction } from '../db/db.js'
import { check, list, pageQuery, escapeRegex, id } from '../middleware/http.js'

export async function closeExpiredTasks() {
  await Task.updateMany(
    { status: { $in: ['open', 'filled'] }, deadline: { $lte: new Date() } },
    { $set: { status: 'closed' } },
  )
}

export async function getTasks(req, res, next) {
  try {
    const hours = z.coerce.number().min(0).max(40).optional()
    const q = pageQuery(req, {
      category: z.enum(categories).optional(),
      minHours: hours,
      maxHours: hours,
      search: z.string().max(100).optional(),
      skills: z.string().max(250).optional(),
      sort: z.enum(['newest', 'deadline', 'hours']).default('newest'),
      ids: z
        .string()
        .transform((s) => s.split(','))
        .pipe(z.array(id).max(50))
        .optional(),
    })
    const filter = { status: 'open', deadline: { $gt: new Date() } }
    if (q.ids) filter._id = { $in: q.ids }
    if (q.category) filter.category = q.category
    if (q.skills)
      filter.skillsRequired = {
        $in: q.skills.split(',').map((s) => new RegExp('^' + escapeRegex(s.trim()) + '$', 'i')),
      }
    if (q.minHours != null || q.maxHours != null) {
      check((q.minHours ?? 0) <= (q.maxHours ?? 40), 400, 'Minimum hours must not exceed maximum')
      filter.estimatedHours = { $gte: q.minHours ?? 0, $lte: q.maxHours ?? 40 }
    }
    if (q.search) {
      const pattern = new RegExp(escapeRegex(q.search), 'i')
      filter.$or = [{ title: pattern }, { description: pattern }, { skillsRequired: pattern }]
    }
    const sort = {
      newest: { createdAt: -1 },
      deadline: { deadline: 1 },
      hours: { estimatedHours: 1 },
    }[q.sort]
    await list(res, Task.find(filter).populate('poster', summary), q, { ...sort, _id: -1 })
  } catch (err) {
    next(err)
  }
}

export async function getMyTasks(req, res, next) {
  try {
    await closeExpiredTasks()
    await list(res, Task.find({ poster: req.user.id }).populate('poster', summary), pageQuery(req))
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
    const q = pageQuery(req, { status: z.enum(states).optional() })
    await list(
      res,
      Submission.find({ task: task.id, ...(q.status ? { status: q.status } : {}) }).populate(
        'student',
        summary,
      ),
      q,
      { updatedAt: -1 },
    )
  } catch (err) {
    next(err)
  }
}

export async function claimTask(req, res, next) {
  try {
    const student = req.user._id
    const submission = await transaction(async (session) => {
      // Writing the student version makes simultaneous claims retry the three-claim check.
      await User.updateOne({ _id: student }, { $inc: { __v: 1 } }, { session, timestamps: false })
      const task = await Task.findById(req.params.id).session(session)
      check(task && task.status !== 'removed', 404, 'Task not found')
      check(
        task.status === 'open' && task.deadline > Date.now() && task.claimsCount < task.maxClaims,
        409,
        'No available slots',
      )
      // Reuse a withdrawn claim to keep one record per student and task.
      const match = { task: task._id, student }
      const existing = await Submission.findOne(match).session(session)
      check(!existing || existing.status === 'withdrawn', 409, 'You already claimed this task')
      const activeCount = await Submission.countDocuments({
        student,
        status: { $in: active },
      }).session(session)
      check(activeCount < 3, 409, 'You already have three active claims')
      // Reserve a slot only if the task still has room.
      const updated = await Task.findOneAndUpdate(
        {
          _id: task.id,
          status: 'open',
          deadline: { $gt: new Date() },
          claimsCount: { $lt: task.maxClaims },
        },
        {
          $inc: { claimsCount: 1 },
          $set: { status: task.claimsCount + 1 === task.maxClaims ? 'filled' : 'open' },
        },
        { session },
      )
      check(updated, 409, 'No available slots')
      const claim = existing || new Submission(match)
      Object.assign(claim, {
        status: 'claimed',
        claimedAt: new Date(),
        submittedAt: undefined,
        reviewedAt: undefined,
        submissionLink: undefined,
        feedback: undefined,
        note: '',
      })
      return claim.save({ session })
    })
    res.status(201).json({ success: true, data: submission })
  } catch (err) {
    next(err)
  }
}
