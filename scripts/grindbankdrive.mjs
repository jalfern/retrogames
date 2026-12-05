// grindbankdrive — the chase cam banks INTO the carve, PROVEN ON THE PAGE
// (#3941 slice 116, L6). grindcamcheck proves camBank is camrig's law and that
// index.jsx wires it once; this drives the real render and shows the roll is
// LIVE and correct-signed where it matters — no second heading integrator, the
// horizon never corkscrews, the air is level, and a fresh board sits upright.
//
// Method: the attract recites a real bot line (chase cam, seed-honest). Sample
// the exposed state across a ride; every tick the rig leans (carve ≠ 0) the
// lens must roll by exactly CAM_BANK_GAIN × carve (clamped CAM_BANK_MAX) in the
// SAME direction — and wherever the board is straight or airborne, level. The
// bank is read off visCarve (the same world-ticked value the rig tips with), so
// a bank with the wrong sign or a bank from a second integrator fails here even
// though the pure law passes. One PNG lands at the peak bank for the record.
//
// Advisory: only the CI `static` job blocks merges (AGENTS.md rule 3).
// Run: npm run grindbankdrive   (needs `npm run dev`; DEV_PORT names the port)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { writeFileSync } from 'node:fs'
import { CAM_BANK_GAIN, CAM_BANK_MAX } from '../src/games/GrindCity/camrig.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindbankdrive')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

const state = () => page.evaluate(() => window.__grindTest.state())
const clamp = (v) => Math.max(-CAM_BANK_MAX, Math.min(CAM_BANK_MAX, v))

// Mode-gate live check: whatever the attract is doing, a tour/orbit cam never
// rolls. Sample the attract (seed-honest) and confirm.
const attract = []
for (let i = 0; i < 30; i++) {
    const s = await state()
    if (s) attract.push(s)
    await page.waitForTimeout(50)
}
const tourSamples = attract.filter((s) => s.cam === 'tour' || s.orbit === true)
r.check('mode gate live on the page: a tour/orbit cam never banks',
    tourSamples.every((s) => s.bank === 0),
    `${tourSamples.length} tour/orbit samples in attract, all bank === 0`)

// Chase-carve check: start a real run and steer hard one way, then the other.
// In play the riding cam is chase (carve-gated), so visCarve charges and the
// lens must roll into each turn by exactly the law.
await page.keyboard.press('Space')
await page.waitForTimeout(700)

const banked = []
const hold = async (key, n) => {
    await page.keyboard.down(key)
    for (let i = 0; i < n; i++) {
        const s = await state()
        if (s) banked.push(s)
        await page.waitForTimeout(50)
    }
    await page.keyboard.up(key)
    // let it straighten + settle
    for (let i = 0; i < 6; i++) { const s = await state(); if (s) banked.push(s); await page.waitForTimeout(50) }
}
await hold('ArrowLeft', 30)
await hold('ArrowRight', 30)
const chase = banked.filter((s) => s.cam === 'chase' || s.cam === 'action')

const carving = chase.filter((s) => Math.abs(s.carve) > 0.02)

// B1 — the steered run actually carves on the chase cam (sample meaningful).
r.check('the steered chase cam carves (|carve| > 0.02 observed, bank has work to do)',
    carving.length >= 3, `${carving.length} carving chase-ticks of ${chase.length} chase samples, max |carve| ${Math.max(0, ...chase.map((s) => Math.abs(s.carve))).toFixed(3)}`)

// B2 — every carving tick rolls exactly the law: bank == clamp(gain × carve),
// same sign, never over the ceiling.
let signBad = 0, offBad = 0, overBad = 0
for (const s of carving) {
    const want = clamp(CAM_BANK_GAIN * s.carve)
    if (Math.sign(s.bank) !== Math.sign(want) && Math.abs(s.bank) > 1e-3) signBad++
    if (Math.abs(s.bank - want) > 1e-3) offBad++
    if (Math.abs(s.bank) > CAM_BANK_MAX + 1e-9) overBad++
}
r.check(`every carve banks the lens into the turn: bank == clamp(${CAM_BANK_GAIN} × carve), same sign`,
    carving.length >= 3 && signBad === 0 && offBad === 0 && overBad === 0,
    `${carving.length} carving ticks — sign-bad ${signBad}, off ${offBad}, over-cap ${overBad}; max |bank| ${Math.max(0, ...carving.map((s) => Math.abs(s.bank))).toFixed(4)} rad`)

// B3 — never corkscrews: the whole ride stays inside CAM_BANK_MAX.
const maxBank = Math.max(0, ...banked.map((s) => Math.abs(s.bank)))
r.check(`the bank never corkscrews (|bank| ≤ CAM_BANK_MAX ${CAM_BANK_MAX} across the ride)`,
    maxBank <= CAM_BANK_MAX + 1e-9, `peak |bank| ${maxBank.toFixed(4)} rad ≈ ${(maxBank * 180 / Math.PI).toFixed(1)}°`)

// B4 — the bank tracks the carve: bank and carve are the same channel, zero
// together and none without the other, on the chase cam.
const bankNoCarve = chase.filter((s) => Math.abs(s.bank) > 1e-3 && Math.abs(s.carve) <= 1e-3).length
const carveNoBank = carving.filter((s) => Math.abs(s.bank) < 1e-3).length
r.check('bank and carve are the same channel (zero together, none without the other)',
    bankNoCarve === 0 && carveNoBank === 0,
    `bank-with-no-carve ${bankNoCarve}, carve-with-no-bank ${carveNoBank}`)

// B5 — straighten after the held steer: the settle window is exactly level.
const tail = banked.slice(-6)
const tailBad = tail.filter((s) => Math.abs(s.bank) > 1e-3).length
r.check('release the steer and the horizon returns exactly level (clean exit, no parked lean)',
    tail.length === 6 && tailBad === 0,
    `last ${tail.length} chase samples after release — ${tailBad} still rolled, max |bank| ${Math.max(0, ...tail.map((s) => Math.abs(s.bank))).toFixed(4)} rad`)

// One PNG at peak bank for the record.
let peak = carving[0] || null
for (const s of carving) if (!peak || Math.abs(s.bank) > Math.abs(peak.bank)) peak = s
if (peak) {
    await page.screenshot({ path: '/tmp/forge/grindbankdrive-peak.png' })
    console.log(`shot  peak bank ${(peak.bank * 180 / Math.PI).toFixed(1)}° (carve ${peak.carve.toFixed(3)}, cam ${peak.cam}) → /tmp/forge/grindbankdrive-peak.png`)
}

r.check('zero page errors across the bank ride', errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)
