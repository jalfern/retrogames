#!/usr/bin/env node
// railmanualcheck — #10530 (GRIND CITY squad slice — lane mini): MANUAL OUT
// and the BLUNT PIVOT — the grind's own change verbs, proven pure-Node
// against the frozen pad streams.
//
// The sibling verb is the blunt pivot (the bill's "a blunt pivot" mid-grind):
// one ↑ on a live grind turns the deck across the steel into the blunt
// presentation — the word pays once, the meter takes the turn's kick, and the
// laws beside it stand (exits win the same tick, a born-Bluntslide bite never
// re-pays).
//
// The bill (#10530, Jon's item 10): "a trick change mid-grind — the grind
// accepts an input that changes what it is: a manual out …" and "a choice of
// where to leave — … the drop to the flat". A while ↓ is held is that ask:
// the board steps off the steel onto its flat and the manual catches it, the
// combo carries the word. This check proves the verb AND that the shipped
// laws it rides beside are untouched: pure A keeps its ollie (air, no
// manual), the ↓ edge keeps the transfer/bail law (never a manual).
//
// Node-first: the sim is pure (sim.js + park.js, zero deps). The streams are
// the repo's OWN frozen pad streams (lib/grindbaseline-streams.mjs) — the
// 'v4' rail run, seed 7, the same text grindcheck's rail arm rides.
import { makeGame, step } from '../src/games/GrindCity/sim.js'
import { CHARS, STREAMS } from './lib/grindbaseline-streams.mjs'

const padAt = (pat, i) => {
    const b = CHARS.indexOf(pat[i])
    const m = b < 0 ? 0 : b
    return { left: !!(m & 1), right: !!(m & 2), up: !!(m & 4), down: !!(m & 8), a: !!(m & 16), b: !!(m & 32) }
}

let fails = 0
const ok = (cond, label) => {
    if (cond) console.log(`  ok  ${label}`)
    else { console.log(`  FAIL ${label}`); fails++ }
}

// Ride the frozen rail stream until the board latches a rail. Returns the
// state at the latch tick, or null when the stream never grinds (the stream
// moved — re-derive, do not paper over).
const rideToGrind = () => {
    const s = makeGame(7, 'run', 0)
    s.phase = 'play'
    const pat = STREAMS.v4
    for (let t = 0; t < 1400; t++) {
        step(s, padAt(pat, t))
        if (s.grind) return { s, tick: t }
    }
    return null
}

console.log('railmanualcheck — #10530 manual out (A+↓ on a live grind)')

// ── 1. the verb: A held while ↓ is held leaves the steel into a manual ──────
{
    const ride = rideToGrind()
    ok(ride !== null, 'the frozen v4 rail stream latches a grind (instrument alive)')
    if (ride) {
        const { s } = ride
        const grindName = s.grind.name
        const vtAt = s.grind.vt
        // The real input path: ↓ HELD across the latch (or held after a
        // transfer, whose own exit leaves dPrev true), THEN the A tap. The
        // pre-seed is that history — the sim's edge detector reads dPrev off
        // the previous tick, so a held ↓ is dPrev=true with no new edge.
        // A same-tick ↓+A would ride the ↓ edge (transfer/bail law) instead —
        // test 3 below pins that law stands.
        s.dPrev = true
        step(s, { down: true, a: true })   // the A edge fires with ↓ held → manual out
        ok(!s.grind, 'the grind ends — the steel is left')
        ok(!!s.manual, 'the manual catches the board (s.manual set)')
        ok(!s.air, 'no ollie hop — the exit is the drop to the flat, not air')
        ok(s.tell === 0, 'the steel\'s warning retires with the exit')
        ok(JSON.stringify(s.chain).includes('Manual'), 'the combo carries the word (chain holds Manual)')
        ok(s.speed > 0 && s.speed <= vtAt * 1.001, `speed carries into the manual, taxed (${s.speed.toFixed(2)} ≤ ${vtAt.toFixed(2)})`)
        ok(s.vy === 0, 'grounded — nothing left to integrate')
        console.log(`  ·   latched "${grindName}" at vt ${vtAt.toFixed(2)}; manual out paid Manual ${30}`)
    }
}

// ── 2. the laws beside it are untouched ─────────────────────────────────────
{
    const ride = rideToGrind()
    if (ride) {
        const { s } = ride
        step(s, { a: true })   // pure A — the ollie law, byte-exact
        ok(!!s.air && !s.manual && !s.grind, 'pure A keeps its ollie (air, no manual) — #10530 added ON TOP')
    }
}
{
    const ride = rideToGrind()
    if (ride) {
        const { s } = ride
        const riBefore = s.grind.ri
        step(s, { down: true })   // the ↓ edge — the transfer/bail law, never a manual
        step(s, {})
        ok(!s.manual, 'the ↓ edge never starts a manual — the transfer/bail law stands (#3233, #8842)')
        const moved = s.grind && s.grind.ri !== riBefore
        ok(!s.grind || moved || s.phase !== 'play', '↓ resolves as transfer (new rail) or bail — as built')
    }
}

// ── 3. the sibling verb: one ↑ on a live grind pivots the deck blunt ────────
{
    const ride = rideToGrind()
    ok(ride !== null, 'the frozen v4 rail stream latches a grind (instrument alive)')
    if (ride) {
        const { s } = ride
        const nameBefore = s.grind.name
        const balBefore = s.grind.bal
        const chainBefore = s.chainPts
        s.events.length = 0   // the frame bus drains every tick in play (index.jsx) — clear it so the pivot's own ring is readable
        step(s, { up: true })   // the ↑ press — the pivot fires once, read = commit
        ok(!!s.grind && s.grind.name === 'Bluntslide', `the grind changed what it is (${nameBefore} → Bluntslide)`)
        ok(!!s.grind && s.grind.pivotSweep !== undefined && s.grind.pivotSweep < 1, 'the pivot sweep armed — the art sweeps the deck across the steel, not snaps it')
        ok(!!s.grind && Math.abs(s.grind.bal) >= Math.abs(balBefore) + 0.2, `the stake bit — the meter unsettled away from center (${balBefore.toFixed(2)} → ${s.grind.bal.toFixed(2)})`)
        ok(s.chainPts > chainBefore && JSON.stringify(s.chain).includes('Bluntslide'), 'the combo carries the word (chain holds Bluntslide, paid)')
        ok(s.events.includes('bluntpivot'), 'the event rings')
        ok(/BLUNT PIVOT/.test(s.msg || ''), `the callout speaks (${s.msg})`)
        // one pivot per ride: a second ↑ never re-pays
        const chainPts2 = s.chainPts
        step(s, { up: true })
        ok(s.chainPts === chainPts2, 'one pivot per ride — a second ↑ never re-pays the word')
        // the sweep advances with the world's clock and lands inside its window
        let landed = false
        for (let i = 0; i < 14 && s.grind; i++) { step(s, {}); if (s.grind.pivotSweep === 1) { landed = true; break } }
        ok(!s.grind || landed, 'the sweep lands at 1 inside its 0.2 s window (or the rail ended first — as built)')
    }
}

// ── 4. the pivot's laws beside it are untouched ─────────────────────────────
{
    const ride = rideToGrind()
    if (ride) {
        const { s } = ride
        s.grind.name = 'Bluntslide'   // the bite-born blunt pose (↑ at the latch names it)
        const chainPts = s.chainPts
        step(s, { up: true })
        ok(s.chainPts === chainPts && !!s.grind && s.grind.name === 'Bluntslide', 'a born-Bluntslide grind never re-pays the pivot — the name guard stands')
    }
}
{
    const ride = rideToGrind()
    if (ride) {
        const { s } = ride
        step(s, { up: true, a: true })   // A+↑ same tick — the exit wins, the pivot never fires
        ok(!s.grind && !!s.air, 'exits win the same tick — A+↑ ollies out, no pivot on a dead grind')
        ok(!/BLUNT PIVOT/.test(s.msg || ''), 'the pivot never spoke — the exit callout stands')
    }
}

console.log(fails === 0 ? 'RAILMANUALCHECK: all gates pass' : `RAILMANUALCHECK: ${fails} FAIL`)
process.exit(fails === 0 ? 0 : 1)