#!/usr/bin/env node
// grindrungs hout — THE RUNGED MANUAL RIDES THE PLATE (#3941 slice 131). The
// sim has always paid the manual ladder (slice 38) and the cabinet has always
// shouted rung names at the bank (slice 130) — what no loop ever did was TURN
// one. v11 RUNG holds steer while the tail is down and the ladder climbs to its
// 720° ceiling; the release banks Manual720 and the corner stack says
// MANUAL 720! +SPEED. This leg opens the page as a visitor does —
// ?seed=7&style=11 — and watches: the corner chip names LOOP 1/13 · RUNG, the
// stack words are MANUAL 720! +SPEED then REVERT!, and no spin/tier word steals
// the ride. The bot says what the bot pays (#5018) — here it also SPINS what it
// shouts. Sample through the ride (the word rides the stack while the line is
// unbanked), never wait on a word. Advisory, like every leg.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindrungs hout')

const page = await openGame(browser, { url: BASE + '?seed=7&style=11', hook: '__grindTest', wait: 500 })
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
for (let k = 0; k < 16 && !(chip0 && chip0.op > 0.5 && style0 === 11); k++) {
    await page.waitForTimeout(250)
    const s = await st()
    style0 = s.attractStyle
    chip0 = await chip()
}
r.check('the twelfth rider rides: ?style=11 origins the rotation on RUNG — the corner chip says LOOP 1/13 · RUNG (#3941 slice 131)',
    style0 === 11 && !!chip0 && /LOOP 1\/13 · RUNG/.test(chip0.txt || '') && chip0.op > 0.5,
    `style=${style0} chip=${chip0 ? `"${chip0.txt}"@${chip0.op}` : 'missing'}`)

// The ride — collect every word the shout speaks, and watch the live manual
// identity climb the ladder while the board turns on its tail (stateOf's
// manualName is the SAME quantity the live chip prints, #3233's honest tell —
// the chip DOM itself is not mounted in attract, so the leg reads the wire the
// chip is built from: the rung demo is READABLE before it is banked).
// #3941 slice 136 — the bank word now carries its payoff tail: the tick that
// paid 2.2 m/s says MANUAL 720! +SPEED (the demo shows what it pays, #5018).
const seen = new Set()
const chipNames = new Set()
let everManual = false
const deadline = Date.now() + 45_000
while (Date.now() < deadline) {
    const s = await st()
    if (s.manual) {
        everManual = true
        if (s.manualName) chipNames.add(s.manualName)
    }
    for (const t of await stackWords()) seen.add(t)
    if (everManual && !s.manual && seen.has('MANUAL 720! +SPEED') && seen.has('REVERT!')) break
    await page.waitForTimeout(50)
}
r.check('the rung rides the corner stack — the twelfth rider turns the ladder WHOLE, banks Manual720 and the stack speaks MANUAL 720! +SPEED verbatim (chip vocabulary, space included, plus slice-136\'s honest payoff tail — the rung that spat the board out says so), then Revert! at the far coping (#3941 slice 131, tail #3941 slice 136, #10865)',
    everManual && seen.has('MANUAL 720! +SPEED') && seen.has('REVERT!'),
    `manual=${everManual} seen=${[...seen].join('|') || 'nothing'}`)
r.check('the shout is the rung it paid — the ride that says MANUAL 720! +SPEED never asks for words it did not bank: no Spin 360!, no tier word (BIG/MEGA AIR!), no boardslide family on this loop, and no bare +SPEED word standing without its rung (#3941 slice 131, tail discipline #3941 slice 136)',
    seen.has('MANUAL 720! +SPEED') && !seen.has('MANUAL 720!') && !seen.has('+SPEED!') && !seen.has('SPEED!') && !seen.has('SPIN 360!') && !seen.has('BIG AIR!') && !seen.has('MEGA AIR!') && !seen.has('BOARDSLIDE!'),
    `seen=${[...seen].join('|') || 'nothing'}`)
r.check('the name climbs while the board turns — the live manual identity stateOf publishes (the same rung readout the in-play chip prints, #3233) passes through the ladder rungs before the bank: MANUAL 180/360/540 seen mid-turn, the visible tell that the digits ARE the half-turns; the ceiling rung (720) lives one tick because read=commit releases AT the clamp, so its witness is the bank word MANUAL 720! +SPEED itself (#3941 slice 131, tail #3941 slice 136)',
    chipNames.has('MANUAL 180') && chipNames.has('MANUAL 360') && chipNames.has('MANUAL 540') && seen.has('MANUAL 720! +SPEED'),
    `rungs=${[...chipNames].join('|') || 'nothing'} bank=${seen.has('MANUAL 720! +SPEED')}`)

for (const e of errors) r.fail(`page error: ${e}`)
r.exit(browser)
