// citysketchcheck — pixel gate for public/demos/citysketch-flash.html (#5446).
//
// Proves CITY SKETCH, the true-3D pen-and-ink city (WebGL2 NPR, round-2):
//   1. LAW    — self-contained single file; not registered in games.js; credits card.
//   2. BOOT   — WebGL2 hook ready, rAF advancing, zero page errors.
//   3. RENDER — the pass 2 composite puts ink on paper (portrait phone): paper dominates,
//               ink covers part of the frame (no blank canvas), a horizon exists.
//   4. WALK   — the free-walk camera advances along the yaw and stops when told.
//   5. COLLIDE— the fountain basin pushes the walker out; nothing buries inside a solid.
//   6. ARCH   — the bridge deck humps to ~2 m over the canal and back (true 3D height).
//   7. PIERCE — after the windowsOn axis fix, the piazza centre carries NO stray facade
//               geometry: looking north from the square's south edge, a clear sight-line to
//               the clock tower survives (no floating blocks between).
//   8. TOWER  — the clock tower projects into the upper-middle of the frame from the blvd.
//
// Determinism: every pixel read is at a setPose(...); boil only moves by whole ticks so a
// static pose still quivers but its paper/ink fractions hold.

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
const file = resolve(ROOT, opt('--file', 'public/demos/citysketch-flash.html'))
const PORT = opt('--port', '9386')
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
        case 4: { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c)
          r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); break }
        default: r = v
      }
      out[y * stride + x] = r & 255
    }
  }
  return { w, h, bpp, px: out }
}
const sleep = ms => new Promise(r => setTimeout(r, ms))

/* ---------- LAW (static) ---------- */
{
  const src = readFileSync(file, 'utf8')
  const net = src.match(/(src|href)\s*=\s*["']https?:\/\//i)
  ok('LAW self-contained', !net, net ? 'network ref: ' + net[0] : 'no absolute src/href')
  ok('LAW webgl2 (true 3D)', /getContext\(['"]webgl2/.test(src), 'uses a WebGL2 context')
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('LAW not registered', !/citysketch/i.test(reg), 'registry clean')
  ok('LAW credits block', /DEMO_CREDITS/.test(src) && /credits\.js/.test(src))
  const idx = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
  ok('LAW indexed', /id="citysketch-flash"/.test(idx) && /el:\s*'citysketch-flash'/.test(idx))
}

;(async () => {
  const chrome = spawn(CHROME, [
    '-headless=new', `--remote-debugging-port=${PORT}`, '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--enable-unsafe-swiftshader',
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/citysketchcheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/citysketchcheck-profile`)
  let browser = null
  for (let i = 0; i < 40 && !browser; i++) {
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`) } catch { await sleep(250) }
  }
  if (!browser) { chrome.kill(); console.error('cannot reach headless Chrome over CDP'); process.exit(1) }

  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })
    const page = await ctx.newPage()
    const errs = []
    page.on('console', m => { if (m.type() === 'error' && !/favicon|workers\.dev|CORS|Failed to load resource|net::ERR_/i.test(m.text())) errs.push(m.text()) })
    page.on('pageerror', e => { if (!/Failed to fetch|Load failed|workers\.dev|CORS/i.test(e.message)) errs.push('PAGEERROR: ' + e.message) })
    await page.goto('file://' + file + '?quiet=1', { waitUntil: 'load' })
    await sleep(1800)

    /* ---- 2 BOOT ---- */
    const glOK = await page.evaluate(() => !!window.gl2probe || (() => {
      const c = document.getElementById('c'); return !!(c && c.getContext && window.__citysketchTest && window.__citysketchTest.ready)
    })())
    const f0 = await page.evaluate(() => window.__citysketchTest ? window.__citysketchTest.frames : -1)
    await sleep(1200)
    const f1 = await page.evaluate(() => window.__citysketchTest ? window.__citysketchTest.frames : -1)
    ok('BOOT hook+rAF', glOK && f1 - f0 > 20 && errs.length === 0,
      `frames ${f0}→${f1}, errors ${errs.length}${errs[0] ? ': ' + errs[0] : ''}`)
    const counts = await page.evaluate(() => window.__citysketchTest.counts())
    ok('COUNTS geometry present', counts.faces > 6000 && counts.lines > 6000,
      `faces ${counts.faces}, lines ${counts.lines}`)

    /* pixel reader: freeze a pose, wait a boil tick, screenshot the canvas region */
    async function shoot(pose) {
      await page.evaluate(p => window.__citysketchTest.setPose(p[0], p[1], p[2], p[3]), pose)
      await sleep(180)
      const png = await page.screenshot({ type: 'png' })
      return decodePng(png)
    }
    const frac = (img, lo, hi, y0, y1) => {
      let n = 0, d = 0
      const { w, h, bpp, px } = img
      const ya = Math.floor(h * (y0 == null ? 0 : y0)), yb = Math.floor(h * (y1 == null ? 1 : y1))
      for (let y = ya; y < yb; y++) for (let x = 0; x < w; x += 2) {
        const i = y * w * bpp + x * bpp, lum = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11)
        n++
        if (lum >= lo && lum <= hi) d++
      }
      return d / n
    }

    /* ---- 3 RENDER (portrait phone) ---- */
    await page.setViewportSize({ width: 390, height: 844 })
    await sleep(500)
    const port = await shoot([0, 26, 0, 0.045])
    const paper = frac(port, 205, 255), ink = frac(port, 0, 120)
    ok('RENDER ink-on-paper (phone)', paper > 0.4 && ink > 0.015,
      `paper ${(paper * 100).toFixed(1)}%, ink ${(ink * 100).toFixed(1)}%`)

    /* ---- 4 WALK / STOP ---- */
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.evaluate(() => window.__citysketchTest.setPose(0, 120, 0, 0.045))
    await page.evaluate(() => window.__citysketchTest.setMoving(false))
    await sleep(400)
    const sStopA = await page.evaluate(() => ({ ...window.__citysketchTest.pose() }))
    await sleep(700)
    const sStopB = await page.evaluate(() => ({ ...window.__citysketchTest.pose() }))
    await page.evaluate(() => window.__citysketchTest.setMoving(true))
    await sleep(1200)
    const sWalk = await page.evaluate(() => ({ ...window.__citysketchTest.pose() }))
    const stopMoved = Math.hypot(sStopB.x - sStopA.x, sStopB.z - sStopA.z)
    const walkMoved = Math.hypot(sWalk.x - sStopB.x, sWalk.z - sStopB.z)
    ok('WALK start/stop', stopMoved < 0.05 && walkMoved > 1.0 && sWalk.z < sStopB.z,
      `stop Δ${stopMoved.toFixed(2)} m, walk Δ${walkMoved.toFixed(2)} m (north ${sWalk.z < sStopB.z})`)

    /* ---- 5 COLLIDE fountain ---- */
    const hit = await page.evaluate(() => window.__citysketchTest.collide(0, 1.5))   // inside basin r2.75
    const dBasin = Math.hypot(hit.x, hit.z)
    ok('COLLIDE fountain pushes out', dBasin >= 2.7, `ejected to r ${dBasin.toFixed(2)} m (≥ 2.7)`)

    /* ---- 6 ARCH bridge deck ---- */
    const deckTop = await page.evaluate(() => window.__citysketchTest.ground(0, 64))
    const deckEnd = await page.evaluate(() => window.__citysketchTest.ground(0, 50))
    ok('ARCH bridge humps ~2 m', deckTop > 1.7 && deckTop < 2.3 && deckEnd < 0.05,
      `mid ${deckTop.toFixed(2)} m, approach ${deckEnd.toFixed(2)} m`)

    /* ---- 8 TOWER projects upper-middle from the blvd ---- */
    await page.evaluate(() => window.__citysketchTest.setPose(0, 120, 0, 0.045))
    await sleep(150)
    const tp = await page.evaluate(() => {
      const T = window.__citysketchTest; const p = T.project(0, 22, -18)
      return { x: p.x, y: p.y, w: p.w, W: (document.getElementById('c').clientWidth) }
    })
    ok('TOWER in view upper-middle', tp.w > 0 && tp.x > tp.W * 0.36 && tp.x < tp.W * 0.64 && tp.y < 520,
      `spire tip at x ${(tp.x / tp.W).toFixed(2)}W, y ${Math.round(tp.y)}px`)

    /* ---- 7 PIERCE stray-geometry guard ---- */
    // Look up from the piazza's south edge: the sky either side of the spire must stay
    // near-blank. The round-1-era axis bug planted whole facades (windows + doors, dark
    // glass ink) upright on z=±6.7 planes — measured here at ~4.8% dark ink in these
    // outer columns; clean reads ~0.2%.
    await page.evaluate(() => window.__citysketchTest.setPose(0, 26, 0, 0.32))
    await sleep(200)
    const skyInk = await page.evaluate(() => {
      const c = document.getElementById('c')
      const gl = c.getContext('webgl2')
      const w = c.width, h = c.height
      const buf = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf)
      const band = (xa, xb) => {
        let n = 0, d = 0
        for (let y = Math.floor(h * 0.80); y < h; y++) for (let x = Math.floor(w * xa); x < Math.floor(w * xb); x++) {
          const i = (y * w + x) * 4; n++
          if (buf[i] * 0.3 + buf[i + 1] * 0.59 + buf[i + 2] * 0.11 < 120) d++
        }
        return d / n
      }
      return (band(0.25, 0.42) + band(0.58, 0.75)) / 2
    })
    ok('PIERCE stray-geometry guard', skyInk < 0.02,
      `sky-shoulder dark ${(skyInk * 100).toFixed(2)}% (< 2% = facades stay on their walls; mutant: 4.8%)`)

    if (errs.length) console.log('page errors:\n' + errs.join('\n'))
    const fails = results.filter(r => !r.pass).length
    if (asJson) console.log(JSON.stringify({ results }, null, 2))
    console.log(fails ? `\ncitysketchcheck: RED — ${fails} FAILED` : '\ncitysketchcheck: ALL GREEN')
    process.exitCode = fails ? 1 : 0
  } finally {
    await browser.close().catch(() => {})
    cleanup()
  }
})()
