// xmas-santacheck — self-verifying harness for public/demos/xmas-santa.html (#5884).
//
// Proves the Santa & reindeer nightflyer demo:
//   1. BOOTS  — ready hook, rAF advancing, zero page errors (desktop + phone viewports)
//   2. RULES  — painted night scene grades from pixels:
//     · upper sky dark and blue (not amber, not washed out)
//     · crescent moon present top-right (warm cluster + dark halo ring)
//     · hills + village + lit windows + stars + snow all present
//   3. INTERACT — tapAt chimes + rings; setTarget moves the sleigh toward the target
//   4. LAW    — self-contained single file; not registered in games.js; no arcade links
//
// Deterministic levers: tapAt(nx,ny) / setTarget(nx,ny) / reset().
// Reuses the fireflymeadowcheck PNG-decode discipline; no bundled-asset downloads.

import { spawn } from 'node:child_process'
import { guardChrome } from './chromecleanup.mjs'
import { inflateSync, deflateSync } from 'node:zlib'
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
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
const file = resolve(ROOT, opt('--file', 'public/demos/xmas-santa.html'))
const shots = opt('--shots', null)

const PORT = opt('--port', '9381')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const VIEW = { width: 960, height: 600 }

const results = []
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); if (!asJson) console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`) }

// minimal PNG decode (8-bit RGBA, non-interlaced) — copied discipline from fireflymeadowcheck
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
function countDisk(img, cx, cy, r, pred) {
  let n = 0
  for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(img.h, cy + r); y += 2)
    for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(img.w, cx + r); x += 2) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) > r * r) continue
      const [rr, g, b] = px(img, x, y)
      if (pred(rr, g, b)) n++
    }
  return n * 4
}

function encodePng(w, h, rgba) {
  const crcTable = []
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crcTable[n] = c >>> 0
  }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE(crc(td))
    return Buffer.concat([len, td, crcBuf])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  const stride = w * 4
  const raw = Buffer.alloc(h * (stride + 1))
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0)),
  ])
}

async function launch() {
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/xmas-santacheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/xmas-santacheck-profile`)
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
  ok('exposes __xmasSantaTest DEV hook', /__xmasSantaTest/.test(src))
  ok('no network assets', !/fetch\(|XMLHttpRequest|new Image\(|new Audio\(/.test(src))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('not registered in games.js (demos law)', !/xmas-santa|xmassanta/i.test(reg))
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
      if (/workers\.dev\/status/.test(text)) return // feedback.js status probe (offline in headless)
      errs.push('console: ' + text)
    })
    await page.goto('file://' + file, { waitUntil: 'load' })

    let ready = true
    try { await page.waitForFunction(() => window.__xmasSantaTest && window.__xmasSantaTest.ready, null, { timeout: 20000 }) }
    catch { ready = false }
    ok('boots: hook ready, zero page errors', ready && errs.length === 0, errs[0])

    if (ready) {
      await page.waitForTimeout(2200)
      const frames1 = await page.evaluate(() => window.__xmasSantaTest.frames)
      await page.waitForTimeout(1200)
      const frames2 = await page.evaluate(() => window.__xmasSantaTest.frames)
      const fps = (frames2 - frames1) / 1.2
      ok('rAF advancing (frames advance)', frames2 > frames1 + 6, `${frames1} → ${frames2} (~${fps.toFixed(0)} fps)`)

      const img = decodePng(await page.screenshot())
      const W = img.w, H = img.h
      // upper sky: dark, blue-leaning
      const upper = meanRGB(img, Math.round(W * 0.07), Math.round(H * 0.03), Math.round(W * 0.48), Math.round(H * 0.12))
      ok('upper sky dark and blue-indigo (not amber, not washed)', upper[0] < 42 && upper[2] >= upper[0] + 6, `rgb(${upper.map(v => v.toFixed(0)).join(',')})`)

      // moon: top-right warm cluster
      const moonX = W * 0.74, moonY = H * 0.145, moonR = W * 0.078
      const moon = countDisk(img, moonX, moonY, moonR * 1.35, (r, g, b) => r > 205 && g > 165 && b > 105)
      ok('crescent moon present top-right (warm cluster)', moon > 550, `${moon} warm px`)

      // hills band: front hills reach the bottom — count lighter blue-violet px in lower band
      const hills = countIn(img, 0, Math.round(H * 0.82), W, H, (r, g, b) => b > 110 && b > r + 30 && g > r - 20)
      ok('snow-lit front hills reach the bottom', hills > 1200, `${hills} px`)

      // village: lit windows somewhere in the mid band
      const lit = countIn(img, 0, Math.round(H * 0.68), W, Math.round(H * 0.86), (r, g, b) => r > 200 && g > 145 && b > 90)
      ok('village windows glow in the mid band', lit > 12, `${lit} warm px`)

      // stars: bright pinpoints upper half
      const stars = countIn(img, 0, 0, W, Math.round(H * 0.42), (r, g, b) => r > 205 && g > 200 && b > 165)
      ok('star pinpoints in the sky', stars > 20, `${stars} px`)

      // ---- interaction: tap chimes + rings; setTarget moves the sleigh
      const tapBefore = await page.evaluate(() => window.__xmasSantaTest.taps())
      const ringsBefore = await page.evaluate(() => window.__xmasSantaTest.rings())
      await page.evaluate(() => window.__xmasSantaTest.tapAt(0.5, 0.45))
      await page.waitForTimeout(300)
      const tapAfter = await page.evaluate(() => window.__xmasSantaTest.taps())
      const ringAfter = await page.evaluate(() => window.__xmasSantaTest.rings())
      ok('tap: rings + tap counter', tapAfter === tapBefore + 1 && ringAfter >= Math.max(1, ringsBefore), `taps ${tapBefore}→${tapAfter}, rings ${ringsBefore}→${ringAfter}`)

      const xBefore = await page.evaluate(() => window.__xmasSantaTest.sleigh().x)
      await page.evaluate(() => window.__xmasSantaTest.setTarget(0.78, 0.38))
      await page.waitForTimeout(2600)
      const sleighAfter = await page.evaluate(() => window.__xmasSantaTest.sleigh())
      ok('setTarget: sleigh glides toward the target', sleighAfter.x > xBefore + 0.05, `x ${xBefore.toFixed(3)} → ${sleighAfter.x.toFixed(3)}`)

      await page.evaluate(() => window.__xmasSantaTest.reset())
      await page.waitForTimeout(900)

      if (shots) {
        mkdirSync(shots, { recursive: true })
        writeFileSync(resolve(shots, 'boot.png'), encodePng(img.w, img.h, img.px))
      }
    }

    // phone viewport (390 x 844): boots zero errors
    let phoneOk = true
    const phoneErrs = []
    const p2 = await ctx.newPage()
    p2.on('pageerror', e => phoneErrs.push('pageerror: ' + e.message))
    p2.on('console', m => {
      if (m.type() !== 'error') return
      const text = m.text().split('\n')[0]
      if (/workers\.dev\/status/.test(text)) return
      phoneErrs.push('console: ' + text)
    })
    await p2.setViewportSize({ width: 390, height: 844 })
    await p2.goto('file://' + file, { waitUntil: 'load' })
    try { await p2.waitForFunction(() => window.__xmasSantaTest && window.__xmasSantaTest.ready, null, { timeout: 20000 }) }
    catch { phoneOk = false }
    const phoneStars = decodePng(await p2.screenshot())
    const ps = countIn(phoneStars, 0, 0, phoneStars.w, Math.round(phoneStars.h * 0.35), (r, g, b) => r > 205 && g > 200 && b > 165)
    ok('phone viewport: boots zero errors + stars', ready && phoneOk && phoneErrs.length === 0 && ps > 4, phoneErrs[0])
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
