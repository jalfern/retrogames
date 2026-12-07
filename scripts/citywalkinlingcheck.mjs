// citywalkinlingcheck — self-verifying harness for public/demos/citywalk-inkling.html (#5276).
//
// Proves the line-art CITY WALK demo:
//   1. LAW   — self-contained single file; no network assets; not registered in games.js.
//   2. BOOT  — hook ready, rAF advancing, zero page errors.
//   3. WALK  — the walker walks (stride increases).
//   4. LOOK  — setLook(70) converges and actually shifts the foreground pixels.
//   5. MOON  — the dusk sky holds a warm moon + halo (pixel gate).
//   6. WINDOWS — at dusk, amber-lit windows are present (pixel gate).
//   7. PIGEONS — pecking at rest; a tap starts the fly; flying count appears.
//   8. BELL  — the campanile rings once (hook gate).
//   9. PHONE — the demo boots clean at 390x844 with the walker visible.
//
// Deterministic levers: setLook(v) pins the look offset, tap() starts the startle,
// skyWash() reports the current dusk sweep (0.40..0.80).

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
const file = resolve(ROOT, opt('--file', 'public/demos/citywalk-inkling.html'))
const PORT = opt('--port', '9384')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const VIEW = { width: 960, height: 600 }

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
function meanRGB(img, x0, y0, x1, y1) {
  let r = 0, g = 0, b = 0, n = 0
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
    const p = px(img, x, y); r += p[0]; g += p[1]; b += p[2]; n++
  }
  return [r / n, g / n, b / n]
}
function count(img, x0, y0, x1, y1, pred) {
  let n = 0
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
    const [r, g, b] = px(img, x, y)
    if (pred(r, g, b)) n++
  }
  return n * 4
}
function diffPx(a, b) {
  let moved = 0
  for (let y = 0; y < a.h; y += 2) for (let x = 0; x < a.w; x += 2) {
    const pa = px(a, x, y), pb = px(b, x, y)
    if (Math.abs(pa[0] - pb[0]) + Math.abs(pa[1] - pb[1]) + Math.abs(pa[2] - pb[2]) > 36) moved++
  }
  return moved * 4
}

async function main() {
  const src = readFileSync(file, 'utf8')
  const external = src.match(/(src|href)\s*=\s*["']https?:\/\//g) || []
  ok('self-contained single file (no external scripts/links)', external.length === 0, external.join(' '))
  ok('exposes __citywalkTest DEV hook', /__citywalkTest/.test(src) && /window.DEMO_CREDITS/.test(src))
  ok('no network assets', !/fetch\(|XMLHttpRequest|new Image\(|new Audio\(/.test(src))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('not registered in games.js (demos law)', !/citywalk-inkling/i.test(reg))

  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/citywalkinlingcheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/citywalkinlingcheck-profile`)
  let browser
  for (let i = 0; i < 40 && !browser; i++) {
    await new Promise(r => setTimeout(r, 500))
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`) } catch { /* retry */ }
  }
  if (!browser) { chrome.kill(); console.error('cannot reach headless Chrome over CDP'); process.exit(1) }

  // design space: 390 x 844, pillarboxed inside the viewport
  const DW = 390, DH = 844
  const sView = Math.min(VIEW.width / DW, VIEW.height / DH)
  const ox = (VIEW.width - DW * sView) / 2, oy = (VIEW.height - DH * sView) / 2
  const toScreen = (x, y) => [Math.round(ox + x * sView), Math.round(oy + y * sView)]

  let ctx = null
  try {
    ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    const errs = []
    // feedback.js (#1262) probes the relay at load; from a file:// origin that
    // CORS rejection is benign noise, not a demo fault — same filter as
    // snowglobecheck/emberwoodcheck.
    const relayNoise = (t, loc) => t.includes('retrogames.jalfern.workers.dev') ||
      (loc && String(loc.url || '').startsWith('https://retrogames.jalfern.workers.dev/'))
    page.on('pageerror', e => { if (!relayNoise(e.message)) errs.push('pageerror: ' + e.message) })
    page.on('console', m => {
      if (m.type() === 'error' && !relayNoise(m.text(), m.location()) && !/favicon/i.test(m.text())) errs.push('console: ' + m.text().split('\n')[0])
    })
    await page.goto('file://' + file, { waitUntil: 'load' })

    let ready = true
    try { await page.waitForFunction(() => window.__citywalkTest && window.__citywalkTest.ready(), null, { timeout: 20000 }) }
    catch { ready = false }
    ok('boots: hook ready, zero page errors', ready && errs.length === 0, errs[0])

    if (ready) {
      await page.waitForTimeout(800)
      const f1 = await page.evaluate(() => window.__citywalkTest.frames())
      await page.waitForTimeout(1100)
      const f2 = await page.evaluate(() => window.__citywalkTest.frames())
      ok('rAF advancing (frames advance)', f2 > f1 + 6, `${f1} → ${f2}`)

      const s1 = await page.evaluate(() => window.__citywalkTest.stride())
      await page.waitForTimeout(1500)
      const s2 = await page.evaluate(() => window.__citywalkTest.stride())
      ok('walker walks (stride increases)', s2 > s1, `${s1.toFixed(1)} → ${s2.toFixed(1)}`)

      // --- look: setLook(70) converges and shifts the foreground ---
      await page.evaluate(() => window.__citywalkTest.setLook(0))
      await page.waitForTimeout(1200)
      const lookA = decodePng(await page.screenshot())
      await page.evaluate(() => window.__citywalkTest.setLook(70))
      await page.waitForTimeout(900)
      const lookB = decodePng(await page.screenshot())
      const lookVal = await page.evaluate(() => window.__citywalkTest.look())
      const moved = diffPx(lookA, lookB)
      ok('look: converge to +70 and shifts the foreground', Math.abs(lookVal - 70) < 2.5 && moved > 40,
        `look=${lookVal.toFixed(1)} px moved=${moved}`)
      await page.evaluate(() => window.__citywalkTest.setLook(0))

      // --- moon: warm filled disc + halo present ---
      await page.waitForTimeout(300)
      const img = decodePng(await page.screenshot())
      const [mx, my] = toScreen(305, 126)
      const mMean = meanRGB(img, mx - 16, my - 12, mx + 16, my + 12)
      ok('moon: warm filled disc present', mMean[0] > 210 && mMean[1] > 185 && mMean[2] < 200,
        `mean RGB ${mMean.map(v => v.toFixed(0)).join('/')}`)

      // --- windows: amber-lit windows present in the mid band ---
      const [wx0, wy0] = toScreen(20, 400), [wx1, wy1] = toScreen(370, 640)
      const amber = count(img, wx0, wy0, wx1, wy1, (r, g, b) => r > 200 && g > 110 && g < 205 && b < 165)
      ok('windows: amber-lit windows present (pixel gate)', amber > 40, `${amber} amber px`)

      // --- sky wash value stays inside the dusk sweep ---
      const wash = await page.evaluate(() => window.__citywalkTest.skyWash())
      ok('sky wash in dusk range', wash >= 0.40 && wash <= 0.80, wash.toFixed(2))

      // --- pigeons: peck at rest; tap starts the fly ---
      const peck = await page.evaluate(() => window.__citywalkTest.pigeons())
      await page.evaluate(() => window.__citywalkTest.tap())
      await page.waitForTimeout(600)
      const flying = await page.evaluate(() => window.__citywalkTest.flyingPigeons())
      ok('pigeons: peck at rest and fly on tap', peck >= 2 && flying >= 1, `peck=${peck} flying=${flying}`)

      // --- bell: the campanile rings once (poll up to 16s) ---
      let bellSeen = false
      for (let i = 0; i < 80; i++) {
        const active = await page.evaluate(() => window.__citywalkTest.bellActive())
        if (active) { bellSeen = true; break }
        await page.waitForTimeout(200)
      }
      ok('bell: campanile rings (bellActive)', bellSeen)
    }

    // --- phone viewport: boots clean, walker visible ---
    // same benign relay-noise filter as the main context (feedback.js at file://)
    let phoneErrs = []
    {
      const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
      const page2 = await ctx2.newPage()
      page2.on('pageerror', e => { if (!relayNoise(e.message)) phoneErrs.push('pageerror: ' + e.message) })
      page2.on('console', m => { if (m.type() === 'error' && !relayNoise(m.text(), m.location()) && !/favicon/i.test(m.text())) phoneErrs.push('console: ' + m.text().split('\n')[0]) })
      await page2.goto('file://' + file, { waitUntil: 'load' })
      let phoneReady = true
      try { await page2.waitForFunction(() => window.__citywalkTest && window.__citywalkTest.ready(), null, { timeout: 20000 }) }
      catch { phoneReady = false }
      await page2.waitForTimeout(500)
      const walker = decodePng(await page2.screenshot())
      // walker: design center, lower street — 2x DPR => box (150,630)-(240,770) in design px
      const dark = count(walker, 150 * 2, 630 * 2, 240 * 2, 770 * 2, (r, g, b) => r < 130 && g < 120 && b < 110)
      ok('phone 390x844: boots clean, walker visible', phoneReady && phoneErrs.length === 0 && dark > 40,
        `ready=${phoneReady} errs=${phoneErrs.length} dark=${dark}`)
      try { await ctx2.close() } catch {}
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
