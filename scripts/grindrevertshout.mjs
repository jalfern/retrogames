#!/usr/bin/env node
// grindrevertshout — THE LANDING FAMILY SPEAKS, PROVEN ON THE PAGE (#3941 slice 127).
// THPS (PS1, 1999) prints the name of every paid trick — Revert and the Big/Mega
// Air tiers included. The sim has paid all three AT the landing moment since slices
// 1/2 (land(): grab → spin → flip → Gap → tier → plant → Revert, one tick), yet
// the cabinet kept them on the msg toast. Slice 127 lets them shout through the
// SAME whitelist tail. #10865 moved the names off the centre band into the corner
// stack and retired the first-paid slot: the stack lists EVERY paid name, so a
// shared landing accumulates each one instead of one word overwriting the next.
// This leg needs no keys at all — the classic line pays Melon+Revert at t=742 (a
// landing whose only vocabulary word is the glue, so REVERT! is the stack's), and
// the SPIN loop's slam pays Spin 360 → Mega Air → WallPlant → Revert at t=511 (the
// spin and the tier each stack — no slot to arbitrate — and the glue lands later on
// the same loop). Gap and grab names stay toast — the original names tricks, and
// neither is a trick name — so GAP! and MELON! must never reach the stack.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindrevertshout')

// #10865 — the names live in the corner stack now (data-q="trickstack"): one
// row per paid name, the container's opacity is the stack's. Exact per row.
const stackWords = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="trickstack"]')
    if (!el || parseFloat(el.style.opacity || '0') === 0) return []
    return Array.from(el.children).map((c) => c.textContent).filter((t) => !/^\+\d+$/.test(t))
})
let page

// ── 1) the classic line shouts REVERT! — no keys ─────────────────────────────
page = await openGame(browser, { url: BASE + '?seed=7&style=0', hook: '__grindTest', wait: 500 })
const errs1 = []
page.on('pageerror', (e) => { errs1.push(String(e)) })
const seq1 = new Set()
const end1 = Date.now() + 45_000
while (Date.now() < end1) {
    for (const t of await stackWords()) seq1.add(t)
    if (seq1.has('REVERT!')) break
    await page.waitForTimeout(40)
}
const errs1c = errs1.slice()
await page.close()
r.check('the landing family speaks live — the classic line’s glue landing (Melon + Revert, t=742, the only vocabulary word the tick pays) puts REVERT! in the corner stack, verbatim, uppercase, bang — zero keys pressed (#3941 slice 127, #10865)',
    seq1.has('REVERT!') && !seq1.has('MELON!') && !seq1.has('GAP!'),
    `seen=${[...seq1].join('|') || 'silent'}`)

// ── 2) the slam landing is owned by the spin — first-paid, no keys ───────────
page = await openGame(browser, { url: BASE + '?seed=7&style=8', hook: '__grindTest', wait: 500 })
const errs2 = []
page.on('pageerror', (e) => { errs2.push(String(e)) })
const seq2 = new Set()
const end2 = Date.now() + 60_000
while (Date.now() < end2) {
    for (const t of await stackWords()) seq2.add(t)
    if (seq2.has('SPIN 360!') && seq2.has('REVERT!')) break
    await page.waitForTimeout(40)
}
const errs2c = errs2.slice()
await page.close()
r.check('the stack accumulates a shared landing — the SPIN loop’s slam pays Spin 360 + Mega Air + WallPlant + Revert and the corner stack lists EVERY paid name (SPIN 360! and MEGA AIR! each get their own entry at the slam, REVERT! joins when the glue lands — #10865 retired the single slot, no word overwrites another), while WallPlant, Gap and grab names stay toast',
    seq2.has('SPIN 360!') && seq2.has('MEGA AIR!') && seq2.has('REVERT!')
    && !seq2.has('WALLPLANT!') && !seq2.has('MELON!') && !seq2.has('GAP!'),
    `seen=${[...seq2].join('|') || 'silent'}`)

r.check('zero page errors across both rides', errs1c.length + errs2c.length === 0, errs1c.concat(errs2c).slice(0, 3).join(' | '))
r.exit(browser)
