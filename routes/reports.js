import express from 'express'
import { createReport, getMyReports } from '../controllers/reportsController.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { validate, limiter } from '../middleware/http.js'
import * as schemas from '../middleware/validators.js'

export const reportsRouter = express.Router()

reportsRouter.post(
  '/',
  requireAuth,
  limiter(10, 60, (req) => req.user.id),
  validate(schemas.report),
  createReport,
)
reportsRouter.get('/mine', requireAuth, getMyReports)
