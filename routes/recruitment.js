import express from 'express'
import { requireAuth, requireRole } from '../middleware/requireAuth.js'
import { validate, validateParams } from '../middleware/http.js'
import * as schemas from '../middleware/validators.js'
import {
  getShortlist,
  saveStudent,
  removeStudent,
  getInvitations,
  sendInvitation,
  respondToInvitation,
} from '../controllers/recruitmentController.js'

export const recruitmentRouter = express.Router()
validateParams(recruitmentRouter)
recruitmentRouter.use(requireAuth)

const recruiter = requireRole('recruiter')
recruitmentRouter.get('/shortlist', recruiter, getShortlist)
recruitmentRouter.put('/shortlist/:username', recruiter, saveStudent)
recruitmentRouter.delete('/shortlist/:username', recruiter, removeStudent)
recruitmentRouter.get('/invitations', getInvitations)
recruitmentRouter.post('/invitations', recruiter, validate(schemas.invitation), sendInvitation)
recruitmentRouter.patch(
  '/invitations/:id',
  requireRole('student'),
  validate(schemas.invitationResponse),
  respondToInvitation,
)
