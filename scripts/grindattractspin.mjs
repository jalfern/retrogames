#!/usr/bin/env node
// grindattractspin — THE DEMO SPINS, PROVEN WITH NO KEYS AT ALL (#3941 slice 126).
// Slice 37 hung the hint "HOLD ◀/▶ THROUGH A SPIN — BIG AIRS COMMIT 360s" and
// slice 3 recorded the honest zero: every attract bot skipped it — their steer
// always pointed at the next waypoint, never down one spin. v8 (WP_SPIN) rides
// the quarterpipe's east-end nose at the head of the run, the sim's own WALL
// PLANT buys the hang, and slice 37's own hold law extends the ask through the
// half-turn boundary; release before the second boundary banks SPIN 360! in the
// corner stack — every mechanism pre-existing, only the LINE is new.
// ?style=8 origins the rotation on SPIN (the ?style knob is slice-39 plumbing),
// so this leg sees the FIRST loop a visitor-on-a-SPIN-loop gets: the corner
// chip says LOOP 1/9 · SPIN (the plate grew 8→9), the board plants the nose
// and the shout speaks the wire word verbatim. No key is ever pressed — this is
// what the attract really shows. Then the rotation proves it turns: the loop
// after SPIN is MEGA ((8+1)%10 by the untouched #3233 arithmetic — slice 128
// grew the plate 9→10; before that the successor was CLASSIC), so the
// ninth rider is a start line, not a freeze.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindattractspin')

const page = await openGame(browser, { url: BASE + '?seed=7&style=8', hook: '__grindTest', wait: 500 })
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)) })
await page.evaluate(() => { try { localStorage.clear() } catch { /* private mode */ } })
await page.reload({ url: BASE + '?seed=7&style=8' })
await page.waitForFunction('window.__game', { timeout: 20000 })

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

// ── 1) the SPIN loop leads — chip + rider, no keys ──────────────────────────
let chip1 = null, style0 = -1
for (let k = 0; k < 24 && !(chip1 && chip1.op > 0.5 && style0 === 8); k++) {
    await page.waitForTimeout(500)
    const s = await st()
    style0 = s.attractStyle
    chip1 = await chip()
}
r.check('the ninth rider rides: ?style=8 origins the rotation on SPIN — the board behind the title is the slam line and the corner chip says LOOP 1/13 · SPIN (#3941 slice 126; slice 128 grew the plate 9→10, slice 129 grew it 10→11 with BIG, slice 131 grew it 11→12 with RUNG)',
    style0 === 8 && !!chip1 && /LOOP 1\/13 · SPIN/.test(chip1.txt || '') && chip1.op > 0.5,
    `style=${style0} chip=${chip1 ? `"${chip1.txt}"@${chip1.op}` : 'missing'}`)

// ── 2) the spin is demonstrated, not promised — sampled through the leg ─────
// No key is EVER pressed: the plant is the sim's own, the ladder word arrives
// in the corner stack at the pay. The word rides the stack while the line is
// unbanked; it is caught by SAMPLING through the air, never waited on after
// (the lesson of slice 123).
let sawPlant = false, sawSpin = false
const seen = new Set()
const deadline = Date.now() + 75_000
while (Date.now() < deadline) {
    const s = await st()
    if (s.airPlant) sawPlant = true
    for (const t of await stackWords()) { seen.add(t); if (/^SPIN( \d+)!$/.test(t)) sawSpin = true }
    if (sawPlant && sawSpin) break
    await page.waitForTimeout(50)
}
r.check('the demo really plants and really shouts SPIN 360! — the nose slam plants on the wire and the shout says the paid ladder word verbatim, uppercase, bang (slice-122 regex, sampled THROUGH the air, zero keys)',
    sawPlant && seen.has('SPIN 360!'),
    `plant=${sawPlant} seen=${[...seen].join('|')}`)

// ── 3) the rotation still turns — SPIN first, MEGA next ─────────────────────
let style2 = style0
const deadline3 = Date.now() + 60_000
while (Date.now() < deadline3 && style2 === 8) {
    await page.waitForTimeout(500)
    try { style2 = (await st()).attractStyle } catch { /* card transition */ }
}
r.check('originating on SPIN is a start line, not a freeze — the next idle loop rides MEGA ((8+1)%10 by the untouched #3233 rotation): the plate grew to ten by slice 128 and every rider still visits',
    style2 === 9, `style2=${style2}`)

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
