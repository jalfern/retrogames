#!/usr/bin/env node
// railmanualcheck — #10530 (GRIND CITY squad slice — lane mini): MANUAL OUT,
// the BLUNT PIVOT, THE END READS and the marker's AIM — the grind's own
// change verbs, its exit read-ahead and the art law that points the tip
// marker where the ↓ law would take the rider, proven pure-Node against the
// frozen pad streams.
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
// Section 5 is the bill's "the exits read BEFORE the rail ends: the gap to
// the next ledge, the drop to the flat, the rail onward" — the read-ahead:
// once per ride, inside EXIT_READ_AHEAD of the approached end, the grind
// names what lies beyond it (exitRead kind + callout + event), the kind
// agreeing with the park's own geometry under the transfer window's own
// reach, and the read never speaking of a dead end (an exit before the
// window silences it).
//
// Section 6 is the visual leg's aim law (exitAimOf): the tip marker points
// where the ↓ law would take the rider — 'rail' at the steel inside the
// transfer window (never the rail you're on, never behind, never a phantom
// when the window holds no steel), 'gap'/'drop' at the probe past the tip,
// 'drop' grounded on the flat beyond — and the aim seeds nothing.
//
// Node-first: the sim is pure (sim.js + park.js, zero deps). The streams are
// the repo's OWN frozen pad streams (lib/grindbaseline-streams.mjs) — the
// 'v4' rail run, seed 7, the same text grindcheck's rail arm rides.
import { makeGame, step, EXIT_READ_AHEAD, exitAimOf } from '../src/games/GrindCity/sim.js'
import { CHARS, STREAMS } from './lib/grindbaseline-streams.mjs'
import { RAILS, railLen, railAt, railClosest, overVoid, groundHeightAt } from '../src/games/GrindCity/park.js'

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

// ── 5. THE END READS: the exits read before the rail ends (#10530 item 3) ───
// The read-ahead re-derived beside the sim: the kind the grind speaks must
// agree with the park's own geometry under the transfer window's own reach —
// 'rail' exactly when a steel sits ahead inside it, 'gap' when the probe past
// the tip is void, 'drop' when the ground beyond is solid. The literals 2.5
// and 1.2 pin TRANSFER_REACH and the probe distance as law: a sim-side move
// reddens this leg until the check re-derives (the file's own motto).
const TRANSFER_REACH_PIN = 2.5
const EXIT_PROBE_PIN = 1.2
const kindFromGeometry = (ri, travel) => {
    const r = RAILS[ri]
    const L = railLen(r)
    const dx = ((r.bx - r.ax) / L) * travel, dz = ((r.bz - r.az) / L) * travel
    const p = railAt(r, travel > 0 ? 1 : 0)
    let hasRailAhead = false
    for (let k = 0; k < RAILS.length; k++) {
        if (k === ri) continue
        const c = railClosest(RAILS[k], p.x, p.z)
        if (c.d > TRANSFER_REACH_PIN) continue
        const q = railAt(RAILS[k], c.t)
        if ((q.x - p.x) * dx + (q.z - p.z) * dz <= 0) continue
        hasRailAhead = true
        break
    }
    const probeVoid = overVoid(p.x + dx * EXIT_PROBE_PIN, p.z + dz * EXIT_PROBE_PIN)
    const kind = hasRailAhead ? 'rail' : probeVoid ? 'gap' : 'drop'
    return { kind, hasRailAhead, probeVoid }
}
{
    const ride = rideToGrind()
    ok(ride !== null, 'the frozen v4 rail stream latches a grind (instrument alive)')
    if (ride) {
        const { s, tick } = ride
        const pat = STREAMS.v4
        const r0 = RAILS[s.grind.ri]
        const dEndAtLatch = (s.grind.travel > 0 ? 1 - s.grind.t : s.grind.t) * railLen(r0)
        console.log(`  ·   latched rail ${s.grind.ri} (${railLen(r0).toFixed(2)} m) at dEnd ${dEndAtLatch.toFixed(2)} m; the read window is ${EXIT_READ_AHEAD} m`)
        s.events.length = 0
        let armed = false, kind = null, armD = -1, armTick = -1, armRi = -1, armTravel = 0, readEvents = 0, spoke = ''
        for (let i = 0; i < 260 && s.grind; i++) {
            step(s, padAt(pat, tick + i))
            for (const e of s.events) if (e.startsWith('exitread:')) readEvents++
            s.events.length = 0
            if (!armed && s.grind && s.grind.exitRead !== undefined) {
                armed = true; kind = s.grind.exitRead; armTick = i; spoke = s.msg || ''
                armRi = s.grind.ri; armTravel = s.grind.travel
                armD = (armTravel > 0 ? 1 - s.grind.t : s.grind.t) * railLen(RAILS[armRi])
            }
        }
        ok(armed, `the read arms inside the ${EXIT_READ_AHEAD} m window — the end names itself before it arrives (grind tick +${armTick})`)
        ok(armD >= 0 && armD <= EXIT_READ_AHEAD + 1e-9, `the arm is honest about distance (${armD.toFixed(2)} m ≤ ${EXIT_READ_AHEAD} m)`)
        ok(kind === 'rail' || kind === 'gap' || kind === 'drop', `the kind is one of the bill's three (${kind})`)
        // the geometry legs ride the arm — an unarmed read has no kind to
        // re-derive (the fail-proof reddens the arms above and these stand down)
        if (armed) {
            const geo = kindFromGeometry(armRi, armTravel)
            ok(geo.kind === kind, `the kind agrees with the park's geometry re-derived beside it (${kind} = ${geo.kind})`)
            ok((kind === 'rail') === geo.hasRailAhead && (kind === 'gap') === (!geo.hasRailAhead && geo.probeVoid), 'the structural decomposition holds — rail ⇔ steel ahead in the window, gap ⇔ void beyond, drop ⇔ solid beyond')
            console.log(`  ·   rail ${armRi} reads "${kind}" at ${armD.toFixed(2)} m — geometry: steel-ahead ${geo.hasRailAhead}, void-beyond ${geo.probeVoid}`)
        }
        ok(readEvents === 1, `the read rings exactly once per ride — one end, one name (the frozen stream rides one rail to its end; ${readEvents} rings)`)
        ok(/END AHEAD/.test(spoke), `the callout speaks at the arm tick (${spoke})`)
    }
}
{   // the read never speaks of a dead end: an exit before the window silences it
    const ride = rideToGrind()
    if (ride) {
        const { s } = ride
        const r0 = RAILS[s.grind.ri]
        const dEnd = (s.grind.travel > 0 ? 1 - s.grind.t : s.grind.t) * railLen(r0)
        ok(dEnd > EXIT_READ_AHEAD, `the stream latches outside the window (${dEnd.toFixed(2)} m > ${EXIT_READ_AHEAD} m) — the dead-end leg has room (stream moved? re-derive)`)
        s.events.length = 0
        s.dPrev = true
        step(s, { down: true, a: true })   // manual out on the latch tick — the exit wins
        ok(!s.grind, 'the exit wins the tick — the grind is gone')
        ok(!s.events.some((e) => e.startsWith('exitread:')), 'the read never speaks of a dead end — an exit before the window rings nothing')
    }
}

// ── 6. THE MARKER'S AIM: the read's aim law (exitAimOf) — the art points
// where the ↓ law would take the rider (#10530 visual leg) ──────────────────
// The tip marker aims by the read's own law: 'rail' at the steel inside the
// transfer window ahead (never the rail you're on, never behind, never a
// phantom when the window holds no steel), 'gap'/'drop' at the probe past
// the tip — 'drop' grounded on the flat beyond, 'gap' holding tip height.
// The same literals as section 5 pin the law; the aim seeds nothing (the
// grind's own JSON stands across the call). The geometry legs ride the arm
// — an unarmed read has no kind to aim (the fail-proof reddens the arms and
// these stand down, section 5's own shape).
{
    const ride = rideToGrind()
    ok(ride !== null, 'the frozen v4 rail stream latches a grind (instrument alive)')
    if (ride) {
        const { s, tick } = ride
        const pat = STREAMS.v4
        s.events.length = 0
        let armed = false, kind = null, ri = -1, travel = 0
        for (let i = 0; i < 260 && s.grind; i++) {
            step(s, padAt(pat, tick + i))
            s.events.length = 0
            if (!armed && s.grind && s.grind.exitRead !== undefined) {
                armed = true; kind = s.grind.exitRead; ri = s.grind.ri; travel = s.grind.travel
                const r = RAILS[ri]
                const L = railLen(r)
                const dx = ((r.bx - r.ax) / L) * travel, dz = ((r.bz - r.az) / L) * travel
                const tip = railAt(r, travel > 0 ? 1 : 0)
                const grindJson = JSON.stringify(s.grind)
                const aim = exitAimOf(s, r, travel)
                ok(JSON.stringify(s.grind) === grindJson, 'the aim seeds nothing — the grind stands (pure law)')
                const ahead = (aim.x - tip.x) * dx + (aim.z - tip.z) * dz
                ok(ahead > 0, `the aim is ahead of the tip — never behind the rider (dot ${ahead.toFixed(2)} m)`)
                if (kind === 'rail') {
                    let onSteel = false
                    for (let k = 0; k < RAILS.length; k++) {
                        if (k === ri) continue
                        const c = railClosest(RAILS[k], aim.x, aim.z)
                        if (c.d < 1e-6) { onSteel = true; break }
                    }
                    const inWindow = Math.hypot(aim.x - tip.x, aim.z - tip.z) <= TRANSFER_REACH_PIN + 1e-9
                    ok(onSteel, 'the rail aim sits ON the steel it promises')
                    ok(inWindow, `the rail aim is inside the transfer window (${TRANSFER_REACH_PIN} m reach)`)
                } else {
                    const dProbe = Math.hypot(aim.x - tip.x, aim.z - tip.z)
                    ok(Math.abs(dProbe - EXIT_PROBE_PIN) < 1e-9, `the ${kind} aim rides the probe past the tip (${dProbe.toFixed(2)} m = ${EXIT_PROBE_PIN} m)`)
                    if (kind === 'drop') {
                        ok(Math.abs(aim.y - groundHeightAt(aim.x, aim.z)) < 1e-9, 'the drop aim grounds on the flat beyond')
                    } else {
                        ok(Math.abs(aim.y - tip.y) < 1e-9, 'the gap aim holds tip height — the void reads straight ahead')
                    }
                }
                console.log(`  ·   rail ${ri} reads "${kind}" — the marker aims (${aim.x.toFixed(2)}, ${aim.y.toFixed(2)}, ${aim.z.toFixed(2)}) from the tip (${tip.x.toFixed(2)}, ${tip.y.toFixed(2)}, ${tip.z.toFixed(2)})`)
                // no phantom: a dead-end rail forced to say "rail" falls back
                // to the probe point — the read never promises a link the ↓ law
                // would refuse. (This stream's end is a dead end; if the park
                // moves and steel appears ahead, the rail leg above owns it.)
                const geo = kindFromGeometry(ri, travel)
                if (!geo.hasRailAhead) {
                    const saved = s.grind.exitRead
                    s.grind.exitRead = 'rail'
                    const aim2 = exitAimOf(s, r, travel)
                    s.grind.exitRead = saved
                    const gx = tip.x + dx * EXIT_PROBE_PIN, gz = tip.z + dz * EXIT_PROBE_PIN
                    ok(Math.hypot(aim2.x - gx, aim2.z - gz) < 1e-9, 'a dead end forced to say "rail" aims the probe — never a phantom link')
                }
            }
        }
        ok(armed, 'the read arms (the aim leg has a committed kind to aim)')
    }
}

console.log(fails === 0 ? 'RAILMANUALCHECK: all gates pass' : `RAILMANUALCHECK: ${fails} FAIL`)
process.exit(fails === 0 ? 0 : 1)