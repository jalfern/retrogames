// PAPERBOY — Chrome rides the route with NOTHING but real key events, and
// the claims a Node harness cannot see are graded in PIXELS:
//
//   npm run paperplay     (needs `npm run dev`)
//
//   1. THE DEMO IS ALIVE — the proven route plays itself and delivers.
//   1b. THE LOOK OF 1989 (#186) — road and grass stay flat (the two-tone
//       banding fails), and the bike is rear-view (taller than it is wide).
//   1c. THE ROUTE HAS A BED (#10840) — attract stages the day theme at half
//       gain, play rides it at full with the sequencer advancing and the
//       analyser tap hearing the engine, pause steps the bed back to 0.15
//       (#3047/#8324's law), over goes silent.
//   2. THE INPUT PATH — held arrows steer, and the drawn boy is painted at
//      the exact column proj(x) says he is (projection lies die here).
//   3. THE DOOR WINDOW IN REAL TIME — wait for s to enter the window, one
//      real Space at the right instant = a delivery and a streak.
//   4. THE LEAN GATE BITES — the same throw from centre wastes paper.
//   5. A CRASH PAYS A LIFE — straight into a named crate, on the real clock.
//   6. LAST LIFE, OVER SCREEN, ONE KEY BACK — and the game plays again.
//   6b. THE STREET CHOICE (#12774) — the CHOOSE STREET button and C open the
//       scene, arrows ride the highlight, Space confirms the ×3 street into
//       play; any key from attract still lands directly on ×1 play.
//   7. ? pauses; zero page errors throughout.
// The slack rule, route audit and determinism live in papercheck (Node).

import { launch, requireDevServer, Report, relayNoise } from './lib/harness.mjs'
import { STAGES, PALETTES } from '../src/games/Paperboy/levels.js'

const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
// the attract demo always rides stage 0, so its theme is the one graded below
const ART_P = PALETTES[STAGES[0].theme]
const ROAD_RGB = hexToRgb(ART_P.road)
const GRASS_RGB = hexToRgb(ART_P.grass)
const EDGE_RGB = hexToRgb(ART_P.edge) // #12723: the road-edge paint vacates the boy mask

const URL = process.env.PB_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/paperboy`
await requireDevServer(URL)

const r = new Report('paperplay')
const browser = await launch()
const page = await browser.newPage({ viewport: { width: 700, height: 640 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(180000)
const errors = []
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push(`[console.error] ${m.text()}`) })

const probe = () => page.evaluate(() => window.__paperTest.probe())
const wait = (ms) => page.waitForTimeout(ms)
// arrows are HELD, never tapped: a press() can fit inside one frame gap
// and be swallowed between two 60Hz samples (the keepplay lesson)
const hold = async (key, ms) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key) }
const waitEv = async (pred, tries = 220) => {
    for (let i = 0; i < tries; i++) {
        const s = await probe()
        const ev = s.evLog.find(pred)
        if (ev) return ev
        await wait(50)
    }
    return null
}
const setup = (o) => page.evaluate((x) => window.__paperTest.setup(x), o)
const ensureSetup = async (o) => {
    for (let i = 0; i < 8; i++) {
        if (await setup(o)) return true
        await wait(300)
    }
    return false
}

await page.goto(URL, { waitUntil: 'load' })
try {
    await page.waitForFunction(() => !!window.__paperTest, null, { timeout: 30000 })
} catch {
    r.check('DEV hook exists', false, 'window.__paperTest never appeared (dev server? /paperboy route?)')
    r.exit(browser)
}
r.check('DEV hook exists', true)
await wait(900)

// ---- attract: the solver's proven route rides a real tab ----
{
    const a = await probe()
    r.check('opens in attract mode', a.screen === 'attract', `screen=${a.screen}`)
    let tickGrew = false, delivered = 0
    const t0 = a.tick
    for (let i = 0; i < 30; i++) {
        const s = await probe()
        tickGrew = tickGrew || s.tick > t0 + 120
        delivered = Math.max(delivered, s.delivered, s.evLog.filter((e) => e.type === 'deliver').length)
        await wait(200)
    }
    r.check('the proven demo is live (ticks advance)', tickGrew, `tick ${t0} -> ${(await probe()).tick}`)
    r.check('the demo actually delivers papers', delivered > 0, `delivered=${delivered}`)
    // #10840: attract rides the day theme at HALF gain — the original's
    // attract had its soundtrack on (setMusicLevel's own comment).
    const am = await page.evaluate(() => window.__paperTest.musicState())
    r.check('attract stages the route bed at half gain', am.playing && am.track === 'paperboyDay' && am.level === 0.5,
        `playing=${am.playing} track=${am.track} level=${am.level}`)
}

// ---- the look of 1989, graded in pixels (#186, #199) ----
// Road and grass must be FLAT: a band of asphalt (resp. grass) columns with
// more than two luminance edges (>=5/255) is the old two-tone banding — its
// steps are 6.1 (road) and 9.3 (grass) — and it dies here. We sample a small
// band of columns and grade the MEDIAN (a local transient — the scrolling
// centre stripe, the boy, a prop — touches at most one or two of them, while
// the banding paints all of them; that is the shared-runner immunity from
// #199). Samples are kept only when FULLY opaque (a <255 alpha is a row-tile
// edge, never paint) AND within 24 RGB-distance of the palette's own
// road/grass colour (that skips the centre-dash AA blends and the crossing
// band). The spread of the kept samples is reported with the failure so a
// renderer quirk reads as a number. The boy must be rear-view: taller than wide.
{
    const art = await page.evaluate(([roadC, grassC, edgeC]) => {
        const cv = document.querySelector('canvas[data-pb-stage]')
        const g = cv.getContext('2d')
        const lumOf = (R, Gc, B) => 0.299 * R + 0.587 * Gc + 0.114 * B
        const near = ([R, Gc, B], c) => Math.hypot(R - c[0], Gc - c[1], B - c[2]) <= 24
        // spread between the 10th and 90th percentiles: immune to the odd
        // mailbox/dash pixel crossing the column, while a 50/50 two-tone
        // banding (the thing this gate exists to kill) still shows in full.
        const spreadPct = (vals, lo, hi) => {
            if (vals.length < 4) return 0
            const s = [...vals].sort((a, b) => a - b)
            return s[Math.min(s.length - 1, Math.ceil(s.length * hi))] - s[Math.floor(s.length * lo)]
        }
        const grade = (vals) => {
            let edges = 0
            for (let i = 1; i < vals.length; i++) if (Math.abs(vals[i] - vals[i - 1]) >= 5) edges++
            return { edges, spread: +spreadPct(vals, 0.1, 0.9).toFixed(1), n: vals.length }
        }
        const col = (x, y0, h, c) => {
            const d = g.getImageData(x, y0, 1, h).data
            const out = []
            for (let i = 0; i < d.length; i += 4) {
                if (d[i + 3] < 255) continue
                const px = [d[i], d[i + 1], d[i + 2]]
                if (near(px, c)) out.push(lumOf(...px))
            }
            return grade(out)
        }
        // Grade a BAND of columns and take the MEDIAN column reading. One 1px
        // column sitting on the scrolling centre stripe let a sub-pixel AA blend
        // push its spread past the gate on a shared runner (#199). A local
        // transient (that stripe, the boy's sprite, a prop) touches at most one
        // or two columns, so the median ignores it; a global two-tone banding
        // paints every column, so the median still goes red.
        const med = (arr) => arr.slice().sort((a, b) => a - b)[Math.floor((arr.length - 1) / 2)]
        const band = (xs, y0, h, c) => {
            const per = xs.map((x) => col(x, y0, h, c))
            return {
                edges: med(per.map((p) => p.edges)),
                spread: med(per.map((p) => p.spread)),
                n: per.reduce((a, p) => a + p.n, 0),
                solid: per.filter((p) => p.n >= 8).length,
            }
        }
        // road: five columns across the asphalt, above the boy (y 186); the
        // centre one is the fragile stripe column, the off-centre ones are not
        const road = band([110, 119, 128, 137, 146], 96, 64, roadC)
        // grass: five columns near the left edge (no house/tree/cart reaches x=8)
        const grass = band([8, 16, 24, 32, 40], 96, 124, grassC)
        // the boy's mask: his own colours inside a 24x28 box around the anchor,
        // with the palette's road-edge colour vacating the mask (#12723). The
        // edge paint #e8e4d8 sits within 16 of the cream target on every
        // channel, and its AA blends with the road do too — so a boundary line
        // grazing the box corner used to inflate the bbox to the whole box
        // (24x28, h/w 1.17) around a perfectly drawn rear-view bike: the
        // sampling-time phantom the scout measured on BOTH main and its branch
        // (#12723, stash-proven). A pixel within 16 of the edge colour is
        // scenery, at any blend — the measured intruders (edge exact, edge AA)
        // and the cream flowers both vacate. The boy's own cream paper vacates
        // with them (it sits within 16 of the edge too) and costs no width the
        // satchel outline does not already carry: measured over 24 attract
        // samples the fixed mask reads a steady 12-13 x 23-25 (h/w 1.77-2.00)
        // where the old one wobbled 12-24 wide and failed 2 of 24. The intent
        // is untouched: a profile-view bike is still wider than tall and still
        // fails the 1.2 gate below — only scenery leaves, never the sprite.
        const b = window.__paperTest.probe().boy
        const d2 = g.getImageData(Math.round(b.bx) - 12, Math.round(b.by) - 24, 24, 28).data
        const wearsEdge = (R, Gc, B) =>
            Math.abs(R - edgeC[0]) <= 16 && Math.abs(Gc - edgeC[1]) <= 16 && Math.abs(B - edgeC[2]) <= 16
        let minX = 99, maxX = -1, minY = 99, maxY = -1
        for (let y = 0; y < 28; y++) for (let x = 0; x < 24; x++) {
            const i = (y * 24 + x) * 4
            const R = d2[i], Gc = d2[i + 1], B = d2[i + 2]
            const is = (t, tol = 16) => Math.abs(R - t[0]) <= tol && Math.abs(Gc - t[1]) <= tol && Math.abs(B - t[2]) <= tol
            if (!wearsEdge(R, Gc, B) &&
                (is([232, 68, 58]) || is([46, 111, 216]) || is([232, 176, 136]) || is([242, 242, 242]) || is([28, 32, 39]) || is([245, 242, 232]))) {
                minX = Math.min(minX, x); maxX = Math.max(maxX, x)
                minY = Math.min(minY, y); maxY = Math.max(maxY, y)
            }
        }
        return {
            road, grass,
            boy: maxX > 0 ? { w: maxX - minX + 1, h: maxY - minY + 1 } : null,
        }
    }, [ROAD_RGB, GRASS_RGB, EDGE_RGB])
    // flat paint: no sustained level (spread) and no alternation (edges) in the
    // MEDIAN column of the band. Threshold 5 sits under the old two-tone steps
    // (6.1 road, 9.3 grass) and above renderer rounding. `solid >= 3` means the
    // median is graded on real paint, not a column that was skipped out.
    const flat = (c) => c.edges < 3 && c.spread <= 5
    r.check('the road reads as asphalt, not zebra (no band stripes)',
        flat(art.road) && art.road.solid >= 3,
        `median ${art.road.edges} band edges, spread ${art.road.spread} on ${art.road.solid}/5 solid columns (${art.road.n} samples)`)
    r.check('the grass reads as grass, not stripes',
        flat(art.grass) && art.grass.solid >= 3,
        `median ${art.grass.edges} band edges, spread ${art.grass.spread} on ${art.grass.solid}/5 solid columns (${art.grass.n} samples)`)
    const ratio = art.boy ? art.boy.h / art.boy.w : 0
    r.check('the bike is rear-view (taller than it is wide)', art.boy && ratio >= 1.2,
        art.boy ? `${art.boy.w}x${art.boy.h} (h/w ${ratio.toFixed(2)})` : 'no boy pixels found')
}

// ---- #12774: the street choice rides real keys — and the any-key law holds ----
{
    // the tap path: the CHOOSE STREET button sits on attract and opens the
    // scene (its stopPropagation keeps the window's tap-to-start from also firing)
    const btn = await page.$('[data-choose-street="1"]')
    r.check('the CHOOSE STREET button sits on attract', !!btn)
    if (btn) {
        await btn.dispatchEvent('pointerdown')
        await wait(250)
        const c0 = await probe()
        r.check('the button tap opens the street choice', c0.screen === 'choose', `screen=${c0.screen}`)
        await page.keyboard.press('Escape')
        await wait(250)
    }
    // the key path: C opens, Escape steps back — and the paperplay law is
    // untouched: ANY key from attract opens the week (#12807: on the day's
    // map — the fold is the second press), at the default street (×1), with
    // the choose scene never in that path
    await page.keyboard.press('KeyC')
    await wait(250)
    let s = await probe()
    r.check('C opens the street choice from attract', s.screen === 'choose', `screen=${s.screen}`)
    await page.keyboard.press('Escape')
    await wait(250)
    s = await probe()
    r.check('Escape steps back to attract', s.screen === 'attract', `screen=${s.screen}`)
    await page.keyboard.press('KeyZ')
    await wait(250)
    s = await probe()
    r.check('any key opens the week on the day\'s map', s.screen === 'map' && !!s.map && s.map.day === 0 && s.map.from === 'start' && s.mult === 1,
        `screen=${s.screen} map=${JSON.stringify(s.map)} mult=${s.mult}`)
    await page.keyboard.press('KeyZ')
    await wait(250)
    s = await probe()
    r.check('the fold rides the route at the default street', s.screen === 'play' && s.mult === 1, `screen=${s.screen} mult=${s.mult}`)
}

// #10840: the route's bed — full level, the sequencer advances, and the
// analyser tap hears the engine (the harness launches with
// --autoplay-policy=no-user-gesture-required, so the graph really runs).
{
    const m1 = await page.evaluate(() => window.__paperTest.musicState())
    await wait(600)
    const m2 = await page.evaluate(() => window.__paperTest.musicState())
    r.check('play rides the stage theme at full level', m1.playing && m2.playing && m2.track === 'paperboyDay' && m2.level === 1,
        `playing=${m1.playing}/${m2.playing} track=${m2.track} level=${m2.level}`)
    r.check('the sequencer advances (step grows)', m2.step > m1.step, `step ${m1.step} -> ${m2.step}`)
    let peak = 0
    for (let i = 0; i < 20; i++) {
        peak = Math.max(peak, await page.evaluate(() => window.__paperTest.musicPeak()))
        await wait(60)
    }
    r.check('the engine is audible through the analyser tap', peak > 0, `max peak=${peak} (0-128)`)
}

// ---- steering: real held keys move the sim, and the boy is PAINTED there ----
{
    const a = await probe()
    await hold('ArrowRight', 350)
    await wait(120)
    const b = await probe()
    r.check('held ArrowRight steers right', b.x > a.x + 4, `${a.x} -> ${b.x}`)
    await hold('ArrowLeft', 500)
    await wait(120)
    const c = await probe()
    r.check('held ArrowLeft steers left', c.x < b.x - 6, `${b.x} -> ${c.x}`)
    // pixels: the boy's own colours must sit at the projected column
    const px = await page.evaluate(([bx, by]) => {
        const cv = document.querySelector('canvas[data-pb-stage]')
        const g = cv.getContext('2d')
        const d = g.getImageData(Math.round(bx) - 5, by - 19, 11, 20).data
        let red = 0, blue = 0
        for (let i = 0; i < d.length; i += 4) {
            const [R, Gc, B] = [d[i], d[i + 1], d[i + 2]]
            if (R > 190 && Gc < 110 && B < 100) red++
            if (B > 170 && R < 90 && Gc < 150) blue++
        }
        return { red, blue }
    }, [c.boy.bx, c.boy.by])
    r.check('the drawn boy sits where the physics projects him', px.red >= 3 && px.blue >= 3,
        `(${c.boy.bx},${c.boy.by}) frame-red=${px.red} rider-blue=${px.blue}`)
}

// ---- the door window in real time: one Space at the right instant ----
{
    await ensureSetup({ s: 240, x: -20, quiet: true, dogsOff: [1250] })
    // wait for the real clock to carry s into the window, then throw — the
    // driver plays in the present tense like a human, no rewinding state
    let threw = false
    for (let t = 0; t < 40 && !threw; t++) {
        const p = await probe()
        if (p.s >= 244 && p.s <= 272) { await page.keyboard.press('Space'); threw = true }
        await wait(25)
    }
    r.check('the driver caught the window', threw)
    const del = await waitEv((e) => e.type === 'deliver')
    r.check('a real timed throw delivered to the mat', !!del, del ? `+${del.pts} x${del.streak}` : `ev=${JSON.stringify((await probe()).evLog.slice(-4).map((e) => e.type))}`)
    const b = await probe()
    r.check('the score paid for it and the streak is up', b.score > 0 && b.streak >= 1, `score=${b.score} streak=${b.streak}`)
}

// ---- the lean gate bites: same window, but riding centre ----
{
    await ensureSetup({ s: 444, x: 0, quiet: true, dogsOff: [1250] })
    let threw = false
    for (let t = 0; t < 40 && !threw; t++) {
        const p = await probe()
        if (p.s >= 448 && p.s <= 472) { await page.keyboard.press('Space'); threw = true }
        await wait(25)
    }
    const lean = await waitEv((e) => e.type === 'lean')
    r.check('a centre-riding throw bounces off the lean gate', !!lean, `threw=${threw} ev=${JSON.stringify((await probe()).evLog.slice(-4).map((e) => e.type))}`)
}

// ---- a crash pays a life on the real clock ----
{
    await ensureSetup({ s: 868, x: 0, inv: 0, quiet: true, dogsOff: [1250] })
    const before = (await probe()).lives
    const cr = await waitEv((e) => e.type === 'crash' && e.what === 'crate', 160)
    const a = await probe()
    r.check('riding straight into the crate takes a life', !!cr && a.lives === before - 1,
        `${cr ? 'crash at s=' + cr.s : 'no crash'} lives ${before}->${a.lives}`)
    r.check('the streak died with the bike', a.streak === 0 || !cr, `streak=${a.streak}`)
}

// ---- the last life, the over screen, and one key back ----
{
    await ensureSetup({ s: 868, x: 0, lives: 1, inv: 0, quiet: true })
    const dead = await waitEv((e) => e.type === 'dead', 200)
    r.check('the last life spent into a crate ends the run', !!dead)
    await wait(1300)
    let o = await probe()
    r.check('the over screen is up', o.screen === 'over', `screen=${o.screen}`)
    // #10840: the bed belongs to the run — over goes silent under the sweeps.
    const om = await page.evaluate(() => window.__paperTest.musicState())
    r.check('the bed goes silent on the over screen', !om.playing, `playing=${om.playing} track=${om.track}`)
    await page.keyboard.press('KeyZ')
    await wait(400)
    o = await probe()
    r.check('one press returns to attract', o.screen === 'attract' || o.screen === 'play', `screen=${o.screen}`)
    // #12774: from attract the choose scene rides the full key path — two
    // presses reach HARD WAY and Space confirms the ×3 street into a fresh
    // play (the any-key ×1 law is pinned in the first block above)
    await page.keyboard.press('KeyC')
    await wait(250)
    o = await probe()
    r.check('C opens the street choice from attract', o.screen === 'choose', `screen=${o.screen}`)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await wait(150)
    const hard = await page.evaluate(() => {
        const el = document.querySelector('[data-street="HARD WAY"]')
        return !!el && el.className.includes('border-amber-300')
    })
    r.check('two presses ride the highlight to HARD WAY', hard, 'HARD WAY row highlighted')
    await page.keyboard.press('Space')
    await wait(300)
    const sheet = await probe()
    r.check('Space opens the week on the map at the chosen street', sheet.screen === 'map' && sheet.mult === 3 && !!sheet.map && sheet.map.day === 0,
        `screen=${sheet.screen} mult=${sheet.mult} map=${JSON.stringify(sheet.map)}`)
    await page.keyboard.press('KeyZ')
    await wait(250)
    const fresh = await probe()
    r.check('the fold rides the chosen street at ×3', fresh.screen === 'play' && fresh.mult === 3 && fresh.lives === 3,
        `screen=${fresh.screen} mult=${fresh.mult} lives=${fresh.lives}`)
}

// ---- #10856 gap 2: the win is a close, not a sweep ----
{
    // walk to the final day's end (#12798: the week wins on SUNDAY — a clean
    // makeGame at day 6, its 150-tick grace makes the short roll-in
    // crash-proof), then a roll into the finish line
    const st = await probe()
    await ensureSetup({ day: st.weekDays - 1 })
    const p1 = await probe()
    await ensureSetup({ s: p1.stageLen - 24 })
    const win = await waitEv((e) => e.type === 'win', 200)
    r.check('the final day delivers into a win', !!win, win ? 'win event seen' : 'no win event')
    // #12724 + #12798: Sunday's stageclear hands the boy to the training
    // course — the win's close belongs to the course's clear now (winClose
    // fires there).
    const mid = await probe()
    r.check('the Sunday stageclear hands the route to the course', !!mid.course,
        mid.course ? `course riding, timeLeft ${mid.course.timeLeft}` : 'no course')
    // seat the fresh course (start line, inside grace) and ride the witness
    // line to its clear — tick 1600, ~27 s of world time
    await page.keyboard.press('KeyY')
    await wait(300)
    const seated = await page.evaluate(() => window.__paperTest.watching())
    r.check('Y seats the fresh course at the start line', seated)
    let ended = null
    for (let i = 0; i < 240 && !ended; i++) {
        const p = await probe()
        if (!p.course || p.screen === 'over') ended = p
        await wait(150)
    }
    r.check('the seat clears the course into the win', !!ended && ended.screen === 'over',
        ended ? `screen=${ended.screen} score=${ended.score}` : 'course never ended')
    // the carry window (~550ms): the bed is held, the wind swells to its own
    // max — gain AND brightness, setLoopWind's law. The swell only exists
    // inside the close; the old code could not produce it.
    let swelled = null
    for (let i = 0; i < 10 && !swelled; i++) {
        const w = await page.evaluate(() => window.__paperTest.loopState())
        const m = await page.evaluate(() => window.__paperTest.musicState())
        if (w.wind && w.wind.gain >= 0.045 && w.wind.cut >= 800 && m.playing) swelled = { gain: w.wind.gain, cut: w.wind.cut }
        await wait(70)
    }
    r.check('the bed carries and the wind swells into the close', !!swelled,
        swelled ? `wind ${swelled.gain.toFixed(3)}/${Math.round(swelled.cut)}Hz under a held bed` : 'no swell seen in the window')
    // the close completes: the fanfare's stopMusic takes the bed down, and the
    // over screen stays silent under it
    await wait(1400)
    const after = await page.evaluate(() => ({ m: window.__paperTest.musicState(), w: window.__paperTest.loopState() }))
    r.check('the fanfare lands and the over screen goes silent', !after.m.playing && !after.w.wind, `playing=${after.m.playing} wind=${after.w.wind ? after.w.wind.gain : null}`)
    // back to a fresh route for the next block: over→attract, attract→the
    // week's map, the fold→the route (#12807: three presses, not one)
    await page.keyboard.press('KeyZ')
    await wait(1100)
    await page.keyboard.press('KeyZ')
    await wait(250)
    await page.keyboard.press('KeyZ')
    await wait(300)
    const back = await probe()
    r.check('three presses back to the route', back.screen === 'play' && back.lives === 3, `screen=${back.screen} lives=${back.lives}`)
}

// ---- #12807: the day boundary — a mid-week course clear folds into the next day's map ----
{
    // the real flow, not the DEV hook: roll MON into its clear (the jump
    // parks the boy at the street's end), the course takes the reveal, the
    // witness line rides it to the clear — and the clear is the boundary.
    await ensureSetup({ day: 0 })
    const p1 = await probe()
    await ensureSetup({ s: p1.stageLen - 24 })
    const clear = await waitEv((e) => e.type === 'stageclear', 200)
    r.check('MON rolls into its stage clear', !!clear, clear ? `day ${clear.day} cleared` : 'no stageclear')
    const mid = await probe()
    r.check('the clear hands the route to the course', !!mid.course, mid.course ? 'course riding' : 'no course')
    await page.keyboard.press('KeyY') // seat the fresh course at the start line
    await wait(300)
    const seated = await page.evaluate(() => window.__paperTest.watching())
    r.check('Y seats the fresh course', seated)
    let sheet = null
    for (let i = 0; i < 300 && !sheet; i++) {
        const p = await probe()
        if (p.screen === 'map') sheet = p
        await wait(150)
    }
    r.check('the course clear folds into the next day\'s map', !!sheet && !!sheet.map && sheet.map.day === 1 && sheet.map.from === 'day',
        sheet ? `screen=${sheet.screen} map=${JSON.stringify(sheet.map)}` : 'the map never came')
    r.check('the sheet carries the course outcome', !!sheet && !!sheet.map && sheet.map.note === 'TRAINING COURSE CLEAR',
        sheet && sheet.map ? sheet.map.note : 'no sheet')
    const t1 = sheet ? sheet.tick : 0
    await wait(600)
    const t2 = (await probe()).tick
    r.check('the route waits under the sheet — the world does not spend while reading', t1 === t2, `tick ${t1} -> ${t2}`)
    await page.keyboard.press('KeyZ')
    await wait(300)
    const rode = await probe()
    r.check('the fold hands the Tuesday street back', rode.screen === 'play' && rode.day === 1 && rode.si === 1,
        `screen=${rode.screen} day=${rode.day} si=${rode.si}`)
}

// ---- ? pauses and hands the handlebars back ----
{
    await page.keyboard.press('Shift+Slash')
    await wait(300)
    r.check('? opens the pause overlay', (await page.locator('text=RESUME GAME').count()) > 0)
    // #10840: the bed STEPS BACK while the help reads (#3047/#8324's law —
    // Contra, DoubleDragon, Arkanoid): level 0.15, the sequencer still alive
    // underneath (a hard stop would restart the loop from bar one on resume).
    const pm = await page.evaluate(() => window.__paperTest.musicState())
    r.check('the bed steps back to 0.15 while paused', pm.playing && pm.level === 0.15, `playing=${pm.playing} level=${pm.level}`)
    await page.keyboard.press('Shift+Slash')
    await wait(200)
    const back = await probe()
    r.check('? gives the route back', back.screen === 'play')
    const rm = await page.evaluate(() => window.__paperTest.musicState())
    r.check('the bed comes back with the route', rm.playing && rm.level === 1, `playing=${rm.playing} level=${rm.level}`)
}

r.check('zero page errors for the whole ride', errors.length === 0, errors.slice(0, 3).join(' | '))
r.exit(browser)
