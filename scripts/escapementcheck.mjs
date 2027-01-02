// escapementcheck — self-verifying harness for public/demos/escapement.html (#13537).
//
// Proves the Swiss lever escapement demo:
//   1. LAW     — self-contained single file (siblings credits.js / feedback.js only),
//                no external src/href, NOT registered in games.js (demos law), exposes
//                the __escapementTest DEV hook, ships a DEMO_CREDITS card + credits.js +
//                feedback.js, is linked from the demos index (card id + DEMO_INDEX)
//                and inventoried in public/demos/README.md.
//   2. BOOTS   — Canvas 2D init, DEV hook ready, rAF frames advancing, zero page errors.
//   3. PHYSICS — the coupled contact simulation measured over 30 simulated seconds:
//                exactly 150 beats (18,000 A/h, 2.5 Hz, 12° of wheel per beat), measured
//                rate within 2 A/h of 18,000, deviation within ±3 s/day, amplitude
//                270–300°, max contact overlap < 1 px, total wheel travel = beats×12°
//                (no skipped tooth), one fork relock per beat, and the movement fits
//                inside the plate/inlay rings.
//   4. HUD     — the live readouts show the measured rate to one decimal, the signed
//                fast/slow deviation, amplitude/frequency, 12.00°/beat and overlap.
//   5. CONTROLS— reset returns to t=0 / beats=0, pause stops time, resume restarts,
//                the slow-motion slider maps 2→0.02× … 100→1×, labels toggle.
//   6. AUDIO   — Web Audio unlocks on the first click, one synthesized tick/tock per
//                fork relock at 1×, and the Sound button mutes/unmutes it.
//   7. PIXELS  — the scene is not blank; brass/gold and ruby pixels read from the
//                framebuffer.
//   8. PHONE   — 390×844 boots clean, no overflow, labels default off, canvas fills.
//
// Motion gates drive the deterministic DEV hook (reset + advance(n seconds)), never
// wall-clock sleeps; only the audio gate runs the real-time loop at 1× for ~1.3 s.
//
// Usage: node scripts/escapementcheck.mjs [--file <path>] [--shots <dir>] [--json]
// Needs system Chrome at the hardcoded path (same as the other demo checks).

import { spawn } from 'node:child_process'
import { guardChrome } from './chromecleanup.mjs'
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { decodePng } from './lib/png.mjs'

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
const file = resolve(ROOT, opt('--file', 'public/demos/escapement.html'))
const shots = opt('--shots', null)
if (!existsSync(file)) { console.error(`missing ${file}`); process.exit(1) }
const url = 'file://' + file
const PORT = opt('--port', '9391')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const results = []
const ok = (name, pass, detail) => { results.push({ name, pass, detail }); if (!asJson) console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`) }

const px = (img, x, y) => { const i = (y * img.w + x) * img.bpp; return [img.px[i], img.px[i + 1], img.px[i + 2]] }
function countIn(img, pred) {
  let n = 0
  for (let y = 0; y < img.h; y += 2) for (let x = 0; x < img.w; x += 2) {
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
const saveShot = (buf, name) => {
  if (!shots) return
  mkdirSync(resolve(shots), { recursive: true })
  writeFileSync(resolve(shots, name), buf)
}

async function main() {
  // ---- static law checks (no browser) ----
  const src = readFileSync(file, 'utf8')
  const external = src.match(/(src|href)\s*=\s*["']https?:\/\//g) || []
  ok('self-contained single file (no external scripts/links)', external.length === 0, external.join(' '))
  const reg = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  const regPaths = [...reg.matchAll(/path:\s*['"]([^'"]+)['"]/gi)].map(m => m[1].toLowerCase())
  ok('not registered in games.js (demos law, Jon 2026-10-19)',
    !regPaths.some(p => p.split('/').includes('escapement')) && !/escapement/i.test(reg))
  ok('exposes __escapementTest DEV hook', /__escapementTest/.test(src))
  ok('ships a DEMO_CREDITS card + credits.js + feedback.js',
    /window\.DEMO_CREDITS/.test(src) && /<script src="credits\.js"><\/script>/.test(src) &&
    /<script src="feedback\.js"><\/script>/.test(src))
  const indexSrc = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')
  ok('demos index links it (card id + href + DEMO_INDEX entry)',
    /id="escapement"/.test(indexSrc) && /base \+ 'escapement\.html'/.test(indexSrc) &&
    /el:\s*'escapement'/.test(indexSrc))
  const readme = readFileSync(resolve(ROOT, 'public/demos/README.md'), 'utf8')
  ok('inventoried in public/demos/README.md (engine notes)', /escapement\.html/.test(readme))

  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio',
    `--user-data-dir=/tmp/forge/p${process.env.DEV_PORT || 5173}/escapementcheck-profile`, 'about:blank',
  ], { stdio: 'ignore' })
  const cleanup = guardChrome(chrome, `/tmp/forge/p${process.env.DEV_PORT || 5173}/escapementcheck-profile`)
  let browser
  for (let i = 0; i < 40 && !browser; i++) {
    await new Promise(r => setTimeout(r, 500))
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`) } catch { /* retry */ }
  }
  if (!browser) { chrome.kill(); console.error('cannot reach headless Chrome over CDP'); process.exit(1) }

  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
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
    try { await page.waitForFunction(() => window.__escapementTest && window.__escapementTest.ready, null, { timeout: 20000 }) }
    catch { ready = false }
    ok('boots: Canvas 2D + demo init', ready && errs.length === 0, errs[0])

    if (ready) {
      await page.waitForTimeout(1200)
      ok('frames advancing at rAF', await page.evaluate(() => window.__escapementTest.frames > 10))

      // ---- PHYSICS: 30 simulated seconds through the deterministic hook ----
      const run = await page.evaluate(() => {
        const e = window.__escapementTest
        e.setPlaying(false); e.reset()
        const w0 = window.escapement.state.w * 180 / Math.PI
        e.advance(30)
        const m = e.metrics()
        const v = window.escapement.view, g = window.escapement.geometry
        const vx = v.CX + v.MS * (g.B[0] - v.OX)
        const hud = {}
        for (const id of ['mBph', 'mDev', 'mDevSub', 'mAmp', 'mFreq', 'mWheel', 'mPen', 'mPenSub', 'simOut']) {
          hud[id] = document.getElementById(id).textContent
        }
        return {
          m, w0, beats: window.escapement.state.beats, relocks: e.audio().relocks, hud,
          fit: {
            balRight: vx + v.balanceOuterR * v.MS, plateRight: v.CX + v.plateR, inlayRight: v.CX + v.inlayR,
            wheelLeft: v.CX + v.MS * (g.E[0] - v.wheelOuterR - v.OX), inlayLeft: v.CX - v.inlayR,
          },
        }
      })
      const m = run.m
      ok('150 beats in 30 s (18,000 A/h)', run.beats >= 148 && run.beats <= 151, `beats=${run.beats}`)
      ok('measured beat rate within 2 A/h of 18,000', Math.abs(m.bph - 18000) < 2, `${m.bph.toFixed(2)} A/h`)
      ok('rate deviation within ±3 s/day', Math.abs(m.rateDeviation) < 3, `${m.rateDeviation.toFixed(2)} s/day`)
      ok('balance frequency ≈ 2.5 Hz', Math.abs(m.freq - 2.5) < 0.01, `${m.freq.toFixed(3)} Hz`)
      ok('amplitude ±270–300°', m.amplitude > 270 && m.amplitude < 300, `±${m.amplitude.toFixed(1)}°`)
      ok('wheel advance ≈ 12°/beat', Math.abs(m.wheelAdvancePerBeat - 12) < 0.15, `${m.wheelAdvancePerBeat.toFixed(2)}°/beat`)
      const totalAdv = run.w0 - m.wheelDeg
      ok('total wheel travel = beats × 12° (no skipped teeth)',
        totalAdv >= m.beats * 12 - 0.5 && totalAdv <= (m.beats + 1) * 12 + 0.5,
        `${totalAdv.toFixed(2)}° vs ${m.beats}×12°`)
      ok('max contact overlap < 1 px (teeth < 1 px)',
        m.maxPen < 1 && m.maxPenWP < 1, `overlap ${m.maxPen.toFixed(2)} px, teeth ${m.maxPenWP.toFixed(2)} px`)
      ok('one fork relock per beat (the tick source)', run.relocks === run.beats, `relocks=${run.relocks} beats=${run.beats}`)
      ok('balance outer edge clears the inlay ring by ≥10 px',
        run.fit.balRight < run.fit.inlayRight - 10, `edge ${run.fit.balRight.toFixed(1)} < inlay ${run.fit.inlayRight}`)
      ok('balance clears the plate edge/bezel by ≥30 px',
        run.fit.balRight < run.fit.plateRight - 30, `edge ${run.fit.balRight.toFixed(1)} < plate ${run.fit.plateRight}`)
      ok('escape wheel clears the left inlay ring by ≥10 px',
        run.fit.wheelLeft > run.fit.inlayLeft + 10, `wheel ${run.fit.wheelLeft.toFixed(1)} > inlay ${run.fit.inlayLeft}`)

      // ---- HUD readouts match the measured metrics ----
      const hud = run.hud
      const hudRate = parseFloat(hud.mBph.replace(/,/g, ''))
      ok('HUD beat rate shows the true rate to one decimal',
        /^18,000\.\d$/.test(hud.mBph) && Math.abs(hudRate - m.bph) < 0.06, hud.mBph)
      const hudDev = parseFloat(hud.mDev.replace('−', '-'))
      ok('HUD deviation shows the signed rate deviation',
        Math.abs(hudDev - Math.abs(m.rateDeviation)) < 0.06 && /^s\/day (fast|slow|· on rate)$/.test(hud.mDevSub),
        `${hud.mDev} ${hud.mDevSub}`)
      ok('HUD amplitude / frequency / wheel / overlap readouts',
        hud.mAmp.includes('±28') && hud.mFreq === '2.50 Hz' && hud.mWheel === '12.00°' &&
        hud.mPen === m.maxPen.toFixed(2) && hud.mPenSub.includes('teeth ' + m.maxPenWP.toFixed(2)),
        `${hud.mAmp}, ${hud.mFreq}, ${hud.mWheel}/beat, ${hud.mPen} ${hud.mPenSub}`)

      // ---- AUDIO: unlock on first click, tick per relock, Sound button mutes ----
      const a0 = await page.evaluate(() => window.__escapementTest.audio())
      ok('audio is locked before any gesture', a0.started === false && a0.ticks === 0, JSON.stringify(a0))
      await page.mouse.click(720, 450)
      await page.waitForTimeout(120)
      const a1 = await page.evaluate(() => ({
        a: window.__escapementTest.audio(),
        btn: document.getElementById('soundBtn').getAttribute('aria-pressed'),
      }))
      ok('Web Audio unlocks on the first click (Sound button lights)',
        a1.a.started === true && a1.a.state === 'running' && a1.btn === 'true', JSON.stringify(a1))
      await page.evaluate(() => {
        const e = window.__escapementTest
        e.reset(); e.setTimeScale(1); e.setPlaying(true)
      })
      await page.waitForTimeout(1400)
      const r1 = await page.evaluate(() => ({
        a: window.__escapementTest.audio(), beats: window.escapement.state.beats, t: window.escapement.state.t,
      }))
      ok('one synthesized tick/tock per relock at 1×',
        r1.a.ticks >= 3 && r1.a.ticks === r1.a.relocks && r1.a.relocks === r1.beats,
        `ticks=${r1.a.ticks} relocks=${r1.a.relocks} beats=${r1.beats} t=${r1.t.toFixed(2)}`)
      await page.click('#soundBtn')
      const m1 = await page.evaluate(() => ({
        a: window.__escapementTest.audio(), btn: document.getElementById('soundBtn').getAttribute('aria-pressed'),
      }))
      await page.waitForTimeout(700)
      const m2 = await page.evaluate(() => window.__escapementTest.audio())
      ok('Sound button mutes (ticks stop, relocks continue)',
        m1.a.muted === true && m1.btn === 'false' && m2.ticks === m1.a.ticks && m2.relocks > m1.a.relocks,
        `muted=${m1.a.muted} ticks ${m1.a.ticks}→${m2.ticks} relocks ${m1.a.relocks}→${m2.relocks}`)
      await page.click('#soundBtn')
      const m3 = await page.evaluate(() => ({
        a: window.__escapementTest.audio(), btn: document.getElementById('soundBtn').getAttribute('aria-pressed'),
      }))
      await page.waitForTimeout(700)
      const m4 = await page.evaluate(() => window.__escapementTest.audio())
      ok('Sound button unmutes (ticks resume)', m3.a.muted === false && m3.btn === 'true' && m4.ticks > m3.a.ticks,
        `ticks ${m3.a.ticks}→${m4.ticks}`)

      // ---- CONTROLS: pause / resume / reset / slider / labels ----
      await page.evaluate(() => window.__escapementTest.setPlaying(false))
      await page.click('#resetBtn')
      const rst = await page.evaluate(() => ({ t: window.escapement.state.t, beats: window.escapement.state.beats }))
      ok('Reset returns to t=0, beats=0', rst.t === 0 && rst.beats === 0, JSON.stringify(rst))
      await page.click('#playBtn')   // paused → play
      const p1 = await page.evaluate(() => ({
        play: window.__escapementTest.isPlaying(), txt: document.getElementById('playTxt').textContent,
        t: window.escapement.state.t, ticks: window.__escapementTest.audio().ticks,
      }))
      await page.waitForTimeout(450)
      const p2 = await page.evaluate(() => ({
        t: window.escapement.state.t, ticks: window.__escapementTest.audio().ticks,
      }))
      ok('Play button starts the loop (time and ticks advance)',
        p1.play && p1.txt === 'Pause' && p2.t > p1.t + 0.1 && p2.ticks > p1.ticks,
        `t=${p1.t.toFixed(3)}→${p2.t.toFixed(3)} ticks=${p1.ticks}→${p2.ticks}`)
      await page.click('#playBtn')   // playing → pause
      const p3 = await page.evaluate(() => ({
        play: window.__escapementTest.isPlaying(), txt: document.getElementById('playTxt').textContent,
        t: window.escapement.state.t, ticks: window.__escapementTest.audio().ticks,
      }))
      await page.waitForTimeout(400)
      const p4 = await page.evaluate(() => ({
        t: window.escapement.state.t, ticks: window.__escapementTest.audio().ticks,
      }))
      ok('Pause stops time and ticks',
        !p3.play && p3.txt === 'Play' && Math.abs(p4.t - p3.t) < 1e-9 && p4.ticks === p3.ticks,
        `t=${p3.t.toFixed(3)}→${p4.t.toFixed(3)} ticks=${p3.ticks}→${p4.ticks}`)
      await page.click('#playBtn')   // paused → play again
      const p5 = await page.evaluate(() => ({
        play: window.__escapementTest.isPlaying(), txt: document.getElementById('playTxt').textContent,
      }))
      await page.waitForTimeout(450)
      const p6 = await page.evaluate(() => ({
        t: window.escapement.state.t, ticks: window.__escapementTest.audio().ticks,
      }))
      ok('Resume restarts the loop (time and ticks advance)',
        p5.play && p5.txt === 'Pause' && p6.t > p3.t + 0.1 && p6.ticks > p3.ticks,
        `t=${p3.t.toFixed(3)}→${p6.t.toFixed(3)} ticks=${p3.ticks}→${p6.ticks}`)
      await page.evaluate(() => window.__escapementTest.setPlaying(false))
      const sl = await page.evaluate(() => {
        const s = document.getElementById('slow'), out = []
        for (const v of ['2', '100', '50', '12']) {
          s.value = v; s.dispatchEvent(new Event('input', { bubbles: true }))
          out.push({ v, ts: window.__escapementTest.getTimeScale(), label: document.getElementById('slowOut').textContent })
        }
        return out
      })
      ok('Slow-motion slider maps 2→0.02×, 100→1×, 50→0.5×, 12→0.12×',
        sl[0].ts === 0.02 && sl[1].ts === 1 && sl[2].ts === 0.5 && sl[3].ts === 0.12 &&
        sl[0].label === '0.02×' && sl[1].label === '1.00×' && sl[2].label === '0.50×' && sl[3].label === '0.12×',
        sl.map(x => x.v + '→' + x.label).join(' '))
      const lb1 = await page.evaluate(() => document.getElementById('labelsBtn').getAttribute('aria-pressed'))
      await page.click('#labelsBtn')
      const lb2 = await page.evaluate(() => document.getElementById('labelsBtn').getAttribute('aria-pressed'))
      await page.click('#labelsBtn')
      const lb3 = await page.evaluate(() => document.getElementById('labelsBtn').getAttribute('aria-pressed'))
      ok('Labels button toggles callouts', lb1 === 'true' && lb2 === 'false' && lb3 === 'true', `${lb1}→${lb2}→${lb3}`)

      // ---- PIXELS: settle a mid-run pose, read the framebuffer ----
      await page.evaluate(() => {
        const e = window.__escapementTest
        e.reset(); e.setPlaying(false); e.advance(14)
      })
      await page.waitForTimeout(200)
      const buf = await page.screenshot()
      saveShot(buf, 'escapement-desktop.png')
      const img = decodePng(buf)
      const { sd } = lumStats(img)
      ok('scene is not blank (luma spread)', sd > 8, `sd=${sd.toFixed(1)}`)
      const gold = countIn(img, (r, g, b) => r > 150 && g > 110 && b < 160 && r > b + 30 && g > b + 10)
      ok('brass / gold movement reads warm', gold > 200, `${gold} gold px`)
      const ruby = countIn(img, (r, g, b) => r > 110 && r > g * 1.8 && r > b * 1.5 && g < 110)
      ok('ruby pallets / jewels read red', ruby > 20, `${ruby} ruby px`)

      // ---- PHONE: 390×844 boots clean, no overflow, labels default off ----
      const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
      const mp = await mctx.newPage()
      const merrs = []
      mp.on('pageerror', e => { if (!relayNoise(e.message)) merrs.push('pageerror: ' + e.message) })
      mp.on('console', m => {
        if (m.type() === 'error' && !relayNoise(m.text(), m.location())) merrs.push('console: ' + m.text().split('\n')[0])
      })
      await mp.goto(url, { waitUntil: 'load' })
      let mready = true
      try { await mp.waitForFunction(() => window.__escapementTest && window.__escapementTest.ready, null, { timeout: 20000 }) }
      catch { mready = false }
      ok('phone 390×844 boots clean', mready && merrs.length === 0, merrs[0])
      if (mready) {
        await mp.evaluate(() => {
          const e = window.__escapementTest
          e.reset(); e.setPlaying(false); e.advance(14)
        })
        await mp.waitForTimeout(200)
        const mm = await mp.evaluate(() => {
          const r = document.getElementById('view').getBoundingClientRect()
          const sb = document.getElementById('soundBtn').getBoundingClientRect()
          return {
            docW: document.documentElement.scrollWidth, docH: document.documentElement.scrollHeight,
            inner: [innerWidth, innerHeight], labels: document.getElementById('labelsBtn').getAttribute('aria-pressed'),
            canvasCss: [Math.round(r.width), Math.round(r.height)],
            soundInView: sb.width > 0 && sb.height > 0 && sb.right <= innerWidth + 0.5 && sb.bottom <= innerHeight + 0.5,
          }
        })
        ok('phone: no overflow (390×844)', mm.docW <= 390 && mm.docH <= 844, `doc=${mm.docW}×${mm.docH}`)
        ok('phone: labels default off', mm.labels === 'false', mm.labels)
        ok('phone: canvas fills and Sound button stays in view',
          mm.canvasCss[0] >= 340 && mm.canvasCss[1] >= 300 && mm.soundInView,
          `canvas=${mm.canvasCss.join('×')} soundInView=${mm.soundInView}`)
        const mbuf = await mp.screenshot()
        saveShot(mbuf, 'escapement-mobile.png')
      }
      ok('phone: zero page errors', merrs.length === 0, merrs.slice(0, 2).join(' | '))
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
