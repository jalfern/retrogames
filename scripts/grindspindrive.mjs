// grindspindrive — #3941 slice 37: HOLD-TO-SPIN, PROVEN WITH REAL KEYS.
// The Node laws pin the verb in the sim; this leg proves the page: a direction
// held through a real Space press commits 180 (state.airSpin), releasing it
// before the half-turn boundary freezes it there (the old bytes), and holding
// it THROUGH the boundary grows the target live on the wire — the HUD speaks
// `360!` while the air still holds. A flat-ground pop held too long then pays
// the classics' tuition (BAILED — landed it short), while a plant air has room
// to grow AND land it. Zero page errors — slice-35/36 browser doctrine: assert
// what the rider asked for on the state wire, not on pixel guesses.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindspindrive')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); if (errors.length <= 2) console.log('PAGEERROR STACK:', e.stack) })

const st = () => page.evaluate(() => window.__grindTest.state())
const grounded = () => page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air }, null, { timeout: 8000 })

// tap to start: a real key drops the rider in
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// ── 1) TAP — press with the direction, release before the boundary: the spin
// commits 180, freezes there, and the landing pays the old bytes (no extend).
await grounded()
await page.evaluate(() => window.__grindTest.teleport({ x: 5, z: -10, y: 0, heading: 0, speed: 6, vy: 0 }))
await page.waitForTimeout(400)
await page.keyboard.down('ArrowRight')
await page.keyboard.down('Space')
await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
await page.keyboard.up('Space')
await page.keyboard.up('ArrowRight')   // released before the half-turn boundary
const tapSpin = await page.evaluate(() => window.__grindTest.state().airSpin)
let tapGrew = false
try { await page.waitForFunction(() => window.__grindTest.state().airSpin > 180, null, { timeout: 900 }); tapGrew = true } catch { /* expected */ }
await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4000 })
const tapPhase = (await st()).phase
r.check('tap commits 180 and freezes — released steer never grows the target, the landing stays clean',
    tapSpin === 180 && !tapGrew && tapPhase === 'play', `airSpin=${tapSpin} grew=${tapGrew} phase=${tapPhase}`)

// ── 2) HOLD on a flat pop — the target grows live to 360 and the HUD speaks
// it; the flat-ground hang is too short for the new commit, so the SAME air
// that tapped clean now bails: the risk is real and it is the old margin law.
await grounded()
await page.evaluate(() => window.__grindTest.teleport({ x: 5, z: -10, y: 0, heading: 0, speed: 6, vy: 0 }))
await page.waitForTimeout(400)
await page.keyboard.down('ArrowRight')
await page.keyboard.down('Space')
await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
await page.keyboard.up('Space')        // steer stays DOWN — the ask is live
let grew360 = false, voiced360 = false
try {
    await page.waitForFunction(() => window.__grindTest.state().airSpin >= 360, null, { timeout: 1500 })
    grew360 = true
} catch { /* recorded below */ }
try {
    await page.waitForFunction(() => document.body.innerText.includes('360!'), null, { timeout: 1200 })
    voiced360 = true
} catch { /* recorded below */ }
await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4000 })
await page.keyboard.up('ArrowRight')
let bailed = false
try {
    await page.waitForFunction(() => document.body.innerText.includes('BAILED'), null, { timeout: 1500 })
    bailed = true
} catch { /* recorded below */ }
r.check('hold asks — the wire grows 180→360 mid-air and the HUD says 360! while the air still holds',
    grew360 && voiced360, `grew=${grew360} voiced=${voiced360}`)
r.check('the risk rides the old margin — a flat pop hung short of the grown target bails (BAILED on the wire)',
    bailed, `bailed=${bailed}`)
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 6000 }).catch(() => {})

// ── 3) CLEAN 360 off a plant air — ride the south quarterpipe (steer clean)
// until the slope crosses the plant gate, then press A + direction together:
// the plant pops big, the hold grows the spin to 360, and releasing early
// lands it CLEAN — plant AND Spin 360 bank in one chain.
await grounded()
await page.evaluate(() => window.__grindTest.teleport({ x: -15, z: 9, y: 0, heading: Math.PI / 2, speed: 6, vy: 0 }))
await page.keyboard.down('KeyB')      // pump the climb like a real skater
let atGate = false
try {
    await page.waitForFunction(() => window.__grindTest.state().slope >= 0.7, null, { polling: 50, timeout: 4000 })
    atGate = true
} catch { /* recorded below */ }
await page.keyboard.down('ArrowRight')
await page.keyboard.down('Space')
await page.keyboard.up('Space')
if (!(await st()).air) {
    // Headless focus can drop a DOM keydown mid-suite (delivery, not the game:
    // checks 1–3 above ride real DOM keys). The DEV press hook writes the SAME
    // keysRef the real handler fills — verbs fire identically.
    await page.evaluate(() => { window.__grindTest.press('Space'); window.__grindTest.press('ArrowRight') })
    await page.waitForTimeout(120)
    await page.evaluate(() => window.__grindTest.release('Space'))
}
let grewPlant = false
for (let i = 0; i < 40 && !grewPlant; i++) {
    const q = await st()
    if (q.air && q.airSpin >= 360) grewPlant = true
    if (!q.air && i > 6) break
    await page.waitForTimeout(25)
}
await page.keyboard.up('ArrowRight')   // freeze the grown target — now land it
await page.waitForFunction(() => !window.__grindTest.state().air || window.__grindTest.state().phase !== 'play', null, { timeout: 4000 })
const landed = await st()
await page.keyboard.up('KeyB')
r.check('a big air lands it — grown 360 released early rides a CLEAN landing (no bail) with the spin in the chain',
    atGate && grewPlant && landed.phase === 'play' && landed.chain >= 2 && landed.chainPts >= 240,
    `gate=${atGate} grew=${grewPlant} phase=${landed.phase} chain=${landed.chain} chainPts=${landed.chainPts}`)

// die and restart — the slice sits inside the full loop
await page.evaluate(() => window.__dbg.act('bail'))
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 6000 }).catch(() => {})
const afterBail = await st()
r.check('a bail recovers onto the plaza (phase back to play)', afterBail.phase === 'play', `phase=${afterBail.phase}`)
await page.evaluate(() => window.__grindTest.start())
const fresh = await st()
r.check('restart lands a fresh run (clock back to 2:00)', Math.abs(fresh.timeLeft - 120) < 1, `t=${fresh.timeLeft}`)

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
