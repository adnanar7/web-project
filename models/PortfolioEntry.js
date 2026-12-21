import { Schema, model } from 'mongoose'
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true })
const schema = new Schema(
  {
    student: ref('User'),
    poster: ref('User'),
    task: ref('Task'),
    submission: { ...ref('Submission'), unique: true },
    title: { type: String, required: true },
    category: String,
    skillsDemonstrated: [String],
    hoursSpent: { type: Number, min: 1, required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    posterFeedback: { type: String, maxlength: 1000 },
    posterOrganization: String,
    isPublic: { type: Boolean, default: true },
    approvedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
)
schema.index({ student: 1, approvedAt: -1 })
schema.index({ isPublic: 1, approvedAt: -1, _id: -1 })
export const PortfolioEntry = model('PortfolioEntry', schema)
export function snapshot(task, sub, poster) {
  return {
    student: sub.student,
    poster: poster._id,
    task: task._id,
    submission: sub._id,
    title: task.title,
    category: task.category,
    skillsDemonstrated: task.skillsRequired,
    hoursSpent: task.estimatedHours,
    rating: sub.rating,
    posterFeedback: sub.feedback,
    posterOrganization: poster.organization,
    approvedAt: sub.reviewedAt,
  }
}
