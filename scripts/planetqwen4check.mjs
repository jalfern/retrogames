// planetqwen4check — self-verifying harness for public/demos/planet-qwen4.html (#9111).
//
// Proves the planet-explorer demo:
//   1. LAW     — self-contained single file (sibling scripts credits.js/feedback.js only),
//                no network src/href, not registered in games.js, index card + credits present.
//   2. BOOTS   — ready hook, rAF advancing, zero page errors (desktop).
//   3. URL     — ?seed=&kind= restore (acceptance seeds 7319 / 2171477416).
//   4. PIXELS  — planet visible at centre, frame changes as the world turns.
//   5. WORLDS  — all five kinds selectable, state follows.
//   6. PALETTE — oceanic shows oceans (blue-pixel sweep across yaw stops);
//                a different kind shifts the frame.
//   7. NIGHT   — sun below the horizon darkens the planet vs the day frame.
//   8. FLIGHT  — descend reaches surface, ascend returns to orbit (continuous, no cut).
//   9. DECK    — gas giant refuses descent with the cloud-deck toast.
//  10. PHONE   — 390x844 boots clean and the canvas fills the viewport.
//
// WebGL2 without preserveDrawingBuffer: all pixel legs go through real
// page.screenshot() buffers decoded by scripts/lib/png.mjs.

import { spawn } from 'node:child_process'
import { guardChrome } from './chromecleanup.mjs'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { decodePng } from './lib/png.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright-core')) } catch {
  console.error('playwright-core is not installed. Run `npm install` first.')
  process.exit(1)
}

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const FILE = 'public/demos/planet-qwen4.html'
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
  const bad = srcs.filter(s => !/^(credits|feedback)\.js$/.test(s))
  ok('law: self-contained', bad.length === 0, bad.join(',') || srcs.join(','))
  const net = [...html.matchAll(/(?:src|href)="(https?:)?\/\//g)]
  ok('law: no network assets', net.length === 0)
  const games = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('law: not in games.js', !/planet-qwen4/i.test(games))
  ok('law: index card', idx.includes('id="planet-qwen4"') && idx.includes("planet-qwen4.html"))
  ok('law: DEMO_INDEX entry', /el:\s*'planet-qwen4'/.test(idx))
  ok('law: credits card', /window\.DEMO_CREDITS\s*=/.test(html) && /src="credits\.js"/.test(html))
}

// --- pixel helpers over screenshot buffers
function regionStats(img, x0, y0, w, h) {
  let sum = 0, n = 0, max = 0, bright = 0, r = 0, b = 0
  const x1 = Math.min(x0 + w, img.w), y1 = Math.min(y0 + h, img.h)
  for (let y = Math.max(0, y0); y < y1; y++) {
    for (let x = Math.max(0, x0); x < x1; x++) {
      const o = (y * img.w + x) * img.bpp
      const L = 0.2126 * img.px[o] + 0.7152 * img.px[o + 1] + 0.0722 * img.px[o + 2]
      sum += L; if (L > max) max = L; if (L > 40) bright++
      r += img.px[o]; b += img.px[o + 2]; n++
    }
  }
  return { avg: sum / n, max, brightFrac: bright / n, r: r / n, b: b / n }
}
function frameDelta(a, c) {
  let s = 0, n = 0
  const w = Math.min(a.w, c.w), h = Math.min(a.h, c.h)
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    const oa = (y * a.w + x) * a.bpp, oc = (y * c.w + x) * c.bpp
    s += Math.abs(a.px[oa] - c.px[oc]) + Math.abs(a.px[oa + 1] - c.px[oc + 1]) + Math.abs(a.px[oa + 2] - c.px[oc + 2])
    n += 3
  }
  return s / n
}
// decoded screenshot + centre-region stats merged onto the image, so gates can
// read both `.avg/.r/.b/...` and `.px/.w/.h` (frameDelta) from one object
const shot = async (page, clip) => {
  const img = decodePng(await page.screenshot(clip ? { clip } : {}))
  // a clipped screenshot IS the clip region — stats cover the whole image
  if (clip) Object.assign(img, regionStats(img, 0, 0, img.w, img.h))
  return img
}
const CENTRE = { x: 440, y: 160, width: 400, height: 400 }   // planet disc region at 1280x720

// wait until the page-side camera mode equals `target` (or `ms` runs out,
// returning the last mode seen for the failure detail)
async function waitMode(page, target, ms = 30000, step = 250) {
  const t0 = Date.now()
  let m
  while (Date.now() - t0 < ms) {
    m = await page.evaluate(() => window.__planetTest.state.mode)
    if (m === target) return m
    await page.waitForTimeout(step)
  }
  return m
}

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--mute-audio'] })
try {
  // --- BOOTS (desktop)
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(URL)
  await page.waitForFunction('window.__planetTest && window.__planetTest.ready', null, { timeout: 15000 })
  const f0 = await page.evaluate(() => window.__planetTest.frames)
  await page.waitForTimeout(600)
  const f1 = await page.evaluate(() => window.__planetTest.frames)
  ok('boots: rAF advancing', f1 > f0, `${f0} -> ${f1}`)
  ok('boots: zero page errors', errors.length === 0, errors.join(' | '))

  // --- URL restore (?seed=&kind=), including the two acceptance seeds
  const p2 = await browser.newPage({ viewport: { width: 800, height: 600 } })
  await p2.goto(URL + '?seed=7319&kind=2')
  await p2.waitForFunction('window.__planetTest && window.__planetTest.ready', null, { timeout: 15000 })
  let st = await p2.evaluate(() => window.__planetTest.state)
  ok('url: seed=7319&kind=2 restore', st.seed === 7319 && st.kindIx === 2 && st.kind === 'ice',
    `seed=${st.seed} kind=${st.kind}`)
  await p2.goto(URL + '?seed=2171477416&kind=4')
  await p2.waitForTimeout(400)
  st = await p2.evaluate(() => window.__planetTest.state)
  ok('url: acceptance seed 2171477416', st.seed === 2171477416 && st.kind === 'gasgiant',
    `seed=${st.seed} kind=${st.kind}`)
  await p2.close()

  // --- PIXELS: planet visible at centre, world turns under the attract spin
  await page.evaluate(() => window.__planetTest.setSeed(7319))
  await page.evaluate(() => window.__planetTest.setKind(0))
  await page.waitForTimeout(500)
  const s0 = await shot(page, CENTRE)
  ok('pixels: planet visible', s0.avg > 6 && s0.brightFrac > 0.02,
    `avg=${s0.avg.toFixed(1)} bright=${(s0.brightFrac * 100).toFixed(1)}%`)
  await page.waitForTimeout(500)
  const s1 = await shot(page, CENTRE)
  ok('pixels: world turns', frameDelta(s0, s1) > 1.0, `delta=${frameDelta(s0, s1).toFixed(2)}`)

  // --- WORLDS: five kinds selectable, state follows
  const kinds = []
  for (let i = 0; i < 5; i++) {
    await page.evaluate(k => window.__planetTest.setKind(k), i)
    await page.waitForTimeout(120)
    kinds.push(await page.evaluate(() => window.__planetTest.state.kind))
  }
  ok('worlds: all five kinds', kinds.join(',') === 'oceanic,desert,ice,volcanic,gasgiant', kinds.join(','))

  // --- PALETTE: oceanic must show oceans. One yaw can face a continent and
  // the turntable drift makes a single-frame hue test flaky, so dismiss
  // attract, drag through five yaw stops and keep the bluest frame.
  await page.keyboard.press('KeyX')
  await page.evaluate(() => window.__planetTest.setKind(0))
  await page.waitForTimeout(300)
  const blueFrac = img => {
    let n = 0
    for (let i = 0; i < img.px.length; i += img.bpp)
      if (img.px[i + 2] > img.px[i] + 6 && img.px[i + 2] > img.px[i + 1] + 2 && img.px[i + 2] > 30) n++
    return n / (img.px.length / img.bpp)
  }
  let oceanBlue = 0, ocean = null
  for (let i = 0; i < 5; i++) {
    await page.mouse.move(640, 360)
    await page.mouse.down()
    await page.mouse.move(640 + 480, 360, { steps: 5 })
    await page.mouse.up()
    await page.waitForTimeout(250)
    const s = await shot(page, CENTRE)
    if (blueFrac(s) > oceanBlue) { oceanBlue = blueFrac(s); ocean = s }
  }
  ok('palette: oceanic is blue', oceanBlue > 0.10, `max blueFrac=${oceanBlue.toFixed(3)}`)
  await page.evaluate(() => window.__planetTest.setKind(3))
  await page.waitForTimeout(400)
  const volc = await shot(page, CENTRE)
  ok('palette: volcanic differs', frameDelta(ocean, volc) > 2.0, `delta=${frameDelta(ocean, volc).toFixed(2)}`)

  // --- NIGHT: sun opposite the camera puts the disc in shadow.
  // Aim from the live camera angles (yaw/pitch) so the test never guesses:
  // sun behind camera = full day, sun behind planet = full night.
  await page.evaluate(() => window.__planetTest.setKind(0))
  const camA = await page.evaluate(() => window.__planetTest.state)
  const azD = camA.yaw * 180 / Math.PI, elD = camA.pitch * 180 / Math.PI
  await page.evaluate(([a, e]) => window.__planetTest.setSun(a, e), [azD, elD])
  await page.waitForTimeout(400)
  const day = await shot(page, CENTRE)
  await page.evaluate(([a, e]) => window.__planetTest.setSun(a, e), [azD + 180, -elD])
  await page.waitForTimeout(500)
  const night = await shot(page, CENTRE)
  ok('night: terminator darkens', night.avg < day.avg * 0.5,
    `day=${day.avg.toFixed(1)} night=${night.avg.toFixed(1)}`)
  await page.evaluate(() => window.__planetTest.setSun(135, 12))

  // --- FLIGHT: descend to surface, ascend back to orbit
  await page.evaluate(() => window.__planetTest.descend())
  const reached = await waitMode(page, 'surface')
  ok('flight: descend reaches surface', reached === 'surface', `mode=${reached}`)
  const altS = await page.evaluate(() => window.__planetTest.state.alt)
  ok('flight: surface altitude holds', altS > 0.01 && altS < 0.2, `alt=${altS}`)
  await page.evaluate(() => window.__planetTest.ascend())
  const back = await waitMode(page, 'orbit')
  ok('flight: ascend returns to orbit', back === 'orbit', `mode=${back}`)

  // --- DECK: gas giant refuses descent with the toast
  await page.evaluate(() => window.__planetTest.setKind(4))
  await page.waitForTimeout(200)
  await page.evaluate(() => window.__planetTest.descend())
  await page.waitForTimeout(300)
  const g = await page.evaluate(() => ({
    mode: window.__planetTest.state.mode,
    toast: document.getElementById('toast').textContent,
  }))
  ok('deck: gas giant refuses descent', g.mode === 'orbit' && /CLOUD DECK/i.test(g.toast),
    `mode=${g.mode} toast="${g.toast}"`)

  ok('boots: zero page errors (after flight)', errors.length === 0, errors.join(' | '))
  await page.close()

  // --- PHONE
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const perr = []
  phone.on('pageerror', e => perr.push(String(e)))
  await phone.goto(URL + '?seed=7319&kind=0')
  await phone.waitForFunction('window.__planetTest && window.__planetTest.ready', null, { timeout: 15000 })
  await phone.waitForTimeout(400)
  const ps = await phone.evaluate(() => window.__planetTest.state)
  ok('phone: canvas fills viewport', ps.w >= 390 && ps.h >= 844, `${ps.w}x${ps.h}`)
  ok('phone: zero page errors', perr.length === 0, perr.join(' | '))
  await phone.close()
} finally {
  guardChrome()
  await browser.close()
}

const failed = results.filter(r => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} gates passed`)
if (failed.length) { console.log('FAILED: ' + failed.map(f => f.name).join(', ')); process.exit(1) }