// BUBBLE BOBBLE — the autopilot pilot. decide(gs, i) reads the pure sim and
// returns one input frame for player i; plan(seed) rolls the REAL sim forward
// and records the script. The attract demo replays this proven run, and
// bobcheck grades it.
//
// Movement rides a graph the harness audits too (graphOf, exported): nodes are
// stand cells (platform rows + the floor), edges are walks, falls,
// drop-throughs and two-row jumps — the same verbs the sim obeys. No ladders:
// the arcade has none, and the levels are generated so the jump chain reaches
// every row.
//
// Tactics, in order: when Baron von Blubba is on screen and the door is open,
// run for it (he phases through walls at 1.3 — faster than any walk — so the
// door is the only answer for a foot player, and a dodge only delays the
// inevitable); hunt floaters (#7315) and the cave boss (#7321) with exact
// predict-and-commit jump-fire; dodge a
// close free enemy by rolling the REAL sim forward; pop a trapped bubble —
// cheap ballistic hops when the geometry is kind, the same real-sim rollout
// when it is not. Pop order is deadline-aware: slack = escape countdown minus
// travel time, reachable bubbles queue by slack, with Blubba on screen it is
// nearest-first rush. Death is a ranking, never a veto: when every direction
// dies the pilot takes the one that survives longest instead of standing in
// the killer's path. Then loot (letters and lightning first, lightning-only
// once the HURRY UP warning is out), the door, and the nearest free enemy.

import { makeGame, step, clone, CFG } from './sim.js'
import { CELL, COLS, W, H, FIELD_Y0, FLOOR_ROW, isBossLevel } from './levels.js'

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const platTop = (row) => FIELD_Y0 + row * CELL
const stand = (lv, r, c) => c >= 0 && c < COLS && (r === FLOOR_ROW || lv.platforms.some((p) => p.row === r && c >= p.c0 && c <= p.c1))
const rowFeet = (y) => Math.round((y - FIELD_Y0) / CELL)
// Floaters sweep ±29 px around their spawn (the sine drift in sim.js is an
// integral, so the band is bounded): the way to hunt one is the nearest
// STANDABLE row its sweep passes through, not its current row — rowFeet(e.y)
// points at open air most of the time, and the pilot then waits on the floor
// trapping the floater only when a lucky sweep phase bottoms out inside the
// trap band (the L4 pulppul wall, #7288: 0 of 7 attempts cleared under a
// fairer budget, where the old budget's luckier dice passed the pin).
const floatRow = (lv, y) => {
    let best = FLOOR_ROW
    let bestD = Infinity
    for (let r = 1; r <= FLOOR_ROW; r++) {
        let any = false
        for (let c = 0; c < COLS; c++) if (stand(lv, r, c)) { any = true; break }
        if (!any) continue
        const d = Math.abs(platTop(r) - 8 - y)
        if (d < bestD) { bestD = d; best = r }
    }
    return best
}

// ---- the floater jump-fire hunt (#7315) ------------------------------------
// A pulppul whose sweep band sits above every standable row cannot be trapped
// from the ground: the engage fire branch needs |dy| < 14, and the sweep
// bottoms ~27 px above the pilot's row in cave 5. The old answer was to walk
// the row under it and wait for a lucky phase — #7315 measured that stall as
// the mortal ceiling: 9/9 deaths how=blubba with 1-2 enemies left and a
// pulppul nearest, on caves 4-6 (the budget-law pin only passed because its
// "99" lives clamp to maxLives at the first 1UP and retries eventually rolled
// a lucky phase). But the sweep is a pure sine recursion of the cave clock +
// phase (sim.js updateEnemies, #7395 — levelT, so every entry presents the
// same sweep) — player-independent — so it is not a model, it is
// THE TRUTH: predict it exactly, jump so a flight tick puts the floater in
// the fire band, and fire when the trap closes. Every geometry below is
// replicated from sim.js: the jump arc (vy = jumpV on the jump tick, gravity
// after; apex 46.2 px at ~20 t), the bubble (r 5 → max at bubbleGrow, trap
// needs r >= max*0.6, flies bubbleV, wall bounces damped ×0.5), enemyTouch
// (|dx| < r+7, |dy| < 14), and the contact-kill band (|dx| < 14, |dy| < 13)
// the maneuver must never enter. Water is out of scope (in-water fires get
// vy -0.8 and damped jumps — different geometry; water caves sit far below
// the measured ceiling).
const HALF = CELL / 2

// Floater positions for the next `ticks` ticks: index i = position at the end
// of tick tick0+i (i=0 is the current position, end of tick tick0-1). Replicates
// sim.js's float branch exactly — period, amplitude, angry variant, clamps.
// tick0 is the CAVE clock (gs.levelT, #7395), so the prediction matches the
// sweep the sim will actually ride on every entry.
// The angry variant is per-tick (#7335): the rage burst ends at angryUntil
// and the sweep reverts to the calm period on the same tick the sim's calm
// check flips e.angry off, so the hunt predicts the boundary exactly.
function floatPath(e, tick0, ticks) {
    const pts = [{ x: e.x, y: e.y }]
    let x = e.x, y = e.y
    for (let k = 1; k <= ticks; k++) {
        const t = tick0 + k
        const ang = e.angry && (!e.angryUntil || t < e.angryUntil)
        const px = ang ? 46 : 64, ax = ang ? 1.3 : 0.75
        const py = ang ? 30 : 52, ay = ang ? 0.85 : 0.55
        x += Math.cos((t + e.phase) / px) * ax
        y += Math.sin((t + e.phase) / py) * ay
        if (x < HALF) x = HALF
        if (x > W - HALF) x = W - HALF
        y = clamp(y, FIELD_Y0 + 12, H - 12)
        pts.push({ x, y })
    }
    return pts
}

// The pilot's y per tick from now: index 0 = the y decide() sees; a grounded
// pilot's plan includes the jump itself (tick 1 = the jump tick). Replicates
// updatePlayer's order: vy += gravity, y += vy; the jump sets vy = jumpV.
function huntArc(p, ticks) {
    const arc = [p.y]
    let v = p.onGround ? 0 : (p.vy || 0)
    let y = p.y
    for (let k = 1; k <= ticks; k++) {
        v = p.onGround && k === 1 ? CFG.jumpV : Math.min(CFG.terminal, v + CFG.gravity)
        y += v
        arc.push(y)
    }
    return arc
}

// ---- the boss hunt (#7321) -------------------------------------------------
// The cave boss takes DIRECT bubble contact (hitBoss: |dx| < 18+r, |dy| < 18,
// hp 3 -> 0, no trap, no pop) — and its motion is a pure recursion of its own
// diveT, player-independent like the floater sweep: y bobs sin(diveT/47)*30
// around row 3 with a +60 dip while sin(diveT/131) > 0.8, following the target
// at bossDiveSpd 1.8; x tracks the pilot's column at 0.9 (sim.js updateEnemies).
// So the hunt predicts the dive exactly and commits the same jump-fire the
// floater hunt uses — plus a stand fire for the dip windows, where the boss
// comes to the pilot's row instead of the other way round. The boss's contact
// band is WIDER than a floater's (hitR 16 + 6 = 22, vs 14): the safety scan
// uses it, and the commit gate gives every other free enemy the same
// full-flight treatment #7315 gave the floater hunt.
function bossPath(boss, ticks, targetX) {
    const pts = [{ x: boss.x, y: boss.y }]
    let x = boss.x, y = boss.y
    for (let k = 1; k <= ticks; k++) {
        const diveT = boss.diveT + k
        x += clamp(targetX - x, -1, 1) * 0.9
        const ty = platTop(3) - 8 + Math.sin(diveT / 47) * 30 + (Math.sin(diveT / 131) > 0.8 ? 60 : 0)
        y += clamp(ty - y, -CFG.bossDiveSpd, CFG.bossDiveSpd)
        x = clamp(x, 20, W - 20)
        pts.push({ x, y })
    }
    return pts
}

// Plan a direct hit on the boss from the pilot's current state. Returns
// { jump, fireIn, dir, hitIn } — same shape as huntPlan (jump: grounded, jump
// NOW; fireIn: ticks to the fire input; dir: the fire direction). The scan is
// exact like the hunt's: the fire is only chosen when the simulated bubble
// (growth, flight, wall bounces) meets the simulated boss inside the hit
// window, and no flight tick enters the boss's contact band. Two shapes:
// A) the jump-fire (apex ~46 px up — the bob zone), B) the stand fire (flat,
//    the dip windows — f starts at the fire cooldown). null = nothing closes
//    from here; the caller falls through (tactic 2's dodge owns a closing
//    boss — survival first, as everywhere).
function bossPlan(gs, p, boss) {
    if (gs.lv.water && p.inWater) return null
    const grounded = p.onGround
    // the sim's boss tracks players[0].x (W/2 when that pilot is dead); the
    // committed pilot holds the column (the 1.1 px fire-tick drift is modeled
    // on the pilot side of the contact scan, as in huntPlan)
    const t0 = gs.players[0] && gs.players[0].deadT === 0 ? gs.players[0].x : W / 2
    const targetX = grounded ? p.x : t0
    const path = bossPath(boss, 170, targetX)
    // shape A: the jump-fire, the #7315 pattern verbatim (grounded: fMin 8 —
    // the arc needs the climb; airborne: re-derivation at the top of the
    // current arc, fireIn 0 = fire this tick). Early fires at cool > 0 are
    // no-ops that self-heal by re-derivation, as in the hunt.
    const arc = huntArc(p, 56)
    let land = arc.length - 1
    for (let k = 2; k < arc.length; k++) if (arc[k] >= p.y) { land = k; break }
    for (let f = grounded ? 8 : 0; f <= 38; f++) {
        if (grounded ? arc[f + 1] > p.y - 6 : arc[f + 1] > p.y + 2) continue
        const dir = Math.sign(path[f + 1].x - p.x)
        if (dir === 0) continue
        const hit = bossHitTick(path, p, arc, f, dir)
        if (hit < 0) continue
        // safety runs to the LANDING, not the hit (#7335): after the bubble
        // lands its hit the pilot is still airborne at the apex while the
        // boss's bob/dip keeps coming down — the pre-burst commits gambled
        // that window and the burst's longer floater phase ended with the
        // pilot low, where the dip collected them post-hit (8 deaths, 6
        // hits, no kill). The flight is the commitment; land is its end.
        if (!bossSafe(path, arc, p, f, dir, land)) continue
        return { jump: grounded, fireIn: f, dir, hitIn: hit }
    }
    // shape B: the stand fire — flat arc, the dip windows, where the boss
    // comes to the pilot's row instead of the other way round. The fire
    // input is a no-op while cool > 0 (the sim decrements before the fire
    // check), so the scan starts at the cooldown; the safety scan runs to the
    // hit (a standing pilot has no landing to hide behind — the dodge owns
    // the boss after the bubble is spent).
    if (grounded) {
        const cool = Math.max(0, Math.ceil(p.cool || 0))
        const flat = new Array(57).fill(p.y)
        for (let f = cool; f <= 10; f++) {
            const dir = Math.sign(path[f + 1].x - p.x)
            if (dir === 0) continue
            const hit = bossHitTick(path, p, flat, f, dir)
            if (hit < 0) continue
            if (!bossSafe(path, flat, p, f, dir, hit)) continue
            return { jump: false, fireIn: f, dir, hitIn: hit }
        }
    }
    return null
}

// The simulated bubble's first hit tick on the boss (f+m reads path[f+m] —
// the hunt's proven indexing), or -1. Bubble: spawn (p.x + dir*11.1, arc-2),
// vx = dir*bubbleV, r 5 -> max, wall bounces damped ×0.5; the hit window is
// the sim's boss branch: |dx| < 18+r && |dy| < 18.
function bossHitTick(path, p, arc, f, dir) {
    const by = arc[f + 1] - 2
    let bx = p.x + dir * 11.1
    let vx = dir * CFG.bubbleV
    let r = 5
    for (let m = 1; m <= 20; m++) {
        r = Math.min(CFG.bubbleMax, r + CFG.bubbleGrow)
        bx += vx
        if (bx < r + HALF) { bx = r + HALF; if (vx < 0) vx = -vx * 0.5 }
        if (bx > W - r - HALF) { bx = W - r - HALF; if (vx > 0) vx = -vx * 0.5 }
        const pt = path[f + m]
        if (Math.abs(pt.x - bx) < 18 + r && Math.abs(pt.y - by) < 18) return f + m
    }
    return -1
}

// Contact safety for a boss commitment: the boss (band |dx| < 22, |dy| < 13 —
// hitR 16 + 6, wider than a floater's 14) vs the pilot on every vulnerable
// tick up to tMax; the 1.1 px fire-tick drift is modeled as in huntPlan.
function bossSafe(path, arc, p, f, dir, tMax) {
    for (let t = 0; t <= tMax; t++) {
        const px = p.x + (t >= f ? dir * 1.1 : 0)
        if (Math.abs(path[t + 1].x - px) < 22 && Math.abs(path[t + 1].y - arc[t + 1]) < 13) return false
    }
    return true
}

// The dip is coming for the pilot's row (#7335): the boss's +60 dip loads
// while sin(diveT/131) > 0.8 and its dive is a pure recursion of diveT —
// bossPath predicts it exactly. True when, within the horizon, the tracked
// path enters the pilot's contact band (13 + a 7 px lag margin) WHILE the
// dip is loaded. The bob never trips this: its range tops out ~20 px above
// the swept rows and the dip gate is off between windows. The 1c commits own
// the window when a shot closes from here — this is the fall-through case,
// where nothing closes and the row is swept anyway (the 1806 death: the
// dodge jumped INTO a dip 15 px out, every route dead — the boss descends at
// 1.8, faster than any walk, and the column track keeps it overhead, so the
// only honest answer to a loaded dip is OFF the row).
function dipComing(gs, p, boss, horizon = 50) {
    const path = bossPath(boss, horizon, p.x)
    for (let t = 1; t < path.length; t++) {
        if (Math.sin((boss.diveT + t) / 131) <= 0.8) continue
        if (Math.abs(path[t].y - p.y) < 20 && Math.abs(path[t].x - p.x) < 26) return true
    }
    return false
}

// The boss owns the air above a jump (#7335): dipComing checks the row the
// pilot STANDS on, but the pop-climb and the reposition climb rise INTO the
// boss's zone — the 1868 death was a pop climb from row 12 whose first hop
// (apex 156) met a loaded dip at 146, |dy|=10, the boss tracking the column
// the whole way up; the 2122 death was a row-8 climb whose apex 92 met the
// BOB at 84. True when, within the flight, the tracked path enters the jump's
// apex contact band — dip OR bob. Per row this is exactly the motion that
// reaches: rows 10-12 apex below the bob's floor (dip-only), row 8 apex inside
// the bob's band (both). The band carries the 13 px contact radius plus a 3 px
// margin; the apex is where a rising pilot is highest and a descending boss
// is lowest — the meeting point.
function bossJumpThreat(gs, p, boss, horizon = 46) {
    if (!p.onGround) return false
    const apex = p.y - 44 // jumpV -4.4, gravity 0.22 -> 44 px of rise
    const path = bossPath(boss, horizon, p.x)
    for (let t = 1; t < path.length; t++) {
        if (Math.abs(path[t].y - apex) < 16 && Math.abs(path[t].x - p.x) < 30) return true
    }
    return false
}

// #7607 stage 3: THE CLIMB'S FLIGHT WINDOW, priced where the commit is chosen.
// 6a's max-clearance projection reads the LANDING — the walker at tick+48 vs the
// landing cell — but the jump that GETS there crosses the row's contact band
// (~21 t of arc above takeoff, |dy|<13), and a walker sitting on the pilot's
// column at a band-crossing tick kills IN FLIGHT, long before the landing
// projection runs. That is the attempt-6 residual to the letter: a row-10
// zenchan caught the apex at dx=0.65, dy=12.2 while the tick+48 clearance had
// already called the cell safe (and the same blind spot wears the deaths 1-5
// costume — a row 12->10 commit whose mid-air drift flip met the row's zenchan).
// So before 6a commits a cell, price the flight: project the EXACT jump arc with
// the drift toward the hop and reject any flight whose rising arc enters a
// walker's band while that walker is within contact reach (|dx|<18 = the 14 px
// band plus slack; the same patrol speeds the drop-guard uses). It is a RANKING,
// not a veto — 6a picks another cell, or waits the patrol out, instead of jumping
// into the band. Grounded only: the airborne leg is #7395's commitment.
function climbFlightThreat(gs, p, cx, margin = 18) {
    if (!p.onGround) return false
    // Stall breaker — the filter is a PRICE, never a veto (#7607's own law). A
    // walker's band window is ~21 t of a continuous patrol, so on a deep cave
    // whose every row is walked the filter can reject EVERY commit cell and the
    // pilot holds silent (measured: the L22 blubba wall, 7209 t — past the
    // ten-price bound). Once the cave clock says waiting has already failed
    // (silent four prices), the filter yields and 6a commits the priced-risk
    // cell: a held pilot at zero budget is a death row, and the jump is the
    // arcade's answer. Four prices keeps the filter live across the 2214 t
    // residual window it retires, and caps the hold an order below the bound.
    if (gs.levelT - gs.progressT >= CFG.stallTicks * 4) return false
    const arc = huntArc(p, 40)
    const driftSpd = p.power === 'green' ? CFG.fastSpd : CFG.walkSpd
    const drift = Math.sign(cx - p.x) * driftSpd
    for (const w of gs.enemies) {
        if (w.state !== 'walk') continue // floaters/boss/trap/dead own no patrol band
        // Only rows ABOVE the takeoff are in the flight path. A same-row walker
        // (w.y ≈ p.y) is still inside the band for the arc's first ~3 ticks, but
        // the pilot is jumping AWAY from it and walkers are pinned to their span
        // row — pricing it only stalls (measured: the L3 blubba wall). Below-row
        // walkers are the falling band's (#7138), not the climb's.
        if (w.y >= p.y - 13) continue
        let sp = w.baby ? CFG.babySpd : w.kind === 'tongling' ? 1.0 : w.kind === 'monsta' && w.hot ? CFG.monstaSpd : 0.55
        if (w.snail) sp = 0.3
        sp *= w.angry ? CFG.angryMul : 1
        // The projection WALKS the patrol, not a ray (#7607 stage 8). Two
        // sim laws the ray missed, both of which fire only on climb ticks:
        // the tongling's CHARGE (sim: |dy|<10 and facing → max(sp, 1.7·mul))
        // — the linear ray read the apex leg clear and the charge took it
        // (iso t=402, the census wall's last costume) — and the span bounce,
        // which brings a walker that projects past its end back into the
        // lane instead of letting the ray walk it into empty air.
        const mul = w.angry ? CFG.angryMul : 1
        const lo = w.span ? w.span.c0 * CELL + HALF : -1e9
        const hi = w.span ? w.span.c1 * CELL + HALF : 1e9
        let wx = w.x, wdir = w.dir
        for (let k = 1; k < arc.length; k++) {
            if (arc[k] >= p.y) break // back at/below takeoff: the flight is done
            let step = sp
            if (w.kind === 'tongling' && !w.snail && Math.abs(arc[k] - w.y) < 10 &&
                Math.sign(p.x + drift * k - wx) === wdir) step = Math.max(sp, 1.7 * mul)
            wx += wdir * step
            if (wx <= lo) { wx = lo; wdir = 1 }
            else if (wx >= hi) { wx = hi; wdir = -1 }
            if (Math.abs(arc[k] - w.y) >= 13) continue // not in this walker's band
            // The caller prices its own band: 6a's ranking keeps the 18 px
            // slack (#7607), the ceiling-climb veto (#8614) uses the sim's
            // contact band — a false fire only delegates the tick, but the
            // slack-band rejects were the L22 perturbation's cost.
            if (Math.abs(p.x + drift * k - wx) < margin) return true
        }
    }
    // FLOATERS OWN A SWEEP, NOT A BAND (#8651). The walker scan above is blind
    // to every state !== 'walk' family — and the measured L26 wall walked
    // straight into that blind spot: a pulppul descending its exact sine over
    // the climb's takeoff column (153,146, dy -54) while the ceiling-climb
    // steer committed LU through it (six byte-identical pulppul@439 deaths,
    // the run's whole L26 family). A floater has no patrol band, but it has
    // an exact predicted path — the same sweep 1b's hunt (#7315) and the
    // pop-jump's flight (#7395) already price. Scan it over the hop's arc on
    // the sim's own contact bands (the caller's margin, dy 13), with the
    // leg's drift convention: threatened, the climb falls through to the
    // rollout, which steps the REAL sim and prices the jump as the death it
    // is. The stall breaker above owns the wait — four silent prices and the
    // filter yields, as always: a price, never a veto.
    for (const e of gs.enemies) {
        if (e.state !== 'float') continue
        const ep = floatPath(e, gs.levelT, arc.length)
        for (let k = 1; k < arc.length; k++) {
            if (arc[k] >= p.y) break // back at/below takeoff: the flight is done
            if (Math.abs(ep[k].x - (p.x + drift * k)) < margin
                && Math.abs(ep[k].y - arc[k]) < 13) return true
        }
    }
    return false
}

// Plan a jump-fire trap for floater `e` from the pilot's current state.
// Returns { jump, fireIn, dir } — jump: grounded, jump NOW (the fire lands
// fireIn ticks later); fireIn: ticks from now to the fire input (airborne
// re-derivation: 0 = fire this tick); dir: the fire direction. null = no trap
// closes from here — the caller falls through to the old tactics. The scan is
// exact, not heuristic: the fire is only chosen when the simulated bubble
// (with the sim's growth, flight and wall bounces) traps the simulated
// floater, no flight tick enters the contact band, and the pilot is still
// airborne at the fire tick. The trap must also be POPPABLE (#7315's second
// measurement): a trapped bubble rides up at floatV and leaves the jump-pop
// band (apex ±13) in ~(y-77)/0.42 ticks — 26 from an apex-height trap — so
// the fire only commits when the trap closes within 15 ticks (the pilot is
// still near the apex, the bubble has flown ≤ 24px) and within 40px of him
// (tactic 3's jump-toward-it contact closes that in ~15). A far trap rises
// out of reach and escapes ANGRY — the first cut of this hunt fired from 200px
// out and turned every clear into an escape cascade (54 escapes, deaths to the
// angry families it created).
function huntPlan(gs, p, e, idx, prove = true) {
    if (gs.lv.water && p.inWater) return null
    const grounded = p.onGround
    const path = floatPath(e, gs.levelT, 170)
    const arc = huntArc(p, 56)
    // the landing tick: the first one back at/below the start height — the
    // pilot is exposed to the sweep until then, protected after it
    let land = arc.length - 1
    for (let k = 2; k < arc.length; k++) if (arc[k] >= p.y) { land = k; break }
    const fMin = grounded ? 8 : 0
    const fMax = 38
    for (let f = fMin; f <= fMax; f++) {
        // airborne at the fire tick: grounded fires near the apex (>= 6 px
        // above the row); an airborne re-derivation fires at/near the top of
        // the current arc (never sinking more than 2 px — a late fire would
        // land first or sit below every band the sweep uses)
        if (grounded ? arc[f + 1] > p.y - 6 : arc[f + 1] > p.y + 2) continue
        const dir = Math.sign(path[f + 1].x - p.x)
        if (dir === 0) continue
        // the trap: bubble from (p.x + dir*11.1, arc[f+1] - 2) — the fire
        // tick's drift plus the sim's +10 offset — flying at bubbleV, growing,
        // wall-bouncing damped; trap needs r >= max*0.6 and enemyTouch. The
        // check at tick f+m reads the floater at path[f+m] (updateBubbles runs
        // before updateEnemies: the bubble meets last tick's floater position).
        const by = arc[f + 1] - 2
        let bx = p.x + dir * 11.1
        let vx = dir * CFG.bubbleV
        let r = 5
        let trapped = -1
        for (let m = 1; m <= 15; m++) {
            r = Math.min(CFG.bubbleMax, r + CFG.bubbleGrow)
            bx += vx
            if (bx < r + HALF) { bx = r + HALF; if (vx < 0) vx = -vx * 0.5 }
            if (bx > W - r - HALF) { bx = W - r - HALF; if (vx > 0) vx = -vx * 0.5 }
            const pt = path[f + m]
            if (r >= CFG.bubbleMax * 0.6 && Math.abs(pt.x - bx) < r + 7 && Math.abs(pt.y - by) < 14) { trapped = f + m; break }
        }
        if (trapped < 0) continue
        // poppable: the trap closes near the pilot, who is still airborne near
        // the apex when it does (a bubble 40px+ away rises out of the jump-pop
        // band before tactic 3's jump-toward-it contact can reach it)
        if (Math.abs(path[trapped].x - p.x) > 40) continue
        // contact safety on every vulnerable tick: the target floater (after
        // its move) vs the pilot — |dx| < 14 && |dy| < 13 kills — up to the
        // trap tick (after which the floater is harmless) or the landing,
        // whichever comes first. The fire tick's input drifts the pilot 1.1 px
        // toward the floater; model it.
        let unsafe = false
        const tMax = Math.min(trapped, land)
        for (let t = 0; t <= tMax; t++) {
            const px = p.x + (t >= f ? dir * 1.1 : 0)
            if (Math.abs(path[t + 1].x - px) < 14 && Math.abs(path[t + 1].y - arc[t + 1]) < 13) { unsafe = true; break }
        }
        if (unsafe) continue
        const plan = { jump: grounded, fireIn: f, dir, trapIn: trapped }
        // THE POP-PROOF GATE (#7607 stage 8, the L20 wall): the gates above
        // prove the trap CLOSES near the pilot — never that tactic 3 can LAND
        // the pop. The trapped bubble rises at floatV and sine-drifts while
        // the pilot lands (~30t); by then it can have left branch A's window
        // (dy -48..-8) or reachX, and a cave with no climb row (L20: the top
        // platform is row 5, the ceiling bubble at y34 opens no jump window on
        // any cell) escapes BY DESIGN — the census measured 7 byte-identical
        // boss deaths at lt=1492: both pulppuls trapped then escaped
        // (638→938, 1177→1477), the pop never landed in the 300t window, and
        // the angry families ended the run. So the gate rolls the REAL sim
        // from this fire input — trap, land, pop-or-escape — and the hunt only
        // fires a trap tactic 3's own geometry lands. Unproven means
        // uncommitted: the plan re-derives every tick, so the jump fires on
        // the first phase whose trap IS poppable, and the escape cascade that
        // fed the angry families never starts.
        // The proof enforces on BOSS levels only: there the escaped angry
        // families feed the boss fight (L20's death was boss contact at
        // lt=1492 after both pulppuls trapped-then-escaped walled), so a
        // demonstrably unlandable pop must never commit. Non-boss caves keep
        // the baseline behavior — their census wins ride the re-trap roulette
        // (the trap escapes, the phase re-presents, the re-trap pops: the L3
        // win at lt=4014 and the L6 clears are exactly that shape), and a
        // wall refusal there starves the held pilot instead (measured: the
        // wall gate on every level stalled L6 at 4 traps/4 pops and the run
        // died to Blubba at 6577t — 6145 wall refusals on the held pulppul).
        if (prove && isBossLevel(gs.level) && !popProof(gs, p, idx, plan, e.id)) continue
        return plan
    }
    return null
}

// The pop-proof rollout: phase 1 plays the committed hunt on the real sim with
// the commit's OWN fire timing — jump at tick 0 (the grounded commit), hold the
// arc, then the same in-air re-derivation decide plays every tick (cheap gates
// only, prove=false: no nested rollouts), firing on the tick it says
// fireIn === 0 with its direction (the 1.1 px fire-tick drift the contact scan
// models). A proof computed at a fire tick the commit never plays proves
// nothing — the pop windows are px-tight and the sweep is a sine: ±2 ticks of
// fire drift moved the trap out of every window the real fire would have
// landed (the census's L6 stall: the held pilot's pulppul traps were all
// refused on a rollout whose fire tick was never the one played). Phase 2 then
// asks the one question the cheap gates never did: is this trap's pop
// DEMONSTRABLY unlandable? The script runs tactic 3's ballistic branches
// (contact pops with no input; the jump window — grounded, dy -48..-8 — jumps
// at it, the climb's own 44+reach drift law closing the horizontal gap;
// same-level walks in), and the answer is the sim's. A pop removes the enemy:
// true. The wall — the bubble clamped at the ceiling and tactic 3's own climb
// scan finding NO cell whose jump window opens on it (L20: the top platform is
// row 5, rows 3-4 empty, the y34 bubble opens nothing) — refuses the fire:
// false. Everything else the minimal script fails to pop is tactic 3's
// business, not a refusal: the climb walk, the re-trap and the phase drift it
// owns all land pops this script cannot see (the census's L3 win rode exactly
// that path — two escapes, a re-trap, a pop at lt=4014), so an escape WITHOUT
// the wall shown allows the commit. The budget is the escape clock plus the
// flight.
function popProof(gs, p, idx, plan, eId) {
    const c = clone(gs)
    const roll = (cand) => c.players.map((_, i2) => (i2 === idx ? cand : null))
    // phase 1 — the committed hunt, on the commit's own timing
    const maxK = plan.fireIn + 56
    let fired = false
    for (let k = 0; k <= maxK && !fired; k++) {
        let cand = null
        if (k === 0 && plan.jump) cand = { ...INP(), up: true }
        else {
            const cpk = c.players[idx]
            if (cpk && !cpk.onGround) {
                const eCur = c.enemies.find((x) => x.id === eId)
                if (eCur) {
                    const re = huntPlan(c, cpk, eCur, idx, false)
                    if (re && re.fireIn === 0) {
                        cand = { ...INP(), fire: true }
                        if (re.dir > 0) cand.right = true
                        else if (re.dir < 0) cand.left = true
                    }
                }
            }
        }
        step(c, roll(cand))
        if (cand && cand.fire) fired = true
        const cp = c.players[idx]
        if (!cp || cp.deadT > 0 || c.end) return false
    }
    if (!fired) return false // the re-derivation never found the fire — refuse
    let wall = false
    const budget = CFG.escapeTicks + 45
    for (let k = 0; k < budget; k++) {
        let cand = null
        const cp = c.players[idx]
        if (!cp || cp.deadT > 0 || c.end) return false
        const e2 = c.enemies.find((x) => x.id === eId)
        if (!e2) return true // popped — the roster lost it
        if (e2.state === 'trap') {
            const bb = c.bubbles.find((b) => b.trapped === eId)
            if (!bb || bb.dead) return false
            const dx = bb.x - cp.x
            const dy = bb.y - cp.y
            const reachX = bb.r + CFG.popR - 4
            if (Math.abs(dx) < reachX && Math.abs(dy) < 13) {
                // contact band — the sim pops on touch, no input needed
            } else if (cp.onGround && dy < -8 && dy >= -48 && Math.abs(dx) <= 44 + reachX) {
                cand = { ...INP(), up: true }
                if (dx > 4) cand.right = true
                else if (dx < -4) cand.left = true
            } else if (Math.abs(dy) < 13 && Math.abs(dx) <= 26) {
                cand = { ...INP() }
                if (dx > 0) cand.right = true
                else if (dx < -4) cand.left = true
            }
            // the wall: clamped at the ceiling, tactic 3's own climb scan
            // (branch C's law — a stand cell whose jump window opens on the
            // bubble, the 44+reach drift limit) finds nothing. The bubble
            // waits at the ceiling for a climb that does not exist; the
            // escape that follows is by design, and the fire must not feed it.
            if (bb.y <= FIELD_Y0 + 19 && !climbCell(c, cp, bb)) wall = true
        } else if (e2.angry) {
            return !wall // escaped: the wall refuses, anything else allows
        }
        // else: the bubble is still in flight — wait for the trap
        step(c, roll(cand))
    }
    return !wall
}

// Tactic 3 branch C's own scan, on the rollout's state: a stand cell whose
// jump window opens on the bubble (w = b.y - (platTop(r)-8) in [-48,-8]) and
// whose column the jump drift can close (|dx| <= 44+reach). Null = the climb
// has no landing — the wall.
function climbCell(c, cp, bb) {
    const reach = bb.r + CFG.popR - 4
    for (let r = 1; r <= FLOOR_ROW; r++) {
        const w = bb.y - (platTop(r) - 8)
        if (w < -48 || w > -8) continue
        for (let col = 0; col < COLS; col++) {
            if (!stand(c.lv, r, col)) continue
            if (Math.abs(col * CELL + 8 - bb.x) > 44 + reach) continue
            return { r, col }
        }
    }
    return null
}

// THE CLIMB SEARCH, FACTORED (#8253 seam 6). The nearest stand cell whose
// jump window opens on the bubble (w = b.y - (platTop(r)-8) in [-48,-8]),
// whose column the jump drift can close (|c*CELL+8-b.x| <= 44+reach), and
// whose cell a live BFS path reaches from (pr,pc). Same gates the C branch
// ran inline; null = the climb has no landing — the wall, or the bubble
// above EVERY window (aboveEveryWindow's domain: seam 5 owns those).
function climbTarget(gs, pr, pc, b) {
    const reach = b.r + CFG.popR - 4
    let climb = null
    for (let r = 1; r <= FLOOR_ROW; r++) {
        const w = b.y - (platTop(r) - 8) // dy a jump from this row opens with
        if (w < -48 || w > -8) continue
        for (let c = 0; c < COLS; c++) {
            if (!stand(gs.lv, r, c)) continue
            if (Math.abs(c * CELL + 8 - b.x) > 44 + reach) continue // jump drift cannot close it
            const path = bfsPath(gs, pr, pc, r, c)
            if (!path) continue
            if (!climb || path.length < climb.len) climb = { r, c, len: path.length }
        }
    }
    return climb
}

// THE DOOM PREDICATE (#8253). The bubble has risen above EVERY stand row's
// reach — w = b.y - (platTop(r)-8) < -58 for every row with stand cells.
// The margin is the MEASURED true reach, not the conservative climb window's
// -48: a grounded jump rises 44px (jumpV 4.4² / 2·gravity 0.22) and pop
// contact opens at |dy|<13 (sim.js:446), so a row pops anything up to
// w = -57; -58 is that reach with 1px of integration slack. The climb
// window's -48 is WRONG here because it dooms bubbles a row can still pop —
// measured L3: the trapped pulppul rides at w = -49 off row 7 (L21's at
// w = -54 off row 5), both genuinely poppable, and a -48 margin rewrote L3
// (clear 4044 → 2907). A grounded pilot's own-row window IS its dy band
// (landing pins p.y = platTop(r)-8), and the bubble only rises (floatV)
// until the ceiling, so once true, true forever: no climb, no repositioning,
// no jump opens the pop again. Distinct from climbCell's null, which also
// covers "a window is open but no stand column is in BFS reach" — there,
// repositioning can still pop, and the rollout keeps owning the tick.
function aboveEveryWindow(lv, bb) {
    for (let r = 1; r <= FLOOR_ROW; r++) {
        if (bb.y - (platTop(r) - 8) < -58) continue // above this row's reach
        for (let col = 0; col < COLS; col++) {
            if (stand(lv, r, col)) return false // a stand row still opens (or sits below)
        }
    }
    return true
}

export function graphOf(lv) {
    if (lv._g) return lv._g
    const edges = new Map()
    const add = (a, b) => {
        if (!edges.has(a)) edges.set(a, new Set())
        edges.get(a).add(b)
    }
    const key = (r, c) => r * 100 + c
    for (let r = 1; r <= FLOOR_ROW; r++) {
        for (let c = 0; c < COLS; c++) {
            if (!stand(lv, r, c)) continue
            if (stand(lv, r, c + 1)) { add(key(r, c), key(r, c + 1)); add(key(r, c + 1), key(r, c)) }
            // falls are ONE-WAY: down to the first stand cell below. The
            // reverse edge used to exist, and BFS read it as a climb — a
            // four-row "jump" the pilot cannot make (apex is 44px, rows are
            // 16px): the door run looped jump-fall-jump under the door for
            // 4000 ticks until Blubba collected. Up is jump edges only.
            for (let r2 = r + 1; r2 <= FLOOR_ROW; r2++) {
                if (stand(lv, r2, c)) { add(key(r, c), key(r2, c)); break }
            }
            for (const dr of [-1, -2]) {
                for (let dc = -2; dc <= 2; dc++) {
                    const r2 = r + dr, c2 = c + dc
                    if (r2 >= 1 && stand(lv, r2, c2)) add(key(r, c), key(r2, c2))
                }
            }
        }
    }
    lv._g = { edges, key }
    return lv._g
}

function bfsPath(gs, sr, sc, tr, tc) {
    const { edges, key } = graphOf(gs.lv)
    let start = key(sr, sc)
    if (!edges.has(start)) {
        // mid-air: the current row is not a stand cell. Snap to the cell we
        // land on below — the jump already in flight must keep its planned
        // leg, or the held direction drops and a two-column drift never lands
        // (the door-run stall: bounce under the door at apex-20px forever)
        for (let r = sr + 1; r <= FLOOR_ROW; r++) {
            if (edges.has(key(r, sc))) { start = key(r, sc); break }
        }
    }
    const goal = key(tr, tc)
    if (!edges.has(start) || !edges.has(goal)) return null
    const prev = new Map([[start, null]])
    const q = [start]
    while (q.length) {
        const k = q.shift()
        if (k === goal) {
            const path = []
            let x = k
            while (x !== null && x !== start) { path.unshift(x); x = prev.get(x) }
            return path
        }
        for (const n of edges.get(k) || []) if (!prev.has(n)) { prev.set(n, k); q.push(n) }
    }
    return null
}

// THE SAME-ROW WALK (#8253), fall-first only (the caller gates it). A same-row
// goal reached by the full graph's fall-jump shortcut is walked instead: the
// hop-count BFS found a 3-node fall-jump route (row 8 → row 12 → row 10 →
// goal) for a 4-hop walk along an unbroken row 8, and the steer's vertical
// leg read the first node as a drop — measured L24 t=600: the pilot left his
// OWN row (the fire row, bubble in flight toward the floater he was trapping)
// to chase a floater five columns left on the same row, dropped to row 12,
// and the climb back cost the ~60 ticks the pop window did not have — the
// death family's opening move. The row-restricted BFS (walk edges only, the
// same stand() test graphOf's walk edges use) answers the unbroken case; a
// gapped row (goal across a hole) answers null and the full graph takes the
// wheel, where the fall-jump IS the only route — the ladder keeps its
// shortcut, the walk stops borrowing it. Jump-first routes are NOT overridden
// (the always-on form broke L3's shelf hop at t=865, measured: the trap chase
// lost its pop and the level died x4). The law speaks ONLY from a true stand
// cell: a platform-edge start (pc one column past the span, the sim's ±2
// landing tolerance keeping the pilot grounded on a cell the grid calls
// floorless) answered a row walk the feet cannot honour — measured: raw L2's
// fire at (7,8), one column short of the r7:c9-13 span, overrode the graph's
// snap-down and died the level (census L3 C4224→game-over). There the full
// graph's drop IS the priced truth.
function bfsPathRow(lv, r, pc, tc) {
    if (!stand(lv, r, pc)) return null
    if (pc === tc) return []
    const start = r * 100 + pc, goal = r * 100 + tc
    const prev = new Map([[start, null]])
    const q = [start]
    while (q.length) {
        const k = q.shift()
        if (k === goal) {
            const path = []
            let x = k
            while (x !== null && x !== start) { path.unshift(x); x = prev.get(x) }
            return path
        }
        for (const nc of [(k % 100) + 1, (k % 100) - 1]) {
            if (nc < 0 || nc >= COLS) continue
            const n = r * 100 + nc
            if (prev.has(n) || !stand(lv, r, nc)) continue
            prev.set(n, k)
            q.push(n)
        }
    }
    return null
}

const INP = () => ({ left: false, right: false, up: false, down: false, fire: false })

// THE GIFT'S FLIGHT IS PRICED, NOT HOPED (#7607 stage 8 — the L23 deflect).
// Measured: seam 2's fire at L23 t=332 (gate passed, hd=95) sailed into a
// left-walking zenchan standing in the corridor and trapped IT (t=351, x=88)
// — the slot locked on a far bubble while the hot monsta kept converging,
// seam 1 handed the pop to tactic 3, and tactic 3's rollout — every route
// pricing dead inside its 70-tick horizon — walked the pilot into the wall
// corner the horizon could not see (death@422, the census's L23 wall).
// Engage's own fire deflects the same way: the nearest walker was moving
// AWAY and a second one behind it crossed the flight first. The price: roll
// the REAL sim from the fire input — the gift fires only when the FIRST trap
// names the intended target. A deflecting fire is held: the slot stays free
// for the gift that can land, and the corridor re-prices every tick as the
// patrol moves. kMax 72 covers the 130px fire ranges at flight speed plus
// the patrol's closing; no trap inside it is a stray, and a stray is never
// a gift (#7117).
function firePricesHit(gs, idx, cand, targetId) {
    const c = clone(gs)
    let evFrom = c.events.length
    for (let k = 0; k < 72; k++) {
        step(c, c.players.map((_, i2) => (i2 === idx ? cand : null)))
        for (let j = evFrom; j < c.events.length; j++) {
            if (c.events[j].type === 'trap') return c.events[j].id === targetId
        }
        evFrom = c.events.length
        if (c.end) return false
    }
    return false
}

// THE HARD POP ROLLOUT (#9484). Tactic 3's branch B, extracted verbatim so
// seam 7 can price the dodge's yield on the SAME law tactic 3 then runs —
// one copy, no drift. The bubble rises and sine-drifts while the pilot routes
// across tiers, so hand-drawn intercepts lose to the box: every candidate
// input rolls the REAL sim to the horizon, and the pop event is the price
// (1000 + slack), the escape a -200, a death the candidate's end. quick stops
// at the first surviving popper — all seam 7 needs is the promise that a pop
// EXISTS and the pilot lives through its own #7395 tail.
function hardPopPlan(gs, idx, quick = false) {
    const p = gs.players[idx]
    if (!p || p.deadT > 0 || gs.end) return null
    const trapped = gs.bubbles.filter((b) => b.trapped)
    if (!trapped.length) return null
    const trappedOf = (b) => gs.enemies.find((e) => e.id === b.trapped)
    const distTo = (bb) => Math.hypot(bb.x - p.x, bb.y - p.y)
    const rush = gs.blubbas.length > 0 // Blubba is here: nearest pop, no cross-map saves
    // Pop order is deadline-aware: slack = escape countdown minus travel time
    // (the bubble closest to losing its passenger first, but never one it
    // cannot reach); with Blubba on screen it is nearest-first rush.
    const b = trapped.sort((x, y) => {
        if (rush) return distTo(x) - distTo(y)
        const sx = CFG.escapeTicks - (trappedOf(x)?.trapT ?? 0) - distTo(x) / 1.3
        const sy = CFG.escapeTicks - (trappedOf(y)?.trapT ?? 0) - distTo(y) / 1.3
        const rx = sx >= 0, ry = sy >= 0
        if (rx !== ry) return rx ? -1 : 1 // reachable before it escapes, first
        return rx ? sx - sy || distTo(x) - distTo(y) : distTo(x) - distTo(y)
    })[0]
    const deadline = CFG.escapeTicks - (trappedOf(b)?.trapT ?? 0)
    // THE RISE-INTO-ROW HORIZON (#9484). The pop is CONTACT (sim: |dx| <
    // r+popR-4, |dy| < 13) — a trapped bubble rises (floatV) up through
    // the pilot's band while the pilot routes into its column, so the
    // meeting can land 100t+ after the trap. The flat 70 cap was blind
    // to it: L1 seed 0 trapped z39 61px BELOW the pilot (lt=5290,
    // (101,152) vs (177,91)); the bubble needed ~114t to reach the
    // contact band, every candidate ran out the horizon before the
    // meeting, and the bubble escaped angry at 5590 — the measured L1
    // wall (8 deaths, cleared=1). The rise price lifts the horizon ONLY
    // for a grounded pilot with the bubble clearly below (>40px — a
    // rise-into-row geometry, not a same-band or jump case): an
    // airborne pilot's rising band would flicker riseTicks every jump
    // tick and diverge L0's census line (measured: escapes at 1472/
    // 1886). Base = the old min(deadline+6, 70) law; the deadline still
    // caps. Everything else stays byte-identical.
    const rise = p.onGround && b.y - p.y > 40 ? Math.ceil((b.y - p.y - 13) / -CFG.floatV) : 0
    const base = clamp(deadline + 6, 12, 70)
    const horizon = clamp(Math.min(deadline + 6, Math.max(base, rise + 60)), 12, 220)
    const bossPop = gs.enemies.find((e) => e.kind === 'boss')
    const candidates = []
    for (const cx2 of [-1, 0, 1]) {
        for (const cy2 of [-1, 0, 1]) {
            if (cy2 > 0 && p.onGround && p.y + 8 < H - 2) continue // never drop through our own platform
            if (cy2 < 0 && !p.onGround) continue // no jump in mid-air
            candidates.push({ left: cx2 < 0, right: cx2 > 0, up: cy2 < 0, down: cy2 > 0, fire: false })
        }
    }
    const roll = (cand) => gs.players.map((_, i2) => (i2 === idx ? cand : null))
    let bestIn = null, bestScore = -Infinity
    let diedBest = null, diedKey = -Infinity
    let popAlive = false
    // THE EARLIEST SURVIVING POP (#9484 seam 7's gate). popK is the min k
    // across candidates that pop AND survive their #7395 tail; seam 7 yields
    // the dodge only when that pop sits past the dodge's own horizon. A pop
    // inside the dodge's window needs no yield — its rollout already survives
    // it, and the ungated yield fired on L0's opening dance too (pops
    // 1138→1117, 2021→1837; census 8→9).
    let popK = -1
    for (const cand of candidates) {
        // A jump the boss owns is a death the deadline-bound horizon can be
        // too short to see: the 2122 death was a desperate pop jump toward
        // an UNREACHABLE ceiling bubble (L20's top platform is row 8, the
        // bubble parked at row 2) that met the bob at k=12 — one tick past
        // the horizon (deadline 3 + 6). The boss tracks the column, so the
        // apex contact is certain; the rollout would reject the jump if it
        // ran long enough. Skip it here and let a safe candidate (wait,
        // walk) win — an unreachable bubble escapes, the pilot does not die
        // for it.
        if (cand.up && bossPop && bossJumpThreat(gs, p, bossPop)) continue
        const c = clone(gs)
        let evFrom = c.events.length
        let score = 0
        let diedAt = -1
        let done = false
        let popped = -1
        let escapedAt = -1
        for (let k = 0; k < horizon && !done; k++) {
            step(c, roll(cand))
            if (popped < 0 && escapedAt < 0) {
                for (let j = evFrom; j < c.events.length; j++) {
                    const t = c.events[j].type
                    if (t === 'pop') { score += 1000 + (horizon - k) * 2; popped = k; break }
                    if (t === 'escape') { score -= 200; escapedAt = k; break } // the target is gone angry
                }
                evFrom = c.events.length
            }
            const cp = c.players[idx]
            if (!cp || cp.deadT > 0 || c.end) { diedAt = k; break }
            if (popped >= 0) {
                // #7395: a pop is not the end of the story. The old rollout
                // stopped AT the pop event — an AIR pop left the pilot
                // mid-arc and the arc's rest was invisible: the L4
                // tArr-2475 death RU-popped the bubble at k=3 and rose into
                // the r6 zenchan's bounce at k=5, priced a clean win. A pop
                // that kills you next tick is not a win. Air pops now roll
                // the arc's remainder (36 ticks — rise + fall); a death in
                // the tail prices the candidate as the death it is. Ground
                // pops stop as before (the dodge owns the row pre-pop).
                if (cp.onGround || k - popped >= 36) { done = true; break }
                continue
            }
            if (escapedAt >= 0) {
                // THE HORIZON'S +6 BECOMES REAL (#8667). The escape used to
                // end the candidate AT the escape tick (`done = true`), so
                // the horizon's own deadline+6 padding — exactly the ticks
                // the pincer needs to land — was never priced: the freed
                // passenger materializes on its span row, the walkers close
                // on the landing zone, and the death arrives one tick past
                // the blind ending. The -200 for the lost pop stands; the
                // approach checkpoints are meaningless now (the target is
                // gone — `c.bubbles.find` would score -100 for a bubble that
                // no longer exists), and the death check above prices
                // whatever the slack holds. The candidate simply runs out
                // the horizon.
                continue
            }
            if (done) break
            if (k % 5 === 4) {
                const tb = c.bubbles.find((x) => x.id === b.id)
                if (!tb) { score -= 100; break } // popped/escaped without an event we can see
                const d = Math.hypot(tb.x - cp.x, tb.y - cp.y)
                score += 2700 / (d + 60) // close on it — hyperbolic, never flat at range
                let td = Infinity
                for (const e of c.enemies) if (e.state !== 'trap') td = Math.min(td, Math.hypot(e.x - cp.x, e.y - cp.y))
                for (const bb of c.blubbas) td = Math.min(td, Math.hypot(bb.x - cp.x, bb.y - cp.y))
                score += 0.05 * Math.min(td, 60) // but not into a face
            }
        }
        if (diedAt >= 0) {
            // every route dies inside the deadline: take the one that
            // survives longest instead of standing in the killer's path
            const key = diedAt * 100000
            if (key > diedKey) { diedKey = key; diedBest = cand }
            continue
        }
        if (popped >= 0) {
            popAlive = true
            if (popK < 0 || popped < popK) popK = popped
            // QUICK'S BREAK IS THE GATE'S OWN (#9484): a surviving pop the
            // dodge can price (k ≤ 30) ends the scan — no yield is needed,
            // and scanning further would only risk reporting a later pop as
            // the earliest. A k > 30 survivor keeps the scan running: another
            // candidate might pop inside the dodge's window after all.
            if (quick && popK <= 30) break
        }
        if (score > bestScore) { bestScore = score; bestIn = cand }
    }
    return { b, bestIn, diedBest, popAlive, popK }
}

// THE POP YIELD'S LATCH (#9484, seam 7's second half). The seam-7 gate
// re-prices every tick and popK decays as the predicted pop tick nears —
// but a committed jump's flight does not shrink with it. Measured L1 seed
// 0: the gate fires lt=5303 (LU pops at k=40 alive), tactic 3 commits the
// jump; at lt=5313 popK hits 30, the gate goes quiet, the dodge reclaims
// mid-arc and flees RU off the pop column — the bubble pins to the ceiling
// and escapes angry at 5590, the 8-death family, cleared=1. The latch holds
// the yield for the flight: once a pop is priced past the dodge's horizon
// the dodge stays yielded WHILE THE POP IS STILL ALIVE (popAlive — it
// releases the tick no surviving pop remains, measured 5324), or the
// latched bubble stops being trapped, or the cave/life changes. L0 never
// arms it: no L0 pop is ever reported with popK > 30 (measured max 16),
// so L0's census line cannot move. Keyed per gs (WeakMap) and per player —
// bobcheck re-imports the planner per cell, so the state is per-run.
const popLatches = new WeakMap()

export function decide(gs, idx = 0) {
    const inp = INP()
    const p = gs.players[idx]
    if (!p || p.deadT > 0 || gs.end || gs.levelPhase !== 'play') return inp
    const pr = clamp(rowFeet(p.y + 8), 1, FLOOR_ROW)
    const pc = clamp(Math.floor(p.x / CELL), 0, COLS - 1)
    const free = gs.enemies.filter((e) => e.state !== 'trap')

    // THE STALL HUNT READS THE WALK ROSTER (#9484). The cave clock prices
    // waiting (progressT, #7607), but the measured L1 wander showed the price
    // firing against the wrong target: for 4400 ticks (t=8400-12862, probe5)
    // the NEAREST enemy was the hovering pulppul every tick, so 6a's
    // `e.state === 'walk'` gate never opened, the dodge kept juggling the
    // floater, the pilot never fired (zero fires in the whole window), and
    // Blubba collected at 12862 — a death loop the sim's own hatch economy
    // made worse: nothing trapped, nothing popped, no baby, no bounty. When
    // the clock bites — grounded, nothing trapped waiting to pop, no boss,
    // cave silent for stallTicks or more — the commit target is the nearest
    // WALKER (adult or baby: both are state 'walk' with a priced span,
    // sim.js hatchBaby), because walkers are the only roster the fire
    // geometry can trap and the only thing the door counts down to a clear.
    // Floaters change rows (the dodge's own law); the stall hunt does not
    // chase them. Computed once: tactic 2's stall yield and tactic 6's
    // commit/steer both read it.
    // THE FINISHER CLOCK (#9484): stallTicks prices a MID-CAVE stall — with
    // a full roster the engage guards still trap naturally while the clock
    // runs. A finisher roster (≤ 3 free, no boss) has no such slack: the
    // hatch economy leaves a baby per adult pop, the out-of-band walkers
    // (mid-row tongling, deep-row zenchan) are un-fireable from the pilot's
    // wandering row, and Blubba's budget arrives on its own clock — the
    // measured L2 wall armed the commit 23 ticks before the collection.
    // One law, three readers: stallHunt below, 6a's commit gate, and 6c's
    // ladder arm. Non-finisher rosters keep stallTicks byte-identical.
    const finisher = free.length <= 3 && !gs.enemies.some((x) => x.kind === 'boss')
    const silNow = gs.levelT - gs.progressT
    const clockBites = silNow >= CFG.stallTicks || (finisher && silNow >= CFG.finisherTicks)
    const stallHunt = p.onGround && !gs.bubbles.some((b) => b.trapped)
        && !gs.enemies.some((x) => x.kind === 'boss')
        && clockBites
    const stallWalker = stallHunt
        ? free.filter((x) => x.state === 'walk')
            .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]
        : null

    // The dip danger for this tick (#7335), computed once: 1b's flight has no
    // boss-safe scan, 1c's reposition must not climb into a loaded dip, and
    // 1d owns the evacuation when the row is swept and no shot closes.
    const bossNow = gs.enemies.find((e) => e.kind === 'boss')
    const dipDanger = !!bossNow && dipComing(gs, p, bossNow)

    // The rollout must hand the candidate to THIS player: step() maps
    // inputs[i] → players[i], so a bare `[cand]` planned player 0's move
    // while ranking player 1's survival — in co-op every candidate then
    // looked identical (p1 fell uncontrolled), the tie broke to the first
    // ({left}), and the real p1 was steered into the wall corner above the
    // zenchan while the rollout "saw" it die anyway (#7117 co-op chain).
    const roll = (cand) => gs.players.map((_, i2) => (i2 === idx ? cand : null))

    // 1) BARON VON BLUBBA is unkillable and faster than a walk — when he is on
    //    screen and the door is open, the door is the only answer (the
    //    arcade's own pressure): rollout every direction and take the one
    //    that survives AND gains the most ground on the door
    if (gs.blubbas.length && gs.door.open) {
        const candidates = []
        for (const cx2 of [-1, 0, 1]) {
            for (const cy2 of [-1, 0, 1]) {
                if (cy2 > 0 && p.onGround && p.y + 8 < H - 2) continue // never drop through our own platform
                if (cy2 < 0 && !p.onGround) continue // no jump in mid-air
                candidates.push({ left: cx2 < 0, right: cx2 > 0, up: cy2 < 0, down: cy2 > 0, fire: false })
            }
        }
        let bestIn = null, bestScore = -Infinity
        let diedBest = null, diedKey = -Infinity
        for (const cand of candidates) {
            const c = clone(gs)
            let score = 0
            let diedAt = -1
            let lastDoor = 0
            // Blubba enters at 1.3 and climbs the pressure curve toward
            // 1.45 on the stall clock (#7382) — faster than any walk — so a
            // 30-tick lookahead is too short to route around him: roll 45
            // (the rollout steps the REAL sim, so it reads his live position
            // AND his ramp — the deeper roll stays correct under the chase
            // law, just more conservative).
            for (let k = 0; k < 45; k++) {
                step(c, roll(cand))
                const cp = c.players[idx]
                if (!cp || cp.deadT > 0 || c.end) { diedAt = k; break }
                lastDoor = Math.hypot(c.door.x - cp.x, c.door.y - cp.y)
                if (k % 9 === 8) {
                    let d = Infinity
                    for (const e of c.enemies) d = Math.min(d, Math.hypot(e.x - cp.x, e.y - cp.y))
                    for (const bb of c.blubbas) d = Math.min(d, Math.hypot(bb.x - cp.x, bb.y - cp.y))
                    score += 1.5 * Math.min(d, 150) - 0.5 * lastDoor
                }
            }
            if (diedAt >= 0) {
                // the door run is late: survive longest, then stay door-ward
                const key = diedAt * 100000 - lastDoor
                if (key > diedKey) { diedKey = key; diedBest = cand }
                continue
            }
            if (score > bestScore) { bestScore = score; bestIn = cand }
        }
        if (bestIn) return bestIn
        if (diedBest) return diedBest
        steer(gs, p, pr, pc, clamp(rowFeet(gs.door.y + 12), 1, FLOOR_ROW), Math.floor(gs.door.x / CELL), inp)
        return inp
    }

    // 1b) FLOATER JUMP-FIRE HUNT (#7315) — when a floater sits above the
    // pilot's fire band and the exact prediction (huntPlan) says a jump-fire
    // traps it, own the maneuver: jump straight up (vertical — the arc is the
    // prediction), hold the flight, fire on the tick the trap closes. The
    // branch yields to survival first: Blubba within 70 px, any other free
    // enemy within 46 px, or an owned bubble in flight all fall through to
    // the old tactics (the dodge, the pop). The Blubba yield prices its own
    // exception (#9484): an airborne fire-now whose trap lands before his
    // contact is not a gamble under the chase — it IS the answer to it.
    // Grounded with no valid plan also falls through — tactic 6's engage
    // still walks the row under the floater, and the plan is re-derived
    // every tick, so the jump commits the moment the walk + the sweep phase
    // line up.
    {
        const ownsBubble = gs.bubbles.some((b) => b.owner === p.id && b.kind !== 'flame')
        const blubbaNear = gs.blubbas.some((bb) => Math.hypot(bb.x - p.x, bb.y - p.y) < 70)
        // Pop debt: the hunt traps a roster in the time the old ground fire
        // trapped one enemy — sequential traps with no pops between ride out
        // the 300-tick escape clock and release ANGRY families (the second
        // #7315 measurement: 34 escapes feeding three ANGRY deaths on cave 9).
        // A trapped bubble within one hunt+pop cycle of escaping pops first.
        const popDebt = gs.enemies.some((e) => e.state === 'trap' && e.trapT > CFG.escapeTicks - 120)
        if (!ownsBubble && !popDebt) {
            let hunt = null
            for (const e of free) {
                if (e.state !== 'float') continue
                // grounded: the floater must be well above the contact band
                // (the branch's premise — a floater at fire height is the
                // engage fire branch's job); airborne: near the arc's band.
                if (p.onGround ? e.y >= p.y - 20 : e.y >= p.y + 30 || e.y < p.y - 64) continue
                if (Math.abs(e.x - p.x) > 200) continue
                const plan = huntPlan(gs, p, e, idx)
                if (plan) { hunt = { e, plan }; break }
            }
            if (hunt) {
                // THE BLUBBA YIELD PRICES ITS OWN EXCEPTION (#9484, the L2
                // finisher wall). The 70 px yield guards the COMMIT — a
                // grounded jump announced into Blubba's face is what kills
                // (the measured wall: blubbaAt 6300, chain pauses held the
                // arrival to 6845, the 6869 commit rode under it). But the
                // trace at lt=6890 showed the yield also guarding the FIRE:
                // the committed arc's window opened (f=0, trap+12) with
                // Blubba at 64 px and the branch refused — the pilot fell
                // through to a wander (RD) and was collected at 6967 with
                // the roster one pop short (census: traps=11 pops=5, 16x
                // Dblubba@6967). A fire-now whose trap closes before
                // Blubba can make contact is not a gamble under the chase —
                // it IS the answer to it: the trap pops, the door opens,
                // and the run starts with Blubba behind, not in front. The
                // margin is priced against the live chase: trapIn + 10 ticks
                // of slack against the nearest Blubba's Euclidean distance
                // over his live speed — the ramp only adds (the cap stays
                // under fastSpd) and the fire drifts the pilot AWAY from a
                // chasing Blubba, so d/spd is the pessimistic contact time.
                // Airborne + fire-now only: a grounded commit (fireIn >= 8)
                // never matches, so the no-jump-into-his-face law stands
                // byte-identical, and a hold (fireIn > 0) keeps yielding.
                const pl0 = hunt.plan
                let blubbaOk = !blubbaNear
                if (blubbaNear && !p.onGround && pl0.fireIn === 0) {
                    let bd = Infinity, bs = CFG.blubbaSpd
                    for (const bb of gs.blubbas) {
                        const d = Math.hypot(bb.x - p.x, bb.y - p.y)
                        if (d < bd) { bd = d; bs = bb.spd || CFG.blubbaSpd }
                    }
                    blubbaOk = pl0.trapIn + 10 < bd / bs
                }
                // The commitment is ~40 ticks of an announced vertical arc:
                // every OTHER free enemy must stay out of the contact band
                // (|dx| < 14, |dy| < 13) for the whole flight. Floaters are
                // predicted by their exact sweep (floatPath); everything else
                // by a radial gate wide enough for the fastest walk (Blubba's
                // 1.3) to close inside the flight. A false "threatened" only
                // costs the tick — the plan is re-derived every tick, so the
                // jump commits the moment the sky is clear.
                const arc = huntArc(p, 56)
                let land = arc.length - 1
                for (let k = 2; k < arc.length; k++) if (arc[k] >= p.y) { land = k; break }
                let threatened = false
                for (const o of free) {
                    if (o === hunt.e) continue
                    if (o.state === 'float') {
                        const op = floatPath(o, gs.levelT, land)
                        for (let t = 0; t <= land; t++) {
                            if (Math.abs(op[t].x - p.x) < 14 && Math.abs(op[t].y - arc[t]) < 13) { threatened = true; break }
                        }
                    } else if (o.y > p.y - 60 && o.y < p.y + 13 && Math.abs(o.x - p.x) < 120) {
                        threatened = true
                    }
                    if (threatened) break
                }
                // A loaded dip coming for the row vetoes the commit (#7335):
                // the hunt's flight has no boss-safe scan — the jump rises
                // into the dip's descent path exactly like the 3157-class
                // death did. The floater waits; the dip passes; the plan is
                // re-derived every tick.
                if (!threatened && !dipDanger && blubbaOk) {
                    const pl = hunt.plan
                    if (pl.jump) { inp.up = true; return inp }
                    if (!p.onGround) {
                        if (pl.fireIn === 0) {
                            if (pl.dir > 0) inp.right = true
                            else if (pl.dir < 0) inp.left = true
                            inp.fire = true
                            return inp
                        }
                        return inp // hold the arc — vertical, no drift — until the fire tick
                    }
                }
            }
        }
    }

    // 1c) BOSS HUNT (#7321) — the cave boss takes 3 direct bubble hits (no
    // trap, no pop), and its dive is a pure recursion of its own diveT — the
    // floater hunt's predict-and-commit, with the boss's wider contact band
    // (|dx| < 22) in the safety scan and the same full-flight threat gate for
    // every OTHER free enemy. Two shapes commit: the jump-fire (the bob zone,
    // apex ~46 px up) and the stand fire (the dip windows, where the boss
    // comes to the pilot's row). Yields to survival first, as 1b does: an
    // owned bubble in flight, Blubba within 70 px, pop debt, or a power that
    // changes the bubble's geometry (red flame, pink long). The plan is
    // re-derived every tick, so a commit only ever fires on exact geometry.
    {
        const boss = gs.enemies.find((e) => e.kind === 'boss')
        // dy window 200, not 160: the reposition below must SEE the floor
        // dead zone — on the floor (y 216) the bob top (y 26) sits 190 px
        // out, and a 160 window closed the whole block exactly when the
        // pilot needed to climb (the 4200-4600 hop-in-place stall: the gate
        // flickered with the bob and reposition never ran). bossPlan only
        // commits on exact geometry, so the wider window costs calls, not
        // commitments.
        if (boss && p.power !== 'red' && p.power !== 'pink'
            && Math.abs(boss.x - p.x) < 200 && Math.abs(boss.y - p.y) < 200) {
            const ownsBubble = gs.bubbles.some((b) => b.owner === p.id && b.kind !== 'flame')
            const blubbaNear = gs.blubbas.some((bb) => Math.hypot(bb.x - p.x, bb.y - p.y) < 70)
            const popDebt = gs.enemies.some((e) => e.state === 'trap' && e.trapT > CFG.escapeTicks - 120)
            if (!ownsBubble && !blubbaNear && !popDebt) {
                const plan = bossPlan(gs, p, boss)
                if (plan) {
                    // full-flight threat: every OTHER free enemy out of the
                    // contact band for the whole commitment — floaters by
                    // their exact sweep, the rest by the radial gate (the
                    // #7315 treatment). Horizon: the arc's landing for a
                    // jump/airborne commit; the hit tick for a stand fire —
                    // whose pilot arc is flat (it never jumps).
                    const pl = plan
                    const standFire = p.onGround && !pl.jump
                    const arc = standFire ? new Array(64).fill(p.y) : huntArc(p, 56)
                    let land = arc.length - 1
                    if (!standFire) for (let k = 2; k < arc.length; k++) if (arc[k] >= p.y) { land = k; break }
                    const horizon = standFire ? pl.hitIn : land
                    let threatened = false
                    for (const o of free) {
                        if (o.kind === 'boss') continue
                        if (o.state === 'float') {
                            const op = floatPath(o, gs.levelT, horizon)
                            for (let t = 0; t <= horizon; t++) {
                                if (Math.abs(op[t].x - p.x) < 14 && Math.abs(op[t].y - arc[t]) < 13) { threatened = true; break }
                            }
                        } else if (o.y > p.y - 60 && o.y < p.y + 13 && Math.abs(o.x - p.x) < 120) {
                            threatened = true
                        }
                        if (threatened) break
                    }
                    if (!threatened) {
                        if (pl.jump) { inp.up = true; return inp }
                        if (!p.onGround) {
                            if (pl.fireIn === 0) {
                                if (pl.dir > 0) inp.right = true
                                else if (pl.dir < 0) inp.left = true
                                inp.fire = true
                                return inp
                            }
                            return inp // hold the arc — vertical, no drift — until the fire tick
                        }
                        if (pl.fireIn === 0) {
                            if (pl.dir > 0) inp.right = true
                            else if (pl.dir < 0) inp.left = true
                            inp.fire = true
                            return inp
                        }
                        // stand fire waiting out the cooldown: fall through —
                        // the plan re-derives every tick and the fire commits
                        // the moment the cooldown and the geometry agree
                    }
                } else if (free.length === 1 && free[0].kind === 'boss'
                    && Math.hypot(boss.x - p.x, boss.y - p.y) >= 52
                    && !dipDanger && !(gs.lv.water && p.inWater)) {
                    // 1c-posture (#7335): the boss is LAST STANDING and nothing
                    // closes from here — the floor row is the dive's dead zone
                    // (the jump apex band never meets the boss's reachable y:
                    // the dip tops out ~70 px over the floor band) and the
                    // old fall-through had no answer: tactic 6's engage skips
                    // the boss (#7321 removed the walk), so the pilot idled
                    // under the hovering boss for 9000 ticks — hits=0. The
                    // posture: the FIGHTABLE rows — a NON-DIP tick of the
                    // tracked path puts the boss in the jump-apex hit band
                    // [ry-66, ry-30] (apex bubble at ry-48, |dy| < 18), the
                    // bob windows the live commit fires on. On L20's geometry
                    // rows 8-9, computed, never hardcoded. Phase-independent
                    // by construction: the 900-tick path covers the whole
                    // 823-tick dip cycle from any phase, so the cached set is
                    // stable — the phase-dependent perch scan it replaces
                    // flip-flopped the pilot between goals and it hop-in-place
                    // stalled in the corner for 2000 ticks. The rows are
                    // DIP-SWEPT by design: 1d evacuates the dip (the floor and
                    // row 10+ sit below the dip's 146 top), the climb resumes
                    // after, and the dip-bottom sliver is no target — it is
                    // the death zone at the apex, which bossSafe already
                    // rejects. A boss inside the dodge radius falls through:
                    // tactic 2 owns a closing boss — survival first, as
                    // everywhere.
                    let posture = gs._posture
                    if (!posture || posture.level !== gs.level || posture.hp !== boss.hp) {
                        const cells = []
                        for (let r = 1; r <= FLOOR_ROW; r++) {
                            const ry = FIELD_Y0 + r * CELL - 8
                            // fightable: the BOB target (the non-dip ty the
                            // boss tracks tightly — y lags it only around the
                            // dips) meets the apex hit band [ry-66, ry-30].
                            // Judged on ty, not the path's lagged y: the
                            // post-dip lag ticks (sin <= 0.8, y still low)
                            // marked the dip-safe rows fightable and the
                            // pilot held row 12 forever — the lag windows are
                            // rare and the bossSafe scan rejects their
                            // sliver flights anyway.
                            let fightable = false
                            for (let t = 0; t < 900; t++) {
                                if (Math.sin((boss.diveT + t) / 131) > 0.8) continue
                                const tyv = platTop(3) - 8 + Math.sin((boss.diveT + t) / 47) * 30
                                if (tyv >= ry - 66 && tyv <= ry - 30) { fightable = true; break }
                            }
                            if (!fightable) continue
                            for (let c = 0; c < COLS; c++) if (stand(gs.lv, r, c)) cells.push({ r, c })
                        }
                        posture = { level: gs.level, hp: boss.hp, cells }
                        gs._posture = posture
                    }
                    let best = null
                    for (const cell of posture.cells) {
                        const d = Math.abs(cell.c - pc) + Math.abs(cell.r - pr)
                        if (!best || d < best.d) best = { ...cell, d }
                    }
                    if (best && (best.r !== pr || Math.abs(best.c - pc) > 1)) {
                        steer(gs, p, pr, pc, best.r, best.c, inp)
                        return inp
                    }
                    // on the posture (or none exists): fall through — holding is
                    // empty input, and the live plan commits the window
                }
            }
        }
    }

    // 1d) DIP EVAC (#7335): a loaded dip is coming for the pilot's row and
    // nothing above owns the window (1c committed a shot, or no plan closes
    // from here). Horizontal dodge cannot answer it — the boss descends at
    // 1.8, faster than any walk, and the column track keeps it overhead — so
    // the answer is the DROP: one-way platforms (down + dropT in the sim) put
    // the pilot below the sweep, where the bob never follows (the dip tops
    // out ~70 px over the floor). Target: the nearest standable row BELOW
    // whose 60-tick predicted path stays outside the contact band; the floor
    // is always there and always safe. An intermediate unsafe landing keeps
    // cascading — 1d re-fires the tick the pilot is grounded again, and the
    // fall outpaces the dip (terminal 3.6 vs 1.8). A pending stand fire owns
    // the window instead (1c's fall-through: the fire commits the moment the
    // cooldown agrees) — evacuating would abandon a shot about to land.
    {
        const boss = gs.enemies.find((e) => e.kind === 'boss')
        if (boss && dipDanger && p.onGround
            && !gs.enemies.some((e) => e.state === 'trap' && e.trapT > CFG.escapeTicks - 120)
            && !gs.blubbas.some((bb) => Math.hypot(bb.x - p.x, bb.y - p.y) < 70)) {
            const pending = free.length === 1 ? bossPlan(gs, p, boss) : null
            if (!(pending && !pending.jump)) {
                const path = bossPath(boss, 60, p.x)
                const cx = pc * CELL + 8
                let target = -1
                for (let r = pr + 1; r <= FLOOR_ROW; r++) {
                    if (r !== FLOOR_ROW && !stand(gs.lv, r, pc)) continue
                    const ry = FIELD_Y0 + r * CELL - 8
                    let safe = true
                    for (let t = 0; t < path.length; t++) {
                        if (Math.abs(path[t].y - ry) < 20 && Math.abs(path[t].x - cx) < 26) { safe = false; break }
                    }
                    if (safe) { target = r; break }
                }
                if (target >= 0) {
                    steer(gs, p, pr, pc, target, pc, inp)
                    return inp
                }
            }
        }
    }

    // 2) dodge a close FREE enemy by rolling the REAL sim forward per
    //    candidate input (the Spy Hunter lesson: hand-drawn threat models lose
    //    to the actual box) — keep the candidate that survives longest and
    //    stays far from enemies. Blubba is deliberately NOT a dodge trigger:
    //    he phases through walls at 1.3 — faster than any walk — so dodging
    //    only delays a death the door (tactic 1) or a fast clear is the
    //    answer to. Walkers are too:
    //    the sim pins them to their span row and contact kills at |dy|<13, so
    //    a walker two rows down cannot touch you — dodging it by Euclidean
    //    distance was the Level-1 stall (the pilot paced row 8 above a row-10
    //    tongling for 5300 ticks, "surviving" nothing). Floaters and the boss
    //    change rows, so they dodge at any dy.
    const falling = !p.onGround && (p.vy || 0) > 0
    const near = free.filter((t) => {
        if (Math.hypot(t.x - p.x, t.y - p.y) >= 52) return false
        if (t.state !== 'walk') return true
        // A falling pilot CROSSES walker rows on the way down — contact kills
        // mid-fall (|dx|<hitR+6 && |dy|<13), and the dy<24 "can touch" band
        // goes blind while the fall is still high (#7138: both L4 zen-chan
        // deaths fell through a 28-tick window with the chaser 26-36px below;
        // no tactic owned the fall, and the pilot landed in the graze zone).
        // While falling, count walkers up to 3 cells down: the fall crosses
        // their row whether or not the landing is still fixable.
        return Math.abs(t.y - p.y) < (falling ? 48 : 24)
    })
    // 2a) THE HUNTER'S CONVERGENCE IS ANSWERED, NOT OUTRUNNED (#7607 stage 6).
    // A hot monsta tracks the pilot's column at monstaSpd (1.2) — over ANY
    // drift: stage 4's own diagnosis, the dodge's 30-tick distance roll
    // cannot see the arrival (every candidate survives the horizon, the
    // hunter rides 1.2 over the 1.1 walk), so fleeing only chose WHICH
    // corner. The measured L23 family is that corner — six deaths at
    // 430-455t, every one at the wall (x=8) after the opening trap+pop,
    // sil 67-278: three attempts never popped the trapped bubble (the slot
    // lock rode 276+t while the hunter converged), and three popped it then
    // drift-fled the hot window without ever answering it — grounded on the
    // hunter's row inside 130px with a FREE slot, the pilot steered at some
    // nearer zenchan's row instead of firing (engage targets the nearest;
    // the converging hunter is never nearest while it closes). The pilot
    // owned two answers and used neither. Seam 1: while the hunter
    // converges, the pop owns the dodge — the slot must free (the ride is
    // what locked the trap gift). Seam 2: a free slot + grounded + row
    // alignment inside fire range IS the trap gift — the hot monsta walks
    // INTO the bubble (it closes at 1.2 into a 1.6 flight: trap at ~dx/2.8,
    // contact at ~dx/2.3 pressing — the bubble always connects first), and
    // the fire preempts the flee. Both seams are gated on the convergence
    // (hot, !snail, inside 160px): every cave without one keeps its census
    // line byte-identical (stage 4's lesson — the holds every other cave's
    // census depends on never move).
    const hunter = free.find((e) => e.kind === 'monsta' && e.hot && !e.snail && Math.abs(e.x - p.x) < 160)
    let dodgeYields = false
    if (hunter) {
        const slotFree = !gs.bubbles.some((b) => b.owner === p.id)
        const hd = Math.abs(hunter.x - p.x)
        if (slotFree && p.onGround && hd >= 16 && hd < 130 && Math.abs(hunter.y - p.y) < 14
            && free.every((t) => t === hunter || Math.hypot(t.x - p.x, t.y - p.y) > 60
                || Math.hypot(t.x - p.x, t.y - p.y) > hd)) {
            // Seam 2 — the trap gift: fire at the converging hunter. A closer
            // free enemy inside 60 still owns the dodge (the fire would leave
            // it free to connect), and the 16px floor keeps the pilot out of
            // the contact band while it blows. The gift's flight is PRICED
            // (#7607 stage 8 — the L23 deflect): a corridor walker turns the
            // gift into a far trap and the locked slot is what kills the
            // pilot — hold the fire and let the corridor re-price every tick.
            // And the 60px clause only blocks an enemy CLOSER than the hunter
            // (#7607 stage 8, measured): one standing BEYOND the hunter's
            // column cannot take the gift — the flight traps the hunter first
            // and the price proves it on the real sim. L23 t=382: a zenchan
            // at 48.2px, 1px beyond the monsta's 47.2, failed the bare clause;
            // the held gift left the dodge's distance score to pick the corner
            // flee and the monsta collected at t=422.
            const gift = { left: hunter.x < p.x, right: hunter.x > p.x, up: false, down: false, fire: true }
            if (firePricesHit(gs, idx, gift, hunter.id)) return gift
        }
        if (!slotFree && gs.bubbles.some((b) => b.trapped) && near.length) {
            // Seam 1 — the slot is locked by a riding trapped bubble: the
            // dodge's flee is what let it ride. Tactic 3 owns the pop from
            // here; its rollout prices the routes honestly (diedAt → the
            // survive-longest pick), and the bubble's own escape deadline is
            // the price the dodge could never see.
            // THE DOOM CAVEAT (#8253). The yield hands the tick to tactic 3,
            // which is honest while the pop is ALIVE — but a doomed ride
            // (aboveEveryWindow, past the horizon cap) has no pop, and
            // tactic 3 then falls to the doom hold, whose premise is that the
            // DODGE keeps owning anything crossing the kill band. This seam
            // broke that premise: measured L24 t=816-870, the hot floor
            // monsta (dx≈1) kept the hunter alive, seam 1 yielded EVERY tick
            // of the 54-tick freeze, and the hold returned idle while a
            // pulppul floater swept from (126,177) into the band — the gate
            // at dy 13.x held at the decide and the floater's own step
            // (sin·0.55, sim.js:496) crossed it before the next decide:
            // contact death t=870 at (139,149). Under the doom gate the yield
            // takes the row-lock law (seam 5/6's): only walkers pinned
            // outside |dy|<13 keep the hold honest; a floater or boss near —
            // or any threat inside the band — re-owns the dodge, which
            // prices the sweep on the real sim. Airborne ticks keep the bare
            // yield (the hold requires onGround; the fall rollout prices
            // itself).
            const ride = gs.bubbles.find((b) => b.owner === p.id && b.trapped)
            const rider = ride && gs.enemies.find((e) => e.id === ride.trapped)
            const holdUnsafe = ride && rider && p.onGround
                && aboveEveryWindow(gs.lv, ride) && CFG.escapeTicks - rider.trapT > 64
                && !near.every((n) => n.state === 'walk' && Math.abs(n.y - p.y) >= 13)
            if (!holdUnsafe) dodgeYields = true
        }
    }
    // Seam 3 — THE POP IS THE PROGRESS, NOT A DETOUR (#7607 stage 8). Measured
    // L23 (index 22): the pilot walked in on its trapped zenchan (dx 22-29 in
    // the floor pop band |dy|<13, pop at ~+9t) while a 0.55/t zenchan 52px
    // out tripped the dodge's near filter — the flee won 7 of 10 ticks, the
    // pilot oscillated, jumped away at t=227, the bubble rode to its 300-t
    // escape, and the climb that chased it died in the tongling's lane
    // (7 × Dtongling@428). A walker BEYOND the riding bubble is the next
    // trap, not a hazard to flee: pop first (the pop resets the stall
    // price), then answer it with the freed slot. Same-row only — the flee
    // that breaks a walk-in is the same-row one; a walker BETWEEN pilot and
    // bubble still owns the dodge (walking in is contact death there).
    if (!dodgeYields && near.length) {
        const ride = gs.bubbles.find((b) => b.owner === p.id && b.trapped)
        if (ride && p.onGround && Math.abs(ride.y - p.y) < 26 && Math.abs(ride.x - p.x) < 40
            && near.some((n) => n.state === 'walk' && Math.abs(n.y - p.y) < 14
                && ((n.x > ride.x + 8 && ride.x > p.x + 8) || (n.x < ride.x - 8 && ride.x < p.x - 8)))) {
            dodgeYields = true
        }
    }
    // Seam 5 — THE DOOMED RIDE OWNS NO DODGE (#8253). Measured L24: the
    // trapped pulppul out-rises every stand row's reach (L24 carries no
    // platforms rows 1-7 — a ceiling-parked bubble is un-poppable from ANY
    // row, aboveEveryWindow from the tick the last one closes, t≈778), and
    // the dodge's distance-only rollout (30t, and the ≈166-t escape deadline
    // is past its 70-t horizon cap, so the release is unpriceable) is a
    // corner spiral: the t=710 flip took R over L at 124.8 vs a tick+3
    // collision, cornered at x=248 by t=782, and 90 ticks of corner
    // bouncing ended on the floor monsta at t=877 — the census's whole L24
    // family, the t=944 escape deadline never reached. The doom gate:
    // aboveEveryWindow AND deadline > 64 — past the horizon cap, the rollout
    // cannot price the escape, so the honest price is the wait (tactic 3's
    // doom hold). At L3 the deadline is ≈13: the rollout SEES the escape and
    // the baseline behavior stands (byte-identical, census-verified).
    // The yield: every near threat is a ROW-LOCKED WALKER outside the kill
    // band |dy|<13 (contact kills at |dx|<14 && |dy|<13, sim.js:549). A
    // walker's y is recomputed from its span row every tick (sim.js:541) —
    // |dy| cannot change — so a grounded pilot on another row is safe this
    // tick AND every tick after. Floaters and the boss are NOT row-locked,
    // and a one-tick band gate is stale by one step of their motion: the
    // floater sweep moves y by sin·0.55 EVERY tick (sim.js:496), so a
    // floater at dy 13.0 at the decide crosses INTO the band inside the
    // step it decides, before the next decide can revoke the yield.
    // The measured L24 t=816-870 freeze that proved the law ran through
    // SEAM 1 (the hot floor monsta kept the hunter alive and this seam never
    // evaluated — see seam 1's doom caveat); this seam carries the identical
    // dy-only staleness in the no-hunter context, so it takes seam 6's law
    // too: floaters keep the dodge (they change rows, and no finite dy
    // margin is safe against a quasi-periodic sweep that also drifts
    // horizontally), and the distance rollout answers what it can. Threats
    // beyond the near filter (hypot ≥ 52) never owned the dodge anyway.
    if (!dodgeYields && near.length && p.onGround) {
        const ride = gs.bubbles.find((b) => b.owner === p.id && b.trapped)
        const rider = ride && gs.enemies.find((e) => e.id === ride.trapped)
        if (ride && rider && aboveEveryWindow(gs.lv, ride)
            && CFG.escapeTicks - rider.trapT > 64
            && near.every((n) => n.state === 'walk' && Math.abs(n.y - p.y) >= 13)) {
            dodgeYields = true
        }
    }
    // Seam 6 — THE CLIMB ARBITRATES THE PHANTOM DISTANCE (#8253). Measured
    // L24 t=709: the trapped pulppul rides at dy -93 with row 8's window
    // still open (w=-13), so the climb is the only pop the geometry allows
    // — and the dodge's 30-tick distance roll flips RU at 127.9 over L at
    // 97.0, because the jump's RISE inflates the vertical distance term
    // (phantom distance) while the drift carries the pilot off row 12's
    // right edge (x=168) onto the floor monsta's patrol. The t=710 flip is
    // the whole L24 death family: cornered x=248 by t=780, floor fall
    // t=797, death t=849. The yield: every near threat is a WALKER outside
    // the kill band (|dy|>=13 — pinned to its span row, it cannot touch a
    // grounded pilot on another row, and the climb only gains row) AND a
    // climb landing exists (climbTarget non-null). Tactic 3 then expresses
    // what the dodge could never price: the C steer's committed climb
    // hop (the _cj strip keeps that flight on its column), the doom
    // hold when the window cannot be reached — either way the
    // phantom-distance flip loses. Floaters
    // keep the dodge (they change rows; a climb is many ticks long), and a
    // doomed ride keeps seam 5 (aboveEveryWindow → climbTarget null here:
    // every window has closed).
    if (!dodgeYields && near.length && p.onGround) {
        const ride = gs.bubbles.find((b) => b.owner === p.id && b.trapped)
        if (ride && ride.y - p.y < -48
            && near.every((n) => n.state === 'walk' && Math.abs(n.y - p.y) >= 13)
            && climbTarget(gs, pr, pc, ride)) {
            dodgeYields = true
        }
    }
    // THE FALL-LANDING YIELD (#8253). Measured L24 t=1124: the drop law had
    // priced the clear-column drop — lr=12, thr=0 (walker-clear) at col 11 —
    // but the dodge owned the frame (zenchan a row-10 walker 30px left, dy 32,
    // a PHANTOM: the pilot falls through row-10's gap at col 11 and lands on
    // row 12, BELOW the walker's span row) and its distance roll picked the
    // R-drift (s91) over the straight drop (D, s78) — horizontal distance beats
    // row separation in the score. The drift carried the pilot x=176→208 across
    // the whole fall, MISSING row 12's platform and landing the floor (y=216)
    // where monsta patrolled — the floor-corner → monsta@1233 death family.
    // The yield: a FALLING pilot (vy>0) whose first standable row below is
    // walker-clear at the landing projection keeps the dodge off, so the steer's
    // straight drop is honored and the pilot lands on the priced row. The price
    // is the drop guard's own (2097-2140), tick-for-tick, so the yield fires
    // exactly when the drop law would drop; a threatened landing keeps the dodge
    // (the ledge hold / 6b-drift answer). Grounded frames are untouched (the
    // shuffle and the ledge hold own those), and a float threat is not priced
    // here any more than the drop guard prices it.
    if (!dodgeYields && near.length && !p.onGround && (p.vy || 0) > 0) {
        let lr = FLOOR_ROW
        for (let r2 = pr + 1; r2 <= FLOOR_ROW; r2++) if (stand(gs.lv, r2, pc)) { lr = r2; break }
        const landY = platTop(lr) - 8
        const targetX = pc * CELL + 8
        let fy = p.y, fvy = Math.max(0, p.vy || 0), ft = 0
        while (fy < landY && ft < 64) { fvy = Math.min(3.6, fvy + 0.22); fy += fvy; ft++ }
        const drift = ft * CFG.walkSpd // the drift the dodge's distance roll would carry
        ft += 3
        let clear = true
        for (const w of free) {
            if (w.state !== 'walk' || !w.span || w.span.row !== lr) continue
            let sp = w.baby ? CFG.babySpd : w.kind === 'tongling' ? 1.0 : w.kind === 'monsta' && w.hot ? CFG.monstaSpd : 0.55
            if (w.snail) sp = 0.3
            sp *= w.angry ? 1.6 : 1
            const isHot = w.kind === 'monsta' && w.hot && !w.snail
            const wlo = w.span.c0 * CELL + HALF, whi = w.span.c1 * CELL + HALF
            const px = isHot ? clamp(targetX, wlo, whi) : w.x + w.dir * sp * ft
            if (Math.abs(px - targetX) < 26) { clear = false; break }
        }
        if (clear) {
            // THE DIRECTION-AWARE OVERSHOOT PRE-FILTER (#8253). The dodge's
            // distance roll drifts the pilot AWAY from the nearest threat; that
            // drift is only a candidate for the yield when it carries the pilot
            // off the priced landing span. A drift that stays on the platform
            // is the dodge's to make (the landing is safe either way), so the
            // yield stands down and the common falls keep their dodge.
            const pl2 = lr === FLOOR_ROW ? { c0: 0, c1: COLS - 1 } : gs.lv.platforms.find((q) => q.row === lr && pc >= q.c0 && pc <= q.c1)
            const sc0 = pl2 ? pl2.c0 : 0, sc1 = pl2 ? pl2.c1 : COLS - 1
            const overR = targetX + drift > sc1 * CELL + 16
            const overL = targetX - drift < sc0 * CELL
            const t0 = near.slice().sort((a, b2) => Math.abs(a.x - p.x) - Math.abs(b2.x - p.x))[0]
            const effOver = !!t0 && ((t0.x < p.x && overR) || (t0.x > p.x && overL))
            // THE ROLLOUT PRICES THE LANDING (#8253). effOver alone is too
            // blind: measured, the overshoot gate fired 730×/census and broke
            // the L14 opening (564 fires — its L-drift landing is safe and the
            // baseline clears; the gate yielded the frame anyway). The
            // discriminator is WHERE the overshoot lands, so the flight is
            // rolled on the REAL sim (the _cj idiom): the drift input is the
            // one the dodge's distance roll would pick — away from t0 in x
            // (measured picks: L24 t=1124 R s91 every tick of the fall; L13
            // opening L s178-186) — and the landing is priced AT LANDING
            // TIME: a cold walker standing within the hit span (18px) of the
            // drift landing kills the pilot, and the yield stands up so the
            // straight fall takes the priced row. No projection: measured, a
            // landing+48 window fired 86×/census where the baseline dance
            // escaped (the L8/L11/L14/L22 census perturbations — every one of
            // those fires had its nearest walker ≥23.8px away at landing),
            // while the L24 discriminator is the floor monsta 16px away AT
            // the drift landing. A drift that lands clear keeps the dodge:
            // the baseline dance is byte-identical wherever the landing is
            // honest.
            let dDead = false, dLand = false, dThreat = false
            let dRow = -1, dX = 0
            if (effOver && t0) {
                const dirR = t0.x < p.x
                const dinp = { left: !dirR, right: dirR, up: false, down: false, fire: false }
                const c = clone(gs)
                for (let k = 0; k < 90; k++) {
                    step(c, c.players.map((_, i2) => (i2 === idx ? dinp : null)))
                    const cp = c.players[idx]
                    if (!cp || cp.deadT > 0 || c.end) { dDead = true; break }
                    if (cp.onGround) { dLand = true; dRow = clamp(rowFeet(cp.y + 8), 1, FLOOR_ROW); dX = cp.x; break }
                }
                if (dLand) {
                    for (const w of c.enemies) {
                        if (w.state !== 'walk' || !w.span || w.span.row !== dRow) continue
                        if (w.kind === 'hot' || w.kind === 'vel') continue
                        // AT-landing price: a cold walker inside the hit
                        // span at the landing kills the pilot (see above —
                        // no projection).
                        if (Math.abs(w.x - dX) <= 18) { dThreat = true; break }
                    }
                }
            }
            if (dDead || dThreat) dodgeYields = true
        }
    }
    // THE STALL YIELD (#9484). The dodge's juggling is the measured L1 death
    // loop: a pulppul hovering inside 52px keeps `near` non-empty every tick,
    // the distance roll flip-flops the pilot between corners (probe5's
    // t=8400-12862 window: mostly AIR, inputs left/right/idle only), the
    // engage's grounded fire gate never opens, and the linger clock collects
    // at 12862. The dodge survives nothing while the cave is silent — the
    // stall hunt is the only mechanism that resets progressT, and its own
    // guards (first-hop threat price, clearance ≥ 20, directional head guard,
    // boss stand-down) price the route the dodge's 30-tick roll never sees.
    // Yield only when the hunt is armed (grounded, silent cave, a walker to
    // commit to); every other cave keeps the dodge byte-identical.
    // THE POINT-BLANK EXCEPTION (#9484, the L2 finisher wall). Measured
    // seed 0, lt=5659-5680: the pilot landed at pc=3 on tongling's own row,
    // the finisher clock (180 silent ticks, ≤3 free) armed the hunt, the
    // yield disarmed the dodge — and the tick fell to the NEXT tactic in
    // line, tactic 4 (loot), which steered RIGHT into a tongling closing
    // LEFT at |dx|=14: contact at lt=5680, four attempts, every one. The
    // yield promises the hunt, but the hunt's commit (6a) sits BEHIND the
    // loot/door/posture tactics, and none of them prices a walker at
    // contact range. Inside the band there is also no row to commit to —
    // the pilot already stands on the walker's row — so the dodge's own
    // rollout (the real sim, per candidate) is the only law that sees the
    // contact. Withhold the yield there; the dodge keeps the fight it was
    // already winning. Outside the band (the L1 pulppul juggle, walker far)
    // the yield stands byte-identical.
    const walkerClose = near.some((n) => n.state === 'walk'
        && Math.abs(n.x - p.x) < 40
        && ((n.dir < 0) === (n.x > p.x) || Math.abs(n.x - p.x) < 16))
    if (!dodgeYields && near.length && stallHunt && stallWalker && !walkerClose) dodgeYields = true
    // Seam 7 — THE TRAPPED BUBBLE'S DEADLINE IS THE PRICE THE DODGE CANNOT
    // SEE (#9484, the L1 wall). Measured L1 seed 0: z39 trapped lt=5290 and
    // the dodge owned EVERY tick of the window — at lt=5303 the pilot was
    // grounded at (170,120) with the bubble at (113,145), and hardPopPlan on
    // the REAL sim pops LU at k=40 alive (tail included), yet the dodge's
    // distance roll — 30 ticks, no pop term, the ≈287-t escape deadline past
    // its horizon — still fled RU off the pop column (tongling 46px out on
    // the same row). The RU arc never committed: the bubble out-ran the 46px
    // apex, pinned to the ceiling and escaped angry at 5590 — the 8-death
    // family, cleared=1. The yield: when tactic 3's hard pop finds a
    // candidate that pops AND survives its own #7395 tail PAST THE DODGE'S
    // OWN HORIZON (popK > 30 — the gate below), the pop owns the tick — the
    // same handoff seams 1/3 make for the locked slot, priced
    // here on the bubble's own escape deadline instead of a hunter, and
    // promised by the very loop tactic 3 then runs (one copy of the law:
    // hardPopPlan). Every cave without a live pop keeps its census line
    // byte-identical — a doomed ride (no popper) leaves the dodge in charge,
    // and tactic 3's doom hold keeps its premise.
    if (!dodgeYields && near.length && gs.bubbles.some((b) => b.trapped)) {
        const popPlan = hardPopPlan(gs, idx, true)
        // THE GATE (#9484): yield ONLY the pop the dodge cannot price. The
        // dodge's rollout survives 30 ticks (32 for a jump); a pop inside
        // that window the dodge takes itself — the ungated yield fired on
        // L0's opening dance too and moved its pop timings (1138→1117,
        // 2021→1837), the run diverged (deaths 8→10, deep-cave 4→14), the
        // boss hunt lost a hit (3→2). The measured L1 wall is the blind
        // case the yield exists for: LU pops at k=40, past every horizon.
        // THE LATCH (see popLatches): the gate's price decays with the
        // clock; a committed jump's flight does not. Hold the yield while
        // the priced pop is still alive, release the tick it is not.
        let latch = popLatches.get(gs)?.get(idx)
        if (latch && (latch.level !== gs.level || gs.levelT < latch.levelT)) latch = null // new cave or life
        if (latch && !gs.bubbles.some((b) => b.id === latch.id && b.trapped)) latch = null // popped or escaped
        if (latch && !popPlan?.popAlive) latch = null // the pop died: the dodge re-prices this tick
        if (latch) {
            dodgeYields = true
        } else {
            popLatches.get(gs)?.delete(idx)
            if (popPlan && popPlan.popAlive && popPlan.popK > 30) {
                let m = popLatches.get(gs)
                if (!m) { m = new Map(); popLatches.set(gs, m) }
                m.set(idx, { id: popPlan.b.id, level: gs.level, levelT: gs.levelT })
                dodgeYields = true
            }
        }
    }
    if (near.length && !dodgeYields) {
        const candidates = []
        for (const cx2 of [-1, 0, 1]) {
            for (const cy2 of [-1, 0, 1]) {
                if (cx2 === 0 && cy2 === 0) continue
                if (cy2 > 0 && p.onGround && p.y + 8 < H - 2) continue // never drop through our own platform
                if (cy2 < 0 && !p.onGround) continue // no jump in mid-air
                // The dodge's jump must not launch while the hunter owns our
                // row (the drop-guard's own pin law, applied to the dodge): a
                // LU from a grounded row below a converging hot monsta rises
                // through its band and the fall lands back IN it — measured
                // L23 t=383: the distance score picked LU (the rise grows dy,
                // the fall-landing at k≈47 is past the 30-t horizon), apex
                // 162, the fall met the monsta band at t=420 while the
                // grounded line kept the gift window open at t≈398. With the
                // veto the L/R flee remains (the dodge can never end up
                // candidate-less) and the pilot stays grounded for the price.
                // hunter is null in every cave without a converging hot
                // monsta, so those keep their census line byte-identical.
                if (cy2 < 0 && p.onGround && hunter && Math.abs(hunter.y - p.y) < 13) continue
                candidates.push({ left: cx2 < 0, right: cx2 > 0, up: cy2 < 0, down: cy2 > 0, fire: false })
            }
        }
        const t0 = near.sort((a, b2) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b2.x - p.y, b2.y - p.y))[0]
        // dodge-fire is scored by the rollout below: a mid-jump fire that traps
        // inside the horizon wins (cave-1's opening depends on those), but one
        // that traps NOTHING is priced as a stray — a stray walk-blocks the
        // pilot for its whole 260-tick life and the sim's one-owned-bubble gate
        // (mine<1) locks every re-fire (sim.js:300); the L5 wall death was
        // exactly that (#7117).
        if (gs.bubbles.filter((b) => b.owner === p.id).length === 0 && Math.abs(t0.y - p.y) < 12 && t0.state !== 'boss') {
            candidates.push({ left: t0.x < p.x, right: t0.x > p.x, up: false, down: false, fire: true })
        }
        let bestIn = null, bestScore = -Infinity
        let diedBest = null, diedKey = -Infinity
        for (const cand of candidates) {
            const c = clone(gs)
            let score = 0
            let diedAt = -1
            // THE JUMP'S LANDING IS THE HONEST PRICE (#9484). Measured L1
            // death family (probe9: deaths t=5666/7784, a perfect 2118-tick
            // cycle): the dodge commits RU off the shaft floor (144.6,152)
            // over the oncoming zenchan; the flight descends through row 120
            // at x≈177 where the tongling closes ~1.3/t. The kill lands at
            // k=30 — at k=29 the band is |dx|≈14 (sim kills <14, sim.js:659,
            // and both sides keep moving) — ONE STEP past the old 30-t
            // window, so the rollout priced the dance and never the landing.
            // A JUMP commits to a ballistic arc: its landing is the price the
            // candidate makes, and the flight (apex ≈k20) + landing + closing
            // step reaches k≈31 — so jump candidates roll k<32. Grounded
            // candidates commit to nothing (the pilot re-decides every tick),
            // so a hold-death at k=30/31 is a hold artifact and they keep the
            // 30-t window — measured, the blunt 32-for-all perturbed the L0
            // opening into a fall onto the hatching baby (probe8-fix,
            // deaths t=1355/2830 over a baseline that cleared L0 at t=3217).
            // The distance score keeps its k=9/19/29 ticks either way.
            const hz = cand.up ? 32 : 30
            for (let k = 0; k < hz; k++) {
                step(c, roll(cand))
                const cp = c.players[idx]
                if (!cp || cp.deadT > 0 || c.end) { diedAt = k; break }
                if (k % 10 === 9) {
                    let d = Infinity
                    for (const e of c.enemies) d = Math.min(d, Math.hypot(e.x - cp.x, e.y - cp.y))
                    for (const bb of c.blubbas) d = Math.min(d, Math.hypot(bb.x - cp.x, bb.y - cp.y))
                    score += Math.min(d, 150)
                }
            }
            if (diedAt >= 0) {
                const key = diedAt * 100000
                if (key > diedKey) { diedKey = key; diedBest = cand }
                continue
            }
            // a fired bubble that trapped NOTHING inside the horizon is a stray:
            // it walk-blocks the pilot for its whole 260-tick life and the sim's
            // one-owned-bubble gate (mine<1) locks every re-fire (sim.js:300) —
            // the L5 wall death was a mid-jump dodge-fire that sailed over the
            // floor patrol and then shoved the pilot onto it (#7117). Cave-1's
            // mid-jump fires trap inside the horizon (targets are <52px out),
            // so they keep winning; only the never-trapping strays get priced.
            if (cand.fire && c.bubbles.some((b) => b.owner === c.players[idx].id && b.kind !== 'flame' && !b.trapped && !b.dead)) score -= 40
            if (score > bestScore) { bestScore = score; bestIn = cand }
        }
        if (bestIn) {
            // THE DOOR-JUMP IS PRICED, NOT FLED (#7607 stage 8). The 6c ladder
            // took this flight at a column whose straight-up landing prices
            // clear (doorAt: flight clear + standable landing + +48 clearance
            // >= 20). The dodge's own horizontal flee is what un-priced it:
            // measured, all 10 of L22's r10c9 door-takes drifted RIGHT at
            // rise/apex (the row-10 tongling closes 6-22px), carried the pilot
            // past c9's edge (x>159), and dropped it back to row 12 — the climb
            // never committed, the stall breaker ate the cave (6 × Dtongling).
            // The dodge's distance score prefers the drift (away from the
            // walker) and never re-prices the landing the door already priced.
            // While the committed jump is in the air the pilot rises and falls
            // STRAIGHT: the landing column is the priced one. Cleared on landing.
            if (gs._dj) {
                if (p.onGround) gs._dj = null
                else if (gs.levelT - gs._dj.t < 44) bestIn = { ...bestIn, left: false, right: false }
            }
            // THE CLIMB HOP IS STRIPPED ONLY WHILE THE FLIGHT STILL CLIMBS
            // (#8253). Measured L24 t=710-711: the un-stripped LU hop's
            // R-flee (zenchan dy 23 — a PHANTOM, outside the kill band, out
            // of contact reach) carried the pilot off row 12's right edge
            // onto the floor monsta's patrol: the census's whole death
            // family. The strip keeps the flight on its column — but only
            // while the hop's priced landing is still alive, and that is
            // priced on the REAL sim, not guessed: roll the no-input flight,
            // and the strip holds iff the pilot lands on a stand row ABOVE
            // the commit row. A flight that lands back on the commit row,
            // below it, or dies mid-air is the dodge's honest dance to
            // answer. Two measured scopes fall out of that law:
            // 1. SAME LEVEL ONLY. The stamp's levelT resets per cave, so a
            //    previous level's stamp reads NEGATIVE against this level's
            //    clock and the window never expires: measured L4 t=40 — the
            //    level-start drop (never grounded, no fresh stamp possible)
            //    stripped by L3's t=562 stamp (40-562 = -522 < 44), the
            //    landing dance changed, the clear moved (C2959 → C3680).
            // 2. THE FLIGHT MUST CLIMB. Measured L8 t=1039: the climb
            //    dance's RU hop (fresh stamp, levelT 1015) met a tongling
            //    mid-fall; a stripped vertical flight from there lands the
            //    FLOOR at t=1057 — no stand row above at col 12 — and the
            //    next RU re-commit jumped into its lane (Dtongling@1175,
            //    clear C1538 lost). The roll from that state lands the
            //    commit row, so the strip yields and the dodge's L-flee is
            //    the baseline dance that clears. (A threat-geometry gate —
            //    the kill band — was measured first and still corrupted the
            //    L8 dance later (C1601) and stalled L16 into Dblubba@7902:
            //    the strip must promise the LANDING, not referee threats.)
            if (gs._cj) {
                if (p.onGround) gs._cj = null
                else if (gs._cj.lvl === gs.level && gs.levelT - gs._cj.t < 44) {
                    const c = clone(gs)
                    const idle = INP()
                    let climbs = false
                    for (let k = 0; k < 60; k++) {
                        step(c, c.players.map((_, i2) => (i2 === idx ? idle : null)))
                        const cp = c.players[idx]
                        if (!cp || cp.deadT > 0 || c.end) break
                        if (cp.onGround) { climbs = cp.y < platTop(gs._cj.r0) - 8; break }
                    }
                    if (climbs) bestIn = { ...bestIn, left: false, right: false }
                }
            }
            return bestIn
        }
        if (diedBest) return diedBest
    }

    // 3) pop a trapped bubble — the pilot's core loop, and where the old
    //    hand-tuned hop was the ceiling: a trapped passenger escapes at
    //    escapeTicks (ANGRY + chain reset), and a jump only closes ~36px of
    //    air, so hops from dy (-64,-48) whiffed every time and the pilot
    //    watched enemies it had already trapped escape. Now: target by SLACK
    //    (escape countdown minus travel time — the bubble closest to losing
    //    its passenger first, but never one it cannot reach); take the cheap
    //    ballistic pop when the geometry is kind; otherwise roll the REAL sim
    //    per candidate input (the dodge's own lesson) and take the one that
    //    pops first, alive.
    const trapped = gs.bubbles.filter((b) => b.trapped)
    if (trapped.length) {
        const trappedOf = (b) => gs.enemies.find((e) => e.id === b.trapped)
        const distTo = (bb) => Math.hypot(bb.x - p.x, bb.y - p.y)
        const rush = gs.blubbas.length > 0 // Blubba is here: nearest pop, no cross-map saves
        const b = trapped.sort((x, y) => {
            if (rush) return distTo(x) - distTo(y)
            const sx = CFG.escapeTicks - (trappedOf(x)?.trapT ?? 0) - distTo(x) / 1.3
            const sy = CFG.escapeTicks - (trappedOf(y)?.trapT ?? 0) - distTo(y) / 1.3
            const rx = sx >= 0, ry = sy >= 0
            if (rx !== ry) return rx ? -1 : 1 // reachable before it escapes, first
            return rx ? sx - sy || distTo(x) - distTo(y) : distTo(x) - distTo(y)
        })[0]
        const dx = b.x - p.x, dy = b.y - p.y
        const reachX = b.r + CFG.popR - 4 // the sim's pop-contact x window
        // A) ballistic shortcuts — the sim pops on contact, no input needed
        if (Math.abs(dx) < reachX && Math.abs(dy) < 13) return inp // already touching
        if (Math.abs(dx) < reachX && p.onGround && dy < -8 && dy >= -48) {
            // jump window: the rise closes 4.4t-0.11t² against the bubble's
            // 0.42t float — from dy -48 the apex grazes the contact band,
            // from shallower than -8 the bubble is already at head height
            //
            // #7395: this is a commit, and commits scan (#7315's rule). The
            // rise crosses the row ABOVE — a walker parked there is outside
            // the dodge's dy<24 band by design (#7138: it cannot touch a
            // grounded pilot) but sits in the apex kill corridor: the L4
            // tArr-2475 death pop-jumped RU under a r6 zenchan at dy 32 and
            // met it mid-rise; the dodge then rolled every candidate as a
            // death, honestly, two ticks late. Scan the flight like 1b —
            // floaters by their exact sweep (widened by the jump's drift
            // toward the bubble), the rest by the radial gate — and fall
            // through to the rollout (B) when threatened: it prices the jump
            // (and the wait) on the real sim, same tick.
            const arc = huntArc(p, 56)
            let land = arc.length - 1
            for (let k = 2; k < arc.length; k++) if (arc[k] >= p.y) { land = k; break }
            let popThreat = false
            for (const o of free) {
                if (o.state === 'float') {
                    const op = floatPath(o, gs.levelT, land)
                    for (let t = 0; t <= land; t++) {
                        if (Math.abs(op[t].x - p.x) < 14 + Math.abs(dx) && Math.abs(op[t].y - arc[t]) < 13) { popThreat = true; break }
                    }
                } else if (o.y > p.y - 60 && o.y < p.y + 13 && Math.abs(o.x - p.x) < 120) {
                    popThreat = true
                }
                if (popThreat) break
            }
            if (!popThreat) {
                inp.up = true
                if (dx > 4) inp.right = true
                else if (dx < -4) inp.left = true
                return inp
            }
        }
        if (Math.abs(dy) < 13 && Math.abs(dx) <= 26) {
            if (dx > 0) inp.right = true
            else if (dx < -4) inp.left = true
            return inp // level with it: walk in
        }
        // C) ceiling reach — a trapped bubble that out-rises the jump parks at
        //    the ceiling (FIELD_Y0+18) and drifts along it; from below the
        //    44px apex never crosses its band, and held-input rollouts cannot
        //    express the multi-hop climb (the Level-0 chain: the pilot
        //    dithered under a row-1 bubble for 80 ticks until it escaped
        //    ANGRY). Route to the nearest stand cell whose jump window opens
        //    on the bubble — BFS walks the climb, A pops on arrival.
        if (dy < -48) {
            const climb = climbTarget(gs, pr, pc, b)
            // DOOM HOLD (#8253) — the measured L24 chain's last link. With
            // the bubble above every row's reach (aboveEveryWindow, -58 =
            // true apex+contact) the climb search above skipped EVERY row —
            // climb is null by construction — and the rollout below can
            // never see a pop: its distance score instead BOUNCES the pilot
            // (every jump survives the horizon and closes air on an
            // unreachable bubble) — 90 ticks of corner bouncing, then the
            // fall onto the floor monsta at t=877. The deadline gate (>64,
            // past the horizon cap) keeps this off every tick where the
            // rollout still sees the escape — L3's ≈13 never reaches it.
            // The honest price is the wait: hold the row (INP() = stand)
            // until the passenger escapes ANGRY (chain reset — an enemy the
            // pilot can answer beats a corner the pilot cannot). The hold is
            // only honest while the DODGE keeps owning anything that can
            // touch the frozen pilot — and that is a premise the yielding
            // seams must keep: seam 1 yielded it unconditionally (the hot
            // floor monsta at dx≈1 kept the hunter alive through the whole
            // L24 t=816-870 freeze) and the hold died to a floater sweep
            // (sim.js:496 moves y by sin·0.55 every tick, so a dy≥13 gate is
            // stale by one step of floater motion). Both seams now take the
            // row-lock law under the doom gate: the dodge re-owns the tick a
            // floater/boss is near or a walker crosses into |dy|<13.
            if (!climb && p.onGround && aboveEveryWindow(gs.lv, b)
                && CFG.escapeTicks - (trappedOf(b)?.trapT ?? 0) > 64) {
                // THE BLUBBA RELEASE (#9484 wall #2). The hold's premise
                // prices the escape against the DODGE's world — and Blubba
                // is outside it: he lives in gs.blubbas, never gs.enemies,
                // so free/near/dodge do not see him and the dodge
                // deliberately excludes him as a trigger. Measured L2 (the
                // census's 16 × blubba@6993): trap 6902, hold entry 6953
                // with escape-left 248, Blubba at d=61.6 closing 1.3/t —
                // contact at 6990, death 6993, 209 ticks before the rescue
                // the hold was waiting for. The hold is honest only while
                // the escape beats the contact; when it does not, the
                // freeze IS the death and standing is not a strategy.
                // Release falls to hardPopPlan below, which steps the REAL
                // sim with Blubba in it (rush mode, td includes blubbas):
                // the stand prices as the death it is (contact inside the
                // 70-tick horizon) and the flight survives it — the priced
                // release target is the rollout's survive-longest pick.
                // The honest verdict on this wall: the release delays the
                // L2 death (~6993 → ~7172) but does not prevent it — the
                // poppable window at trap time (6902-6925, above=n) was the
                // winnable move and the rollout hopped off it instead;
                // that squander is the next wall's trace, not this rule's.
                const escapeLeft = CFG.escapeTicks - (trappedOf(b)?.trapT ?? 0)
                const contactFirst = gs.blubbas.some((bl) => {
                    const d = Math.hypot(p.x - bl.x, p.y - bl.y)
                    return (d - 12) / (bl.spd || CFG.blubbaSpd) < escapeLeft
                })
                if (!contactFirst) return inp
            }
            if (climb) {
                const here = climb.r === pr && Math.abs(climb.c - pc) <= 1
                if (!here) {
                    // The boss owns the air above: the climb's first hop would
                    // rise into it (the 1868 death — a pop climb from row 12
                    // met a dip at 146 with the apex at 156; the 2122 death — a
                    // row-8 climb met the bob at 84 with the apex at 92 — the
                    // boss tracking the column the whole way up). The pilot is
                    // SAFE on the row — so HOLD and wait the boss out rather
                    // than steer blind; the rollout below would price the jump
                    // as a death but then walk the pilot sideways into a
                    // patroller (the pulppul@2511 death). An escape is not a
                    // death; a climb into the boss is.
                    const boss = gs.enemies.find((e) => e.kind === 'boss')
                    if (boss && climb.r < pr && bossJumpThreat(gs, p, boss)) return inp
                    // THE CLIMB'S WALKER BAND (#8614) — the walker costume of
                    // the same law, and the measured L25 wall: the ceiling
                    // climb's blind steer re-jumped col 4 through row 8's band
                    // while zenchan#517 walked its cols 4-10 span into the
                    // contact band (six byte-identical zenchan@2369 deaths,
                    // dx 5.3 at contact). But the climb chases a bubble on the
                    // 300-tick escape clock: HOLDING for the patrol window
                    // loses the bubble to an angry escape (measured: the L14
                    // zenchan@481 regression — the held pilot missed the pop,
                    // the escape chained, the fall met the angry zenchan). The
                    // honest price is the rollout below, not a hold: it steps
                    // the REAL sim per candidate inside the deadline horizon,
                    // so the fatal jump prices as the death it is and the
                    // surviving candidates (walk, wait, pop from here) win —
                    // the same instrument that owns the pop from the climb
                    // row. Price the flight with 6a's own scan first (the
                    // exact arc, the walked patrol, the span bounce, the
                    // tongling charge); when it says threatened, fall through
                    // instead of steering blind. The veto prices the sim's own
                    // contact band (14) — the ranking keeps its 18 slack, a
                    // false fire here only delegates the tick to the rollout.
                    // The drift convention is the leg's own: in-column hops
                    // have no drift, out-column hops drift toward the column.
                    const inCol = Math.floor(p.x / CELL) === climb.c
                    // THE CLIMB'S CLOCK (#8667) — the flight threat above prices
                    // the corridor as it IS; this prices the corridor as it will
                    // be when the escape clock runs out. A hop lands in ~32-36
                    // ticks (jumpV 4.4 / gravity 0.22: apex at +20, the fall
                    // back through the target row at +32 for two rows, +36 for
                    // one), so climb.len hops cost ~36·len ticks — and the pop
                    // needs the pilot ON the row before the escape, not after
                    // it. L28's ×6 zenchan@402 wall: the bubble rose out of
                    // row 9's window at t=364 (w = -47.7 → -48) and climbTarget
                    // switched to row 7 — three hops (r13→r11→r9→r7, ~108
                    // ticks) with 38 ticks of clock left. The pop could never
                    // happen: the committed LU hop fell 2px short of row 10's
                    // stand line, and the 37-tick descent met the escapee
                    // materialized on the floor at t=402 — the escape clock and
                    // the landing tick were the same tick, six byte-identical
                    // deaths. When the route cannot beat the clock the climb is
                    // not a climb, it is a stroll into the pincer: fall through
                    // to the rollout, which prices the stand that survives the
                    // horizon (and tactic 6 owns the post-escape fight).
                    const clock = CFG.escapeTicks - (trappedOf(b)?.trapT ?? 0)
                    const tooLate = climb.r < pr && climb.len * 36 > clock
                    const threatened = (climb.r < pr && p.onGround
                        && climbFlightThreat(gs, p, inCol ? p.x : climb.c * CELL + HALF, 14)) || tooLate
                    if (!threatened) {
                        steer(gs, p, pr, pc, climb.r, climb.c, inp)
                        // THE CLIMB HOP IS COMMITTED, NOT FLED (#8253). Measured
                        // L24 t=710: this steer's LU left row 12 — and at t=711
                        // the row-10 zenchan tripped the near filter MID-AIR
                        // (dy 23, hypot 26), the dodge re-owned (seam 6's
                        // onGround gate cannot protect a flight), and its
                        // R-flee carried the pilot off row 12's right edge onto
                        // the floor monsta — the census's whole death family.
                        // The stamp arms the dodge's strip (above) for this
                        // flight; the strip's two scopes — same level only, and
                        // the flight must CLIMB — are each one measured loss
                        // (L4's stale cross-level stamp, L8's floor-landing
                        // dance). r0 is the commit row: the strip rolls the
                        // no-input flight and holds only while the pilot lands
                        // on a stand row ABOVE it.
                        if (inp.up && p.onGround) gs._cj = { t: gs.levelT, lvl: gs.level, r0: pr }
                        return inp
                    }
                    // threatened: the flight is priced — fall out of the !here
                    // block to B) the hard pop; the rollout steps the real sim
                    // inside the deadline horizon and prices the fatal jump as
                    // the death it is.
                }
                // on the climb row already: the rollout below owns the hop —
                // its {up,±} candidates drift toward the bubble and the REAL
                // sim decides the pop (walking closer cannot close dy, and
                // nudging x off the platform edge drops the climb)
            }
        }
        // B) the hard pop — the bubble rises and sine-drifts while the pilot
        //    routes across tiers, so hand-drawn intercepts lose to the box.
        //    The rollout lives in hardPopPlan (#9484): seam 7 prices the
        //    dodge's yield on the same loop, so the promise and the action
        //    are one copy of the law.
        const plan = hardPopPlan(gs, idx)
        if (plan && plan.bestIn) return plan.bestIn
        if (plan && plan.diedBest) return plan.diedBest
        // nothing worked inside the deadline: route under it anyway (the old
        // steer) — the next decide re-targets whatever is left
        const bc = clamp(Math.floor(b.x / CELL), 0, COLS - 1)
        const rows = []
        for (let r = 1; r <= FLOOR_ROW; r++) if (stand(gs.lv, r, bc) && platTop(r) - 8 >= b.y - 18) rows.push(r)
        const tr = rows.length ? rows[0] : clamp(Math.floor(b.y / CELL), 1, FLOOR_ROW)
        steer(gs, p, pr, pc, tr, bc, inp)
        return inp
    }

    // 4) loot when close (letters and lightning outrank fruit). Once the
    //    HURRY UP warning is out, Blubba lands in hurryTicks: only lightning
    //    (zap = roster-wide clear) is worth the detour — fruit can wait for
    //    a calmer cave.
    const rank = { lightning: 0, letter: 1, power: 2, fruit: 3 }
    const warnRush = gs.blubbaWarned && !gs.blubbas.length && !gs.door.open
    const loot = gs.items.filter((it) => Math.hypot(it.x - p.x, it.y - p.y) < 90 && !gs.blubbas.length && (!warnRush || it.kind === 'lightning'))
    if (loot.length) {
        const it = loot.sort((a, b) => rank[a.kind] - rank[b.kind] || Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]
        const tr = clamp(rowFeet(it.y + 6), 1, FLOOR_ROW)
        const tc = Math.floor(it.x / CELL)
        if (tr === pr && tc === pc && Math.abs(it.y - p.y) < 13 && Math.abs(it.x - p.x) >= 8) {
            // same cell but out of reach: pickup needs |dx|<11 (the sim) and
            // steer no-ops on the same cell — the letter stall (the pilot
            // stood 13px from a letter, EMPTY input, for 200 ticks). Nudge x.
            if (it.x > p.x) inp.right = true
            else inp.left = true
            return inp
        }
        steer(gs, p, pr, pc, tr, tc, inp)
        return inp
    }

    // 5) door first if open
    if (gs.door.open) {
        steer(gs, p, pr, pc, clamp(rowFeet(gs.door.y + 12), 1, FLOOR_ROW), Math.floor(gs.door.x / CELL), inp)
        return inp
    }

    // 5b) THE FLOATER POSTURE (#7607 stage 8) — the measured L3 wall, the
    // census's first first-presentation death under the cave-clock law. All
    // five walkers cleared by lt=925; the survivor was the floating pulppul
    // (sweep band y 28-85), and for the next 6000 ticks NO law owned the
    // state: 1b's hunt could not commit from any row the pilot stood on (the
    // sweep bottoms 35 px above row 7 — the highest shelf), the engage fire
    // branch needs |e.y - p.y| < 14 and the sweep never reaches a stand
    // band, 6a prices waiting for WALKERS only, and tactic 6's floatRow chase
    // steered at the floater's COLUMN — which walks off the shelf edge
    // whenever the sweep drifts past it (the goal cell is not standable, BFS
    // answers null, the fallback walks right — off the platform). The pilot
    // roamed rows 6-13 for 6000 ticks while the committable shelf (row 7
    // c9-13, where huntPlan commits at some phase every ~100-400 ticks —
    // probe-bb-floatcommit.mjs) sat 2 cells away. Blubba arrived on budget
    // and collected. The posture: when the only free enemies are floaters
    // HIGH above the pilot (1b's own grounded gate) and the hunt cannot
    // commit from here, walk to the nearest cell the hunt's OWN geometry
    // commits from — huntPlan on a synthetic grounded pilot, sampled over
    // the sweep window — and HOLD: 1b commits the moment the phase aligns.
    // The dodge (2) still owns anything closing within 52 px; the hold is
    // empty input, never a refusal to move. Grounded, no owned bubble,
    // Blubba far, no pop debt — the same gates as 1b/1c. Water caves keep
    // the old tactics (the hunt's geometry is out of scope there, #7315).
    {
        const ownsBubble = gs.bubbles.some((b) => b.owner === p.id && b.kind !== 'flame')
        const blubbaNear = gs.blubbas.some((bb) => Math.hypot(bb.x - p.x, bb.y - p.y) < 70)
        const popDebt = gs.enemies.some((e) => e.state === 'trap' && e.trapT > CFG.escapeTicks - 120)
        if (p.onGround && !gs.lv.water && !ownsBubble && !blubbaNear && !popDebt
            && free.length && free.every((e) => e.state === 'float' && e.y < p.y - 20)) {
            const roster = free.map((e) => e.id).sort().join(',')
            let posture = gs._fposture
            // THE POSTURE EXPIRES WITH THE WINDOW IT PROVED (#8635): the scan
            // prices commit geometry over [scannedAt, scannedAt+900] only —
            // the floater's x-center drifts (L25: 186 → 59 in 600 ticks) and
            // a column's promise dies with the phase. The old cache was keyed
            // {level, roster} alone, so the hold outlived its proof by 6900
            // ticks: L25's pilot stood pc=9 on the c9 promise of t≈4300
            // while the fresh reality had drifted to r8[4-8], and the hold
            // outlived its proof until Blubba collected at 11317. Re-scan
            // when the window has run.
            if (!posture || posture.level !== gs.level || posture.roster !== roster
                || gs.levelT - posture.scannedAt >= 900) {
                // the hunt's own scan, on a synthetic grounded pilot at every
                // standable cell, over the sweep window (step 6: the windows
                // run 40-200 ticks wide, probe-bb-floatcommit). Cached per
                // roster AND window — the set is phase-stable over the
                // sweep period, not past it (#8635).
                const cells = []
                const paths = free.map((e) => floatPath(e, gs.levelT, 900))
                const fake = { lv: gs.lv, levelT: gs.levelT }
                for (let r = 1; r <= FLOOR_ROW; r++) {
                    for (let c = 0; c < COLS; c++) {
                        if (!stand(gs.lv, r, c)) continue
                        const hp = { x: c * CELL + 8, y: platTop(r) - 8, onGround: true, vy: 0, inWater: false }
                        let commit = false
                        for (let k = 0; k < 900 && !commit; k += 6) {
                            fake.levelT = gs.levelT + k
                            for (let fi = 0; fi < free.length; fi++) {
                                const ePh = { ...free[fi], x: paths[fi][k].x, y: paths[fi][k].y }
                                // prove=false: the audit prices COMMIT GEOMETRY on a
                                // synthetic state (no players, no bubbles — the real
                                // sim cannot step it). The pop-proof gate runs at the
                                // commit itself (1b), on the live state.
                                if (huntPlan(fake, hp, ePh, undefined, false)) { commit = true; break }
                            }
                        }
                        if (commit) cells.push({ r, c })
                    }
                }
                posture = { level: gs.level, roster, scannedAt: gs.levelT, cells }
                gs._fposture = posture
            }
            if (posture.cells.length) {
                // ON the posture: hold — falling through to the engage would
                // chase the floater's column off the shelf edge (the wall).
                // The pilot's OWN column, not a neighbour's (#8635): the
                // scan's commit is px-tight at the cell's centre (c*CELL+8),
                // and |Δc| ≤ 1 stranded L25's pilot 15 px from the only
                // committing column — c8's promise never opened from pc=9's
                // x while the hold read it as "on posture". One column off
                // is a steer away (below), not a hold.
                if (posture.cells.some((cell) => cell.r === pr && cell.c === pc)) {
                    // PX-HONEST HOLD (#9484): the scan proves the commit at
                    // the cell CENTRE (c*CELL+8) and the trap window is
                    // px-tight — an 8 px offset failed the live hunt for 358
                    // straight ticks while Blubba converged (Dblubba@6958:
                    // the pilot held pc=6 at px=96, the proof lived at 104,
                    // and steer-to-own-cell is a stand-still, so the hold
                    // had no way home). Hold only at the proven px;
                    // otherwise walk to centre. 1b runs first and owns any
                    // commit that opens mid-walk.
                    const cen = pc * CELL + 8
                    if (Math.abs(p.x - cen) > 2) {
                        if (p.x < cen) inp.right = true
                        else inp.left = true
                        return inp
                    }
                    return inp // hold — empty input; 1b owns the commit
                }
                let best = null
                for (const cell of posture.cells) {
                    const d = Math.abs(cell.c - pc) + Math.abs(cell.r - pr)
                    if (!best || d < best.d) best = { ...cell, d }
                }
                steer(gs, p, pr, pc, best.r, best.c, inp)
                return inp
            }
            // empty posture — the sweep tops every shelf: the old tactics stand.
        }
    }

    // 6) engage nearest enemy: line up and blow. The boss is NOT a walk
    // target (#7321): steering to its row walked the pilot into the sweep —
    // the column track held it overhead and the bob collected (7 of the 9
    // L20 deaths how=boss with hp=3 every time; the engage fire window
    // |dy|<14 never opened on a boss that bobs ±30 and dips +60). The hunt
    // (1c) owns the boss; the roster keeps the engage.
    const engage = free.filter((x) => x.kind !== 'boss')
    if (engage.length) {
        const byDist = engage.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
        const e = byDist[0]
        const targetRow = e.state === 'walk' ? clamp(e.span.row, 1, FLOOR_ROW) : e.state === 'float' ? floatRow(gs.lv, e.y) : clamp(rowFeet(e.y + 8), 1, FLOOR_ROW)
        // fire whenever roughly aligned horizontally — but only ON THE GROUND:
        // a bubble blown mid-fall/mid-jump sails at the wrong height, never
        // traps, and the sim allows ONE owned bubble at a time (mine<1), so a
        // stray bubble bounces for its whole 260-tick life, blocking every
        // re-fire AND its own max-size body shoves the pilot back (sim.js
        // walk-block) — the pilot stood on L2's floor row for 5000 ticks
        // firing nothing while four floor zen-chans went unpopped (#7117).
        // THE ROW-LOCKED HUNTER LAWS (#8253 A+B). Measured L24 t=937-1061:
        // a row-8 pilot on the door shelf, the hot monsta hunter pinned 80px
        // BELOW it on the floor — outside the fire band (un-fireable: dy 80),
        // outside seam-2's row alignment (never opens), and the drop guard
        // holding the ledge because the hunter's span-clamped price owns every
        // landing column. The engage then deadlocked twice over: the geometry
        // gate read the NEAREST enemy (a row-10 monsta, dy 32, unfireable) and
        // vetoed the fire even with a pulppul floater 82px off IN the band
        // (law B); and the #7607 identity veto refused any non-hunter gift
        // while that hunter lived — a hunter on ANOTHER row is pinned to its
        // span row (sim.js) and cannot close a row-band fight, it can only
        // wait (law A). Both laws arm ONLY in that configuration — a hot
        // hunter outside |dy|<14 — so every hunter-less cave and every
        // in-lane convergence (L23's fight, #7607's whole census line) keep
        // their old behavior by construction. Law B: the fire reads the
        // nearest enemy that PASSES the geometry gate (the nearest keeps
        // owning targetRow and the steer). Law A: the identity veto yields to
        // the PRICE — the corridor is still rolled on the real sim, because a
        // row-band overlap from an adjacent row can cross the flight (the
        // deflect risk is the price's job, not the identity's).
        const hunterLocked = !!hunter && Math.abs(hunter.y - p.y) >= 14
        const fireable = (x) => p.onGround && Math.abs(x.y - p.y) < 14 && Math.abs(x.x - p.x) < 130
        let ef = e
        if (hunterLocked && !fireable(e)) {
            const alt = byDist.find(fireable)
            if (alt) ef = alt
        }
        if (fireable(ef) && !gs.bubbles.some((b) => b.owner === p.id)) {
            // While the hot hunter converges the engage's gift is priced too
            // (#7607 stage 8 — the L23 deflect re-arms here: the nearest
            // walker was moving AWAY and a second one behind it crossed the
            // flight first, trapping the wrong enemy and locking the slot the
            // seam-2 gift needed). No hunter: the old bare fire stands — every
            // cave without a converging hot monsta keeps its census line.
            // And a WALKER is never the gift while the hunter converges
            // (#7607 stage 8, measured): the price said "z8 traps" and it was
            // TRUE — and the pilot still died of the lock. A trapped walker
            // rides 300t while the monsta closes in ~40t; the slot gate
            // (mine<1) locks every re-fire. t=366 RF → trap z8 t=379 → LU
            // fall → contact t=422, all three attempts. Seam 2 owns the
            // hunter's gift and re-prices the corridor every tick; the
            // engage holds until the geometry frees it. Only the hunter
            // itself, priced, may fire through the convergence.
            // (law A's gate, below: row-locked hunter → the price alone
            // guards the gift; hunter absent or in-lane → #7607 stands.)
            const gift = { left: ef.x < p.x, right: ef.x > p.x, up: false, down: false, fire: true }
            const fireOk = !hunter
                || (!hunterLocked && ef.id === hunter.id && firePricesHit(gs, idx, gift, ef.id))
                || (hunterLocked && firePricesHit(gs, idx, gift, ef.id))
            if (fireOk) {
                inp.right = gift.right
                inp.left = gift.left
                inp.fire = true
                return inp
            }
        }
        // 6a) THE CLOCK PRICES WAITING (#7607): the linger clock punishes
        // stalling — the pilot's own holds carry the same price. progressT is
        // the cave clock of the last trap/pop; a cave silent for stallTicks
        // has its engage guards limit-cycled into holding (the measured wall:
        // L7 held the left corner 6300t after one opening pop while the
        // budget ran out — the same room clears in 720t once the hunt
        // commits). When the price bites — nothing trapped waiting to pop
        // (tactic 3 owns those), the door shut (tactic 5 returned earlier) —
        // the hold guards yield: commit to the nearest walker's row by BFS.
        // Stage 2 (#7607) fixed the commit's guards, not its pick: the old
        // best-clearance pick could land the pilot FAR from a cornered walker
        // — L7 parked at d≈190, outside the 130px fire range, for the whole
        // 5294-tick cycle — and the flat 34px head veto killed every cell of
        // a cornered walker's own span (r11 c1-3 on L7), so no landing existed.
        // The pick stays max-clearance (a "closest" pick limit-cycled the
        // deep-cave cluster); what changed: a HARD fire-range gate (the cell
        // must be within 130px of some point of the walker's patrol span, or
        // the commit can never shoot it), a DIRECTIONAL head guard (16px
        // contact floor always; inside 34 only when the walker's heading moves
        // away), ground-only (the airborne leg is #7395's commitment), and a
        // BOSS guard — 6a stands down while a boss lives, because the priced
        // commit mid-boss-hunt walked the pilot into the dive (L20: boss
        // contact at levelT=2644 on every retry without it, a clean 0-death
        // clear with it).
        // The dodge rollout owns anything closing after the landing; a held
        // row at zero budget is a death row, and the priced risk is the
        // arcade's own answer. Thinking is never priced — thinking traps.
        // THE COMMIT TARGET (#9484): the stall hunt reads the WALK ROSTER,
        // not the nearest enemy. Measured L1: the pulppul was nearest for
        // 4400 straight ticks, `e.state === 'walk'` never opened, and the
        // clock collected. stallWalker is the nearest free walker (adult or
        // baby — babies are 'walk' with a priced span); when it is not the
        // nearest enemy, the commit re-derives its row from IT, never from
        // the floater's hover. No stall (or no walker): the old gate stands
        // byte-identical — `ce` falls back to `e` and the stall conditions
        // below still veto a non-stalled cave.
        const ce = stallWalker || (e.state === 'walk' ? e : null)
        const cRow = ce ? (ce.span ? clamp(ce.span.row, 1, FLOOR_ROW) : clamp(rowFeet(ce.y + 8), 1, FLOOR_ROW)) : -1
        if (p.onGround && ce && cRow !== pr
            && !gs.bubbles.some((b) => b.trapped)
            && !gs.enemies.some((x) => x.kind === 'boss')
            && clockBites) {
            const sx0 = ce.span ? ce.span.c0 * CELL : ce.x - 8
            const sx1 = ce.span ? (ce.span.c1 + 1) * CELL : ce.x + 8
            // The commit's flight is the ROUTE'S FIRST HOP from the current
            // cell — steer hops the BFS path, it never walks to the cell
            // first (measured: L22 t=949 priced the far cell's OWN column
            // clear and steer hopped from the current column straight into
            // the charge lane — apex 169.8, deep in the row-10 band, the
            // priced lane never flown). Price the hop the pilot actually
            // makes; threatened, no cell is committable — the ladder (6c,
            // the same price on the same route) owns the climb from here.
            let firstHopThreat = false
            if (cRow < pr) {
                const route6a = bfsPath(gs, pr, pc, cRow, clamp(Math.floor(ce.x / CELL), 0, COLS - 1))
                let legC = -1
                if (route6a && route6a.length) {
                    const nk = route6a[0]
                    if (Math.floor(nk / 100) < pr) legC = nk % 100
                }
                firstHopThreat = legC >= 0 && climbFlightThreat(gs, p, legC * CELL + HALF)
            }
            let bestC = -1, bestClear = -1
            for (let c = 0; c < COLS && !firstHopThreat; c++) {
                if (!stand(gs.lv, cRow, c)) continue
                const cx = c * CELL + 8
                const dx = cx - ce.x
                // fire-range gate: gap from the cell to the patrol span. The
                // walker turns at the span edges, so gap < 130 means the
                // walker WILL pass within firing distance of this cell.
                if (Math.max(sx0 - cx, cx - sx1, 0) >= 130) continue
                // directional head guard: contact kills at |dx|<14 (16 is the
                // band plus slack) — always. Inside 34 the cell is only safe
                // when the walker's own heading moves AWAY from it; a walker
                // walking toward the cell owns it.
                if (Math.abs(dx) < 16) continue
                const away = (dx > 0 && ce.dir < 0) || (dx < 0 && ce.dir > 0)
                if (Math.abs(dx) < 34 && !away) continue
                // (the flight-window price of stage 3 moved UP to the
                // first-hop gate: the hop the pilot actually makes, not a
                // column it never jumps from — #7607 stage 8's t=949
                // measurement. The tick+48 clearance below still prices the
                // landing.)
                let clear = Infinity
                for (const w of free) {
                    if (w.state !== 'walk' || !w.span || w.span.row !== cRow) continue
                    // the same patrol speeds the drop-guard projects (#7605's
                    // monsta rides monstaSpd while hot — the price sees them too)
                    let sp = w.baby ? CFG.babySpd : w.kind === 'tongling' ? 1.0 : w.kind === 'monsta' && w.hot ? CFG.monstaSpd : 0.55
                    if (w.snail) sp = 0.3
                    sp *= w.angry ? CFG.angryMul : 1
                    // SWEEP, not a snapshot (#9484's death family): the old
                    // tick+48 read was blind to a walker that CROSSES the cell
                    // mid-window — the L1 retry loop died every time on a
                    // tongling that passed the landing at tick+12 while the
                    // snapshot put it 36px beyond. The swept interval (span-edge
                    // turn included) prices the whole window; the ≥20 threshold
                    // and the max-clearance pick keep their old meanings.
                    const wlo6 = w.span.c0 * CELL + HALF, whi6 = w.span.c1 * CELL + HALF
                    const d6 = sp * 48
                    const leg6 = w.dir > 0 ? whi6 - w.x : w.x - wlo6
                    let slo, shi
                    if (d6 <= leg6) { const x1 = w.x + w.dir * d6; slo = Math.min(w.x, x1); shi = Math.max(w.x, x1) }
                    else { const E = w.dir > 0 ? whi6 : wlo6; const x2 = E - w.dir * (d6 - leg6); slo = Math.min(w.x, x2); shi = Math.max(w.x, x2) }
                    clear = Math.min(clear, Math.max(slo - cx, cx - shi, 0))
                }
                // safest valid cell wins (best projected clearance) — the
                // fire-range gate above already guarantees it is shootable, so
                // the pick stays the OLD max-clearance rule, never "closest":
                // closing on the walker is what limit-cycled the deep-cave
                // cluster (idx 21 held 7174t and died zenchan under a closest
                // pick; max-clearance holds it at the shallow baseline).
                if (clear > bestClear) { bestClear = clear; bestC = c }
            }
            // the landing must actually be clear: a cell a walker owns at the
            // projection tick is a death, not a commit (#7607's first cut
            // measured the band — contact kills at |dx|<14, so 20 is the
            // band plus slack). No clear cell → the old guards stand.
            if (bestC >= 0 && bestClear >= 20) { steer(gs, p, pr, pc, cRow, bestC, inp); return inp }
        }
        // THE COLUMN TRACK (#9484): when the stall hunt is armed the fallback
        // column reads the WALKER — tracking the nearest enemy's column was
        // the wander itself (the pulppul hovered at x=206-248 and the pilot
        // paced its edges for 4400 ticks, zero fires). No stall: old line.
        const tc = clamp(Math.floor((stallWalker || e).x / CELL), 0, COLS - 1)
        // 6c) THE CLIMB PRICES ITS ROUTE (#7607 stage 8 — the L22 density
        // wall). The measured wall: GRAVEYARD 02 opens with the floor pair
        // trapped and popped (t=62-233), and every survivor then sits on
        // rows 6/8/10 — the fire branch is same-row only, so the cave is
        // won by the ladder: floor → row 12 (walker-free) → row 10 → row 8
        // → row 6. The hop-optimal BFS picked the LEFT door (the (13,2)→
        // (12,4) jump edge — one hop, against twelve walking right), and
        // the left door sits INSIDE the row-10 patrol span [40,152]: every
        // floor→row-12 hop crosses the row-10 contact band (155-181) for
        // ~19 ticks at apex 172, a tongling closes head-on at 1.0, the
        // dodge rollout prices the continuation as the apex death it is and
        // flips the leg to L — the airborne commitment's own law (#7395:
        // the gates priced the jump before it started) honored by nobody,
        // because the generic steer never priced it. The flip lands the
        // pilot back at the wall; the cycle repeats every ~64 ticks until
        // the stall breaker's blind commit clips a tongling at the apex
        // (6 × Dtongling@2785, maxSil 2551 — the census's new end).
        // The window census (probe-bb-l22win) says the patrol owns its span
        // and NOT the room around it: straight-up flight lines at floor
        // c10-c14 (x ≥ 168) stay clear of every walker the whole window
        // (walkers ≤ 152, +18 band = 170), and a straight-up jump from
        // c10-c14 LANDS on row 12 (c4-14) — the clear door a hop-count BFS
        // never picks. So the climb becomes a priced ladder: when the
        // route's next node is the jump, price the flight
        // (climbFlightThreat's own law, breaker included); threatened, walk
        // this row — walkers are pinned to their span rows, the hold's own
        // premise — to the nearest DOOR: a column whose straight-up flight
        // prices clear, whose row above holds a standable landing (pr-1,
        // else pr-2), and whose landing cell clears the +48 projection ≥ 20
        // (6a's law). Standing on a door, take it straight up. No door on
        // the row: hold — the clock still prices, and the breaker still
        // yields the priced-risk commit at four prices. Doors are the
        // STRAIGHT-UP, same-column kind: the census's r12c13/c14 "99% open"
        // was overcounted — 33px of drift cannot reach row 10's c2-9 from
        // x=216 — and a drifting door hands the airborne leg to the dodge's
        // flip (#7395's wall).
        // THE ARM IS THE CAVE CLOCK (#7607 stage 8's measured wall).
        // The first cut armed on every threatened climb — and L2 died: its
        // generic climb clears at t=880 with sil under 600, but the door
        // walk landed the pilot on row 11's patrolled column early and the
        // late melee took it (3 × Dzenchan@1081). The sil ≥ stallTicks gate
        // is the fix — L2 never gets there (L8's 640 is the one graze, and
        // the census owns its verdict). The delay to TWO prices (1200) was
        // built to keep L20's "sil=600 6a recovery" — but that recovery was
        // never 6a's: 6a stands down while a boss lives (#7321), L20's clear
        // is the boss hunt's own, and the unguarded 6c at 1200 broke it (a
        // 3-attempt sil=9381 hang; the boss guard below restored C4559).
        // And with the VERTICAL flight price, 6a rejects EVERY row-10 cell
        // of L22's floor — the patrol span [40,152] owns c2-9 whole — so the
        // fall-through hands the pilot to the generic steer's unpriced jump,
        // which dies in the band before a 1200 arm can engage (3 ×
        // Dzenchan@1151, sil=918). The door walk arms on 6a's OWN clock:
        // when the climb prices threatened and 6a has no cell, the ladder
        // takes the wheel — the generic steer's unpriced hop is #7395's wall
        // and it is nobody's answer. A leg that prices CLEAR falls through
        // to the generic steer — the proven commit.
        // THE BOSS GUARD is 6a's own law (#7321, planner's 6a header): the
        // priced ladder is the WALKER caves' answer — a boss cave's hunt owns
        // the cave, and 6c holding or door-walking mid-hunt breaks its
        // progress (measured: L20's baseline C4559 clear became a 3-attempt
        // sil=9381 hang — the hold starved the hunt of its trap window and
        // the generic steer never recovered). No boss, no ladder.
        // THE LADDER READS THE WALK ROSTER TOO (#9484): same disease as 6a's
        // old gate — the nearest enemy was a floater, so the climb ladder
        // never armed while the cave went silent. ce/cRow: no stall → the
        // old line byte-identical (ce = e, cRow = targetRow for a walker).
        if (cRow < pr && ce && p.onGround
            && !gs.enemies.some((x) => x.kind === 'boss')
            && clockBites) {
            const route = bfsPath(gs, pr, pc, cRow, tc)
            let legC = -1
            if (route && route.length) {
                const nk = route[0]
                if (Math.floor(nk / 100) < pr) legC = nk % 100
            }
            const thr = legC >= 0 && climbFlightThreat(gs, p, legC * CELL + HALF)
            if (thr) {
                const doorAt = (c2) => {
                    if (!stand(gs.lv, pr, c2)) return null
                    const px = c2 * CELL + HALF
                    let lr = -1
                    if (pr - 1 >= 1 && stand(gs.lv, pr - 1, c2)) lr = pr - 1
                    else if (pr - 2 >= 1 && stand(gs.lv, pr - 2, c2)) lr = pr - 2
                    if (lr < 0) return null
                    if (climbFlightThreat(gs, { ...p, x: px }, px)) return null
                    let clear = Infinity
                    for (const w of free) {
                        if (w.state !== 'walk' || !w.span || w.span.row !== lr) continue
                        let sp = w.baby ? CFG.babySpd : w.kind === 'tongling' ? 1.0 : w.kind === 'monsta' && w.hot ? CFG.monstaSpd : 0.55
                        if (w.snail) sp = 0.3
                        sp *= w.angry ? CFG.angryMul : 1
                        clear = Math.min(clear, Math.abs(w.x + w.dir * sp * 48 - px))
                    }
                    if (clear < 20) return null
                    return { c: c2, lr }
                }
                // the walk to a door must stay on standable ground: a gap
                // between here and the door is a fall, not a route
                const walkable = (c2) => {
                    const lo = Math.min(pc, c2), hi = Math.max(pc, c2)
                    for (let c = lo; c <= hi; c++) if (!stand(gs.lv, pr, c)) return false
                    return true
                }
                let door = null
                for (let off = 0; off < COLS && !door; off++) {
                    for (const s of off === 0 ? [0] : [1, -1]) {
                        const c2 = pc + off * s
                        if (c2 < 0 || c2 >= COLS) continue
                        if (!walkable(c2)) continue
                        const d = doorAt(c2)
                        if (d) { door = d; break }
                    }
                }
                if (door) {
                    if (door.c === pc) {
                        // the boss owns the air above a climb (#7335's law,
                        // steer's own gate): a dip sweeping the door's flight
                        // vetoes the take — hold on the safe row until it passes.
                        const boss = gs.enemies.find((x) => x.kind === 'boss')
                        if (boss && bossJumpThreat(gs, p, boss)) return inp
                        gs._dj = { t: gs.levelT, c: door.c, r: door.lr }
                        inp.up = true
                        return inp
                    }
                    if (door.c > pc) inp.right = true
                    else inp.left = true
                    return inp
                }
                return inp // no door on this row: hold — own row is safe, the clock prices
            }
        }
        if (targetRow > pr) {
            // enemy UNDER: contact kills at |dx|<14, and BFS re-picks the
            // fall column — the shortest path drops through the enemy's
            // column and lands on its head (the Level-0 zenchan death). So
            // never hand it the goal: shuffle two cells clear along this row
            // (walking is safe — the sim pins a walker to its own span row),
            // then drop at OUR column; the fall lands on the first stand
            // cell below, clear of its head. The walker patrols its span, so
            // waiting converges. BUT only on the ground: mid-air the shuffle
            // premise is false — pr changes every tick of the fall, the
            // chosen shuffle cell flips direction each tick (zigzag), and
            // the pilot drifts into the walker's column instead of clearing
            // it (#7117 co-op death 2). Airborne, fall through to the
            // clear-column drop below: it commits to ONE column and lands.
            if (p.onGround && Math.abs(pc - tc) <= 1) {
                const span = pr === FLOOR_ROW ? null : gs.lv.platforms.find((pl) => pl.row === pr && pc >= pl.c0 && pc <= pl.c1)
                const lo = span ? span.c0 : 0
                const hi = span ? span.c1 : COLS - 1
                const sc = [tc + 2, tc - 2, tc + 3, tc - 3]
                    .filter((c) => c >= lo && c <= hi && stand(gs.lv, pr, c))
                    .sort((a, b) => Math.abs(a - pc) - Math.abs(b - pc))[0]
                if (sc !== undefined) {
                    if (sc > pc) inp.right = true
                    else inp.left = true
                    return inp
                }
                // no room two cells clear on this row: walk to the platform
                // edge and hold — the walker's column comes around on patrol
                const dir = pc >= tc ? 1 : -1
                const c2 = clamp(pc + dir, lo, hi)
                if (c2 > pc) inp.right = true
                else if (c2 < pc) inp.left = true
                return inp
            }
            // clear column: drop at our own column — the only fall edge BFS
            // sees from here is this one, so it cannot route through tc
            let lr = FLOOR_ROW
            for (let r2 = pr + 1; r2 <= FLOOR_ROW; r2++) if (stand(gs.lv, r2, pc)) { lr = r2; break }
            // Drop guard: a walker patrolling the LANDING row can be at the
            // landing column by landing time — contact kills mid-fall, and the
            // post-landing replan is too late at close range (#7117's Level-0
            // zenchan deaths both landed beside an oncoming walker). Own row
            // is safe (the sim pins walkers to their span row), so hold on the
            // ledge; the patrol brings the column around again.
            const landY = platTop(lr) - 8
            const targetX = pc * CELL + 8
            let fy = p.y, fvy = Math.max(0, p.vy || 0), ft = 0
            while (fy < landY && ft < 64) { fvy = Math.min(3.6, fvy + 0.22); fy += fvy; ft++ }
            ft += 3 // contact band (|dy|<13) plus a few ticks of slack
            let threatened = false, hotThreat = false
            for (const w of free) {
                if (w.state !== 'walk' || !w.span || w.span.row !== lr) continue
                let sp = w.baby ? CFG.babySpd : w.kind === 'tongling' ? 1.0 : w.kind === 'monsta' && w.hot ? CFG.monstaSpd : 0.55
                if (w.snail) sp = 0.3
                // Angry-for-the-whole-flight is the conservative read (#7335):
                // a burst that cools mid-fall only makes this projection
                // overestimate the approach, never miss it.
                sp *= w.angry ? 1.6 : 1
                // Only the HUNTER gets the pin price (#7607 stage 4): a HOT
                // monsta is not a straight-line walker (#7605's switch) — it
                // converges on the pilot's column at 1.2, faster than any
                // drift — so while hot it owns its span's row against ANY
                // landing; price it AT the landing column, span-clamped (the
                // box pins it there; an unclamped read sails past the wall
                // and goes deaf on column boundaries). Everything else keeps
                // the plain projection AND the plain hold: a patrol-priced
                // landing is survivable (land, dodge, engage — L22's opening
                // fall is threatened by a span-pinned zenchan and the straight
                // drop clears it), while drifting off it reshuffled the whole
                // level into a 7-death wall (#7607 census). Only the hunter's
                // price compels a change of landing (6b).
                const isHot = w.kind === 'monsta' && w.hot && !w.snail
                const wlo = w.span.c0 * CELL + HALF, whi = w.span.c1 * CELL + HALF
                const px = isHot ? clamp(targetX, wlo, whi) : w.x + w.dir * sp * ft
                if (Math.abs(px - targetX) < 26) { threatened = true; if (isHot) hotThreat = true }
            }
            if (!threatened) {
                steer(gs, p, pr, pc, lr, pc, inp)
                return inp
            }
            // 6b) A COMMITTED FALL PRICES ITS LANDING — THE HUNTER'S PRICE
            // (#7607 stage 4): the hold above is a lie in the air — a falling
            // pilot cannot stop, and "empty input" just picks the straight-down
            // column. That is fine when a patrol owns the column (the pilot
            // lands, dodges, engages — every non-monsta level's census line
            // depends on that hold staying byte-identical), and fatal when a
            // HOT monsta owns it: the hunter converges at 1.2 over any drift,
            // it pins to the wall with the landing column inside its reach,
            // and the spawn shield's own expiry tick collects the fall. The
            // L23 engage wall: the spawn column has no platform below it, the
            // drop fell PAST the empty door shelf (row 8) onto the fully-
            // patrolled floor (two full-span monsta + two zenchan), the hot
            // monsta tracked the column to the wall corner and went cold there
            // at t=76 — and tick 91, the invuln expiry, took the fall. Six
            // byte-identical retries, zero pops, sil=90: the dodge's distance
            // roll could not see the expiry (every floor candidate dies at it
            // — the monsta rides 1.2 over the 1.1 walk), so fleeing only chose
            // WHICH corner. The law: when the hunter owns the landing and the
            // pilot is airborne, scan the rows below for a standable cell that
            // is (a) reachable with air drift (the sim's own walkSpd, derated)
            // before the fall passes its top, and (b) clear of that row's
            // walkers at the landing+48 projection — the engage cell's own
            // price — and drift to the nearest. No safe cell → the old hold
            // stands: the fall is committed and there is nothing honest left to
            // say. Patrol-threatened landings and grounded holds are untouched
            // (#7117's ledge law).
            if (!p.onGround && hotThreat) {
                let best = null
                for (let r2 = pr + 1; r2 <= FLOOR_ROW; r2++) {
                    const topY = platTop(r2) - 8
                    if (p.y >= topY) continue // the fall already passed this row's line — no landing
                    // ticks until the fall passes this row's standing line
                    let ry = p.y, rvy = Math.max(0, p.vy || 0), rt = 0
                    while (ry < topY && rt < 96) { rvy = Math.min(3.6, rvy + 0.22); ry += rvy; rt++ }
                    if (rt >= 96) continue // out of the scan window — not a landing candidate
                    // the row's standable spans, in landing-x terms (the sim's
                    // own landSurface bounds: c0*CELL-2 .. (c1+1)*CELL+2; the
                    // floor is one wide span). Landing needs the SPAN EDGE, not
                    // a cell centre — the centre price made the L23 door shelf
                    // (row 8, c3-12) look unreachable (32px to the centre) while
                    // the edge (22px of drift in the fall window) was clear.
                    const spans = r2 === FLOOR_ROW ? [{ c0: 0, c1: COLS - 1 }]
                        : gs.lv.platforms.filter((pl) => pl.row === r2)
                    for (const sp of spans) {
                        const loX = sp.c0 * CELL - 2, hiX = (sp.c1 + 1) * CELL + 2
                        const nearX = clamp(p.x, loX, hiX) // nearest landing point the drift can own
                        if (Math.abs(nearX - p.x) > rt * CFG.walkSpd * 0.95) continue // no air time
                        // clear at the landing+48 projection, walkers span-clamped
                        let clear = Infinity
                        for (const w of free) {
                            if (w.state !== 'walk' || !w.span || w.span.row !== r2) continue
                            let wsp = w.baby ? CFG.babySpd : w.kind === 'tongling' ? 1.0 : w.kind === 'monsta' && w.hot ? CFG.monstaSpd : 0.55
                            if (w.snail) wsp = 0.3
                            wsp *= w.angry ? CFG.angryMul : 1
                            const wlo = w.span.c0 * CELL + HALF, whi = w.span.c1 * CELL + HALF
                            // the same hunter price as the threatened check:
                            // a hot monsta owns the landing column itself
                            // while hot, so a cell it can reach IS the
                            // landing — a straight-line read calls it clear
                            // (#7607 stage 4).
                            let px
                            if (w.kind === 'monsta' && w.hot && !w.snail) {
                                px = clamp(nearX, wlo, whi)
                            } else {
                                // SWEEP the fall window, not a snapshot (#9484):
                                // the old (rt+48) single read let a walker CROSS
                                // the landing mid-fall — the measured L1 loop
                                // landed on a tongling that passed the cell at
                                // tick+12 while tick+rt+48 read it beyond. The
                                // closest point of the swept path (span-edge turn
                                // included) prices the whole fall; the ≥20 gate
                                // keeps its meaning.
                                const d8 = wsp * (rt + 48)
                                const leg8 = w.dir > 0 ? whi - w.x : w.x - wlo
                                let lo8, hi8
                                if (d8 <= leg8) { const x1 = w.x + w.dir * d8; lo8 = Math.min(w.x, x1); hi8 = Math.max(w.x, x1) }
                                else { const E = w.dir > 0 ? whi : wlo; const x2 = E - w.dir * (d8 - leg8); lo8 = Math.min(w.x, x2); hi8 = Math.max(w.x, x2) }
                                px = clamp(nearX, lo8, hi8)
                            }
                            clear = Math.min(clear, Math.abs(px - nearX))
                        }
                        if (clear < 20) continue // a landing cell a walker owns is a death
                        const d = Math.abs(nearX - p.x) + rt * 2 // nearest wins; the higher shelf first
                        if (!best || d < best.d) best = { r: r2, x: nearX, d }
                    }
                }
                if (best) {
                    if (best.x > p.x + 2) inp.right = true
                    else if (best.x < p.x - 2) inp.left = true
                    return inp
                }
            }
            return inp
        }
        if (targetRow < pr && Math.abs(pc - tc) <= 1) {
            // target OVER our column: a jump lands ON its goal cell, so a
            // side goal is safe — arrive beside it, fire branch takes over
            let sc = -1
            for (const off of [2, -2, 3, -3, 4, -4]) {
                if (stand(gs.lv, targetRow, tc + off)) { sc = tc + off; break }
            }
            if (sc >= 0) {
                // A walker patrolling targetRow kills the crossing: the jump's
                // ascent crosses that row's contact band a few ticks in, right
                // where the pilot is headed (#7117 co-op deaths 1 and 3 — both
                // committed mid-air into an oncoming zenchan). Standing on OUR
                // row is safe (the sim pins the walker to its own span row), so
                // hold until the patrol opens: the span bounds the wait, and
                // the dodge rollout (tactic 2) still owns anything that closes.
                const goalX = sc * CELL + 8
                const patrolling = free.some((w) => w.state === 'walk'
                    && clamp(w.span.row, 1, FLOOR_ROW) === targetRow
                    && (Math.abs(w.x - p.x) < 56 || Math.abs(w.x - goalX) < 40))
                if (patrolling) return inp // hold — empty input, own row is safe
                steer(gs, p, pr, pc, targetRow, sc, inp)
                return inp
            }
        }
        steer(gs, p, pr, pc, targetRow, tc, inp)
        return inp
    }
    return inp
}

function steer(gs, p, pr, pc, tr, tc, inp) {
    if (pr === tr && Math.abs(pc - tc) <= 1 && (tc === pc || stand(gs.lv, pr, tc))) {
        if (tc > pc) inp.right = true
        else if (tc < pc) inp.left = true
        return
    }
    // Same-row goals walk (the same-row walk law, #8253) — FALL-FIRST ONLY:
    // the override fires when the full graph's FIRST step is a drop below the
    // pilot's row and an unbroken row walk exists. The L24 t=600 artifact was
    // exactly that: a 3-node fall-jump shortcut (row 8 -> row 12 -> row 10 ->
    // goal) beating a 4-hop walk along unbroken row 8, the steer's vertical
    // leg reading the first node as a drop and abandoning the fire row. A
    // JUMP-first route is the planner's priced choice and stays — measured:
    // the always-on form also overrode L3's shelf hop at t=865 (jump-right to
    // the (193,184) shelf became a floor walk), the trap chase lost its pop
    // and the level died x4. A gapped row answers null and the full graph
    // keeps the wheel, where the fall-jump IS the only route. Grounded only:
    // mid-air the snap re-plans from the landing cell and the jump in flight
    // keeps its planned leg (#7395). The law speaks only from a true stand
    // cell — a platform-edge start gets the full graph's snap-down, not a
    // row walk the feet cannot honour (raw L2, measured).
    let path = bfsPath(gs, pr, pc, tr, tc)
    if (path && path.length && p.onGround && pr === tr && Math.floor(path[0] / 100) > pr) {
        const rowPath = bfsPathRow(gs.lv, pr, pc, tc)
        if (rowPath) {
            path = rowPath
        }
    }
    if (!path) {
        if (tc > pc) inp.right = true
        else if (tc < pc) inp.left = true
        return
    }
    if (!path.length) return // mid-air snapped onto the goal cell: fall straight.
    // (An empty path used to destructure undefined → NaN comparisons → a
    // random left drift for the whole fall, which walked landings into
    // patrolling feet — #7117.)
    const [nk] = path
    const nr = Math.floor(nk / 100), nc = nk % 100
    // #7395 airborne commitment: the mid-air snap re-plans from the landing
    // cell EVERY tick, and that cell flips as the pilot crosses a column
    // boundary mid-jump — the planned leg alternates and the pilot
    // limit-cycles (the L8 door run: RU/LU/R/L at cols 9-10 for 5000 ticks
    // under an open door, Blubba collected at ramp 1.45; and the L20 boss
    // hunt: the jump-fire drift flip-flopped mid-flight and landed 1 of 3
    // hits). While airborne, the horizontal leg commits to the drift already
    // begun (vx is the previous tick's command) — the gates priced the jump
    // before it started, so the leg it started is the leg that was chosen.
    // The vertical leg still reads the path.
    const air = !p.onGround
    const drift = () => {
        if (p.vx > 0.05) inp.right = true
        else if (p.vx < -0.05) inp.left = true
    }
    if (nr === pr) {
        if (air) drift()
        else {
            if (nc > pc) inp.right = true
            else if (nc < pc) inp.left = true
        }
        return
    }
    // vertical leg: jump up (with lateral drift) or drop down
    if (nr < pr) {
        // The boss owns the air above a climb (#7335, the UNIFIED rule): every
        // upward jump whose flight enters the boss's contact band is a death —
        // the dip sweeping rows 4-9, the bob hovering rows 1-3, or a climb into
        // either. The three deaths this session were one class wearing three
        // costumes: 1868 (pop-climb row 12 -> apex 156 met a dip at 146), 2122
        // (rollout pop-jump met the bob at 84), 2714 (engage climb row 12 ->
        // apex 156 met a dip at 144). Gating here retires the whole class at
        // once — engage, reposition, loot and the hunt approach all route their
        // climb through this leg. Hold on the safe row (dip-safe rows 10-12 top
        // out 22 px below the pilot) and wait the threat out: the boss is not
        // going anywhere, and the dip cycle leaves a ~650-tick gap between
        // windows, so the climb resumes the moment the air is clear.
        const boss = gs.enemies.find((e) => e.kind === 'boss')
        if (boss && bossJumpThreat(gs, p, boss)) return
        inp.up = true
        if (air) drift()
        else {
            if (nc > pc) inp.right = true
            else if (nc < pc) inp.left = true
        }
    } else {
        if (air) drift()
        else if (nc !== pc) { if (nc > pc) inp.right = true; else inp.left = true }
        if (!air && nc === pc) inp.down = true
    }
}

export function plan(seed = 0, { players = 1, maxTicks = 120000, stopAtLevel = null, livesOverride = null } = {}) {
    const gs = makeGame(seed, { players })
    if (livesOverride !== null) gs.lives = livesOverride
    const script = []
    let deaths = 0
    while (!gs.end && script.length < maxTicks) {
        const inputs = gs.players.map((pl, i) => decide(gs, i))
        script.push(players === 1 ? inputs[0] : inputs)
        step(gs, inputs)
        // the live game drains its event log every frame (index.jsx); the
        // planner must too — every rollout clone carries the log, and an
        // undrained one turns plan() quadratic in run length. Counting the
        // deaths BEFORE draining is free — reading the log is linear, the
        // quadratic blowup is keeping it — and it is the only honest counter:
        // a lives-delta goes stale for good after a 1up (#7153: seed 0
        // crosses the 20,000 extra life and really dies 4 times, the delta
        // counted 3), and a death sharing a frame with a 1up would vanish.
        if (gs.events.length) {
            for (const ev of gs.events) if (ev.type === 'death') deaths++
            gs.events.length = 0
        }
        if (stopAtLevel !== null && gs.level >= stopAtLevel && gs.levelPhase === 'clear') break
    }
    return {
        script, gs, deaths, ticks: script.length,
        won: gs.end === 'win',
        // 'shop' counts too (#7378): the shop opens AFTER a clear, so a run
        // that ends mid-shop (budget exhausted) has already cleared this
        // level — the replay counts its 'levelClear' event, the formula must
        // too or the replay-clears equality breaks.
        levelsCleared: gs.level + (gs.end === 'win' ? 1 : gs.levelPhase === 'clear' || gs.levelPhase === 'shop' ? 1 : 0),
        hash: hashOf(gs),
    }
}

function hashOf(gs) {
    return JSON.stringify([gs.tick, gs.score, gs.level, gs.lives, gs.kills, gs.end, gs.players[0]?.x.toFixed(2)])
}

export { isBossLevel, bossPlan, bossPath, dipComing, floatPath, huntPlan }
