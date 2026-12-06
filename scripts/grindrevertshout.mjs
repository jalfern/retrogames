#!/usr/bin/env node
// grindrevertshout — THE LANDING FAMILY SPEAKS, PROVEN ON THE PAGE (#3941 slice 127).
// THPS (PS1, 1999) prints the name of every paid trick — Revert and the Big/Mega
// Air tiers included. The sim has paid all three AT the callout moment since slices
// 1/2 (land(): grab → spin → flip → Gap → tier → plant → Revert, one tick), yet
// the cabinet kept them on the msg toast. Slice 127 lets them shout through the
// SAME whitelist tail, first-paid: a word already lit this tick owns the slot.
// This leg needs no keys at all — the classic line pays Melon+Revert at t=742 (a
// landing whose only vocabulary word is the glue, so REVERT! owns it), and the
// SPIN loop's slam pays Spin 360 → Mega Air → WallPlant → Revert in one tick at
// t=511 (the spin owns that slot, the tier rides suppressed, the glue lands later
// on the same loop). Gap and grab names stay toast — the original names tricks,
// and neither is a trick name — so GAP! and MELON! must never reach the callout.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindrevertshout')

const calloutIn = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="callout"]')
    return el && parseFloat(el.style.opacity || '0') > 0 ? el.textContent : null
})
let page

// ── 1) the classic line shouts REVERT! — no keys ─────────────────────────────
page = await openGame(browser, { url: BASE + '?seed=7&style=0', hook: '__grindTest', wait: 500 })
const errs1 = []
page.on('pageerror', (e) => { errs1.push(String(e)) })
const seq1 = []
let last1 = null
const end1 = Date.now() + 45_000
while (Date.now() < end1) {
    const c = await calloutIn()
    if (c !== last1) { seq1.push(c); last1 = c }
    if (seq1.includes('REVERT!')) break
    await page.waitForTimeout(40)
}
const errs1c = errs1.slice()
await page.close()
r.check('the landing family speaks live — the classic line’s glue landing (Melon + Revert, t=742, the only vocabulary word the tick pays) shouts REVERT! on the callout, verbatim, uppercase, bang — zero keys pressed (#3941 slice 127)',
    seq1.includes('REVERT!') && !seq1.includes('MELON!') && !seq1.includes('GAP!'),
    `seq=${seq1.filter(Boolean).join('|') || 'silent'}`)

// ── 2) the slam landing is owned by the spin — first-paid, no keys ───────────
page = await openGame(browser, { url: BASE + '?seed=7&style=8', hook: '__grindTest', wait: 500 })
const errs2 = []
page.on('pageerror', (e) => { errs2.push(String(e)) })
const seq2 = []
let last2 = null
const end2 = Date.now() + 60_000
while (Date.now() < end2) {
    const c = await calloutIn()
    if (c !== last2) { seq2.push(c); last2 = c }
    if (seq2.includes('SPIN 360!') && seq2.includes('REVERT!')) break
    await page.waitForTimeout(40)
}
const errs2c = errs2.slice()
await page.close()
const firstBig = seq2.find((x) => ['SPIN 360!', 'MEGA AIR!', 'REVERT!'].includes(x))
const iSpin = seq2.indexOf('SPIN 360!')
const iRev = seq2.indexOf('REVERT!')
r.check('first-paid speaks at a shared landing — the SPIN loop’s slam pays Spin 360 + Mega Air + WallPlant + Revert in ONE tick, and the page says SPIN 360! (the earliest-paid word owns the slot; MEGA AIR! never overwrites it, and REVERT! speaks only after the spin word has burned out)',
    iSpin >= 0 && firstBig === 'SPIN 360!' && !seq2.includes('MEGA AIR!')
    && iRev > iSpin,
    `seq=${seq2.filter(Boolean).join('|') || 'silent'}`)

r.check('zero page errors across both rides', errs1c.length + errs2c.length === 0, errs1c.concat(errs2c).slice(0, 3).join(' | '))
r.exit(browser)
