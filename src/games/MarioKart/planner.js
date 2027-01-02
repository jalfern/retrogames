// SUPER MARIO KART — the autopilot. Same input contract as the player,
// same pure sim under it: scripts/kartcheck.mjs proves THIS wins the
// whole 5-lap GP from last place, and the attract demo in index.jsx is
// this exact brain driving the exact same machine, tick for tick.
// It steers with a speed-scaled look-ahead, brakes off the curvature
// ahead, clips the apex, steps around peels and oil stains, and spends
// items like a rude neighbour: shell at whoever is in front, banana at
// the entrance of a corner, mushroom the instant it lands.

import { progress, CCS } from './sim.js'

const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }

export function decide(g) {
    // the course rides in the game state (#11343) — the same brain drives
    // MARIO CIRCUIT and DONUT PLAINS 1 off whichever asphalt g.trk is
    const T = g.trk
    const k = g.karts[0]
    const inp = { u: true, d: false, l: false, r: false, drift: false, item: false }
    if (g.phase !== 'race' || k.finished) { inp.u = false; return inp }

    const look = 3 + Math.round(k.v * 2.4)
    const t = T.pts[(k.idx + look) % T.N]
    const kmax = T.aheadK((k.idx + look) % T.N, look + 8)
    let lat = -Math.sign(t.k) * Math.min(85, Math.abs(t.k) * 7.2e4)
    // traffic: if a rival sits on the chosen line just ahead, shift the line
    // to the open side — start last, pass everyone, that is the whole race
    for (const o of g.karts) {
        if (o === k) continue
        const dx = o.x - k.x; const dy = o.y - k.y
        const ahead = dx * Math.cos(k.a) + dy * Math.sin(k.a)
        if (ahead > 20 && ahead < 320) {
            const side = dx * -Math.sin(k.a) + dy * Math.cos(k.a)
            if (Math.abs(side - lat) < 70) lat = side >= 0 ? lat - 105 : lat + 105
        }
    }
    // peels on the line: see them, step around them — the harness proves
    // the whole race is still winnable with every cap in place
    for (const b of g.bananas) {
        const dx = b.x - k.x; const dy = b.y - k.y
        const ahead = dx * Math.cos(k.a) + dy * Math.sin(k.a)
        if (ahead > 15 && ahead < 300) {
            const side = dx * -Math.sin(k.a) + dy * Math.cos(k.a)
            if (Math.abs(side - lat) < 60) lat = side >= 0 ? lat - 110 : lat + 110
        }
    }
    // the character weapons on the line (#13434 gap 2): the CPU's fireballs,
    // eggs and poison mushrooms seek the HUMAN seat (the sim's own law — the
    // pack passes through), so the dodge is the player's own survival: the
    // peel law's OWN shape, see it, step to the open side — same band, same
    // step. A thrown fireball or egg closes at 10-19 px per tick; a narrow
    // late band gave the steering no time to answer (measured: the egg hit
    // through a 150 px dodge). The peel's 300 px is the proven warning
    // distance for a road hazard; the slick law runs AFTER this one and
    // keeps the final say on the line.
    for (const w of g.weapons) {
        const dx = w.x - k.x; const dy = w.y - k.y
        const ahead = dx * Math.cos(k.a) + dy * Math.sin(k.a)
        if (ahead > 15 && ahead < 300) {
            const side = dx * -Math.sin(k.a) + dy * Math.cos(k.a)
            if (Math.abs(side - lat) < 60) lat = side >= 0 ? lat - 110 : lat + 110
        }
    }
    // oil stains on the line (#11384 stage 2): the slick law asks a good
    // line to steer around them — "the rest ask the line for a steer, never
    // a coin flip" (#11165 item 6). The planner ate every stain on MARIO
    // CIRCUIT (a solo run spun a dozen times) and the eight-racer field
    // left no margin to absorb it. Same shape as the peel law: see it,
    // step to the open side.
    for (const s of T.SLICKS) {
        const dx = s.x - k.x; const dy = s.y - k.y
        const ahead = dx * Math.cos(k.a) + dy * Math.sin(k.a)
        if (ahead > 15 && ahead < 300) {
            const side = dx * -Math.sin(k.a) + dy * Math.cos(k.a)
            if (Math.abs(side - lat) < 60) lat = side >= 0 ? lat - 110 : lat + 110
        }
    }
    lat = Math.max(-130, Math.min(130, lat))
    // same low-speed cap as the CPUs: a spin to v~0 in a corner must not
    // ask the player's phantom thumb for a sideways bearing it cannot grip
    const arcPx = look * (T.len / T.N)
    lat = Math.max(-arcPx * 0.35, Math.min(arcPx * 0.35, lat))
    const tx = t.x + Math.cos(t.a + Math.PI / 2) * lat
    const ty = t.y + Math.sin(t.a + Math.PI / 2) * lat
    const da = wrap(Math.atan2(ty - k.y, tx - k.x) - k.a)
    if (da < -0.015) inp.l = true
    if (da > 0.015) inp.r = true

    // the engine class sets the ceiling too — the phantom thumb lifts at
    // the class's own top speed, not the 100cc default it was tuned at
    const vmax = Math.min((CCS[g.cc] || CCS[1]).top, 0.0465 / Math.max(kmax, 8e-4))
    // a +/-25% bang-bang with 0.24 brake depth dives way under the target
    // speed — the old autopilot lost seconds to its own foot. Brake only a
    // little past the target, lift when over it: the short band stays on
    // the tire, and the player (and this demo of it) exits corners alive.
    if (k.v > vmax + 0.55) { inp.d = true; inp.u = false }
    else if (k.v > vmax) inp.u = false

    if (Math.abs(da) > 0.19 && k.v > 5.2) inp.drift = true
    // mini-turbo hysteresis (#7045): once the charge is building, commit to
    // the drift — carry it onto the straight and release there, instead of
    // dropping it the moment the corner eases (driftT only survives while
    // the button is held AND steerVis is nonzero, so keep a small steer)
    else if (k.driftT > 0 && Math.abs(da) > 0.05 && k.v > 5.2) {
        inp.drift = true
        if (da > 0.05) inp.r = true; else if (da < -0.05) inp.l = true
    }

    if (k.item) {
        if (k.item === 'mushroom') inp.item = true
        else if (k.item === 'shell' || k.item === 'tripleshell') {
            // the volley rides the green shell's rude-neighbour law (#11165
            // item 1): fire at whoever is in front — each press spends one
            // of the three, so the autopilot empties the hand at the pack.
            for (const o of g.karts) {
                if (o === k || o.finished) continue
                const dd = Math.hypot(o.x - k.x, o.y - k.y)
                if (dd < 1200 && Math.abs(wrap(Math.atan2(o.y - k.y, o.x - k.x) - k.a)) < 0.35) { inp.item = true; break }
            }
        } else if (k.item === 'redshell') {
            // the pursuit missile curves after its lock — fire it at whoever
            // is ahead within the shell's reach; the homing does the aiming
            // (#11170, same rude-neighbour law as the green shell)
            for (const o of g.karts) {
                if (o === k || o.finished) continue
                if (progress(o, g.trk) > progress(k, g.trk) && Math.hypot(o.x - k.x, o.y - k.y) < 1200) { inp.item = true; break }
            }
        } else if (k.item === 'star') {
            // the star is a shield and a club — spend it the instant it
            // lands, in the traffic it was rolled in (#11179, the same
            // rude-neighbour law as the mushroom: no aim, no wait)
            inp.item = true
        } else if (k.item === 'lightning') {
            // the equalizer needs no aim either — it shrinks the whole pack
            // regardless of where anyone is (#11165 item 1). Spend it the
            // instant it lands: the autopilot is rude to the field by law.
            inp.item = true
        } else if (k.item === 'feather') {
            // the leap needs no aim — spend it the instant it lands, in the
            // traffic it was rolled in (#11165 item 1, the star's
            // rude-neighbour law).
            inp.item = true
        } else if (k.item === 'coin') {
            // the dispenser is a gift, not a weapon (#13434) — spend it the
            // instant it lands and keep the slot free for a tool.
            inp.item = true
        } else if (k.item === 'boo') {
            // the ghost needs no aim either (#13434) — it robs the nearest
            // holder and wraps the thief in its window. Spend it the
            // instant it lands: the autopilot is the pack's own thief.
            inp.item = true
        } else if (k.item === 'banana' && kmax > 0.0022) inp.item = true
    }
    // a rider shakes loose by ALTERNATING (#11411): the phantom thumb mashes
    // L/R until the gopher lets go — the same law the player's hands play.
    // Dead code on the certified line (the burrows ride off its envelope —
    // the WIN gate measures the threading), honest everywhere else: the brain
    // knows the escape it would use.
    if (k.gopherOn) {
        if ((g.tick >> 1) % 2 === 0) { inp.l = true; inp.r = false } else { inp.l = false; inp.r = true }
    }
    return inp
}
