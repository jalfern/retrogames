#!/usr/bin/env node
// grindrestcheck — #11578: the contract's snapshot/restore tell the truth.
//
// The law this check pins, on the LIVE page (both surfaces):
//   1. The lobby refuses. The cabinet logs a word per PLAYED tick, so a pack
//      taken in attract (or any non-play screen / tumble / finished run) can
//      only ever be rejected by validRun ("the log spans the run from tick 0 —
//      exact"). snapshot() must refuse at the source — null, never a dead pack.
//   2. A live-run pack passes the game's OWN validator (validRun, imported
//      from sim.js in-page) — the contract and the waiting line ride one law.
//   3. The issue's repro works: snapshot → mutate → restore MOVES the rider
//      (the teleport a QA session needs to reach a far park by script).
//   4. restore resumes the EXACT tick — hash-identical, twice (#381) — and
//      says so: restored:true.
//   5. A rejected pack reports restored:false, leaves the sim untouched, and
//      does NOT land the view sidecar (the old silent no-op repainted the
//      view against the untouched sim while the tick stood still).
// Zero page errors throughout.
import { launch, openGame, Report, requireDevServer } from './lib/harness.mjs'

const BASE = process.env.GRIND_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/grind-city`
await requireDevServer(BASE)
const browser = await launch()
// start:false — the lobby is leg 1's subject, not a nuisance to dismiss.
// (And ArrowRight would only cycle the mode card here — #8321's lobby law.)
const page = await openGame(browser, { url: BASE, hook: '__grindTest', wait: 500 })
const r = new Report('grindrestcheck')
const errors = []
page.on('pageerror', (e) => { errors.push(String(e)) })

// ── 1. THE LOBBY REFUSES ────────────────────────────────────────────────────
const lobby = await page.evaluate(() => ({
    game: window.__game.snapshot(),
    test: window.__grindTest.snapshot(),
    attract: window.__game.state().attract,
}))
r.check('the page loads into the attract lobby', lobby.attract === true)
r.check('__game.snapshot() refuses outside a live run (#11578)', lobby.game === null, JSON.stringify(lobby.game))
r.check('__grindTest.snapshot() speaks the same law', lobby.test === null, JSON.stringify(lobby.test))

// ── 2. THE SCRIPT-FRIENDLY DROP-IN ──────────────────────────────────────────
// reset() + step() is the harness path into a run (the card-picker tap is
// canvas-drawn and script-hostile — a coordinate tap dismisses to the
// default line, #11578's own note).
const dropped = await page.evaluate(() => {
    const g = window.__game
    g.reset(7)
    g.step({ right: 1 }, 90)
    const st = g.state()
    return { attract: st.attract, phase: st.phase, tick: st.tick }
})
r.check('reset()+step() drops into a live run', dropped.attract === false && dropped.phase === 'play', JSON.stringify(dropped))

// ── 3. THE LIVE PACK IS THE GAME'S OWN LAW'S PACK ───────────────────────────
const live = await page.evaluate(async () => {
    const sim = await import('/retrogames/src/games/GrindCity/sim.js')
    const s = window.__game.snapshot()
    return {
        has: s !== null && s !== undefined,
        valid: s ? sim.validRun(s.r) : false,
        span: s ? s.r.log.length === s.r.tick : false,
        tick: s ? s.r.tick : -1,
    }
})
r.check('a live-run snapshot is non-null', live.has === true)
r.check('the contract pack passes validRun — the waiting line\'s own law', live.valid === true, `tick=${live.tick}`)
r.check('the pack log spans the run from tick 0', live.span === true)

// ── 4. THE ISSUE'S REPRO, FIXED: teleport by mutate+restore ─────────────────
const tele = await page.evaluate(() => {
    const g = window.__game
    const s = g.snapshot()
    s.r.sim.x = 495.5; s.r.sim.z = 0; s.r.sim.y = 5.45   // the issue's legal mutation — the viaduct deck
    const ret = g.restore(s)
    const st = g.state()
    return { restored: ret.restored, stX: st.x, stZ: st.z, stT: st.tick }
})
r.check('restore reports the resume landed', tele.restored === true, JSON.stringify(tele))
r.check('the mutate+restore teleport MOVES the rider (#11578)', Math.abs(tele.stX - 495.5) < 1e-6 && tele.stZ === 0, `x=${tele.stX} z=${tele.stZ}`)

// ── 5. EXACT-TICK RESUME, THROUGH THE LIVE CONTRACT ─────────────────────────
// The QA hook's raw-pack surface: pack at tick T, ride 30 ticks past it,
// restore the same pack twice — the second resume must land hash-identical
// (pure + seeded sim, #381's deep-copy law) at exactly T.
const exact = await page.evaluate(() => {
    const g = window.__game
    const t = window.__grindTest
    const pack = t.snapshot()
    const h1 = t.restore(pack)
    g.step({}, 30)
    const h2 = t.restore(pack)
    return { ok1: h1.restored, ok2: h2.restored, same: h1.hash === h2.hash, tick: h2.tick === pack.tick }
})
r.check('the QA-hook restore lands and reports', exact.ok1 === true && exact.ok2 === true)
r.check('restore resumes the EXACT tick — hash-identical, twice (#381)', exact.same === true && exact.tick === true)

// ── 6. A REJECTED PACK SAYS SO — AND TOUCHES NOTHING ────────────────────────
// (The loop is held by leg 5's step() — the reads below are tick-stable.)
const junk = await page.evaluate(() => {
    const g = window.__game
    const before = g.state()
    const ret = g.restore({ r: { v: 999, ms: 1 }, v: { visCarve: 9 } })
    const after = g.state()
    const gt = window.__grindTest.restore({ v: 999 })
    return {
        restored: ret.restored,
        tickSame: before.tick === after.tick,
        carveSame: before.carve === after.carve,   // the sidecar must NOT repaint a failed resume
        gtRestored: gt.restored,
    }
})
r.check('a rejected pack reports restored:false (#11578)', junk.restored === false, JSON.stringify(junk))
r.check('a rejected resume leaves the sim untouched', junk.tickSame === true)
r.check('a rejected resume does not land the view sidecar', junk.carveSame === true)
r.check('the QA-hook restore speaks the same law', junk.gtRestored === false)

// ── 7. ZERO PAGE ERRORS ─────────────────────────────────────────────────────
await page.evaluate(() => window.__game.release())
r.check('zero page errors across the drive', errors.length === 0, errors.slice(0, 2).join(' | '))

r.exit(browser)
