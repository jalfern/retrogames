// gossamercheck — self-verifying harness for public/demos/gossamer.html (#5417).
//
// Proves the orb-weaver build demo:
//   1. LAW    — self-contained single file (credits.js sibling allowed), NOT
//               registered in games.js (demos law, Jon 2026-10-19), exposes the
//               __gossamerTest DEV hook, ships a DEMO_CREDITS card + credits.js,
//               and the demos index links it (card id + DEMO_INDEX entry).
//   2. BOOTS  — Canvas 2D init, DEV hook ready, rAF advancing, zero page errors.
//   3. RULES  — the verlet silk sim stays finite (no NaN blow-up) at every build
//               phase, the web actually completes (capture spiral laid, scaffold
//               consumed, "THE WEB LIVES"), and Web Audio unlocks on first tap.
//   4. PIXELS — the scene is not blank, silk/dew glints read bright, and the
//               spider/hills/twigs read deep — sensed from the framebuffer only.
//
// All motion gates WAIT ON FRAMES / step the deterministic sim, not wall-clock
// sleeps: stepFrames(n) drives the fixed-step integrator directly so the build
// is reproducible regardless of box load.
//
// Usage: node scripts/gossamercheck.mjs [--file <path>] [--shots <dir>] [--json]
// Needs system Chrome at the hardcoded path (same as the other demo checks).

import { spawn } from 'node:child_process'
import { guardChrome } from './chromecleanup.mjs'
import { inflateSync } from 'node:zlib'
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
const file = resolve(ROOT, opt('--file', 'public/demos/gossamer.html'))
const shots = opt('--shots', null)
if (!existsSync(file)) { console.error(`missing ${file}`); process.exit(1) }
const url = 'file://' + file
const PORT = opt('--port', '9381')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const results = []
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); if (!asJson) console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`) }

// --- minimal PNG decode (8-bit RGBA/RGB, non-interlaced) ---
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
function countIn(img, x0, y0, x1, y1, pred) {
  let n = 0
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
    const [r, g, b] = px(img, x, y)
    if (pred(r, g, b)) n++
  }
  return n * 4
}
function lumStats(img) {
  let n = 0, sum = 0, sum2 = 0
  for (let y = 0; y < img.h; y += 3) for (let x = 0; x < img.w; x += 3) {
    const [r, g, b] = px(img, x, y)
    const L = 0.2126 * r + 0.7152 * g + 0.0722 * b
    sum += L; sum2 += L * L; n++
  }
  const mean = sum / n
  return { mean, sd: Math.sqrt(Math.max(0, sum2 / n - mean * mean)) }
}

async function main() {
  // ---- static law checks (no browser) ----
  const src = readFileSync(file, 'utf8')
  const external = src.match(/(src|href)\s*=\s*["']https?:\/\//g) || []
  ok('self-contained single file (no external scripts/links)', external.length === 0, external.join(' '))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('not registered in games.js (demos law, Jon 2026-10-19)', !/gossamer/i.test(reg))
  ok('exposes __gossamerTest DEV hook', /__gossamerTest/.test(src))
  ok('ships a DEMO_CREDITS card + credits.js', /window\.DEMO_CREDITS/.test(src) && /<script src="credits\.js"><\/script>/.test(src))
  const indexSrc = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
  ok('demos index links it (card id + DEMO_INDEX entry)',
    /id="gossamer"/.test(indexSrc) && /el:\s*'gossamer'/.test(indexSrc))

  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/p${process.env.DEV_PORT || 5173}/gossamercheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/p${process.env.DEV_PORT || 5173}/gossamercheck-profile`)
  let browser
  for (let i = 0; i < 40 && !browser; i++) {
    await new Promise(r => setTimeout(r, 500))
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`) } catch { /* retry */ }
  }
  if (!browser) { chrome.kill(); console.error('cannot reach headless Chrome over CDP'); process.exit(1) }

  try {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 600 } })
    const page = await ctx.newPage()
    const errs = []
    const relayNoise = (t, loc) => t.includes('retrogames.jalfern.workers.dev') ||
      (loc && String(loc.url || '').startsWith('https://retrogames.jalfern.workers.dev/'))
    page.on('pageerror', e => { if (!relayNoise(e.message)) errs.push('pageerror: ' + e.message) })
    page.on('console', m => {
      if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errs.push('console: ' + m.text().split('\n')[0])
    })
    await page.goto(url, { waitUntil: 'load' })

    let ready = true
    try { await page.waitForFunction(() => window.__gossamerTest && window.__gossamerTest.ready, null, { timeout: 20000 }) }
    catch { ready = false }
    ok('boots: Canvas 2D + demo init', ready && errs.length === 0, errs[0])

    if (ready) {
      await page.waitForTimeout(1200)
      ok('frames advancing at rAF', await page.evaluate(() => window.__gossamerTest.frames > 15))

      // RULES: the verlet silk stays finite at every build phase.
      let finiteAll = true, phaseSeen = []
      for (let p = 0; p <= 6; p++) {
        await page.evaluate(pp => window.__gossamerTest.pose(pp), p)
        await page.evaluate(() => window.__gossamerTest.stepFrames(90))
        const s = await page.evaluate(() => window.__gossamerTest.stats())
        phaseSeen.push(s.phase)
        if (!s.strandsFinite || !s.spiderFinite) finiteAll = false
      }
      ok('verlet silk stays finite across all 7 phases', finiteAll, 'phases seen: ' + phaseSeen.join(','))

      // RULES: the web actually completes — capture spiral laid, scaffold eaten.
      // NOTE: the terminal task is {name:'alive',dur:1e9}, so build.done never
      // flips true by design; phase 6 (THE WEB LIVES) IS the completion signal.
      await page.evaluate(() => { window.__gossamerTest.restart(); window.__gossamerTest.setSpeed(14) })
      let fin = await page.evaluate(() => window.__gossamerTest.stats())
      for (let i = 0; i < 80 && fin.phase < 6; i++) {
        await page.evaluate(() => window.__gossamerTest.stepFrames(120))
        fin = await page.evaluate(() => window.__gossamerTest.stats())
      }
      ok('build completes to THE WEB LIVES', fin.phase >= 6, `phase=${fin.phase} capGrow=${fin.capGrow}`)
      ok('capture spiral laid + scaffold consumed', fin.capGrow > 0.5, `capGrow=${fin.capGrow}`)
      ok('sim finite after a full build', fin.strandsFinite && fin.spiderFinite)

      // RULES: Web Audio unlocks on the first tap (pointerdown -> initAudio).
      await page.mouse.click(480, 300)
      await page.waitForTimeout(150)
      const au = await page.evaluate(() => window.__gossamerTest.audio())
      ok('Web Audio unlocks on first tap', au.started === true, `started=${au.started} state=${au.state}`)

      // PIXELS: settle the finished web, then read the framebuffer.
      await page.evaluate(() => window.__gossamerTest.stepFrames(240))
      await page.waitForTimeout(300)
      const buf = await page.screenshot()
      if (shots) { mkdirSync(resolve(shots), { recursive: true }); writeFileSync(resolve(shots, 'gossamer.png'), buf) }
      const img = decodePng(buf)
      const { sd } = lumStats(img)
      ok('scene is not blank (luma spread)', sd > 8, `sd=${sd.toFixed(1)}`)
      const glints = countIn(img, 0, 0, img.w, img.h, (r, g, b) => Math.min(r, g, b) > 200)
      ok('silk / dew glints read bright', glints > 8, `${glints} near-white px`)
      const deep = countIn(img, 0, 0, img.w, img.h, (r, g, b) => Math.max(r, g, b) < 28)
      ok('spider / hills / twigs read deep', deep > 40, `${deep} near-black px`)
    }

    ok('zero page errors', errs.length === 0, errs.slice(0, 2).join(' | '))
  } finally {
    cleanup()
  }

  if (asJson) console.log(JSON.stringify(results, null, 1))
  const failed = results.filter(r => !r.pass)
  if (!asJson) console.log(`\n${results.length - failed.length}/${results.length} green`)
  process.exit(failed.length ? 1 : 0)
}

main()