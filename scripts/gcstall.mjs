// gcstall — #8322 (GRIND CITY squad slice): the stall numbers, measured.
//
// Jon's words (#7803, Added item 1 — "the biggest one"): "It needs to feel a
// bit faster, you still stall too quickly and it's hard to get going fast
// again." The slice prescribes the measurement exactly:
//
//   M1 — how long a rider keeps speed with no input (coast time);
//   M2 — how many pushes from a stall back to cruising;
//   M3 — how often a normal line ends in a stall (baseline runs, one per
//        level card that carries a frozen baseline).
//
// The amended bill (director pass 22, Jon's 07:59Z word on #7803 — the feel
// reference clip's four targets, measured the same way):
//
//   T1 coast      — seconds from line speed (6.5) to HALF speed (3.25), no
//                   input (the reference holds line speed 7+ s untouched);
//                   rides M1's instrument (the half-speed crossing).
//   T2 recover    — presses AND seconds from the stall floor back to line
//                   speed; rides M2 (the held kick = one press; the tap
//                   rhythms are counted, labelled).
//   T3 line cost  — share of time a button is down and how many at once,
//                   over the recorded streams (the reference: a little over
//                   half the time once the line starts, usually direction +
//                   one face button, seldom more than two); M4.
//   T4 forgiveness — how late can a press be and still count (before a
//                   landing, before reaching a rail); the reference idea is
//                   THPS1's ~20-frame input buffer / wallride trigger; M5.
//
//
// Node-first and headless: the sim is pure (sim.js + park.js, zero deps, zero
// Math.random), and the baseline runs are the repo's OWN frozen pad streams
// (scripts/lib/grindbaseline-streams.mjs — recorded headless in Node at seed 7
// from the game's driving brains; the same text feeds the same sim on any
// commit). No browser, no dev server.
//
// Vocabulary (the sim's own):
//   cruise  = 6.5 m/s — the README's cruise number (slice-31's coast law).
//   stall   = the crawl floor: speed < CRUISE_MIN·1.02. On flat ground the
//             floor law lifts any board under CRUISE_MIN back to it, so a
//             rider at the floor has zero momentum headroom — the README's
//             "stalled-crawl stretch between features".
//
// Method notes (honest labels for the PR table):
//   M1/M2 ride slice 29/31's PROVEN DEAD-FLAT stretch (x -24, z -12) and
//   re-seat the rider on it every tick, so the measured law is the roll/push
//   law itself and not the terrain the stretch happens to run into. The
//   flatness of the anchor is asserted, not assumed.
//   M3 replays the frozen RUNS table from scripts/grindbaseline.mjs verbatim
//   (id → stream/seed/ticks/stage); a run's terminal speed is its speed at the
//   last PLAY tick. Stages 1–5 carry no frozen baseline in the repo's own
//   table — the coverage line says so rather than inventing runs.
//
// Run: npm run gcstall [--json]

import { readFileSync } from 'node:fs'
import { makeGame, step, stateOf, CRUISE_MIN, PUSH_CAP, compressFresh, COMPRESS_HOLD, COMPRESS_FADE } from '../src/games/GrindCity/sim.js'
import { parkHeight, gradAt, RAILS } from '../src/games/GrindCity/park.js'
import { makeBot, botPad } from '../src/games/GrindCity/planner.js'
import { makeSearchBot, searchPad } from '../src/games/GrindCity/search.js'
import { CHARS, STREAMS } from './lib/grindbaseline-streams.mjs'

const JSON_OUT = process.argv.includes('--json')

// ---- the game's own numbers ------------------------------------------------
const CRUISE = 6.5                 // the README's cruise (slice-31 law's own number)
const STALL_AT = CRUISE_MIN * 1.02 // the crawl floor band — "stalled"
const SEEDS = [5, 7, 11, 23, 42]   // slice-31's seed set (the carry law's witnesses)
const ANCHOR = { x: -24, z: -12, heading: -Math.PI / 2 }

// The frozen baseline runs (scripts/grindbaseline.mjs RUNS, verbatim mapping —
// the browser script records tiles; the STREAMS are the runs' bodies).
const RUNS = [
    { id: 'flat', stream: 'v5', seed: 7, ticks: 700, stage: 0 },
    { id: 'rail', stream: 'v4', seed: 7, ticks: 1400, stage: 0 },
    { id: 'flip', stream: 'v3', seed: 7, ticks: 600, stage: 0 },
    { id: 'ramp', stream: 'v10', seed: 7, ticks: 1030, stage: 0 },
    { id: 'line', stream: 'v0', seed: 7, ticks: 1010, stage: 0 },
    { id: 'east', stream: 'v5', seed: 7, ticks: 760, stage: 6 },
    { id: 'east2', stream: 'v5', seed: 7, ticks: 760, stage: 7 },
    { id: 'east3', stream: 'v5', seed: 7, ticks: 760, stage: 8 },
    { id: 'ladder', stream: 'man', seed: 7, ticks: 575, stage: 0 },   // rider pivot seats via the harness in the browser; the speed law measured here is the rig-default sim (the rider trade law is byte-identical by the slice's own contract)
    { id: 'bar', stream: 'v12', seed: 7, ticks: 2200, stage: 0 },
]

const padAt = (pat, i) => {
    const b = CHARS.indexOf(pat[i])
    const m = b < 0 ? 0 : b
    return { left: !!(m & 1), right: !!(m & 2), up: !!(m & 4), down: !!(m & 8), a: !!(m & 16), b: !!(m & 32) }
}

// ---- the flat instrument ----------------------------------------------------
const flatGame = (sd, speed) => {
    const s = makeGame(sd, 'run')
    s.phase = 'play'
    s.x = ANCHOR.x; s.z = ANCHOR.z; s.y = parkHeight(ANCHOR.x, ANCHOR.z)
    s.heading = ANCHOR.heading; s.speed = speed; s.vy = 0; s.air = false
    return s
}
const reseated = (s) => {
    s.x = ANCHOR.x; s.z = ANCHOR.z; s.y = parkHeight(ANCHOR.x, ANCHOR.z)
    s.heading = ANCHOR.heading; s.vy = 0; s.air = false
}
const seatFlat = (() => {
    const g = gradAt(ANCHOR.x, ANCHOR.z)
    const gm = Math.hypot(g.gx ?? g.x ?? 0, g.gz ?? g.z ?? 0)
    if (!(gm < 0.18)) { console.error(`gcstall: the anchor (-24,-12) is NOT dead-flat (gm=${gm.toFixed(3)}) — the instrument moved; re-prove the stretch`); process.exit(1) }
    return gm
})()

// ---- M1: coast time, no input, from cruise ----------------------------------
// Measured directly: the rider coasts on the re-seated flat until the crawl
// floor takes them. Per-seed, then the band across seeds. T1 rides the same
// sweep at the HALF-speed cut (CRUISE/2 = 3.25 m/s — Jon's reference target).
const HALF_AT = CRUISE / 2
const coastToStall = (sd, v0) => {
    const s = flatGame(sd, v0)
    let halfTicks = -1
    for (let t = 0; t < 60 * 240; t++) {          // 240 s cap — the law reaches the floor near 72–90 s
        step(s, {})
        reseated(s)
        if (halfTicks < 0 && s.speed < HALF_AT) halfTicks = t + 1
        if (s.speed < STALL_AT) return { ticks: t + 1, secs: (t + 1) / 60, halfTicks, v0 }
    }
    return { ticks: -1, secs: Infinity, halfTicks, v0 }
}
const retain1s = (sd, v0) => {                     // the slice-31 cross-check: 60 ticks of coast
    const s = flatGame(sd, v0)
    for (let t = 0; t < 60; t++) { step(s, {}); reseated(s) }
    return s.speed / v0
}

// ---- M2: pushes from the stall back to cruising ------------------------------
// The sim's push is a HELD kick (B, continuous while held and under the cap),
// so the honest unit is seconds of kick. From the crawl floor (2.2 = the stall
// state) to cruise (6.5) and to the push cap's edge (PUSH_CAP − 0.1).
// T2 (Jon's "how many PUSHES"): the held kick IS one press — the streams' own
// kick style confirms it (the frozen runs hold B in 7–46-tick strokes, v12's
// bar run mashes 1-tick taps). The tap rhythms below count presses the way a
// player who taps instead of holding would pay: a press = H ticks held, then
// R ticks released. The seconds are the rhythm-free number; the press count
// rides the labelled rhythm.
const pushTime = (sd, target) => {
    const s = flatGame(sd, CRUISE_MIN)
    for (let t = 0; t < 60 * 30; t++) {
        step(s, { b: true })
        reseated(s)
        if (s.speed >= target) return (t + 1) / 60
    }
    return Infinity
}
const pushTaps = (sd, target, H, R) => {
    const s = flatGame(sd, CRUISE_MIN)
    for (let c = 0; c < 4000; c++) {                 // 4000 cycles cap (~66 s at the 5 Hz rhythm)
        for (let k = 0; k < H; k++) {
            step(s, { b: true }); reseated(s)
            // a press = one held stroke of H ticks: cycle c contributes H of them
            if (s.speed >= target) return { presses: c * H + k + 1, secs: (c * (H + R) + k + 1) / 60 }
        }
        for (let k = 0; k < R; k++) {
            step(s, {}); reseated(s)
            if (s.speed >= target) return { presses: (c + 1) * H, secs: (c * (H + R) + H + k + 1) / 60 }
        }
    }
    return { presses: -1, secs: Infinity }
}

// ---- M3: stall-termination over the frozen baseline runs ---------------------
// The frozen streams are OPEN-LOOP recordings (grindbaseline's own law: "the
// same text feeds the same sim on any commit — and where a commit changed the
// route under the same pads, the route-changed mark is the honest report, not
// a bug" #7800). A physics slice therefore drifts them: the BEFORE snapshot
// below is this slice's measured baseline (ROLL 0.015 / PUSH_GAIN 1.3, the
// repo's own frozen table), and a run whose shape moved against it carries
// DRIFT — its terminal speed measures pad staleness, not feel.
const BEFORE = {
    flat: { playTicks: 700, end: 5.33, max: 9.88 },
    rail: { playTicks: 1400, end: 0.58, max: 11.28 },
    flip: { playTicks: 600, end: 2.92, max: 9.88 },
    ramp: { playTicks: 1020, end: 7.1, max: 10.78 },
    line: { playTicks: 1043, end: 7.43, max: 11.28 },
    east: { playTicks: 760, end: 2.74, max: 9.85 },
    east2: { playTicks: 760, end: 2.74, max: 9.85 },
    east3: { playTicks: 760, end: 2.74, max: 9.85 },
    ladder: { playTicks: 575, end: 0.93, max: 9.53 },
    bar: { playTicks: 2200, end: 5.0, max: 5.23 },
}
const runBaseline = (run) => {
    const pat = STREAMS[run.stream]
    if (!pat || pat.length < run.ticks) throw new Error(`gcstall: stream ${run.stream} shorter than run ${run.id} (${run.ticks})`)
    const g = makeGame(run.seed, 'run', run.stage)
    g.phase = 'play'
    let lastPlaySpeed = null, maxSpeed = 0, floorTicks = 0, firstFloor = null, playTicks = 0
    for (let t = 0; t < run.ticks; t++) {
        step(g, padAt(pat, t))
        if (g.phase !== 'play') break               // the run ended (won/over) — its last play tick is the terminal
        playTicks++
        const v = g.speed
        if (v > maxSpeed) maxSpeed = v
        if (t >= 60 && v < STALL_AT) { floorTicks++; if (firstFloor === null) firstFloor = t }
        lastPlaySpeed = v
    }
    const b = BEFORE[run.id]
    const drift = b !== undefined && (playTicks !== b.playTicks || Math.abs((lastPlaySpeed ?? 0) - b.end) > 0.15 || Math.abs(maxSpeed - b.max) > 0.15)
    return {
        id: run.id, stage: run.stage, stream: run.stream, ticks: run.ticks, playTicks,
        won: !!g.won, endPhase: g.phase,
        maxSpeed: +maxSpeed.toFixed(2), endSpeed: lastPlaySpeed === null ? null : +lastPlaySpeed.toFixed(2),
        endsStalled: lastPlaySpeed !== null && lastPlaySpeed < STALL_AT,
        floorFrac: playTicks ? +(floorTicks / playTicks).toFixed(3) : 0,
        firstFloorTick: firstFloor, drift,
    }
}

// ---- M3b: the closed-loop runs — the game's OWN brains, live ------------------
// A player is a closed loop: the brain reads the state and adapts. The frozen
// pads cannot show that under a physics move (they are open-loop recordings),
// so the feel metric drives the repo's own brains: the planner's witness line
// (makeBot(0) + botPad — the v0 win line, grindcheck's own witness) rides
// every PLAZA card (stages 0–5 share the plaza's ground), and the search bot
// (makeSearchBot + searchPad — the deep witness) rides stage 0. The EAST cards
// (6–8) carry no live brain in the repo — their frozen pads stay the only
// instrument, and the coverage line says so.
const closedRun = (stageIdx, drive, cap = 7200) => {
    const g = makeGame(7, 'run', stageIdx)
    g.phase = 'play'
    let lastPlaySpeed = null, maxSpeed = 0, floorTicks = 0, firstFloor = null, playTicks = 0, t = 0
    let downTicks = 0   // #10852 M4b — the closed-loop input share (T3) counts here, on the LIVE hands
    // the witness law's own shape: step until done or the cap — a tumble is
    // ridden through, not a stop (speed metrics count play ticks only)
    while (!g.done && t++ < cap) {
        const p = drive(g)
        step(g, p)
        if (g.phase === 'play') {
            playTicks++
            // #10852 M4b — count the pad the brain actually played (same 60 Hz,
            // any-button count M4 uses on the frozen streams)
            const n = (p.left ? 1 : 0) + (p.right ? 1 : 0) + (p.up ? 1 : 0) + (p.down ? 1 : 0) + (p.a ? 1 : 0) + (p.b ? 1 : 0)
            if (n > 0) downTicks++
            const v = g.speed
            if (v > maxSpeed) maxSpeed = v
            if (playTicks >= 60 && v < STALL_AT) { floorTicks++; if (firstFloor === null) firstFloor = playTicks }
            lastPlaySpeed = v
        }
    }
    return {
        stage: stageIdx, ticks: t - 1, playTicks, won: !!g.won, done: !!g.done, score: g.score, endPhase: g.phase,
        maxSpeed: +maxSpeed.toFixed(2), endSpeed: lastPlaySpeed === null ? null : +lastPlaySpeed.toFixed(2),
        endsStalled: lastPlaySpeed !== null && lastPlaySpeed < STALL_AT,
        floorFrac: playTicks ? +(floorTicks / playTicks).toFixed(3) : 0,
        firstFloorTick: firstFloor,
        downShare: playTicks ? +(downTicks / playTicks).toFixed(3) : 0,   // #10852 M4b
    }
}

// ---- measure ------------------------------------------------------------------
const m1 = {}
for (const v0 of [CRUISE, 8.0]) {
    const per = SEEDS.map((sd) => coastToStall(sd, v0))
    const secs = per.map((r) => r.secs)
    const half = per.map((r) => r.halfTicks / 60)
    m1[v0] = {
        perSeedSecs: per.map((r) => +r.secs.toFixed(1)),
        secs: +(secs.reduce((a, b) => a + b, 0) / secs.length).toFixed(1),
        seedInvariant: Math.max(...secs) - Math.min(...secs) < 0.2,
        // T1 — the half-speed cut (3.25 m/s): the reference's "holds line
        // speed" question, in our own seconds.
        halfAt: HALF_AT,
        perSeedHalfSecs: half.map((v) => +v.toFixed(1)),
        halfSecs: +(half.reduce((a, b) => a + b, 0) / half.length).toFixed(1),
    }
}
const retain = SEEDS.map((sd) => +retain1s(sd, CRUISE).toFixed(4))

const m2 = {}
for (const [label, target] of [['toCruise6.5', CRUISE], ['toCapEdge', PUSH_CAP - 0.1]]) {
    const per = SEEDS.map((sd) => pushTime(sd, target))
    // T2 — the held kick is ONE press; the tap rhythms count the presses a
    // tapper pays (labelled: the count rides the rhythm, the seconds don't).
    const tapsV12 = SEEDS.map((sd) => pushTaps(sd, target, 1, 1))   // the streams' own 1-tick tap (v12's bar-run style)
    const taps5hz = SEEDS.map((sd) => pushTaps(sd, target, 6, 6))   // a steady 5-press-per-second rhythm
    m2[label] = {
        target, perSeedSecs: per.map((v) => +v.toFixed(2)),
        secs: +(per.reduce((a, b) => a + b, 0) / per.length).toFixed(2),
        seedInvariant: Math.max(...per) - Math.min(...per) < 0.15,
        heldPresses: 1,
        taps: {
            v12: { rhythm: '1-tick tap / 1-tick rest (the frozen streams\' own tap style)', presses: tapsV12.map((r) => r.presses), secs: +(tapsV12.reduce((a, r) => a + r.secs, 0) / tapsV12.length).toFixed(2) },
            steady5hz: { rhythm: '6-tick press / 6-tick rest (~5 presses/s)', presses: taps5hz.map((r) => r.presses), secs: +(taps5hz.reduce((a, r) => a + r.secs, 0) / taps5hz.length).toFixed(2) },
        },
    }
}

const m3 = RUNS.map(runBaseline)
const stalled = m3.filter((r) => r.endsStalled)
const drifted = m3.filter((r) => r.drift)

// The closed-loop runs: the witness brain on every PLAZA card (stages 0–5
// share the plaza's ground — one run per card), the searcher on stage 0.
// Each brain is made ONCE per run — it carries its own state across ticks.
const plazaCardRun = (stage) => {
    const b = makeBot(0)
    return closedRun(stage, (g) => botPad(stateOf(g), b))
}
const m3b = [0, 1, 2, 3, 4, 5].map(plazaCardRun)
const m3Search = (() => {
    const sb = makeSearchBot()
    return { id: 'searcher', ...closedRun(0, (g) => searchPad(g, sb)) }
})()

// ---- M4: line cost — the recorded lines' own input share (T3) -----------------
// Jon's feel reference (CLIPS.md, sampled by eye at 4 Hz): once a line starts,
// a button is held a little over half the time (55–60%), usually a direction
// plus one face button, seldom more than two at once. The frozen streams hold
// EVERY input tick at 60 Hz, so ours is counted exactly, not sampled. Honest
// label: the streams are the repo's hand-crafted witness pads, not human play —
// the share is a floor, not a census. Physics-independent: the same text feeds
// the same sim on any commit, so this measures the recorded pads, not the roll
// law (before = after by construction; the label says so).
const runCost = (run) => {
    const pat = STREAMS[run.stream]
    const g = makeGame(run.seed, 'run', run.stage)
    g.phase = 'play'
    let playTicks = 0, downTicks = 0
    const hist = [0, 0, 0, 0]                     // 0, 1, 2, 3+ buttons down
    for (let t = 0; t < run.ticks; t++) {
        const p = padAt(pat, t)
        step(g, p)
        if (g.phase !== 'play') break
        playTicks++
        const n = (p.left ? 1 : 0) + (p.right ? 1 : 0) + (p.up ? 1 : 0) + (p.down ? 1 : 0) + (p.a ? 1 : 0) + (p.b ? 1 : 0)
        if (n > 0) downTicks++
        hist[Math.min(3, n)]++
    }
    return {
        id: run.id, stream: run.stream, playTicks,
        downShare: +(downTicks / playTicks).toFixed(3),
        histShare: hist.map((h) => +(h / playTicks).toFixed(3)),
    }
}
const m4 = RUNS.map(runCost)

// ---- M5: forgiveness — how late can a press still count (T4) ------------------
// The reference idea (THPS1 mechanics guide, via the director's mapping): an
// input buffer and a ~20-frame wallride trigger window. Three windows live in
// our sim, measured here — not read off constants:
//   F1 the landing grace: a manual press within MANUAL_GRACE of touchdown
//      still counts (sweep the press lateness; the window is measured, and the
//      armed manualT is read off the state as the cross-check).
//   F2 the rail latch: the trigger is PRESS-FREE — the rail catches a
//      descending rider inside GRIND_LL/GRIND_DY with |along| >= 1.6 (sweep
//      the offset and the gates; the window in metres/frames is measured).
//   F3 the stomp press: the optional ↓ at the bite is priced by hold age —
//      COMPRESS_HOLD full, COMPRESS_FADE linear to zero (compressFresh is the
//      sim's own exported law; the live vt trace below proves the bite pays
//      it).
const graceRun = (sd, d) => {
    // ollie on the proven flat (pure vertical: x/z re-seated, y/vy/air free),
    // then press a for ONE tick at landed + d; the manual must start on it.
    const s = flatGame(sd, CRUISE)
    step(s, { a: true })
    if (!s.air) throw new Error('gcstall M5: the ollie never left the ground — the instrument moved')
    let landed = -1
    for (let t = 1; t < 60 * 30; t++) {
        step(s, {})
        s.x = ANCHOR.x; s.z = ANCHOR.z
        if (s.grind) throw new Error('gcstall M5: the anchor latched a rail mid-flight — the instrument moved')
        if (!s.air) { landed = t; break }
    }
    if (landed < 0) throw new Error('gcstall M5: the rider never landed')
    const armed = s.manualT                       // the grace the sim armed at land()
    for (let t = 1; t <= d; t++) {
        step(s, t === d ? { a: true } : {})
        s.x = ANCHOR.x; s.z = ANCHOR.z
    }
    return { manual: !!s.manual, armed }
}
const m5f1 = SEEDS.map((sd) => {
    let maxD = 0, armed = null
    for (let d = 1; d <= 24; d++) {
        const r = graceRun(sd, d)
        if (armed === null) armed = r.armed
        if (r.manual) maxD = d
    }
    return { seed: sd, windowFrames: maxD, windowSecs: +(maxD / 60).toFixed(3), armedGrace: armed }
})
const latchSeat = (sd, d, opts = {}) => {
    // airborne, offset d m perpendicular from the plaza rail's midpoint,
    // descending, riding ALONG the rail — the seat tryLatch's own gates read
    const g = makeGame(sd, 'run')
    g.phase = 'play'
    const r = RAILS.find((rr) => rr.id === 'plaza')
    const mx = (r.ax + r.bx) / 2, mz = (r.az + r.bz) / 2, my = (r.ay + r.by) / 2
    const L = Math.hypot(r.bx - r.ax, r.bz - r.az)
    const dx = (r.bx - r.ax) / L, dz = (r.bz - r.az) / L
    g.x = mx + d * -dz; g.z = mz + d * dx; g.y = my + (opts.dy ?? 0.25)
    g.heading = Math.atan2(dz, dx)
    g.speed = opts.speed ?? CRUISE; g.vy = opts.vy ?? -0.3; g.air = true
    if (opts.cAge !== undefined) g.cAge = opts.cAge
    step(g, opts.down ? { down: true } : {})
    return g.grind ? { latched: true, vt: +g.grind.vt.toFixed(3) } : { latched: false }
}
const m5f2 = (() => {
    const sweep = [0.3, 0.5, 0.59, 0.61, 0.7, 0.9].map((d) => ({ d, latched: latchSeat(7, d).latched }))
    const maxLatched = Math.max(...sweep.filter((r) => r.latched).map((r) => r.d))
    const gates = {
        rising: latchSeat(7, 0.3, { vy: 1.5 }).latched,       // the gate reads the POST-GRAVITY vy: a rising rider (1.5 − G/60 > 0.6) is refused — the latch waits for the descent
        tooHigh: latchSeat(7, 0.3, { dy: 0.5 }).latched,      // over the 0.42 m vertical tolerance
        tooSlow: latchSeat(7, 0.3, { speed: 1.5 }).latched,   // |along| < 1.6 — no ride to catch
    }
    return { sweep, maxLatchedM: maxLatched, gates }
})()
const m5f3 = (() => {
    const ages = [0, 0.1, 0.25, 0.35, 0.45, 0.55, 0.7]
    const bare = latchSeat(7, 0.3, { down: false })
    const rows = ages.map((age) => ({
        age, fresh: +compressFresh(age).toFixed(3),
        vt: latchSeat(7, 0.3, { down: true, cAge: age }).vt,
    }))
    return { bareVt: bare.vt, rows, holdS: COMPRESS_HOLD, fadeS: COMPRESS_FADE }
})()

// ---- report -------------------------------------------------------------------
if (JSON_OUT) {
    console.log(JSON.stringify({ anchorFlatnessGm: +seatFlat.toFixed(4), cruise: CRUISE, stallAt: +STALL_AT.toFixed(3), cruiseMin: CRUISE_MIN, pushCap: PUSH_CAP, m1Coast: m1, retain1sFromCruise: retain, m2Push: m2, m3Runs: m3, m3StalledEnds: stalled.length, m3Total: m3.length, m3Drifted: drifted.length, m3bPlazaCards: m3b, m3bSearcher: m3Search, m4LineCost: m4, m5Forgiveness: { landingGrace: m5f1, railLatch: m5f2, stompCompress: m5f3 } }, null, 2))
    process.exit(0)
}

console.log(`gcstall — #8322 the stall numbers (anchor flatness gm=${seatFlat.toFixed(4)} < 0.18)`)
console.log(`\nM1 COAST — no input, from the re-seated dead-flat stretch until the crawl floor (${STALL_AT.toFixed(2)} m/s):`)
for (const v0 of [CRUISE, 8.0]) {
    const r = m1[v0]
    console.log(`  from ${v0} m/s: ${r.secs}s to stall  (per seed ${r.perSeedSecs.join(', ')}; seed-invariant ${r.seedInvariant ? 'yes' : 'NO'})`)
    console.log(`  T1 half-speed cut (${r.halfAt} m/s): ${r.halfSecs}s  (per seed ${r.perSeedHalfSecs.join(', ')})`)
}
console.log(`  1 s retention at cruise ${CRUISE}: ${retain.join(', ')}  (slice-31's law: 98.5% ±0.1)`)
console.log(`\nM2 PUSH — held kick (B) from the stall floor (${CRUISE_MIN} m/s):`)
for (const label of ['toCruise6.5', 'toCapEdge']) {
    const r = m2[label]
    console.log(`  stall → ${r.target} m/s: ${r.secs}s = ${r.heldPresses} press (held)  (per seed ${r.perSeedSecs.join(', ')}; seed-invariant ${r.seedInvariant ? 'yes' : 'NO'})`)
    console.log(`  T2 taps: 1-tick tap → ${r.taps.v12.presses.join('/')} presses, ${r.taps.v12.secs}s | 5 Hz rhythm → ${r.taps.steady5hz.presses.join('/')} presses, ${r.taps.steady5hz.secs}s`)
}
console.log(`\nM3 STALL-RATE — the frozen baseline runs replayed in Node (terminal = last play tick):`)
for (const r of m3) {
    console.log(`  ${r.id.padEnd(7)} stage ${r.stage} ${r.stream.padEnd(4)} ticks ${String(r.playTicks).padStart(4)}/${r.ticks}  max ${String(r.maxSpeed).padStart(5)}  end ${String(r.endSpeed).padStart(5)}  ${r.endsStalled ? 'ENDS STALLED' : 'flows'}  floor ${(r.floorFrac * 100).toFixed(1)}%${r.firstFloorTick !== null ? ` @${r.firstFloorTick}` : ''}${r.won ? '  WON' : ''}${r.drift ? '  DRIFT' : ''}`)
}
console.log(`  ${stalled.length}/${m3.length} baseline runs end in a stall; ${drifted.length}/${m3.length} routes DRIFTED against the #8322 BEFORE snapshot (open-loop pads — #7800's route-changed vocabulary: staleness, not feel); coverage: stages ${[...new Set(m3.map((r) => r.stage))].sort((a, b) => a - b).join(', ')} (the repo's frozen table carries no baseline for stages 1–5)`)
console.log(`\nM3b CLOSED-LOOP — the game's own brains, live (the feel metric: a player adapts, frozen pads cannot):`)
for (const r of m3b) {
    console.log(`  plaza card stage ${r.stage}: v0 witness  ticks ${String(r.ticks).padStart(4)}  score ${String(r.score).padStart(6)}  ${r.won ? 'WON' : r.done ? 'done' : 'TIMEOUT'}  end ${String(r.endSpeed).padStart(5)}  ${r.endsStalled ? 'ENDS STALLED' : 'flows'}  floor ${(r.floorFrac * 100).toFixed(1)}%`)
}
console.log(`  searcher (stage 0):     ticks ${String(m3Search.ticks).padStart(4)}  score ${String(m3Search.score).padStart(6)}  ${m3Search.won ? 'WON' : m3Search.done ? 'done' : 'TIMEOUT'}  end ${String(m3Search.endSpeed).padStart(5)}  ${m3Search.endsStalled ? 'ENDS STALLED' : 'flows'}  floor ${(m3Search.floorFrac * 100).toFixed(1)}%`)
const closedStalled = [...m3b, m3Search].filter((r) => r.endsStalled).length
console.log(`  ${closedStalled}/${m3b.length + 1} closed-loop runs end in a stall; all ${m3b.filter((r) => r.won).length}/6 plaza witness runs won: ${m3b.every((r) => r.won) ? 'yes' : 'NO'}; searcher won: ${m3Search.won ? 'yes' : 'NO'}`)
console.log(`\nM4 LINE COST (T3) — the frozen witness pads, counted at 60 Hz (hand-crafted pads: a floor, not a census; physics-independent):`)
for (const r of m4) {
    console.log(`  ${r.id.padEnd(7)} down ${(r.downShare * 100).toFixed(1)}% of ${r.playTicks} play ticks  (0/1/2/3+: ${(r.histShare.map((h) => (h * 100).toFixed(0)).join('/'))}%)`)
}
const meanDown = m4.reduce((a, r) => a + r.downShare, 0) / m4.length
// the reference compares AMONG the down ticks: 1 button, 2, 3+ at once
const among = m4.map((r) => (r.downShare > 0 ? [r.histShare[1] / r.downShare, r.histShare[2] / r.downShare, r.histShare[3] / r.downShare] : [0, 0, 0]))
const meanAmong = (i) => among.reduce((a, v) => a + v[i], 0) / among.length
console.log(`  mean down-share ${(meanDown * 100).toFixed(1)}% (the reference: 55–60% by eye); among the down ticks: 1 button ${(meanAmong(0) * 100).toFixed(0)}%, 2 buttons ${(meanAmong(1) * 100).toFixed(0)}%, 3+ ${(meanAmong(2) * 100).toFixed(0)}% (the reference: "usually direction + one face button, seldom more than two")`)
// #10852 M4b — the CLOSED-LOOP census: the same T3 share, but on the repo's own
// brains riding live (M3b's runs), not the frozen pads. M4 is "a floor, not a
// census"; this is the representative line's real hands. The searcher (stage 0)
// is the non-witness representative the slice names; the plaza witness cards are
// the closed-loop floor. Physics-DEPENDENT (the brains roll the live law), so a
// feel law moves this number — which is exactly what T3 needs to move toward band.
console.log(`\nM4b LINE COST (T3, the closed-loop census) — the LIVE brains' own input share (M4's frozen pads are a floor; this is the roll law's real hands):`)
for (const r of m3b) {
    console.log(`  plaza card stage ${r.stage}: v0 witness  down ${(r.downShare * 100).toFixed(1)}% of ${r.playTicks} play ticks`)
}
const plazaDownMean = m3b.reduce((a, r) => a + r.downShare, 0) / m3b.length
console.log(`  searcher (stage 0):     down ${(m3Search.downShare * 100).toFixed(1)}% of ${m3Search.playTicks} play ticks  <- the representative (non-witness) line`)
console.log(`  plaza witness mean down ${(plazaDownMean * 100).toFixed(1)}%  |  searcher (representative) ${(m3Search.downShare * 100).toFixed(1)}%  vs M4 floor ${(meanDown * 100).toFixed(1)}% (reference band 55–60% while a line is being built)`)
console.log(`\nM5 FORGIVENESS (T4) — how late can a press still count (the reference idea: THPS1's ~20-frame buffer / wallride trigger):`)
for (const r of m5f1) {
    console.log(`  F1 landing grace (seed ${r.seed}): ${r.windowFrames} frames (${r.windowSecs}s) — a manual press this late after touchdown still counts; the sim armed ${r.armedGrace}s (MANUAL_GRACE)`)
}
const f1w = m5f1[0].windowFrames
console.log(`  F1 window: ${f1w} frames = ${(f1w / 20).toFixed(2)}× the reference's 20-frame idea`)
console.log(`  F2 rail latch: PRESS-FREE — the sweep latches out to ${m5f2.maxLatchedM} m of offset (GRIND_LL's own radius); at cruise that is ${(m5f2.maxLatchedM / CRUISE * 60).toFixed(1)} frames of catch, but no press is ever needed. Gates hold: rising vy ${m5f2.gates.rising ? 'LATCHES (law moved!)' : 'does not latch'}, 0.5 m high ${m5f2.gates.tooHigh ? 'LATCHES (law moved!)' : 'does not latch'}, 1.5 m/s ${m5f2.gates.tooSlow ? 'LATCHES (law moved!)' : 'does not latch'}`)
console.log(`  F3 stomp press (the optional ↓ at the bite): bare vt ${m5f3.bareVt}; held-age freshness:`)
for (const r of m5f3.rows) {
    console.log(`     age ${r.age.toFixed(2)}s → fresh ${r.fresh} → vt ${r.vt}`)
}
console.log(`     window: full refund to ${m5f3.holdS}s (COMPRESS_HOLD), gone by ${m5f3.holdS + m5f3.fadeS}s (${((m5f3.holdS + m5f3.fadeS) * 60).toFixed(0)} frames) — ${((m5f3.holdS + m5f3.fadeS) * 60 / 20).toFixed(1)}× the reference's 20-frame idea`)
