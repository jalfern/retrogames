// OUTPOST — Chrome plays the depths with NOTHING but real key/pointer
// events for the input path, and the claims the Node harness cannot see
// are graded in PIXELS:
//
//   npm run outpostplay     (needs `npm run dev`)
//
//   1. THE ATTRACT DEMO MOVES — dwarves walk on their own and the canvas
//      is demonstrably not black.
//   2. THE INPUT PATH — arrows walk the cursor, Space posts a DIG on a
//      rock, and the rock CELL'S PIXEL becomes the floor the sim says.
//   3. A REAL DWARVE Digs it — the pick arrives, the cell changes state,
//      the pixel follows, and the queue drains.
//   4. THE SIM SAYS NO — rally on bare floor is refused by the engine.
//   5. THE LEDGER TELLS THE TRUTH IN THE PAGE — eaten/harvested/food
//      balance while a driven colony works; a carrying dwarf paints gold.
//   6. ONE KEY LEAVES AND ONE KEY RETURNS — win screen, key, attract.
//   7. THE PHONE PAD — the A face POSTs a job (nothing fires), and in
//      landscape the legend column clears the pad clusters (#12766).
import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'

const URL = process.env.OP_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/outpost`
await requireDevServer(URL)

const r = new Report('outpostplay')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 720, height: 700 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(180000)
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

await page.goto(URL, { waitUntil: 'domcontentloaded' })
for (let i = 0; i < 100; i++) {
    if (await page.evaluate(() => !!window.__opTest)) break
    await page.waitForTimeout(200)
}
r.check('the __opTest hook is live', await page.evaluate(() => !!window.__opTest))

const probe = async () => {
    for (let i = 0; i < 30; i++) {
        const p = await page.evaluate(() => window.__opTest ? window.__opTest.probe() : null)
        if (p && p.dwarves) return p
        await wait(60)
    }
    throw new Error('__opTest vanished (remount storm)')
}
const wait = (ms) => page.waitForTimeout(ms)
const holdKey = async (key, ms = 120) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key) }
// classify the INNER window of a cell (inside the cursor stroke and tool
// label): '#' rock pixels are cool-grey, '.' floor is a single warm dot on
// black, dig markers and carrying dwarves are warm/gold. Single-pixel
// sampling hit glyph baselines and the cursor stroke — a window does not.
const cellPix = (gx, gy) => page.evaluate(([x, y]) => {
    const c = document.querySelector('canvas[data-op-stage]')
    if (!c) return null
    const d = c.getContext('2d').getImageData(x * 15 + 3, y * 22 + 3, 9, 16).data
    let cool = 0, warm = 0, gold = 0
    for (let i = 0; i < d.length; i += 4) {
        const [r, g, b] = [d[i], d[i + 1], d[i + 2]]
        if (b > r + 8) cool++
        else if (r >= g + 6 && r > b + 10) warm++
        if (r > 190 && g > 140 && b < 130) gold++
    }
    return { cool, warm, gold }
}, [gx, gy])
// #4396 depth law helper: brightest cool ('#') ink pixel in a cell's inner
// window — the dig face must paint brighter than deep field. Mean would wash
// the bands into near-equal means via AA edges; the bands are disjoint by
// construction (face ≥ #354061, deep ≤ #283049), so PEAK ink separates with a
// guaranteed ≥ 49 gap.
const cellLum = (gx, gy) => page.evaluate(([x, y]) => {
    const c = document.querySelector('canvas[data-op-stage]')
    if (!c) return null
    const d = c.getContext('2d').getImageData(x * 15 + 3, y * 22 + 3, 9, 16).data
    let n = 0, peak = 0
    for (let i = 0; i < d.length; i += 4) {
        const [r, g, b] = [d[i], d[i + 1], d[i + 2]]
        if (b > r + 8) { n++; if (r + g + b > peak) peak = r + g + b }
    }
    return n >= 4 ? peak : null
}, [gx, gy])

// 1 — attract: the demo colony walks without a single key
await wait(3500)
let s = await probe()
r.check('attract mode is showing', s && s.screen === 'attract')
const demo = await page.evaluate(() => {
    const c = document.querySelector('canvas[data-op-stage]')
    if (!c) return 0
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    let lit = 0
    for (let i = 0; i < d.length; i += 16) if (d[i] + d[i + 1] + d[i + 2] > 40) lit++
    return lit
})
r.check(`attract canvas is not black (${demo} lit samples of the ASCII field)`, demo > 200)
const pos0 = (await probe()).dwarves.map((d) => `${d.x},${d.y}`).join(';')
await wait(2500)
const pos1 = (await probe()).dwarves.map((d) => `${d.x},${d.y}`).join(';')
r.check('attract dwarves WALK (the proven run, not a still frame)', pos0 !== pos1, `${pos0} -> ${pos1}`)

// 2 — one key into play; arrows walk the cursor
await page.keyboard.press('Digit2')
let settled = null
for (let i = 0; i < 30; i++) {
    const a = await probe()
    await wait(120)
    const b = await probe()
    if (a.screen === 'play' && b.screen === 'play') { settled = b; break }
}
r.check('pressing 2 starts the outpost (seed 1)', settled && settled.screen === 'play' && settled.seed === 1)
const c0 = (settled || (await probe())).cursor
await holdKey('ArrowRight', 200)
let c1 = (await probe()).cursor
for (let i = 0; i < 12 && c1.x === c0.x; i++) { await holdKey('ArrowRight', 140); c1 = (await probe()).cursor }
r.check(`arrows walk the cursor east (${c0.x},${c0.y} -> ${c1.x},${c1.y})`, c1.x > c0.x)

// 2b — EVERY dwarf is explainable: restart frozen (start + pause in one JS
// turn, before sim ticks), all dwarves are still stacked on the spawn tile,
// so the canvas must carry a cyan count-digit for the pile, and the legend
// that names the glyphs must be present in play.
await page.evaluate(() => {
    window.__opTest.start(1)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Slash', shiftKey: true }))
})
await wait(250)
const stacked = await probe()
const onTile = {}
for (const d of stacked.dwarves) if (d.alive) { const k = `${d.x},${d.y}`; onTile[k] = (onTile[k] || 0) + 1 }
const pile = Object.entries(onTile).sort((a, b) => b[1] - a[1])[0]
r.check(`the @${stacked.dwarves.filter((d) => d.alive).length}/${stacked.dwarves.length} roster is explainable: ${pile ? `${pile[1]} dwarves share tile ${pile[0]}` : 'nobody alive'}`, !!pile && pile[1] >= 2, JSON.stringify(onTile))
const pilePix = pile && await page.evaluate(([x, y]) => {
    const c = document.querySelector('canvas[data-op-stage]')
    if (!c) return null
    const d = c.getContext('2d').getImageData(x * 15 + 7, y * 22, 8, 11).data
    let cyan = 0
    for (let i = 0; i < d.length; i += 4) if (d[i] < 140 && d[i + 1] > 150 && d[i + 2] > 200) cyan++
    return cyan
}, pile[0].split(',').map(Number))
r.check(`the stacked pile paints a cyan count-digit on the tile (${pilePix} cyan pixels)`, pilePix >= 3)
r.check('a one-line glyph legend is shown in play', await page.evaluate(() => {
    const el = document.querySelector('[data-op-legend]')
    if (!el) return false
    const t = el.textContent
    return ['@', '>', '*', '%', '&', 'x'].every((g) => t.includes(g))
}))
await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Slash', shiftKey: true })))
await wait(120)

// 3 — Space on a REAL rock posts a dig job, and that rock must be adjacent
// to open floor (the sim rejects sealed rock — ask it where it can dig),
// and close to spawn (the dwarf must reach it before the harness times out)
const spot = await page.evaluate(() => {
    const p = window.__opTest.probe()
    const occ = new Set(p.dwarves.filter((d) => d.alive).map((d) => `${d.x},${d.y}`))
    let best = null, bestD = 99
    for (let y = 1; y < 19; y++) for (let x = 1; x < 35; x++) {
        if (occ.has(`${x},${y}`)) continue
        const c = p.cellAt(x, y)
        if (c.t !== 0) continue
        const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const n = p.cellAt(x + dx, y + dy); return n && n.t !== 0 })
        if (!open) continue
        const d = Math.abs(x - p.spawn[0]) + Math.abs(y - p.spawn[1])
        if (d < bestD) { bestD = d; best = { x, y } }
    }
    return best && bestD <= 10 ? best : null
})
r.check('the map offers a diggable rock within 10 steps of spawn', !!spot)
let c = (await probe()).cursor
let guard = 0
while (spot && (c.x !== spot.x || c.y !== spot.y) && guard++ < 80) {
    if (c.x < spot.x) await holdKey('ArrowRight', 60)
    else if (c.x > spot.x) await holdKey('ArrowLeft', 60)
    else if (c.y < spot.y) await holdKey('ArrowDown', 60)
    else await holdKey('ArrowUp', 60)
    c = (await probe()).cursor
}
r.check(`cursor walked to the rock ${JSON.stringify(spot)}`, c.x === spot.x && c.y === spot.y)
const pxRock = await cellPix(spot.x, spot.y)
r.check(`the rock cell paints cool rock pixels ${JSON.stringify(pxRock)}`, pxRock && pxRock.cool >= 6 && pxRock.warm === 0)

// #4396 depth law — the rock field is NOT one flat tone: rock touching open
// ground (the dig face) paints strictly brighter than untouched deep field.
// Bands are disjoint by construction (face ≥ 7, deep ≤ 5 on the shade ramp),
// so any face/deep pair separates; the pair is chosen from live state.
const depthPair = await page.evaluate(() => {
    const p = window.__opTest.probe()
    const t = []
    for (let y = 0; y < 20; y++) for (let x = 0; x < 36; x++) { const q = p.cellAt(x, y); t.push(q ? q.t : 0) }
    const d = new Array(720).fill(3)
    let front = []
    for (let i = 0; i < 720; i++) if (t[i] !== 0) front.push(i)
    for (let ring = 1; ring <= 2; ring++) {
        const next = []
        for (const i of front) {
            const x = i % 36, y = (i / 36) | 0
            for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
                const nx = x + ox, ny = y + oy
                if (nx < 0 || ny < 0 || nx >= 36 || ny >= 20) continue
                const j = ny * 36 + nx
                if (t[j] === 0 && d[j] > ring) { d[j] = ring; next.push(j) }
            }
        }
        front = next
    }
    const clean = (x, y) => { const q = p.cellAt(x, y); return q && q.t === 0 && !q.bush && !q.ore }
    const farFromCursor = (x, y) => Math.abs(x - p.cursor.x) + Math.abs(y - p.cursor.y) >= 3
    // '@' is near-white and the cyan pile-digits are bright — both pass the
    // cool filter and would fake a bright deep peak. Keep clear of dwarves.
    const live = p.dwarves.filter((d) => d.alive)
    const farFromDwarves = (x, y) => live.every((d) => Math.abs(x - d.x) + Math.abs(y - d.y) >= 2)
    let face = null, deep = null
    for (let y = 1; y < 19 && (!face || !deep); y++) for (let x = 1; x < 35 && (!face || !deep); x++) {
        if (!clean(x, y) || !farFromCursor(x, y) || !farFromDwarves(x, y)) continue
        if (!face && d[y * 36 + x] === 1) face = { x, y }
        if (!deep && d[y * 36 + x] === 3) deep = { x, y }
    }
    return { face, deep }
})
const peakFace = depthPair.face && await cellLum(depthPair.face.x, depthPair.face.y)
const peakDeep = depthPair.deep && await cellLum(depthPair.deep.x, depthPair.deep.y)
r.check(`dig-face rock paints brighter than deep field (${JSON.stringify(depthPair)}: face peak ${peakFace} > deep peak ${peakDeep})`,
    peakFace != null && peakDeep != null && peakFace - peakDeep >= 20)
await page.keyboard.press('Space')
await wait(150)
const afterTap = await probe()
r.check('SPACE posted a DIG job on the cursor', afterTap.jobs.some((j) => j.kind === 'dig' && j.x === spot.x && j.y === spot.y))
const pxMark = await cellPix(spot.x, spot.y)
r.check(`the DIG marker paints warm on the rock ${JSON.stringify(pxMark)}`, pxMark.warm >= 3)
r.check('the rock is STILL rock on designation (the dwarf must walk there first)',
    await page.evaluate(([x, y]) => window.__opTest.probe().cellAt(x, y).t === 0, [spot.x, spot.y]))

// a DWARVE digs it for real: state then pixel (cursor steps away so its
// own label/stroke never sits on the sampled cell)
await holdKey('ArrowUp', 120)
await holdKey('ArrowUp', 120)
let dug = false
for (let i = 0; i < 150 && !dug; i++) {
    await wait(400)
    dug = await page.evaluate(([x, y]) => {
        const p = window.__opTest.probe()
        return p.cellAt(x, y).t !== 0 && p.evLog.some((e) => e.type === 'dig' && e.x === x && e.y === y)
    }, [spot.x, spot.y])
}
r.check('a dwarf walked there and DUG the rock (state)', dug)
const pxFloor = await cellPix(spot.x, spot.y)
r.check(`the dug cell paints FLOOR (a warm dot, no cool rock) ${JSON.stringify(pxFloor)}`, pxFloor.cool <= 1 && pxFloor.warm >= 1, `rock was ${JSON.stringify(pxRock)}`)

// 4 — the SIM says no: rally on bare floor is a refusal, not a silent tap
await page.keyboard.press('KeyT')
await page.keyboard.press('KeyT')
const tProbe = await probe()
r.check('T cycles the tool to RALLY', tProbe.tool === 'rally', tProbe.tool)
await holdKey('ArrowLeft', 60)
await page.keyboard.press('Space')
await wait(150)
const denied = await probe()
r.check('RALLY on bare floor answered NOTSTAIRS (the engine refused)',
    denied.evLog.slice(-4).some((e) => e.type === 'deny' && e.why === 'NOTSTAIRS'))
const fl = denied.flash
r.check(`the refusal flashes on the refused tile (${fl ? `${fl.why} at ${fl.x},${fl.y}` : 'nothing'})`,
    !!fl && fl.why === 'NOTSTAIRS' && fl.x === denied.cursor.x && fl.y === denied.cursor.y, JSON.stringify(fl))
const pxRed = await page.evaluate(([x, y]) => {
    const c = document.querySelector('canvas[data-op-stage]')
    if (!c) return null
    const d = c.getContext('2d').getImageData(x * 15 + 3, y * 22 + 3, 9, 16).data
    let red = 0
    for (let i = 0; i < d.length; i += 4) if (d[i] > 120 && d[i + 1] < 90 && d[i + 2] < 90) red++
    return red
}, [denied.cursor.x, denied.cursor.y])
r.check(`the refused tile paints RED while the flash lives (${pxRed} red pixels in the cell)`, pxRed >= 30)

// 5 — drive the colony in CHUNKS (so the canvas catches a dwarf mid-haul):
// eaten/harvested grow, ledger balances IN THE PAGE, and a carrying dwarf
// paints GOLD on the canvas.
let gold = null
let driven = null
for (let i = 0; i < 260; i++) {
    await page.evaluate(() => { if (!window.__opTest.probe().end) window.__opTest.drive(600) })
    await wait(150)
    if (!gold) {
        gold = await page.evaluate(() => {
            const p = window.__opTest.probe()
            const d = p.dwarves.find((dd) => dd.alive && dd.carryFood > 0)
            if (!d) return null
            const c = document.querySelector('canvas[data-op-stage]')
            if (!c) return null
            const x0 = Math.max(0, d.x * 15 - 15), y0 = Math.max(0, d.y * 22 - 22)
            const im = c.getContext('2d').getImageData(x0, y0, 45, 66).data
            let g = 0
            for (let k = 0; k < im.length; k += 4) {
                if (im[k] > 190 && im[k + 1] > 140 && im[k + 1] < 235 && im[k + 2] < 130) g++
            }
            return g > 4 ? { x: d.x, y: d.y, gold: g } : null
        })
    }
    driven = await probe()
    if (driven.end && gold) break
}
r.check(`the driven colony ate and harvested (eaten ${driven.eaten}, harvested ${driven.harvested})`, driven.eaten > 0 && driven.harvested > driven.eaten)
const bal = driven.food + driven.dwarves.reduce((n, d) => n + (d.alive ? d.carryFood : 0), 0) + driven.eaten + driven.rotten
r.check(`the page ledger balances (depot+carry+eaten+rotten == ${6 + driven.harvested})`,
    Math.abs(bal - (6 + driven.harvested)) < 20, `food ${driven.food} eaten ${driven.eaten} rotten ${driven.rotten} harvest ${driven.harvested}`)
if (gold) {
    r.check(`a carrying dwarf paints gold at ${gold.x},${gold.y} (${gold.gold} gold pixels in his 3x3)`, gold.gold > 4)
} else {
    r.check('a dwarf carries food (gold)', false, 'no carryFood dwarf seen while driven')
}

// 6 — win and return: keep driving until the beacon, one key leaves
let win = driven
for (let i = 0; i < 240 && !(win && win.end); i++) {
    await page.evaluate(() => { if (!window.__opTest.probe().end) window.__opTest.drive(600) })
    await wait(200)
    win = await probe()
}
r.check(`the driven depths end in victory (why: ${win && win.why})`, win && win.end === 'win' && win.depth === 3)
await wait(1300)
await page.keyboard.press('Space')
await wait(400)
r.check('one key returns to attract after the end screen', (await probe()).screen === 'attract')

// 7 — the phone pad's two faces (#12766 scout round 2): the A button posts
// the selected job and nothing ever fires, so its face must read POST, not
// faceLayout's FIRE default; and in landscape the legend column must stay
// clear of the pad clusters or the glyph map hides behind the buttons.
console.log('\nTHE PHONE PAD — the A face POSTs, and the landscape legend clears the pad')
const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
phone.setDefaultTimeout(60000)
phone.on('pageerror', (e) => errors.push(`[phone pageerror] ${e.message}`))
await phone.goto(URL, { waitUntil: 'domcontentloaded' })
await phone.waitForFunction(() => !!window.__opTest, null, { timeout: 15000 })
await phone.touchscreen.tap(195, 300)
await phone.waitForFunction(() => window.__opTest.probe().screen === 'play', null, { timeout: 10000 })
const face = await phone.evaluate(() => {
    const a = document.querySelector('[data-vc="a"]')
    return a ? a.textContent.trim() : null
})
r.check(`the A face reads the posting verb, not FIRE (got "${face}")`, face === 'POST')
await phone.setViewportSize({ width: 844, height: 390 })
await wait(600)
const geo = await phone.evaluate(() => {
    const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom) } }
    return { legend: rect('[data-op-legend]'), dpad: rect('[data-vc="dpad"]'), t: rect('[data-key="KeyT"]'), a: rect('[data-vc="a"]') }
})
const overlaps = (x, y) => !!x && !!y && x.l < y.r && y.l < x.r && x.t < y.b && y.t < x.b
r.check(`landscape: the legend column clears the d-pad (legend ${JSON.stringify(geo.legend)} vs dpad ${JSON.stringify(geo.dpad)})`, !overlaps(geo.legend, geo.dpad))
r.check('landscape: the legend column clears the T face', !overlaps(geo.legend, geo.t))
r.check('landscape: the legend column clears the A face', !overlaps(geo.legend, geo.a))
await phone.close()

await wait(600)
const clean = errors.filter((e) => !/favicon|Download the React DevTools/i.test(e))
r.check('zero page errors', clean.length === 0, clean.slice(0, 3).join(' | '))

r.exit(browser)
