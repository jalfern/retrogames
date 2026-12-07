// grindcrouch — THE LONG CROUCH, PROVEN ON THE PAGE (#3941 slice 139).
// grindcheck proves the law in Node: ↓ on a fast flat multiplies the two drag
// losses by CROUCH_KEEP, halves steering authority, forfeits the push, and adds
// nothing. This drives the REAL render and shows the verb is LIVE in the browser:
// the cabinet's crouch channel charges under ↓ and releases after it, the board
// measurably bleeds less speed per second while committed than the same ride
// without it (and never more — the honest ceiling), and the same steer really
// sweeps a narrower arc.
//
// The plaza is a real park: a straight line reaches a transition in about a
// second, so the proof INTERLEAVES short ↓ pulses across one long drive and fits
// the decay per governed pair (grounded, flat by the law's own 0.18 bound, above
// CROUCH_MIN), phase tagged by the live channel itself. Advisory: only the CI
// `static` job blocks merges (AGENTS.md rule 3).
//
// Run: DEV_PORT=5173 node scripts/grindcrouch.mjs   (needs `npm run dev`)
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { CROUCH_MIN, CROUCH_STEER } from '../src/games/GrindCity/sim.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=7`, hook: '__grindTest', wait: 500, viewport: { width: 1280, height: 720 }, dsf: 1 })
const r = new Report('grindcrouch')
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const state = () => page.evaluate(() => window.__grindTest.state())
const governed = (s) => s && s.screen === 'play' && !s.air && !s.grinding && !s.manual && Math.abs(s.slope) < 0.18 && s.speed >= CROUCH_MIN

// 1 — boot clean into attract, and the channel is asleep there (play-only tell).
const attract = []
for (let i = 0; i < 20; i++) { const s = await state(); if (s) attract.push(s); await page.waitForTimeout(80) }
r.check('boots clean into attract — live samples, channel asleep, no page errors',
    attract.length >= 8 && errors.length === 0 && Math.max(...attract.map((s) => s.crouch || 0)) <= 0.05,
    `${attract.length} attract samples, crouch max ${Math.max(...attract.map((s) => s.crouch || 0)).toFixed(2)}; errors: ${errors.slice(0, 2).join(' | ') || 'none'}`)
await page.keyboard.press('Space')
await page.waitForTimeout(700)

// 2 — one long drive, ↓ pulsed (0.5 s on / 0.5 s off, kick-winds between so the
// board stays above the floor). B is never held INSIDE a window: a live push
// would add speed to the measurement and defeat the no-gift check.
async function wind(ms = 1400) { await page.keyboard.down('ShiftLeft'); await page.waitForTimeout(ms); await page.keyboard.up('ShiftLeft') }
const drive = []
const t0 = Date.now()
let held = false
while (Date.now() - t0 < 14000) {
    if (drive.length && drive[drive.length - 1].speed < CROUCH_MIN + 0.6) { await wind(900) }
    if (!held && ((Date.now() - t0) % 1000) < 500) { await page.keyboard.down('ArrowDown'); held = true }
    else if (held && ((Date.now() - t0) % 1000) >= 500) { await page.keyboard.up('ArrowDown'); held = false }
    const s = await state()
    if (s) drive.push({ ...s, wall: Date.now() })
    await page.waitForTimeout(40)
}
if (held) await page.keyboard.up('ArrowDown')

const g = drive.filter(governed)
const committed = g.filter((s) => (s.crouch || 0) > 0.5)
const bare = g.filter((s) => (s.crouch || 0) <= 0.05)
r.check('the ride offers governed ground both ways — ≥10 samples above the floor with the posture on and off (seed 7)',
    committed.length >= 10 && bare.length >= 10,
    `${g.length} governed samples: ${committed.length} committed, ${bare.length} bare`)

// 3 — per-pair decay fits, phase by phase. Only consecutive governed samples of
// the SAME phase count, so terrain and pulses never mix into a rate.
function rates(phase) {
    const out = []
    for (let i = 1; i < g.length; i++) {
        const a = g[i - 1], b = g[i]
        const pa = (a.crouch || 0) > 0.5, pb = (b.crouch || 0) > 0.5
        if (pa !== pb) continue
        const dt = (b.wall - a.wall) / 1000
        if (dt <= 0.02 || dt > 0.25) continue
        out.push({ committed: pa, rate: (a.speed - b.speed) / dt })
    }
    return out.filter((x) => x.committed === phase)
}
const med = (a) => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)] }
const rLow = med(rates(true).map((x) => x.rate))
const rBare = med(rates(false).map((x) => x.rate))
r.check('the honest keep, live — committed pairs bleed strictly less speed per second than bare pairs, and never gain (no gift)',
    !Number.isNaN(rLow) && !Number.isNaN(rBare) && rates(true).length >= 8 && rates(false).length >= 8
    && rLow >= -0.02 && rLow < rBare - 0.02,
    `median decay ${rBare.toFixed(3)} m/s² bare → ${rLow.toFixed(3)} m/s² committed over ${rates(false).length}/${rates(true).length} pairs`)

// 4 — the posture visibly occupies the rig and lets go cleanly.
const maxLow = Math.max(...g.map((s) => s.crouch || 0))
await page.waitForTimeout(800)
const after = (await Promise.all(Array.from({ length: 8 }, state))).filter(Boolean)
const maxAfter = Math.max(...after.map((s) => s.crouch || 0))
r.check('the rig wears the posture and releases it — the channel charges to full and returns to zero after ↓',
    maxLow >= 0.9 && maxAfter <= 0.05, `channel ${maxLow.toFixed(2)} committed → ${maxAfter.toFixed(2)} released`)

// 5 — the cost is live too: held steering sweeps a narrower arc committed.
async function sweep(steer, withLow) {
    if (withLow) await page.keyboard.down('ArrowDown')
    await page.keyboard.down(steer)
    const seg = []
    const end = Date.now() + 800
    while (Date.now() < end) { const s = await state(); if (s) seg.push(s); await page.waitForTimeout(40) }
    await page.keyboard.up(steer)
    if (withLow) await page.keyboard.up('ArrowDown')
    const ok = seg.filter((s) => governed(s) || (s.screen === 'play' && !s.air && !s.grinding && !s.manual))
    return ok.length >= 4 ? Math.abs(ok[ok.length - 1].heading - ok[0].heading) : null
}
await wind(1500)
const sBare = await sweep('ArrowRight', false)
await wind(1500)
const sLow = await sweep('ArrowRight', true)
r.check('the cost is live — the same held steer sweeps a narrower arc committed (authority CROUCH_STEER = ' + CROUCH_STEER + ')',
    sBare !== null && sLow !== null && sBare > 0.15 && sLow < sBare * (CROUCH_STEER + 0.25),
    `steer sweep ${sBare === null ? 'n/a' : sBare.toFixed(3)} rad bare → ${sLow === null ? 'n/a' : sLow.toFixed(3)} rad committed`)

if (sLow !== null) {
    await page.keyboard.down('ArrowDown'); await page.waitForTimeout(450)
    await page.screenshot({ path: '/tmp/forge/grindcrouch-low.png' }); await page.keyboard.up('ArrowDown')
    console.log('shot  committed posture → /tmp/forge/grindcrouch-low.png')
}

// 6 — clean session end to end.
r.check('zero page errors across boot / attract / start / drive / release',
    errors.length === 0, errors.slice(0, 3).join(' | '))

r.exit(browser)
