#!/usr/bin/env node
// grindmanualshout — THE MANUAL GETS ITS SHOUT, ON THE CABINET (#3941 slice
// 130). The sim has always paid Manual / Manual 180 … Manual 720 (slice 38's
// ladder) and the live chip prints the rung while the board rolls (#3233) —
// what was missing is the WORD: slice 127's honest gap left the manual family
// on the toast. This leg proves the player HEARS it. Two voices are checked:
// the attract — v2's own line banks a plain Manual at t=366, so a visitor on
// ?style=2 watches the second rider shout MANUAL! mid-roll (read = commit: the
// word rides the bank, never the press) — and live play — a real-key manual
// steered through one half-turn and released pays Manual180, and the corner stack
// says MANUAL 180!, the chip's own vocabulary with the space included. Sample
// through the ride (the word rides the stack while the line is unbanked), never
// wait on a word. Advisory, like
// every browser leg.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindmanualshout')

const page = await openGame(browser, { url: BASE + '?seed=7&style=2', hook: '__grindTest', wait: 500 })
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
for (let k = 0; k < 16 && !(chip0 && chip0.op > 0.5 && style0 === 2); k++) {
    await page.waitForTimeout(250)
    const s = await st()
    style0 = s.attractStyle
    chip0 = await chip()
}
r.check('the second rider rides: ?style=2 origins the rotation on the manual showcase loop (#3941 slice 130)',
    style0 === 2 && !!chip0 && chip0.op > 0.5,
    `style=${style0} chip=${chip0 ? `"${chip0.txt}"@${chip0.op}` : 'missing'}`)

// ── 1) the attract voice — v2's OWN line banks a plain Manual mid-roll; the
// word rides the bank (#5018: the bot shouts what the bot pays).
const seen = new Set()
const deadline = Date.now() + 40_000
let banked = false
while (Date.now() < deadline) {
    const s = await st()
    if (s.manual) banked = true
    for (const t of await stackWords()) seen.add(t)
    if (banked && !s.manual && seen.has('MANUAL!')) break
    await page.waitForTimeout(50)
}
r.check('the attract says the paid bank — v2 rolls out of its gap-landing manual, the board paid Manual, and the corner stack speaks MANUAL! with the chip silent of rungs (#3941 slice 130, #10865)',
    banked && seen.has('MANUAL!'),
    `banked=${banked} seen=${[...seen].join('|') || 'nothing'}`)
r.check('one honest word — the plain bank shouts MANUAL alone: no rung number the ladder never turned (no MANUAL 180!/720!), no tier word, no spin word on this ride (#3941 slice 130)',
    seen.has('MANUAL!') && !seen.has('MANUAL 180!') && !seen.has('MANUAL 360!') && !seen.has('MANUAL 720!')
    && !seen.has('BIG AIR!') && !seen.has('MEGA AIR!') && !seen.has('SPIN 360!'),
    `seen=${[...seen].join('|') || 'nothing'}`)

// ── 2) the live voice — a real manual, steered through the half-turn, paid
// Manual180, spoken by the cabinet in the chip's vocabulary: MANUAL 180!.
await page.keyboard.press('Space')
await page.waitForFunction(() => window.__grindTest.state().screen === 'play', null, { timeout: 8000 })
await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.phase === 'play' && !s.air }, null, { timeout: 8000 })
await page.evaluate(() => window.__grindTest.teleport({ x: 10, z: -14, y: 0, heading: 0, speed: 6, vy: 0 }))
await page.waitForTimeout(350)
await page.keyboard.down('Space')
await page.waitForFunction(() => window.__grindTest.state().air, null, { timeout: 2500 })
await page.keyboard.up('Space')
await page.waitForFunction(() => !window.__grindTest.state().air, null, { timeout: 4000 })
await page.keyboard.down('Space')
let started = await page.waitForFunction(() => window.__grindTest.state().manual, null, { timeout: 800 })
    .then(() => true).catch(() => false)
if (!started) {   // DOM keys can die mid-suite (slice-37 lesson) — same keysRef fallback
    await page.keyboard.up('Space').catch(() => {})
    await page.evaluate(() => window.__grindTest.press('Space'))
    started = await page.waitForFunction(() => window.__grindTest.state().manual, null, { timeout: 800 })
        .then(() => true).catch(() => false)
}
await page.keyboard.down('ArrowRight')
// grindmanspin tap doctrine: steer through the commit window (~0.35 s) and
// THROUGH the half-turn (~0.45 s at 400°/s), then release — the ask freezes at
// the committed 180, no extension; Space stays down so the bank waits for us.
await page.waitForTimeout(500)
await page.keyboard.up('ArrowRight').catch(() => {})
// wait for the board to actually FINISH the half-turn — the live chip renames
// to MANUAL 180 on completion (grindmanspin's doneChip) — then release Space
// so the bank pays Manual180, never a short Manual.
const done180 = await page.waitForFunction(() => {
    const el = [...document.querySelectorAll('div,span')].find((d) => /^MANUAL( \d+)? \+\d+$/.test(d.textContent.trim()))
    return el && /MANUAL 180 \+\d+/.test(el.textContent.trim())
}, null, { timeout: 2500 }).then(() => true).catch(() => false)
await page.keyboard.up('Space').catch(() => {})   // release banks Manual180
let bankText = null
const d3 = Date.now() + 3_000
while (Date.now() < d3 && !bankText) {
    for (const t of await stackWords()) if (/^MANUAL( \d+)?!$/.test(t)) { bankText = t; break }
    await page.waitForTimeout(40)
}
r.check('live play shouts the rung it paid — a real-key manual turned one half-turn, released, banked Manual180, and the corner stack says MANUAL 180! — the chip\'s vocabulary, space included (#3941 slice 130, #10865)',
    started && done180 && bankText === 'MANUAL 180!',
    `started=${started} done180=${done180} word=${bankText || 'nothing'}`)

for (const e of errors) r.fail(`page error: ${e}`)
r.exit(browser)
