import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { createApp } from '../app.js'
import { getDBConnection, disconnect } from '../db/db.js'
import { seed } from '../seed/data.js'
import { Task } from '../models/Task.js'
import { Submission } from '../models/Submission.js'
import { User } from '../models/User.js'
import { PortfolioEntry } from '../models/PortfolioEntry.js'
const url = '/api/v1'
const feed = url + '/portfolios/public/feed'
const app = createApp()
const guest = request(app)
const data = (r) => r.body.data
const student = request.agent(app),
  other = request.agent(app),
  poster = request.agent(app),
  admin = request.agent(app)
const brief = {
  title: 'Draft product copy',
  description: 'Write copy for the spring product collection.',
  category: 'writing',
  estimatedHours: 4,
  deadline: new Date(Date.now() + 86400000).toISOString(),
  skillsRequired: ['English'],
}
const work = { submissionLink: 'https://example.org/work?a=1&b=2' }
before(async () => {
  await getDBConnection({ testing: true })
  await seed()
  for (const [agent, name] of [
    [student, 'student5'],
    [other, 'student6'],
    [poster, 'poster'],
    [admin, 'admin'],
  ]) {
    const user = data(
      await agent
        .post(url + '/auth/login')
        .send({ email: name + '@proof.test', password: 'Proof123!' })
        .expect(200),
    )
    assert.ok(!user.password)
  }
})
after(disconnect)
test('portfolio totals include visible work across all pages', async () => {
  const res = await guest.get(url + '/portfolios/student?page=2&limit=1').expect(200)
  const { entries, stats } = res.body.data
  assert.equal(entries.length, 1)
  assert.equal(res.body.meta.pages, 3)
  assert.equal(stats.total, 3)
  assert.equal(stats.totalHours, 19)
  assert.equal(stats.averageRating, 4.67)
  assert.ok(stats.topSkills.includes('Figma'))
})

test('talent feed searches public projects and paginates active students only', async () => {
  const first = await guest.get(feed + '?limit=2&sort=rating').expect(200)
  assert.equal(first.body.meta.total, 4)
  assert.equal(first.body.meta.pages, 2)
  const second = await guest.get(feed + '?limit=2&sort=rating&page=2').expect(200)
  const entries = [...data(first), ...data(second)]
  assert.deepEqual(
    entries.map((e) => e.rating),
    [5, 5, 5, 4],
  )
  assert.equal(new Set(entries.map((e) => e._id)).size, 4)
  for (const entry of entries) {
    assert.deepEqual(Object.keys(entry.student).sort(), [
      'headline',
      'institution',
      'name',
      'username',
    ])
    assert.ok(!('submission' in entry || 'submissionLink' in entry || 'note' in entry))
  }
  const filtered = await guest
    .get(feed + '?category=design&skill=figma&minRating=5&search=Zara')
    .expect(200)
  assert.deepEqual(
    data(filtered).map((e) => e.title),
    ['Design a mentor directory'],
  )
  assert.equal(data(await guest.get(feed + '?search=%40STUDENT').expect(200)).length, 3)
  assert.equal(data(await guest.get(feed + '?search=pandas').expect(200)).length, 1)
  assert.equal(data(await guest.get(feed + '?search=%5B').expect(200)).length, 0)
  await guest.get(feed + '?minRating=6').expect(400)
  await guest.get(feed + '?sort=invalid').expect(400)
  const account = await User.findOne({ username: 'student4' })
  await User.updateOne({ _id: account._id }, { isActive: false })
  try {
    const active = await guest.get(feed + '?limit=1').expect(200)
    assert.equal(active.body.meta.total, 3)
    assert.equal(data(active)[0].student.username, 'student')
  } finally {
    await User.updateOne({ _id: account._id }, { isActive: true })
  }
})

test('registration, validation, password, profile and verification', async () => {
  const account = {
    name: 'Test Poster',
    role: 'poster',
    username: 'tester',
    organization: 'New Org',
    email: 'tester@test.org',
    password: 'Strong123',
  }
  const user = request.agent(app)
  await guest
    .post(url + '/auth/register')
    .send({ ...account, role: 'admin' })
    .expect(400)
  await guest
    .post(url + '/auth/register')
    .send({ ...account, password: { $ne: null } })
    .expect(400)
  const res = await user
    .post(url + '/auth/register')
    .send(account)
    .expect(201)
  assert.match(res.headers['set-cookie'][0], /HttpOnly.*SameSite=Strict/i)
  await user
    .post(url + '/tasks')
    .send(brief)
    .expect(403)
  await admin
    .patch(url + '/admin/users/' + data(res)._id + '/verify')
    .send({})
    .expect(200)
  await user
    .post(url + '/tasks')
    .send({ ...brief, estimatedHours: 45 })
    .expect(400)
  const id = data(
    await user
      .post(url + '/tasks')
      .send(brief)
      .expect(201),
  )._id
  await poster
    .put(url + '/tasks/' + id)
    .send({ title: 'Another title' })
    .expect(403)
  await user
    .put(url + '/tasks/' + id)
    .send({ title: 'Another title' })
    .expect(200)
  await user.patch(url + '/tasks/' + id + '/close').expect(200)
  await student.post(url + '/tasks/' + id + '/claim').expect(409)
  await user.delete(url + '/tasks/' + id).expect(200)
  await user
    .put(url + '/users/me')
    .send({ bio: '<b>Hello</b>' })
    .expect(200)
  const profile = data(await guest.get(url + '/users/tester').expect(200))
  assert.equal(profile.bio, 'Hello')
  assert.equal(profile.email, undefined)
  await user
    .patch(url + '/auth/change-password')
    .send({ currentPassword: account.password, newPassword: 'NewPass123' })
    .expect(200)
  await user.get(url + '/auth/me').expect(200)
  await user.delete(url + '/users/me').expect(200)
  await user.get(url + '/auth/me').expect(401)
})
test('search, filtering, pagination and access', async () => {
  const res = await guest
    .get(url + '/tasks?category=design&skills=figma&sort=hours&limit=1')
    .expect(200)
  assert.equal(data(res).length, 1)
  assert.equal(res.body.meta.limit, 1)
  await guest.get(url + '/tasks?search=%5B').expect(200)
  await guest.get(url + '/tasks?page=0').expect(400)
  await guest.get(url + '/tasks/mine').expect(401)
  await student.get(url + '/admin/stats').expect(403)
  await admin.get(url + '/admin/stats').expect(200)
  await admin.get(url + '/admin/users?isVerified=false&role=student').expect(200)
  await guest.get(url + '/tasks/bad').expect(400)
})
test('last slot is exclusive, withdrawal, reclaim, revisions, approval and visibility', async () => {
  const id = data(
    await poster
      .post(url + '/tasks')
      .send(brief)
      .expect(201),
  )._id
  const claim = url + '/tasks/' + id + '/claim'
  const agents = [student, other]
  const results = await Promise.all(agents.map((a) => a.post(claim)))
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409])
  const i = results.findIndex((r) => r.status === 201),
    owner = agents[i]
  const sub = data(results[i]),
    path = url + '/submissions/' + sub._id
  await owner.patch(path + '/withdraw').expect(200)
  assert.equal(data(await owner.post(claim).expect(201))._id, sub._id)
  await poster
    .put(url + '/tasks/' + id)
    .send({ maxClaims: 4 })
    .expect(409)
  await agents[1 - i]
    .patch(path + '/submit')
    .send(work)
    .expect(403)
  await owner
    .patch(path + '/submit')
    .send({ submissionLink: 'javascript:alert(1)' })
    .expect(400)
  for (let j = 0; j < 3; j++) {
    await owner
      .patch(path + '/submit')
      .send(work)
      .expect(200)
    await poster
      .patch(path + '/review')
      .send({ decision: 'revise', feedback: 'Please add an example.' })
      .expect(j < 2 ? 200 : 409)
  }
  const approved = data(
    await poster
      .patch(path + '/review')
      .send({ decision: 'approve', rating: 5 })
      .expect(200),
  )
  const entry = url + '/portfolios/entries/' + approved.portfolioEntryId
  await poster
    .patch(path + '/review')
    .send({ decision: 'approve', rating: 5 })
    .expect(409)
  const username = data(await guest.get(entry).expect(200)).student.username
  assert.equal(data(await guest.get(feed).expect(200))[0]._id, approved.portfolioEntryId)
  const headline = 'Accessible web developer'
  await owner
    .put(url + '/users/me')
    .send({ headline: 'x'.repeat(101) })
    .expect(400)
  await poster
    .put(url + '/users/me')
    .send({ headline })
    .expect(403)
  await owner
    .put(url + '/users/me')
    .send({ headline })
    .expect(200)
  const match = data(await guest.get(feed + '?search=accessible').expect(200))
  assert.equal(match[0].student.headline, headline)
  assert.equal(match[0].student.username, username)
  assert.equal(data(await guest.get(url + '/portfolios/' + username)).profile.headline, headline)
  await owner
    .patch(entry + '/visibility')
    .send({ isPublic: false })
    .expect(200)
  await guest.get(entry).expect(404)
  assert.equal(data(await owner.get(feed + '?search=@' + username).expect(200)).length, 0)
  assert.equal(data(await guest.get(url + '/portfolios/' + username)).stats.total, 0)
  assert.equal(data(await owner.get(url + '/portfolios/' + username)).stats.totalHours, 4)
  await admin.delete(url + '/admin/tasks/' + id).expect(200)
  assert.equal(await PortfolioEntry.countDocuments({ submission: sub._id }), 1)
})
test('rejection reopens the last slot and expired work stays unavailable', async () => {
  const path =
    url +
    '/tasks/' +
    data(
      await poster
        .post(url + '/tasks')
        .send(brief)
        .expect(201),
    )._id
  const claim = data(await student.post(path + '/claim').expect(201))
  const sub = url + '/submissions/' + claim._id
  await student
    .patch(sub + '/submit')
    .send(work)
    .expect(200)
  await poster
    .patch(sub + '/review')
    .send({ decision: 'reject' })
    .expect(400)
  await poster
    .patch(sub + '/review')
    .send({ decision: 'reject', feedback: 'Incomplete brief' })
    .expect(200)
  assert.equal(data(await guest.get(path)).status, 'open')
  assert.equal(data(await guest.get(path)).claimsCount, 0)
  await student.post(path + '/claim').expect(409)
  await Task.updateOne({ _id: claim.task }, { $set: { deadline: new Date(Date.now() - 1000) } })
  await other.post(path + '/claim').expect(409)
  assert.equal(data(await guest.get(path)).status, 'closed')
})
test('student cap survives concurrent claims and moderation withdraws active claims', async () => {
  const tasks = await Task.find({ status: 'open' }).limit(4)
  const results = await Promise.all(
    tasks.map((t) => student.post(url + '/tasks/' + t.id + '/claim')),
  )
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 201, 201, 409])
  const sub = data(results.find((r) => r.status === 201))
  const body = { reason: 'spam', reportedTask: sub.task }
  const report = data(
    await student
      .post(url + '/reports')
      .send(body)
      .expect(201),
  )
  await student
    .post(url + '/reports')
    .send(body)
    .expect(409)
  await admin
    .patch(url + '/admin/reports/' + report._id)
    .send({ decision: 'resolve', action: 'removeTask' })
    .expect(200)
  assert.equal((await Submission.findById(sub._id)).status, 'withdrawn')
  const target = await User.findOne({ username: 'student6' })
  await admin
    .patch(url + '/admin/users/' + target.id + '/status')
    .send({ isActive: false })
    .expect(200)
  await other.get(url + '/auth/me').expect(401)
})
test('authentication controls, privacy, limits and token expiry', async (t) => {
  const r = await guest
    .post(url + '/auth/login')
    .send({ email: 'student@proof.test', password: 'Proof123!' })
    .expect(200)
  const bearer = r.headers['set-cookie'][0].split(';')[0].slice(6)
  await guest
    .get(url + '/auth/me')
    .set('Authorization', 'Bearer ' + bearer)
    .expect(200)
  await guest
    .get(url + '/auth/me')
    .set('Authorization', 'Bearer invalid')
    .expect(401)
  await guest
    .get(url + '/tasks')
    .set('Origin', 'https://example.invalid')
    .expect(403)
  await guest
    .post(url + '/auth/login')
    .send({ email: 'student@proof.test', password: 'invalid' })
    .expect('Retry-After', /^[1-9]\d*$/)
    .expect(429)
  await guest.get(url + '/missing').expect(404)
  await admin.post(url + '/auth/logout').expect(200)
  await admin.get(url + '/admin/stats').expect(401)
  const later = Date.now() + 61 * 60 * 1000
  t.mock.method(Date, 'now', () => later)
  const expired = await guest
    .get(url + '/auth/me')
    .set('Authorization', 'Bearer ' + bearer)
    .expect(401)
  assert.match(expired.body.error, /expired/)
})
