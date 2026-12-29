// THE AUTOPILOT — a deterministic Vigil-keeper: same world state in, same
// inputs out, tick for tick. It scripts the attract demo AND proves the run
// can be finished in one sitting (scripts/whipcandlecheck.mjs drives it with
// nothing but these inputs).
//
// Two halls, one plan. In the Gate Hall: break the candle, bank the heart,
// put the bonewright down, then DESCEND. In the Vigil Hall: climb the strip,
// break the iron candle on the gallery, bank its heart, drop back to the
// floor, and put the Iron Knight down — his crumble banks the both-halls
// milestone, and the broken iron flame lights the hidden stair below the
// hall's east edge. Below waits the throne room: the Ashen Sovereign, two
// forms, one law. The crown is the only weak point, and it is bare only when
// the hood falls back — BOSS_EXPOSED is read from the sim, never re-typed.
// The planner hovers the tap band, strikes the still exposed states, jumps
// the curse bolts (rule 0, flat flight) and the king's dash (on the lean).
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
import { FOES, BOSS_TP, BOSS_EXPOSED, BOSS_VANISH, BOSS_DASH_VX, BOSS_DASH_TICKS, GROUND_Y, CLOCK_BLOCK } from './sim.js'

const GALLERY_Y = 160          // local copies so the planner stays dependency-light
const STAIR_BASE_X = 40
const AXE_GRAV = 0.15          // the sim's projectile law, mirrored in axeImpactTick
const WALL_L = 14, WALL_R = 242
const CHARGE_TICKS = 34        // a full charge is this long; the foe moves during it
const BITE_LEVEL = 20          // the bite law's elevation gate (|Δy| < 20)

export function plan(gs, variant) {
    const inp = {}
    if (!gs || gs.phase !== 'play' || gs.end || gs.trans) return inp
    const p = gs.player
    if (p.state === 'dead' || p.state === 'hurt' || p.state === 'descend') return inp
    if (gs.room === 2) return planThrone(gs, inp)
    // room 3 is the clock room's, and only the demo variant (plan(gs, 1),
    // #7887 item 7) enters it: the attract demo shows players the secret,
    // while the proof run's plan — no variant — never does, and its ledger
    // stands. The default plan idles here; it can never reach the room.
    if (gs.room === 3) return variant ? planClockRoom(gs, inp) : inp
    // room 4 is the bone corridor's (#8135), and NO plan enters it — not the
    // proof's, not the demo's: the door is a breakable pillar no autopilot
    // breaks, and the ledger's 3850/5600 stand (the clock room's precedent,
    // doubled). The corridor belongs to the keeper's hand alone.
    if (gs.room === 4) return inp
    return gs.room === 0 ? planGate(gs, inp) : planVigil(gs, inp, variant)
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
    // the roost is airborne (#12312): a charge started into a swoop releases
    // into the climb — wait it out on the feet, the bite law's own patience.
    // Room-0 only: the roost is the Gate Hall's, and outside it the hall law
    // holds the swoop where it was left.
    const bat = gs.room === 0 ? gs.bat : null
    if (bat && bat.hp > 0 && (bat.state === 'dive' || bat.state === 'hover' || bat.state === 'climb')) return false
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

    // the swoop (#12312) needs no footwork of its own: the bite only counts
    // on a COMMITTED keeper (idle, crouch, charge, whip, throw), and the
    // charge gate below holds the keeper off the committed states while the
    // swoop is in the air — the walk that answers the coil is the walk the
    // hall's own plans already give.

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

    // the niche detour — the sconce hides the hourglass, and the proof runs
    // on the drops it ACTUALLY finds: with the bonewright down, hop the
    // ledge, tap the sconce, stand on the falling glass. Straight-up jump
    // (no air control — the landing is the takeoff column), tap facing the
    // niche, then walk the drop home. The descent waits below.
    if ((gs.niche.alive || gs.glassdrop) && (s.hp <= 0 || s.state === 'dead')) {
        if (gs.glassdrop) {
            // the glass waits on the ledge — stand on it
            const dxg = gs.glassdrop.x - p.x
            if (Math.abs(dxg) > 3) { inp.right = dxg > 0; inp.left = dxg < 0 }
            return inp
        }
        if (gs.glass > 0) { inp.right = true; return inp }   // banked — off the ledge, to the stair
        if (p.onGround && p.y < GROUND_Y) {
            // on the ledge: face the sconce and tap (reach 26 covers 208).
            // The press is one tick — a held A is a charging keeper, and a
            // charging keeper never releases: mid-swing, stand and let it land.
            const f = Math.sign(gs.niche.x - p.x) || 1
            if (p.facing !== f) { inp.left = f < 0; inp.right = f > 0; return inp }
            if (p.state === 'idle' || p.state === 'walk') inp.a = true
            return inp
        }
        // on the floor: walk the jump column (x 188), then straight up.
        // The press is grounded-only: airborne, B is released, so a missed
        // ledge is a retry, not a held button that never re-fires.
        if (Math.abs(p.x - 188) > 3) {
            inp.right = p.x < 188
            inp.left = p.x > 188
            return inp
        }
        if (p.onGround) inp.b = true
        return inp
    }

    // the bonewright is down — hold right; the descent fires at the hall's edge
    if (s.hp <= 0 || s.state === 'dead') {
        inp.right = true
        return inp
    }

    return fightFoe(gs, inp, s, FOES.skel, null)
}

// ── the Vigil Hall (room 1): climb, iron candle, heart, knight ──────────────
function planVigil(gs, inp, variant) {
    const p = gs.player
    const k = gs.knight
    const onGallery = p.onGround && Math.abs(p.y - GALLERY_Y) < 2
    // the demo variant's clock-room detour (#7887 item 7): live once the iron
    // candle is looted and its heart banked; sealed once the room is cleared
    // or expired (clock.done). The proof run passes no variant — never live.
    const detour = variant && !gs.clock.done && !gs.ironCandle.alive && !gs.heart

    // the strip is a commitment: no dodge while mounted
    if (p.state === 'stair') {
        // going up (candle still ahead, or the detour needs the gallery) or
        // down (already looted)?
        if (gs.ironCandle.alive || (gs.heart && gs.heart.landed && gs.heart.room === 1) || detour) {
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

    // ── the detour (#7887 item 7): the gilded block is the door — break it,
    // walk left into the doorway it leaves, and the room takes him (room 3 is
    // planClockRoom's). Clearing the room seals the door (clock.done), so the
    // walk back out is the walk back out, and the standard plan below resumes
    // with the drop to the floor. An expiry would seal it the same way — the
    // detour degrades, it never strands.
    if (detour) {
        if (gs.room === 1) {
            if (gs.clockBlock.alive) {
                if (onGallery) {
                    const dxb = CLOCK_BLOCK.x - p.x
                    // the slash goes where the keeper FACES: banking the iron
                    // heart leaves him facing east of the block, so turn into
                    // the lash (or stand on the block's own line) before the
                    // charge — a full charge facing away breaks nothing
                    const turned = Math.abs(dxb) < 6 || p.facing === Math.sign(dxb)
                    if (Math.abs(dxb) <= 42 && turned && chargeSafe(gs, p, k, FOES.knight)) return chargeAndRelease(p, inp)
                    inp.right = dxb > 0; inp.left = dxb < 0
                    return inp
                }
                return climbToGallery(gs, inp, p)
            }
            if (onGallery) { inp.left = true; return inp }   // at x <= 100 the doorway takes him
            return climbToGallery(gs, inp, p)
        }
        return inp   // room 3 is planClockRoom's; anywhere else the detour waits
    }

    // the knight is down — his crumble banks the both-halls milestone (the
    // ledger's 1650). Wait it out on the floor, then take the hidden stair:
    // the iron flame is lit, and the Vigil Hall's east edge is no longer a
    // wall. The run ends only when the Sovereign falls, below.
    if (k.hp <= 0 || k.state === 'dead') {
        if (onGallery) { inp.left = true; return inp }    // drop to the floor first
        if (gs.halls) { inp.right = true; return inp }    // hold right at the east edge
        return inp                                        // wait out the crumble
    }

    // looted: drop to the floor. The whip cannot reach him from up here.
    if (onGallery) { inp.left = true; return inp }   // walk off the west edge

    // on the floor: fight the Iron Knight, never past the return descent
    return fightFoe(gs, inp, k, FOES.knight, 32)
}

// the strip climb for the detour only — the iron-candle branch keeps its own
// proven copy of this walk. A knockback low is the only way here: neither the
// gallery nor the clock room holds a foe that can reach the keeper.
function climbToGallery(gs, inp, p) {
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

// ── the clock room (room 3) — the demo variant only (#7887 item 7) ──────────
// No foe lives here (audited), so there is no dodge and no charge gate: walk,
// full-charge, break. Every candle buys the room clock +120 back; the fifth
// clears the room, and the payout SEALS the door (clock.done) — the walk out
// (hold right at the exit line) is the walk out, and the standard plan
// resumes on the gallery. Were the clock ever to expire, the sim spits the
// keeper out and seals the room the same way: the detour degrades, never
// strands. The room laws are read from the sim (gs.clock), never re-typed.
function planClockRoom(gs, inp) {
    const p = gs.player
    if (gs.clock.done) {
        inp.right = true                            // hold right: x >= 226 walks out
        return inp
    }
    let target = null
    for (const tc of gs.clock.candles) {
        if (tc.alive && (!target || tc.x < target.x)) target = tc
    }
    if (!target) { inp.right = true; return inp }   // sealed mid-room: head out
    const dx = target.x - p.x
    // the slash goes where the keeper faces — and the door lands him facing
    // west (the entry walk held left), candle one east: turn into the lash
    // (or stand on the candle's own line) before the charge
    const turned = Math.abs(dx) < 6 || p.facing === Math.sign(dx)
    if (Math.abs(dx) <= 42 && turned && p.onGround) return chargeAndRelease(p, inp)
    inp.right = dx > 0; inp.left = dx < 0
    return inp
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

// ── the throne room (room 2): the Ashen Sovereign, two forms, one law ───────
//
// The crown is the only weak point and it is bare only in the STILL exposed
// states — the emerge and the king's recoil (recover2). The volley windup is
// exposed too, but it owns the bolt lane, and the king's lean (windup2) owns
// the jump: the pilot never stands in either swinging. The plan, in priority
// order: jump the bolts (they are flat and fast — the whole pair is one
// jump), jump the king's lean straight up (the 49-tick arc carries the dash
// under the keeper, and a straight-up jump keeps the facing — the recoil
// window then needs no turn), tap the crown only when the facing is already
// true (never walk into contact range to turn — a missed window recurs, a
// touch at one hp does not), and hold the hover band adx ∈ [20, 34] on the
// OPEN side of the room: while the veil is folded, drift to the table's next
// place and stand 27 px off it on the side with wall room behind, so the
// stalk's slow close can never pin the keeper against a wall.
function planThrone(gs, inp) {
    const b = gs.boss
    const p = gs.player
    if (b.deadT > 0) return inp     // the crumble — stand and watch the room go gold

    const adx = Math.abs(b.x - p.x)
    const free = p.onGround && (p.state === 'idle' || p.state === 'walk')
    const impact = free ? boltImpact(gs) : null

    // 1. the curse bolts — first, always: flat, fast, fired at the height the
    // keeper stood when they left. The pair is two beats on one line, so one
    // jump taken at the earliest sighted impact (30 ticks out) carries both:
    // straight up, no drift — the bolts fly the keeper's column, not a future
    // one. Sooner than 3 ticks and the keeper is still on the ground.
    if (impact !== null && impact >= 3 && impact <= 30) { inp.b = true; return inp }

    // 2. the king's charge — the lean is the whole tell, visible from its
    // first tick. The charge covers 55 px from where the king stood: CLOSE
    // (adx ≤ 41) it passes through the keeper and ends 13–36 past, so jump
    // it STRAIGHT UP at the lean's start — the 49-tick arc (clearing the
    // 20 px contact band from tick 4) carries the dash under the keeper, the
    // landing meets the recoil window, and with no walk held the facing
    // survives the jump. FAR (adx ≥ 42) the charge falls short of a keeper
    // who walks away — it dies 10+ px wide and the lean is spent: back off
    // the line instead of jumping onto it. (The 42–44 seam clips something
    // either way; the walk-away is the cheaper miss.) A dash already coming
    // and close is jumped the same way.
    if (free && (b.state === 'windup2' || b.state === 'dash') && adx >= 42) {
        const away = -Math.sign(b.x - p.x) || 1
        if (away < 0 && p.x > WALL_L + 16) inp.left = true
        else if (away > 0 && p.x < WALL_R - 16) inp.right = true
        return inp
    }
    if (free && b.state === 'windup2' && b.stateT >= 3 && adx <= 41) {
        // one exception to straight-up: when the charge dies on the wall
        // beside the keeper (the dash clamps within a touch of him), the
        // landing would meet the column. Take off the OTHER way — toward
        // the king's side, away from the wall — and the 49-tick drift (44 px)
        // carries the keeper clear of the clamp before he falls.
        const dir = Math.sign(p.x - b.x) || 1
        const raw = b.x + dir * BOSS_DASH_VX * BOSS_DASH_TICKS
        const clamp = dir > 0 ? Math.min(raw, WALL_R - 14) : Math.max(raw, WALL_L + 14)
        inp.b = true
        if (Math.abs(clamp - p.x) < 14) {
            if (dir > 0) inp.left = true
            else inp.right = true
        }
        return inp
    }
    if (free && b.state === 'dash' && b.dashDir !== 0 &&
        Math.sign(b.dashDir) === Math.sign(p.x - b.x) && adx < 42) { inp.b = true; return inp }

    // 3. the hourglass — the drop the run actually found, spent where it
    // matters: one flip at the fight's first free tick, before any bolt
    // exists (while the glass is in hand, B is the FLIP, not the jump — the
    // dodge would become a curse). 420 ticks of half-rate hall: the folds
    // take twice the real time to reposition, the bolts fly twice as slow,
    // and the approach reads at half pace.
    if (free && impact === null && gs.glass > 0 && gs.slowT === 0 &&
        b.state !== 'windup2' && b.state !== 'dash') {
        inp.b = true
        return inp
    }

    // 4. the crown — tap the STILL windows from inside the band. A tap is
    // one press and a release (tier 0, reach 26); the swing locks the body
    // 12 ticks, so the window must have room for the slash to fire and
    // connect: emerge at stateT <= 14, recover2 at <= 8. The volley windup
    // owns the bolt lane and the lean owns the jump — the pilot never swings
    // in either. Wrong facing: turn — but only from adx >= 17, where the one
    // walking tick that flips the facing still lands outside the contact
    // law's 13; closer than that, the window is not worth a touch.
    // The demon beneath the crown (#8629) inverts the vulnerability: every
    // part tolls, and the volley's RECOVER is a still window of its own —
    // the same <= 8 beat the king's recoil keeps (8 + 12 = 20: the swing
    // ends as the stalk begins, and the band's retreat outwalks the demon's
    // 0.8 close). The emerge window is the demon's too — same table, same
    // grace, same read.
    if (free && impact === null &&
        (b.state === 'emerge' || b.state === 'recover2' || (b.phase === 3 && b.state === 'recover'))) {
        const room = b.state === 'emerge' ? 14 : 8
        if (b.stateT <= room && adx >= 15 && adx <= 34) {
            const f = Math.sign(b.x - p.x) || 1
            if (p.facing === f) tapWhip(p, inp)
            else if (adx >= 17) { inp.left = f < 0; inp.right = f > 0 }
        }
    }

    // 5. hold the band — on the open side. While the veil is folded, walk to
    // the next table place's standing mark (27 px off it, the side that has
    // wall room BEHIND the mark) — but never through the place itself: a
    // path that crosses the spot ends in the column at the fold-away's end,
    // and a mark out of reach in the vanish's ticks is no mark at all. When
    // the crossing or the clock says no, back away from the spot instead —
    // survive the materialise, miss the window, live for the next one. Once
    // he is up, hold adx ∈ [20, 34]: closer and the contact law bites,
    // farther and the volley owns the lane.
    let move = 0
    if (b.state === 'vanish') {
        const spot = BOSS_TP[b.tpIndex % BOSS_TP.length]
        const mid = (WALL_L + WALL_R) / 2
        const want = spot > mid ? spot - 27 : spot + 27
        const dw = want - p.x
        const crosses = (p.x - spot) * (want - spot) < 0
        const reachable = (BOSS_VANISH - b.stateT) * 0.9 >= Math.abs(dw) + 6
        if (!crosses && reachable) move = Math.sign(dw)
        else move = Math.sign(p.x - spot) || 1
    } else if (adx > 34) {
        move = Math.sign(b.x - p.x) || 1
    } else if (adx < 20) {
        move = -Math.sign(b.x - p.x) || -1
    }
    if (move < 0 && p.x > WALL_L + 16) inp.left = true
    else if (move > 0 && p.x < WALL_R - 16) inp.right = true
    return inp
}

// One tap: press for exactly one tick (charge 0-1 → tier 0), then let go —
// the release fires it. Mid-charge or mid-swing, hold still: the tap is
// already in motion and a second press would only corrupt it.
function tapWhip(p, inp) {
    if (p.state === 'idle' || p.state === 'walk') inp.a = true
    return inp
}

// The earliest tick (1..40) an incoming bolt would overlap the player where
// he STANDS, or null. Mirrors the sim's bolt law exactly (stepProjectiles:
// bo.x±4 vs p.x±7, bo.y±3 vs p.y-26..p.y, flat flight, wall cull) — the
// dodge is only honest if it senses the box the sim hits with. In the slowed
// hall the bolts hang on the off-beat: the real arrival is twice the
// estimate, so the correction is doubled too.
function boltImpact(gs) {
    const p = gs.player
    const slow = gs.slowT > 0 ? 2 : 1
    let best = null
    for (const bo of gs.bolts) {
        if (Math.sign(bo.vx) !== Math.sign(p.x - bo.x)) continue   // flying away
        if (!(bo.y > p.y - 29 && bo.y < p.y + 3)) continue         // above/below the body
        const ticks = Math.ceil(Math.abs(p.x - bo.x) / Math.abs(bo.vx)) * slow
        if (ticks >= 1 && ticks <= 40 && (best === null || ticks < best)) best = ticks
    }
    return best
}
