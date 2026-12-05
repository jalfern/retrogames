// pelicanboardwalkcheck — self-verifying harness for public/demos/pelican-boardwalk.html (#4968).
//
// Proves the pelican-on-the-boardwalk demo:
//   1. LAW   — self-contained single file; no network assets; not registered in games.js;
//              credits + feedback machinery and the scene canvas/hint are wired.
//   2. BOOT  — hook ready, rAF + clock advancing, zero page errors (desktop and phone).
//   3. SCENE — blue summer sky, sun disc, deep-blue sea band, warm boardwalk below,
//              white pelican body + red frame/scarf at the anchor point.
//   4. MOTION— the world scrolls: deck-band pixels move between frames.
//   5. BELL  — Space rings: chime circles appear at the bell, the hint dismisses.
//   6. PHONE — the whole battery re-runs at 390x844 (the scene scales by H/844).
//
// Deterministic levers: __pelicanTest exposes ready/frames/t as plain PROPERTIES
// (bool/numbers) and ring as the bell function; the check drives the real
// Space-key path, so the key binding is proven too.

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
const file = resolve(ROOT, opt('--file', 'public/demos/pelican-boardwalk.html'))
const PORT = opt('--port', '9386')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const DESKTOP = { width: 960, height: 600 }
const PHONE = { width: 390, height: 844 }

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
// raw hit count over a region at the given step (no area scaling)
function scan(img, x0, y0, x1, y1, pred, step = 2) {
  let n = 0
  // round to integers: Buffer indexing with fractional coords yields undefined
  x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0))
  x1 = Math.min(img.w - 1, Math.round(x1)); y1 = Math.min(img.h - 1, Math.round(y1))
  for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
    const [r, g, b] = px(img, x, y)
    if (pred(r, g, b)) n++
  }
  return n
}
// sampled-pixel count of a region (denominator for fraction gates)
function samples(x0, y0, x1, y1, step = 2) {
  return Math.max(1, Math.floor((x1 - x0) / step) * Math.floor((y1 - y0) / step))
}

// scene geometry (fractions of the demo's L()): S = H/844, horizon .32H,
// seaBot .52H, deckY .70H; pelican anchor gy = deckY + (H-deckY)*.52 = .856H;
// body center local (-24,-114); bell on the bars local (48,-96).
const geo = (W, H) => {
  const S = H / 844
  const gy = H * 0.856
  return {
    S, gy,
    bodyX: 0.38 * W - 24 * S, bodyY: gy - 114 * S,
    bellX: 0.38 * W + 48 * S, bellY: gy - 96 * S,
  }
}

const isBlueSky = (r, g, b) => b > 200 && b > r + 30
const isSun = (r, g, b) => r > 235 && g > 225 && b < 215
const isWarmWood = (r, g, b) => r > 170 && r > g + 20 && g > b + 20
const isWhite = (r, g, b) => r > 230 && g > 225 && b > 205
const isRed = (r, g, b) => r > 190 && g < 110 && b < 120 && r - g > 90
const isChime = (r, g, b) => r > 225 && g > 170 && b < 130

async function sceneBattery(page, vp, tag) {
  const suffix = tag ? ` (${tag})` : ''
  const g = geo(vp.width, vp.height)
  const R = (fx) => Math.round(vp.width * fx)
  const Y = (fy) => Math.round(vp.height * fy)

  const shotA = decodePng(await page.screenshot())

  // sky: blue fraction of the upper band (clouds are white and don't count)
  const skySamples = samples(R(0.10), Y(0.05), R(0.60), Y(0.25))
  const skyHits = scan(shotA, R(0.10), Y(0.05), R(0.60), Y(0.25), isBlueSky)
  ok(`summer sky is blue above the horizon${suffix}`, skyHits > 0.40 * skySamples,
    `${skyHits}/${skySamples} blue`)

  // sun disc at (0.8W, 0.11H), r = 0.042H — dense warm-white core, glow excluded
  const sunHits = scan(shotA, Math.round(0.8 * vp.width) - 15, Math.round(0.11 * vp.height) - 15,
    Math.round(0.8 * vp.width) + 15, Math.round(0.11 * vp.height) + 15, isSun, 1)
  ok(`sun disc glows at 0.8W / 0.11H${suffix}`, sunHits > 250, `${sunHits} px`)

  // sea band between horizon and seaBot runs deep blue-cyan
  const sea = meanRGB(shotA, R(0.10), Y(0.36), R(0.90), Y(0.48))
  ok(`sea band runs deep blue${suffix}`, sea[2] - sea[0] > 90 && sea[2] > 150,
    `R ${sea[0].toFixed(0)} B ${sea[2].toFixed(0)}`)

  // boardwalk below deckY runs warm wood (left of the pelican)
  const deckSamples = samples(R(0.05), Y(0.78), R(0.28), Y(0.96))
  const deckHits = scan(shotA, R(0.05), Y(0.78), R(0.28), Y(0.96), isWarmWood)
  ok(`boardwalk runs warm wood${suffix}`, deckHits > 0.70 * deckSamples,
    `${deckHits}/${deckSamples} warm`)

  // white pelican body at the anchor (tight box around the body ellipse)
  const bodyHits = scan(shotA, g.bodyX - 34 * g.S, g.bodyY - 22 * g.S, g.bodyX + 30 * g.S, g.bodyY + 22 * g.S, isWhite, 1)
  ok(`white pelican body at the anchor${suffix}`, bodyHits > 350, `${bodyHits} px`)

  // red frame + trailing scarf in the pelican column
  const redHits = scan(shotA, 0.38 * vp.width - 50 * g.S, g.gy - 155 * g.S, 0.38 * vp.width + 62 * g.S, g.gy + 5 * g.S, isRed)
  ok(`red frame + scarf at the anchor${suffix}`, redHits > 60, `${redHits} px`)

  // motion: the deck scrolls — right-half deck band changes between frames
  await page.waitForTimeout(700)
  const shotB = decodePng(await page.screenshot())
  let moved = 0
  for (let y = Y(0.75); y <= Y(0.95); y++) for (let x = R(0.55); x <= R(0.95); x++) {
    const a = px(shotA, x, y), b = px(shotB, x, y)
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 30) moved++
  }
  ok(`world scrolls (deck pixels move)${suffix}`, moved > 150, `${moved} px changed`)
}

async function bellGates(page, vp, tag) {
  const suffix = tag ? ` (${tag})` : ''
  const g = geo(vp.width, vp.height)

  const hintBefore = await page.evaluate(() => !document.getElementById('hud').classList.contains('gone'))
  ok(`hint shows before the first ring${suffix}`, hintBefore)

  await page.keyboard.press('Space')
  const shot = decodePng(await page.screenshot())
  const bx = Math.round(g.bellX), by = Math.round(g.bellY)
  const chimeHits = scan(shot, bx - 44, by - 44, bx + 44, by + 44, isChime, 1)
  ok(`chime rings appear at the bell after Space${suffix}`, chimeHits > 120, `${chimeHits} px`)

  const hintAfter = await page.evaluate(() => document.getElementById('hud').classList.contains('gone'))
  ok(`hint dismisses after the ring${suffix}`, hintAfter)
}

async function bootPage(browser, vp, tag) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errs = []
  // feedback.js (#1262) probes the relay at load; from a file:// origin that
  // CORS rejection is benign noise, not a demo fault — same filter as
  // campfirecheck/emberwoodcheck/snowglobecheck.
  const relayNoise = (t, loc) => t.includes('retrogames.jalfern.workers.dev') ||
    (loc && String(loc.url || '').startsWith('https://retrogames.jalfern.workers.dev/'))
  page.on('pageerror', e => { if (!relayNoise(e.message)) errs.push('pageerror: ' + e.message) })
  page.on('console', m => {
    if (m.type() === 'error' && !relayNoise(m.text(), m.location()) && !/favicon/i.test(m.text())) errs.push('console: ' + m.text().split('\n')[0])
  })
  await page.goto('file://' + file, { waitUntil: 'load' })

  let ready = true
  try { await page.waitForFunction(() => window.__pelicanTest && window.__pelicanTest.ready === true, null, { timeout: 20000 }) }
  catch { ready = false }
  ok(`boots: hook ready, zero page errors${tag ? ` (${tag})` : ''}`, ready && errs.length === 0, errs[0])

  if (ready) {
    const t1 = await page.evaluate(() => window.__pelicanTest.frames)
    const c1 = await page.evaluate(() => window.__pelicanTest.t)
    await page.waitForTimeout(1000)
    const t2 = await page.evaluate(() => window.__pelicanTest.frames)
    const c2 = await page.evaluate(() => window.__pelicanTest.t)
    ok(`rAF + clock advancing${tag ? ` (${tag})` : ''}`, t2 > t1 + 6 && c2 > c1 + 0.5, `frames ${t1} → ${t2}, t ${c1.toFixed(2)} → ${c2.toFixed(2)}`)
  }
  return { ctx, page }
}

async function main() {
  const src = readFileSync(file, 'utf8')
  const external = src.match(/(src|href)\s*=\s*["']https?:\/\//g) || []
  ok('self-contained single file (no external scripts/links)', external.length === 0, external.join(' '))
  ok('exposes __pelicanTest DEV hook', /__pelicanTest/.test(src))
  ok('no network assets', !/fetch\(|XMLHttpRequest|new Image\(|new Audio\(/.test(src))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('not registered in games.js (demos law)', !/pelican/i.test(reg))
  ok('wires credits + feedback machinery and the scene',
    /<script src="credits\.js">/.test(src) && /<script src="feedback\.js">/.test(src) &&
    /window\.DEMO_CREDITS\s*=/.test(src) && /<canvas id="scene">/.test(src) && /id="hud"/.test(src))

  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/pelicanboardwalkcheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/pelicanboardwalkcheck-profile`)
  let browser
  for (let i = 0; i < 40 && !browser; i++) {
    await new Promise(r => setTimeout(r, 500))
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`) } catch { /* retry */ }
  }
  if (!browser) { chrome.kill(); console.error('cannot reach headless Chrome over CDP'); process.exit(1) }

  const sessions = []
  try {
    const desk = await bootPage(browser, DESKTOP, '')
    sessions.push(desk)
    if (desk.page && results[results.length - 1].pass) {
      await sceneBattery(desk.page, DESKTOP, '')
      await bellGates(desk.page, DESKTOP, '')
    }
    const phone = await bootPage(browser, PHONE, 'phone')
    sessions.push(phone)
    if (phone.page && results[results.length - 1].pass) {
      await sceneBattery(phone.page, PHONE, 'phone')
      await bellGates(phone.page, PHONE, 'phone')
    }
  } finally {
    for (const s of sessions) { try { await s.ctx.close() } catch {} }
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