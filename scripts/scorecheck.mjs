// scorecheck — #10960: THE OPENING EARNS ITS KEEP, pure Node.
//
// Scout round 11's honest gap: both legs banked +6000 inside the first 7 s of
// the run — the zero-input drop-in coast over the opening trench cleared RUN
// 01's 1200 goal before the player had done anything ("+1000 x2 GAP 1-TRICK
// LINE"). The sim's own law names the fix's seam: the drop-away launch is
// "terrain, not a player" (slice 28's launch mark, airTrick.launch). The
// trench now counts only when the player THEMSELVES put the board over it —
// a thrown ollie, a plant, a named trick (Indy + Gap, as today) still pays;
// the terrain's coast pays nothing and clears no goal.
//
// The judgment (#8522 item 4), measured on this check:
//   before: zero-input opening banked +6100 by t=5.4 s (seed 1) — the score
//           goal AND the gap goal both cleared with no input at all.
//   after:  the coast pays nothing (letters only, 100), no goal clears.
//
// Run: npm run scorecheck
// Prove-red: drop `&& gapThrown` from the gap resolution in sim.js — the
// zero-input row reddens (the coast banks again); restore.
import { makeGame, step, SCORE_GOAL, airWordHolds, AIR_WORD_DROP } from '../src/games/GrindCity/sim.js'
import { readFileSync } from 'node:fs'

const dt = 1 / 60
let fails = 0
const ok = (name, cond, extra = '') => {
    console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)
    if (!cond) fails++
}

// Drive the opening (seed 1, the scout's leg): `padAt(t)` presses per tick.
function drive(seed, ticks, padAt) {
    const s = makeGame(seed, 'run'); s.phase = 'play'
    const tricks = [], events = []
    let banked = 0
    for (let t = 0; t < ticks; t++) {
        step(s, padAt ? padAt(t) : {}, dt)
        for (const e of s.events) {
            if (e.startsWith('trick:')) tricks.push(e)
            else if (e === 'gap') events.push(e)
            else if (e.startsWith('bank:')) { events.push(e); banked++ }
        }
        s.events.length = 0
    }
    return { s, tricks, events, banked }
}

// ── 1. THE ZERO-INPUT COAST PAYS NOTHING AND CLEARS NO GOAL (#10960) ──────
// The bug, pinned: before the gate this leg banked +6100 by t=5.4 s and
// cleared both the score and the gap goal with no input at all.
{
    const { s, tricks, events, banked } = drive(1, 480, null)
    ok('#10960 the zero-input opening banks nothing — the coast is the terrain, not the player',
        banked === 0 && !events.includes('gap') && tricks.length === 0,
        `score=${s.score} banks=${banked} tricks=${JSON.stringify(tricks)}`)
    ok('#10960 the zero-input coast clears no goal — the 1200 target is reached by skating, not idling',
        s.gapDone === false && s.goalsDone.score === false && s.goalsDone.gap === false && s.score < SCORE_GOAL,
        `score=${s.score} (goal ${SCORE_GOAL}) gapDone=${s.gapDone} goals=${JSON.stringify(s.goalsDone)}`)
}

// ── 2. ONE OLLIE TAP OFF THE TRENCH STILL CLEARS NOTHING (the desktop leg) ─
// The scout's second leg: a single tap that is not over the trench must not
// turn the terrain's coast into a banked gap line. The tap's OWN air may pay
// on its merits (measured: the t=100 tap's rise banks a Big Air line) — the
// law is the trench, not the whole till.
{
    const { s, events } = drive(1, 480, (t) => ({ a: t === 100 }))
    ok('#10960 one ollie tap away from the trench banks no gap line and clears no goal',
        !events.includes('gap') && s.gapDone === false && s.score < SCORE_GOAL,
        `score=${s.score} gapDone=${s.gapDone} (the tap's own air pays on its merits)`)
}

// ── 3. A THROWN GAP STILL PAYS — the trench is earned, not closed (#10960) ─
// The counter-law: the player throws the ollie at the lip (the measured
// window is 242–250 on this seed; 246 sits mid-window) and the Gap pays.
{
    const { s, tricks } = drive(1, 480, (t) => ({ a: t === 246 }))
    ok('#10960 a player-thrown ollie over the trench still pays the Gap',
        tricks.some(e => e.startsWith('trick:Gap')) && s.gapDone === true,
        `tricks=${JSON.stringify(tricks)} gapDone=${s.gapDone}`)
}

// ── 4. A NAMED TRICK OVER THE TRENCH PAYS BESIDE THE GAP (Indy + Gap) ──────
// The issue's surviving shape: a performed trick rides with the Gap, the
// bonus never out-paying the performance it rides.
{
    const { s, tricks } = drive(1, 480, (t) => ({ a: t === 246, b: t >= 248 && t <= 300 }))
    const named = tricks.filter(e => !e.startsWith('trick:Gap'))
    ok('#10960 a named trick performed over the trench pays beside the Gap',
        named.length > 0 && tricks.some(e => e.startsWith('trick:Gap')) && s.gapDone === true,
        `tricks=${JSON.stringify(tricks)} gapDone=${s.gapDone}`)
}

// ── 5. THE GATE READS THE LAUNCH MARK — the single source stays single ─────
// The drop-away launch still stamps airTrick.launch (slice 28's mark); the
// gap resolution's gate reads it. If the mark is ever renamed away, this row
// reddens before a silent economy change ships.
{
    const src = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    ok('#10960 the gap gate reads the drop-away launch mark — terrain never banks the line',
        /hold: false, launch: true \}/.test(src) && /const gapThrown = !!\(at && !at\.launch\)/.test(src),
        'launch mark + gate both present')
}

// ── 6. #12654 THE AIR WORD NEEDS THE BOARD OVER SOMETHING ───────────────────
// Scout round 23's measured lie: a pumped ollie on flat concrete (launch 0.14,
// land 0, rise 1.41) cashes BIG AIR and stacks seven shouts on the viaduct's
// south band — "amplitude over flat ground is not air over anything". Jon's C
// answer on #12656 settled the shape: the PAY stays (the settled momentum
// economy of #3941 slice 1 keeps every pinned byte — the trick wire, the
// lastAir stamp, the bigair/megair events, the chain and the meter) and only
// the WORD is gated. The word — the toast AND the cabinet's corner-stack
// callout, which reads the `airword` wire — stands on three contexts
// (airWordHolds): the proved gap crossed as today, a wall plant (the
// amplitude PERFORMED, bought with the climb — #10960's own precedent; this
// is the v7/v8/v9 attract voice, measured landing 1.6 m ABOVE the launch
// stamp, so the level test reads |Δ| in either direction), or the ground
// under the board changing level by ≥ AIR_WORD_DROP. Flat-to-flat: the pay
// stands, the shout dies.
// Prove-red: make airWordHolds return true always — the lie row reddens (the
// flat ollie shouts again); return false always — the four context rows
// redden (the viaduct's band-top MEGA goes mute). Restore.
{
    ok('#12654 the word law: flat-to-flat holds nothing; a drop, a rise-onto, a plant and a gap each hold the word',
        airWordHolds(0, 0, false, false) === false &&
        airWordHolds(0.14, 0, false, false) === false &&   // the lie's own measured Δ
        airWordHolds(0, 0.9, false, false) === true &&     // a drop it fell into
        airWordHolds(0.33, 1.92, false, false) === true && // the band-top plant pop (v9's voice)
        airWordHolds(0, 0, true, false) === true &&        // the performed plant
        airWordHolds(0, 0, false, true) === true &&        // the proved gap
        AIR_WORD_DROP === 0.25,
        `AIR_WORD_DROP=${AIR_WORD_DROP}`)

    // One driver for every leg: seed 5, the flat plaza corridor (-4,6)
    // heading -x (parkHeight 0.00 to x=-18 — measured), speed 10. The lie is
    // a REAL ollie press; the context legs are the megajump pin's own
    // synthetic shape (the drop-away site "expressed as it would leave it").
    const airLeg = (mode) => {
        const s = makeGame(5, 'run'); s.phase = 'play'
        s.x = -4; s.z = 6; s.y = 0; s.heading = Math.PI; s.vy = 0; s.speed = 10
        const evs = []
        let msgAtLand = null, gapDone = false
        for (let k = 1; k <= 400; k++) {
            if (k === 1) {
                if (mode === 'lie') { /* the press below throws the ollie */ }
                else if (mode === 'drop') { s.air = true; s.y = 2.0; s.vy = 6.2; s.launchY = 2.0; s.airTop = 2.0; s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }; s.airVXZ = 10 }
                else if (mode === 'rise-onto') { s.x = -4; s.z = 6; s.heading = Math.PI / 2; s.air = true; s.vy = 7.3; s.launchY = s.y; s.airTop = s.y; s.airTrick = { t: 0, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }; s.airVXZ = s.speed }
                else if (mode === 'plant') { s.air = true; s.vy = 6.2; s.launchY = 0; s.airTop = 0; s.airTrick = { t: 0.5, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0, plant: true, plantPts: 120 }; s.airVXZ = 10 }
                else if (mode === 'gap') { s.x = 4; s.z = 5; s.y = 0; s.heading = Math.PI / 2; s.air = true; s.vy = 6.2; s.launchY = 0; s.airTop = 0; s.airTrick = { t: 0.5, grab: null, flip: 0, flipRot: 0, rot: 0, spin: 0 }; s.airVXZ = 10 }
            }
            step(s, mode === 'lie' && k === 1 ? { a: true } : {})
            const tierTick = s.events.some(e => /^trick:(Big|Mega) Air:/.test(e))
            if (tierTick && msgAtLand === null) msgAtLand = s.msg
            gapDone = gapDone || s.gapDone
            evs.push(...s.events.splice(0, s.events.length))
            if (!s.air && k > 5 && (evs.some(e => e.startsWith('bank:')) || evs.includes('bail'))) break
        }
        return {
            evs, msgAtLand, gapDone, score: s.score,
            tier: evs.find(e => /^trick:(Big|Mega) Air:\d+$/.test(e)) || null,
            banked: evs.some(e => e.startsWith('bank:')),
            lastAir: s.lastAir,
        }
    }

    const lie = airLeg('lie')
    ok('#12654 the flat-ground ollie pays and shouts NOTHING — the settled economy keeps its byte (wire, lastAir, bigair, bank) while the airword wire and the tier toast stay dead',
        lie.tier === 'trick:Big Air:172' && lie.lastAir !== null && lie.lastAir.tier === 'Big Air' &&
        lie.evs.includes('bigair') && lie.banked && lie.score > 0 &&
        !lie.evs.includes('airword') && !/^(BIG|MEGA) AIR \+/.test(lie.msgAtLand || ''),
        `tier=${lie.tier} last=${JSON.stringify(lie.lastAir)} msg="${lie.msgAtLand}" score=${lie.score}`)

    const drop = airLeg('drop')
    ok('#12654 a drop air keeps its word — the board fell into ground it launched above (the kicker-lip/deck-edge class)',
        drop.evs.includes('airword') && drop.tier === 'trick:Big Air:172' && /^BIG AIR \+\d+$/.test(drop.msgAtLand || ''),
        `tier=${drop.tier} msg="${drop.msgAtLand}"`)

    const onto = airLeg('rise-onto')
    ok('#12654 a rise-onto air keeps its word — the band-top plant pop lands ABOVE the launch stamp (the v8/v9 attract voice, |Δ| 1.6 measured)',
        onto.evs.includes('airword') && onto.tier === 'trick:Mega Air:293' && /^MEGA AIR \+\d+$/.test(onto.msgAtLand || ''),
        `tier=${onto.tier} msg="${onto.msgAtLand}"`)

    const plant = airLeg('plant')
    ok('#12654 a performed plant keeps its word on flat ground — the amplitude was bought with the climb (#10960\'s performed-context precedent; the v7 voice)',
        plant.evs.includes('airword') && plant.tier === 'trick:Big Air:172' && plant.evs.includes('plant:paid'),
        `tier=${plant.tier} plantPaid=${plant.evs.includes('plant:paid')}`)

    const gap = airLeg('gap')
    ok('#12654 a proved gap keeps its word — the hole crossed as today, Δ=0 so ONLY the gap branch can carry it',
        gap.evs.includes('airword') && gap.evs.includes('gap') && gap.gapDone && gap.tier === 'trick:Big Air:172',
        `tier=${gap.tier} gapDone=${gap.gapDone}`)

    // The wiring, read from the sources (#10960 row 5's own precedent): the
    // sim computes the context at the pay site and rings the wire; the
    // cabinet gates the tier entries on the frame's batch.
    const simSrc = readFileSync(new URL('../src/games/GrindCity/sim.js', import.meta.url), 'utf8')
    const cabSrc = readFileSync(new URL('../src/games/GrindCity/index.jsx', import.meta.url), 'utf8')
    ok('#12654 the wiring reads the sources — land() gates the toast and rings `airword` on the context, the cabinet gates the tier stack entries on the same frame\'s wire',
        /const airWord = airWordHolds\(s\.launchY, s\.y, at !== null && at\.plant === true, gapThis\)/.test(simSrc) &&
        /if \(airWord\) ev\(s, 'airword'\)/.test(simSrc) &&
        /const airWordLit = tickEvents\.includes\('airword'\)/.test(cabSrc) &&
        /\(fname !== 'Big Air' && fname !== 'Mega Air'\) \|\| airWordLit/.test(cabSrc),
        'sim gate + wire + cabinet gate all present')
}

console.log(fails === 0 ? '\nscorecheck: ALL GREEN' : `\nscorecheck: ${fails} FAILURES`)
process.exit(fails === 0 ? 0 : 1)
