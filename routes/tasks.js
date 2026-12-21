import express from 'express'
import {
  getTasks,
  getMyTasks,
  getTask,
  createTask,
  updateTask,
  closeTask,
  deleteTask,
  applyForTask,
  getTaskSubmissions,
} from '../controllers/tasksController.js'
import {
  requireAuth,
  optionalAuth,
  requireRole,
  requireVerifiedPoster,
} from '../middleware/requireAuth.js'
import { validateParams, validate } from '../middleware/http.js'
import * as schemas from '../middleware/validators.js'

export const tasksRouter = express.Router()
validateParams(tasksRouter)

tasksRouter.get('/', getTasks)
tasksRouter.get('/mine', requireAuth, requireRole('poster'), getMyTasks)
tasksRouter.get('/:id', optionalAuth, getTask)
tasksRouter.post(
  '/',
  requireAuth,
  requireRole('poster'),
  requireVerifiedPoster,
  validate(schemas.task),
  createTask,
)
tasksRouter.put(
  '/:id',
  requireAuth,
  requireRole('poster'),
  requireVerifiedPoster,
  validate(schemas.task.partial()),
  updateTask,
)
tasksRouter.patch('/:id/close', requireAuth, requireRole('poster'), closeTask)
tasksRouter.delete('/:id', requireAuth, requireRole('poster'), deleteTask)
tasksRouter.post(
  '/:id/claim',
  requireAuth,
  requireRole('student'),
  validate(schemas.application),
  applyForTask,
)
tasksRouter.get('/:id/submissions', requireAuth, requireRole('poster'), getTaskSubmissions)
