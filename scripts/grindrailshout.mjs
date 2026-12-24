#!/usr/bin/env node
// grindrailshout — THE RAIL GETS ITS NAME, PROVEN WITH REAL KEYS (#3941 slice 123).
// THPS (PS1, 1999) prints the name of every registered trick — rails included.
// The Node laws pin the cabinet rule; this leg proves the page: a cross-line ollie
// onto the plaza rail shouts BOARDSLIDE! at the latch (mid-air dark — read =
// commit); a parallel approach shouts 50-50!; a held-B lip grab releases into
// FEEBLE! in the stack; a kickflip INTO the rail pays flick-then-grind, and
// #10865 retired the single slot — the corner stack lists EVERY paid name, so
// KICKFLIP! AND BOARDSLIDE! each get their own entry (the flick still banks its
// own points); and the roof keeps its #3233 voice — the word the roof rail pays
// stays suppressed while ROOF GRIND! owns the moment. The word rides the corner
// stack while the line is unbanked, so every word is caught by SAMPLING the stack
// through the whole leg, not by waiting on it after.
// Zero page errors; assert the state wire and the stack element, not pixels.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindrailshout')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)) })

const st = () => page.evaluate(() => window.__grindTest.state())
// #10865 — the names live in the corner stack now (data-q="trickstack"): one
// row per paid name, the container's opacity is the stack's (1 while the line
// is unbanked, 0 once it banks or the screen leaves). Exact per row — the old
// callout law (the word verbatim, or it never spoke) survives the move.
const litWords = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="trickstack"]')
    if (!el || parseFloat(el.style.opacity || '0') === 0) return []
    return Array.from(el.children).map((c) => c.textContent).filter((t) => !/^\+\d+$/.test(t))
})
const dark = () => page.waitForFunction(() => {
    const el = document.querySelector('[data-q="trickstack"]')
    return !el || !(parseFloat(el.style.opacity || '0') > 0)
}, null, { timeout: 3500 }).then(() => true).catch(() => false)

// plaza ground sits at y 0; the roof deck at ROOF_Y = 2.5
const pY = (x, z) => (x <= -4 && x >= -32 && z >= 13.6 && z <= 15 ? 2.5 : 0)

// One rail approach, real keys. Samples the corner stack through the whole leg (the
// word rides the stack while the line is unbanked, so waiting after the leg
// would miss its own word). The grind ride-out is ridden out BEFORE returning:
// the rail lock pins x/z to the line every tick — teleporting mid-grind drags
// the pose back and the next pop is wasted.
const railLeg = async ({ x, z, heading, speed, flick = false, grabMs = 0, expect = null }) => {
    await dark()                                             // residuals are old news
    try {
        await page.waitForFunction(() => !window.__grindTest.state().grinding, null, { timeout: 5000 })
    } catch { /* a stuck grind shows up as grind=false on the leg itself */ }
    if ((await st()).screen !== 'play') {                   // TIME! mid-suite: a fresh line, never a banked run
        await page.evaluate(() => window.__grindTest.start())
        await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.screen === 'play' && s.phase === 'play' }, null, { timeout: 8000 })
        await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 5000 }).catch(() => {})
    }
    const before = await st()
    const seen = new Set()
    const sample = async () => {
        if (expect === null) return
        for (const t of await litWords()) seen.add(t)
    }
    await page.evaluate((p) => window.__grindTest.teleport(p), { x, z, y: pY(x, z), heading, speed, vy: 0 })
    await page.waitForTimeout(80)   // settle, but pop NEAR the pose — the crossing window is ~0.5 s
    await page.keyboard.down('Space')
    let darkMid = true
    try {
        await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
    } catch { /* the pop itself is judged by the grind wait below */ }
    if ((await litWords()).length > 0) darkMid = false         // mid-air must be wordless
    if (flick) {
        await page.keyboard.down('KeyB')             // the flick asks IN the air (grindflipdrive's order)
        try { await page.waitForFunction(() => window.__grindTest.state().airFlip, null, { timeout: 1200 }) } catch {}
        await page.keyboard.up('KeyB').catch(() => {})   // TAP: a held ask grows a double the rail cannot land
    }
    let grinding = false
    for (let k = 0; k < 75 && !grinding; k++) {
        grinding = (await st()).grinding
        await sample()
        if (!grinding) await page.waitForTimeout(40)
    }
    await page.keyboard.up('Space').catch(() => {})
    if (flick) await page.keyboard.up('KeyB').catch(() => {})
    let held = false
    if (grinding && grabMs > 0) {
        await page.keyboard.down('KeyB')
        try {
            await page.waitForFunction(() => window.__grindTest.state().railGrab === 'Feeble', null, { timeout: 1500 })
            await page.waitForTimeout(grabMs)               // past the 0.30 s commit floor
            held = true
        } catch { /* recorded by the caller */ }
        await page.keyboard.up('KeyB').catch(() => {})
    }
    if (grinding) {
        // ride the rail out, sampling — the word is spoken at the latch (or the
        // grab's release) and burns while the board is still sliding.
        for (let k = 0; k < 150; k++) {
            await sample()
            if (!(await st()).grinding) break
            await page.waitForTimeout(40)
        }
        try { await page.waitForFunction(() => (window.__grindTest.state().manualT || 0) <= 0, null, { timeout: 3000 }) } catch {}
    }
    return { darkMid, grinding, held, before, got: expect !== null && seen.has(expect), seen: [...seen] }
}

// tap to start: a real key drops the rider in
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
// ride the drop-in air out — the entry landing pays its tier word; every leg
// below starts from a settled, quiet board (STATE lesson 1: ride the entry air).
await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 3000 }).catch(() => {})
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air && !s.grinding }, null, { timeout: 8000 })
r.check('the run starts from the attract with a real key', true)

// ── 1) THE RAIL WORD — a cross-line ollie onto the plaza rail shouts BOARDSLIDE!
const L1 = await railLeg({ x: -12.5, z: -2, heading: 0, speed: 6, expect: 'BOARDSLIDE!' })
r.check('the rail shouts its name — a cross-line ollie latches the plaza rail and the corner stack says BOARDSLIDE! verbatim at the latch (trick:Boardslide, slice-3 bytes); mid-air the channel stayed dark (#5020 read = commit, #3941 slice 123, #10865)',
    L1.grinding && L1.darkMid && L1.got,
    `grind=${L1.grinding} dark=${L1.darkMid} shout=${L1.got} seen=${L1.seen}`)

// ── 2) THE PARALLEL WORD — approach along the rail line: 50-50!
const L2 = await railLeg({ x: -13, z: -5.2, heading: Math.atan2(8, 10), speed: 6, expect: '50-50!' })
r.check('the parallel latch shouts its own word — an approach along the rail line pays trick:50-50 and the corner stack says 50-50! (the angle ternary\'s first branch gets its own shout)',
    L2.grinding && L2.got,
    `grind=${L2.grinding} shout=${L2.got} seen=${L2.seen}`)

// ── 3) THE LIP GRAB — hold B on the rail, release past the commit floor: FEEBLE!
const L3 = await railLeg({ x: -12.5, z: -2, heading: 0, speed: 6, grabMs: 450, expect: 'FEEBLE!' })
r.check('the held lip grab shouts on release — B past the commit floor pays trick:Feeble and the corner stack says FEEBLE! (the travel-signed grab name rides the same paid-event site)',
    L3.grinding && L3.held && L3.got,
    `grind=${L3.grinding} held=${L3.held} shout=${L3.got} seen=${L3.seen}`)

// ── 4) THE STACK TAKES BOTH WORDS — kickflip INTO the rail: the latch bank
// pays the flick first, then the grind name (tryLatch pays grab → spin → flip
// → grind). #10865 retired the single slot: the corner stack lists EVERY paid
// name, so KICKFLIP! AND BOARDSLIDE! each get their own entry — the freshest
// verb no longer overwrites the earlier one. The flick still banks its own points
// beside the grind (raw 80 + 100 ≥ 170, the chain gains the flick name).
const cBefore = await st()
const L4 = await railLeg({ x: -12.5, z: -2, heading: 0, speed: 6, flick: true, expect: 'BOARDSLIDE!' })
const bothVoiced = L4.seen.includes('BOARDSLIDE!') && L4.seen.includes('KICKFLIP!')
const after4 = await st()
r.check('when a flip and the rail pay the SAME latch the stack speaks BOTH — KICKFLIP! and BOARDSLIDE! each get their own entry (tryLatch pays grab → spin → flip → grind; #10865 retired the single slot, no overwrite), while the flick still banks its own points beside the grind',
    L4.grinding && L4.got && bothVoiced
    && after4.chainPts - cBefore.chainPts >= 170 && after4.chain - cBefore.chain >= 1,
    `grind=${L4.grinding} slide=${L4.got} both=${bothVoiced} chain=${cBefore.chain}→${after4.chain} pts=${cBefore.chainPts}→${after4.chainPts} seen=${L4.seen}`)

// ── 5) THE ROOF KEEPS ITS VOICE — #3233: the roof line has its own moment,
// so the 50-50 word the roof coping pays stays suppressed at the latch.
const L5 = await railLeg({ x: -18, z: 14.0, heading: 0, speed: 6, expect: 'ROOF GRIND!' })
const railQuiet = !L5.seen.includes('50-50!') && !L5.seen.includes('BOARDSLIDE!')
r.check('the roof keeps its voice — an ollie onto the roof coping latches the roof rail (the sim pays its 50-50 word on the wire) yet the corner stack reads ROOF GRIND!, never a trick word: the guard suppresses words paid while riding the roof (#3233 doctrine intact, #10865)',
    L5.grinding && L5.got && railQuiet,
    `grind=${L5.grinding} roof=${L5.got} railQuiet=${railQuiet} seen=${L5.seen}`)

await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/rail-live.png` })
r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
