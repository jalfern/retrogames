#!/usr/bin/env node
// grindcabdrive — THE STANCE GETS ITS WORD, PROVEN WITH REAL KEYS (#3941 slice 121).
// THPS (PS1, 1999) never exits fakie silently: the completed 180 that
// straightens the board is a HALFCAB and the game prints it. Here the browser
// rides the genre's round trip: a steered 180 lands fakie (SWITCH! — slice 3),
// the next steered 180 straightens — and the page shouts HALFCAB! in the corner
// stack (slice 121, #10865), while mid-air the ask stayed silent (read = commit,
// #5020). With a flick riding the exit the word composes into ONE name:
// HALFCAB KICKFLIP!. Steer releases BEFORE the half-turn boundary on purpose:
// slice 37's hold-extension would grow the ask to 360, and a 360 is a full
// caballerial — not half. Zero page errors; assert the state wire, not pixels.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindcabdrive')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)) })

const st = () => page.evaluate(() => window.__grindTest.state())
const grounded = () => page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air }, null, { timeout: 8000 })
const FLAT = { x: -4, z: 6, y: 0, heading: Math.PI / 2, speed: 10, vy: 0 }
// #10865 — the names live in the corner stack now (data-q="trickstack"): one
// row per paid name, the container's opacity is the stack's. shout() is exact
// per row (the old callout law: the word verbatim, or it never spoke); the dark
// check is the stack empty (it banks with the line, faster than the old 1.1 s burn).
const shout = (text, ms = 4000) => page.waitForFunction((t) => {
    const el = document.querySelector('[data-q="trickstack"]')
    if (!el || parseFloat(el.style.opacity || '0') === 0) return false
    return Array.from(el.children).some((c) => c.textContent === t)
}, text, { timeout: ms }).then(() => true).catch(() => false)
const calloutDark = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="trickstack"]')
    return !el || !(parseFloat(el.style.opacity || '0') > 0)
})

// The genre's round trip, real keys: the slice-3 proven launch — teleported to
// the plaza lane at speed 10, steer held through the pop tick (spin commits
// steer·180 at takeoff) and released the moment the board is airborne (before
// the half-turn boundary — slice 37's hold-extension would grow a full
// caballerial, not half). `flick` taps B in the air; land rolling.
const roundTrip = async (dir, { flick = false, speed = 10 } = {}) => {
    await grounded()
    // the landing arms the 0.22 s manual grace (sim.js line 1166) — pressing A
    // inside it starts a manual, not an ollie. Wait the window out (world-wire
    // read, not a blind sleep) before the next pop.
    await page.waitForFunction(() => window.__grindTest.state().manualT <= 0, null, { timeout: 3000 }).catch(() => {})
    await page.evaluate((p) => window.__grindTest.teleport(p), { ...FLAT, speed })
    await page.waitForTimeout(400)   // let the teleport settle (grindflipdrive pattern)
    let dark = true
    await page.keyboard.down(dir)
    await page.keyboard.down('Space')
    try {
        await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
        await page.keyboard.up('Space')
        if (!await calloutDark()) dark = false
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

// ── 1) INTO SWITCH — the regular 180 stays nameless (bytes slice 3)
const a1 = await roundTrip('ArrowRight')
const toSwitch = a1.land && a1.land.stance === 'switch'
r.check('a steered 180 lands fakie — the board is SWITCH (slice 3) — and mid-air the stack stayed dark: no word before the landing commits (#5020 read = commit, #10865)',
    toSwitch && a1.dark, `stance=${a1.land && a1.land.stance} dark=${a1.dark}`)

// ── 2) THE WORD — straighten the stance and the game prints it
const a2 = await roundTrip('ArrowRight')
const shouted = await shout('HALFCAB!')
const straight = a2.land && a2.land.stance === 'regular'
r.check('the same-steer 180 straightens the stance AND the bank shouts HALFCAB! — the spin exits switch under its genre name, verbatim in the corner stack, fired from the paid event only (#3941 slice 121, #10865)',
    straight && shouted, `stance=${a2.land && a2.land.stance} shout=${shouted}`)

// ── 3) THE COMPOSED WORD — a flick riding the exit is ONE name
const a3 = await roundTrip('ArrowRight')                        // back into switch
const a4 = await roundTrip('ArrowRight', { flick: true })       // flick on the exit
const shoutedComp = await shout('HALFCAB KICKFLIP!')
const outRegular = a4.land && a4.land.stance === 'regular'
r.check('a flick on the straightening 180 composes ONE word — cruising speed kicks it, so the bank pays Halfcab Kickflip and the page shouts HALFCAB KICKFLIP! (slice 120\'s stance-order, one name per trick)',
    a3.land && a3.land.stance === 'switch' && outRegular && shoutedComp,
    `into=${a3.land && a3.land.stance} out=${a4.land && a4.land.stance} shout=${shoutedComp}`)

// ── 4) too slow to straighten is too slow to name — the drive never lies:
// enter switch, then park (speed below the 3.5 m/s rolling floor) into the
// exit air and the word stays home with the stance.
await roundTrip('ArrowRight')                                   // into switch
const slow = await roundTrip('ArrowRight', { speed: 3.0 })     // completed turn, under the floor
const quietSlow = !await shout('HALFCAB!', 600)
r.check('a sub-floor switch 180 neither straightens nor claims the word — speed 3.0 (under SWITCH_SPEED 3.5), land the completed turn: stance holds switch and no HALFCAB! fires (name = commitment, never effort)',
    slow.land && slow.land.stance === 'switch' && quietSlow, `stance=${slow.land && slow.land.stance} quiet=${quietSlow}`)

await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/cab-live.png` })
r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
