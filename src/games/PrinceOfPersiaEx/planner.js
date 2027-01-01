// planner.js — the reactive brain of PRINCE OF PERSIA EX. Hold right, jump at
// walls, spike runs and gaps, climb over whatever the auto-grab catches. The
// SAME code runs the attract demo, answers the DebugKit's PROGNOSIS ("can this
// still be won from here?"), and re-proves the courts winnable in popexcheck
// — one brain, three jobs (the PoP planner's pattern, #7243).

import { CFG, chompDown } from './sim.js'
import { ROOM_W } from './levels.js'

const T = CFG.TILE

export const makeDemo = () => ({ jumpT: 0, lastX: -1, stuckT: 0, strikeCD: 0 })

const solidAt = (g, c, r) => {
    if (c < 0 || c >= g.W) return true
    if (r < 0 || r >= g.H) return false
    const v = g.level.solid[r * g.W + c]
    // #8396: water is not a wall — and #13211: the pool is swum, not waded;
    // either way the brain's probes read it open, and the floor under the
    // water is the floor the gap probes read, so the pool is never a gap
    // either (the pool bottom law keeps bedrock under every drop)
    return v !== 0 && v !== 4
}

const tileAt = (g, c, r) =>
    c < 0 || c >= g.W || r < 0 || r >= g.H ? 0 : g.level.solid[r * g.W + c]

export function demoInput(d, g) {
    const p = g.p
    const inp = {}
    if (g.status !== 'play') return inp
    if (p.state === 'hang') { inp.up = true; d.jumpT = 0; return inp } // climb over what we caught
    if (p.state === 'climb') { d.jumpT = 0; return inp }
    // #13211: the pool is crossed on the stroke — hold the heading; the
    // watchdog and the hop are suspended (a swim is not stuck: the water
    // carries him, and the pool's own edge is the way out — the open rim
    // steps out, a face with a reachable rim answers the climb-out).
    if (p.state === 'swim') { d.stuckT = 0; d.jumpT = 0; inp.right = true; return inp }
    if (p.state === 'climbout') { d.stuckT = 0; d.jumpT = 0; return inp }

    // stage 2b: the duel. A live guard on our floor that has noticed us (or
    // is nearly upon us) is the wall — the brain answers with steel: close
    // and face it, hold Block through the wind-up telegraph, riposte the
    // stun. The stuck watchdog is suspended here; a standoff is not stuck.
    // stage 4 slice 4: the NEAREST such guard — the gallery's etiquette means
    // the closest engaged guard is the duelist and the escorts wait their turn
    // at the standoff, so the brain fights the one that fights it (and when
    // the duelist falls, the promoted escort is already the nearest).
    let gd = null
    let gdDx = Infinity
    for (const o of g.guards) {
        if (o.dead || Math.abs(o.y - p.y) >= T * 0.6) continue
        const oDx = Math.abs(o.x - p.x)
        if (oDx > CFG.GUARD_SIGHT + 60) continue
        if (oDx < gdDx) { gdDx = oDx; gd = o }
    }
    if (gd && (gd.state !== 'patrol' || gdDx <= 100)) {
        d.stuckT = 0
        return duelInput(d, g, gd, inp)
    }

    // stage 4 slice 2: the lair of the shadow — at the exit's room, stand and
    // let it merge (the rebuild's planner, verbatim): the shadow peels off its
    // replay and folds back into the prince, and the lair's door answers only
    // the merged prince. The stuck watchdog is suspended here — a standing
    // merge is not stuck — and so is any carry-over hop.
    if (g.level.merge && g.shadow && !g.shadow.dead && !g.merged &&
        g.room === Math.floor(g.level.exit.c / ROOM_W)) {
        d.stuckT = 0
        d.jumpT = 0
        return inp
    }

    // stage 4 slice 3: the button court — the rebuild's planner law: stand on
    // the raise button until the gate is fully up, then race the close. The
    // mouse holds it too (it runs ahead and never lets go); if the door is
    // barred when the brain reaches it, the brain waits for the hold — a wait
    // is not stuck, and the watchdog is suspended for both. The race itself
    // falls through to the walk below, so the court's own hazards still get
    // their probes.
    if (g.level.button) {
        const k = g.level.button
        const fc = Math.floor(p.x / T)
        if (k.c === fc && p.onGround && g.gateOpen < 0.99) {
            d.stuckT = 0
            d.jumpT = 0
            return inp                                              // hold it fully up
        }
        if (g.gateOpen < CFG.GATE_OPEN && g.room === Math.floor(g.level.exit.c / ROOM_W)) {
            d.stuckT = 0
            d.jumpT = 0
            return inp                                              // the door is barred — wait for the hold
        }
    }
    // stage 4 slice 4: the drop-button court — the brain never holds 'd'
    // itself (the slam makes a temporary hold futile: step off and the gate
    // is back at its sill); it waits at the door for the mouse's permanent
    // hold, as it waits for any barred gate. A wait is not stuck.
    if (g.level.dropButton && g.gateOpen < CFG.GATE_OPEN && g.room === Math.floor(g.level.exit.c / ROOM_W)) {
        d.stuckT = 0
        d.jumpT = 0
        return inp
    }

    // stage 4 slice 4: the trapdoor field — walk it, never stand on it. The
    // prince's weight starts the warn; the walk resets it; a stall on a plank
    // is a death and a hop is a risk, so the field gets its own probe: keep
    // walking right, watchdog and hop suspended. It runs BEFORE the chomper
    // probe — the field is crossed on foot, and the jaws' wait must never
    // freeze the brain on a plank.
    if (g.traps.length && p.onGround) {
        const fc = Math.floor(p.x / T)
        const fr = Math.floor((p.y + 1) / T)
        let onField = false
        for (const t of g.traps) {
            if (t.open) continue
            if (t.r === fr && t.c > fc && t.c <= fc + 2) { onField = true; break }
            if (t.r === fr && t.c === fc) { onField = true; break }
        }
        if (onField) {
            d.stuckT = 0
            d.jumpT = 0
            inp.right = true
            return inp
        }
    }

    // stage 4 slice 3: the chomper — wait for the jaws, then cross (the
    // rebuild's planner law, verbatim: the up-window must hold long enough to
    // clear the whole cell at a run, or the brain waits behind the jaws; once
    // committed — past the skid distance — it gets clear). A wait is not
    // stuck: the watchdog is suspended while the brain stands for the cycle.
    if (p.onGround) {
        const fc = Math.floor(p.x / T)
        for (const ch of g.chomps) {
            if (ch.room !== g.room) continue
            const ahead = ch.c - fc
            if (ahead > 0 && ahead <= 3) {
                if (chompDown(g, ch)) {
                    d.stuckT = 0
                    if (p.x > ch.c * T) { inp.right = true; return inp }   // committed — get clear
                    return inp                                              // wait behind the jaws
                }
                const ph = (g.tick + ch.phase) % CFG.CHOMP_PERIOD
                const upLeft = ph < CFG.CHOMP_WAIT ? CFG.CHOMP_WAIT - ph : 0
                const edge = ch.c * T
                const far = (ch.c + 1) * T + CFG.BODY_W / 2
                const stopDist = Math.abs(p.vx) > 1.65 ? Math.abs(p.vx) * 5 : 0
                const crossTime = (far - p.x) / CFG.RUN_MAX + 8
                if (p.x + stopDist < edge) {
                    d.stuckT = 0
                    if (upLeft < crossTime) return inp                      // not up long enough — wait
                    inp.right = true
                    return inp
                }
                inp.right = true
                return inp
            }
        }
    }

    inp.right = true
    if (!p.onGround) {
        // the hold lives in real ticks and is SENT in the air too: the sim's
        // variable gravity (JUMP_HOLD_G) only engages while the button is held
        // through the rise, so dropping the input — as stage 1 did — made
        // every jump a tap AND froze jumpT across hang/climb, which re-fired
        // as a residual hop on every landing (stage 2a: the chain of hops
        // carried the brain into the moon terrace's shaft).
        if (d.jumpT > 0) { inp.jump = true; d.jumpT-- }
        return inp
    }

    // stuck watchdog: if the court stops moving us, hop again
    if (Math.abs(p.x - d.lastX) < 0.5) d.stuckT++
    else d.stuckT = 0
    d.lastX = p.x
    if (d.stuckT > 90 && d.jumpT <= 0) { d.jumpT = 16; d.stuckT = 0 }

    // a wall at body height ahead …
    const wall = solidAt(g, Math.floor((p.x + 26) / T), Math.floor((p.y - 12) / T))
    // … a spike run — solid but lethal, and unlike a wall you cannot press
    // your flank against it and ride the rise over (the block parks the body
    // exactly at the spike's face, and contact kills), so it gets a longer
    // lead: the held jump needs ~5 ticks of rise to clear a 1-tile spike …
    const spike = tileAt(g, Math.floor((p.x + 44) / T), Math.floor((p.y - 12) / T)) === 2
    // … or no floor within a short fall ahead (two probes: the gap probe must
    // see a step one course down, or it would leap off every ledge edge)
    const cAhead = Math.floor((p.x + 34) / T)
    const gap = !solidAt(g, cAhead, Math.floor((p.y + 8) / T)) &&
        !solidAt(g, cAhead, Math.floor((p.y + 56) / T))
    // … or an untouched poison flask 1–2 tiles ahead on this same floor (stage
    // 3 slice 1). The 1989 brain hops those on a 2–4 tile window — but EX's
    // held hop carries ~3.9 tiles (measured: D 187 px, apex 3.3 floors, 52
    // ticks), so a 4-tile trigger would land the prince ON the vial. Triggering
    // at ≤2 tiles lands ~91 px past it, and the 18 px pickup radius is crossed
    // near the apex, two-plus floors up — clean air under the rebuild's row
    // rule, which EX keeps verbatim.
    const poison = g.pots.some((pot) => {
        if (pot.type !== 'b' || pot.taken) return false
        if (Math.abs(p.y - (pot.r + 1) * T) >= T * 0.5) return false
        const ahead = pot.c * T + T / 2 - p.x
        return ahead > T && ahead <= 2 * T
    })
    if ((wall || spike || gap || poison) && d.jumpT <= 0) d.jumpT = 16
    if (d.jumpT > 0) { inp.jump = true; d.jumpT-- }
    return inp
}

// The duel, in the 1989 grammar: the guard's wind-up is the telegraph and
// Block held through it is the parry; the parry's stun is the opening and
// Strike is the answer. The brain never jumps in a duel — the floor is whole,
// the fight is the lesson — and it never strikes outside its own reach.
function duelInput(d, g, gd, inp) {
    const p = g.p
    const dx = gd.x - p.x
    const adx = Math.abs(dx)
    if (d.strikeCD > 0) d.strikeCD--
    if (!p.onGround) {
        if (d.jumpT > 0) { inp.jump = true; d.jumpT-- }
        return inp
    }
    // the riposte: the stunned guard is open — one swing per opening. But the
    // swing owns the body for 23 ticks (strikeT > 0 locks Block out), and a
    // guard that wakes in reach re-opens its window hit0 ticks after the wake
    // (the post guard's measured 42 ticks after the parry: 28 stun + 1 wake +
    // 13 telegraph). A swing started too early is still in flight when the
    // window opens — the prince eats the first window tick and parries a tick
    // late (the guard post's third wind-up, stage 3: stunT=9 cost a heart).
    // Gate the riposte on a stun that can hold the whole swing: the window
    // opens STRIKE_DUR + 1 ticks after the riposte at the latest, so the stun
    // must have at least that many ticks left — 12 for the guard's 13-tick
    // window lead, 17 for the vizier's 8 (stage 5 slice 1). An opening that
    // closes too fast is answered with Block, as always.
    if (gd.state === 'stunned' && d.strikeCD === 0 && adx <= CFG.STRIKE_REACH - 4 &&
        gd.stunT >= CFG.STRIKE_DUR + 1 - gd.hit0) {
        inp.strike = true
        d.strikeCD = 30
        return inp
    }
    // the parry: hold Block through the whole telegraph (the hit window is
    // the wind-up's last ticks; holding from its first covers all of them)
    if (gd.state === 'wind') { inp.up = true; return inp }
    // the cooldown and the wake: stand at the riposte's own range and wait for
    // the guard to commit again. The stand-off must BE the riposte gate
    // (STRIKE_REACH - 4): a band between the two used to exist where the brain
    // could neither swing nor close — and a guard penned to a ledge that
    // cannot reel away froze the relay there (#8211, the guard post's pair)
    if (adx > CFG.STRIKE_REACH - 4) inp[dx > 0 ? 'right' : 'left'] = true
    return inp
}