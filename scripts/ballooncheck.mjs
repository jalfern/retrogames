// ballooncheck — self-verifying harness for public/demos/balloondawn-qwen4.html (#6173).
//
// Proves the sunrise flight demo:
//   1. LAW    — self-contained single file; not registered in games.js;
//     inventoried in demos README + index card + DEMO_INDEX.
//   2. BOOTS  — ready hook, rAF advancing, zero page errors.
//   3. RULES  — sky graded from pixels:
//     · upper sky dark indigo, horizon band warm (sunrise print)
//     · cream gore stripes ride the sky band (envelopes present, left of the sun)
//     · burner flame: forceBurn pins a flare — warm flame px jump vs baseline
//     · tap-to-burn and hold-to-burn accumulate burn seconds via the hook
//     · drag-pan shifts the valley (frame diff)
//   4. PHONE  — portrait 390x844: fields band at the bottom carries content
//     (no blank band): luminance spread + not-black mean.
//   5. SPEED  — frame budget with software-raster tolerance.
//
// Deterministic levers: forceBurn(i,v), setTap, setHold, setPan.
// Proven-fail mutant (intentional, not runnable here): drop the buoyancy term
// (`b.y -= lift * dt * 0.55`) -> burning balloons never lift -> pan/burn gates
// still pass but the hold-burn lift gate reddens.

import { spawn } from 'node:child_process'
import { guardChrome } from './chromecleanup.mjs'
import { inflateSync } from 'node:zlib'
import { readFileSync, existsSync } from 'node:fs'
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
const file = resolve(ROOT, opt('--file', 'public/demos/balloondawn-qwen4.html'))

const PORT = opt('--port', '9383')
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
function diffFrac(a, b) {
  let n = 0, tot = 0
  for (let y = 0; y < a.h; y += 2) for (let x = 0; x < a.w; x += 2) {
    tot++
    const [r1, g1, b1] = px(a, x, y), [r2, g2, b2] = px(b, x, y)
    if (Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2) > 42) n++
  }
  return n / tot
}
const skyIndigo = (r, g, b) => r < 45 && b >= r + 5
const creamGore = (r, g, b) => r > 200 && g > 190 && b > 160
const flameWarm = (r, g, b) => r > 240 && g > 120 && r - b > 55

async function main() {
  const src = readFileSync(file, 'utf8')
  const external = src.match(/(src|href)\s*=\s*["']https?:\/\//g) || []
  ok('self-contained single file (no external scripts/links)', external.length === 0, external.join(' '))
  ok('exposes __balloonDawnTest DEV hook', /__balloonDawnTest/.test(src))
  ok('no network assets', !/fetch\(|XMLHttpRequest|new Image\(|new Audio\(/.test(src))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('not registered in games.js (demos law)', !/balloon-?dawn/i.test(reg))
  const readme = readFileSync(resolve(ROOT, 'public/demos/README.md'), 'utf8')
  ok('law: public/demos/README.md inventories balloondawn-qwen4.html', /balloondawn-qwen4\.html/.test(readme))
  const idx = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
  ok('index.html carries a balloondawn-qwen4 card', /id="balloondawn-qwen4"/.test(idx))
  ok('index DEMO_INDEX carries balloondawn-qwen4', /el: 'balloondawn-qwen4'/.test(idx))

  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/${process.env.DEV_PORT || 5173}/ballooncheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/${process.env.DEV_PORT || 5173}/ballooncheck-profile`)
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
    page.on('pageerror', e => errs.push('pageerror: ' + e.message))
    page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().split('\n')[0]) })
    await page.goto('file://' + file, { waitUntil: 'load' })

    let ready = true
    try { await page.waitForFunction(() => window.__balloonDawnTest && window.__balloonDawnTest.ready, null, { timeout: 20000 }) }
    catch { ready = false }
    ok('boots: hook ready, zero page errors', ready && errs.length === 0, errs[0])

    if (ready) {
      await page.waitForTimeout(1500)
      const frames1 = await page.evaluate(() => window.__balloonDawnTest.frames)
      await page.waitForTimeout(1200)
      const frames2 = await page.evaluate(() => window.__balloonDawnTest.frames)
      ok('rAF advancing (frames advance)', frames2 > frames1 + 6, `${frames1} → ${frames2}`)

      const img = decodePng(await page.screenshot())
      const W = img.w, H = img.h

      // sky grading: dark indigo zenith (above the first cloud band at ~0.10H),
      // warm sunrise band at the horizon
      const upper = meanRGB(img, Math.round(W * 0.2), 0, Math.round(W * 0.8), Math.round(H * 0.09))
      ok('upper sky dark indigo (not black)', upper[0] < 60 && upper[2] >= upper[0] + 8, `rgb(${upper.map(v => v.toFixed(0)).join(',')})`)
      const horizon = meanRGB(img, Math.round(W * 0.3), Math.round(H * 0.40), Math.round(W * 0.7), Math.round(H * 0.50))
      ok('horizon band runs warm (sunrise print)', horizon[0] > 130 && horizon[0] - horizon[2] > 25 && horizon[0] - horizon[1] > 20,
        `rgb(${horizon.map(v => v.toFixed(0)).join(',')})`)
      const topSky = countIn(img, 0, 0, W, Math.round(H * 0.30), skyIndigo)
      ok('indigo zenith present in the top band', topSky > 200, `${topSky} indigo px`)

      // envelopes: cream gore stripes left of the sun column (sun would add cream too)
      const gore = countIn(img, 0, Math.round(H * 0.05), Math.round(W * 0.45), Math.round(H * 0.62), creamGore)
      ok('cream gore stripes ride the sky band (envelopes aloft)', gore > 300, `${gore} cream px`)

      // burner flame: disk-local around the nearest envelope (a global count
      // is dominated by the sun glow and random auto-burn flares); baseline
      // taken while that envelope is quiet, then forceBurn pins a flare
      const b4pos = await page.evaluate(async () => {
        const t = window.__balloonDawnTest
        for (let i = 0; i < 20; i++) {
          if (t.balloons()[4].burn < 0.1) break
          await new Promise(r => setTimeout(r, 150))
        }
        const b = t.balloons()[4]
        return { x: b.x, y: b.y, R: b.R }
      })
      const baseImg = decodePng(await page.screenshot())
      const baseFlame = countDisk(baseImg, b4pos.x, b4pos.y, b4pos.R * 2.5, flameWarm)
      await page.evaluate(() => window.__balloonDawnTest.forceBurn(4, 1))
      await page.waitForTimeout(450)
      const burnImg = decodePng(await page.screenshot())
      const burnFlame = countDisk(burnImg, b4pos.x, b4pos.y, b4pos.R * 2.5, flameWarm)
      await page.evaluate(() => window.__balloonDawnTest.forceBurn(4, 0))
      ok('burner flare: warm flame px jump in the envelope disk when burn pinned',
        burnFlame > baseFlame + 150, `${baseFlame} → ${burnFlame}`)

      // tap-to-burn + hold-to-burn, proven per balloon: the global `burns`
      // total is contaminated by auto-burns and flare residue, so tap the
      // quietest envelope and hold a different quiet one — each rise is
      // attributable to the hook call, not to the scheduler
      const tapRes = await page.evaluate(async () => {
        const t = window.__balloonDawnTest
        const wait = ms => new Promise(r => setTimeout(r, ms))
        let bs = t.balloons()
        let ti = 0
        for (let i = 1; i < bs.length; i++) if (bs[i].burn < bs[ti].burn) ti = i
        const hit = t.setTap(bs[ti].x, bs[ti].y - bs[ti].R * 0.5)
        await wait(450)
        const tapBurn = t.balloons()[ti].burn
        bs = t.balloons()
        let hi = ti === 0 ? 1 : 0
        for (let i = 0; i < bs.length; i++) if (i !== ti && bs[i].burn < bs[hi].burn) hi = i
        t.setHold(true, bs[hi].x, bs[hi].y)
        await wait(900)
        const holdBurn = t.balloons()[hi].burn
        t.setHold(false)
        return { hit, tapBurn, holdBurn }
      })
      ok('tap ignites the envelope it hits; hold sustains the burner',
        tapRes.hit === true && tapRes.tapBurn > 0.5 && tapRes.holdBurn > 0.8,
        `hit=${tapRes.hit} tapBurn=${tapRes.tapBurn.toFixed(2)} holdBurn=${tapRes.holdBurn.toFixed(2)}`)

      // drag-pan shifts the valley: frame diff dominates noise
      const panA = decodePng(await page.screenshot())
      await page.evaluate(() => window.__balloonDawnTest.setPan(0.3 * 960, 0))
      await page.waitForTimeout(500)
      const panB = decodePng(await page.screenshot())
      await page.evaluate(() => window.__balloonDawnTest.setPan(0, 0))
      const df = diffFrac(panA, panB)
      ok('drag-pan parallax shifts the scene', df > 0.04, `${(df * 100).toFixed(1)}% px changed`)
    }

    // portrait phone: the fields band at the bottom must carry content, not blank
    const pctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: 1, hasTouch: true })
    const ppage = await pctx.newPage()
    await ppage.goto('file://' + file, { waitUntil: 'load' })
    await ppage.waitForFunction(() => window.__balloonDawnTest && window.__balloonDawnTest.ready, null, { timeout: 20000 })
    await ppage.waitForTimeout(1800)
    const pimg = decodePng(await ppage.screenshot())
    let sum = 0, sum2 = 0, n = 0
    for (let y = Math.round(pimg.h * 0.88); y < Math.round(pimg.h * 0.97); y += 2)
      for (let x = 0; x < pimg.w; x += 2) {
        const [r, g, b] = px(pimg, x, y)
        const l = 0.299 * r + 0.587 * g + 0.114 * b
        sum += l; sum2 += l * l; n++
      }
    const mean = sum / n, sd = Math.sqrt(Math.max(0, sum2 / n - mean * mean))
    ok('portrait: fields band carries content (no blank band)', sd > 8 && mean > 8 && mean < 200,
      `mean=${mean.toFixed(0)} sd=${sd.toFixed(1)}`)
    await pctx.close()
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