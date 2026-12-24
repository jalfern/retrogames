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

// #10865 — the names live in the corner stack now (data-q="trickstack"): one
// row per paid name, the container's opacity is the stack's. Exact per row.
const stackWords = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="trickstack"]')
    if (!el || parseFloat(el.style.opacity || '0') === 0) return []
    return Array.from(el.children).map((c) => c.textContent).filter((t) => !/^\+\d+$/.test(t))
})
const chipIn = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="attract-style"]')
    return el ? { txt: el.textContent, op: Number(el.style.opacity) } : null
})

// ── the MEGA loop speaks its tier, alone — no keys ────────────────────────────
const page = await openGame(browser, { url: BASE + '?seed=7&style=9', hook: '__grindTest', wait: 500 })
const errs = []
page.on('pageerror', (e) => { errs.push(String(e)) })
let chip = null, style0 = -1
for (let k = 0; k < 24 && !(chip && chip.op > 0.5 && style0 === 9); k++) {
    await page.waitForTimeout(500)
    style0 = await page.evaluate(() => window.__grindTest.state().attractStyle)
    chip = await chipIn()
}
const seenSet = new Set()
const seenOrder = []
const end = Date.now() + 60_000
while (Date.now() < end) {
    for (const t of await stackWords()) {
        if (!seenSet.has(t)) { seenSet.add(t); seenOrder.push(t) }
    }
    if (seenSet.has('MEGA AIR!') && seenSet.has('REVERT!')) break
    await page.waitForTimeout(40)
}
const mega = seenOrder.indexOf('MEGA AIR!')
const rev = seenOrder.indexOf('REVERT!')
r.check('the tenth rider rides: ?style=9 origins the rotation on MEGA — the corner chip says LOOP 1/13 · MEGA (#3941 slice 128; slice 129 grew the plate 10→11 with BIG, slice 131 grew it 11→12 with RUNG)',
    style0 === 9 && !!chip && /LOOP 1\/13 · MEGA/.test(chip.txt || '') && chip.op > 0.5,
    `style=${style0} chip=${chip ? `"${chip.txt}"@${chip.op}` : 'missing'}`)
r.check('the tier stands alone live — the steer-free slam plants at the end-wall and the corner stack gets MEGA AIR! as the landing tick\'s ONLY vocabulary word: no SPIN 360! ever appears (nothing was asked), the silent names (Gap, grab, WallPlant) never reach the stack, and REVERT! joins only after the tier at the far-coping Melon landing — zero keys pressed (#3941 slice 128, #10865)',
    mega >= 0 && rev > mega && !seenSet.has('SPIN 360!') && !seenSet.has('MELON!') && !seenSet.has('GAP!')
    && !seenSet.has('WALL PLANT!') && !seenSet.has('INDY!'),
    `seen=${seenOrder.join('|') || 'silent'}`)
r.check('zero page errors on the MEGA ride', errs.length === 0, errs.slice(0, 3).join(' | '))

r.exit(browser)
