// #10755 — the TIDAL RUSH phone-landscape chrome audit. Scout round 18 (#10751)
// measured the collision at 844x390: the airborne trick hint box (flow child of
// the centre band) lands at y 169-206 while the bottom stack rides padLift over
// the pad band at y 151-194 — two transient readouts sharing the middle strip
// of the frame (and the hint's bottom edge also spills onto the pad's top edge).
// The fix seats the hint in the sky corner below the docked type chip on short
// viewports; this check proves it BY RECT, in both directions:
//   - short (844x390, the repro): with the hint LIT mid-air, it intersects no
//     chrome — stack/boost/pen, count, col1, pad, type chip, score column,
//     bay, gate, AIR chip, pop, coach — and it stays lit (the #6785 cue
//     survives) and seated high (the top band, not the frame centre);
//   - the lifted stack is still lifted (padLift active — the bug's condition
//     is the tested condition, not a vacuous pass);
//   - portrait (390x844) and desktop (1280x720): the hint keeps its in-flow
//     static position (the media query never fires) and never meets the stack.
// Drives the race through the UNTRUSTED __tidalTest hook — a trusted keydown
// would hide the pad and drop padLift to 0, testing the wrong geometry.
// Advisory lane tool (#3104) — run: npm run tidalphonecheck.
import { launch } from './lib/harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const browser = await launch()
const out = []
const ok = (n, c, x = '') => { out.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`); if (!c) process.exitCode = 1 }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const hit = (a, b) => a && b && !(a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y)

// Every rect the audit sweeps, resolved by the selectors that exist on BOTH
// sides of the fix (text leaves, existing data-hud hooks, DOM order) — the
// check is red on the unfixed flow layout and green on the seated one.
const rects = (page) => page.evaluate(() => {
    const r = (el) => {
        if (!el) return null
        const b = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return { x: b.x, y: b.y, right: b.right, bottom: b.bottom, w: b.width, h: b.height, op: +cs.opacity, pos: cs.position, disp: cs.display }
    }
    const leaf = (t) => [...document.querySelectorAll('div')].find((n) => n.childElementCount === 0 && (n.textContent || '').trim() === t)
    const hintLeaf = leaf('BRAKE = BACK FLIP')
    const hint = hintLeaf ? hintLeaf.parentElement : null
    const air = leaf('A I R')
    const boost = document.querySelector('[data-hud="boostwrap"]')
    const stack = boost ? boost.parentElement : null
    const gateLeaf = [...document.querySelectorAll('span')].find((n) => /^▶/.test((n.textContent || '').trim()))
    const bayLeaf = [...document.querySelectorAll('div')].find((n) => n.childElementCount === 0 && /SUNNY BAY|STORM BAY/.test(n.textContent || ''))
    return {
        hint: r(hint), airChip: r(air),
        pop: r(air ? air.previousElementSibling : null),
        coach: r(hint ? hint.nextElementSibling : null),
        bay: r(bayLeaf), gate: r(gateLeaf ? gateLeaf.parentElement : null),
        stack: r(stack), boost: r(boost), pen: r(stack ? stack.firstElementChild : null),
        stackBottomStyle: stack ? stack.style.bottom : null,
        count: r(document.querySelector('[data-hud="count"]')),
        col1: r(document.querySelector('[data-hud="col1"]')),
        pad: r(document.querySelector('[data-vc="1"]')),
        typechip: r(document.querySelector('[data-vc="typecycle"]')),
        scorecol: r(leaf('SCORE') ? leaf('SCORE').parentElement : null),
        craft: window.__tidalTest.craft(),
    }
})

// One short-viewport leg: race, hold throttle, catch the hint lit mid-air, sweep.
async function shortLeg(page, w, h, seed) {
    await page.goto(`${BASE}/tidal-rush?seed=${seed}`, { waitUntil: 'load' })
    await page.waitForFunction('window.__tidalTest', null, { timeout: 20000 })
    await page.waitForTimeout(1200)
    await page.evaluate(() => window.__tidalTest.press('Space'))
    await page.waitForFunction(() => window.__tidalTest.probe().screen === 'play', { timeout: 8000 })
    await page.evaluate(() => window.__tidalTest.press('ArrowUp'))
    let cap = null
    for (let i = 0; i < 600 && !cap; i++) {
        await page.waitForTimeout(50)
        const c = await page.evaluate(() => window.__tidalTest.craft())
        if (!c || !c.airborne) continue
        await page.waitForTimeout(150) // airTicks >= HUD_TICKS (3) + a frame write
        const m = await rects(page)
        if (m.hint && m.hint.op > 0.5 && m.hint.disp !== 'none') { cap = m; break }
    }
    await page.evaluate(() => window.__tidalTest.release('ArrowUp'))
    return cap
}

// A tall leg: hint must stay IN FLOW (static) — the media query never fires.
async function tallLeg(page, w, h, seed) {
    await page.goto(`${BASE}/tidal-rush?seed=${seed}`, { waitUntil: 'load' })
    await page.waitForFunction('window.__tidalTest', null, { timeout: 20000 })
    await page.waitForTimeout(1200)
    await page.evaluate(() => window.__tidalTest.press('Space'))
    await page.waitForFunction(() => window.__tidalTest.probe().screen === 'play', { timeout: 8000 })
    await page.waitForTimeout(800)
    return rects(page)
}

// #11156 round-20 bullet 2: the way-home marker's safe margin. The scout's
// own repro drive — gas held, right-steer pulses every 2.2 s — so the next
// gate swings off the right edge as the hull advances (round-20 shot 52,
// round-21 shot 24-land-sweep3: chevron + metre on the SPEED readout and
// the rank chip, both unread at once). Sample every awake frame and sweep
// the marker against col1, the chip column it landed on. The law: an awake
// marker intersects no chip column, keeps its 8px margin, still points
// (rotation applied) and stays on screen.
async function guideLeg(page, w, h, seed) {
    await page.goto(`${BASE}/tidal-rush?seed=${seed}`, { waitUntil: 'load' })
    await page.waitForFunction('window.__tidalTest', null, { timeout: 20000 })
    await page.waitForTimeout(1200)
    await page.evaluate(() => window.__tidalTest.press('Space'))
    await page.waitForFunction(() => window.__tidalTest.probe().screen === 'play', { timeout: 8000 })
    await page.evaluate(() => window.__tidalTest.press('ArrowUp'))
    const samples = []
    for (let i = 0; i < 240; i++) {
        if (i % 44 === 0) await page.evaluate(() => window.__tidalTest.press('ArrowRight'))
        if (i % 44 === 10) await page.evaluate(() => window.__tidalTest.release('ArrowRight'))
        await page.waitForTimeout(50)
        const g = await page.evaluate(() => {
            const el = document.querySelector('[data-hud="guide"]')
            if (!el) return null
            const b = el.getBoundingClientRect()
            const r = (q) => { const n = document.querySelector(q); if (!n) return null; const c = n.getBoundingClientRect(); return { x: c.x, y: c.y, right: c.right, bottom: c.bottom } }
            const arrow = el.querySelector('svg')
            return { x: b.x, y: b.y, right: b.right, bottom: b.bottom, op: +getComputedStyle(el).opacity, col1: r('[data-hud="col1"]'), rot: arrow ? arrow.style.transform : '' }
        })
        if (g && g.op > 0.5) samples.push(g)
    }
    await page.evaluate(() => { window.__tidalTest.release('ArrowUp'); window.__tidalTest.release('ArrowRight') })
    return samples
}

try {
    const errors = []
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
    page.setDefaultTimeout(60000)
    page.on('pageerror', (e) => errors.push(e.message))

    // --- the repro leg: 844x390, hint lit mid-air over the LIFTED stack
    const R = await shortLeg(page, 844, 390, '1234567')
    ok('the hint lights mid-air at 844x390 (the #6785 cue survives)', !!R, R ? '' : 'never caught lit')
    if (R) {
        ok('the stack is still lifted (padLift active — the bug condition)', R.stackBottomStyle !== '' && R.stackBottomStyle !== null, `bottom ${R.stackBottomStyle}`)
        const sweep = [
            ['stack', R.stack], ['boost bar', R.boost], ['pen chip', R.pen],
            ['countdown', R.count.op > 0.5 ? R.count : null], ['col1', R.col1],
            ['pad', R.pad], ['type chip', R.typechip], ['score column', R.scorecol],
            ['bay masthead', R.bay], ['gate chip', R.gate],
            ['AIR chip', R.airChip.op > 0.5 ? R.airChip : null],
            ['pop', R.pop.op > 0.5 ? R.pop : null], ['coach', R.coach.op > 0.5 ? R.coach : null],
        ]
        const bad = sweep.filter(([n, r]) => hit(R.hint, r)).map(([n, r]) => `${n} y${r.y.toFixed(0)}-${r.bottom.toFixed(0)}`)
        ok('the lit hint intersects no chrome at 844x390', bad.length === 0, bad.join('; '))
        ok('the hint is seated in the top band (y < 110, not frame centre)', R.hint.y < 110 && R.hint.y + R.hint.h < 151, `hint y ${R.hint.y.toFixed(1)}-${R.hint.bottom.toFixed(1)}`)
        ok('the hint clears the score column by 8px', R.hint.bottom + 8 <= R.scorecol.y || R.hint.right + 8 <= R.scorecol.x, `hint bottom ${R.hint.bottom.toFixed(1)} score top ${R.scorecol.y.toFixed(1)}`)
    }

    // --- a second short size: 568x320 (iPhone SE landscape) — same law
    await page.setViewportSize({ width: 568, height: 320 })
    const R2 = await shortLeg(page, 568, 320, '7654321')
    ok('the hint lights mid-air at 568x320', !!R2, R2 ? '' : 'never caught lit')
    if (R2) {
        const sweep2 = [
            ['stack', R2.stack], ['boost bar', R2.boost], ['col1', R2.col1], ['pad', R2.pad],
            ['type chip', R2.typechip], ['score column', R2.scorecol], ['bay masthead', R2.bay],
            ['gate chip', R2.gate], ['AIR chip', R2.airChip.op > 0.5 ? R2.airChip : null],
        ]
        const bad2 = sweep2.filter(([n, r]) => hit(R2.hint, r)).map(([n, r]) => `${n} y${r.y.toFixed(0)}-${r.bottom.toFixed(0)}`)
        ok('the lit hint intersects no chrome at 568x320', bad2.length === 0, bad2.join('; '))
    }

    // --- portrait 390x844: in flow, clear of the stack (which never met it)
    await page.setViewportSize({ width: 390, height: 844 })
    const P = await tallLeg(page, 390, 844, '1234567')
    ok('portrait hint stays in flow (static)', P.hint && P.hint.pos === 'static', P.hint ? P.hint.pos : 'no hint')
    ok('portrait hint clear of the stack', !hit(P.hint, P.stack), P.hint && P.stack ? `hint ${P.hint.y.toFixed(0)}-${P.hint.bottom.toFixed(0)} stack ${P.stack.y.toFixed(0)}-${P.stack.bottom.toFixed(0)}` : 'missing')

    // --- desktop 1280x720: in flow, untouched
    await page.setViewportSize({ width: 1280, height: 720 })
    const D = await tallLeg(page, 1280, 720, '1234567')
    ok('desktop hint stays in flow (static)', D.hint && D.hint.pos === 'static', D.hint ? D.hint.pos : 'no hint')
    ok('desktop hint clear of the stack', !hit(D.hint, D.stack), D.hint && D.stack ? `hint ${D.hint.y.toFixed(0)}-${D.hint.bottom.toFixed(0)} stack ${D.stack.y.toFixed(0)}-${D.stack.bottom.toFixed(0)}` : 'missing')

    // --- #11156 round-20 bullet 2: the marker's safe margin off the chip
    // column, at the repro size (844x390) and a second short size (568x320)
    await page.setViewportSize({ width: 844, height: 390 })
    const G = await guideLeg(page, 844, 390, '1234567')
    ok('the way-home marker wakes off the line at 844x390 (the bullet condition)', G.length > 0, `${G.length} awake samples`)
    if (G.length) {
        const badG = G.filter((g) => hit(g, g.col1)).length
        ok('the awake marker intersects no chip column (col1)', badG === 0, `${badG}/${G.length} samples on the column`)
        const last = G[G.length - 1]
        ok('the awake marker keeps its 8px margin off col1', last.col1 && (last.right + 8 <= last.col1.x || last.bottom + 8 <= last.col1.y || last.y + 8 >= last.col1.bottom), last.col1 ? `marker right ${last.right.toFixed(1)} col x ${last.col1.x.toFixed(1)}` : 'no col1')
        ok('the chevron still points (rotation applied)', G.every((g) => /rotate\(/.test(g.rot)))
        ok('the marker stays on screen', G.every((g) => g.x >= 0 && g.right <= 844 && g.y >= 0 && g.bottom <= 390))
    }
    await page.setViewportSize({ width: 568, height: 320 })
    const G2 = await guideLeg(page, 568, 320, '7654321')
    ok('the marker wakes off the line at 568x320', G2.length > 0, `${G2.length} awake samples`)
    if (G2.length) {
        const badG2 = G2.filter((g) => hit(g, g.col1)).length
        ok('the awake marker intersects no chip column at 568x320', badG2 === 0, `${badG2}/${G2.length} samples on the column`)
    }

    ok('zero pageerrors', errors.length === 0, errors.slice(0, 3).join(';'))
    await page.close()
} finally {
    await browser.close()
}
console.log(out.join('\n'))
console.log(out.every((l) => l.startsWith('PASS')) ? 'TIDAL PHONE CHECK GREEN' : 'TIDAL PHONE CHECK RED')
process.exit(process.exitCode || 0)
