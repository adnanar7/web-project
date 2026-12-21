import { getDBConnection, disconnect, transaction } from '../db/db.js'
import mongoose from 'mongoose'
import { seed } from './data.js'
import '../models/Invitation.js'
try {
  await getDBConnection()
  const models = Object.values(mongoose.models)
  const populated = (await Promise.all(models.map((model) => model.exists({})))).some(Boolean)
  if (populated && !process.argv.includes('--reset'))
    throw Error('Database contains records. Use --reset only to replace demo data.')
  if (populated)
    await transaction(async (session) => {
      for (const model of models) await model.deleteMany({}, { session })
    })
  await seed()
  console.log('Demo records loaded')
} finally {
  await disconnect()
}
