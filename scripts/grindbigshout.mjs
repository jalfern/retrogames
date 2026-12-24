#!/usr/bin/env node
// grindbigshout — THE ELEVENTH RIDER IS BIG AIR, ON THE CABINET (#3941 slice
// 129). The sim leg drives the tier and its tier() law pins the words; this leg
// proves the words reach the PLAYER: it opens the page as a visitor does —
// ?seed=7&style=10 — and watches the real attract ride with real sound running.
// The corner chip must name LOOP 1/13 · BIG, the board must OLLIE, and the shout
// must be the tier's OWN words — "BIG AIR!" — in the corner stack, verbatim (plus
// Revert! at landing). The words must not be the spin's (Spin 360!) nor the
// mega's (MEGA AIR!) — the tier family's middle word is spoken here and nowhere
// else in the plate. The words ride the stack while the line is unbanked, so the
// leg SAMPLES through the loop and collects every word, never waiting on a word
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
// #10865 — the names live in the corner stack now (data-q="trickstack"): one
// row per paid name, the container's opacity is the stack's. Exact per row.
const stackWords = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="trickstack"]')
    if (!el || parseFloat(el.style.opacity || '0') === 0) return []
    return Array.from(el.children).map((c) => c.textContent).filter((t) => !/^\+\d+$/.test(t))
})

let style0 = -1, chip0 = null
for (let k = 0; k < 16 && !(chip0 && chip0.op > 0.5 && style0 === 10); k++) {
    await page.waitForTimeout(250)
    const s = await st()
    style0 = s.attractStyle
    chip0 = await chip()
}
r.check('the eleventh rider rides: ?style=10 origins the rotation on BIG — the corner chip says LOOP 1/13 · BIG (#3941 slice 129)',
    style0 === 10 && !!chip0 && /LOOP 1\/13 · BIG/.test(chip0.txt || '') && chip0.op > 0.5,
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
    for (const t of await stackWords()) seen.add(t)
    // #3941 slice 131 fix: this hook exposes `air` (stateOf), not `airborne` —
    // the stale read kept everAir false, so the loop ran the whole window and
    // could catch a following loop's shouts once the plate grew past BIG. Read
    // the real flag so the ride stops after its own landing.
    if (everAir && !s.air && !s.grinding && !s.manual && !s.wallPlant && seen.has('REVERT!')) break
    await page.waitForTimeout(50)
}
r.check('the shout on the cabinet is the BIG AIR tier, verbatim — the corner stack speaks BIG AIR! (the tier family\'s middle word at rise 1.30, driven by the gap pop at the line) and Revert! at landing (#3941 slice 129, #10865)',
    seen.has('BIG AIR!') && seen.has('REVERT!'),
    `seen=${[...seen].join('|') || 'nothing'}`)
r.check('one word at the pop — the tier rides UNCOMPANIED on the board: the ride that says BIG AIR! does NOT say Spin 360! or MEGA AIR! or BOARDSLIDE! (the rot ≡ 0 discipline, witnessed by the ear) (#3941 slice 129)',
    seen.has('BIG AIR!') && !seen.has('SPIN 360!') && !seen.has('MEGA AIR!') && !seen.has('BOARDSLIDE!') && !seen.has('MANUAL!'),
    `seen=${[...seen].join('|') || 'nothing'}`)

// ── RECAP CARD WITNESS — a finished live run, the card on screen ──
// The recap card only exists on a finished LIVE run: the attract never folds
// it (checkEnd returns the attract loop before the card is built), so a
// teleport-driven live run is the honest witness. Fire a REAL live run
// (a proper run, never an attract ride) and end it by running the clock
// out — that is a finished run — then sample the card: the tape line and
// the BIGGEST AIR line must be on the DOM, honestly no-tricks shape
// ("YOUR RUN — NO LINES BANKED" / "BIGGEST AIR — NOT YET" — the run banked
// nothing: no parked letters, no tricks, no bigair event). A finished run
// can never pay a BIG AIR! into this card: the tier rides the attract only
// (the live run always rides the Classic v0) — the tier content is pinned
// synthetically by the bigair folds in grindcheck (slice 129). This leg is
// STRUCTURAL — it proves the card renders on a finished run, not that a
// v10 ride pays a BIG AIR! into it.
const cw = await page.evaluate(async () => {
    window.__grindTest.start()
    for (let i = 0; i < 80; i++) {
        const s = window.__grindTest.state()
        if (s.phase === 'play') break
        await new Promise(r => setTimeout(r, 50))
    }
    window.__grindTest.teleport({ timeLeft: 0.02 })
    for (let i = 0; i < 250; i++) {
        await new Promise(r => setTimeout(r, 100))
        const s = window.__grindTest.state()
        if (s.screen === 'over') {
            await new Promise(r => setTimeout(r, 180))   // settle, like a settled-card probe
            return { screen: s.screen, text: document.body.textContent }
        }
    }
    return { screen: window.__grindTest.state().screen, text: document.body.textContent }
})
r.check('the recap card renders on a finished run — YOUR RUN line and the BIGGEST AIR line are on the card, the honest no-tricks shape (a finished run banks nothing; the v10 tier content is pinned synthetically, not live) (#5164 recap witness, structural)',
    cw && /YOUR RUN — NO LINES BANKED/.test(cw.text || '') && /BIGGEST AIR — NOT YET/.test(cw.text || '') && !/BEST LINE/.test(cw.text || '') && !/BIG AIR!/.test(cw.text || ''),
    `screen=${cw ? cw.screen : 'n/a'} text=${cw ? cw.text.replace(/\s+/g, ' ').slice(0, 240) : 'n/a'}`)

for (const e of errors) r.fail(`page error: ${e}`)
r.exit(browser)
