// sim.js — SKYHOOK SALVAGE slice 5: the pure, seeded sim.
//
// Flight over a stormy sea: one-stick controls with momentum, a hull the
// swells bite, a survey loop that marks each wreck, the WINCH (slice 2),
// the RIGS and the SET-DOWN (slice 3), THE WEATHER TURNS (slice 4: storm
// cells with real structure, lightning that lands AT A PLACE, the jacket
// SOLID below the deck) — and — slice 5 — THE RIGS TASK: every rig seeds a
// CONTRACT (deliveries that fill it); a filled contract pays a bonus,
// patches the hull and UPGRADES the rig (tier: better pay per delivery, a
// longer next contract, a new beacon colour). Contracts are deterministic
// from area — no rng draws, the lockstep stream never moves on its own.
// The field clears by salvage, not by sight; the storm steps up and a
// bigger field seeds. The run ends when the hull does.
//
// Determinism law: every random the sim consumes comes from the seed's rng
// (mulberry32). Presentation juice (particles, shake) may use Math.random —
// nothing here does. seed + pads ⇒ identical hashes. The pendulum reads only
// the ship's own state, so the swing is part of that stream too.

import { makeSea, seaHeight } from './sea.js'

export function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

export const DT = 1 / 60

// — The ship —
export const HULL_MAX = 100
export const CRUISE = 24          // m/s horizontal cruise
export const LOITER = 6           // m/s — a wreck ring slows her to a work speed
export const SPEED_ACC = 12       // m/s² — she spools down/up between cruise and loiter
export const CLIMB_MAX = 11       // m/s climb at full stick
export const CLIMB_MAX_DOWN = 9   // m/s dive at full stick
export const CLIMB_ACC = 7        // m/s² — the ship has momentum, not a switch
export const YAW_MAX = 0.62       // rad/s at full turn input
export const YAW_ACC = 1.7        // rad/s² — yaw builds in, the bank rides it
export const BANK_MAX = 0.5       // rad of visual roll at full turn
export const CEIL = 210           // m — the storm ceiling; the sky is not the sea's place

// — The sea bites —
export const CONTACT_CLEAR = 2.2  // m of gondola clearance over the local water
export const HULL_BITE = 16       // hull per second per meter of submersion
export const WAVE_LIFT = 2.0      // m/s the crest pushes the gondola up (min)

// — The survey loop —
export const SURVEY_R = 24        // m horizontal ring around a wreck
export const SURVEY_ALT = 55      // m above the LOCAL water — low enough to see the deck
export const SURVEY_HOLD = 3      // s inside the ring to complete one
export const SURVEY_DECAY = 0.5   // progress bleed per second when outside
export const WRECKS_BASE = 5      // first area's wreck count
export const WRECK_AREA_STEP = 1  // +1 wreck per area beyond the first
export const SURVEY_PAY = 100     // base pay per wreck
export const AREA_PAY = 500       // × area number, on clearing an area

// — The winch (slice 2) —
export const CABLE_MIN = 3.5      // m stowed — the hook teases just under the gondola
export const CABLE_MAX = 46       // m full pay-out; nothing down there, it comes home
export const RETRACT_SPEED = 12   // m/s the empty cable comes back
export const LOWER_SPEED = 9      // m/s of cable paid out
export const HAUL_SPEED = 6       // m/s of reel-in, dry
export const HAUL_WET = 2.6       // m/s while the load drags through the water
export const WINCH_RANGE = 15     // m — the ring a surveyed wreck can be winched from
export const WINCH_ALT = 40       // m above the local water — no winching from the ceiling
export const HOOK_GRAB = 10       // m — the hook sets within this of a wreck's center
export const WRECK_DECK = 1.2     // m a wreck's deck rides above the local water
export const WRECK_GRAB_DEPTH = 3 // m below the deck the hook catches the hull — the
                                  // load starts SUBMERGED, so the haul is wet and slow
                                  // until it breaches the surface (see HAUL_WET)
export const SALVAGE_PAY = 250    // base pay per wreck stowed aboard
// The pendulum: the hook is a point mass on a rope of length L. Lateral
// offset is a damped spring driven by the ship's acceleration; stiffness
// scales 1/L (T ∝ √L, the rope law) and a hooked load drops both stiffness
// and damping — heavy wrecks swing slower and longer.
export const PEND_REF = 10        // m — the reference drop where stiffness is K
export const PEND_K = 26          // ω² of the empty hook at the reference
export const PEND_K_LOAD = 9      // a hooked wreck swings slower…
export const PEND_C = 1.6         // damping, empty
export const PEND_C_LOAD = 0.55   // …and swings longer
export const PEND_COUPLE = 0.8    // how hard the ship's accel whips the hook

// — the rigs and the set-down (slice 3) —
export const RIGS_BASE = 2        // rigs seeded per area…
export const RIGS_AREA_STEP = 1   // …+1 per area beyond the first
export const RIG_DECK = 9         // m the deck rides above the LOCAL water —
                                 // fixed jacket legs, above every crest the
                                 // storm can raise (max combined ≈ 6.5 m)
export const RIG_RANGE = 16      // m — the HOOK must be over the deck to set down
export const CATCH_HEADROOM = 16 // m — the ship must be this close above the deck:
                                 // fly higher and the load sails past the deck
                                 // and stows aboard (the skill is the approach)
export const RIG_PAY = 400       // base pay per wreck set down on a rig — the
                                 // rigs pay better than the hold (SALVAGE_PAY)
export const RIG_RING_IN = 40    // m — half of each field seeds AROUND a rig,
export const RIG_RING_OUT = 120  // …a ring this wide: salvage within carrying
                                 // distance, so the rigs are reachable
export const CARRY_WET_DRAG = 0.55 // a submerged load drags — wet carry is slow;
                                   // breach it first and carry it dry
export const CARRY_RANGE = 170   // m — the autopilot will carry to a rig this near

// — The weather turns —
export const STORM_START = 0.12
export const STORM_RAMP = 1 / 300 // passive rise per second
export const AREA_STORM_STEP = 0.16
export const STRIKE_MEAN = 9      // s between lightning at calm; the storm shortens it

// — slice 4: the cells have structure —
export const CELLS_BASE = 1       // storm systems seeded per area…
export const CELLS_AREA_STEP = 1 // …+1 per area beyond the first, up to the cap
export const CELLS_MAX = 3
export const CELL_R_MIN = 140     // m — a system's radius…
export const CELL_R_MAX = 220    // …this wide
export const CELL_DRIFT_MIN = 2  // m/s the system walks with its own wind…
export const CELL_DRIFT_MAX = 4
export const CELL_WIND_MIN = 3   // m/s of hull push at the core — scaled by the
export const CELL_WIND_MAX = 6   // storm, fading linearly to the edge
export const CELL_LIFE_MIN = 120 // s — a system lives this long, then re-seeds
export const CELL_LIFE_MAX = 240 // elsewhere: the weather turns MID-AREA

// — slice 4: the bolt is a hazard, not wallpaper —
export const STRIKE_WARN = 2.2        // s of fuse: the glow on the water, then the arc
export const STRIKE_CELL_CHANCE = 0.7 // 70% fall inside a cell (the drama concentrates
                                      // where the storm is)…
export const STRIKE_FAIR_IN = 45      // m — the rest telegraph in a fair ring…
export const STRIKE_FAIR_OUT = 110    // …this wide around the ship
export const STRIKE_R = 16            // m — the surge reaches this far from the impact
export const STRIKE_ALT = 30          // m — above this clearance the arc finds the water
export const STRIKE_DMG_MIN = 8       // hull cost of a hit…
export const STRIKE_DMG_MAX = 24      // …this much
export const DODGE_R = 70             // m — the autopilot climbs for a lit fuse this near

// — slice 4: the jacket is solid —
export const RIG_FOOT = 11         // m — the legs' footprint, solid BELOW the deck
export const RIG_SOLID_BELOW = 1   // m — under deck + this, the steel is there; above
                                   // it is open sky, so the set-down band is untouched
export const RIG_CLANG = 26        // hull per second while she grinds the legs

// — slice 5: the rigs task, and they upgrade —
export const RIG_QUOTA = 3         // deliveries to fill a rig's contract…
export const RIG_QUOTA_AREA_STEP = 1 // …+1 per area beyond the first
export const QUOTA_BONUS = 900     // bonus pay when the contract is filled…
export const QUOTA_BONUS_AREA_STEP = 300 // …+300 per area beyond the first
export const QUOTA_REPAIR = 30     // hull points the rig's crew patches on completion
export const TIER_PAY = 150        // extra pay per delivery for each tier above 1 —
                                   // an upgraded rig pays better, and tasks bigger
export const RIG_URGENT_LOITER = 3.5 // m/s — the field pulls HARDER on a last
                                     // delivery: a rig asking for its FINAL drop
                                     // (contract === 1, the one that pays the quota
                                     // bonus, upgrades the tier, earns the crew's
                                     // patch) rings her down to a work crawl under
                                     // LOITER, so the money approach is flown precise

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

// The winch states, in order of the cycle:
//   stowed → lowering → hooked → hauling → (stow) → stowed
//   a missed lower or a released motor passes through retracting.
export function makeGame(seed) {
    const rng = mulberry32(seed >>> 0)
    const g = {
        seed: seed >>> 0,
        rng,
        sea: makeSea(rng),
        tick: 0,
        t: 0,
        // pvx/pvz: last tick's horizontal velocity — the pendulum reads the
        // accel that gets them (heading 0 at spawn ⇒ all of it in +z).
        ship: { x: 0, y: 42, z: 0, heading: 0, vy: 0, yaw: 0, roll: 0, speed: CRUISE, pvx: 0, pvz: CRUISE },
        hull: HULL_MAX,
        score: 0,
        area: 1,
        storm: STORM_START,
        done: false,
        over: null,
        wrecks: [],
        rigs: [],
        winch: { state: 'stowed', L: CABLE_MIN, ox: 0, oz: 0, vx: 0, vz: 0, wreck: null, wet: false, warned: false, alled: false },
        nextStrike: STRIKE_MEAN * (0.5 + rng()),
        cells: [],        // slice 4: storm systems — the weather has structure
        strike: null,     // slice 4: the pending bolt {x, z, fuse} — sim state, hashed
        clangCd: 0,       // rate-limits the clang event stream
        events: [],      // drained by the renderer every tick (presentation)
        splashCd: 0,     // rate-limits the splash event stream
        hotUrgent: false, // slice 12b: the ring was in the urgent crawl this tick — derived, never hashed
        hash: 0,
    }
    spawnRigs(g, RIGS_BASE + (g.area - 1) * RIGS_AREA_STEP)
    spawnWrecks(g, WRECKS_BASE + (g.area - 1) * WRECK_AREA_STEP)
    spawnCells(g, Math.min(CELLS_MAX, CELLS_BASE + (g.area - 1) * CELLS_AREA_STEP))
    g.hash = hashState(g)
    return g
}

// The rig field: fixed jacket platforms in the same annulus as the wrecks,
// ≥260 m apart. Seeded, pure — positions and derrick variety ride the rng in
// order, so a replay sees the same rigs.
function spawnRigs(g, n) {
    for (let i = 0; i < n; i++) {
        let x = 0, z = 0
        for (let tries = 0; tries < 40; tries++) {
            const ang = g.rng() * Math.PI * 2
            const rad = 260 + g.rng() * 620 + (g.area - 1) * 70
            x = Math.sin(ang) * rad
            z = Math.cos(ang) * rad
            if (g.rigs.every((r) => Math.hypot(r.x - x, r.z - z) > 260)) break
        }
        g.rigs.push({
            x, z, delivered: 0, placed: [], derrick: 0.8 + g.rng() * 0.5,
            // slice 5: every rig seeds a CONTRACT — deliveries fill it; filling
            // it pays a bonus, patches the hull and upgrades the rig (tier:
            // better pay per delivery, a longer next contract). Deterministic
            // from area — no rng draws, the lockstep stream never moves.
            tier: 1,
            contractLen: RIG_QUOTA + (g.area - 1) * RIG_QUOTA_AREA_STEP,
            contract: RIG_QUOTA + (g.area - 1) * RIG_QUOTA_AREA_STEP,
        })
    }
}

function spawnWrecks(g, n) {
    // Half the field seeds AROUND a rig (slice 3): salvage sites within
    // carrying distance, so a set-down is always reachable. The rest scatter
    // under the slice-2 law — and stay off a rig's footprint.
    const ringCount = Math.ceil(n / 2)
    for (let i = 0; i < n; i++) {
        let x = 0, z = 0
        if (i < ringCount && g.rigs.length > 0) {
            for (let tries = 0; tries < 40; tries++) {
                const r = g.rigs[Math.floor(g.rng() * g.rigs.length)]
                const ang = g.rng() * Math.PI * 2
                const rad = RIG_RING_IN + g.rng() * (RIG_RING_OUT - RIG_RING_IN)
                x = r.x + Math.sin(ang) * rad
                z = r.z + Math.cos(ang) * rad
                if (g.wrecks.every((w) => Math.hypot(w.x - x, w.z - z) > 55)) break
            }
        } else {
            for (let tries = 0; tries < 40; tries++) {
                const ang = g.rng() * Math.PI * 2
                const rad = 260 + g.rng() * 620 + (g.area - 1) * 70
                x = Math.sin(ang) * rad
                z = Math.cos(ang) * rad
                if (g.wrecks.every((w) => Math.hypot(w.x - x, w.z - z) > 190) &&
                    g.rigs.every((r) => Math.hypot(r.x - x, r.z - z) > 40)) break
            }
        }
        g.wrecks.push({
            x, z,
            surveyed: false,
            progress: 0,
            kind: Math.floor(g.rng() * 3),       // wreck silhouette variety
            tilt: (g.rng() - 0.5) * 0.55,        // how she lists
            mast: 0.6 + g.rng() * 0.8,           // mast height factor
        })
    }
}

// The storm systems (slice 4): seeded in the same salvage annulus as the
// wrecks and rigs, each with its own radius, wind bearing and walk. A system
// lives out CELL_LIFE seconds and re-seeds elsewhere — the weather turns
// MID-AREA, not just per area. Pure and seeded like everything else: the
// sea itself stays ONE analytic table (cells never modulate the waves).
function seedCell(g) {
    const ang = g.rng() * Math.PI * 2
    const rad = 260 + g.rng() * 620 + (g.area - 1) * 70
    return {
        x: Math.sin(ang) * rad,
        z: Math.cos(ang) * rad,
        r: CELL_R_MIN + g.rng() * (CELL_R_MAX - CELL_R_MIN),
        dir: g.rng() * Math.PI * 2,   // the wind's bearing — the system walks it
        drift: CELL_DRIFT_MIN + g.rng() * (CELL_DRIFT_MAX - CELL_DRIFT_MIN),
        wind: CELL_WIND_MIN + g.rng() * (CELL_WIND_MAX - CELL_WIND_MIN),
        life: CELL_LIFE_MIN + g.rng() * (CELL_LIFE_MAX - CELL_LIFE_MIN),
    }
}

function spawnCells(g, n) {
    for (let i = 0; i < n; i++) g.cells.push(seedCell(g))
}

export function surveyedCount(g) {
    return g.wrecks.reduce((n, w) => n + (w.surveyed ? 1 : 0), 0)
}

// — the wayfinding law (QA #6945 item 2, intent leg #6988) —
// The one target the player should head for next, as a pure read of the
// field. Carrying a load (hooked or hauling) → a rig — the delivery is the
// job. Empty → a SURVEYED wreck (the winchable one); with nothing surveyed
// yet, a wreck — the survey target, so a first-time player has a heading
// from the first second. Stowed wrecks leave g.wrecks (the sim filters
// them out), so the field needs no done/stowed filter here. Pure: reads
// state, never moves it, no rng — same contract as windAt/moonDim/cellTease;
// the hash never sees this law. bearing follows the heading convention
// (fx = sin h, fz = cos h), the same as steerTo's — atan2(dx, dz), world
// frame, radians.
//
// The intent leg (#6988 — the deferred #6957 single-target judgment): the
// law names the candidate closest to the NOSE, not the closest thing in the
// world. Within the forward cone (|bearing error| <= WAYFIND_CONE) the
// aimed candidate wins; outside it, or with nothing aimed, the nearest is
// the fallback — the first-second heading and every off-nose case keep
// today's behavior. Two opposite-bearings surveyed wrecks no longer make
// the HUD row against the steer: bank for the far one and the far one is
// named. One law shape for both candidate lists (rigs while carrying,
// wrecks empty), so the pick is a single rule. Heading is read, never
// written; the sim never calls this — the HUD line, the chevron and the
// browser proofs mirror it, and the attract autopilot keeps its own
// covered-wreck preference (slice 12), so no pinned stream can move.
export const WAYFIND_CONE = (50 * Math.PI) / 180 // rad — the nose's forward cone

export function salvageTarget(g) {
    if (!g || g.done) return null
    const carrying = g.winch.state === 'hooked' || g.winch.state === 'hauling'
    const s = g.ship
    const at = (list, kind) => {
        let near = null // the fallback — the nearest candidate
        let aimed = null // the intent — the aimed candidate closest to the nose
        let aimedErr = Infinity
        for (const c of list) {
            const dx = c.x - s.x
            const dz = c.z - s.z
            const d = Math.hypot(dx, dz)
            if (!near || d < near.dist) near = { kind, x: c.x, z: c.z, dist: d }
            // the heading's own error frame — the same wrap steerTo uses
            let err = Math.atan2(dx, dz) - s.heading
            while (err > Math.PI) err -= Math.PI * 2
            while (err < -Math.PI) err += Math.PI * 2
            if (Math.abs(err) <= WAYFIND_CONE && Math.abs(err) < aimedErr) {
                aimedErr = Math.abs(err)
                aimed = { kind, x: c.x, z: c.z, dist: d }
            }
        }
        return aimed || near
    }
    const best = carrying
        ? at(g.rigs, 'rig')
        : at(g.wrecks.filter((w) => w.surveyed), 'wreck') || at(g.wrecks, 'wreck')
    if (!best) return null
    return { ...best, bearing: Math.atan2(best.x - s.x, best.z - s.z) }
}

// — the survey vantage law (#6948, #6945 item 1) —
// The hull hid where you were going: on every approach the wreck ring went
// under the envelope and the column read only at the bottom edge of the
// frame (#6945). The chase rig needs to know WHEN to sit high and back so
// ship and target share the frame. This law names the nearest UNSURVEYED
// wreck and how hard the vantage wants to be in: 1 inside VANTAGE_FULL,
// a linear ramp to 0 at VANTAGE_IN, 0 beyond — and 0 when every wreck is
// surveyed (the work cam owns the frame from there). Pure: it reads the
// field, never touches it — the hash never sees the camera.
export const VANTAGE_IN = 90     // m — the ease starts here
export const VANTAGE_FULL = 34   // m — full vantage inside this

export function surveyVantage(g) {
    let idx = -1
    let dist = Infinity
    for (let i = 0; i < g.wrecks.length; i++) {
        const w = g.wrecks[i]
        if (w.surveyed) continue
        const d = Math.hypot(w.x - g.ship.x, w.z - g.ship.z)
        if (d < dist) { dist = d; idx = i }
    }
    if (idx < 0) return { idx: -1, dist: 0, want: 0 }
    const want = dist <= VANTAGE_FULL
        ? 1
        : dist >= VANTAGE_IN ? 0 : 1 - (dist - VANTAGE_FULL) / (VANTAGE_IN - VANTAGE_FULL)
    return { idx, dist, want }
}

// — the wind law, as a named function (slice 6) —
// An exact mirror of the push tickSim applies inside a cell: the winch gate
// (DP eats the wind while the motor turns), the per-cell linear fade to the
// edge, the storm scaling, and the vector sum over overlapping systems. Pure —
// no mutation, no rng. The renderer reads it for the ship's attitude, the
// rain's shear and the vapor; skyhookcheck §10 pins it against the real push
// with a one-tick differential (same seed, wind vs wind=0 — the position
// delta IS windAt·dt). The sim's push loop stays verbatim: its accumulation
// order is bit-identical, so this function never moves the hash. The wording
// differs from the loop's on purpose — the two must agree as LAW, and the
// mutant anchors stay unambiguous with one textual form each.
export function windAt(g, x, z) {
    if (g.done) return { x: 0, z: 0, push: 0 }   // the sea goes on without you
    const wch = g.winch
    if (wch.state === 'lowering' || wch.state === 'hauling') return { x: 0, z: 0, push: 0 }
    let px = 0, pz = 0
    for (const c of g.cells) {
        const d = Math.hypot(c.x - x, c.z - z)
        if (d >= c.r) continue
        const fade = 1 - d / c.r
        const push = c.wind * (0.5 + 0.5 * g.storm) * fade
        px += Math.sin(c.dir) * push
        pz += Math.cos(c.dir) * push
    }
    return { x: px, z: pz, push: Math.hypot(px, pz) }
}

// — the moon dims with the approaching systems (slice 7) —
// Presentation-only: the sim never calls this and the hash never moves — the
// cells keep walking, the wind keeps pushing, and this law only decides how
// much moonlight the night gets. The moon is the scene's light source and the
// night's navigation light; before slice 7 it burned at full brightness
// whether a system was overhead or a kilometre off. The law the renderer
// reads: per-cell linear falloff out to a penumbra reach (the cloud mass
// shadows the moon well beyond the wind's edge), gripped by remaining life (a
// dissipating system lets go instead of snapping on the re-seed), summed
// across systems and capped — a shred of moon always stays behind the cloud,
// and the curtains are moonlit. No storm term: the storm's bite already lives
// in the curtain opacity and the sky glow; this is about WHERE the mass is.
export const MOON_REACH = 2.4      // × the cell radius — the penumbra's reach
export const MOON_DIM_MAX = 0.72   // the moon never fully leaves
export const MOON_LIFE_FADE = 40   // s of remaining life over which the grip fades

export function moonDim(cells, x, z) {
    let dim = 0
    for (const c of cells) {
        const d = Math.hypot(c.x - x, c.z - z)
        const reach = c.r * MOON_REACH
        if (d >= reach) continue
        const grip = 1 - d / reach
        const fade = Math.min(1, c.life / MOON_LIFE_FADE)
        dim += grip * fade
    }
    return Math.min(dim, MOON_DIM_MAX)
}

// — the storm teases before it arrives (QA polish, #6424) —
// Presentation-only law, the windAt/moonDim pattern: tickSim never calls this
// and the hash never moves. Vapor and rain used to read only INSIDE a system;
// the approach — the amber ring, the growing wall — carried no weather beyond
// the curtain silhouette. The law the renderer reads: how hard a system's rim
// leaks weather at the ship's position. Per-cell, and ONLY while the ship is
// OUTSIDE the rim — inside, windAt owns the air and the tease is 0. Linear
// falloff from the rim out to TEASE_REACH, MAX across systems, never a sum:
// one system's edge is the tell, two overlapping ones must not pile up. The
// vector is the teasing system's own wind in windAt's convention, so a leaning
// streak leans with the storm that is coming, not toward it. Pure, rng-free.
export const TEASE_REACH = 100      // m beyond the rim — the tease's reach

export function cellTease(cells, x, z) {
    let tease = 0, tx = 0, tz = 0
    for (const c of cells) {
        const d = Math.hypot(c.x - x, c.z - z)
        const e = d - c.r
        if (e < 0 || e >= TEASE_REACH) continue
        const k = 1 - e / TEASE_REACH
        if (k > tease) {
            tease = k
            tx = Math.sin(c.dir) * c.wind
            tz = Math.cos(c.dir) * c.wind
        }
    }
    return { tease, x: tx, z: tz }
}

// — the rig reads its own task (slice 8) —
// Presentation-only law, the windAt/moonDim pattern: tickSim never calls this
// and the hash never moves. The contract used to live on the carry HUD only —
// and only while hooked and in range — so a pilot flying out with an empty
// hold could not see a rig's tier or how close it was to a filled contract.
// The deck board reads the task instead: contractBoard(rig) is the read the
// board paints, boardDirty(a, b) decides when a repaint is owed. Both pure,
// both rng-free; skyhookcheck §12 pins them against scripted set-downs.
export function contractBoard(rig) {
    const len = rig.contractLen
    const done = Math.max(0, Math.min(len, len - rig.contract))
    return { tier: rig.tier || 1, done, len }
}

// The mirror law: the board repaints exactly when its read changes — a frozen
// board is a lying board, so the check fires on ANY field moving (or a first
// paint, prev === null).
export function boardDirty(prev, next) {
    return !prev || prev.tier !== next.tier || prev.done !== next.done || prev.len !== next.len
}

// The board's rate card (#6393 gap 4) — pure mirrors of the sim's own money,
// so the paint can never quote a number the sim won't pay. rigPay(tier, area)
// is the deliver line's arithmetic verbatim (RIG_PAY + the tier ramp + the
// area step); quotaPay(area) is the filled-contract bonus. skyhookcheck §12
// pins both against scripted deliver/quota events: if the sim's pay moves and
// the card doesn't, the check goes red.
export function rigPay(tier, area) {
    return RIG_PAY + (tier - 1) * TIER_PAY + (area - 1) * 150
}
export function quotaPay(area) {
    return QUOTA_BONUS + (area - 1) * QUOTA_BONUS_AREA_STEP
}

// Where the hook is, right now: a rope of length L from the gondola anchor,
// so the drop shortens as the hook swings out (the load stays ON the rope).
export function hookPos(g) {
    const s = g.ship, w = g.winch
    const lat2 = w.ox * w.ox + w.oz * w.oz
    const drop = Math.sqrt(Math.max(w.L * w.L - lat2, 0.04))
    return { x: s.x + w.ox, y: s.y - drop, z: s.z + w.oz }
}

// The legal deck of a rig — the deck-catch law's own number, exported so the
// render mirror (#6407) and the checks cannot drift from the sim: the deck
// rides the legal water at the rig's own x/z, this very tick. The four sim
// call sites (deckCatch, jacket collision, deliver release, autopilot hover)
// all read this; the draw loop mirrors it per frame. Bit-identical to the old
// inline `seaHeight(...) + RIG_DECK` everywhere — hashes and the §5 deliver
// pin stay green.
export function rigDeckY(sea, x, z, t, storm) {
    return seaHeight(sea, x, z, t, storm) + RIG_DECK
}

// The set-down law (slice 3): which rig's deck catches a load at the hook's
// position right now — the hook over the deck (RIG_RANGE), at deck level
// (the haul crosses it on the way up), and the ship low enough above the deck
// to set it down (CATCH_HEADROOM). Null = the load keeps going up: aboard.
function deckCatch(g, hp) {
    for (const r of g.rigs) {
        if (Math.hypot(r.x - hp.x, r.z - hp.z) >= RIG_RANGE) continue
        const deckY = rigDeckY(g.sea, r.x, r.z, g.t, g.storm)
        if (hp.y >= deckY - 0.6 && hp.y <= deckY + 2.5 && g.ship.y - deckY < CATCH_HEADROOM) return r
    }
    return null
}

// The out-of-range callout's law (#6398): is the load out of the deck's reach?
// True when the ship AND the hook are both outside RIG_RANGE of every rig —
// DP has stopped her somewhere the deck cannot take the load — while still
// inside some rig's ring (SURVEY_R): the delivery's own field. Open water is
// quiet — there the haul-aboard is the verb, not a missed set-down.
function hookOutOfRange(g, hp) {
    let overDeck = false, inField = false
    for (const r of g.rigs) {
        if (Math.hypot(r.x - hp.x, r.z - hp.z) < RIG_RANGE) overDeck = true
        if (Math.hypot(r.x - g.ship.x, r.z - g.ship.z) < SURVEY_R) inField = true
    }
    return !overDeck && inField
}

// One fixed step. pad: { up, down, left, right, x, y, a } — the d-pad verbs or
// the analog stick (x/y, −1..1); the stick overrides when pushed past a thumb.
// a is the winch motor (the pad's "A" button, lowercase like every other): held
// = lower/haul, released = hold the load.
export function tickSim(g, pad = {}) {
    g.events.length = 0
    if (g.done) {
        // The sea goes on without you: time and weather keep moving behind
        // the over-card, the ship stays where she went down.
        g.t += DT
        g.tick++
        g.storm = Math.min(1, g.storm + STORM_RAMP * DT)
        g.hash = hashState(g)
        return g
    }
    const s = g.ship
    const dt = DT

    // — inputs —
    // The store's sign law (#12710): the analog y is SCREEN space — the touch
    // stick's stickVec and the gamepad's stickFromAxes both publish NEGATIVE
    // for up, and onePad's own quantizer reads that law (up: y < −dead). Read
    // it backwards and every down drag climbs (up wins the vyTarget ternary),
    // dive — and with it the winch gate's altitude — is unreachable.
    const up = !!(pad.up || pad.y < -0.25)
    const down = !!(pad.down || pad.y > 0.25)
    const turn = clamp((pad.right ? 1 : 0) - (pad.left ? 1 : 0) + (pad.x || 0), -1, 1)
    const motor = !!pad.a

    // — flight: momentum in both axes —
    const vyTarget = up ? CLIMB_MAX : down ? -CLIMB_MAX_DOWN : 0
    s.vy += clamp(vyTarget - s.vy, -CLIMB_ACC * dt, CLIMB_ACC * dt)
    const yawTarget = turn * YAW_MAX
    s.yaw += clamp(yawTarget - s.yaw, -YAW_ACC * dt, YAW_ACC * dt)
    // heading grows from +z toward +x, and +x is screen-LEFT under the chase cam
    // (three.js projection: at hdg 0 a +x landmark lands NDC.x<0). So a RIGHT
    // turn is a FALLING heading. The bank below already dips the right wing on
    // turn>0; this keeps the curve coordinated with it instead of mirrored.
    s.heading -= s.yaw * dt
    s.roll += (clamp(-turn, -1, 1) * BANK_MAX - s.roll) * Math.min(1, 4 * dt)

    const localPre = seaHeight(g.sea, s.x, s.z, g.t, g.storm)

    // — the wreck rings slow her to a work speed —
    // inside a wreck's ring under the working altitude, the field pulls the
    // throttle back so she can HOLD; outside, she spools back to cruise. One
    // stick, no brake button: the field IS the brake. A surveyed wreck keeps the
    // SAME ring (only the altitude floor drops to the winch band): shrinking the
    // ring at the survey flip used to spool a ship between the rings straight to
    // cruise, and she would overshoot and orbit the wreck forever.
    let fieldHot = false
    let hotUrgent = false
    for (const w of g.wrecks) {
        const d = Math.hypot(w.x - s.x, w.z - s.z)
        if (!w.surveyed) {
            if (d < SURVEY_R && s.y - localPre < SURVEY_ALT) { fieldHot = true; break }
        } else if (d < SURVEY_R && s.y - localPre < WINCH_ALT) { fieldHot = true; break }
    }
    // — the rig rings too: one law, two fields (#6398) —
    // "The field IS the brake" used to have one field. A ship arriving at a
    // rig had no brake but the winch itself — and DP's station-hold froze her
    // wherever the motor engaged, coast included (wet 13.2 m/s → 7 m of coast;
    // dry 24 → 24 m): engage outside RIG_RANGE and the deck could never take
    // the load — a silent STOW. Rigs ring her the same way — inside SURVEY_R,
    // under the winch altitude, the throttle pulls back to work speed — so the
    // set-down approach, and the release-and-creep recovery after an
    // out-of-range haul, fly braked instead of at cruise.
    if (!fieldHot) {
        for (const r of g.rigs) {
            if (Math.hypot(r.x - s.x, r.z - s.z) < SURVEY_R && s.y - localPre < WINCH_ALT) {
                fieldHot = true
                // — the contract's urgency (slice 12) — the brake keys off the
                // ring's geometry AND its task: a rig asking for its LAST delivery
                // (contract === 1) rings her down to the work crawl, not LOITER.
                // Rings seed ≥260 m apart and SURVEY_R is 24, so the firing rig is
                // unique — this break is the one that fires.
                hotUrgent = r.contract === 1
                break
            }
        }
    }
    // — the ring's urgency, mirrored: the renderer reads the crawl as the
    // bed's voice (slice 12b). Derived, never mixed into hashState — the
    // replay's disagreement pointer must not see a presentation bit.
    g.hotUrgent = hotUrgent
    // — dynamic positioning: the winch motor holds station —
    // lowering or hauling, she stops dead so the hook works over one spot;
    // a hooked load released, she flies again and the load swings under her.
    const wch = g.winch
    const winching = wch.state === 'lowering' || wch.state === 'hauling'
    // a submerged load drags (slice 3): carrying wet, the field's work-speed
    // targets scale down — breach it first and carry it dry, faster.
    const carryingWet = wch.state === 'hooked' && wch.wet
    let speedTarget = winching ? 0 : fieldHot ? (hotUrgent ? RIG_URGENT_LOITER : LOITER) : CRUISE
    if (carryingWet) speedTarget *= CARRY_WET_DRAG
    s.speed += clamp(speedTarget - s.speed, -SPEED_ACC * dt, SPEED_ACC * dt)

    s.x += Math.sin(s.heading) * s.speed * dt
    s.z += Math.cos(s.heading) * s.speed * dt
    s.y += s.vy * dt
    if (s.y > CEIL) { s.y = CEIL; s.vy = Math.min(0, s.vy) }

    // the ship's horizontal acceleration — what whips the hook
    const vx = Math.sin(s.heading) * s.speed
    const vz = Math.cos(s.heading) * s.speed
    const ax = (vx - s.pvx) / dt
    const az = (vz - s.pvz) / dt
    s.pvx = vx; s.pvz = vz

    g.t += dt
    g.tick++
    g.storm = Math.min(1, g.storm + STORM_RAMP * dt)

    // — the weather turns: the systems walk, their wind pushes the hull (slice 4) —
    // Each cell drifts with its own wind and lives out its life, then re-seeds
    // elsewhere. Inside a cell the wind pushes: core strength scales with the
    // storm and fades linearly to the edge. DP holds station — while the winch
    // works, the motor eats the wind and the hook stays on its spot.
    for (let i = 0; i < g.cells.length; i++) {
        const c = g.cells[i]
        c.x += Math.sin(c.dir) * c.drift * dt
        c.z += Math.cos(c.dir) * c.drift * dt
        c.life -= dt
        if (c.life <= 0) g.cells[i] = seedCell(g)
    }
    if (!winching) {
        for (const c of g.cells) {
            const d = Math.hypot(c.x - s.x, c.z - s.z)
            if (d >= c.r) continue
            const push = c.wind * (0.5 + 0.5 * g.storm) * (1 - d / c.r)
            s.x += Math.sin(c.dir) * push * dt
            s.z += Math.cos(c.dir) * push * dt
        }
    }

    // — the sea bites —
    const local = seaHeight(g.sea, s.x, s.z, g.t, g.storm)
    const clear = s.y - local
    if (clear < CONTACT_CLEAR) {
        const sub = CONTACT_CLEAR - clear
        g.hull -= sub * HULL_BITE * dt
        s.vy = Math.max(s.vy, WAVE_LIFT)   // the crest shoves the gondola up
        if (g.splashCd <= 0) {
            g.events.push({ type: 'splash', power: Math.min(1, sub / 4) })
            g.splashCd = 0.22
        }
        if (g.hull <= 0) {
            g.hull = 0
            g.done = true
            g.over = 'crash'
            g.events.push({ type: 'crash' })
        }
    }
    g.splashCd = Math.max(0, g.splashCd - dt)

    // — the jacket is solid (slice 4): below the deck, the legs are steel —
    // Above the deck is open sky — the set-down band (CATCH_HEADROOM) is
    // untouched, so deliveries still work. Into the legs and the steel pushes
    // her out to the footprint edge, kills her momentum and clangs the hull
    // while she touches. The sea is no longer the only hazard.
    if (!g.done) {
        for (const r of g.rigs) {
            const deckY = rigDeckY(g.sea, r.x, r.z, g.t, g.storm)
            if (s.y >= deckY + RIG_SOLID_BELOW) continue
            const dx = s.x - r.x, dz = s.z - r.z
            const d = Math.hypot(dx, dz)
            if (d >= RIG_FOOT) continue
            g.hull -= RIG_CLANG * dt
            // push out to the edge — along the bearing, or her own heading dead-center
            let nx, nz
            if (d < 0.01) { nx = Math.sin(s.heading); nz = Math.cos(s.heading) }
            else { nx = dx / d; nz = dz / d }
            s.x = r.x + nx * RIG_FOOT
            s.z = r.z + nz * RIG_FOOT
            s.speed = 0                                  // the steel kills the momentum
            if (g.clangCd <= 0) {
                g.events.push({ type: 'clang', x: s.x, y: s.y, z: s.z, power: 0.8 })
                g.clangCd = 0.25
            }
            if (g.hull <= 0) {
                g.hull = 0
                g.done = true
                g.over = 'ground'
                g.events.push({ type: 'crash' })
            }
        }
    }
    g.clangCd = Math.max(0, g.clangCd - dt)

    // — the survey loop: marks each wreck for the winch —
    for (const w of g.wrecks) {
        if (w.surveyed) continue
        const d = Math.hypot(w.x - s.x, w.z - s.z)
        if (d < SURVEY_R && s.y - local < SURVEY_ALT) {
            w.progress += dt
            if (w.progress >= SURVEY_HOLD) {
                w.surveyed = true
                g.score += SURVEY_PAY + (g.area - 1) * 50
                g.events.push({ type: 'ping', x: w.x, z: w.z })
            }
        } else if (w.progress > 0) {
            w.progress = Math.max(0, w.progress - SURVEY_DECAY * dt)
        }
    }

    // — the winch: the hook under the gondola goes to work (slice 2) —
    // The pendulum rides whatever the ship does, always: lateral offset is a
    // damped spring driven by the ship's accel, stiffness ∝ 1/L (T ∝ √L), and
    // a hooked load drops stiffness and damping — heavy wrecks swing slower
    // and longer. Every L change re-scales the swing cone, so the load stays
    // ON the rope.
    {
        const kEff = (wch.wreck ? PEND_K_LOAD : PEND_K) * (PEND_REF / Math.max(wch.L, CABLE_MIN))
        const cEff = wch.wreck ? PEND_C_LOAD : PEND_C
        wch.vx += (-kEff * wch.ox - cEff * wch.vx - PEND_COUPLE * ax) * dt
        wch.vz += (-kEff * wch.oz - cEff * wch.vz - PEND_COUPLE * az) * dt
        wch.ox += wch.vx * dt
        wch.oz += wch.vz * dt
    }
    const changeL = (newL) => {
        const ratio = newL / wch.L
        wch.L = newL
        wch.ox *= ratio; wch.oz *= ratio
        wch.vx *= ratio; wch.vz *= ratio
    }
    const homeHook = () => {
        wch.state = 'stowed'; wch.wreck = null; wch.wet = false
        wch.L = CABLE_MIN; wch.ox = 0; wch.oz = 0; wch.vx = 0; wch.vz = 0
        wch.warned = false; wch.alled = false
    }
    if (wch.state === 'stowed') {
        if (motor) {
            // engage: the nearest surveyed wreck inside the winch ring, under
            // the winch altitude. Unsurveyed wrecks have nothing to grab.
            let t = null, bd = WINCH_RANGE
            const alt = s.y - localPre
            if (alt < WINCH_ALT) {
                for (const w of g.wrecks) {
                    if (!w.surveyed) continue
                    const d = Math.hypot(w.x - s.x, w.z - s.z)
                    if (d < bd) { bd = d; t = w }
                }
            }
            if (t) { wch.state = 'lowering'; wch.wreck = t; g.events.push({ type: 'lower', x: t.x, z: t.z }) }
        }
    } else if (wch.state === 'lowering') {
        if (!motor) { wch.state = 'retracting'; wch.wreck = null }
        else {
            changeL(Math.min(CABLE_MAX, wch.L + LOWER_SPEED * dt))
            const hp = hookPos(g)
            const t = wch.wreck
            if (t && t.surveyed && g.wrecks.includes(t)) {
                const dxz = Math.hypot(hp.x - t.x, hp.z - t.z)
                const deckY = seaHeight(g.sea, t.x, t.z, g.t, g.storm) + WRECK_DECK
                // the hook catches the HULL at a submerged grab point, not the deck
                // in mid-air — so the load starts under water and the haul is wet
                // (HAUL_WET) until it breaches the surface.
                const grabY = deckY - WRECK_GRAB_DEPTH
                if (dxz < HOOK_GRAB && hp.y <= grabY + 0.5 && hp.y >= grabY - 8) {
                    wch.state = 'hooked'; wch.wet = true
                    g.events.push({ type: 'set', x: t.x, z: t.z })
                }
            } else { wch.state = 'retracting'; wch.wreck = null }
            // full pay-out with nothing grabbed: the cable comes home empty
            if (wch.state === 'lowering' && wch.L >= CABLE_MAX) { wch.state = 'retracting'; wch.wreck = null }
        }
    } else if (wch.state === 'hooked') {
        if (motor) wch.state = 'hauling'
    } else if (wch.state === 'hauling') {
        if (!motor) { wch.state = 'hooked'; wch.warned = false; wch.alled = false }   // release: the load hangs and swings — the callouts get a fresh episode
        else {
            const hp = hookPos(g)
            const surf = seaHeight(g.sea, hp.x, hp.z, g.t, g.storm)
            // hysteresis so a chop can't flicker the load wet/dry on a crest
            if (wch.wet ? hp.y > surf + 2.2 : hp.y < surf + 1.0) {
                wch.wet = !wch.wet
                if (!wch.wet) g.events.push({ type: 'breach', x: hp.x, z: hp.z })
            }
            const haul = wch.wet ? HAUL_WET : HAUL_SPEED
            if (wch.wet && g.splashCd <= 0) {
                // the chop sheds spray at the LOAD's waterline, not the hull —
                // the render needs where, not just how hard
                g.events.push({ type: 'splash', power: 0.25, x: hp.x, z: hp.z, y: surf })
                g.splashCd = 0.3
            }
            changeL(Math.max(CABLE_MIN, wch.L - haul * dt))
            // — the deck catches the load (slice 3) —
            // Haul the load up over a rig and the deck takes it: the hook
            // crosses the deck level, the ship is low enough above it — the
            // load is SET DOWN on the rig (RIG_PAY, better than the hold).
            // Fly higher and the load sails past the deck and stows aboard.
            const catchRig = deckCatch(g, hookPos(g))
            if (catchRig) {
                const w = wch.wreck
                catchRig.delivered++
                catchRig.placed.push({ kind: w.kind, tilt: w.tilt, mast: w.mast })
                g.score += RIG_PAY + (g.area - 1) * 150
                // — slice 5: the rigs task — the delivery fills the rig's
                // contract. An upgraded rig (tier > 1) pays TIER_PAY more per
                // delivery; a FILLED contract pays a bonus, the crew patches
                // the hull, and the rig upgrades: better pay, a longer next
                // contract, a new beacon colour (draw). The anchor line above
                // is the rigpay mutant's — it stays verbatim.
                let pay = RIG_PAY + (g.area - 1) * 150
                if (catchRig.tier > 1) {
                    g.score += (catchRig.tier - 1) * TIER_PAY
                    pay += (catchRig.tier - 1) * TIER_PAY
                }
                catchRig.contract--
                let filled = false
                if (catchRig.contract <= 0) {
                    filled = true
                    const bonus = QUOTA_BONUS + (g.area - 1) * QUOTA_BONUS_AREA_STEP
                    g.score += bonus
                    pay += bonus
                    g.hull = Math.min(HULL_MAX, g.hull + QUOTA_REPAIR)
                    catchRig.tier++
                    catchRig.contractLen = RIG_QUOTA + (g.area - 1) * RIG_QUOTA_AREA_STEP + (catchRig.tier - 1)
                    catchRig.contract = catchRig.contractLen
                }
                g.wrecks = g.wrecks.filter((x) => x !== w)
                g.events.push({
                    type: 'deliver', x: catchRig.x, z: catchRig.z,
                    y: rigDeckY(g.sea, catchRig.x, catchRig.z, g.t, g.storm),
                    pay,
                })
                if (filled) {
                    // the flare payoff: the renderer launches signal flares from
                    // the rig's stack, names the bonus and the new tier
                    g.events.push({ type: 'quota', x: catchRig.x, z: catchRig.z, tier: catchRig.tier, pay })
                }
                homeHook()
            } else if (!wch.warned && hookOutOfRange(g, hp)) {
                // — the out-of-range callout (#6398) —
                // DP holds station while the winch works: the engage point IS
                // the stop point, minus a coast that depends on the carry state
                // (wet 13.2 m/s → 7 m; dry 24 → 24 m — the player cannot see
                // which coast they get). Engage outside every rig's RIG_RANGE
                // and the cable bottoms out with the load out of reach: a
                // silent STOW costing the rigpay and the contract. The rig
                // rings brake the approach now; when she is still out of reach
                // inside a rig's ring, the sim says so — once per haul — and
                // the winch laws already allow the recovery: release, creep
                // in, haul again. Open water stays quiet (hookOutOfRange).
                wch.warned = true
                g.events.push({ type: 'outrange', x: hp.x, z: hp.z })
            } else if (wch.L <= CABLE_MIN + 0.4) {
                // stowed aboard: pay, clear her from the field, the hook comes home
                const w = wch.wreck
                g.score += SALVAGE_PAY + (g.area - 1) * 100
                g.wrecks = g.wrecks.filter((x) => x !== w)
                g.events.push({ type: 'stow', x: w.x, z: w.z })
                homeHook()
            } else if (!wch.alled) {
                // — the final-delivery call (#6424) — the ring brake already
                // tells the approach (contract === 1 crawls her down); this is
                // the haul's own voice: the carried load's target rig is asking
                // for its LAST delivery — set this one down and fill the board.
                // Once per haul (the latch mirrors wch.warned: reset on release
                // and on the home-hook), and only when nothing else spoke this
                // tick — no deck catch, no out-of-range, no stow.
                let nr = null, nd = CARRY_RANGE
                for (const r of g.rigs) {
                    const d = Math.hypot(r.x - s.x, r.z - s.z)
                    if (r.contract === 1 && d < nd) { nd = d; nr = r }
                }
                if (nr) {
                    wch.alled = true
                    g.events.push({ type: 'lastcall', x: nr.x, z: nr.z })
                }
            }
        }
    } else if (wch.state === 'retracting') {
        changeL(Math.max(CABLE_MIN, wch.L - RETRACT_SPEED * dt))
        if (wch.L <= CABLE_MIN) homeHook()
    }

    // — a cleared field: the storm steps up and a bigger one seeds —
    // Salvage is the verb now: every wreck stowed aboard, not just surveyed.
    if (g.wrecks.length === 0) {
        g.area++
        g.score += AREA_PAY * g.area
        g.storm = Math.min(1, g.storm + AREA_STORM_STEP)
        // new waters, new rigs, new weather — the old field's deliveries go
        // down with them
        g.rigs = []
        spawnRigs(g, RIGS_BASE + (g.area - 1) * RIGS_AREA_STEP)
        spawnWrecks(g, WRECKS_BASE + (g.area - 1) * WRECK_AREA_STEP)
        g.cells = []
        spawnCells(g, Math.min(CELLS_MAX, CELLS_BASE + (g.area - 1) * CELLS_AREA_STEP))
        g.events.push({ type: 'clear', area: g.area })
    }

    // — the weather turns: the bolt is a hazard now (slice 4) —
    // Strikes keep the seeded global cadence but land AT A PLACE: 70% inside
    // a cell (the drama concentrates where the storm is), 30% telegraphed in
    // a fair ring around the ship. WARNED STRIKE_WARN seconds ahead — a
    // pulsing glow on the water where it will fall — then the arc. Within
    // STRIKE_R of the impact and below STRIKE_ALT clearance, the surge costs
    // hull. The pending bolt is sim state (hashed): a replay sees the same
    // warnings. The cadence can't overlap itself — at storm 1 the shortest
    // gap is ~2.4 s, over the 2.2 s fuse — so one bolt is ever pending.
    g.nextStrike -= dt
    if (g.nextStrike <= 0) {
        let tx, tz
        if (g.cells.length > 0 && g.rng() < STRIKE_CELL_CHANCE) {
            const c = g.cells[Math.floor(g.rng() * g.cells.length)]
            const ang = g.rng() * Math.PI * 2
            const rad = Math.sqrt(g.rng()) * c.r * 0.9   // uniform over the disk
            tx = c.x + Math.sin(ang) * rad
            tz = c.z + Math.cos(ang) * rad
        } else {
            const ang = g.rng() * Math.PI * 2
            const rad = STRIKE_FAIR_IN + g.rng() * (STRIKE_FAIR_OUT - STRIKE_FAIR_IN)
            tx = s.x + Math.sin(ang) * rad
            tz = s.z + Math.cos(ang) * rad
        }
        g.strike = { x: tx, z: tz, fuse: STRIKE_WARN }
        g.events.push({ type: 'warn', x: tx, z: tz })
        g.nextStrike = (STRIKE_MEAN * (0.4 + g.rng() * 1.2)) / (0.5 + g.storm)
    }
    if (g.strike && !g.done) {
        g.strike.fuse -= dt
        if (g.strike.fuse <= 0) {
            const st = g.strike
            const power = 0.6 + g.rng() * 0.4
            const clear = s.y - seaHeight(g.sea, s.x, s.z, g.t, g.storm)
            const hit = Math.hypot(s.x - st.x, s.z - st.z) < STRIKE_R && clear < STRIKE_ALT
            let dmg = 0
            if (hit) {
                dmg = STRIKE_DMG_MIN + g.rng() * (STRIKE_DMG_MAX - STRIKE_DMG_MIN)
                g.hull -= dmg
            }
            g.events.push({ type: 'strike', x: st.x, z: st.z, power, hit, dmg })
            g.strike = null
            if (hit && g.hull <= 0) {
                g.hull = 0
                g.done = true
                g.over = 'struck'
                g.events.push({ type: 'crash' })
            }
        }
    }

    g.hash = hashState(g)
    return g
}

// Steering helper: bearing to a target, closing the error. Heading falls on a
// right turn (see tickSim), so closing a POSITIVE heading error — target
// bearing greater than ours — means pressing LEFT.
function steerTo(g, tx, tz, pad) {
    const s = g.ship
    const want = Math.atan2(tx - s.x, tz - s.z)
    let err = want - s.heading
    while (err > Math.PI) err -= Math.PI * 2
    while (err < -Math.PI) err += Math.PI * 2
    if (err > 0.07) pad.left = true
    else if (err < -0.07) pad.right = true
    return pad
}

// The autopilot: the attract demo and the harness's win proof both fly it.
// Survey the unsurveyed, winch the surveyed, CARRY the load to a rig when one
// is in range and set it down — the whole salvage cycle (slice 3).
export function autopilotPad(g) {
    const s = g.ship
    const wch = g.winch
    // — the weather lesson (slice 4): a lit fuse within DODGE_R makes her
    // climb until she is above the arc — at STRIKE_ALT the bolt finds the
    // water, not her. The motor keeps its state while the winch WORKS
    // (releasing it mid-lower would drop the hook); a climbed hook clears
    // the grab window for at most the fuse — one wasted pass at worst. While
    // CARRYING, the motor stays OFF: the load swings, the carry plan lives.
    if (g.strike) {
        const dStrike = Math.hypot(g.strike.x - s.x, g.strike.z - s.z)
        const clear = s.y - seaHeight(g.sea, s.x, s.z, g.t, g.storm)
        if (dStrike < DODGE_R && clear < STRIKE_ALT + 2) {
            const working = wch.state === 'lowering' || wch.state === 'hauling'
            return working ? { up: true, a: true } : { up: true }
        }
    }
    // mid-cycle the motor stays on: lower, set, haul — DP holds station
    if (wch.state === 'lowering' || wch.state === 'hauling') return { a: true }
    if (wch.state === 'hooked') {
        // carrying (slice 3): deliver if a rig is within carrying range — fly
        // to it, settle into the deck band, then hold the motor over the deck
        // and the catch takes the load. No rig in range: haul aboard.
        let rig = null, bd = Infinity
        for (const r of g.rigs) {
            const d = Math.hypot(r.x - s.x, r.z - s.z)
            if (d < bd) { bd = d; rig = r }
        }
        if (!rig || bd > CARRY_RANGE) return { a: true }
        const pad = steerTo(g, rig.x, rig.z, {})
        const deckY = rigDeckY(g.sea, rig.x, rig.z, g.t, g.storm)
        const head = s.y - deckY
        if (head > 14) pad.down = true
        else if (head < 5) pad.up = true
        // over the deck, inside the band: hold the motor — the hook rises
        // through the deck level and the deck catches the load
        if (bd < 9 && head > 3 && head < 14) return { a: true }
        return pad
    }
    // #6432: attract pacing — the delivery verb is the show. Prefer a wreck a
    // rig already covers (set-down within CARRY_RANGE the moment she's hooked),
    // so the first delivery lands after one flight, not after a ferry run out
    // to the scatter and back. Nothing covered: fall back to plain nearest —
    // the cycle still closes, it just takes the long road.
    let best = null, bd = Infinity
    for (const w of g.wrecks) {
        const d = Math.hypot(w.x - s.x, w.z - s.z)
        let covered = false
        for (const r of g.rigs) {
            if (Math.hypot(w.x - r.x, w.z - r.z) <= CARRY_RANGE) { covered = true; break }
        }
        if (covered && d < bd) { bd = d; best = w }
    }
    if (!best) {
        for (const w of g.wrecks) {
            const d = Math.hypot(w.x - s.x, w.z - s.z)
            if (d < bd) { bd = d; best = w }
        }
    }
    if (!best) return {}
    const pad = steerTo(g, best.x, best.z, {})
    const local = seaHeight(g.sea, s.x, s.z, g.t, g.storm)
    const alt = s.y - local
    if (best.surveyed) {
        // the salvage approach: settle into the work band, close inside hooking
        // range, then engage — the DP hold stops her drift and the hook goes down.
        if (alt > 24) pad.down = true
        else if (alt < 15) pad.up = true
        if (bd < 6.5 && alt < 26 && alt > 12) pad.a = true
        return pad
    }
    // the survey: hold the band and fly the ring. The band stays UNDER the winch
    // altitude (WINCH_ALT): a wreck flipping to surveyed above it would cool the
    // field instantly, spool her to cruise, and a cruise turn circle is wider
    // than the ring — she would overshoot and orbit the wreck forever.
    if (alt > 36) pad.down = true
    else if (alt < 26) pad.up = true
    return pad
}

// — state —
export function stateOf(g) {
    const s = g.ship
    const w = g.winch
    return {
        tick: g.tick,
        t: Math.round(g.t * 100) / 100,
        seed: g.seed,
        score: g.score,
        hull: Math.round(g.hull * 10) / 10,
        area: g.area,
        storm: Math.round(g.storm * 1000) / 1000,
        done: g.done,
        over: g.over,
        surveyed: surveyedCount(g),
        wrecks: g.wrecks.length,
        rigs: g.rigs.length,
        rigDelivered: g.rigs.reduce((n, r) => n + r.delivered, 0),
        rigContract: g.rigs.reduce((n, r) => n + r.contract, 0), // slice 5: task left
        cells: g.cells.length,
        strikeFuse: g.strike ? Math.round(g.strike.fuse * 10) / 10 : null,
        winch: {
            state: w.state,
            cable: Math.round(w.L * 10) / 10,
            load: w.wreck ? 1 : 0,
        },
        ship: {
            x: Math.round(s.x * 100) / 100,
            y: Math.round(s.y * 100) / 100,
            z: Math.round(s.z * 100) / 100,
            heading: Math.round(s.heading * 1000) / 1000,
            vy: Math.round(s.vy * 100) / 100,
            speed: Math.round(s.speed * 10) / 10,
        },
        hash: g.hash,
    }
}

// FNV-1a over the quantized sim state — the replay's disagreement pointer.
export function hashState(g) {
    const s = g.ship
    const w = g.winch
    let h = 2166136261
    const mix = (v) => { h ^= Math.round(v * 1000) | 0; h = Math.imul(h, 16777619) }
    mix(g.tick); mix(g.score); mix(g.hull); mix(g.area); mix(g.storm)
    mix(s.x); mix(s.y); mix(s.z); mix(s.heading); mix(s.vy); mix(s.yaw); mix(s.roll); mix(s.speed)
    mix(w.L); mix(w.ox); mix(w.oz); mix(w.vx); mix(w.vz)
    mix(w.state === 'stowed' ? 0 : w.state === 'lowering' ? 1 : w.state === 'hooked' ? 2 : w.state === 'hauling' ? 3 : 4)
    mix(w.wreck ? 1 : 0)
    for (const w of g.wrecks) {
        mix(w.x); mix(w.z); mix(w.progress); mix(w.surveyed ? 1 : 0); mix(w.tilt); mix(w.mast)
    }
    for (const r of g.rigs) {
        mix(r.x); mix(r.z); mix(r.delivered); mix(r.derrick)
        mix(r.tier); mix(r.contract)   // slice 5: the task rides the hash
        for (const p of r.placed) { mix(p.kind); mix(p.tilt); mix(p.mast) }
    }
    for (const c of g.cells) {
        mix(c.x); mix(c.z); mix(c.r); mix(c.dir); mix(c.drift); mix(c.wind); mix(c.life)
    }
    if (g.strike) { mix(g.strike.x); mix(g.strike.z); mix(g.strike.fuse) }
    return h >>> 0
}