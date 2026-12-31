// LANECHECK — the #1258 fleet planner + slot wiring, pinned offline.
//
//   npm run lanecheck
//
// Layer A runs the pure core (scripts/lib/lanes.mjs, floor.js slotsLine,
// studiotrial verdict/report) over fixtures; layer B pins the wiring across
// warden.sh, forge.sh, the plist, the claim scripts, watch panes, telemetry
// board.json slots, the board JSX and both playbooks. One alias, no new
// framework (AGENTS rule 6).
//
// Mutant proof (required one): flip `queueFree > freeSlots` to `>=` in
// scripts/lib/lanes.mjs — A6's "queue 2, both builders free" fixture goes red
// (QA would steal a builder's game). For #1290 the same works on the reserve:
// flip `studioUp && qaStudioQueue` to `false` in lib/lanes.mjs — A8d goes red
// (mini would collide with studio on the last item). Both verified by hand.
// For #1372 the flagship tail flips the same way: change `<=` to `<` in the
// qaMiniFlagship line — A9b goes red (mini would idle while studio's reserve
// covers the only queue item). For #1377 turn the reboot `break` in
// floor.js throughputLine into `continue` — B5c goes red (a counter delta
// across a server reboot is nonsense, never a rate). For #1430 drop the
// `content !== headContent` guard in lib/statepark.mjs newestReport — D2a goes
// red (a checkout-reverted STATE.md is the newest file on disk and would
// masquerade as the fresh report). For #7071 narrow the parkFiles glob in
// lib/statepark.mjs to /^STATE\.[ab]\.parked\.md$/ — D5a goes red (a slot-d
// fresh park is write-only again, the stale a/b report gets served); drop the
// `.parked.md` suffix from the same regex — D6b goes red (near-miss scratch
// files ride into the candidate set). Both verified by hand. For #2121 flip `age > capSec` to `false`
// in scripts/lib/lanebusy.mjs — E3 goes red (a server that outlived every cap
// would wedge the lane's kicks forever). For #2797 three flips: delete the
// holder-skip block in kick_slot (warden.sh) — F2 goes red (a live build on
// the other slot stacks idle comments toward a false stalled); remove the
// target clear in the skip branch — F3 goes red (the skipped slot would stay
// exempt from never-dry forever); in idle-kick.mjs revert the catch to
// `issues = []` — F4 goes red (a GitHub blip fabricates a KICK), and revert
// the held union to building-qa-only — F5 goes red (one lane per game breaks
// for builders, the Nov 22 double-kick). All four verified by hand. For #3419
// flip the `stampCapMin` default to 0 in scripts/lib/slotlive.mjs — G2 goes
// red (a mid-sweep mutant stamp would stop blocking kicks, the Nov 25
// double-spawn). Verified by hand. For #6745 flip `has(i, 'parked')` to
// `false` in the `parked` check of scripts/lib/lanes.mjs — A2b goes red (a
// parked-label item rides the queue tier back onto the ladder, #549's
// churn); drop the `STALLED:` title clause — A2b goes red (a stalled corpse
// rides its `building` label into the warden's kicks, #3941's churn). Both
// verified by hand. For #6163 flip `l.startedSec > death.exitSec`
// to `<` in scripts/lib/lanebusy.mjs zombieVerdict — H1 and H2 go red (the
// predates-death guard inverted: an orphan would HOLD while a listener newer
// than the corpse — possibly #2121's live serve driver — would be killed)
// and H19 goes red (the CLI's BUSY fixture prints ZOMBIE — the same flip is
// the ms-vs-s exitSec unit bug seen end to end). Verified by hand. For #6192
// change the dedup read in warden.sh step 4c from `labels=red-main` to
// `labels=redmain` — I2 goes red (a second red night would file a duplicate
// issue, and the handoff would never find the first). Verified by hand.
// For #7499 three flips, all verified by hand: revert `[$all[] | .body] as
// $b` to `[.[] | .body]` — F11b/c go red (the $b line indexes the slurped
// PAGE array: every holder query dies on gh's real output shape, the engine
// lie the F7 string pin could not see); change gh_lane_live's dead-record
// `return 2` to `return 0` — lanelivecheck C3a + F1 go red (the mislabel
// that turned a dead resolver into hours of "live" lanes); drop the
// never-dry `break` — F10 goes red (three sessions race one shared stage).
// For #10516 drop the identity period from the critic-seat prompt in
// forge.sh ("slot $SLOT. Wearing" -> "slot $SLOT wearing") — the #10516
// critic-leg pins go red for all five slots (the witness contract the seat
// fire just broke: seatLive never saw a live critic fire). Verified by hand.
// For #7903 three flips, all verified by hand: in scripts/lib/slotlive.mjs
// drop the `sig.streamPastExit` conjunct from the tap witness — G14/G17b go
// red (a cleanly finished session's own last gasp would HOLD the lane: every
// resume taxed, #3419's law inverted); drop the `st <= streamCap` clause —
// G15 goes red (a dead worker's frozen tap wedges the lane's kicks forever,
// the #3419 shape the caps exist to bound); in scripts/warden.sh drop the
// `--stream` argument from slot_live — G18 goes red (the table's STREAM
// feeds nothing, the witness stays dark for every lane — #7903's shape).
// For #8724 two flips, all verified by hand: in scripts/lib/slotlive.mjs
// drop the `(ex == null || ex <= streamCap)` clause from the tap witness —
// G19/G17d go red (post-exit tap writes refresh the rolling cap and pin a
// dead lane: the 2026-12-18 slot-a shape, ~5 h of skip-kicks on corpses); drop
// the collector's `exitAgeMin` pairing — G17d goes red (the bound never
// reaches production, the verdict keeps the rolling window); drop the
// `saw ${SLOT_LIVE_SEES:-LIVE}` suffix from a warden skip-kick log — G21
// goes red (the log discards what the witness saw again).
// For #7930 drop the `== *opencode*` chain HOLD in scripts/portreap.sh — K6
// goes red (an orphaned listener carrying the serve-host token would be
// reaped: #2121's live driver killed); drop the age floor — K4b goes red (a
// just-started tree would be reaped); drop the npmorph disjunct from the
// death proof — K5b goes red (#7930's own shape, the PPID-1 npm launcher,
// would HOLD instead of being reaped). K4 pins the worst failure — a
// listener with a live parent is never killed; its HOLD reason is
// environment-bound (under a session every spawnable chain carries opencode,
// so the chain rule answers first). The death proof's other arm (a
// hand-started server: no opencode, live terminal parent) cannot be
// constructed from inside a session — K2 pins its source text. Verified by
// hand.

import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, readFileSync, utimesSync, mkdirSync, appendFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { builderLadder, lanePlan, lanePattern } from './lib/lanes.mjs'
import { LANE_NAMES } from './lib/laneNames.mjs'
import { laneVerdict, zombieVerdict, deadEvidence } from './lib/lanebusy.mjs'
import { slotVerdict, slotLive, DEFAULT_STAMP_CAP_MIN, DEFAULT_LOG_CAP_MIN, DEFAULT_STREAM_CAP_MIN } from './lib/slotlive.mjs'
import { parkPath, newestReport, readReport, parkReport } from './lib/statepark.mjs'
import { flagshipStage, heldGames, qaIdleStage, weakestStage, parseGaps } from './lib/idle.mjs'
import { slotsLine, throughputLine } from '../src/pages/floor.js'
import { trialVerdict, reportText, laneSplit, VERDICT_FILE,
    usageWindow, spark, streamStats, laneOfClaims, boxMisses, parseSpanName, BOX_MIN } from './studiotrial.mjs'

const here = dirname(fileURLToPath(import.meta.url))
let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

const L = (name) => ({ name })
const iss = (number, labels, { user = 'jalfern', state = 'open', created_at = '2026-10-01T00:00:00Z' } = {}) =>
    ({ number, title: `t${number}`, state, user: { login: user }, created_at, labels: labels.map(L), pull_request: undefined })

section('A. pure planner')

// A1 — ladder order: corpse → steer → next → oldest queue → newest queue →
// feedback → oldest bug (#7131 bottom rung)
{
    const issues = [
        iss(5, ['game-queue'], { created_at: '2026-10-20T00:00:00Z' }),
        iss(3, ['building', 'stalled']),                       // stalled corpse waits for Jon
        iss(9, ['next']),
        iss(7, ['steer']),
        iss(4, ['game-queue'], { created_at: '2026-10-10T00:00:00Z' }),
        iss(1, ['feedback']),
        iss(2, ['bug'], { created_at: '2026-11-01T00:00:00Z' }),
        iss(8, ['bug'], { created_at: '2026-10-15T00:00:00Z' }),
    ]
    const ladder = builderLadder(issues).map((i) => i.number)
    ok(JSON.stringify(ladder) === JSON.stringify([7, 9, 4, 5, 1, 8, 2]), `A1 ladder order: got ${ladder}`)
}

// A1b — #6178: the builder feedback rung is PLAYER bug reports. The QA
// lane's own passes (title "QA — …", the warden triage's discriminator)
// never enter the ladder; player bugs rank after the queue, oldest first.
{
    const issues = [
        { ...iss(1, ['feedback']), title: 'BUG: the rider falls through the ramp lip' },
        { ...iss(4, ['feedback']), title: 'BUG: score never banks', created_at: '2026-10-03T00:00:00Z' },
        { ...iss(2, ['feedback']), title: 'QA — SKYHOOK SALVAGE: polish pass' },
        { ...iss(3, ['game-queue']), created_at: '2026-10-05T00:00:00Z' },
    ]
    const ladder = builderLadder(issues).map((i) => i.number)
    ok(JSON.stringify(ladder) === JSON.stringify([3, 1, 4]), `A1b QA pass excluded, player bugs after queue oldest-first: got ${ladder}`)
}

// A1c — #7131: the bottom `bug` rung. Held forms stay out exactly as the
// issue lists (a `building` bug rides the corpse tier ONCE; the rest the ok()
// filter already excludes), a `QA — …` title with `bug` stays QA's (#6178),
// and a bug carrying an upper rung's label dedupes there — the rung is for
// notes NO upper tier routes. Oldest first; the warden planner targets it on
// an otherwise empty board (lanePlan path, done-when #3).
{
    const held = [
        iss(1, ['bug', 'building-qa']),
        iss(2, ['bug', 'waiting-jon']),
        iss(3, ['bug', 'parked']),
        iss(4, ['bug', 'stalled']),
        iss(5, ['bug', 'lane:manual']),
        iss(6, ['bug', 'needs-approval']),
    ]
    const heldLadder = builderLadder(held).map((i) => i.number)
    ok(heldLadder.length === 0, `A1c held bugs excluded: got ${heldLadder}`)
    const corpse = builderLadder([iss(7, ['bug', 'building'])]).map((i) => i.number)
    ok(JSON.stringify(corpse) === JSON.stringify([7]), `A1c building bug rides the corpse tier once: got ${corpse}`)
    const qaTitle = builderLadder([{ ...iss(8, ['bug']), title: 'QA — SKYHOOK SALVAGE: polish pass' }]).map((i) => i.number)
    ok(qaTitle.length === 0, `A1c QA-title bug stays with QA (#6178): got ${qaTitle}`)
    const dedupe = builderLadder([iss(9, ['bug', 'feedback'])]).map((i) => i.number)
    ok(JSON.stringify(dedupe) === JSON.stringify([9]), `A1c bug+feedback rides the feedback tier once: got ${dedupe}`)
    const order = builderLadder([
        iss(12, ['bug'], { created_at: '2026-10-05T00:00:00Z' }),
        iss(11, ['bug'], { created_at: '2026-10-01T00:00:00Z' }),
        iss(10, ['feedback'], { created_at: '2026-11-01T00:00:00Z' }),
    ]).map((i) => i.number)
    ok(JSON.stringify(order) === JSON.stringify([10, 11, 12]), `A1c feedback outranks bugs, bugs oldest-first: got ${order}`)
    const plan = lanePlan({ issues: [iss(1, ['bug'], { created_at: '2026-10-01T00:00:00Z' })], freeA: true, freeB: false })
    ok(plan.targets.a === 1 && plan.kick.a === true,
        `A1c lanePlan targets the bug rung on an empty board: ${JSON.stringify(plan.targets)}`)
}

// A1d — #8724 defect 2: holder_live. The warden's plan-time prefetch stamps
// holder_live=true on open building issues whose holder verdict is a live
// lane (<90 min). A held issue leaves the ladder ENTIRELY — the ok filter,
// not just the corpse tier, so a building+game-queue issue cannot leak into
// the queue tier and be handed to a free slot. Absent field = today's
// behavior exactly (fail-open; the kick-time target-held check backstops).
{
    const issues = [
        { ...iss(1, ['building']), holder_live: true },
        { ...iss(2, ['building', 'game-queue']), holder_live: true },
        { ...iss(3, ['building']), holder_live: false },
        iss(4, ['building']),
    ]
    const ladder = builderLadder(issues).map((i) => i.number)
    ok(JSON.stringify(ladder) === JSON.stringify([3, 4]), `A1d holder_live issues leave the ladder entirely — no queue-tier leak: got ${ladder}`)
    const plan = lanePlan({ issues: [{ ...iss(5, ['building']), holder_live: true }, iss(6, ['building'])], freeA: true, freeB: false })
    ok(plan.targets.a === 6, `A1d lanePlan hands the free slot the unheld building issue: ${JSON.stringify(plan.targets)}`)
}

// A2 — unclaimable labels never enter the ladder
{
    const ladder = builderLadder([
        iss(1, ['game-queue', 'needs-approval']),
        iss(2, ['game-queue', 'waiting-jon', 'question']),
        iss(3, ['game-queue', 'building-qa']),
    ]).map((i) => i.number)
    ok(ladder.length === 0, `A2 parked/QA-held items excluded: got ${ladder}`)
}

// A2b — #6745: the two mechanical park carriers are honored — the `parked`
// label ("Jon: not now, not killed. No lane picks it up.", live on #549)
// and the `STALLED:` title prefix (the documented breaker dailylog.mjs
// reads; live on #3941, whose `building` label rode the corpse tier into
// the warden's kicks). A parked item also never inflates the QA queue
// counts — the same parked() gates lanePlan's ok filter.
{
    const ladder = builderLadder([
        iss(1, ['game-queue', 'parked']),
        { ...iss(2, ['building']), title: 'STALLED: STEER — GRIND CITY is the new flagship' },
        iss(3, ['next']),
    ]).map((i) => i.number)
    ok(JSON.stringify(ladder) === JSON.stringify([3]), `A2b parked label + STALLED: title excluded: got ${ladder}`)
    const plan = lanePlan({ issues: [iss(1, ['game-queue', 'parked']), { ...iss(2, ['building']), title: 'STALLED: held' }], freeA: true, freeB: true })
    ok(plan.counts.queueFree === 0 && plan.targets.a === null && plan.targets.b === null,
        `A2b parked items never reach a target or the QA counts: ${JSON.stringify(plan.targets)} qf=${plan.counts.queueFree}`)
}

// A3 — steer counts only from jalfern
{
    const ladder = builderLadder([
        iss(1, ['steer'], { user: 'rando' }),
        iss(2, ['next']),
    ]).map((i) => i.number)
    ok(JSON.stringify(ladder) === JSON.stringify([2]), `A3 rando steer outranked: got ${ladder}`)
}

// A4 — two free slots get two DISTINCT targets; kick flags follow
{
    const plan = lanePlan({
        issues: [iss(4, ['game-queue'], { created_at: '2026-10-10T00:00:00Z' }),
            iss(5, ['game-queue'], { created_at: '2026-10-20T00:00:00Z' })],
        freeA: true, freeB: true, bLoaded: true,
    })
    ok(plan.targets.a === 4 && plan.targets.b === 5, `A4 distinct targets a/b: got ${JSON.stringify(plan.targets)}`)
    ok(plan.kick.a && plan.kick.b, 'A4 both free slots kick')
}

// A5 — a busy slot passes its ladder position to the next free slot
{
    const plan = lanePlan({ issues: [iss(4, ['game-queue'])], freeA: false, freeB: true, bLoaded: true })
    ok(plan.targets.b === 4 && !plan.targets.a && plan.kick.b && !plan.kick.a,
        `A5 busy a, b inherits ladder head: got ${JSON.stringify(plan.targets)}`)
}

// A5b — the M5 Studio slots c, d ride the same ladder (#6156), and lane e
// (#7255, the third M5 slot on trial) joins it: five free slots, five
// distinct targets in slot order; a busy slot passes its position down;
// and the QA queue shares count c, d and e as builder slots.
{
    const q = (n) => iss(n, ['game-queue'], { created_at: `2026-10-${10 + n}T00:00:00Z` })
    const five = lanePlan({ issues: [q(4), q(5), q(6), q(7), q(8)], freeA: true, freeB: true, freeC: true, freeD: true, freeE: true })
    ok(JSON.stringify(five.targets) === JSON.stringify({ a: 4, b: 5, c: 6, d: 7, e: 8 }) && five.kick.c && five.kick.d && five.kick.e,
        `A5b five free slots, five distinct targets: got ${JSON.stringify(five.targets)}`)
    const cd = lanePlan({ issues: [q(4), q(5)], freeA: false, freeB: false, freeC: true, freeD: true })
    ok(cd.targets.c === 4 && cd.targets.d === 5 && !cd.targets.a && !cd.targets.b && !cd.targets.e,
        `A5b busy a/b, c/d inherit the ladder head and e stays null: got ${JSON.stringify(cd.targets)}`)
    const none = lanePlan({ issues: [q(4)], freeA: true, freeB: true })
    ok(none.targets.c === null && none.targets.d === null && none.targets.e === null && !none.kick.c && !none.kick.d && !none.kick.e,
        'A5b c/d/e default to not free: no M5 Studio, no target')
    ok(lanePlan({ issues: [q(4), q(5)], freeA: false, freeB: false, freeC: true, freeD: true, freeE: true }).qaStudioQueue === false
        && lanePlan({ issues: [q(4), q(5), q(6)], freeA: false, freeB: false, freeC: true, freeD: true }).qaStudioQueue === true,
        'A5b QA studio takes the queue only past the free M5 slots too')
}

// A6 — slot b not loaded (job missing / trial reverted): never a target
{
    const plan = lanePlan({ issues: [iss(4, ['game-queue']), iss(5, ['game-queue'])],
        freeA: false, freeB: true, bLoaded: false })
    ok(!plan.targets.b && !plan.kick.b, 'A6 unloaded slot b takes nothing')
}

// A7 — QA studio queue-fallthrough matrix
{
    const fb = iss(1, ['feedback'])
    const q1 = iss(4, ['game-queue'], { created_at: '2026-10-10T00:00:00Z' })
    const q2 = iss(5, ['game-queue'], { created_at: '2026-10-11T00:00:00Z' })
    const q3 = iss(6, ['game-queue'], { created_at: '2026-10-12T00:00:00Z' })
    ok(lanePlan({ issues: [fb, q1], freeA: true, freeB: true }).qaStudioQueue === false,
        'A7a feedback exists -> normal studio path, no queue flag')
    ok(lanePlan({ issues: [q1], freeA: false, freeB: false }).qaStudioQueue === true,
        'A7a2 builders busy + queue 1 -> studio may take the queue')
    ok(lanePlan({ issues: [q1], freeA: true, freeB: false }).qaStudioQueue === false,
        'A7b queue 1, a free -> the builder takes it, no QA steal')
    ok(lanePlan({ issues: [q1, q2], freeA: true, freeB: true }).qaStudioQueue === false,
        'A7c queue 2, both builders free -> no QA steal (this is the mutant line)')
    ok(lanePlan({ issues: [q1, q2, q3], freeA: true, freeB: true }).qaStudioQueue === true,
        'A7d queue 3 > 2 free slots -> QA takes the third')
}

// A8 — QA mini queue-fallthrough matrix (#1290): mini takes the queue only
// after builders AND studio (when it can run) take theirs.
{
    const fb = iss(1, ['feedback'])
    const q = (n, day) => iss(n, ['game-queue'], { created_at: `2026-10-${day}T00:00:00Z` })
    ok(lanePlan({ issues: [fb, q(4, 10)], freeA: true, freeB: true }).qaMiniQueue === false,
        'A8a feedback exists -> mini keeps the feedback path, no queue flag')
    ok(lanePlan({ issues: [q(4, 10)], freeA: false, freeB: false, studioUp: true }).qaMiniQueue === false,
        'A8b builders busy, queue 1, studio up -> the item is studio\'s, mini waits')
    ok(lanePlan({ issues: [q(4, 10)], freeA: false, freeB: false, studioUp: false }).qaMiniQueue === true,
        'A8c studio down -> mini takes studio\'s share (no lane idles)')
    ok(lanePlan({ issues: [q(4, 10), q(5, 11)], freeA: false, freeB: false, studioUp: true }).qaMiniQueue === true,
        'A8d busy builders, queue 2, studio up -> one survives for mini')
    ok(lanePlan({ issues: [q(4, 10), q(5, 11)], freeA: true, freeB: true, studioUp: true }).qaMiniQueue === false,
        'A8e both builders free, queue 2 -> builders cover it, no QA steal')
    ok(lanePlan({ issues: [q(4, 10), q(5, 11), q(6, 12)], freeA: true, freeB: true, studioUp: true }).qaMiniQueue === false,
        'A8f queue 3, two builders + studio -> studio takes the third, mini still waits')
    ok(lanePlan({ issues: [q(4, 10), q(5, 11), q(6, 12), q(7, 13)], freeA: true, freeB: true, studioUp: true }).qaMiniQueue === true,
        'A8g queue 4 -> the fourth survives for mini')
    ok(lanePlan({ issues: [q(4, 10), q(5, 11)], freeA: false, freeB: true, bLoaded: false, studioUp: true }).qaMiniQueue === true,
        'A8h slot b unloaded -> one free builder, studio takes one, mini the last')
    ok(lanePlan({ issues: [q(4, 10)], freeA: false, freeB: false, studioUp: true }).counts.studioReserve === 1,
        'A8i reserve counted when studio is queue-bound and up')
}

// A9 — QA mini flagship fallback (#1372): the #878 flagship stage is mini's
// tail when feedback AND queue leave it nothing. Queue outranks the flagship
// stage per tick (e-prime), and whether the gap survives studio's share is a
// runtime warden fact (STUDIO_FLAGSHIPPED), pinned in C below.
{
    const fb = iss(1, ['feedback'])
    const q = (n, day) => iss(n, ['game-queue'], { created_at: `2026-10-${day}T00:00:00Z` })
    ok(lanePlan({ issues: [fb], freeA: false, freeB: false }).qaMiniFlagship === false,
        'A9a feedback exists -> mini works feedback, no flagship flag')
    ok(lanePlan({ issues: [q(4, 10)], freeA: false, freeB: false, studioUp: true }).qaMiniFlagship === true,
        'A9b queue 1 absorbed by studio reserve -> mini idle -> flagship eligible (mutant line: <= flipped to <)')
    ok(lanePlan({ issues: [q(4, 10)], freeA: false, freeB: false, studioUp: false }).qaMiniFlagship === false,
        'A9c studio down -> mini takes the queue item instead (queue wins the tick)')
    ok(lanePlan({ issues: [q(4, 10), q(5, 11)], freeA: false, freeB: false, studioUp: true }).qaMiniFlagship === false,
        'A9d queue survives for mini -> queue build, not flagship')
    ok(lanePlan({ issues: [q(4, 10), q(5, 11)], freeA: true, freeB: true }).qaMiniFlagship === true,
        'A9e queue covered by the two builders -> mini idle -> flagship eligible')
    ok(lanePlan({ issues: [], freeA: false, freeB: false }).qaMiniFlagship === true,
        'A9f board fully dry -> flagship fallback is mini\'s tail')
}

// A10 — #2280: mini2 reserves mini's share too (same ladder shape, one step
// down). Mutant note: flip `miniReserve` to 0 or drop miniUp and these reddens.
{
    const q = (n, day) => iss(n, ['game-queue'], { created_at: `2026-10-${day}T00:00:00Z` })
    ok(lanePlan({ issues: [q(4, 10)], freeA: false, freeB: false, studioUp: true, miniUp: true }).qaMini2Queue === false,
        'A10a queue 1 absorbed by studio reserve -> nothing left for mini2')
    ok(lanePlan({ issues: [q(4, 10), q(5, 11)], freeA: false, freeB: false, studioUp: true, miniUp: true }).qaMini2Queue === false,
        'A10b queue 2: studio + mini take theirs -> mini2 stays out (mutant line: miniReserve dropped)')
    ok(lanePlan({ issues: [q(4, 10), q(5, 11), q(6, 12)], freeA: false, freeB: false, studioUp: true, miniUp: true }).qaMini2Queue === true,
        'A10c queue 3 survives builders+studio+mini shares -> mini2 joins the queue')
    ok(lanePlan({ issues: [q(4, 10), q(5, 11)], freeA: false, freeB: false, studioUp: true, miniUp: false }).qaMini2Queue === true,
        'A10d mini down -> its share passes to mini2 (no idle while a game waits)')
    ok(lanePlan({ issues: [q(4, 10)], freeA: false, freeB: false, studioUp: true, miniUp: true }).qaMini2Flagship === true,
        'A10e all shares consumed -> mini2 flagship-eligible (tail rule)')
    ok(lanePlan({ issues: [q(4, 10), q(5, 11), q(6, 12)], freeA: false, freeB: false, studioUp: true, miniUp: true }).qaMini2Flagship === false,
        'A10f queue reaches mini2 -> queue wins the tick, not flagship')
    ok(lanePlan({ issues: [] }).qaMini2Flagship === true,
        'A10g fully dry -> both mini lanes flagship-eligible (warden sequences them, claims collide safely)')
}

// A11 — #3093: `lane:manual` is a hand-run lane's claim (docs/MANUAL-LANE.md).
// No automatic ladder may reach these issues, the QA fall-through never counts
// them, and the warden's kick targets skip them. Mutant proof: drop the
// `manualHeld` filter in builderLadder — A11a/A11b go red (a manual claim
// would ride the corpse rung straight to an idle builder).
{
    const M = ['lane:manual']
    ok(builderLadder([iss(1, ['game-queue', ...M]), iss(2, ['next', ...M]), iss(3, ['feedback', ...M])]).length === 0,
        'A11a lane:manual items enter the builder ladder')
    const mixed = builderLadder([
        iss(1, ['building', ...M]),      // hand claim: must NOT surface as a corpse
        iss(2, ['building']),           // builder corpse: must still surface first
        iss(3, ['game-queue', ...M], { created_at: '2026-10-05T00:00:00Z' }),
    ]).map((i) => i.number)
    ok(JSON.stringify(mixed) === JSON.stringify([2]),
        `A11b manual claim outranks/contaminates the corpse rung: got ${mixed}`)
    const plan = lanePlan({ issues: [iss(1, ['game-queue', ...M]), iss(2, ['game-queue'])],
        freeA: true, freeB: true, bLoaded: true })
    ok(plan.targets.a === 2 && plan.targets.b == null && plan.counts.queueFree === 1,
        `A11c targets/queueFree count manual work: got ${JSON.stringify(plan)}`)
    // manual feedback is not claimable QA work AND does not count as feedback
    // that keeps a QA lane off its flagship tail (same law as waiting-jon #3074).
    // NOTE idle.mjs's contract: raw string labels (idle-kick.mjs's jq shape).
    const siss = (n, labels, title, body) => ({ number: n, title, body, state: 'open',
        user: { login: 'jalfern' }, created_at: '2026-10-01T00:00:00Z', labels, pull_request: undefined })
    const mfb = siss(1, ['feedback', ...M], 'QA — contra: scroll lock', 'contra level 2 scroll freezes')
    ok(qaIdleStage({ issues: [mfb], gapsByGame: { SSX: ['gap one'] } }) !== null,
        'A11d manual feedback blocks the QA flagship tail')
    ok(qaIdleStage({ issues: [siss(1, ['feedback'], 'QA — ssx: gap one', 'SSX gap one detail')],
        gapsByGame: { SSX: ['gap one'] } }) === null,
        'A11d2 claimable feedback must still outrank the flagship tail')
    const namedFix = siss(1, ['feedback', ...M], 'QA — contra: scroll lock', 'contra level 2 scroll freezes')
    const games = [{ dir: 'Contra', label: 'CONTRA', gaps: [] }]
    ok(weakestStage({ games, qaIssues: [namedFix] }) === null,
        'A11e manual-owned feedback scores its game as weakest (a fix no automatic lane may take is not weakness)')
    ok(weakestStage({ games, qaIssues: [siss(1, ['feedback'], 'QA — contra: scroll lock', 'contra level 2 scroll freezes')] }) !== null,
        'A11e2 ordinary feedback must still score weakness (the filter is manual-only)')
    // the manual item still OWNS the gap it names (suppression direction stays)
    ok(flagshipStage({ gapsByGame: { SSX: ['gap one'] }, qaIssues: [Object.assign(iss(1, ['feedback', ...M]), { title: 'QA — ssx', body: 'SSX repeats the opening words of gap one, verbatim here' })], buildingQa: [] }) === null,
        'A11f manual feedback stopped owning the gap it names')
    // #3672: the ladder consumes parseGaps output, so struck bullets must not
    // aim weakestStage at dead ground (2026-11-26: CENTIPEDE 5 / Pac-Man 0 were
    // mostly struck-through shipped work).
    {
        const struck = [{ dir: 'Contra', label: 'CONTRA', gaps: parseGaps('## Honest gaps\n- ~~formations law~~ #3620: shipped the sweep.\n- open gap stays on the ladder here\n') }]
        const st = weakestStage({ games: struck, qaIssues: [] })
        ok(st && st.gap === 'open gap stays on the ladder here',
            '#3672: struck bullets drop out; the live gap still scores (got ' + JSON.stringify(st && st.gap) + ')')
        ok(weakestStage({ games: [{ dir: 'Contra', label: 'CONTRA', gaps: parseGaps('## Honest gaps\n- ~~all of it~~ #3620: shipped.\n') }], qaIssues: [] }) === null,
            '#3672: a title whose every gap is struck is not weak (no kick onto dead ground)')
    }
}

// A12 — #3093 wiring: pulse carries the manual count; the fallback ladder,
// the shared playbook and the protocol doc name lane:manual.
{
    const warden = readFileSync(join(here, 'warden.sh'), 'utf8')
    ok(/MANUAL=\$\(count_label lane:manual\)/.test(warden), 'A12a pulse count for lane:manual missing from warden.sh')
    ok(/manual=\$MANUAL/.test(warden), 'A12b pulse line does not carry manual=$MANUAL')
    ok(/lane:manual/.test(warden), 'A12c the warden fallback ladder still offers manual issues')
    const lanesMd = readFileSync(join(here, 'LANES.md'), 'utf8')
    ok(/lane:manual/.test(lanesMd) && /MANUAL-LANE\.md/.test(lanesMd), 'A12d LANES.md lost the manual-lane skip/pointer')
    ok(/lane:manual/.test(lanesMd), 'A12e LANES.md lost the manual-lane skip')
    const doc = readFileSync(join(here, '..', 'docs', 'MANUAL-LANE.md'), 'utf8')
    ok(/forge-merge\.sh/.test(doc) && /lane:manual/.test(doc) && /STATE\.md/.test(doc),
        'A12f docs/MANUAL-LANE.md missing its merge path, claim label or STATE.md law')
    ok(/MANUAL-LANE\.md/.test(readFileSync(join(here, '..', 'AGENTS.md'), 'utf8')),
        'A12g AGENTS.md lost the pointer to the manual-lane protocol')
}

section('B. board slots + trial verdict')

// B1 — slotsLine pure: null-safe, honest idle/up, trial/fleet word
{
    ok(slotsLine(null) === null && slotsLine(undefined) === null, 'B1a malformed slots hide the row')
    const s = slotsLine({ a: { pid: 1, up: '01:02' }, b: null, qaStudio: { pid: 2, up: '05' }, qaMini: null,
        trial: { since: '2026-10-30T12:00:00Z', reported: false } })
    ok(s && /builder-a:up 01:02/.test(s.text) && /builder-b:idle/.test(s.text) && /fleet:trial/.test(s.text),
        `B1b slots text: got ${s && s.text}`)
    ok(s && s.busy === 1, 'B1c busy counts builder slots only')
    const r = slotsLine({ a: null, b: null, verdict: 'revert 2026-11-01T00:00:00Z (before 2/day after 1/day)' })
    ok(r && /fleet:revert/.test(r.text), `B1d verdict word: got ${r && r.text}`)
}

// B2 — trial verdict: strict rise keeps, tie/decline reverts; report honest
{
    ok(trialVerdict({ closedBefore: new Array(8).fill('x'), closedAfter: new Array(12).fill('x') }).keep === true,
        'B2a 12 > 8 in 48h windows -> keep')
    ok(trialVerdict({ closedBefore: new Array(8).fill('x'), closedAfter: new Array(8).fill('x') }).keep === false,
        'B2b tie is "did not go up" -> revert')
    const t = reportText({ since: '2026-10-30T12:00:00Z', until: '2026-11-01T12:00:00Z',
        verdict: trialVerdict({ closedBefore: new Array(8).fill('x'), closedAfter: new Array(4).fill('x') }) })
    ok(/VERDICT: REVERT/.test(t) && /tokens\/s/.test(t) && /items\/day/.test(t),
        'B2c report names the verdict out loud and states the metric honestly')
    ok(VERDICT_FILE === '/tmp/forge/studio-lanes.verdict', 'B2d verdict file path constant (writer retired with #5440)')
}

// B3 — lane split (#1290): ships classified by LAST claim lineage; mini visible
{
    const rows = [
        { claims: ['FORGE (a): claimed 2026-10-30T01:00Z — plan: x'] },
        { claims: ['FORGE (b): claimed 2026-10-30T01:00Z — plan: x', 'FORGE (b): checkpoint 2026-10-30T02:00Z'] },
        { claims: ['QA (studio): claimed 2026-10-30T01:00Z — plan: x'] },
        { claims: ['QA (builder): claimed 2026-10-30T01:00Z — plan: x'] },
        { claims: ['QA (mini): claimed 2026-10-30T01:00Z — plan: x'] },
        { claims: ['QA (mbp): claimed 2026-10-30T01:00Z — plan: x'] },
        { claims: [] },
        { claims: ['QA (mini): claimed 2026-10-30T01:00Z — plan: x', 'QA (studio): claimed 2026-10-30T03:00Z (last claim was mini\'s) — plan: y'] },
        { claims: ['WARDEN: builder b idle, kicked a session'] },
    ]
    const s = laneSplit(rows)
    ok(s.builder === 2 && s.studioQa === 3 && s.mini === 1 && s.other === 3,
        `B3a lineage split builder/studioQa/mini/other: got ${JSON.stringify(s)}`)
    ok(s.studioQa === 3 && s.mini === 1,
        'B3b takeover (mini->studio) counts studio, the parked mbp and unclaimed land in other')
    const t = reportText({ since: '2026-10-30T12:00:00Z', until: '2026-11-01T12:00:00Z',
        verdict: trialVerdict({ closedBefore: new Array(8).fill('x'), closedAfter: new Array(12).fill('x') }),
        split: { builder: 2, studioQa: 3, mini: 1, other: 3 } })
    ok(/mini QA 1/.test(t) && /Lane split \(after window\)/.test(t),
        'B3c report shows mini ships on their own line')
    ok(!/Lane split/.test(reportText({ since: 'a', until: 'b', verdict: trialVerdict({}) })),
        'B3d no split passed -> no split line (pre-#1290 report shape unchanged)')
}

// B4 — aggregate throughput math (#1299): all-stream tokens/hr, stream stats,
// time-box misses, sparkline chart — pinned offline against fixtures.
{
    // B4a usageWindow: tz from `start`, partial-hour fractions, quiet coverage
    const day = (n) => Array.from({ length: 24 }, () => n)
    const usage = { start: '2026-10-29T00:00:00-07:00', heatmap: [{ date: '2026-10-29', tokens: day(1000) }] }
    const full = usageWindow(usage, Date.parse('2026-10-29T07:00:00Z'), Date.parse('2026-10-30T07:00:00Z'))
    ok(full && full.tokens === 24000 && full.hours === 24, `B4a full local day: ${JSON.stringify(full && { t: full.tokens, h: full.hours })}`)
    const part = usageWindow(usage, Date.parse('2026-10-29T08:00:00Z'), Date.parse('2026-10-29T09:30:00Z'))
    ok(part && part.tokens === 1500 && part.hours === 1.5, `B4b partial window fractions the boundary hour: ${JSON.stringify(part && { t: part.tokens, h: part.hours })}`)
    const quiet = usageWindow({ start: '2026-10-29T00:00:00-07:00', heatmap: [{ date: '2026-10-29', tokens: day(0) }] },
        Date.parse('2026-10-29T07:00:00Z'), Date.parse('2026-10-30T07:00:00Z'))
    ok(quiet && quiet.tokens === 0 && quiet.hours === 24, 'B4c quiet hours still count as coverage')
    ok(usageWindow(null, 0, 1) === null && usageWindow({ heatmap: [] }, 0, 1) === null,
        'B4d missing usage payload is null, never a throw')

    // B4e spark
    ok(spark([0, 50, 100]) === '▁▅█' && spark([]) === '·' && spark([0, 0, 0]) === '···',
        `B4e sparkline scale + zero handling: ${spark([0, 50, 100])}`)

    // B4f streamStats from ledger rows
    const rows = [
        { ts: 1000, tps: { omlx: { n: 2 } } },          // before window — ignored
        { ts: 2000, tps: { omlx: { n: 3 } } },
        { ts: 2300, tps: { omlx: { n: 1 } } },
        { ts: 2600, tps: { omlx: { n: 0 } } },
        { ts: 3000, tps: { omlxmini: { n: 9 } } },       // other box — ignored
    ]
    const st = streamStats(rows, 'omlx', 1500 * 1000, 2500 * 1000)
    ok(st && st.samples === 2 && st.mean === 2 && st.max === 3 && st.since === '1970-01-01T00:33:20Z',
        `B4f stream stats mean/max/window: ${JSON.stringify(st)}`)
    ok(streamStats(rows, 'omlxmbp', 0, 9e12) === null, 'B4g box with no samples -> null (honest line)')

    // B4h laneOfClaims: last lineage wins; parked/unknown lanes are null
    ok(laneOfClaims(['FORGE (a): claimed x', 'FORGE (b): claimed y']) === 'b', 'B4h takeover moves the ship')
    ok(laneOfClaims(['QA (mini): claimed x']) === 'qaMini' && laneOfClaims(['QA (studio): checkpoint x']) === 'qaStudio'
        && laneOfClaims(['QA (mbp): claimed x']) === null && laneOfClaims([]) === null,
        'B4i lanes map, parked mbp + unclaimed are null')

    // B4j boxMisses: spans vs ships across the four lanes
    const H = 3600e3
    const t0 = Date.parse('2026-11-01T00:00:00Z')
    const spans = [
        { lane: 'a', startMs: t0, endMs: t0 + 178 * 60e3, alive: false },   // hit, shipped
        { lane: 'b', startMs: t0, endMs: t0 + 175 * 60e3, alive: false },   // hit, missed
        { lane: 'b', startMs: t0 + 200 * 60e3, endMs: t0 + 260 * 60e3, alive: false }, // short, not hit
        { lane: 'qaMini', startMs: t0, endMs: t0 + 61 * 60e3, alive: false }, // hit, missed
        { lane: 'qaStudio', startMs: t0, endMs: t0 + 59 * 60e3, alive: true }, // alive — excluded
        { lane: 'a', startMs: t0 - 50 * H, endMs: t0 - 49 * H, alive: false },  // outside window
    ]
    const ships = [{ lane: 'a', atMs: t0 + 100 * 60e3 }, { lane: 'b', atMs: t0 + 195 * 60e3 }] // b's ship lands between spans
    const m = boxMisses(spans, ships, t0 - 48 * H, t0 + 48 * H)
    ok(m.a.n === 1 && m.a.hit === 1 && m.a.miss === 0, `B4j shipped span clears: ${JSON.stringify(m.a)}`)
    ok(m.b.n === 2 && m.b.hit === 1 && m.b.miss === 1, `B4k short span not a hit; missed span counted: ${JSON.stringify(m.b)}`)
    ok(m.qaMini.n === 1 && m.qaMini.miss === 1 && m.qaStudio.n === 0, 'B4l QA lanes separate; alive span never judged')

    // B4m span-name parsing (log naming IS the identity)
    ok(parseSpanName('qa-studio-20261031-134321.log').lane === 'qaStudio'
        && parseSpanName('qa-20261031-131259.log').lane === 'qaMini'
        && parseSpanName('20261030-203144.log').lane === 'builder'
        && parseSpanName('notes.txt') === null && parseSpanName('dev-b-wizardry.log') === null,
        'B4m session-log names map to lanes; foreign files rejected')
    ok(BOX_MIN.a === 180 && BOX_MIN.b === 180 && BOX_MIN.qaStudio === 60 && BOX_MIN.qaMini === 60,
        'B4n time boxes: 3 h builders, 1 h QA (matches the prompts)')

    // B4o reportText with perf — every #1299 face, honestly degraded without
    const perf = {
        boxes: [{ name: 'Studio', before: { tokens: 48000, hours: 48 }, after: { tokens: 96000, hours: 48 },
            streams: { samples: 100, mean: 1.4, max: 4, since: '2026-10-31T21:00:00Z' } },
        { name: 'Mini', before: { tokens: 20000, hours: 48 }, after: null, streams: null }],
        spansBefore: { a: { n: 2, hit: 1, miss: 1 }, b: { n: 0, hit: 0, miss: 0 }, qaStudio: { n: 5, hit: 2, miss: 1 }, qaMini: { n: 20, hit: 10, miss: 5 }, qaX: { n: 0, hit: 0, miss: 0 } },
        spansAfter: { a: { n: 1, hit: 0, miss: 0 }, b: { n: 1, hit: 1, miss: 1 }, qaStudio: { n: 0, hit: 0, miss: 0 }, qaMini: { n: 3, hit: 2, miss: 2 } },
        chartLines: ['Studio ▁▂|▃▄'], chartSince: '2026-10-29T02:20:00Z',
        honesty: ['ledger span note'],
    }
    const pt = reportText({ since: '2026-10-31T02:20:00Z', until: '2026-11-02T02:20:00Z',
        verdict: trialVerdict({ closedBefore: new Array(8).fill('x'), closedAfter: new Array(12).fill('x') }), perf })
    ok(/Tokens\/hr — EVERY stream/.test(pt) && /Studio: before 1k\/hr → after 2k\/hr/.test(pt),
        'B4o tokens/hr lines present, summed across streams')
    ok(/Mini: before 0\.4k\/hr → after —/.test(pt) && /Mini streams: no ledger samples yet/.test(pt),
        'B4p missing window/streams degrade to honest placeholders, never zeros')
    ok(/builders 1\/2 · studio QA 1\/5 · mini QA 5\/20/.test(pt) && /mini QA 2\/3/.test(pt),
        'B4q box-miss lines per window, builders summed over slots')
    ok(/▁▂\|▃▄/.test(pt) && /10-29 → 11-02/.test(pt) && /ledger span note/.test(pt),
        'B4r chart line with fleet-on marker + span label + honesty carried')
    ok(/usage counters/.test(pt) && !/nothing persisted it before/.test(pt),
        'B4s perf report states where tokens/hr come from (old paragraph would lie)')
    ok(/nothing persisted it before/.test(reportText({ since: 'a', until: 'b', verdict: trialVerdict({}) })),
        'B4t no perf -> pre-#1299 metric-honesty paragraph stays word-for-word')
}

// B5 — live aggregate throughput (#1377): throughputLine over telemetry-shaped
// fixtures — hour-window deltas off the servers' cumulative counters, reboot
// resets, honest drops, stream mean, freshness. No browser, no clock.
{
    // B5a null-safety: junk in, hidden line out — never a throw
    ok(throughputLine(null) === null && throughputLine(undefined) === null
        && throughputLine([]) === null && throughputLine([{}, { ts: 'x' }]) === null,
        'B5a malformed samples hide the line')

    // B5b plain deltas + stream mean. studio 1M->4M over 1200 s = 9.0M/hr;
    // mini flat = honest 0/hr; n = round(mean(3,4,2)) = 3.
    const smp = (ts, omlx, mini) => ({
        ts,
        tps: {
            omlx: { tot: omlx[0], n: omlx[1] },
            omlxmini: { tot: mini[0], n: mini[1] },
        },
    })
    const rows5 = [smp(0, [1e6, 2], [250000, 1]), smp(600, [2e6, 3], [500000, 1]), smp(1200, [4e6, 1], [750000, 1])]
    const t5 = throughputLine(rows5, 1200 * 1000)
    ok(t5 && t5.text === 'throughput: studio 9.0M/hr · mini 1.5M/hr (n=3)',
        `B5b per-box hour deltas + stream mean: ${t5 && t5.text}`)

    // B5c reboot guard: counters are cumulative-since-boot; 9e8@300 -> 1e6@600
    // means the server restarted. Walk back stops at ts 600: 3M over 600 s
    // = 18.0M/hr. The 50@0 row is the OLD session's own early counter — small
    // enough to pass a naive tot<=last check, and the break must never reach
    // it (mutant proof: delete the break -> first becomes ts 0 at 50/hr).
    const t5c = throughputLine([
        { ts: 0, tps: { omlx: { tot: 50, n: 1 }, omlxmini: { tot: null, n: 0 } } },
        { ts: 300, tps: { omlx: { tot: 9e8, n: 1 }, omlxmini: { tot: null, n: 0 } } },
        smp(600, [1e6, 1], [null, 0]), smp(1200, [4e6, 1], [null, 0])], 1200 * 1000)
    ok(t5c && t5c.boxes.length === 1 && t5c.boxes[0].rate === 18e6,
        `B5c counter reset walks back to the boot boundary: ${t5c && JSON.stringify(t5c.boxes)}`)

    // B5d honest drops: span < 5 min, only one tot row, tot missing on every
    // row (pre-#1299 schema), or tot null (stats unreachable) all hide.
    ok(throughputLine([smp(0, [1, 1], [null, 0]), smp(100, [2, 1], [null, 0])], 100 * 1000) === null,
        'B5d sub-5-min window is too young to extrapolate')
    ok(throughputLine([{ ts: 0, tps: { omlx: { n: 1 }, omlxmini: { n: 0 } } },
        { ts: 600, tps: { omlx: { n: 1 }, omlxmini: { n: 0 } } },
        { ts: 1200, tps: { omlx: { n: 1 }, omlxmini: { n: 0 } } }], 1200 * 1000) === null,
        'B5e tot missing/null on every row (pre-#1299) hides the whole line')

    // B5f freshness: a newest sample past 2x FRESH_MS is yesterday's weather.
    ok(throughputLine(rows5, 1200 * 1000 + 2 * 15 * 60 * 1000 + 1) === null,
        'B5f stale sample window hides the line (injected now)')

    // B5g hour window: rows older than the newest minus 3600 s are ignored —
    // rate is the hour's delta (5760/hr), not since-boot (3600/hr).
    const t5g = throughputLine([
        { ts: 0, tps: { omlx: { tot: 0, n: 0 } } },
        { ts: 2400, tps: { omlx: { tot: 1200, n: 0 } } },
        { ts: 3600, tps: { omlx: { tot: 1800, n: 0 } } },
        { ts: 6600, tps: { omlx: { tot: 6600, n: 0 } } },
    ], 6600 * 1000)
    ok(t5g && t5g.boxes.length === 1 && t5g.boxes[0].rate === 5760,
        `B5g trailing-hour window bounds the delta: ${t5g && JSON.stringify(t5g.boxes)}`)

    // B5h stream suffix is honest: no `n` fields anywhere -> no "(n=…)".
    const t5h = throughputLine([{ ts: 0, tps: { omlx: { tot: 0 } } }, { ts: 600, tps: { omlx: { tot: 2000 } } }], 600 * 1000)
    ok(t5h && !/\(n=/.test(t5h.text) && t5h.text === 'throughput: studio 12.0k/hr',
        `B5h no stream counts -> no (n=) suffix, k-format: ${t5h && t5h.text}`)
}

section('C. wiring tripwires')
const read = (f) => readFileSync(join(here, f), 'utf8')
const warden = read('warden.sh'), forge = read('forge.sh'), qac = read('qa-claim.sh')
const plist = read('com.jalfern.forge-b.plist'), watch = read('watch.sh')
const telem = read('telemetry.sh'), fcli = read('forge')
const forgeMd = read('LANES.md'), qaMd = read('LANES.md')  // #5094: one shared playbook
const pkg = read('../package.json'), checks = read('checks.mjs'), ci = read('../.github/workflows/ci.yml')
const board = read('../src/pages/ForgeBoard.jsx'), floor = read('../src/pages/floor.js')

ok(/SLOT=a/.test(forge) && /a\|b\) SLOT=\$a/.test(forge), 'forge.sh parses its slot (default a)')
ok(forge.includes('THE FORGE on slot $SLOT'), 'forge.sh names the slot in the prompt (identity = pgrep-able)')
// #10516: the witness contract — EVERY fire a slot starts (builder AND critic
// seat) must carry "THE FORGE on slot <slot>." in its argv, because warden's
// lane table, telemetry, the watch supervisor and criticseat's seatLive all
// pgrep lanePattern(id) = `opencode run.*THE FORGE on slot <slot>\.`. The
// critic prompt used to read "slot $SLOT wearing …" (no period): seatLive
// never saw a live critic fire, the WAITING guard failed open, and a mid-fire
// kick was recorded as if it had started a session. Both prompt templates are
// extracted from forge.sh's real source, instantiated per slot, and matched
// against the planner's own lanePattern; the negative control rebuilds the
// pre-fix critic text (period dropped) and demands it NOT match — the pin has
// teeth against the exact regression it guards.
{
    const promptLines = forge.split('\n').filter((l) => /^\s*PROMPT="You are THE FORGE on slot \$SLOT/.test(l))
    ok(promptLines.length === 2, `#10516 forge.sh builds exactly two identity prompts (builder + critic seat): found ${promptLines.length}`)
    const builder = promptLines.find((l) => l.startsWith('PROMPT="')) || ''
    const critic = promptLines.find((l) => l.startsWith('    PROMPT="')) || ''
    const inst = (tpl, slot) => tpl.replaceAll('${CRITSQUAD:-?}', 'grind-city').replaceAll('$CRIT', '10457').replaceAll('$SLOT', slot)
    for (const slot of ['a', 'b', 'c', 'd', 'e']) {
        const pat = new RegExp(lanePattern(slot))
        const argv = (tpl) => `opencode run --model omlx/x --auto ${inst(tpl, slot)}`
        ok(builder && pat.test(argv(builder)), `#10516 slot ${slot}: the builder fire argv matches lanePattern (witness sees it)`)
        ok(critic && pat.test(argv(critic)), `#10516 slot ${slot}: the critic-seat fire argv matches lanePattern (seatLive sees the seat live)`)
        const preFix = critic.replace(/slot \$SLOT\./, 'slot $SLOT')
        ok(!pat.test(argv(preFix)), `#10516 slot ${slot}: the pre-fix critic text (no period) is rejected — the pin fails on the regression`)
    }
}
ok(/5178/.test(forge) && /5173/.test(forge), 'forge.sh: port 5173 slot a, 5178 slot b')
ok(forge.includes('target-$SLOT') && forge.includes('forge-claim.sh'), 'forge.sh hands over the warden target + claim script')

ok(plist.includes('<string>com.jalfern.forge-b</string>') && /<string>b<\/string>/.test(plist)
    && plist.includes('--foreground') && plist.includes('<key>RunAtLoad</key>\n    <false/>'),
'com.jalfern.forge-b.plist: right label, slot arg b, foreground, no calendar (the warden owns its clock)')

ok(warden.includes('scripts/lanes.mjs') && warden.includes('A_TARGET'), 'warden takes its plan from lanes.mjs')
ok(warden.includes('kick_lane "$lid"') && warden.includes('for lid in ${=LANE_IDS}'),
    'warden kicks every builder lane through ONE path (#5094 step 2: kick_lane over the lane table)')
ok(warden.includes('launchctl bootstrap') && warden.includes('forge-b'), 'warden self-bootstraps the slot-b job from main')
ok(warden.includes('origin/main:scripts/$ljob.plist'), 'lane plists are read from origin/main, not the lagging working tree (quiet-never-fire guard)')
ok(!warden.includes('studio-lanes.verdict'), 'warden no longer reads the trial verdict — retired (#5440)')
// #8724 defect 2: the counter half of the kick-comment contract moved to
// scripts/lib/holder.jq — the pin follows it (warden posts `WARDEN: builder
// $s idle, kicked a session`; the fragment counts `builder \($slot) idle`;
// F7 pins the wiring between the two).
const holderJq = read('lib/holder.jq')
ok(warden.includes('WARDEN: builder $s idle') && holderJq.includes('builder \\($slot) idle'),
    'per-slot kick comments (two stall counters, #1258; counter lives in lib/holder.jq, #8724)')
ok(warden.includes('QA_STUDIO_QUEUE'), 'warden routes studio QA onto the queue')
ok(warden.includes('QA_MINI_QUEUE') && /node" == mini && "\$QA_MINI_QUEUE"/.test(warden),
    'warden routes mini QA onto the queue (#1290)')
ok(warden.includes('--studio-up'), 'warden feeds studio liveness to the planner (#1290 reserve)')
ok(warden.includes('QA_MINI_FLAGSHIP') && warden.includes('qa-flagship:mini')
    && /com\.jalfern\.forge-qa"/.test(warden),
    'warden routes mini QA onto the flagship gap the #878 block left standing (#1372)')
ok(/STUDIO_FLAGSHIPPED=1/.test(warden),
    'a studio flagship kick consumes the gap so mini cannot double up on it (#1372)')
ok(qaMd.includes('mini included #1290'), 'LANES.md queue rung names mini as a queue-build node (#1290)')
ok(warden.includes('"$B_LOADED" == 0'), 'builder-slot QA spill parked while slot b is loaded')
ok(!warden.includes('studiotrial.mjs'), 'warden no longer ticks the retired trial clock (#5440)')
ok(warden.includes('builders=$nb/2'), 'pulse line carries slot liveness')

ok(read('forge-claim.sh').includes('yielding to') && qac.includes('(QA|FORGE)'),
    'claim scripts share one liveness namespace and yield on collision')

ok(watch.includes('BUILDER·B') && watch.includes('n=${NLANES:-5}') && watch.includes('NLANES=$(( 4 + MINI2 + GPU3090 ))') && watch.includes('com.jalfern.forge-qa-mini2'),
    'watch.sh shows slot b (pane + resize bits; warden evens NLANES rows = 4 + mini2 + gpu3090, each only while its job is loaded, #2286/#2280/#4821)')
ok(!watch.includes('pane qa-mbp') && !watch.includes('QA·MBP  up'),
    'watch.sh retired the QA·MBP pane (#2286, Jon 2026-11-14)')
ok(watch.includes('allow-set-title off') && watch.includes('pane-border-status top')
    && watch.includes('pane-border-format') && watch.includes("set_title \"$FIRST\" 'BUILDER·A'")
    && watch.includes("'BUILDER·A · output'"),
    'watch.sh bakes the always-visible pane labels (#2286: border status + titles, no in-pane overwrite)')
ok(watch.includes('-s qwen') && !watch.includes('-s retro'),
    'watch.sh nests Jon\'s Qwen chat as session "qwen" (#2286, was "retro")')
ok(watch.includes("P1='opencode run.*QA MASTER on node '") && watch.includes("P2='mini\\.'"),
    'watch.sh QA·MINI matches the launcher text, not the pre-#1422 omlxmini model string (#2286)')
ok(watch.includes('bake_fit') && read('watch-fit.mjs').includes('codePointAt')
    && watch.includes('FIT=$FITPATH'),
    'watch.sh bakes watch-fit.mjs: log lines trim to pane width in cells, headers cannot scroll away (#2286)')
const qafa = read('forge-qa.sh'), tapStudio = read('com.jalfern.tap-studio.plist')
ok(tapStudio.includes('<string>com.jalfern.tap-studio</string>') && /<string>8011<\/string>/.test(tapStudio)
    && /<string>8000<\/string>/.test(tapStudio) && tapStudio.includes('stream-studio.log')
    && tapStudio.includes('<key>KeepAlive</key>'),
    'tap-studio plist: :8011 -> :8000 -> stream-studio.log, KeepAlive')
ok(qafa.includes('TAPPORT=8011') && qafa.includes('omlxtapstudio') && qafa.includes('!= 502')
    && qafa.includes('http://127.0.0.1:$TAPPORT/v1/models'),
    'forge-qa.sh routes the studio session through tap :8011, fail-open (#1268)')
ok(qafa.includes('JOB=com.jalfern.tap-studio') && qafa.includes('origin/main:scripts/$JOB.plist')
    && qafa.includes('launchctl bootstrap'),
    'forge-qa.sh self-bootstraps tap-studio from origin/main (merge = install, slot-b pattern)')
ok(watch.includes('LANE=studio') && watch.includes('TAPPORT=8011'),
    'watch.sh --live splits a live pane on QA·STUDIO over its own stream')
const tapB = read('com.jalfern.tap-builderb.plist'), tapMini = read('com.jalfern.tap-mini.plist')
ok(tapB.includes('<string>com.jalfern.tap-builderb</string>') && /<string>8012<\/string>/.test(tapB)
    && /<string>8000<\/string>/.test(tapB) && tapB.includes('stream-builderb.log')
    && tapB.includes('<key>KeepAlive</key>'),
    'tap-builderb plist: :8012 -> :8000 -> stream-builderb.log, KeepAlive (#1356)')
ok(tapMini.includes('<string>com.jalfern.tap-mini</string>') && /<string>8013<\/string>/.test(tapMini)
    && /<string>18000<\/string>/.test(tapMini) && tapMini.includes('stream-mini.log')
    && tapMini.includes('<key>KeepAlive</key>'),
    'tap-mini plist: :8013 -> :18000 -> stream-mini.log, KeepAlive (#1356)')
ok(forge.includes('8012') && forge.includes('omlxtapb') && forge.includes('com.jalfern.tap-builderb')
    && forge.includes('origin/main:scripts/$TAPJOB.plist') && forge.includes('launchctl bootstrap'),
    'forge.sh routes slot b through its own tap :8012 and self-bootstraps the plist (#1356)')
const tapC = read('com.jalfern.tap-builderc.plist'), tapD = read('com.jalfern.tap-builderd.plist'), tapE = read('com.jalfern.tap-buildere.plist')
ok(tapC.includes('<string>com.jalfern.tap-builderc</string>') && /<string>8016<\/string>/.test(tapC)
    && tapC.includes('<string>100.65.45.116</string>') && tapC.includes('stream-builderc.log')
    && tapC.includes('<key>KeepAlive</key>'),
    'tap-builderc plist: :8016 -> M5 :8000 -> stream-builderc.log, KeepAlive (#6156)')
ok(tapD.includes('<string>com.jalfern.tap-builderd</string>') && /<string>8017<\/string>/.test(tapD)
    && tapD.includes('<string>100.65.45.116</string>') && tapD.includes('stream-builderd.log')
    && tapD.includes('<key>KeepAlive</key>'),
    'tap-builderd plist: :8017 -> M5 :8000 -> stream-builderd.log, KeepAlive (#6156)')
ok(tapE.includes('<string>com.jalfern.tap-buildere</string>') && /<string>8018<\/string>/.test(tapE)
    && tapE.includes('<string>100.65.45.116</string>') && tapE.includes('stream-buildere.log')
    && tapE.includes('<key>KeepAlive</key>'),
    'tap-buildere plist: :8018 -> M5 :8000 -> stream-buildere.log, KeepAlive (#7255)')
ok(forge.includes('TAPPROV=omlxtapc') && forge.includes('TAPPROV=omlxtapd') && forge.includes('TAPPROV=omlxtape')
    && forge.includes('8016') && forge.includes('8017') && forge.includes('8018')
    && read('tap.mjs').includes("arg('upstream-host'"),
    'forge.sh routes M5 slots c/d/e through their own taps :8016/:8017/:8018, fail-open (#6156, #7255)')
ok(qafa.includes('TAPPORT=8013') && qafa.includes('omlxtapmini')
    && qafa.includes('SRC_PROV=omlxmini') && qafa.includes('!= 502'),
    'forge-qa.sh routes the mini session through tap :8013, cloned from omlxmini, fail-open (#1356)')
ok(qafa.includes('mini)    MODEL="omlxmini/Qwen4-35B-A3B-oQ4e-mtp"')
    && !qafa.includes('MODEL="omlxmini/Inkling'),
    'forge-qa.sh runs the mini QA slot on Qwen4, not Inkling (#7254, Jon 2026-12-13: Inkling out for now)')
ok(qafa.includes('rule 0 is open to every lane') && !qafa.includes('*Inkling*)')
    && !qafa.includes('belong to the lane whose model is Inkling'),
    'forge-qa.sh opens the reimagine/demo routing to every QA lane while no lane runs Inkling (#7254)')
ok(watch.includes('typeset -A PANEID') && watch.includes('PANEID[$key]=$id')
    && watch.includes('-t "${PANEID[qa-studio]}"') && !/live-studio[^\n]*"\$SESSION:0\./.test(watch),
    'watch.sh targets lanes by captured pane id, never the shifted 0.N index (#1356)')
ok(watch.includes('LANE=builderb') && watch.includes('TAPPORT=8012')
    && watch.includes('LANE=mini') && watch.includes('TAPPORT=8013'),
    'watch.sh --live gives BUILDER·B and QA·MINI their own live panes (#1356)')

// #6156 follow-up — the M5 Studio slots c, d are planned, not just kicked.
// #5094 step 2: they ride the SAME kick path as a, b — freeness still goes
// through the planner, the target file is written by kick_lane, and the
// bespoke m5_free/m5kick machinery is gone. #7255: lane e (the third M5
// slot, on trial) joins the same call with --free-e.
ok(warden.includes('--free-c "$C_IDLE" --free-d "$D_IDLE" --free-e "$E_IDLE"') && warden.includes('print -r -- "$n" > "$LOG_DIR/target-$s"')
    && !warden.includes('m5_free'),
    'warden passes c/d/e freeness to the planner and kick_lane hands every lane its target file (#6156, #7255, unified #5094)')
ok(watch.includes('LANE=builderc') && watch.includes('TAPPORT=8016')
    && watch.includes('LANE=builderd') && watch.includes('TAPPORT=8017')
    && watch.includes('LANE=buildere') && watch.includes('TAPPORT=8018')
    && watch.includes('-t "${PANEID[builder-c]}"'),
    'watch.sh --live gives BUILDER·C/D/E their own live panes over taps :8016/:8017/:8018 (#6440, #7255)')

// #2280 — the mini's second QA slot: node, ports, tap, pane, board, trial.
{
    const tapMini2 = read('com.jalfern.tap-mini2.plist')
    const qaMini2Pl = read('com.jalfern.forge-qa-mini2.plist')
    ok(qaMini2Pl.includes('<string>com.jalfern.forge-qa-mini2</string>')
        && qaMini2Pl.includes('<string>mini2</string>') && qaMini2Pl.includes('--foreground')
        && qaMini2Pl.includes('origin/main:scripts/forge-qa.sh') && qaMini2Pl.includes('qa-mini2-launchd.log'),
        'forge-qa-mini2 plist: foreground launchd job running origin/main forge-qa.sh mini2')
    ok(tapMini2.includes('<string>com.jalfern.tap-mini2</string>') && /<string>8014<\/string>/.test(tapMini2)
        && /<string>18000<\/string>/.test(tapMini2) && tapMini2.includes('stream-mini2.log')
        && tapMini2.includes('<key>KeepAlive</key>'),
        'tap-mini2 plist: :8014 -> :18000 -> stream-mini2.log, KeepAlive (#2280)')
    ok(qafa.includes('mini2)') && qafa.includes('DEV=5179') && qafa.includes('QA MASTER on node $NODE'),
        'forge-qa.sh knows the mini2 node (own identity, dev port 5179)')
    ok(qafa.includes('JOB=com.jalfern.tap-mini2') && qafa.includes('TAPPORT=8014')
        && qafa.includes('omlxtapmini2') && qafa.includes('SRC_PROV=omlxmini'),
        'forge-qa.sh routes mini2 through its own tap :8014 cloned from omlxmini (#2280)')
    // lane ports must be one per lane — the prompt's "never another lane's port" law
    {
        const ports = qafa.match(/DEV=\d+/g) || []
        ok(new Set(ports).size === ports.length && ports.length >= 5,
            `forge-qa.sh: every node has a unique DEV port (${ports.join(' ')})`)
    }
    ok(warden.includes('mini2 18000 QA_WAITING 1 com.jalfern.forge-qa-mini2 5179'),
        'warden step 5 LANES carries the mini2 lane (#2280)')
    ok(warden.includes('--mini-up "$MINI_UP"') && warden.includes('MINI_UP=1') && warden.includes('tail -14'),
        'warden computes MINI_UP (idle+up+job), passes it to the planner, and evals the two new vars')
    ok(warden.includes('"$node" == mini2 && "$QA_MINI2_QUEUE" == 1'),
        'mini2 earns the queue fallthrough from the planner flag (#2280)')
    ok(warden.includes('QA MASTER on node mini2\\\\.') && warden.includes('lane_driven 5179'),
        'warden watches mini2 identity (pgrep + port witness)')
    ok(warden.includes('! MINI_FLAGSHIPPED') && warden.includes('QA_MINI2_FLAGSHIP')
        && warden.includes('qa-flagship:mini2'),
        'mini2 flagship fallback runs only after studio AND mini declined the gap (#2280)')
    ok(qaMini2Pl.includes('StartInterval') && /<integer>900<\/integer>/.test(qaMini2Pl),
        'forge-qa-mini2 job self-ticks every 15 min like its mini sibling')
    ok(watch.includes('QA·MINI·2') && watch.includes('pane qa-mini2') && watch.includes('PANEID[qa-mini]'),
        'watch.sh opens a QA·MINI·2 pane below QA·MINI (#2280)')
    ok(watch.includes('LANE=mini2') && watch.includes('TAPPORT=8014'),
        'watch.sh --live gives QA·MINI·2 its own live pane over tap :8014 (#2280)')
    ok(/P2='mini\\\.'/.test(watch) && /P2='mini2\\\.'/.test(watch) && !/Z3=/.test(watch),
        'QA·MINI matches node mini. exactly — mini2 never lands in its pane (#2280; #2286 moved the patterns into the panes as the warden no longer sizes by liveness)')
    ok(telem.includes("'qaMini2': live('opencode run.*QA MASTER on node mini2\\\\.')"),
        'board.json slots carries qaMini2 live (#2280)')
    ok(floor.includes("cell('qa·mini·2', slots.qaMini2)"),
        'floor.js slotsLine names the qa·mini·2 lane (#2280)')
    ok(laneOfClaims(['QA (mini2): claimed x']) === 'qaMini2',
        'trial attribution: mini2 claims map to qaMini2 (#2280)')
    ok(parseSpanName('qa-mini2-20261115-021212.log')?.lane === 'qaMini2'
        && parseSpanName('qa-20261115-021212.log')?.lane === 'qaMini',
        'span names: qa-mini2-* is its own lane, plain qa-* stays mini (#2280)')
    ok(BOX_MIN.qaMini2 === 60, 'mini2 time-box 60 min like mini QA (#2280)')
}

// #4821 — the 3090 (jonubuntubox) as an idle-time QA node: identity, strict
// GPU gate, tap, pane, board — and the one rule that makes it different:
// the ladder must NEVER count it as capacity (training can evict it anytime).
{
    const tapGpu = read('com.jalfern.tap-gpu3090.plist')
    const qaGpuPl = read('com.jalfern.forge-qa-3090.plist')
    ok(qaGpuPl.includes('<string>com.jalfern.forge-qa-3090</string>')
        && qaGpuPl.includes('<string>gpu3090</string>') && qaGpuPl.includes('--foreground')
        && qaGpuPl.includes('origin/main:scripts/forge-qa.sh') && qaGpuPl.includes('qa-3090-launchd.log')
        && /<integer>900<\/integer>/.test(qaGpuPl),
        'forge-qa-3090 plist: foreground launchd job running origin/main forge-qa.sh gpu3090, 15-min self-tick (#4821)')
    ok(tapGpu.includes('<string>com.jalfern.tap-gpu3090</string>') && /<string>8015<\/string>/.test(tapGpu)
        && /<string>18091<\/string>/.test(tapGpu) && tapGpu.includes('stream-gpu3090.log')
        && tapGpu.includes('<key>KeepAlive</key>'),
        'tap-gpu3090 plist: :8015 -> :18091 -> stream-gpu3090.log, KeepAlive (#4821)')
    ok(qafa.includes('gpu3090)') && qafa.includes('DEV=5180') && qafa.includes('PORT=18091')
        && qafa.includes('gpu3090/qwen3.8-27b-lane'),
        'forge-qa.sh knows the gpu3090 node (identity, tunnel :18091, dev port 5180 — NOT slot b\'s pinned 5178)')
    ok(qafa.includes('"$NODE" == gpu3090') && qafa.includes('%{http_code}') && qafa.includes('!= 200'),
        'forge-qa.sh strict-gates gpu3090 on the HTTP status: any non-200 (gate 503 "3090 busy") exits before a session exists (#4821 training wins)')
    ok(qafa.includes('JOB=com.jalfern.tap-gpu3090') && qafa.includes('TAPPORT=8015')
        && qafa.includes('gpu3090tap') && qafa.includes('SRC_PROV=gpu3090'),
        'forge-qa.sh routes gpu3090 through its own tap :8015 cloned from provider gpu3090 (#4821)')
    ok(warden.includes('gpu3090 18091 QA_WAITING 1 com.jalfern.forge-qa-3090 5180'),
        'warden step 5 LANES carries the gpu3090 lane — kicked like any QA lane (#4821)')
    ok(!warden.includes('QA_GPU3090') && !read('lib/lanes.mjs').includes('gpu3090'),
        'the planner holds NO gpu3090 reserve or flagship flag — the queue ladder never counts or waits on the 3090 lane (#4821)')
    ok(laneOfClaims(['QA (gpu3090): claimed x']) === null
        && parseSpanName('qa-gpu3090-20261204-021212.log') === null,
        'trial metrics ignore the 3090 lane by construction: unknown-node claims and span names attribute to no lane (#4821)')
    ok(watch.includes('QA·GPU·3090') && watch.includes('pane qa-gpu3090')
        && watch.includes('GPU3090=0; launchctl print') && watch.includes('LANE=gpu3090') && watch.includes('TAPPORT=8015'),
        'watch.sh shows QA·GPU·3090 (lane pane + live pane over tap :8015) only while its job is loaded, NLANES follows (#4821)')
    ok(telem.includes("'qaGpu3090': live('opencode run.*QA MASTER on node gpu3090\\\\.')")
        && telem.includes('G_UP=false; pgrep'),
        'board.json slots carries qaGpu3090 live (#4821)')
    ok(floor.includes("cell('qa·gpu·3090', slots.qaGpu3090)"),
        'floor.js slotsLine names the qa·gpu·3090 lane (#4821)')
    // the strict gate must not be a mutant away from being the generic probe:
    // if the 200-comparison line dies, a busy 3090 silently starts sessions.
    // (proven red below by the same --mutate harness the other gates use.)
}
ok(telem.includes("board['slots']") && telem.includes('opencode run.*THE FORGE on slot b')
    && telem.includes("'e': live('opencode run.*THE FORGE on slot e"),
    'telemetry bakes live slots into board.json — c/d while forge-c loads, e on its own job gate (#7255)')
{
    const sle = slotsLine({ a: null, b: null, c: { pid: 3, up: '01' }, d: null, e: { pid: 4, up: '02' } })
    ok(sle && /builder-e·m5:up 02/.test(sle.text) && sle.busy === 2 && sle.total === 5,
        `slotsLine carries lane e on the fleet row (#7255): ${sle && sle.text}`)
}
ok(floor.includes('export const slotsLine'), 'floor.js owns the pure slotsLine')
ok(board.includes('slotsLine') && board.includes('data-slots'), 'ForgeBoard renders the slots line')
ok(floor.includes('export const throughputLine'), 'floor.js owns the pure throughputLine (#1377)')
ok(board.includes('throughputLine') && board.includes('data-throughput'),
    'ForgeBoard renders the throughput line (#1377)')
ok(telem.includes("'samples': samples"), 'telemetry.sh feeds board.json samples — the #1377 source')
ok(fcli.includes('lane_label') && !fcli.includes('studiotrial.mjs'), 'forge status names lanes through the one mapping, trial line retired (#5440, #5094)')
// #5094 (Jon, 2026-12-14): the ONE internal-id -> visible-name mapping. The
// names a human reads (forge status, board prose) come from here; the
// internal ids — prompts, launchd jobs, warden greps, claim comments, logs —
// stay behind it. Pin the table as data, not as output strings.
ok(LANE_NAMES.a === 'M3 Studio 1' && LANE_NAMES.b === 'M3 Studio 2'
    && LANE_NAMES.c === 'M5 Studio 1' && LANE_NAMES.d === 'M5 Studio 2'
    && LANE_NAMES.e === 'M5 Studio 3' && LANE_NAMES.studio === 'M3 Studio 3'
    && LANE_NAMES.mini === 'M5 mini 1' && LANE_NAMES.gpu3090 === 'PC 3090 1',
    "LANE_NAMES matches Jon's machine+number table (#5094)")
// #6190 — the sessions() case ladder must name every slot ABOVE the
// slot-a fallback: zsh `case` matches first-wins, so a b/c/d case dropped
// or reordered below the fallback turns those sessions back into the
// slot-a label — the exact misnaming #6190 filed — while the table-driven
// `lanes:` line above it stays green. Pin the ladder, not just a label.
{
    const fb = fcli.indexOf('*"THE FORGE"*)')
    ok(fb > -1 && fcli.includes('lane="$(lane_label a)"'), 'forge status keeps the slot-a fallback (slot-a prompt shape)')
    for (const slot of ['b', 'c', 'd', 'e']) {
        const at = fcli.indexOf(`*"THE FORGE on slot ${slot}"*)`)
        ok(at > -1 && at < fb && fcli.includes(`lane="$(lane_label ${slot})"`),
            `forge status names slot ${slot} through the visible-name label above the fallback (#6190, #5094)`)
    }
}

ok(forgeMd.includes('scripts/forge-claim.sh') && !forgeMd.includes('gh issue edit <n> --add-label building'),
    'LANES.md claims via the atomic script, never by hand')
ok(qaMd.includes('Queue build (#1258'), 'LANES.md carries the queue fallthrough (whole queue both ways; #1290 extends the heading to mini)')

ok(pkg.includes('"lanecheck"'), 'package.json carries the lanecheck alias')
ok(checks.includes("'lanecheck'"), 'checks.mjs CORE replays lanecheck nightly')
ok(ci.includes('npm run lanecheck'), 'ci.yml static job runs lanecheck')

section('D. statepark — race-proof STATE.md handoff (#1430)')

// D1 — parks are slot-scoped; the shared legacy path stays separate
{
    ok(parkPath('a') !== parkPath('b') && /STATE\.a\.parked\.md$/.test(parkPath('a')),
        'D1a each slot parks on its own path')
    let threw = false
    try { parkPath('A b') } catch { threw = true }
    ok(threw, 'D1b a bad slot name throws instead of colliding')
}

// D2 — the #1430 failure mode, pinned: after a parallel checkout reverted
// STATE.md, the reverted copy is the NEWEST file but is HEAD content — never
// serve it as a fresh report (mutant line: drop the `!== headContent` test in
// lib/statepark.mjs newestReport and this goes red).
{
    const head = '# STATE — session 67\nold report\n'
    const rep72 = '# STATE — session 72\nthe handoff\n'
    const r = newestReport([
        { path: 'STATE.md', mtimeMs: 300, content: head },
        { path: '/p/STATE.b.parked.md', mtimeMs: 200, content: rep72 },
        { path: '/p/STATE.parked.md', mtimeMs: 100, content: head },
    ], head)
    ok(r && r.path === '/p/STATE.b.parked.md' && r.content === rep72,
        `D2a checkout-reverted STATE.md cannot masquerade: got ${r && r.path}`)
    ok(newestReport([{ path: 'STATE.md', mtimeMs: 300, content: head }], head) === null,
        'D2b nothing differs from HEAD -> NO-REPORT, never a stale one')
}

// D3 — full fs simulation of the two lanes kicked on one tick: slot a parks
// old content and reverts STATE.md while slot b's report is in flight; b's
// next-session read must still find its report on the slot path.
{
    const dir = mkdtempSync(join(tmpdir(), 'statepark-'))
    try {
        const head = 'session-67 report\n'
        const rep72 = 'session-72 REPORT — the live handoff\n'
        const st = join(dir, 'STATE.md')
        const put = (p, c, t) => { writeFileSync(p, c); utimesSync(p, t / 1000, t / 1000) }
        put(st, head, 1000)                                     // HEAD copy on disk
        put(join(dir, 'STATE.parked.md'), head, 1100)          // a parks old content
        put(st, rep72, 2000)                                   // b writes its report (step 9)
        parkReport({ content: rep72, slot: 'b', parkDir: dir, legacy: false,
            fs: { mkdirSync: () => {}, writeFileSync: (p, c) => put(p, c, 2100) } })
        put(st, head, 3000)                                    // a's step-1 revert lands LAST
        const { report } = readReport({ statePath: st, parkDir: dir, headContent: head })
        ok(report && report.content === rep72 && report.path === join(dir, 'STATE.b.parked.md'),
            `D3a parallel-lane race loses nothing: got ${report && `${report.path}`}`)
        ok(report && report.mtimeMs === 2100,
            `D3b freshness is the slot park, not the reverted STATE.md: ${report && report.mtimeMs}`)
        // a legacy-only writer (old playbook text, pre-merge sessions) is still found
        rmSync(join(dir, 'STATE.b.parked.md'))
        const { report: legacy } = readReport({ statePath: st, parkDir: dir, headContent: head })
        ok(legacy === null,
            'D3c migration stays honest: only HEAD-equal copies left -> NO-REPORT')
    } finally { rmSync(dir, { recursive: true, force: true }) }
}

// D4 — the playbook commands exist and name the tool, so sessions actually run
// them: step 1 parks slot-scoped first, step 9 self-parks, QA reads via the CLI.
{
    ok(forgeMd.includes('cp STATE.md /tmp/forge/STATE.<slot>.parked.md && cp STATE.md /tmp/forge/STATE.parked.md && git checkout -- STATE.md')
        && !/STATE\.<slot>\.parked\.md \/tmp\/forge\/STATE\.parked\.md/.test(forgeMd)
        && forgeMd.includes('node scripts/statepark.mjs read'),
        'D4a LANES.md step 1 parks slot-scoped before reverting, one cp per destination (#2547), and names the reader')
    ok(forgeMd.includes('node scripts/statepark.mjs park <slot>'),
        'D4b LANES.md step 7 parks the report it just wrote')
    ok(qaMd.includes('node scripts/statepark.mjs read'),
        'D4c LANES.md step 1 takes the handoff from the park reader (QA is a reader)')
    const cliDir = mkdtempSync(join(tmpdir(), 'statepark-cli-'))
    const out = execFileSync('node', [join(here, 'statepark.mjs'), 'read'],
        { cwd: cliDir, encoding: 'utf8', env: { ...process.env, STATEPARK_DIR: cliDir } })
    ok(out.trim() === 'NO-REPORT', `D4d empty checkout reads honest NO-REPORT: got ${out.trim()}`)
    rmSync(cliDir, { recursive: true, force: true })
}

// D5 — the #7071 failure mode, direction (a): slot d (and slot c) park a fresh
// report while stale a/b parks sit on disk; read must answer the slot park,
// not a stale a/b one. Mutant: narrow the parkFiles glob in lib/statepark.mjs
// to /^STATE\.[ab]\.parked\.md$/ — D5a goes red, the slot-d park write-only
// again (the exact #7071 shape). Verified by hand.
{
    const dir = mkdtempSync(join(tmpdir(), 'statepark-7071-'))
    try {
        const head = 'HEAD copy\n'
        const stale = 'stale a/b report\n'
        const st = join(dir, 'STATE.md')
        const put = (p, c, t) => { writeFileSync(p, c); utimesSync(p, t / 1000, t / 1000) }
        put(st, head, 1000)
        put(join(dir, 'STATE.a.parked.md'), stale, 1100)
        put(join(dir, 'STATE.b.parked.md'), stale, 1200)
        put(join(dir, 'STATE.parked.md'), stale, 1300)          // legacy also stale
        const freshD = 'fresh slot-d report — the live handoff\n'
        parkReport({ content: freshD, slot: 'd', parkDir: dir, legacy: false,
            fs: { mkdirSync: () => {}, writeFileSync: (p, c) => put(p, c, 1400) } })
        let r = readReport({ statePath: st, parkDir: dir, headContent: head }).report
        ok(r && r.content === freshD && r.path === join(dir, 'STATE.d.parked.md'),
            `D5a read answers the slot-d park, never a stale a/b park: got ${r && r.path}`)
        const freshC = 'fresh slot-c report\n'
        put(join(dir, 'STATE.c.parked.md'), freshC, 1500)
        r = readReport({ statePath: st, parkDir: dir, headContent: head }).report
        ok(r && r.content === freshC && r.path === join(dir, 'STATE.c.parked.md'),
            `D5b the M5 slot c parks the same way: got ${r && r.path}`)
    } finally { rmSync(dir, { recursive: true, force: true }) }
}

// D6 — #7071 direction (b): a named-stamp recovery copy is visible when it is
// the newest, and near-miss names in the same dir (the live /tmp/forge shape:
// STATE-main.md, STATE.c.draft.md) are NOT parks — the .parked.md suffix is
// load-bearing. Mutant: drop the suffix from the parkFiles regex — D6b goes
// red (scratch files ride into the candidate set). Verified by hand.
{
    const dir = mkdtempSync(join(tmpdir(), 'statepark-stamp-'))
    try {
        const head = 'HEAD copy\n'
        const st = join(dir, 'STATE.md')
        const put = (p, c, t) => { writeFileSync(p, c); utimesSync(p, t / 1000, t / 1000) }
        put(st, head, 1000)
        put(join(dir, 'STATE.d.parked.md'), 'stale d park\n', 1100)
        put(join(dir, 'STATE.d.cure-20261213T1605Z.parked.md'), 'the cure report\n', 1200)
        put(join(dir, 'STATE-main.md'), 'not a park\n', 1300)        // newest file, NOT a park
        put(join(dir, 'STATE.c.draft.md'), 'not a park either\n', 1400)
        const { report, candidates } = readReport({ statePath: st, parkDir: dir, headContent: head })
        ok(report && report.content === 'the cure report\n',
            `D6a named-stamp recovery copies are visible: got ${report && JSON.stringify(report.content)}`)
        ok(!candidates.some((c) => /STATE-main\.md$|STATE\.c\.draft\.md$/.test(c.path)),
            'D6b near-miss names never enter the candidate set')
    } finally { rmSync(dir, { recursive: true, force: true }) }
}

// D7 — the CLI the lanes actually run sees the parks: STATEPARK_DIR holding
// only a slot-c park answers the report instead of NO-REPORT (#7071 was
// write-only on the read side; the shell inherits the fix from the lib).
{
    const cliDir = mkdtempSync(join(tmpdir(), 'statepark-cli7071-'))
    try {
        const rep = 'slot-c report via the CLI\n'
        writeFileSync(join(cliDir, 'STATE.c.parked.md'), rep)
        const out = execFileSync('node', [join(here, 'statepark.mjs'), 'read'],
            { cwd: cliDir, encoding: 'utf8', env: { ...process.env, STATEPARK_DIR: cliDir } })
        ok(out.startsWith('REPORT ') && out.includes(rep.trim()),
            `D7a CLI read answers a slot-c park: got ${out.trim().slice(0, 80)}`)
    } finally { rmSync(cliDir, { recursive: true, force: true }) }
}

// ---- E. LANE-BUSY WITNESS (#2121) ------------------------------------------
// pgrep misses serve-hosted sessions; the pinned DEV port + live opencode
// ancestry is what the warden kicks behind. E1-E5 pin the pure decision,
// E6-E9 pin that warden.sh actually consults it at every kick site.
{
    const now = 1000000
    const live = { pid: 100, startedSec: now - 600, chain: ['zsh -s', 'node vite --port 5176 --strictPort'] }
    const ghost = { pid: 101, startedSec: now - 600, chain: ['/opt/homebrew/bin/opencode.exe serve --service', 'npm run dev --port 5176 --strictPort', 'node vite --port 5176 --strictPort'] }
    ok(laneVerdict([ghost], 5400, now).driven === true,
        'E1 serve-hosted dev server on the pinned port blocks the kick (the #2121 sighting)')
    ok(laneVerdict([live], 5400, now).driven === false,
        'E2 orphaned server (chain without opencode — reparented to launchd) is FREE: crash recovery must still kick')
    ok(laneVerdict([{ ...ghost, startedSec: now - 5401 }], 5400, now).driven === false,
        'E3 a server older than the cap is FREE even with live ancestry — the guard cannot wedge kicks forever')
    ok(laneVerdict([], 5400, now).driven === false && laneVerdict(undefined, 5400, now).driven === false,
        'E4 no listeners (and no witness at all) is FREE')
    ok(laneVerdict([{ pid: 3, startedSec: now + 50, chain: ['opencode serve', 'vite'] }], 5400, now).driven === false,
        'E5 clock-skew nonsense (negative age) never blocks a kick')
    ok(warden.includes('origin/main:scripts/lib/lanebusy.mjs'),
        'E6 warden materialises lanebusy from origin/main (sleepwatch law)')
    ok(warden.includes('[[ -s "$LBJ" ]] || return 1'),
        'E7 a broken/missing probe cannot block a kick (fail-open, the other direction from E1)')
    ok(/LANES=\(\s*\n?\s*"mini 18000[^"]*5174"[\s\S]*"studio 8000[^"]*5176"/.test(warden)
        && warden.includes('lane_driven "$dev"'),
        'E8 every QA lane spec carries its pinned DEV port (forge-qa.sh map) and the loop consults it')
    ok(warden.includes('lane_driven "$dev"') && (warden.match(/lane_driven/g) || []).length >= 5,
        'E9 guard sits at kick_lane, the QA loop AND both flagship fallbacks (>=5 sites incl. definition)')
}

// ---- F. TARGET-HELD SKIP (#2797) -------------------------------------------
// The planner assigns by LABELS; the holder fact lives in the comments, which
// its stdin never carries. Without a holder check at the kick site, a free
// slot gets targeted at an issue the OTHER slot is live inside — claim layer
// refuses (#878), session burns proving it, idle comments stack toward a
// false `stalled`. Observed in BOTH directions on 2026-11-22 (#2917 slot-a,
// #2919 slot-b). F1-F3 pin the skip at the kick site, F4 pins the target
// clear that keeps the skipped slot eligible for never-dry, F5-F6 pin
// idle-kick: fail-closed on a dead fetch, and the builder flagship rung
// honoring builder-held titles like the QA rung already does.
{
    const kick = read('idle-kick.mjs')
    ok(/target-held skip/.test(warden)
        && holderJq.includes('^(QA|FORGE) \\\\([a-z0-9-]+\\\\): (?!yielding|claim dead|waiting on Jon)')
        && /"\$HAGE" -lt 90/.test(warden),
        'F1 kick_lane consults forge-claim\'s holder() namespace — any live (QA|FORGE) comment < 90m old on the other lane blocks the kick (#2797, widened #3072; program in lib/holder.jq, #8724)')
    const skipAt = warden.search(/target held by .*#2797/)
    const stallAt = warden.search(/add_label "\$n" stalled/)
    ok(skipAt > -1 && stallAt > -1 && skipAt < stallAt,
        'F2 the holder-skip returns BEFORE the 3-kick stall rule — a live build elsewhere can never be labeled stalled by its own targeting (#2797)')
    ok(/clear_target\(\)/.test(warden) && /a\) A_TARGET="" ;; b\) B_TARGET="" ;; c\) C_TARGET="" ;; d\) D_TARGET="" ;;/.test(warden),
        'F3 a skipped target is cleared — clear_target for ANY lane; 4b exempts target-owning lanes from never-dry; skipped != owned, the lane must stay eligible')
    ok(/catch\s*{[^}]*console\.log\('NONE'\)[^}]*process\.exit\(0\)/.test(kick),
        'F4 idle-kick fails CLOSED: a gh api failure answers NONE, not KICK-from-nothing (the header promise, #2797)')
    ok(/heldGames\(issues\.filter\(\(i\) => i\.labels\.includes\('building-qa'\) \|\| i\.labels\.includes\('building'\)\)/.test(kick),
        'F5 the builder flagship rung holds building ∪ building-qa — one lane per game, builder included (qaIdleStage already did, #2797)')
    const RG = { 'R-TYPE': ['capsule list gap'], 'SSX': [], 'Emberwood': [], 'COMET DRIFT HD': [], 'Myst': [], 'DOUBLE DRAGON': [] }
    ok(heldGames([{ title: 'POLISH — R-TYPE: Options pods' }]).join() === 'R-TYPE'
        && flagshipStage({ gapsByGame: RG, qaIssues: [], buildingQa: heldGames([{ title: 'POLISH — R-TYPE: Options pods' }]) }) === null
        && flagshipStage({ gapsByGame: RG, qaIssues: [], buildingQa: [] }).index === 0,
        'F6 fixture: a live building issue naming R-TYPE holds the title and the stage dies with it; unheld, the same gaps still kick')
    // F7/F8 — #3836: the guard itself must RUN. gh's own --jq is gojq (RE2):
    // it rejects the (?! releases clause, the parse error died in /dev/null,
    // and the #2797 skip failed OPEN for its whole life — 2026-11-28 02:05Z a
    // phantom kick landed slot a on held #3827 while b pushed 13 min earlier.
    // F1-F3 pinned the regex STRING; presence is not executability. F7 pins
    // the ENGINE (system jq pipe; the lookaround lives inside it; the kick-site
    // URL is off --jq). F8 pins fail-CLOSED: pipefail + empty-verdict skip —
    // dead eyes must not read as "free". Fixture-proven both directions:
    // origin/main's query answers HOLDER=- to a live-held fixture; the fixed
    // one answers the holder, and skips when gh dies.
    const hqBlock = (warden.match(/HQ=\$\(set -o pipefail;[\s\S]*?\|\| HQ=""/) || [''])[0]
    // #7499: gh's stderr now rides into a captured reason file between the
    // URL and the pipe — the pin allows the redirect, keeps the engine.
    // #8724 defect 2: the program MOVED to scripts/lib/holder.jq — ONE file
    // feeds the kick path and the plan-time holder_live prefetch, so the two
    // sites can never drift (the #2921 $b bug shipped in this very string
    // while F7 pinned its TEXT). The lookahead pin follows the program into
    // the fragment; the warden pins now pin the WIRING: system jq pipe, the
    // fragment file, --arg slot at both call sites. The fragment's slot is
    // interpolated UNQUOTED (\($slot)) — the original '"$s"' was shell string
    // concatenation, not jq content; fixture-proven both directions.
    // (holderJq is read once at the #1258 pin above.)
    ok(/per_page=100"[^|]*\| jq -rs/.test(hqBlock)
        && !/--jq/.test(hqBlock)
        && /--arg slot "\$s" -f "\$HJQ"/.test(hqBlock)
        && warden.includes('HJQ="$LOG_DIR/holder.jq"')
        && (holderJq.match(/\(\?!/g) || []).length === 1
        && holderJq.includes('startswith("WARDEN: builder \\($slot) idle")'),
        'F7 the liveness program runs under system jq from lib/holder.jq — gh --jq is gojq/RE2 and dies on lookahead, silently failing the skip open (#3836); ONE fragment, both call sites, slot unquoted-in-jq (#8724)')
    // #8724 defect 2 plan-time prefetch: every open building issue gets the
    // holder verdict BEFORE the PLAN call, holder_live stamped into the JSON;
    // one retry, then fail OPEN (field absent = today's behavior — the
    // kick-time target-held check stays the backstop). PLAN reads ISSUES_HL.
    ok(/HN_LIST=\$\(print -r -- "\$ISSUES" \| jq -r/.test(warden)
        && /while \(\( _HT < 2 \)\)/.test(warden)
        && warden.includes('jq -rs --arg slot "" -f "$HJQ"')
        && warden.includes('fail-open (#8724)')
        && warden.includes('PLAN=$(print -r -- "$ISSUES_HL" | node'),
        'F7b the plan-time prefetch stamps holder_live on open building issues with one retry and fails open; PLAN reads ISSUES_HL, never raw ISSUES (#8724)')
    ok(/HQ=\$\(set -o pipefail;/.test(warden) && /\|\| HQ=""/.test(warden)
        && /if \[\[ -z "\$HQ" \]\]/.test(warden)
        && warden.indexOf('holder-query-failed') > -1
        && warden.indexOf('holder-query-failed') < warden.indexOf('kicked a session'),
        'F8 kick_lane fails CLOSED: gh-or-jq death yields no verdict and skips the kick, never defaulting to "no holder" (#3836)')
    // #7499: the query that failed silently for hours (13×/h, three slots
    // inside two seconds — one dying gh under every call, the box's system
    // resolver down) now retries once in the same pulse and NAMES the reason
    // in the log instead of "gh/jq silent".
    ok(/for HQTRY in 1 2/.test(warden) && warden.includes('retrying once (#7499)')
        && /tail -c \d+ "\$HQERR"/.test(warden) && warden.includes('after 2 tries'),
        'F9 the holder query retries once in-pulse and logs the captured gh/jq reason (#7499)')
    // #7499: never-dry kicks ONE slot per pulse — the stage is picked once
    // per tick and shared by the whole answer, so kicking b, c AND d onto
    // the same stage raced three sessions into one claim.
    const i4bL = warden.indexOf('# ---- 4b.')
    const i4cL = warden.indexOf('# ---- 4c.')
    const sec4bL = i4bL > -1 && i4cL > i4bL ? warden.slice(i4bL, i4cL) : ''
    ok(/act launchctl kickstart[\s\S]*\n {12}break/.test(sec4bL)
        && sec4bL.includes('ONE never-dry kick per pulse'),
        'F10 never-dry kicks ONE slot per pulse — a shared stage must not race every free slot into one claim (#7499)')
    // F11 — #7499's ENGINE layer: the holder program itself, run for real.
    // The $b bug (shipped in #2921, 2026-11-21) indexed the SLURPED PAGE
    // array instead of the flattened comments — "Cannot index array with
    // string body" on EVERY input shape, so every holder query died for
    // three weeks and #3836's fail-closed turned each death into a skipped
    // kick. F7's string pin could not see the engine lie (#3836's lesson,
    // again). This extracts the WHOLE holder block out of warden.sh and
    // drives it with fixture pages in gh's real output shape (one JSON
    // array per page, slurped by -rs) through a stubbed gh/sleep/log.
    // The block runs inside a FUNCTION — as kick_lane does in production —
    // so its `local` declarations and its fail-closed `return 0` behave
    // exactly as they do in the warden: END=0 after the call is the
    // early-return proof, END=1 the fall-through.
    // Interpreter: zsh where it exists (the warden's production shell —
    // every lane machine is a Mac); the CI ubuntu runners have NO zsh
    // (ENOENT — this gate's first red run, 2026-12-14), so the harness
    // falls back to bash. The block's syntax is common to both, and the
    // proof target — the jq engine on gh's real page shape — is
    // interpreter-independent either way.
    {
        const m = warden.match(/local KICKS HOLDER HAGE HQ HQERR HQTRY\n[\s\S]*?\n        fi\n/)
        ok(m !== null, 'F11a the holder block extracts from warden.sh verbatim')
        if (m) {
            const dir = mkdtempSync(join(tmpdir(), 'lanecheck-hq-'))
            let shell = 'zsh'
            try { execFileSync('zsh', ['-c', 'true'], { stdio: 'ignore' }) } catch { shell = 'bash' }
            const say = (json) => (shell === 'zsh' ? `print -r -- '${json}'` : `printf '%s' '${json}'`)
            const iso = (minAgo) => new Date(Date.now() - minAgo * 60000).toISOString().replace(/\.\d{3}Z$/, 'Z')
            // fixture bodies carry no apostrophes — the gh stub embeds them
            // in single-quoted shell strings
            const held = JSON.stringify([
                { body: 'WARDEN: pulse line', created_at: iso(60) },
                { body: 'FORGE (b): claimed 2026-12-14T00:00Z — plan: build it', created_at: iso(10) },
                { body: 'FORGE (b): checkpoint abc123 — PR in the merge loop', created_at: iso(4) },
            ])
            const runHq = (ghStub) => {
                try { rmSync(join(dir, 'calls')) } catch { /* first run */ }
                const h = join(dir, `hq.${shell}`)
                writeFileSync(h, [
                    `#!/bin/${shell}`,
                    'sleep() { :; }', // the retry backoff is instant under test
                    `GH="test/repo"; n=4321; s=d; LOG_DIR="${dir}"`,
                    // #8724: the block's jq program is lib/holder.jq — the
                    // harness points HJQ at the REAL fragment and runs it
                    // against the fixtures (the engine pin follows the move).
                    `HJQ="${join(here, 'lib', 'holder.jq')}"`,
                    'ACTIONS=()',
                    'log() { echo "LOG: $*"; }',
                    'clear_target() { echo "CLEARED"; }',
                    // the stub rides on its OWN lines: `gh() { ...stub }` on
                    // one line lets bash swallow the closing `}` as an
                    // argument (zsh tolerates it, bash does not — the first
                    // red run of this gate on a zsh-less runner, 2026-12-14)
                    'gh() {',
                    `    ${ghStub}`,
                    '}',
                    'hq_case() {',
                    m[0],
                    '    OUT_HQ="$HQ"; END=1',
                    '}',
                    'END=0; OUT_HQ=""',
                    'hq_case',
                    'echo "END=$END OUT=[$OUT_HQ]"',
                    '',
                ].join('\n'))
                try {
                    return execFileSync(shell, [h], { encoding: 'utf8', timeout: 60000 }).trim()
                } catch (e) { return `THREW: ${String(e.stderr || e.message).slice(0, 120)}` }
            }
            const out = runHq(say(held))
            ok(/END=1 OUT=\[0 b \d{1,2}\]/.test(out), `F11b a live holder answers the verdict (kicks lane age) on gh-real page shape — got ${out.slice(0, 80)}`)
            const q = runHq(say('[]'))
            ok(/END=1 OUT=\[0 - 999\]/.test(q), `F11c a quiet issue answers "- 999" (no holder) — got ${q.slice(0, 80)}`)
            const flap = runHq(`c=$(cat "$LOG_DIR/calls" 2>/dev/null || echo 0); c=$((c+1)); echo $c > "$LOG_DIR/calls"; if (( c == 1 )); then echo "gh: flap" >&2; return 1; fi; ${say(held)}`)
            ok(/END=1 OUT=\[0 b \d{1,2}\]/.test(flap) && flap.includes('retrying once (#7499)'),
                `F11d a first-attempt failure recovers on the one retry and says so — got ${flap.slice(0, 100)}`)
            const dead = runHq('echo "gh: Could not resolve host: github.com" >&2; return 1')
            ok(dead.includes('END=0') && dead.includes('after 2 tries') && dead.includes('Could not resolve host') && dead.includes('CLEARED'),
                `F11e a dead gh fails CLOSED after the retry — early return, named reason, cleared target — got ${dead.slice(0, 140)}`)
        }
    }
    // #9471: pagination. The REST list carries PRs as issues, newest-first,
    // so ONE per_page=100 fetch sees only the newest 100 raw items — the
    // interleaved PRs push the oldest open issues to page 2, where
    // heldGames() never sees them (observed 2026-12-20: 37 open issues on
    // page 2; a phantom SCOUT DOUBLE DRAGON landed on a completed round's
    // game). The pin follows the loop: a page parameter, a short-page break
    // that reads the RAW length (a PR-bearing page yields <100 after the
    // filter — breaking on the filtered length would re-truncate at page 1),
    // and the un-paginated single fetch is gone.
    ok(/for \(let page = 1; page <= 20; page\+\+\)/.test(kick)
        && /page=\$\{page\}/.test(kick)
        && /rows\.length < 100/.test(kick)
        && !/state=open&per_page=100'/.test(kick),
        'F12 idle-kick paginates the board fetch until a short page, break on the RAW length — page-2 holds become visible, the single fetch is gone (#9471)')
}

// ---- G. SLOT LIVENESS BEYOND PGREP/PORT (#3419) --------------------------
// Both E-witnesses go dark TOGETHER on a long quiet stretch inside a live
// session: pgrep is blind to serve hosts, and the port witness caps dev-server
// age — a 3 h session or a 30+-min `--mutate` sweep re-looks idle. On
// 2026-11-25 that spawned a second slot-b session onto one worktree mid-sweep
// (#3370/#3408; mutateguard #2049 was the only thing that kept it honest).
// G1-G6 pin the pure verdict, G7-G10 that warden.sh consults it at every
// spawn site, G11 the collector's pgrep self-match filter.
{
    const caps = { stampCapMin: 120, logCapMin: 45 }
    ok(DEFAULT_STAMP_CAP_MIN === 120 && DEFAULT_LOG_CAP_MIN === 45 && DEFAULT_STREAM_CAP_MIN === 20,
        'G0 the caps are the documented ones: a 30–60 min sweep stays inside, a crashed lane recovers in ≤45 min of silence, a post-exit tap hold expires in ≤20 min measured from the exit line (#7903, bound #8724)')
    ok(slotVerdict({ pidAlive: true, stampAgeMin: null, logAgeMin: null }).why === 'pid',
        'G1 the slot\'s own pid outranks every other signal (planner→kick race close)')
    ok(slotVerdict({ pidAlive: false, stampAgeMin: 20, logAgeMin: 32, logExited: false }).why === 'mutant-sweep',
        'G2 the #3419 sighting: 32 min of silent stream, fresh .mutant-running on the named worktree — LIVE, not idle (default caps)')
    ok(slotVerdict({ pidAlive: false, stampAgeMin: 121, logAgeMin: 60, logExited: false }).busy === false,
        'G3 stamp residue past the cap (SIGKILL, no trap ran) with an expired stream must NOT wedge the lane forever (default caps)')
    ok(slotVerdict({ pidAlive: false, stampAgeMin: null, logAgeMin: 44, logExited: false }, caps).why === 'stream',
        'G4 a session log written inside the stream cap is a live session even with no pgrep or stamp')
    ok(slotVerdict({ pidAlive: false, stampAgeMin: null, logAgeMin: 2, logExited: true }, caps).busy === false
        && slotVerdict({ pidAlive: false, stampAgeMin: null, logAgeMin: -5, logExited: false }, caps).busy === false,
        'G5 a log ending `session exit=N` is a DONE session, not silence — normal turnaround pays no tax; negative (clock-skew) ages never block')
    ok(slotVerdict(undefined, caps).busy === false && slotVerdict({}, caps).busy === false,
        'G6 a missing or empty signal set is QUIET — the witness holds back duplicates, never the factory')
    ok(warden.includes('origin/main:scripts/lib/slotlive.mjs') && warden.includes('[[ -s "$SLV" ]] || return 1'),
        'G7 warden materialises slotlive from origin/main (sleepwatch law) and fail-opens on a missing lib')
    const aliveAt = warden.search(/session live beyond pgrep\/port \(#3419/)
    const stallAt2 = warden.search(/add_label "\$n" stalled/)
    ok(aliveAt > -1 && stallAt2 > -1 && aliveAt < stallAt2,
        'G8 the liveness skip returns BEFORE the 3-kick stall rule — a quiet-but-live slot never stacks toward a false stalled')
    ok(/slot_live "opencode run\.\*QA MASTER on node \$node\\\\\." "\$qa_log"/.test(warden)
        && warden.includes('qa_log="$LOG_DIR/last-qa${node:+-${node}}.log"')
        && warden.includes('qa_log="$LOG_DIR/last-qa.log"'),
        'G9 the QA loop gates every node on its own witnesses, with mini\'s suffix-free log named')
    ok((warden.match(/slot_live[ (]/g) || []).length >= 4,
        'G10 the guard sits at kick_lane AND the never-dry loop AND the QA loop (definition plus >=3 call sites)')
    const sl = read('lib/slotlive.mjs')
    ok(/pid !== process\.pid && pid !== process\.ppid/.test(sl),
        'G11 the collector filters pgrep self-matches — the pattern rides in our own argv')
    // G12 end-to-end collector fixture — the fake-probe bug: a log path that
    // only matches from /Dev/ onward resolves to a rooted /Dev/… and the stamp
    // stat silently misses, degrading LIVE mutant-sweep to LIVE stream.
    {
        const tmp = mkdtempSync(join(tmpdir(), 'lanecheck-probe-'))
        const wt = join(tmp, 'retrogames-qa-fake')
        const log = join(tmp, 'session.log')
        try {
            mkdirSync(wt, { recursive: true })
            writeFileSync(join(wt, '.mutant-running'), 'sweep')
            writeFileSync(log, 'step 1: work in ' + wt + '\n')
            // deterministic ages — the #3419 sighting (stamp 20 min, stream 32)
            const ago = (min) => new Date(Date.now() - min * 60000)
            utimesSync(join(wt, '.mutant-running'), ago(20), ago(20))
            utimesSync(log, ago(32), ago(32))
            ok(slotLive({ pat: 'lanecheck-never-matches-xyz', log }).why === 'mutant-sweep',
                'G12a the collector resolves the worktree from the log and sees the fresh stamp')
            rmSync(join(wt, '.mutant-running'))
            appendFileSync(log, 'done\nsession exit=0\n')
            ok(slotLive({ pat: 'lanecheck-never-matches-xyz', log }).busy === false,
                'G12b stamp gone + clean exit line in the tail ⇒ QUIET: a finished session never blocks its own resume')
            ok(slotLive({ pat: '', log: join(tmp, 'no-such.log') }).busy === false,
                'G12c missing log and empty pattern answer QUIET (fail-open)')
            // G12d the mtime-negatives clamp: files written THIS instant can age
            // a hair below zero (APFS sub-ms vs ms clock) — the freshest signals
            // must still count, or the witness dies in its own race.
            writeFileSync(join(wt, '.mutant-running'), 'sweep')
            writeFileSync(log, 'fresh work in ' + wt + '\n')
            ok(slotLive({ pat: 'lanecheck-never-matches-xyz', log }).why === 'mutant-sweep',
                'G12d a just-written log/stamp (age rounds negative) still reads LIVE, not nonsense')
        } finally { rmSync(tmp, { recursive: true, force: true }) }
    }
    // G13-G16 — #7903's verdict shapes: the lane's work OUTLIVED its launcher
    // session (slot d exited 00:16:13Z, its worker posted a checkpoint at
    // 00:22:50Z, the kick landed at 00:23:07Z past every dark witness and
    // past the #7575 exit-tail override that short-circuited the comment
    // record — a second driver spawned onto one claim, one worktree).
    {
        const scaps = { stampCapMin: 120, logCapMin: 45, streamCapMin: 20 }
        ok(slotVerdict({ pidAlive: false, stampAgeMin: null, logAgeMin: 7, logExited: true,
            streamAgeMin: 0.3, streamPastExit: true }, scaps).why === 'tap-stream',
            'G13 the #7903 sighting: exit tail 7 min old, the tap written 18 s ago (AFTER the exit line) — the worker outlived the launcher, LIVE not idle')
        ok(slotVerdict({ pidAlive: false, stampAgeMin: null, logAgeMin: 7, logExited: true,
            streamAgeMin: 7, streamPastExit: false }, scaps).busy === false,
            'G14 a cleanly finished session (tap last gasp AT OR BEFORE the exit line) pays no tax — #3419\'s law, G5 untouched')
        ok(slotVerdict({ pidAlive: false, stampAgeMin: null, logAgeMin: 60, logExited: true,
            streamAgeMin: 21, streamPastExit: true }, scaps).busy === false,
            'G15 a dead worker\'s frozen tap expires past the cap — silence expires, the factory moves (#7903\'s self-termination)')
        ok(slotVerdict({ pidAlive: false, stampAgeMin: null, logAgeMin: 60, logExited: true,
            streamAgeMin: null, streamPastExit: false }, scaps).busy === false,
            'G16 no tap file = no witness (fail-open): #7575\'s record-only leftover stays kickable')
        // G19/G20 — #8724 (2026-12-18): the tap hold is bounded FROM THE EXIT
        // LINE. The rolling cap was refreshed by every post-exit tap write
        // (the session's own wrap mirroring, keepalives, a long-tail worker)
        // — slot a sat pinned ~5 h with every session long dead, while the
        // warden's own orphan path called the lane dead in the same pass.
        ok(slotVerdict({ pidAlive: false, stampAgeMin: null, logAgeMin: 35, logExited: true,
            exitAgeMin: 35, streamAgeMin: 3, streamPastExit: true }, scaps).busy === false,
            'G19 the 2026-12-18 shape: exit 35 min ago, tap written 3 min ago (past exit, inside the cap) ⇒ QUIET — post-exit writes never refresh the hold past exit+cap (#8724)')
        ok(slotVerdict({ pidAlive: false, stampAgeMin: null, logAgeMin: 7, logExited: true,
            exitAgeMin: 6.6, streamAgeMin: 0.3, streamPastExit: true }, scaps).why === 'tap-stream',
            'G20 #7903\'s documented case with an explicit exit age (checkpoint 6.6 min after exit) ⇒ LIVE tap-stream — the bound preserves the witness it was added for')
    }
    // G17 collector end-to-end for the tap pairing (#7903): the exit tail and
    // the tap's mtime decide streamPastExit TOGETHER in the collector — the
    // pure verdict reads the pair, never re-derives it.
    {
        const tmp = mkdtempSync(join(tmpdir(), 'lanecheck-tap-'))
        const log = join(tmp, 'session.log')
        const tap = join(tmp, 'stream-builderd.log')
        try {
            const ago = (min) => new Date(Date.now() - min * 60000)
            writeFileSync(log, 'work done\nsession exit=0\n')
            utimesSync(log, ago(10), ago(10))
            writeFileSync(tap, 'tokens\n')
            utimesSync(tap, ago(8), ago(8))   // 2 min AFTER the exit line (> the 90 s margin)
            ok(slotLive({ pat: 'lanecheck-never-matches-xyz', log, stream: tap }).why === 'tap-stream',
                'G17a exit tail 10 min ago + tap written 2 min after it ⇒ LIVE tap-stream (the #7903 worker)')
            utimesSync(tap, ago(12), ago(12))  // 2 min BEFORE the exit line
            ok(slotLive({ pat: 'lanecheck-never-matches-xyz', log, stream: tap }).busy === false,
                'G17b tap predating the exit line ⇒ QUIET (a finished session never blocks its own resume)')
            ok(slotLive({ pat: 'lanecheck-never-matches-xyz', log }).busy === false,
                'G17c no --stream arg ⇒ QUIET (fail-open; the QA loop keeps the 2-arg shape, G9)')
            // #8724: the collector pairs the exit line's age into the signal
            // set — exit 30 min ago, tap written 5 min ago (past exit, inside
            // the cap) ⇒ the hold has EXPIRED from the exit line.
            writeFileSync(log, 'work done\nsession exit=0\n')
            utimesSync(log, ago(30), ago(30))
            utimesSync(tap, ago(5), ago(5))
            ok(slotLive({ pat: 'lanecheck-never-matches-xyz', log, stream: tap }).busy === false,
                'G17d exit 30 min ago + tap 5 min ago ⇒ QUIET — the exit-line bound fires through the collector (#8724)')
        } finally { rmSync(tmp, { recursive: true, force: true }) }
    }
    // G18 the warden wiring (#7903): slot_live takes the tap log as $3 and
    // all three builder call sites feed it the table's STREAM — the witness
    // is dark for a lane whose tap path never reaches the lib.
    ok(warden.includes('--stream "${3:-}"')
        && (warden.match(/lane_get "\$(lid|s|nd_slot)" STREAM/g) || []).length >= 3,
        'G18 slot_live passes the tap stream at the freeness loop, kick_lane and never-dry — the table feeds all three')
    // G21 the evidence thread (#8724): the verdict carries its ages, the CLI
    // prints them, slot_live captures the line, and the skip-kick logs name
    // it ("saw LIVE tap-stream tap 3m/20 exit 12m") instead of the warden
    // discarding a bare LIVE. The evidence APPENDS after G8's
    // `session live beyond pgrep/port (#3419` prefix, which stays intact.
    const slv = readFileSync(join(here, 'lib', 'slotlive.mjs'), 'utf8')
    ok(slv.includes('LIVE ${v.why}') && slv.includes('v.detail')
        && warden.includes('SLOT_LIVE_SEES="$(node "$SLV"')
        && (warden.match(/saw \$\{SLOT_LIVE_SEES:-LIVE\}/g) || []).length >= 2,
        'G21 the witness evidence rides the verdict: CLI prints `LIVE <why> <detail>`, slot_live captures it, both skip-kick logs name it (#8724)')
    // G22 — #9642 (2026-12-21): `session exit=` was written the moment the
    // opencode CLIENT died, but the session lives on in the server-side loop —
    // slot e logged exit=0 at 10:52Z, merged a PR at 11:00Z, and the warden
    // kicked it 11:12Z on the strength of a line that lied. Both FG wrappers
    // now hold the line until the slot's tap stream goes quiet (quiesce.mjs;
    // its cap is hard-clamped to 20 min so #8724's law holds here too).
    {
        const q = read('lib/quiesce.mjs')
        ok(forge.includes('origin/main:scripts/lib/quiesce.mjs') && forge.includes('exit hold rc=')
            && forge.indexOf('exit hold rc=') < forge.indexOf('session exit=$STATUS'),
            'G22a forge.sh materialises quiesce from origin/main and holds BEFORE the exit line (merge = install)')
        ok(qafa.includes('origin/main:scripts/lib/quiesce.mjs') && qafa.includes('exit hold rc=')
            && qafa.indexOf('exit hold rc=') < qafa.indexOf('session exit=$STATUS'),
            'G22b forge-qa.sh holds the same way; nodes without a tap (builder, mbp) fail open to the old shape')
        ok(q.includes("num('--cap', 1800)") && q.includes('), 1800)'),
            'G22c quiesce hard-clamps its cap to 1800 s — the hold can never outlive #8724\'s 20-min law')
        // behaviour, for real: quiet ⇒ 0, missing ⇒ 2, moving-to-cap ⇒ 1
        const runQ = (args) => {
            try { execFileSync(process.execPath, [join(here, 'lib', 'quiesce.mjs'), ...args], { stdio: 'ignore' }); return 0 }
            catch (e) { return e.status }
        }
        const tmp = mkdtempSync(join(tmpdir(), 'lanecheck-quiesce-'))
        const tap = join(tmp, 'stream-x.log')
        try {
            ok(runQ(['--stream', join(tmp, 'no-such.log')]) === 2, 'G22d missing stream ⇒ rc 2 (fail-open)')
            ok(runQ([]) === 2, 'G22e no --stream ⇒ rc 2')
            writeFileSync(tap, 'tokens\n')
            const ago = new Date(Date.now() - 10 * 60000)
            utimesSync(tap, ago, ago)
            ok(runQ(['--stream', tap, '--grace', '90']) === 0, 'G22f stream quiet 10 min ⇒ rc 0, hold passes')
            writeFileSync(tap, 'tokens\n')   // fresh mtime: inside grace, so only the cap ends it
            const t0 = Date.now()
            ok(runQ(['--stream', tap, '--grace', '60', '--cap', '1']) === 1 && Date.now() - t0 < 15000,
                'G22g stream inside grace but past a 1 s cap ⇒ rc 1 (caller proceeds; #2797 is the backstop)')
        } finally { rmSync(tmp, { recursive: true, force: true }) }
    }
    // G23 — #12794: the sweep site's lane_last_wt is an ERE twin of
    // slotlive's WT_RE — a THIRD site (slotlive, the warden twin, this pin)
    // that must move together, the G12 discipline. Both patterns pinned
    // verbatim plus the wiring: a leaf-name shape change on one side
    // without the other turns this red, and the purge would keep a tree no
    // live session named (or name nothing at all).
    ok(slv.includes("const WT_RE = /(\\/[^\\s\"'`)]*retrogames-(?:forge|qa)-[A-Za-z0-9][A-Za-z0-9_-]*)/g")
        && warden.includes("grep -oE $'/[^[:space:]\"\\'`)]*retrogames-(forge|qa)-[A-Za-z0-9][A-Za-z0-9_-]*' | tail -1")
        && warden.includes('LA_ARGS+=(--lane-home "$LA_WT")'),
        'G23 the warden lane_last_wt ERE is pinned equal to slotlive WT_RE and the sweep feeds --lane-home (#12794)')
}

// ---- H. ORPHAN WITNESS (#6163) ----------------------------------------------
// BUSY is not always ALIVE: a session that ended leaves its dev server
// listening, and the serve host that spawned it holds it in the ancestor
// chain forever — the port witness reads BUSY for the whole 5400s cap while
// the slot sits idle (2026-12-10: both builders skip-kicked ~30 min past
// their sessions' deaths, cleared by hand). The prescription: no live session
// (no pid + the log tail carries `session exit=`) → stop the listener it left
// and kick, don't wait for the cap. H1-H6 pin zombieVerdict (the #2121 guard:
// a listener NEWER than the corpse might be a live serve driver → HOLD),
// H7-H10 pin deadEvidence's log-tail rule, H11-H17 that warden.sh consults
// the witness at both BUSY arms and stops via devstop, H18-H20 drive the CLI
// for real against a spawned holder — the ms-vs-s exitSec unit bug that would
// re-open #2121 turns H19 red.
{
    const now = 1000000
    const orphan = { pid: 100, startedSec: now - 600, chain: ['opencode serve', 'vite'] }
    // Started AFTER the death (exitSec = now - 50) but still young: the case
    // the age filter cannot catch — only the predates-death guard can.
    const newer = { pid: 101, startedSec: now - 10, chain: ['opencode serve', 'vite'] }
    const died = { pidAlive: false, exitSec: now - 50 }
    const z = zombieVerdict([orphan], 5400, now, died)
    ok(z && z.zombie === true && z.pid === 100,
        'H1 an orphan that predates the session exit is a ZOMBIE: stop it, kick now')
    ok(zombieVerdict([newer], 5400, now, died) === null,
        'H2 a listener that started AFTER the death (young, but newer than the corpse) → HOLD (#2121 guard)')
    ok(zombieVerdict([orphan, { pid: 102, startedSec: now - 5, chain: ['opencode serve'] }], 5400, now, died) === null,
        'H3 mixed evidence (one orphan + one young) is never a kill → HOLD')
    ok(zombieVerdict([orphan], 5400, now, null) === null
        && zombieVerdict([orphan], 5400, now, { pidAlive: false, exitSec: null }) === null,
        'H4 no death evidence (missing death / no exit line) → HOLD')
    ok(zombieVerdict([], 5400, now, died) === null,
        'H5 no listeners → nothing to witness (the BUSY veto never fires)')
    // The guard is `exitSec == null`, not truthiness: with a tiny clock an
    // epoch-0 listener is within cap, and exitSec=0 is then real evidence.
    ok(zombieVerdict([{ pid: 1, startedSec: 0, chain: ['opencode serve'] }], 5400, 1000,
        { pidAlive: false, exitSec: 0 }) !== null,
        'H6 exitSec=0 is evidence, not absence (typeof guard, not truthiness) → zombie')

    // deadEvidence — the same tail rule slotlive uses, over the fs.
    const evDir = mkdtempSync(join(tmpdir(), 'orphan-witness-'))
    const evLog = join(evDir, 'session.log')
    try {
        writeFileSync(evLog, 'step 1: work\nsession exit=0\n')
        const ev = deadEvidence('lanecheck-never-matches-xyz', evLog)
        ok(ev && ev.pidAlive === false && Math.abs(ev.exitSec - Math.floor(Date.now() / 1000)) <= 2,
            `H7 the exit line in the tail is death: exitSec=${ev && ev.exitSec}`)
        writeFileSync(evLog, 'step 1: work\nstill going\n')
        ok(deadEvidence('lanecheck-never-matches-xyz', evLog).exitSec === null,
            'H8 no exit line in the tail → no death (a live session reads its own forge.sh)')
        ok(deadEvidence('lanecheck-never-matches-xyz', join(evDir, 'missing.log')).exitSec === null,
            'H9 a missing log is silence, never death')
        ok(deadEvidence('[', evLog).pidAlive === true,
            'H10 a blind witness (pgrep fails with anything but exit 1) never claims death')
    } finally { rmSync(evDir, { recursive: true, force: true }) }

    // Wiring: both BUSY arms consult the witness; the stop goes through devstop.
    ok(warden.includes('orphan_driven "$dev" "$spat" "$slog"'),
        'H11 kick_lane consults the orphan witness with the lane\'s own session pattern + log')
    ok(warden.includes('orphan_driven "$dev" "opencode run.*QA MASTER on node $node\\\\." "$qa_log"'),
        'H12 the QA loop consults it with the same node-suffixed pattern slot_live uses')
    ok(warden.includes('act zsh "$DEVSTOP" "$1"'),
        'H13 the orphan stop runs devstop.sh through act — DRY-safe, by port, never a pattern kill')
    ok(warden.includes('origin/main:scripts/devstop.sh'),
        'H14 devstop.sh is materialised from origin/main (sleepwatch law, like lanebusy/slotlive)')
    ok(warden.includes('orphan-stopped:$s') && warden.includes('orphan-stopped:qa-$node'),
        'H15 the slog records the orphan stop on both arms')
    ok((warden.match(/\[\[ -s "\$LBJ" \]\] \|\| return 1/g) || []).length === 2,
        'H16 a missing lanebusy blocks neither port witness: both fail open (E7\'s shape, twice)')
    const lb = read('lib/lanebusy.mjs')
    ok(lb.includes('--dead-pat') && lb.includes('ZOMBIE'),
        'H17 the lanebusy CLI carries the witness flags and the ZOMBIE verdict line')

    // H18-H20: the CLI for real. Holder = a node whose argv carries the
    // serve-host token ("opencode"), bound to an ephemeral port — the shape a
    // serve-hosted dev server has on the fleet. The session pattern never
    // matches it (the session is dead), so death rides on the log tail alone.
    const cliDir = mkdtempSync(join(tmpdir(), 'orphan-cli-'))
    const portFile = join(cliDir, 'port')
    const deadLog = join(cliDir, 'session.log')
    const holder = spawn(process.execPath, ['-e',
        '/*opencode*/const net=require("net"),fs=require("fs");' +
        'const s=net.createServer();s.listen(0,"127.0.0.1",()=>{' +
        'fs.writeFileSync(process.argv[1],String(s.address().port));setInterval(()=>{},60000)})',
        portFile], { stdio: 'ignore' })
    try {
        let port = 0
        for (let i = 0; i < 100 && !port; i++) {
            try { port = Number(readFileSync(portFile, 'utf8').trim()) || 0 } catch { /* not bound yet */ }
            if (!port) execFileSync('sleep', ['0.1'])
        }
        ok(port > 0, 'H18a the holder bound an ephemeral port')
        const runCli = (args) => execFileSync(process.execPath,
            [join(here, 'lib', 'lanebusy.mjs'), '--port', String(port), '--cap', '60', ...args],
            { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
                env: { ...process.env, LANG: 'C', LC_ALL: 'C' } }).trim()
        const SESSION_PAT = 'lanecheck-forge-slot-zz-no-such-session'
        writeFileSync(deadLog, 'THE FORGE on slot b\nsession exit=0\n')
        ok(/^ZOMBIE \d+ age=\d+s$/.test(runCli(['--dead-pat', SESSION_PAT, '--dead-log', deadLog])),
            'H18 dead session + young serve-hosted listener → ZOMBIE (the warden stops it and kicks)')
        const hourAgo = Math.floor(Date.now() / 1000) - 3600
        utimesSync(deadLog, hourAgo, hourAgo)
        ok(runCli(['--dead-pat', SESSION_PAT, '--dead-log', deadLog]).startsWith('BUSY'),
            'H19 a listener NEWER than the death stays BUSY — the ms-vs-s exitSec unit bug prints ZOMBIE here')
        ok(runCli(['--dead-pat', 'opencode', '--dead-log', deadLog]).startsWith('BUSY'),
            'H20 a pid the witness CAN name (the holder itself) is alive → HOLD, never a kill')
    } finally {
        holder.kill()
        rmSync(cliDir, { recursive: true, force: true })
    }
}

// I — #6192: red main gets ONE owner (the QA studio lane). The warden files
// the `RED MAIN: <check>` issue from main-ok's own verdict and hands it off
// when the studio is down >60 min; every other lane, builders included, keeps
// building and never re-runs the failing check (#5094: a freeze stops merging,
// not building). Mutant proof (required one): change the dedup read in
// warden.sh step 4c from `labels=red-main` to `labels=redmain` — I2 goes red
// (a second red night would file a duplicate issue, and the handoff would
// never find the first). Verified by hand.
{
    section('I. RED MAIN OWNER (#6192)')
    const warden = read('warden.sh'), forge = read('forge.sh'), qafa = read('forge-qa.sh')
    const qaMd = read('LANES.md'), forgeMd = read('LANES.md')  // #5094: one shared playbook
    const agents = readFileSync(join(here, '..', 'AGENTS.md'), 'utf8')
    // I1 — the warden files from main-ok's verdict, with the owner labels
    ok(/4c\. RED MAIN OWNER/.test(warden) && /main-ok\.sh/.test(warden)
        && /labels\[\]=red-main/.test(warden) && /labels\[\]=node:studio/.test(warden)
        && /title="RED MAIN: /.test(warden),
        'I1 warden step 4c missing: RED MAIN filed from the main-ok verdict with red-main + node:studio')
    // I2 — deduped against open red-main issues (the per_page=5 count read is
    // the dedup witness; the mutant flips it to `labels=redmain` and a second
    // red night would file a duplicate); only a `MAIN RED:` line files (a
    // transport failure — "MAIN UNKNOWN" — files nothing: the night is unread)
    ok(/issues\?state=open&labels=red-main&per_page=5/.test(warden)
        && /\[\[ "\$MO_LINE" == "MAIN RED:"\* \]\]/.test(warden),
        'I2 warden files un-deduped or on an unread verdict — one red night must mean ONE issue')
    // I2b — the step extraction must COLLECT before join: a bare pipeline
    // feeds jq's join a string ("Cannot iterate over string" — found against
    // real failed run 49052549847, where the dry run could not: main was green)
    ok(/steps \/\/ \[\]\) \| map\(select/.test(warden),
        'I2b warden step extraction lost its array collect — join() would die on the step name')
    // I3 — handoff: >60 min old, no studio session AND :8000 down, one comment
    ok(/red-main handoff/.test(warden) && /RED_AGE > 60/.test(warden)
        && /127\.0\.0\.1:8000/.test(warden) && /QA MASTER on node studio/.test(warden),
        'I3 warden lost the red-main handoff (>60 min, studio down, once per issue)')
    // I4 — forge-qa.sh: studio first pick; the stampede text is gone
    ok(/FIRST pick/.test(qafa) && /a0b/.test(qafa) && !/Fix main first/.test(qafa),
        'I4 forge-qa.sh WARNING must make red-main the studio FIRST pick and never say "Fix main first"')
    // I4b — every other node skips and keeps its item (#5094)
    ok(/do NOT re-run the failing check/.test(qafa) && /#5094/.test(qafa),
        'I4b forge-qa.sh lost the non-studio skip (no lane re-runs the failing check, #5094)')
    // I5 — forge.sh: builders keep building; the stampede text is gone
    ok(!/Fix main first/.test(forge) && /#6192/.test(forge) && /keeps building/.test(forge),
        'I5 forge.sh builder WARNING must skip red-main diagnosis (#6192) and say keep building')
    // I6 — LANES.md pick ladder carries the a0b rung (studio first, handoff exception)
    ok(/a0b\)/.test(qaMd) && /red-main/.test(qaMd) && /WARDEN: red-main handoff/.test(qaMd),
        'I6 LANES.md lost the red-main pick rung (studio first; others skip unless handed off)')
    // I7 — LANES.md: the playbook says the studio owns it, never "first lane fixes"
    ok(/ONE owner/.test(forgeMd) && /#6192/.test(forgeMd) && !/first lane to see it fixes/.test(forgeMd),
        'I7 LANES.md still tells lanes to fix red main themselves')
    // I8 — AGENTS.md rule 5a: one owner, freeze-stops-merging-not-building
    ok(/ONE owner/.test(agents) && /#6192/.test(agents) && /#5094/.test(agents) && !/first lane to see it fixes/.test(agents),
        'I8 AGENTS.md 5a lost the one-owner rule')
}

// ---- J. LANE TABLE (#5094 step 2) ------------------------------------------
// Slots are lanes with capabilities: ONE table (scripts/lib/lanes.mjs,
// BUILDER_LANES) feeds the warden's idle detection, its unified kick path,
// forge status and the pulse. A new slot is a row, not a case statement.
// Mutant proof (required one): change lane c's `dev: 5181` to 5199 in
// lib/lanes.mjs — J2's lane-c row goes red AND J5's kick-path pin survives
// (the kick reads the table, so the drift is caught at the table, exactly
// where it belongs); drop `--ids` from neverdry.mjs's default — J6 goes red.
{
    const lib = read('lib/lanes.mjs')
    ok(/export const BUILDER_LANES = \[/.test(lib) && /export const lanePattern/.test(lib)
        && /LOCAL_MODEL_URL/.test(lib) && /M5_MODEL_URL/.test(lib),
        'J1 lib/lanes.mjs carries the lane table, the session patterns and the model endpoints')
    // J2 — the table's literals ARE the factory's literals: ports, jobs and
    // logs match forge.sh's own case blocks (the launcher is the second copy;
    // this pin is what keeps the two from drifting apart).
    {
        const rows = lib.match(/\{ id: '[a-e]'[^}]*\}/g) || []
        ok(rows.length === 5, `J2 the table carries exactly five builder lanes: got ${rows.length}`)
        for (const [id, dev, job, logf, streamf] of [
            ['a', '5173', 'com.jalfern.forge', 'last.log', 'stream-builder.log'],
            ['b', '5178', 'com.jalfern.forge-b', 'last-forge-b.log', 'stream-builderb.log'],
            ['c', '5181', 'com.jalfern.forge-c', 'last-forge-c.log', 'stream-builderc.log'],
            ['d', '5182', 'com.jalfern.forge-d', 'last-forge-d.log', 'stream-builderd.log'],
            ['e', '5183', 'com.jalfern.forge-e', 'last-forge-e.log', 'stream-buildere.log'],
        ]) {
            const row = rows.find((r) => r.includes(`id: '${id}'`)) || ''
            ok(row.includes(`dev: ${dev}`) && row.includes(`job: '${job}'`) && row.includes(`log: '${logf}'`)
                && row.includes(`stream: '${streamf}'`),
                `J2 lane ${id} row: dev ${dev}, job ${job}, log ${logf}, tap ${streamf} (#7903)`)
        }
    }
    // J3 — the bin renders the table eval-ready, and the render is valid zsh
    // with the literals intact (a quote inside would break the warden's eval).
    {
        const out = execFileSync(process.execPath, [join(here, 'lanes.mjs'), '--lane-table'], { encoding: 'utf8' })
        ok(out.includes("LANE_IDS='a b c d e'") && out.includes('LANE_A_DEV=5173')
            && out.includes("LANE_D_MODEL='m5'") && out.includes('LANE_A_QASPILL=1')
            && out.includes("LANE_D_STREAM='stream-builderd.log'")
            && !out.includes('LANE_B_QASPILL'),
            'J3 lanes.mjs --lane-table renders the five lanes (a carries the QA spill; b–e do not) + the #7903 tap logs')
        // zsh lives at different paths by platform (/bin/zsh on macOS,
        // /usr/bin/zsh on the ubuntu runners); probe the candidates and SKIP
        // the eval only where zsh is nowhere (plumbingcheck's #2278 pattern —
        // the render is still proven by the pins above and by the Studio
        // lanes, where zsh lives).
        const zsh = ['/bin/zsh', '/usr/bin/zsh'].find((p) => existsSync(p))
        if (zsh) {
            const z = execFileSync(zsh, ['-c', `${out}; print -r -- "$LANE_IDS/$LANE_B_DEV/$LANE_C_PAT"`], { encoding: 'utf8' })
            ok(z.includes('a b c d e/5178/'), `J3 the render evals under zsh: ${z.trim()}`)
        } else {
            console.log('  SKIP — no zsh on this host: J3 eval rides the Studio lanes where zsh lives')
        }
    }
    // J4 — the warden materialises the table from origin/main (sleepwatch law)
    // and FAILS OPEN to the pre-step-2 literals: a broken lib can never idle
    // the factory or misname a slot. #7248: lanes.mjs imports lib/settled.mjs,
    // so BOTH materialisation sites (warden 1f + forge status) must copy the
    // whole import closure — a missing file kills the table on the import and
    // the diagnostic lies ("unavailable") about a main that is fine.
    ok(warden.includes('origin/main:scripts/lib/lanes.mjs') && warden.includes('--lane-table')
        && warden.includes('pre-step-2 literals') && warden.includes('lane_get()')
        && warden.includes('origin/main:scripts/lib/settled.mjs')
        && fcli.includes('origin/main:scripts/lib/settled.mjs')
        && warden.includes('origin/main:scripts/lib/laneNames.mjs')
        && fcli.includes('origin/main:scripts/lib/laneNames.mjs'),
        'J4 warden + forge status materialise the full lanes.mjs import closure (settled.mjs #7248, laneNames.mjs #5094), fail-open to pinned literals')
    // J5 — ONE kick path: kick_lane reads pattern, log and port from the
    // table; the per-slot literal pattern block is gone.
    ok(warden.includes('spat=$(lane_get "$s" PAT)') && warden.includes('slog="$LOG_DIR/$(lane_get "$s" LOG)"')
        && warden.includes('dev=$(lane_get "$s" DEV)')
        && !warden.includes('local spat="opencode run.*THE FORGE on slot $s'),
        'J5 kick_lane takes pattern, log and port from the table — one path for every lane')
    // J6 — never-dry covers all five lanes (the M5 lanes lost their bespoke
    // 300 s untargeted kick): the helper defaults to the table's set, and the
    // warden feeds c/d/e freeness, loaded and target to it.
    const nd = read('neverdry.mjs')
    ok(nd.includes("arg('ids', 'a b c d e')") && nd.includes('flag(`${id}-loaded`)')
        && !nd.includes("['a', 'b']"),
        'J6 neverdry.mjs decides for every lane (--ids defaults to the table set)')
    ok(warden.includes('--free-c "$C_IDLE" --free-d "$D_IDLE" --c-loaded "$C_LOADED" --d-loaded "$D_LOADED"')
        && warden.includes('--free-e "$E_IDLE" --e-loaded "$E_LOADED"')
        && warden.includes('--target-c "${C_TARGET:+1}" --target-d "${D_TARGET:+1}"')
        && warden.includes('--target-e "${E_TARGET:+1}"'),
        'J6 warden feeds c/d/e freeness, loaded and target to the never-dry helper')
    // J7 — forge status lists the lanes from the table, one line each, and
    // says "unavailable" rather than inventing counts when the table is dead.
    ok(fcli.includes('--lane-table') && fcli.includes('lane table unavailable')
        && fcli.includes('$(lane_label "$lid"): $busy') && !fcli.includes('slots busy'),
        'J7 forge status is table-driven (busy/idle per lane via lane_label; no hardcoded builders n/2)')
    // J8 — the fail-open literals ARE the table: every assignment the render
    // prints appears verbatim in the warden's fallback block, so a table edit
    // that drifts from the literals turns this gate red instead of bricking
    // the factory on the next broken-lib tick (the warden comment claims it;
    // this is the pin that makes the claim true).
    {
        const out = execFileSync(process.execPath, [join(here, 'lanes.mjs'), '--lane-table'], { encoding: 'utf8' })
        const drifted = out.trim().split('\n').filter((assign) => !warden.includes(assign))
        ok(drifted.length === 0,
            drifted.length ? `J8 fail-open literals drifted from the table: ${drifted.join(', ')}`
                : 'J8 the warden\'s pre-step-2 literals are byte-identical to the lane table render')
    }
    // J9 — #7903: every lane's tap stream log IS the file its tap plist
    // writes (--out), so the witness can never read a path no tap writes —
    // drift turns the witness dark, and a dark witness is #7903's shape.
    {
        const table = lib.match(/\{ id: '[a-e]'[^}]*\}/g) || []
        for (const [id, plistFile] of [
            ['a', 'com.jalfern.tap-builder.plist'],
            ['b', 'com.jalfern.tap-builderb.plist'],
            ['c', 'com.jalfern.tap-builderc.plist'],
            ['d', 'com.jalfern.tap-builderd.plist'],
            ['e', 'com.jalfern.tap-buildere.plist'],
        ]) {
            const row = table.find((r) => r.includes(`id: '${id}'`)) || ''
            const stream = (row.match(/stream: '([^']+)'/) || [])[1] || ''
            const t = read(plistFile)
            ok(stream !== '' && t.includes(`<string>/tmp/forge/${stream}</string>`),
                `J9 lane ${id}: the table's tap log ${stream || '(none)'} is what ${plistFile} writes`)
        }
    }
}

// ---- K. ORPHAN PORT REAPER (#7930) -----------------------------------------
// A session that died can orphan its vite on a slot's named port: the
// launcher reparents to launchd, the warden's port witness reads the chain
// (no opencode ancestor) FREE and kicks — but nothing reaps it, and the
// next session's --strictPort bind dies (#7930: 9 h on slot d's 5182, two
// sessions fell back to 5184). forge.sh reaps at launch, on the slot's OWN
// port, by port only. Mutant proof (required one): drop the `== *opencode*`
// chain HOLD in portreap.sh — K6 goes red; drop the age floor — K4b goes
// red; drop the npmorph disjunct from the death proof — K5b goes red (#7930's
// npm-launcher shape would HOLD). All verified by hand.
{
    section('K. orphan port reaper (#7930)')
    const forge = read('forge.sh'), reap = read('portreap.sh'), md = read('LANES.md')
    // K1 — forge.sh materialises the reaper AND its devstop from origin/main
    // (merge = install, the keysync/devstop pattern) and calls it on the
    // slot's OWN dev port, fail-open: a missing or HOLDing reaper never
    // blocks a launch (#7524's shape).
    ok(forge.includes('origin/main:scripts/portreap.sh') && forge.includes('origin/main:scripts/devstop.sh')
        && /zsh "\$REAPER" "\$DEV"/.test(forge) && /portreap: :\$DEV not reaped/.test(forge),
        'K1 forge.sh reaps the slot\'s own port at launch — reaper + devstop from origin/main, fail-open')
    // K1b — the reap sits AFTER the "session already running" guard: that
    // guard exits at the top of forge.sh, so the launch-time reap can never
    // touch the slot's own live session.
    ok(forge.indexOf('already running, skipping') < forge.indexOf('portreap.sh'),
        'K1b the launch reap sits after the already-running guard (own live session never reaped)')
    // K2 — portreap.sh reaps by port through devstop, never by pattern, and
    // carries all three HOLD conditions: the opencode-chain rule (#2121),
    // the PPID-1 death proof, and the age floor.
    ok(!/pkill/.test(reap) && reap.includes('devstop.sh') && reap.includes('*opencode*')
        && reap.includes('npmorph') && reap.includes('REAP_AGE'),
        'K2 portreap: by port via devstop, never a pattern kill; chain HOLD + PPID-1 death proof + age floor')
    // K3 — the playbook names it: a lane may reap a PPID-1 squatter on its
    // OWN port; still never another lane's, never a pattern.
    ok(/portreap/.test(md) && /#7930/.test(md),
        'K3 LANES.md names the port reaper for a lane\'s own port')
    // K4-K6 — the reaper for real (the H18-H20 shape: a real listener, a
    // real port). darwin only: the fleet is macOS and the reaper ships BSD
    // tooling; CI's static keeps the pins, the functional proof rides the
    // Studio lanes (the J3 skip pattern).
    const zsh = ['/bin/zsh', '/usr/bin/zsh'].find((p) => existsSync(p))
    if (process.platform !== 'darwin' || !zsh) {
        console.log('  SKIP — K4-K6 functional reaper proof rides the macOS fleet (#7930)')
    } else {
        const dir = mkdtempSync(join(tmpdir(), 'portreap-'))
        const listener = join(dir, 'listener.js')
        // One fixture, three argv shapes below: a plain bound listener, the
        // same one carrying the serve-host token as an argument (ps shows
        // argv — H18's trick), and the port file each one writes.
        writeFileSync(listener,
            'const net=require("net"),fs=require("fs");' +
            'const s=net.createServer();s.listen(0,"127.0.0.1",()=>{' +
            'fs.writeFileSync(process.argv[2],String(s.address().port));setInterval(()=>{},60000)})')
        const waitPort = (file) => {
            for (let i = 0; i < 100; i++) {
                try {
                    const p = Number(readFileSync(file, 'utf8').trim()) || 0
                    if (p) return p
                } catch { /* not bound yet */ }
                execFileSync('sleep', ['0.1'])
            }
            return 0
        }
        const listening = (port) => {
            try { execFileSync('lsof', ['-nP', '-t', '-iTCP:' + port, '-sTCP:LISTEN'], { stdio: 'ignore' }); return true } catch { return false }
        }
        const killByPort = (port) => {
            try {
                const pid = Number(execFileSync('lsof', ['-nP', '-t', '-iTCP:' + port, '-sTCP:LISTEN'], { encoding: 'utf8' }).trim().split('\n')[0])
                if (pid) process.kill(pid)
            } catch { /* already gone */ }
        }
        const runReap = (port, reapAge = '0') => {
            try {
                return { code: 0, out: execFileSync(zsh, [join(here, 'portreap.sh'), String(port)],
                    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
                        env: { ...process.env, REAP_AGE: reapAge, LANG: 'C', LC_ALL: 'C' } }).trim() }
            } catch (e) { return { code: e.status ?? -1, out: ((e.stdout || '') + '').trim() } }
        }
        const ports = []
        try {
            // K4 — the live shape: a listener with a live parent is never
            // killed, whatever the reason. Under a session every spawnable
            // chain carries opencode (the test process itself), so the chain
            // rule answers first here; in production a live lane's server
            // carries opencode the same way — this is the worst-failure pin.
            const pf4 = join(dir, 'port4')
            const holder = spawn(process.execPath, [listener, pf4], { stdio: 'ignore' })
            const port4 = waitPort(pf4); ports.push(port4)
            ok(port4 > 0, 'K4a the live-parent holder bound an ephemeral port')
            execFileSync('sleep', ['1.2'])
            const r4 = runReap(port4)
            ok(r4.code === 1 && listening(port4),
                `K4 a live parent's listener HOLDs, never dies (exit ${r4.code}: ${r4.out.slice(0, 80)})`)
            holder.kill()
            // K4b — the age floor: an orphan too young under a real REAP_AGE
            // HOLDs (a mid-session tree the chain cannot see stays alive).
            const pf4b = join(dir, 'port4b')
            execFileSync('/bin/sh', ['-c', `node "${listener}" "${pf4b}" >/dev/null 2>&1 & exit 0`], { stdio: 'ignore' })
            const port4b = waitPort(pf4b); ports.push(port4b)
            ok(port4b > 0, 'K4b the young orphan bound an ephemeral port')
            execFileSync('sleep', ['1.2'])
            const r4b = runReap(port4b, '3600')
            ok(r4b.code === 1 && /young/.test(r4b.out) && listening(port4b),
                `K4b a young orphan HOLDs under REAP_AGE=3600 (exit ${r4b.code}: ${r4b.out.slice(0, 80)})`)
            // K5 — orphaned (the launcher shell exits; the listener
            // reparents to launchd, PPID 1), old enough: reaped BY PORT.
            const pf5 = join(dir, 'port5')
            execFileSync('/bin/sh', ['-c', `node "${listener}" "${pf5}" >/dev/null 2>&1 & exit 0`], { stdio: 'ignore' })
            const port5 = waitPort(pf5); ports.push(port5)
            ok(port5 > 0, 'K5a the orphan holder bound an ephemeral port')
            execFileSync('sleep', ['1.2'])
            const r5 = runReap(port5)
            ok(r5.code === 0 && /reaped/.test(r5.out) && !listening(port5),
                `K5 a PPID-1 orphan is reaped by port (exit ${r5.code}: ${r5.out.slice(0, 80)})`)
            // K5b — the #7930 shape exactly: an `npm run dev` argv parent at
            // PPID 1 with the listener as ITS child (selfppid ≠ 1 — only the
            // npmorph disjunct can prove death). devstop must take the npm
            // parent too, or the squatter's launcher lingers.
            const parentJs = join(dir, 'parent.js')
            writeFileSync(parentJs,
                'const {spawn}=require("child_process"),fs=require("fs");' +
                'const c=spawn(process.execPath,[process.argv[2],process.argv[3]],{stdio:"ignore"});' +
                'fs.writeFileSync(process.argv[4],String(process.pid));setInterval(()=>{},60000)')
            const pf5b = join(dir, 'port5b'), pid5b = join(dir, 'pid5b')
            execFileSync('/bin/sh', ['-c',
                `exec -a "npm run dev --port 5199" node "${parentJs}" "${listener}" "${pf5b}" "${pid5b}" & exit 0`],
                { stdio: 'ignore' })
            const port5b = waitPort(pf5b); ports.push(port5b)
            ok(port5b > 0, 'K5b the npm-launcher orphan bound an ephemeral port')
            execFileSync('sleep', ['1.2'])
            const r5b = runReap(port5b)
            let npmPidGone = false
            try {
                const npmPid = Number(readFileSync(pid5b, 'utf8').trim())
                if (npmPid) { process.kill(npmPid, 0); } else { npmPidGone = true }
            } catch { npmPidGone = true }
            ok(r5b.code === 0 && /reaped/.test(r5b.out) && !listening(port5b) && npmPidGone,
                `K5b the #7930 npm-launcher shape is reaped, launcher included (exit ${r5b.code}: ${r5b.out.slice(0, 80)})`)
            // K6 — orphaned AND carrying the serve-host token in its argv:
            // the chain rule beats the death proof — a #2121 live driver is
            // never reaped, however it got reparented.
            const pf6 = join(dir, 'port6')
            execFileSync('/bin/sh', ['-c', `node "${listener}" "${pf6}" opencode-serve-host >/dev/null 2>&1 & exit 0`], { stdio: 'ignore' })
            const port6 = waitPort(pf6); ports.push(port6)
            ok(port6 > 0, 'K6a the tokened orphan bound an ephemeral port')
            execFileSync('sleep', ['1.2'])
            const r6 = runReap(port6)
            ok(r6.code === 1 && /opencode in its chain/.test(r6.out) && listening(port6),
                `K6 an orphaned serve-host-shaped listener HOLDs (exit ${r6.code}: ${r6.out.slice(0, 80)})`)
        } finally {
            for (const p of ports) killByPort(p)
            rmSync(dir, { recursive: true, force: true })
        }
    }
}

console.log(`\x1b[1m\nlanecheck: ${pass} gates, ${fails.length} failures\x1b[0m`)
for (const f of fails) console.error(`FAIL ${f}`)
process.exit(fails.length ? 1 : 0)
