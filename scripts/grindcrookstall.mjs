#!/usr/bin/env node
// grindcrookstall — THE LAST TWO RAIL WORDS GET THEIR PAGE LEGS (#3941 slice 125).
// The cabinet shouts five rail names (#3941 slice 123) and grindrailshout proved three
// of them live (BOARDSLIDE!, 50-50!, FEEBLE!, plus the roof's own voice). Crooked and
// Stall had driven only on Node (grindcheck q3, the #3289 stall laws, slice-123's five-
// wire law) — this leg rides them with real keys on the live page: a fakie latch on the
// pipe coping takes the held-B grab BACKWARD (the wire says Crooked, never Feeble) and
// the release shouts CROOKED!; a crouch+A AT the coping lip locks the tail in (state
// wire stall:true), a pop past the commit floor pays with the chain alive and shouts
// STALL!; and the same crouch+A on open plaza where no lip lives stays a plain ollie —
// #3289's dead-combo guard proven on the page, not just in Node. Sample the corner
// stack THROUGH the leg (#10865: the word rides the stack while the line is
// unbanked); assert the state wire and the stack element, not pixels. Zero page errors.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindcrookstall')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)) })

const st = () => page.evaluate(() => window.__grindTest.state())
// #10865 — the names live in the corner stack now (data-q="trickstack"): one
// row per paid name, the container's opacity is the stack's. Exact per row.
const litWords = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="trickstack"]')
    if (!el || parseFloat(el.style.opacity || '0') === 0) return []
    return Array.from(el.children).map((c) => c.textContent).filter((t) => !/^\+\d+$/.test(t))
})
const dark = () => page.waitForFunction(() => {
    const el = document.querySelector('[data-q="trickstack"]')
    return !el || !(parseFloat(el.style.opacity || '0') > 0)
}, null, { timeout: 3500 }).then(() => true).catch(() => false)

// plaza ground sits at y 0; the roof deck at ROOF_Y = 2.5 (grindrailshout's map)
const pY = (x, z) => (x <= -4 && x >= -32 && z >= 13.6 && z <= 15 ? 2.5 : 0)

// Settle to a quiet, rideable board before a pose: the previous leg's ride-out
// outlasts its word, the rail lock pins x/z until it ends, and TIME! mid-suite
// needs a fresh line rather than a banked run (grindrailshout's order).
const settle = async () => {
    await dark()
    try { await page.waitForFunction(() => !window.__grindTest.state().grinding, null, { timeout: 5000 }) } catch { /* judged on the leg */ }
    try { await page.waitForFunction(() => !window.__grindTest.state().stall, null, { timeout: 5000 }) } catch { /* judged on the leg */ }
    if ((await st()).screen !== 'play') {
        await page.evaluate(() => window.__grindTest.start())
        await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.screen === 'play' && s.phase === 'play' }, null, { timeout: 8000 })
    }
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air && !s.grinding && !s.stall }, null, { timeout: 8000 }).catch(() => {})
}

// tap to start: a real key drops the rider in, then ride the entry air out
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 3000 }).catch(() => {})
await settle()
r.check('the run starts from the attract with a real key', true)

// ── 1) THE FAKIE WORD — hold B on a BACKWARD rail: the grab is Crooked, and
// the release shouts CROOKED! Pose = grindcheck q3's fakie latch on pipe-near:
// the line runs +z (a→b), the rider travels −z, so travel < 0 and the travel-
// signed grab can only be Crooked — Feeble never gets the wire nor the slot.
const seenC = new Set()
const sampleC = async () => { for (const t of await litWords()) seenC.add(t) }
await settle()
let crookedWire = false, grindingC = false
await page.evaluate((p) => window.__grindTest.teleport(p), { x: -24.6, z: 5, y: pY(-24.6, 5), heading: -Math.PI / 2, speed: 6, vy: 0 })
await page.waitForTimeout(80)
await page.keyboard.down('Space')
try { await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 }) } catch { /* the latch wait judges */ }
for (let k = 0; k < 75 && !grindingC; k++) {
    grindingC = (await st()).grinding
    await sampleC()
    if (!grindingC) await page.waitForTimeout(40)
}
await page.keyboard.up('Space').catch(() => {})
if (grindingC) {
    await page.keyboard.down('KeyB')
    try {
        await page.waitForFunction(() => window.__grindTest.state().railGrab === 'Crooked', null, { timeout: 1500 })
        crookedWire = true
        await page.waitForTimeout(450)               // past the 0.30 s commit floor
    } catch { /* recorded by the check */ }
    await page.keyboard.up('KeyB').catch(() => {})
    // ride the rail out, sampling — the word is spoken at the grab's release and
    // burns while the board keeps sliding (slice-123 lesson 1).
    for (let k = 0; k < 150; k++) {
        await sampleC()
        if (!(await st()).grinding) break
        await page.waitForTimeout(40)
    }
    try { await page.waitForFunction(() => (window.__grindTest.state().manualT || 0) <= 0, null, { timeout: 3000 }) } catch {}
}
const feebleQuiet = !seenC.has('FEEBLE!')
r.check('the fakie grab is named on the page — a backward latch on the pipe coping takes the held-B wire as Crooked (travel sign decides, slice-91 law), and releasing past the commit floor shouts CROOKED! verbatim into the corner stack; the forward word FEEBLE! never appears',
    grindingC && crookedWire && seenC.has('CROOKED!') && feebleQuiet,
    `grind=${grindingC} wireCrooked=${crookedWire} feebleQuiet=${feebleQuiet} seen=${[...seenC]}`)

// ── 2) THE LIP LOCK — crouch + A AT the coping lip stalls the tail in; a pop
// past STALL_COMMIT_T pays the exit with the chain alive and shouts STALL!.
// Approach from INSIDE the pipe climbing toward the coping: the uphill grade
// brakes (a downhill crawl accelerates past the lip — measured 4.5 m/s and
// d 1.15 > LIP_LL), and starting at d 0.5 the whole hold sits inside the
// lip's 0.9 m reach while the grind cooldown from leg 1's release (~0.4 s)
// decays. ParkHeight at x −25.5: u 0.95, parabola −0.27.
const pipeH = (x) => { const u = (x + 35) / 10; return Math.abs(u) < 1 ? -2.8 * (1 - u * u) : 0 }
const seenS = new Set()
const sampleS = async () => { for (const t of await litWords()) seenS.add(t) }
await settle()
let locked = false, popAir = false
await page.evaluate((p) => window.__grindTest.teleport(p), { x: -25.5, z: 0, y: pipeH(-25.5), heading: 0, speed: 1.2, vy: 0 })
await page.keyboard.down('ArrowDown')
await page.waitForTimeout(520)                       // grindCd decays mid-climb; grade keeps d ≤ LIP_LL
await page.keyboard.down('Space')                    // crouch+A at the lip = lock
await page.waitForTimeout(120)                      // hold past one poll — press() fits inside a frame and drops the edge
await page.keyboard.up('Space').catch(() => {})
try {
    await page.waitForFunction(() => window.__grindTest.state().stall, null, { timeout: 1500 })
    locked = true
} catch { /* recorded by the check */ }
if (locked) {
    // trickle past the commit floor, meter watched (drift is seeded; 0.45 s ≈ ≤0.2 bal)
    for (let k = 0; k < 40; k++) {
        const s = await st()
        await sampleS()
        if (!s.stall) break                          // slipped out — the check reports it
        if (s.stallT >= 0.42) break
        await page.waitForTimeout(40)
    }
    await page.keyboard.up('ArrowDown').catch(() => {})
    await page.keyboard.down('Space')                 // pop out, chain alive
    await page.waitForTimeout(120)
    await page.keyboard.up('Space').catch(() => {})
    try {
        await page.waitForFunction(() => window.__grindTest.state().air && !window.__grindTest.state().stall, null, { timeout: 1500 })
        popAir = true
    } catch { /* recorded by the check */ }
    for (let k = 0; k < 60; k++) {                  // the word burns through the pop
        await sampleS()
        await page.waitForTimeout(40)
    }
    await page.keyboard.up('ArrowDown').catch(() => {})
}
const afterS = await st()
r.check('the coping lip locks and pays with its own voice — crouch+A at the pipe-near lip stalls the tail in (state wire stall:true mid-lock), and an A past the 0.30 s commit floor pops airborne with the chain alive and shouts STALL! (slice-123 pattern, the stall exit word on the page)',
    locked && popAir && seenS.has('STALL!') && afterS.phase === 'play',
    `lock=${locked} pop=${popAir} shout=${seenS.has('STALL!')} phase=${afterS.phase} seen=${[...seenS]}`)

// ── 3) NO LIP, NO LOCK — the same crouch+A on open plaza (no coping within
// LIP_LL) stays a plain ollie: #3289's dead-combo guard, proven on the page.
const seenN = new Set()
await settle()
let ollied = false
let sawStall = false
await page.evaluate((p) => window.__grindTest.teleport(p), { x: 0, z: 0, y: pY(0, 0), heading: 0, speed: 0, vy: 0 })
await page.waitForTimeout(120)
await page.keyboard.down('ArrowDown')
await page.waitForTimeout(60)
await page.keyboard.down('Space')
await page.waitForTimeout(120)
await page.keyboard.up('Space').catch(() => {})
try { await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 1500 }); ollied = true } catch { /* no pop? recorded */ }
for (let k = 0; k < 40; k++) {
    const s = await st()
    if (s.stall) sawStall = true
    for (const t of await litWords()) seenN.add(t)
    if (!s.air) break
    await page.waitForTimeout(40)
}
await page.keyboard.up('ArrowDown').catch(() => {})
r.check('away from any lip the crouch+A is just an ollie — open plaza pops airborne, stall never locks, and the corner stack never says STALL! (#3289 no-dead-combo guard on the live page, #10865)',
    ollied && !sawStall && !seenN.has('STALL!'),
    `ollie=${ollied} sawStall=${sawStall} seen=${[...seenN]}`)

await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/crookstall-live.png` })
r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
