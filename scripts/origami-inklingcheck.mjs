// origami-inklingcheck — self-verifying harness for public/demos/origami-inkling.html (#6172).
//
// Proves the self-folding origami demo:
//   1. LAW    — self-contained single file; not registered in games.js; credits card,
//               feedback.js, index card + DEMO_INDEX entry
//   2. BOOTS  — __origamiTest ready, rAF advancing, zero page errors (desktop 1280×720)
//   3. FOLDS  — hook-driven fold engine: fold() completes a crease and creases score on
//               the sheet; figures switch (crane → frog → boat → reset); auto-loop folds
//               on its own with no tap
//   4. LIFE   — phone 390×844 boots clean
//
// No bundled-asset downloads; headless Chrome via CDP. Deterministic levers:
// fold()/setFigure()/reset()/state/creases (window.__origamiTest).

import { spawn } from 'node:child_process'
import { guardChrome } from './chromecleanup.mjs'
import { readFileSync } from 'node:fs'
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

const args = process.argv.slice(2)
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d }
const asJson = args.includes('--json')
const file = resolve(ROOT, opt('--file', 'public/demos/origami-inkling.html'))
const PORT = opt('--port', '9441')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const results = []
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); if (!asJson) console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`) }

async function launch() {
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/origami-inklingcheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/origami-inklingcheck-profile`)
  let browser
  for (let i = 0; i < 40 && !browser; i++) {
    await new Promise(r => setTimeout(r, 500))
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`) } catch { /* retry */ }
  }
  return { chrome, cleanup, browser }
}

async function waitReady(page, timeout = 20000) {
  await page.waitForFunction(() => window.__origamiTest && window.__origamiTest.ready, null, { timeout })
}

async function main() {
  const src = readFileSync(file, 'utf8')
  const external = src.match(/(src|href)\s*=\s*["']https?:\/\//g) || []
  ok('self-contained single file (no external scripts/links)', external.length === 0, external.join(' '))
  ok('exposes __origamiTest DEV hook', /__origamiTest/.test(src))
  ok('no network assets', !/fetch\(|XMLHttpRequest|new Image\(|new Audio\(/.test(src))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('not registered in games.js (demos law)', !/origami/i.test(reg))
  ok('credits card declared + credits.js + feedback.js loaded',
    /DEMO_CREDITS\s*=/.test(src) && /src="credits\.js"/.test(src) && /src="feedback\.js"/.test(src))
  const idx = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
  ok('index card + DEMO_INDEX entry (round-4 inkling group)',
    /id="origami-inkling"/.test(idx) && /el: 'origami-inkling'/.test(idx) && /mchip m-inkling/.test(idx))

  const { chrome, cleanup, browser } = await launch()
  if (!browser) { chrome.kill(); console.error('cannot reach headless Chrome over CDP'); process.exit(1) }

  let ctx = null
  try {
    ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    const errs = []
    page.on('pageerror', e => errs.push('pageerror: ' + e.message))
    page.on('console', m => {
      if (m.type() !== 'error') return
      const text = m.text().split('\n')[0]
      const locUrl = (m.location && m.location().url) || ''
      if (/favicon/.test(text) || /favicon/.test(locUrl)) return
      if (/workers\.dev\/status/.test(text) || /retrogames\.jalfern\.workers\.dev\//.test(locUrl)) return
      errs.push('console: ' + text)
    })
    await page.goto('file://' + file, { waitUntil: 'load' })

    let ready = true
    try { await waitReady(page) } catch { ready = false }
    ok('boots: hook ready, zero page errors', ready && errs.length === 0, errs[0])
    if (!ready) { finish(chrome, cleanup, browser, ctx); return }

    await page.waitForTimeout(1200)
    const f1 = await page.evaluate(() => window.__origamiTest.frames)
    await page.waitForTimeout(1000)
    const f2 = await page.evaluate(() => window.__origamiTest.frames)
    ok('rAF advancing', f2 > f1, `${f1} -> ${f2}`)

    // fold engine: fold() completes the current fold and creases score onto the sheet
    const fold = await page.evaluate(async () => {
      const T = window.__origamiTest
      T.reset()
      T.fold()
      await new Promise(r => setTimeout(r, 800))
      return { creases: T.creases, state: T.state, fig: T.figure }
    })
    ok('fold() completes a fold — creases score on the sheet',
      fold.creases > 0 && ['FOLDING', 'HOLDING-STEP', 'HOLDING'].includes(fold.state),
      JSON.stringify(fold))

    // figures switch + reset
    const fig = await page.evaluate(async () => {
      const T = window.__origamiTest
      const frame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)))
      T.setFigure(1)
      await frame()
      const frog = { fig: T.figure, idx: T.figureIndex, creases: T.creases }
      T.setFigure(2)
      await frame()
      const boat = { fig: T.figure, idx: T.figureIndex, creases: T.creases }
      T.reset()
      await frame()
      const crane = { fig: T.figure, idx: T.figureIndex, creases: T.creases, state: T.state }
      return { frog, boat, crane }
    })
    ok('figures switch (CRANE -> FROG -> BOAT -> CRANE reset)',
      fig.frog.fig === 'FROG' && fig.frog.idx === 1 && fig.frog.creases === 0 &&
      fig.boat.fig === 'BOAT' && fig.boat.idx === 2 && fig.boat.creases === 0 &&
      fig.crane.fig === 'CRANE' && fig.crane.idx === 0 && fig.crane.creases === 0,
      JSON.stringify(fig))

    // auto-loop: no interaction, the sheet folds itself (no tap)
    const auto = await page.evaluate(async () => {
      const T = window.__origamiTest
      T.reset()
      const t0 = performance.now()
      while (performance.now() - t0 < 5000) {
        if (T.creases > 0) return { cut: true, creases: T.creases, state: T.state }
        await new Promise(r => setTimeout(r, 100))
      }
      return { cut: false, creases: T.creases, state: T.state }
    })
    ok('auto-loop: sheet folds itself with no tap', auto.cut && auto.creases > 0, JSON.stringify(auto))

    // phone viewport: boots clean, hook ready
    const phone = await ctx.newPage()
    const perrs = []
    phone.on('pageerror', e => perrs.push(e.message))
    await phone.setViewportSize({ width: 390, height: 844 })
    await phone.goto('file://' + file, { waitUntil: 'load' })
    try { await waitReady(phone, 20000) } catch { perrs.push('ready timeout') }
    await phone.waitForTimeout(800)
    const pcov = await phone.evaluate(() => {
      const c = document.getElementById('scene')
      return { w: c.clientWidth, h: c.clientHeight, iw: innerWidth, ih: innerHeight }
    })
    ok('phone 390x844: zero page errors, canvas fills viewport',
      perrs.length === 0 && pcov.w === pcov.iw && pcov.h === pcov.ih, JSON.stringify(pcov) + ' ' + perrs[0])
    await phone.close()

    ok('zero page errors across the run', errs.length === 0, errs[0])
  } finally {
    finish(chrome, cleanup, browser, ctx)
  }
}

function finish(chrome, cleanup, browser, ctx) {
  try { if (ctx) ctx.close(); if (browser) browser.close() } catch { /* already gone */ }
  cleanup(); chrome.kill()
}

main().then(() => {
  const failed = results.filter(r => !r.pass)
  if (asJson) console.log(JSON.stringify({ pass: failed.length === 0, results }, null, 2))
  else console.log(`\n${results.length - failed.length}/${results.length} gates pass`)
  process.exit(failed.length ? 1 : 0)
}).catch(e => { console.error(e); process.exit(1) })
