#!/usr/bin/env node
// grindrungteach — TEACH FROM THE PLATE, ON THE PAGE (#3941 slice 133). Slice
// 131 put the rung climb on the RUNG loop and slice 132 gave the climb its
// coach beat — but the lesson was live-only: a first-time visitor watching the
// move on the plate never got the chip. This leg opens the page exactly as a
// visitor does — ?seed=7&style=11, keys untouched — and proves the pairing:
// the RUNG chip stands mid-climb (naming 360/540 off the live ladder), dies
// at the 720 ceiling the text itself names, the bank shouts MANUAL 720!, the
// visit mask carries rung (once rung, the plate goes quiet), and the live
// store stays untouched (the attract teaches the page, not the player). The
// manspin ask never speaks on the plate — live-only doctrine holds. Advisory,
// like every browser leg.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindrungteach')

const page = await openGame(browser, { url: BASE + '?seed=7&style=11', hook: '__grindTest', wait: 500 })
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)) })

const st = () => page.evaluate(() => window.__grindTest.state())
const chip = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="coach"]')
    return el ? { txt: el.textContent, op: Number(el.style.opacity) } : null
})
// #10865 — the names live in the corner stack now (data-q="trickstack"): one
// row per paid name, the container's opacity is the stack's. Exact per row.
const stackWords = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="trickstack"]')
    if (!el || parseFloat(el.style.opacity || '0') === 0) return []
    return Array.from(el.children).map((c) => c.textContent).filter((t) => !/^\+\d+$/.test(t))
})

// ── 1) the visitor opens on the RUNG loop, keys untouched
let style0 = -1, chip0 = null
for (let k = 0; k < 16 && !(chip0 && chip0.op > 0.5 && style0 === 11); k++) {
    await page.waitForTimeout(250)
    const s = await st()
    style0 = s.attractStyle
    chip0 = await page.evaluate(() => { const el = document.querySelector('[data-q="attract-style"]'); return el ? { txt: el.textContent, op: Number(el.style.opacity) } : null })
}
r.check('a fresh visitor lands on the RUNG loop — LOOP 1/13 · RUNG, and nothing has started (the teach-gate store lock is closed, coachFlags.started is absent)',
    style0 === 11 && /LOOP 1\/13 · RUNG/.test((chip0 && chip0.txt) || '')
    && (await st()).coach.flags.started !== 1,
    `style=${style0}`)

// ── 2) the climb teaches: RUNG up mid-ladder with the chip readable and the
// live rung words underneath; the ceiling closes it; the bank shouts and the
// visit mask signs the beat; manspin never speaks on the plate.
let rungSeen = false, chipTxt = null, wordOk = false, rungTarget = null
let capClosed = false, capAt = null, manspinSpoke = false, afterBankQuiet = true
let bankShout = null, maskRung = false, demoHintAfterBank = true
let banked = false
const deadline = Date.now() + 60_000
while (Date.now() < deadline) {
    const s = await st()
    const hint = s.coach && s.coach.demo ? s.coach.demo.hint : null
    if (s.coach && s.coach.hint === 'manspin') manspinSpoke = true
    if (hint === 'rung') {
        rungSeen = true
        const c = await chip()
        if (c && c.op > 0.5 && c.txt) chipTxt = c.txt
        wordOk = wordOk || s.manualName === 'MANUAL 360' || s.manualName === 'MANUAL 540'
        rungTarget = s.manualTarget
    }
    if (rungSeen && s.manual && Math.abs(s.manualTarget || 0) >= 720 && hint !== 'rung') { capClosed = true; capAt = s.manualTarget }
    const words = await stackWords()
    const shoutRow = words.find((t) => /^MANUAL 720!/.test(t)) || null
    if (shoutRow && !banked) banked = true
    if (banked) {
        if (shoutRow) bankShout = shoutRow
        maskRung = maskRung || (s.coach && s.coach.demo ? s.coach.demo.seen.rung === 1 : false)
        if (hint === 'rung') demoHintAfterBank = false
    }
    if (banked && maskRung && capClosed) break
    await page.waitForTimeout(20)
}
r.check('the plate teaches the climb — with no keys pressed the RUNG chip stands mid-ladder (the coach chip reads IN A MANUAL, HOLD — CLIMB 720! while the live manual names 360/540), and dies at the 720 ceiling the text itself names (#3941 slice 133)',
    rungSeen && /^IN A MANUAL, HOLD — CLIMB 720!$/.test(chipTxt || '') && wordOk
    && Math.abs(rungTarget || 0) >= 360 && Math.abs(rungTarget || 0) < 720
    && capClosed,
    `rung=${rungSeen}@${rungTarget} text="${chipTxt}" cap=${capClosed}@${capAt}`)
r.check('the bank signs the lesson — MANUAL 720! shouts, the visit mask carries rung (demoMark on the paid wire), the chip stays down for the rest of the loop, and the live store never hears the plate (coachFlags.started absent — the demo teaches the page, not the player)',
    bankShout === 'MANUAL 720! +SPEED' && maskRung && demoHintAfterBank
    && (await st()).coach.flags.started !== 1,
    `shout=${bankShout || 'nothing'} mask.rung=${maskRung ? 1 : 0} quiet=${demoHintAfterBank}`)
r.check('the ask stays live-only — the plate never promises manspin (the rung loop teaches exactly its own verb)',
    !manspinSpoke, `manspin spoke=${manspinSpoke}`)

for (const e of errors) r.fail(`page error: ${e}`)
r.exit(browser)
