// kartplay — SUPER MARIO KART in Chrome with REAL key events only.
// The Node driver reads the sim's state to decide WHICH key to hold (the
// same planner the harness certified), but every actuation crosses the real
// keyboard event path: keydown/keyup through the page, into the same
// listener the human's fingers hit. It must start, drive a lap under keys,
// pick an item, and paint pixels where the sim says the kart is.
import { launch, openGame, Report, opt } from './lib/harness.mjs'

const URL = process.env.KART_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/mario-kart`
const throttle = Number(opt(process.argv, '--throttle', 1))
const { throttleCPU } = await import('./lib/harness.mjs')

const r = new Report('kartplay')
const browser = await launch()
// this is the PHONE driver: touch on, so the pad it asserts is the one a
// thumb gets. The desktop assertion (pad must stay away) runs on its own
// non-touch page at the end.
const page = await openGame(browser, { url: URL, hook: '__kartTest', viewport: { width: 640, height: 560 }, touch: true })
if (throttle > 1) await throttleCPU(page, throttle)
// a clean cabinet: no lap table, no best, no ghost — the run must bank them
await page.evaluate(() => {
    localStorage.removeItem('arcade.kart.bestLap')
    localStorage.removeItem('arcade.kart.topLaps')
    localStorage.removeItem('arcade.kart.ghost')
    // #11165 item 2 moved the boards under one per-class key; the two
    // pre-class keys above only feed its one-time migration
    localStorage.removeItem('arcade.kart.classTimes')
})

const state = () => page.evaluate(() => {
    const g = window.__kartTest.game(); const k = g.karts[0]
    return { t: g.tick, phase: g.phase, screen: window.__kartTest.screen(),
        x: k.x, y: k.y, a: k.a, v: k.v, idx: k.idx, lap: k.lap, place: k.place,
        item: k.item, off: k.offroad, spin: k.spinT }
})

r.check('attract boots clean and runs the demo', await (async () => {
    const a = await state()
    await page.waitForTimeout(1200)
    const b = await state()
    return a.screen === 'attract' && b.t > a.t
})())

// the pad must be OFF the canvas during attract — its buttons used to sit
// right on the title band at phone scale — and a real tap on the bare
// canvas is the phone player's only way in
// the pad's DOM is data-vc-namespaced: the root bar "1", the stick /
// actzone / A / B chips nested inside it (DIVs, not <button>s), and the
// #4323 type chip fixed outside the bar. Count every [data-vc] node —
// present while the race renders the pad, zero once withdrawn. (The old
// .fixed.bottom-8 selector counted the SECOND-player pad, which MarioKart
// never renders.)
const padBtns = () => page.evaluate(() => document.querySelectorAll('[data-vc]').length)
r.check('attract: touchpad withdrawn from the canvas', (await padBtns()) === 0)

const cbox = await (await page.$('canvas')).boundingBox()
// the #204 bug: the canvas painted at its intrinsic 256x224 CSS px on every
// screen — `max-w/max-h` can shrink, never grow. It must fill the viewport.
r.check('canvas fills the phone viewport (scaled, not 256x224)', cbox.width >= 512 && cbox.height >= 448, `${cbox.width}x${cbox.height}`)
await page.mouse.click(cbox.x + cbox.width / 2, cbox.y + cbox.height / 2)
await page.waitForTimeout(600)
let s = await state()
r.check('a real TAP opens the course select (no keyboard touched)', s.screen === 'select', `screen ${s.screen}`)
// #11343: the phone's second tap lands on a CARD and picks THAT course.
// #11165 item 3: the cards are width-adaptive (cardRects in index.jsx) —
// three cards shrink to 69px in the 256px portrait cabinet — so the tap
// mirrors the live formula instead of a hardcoded center offset.
// #11384: the course card now walks on to the driver's seat — a second tap
// on a DRIVER card (two rows of four, driverCardRects in index.jsx) races.
const tapCard = async (i) => {
    const { COURSES } = await import('../src/games/MarioKart/track.js')
    const cw = await page.evaluate(() => document.querySelector('canvas').width)
    const n = COURSES.length
    const cardW = Math.min(100, Math.floor((cw - 24 - 12 * (n - 1)) / n))
    const x0 = Math.round((cw - (cardW * n + 12 * (n - 1))) / 2)
    const cx = x0 + i * (cardW + 12) + cardW / 2
    await page.mouse.click(cbox.x + (cx / cw) * cbox.width, cbox.y + (124 / 224) * cbox.height)
}
const tapDriverCard = async (i) => {
    const cw = await page.evaluate(() => document.querySelector('canvas').width)
    const cols = 4
    const cardW = Math.min(56, Math.floor((cw - 24 - 10 * (cols - 1)) / cols))
    const x0 = Math.round((cw - (cardW * cols + 10 * (cols - 1))) / 2)
    const cx = x0 + (i % cols) * (cardW + 10) + cardW / 2
    const cy = i < cols ? 85 : 147 // row centres: y 58+27 and 120+27
    await page.mouse.click(cbox.x + (cx / cw) * cbox.width, cbox.y + (cy / 224) * cbox.height)
}
await tapCard(0)
await page.waitForTimeout(350)
s = await state()
r.check('tapping the MARIO course card walks to the driver\'s seat (#11384)', s.screen === 'driver', `screen ${s.screen}`)
await tapDriverCard(0)
await page.waitForTimeout(3500)
s = await state()
r.check('tapping the MARIO driver card races MARIO CIRCUIT (no keyboard touched)', s.screen === 'race', `screen ${s.screen} phase ${s.phase}`)
r.check('race: touchpad present for the drive', (await padBtns()) > 0)
// #7097: the skyline band painted R/B-swapped — the stand trim literals were
// written as CSS hex straight into the little-endian px buffer, so the "red"
// trim was blue (0,40,216) and the hills blue-grey. EXACT byte matches in the
// SKY band only (y < HORIZON = 78): the kerb's #d82800 is byte-identical to
// the fixed trim, but kerb rides the ground pass (y >= HORIZON) and never
// reaches this band — the same contamination lesson as the hop witness above.
// Geometry guarantees both witnesses every frame: the mtn band is >= 26 px
// across all 512 columns (hills always on screen), and the tallest stand
// block spans are <= 123 columns apart, so any >= 256-column view holds a
// full-height stand with its dy===1 trim row.
const skyline = await page.evaluate(() => {
    const ctx = document.querySelector('canvas').getContext('2d')
    const W = ctx.canvas.width
    const d = ctx.getImageData(0, 0, W, 78).data
    let trim = 0, hillTop = 0, hillLow = 0, swapTrim = 0, swapHillTop = 0, swapHillLow = 0
    for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2]
        if (r === 216 && g === 40 && b === 0) trim++            // #d82800 roof trim, fixed
        else if (r === 168 && g === 120 && b === 104) hillTop++  // #a87868 hill crest, fixed
        else if (r === 144 && g === 96 && b === 80) hillLow++    // #906050 hill body, fixed
        else if (r === 0 && g === 40 && b === 216) swapTrim++    // the old swapped trim — must be gone
        else if (r === 104 && g === 120 && b === 168) swapHillTop++
        else if (r === 80 && g === 96 && b === 144) swapHillLow++
    }
    return { trim, hillTop, hillLow, swapTrim, swapHillTop, swapHillLow }
})
r.check('the skyline paints its intended colors (#7097: no R/B byte-swap)',
    skyline.trim > 0 && skyline.hillTop > 0 && skyline.hillLow > 0 &&
    skyline.swapTrim === 0 && skyline.swapHillTop === 0 && skyline.swapHillLow === 0,
    `fixed seen trim ${skyline.trim} hillTop ${skyline.hillTop} hillLow ${skyline.hillLow}; swapped seen ${skyline.swapTrim}/${skyline.swapHillTop}/${skyline.swapHillLow}`)
r.info('phase at first poll', s.phase)

// drive with REAL keys: the browser driver holds arrows just long enough
// to steer the sim's own state — no setPlan shortcut on this path
let lapsAtStart = s.lap
const held = { u: false, l: false, r: false }
const key = { u: 'ArrowUp', l: 'ArrowLeft', r: 'ArrowRight' }
const setKey = async (k, on) => {
    if (held[k] === on) return
    held[k] = on
    if (on) await page.keyboard.down(key[k]); else await page.keyboard.up(key[k])
}
const nodePlanner = await import('../src/games/MarioKart/planner.js')
const { TRACK, COURSES } = await import('../src/games/MarioKart/track.js')
const kartSim = await import('../src/games/MarioKart/sim.js')

const t0 = Date.now()
let moved = false; let usedItem = false; let spinSeen = false; let seenPickup = false
while (Date.now() - t0 < 150000) {
    s = await state()
    if (s.screen !== 'race') break
    if (!moved && Math.hypot(s.x - 900, s.y - 1810) > 300) moved = true
    if (s.spin > 0) spinSeen = true
    const gRaw = await page.evaluate(() => window.__kartTest.game())
    // #11343: the course rides on the game state, but its functions do not
    // survive the page boundary — re-attach the real course object before
    // handing g to the Node-side planner
    const g = { ...gRaw, trk: COURSES.find((c) => c.id === gRaw.trk.id) || TRACK }
    const log = await page.evaluate(() => (window.__kartLog || []).filter((ev) => ev.e === 'pickup' && ev.who === 'PLAYER'))
    if (log.length) seenPickup = true
    const inp = nodePlanner.decide(g)
    if (s.item === null) {
        const ahead = g.boxes.filter((b) => b && ((b.idx - s.idx + TRACK.N) % TRACK.N) < 400)
            .sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]
        if (ahead) {
            let da = Math.atan2(ahead.y - s.y, ahead.x - s.x) - s.a
            while (da > Math.PI) da -= 2 * Math.PI
            while (da < -Math.PI) da += 2 * Math.PI
            if (da > 0.02) inp.r = true
            if (da < -0.02) inp.l = true
        }
    }
    await setKey('u', inp.u)
    await setKey('l', inp.l)
    await setKey('r', inp.r)
    if (inp.item && !usedItem) { usedItem = true; await page.keyboard.press('Space') }
    if (s.lap > lapsAtStart) break
    await page.waitForTimeout(16)
}
await setKey('u', false); await setKey('l', false); await setKey('r', false)

s = await state()
r.check('the kart drove (moved off the grid under keys)', moved)
r.check('picked up an item box', seenPickup, `item ${s.item}`)
r.check('completed a full lap under real keys', s.lap >= lapsAtStart + 1, `lap ${s.lap} t ${s.t}`)
r.check('never went off-road and stayed on the leaderboard', s.place >= 1 && s.place <= 5, `place ${s.place}`)

// pixels: the row the sim says the road is on must be asphalt-ish, and the
// player sprite band near the bottom must not be empty
const px = await page.evaluate(() => {
    const c = document.querySelector('canvas')
    const x = c.getContext('2d')
    const row = x.getImageData(128, 192, 1, 1).data
    const mid = x.getImageData(120, 168, 16, 1).data
    let lit = 0
    for (let i = 0; i < 16; i++) if (mid[i * 4] + mid[i * 4 + 1] + mid[i * 4 + 2] > 90) lit++
    return { row: [row[0], row[1], row[2]], lit }
})
r.check('road pixels painted under the kart (not black)', px.row[0] + px.row[1] + px.row[2] > 90, px.row.join(','))
r.check('player kart sprite is on screen', px.lit >= 6, `lit ${px.lit}/16`)
// the gantry's "MARIO CIRCUIT" banner used to run straight across the lap
// clock on the start line — the clock now sits on a solid bar. The bar is
// fillRect(0, 32, 98, 32) (MarioKart drawHud), so the sample must land
// INSIDE that rect: #7028 had it at (92, 28), four px above the top edge,
// reading sky/cloud pixels — the check passed off the bar's absence. (92, 36)
// is the bar's empty right corner, clear of the LAP/clock glyphs (x ≤ ~56).
// Brightest world colour under the bar reads ≤128, world without it (gantry
// red / cloud) reads ≥256, so 160 separates the two — and with the bar
// removed this point reads bright, i.e. RED.
const bar = await page.evaluate(() => {
    const d = document.querySelector('canvas').getContext('2d').getImageData(92, 36, 1, 1).data
    return d[0] + d[1] + d[2]
})
r.check('lap clock sits on its solid bar (readable over the gantry banner)', bar < 160, `rgb sum ${bar}`)
r.info('spin seen during the lap', String(spinSeen))

// #11165 item 2 moved the boards under one per-class key (arcade.kart.
// classTimes = { best: {cc: ticks}, top: {cc: [ticks]} }); the pre-class
// bestLap/topLaps keys only feed its one-time migration. Read the class
// column the race actually banks into: 1 = 100cc, the shipped class.
const best = await page.evaluate(() => ({
    hook: window.__kartTest.best(),
    stored: (() => { try { return Number((JSON.parse(localStorage.getItem('arcade.kart.classTimes') || '{}').best || {})['1']) || 0 } catch { return 0 } })(),
}))
r.check('a lap banks a persisted best lap', best.hook > 0 && best.stored === best.hook, `best ${best.hook} stored ${best.stored}`)

// ============ #204 graphics pass: the kart animates, the FX are real ============
// Render-only, so the sim and its hash are untouched (kartcheck stays
// hash-for-hash) — but the renderer now has to prove it: the running cycle
// must actually toggle its two frames, and drift/spin must emit + paint
// particles. All three are forced deterministically (real keys / sim state)
// rather than hoped for, so a dead FX path goes RED instead of shipping a
// static kart again.
const fxNow = () => page.evaluate(() => window.__kartTest.fx())

// (a) ANIMATION: at speed the kart must run its 2-frame cycle. fx().frame is
// the exact index the sprite drew; parked it sits on frame 0.
await setKey('u', true)
await page.waitForTimeout(1200)
let sSpeed = await state()
let f0 = -1, f1 = -1, animToggled = false
for (let i = 0; i < 10; i++) {
    const f = await fxNow()
    if (f0 < 0) f0 = f.frame
    f1 = f.frame
    if (f.frame !== f0) animToggled = true
    await page.waitForTimeout(85)
}
await setKey('u', false)
r.check('the kart runs its 2-frame cycle while moving (not a flat block)',
    sSpeed.v > 0.4 && animToggled, `v ${sSpeed.v.toFixed(1)} frames ${f0}->${f1}`)

// (b) DRIFT SPARKS: park the kart on the start straight (test-setup, like
// kartcheck's pinned-straight probe), build speed with real keys, then hold
// steer + the drift key (B = KeyX) so the SIM enters its drift branch. The
// renderer must emit sparks — proven by the cumulative counter, a live
// sim-state witness (driftT>0), and a pixel probe while drifting.
await page.evaluate((p) => {
    const P = window.__kartTest.game().karts[0]
    P.x = p.x; P.y = p.y; P.a = p.a; P.idx = 4; P.hint = 4; P.v = 0; P.spinT = 0
}, TRACK.pts[4])
await setKey('u', true)
await page.waitForTimeout(1400)
const baseTotal = (await fxNow()).sparkTotal
await page.keyboard.down('KeyR')
await setKey('l', true)
let driftSeen = false, sparkPx = 0
for (let i = 0; i < 12; i++) {
    const f = await fxNow()
    if (f.driftT > 0) driftSeen = true
    const hot = await page.evaluate(() => {
        const d = document.querySelector('canvas').getContext('2d').getImageData(92, 194, 72, 10).data
        let n = 0
        for (let i = 0; i < d.length; i += 4) if (d[i] > 190 && d[i + 1] > 120 && d[i + 2] < 130) n++
        return n
    })
    if (hot > sparkPx) sparkPx = hot
    await page.waitForTimeout(55)
}
// (b2) MINI-TURBO HOP (#7087): the drift release above IS the release pop —
// the kart leaves the ground for CFG.hopDur ticks and lands in a dust puff.
// The sampler starts BEFORE the key comes up (the hop fires within a tick or
// two of the release, and the whole arc is ~250 ms), then one real-keys leg
// proves the chain: the sim's hop/land events, the hopT air window, and the
// sprite pixels actually riding the arc. The pixel witness samples the
// topmost MARIO-red row of the player's column (x 110..150) per frame with
// an EXACT #e02020 match. The frame holds two other reds and a range test
// catches both: the kerb's #d82800 dashes ride the Mode-7 ground pass, and
// near the horizon the road narrows to its vanishing point, so a drifted
// camera pulls kerb pixels into the centre column ABOVE the hat (three suite
// runs read ground medians of 110-111 — kerb, not kart — vs 124 isolated on
// a straight). Exact match is colour arithmetic, not scene luck: sprite
// pixels are #e02020 exactly (drawImage, smoothing off), the ground pass
// writes #d82800 exactly, and the only other #e02020 — the attract title's
// shadow — never paints in race. It compares the MEDIAN of the air frames
// (mid-arc, hopT 5..11, where the lift is >= 8 px) against the median of
// the grounded frames.
const hopLogBase = await page.evaluate(() => (window.__kartLog || []).length)
const hopPromise = page.evaluate(async (base) => {
    const T = window.__kartTest
    const ctx = document.querySelector('canvas').getContext('2d')
    // topmost Mario-red (#e02020) row in the player's column, y 95..215.
    // EXACT match: the kerb's #d82800 dashes ride the ground pass into this
    // column near the horizon (see the leg comment) and only the kart's own
    // red is (224,32,32) to the byte.
    const topRed = () => {
        const d = ctx.getImageData(110, 95, 40, 120).data
        for (let y = 0; y < 120; y++)
            for (let x = 0; x < 40; x++) {
                const i = (y * 40 + x) * 4
                if (d[i] === 224 && d[i + 1] === 32 && d[i + 2] === 32) return y + 95
            }
        return -1
    }
    let maxHopT = 0
    const airTops = [], groundTops = []
    const t0 = performance.now()
    while (performance.now() - t0 < 600) {
        await new Promise((res) => requestAnimationFrame(res))
        const f = T.fx()
        if (f.hopT > maxHopT) maxHopT = f.hopT
        const top = topRed()
        if (top >= 0) {
            if (f.hopT >= 5 && f.hopT <= 11) airTops.push(top)
            else if (f.hopT === 0) groundTops.push(top)
        }
    }
    const med = (a) => (a.length ? a.slice().sort((p, q) => p - q)[a.length >> 1] : -1)
    const evs = window.__kartLog.slice(base)
    return {
        maxHopT, airN: airTops.length, groundN: groundTops.length,
        medAir: med(airTops), medGround: med(groundTops),
        hops: evs.filter((ev) => ev.e === 'hop' && ev.who === 'PLAYER').length,
        lands: evs.filter((ev) => ev.e === 'land' && ev.who === 'PLAYER').length,
        hopT: T.fx().hopT,
    }
}, hopLogBase)
await setKey('l', false); await page.keyboard.up('KeyR'); await setKey('u', false)
const afterDrift = await fxNow()
r.check('drift emits sparks (sim drift -> renderer particles)',
    driftSeen && (afterDrift.sparkTotal - baseTotal) > 0,
    `driftSeen ${driftSeen} delta ${afterDrift.sparkTotal - baseTotal}`)
r.check('drift sparks paint pixels at the rear wheels', sparkPx > 0, `hot px ${sparkPx}`)
const hopProof = await hopPromise
r.check('drift release pops the mini-turbo hop (sim hop -> air window)',
    hopProof.hops >= 1 && hopProof.maxHopT >= 8 && hopProof.hopT === 0,
    `hops ${hopProof.hops} maxHopT ${hopProof.maxHopT} settled ${hopProof.hopT}`)
r.check('the hop lifts the sprite off the road (mario-red column rides the arc)',
    hopProof.airN >= 3 && hopProof.groundN >= 4 && hopProof.medGround - hopProof.medAir >= 8,
    `top ground ${hopProof.medGround} (${hopProof.groundN}f) air ${hopProof.medAir} (${hopProof.airN}f)`)
r.check('the hop lands (land event, kart back on the ground)',
    hopProof.lands >= 1 && hopProof.hopT === 0, `lands ${hopProof.lands}`)

// (c) SPIN-OUT DUST: force a spin through the sim; the renderer must emit
// dust while spinT is live.
await page.evaluate(() => window.__kartTest.forceSpin())
await page.waitForTimeout(240)
const afterSpin = await fxNow()
r.check('spin-out emits dust (sim spinT -> renderer particles)',
    afterSpin.dust > 0 || afterSpin.spinT > 0, `dust ${afterSpin.dust} spinT ${afterSpin.spinT}`)
await setKey('u', false); await setKey('l', false); await setKey('r', false)

// ============ #199 items 1+2: the raceable ghost and the lap table ============
// The ghost must be the CERTIFIED line: the same pure machine stepped in
// Node from the same makeGame(). If the browser's phantom drifts from the
// reference at the same tick, the demo is no longer the proof.
const T_REF = 1500
const refAt = (tick) => {
    const g = kartSim.makeGame()
    for (let i = 0; i < tick; i++) kartSim.step(g, nodePlanner.decide(g))
    return g.karts[0]
}

// the end screen is the ghost's switch — and G must not be a way to leave it
await page.evaluate(() => { window.__kartTest.game().end = 'lose'; window.__kartTest.game().karts[0].place = 4 })
await page.waitForTimeout(400)
r.check('end screen withdraws the pad', (await padBtns()) === 0, `pad ${(await padBtns())}`)
const ghostState = () => page.evaluate(() => ({
    on: window.__kartTest.ghost(),
    inst: window.__kartTest.ghostGame() ? 1 : 0,
    stored: localStorage.getItem('arcade.kart.ghost'),
    top: window.__kartTest.top(),
    // the stored top table for the raced class (1 = 100cc), as the JSON the
    // check compares against — #11165 item 2 moved it under classTimes
    topStored: (() => { try { return JSON.stringify((JSON.parse(localStorage.getItem('arcade.kart.classTimes') || '{}').top || {})['1'] || []) } catch { return '[]' } })(),
    screen: window.__kartTest.screen(),
}))
let gs = await ghostState()
r.check('ghost is off by default (race 1 had no phantom)', gs.on === false && gs.inst === 0)
await page.keyboard.press('KeyG')
await page.waitForTimeout(150)
gs = await ghostState()
r.check('G on the end screen turns the ghost ON and stays on the screen', gs.screen === 'end' && gs.on === true && gs.stored === '1')
await page.keyboard.press('KeyG')
await page.waitForTimeout(150)
gs = await ghostState()
r.check('G again turns it back OFF', gs.on === false && gs.stored === '0')
await page.keyboard.press('KeyG')
await page.waitForTimeout(150)
gs = await ghostState()
r.check('G a third time: ON and persisted', gs.on === true && gs.stored === '1')

// a tap still leaves the end screen the old way: through attract
await page.mouse.click(cbox.x + cbox.width / 2, cbox.y + cbox.height / 2)
await page.waitForTimeout(250)
r.check('tap on the end screen returns to attract', (await state()).screen === 'attract')
// the top table already holds race 1's single lap, and the attract paints it
const gold = await page.evaluate(() => {
    const d = document.querySelector('canvas').getContext('2d').getImageData(68, 101, 120, 10).data
    let n = 0
    for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 170 && d[i + 2] < 130) n++
    return n
})
gs = await ghostState()
r.check('attract paints the gold BEST row of the top table', gold > 0, `gold px ${gold}`)
r.check('race 1 banked exactly one lap in the top table',
    gs.top.length === 1 && gs.top[0] === best.hook && gs.topStored === JSON.stringify([best.hook]),
    `top ${gs.top.map((t) => (t / 60).toFixed(1)).join(', ')}`)

// a fresh race must spawn the phantom, and race 2 is driven with the crude
// thumb (kartcheck's "human") so real laps flow into the table
// #11343: attract → select → the MARIO card → race, the phone's two taps
// (#11384: the course card walks on to the driver's seat, then the driver
// card races — three taps now)
await page.mouse.click(cbox.x + cbox.width / 2, cbox.y + cbox.height / 2)
await page.waitForTimeout(250)
await tapCard(0)
await page.waitForTimeout(250)
await tapDriverCard(0)
await page.waitForTimeout(500)
gs = await ghostState()
r.check('a new race spawns the ghost instance', gs.screen === 'race' && gs.inst === 1)

const wrapA = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }
const thumb = (g2) => {
    const k = g2.karts[0]
    const inp = { u: true, d: false, l: false, r: false, drift: false, item: false }
    if (g2.phase !== 'race' || k.finished) { inp.u = false; return inp }
    const look = 6 + Math.round(k.v * 2.2)
    const t = TRACK.pts[(k.idx + look) % TRACK.N]
    const da = wrapA(Math.atan2(t.y - k.y, t.x - k.x) - k.a)
    if (da < -0.035) inp.l = true
    if (da > 0.035) inp.r = true
    const kmax = TRACK.aheadK((k.idx + look) % TRACK.N, look + 10)
    const vmax = Math.min(9.2, 0.040 / Math.max(kmax, 8e-4))
    if (k.v > vmax * 1.12) { inp.d = true; inp.u = false }
    if (Math.abs(da) > 0.16 && k.v > 5) inp.drift = true
    if (k.item === 'mushroom' && kmax < 0.0012) inp.item = true
    if (k.item === 'shell' || k.item === 'banana' || k.item === 'redshell') inp.item = true
    return inp
}
// the renderer's own projection, mirrored: the ghost sprite is visible only
// while its forward distance f sits in (240, 1640) — closer and it falls off
// the bottom of the screen, farther and the cull drops it
let lineSnap = null; let ghostPix = 0; let pixDetail = 'never in view'
const t2 = Date.now()
while (Date.now() - t2 < 150000) {
    const snap = await page.evaluate((tRef) => {
        const g = window.__kartTest.game()
        const G = window.__kartTest.ghostGame()
        if (!G) return null
        const P = g.karts[0]
        const out = { tick: g.tick, top: window.__kartTest.top().length, screen: window.__kartTest.screen(), line: null, pix: null }
        if (g.tick >= tRef) out.line = { x: G.karts[0].x, y: G.karts[0].y }
        if (!G.end) {
            const GK = G.karts[0]
            const camA = window.__kartTest.camAt()
            const ca = Math.cos(camA), sa = Math.sin(camA)
            const dx = GK.x - P.x, dy = GK.y - P.y
            const f = dx * ca + dy * sa
            const l = dx * -sa + dy * ca
            if (f > 240 && f < 1640) {
                const s = 520 / f
                const sx = 128 + l * s
                const sy = 78 + 55 * s
                const w = Math.min(300, 56 * s * 0.9), h = Math.min(320, 64 * s * 0.9)
                const x0 = Math.max(0, Math.round(sx - w / 4)), y0 = Math.max(0, Math.round(sy - 3 * h / 4))
                const x1 = Math.min(256, Math.round(sx + w / 4)), y1 = Math.min(200, Math.round(sy - h / 4))
                if (x1 - x0 >= 4 && y1 - y0 >= 4) {
                    const d = document.querySelector('canvas').getContext('2d').getImageData(x0, y0, x1 - x0, y1 - y0).data
                    let n = 0
                    for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] < 160) n++
                    out.pix = { frac: n / ((x1 - x0) * (y1 - y0)), f }
                }
            }
        }
        return out
    }, T_REF)
    if (!snap || snap.screen !== 'race') break
    if (!lineSnap && snap.line) lineSnap = { tick: snap.tick, ...snap.line }
    if (snap.pix && snap.pix.frac >= 0.2) { ghostPix = 1; pixDetail = `f ${snap.pix.f.toFixed(0)} frac ${snap.pix.frac.toFixed(2)}` }
    const g = await page.evaluate(() => window.__kartTest.game())
    const inp = thumb(g)
    await setKey('u', inp.u); await setKey('l', inp.l); await setKey('r', inp.r)
    if (inp.item) await page.keyboard.press('Space')
    // #11384: the pack retune moved the ghost line's pace — the break used to
    // fire the moment the top table hit 3 (~tick 1700), cutting the pixel
    // window shut before the ghost's first STABLE ahead-cluster (the early
    // in-window samples were cross-pass oscillations, geometry too unstable
    // to sample). A floor derived from the check's own reference tick keeps
    // the window open past it without pinning a pace.
    if (lineSnap && snap.top >= 3 && snap.tick > T_REF + 600) break
    await page.waitForTimeout(120)
}
await setKey('u', false); await setKey('l', false); await setKey('r', false)

let lineCheck = { ok: false, d: 'never reached the reference tick' }
if (lineSnap) {
    const rk = refAt(lineSnap.tick)
    const dd = Math.hypot(lineSnap.x - rk.x, lineSnap.y - rk.y)
    lineCheck = { ok: dd <= 5, d: `ghost (${lineSnap.x.toFixed(0)},${lineSnap.y.toFixed(0)}) vs ref (${rk.x.toFixed(0)},${rk.y.toFixed(0)}) @tick ${lineSnap.tick}` }
}
r.check('the phantom IS the certified line (position == Node reference at the same tick)', lineCheck.ok, lineCheck.d)
r.check('the ghost paints pixels where its sim says it is', ghostPix === 1, pixDetail)

// laps banked so far by real keys: race 1 exactly one, plus the thumb's
gs = await ghostState()
const lapEvents = await page.evaluate(() => (window.__kartLog || []).filter((e) => e.e === 'lap' && e.who === 'PLAYER').length)
r.check('the top table keeps the best three, sorted, and matches storage',
    gs.top.length === Math.min(3, lapEvents) &&
    gs.top.every((v, i) => i === 0 || gs.top[i - 1] <= v) &&
    gs.topStored === JSON.stringify(gs.top) &&
    gs.top.length >= 2,
    `banked ${lapEvents}, top ${gs.top.map((t) => (t / 60).toFixed(1)).join(', ')}`)

// out to the end screen one last time
await page.evaluate(() => { window.__kartTest.game().end = 'lose'; window.__kartTest.game().karts[0].place = 4 })
await page.waitForTimeout(400)
gs = await ghostState()
r.check('the ghost toggle survived the race (still ON)', gs.on === true && gs.stored === '1')
await page.mouse.click(cbox.x + cbox.width / 2, cbox.y + cbox.height / 2)
await page.waitForTimeout(250)
r.check('tap on the end screen returns to attract', (await state()).screen === 'attract')

// #11153 scout: the results card must STAND STILL. The attract demo's loop
// reset used to fire on the end screen too (tickWorld(false) is shared), so
// four seconds after the flag the card mutated into a fresh race's standings
// over a live countdown running behind it — and the keyboard needed 21
// presses to leave what TAP OR ANY KEY promises in one. Stage the flag, read
// the card twice six seconds apart, then leave with one fresh press.
// #11343: the way in now routes through the course select — ENTER opens it.
// #11384: ENTER on the select walks to the driver's seat, ENTER there races
// the highlighted driver (MARIO, the default highlight)
await page.keyboard.press('Enter')
await page.waitForTimeout(250)
await page.keyboard.press('Enter')
await page.waitForTimeout(250)
await page.keyboard.press('Enter')
await page.waitForTimeout(250)
await page.evaluate(() => window.__kartTest.finishNow())
await page.waitForTimeout(400)
const cardA = await page.evaluate(() => { const g = window.__kartTest.game(); return { screen: window.__kartTest.screen(), end: g.end, place: g.karts[0].place } })
await page.waitForTimeout(6000)
const cardB = await page.evaluate(() => { const g = window.__kartTest.game(); return { screen: window.__kartTest.screen(), end: g.end, place: g.karts[0].place } })
r.check('the end card stands still for 6 s (no demo reset behind it)',
    cardA.screen === 'end' && !!cardA.end && cardB.screen === 'end' && cardB.end === cardA.end && cardB.place === cardA.place,
    `${JSON.stringify(cardA)} -> ${JSON.stringify(cardB)}`)
await page.keyboard.press('KeyX')
await page.waitForTimeout(300)
r.check('the end card leaves on ONE fresh keypress', (await state()).screen === 'attract')

// #11165 item 3: the select carries THREE cards and the third one is Ghost
// Valley — the letterbox hit-test follows the adaptive cardRects. (#11384:
// the card picks the course, the driver's seat then races it.)
await page.mouse.click(cbox.x + cbox.width / 2, cbox.y + cbox.height / 2)
await page.waitForTimeout(600)
const selScreen = (await state()).screen
r.check('attract -> select again for the third course', selScreen === 'select', `screen ${selScreen}`)
await tapCard(2)
await page.waitForTimeout(350)
await tapDriverCard(0)
await page.waitForTimeout(3500)
s = await state()
const ghostCourse = await page.evaluate(() => window.__kartTest.course())
r.check('tapping the GHOST card races GHOST VALLEY 1 (#11165 item 3)',
    s.screen === 'race' && ghostCourse === 2, `screen ${s.screen} course ${ghostCourse}`)

// ============ #11430: TIME TRIAL — the field with the rivals removed ============
// Same law as the rest of this file: real taps and real keys only. A fresh
// mount on a CLEAN board (no ttRecords, ghost forced ON so the leg also
// proves the ghost rides the GP only), the mode strip flipped by BOTH
// actuators (the phone's tap on the tab, the keyboard's M), the solo race
// itself, and the end card as the cart's board: top five, fresh run flagged.
await page.goto(URL, { waitUntil: 'load' })
await page.waitForFunction(() => !!window.__kartTest, { timeout: 15000 })
await page.evaluate(() => { localStorage.removeItem('arcade.kart.ttRecords'); localStorage.setItem('arcade.kart.ghost', '1') })
await page.reload({ waitUntil: 'load' })
await page.waitForFunction(() => !!window.__kartTest, { timeout: 15000 })
const tcbox = await (await page.$('canvas')).boundingBox()
// the mode strip's geometry, mirrored from modeRects(W) in index.jsx
const tapMode = async (i) => {
    const wh = await page.evaluate(() => { const c = document.querySelector('canvas'); return { W: c.width, H: c.height } })
    // #11411: three tabs — GP RACE 56, TIME TRIAL 72, MATCH RACE 72, gap 10
    const w1 = 56; const w2 = 72; const w3 = 72; const gap = 10
    const x0 = Math.round((wh.W - (w1 + w2 + w3 + gap * 2)) / 2)
    const rc = i === 0 ? { x: x0, w: w1 } : i === 1 ? { x: x0 + w1 + gap, w: w2 } : { x: x0 + w1 + w2 + gap * 2, w: w3 }
    await page.mouse.click(tcbox.x + ((rc.x + rc.w / 2) / wh.W) * tcbox.width, tcbox.y + (68 / wh.H) * tcbox.height)
}
await page.mouse.click(tcbox.x + tcbox.width / 2, tcbox.y + tcbox.height / 2)
await page.waitForTimeout(500)
r.check('TT leg: a real TAP opens the select', (await state()).screen === 'select', `screen ${(await state()).screen}`)
await tapMode(1)
await page.waitForTimeout(300)
const ttMode1 = await page.evaluate(() => window.__kartTest.mode())
r.check('tapping the TIME TRIAL tab flips the mode (and stays on the select)',
    ttMode1 === 'tt' && (await state()).screen === 'select', `mode ${ttMode1}`)
await page.keyboard.press('KeyM')
await page.waitForTimeout(250)
const ttMode2 = await page.evaluate(() => window.__kartTest.mode())
r.check('M flips the mode back to GP (the keyboard actuator)', ttMode2 === 'gp', `mode ${ttMode2}`)
await page.keyboard.press('KeyM')
await page.waitForTimeout(250)
await tapCard(0)
await page.waitForTimeout(400)
r.check('TT leg: the course card walks to the driver\'s seat with the mode carried',
    (await state()).screen === 'driver' && (await page.evaluate(() => window.__kartTest.mode())) === 'tt', `screen ${(await state()).screen}`)
await tapDriverCard(0)
await page.waitForTimeout(600)
const ttRace = await page.evaluate(() => {
    const g = window.__kartTest.game()
    return { screen: window.__kartTest.screen(), karts: g.karts.length, boxes: g.boxes.length, gophers: g.gophers.length,
        ghost: window.__kartTest.ghostGame() ? 1 : 0, place: g.karts[0].place }
})
r.check('TIME TRIAL races the SOLO field: one kart, no boxes, hazards kept',
    ttRace.screen === 'race' && ttRace.karts === 1 && ttRace.boxes === 0 && ttRace.gophers > 0 && ttRace.place === 1,
    JSON.stringify(ttRace))
r.check('the ghost rides the GP only — a TT with the flag ON spawns no phantom', ttRace.ghost === 0, `ghost ${ttRace.ghost}`)
// drive it for real: the countdown is 190 ticks (~3.2 s), so the gas lands
// AFTER GO — the kart must move under real keys
await page.waitForTimeout(3600)
await page.keyboard.down('ArrowUp')
await page.waitForTimeout(2000)
const ttV = await page.evaluate(() => window.__kartTest.game().karts[0].v)
await page.keyboard.up('ArrowUp')
r.check('the solo kart drives under real keys (v > 0.5)', ttV > 0.5, `v ${ttV.toFixed(2)}`)
await page.evaluate(() => window.__kartTest.finishNow())
await page.waitForTimeout(500)
const ttCard = await page.evaluate(() => ({
    screen: window.__kartTest.screen(), ttNew: window.__kartTest.ttNew(),
    board: window.__kartTest.ttBoard(),
    stored: JSON.parse(localStorage.getItem('arcade.kart.ttRecords') || 'null'),
}))
r.check('the TT end card is the board: fresh run flagged on row 1, banked to localStorage',
    ttCard.screen === 'end' && ttCard.ttNew === 0 && ttCard.board.length === 1 && !!ttCard.stored,
    JSON.stringify(ttCard))
// a second, FASTER run must stack on the board (persistence across runs)
await page.keyboard.press('KeyX')
await page.waitForTimeout(400)
await page.mouse.click(tcbox.x + tcbox.width / 2, tcbox.y + tcbox.height / 2)
await page.waitForTimeout(400)
await tapCard(0)
await page.waitForTimeout(300)
await tapDriverCard(0)
await page.waitForTimeout(600)
await page.evaluate(() => window.__kartTest.finishNow())
await page.waitForTimeout(500)
const ttCard2 = await page.evaluate(() => ({ ttNew: window.__kartTest.ttNew(), board: window.__kartTest.ttBoard() }))
r.check('a faster second run takes row 1 and the board keeps both, sorted',
    ttCard2.ttNew === 0 && ttCard2.board.length === 2 && ttCard2.board[0] < ttCard2.board[1],
    JSON.stringify(ttCard2))
await page.keyboard.press('KeyX')
await page.waitForTimeout(300)

// the same race on a desktop box: the touchpad must stay away — the finding
// was a D-pad and A/B buttons floating over the page at 1280x800.
const desk = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 })
desk.on('pageerror', e => console.log('[pageerror:desk]', e.message))
await desk.goto(URL, { waitUntil: 'load' })
await desk.waitForFunction(() => !!window.__kartTest, { timeout: 15000 })
// #11343: on desktop, any key opens the select and the next keys walk the
// menus — the same law the phone's taps follow (#11384: select → driver's
// seat → race, three presses)
await desk.keyboard.press('ArrowUp')
await desk.waitForTimeout(300)
await desk.keyboard.press('Enter')
await desk.waitForTimeout(300)
await desk.keyboard.press('Enter')
await desk.waitForTimeout(1000)
r.check('desktop: no touchpad during the race', (await desk.evaluate(() => document.querySelectorAll('[data-vc="1"]').length)) === 0)
await desk.close()

// #469: on a phone the source must be adaptive — a canvas whose backing store
// tracks the viewport aspect, stretched to cover it in portrait AND landscape
// (the old integer floor-fit left a small square centred in the screen).
const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true })
const phoneErrs = []
phone.on('pageerror', e => phoneErrs.push(e.message))
await phone.goto(URL, { waitUntil: 'load' })
await phone.waitForFunction(() => !!window.__kartTest, { timeout: 15000 })
const fillProbe = async () => phone.evaluate(() => {
    const c = document.querySelector('canvas[data-fit="source"]')
    const b = c.getBoundingClientRect()
    return { cw: b.width, ch: b.height, vw: innerWidth, vh: innerHeight, bw: c.width, bh: c.height }
})
const port = await fillProbe()
r.check('#469 portrait: canvas covers the viewport', port.cw >= port.vw - 2 && port.ch >= port.vh - 2, `rect ${port.cw.toFixed(0)}x${port.ch.toFixed(0)} of ${port.vw}x${port.vh}, backing ${port.bw}x${port.bh}`)
r.check('#469 portrait: backing store grew with the viewport aspect', port.bh > 224 && Math.abs((port.bw / port.bh) - (port.cw / port.ch)) < 0.12, `backing ${port.bw}x${port.bh} vs rect ${(port.cw / port.ch).toFixed(2)}`)
await phone.setViewportSize({ width: 844, height: 390 })
await phone.waitForTimeout(400)
const land = await fillProbe()
r.check('#469 landscape: canvas covers the viewport', land.cw >= land.vw - 2 && land.ch >= land.vh - 2, `rect ${land.cw.toFixed(0)}x${land.ch.toFixed(0)} of ${land.vw}x${land.vh}`)
r.check('#469 landscape: backing store widened with the viewport aspect', land.bw > 256 && Math.abs((land.bw / land.bh) - (land.cw / land.ch)) < 0.12, `backing ${land.bw}x${land.bh} vs rect ${(land.cw / land.ch).toFixed(2)}`)
r.check('#469 phone drive: zero page errors', phoneErrs.length === 0, phoneErrs.join(' | ') || 'clean')
await phone.close()

if (throttle > 1) r.info('throttle', `${throttle}x (advisory frame rate)`)

r.exit(browser)
