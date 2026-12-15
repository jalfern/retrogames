// BIG LOOP planner — the autopilot. One pure function: state in, input out.
// It is the proof (bigloopcheck flies the whole rail with it) and the
// attract demo (the title screen's ghost flight uses the same brain).
// Deterministic: no RNG, no wall clock — same state always yields same input.
//
// Defense model: every enemy shot is a committed straight line (the sim
// guarantees it), so the planner predicts each shot's flight tick by tick —
// including the loop's height lift — and scores candidate lanes by GLIDING
// the rider toward each lane under the sim's own steering model (STEER) for
// a few ticks, then measuring the closest bullet gap along that path. The
// rider has momentum, so "where I want to be" is not enough; this asks "where
// I actually end up, and what passes near me on the way".
// Offense model: with no threat on the glide, align x AND y on the nearest
// shootable target (shots fly at the rider's height), else detour through a
// SKYRING, else cruise-weave so the demo looks alive.

import { X_LIMIT, Y_MIN, Y_MAX, ZONES, STEER, loopYAt } from './sim.js'

const clampX = (v) => Math.max(-X_LIMIT + 1, Math.min(X_LIMIT - 1, v))
const clampY = (v) => Math.max(Y_MIN, Math.min(Y_MAX, v))
const clamp01 = (v) => Math.max(0, Math.min(1, v))

// The loop span (start, len) containing rail distance d, or null.
function loopSpanAt(zoneIdx, d) {
    for (const [start, len] of ZONES[zoneIdx].loops) {
        if (d >= start && d < start + len) return [start, len]
    }
    return null
}

// Rider height above the rail path at distance d (the loop's lift).
function liftAtD(zoneIdx, d) {
    const span = loopSpanAt(zoneIdx, d)
    if (!span) return 0
    return loopYAt(clamp01((d - span[0]) / span[1])) * 9
}

// Glide the rider toward (cx, cy) under the sim's steering model for K ticks
// and return the closest any enemy shot gets to the path — measured both at
// plane crossing and while each shot is inside the hit-window band. Infinity
// means a clean glide.
function glideGap(st, cx, cy) {
    const K = 10
    let x = st.x, y = st.y, vx = st.vx || 0, vy = st.vy || 0, d = st.d
    const speed = st.speed || ZONES[st.zoneIdx].speed
    const px = [], py = []
    for (let k = 1; k <= K; k++) {
        const ix = Math.abs(cx - x) < 0.3 ? 0 : Math.sign(cx - x)
        const iy = Math.abs(cy - y) < 0.3 ? 0 : Math.sign(cy - y)
        vx = vx * STEER.damp + ix * STEER.ax / 60
        vy = vy * STEER.damp + iy * STEER.ay / 60
        x = Math.max(-X_LIMIT, Math.min(X_LIMIT, x + vx))
        y = Math.max(Y_MIN, Math.min(Y_MAX, y + vy))
        d += speed / 60
        px.push(x)
        py.push(y + liftAtD(st.zoneIdx, d))
    }
    let minGap = Infinity
    for (const eb of st.ebullets) {
        const rel0 = eb.d - st.d
        if (rel0 < -3 || rel0 > 80) continue
        const close = (eb.spd + speed) / 60 // how fast the gap closes per tick
        // (a) while the shot is inside the hit-window band (rel ≈ -2 … 2.2)
        for (let k = 0; k < K; k++) {
            const rel = rel0 - close * (k + 1)
            if (rel < -2.5 || rel > 3.5) continue
            const gap = Math.hypot(eb.x + eb.vx * (k + 1) - px[k],
                                   (eb.y + eb.vy * (k + 1) - py[k]) * 0.8)
            if (gap < minGap) minGap = gap
        }
        // (b) at plane crossing, vs where the glide will be around then
        const tCross = rel0 / close
        if (tCross > 0 && tCross < 30) {
            const k = Math.min(K - 1, Math.max(0, Math.round(tCross) - 1))
            const gap = Math.hypot(eb.x + eb.vx * tCross - px[k],
                                   (eb.y + eb.vy * tCross - py[k]) * 0.8)
            if (gap < minGap) minGap = gap
        }
    }
    return minGap
}

// Score a candidate lane: survival first (a glide that stays ≥4 from every
// shot is safe, and among safe lanes offense decides), then the preference.
function laneScore(st, cx, cy, preferX, preferY) {
    const gap = glideGap(st, cx, cy)
    const pref = Math.abs(cx - preferX) * 0.03 + Math.abs(cy - preferY) * 0.03
    if (gap >= 4) return 100 - pref
    return gap - pref
}

// Pick the safest lane among candidates, tie-broken toward the preferred one.
function safeLane(st, preferX, preferY) {
    let best = { x: preferX, y: preferY, score: -Infinity }
    for (const dx of [-6, -3, 0, 3, 6]) {
        for (const dy of [-4, 0, 4]) {
            const cx = clampX(preferX + dx)
            const cy = clampY(preferY + dy)
            const score = laneScore(st, cx, cy, preferX, preferY)
            if (score > best.score + 1e-9 ||
                (Math.abs(score - best.score) < 1e-9 && dx === 0 && dy === 0)) {
                best = { x: cx, y: cy, score }
            }
        }
    }
    return best
}

export function plan(st) {
    // title/gameover screens: gentle ghost drift, no steering
    if (st.phase === 'title' || st.phase === 'gameover' || st.phase === 'won') {
        return { x: 0, y: 0, shoot: false }
    }
    if (st.phase === 'dead' || st.phase === 'clear') return { x: 0, y: 0, shoot: false }

    const shoot = true

    // ---- desired lane from offense ------------------------------------------
    let preferX = 0, preferY = 3

    if (st.phase === 'boss' && st.boss) {
        // Predictive aim: a shot leaves at st.d+2 and reaches the head's depth
        // (~34, oscillating ±8) in T ticks; the head path is a pure Lissajous
        // of B.t, so aim at where the head WILL be — then shots fly straight
        // and land. The glide scoring still bends the lane around its fire.
        const B = st.boss
        const closing = (70 - (st.speed || ZONES[st.zoneIdx].speed)) / 60
        const T = 34 / closing
        const tt = B.t + T
        preferX = clampX(Math.sin(tt * 0.021) * 7)
        preferY = clampY(4 + Math.sin(tt * 0.033 + 1.3) * 2.5 - 0.6)
    } else {
        // rammers that get very close break the alignment — escape first
        // (#7593: the zone foes ram too — wisps sweep their bob band, anvils
        // hold the high line)
        let rammer = null, ramD = Infinity
        for (const e of st.enemies) {
            if (e.dead || (e.kind !== 'spur' && e.kind !== 'hulk' &&
                e.kind !== 'wisp' && e.kind !== 'anvil')) continue
            const rel = e.d - st.d
            if (rel > 2 && rel < 16 && rel < ramD) { ramD = rel; rammer = e }
        }

        if (rammer) {
            preferX = clampX(rammer.x > 0 ? rammer.x - 8 : rammer.x + 8)
        } else {
            // nearest shootable target: align x AND y (shots fly at rider height)
            let target = null, tD = Infinity
            for (const e of st.enemies) {
                if (e.dead || e.kind === 'ring') continue
                const rel = e.d - st.d
                if (rel < 4 || rel > 85) continue
                if (rel < tD) { tD = rel; target = e }
            }
            if (target) {
                preferX = clampX(target.x)
                preferY = clampY(target.y - 0.5)
            } else {
                // SKYRING detour
                let ringD = Infinity
                for (const e of st.enemies) {
                    if (e.kind !== 'ring' || e.taken) continue
                    const rel = e.d - st.d
                    if (rel > 2 && rel < 70 && rel < ringD) {
                        ringD = rel; preferX = clampX(e.x0); preferY = clampY(e.y0)
                    }
                }
                if (ringD === Infinity) {
                    // cruise weave
                    preferX = Math.sin(st.t * 0.01) * 4
                    preferY = 3 + Math.sin(st.t * 0.013 + 2) * 1.5
                }
            }
        }
    }

    // ---- defense bends the lane: glide-scored, momentum-aware ---------------
    const lane = safeLane(st, preferX, preferY)

    return {
        x: Math.abs(lane.x - st.x) < 0.3 ? 0 : Math.sign(lane.x - st.x),
        y: Math.abs(lane.y - st.y) < 0.3 ? 0 : Math.sign(lane.y - st.y),
        shoot,
    }
}