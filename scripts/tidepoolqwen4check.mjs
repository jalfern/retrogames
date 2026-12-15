// tidepoolqwen4check — self-verifying harness for public/demos/tidepool-qwen4.html (#4855).
//
// Proves the tide-pool plate demo:
//   1. BOOTS   — ready hook, rAF advancing, zero page errors (desktop + phone).
//   2. POOL    — pixel probes: centre reads shallow-water teal, corner reads dark rock rim.
//   3. CREATURES — 4 anemones, 5 fish, 3 shore crabs, 1 hermit, 1 starfish alive.
//   4. TOUCH   — tapping an anemone closes it; it reopens afterwards.
//   5. STARTLE — a tap sends fish darting or hiding within 1.5 s.
//   6. SHADOW  — holding over a fish makes it hide (hiddenCount > 0).
//   7. WAVE    — a forced wave scatters the pool (>= 3 creatures fleeing/hiding).
//   8. LAW     — self-contained single file (sibling scripts credits.js/feedback.js only),
//                no network src/href, not registered in games.js, index card + credits present.
//   9. PHONE   — 390x844 boots clean and the canvas fills the viewport.

import { spawn } from 'node:child_process'
import { guardChrome } from './chromecleanup.mjs'
import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright-core')) } catch {
  console.error('playwright-core is not installed. Run `npm install` first.')
  process.exit(1)
}

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const FILE = 'public/demos/tidepool-qwen4.html'
const URL = 'file://' + resolve(ROOT, FILE)
const results = []
const ok = (name, pass, detail) => {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
}

const html = readFileSync(resolve(ROOT, FILE), 'utf8')
const idx = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')

// --- LAW (static)
{
  const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1])
  const bad = srcs.filter(s => !/^(credits|feedback|ocean\.stars)\.js$/.test(s))
  ok('law: self-contained', bad.length === 0, bad.join(',') || srcs.join(','))
  const net = [...html.matchAll(/(?:src|href)="(https?:)?\/\//g)]
  ok('law: no network assets', net.length === 0)
  const games = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('law: not in games.js', !/tidepool-qwen4/i.test(games))
  ok('law: index card', idx.includes('id="tidepool-qwen4"') && idx.includes("tidepool-qwen4.html"))
  ok('law: DEMO_INDEX entry', /el:\s*'tidepool-qwen4'/.test(idx))
  ok('law: credits card', /window\.DEMO_CREDITS\s*=/.test(html) && /src="credits\.js"/.test(html))
}

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--mute-audio'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(URL)
  await page.waitForFunction('window.__tidepoolqwen4Test && window.__tidepoolqwen4Test.ready', null, { timeout: 8000 })
  const f0 = await page.evaluate(() => window.__tidepoolqwen4Test.frames())
  await page.waitForTimeout(600)
  const f1 = await page.evaluate(() => window.__tidepoolqwen4Test.frames())
  ok('boots: rAF advancing', f1 > f0, `${f0} -> ${f1}`)
  ok('boots: zero page errors', errors.length === 0, errors.join(' | '))

  // --- POOL pixels (read the demo canvas directly)
  const px = await page.evaluate(() => {
    const cv = document.getElementById('c')
    const g = cv.getContext('2d')
    const d = Math.min(2, window.devicePixelRatio || 1)
    const at = (x, y) => { const p = g.getImageData(Math.round(x * d), Math.round(y * d), 1, 1).data; return [p[0], p[1], p[2]] }
    return { centre: at(cv.width / d / 2, cv.height / d / 2), corner: at(6, 6), mid: at(cv.width / d / 2, cv.height / d * 0.35) }
  })
  const teal = px.centre[1] >= px.centre[0] && px.centre[1] > px.centre[2]
  ok('pool: centre is shallow water', teal, `rgb(${px.centre})`)
  const dark = px.corner[0] < 120 && px.corner[1] < 110 && px.corner[2] < 95
  ok('pool: corner is dark rock rim', dark, `rgb(${px.corner})`)

  // --- CREATURES census
  const census = await page.evaluate(() => {
    const c = window.__tidepoolqwen4Test.creatures()
    const n = t => c.filter(x => x.type === t).length
    return { anemone: n('anemone'), fish: n('fish'), shore: n('shore'), hermit: n('hermit'), star: n('star') }
  })
  ok('creatures: census', census.anemone === 4 && census.fish === 5 && census.shore === 3 && census.hermit === 1 && census.star === 1, JSON.stringify(census))

  // --- TOUCH: anemone closes then reopens
  const touch = await page.evaluate(async () => {
    const T = window.__tidepoolqwen4Test
    const an = T.creatures().find(c => c.type === 'anemone')
    const W = T.view().W, H = T.view().H
    T.tapAt(an.x, an.y)
    await new Promise(r => setTimeout(r, 700))
    const closed = T.creatures().find(c => c.type === 'anemone' && Math.abs(c.x - an.x) < 0.01 && Math.abs(c.y - an.y) < 0.01)
    const closedOpen = closed ? closed.open : 1
    await new Promise(r => setTimeout(r, 4000))
    const later = T.creatures().find(c => c.type === 'anemone' && Math.abs(c.x - an.x) < 0.01 && Math.abs(c.y - an.y) < 0.01)
    return { closedOpen, laterOpen: later ? later.open : 0 }
  })
  ok('touch: anemone closes on tap', touch.closedOpen < 0.5, `open=${touch.closedOpen}`)
  ok('touch: anemone reopens', touch.laterOpen > touch.closedOpen, `${touch.closedOpen} -> ${touch.laterOpen}`)

  // --- STARTLE: tap centre scatters fish
  const startle = await page.evaluate(async () => {
    const T = window.__tidepoolqwen4Test
    T.tapAt(0.5, 0.5)
    await new Promise(r => setTimeout(r, 1500))
    const fish = T.creatures().filter(c => c.type === 'fish')
    return fish.filter(c => c.state !== 'hover').length
  })
  ok('startle: tap moves fish', startle > 0, `${startle} fish not hovering`)

  // --- SHADOW: hold over a fish hides it
  const hide = await page.evaluate(async () => {
    const T = window.__tidepoolqwen4Test
    const fish = T.creatures().find(c => c.type === 'fish')
    T.setHold(true, fish.x, fish.y)
    await new Promise(r => setTimeout(r, 2500))
    const n = T.hiddenCount()
    T.setHold(false, fish.x, fish.y)
    return n
  })
  ok('shadow: hold hides creatures', hide > 0, `hidden=${hide}`)

  // --- WAVE: forced wave scatters
  const wave = await page.evaluate(async () => {
    const T = window.__tidepoolqwen4Test
    T.wave()
    await new Promise(r => setTimeout(r, 1500))
    return T.creatures().filter(c => ['dart', 'flee', 'hidden'].includes(c.state)).length
  })
  ok('wave: scatters the pool', wave >= 3, `${wave} scattering`)
  await page.close()

  // --- PHONE leg
  const ph = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const perr = []
  ph.on('pageerror', e => perr.push(String(e)))
  await ph.goto(URL)
  await ph.waitForFunction('window.__tidepoolqwen4Test && window.__tidepoolqwen4Test.ready', null, { timeout: 8000 })
  await ph.waitForTimeout(500)
  const fills = await ph.evaluate(() => {
    const cv = document.getElementById('c')
    return cv.getBoundingClientRect().width >= 388 && cv.getBoundingClientRect().height >= 842
  })
  ok('phone: canvas fills viewport', fills)
  ok('phone: zero page errors', perr.length === 0, perr.join(' | '))
  await ph.close()
} finally {
  await browser.close()
  guardChrome()
}

const fails = results.filter(r => !r.pass)
console.log(fails.length ? `\n${fails.length} GATE(S) RED` : `\nall ${results.length} gates green`)
process.exit(fails.length ? 1 : 0)
