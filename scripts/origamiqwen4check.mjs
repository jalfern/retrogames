// origamiqwen4check — self-verifying harness for public/demos/origami-qwen4.html (#6176).
//
// Proves the self-folding origami demo:
//   1. LAW    — self-contained single file; not registered in games.js; credits card
//   2. BOOTS  — __origamiqwen4Test ready, rAF advancing, zero page errors
//              (desktop 1280x720 and phone 390x844)
//   3. FOLDS  — the hook-driven fold engine: fold(i) applies the first i creases of
//               the current figure and the silhouette bbox matches the authored
//               figure data (crane kite / frog / boat hull); tap finishes a fold;
//               figures switch and the sheet resets flat
//   4. LIFE   — the auto-loop advances on its own (guide -> folding without taps)
//
// No bundled-asset downloads; headless Chrome via CDP. Deterministic levers:
// fold()/setFigure()/tap()/reset()/silhouette().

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
const file = resolve(ROOT, opt('--file', 'public/demos/origami-qwen4.html'))
const PORT = opt('--port', '9391')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const results = []
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); if (!asJson) console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`) }
const near = (a, b, tol = 0.06) => Math.abs(a - b) <= tol

async function launch() {
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/origamiqwen4check-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/origamiqwen4check-profile`)
  let browser
  for (let i = 0; i < 40 && !browser; i++) {
    await new Promise(r => setTimeout(r, 500))
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`) } catch { /* retry */ }
  }
  return { chrome, cleanup, browser }
}

// authored silhouette bboxes (paper units), pinned from the FIGURES data:
//   crane = envelope -> half fold -> kite -> wedge tail (body + tapering tail)
//   frog  = envelope -> bottom tip up -> two angled splayed leg folds
//   boat  = hat chain -> hull strip
const BBOX = {
  crane: { x0: -0.5, y0: -0.35, x1: 0.5, y1: 0.30 },
  frog: { x0: -0.70, y0: -0.19, x1: 0.70, y1: 0.68 },
  boat: { x0: -1.0, y0: 0.0, x1: 1.0, y1: 0.5 },
}

async function main() {
  const src = readFileSync(file, 'utf8')
  const external = src.match(/(src|href)\s*=\s*["']https?:\/\//g) || []
  ok('self-contained single file (no external scripts/links)', external.length === 0, external.join(' '))
  ok('exposes __origamiqwen4Test DEV hook', /__origamiqwen4Test/.test(src))
  ok('no network assets', !/fetch\(|XMLHttpRequest|new Image\(|new Audio\(/.test(src))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('not registered in games.js (demos law)', !/origami/i.test(reg))
  ok('credits card declared + credits.js loaded', /DEMO_CREDITS\s*=/.test(src) && /src="credits\.js"/.test(src))
  const idx = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
  ok('index card + DEMO_INDEX entry (round-4 qwen4 group)',
    /id="origami-qwen4"/.test(idx) && /el: 'origami-qwen4'/.test(idx) && /mchip m-qwen4/.test(idx))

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
      if (/workers\.dev\/status/.test(text) || /retrogames\.jalfern\.workers\.dev\//.test(locUrl)) return
      errs.push('console: ' + text)
    })
    await page.goto('file://' + file, { waitUntil: 'load' })

    let ready = true
    try { await page.waitForFunction(() => window.__origamiqwen4Test && window.__origamiqwen4Test.ready, null, { timeout: 20000 }) }
    catch { ready = false }
    ok('boots: hook ready, zero page errors', ready && errs.length === 0, errs[0])
    if (!ready) { finish(chrome, cleanup, browser, ctx); return }

    await page.waitForTimeout(1500)
    const f1 = await page.evaluate(() => window.__origamiqwen4Test.frames())
    await page.waitForTimeout(1000)
    const f2 = await page.evaluate(() => window.__origamiqwen4Test.frames())
    ok('rAF advancing', f2 > f1, `${f1} -> ${f2}`)

    // auto-loop: after start, the guide phase begins folding without any tap
    const loop = await page.evaluate(async () => {
      const T = window.__origamiqwen4Test
      T.reset()
      const t0 = performance.now()
      while (performance.now() - t0 < 6000) {
        if (T.phase() === 'folding' || T.foldIdx() > 0) return { folded: true, phase: T.phase() }
        await new Promise(r => setTimeout(r, 100))
      }
      return { folded: false, phase: T.phase() }
    })
    ok('auto-loop folds itself (no tap needed)', loop.folded, loop.phase)

    // fold engine: each figure's completed silhouette matches the authored data
    for (const [name, fig, n] of [['crane', 0, 8], ['frog', 1, 7], ['boat', 2, 4]]) {
      const r = await page.evaluate(([fig, n]) => {
        const T = window.__origamiqwen4Test
        T.setFigure(fig)
        T.fold(n)
        return { phase: T.phase(), ...T.silhouette() }
      }, [fig, n])
      const b = BBOX[name]
      ok(`${name}: fold(${n}) completes and silhouette matches authored data`,
        r.phase === 'done' && near(r.x0, b.x0) && near(r.y0, b.y0) && near(r.x1, b.x1) && near(r.y1, b.y1),
        `phase=${r.phase} bbox=[${r.x0.toFixed(2)},${r.y0.toFixed(2)}..${r.x1.toFixed(2)},${r.y1.toFixed(2)}]`)
    }

    // tap finishes the in-flight fold instantly
    const tap = await page.evaluate(async () => {
      const T = window.__origamiqwen4Test
      T.setFigure(0)
      T.tap()                       // starts the loop
      await new Promise(r => setTimeout(r, 300))
      const before = T.foldT()
      T.tap()                       // finish instantly
      await new Promise(r => setTimeout(r, 120))
      return { before, after: T.foldT(), idx: T.foldIdx() }
    })
    ok('tap finishes the current fold', tap.after >= 3.0 && tap.idx >= 1, JSON.stringify(tap))

    // ff soak: the animated completion path (crease scoring -> settle -> done ->
    // reversing -> next figure) must run for a while without throwing
    const soak = await page.evaluate(async () => {
      const T = window.__origamiqwen4Test
      T.ff(true)
      const f0 = T.frames()
      await new Promise(r => setTimeout(r, 2500))
      const st = { phase: T.phase(), idx: T.foldIdx(), fig: T.figure(), frames: T.frames() - f0 }
      T.ff(false)
      return st
    })
    ok('ff soak: loop advances on its own (completion path alive)', soak.frames > 30, JSON.stringify(soak))

    // phone viewport: boots clean, canvas covers the frame
    const phone = await ctx.newPage()
    const perrs = []
    phone.on('pageerror', e => perrs.push(e.message))
    await phone.setViewportSize({ width: 390, height: 844 })
    await phone.goto('file://' + file, { waitUntil: 'load' })
    await phone.waitForFunction(() => window.__origamiqwen4Test && window.__origamiqwen4Test.ready, null, { timeout: 20000 })
    await phone.waitForTimeout(1200)
    const cov = await phone.evaluate(() => {
      const c = document.getElementById('c')
      return { w: c.clientWidth, h: c.clientHeight, iw: innerWidth, ih: innerHeight }
    })
    ok('phone 390x844: zero page errors, canvas fills viewport',
      perrs.length === 0 && cov.w === cov.iw && cov.h === cov.ih, JSON.stringify(cov) + ' ' + perrs[0])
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