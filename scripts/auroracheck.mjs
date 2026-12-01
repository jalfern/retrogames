// auroracheck — self-verifying harness for public/demos/aurora.html (AURORA:
// northern lights over a frozen lake — rippling aurora curtains, ice reflection,
// etched skaters' trails, and tap-to-ripple light).
//
// Proves five things:
//   1. DEMO LAW — single self-contained HTML, zero external libs/assets,
//                 100vh + 100dvh sizing, credits.js + feedback.js loaded,
//                 honest Gemini 4 Neon + Antigravity CLI credit, linked in
//                 public/demos/index.html, inventoried in public/demos/README.md,
//                 and absent from src/config/games.js.
//   2. BOOTS    — WebGL2 canvas + __auroraTest ready, rAF advancing, zero page
//                 or console errors, skate-trail etching map populated.
//   3. PIXELS   — arctic night sky with vivid emerald/cyan/violet aurora
//                 curtains above the horizon, real-time aurora reflection in
//                 the frozen lake below, and crisp high-contrast skaters' trails
//                 etched into the foreground ice.
//   4. INTERACT — real pointer tap sends a geomagnetic ripple through the
//                 aurora and measurably brightens both the sky and lake
//                 reflection; pointer drag pans yaw/pitch; audio pill toggles.
//   5. PHONE    — 390x844 mobile portrait boots clean, paints, zero errors,
//                 and keeps #hud clear of #credits-tag.
//
// Usage: DEV_PORT=5182 npm run auroracheck

import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, requireDevServer, relayNoise, opt } from './lib/harness.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const port = opt(args, '--port', process.env.DEV_PORT || '5173')
const shotsDir = resolve(ROOT, opt(args, '--shots', 'scripts/.shots/aurora'))
mkdirSync(shotsDir, { recursive: true })

const BASE = `http://localhost:${port}/retrogames/demos/`
const URL_DEMO = BASE + 'aurora.html'

let pass = 0, fail = 0
function ok(name, cond, detail = '') {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + name + (detail ? '  — ' + detail : ''))
  if (cond) pass++; else fail++
}

/* ---------------- 1. Static Demo Law Checks ---------------- */
console.log('auroracheck: demo law')
const demoPath = resolve(ROOT, 'public/demos/aurora.html')
const idxPath = resolve(ROOT, 'public/demos/index.html')
const readmePath = resolve(ROOT, 'public/demos/README.md')
const gamesPath = resolve(ROOT, 'src/config/games.js')

ok('law: public/demos/aurora.html exists', existsSync(demoPath))
const html = readFileSync(demoPath, 'utf8')
const idxHtml = readFileSync(idxPath, 'utf8')
const readmeMd = readFileSync(readmePath, 'utf8')
const gamesJs = readFileSync(gamesPath, 'utf8')

const extLinks = html.match(/(src|href)\s*=\s*["']https?:\/\//gi) || []
ok('law: self-contained (zero external http(s) URLs)', extLinks.length === 0, extLinks.join(', '))
ok('law: zero external engine libraries', !/three(\.min)?\.js|babylon|regl|twgl/i.test(html))
ok('law: carries visible-viewport 100dvh alongside 100vh', /height:\s*100vh;\s*height:\s*100dvh/.test(html))
ok('law: loads credits.js and feedback.js relatively',
  /<script src="credits\.js"><\/script>/.test(html) && /<script src="feedback\.js"><\/script>/.test(html))
ok('law: declares honest Gemini 4 Neon + Antigravity CLI credit',
  /model:\s*'Gemini 4 Neon'/.test(html) && /where:\s*'via Antigravity CLI'/.test(html) && !/Qwen3\.8-|Mac Studio/.test(html))
ok('law: not registered in src/config/games.js', !/path:\s*['"][^'"]*aurora/i.test(gamesJs))
ok('law: index.html carries card id="aurora", href wiring, and DEMO_INDEX entry',
  /<a class="card" id="aurora"/.test(idxHtml) &&
  /getElementById\('aurora'\)\.href\s*=\s*base\s*\+\s*'aurora\.html'/.test(idxHtml) &&
  /el:\s*'aurora'/.test(idxHtml))
ok('law: public/demos/README.md inventories aurora.html (AURORA)',
  /aurora\.html/.test(readmeMd) && /## aurora\.html engine notes/.test(readmeMd))

/* ---------------- Browser Harness ---------------- */
await requireDevServer(BASE)
const browser = await launch()
const pageErrors = []

try {
  console.log('auroracheck: desktop boot & render')
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(30000)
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

  await page.goto(URL_DEMO, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__auroraTest && window.__auroraTest.ready, null, { timeout: 15000 })

  const f0 = await page.evaluate(() => window.__auroraTest.frames)
  const advancing = await page.waitForFunction((n) => window.__auroraTest.frames > n + 10, f0, { timeout: 10000 })
    .then(() => true).catch(() => false)
  const f1 = await page.evaluate(() => window.__auroraTest.frames)
  ok('boots: __auroraTest ready and rAF advancing', advancing, `frames ${f0} -> ${f1}`)

  const skate = await page.evaluate(() => window.__auroraTest.skateStats())
  ok('boots: procedural skaters-trail map generated',
    skate.figureEights >= 4 && skate.strokeCount >= 60 && skate.etchedPixels > 5000,
    `${skate.size}px, ${skate.figureEights} fig8, ${skate.strokeCount} strokes, ${skate.etchedPixels} etched px`)

  // Pin deterministic pose & time for hero pixel audit
  await page.evaluate(() => {
    window.__auroraTest.clearRipples()
    window.__auroraTest.setPose({ yaw: 0.0, pitch: 0.075 })
    window.__auroraTest.setTime(4.2)
  })
  await page.waitForTimeout(80)
  await page.screenshot({ path: resolve(shotsDir, 'aurora-hero.png') })

  // Helper: read WebGL pixels directly from canvas (preserveDrawingBuffer: true)
  const readRegionStats = (yFrac0, yFrac1, xFrac0 = 0.08, xFrac1 = 0.92) => page.evaluate(([yf0, yf1, xf0, xf1]) => {
    const cv = document.getElementById('c')
    const gl = cv.getContext('webgl2')
    const w = cv.width, h = cv.height
    const buf = new Uint8Array(w * h * 4)
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf)
    // Note: WebGL y=0 is bottom; map top-down yFrac [0..1] to WebGL row
    const x0 = Math.floor(w * xf0), x1 = Math.floor(w * xf1)
    const rowTop = Math.floor(h * (1 - yf0))
    const rowBot = Math.floor(h * (1 - yf1))
    let rSum = 0, gSum = 0, bSum = 0, n = 0
    let auroraPx = 0, brightPx = 0, edgeDiff = 0
    for (let y = Math.max(0, rowBot); y < Math.min(h, rowTop); y += 2) {
      for (let x = Math.max(0, x0); x < Math.min(w - 2, x1); x += 2) {
        const i = (y * w + x) * 4
        const r = buf[i], g = buf[i + 1], b = buf[i + 2]
        rSum += r; gSum += g; bSum += b; n++
        if (g > 65 && g > r * 1.15) auroraPx++
        const lum = 0.299 * r + 0.587 * g + 0.114 * b
        if (lum > 95) brightPx++
        const i2 = (y * w + x + 2) * 4
        const lum2 = 0.299 * buf[i2] + 0.587 * buf[i2 + 1] + 0.114 * buf[i2 + 2]
        edgeDiff += Math.abs(lum - lum2)
      }
    }
    return {
      r: rSum / Math.max(n, 1),
      g: gSum / Math.max(n, 1),
      b: bSum / Math.max(n, 1),
      lum: (0.299 * rSum + 0.587 * gSum + 0.114 * bSum) / Math.max(n, 1),
      auroraFrac: auroraPx / Math.max(n, 1),
      brightFrac: brightPx / Math.max(n, 1),
      edgeMean: edgeDiff / Math.max(n, 1),
    }
  }, [yFrac0, yFrac1, xFrac0, xFrac1])

  const skyBand = await readRegionStats(0.06, 0.44)
  const lakeBand = await readRegionStats(0.58, 0.94)
  const cornerBand = await readRegionStats(0.01, 0.08, 0.01, 0.10)

  ok('pixels: arctic night zenith corner is dark',
    cornerBand.lum < 85 && cornerBand.b >= cornerBand.r * 0.85,
    `rgb=(${cornerBand.r.toFixed(0)},${cornerBand.g.toFixed(0)},${cornerBand.b.toFixed(0)})`)
  ok('pixels: vivid emerald aurora curtains glow in upper sky',
    skyBand.auroraFrac > 0.14 && skyBand.g > skyBand.r * 1.35 && skyBand.g > 55,
    `auroraFrac=${(skyBand.auroraFrac * 100).toFixed(1)}% g=${skyBand.g.toFixed(1)} r=${skyBand.r.toFixed(1)}`)
  ok('pixels: frozen lake mirrors aurora light below horizon',
    lakeBand.auroraFrac > 0.05 && lakeBand.g > 35 && lakeBand.g > lakeBand.r * 1.2,
    `reflFrac=${(lakeBand.auroraFrac * 100).toFixed(1)}% g=${lakeBand.g.toFixed(1)} r=${lakeBand.r.toFixed(1)}`)

  /* ---------------- 4. Tap-to-Ripple & Reflection Response ---------------- */
  console.log('auroracheck: interaction (tap ripple, ice trails, drag, audio)')
  const preSky = await readRegionStats(0.10, 0.42, 0.25, 0.75)
  const preLake = await readRegionStats(0.58, 0.90, 0.25, 0.75)

  // Real pointer tap on the sky
  await page.mouse.click(640, 200)
  const ripAfterTap = await page.evaluate(() => window.__auroraTest.ripples())
  ok('interact: tap spawns an active aurora ripple', ripAfterTap.length >= 1, `count=${ripAfterTap.length}`)

  // Advance deterministic time slightly so wavefront blooms outward across curtains & reflection
  await page.evaluate(() => window.__auroraTest.setTime(4.2 + 0.48))
  await page.waitForTimeout(60)
  await page.screenshot({ path: resolve(shotsDir, 'aurora-ripple.png') })

  const postSky = await readRegionStats(0.10, 0.42, 0.25, 0.75)
  const postLake = await readRegionStats(0.58, 0.90, 0.25, 0.75)
  const skyDelta = postSky.lum - preSky.lum
  const lakeDelta = postLake.lum - preLake.lum
  ok('interact: tap ripple measurably surges aurora sky brightness',
    skyDelta > 8, `lum ${preSky.lum.toFixed(1)} -> ${postSky.lum.toFixed(1)} (Δ+${skyDelta.toFixed(1)})`)
  ok('interact: tap ripple surges reflected light on frozen lake',
    lakeDelta > 3, `lake lum ${preLake.lum.toFixed(1)} -> ${postLake.lum.toFixed(1)} (Δ+${lakeDelta.toFixed(1)})`)

  // Look down at the foreground ice to audit etched skaters' trails
  await page.evaluate(() => {
    window.__auroraTest.clearRipples()
    window.__auroraTest.setPose({ yaw: 0.0, pitch: -0.38 })
    window.__auroraTest.setTime(4.2)
  })
  await page.waitForTimeout(60)
  await page.screenshot({ path: resolve(shotsDir, 'aurora-ice-trails.png') })
  const iceClose = await readRegionStats(0.25, 0.92, 0.12, 0.88)
  ok('pixels: etched skaters trails create crisp luminous edge contrast on foreground ice',
    iceClose.edgeMean > 2.2 && iceClose.brightFrac > 0.02,
    `edgeMean=${iceClose.edgeMean.toFixed(2)} brightFrac=${(iceClose.brightFrac * 100).toFixed(1)}%`)

  // Drag-to-look pans camera yaw & pitch
  await page.evaluate(() => {
    window.__auroraTest.setPose({ yaw: 0.0, pitch: 0.075 })
    window.__auroraTest.resumeTime()
  })
  const pose0 = await page.evaluate(() => window.__auroraTest.pose())
  await page.mouse.move(640, 360)
  await page.mouse.down()
  await page.mouse.move(460, 290, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(240)
  const pose1 = await page.evaluate(() => window.__auroraTest.pose())
  ok('interact: drag-to-look updates camera yaw and pitch',
    Math.abs(pose1.yaw - pose0.yaw) > 0.18 && Math.abs(pose1.pitch - pose0.pitch) > 0.05,
    `yaw ${pose0.yaw}->${pose1.yaw}, pitch ${pose0.pitch}->${pose1.pitch}`)

  // Audio pill toggles mute cleanly
  const aud0 = await page.evaluate(() => window.__auroraTest.audio())
  await page.click('#audiohint')
  const aud1 = await page.evaluate(() => window.__auroraTest.audio())
  ok('interact: audio pill toggles sound mute state', aud0.muted !== aud1.muted, `${aud0.muted} -> ${aud1.muted}`)

  ok('desktop: zero page or console errors', pageErrors.length === 0, pageErrors[0] || '0 errors')
  await page.close()

  /* ---------------- 5. Phone 390x844 Viewport ---------------- */
  console.log('auroracheck: phone 390x844')
  const phoneCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  const pPage = await phoneCtx.newPage()
  const pErrs = []
  pPage.on('pageerror', e => pErrs.push(e.message))
  await pPage.goto(URL_DEMO, { waitUntil: 'load' })
  await pPage.waitForFunction(() => window.__auroraTest && window.__auroraTest.ready, null, { timeout: 15000 })
  await pPage.evaluate(() => {
    window.__auroraTest.setPose({ yaw: 0.0, pitch: 0.075 })
    window.__auroraTest.setTime(4.2)
  })
  await pPage.waitForTimeout(80)
  await pPage.screenshot({ path: resolve(shotsDir, 'aurora-phone.png') })

  const phoneHud = await pPage.evaluate(() => {
    const t = document.getElementById('credits-tag')
    const h = document.getElementById('hud')
    if (!t || !h) return { miss: true }
    const tr = t.getBoundingClientRect(), hr = h.getBoundingClientRect()
    return {
      miss: false,
      ox: Math.min(tr.right, hr.right) - Math.max(tr.left, hr.left),
      oy: Math.min(tr.bottom, hr.bottom) - Math.max(tr.top, hr.top),
      hudTop: hr.top,
      hudBot: hr.bottom,
      vh: window.innerHeight,
    }
  })
  ok('phone: boots with zero errors and #hud stays clear of #credits-tag',
    pErrs.length === 0 && !phoneHud.miss && (phoneHud.ox <= 0 || phoneHud.oy <= 0) && phoneHud.hudTop >= 0 && phoneHud.hudBot <= phoneHud.vh,
    pErrs[0] || `ox=${phoneHud.ox?.toFixed(1)} oy=${phoneHud.oy?.toFixed(1)}`)
  await phoneCtx.close()
} finally {
  await browser.close()
}

console.log(`\nauroracheck: ${pass}/${pass + fail} passed${fail ? ` (${fail} FAILED)` : ' — ALL GREEN'} — shots in ${shotsDir}`)
process.exit(fail ? 1 : 0)
