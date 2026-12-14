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
//   1. An axe is coming down near you — JUMP. Survival first. (Never on the
//      strip: the climb is a commitment, the original's rule.)
//   2. The room's candle is unbroken — reach it and charge the whip to FULL.
//   3. A heart lies landed in this room — walk over it. Ammo banked.
//   4. The room's foe is down — leave by the hall's edge (descend / return).
//   5. The foe is stationary (winding up, throwing, reeling, cooling) and in
//      reach — charge the whip to FULL and release.
//   6. Out of reach — close the distance.
//   7. In reach but it is moving — back off and wait for an opening. (In the
//      Vigil Hall never back past x≈32: the return descent lives at x≤26.)
//
// Charging is read from the sim, not remembered: p.state === 'charge' and
// p.charge tell the planner exactly how long the button has been held, so the
// release at charge >= 34 is a FULL-charge tier-3 slash, every time.

const GALLERY_Y = 160          // local copy so the planner stays dependency-light
const STAIR_BASE_X = 40

export function plan(gs) {
    const inp = {}
    if (!gs || gs.phase !== 'play' || gs.end || gs.trans) return inp
    const p = gs.player
    if (p.state === 'dead' || p.state === 'hurt' || p.state === 'descend') return inp
    return gs.room === 0 ? planGate(gs, inp) : planVigil(gs, inp)
}

function chargeAndRelease(p, inp) {
    if (p.state === 'charge') { if (p.charge < 34) inp.a = true; return inp }
    if (p.state === 'idle' || p.state === 'walk') { inp.a = true; return inp }
    return inp // mid-slash: hold still until it recovers
}

function dodge(p, gs, inp) {
    for (const ax of gs.axes) {
        if (ax.vy > 0.5 && Math.abs(ax.x - p.x) < 24 && p.onGround &&
            (p.state === 'idle' || p.state === 'walk' || p.state === 'air')) {
            inp.b = true
            return true
        }
    }
    return false
}

// ── the Gate Hall (room 0): candle, heart, bonewright, then descend ─────────
function planGate(gs, inp) {
    const p = gs.player
    const s = gs.skeleton

    if (dodge(p, gs, inp)) return inp

    // the candle
    if (gs.candle.alive) {
        const dxc = gs.candle.x - p.x
        if (Math.abs(dxc) <= 42 && p.onGround) return chargeAndRelease(p, inp)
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

    return fightFoe(gs, inp, s, null)
}

// ── the Vigil Hall (room 1): climb, iron candle, heart, descend, knight ─────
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
            if (p.x < STAIR_BASE_X) { inp.right = true; return inp }  // walk to the foot
            inp.up = true; return inp                                   // mount + climb
        }
        const dxc = gs.ironCandle.x - p.x
        if (Math.abs(dxc) <= 42) return chargeAndRelease(p, inp)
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
    return fightFoe(gs, inp, k, 32)
}

// rules 5–7 against a foe, with an optional leftward clamp (the Vigil Hall's
// return descent lives at x≤26; the planner never presses left past the clamp)
function fightFoe(gs, inp, foe, clampLeft) {
    const p = gs.player
    const dx = foe.x - p.x
    const adx = Math.abs(dx)
    const still = foe.state === 'windup' || foe.state === 'throw' || foe.state === 'hurt' || foe.cooldown > 40

    // 5. strike the stationary foe
    if (still && adx <= 44 && p.onGround) return chargeAndRelease(p, inp)

    // 6. close the distance
    if (adx > 40) {
        inp.right = dx > 0
        inp.left = dx < 0 && (clampLeft == null || p.x > clampLeft)
        return inp
    }

    // 7. back off and wait for an opening
    inp.left = dx > 0 && (clampLeft == null || p.x > clampLeft)
    inp.right = dx < 0
    return inp
}
