#!/usr/bin/env node
// grinddeathloop — #12689 (GRIND CITY squad slice — lane b): THE STAND-UP
// DEATH LOOP. A wall bail tumbles the rider, and the stand-up set y =
// groundHeightAt(x, z) AT THE SAME x/z — and where that spot is the wall
// field itself (wf >= WALL_BODY_H && h === wf, #9011's own question), the
// grounded law re-bails the very next tick: same place, ~1.9 s apart (BAIL_T
// 1.15 × lipPay(3)), keys or no keys, forever. Player-reported (jalfern):
// same-place triple crashes after release — TERMINAL 187/400, YARDS 94/400,
// CREST 3/400. The CREST rate did not reproduce in a 150-run probe here, and
// the fix sits at the stand-up choke point every bail path funnels through,
// so any park riding into WALL6's band is covered by the same law.
//
// Two legs, pure Node on the seeded sim:
//   (a) the wall-top repro — a rider placed on WALL6's body (x 267, z -9,
//       heading +z, y 3, speed 1.6) with an empty pad must not crash in the
//       same place three times during release;
//   (b) the seeded sweep — jalfern's methodology (seed 3388116147, random
//       input, then release) over the two parks that looped (the-terminal,
//       the-yards): no run may show a same-place triple crash (three crashes
//       pairwise ≤ 1.5 m) during the release phase.
//
// Fail-proven by hand on the pre-fix code: leg (a) crashed at ticks 1/113/
// 225/337 pinned at x 267 (four in-place crashes), leg (b) flagged stage 13
// 9/20 and stage 12 1/20 runs — all "THE WALL HOLDS ITS LINE". The fix
// (#12689) steps the rider out beside the wall at stand-up — opposite the
// crash-time heading first, then the flanks — and turns to face the way out.
// #9011 holds throughout: nobody rides over or through the wall, and the
// sill's floor route never enters the search (peak field 0.5, under the body
// line — byte-exact, as always).

import { makeGame, step } from '../src/games/GrindCity/sim.js'
import { STAGES } from '../src/games/GrindCity/levels.js'

const R = 1.5   // same-place radius, m — jalfern's triple-crash criterion

let fails = 0
const ok = (name, cond, extra = '') => {
    console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)
    if (!cond) fails++
}

const dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)

// jalfern's criterion: three crashes pairwise within R of each other.
function samePlaceTriple(crashes) {
    for (let i = 0; i + 2 < crashes.length; i++) {
        const [a, b, c] = [crashes[i], crashes[i + 1], crashes[i + 2]]
        if (dist(a, b) <= R && dist(b, c) <= R && dist(a, c) <= R) return [a, b, c]
    }
    return null
}

// Crash census: every phase edge into 'tumble', with spot and reason.
function crashCensus(s, ticks) {
    const crashes = []
    let prev = s.phase
    for (let t = 0; t < ticks; t++) {
        step(s, {})
        if (prev !== 'tumble' && s.phase === 'tumble') {
            crashes.push({ tick: s.tick, x: s.x, y: s.y, z: s.z, reason: (s.msg || '?').split(' ×')[0].split(' —')[0] })
        }
        prev = s.phase
        if (s.phase === 'over' || s.done) break
    }
    return crashes
}

function mulberry32(a) {
    return function () {
        a |= 0; a = a + 0x6D2B79F5 | 0
        let t = Math.imul(a ^ a >>> 15, 1 | a)
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
        return ((t ^ t >>> 14) >>> 0) / 4294967296
    }
}

// ── leg (a): the wall-top repro ───────────────────────────────────────────
{
    const s = makeGame(3388116147, 'run', 12)
    s.phase = 'play'
    s.x = 267; s.z = -9; s.heading = Math.PI / 2; s.y = 3; s.speed = 1.6
    const crashes = crashCensus(s, 400)
    const triple = samePlaceTriple(crashes)
    ok('wall-top repro: no same-place triple crash on release', !triple,
        triple ? `${triple.length} crashes in place — ` + triple.map(k => `${k.tick}@(${k.x.toFixed(1)},${k.z.toFixed(1)}) ${k.reason}`).join(' | ')
            : `${crashes.length} crash(es) total, none in place`)
}

// ── leg (b): the seeded sweep over the two parks that looped ──────────────
{
    const RUNS = 30; const RND_TICKS = 420; const REL_TICKS = 600
    for (const idx of [12, 13]) {
        const flagged = []
        for (let r = 0; r < RUNS; r++) {
            const rng = mulberry32(3388116147 + idx * 7919 + r * 104729)
            const s = makeGame(3388116147, 'run', idx)
            s.phase = 'play'
            for (let t = 0; t < RND_TICKS; t++) {
                const p = rng()
                const input = {}
                if (p < 0.14) input.a = true
                else if (p < 0.34) input.left = true
                else if (p < 0.54) input.right = true
                else if (p < 0.68) input.up = true
                else if (p < 0.78) input.down = true
                step(s, input)
                if (s.phase === 'over' || s.done) break
            }
            if (s.phase === 'over') continue
            // the release phase — the loop's home turf: no keys, the rider coasts
            const triple = samePlaceTriple(crashCensus(s, REL_TICKS))
            if (triple) flagged.push({ run: r, at: triple.map(k => `${k.tick}@(${k.x.toFixed(1)},${k.z.toFixed(1)}) ${k.reason}`) })
        }
        ok(`seeded sweep stage ${idx} (${STAGES[idx].park}): no same-place triple crash`, flagged.length === 0,
            flagged.length ? `${flagged.length}/${RUNS} runs looped — e.g. run ${flagged[0].run}: ${flagged[0].at.join(' | ')}` : `${RUNS} runs clean`)
    }
}

console.log(fails === 0 ? 'GRINDDEATHLOOP: all gates pass' : `GRINDDEATHLOOP: ${fails} FAIL`)
process.exit(fails === 0 ? 0 : 1)
