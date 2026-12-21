// pacmandrive (#3755) — real Chrome plays PAC-MAN end to end with REAL keys.
//
// pacmancheck is Node-only by design (#472) and pacwatchdrive (#3679) rides the
// attract autopilot — until now nothing drove the HUMAN loop in a browser.
// The ride, per FORGE.md step 6: attract observes → a real key starts the run →
// dots pay → the lower-left energizer frightens the ghosts → a ghost is chased
// while powered → Pac-Man dies → the 1UP pays (the 7,000-point line, #9628) →
// the run restarts (game-over pressed away with a real key; the fresh run
// re-arms the 1UP and its first dot crosses the line) — and at checkpoints the
// DRAWN wedge is compared with the LOGICAL head position on the canvas (the
// mcsaucerdrive pixel-vs-probe habit).
//
// Route (seed-fixed, classic 28×31 map): start (14,23) Left along row 23, UP
// col 6 to the open tunnel row 14, then the arcade wrap (x=0↔x=27) carries
// the run to col 21; DOWN to row 20, RIGHT along row 20's east dots into
// col 26, DOWN col 26 (two dots, then the energizer at (23,26)). Every turn
// is a real keydown/keyup, pressed EARLY so the arcade pre-turn law lands it
// at the intended cell; polls ride the DEV probe (window.__pacTest).
//
// Repro: `PACMANDRIVE_SEED=7 npm run pacmandrive` against `npm run dev`
// (DEV_PORT, default 5173). Advisory lane drive — runs on the lanes, not CI.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/pacman`
const SEED = Number(process.env.PACMANDRIVE_SEED || 7)
const MW = 28 * 16, MH = 31 * 16 // logical maze size in drawing units (CELL_SIZE = 16)

const rep = new Report('pacmandrive')
await requireDevServer(BASE)
const browser = await launch()
const page = await openGame(browser, { url: `${BASE}?seed=${SEED}`, hook: '__pacTest', wait: 600 })
let errors = 0
page.on('pageerror', () => errors++)

const probe = () => page.evaluate(() => (window.__pacTest ? window.__pacTest.probe() : null))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// real key transitions, one pad held at a time (the game reads window key/keyup)
let held = null
async function steer(dir) {
    const code = 'Arrow' + dir
    if (held && held !== code) await page.keyboard.up(held)
    await page.keyboard.down(code)
    held = code
}
async function release() { if (held) { await page.keyboard.up(held); held = null } }

// poll the probe until f(p) is true; returns the winning probe, or null when
// the budget ran out — never the last sample (a truthy timeout would read as
// a passed leg, the same trap as an unfalsy page handle).
async function until(f, ms, stepMs = 100) {
    const end = Date.now() + ms
    for (;;) {
        const p = await probe()
        if (p && f(p)) return p
        if (!p || Date.now() > end) return null
        await sleep(stepMs)
    }
}

// drawn-vs-logical: the yellow wedge must sit at the logical head position
// (canvas transform recomputed here from the same math the draw uses: fit×0.95,
// centred — index.jsx draw()). Returns { n, off, cell } — yellows in a ±1.7
// cell window and the centroid offset from the expected point, in cells.
function pacPixels() {
    return page.evaluate(({ MW, MH }) => {
        const c = document.querySelector('canvas')
        const p = window.__pacTest.probe()
        const r = c.getBoundingClientRect()
        const dpr = window.devicePixelRatio || 1
        const s = Math.min(r.width / MW, r.height / MH) * 0.95
        const mx = (p.pac.x + p.pac.dir.x * p.pac.p) * 16 + 8
        const my = (p.pac.y + p.pac.dir.y * p.pac.p) * 16 + 8
        const ex = ((r.width - MW * s) / 2 + mx * s) * dpr
        const ey = ((r.height - MH * s) / 2 + my * s) * dpr
        const rad = Math.ceil(1.7 * 16 * s * dpr)
        const x0 = Math.max(0, Math.floor(ex - rad))
        const y0 = Math.max(0, Math.floor(ey - rad))
        const w = Math.min(c.width - x0, Math.ceil(rad * 2))
        const h = Math.min(c.height - y0, Math.ceil(rad * 2))
        const d = c.getContext('2d').getImageData(x0, y0, w, h).data
        let n = 0, sx = 0, sy = 0
        for (let i = 0; i < d.length; i += 4) {
            // strong yellow — the wedge (#ffff00); the pinks/oranges/blues of
            // ghosts and fruit fail at least one channel bound
            if (d[i] > 200 && d[i + 1] > 190 && d[i + 2] < 140) {
                n++; sx += (i / 4) % w; sy += Math.floor((i / 4) / w)
            }
        }
        const cx = n ? x0 + sx / n : -1, cy = n ? y0 + sy / n : -1
        return { n, off: n ? Math.hypot(cx - ex, cy - ey) / (16 * s * dpr) : -1 }
    }, { MW, MH })
}

const p0 = await probe()
rep.check('boots with the DEV probe, zero errors so far', !!p0 && errors === 0, `errors=${errors}`)

// 1 — ATTRACT: the demo drives itself before any input
const a1 = await probe()
await sleep(1200)
const a2 = await probe()
rep.check('attract demo moves with no input', a1.attract && a2.attract &&
    (a1.pac.x !== a2.pac.x || a1.pac.y !== a2.pac.y),
    `pac (${a1.pac.x},${a1.pac.y}) → (${a2.pac.x},${a2.pac.y})`)

// 2 — START + eat: a real key starts the run; row 23 leftward pays dots
await steer('Left')
const turnPt = await until(p => p.pac.y === 23 && p.pac.x <= 6.35, 6000)
rep.check('a real key starts the run and row 23 left is walked', !!turnPt,
    `pac (${turnPt?.pac.x?.toFixed?.(2)},${turnPt?.pac.y})`)
const s1 = await probe()
rep.check('dots pay (score rises from the fresh 0)', s1.score >= 40, `score=${s1.score}`)
rep.check('the siren bed voices the climb warble in play (#9377)', s1.siren === 'normal', `siren=${s1.siren}`)

// 3 — the energizer leg, tunnel circuit. Press EARLY and let the arcade
// pre-turn law steer: Left rails row 23 to col 6; UP climbs col 6 to the
// open tunnel row 14; Left enters the wrap (x=0 re-emerges at x=27) and
// rails to col 21 (wall at col 20 stops it); DOWN col 21 to row 20; RIGHT
// along row 20's east dots into col 26; DOWN col 26 — rows 21–22 are dots
// (+10 each) so a +50 there can only be the energizer at (23,26), and the
// witness position must agree (x≥24, y≥22). A natural death lands mid-route
// (ghosts chase from tick 0): the leg retries from the respawn cell.
const pBase = await probe()
let baseDeaths = pBase.deaths, won = null, toTunnel = null, wrapped = null
let sawPower = false, sawScared = false, eatDelta = 0, ateAt = null
const sirens = new Set() // #9377: every siren mode the leg witnesses
const evidence = (p) => {
    if (p.power > 0) sawPower = true
    if (p.ghosts.some(g => g.state === 'scared')) sawScared = true
    sirens.add(p.siren) // #9377: the bed's mode rides the same windows
}
const ATE = (p) => sawPower || sawScared || (eatDelta >= 50 && p.pac.y >= 22 && p.pac.x >= 24)
for (let attempt = 0; attempt < 3 && !won; attempt++) {
    await steer('Left')
    const t1 = await until(p => { evidence(p); return (p.pac.y === 23 && p.pac.x <= 6.6) || p.deaths > baseDeaths }, 8000)
    if (!t1 || t1.deaths > baseDeaths) { baseDeaths = t1?.deaths ?? baseDeaths; continue }
    await steer('Up')
    // press Left ~1 cell early (poll+steer latency ≈ a cell at ghost speed):
    // the buffer then turns exactly at (6,14), the first open-left cell. A
    // late press (y=13 witnesses) coasts past the tunnel and never wraps.
    const t2 = await until(p => { evidence(p); return p.pac.y <= 15.2 || p.deaths > baseDeaths }, 6000)
    if (!t2 || t2.deaths > baseDeaths) { baseDeaths = t2?.deaths ?? baseDeaths; continue }
    toTunnel ??= t2
    await steer('Left')
    const t3 = await until(p => {
        evidence(p)
        if (p.pac.y === 14 && p.pac.x >= 23) wrapped ??= { x: p.pac.x, y: p.pac.y }
        return (p.pac.y === 14 && p.pac.x >= 23) || p.deaths > baseDeaths
    }, 6000)
    if (!t3 || t3.deaths > baseDeaths) { baseDeaths = t3?.deaths ?? baseDeaths; continue }
    await steer('Down')
    // press Right early: col 22 is wall on every row but 20, so the buffer
    // must already be held when the run enters (21,20)
    const t4 = await until(p => { evidence(p); return p.pac.y >= 18.5 || p.deaths > baseDeaths }, 5000)
    if (!t4 || t4.deaths > baseDeaths) { baseDeaths = t4?.deaths ?? baseDeaths; continue }
    await steer('Right')
    const t5 = await until(p => { evidence(p); return p.pac.y === 20 && p.pac.x >= 25.5 || p.deaths > baseDeaths }, 5000)
    if (!t5 || t5.deaths > baseDeaths) { baseDeaths = t5?.deaths ?? baseDeaths; continue }
    await steer('Down')
    const descentScore = (await probe()).score
    won = await until(p => {
        evidence(p); eatDelta = p.score - descentScore
        if (ATE(p) && !ateAt) ateAt = { x: p.pac.x, y: p.pac.y }
        return ATE(p) || p.done || p.deaths > baseDeaths
    }, 8000, 60)
    if (!won || !ATE(won)) { baseDeaths = won?.deaths ?? baseDeaths; won = null } // died or derailed
}
rep.check('rail climbs col 6 to the tunnel row 14', !!toTunnel, `pac y=${toTunnel?.pac.y}`)
rep.check('the wrap tunnel carries the run to col 21', !!wrapped, wrapped ? `pac (${wrapped.x},${wrapped.y})` : 'never')
rep.check('the energizer at (23,26) is eaten', !!won && (sawPower || (eatDelta >= 50 && ateAt && ateAt.y >= 22 && ateAt.x >= 24)),
    `at (${ateAt?.x},${ateAt?.y}) +${eatDelta} power seen=${sawPower}`)
rep.check('the pellet frightens the ghosts', sawScared, `scared=${sawScared}`)
rep.check('the siren bed flips to the fright band on the energizer (#9377)', !sawScared || sirens.has('fright'),
    `sirens seen: ${[...sirens].join(',') || 'none'}`)

// pixel proof #1 while powered: the drawn wedge matches the logical head
const px1 = await pacPixels()
rep.check('drawn wedge matches logical head (in play)', px1.n >= 60 && px1.off >= 0 && px1.off <= 1.15,
    `yellows=${px1.n} off=${px1.off.toFixed(2)} cells`)

// 4 — powered ride: chase the nearest scared ghost; kills (+200 each) are
// evidence, their absence an honest note — the spec's die/restart legs stay
let kills = 0, killPts = 0, lastChain = '?', sawPopup = false
{
    let p = await probe()
    let prevS = p ? p.score : 0
    const end = Date.now() + 8000
    while (p && Date.now() < end && !p.done) {
        const t = p.ghosts.filter(g => g.state === 'scared').sort((g, h) =>
            ((g.x - p.pac.x) ** 2 + (g.y - p.pac.y) ** 2) -
            ((h.x - p.pac.x) ** 2 + (h.y - p.pac.y) ** 2))[0]
        if (!t) break // fright over (or death ended it) — the die leg takes over
        if (Math.abs(t.x - p.pac.x) > Math.abs(t.y - p.pac.y)) await steer(t.x < p.pac.x ? 'Left' : 'Right')
        else if (t.y !== p.pac.y) await steer(t.y < p.pac.y ? 'Up' : 'Down')
        await sleep(120)
        const q = await probe()
        if (!q) break
        if (q.score >= prevS + 200) {
            kills++; killPts += q.score - prevS // #5087: deltas ride 200/400/800/1600
            // #9546: the cabinet posts the rung as a value card — the probe
            // must show one up inside the 60t (~1 s) window, polled at 120 ms.
            if (typeof q.popups === 'number' && q.popups >= 1) sawPopup = true
        }
        prevS = q.score
        p = q
        if (typeof p.chain === 'number') lastChain = p.chain
    }
}
rep.info('ghosts eaten while powered', kills ? `${kills} (+${killPts}, chain rung ${lastChain})` : 'none this seed (advisory)')
if (kills > 0) {
    rep.check('the eaten ghost posts its chain value as a popup (#9546)', sawPopup, `kills=${kills} sawPopup=${sawPopup}`)
} else {
    rep.skip('value-card popup', 'no ghost eaten this seed (advisory)')
}
if (sawPower) {
    const exp = await until(p => p.power === 0, 9000)
    rep.check('the fright window expires on the world timer', !!exp && exp.power === 0, `power=${exp?.power}`)
} else {
    rep.skip('world-timer expiry', 'no live power counter this seed (the fright died with Pac-Man)')
}

// 5 — DIE: steer at the nearest active ghost until a life goes (cap 90 s)
const beforeDeath = await probe()
let died = null
{
    const budget = Date.now() + 90000
    while (Date.now() < budget) {
        const p = await probe()
        if (!p || p.done) { died = p; break }
        if (p.deaths > beforeDeath.deaths) { died = p; break }
        const t = p.ghosts
            .filter(g => g.state !== 'pen' && g.state !== 'eaten')
            .sort((g, h) => (g.x - p.pac.x) ** 2 + (g.y - p.pac.y) ** 2 - ((h.x - p.pac.x) ** 2 + (h.y - p.pac.y) ** 2))[0]
        if (t) {
            if (Math.abs(t.x - p.pac.x) > Math.abs(t.y - p.pac.y)) await steer(t.x < p.pac.x ? 'Left' : 'Right')
            else if (t.y !== p.pac.y) await steer(t.y < p.pac.y ? 'Up' : 'Down')
        }
        await sleep(120)
    }
}
rep.check('Pac-Man dies to a ghost', !!died && died.deaths > beforeDeath.deaths,
    `deaths ${beforeDeath.deaths} → ${died?.deaths} (lives ${died?.lives})`)

// respawn: the sim keeps driving with one life fewer
const res = await until(p => p.tick > (died?.tick ?? p.tick) + 30 && !p.done, 4000)
rep.check('respawn keeps the sim driving', !!res && !res.done && res.tick > (died?.tick ?? 0),
    res ? `tick=${res.tick} lives=${res.lives}` : 'no')

// 5b — the 1UP (#9628): the DebugKit cheat parks the score past the cabinet's
// 7,000 line (the same cheat precedent as leg 6's game-over); the live door
// pays the extra wedge on the next tick — the restart leg below re-arms it.
const preUp = await probe()
const up1 = await page.evaluate(() => {
    if (!window.__dbg) return 'no-dbg'
    window.__dbg.act('Score → 7500')
    return 'ok'
})
const paid = await until(p => p.extraLife === 1, 3000)
rep.check('the 7,000-point 1UP pays the extra wedge', up1 === 'ok' && !!paid && paid.lives === (preUp?.lives ?? 3) + 1,
    paid ? `lives ${preUp?.lives} → ${paid.lives}` : `act=${up1}`)

// 6 — game over → restart with a real key. The DebugKit cheat ends the run
// deterministically (three natural deaths would triple the drive time); the
// restart leg itself is all real keys.
const over = await page.evaluate(() => {
    if (!window.__dbg) return 'no-dbg'
    window.__dbg.act('Force game over')
    return 'ok'
})
const doneP = await until(p => p.done, 1500)
rep.check("game over shows `done`", over === 'ok' && !!doneP && doneP.done, `act=${over}`)
await release()
await page.keyboard.press('ArrowLeft')
const fresh = await until(p => !p.done && !p.attract && p.score === 0 && p.lives === 3 && p.extraLife === 0, 4000)
rep.check('a real key restarts the run (score 0, lives 3, 1UP re-armed)', !!fresh && !fresh.done && !fresh.attract &&
    fresh.score === 0 && fresh.lives === 3 && fresh.extraLife === 0,
    fresh ? `score=${fresh.score} lives=${fresh.lives} extraLife=${fresh.extraLife} attract=${fresh.attract}` : 'no')
const t1 = await probe()
await sleep(500)
const t2 = await probe()
rep.check('the restarted run drives on', t2.tick > t1.tick, `tick ${t1.tick} → ${t2.tick}`)

// 6b — the 1UP's real crossing (#9628): the fresh run's row 23 pays dots
// again (resetLevel restored them; leg 2 proved this exact path) — park the
// score one dot below the cabinet's line and the next pellet crosses it: the
// extra wedge lands, and the award never repeats this game (the law in
// pacmancheck; here the DOOR is proven end to end in a real browser).
const preUp2 = await probe()
const up2 = await page.evaluate(() => {
    if (!window.__dbg) return 'no-dbg'
    window.__dbg.act('Score → 6990')
    return 'ok'
})
const paid2 = await until(p => p.extraLife === 1, 6000)
rep.check('the next dot crosses the 1UP line (fresh run)', up2 === 'ok' && !!paid2 &&
    paid2.lives === (preUp2?.lives ?? 3) + 1 && paid2.score >= 7000,
    paid2 ? `lives ${preUp2?.lives} → ${paid2.lives} score=${paid2.score}` : `act=${up2}`)

// pixel proof #2 after the restart: the wedge is drawn at its logical cell
const px2 = await pacPixels()
rep.check('drawn wedge matches logical head (after restart)', px2.n >= 60 && px2.off >= 0 && px2.off <= 1.15,
    `yellows=${px2.n} off=${px2.off.toFixed(2)} cells`)

// 7 — the two-player alternate (#9546 round 4): the DebugKit coins the seat up
// through the REAL start door, one cheat life passes it through the REAL death
// door, and WASD drives seat 2 (Jon 2026-10-11: two players is a desktop
// keyboard option — no second on-screen touchpad; the pad never rides seat 2).
await release()
const coin = await page.evaluate(() => {
    if (!window.__dbg) return 'no-dbg'
    window.__dbg.act('2P: coin up')
    return 'ok'
})
const c2 = await until(p => p.twoPlayer === true && p.turn === 1 && p.lives === 3 && p.score === 0 && !p.done && !p.attract, 3000)
rep.check('the second coin slots the alternate (seat 1, fresh lives, score 0)',
    coin === 'ok' && !!c2, c2 ? `turn=${c2.turn} lives=${c2.lives} score=${c2.score}` : `act=${coin}`)

// park the counter one capture from the hand-off, then steer at the nearest
// ghost (leg 5's machinery) until the seat law fires in the live loop.
const oneLife = await page.evaluate(() => {
    if (!window.__dbg) return 'no-dbg'
    window.__dbg.act('Lives → 1')
    return 'ok'
})
const preHandoff = await probe()
let handed = null
{
    const budget = Date.now() + 60000
    while (Date.now() < budget) {
        const p = await probe()
        if (!p || p.done) break
        if (p.turn === 2) { handed = p; break }
        const t = p.ghosts
            .filter(g => g.state !== 'pen' && g.state !== 'eaten')
            .sort((g, h) => (g.x - p.pac.x) ** 2 + (g.y - p.pac.y) ** 2 - ((h.x - p.pac.x) ** 2 + (h.y - p.pac.y) ** 2))[0]
        if (t) {
            if (Math.abs(t.x - p.pac.x) > Math.abs(t.y - p.pac.y)) await steer(t.x < p.pac.x ? 'Left' : 'Right')
            else if (t.y !== p.pac.y) await steer(t.y < p.pac.y ? 'Up' : 'Down')
        }
        await sleep(120)
    }
}
rep.check("P1's last death passes the seat — maze and score intact",
    oneLife === 'ok' && !!handed && handed.turn === 2 && handed.lives === 3 && !handed.done &&
    handed.score >= (preHandoff?.score ?? 0),
    handed ? `turn=${handed.turn} lives=${handed.lives} score ${preHandoff?.score}→${handed.score}` : `act=${oneLife}`)

// WASD drives seat 2: wait for the respawn, hold W, and the respawning Pac
// climbs out of row 23 at col 6's opening (leg 2 proved that exact turn with
// the arrows). The held key rides through any mid-climb capture — seat 2's
// keyboard state is the shell's, not the sim's.
await until(p => p.phase === '' && !p.done, 6000)
await page.keyboard.down('KeyW')
const climbed = await until(p => p.pac.y < 23, 8000)
await page.keyboard.up('KeyW')
rep.check('W/A/S/D drives seat 2 (Pac climbs out of row 23)', !!climbed && climbed.pac.y < 23,
    climbed ? `y=${climbed.pac.y}` : 'never')

// the real key path: the terminal returns to attract, and '2' coins the
// alternate from the cabinet screen itself — no debug door involved.
await page.evaluate(() => { if (window.__dbg) window.__dbg.act('Force game over') })
const backHome = await until(p => p.attract === true, 6000)
await page.keyboard.press('Digit2')
const realCoin = await until(p => p.twoPlayer === true && p.turn === 1 && p.lives === 3 && p.score === 0 && !p.done, 3000)
rep.check("the real '2' key coins the alternate from attract", !!backHome && !!realCoin,
    realCoin ? `turn=${realCoin.turn} lives=${realCoin.lives}` : `attract=${!!backHome}`)

await release()
rep.check('zero page errors across the whole ride', errors === 0, `errors=${errors}`)
await rep.exit(browser)
