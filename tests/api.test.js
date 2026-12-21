import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { signIn } from '../middleware/requireAuth.js'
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
function decide(id, decision = 'accept', reviewer = poster) {
  return reviewer.patch(url + '/submissions/' + id + '/application').send({ decision })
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

test('recruiters have private shortlists and only recipients can answer invitations', async () => {
  const api = createApp()
  const shortlist = url + '/recruitment/shortlist'
  const invitations = url + '/recruitment/invitations'
  const account = (username, role) => ({
    username,
    role,
    name: username,
    password: 'Proof123!',
    email: username + '@proof.test',
  })
  async function register(username, role) {
    const agent = request.agent(api)
    const fields = account(username, role)
    if (role === 'recruiter') fields.organization = 'Campus Labs'
    await agent
      .post(url + '/auth/register')
      .send(fields)
      .expect(201)
    return agent
  }
  await request(api)
    .post(url + '/auth/register')
    .send(account('missingorg', 'recruiter'))
    .expect(400)
  const sender = await register('sana', 'recruiter')
  const colleague = await register('ali', 'recruiter')
  const recipient = await register('fatima', 'student')
  const unrelated = await register('bilal', 'student')
  await request(api).get(invitations).expect(401)
  await recipient.get(shortlist).expect(403)
  await sender
    .post(url + '/tasks')
    .send(brief)
    .expect(403)
  await sender.put(shortlist + '/poster').expect(404)
  await sender.put(shortlist + '/fatima').expect(200)
  await sender.put(shortlist + '/fatima').expect(200)
  const saved = data(await sender.get(shortlist).expect(200))
  assert.equal(saved.length, 1)
  assert.equal(saved[0].username, 'fatima')
  assert.equal(saved[0].email, undefined)
  assert.deepEqual(data(await colleague.get(shortlist).expect(200)), [])
  assert.equal(data(await recipient.get(url + '/users/sana').expect(200)).shortlist, undefined)
  const offer = {
    username: 'fatima',
    type: 'internship',
    title: 'React intern',
    message: 'Can we arrange an interview?',
  }
  await recipient.post(invitations).send(offer).expect(403)
  await sender
    .post(invitations)
    .send({ ...offer, username: 'admin' })
    .expect(404)
  await sender
    .post(invitations)
    .send({ ...offer, status: 'accepted' })
    .expect(400)
  await sender
    .post(invitations)
    .send({ ...offer, replyEmail: 'invalid' })
    .expect(400)
  const sent = data(await sender.post(invitations).send(offer).expect(201))
  assert.equal(sent.organization, 'Campus Labs')
  await sender.post(invitations).send(offer).expect(409)
  await sender.delete(shortlist + '/fatima').expect(200)
  assert.deepEqual(data(await sender.get(shortlist).expect(200)), [])
  assert.deepEqual(data(await colleague.get(invitations).expect(200)), [])
  assert.deepEqual(data(await unrelated.get(invitations).expect(200)), [])
  const inbox = data(await recipient.get(invitations + '?status=pending').expect(200))
  assert.equal(inbox[0].recruiter.username, 'sana')
  assert.equal(inbox[0].recruiter.email, undefined)
  const path = invitations + '/' + sent._id
  await unrelated.patch(path).send({ status: 'accepted' }).expect(404)
  await sender.patch(path).send({ status: 'accepted' }).expect(403)
  await recipient.patch(path).send({ status: 'pending' }).expect(400)
  await recipient.patch(path).send({ status: 'accepted' }).expect(200)
  await recipient.patch(path).send({ status: 'declined' }).expect(409)
  const answer = data(await sender.get(invitations + '?status=accepted').expect(200))[0]
  assert.ok(answer.respondedAt)
  assert.equal(answer.student.email, undefined)
  const job = data(
    await sender
      .post(invitations)
      .send({ ...offer, type: 'job' })
      .expect(201),
  )
  await recipient
    .patch(invitations + '/' + job._id)
    .send({ status: 'declined' })
    .expect(200)
  assert.equal(data(await sender.get(invitations + '?status=declined').expect(200))[0].type, 'job')
  await sender.put(shortlist + '/fatima').expect(200)
  await recipient.delete(url + '/users/me').expect(200)
  assert.deepEqual(data(await sender.get(shortlist).expect(200)), [])
  await sender.post(invitations).send(offer).expect(404)
})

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
  const applications = await Promise.all(agents.map((a) => a.post(claim).expect(201)))
  assert.equal((await Task.findById(id)).claimsCount, 0)
  const results = await Promise.all(applications.map((r) => decide(data(r)._id)))
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
  const i = results.findIndex((r) => r.status === 200)
  const owner = agents[i]
  const sub = data(results[i])
  const path = url + '/submissions/' + sub._id
  assert.equal(sub.status, 'claimed')
  assert.equal((await Task.findById(id)).claimsCount, 1)
  await owner.patch(path + '/withdraw').expect(200)
  const again = data(await owner.post(claim).expect(201))
  assert.equal(again._id, sub._id)
  assert.equal(again.status, 'pending')
  await decide(again._id).expect(200)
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
  await decide(claim._id).expect(200)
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
  const company = await User.findOne({ username: 'poster' })
  const tasks = await Task.insertMany(
    Array.from({ length: 4 }, () => ({ ...brief, poster: company._id })),
  )
  const applications = await Promise.all(
    tasks.map((t) => student.post(url + '/tasks/' + t.id + '/claim').expect(201)),
  )
  const results = await Promise.all(applications.map((r) => decide(data(r)._id)))
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 200, 200, 409])
  const sub = data(results.find((r) => r.status === 200))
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
test('only the owning poster can accept or reject a pending application', async () => {
  // Keep this workflow independent of the login and rate limit tests.
  const api = createApp()
  async function login(username) {
    const user = await User.findOne({ username }).select('+sessionVersion')
    const agent = request.agent(api)
    signIn({ cookie: (key, value) => agent.set('Cookie', key + '=' + value) }, user)
    return agent
  }
  const applicant = await login('student4')
  const company = await login('poster')
  const stranger = await login('stackline')
  const task = data(
    await company
      .post(url + '/tasks')
      .send(brief)
      .expect(201),
  )
  const path = url + '/tasks/' + task._id
  const apply = () => applicant.post(path + '/claim')
  await apply()
    .send({ applicationMessage: 'x'.repeat(501) })
    .expect(400)
  const application = data(
    await apply().send({ applicationMessage: 'I write product copy.' }).expect(201),
  )
  const id = application._id
  const sub = url + '/submissions/' + id
  assert.equal(application.status, 'pending')
  assert.equal(application.claimedAt, undefined)
  await apply().expect(409)
  await applicant
    .patch(sub + '/submit')
    .send(work)
    .expect(409)
  await company
    .patch(sub + '/review')
    .send({ decision: 'approve', rating: 5 })
    .expect(409)
  await decide(id, 'accept', applicant).expect(403)
  await decide(id, 'accept', stranger).expect(403)
  await decide(id, 'approve', company).expect(400)
  await stranger.get(path + '/submissions').expect(403)
  const queue = data(await company.get(path + '/submissions?status=pending').expect(200))
  assert.equal(queue[0].applicationMessage, 'I write product copy.')
  assert.ok(Array.isArray(queue[0].student.skills))
  assert.equal(queue[0].student.email, undefined)
  assert.equal(queue[0].ratingSummary.count, 1)
  await applicant.patch(sub + '/withdraw').expect(200)
  assert.equal((await Task.findById(task._id)).claimsCount, 0)
  await apply().expect(201)
  assert.equal(data(await decide(id, 'reject', company).expect(200)).status, 'declined')
  await decide(id, 'accept', company).expect(409)
  await applicant
    .patch(sub + '/submit')
    .send(work)
    .expect(409)
  assert.equal((await Task.findById(task._id)).claimsCount, 0)
  assert.equal(await PortfolioEntry.countDocuments({ submission: id }), 0)

  for (const end of ['close', 'delete', 'expire']) {
    const next = data(
      await company
        .post(url + '/tasks')
        .send(brief)
        .expect(201),
    )
    const target = url + '/tasks/' + next._id
    const pending = data(await applicant.post(target + '/claim').expect(201))
    if (end === 'close') await company.patch(target + '/close').expect(200)
    if (end === 'delete') await company.delete(target).expect(200)
    if (end === 'expire') await Task.updateOne({ _id: next._id }, { deadline: new Date(0) })
    await decide(pending._id, 'accept', company).expect(409)
    const current = data(await applicant.get(url + '/submissions/' + pending._id).expect(200))
    assert.equal(current.status, 'closed')
  }
})

test('authentication controls, privacy, limits and token expiry', async (t) => {
  const guest = request(createApp())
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
