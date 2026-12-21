import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome' })
try {
  const page = await browser.newPage()
  await page.goto(new URL('../docs/report.html', import.meta.url).href)
  await page.emulateMedia({ media: 'print' })
  const checks = await page.evaluate(() => {
    if ([...document.images].some((i) => !i.naturalWidth)) throw Error('Missing screenshot')
    return [...document.querySelectorAll('section')].map((s) =>
      Math.floor(
        s.lastElementChild.getBoundingClientRect().top -
          s.lastElementChild.previousElementSibling.getBoundingClientRect().bottom,
      ),
    )
  })
  console.log('Clearance above footers', checks)
  if (Math.min(...checks) < 0) throw Error('Adjust overflowing report page')
  await page.pdf({ path: 'docs/ProofOfWork.pdf', preferCSSPageSize: true, printBackground: true })
} finally {
  await browser.close()
}
