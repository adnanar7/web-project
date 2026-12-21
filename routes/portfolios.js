import express from 'express'
import {
  getTalentFeed,
  getPortfolio,
  getEntry,
  updateVisibility,
} from '../controllers/portfoliosController.js'
import { requireAuth, optionalAuth, requireRole } from '../middleware/requireAuth.js'
import { validateParams, validate } from '../middleware/http.js'
import * as schemas from '../middleware/validators.js'

export const portfoliosRouter = express.Router()
validateParams(portfoliosRouter)

portfoliosRouter.get('/public/feed', getTalentFeed)
portfoliosRouter.get('/entries/:id', optionalAuth, getEntry)
portfoliosRouter.patch(
  '/entries/:id/visibility',
  requireAuth,
  requireRole('student'),
  validate(schemas.visibility),
  updateVisibility,
)
portfoliosRouter.get('/:username', optionalAuth, getPortfolio)
