// GRIND CITY — the thinking autopilot (#3394).
//
// planner.js recites: fixed waypoints, fixed choreography. Honest, proven — and
// exactly the gap #3394 names: it shows the park is winnable, not that the
// trick system is deep. This module THINKS instead: at every trick decision it
// pushes candidate press-schedules through the REAL sim (sim.step — the same
// pure physics the player rides), scores what actually happens, and commits the
// best schedule it found. The route stays a route (drive() mirrors planner's
// steering, pump, push and grind balance — route knowledge is earned human
// line, not choreography); what the search owns is WHEN to pop, grab, flip,
// pump and manual. Same approach state ⇒ same chosen schedule: planning is a
// pure function of the sim state, so attract stays deterministic end to end.
//
// The witness line (planner v0) is untouched — grindcheck still grades exactly
// that bot. This is style v3, the fourth attract loop's rider. And since
// #3941 slice 40 it rides the ground ladder too: held-steer Manual candidates,
// proven through the same rollout — the thinking loop says 360! 540! 720! for
// real.

import { step, unpackIn, CARVE, TURN } from './sim.js'
import { WP } from './planner.js'

const DT = 1 / 60   // the sim's fixed timestep (step's default — rollouts ride 60 Hz)

// #3941 slice 40 — schedule steer is AUTHORITY, not an OR. When a word names a
// direction, it replaces the waypoint steer for that tick (drive() homes on the
// next waypoint and reverses against a held spin — slice 38's proof); words that
// name no direction leave route steering untouched. One merge, used by rollout
// AND both live overlay sites, so proof always equals execution.
const steerMerge = (p, w) => {
    if (w.left && !w.right) { p.left = true; p.right = false }
    else if (w.right && !w.left) { p.right = true; p.left = false }
}

/** Full copy of a live sim state — every field sim.step mutates. Rollouts
 *  mutate clones only; grindcheck pins that a search never touches the live
 *  board (a rollout that leaks is a save-scum on the attract). */
export function cloneSim(s) {
    const c = { ...s }
    c.letters = { ...s.letters }
    c.goalsDone = { ...s.goalsDone }
    c.chain = s.chain.slice()
    c.events = []
    c.grind = s.grind ? { ...s.grind } : null
    c.stall = s.stall ? { ...s.stall } : null
    c.manual = s.manual ? { ...s.manual } : null
    c.airTrick = s.airTrick ? { ...s.airTrick } : null
    c.stats = { ...s.stats }
    return c
}

export function makeSearchBot(start = {}) {
    return {
        thinks: true,
        i: start.i ?? 0, cool: 0, rc: 0, nSearch: 0, nCommit: 0,
        wasAir: false, wasGrind: false,
        sched: null, sc: 0,          // committed overlay words
        mDone: false, rDone: false, cDone: false, gDone: false,
    }
}

// Route/pump/balance driving — mirrors planner's non-choreography rules on
// RAW state fields (planner reads its rounded JSON view; the searcher works
// at full precision because it also rolls the clone forward).
export function drive(s, bot) {
    const pad = { left: false, right: false, up: false, down: false, a: false, b: false }
    if (s.phase !== 'play') return pad
    if (s.grind) {
        if (s.grind.bal > 0.12) pad.left = true
        if (s.grind.bal < -0.12) pad.right = true
        bot.wasAir = false
        bot.wasGrind = true
        return pad
    }
    if (bot.wasGrind && !s.grind) { bot.wasGrind = false; if (bot.i === 7) bot.i = 8 }
    if (s.x <= -43.5 && Math.cos(s.heading) < -0.05) {
        pad.right = true
        if (s.lastSlope > 0.18 && !s.air) pad.b = true
        return pad
    }
    if (bot.i === 5 && s.x < -30 && Math.cos(s.heading) > 0.2) bot.i = 6
    if (bot.i < WP.length) {
        const w = WP[bot.i]
        if (Math.hypot(s.x - w.x, s.z - w.z) < w.r) bot.i++
        const err = Math.atan2(w.z - s.z, w.x - s.x) - s.heading
        const e = ((err + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
        const st = Math.max(-1, Math.min(1, e * 2.6))
        if (st > 0.12) pad.right = true
        if (st < -0.12) pad.left = true
    }
    if (s.lastSlope > 0.18 && s.speed < 10 && !s.air) pad.b = true
    // #3941 slice 32 — the thinker PUSHES. The planner's honest press (slice
    // 29, #3406) was the one drive rule v3's mirror missed: pump joined the
    // mirror, push never did, so every rollout priced a rider who never kicks
    // (honest gap since slice 29). Mirrored verbatim: |slope| < 0.18,
    // speed < 5, grounded — the coach chip's teaching domain (slice 30), and
    // every kick the sim grants is pressed (|lastSlope| ≤ gm, so gm < 0.18
    // implies the mirror's gate; the one residual per line is the cross-slope
    // the planner's own |slope| view carries — the press costs nothing there).
    // Disjoint from pump (x > 0.18 vs |x| < 0.18): one crouch, one verb. Now
    // every candidate AND every base is priced on a line that kicks, and the
    // THINKING attract visibly pushes off the stalled plazas it used to crawl.
    if (Math.abs(s.lastSlope) < 0.18 && s.speed < 5 && !s.air && !s.grind) pad.b = true
    if (bot.cool > 0) bot.cool--
    return pad
}

// ── candidate schedules ────────────────────────────────────────────────────
// Words are packIn layouts (a=16, b=32) so merge/rollback is one number.
const popSched = (off, grab, flip) => {
    const w = []
    for (let t = 0; t < off; t++) w.push(0)
    w.push(16)                       // ollie (A edge)
    w.push(0, 0)                     // release — the grab needs its own edge
    if (grab) for (let t = 0; t < 24; t++) w.push(16)
    w.push(0)
    if (flip) { w.push(0, 0, 32, 0) }   // flip tap mid-air
    return w
}
const manualSched = (off, hold) => {
    const w = []
    for (let t = 0; t < off; t++) w.push(0)
    for (let t = 0; t < hold; t++) w.push(16)
    return w
}
// #3941 slice 40 — the manual LADDER (slice 38's ground 360+). Press A at `off`
// (the landing grace), capture steer from relative tick 1 and hold it through the
// rung ticks (each held tick keeps the extension hold alive); release A when the
// final half-turn completes, banking the named size. Rungs derive from the sim's
// own numbers: commit ~t 0.35 (relative 21), MANUAL_SPIN_RATE 400°/s → 27 ticks
// per half-turn → rungs at relative ~48/75/102, completions at ~75/102/129.
// steerLen covers the LAST rung it asks for; aLen presses until the completion
// tick so the bank lands the named Manual (360 = 2 halves, 720 = 4).
const ladderSched = (off, dir, steerLen, aLen) => {
    const w = []
    for (let t = 0; t < off; t++) w.push(0)
    const st = dir > 0 ? 2 : 1   // packIn: left 1, right 2 — steer AND A together
    for (let t = 0; t < aLen; t++) w.push(16 | (t >= 1 && t < steerLen ? st : 0))
    return w
}

// kind → { candidates: word[][], horizon, grace } . Order matters: the scan
// is first-max (ties fall to the EARLIER candidate) so the choice is stable.
function candidates(s, bot) {
    // Window starts at z 1.6 — the kicker's usable face. A pop off the lower
    // slope (z<1.5) flies flat into the trench (measured: lands at z≈9 short
    // of the far lip, stalls in the hole). The offsets then search up the
    // lip so the searched line keeps the letter-E approach the witness rides.
    if (bot.i === 2 && !s.air && !s.grind && !s.manual && s.z > 1.6 && s.z < 3.6 && s.speed > 3.5 && !bot.gDone) {
        const c = []
        for (const off of [0, 3, 6, 9]) { c.push(popSched(off, true, false)); c.push(popSched(off, true, true)) }
        // PROVEN AIR: a gap plan commits only if the rollout actually clears the
        // trench. A prettier-but-short pop landing in the hole is worth less
        // than waiting one more search tick on the pumping kicker face.
        return { kind: 'gap', cands: c, hz: 320, need: 'gap' }
    }
    if (bot.i === 5 && !s.air && !s.grind && !s.manual && s.x <= -41.0 && s.speed > 4 && !bot.cDone) {
        const c = []
        for (const off of [0, 2, 4, 6]) { c.push(popSched(off, true, false)); c.push(popSched(off, true, true)) }
        c.push(popSched(2, false, false))
        return { kind: 'coping', cands: c, hz: 320 }
    }
    if (bot.i === 7 && !s.air && !s.grind && s.speed > 4 && Math.hypot(s.x - WP[7].x, s.z - WP[7].z) < 4.0 && !bot.rDone) {
        const c = []
        for (const off of [0, 2, 4, 6, 8]) c.push(popSched(off, false, false))
        // PROVEN AIR again: a rail pop commits only when the rollout LATCHES.
        return { kind: 'rail', cands: c, hz: 180, need: 'grind' }
    }
    // manual off a landing: press inside the grace window, hold, release.
    // #3941 slice 40: the ladder rungs join the candidate space — the plain
    // manuals keep their moments (order is first-max, ties fall earlier), and
    // the horizon grows to 240 so the commit can SEE a 720 bank and the clock
    // the ride spends after it (slice-31 doctrine: the view must reach the
    // law's whole aftermath, or the commit is blind).
    if (bot.wasAirLanded && s.manualT > 0 && !s.manual && !s.air && bot.cool === 0 && !bot.mDone) {
        bot.mDone = true
        const c = []
        for (const dir of [1, -1]) {
            c.push(ladderSched(0, dir, 49, 77))      // Manual360
            c.push(ladderSched(2, dir, 49, 77))
            c.push(ladderSched(0, dir, 76, 103))      // Manual540
            c.push(ladderSched(0, dir, 103, 130))      // Manual720
            c.push(ladderSched(2, dir, 103, 130))
        }
        return { kind: 'manual', cands: [manualSched(2, 25), manualSched(2, 45), manualSched(6, 40), ...c], hz: 240 }
    }
    return null
}

// Roll one schedule through the real sim. Returns outcome facts; a bail is
// fatal (score −∞ equivalent via null), grinds end the rollout, the tail past
// the landing waits out the 0.6 s bank so banked points count honestly.
export function rollout(s0, bot0, words, hz) {
    const c = cloneSim(s0)
    const b = { ...bot0, sched: null, sc: 0 }
    const score0 = c.score
    const l0 = Object.keys(c.letters).length
    const sx = c.x, sz = c.z
    let wasAir = c.air, landed = !c.air, post = 0, ticks = 0, killed = false
    let grindHit = false, bail = false
    // slice-31 landing facts: direction the line asked for vs direction the
    // board arrives with, and the hardest downward beat of the air.
    const hdg0 = c.heading
    let vyDown = 0, landHdg = null
    // #3941 slice 33 — burn: the m/s this rollout scrubs into carve drag,
    // the sim's own drag quantity (CARVE·|turn|·min(v,8)) counted on ground
    // ticks — air/grind/stall ticks return from step before the drag line.
    // #3941 slice 40 re-ground: ticks where a manual is SPINNING are exempt.
    // SCRUB_K prices the clock cost the horizon truncates — but a held steer in
    // a manual spin isn't route steering, it's the trick verb (the board pivots
    // on the tail; that drag is trick-execution, and the slice-40 widened
    // manual horizon measures the ride's clock cost INSIDE the window now).
    // Charging the visible half again is the double-count slice 33's own
    // derivation refused. Exempt in base and candidates alike — symmetric law.
    let burn = 0
    for (let t = 0; t < hz; t++) {
        const d = drive(c, b)
        if (c.grind) { grindHit = true; killed = true }
        if (!killed && t < words.length) {
            const w = unpackIn(words[t])
            d.a = d.a || w.a
            d.b = d.b || w.b
            d.down = d.down || w.down
            steerMerge(d, w)
        }
        if (!c.air && !c.grind && !c.stall && !(c.manual && c.manual.spin)) {
            const st = (d.right ? 1 : 0) - (d.left ? 1 : 0)
            burn += CARVE * Math.abs(st) * TURN * DT * (0.55 + Math.min(1, c.speed / 6) * 0.45) * Math.min(c.speed, 8)
        }
        step(c, d)
        ticks++
        if (c.phase === 'tumble') { bail = true; break }
        if (c.air) vyDown = Math.max(vyDown, -c.vy)
        if (wasAir && !c.air && !c.grind) { landed = true; landHdg = c.heading }
        wasAir = c.air
        // U-turn letters (K) arrive ~120 ticks after a coping landing — the
        // view must be open that long or the search cannot see the law that
        // keeps the letter line (seed-7 trace: K banked at post 118). Slice 31
        // opened the view further: the aftermath of a landing — the second
        // launch, the chain it banks, the letters it feeds or starves — keeps
        // unfolding past 150; 240 post-landing ticks is where the loose-bleed
        // line's shape becomes visible to the commit.
        if (landed && !c.air && !c.grind) { post++; if (post > 240) break }
        if (grindHit) break
    }
    const swing = landHdg === null ? 0 :
        Math.abs(((landHdg - hdg0 + Math.PI * 3) % (2 * Math.PI)) - Math.PI) * 180 / Math.PI
    return {
        bail, grindHit, gap: c.gapDone,
        land: landHdg !== null, vyDown, swing,
        letters: Object.keys(c.letters).length - l0,
        pts: c.score - score0,
        disp: Math.hypot(c.x - sx, c.z - sz),
        ticks, burn,
    }
}

// Honesty of the value law: letters gate the +2500 S-K-A-T-E goal AND the
// +10000 win, so a letter seen in a rollout is worth its marginal share of
// that future — (2500 + 10000)/5 + its own 50 = 2550 — plus the honest
// uncertainty the horizon cannot see (will the crawl-back ever earn it?).
// Slice 31 re-ground 400 → 3000: loosening the bleed made the gap decision
// weigh a deep Revert chain (+2450 bank) against a letter, and at 400 the
// chain won — the searcher dropped letter E for a bigger trick and the run
// could never win. A letter's true share outranks chain variance.
export const LETTER_FUTURE = 3000
// Soft landings cost future ticks (#3941 slice 31): a board that touches down
// rotated away from the direction the rollout started pointing owes the ticks
// it will spend swinging back — at the sim's own air-rotation rate (340°/s =
// 5.67°/tick). Tolerate 30° (normal carving arrives crooked); charge the rest
// at LAND_K pts per owed tick — landing badly breaks chains and pumping, so a
// owed tick costs more than a ridden one (the line earns ~16 pts/tick;
// measured: the seed-7 crash arrived at 172° — 25 owed ticks).
const SPIN_T = 340 / 60
export const SOFT_SWING = 30
const LAND_K = 40
export const landOwe = (r) => (r.land && r.swing > SOFT_SWING ? (r.swing - SOFT_SWING) / SPIN_T : 0)
const owe = landOwe
// Braked beyond the base costs the future it delays (#3941 slice 33): the
// carve is the board's brake (sim CARVE), and slice 33 halved it — steering
// is cheaper now, so the value law must SEE the scrub or the searcher would
// gamble on lines it can suddenly afford. burn = m/s the rollout steered away
// (rollout fact, the sim's own drag units); a candidate may brake up to the
// base line free — the no-trick rider pays that steering too — and owes the
// excess. Price derivation, measured this slice: 2.19 m/s of held carry cut
// the witness clock by 68 ticks (~31 t/m/s), and the line banks ~16 pts/tick
// — a held m/s is worth ~500 pts of future. The horizon already sees part of
// that through pts/disp; the law charges the half it truncates: SCRUB_K 250
// per excess m/s. Soft-owe's shape exactly: a cost the view clips, priced.
export const SCRUB_K = 250
// || 0 keeps facts without a burn (synthetic probes, older call sites) exact.
export const burnOwe = (r, base) => Math.max(0, (r.burn || 0) - (base ? base.burn || 0 : 0))
const value = (r, base) => r.pts + LETTER_FUTURE * r.letters + (r.grindHit ? 120 : 0) +
    1.5 * (r.disp - (base ? base.disp : 0)) - 0.05 * r.ticks - LAND_K * owe(r) -
    SCRUB_K * burnOwe(r, base)
export { value as searchValue }

/** One tick of the thinking bot. `s` is the RAW sim state (this drives and
 *  rolls the real sim), bot from makeSearchBot. */
export function searchPad(s, bot) {
    if (s.phase !== 'play') { bot.sched = null; bot.sc = 0; bot.wasAirLanded = false; return drive(s, bot) }
    if (s.grind || s.stall) { bot.sched = null; bot.sc = 0 }
    if (bot.rc > 0) bot.rc--

    const landedEdge = bot.wasAir && !s.air && !s.grind
    bot.wasAir = s.air
    if (landedEdge) bot.wasAirLanded = true
    if (!s.air) bot.wasAirLanded = s.manualT > 0 && !s.manual ? bot.wasAirLanded : false

    // committed schedule: overlay its words on the live drive
    if (bot.sched && bot.sc < bot.sched.length) {
        const p = drive(s, bot)
        if (!s.grind && !s.stall) {
            const w = unpackIn(bot.sched[bot.sc++])
            p.a = p.a || w.a
            p.b = p.b || w.b
            p.down = p.down || w.down
            steerMerge(p, w)
        }
        if (bot.sc >= bot.sched.length) { bot.sched = null; bot.sc = 0 }
        return p
    }

    const trig = candidates(s, bot)
    if (trig && bot.cool === 0 && bot.rc === 0) {
        bot.nSearch++
        let best = null
        const base = rollout(s, bot, [], trig.hz)
        if (!base.bail) {
            for (const words of trig.cands) {
                const r = rollout(s, bot, words, trig.hz)
                if (r.bail) continue
                if (trig.need === 'gap' && !r.gap) continue
                if (trig.need === 'grind' && !r.grindHit) continue
                const v = value(r, base)
                if (best === null || v > best.v + 1e-9) best = { v, words }
            }
            // Rollout proved the schedule from THIS pre-step state; execute
            // its first word now, not next tick. A one-tick skew between proof
            // and ride silently voided PROVEN AIR when slice 31 loosened the
            // bleed: the rollout popped from z=1.74 and cleared the trench,
            // the live pop a tick lower landed rolled-back short of it
            // (#3941 slice 31 — proof must BE the execution).
            if (best && best.v > value(base, base) + 40) {
                bot.sched = best.words
                bot.sc = 1
                bot.cool = 40
                bot.rc = 0
                bot.nCommit++
                if (trig.kind === 'gap') bot.gDone = true
                if (trig.kind === 'coping') bot.cDone = true
                if (trig.kind === 'rail') bot.rDone = true
                if (bot.sched.length <= 1) bot.sched = null
                const p = drive(s, bot)
                if (!s.grind && !s.stall) {
                    const w = unpackIn(best.words[0])
                    p.a = p.a || w.a
                    p.b = p.b || w.b
                    p.down = p.down || w.down
                    steerMerge(p, w)
                }
                return p
            }
            bot.rc = 4   // nothing worth doing yet — re-think in 4 ticks
        } else {
            bot.rc = 4
        }
    }
    return drive(s, bot)
}
