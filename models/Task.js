import { Schema, model } from 'mongoose'
export const categories = ['development', 'design', 'data', 'writing', 'research', 'other']
export const taskStates = ['open', 'filled', 'closed', 'removed']
const schema = new Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 100 },
    description: { type: String, required: true, minlength: 20, maxlength: 2000 },
    category: { type: String, required: true, enum: categories },
    skillsRequired: { type: [{ type: String, maxlength: 30 }], validate: (arr) => arr.length <= 8 },
    estimatedHours: { type: Number, required: true, min: 1, max: 40 },
    deadline: {
      type: Date,
      required: true,
      validate(value) {
        return !this.isModified('deadline') || value > Date.now()
      },
    },
    maxClaims: { type: Number, min: 1, max: 5, default: 1, validate: Number.isInteger },
    claimsCount: {
      type: Number,
      min: 0,
      default: 0,
      validate(n) {
        return n <= this.maxClaims
      },
    },
    status: { type: String, enum: taskStates, default: 'open' },
    poster: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
)
// Only the poster's dashboard populates this count.
schema.virtual('pendingCount', {
  ref: 'Submission',
  localField: '_id',
  foreignField: 'task',
  match: { status: 'pending' },
  count: true,
})
schema.index({ status: 1, deadline: 1 })
schema.index({ poster: 1, status: 1 })
schema.index({ category: 1 })
export const Task = model('Task', schema)
