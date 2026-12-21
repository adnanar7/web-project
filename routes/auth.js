import express from 'express'
import {
  registerUser,
  loginUser,
  logoutUser,
  changePassword,
} from '../controllers/authController.js'
import { getCurrentUser } from '../controllers/meController.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { validate, limiter } from '../middleware/http.js'
import * as schemas from '../middleware/validators.js'

export const authRouter = express.Router()

authRouter.post('/register', limiter(10, 60), validate(schemas.register), registerUser)
authRouter.post('/login', limiter(5, 10), validate(schemas.login), loginUser)
authRouter.post('/logout', requireAuth, logoutUser)
authRouter.get('/me', requireAuth, getCurrentUser)
authRouter.patch('/change-password', requireAuth, validate(schemas.change), changePassword)
