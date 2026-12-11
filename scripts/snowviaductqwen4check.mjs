// snowviaductqwen4check — self-verifying harness for public/demos/snowviaduct-qwen4.html
// (SNOW VIADUCT: a steam train crossing a stone viaduct in falling snow, camera
// riding the consist; model-trial build, #6175).
//
// Proves eight things:
//   1. DEMO LAW — single self-contained HTML, zero external libs/assets,
//                 100vh + 100dvh sizing, credits.js + feedback.js loaded,
//                 honest Qwen4 + opencode credit, linked in
//                 public/demos/index.html, inventoried in public/demos/README.md,
//                 and absent from src/config/games.js.
//   2. BOOTS    — canvas 2D + __snowviaductTest ready, rAF advancing, zero page
//                 or console errors.
//   3. SCROLL   — the camera rides the train: worldScroll grows unattended.
//   4. MOTION   — the frame is alive: a pixel diff over a 2 s window moves
//                 (snow, scroll, smoke) — a frozen canvas scores 0.
//   5. WHISTLE  — whistle() shakes a seven-puff burst off the stack (puffTotal).
//   6. DRAG     — a real pointer drag shifts panX (look-around + inertia).
//   7. PHONE    — 390x844 touch portrait boots clean; a real touchscreen tap
//                 whistles (the touch path, not the mouse path).
//   8. QUIET    — zero page/console errors across both viewports.
//
// Usage: DEV_PORT=5176 npm run snowviaductqwen4check

import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, requireDevServer, relayNoise, opt } from './lib/harness.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const port = opt(args, '--port', process.env.DEV_PORT || '5173')
const shotsDir = resolve(ROOT, opt(args, '--shots', 'scripts/.shots/snowviaductqwen4'))
mkdirSync(shotsDir, { recursive: true })

const BASE = `http://localhost:${port}/retrogames/demos/`
const URL_DEMO = BASE + 'snowviaduct-qwen4.html'

let pass = 0, fail = 0
function ok(name, cond, detail = '') {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + name + (detail ? '  — ' + detail : ''))
  if (cond) pass++; else fail++
}

/* ---------------- DEMO LAW (file level) ---------------- */
const demoPath = resolve(ROOT, 'public/demos/snowviaduct-qwen4.html')
ok('law: public/demos/snowviaduct-qwen4.html exists', existsSync(demoPath))
const html = readFileSync(demoPath, 'utf8')
const extScripts = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map(m => m[1])
ok('law: only credits.js + feedback.js loaded relatively',
  extScripts.length === 2 && extScripts.every(s => s === 'credits.js' || s === 'feedback.js'),
  extScripts.join(','))
ok('law: no external http(s) assets', !/\b(src|href)="https?:\/\//.test(html))
ok('law: 100vh + 100dvh canvas sizing', /100vh/.test(html) && /100dvh/.test(html))
ok('law: honest Qwen4 + opencode credit',
  /model:\s*'Qwen4 35B-A3B oQ4e \(MTP\)'/.test(html) &&
  /where:\s*'via opencode'/.test(html) && !/Gemini|GPT|Claude/.test(html))
const gamesJs = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
ok('law: not registered in src/config/games.js', !/snowviaduct-qwen4/i.test(gamesJs))
const idxHtml = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
ok('law: index.html carries card id, href wiring, and DEMO_INDEX entry',
  /<a class="card" id="snowviaduct-qwen4"/.test(idxHtml) &&
  /getElementById\('snowviaduct-qwen4'\)\.href\s*=\s*base\s*\+\s*'snowviaduct-qwen4\.html'/.test(idxHtml) &&
  /el:\s*'snowviaduct-qwen4'/.test(idxHtml))
const readmeMd = readFileSync(resolve(ROOT, 'public/demos/README.md'), 'utf8')
ok('law: public/demos/README.md inventories snowviaduct-qwen4.html',
  /snowviaduct-qwen4\.html/.test(readmeMd) &&
  /## snowviaduct-qwen4\.html engine notes/.test(readmeMd))

/* ---------------- Browser Harness ---------------- */
await requireDevServer(BASE)
const browser = await launch()
const pageErrors = []
function wire(page) {
  page.on('pageerror', e => pageErrors.push('pageerror: ' + e.message))
  page.on('console', m => {
    if (m.type() !== 'error' || relayNoise(m.text())) return
    if (/Failed to load resource: the server responded with a status of 404/.test(m.text())) return
    pageErrors.push('console: ' + m.text())
  })
  page.on('requestfailed', r => {
    if (!relayNoise(null, { url: r.url() }) && !/favicon/i.test(r.url())) {
      pageErrors.push('requestfailed: ' + r.url())
    }
  })
}
// In-page sampled canvas snapshot + diff (raw pixel bytes never leave the page;
// every 16th pixel, channel-sum > 24 counts as moved).
const DIFF_LIB = `
  window.__grab = function () {
    var c = document.getElementById('c');
    var g = c.getContext('2d');
    var d = g.getImageData(0, 0, c.width, c.height).data;
    var s = [];
    for (var i = 0; i < d.length; i += 64) s.push(d[i], d[i + 1], d[i + 2]);
    return s;
  };
  window.__store = function (tag) { window['__snap_' + tag] = window.__grab(); };
  window.__diff = function (a, b) {
    var A = window['__snap_' + a], B = window['__snap_' + b];
    if (!A || !B || A.length !== B.length) return -1;
    var moved = 0, n = A.length / 3;
    for (var i = 0; i < A.length; i += 3) {
      if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 24) moved++;
    }
    return +(moved / n).toFixed(5);
  };
`
try {
  console.log('snowviaductqwen4check: desktop boot & render')
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(30000)
  wire(page)
  await page.goto(URL_DEMO, { waitUntil: 'load' })
  await page.evaluate(DIFF_LIB)
  await page.waitForFunction(() => window.__snowviaductTest && window.__snowviaductTest.ready(), null, { timeout: 15000 })

  const f0 = await page.evaluate(() => window.__snowviaductTest.state().frames)
  await page.waitForTimeout(1000)
  const f1 = await page.evaluate(() => window.__snowviaductTest.state().frames)
  ok('boots: __snowviaductTest ready and rAF advancing', f1 > f0 + 30, `frames ${f0} -> ${f1}`)

  console.log('snowviaductqwen4check: scroll & motion')
  const s0 = await page.evaluate(() => window.__snowviaductTest.state().worldScroll)
  await page.waitForTimeout(1200)
  const s1 = await page.evaluate(() => window.__snowviaductTest.state().worldScroll)
  ok('scroll: the camera rides the train — worldScroll grows unattended', s1 > s0 + 10,
    `worldScroll ${s0} -> ${s1}`)
  await page.evaluate(() => window.__store('m0'))
  await page.waitForTimeout(2000)
  await page.evaluate(() => window.__store('m1'))
  const moved = await page.evaluate(() => window.__diff('m0', 'm1'))
  ok('motion: the frame is alive — 2 s pixel diff moves', moved > 0.002, `moved=${moved}`)
  await page.screenshot({ path: resolve(shotsDir, 'snowviaductqwen4-hero.png') })

  console.log('snowviaductqwen4check: whistle & drag')
  const wh = await page.evaluate(() => {
    const before = window.__snowviaductTest.state().puffTotal
    window.__snowviaductTest.whistle()
    return { before, after: window.__snowviaductTest.state().puffTotal }
  })
  ok('whistle: whistle() shakes a seven-puff burst off the stack', wh.after >= wh.before + 6,
    `puffTotal ${wh.before} -> ${wh.after}`)
  const panBefore = await page.evaluate(() => window.__snowviaductTest.state().panX)
  await page.mouse.move(640, 300)
  await page.mouse.down()
  await page.mouse.move(760, 300, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(400)
  const panAfter = await page.evaluate(() => window.__snowviaductTest.state().panX)
  ok('drag: a real pointer drag shifts panX', Math.abs(panAfter - panBefore) > 5,
    `panX ${panBefore} -> ${panAfter}`)
  await page.close()

  console.log('snowviaductqwen4check: phone portrait (touch)')
  const ph = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
  ph.setDefaultTimeout(30000)
  wire(ph)
  await ph.goto(URL_DEMO, { waitUntil: 'load' })
  await ph.waitForFunction(() => window.__snowviaductTest && window.__snowviaductTest.ready(), null, { timeout: 15000 })
  const p0 = await ph.evaluate(() => window.__snowviaductTest.state().puffTotal)
  await ph.touchscreen.tap(195, 500)
  await ph.waitForTimeout(300)
  const p1 = await ph.evaluate(() => window.__snowviaductTest.state().puffTotal)
  ok('phone: a real touchscreen tap whistles', p1 >= p0 + 6, `puffTotal ${p0} -> ${p1}`)
  await ph.screenshot({ path: resolve(shotsDir, 'snowviaductqwen4-portrait.png') })
  await ph.close()

  ok('quiet: zero page/console errors across both viewports', pageErrors.length === 0,
    pageErrors.slice(0, 3).join(' | '))
} finally {
  await browser.close()
}

console.log(`\nsnowviaductqwen4check: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
