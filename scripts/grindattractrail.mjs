#!/usr/bin/env node
// grindattractrail — THE PLAZA OPENS ON A RAIL, PROVEN WITH NO KEYS AT ALL
// (#3941 slice 124). A fresh visit (cleared storage, no ?style=, nobody touching
// the keyboard) must demonstrate the rail inside the first minute: the corner chip
// names LOOP 1/9 · RAIL, the board latches the plaza rail, and the shout speaks
// the rail's own words — BOARDSLIDE! at the latch, FEEBLE! when the held-B lip
// verb lands in the corner stack. The word rides the stack while the line is
// unbanked, so every word is caught by SAMPLING through the leg, never waited on
// after (the lesson that killed slice 123's first drafts). Then the rotation proves it is
// unbroken: the NEXT loop rides SPOT — CLASSIC is deferred, not lost. Zero keys,
// zero page errors: this is the demo a visitor who never taps actually sees.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindattractrail')

const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)) })
await page.evaluate(() => { try { localStorage.clear() } catch { /* private mode */ } })
await page.reload()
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

// ── 1) the first loop a visitor gets is the RAIL loop ────────────────────────
let chip1 = null, style0 = -1
for (let k = 0; k < 24 && !(chip1 && chip1.op > 0.5 && style0 === 4); k++) {
    await page.waitForTimeout(500)
    const s = await st()
    style0 = s.attractStyle
    chip1 = await chip()
}
r.check('a fresh plaza opens on a rail — no keys, no ?style=: the ride behind the title is the RAIL loop and the corner chip says LOOP 1/13 · RAIL (#3941 slice 124; slice 126 amended the plate 8→9, slice 128 grew it 9→10, slice 129 grew it 10→11 with BIG, slice 131 grew it 11→12 with RUNG)',
    style0 === 4 && !!chip1 && /LOOP 1\/13 · RAIL/.test(chip1.txt || '') && chip1.op > 0.5,
    `style=${style0} chip=${chip1 ? `"${chip1.txt}"@${chip1.op}` : 'missing'}`)

// ── 2) the demo really grinds and really shouts — sampled through the leg ────
// No key is EVER pressed: this leg proves what the untouched page shows.
let grindTicks = 0, wasGrind = false
const seen = new Set()
const deadline = Date.now() + 75_000
let spinWords = []
while (Date.now() < deadline) {
    const s = await st()
    if (s.grinding) { if (!wasGrind) spinWords.push(`latch@${s.tick | 0}`); grindTicks++; wasGrind = true } else wasGrind = false
    for (const t of await stackWords()) seen.add(t)
    if (grindTicks > 0 && seen.has('BOARDSLIDE!') && seen.has('FEEBLE!') && !s.grinding) break
    await page.waitForTimeout(60)
}
r.check('the rail ride is demonstrated, not promised — grinding ticks observed on the fresh attract (>0) and the shout speaks the rail family: BOARDSLIDE! at the latch and FEEBLE! on the held-B commit, sampled THROUGH the ride (slice-123 wire names, verbatim uppercase, bang)',
    grindTicks > 0 && seen.has('BOARDSLIDE!') && seen.has('FEEBLE!'),
    `grind=${grindTicks}t seen=${[...seen].join('|')}`)

// ── 3) the rotation still turns — RAIL first, SPOT next, CLASSIC deferred ────
// After the win card the plaza re-origins: (4+1)%9 = 5 = SPOT. Waiting on the
// second style proves the new origin is a start line, not a freeze.
let style2 = style0
const deadline3 = Date.now() + 60_000
while (Date.now() < deadline3 && style2 === 4) {
    await page.waitForTimeout(500)
    try { style2 = (await st()).attractStyle } catch { /* card transition */ }
}
r.check('opening on the rail is a re-origining, not a freeze — the next idle loop rides SPOT ((4+1)%8 by the untouched #3233 rotation): every rider still visits, CLASSIC defers to loop 5',
    style2 === 5, `style2=${style2}`)

r.check('zero page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
