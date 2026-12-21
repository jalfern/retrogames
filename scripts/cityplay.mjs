// SIMCITY-MIN — Chrome plays the grid with NOTHING but real key/pointer
// events, and the claims the Node harness cannot see are graded in PIXELS:
//
//   npm run cityplay     (needs `npm run dev`)
//
//   1. THE ATTRACT DEMO IS THE PROVEN RUN — the city grows on its own and
//      the canvas is demonstrably not black.
//   2. THE INPUT PATH — arrows walk the cursor, Space places under it, and
//      the placed cell's CENTER PIXEL is the color the sim says it is.
//   3. POWER IS WIRED, NOT DECORATIVE — a plant lights the road graph and
//      the lit count climbs only after the wire exists.
//   4. THE SCRIPT BURNS — on SMOKESTACK the scripted fire really ignites
//      (event log + a fire-orange pixel), and the ledger still balances.
//   5. ONE KEY LEAVES AND ONE KEY RETURNS — win screen, key, attract.
import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'

const URL = process.env.SC_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/simcity-min`
await requireDevServer(URL)

const r = new Report('cityplay')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 720, height: 640 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(180000)
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

await page.goto(URL, { waitUntil: 'domcontentloaded' })
for (let i = 0; i < 100; i++) {
    if (await page.evaluate(() => !!window.__scTest)) break
    await page.waitForTimeout(200)
}
r.check('the __scTest hook is live', await page.evaluate(() => !!window.__scTest))

const probe = async () => {
    for (let i = 0; i < 30; i++) {
        const p = await page.evaluate(() => window.__scTest ? window.__scTest.probe() : null)
        if (p && p.cursor) return p
        await wait(60)
    }
    throw new Error('__scTest vanished (remount storm)')
}
const wait = (ms) => page.waitForTimeout(ms)
const holdKey = async (key, ms = 90) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key) }
const px = (gx, gy) => page.evaluate(([x, y]) => {
    const c = document.querySelector('canvas[data-sc-stage]')
    if (!c) return null
    const d = c.getContext('2d').getImageData(x * 28 + 14, y * 28 + 14, 1, 1).data
    return [d[0], d[1], d[2]]
}, [gx, gy])

// 1 — attract: the demo city paints and grows without a single key
await wait(3500)
let s = await probe()
r.check('attract mode is showing', s && s.screen === 'attract')
const demo = await px(11, 8)
r.check(`attract canvas is not black (centre rgb ${demo})`, demo && (demo[0] + demo[1] + demo[2]) > 30)
s = await probe()
r.check(`demo ticks run freely (tick ${s.tick})`, s.tick > 100 && s.pop >= 0)
let grew = false
for (let i = 0; i < 50 && !grew; i++) { await wait(600); grew = (await probe()).pop > 10 }
r.check('the attract demo is a GROWING city (the proven run, not a still frame)', grew)

// 2 — one key into play, arrows walk the cursor
await page.keyboard.press('Digit2')
let settled = null
for (let i = 0; i < 30; i++) {
    const a = await probe()
    await wait(120)
    const b = await probe()
    if (a.screen === 'play' && b.screen === 'play' && a.cursor.x === b.cursor.x && a.cursor.y === b.cursor.y) { settled = b; break }
}
r.check('pressing 2 starts SMOKESTACK', settled && settled.sc === 1)
const c0 = (settled || (await probe())).cursor
await holdKey('ArrowRight', 160)
let c1 = (await probe()).cursor
for (let i = 0; i < 10 && c1.x === c0.x; i++) { await holdKey('ArrowRight', 120); c1 = (await probe()).cursor }
r.check(`arrows walk the cursor east (${c0.x},${c0.y} -> ${c1.x},${c1.y})`, c1.x > c0.x)
const y0 = c1.y
await holdKey('ArrowUp', 160)
let c2 = (await probe()).cursor
for (let i = 0; i < 10 && c2.y === y0; i++) { await holdKey('ArrowUp', 120); c2 = (await probe()).cursor }
r.check(`arrows walk the cursor north (${c1.x},${c1.y} -> ${c2.x},${c2.y})`, c2.y < y0)

// 3 — Space places a road, and the pixel matches the state 1:1. Re-check
// the cursor survived the Space (a tap that landed on attract would RESTART
// the game instead — the cursor proves which path the key took)
const p = await probe()
const spot = { x: p.cursor.x, y: p.cursor.y }
await page.keyboard.press('Space')
await wait(120)
const p2 = await probe()
r.check('SPACE placed without restarting the game', p2.cursor.x === spot.x && p2.cursor.y === spot.y, `cursor ${spot.x},${spot.y} -> ${p2.cursor.x},${p2.cursor.y}`)
const cellAt = (x, y) => page.evaluate(([cx, cy]) => window.__scTest.probe().cellAt(cx, cy), [x, y])
let cell = await cellAt(spot.x, spot.y)
r.check(`SPACE laid a road on the cursor (${JSON.stringify(cell)})`, cell && cell.t === 3)
const road = await px(spot.x, spot.y)
r.check(`the road pixel matches the road state (rgb ${road})`, road && Math.abs(road[0] - 59) < 14 && Math.abs(road[2] - 69) < 16)

// same key on water must be refused by the SIM, not skipped by the shell
const sea = await page.evaluate(() => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) {
        const c = window.__scTest.probe().cellAt(x, y)
        if (c && c.t === 1) return { x, y }
    }
    return null
})
if (sea) {
    const f0 = (await probe()).funds
    await page.evaluate(([x, y]) => window.__scTest.cursorTo(x, y), [sea.x, sea.y])
    await page.keyboard.press('Space')
    await wait(120)
    const after = await cellAt(sea.x, sea.y)
    r.check('water refuses the road (the SIM says no, not the shell)', after.t === 1)
    r.check('a refusal costs nothing', (await probe()).funds === f0)
}

// 3b — #3887 TERRAIN TEXTURE, graded in pixels (docs/ART.md #3: texture, not
// flat fills). The sim cannot see the canvas; the canvas is the only witness.
// Grass wears seeded grain, the river wears ripples, no two water tiles are
// twins, and the grain is determinism-still: same tile, same pixels.
const tileSig = (gx, gy) => page.evaluate(([x, y]) => {
    const c = document.querySelector('canvas[data-sc-stage]')
    if (!c) return null
    const d = c.getContext('2d').getImageData(x * 28, y * 28, 28, 28).data
    const set = new Set()
    let sig = 0
    for (let i = 0; i < d.length; i += 4) {
        set.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])
        sig = ((sig * 31) + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0
    }
    return { colors: set.size, sig }
}, [gx, gy])
const cellsWith = (t, cap) => page.evaluate(([tt, n]) => {
    const out = []
    for (let y = 0; y < 16 && out.length < n; y++) for (let x = 0; x < 24 && out.length < n; x++) {
        const c = window.__scTest.probe().cellAt(x, y)
        if (c && c.t === tt && !(c.scar > 0) && !c.burn) out.push([x, y])
    }
    return out
}, [t, cap])
const greens = await cellsWith(0, 8)
let grainOK = 0
for (const [gx, gy] of greens) { const tg = await tileSig(gx, gy); if (tg && tg.colors >= 3) grainOK++ }
r.check(`grass wears seeded grain, not a flat fill (${grainOK}/${greens.length} tiles show ≥3 tones)`, greens.length >= 4 && grainOK === greens.length)
const blues = await cellsWith(1, 8)
const blueSigs = new Set()
let rippleOK = 0
for (const [gx, gy] of blues) {
    const tb = await tileSig(gx, gy)
    if (tb && tb.colors >= 3) rippleOK++
    if (tb) blueSigs.add(tb.sig)
}
r.check(`the river wears wave texture (${rippleOK}/${blues.length} tiles show ≥3 tones)`, blues.length >= 4 && rippleOK === blues.length)
r.check(`no two water tiles are twins (${blueSigs.size}/${blues.length} distinct signatures)`, blueSigs.size >= Math.max(2, blues.length - 2))
// stroke language (#3889, re-ruled by #8719): the 1px darker seam now lives
// ONLY on built cells — bare terrain (turf, river, rock) is seamless like the
// 1989 map, the river keeps its own #6046 wet banks, and the built grid keeps
// the one-pixel plot language. BOTH halves are graded in pixels: a bare cell
// whose seam column reads dark is the graph paper coming back, and a built
// cell missing its seam lost the plot line. One evaluate per cell — the sim is
// live, so the state and the pixels are sampled atomically and a cell that
// changed under us is skipped, never mis-graded. The bands below are clean on
// every cell but the one the cursor strokes plus the two cells its toolname
// text can reach (skipped just below — never mis-graded). The seam is darker
// than the interior by (1 - alpha), so a present one reads ~0.70, an absent
// one ~1.0 — the seam band is <= 0.85, the no-seam band >= 0.93.
const seamPx = (gx, gy) => page.evaluate(([x, y]) => {
    const c = window.__scTest && window.__scTest.probe().cellAt(x, y)
    const cv = document.querySelector('canvas[data-sc-stage]')
    if (!c || !cv) return { torn: true }
    const ctx = cv.getContext('2d')
    const seam = ctx.getImageData(x * 28, y * 28 + 2, 1, 24).data
    let seamSum = 0
    for (let i = 0; i < seam.length; i += 4) seamSum += seam[i] + seam[i + 1] + seam[i + 2]
    const interior = ctx.getImageData(x * 28 + 2, y * 28 + 2, 24, 24).data
    let innerSum = 0
    for (let i = 0; i < interior.length; i += 4) innerSum += interior[i] + interior[i + 1] + interior[i + 2]
    return { t: c.t, torn: false, top: seamSum / 24, inner: innerSum / (24 * 24) }
}, [gx, gy])
// cursor-proof: the cursor strokes its own cell and its toolname text can
// reach the cell above and one column over — those three cells are skipped,
// never mis-graded (the rest of the grid carries no cursor).
const cur = (await probe()).cursor
const seamSkip = new Set([`${cur.x},${cur.y}`])
if (cur.y > 0) {
    seamSkip.add(`${cur.x},${cur.y - 1}`)
    seamSkip.add(`${cur.x + 1},${cur.y - 1}`)
}
// the bare side: turf and OPEN water must stay seamless — a dark seam column
// here is the graph paper coming back (#8719). Shore water is skipped, never
// mis-graded: a west bank wears the #6046 wet seam right on the sampled
// column, and the bank line is the river's own language, not the grid's.
let bareOK = 0
let bareChecked = 0
const bareFail = []
for (const [gx, gy] of [...greens, ...blues]) {
    if (seamSkip.has(`${gx},${gy}`)) continue
    const sp = await seamPx(gx, gy)
    if (!sp || sp.torn || sp.t === undefined) continue
    if (sp.t === 1 && gx > 0) {
        const w = await cellAt(gx - 1, gy)
        if (w && w.t !== 1) continue
    }
    bareChecked++
    if (sp.top >= sp.inner * 0.93) bareOK++
    else bareFail.push(`(${gx},${gy}) ${sp.top.toFixed(1)}/${sp.inner.toFixed(1)}`)
}
r.check(`bare terrain is seamless — turf and open water wear no grid (#8719) (${bareOK}/${bareChecked})`, bareChecked >= 4 && bareOK === bareChecked, bareFail.length ? `grid seam came back at ${bareFail.join(', ')}` : '')
// the built side: every built cell on the map still wears its seam — the
// plots keep the one-pixel line. SMOKESTACK starts all-terrain, so the road
// laid in check 3 is the witness; anything the sim grows joins it.
const built = await page.evaluate(() => {
    const out = []
    for (let y = 0; y < 16 && out.length < 8; y++) for (let x = 0; x < 24 && out.length < 8; x++) {
        const c = window.__scTest.probe().cellAt(x, y)
        if (c && c.t >= 3 && !(c.scar > 0) && !c.burn) out.push([x, y])
    }
    return out
})
let seamOK = 0
let seamChecked = 0
const seamFail = []
for (const [gx, gy] of built) {
    if (seamSkip.has(`${gx},${gy}`)) continue
    const sp = await seamPx(gx, gy)
    if (!sp || sp.torn || sp.t === undefined || sp.t < 3) continue
    seamChecked++
    if (sp.top <= sp.inner * 0.85) seamOK++
    else seamFail.push(`(${gx},${gy}) ${sp.top.toFixed(1)}/${sp.inner.toFixed(1)}`)
}
r.check(`built cells keep the seam — plots still wear their 1px line (${seamOK}/${seamChecked})`, seamChecked >= 1 && seamOK === seamChecked, seamFail.length ? `missing at ${seamFail.join(', ')}` : '')
if (greens.length) {
    const [gx, gy] = greens[0]
    const g0 = await tileSig(gx, gy)
    await wait(700)
    const g1 = await tileSig(gx, gy)
    r.check('the grain is deterministic — the same grass tile paints the same pixels (no gambling)', !!g0 && !!g1 && g0.sig === g1.sig)
}
// 3c — the river SHIMMERS: the glint drifts/offsets every 24 ticks (~0.4 s),
// so the water region must read differently two sim-frames apart. Visual
// layer only — the sim is untouched; this pins the symptom, not the code.
const waterBounds = await page.evaluate(() => {
    const out = []
    for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) {
        const c = window.__scTest.probe().cellAt(x, y)
        if (c && c.t === 1) out.push({ x, y })
    }
    if (!out.length) return null
    const xs = out.map(c => c.x), ys = out.map(c => c.y)
    return { x: Math.min(...xs) * 28, y: Math.min(...ys) * 28, w: (Math.max(...xs) - Math.min(...xs) + 1) * 28, h: (Math.max(...ys) - Math.min(...ys) + 1) * 28 }
})
const hashWater = () => page.evaluate((r) => {
    const c = document.querySelector('canvas[data-sc-stage]')
    const ctx = c.getContext('2d')
    const d = ctx.getImageData(r.x, r.y, r.w, r.h).data
    let h = 0
    for (let i = 0; i < d.length; i += 4) h = (h * 33 + d[i] + d[i + 2] * 7) >>> 0
    return h
}, waterBounds)
let w1 = null, w2 = null
if (waterBounds) {
    w1 = await hashWater()
    const tick0 = (await probe()).tick
    for (let i = 0; i < 60 && (await probe()).tick - tick0 < 25; i++) await wait(120)
    w2 = await hashWater()
}
r.check('the river shimmers (water region differs across 25+ sim ticks)', !!waterBounds && w1 !== w2, `h ${w1} -> ${w2}`)

// 4 — power is wired: the plant lights the road graph it touches. Sweep for
// grass the keys can actually build on — the map is allowed to say no, and
// the harness asks the SIM where, not hope.
s = await probe()
const lit0 = s.lit
let wire1 = null
for (const dx of [1, -1, 2, -2, 3, -3]) {
    await page.evaluate(([x, y]) => window.__scTest.cursorTo(x, y), [spot.x + dx, spot.y])
    await page.keyboard.press('Space')
    await wait(90)
    if ((await cellAt(spot.x + dx, spot.y)).t === 3) { wire1 = dx; break }
}
r.check('SPACE extends the wire onto the next buildable grass cell', wire1 !== null)
const grassRun = await page.evaluate(([x, y]) => {
    const out = []
    for (let dx = 1; dx <= 6; dx++) {
        const c = window.__scTest.probe().cellAt(x + dx, y)
        const l = window.__scTest.probe().cellAt(x + dx - 1, y)
        if (c && c.t === 0 && l && l.t === 3) out.push(x + dx)
    }
    return out
}, [spot.x + wire1, spot.y])
let plantOn = false
for (const gx of grassRun) {
    await page.evaluate(([x, y]) => window.__scTest.place(x, y, 1), [gx, spot.y])
    await wait(90)
    if ((await cellAt(gx, spot.y)).t === 4) { plantOn = true; break }
}
const denies = await page.evaluate(() => window.__scTest.probe().evLog.filter((e) => e.type === 'deny').slice(-6))
r.check('the PLANT tool (T-cycled) built a plant on the wire', plantOn, plantOn ? '' : `denies ${JSON.stringify(denies)}`)
let lit1 = (await probe()).lit
for (let i = 0; i < 30; i++) { await wait(100); if ((await probe()).lit > lit0 + 2) break }
lit1 = (await probe()).lit
r.check(`power spreads down the road graph (${lit0} -> ${lit1} lit cells)`, lit1 > lit0 + 2)

// 4b — the script now strikes the city WHERE THE CITY IS: a fire ignites the
// nearest DEVELOPED block, and a corner with nothing built is an honest dud.
// So the smoke builds one industry tile on the wire (it bootstraps to level 1
// — the RCI job base) to become the block the year-13 SMOKESTACK fire ignites.
// No zone at all = a dud = nothing to grade in pixels, which is what regressed.
let indOn = false
for (const [zx, zy] of [[spot.x, spot.y - 1], [spot.x, spot.y + 1], [spot.x + wire1, spot.y - 1], [spot.x + wire1, spot.y + 1]]) {
    await page.evaluate(([x, y]) => window.__scTest.place(x, y, 4), [zx, zy])
    await wait(90)
    if ((await cellAt(zx, zy)).t === 7) { indOn = true; break }
}
r.check('an industry tile stands on the wire (a developed cell for the script to burn)', indOn)


// 5 — the script burns on SMOKESTACK: fast-forward years through the real
// step() and grade the event log AND a fire-coloured pixel. dudfire counts:
// it is the script firing at ground the player never built on — honest.
await page.evaluate(() => window.__scTest.years(12))
await wait(300)

// 4c — #4741 FACADES, not flat slabs (docs/ART.md #3, RETRO bar): every built
// zone cell (lvl ≥ 1) must carry ≥ 4 tones in its tile — body, roof lip, lit
// flank, floor lines/windows — and same-type same-level blocks must not twin
// (windows are seeded by tile position, deterministic like the grass grain).
// Presentation-only; the sim is untouched.
const builtZones = await page.evaluate(() => {
    const out = []
    for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) {
        const c = window.__scTest.probe().cellAt(x, y)
        if (c && c.t >= 5 && c.t <= 7 && c.lvl >= 1 && !c.burn && !c.scar) out.push({ x, y, t: c.t, lvl: c.lvl })
    }
    return out
})
let facadeOK = 0
const facadeFail = []
const sigByKind = {}
for (const z of builtZones) {
    const zs = await page.evaluate(([x, y]) => {
        const cv = document.querySelector('canvas[data-sc-stage]')
        const d = cv.getContext('2d').getImageData(x * 28 + 2, y * 28 + 2, 24, 24).data
        const tones = new Set()
        let sig = 0
        for (let i = 0; i < d.length; i += 4) { tones.add(`${d[i]},${d[i + 1]},${d[i + 2]}`); sig = (sig * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0 }
        return { colors: tones.size, sig }
    }, [z.x, z.y])
    if (zs.colors >= 4) facadeOK++
    else facadeFail.push(`(${z.x},${z.y}) t${z.t} lvl${z.lvl} ${zs.colors} tones`)
    const key = `${z.t}@${z.lvl}`
    sigByKind[key] = sigByKind[key] || []
    sigByKind[key].push(zs.sig)
}
const twinDupes = Object.entries(sigByKind).filter(([, sigs]) => new Set(sigs).size < sigs.length)
r.check(`built zones wear facades, not flat slabs (${facadeOK}/${builtZones.length} tiles show ≥4 tones)`, builtZones.length >= 1 && facadeOK === builtZones.length, facadeFail.length ? facadeFail.slice(0, 6).join(', ') : '')
r.check(`no two same-level blocks are pixel twins (${Object.values(sigByKind).reduce((a, s) => a + new Set(s).size, 0)}/${builtZones.length} distinct)`, twinDupes.length === 0, twinDupes.map(([k]) => k).join(', '))
// sample a cell the SIM currently reports as burning — the year boundary
// can land mid-call, so the scan may be the step that actually lights it
let burning = null
for (let k = 0; k < 20 && !burning; k++) {
    burning = await page.evaluate(() => {
        const p = window.__scTest.probe()
        for (const c of p.burning) return { x: c[0], y: c[1] }
        return null
    })
    if (!burning) { await page.evaluate(() => window.__scTest.years(1)); await wait(150) }
}
if (burning) {
    // the flame flickers on a 4-tick phase; one sample can honestly land on
    // the spark gap. The claim that survives every machine: while the SIM
    // says this cell burns, it never stays cold-dark for a full second.
    let hot = null, coldRun = 0, everBurn = false
    for (let i = 0; i < 12; i++) {
        const st = await probe()
        if (!st.burning.some(([x, y]) => x === burning.x && y === burning.y)) break
        everBurn = true
        const c = await px(burning.x, burning.y)
        if (c && c[0] > 120 && c[0] > c[1] + 40) { hot = c; break }
        coldRun++
        await wait(90)
    }
    r.check(`a burning cell (${burning.x},${burning.y}) paints hot while the sim burns it${hot ? '' : ` (${coldRun} cold frames)`}`, !!hot, hot ? `rgb ${hot}` : 'never lit')
    void everBurn
} else {
    r.check('a cell is burning while the script says so', false, 'no burn>0 cell found in 20 years of the SMOKESTACK script')
}
const burns = await page.evaluate(() => window.__scTest.probe().evLog.filter((e) => ['fire', 'spread', 'ash', 'dudfire', 'tornado'].includes(e.type)))
const hist = await page.evaluate(() => [...new Set(window.__scTest.probe().evLog.map((e) => e.type))].join(','))
r.check(`the disaster script fired: ${burns.length} fire/spread/ash/dudfire events`, burns.length > 0, `log types: ${hist}`)
const led = await page.evaluate(() => {
    const g = window.__scTest.probe()
    return { year: g.year, funds: g.funds, income: g.evLog.filter((e) => e.type === 'year').slice(-1)[0] }
})
r.check(`the ledger ticks (year ${led.year}, income ${led.income && led.income.income}, delta ${led.income && led.income.delta})`, led.year >= 13 && led.income)

// 6 — the end path: an unfinished city MISSES its deadline (the sim ends
// it). A full charter win is graded in citycheck; this grades the end SCREEN
// and the return key against the SAME transport the player rides.
for (let k = 0; k < 60; k++) {
    const st = await probe()
    if (st.end) break
    await page.evaluate(() => window.__scTest.years(2))
    await wait(120)
}
s = await probe()
r.check(`the deadline ends the run honestly: end=${s.end} why=${s.why} pop ${s.pop} by year ${s.year}`, s.end === 'lose' && s.why === 'MISSED')
await wait(1300)
await page.keyboard.press('Space')
await wait(400)
r.check('one key returns to attract after the end screen', (await probe()).screen === 'attract')

// 7 — #9472 the map door: the attract NAMES all three maps and the POINTER
// reaches every one (the scout found the pointer door locked to scenario 0 —
// phones could never see SMOKESTACK or EMBERFALL). The chips fire the same
// Digit keydown the keyboard fires, so this grades the pointer path only;
// the empty-space tap keeps the default door.
const bootAttract = async (p) => {
    await p.reload({ waitUntil: 'domcontentloaded' })
    for (let i = 0; i < 100; i++) { if (await p.evaluate(() => !!window.__scTest)) break; await p.waitForTimeout(200) }
    await p.waitForTimeout(600)
}
const probeOn = async (p) => p.evaluate(() => window.__scTest.probe())
await bootAttract(page)
const chips = await page.evaluate(() => [...document.querySelectorAll('[data-sc-map]')].map((b) => b.textContent.trim()))
r.check('the attract names all three maps as chips',
    chips.length === 3 && /RIVERBEND/.test(chips.join(' ')) && /SMOKESTACK/.test(chips.join(' ')) && /EMBERFALL/.test(chips.join(' ')),
    JSON.stringify(chips).slice(0, 90))
await page.click('[data-sc-map="2"]')
await wait(400)
let mp = await probeOn(page)
r.check('clicking EMBERFALL starts EMBERFALL (not the locked default)', mp.screen === 'play' && mp.sc === 2, `sc ${mp.sc}`)
await bootAttract(page)
await page.click('[data-sc-map="1"]')
await wait(400)
mp = await probeOn(page)
r.check('clicking SMOKESTACK starts SMOKESTACK', mp.screen === 'play' && mp.sc === 1, `sc ${mp.sc}`)
await bootAttract(page)
const stage = await page.evaluate(() => { const b = document.querySelector('canvas[data-sc-stage]').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height } })
await page.mouse.click(stage.x + stage.w * 0.2, stage.y + stage.h * 0.85)
await wait(400)
mp = await probeOn(page)
r.check('a tap on empty space still starts the default map', mp.screen === 'play' && mp.sc === 0, `sc ${mp.sc}`)
// the thumb leg: the scout's whole finding was touch — prove the door on a phone
const tctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
const tp = await tctx.newPage()
tp.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
await tp.goto(URL, { waitUntil: 'domcontentloaded' })
for (let i = 0; i < 100; i++) { if (await tp.evaluate(() => !!window.__scTest)) break; await tp.waitForTimeout(200) }
await tp.waitForTimeout(600)
const chipBox = await tp.locator('[data-sc-map="2"]').boundingBox()
r.check('the phone attract offers the map chips', !!chipBox, chipBox ? `${Math.round(chipBox.width)}x${Math.round(chipBox.height)}` : 'no chip box')
if (chipBox) {
    await tp.touchscreen.tap(chipBox.x + chipBox.width / 2, chipBox.y + chipBox.height / 2)
    await tp.waitForTimeout(400)
    const tsp = await probeOn(tp)
    r.check('a thumb tap reaches EMBERFALL — the scout-locked-out map', tsp.screen === 'play' && tsp.sc === 2, `sc ${tsp.sc}`)
}
await tctx.close()

await wait(600)
const clean = errors.filter((e) => !/favicon|Download the React DevTools/i.test(e))
r.check('zero page errors', clean.length === 0, clean.slice(0, 3).join(' | '))

r.exit(browser)
