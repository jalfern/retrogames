#!/usr/bin/env node
// grindspinshout — THE SPIN GETS ITS SHOUT, PROVEN WITH REAL KEYS (#3941 slice 122).
// THPS (PS1, 1999) prints the rotation word for every paid turn — bare at one,
// numbered beyond. The Node laws pin the cabinet rule; this leg proves the page:
// a steered-180 bank shouts SPIN! (the wire pays `Spin` — slice 3's bytes — and
// mid-air the ask stayed silent, #5020 read = commit); slice 37's proven plant
// route lands a grown 360 and shouts SPIN 360! verbatim; when a spin AND a flip
// pay the SAME bank the corner stack lists EVERY paid name (#10865 retired the
// single slot — KICKFLIP! AND SPIN! each get their own entry, the spin still
// counting in the chain); and the manual — part of the vocabulary since slice
// 130 — speaks its rung too. Zero page errors; assert the state wire and the
// stack element, not pixels.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindspinshout')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)) })

const st = () => page.evaluate(() => window.__grindTest.state())
const grounded = () => page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air }, null, { timeout: 8000 })
const FLAT = { x: -4, z: 6, y: 0, heading: Math.PI / 2, speed: 10, vy: 0 }
// #10865 — the names live in the corner stack now (data-q="trickstack"): one
// row per paid name, the container's opacity is the stack's. shout() is exact
// per row; the dark check is the stack empty (it banks with the line).
const shout = (text, ms = 4000) => page.waitForFunction((t) => {
    const el = document.querySelector('[data-q="trickstack"]')
    if (!el || parseFloat(el.style.opacity || '0') === 0) return false
    return Array.from(el.children).some((c) => c.textContent === t)
}, text, { timeout: ms }).then(() => true).catch(() => false)
const stackDark = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="trickstack"]')
    return !el || !(parseFloat(el.style.opacity || '0') > 0)
})
// the manual speaks its rung — any MANUAL-family word (plain MANUAL! or a
// numbered rung, the rung's ` +SPEED` tail optional) counts;
// grindmanualshout's bankText law, on the stack.
const manualSpoken = (ms = 800) => page.waitForFunction(() => {
    const el = document.querySelector('[data-q="trickstack"]')
    if (!el || parseFloat(el.style.opacity || '0') === 0) return false
    return Array.from(el.children).some((c) => /^MANUAL( \d+)?!( \+SPEED)?$/.test(c.textContent))
}, null, { timeout: ms }).then(() => true).catch(() => false)

// the round trip, real keys (grindcabdrive's proven shape): flat lane at speed
// 10, steer held through the pop tick (spin commits steer·180 at takeoff),
// released once airborne so slice 37's hold-extension stays out of it.
// `flick` taps B in the air.
const roundTrip = async (dir, { flick = false } = {}) => {
    await grounded()
    // let the PREVIOUS bank's word leave the stack before judging darkness —
    // the stack banks with the line (its own clean-ride clock), not this leg's
    // ask (leg 3's SPIN 360! would otherwise still be standing at the pop).
    await page.waitForFunction(() => {
        const el = document.querySelector('[data-q="trickstack"]')
        return !el || !(parseFloat(el.style.opacity || '0') > 0)
    }, null, { timeout: 3000 }).catch(() => {})
    await page.waitForFunction(() => window.__grindTest.state().manualT <= 0, null, { timeout: 3000 }).catch(() => {})
    await page.evaluate((p) => window.__grindTest.teleport(p), { ...FLAT })
    await page.waitForTimeout(400)
    let dark = true
    await page.keyboard.down(dir)
    await page.keyboard.down('Space')
    try {
        await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
        await page.keyboard.up('Space')
        if (!await stackDark()) dark = false
        await page.keyboard.up(dir)
        if (flick) {
            await page.keyboard.down('KeyB')
            await page.waitForFunction(() => window.__grindTest.state().airFlip, null, { timeout: 1200 }).catch(() => {})
            await page.keyboard.up('KeyB')
        }
    } catch { /* recorded below as a dead air */ }
    await page.keyboard.up('Space').catch(() => {})
    const land = await grounded().then(() => st()).catch(() => null)
    return { dark, land }
}

// tap to start: a real key drops the rider in
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// ── 1) THE BARE WORD — a spin-only bank says SPIN!
const a1 = await roundTrip('ArrowRight')
const spin1 = await shout('SPIN!')
r.check('a spin-only bank shouts SPIN! — the steered 180 pays slice-3 bytes (trick:Spin) and the corner stack says the wire name verbatim, uppercased, fired only at the bank: mid-air the stack stayed dark (#3941 slice 122, #5020 read = commit, #10865)',
    a1.dark && spin1 && a1.land && a1.land.stance === 'switch',
    `dark=${a1.dark} shout=${spin1} stance=${a1.land && a1.land.stance}`)

// ── 2) THE NUMBERED RUNG — slice 37's proven plant route, and the word rides
// the landing. South quarterpipe: pump the climb, plant at the gate, hold the
// steer through the boundary so the target grows to 360, release early, land it.
await grounded()
await page.evaluate(() => window.__grindTest.teleport({ x: -15, z: 9, y: 0, heading: Math.PI / 2, speed: 6, vy: 0 }))
await page.keyboard.down('KeyB')      // pump the climb like a real skater
let atGate = false
try {
    await page.waitForFunction(() => window.__grindTest.state().slope >= 0.7, null, { polling: 50, timeout: 4000 })
    atGate = true
} catch { /* recorded below */ }
const chainBefore = (await st()).chain
await page.keyboard.down('ArrowRight')
await page.keyboard.down('Space')
await page.keyboard.up('Space')
if (!(await st()).air) {
    // headless focus can drop a DOM keydown mid-suite (grindspindrive's own
    // fallback): the DEV press hook writes the SAME keysRef the real handler fills.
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
const landedPlant = await st()
await page.keyboard.up('KeyB')
const spin360 = await shout('SPIN 360!')
r.check('the numbered rung shouts too — a grown 360 landed clean off a plant air pays trick:Spin 360 and the page shouts SPIN 360! verbatim (slice 37\'s route, slice 122\'s word; the sim already banked it, only the cabinet learned to speak)',
    atGate && grewPlant && landedPlant.phase === 'play' && landedPlant.chain >= chainBefore + 2 && spin360,
    `gate=${atGate} grew=${grewPlant} phase=${landedPlant.phase} chain=${chainBefore}→${landedPlant.chain} shout=${spin360}`)

// ── 3) THE STACK TAKES BOTH WORDS — spin AND flip on one bank: the events
// arrive spin-first, and #10865 retired the single slot — the corner stack
// lists EVERY paid name, so KICKFLIP! AND SPIN! each get their own entry while
// the spin still banks its own 40 and stands in the chain apart.
// A fresh line first (start() re-drops the run, regular stance, empty chain)
// — the line above idled out mid-leg and banked, so only a hermetic line can
// count this bank's two tricks.
await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' }, null, { timeout: 8000 })
// the drop-in pops over the edge and pays its entry landing (160) — ride the
// whole entry air BEFORE measuring, or its word lands between the baseline
// read and the pop and the delta counts three.
await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 3000 }).catch(() => {})
await grounded()
await page.waitForFunction(() => window.__grindTest.state().manualT <= 0, null, { timeout: 3000 }).catch(() => {})
await page.waitForTimeout(400)
const cBefore = await st()
const a4 = await roundTrip('ArrowRight', { flick: true })
const flipWins = await shout('KICKFLIP!')
const spinVoiced = await shout('SPIN!', 500)   // #10865: the stack lists both — no slot to win
r.check('when spin and flip pay the SAME bank the stack speaks BOTH — KICKFLIP! and SPIN! each get their own entry (#10865 retired the single slot, no word overwrites another) while the spin banks its own 40 and stands in the chain apart (chain +2, pts +140 at this bank)',
    a4.dark && flipWins && spinVoiced && a4.land
    && a4.land.chain - cBefore.chain >= 2 && a4.land.chainPts - cBefore.chainPts >= 140,
    `dark=${a4.dark} flip=${flipWins} spin=${spinVoiced} chain=${cBefore.chain}→${a4.land.chain} pts=${cBefore.chainPts}→${a4.land.chainPts}`)

// ── 4) the manual speaks its rung too — it PAYS (manualPts climbs while it
// holds) and the manual family joined the shout's vocabulary in slice 130, so
// a plain manual (no steering) releases as Manual and the corner stack says
// MANUAL!. (Slice 122 wrote this leg when the manual sat outside the word set;
// #10865 moves the names to the stack — the word set is no longer "air-naming
// only".) The grace is 0.22 s and a CDP keystroke round trip eats a third
// of it, so arm inside ONE evaluate — read the live countdown and set the same
// keysRef the real handler fills (grindspindrive's sanctioned delivery fallback)
// on the very read that sees the window open.
const setup = await roundTrip('ArrowRight')                          // fresh landing arms the grace
let armed = false
for (let i = 0; i < 240 && !armed; i++) {
    armed = await page.evaluate(() => {
        const s = window.__grindTest.state()
        if (s.phase === 'play' && !s.air && s.manualT > 0.04) { window.__grindTest.press('Space'); return true }
        return false
    })
    if (!armed) await page.waitForTimeout(8)
}
await page.waitForTimeout(60)
let manualOn = false
let ptsSeen = 0
try {
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return !!s.manual }, null, { timeout: 800 })
    manualOn = true
    await page.waitForTimeout(300)
    ptsSeen = (await st()).manualPts || 0
} catch { /* recorded below */ }
await page.evaluate(() => window.__grindTest.release('Space'))
const manualVoiced = await manualSpoken(800)
r.check('the manual speaks its rung too — it pays (manual arms off the landing grace and manualPts climbs), releases as a plain manual, and the corner stack says MANUAL! (the manual family joined the shout\'s vocabulary in slice 130; #10865 moved the names to the stack — the word set is no longer "air-naming only")',
    setup.land && armed && manualOn && ptsSeen > 0 && manualVoiced,
    `armed=${armed} manual=${manualOn} pts=${ptsSeen} word=${manualVoiced}`)

await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/spin-live.png` })
r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
