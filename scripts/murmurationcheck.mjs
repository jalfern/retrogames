// murmurationcheck — self-verifying harness for public/demos/murmuration.html (#4854).
//
// Proves the dusk-murmuration demo:
//   1. LAW    — self-contained single file; not registered in games.js; no network assets.
//   2. BOOTS  — ready hook, rAF advancing, zero page errors (desktop + phone).
//   3. SCENE  — bokashi sky: indigo top, warm horizon; water mirrors the sunset
//     (warm band under the horizon darkening down); reed stands ink the bottom band.
//   4. FLOCK  — birds are dark silhouettes around the hook's flock centre; the
//     flock spans a wide band of sky; tap raises the alarm field and it settles;
//     a falcon at the flock centre parts it (activation spike).
//   5. ROOST  — pinned deep dusk pours the flock down into the reeds (roosted
//     majority) and darkens the upper sky.
//   6. SPEED  — frame budget on the desktop viewport.
//
// Deterministic levers: setDusk(v) pins dusk; tapAt / setFalcon drive the field.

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
const file = resolve(ROOT, opt('--file', 'public/demos/murmuration.html'))

const PORT = opt('--port', '9387')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const VIEW = { width: 960, height: 600 }
const PHONE = { width: 390, height: 844 }

const results = []
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); if (!asJson) console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`) }

// --- minimal PNG decode (8-bit RGBA, non-interlaced) — shared with other check harnesses ---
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
function countIn(img, x0, y0, x1, y1, pred) {
  let n = 0
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
    const [r, g, b] = px(img, x, y)
    if (pred(r, g, b)) n++
  }
  return n * 4
}
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b
const inkPx = (r, g, b) => lum(r, g, b) < 60

async function boot(page, errs) {
  page.on('pageerror', e => errs.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().split('\n')[0]) })
  await page.goto('file://' + file, { waitUntil: 'load' })
  let ready = true
  try { await page.waitForFunction(() => window.__murmurationTest && window.__murmurationTest.ready, null, { timeout: 20000 }) }
  catch { ready = false }
  return ready
}

async function main() {
  const src = readFileSync(file, 'utf8')
  const external = src.match(/(src|href)\s*=\s*["']https?:\/\//g) || []
  ok('self-contained single file (no external scripts/links)', external.length === 0, external.join(' '))
  ok('exposes __murmurationTest DEV hook', /__murmurationTest/.test(src))
  ok('no network assets', !/fetch\(|XMLHttpRequest|new Image\(|new Audio\(/.test(src))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('not registered in games.js (demos law)', !/murmuration/i.test(reg))

  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/murmurationcheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/murmurationcheck-profile`)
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
    const ready = await boot(page, errs)
    ok('boots: hook ready, zero page errors', ready && errs.length === 0, errs[0])

    if (ready) {
      await page.waitForTimeout(2000)
      const f1 = await page.evaluate(() => window.__murmurationTest.frames)
      await page.waitForTimeout(1200)
      const f2 = await page.evaluate(() => window.__murmurationTest.frames)
      const fps = (f2 - f1) / 1.2
      ok('rAF advancing (frames advance)', f2 > f1 + 6, `${f1} → ${f2} (~${fps.toFixed(0)} fps)`)
      ok('frame budget (>= 35 fps software-rendered)', fps >= 35, `${fps.toFixed(1)} fps`)

      // pin the evening for the scene gates
      await page.evaluate(() => window.__murmurationTest.setDusk(0.3))
      await page.waitForTimeout(500)
      const img = decodePng(await page.screenshot())
      const W = img.w, H = img.h
      const horizon = Math.round(H * 0.82)
      const top = meanRGB(img, Math.round(W * 0.2), Math.round(H * 0.03), Math.round(W * 0.8), Math.round(H * 0.15))
      const warm = meanRGB(img, Math.round(W * 0.2), Math.round(horizon * 0.86), Math.round(W * 0.8), Math.round(horizon * 0.97))
      ok('bokashi sky: indigo top, warm horizon band', top[2] >= top[0] && warm[0] > warm[2] + 25,
        `top rgb(${top.map(v => v.toFixed(0))}) horizon rgb(${warm.map(v => v.toFixed(0))})`)
      const wTop = meanRGB(img, Math.round(W * 0.15), horizon + 6, Math.round(W * 0.85), horizon + Math.round((H - horizon) * 0.25))
      const wBot = meanRGB(img, Math.round(W * 0.15), H - Math.round((H - horizon) * 0.22), Math.round(W * 0.85), H - 4)
      ok('water mirrors the sunset (warm band darkens down)', wTop[0] > wBot[0] + 12,
        `waterTop R=${wTop[0].toFixed(0)} waterBot R=${wBot[0].toFixed(0)}`)
      // reeds: dark strokes crossing the warm upper water (the water itself is
      // bright there, so ink px in this band are reed stems, not water)
      const reedBand = countIn(img, 0, horizon + 4, W, horizon + Math.round((H - horizon) * 0.35), inkPx)
      ok('reed stands ink the upper water band', reedBand > 300, `${reedBand} ink px`)

      // flock: silhouette presence around the hook centre + a wide span
      let fl = await page.evaluate(() => window.__murmurationTest.flock())
      const dx0 = Math.max(0, Math.round(fl.cx - W * 0.22)), dy0 = Math.max(0, Math.round(fl.cy - H * 0.18))
      const dx1 = Math.min(W, Math.round(fl.cx + W * 0.22)), dy1 = Math.min(H, Math.round(fl.cy + H * 0.18))
      const disk = countIn(img, dx0, dy0, dx1, dy1, inkPx)
      ok('flock reads as dark silhouettes (ink px around flock centre)', disk > 120, `${disk} ink px, n=${fl.n}`)
      let bestSpread = 0
      for (let i = 0; i < 3; i++) {
        await page.waitForTimeout(1600)
        const f = await page.evaluate(() => window.__murmurationTest.flock())
        bestSpread = Math.max(bestSpread, f.spreadX / f.W)
      }
      ok('flock spans a wide band of sky (spread > 0.3 W)', bestSpread > 0.3, `best spread ${(bestSpread * 100).toFixed(0)}% W`)

      // tap: alarm field spikes then settles
      await page.evaluate(() => window.__murmurationTest.tapAt(0.5, 0.45))
      await page.waitForTimeout(500)
      const actTap = (await page.evaluate(() => window.__murmurationTest.flock())).act
      await page.waitForTimeout(3500)
      const actSet = (await page.evaluate(() => window.__murmurationTest.flock())).act
      ok('tap startle: alarm field spikes then settles', actTap > 0.2 && actSet < actTap * 0.6,
        `act ${actTap.toFixed(2)} → ${actSet.toFixed(2)}`)

      // falcon at the flock centre: the field spikes (the flock parts around it)
      fl = await page.evaluate(() => window.__murmurationTest.flock())
      await page.evaluate(([x, y]) => window.__murmurationTest.setFalcon(x, y), [fl.cx, fl.cy])
      await page.waitForTimeout(900)
      const actFal = (await page.evaluate(() => window.__murmurationTest.flock())).act
      await page.evaluate(() => window.__murmurationTest.clearFalcon())
      ok('falcon drag: flock parts (alarm field spikes at the point)', actFal > 0.4, `act ${actFal.toFixed(2)}`)

      // roost: pinned deep dusk pours the flock into the reeds, sky darkens
      const topBefore = meanRGB(decodePng(await page.screenshot()), Math.round(W * 0.2), Math.round(H * 0.03), Math.round(W * 0.8), Math.round(H * 0.15))
      await page.evaluate(() => window.__murmurationTest.setDusk(1))
      let roosted = 0
      try {
        await page.waitForFunction(() => {
          const f = window.__murmurationTest.flock()
          return f.roosted > f.n * 0.5 || f.roosted > 120
        }, null, { timeout: 30000 })
      } catch { /* gate below reports */ }
      roosted = (await page.evaluate(() => window.__murmurationTest.flock())).roosted
      const topAfter = meanRGB(decodePng(await page.screenshot()), Math.round(W * 0.2), Math.round(H * 0.03), Math.round(W * 0.8), Math.round(H * 0.15))
      ok('roost: the flock pours down into the reeds at deep dusk', roosted > 120, `${roosted} roosted`)
      ok('deep dusk darkens the upper sky', lum(...topAfter) < lum(...topBefore) - 8,
        `top lum ${lum(...topBefore).toFixed(0)} → ${lum(...topAfter).toFixed(0)}`)
    }

    // phone portrait: boots clean, advances, marsh band inked
    const pctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
    const ppage = await pctx.newPage()
    const perrs = []
    const pready = await boot(ppage, perrs)
    ok('phone 390×844: boots with zero page errors', pready && perrs.length === 0, perrs[0])
    if (pready) {
      await ppage.waitForTimeout(1500)
      const pf1 = await ppage.evaluate(() => window.__murmurationTest.frames)
      await ppage.waitForTimeout(900)
      const pf2 = await ppage.evaluate(() => window.__murmurationTest.frames)
      ok('phone: rAF advancing', pf2 > pf1 + 4, `${pf1} → ${pf2}`)
      const pimg = decodePng(await ppage.screenshot())
      const pH = pimg.h, pW = pimg.w
      const pHor = Math.round(pH * 0.82)
      const pReeds = countIn(pimg, 0, pHor + 4, pW, pHor + Math.round((pH - pHor) * 0.35), inkPx)
      ok('phone: reed stems ink the upper water (no blank paper)', pReeds > 150, `${pReeds} ink px`)
    }
    try { await pctx.close() } catch {}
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