#!/usr/bin/env node
// grindmegashout — THE TIER STANDS ALONE, PROVEN ON THE PAGE (#3941 slice 128).
// Slice 127 hung Revert / Big Air / Mega Air on the cabinet tail, but the honest
// note stayed: no bot line lands a tier UNACCOMPANIED — every tier the park pays
// arrives beside a trick word that outranks it, so the page had printed REVERT!
// and SPIN 360! live yet MEGA AIR!, the most THPS callout of them all, had never
// stood alone. v9 rides the SPIN loop's own WP_SPIN line and presses the same
// nose slam ASKING NOTHING — no press-in steer, no hold — so no spin word exists
// to compete, and the landing tick pays Gap → Mega Air → WallPlant with the tier
// as its first vocabulary word. Zero keys: the attract program speaks.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const r = new Report('grindmegashout')

const calloutIn = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="callout"]')
    return el && parseFloat(el.style.opacity || '0') > 0 ? el.textContent : null
})
const chipIn = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="attract-style"]')
    return el ? el.textContent : null
})

// ── the MEGA loop speaks its tier, alone — no keys ────────────────────────────
const page = await openGame(browser, { url: BASE + '?seed=7&style=9', hook: '__grindTest', wait: 500 })
const errs = []
page.on('pageerror', (e) => { errs.push(String(e)) })
const chip = await chipIn()
const seq = []
let last = null
const end = Date.now() + 60_000
while (Date.now() < end) {
    const c = await calloutIn()
    if (c !== last) { seq.push(c); last = c }
    if (seq.includes('MEGA AIR!') && seq.includes('REVERT!')) break
    await page.waitForTimeout(40)
}
const mega = seq.indexOf('MEGA AIR!')
const rev = seq.indexOf('REVERT!')
r.check('the corner chip names the tenth rider — LOOP 1/10 · MEGA behind the title (?style=9 origins the rotation on the steer-free slam)',
    /LOOP 1\/10 · MEGA/.test(chip || ''), `chip=${chip || 'none'}`)
r.check('the tier stands alone live — the steer-free slam plants at the end-wall and the page shouts MEGA AIR! as the landing tick\'s ONLY vocabulary word: no SPIN 360! ever appears (nothing was asked), the silent names (Gap, grab, WallPlant) never reach the callout, and REVERT! speaks only after the tier word burns out at the far-coping Melon landing — zero keys pressed (#3941 slice 128)',
    mega >= 0 && rev > mega && !seq.includes('SPIN 360!') && !seq.includes('MELON!') && !seq.includes('GAP!')
    && !seq.includes('WALL PLANT!') && !seq.includes('INDY!'),
    `seq=${seq.filter(Boolean).join('|') || 'silent'}`)
r.check('zero page errors on the MEGA ride', errs.length === 0, errs.slice(0, 3).join(' | '))

r.exit(browser)
