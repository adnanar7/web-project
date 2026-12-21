import { Schema, model } from 'mongoose'
const schema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    username: { type: String, required: true, lowercase: true, unique: true, match: /^\w{3,30}$/ },
    email: {
      type: String,
      required: true,
      lowercase: true,
      unique: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['student', 'poster', 'recruiter', 'admin'], default: 'student' },
    shortlist: {
      type: [{ type: Schema.Types.ObjectId, ref: 'User' }],
      select: false,
      default: undefined,
    },
    bio: { type: String, maxlength: 300, default: '' },
    headline: { type: String, trim: true, maxlength: 100 },
    skills: { type: [{ type: String, maxlength: 30 }], validate: (arr) => arr.length <= 15 },
    institution: { type: String, maxlength: 80 },
    organization: {
      type: String,
      maxlength: 80,
      required() {
        return this.role === 'poster' || this.role === 'recruiter'
      },
    },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    sessionVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true },
)
schema.index({ role: 1, isVerified: 1 })
export const User = model('User', schema)
export const summary = 'name username role organization institution isVerified'
export const profile = summary + ' headline bio skills createdAt'
