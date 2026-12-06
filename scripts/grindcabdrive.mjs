#!/usr/bin/env node
// grindcabdrive — THE STANCE GETS ITS WORD, PROVEN WITH REAL KEYS (#3941 slice 121).
// THPS (PS1, 1999) never exits fakie silently: the completed 180 that
// straightens the board is a HALFCAB and the game prints it. Here the browser
// rides the genre's round trip: a steered 180 lands fakie (SWITCH! — slice 3),
// the next steered 180 straightens — and the page shouts HALFCAB! on the paid
// callout (slice 121), while mid-air the ask stayed silent (read = commit,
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
const FLAT = { x: 5, z: -10, y: 0, heading: 0, speed: 6, vy: 0 }
const shout = (text, ms = 4000) => page.waitForFunction((t) => {
    const el = document.querySelector('[data-q="callout"]')
    return !!el && el.textContent === t && parseFloat(el.style.opacity || '0') > 0
}, text, { timeout: ms }).then(() => true).catch(() => false)
const calloutDark = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="callout"]')
    return !el || !(parseFloat(el.style.opacity || '0') > 0)
})

// steer-held 180: steer + pop, release the steer before the half-turn boundary
// (release freezes the committed 180 — holding through the boundary extends to
// 360), ride out the air. `flick` taps B at the flip window; `nol` holds the
// crouch through the press (slice 120's modifier).
const roundTrip = async (dir, { flick = false, nol = false } = {}) => {
    await grounded()
    await page.evaluate((p) => window.__grindTest.teleport(p), FLAT)
    if (nol) await page.keyboard.down('ArrowDown')
    await page.keyboard.down(dir)
    await page.keyboard.press('Space')
    let dark = true
    try {
        await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
        if (!await calloutDark()) dark = false
        if (flick) await page.waitForFunction(() => window.__grindTest.state().airFlip, null, { timeout: 1200 }).catch(() => {})
        await page.keyboard.up(dir)              // release before 180° — freeze the half turn
        if (nol) await page.keyboard.up('ArrowDown')
    } catch { /* recorded below as a dead air */ }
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
r.check('a steered 180 lands fakie — the board is SWITCH (slice 3) — and mid-air the callout stayed dark: no word before the landing commits (#5020 read = commit)',
    toSwitch && a1.dark, `stance=${a1.land && a1.land.stance} dark=${a1.dark}`)

// ── 2) THE WORD — straighten the stance and the game prints it
const a2 = await roundTrip('ArrowRight')
const shouted = await shout('HALFCAB!')
const straight = a2.land && a2.land.stance === 'regular'
r.check('the same-steer 180 straightens the stance AND the bank shouts HALFCAB! — the spin exits switch under its genre name, verbatim on the callout, fired from the paid event only (#3941 slice 121)',
    straight && shouted, `stance=${a2.land && a2.land.stance} shout=${shouted}`)

// ── 3) THE COMPOSED WORD — a flick riding the exit is ONE name
const a3 = await roundTrip('ArrowRight')                        // back into switch
const a4 = await roundTrip('ArrowRight', { flick: true })       // flick on the exit
const shoutedComp = await shout('HALFCAB KICKFLIP!')
const outRegular = a4.land && a4.land.stance === 'regular'
r.check('a flick on the straightening 180 composes ONE word — speed 6 kicks, so the bank pays Halfcab Kickflip and the page shouts HALFCAB KICKFLIP! (slice 120\'s stance-order, one name per trick)',
    a3.land && a3.land.stance === 'switch' && outRegular && shoutedComp,
    `into=${a3.land && a3.land.stance} out=${a4.land && a4.land.stance} shout=${shoutedComp}`)

// ── 4) too slow to straighten is too slow to name — the drive never lies:
// park (speed below the 3.5 m/s rolling floor) into the exit air and the word
// stays home with the stance.
await grounded()
await page.evaluate((p) => window.__grindTest.teleport(p), { ...FLAT, speed: 3.2 })
const slow = await (async () => {
    await page.keyboard.down('ArrowRight')
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 }).catch(() => {})
    await page.keyboard.up('ArrowRight')
    const land = await grounded().then(() => st()).catch(() => null)
    return land
})()
const quietSlow = !await shout('HALFCAB!', 600)
r.check('a sub-floor switch 180 neither straightens nor claims the word — teleport to speed 3.2 (under SWITCH_SPEED 3.5), land the completed turn: stance holds switch and no HALFCAB! fires (name = commitment, never effort)',
    slow && slow.stance === 'switch' && quietSlow, `stance=${slow && slow.stance} quiet=${quietSlow}`)

await page.screenshot({ path: `${process.env.OUT_DIR || '.'}/cab-live.png` })
r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
