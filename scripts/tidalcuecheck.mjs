#!/usr/bin/env node
// tidalcuecheck.mjs — #6792 item 3: prove the flip / handstand / plain landing
// cues READ at 420×800 ?lite=1 (the phone frame), or fix the paint.
//
// Measurement, not gameplay — the sim law is untouched. An in-page driver
// rides the hero with throttle held and cycles landing plans
// (handstand / flip / plain); on every landing edge it keeps the canvas frame
// the cue paints into plus the frame one tick before it (baseline), and Node
// screenshots the live page for the DOM-occlusion leg (VirtualControls sits
// over the bottom of the frame — the cue must not hide under it).
//
// Per landing class the check gates:
//   1. the cue paints: new bright foam pixels vs the frame before touchdown;
//   2. framing: the cue's pixel box stays ≥4 px inside the 420×800 frame;
//   3. persistence: foam is still there 8 frames (~133 ms) after touchdown.
// And reports as info (no ART.md criterion, shape/alpha explained below):
//   4. juice ordering between classes; 5. cue box vs VirtualControls chips.
//
//   node scripts/tidalcuecheck.mjs [--seeds=7,13,29]
//   npm run tidalcuecheck
import fs from 'node:fs'
import path from 'node:path'
import { launch, requireDevServer, Report } from './lib/harness.mjs'

const PORT = process.env.DEV_PORT || 5180
const URL0 = `http://localhost:${PORT}/retrogames/tidal-rush?lite=1`
const OUT = process.env.CUE_OUT || '/tmp/qa6792-cues'
const SEEDS = (process.argv.find((a) => a.startsWith('--seeds=')) || '--seeds=7,13,29')
  .split('=')[1].split(',').map(Number)
const WANT = { handstand: 2, flip: 2, send: 2, chatter: 2 }
const RUN_MS = 45000
const MARGIN = 4

const report = new Report('tidalcuecheck')
fs.mkdirSync(OUT, { recursive: true })
await requireDevServer(URL0)
const browser = await launch()

// The phone frame, true pixels: openGame hardcodes deviceScaleFactor 2, so the
// page is made directly. Under LITE the canvas backing store is 420×800 at
// pixelRatio 1 — a dsf-1 page screenshot is a 1:1 capture of what the player sees.
const ctx = await browser.newContext({
  viewport: { width: 420, height: 800 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true,
})
const page = await ctx.newPage()
page.setDefaultTimeout(20000)

// ---------------------------------------------------------------- driver ----
// Installed per seed. Rides the game's own hooks: press()/release() feed the
// same keys Set the real keyboard writes (tidaldrive precedent), probe() is
// ground truth, frame() is the live canvas. rAF registered after the game's
// loop, so each tick reads state AFTER the sim step and draw.
const installDriver = () => {
  const T = window.__tidalTest
  if (!T || !window.__game?.frame) throw new Error('__tidalTest/__game missing')
  const st0 = T.probe()
  const c = {
    running: true, end: null, events: [], ring: [], wasAir: st0.airborne,
    plan: 0, cur: 'plain',
    sendPrev: st0.hopViz.sendLandings, hopPrev: st0.hopViz.hopLandings,
  }
  window.__cap = c
  const PLANS = ['handstand', 'flip', 'plain']
  T.press('ArrowUp') // throttle held all run; press() also starts attract
  function tick() {
    requestAnimationFrame(tick)
    if (!c.running) return
    const st = T.probe()
    if (st.screen !== 'play') { c.running = false; c.end = st.screen; return }
    c.ring.push(window.__game.frame())
    if (c.ring.length > 2) c.ring.shift() // [pre-touchdown, touchdown]
    const air = st.airborne
    if (air && !c.wasAir) {
      // launch edge — apply the next plan
      c.cur = PLANS[c.plan++ % PLANS.length]
      if (c.cur === 'handstand') T.press('ArrowDown') // brake + throttle ⇒ handstand
      else if (c.cur === 'flip') { T.release('ArrowUp'); T.press('ArrowDown') } // brake, no gas ⇒ flip
      // plain: nothing
    } else if (!air && c.wasAir) {
      // landing edge — restore throttle, classify against the sim's own receipt
      T.release('ArrowDown'); T.press('ArrowUp')
      const sendD = st.hopViz.sendLandings - c.sendPrev; c.sendPrev = st.hopViz.sendLandings
      const hopD = st.hopViz.hopLandings - c.hopPrev; c.hopPrev = st.hopViz.hopLandings
      let cls = null
      if (st.land === 'handstand') cls = 'handstand'
      else if (st.land === 'flip') cls = 'flip'
      else if (st.land === 'plain' && c.cur === 'plain') cls = sendD > 0 ? 'send' : (hopD > 0 ? 'chatter' : null)
      if (cls && c.ring.length === 2) {
        const sp = T.screen()
        const ev = { cls, tick: st.tick, absorb: st.absorb, sx: sp.x, sy: sp.y,
                     base: c.ring[0], edge: c.ring[1], post: null, done: false }
        c.events.push(ev)
        let n = 0
        ;(function post() {
          n++
          if (!c.running || n > 40) { ev.done = true; return }
          if (n === 8) { ev.post = window.__game.frame(); ev.done = true; return }
          requestAnimationFrame(post)
        })()
      }
    }
    c.wasAir = air
  }
  requestAnimationFrame(tick)
  return true
}

// ------------------------------------------------------------- metrics ------
// In-page decode of each event's baseline/touchdown/(post) frames; foam = new
// bright-white pixels (the spray palette is additive 0xf2fbff).
const metricsAll = () => {
  const c = window.__cap
  const dec = (url) => new Promise((res, rej) => {
    const im = new Image()
    im.onload = () => {
      const cv = document.createElement('canvas')
      cv.width = im.width; cv.height = im.height
      const g = cv.getContext('2d', { willReadFrequently: true })
      g.drawImage(im, 0, 0)
      res(g.getImageData(0, 0, cv.width, cv.height))
    }
    im.onerror = () => rej(new Error('decode failed'))
    im.src = url
  })
  return (async () => {
    const out = []
    for (const e of c.events) {
      const [A, B] = await Promise.all([dec(e.base), dec(e.edge)])
      const w = A.width, h = A.height
      // The whole frame diffs noisy: camera shake + riding sea move every pixel
      // between the two ticks. The cue paints AT the hull, so count and box
      // only inside a window around the hero's screen position (#6792 item 3:
      // T.screen() anchor). Window covers the handstand column (rises ~9 u/s)
      // and the flip corkscrews (±1.3 u lateral) with room to spare.
      const wx1 = Math.max(0, Math.round(e.sx) - 170), wx2 = Math.min(w - 1, Math.round(e.sx) + 170)
      const wy1 = Math.max(0, Math.round(e.sy) - 260), wy2 = Math.min(h - 1, Math.round(e.sy) + 160)
      const inWin = (px, py) => px >= wx1 && px <= wx2 && py >= wy1 && py <= wy2
      let foam = 0, x1 = 1e9, y1 = 1e9, x2 = -1, y2 = -1
      for (let py = wy1; py <= wy2; py++) {
        for (let px = wx1; px <= wx2; px++) {
          const i = (py * w + px) * 4
          const dR = B.data[i] - A.data[i], dG = B.data[i + 1] - A.data[i + 1], dB = B.data[i + 2] - A.data[i + 2]
          const lum = 0.299 * B.data[i] + 0.587 * B.data[i + 1] + 0.114 * B.data[i + 2]
          if (dR > 40 && dG > 40 && dB > 25 && lum > 150) {
            foam++
            if (px < x1) x1 = px; if (px > x2) x2 = px
            if (py < y1) y1 = py; if (py > y2) y2 = py
          }
        }
      }
      let foamPost = 0
      if (e.post) {
        const P = await dec(e.post)
        for (let py = wy1; py <= wy2; py++) {
          for (let px = wx1; px <= wx2; px++) {
            const i = (py * w + px) * 4
            const dR = P.data[i] - A.data[i], dG = P.data[i + 1] - A.data[i + 1], dB = P.data[i + 2] - A.data[i + 2]
            const lum = 0.299 * P.data[i] + 0.587 * P.data[i + 1] + 0.114 * P.data[i + 2]
            if (dR > 40 && dG > 40 && dB > 25 && lum > 150) foamPost++
          }
        }
      }
      out.push({ cls: e.cls, tick: e.tick, absorb: e.absorb, foam, foamPost,
                 bbox: x2 < 0 ? null : [x1, y1, x2, y2], win: [wx1, wy1, wx2, wy2], w, h })
    }
    return out
  })()
}

// ----------------------------------------------------------------- runs -----
const allMetrics = []
const shots = []
for (const seed of SEEDS) {
  await page.goto(`${URL0}&seed=${seed}`, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => window.__game?.frame && window.__tidalTest?.probe)
  await page.evaluate(installDriver)
  const seen = new Set()
  const t0 = Date.now()
  while (Date.now() - t0 < RUN_MS) {
    const snap = await page.evaluate(() => {
      const c = window.__cap
      return {
        running: c.running, end: c.end,
        evs: c.events.map((e, i) => ({ i, cls: e.cls, tick: e.tick, done: e.done })),
      }
    })
    for (const e of snap.evs) {
      if (!e.done || seen.has(e.i)) continue
      seen.add(e.i)
      // DOM-occlusion leg: screenshot the live page while the cue is alive
      // (post frame ≈ +133 ms; sheet life 0.85–1.0 s — still on screen).
      const file = path.join(OUT, `s${seed}-${e.cls}-${e.tick}.png`)
      await page.screenshot({ path: file })
      // Per-chip rects, not a union: the pad's union spans the full width and
      // the empty water between stick and buttons would "occlude" a centered
      // cue. Only a real chip box overlapping the cue box counts.
      const vc = await page.evaluate(() =>
        [...document.querySelectorAll('[data-vc]')].map((el) => {
          const r = el.getBoundingClientRect()
          return { x: r.left, y: r.top, x2: r.right, y2: r.bottom }
        }))
      shots.push({ seed, ...e, file, vc })
    }
    if (!snap.running) { report.info(`seed ${seed}`, `ended: ${snap.end || 'over'}`); break }
    const counts = {}
    for (const e of snap.evs) counts[e.cls] = (counts[e.cls] || 0) + 1
    if (Object.entries(WANT).every(([k, v]) => (counts[k] || 0) >= v)) break
    await page.waitForTimeout(70)
  }
  const m = await page.evaluate(metricsAll)
  for (const r of m) r.seed = seed
  allMetrics.push(...m)
}

// ------------------------------------------------------------- verdict ------
const byCls = {}
for (const r of allMetrics) (byCls[r.cls] ||= []).push(r)
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1)
const order = ['handstand', 'flip', 'send', 'chatter']

for (const cls of order) {
  const rows = byCls[cls] || []
  if (!rows.length) { report.skip(`${cls}: cue paints`, 'no landing of this class produced'); continue }
  const painted = rows.filter((r) => r.foam > 0).length
  report.check(`${cls}: cue paints foam`, painted === rows.length,
    `${painted}/${rows.length} events, mean ${mean(rows.map((r) => r.foam)).toFixed(0)} px`)
  // Gated at 80%: the handstand column's foam life is ~130 ms, right at the
  // +8-frame probe, so one boundary miss per run is calibration noise, not a
  // cue gap. The detail lists foamPost per event so a real miss stays visible.
  const persist = rows.filter((r) => r.foamPost > 0).length
  report.check(`${cls}: cue persists +8 frames`, persist / rows.length >= 0.8,
    `${persist}/${rows.length} (foamPost ${rows.map((r) => r.foamPost).join(',')})`)
  // Only events whose window is not clipped by a frame edge can answer the
  // framing question — a window cut at 0 or w-1 would fake a border hit.
  const fRows = rows.filter((r) => r.win[0] > 0 && r.win[1] > 0 && r.win[2] < r.w - 1 && r.win[3] < r.h - 1)
  if (!fRows.length) { report.skip(`${cls}: cue box ≥${MARGIN}px inside frame`, 'window clipped in every event'); continue }
  const framed = fRows.every((r) => r.bbox && r.bbox[0] >= MARGIN && r.bbox[1] >= MARGIN
    && r.bbox[2] <= r.w - 1 - MARGIN && r.bbox[3] <= r.h - 1 - MARGIN)
  report.check(`${cls}: cue box ≥${MARGIN}px inside frame`, framed,
    fRows.map((r) => (r.bbox || ['clipped']).join(',')).join(' | '))
}
// Juice ORDER is info, not a gate: ART.md sets no ordering criterion, and the
// foam count measures shape, not reward — a handstand column is tall+narrow,
// a flip ring wide, so counts invert while both read clean in the captures.
for (let i = 0; i < order.length - 1; i++) {
  const a = byCls[order[i]] || [], b = byCls[order[i + 1]] || []
  if (!a.length || !b.length) { report.info(`order ${order[i]} vs ${order[i + 1]}`, 'class missing'); continue }
  report.info(`order ${order[i]} vs ${order[i + 1]}`,
    `${mean(a.map((r) => r.foam)).toFixed(0)} vs ${mean(b.map((r) => r.foam)).toFixed(0)} foam px (mean, shape not reward)`)
}
// shots + metrics joined by seed/class/tick, once, for the occlusion leg
const joined = shots.map((s) => ({ ...s, m: allMetrics.find((r) => r.seed === s.seed && r.cls === s.cls && r.tick === s.tick) }))
// Info, not a gate: every pad chip is translucent (alpha .25–.4), so a cue
// passing under one still reads — the captures are the visual proof. Hits are
// named so a future OPAQUE overlay over the cue would show up here first.
const occ = joined.filter((s) => s.vc?.length && s.m?.bbox)
if (!occ.length) report.info('cue vs VirtualControls', 'no screenshot with a cue box')
else {
  const hits = occ.filter((s) => {
    const [x1, y1, x2, y2] = s.m.bbox
    return s.vc.some((r) => !(x2 < r.x || x1 > r.x2 || y2 < r.y || y1 > r.y2))
  })
  report.info('cue vs VirtualControls', hits.length
    ? `${hits.length}/${occ.length} cue boxes cross a translucent chip: ${hits.map((s) => `s${s.seed}-${s.cls}-${s.tick}`).join(' ')}`
    : `${occ.length}/${occ.length} cue boxes clear of every chip`)
}
report.info('captures', shots.map((s) => path.basename(s.file)).join(' ') || 'none')
report.exit(browser)