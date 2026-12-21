import { Schema, model } from 'mongoose'
export const active = ['claimed', 'submitted', 'revision_requested']
export const states = [...active, 'approved', 'rejected', 'withdrawn']
const schema = new Schema(
  {
    task: { type: Schema.Types.ObjectId, ref: 'Task', required: true },
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: states, default: 'claimed' },
    submissionLink: {
      type: String,
      maxlength: 500,
      match: /^https?:\/\/[^\s]+$/i,
      required() {
        return this.status === 'submitted'
      },
    },
    note: { type: String, maxlength: 1000, default: '' },
    feedback: {
      type: String,
      maxlength: 1000,
      required() {
        return ['revision_requested', 'rejected'].includes(this.status)
      },
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required() {
        return this.status === 'approved'
      },
    },
    revisionCount: { type: Number, min: 0, max: 2, default: 0 },
    claimedAt: { type: Date, default: Date.now },
    submittedAt: Date,
    reviewedAt: Date,
  },
  { timestamps: true },
)
schema.index({ task: 1, student: 1 }, { unique: true })
schema.index({ student: 1, status: 1 })
schema.index({ task: 1, status: 1 })
export const Submission = model('Submission', schema)
