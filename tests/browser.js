import { chromium } from 'playwright-core'
import express from 'express'
import path from 'node:path'
import { mkdir } from 'node:fs/promises'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { getDBConnection, disconnect } from '../db/db.js'
import { createApp } from '../app.js'
import { seed } from '../seed/data.js'

let browser, server
const errors = []
async function screen(name, width = 1280, height = 850) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.setDefaultTimeout(10000)
  page.on('pageerror', (err) => errors.push(String(err)))
  page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().endsWith('/auth/me')) errors.push(r.status() + ' ' + r.url())
  })
  const visit = (route) => page.goto(process.env.CLIENT_ORIGINS + route)
  const click = (txt) => page.getByText(txt, { exact: true }).last().click()
  const field = (name) => page.locator('[name="' + name + '"]')
  const wait = (txt) => page.getByText(txt, { exact: true }).first().waitFor()
  async function capture(filename) {
    await page.evaluate(() => document.fonts.ready)
    await page.locator('.toast').waitFor({ state: 'hidden' })
    await page.evaluate(() => {
      document.activeElement.blur()
      window.scrollTo(0, 0)
    })
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
      false,
      'Horizontal overflow on ' + filename,
    )
    await page.screenshot({
      path: 'docs/screens/' + filename + '.png',
      fullPage: filename === 'publish',
    })
  }
  async function login() {
    await visit('/login')
    await field('email').fill(name + '@proof.test')
    await field('password').fill('Proof123!')
    await page.locator('form button').click()
    await page.getByLabel('Account menu').waitFor()
  }
  return { page, visit, click, field, wait, capture, login }
}

try {
  await mkdir('docs/screens', { recursive: true })
  await getDBConnection({ testing: true })
  await seed()
  process.env.PORT = '5187'
  process.env.CLIENT_ORIGINS = 'http://127.0.0.1:5187'
  const frontend = express
    .Router()
    .use(express.static('dist'))
    .get('*', (req, res) => res.sendFile(path.resolve('dist/index.html')))
  server = createApp(frontend).listen(5187, '127.0.0.1')
  await once(server, 'listening')
  browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' })
  const guest = await screen(null, 1344, 868)
  await guest.visit('/')
  await guest.wait('Orbit Studio')
  await guest.capture('board')
  for (const [width, columns] of [
    [2280, 4],
    [1920, 4],
    [1440, 3],
    [768, 2],
    [360, 1],
  ]) {
    await guest.page.setViewportSize({ width, height: 1040 })
    const layout = await guest.page.evaluate(() => {
      const board = document.querySelector('.board')
      const cards = board.querySelector('.cards')
      return {
        columns: getComputedStyle(cards).gridTemplateColumns.split(' ').length,
        width: board.clientWidth,
        overflow: document.documentElement.scrollWidth > innerWidth,
      }
    })
    assert.equal(layout.columns, columns)
    assert.equal(layout.overflow, false)
    assert.ok(layout.width >= width * 0.83)
    if (width === 2280) await guest.capture('board-wide')
  }
  await guest.page.setViewportSize({ width: 1920, height: 1080 })
  assert.equal(await guest.page.locator('.board .card').count(), 12)
  await guest.page.getByLabel('Next page').click()
  await guest.wait('Page 2 of 2')
  await guest.page.getByLabel('Previous page').click()
  await guest.wait('Page 1 of 2')
  await guest.page.setViewportSize({ width: 1344, height: 868 })
  await guest.field('search').fill('Figma')
  await guest.click('Search')
  await guest.wait('Design a mobile onboarding flow')
  await guest.page.getByLabel('Save task', { exact: true }).first().click()
  await guest.click('Saved')
  await guest.wait('Design a mobile onboarding flow')
  await guest.visit('/portfolio/student')
  await guest.wait('Design a mentor directory ↗')
  await guest.capture('portfolio')
  await guest.click('Discover Talent')
  await guest.wait('Design a mentor directory')
  await guest.capture('discover')
  await guest.field('search').fill('@student')
  await guest.click('Search')
  await guest.wait('3')
  await guest.field('category').selectOption('design')
  await guest.field('minRating').selectOption('5')
  await guest.click('Apply filters')
  await guest.wait('1')
  await guest.click('View project')
  await guest.wait('Verified work')
  await guest.wait('Project brief')
  await guest.page.goBack()
  await guest.click('@student')
  await guest.wait('Verified portfolio')
  await guest.wait('Frontend developer · React & UI design')
  const mobile = await screen(null, 390, 844)
  await mobile.visit('/')
  await mobile.wait('Design a mobile onboarding flow')
  await mobile.capture('mobile')
  await mobile.page.getByLabel('Toggle navigation').click()
  await mobile.click('Discover Talent')
  await mobile.wait('Design a mentor directory')
  await mobile.capture('discover-mobile')
  const searchButton = mobile.page.locator('.talent-banner button')
  assert.ok(await searchButton.evaluate((el) => el.scrollHeight <= el.clientHeight))
  await mobile.click('Filters')
  await mobile.field('skill').fill('React')
  await mobile.click('Apply filters')
  await mobile.wait('1')
  await mobile.click('View portfolio')
  await mobile.wait('Verified portfolio')
  const poster = await screen('poster')
  await poster.login()
  await poster.wait('My posted tasks')
  await poster.click('Post a task')
  const title = 'Create an accessible event page'
  const titleField = poster.field('title')
  assert.equal(await titleField.getAttribute('autocomplete'), 'off')
  await titleField.pressSequentially(title.slice(0, 3), { delay: 100 })
  assert.equal(await titleField.inputValue(), title.slice(0, 3))
  await titleField.pressSequentially(title.slice(3))
  assert.equal(await titleField.inputValue(), title)
  await poster
    .field('description')
    .fill(
      'Build a single-page event site for the design society. Include the agenda, a registration form and a keyboard-accessible menu. Share a link to your repository.',
    )
  await poster.field('skillsRequired').fill('React, CSS, Accessibility')
  await poster.field('estimatedHours').fill('6')
  await poster
    .field('deadline')
    .fill(new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 16))
  await poster.capture('publish')
  await poster.click('Publish task')
  await poster.wait(title)
  const taskURL = poster.page.url()
  const student = await screen('student5')
  await student.login()
  await student.click(title)
  await student.click('Claim task')
  await student.wait('Deliver your work')
  await student.field('submissionLink').fill('https://example.org/event')
  await student.field('note').fill('The demo and setup instructions are linked in the README.')
  await student.capture('submit')
  await student.click('Submit work')
  await student.wait('Your work is awaiting review.')
  await poster.page.goto(taskURL)
  await poster.click('Maha Tariq')
  await poster.field('rating').selectOption('5')
  await poster
    .field('feedback')
    .fill('The menu works well with a keyboard and the agenda is easy to scan on a phone.')
  await poster.capture('review')
  await poster.click('Save review')
  await poster.wait('Approved')
  await student.visit('/settings')
  const longHeadline = 'W'.repeat(100)
  await student.field('headline').fill(longHeadline)
  await student.click('Save changes')
  await student.wait('Profile updated')
  await mobile.visit('/discover?search=%40student5')
  await mobile.wait(longHeadline)
  assert.ok(await mobile.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await student.field('headline').fill('Frontend developer | React & accessibility')
  await Promise.all([
    student.page.waitForResponse((r) => r.url().endsWith('/users/me') && r.status() === 200),
    student.click('Save changes'),
  ])
  await guest.visit('/discover?search=%40student5')
  await guest.wait('Frontend developer | React & accessibility')
  await guest.click('View portfolio')
  await guest.wait(title + ' ↗')
  await student.click('Portfolio')
  await student.click('Hide entry')
  await student.wait('Make public')
  await guest.page.reload()
  await guest.wait('No verified entries to show.')
  await guest.visit('/discover?search=%40student5')
  await guest.wait('No public projects found.')
  const admin = await screen('admin')
  await admin.login()
  await admin.wait('Admin dashboard')
  await admin.capture('admin')
  await admin.click('Reports')
  await admin.wait('Misleading task')
  await admin.field('decision').selectOption('dismiss')
  await admin.field('note').fill('Reviewed the brief and confirmed the scope.')
  await admin.click('Save decision')
  await admin.wait('No reports here.')

  const applicant = await screen('newposter')
  await applicant.visit('/register?role=poster')
  await applicant.field('organization').fill('University Club')
  await applicant.field('name').fill('Demo Poster')
  await applicant.field('username').fill('newposter')
  await applicant.field('email').fill('newposter@proof.test')
  await applicant.field('password').fill('NewUser123')
  await applicant.page.locator('form button').click()
  await applicant.wait('Check verification')
  await admin.visit('/admin/users?role=poster&isVerified=false&isActive=true')
  await admin.click('Verify poster')
  await admin.wait('No matching accounts.')
  await applicant.click('Check verification')
  await applicant.wait('Post a task')
  await applicant.visit('/settings')
  await applicant.field('name').fill('Updated Poster')
  await applicant.click('Save changes')
  await applicant.wait('Profile updated')
  await applicant.visit('/users/newposter')
  await applicant.wait('@newposter · Poster · Verified')
  await applicant.page.getByLabel('Account menu').click()
  await applicant.click('Log out')
  await applicant.wait('Get started')

  assert.deepEqual(errors, [])
  console.log('Browser workflow and screenshot checks passed.')
} finally {
  await browser?.close()
  server?.close()
  await disconnect()
}
