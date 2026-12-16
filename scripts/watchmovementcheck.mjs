// watchmovementcheck — self-verifying harness for public/demos/watchmovement.html (#4955).
//
// Proves the WATCH MOVEMENT (3D) demo:
//   1. LAW     — self-contained single file (sibling scripts credits.js/feedback.js only),
//                no network src/href, not registered in games.js, index card + DEMO_INDEX
//                entry + credits card + creditscheck roster.
//   2. TRAIN   — the wheel ratios measured from sample(t): barrel −ω0/6, center +ω0,
//                third −8ω0, fourth +60ω0, crown +ω0/6 (ω0 = 2π/3600 rad/s), and the
//                info() revPerHour declaration agrees with the measured motion.
//   3. ESCAPE  — coupled escapement (#5103 stage 1): the wheel dwells LOCKED on
//                the banking, recoils RECOIL·PITCH in the unlock window, sweeps
//                exactly one pitch (−PITCH = −π/20, half-tooth) during the fork
//                flip and relocks — net −PITCH per beat, mean rate −0.4π rad/s
//                = −720·ω0. The tick is scheduled on the visual relock.
//   4. BALANCE — 4 Hz (28,800 vph): peak/zero/period laws from sample(t), and
//                the amplitude is the sample's own balAmp (mainspring torque).
//   4b. MAINSPRING (#5156) — the reserve drains with sim time; W winds it back;
//                the balance amplitude and tick loudness follow the reserve
//                (run down < 65% of full, wound ≈ 270°); holding the barrel on
//                the phone leg winds too, and the whole feature frames in view.
//   5. FORK    — the pallet fork banks at ±0.075 rad (alternating sign), is
//                pinned on the banking for >=55% of every beat, flips only
//                inside the balance-zero window (|balance| <= FLIP_WIN), and
//                the flip completes within 14 ms.
//   5b. MESH   — slip-free train inheritance: fourth ≡ −escape/12, third ≡
//                escape/90, center ≡ −escape/720, barrel ≡ escape/4320 — every
//                wheel is its own uniform rate plus the escape deviation.
//   5c. TICK   — tickAt(k) lands exactly on the relock of beat k, 1/BEATS apart.
//   6. LIVE    — boots clean (ready hook, sim time advances, draws, shadow rig OK, zero
//                page errors), explode opens and closes, setCam moves the rig, mute flips.
//   7. PHONE   — 390x844 boots clean and the canvas fills the viewport.
//   8. DOF     — the depth-of-field post pass renders (scene FBO healthy), its
//                focus tracks the zoom, and the sharp core narrows when the
//                camera zooms in (banded CoC: uInner tracks focus, #5451).
//   8b. ANATOMY (#5226 stage 5) — club teeth on all four wheel types, the fork
//                riding the post at the escape-wheel plane, a stacked hairspring
//                spiral, and explode labels with leader lines that stay
//                on-screen and clear of the hint/HUD at 390x844.
//   9. STACK (#5451 stage 6) — the thin sandwich read off the real build
//                calls: every meshing pair overlaps in tooth-band z, every
//                arbor seats in its plate jewel and its highest top jewel,
//                every strut clears every tooth sweep in plan — and
//                --mutant outofplane (third wheel lifted out of plane) must
//                turn the tooth-band law red.
//
// Kinematics are analytic in t, so gates 2–5 need no real-time waiting.

import { guardChrome } from './chromecleanup.mjs'
import { readFileSync } from 'node:fs'
import { plantNew, pull } from './lib/mutateguard.mjs'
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

/* stack laws (#5451 stage 6), pure functions over info() data so the normal
   run and the mutant run judge the same way. bandOf maps a MESH_INFO gear name
   ('centerWheel'/'centerPinion') to the STACK entry's tooth band. */
const bandOf = (name, stack) => {
  const gear = name.replace(/(Wheel|Pinion)$/, '')
  const e = stack.find(x => x.gear === gear)
  if (!e) return null
  return name.endsWith('Pinion') ? e.pinion : e.wheel
}
const bandOverlaps = (mesh, stack) => mesh.map(m => {
  const ba = bandOf(m.a, stack), bb = bandOf(m.b, stack)
  const ov = ba && bb ? Math.min(ba[1], bb[1]) - Math.max(ba[0], bb[0]) : -1
  return { pair: `${m.a}x${m.b}`, ov }
})

// --- MUTANT: out-of-plane third wheel must turn the tooth-band law red
const mutArg = ['--mutant', '--mutate'].map((f) => process.argv.indexOf(f)).find((i) => i >= 0) ?? -1
if (mutArg >= 0 && process.argv[mutArg + 1] === 'outofplane') {
  const needle = 'z: 1.90, rRoot: 1.0925' // third wheel spec
  if (!html.includes(needle)) { console.error('mutant: needle not found in page'); process.exit(1) }
  const TMP = 'public/demos/.wm-mutant-tmp.html'
  plantNew(resolve(ROOT, TMP), html.replace(needle, 'z: 2.45, rRoot: 1.0925'))
  let caught = false, detail = ''
  try {
    const mb = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--mute-audio'] })
    try {
      const mp = await mb.newPage()
      await mp.goto('file://' + resolve(ROOT, TMP))
      await mp.waitForFunction('window.__watchmovementTest && window.__watchmovementTest.ready', null, { timeout: 8000 })
      const d = await mp.evaluate(() => {
        const i = window.__watchmovementTest.info()
        return { mesh: i.mesh, stack: i.stack }
      })
      const ovs = bandOverlaps(d.mesh, d.stack)
      detail = ovs.map(o => `${o.pair} ${o.ov.toFixed(3)}`).join(', ')
      caught = ovs.some(o => o.ov < 0.02)
    } finally { await mb.close() }
  } finally {
    pull(resolve(ROOT, TMP))
    guardChrome()
  }
  console.log(caught
    ? `MUTANT CAUGHT: out-of-plane third wheel breaks the tooth-band law (${detail})`
    : `MUTANT SURVIVED: tooth-band law still green (${detail})`)
  process.exit(caught ? 0 : 1)
}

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
const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox', '--mute-audio'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto(URL)
  await page.waitForFunction('window.__watchmovementTest && window.__watchmovementTest.ready', null, { timeout: 8000 })

  const kin = await page.evaluate(() => {
    const T = window.__watchmovementTest
    const TAU = Math.PI * 2, W0 = TAU / 3600
    const PITCH = Math.PI / 20, BEATS = 8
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

    // --- coupled escapement (#5103 stage 1). Constants are read from the page
    // (info().escapement) so the laws test structure, not restated literals.
    const E = info.escapement // { bank, flipS, flipWin, unlockS, recoil, tickLag }
    const FLIP_V = E.flipS * BEATS, UNLOCK_V = E.unlockS * BEATS
    const RW0 = -UNLOCK_V - FLIP_V / 2, RW1 = -FLIP_V / 2 // recoil window, beat phase
    const nearE = 1e-9

    // relock landings: tickLag after each crossing the wheel sits exactly one
    // pitch further on — escape(k/8 + tickLag) === -PITCH*(k+1), k = 0..16
    let relockOk = true, worstRelock = 0
    for (let k = 0; k <= 16; k++) {
      const e = s(k / BEATS + E.tickLag).escape
      const want = -PITCH * (k + 1)
      if (!near(e, want, nearE)) { relockOk = false; worstRelock = Math.max(worstRelock, Math.abs(e - want)) }
    }
    // recoil: at the top of the unlock hump — halfway between dwell end and
    // sweep start — the wheel has backed up exactly RECOIL*PITCH
    let recoilOk = true
    for (let k = 1; k <= 8; k++) {
      const tPeak = k / BEATS - (E.unlockS + E.flipS) / 2
      if (!near(s(tPeak).escape, -PITCH * k + PITCH * E.recoil, nearE)) recoilOk = false
    }
    // per-beat phase scan (512 steps per beat): locked dwell constant between
    // relock and unlock-start, escape monotone except inside the recoil
    // window, bounded to [-PITCH*(k+1), -PITCH*k + RECOIL*PITCH]
    let dwellOk = true, monoOk = true, boundsOk = true, worstBound = 0
    for (let k = 0; k <= 15; k++) {
      const land = -PITCH * (k + 1)
      if (!near(s(k / BEATS + E.tickLag).escape, land, nearE)) dwellOk = false
      if (!near(s((k + 1 + RW0) / BEATS).escape, land, nearE)) dwellOk = false
      const hi = -PITCH * k + PITCH * E.recoil, lo = -PITCH * (k + 1)
      let prev = s((k - 0.5) / BEATS).escape
      for (let i = 0; i <= 512; i++) {
        const v = -0.5 + i / 512
        const e = s((k + v) / BEATS).escape
        worstBound = Math.max(worstBound, e - hi, lo - e)
        if (e > hi + 1e-9 || e < lo - 1e-9) boundsOk = false
        if (e > prev + 1e-9 && !(v > RW0 - 1e-9 && v < RW1 + 1e-9)) monoOk = false
        prev = e
      }
    }

    // BALANCE: 4 Hz — peak at 1/16, zero at 1/8, trough at 3/16, period 1/4 s.
    // The amplitude is the mainspring's torque (#5156), so peaks are measured
    // against each sample's own balAmp, and balAmp must sit inside the declared
    // [ampMin, ampFull] window.
    const bal = k => s(k).balance
    const balOk = near(bal(1 / 16), s(1 / 16).balAmp, 1e-9) && near(bal(1 / 8), 0, 1e-9)
      && near(bal(3 / 16), -s(3 / 16).balAmp, 1e-9) && near(bal(0.30), bal(0.05), 1e-9)
    let ampOk = true, ampWinOk = true
    const MS = info.mainspring
    for (let i = 0; i <= 1000; i++) {
      const a = s(i / 1000)
      if (Math.abs(a.balance) > a.balAmp + 1e-9) ampOk = false
      if (a.balAmp < MS.ampMin - 1e-9 || a.balAmp > MS.ampFull + 1e-9) ampWinOk = false
    }

    // FORK: banked at ±E.bank (alternating sign), pinned on the banking for
    // most of every beat, flipping only inside the balance-zero window
    let forkOk = true, forkPos = false, forkNeg = false
    let pinCount = 0, flipWinOk = true
    for (let i = 0; i <= 4000; i++) {
      const a = s(i / 1000), f = a.fork
      if (Math.abs(f) > E.bank + 1e-12) forkOk = false
      if (f > E.bank * 0.99) forkPos = true
      if (f < -E.bank * 0.99) forkNeg = true
      if (Math.abs(Math.abs(f) - E.bank) < 1e-9) pinCount++
      if (Math.abs(Math.abs(f) - E.bank) >= 1e-9 && Math.abs(a.balance) > E.flipWin + 1e-9) flipWinOk = false
    }
    const pinFrac = pinCount / 4001 // >= 0.55 required (actual ~0.92)

    // flip duration: scan a crossing at 0.25 ms resolution; the unpinned span
    // (fork actually travelling) must be <= 14 ms — acceptance, ~FLIP_S actual
    let flipDurOk = true, flipDur = 0
    for (const k of [1, 2, 3, 4]) {
      let moving = 0
      for (let i = -80; i <= 80; i++) {
        const f = s(k / BEATS + i / 4000).fork
        if (Math.abs(Math.abs(f) - E.bank) > 1e-9) moving++
      }
      flipDur = Math.max(flipDur, moving / 4000)
      if (moving / 4000 > 0.014 + 1e-6) flipDurOk = false
    }

    // MESH: slip-free inheritance — every wheel is its uniform rate plus the
    // escape deviation, so these identities hold to FP precision
    let meshOk = true
    for (let i = 0; i <= 400; i++) {
      const a = s(i * 0.017)
      if (!near(a.fourth, -a.escape / 12, 1e-9)) meshOk = false
      if (!near(a.third, a.escape / 90, 1e-9)) meshOk = false
      if (!near(a.center, -a.escape / 720, 1e-9)) meshOk = false
      if (!near(a.barrel, a.escape / 4320, 1e-9)) meshOk = false
    }

    // TICK: the click is scheduled on the visual relock — tickAt(k) is the
    // instant the wheel has just slammed home, evenly spaced 1/BEATS apart
    let tickOk = true
    for (let k = 0; k <= 16; k++) {
      const tt = T.tickAt(k)
      if (!near(tt, k / BEATS + E.tickLag, 1e-12)) tickOk = false
      if (!near(s(tt).escape, -PITCH * (k + 1), nearE)) tickOk = false
    }
    if (!near(T.tickAt(5) - T.tickAt(4), 1 / BEATS, 1e-12)) tickOk = false

    return {
      train, declOk, escMean, escMeanOk,
      relockOk, worstRelock, recoilOk, dwellOk, monoOk, boundsOk, worstBound,
      balOk, ampOk, ampWinOk, forkOk, forkPos, forkNeg, pinFrac, flipWinOk, flipDurOk, flipDur,
      meshOk, tickOk,
      info: { tris: info.tris, groups: info.groups.length, beatHz: info.beatHz, pitch: info.pitch, balAmp: info.balAmp, balHz: info.balHz, errors: info.errors, shadowOK: T.state().shadowOK },
    }
  })

  ok('train: wheel ratios measured from sample(t)', Object.values(kin.train).every(Boolean), JSON.stringify(kin.train))
  ok('train: info() revPerHour declaration agrees', kin.declOk, JSON.stringify(kin.info))
  ok('escape: mean rate is -720*w0 over whole beats', kin.escMeanOk, `${kin.escMean.toFixed(6)} rad/s`)
  ok('escape: relock lands on -PITCH*(k+1), tickLag after each crossing', kin.relockOk, `worst |d| ${kin.worstRelock}`)
  ok('escape: recoil peaks at +RECOIL*PITCH mid-unlock', kin.recoilOk)
  ok('escape: locked dwell constant from relock to unlock-start', kin.dwellOk)
  ok('escape: monotone except inside the recoil window (16-beat phase scan)', kin.monoOk)
  ok('escape: never exceeds one pitch + recoil per beat', kin.boundsOk, `worst overshoot ${kin.worstBound.toExponential(2)}`)
  ok('balance: 4 Hz, amplitude = sample balAmp (peak/zero/trough/period)', kin.balOk)
  ok('balance: amplitude never exceeded (1000-point sweep)', kin.ampOk)
  ok('balance: amplitude inside the declared torque window', kin.ampWinOk)
  ok('fork: banked at +-0.075 rad, both signs occur', kin.forkOk && kin.forkPos && kin.forkNeg, `pos=${kin.forkPos} neg=${kin.forkNeg}`)
  ok('fork: pinned on the banking >=55% of every beat', kin.pinFrac >= 0.55, `${(kin.pinFrac * 100).toFixed(1)}% pinned`)
  ok('fork: flips only inside the balance-zero window', kin.flipWinOk)
  ok('fork: flip completes within 14 ms', kin.flipDurOk, `worst span ${(kin.flipDur * 1000).toFixed(2)} ms`)
  ok('mesh: slip-free identities fourth=-esc/12 third=esc/90 center=-esc/720 barrel=esc/4320', kin.meshOk)
  ok('tick: click scheduled on the visual relock, 8/s', kin.tickOk)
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
  ok('dof: shallow when zoomed in (sharp core shrinks past 2x)', dofNear.dofInner * 2 < dofFar.dofInner, `${dofFar.dofInner.toFixed(2)} -> ${dofNear.dofInner.toFixed(2)}`)
  // stage 6 (#5451): banded circle-of-confusion — uInner tracks focus at a
  // fixed fraction (clamp(fd*0.20)) and uOuter adds the blur skirt, so the
  // sharp core scales with distance instead of smearing the whole train
  const rFar = dofFar.dofInner / dofFar.dofFocus, rNear = dofNear.dofInner / dofNear.dofFocus
  ok('dof: banded CoC — sharp core tracks focus (inner/focus 0.12..0.30)',
    rFar > 0.12 && rFar < 0.30 && rNear > 0.12 && rNear < 0.30,
    `far ${rFar.toFixed(3)}, near ${rNear.toFixed(3)}`)
  ok('dof: banded CoC shader wired (uInner/uOuter)', /uInner/.test(html) && /uOuter/.test(html))

  // --- ANATOMY (#5226 stage 5): club teeth on all four wheel types, the fork
  // riding the post at the escape-wheel plane, and a stacked hairspring spiral
  const anat = await page.evaluate(() => {
    const i = window.__watchmovementTest.info()
    return { teeth: i.teeth, forkPlane: i.forkPlane, hairspring: i.hairspring }
  })
  const tinfo = anat.teeth || {}
  const wheelOk = ['center', 'third', 'fourth', 'escape'].every(k =>
    tinfo[k] && tinfo[k].pts === 14 && tinfo[k].root > 0.05 && tinfo[k].head > 0.05 && tinfo[k].head > tinfo[k].root)
  ok('anatomy: club-tooth profile (14 pts, domed head wider than neck) on center/third/fourth/escape',
    wheelOk, JSON.stringify(tinfo))
  const [fz0, fz1] = anat.forkPlane || []
  // escape wheel turns at z 2.62 thick 0.06 (teeth 2.59..2.65); the fork body
  // must straddle that plane and sit above the post top (2.56), not at the plate
  ok('anatomy: pallet fork rides the post at the escape-wheel plane (straddles 2.59..2.65)',
    fz0 > 2.5 && fz0 <= 2.59 && fz1 >= 2.65 && fz1 < 3.0, JSON.stringify(anat.forkPlane))
  const hs = anat.hairspring || {}
  ok('anatomy: hairspring is a stacked spiral (>=8 turns, pitch 1.2..3x band width, inside the collet)',
    hs.turns >= 8 && hs.pitch > hs.w * 1.2 && hs.pitch < hs.w * 3 && hs.z0 >= 3.38 && hs.z1 <= 3.52,
    JSON.stringify(hs))

  // --- STACK (#5451 stage 6): the thin sandwich, read off the real build
  // calls the page collects into info().stack / .jewels / .struts
  const stk = await page.evaluate(() => {
    const i = window.__watchmovementTest.info()
    return { mesh: i.mesh, stack: i.stack, jewels: i.jewels, struts: i.struts }
  })
  const ovs = bandOverlaps(stk.mesh, stk.stack)
  ok('stack: every meshing pair overlaps in tooth-band z (>=0.02)',
    ovs.every(o => o.ov >= 0.02), ovs.map(o => `${o.pair} ${o.ov.toFixed(3)}`).join(', '))
  // pivot seating: each arbor ends inside a plate jewel below and the highest
  // top jewel above, at its own xy (0.01 tolerance)
  const near2 = (j, e) => Math.abs(j.x - e.cx) < 0.011 && Math.abs(j.y - e.cy) < 0.011
  let seatOk = true
  const seatBad = []
  for (const e of stk.stack) {
    if (!e.arbor) continue
    const lo = stk.jewels.find(j => j.kind === 'plate' && near2(j, e)
      && e.arbor[0] >= j.zBot - 0.01 && e.arbor[0] <= j.zTop + 0.01)
    const tops = stk.jewels.filter(j => j.kind === 'top' && near2(j, e))
    const top = tops.length ? tops.reduce((a, b) => (a.zTop >= b.zTop ? a : b)) : null
    const seated = !!lo && !!top && e.arbor[1] >= top.zBot - 0.01 && e.arbor[1] <= top.zTop + 0.01
    if (!seated) seatBad.push(e.gear)
    seatOk = seatOk && seated
  }
  ok('stack: every arbor seats in its plate jewel and its highest top jewel',
    seatOk, seatBad.length ? `unseated: ${seatBad.join(',')}` : `${stk.stack.filter(e => e.arbor).length} arbors seated`)
  // strut clearance: a strut sharing z with a tooth band must clear the
  // gear's swept circle in plan by >=0.02
  let strutOk = true, worstClear = Infinity, worstPair = ''
  for (const s of stk.struts) {
    for (const e of stk.stack) {
      for (const [band, rTip] of [[e.wheel, e.rTipW], [e.pinion, e.rTipP]]) {
        if (!band || !rTip) continue
        if (s.z1 < band[0] || s.z0 > band[1]) continue // no z overlap: no clash possible
        const clear = Math.hypot(s.x - e.cx, s.y - e.cy) - rTip - s.r
        if (clear < worstClear) { worstClear = clear; worstPair = `${e.gear} vs strut(${s.x},${s.y})` }
        if (clear < 0.02) strutOk = false
      }
    }
  }
  ok('stack: struts clear every tooth sweep in plan (>=0.02)',
    strutOk, `worst ${worstClear.toFixed(3)} — ${worstPair}`)

  // --- MUTE
  const muted = await page.evaluate(() => {
    const T = window.__watchmovementTest
    T.mute(true); const on = T.state().muted
    T.mute(false); const off = T.state().muted
    return { on, off }
  })
  ok('mute: flag flips both ways', muted.on === true && muted.off === false, JSON.stringify(muted))

  // --- MAINSPRING (#5156): reserve drains, W winds it back, amplitude + tick
  // loudness follow the torque. Real-time leg: the amplitude eases on SIN_TAU.
  const ms = await page.evaluate(async () => {
    const T = window.__watchmovementTest
    const sleep = m => new Promise(r => setTimeout(r, m))
    const r0 = T.state().reserve
    await sleep(1200)
    const drained = T.state().reserve
    T.setReserve(0.05)
    await sleep(2300)
    const low = T.sample(0), lowState = T.state()
    for (let i = 0; i < 16; i++) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }))
    await sleep(2300)
    const wound = T.sample(0), woundState = T.state()
    T.setReserve(1)
    await sleep(2300)
    const full = T.sample(0)
    return { r0, drained, low, lowState, wound, woundState, full }
  })
  ok('mainspring: reserve drains with sim time', ms.r0 > ms.drained && ms.r0 - ms.drained > 0.002,
    `${ms.r0.toFixed(4)} -> ${ms.drained.toFixed(4)}`)
  ok('mainspring: run down shrinks the swing (<65% of full)', ms.low.balAmp < 0.65 * 4.712,
    `balAmp ${ms.low.balAmp.toFixed(3)} vs 4.712 full`)
  ok('mainspring: W winds — amplitude blooms back', ms.woundState.reserve > ms.lowState.reserve + 0.4 && ms.wound.balAmp > 3.4,
    `reserve ${ms.lowState.reserve.toFixed(3)} -> ${ms.woundState.reserve.toFixed(3)}, balAmp ${ms.wound.balAmp.toFixed(3)}`)
  ok('mainspring: tick loudness follows amplitude', ms.low.tickLoud < 0.85 && ms.full.tickLoud > 0.99,
    `loud ${ms.low.tickLoud.toFixed(3)} -> ${ms.full.tickLoud.toFixed(3)}`)
  ok('mainspring: fully wound restores 270°', ms.full.balAmp > 4.6 && ms.full.balAmp <= 4.712 + 1e-9,
    `balAmp ${ms.full.balAmp.toFixed(3)}`)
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
  // framing (#5156 stage 2): the whole feature — balance, barrel, bridges, crown —
  // projects inside the 390x844 viewport; nothing cropped, no letterbox bands
  const pts = await ph.evaluate(() => window.__watchmovementTest.screenPoints())
  const inFrame = Object.values(pts).every(p => p && p[0] > 10 && p[0] < 380 && p[1] > 10 && p[1] < 834)
  ok('phone: whole feature framed in view', inFrame, JSON.stringify(pts))
  // holding the barrel winds the mainspring (pointer-hold path, real time)
  const hold = await ph.evaluate(() => {
    const T = window.__watchmovementTest
    T.setReserve(0.2)
    const p = T.screenPoints().barrel
    return { before: T.state().reserve, x: p[0], y: p[1] }
  })
  await ph.mouse.move(hold.x, hold.y)
  await ph.mouse.down()
  await ph.waitForTimeout(900)
  const held = await ph.evaluate(() => window.__watchmovementTest.state())
  await ph.mouse.up()
  ok('phone: holding the barrel winds', held.barrelHold === true && held.reserve > hold.before + 0.06,
    `reserve ${hold.before.toFixed(3)} -> ${held.reserve.toFixed(3)}`)
  // explode labels + leader lines (#5226 stage 5): at 390x844 every visible
  // label sits inside the viewport, clear of the hint/HUD rects, with a leader
  // line running from its red dot back to the part's projected anchor
  await ph.evaluate(() => window.__watchmovementTest.setExplode(true))
  await ph.waitForFunction('window.__watchmovementTest.state().explodeT > 0.9', null, { timeout: 8000 })
  await ph.waitForTimeout(400)
  const leads = await ph.evaluate(() => {
    const hint = document.getElementById('hint').getBoundingClientRect()
    const hud = document.getElementById('hud').getBoundingClientRect()
    const W = innerWidth, H = innerHeight
    const lines = [...document.querySelectorAll('#leaders line')].map(l => ({
      x2: +l.getAttribute('x2'), y2: +l.getAttribute('y2'),
      op: +l.getAttribute('opacity') || 0,
    }))
    const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    let visible = 0, inside = 0, clear = 0, linked = 0
    const boxes = []
    for (const el of document.querySelectorAll('.lbl')) {
      if (+getComputedStyle(el).opacity < 0.5) continue
      visible++
      const r = el.getBoundingClientRect()
      boxes.push(r)
      if (r.left >= -1 && r.top >= -1 && r.right <= W + 1 && r.bottom <= H + 1) inside++
      if (!hit(r, hint) && !hit(r, hud)) clear++
      // the dot sits at (left+2.5, top+6) of the label box; the line ends there
      if (lines.some(l => l.op > 0.05 && Math.abs(l.x2 - (r.left + 2.5)) < 4 && Math.abs(l.y2 - (r.top + 6)) < 4)) linked++
    }
    // mutual overlap (#5267): the mid-screen cluster used to smear into one
    // block of text; every pair of visible label boxes must now be disjoint
    // (1 px tolerance for subpixel rounding)
    let overlaps = 0
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j]
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlaps++
    }
    return { visible, inside, clear, linked, overlaps, lineCount: lines.filter(l => l.op > 0.05).length, hint: [hint.top, hint.bottom] }
  })
  ok('phone: explode labels all on-screen at 390x844', leads.visible >= 10 && leads.inside === leads.visible, JSON.stringify(leads))
  ok('phone: explode labels clear of hint/HUD', leads.clear === leads.visible, JSON.stringify(leads))
  ok('phone: explode labels never overlap each other', leads.overlaps === 0, JSON.stringify(leads))
  ok('phone: every explode label has a leader line to its part',
    leads.linked === leads.visible && leads.lineCount >= leads.visible, JSON.stringify(leads))
  ok('phone: zero page errors', perr.length === 0, perr.join(' | '))
  await ph.close()
} finally {
  await browser.close()
  guardChrome()
}

const fails = results.filter(r => !r.pass)
console.log(fails.length ? `\n${fails.length} GATE(S) RED` : `\nall ${results.length} gates green`)
process.exit(fails.length ? 1 : 0)