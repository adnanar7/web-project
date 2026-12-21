import express from 'express'
import { getUser, updateProfile, deactivateAccount } from '../controllers/usersController.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { validateParams, validate } from '../middleware/http.js'
import * as schemas from '../middleware/validators.js'

export const usersRouter = express.Router()
validateParams(usersRouter)

usersRouter.get('/:username', getUser)
usersRouter.put('/me', requireAuth, validate(schemas.profile), updateProfile)
usersRouter.delete('/me', requireAuth, deactivateAccount)
