import express from 'express'
import {
  getStats,
  getUsers,
  verifyPoster,
  setUserStatus,
  getReports,
  resolveReport,
  removeTask,
} from '../controllers/adminController.js'
import { requireAuth, requireRole } from '../middleware/requireAuth.js'
import { validateParams, validate } from '../middleware/http.js'
import * as schemas from '../middleware/validators.js'

export const adminRouter = express.Router()
validateParams(adminRouter)
adminRouter.use(requireAuth, requireRole('admin'))
adminRouter.get('/stats', getStats)
adminRouter.get('/users', getUsers)
adminRouter.patch('/users/:id/verify', validate(schemas.verify), verifyPoster)
adminRouter.patch('/users/:id/status', validate(schemas.status), setUserStatus)
adminRouter.get('/reports', getReports)
adminRouter.patch('/reports/:id', validate(schemas.resolve), resolveReport)
adminRouter.delete('/tasks/:id', removeTask)
