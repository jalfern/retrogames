// COMET DRIFT — the wrong-way law's Node gate (#10119). No browser, no dev
// server: the shared sim is the machine under test, and the HD cabinet's
// wiring is pinned from source the way cometcheck pins the shell wires.
//
//   npm run cometdriftwrongwaycheck
//   npm run cometdriftwrongwaycheck -- --mutate  # re-break the law; every
//                                                # mutant MUST turn red
//
// Sections: the law FIRES (a U-turn at speed sustains wrongTicks and lights,
// the event rides the sim's channel) · the law CLEARS (heading home puts the
// flag out, on:false on the channel) · the parked grid is SILENT (v=0 never
// lights) · the certified line never FALSE-POSITIVES (a decide() run stays
// clean) · the spin is EXEMPT (the #9866 spin export freezes the counter — a
// knock never flickers the lesson) · stateHash never MIXES the lesson · the
// HD WIRING pins (callout seat + blink law + alarm audio + wrongWay
// readout) · mutants (each constant is load-bearing).

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { makeGame, step, decide, stateHash, spin, CFG } from '../src/games/CometDrift/sim.js'
import { TRACK } from '../src/games/CometDrift/track.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const MUT = process.argv.includes('--mutate')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

// The race is live: step through the countdown, then the grid is racing.
const raceStarted = (seed = 0) => {
    const g = makeGame(seed)
    while (g.phase !== 'race') step(g, {})
    return g
}

// Drive n ticks, draining the event channel like the renderers do.
const run = (g, input, n) => {
    const ev = []
    for (let i = 0; i < n && !g.end; i++) {
        step(g, input)
        for (const e of g.events) ev.push(e)
        g.events.length = 0
    }
    return ev
}

const wrongEv = (ev, on) => ev.some((e) => e.e === 'wrongway' && e.who === 'COMET' && e.on === on)

// ------------------------------------------------------------------ the law ----
section('THE LAW FIRES — a U-turn at speed sustains the window')
{
    const g = raceStarted()
    const P = g.karts[0]
    P.a += Math.PI // the player's whole error: face the wrong way down the road
    const ev = run(g, { u: true }, 100)
    ok(P.wrongway, 'wrongway lights after the sustained window')
    ok(P.wrongT === 0, 'the sustain counter resets at ignition')
    ok(wrongEv(ev, true), 'the on:true event rides the sim channel')
}

section('THE LAW CLEARS — heading home puts the flag out')
{
    const g = raceStarted()
    const P = g.karts[0]
    P.a += Math.PI
    run(g, { u: true }, 100)
    ok(P.wrongway, 'baseline: the flag is lit before the recovery')
    // The player wheels it back. The law reads heading-vs-tangent, so snapping
    // the heading onto the road's forward IS the recovery (the papercheck
    // idiom: the probe sets the state a real input would produce).
    P.a = TRACK.pts[P.idx].a
    const ev = run(g, { u: true }, 5)
    ok(!P.wrongway, 'the flag clears once the heading is home')
    ok(P.wrongT === 0, 'the counter is reset at clear')
    ok(wrongEv(ev, false), 'the on:false event rides the channel')
}

section('THE PARKED GRID IS SILENT — v=0 never lights')
{
    const g = raceStarted()
    const ev = run(g, {}, 60)
    ok(!g.karts[0].wrongway, 'a parked kart at the grid never lights')
    ok(!wrongEv(ev, true), 'no event from the parked grid')
}

section('THE CERTIFIED LINE NEVER FALSE-POSITIVES')
{
    const g = raceStarted()
    let fired = false
    for (let i = 0; i < 900 && !g.end; i++) {
        step(g, decide(g))
        for (const e of g.events) if (e.e === 'wrongway') fired = true
        g.events.length = 0
        if (g.karts[0].wrongway) fired = true
    }
    ok(!fired, 'a decide() run at skill 1.0 never trips the law')
}

section('THE SPIN IS EXEMPT — a knock never flickers the lesson (#9866)')
{
    const g = raceStarted()
    const P = g.karts[0]
    P.a += Math.PI
    run(g, { u: true }, 40) // the counter is partway through its window
    ok(P.wrongT > 0 && !P.wrongway, 'baseline: wrong-way accumulating, not yet lit')
    const wt = P.wrongT
    spin(P, g, 'probe') // the sim's OWN spin — the #9866 harness export
    run(g, { u: true }, 20) // spinT=45 > 20: still spinning the whole window
    ok(P.spinT > 0, 'baseline: the kart is still mid-spin')
    ok(P.wrongT === wt, 'the counter freezes while the spin branch owns the kart')
    ok(!P.wrongway, 'a knock never lights the lesson mid-spin')
}

section('STATEHASH NEVER MIXES THE LESSON')
{
    const g = makeGame(0)
    const h0 = stateHash(g)
    g.karts[0].wrongway = true
    g.karts[0].wrongT = 30
    ok(stateHash(g) === h0, 'wrongway/wrongT are lesson state, not physics — the hash ignores them')
}

// ------------------------------------------------------------- HD wiring pins ----
section('HD WIRING — the callout, the alarm, the contract')
{
    const hd = readFileSync(join(HERE, '../src/games/CometDriftHD/index.jsx'), 'utf8')
    const at = hd.indexOf("fillText('WRONG WAY'")
    ok(at > 0, 'the cabinet draws WRONG WAY')
    if (at > 0) {
        const blk = hd.slice(Math.max(0, at - 340), at)
        ok(/fillText\('WRONG WAY', W \/ 2, H \* 0\.4\)/.test(hd.slice(at, at + 60)), 'the callout is centered at H*0.4, above the GO! seat')
        ok(/hctx\.font = fu\(/.test(blk), 'the callout wears the fu face')
        ok(/shadowColor = 'rgba\(248,40,32/.test(blk), 'the callout glows alarm red')
    }
    ok(/const wrongOn = st\.screen === 'race' && g\.karts\[0\]\.wrongway/.test(hd), 'the callout is race-screen gated on the sim flag')
    ok(/wrongDrawn = wrongOn && \(g\.tick >> 3\) % 2 === 0/.test(hd), 'the callout blinks on the zig band 8-tick law')
    ok(/ev\.e === 'wrongway' && ev\.who === 'COMET'/.test(hd), 'the alarm rides the player event channel')
    ok(/wrongWay: \(\) => \(\{ on: g\.karts\[0\]\.wrongway, drawn: wrongDrawn \}\)/.test(hd), 'the wrongWay contract readout exists')
    ok(/wrongDrawn = false; return/.test(hd), 'the attract screen never draws the callout')
}

// ----------------------------------------------------------------- mutants ----
if (MUT) {
    section('MUTATIONS — each MUST turn an honest probe red')

    const mut = (name, patch, probe) => {
        const base = probe()
        ok(base === true, `mutation harness broken: baseline for '${name}' is not true (${base})`)
        const save = {}
        for (const k of Object.keys(patch)) save[k] = CFG[k]
        Object.assign(CFG, patch)
        const v = probe()
        Object.assign(CFG, save)
        console.log(`  mut ${name}: ${v === true ? 'SURVIVED (BAD)' : 'caught by a probe'}`)
        ok(v !== true, `${name} SURVIVED — a check stopped touching this rule`)
    }

    // the law fires on a sustained U-turn
    const fires = () => {
        const g = raceStarted()
        const P = g.karts[0]
        P.a += Math.PI
        run(g, { u: true }, 140)
        return P.wrongway === true
    }
    // the certified line stays clean (a law that over-fires fails here)
    const cleanLine = () => {
        const g = raceStarted()
        for (let i = 0; i < 900 && !g.end; i++) {
            step(g, decide(g))
            g.events.length = 0
            if (g.karts[0].wrongway) return false
        }
        return true
    }

    mut('wrongTicks=1e9 (the window never completes)', { wrongTicks: 1e9 }, fires)
    mut('wrongCos=-2 (an impossible threshold)', { wrongCos: -2 }, fires)
    mut('wrongV=1e9 (the speed gate never passes)', { wrongV: 1e9 }, fires)
    mut('wrongCos=1 (any misalignment is wrong-way)', { wrongCos: 1 }, cleanLine)
}

// ------------------------------------------------------------------ verdict ----
console.log(`\n${pass} passed, ${fails.length} failed`)
if (fails.length) {
    for (const f of fails) console.log(`  FAIL ${f}`)
    process.exit(1)
}
console.log(MUT ? 'cometdriftwrongwaycheck: the law is proven and every mutant died' : 'cometdriftwrongwaycheck: the wrong-way law is proven')