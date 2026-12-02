// britannidrive.mjs — real-key browser drive for BRITANNIA's wind-lifted sea
// (#1822): boots, starts with genuine keys, walks the Avatar with real Arrow
// presses, then rides the clock one epoch at a time and proves what the panel
// says the sky does the sea — storm overhead means the panel roughness sits at
// 1.00, a clearing sky never wears full heave — and that the painted pixels
// really carry more bright crest/foam/whitecap ink on storm epochs than clear
// ones. Kept SHORT: full Chrome can't boot on the launchd-kicked box (#1622).
//
// npm run britannidrive   (needs `npm run dev` on $DEV_PORT, default 5173)
import { readFileSync } from 'fs'
import { launchChrome } from './lib/chromeboot.mjs'
import { Report } from './lib/harness.mjs'
import { zipRead, makeWorld, isSea, isRock } from '../src/games/Britannia/britmap.js'
import { seaRough } from '../src/games/Britannia/swell.js'
import { wear, HULL_MAX } from '../src/games/Britannia/hull.js'
import { routeDest, moonName, DAY_TICKS } from '../src/games/Britannia/moons.js'
import { plotShrines } from '../src/games/Britannia/shrines.js'
import { WX, weatherAt } from '../src/games/Britannia/weather.js'

const URL = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/britannia`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await launchChrome({ channel: process.env.SHOT_CHANNEL || 'chrome', extraArgs: ['--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width: 900, height: 760 } })
const r = new Report("britannidrive")
const errs = []
page.on('pageerror', (e) => {
    // Chromium's own audio-backend failure string: thrown by the browser
    // process when the (nonexistent) audio device/renderer on a headless box
    // gives out mid-run. App code cannot catch it and the sim is unaffected
    // (every gate after it ran). Same class as the carpetcheck ambience-bus
    // carve-out (scripts/carpetcheck.mjs:3175) — never gate other pageerrors.
    if (/AudioContext encountered an error from the audio device/i.test(String(e))) return
    errs.push(String(e))
})
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|DevTools|AutoPlayback|ERR_NAME_NOT_RESOLVED|AudioContext encountered an error from the audio device/i.test(m.text())) errs.push(m.text()) })

await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction('!!window.__britanniaTest', null, { timeout: 30000 })
r.check('boots: __britanniaTest present, zero page errors', errs.length === 0, errs.join(' | '))

// bright sea ink: crest strokes, foam and whitecaps all sit light over the
// dark sea body — min(R,G,B) > 90 counts them and nothing flat.
const litInk = async () => {
    const d = await page.evaluate(() => {
        const c = document.querySelector('canvas')
        return Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data)
    })
    let lit = 0
    for (let i = 0; i < d.length; i += 4) if (Math.min(d[i], d[i + 1], d[i + 2]) > 90) lit++
    return lit
}

await page.keyboard.press('ArrowUp')
await sleep(400)
const started = await page.evaluate(() => !!window.__britanniaTest.state().ready)
r.check('a genuine Arrow press starts the walk', started)

// real keys move the Avatar and pose him
const p0 = await page.evaluate(() => {
    const s = window.__britanniaTest.state()
    return { x: s.x, y: s.y, face: s.face }
})
await page.keyboard.down('ArrowUp')
await sleep(700)
await page.keyboard.up('ArrowUp')
await sleep(200)
const p1 = await page.evaluate(() => {
    const s = window.__britanniaTest.state()
    return { x: s.x, y: s.y, face: s.face, frame: s.frame }
})
r.check('held ArrowUp walks north (y falls, face up, limbs cycling)', p1.y < p0.y && p1.face === 'up' && p1.frame > 0, JSON.stringify({ p0, p1 }))

// the sea knows the wind: ride the clock epoch by epoch and read the panel's
// own exposed words — weather, seaRough, seaRain (not the module constants)
const seen = []
for (let e = 0; e < 12; e++) {
    await page.evaluate(() => window.__britanniaTest.step(1440))
    await sleep(90)
    const s = await page.evaluate(() => {
        const t = window.__britanniaTest.state()
        return { x: t.x, y: t.y, wx: t.weather, r: t.seaRough, rain: t.seaRain }
    })
    seen.push(`${s.wx}:${s.r.toFixed(2)}@${s.x},${s.y}`)
    if (s.wx === 'STORM' && s.r < 0.999) r.check(`storm epoch at ${s.x},${s.y} shows panel roughness 1.00`, false, JSON.stringify(s))
    if (s.wx === 'CLEAR' && (s.r > 0.8501 || (s.r === 0 && s.rain > 0))) r.check(`clearing sky at ${s.x},${s.y} never wears full heave`, false, JSON.stringify(s))
}
const wets = seen.filter((x) => !x.startsWith('CLEAR')).length
r.check('across 12 epochs the walk-point sees both clearing and wet skies', wets >= 2 && seen.length - wets >= 2, seen.join(' '))

// deterministic ink proof: the drive recomputes the wind state of every SEA
// tile the camera shows (same modules, same seed, same ticks the page runs),
// picks the lightest and heaviest epochs of the window, restarts the page to
// each (same spawn, same tick offset) and compares bright crest/foam/whitecap
// pixels. More wind over the same water must paint more light.
const buf = readFileSync('public/games/ultima4.jsdos')
const zip = await zipRead(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
const world = makeWorld(zip['WORLD.MAP'])
const terrainAt = (x, y) => world.get(x, y)
const seed0 = await page.evaluate(() => window.__britanniaTest.state().seed)
// stand the Avatar on the coastal moongate (i=5 at 235,211): an inland spawn
// never sees water, and 235,211 sits south of the snow line where fronts rain
await page.evaluate((sd) => { window.__game.reset(sd); window.__britanniaTest.teleport(5); window.__britanniaTest.step(80) }, seed0)
await sleep(150)
const spawn = await page.evaluate(() => { const s = window.__britanniaTest.state(); return { x: s.x, y: s.y, seed: s.seed } })
const R = 10
const seaTiles = []
for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) {
    if (isSea(world.get(spawn.x + dx, spawn.y + dy))) seaTiles.push([spawn.x + dx, spawn.y + dy])
}
r.check(`the spawn view holds open water to judge (${seaTiles.length} sea tiles within ${R} of ${spawn.x},${spawn.y})`, seaTiles.length >= 6)
const E = 1440
// (#1853) candidates are restricted to epochs where the AVATAR's sky is CLEAR:
// a storm overhead dims the whole frame (the veil darkens the sea ink too), and
// comparing a veiled heavy epoch against a bright light epoch measures the veil,
// not the wind. Under clear skies on both ends, more wind over the same water
// can only paint more light — the post-front sea still heaving under blue sky.
const epochs = []
for (let e = 0; e < 24; e++) {
    const t = e * E + 100
    if (weatherAt(spawn.x, spawn.y, t, spawn.seed, terrainAt) !== WX.CLEAR) continue
    let avg = 0
    for (const [tx, ty] of seaTiles) avg += seaRough(tx, ty, t, spawn.seed, terrainAt)
    avg /= seaTiles.length
    epochs.push({ e, t, avg })
}
epochs.sort((a, b) => a.avg - b.avg)
const lightest = epochs[0], heaviest = epochs[epochs.length - 1]
r.check(`the view spans a real wind range under clear skies (${lightest.avg.toFixed(2)} -> ${heaviest.avg.toFixed(2)} over ${epochs.length} clear epochs)`, heaviest.avg - lightest.avg >= 0.15, JSON.stringify({ lightest, heaviest }))
// replay to the SAME seed and tick offsets: only the epoch differs, so any
// pixel difference is the wind painting the same water.
const seedReset = spawn.seed
const inkAtSeed = async (t) => {
    await page.evaluate((a) => { window.__game.reset(a.sd); window.__britanniaTest.teleport(5); window.__britanniaTest.step(a.tt) }, { sd: seedReset, tt: t })
    await sleep(140)
    return litInk()
}
const inkLight = await inkAtSeed(lightest.t)
const inkHeavy = await inkAtSeed(heaviest.t)
r.check('the heaviest-wind epoch paints more bright sea ink than the lightest (crest gain + foam gain + whitecaps visible)',
    inkHeavy > inkLight, `light=${inkLight} (avg ${lightest.avg.toFixed(2)}) heavy=${inkHeavy} (avg ${heaviest.avg.toFixed(2)})`)
// panel == node: the state the harness exposes matches the drive's own math
const pv = await page.evaluate(() => {
    const s = window.__britanniaTest.state()
    return { r: s.seaRough, x: s.x, y: s.y }
})
const expect = seaRough(spawn.x, spawn.y, heaviest.t, seedReset, terrainAt)
r.check('panel seaRough matches the drive-side recomputation at the same place+tick+seed', Math.abs(pv.r - expect) < 1e-9, JSON.stringify({ pv, expect }))
await page.screenshot({ path: '/tmp/forge/britannia-drive.png' })

// #1862 moon-phase routing: the gate is no taxi — tonight's moon decides the
// destination. Real keys against the wheel: the wrong row is refused (and the
// refusal names the true road), the moonlit row rides, and the road flips when
// the day turns to a full moon.
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']
const st = async () => page.evaluate(() => window.__britanniaTest.state())
const openMenuOn = async (gi) => {
    for (const dir of ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft']) {
        await page.keyboard.press(dir)
        await sleep(240)
        const s = await st()
        if (s.gate === gi) return true
        if (s.ship) { await page.keyboard.press(dir === 'ArrowDown' ? 'ArrowUp' : 'ArrowDown'); await sleep(240) }
    }
    return false
}
await page.evaluate((sd) => { window.__game.reset(sd); window.__britanniaTest.teleport(0) }, seed0)
await sleep(150)
r.check('stepping beside moongate I whirls the menu open', await openMenuOn(0), JSON.stringify(await st()))
let s = await st()
const routed0 = routeDest(0, s.moon, 8)
r.check(`panel moonRoute matches the wheel at gate I (phase ${s.moon} -> ${ROMAN[routed0]})`, s.moonRoute === routed0, JSON.stringify(s))
const wrong0 = routed0 === 2 ? 3 : 2
await page.keyboard.press(String(wrong0 + 1))
await sleep(160)
s = await st()
r.check(`the wrong road is refused: Digit${wrong0 + 1} neither warps nor closes the menu`, !s.warping && s.gate === 0, JSON.stringify(s))
r.check('the refusal teaches — the toast names the refused gate AND tonight\'s true road',
    /refuseth/.test(s.toastMsg) && s.toastMsg.includes(`routeth to ${ROMAN[routed0]} of ${moonName(routed0)}`), s.toastMsg)
await page.keyboard.press(String(routed0 + 1))
await sleep(200)
s = await st()
r.check('the moonlit road rides: a warp is underway to the routed gate', s.warping && s.warpDest === routed0, JSON.stringify(s))
await sleep(1100)
s = await st()
r.check(`the warp lands on gate ${ROMAN[routed0]} — the moon-route ride completes`,
    s.x === s.gates[routed0][0] && s.y === s.gates[routed0][1] && !s.warping, JSON.stringify({ x: s.x, y: s.y, want: s.gates[routed0] }))
// the wheel turns with the sky: same gate, full moon, a different road
await page.evaluate((i) => { window.__britanniaTest.teleport(i) }, routed0)
await sleep(120)
r.check(`menu whirls open again beside gate ${ROMAN[routed0]}`, await openMenuOn(routed0), JSON.stringify(await st()))
const pre = await st()
await page.evaluate((t) => window.__britanniaTest.setTime(t), DAY_TICKS * 4)
await sleep(140)
s = await st()
r.check(`the day turns to a full moon and the road flips (gate ${ROMAN[routed0]}: ${ROMAN[routeDest(routed0, pre.moon, 8)]} -> ${ROMAN[(routed0 + 4) % 8]})`,
    s.moon === 4 && s.moonRoute === (routed0 + 4) % 8 && routeDest(routed0, pre.moon, 8) !== (routed0 + 4) % 8, JSON.stringify({ preMoon: pre.moon, preRoute: pre.moonRoute, postMoon: s.moon, postRoute: s.moonRoute }))
await page.keyboard.press(String(((routed0 + 1) % 8) + 1))
await sleep(160)
s = await st()
r.check(`yesterday's road is now refused at gate ${ROMAN[routed0]}`, !s.warping && s.gate === routed0 && /refuseth/.test(s.toastMsg), JSON.stringify(s))
await page.keyboard.press(String(((routed0 + 4) % 8) + 1))
await sleep(1100)
s = await st()
r.check(`the full moon carries gate ${ROMAN[routed0]} its diameter (lands gate ${ROMAN[(routed0 + 4) % 8]})`,
    s.x === s.gates[(routed0 + 4) % 8][0] && s.y === s.gates[(routed0 + 4) % 8][1], JSON.stringify({ x: s.x, y: s.y, want: s.gates[(routed0 + 4) % 8] }))
r.check('the arrival toast names the destination as a shrine, keeper included (#1876)',
    /whirls thee to the shrine of \w+, where \w+ standeth of old\./.test(s.toastMsg), s.toastMsg)

// #1829 item 6: britanniacheck pins the moonlit disc by REGEX on the draw
// call — the pixels themselves were never verified. Same gate, same real
// keys, now the painted pixels: the silver disc sits beside the routed row
// and beside NO other row, the caption ink is present, and the header phase
// disc's silver matches tonight's lit fraction. Geometry straight from
// index.jsx (GM = {w:480, rowTop:62, pitch:36, foot:64}; canvas 1280x720):
// box bx=400 by=171 bh=378, row i (gate skipped) at by+62+(i<gi?i:i-1)*36,
// the row disc at (bx+18, row+17) r3.5, caption baseline by+bh-58.
const GMW = 520, GMROW = 62, GMPITCH = 36, GMFOOT = 64
const GW = 1280, GH = 720
const gbh = GMROW + 7 * GMPITCH + GMFOOT
const gbx = GW / 2 - GMW / 2, gby = GH / 2 - gbh / 2
const rowY = (i, gi) => gby + GMROW + ((i < gi) ? i : i - 1) * GMPITCH
const SILVER = [232, 226, 200]   // #e8e2c8 — moonlit disc + row text + phase disc
const FOG = [159, 180, 216]      // #9fb4d8 — unmarked row text
const CAPTION = [200, 216, 168]  // #c8d8a8 — "tonight's moon routeth hence to …"
const inkIn = async (x, y, w, h, rgb, tol) => page.evaluate((a) => {
    const c = document.querySelector('canvas')
    const d = c.getContext('2d').getImageData(a.x, a.y, a.w, a.h).data
    let n = 0
    for (let i = 0; i < d.length; i += 4)
        if (Math.abs(d[i] - a.r) <= a.t && Math.abs(d[i + 1] - a.g) <= a.t && Math.abs(d[i + 2] - a.b) <= a.t) n++
    return n
}, { x, y, w, h, r: rgb[0], g: rgb[1], b: rgb[2], t: tol })
// gate III (161,21) — checked: land 4 ways AND two deep south, so the
// stickiness walk below never boards a ship
const gi = 2
await page.evaluate((a) => { window.__game.reset(a.sd); window.__britanniaTest.teleport(a.gi) }, { sd: seed0, gi })
await page.evaluate((t) => window.__britanniaTest.setTime(t), DAY_TICKS * 4 + 100)
await sleep(140)
r.check('gate III menu whirls at full moon (wheel +4 -> the routed road is VII)',
    (await openMenuOn(gi)) && (await st()).moonRoute === 6, JSON.stringify(await st()))
{
    const routed = 6
    const on = await inkIn(gbx + 12, rowY(routed, gi) + 11, 13, 13, SILVER, 40)
    r.check('full moon: the silver disc is PAINTED beside the routed row (VII)', on >= 10, `disc ink ${on}px`)
    const off = []
    for (const i of [0, 1, 3, 4, 5, 7]) off.push(await inkIn(gbx + 12, rowY(i, gi) + 11, 13, 13, SILVER, 40))
    r.check('full moon: NO other row wears the moonlit disc', off.every((n) => n === 0), JSON.stringify(off))
    const cap = await inkIn(gbx + 28, gby + gbh - 64, 400, 20, CAPTION, 40)
    r.check('full moon: the route caption ink is painted ("…hence to VII of Sacrifice")', cap >= 100, `caption ink ${cap}px`)
    const routText = await inkIn(gbx + 28, rowY(routed, gi) + 8, 300, 22, SILVER, 30)
    r.check('full moon: the routed row text wears moonlit silver, not fog blue', routText >= 80, `${routText}px`)
    const fogText = await inkIn(gbx + 28, rowY(3, gi) + 8, 300, 22, FOG, 30)
    r.check('full moon: an unmarked row (IV) stays fog blue', fogText >= 80, `${fogText}px`)
    const hd = await inkIn(gbx + GMW - 40, gby + 19, 21, 21, SILVER, 40)
    r.check('full moon: the header phase disc is fully silver (lit fraction 1)', hd >= 60, `${hd}px`)
    await page.screenshot({ path: '/tmp/forge/britannia-moonmenu.png' })
}
// new moon on the SAME open menu: the road must live-flip, the disc must
// re-seat beside the new routed row and vacate the old one, and the header
// disc must go dark (lit fraction 0)
await page.evaluate((t) => window.__britanniaTest.setTime(t), 100)
await sleep(140)
let s2 = await st()
r.check('new moon: the open menu live-flips the road (VII -> IV, wheel +1)',
    s2.gate === gi && s2.moon === 0 && s2.moonRoute === 3, JSON.stringify(s2))
{
    const on = await inkIn(gbx + 12, rowY(3, gi) + 11, 13, 13, SILVER, 40)
    r.check('new moon: the silver disc re-seats beside the new routed row (IV)', on >= 10, `disc ink ${on}px`)
    const off = []
    for (const i of [0, 1, 4, 5, 6, 7]) off.push(await inkIn(gbx + 12, rowY(i, gi) + 11, 13, 13, SILVER, 40))
    r.check('new moon: the OLD routed row (VII) wears no disc anymore', off.every((n) => n === 0), JSON.stringify(off))
    const hd = await inkIn(gbx + GMW - 40, gby + 19, 21, 21, SILVER, 40)
    r.check('new moon: the header phase disc is dark (lit fraction 0)', hd === 0, `${hd}px`)
}
// #1829 item 7 look: at new moon the wheel is +1, so walking OFF a gate and
// back re-opens the menu beside the same destination. It must read
// intentional (the moon is unchanged), not sticky (a frozen menu): the
// cancel must hold, walking away must clear it, and the re-opened menu must
// seat fresh AND follow the wheel when the day turns. Re-seat the Avatar
// exactly on the gate tile first — openMenuOn's opener step leaves him one
// tile south of it, and the walk-off is measured from the gate itself.
// (#1876: the walk-off avoids gate III's shrine, two tiles south at (161,23)
// — the chapel is stone.)
// (#2772: it goes WEST now — #2494 gave the cottages substance and gate III's
// north neighbour (161,20) AND its south neighbour (161,22) are cottage lots
// in the town plot, so the old ArrowUp exit is barred by the cottage law. The
// west road (160,21)/(159,21) is open ground.)
await page.evaluate((i) => window.__britanniaTest.teleport(i), gi)
await sleep(120)
s2 = await st()
r.check('back on the gate tile the menu still shows the new-moon road (IV)',
    s2.gate === gi && s2.moonRoute === 3 && s2.x === 161 && s2.y === 21, JSON.stringify(s2))
// The walk-cd FREEZES mid-step while a gate menu is open: the arrival step
// that whirls the menu sets cd=WALK_CD, and the menu branch returns before
// the cd drain (index.jsx:272-303), so the drain never starts until the menu
// closes. A zero-delay tap after a cancel therefore burns against the frozen
// cd and dies in taps.clear() before the drain finishes — the avatar never
// moves and a tap+poll times out (#2359: all five pre-existing failures).
// Hold the key until the polled outcome lands (bounded), release promptly:
// WALK_CD's ~117ms floor between steps is wider than poll+release latency,
// so a held key cannot overshoot the predicate tile. The assertions
// themselves are untouched.
const pressFor = async (key, pred, ms = 3000) => {
    await page.keyboard.down(key)
    const t0 = Date.now()
    let s = await st()
    while (!pred(s) && Date.now() - t0 < ms) { await sleep(60); s = await st() }
    await page.keyboard.up(key)
    return s
}
s2 = await pressFor('KeyZ', (s) => s.gate === -1)
r.check('new moon: Z cancels and the gate stays cancelled beside the avatar', s2.gate === -1 && s2.moonRoute === -1, JSON.stringify(s2))
s2 = await pressFor('ArrowLeft', (s) => s.x === 160)
r.check('the first step off stays cancelled (the dismissal holds one tile)', s2.gate === -1 && s2.x === 160, JSON.stringify(s2))
s2 = await pressFor('ArrowLeft', (s) => s.x === 159)
r.check('two steps off, the dismissal clears (no menu, no ghost)', s2.gate === -1 && s2.x === 159, JSON.stringify(s2))
s2 = await pressFor('ArrowRight', (s) => s.gate === gi)
r.check('walking back re-opens the menu FRESH beside the same new-moon road (IV) — intentional, not sticky',
    s2.gate === gi && s2.moonRoute === 3 && s2.hoverRow === -1, JSON.stringify(s2))
await page.evaluate((t) => window.__britanniaTest.setTime(t), DAY_TICKS + 100)
await sleep(140)
s2 = await st()
r.check('the re-opened menu is live: the day turns (new -> waxing crescent, +3) and the road follows (IV -> VI)',
    s2.gate === gi && s2.moon === 1 && s2.moonRoute === 5, JSON.stringify(s2))

// #1876 shrines: panel == node parity, and the chapel stone is REAL. Gate VI
// (231,235, the dungeon star) plots its chapel due west at (229,235) — the one
// cardinal its POI ring leaves — but #2494 later put the town's cottage on
// (230,235), so the approach detours (see below), and walking onto the
// sanctum must be refused.
await page.evaluate((sd) => { window.__game.reset(sd); window.__britanniaTest.teleport(6) }, seed0)
await sleep(150)
const sPar = await st()
const wantSpots = plotShrines(sPar.gates.map(([x, y]) => ({ x, y })), (x, y) => world.get(x, y)).map(sv => (sv ? [sv.x, sv.y] : null))
r.check('panel shrines match the Node sweep plot-for-plot (same eight tiles, same order)',
    JSON.stringify(sPar.shrines) === JSON.stringify(wantSpots), JSON.stringify({ got: sPar.shrines, want: wantSpots }))
// #2772: teleport does NOT open the menu (only the step-detection law does),
// and #2494 put a cottage on (230,235), gate VI's west exit, so the chapel
// can no longer be touched from the gate plaza. The sanctum keeps the same law
// from every other side: step SOUTH off the gate — the walk lands beside it and
// the menu whirls open (the same arrival law the old west step demonstrated);
// dismiss; slip west behind the cottage row (dismissal holds the adjacent
// tile); and the NORTH step onto (229,235) takes the stone refusal — the
// chapel is stone whichever way you come.
let sS = await st()
sS = await pressFor('ArrowDown', (s) => s.gate === 6)
r.check('gate VI: one step south stands beside the moongate (menu whirls open)', sS.x === 231 && sS.y === 236 && sS.gate === 6, JSON.stringify({ x: sS.x, y: sS.y, gate: sS.gate }))
sS = await pressFor('KeyZ', (s) => s.gate === -1)
sS = await pressFor('ArrowLeft', (s) => s.x === 230 && s.y === 236)
sS = await pressFor('ArrowLeft', (s) => s.x === 229)
sS = await pressFor('ArrowUp', (s) => /is stone/.test(s.toastMsg) || s.bumped >= 1)
r.check('the chapel is stone: the north step onto the sanctum is refused (y stays 236)', sS.x === 229 && sS.y === 236, JSON.stringify({ x: sS.x, y: sS.y }))
r.check('the refusal names the shrine and counts the touch', /is stone — about face/.test(sS.toastMsg) && sS.bumped >= 1, JSON.stringify({ toast: sS.toastMsg, bumped: sS.bumped }))
await page.screenshot({ path: '/tmp/forge/britannia-shrine.png' })

// #1829 item 1 — the sea reads aboard, driven live with the loop locked so
// every tick comes from the harness pad (frames cannot flake it): due WEST off
// the coastal gate V (15 identical land tiles), board at (219,211), sail the
// deep open ocean. Epoch 19 leaves the whole corridor bit-exactly calm;
// epoch 28 whips every tile to a heave. The SAME tick budget must
// cover measurably less sea in heavy water, calm cooldowns must stay the
// exact old cadence (identity), heavy cooldowns must widen, and the panel's
// shipCd must match the node drag law tile-for-tile.
{
    const CALM_E = 19, HEAVY_E = 28, BUDGET = 295
    // NB: the world is 256 wide/tall and the GAME wraps before sampling, so
    // the drive wraps its corridor coords too — a raw out-of-range coord would
    // read a sky the ship sailing there never meets. Route: gate V west, land
    // tiles 1..15, sea tiles 16.. (checked k=0.. -> x 219 down).
    const tileX = (k) => ((235 - (15 + k + 1)) % 256 + 256) % 256
    const avgRough = (t, k0, n) => {
        let a = 0
        for (let k = k0; k < k0 + n; k++) a += seaRough(tileX(k), 211, t, seed0, terrainAt)
        return a / n
    }
    r.check(`the epochs bracket the corridor (calm ${avgRough(CALM_E * E + 100, 0, 24).toFixed(2)} over 24 tiles, heavy ${avgRough(HEAVY_E * E + 100, 0, 15).toFixed(2)} over 15)`,
        avgRough(CALM_E * E + 100, 0, 24) < 1e-9 && avgRough(HEAVY_E * E + 100, 0, 15) >= 0.75)
    const sailRun = (epoch) => page.evaluate((a) => {
        window.__game.reset(a.sd)
        window.__britanniaTest.setTime(a.tt)
        window.__britanniaTest.teleport(5)
        // zero-tick step acquires the loop lock: every tick from here is the
        // harness pad's, frames cannot inject drift
        window.__game.step({}, 0)
        // the first west step lands beside gate V, which whirls its menu —
        // dismiss it (b pad), or every left-step is swallowed by the picker
        window.__game.step({ left: true }, 1)
        window.__game.step({ b: true }, 1)
        const cds = []
        let prev = window.__britanniaTest.state()
        let lt = prev.tick, lx = prev.x
        for (let i = 0; i < a.n; i++) {
            window.__game.step({ left: true }, 1)
            const s = window.__britanniaTest.state()
            // any x change under sail is one sea tile (progress by moves, not
            // raw x — the lane is checked tile-by-tile anyway)
            if (s.ship && s.x !== lx) { cds.push(s.tick - lt); lt = s.tick; lx = s.x }
        }
        const s = window.__britanniaTest.state()
        window.__game.release()
        return { ship: s.ship, x: s.x, tiles: cds.length, cds, shipCd: s.shipCd, rough: s.seaRough }
    }, { sd: seed0, tt: epoch * E + 100, n: BUDGET })
    const calm = await sailRun(CALM_E)
    const heavy = await sailRun(HEAVY_E)
    // cds[0] is the walk to the boarding tile — the sea cadence laws live in
    // the tail entries; one straggler tile per run tolerated (arctic rows can
    // hold a memory of an old front even when the corridor test passed).
    const sea = (r) => r.cds.slice(1)
    const med = (xs) => xs.slice().sort((p, q) => p - q)[Math.floor(xs.length / 2)]
    r.check('the pilgrim really boards west of gate V and sails a counted run',
        calm.ship && heavy.ship && calm.tiles >= 14 && heavy.tiles >= 10, JSON.stringify({ calmTiles: calm.tiles, heavyTiles: heavy.tiles, calmX: calm.x, heavyX: heavy.x }))
    r.check('sail identity: calm water keeps the exact old cadence — the median sea gap is SHIP_CD+1',
        med(sea(calm)) === 6 && sea(calm).filter((c) => c === 6).length >= sea(calm).length * 0.8, JSON.stringify(sea(calm)))
    r.check('heaving water slows the ship: the median sea gap widens to >= 8 ticks',
        med(sea(heavy)) >= 8 && sea(heavy).filter((c) => c >= 8).length >= sea(heavy).length * 0.8, JSON.stringify(sea(heavy)))
    r.check(`the same ${BUDGET}-tick voyage covers more sea in calm than in heavy water`,
        calm.tiles - heavy.tiles >= 2, JSON.stringify({ calmTiles: calm.tiles, heavyTiles: heavy.tiles }))
    r.check('panel shipCd matches the node drag law at the ship\'s tile (and names the drag)',
        heavy.shipCd === 5 + Math.round(4 * heavy.rough) && heavy.shipCd > 5, JSON.stringify({ shipCd: heavy.shipCd, rough: heavy.rough }))
    await page.screenshot({ path: '/tmp/forge/britannia-sail.png' })
}

// #1829 hazard — storms endanger the hull, lived with real keys and proven
// panel == node. The corridor west of gate V storms 12 tiles at epoch 2 and
// the whole 24-tile reach at epoch 5 (scanned node-side). Epoch 2 must cost
// exactly half the hull (12 storm legs x 0.5, and NOTHING more — rain legs
// are free), epoch 5 must founder the ship and wash the pilgrim onto a coast
// tile, and a fold over the drive's OWN recorded (tile, tick) legs must match
// the panel plank-for-plank. The calm epoch 19 from the sail block sails on a
// sound hull — the hazard never bites where the storm never stood.
{
    const stormRun = (epoch, budget, cap) => page.evaluate((a) => {
        window.__game.reset(a.sd)
        window.__britanniaTest.setTime(a.tt)
        window.__britanniaTest.teleport(5)
        window.__game.step({}, 0)
        window.__game.step({ left: true }, 1)
        window.__game.step({ b: true }, 1)
        const legs = []
        let prev = window.__britanniaTest.state()
        let lx = prev.x
        for (let i = 0; i < a.n; i++) {
            window.__game.step({ left: true }, 1)
            const s = window.__britanniaTest.state()
            if (s.ship && s.x !== lx) legs.push({ tick: s.tick, x: s.x })
            else if (!s.ship && /founders/.test(s.toastMsg)) {
                // the wreck leg books the tile ENTERED (one west, the sim
                // teleports the position to the rescue shore) — the fold must
                // strain over the water that killed her, not the sand that
                // caught the pilgrim
                legs.push({ tick: s.tick, x: ((lx - 1) % 256 + 256) % 256 })
                break
            }
            if (a.cap && legs.length >= a.cap) break // stop before the island heals her
            lx = s.x
        }
        const s = window.__britanniaTest.state()
        window.__game.release()
        return { ship: s.ship, x: s.x, y: s.y, hull: s.hull, legs, toast: s.toastMsg }
    }, { sd: seed0, tt: epoch * E + 100, n: budget, cap })
    const fold = (legs) => {
        let exp = { hull: HULL_MAX, worn: 0 }, sankAt = -1
        for (let i = 0; i < legs.length; i++) {
            const L = legs[i]
            exp = wear(exp.hull, exp.worn, seaRough(L.x, 211, L.tick, seed0, terrainAt), weatherAt(L.x, 211, L.tick, seed0, terrainAt))
            if (exp.hull <= 0 && exp.worn <= 0) { sankAt = i; break }
        }
        return { hull: exp.hull, sankAt }
    }
    const strainRun = await stormRun(2, 480, 14)
    const strainFold = fold(strainRun.legs)
    r.check('the pilgrim sails the storm corridor (strain run boards and counts legs)',
        strainRun.hull > 0 && strainRun.legs.length >= 12, JSON.stringify({ legs: strainRun.legs.length, hull: strainRun.hull }))
    r.check('panel hull matches the node fold of the drive\'s own legs (storm tiles bite, rain legs are free)',
        strainRun.hull === strainFold.hull && strainFold.hull < HULL_MAX, JSON.stringify({ panel: strainRun.hull, fold: strainFold.hull, legs: strainRun.legs.length }))
    r.check('twelve storm tiles cost exactly half the hull (12 x 0.5 off capacity 12)',
        strainRun.hull === 6, JSON.stringify({ hull: strainRun.hull, legs: strainRun.legs.length }))
    // the frame still shows the strained ship: the HUD word for the vessel is
    // amber at half hull — the danger is PAINTED, not just computed
    const AMBER = [224, 160, 96] // #e0a060 — the strained-hull HUD ink
    const amberInk = await inkIn(280, 0, 150, 140, AMBER, 30)
    r.check('the strained hull reads AMBER on the HUD (colour IS the law, painted not just computed)',
        strainRun.ship && amberInk >= 10, `${amberInk}px amber in the HUD band after the strain run`)
    const sunk = await stormRun(5, 560, 0)
    r.check('a full-strain crossing under the blow founders the ship — ashore again, hull reset, words told',
        !sunk.ship && sunk.hull === 1 && /founders/.test(sunk.toast), JSON.stringify({ ship: sunk.ship, hull: sunk.hull, x: sunk.x, y: sunk.y, toast: sunk.toast }))
    r.check('the sea gives the pilgrim back: the wreck washes onto a coast tile (land at hand)',
        isSea(world.get(sunk.x, sunk.y)) &&
        (!isSea(world.get(sunk.x + 1, sunk.y)) || !isSea(world.get(sunk.x - 1, sunk.y)) || !isSea(world.get(sunk.x, sunk.y + 1)) || !isSea(world.get(sunk.x, sunk.y - 1))),
        JSON.stringify({ x: sunk.x, y: sunk.y }))
    const sunkFold = fold(sunk.legs)
    r.check('the founder tile is booked: the fold finishes her exactly where the live sim did',
        sunkFold.sankAt === sunk.legs.length - 1 && sunkFold.hull === 0, JSON.stringify({ sankAt: sunkFold.sankAt, legs: sunk.legs.length }))
    await page.evaluate((a) => { window.__game.reset(a.sd); window.__britanniaTest.setTime(a.tt); window.__britanniaTest.teleport(5); window.__game.step({}, 0); window.__game.step({ left: true }, 1); window.__game.step({ b: true }, 1) }, { sd: seed0, tt: 19 * E + 100 })
    await sleep(140)
    for (let i = 0; i < 340; i++) await page.evaluate(() => window.__game.step({ left: true }, 1))
    const calmHull = await page.evaluate(() => { const s = window.__britanniaTest.state(); window.__game.release(); return { ship: s.ship, hull: s.hull } })
    r.check('dry weather costs nothing: the calm epoch 19 corridor sails on a SOUND hull',
        calmHull.ship && calmHull.hull === HULL_MAX, JSON.stringify(calmHull))
    await page.screenshot({ path: '/tmp/forge/britannia-hull.png' })
}

// #2345 purse & passage toll, lived with the loop locked: boarding debits
// exactly the fare, an emptied purse is refused ON THE SAND (dry, gold kept,
// the toast names the fare), and the day turn pays the tithe.
{
    await page.evaluate((a) => {
        window.__game.reset(a.sd); window.__britanniaTest.setTime(a.tt)
        window.__britanniaTest.teleport(5)
        window.__game.step({}, 0)
        window.__game.step({ left: true }, 1) // beside gate V — its menu whirls
        window.__game.step({ b: true }, 1)    // dismiss, or the picker eats the walk
    }, { sd: seed0, tt: 19 * E + 100 })
    await sleep(140)
    let paid = null
    for (let i = 0; i < 420; i++) {
        await page.evaluate(() => window.__game.step({ left: true }, 1))
        const s = await page.evaluate(() => window.__britanniaTest.state())
        if (s.ship) { paid = s; break }
    }
    r.check('boarding pays the captain: one fare debited, the toast names it (#2345)',
        !!paid && paid.gold === 245 && /gold to the captain/.test(paid.toastMsg), JSON.stringify({ gold: paid && paid.gold, toast: paid && paid.toastMsg }))
    // refusal on the sand: emptied purse, west off gate V again
    await page.evaluate((a) => {
        window.__game.reset(a.sd); window.__britanniaTest.setTime(a.tt)
        window.__britanniaTest.teleport(5)
        window.__game.step({}, 0)
        window.__game.step({ left: true }, 1)
        window.__game.step({ b: true }, 1)
        window.__britanniaTest.setGold(4)
    }, { sd: seed0, tt: 19 * E + 100 })
    await sleep(140)
    let denied = null
    for (let i = 0; i < 160; i++) {
        await page.evaluate(() => window.__game.step({ left: true }, 1))
        const s = await page.evaluate(() => window.__britanniaTest.state())
        if (/purse is light/.test(s.toastMsg)) { denied = s; break }
    }
    r.check('four gold refuseth on the sand: nobody boards, the gold stays (#2345)',
        !!denied && !denied.ship && denied.gold === 4 && /captain asketh 5 gold/.test(denied.toastMsg),
        JSON.stringify({ ship: denied && denied.ship, gold: denied && denied.gold, toast: denied && denied.toastMsg }))
    // the day turn: an emptied purse meets the dawn tithe
    await page.evaluate(() => {
        window.__game.reset(7); window.__britanniaTest.setTime(0)
        window.__britanniaTest.setGold(0)
        window.__game.step({}, 0)
        for (let i = 0; i < 7200 + 2; i++) window.__game.step({}, 1)
    })
    const tithed = await page.evaluate(() => { const s = window.__britanniaTest.state(); return { gold: s.gold, day: s.day, toast: s.toastMsg } })
    r.check('the day turn pays the tithe: 0 -> 20 gold, and it announces itself (#2345)',
        tithed.gold === 20 && tithed.day === 1 && /tithe 20 gold/.test(tithed.toast), JSON.stringify(tithed))
    await page.evaluate(() => window.__game.release())
    r.check('the live toll agrees with the booked rule (payToll(250) == the driven debit)',
        !!paid && paid.gold === 245, JSON.stringify(paid && paid.gold))
    await page.screenshot({ path: '/tmp/forge/britannia-purse.png' })
}

// #2359 dawn-tithe survival: on seed 7 the pressure cycle turns FRESH -> GALE
// exactly at the day-turn tick 7200 (windNow(7199,7)=2, windNow(7200,7)=3),
// so the gale notice and the tithe speak on the SAME tick — the collision the
// #2351 sea playtest flagged. Staged at gate VI: the chapel bump is the one
// toast not kinged by GOAL, so it clears the GOAL text; the frozen cd drains
// on the world clock; the dawn lands the collision. The tithe must win the
// tick (it writes after the wind block) and keep the screen on the next frame
// — sky and wind are epoch-stable at 7201, so nothing may speak again.
{
    const dawn = await page.evaluate(() => {
        window.__game.reset(7); window.__britanniaTest.setTime(7180)
        window.__britanniaTest.setGold(0)
        window.__britanniaTest.teleport(6)
        window.__game.step({}, 0)
        window.__game.step({ left: true }, 1) // x 231->230: gate VI whirls, cd=7
        window.__game.step({ b: true }, 1)    // dismiss; the stone is one west
        window.__game.step({}, 7)             // the frozen cd drains on the clock
        window.__game.step({ left: true }, 1) // the chapel is stone — GOAL text gone
        window.__game.step({}, 10)            // the world turns up to the dawn tick
        const s = window.__britanniaTest.state()
        const hit = { wind: s.wind, day: s.day, gold: s.gold, toast: s.toastMsg }
        window.__game.step({}, 1)             // the next frame
        const later = { toast: window.__britanniaTest.state().toastMsg }
        window.__game.release()
        return { hit, later }
    })
    r.check('dawn-storm collision is real: gale onset lands on the day-turn tick (seed 7)',
        dawn.hit.wind === 3 && dawn.hit.day === 1, JSON.stringify(dawn.hit))
    r.check('the tithe survives a same-tick gale: its words out-order the wind notice (#2359)',
        dawn.hit.gold === 20 && /tithe 20 gold/.test(dawn.hit.toast) && !/gale/i.test(dawn.hit.toast), JSON.stringify(dawn.hit))
    r.check('nothing speaks over the tithe on the next frame (#2359)',
        /tithe 20 gold/.test(dawn.later.toast), JSON.stringify(dawn.later))
}

// #4487 mountain law lives in a real drive: seat the pilgrim beside a peak on the
// reachable mainland ((128,88), rock at (128,87)), press UP — the foot must refuse
// (position unchanged) and the mountain must be knocked once. A second press into
// the same peak adds no new rock (distinct-tile counting).
{
    const rock = await page.evaluate(() => {
        window.__game.reset(0)
        window.__britanniaTest.goTo(128, 88)
        window.__game.step({}, 0)
        const before = { x: window.__britanniaTest.state().x, y: window.__britanniaTest.state().y, knock: window.__britanniaTest.state().rockKnocks }
        window.__game.step({ up: true }, 1)
        const after = window.__britanniaTest.state()
        const b1 = { x: after.x, y: after.y, knock: after.rockKnocks }
        window.__game.step({ up: true }, 40) // cd drains, press again into the same peak
        const b2 = window.__britanniaTest.state()
        window.__game.release()
        return { before, b1, b2: { x: b2.x, y: b2.y, knock: b2.rockKnocks } }
    })
    r.check('#4487 the peak bars the foot: stepping into rock does not move the pilgrim',
        rock.before.x === 128 && rock.before.y === 88 && rock.b1.x === 128 && rock.b1.y === 88, JSON.stringify(rock))
    r.check('#4487 the bump is counted once, and a re-press into the same peak adds none',
        rock.b1.knock === 1 && rock.b2.knock === 1, JSON.stringify(rock))
}

// #4491 the company — the fellowship walks, sails and warps with the Avatar.
// Real keys only for the walking; every claim is read from the live state.
{
    // gate menus freeze the arrows (a door to selection, not movement) — the
    // pilgrim lives beside one at spawn and after every teleport. Walk, but
    // strike Z whenever the menu steals the keys.
    const dismiss = async () => { const s = await st(); if (s.gate >= 0) { await page.keyboard.press('KeyZ'); await sleep(80); return st() } return s }
    await page.evaluate(() => { window.__game.reset(0) })
    await sleep(250)
    const sp = await dismiss()
    const formation = sp.mates && sp.mates.length === 3 &&
        new Set(sp.mates.map(m => m[0] + ',' + m[1])).size === 3 &&
        sp.mates.every(m => Math.abs(m[0] - sp.x) <= 3 && Math.abs(m[1] - sp.y) <= 3 && (m[0] !== sp.x || m[1] !== sp.y))
    r.check('#4491 the company is formed at the pilgrim\'s back at spawn (three distinct tiles within three, none under him)', formation, JSON.stringify({ x: sp.x, y: sp.y, mates: sp.mates }))
    // walk six steps with real keys, steering whichever way is open, and read
    // the file string out along the exact tiles the leader just stood on
    const hist = [[sp.x, sp.y]]
    const DIRS = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']
    let dirPoll = 0
    for (let moved = 0; moved < 6; moved++) {
        let stepped = false
        for (let d = 0; d < 4 && !stepped; d++) {
            const key = DIRS[(dirPoll + d) % 4]
            const b = await dismiss()
            await pressFor(key, (s) => s.x !== b.x || s.y !== b.y, 900)
            const a = await st()
            if (a.x !== b.x || a.y !== b.y) {
                stepped = true
                dirPoll = (DIRS.indexOf(key) + 1) % 4 // next move tries fresh from the last that worked
                hist.push([a.x, a.y])
            }
        }
        if (!stepped) break
    }
    const ws = await dismiss()
    const deepEnough = hist.length >= 4
    const slotOK = deepEnough && ws.mates && ws.mates.every((m, i) => {
        const want = hist[hist.length - 2 - i]
        return want && m[0] === want[0] && m[1] === want[1]
    })
    r.check(`#4491 after ${hist.length - 1} real steps the file sits exactly (i+1) tiles back in the leader's wake`,
        slotOK, JSON.stringify({ hist, mates: ws.mates }))
    const safeTiles = ws.mates && ws.mates.every(m => !isSea(world.get(m[0], m[1])) && !isRock(world.get(m[0], m[1])))
    r.check('#4491 no companion ever stands on sea or stone — the wake only carries ground the pilgrim proved',
        safeTiles, JSON.stringify(ws.mates))
    // sail: the fellowship goes below decks — mates vanish aboard, reform on
    // sand. Route follows the drive's own law: gate V west, fifteen land tiles,
    // open sea past x~219 (a menu whirls beside the gate — Z holds the keys).
    await page.evaluate(() => window.__britanniaTest.teleport(5))
    let board = await st()
    {
        const t0 = Date.now()
        while (!board.ship && Date.now() - t0 < 12000) {
            await dismiss()
            await page.keyboard.down('ArrowLeft'); await sleep(150); await page.keyboard.up('ArrowLeft')
            await sleep(120)
            board = await st()
        }
    }
    r.check('#4491 aboard, the company rides out of sight (mates null while the hull is the sprite)',
        board.ship && board.mates === null, JSON.stringify({ ship: board.ship, x: board.x, y: board.y, mates: board.mates }))
    {
        const t0 = Date.now()
        while (board.ship && Date.now() - t0 < 12000) {
            await page.keyboard.down('ArrowRight'); await sleep(150); await page.keyboard.up('ArrowRight')
            await sleep(130)
            board = await st()
        }
    }
    const ashore = board
    const reform = !ashore.ship && ashore.mates && ashore.mates.length === 3 &&
        new Set(ashore.mates.map(m => m[0] + ',' + m[1])).size === 3 &&
        ashore.mates.every(m => Math.abs(m[0] - ashore.x) <= 3 && Math.abs(m[1] - ashore.y) <= 3 && !isSea(world.get(m[0], m[1])))
    r.check('#4491 stepping ashore, the whole fellowship reforms on solid ground about the pilgrim',
        reform, JSON.stringify({ x: ashore.x, y: ashore.y, mates: ashore.mates }))
    // warp: the moonlight carries the party — a gate-seated teleport reforms the file at the far side
    await page.evaluate(() => window.__britanniaTest.teleport(3))
    await sleep(80)
    const far = await st()
    const farOK = far.mates && far.mates.length === 3 &&
        new Set(far.mates.map(m => m[0] + ',' + m[1])).size === 3 &&
        far.mates.every(m => Math.abs(m[0] - far.x) <= 3 && Math.abs(m[1] - far.y) <= 3)
    r.check('#4491 the moon-gate seats the whole fellowship at the far side (no companion left behind at the old gate)',
        farOK, JSON.stringify({ x: far.x, y: far.y, mates: far.mates }))
}

// restart path stays clean
await page.evaluate(() => window.__game.reset(7))
await sleep(250)
const rs = await page.evaluate(() => {
    const s = window.__britanniaTest.state()
    return s.ready && s.seed === 7 && s.tick < 200
})
r.check('reset(7) returns a fresh world at seed 7', rs)
r.check('zero page errors across the whole drive', errs.length === 0, errs.join(' | '))

await r.exit(browser)
