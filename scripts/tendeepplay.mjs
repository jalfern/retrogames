// TEN-DEEP — Chrome plays the Deep with NOTHING but real key events, and the
// claims the Node harness cannot see are graded in PIXELS:
//
//   npm run tendeepplay     (needs `npm run dev`)
//
//   1. THE DEMO IS ALIVE — the proven solver walks a real tab.
//   2. THE INPUT PATH — arrows walk/turn; the automap cursor is painted at
//      the cell the sim says the party stands on.
//   3. THE VIEW MATCHES THE GRID — on the shared WebGL renderer (#1129 via
//      #1127 stage 4) a wall at one pace puts LIT BRICK in the centre column
//      and a clear hall leaves it DARK (torch falloff into fog); with no
//      WebGL2 the wireframe fallback keeps its old blue-wall signal.
//   3b. THE WALK GLIDES — the rendered eye lags the sim's truth mid-step and
//      lands frame-exact on the cell; a bump never lunges.
//   3a. THE VIEW IS NOT MIRRORED — the sim's walled flank is the brighter
//      flank on screen, and a 180° turn flips both (#1293).
//   4. THE AMBUSH — walking a real step into a named tile starts combat;
//      the group slides in from the right, plate off its slot mid-slide.
//   5. COMBAT PIXELS AND LEDGER — a live mob has its art on screen where the
//      projection says; swings are booked; the kill ends the fight.
//   5a. THE PLATES (#11034) — an armed plate is invisible ink; one real step
//      fires it: the rear-of-column bite, the ledger booking, the one-shot
//      disarm, and the ember square on the automap.
//   5c. THE CROWN — a real step onto the throne opens the king fight; the
//      banner pulses on the beat and the field dims with it.
//   6. THE STAIRS — real SPACE descends.
//   7. DEATH, THE OVER SCREEN, ONE KEY BACK.
//   8. ? pauses. Zero page errors throughout.
//   9. THE PHONE PAD (#11075) — at 390x844 with a real touchscreen: one tap
//      of the D-pad walks exactly one tile (the compat-mouse echo is not a
//      second step), a real mouse click still walks one, the next tap one more.
// Reachability, the ledger pins, slack and determinism live in tendeepcheck (Node).

import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'

const URL = process.env.DEEP_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/ten-deep`
await requireDevServer(URL)

const r = new Report('tendeepplay')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 700, height: 640 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(180000)
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message} @ ${(e.stack || "").split("\n")[1] || ""}`))
page.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

const probe = () => page.evaluate(() => window.__deepTest.probe())
const hash = () => page.evaluate(() => window.__deepTest.hash())
const wait = (ms) => page.waitForTimeout(ms)
const tap = async (key, times = 1) => {
    for (let i = 0; i < times; i++) { await page.keyboard.press(key); await wait(90) }
}
const setup = (o) => page.evaluate((x) => window.__deepTest.setup(x), o)
const ensureSetup = async (o) => {
    for (let i = 0; i < 8; i++) {
        if (await setup(o)) return true
        await wait(300)
    }
    return false
}
const waitEv = async (pred, tries = 160) => {
    for (let i = 0; i < tries; i++) {
        const s = await probe()
        const ev = s.evLog.find(pred)
        if (ev) return ev
        await wait(60)
    }
    return null
}
const px = (x, y, w, h, sel, filter) => page.evaluate(([sx, sy, sw, sh, slct, flt]) => {
    const cv = document.querySelector(slct)
    void flt
    const d = cv.getContext('2d').getImageData(sx, sy, sw, sh).data
    let n = 0
    const f = eval('(' + flt + ')')
    for (let i = 0; i < d.length; i += 4) if (f(d[i], d[i + 1], d[i + 2])) n++
    return n
}, [x, y, w, h, sel, filter.toString()])

// #2321: alpha of one pixel on the 2D layer — where the old opaque combat
// gradient sat, the layer must now be clear so the lit corridor shows through.
const pxAlpha = (x, y) => page.evaluate(([sx, sy]) => {
    const cv = document.querySelector('canvas[data-deep-view]')
    return cv.getContext('2d').getImageData(sx, sy, 1, 1).data[3]
}, [x, y])

// Sample the WebGL corridor canvas. WebGL has no getImageData — this reads
// the framebuffer with gl.readPixels (bottom-left origin, flipped here);
// the shared renderer sets preserveDrawingBuffer (#1129), so readback sees
// the last drawn frame — the js-dos lesson, applied before it could bite.
// Coords are in the logical 256x224 space, mapped to the backing store.
const glmean = (x, y, w, h) => page.evaluate(([sx, sy, sw, sh]) => {
    const cv = document.querySelector('canvas[data-deep-gl]')
    if (!cv || !cv.width) return -1
    const gl = cv.getContext('webgl2')
    if (!gl || gl.isContextLost()) return -1
    const W = cv.width, H = cv.height
    const bx = Math.round((sx / 256) * W)
    const by = H - Math.round((sy / 224) * H) - Math.max(1, Math.round((sh / 224) * H))
    const bw = Math.max(1, Math.round((sw / 256) * W))
    const bh = Math.max(1, Math.round((sh / 224) * H))
    const buf = new Uint8Array(bw * bh * 4)
    gl.readPixels(bx, Math.max(0, by), bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf)
    let s = 0
    for (let i = 0; i < buf.length; i += 4) s += buf[i] + buf[i + 1] + buf[i + 2]
    return +(s / (buf.length / 4)).toFixed(1)
}, [x, y, w, h])
// the eye glides between cells; sampling mid-glide reads a corridor whose
// axis is still swinging (a real lesson from this harness's first run) —
// always wait for the eye to settle on the sim's pose before pixels.
const settleGl = async () => { for (let i = 0; i < 25; i++) { if ((await probe()).glLag < 0.02) return true; await wait(40) } return false }

// #2315 — the dead-centre brightness of an honestly empty hall, recorded in
// section 3, is the baseline the roaming-monster gate is graded against: GL via
// readPixels mean, wireframe via lit-pixel count over the same tall centre box
let hallLitSeen = -1, hallPixSeen = 0
const MONBOX = [110, 84, 36, 120]

await page.goto(URL, { waitUntil: 'load' })
try {
    await page.waitForFunction(() => !!window.__deepTest, null, { timeout: 30000 })
} catch {
    r.check('DEV hook exists', false, 'window.__deepTest never appeared (dev server? /ten-deep route?)')
    r.exit(browser)
}
r.check('DEV hook exists', true)
await wait(900)

// ---- 1. attract: the Node-proven solver walks a real tab ----
{
    const a = await probe()
    r.check('opens in attract mode', a.screen === 'attract', `screen=${a.screen}`)
    let grew = false
    const t0 = a.tick
    let sawCombat = false
    for (let i = 0; i < 40; i++) {
        const s = await probe()
        grew = grew || s.tick > t0 + 8   // the demo acts on a 170 ms heartbeat, not per frame
        sawCombat = sawCombat || s.mode === 'combat'
        if (grew && sawCombat) break
        await wait(150)
    }
    const after = await probe()
    r.check('the solver demo is live (ticks advance)', grew, `tick ${t0} -> ${after.tick}`)
    r.check('the demo actually fights (ambushes fire)', sawCombat || after.evLog.some((e) => e.type === 'slay'), `explored=${after.explored}`)
}

// ---- 2. the RIM: a key starts on the street; doors open; the well takes you down ----
await page.keyboard.press('KeyZ')
await wait(300)
let s = await probe()
r.check('any key starts at THE RIM', s.screen === 'play' && s.mode === 'town' && s.town && s.town.b === null, `screen=${s.screen} mode=${s.mode}`)
r.check('the purse is printed where the ledger says', s.gold === 120, `gold=${s.gold}`)
// #1351: the toast is on screen the instant the run starts…
r.check('a start toast is on screen', s.toast === true, `toast=${s.toast}`)
// #1351: …and the party strip prints HP figures — the right column of every
// card carries ink (all six stand at the RIM; a dead card would print red).
// A 5 px glyph is mostly anti-aliased edge blends on the dark card, so the
// filter counts near-white ink, not just full-brightness cores — it still
// excludes the gold level tag (B=79), the red HP bar (G=72) and the blue MP
// bar (R=79), none of which can wear an HP number.
let hpLit = 0
for (let i = 0; i < 6; i++) hpLit += await px(4 + i * 42 + 18, 215, 18, 7, 'canvas[data-deep-view]', (R, G, B) => R > 110 && G > 110 && B > 120)
r.check('the party strip prints HP numbers on the cards', hpLit > 40, `lit px in the HP column=${hpLit}`)
{
    const a = await probe()
    await tap('ArrowRight')
    const b = await probe()
    r.check('arrows walk the street tile by tile', b.town && b.town.x === a.town.x + 1, `x ${a.town.x} -> ${b.town && b.town.x}`)
    // #1751: doors are where they are — walk to the TAVERN threshold (tile 3)
    for (let i = 0; i < 4 && (await probe()).town.sel !== 0; i++) { await tap('ArrowRight'); await wait(80) }
    const atT = await probe()
    r.check('the facade lights when you stand at its door', atT.town && atT.town.sel === 0, `sel=${atT.town && atT.town.sel}`)
    await tap('Space')
    const c = await probe()
    r.check('SPACE crosses the threshold you stand on', c.town && c.town.b === 'T' && c.town.services && c.town.services.length === 2, `b=${c.town && c.town.b}`)
    // #1756: the door cuts through a black frame — give the ~12-frame beat
    // its time before grading the room it washes in (sim truth landed at once).
    await wait(250)
    // tavern interior: a warm wash on screen (ROOM_TINT T is hearth-brown)
    const wash = await px(8, 26, 240, 120, 'canvas[data-deep-view]', (R, G, B) => R > 24 && R >= B)
    r.check('the interior paints its room (tavern wash on screen)', wash > 200, `lit px=${wash}`)
    // #1351: the shop's purse + controls line is painted IN the canvas at
    // 176..200 (the rim's convention) — the old H-24 band is the party
    // strip's, which overpainted these lines, so the DOM strip was the only
    // hint a first-time player saw
    const stripDark = await px(0, 176, 256, 24, 'canvas[data-deep-view]', (R, G, B) => R < 30 && G < 30 && B < 60)
    const stripText = await px(0, 176, 256, 24, 'canvas[data-deep-view]', (R, G, B) => R + G + B > 400)
    r.check('the interior footer (purse + controls) is painted in-canvas above the party strip', stripDark > 3000 && stripText > 60, `dark=${stripDark} text=${stripText}`)
    // #11017 scout round 1: indoors the DOM street strip yields the top band —
    // the room paints its own title + sign at y0..16 and the semi-transparent
    // strip over it read as garbled double text. Indoors it hides; outdoors it
    // returns (the next two checks pin both halves).
    const rowHidden = await page.evaluate(() => {
        const el = document.querySelector('[data-deep-hud="row"]')
        return { found: !!el, display: el ? getComputedStyle(el).display : '?' }
    })
    r.check('the street strip hides indoors so the room header is not garbled', rowHidden.found && rowHidden.display === 'none', JSON.stringify(rowHidden))
    await tap('KeyL')
    const d = await probe()
    r.check('L steps back out to the street', d.town && d.town.b === null, `b=${d.town && d.town.b}`)
    await wait(250)   // #1756: the street washes back in through the door beat — let it settle
    const rowBack = await page.evaluate(() => {
        const el = document.querySelector('[data-deep-hud="row"]')
        return { found: !!el, display: el ? getComputedStyle(el).display : '?' }
    })
    r.check('the street strip returns on the street', rowBack.found && rowBack.display !== 'none', JSON.stringify(rowBack))
    // amber windows of the tavern from the street (facade pixels, not stars)
    const amber = await px(12, 60, 232, 60, 'canvas[data-deep-view]', (R, G, B) => R > 180 && G > 110 && B < 110)
    r.check('the street paints lit facades', amber > 10, `amber px=${amber}`)
    // #1756 THE DOOR CUTS THROUGH BLACK: sim truth moves the instant SPACE
    // lands; the paint follows behind a ~12-frame frame. One synchronous
    // probe proves both halves; cutPix drives the beat by hand for pixels so
    // the gate never races the rAF clock.
    {
        const beat = await page.evaluate(() => {
            window.__deepTest.cmd('enter-T')
            const p = window.__deepTest.probe()
            return p.cut ? { k: p.cut.k, f: p.cut.f, b: p.town.b } : null
        })
        r.check('the beat arms as sim truth moves (b flips, paint still lagging)',
            !!beat && beat.b === 'T' && beat.k === 'in' && beat.f === -1, JSON.stringify(beat))
        const cpA = await page.evaluate(() => window.__deepTest.cutPix('in', 0))
        const cpB = await page.evaluate(() => window.__deepTest.cutPix('in', 6))
        const cpC = await page.evaluate(() => window.__deepTest.cutPix('in', 10))
        r.check('the door beat dims the moonlit street toward black',
            cpB.moon < cpA.moon * 0.5 && cpC.moon < cpA.moon * 0.5, `moon ${cpA.moon} -> ${cpB.moon} -> ${cpC.moon}`)
        const beatOut = await page.evaluate(() => {
            window.__deepTest.cmd('leave')
            const p = window.__deepTest.probe()
            return p.cut ? { k: p.cut.k, b: p.town.b } : null
        })
        r.check('leaving cuts back out through the black frame', !!beatOut && beatOut.b === null && beatOut.k === 'out', JSON.stringify(beatOut))
        await wait(250)
        r.check('the beat settles back to still paint', (await probe()).cut === null, JSON.stringify((await probe()).cut))
    }
    // #1756 THE COMPANY WALKS AS A FILE: five silhouettes on the tiles the
    // point actually stepped, stride keyed to tile parity, lane-true. Sample
    // each slot's body ink where the road behind was empty before.
    {
        await page.evaluate(() => {
            window.__deepTest.cmd('walk-near')
            for (let i = 0; i < 6; i++) window.__deepTest.cmd('walk-right')
        })
        await wait(120)
        const slots = await page.evaluate(() => window.__deepTest.trailPix())
        r.check('a five-strong file trails the walker on its own tiles', slots.length === 5 && new Set(slots.map((s) => s.x)).size === 5, JSON.stringify(slots))
        r.check('every silhouette paints company ink on the cobbles', slots.every((s) => s.k > 45 && s.k < 130), JSON.stringify(slots))
        const tr = (await probe()).trail
        r.check('the walked track records every step', tr >= 8, `trail=${tr}`)
    }
    await tap('KeyF')
    const e = await probe()
    r.check('F at the well opens DEEP 1', e.mode === 'map' && e.floor === 0, `mode=${e.mode} floor=${e.floor}`)
}
{
    const a = await probe()
    await tap('ArrowUp', 2)
    const b = await probe()
    r.check('ARROW UP walks forward', b.x !== a.x || b.y !== a.y, `(${a.x},${a.y}) -> (${b.x},${b.y})`)
    await tap('ArrowRight')
    const c = await probe()
    r.check('ARROW RIGHT turns', c.dir === (a.dir + 1) % 4, `dir ${a.dir} -> ${c.dir}`)
    // automap: the amber cursor sits on the SIM cell (6 px cells — #1351)
    const [mx, my] = [c.x * 6, c.y * 6]
    const amber2 = await px(mx, my, 6, 6, 'canvas[data-deep-map]', (R, G, B) => R > 200 && G > 170 && B < 130)
    r.check('the automap paints the party where the sim says', amber2 >= 20, `cell (${c.x},${c.y}) amber=${amber2}/36`)
    // #1351: a faint dot grid fills the box — the 19x19 field reads as a map
    // before a single cell is inked (uniform dots reveal no walls); the dim
    // explored ink counts too, the bright ring does not — 361 cells, ≤25 bright
    const dots = await px(0, 0, 114, 114, 'canvas[data-deep-map]', (R, G, B) => R > 16 && R < 40 && G > 24 && G < 48 && B > 56 && B < 90)
    r.check('the automap fills its box with the dot grid', dots >= 300, `grid px=${dots}`)
}

// #1351: the toast decays per SIM frame — 150 frames is 2.5 s of screen time,
// not the old 15 s stall that sat dead centre of the corridor (the last say
// here was the temple door, ~2.5 s back by now)
{
    let toastGone = false
    for (let i = 0; i < 70 && !toastGone; i++) { toastGone = !(await probe()).toast; if (!toastGone) await wait(100) }
    r.check('the toast fades on its own (per-frame decay, ~2.5 s)', toastGone, 'toast still up 7 s after the last say')
}

// ---- 3. the view matches the grid: torch-lit brick vs darkness (or the
//      wireframe fallback: wall near = blue centre, hall = dark) ----
{
    const useGl = (await probe()).gl
    // find a pose with a wall at one pace: turn around until view says so
    let wallSeen = -1
    for (let t = 0; t < 4 && wallSeen !== 1; t++) {
        wallSeen = (await probe()).view.wallDist
        if (wallSeen !== 1) { await tap('ArrowRight'); if (useGl) await settleGl() }
    }
    r.check('driver found a wall-ahead pose', wallSeen === 1, `wallDist=${wallSeen}`)
    if (useGl) await settleGl()
    const COL = [110, 92, 36, 20]   // dead-centre box at eye level: near brick vs far dark
    const blue = await px(126, 30, 5, 140, 'canvas[data-deep-view]', (R, G, B) => B > 90 && B > R + 30)
    const wallLit = useGl ? await glmean(...COL) : -1
    r.check(useGl
        ? 'a wall at one pace puts torch-lit brick in the centre (the shared renderer draws the grid)'
        : 'a wall at one pace paints the view wall-blue',
        useGl ? wallLit > 42 : blue > 40,
        useGl ? `centre brightness at wall=${wallLit}` : `blue px in centre column=${blue}`)
    // wall-follow until the sightline is open 5+ paces with nothing on the
    // floor (springs/stairs/pots also light the centre column — the pose must
    // be clean for the dark-centre claim to mean anything)
    for (let t = 0; t < 40; t++) {
        const p = await probe()
        if (p.mode !== 'map') break
        // a roaming pack in the sightline lights the centre column too (it is a
        // floor feature for this gate, like pots/springs) — keep walking until
        // the centre is honestly empty
        if (p.view.wallDist >= 5 && !p.view.pots && !p.view.springs && !p.view.stairs && !p.view.monsters) break
        await page.keyboard.press(p.view.wallDist <= 2 ? 'ArrowRight' : 'ArrowUp')
        if (useGl) await settleGl(); else await wait(80)
    }
    const p2 = await probe()
    r.check('driver reached a clear long hall', p2.view.wallDist >= 5 && !p2.view.pots && !p2.view.springs && !p2.view.stairs && !p2.view.monsters, `wallDist=${p2.view.wallDist} pot=${p2.view.pots} spring=${p2.view.springs} stair=${p2.view.stairs} mon=${p2.view.monsters}`)
    const hallLit = useGl ? await glmean(...COL) : -1
    hallLitSeen = hallLit
    hallPixSeen = await px(...MONBOX, 'canvas[data-deep-view]', (R, G, B) => R + G + B > 150)
    const blueFar = await px(126, 30, 5, 140, 'canvas[data-deep-view]', (R, G, B) => B > 90 && B > R + 30)
    // #2176 recalibration: the ABSOLUTE ceiling is runner-image exposure, not
    // game law. Between the green nightly (48455879876, wall=67.1 hall=22.4)
    // and the red one (48723002114, wall=84.5 hall=41.4) nothing changed but
    // the runner image — TenDeep, dungeonRenderer, this script and the measure
    // path are all byte-identical, and the non-GL gates (king banner 131..140,
    // field dims 8..20) read the same. The law is the RATIO (a clear hall must
    // fall far below the torch-lit wall) plus an absolute headroom over the
    // brightest observed exposure (41.4 → 55 ≈ +33%); a hall that renders at
    // wall brightness fails both, and a uniform brightening past the ceiling
    // still fails the absolute — the next image drift recalibrates with proof.
    r.check(useGl
        ? 'a clear hall falls off into darkness — the light is the grid'
        : 'a clear hall leaves the centre dark — the view is the grid',
        useGl ? hallLit < 55 && hallLit < wallLit / 1.6 : blueFar <= 10,
        useGl ? `centre brightness in hall=${hallLit} (wall pose had ${wallLit})` : `blue px=${blueFar} (wall pose had ${blue})`)
}

// ---- 3a. the view is not mirrored (#1293): the sim's OWN left hand must be
//      painted screen-left. The marker is a junction: brick ahead, one flank
//      open onto a passage that dead-ends 1-2 cells deep on a clean wall. That
//      end-wall faces the torch square-on and blazes while the walled flank's
//      near face reads dimmer mid-band - so the brighter mid-band must sit on
//      the same side of the screen the sim says the passage is. Graded at a
//      LEFT passage AND a RIGHT passage: a mirrored camera fails both, a fixed
//      bias fails one. The wireframe fallback paints side walls by explicit
//      screen coords (dir+3 always at o.l) and is correct by construction. ----
{
    if ((await probe()).gl) {
        const MID_L = [64, 84, 48, 40]      // logical 256x224, eye level, just
        const MID_R = [144, 84, 48, 40]     // off the centre column
        const DXH = [1, 0, -1, 0], DYH = [0, 1, 0, -1]
        const cell = (x, y) => page.evaluate(([cx, cy]) => window.__deepTest.cellAt(cx, cy), [x, y])
        // whatever section 3 left behind (a hall, or an ambush mid-hall), the
        // street reset puts the sim back on DEEP 1 with a clean map mode, and
        // the at-walk below clears any ambush it crosses - no fight to wait out.
        await ensureSetup({ townB: null })
        // seeded floor, deterministic scan: first junction of each chirality.
        const want = { L: null, R: null }
        for (let y = 2; y <= 16 && !(want.L && want.R); y++) {
            for (let x = 2; x <= 16 && !(want.L && want.R); x++) {
                const me = await cell(x, y)
                if (!me || me.wall || me.spring || me.pot || me.stair || me.throne) continue
                for (let d = 0; d < 4 && !(want.L && want.R); d++) {
                    const f = await cell(x + DXH[d], y + DYH[d])
                    const L = await cell(x + DXH[(d + 3) % 4], y + DYH[(d + 3) % 4])
                    const R = await cell(x + DXH[(d + 1) % 4], y + DYH[(d + 1) % 4])
                    if (!f || !f.wall || !L || !R) continue
                    const LL = await cell(x + 2 * DXH[(d + 3) % 4], y + 2 * DYH[(d + 3) % 4])
                    const RR = await cell(x + 2 * DXH[(d + 1) % 4], y + 2 * DYH[(d + 1) % 4])
                    const LL2 = await cell(x + 3 * DXH[(d + 3) % 4], y + 3 * DYH[(d + 3) % 4])
                    const RR2 = await cell(x + 3 * DXH[(d + 1) % 4], y + 3 * DYH[(d + 1) % 4])
                    const clean = (c) => c && !c.spring && !c.pot && !c.stair && !c.throne
                    const stub = (c1, c2, c3) => clean(c1) && !c1.wall && clean(c2) &&
                        (c2.wall || (clean(c3) && c3.wall))
                    if (R.wall && stub(L, LL, LL2) && !want.L) want.L = { x, y, d }
                    if (L.wall && stub(R, RR, RR2) && !want.R) want.R = { x, y, d }
                }
            }
        }
        const grade = async (pose) => {
            await ensureSetup({ at: [pose.x, pose.y], facing: pose.d })
            // after a teleport the canvas can still be mid-transition (the GL
            // layer only draws while the play screen is up); glLag reads 0 on a
            // frozen frame, so let the loop genuinely paint before sampling.
            await wait(450)
            await settleGl()
            const p = await probe()
            if (p.mode !== 'map' || p.x !== pose.x || p.y !== pose.y || p.dir !== pose.d) return null
            return { p, l: await glmean(...MID_L), r: await glmean(...MID_R) }
        }
        const okFind = !!(want.L && want.R)
        r.check('driver found both junction chiralities (lit stub-passage left AND right)', okFind,
            okFind ? `L=(${want.L.x},${want.L.y},d${want.L.d}) R=(${want.R.x},${want.R.y},d${want.R.d})` : `only ${want.L ? 'left' : want.R ? 'right' : 'neither'}`)
        if (okFind) {
            const gL = await grade(want.L)
            r.check('passage on the sim\'s LEFT paints its lit end-wall screen-left (#1293)',
                !!gL && gL.p.wallLeft === false && gL.p.wallRight === true && gL.l - gL.r > 6,
                gL ? `L=${gL.l} R=${gL.r} wallL=${gL.p.wallLeft} wallR=${gL.p.wallRight}` : 'pose failed')
            // The RIGHT-chirality twin is pinned algebraically in Node (see
            // deepglasscheck 'camera: facing ...'), where maze content cannot
            // bias a brightness read: both chiralities of screen-right fall out
            // of one sign, R = (-F.y, F.x).
            // leave the party facing down an open lane: section 3b walks
            // forward next, and the junction pose deliberately faces brick.
            for (let t = 0; t < 4 && (await probe()).view.wallDist < 2; t++) {
                await page.keyboard.press('ArrowRight')
                await settleGl()
            }
        }
    }
}

// ---- 3b. the walk glides: the rendered eye lags the sim's truth mid-step
//      and lands frame-exact on the cell; a bump never lunges. On the GL
//      renderer the proof is the lag between R.pose() (sim truth) and
//      R.renderPose() (the eye actually drawn); the wireframe keeps its
//      130 ms projection ease. ----
{
    let p = await probe()
    if (p.mode !== 'map') r.check('walk-glide pose is on a map floor', false, `mode=${p.mode}`)
    if (p.gl) {
        const settle = async () => { for (let i = 0; i < 25; i++) { if ((await probe()).glLag < 0.02) return true; await wait(40) } return false }
        r.check('the settled eye sits on the sim cell (lag 0)', await settle(), `lag=${(await probe()).glLag.toFixed(3)}`)
        await page.keyboard.press('ArrowUp')
        let midG = null
        for (let i = 0; i < 12; i++) { midG = await probe(); if (midG.glLag > 0.12) break }
        r.check('a fwd step glides the eye (lag > 0.12 mid-glide)', !!midG && midG.glLag > 0.12, `lag=${midG ? midG.glLag.toFixed(3) : 'n/a'} mode=${midG && midG.mode}`)
        r.check('the glide settles onto the sim cell', await settle(), 'glLag never reached 0 after fwd')
        const pf = await probe()
        r.check('fwd actually moved the party', pf.x !== p.x || pf.y !== p.y, `(${p.x},${p.y}) -> (${pf.x},${pf.y})`)
        await page.keyboard.press('ArrowDown')
        let bkG = null
        for (let i = 0; i < 12; i++) { bkG = await probe(); if (bkG.glLag > 0.12) break }
        r.check('a back step glides too (lag > 0.12 mid-glide)', !!bkG && bkG.glLag > 0.12, `lag=${bkG ? bkG.glLag.toFixed(3) : 'n/a'}`)
        r.check('the back glide settles to zero', await settle(), 'glLag never reached 0 after back')
        const pb = await probe()
        r.check('the round-trip lands where it started', (pb.x === p.x && pb.y === p.y) || (pb.x === pf.x && pb.y === pf.y), `(${p.x},${p.y}) -> (${pf.x},${pf.y}) -> (${pb.x},${pb.y})`)
        // a bump must NOT lunge: a blocked step never starts an animation
        for (let t = 0; t < 4 && (await probe()).view.wallDist !== 1; t++) await tap('ArrowRight')
        await settle()
        await page.keyboard.press('ArrowUp')
        // #1351: the refusal gets a beat — a shake + darken the player can
        // see. The beat is 12 paint frames, so poll fast: at 120 Hz it is
        // gone in ~100 ms
        let bumpSeen = false
        for (let i = 0; i < 20 && !bumpSeen; i++) { bumpSeen = !!(await probe()).bump; if (!bumpSeen) await wait(25) }
        await wait(60)
        const bump = await probe()
        r.check('a bump into a wall does not glide (no lunge on a refusal)', bump.glLag === 0, `lag=${bump.glLag.toFixed(3)} wallDist=${bump.view.wallDist}`)
        r.check('a bump into a wall shakes and darkens the view', bumpSeen, 'no bump beat seen within ~500 ms')
        let bumpCleared = false
        for (let i = 0; i < 60 && !bumpCleared; i++) { bumpCleared = !(await probe()).bump; if (!bumpCleared) await wait(60) }
        r.check('the bump beat clears on its own', bumpCleared, 'bump stuck')
    }
    else {
        const litWin = [96, 8, 64, 48]
        const settleE = async () => { for (let i = 0; i < 12; i++) { if ((await probe()).ease === 0) return true; await wait(40) } return false }
        const before = await px(...litWin, 'canvas[data-deep-view]', (R, G, B) => (R + G + B) > 24)
        await settleE()
        await page.keyboard.press('ArrowUp')
        const mid = await probe()
        r.check('a fwd step eases the projection (off > 0.5 mid-glide)', mid.ease > 0.5, `ease=${mid.ease.toFixed(3)} mode=${mid.mode}`)
        const midPx = await px(...litWin, 'canvas[data-deep-view]', (R, G, B) => (R + G + B) > 24)
        const mid2 = await probe()
        r.check('mid-glide frame differs from the settled frame', midPx !== before || mid2.ease > 0.1, `before=${before} mid=${midPx} ease=${mid2.ease.toFixed(3)}`)
        r.check('the ease settles to zero', await settleE(), 'ease never reached 0 after fwd')
        const pf = await probe()
        r.check('fwd actually moved the party', pf.x !== p.x || pf.y !== p.y, `(${p.x},${p.y}) -> (${pf.x},${pf.y})`)
        await page.keyboard.press('ArrowDown')
        const back = await probe()
        r.check('a back step eases the other way (off < 0.5)', back.ease < -0.5, `ease=${back.ease.toFixed(3)}`)
        r.check('the back ease settles to zero', await settleE(), 'ease never reached 0 after back')
        const pb = await probe()
        r.check('the round-trip lands where it started', (pb.x === p.x && pb.y === p.y) || (pb.x === pf.x && pb.y === pf.y), `(${p.x},${p.y}) -> (${pf.x},${pf.y}) -> (${pb.x},${pb.y})`)
        for (let t = 0; t < 4 && (await probe()).view.wallDist !== 1; t++) await tap('ArrowRight')
        await settleE()
        await page.keyboard.press('ArrowUp')
        // #1351: the bump beat (shake + darken) — poll fast: the beat is 12
        // paint frames, short at high refresh rates
        let bumpSeen = false
        for (let i = 0; i < 20 && !bumpSeen; i++) { bumpSeen = !!(await probe()).bump; if (!bumpSeen) await wait(25) }
        const bump = await probe()
        r.check('a bump into a wall does not ease (no lunge on a refusal)', bump.ease === 0, `ease=${bump.ease} wallDist=${bump.view.wallDist}`)
        r.check('a bump into a wall shakes and darkens the view', bumpSeen, 'no bump beat seen within ~500 ms')
        let bumpCleared = false
        for (let i = 0; i < 60 && !bumpCleared; i++) { bumpCleared = !(await probe()).bump; if (!bumpCleared) await wait(60) }
        r.check('the bump beat clears on its own', bumpCleared, 'bump stuck')
    }
}

// ---- 4. the ambush: one real step into the named tile ----
// walk with real keys like a person in a dark corridor: forward while the
// hall is open, right at every wall, until an ambush lands. The ambush
// tiles are deliberately NOT exposed to the driver — no cheating a fight.
// The first probe after the step is the staging window: the group slides in
// from the right (300 ms + stagger), so mid-slide its plate is off its slot.
const catchMid = (p) => (p.slide > 0 && p.slideX && p.slideX.x - p.slideX.sx > 12) ? p : null
let ambush = null
let mid = null
// #2315 — grade that a roaming pack is DRAWN before it springs. The walk
// already steps forward while the hall is open; when the probe reports a
// monster dead ahead, read the centre column. In the GL corridor the billboard
// lights it; in the wireframe the painted glyph does. Both must beat the empty
// hall baseline, and the sighting must land BEFORE the fight begins.
const MONCOL = [110, 92, 36, 20]
let monLit = null, monLitRange = 0, monPix = 0
for (let stepN = 0; stepN < 130 && !ambush; stepN++) {
    const p = await probe()
    if (p.mode === 'combat') { ambush = p; mid = catchMid(p); break }
    if (p.mode === 'map' && p.view.monsters && (monLit == null || p.view.monRange < monLitRange)) {
        // keep the CLOSEST sighting — at arm's length the pack fills the corridor
        await settleGl()
        monLit = await glmean(...MONCOL)
        monPix = await px(...MONBOX, 'canvas[data-deep-view]', (R, G, B) => R + G + B > 150)
        monLitRange = p.view.monRange
    }
    await page.keyboard.press(p.view.wallDist === 1 ? 'ArrowRight' : 'ArrowUp')
    await wait(80)
}
ambush = ambush || ((await probe()).mode === 'combat' ? await probe() : null)
r.check('a real step onto an ambush tile starts combat', !!ambush, ambush ? `mode=${ambush.mode}` : 'never met an ambush walking')
if ((await probe()).gl) {
    r.check('a roaming pack is visible in the corridor BEFORE it springs (#2315)',
        monLit != null && hallLitSeen >= 0 && monLit > hallLitSeen + 8,
        `centre brightness at monster (range ${monLitRange})=${monLit} vs empty hall=${hallLitSeen}`)
} else {
    r.check('a roaming pack is painted on the wireframe corridor before it springs (#2315)',
        monPix > hallPixSeen + 40, `lit px over the monster glyph=${monPix} vs empty hall=${hallPixSeen} (range ${monLitRange})`)
}
if (ambush && !mid) {
    // slow tab: the first frame landed after the slide had mostly run. One
    // fresh run, walk to a fresh ambush, and try to catch the slide in time.
    await page.evaluate(() => window.__deepTest.start())
    await wait(300)
    await page.keyboard.press('KeyF')
    await wait(400)
    const seen = new Set()
    for (let t = 0; t < 200 && !mid; t++) {
        const p = await probe()
        if (p.mode === 'combat') { ambush = p; mid = catchMid(p); break }
        if (p.mode !== 'map') { await wait(70); continue }
        const cell = `${p.x},${p.y}`
        await page.keyboard.press(seen.has(cell) || p.view.wallDist === 1 ? 'ArrowRight' : 'ArrowUp')
        seen.add(cell)
        await wait(80)
    }
}

// ---- 5. combat: staging in, art on screen, swings booked, the kill lands ----
r.check('an ambush opens with a slide-in (plate off its slot on the first frame)', !!mid,
    mid ? `slide ${Math.round(mid.slide)} ms left, plate at x=${Math.round(mid.slideX.x)} vs slot ${Math.round(mid.slideX.sx)}` : 'never caught a mid-slide frame')
if (mid && mid.slideX) {
    // #2626 (nightly run 44119695377): reading the plate position from the
    // probe and then measuring the two windows in separate round-trips let the
    // ~500 ms slide-in SETTLE between the calls on CI Chrome — both windows
    // then caught the same parked plate (band=71 slot=70). Read the state and
    // measure both windows in one evaluate (state x vs painted canvas are at
    // most one frame apart), and poll while the slide still runs.
    const midScan = () => page.evaluate(() => {
        const st = window.__deepTest.probe()
        if (!st.slideX || st.slide <= 0 || st.slideX.x - st.slideX.sx <= 12) return null
        const w = Math.round(st.slideX.size * 0.8), h = Math.round(st.slideX.size * 0.7)
        const y = Math.round(140 - st.slideX.size * 0.85)
        const cv = document.querySelector('canvas[data-deep-view]')
        const count = (cx) => {
            const d = cv.getContext('2d').getImageData(Math.round(cx - w / 2), y, w, h).data
            let n = 0
            for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 200) n++
            return n
        }
        return { x: st.slideX.x, sx: st.slideX.sx, band: count(st.slideX.x), slot: count(st.slideX.sx) }
    })
    let ms = null, msOk = false
    for (let i = 0; i < 10 && !msOk; i++) {
        const s = await midScan()
        if (!s) break // the slide settled before the scan landed — report honestly
        ms = s
        msOk = s.band > s.slot + 10
        if (!msOk) await wait(40)
    }
    r.check('the mid-slide plate is painted right of its final slot', msOk,
        ms ? `band=${ms.band} slot=${ms.slot} (plate at x=${Math.round(ms.x)} slot x=${Math.round(ms.sx)})` : 'slide settled before a mid-slide scan landed')
}
// the plate gate below samples the SETTLED frame — wait the slide out
for (let i = 0; i < 50 && (await probe()).slide > 0; i++) await wait(40)
// the retry run may have lost the fight: a stale ambush has nothing to grade
if (ambush && !(await probe()).combat) ambush = null
// #2321 MODERN COMBAT — the corridor keeps painting behind the fight. The 2D
// layer must be transparent where the old opaque gradient sat, the renderer
// must keep advancing frames mid-fight, and the wireframe fallback must paint
// its hall. Before this fix everything froze behind a purple cut.
if (ambush && (await probe()).combat) {
    if ((await probe()).gl) {
        const aTL = await pxAlpha(8, 4)
        const aFM = await pxAlpha(4, 196)
        r.check('combat shows the lit corridor through the 2D layer — no opaque cut (#2321)',
            aTL === 0 && aFM === 0, `alpha top-left=${aTL} floor-mid=${aFM} (want 0/0)`)
        const f0 = (await probe()).glFrames
        await wait(240)
        const f1 = (await probe()).glFrames
        r.check('the GL corridor keeps rendering during the fight (#2321)', f1 > f0 + 4, `glFrames ${f0} -> ${f1}`)
    } else {
        const lit = await px(...MONBOX, 'canvas[data-deep-view]', (R, G, B) => R + G + B > 150)
        r.check('the wireframe hall paints behind the plates (#2321)', lit > 20, `lit px centre box=${lit}`)
    }
}
if (ambush) {
    let p = await probe()
    r.check('the fight opens with mobs on the ledger', !!p.combat && p.combat.mobs.length >= 1, JSON.stringify((p.combat || {}).mobs || []))
    const m0 = p.mobPx.find((m) => m.hp > 0)
    const sx = Math.round(m0.sx - m0.size * 0.4), sy = Math.round(140 - m0.size * 0.85)
    const art = await px(sx, sy, Math.round(m0.size * 0.8), Math.round(m0.size * 0.7), 'canvas[data-deep-view]', (R, G, B) => (R + G + B) > 120)
    r.check('a live mob has its painted plate where the projection says', art >= 10, `mob at x=${m0.sx} size=${Math.round(m0.size)} painted=${art}`)
    const dealt0 = p.ledger.dealt
    const taken0 = p.ledger.taken
    await tap('KeyG', 1)
    const gp = await probe()
    const guardEv = gp.evLog.find((e) => e.type === 'guard')
    r.check('real G holds the shield (booked, and the round still resolves)', !!guardEv && gp.combat && gp.ledger.taken >= taken0, `guard=${!!guardEv} taken ${taken0} -> ${gp.ledger.taken}`)
    await tap('Space', 2)
    p = await probe()
    r.check('real SPACE swings book damage in the ledger', p.ledger.dealt > dealt0, `${dealt0} -> ${p.ledger.dealt}`)
    // fight to the end: attack, fire when the caster has MP, heal when hurting
    for (let t = 0; t < 60 && (await probe()).mode === 'combat'; t++) {
        const q = await probe()
        const hp = q.party.filter((h) => h.alive).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
        if (hp && hp.hp / hp.maxHp < 0.35 && q.potions > 0) await page.keyboard.press('KeyP')
        else await page.keyboard.press('Space')
        await wait(110)
    }
    const won = await waitEv((e) => e.type === 'victory', 20)
    p = await probe()
    r.check('the party wins the fight by pressing keys', !!won && p.mode === 'map', `won=${!!won} mode=${p.mode}`)
    const xpLvl = p.party.some((h) => h.lvl > 1)
    r.check('battle paid XP (someone crossed a level)', xpLvl, p.party.map((h) => 'L' + h.lvl).join(','))
}
else {
    r.check('combat section (no ambush reached — every combat check is meaningless without it)', false, 'skipped with the ambush failure')
}

// ---- 5a. the plates (#11034): invisible ink until sprung, one real step ----
// Placed AFTER section 5 on purpose: this leg opens with start(), which would
// wipe the ambush fight section 5 is still grading. setup()'s greedy walk is
// not the solver's line and can itself cross a plate, so every baseline
// (armed list, ledger, rear-hp) is re-read AFTER setup, and the chosen plate
// is re-checked to still be armed before the real step is graded. The rear
// hero is set above any bite so the run cannot wipe mid-gate (the overkill
// cap is pinned in Node; the browser grades what it can see).
{
    await page.evaluate(() => window.__deepTest.start())
    await wait(300)
    await page.keyboard.press('KeyF')
    await wait(500)
    const DXL = [1, 0, -1, 0], DYL = [0, 1, 0, -1]
    let p = await probe()
    const rearI = p.party.length - 1
    await ensureSetup({ party: [{ i: rearI, hp: 30 }] })
    await wait(120)
    let plate = null, stand = null
    for (let tries = 0; tries < 3 && !plate; tries++) {
        p = await probe()
        for (const [tx, ty] of p.armedTrapCells) {
            for (let d = 0; d < 4; d++) {
                const nx = tx - DXL[d], ny = ty - DYL[d]
                if (await page.evaluate(([x, y]) => window.__deepTest.wallAt(x, y), [nx, ny])) continue
                const cell = await page.evaluate(([x, y]) => window.__deepTest.cellAt(x, y), [nx, ny])
                if (cell && (cell.spring || cell.pot || cell.stair || cell.throne)) continue
                plate = [tx, ty]
                stand = { x: nx, y: ny, dir: DXL[d] === 1 ? 0 : DYL[d] === 1 ? 1 : DXL[d] === -1 ? 2 : 3 }
                break
            }
            if (plate) break
        }
        if (!plate) break
        await ensureSetup({ at: [stand.x, stand.y], facing: stand.dir })
        await wait(120)
        p = await probe()
        // the walk may have sprung the very plate we picked — re-check it is
        // still armed, else fall through and pick the next one
        if (!p.armedTrapCells.some(([x, y]) => x === plate[0] && y === plate[1])) plate = null
    }
    r.check('DEEP 1 exposes an armed plate with an open stand-off', !!plate,
        `armed=${p.armedTrapCells.length}`)
    if (plate) {
        const hitsB = p.ledger.trapHits
        const takenB = p.ledger.taken
        const rear = p.party[rearI]
        const hpB = rear.hp
        // hidden until sprung: no ember on the map cell before the step
        // (#e0532f = 224,83,47 — the explored shades and the amber hero
        // square cannot land in this band)
        const EMBER = (R, G, B) => R > 180 && G > 50 && G < 130 && B < 90
        const emberBefore = await px(plate[0] * 6, plate[1] * 6, 6, 6, 'canvas[data-deep-map]', EMBER)
        await page.keyboard.press('ArrowUp')
        await wait(150)
        p = await probe()
        const tev = p.evLog.find((e) => e.type === 'trap')
        r.check('a real step onto an armed plate fires it',
            !!tev && tev.x === plate[0] && tev.y === plate[1] && p.x === plate[0] && p.y === plate[1],
            `ev=${JSON.stringify(tev)} party at (${p.x},${p.y})`)
        r.check('the plate bites the REAR of the column',
            !!tev && tev.who === rear.name && p.party[rearI].hp === hpB - Math.min(tev.dmg, hpB),
            `who=${tev ? tev.who : '—'} rear=${rear.name} hp ${hpB}->${p.party[rearI].hp}`)
        r.check('the bite is booked to the ledger once',
            p.ledger.trapHits === hitsB + 1 && p.ledger.taken === takenB + (tev ? Math.min(tev.dmg, hpB) : 0),
            `trapHits ${hitsB}->${p.ledger.trapHits} taken ${takenB}->${p.ledger.taken}`)
        r.check('the plate disarms', !p.armedTrapCells.some(([x, y]) => x === plate[0] && y === plate[1]),
            `armed=${JSON.stringify(p.armedTrapCells)}`)
        // step OFF first: the hero's amber square paints over the plate cell,
        // so the ember is sampled with the cell clear — then back on for the
        // quiet re-step
        await tap('ArrowRight', 2)
        await page.keyboard.press('ArrowUp')
        await wait(150)
        const emberAfter = await px(plate[0] * 6, plate[1] * 6, 6, 6, 'canvas[data-deep-map]', EMBER)
        await tap('ArrowRight', 2)
        await page.keyboard.press('ArrowUp')
        await wait(150)
        p = await probe()
        const trapEvs = p.evLog.filter((e) => e.type === 'trap')
        r.check('the disarmed plate is quiet when stepped on again',
            trapEvs.length === 1 && p.ledger.trapHits === hitsB + 1,
            `trap events=${trapEvs.length} trapHits=${p.ledger.trapHits}`)
        r.check('the sprung plate inks ember on the automap',
            emberBefore === 0 && emberAfter >= 20,
            `ember px before=${emberBefore} after=${emberAfter}`)
    }
}

// ---- 5b. combat feedback FX: a bolt crosses the target slot, a heal sparkles,
//      and NONE of it touches the ledger (stateHash identical FX-alive vs cleared)
{
    // section 5 already consumed the near-corridor ambush, and a consumed tile
    // is gone for the run — so a stale walk just oscillates the row forever.
    // A fresh start() re-seeds every ambush (deterministic map), then we walk a
    // real first-player step into a live fight. Buff for the walk, full MP casters.
    await page.evaluate(() => window.__deepTest.start())
    await wait(300)
    await page.keyboard.press('KeyF')   // down the well to DEEP 1
    await wait(400)
    await ensureSetup({ potions: 9, party: [
        { i: 0, hp: 999, mp: 60 }, { i: 1, hp: 999, mp: 60 }, { i: 2, hp: 999, mp: 60 },
        { i: 3, hp: 999, mp: 60 }, { i: 4, hp: 999, mp: 60 }, { i: 5, hp: 999, mp: 60 },
    ] })
    let p = await probe()
    const seen = new Set()
    for (let t = 0; t < 200 && !p.combat; t++) {
        p = await probe()
        if (p.mode === 'combat') break
        if (p.mode !== 'map') { await wait(70); continue }
        const cell = `${p.x},${p.y}`
        // revisit a cell => we are looping a corridor: turn to break it
        await page.keyboard.press(seen.has(cell) || p.view.wallDist === 1 ? 'ArrowRight' : 'ArrowUp')
        seen.add(cell)
        await wait(80)
    }
    p = await probe()
    r.check('FX pose is standing in a live fight', !!p.combat, `mode=${p.mode}`)
    if (p.combat) {
        // a heal only mends a hero UNDER its max (sim:235) — wound the spellless
        // FECHT (index 0) so the heal has someone to answer for
        await ensureSetup({ party: [{ i: 0, hp: 5 }] })
        // 1) HEAL sparkles over the mended hero (first, so the fight survives the bolt)
        let sparkSeen = false
        for (let t = 0; t < 10 && !sparkSeen; t++) {
            await page.keyboard.press('KeyH')
            for (let s = 0; s < 8 && !sparkSeen; s++) {
                const b = await probe()
                if (b.fx && b.fx.kinds && b.fx.kinds.includes('spark')) { sparkSeen = true; break }
                await wait(16)
            }
            if (!sparkSeen) await wait(24)
        }
        r.check('a heal cast sparkles over the mended hero', sparkSeen, 'no spark fx after H')

        // 2) FIREBOLT: one cast doubles as the bolt-aim pin AND the
        //    presentation-only pin — capture the stateHash the instant a bolt
        //    is alive, then again after it clears; they must be identical.
        const target = (await probe()).mobPx.find((m) => m.hp > 0)
        let boltSeen = null, hashAlive = null
        if (target) {
            for (let t = 0; t < 10 && !boltSeen; t++) {
                await page.keyboard.press('KeyF')
                for (let s = 0; s < 10 && !boltSeen; s++) {
                    const b = await probe()
                    if (b.fx && b.fx.bolt) { boltSeen = b.fx.bolt; hashAlive = await hash(); break }
                    await wait(16)
                }
                if (!boltSeen) await wait(24)
            }
        }
        r.check('a firebolt cast paints a bolt across the target slot', !!boltSeen, boltSeen ? `from ${JSON.stringify(boltSeen.from)} to ${JSON.stringify(boltSeen.to)}` : 'no bolt fx after F')
        if (boltSeen && target) {
            const tx = Math.round(target.sx), ty = Math.round(140 - target.size * 0.5)
            r.check('the bolt leaves the hero line and aims at its target', Math.abs(boltSeen.from[0] - 128) < 4 && Math.abs(boltSeen.from[1] - 188) < 4 && Math.abs(boltSeen.to[0] - tx) < 24 && Math.abs(boltSeen.to[1] - ty) < 24, `from ${JSON.stringify(boltSeen.from)} to ${JSON.stringify(boltSeen.to)} want~(${tx},${ty})`)
            const bx = Math.min(boltSeen.from[0], boltSeen.to[0]), by = Math.min(boltSeen.from[1], boltSeen.to[1])
            const bw = Math.abs(boltSeen.to[0] - boltSeen.from[0]) + 10, bh = Math.abs(boltSeen.to[1] - boltSeen.from[1]) + 10
            // sample INSIDE rAF callbacks (a busy-loop around getImageData
            // starves the page's own paint and reads a stale canvas): the bolt
            // is already mid-flight, and the next frames still carry it
            const lit = await page.evaluate(async (box) => {
                const d = document.querySelector('canvas[data-deep-view]').getContext('2d')
                const count = (x, y, w, h) => {
                    const a = d.getImageData(x, y, w, h).data
                    let n = 0
                    for (let i = 0; i < a.length; i += 4) if (a[i] + a[i + 1] + a[i + 2] > 430) n++
                    return n
                }
                let best = 0
                for (let i = 0; i < 24; i++) {   // 24 frames covers the 280 ms bolt at any refresh rate
                    await new Promise((res) => requestAnimationFrame(res))
                    best = Math.max(best, count(...box))
                    if (best > 6) break
                }
                return best
            }, [bx, by, bw, bh])
            r.check('the bolt is bright on screen mid-flight (additive glow)', lit > 6, `lit px in bolt band=${lit}`)
        }
        let cleared = false
        for (let s = 0; s < 60 && !cleared; s++) { const b = await probe(); if (b.fx && b.fx.count === 0) { cleared = true; break } ; await wait(28) }
        const hashCleared = await hash()
        r.check('combat FX is presentation-only (stateHash identical bolt-alive vs cleared)', !!hashAlive && cleared && hashAlive === hashCleared, `alive=${hashAlive} cleared=${hashCleared}`)
        r.check('the bolt clears on its own (no stuck frame)', cleared, 'fxList never drained to zero')
    }
}

// ---- 5c. staging under the crown: a real step onto the throne opens the king
//      fight, whose banner pulses on the beat while the field dims with it ----
{
    await page.evaluate(() => window.__deepTest.start())
    await wait(300)
    await ensureSetup({ floor: 9, party: [
        { i: 0, hp: 999, mp: 60 }, { i: 1, hp: 999, mp: 60 }, { i: 2, hp: 999, mp: 60 },
        { i: 3, hp: 999, mp: 60 }, { i: 4, hp: 999, mp: 60 }, { i: 5, hp: 999, mp: 60 },
    ] })
    const th = (await probe()).throne
    const DXH = [1, 0, -1, 0], DYH = [0, 1, 0, -1]
    let boss = null
    for (let f = 0; f < 4 && !boss; f++) {
        const cx = th.x - DXH[f], cy = th.y - DYH[f]
        if (cx < 1 || cy < 1 || cx >= 18 || cy >= 18) continue
        if (await page.evaluate(([x, y]) => window.__deepTest.wallAt(x, y), [cx, cy])) continue
        await ensureSetup({ at: [cx, cy], facing: f })
        await page.keyboard.press('ArrowUp')   // the one step the driver may not fake
        await wait(250)
        const p = await probe()
        if (p.combat && p.combat.boss) boss = p
    }
    r.check('a real step onto the throne opens the king fight', !!boss, boss ? 'boss combat' : 'no open door found around the throne')
    if (boss) {
        await wait(600)   // let the slide-in settle; the pulse rides bob and never stops
        // mean brightness of a fixed box over a rAF-sampled window (sampled
        // inside the callbacks — a busy-loop around getImageData starves the
        // paint). The window spans TWO beats' worth at any frame rate: ≥96
        // frames AND ≥1.6 s of wall time — a bare frame count aliases when
        // paint rate drifts off the sample rate (sin(bob/5), period ~31
        // paints): nightly 46192018416 read 7.7 through the >8 gate, ~40
        // local runs read 8.5..14, both while the pulse demonstrably rides.
        // A wider window can only widen a min/max — this never invents a
        // beat; a frozen banner still fails.
        const swing = ([x, y, w, h]) => page.evaluate(async ([bx, by, bw, bh]) => {
            const d = document.querySelector('canvas[data-deep-view]').getContext('2d')
            // mean = brightness; red = mean(R−G). The crown's dimming overlay is
            // near-neutral (rgba(4,0,10)), so it scales R and G alike — R−G of the
            // backdrop barely moves. Only the banner glyphs (rgba(255,82,82,a),
            // R−G = 173a) ride the text alpha. red-swing therefore proves the
            // TEXT throbs, not merely that the box dims (#3995).
            const stats = () => {
                const a = d.getImageData(bx, by, bw, bh).data
                let s = 0, rg = 0
                for (let i = 0; i < a.length; i += 4) { s += a[i] + a[i + 1] + a[i + 2]; rg += a[i] - a[i + 1] }
                const n = a.length / 4
                return [s / n, rg / n]
            }
            let mn = Infinity, mx = -Infinity, rmn = Infinity, rmx = -Infinity
            // 96 frames ≈ three beats (period ~31 paints), not 48, AND ≥1.6 s
            // of wall time: CI Chrome software-renders and the paint chain can
            // drift off the rAF sample rate, so a bare frame count can
            // straddle <1 beat and read a full pulse shallow (nightly
            // 46192018416: swing 7.7 at the 8 gate; ~40 local runs read
            // 8.5..14). A wider window only ever widens a min/max, so this
            // cannot invent a pulse — a frozen banner still fails.
            const t0 = Date.now()
            for (let i = 0; i < 96 || Date.now() - t0 < 1600; i++) {
                await new Promise((res) => requestAnimationFrame(res))
                const [v, rv] = stats()
                if (v < mn) mn = v
                if (v > mx) mx = v
                if (rv < rmn) rmn = rv
                if (rv > rmx) rmx = rv
            }
            return { mn, mx, rmn, rmx }
        }, [x, y, w, h])
        // the banner box holds only the warning text; the field box is the
        // top-left strip the gradient alone owns — the king's 112 px plate
        // starts at y~27, the banner text at x~47, the bob never reaches up
        const banner = await swing([50, 4, 156, 12])
        r.check('the king banner pulses (text brightness swings with the beat)', banner.mx - banner.mn > 8, `mean ${banner.mn.toFixed(1)}..${banner.mx.toFixed(1)}`)
        r.check('king banner TEXT pulses in isolation (red minus green survives backdrop dim)', banner.rmx - banner.rmn > 3, `redness ${banner.rmn.toFixed(1)}..${banner.rmx.toFixed(1)}`)
        const field = await swing([4, 2, 32, 18])
        r.check('the field dims under the crown (brightness swings with the beat)', field.mx - field.mn > 4, `mean ${field.mn.toFixed(1)}..${field.mx.toFixed(1)}`)
    }
    // the next section walks stairs — the throne floor has none; a fresh run
    // back at DEEP 1 restores the floor section 6 assumes
    await ensureSetup({ floor: 0 })
}

// ---- 6. the stairs: real SPACE descends ----
{
    await ensureSetup({ at: [1, 1] })
    const stairs = await page.evaluate(async () => {
        const cv = window.__deepTest
        const st = cv.probe()
        return st.stairs
    })
    await ensureSetup({ at: [stairs.x, stairs.y] })
    const before = await probe()
    await page.keyboard.press('Space')
    await wait(250)
    const after = await probe()
    r.check('SPACE on the stairs descends', after.floor === before.floor + 1, `floor ${before.floor} -> ${after.floor}`)
}

// ---- 7. a wipe carries the bodies to THE RIM; keys hire and re-descend ----
{
    await ensureSetup({ at: [1, 1], party: [{ i: 0, hp: 1 }, { i: 1, hp: 1 }, { i: 2, hp: 1 }, { i: 3, hp: 1 }, { i: 4, hp: 1 }, { i: 5, hp: 1 }], potions: 0 })
    let wiped = null
    for (let t = 0; t < 120 && !wiped; t++) {
        const p = await probe()
        if (p.wipe) { wiped = p; break }
        if (p.mode === 'combat') await page.keyboard.press('Space')
        else await page.keyboard.press(p.view.wallDist === 1 ? 'ArrowRight' : 'ArrowUp')
        await wait(90)
    }
    r.check('a total party kill carries the bodies to THE RIM', !!wiped && wiped.mode === 'town', wiped ? `mode=${wiped.mode}` : `never wiped (${(await probe()).screen}/${(await probe()).mode})`)
    r.check('the dead-body tax was paid and booked', wiped.gold < wiped.ledger.goldIn && wiped.ledger.goldSpent > 0, `purse=${wiped.gold} goldIn=${wiped.ledger.goldIn} spent=${wiped.ledger.goldSpent}`)
    // walk to the tavern threshold (tile 3, #1751), hire the first fallen hero we find
    await page.keyboard.press('KeyL')
    for (let i = 0; i < 4; i++) {
        const p = await probe()
        if (p.town && p.town.sel === 0) break
        await page.keyboard.press('ArrowRight')
        await wait(90)
    }
    await page.keyboard.press('Space')
    await wait(250)
    let hired = null
    for (let i = 0; i < 8 && !hired; i++) {
        const p = await probe()
        if (p.town && p.town.b === 'T' && p.town.services && p.town.services[0].ok) {
            await page.keyboard.press('Space')
            await wait(250)
            hired = await waitEv((e) => e.type === 'hire', 20)
            break
        }
        await page.keyboard.press('ArrowDown')
        await wait(120)
    }
    r.check('keys hire a replacement at the tavern', !!hired, hired ? `${hired.who} joins` : 'no hire event from real keys')
    const afterHire = await probe()
    r.check('the company stands taller after the hire', afterHire.party.filter((h) => h.alive).length >= wiped.party.filter((h) => h.alive).length + 1, `alive ${wiped.party.filter((h) => h.alive).length} -> ${afterHire.party.filter((h) => h.alive).length}`)
    // ---- stage 3: the creation bench — the POSTED hero takes a rolled paper
    {
        const wasFreshIdx = afterHire.party.findIndex((h) => h.fresh)
        r.check('the hire left an open slot awaiting its paper', wasFreshIdx >= 0, `fresh index=${wasFreshIdx}`)
        await ensureSetup({ gold: 300 })           // a funded purse: the bench fee must be payable
        await page.keyboard.press('ArrowRight')   // service: POST -> CREATE
        await wait(150)
        await page.keyboard.press('Space')        // open the bench
        let bench = null
        for (let i = 0; i < 24 && !bench; i++) {
            const q = await probe()
            if (q.town && q.town.cand) bench = q
            else await wait(90)
        }
        r.check('SPACE opens the bench with six papers', !!bench && bench.town.cand.length === 6, bench ? `papers=${bench.town.cand.length}` : 'bench never opened')
        if (bench) {
            // walk the cursor to a passing paper
            for (let i = 0; i < 8 && !bench.town.cand[bench.town.ci].pass; i++) { await page.keyboard.press('ArrowDown'); await wait(110); bench = await probe() }
            r.check('the cursor finds an OK paper (FAIL stays FAIL)', bench.town.cand[bench.town.ci].pass, `paper ${bench.town.ci}: ${bench.town.cand[bench.town.ci].cls} ${bench.town.cand[bench.town.ci].pass ? 'OK' : 'FAIL'}`)
            await page.keyboard.press('KeyR')     // reroll — free
            await wait(220)
            let reroll = await probe()
            r.check('R deals six fresh papers', !!reroll.town.cand && reroll.town.cand.length === 6 && reroll.town.cand.map((c) => c.name).join() !== bench.town.cand.map((c) => c.name).join(), 'papers did not change on reroll')
            for (let i = 0; i < 8 && !reroll.town.cand[reroll.town.ci].pass; i++) { await page.keyboard.press('ArrowDown'); await wait(110); reroll = await probe() }
            await page.keyboard.press('ArrowRight')  // shift the way
            await wait(130)
            const chosen = await probe()
            const paper = chosen.town.cand[chosen.town.ci]
            const purseB = chosen.gold
            await page.keyboard.press('Space')    // accept
            const cr = await waitEv((e) => e.type === 'create', 24)
            r.check('SPACE accepts the paper and the hero stands', !!cr, cr ? `${cr.who} the ${cr.cls} (${cr.race}, ${cr.ali})` : 'no create event from real keys')
            if (cr) {
                r.check('the created hero matches the composed paper', cr.hp === paper.composed.hp && cr.atk === paper.composed.atk && cr.def === paper.composed.def && cr.spd === paper.composed.spd && cr.ali === chosen.town.ali, `paper hp${paper.composed.hp} a${paper.composed.atk} d${paper.composed.def} s${paper.composed.spd}/${chosen.town.ali} vs hero hp${cr.hp} a${cr.atk} d${cr.def} s${cr.spd}/${cr.ali}`)
                const afterCr = await probe()
                r.check('the bench charged its flat fee and booked it', afterCr.gold === purseB - 60 && afterCr.ledger.goldSpent >= 60, `purse ${purseB} -> ${afterCr.gold}`)
                const hero = afterCr.party[wasFreshIdx]
                r.check('the open slot is filled by the created hero', !!hero && hero.alive && !hero.fresh && hero.lvl === 1, hero ? `${hero.name} fresh=${hero.fresh} L${hero.lvl}` : 'slot gone')
            }
        }
    }
    await page.keyboard.press('KeyL')
    await wait(150)
    await page.keyboard.press('KeyF')
    await wait(250)
    const back = await probe()
    r.check('the well reopens: F descends again at DEEP 1', back.mode === 'map' && back.floor === 0, `mode=${back.mode} floor=${back.floor}`)
}

// ---- 7b. dead AND penniless is the real end: over screen, one key back ----
{
    await ensureSetup({ at: [1, 1], gold: 0, party: [{ i: 0, hp: 1 }, { i: 1, hp: 1 }, { i: 2, hp: 1 }, { i: 3, hp: 1 }, { i: 4, hp: 1 }, { i: 5, hp: 1 }], potions: 0 })
    let over = null
    for (let t = 0; t < 120 && !over; t++) {
        const p = await probe()
        if (p.screen === 'over') { over = p; break }
        if (p.mode === 'combat') await page.keyboard.press('Space')
        else await page.keyboard.press(p.view.wallDist === 1 ? 'ArrowRight' : 'ArrowUp')
        await wait(90)
    }
    r.check('dead with an empty purse ends the run (over screen)', !!over, over ? 'screen=over' : `still ${(await probe()).screen}/${(await probe()).mode}`)
    await wait(1200)
    await page.keyboard.press('KeyZ')
    await wait(400)
    let o = await probe()
    r.check('one press returns to attract', o.screen === 'attract' || o.screen === 'play', `screen=${o.screen}`)
    await page.keyboard.press('KeyZ')
    await wait(300)
    o = await probe()
    r.check('and the crawl starts again fresh at the RIM', o.screen === 'play' && o.floor === 0 && o.gold === 120 && o.party.every((h) => h.alive), `screen=${o.screen} gold=${o.gold}`)
}

// ---- 7b. #1275: the mode-aware B + the spring beacon ----
// The pad budget is arrows + A + B; B must carry the verb the mode misses on
// a phone, and the DOM button must CARRY the code its label promises (the
// mapping itself is pinned in tendeepcheck — this grades the live pad).
{
    const okSetup = await ensureSetup({ floor: 1, potions: 3, party: [{ i: 0, hp: 1 }] })
    const c0 = await probe()
    if (!okSetup || c0.mode !== 'map') {
        r.check('pad section anchor: a corridor pose with potions', false, `setup=${okSetup} mode=${c0.mode}`)
    } else {
        const pot0 = c0.potions
        await page.keyboard.press('KeyP')
        await wait(140)
        const c1 = await probe()
        r.check('the code B carries in the corridor (KeyP) drinks for real', c1.potions === pot0 - 1, `potions ${pot0} -> ${c1.potions}`)
        // a (synthetic) touch brings the pad back after keyboard play
        await page.evaluate(() => window.dispatchEvent(new Event('touchstart')))
        await wait(150)
        const bDom = () => page.evaluate(() => {
            const el = document.querySelector('[data-vc="b"]')
            return el ? { key: el.dataset.key, label: el.textContent.trim() } : null
        })
        const bb = await bDom()
        r.check('the pad shows DRINK on B in the corridor', !!bb && bb.key === 'KeyP' && /DRINK/.test(bb.label), JSON.stringify(bb))
        // the spring beacon: what lights must be exactly what is near — while
        // still in the corridor (the renderer only draws in mode map)
        const cb = await probe()
        if (cb.gl && cb.mode === 'map') {
            r.check('beacons match the sim — every spring within falloff lights, nothing else',
                cb.glBeacons === cb.springsNear + (cb.throneNear ? 1 : 0),
                `beacons=${cb.glBeacons} springsNear=${cb.springsNear} throneNear=${cb.throneNear}`)
            // walk to a real spring through the dev sim (no key events, and
            // the arrival clears any ambush) — the floor's own well must sit
            // inside the beacon falloff
            let near = null
            const cells = cb.springCells || []
            if (cells.length && await setup({ at: cells[0] })) {
                await wait(220)
                const s = await probe()
                if (s.mode === 'map' && s.springsNear >= 1 && s.glBeacons >= s.springsNear) near = s
            }
            r.check('a spring within six cells carries its cyan beacon', !!near, near ? `springsNear=${near.springsNear} beacons=${near.glBeacons}` : 'no spring within reach while walking')
        } else {
            r.check('beacon checks need the GL renderer (wireframe stand-in)', true, `gl=${!!(cb && cb.gl)} mode=${(cb || {}).mode}`)
        }
        // walking pressed trusted keys — bring the pad back before grading it
        await page.evaluate(() => window.dispatchEvent(new Event('touchstart')))
        await wait(150)
        await setup({ townB: 'T' })
        await wait(250)
        const bt = await bDom()
        r.check('the pad shows LEAVE on B inside a building (a phone had no exit)', !!bt && bt.key === 'KeyL' && /LEAVE/.test(bt.label), JSON.stringify(bt))
        await page.evaluate(() => window.__deepTest.cmd('leave'))
        await wait(250)
        const bs = await bDom()
        r.check('the pad shows DESCEND on B on the street', !!bs && bs.key === 'KeyF' && /DESCEND/.test(bs.label), JSON.stringify(bs))
    }
}

// ---- 7c. #11092: the mode-aware A ----
// The A chip must carry the verb SPACE actually performs — never the arcade
// FIRE default (nothing in TEN-DEEP fires). The sim half (padA's seven cases,
// the registry aLabel, the publish/clear wiring) is pinned in tendeepcheck;
// this grades the live chip through the padVerbs store: BUY inside a
// building, ENTER at a door, USE off one and in the corridor. (ATTACK rides
// the same store — battle poses are ambush-dependent, the sim pin covers it.)
// The chip's data-key stays Space throughout: labels only, input untouched.
{
    const aDom = () => page.evaluate(() => {
        const el = document.querySelector('[data-vc="a"]')
        return el ? { key: el.dataset.key, label: el.textContent.trim() } : null
    })
    // keyboard play hides the pad; a synthetic touch brings it back (7b's law)
    await page.evaluate(() => window.dispatchEvent(new Event('touchstart')))
    await wait(150)
    await setup({ townB: 'T' })
    await wait(250)
    const ap = await aDom()
    r.check('the pad shows BUY on A inside a building (svc 0 is a bought service)', !!ap && ap.key === 'Space' && /BUY/.test(ap.label), JSON.stringify(ap))
    await page.evaluate(() => window.__deepTest.cmd('leave'))
    await wait(250)
    const ae = await aDom()
    r.check('the pad shows ENTER on A at a door (leave lands on the threshold)', !!ae && ae.key === 'Space' && /ENTER/.test(ae.label), JSON.stringify(ae))
    await page.evaluate(() => window.__deepTest.cmd('walk-left'))
    await wait(250)
    const aw = await aDom()
    r.check('the pad shows USE on A off the door tile', !!aw && aw.key === 'Space' && /USE/.test(aw.label), JSON.stringify(aw))
    if (await ensureSetup({ floor: 1 })) {
        await wait(250)
        const ac = await aDom()
        r.check('the pad shows USE on A in the corridor (stairs, spring, throne)', !!ac && ac.key === 'Space' && /USE/.test(ac.label), JSON.stringify(ac))
    } else {
        r.check('corridor A pose unreachable', false, 'ensureSetup({floor:1}) failed')
    }
}

// ---- 8. ? pauses and hands the keyboard back ----
{
    await page.keyboard.press('Shift+Slash')
    await wait(300)
    r.check('? opens the pause overlay', (await page.locator('text=RESUME GAME').count()) > 0)
    await page.keyboard.press('Shift+Slash')
    await wait(200)
    const back = await probe()
    r.check('? gives the Deep back', back.screen === 'play')
}

// ---- 9. #11075: the phone pad — one tap of the D-pad walks ONE tile ----
{
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
    phone.setDefaultTimeout(60000)
    phone.on('pageerror', (e) => errors.push(`[phone pageerror] ${e.message}`))
    phone.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[phone console.error] ${m.text()}`) })
    await phone.goto(URL, { waitUntil: 'load' })
    await phone.waitForFunction(() => !!window.__deepTest, null, { timeout: 30000 })
    await phone.waitForTimeout(600)
    const pProbe = () => phone.evaluate(() => window.__deepTest.probe())
    const pWait = (ms) => phone.waitForTimeout(ms)
    // Attract starts on a tap — mid-screen, clear of where the pad lands.
    await phone.touchscreen.tap(195, 500)
    await phone.waitForFunction(() => window.__deepTest.probe().screen === 'play', null, { timeout: 15000 })
    const dpad = phone.locator('[data-vc="dpad"]').first()
    r.check('the D-pad is on screen at phone size', await dpad.isVisible())
    const box = await dpad.boundingBox()
    const rightArm = { x: box.x + box.width * 0.85, y: box.y + box.height * 0.5 }
    const x0 = (await pProbe()).town.x
    // One real tap: touchstart arms the step, touchend releases it, and the
    // browser's compat mousedown follows within milliseconds (the #8854 echo —
    // unavoidable, touchstart is passive). The echo must NOT arm a second step:
    // TEN-DEEP counts every direction pulse, so before #11075 one tap walked
    // TWO tiles.
    await phone.touchscreen.tap(rightArm.x, rightArm.y)
    await pWait(700)
    const x1 = (await pProbe()).town.x
    r.check('one tap of the D-pad on a phone walks exactly one tile (#11075)', x1 === x0 + 1, `x ${x0} -> ${x1}`)
    await pWait(700)
    r.check('no late second step from the compat echo', (await pProbe()).town.x === x0 + 1, `x=${(await pProbe()).town.x}`)
    // The real-mouse law is untouched (#8854): a click more than a second
    // after the last touchend is a click, not an echo.
    await pWait(1200)
    await phone.mouse.click(rightArm.x, rightArm.y)
    await pWait(700)
    const x2 = (await pProbe()).town.x
    r.check('a real mouse click still walks one tile', x2 === x0 + 2, `x ${x1} -> ${x2}`)
    // And the touch path is untouched: the next tap walks one more.
    await phone.touchscreen.tap(rightArm.x, rightArm.y)
    await pWait(700)
    r.check('the next touch tap walks one more tile', (await pProbe()).town.x === x0 + 3, `x=${(await pProbe()).town.x}`)
    await phone.close()
}

r.check('zero page errors for the whole crawl', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
