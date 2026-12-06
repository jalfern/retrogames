#!/usr/bin/env node
// grindbigshout — THE ELEVENTH RIDER IS BIG AIR, ON THE CABINET (#3941 slice
// 129). The sim leg drives the tier and its tier() law pins the words; this leg
// proves the words reach the PLAYER: it opens the page as a visitor does —
// ?seed=7&style=10 — and watches the real attract ride with real sound running.
// The corner chip must name LOOP 1/12 · BIG, the board must OLLIE, and the shout
// must be the tier's OWN words — "BIG AIR!" — on the callout, verbatim (plus
// Revert! at landing). The words must not be the spin's (Spin 360!) nor the
// mega's (MEGA AIR!) — the tier family's middle word is spoken here and nowhere
// else in the plate. Shouts burn 1.1 s and the ride outlasts them, so the leg
// SAMPLES through the loop and collects every word, never waiting on a word
// after the ride. Advisory, like every browser leg.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindbigshout')

const page = await openGame(browser, { url: BASE + '?seed=7&style=10', hook: '__grindTest', wait: 500 })
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)) })

const st = () => page.evaluate(() => window.__grindTest.state())
const chip = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="attract-style"]')
    return el ? { txt: el.textContent, op: Number(el.style.opacity) } : null
})
const callout = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="callout"]')
    return el && parseFloat(el.style.opacity || '0') > 0 ? el.textContent : null
})

let style0 = -1, chip0 = null
for (let k = 0; k < 16 && !(chip0 && chip0.op > 0.5 && style0 === 10); k++) {
    await page.waitForTimeout(250)
    const s = await st()
    style0 = s.attractStyle
    chip0 = await chip()
}
r.check('the eleventh rider rides: ?style=10 origins the rotation on BIG — the corner chip says LOOP 1/12 · BIG (#3941 slice 129)',
    style0 === 10 && !!chip0 && /LOOP 1\/12 · BIG/.test(chip0.txt || '') && chip0.op > 0.5,
    `style=${style0} chip=${chip0 ? `"${chip0.txt}"@${chip0.op}` : 'missing'}`)

// The ride — sample through it and collect every word the shout speaks. The
// window is one loop: after the win card the plaza re-origins to Classic, so
// the tier shout must appear INSIDE this capture.
const seen = new Set()
let everAir = false
const deadline = Date.now() + 45_000
while (Date.now() < deadline) {
    const s = await st()
    if (s.air) everAir = true
    const c = await callout()
    if (c !== null) seen.add(c)
    // #3941 slice 131 fix: this hook exposes `air` (stateOf), not `airborne` —
    // the stale read kept everAir false, so the loop ran the whole window and
    // could catch a following loop's shouts once the plate grew past BIG. Read
    // the real flag so the ride stops after its own landing.
    if (everAir && !s.air && !s.grinding && !s.manual && !s.wallPlant && seen.has('REVERT!')) break
    await page.waitForTimeout(50)
}
r.check('the shout on the cabinet is the BIG AIR tier, verbatim — the callout speaks BIG AIR! (the tier family\'s middle word at rise 1.30, driven by the gap pop at the line) and Revert! at landing (#3941 slice 129)',
    seen.has('BIG AIR!') && seen.has('REVERT!'),
    `seen=${[...seen].join('|') || 'nothing'}`)
r.check('one word at the pop — the tier rides UNCOMPANIED on the board: the ride that says BIG AIR! does NOT say Spin 360! or MEGA AIR! or BOARDSLIDE! (the rot ≡ 0 discipline, witnessed by the ear) (#3941 slice 129)',
    seen.has('BIG AIR!') && !seen.has('SPIN 360!') && !seen.has('MEGA AIR!') && !seen.has('BOARDSLIDE!') && !seen.has('MANUAL!'),
    `seen=${[...seen].join('|') || 'nothing'}`)

for (const e of errors) r.fail(`page error: ${e}`)
r.exit(browser)
