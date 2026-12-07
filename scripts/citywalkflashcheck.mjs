// citywalkflashcheck — self-verifying harness for public/demos/citywalk-flash.html (#5278).
//
// Proves INKSTADT, the first-person line-art city walk:
//   1. LAW   — self-contained single file; no network assets; not registered in games.js.
//   2. BOOT  — hook ready, rAF advancing, zero page errors.
//   3. WALK  — setMoving(true) advances s along the loop; false stops it.
//   4. TAP   — a tap (down+up, no drag) toggles walking.
//   5. LOOK  — a drag rotates yaw; releasing while walking springs the gaze back
//              toward the direction of travel.
//   6. INK   — portrait phone: paper dominates, ink covers the frame (no blank paper),
//              foreground band carries cobbles.
//   7. LIFE  — the ink boils (boil tick advances); pedestrians stroll (world move ≥0.3 m/s).
//   8. LAND  — named landmarks appear from the right places: clock tower from the
//              boulevard, cathedral + bridge from the quay.
//
// Deterministic levers: setS(m), setPose(yaw,pitch), setMoving(b), reset().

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
const file = resolve(ROOT, opt('--file', 'public/demos/citywalk-flash.html'))
const PORT = opt('--port', '9385')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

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
const sleep = ms => new Promise(r => setTimeout(r, ms))

/* ---------- LAW (static) ---------- */
const src = readFileSync(file, 'utf8')
{
  const net = src.match(/(src|href)\s*=\s*["']https?:\/\//i)
  ok('LAW self-contained', !net, net ? 'network ref: ' + net[0] : 'no absolute src/href')
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('LAW not registered', !/citywalk/i.test(reg), 'registry clean')
  ok('LAW credits block', /DEMO_CREDITS/.test(src) && /credits\.js/.test(src))
}

;(async () => {
  const chrome = spawn(CHROME, [
    '-headless=new', `--remote-debugging-port=${PORT}`, '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--disable-gpu',
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/citywalkflashcheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/citywalkflashcheck-profile`)
  let browser = null
  for (let i = 0; i < 40 && !browser; i++) {
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`) } catch { await sleep(250) }
  }
  if (!browser) { chrome.kill(); console.error('cannot reach headless Chrome over CDP'); process.exit(1) }

  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    const errs = []
    page.on('console', m => { if (m.type() === 'error' && !/favicon|workers\.dev|CORS|Failed to load resource|net::ERR_/i.test(m.text())) errs.push(m.text()) })
    page.on('pageerror', e => { if (!/Failed to fetch|Load failed|workers\.dev|CORS/i.test(e.message)) errs.push('PAGEERROR: ' + e.message) })
    await page.goto('file://' + file, { waitUntil: 'load' })
    await sleep(1500)

    /* ---- 2 BOOT ---- */
    const ready = await page.evaluate(() => !!window.__citywalkTest && window.__citywalkTest.ready)
    const f0 = await page.evaluate(() => window.__citywalkTest.frames)
    await sleep(1200)
    const f1 = await page.evaluate(() => window.__citywalkTest.frames)
    ok('BOOT hook+rAF', ready && f1 - f0 > 20 && errs.length === 0, `frames ${f0}→${f1}, errors ${errs.length}${errs[0] ? ': ' + errs[0] : ''}`)

    /* ---- 3 WALK ---- */
    await page.evaluate(() => window.__citywalkTest.setMoving(false))
    await sleep(300)
    const sA = await page.evaluate(() => window.__citywalkTest.pose().s)
    await sleep(600)
    const sStop = await page.evaluate(() => window.__citywalkTest.pose().s)
    await page.evaluate(() => window.__citywalkTest.setMoving(true))
    await sleep(1100)
    const sB = await page.evaluate(() => window.__citywalkTest.pose().s)
    const ds = sB - sA
    ok('WALK start/stop', Math.abs(sStop - sA) < 0.05 && ds > 0.8, `stop Δ${(sStop - sA).toFixed(2)} m, walk Δ${ds.toFixed(2)} m`)

    /* ---- 4 TAP ---- */
    await page.mouse.move(640, 400); await page.mouse.down(); await sleep(60); await page.mouse.up()
    await sleep(200)
    const stopped = await page.evaluate(() => !window.__citywalkTest.pose().moving)
    await page.mouse.down(); await sleep(60); await page.mouse.up()
    await sleep(200)
    const resumed = await page.evaluate(() => window.__citywalkTest.pose().moving)
    ok('TAP toggles walking', stopped && resumed, `stop=${stopped} resume=${resumed}`)

    /* ---- 5 LOOK ---- */
    const yaw0 = await page.evaluate(() => window.__citywalkTest.pose().yaw)
    await page.mouse.move(700, 360); await page.mouse.down()
    for (let i = 0; i < 10; i++) { await page.mouse.move(700 - i * 25, 360); await sleep(16) }
    await page.mouse.up()
    const yaw1 = await page.evaluate(() => window.__citywalkTest.pose().yaw)
    let yawBack = yaw1
    for (let i = 0; i < 40; i++) {
      yawBack = await page.evaluate(() => window.__citywalkTest.pose().yaw)
      const tang = await page.evaluate(() => window.__citywalkTest.pose().tangentYaw)
      let d = yawBack - tang
      while (d > Math.PI) d -= 2 * Math.PI
      while (d < -Math.PI) d += 2 * Math.PI
      if (Math.abs(d) < 0.2) break
      await sleep(100)
    }
    let dB = yawBack - await page.evaluate(() => window.__citywalkTest.pose().tangentYaw)
    while (dB > Math.PI) dB -= 2 * Math.PI
    while (dB < -Math.PI) dB += 2 * Math.PI
    ok('LOOK drag+springback', Math.abs(yaw1 - yaw0) > 0.1 && Math.abs(dB) < 0.2, `Δyaw ${(yaw1 - yaw0).toFixed(2)} rad, back ${dB.toFixed(2)}`)

    /* ---- 8 LAND ---- */
    await page.evaluate(() => { const h = window.__citywalkTest; h.setS(32); h.setPose(h.pose().tangentYaw, 0) })
    await sleep(400)
    const lmB = await page.evaluate(() => window.__citywalkTest.landmarks())
    await page.evaluate(() => { const h = window.__citywalkTest; h.setS(224); h.setPose(h.pose().tangentYaw, 0) })
    await sleep(400)
    const lmQ = await page.evaluate(() => window.__citywalkTest.landmarks())
    await page.evaluate(() => { const h = window.__citywalkTest; h.setPose(0.1, 0.06) })
    await sleep(400)
    const lmN = await page.evaluate(() => window.__citywalkTest.landmarks())
    ok('LANDMARKS', lmB.includes('clocktower') && lmQ.includes('cathedral') && lmN.includes('bridge'),
      `blvd=${lmB.join(',')} quay=${lmQ.join(',')} north=${lmN.join(',')}`)

    /* ---- 7 LIFE ---- */
    const b0 = await page.evaluate(() => window.__citywalkTest.stats().boil)
    const p0 = await page.evaluate(() => window.__citywalkTest.pedStates())
    await sleep(1100)
    const b1 = await page.evaluate(() => window.__citywalkTest.stats().boil)
    const p1 = await page.evaluate(() => window.__citywalkTest.pedStates())
    const pedMove = Math.max(...p0.map((a, i) => Math.hypot(a.x - p1[i].x, a.z - p1[i].z)))
    ok('LIFE boil+peds', (b1 - b0) >= 3 && pedMove > 0.3, `boil +${b1 - b0}, ped moved ${pedMove.toFixed(2)} m`)

    /* ---- 6 INK (portrait) ---- */
    const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
    const page2 = await pctx.newPage()
    page2.on('pageerror', e => { if (!/Failed to fetch|Load failed|workers\.dev|CORS/i.test(e.message)) errs.push('P2: ' + e.message) })
    page2.on('console', m => { if (m.type() === 'error' && !/favicon|workers\.dev|CORS|Failed to load resource|net::ERR_/i.test(m.text())) errs.push('P2C: ' + m.text()) })
    await page2.goto('file://' + file, { waitUntil: 'load' })
    await sleep(1500)
    await page2.evaluate(() => { const h = window.__citywalkTest; h.reset(); h.setS(32); h.setPose(h.pose().tangentYaw, 0) })
    await sleep(500)
    const shot = await page2.screenshot({ type: 'png' })
    const img = decodePng(shot)
    let paper = 0, inkMid = 0, inkFg = 0, nMid = 0, nFg = 0
    const midY0 = Math.floor(img.h * 0.22), midY1 = Math.floor(img.h * 0.75)
    const fgY0 = Math.floor(img.h * 0.75), fgY1 = Math.floor(img.h * 0.92)
    for (let y = 0; y < img.h; y++) {
      for (let x = 0; x < img.w; x++) {
        const i = (y * img.w + x) * img.bpp
        const r = img.px[i], g = img.px[i + 1], b = img.px[i + 2]
        const isPaper = r > 215 && g > 205 && b > 180
        if (isPaper) paper++
        const isInk = r < 160 && g < 150 && b < 140
        if (y >= midY0 && y < midY1) { nMid++; if (isInk) inkMid++ }
        if (y >= fgY0 && y < fgY1) { nFg++; if (isInk) inkFg++ }
      }
    }
    const pPaper = paper / (img.w * img.h)
    const pMid = inkMid / nMid, pFg = inkFg / nFg
    ok('INK portrait', pPaper > 0.5 && pMid > 0.012 && pFg > 0.004 && errs.length === 0,
      `paper ${(pPaper * 100).toFixed(1)}%, mid-ink ${(pMid * 100).toFixed(2)}%, fg-ink ${(pFg * 100).toFixed(2)}%`)

    await ctx.close().catch(() => {})
    await pctx.close().catch(() => {})
  } catch (e) {
    ok('RUNTIME', false, String(e && e.message || e))
  } finally {
    await browser.close().catch(() => {})
    cleanup(); chrome.kill()
  }

  const fails = results.filter(r => !r.pass)
  if (asJson) console.log(JSON.stringify({ pass: fails.length === 0, results }))
  else console.log(`\n${results.length - fails.length}/${results.length} gates green`)
  process.exit(fails.length === 0 ? 0 : 1)
})()
