// xmas-firecheck — self-verifying harness for public/demos/xmas-fire.html (#5885).
//
// Proves the Christmas hearth-scene demo:
//   1. BOOTS  — ready hook, rAF advancing, zero page errors (desktop + phone viewports)
//   2. RULES  — scene grades from pixels:
//     · window area dark blue-indigo with star pinpoints (not washed out)
//     · upper wall dark (not amber, not bright)
//     · flame region warm (red-orange, not grey or blue)
//     · rug region amber (not grey or blue)
//   3. INTERACT — stoke() fires the burst (embers spawn, stoke counter, pulse);
//                setLight() moves the light target toward the target point
//   4. LAW    — self-contained single file; not registered in games.js; no arcade links
//
// Deterministic levers: stoke() / setLight(nx,ny) / reset() / mute().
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
const file = resolve(ROOT, opt('--file', 'public/demos/xmas-fire.html'))
const shots = opt('--shots', null)
const PORT = opt('--port', '9377')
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
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/xmas-firecheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/xmas-firecheck-profile`)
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
  ok('exposes __xmasFireTest DEV hook', /__xmasFireTest/.test(src))
  ok('no network assets', !/fetch\(|XMLHttpRequest|new Image\(|new Audio\(/.test(src))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('not registered in games.js (demos law)', !/xmas-fire|xmasfire/i.test(reg))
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
    try { await page.waitForFunction(() => window.__xmasFireTest && window.__xmasFireTest.ready, null, { timeout: 20000 }) }
    catch { ready = false }
    ok('boots: hook ready, zero page errors', ready && errs.length === 0, errs[0])

    if (ready) {
      await page.waitForTimeout(2200)
      const frames1 = await page.evaluate(() => window.__xmasFireTest.frames)
      await page.waitForTimeout(1200)
      const frames2 = await page.evaluate(() => window.__xmasFireTest.frames)
      const fps = (frames2 - frames1) / 1.2
      ok('rAF advancing (frames advance)', frames2 > frames1 + 6, `${frames1} → ${frames2} (~${fps.toFixed(0)} fps)`)

      const img = decodePng(await page.screenshot())
      const W = img.w, H = img.h
      // upper-right wall: dark, warm-void (not amber, not washed out)
      const wall = meanRGB(img, Math.round(W * 0.70), Math.round(H * 0.02), Math.round(W * 0.96), Math.round(H * 0.08))
      ok('upper wall dark and warm (not washed out)', wall[0] < 60 && wall[0] > wall[2] * 0.6, `rgb(${wall.map(v => v.toFixed(0)).join(',')})`)

      // window glass: dark indigo, stars present
      const glass = meanRGB(img, Math.round(W * 0.055), Math.round(H * 0.12), Math.round(W * 0.225), Math.round(H * 0.40))
      const stars = countIn(img, Math.round(W * 0.055), Math.round(H * 0.10), Math.round(W * 0.225), Math.round(H * 0.42), (r, g, b) => r > 150 && g > 150 && b > 150)
      ok('window glass dark indigo with star pinpoints', glass[0] < 60 && glass[2] >= glass[0] + 6 && stars > 4, `glass rgb(${glass.map(v => v.toFixed(0)).join(',')}), ${stars} star px`)

      // flame region: warm (not grey, not blue)
      const flame = meanRGB(img, Math.round(W * 0.44), Math.round(H * 0.36), Math.round(W * 0.56), Math.round(H * 0.56))
      ok('flame region warm orange (not grey, not blue)', flame[0] > 130 && flame[0] > flame[2] + 60, `rgb(${flame.map(v => v.toFixed(0)).join(',')})`)

      // rug region: amber (not grey, not blue)
      const rug = meanRGB(img, Math.round(W * 0.32), Math.round(H * 0.62), Math.round(W * 0.68), Math.round(H * 0.74))
      ok('rug band amber (not grey, not blue)', rug[0] > 80 && rug[0] > rug[2] + 30, `rgb(${rug.map(v => v.toFixed(0)).join(',')})`)

      // ---- interaction: stoke() bursts the flame, chimes; setLight moves the target
      const stokesBefore = await page.evaluate(() => window.__xmasFireTest.stokes())
      await page.evaluate(() => window.__xmasFireTest.stoke())
      const embersRight = await page.evaluate(() => window.__xmasFireTest.embers())
      const stokesAfter = await page.evaluate(() => window.__xmasFireTest.stokes())
      const pulse = await page.evaluate(() => window.__xmasFireTest.light().pulse)
      ok('stoke: counter increments + embers spawn', stokesAfter === stokesBefore + 1 && embersRight > 0, `stokes ${stokesBefore}→${stokesAfter}, embers ${embersRight}, pulse ${pulse}`)

      const tgtTarget = await page.evaluate(() => window.__xmasFireTest.target())
      await page.evaluate(() => window.__xmasFireTest.setLight(0.78, 0.38))
      const tgtAfter = await page.evaluate(() => window.__xmasFireTest.target())
      ok('setLight: target moves toward the pointer', tgtAfter.x > tgtTarget.x + 0.12 && tgtAfter.y < tgtTarget.y, `target ${JSON.stringify(tgtTarget)} → ${JSON.stringify(tgtAfter)}`)

      const lerpBefore = await page.evaluate(() => window.__xmasFireTest.light().x)
      await page.waitForTimeout(2600)
      const lerpAfter = await page.evaluate(() => window.__xmasFireTest.light().x)
      ok('light glides toward the target', lerpAfter > lerpBefore + 0.04, `x ${lerpBefore.toFixed(3)} → ${lerpAfter.toFixed(3)}`)

      await page.evaluate(() => window.__xmasFireTest.reset())
      await page.waitForTimeout(900)

      if (shots) {
        mkdirSync(shots, { recursive: true })
        writeFileSync(resolve(shots, 'boot.png'), encodePng(img.w, img.h, img.px))
      }
    }

    // phone viewport (390 x 844): boots zero errors + flame visible
    let phoneOk = true
    const phoneErrs = []
    const p2 = await ctx.newPage()
    p2.on('pageerror', e => phoneErrs.push('pageerror: ' + e.message))
    p2.on('requestfailed', r => { const u = r.url() || ''; if (/workers\.dev\/status/.test(u)) return; phoneErrs.push('requestfailed: ' + u.slice(0, 120)) })
    p2.on('console', m => {
      if (m.type() !== 'error') return
      const text = m.text().split('\n')[0]
      const locUrl = (m.location && m.location().url) || ''
      if (/workers\.dev\/status/.test(text) || /retrogames\.jalfern\.workers\.dev\//.test(locUrl)) return
      phoneErrs.push('console: ' + text)
    })
    await p2.setViewportSize({ width: 390, height: 844 })
    await p2.goto('file://' + file, { waitUntil: 'load' })
    try { await p2.waitForFunction(() => window.__xmasFireTest && window.__xmasFireTest.ready, null, { timeout: 20000 }) }
    catch { phoneOk = false }
    const phoneImg = decodePng(await p2.screenshot())
    const phoneFlame = meanRGB(phoneImg, Math.round(phoneImg.w * 0.36), Math.round(phoneImg.h * 0.30), Math.round(phoneImg.w * 0.64), Math.round(phoneImg.h * 0.50))
    ok('phone viewport: boots zero errors + warm flame', ready && phoneOk && phoneErrs.length === 0 && phoneFlame[0] > 110, phoneErrs.join(' | '))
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
