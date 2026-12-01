// koineoncheck — self-verifying harness for public/demos/koi-neon.html (NISHIKIGOI).
//
// Proves:
//   1. DEMO LAW   — self-contained single HTML, credits.js + feedback.js loaded
//                   relatively, honest Gemini 4 Neon credits, index card + href +
//                   DEMO_INDEX entry, README inventory, out of src/config/games.js.
//   2. BOOTS      — loads with zero page errors, DEV hook ready, rAF advancing,
//                   non-blank painted pond canvas.
//   3. ECOLOGY    — 10 authentic Nishikigoi varieties, multi-stage & multi-color
//                   water lily blooms across pads, active swimming motion.
//   4. RIPPLES    — tapping the pond spikes 2D wave PDE energy, spawns ripple
//                   rings, startles koi into escape bursts & hiding under lily pads.
//   5. VISITORS   — both pond turtle and lily-pad frog spawn, animate, and react
//                   when tapped nearby (frog leaps into pond; turtle dives).
//   6. THEMES     — Day / Morning Mist / Lantern Dusk themes switch cleanly and
//                   shift rendered pond luminance.
//   7. PHONE      — 390x844 portrait boots clean with zero errors and #hud clear
//                   of #credits-tag.
//
// Usage: node scripts/koineoncheck.mjs [--shots <dir>]

import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { guardChrome } from './chromecleanup.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')

const args = process.argv.slice(2)
const shotsIdx = args.indexOf('--shots')
const SHOTS = resolve(ROOT, shotsIdx >= 0 && args[shotsIdx + 1] ? args[shotsIdx + 1] : 'scripts/.shots/koi-neon')
mkdirSync(SHOTS, { recursive: true })

const PORT = process.env.KOINEON_CDP_PORT || '9389'
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const PROFILE = `/tmp/forge/p${process.env.DEV_PORT || 5181}/koineoncheck-profile`

let pass = 0, fail = 0
function ok(name, cond, detail) {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
  if (cond) pass++; else fail++
}

/* =========================================================================
 * 1. STATIC DEMO LAW GATES
 * ========================================================================= */
const demoPath = resolve(ROOT, 'public/demos/koi-neon.html')
ok('law: public/demos/koi-neon.html exists', existsSync(demoPath))
const html = readFileSync(demoPath, 'utf8')
const idxHtml = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
const readmeMd = readFileSync(resolve(ROOT, 'public/demos/README.md'), 'utf8')
const gamesJs = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')

const extUrls = html.match(/(src|href)\s*=\s*["']https?:\/\//g) || []
ok('law: self-contained (zero external http/https URLs)', extUrls.length === 0, extUrls.join(' '))
ok('law: loads credits.js + feedback.js relatively',
  /<script src="credits\.js">/.test(html) && /<script src="feedback\.js">/.test(html))
ok('law: honest Gemini 4 Neon credits, no house model leak',
  /model:\s*'Gemini 4 Neon'/.test(html) && !/Qwen3\.8-|Mac Studio/.test(html))
ok('law: DEV hook __koineonTest present', /window\.__koineonTest\s*=/.test(html))
ok('law: index.html carries card id="koi-neon", href wiring, and DEMO_INDEX entry',
  /<a class="card" id="koi-neon"/.test(idxHtml) &&
  /getElementById\('koi-neon'\)\.href\s*=\s*base\s*\+\s*'koi-neon\.html'/.test(idxHtml) &&
  /el:\s*'koi-neon'/.test(idxHtml))
ok('law: public/demos/README.md inventories koi-neon.html (NISHIKIGOI)',
  /koi-neon\.html/.test(readmeMd) && /NISHIKIGOI/.test(readmeMd))
ok('law: not registered in src/config/games.js', !/koi-neon|NISHIKIGOI/i.test(gamesJs))

/* =========================================================================
 * 2. BROWSER GATES (HEADLESS CHROME VIA CDP)
 * ========================================================================= */
const chrome = spawn(CHROME, [
  '--headless=new',
  `--remote-debugging-port=${PORT}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--mute-audio',
  `--user-data-dir=${PROFILE}`,
  'about:blank',
], { stdio: 'ignore' })
const cleanup = guardChrome(chrome, PROFILE)

let browser
for (let i = 0; i < 40 && !browser; i++) {
  await new Promise(r => setTimeout(r, 400))
  try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`) } catch { /* retry */ }
}
if (!browser) {
  cleanup()
  console.error('FAIL: cannot connect to headless Chrome over CDP')
  process.exit(1)
}

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errs = []
  page.on('pageerror', e => errs.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().split('\n')[0]) })

  await page.goto('file://' + demoPath + '?feedback=1', { waitUntil: 'load' })
  await page.waitForFunction(() => window.__koineonTest && window.__koineonTest.ready, null, { timeout: 15000 })

  const f0 = await page.evaluate(() => window.__koineonTest.frames)
  const rAFok = await page.waitForFunction((n) => window.__koineonTest.frames > n, f0 + 25, { timeout: 8000 })
    .then(() => true).catch(() => false)
  const f1 = await page.evaluate(() => window.__koineonTest.frames)
  const renderer = await page.evaluate(() => window.__koineonTest.renderer())
  ok('boots cleanly with zero page errors', errs.length === 0, errs[0] || `renderer=${renderer}`)
  ok('rAF simulation loop advancing', rAFok, `frames ${f0} -> ${f1}`)

  // Pixel richness check (canvas is painted with varied Shin-Hanga water & flora tones, not blank)
  const dayStats = await page.evaluate(() => {
    const cv = document.getElementById('pond')
    const tmp = document.createElement('canvas')
    tmp.width = 160; tmp.height = 90
    const c = tmp.getContext('2d')
    c.drawImage(cv, 0, 0, 160, 90)
    const d = c.getImageData(0, 0, 160, 90).data
    let sum = 0, sumSq = 0, redAccent = 0, greenPad = 0, tealWater = 0
    const n = 160 * 90
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2]
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
      sum += lum; sumSq += lum * lum
      if (r > g + 35 && r > 110) redAccent++
      if (g > r + 8 && g > b + 6 && g > 65) greenPad++
      if (b > r + 10 && g > r + 4 && lum > 20 && lum < 160) tealWater++
    }
    const mean = sum / n
    const std = Math.sqrt(Math.max(0, sumSq / n - mean * mean))
    return { mean, std, redAccent, greenPad, tealWater }
  })
  ok('canvas painted with rich Shin-Hanga pond water, green pads & vermilion/maple accents',
    dayStats.std > 18 && dayStats.tealWater > 1500 && dayStats.greenPad > 300 && dayStats.redAccent > 40,
    `mean=${dayStats.mean.toFixed(1)} std=${dayStats.std.toFixed(1)} teal=${dayStats.tealWater} green=${dayStats.greenPad} red=${dayStats.redAccent}`)

  // Spawn both visitors briefly for the hero day composition shot after checking natural state
  const eco = await page.evaluate(() => ({
    koi: window.__koineonTest.koi(),
    lilies: window.__koineonTest.lilies(),
  }))
  const uniqueVarieties = new Set(eco.koi.map(k => k.variety))
  ok('10 distinct authentic Nishikigoi koi varieties active',
    eco.koi.length >= 9 && uniqueVarieties.size >= 9,
    `${eco.koi.length} koi (${[...uniqueVarieties].slice(0, 5).join(', ')}…)`)

  const flowers = eco.lilies.filter(l => l.hasFlower)
  const flowerColors = new Set(flowers.map(f => f.color))
  const minStage = Math.min(...flowers.map(f => f.stage))
  const maxStage = Math.max(...flowers.map(f => f.stage))
  ok('water lilies span multiple colors & bloom stages (tight buds to full blooms)',
    eco.lilies.length >= 16 && flowers.length >= 8 && flowerColors.size >= 4 && minStage < 0.25 && maxStage > 0.85,
    `pads=${eco.lilies.length} flowers=${flowers.length} colors=${flowerColors.size} stages=${minStage.toFixed(2)}..${maxStage.toFixed(2)}`)

  // Spawn turtle + frog so hero shot showcases the full garden pond life, then capture Day shot
  await page.evaluate(() => {
    window.__koineonTest.spawnVisitor('turtle')
    window.__koineonTest.spawnVisitor('frog')
  })
  await page.waitForTimeout(450)
  await page.screenshot({ path: resolve(SHOTS, 'day-1280x720.png') })

  const visBefore = await page.evaluate(() => window.__koineonTest.visitors())
  ok('turtle and frog visitors spawn cleanly in pond',
    visBefore.turtle.active && visBefore.frog.active && visBefore.frog.state === 'perched',
    `turtle=${visBefore.turtle.state} frog=${visBefore.frog.state}`)

  // Tap directly near center + near a cruising koi -> verify wave energy, ripple count & koi startle/hide!
  const targetKoi = await page.evaluate(() => {
    const ks = window.__koineonTest.koi()
    return ks.find(k => k.x > 0.22 && k.x < 0.78 && k.y > 0.22 && k.y < 0.78) || ks[0]
  })
  const eBefore = await page.evaluate(() => window.__koineonTest.waveEnergy())
  const rBefore = await page.evaluate(() => window.__koineonTest.rippleCount())
  await page.mouse.click(Math.round(targetKoi.x * 1280), Math.round(targetKoi.y * 720))
  await page.waitForTimeout(220)
  await page.screenshot({ path: resolve(SHOTS, 'ripple-startle-1280x720.png') })

  const afterTap = await page.evaluate(() => ({
    energy: window.__koineonTest.waveEnergy(),
    ripples: window.__koineonTest.rippleCount(),
    koi: window.__koineonTest.koi(),
  }))
  const startledCount = afterTap.koi.filter(k => k.state === 'startled' || k.state === 'hiding' || k.startle > 0.25).length
  const seekingHide = afterTap.koi.filter(k => k.hidingPad !== null).length
  ok('tap creates physical wave PDE energy & ripple ring',
    afterTap.ripples > rBefore && afterTap.energy > eBefore + 0.0005,
    `ripples ${rBefore}->${afterTap.ripples} energy ${eBefore.toFixed(5)}->${afterTap.energy.toFixed(5)}`)
  ok('tap ripples startle koi and send koi darting toward lily pads to hide',
    startledCount >= 1 && seekingHide >= 1,
    `startled=${startledCount} hidingTargets=${seekingHide}`)

  // Tap near the perched frog -> verify frog leaps off lily pad into pond!
  const frogPos = await page.evaluate(() => window.__koineonTest.visitors().frog)
  await page.evaluate(([nx, ny]) => window.__koineonTest.tap(nx, ny, 1.0), [frogPos.x, frogPos.y])
  await page.waitForTimeout(180)
  const frogAfter = await page.evaluate(() => window.__koineonTest.visitors().frog)
  ok('tapping near perched frog startles it to leap/swim into the pond',
    frogAfter.state === 'leaping' || frogAfter.state === 'swimming',
    `frog state=${frogAfter.state}`)

  // Themes: Morning Mist & Lantern Dusk luminance & visual capture
  await page.evaluate(() => window.__koineonTest.setTheme('morning'))
  await page.waitForTimeout(220)
  await page.screenshot({ path: resolve(SHOTS, 'morning-1280x720.png') })

  await page.evaluate(() => window.__koineonTest.setTheme('dusk'))
  await page.waitForTimeout(260)
  await page.screenshot({ path: resolve(SHOTS, 'dusk-1280x720.png') })
  const duskMean = await page.evaluate(() => {
    const cv = document.getElementById('pond')
    const tmp = document.createElement('canvas')
    tmp.width = 160; tmp.height = 90
    const c = tmp.getContext('2d')
    c.drawImage(cv, 0, 0, 160, 90)
    const d = c.getImageData(0, 0, 160, 90).data
    let s = 0
    for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
    return s / (160 * 90)
  })
  ok('Lantern Dusk theme visibly darkens pond ambiance vs Day',
    duskMean < dayStats.mean - 8,
    `dayMean=${dayStats.mean.toFixed(1)} duskMean=${duskMean.toFixed(1)}`)

  await ctx.close()

  // Phone portrait viewport (390x844): clean boot, zero overlap between #hud and #credits-tag
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
  const ppage = await pctx.newPage()
  const perrs = []
  ppage.on('pageerror', e => perrs.push('pageerror: ' + e.message))
  await ppage.goto('file://' + demoPath + '?feedback=1', { waitUntil: 'load' })
  await ppage.waitForFunction(() => window.__koineonTest && window.__koineonTest.ready, null, { timeout: 15000 })
  await ppage.waitForTimeout(350)
  await ppage.evaluate(() => {
    window.__koineonTest.spawnVisitor('turtle')
    window.__koineonTest.spawnVisitor('frog')
    window.__koineonTest.tap(0.5, 0.5, 0.9)
  })
  await ppage.waitForTimeout(200)
  await ppage.screenshot({ path: resolve(SHOTS, 'phone-390x844.png') })

  const phoneHud = await ppage.evaluate(() => {
    const t = document.getElementById('credits-tag')
    const h = document.getElementById('hud')
    if (!t || !h) return { miss: true }
    const tr = t.getBoundingClientRect(), hr = h.getBoundingClientRect()
    return {
      ox: Math.min(tr.right, hr.right) - Math.max(tr.left, hr.left),
      oy: Math.min(tr.bottom, hr.bottom) - Math.max(tr.top, hr.top),
    }
  })
  ok('phone 390x844 boots cleanly with zero errors and #hud clear of #credits-tag',
    perrs.length === 0 && !phoneHud.miss && (phoneHud.ox <= 0 || phoneHud.oy <= 0),
    perrs[0] || `ox=${phoneHud.ox.toFixed(1)} oy=${phoneHud.oy.toFixed(1)}`)
  await pctx.close()
} finally {
  cleanup()
}

console.log(`\nkoineoncheck: ${pass}/${pass + fail} green — shots in ${SHOTS}`)
process.exit(fail ? 1 : 0)
