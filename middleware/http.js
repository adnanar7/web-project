import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import sanitize from 'sanitize-html'
import mongo from 'express-mongo-sanitize'
export class AppError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

export function check(condition, status, message) {
  if (!condition) throw new AppError(status, message)
}

export function parse(schema, input) {
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) =>
      [i.path.join('.'), i.message].filter(Boolean).join(' — '),
    )
    throw new AppError(400, details.join('. '), details)
  }
  return parsed.data
}
export function validate(schema) {
  return function validateBody(req, res, next) {
    req.body = parse(schema, req.body)
    next()
  }
}

export const id = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id')
export const username = z
  .string()
  .toLowerCase()
  .regex(/^\w{3,30}$/, 'Use 3–30 letters, digits or underscores')

export function validateParams(router) {
  router.param('id', (req, res, next, value) => {
    parse(id, value)
    next()
  })
  router.param('username', (req, res, next, value) => {
    req.params.username = parse(username, value)
    next()
  })
}
export const escapeRegex = (text) => text.replace(/[.*+?^$()|[\]\\]/g, '\\$&')

// A skill filter matches a whole tag, even when the name contains symbols like C++.
export function exactSkill(skill) {
  return new RegExp('^' + escapeRegex(skill.trim()) + '$', 'i')
}

export function pageInfo(page, limit, total) {
  return { page, limit, total, pages: Math.ceil(total / limit) }
}

export const pagination = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
})

export function pageQuery(req, fields = {}) {
  return parse(pagination.extend(fields), req.query)
}

export async function list(res, query, { page, limit }, sort = { createdAt: -1, _id: -1 }) {
  const [total, data] = await Promise.all([
    query.model.countDocuments(query.getFilter()),
    query
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
  ])
  const meta = pageInfo(page, limit, total)
  res.json({ success: true, data, meta })
}
export const limiter = (limit, minutes, keyGenerator) =>
  rateLimit({
    limit,
    windowMs: minutes * 60000,
    keyGenerator,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { success: false, error: 'Too many requests. Please try again later.' },
  })

function clean(value, key, depth = 0) {
  check(depth < 15, 400, 'Too many nested fields')
  if (typeof value === 'string' && !/password$/i.test(key)) {
    return sanitize(value.trim(), { allowedTags: [], allowedAttributes: {} })
      .replaceAll('&amp;', '&')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .trim()
  }
  if (value && typeof value === 'object')
    for (const k of Object.keys(value)) value[k] = clean(value[k], k, depth + 1)
  return value
}

export function sanitizeInput(req, res, next) {
  for (const data of [req.body, req.query]) {
    if (mongo.has(data)) {
      mongo.sanitize(data)
      throw new AppError(400, 'Invalid field name')
    }
    clean(data, '')
  }
  next()
}

export function errors(err, req, res, next) {
  if (res.headersSent) return next(err)
  let status = err.status || 500,
    message = err.message
  if (err.code === 11000) {
    status = 409
    message = 'Already exists — ' + Object.keys(err.keyPattern || {}).join(', ')
  }
  if (err.name === 'ValidationError') {
    status = 400
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ')
  }
  if (err.name === 'CastError') {
    status = 400
    message = 'Invalid id or value'
  }
  if (err.type === 'entity.parse.failed') message = 'Malformed JSON'
  if (status >= 500) {
    console.error(err)
    message = 'Internal server error'
  }
  res.status(status).json({ success: false, error: message, details: err.details })
}
