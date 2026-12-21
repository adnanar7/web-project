import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import morgan from 'morgan'
import { AppError, errors, limiter, sanitizeInput } from './middleware/http.js'
import { authRouter } from './routes/auth.js'
import { usersRouter } from './routes/users.js'
import { tasksRouter } from './routes/tasks.js'
import { submissionsRouter } from './routes/submissions.js'
import { portfoliosRouter } from './routes/portfolios.js'
import { reportsRouter } from './routes/reports.js'
import { adminRouter } from './routes/admin.js'
import { recruitmentRouter } from './routes/recruitment.js'

export function createApp(frontend) {
  const app = express()
  app.set('query parser', 'simple')
  const port = process.env.PORT || 5000
  const origins = (
    process.env.CLIENT_ORIGINS || 'http://localhost:' + port + ',http://127.0.0.1:' + port
  )
    .split(',')
    .map((s) => s.trim())
  app.use(
    '/api',
    helmet(),
    cors({
      origin(origin, cb) {
        if (!origin || origins.includes(origin)) return cb(null, true)
        cb(new AppError(403, 'Origin not allowed'))
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    }),
    express.json({ limit: '10kb' }),
    cookieParser(),
    sanitizeInput,
    morgan('dev'),
    limiter(100, 15),
  )
  app.use('/api/v1/auth', authRouter)
  app.use('/api/v1/users', usersRouter)
  app.use('/api/v1/tasks', tasksRouter)
  app.use('/api/v1/submissions', submissionsRouter)
  app.use('/api/v1/portfolios', portfoliosRouter)
  app.use('/api/v1/reports', reportsRouter)
  app.use('/api/v1/admin', adminRouter)
  app.use('/api/v1/recruitment', recruitmentRouter)
  app.use('/api', (req, res, next) => next(new AppError(404, 'Route not found')))
  if (frontend) app.use(frontend)
  app.use(errors)
  return app
}
