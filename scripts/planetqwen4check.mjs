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
//   8. FLIGHT  — descend reaches surface, ascend returns to orbit (continuous,
//                no cut — frame deltas sampled through both transitions, #9163).
//   9. DECK    — gas giant flies down to the cloud deck and back (#9163).
//  10. PHONE   — 390x844 boots clean, canvas fills the viewport, and touch
//                visitors can fly, commit a seed and pinch (#9163).
//  11. NOISE   — large seeds keep terrain variety (no frozen-lattice ball);
//                the night side shows city lights (#9163).
//
// With PLANET_SHOTS=<dir> set, full-size evidence frames (orbit / mid-descent /
// low flight / night / deck / phone return trip) are written there — fixed pose
// (attract dismissed, seed+sun pinned), for the PR's before/after record.
//
// WebGL2 without preserveDrawingBuffer: all pixel legs go through real
// page.screenshot() buffers decoded by scripts/lib/png.mjs.

import { spawn } from 'node:child_process'
import { guardChrome } from './chromecleanup.mjs'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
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

// luminance spread of the planet's lit pixels — a frozen-lattice seed renders a
// near-uniform ball (tiny std); real terrain + clouds spread wide (#9163)
function brightStats(img) {
  const vals = []
  for (let i = 0; i < img.px.length; i += img.bpp) {
    const L = 0.2126 * img.px[i] + 0.7152 * img.px[i + 1] + 0.0722 * img.px[i + 2]
    if (L > 30) vals.push(L)
  }
  if (vals.length < 20) return { n: vals.length, mean: 0, std: 0 }
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length
  const std = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length)
  return { n: vals.length, mean, std }
}
// a step that may throw (e.g. tapping a button that never became visible)
const tryStep = async fn => { try { return { v: await fn() } } catch (e) { return { err: String(e.message || e).slice(0, 110) } } }

// full-size evidence frames, opt-in via PLANET_SHOTS (#9163 before/after record)
const SHOTS = process.env.PLANET_SHOTS || null
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const snap = async (page, name) => {
  if (SHOTS) writeFileSync(resolve(SHOTS, name + '.png'), await page.screenshot())
}

const T_VAR = 9      // min bright-pixel std for "terrain variety" (#9163, calibrate)
// A cut is a ONE-FRAME spike: the scene was swapped, not moved — one inter-sample
// delta towers over its neighbours. A smooth transition (the planet growing as you
// descend) RAMPS deltas gradually, so neighbours stay comparable and the spike
// test passes no matter how big the total motion is. Boundary samples get the
// median as a pseudo-neighbour; the 0.5 floor keeps an all-still run sane.
// Shipped build: branch switch / fov snap / dist pop spike ~74-82 vs ~2-10
// neighbours (spike >= 7). A blended flight keeps the spike under ~3.
const cutSpike = ds => {
  const sorted = [...ds].sort((a, b) => a - b)
  const med = sorted[Math.floor(sorted.length / 2)]
  let worst = 0
  for (let i = 0; i < ds.length; i++) {
    const nb = Math.max(i > 0 ? ds[i - 1] : med, i < ds.length - 1 ? ds[i + 1] : med, 0.5)
    worst = Math.max(worst, ds[i] / nb)
  }
  return { worst, med, max: sorted[sorted.length - 1] }
}
// largest sample-to-sample jump in one state channel (a hard snap no easing made)
const stateJump = st => {
  const j = k => {
    let m = 0
    for (let i = 1; i < st.length; i++) {
      let d = Math.abs(st[i][k] - st[i - 1][k])
      if (k === 'heading') d = Math.min(d, Math.PI * 2 - d) // wrap-aware
      m = Math.max(m, d)
    }
    return m
  }
  return { dist: j('dist'), alt: j('alt'), heading: j('heading') }
}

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

  // --- NOISE (#9163): the shipped build added uSeedOff to the fbm domain, and
  // at large seeds (2171477416 -> seedOff 224) the whole sphere sampled one
  // lattice cell — a frozen uniform ball. Every seed must still show terrain,
  // and different seeds must differ from each other.
  const p3 = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await p3.goto(URL)
  await p3.waitForFunction('window.__planetTest && window.__planetTest.ready', null, { timeout: 15000 })
  await p3.keyboard.press('KeyX')
  const collapsed = [2171477416, 1234567891, 2983746218, 4127489033]  // seedOff >> 5
  const dayShots = {}
  for (const s of [7319, ...collapsed]) {
    await p3.evaluate(v => { window.__planetTest.setSeed(v); window.__planetTest.setKind(0) }, s)
    const st3 = await p3.evaluate(() => window.__planetTest.state)
    await p3.evaluate(([a, e]) => window.__planetTest.setSun(a, e),
      [st3.yaw * 180 / Math.PI, st3.pitch * 180 / Math.PI])
    await p3.waitForTimeout(450)
    const img = await shot(p3, CENTRE)
    dayShots[s] = img
    await snap(p3, 'orbit-seed-' + s)
    if (!collapsed.includes(s)) continue          // 7319 is evidence only
    const bs = brightStats(img)
    ok(`noise: seed ${s} shows terrain`, bs.std > T_VAR && blueFrac(img) > 0.04,
      `std=${bs.std.toFixed(1)} n=${bs.n} blue=${blueFrac(img).toFixed(3)}`)
  }
  ok('noise: collapsed seeds differ from each other',
    frameDelta(dayShots[2171477416], dayShots[1234567891]) > 3 &&
    frameDelta(dayShots[1234567891], dayShots[2983746218]) > 3,
    `d=${frameDelta(dayShots[2171477416], dayShots[1234567891]).toFixed(1)},${frameDelta(dayShots[1234567891], dayShots[2983746218]).toFixed(1)}`)
  // night side: city lights give the dark hemisphere structure (#9163)
  const stN = await p3.evaluate(() => window.__planetTest.state)
  await p3.evaluate(([a, e]) => window.__planetTest.setSun(a, e),
    [stN.yaw * 180 / Math.PI + 180, -stN.pitch * 180 / Math.PI])
  await p3.waitForTimeout(500)
  const nimg = await shot(p3, CENTRE)
  const nbs = brightStats(nimg)
  ok('noise: night side shows city lights', nbs.n > 40 && nbs.std > 4, `n=${nbs.n} std=${nbs.std.toFixed(1)}`)
  await snap(p3, 'night-seed-' + (await p3.evaluate(() => window.__planetTest.state.seed)))
  await p3.close()

  // --- FLIGHT (#9163): descend to surface, ascend back to orbit. Two witnesses
  // per transition: consecutive-frame deltas (a cut is a one-frame spike — see
  // cutSpike) and the exposed camera state (a dist/alt/heading snap no easing
  // produced — see stateJump). The shipped build's branch switch spikes the
  // first delta ~74 and its climb-end dist pop jumps ~1.0.
  await page.evaluate(() => window.__planetTest.setSeed(7319))
  await page.evaluate(() => window.__planetTest.setKind(0))
  await page.waitForTimeout(300)
  const preDive = await shot(page, CENTRE)
  await snap(page, 'flight-orbit')
  await page.evaluate(() => window.__planetTest.descend())
  const diveShots = [preDive]
  const diveState = [await page.evaluate(() => window.__planetTest.state)]
  for (let i = 0; i < 26; i++) {
    diveShots.push(await shot(page, CENTRE))
    diveState.push(await page.evaluate(() => window.__planetTest.state))
    if (i === 12) await snap(page, 'flight-mid-descent')
  }
  const reached = await waitMode(page, 'surface', 8000)
  ok('flight: descend reaches surface', reached === 'surface', `mode=${reached}`)
  const altS = await page.evaluate(() => window.__planetTest.state.alt)
  ok('flight: surface altitude holds', altS > 0.01 && altS < 0.2, `alt=${altS}`)
  await snap(page, 'flight-low-flight')
  const dv = cutSpike(diveShots.slice(1).map((s2, i) => frameDelta(diveShots[i], s2)))
  const dj = stateJump(diveState)
  ok('flight: descent is continuous',
    dv.worst < 4 && dj.dist < 0.35 && dj.alt < 0.12 && dj.heading < 1.0,
    `spike=${dv.worst.toFixed(1)} (max=${dv.max.toFixed(1)} med=${dv.med.toFixed(1)}) ` +
    `jumps dist=${dj.dist.toFixed(2)} alt=${dj.alt.toFixed(2)} heading=${dj.heading.toFixed(2)}`)
  const preClimb = await shot(page, CENTRE)
  await snap(page, 'flight-surface')
  await page.evaluate(() => window.__planetTest.ascend())
  const climbShots = [preClimb]
  const climbState = [await page.evaluate(() => window.__planetTest.state)]
  for (let i = 0; i < 24; i++) {
    climbShots.push(await shot(page, CENTRE))
    climbState.push(await page.evaluate(() => window.__planetTest.state))
  }
  const back = await waitMode(page, 'orbit', 8000)
  ok('flight: ascend returns to orbit', back === 'orbit', `mode=${back}`)
  const cv2 = cutSpike(climbShots.slice(1).map((s2, i) => frameDelta(climbShots[i], s2)))
  const cj = stateJump(climbState)
  ok('flight: ascent is continuous',
    cv2.worst < 4 && cj.dist < 0.35 && cj.alt < 0.35 && cj.heading < 1.0,
    `spike=${cv2.worst.toFixed(1)} (max=${cv2.max.toFixed(1)} med=${cv2.med.toFixed(1)}) ` +
    `jumps dist=${cj.dist.toFixed(2)} alt=${cj.alt.toFixed(2)} heading=${cj.heading.toFixed(2)}`)

  // --- DECK (#9163): the gas giant is flown down to the cloud deck and back —
  // the toast-only refusal is gone. Altitude is sampled AT the deck, before the
  // return leg (orbit zeroes alt by convention).
  await page.evaluate(() => window.__planetTest.setKind(4))
  await page.waitForTimeout(250)
  await page.evaluate(() => window.__planetTest.descend())
  const deck = await waitMode(page, 'surface', 8000)
  let deckRet = deck, deckAlt = -1
  if (deck === 'surface') {
    deckAlt = await page.evaluate(() => window.__planetTest.state.alt)
    await snap(page, 'deck-clouds')
    await page.evaluate(() => window.__planetTest.ascend())
    deckRet = await waitMode(page, 'orbit', 8000)
  }
  ok('deck: gas giant flies to the deck and back', deck === 'surface' && deckRet === 'orbit',
    `dive=${deck} return=${deckRet}`)
  ok('deck: deck flight altitude is sane', deck === 'surface' && deckAlt > 0.01 && deckAlt < 0.6,
    `alt=${deckAlt}`)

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

  // --- PHONE UI (#9163): touch-only visitors must be able to fly, commit a
  // seed and pinch — and the corner tags must not sit on the hints.
  phone.setDefaultTimeout(6000)
  const rects = await phone.evaluate(() => {
    const r = id => {
      const el = document.getElementById(id)
      if (!el) return null
      const b = el.getBoundingClientRect()
      return { t: b.top, b: b.bottom, l: b.left, r: b.right }
    }
    return { hint: r('hint'), credits: r('credits-tag'), fb: r('dfeedback-tag') }
  })
  const hit = (a, b) => !!a && !!b && a.t < b.b && b.t < a.b && a.l < b.r && b.l < a.r
  ok('phone: hint clears the corner tags',
    !hit(rects.hint, rects.credits) && !hit(rects.hint, rects.fb), JSON.stringify(rects))

  await phone.touchscreen.tap(195, 300)            // dismiss the attract screen
  await phone.waitForTimeout(350)
  const btnVis = await phone.evaluate(() => {
    const b = document.getElementById('descend'), cs = getComputedStyle(b), r = b.getBoundingClientRect()
    return cs.display !== 'none' && r.width > 4 && r.height > 4
  })
  ok('phone: flight buttons appear after touch', btnVis, `descend visible=${btnVis}`)

  const tapD = await tryStep(() => phone.tap('#descend'))
  const pm = tapD.err ? tapD.err : await waitMode(phone, 'surface', 8000)
  ok('phone: tap DESCEND reaches surface', pm === 'surface', `${pm}`)

  const seedTap = await tryStep(async () => {
    await phone.fill('#seedinput', '')
    await phone.type('#seedinput', '424242')
    await phone.keyboard.press('Enter')
    await phone.waitForTimeout(250)
    return phone.evaluate(() => ({ s: window.__planetTest.state.seed, q: location.search }))
  })
  ok('phone: seed commits on Enter',
    !seedTap.err && seedTap.v.s === 424242 && /seed=424242/.test(seedTap.v.q),
    seedTap.err || JSON.stringify(seedTap.v))

  // pinch (#9163): raise the altitude with the wheel, then spread the fingers
  // 4x — altitude must scale by the dimensionless pinch ratio (alt/4), not by
  // world-units-over-pixels.
  const pinch = await tryStep(async () => {
    await phone.mouse.move(195, 500)          // over the canvas, not the top UI
    await phone.mouse.wheel(0, 1200)
    await phone.waitForTimeout(150)
    const before = await phone.evaluate(() => window.__planetTest.state.alt)
    const cdp = await phone.context().newCDPSession(phone)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 175, y: 420, id: 1 }, { x: 215, y: 420, id: 2 }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 115, y: 420, id: 1 }, { x: 275, y: 420, id: 2 }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await phone.waitForTimeout(150)
    const after = await phone.evaluate(() => window.__planetTest.state.alt)
    await cdp.detach()
    return { before, after }
  })
  ok('phone: pinch zoom is dimensionless',
    !pinch.err && pinch.v.before > 0.2 && pinch.v.after > 0.045 && pinch.v.after < 0.09,
    pinch.err || `alt ${pinch.v.before} -> ${pinch.v.after}`)

  const tapA = await tryStep(() => phone.tap('#ascend'))
  const back3 = tapA.err ? tapA.err : await waitMode(phone, 'orbit', 8000)
  ok('phone: tap ORBIT returns to orbit', back3 === 'orbit', `${back3}`)
  await snap(phone, 'phone-return-trip')
  await phone.close()
} finally {
  guardChrome()
  await browser.close()
}

const failed = results.filter(r => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} gates passed`)
if (failed.length) { console.log('FAILED: ' + failed.map(f => f.name).join(', ')); process.exit(1) }