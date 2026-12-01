// cranescheck — self-verifying harness for public/demos/cranes.html (ORIZURU:
// interactive 3D origami crane workshop + living fluttering flock in WebGL2).
//
// Proves five things:
//   1. DEMO LAW — single self-contained HTML, zero external libraries/URLs,
//                 100dvh visible viewport, honest Gemini 4 Neon + Antigravity CLI
//                 credits, linked in public/demos/index.html, inventoried in
//                 public/demos/README.md, absent from src/config/games.js.
//   2. BOOTS    — index card href resolves, WebGL2 canvas + __cranesTest ready,
//                 rAF advancing, zero page/console/HTTP errors, BUILT BY GEMINI.
//   3. ORIGAMI  — all 9 fold stages emit valid finite 3D meshes, real pointer
//                 drag on the crease handle advances foldProgress & snaps to the
//                 next step, Space / Fold button completes steps, and finishing
//                 Step 9 launches a new crane off the mat into the room flock.
//   4. FLOCK & PIXELS — newly launched crane climbs, moves & flaps its wings,
//                 all cranes remain inside workshop bounds, rendered pixels show
//                 warm shoji + indigo mat + colored washi, and pixels change
//                 distinctly across fold steps, paper colors, and camera views.
//   5. PHONE    — 390x844 mobile portrait boots with zero errors, #hud clears
//                 #credits-tag, and #workshop-bar sits cleanly above both.
//
// Usage: DEV_PORT=5183 npm run cranescheck

import { readFileSync, existsSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, requireDevServer, relayNoise, opt } from './lib/harness.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const port = opt(args, '--port', process.env.DEV_PORT || '5183')
const shotsDir = resolve(ROOT, opt(args, '--shots', 'scripts/.shots/cranes'))
const BASE = `http://localhost:${port}/retrogames/demos/`
const URL_DEMO = BASE + 'cranes.html'

let pass = 0, fail = 0
function ok(name, cond, detail = '') {
  const tag = cond ? '  ok  ' : '  FAIL'
  console.log(`${tag} ${name}${!cond && detail ? ' — ' + detail : ''}`)
  if (cond) pass++; else fail++
}

/* ---------------- 1. Static Demo Law Checks ---------------- */
console.log('cranes: demo law')
const demoPath = resolve(ROOT, 'public/demos/cranes.html')
const idxPath = resolve(ROOT, 'public/demos/index.html')
const readmePath = resolve(ROOT, 'public/demos/README.md')
const gamesPath = resolve(ROOT, 'src/config/games.js')

ok('law: cranes.html exists', existsSync(demoPath))
const html = readFileSync(demoPath, 'utf8')
const idxHtml = readFileSync(idxPath, 'utf8')
const readmeMd = readFileSync(readmePath, 'utf8')
const gamesJs = readFileSync(gamesPath, 'utf8')

const extLinks = html.match(/(src|href)\s*=\s*["']https?:\/\//gi) || []
ok('law: zero external scripts or asset URLs', extLinks.length === 0, extLinks.join(', '))
ok('law: zero Three.js / Babylon / external engine imports', !/three(\.min)?\.js|babylon|regl|twgl/i.test(html))
ok('law: carries visible-viewport 100dvh alongside 100vh',
  /height:\s*100vh;\s*height:\s*100dvh/.test(html))
ok('law: loads credits.js and feedback.js relatively',
  /<script src="credits\.js"><\/script>/.test(html) && /<script src="feedback\.js"><\/script>/.test(html))
ok('law: declares honest Gemini 4 Neon + Antigravity CLI builder credit',
  /model:\s*'Gemini 4 Neon'/.test(html) && /where:\s*'via Antigravity CLI'/.test(html) && !/Qwen/.test(html))
ok('law: exposes __cranesTest DEV hook', /window\.__cranesTest\s*=/.test(html))
ok('law: not registered in src/config/games.js', !/\bcranes\b|ORIZURU/i.test(gamesJs))
ok('law: index.html carries card id="cranes", href wiring, and DEMO_INDEX entry',
  /<a class="card" id="cranes"/.test(idxHtml) &&
  /getElementById\('cranes'\)\.href\s*=/.test(idxHtml) &&
  /el:\s*'cranes'/.test(idxHtml))
ok('law: public/demos/README.md inventories cranes.html (ORIZURU)',
  /cranes\.html/.test(readmeMd) && /ORIZURU/.test(readmeMd))

/* ---------------- Browser Harness ---------------- */
mkdirSync(shotsDir, { recursive: true })
await requireDevServer(BASE)
const browser = await launch()
const pageErrors = []

async function canvasSample(page) {
  return page.evaluate(() => {
    const c = document.getElementById('gl')
    const tmp = document.createElement('canvas')
    const W = 96, H = 54
    tmp.width = W; tmp.height = H
    const ctx = tmp.getContext('2d')
    ctx.drawImage(c, 0, 0, W, H)
    const d = ctx.getImageData(0, 0, W, H).data
    let sumR = 0, sumG = 0, sumB = 0, nonZero = 0
    let hash = 2166136261 >>> 0
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2]
      sumR += r; sumG += g; sumB += b
      if (r + g + b > 12) nonZero++
      hash = Math.imul(hash ^ (r >> 3), 16777619) >>> 0
      hash = Math.imul(hash ^ (g >> 3), 16777619) >>> 0
      hash = Math.imul(hash ^ (b >> 3), 16777619) >>> 0
    }
    const n = W * H
    return {
      meanR: +(sumR / n).toFixed(1),
      meanG: +(sumG / n).toFixed(1),
      meanB: +(sumB / n).toFixed(1),
      nonZeroFrac: +(nonZero / n).toFixed(3),
      hash: hash.toString(16),
    }
  })
}

try {
  console.log('cranes: boots & index card')
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  page.setDefaultTimeout(25000)
  page.on('pageerror', e => pageErrors.push('pageerror: ' + e.message))
  page.on('response', r => {
    if (r.status() >= 400 && !/\/favicon\.ico(\?|$)/.test(r.url()) && !relayNoise(null, { url: r.url() })) {
      pageErrors.push(`http ${r.status()}: ${r.url()}`)
    }
  })
  page.on('console', m => {
    if (m.type() !== 'error' || relayNoise(m.text())) return
    if (/Failed to load resource: the server responded with a status of 404/.test(m.text())) return
    pageErrors.push('console: ' + m.text())
  })
  page.on('requestfailed', r => {
    if (!relayNoise(null, { url: r.url() }) && !/favicon/i.test(r.url())) pageErrors.push('404: ' + r.url())
  })

  await page.goto(BASE + 'index.html', { waitUntil: 'load' })
  const cardHref = await page.evaluate(() => {
    const el = document.getElementById('cranes')
    return el ? el.href : null
  })
  ok('index: #cranes card has live clickable href', !!cardHref && cardHref.endsWith('cranes.html'), String(cardHref))

  await page.goto(URL_DEMO, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__cranesTest && window.__cranesTest.ready && window.__cranesTest.frames > 5)

  const f0 = await page.evaluate(() => window.__cranesTest.frames)
  await page.waitForFunction(k => window.__cranesTest.frames >= k, f0 + 18)
  const boot = await page.evaluate(() => ({
    st: window.__cranesTest.state(),
    creditsTag: (document.getElementById('credits-tag') || {}).textContent || '',
  }))
  ok('boots: ready + rAF advancing', boot.st && (await page.evaluate(() => window.__cranesTest.frames)) >= f0 + 18)
  ok('boots: credits tag says BUILT BY GEMINI', /BUILT BY GEMINI/.test(boot.creditsTag), boot.creditsTag)
  ok('boots: starts on Step 1 with workshop room & ambient cranes',
    boot.st.step === 0 && boot.st.totalSteps === 9 && boot.st.roomVerts > 500 && boot.st.flyingCount >= 2,
    `step=${boot.st.step} roomVerts=${boot.st.roomVerts} flying=${boot.st.flyingCount}`)

  const pxBoot = await canvasSample(page)
  ok('pixels: WebGL2 workshop scene painted (warm non-blank image)',
    pxBoot.nonZeroFrac > 0.95 && pxBoot.meanR > 50 && pxBoot.meanG > 40,
    JSON.stringify(pxBoot))
  await page.screenshot({ path: resolve(shotsDir, '01-step1-square.png') })

  /* ---------------- 3. Origami Geometry & Interactive Folding ---------------- */
  console.log('cranes: origami folding & drag-to-fold')
  const audit = await page.evaluate(() => window.__cranesTest.audit())
  ok('origami: all 9 fold stages produce finite 3D geometry (0 NaNs)',
    audit.steps === 9 && audit.nanCount === 0 && audit.allStepsRenderGeometry,
    JSON.stringify(audit))

  // Real pointer drag on the active fold handle to fold Step 1 -> Step 2!
  const hs = await page.evaluate(() => window.__cranesTest.handleScreenPos())
  ok('origami: active crease handle projects on screen',
    !!hs && hs.s.x > 40 && hs.s.x < 1240 && hs.s.y > 40 && hs.s.y < 680,
    JSON.stringify(hs))
  if (hs) {
    await page.mouse.move(hs.n.x, hs.n.y)
    await page.mouse.down()
    const midX = hs.n.x + (hs.e.x - hs.n.x) * 0.65
    const midY = hs.n.y + (hs.e.y - hs.n.y) * 0.65
    await page.mouse.move(midX, midY, { steps: 10 })
    const midProgress = await page.evaluate(() => window.__cranesTest.state().foldProgress)
    ok('origami: dragging crease handle smoothly bends 3D paper', midProgress > 0.35, `foldProgress=${midProgress}`)
    await page.mouse.up()
    await page.waitForFunction(() => window.__cranesTest.state().step === 1, { timeout: 6000 })
    ok('origami: releasing past threshold snaps & advances to Step 2',
      (await page.evaluate(() => window.__cranesTest.state().step)) === 1)
  }

  // Spacebar advances Step 2 -> Step 3 and unlocks audio
  await page.keyboard.press('Space')
  await page.waitForFunction(() => window.__cranesTest.state().step === 2, { timeout: 6000 })
  ok('origami: Space key advances fold step and unlocks audio',
    await page.evaluate(() => {
      const s = window.__cranesTest.state()
      return s.step === 2 && s.audioUnlocked === true
    }))

  // Capture mid-fold & standing crane stages + verify pixel differences
  await page.evaluate(() => window.__cranesTest.setStep(3, 0.55))
  const pxKite = await canvasSample(page)
  await page.screenshot({ path: resolve(shotsDir, '02-step4-kite.png') })

  await page.evaluate(() => window.__cranesTest.setStep(7, 0.65))
  await page.screenshot({ path: resolve(shotsDir, '03-step8-head.png') })

  await page.evaluate(() => window.__cranesTest.setStep(8, 0.92))
  const pxSpread = await canvasSample(page)
  await page.screenshot({ path: resolve(shotsDir, '04-step9-spread.png') })

  ok('pixels: folding visibly transforms rendered paper geometry',
    pxBoot.hash !== pxKite.hash && pxKite.hash !== pxSpread.hash,
    `boot=${pxBoot.hash} kite=${pxKite.hash} spread=${pxSpread.hash}`)

  // Paper color swap check (Vermilion vs Indigo)
  await page.evaluate(() => window.__cranesTest.setPaper(1))
  const pxIndigo = await canvasSample(page)
  ok('pixels: switching washi paper color visibly updates crane pixels',
    pxIndigo.hash !== pxSpread.hash,
    `vermilion=${pxSpread.hash} indigo=${pxIndigo.hash}`)

  /* ---------------- 4. Crane Awakening & Living Flock ---------------- */
  console.log('cranes: awakening & living flock')
  const beforeFlock = await page.evaluate(() => window.__cranesTest.state())
  await page.evaluate(() => window.__cranesTest.completeCrane())
  const afterLaunch = await page.evaluate(() => window.__cranesTest.state())
  ok('flock: completing Step 9 increments foldedCount and launches crane into room',
    afterLaunch.foldedCount === beforeFlock.foldedCount + 1 &&
    afterLaunch.flyingCount === beforeFlock.flyingCount + 1 &&
    afterLaunch.step === 0,
    `folded=${beforeFlock.foldedCount}->${afterLaunch.foldedCount} flying=${beforeFlock.flyingCount}->${afterLaunch.flyingCount}`)

  // Launch 2 more cranes of different colors so the room flock is rich and vibrant!
  await page.evaluate(() => {
    window.__cranesTest.setPaper(2)
    window.__cranesTest.completeCrane()
    window.__cranesTest.setPaper(4)
    window.__cranesTest.completeCrane()
  })

  // Switch to room view and let the flock flutter for ~45 frames
  await page.evaluate(() => window.__cranesTest.setCameraMode('room'))
  const cSnap0 = await page.evaluate(() => window.__cranesTest.state().cranes)
  const fFlock = await page.evaluate(() => window.__cranesTest.frames)
  await page.waitForFunction(k => window.__cranesTest.frames >= k, fFlock + 45)
  const cSnap1 = await page.evaluate(() => window.__cranesTest.state().cranes)
  const movedCranes = cSnap1.filter((c, i) => {
    const prev = cSnap0[i]
    if (!prev) return false
    const dist = Math.hypot(c.pos[0] - prev.pos[0], c.pos[1] - prev.pos[1], c.pos[2] - prev.pos[2])
    const flapDelta = Math.abs(c.flapPhase - prev.flapPhase)
    return dist > 0.15 && flapDelta > 0.5
  })
  ok('flock: living cranes visibly fly through the room and beat their wings',
    movedCranes.length >= 3,
    `${movedCranes.length}/${cSnap1.length} cranes flew & flapped`)

  const auditFlock = await page.evaluate(() => window.__cranesTest.audit())
  ok('flock: all flying cranes remain inside sunlit workshop bounds', auditFlock.inBounds)

  const pxRoom = await canvasSample(page)
  ok('camera: ROOM view renders distinct workshop panorama', pxRoom.hash !== pxIndigo.hash)
  await page.screenshot({ path: resolve(shotsDir, '05-room-flock.png') })

  // Mute toggle works cleanly
  await page.click('#audio-btn')
  ok('audio: mute pill toggles muted state',
    (await page.evaluate(() => window.__cranesTest.state().muted)) === true)

  /* ---------------- 5. Mobile Phone 390x844 Layout ---------------- */
  console.log('cranes: mobile portrait 390x844')
  const pCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const phone = await pCtx.newPage()
  const pErrs = []
  phone.on('pageerror', e => pErrs.push(e.message))
  await phone.goto(URL_DEMO + '?feedback=1', { waitUntil: 'load' })
  await phone.waitForFunction(() => !!window.__cranesTest && window.__cranesTest.ready && window.__cranesTest.frames > 15)
  const layout = await phone.evaluate(() => {
    const hud = document.getElementById('hud').getBoundingClientRect()
    const tag = document.getElementById('credits-tag').getBoundingClientRect()
    const fb = document.getElementById('dfeedback-tag') ? document.getElementById('dfeedback-tag').getBoundingClientRect() : null
    const bar = document.getElementById('workshop-bar').getBoundingClientRect()
    const oxHT = Math.min(hud.right, tag.right) - Math.max(hud.left, tag.left)
    const oyHT = Math.min(hud.bottom, tag.bottom) - Math.max(hud.top, tag.top)
    const barClearHud = bar.bottom <= hud.top + 2
    const barClearTag = bar.bottom <= tag.top + 2
    const barClearFb = !fb || bar.bottom <= fb.top + 2
    const barFitsW = bar.left >= 0 && bar.right <= window.innerWidth + 1
    return { oxHT, oyHT, barClearHud, barClearTag, barClearFb, barFitsW }
  })
  ok('phone 390x844: boots with zero errors', pErrs.length === 0, pErrs[0])
  ok('phone 390x844: #hud clear of #credits-tag', layout.oxHT <= 0 || layout.oyHT <= 0, JSON.stringify(layout))
  ok('phone 390x844: #workshop-bar fits width and sits clear above #hud, #credits-tag, and #dfeedback-tag',
    layout.barFitsW && layout.barClearHud && layout.barClearTag && layout.barClearFb, JSON.stringify(layout))
  await phone.screenshot({ path: resolve(shotsDir, '06-phone-390x844.png') })
  await pCtx.close()

  ok('zero page/console/HTTP errors during entire run', pageErrors.length === 0, pageErrors.join(' | '))
} finally {
  await browser.close()
}

console.log(`\ncranescheck: ${pass}/${pass + fail} green${fail ? ` (${fail} FAILED)` : ''} — shots in ${shotsDir}`)
process.exit(fail ? 1 : 0)
