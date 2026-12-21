import { z } from 'zod'
import { User, profile } from '../models/User.js'
import { categories, Task } from '../models/Task.js'
import { PortfolioEntry } from '../models/PortfolioEntry.js'
import { check, escapeRegex, pageQuery } from '../middleware/http.js'

export async function getTalentFeed(req, res, next) {
  try {
    const { page, limit, category, skill, minRating, search, sort } = pageQuery(req, {
      category: z.enum(categories).optional(),
      skill: z.string().trim().min(1).max(30).optional(),
      minRating: z.coerce.number().int().min(1).max(5).optional(),
      search: z.string().trim().max(100).optional(),
      sort: z.enum(['recent', 'rating']).default('recent'),
    })
    const projects = { isPublic: true }
    if (category) projects.category = category
    if (minRating) projects.rating = { $gte: minRating }
    if (skill) projects.skillsDemonstrated = new RegExp('^' + escapeRegex(skill) + '$', 'i')

    const students = { 'student.isActive': true, 'student.role': 'student' }
    if (search?.startsWith('@')) {
      students['student.username'] = search.slice(1).toLowerCase()
    } else if (search) {
      const pattern = new RegExp(escapeRegex(search), 'i')
      students.$or = [
        'student.name',
        'student.username',
        'student.headline',
        'title',
        'skillsDemonstrated',
        'posterOrganization',
      ].map((field) => ({ [field]: pattern }))
    }

    const newest = { approvedAt: -1, _id: -1 }
    // Filter out inactive students before counting or paging. Only return public fields.
    const [feed] = await PortfolioEntry.aggregate([
      { $match: projects },
      { $sort: sort === 'rating' ? { rating: -1, ...newest } : newest },
      { $lookup: { from: 'users', localField: 'student', foreignField: '_id', as: 'student' } },
      { $unwind: '$student' },
      { $match: students },
      {
        $project: {
          'student.name': 1,
          'student.username': 1,
          'student.headline': 1,
          'student.institution': 1,
          title: 1,
          category: 1,
          skillsDemonstrated: 1,
          approvedAt: 1,
          rating: 1,
          hoursSpent: 1,
          posterOrganization: 1,
          posterFeedback: 1,
        },
      },
      {
        $facet: {
          data: [{ $skip: (page - 1) * limit }, { $limit: limit }],
          counts: [{ $count: 'total' }],
        },
      },
    ])
    const total = feed.counts[0]?.total || 0
    res.set('Cache-Control', 'no-store')
    res.json({
      success: true,
      data: feed.data,
      meta: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (err) {
    next(err)
  }
}

export async function getPortfolio(req, res, next) {
  try {
    const student = await User.findOne({
      username: req.params.username,
      role: 'student',
      isActive: true,
    }).select(profile)
    check(student, 404, 'Portfolio not found')
    const { page, limit } = pageQuery(req)
    const filter = { student: student._id }
    if (student.id !== req.user?.id) filter.isPublic = true

    // Only this page is displayed. Totals include every entry the visitor may see.
    const entries = await PortfolioEntry.find(filter)
      .sort({ approvedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)

    let total = 0
    let totalHours = 0
    let totalRating = 0
    const skillCounts = new Map()
    const work = PortfolioEntry.find(filter).select('hoursSpent rating skillsDemonstrated').lean()
    for await (const entry of work) {
      total++
      totalHours += entry.hoursSpent
      totalRating += entry.rating
      for (const skill of entry.skillsDemonstrated) {
        skillCounts.set(skill, (skillCounts.get(skill) || 0) + 1)
      }
    }
    const topSkills = Array.from(skillCounts.keys())
      .sort((a, b) => skillCounts.get(b) - skillCounts.get(a) || a.localeCompare(b))
      .slice(0, 5)
    const averageRating = total ? Number((totalRating / total).toFixed(2)) : 0
    const stats = { total, totalHours, averageRating, topSkills }
    res.json({
      success: true,
      data: { profile: student, stats, entries },
      meta: {
        page,
        limit,
        total: stats.total,
        pages: Math.ceil(stats.total / limit),
      },
    })
  } catch (err) {
    next(err)
  }
}

export async function getEntry(req, res, next) {
  try {
    const item = await PortfolioEntry.findById(req.params.id).populate({
      path: 'student',
      select: profile,
      match: { isActive: true },
    })
    check(
      item?.student && (item.isPublic || item.student.id === req.user?.id),
      404,
      'Entry not found',
    )
    const task = await Task.findOne({ _id: item.task, status: { $ne: 'removed' } }).select(
      'description',
    )
    res.json({ success: true, data: { ...item.toObject(), brief: task?.description } })
  } catch (err) {
    next(err)
  }
}

export async function updateVisibility(req, res, next) {
  try {
    const item = await PortfolioEntry.findById(req.params.id)
    check(item, 404, 'Entry not found')
    check(item.student.equals(req.user._id), 403, 'Access denied')
    item.isPublic = req.body.isPublic
    const result = await item.save()
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
}
