// inkwaterqwen4check — self-verifying harness for public/demos/inkwater-qwen4.html
// (INK IN WATER: drops of ink falling into a glass tank and curling into plumes,
// a Stam stable-fluids simulation; model-trial build, #6174).
//
// Proves seven things:
//   1. DEMO LAW — single self-contained HTML, zero external libs/assets,
//                 100vh + 100dvh sizing, credits.js + feedback.js loaded,
//                 honest Qwen4 + opencode credit, linked in
//                 public/demos/index.html, inventoried in public/demos/README.md,
//                 and absent from src/config/games.js.
//   2. BOOTS    — canvas 2D + __inkwaterTest ready, rAF advancing, zero page
//                 or console errors.
//   3. DROPS    — the dropper cycles on its own (dropCount grows unattended),
//                 and drop(x) injects dye: inkStats coverage rises from zero.
//   4. SINK     — the plumes sink: centroidY (0 = surface, 1 = floor) climbs
//                 over seconds of sim time (SINK is the point of the demo).
//   5. STIR     — stir() moves the dye: a canvas pixel diff over a stir window
//                 changes far more pixels than the same window left alone
//                 (differential — ambient sinking, ripples and motes are the
//                 baseline, the stir must dominate it).
//   6. RESET    — reset() clears the tank: coverage back to zero, dropCount 0,
//                 and mute() toggles.
//   7. PHONE    — 390x844 touch portrait boots clean; a real touchscreen tap on
//                 the water injects ink (the touch path, not the mouse path).
//
// Usage: DEV_PORT=5176 npm run inkwaterqwen4check

import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, requireDevServer, relayNoise, opt } from './lib/harness.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const port = opt(args, '--port', process.env.DEV_PORT || '5173')
const shotsDir = resolve(ROOT, opt(args, '--shots', 'scripts/.shots/inkwaterqwen4'))
mkdirSync(shotsDir, { recursive: true })

const BASE = `http://localhost:${port}/retrogames/demos/`
const URL_DEMO = BASE + 'inkwater-qwen4.html'

let pass = 0, fail = 0
function ok(name, cond, detail = '') {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + name + (detail ? '  — ' + detail : ''))
  if (cond) pass++; else fail++
}

/* ---------------- DEMO LAW (file level) ---------------- */
const demoPath = resolve(ROOT, 'public/demos/inkwater-qwen4.html')
ok('law: public/demos/inkwater-qwen4.html exists', existsSync(demoPath))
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
ok('law: not registered in src/config/games.js', !/inkwater-qwen4/i.test(gamesJs))
const idxHtml = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
ok('law: index.html carries card id, href wiring, and DEMO_INDEX entry',
  /<a class="card" id="inkwater-qwen4"/.test(idxHtml) &&
  /getElementById\('inkwater-qwen4'\)\.href\s*=\s*base\s*\+\s*'inkwater-qwen4\.html'/.test(idxHtml) &&
  /el:\s*'inkwater-qwen4'/.test(idxHtml))
const readmeMd = readFileSync(resolve(ROOT, 'public/demos/README.md'), 'utf8')
ok('law: public/demos/README.md inventories inkwater-qwen4.html',
  /inkwater-qwen4\.html/.test(readmeMd) &&
  /## inkwater-qwen4\.html engine notes/.test(readmeMd))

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
// every 16th pixel inside an optional band [x0f,y0f,x1f,y1f] of the canvas —
// ~23k samples for the tank band at 1280x720 dsf1).
const DIFF_LIB = `
  window.__grab = function (band) {
    var c = document.getElementById('c');
    var g = c.getContext('2d');
    var x0 = band ? Math.max(0, Math.floor(c.width * band[0])) : 0;
    var y0 = band ? Math.max(0, Math.floor(c.height * band[1])) : 0;
    var x1 = band ? Math.min(c.width, Math.ceil(c.width * band[2])) : c.width;
    var y1 = band ? Math.min(c.height, Math.ceil(c.height * band[3])) : c.height;
    var d = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    var s = [];
    for (var i = 0; i < d.length; i += 64) s.push(d[i], d[i + 1], d[i + 2]);
    return s;
  };
  window.__store = function (tag, band) { window['__snap_' + tag] = window.__grab(band); };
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
// The tank interior below the live ripple zone, as fractions of the canvas
// (1280x720: waterline y 0.31, table y 0.84, tank x 0.39..0.61) — the band
// the settled ink lives in.
const TANK_BAND = [0.37, 0.34, 0.63, 0.84]
try {
  console.log('inkwaterqwen4check: desktop boot & render')
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(30000)
  wire(page)
  await page.goto(URL_DEMO, { waitUntil: 'load' })
  await page.evaluate(DIFF_LIB)
  await page.waitForFunction(() => window.__inkwaterTest && window.__inkwaterTest.ready, null, { timeout: 15000 })

  const f0 = await page.evaluate(() => window.__inkwaterTest.frames)
  const advancing = await page.waitForFunction((n) => window.__inkwaterTest.frames > n + 10, f0, { timeout: 10000 })
    .then(() => true).catch(() => false)
  const f1 = await page.evaluate(() => window.__inkwaterTest.frames)
  ok('boots: __inkwaterTest ready and rAF advancing', advancing, `frames ${f0} -> ${f1}`)

  console.log('inkwaterqwen4check: drops & sink')
  await page.evaluate(() => window.__inkwaterTest.reset())
  await page.waitForTimeout(2200) // the dropper cycles unattended (nextAuto = 1.2 s)
  const autoDrops = await page.evaluate(() => window.__inkwaterTest.drops())
  ok('drops: the dropper cycles on its own', autoDrops >= 1, `dropCount=${autoDrops}`)
  const manual = await page.evaluate(() => {
    window.__inkwaterTest.reset()
    const before = window.__inkwaterTest.drops()
    window.__inkwaterTest.drop(0.42)
    window.__inkwaterTest.drop(0.58)
    return { before, after: window.__inkwaterTest.drops() }
  })
  ok('drops: drop(x) releases drops', manual.after === manual.before + 2, JSON.stringify(manual))
  await page.waitForTimeout(1500)
  const s1 = await page.evaluate(() => window.__inkwaterTest.inkStats())
  ok('drops: injected ink raises coverage off zero', s1.coverage > 0.002, `coverage=${s1.coverage} meanDye=${s1.meanDye.toFixed(3)}`)
  await page.waitForTimeout(4000)
  const s2 = await page.evaluate(() => window.__inkwaterTest.inkStats())
  ok('sink: plumes sink — centroidY climbs over 4 s of sim',
    s2.centroidY > s1.centroidY + 0.02 && s2.coverage > 0.002,
    `centroidY ${s1.centroidY.toFixed(3)} -> ${s2.centroidY.toFixed(3)}, coverage=${s2.coverage.toFixed(3)}`)
  await page.screenshot({ path: resolve(shotsDir, 'inkwaterqwen4-hero.png') })

  console.log('inkwaterqwen4check: stir moves the dye (differential pixel diff)')
  // Two drops near mid-tank, given time to fall, sink and SETTLE — the stir
  // must hit where the ink is, at real-drag strength (the pointer path passes
  // ~11 grid cells per fast move event; stirAt scales by the hook's 2.2 amount).
  // The settle keeps the ambient baseline quiet: a fresh plume is in its most
  // active phase and its own sinking would drown the stir signal. The auto-
  // dropper is silenced for the same reason (auto(false)): its 3.6–6.0 s cycle
  // lands an un-timed fresh drop inside the measurement windows — that was the
  // ambient spike (0.006 → 0.009) that ate the 5x margin run-to-run. With the
  // dropper muted the 6 s settle quiets the baseline to ~0.0003, but a settled
  // haze gives the stir too little concentrated dye to move (stirred collapsed
  // to 0.0096 < the 0.01 vacuity floor at 14 bursts) — hence 24 bursts below.
  await page.evaluate(() => {
    window.__inkwaterTest.reset()
    window.__inkwaterTest.auto(false)
    window.__inkwaterTest.drop(0.44)
    window.__inkwaterTest.drop(0.56)
  })
  await page.waitForTimeout(6000)
  // Baseline: same window, no stir (sinking plumes, ripples, motes).
  await page.evaluate((b) => window.__store('base0', b), TANK_BAND)
  await page.waitForTimeout(2000)
  await page.evaluate((b) => window.__store('base1', b), TANK_BAND)
  const ambient = await page.evaluate(() => window.__diff('base0', 'base1'))
  // Stir: shear across the plume — alternating sign by height around the LIVE
  // centroid (inkStats), re-injected through the window. A real stir is
  // rotational (a spoon sweeping back and forth); projection eats divergent
  // stirs and keeps the rolling motion, so the sign alternates by HEIGHT, not
  // by call. Probed (2026-12-11): with the dropper muted and the settle at 4 s
  // the centroid sits ~0.15-0.2, so a fixed ys misses the plume — aim at the
  // live centroid and give 24 bursts for margin over the 5x threshold (the
  // stirred signal scales with burst count; the 2 s ambient baseline does not).
  const cy = await page.evaluate(() => window.__inkwaterTest.inkStats().centroidY)
  await page.evaluate(async (args) => {
    const [b, c] = args
    window.__store('stir0', b)
    const ys = [Math.max(0.05, c - 0.08), c, Math.min(0.95, c + 0.08)], sgn = [9, -9, 9]
    for (let burst = 0; burst < 24; burst++) {
      for (let h = 0; h < 3; h++) {
        window.__inkwaterTest.stir(0.5, ys[h], sgn[h], 0.6)
      }
      await new Promise(r => setTimeout(r, 160))
    }
    await new Promise(r => setTimeout(r, 400)) // stir window ~2.6 s (baseline 2.0 s)
  }, [TANK_BAND, cy])
  await page.evaluate((b) => window.__store('stir1', b), TANK_BAND)
  const stirred = await page.evaluate(() => window.__diff('stir0', 'stir1'))
  ok('stir: stirring moves the dye far beyond ambient drift',
    stirred > 0 && ambient >= 0 && stirred >= Math.max(5 * ambient, 0.01),
    `stirred=${stirred} ambient=${ambient} (tank band)`)
  await page.screenshot({ path: resolve(shotsDir, 'inkwaterqwen4-stirred.png') })

  console.log('inkwaterqwen4check: reset & mute')
  const rst = await page.evaluate(() => {
    const m0 = window.__inkwaterTest.muted
    const m1 = window.__inkwaterTest.mute()
    window.__inkwaterTest.mute() // back to the original state
    window.__inkwaterTest.reset()
    const s = window.__inkwaterTest.inkStats()
    return { m0, m1, coverage: s.coverage, drops: window.__inkwaterTest.drops() }
  })
  ok('reset: the tank empties and the counter clears',
    rst.coverage === 0 && rst.drops === 0, JSON.stringify(rst))
  ok('mute: mute() toggles the muted flag', rst.m1 === !rst.m0, `muted ${rst.m0} -> ${rst.m1}`)
  await page.close()

  console.log('inkwaterqwen4check: phone portrait (touch)')
  const ph = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
  ph.setDefaultTimeout(30000)
  wire(ph)
  await ph.goto(URL_DEMO, { waitUntil: 'load' })
  await ph.waitForFunction(() => window.__inkwaterTest && window.__inkwaterTest.ready, null, { timeout: 15000 })
  await ph.evaluate(() => window.__inkwaterTest.reset())
  await ph.waitForTimeout(400)
  // A real touchscreen tap on the water: the pointerdown path injects a wisp.
  const tapAt = await ph.evaluate(() => {
    const c = document.getElementById('c')
    const r = c.getBoundingClientRect()
    return { x: r.width * 0.5, y: r.height * 0.55 } // mid-tank, below the waterline
  })
  await ph.touchscreen.tap(tapAt.x, tapAt.y)
  await ph.waitForTimeout(1600)
  const pStats = await ph.evaluate(() => window.__inkwaterTest.inkStats())
  ok('phone: a touchscreen tap on the water injects ink', pStats.coverage > 0.001,
    `coverage=${pStats.coverage.toFixed(4)} centroidY=${pStats.centroidY.toFixed(3)}`)
  await ph.screenshot({ path: resolve(shotsDir, 'inkwaterqwen4-portrait.png') })
  await ph.close()

  ok('boots: zero page/console errors across both viewports', pageErrors.length === 0,
    pageErrors.slice(0, 3).join(' | '))
} finally {
  await browser.close()
}

console.log(`\ninkwaterqwen4check: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)