import { Schema, model } from 'mongoose'
export const reasons = ['spam', 'fake_poster', 'inappropriate_content', 'misleading_task', 'other']
export const reportStates = ['pending', 'resolved', 'dismissed']
const user = { type: Schema.Types.ObjectId, ref: 'User' }
const schema = new Schema(
  {
    reporter: { ...user, required: true },
    reportedTask: { type: Schema.Types.ObjectId, ref: 'Task' },
    reportedUser: user,
    reason: { type: String, enum: reasons, required: true },
    details: { type: String, maxlength: 500 },
    status: { type: String, enum: reportStates, default: 'pending' },
    resolutionNote: { type: String, maxlength: 500 },
    resolvedBy: user,
    resolvedAt: Date,
  },
  { timestamps: true },
)
schema.pre('validate', function () {
  if (!!this.reportedTask === !!this.reportedUser)
    this.invalidate('reason', 'Choose one report target')
})
schema.index({ status: 1, createdAt: -1 })
schema.index({ reporter: 1, status: 1 })
for (const key of ['reportedTask', 'reportedUser'])
  schema.index(
    { reporter: 1, [key]: 1 },
    { unique: true, partialFilterExpression: { status: 'pending', [key]: { $exists: true } } },
  )
export const Report = model('Report', schema)
