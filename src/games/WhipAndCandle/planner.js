// THE AUTOPILOT — a deterministic Vigil-keeper: same world state in, same
// inputs out, tick for tick. It scripts the attract demo AND proves the run
// can be finished in one sitting (scripts/whipcandlecheck.mjs drives it with
// nothing but these inputs).
//
// Two halls, one plan. In the Gate Hall: break the candle, bank the heart,
// put the bonewright down, then DESCEND. In the Vigil Hall: climb the strip,
// break the iron candle on the gallery, bank its heart, drop back to the
// floor, and put the Iron Knight down — the run ends only when he falls.
//
// Rules, in strict order, never Math.random:
//   0. AN AXE IS COMING — read its whole flight, not just its current vy.
//      A rising or skimming arc is jumped; a falling one is walked out of
//      (jumping into a falling axe is how keepers die). The prediction
//      mirrors the sim's own projectile law, tick for tick.
//   1. A charge is a 34-tick commitment — never start one into a foe that
//      can crowd into bite range, or wind up a throw, before the slash
//      lands. The fight waits for an opening the sim cannot take away.
//   2. The room's candle is unbroken — reach it and charge the whip to FULL.
//   3. A heart lies landed in this room — walk over it. Ammo banked.
//   4. The room's foe is down — leave by the hall's edge (descend / return).
//   5. The foe is hurt, or walking in with runway to spare — slash it.
//   6. Out of reach — close the distance.
//   7. In reach but no opening — back off, wall-aware: never retreat into
//      the wall with a crowding foe on top of you. Cornered, turn and face
//      and trade — a point-blank slash hurts more than the bite that
//      precedes it.
//
// Charging is read from the sim, not remembered: p.state === 'charge' and
// p.charge tell the planner exactly how long the button has been held, so the
// release at charge >= 34 is a FULL-charge tier-3 slash, every time.

// The foe laws are read from the sim, never re-typed: a planner that guesses
// throwMin/range drifts from the tab and the autopilot dies on a technicality.
import { FOES } from './sim.js'

const GALLERY_Y = 160          // local copies so the planner stays dependency-light
const STAIR_BASE_X = 40
const AXE_GRAV = 0.15          // the sim's projectile law, mirrored in axeImpactTick
const WALL_L = 14, WALL_R = 242
const CHARGE_TICKS = 34        // a full charge is this long; the foe moves during it
const BITE_LEVEL = 20          // the bite law's elevation gate (|Δy| < 20)

export function plan(gs) {
    const inp = {}
    if (!gs || gs.phase !== 'play' || gs.end || gs.trans) return inp
    const p = gs.player
    if (p.state === 'dead' || p.state === 'hurt' || p.state === 'descend') return inp
    return gs.room === 0 ? planGate(gs, inp) : planVigil(gs, inp)
}

function chargeAndRelease(p, inp) {
    if (p.state === 'charge') { if (p.charge < CHARGE_TICKS) inp.a = true; return inp }
    if (p.state === 'idle' || p.state === 'walk') { inp.a = true; return inp }
    return inp // mid-slash: hold still until it recovers
}

// The axe's whole flight, predicted: the first tick (1..48) at which any axe
// would overlap the player's body where it STANDS, with the tick's vertical
// speed and the axe's sign. -1 when no axe threatens. Mirrors stepProjectiles
// exactly (x+=vx, y+=vy, vy+=grav, ground/wall cull) so the prediction cannot
// drift from the law the tab runs.
function axeImpactTick(gs, p) {
    let best = -1, bestVy = 0, bestDir = 0
    for (const ax of gs.axes) {
        let x = ax.x, y = ax.y, vx = ax.vx, vy = ax.vy
        for (let t = 1; t <= 48; t++) {
            x += vx; y += vy; vy += AXE_GRAV
            if (x < WALL_L - 6 || x > WALL_R + 6 || y >= 206) break
            if (Math.abs(x - p.x) < 12 && y > p.y - 31 && y < p.y + 5) {
                if (best < 0 || t < best) { best = t; bestVy = vy; bestDir = Math.sign(ax.x - p.x) }
                break
            }
        }
    }
    return { tick: best, vy: bestVy, dir: bestDir }
}

// Rule 0 — survival. Returns true when an input was issued for an incoming axe.
// A rising/skimming arc is jumped (the keeper goes up, the axe goes under);
// a falling arc is walked away from (never jump into a falling axe). Only
// from a standing start: the strip and the charge are commitments.
function dodge(p, gs, inp) {
    if (!p.onGround || (p.state !== 'idle' && p.state !== 'walk')) return false
    const hit = axeImpactTick(gs, p)
    if (hit.tick < 0) return false
    if (hit.tick > 40) return false            // far off — re-read next tick
    if (hit.vy <= 0.3) { inp.b = true; return true }   // rising / skimming: jump it
    // falling onto the head: walk out of the column, if there is room
    const away = -hit.dir                       // axe is on `dir` side; step opposite
    if (away < 0 ? p.x > WALL_L + 16 : p.x < WALL_R - 16) {
        inp.left = away < 0
        inp.right = away > 0
        return true
    }
    return false                               // cornered under a falling axe: nothing honest left
}

// Rule 1 — is a charge safe to START right now? A charge is a 34-tick
// commitment in which the keeper cannot dodge, so it must not begin into a
// threat that can actually reach him. Only two threats exist, and both are
// read from the sim's own laws:
//   · the BITE needs the same elevation (|Δy| < 20) and adx < 13 — a floor
//     knight cannot reach a keeper on the gallery, so his crowd is noise;
//   · the THROW needs the foe in windup/throw, or walking inside its throw
//     window with a cooldown that expires before the slash releases.
// Axes already in the air are rule 0's, not this function's.
function chargeSafe(gs, p, foe, cfg) {
    if (foe.state === 'dead' || foe.hp <= 0) return true
    if (foe.state === 'hurt') return true                    // it cannot act for 14-16 ticks
    const adx = Math.abs(foe.x - p.x)
    const sameLevel = Math.abs(p.y - foe.y) < BITE_LEVEL     // the bite law's gate

    if (foe.state === 'windup') {
        // committed to a throw that leaves at windup's end — the axe is in
        // the air before the charge finishes and the keeper cannot dodge it.
        // Wait it out (rule 0 jumps the arc once it is readable).
        return false
    }
    if (foe.state === 'throw') return false                  // the axe is already flying

    // walking / idle. The bite only counts on the keeper's own level.
    if (sameLevel) {
        // crowding foes close `cfg.walk` px per tick: one must not reach bite
        // range (13 px) before the slash releases at charge's end.
        const closing = (adx - 13) / Math.max(cfg.walk, 0.01)
        if (closing < CHARGE_TICKS + 6) return false
    }
    // The throw window: the foe winds up when adx ∈ [throwMin, range] and its
    // cooldown is spent. If that is true now, or the cooldown expires inside
    // the charge, an axe is loosed before the slash lands — do not start.
    if (adx >= cfg.throwMin && adx <= cfg.range) {
        if (foe.cooldown <= 0) return false                  // winds up this very tick
        if (foe.cooldown < CHARGE_TICKS) return false        // winds up mid-charge
    }
    return true
}

// ── the Gate Hall (room 0): candle, heart, bonewright, then descend ─────────
function planGate(gs, inp) {
    const p = gs.player
    const s = gs.skeleton

    if (dodge(p, gs, inp)) return inp

    // the candle
    if (gs.candle.alive) {
        const dxc = gs.candle.x - p.x
        if (Math.abs(dxc) <= 42 && p.onGround) {
            if (chargeSafe(gs, p, s, FOES.skel)) return chargeAndRelease(p, inp)
            // no opening — drift away from the FOE (not the candle): the bite
            // is what closes range, and drifting re-opens the chargeSafe window
            const away = s.x > p.x ? 'left' : 'right'
            inp.left = away === 'left' && p.x > WALL_L + 16
            inp.right = away === 'right' && p.x < WALL_R - 16
            return inp
        }
        inp.right = dxc > 0
        inp.left = dxc < 0
        return inp
    }

    // the heart
    if (gs.heart && gs.heart.landed && gs.heart.room === 0) {
        const dxh = gs.heart.x - p.x
        if (Math.abs(dxh) > 2) {
            inp.right = dxh > 0
            inp.left = dxh < 0
            return inp
        }
    }

    // the bonewright is down — hold right; the descent fires at the hall's edge
    if (s.hp <= 0 || s.state === 'dead') {
        inp.right = true
        return inp
    }

    return fightFoe(gs, inp, s, FOES.skel, null)
}

// ── the Vigil Hall (room 1): climb, iron candle, heart, knight ──────────────
function planVigil(gs, inp) {
    const p = gs.player
    const k = gs.knight
    const onGallery = p.onGround && Math.abs(p.y - GALLERY_Y) < 2

    // the strip is a commitment: no dodge while mounted
    if (p.state === 'stair') {
        // going up (candle still ahead) or down (already looted)?
        if (gs.ironCandle.alive || (gs.heart && gs.heart.landed && gs.heart.room === 1)) {
            inp.up = true; inp.right = true       // climb toward the gallery
        } else {
            inp.down = true; inp.left = true      // drop back to the floor
        }
        return inp
    }

    if (dodge(p, gs, inp)) return inp

    // the iron candle is alive — reach the gallery and break it
    if (gs.ironCandle.alive) {
        if (!onGallery) {
            // on the FLOOR under the strip (a knockback can drop you there):
            // the strip is grabbable only inside its x-range AND only within
            // STAIR_GRAB (26 px) of the strip line — on the floor that is
            // x ∈ [40, 66]. And the mount reads the UP EDGE: pressing up
            // where it cannot grab sticks prevUp and the real edge at the
            // foot never fires. Walk into the grabbable band, then press.
            const onFloor = p.onGround && p.y > GALLERY_Y + 4
            if (onFloor) {
                if (p.x >= STAIR_BASE_X && p.x <= STAIR_BASE_X + 26) { inp.up = true; return inp }
                if (p.x > STAIR_BASE_X + 26) { inp.left = true; return inp }
                inp.right = true; return inp           // west of the foot: walk to it
            }
            if (!p.onGround) return inp                        // falling: ride it out
            if (p.x < STAIR_BASE_X) { inp.right = true; return inp }  // walk to the foot
            inp.up = true; return inp                                   // mount + climb
        }
        const dxc = gs.ironCandle.x - p.x
        if (Math.abs(dxc) <= 42) {
            if (chargeSafe(gs, p, k, FOES.knight)) return chargeAndRelease(p, inp)
            inp.right = dxc > 0; inp.left = dxc < 0     // shuffle along the gallery
            return inp
        }
        inp.right = dxc > 0
        inp.left = dxc < 0
        return inp
    }

    // the iron heart — bank it while the gallery is safe
    if (gs.heart && gs.heart.landed && gs.heart.room === 1) {
        const dxh = gs.heart.x - p.x
        if (Math.abs(dxh) > 2) { inp.right = dxh > 0; inp.left = dxh < 0; return inp }
    }

    // the knight is down — the run ends on his crumble; stand and wait
    if (k.hp <= 0 || k.state === 'dead') return inp

    // looted: drop to the floor. The whip cannot reach him from up here.
    if (onGallery) { inp.left = true; return inp }   // walk off the west edge

    // on the floor: fight the Iron Knight, never past the return descent
    return fightFoe(gs, inp, k, FOES.knight, 32)
}

// rules 5–7 against a foe, with an optional leftward clamp (the Vigil Hall's
// return descent lives at x≤26; the planner never presses left past the clamp)
function fightFoe(gs, inp, foe, cfg, clampLeft) {
    const p = gs.player
    const dx = foe.x - p.x
    const adx = Math.abs(dx)

    // 5. strike when the sim owes the foe no action: hurt, or walking in with
    //    runway that outlasts the charge
    if (adx <= 44 && p.onGround && chargeSafe(gs, p, foe, cfg)) {
        return chargeAndRelease(p, inp)
    }

    // 6. close the distance
    if (adx > 46) {
        inp.right = dx > 0
        inp.left = dx < 0 && (clampLeft == null || p.x > clampLeft)
        return inp
    }

    // 7. no opening — back off, wall-aware. Retreat into the wall with a
    //    crowding foe is a death by a thousand bites; instead turn, face and
    //    trade: the bite costs 1 hp, the point-blank slash costs the foe 1 hp
    //    and 14-16 ticks of peace.
    const retreat = dx > 0 ? 'left' : 'right'
    const roomLeft = p.x > WALL_L + 16
    const roomRight = p.x < WALL_R - 16
    const canRetreat = retreat === 'left' ? roomLeft && (clampLeft == null || p.x > clampLeft) : roomRight
    if (canRetreat) {
        inp.left = retreat === 'left'
        inp.right = retreat === 'right'
        return inp
    }
    // cornered: face the foe, then slash from point blank
    const toward = dx > 0
    if ((toward && p.facing !== 1) || (!toward && p.facing !== -1)) {
        inp.left = !toward          // one tick to turn — facing follows the walk
        inp.right = toward
        return inp
    }
    return chargeAndRelease(p, inp)
}
