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
import { makeGame, step, SCORE_GOAL } from '../src/games/GrindCity/sim.js'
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

console.log(fails === 0 ? '\nscorecheck: ALL GREEN' : `\nscorecheck: ${fails} FAILURES`)
process.exit(fails === 0 ? 0 : 1)
