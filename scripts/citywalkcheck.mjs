// citywalkcheck — self-verifying harness for public/demos/citywalk-qwen4.html
// (CITY WALK: first-person dusk stroll through a European old town in boiling
// pen-and-ink line art on paper).
//
// Proves five things:
//   1. DEMO LAW — single self-contained HTML, zero external libs/assets,
//                 100vh + 100dvh sizing, credits.js + feedback.js loaded,
//                 honest Qwen4 + opencode credit, linked in
//                 public/demos/index.html, inventoried in public/demos/README.md,
//                 and absent from src/config/games.js.
//   2. BOOTS    — canvas 2D + __citywalkTest ready, rAF advancing, zero page
//                 or console errors.
//   3. PIXELS   — ink coverage on paper at a pinned pose (line art, not blank
//                 paper, not a black slab), and the walk actually moves the
//                 world (dist advances and ink keeps being drawn).
//   4. INTERACT — setSpeed walks, hold stops, look pans yaw/pitch, tap scatters
//                 perched pigeons into flight.
//   5. PHONE    — 390x844 mobile portrait boots clean, paints, zero errors,
//                 and keeps #hud clear of #credits-tag.
//
// Usage: DEV_PORT=5176 npm run citywalkcheck

import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, requireDevServer, relayNoise, opt } from './lib/harness.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const port = opt(args, '--port', process.env.DEV_PORT || '5173')
const shotsDir = resolve(ROOT, opt(args, '--shots', 'scripts/.shots/citywalk'))
mkdirSync(shotsDir, { recursive: true })

const BASE = `http://localhost:${port}/retrogames/demos/`
const URL_DEMO = BASE + 'citywalk-qwen4.html'

let pass = 0, fail = 0
function ok(name, cond, detail = '') {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + name + (detail ? '  — ' + detail : ''))
  if (cond) pass++; else fail++
}

/* ---------------- 1. Static Demo Law Checks ---------------- */
console.log('citywalkcheck: demo law')
const demoPath = resolve(ROOT, 'public/demos/citywalk-qwen4.html')
const idxPath = resolve(ROOT, 'public/demos/index.html')
const readmePath = resolve(ROOT, 'public/demos/README.md')
const gamesPath = resolve(ROOT, 'src/config/games.js')

ok('law: public/demos/citywalk-qwen4.html exists', existsSync(demoPath))
const html = readFileSync(demoPath, 'utf8')
const idxHtml = readFileSync(idxPath, 'utf8')
const readmeMd = readFileSync(readmePath, 'utf8')
const gamesJs = readFileSync(gamesPath, 'utf8')

const extLinks = html.match(/(src|href)\s*=\s*["']https?:\/\//gi) || []
ok('law: self-contained (zero external http(s) URLs)', extLinks.length === 0, extLinks.join(', '))
ok('law: zero external engine libraries', !/three(\.min)?\.js|babylon|regl|twgl|pixi/i.test(html))
ok('law: carries visible-viewport 100dvh alongside 100vh', /height:\s*100vh;\s*height:\s*100dvh/.test(html))
ok('law: loads credits.js and feedback.js relatively',
  /<script src="credits\.js"><\/script>/.test(html) && /<script src="feedback\.js"><\/script>/.test(html))
ok('law: declares honest Qwen4 + opencode credit',
  /model:\s*'Qwen4 35B-A3B oQ4e \(MTP\)'/.test(html) && /where:\s*'via opencode'/.test(html) && !/Gemini|GPT|Claude/.test(html))
ok('law: not registered in src/config/games.js', !/path:\s*['"][^'"]*citywalk/i.test(gamesJs))
ok('law: index.html carries card id="citywalk-qwen4", href wiring, and DEMO_INDEX entry',
  /<a class="card" id="citywalk-qwen4"/.test(idxHtml) &&
  /getElementById\('citywalk-qwen4'\)\.href\s*=\s*base\s*\+\s*'citywalk-qwen4\.html'/.test(idxHtml) &&
  /el:\s*'citywalk-qwen4'/.test(idxHtml))
ok('law: public/demos/README.md inventories citywalk-qwen4.html (CITY WALK)',
  /citywalk-qwen4\.html/.test(readmeMd) && /## citywalk-qwen4\.html engine notes/.test(readmeMd))

/* ---------------- Browser Harness ---------------- */
await requireDevServer(BASE)
const browser = await launch()
const pageErrors = []

try {
  console.log('citywalkcheck: desktop boot & render')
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
  await page.waitForFunction(() => window.__citywalkTest && window.__citywalkTest.ready, null, { timeout: 15000 })

  const f0 = await page.evaluate(() => window.__citywalkTest.frames())
  const advancing = await page.waitForFunction((n) => window.__citywalkTest.frames() > n + 10, f0, { timeout: 10000 })
    .then(() => true).catch(() => false)
  const f1 = await page.evaluate(() => window.__citywalkTest.frames())
  ok('boots: __citywalkTest ready and rAF advancing', advancing, `frames ${f0} -> ${f1}`)

  // Pin a deterministic pose for the hero pixel audit
  await page.evaluate(() => window.__citywalkTest.setPose({ dist: 20, yaw: 0, pitch: 0.03, speed: 0 }))
  await page.waitForTimeout(120)
  await page.screenshot({ path: resolve(shotsDir, 'citywalk-hero.png') })
  const ink = await page.evaluate(() => window.__citywalkTest.ink())
  ok('pixels: ink coverage on paper at pinned pose (line art, not blank)',
    ink > 0.01 && ink < 0.3, `ink=${ink}`)

  // Leave attract first: attract pins the stroll speed every frame
  await page.evaluate(() => window.__citywalkTest.start())
  await page.waitForTimeout(120)

  // The walk moves the world: speed up, distance advances, ink keeps drawing
  await page.evaluate(() => window.__citywalkTest.setSpeed(1.6))
  const d0 = await page.evaluate(() => window.__citywalkTest.pose().dist)
  await page.waitForTimeout(900)
  const d1 = await page.evaluate(() => window.__citywalkTest.pose().dist)
  const ink2 = await page.evaluate(() => window.__citywalkTest.ink())
  ok('interact: setSpeed walks the street', d1 - d0 > 0.8, `dist ${d0.toFixed(2)} -> ${d1.toFixed(2)}`)
  ok('pixels: ink keeps being drawn while walking', ink2 > 0.01 && ink2 < 0.3, `ink=${ink2}`)

  // Hold stops the stroll
  await page.evaluate(() => window.__citywalkTest.hold(true))
  await page.waitForTimeout(900)
  const stopped = await page.evaluate(() => window.__citywalkTest.pose().speed)
  ok('interact: hold stops the walk', stopped < 0.15, `speed=${stopped}`)
  await page.evaluate(() => window.__citywalkTest.hold(false))

  // Drag-look (hook-driven) pans yaw/pitch
  await page.evaluate(() => window.__citywalkTest.look(0.42, 0.14))
  await page.waitForTimeout(1600)   // yaw eases in slowly, like a head turn
  const pose = await page.evaluate(() => window.__citywalkTest.pose())
  ok('interact: look pans camera yaw and pitch',
    pose.yaw > 0.2 && pose.pitch > 0.08, `yaw=${pose.yaw} pitch=${pose.pitch}`)

  // Tap scatters perched pigeons into flight
  await page.evaluate(() => window.__citywalkTest.setPose({ dist: 8, yaw: 0, pitch: 0.02, speed: 0 }))
  await page.waitForTimeout(200)
  const preFly = await page.evaluate(() => window.__citywalkTest.pigeons().filter(p => p.st === 'fly').length)
  const scattered = await page.evaluate(() => window.__citywalkTest.tap())
  const postFly = await page.evaluate(() => window.__citywalkTest.pigeons().filter(p => p.st === 'fly').length)
  ok('interact: tap scatters perched pigeons into flight',
    scattered >= 1 && postFly > preFly, `scattered=${scattered}, fly ${preFly} -> ${postFly}`)
  await page.screenshot({ path: resolve(shotsDir, 'citywalk-scatter.png') })

  ok('desktop: zero page or console errors', pageErrors.length === 0, pageErrors[0] || '0 errors')
  await page.close()

  /* ---------------- 5. Phone 390x844 Viewport ---------------- */
  console.log('citywalkcheck: phone 390x844')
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
  await pPage.waitForFunction(() => window.__citywalkTest && window.__citywalkTest.ready, null, { timeout: 15000 })
  await pPage.evaluate(() => window.__citywalkTest.setPose({ dist: 14, yaw: 0, pitch: 0.05, speed: 0 }))
  await pPage.waitForTimeout(120)
  await pPage.screenshot({ path: resolve(shotsDir, 'citywalk-phone.png') })

  const phoneInk = await pPage.evaluate(() => window.__citywalkTest.ink())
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
  ok('phone: boots with zero errors, paints ink, #hud stays clear of #credits-tag',
    pErrs.length === 0 && phoneInk > 0.01 && !phoneHud.miss && (phoneHud.ox <= 0 || phoneHud.oy <= 0) && phoneHud.hudTop >= 0 && phoneHud.hudBot <= phoneHud.vh,
    pErrs[0] || `ink=${phoneInk} ox=${phoneHud.ox?.toFixed(1)} oy=${phoneHud.oy?.toFixed(1)}`)
  await phoneCtx.close()
} finally {
  await browser.close()
}

console.log(`\ncitywalkcheck: ${pass}/${pass + fail} passed${fail ? ` (${fail} FAILED)` : ' — ALL GREEN'} — shots in ${shotsDir}`)
process.exit(fail ? 1 : 0)
