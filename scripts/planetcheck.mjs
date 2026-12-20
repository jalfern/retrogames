// Run against the arcade dev server. DEV_PORT defaults to 5183.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { launch, requireDevServer, opt } from './lib/harness.mjs'

const source = readFileSync('public/demos/planet.html', 'utf8')
assert.doesNotMatch(source, /(?:src|href)="https?:|\bfetch\(/)
assert.match(source, /window\.DEMO_CREDITS/)
assert.match(source, /<script src="credits.js"><\/script>/)
assert.match(source, /<script src="feedback.js"><\/script>/)
const port = opt(process.argv.slice(2), '--port', process.env.DEV_PORT || '5183')
const base = 'http://localhost:' + port + '/retrogames/demos/'
await requireDevServer(base)
const browser = await launch()
try {
  const errors = []
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' })
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(base + 'index.html')
  assert.equal(await page.locator('#planet').evaluate(a => a.href), base + 'planet.html')
  await page.goto(base + 'planet.html?seed=7319&kind=0')
  await page.waitForFunction(() => window.__planetTest?.ready, null, { timeout: 60000 })
  assert.match(await page.locator('#credits-tag').innerText(), /GPT/i)
  const samples = []
  for (const name of ['Oceanic', 'Desert', 'Ice', 'Volcanic', 'Gas giant', 'Oceanic']) {
    await page.locator('nav').getByRole('button', { name, exact: true }).click()
    const pixel = await page.evaluate(() => window.__planetTest.sample())
    assert.equal(pixel.error, 0)
    assert.equal(pixel.opaque, 255)
    samples.push(pixel.value)
  }
  assert.equal(new Set(samples).size, 5)
  assert.equal(samples[0], samples.at(-1))
  await page.locator('#travel').click()
  await page.waitForFunction(() => window.__planetTest.flight === 1)
  const ground = await page.evaluate(() => window.__planetTest.sample())
  assert.notEqual(ground.value, samples[0])
  assert.equal(ground.error, 0)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => window.__planetTest.flight === 0)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#edit').click()
  await page.locator('#number').fill('2171477416')
  await page.locator('#jump button[type=submit]').click()
  await page.waitForFunction(() => window.__planetTest.seed === 2171477416)
  await page.reload()
  await page.waitForFunction(() => window.__planetTest?.ready, null, { timeout: 60000 })
  assert.equal(await page.locator('h1').textContent(), 'Voris')
  assert.equal(await page.evaluate(() => document.querySelector('nav').getBoundingClientRect().bottom <= document.querySelector('#credits-tag').getBoundingClientRect().top), true)
  assert.deepEqual(errors, [])
  console.log('Planet Explorer passed gallery, pixels, flight, seed reload and portrait checks.')
} finally {
  await browser.close()
}
