import { Schema, model } from 'mongoose'

const schema = new Schema(
  {
    recruiter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    organization: { type: String, required: true, maxlength: 80 },
    type: { type: String, enum: ['internship', 'job'], required: true },
    title: { type: String, required: true, maxlength: 100 },
    message: { type: String, required: true, maxlength: 1000 },
    replyEmail: { type: String, maxlength: 254 },
    status: { type: String, enum: ['pending', 'accepted', 'declined'], default: 'pending' },
    respondedAt: Date,
  },
  { timestamps: true },
)

// A double click cannot create a second pending invitation for the same student.
schema.index(
  { recruiter: 1, student: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } },
)
schema.index({ student: 1, createdAt: -1 })
schema.index({ recruiter: 1, createdAt: -1 })

export const Invitation = model('Invitation', schema)
