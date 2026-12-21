import { talentFilters } from '../middleware/validators.js'
import { User, profile } from '../models/User.js'
import { Task } from '../models/Task.js'
import { PortfolioEntry } from '../models/PortfolioEntry.js'
import { check, escapeRegex, exactSkill, pageQuery, pageInfo } from '../middleware/http.js'

// Only these fields can appear on Discover Talent.
const publicFields = {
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
}

function projectFilter({ category, minRating, skill }) {
  const filter = { isPublic: true }
  if (category) filter.category = category
  if (minRating) filter.rating = { $gte: minRating }
  if (skill) filter.skillsDemonstrated = exactSkill(skill)
  return filter
}

function studentFilter(search) {
  const filter = { 'student.isActive': true, 'student.role': 'student' }
  if (!search) return filter

  // @username means an exact match. Other searches can match part of a word.
  if (search.startsWith('@')) {
    filter['student.username'] = search.slice(1).toLowerCase()
  } else {
    const pattern = new RegExp(escapeRegex(search), 'i')
    filter.$or = [
      { 'student.name': pattern },
      { 'student.username': pattern },
      { 'student.headline': pattern },
      { title: pattern },
      { skillsDemonstrated: pattern },
      { posterOrganization: pattern },
    ]
  }
  return filter
}

export async function getTalentFeed(req, res, next) {
  try {
    const options = pageQuery(req, talentFilters)
    const { page, limit } = options
    const skip = (page - 1) * limit
    const newest = { approvedAt: -1, _id: -1 }
    const sort = options.sort === 'rating' ? { rating: -1, ...newest } : newest

    const [feed] = await PortfolioEntry.aggregate([
      { $match: projectFilter(options) },
      { $sort: sort },
      // Replace each student ID with the matching account before searching names.
      { $lookup: { from: 'users', localField: 'student', foreignField: '_id', as: 'student' } },
      { $unwind: '$student' },
      { $match: studentFilter(options.search) },
      { $project: publicFields },
      // Both the page and total use the same set of visible projects.
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],
          counts: [{ $count: 'total' }],
        },
      },
    ])
    const total = feed.counts[0]?.total || 0
    res.set('Cache-Control', 'no-store')
    res.json({ success: true, data: feed.data, meta: pageInfo(page, limit, total) })
  } catch (err) {
    next(err)
  }
}

// Read one entry at a time so totals cover every visible page.
async function portfolioStats(filter) {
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
  return { total, totalHours, averageRating, topSkills }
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

    const entries = await PortfolioEntry.find(filter)
      .sort({ approvedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)

    const stats = await portfolioStats(filter)
    res.json({
      success: true,
      data: { profile: student, stats, entries },
      meta: pageInfo(page, limit, stats.total),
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
