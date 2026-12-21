// physics.js — INKLET's pure sim core. No DOM, no React, no Math.random.
//
// Deterministic law: every random the SHELL consumes is juice-only; this module
// is a pure function of (level, strokes, release tick). Two replays of one
// script agree byte for byte — inkletcheck proves it.
//
// The world is 960x600 logical px. The droplet is ONE dynamic circle; everything
// else is static: capsule segments (ground / bounce / spike / ink), wind zones
// (AABB acceleration fields), a goal well, and a kill line. Semi-implicit Euler
// at a fixed 1/60 with 4 substeps — fast enough that the droplet never tunnels
// a stroke (max travel per substep ~5px vs a 17px contact radius).
//
// The verbs, per the design (#9714): the player DRAWS strokes (ink costs length)
// while the droplet waits pinned on its ledge, then RELEASES it. Drawing stays
// live mid-flight — catching a fall is a verb. Death re-pins and refunds ink.

export const W = 960
export const H = 600
export const DT = 1 / 60 // seconds per tick (the shell's FIXED_DT is this x1000)

const SUBSTEPS = 4
const GRAVITY = 1500 // px/s^2 — a snappy desk-lamp fall
const MAX_SPEED = 1300 // px/s — keeps substep travel under the contact radius
export const DROPLET_R = 13
export const STROKE_R = 4 // drawn ink is a capsule this thick
const AIR_DRAG = 0.06 // per-second linear damping
const REST_SPEED = 9 // below this, a supported droplet on near-flat ground sleeps
const KAPPA = 0.4 // solid-sphere inertia factor I = kappa*m*r^2
const ROLL_RESIST = 0.35 // per-second tangential damping while rolling (settling)

// Restitution + friction per segment kind. Ink is slightly alive (0.35); the
// world's rubber zones (kind 'bounce') are the trampoline; ground is a thud.
const MAT = {
    ground: { e: 0.08, mu: 0.7 },
    ink: { e: 0.35, mu: 0.55 },
    bounce: { e: 0.85, mu: 0.4 },
    spike: { e: 0.2, mu: 0.6 },
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

function closestOnSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1
    const dy = y2 - y1
    const len2 = dx * dx + dy * dy
    let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2
    t = clamp(t, 0, 1)
    return { x: x1 + dx * t, y: y1 + dy * t, t }
}

// polyline length in px — what a stroke costs
export function strokeLength(pts) {
    let L = 0
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    return L
}

export function createSim(level) {
    const sim = {
        level,
        tick: 0,
        // droplet
        x: level.spawn.x, y: level.spawn.y,
        vx: 0, vy: 0,
        r: DROPLET_R,
        angle: 0, spin: 0,
        pinned: true, // the paper clip holds it until released
        dead: false, won: false,
        contact: false, contactN: { x: 0, y: -1 },
        airTime: 0,
        // ink
        ink: level.ink,
        strokes: [], // [{pts, cost, segs:[...]}]
        // events drained by the shell each tick
        events: [],
        // derived
        killY: level.killY,
        well: level.well,
        winds: level.winds || [],
        segs: level.segs.map((s) => ({ ...s })),
    }

    const emit = (e) => sim.events.push(e)

    function pin() {
        sim.pinned = true
        sim.x = level.spawn.x; sim.y = level.spawn.y
        sim.vx = 0; sim.vy = 0
        sim.spin = 0; sim.angle = 0
        sim.dead = false; sim.won = false
        sim.airTime = 0
    }

    sim.release = () => {
        if (!sim.pinned || sim.dead || sim.won) return false
        sim.pinned = false
        emit({ kind: 'release', x: sim.x, y: sim.y })
        return true
    }

    // Draw a stroke. Rejects when it would overspend the budget — the ink meter
    // flashes instead (the shell's job). Refunds on undo.
    sim.draw = (pts) => {
        if (pts.length < 2) return { ok: false, reason: 'short' }
        const cost = strokeLength(pts)
        if (cost > sim.ink + 1e-6) return { ok: false, reason: 'ink' }
        const segs = []
        for (let i = 1; i < pts.length; i++) {
            segs.push({ x1: pts[i - 1][0], y1: pts[i - 1][1], x2: pts[i][0], y2: pts[i][1], r: STROKE_R, kind: 'ink' })
        }
        const stroke = { pts: pts.map((p) => [p[0], p[1]]), cost, segs }
        sim.strokes.push(stroke)
        sim.segs.push(...segs)
        sim.ink -= cost
        emit({ kind: 'stroke', cost, x: pts[0][0], y: pts[0][1] })
        return { ok: true, cost }
    }

    sim.undo = () => {
        const s = sim.strokes.pop()
        if (!s) return { ok: false, reason: 'empty' }
        sim.segs = sim.segs.filter((g) => !s.segs.includes(g))
        sim.ink = Math.min(level.ink, sim.ink + s.cost)
        emit({ kind: 'undo', cost: s.cost })
        return { ok: true, cost: s.cost }
    }

    sim.reset = () => {
        // re-pin, refund everything, keep the level's identity
        sim.strokes = []
        sim.segs = level.segs.map((s) => ({ ...s }))
        sim.ink = level.ink
        pin()
        emit({ kind: 'reset' })
    }

    const insideWind = (x, y) => {
        for (const w of sim.winds) {
            if (x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h) return w
        }
        return null
    }

    function substep(dt) {
        const d = sim
        if (d.pinned || d.dead || d.won) return

        // forces: gravity + wind
        d.vy += GRAVITY * dt
        const w = insideWind(d.x, d.y)
        if (w) { d.vx += w.fx * dt; d.vy += w.fy * dt }
        // air drag
        const drag = 1 - AIR_DRAG * dt
        d.vx *= drag; d.vy *= drag
        const sp = Math.hypot(d.vx, d.vy)
        if (sp > MAX_SPEED) { d.vx *= MAX_SPEED / sp; d.vy *= MAX_SPEED / sp }

        d.x += d.vx * dt
        d.y += d.vy * dt

        // soft side walls — the page has margins; the top is open
        if (d.x < d.r) { d.x = d.r; if (d.vx < 0) d.vx *= -0.3 }
        if (d.x > W - d.r) { d.x = W - d.r; if (d.vx > 0) d.vx *= -0.3 }

        // contacts: circle vs every capsule
        d.contact = false
        let maxImpact = 0
        let impactPt = null
        let impactN = null // the max-impact contact's normal + segment (#9757 #2)
        let impactSeg = null
        for (const s of d.segs) {
            const cp = closestOnSegment(d.x, d.y, s.x1, s.y1, s.x2, s.y2)
            const dx = d.x - cp.x
            const dy = d.y - cp.y
            const dist = Math.hypot(dx, dy)
            const R = d.r + s.r
            if (dist >= R) continue
            if (s.kind === 'spike') {
                die('spike')
                return
            }
            // normal (from the surface toward the droplet centre)
            let nx, ny
            if (dist > 1e-6) { nx = dx / dist; ny = dy / dist }
            else {
                // dead centre: use the segment's own normal
                const sx = s.x2 - s.x1, sy = s.y2 - s.y1
                const sl = Math.hypot(sx, sy) || 1
                nx = -sy / sl; ny = sx / sl
            }
            // push out
            const pen = R - dist
            d.x += nx * pen
            d.y += ny * pen
            // velocity response: normal impulse + friction coupled to spin —
            // the slip at the contact point (u = vt - spin*r) drives a friction
            // impulse clamped by Coulomb's law, so a sliding droplet converts
            // to a ROLLING one (sphere inertia KAPPA) instead of sticking on
            // shallow slopes the way a sliding-friction model would.
            const vn = d.vx * nx + d.vy * ny
            if (vn < 0) {
                const mat = MAT[s.kind] || MAT.ground
                const jn = -(1 + mat.e) * vn // normal impulse, per unit mass
                const tx = -ny, ty = nx // surface tangent
                const vt = d.vx * tx + d.vy * ty
                const u = vt - d.spin * d.r // slip at the contact point
                const mEff = KAPPA / (1 + KAPPA) // 0.286 for a solid sphere
                const j = Math.max(-mat.mu * jn, Math.min(-u * mEff, mat.mu * jn))
                let nvx = d.vx + tx * j
                let nvy = d.vy + ty * j
                d.spin -= j / (KAPPA * d.r) // torque of the friction impulse
                // restitution on the normal component: apply the FULL impulse
                // jn = -(1+e)·vn along the normal, so an approach vn rebounds
                // at -e·vn — ground thuds at 8%, ink at 35%, the rubber band
                // at 85%. (The old `-e·vn·n` term left v_n = vn·(1-e): still
                // approaching, so NOTHING ever bounced — #9747's trampoline
                // page is what exposed it.)
                nvx += jn * nx
                nvy += jn * ny
                d.vx = nvx; d.vy = nvy
                if (-vn > maxImpact) { maxImpact = -vn; impactPt = { x: cp.x, y: cp.y }; impactN = { x: nx, y: ny }; impactSeg = s }
            }
            d.contact = true
            d.contactN = { x: nx, y: ny }
        }

        // rolling resistance + sleep: a rolling droplet settles on near-flat
        // ground (no jitter, no perpetual motion); a slope steeper than ~14°
        // never sleeps — it keeps rolling, which is the point of a slope.
        if (d.contact) {
            const tx = -d.contactN.y, ty = d.contactN.x
            const vt = d.vx * tx + d.vy * ty
            const u = vt - d.spin * d.r
            if (Math.abs(u) < 25) {
                const rr = 1 - ROLL_RESIST * dt
                d.vx += tx * vt * (rr - 1)
                d.vy += ty * vt * (rr - 1)
            }
            const sp2 = Math.hypot(d.vx, d.vy)
            // sleep ONLY on truly flat ground (within ~3°): a droplet on any
            // real slope must keep rolling — gravity is slower than the sleep
            // threshold per substep, so a loose flat band would freeze it.
            const nearFlat = Math.abs(d.contactN.x) < 0.05
            if (sp2 < REST_SPEED && nearFlat) { d.vx = 0; d.vy = 0; d.spin *= 0.5 }
        }

        // events
        if (d.contact) {
            if (d.airTime > 0.12 && maxImpact > 40) emit({ kind: 'land', speed: maxImpact, x: impactPt.x, y: impactPt.y })
            d.airTime = 0
        } else {
            d.airTime += dt
        }
        // the bounce carries the contact normal + segment so the shell can
        // ring the band it struck (#9757 #2): nx/ny point away from the
        // surface at the max-impact contact, seg is the struck segment clone.
        if (maxImpact > 90 && impactPt) emit({ kind: 'bounce', speed: maxImpact, x: impactPt.x, y: impactPt.y, nx: impactN.x, ny: impactN.y, seg: impactSeg })

        // pit + well
        if (d.y - d.r > d.killY) { die('pit'); return }
        const wdx = d.x - d.well.x
        const wdy = d.y - d.well.y
        if (Math.hypot(wdx, wdy) < d.well.r * 0.8) {
            d.won = true
            emit({ kind: 'win', x: d.well.x, y: d.well.y, ink: level.ink - sim.ink })
        }
    }

    function die(reason) {
        if (sim.dead || sim.won) return
        sim.dead = true
        emit({ kind: 'die', reason, x: sim.x, y: sim.y })
    }

    // advance one tick (1/60 s) — returns ALL events collected since the last
    // drain (draw/release/undo events ride the next tick's drain; the shell
    // reads draw results synchronously from draw()'s return)
    sim.step = () => {
        const sdt = DT / SUBSTEPS
        for (let i = 0; i < SUBSTEPS; i++) substep(sdt)
        sim.tick++
        return sim.events.splice(0)
    }

    // JSON-safe state for the contract + the hash
    sim.state = () => ({
        tick: sim.tick,
        x: +sim.x.toFixed(3), y: +sim.y.toFixed(3),
        vx: +sim.vx.toFixed(3), vy: +sim.vy.toFixed(3),
        pinned: sim.pinned, dead: sim.dead, won: sim.won,
        ink: +sim.ink.toFixed(2),
        strokes: sim.strokes.length,
        level: level.name,
    })

    return sim
}

// FNV-1a over the quantized sim state — two replays of one script must agree.
export function stateHash(sim) {
    const q = (v) => Math.round(v * 1e4)
    const parts = [
        sim.tick, q(sim.x), q(sim.y), q(sim.vx), q(sim.vy),
        sim.pinned ? 1 : 0, sim.dead ? 1 : 0, sim.won ? 1 : 0,
        q(sim.ink), sim.strokes.length,
    ]
    let h = 0x811c9dc5
    for (const p of parts) {
        let v = p | 0
        for (let i = 0; i < 4; i++) {
            h ^= v & 0xff
            h = Math.imul(h, 0x01000193)
            v >>>= 8
        }
    }
    return (h >>> 0).toString(16).padStart(8, '0')
}

// THE SOLVER — runs the REAL sim. Each level carries its candidate recipes;
// the solver simulates ALL of them (draw, release, run to win/death/timeout)
// and returns the CHEAPEST winning one — that cost is what the star thresholds
// and the SLACK proof are authored against. This is what inkletcheck's
// winnability and slack proofs run, and what the attract mode performs.
export function solveLevel(level, budgetOverride) {
    const budget = budgetOverride != null ? budgetOverride : level.ink
    let best = null
    for (const sol of level.solutions) {
        const sim = createSim({ ...level, ink: budget })
        let drew = true
        for (const pts of sol.strokes) {
            const r = sim.draw(pts)
            if (!r.ok) { drew = false; break }
        }
        if (!drew) continue
        sim.release()
        for (let t = 0; t < 1500 && !sim.dead && !sim.won; t++) sim.step()
        if (sim.won) {
            const cost = strokeCost(sol)
            if (!best || cost < best.cost) best = { win: true, solution: sol, cost, ticks: sim.tick, inkLeft: sim.ink }
        }
    }
    return best || { win: false }
}

export function strokeCost(sol) {
    let c = 0
    for (const pts of sol.strokes) c += strokeLength(pts)
    return Math.round(c)
}
