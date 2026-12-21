import express from 'express'
import {
  getMySubmissions,
  getSubmission,
  decideApplication,
  submitWork,
  withdrawClaim,
  reviewSubmission,
} from '../controllers/submissionsController.js'
import { requireAuth, requireRole } from '../middleware/requireAuth.js'
import { validateParams, validate } from '../middleware/http.js'
import * as schemas from '../middleware/validators.js'

export const submissionsRouter = express.Router()
validateParams(submissionsRouter)

submissionsRouter.get('/mine', requireAuth, requireRole('student'), getMySubmissions)
submissionsRouter.get('/:id', requireAuth, getSubmission)
submissionsRouter.patch(
  '/:id/application',
  requireAuth,
  requireRole('poster'),
  validate(schemas.applicationDecision),
  decideApplication,
)
submissionsRouter.patch(
  '/:id/submit',
  requireAuth,
  requireRole('student'),
  validate(schemas.submit),
  submitWork,
)
submissionsRouter.patch('/:id/withdraw', requireAuth, requireRole('student'), withdrawClaim)
submissionsRouter.patch(
  '/:id/review',
  requireAuth,
  requireRole('poster'),
  validate(schemas.review),
  reviewSubmission,
)
