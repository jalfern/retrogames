// xmastreatscheck — self-verifying harness for public/demos/xmas-treats.html (#5887).
//
// Proves the treats demo:
//   1. LAW    — self-contained single file; no network assets; not in games.js; card wired in demos index.
//   2. BOOT   — hook ready, rAF advancing, zero page errors.
//   3. SCENE  — phone-first layout actually paints: glass baubles in the swag band, warm wood on the
//               table band, cream plate, paper moon (pixel counts, not eyeballs).
//   4. TAP    — bauble rings (tapped set + sparks + halo pixels change); cookie wobbles (crumbs +
//               plate pixels change); all six → round counter + warm pulse; reset() clears.
//   5. PARALLAX — held drag shifts table band against sky band, both directions stay covered.
//
// Deterministic levers: tapOrnament(i) / tapCookie(i) / tap(x,y) / reset() / holdDrag(x,y) /
// releaseDrag() / mute(m) on __xmastreatsTest.

import { spawn } from 'node:child_process'
import { guardChrome } from './chromecleanup.mjs'
import { inflateSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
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
const file = resolve(ROOT, opt('--file', 'public/demos/xmas-treats.html'))
const PORT = opt('--port', '9385')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const VIEW = { width: 390, height: 844 } // phone-first: the layout this demo is built for

const results = []
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); if (!asJson) console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`) }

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
function count(img, x0, y0, x1, y1, pred) {
  let n = 0
  for (let y = Math.round(y0); y < y1; y += 2) for (let x = Math.round(x0); x < x1; x += 2) {
    const [r, g, b] = px(img, x, y)
    if (pred(r, g, b)) n++
  }
  return n * 4
}
function movedPixels(a, b, x0, y0, x1, y1) {
  let n = 0
  for (let y = Math.round(y0); y < y1; y += 2) for (let x = Math.round(x0); x < x1; x += 2) {
    const p = px(a, x, y), q = px(b, x, y)
    if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > 40) n++
  }
  return n * 4
}

async function main() {
  const src = readFileSync(file, 'utf8')
  const external = src.match(/(src|href)\s*=\s*["']https?:\/\//g) || []
  ok('self-contained single file (no external scripts/links)', external.length === 0, external.join(' '))
  ok('exposes __xmastreatsTest DEV hook', /__xmastreatsTest/.test(src))
  ok('no network assets', !/fetch\(|XMLHttpRequest|new Image\(|new Audio\(/.test(src))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('not registered in games.js (demos law)', !/xmas-treats/i.test(reg))
  const index = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
  ok('card wired in the demos index', /xmas-treats/.test(index))

  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/xmastreatscheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/xmastreatscheck-profile`)
  let browser
  for (let i = 0; i < 40 && !browser; i++) {
    await new Promise(r => setTimeout(r, 500))
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`) } catch { /* retry */ }
  }
  if (!browser) { chrome.kill(); console.error('cannot reach headless Chrome over CDP'); process.exit(1) }

  let ctx = null
  try {
    ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    const errs = []
    // feedback.js (#1262) probes the relay at load; from a file:// origin that
    // CORS rejection is benign noise, not a demo fault — same filter as
    // xmaspresentscheck/snowglobecheck.
    const relayNoise = (t, loc) => t.includes('retrogames.jalfern.workers.dev') ||
      (loc && String(loc.url || '').startsWith('https://retrogames.jalfern.workers.dev/'))
    page.on('pageerror', e => { if (!relayNoise(e.message)) errs.push('pageerror: ' + e.message) })
    page.on('console', m => {
      if (m.type() === 'error' && !relayNoise(m.text(), m.location()) && !/favicon/i.test(m.text())) errs.push('console: ' + m.text().split('\n')[0])
    })
    await page.goto('file://' + file, { waitUntil: 'load' })

    let ready = true
    try { await page.waitForFunction(() => window.__xmastreatsTest && window.__xmastreatsTest.ready, null, { timeout: 20000 }) }
    catch { ready = false }
    ok('boots: hook ready, zero page errors', ready && errs.length === 0, errs[0])

    if (ready) {
      await page.waitForTimeout(1500)
      const frames1 = await page.evaluate(() => window.__xmastreatsTest.frames)
      await page.waitForTimeout(1000)
      const frames2 = await page.evaluate(() => window.__xmastreatsTest.frames)
      ok('rAF advancing (frames advance)', frames2 > frames1 + 6, `${frames1} → ${frames2}`)

      // --- the scene paints: baubles, wood, plate, moon ---
      const shot = decodePng(await page.screenshot())
      const W = shot.w, H = shot.h
      const baubles = count(shot, 0, H * 0.17, W, H * 0.34, (r, g, b) => Math.max(r, g, b) > 140 && Math.max(r, g, b) - Math.min(r, g, b) > 60)
      const wood = count(shot, 0, H * 0.72, W, H * 0.90, (r, g, b) => r > 90 && r > g + 20 && g > b + 8)
      const plate = count(shot, W * 0.14, H * 0.70, W * 0.76, H * 0.87, (r, g, b) => r > 200 && g > 190 && b > 150)
      const moon = count(shot, W * 0.68, H * 0.05, W * 0.95, H * 0.19, (r, g, b) => r > 200 && g > 188 && b > 155 && b < r)
      ok('glass baubles paint the swag band', baubles > 200, `${baubles} px`)
      ok('warm wood paints the table band', wood > 400, `${wood} px`)
      ok('cream plate paints under the cookies', plate > 300, `${plate} px`)
      ok('paper moon paints top-right', moon > 40, `${moon} px`)

      // --- tap a bauble: tapped set climbs, sparks fly, swag band pixels change ---
      const beforeTap = decodePng(await page.screenshot())
      await page.evaluate(() => window.__xmastreatsTest.tapOrnament(0))
      await page.waitForTimeout(350)
      const st1 = await page.evaluate(() => window.__xmastreatsTest.state())
      const afterTap = decodePng(await page.screenshot())
      const baubleMoved = movedPixels(beforeTap, afterTap, 0, H * 0.15, W, H * 0.36)
      ok('tap rings a bauble: tapped 1 + sparks + halo/glint pixels move',
        st1.tapped === 1 && st1.particles > 0 && baubleMoved > 100,
        `tapped=${st1.tapped} particles=${st1.particles} moved=${baubleMoved}`)

      // --- tap a cookie: crumbs burst, plate pixels change ---
      const beforeCookie = decodePng(await page.screenshot())
      await page.evaluate(() => window.__xmastreatsTest.tapCookie(2))
      await page.waitForTimeout(300)
      const st2 = await page.evaluate(() => window.__xmastreatsTest.state())
      const afterCookie = decodePng(await page.screenshot())
      const cookieMoved = movedPixels(beforeCookie, afterCookie, W * 0.14, H * 0.68, W * 0.78, H * 0.90)
      ok('tap wobbles a cookie: crumbs + plate pixels move',
        st2.particles > 0 && cookieMoved > 100,
        `particles=${st2.particles} moved=${cookieMoved}`)

      // --- round: ring all six → counter + warm pulse; reset clears ---
      await page.evaluate(() => { const T = window.__xmastreatsTest; for (let i = 1; i < 6; i++) T.tapOrnament(i) })
      await page.waitForTimeout(500)
      const fin = await page.evaluate(() => window.__xmastreatsTest.state())
      ok('round complete: six tapped + rounds 1 + warm pulse',
        fin.tapped === 6 && fin.rounds === 1 && fin.warmPulse > 0,
        `tapped=${fin.tapped} rounds=${fin.rounds} warm=${fin.warmPulse}`)
      await page.evaluate(() => window.__xmastreatsTest.reset())
      await page.waitForTimeout(400)
      const back = await page.evaluate(() => window.__xmastreatsTest.state())
      ok('reset untaps every bauble', back.tapped === 0 && back.rounds === 0,
        `tapped=${back.tapped} rounds=${back.rounds}`)

      // --- parallax: held drag shifts the table band against the sky band ---
      const base = decodePng(await page.screenshot())
      await page.evaluate(() => window.__xmastreatsTest.holdDrag(9, -5))
      await page.waitForTimeout(400)
      const dragged = decodePng(await page.screenshot())
      const tableMoved = movedPixels(base, dragged, 0, H * 0.66, W, H * 0.98)
      ok('held drag shifts table band (parallax 0.8)', tableMoved > 300, `${tableMoved} px changed`)
      // the baked layers carry a margin: at full drag the wood must still reach both edges
      const leftEdge = count(dragged, 0, H * 0.75, 4, H * 0.90, (r, g, b) => r > 90 && r > g + 20 && g > b + 8)
      ok('positive drag: wood still covers the left edge', leftEdge > 40, `${leftEdge} px`)
      await page.evaluate(() => window.__xmastreatsTest.releaseDrag())
      await page.evaluate(() => window.__xmastreatsTest.holdDrag(-9, 5))
      await page.waitForTimeout(400)
      const draggedNeg = decodePng(await page.screenshot())
      const negMoved = movedPixels(base, draggedNeg, 0, H * 0.66, W, H * 0.98)
      const rightEdge = count(draggedNeg, W - 5, H * 0.75, W, H * 0.90, (r, g, b) => r > 90 && r > g + 20 && g > b + 8)
      ok('negative drag shifts the other way, edges stay covered', negMoved > 300 && rightEdge > 40,
        `moved=${negMoved} rightEdge=${rightEdge} px`)
      await page.evaluate(() => window.__xmastreatsTest.releaseDrag())

      // --- mute lever ---
      await page.evaluate(() => window.__xmastreatsTest.mute(true))
      const muted = await page.evaluate(() => window.__xmastreatsTest.state().muted)
      ok('mute lever flips', muted === true, `muted=${muted}`)

      ok('zero page errors across the whole run', errs.length === 0, errs[0])
    }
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
