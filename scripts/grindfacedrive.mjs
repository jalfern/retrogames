// grindfacedrive — #4464 polish: THE FACE LAW, SEEN ON THE PAGE.
// grindcheck pins park.js arithmetic node-side; this leg proves the CABINET
// wires it: the live HUD chip (data-q next-arrow-label) is the law the player
// reads, and its every frame must agree with an independent recomputation from
// the park tables — heading-aware pit exit, commit-over-void, letters-win and
// the close-range label (bare name under 3 m). Placements ride the DEV-only
// teleport (#3289 doctrine — the verbs and the chip still run through the real
// frame loop); the run starts, plays, dies and restarts with zero page errors.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'
import { LETTERS, GAP_LIP, GAP_LAND, GAP, parkHeight, AIM_AIR, overVoid } from '../src/games/GrindCity/park.js'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: BASE + '?seed=7', hook: '__grindTest', wait: 500 })
const r = new Report('grindfacedrive')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)); if (errors.length <= 2) console.log('PAGEERROR STACK:', e.stack) })

await page.evaluate(() => window.localStorage.clear())
await page.reload()
await page.waitForFunction(() => !!window.__grindTest, { timeout: 15000 })

// label as the DOM speaks it + the state the frame rode, sampled together
const chip = () => page.evaluate(() => {
    const el = document.querySelector('[data-q="next-arrow-label"]')
    const s = window.__grindTest.state()
    return { text: el ? el.textContent : null, x: s.x, y: s.y, z: s.z, heading: s.heading, phase: s.phase, screen: s.screen, letters: s.letters, gapDone: s.gapDone }
})
// independent expectation — the same five laws, recomputed here from the park
// tables; if cabinet and park ever drift, this leg names the frame.
const expect = (x, z, y, hdg, letters, gapDone) => {
    let best = null
    for (const l of LETTERS) {
        if (letters[l.k]) continue
        const d = Math.hypot(x - l.x, z - l.z)
        if (!best || d < best.d) best = { k: l.k, d, ax: l.x, az: l.z }
    }
    if (!best) {
        if (gapDone) return null
        const sunk = overVoid(x, z)
        const grounded = y <= parkHeight(x, z) + AIM_AIR
        const face = Math.sin(hdg)
        const pitN = face > 1e-9
        const airN = face > 1e-9
        const committed = z > GAP.z0 && z < GAP.z1 && (grounded || sunk)
        const a = grounded && sunk
            ? (pitN ? GAP_LAND : GAP_LIP)
            : committed ? (airN ? GAP_LAND : GAP_LIP) : GAP_LIP
        best = { k: 'GAP', d: Math.hypot(x - a.x, z - a.z), ax: a.x, az: a.z }
    }
    return {
        ...best,
        label: best.d < 3 ? `NEXT ${best.k}` : `NEXT ${best.k} \u00b7 ${Math.round(best.d)} m`,
    }
}
// place the rider honestly (teleport keeps the frame loop) and read the chip
// a few frames later — the label is rewritten every live frame. The wanted
// anchor is fixed at placement INTENT; the label is priced from the LIVE pose
// (the rider settles a step or two — law says which anchor, price says how far
// the live board stands from it).
const LEGS = { LAND: { ax: GAP_LAND.x, az: GAP_LAND.z, k: 'GAP' }, LIP: { ax: GAP_LIP.x, az: GAP_LIP.z, k: 'GAP' } }
const leg = async (p, settle, name, wantKind) => {
    await page.evaluate((q) => window.__grindTest.teleport(q), p)
    await page.waitForTimeout(settle)
    const c = await chip()
    const ind = c.phase === 'play' ? expect(c.x, c.z, c.y, c.heading, c.letters || {}, !!c.gapDone) : null
    const want = LEGS[wantKind] || (() => {
        const l = LETTERS.find(o => o.k === wantKind)
        return { ax: l.x, az: l.z, k: l.k }
    })()
    const wantLabel = ind && ind.ax === want.ax && ind.az === want.az ? ind.label : `ANCHOR-MISMATCH(${want.k}@${want.ax},${want.az})`
    r.check(`${name} — chip says “${c.text}”, want “${wantLabel}” (live pos ${c.x},${c.y.toFixed(2)},${c.z} hdg ${c.heading.toFixed(2)}; recompute picks ${ind ? ind.k + '@' + ind.ax + ',' + ind.az : 'dark'})`,
        ind !== null && ind.ax === want.ax && ind.az === want.az && c.text === wantLabel)
    return c
}

await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
await page.waitForFunction(() => (document.querySelector('[data-q="next-arrow-label"]') || {}).textContent !== '', null, { timeout: 4000 }).catch(() => {})
const opener = await chip()
r.check('the run opens live and the chip lights on the nearest letter',
    /^(NEXT [SKATE])( \u00b7 \d+ m)?$/.test(opener.text || ''), `text=${JSON.stringify(opener.text)} pos=${opener.x},${opener.z} phase=${opener.phase}`)

const ALL = { S: true, K: true, A: true, T: true, E: true }
const N = Math.PI / 2, S = -Math.PI / 2

// letters win first (slice 56), close range drops the price (new): park the
// rider 2.4 m off K — inside the bare-name band (<3 m) but outside the
// pickup radius (LETTER_R 1.5), so the letter is still HUNTED when read.
// (anchors re-grounded to the drain table, #4469: the close plate is K now.)
await leg({ x: 4, z: -6.4, y: 0, speed: 0, heading: S, letters: { ...ALL, K: false }, gapDone: false }, 200,
    'a letter 2.4 m away names itself WITHOUT a metre price', 'K')
await leg({ x: 20, z: -14, y: 0, speed: 0, heading: N, letters: { ...ALL, K: false }, gapDone: false }, 250,
    'a letter across the plaza prices the range', 'K')

// the face law on the pit floor (new): the same post, two facings
await leg({ x: 5, z: 7, y: -2.2, speed: 0, heading: N, letters: ALL, gapDone: false }, 250,
    'pit floor facing NORTH aims the landing pad (the bank is the honest exit)', 'LAND')
await leg({ x: 5, z: 7, y: -2.2, speed: 0, heading: S, letters: ALL, gapDone: false }, 250,
    'pit floor facing SOUTH keeps slice 58: back to the lip', 'LIP')
await leg({ x: 5, z: 7, y: -2.2, speed: 0, heading: Math.PI, letters: ALL, gapDone: false }, 250,
    'due south (π, float dust) is south — the chip does not wobble north', 'LIP')

// commitment: void under the board vs ground under the board, both airborne
await leg({ x: 5, z: 7, y: 0.5, speed: 8, heading: N, letters: ALL, gapDone: false }, 120,
    'airborne OVER THE VOID facing north promises the landing', 'LAND')
await leg({ x: 14, z: 7, y: parkHeight(14, 7) + 3, speed: 8, heading: N, letters: ALL, gapDone: false }, 120,
    'airborne over SOLID ground in the corridor commits nothing — the lip', 'LIP')

// letters still outrank the gap law
await leg({ x: 5, z: 7, y: -2.2, speed: 0, heading: N, letters: { ...ALL, E: false }, gapDone: false }, 250,
    'one letter left in the pit and the arrow hunts the LETTER, not the gap', 'E')

// die and restart: a real ollie, the flip armed on the DOWNSTROKE (B pressed
// after apex — 360° can't finish before concrete), so land() finds the flip
// unfinished and the rider slams. A kit SAVE may soften it; either way the
// run leaves play. start() then re-runs a fresh slate.
let died = false, msg = null
for (let attempt = 0; attempt < 4 && !died; attempt++) {
    // roll EAST along the pit floor and pop — the slam happens over the
    // trench floor (no crossing, no gap pay, no win route: the only way out
    // of play here is concrete). Arm the flip when the board is already
    // close to the floor — at 1020°/s it cannot close 360° in the last
    // ~0.1 s, so land() catches it unfinished and the rider slams.
    await page.evaluate(() => window.__grindTest.teleport({ x: 5, z: 7, y: -2.2, speed: 6, heading: 0, letters: { S: true, K: true, A: true, T: true, E: true }, gapDone: false }))
    await page.evaluate(() => { const g = window.__grindTest; g.press('Space'); setTimeout(() => g.release('Space'), 70) })
    await page.waitForFunction(() => window.__grindTest.state().air === true, null, { timeout: 4000 }).catch(() => {})
    await page.waitForFunction(() => { const s = window.__grindTest.state(); return s.air && s.vy <= -3 && s.y <= -1.55 }, null, { timeout: 4000 }).catch(() => {})
    await page.evaluate(() => { const g = window.__grindTest; g.press('ShiftLeft'); setTimeout(() => g.release('ShiftLeft'), 70) })
    died = await page.waitForFunction(() => {
        const s = window.__grindTest.state()
        return s.phase !== 'play' || (s.msg && /BAILED|SAVE/.test(s.msg))
    }, null, { timeout: 3000 }).then(() => true).catch(() => false)
    msg = await page.evaluate(() => window.__grindTest.state().msg)
}
r.check('an unfinished flip eats concrete — the run dies short (slam or kit-save, named)', died, `msg=${JSON.stringify(msg)}`)
await page.evaluate(() => window.__grindTest.start())
await page.waitForFunction(() => window.__grindTest.state().phase === 'play', null, { timeout: 8000 })
await page.waitForTimeout(400)
const fresh = await chip()
const freshInd = fresh.phase === 'play' ? expect(fresh.x, fresh.z, fresh.y, fresh.heading, fresh.letters || {}, !!fresh.gapDone) : null
r.check('restart is a fresh slate — letters cleared (at most one just collected on the roll-in) and the chip re-lights live: its text equals the independent recompute at the pose it rides',
    Object.keys(fresh.letters || {}).length <= 1 && freshInd !== null && fresh.text === freshInd.label,
    `text=${JSON.stringify(fresh.text)} letters=${JSON.stringify(fresh.letters)} recompute=${JSON.stringify(freshInd && freshInd.label)}`)

r.check('zero page errors across the whole drive', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
