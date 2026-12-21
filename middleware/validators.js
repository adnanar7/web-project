import { z } from 'zod'
import { username, id } from './http.js'
import { categories } from '../models/Task.js'
import { reasons } from '../models/Report.js'

const name = z.string().min(2).max(60)
const org = z.string().min(1).max(80)
const email = z.email().max(254).toLowerCase()
const password = z
  .string()
  .min(8)
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'Include uppercase, lowercase and a digit')
  .refine((s) => Buffer.byteLength(s) <= 72, 'Maximum 72 bytes')
const tags = (n) =>
  z
    .array(z.string().min(1).max(30))
    .max(n)
    .transform((tags) => [...new Set(tags)])
export const register = z
  .strictObject({
    name,
    username,
    email,
    password,
    role: z.enum(['student', 'poster']).default('student'),
    organization: org.optional(),
  })
  .refine((u) => u.role !== 'poster' || u.organization, 'Organization is required for posters')
export const login = z.strictObject({ email, password: z.string().min(1) })
export const change = z.strictObject({ currentPassword: z.string().min(1), newPassword: password })
export const profile = z
  .strictObject({
    name,
    bio: z.string().max(300),
    headline: z.string().trim().max(100),
    skills: tags(15),
    institution: z.string().max(80),
    organization: org,
  })
  .partial()
export const task = z.strictObject({
  title: z.string().min(5).max(100),
  description: z.string().min(20).max(2000),
  category: z.enum(categories),
  skillsRequired: tags(8).optional(),
  estimatedHours: z.number().min(1).max(40),
  deadline: z.iso
    .datetime({ offset: true })
    .refine((d) => Date.parse(d) > Date.now(), 'Choose a future deadline'),
  maxClaims: z.number().int().min(1).max(5).optional(),
})
export const submit = z.strictObject({
  submissionLink: z
    .url({ protocol: /^https?$/ })
    .max(500)
    .regex(/^https?:\/\/\S+$/i),
  note: z.string().max(1000).default(''),
})
export const review = z
  .strictObject({
    decision: z.enum(['approve', 'reject', 'revise']),
    rating: z.number().int().min(1).max(5).optional(),
    feedback: z.string().max(1000).optional(),
  })
  .refine(
    (r) => (r.decision === 'approve' ? r.rating : r.feedback),
    'Provide a rating for approval or feedback for revision and rejection',
  )
export const report = z
  .strictObject({
    reportedTask: id.optional(),
    reportedUser: id.optional(),
    reason: z.enum(reasons),
    details: z.string().max(500).optional(),
  })
  .refine((r) => !!r.reportedTask !== !!r.reportedUser, 'Report exactly one task or user')
export const resolve = z.strictObject({
  decision: z.enum(['resolve', 'dismiss']),
  action: z.enum(['removeTask', 'deactivateUser']).optional(),
  note: z.string().max(500).optional(),
})
export const verify = z.strictObject({ isVerified: z.boolean().default(true) })
export const status = z.strictObject({ isActive: z.boolean() })
export const visibility = z.strictObject({ isPublic: z.boolean() })
