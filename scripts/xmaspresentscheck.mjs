// xmaspresentscheck — self-verifying harness for public/demos/xmas-presents.html (#5886).
//
// Proves the presents demo:
//   1. LAW    — self-contained single file; no network assets; not in games.js; card wired in demos index.
//   2. BOOT   — hook ready, rAF advancing, zero page errors.
//   3. SCENE  — phone-first layout actually paints: fir green in the tree band, cranberry rug on the
//               floor band, lit bulbs in the garland band (pixel counts, not eyeballs).
//   4. UNWRAP — tap a present: counter climbs, confetti bursts, pile pixels change (box opens).
//   5. FINALE — open all seven: finale state + particle rain; reset() wraps them again.
//
// Deterministic levers: tapPresent(i) / tap(x,y) / reset() / setDrag(x,y) on __xmaspresentsTest.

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
const file = resolve(ROOT, opt('--file', 'public/demos/xmas-presents.html'))
const PORT = opt('--port', '9384')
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
  ok('exposes __xmaspresentsTest DEV hook', /__xmaspresentsTest/.test(src))
  ok('no network assets', !/fetch\(|XMLHttpRequest|new Image\(|new Audio\(/.test(src))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('not registered in games.js (demos law)', !/xmas-presents/i.test(reg))
  const index = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
  ok('card wired in the demos index', /xmas-presents/.test(index))

  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/xmaspresentscheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/xmaspresentscheck-profile`)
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
    // snowglobecheck/campfirecheck.
    const relayNoise = (t, loc) => t.includes('retrogames.jalfern.workers.dev') ||
      (loc && String(loc.url || '').startsWith('https://retrogames.jalfern.workers.dev/'))
    page.on('pageerror', e => { if (!relayNoise(e.message)) errs.push('pageerror: ' + e.message) })
    page.on('console', m => {
      if (m.type() === 'error' && !relayNoise(m.text(), m.location()) && !/favicon/i.test(m.text())) errs.push('console: ' + m.text().split('\n')[0])
    })
    await page.goto('file://' + file, { waitUntil: 'load' })

    let ready = true
    try { await page.waitForFunction(() => window.__xmaspresentsTest && window.__xmaspresentsTest.ready, null, { timeout: 20000 }) }
    catch { ready = false }
    ok('boots: hook ready, zero page errors', ready && errs.length === 0, errs[0])

    if (ready) {
      await page.waitForTimeout(1500)
      const frames1 = await page.evaluate(() => window.__xmaspresentsTest.frames)
      await page.waitForTimeout(1000)
      const frames2 = await page.evaluate(() => window.__xmaspresentsTest.frames)
      ok('rAF advancing (frames advance)', frames2 > frames1 + 6, `${frames1} → ${frames2}`)

      // --- the scene paints: fir, rug, garland bulbs ---
      const shot = decodePng(await page.screenshot())
      const W = shot.w, H = shot.h
      const fir = count(shot, W * 0.28, H * 0.35, W * 0.72, H * 0.62, (r, g, b) => g > 60 && g > r + 20 && g > b + 20)
      const rug = count(shot, W * 0.10, H * 0.71, W * 0.90, H * 0.80, (r, g, b) => r > 110 && r > g + 40 && r > b + 30)
      const bulbs = count(shot, 0, H * 0.02, W, H * 0.10, (r, g, b) => Math.max(r, g, b) > 150 && Math.min(r, g, b) > 60)
      ok('fir paints green in the tree band', fir > 400, `${fir} px`)
      ok('cranberry rug paints on the floor band', rug > 200, `${rug} px`)
      ok('garland bulbs light the top band', bulbs > 15, `${bulbs} px`)

      // --- unwrap: counter climbs, confetti bursts, pile pixels change ---
      const before = decodePng(await page.screenshot())
      await page.evaluate(() => window.__xmaspresentsTest.tapPresent(1))
      await page.waitForTimeout(1100)
      const st = await page.evaluate(() => window.__xmaspresentsTest.state())
      const after = decodePng(await page.screenshot())
      const pileMoved = movedPixels(before, after, W * 0.30, H * 0.50, W * 0.90, H * 0.75)
      ok('tap unwraps: counter 1/7 + confetti + pile changes',
        st.unwrapped === 1 && st.particles > 0 && pileMoved > 200,
        `unwrapped=${st.unwrapped} particles=${st.particles} moved=${pileMoved}`)

      // --- finale: all seven open, rain of confetti; reset wraps again ---
      await page.evaluate(() => { const T = window.__xmaspresentsTest; for (let i = 0; i < T.total; i++) T.tapPresent(i) })
      await page.waitForTimeout(1300)
      const fin = await page.evaluate(() => window.__xmaspresentsTest.state())
      ok('finale: all seven open + particle rain', fin.unwrapped === 7 && fin.finale && fin.particles > 0,
        `unwrapped=${fin.unwrapped} finale=${fin.finale} particles=${fin.particles}`)
      await page.evaluate(() => window.__xmaspresentsTest.reset())
      await page.waitForTimeout(400)
      const back = await page.evaluate(() => window.__xmaspresentsTest.state())
      ok('reset rewraps every present', back.unwrapped === 0 && !back.finale,
        `unwrapped=${back.unwrapped} finale=${back.finale}`)

      // --- drag parallax moves the room, no errors ---
      await page.evaluate(() => window.__xmaspresentsTest.setDrag(50, 30))
      await page.waitForTimeout(500)
      const dragged = decodePng(await page.screenshot())
      const parMoved = movedPixels(shot, dragged, 0, H * 0.10, W, H * 0.60)
      ok('drag parallax shifts the scene', parMoved > 300, `${parMoved} px changed`)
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