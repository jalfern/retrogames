// snowviaductcheck — self-verifying harness for public/demos/snowviaduct-inkling.html (#6171).
//
// Proves the steam-train viaduct demo:
//   1. BOOTS  — ready hook, rAF advancing, zero page errors (desktop + phone viewports)
//   2. RULES  — scene grades from pixels:
//     · sky top dark indigo (not washed out)
//     · warm dusk glow at the ridge crest (r > b, not grey and not blue)
//     · stone deck band grey-tan (not bright, not saturated blue)
//     · valley band warmer at the base than at the top (two-tone)
//     · foreground snow bright (not dark)
//   3. INTERACT — whistle() fires a burst (whistles increments, smoke spawns);
//                setLook() eases the look target; setHeld(true) brakes the train;
//                reset() returns the sim to its start state
//   4. LAW — self-contained single file; not registered in games.js; no arcade links
//
// No bundled-asset downloads; headless Chrome via CDP. Deterministic levers:
// whistle() / setLook() / setHeld() / reset().

import { spawn } from 'node:child_process'
import { guardChrome } from './chromecleanup.mjs'
import { inflateSync } from 'node:zlib'
import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright-core')) } catch {
  console.error('playwright-core is not installed. Run `npm install` first.')
  process.exit(1)
}

const args = process.argv.slice(2)
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d }
const asJson = args.includes('--json')
const file = resolve(ROOT, opt('--file', 'public/demos/snowviaduct-inkling.html'))
const PORT = opt('--port', '9383')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const VIEW = { width: 960, height: 600 }

const results = []
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); if (!asJson) console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`) }

// minimal PNG decode (8-bit RGBA, non-interlaced)
function decodePng(buf) {
  let p = 8, w = 0, h = 0, colorType = 6, idat = []
  while (p < buf.length) {
    const len = buf.readUInt32BE(p)
    const type = buf.toString('ascii', p + 4, p + 8)
    if (type === 'IHDR') { w = buf.readUInt32BE(p + 8); h = buf.readUInt32BE(p + 12); colorType = buf[p + 17] }
    if (type === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len))
    p += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat))
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : 1
  const stride = w * bpp
  const out = Buffer.alloc(h * stride)
  let rp = 0
  for (let y = 0; y < h; y++) {
    const ft = raw[rp++]
    for (let x = 0; x < stride; x++) {
      const v = raw[rp++]
      const a = x >= bpp ? out[y * stride + x - bpp] : 0
      const b = y > 0 ? out[(y - 1) * stride + x] : 0
      const c = (x >= bpp && y > 0) ? out[(y - 1) * stride + x - bpp] : 0
      let r
      switch (ft) {
        case 0: r = v; break
        case 1: r = v + a; break
        case 2: r = v + b; break
        case 3: r = v + ((a + b) >> 1); break
        case 4: {
          const pp = a + b - c
          const pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c)
          r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)
          break
        }
        default: r = v
      }
      out[y * stride + x] = r & 255
    }
  }
  return { w, h, bpp, px: out }
}

const px = (img, x, y) => { const i = (y * img.w + x) * img.bpp; return [img.px[i], img.px[i + 1], img.px[i + 2]] }
function meanRGB(img, x0, y0, x1, y1) {
  let r = 0, g = 0, b = 0, n = 0
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
    const p = px(img, x, y); r += p[0]; g += p[1]; b += p[2]; n++
  }
  return [r / n, g / n, b / n]
}

async function launch() {
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/snowviaductcheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/snowviaductcheck-profile`)
  let browser
  for (let i = 0; i < 40 && !browser; i++) {
    await new Promise(r => setTimeout(r, 500))
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`) } catch { /* retry */ }
  }
  return { chrome, cleanup, browser }
}

async function main() {
  const src = readFileSync(file, 'utf8')
  const external = src.match(/(src|href)\s*=\s*["']https?:\/\//g) || []
  ok('self-contained single file (no external scripts/links)', external.length === 0, external.join(' '))
  ok('exposes __snowviaductTest DEV hook', /__snowviaductTest/.test(src))
  ok('no network assets', !/fetch\(|XMLHttpRequest|new Image\(|new Audio\(/.test(src))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('not registered in games.js (demos law)', !/snowviaduct|snowviaduct-inkling/i.test(reg))
  ok('credits declared (DEMO_CREDITS)', /DEMO_CREDITS\s*=/.test(src))

  const { chrome, cleanup, browser } = await launch()
  if (!browser) { chrome.kill(); console.error('cannot reach headless Chrome over CDP'); process.exit(1) }

  let ctx = null
  try {
    ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    const errs = []
    page.on('pageerror', e => errs.push('pageerror: ' + e.message))
    page.on('console', m => {
      if (m.type() !== 'error') return
      const text = m.text().split('\n')[0]
      const locUrl = (m.location && m.location().url) || ''
      if (/workers\.dev\/status/.test(text) || /retrogames\.jalfern\.workers\.dev\//.test(locUrl)) return // feedback.js status probe (offline in headless)
      errs.push('console: ' + text)
    })
    await page.goto('file://' + file, { waitUntil: 'load' })

    let ready = true
    try { await page.waitForFunction(() => window.__snowviaductTest && window.__snowviaductTest.ready, null, { timeout: 20000 }) }
    catch { ready = false }
    ok('boots: hook ready, zero page errors', ready && errs.length === 0, errs[0])

    if (ready) {
      await page.waitForTimeout(2200)
      const frames1 = await page.evaluate(() => window.__snowviaductTest.frames)
      await page.waitForTimeout(1200)
      const frames2 = await page.evaluate(() => window.__snowviaductTest.frames)
      const fps = (frames2 - frames1) / 1.2
      ok('rAF advancing (frames advance)', frames2 > frames1 + 6, `${frames1} → ${frames2} (~${fps.toFixed(0)} fps)`)

      // smoke is trailing (continuous flow) and the snowflake field is mounted
      const smoke = await page.evaluate(() => window.__snowviaductTest.smokeCount)
      const flakes = await page.evaluate(() => window.__snowviaductTest.flakes)
      ok('train smoke trails and snow is mounted', smoke > 0 && flakes >= 100, `smoke ${smoke}, flakes ${flakes}`)

      const img = decodePng(await page.screenshot())
      const W = img.w, H = img.h
      // design space centred; sky top dark indigo
      const sky = meanRGB(img, Math.round(W * 0.44), 6, Math.round(W * 0.56), Math.round(H * 0.06))
      ok('sky top dark indigo (not washed out)', sky[0] < 70 && sky[2] > sky[0] + 12, `rgb(${sky.map(v => v.toFixed(0)).join(',')})`)

      // warm glow at the ridge crest: amber (r high, b low-ish);
      // the crest sits ~z=330-400 design (screen ~0.36-0.46H) — sample just below it
      const glow = meanRGB(img, Math.round(W * 0.44), Math.round(H * 0.375), Math.round(W * 0.62), Math.round(H * 0.47))
      ok('warm dusk glow at ridge crest (not grey, not blue)', glow[0] > 130 && glow[0] > glow[2] + 24, `rgb(${glow.map(v => v.toFixed(0)).join(',')})`)

      // stone deck band grey-tan
      const deck = meanRGB(img, Math.round(W * 0.44), Math.round(H * 0.575), Math.round(W * 0.56), Math.round(H * 0.61))
      ok('deck band grey-tan (not bright, not blue)', deck[0] > 90 && deck[0] < 190 && deck[2] < deck[0] && !(deck[1] > deck[0] + 40), `rgb(${deck.map(v => v.toFixed(0)).join(',')})`)

      // valley band warmer toward its base (two-tone)
      const valleyTop = meanRGB(img, Math.round(W * 0.44), Math.round(H * 0.70), Math.round(W * 0.56), Math.round(H * 0.735))
      const valleyBase = meanRGB(img, Math.round(W * 0.44), Math.round(H * 0.78), Math.round(W * 0.56), Math.round(H * 0.825))
      ok('valley band warms toward the base (two-tone)', valleyBase[0] > valleyTop[0] - 2 && valleyBase[0] > valleyBase[2] + 8, `top rgb(${valleyTop.map(v => v.toFixed(0)).join(',')}) bottom rgb(${valleyBase.map(v => v.toFixed(0)).join(',')})`)

      // foreground snow bright (not dark)
      const fg = meanRGB(img, Math.round(W * 0.40), Math.round(H * 0.88), Math.round(W * 0.60), Math.round(H * 0.94))
      ok('foreground snow bright', fg[0] > 160 && fg[2] > 130, `rgb(${fg.map(v => v.toFixed(0)).join(',')})`)

      // interaction: whistle bursts the stack, setLook eases, setHeld brakes, reset returns
      const whistlesBefore = await page.evaluate(() => window.__snowviaductTest.whistles)
      const smokeBefore = await page.evaluate(() => window.__snowviaductTest.smokeCount)
      await page.evaluate(() => window.__snowviaductTest.whistle())
      const whistlesAfter = await page.evaluate(() => window.__snowviaductTest.whistles)
      const smokeAfter = await page.evaluate(() => window.__snowviaductTest.smokeCount)
      ok('whistle: counter increments + burst of smoke spawns', whistlesAfter === whistlesBefore + 1 && smokeAfter > smokeBefore, `whistles ${whistlesBefore}→${whistlesAfter}, smoke ${smokeBefore}→${smokeAfter}`)

      const lookBefore = await page.evaluate(() => window.__snowviaductTest.lookTarget)
      await page.evaluate(() => window.__snowviaductTest.setLook(1))
      const lookSet = await page.evaluate(() => window.__snowviaductTest.lookTarget)
      await page.waitForTimeout(900)
      const lookEased = await page.evaluate(() => window.__snowviaductTest.look)
      ok('setLook: look target set and eases toward it', lookSet === 1 && lookEased > 0.85 && lookBefore <= 1, `target ${lookBefore}→${lookSet}, eased ${lookEased.toFixed(2)}`)

      const speedBefore = await page.evaluate(() => window.__snowviaductTest.trainSpeed)
      await page.evaluate(() => window.__snowviaductTest.setHeld(true))
      await page.waitForTimeout(2200)
      const speedHeld = await page.evaluate(() => window.__snowviaductTest.trainSpeed)
      ok('setHeld(true): brakes the train', speedHeld < speedBefore * 0.5, `speed ${speedBefore.toFixed(1)} → ${speedHeld.toFixed(1)}`)

      await page.evaluate(() => window.__snowviaductTest.setHeld(false))
      await page.evaluate(() => window.__snowviaductTest.reset())
      const trainX = await page.evaluate(() => window.__snowviaductTest.trainX)
      const whistles = await page.evaluate(() => window.__snowviaductTest.whistles)
      ok('reset: sim returns to its start state', trainX <= 21 && whistles === 0, `trainX ${trainX.toFixed(1)}, whistles ${whistles}`)
    }

    // phone viewport (390 x 844): boots zero errors + scene ready
    let phoneOk = true
    const phoneErrs = []
    const p2 = await ctx.newPage()
    p2.on('pageerror', e => phoneErrs.push('pageerror: ' + e.message))
    p2.on('console', m => {
      if (m.type() !== 'error') return
      const text = m.text().split('\n')[0]
      const locUrl = (m.location && m.location().url) || ''
      if (/workers\.dev\/status/.test(text) || /retrogames\.jalfern\.workers\.dev\//.test(locUrl)) return
      phoneErrs.push('console: ' + text)
    })
    await p2.setViewportSize({ width: 390, height: 844 })
    await p2.goto('file://' + file, { waitUntil: 'load' })
    try { await p2.waitForFunction(() => window.__snowviaductTest && window.__snowviaductTest.ready, null, { timeout: 20000 }) }
    catch { phoneOk = false }
    ok('phone viewport: boots zero errors', ready && phoneOk && phoneErrs.length === 0, phoneErrs.join(' | '))
    await p2.close()
  } finally {
    if (ctx) { try { await ctx.close() } catch {} }
    try { await browser.close() } catch {}
    try { await cleanup() } catch {}
  }

  const failures = results.filter(r => !r.pass)
  console.log('')
  if (asJson) {
    console.log(JSON.stringify({ ok: failures.length === 0, results }, null, 2))
  } else {
    console.log(failures.length === 0 ? `ALL ${results.length} CHECKS PASS (${file.split('/').pop()})` : `${failures.length} FAILING CHECKS (${file.split('/').pop()})`)
  }
  process.exit(failures.length === 0 ? 0 : 1)
}

main().catch(e => { console.error(e); process.exit(2) })
