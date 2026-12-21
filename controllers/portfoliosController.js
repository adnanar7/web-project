import { User, profile } from '../models/User.js'
import { PortfolioEntry } from '../models/PortfolioEntry.js'
import { check, pageQuery } from '../middleware/http.js'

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
    res.json({ success: true, data: item })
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
