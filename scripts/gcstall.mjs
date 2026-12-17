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
import { makeGame, step, stateOf, CRUISE_MIN, PUSH_CAP } from '../src/games/GrindCity/sim.js'
import { parkHeight, gradAt } from '../src/games/GrindCity/park.js'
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
    { id: 'ramp', stream: 'v10', seed: 7, ticks: 1020, stage: 0 },
    { id: 'line', stream: 'v0', seed: 7, ticks: 1044, stage: 0 },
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
// floor takes them. Per-seed, then the band across seeds.
const coastToStall = (sd, v0) => {
    const s = flatGame(sd, v0)
    for (let t = 0; t < 60 * 240; t++) {          // 240 s cap — the law reaches the floor near 72–90 s
        step(s, {})
        reseated(s)
        if (s.speed < STALL_AT) return { ticks: t + 1, secs: (t + 1) / 60, v0 }
    }
    return { ticks: -1, secs: Infinity, v0 }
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
const pushTime = (sd, target) => {
    const s = flatGame(sd, CRUISE_MIN)
    for (let t = 0; t < 60 * 30; t++) {
        step(s, { b: true })
        reseated(s)
        if (s.speed >= target) return (t + 1) / 60
    }
    return Infinity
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
    // the witness law's own shape: step until done or the cap — a tumble is
    // ridden through, not a stop (speed metrics count play ticks only)
    while (!g.done && t++ < cap) {
        step(g, drive(g))
        if (g.phase === 'play') {
            playTicks++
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
    }
}

// ---- measure ------------------------------------------------------------------
const m1 = {}
for (const v0 of [CRUISE, 8.0]) {
    const per = SEEDS.map((sd) => coastToStall(sd, v0))
    const secs = per.map((r) => r.secs)
    m1[v0] = {
        perSeedSecs: per.map((r) => +r.secs.toFixed(1)),
        secs: +(secs.reduce((a, b) => a + b, 0) / secs.length).toFixed(1),
        seedInvariant: Math.max(...secs) - Math.min(...secs) < 0.2,
    }
}
const retain = SEEDS.map((sd) => +retain1s(sd, CRUISE).toFixed(4))

const m2 = {}
for (const [label, target] of [['toCruise6.5', CRUISE], ['toCapEdge', PUSH_CAP - 0.1]]) {
    const per = SEEDS.map((sd) => pushTime(sd, target))
    m2[label] = {
        target, perSeedSecs: per.map((v) => +v.toFixed(2)),
        secs: +(per.reduce((a, b) => a + b, 0) / per.length).toFixed(2),
        seedInvariant: Math.max(...per) - Math.min(...per) < 0.15,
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

// ---- report -------------------------------------------------------------------
if (JSON_OUT) {
    console.log(JSON.stringify({ anchorFlatnessGm: +seatFlat.toFixed(4), cruise: CRUISE, stallAt: +STALL_AT.toFixed(3), cruiseMin: CRUISE_MIN, pushCap: PUSH_CAP, m1Coast: m1, retain1sFromCruise: retain, m2Push: m2, m3Runs: m3, m3StalledEnds: stalled.length, m3Total: m3.length, m3Drifted: drifted.length, m3bPlazaCards: m3b, m3bSearcher: m3Search }, null, 2))
    process.exit(0)
}

console.log(`gcstall — #8322 the stall numbers (anchor flatness gm=${seatFlat.toFixed(4)} < 0.18)`)
console.log(`\nM1 COAST — no input, from the re-seated dead-flat stretch until the crawl floor (${STALL_AT.toFixed(2)} m/s):`)
for (const v0 of [CRUISE, 8.0]) {
    const r = m1[v0]
    console.log(`  from ${v0} m/s: ${r.secs}s to stall  (per seed ${r.perSeedSecs.join(', ')}; seed-invariant ${r.seedInvariant ? 'yes' : 'NO'})`)
}
console.log(`  1 s retention at cruise ${CRUISE}: ${retain.join(', ')}  (slice-31's law: 98.5% ±0.1)`)
console.log(`\nM2 PUSH — held kick (B) from the stall floor (${CRUISE_MIN} m/s):`)
for (const label of ['toCruise6.5', 'toCapEdge']) {
    const r = m2[label]
    console.log(`  stall → ${r.target} m/s: ${r.secs}s  (per seed ${r.perSeedSecs.join(', ')}; seed-invariant ${r.seedInvariant ? 'yes' : 'NO'})`)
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
