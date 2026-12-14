// THE AUTOPILOT — a deterministic Vigil-keeper: same world state in, same
// inputs out, tick for tick. It scripts the attract demo AND proves the hall
// can be cleared (scripts/whipcandlecheck.mjs drives it with nothing but
// these inputs).
//
// Rules, in strict order, never Math.random:
//   1. An axe is coming down near you — JUMP. Survival first.
//   2. The candle is unbroken — walk to it and charge the whip to FULL.
//   3. A heart lies on the floor — walk over it. Ammo banked.
//   4. The bonewright is down — stroll to center stage and wait for the hall.
//   5. The bonewright is stationary (winding up, throwing, reeling, or
//      cooling down) and in reach — charge the whip to FULL and release.
//   6. Out of reach — close the distance.
//   7. In reach but it is moving — back off and wait for an opening.
//
// Charging is read from the sim, not remembered: p.state === 'charge' and
// p.charge tell the planner exactly how long the button has been held, so
// the release at charge >= 34 is a FULL-charge tier-3 slash, every time.

export function plan(gs) {
    const inp = {}
    if (!gs || gs.phase !== 'play' || gs.end) return inp
    const p = gs.player
    const s = gs.skeleton
    if (p.state === 'dead' || p.state === 'hurt') return inp

    // 1. dodge — an axe descending toward you
    for (const ax of gs.axes) {
        if (ax.vy > 0.5 && Math.abs(ax.x - p.x) < 24 && p.onGround &&
            (p.state === 'idle' || p.state === 'walk' || p.state === 'air')) {
            inp.b = true
            return inp
        }
    }

    const chargeAndRelease = () => {
        if (p.state === 'charge') { if (p.charge < 34) inp.a = true; return inp }
        if (p.state === 'idle' || p.state === 'walk') { inp.a = true; return inp }
        return inp // mid-slash: hold still until it recovers
    }

    // 2. the candle
    if (gs.candle.alive) {
        const dxc = gs.candle.x - p.x
        if (Math.abs(dxc) <= 42 && p.onGround) return chargeAndRelease()
        inp.right = dxc > 0
        inp.left = dxc < 0
        return inp
    }

    // 3. the heart
    if (gs.heart && gs.heart.landed) {
        const dxh = gs.heart.x - p.x
        if (Math.abs(dxh) > 2) {
            inp.right = dxh > 0
            inp.left = dxh < 0
            return inp
        }
    }

    // 4. the bonewright is down
    if (s.hp <= 0 || s.state === 'dead') {
        inp.right = p.x < 120
        return inp
    }

    // 5. strike the stationary bonewright
    const dxs = s.x - p.x
    const adxs = Math.abs(dxs)
    const still = s.state === 'windup' || s.state === 'throw' || s.state === 'hurt' || s.cooldown > 40
    if (still && adxs <= 44 && p.onGround) return chargeAndRelease()

    // 6. close the distance
    if (adxs > 40) {
        inp.right = dxs > 0
        inp.left = dxs < 0
        return inp
    }

    // 7. back off and wait for an opening
    inp.left = dxs > 0
    inp.right = dxs < 0
    return inp
}