import 'dotenv/config'
import express from 'express'
import path from 'node:path'
import { getDBConnection, disconnect } from './db/db.js'
import { createApp } from './app.js'
import { User } from './models/User.js'
import { seed } from './seed/data.js'
import { closeExpiredTasks } from './controllers/tasksController.js'
const PORT = Number(process.env.PORT || 5000)
const dev = process.argv.includes('--dev')
if (process.env.NODE_ENV === 'production' && (!process.env.MONGO_URI || !process.env.JWT_SECRET))
  throw Error('Configure MONGO_URI and JWT_SECRET for production')
await getDBConnection()
if (!process.env.MONGO_URI && !(await User.exists({}))) await seed()
let vite, frontend
if (dev) {
  const { createServer } = await import('vite')
  vite = await createServer({ server: { middlewareMode: true } })
  frontend = vite.middlewares
} else {
  frontend = express
    .Router()
    .use(express.static('dist'))
    .get('*', (req, res) => res.sendFile(path.resolve('dist/index.html')))
}
const server = createApp(frontend).listen(PORT, process.env.HOST || '127.0.0.1', () =>
  console.log('ProofOfWork at http://localhost:' + PORT),
)
const timer = setInterval(() => closeExpiredTasks().catch(console.error), 60000)
async function shutdown() {
  clearInterval(timer)
  server.close()
  await vite?.close()
  await disconnect()
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
