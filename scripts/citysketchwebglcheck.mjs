// citysketchwebglcheck — self-verifying harness for public/demos/citysketch-qwen4-webgl.html
// (CITY SKETCH · WEBGL2: a golden-hour district sketched in ink with raw WebGL2
// geometry — depth-buffered fills, screen-space ink strokes; model-test round 3, #5676).
//
// Proves six things:
//   1. DEMO LAW — single self-contained HTML, zero external libs/assets,
//                 100vh + 100dvh sizing, credits.js + feedback.js loaded,
//                 honest Qwen4 + opencode credit, linked in
//                 public/demos/index.html, inventoried in public/demos/README.md,
//                 and absent from src/config/games.js.
//   2. BOOTS    — WebGL2 canvas + __citysketchWebglTest ready, rAF advancing, zero page
//                 or console errors.
//   3. PIXELS   — ink-on-paper fraction at 1280x720 via gl.readPixels (line art, not
//                 blank, not a black slab) AND no blank bottom band: the cobbled street
//                 must keep ink in the lower quarter of the frame.
//   4. WALK     — the boulevard advances and walk(false) (release) stops it.
//   5. INTERACT — look pans yaw/pitch; tap lifts perched pigeons into flight.
//   6. PHONE    — 390x844 mobile portrait boots clean, paints, no blank bottom
//                 band, zero errors.
//
// Usage: DEV_PORT=5176 npm run citysketchwebglcheck

import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, requireDevServer, relayNoise, opt } from './lib/harness.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const port = opt(args, '--port', process.env.DEV_PORT || '5173')
const shotsDir = resolve(ROOT, opt(args, '--shots', 'scripts/.shots/citysketchwebgl'))
mkdirSync(shotsDir, { recursive: true })

const BASE = `http://localhost:${port}/retrogames/demos/`
const URL_DEMO = BASE + 'citysketch-qwen4-webgl.html'

let pass = 0, fail = 0
function ok(name, cond, detail = '') {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + name + (detail ? '  — ' + detail : ''))
  if (cond) pass++; else fail++
}

/* ---------------- DEMO LAW (file level) ---------------- */
const demoPath = resolve(ROOT, 'public/demos/citysketch-qwen4-webgl.html')
ok('law: public/demos/citysketch-qwen4-webgl.html exists', existsSync(demoPath))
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
ok('law: not registered in src/config/games.js', !/citysketch-qwen4-webgl/i.test(gamesJs))
const idxHtml = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
ok('law: index.html carries card id, href wiring, and DEMO_INDEX entry',
  /<a class="card" id="citysketch-qwen4-webgl"/.test(idxHtml) &&
  /getElementById\('citysketch-qwen4-webgl'\)\.href\s*=\s*base\s*\+\s*'citysketch-qwen4-webgl\.html'/.test(idxHtml) &&
  /el:\s*'citysketch-qwen4-webgl'/.test(idxHtml))
const readmeMd = readFileSync(resolve(ROOT, 'public/demos/README.md'), 'utf8')
ok('law: public/demos/README.md inventories citysketch-qwen4-webgl.html',
  /citysketch-qwen4-webgl\.html/.test(readmeMd) &&
  /## citysketch-qwen4-webgl\.html engine notes/.test(readmeMd))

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
try {
  console.log('citysketchwebglcheck: desktop boot & render')
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(30000)
  wire(page)
  await page.goto(URL_DEMO, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__citysketchWebglTest && window.__citysketchWebglTest.ready, null, { timeout: 15000 })

  const f0 = await page.evaluate(() => window.__citysketchWebglTest.frames())
  const advancing = await page.waitForFunction((n) => window.__citysketchWebglTest.frames() > n + 10, f0, { timeout: 10000 })
    .then(() => true).catch(() => false)
  const f1 = await page.evaluate(() => window.__citysketchWebglTest.frames())
  ok('boots: __citysketchWebglTest ready and rAF advancing', advancing, `frames ${f0} -> ${f1}`)

  // leave attract so the stroll runs, then pin a pose for the pixel audit
  await page.evaluate(() => window.__citysketchWebglTest.start())
  await page.waitForTimeout(400)
  await page.evaluate(() => window.__citysketchWebglTest.setPose({ z: 24, yaw: 0, pitch: 0.02, speed: 0 }))
  await page.waitForTimeout(250)
  await page.screenshot({ path: resolve(shotsDir, 'citysketchwebgl-hero.png') })
  const ink = await page.evaluate(() => window.__citysketchWebglTest.ink())
  ok('pixels: ink coverage on paper at pinned pose (line art, not blank)',
    ink > 0.006 && ink < 0.35, `ink=${ink}`)
  const band = await page.evaluate(() => window.__citysketchWebglTest.inkBand(0.72))
  ok('pixels: no blank bottom band — cobbles ink the lower quarter',
    band > 0.0008, `bottom-band ink=${band}`)
  const dbg = await page.evaluate(() => window.__citysketchWebglTest.dbg())
  ok('boots: real geometry on the GPU (tris + ink segments uploaded)',
    dbg.tris > 500 && dbg.segs > 900, `tris=${dbg.tris} segs=${dbg.segs} msaa=${dbg.msaa}`)

  console.log('citysketchwebglcheck: walk & interact')
  await page.evaluate(() => window.__citysketchWebglTest.setPose({ speed: 2.1 }))
  const z0 = await page.evaluate(() => window.__citysketchWebglTest.pose().z)
  await page.waitForTimeout(1200)
  const z1 = await page.evaluate(() => window.__citysketchWebglTest.pose().z)
  ok('walk: the boulevard advances', Math.abs(z1 - z0) > 1.2, `dz=${(z1 - z0).toFixed(2)}`)
  await page.evaluate(() => window.__citysketchWebglTest.walk(false))
  await page.waitForTimeout(900)
  const z2 = await page.evaluate(() => window.__citysketchWebglTest.pose().z)
  await page.waitForTimeout(600)
  const z3 = await page.evaluate(() => window.__citysketchWebglTest.pose().z)
  ok('walk: walk(false) stops the walk', Math.abs(z3 - z2) < 0.15, `dz=${(z3 - z2).toFixed(2)}`)
  await page.evaluate(() => window.__citysketchWebglTest.walk(false))

  await page.evaluate(() => window.__citysketchWebglTest.look(0.6, 0.2))
  await page.waitForTimeout(500)
  const lp = await page.evaluate(() => window.__citysketchWebglTest.pose())
  ok('interact: look pans yaw/pitch', lp.yaw > 0.3 && lp.pitch > 0.1, `yaw=${lp.yaw} pitch=${lp.pitch}`)
  await page.evaluate(() => window.__citysketchWebglTest.setPose({ yaw: 0, pitch: 0 }))
  const rose = await page.evaluate(() => window.__citysketchWebglTest.tap())
  await page.waitForTimeout(250)
  const flying = await page.evaluate(() => window.__citysketchWebglTest.pigeons().filter(p => p.st === 1).length)
  ok('interact: tap scatters perched pigeons into flight', flying > 0, `rose=${rose} flying=${flying}`)
  await page.close()

  console.log('citysketchwebglcheck: phone portrait')
  const ph = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
  ph.setDefaultTimeout(30000)
  wire(ph)
  await ph.goto(URL_DEMO, { waitUntil: 'load' })
  await ph.waitForFunction(() => window.__citysketchWebglTest && window.__citysketchWebglTest.ready, null, { timeout: 15000 })
  await ph.evaluate(() => window.__citysketchWebglTest.start())
  await ph.waitForTimeout(600)
  await ph.screenshot({ path: resolve(shotsDir, 'citysketchwebgl-portrait.png') })
  const pInk = await ph.evaluate(() => window.__citysketchWebglTest.ink())
  const pBand = await ph.evaluate(() => window.__citysketchWebglTest.inkBand(0.72))
  ok('phone: paints ink and keeps ink in the bottom band',
    pInk > 0.003 && pBand > 0.0008, `ink=${pInk} band=${pBand}`)
  await ph.close()

  ok('boots: zero page/console errors across both viewports', pageErrors.length === 0,
    pageErrors.slice(0, 3).join(' | '))
} finally {
  await browser.close()
}

console.log(`\ncitysketchwebglcheck: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
