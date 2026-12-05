// watchmovementcheck — self-verifying harness for public/demos/watchmovement.html (#4955).
//
// Proves the WATCH MOVEMENT (3D) demo:
//   1. LAW     — self-contained single file (sibling scripts credits.js/feedback.js only),
//                no network src/href, not registered in games.js, index card + DEMO_INDEX
//                entry + credits card + creditscheck roster.
//   2. TRAIN   — the wheel ratios measured from sample(t): barrel −ω0/6, center +ω0,
//                third −8ω0, fourth +60ω0, crown +ω0/6 (ω0 = 2π/3600 rad/s), and the
//                info() revPerHour declaration agrees with the measured motion.
//   3. ESCAPE  — the escape wheel steps: exactly −PITCH (half-tooth, π/20) net per beat
//                at the 8 beat boundaries of a second×2, an unlock counter-rotation
//                (hump) inside the beat, never more than one pitch per beat, and the
//                impulse completes within the beat — mean rate −0.4π rad/s = −720·ω0.
//   4. BALANCE — 4 Hz at ±270° (28,800 vph): peak/zero/period laws from sample(t).
//   5. FORK    — the pallet fork stays banked at ±0.075 rad and flips sign with the balance.
//   6. LIVE    — boots clean (ready hook, sim time advances, draws, shadow rig OK, zero
//                page errors), explode opens and closes, setCam moves the rig, mute flips.
//   7. PHONE   — 390x844 boots clean and the canvas fills the viewport.
//   8. DOF     — the depth-of-field post pass renders (scene FBO healthy), its
//                focus tracks the zoom, and the in-focus band narrows when the
//                camera zooms in (the #4955 follow-up's "shallow when zoomed").
//
// Kinematics are analytic in t, so gates 2–5 need no real-time waiting.

import { guardChrome } from './chromecleanup.mjs'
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

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const FILE = 'public/demos/watchmovement.html'
const URL = 'file://' + resolve(ROOT, FILE)
const results = []
const ok = (name, pass, detail) => {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`)
}

const html = readFileSync(resolve(ROOT, FILE), 'utf8')
const idx = readFileSync(resolve(ROOT, 'public/demos/index.html'), 'utf8')

// --- LAW (static)
{
  const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1])
  const bad = srcs.filter(s => !/^(credits|feedback)\.js$/.test(s))
  ok('law: self-contained', bad.length === 0, bad.join(',') || srcs.join(','))
  const net = [...html.matchAll(/(?:src|href)="(https?:)?\/\//g)]
  ok('law: no network assets', net.length === 0)
  const games = readFileSync(resolve(ROOT, 'src/config/games.js'), 'utf8')
  ok('law: not in games.js', !/watchmovement/i.test(games))
  ok('law: index card', idx.includes('id="watchmovement"') && idx.includes('watchmovement.html'))
  ok('law: DEMO_INDEX entry', /el:\s*'watchmovement'/.test(idx))
  ok('law: credits card', /window\.DEMO_CREDITS\s*=/.test(html) && /src="credits\.js"/.test(html))
  const credits = readFileSync(resolve(ROOT, 'scripts/creditscheck.mjs'), 'utf8')
  ok('law: creditscheck roster', /'watchmovement'/.test(credits))
}

// --- KINEMATICS (analytic laws from the page's own sample(t))
const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(URL)
  await page.waitForFunction('window.__watchmovementTest && window.__watchmovementTest.ready', null, { timeout: 8000 })

  const kin = await page.evaluate(() => {
    const T = window.__watchmovementTest
    const TAU = Math.PI * 2, W0 = TAU / 3600
    const PITCH = Math.PI / 20, BEATS = 8, BAL_AMP = 4.712, BANK = 0.075
    const s = T.sample
    const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps

    // TRAIN: finite-difference rates over 600 s against the declared ratios
    const t2 = 600
    const a = s(0), b = s(t2)
    const rate = k => (b[k] - a[k]) / t2
    const train = {
      barrel: near(rate('barrel'), -W0 / 6, 1e-12),
      center: near(rate('center'), W0, 1e-12),
      third: near(rate('third'), -8 * W0, 1e-12),
      fourth: near(rate('fourth'), 60 * W0, 1e-12),
      crown: near(rate('crown'), W0 / 6, 1e-12),
    }
    // info() declaration must agree with the MEASURED motion (cross-check, not a
    // restatement): declared rev/h * w0 === measured rad/s for each wheel
    const info = T.info()
    const decl = info.revPerHour
    const declOk = near(decl.barrel, -1 / 6) && near(decl.center, 1) && near(decl.third, -8)
      && near(decl.fourth, 60) && near(decl.escape, -720)
      && near(rate('barrel'), decl.barrel * W0, 1e-12) && near(rate('center'), decl.center * W0, 1e-12)
      && near(rate('third'), decl.third * W0, 1e-12) && near(rate('fourth'), decl.fourth * W0, 1e-12)
    // escape mean over whole beats: n beats of exactly -PITCH => -8*PITCH rad/s = -720*W0
    const nB = 16
    const escMean = (s(nB / BEATS).escape - s(0).escape) / (nB / BEATS)
    const escMeanOk = near(escMean, -BEATS * PITCH, 1e-9) && near(-BEATS * PITCH, -720 * W0, 1e-12)

    // ESCAPE stepping at beat boundaries: escape(n/8) === -PITCH*n exactly, n = 0..16
    let boundsOk = true, worstBound = 0
    for (let n = 0; n <= 16; n++) {
      const e = s(n / BEATS).escape
      const want = -PITCH * n
      if (!near(e, want, 1e-9)) { boundsOk = false; worstBound = Math.max(worstBound, Math.abs(e - want)) }
    }
    // unlock hump: just after a beat the escape counter-rotates (+0.1*PITCH at u=0.075)
    const u75 = 0.075 / BEATS
    const humpBase = s(0).escape
    const humpPeak = s(u75).escape
    const humpOk = near(humpPeak - humpBase, PITCH * 0.10, 1e-9)
    // impulse completes inside the beat: at u=0.55 the wheel already sits at -(n+1)*PITCH
    const u55 = 0.55 / BEATS
    const impOk = near(s(u55).escape, -PITCH, 1e-9)
    // never more than one pitch per beat: sweep 4 s at 1/512 s, escape monotone at
    // beat ends and bounded below by -(n+1)*PITCH - eps inside beat n
    let overOk = true
    let prev = s(0).escape
    for (let i = 1; i <= 4 * 512; i++) {
      const t = i / 512
      const e = s(t).escape
      const n = Math.floor(t * BEATS)
      if (e > -PITCH * n + PITCH * 0.10 + 1e-9) overOk = false   // hump cap
      if (e < -PITCH * (n + 1) - 1e-9) overOk = false            // one pitch per beat cap
      if (e > prev + 1e-9 && t * BEATS % 1 > 0.15 + 1e-9) overOk = false // no reversal after impulse
      prev = e
    }

    // BALANCE: 4 Hz, ±270° — peak at 1/16, zero at 1/8, trough at 3/16, period 1/4 s
    const bal = k => s(k).balance
    const balOk = near(bal(1 / 16), BAL_AMP, 1e-9) && near(bal(1 / 8), 0, 1e-9)
      && near(bal(3 / 16), -BAL_AMP, 1e-9) && near(bal(0.30), bal(0.05), 1e-9)
    let ampOk = true
    for (let i = 0; i <= 1000; i++) {
      const v = Math.abs(s(i / 1000).balance)
      if (v > BAL_AMP + 1e-9) ampOk = false
    }

    // FORK: banked at ±BANK, both signs occur across one oscillation
    let forkOk = true, forkPos = false, forkNeg = false
    for (let i = 0; i <= 1000; i++) {
      const f = s(i / 250).fork
      if (Math.abs(f) > BANK + 1e-12) forkOk = false
      if (f > BANK * 0.99) forkPos = true
      if (f < -BANK * 0.99) forkNeg = true
    }

    return {
      train, declOk, escMean, escMeanOk, boundsOk, worstBound, humpOk, impOk, overOk,
      balOk, ampOk, forkOk, forkPos, forkNeg,
      info: { tris: info.tris, groups: info.groups.length, beatHz: info.beatHz, pitch: info.pitch, balAmp: info.balAmp, balHz: info.balHz, errors: info.errors, shadowOK: T.state().shadowOK },
    }
  })

  ok('train: wheel ratios measured from sample(t)', Object.values(kin.train).every(Boolean), JSON.stringify(kin.train))
  ok('train: info() revPerHour declaration agrees', kin.declOk, JSON.stringify(kin.info))
  ok('escape: mean rate is -720*w0 over whole beats', kin.escMeanOk, `${kin.escMean.toFixed(6)} rad/s`)
  ok('escape: lands on -PITCH*n at every beat boundary', kin.boundsOk, `worst |d| ${kin.worstBound}`)
  ok('escape: unlock hump counter-rotates +0.1*PITCH', kin.humpOk)
  ok('escape: impulse completes within the beat', kin.impOk)
  ok('escape: never exceeds one pitch per beat (4 s sweep)', kin.overOk)
  ok('balance: 4 Hz at +-270 deg (peak/zero/trough/period)', kin.balOk)
  ok('balance: amplitude never exceeded (1000-point sweep)', kin.ampOk)
  ok('fork: banked at +-0.075 rad, flips with the balance', kin.forkOk && kin.forkPos && kin.forkNeg, `pos=${kin.forkPos} neg=${kin.forkNeg}`)
  ok('boots: geometry + shadow rig declared', kin.info.tris > 0 && kin.info.groups >= 8 && kin.info.shadowOK === true && kin.info.errors === 0, JSON.stringify(kin.info))

  // --- LIVE: sim clock advances, zero page errors
  const t0 = await page.evaluate(() => window.__watchmovementTest.state().simT)
  await page.waitForTimeout(600)
  const st = await page.evaluate(() => window.__watchmovementTest.state())
  ok('live: sim clock advances', st.simT > t0, `${t0.toFixed(3)} -> ${st.simT.toFixed(3)}`)
  ok('live: drawing calls happened', st.draws > 0, `draws=${st.draws}`)
  ok('live: zero page errors', errors.length === 0, errors.join(' | '))

  // --- EXPLODE: opens, then closes back
  await page.evaluate(() => window.__watchmovementTest.setExplode(true))
  await page.waitForFunction('window.__watchmovementTest.state().explodeT > 0.5', null, { timeout: 6000 })
  await page.evaluate(() => window.__watchmovementTest.setExplode(false))
  await page.waitForFunction('window.__watchmovementTest.state().explodeT < 0.15', null, { timeout: 6000 })
  ok('explode: opens to 1 and returns to 0', true)

  // --- CAM: setCam snaps the rig
  const cam = await page.evaluate(() => {
    window.__watchmovementTest.setCam(1.2, 0.5, 6.0)
    const s = window.__watchmovementTest.state()
    return { yaw: s.yaw, pitch: s.pitch, dist: s.dist }
  })
  ok('cam: setCam moves yaw/pitch/dist', Math.abs(cam.yaw - 1.2) < 1e-6 && Math.abs(cam.pitch - 0.5) < 1e-6 && Math.abs(cam.dist - 6.0) < 1e-6, JSON.stringify(cam))

  // --- DOF: post pass healthy, focus tracks the zoom, band narrows zoomed-in
  await page.evaluate(() => window.__watchmovementTest.setCam(0.35, 0.92, 9.2))
  await page.waitForTimeout(300)
  const dofFar = await page.evaluate(() => window.__watchmovementTest.state())
  await page.evaluate(() => window.__watchmovementTest.setCam(0.35, 0.92, 3.4))
  await page.waitForTimeout(300)
  const dofNear = await page.evaluate(() => window.__watchmovementTest.state())
  ok('dof: post pass renders (scene FBO healthy)', dofNear.dofOK === true, JSON.stringify({ dofOK: dofNear.dofOK }))
  ok('dof: focus distance tracks the zoom', dofFar.dofFocus > dofNear.dofFocus * 1.5, `${dofFar.dofFocus.toFixed(2)} vs ${dofNear.dofFocus.toFixed(2)}`)
  ok('dof: shallow when zoomed in (in-focus band shrinks past 2x)', dofNear.dofRange * 2 < dofFar.dofRange, `${dofFar.dofRange.toFixed(2)} -> ${dofNear.dofRange.toFixed(2)}`)

  // --- MUTE
  const muted = await page.evaluate(() => {
    const T = window.__watchmovementTest
    T.mute(true); const on = T.state().muted
    T.mute(false); const off = T.state().muted
    return { on, off }
  })
  ok('mute: flag flips both ways', muted.on === true && muted.off === false, JSON.stringify(muted))
  await page.close()

  // --- PHONE leg
  const ph = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const perr = []
  ph.on('pageerror', e => perr.push(String(e)))
  await ph.goto(URL)
  await ph.waitForFunction('window.__watchmovementTest && window.__watchmovementTest.ready', null, { timeout: 8000 })
  await ph.waitForTimeout(500)
  const fills = await ph.evaluate(() => {
    const cv = document.getElementById('gl')
    const r = cv.getBoundingClientRect()
    return r.width >= 388 && r.height >= 842
  })
  ok('phone: canvas fills viewport', fills)
  ok('phone: zero page errors', perr.length === 0, perr.join(' | '))
  await ph.close()
} finally {
  await browser.close()
  guardChrome()
}

const fails = results.filter(r => !r.pass)
console.log(fails.length ? `\n${fails.length} GATE(S) RED` : `\nall ${results.length} gates green`)
process.exit(fails.length ? 1 : 0)