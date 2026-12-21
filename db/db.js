import 'dotenv/config'
import mongoose from 'mongoose'
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

let local
export async function getDBConnection({ testing = false } = {}) {
  let uri = testing ? '' : process.env.MONGO_URI
  if (!uri) {
    const dbPath = path.resolve('.local/data')
    if (!testing) await mkdir(dbPath, { recursive: true })
    local = await MongoMemoryReplSet.create({
      binary: { downloadDir: path.resolve('.local/bin'), version: '7.0.24' },
      replSet: { count: 1, storageEngine: 'wiredTiger' },
      instanceOpts: testing ? [] : [{ dbPath, port: 27173 }],
    })
    uri = local.getUri('proofofwork')
  }
  await mongoose.connect(uri)
  const hello = await mongoose.connection.db.admin().command({ hello: 1 })
  if (!hello.setName && hello.msg !== 'isdbgrid')
    throw Error('Use a MongoDB replica set or Atlas for transactions.')
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()))
  return mongoose.connection
}
export async function disconnect() {
  await mongoose.disconnect()
  if (local) await local.stop({ doCleanup: true, force: false })
}
export const transaction = (work) => mongoose.connection.transaction(work)
