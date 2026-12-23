// COMET DRIFT HD end-screen check (#7636) — the results screen must not
// destroy itself.
//
// Scout finding: the attract-demo rebuild (`if (!live && g.end) { ... > 240 ->
// Object.assign(g, makeGame(0)) }`) fired on the END screen too, so ~4 s
// (240 frames) after the flag dropped a FRESH race replaced the finished one
// under the still-'end' overlay: TIME climbed via the `P.finishT || g.tick`
// fallback, place/SPLITS swapped to the new race's values, karts drove behind
// the scrim, and nothing repaired the screen. The fix gates the rebuild on
// `st.screen === 'attract'` (the dismiss path rebuilds via resetTo anyway).
//
// This check forces a faithful finish through the contract's own snapshot/
// restore (#391-safe: Maps ride as entry pairs), then HOLDS the end screen
// with zero input past the 240-frame window and pins the finished race:
// done/lap/place/finishT/SPLITS frozen while the world clock keeps stepping
// (proof the hold is real, not a stalled page). It also proves the gated
// rebuild still loops the ATTRACT demo, and that dismissal still returns to
// the title. `--mutate-end` removes the gate — the end-screen gates MUST
// go red under that run.
//
// #10187 adds the end-screen freeze laws: the LAP plate banks its clock at
// the flag (the contract's tick advances after g.end, so the pre-fix running
// difference climbed behind the frozen results) and the course-name row drops
// behind the end panels (its halo clipped at the scrim's top edge behind the
// CHAMPION title). The plate is sampled AS DRAWN twice, 40+ ticks past the
// flag — the hook's plate() (the same string drawHud paints) plus a hudPixel
// witness across the text band, which rides ABOVE the scrim's top edge at
// this frame size, so the samples read the ink, not the scrim — and the
// course band (the #8059 gate's own sampler) must read scrim-only.
// `--mutate-endplate` un-freezes the clock and `--mutate-courseend` drops the
// guard — those gates MUST go red under those runs.
//
//   npm run cometdrifthdendcheck                       # gates (dev server)
//   npm run cometdrifthdendcheck -- --mutate-end       # the mutant MUST die
//   npm run cometdrifthdendcheck -- --mutate-endplate  # the mutant MUST die
//   npm run cometdrifthdendcheck -- --mutate-courseend # the mutant MUST die
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { plant, pull } from './lib/mutateguard.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const SHARD = resolve(HERE, '../src/games/CometDriftHD/index.jsx')
const args = process.argv.slice(2)

const { launch, requireDevServer, Report } = await import('./lib/harness.mjs')
const BASE = process.env.HD_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/comet-drift-hd`
requireDevServer(BASE)

const R = new Report('cometdrifthdendcheck')

// the fixed line vs. the pre-fix line (#7636): the mutant removes the
// screen gate, restoring the self-destruct.
const GATED = "if (!live && g.end && st.screen === 'attract') { st.endT++; if (st.endT > 240) { Object.assign(g, makeGame(0)); st.endT = 0; sparks.clear(); dust.clear(); streaks.clear() } }"
const UNGATED = "if (!live && g.end) { st.endT++; if (st.endT > 240) { Object.assign(g, makeGame(0)); st.endT = 0; sparks.clear(); dust.clear(); streaks.clear() } }"
let endmut = false
if (args.includes('--mutate-end')) {
    const src = readFileSync(SHARD, 'utf8')
    if (!src.includes(GATED)) { console.error('MUTATE_END: gated line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, src.replace(GATED, UNGATED))
    endmut = true
    console.log('  ..    mutated: attract gate removed — the end-screen gates MUST report FAILs')
    process.on('exit', () => {
        if (endmut) {
            pull(SHARD)
            console.log('  ..    end mutation restored')
        }
    })
}

// #10187 endplate mutant: un-freeze the plate clock — restore the pre-fix
// running difference (the contract's tick advances after g.end, so the plate
// climbs behind the frozen results). The plate identity gate, the banked-value
// pin and the pixel witness MUST go red under this run.
const PLATE_L = 'const clock = P.finished && P.lapTimes.length ? P.lapTimes[P.lapTimes.length - 1] : Math.max(0, g.tick - P.lapStart)'
const PLATE_U = 'const clock = Math.max(0, g.tick - P.lapStart)'
let endplatemut = false
if (args.includes('--mutate-endplate')) {
    const src = readFileSync(SHARD, 'utf8')
    if (!src.includes(PLATE_L)) { console.error('MUTATE_ENDPLATE: plate law line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, src.replace(PLATE_L, PLATE_U))
    endplatemut = true
    console.log('  ..    mutated: the plate clock un-froze — the identity/banked/pixel gates MUST report FAILs')
    process.on('exit', () => {
        if (endplatemut) {
            pull(SHARD)
            console.log('  ..    endplate mutation restored')
        }
    })
}

// #10187 courseend mutant: drop the end-panel guard — the course-name row
// paints behind the end panels again (its halo clipping at the scrim's top
// edge, the pre-#10187 readability lie). The end-screen course-band gate MUST
// go red under this run.
const GUARD_L = 'if (!endPanel) {'
const GUARD_U = 'if (true) {'
let courseendmut = false
if (args.includes('--mutate-courseend')) {
    const src = readFileSync(SHARD, 'utf8')
    if (!src.includes(GUARD_L)) { console.error('MUTATE_COURSEEND: guard line not found — probing stale code.'); process.exit(2) }
    plant(SHARD, src.replace(GUARD_L, GUARD_U))
    courseendmut = true
    console.log('  ..    mutated: the course row paints behind the end panels again — the band gate MUST report FAIL')
    process.on('exit', () => {
        if (courseendmut) {
            pull(SHARD)
            console.log('  ..    courseend mutation restored')
        }
    })
}

// luma spread of a screenshot, decoded IN the game page — run 1 of this
// check opened a second page to decode and the shell+sp browser died with
// it (#7636); one page, no extra target, honest failure instead.
async function pngStats(page, b64) {
    return page.evaluate(async (u) => {
        const img = new Image()
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = u })
        const c = document.createElement('canvas')
        c.width = img.width; c.height = img.height
        const x = c.getContext('2d')
        x.drawImage(img, 0, 0)
        const d = x.getImageData(0, 0, c.width, c.height).data
        let min = 255, max = 0, sum = 0, n = 0
        const uniq = new Set()
        for (let i = 0; i < d.length; i += 16) {
            const l = (d[i] + d[i + 1] + d[i + 2]) / 3
            if (l < min) min = l
            if (l > max) max = l
            sum += l; n++
            uniq.add(`${d[i] >> 4},${d[i + 1] >> 4},${d[i + 2] >> 4}`)
        }
        return { min, max, avg: sum / n, uniq: uniq.size }
    }, 'data:image/png;base64,' + b64)
}

const HOLD = 300 // world frames past the end transition (> the 240-frame rebuild window)

const browser = await launch()

try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 })
    const pageErrors = []
    page.on('pageerror', (e) => pageErrors.push(e.message))
    await page.goto(BASE + '?lite=1', { waitUntil: 'load' })
    await page.waitForFunction(() => window.__cometHDTest && window.__cometHDTest.ready(), null, { timeout: 25000 })

    // ---- 1. force a faithful finish through snapshot/restore ----------------
    await page.evaluate(() => window.__cometHDTest.setCourse('gulch'))
    await page.evaluate(() => window.__game.reset(0))
    await page.evaluate(() => window.__game.step({ up: true }, 240)) // past the 180-tick count, kart rolling
    const fin = await page.evaluate(() => {
        const s = window.__game.snapshot()
        const P = s.karts[0]
        // what the sim writes at the flag (sim.js: finished/finishT at LAPS,
        // one lapTimes entry per lap crossed) — set here, not raced here.
        P.finished = true
        P.finishT = 5800
        P.lap = 4
        P.place = 2
        P.lapTimes = [1566, 1404, 1356, 1320]
        // #10094: seat the whole field the way a freeze leaves it — the sim
        // returns on g.end, so places/times/laps are stable at the flag:
        // one rival ahead on the clock, one behind on it, four still running.
        const K = s.karts
        K[1].place = 1; K[1].finished = true; K[1].finishT = 5700
        K[2].place = 3; K[2].finished = true; K[2].finishT = 5950
        K[3].place = 4; K[3].finished = false; K[3].lap = 3
        K[4].place = 5; K[4].finished = false; K[4].lap = 3
        K[5].place = 6; K[5].finished = false; K[5].lap = 2
        K[6].place = 7; K[6].finished = false; K[6].lap = 2
        s.end = 'lose'
        window.__game.restore(s)
        window.__game.release() // the rAF loop owns the world from here
        return window.__game.state()
    })
    R.check('the forced finish reports done with the seated numbers', fin.done === true && fin.place === 2 && fin.lap === 4,
        `done ${fin.done}, place ${fin.place}, lap ${fin.lap}`)

    // ---- 1b. the end card carries the field (#10094 scout r6) --------------
    const board = await page.evaluate(() => window.__cometHDTest.endBoard())
    const names = board.map((r) => r.name).join(',')
    R.check('the end-card field table lists all seven in finishing order with the seated gaps and laps',
        board.length === 7 &&
        board[0].txt === '1:35.00' && board[0].lead === true &&
        board[1].name === 'COMET' && board[1].mine === true && board[1].txt === '+1.7' &&
        board[2].txt === '+4.2' &&
        board[3].txt === 'LAP 4/4' && board[4].txt === 'LAP 4/4' &&
        board[5].txt === 'LAP 3/4' && board[6].txt === 'LAP 3/4' &&
        board.every((r) => r.lead === (r.i === 1)) && board.every((r) => r.mine === (r.name === 'COMET')),
        `rows ${names} | ${board.map((r) => r.txt).join(' ')}`)

    // ---- 2. hold the end screen past the rebuild window, no input -----------
    await page.waitForFunction(() => window.__cometHDTest.screen() === 'end', null, { timeout: 10000 })
    const s1 = await page.evaluate(() => {
        const s = window.__game.snapshot()
        return { tick: s.tick, end: s.end, finished: s.karts[0].finished, finishT: s.karts[0].finishT, lap: s.karts[0].lap, place: s.karts[0].place, lapTimes: [...s.karts[0].lapTimes] }
    })
    const held = await page.waitForFunction((a) => window.__cometHDTest.probe().tick - a.t0 >= a.hold, { t0: s1.tick, hold: HOLD }, { timeout: 120000 })
        .then(() => true).catch(() => false)
    const s2 = await page.evaluate(() => {
        const s = window.__game.snapshot()
        return { tick: s.tick, done: !!s.end, end: s.end, finished: s.karts[0].finished, finishT: s.karts[0].finishT, lap: s.karts[0].lap, place: s.karts[0].place, lapTimes: [...s.karts[0].lapTimes] }
    })
    R.check(`the end screen holds ${HOLD}+ world frames with no input (world clock kept stepping, done survived)`,
        held && s2.done === true && s2.tick >= s1.tick + HOLD, `tick ${s1.tick} -> ${s2.tick}, done ${s2.done}`)
    R.check('the finished race is still the race on display (end/finishT/SPLITS/place frozen)',
        s2.end === 'lose' && s2.finished === true && s2.finishT === s1.finishT && s2.lap === s1.lap && s2.place === s1.place && s2.lapTimes.join() === s1.lapTimes.join(),
        `end ${s1.end}->${s2.end}, finishT ${s1.finishT}->${s2.finishT}, lap ${s1.lap}->${s2.lap}, place ${s1.place}->${s2.place}, splits ${s1.lapTimes.join()}>${s2.lapTimes.join()}`)

    // ---- 2b. #10187: the LAP plate banks its clock at the flag --------------
    // The contract's tick keeps advancing after g.end (the sim needs it for
    // hint timers and decay), so the pre-fix plate — a running difference —
    // climbed behind the frozen results. The gate samples the plate AS DRAWN
    // (the hook's plate() — the same string drawHud paints) twice, 40+ world
    // ticks apart past the flag: identical strings, and the clock equal to the
    // seeded last banked lap (1320 ticks = 0:22.00) with the lap read 4/4.
    // The pixel witness samples the plate's text band through hudPixel — at
    // this frame size the plate rides inside the scrim, so the samples read
    // the scrim-composited ink: frozen frames are byte-identical across the
    // hold; the --mutate-endplate run (running difference) climbs and must
    // redden both gates.
    const plateA = await page.evaluate(() => window.__cometHDTest.plate())
    await page.waitForFunction((t) => window.__cometHDTest.probe().tick >= t, s2.tick + 40, { timeout: 30000 })
    const plateB = await page.evaluate(() => window.__cometHDTest.plate())
    R.check('the end-screen LAP plate is frozen at the flag (same string 40+ ticks past it)',
        plateA.lap === plateB.lap && plateA.clock === plateB.clock,
        `${plateA.lap} ${plateA.clock} -> ${plateB.lap} ${plateB.clock}`)
    R.check('the frozen plate reads the banked last lap, not the running clock',
        plateB.lap === '4/4' && plateB.clock === '0:22.00',
        `plate ${plateB.lap} ${plateB.clock}, banked splits ${s2.lapTimes.join(',')}`)
    const platePx = () => page.evaluate(() => {
        const t = window.__cometHDTest
        const H = t.hud()
        const u = H.lap.w / 92
        const y = H.lap.y + 21 * u
        return [-36, -30, -24, -18, -12, -6, 0, 6, 12, 18, 24, 30, 36].map((dx) => t.hudPixel(H.lap.x + H.lap.w / 2 + dx * u, y))
    })
    const px1 = await platePx()
    await page.waitForFunction((t) => window.__cometHDTest.probe().tick >= t, s2.tick + 80, { timeout: 30000 })
    const px2 = await platePx()
    const pxSame = px1.every((p, i) => p.r === px2[i].r && p.g === px2[i].g && p.b === px2[i].b && p.a === px2[i].a)
    R.check("the plate's drawn pixels are identical across the hold (the clock witness)",
        pxSame, `13 points across the text band, sampled ${s2.tick} and ${s2.tick + 80}+ ticks`)

    // ---- 2c. #10187: the course-name row drops behind the end panels --------
    // The row's halo clipped at the scrim behind the CHAMPION title (the
    // pre-#10187 readability lie). The band is the #8059 gate's own sampler
    // (mid-glyph, lap.y + 34.5u) — at this frame size it rides inside the
    // scrim, so post-fix it reads scrim-only: the rgba(8,10,22,0.78) wash
    // over nothing (a≈199, rgb 8/10/22). The --mutate-courseend run paints
    // the row back and its ink composites to a=255 through the scrim — the
    // gate must redden.
    const bandA = await page.evaluate(() => {
        const t = window.__cometHDTest
        const H = t.hud()
        const u = H.lap.w / 92
        const cx = H.lap.x + H.lap.w / 2
        const y = H.lap.y + 34.5 * u
        return [-8.5, -6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6, 8.5].map((dx) => t.hudPixel(cx + dx * u, y))
    })
    const scrimOnly = bandA.every((p) => p.a <= 210 && Math.abs(p.r - 8) <= 4 && Math.abs(p.g - 10) <= 4 && Math.abs(p.b - 22) <= 4)
    R.check("the end screen's course band reads scrim-only — the course row is dropped (#10187)",
        scrimOnly, `band a ${bandA.map((p) => p.a).join(',')}`)

    // ---- 3. the results screen is still VISIBLE after the hold --------------
    let px = null, pxErr = null
    try {
        const shot = (await page.screenshot({ type: 'png' })).toString('base64')
        px = await pngStats(page, shot)
    } catch (e) {
        pxErr = String((e && e.message) || e).split('\n')[0].slice(0, 100)
    }
    R.check('the end screen still renders content after the hold (scrim + numbers + frozen world)',
        !!px && px.max - px.min > 40 && px.uniq >= 8 && px.avg > 3,
        px ? `luma ${px.min.toFixed(0)}..${px.max.toFixed(0)}, avg ${px.avg.toFixed(1)}, ${px.uniq} colors` : `screenshot/decode failed: ${pxErr}`)

    // ---- 4. dismissal still returns to the title ----------------------------
    await page.keyboard.press('Space')
    await page.waitForFunction(() => window.__cometHDTest.screen() === 'attract', null, { timeout: 5000 }).catch(() => {})
    const back = await page.evaluate(() => ({ p: window.__cometHDTest.probe(), screen: window.__cometHDTest.screen() }))
    R.check('a key on the end screen dismisses to a fresh attract demo', back.screen === 'attract' && back.p.done === false && back.p.tick < 120,
        `screen ${back.screen}, done ${back.p.done}, tick ${back.p.tick}`)

    // ---- 5. the gated rebuild still loops the ATTRACT demo ------------------
    await page.evaluate(() => {
        const s = window.__game.snapshot()
        s.end = 'win' // the demo "wins"; the attract rebuild must still fire
        window.__game.restore(s)
    })
    const rebuilt = await page.waitForFunction(() => { const p = window.__cometHDTest.probe(); return p.done === false && p.tick < 120 }, null, { timeout: 120000 })
        .then(() => true).catch(() => false)
    const demo = await page.evaluate(() => ({ p: window.__cometHDTest.probe(), screen: window.__cometHDTest.screen() }))
    R.check('the attract demo still rebuilds after its own race ends (the gate scoped the fix, it did not kill the loop)',
        rebuilt && demo.p.done === false && demo.screen === 'attract', `screen ${demo.screen}, done ${demo.p.done}, tick ${demo.p.tick}`)

    R.check('zero page errors across the end-screen session', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '))
    await page.close()

    // ---- 6. #10102 gap 3: the portrait phone frame (320x568) ----------------
    // The issue's close condition: one portrait frame proving the seven rows
    // and the TAP line stay inside the scrim. The card's DRAWN geometry is
    // the geometry measured here (#7910 law — endGeom rides drawEnd's own
    // numbers), and the frame itself is saved for the record when a scratch
    // folder exists.
    const pageP = await browser.newPage({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
    const pagePErrors = []
    pageP.on('pageerror', (e) => pagePErrors.push(e.message))
    await pageP.goto(BASE + '?lite=1', { waitUntil: 'load' })
    await pageP.waitForFunction(() => window.__cometHDTest && window.__cometHDTest.ready(), null, { timeout: 25000 })
    await pageP.evaluate(() => window.__cometHDTest.setCourse('gulch'))
    await pageP.evaluate(() => window.__game.reset(0))
    await pageP.evaluate(() => window.__game.step({ up: true }, 240)) // past the count, kart rolling
    await pageP.evaluate(() => {
        const s = window.__game.snapshot()
        const P = s.karts[0]
        P.finished = true; P.finishT = 5800; P.lap = 4; P.place = 2
        P.lapTimes = [1566, 1404, 1356, 1320]
        const K = s.karts
        K[1].place = 1; K[1].finished = true; K[1].finishT = 5700
        K[2].place = 3; K[2].finished = true; K[2].finishT = 5950
        K[3].place = 4; K[3].finished = false; K[3].lap = 3
        K[4].place = 5; K[4].finished = false; K[4].lap = 3
        K[5].place = 6; K[5].finished = false; K[5].lap = 2
        K[6].place = 7; K[6].finished = false; K[6].lap = 2
        s.end = 'lose'
        window.__game.restore(s)
        window.__game.release()
    })
    await pageP.waitForFunction(() => window.__cometHDTest.screen() === 'end', null, { timeout: 10000 })
    const eg = await pageP.evaluate(() => window.__cometHDTest.endGeom())
    const scrimB = eg.scrim.y + eg.scrim.h
    R.check('portrait 320x568: the seven field rows and the TAP line land inside the scrim (the card\'s own drawn geometry)',
        eg.rows.length === 7 && eg.title >= eg.scrim.y && eg.time >= eg.scrim.y && eg.splits >= eg.scrim.y &&
        eg.rows[6] + 4 <= scrimB && eg.tap + 4 <= scrimB,
        `rows ${eg.rows[0]}..${eg.rows[6]} (lh ${eg.lh}), tap ${eg.tap}, scrim ${eg.scrim.y}..${scrimB}`)
    let pframe = null
    try {
        const shotP = (await pageP.screenshot({ type: 'png' })).toString('base64')
        pframe = await pngStats(pageP, shotP)
    } catch { /* the geometry check above is the gate; the frame is the record */ }
    R.check('the portrait end frame renders content (scrim + numbers + frozen world)',
        !!pframe && pframe.max - pframe.min > 40 && pframe.uniq >= 8,
        pframe ? `luma ${pframe.min.toFixed(0)}..${pframe.max.toFixed(0)}, ${pframe.uniq} colors` : 'screenshot/decode failed')
    try {
        if (process.env.FORGE_SCRATCH) {
            const buf = await pageP.screenshot({ type: 'png' })
            const out = resolve(process.env.FORGE_SCRATCH, 'comet-end-320x568.png')
            writeFileSync(out, buf)
            console.log(`  ..    frame saved: ${out}`)
        }
    } catch { /* record-keeping is not the gate */ }
    R.check('zero page errors on the portrait end session', pagePErrors.length === 0, pagePErrors.slice(0, 2).join(' | '))
    await pageP.close()
} catch (e) {
    R.check('end-screen session completed', false, e.message)
}

if (endmut || endplatemut || courseendmut) {
    await browser.close()
    const who = [endmut && 'end', endplatemut && 'endplate', courseendmut && 'courseend'].filter(Boolean).join('+')
    console.log(`mutant run (${who}): ${R.failed} end-screen gate(s) went red — ${R.failed > 0 ? 'as demanded' : 'WRONG: the mutant survived'}`)
    process.exit(R.failed > 0 ? 0 : 1)
}

R.exit(browser)
