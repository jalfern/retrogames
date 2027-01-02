// THE AUTOPILOT — a deterministic rider: same world state in, same inputs
// out, tick for tick. It scripts the attract demo AND proves the schedule
// loops for ever (scripts/joustcheck.mjs drives wave after wave with nothing
// but these inputs). Rules, in strict order: dodge the hand, escape the lava,
// grab the egg, joust the rider — and the joust only ever from above, because
// the lower lance loses.
//
// #4182 adds the last rule: a collision LOOK-AHEAD. The reactive window saw
// a foe only once the meeting was already level — a bounder hopping up into
// the pilot's column arrived unseen and won the joust by a hair (wave 3).
// So the pilot flies its own next second in a cloned world: candidate
// courses (hold, climb, side-step) run through the REAL sim and the one that
// survives the meeting — best still winning it — is the one it takes.
//
// #11035 adds the rival seat to the threat model: in a two-player world the
// other seat jousts back (the sim's pair pass), so the pilot reads an alive
// rival mount as a foe — dodge it level, climb above it to win the clash,
// and price the won unseat in the look-ahead.

import { W, LAVA_TOP, CFG, wrapDelta, groundTopAt, step } from './sim.js'

const inPit = (gs, x) => groundTopAt(gs, x) === null

function searchSolid(gs, x, dir) {
    let xx = x
    for (let i = 0; i < 18; i++) {
        xx = (xx + dir * 4 + W) % W
        const g = groundTopAt(gs, xx)
        if (g) return (g.x0 + g.x1) / 2
    }
    return null
}

// #11035: the rival SEAT is a foe like any other. Player mounts live in
// players[] and never enter gs.riders, so a pilot that only scans gs.riders
// flies blind at the other seat: the pair pass (#10914) met the two CPU
// seats dead-even and wiped out BOTH twice in the recorded joust-2p trace
// instead of one climbing above and banking the 2000. The scan takes the
// seat id and folds in the rival's alive mount — the same shape the joust
// rule reads (alive-or-hunt, x/y distance).
function nearestFoe(gs, rd, id = null) {
    let best = null
    let bd = 1e9
    const consider = (e) => {
        const dx = wrapDelta(e.x - rd.x)
        const d = dx * dx + (e.y - rd.y) * (e.y - rd.y)
        if (d < bd) { bd = d; best = e }
    }
    for (const e of gs.riders) {
        if (e.state !== 'hunt') continue
        consider(e)
    }
    if (id !== null && gs.players.length === 2) {
        const rival = gs.players[1 - id]
        if (rival && rival.rider && rival.rider.state === 'alive') consider(rival.rider)
    }
    return best
}

function nearestEgg(gs, rd) {
    let best = null
    let bd = 170 * 170
    for (const egg of gs.eggs) {
        const dx = wrapDelta(egg.x - rd.x)
        const d = dx * dx + (egg.y - rd.y) * (egg.y - rd.y)
        if (d < bd) { bd = d; best = egg }
    }
    return best
}

// the reflexes shared by the pilot and its inner look-ahead sims: the troll
// hand eats riders standing under it; a pit under the feet means bail up.
// #4206: the sim grabs a sinking rider whose FEET cross the tip. A glide at
// vy needs vy/0.067 ticks of net-lift flap to arrest, overruns vy²/(2·0.067)
// px — and the hand rises ~1 px/tick throughout, closing the gap by that
// stopping time as well. Bail while feet + that total would reach the tip;
// the old centre-only trigger started the arrest far too low to finish it.
function handTarget(gs, rd) {
    let hit = null
    const sink = Math.max(0, rd.vy)
    const stopT = sink / 0.067
    const reach = sink * sink / 0.134 + stopT
    for (const h of gs.hands) {
        if (h.out && Math.abs(wrapDelta(rd.x - h.x)) < 34 &&
            (rd.y > h.y - 26 || rd.y + CFG.foot + reach > h.y - 4)) {
            hit = { tx: h.x + (wrapDelta(rd.x - h.x) >= 0 ? 64 : -64), ty: 84 }
        }
    }
    return hit
}

function lavaTarget(gs, rd) {
    if (inPit(gs, rd.x) && rd.y > 118) {
        const left = searchSolid(gs, rd.x, -1)
        const right = searchSolid(gs, rd.x, 1)
        const dl = left === null ? 1e9 : Math.abs(wrapDelta(left - rd.x))
        const dr = right === null ? 1e9 : Math.abs(wrapDelta(right - rd.x))
        let tx = dl <= dr ? left : right
        if (tx === null) tx = rd.x
        return { tx, ty: Math.min(rd.y, 118) }
    }
    return null
}

// travel like the original: sideways happens on a lean — glide down the
// tilt, flap only when the target is ABOVE us. (An earlier build flapped
// to steer and the net lift pinned the mount to the ceiling: it hovered
// at y=12 for a whole wave while eggs fell past it.)
function steerTo(rd, tx, ty) {
    const out = { l: false, r: false, f: false }
    const dx = wrapDelta(tx - rd.x)
    const desiredA = Math.max(-0.8, Math.min(0.8, dx * 0.02))
    if (rd.a < desiredA - 0.06) out.r = true
    else if (rd.a > desiredA + 0.06) out.l = true

    const predict = rd.y + rd.vy * 14
    out.f = predict > ty + 4
    if (rd.onGround && Math.abs(dx) < 30 && predict > ty - 40) out.f = true
    if (rd.onGround && ty < rd.y - 20) out.f = true
    return out
}

// ---- collision look-ahead (#4182) -------------------------------------------
// Fly a candidate course in a throwaway copy of the world for LOOK ticks and
// score what comes back: dying is catastrophic, a won joust or a banked egg
// is worth the detour. The copy runs the REAL sim, so bounder sit-hop
// timing, seeking hunters, hands, lava and crumble all answer honestly — no
// second physics model to drift. Determinism holds: the clone and the input
// sequence are pure functions of the snapshot.
const LOOK = 60

function innerInput(igs, id, tx, ty) {
    const rd = igs.players[id].rider
    if (!rd || rd.state !== 'alive') return null
    const haz = handTarget(igs, rd) || lavaTarget(igs, rd)
    const t = haz || { tx, ty }
    // fly the candidate through the real controller's safety tail (#10951):
    // hand/lava are hard reflexes there too, so `hard` mirrors planRider
    return safetyTail(igs, rd, { l: false, r: false, f: false }, t.tx, t.ty, !!haz)
}

function pinInput(id, inp) {
    return id === 0
        ? { l: inp.l, r: inp.r, f: inp.f }
        : { l2: inp.l, r2: inp.r, f2: inp.f }
}

// exported for scripts/joustcheck.mjs: the laws interrogate the look-ahead
// directly (would THIS world pick the surviving course?).
export function simCourse(gs, id, tx, ty) {
    let score = 0
    const igs = structuredClone(gs)
    for (let t = 0; t < LOOK; t++) {
        const rd = igs.players[id].rider
        if (!rd || rd.state !== 'alive' || igs.end) break
        const inp = innerInput(igs, id, tx, ty)
        if (!inp) break
        step(igs, pinInput(id, inp))
        for (const e of igs.events) {
            if (e.t === 'death' && e.by === id) score -= 1000 + (LOOK - t) // sooner deaths weigh more
            else if (e.t === 'joustwin' && e.by === id) score += 150
            // #11035: the clash won over the rival seat — the pair pass pays
            // the unseater an `unseat` event, and the look-ahead must price
            // it like a joustwin. Before this the event went unread: "climb
            // above and win the 2000" scored the same 0 as "avoid the seat",
            // so the courses could not tell a win from a non-meeting.
            else if (e.t === 'unseat' && e.by === id) score += 150
            else if (e.t === 'eggget' && e.by === id) score += 60
            else if (e.t === 'clear') score += 300
        }
        igs.events.length = 0
    }
    return score
}

export function bestCourse(gs, id, rd, tx, ty) {
    // worth a sim only if something hostile can actually reach us soon
    let near = false
    for (const e of gs.riders) {
        if (e.state !== 'hunt') continue
        if (Math.abs(wrapDelta(e.x - rd.x)) < 96 && Math.abs(e.y - rd.y) < 96) { near = true; break }
    }
    // #11035: the rival seat counts too — the pair pass reaches 22px in x
    // and 26px in y, so a seat inside this window can arrive at the lance
    // while the candidate courses are being flown.
    if (!near && gs.players.length === 2) {
        const rival = gs.players[1 - id]
        const rr = rival && rival.rider
        if (rr && rr.state === 'alive' &&
            Math.abs(wrapDelta(rr.x - rd.x)) < 96 && Math.abs(rr.y - rd.y) < 96) near = true
    }
    if (!near) return { tx, ty }
    const courses = [
        [tx, ty, 0],
        [tx, Math.max(16, ty - 36), 6], // gain height: turn the meeting into OUR joust
        [tx, Math.min(ty + 44, 196), 6], // dive under a descending foe (bounders sit when they land)
        [tx - 70, Math.min(ty, 150), 14], // leave the column early, left / right
        [tx + 70, Math.min(ty, 150), 14],
        [tx - 70, Math.max(16, ty - 26), 18], // diagonal outs: column + height
        [tx + 70, Math.max(16, ty - 26), 18],
        [tx - 70, Math.min(ty + 34, 196), 18], // … and column + depth (under a diver)
        [tx + 70, Math.min(ty + 34, 196), 18],
    ]
    // absolute altitudes, independent of where the baseline sits: the wave-3
    // ambush taught that the surviving line can be the ceiling itself, and a
    // relative-only candidate list loses it the moment the baseline moves.
    if (ty > 40) courses.push([tx, 20, 10], [tx - 70, 20, 20], [tx + 70, 20, 20])
    if (ty < 150) courses.push([tx, 176, 10])
    let best = null
    let bv = -1e9
    for (const [cx0, cy, w] of courses) {
        const cx = ((cx0 % W) + W) % W
        const v = simCourse(gs, id, cx, cy) - w
        if (v > bv) { bv = v; best = { tx: cx, ty: cy } }
    }
    return best || { tx, ty }
}

export function planRider(gs, rd, id = 0, idlePad = false) {
    const out = { l: false, r: false, f: false }
    if (!rd || rd.state !== 'alive') return out
    let tx = W / 2
    let ty = 110
    // Attract (#4180): the DOM overlay owns the centre column, so the demo's
    // idle loiter is biased up and leeward — a wing of open sky, side latched
    // slowly so the rider glides instead of snapping. Tasks still outrank it.
    if (idlePad) {
        ty = 62
        tx = (gs.tick >> 7) & 1 ? W - 56 : 56
    }

    // 1. hands: the troll hand eats riders standing under it
    let dodging = false
    let hard = false // hand/lava are hard reflexes: the look-ahead defers to them
    const hand = handTarget(gs, rd)
    if (hand) {
        tx = hand.tx
        ty = hand.ty
        dodging = true
        hard = true
    }

    // 2. lava: if the floor under us is a pit and we are low, bail up and
    // sideways toward the nearest solid
    if (!dodging) {
        const lava = lavaTarget(gs, rd)
        if (lava) {
            tx = lava.tx
            ty = lava.ty
            dodging = true
            hard = true
        }
    }

    // 3. threat: a rider that will arrive AT or ABOVE our lance. Geometry:
    // dropping in on us from above (losing), or level with us (a draw —
    // #13317: survivable, but it banks nothing).
    // A rider below us is not a threat — it is a point on the scoreboard,
    // and dodging away from it is what kept the first builds off the eggs.
    if (!dodging) {
        const foe0 = nearestFoe(gs, rd, id)
        if (foe0) {
            const fdx0 = wrapDelta(foe0.x - rd.x)
            const fdy0 = foe0.y - rd.y
            const relV = foe0.vy - rd.vy
            // #11041: the ceiling mirror trap. Two identical planners both
            // climb for the ceiling, arrive level, and converge head-on. The
            // old 44 px threat window wakes only a handful of ticks before
            // contact — too late for a yielder to sink out of the dead-even
            // band — and the pair pass meets them level (|dy| ≤ joustTol),
            // wiping out BOTH seats. The cabinet's two players do not run
            // identical scripts: when BOTH mounts are climbing (the trap's
            // signature — the symmetric climb that pins them level at the
            // ceiling), level and CLOSING, negotiate the lane from far enough
            // out that the yielder sinks below the band before the columns
            // meet, so the meeting prices as a WON joust for the claimer
            // instead of a draw bump that banks nothing. The higher seat
            // claims the lane; a dead heat (inside the pair pass's own
            // joustTol) breaks on seat parity. The yielder holds the column
            // and sinks — the claimer banks the 2000. This is a deliberate
            // lane decision, so it is a hard reflex: the look-ahead's clone
            // flies the rival passively, and two passive mounts sink together
            // into a phantom dead-even meeting that would reject the very
            // drop that wins the clash.
            //
            // Gated on the trap's own signature — both mounts rising
            // (vy < -0.5). That fires with ~40 ticks of margin, enough for
            // the yielder to sink; once either mount commits the dive the
            // lanes have separated and the ordinary rules take over. The
            // alternatives both fail: gating on altitude (foe.y < 44, where
            // the claim aim goes unreachable) wakes only ~7 ticks out — too
            // late — and gating on nothing (every level-and-closing pass)
            // overrides the hunt mid-air, so the seats spend the window
            // trading lanes instead of clearing wave 0.
            const rival = gs.players.length === 2 && gs.players[1 - id] ? gs.players[1 - id].rider : null
            if (rival === foe0 && rd.vy < -0.5 && foe0.vy < -0.5 && Math.abs(fdy0) <= 8 &&
                fdx0 * (foe0.vx - rd.vx) < 0.5 && Math.abs(fdx0) < 96) {
                const iClaim = fdy0 > CFG.joustTol || (Math.abs(fdy0) <= CFG.joustTol && id === 0)
                tx = foe0.x
                ty = iClaim ? foe0.y - 32 : rd.y + 34
                dodging = true
                hard = true
            } else {
                // #11098: the momentum-aware window. The rider's lateral
                // authority IS its tilt (sin(a)·thrust·thrustX) and the tilt
                // unwinds at rotSlow 0.026 rad/tick — a rider carrying maxVX
                // into the foe's column needs ~50 ticks to reverse and covers
                // the whole 44 px window (and the 22 px column) before the
                // reflex can move it. That is the climb-into-a-foe-from-below
                // death: the old window woke on the last tick (measured: gap
                // 25 px at vx=+1.4, eight ticks before the joust). Widen the
                // window by the distance the rider carries into the foe over
                // the reversal horizon — but only when it is actually
                // carrying (rd.vx pushes the gap closed) and the foe is a
                // committed diver. A rider not carrying keeps the old 44 px
                // window, so the hunt is not overridden mid-air (#11041's
                // lesson stands).
                const approach = fdx0 === 0 ? 0 : rd.vx * Math.sign(fdx0)
                const diver = fdy0 < -6 && fdy0 > -140 && relV > 0.25
                const carry = approach > 0 && diver ? Math.min(approach * 60, 90) : 0
                const threat = Math.abs(fdx0) < 44 + carry && (diver || Math.abs(fdy0) <= 8)
                if (threat) {
                    // latch one escape side: flipping tx every tick (an earlier
                    // build's bug) pins the mount in the column it must leave.
                    const side = Math.abs(fdx0) >= 12
                        ? (fdx0 > 0 ? -1 : 1)
                        : Math.abs(rd.vx) > 0.25
                            ? Math.sign(rd.vx)
                            : Math.abs(foe0.vx) > 0.25
                                ? -Math.sign(foe0.vx)
                                : (foe0.x > W / 2 ? -1 : 1)
                    // #11098: a CARRYING escape is rider-relative and level.
                    // The old `foe0.x + side*80` only escapes while |fdx0|<80;
                    // at the carry window's longer reach it lands BETWEEN rider
                    // and foe and pulls the mount into the very column it must
                    // leave. And the ty wobble (rd.y-14 / rd.y+8 every 16 ticks)
                    // flaps only half the time, so the tilt unwinds at a
                    // rotSlow/rotFast mix and the reversal takes ~70 ticks from
                    // maxVX — longer than the dive. Rider-relative tx is always
                    // the open side; a level ty flaps every tick (rotFast doubles
                    // the unwind and the flap's thrustX doubles the arrest).
                    // Single-player only: the two-player cabinet has its own
                    // lane negotiation (#11041 mirror trap) and a rider-relative
                    // dive-escape there collapses the claimer/yielder split into
                    // a dead-even meeting.
                    if (carry > 0 && diver && gs.players.length === 1) {
                        tx = rd.x + side * 80
                        ty = rd.y
                    } else {
                        tx = foe0.x + side * 80
                        ty = fdy0 < 0
                            ? ((((gs.tick >> 4) & 1) ? rd.y - 14 : rd.y + 8))
                            : foe0.y - 40
                    }
                    dodging = true
                }
            }
        }
    }

    // 4. eggs, then 5. the joust from above. Eggs come FIRST: a resting
    // egg is a next-wave monster on a timer, and collecting every one is
    // the difference between a cleared wave and a hatchery.
    if (!dodging) {
        const foe = nearestFoe(gs, rd, id)
        const egg = nearestEgg(gs, rd)
        if (egg) {
            tx = egg.x
            ty = egg.y
        } else if (foe) {
            const fdx = wrapDelta(foe.x - rd.x)
            const fdy = foe.y - rd.y
            const committed = fdy > 26 && Math.abs(fdx) < 16 && foe.vy > -0.25 && rd.vy >= -0.2
            tx = foe.x
            ty = committed ? foe.y - 8 : foe.y - 32
        }
    }

    // 6. look-ahead (#4182): a foe will not wait for the reactive window —
    // fly the candidate courses one second ahead and take the one that
    // survives the meeting. Runs after the aim rules so the courses inherit
    // the pilot's intent (threat escape, egg, joust, cruise) as its
    // baseline — when the escape was already the best course, it stays.
    if (!hard) {
        const c = bestCourse(gs, id, rd, tx, ty)
        tx = c.tx
        ty = c.ty
    }

    return safetyTail(gs, rd, out, tx, ty, hard)
}

// The real controller's safety tail — shared with the look-ahead (#10951):
// candidate courses must be flown by the SAME hands that fly the real one.
// The look-ahead's inner pilot used to steer raw, so its verdicts drifted
// from the controller it judged: wave 2's mutual joust at the wrap seam was
// an egg-dive glide (no flap, terminal sink) that the look-ahead scored as
// a clean +1560 "survives" because its model never met the climbing hunter.
// No recursion: the tail reads only rider state, hands and terrain.
function safetyTail(gs, rd, out, tx, ty, hard) {
    // never finish a vector with the FEET below an outstretched hand: hold
    // the feet clear of its tip and dive when it sinks (detouring sideways
    // lost eggs; hovering above the column is safe — the hand eats riders
    // below its tip, and since #4206 a sinking rider's feet too)
    if (!hard) {
        for (const h of gs.hands) {
            if (h.out && ty + CFG.foot > h.y - 2 && Math.abs(wrapDelta(tx - h.x)) < 30) ty = Math.min(ty, h.y - CFG.foot - 12)
        }
    }

    // 5. never land crooked: when the floor is close and falling, unwind
    // the tilt with a counter-press before the feet arrive. Landing safety
    // outranks every course (#4182: look-ahead sidesteps and hand bails aim
    // far, and a mount that lands at 0.69 rad eats the crash rule) — it
    // still defers to a hand whose kill column our landing spot sits in.
    if (rd.vy > 0.3) {
        const g = groundTopAt(gs, rd.x)
        let handNear = false
        for (const h of gs.hands) {
            if (h.out && Math.abs(wrapDelta(rd.x - h.x)) < 12) handNear = true // the kill column is ±9
        }
        if (g && g.y - (rd.y + CFG.foot) < 36 && Math.abs(rd.a) > 0.12 && (!hard || !handNear)) {
            if (rd.a > 0) { out.l = true } else { out.r = true }
            out.f = true
            return out
        }
    }

    // never aim below the lava line, and never into a pit edge
    if (inPit(gs, tx)) ty = Math.min(ty, LAVA_TOP - 44)
    const gtx = groundTopAt(gs, tx)
    if (gtx && ty > gtx.y - CFG.foot - 2) ty = gtx.y - CFG.foot - 2

    return steerTo(rd, tx, ty)
}

export function plan(gs, idlePad = false) {
    const inp = {}
    const p1 = gs.players[0]
    const r1 = p1 && p1.rider
    const a = planRider(gs, r1, 0, idlePad)
    inp.l = a.l; inp.r = a.r; inp.f = a.f
    const p2 = gs.players[1]
    if (p2) {
        const b = planRider(gs, p2.rider, 1, idlePad)
        inp.l2 = b.l; inp.r2 = b.r; inp.f2 = b.f
    }
    return inp
}
