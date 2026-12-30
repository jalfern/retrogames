// GRIND CITY — the park. One analytic height field that BOTH the renderer
// triangulates and the sim rides (the SSX #638 lesson: painted == ridden).
// Pure module: Node + browser, zero dependencies, zero randomness.
//
// Layout (metres, y up, park bounded to ±48):
//   Plaza            flat y=0 everywhere the features don't reach
//   Upper deck       y=3.2 north strip; front edge = long grindable coping;
//                    west end = a 10 m rideable bank (#9122 — the win line
//                    rides over it at speed instead of dying on the slab edge)
//   Drop-in          ramp deck -> plaza (the speed-maker)
//   Halfpipe         west, parabolic, 2.8 m deep, open both ends
//   Bowl             east, rounded, 5 m deep
//   Trench           the "gap of the day" south of the plaza (fly it +z)
//   South wall       quarterpipe (west section)
//   Kicker           launch wedge at the gap
//   Rails            drop-in rail, flat plaza rail

export const BOUND = 48

const ss = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
}
const band = (x, a, b, c, d) => ss(a, b, x) * (1 - ss(c, d, x))

export const DECK_Y = 3.2

// The SECOND LINE (#3246): carry speed into the south quarterpipe, crest it
// and ride a deck along the wall top. Optional by design — the win line
// never needs it; it is where the roof gems live.
export const ROOF_Y = 2.5

// The SECRET SPOT (#3246): a hidden bowl east of the plaza, off every line —
// reward for players who skate past the edge of the map they can see.
export const SECRET = { x: 26, z: 6, r: 4.5, floor: -2.4 }

// THE SPOT (#3941 slice 21): the plaza's first real THPS spot — a cluster
// where several obstacles chain into one sentence instead of one feature per
// line. Bank up to a 1.2 m ledge, ollie its lip into the stair handrail,
// land out, manual across the pad. Down-3: 0.4 m risers × 1.0 m treads —
// 1.0 m treads because the terrain mesh samples parkHeight on a 0.8 m grid
// and coarser steps are the finest geometry it can carry honestly (the
// painted stair is the ridden stair). x 15.5 onward keeps the cluster clear
// of the kicker's paint band (x ≤ 15.2) and 4 m east of every bot line.
export const LEDGE_Y = 1.2
export const SPOT = { x0: 15.5, x1: 21.0, bankZ0: -13.5, bankZ1: -9.5, lipZ: -5.5, footZ: -2.5 }
export const SPOT_PAD = { x0: 15.5, x1: 21.0, z0: -2.5, z1: 1.0 }

// THE APRON (#3941 slice 50): the east rim's graded run-off. A real bowl is
// ringed by an apron — the poured transition that catches you off the coping
// and keeps you MOVING — and this park's drain paid for the secret's existence:
// the bowl pop lands east of the rim at ~2.5 m/s and the 20 m back to the
// kicker was a push-crawl (slice 49's honest gap: park's slowest leg, mean
// 4.86). So the SE rim sits on a bank: the landing arrives ~1.1 m above the
// plaza and the ride-out converts it — geometry, not a constant. The shape
// keeps three promises: it vanishes inside the hole (r3 ≥ ramp starts at the
// rim, so the secret bowl and both plant gates are byte-identical), it stops
// at x = 21.5 so THE SPOT's pad and rails never feel it, and it fades north
// of z = 5.0 so the trench corridor and letter lanes stay plaza-flat.
export const APRON_H = 1.1

// #10456 — the plaza's feature footprints, NAMED for the surface law module.
// surfaces.js reads feature geometry exactly as concreteColor reads the
// districts: one source, so the palette and the heightfield can never disagree
// about which ground a vertex stands on. These mirror parkHeight's own
// literals (the west shoulder's band, the drop-in's window, the quarter's
// curve, the apron's run-off); nothing here changes the heightfield by a byte.
export const WESTBANK1 = { x0: -12, x1: -2, z1: -31, top: DECK_Y }
export const DROPIN1 = { x0: -1, x1: 13, z0: -31, z1: -17, top: DECK_Y }
export const QUARTER1 = { x0: -32, x1: -4, z0: 8, z1: 14.6, top: 2.5 }
export const APRON1 = { x0: 21.5, x1: 34, z0: -6.5, z1: 5, top: APRON_H }

// ── THE CONTOUR (#9342): poured ground that undulates ───────────────────────
// The baseline's skated surface read as flat tan plates — the park's own
// features (pipe, bowl, trench, quarterpipe, kickers, the spot) undulate,
// but every metre BETWEEN them was poured dead flat, so the open ground had
// no flow: the director's pass-193 read against the five frozen sheets —
// the reference parks ride banked transitions and quarters so the surface
// undulates and the skater is always on a transition. This is the plaza's
// answer: a poured undulation, two octaves of the park's own value-noise
// grain (wearHash — the wear laws' shape, single-sourced so the contour and
// the wear can never drift) over 11 m and 23 m cells, ±0.8 m total, peak
// grade ~0.18 — the gentle half of the pump hill band (PUMP_HILL_SLOPE
// 0.30): a bank here is pumpable THROUGH, never a wall, never a stall.
//
// THE LINES STAY BYTE-IDENTICAL — the whole point: the contour vanishes on
// every ridden surface (the feature footprints dilated past their own blend
// fades, the wear corridors, the frozen cruise polyline and the win-line
// legs the streams replay, the letter and gem pads, the secret's hole) and
// fades at the plaza's own edge so the district seam (x = MESH_RANGE) never
// feels it. What is left is the open ground — the pour between the lines —
// where a free ride now rolls over banks instead of plates. The keepout
// literals mirror grindcheck's PB9204 corridors and the LETTERS/GEMS pads;
// grindcheck's frozen-stream replays are the proof they never drift.
const CONTOUR_KEEP = [
    // the feature footprints, dilated +2.5 past their own blend fades
    [-14.5, 32.5, -50, -28.5],   // the upper deck slab
    [-3.5, 15.5, -33.5, -14.5],  // the drop-in ramp
    [-47.5, -22.5, -24.5, 12.5], // the halfpipe
    [-5.5, 15.5, 1.5, 12.5],     // the trench
    [-34.5, -1.5, 5.5, 16.5],    // the south quarterpipe wall
    [-34.5, 4.5, 11.5, 26],      // the roof deck
    [-3.5, 13.5, -1.5, 7],       // kicker K1
    [-22.5, -11.5, -9, -1],      // kicker K2
    [19, 34, -9, 7.5],           // the apron
    [13, 23.5, -16, 3.5],        // THE SPOT and its pad
    [-18.5, 0.5, -10.5, 6.5],    // the plaza rail's corridor (#9042's band)
]
// the frozen lines' corridors — grindcheck's CRUISE9204 (the run-flat trace)
// and PB9204_LEGS (the recorded win line). The contour keeps them flat so
// every frozen replay stays byte-identical; the legs mirror grindcheck's own
// record of the v0 line.
const CONTOUR_FROZEN = [
    [[7.13, 12.78], [6.2, 12.17], [5.49, 13.01], [6.29, 13.72], [6.99, 12.95], [6.25, 12.25], [5.56, 12.96], [6.24, 13.66], [6.93, 13], [6.29, 12.31], [5.08, 12.66], [3.74, 12.63], [2.45, 12.27], [1.17, 11.9], [-0.1, 11.54], [-1.38, 11.17], [-2.65, 10.81], [-3.92, 10.45], [-5.18, 10.09], [-6.43, 9.73], [-7.69, 9.37], [-8.94, 9.02], [-10.2, 8.66], [-11.45, 8.3], [-12.71, 7.94], [-13.96, 7.59], [-15.2, 7.23], [-16.45, 6.88], [-17.68, 6.48], [-18.9, 6.08], [-20.12, 5.68], [-21.34, 5.28], [-22.56, 4.92], [-23.8, 4.62], [-25.03, 4.32], [-26.32, 4.01], [-27.69, 3.67]],
    [[2.9, 7.3, -25.5, -3.3], [2.0, 5.9, -6.3, 14.1], [-1.8, 5.0, 11.1, 17.8], [-9.0, 1.2, 4.7, 17.8], [-20.1, -6.0, -12.8, 7.7], [-28.0, -17.1, -30.3, -9.8], [-28.0, -9.2, -36.8, -27.3]],
]
// the frozen streams' own footprints where they wandered past the corridor
// gates — #9342's measured drift: replaying every frozen stream headless
// against the shipped sim (seed 7) and differencing the contour under the
// rider, NINE of the eleven streams never touch the contour at all (the
// corridors and pads above hold them) — only v3 (ticks 528-690, max drift
// 0.20 m), v12 (14 runs, ticks 164-2173, max drift 1.11 m) and coping (ticks
// 252-354, 0.02 m) wander onto poured ground. The boxes below are the raw
// recorded (x,z) of those ticks grown +2 m on every side: the zero zone must
// cover the FLAT route whole (it sits within 1.12 m of the contoured one), so
// the replay's ground reads never catch the contour's fade — measured: every
// frozen replay rides gated-flat ground and stays byte-identical. Slice 139's
// verified-flat 27 m stretch (#8322's re-sited south-apron run: x 14..41 at
// z -25, heading 0 — the check grades |grad| < 0.02 every 0.5 m along it) is
// gated here too.
const CONTOUR_TRACKS = [
    [13.7, 33.3, 0.6, 12.3],       // v3 528-690 — the spot's north face
    [8.0, 13.0, -16.2, -7.2],      // v12 164-205
    [8.1, 13.9, -6.7, -1.1],       // v12 685-703
    [19.6, 30.6, 4.0, 11.4],       // v12 803-1059 — the dare's east deck
    [22.4, 32.5, 0.6, 9.2],        // v12 1296-1414 (merged runs)
    [20.7, 24.9, 0.9, 6.1],        // v12 1682-1699
    [20.1, 24.4, -4.3, 2.2],       // v12 1729-1752
    [18.7, 23.0, -15.3, -8.4],     // v12 1827-1854
    [13.6, 22.5, -24.6, -14.1],    // v12 1880-1964
    [-0.8, 14.9, -24.4, -12.5],    // v12 1989-2200 — the drop-in run-out AND its north exit (the flat tail climbs to z -13.5; the box covers it + the physics window)
    [-7.4, -1.6, -29.1, -19.9],    // coping 252-313
    [-2.9, 2.5, -22.7, -18.1],     // coping 340-354
    [12.5, 42.5, -26.5, -23.5],    // slice 139's flat stretch (+1 m sampling room)
]
// the LIVE-BOT families' own footprints — #9342's second gate. The frozen
// streams above ride text; the attract's thinking bot (search.js) and the
// heel-line witness (makeBot(5)) are CLOSED-LOOP: their routes roam onto the
// poured ground wherever the contour nudges them, so their pins move with the
// ground under them. Measured (scratch gcbotroutes/gcdiff/gcboxes, seed 7+):
// replaying every pinned drive on a flat tree (parkHeight's contour term
// disabled) and on the contoured one, ONLY those two kinds diverge — style 5
// first touches the pour at tick 354 (22610/t1353 -> 22640/t1362) and the
// search line at tick 893 (39918/t2324 -> 39852/t2323), identically on all
// eight seeds (the routes are seed-independent). Their flat routes' physics
// windows (the rider point + gradAt's +/-0.22 m) were sampled along the route;
// the contact ticks chunked every 20 into the +3 m boxes below, so the window
// reads EXACT zero inside and the closed-loop runs replay byte-identical to
// the flat sim. The other seven witness styles never touch the pour (56 of 72
// lines byte-identical across the eight seeds), so they need no gate.
const CONTOUR_BOTS = [
    [5.864, 13.805, 9.973, 17.256],   // style 5 t354-373 — the north deck wander
    [7.885, 14.461, 9.239, 15.879],   // style 5 t374-381
    [26.379, 33.948, -13.828, -7.616],  // search t893-912 — the bowl apron wander
    [24.441, 32.271, -13.824, -6.989],  // search t913-932
    [23.376, 30.367, -12.91, -5.762],   // search t933-947
]
// the dressing law's anchors — #8948/#9042 seat the street-line and mid-ground
// kits on FLAT plaza concrete (|parkHeight| <= 1e-9 at every anchor); the
// contour yields there. Mirrors ambience.js's STREETLINE_KIT + PLAZA_BAND_KIT
// — the kits move only with a law change, and grindcheck's own rows
// re-measure every anchor against parkHeight each run.
const CONTOUR_DRESS = [
    [-31.0, -39.5], [-28.1, -39.5], [-25.2, -39.5], [-22.3, -39.5], [-19.4, -39.5],
    [-16.5, -39.5], [-13.6, -39.5], [-22.3, -37.6], [0.5, -15.0], [9.5, -15.0],
    [-29.5, -24.5], [-32.4, -28.6],
    [-16.0, -25.0], [-13.0, -24.2], [-10.6, -23.2], [-8.6, -22.4], [-7.8, -22.0],
    [-7.0, -21.6], [-5.0, -20.8], [-4.2, -17.6], [-2.6, -19.9], [0.8, -14.8],
]
// the collectibles' pads — the letter/gem anchors the frozen lines close on
// (the letters ride the wear corridors; the gems' pads are named here so the
// contour can never move a gem's ground under it)
const CONTOUR_PADS = [
    [5.8, -25], [4.5, 3.5], [5, 13], [-35, -3.8], [-12, -1],   // S K A T E
    [-26, 18], [-21, 18], [-16, 18], [-11, 18],                // the roof line
    [26, 6], [28, 6], [24, 6], [26, 8], [26, 4], [27.4, 7.4],  // the secret hoard
    [-40, -16], [18, -14], [-16, 9], [30, 14],                 // the far corners
]
// value noise over an s-metre cell, -1..1 — wearNoise's own bilinear-smoothed
// shape over wearHash's grain, at the contour's own cell size
function contourNoise(x, z, s) {
    const xi = Math.floor(x / s), zi = Math.floor(z / s)
    const fx = x / s - xi, fz = z / s - zi
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz)
    const a = wearHash(xi, zi), b = wearHash(xi + 1, zi)
    const c = wearHash(xi, zi + 1), d = wearHash(xi + 1, zi + 1)
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1
}
// the leg boxes of the frozen corridors — a leg is a box, not a polyline
const distToBox = (x, z, b) => Math.max(b[0] - x, x - b[1], b[2] - z, z - b[3], 0)
// contourAt — the poured undulation × the keepout gate. Zero on every ridden
// surface and at the plaza's edge; ±0.8 m in the open pour between the lines.
//
// #9638 — the gate is a product of smoothsteps in [0,1], so two shortcuts are
// bit-identical to the full product for every finite input: a point OUTSIDE a
// group's dilated bbox has every one of that group's terms at exactly 1.0 (ss
// clamps t to 1, and g × 1.0 === g), and once g hits 0 every further [0,1]
// factor leaves it 0 (IEEE 0 × finite = 0). The bbox skips (the *_BOX consts
// below, dilated by each group's own widest fade) and the early returns keep
// the multiplication order of the survivors — the mesh builder samples this
// field ~1.8M times per build and the nightly's 20 s boot window (#1040) is
// the law it has to fit under. The value returned is the same value, bit for
// bit: field-hash.mjs proves it over a dense off-lattice lattice.
function contourAt(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return 0
    let g = 1
    // the plaza's edge fade — the district seam never feels the contour
    g *= 1 - ss(44, 47, Math.abs(x))
    g *= 1 - ss(44, 47, Math.abs(z))
    if (g <= 0) return 0
    // the feature footprints and the rail corridor
    if (inBox(x, z, KEEP_BOX)) {
        for (const b of CONTOUR_KEEP) {
            g *= ss(0, 2.5, distToBox(x, z, b))
            if (g <= 0) return 0
        }
    }
    // the bowl and the secret's hole — dilated past their own lips
    const r2 = ((x - 38) / 8) ** 2 + ((z + 7) / 9) ** 2
    g *= ss(1.0, 1.45, r2)
    const r3 = ((x - SECRET.x) / SECRET.r) ** 2 + ((z - SECRET.z) / SECRET.r) ** 2
    g *= ss(1.0, 1.35, r3)
    if (g <= 0) return 0
    // the wear corridors — the park's own record of the ridden lines
    for (const [L, lb] of WEAR_GATES) {
        if (!inBox(x, z, lb)) continue // this line's term is exactly 1.0
        g *= ss(L.w + 2.0, L.w + 4.5, lineDist(L.pts, x, z))
        if (g <= 0) return 0
    }
    // the frozen lines' corridors — the cruise trace and the win-line legs
    const cruise = CONTOUR_FROZEN[0]
    if (inBox(x, z, CRUISE_BOX)) {
        for (let k = 0; k + 1 < cruise.length; k++) {
            const [ax, az] = cruise[k], [bx, bz] = cruise[k + 1]
            const dx = bx - ax, dz = bz - az
            const L2 = dx * dx + dz * dz
            const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)) : 0
            g *= ss(2.5, 5.0, Math.hypot(x - (ax + dx * t), z - (az + dz * t)))
            if (g <= 0) return 0
        }
    }
    if (inBox(x, z, LEGS_BOX)) {
        for (const b of CONTOUR_FROZEN[1]) {
            g *= ss(2.5, 5.0, distToBox(x, z, b))
            if (g <= 0) return 0
        }
    }
    // the frozen streams' own footprints (the measured wander past the
    // corridors) and slice 139's flat stretch — the lines replay byte-identical
    // on the flat ground inside
    if (inBox(x, z, TRACKS_BOX)) {
        for (const b of CONTOUR_TRACKS) {
            g *= ss(0, 2.5, distToBox(x, z, b))
            if (g <= 0) return 0
        }
    }
    // the live-bot families' wander footprints — the closed-loop pins replay
    // byte-identical on the flat ground inside (measured, see CONTOUR_BOTS)
    if (inBox(x, z, BOTS_BOX)) {
        for (const b of CONTOUR_BOTS) {
            g *= ss(0, 2.5, distToBox(x, z, b))
            if (g <= 0) return 0
        }
    }
    // the collectibles' pads
    if (inBox(x, z, PADS_BOX)) {
        for (const [px, pz] of CONTOUR_PADS) {
            g *= ss(1.6, 4.0, Math.hypot(x - px, z - pz))
            if (g <= 0) return 0
        }
    }
    // the dressing anchors — #8948/#9042's flat-concrete law
    if (inBox(x, z, DRESS_BOX)) {
        for (const [px, pz] of CONTOUR_DRESS) {
            g *= ss(1.6, 4.0, Math.hypot(x - px, z - pz))
            if (g <= 0) return 0
        }
    }
    if (g <= 0) return 0
    // the pour itself — two octaves of the park's own grain
    return g * (0.55 * contourNoise(x, z, 11) + 0.25 * contourNoise(x, z, 23))
}

/** Park surface height at (x, z). Every feature blends to its neighbours. */
export function parkHeight(x, z) {
    let h = 0
    // Upper deck (north strip, solid slab to its z=-31 wall). THE WEST BANK
    // (#9122): the slab's west end is a 10 m rideable shoulder, not a 2 m
    // sheer fade — the recorded win line (frozen v0) rides into this end under
    // the #8520 momentum floor, and the old face (peak grade 2.4, full G above
    // the 0.55 hill band) ate it at 7.2 m/s: the 3.2 m climb demands 9.2 m/s
    // at full G, so the line dead-stopped at (-10.7, -35.2) and #9077's escape
    // rolled it back down — a crawl where it used to fly. The foot stays at
    // -12 (the street-line kit's bin at -13.6 keeps its flat, #8948); the rise
    // runs to -2, so the smoothstep's peak grade is 0.48 across the field and
    // 0.42 along the line's own heading — in-band both directions, and the same
    // 3.2 m climb costs g·0.55·3.2: a 7.2 m/s arrival crests at ~2 and the deck
    // top's cruise floor carries it on at 6.5. The drop-in ramp (x -1..13)
    // stays the designed way down; the bank is the west end's own answer.
    if (z <= -31) h += DECK_Y * band(x, -12, -2, 30, 32)
    // Drop-in ramp: the deck's rideable way down (continuous with the slab edge)
    if (z < -17 && z > -31) h += DECK_Y * ss(0, 1, (-z - 17) / 14) * band(x, -1, 0.5, 11.5, 13)
    // Halfpipe (west): parabola u=(x+35)/10, floor -2.8
    const u = (x + 35) / 10
    if (Math.abs(u) < 1) h += -2.8 * (1 - u * u) * band(z, -22, -20, 8, 10)
    // Bowl (east): rounded, 5 m deep
    const r2 = ((x - 38) / 8) ** 2 + ((z + 7) / 9) ** 2
    if (r2 < 1) h += -5 * Math.pow(1 - r2, 0.7)
    // Trench (the gap of the day, crossed along +z)
    h += -2.2 * band(x, -3, -1.5, 11.5, 13) * band(z, 4, 5, 9, 10)
    // South quarterpipe wall (west section). Fades out exactly where the
    // roof deck rises (#3246) — same curve, complementary — so the crest
    // holds a constant ROOF_Y instead of stacking into a hump.
    h += 2.5 * Math.pow(ss(8, 14, z), 2.2) * (1 - ss(14, 14.6, z)) * band(x, -32, -30, -6, -4)
    // Roof deck (#3246) — the SECOND LINE along the wall crest. Reach it by
    // carrying the trench landing into the quarterpipe at speed; it runs west
    // with a grindable coping, and its east end is a long ramp back to plaza.
    h += ROOF_Y * ss(14, 14.6, z) * (1 - ss(22, 23.5, z)) * band(x, -32, -30, -6, 2)
    // Kicker K1 — launches you over the trench (faces +z)
    // THE FLANK RAKE (#3941 slice 51): the east fade used to land on a 0.8 m
    // shelf with a smoothstep peak grade ~0.8 m/m right in the drain's path —
    // westbound traffic crossed K1 at z≈3.4, stalled to ~4 m/s and crawled the
    // shelf. Raked wider (peak grade ~0.34, a gentle poured flank) the same
    // height costs the same energy but far less speed, and the crawl becomes a
    // carry. Measured 5 seeds identical: leg ground mean 5.72 → 5.88, plant-pay
    // → coping pop 832 → 810 ticks, bank 28186 → 28246 (+11 raw at the QP Big
    // Air, +4 at the WallPlant — the hotter feed riding the open chain). The
    // launch lane (x ≈ 4, full plateau 0.5→7.5) and the apex
    // height are untouched by construction — the gap pop does not move.
    if (z > 1 && z < 4.5) h += 1.0 * Math.pow(ss(1, 4, z), 2) * band(x, -1, 0.5, 7.5, 11.0)
    // Kicker K2 (plaza toy, faces -z)
    if (z < -3.5 && z > -6.5) h += 0.8 * Math.pow(ss(0, 1, (-z - 3.5) / 3), 2) * band(x, -20, -19, -15, -14)
    // Secret bowl (#3246) — hidden east of the plaza, off every driven line
    const r3 = ((x - SECRET.x) / SECRET.r) ** 2 + ((z - SECRET.z) / SECRET.r) ** 2
    if (r3 < 1) h += SECRET.floor * Math.pow(1 - r3, 0.7)
    // THE APRON (#3941 slice 50) — graded east run-off off the bowl's SE rim.
    // The hole exclusion rides r3 itself: 0 at the rim, full height ~2.8 m past
    // it, so the hole, its lip and both plant gates are untouched by
    // construction — the bank is carved BY the hole, not around it. West edge at
    // x = 21.5 (SPOT pad starts at 15.5 and the pad's own east boundary is
    // 21.0); z fades out by 5.0 — the drain crosses the trench's north lane at
    // x < 13, far west of the bank).
    if (r3 > 1.02) h += APRON_H * ss(21.5, 31.5, x) * band(z, -6.5, -4.5, 3.4, 5.0) * ss(1.02, 1.3, r3)
    // THE SPOT (#3941 slice 21) — bank → ledge → down-3 stairs → manual pad,
    // east of the kicker. The x-ends fade with the same band the whole park
    // uses; every z-stage meets its neighbour at an equal height (top of the
    // bank = deck, foot of the stairs = plaza), so physics and mesh share one
    // honest surface. Steps drop over the back 70 % of each tread: a flat
    // landing lip up front, a steep nosing behind it, like poured concrete.
    const sx = band(x, SPOT.x0, SPOT.x0 + 0.6, SPOT.x1 - 0.6, SPOT.x1)
    if (sx > 0) {
        if (z > SPOT.bankZ0 && z < SPOT.bankZ1) h += LEDGE_Y * ss(0, 1, (z - SPOT.bankZ0) / (SPOT.bankZ1 - SPOT.bankZ0)) * sx
        if (z >= SPOT.bankZ1 && z <= SPOT.lipZ) h += LEDGE_Y * sx
        if (z > SPOT.lipZ && z < SPOT.footZ) {
            const tread = (SPOT.footZ - SPOT.lipZ) / 3
            const i = Math.min(2, Math.floor((z - SPOT.lipZ) / tread))
            const f = (z - SPOT.lipZ) / tread - i
            h += (LEDGE_Y - (LEDGE_Y / 3) * (i + ss(0.3, 1, f))) * sx
        }
    }
    // THE CONTOUR (#9342) — the open pour between the lines undulates; every
    // ridden surface is gated flat above, so the features and the frozen
    // replays never feel it.
    return h + contourAt(x, z)
}

// #9638 — the fields are pure, the memo never changes a byte. buildPark
// samples the same (x,z) through gradAt four times per mesh point
// (concreteColor ×3 + groundWear's slope) and shadeAt twice on the plaza
// field (groundWear's crown + groundShadeAt's AO), and StrictMode builds the
// mesh twice per DEV boot — the memo collapses every re-sample to one
// computation per key. Exact float keys (Map's SameValueZero; a different
// float is a miss, never a wrong hit), nested per column so the 486-column
// lattice stays compact. The cap bounds memory and CLEARS on overflow: a
// cleared memo recomputes the identical value, so the cap only ever trades
// speed, never a byte. The shared {gx,gz} object is read-only — no caller
// mutates a gradient (grep-proved at the fix).
const FIELD_MEMO_CAP = 8192
const shadeMemo = new Map()
const gradMemo = new Map()

/** Baked shading factor for the renderer (#3233 tail) — VISUAL ONLY, the sim
 *  never sees it. Shape-curvature AO from the same height field: concave
 *  transitions (pipe throats, bowl floors, trench lips, wall bases) sit darker,
 *  convex crowns (copings, kicker tips, roof-deck edges) catch a touch of sun.
 *  1 = flat plaza. Samples an 8-point ring; the sim physics never call this. */
export function shadeAt(x, z) {
    const col = shadeMemo.get(x)
    if (col !== undefined) {
        const hit = col.get(z)
        if (hit !== undefined) return hit
    }
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += parkHeight(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * parkHeight(x, z)) / 8
    const out = 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
    if (shadeMemo.size >= FIELD_MEMO_CAP) shadeMemo.clear()
    let m = shadeMemo.get(x)
    if (m === undefined) { m = new Map(); shadeMemo.set(x, m) }
    m.set(z, out)
    return out
}

/** Central-difference surface gradient {gx,gz}. (#9638: memoized like shadeAt.) */
export function gradAt(x, z) {
    const col = gradMemo.get(x)
    if (col !== undefined) {
        const hit = col.get(z)
        if (hit !== undefined) return hit
    }
    const e = 0.22
    const out = {
        gx: (parkHeight(x + e, z) - parkHeight(x - e, z)) / (2 * e),
        gz: (parkHeight(x, z + e) - parkHeight(x, z - e)) / (2 * e),
    }
    if (gradMemo.size >= FIELD_MEMO_CAP) gradMemo.clear()
    let m = gradMemo.get(x)
    if (m === undefined) { m = new Map(); gradMemo.set(x, m) }
    m.set(z, out)
    return out
}

// ── Ground wear (#3941 slice 197): THE GROUND REMEMBERS ───────────────────
// VISUAL ONLY, shadeAt's own law: the sim never sees a byte of colour. A
// decade of lines leaves the park marked, and concrete records exactly one
// thing — WHERE THE LINES RAN. Two pure fields the park mesh's vertex colours
// read at build time:
//   pack  — packed concrete along the ride corridors: darker, faintly cooler.
//           The corridors are polylines through the park's OWN landmark
//           constants (the word's five houses, the gap lip→landing run, the
//           drop-in run, the pipe run-out and floor, the spot line) — the same
//           geography the physics and the proof bot ride, so the paint can
//           never drift from the surface it describes.
//   stain — damp pools in the flats: slope-gated deterministic noise patches.
//           Water and dirt collect where water would; crowns (convex curvature,
//           shadeAt > 1) and steep faces stay clean.
// Both are strictly darkening: the renderer multiplies channels down, never
// up, so worn is never brighter than clean (grindcheck pins it).
const WEAR_LINES = [
    // the gap line: lip → landing → the A house
    { id: 'gapline', w: 1.6, pts: [[4, 3.2], [5, 12], [5, 13]] },
    // the drop-in run: crest → the S house → plaza → the lip
    { id: 'dropin', w: 1.8, pts: [[5.5, -29.5], [5.8, -25], [3, -14], [2, -4], [4, 3.2]] },
    // the pipe run-out: plaza rail's far end → the E house → the pipe mouth
    { id: 'pipeline', w: 1.5, pts: [[-4, 2], [-12, -1], [-19, -5], [-25, -8]] },
    // the pipe floor: mouth → the T house
    { id: 'pipefloor', w: 1.5, pts: [[-25, -8], [-30, -6.5], [-35, -3.8]] },
    // the spot line: across the stair rail on the pad
    { id: 'spotline', w: 1.4, pts: [[15.5, -1.2], [18, -0.4], [20.4, 1.8]] },
]

// #9638 — contourAt's gate prefilters. Each group's bounding box dilated by
// its own widest fade: a point outside the dilated box sits past every one of
// that group's smoothstep tops, so every term is exactly 1.0 and the loop is
// skipped bit-identically (g × 1.0 === g). Computed once at module load from
// the same constants the loops read — initialized before the first
// module-scope parkHeight call (GAP_LIP), so contourAt never sees a TDZ.
const inBox = (x, z, b) => x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]
const dilateBoxes = (boxes, m) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const b of boxes) {
        if (b[0] < x0) x0 = b[0]
        if (b[1] > x1) x1 = b[1]
        if (b[2] < z0) z0 = b[2]
        if (b[3] > z1) z1 = b[3]
    }
    return [x0 - m, x1 + m, z0 - m, z1 + m]
}
const dilatePts = (pts, m) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const [px, pz] of pts) {
        if (px < x0) x0 = px
        if (px > x1) x1 = px
        if (pz < z0) z0 = pz
        if (pz > z1) z1 = pz
    }
    return [x0 - m, x1 + m, z0 - m, z1 + m]
}
const KEEP_BOX = dilateBoxes(CONTOUR_KEEP, 2.5)
const CRUISE_BOX = dilatePts(CONTOUR_FROZEN[0], 5.0)
const LEGS_BOX = dilateBoxes(CONTOUR_FROZEN[1], 5.0)
const TRACKS_BOX = dilateBoxes(CONTOUR_TRACKS, 2.5)
const BOTS_BOX = dilateBoxes(CONTOUR_BOTS, 2.5)
const PADS_BOX = dilatePts(CONTOUR_PADS, 4.0)
const DRESS_BOX = dilatePts(CONTOUR_DRESS, 4.0)
// each wear line with its own dilated bbox (the fade tops differ per width)
const WEAR_GATES = WEAR_LINES.map((L) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const [px, pz] of L.pts) {
        if (px < x0) x0 = px
        if (px > x1) x1 = px
        if (pz < z0) z0 = pz
        if (pz > z1) z1 = pz
    }
    const m = L.w + 4.5
    return [L, [x0 - m, x1 + m, z0 - m, z1 + m]]
})

/** Deterministic integer hash → 0..1 (park.js carries no RNG; the wear must
 *  replay identically with the mesh). */
function wearHash(i, j) {
    let h = Math.imul(i ^ 0x27d4eb2d, 0x165667b1) ^ Math.imul(j ^ 0x9e3779b9, 0x85ebca77)
    h = (h ^ (h >>> 15)) >>> 0
    return (h % 100000) / 100000
}

/** Bilinear-smoothed value noise over 4 m cells — the stain patches' grain. */
function wearNoise(x, z) {
    const s = 4
    const xi = Math.floor(x / s), zi = Math.floor(z / s)
    const fx = x / s - xi, fz = z / s - zi
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz)
    const a = wearHash(xi, zi), b = wearHash(xi + 1, zi)
    const c = wearHash(xi, zi + 1), d = wearHash(xi + 1, zi + 1)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/** Distance from (x,z) to a polyline's nearest segment, in metres. */
function lineDist(pts, x, z) {
    let best = Infinity
    for (let k = 0; k < pts.length - 1; k++) {
        const [ax, az] = pts[k], [bx, bz] = pts[k + 1]
        const dx = bx - ax, dz = bz - az
        const L2 = dx * dx + dz * dz
        let t = L2 > 0 ? ((x - ax) * dx + (z - az) * dz) / L2 : 0
        t = Math.max(0, Math.min(1, t))
        const px = ax + dx * t - x, pz = az + dz * t - z
        const d = px * px + pz * pz
        if (d < best) best = d
    }
    return Math.sqrt(best)
}

/** { pack, stain } both 0..1 — pure, deterministic, junk answers zero. */
export function groundWear(x, z, y) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(y)) return { pack: 0, stain: 0 }
    let pack = 0
    for (const L of WEAR_LINES) {
        const d = lineDist(L.pts, x, z)
        const k = 1 - ss(L.w * 0.45, L.w, d)
        if (k > pack) pack = k
    }
    const g = gradAt(x, z)
    const slope = Math.hypot(g.gx, g.gz)
    const flat = 1 - Math.min(1, slope / 0.22)
    const crown = Math.max(0, Math.min(1, (shadeAt(x, z) - 1) / 0.06))
    const stain = ss(0.62, 0.85, wearNoise(x, z)) * flat * (1 - crown)
    return { pack, stain }
}

// ── Grindable lines ──────────────────────────────────────────────────────
// The plaza's steel — indices 0..10 ride untouched under every rail the
// city appended after it (#8761: the latch world is the whole city; the
// composition `RAILS = plaza + districts` lives after the district arrays,
// below).
const PLAZA_RAILS = [
    { id: 'deckedge', ax: -8, ay: DECK_Y + 0.7, az: -29.5, bx: 20, by: DECK_Y + 0.7, bz: -29.5, kind: 'coping' },
    { id: 'dropin', ax: 11, ay: DECK_Y + 0.72, az: -29, bx: 11, by: 0.72, bz: -17.5, kind: 'rail' },
    { id: 'plaza', ax: -14, ay: 0.72, az: -6, bx: -4, by: 0.72, bz: 2, kind: 'rail' },
    { id: 'pipe-near', ax: -25, ay: 0.06, az: -20, bx: -25, by: 0.06, bz: 8, kind: 'coping' },
    { id: 'pipe-far', ax: -45, ay: 0.06, az: -20, bx: -45, by: 0.06, bz: 8, kind: 'coping' },
    { id: 'roof', ax: -26, ay: ROOF_Y + 0.7, az: 14.3, bx: -10, by: ROOF_Y + 0.7, bz: 14.3, kind: 'coping' },
    // THE SPOT (#3941 slice 21) — appended last so every stored grind.ri in
    // replay logs and waiting lines keeps pointing at the same rail. The
    // `spot` flag marks the two rails the SPOT LINE sentence gates on.
    // Heights are set by the latch law, not by aesthetics: tryLatch catches
    // near the ollie's apex (vy ≤ 0.6, |dy| ≤ 0.52 — #8648 A widened from
    // 0.42 so the faster momentum pop lands inside the window), so a rail
    // sits below the apex a roll throws — the plaza rail's own geometry.
    // `stair` runs diagonally across the pad below the stairs (the plaza
    // entry, mirrored); `ledge` grinds the stair-top lip 0.65 above the deck
    // (flagged `lip` — it catches a rider rolling the ledge deck, #3941 slice 28).
    { id: 'stair', ax: 14.8, ay: 0.72, az: -0.6, bx: 20.4, by: 0.72, bz: 1.8, kind: 'rail', spot: true },
    // #3941 slice 142 — `deck` names the concrete lip: a boardslide here
    // drags trucks on stone, not chrome, and pays STEEL_DECK at the bite.
    { id: 'ledge', ax: 15.7, ay: LEDGE_Y + 0.65, az: -5.5, bx: 20.8, by: LEDGE_Y + 0.65, bz: -5.5, kind: 'rail', spot: true, lip: true, deck: true },
    // #3941 RAIL LINE (Jon's steer: "lines that link rails together") — THE
    // LINK: the ledge's own line runs on east as a bare handrail at deck
    // height (LEDGE_Y), so popping the ledge's east end catches the whole pop
    // arc (grind cooldown 0.4 s + the fall through the ±0.42 m latch window
    // spans 4–10 m/s of ledge exit speed). Steel to steel: ledge → link is
    // the park's first true RAIL LINE, and the link's own end pop lands the
    // rider back on the pad — the line ends where the sentence does. Appended
    // LAST so every old grind.ri index (stair 6, ledge 7) rides untouched.
    { id: 'link', ax: 21.2, ay: LEDGE_Y, az: -5.5, bx: 27.0, by: LEDGE_Y, bz: -5.5, kind: 'rail' },
    // #3941 THE LONG LINE (Jon's steer #6841: "lines that link rails
    // together, reasons to seek the next one") — THE RIM: the link's own
    // sentence continues east as a bare handrail on the apron bank at the
    // bowl's rim. The link's end pop (vy 1.2, the 0.4 s cooldown, the ±0.42 m
    // latch window) descends through it at 4–8 m/s of exit speed — the same
    // arc law that made ledge → link work, measured against the real arc. The
    // third steel pays TRIPLE LINE through the existing economy (no new sim
    // byte: the line rides lastRail/lastRailT/railLineN as shipped), and the
    // rim's own end pop at x 30.6 drops the rider off the steel and INTO the
    // 5 m bowl — the line ends where the plunge begins. Fast exits (≥9 m/s)
    // overshoot the tip and skip the steel straight into the bowl: the
    // speed-read the tell system already prices, now on the line itself.
    // Appended LAST so every old grind.ri index (stair 6, ledge 7, link 8)
    // rides untouched.
    { id: 'rim', ax: 28.0, ay: 0.8, az: -5.5, bx: 30.6, by: 0.8, bz: -5.5, kind: 'rail' },
    // #8096 (squad slice 2/4, lane mini) — THE BAR FEEDS THE METER: the park's
    // first `bar` steel and its first grind-derived verb (sim.js tryLatch — every
    // bar bite deposits one EXTRA special charge, so a bar line fills the meter
    // twice as fast). A flat bar on the south pad at the plaza rail's own latch
    // height (0.72 over flat ground — the apex law the whole plaza is placed by),
    // a few metres south of the stair: roll or ollie onto it from the pad and the
    // meter starts paying itself back. Appended LAST so every stored grind.ri
    // index (stair 6, ledge 7, link 8, rim 9) rides untouched.
    { id: 'bar', ax: 13, ay: 0.72, az: 5.5, bx: 19, by: 0.72, bz: 5.5, kind: 'bar' },
]

// #11390 (squad slice — RAILS AND GRINDING): THE STAIR LINE — the park's
// first steel that follows a stair line DOWN. A handrail on the SPOT's east
// edge riding the stair pitch: from the pitch's own height at the second
// tread (LEDGE_Y·½ + 0.72 — the lip-to-foot line's read 1.5 m down) to the
// pad (0.72 at footZ, the plaza's own latch height, at the pad's north
// edge). The clip's signature move needs this steel — a
// noseslide/tailslide/bluntslide DOWN the stairs with the board's contact
// visible the whole way (rail-grinds.png); the grade rides the sim's own
// law (the grind branch's (by-ay)/L accel is the descent, railAt places the
// rider on the line, and the slide family names its pose at the bite — no
// new sim byte). THE TIP STAYS OUT OF THE LEDGE'S TRANSFER WINDOW: the
// ledge→link→rim sentence (#8842/#3941) owns the ↓ at the lip — findTransfer
// re-latches the NEAREST steel ahead inside TRANSFER_REACH, and a tip at the
// lip (0.1 m off the ledge's east end, 0.5 m WEST of the link's start, on
// the same z line) beats the link everywhere the window reaches, silently
// re-routing the city's first RAIL LINE. One tread down (z = lipZ + 1.5)
// the stair line is closer than the link only where it is already out of
// the window (≥ 2.5 m), so the ledge's chain rides byte-identical at every
// press point and the stair line is reached the pad's own way — roll or
// ollie onto its foot from the plaza flat (#8096's bar precedent), the
// foot sitting exactly where the pad begins. Plaza steel by place, appended
// LAST by index: every stored grind.ri in every district's replay logs and
// census keeps pointing at its own rail.
export const STAIRLINE_RAILS = [
    { id: 'stairline', ax: 20.7, ay: LEDGE_Y * 0.5 + 0.72, az: SPOT.lipZ + 1.5, bx: 20.7, by: 0.72, bz: SPOT.footZ, kind: 'rail' },
]

// #7816 (squad slice 3/4, lane mini) — THE EAST DISTRICT: the second park's
// own steel. The plaza is bounded to ±48; park two takes the district east of
// it (x ∈ [56, 104], z ∈ [-48, 48], same y-up law). Its ground does not exist
// yet — slice 2 (#7815, lane d) raises it — so these rails are the SPEC the
// ground is built to: every rail names the feature it rides (roof, bank, bowl,
// deck), and lane d moves ground or pushes back on #7816 before these ship as
// final. The grammar is the plaza's raised, not rewritten: the same kind and
// flag vocabulary (rail, coping, lip, deck — no new kinds, no grind-contact
// change beyond what the new rails need to latch), the same end-pop arc law
// (vy 1.2, 0.4 s cooldown, ±0.42 m latch window, 4–10 m/s exit). One geometry
// the plaza never used: ANGLED descent steel (bank-spur runs down the bank's
// own face, like dropin runs down the deck's). A separate export so every
// stored grind.ri index into RAILS rides untouched — the plaza's steel stays
// exactly as it is.
//
// THE LINK LAW (corrected same session, before ship — the air has NO steer):
// the end pop launches the rider along the rail's OWN heading in a straight
// line (the airborne branch integrates x/z at a fixed heading; only
// hold-to-spin turns it, and that is a trick), so every link is COLLINER —
// the next rail's line sits on the exit ray — and every link DROPS: the pop's
// 0.4 s cooldown plus the fall through the ±0.42 m window is the chain's
// engine (the plaza's ledge→link drops 0.65 over a 0.4 m gap and spans 4–10
// m/s of exit; a flat or side-shifted link is unbridgeable at ANY speed — the
// first design's 1.0–1.5 m z-offsets were dead links, and grindcheck's #7816
// section now solves the arc per link to prove none is).
//
// LINE A — THE DESCENT (3 steel, one ray at z = -18): the roof's edge pops
// onto the bank spur's high end (1 m gap; the spur falls 4.6 m down the
// bank's own face — the angled steel), the spur's low end pops onto the bowl
// rim (1 m gap, 0.8 m drop), and the rim's end pop drops the rider off the
// steel and INTO the bowl the rim names — the plaza's rim law, one steel
// richer. LINE B — THE DECK PAIR (2 steel, one ray at z = 20): the deck lip
// pops 1 m across and 0.65 m DOWN to the deck's far lip — the plaza's
// ledge→link drop exactly — and the pair's ends close the loop back toward
// the roof at speed. CORRECTION (same session, before ship): the deck lip
// rides BARE. The shipped law of the house counts the flags source-wide —
// exactly one lip flag and one deck flag in this file, both the plaza's
// ledge's (slice 28 and slice 142 L2 pin them) — and this slice's gate is
// every existing pin passing untouched, so the ledge's stone-drag pay
// (STEEL_DECK at the bite) waits for the slice that amends that law when
// slices 1–2 wire the district.
export const PARK2_RAILS = [
    // LINE A — THE DESCENT (collinear at z = -18)
    { id: 'roof2', ax: 60, ay: 6.7, az: -18, bx: 76, by: 6.7, bz: -18, kind: 'coping' },
    { id: 'bank-spur', ax: 77, ay: 6.2, az: -18, bx: 89, by: 1.6, bz: -18, kind: 'rail' },
    { id: 'bowl-rim', ax: 90, ay: 0.8, az: -18, bx: 98, by: 0.8, bz: -18, kind: 'coping' },
    // LINE B — THE DECK PAIR (collinear at z = 20)
    { id: 'deck-lip', ax: 62, ay: 2.35, az: 20, bx: 70, by: 2.35, bz: 20, kind: 'rail' },
    { id: 'deck-edge', ax: 71, ay: 1.7, az: 20, bx: 83, by: 1.7, bz: 20, kind: 'coping' },
    // #8096 (squad slice 2/4, lane mini) — THE BAR FEEDS THE METER, on the
    // district's own ray: LINE B grows a third steel. deck-bar runs on from
    // deck-edge's end down the district's east drop (collinear at z = 20, the
    // LINK LAW's two laws: it DROPS — 1.45 → 0.90 over 7 m, and deck-edge's end
    // pop falls 0.25 m onto its high end inside the ±0.42 m latch window, the
    // same arc family as deck-lip → deck-edge's 0.65). The ground under it is
    // the drop the steel names (1.00 at x 84 falling to 0.00 by x 92 — probed
    // against park2Height before ship), and its own end pop lands the rider on
    // the flats. The first `bar` steel of the district: same verb as the plaza's
    // (one extra special charge at the bite), appended LAST so every stored
    // grind.ri index into PARK2_RAILS rides untouched.
    { id: 'deck-bar', ax: 84, ay: 1.45, az: 20, bx: 92, by: 0.85, bz: 20, kind: 'bar' },
    // #9569 — THE EAST QUAY RAILS RIDE THE LINE: the east quay's first RAIL
    // LINE sentence, #8890's list's last unowned link, the #8974 bench
    // sentence's own shape one park further east. The quay wore no steel — no
    // East rail reaches it (LINE A rides z -18, LINE B z 20, each a district's
    // width off the strips) — so the drop-in lands the rider on the
    // LEAD-IN itself and the link catches its tip pop: two collinear steels on
    // the north strip's own axis (z -4.75), the LINK LAW's two laws — collinear
    // on the exit ray, and the catch DROPS under the lead-in's tip. The drop IS
    // the engine: the end pop's 0.4 s cooldown falls the rider 0.578 m (G is
    // 9.8·1.35, #4316) through the ±0.52 m window, so a flat link is
    // unbridgeable (measured — the same-height first design never caught at any
    // drop speed). The East mount law is the loose one (steel standing above its
    // ground, the spur's 0.7 and the bar's 0.45..0.85 sanity-pinned, never re-
    // cut), so the drop is carved in the heights over the flat court: the
    // lead-in stands 1.4 (deck-bar's own 1.45 high end's precedent), the link
    // house 0.7. The clusters ride the ground under the steel, the canal flight
    // (x 64..80) stays clear, and the rails append LAST so every stored
    // grind.ri index into PARK2_RAILS rides untouched.
    { id: 'quay-rail', ax: 81, ay: 1.4, az: -4.75, bx: 89, by: 1.4, bz: -4.75, kind: 'rail' },
    { id: 'quay-link', ax: 91, ay: 0.7, az: -4.75, bx: 101, by: 0.7, bz: -4.75, kind: 'rail' },
    // #10530 bill item 4's geometry leg — THE LINE RUNS ON WEST: quay-rail's A
    // tip was the East's one strict link-law dead end (the railnet probe's only
    // bank candidate — a drop tip facing the flat court), with the kicker
    // flank's rise beyond it. The catch is the
    // proven drop shape — house 0.7 starting 0.4 m west of the tip (the 0.4 gap
    // / 0.7 drop between ledge→link's 0.65 and spur→rim's 0.8, the same arc
    // family the link law was measured on) — and the rail runs ON: a measured
    // chord from the court's flat (the foot end caps house 0.7 exactly, the
    // ramp-handrail's own law) up over the rise (the kicker flank's band,
    // 0.0 at x 78 to 0.539 by x 76 — probed against groundHeightAt) to the
    // crest, standing at least house height everywhere (measured 0.729 min over
    // the samples) and topping out 0.741 over the plateau — the exit off the
    // crest reads as the bill's own "drop to the flat." The launch lane
    // (x 68..76) stays west of the crest end; the court's props stay clear
    // (probed — no PROP_COLLIDERS within the span). Appended LAST inside
    // PARK2_RAILS so every stored grind.ri index into the city rides untouched
    // (#8793's precedent — the seam re-pins the districts below it).
    { id: 'quay-rise', ax: 80.6, ay: 0.7, az: -4.75, bx: 76, by: 1.28, bz: -4.75, kind: 'rail' },
]

// ── PARK 2 — THE EAST DISTRICT (#7815, squad slice 2/4) ───────────────────
// The second park's GROUND: a second analytic height field with the plaza's
// own laws (ss/band blends, y up, pure module, zero randomness) and a
// character of its own — a roof deck you drop into, a poured bank the spur
// runs down, a drain bowl past the rim, and a pair of loading docks. The
// plaza's field is untouched: every plaza pin stays byte-identical, and the
// district rides its own exports (park2Height / park2GradAt / park2ShadeAt)
// so slice 1's ladder can hang a stage entry on a park key (PARK2.key)
// without a second geometry law to learn.
//
// THE SPEC IS THE STEEL (#7816): every feature is placed so the shipped
// PARK2_RAILS sit the house's 0.7 m above their ground — roof2 coping at
// 6.7 over a 6.0 deck, bank-spur at 6.2→1.6 over the bank's own 5.5→0.9
// face, bowl-rim at 0.8 over the flats ending at the bowl's west lip, the
// deck pair at 2.35/1.7 over the docks' 1.65/1.0 tops. The LINK LAW holds
// by construction: every link collinear (rails fixed at z = -18 / z = 20)
// and dropping, and the ground under each drop is the feature the steel
// names. Park district: x ∈ [56, 104], z ∈ [-48, 48] (#7816's bounds).
export const PARK2 = {
    key: 'east-district',
    name: 'THE EAST DISTRICT',
    x0: 56, x1: 104, z0: -48, z1: 48,
}

// The roof deck: a 6.0 m butte — west flank banded down to the court,
// crisp south edge at z = -18 (the coping line the roof2 steel rides),
// crisp east step 0.5 m down onto the bank's crest at x = 77, and its way
// up the district's own drop-in: a 14 m ramp on the north face (steeper
// than the plaza's 3.2 m drop-in — the district's floor is higher, and a
// hot drop-in is the character, not a bug).
export const ROOF2_Y = 6.0
export const ROOF2 = { x0: 60, x1: 77, z0: -29, z1: -18 }

// THE BANK: a poured face from the roof's east step (5.5 at x = 77) down
// to a crisp 0.9 m lip at x = 89 — LINEAR along the slope, because the spur
// rail is straight and must keep a constant bite the whole run; an S-curve
// here would sink the steel into the ground mid-span. The lip drops 0.9 m
// to the flats (the spur's end pop crosses a 1 m gap and drops 0.8 m onto
// the rim steel — #7816's own numbers). The z-ends fade over 2 m so the
// bank's flanks are rideable.
export const BANK2 = { x0: 77, x1: 89, top: 5.5, foot: 0.9, z0: -30, z1: -6 }

// THE DRAIN BOWL: the plaza's bowl law (rounded, pow(1 - r2, 0.7)),
// elliptical to fit the district — west lip at x = 98 exactly under the
// rim rail's end, so the rim's end pop drops the rider INTO the bowl the
// steel names (the plaza's rim law, one steel richer).
export const BOWL2 = { x: 101, z: -18, rx: 3, rz: 6, floor: -4.5 }

// THE DOCKS: two loading-dock tops with crisp north lips at z = 20 (the
// deck pair's steel) — the high dock 1.65 (x 60–71), stepping 0.65 m down
// at x = 71 to the low dock 1.0 (x 71–85), whose east end is a 4 m ramp
// back to the court (gradient 0.25, the ride-out the plaza's apron paid
// for). South edges fade over 2 m; the court between the docks and the
// canal is flat ground.
export const DOCK2_HI_Y = 1.65
export const DOCK2_LO_Y = 1.0
export const DOCK2 = { z0: 20, z1: 30, hiX0: 60, hiX1: 71, loX0: 71, loX1: 85 }

// THE CANAL: the district's gap — a drained trench across the park at
// z ∈ [-3.5, -0.5], 1.6 m deep, with the district's own kicker on the
// north bank (K1's law: a pow(ss, 2) wedge facing the water, launch lane
// x 68–76, west of the bank's flanks). Fly it +z like the plaza's trench.
export const CANAL2 = { z0: -3.5, z1: -0.5, depth: 1.6 }
export const KICKER2 = { x0: 66, x1: 78, z0: -7, z1: -3.5, h: 1.0 }

// #7770 — THE QUARRY: the third park, east of the district across the tram
// corridor. The district's edge (104) is the seam; the corridor itself
// (TRAM_X 109.5, #8320's line) stays flat apron so the fifth sheet's
// furniture keeps its seating — every feature lives east of x = 116. The
// quarry was terrain, not steel, until #8761 wired the city's steel:
// PARK2_RAILS shipped dormant by pin (#7816 — "the wiring rides with
// slices 1–2") and the quarry followed the same law; now PARK3_RAILS rides
// the benches' ledge line and the pit rim's lip (the house law, 0.7 m over
// their ground). Its identity is still the pit and the light (QUARRY_LOOK),
// and the card that rides it still commutes west for the crown — the
// stage-6 pattern, honestly repeated, now with steel of its own.
export const PARK3 = {
    key: 'the-quarry',
    name: 'THE QUARRY',
    x0: 104, x1: 152, z0: -48, z1: 48,
}

// THE PIT: the plaza's bowl law (rounded, pow(1 - r2, 0.7)), elliptical to
// the quarry — the district's drain bowl at 4.5 m, this one at 5.5. The rim
// IS the flow line: the rounded lip pops a rider who carries speed over it,
// and the apron west of the rim carries the kicker so the pit can be flown,
// not just ridden. No shelf, no bench: two features, honest and rideable —
// the look carries the rest.
export const BOWL3 = { x: 134, z: 0, rx: 16, rz: 30, floor: -5.5 }

// THE KICKER: K2's law (a pow(ss, 2) wedge) facing the pit (+x) from the
// apron — launch lane z −4.5..4.5 at the bowl's waist, cresting at 117.4
// just west of the rim (118 at the waist), so a rider who pops it launches
// off the apron, over the lip, and drops the far transition. The wedge's
// zero grade at the west end is the roll-on; the crest's step-off is the
// launch (K2's own character).
export const KICKER3 = { x0: 111, x1: 117.5, z0: -4.5, z1: 4.5, h: 1.1 }

// #8476 item 1 — THE BENCHES: the quarry's signature geometry, cut into the
// west strip the basin always owed. The design note's "dug coping shelf rings
// the rim" met its time box as the pit + kicker alone; #8476 names what the
// empty ground between the tram corridor and the rim is missing — benches,
// shelves, ledges to ride. Two cut terraces flank the kicker's flight lane
// (z ±8..32; the lane's ±4.5 band and the corridor's flat line stay theirs):
// a roll-on ramp on the west face, flat tops that carry a ledge line
// north-south, and a crisp east lip that pops a rider off the terrace toward
// the rim. The placement law amends by the issue's own word — features live
// east of x = 112 here, and the corridor's line (109.5), the tram's flat run
// and every field pin stay exactly what they were.
export const SHELF3 = { x0: 112, x1: 117.4, h: 0.85, z0: 8, z1: 32 }

// #8476 item 1 — THE CHUTE: the basin's debris chute, a narrow channel cut
// down the bowl's east wall — the pit's own gully, its mouth at the east lip.
// The cut is the wall's own depth above the chute floor, clamped: where the
// wall runs at or below the floor the channel merges into it, and the pit's
// floor stays the pit's deepest point. A rider commits off the lip and the
// 6 m channel funnels them down its grade into the bowl.
export const CHUTE3 = { x0: 138, floor: -4.6, cut: 0.9, hw: 3, fade: 0.7 }

// #8761 (squad slice — rails and grinding, lane d) — THE QUARRY'S STEEL: the
// benches' own ledge line and the pit rim's lip, to the house law (#7816:
// every rail sits the house's 0.7 m over the ground it caps). The benches are
// cut in BOTH terraces (#8476's `Math.abs(z)` bench) — each rail rides its
// flat top at x 114.7 (1.3 m inside the west fade, 2.7 m west of the crisp
// east lip that pops the rider toward the rim), 0.85 + 0.7 = 1.55, over
// z 11..29 / -29..-11 (the bench's flat band; the z fades at 8..10.5 /
// 29.5..32 stay bare). `lip: true` — the roll-on ramp's rider catches the
// steel from the top (the plaza ledge's own mount law: 0.7 ≤ GRIND_DY +
// LIP_DOWN). No deck flag: cut rock takes the standard pipe's toll. The pit
// rim is the waist crest — x 118, the bowl's b2 = 1 line, flat 0 apron under
// it: the flow line's own steel. A low kicker launch dips into the window
// and is caught; a speed carrier flies over it exactly as the terrain always
// did; the stall reads it through lipNear's own reach. #8974 appended the
// quarry's link rail as the fourth (bare, kind 'rail' — the #8890 lot-link's
// own vocabulary), so the benches' ledge line answers steel north of the
// bench, and #8989 appended its south sentence as the fifth — the exact
// mirror: the bench line's south tip answers steel south of the bench.
export const PARK3_RAILS = [
    { id: 'shelf-north', ax: 114.7, ay: 1.55, az: 11, bx: 114.7, by: 1.55, bz: 29, kind: 'rail', lip: true },
    { id: 'shelf-south', ax: 114.7, ay: 1.55, az: -29, bx: 114.7, by: 1.55, bz: -11, kind: 'rail', lip: true },
    { id: 'pit-rim', ax: 118, ay: 0.7, az: -5, bx: 118, by: 0.7, bz: 5, kind: 'coping' },
    // The link rail — #8974 THE QUARRY BENCHES RIDE THE LINE: the quarry's
    // first RAIL LINE link, the #8890 lot-link's own shape one park further
    // west. ONE collinear rail on the bench line's own axis (x = 114.7, the
    // shelves' ledge line), house 0.7 over the flat apron north of the bench
    // (the bench band ends at z 32; ground 0 beyond — the mount law's
    // every-sample read), the link seated z 32..37 with its foot AT the
    // fade's end: shelf-north's tip pop (z 29, y 1.55) is near-flat — the
    // feet cross the link's own level (y 0.7) at z ≈ 32.4, inside the span —
    // and the 1.5 s window carries the catch: steel left, steel caught, air
    // between. The link's tip pops the rider onto the quarry's flat north
    // apron. Appended LAST inside PARK3_RAILS: the #8761 three keep 17..19
    // byte-identical, and the districts below the seam ride the rail table's
    // own re-pin (#8793 composed the East mid-list the same way).
    { id: 'quarry-link', ax: 114.7, ay: 0.7, az: 32, bx: 114.7, by: 0.7, bz: 37, kind: 'rail' },
    // The south sentence — #8989 THE BENCH LINE'S SOUTH SENTENCE: the exact
    // mirror of the north link, one park sentence further south. ONE
    // collinear rail on the bench line's own axis (x = 114.7, the shelves'
    // ledge line), house 0.7 over the flat apron south of the bench — the
    // Math.abs(z) terrace is symmetric, measured: park3Height reads 0.850
    // across z −29..−11, fades to 0.000 by z −32, flat 0.000 from −32
    // through −37 (the north reads the identical mirror) — the link seated
    // z −32..−37 with its foot AT shelf-south's fade end ("not a metre past
    // the tip"): shelf-south's tip pop (z −29, y 1.55) is near-flat — the
    // feet cross the link's own level (y 0.7) at z ≈ −32.4, inside the
    // span — and the 1.5 s window carries the catch: steel left, steel
    // caught, air between. The link's tip pops the rider onto the quarry's
    // flat south apron. Appended LAST inside PARK3_RAILS: the quarry's five
    // keep their relative order, and the districts below the seam ride the
    // rail table's own re-pin (#8793 composed the East mid-list the same
    // way).
    { id: 'quarry-link-south', ax: 114.7, ay: 0.7, az: -32, bx: 114.7, by: 0.7, bz: -37, kind: 'rail' },
]

/** The East District's surface height at (x, z). Same laws as parkHeight,
 *  a different park: pure, deterministic, every feature blends to its
 *  neighbours or steps crisp where the steel says so. */
export function park2Height(x, z) {
    let h = 0
    // Roof deck — crisp at x = 77 (the step onto the bank's crest), west
    // flank banded; the slab runs z ∈ [-29, -18] with crisp north and
    // south edges (the drop-in lands on the north one, the coping rides
    // the south one).
    if (z >= ROOF2.z0 && z <= ROOF2.z1 && x < ROOF2.x1) {
        h += ROOF2_Y * band(x, ROOF2.x0 - 1.5, ROOF2.x0, ROOF2.x1 - 0.001, ROOF2.x1 + 0.001)
    }
    // The district's drop-in — north face: 14 m from the court (z = -43)
    // up to the slab's crisp north edge, zero grade at both ends.
    if (z > ROOF2.z0 - 14 && z < ROOF2.z0) {
        h += ROOF2_Y * ss(0, 1, (z - (ROOF2.z0 - 14)) / 14) * band(x, ROOF2.x0 + 1, ROOF2.x0 + 2.5, ROOF2.x1 - 2.5, ROOF2.x1 - 1)
    }
    // The bank — linear along the slope so the spur steel keeps its bite,
    // crisp east lip at x = 89, z-flanks faded. Mutually exclusive with
    // the roof at x = 77 (the roof's gate stops at x < 77): the step is
    // one clean drop, never a stack.
    if (x >= BANK2.x0 && x <= BANK2.x1 && z > BANK2.z0 && z < BANK2.z1) {
        const t = (x - BANK2.x0) / (BANK2.x1 - BANK2.x0)
        h += (BANK2.top - (BANK2.top - BANK2.foot) * t) * band(z, BANK2.z0, BANK2.z0 + 2, BANK2.z1 - 2, BANK2.z1)
    }
    // The drain bowl — the plaza's rounded law, elliptical to the district.
    const b2 = ((x - BOWL2.x) / BOWL2.rx) ** 2 + ((z - BOWL2.z) / BOWL2.rz) ** 2
    if (b2 < 1) h += BOWL2.floor * Math.pow(1 - b2, 0.7)
    // The docks — crisp north lips at z = 20; the high dock steps 0.65 m
    // down at x = 71 to the low dock, whose east end ramps back to court.
    if (z >= DOCK2.z0 && z < DOCK2.z1 + 2) {
        const zf = 1 - ss(DOCK2.z1, DOCK2.z1 + 2, z)
        if (x >= DOCK2.hiX0 - 1.5 && x < DOCK2.hiX1) {
            h += DOCK2_HI_Y * band(x, DOCK2.hiX0 - 1.5, DOCK2.hiX0, DOCK2.hiX1 - 0.001, DOCK2.hiX1 + 0.001) * zf
        } else if (x >= DOCK2.hiX1 && x < DOCK2.loX1 + 4) {
            h += DOCK2_LO_Y * (1 - ss(DOCK2.loX1, DOCK2.loX1 + 4, x)) * zf
        }
    }
    // The canal — the district's gap, drained flat-bottomed.
    h += -CANAL2.depth * band(x, PARK2.x0 + 2, PARK2.x0 + 5, PARK2.x1 - 5, PARK2.x1 - 2) * band(z, CANAL2.z0, CANAL2.z0 + 0.8, CANAL2.z1 - 0.8, CANAL2.z1)
    // The district's kicker — K1's law facing the canal (+z).
    if (z > KICKER2.z0 && z < KICKER2.z1 + 0.001) {
        h += KICKER2.h * Math.pow(ss(KICKER2.z0, KICKER2.z1 - 0.1, z), 2) * band(x, KICKER2.x0, KICKER2.x0 + 2, KICKER2.x1 - 2, KICKER2.x1)
    }
    return h
}

/** The district's gradient — gradAt's central-difference law on park2Height. */
export function park2GradAt(x, z) {
    const e = 0.22
    return {
        gx: (park2Height(x + e, z) - park2Height(x - e, z)) / (2 * e),
        gz: (park2Height(x, z + e) - park2Height(x, z - e)) / (2 * e),
    }
}

/** The district's baked shading — shadeAt's ring-curvature law on
 *  park2Height (VISUAL ONLY, the sim never sees it). */
export function park2ShadeAt(x, z) {
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += park2Height(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * park2Height(x, z)) / 8
    return 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
}

/** The Quarry's surface height at (x, z). Same laws as park2Height, a
 *  different park: the pit's rounded bowl and the rim kicker, everything
 *  else flat apron. Pure and deterministic like both fields. */
export function park3Height(x, z) {
    let h = 0
    // The pit — the plaza's rounded law, elliptical to the quarry. The rim
    // is the flow line: the pow curve rounds the lip so a fast rider pops
    // over it instead of catching a step.
    const b2 = ((x - BOWL3.x) / BOWL3.rx) ** 2 + ((z - BOWL3.z) / BOWL3.rz) ** 2
    if (b2 < 1) h += BOWL3.floor * Math.pow(1 - b2, 0.7)
    // The kicker — K2's law facing the pit (+x), west rim, z-flanks faded.
    if (x > KICKER3.x0 && x < KICKER3.x1 + 0.001) {
        h += KICKER3.h * Math.pow(ss(KICKER3.x0, KICKER3.x1 - 0.1, x), 2) * band(z, KICKER3.z0, KICKER3.z0 + 1.2, KICKER3.z1 - 1.2, KICKER3.z1)
    }
    // The benches — #8476: the quarry's cut terraces flanking the flight
    // lane. One mirrored band carries both: roll-on ramps at the z ends,
    // flat tops, a crisp east lip (the 0.002 m window IS the step).
    const bench = band(Math.abs(z), SHELF3.z0, SHELF3.z0 + 2.5, SHELF3.z1 - 2.5, SHELF3.z1)
    if (bench > 0) {
        h += SHELF3.h * bench * band(x, SHELF3.x0, SHELF3.x0 + 1.4, SHELF3.x1 - 0.001, SHELF3.x1 + 0.001)
    }
    // The chute — #8476: the bowl's east-wall gully. The cut is the wall's
    // own depth above the chute floor, clamped: a channel that merges into
    // the wall at both ends and never passes the pit's floor.
    if (b2 < 1 && x > CHUTE3.x0) {
        const wall = BOWL3.floor * Math.pow(1 - b2, 0.7)
        const cut = Math.min(CHUTE3.cut, Math.max(0, wall - CHUTE3.floor))
        if (cut > 0) {
            h -= cut * band(z, -CHUTE3.hw, -CHUTE3.hw + CHUTE3.fade, CHUTE3.hw - CHUTE3.fade, CHUTE3.hw)
        }
    }
    return h
}

/** The quarry's gradient — park2GradAt's central-difference law on
 *  park3Height. */
export function park3GradAt(x, z) {
    const e = 0.22
    return {
        gx: (park3Height(x + e, z) - park3Height(x - e, z)) / (2 * e),
        gz: (park3Height(x, z + e) - park3Height(x, z - e)) / (2 * e),
    }
}

/** The quarry's baked shading — park2ShadeAt's ring-curvature law on
 *  park3Height (VISUAL ONLY, the sim never sees it). */
export function park3ShadeAt(x, z) {
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += park3Height(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * park3Height(x, z)) / 8
    return 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
}

// #8727 — THE COMMONS: the fourth park, east of the quarry. The quarry's
// edge (152) is the seam; its features end at 150 (the pit's east lip), so
// the seam column pours flat 0 and the districts are continuous by
// construction — the same law #7770 rode. The commons is the city's green
// edge: a lawn where the other three parks pour concrete, a sunken garden
// whose rim IS the flow line, a rounded berm the seat's roll crests, a
// kicker that launches over the garden's west lip, and a poured granite
// esplanade step along the south edge. Like the quarry its steel was filed
// later (#8761 wired the city's rails): PARK4_RAILS now rides the
// esplanade's ledge line and the garden rim's lip — the house law, 0.7 m
// over their ground — and the card that rides it still commutes west for
// the crown: the stage-6/#7770 pattern, honestly repeated, with stone of
// its own. The kit and the people (ambience.js COMMONS_KIT/COMMONS_WALKERS)
// carry the rest.
export const PARK4 = {
    key: 'the-commons',
    name: 'THE COMMONS',
    x0: 152, x1: 196, z0: -48, z1: 48,
}

// THE GARDEN: the plaza's bowl law (rounded, pow(1 - r2, 0.7)), elliptical
// to the commons and SHALLOW (1.3 m — a sunken bed, not a pit): the rim is
// the flow line, the reverts and the flow close on its transitions, and the
// floor's cool darken is the y law's own (every bowl in the world ages the
// same way). Dry ground — the water/ripple law is the plaza's (honest gap).
export const GARDEN4 = { x: 180, z: 8, rx: 11, rz: 14, floor: -1.3 }

// THE BERM: the inverse of the bowl law — a rounded crown 2.3 m up on the
// west lawn. The seat's south roll crests it and the south face drops the
// rider back to the flat between berm and garden: the commons' first
// rise-and-fall, and the flow's warm-up before the garden's rims.
export const BERM4 = { x: 163, z: -22, rx: 9, rz: 10, h: 2.3 }

// THE CROWN ROLLERS (#11330 — the commons' line): three pumpable rollers on
// the seat's OWN axis (x 158), the berm's north fall handing the rider
// straight into the first. The same rounded law (pow(1 - r2, 0.7)) at the
// line's scale — 0.75 m up, 10.4 m long each, crests kissing at z 1.25 and
// 11.75 — so a cruise rider at 6.5 m/s carries the grade and rolls the
// crests, the dip between two the pump rhythm: a chain, not three hops (the
// crests' zero grade at the apex gives no launch — the chain's air is the
// esplanade's own south lip at the line's end, measured at tick 767). The
// berm's rise-and-fall stops being a warm-up and becomes the head of a
// chain: seat → berm → rollers → the esplanade's step, one line from the
// drop-in to the district's steel. The chain rides WEST of the kicker's lane
// (x 163) and the garden's bowl (x 169 at the waist) by 2.4 m and 8.4 m —
// the kicker and the rim are the line's own detours east, never obstacles on
// it. Measured: the frozen v5 pad (the commons run's own) carries all three
// crests at seed 7 without a stall (min v 5.95 over the chain), and the run's
// mark window (markFrom 340, unchanged) now seats its frames ON the chain
// itself — seven of twelve frames ride the rollers, the window closes on the
// esplanade lip's air (launch 767, land 791) over the stream's frozen 60-tick
// cruise tail (v5c).
export const ROLLERS4 = [
    { x: 158, z: -4, rx: 2.6, rz: 5.2, h: 0.75 },
    { x: 158, z: 6.5, rx: 2.6, rz: 5.2, h: 0.75 },
    { x: 158, z: 17, rx: 2.6, rz: 5.2, h: 0.75 },
]

// THE KICKER: K3's law (a pow(ss, 2) wedge) facing the garden (+x) from the
// west lawn — launch lane z 4..12 at the garden's waist, cresting at 168.8
// a breath west of the rim (169 at the waist), so a rider who pops it
// launches off the lawn, over the lip, and drops the far transition. The
// wedge's zero grade at the west end is the roll-on; the crest's step-off
// is the launch (K3's own character).
export const KICKER4 = { x0: 163, x1: 168.8, z0: 4, z1: 12, h: 1.15 }

// THE ESPLANADE STEP: poured granite along the south edge — a graded north
// face (the roll-up from the lawn), a flat 0.9 m top, and a crisp south
// face (the 0.25 m drop the esplanade answers with). A ledge line, a pop
// lip and a manual rail-free edge — the commons' own stone.
export const LEDGE4 = { x0: 154, x1: 194, z0: 40, z1: 42.5, h: 0.9 }

// #8761 (squad slice — rails and grinding, lane d) — THE COMMONS'S STEEL:
// the esplanade's own ledge line and the garden rim's lip, to the house law.
// The esplanade: poured granite, flat 0.9 top (x 156..192 inside the band
// fades, z 41.2 on the flat between the graded north face and the crisp
// south drop) — the rail rides 0.9 + 0.7 = 1.6: 36 m of ledge, the
// district's signature line. `lip + deck` like the plaza's ledge: the rider
// rolling the esplanade top catches it (0.7 ≤ GRIND_DY + LIP_DOWN), and the
// granite takes the deck steel's toll (the plaza ledge's own precedent). The
// garden rim is the west lip at the waist — x 169, the ellipse's b2 = 1 line
// at z 8, near-flat across the kicker's z 4..12 lane, lawn 0 under it: the
// flow line's steel. The low launch is caught, the speed carrier flies over
// as the terrain always did, the stall reads it. The berm stays bare — a
// rounded crown takes no straight steel honestly.
export const PARK4_RAILS = [
    { id: 'esplanade', ax: 156, ay: 1.6, az: 41.2, bx: 192, by: 1.6, bz: 41.2, kind: 'rail', lip: true, deck: true },
    { id: 'garden-rim', ax: 169, ay: 0.7, az: 5, bx: 169, by: 0.7, bz: 11, kind: 'coping' },
    // #8999 — THE COMMONS ARCADES RIDE THE LINE: the commons' first RAIL LINE
    // link, #8890's list's unowned sentence. ONE collinear rail on the
    // esplanade's own axis (z 41.2, the ledge's line), house 0.7 over the
    // flat WEST apron — the esplanade's granite fades to 0 at the band's west
    // edge (park4Height reads 0 from x 152 through 154 at z 41.2, and
    // park3Height reads 0 at the seam column 152), so the link is the
    // apron's own 2 m (x 152..154), NOT the house 5 m — a 5 m span would
    // straddle the fade and fail the mount law. The seat is the flight's own
    // answer: the rider rides the esplanade WEST (heading is its a→b axis
    // reversed), and the tip pop at the x 156 end (y 1.62, vy 1.2 — the
    // measured pop) is near-flat — the feet cross the link's own level
    // (y 0.7) at x ≈ 153, inside the span, and the 1.5 s window carries the
    // catch (measured: the catch reads 0.42 s after the pop, x ≈ 153, inside
    // RAIL_LINE_WINDOW). The rim axis is dead: the garden rim's 0.7 pop lands
    // 0.558 below at the cooldown's expiry — outside the GRIND_DY 0.52
    // window, a 0.7 rail cannot feed a 0.7 pop. The link's tip pops the rider
    // over the seam column (152 pours flat 0 both parks, measured) onto the
    // quarry's apron. Appended LAST inside PARK4_RAILS: the #8761 two keep
    // 22..23 byte-identical, and the districts below the seam ride the rail
    // table's own re-pin (#8793 composed the East mid-list the same way).
    { id: 'commons-link', ax: 152, ay: 0.7, az: 41.2, bx: 154, by: 0.7, bz: 41.2, kind: 'rail' },
]

// #8761 — TWO MORE DISTRICTS' STEEL IS LIVE: the latch world grows the
// quarry's benches and the commons' stone. One array, append-only — the
// plaza's rails keep indices 0..10 (stair 6, ledge 7, link 8, rim 9 and bar
// 10 ride under every rail appended after them, #7816's own law), then the
// quarry's three and the commons' two. groundHeightAt already dispatches per
// district, art.js draws one mesh per entry, and every steel lookup (steelOf,
// the sparks, the seat names) reads this same array — so the wiring IS the
// composition, and a district's steel lives the moment the latch loops it.
// The districts are disjoint ground (plaza west of 56, east 56..104, quarry
// 104..152, commons 152..196): no plaza line's latch order can move, and no
// recorded route ever crossed steel that did not exist on its path.
//
// THE EAST RIDES (#8793). The wiring #7816 deferred was built and measured by
// #8761 and came back red on the camera law: LINE A/B are end-to-end descent
// chains (1 m gaps), and the chase cam behind a rider on bowl-rim passed
// 0.37 m from bank-spur's descending tube — inside the shipped 0.45 m
// keep-off (CAM_RAIL_R), with 18 clamp push-outs where the hitch-cam law
// allows 2. #8793 pays the bill in the rig, not in the steel: place() now
// resolves the rail ring AT THE LANDING (the law's own number applied where
// the body lands, every axis in the column — #4369 item 7's law is "rails
// are resolved by placement, not by clamping"), and the clamp keeps the same
// push as the post-shake last word. Measured with all 22 rails composed:
// grindcamcheck ALL GREEN — 0 clamp rail-push events over 5090 ride poses,
// the ride sweep clear at min 0.45 m. The composition stays append-only:
// the plaza keeps indices 0..10 byte-where they were, the East rides at
// 11..16, the districts follow. PARK2_RAILS stays its OWN export — the sim
// never names a district array; it reads the city through this composition.
// #8820 — THE TERMINAL grows the array a fifth source: TERMINAL_RAILS (the
// mezzanine rail run + the gate line) is appended LAST so every stored
// grind.ri index into the plaza/East/quarry/commons steel rides untouched
// (the deck-bar precedent, #8096). The export sits below its fifth source.

/** The Commons' surface height at (x, z). Same laws as park3Height, a
 *  different park: the garden's shallow bowl, the berm's rounded crown, the
 *  kicker wedge and the esplanade step, everything else flat lawn. Pure and
 *  deterministic like all four fields. */
export function park4Height(x, z) {
    let h = 0
    // The garden — the plaza's rounded law, shallow and elliptical. The rim
    // is the flow line: the pow curve rounds the lip so a fast rider rides
    // the transitions instead of catching a step.
    const g2 = ((x - GARDEN4.x) / GARDEN4.rx) ** 2 + ((z - GARDEN4.z) / GARDEN4.rz) ** 2
    if (g2 < 1) h += GARDEN4.floor * Math.pow(1 - g2, 0.7)
    // The berm — the same law inverted: a crown the roll crests and the
    // south face drops off.
    const m2 = ((x - BERM4.x) / BERM4.rx) ** 2 + ((z - BERM4.z) / BERM4.rz) ** 2
    if (m2 < 1) h += BERM4.h * Math.pow(1 - m2, 0.7)
    // The crown rollers — the line's own pumps (#11330): the same rounded
    // law at the chain's scale, three of them on the seat's axis. The crests
    // are the airs, the dips between them the pump rhythm; the chain hands
    // the rider from the berm's fall to the esplanade's step without a flat
    // meter. Pure additive like the rest of the field — the kicker and the
    // garden ride their own laws 2.4 m and 8.4 m east of the chain.
    for (const r of ROLLERS4) {
        const r2 = ((x - r.x) / r.rx) ** 2 + ((z - r.z) / r.rz) ** 2
        if (r2 < 1) h += r.h * Math.pow(1 - r2, 0.7)
    }
    // The kicker — K3's law facing the garden (+x), west rim, z-flanks faded.
    if (x > KICKER4.x0 && x < KICKER4.x1 + 0.001) {
        h += KICKER4.h * Math.pow(ss(KICKER4.x0, KICKER4.x1 - 0.1, x), 2) * band(z, KICKER4.z0, KICKER4.z0 + 1.2, KICKER4.z1 - 1.2, KICKER4.z1)
    }
    // The esplanade step — graded north face, flat top, crisp south drop.
    if (x > LEDGE4.x0 && x < LEDGE4.x1) {
        const ex = band(x, LEDGE4.x0, LEDGE4.x0 + 2, LEDGE4.x1 - 2, LEDGE4.x1)
        h += LEDGE4.h * ex * (ss(LEDGE4.z0 - 2.5, LEDGE4.z0, z) * (1 - ss(LEDGE4.z1, LEDGE4.z1 + 0.25, z)))
    }
    return h
}

/** The commons' gradient — park3GradAt's central-difference law on
 *  park4Height. */
export function park4GradAt(x, z) {
    const e = 0.22
    return {
        gx: (park4Height(x + e, z) - park4Height(x - e, z)) / (2 * e),
        gz: (park4Height(x, z + e) - park4Height(x, z - e)) / (2 * e),
    }
}

/** The commons' baked shading — park3ShadeAt's ring-curvature law on
 *  park4Height (VISUAL ONLY, the sim never sees it). */
export function park4ShadeAt(x, z) {
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += park4Height(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * park4Height(x, z)) / 8
    return 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
}

// #8780 — THE LOT: the fifth park, east of the commons. The commons' edge
// (196) is the seam; its esplanade ends at 194, so the seam column pours
// flat 0 and the districts are continuous by construction — the same law
// #7770 and #8727 rode. The lot is the city's work ground: a parking
// structure mid-build, asphalt and poured concrete where the other four
// parks pour steel, dust or lawn. Its layout does NOT rhyme: the four
// landed parks organize around a CENTER (the plaza's basin, the district's
// spine, the quarry's pit, the commons' garden); the lot organizes around a
// GRID — one ramp-to-deck spine plus parallel poured pads, a line you weave
// rather than circle. When it landed (#8780) it was terrain, not steel — no
// rail id rode into RAILS (the #7816 dormancy law) — and the card that rides
// it commutes west to the plaza's steel for the crown. The kit (barriers,
// lamps, the dump's gravel) rides ambience.js as the slice's second
// increment.
//
// #8871 — THE LOT WEARS STEEL: the dormancy this header recorded is RETIRED
// for the lot. The law was "wiring rides with later slices" (#7816); this IS
// the later slice — PARK5_RAILS (the deck-edge line, the ramp handrail and
// the foundation beam) rides into RAILS appended LAST, the lot's card keeps
// its own objectives (the crown still commutes west to the plaza's steel),
// and the stream law proves the park's line rides its own steel end to end.
export const PARK5 = {
    key: 'the-lot',
    name: 'THE LOT',
    x0: 196, x1: 240, z0: -48, z1: 48,
}

// THE RAMP: the parking structure's climb — a smoothstep lane from the north
// apron up to the deck's crest, x-flanks faded 1 m (K3's band law). The
// foot's zero grade is the roll-on; the crest's zero grade hands the rider
// to the deck without a step.
export const RAMP5 = { x0: 216, x1: 224, z0: -40, z1: -26, h: 2.0 }

// THE DECK: the plateau the ramp crowns — flat top, 1 m poured faces west
// and east, the SOUTH pour IS the drop-off line (2.0 m over 1.8 m of grade:
// steep, crisp at the lip, rideable at speed), and the shoulders' north
// faces are crisp 2 m walls — the deck's hazard, not its line.
export const DECK5 = { x0: 214, x1: 232, z0: -26, z1: -16, h: 2.0, pour: 1.8 }

// THE MOUND: the gravel dump — the crown LEANS: the north roll-on is gentle
// (rzN), the south face is the angle of repose (rzS, ~2.3x steeper), so the
// crest spits the rider south onto the footing field. The dump's own law —
// the berm and the garden are symmetric crowns; this one is not.
export const MOUND5 = { x: 223, z: -6, rx: 6, rzN: 7, rzS: 3, h: 1.5 }

// THE FOOTINGS: five poured pads staggered across the lot's middle — a
// weaving line of 3.5 m tops with 0.3 m graded rolls: pop lips and manual
// pads between them, the lot's grid made rideable.
export const FOOTINGS5 = [
    { x: 203, z: 4 }, { x: 207, z: 10 }, { x: 211, z: 4 }, { x: 215, z: 10 }, { x: 219, z: 4 },
]
export const FOOTING5_H = 0.55

// THE PAD: the sunken foundation — a RECTANGULAR depression (the world's
// only one; every other bowl is elliptical), 0.55 m down with 0.6 m poured
// rims on all four sides: rideable in and out at speed, a drained
// foundation the lot's own stone.
export const PAD5 = { x0: 226, x1: 239, z0: 20, z1: 38, floor: -0.55 }

// THE CURB: the street curb along the south edge — a graded north face
// (the roll-up from the lot), a flat 0.45 m top and a crisp south drop
// (LEDGE4's law, the lot's own concrete): a manual line at the lot's edge.
export const CURB5 = { x0: 198, x1: 236, z0: 44, z1: 45.5, h: 0.45 }

// THE LOT'S STEEL (#8871 — goal #7803 item 2, the fifth park's own rails).
// Construction steel, not park furniture: every rail original and generated
// in code (docs/ART.md), squared to the lot's grid. Appended LAST into
// RAILS so every stored grind.ri index into the plaza/East/quarry/commons/
// terminal steel rides untouched (the TERMINAL_RAILS precedent #8820, the
// deck-bar law #8096). All four ride bare (#8890 appended the lot's link
// rail as the fourth) — kind 'rail', no lip/deck/spot flags, the terminal's
// own vocabulary — and the #7816 dormancy law is RETIRED for the lot (this
// IS the later slice the law waited for).
export const PARK5_RAILS = [
    // The deck-edge line — the house law 0.7 over DECK5's crisp south pour
    // lip (the deck top 2.0 + 0.7 = 2.7, at z = DECK5.z1 = -16: the
    // drop-off line's own edge), inset 1 m from the deck's x-ends (the
    // mezz-rail precedent, #8820). The 0.7 mount stands above the non-lip
    // auto-latch window exactly like the mezz-rail and the gate-line — the
    // rider ollies onto it from the deck, and the pour below stays the
    // drop-off line it always was.
    { id: 'deck-line', ax: 215, ay: 2.7, az: -16, bx: 231, by: 2.7, bz: -16, kind: 'rail' },
    // The ramp handrail — construction steel flanking RAMP5's climb lane at
    // x = 215.5, inside the lane's west x-flank band [215, 216] and clear of
    // the smoothstep (the band fades the lane to half height there, so the
    // rail never rides the surface the board rolls on). A straight chord
    // from the foot (z = -40, house 0.7 over the apron flat) to the crest
    // (z = -26, house 0.7 over the deck's crest plane): it stands at least
    // house height above its ground everywhere (the chord's minimum IS 0.7,
    // at the foot; over the faded flank it stands higher), auto-catches a
    // rider rolling the lane's west edge in the crest's last metres (the
    // chord closes on the flank's smoothstep up there, inside the dy
    // window), and is ollie steel elsewhere on the climb.
    { id: 'ramp-handrail', ax: 215.5, ay: 0.7, az: -40, bx: 215.5, by: 2.7, bz: -26, kind: 'rail' },
    // The foundation beam — steel across PAD5's drained floor at the pad's
    // center line (x = 232.5), inset 1 m from the mouth (z 21..37), house
    // 0.7 over the sunken floor (-0.55 + 0.7 = 0.15): grindable in and out
    // at speed — pop the north rim, drop onto the beam, ride south, pop the
    // south rim — the poured rims staying pop lips. The world's only
    // sunken-bed steel: its legs stand on the pad floor (art.js's
    // ground-aware leg base) and its trail ribbon is skipped (the #5655
    // parkHeight plane would float above the drained floor).
    { id: 'foundation-beam', ax: 232.5, ay: 0.15, az: 21, bx: 232.5, by: 0.15, bz: 37, kind: 'rail' },
    // The link rail — #8890 THE RAIL LINE SPREADS, the lot's first RAIL
    // LINE link: one collinear east-west rail at the deck-line's own
    // z (-16), house 0.7 over the flat asphalt east of the deck (the
    // pour's east face fades out at x 233; the link stands a metre beyond
    // it, x 234..239). The deck-line's tip pop carries the rider down onto
    // it inside the latch window — steel left, steel caught, air between,
    // the #3941 link law's own read at the park's cruise floor — and the
    // link's tip pops the rider across the seam column (240 pours flat 0,
    // #8820's law) onto the terminal's concourse floor. Appended LAST
    // inside PARK5_RAILS: the #8871 three keep 24..26 byte-identical.
    { id: 'lot-link', ax: 234, ay: 0.7, az: -16, bx: 239, by: 0.7, bz: -16, kind: 'rail' },
]

/** The lot's surface height at (x, z). The same helper laws (ss/band), a
 *  different park: the ramp's climb, the deck's plateau and south pour, the
 *  leaning dump, the footing grid, the rectangular pad and the street curb,
 *  everything else flat asphalt. Pure and deterministic like all five
 *  fields. */
export function park5Height(x, z) {
    let h = 0
    // The ramp — the structure's climb: a smoothstep lane with faded flanks.
    if (z > RAMP5.z0 && z <= RAMP5.z1 + 0.001) {
        h += RAMP5.h * ss(RAMP5.z0, RAMP5.z1, z) * band(x, RAMP5.x0 - 1, RAMP5.x0, RAMP5.x1, RAMP5.x1 + 1)
    }
    // The deck — the plateau: flat top, poured west/east faces, the south
    // pour the drop-off line, crisp north shoulders. max() against the ramp:
    // the two meet at the crest column and never stack.
    if (x > DECK5.x0 - 1 && x < DECK5.x1 + 1 && z > DECK5.z0 && z < DECK5.z1 + DECK5.pour + 0.001) {
        const deck = DECK5.h * band(x, DECK5.x0 - 1, DECK5.x0, DECK5.x1, DECK5.x1 + 1) *
            (z <= DECK5.z1 ? 1 : 1 - ss(DECK5.z1, DECK5.z1 + DECK5.pour, z))
        h = Math.max(h, deck)
    }
    // The mound — the leaning dump: the same rounded crown law, but the
    // south ellipse is tighter, so the angle of repose IS the south face.
    const rzM = z < MOUND5.z ? MOUND5.rzN : MOUND5.rzS
    const m2 = ((x - MOUND5.x) / MOUND5.rx) ** 2 + ((z - MOUND5.z) / rzM) ** 2
    if (m2 < 1) h += MOUND5.h * Math.pow(1 - m2, 0.7)
    // The footings — the grid's poured pads: banded boxes, graded rolls.
    for (const f of FOOTINGS5) {
        h += FOOTING5_H * band(x, f.x - 2.05, f.x - 1.75, f.x + 1.75, f.x + 2.05) *
            band(z, f.z - 2.05, f.z - 1.75, f.z + 1.75, f.z + 2.05)
    }
    // The pad — the rectangular foundation: flat floor inside the mouth,
    // poured rims rising 0.6 m outside it on all four sides.
    if (x > PAD5.x0 - 0.6 && x < PAD5.x1 + 0.6 && z > PAD5.z0 - 0.6 && z < PAD5.z1 + 0.6) {
        const inner = band(x, PAD5.x0 - 0.6, PAD5.x0, PAD5.x1, PAD5.x1 + 0.6) *
            band(z, PAD5.z0 - 0.6, PAD5.z0, PAD5.z1, PAD5.z1 + 0.6)
        h += PAD5.floor * inner
    }
    // The curb — LEDGE4's law on the lot's own concrete: graded north
    // face, flat top, crisp south drop.
    if (x > CURB5.x0 && x < CURB5.x1) {
        const cx = band(x, CURB5.x0 - 0.8, CURB5.x0, CURB5.x1, CURB5.x1 + 0.8)
        const cz = ss(CURB5.z0 - 2, CURB5.z0, z) * (1 - ss(CURB5.z1, CURB5.z1 + 0.2, z))
        h += CURB5.h * cx * cz
    }
    return h
}

/** The lot's gradient — park4GradAt's central-difference law on
 *  park5Height. */
export function park5GradAt(x, z) {
    const e = 0.22
    return {
        gx: (park5Height(x + e, z) - park5Height(x - e, z)) / (2 * e),
        gz: (park5Height(x, z + e) - park5Height(x, z - e)) / (2 * e),
    }
}

/** The lot's baked shading — park4ShadeAt's ring-curvature law on
 *  park5Height (VISUAL ONLY, the sim never sees it). */
export function park5ShadeAt(x, z) {
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += park5Height(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * park5Height(x, z)) / 8
    return 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
}

// #8820 — THE TERMINAL: the sixth park, east of the lot. The lot's edge
// (240) is the seam; its curb ends at 236, so the seam column pours flat 0
// and the districts are continuous by construction — the same law #7770,
// #8727 and #8780 rode. The terminal is the city's transit hall: the first
// park with a ROOF (the sky stops being the ceiling), and the first park
// whose line is ARCHITECTURE — one continuous line THROUGH a building:
// the mezzanine above the ticket hall, the hall's furniture floor, the
// broken office-window the line passes through, the departures concourse
// beyond. Like the lot it organizes around a line you ride rather than a
// center you circle; unlike every prior park it is INDOOR — the roof, the
// trusses and the skylight shafts ride ambience.js as the slice's second
// increment (the kit law #8780 set). The steel is the terminal's own
// furniture (TERMINAL_RAILS, appended last so every stored grind.ri index
// rides untouched): the mezzanine rail run and the gate line — the
// ledge-to-ledge read, terminal furniture that exists nowhere else.
export const PARK6 = {
    key: 'the-terminal',
    name: 'THE TERMINAL',
    x0: 240, x1: 288, z0: -48, z1: 48,
}

// THE MEZZANINE: the hall's upper gallery — a 2.2 m plateau along the park's
// north strip, the card's drop-in seat on its slab. Its WEST face is the
// climb (a smoothstep lane, K3's band law — the foot's zero grade is the
// roll-on, the crest's zero grade hands the rider to the slab); its SOUTH
// edge at z = -14 is crisp — the 2.2 m pour the hot drop-in pops, and the
// mezzanine rail run rides 0.7 over that edge (the house law).
export const MEZZ6 = { x0: 250, x1: 266, z0: -22, z1: -14, h: 2.2 }
export const RAMP6 = { x0: 246, x1: 250, z0: -22, z1: -14, h: 2.2 }

// THE WALL: the hall's east wall — a 3.0 m ridge across the park at
// x 266..268, the roof's own bearing wall in the field. THE WINDOW: the
// broken office-window opening — a 6 m notch (z -3..3) where the wall is
// broken down to a 0.5 m sill: the line PASSES THROUGH it (the structural
// set piece), the sill a pop lip on the way; the hall-side kicker (K2's
// law, pow(ss, 2) wedge facing +x) launches the flight over the sill.
export const WALL6 = { x0: 266, x1: 268, z0: -24, z1: 24, h: 3.0 }
export const WINDOW6 = { z0: -3, z1: 3, sill: 0.5 }
export const KICKER6 = { x0: 262, x1: 266, z0: -3, z1: 3, h: 1.0 }

// THE SHAFT: the skylight shaft's pool — a leaning crown (MOUND5's law:
// the north roll-on gentle, the south face the angle of repose) under the
// skylight, the concourse's own launch: the crest spits the rider south
// across the departures floor, air over the shaft's light.
export const MOUND6 = { x: 276, z: -2, rx: 5, rzN: 7, rzS: 3, h: 1.8 }

// THE DESKS: the departure gates — three low desk ledges staggered across
// the concourse (FOOTINGS5's banded law at gate height): the manual line
// between them, the concourse's grid made rideable.
export const DESKS6 = [
    { x: 272, z: 8 }, { x: 278, z: 14 }, { x: 282, z: 6 },
]
export const DESK6_H = 0.55

// THE TERMINAL'S STEEL: furniture that exists nowhere else. The mezzanine
// rail run (2.9 = the slab's 2.2 + the house 0.7, along the crisp south
// edge at z = -14 — the line's first beat, the drop-in's own steel) and
// the gate line (0.7 over the concourse flats at z = 10 — the ledge-to-
// ledge read). Appended LAST: every stored grind.ri index rides untouched
// (the deck-bar precedent, #8096).
export const TERMINAL_RAILS = [
    { id: 'mezz-rail', ax: 251, ay: 2.9, az: -14, bx: 265, by: 2.9, bz: -14, kind: 'rail' },
    { id: 'gate-line', ax: 272, ay: 0.7, az: 10, bx: 284, by: 0.7, bz: 10, kind: 'rail' },
    // #9052 — THE TERMINAL PLATFORMS RIDE THE LINE: the terminal's first
    // RAIL LINE link, #8890's list's LAST unowned sentence. ONE collinear
    // rail on the mezzanine run's own axis (z -14, the slab's south edge
    // line), house 0.7 over the flat WEST approach — the ramp's west face
    // is the climb and its foot stands at x 246 (park6Height reads 0.000
    // at 246.0 and 0.095 at 246.5, the smoothstep's own toe), so the link
    // is the approach's own 3 m (x 243.2..246.2): its foot (the a end,
    // east) stands at the ramp's toe where the ground still reads 0.001 at
    // the mount law's first sample (t 0.05 → x 246.05), and the span
    // never straddles the climb. The seat is the flight's own answer: the
    // rider rides the mezzanine run WEST (heading is its a→b axis
    // reversed, toward the x 251 tip — the #8999 mirror's own law), and
    // the tip pop (y 2.92, vy 1.2 — the measured pop) clears the ramp's
    // crest by 0.75 and the drive's own latch takes him 0.65 s after the
    // pop at x 246.09 — 0.11 west of the foot, inside the span (the
    // ballistic feet-cross of the link's level, y 0.7, at x ≈ 245.8 —
    // 0.37 west of the foot, the #8974 foot law's own 0.4 — is the same
    // flight a tick later) — and the 1.5 s window carries the catch with
    // room (measured, inside RAIL_LINE_WINDOW). The east tip is dead: the pop at the x 265 end
    // meets the bearing wall's full-height face (WALL6, 3.0 at z -14) a
    // metre out — a tumble, measured. The gate line's east tip is dead
    // too: its pop's run-out crosses the world's east bound (288). The
    // link's tip pops the rider across the seam column (240 pours flat 0,
    // #8820's law — the #8999 seam's own outcome) and the run-out reads at
    // rest on the flat. Appended LAST inside TERMINAL_RAILS: the #8820
    // two keep 25..26 byte-identical, and the lot's four ride the rail
    // table's own re-pin below (#8793's precedent).
    { id: 'terminal-link', ax: 246.2, ay: 0.7, az: -14, bx: 243.2, by: 0.7, bz: -14, kind: 'rail' },
]

// #8858 — THE YARDS: the seventh park, east of the terminal. The terminal's
// edge (288) is the seam; its desks and shaft crown end by 284, so the seam
// column pours flat 0 and the parks are continuous by construction — the
// same law #7770, #8727, #8780 and #8820 rode. The yards is where the city's
// freight LEAVES the transit hall: ballast, container stacks and one gantry
// the line climbs. Unlike every prior park its line is a CLIMB, not a
// corridor: the container-maze floor (stacks as walls the line weaves) →
// the gantry's climb → the crossbeam ride (the high steel that looks down on
// the whole yard — the new vantage no park has) → the ballast run-out down
// the worn rail-head. One continuous line, rideable start to finish without
// dismounting (the college sheet's combo-climbing signature, built as an
// original). The steel is the yards' own (YARDS_RAILS, appended LAST so
// every stored grind.ri index rides untouched): the gantry beam and the worn
// yard-track — furniture that exists nowhere else.
export const PARK7 = {
    key: 'the-yards',
    name: 'THE YARDS',
    x0: 288, x1: 336, z0: -48, z1: 48,
}

// THE STACKS: the container maze — freight boxes as walls. Row A (x 290..295)
// and row B (x 299..304) stagger down the park's west half; the 4 m corridor
// between the rows (x 295..299, banded to ~2.8 m of flat floor) is the line's
// weaving lane, the z gaps its cross lanes. The tops are the ledges the line
// pops onto (the lot's footing law: banded boxes, crisp edges); A1 is the
// seat stack — the card's hot drop-in lands on its top and pops its crisp
// south edge into the maze.
export const STACKS7 = [
    { x0: 290, x1: 295, z0: -40, z1: -34, h: 5.2 },   // A1 — the seat stack
    { x0: 290, x1: 295, z0: -30, z1: -24, h: 2.6 },   // A2
    { x0: 299, x1: 304, z0: -32, z1: -26, h: 5.2 },   // B2
    { x0: 290, x1: 295, z0: -20, z1: -14, h: 5.2 },   // A3
    { x0: 299, x1: 304, z0: -22, z1: -16, h: 2.6 },   // B3
    { x0: 290, x1: 295, z0: -10, z1: -4, h: 2.6 },    // A4
    { x0: 299, x1: 304, z0: -12, z1: -6, h: 5.2 },    // B4
    { x0: 290, x1: 295, z0: 0, z1: 6, h: 5.2 },       // A5
    { x0: 299, x1: 304, z0: 2, z1: 8, h: 2.6 },       // B5
    { x0: 290, x1: 295, z0: 10, z1: 16, h: 2.6 },     // A6
    { x0: 299, x1: 304, z0: 12, z1: 18, h: 5.2 },     // B6
]

// THE CLIMB + THE PLATFORM: the gantry's south leg. RAMP7 is RAMP6's
// smoothstep law facing +x off the maze floor (the foot's zero grade the
// roll-on, the crest's zero grade the hand-off) — 5.6 m over an 8 m run,
// the dump's own proportion, so the climb rides like a grade and not a wall;
// PLAT7 is the leg's base — the beam's mount deck at gantry height, its flat
// top the ledge the beam rail rides 0.7 over (the house law, the gate-line's
// own read).
export const RAMP7 = { x0: 300, x1: 308, z0: 20, z1: 26, h: 5.6 }
export const PLAT7 = { x0: 308, x1: 316, z0: 18, z1: 26, h: 5.6 }

// THE NORTH LEG + THE DUMP: the beam's far bearing, and the way down. The
// leg's top (5.6) is the pop-off deck at the beam's north end; RAMP7N is the
// leg's east face poured down to the ballast — the crest's zero grade the
// roll-off, the foot's zero grade the run-out's roll-on (the smoothstep
// inverted, the dump law's own read). The leg and the dump's north band runs
// to z -31, not -26: the tip exit (vy 1.2, sim.js) lands the rider ~3.6 m
// north of the beam's end at cruise, and the pop-off's east turn reads TURN
// 2.35 rad/s — ~0.65 s of deck at 7.1 m/s. A -26 edge gave the landing 0.3 m
// (0.04 s): the rider rolled off the cliff before the turn. The -31 band is
// the measured runway (probe: the pour rides, 7.9 -> 11.8 m/s down the face).
// The foot re-cut 322 → 326 (#8858 re-measure, 2026-12-20): main's post-base
// sim.js (the #9011-era wall-body/landing law among five commits) launched the
// rider off the old 8 m face at (319.3, y 1.97) — airborne over the roll-on's
// foot band, the press could never fire and the STREAM row went red on
// trajectory drift, not on the steel. The 11 m run keeps the grounded follow
// attached through the band: the rider rolls out at (320.97, -25.63) heading
// 0.23 and the #8932 roll-on stands exactly as Jon answered it — five seeds
// (7/13/29/44/61, byte-identical): press t 21.10 v 10.77 → catch x 332.8 at
// t 22.23, tip pop, run-out at 22.7, no tumble (grindcheck ALL GREEN 1574/0).
export const LEG7N = { x0: 310, x1: 314, z0: -31, z1: -20, h: 5.6 }
export const RAMP7N = { x0: 314, x1: 326, z0: -31, z1: -20, h: 5.6 }

// THE YARDS' STEEL: freight furniture that exists nowhere else. The gantry
// beam (6.3 = the platform's 5.6 + the house 0.7, x 312 across z 22..-22 —
// the crossbeam ride, the high steel that looks down on the whole yard) and
// the worn yard-track (0.35 over the ballast at z -23 — the run-out's last
// beat, the ledge-to-ledge read the gate-line proved). Appended LAST: every
// stored grind.ri index rides untouched (the deck-bar precedent, #8096).
export const YARDS_RAILS = [
    { id: 'gantry-beam', ax: 312, ay: 6.3, az: 22, bx: 312, by: 6.3, bz: -22, kind: 'rail' },
    // West end re-cut 324 → 321 (#8932, Jon: "Roll onto the worn rail, not a
    // wall-plant. Preserve the roll-on intent.") — the rail head reaches west
    // under the run-out's press window so the roll-on's descending pass latches
    // instead of tipping out past the old 324 head. Verified five seeds
    // (7/13/29/44/61, byte-identical): the foot press (320.83, -25.51) heading
    // 0.23 at v 13.2 → catch x 332.7 at t 0.90 — lateral ~0.2 of the 0.6
    // window, converged from the thin 0.55 hand-check — then the tip pop and
    // the run-out; the grindcheck #8858 row rides the line end to end.
    { id: 'yard-track', ax: 321, ay: 0.35, az: -23, bx: 334, by: 0.35, bz: -23, kind: 'rail' },
]

// The composed array: plaza + East + quarry + commons + terminal + lot — the
// East composes with #8793's camera bill paid (#8793), and the yards' two are
// appended LAST (#8858: every stored grind.ri index into the earlier steel
// rides untouched, the deck-bar precedent #8096).
// #8871 — the array's sixth source: PARK5_RAILS, the lot's own steel,
// appended LAST (the TERMINAL_RAILS precedent, #8820) so every stored
// grind.ri index — the plaza's 0..10, the East's 11..16 — rides untouched;
// #8974 appended the quarry's link rail LAST inside PARK3_RAILS, so the
// quarry's four take 17..20, the commons' two 21..22, the terminal's two
// 23..24 and the lot's four 25..28 (the pins re-anchor the seam, #8793's
// own precedent — the East composed mid-list the same way).
// #8989 appended the quarry's south sentence LAST inside PARK3_RAILS (the
// quarry's five take 17..21), and #8999 appended the commons' link rail LAST
// inside PARK4_RAILS — the pins re-anchor the seam again: the commons' three
// take 22..24, the terminal's two 25..26 and the lot's four 27..30 (#8793's
// own precedent). #9052 appended the terminal's link rail LAST inside
// TERMINAL_RAILS — the seam re-pins once more: the terminal's three take
// 25..27 and the lot's four 28..31 (#8793's own precedent).
// #8858 appended the yards' two LAST after the lot (gantry-beam, yard-track
// take 32..33) — the append-only law holds: every stored grind.ri index in
// the six districts rides untouched.
// #10530 (squad slice — lane mini) item 4 — THE LINE IS A LINE: the first
// tranche of LINK rails, the composition's seventh source, appended LAST so
// every stored grind.ri index — the plaza's 0..10 through the yards' 32..33
// — rides untouched (the YARDS_RAILS precedent, #8858). The census said 22
// of 37 rails were dead at BOTH ends: the park was the bill's "list of
// isolated sticks", not the line Jon's item 10 asks for ("a rail that leads
// to the next rail… the line continues"). A LINK is the plaza's own `link`
// pattern (#3941, ledge → link) applied where the geometry is honest: the
// source tip's axis continued, a gap ≤ 1 m, a drop ≤ 0.40 m — inside the
// ledge→link 0.65 m precedent and the ±0.52 latch window (#8648) — ahead-only
// per the transfer's own projection, no void on the path, ground under every
// sample. Each LINK dies with its district's dead end answered: the quarry's
// corridor (shelf-south ↔ pit-rim ↔ shelf-north ↔ quarry-link, and the south
// sentence), the terminal's mezzanine down to the concourse (a DESCENDING
// link — the bank-spur precedent — so neither end over-promises: a flat link
// at mezz height would read 'rail' over steel 1.8 m below the latch window),
// and the ramp's top out to the deck line's steel. The read never promises a
// link the ↓ law would refuse; the census check (railmanualcheck §8) pins the
// tranche and ratchets the dead-end count down — it never climbs.
export const LINE_LINKS = [
    // the quarry corridor, north to south: shelf-south's B end reads the pit
    // rim's A end for the first time (#10530 item 4) — the corridor's two
    // halves were 6 m of air apart.
    { id: 'quarry-mid', ax: 114.7, ay: 1.15, az: -10.0, bx: 117.5, by: 1.15, bz: -5.5, kind: 'rail' },
    { id: 'quarry-north', ax: 114.7, ay: 1.15, az: 30.0, bx: 114.7, by: 1.15, bz: 31.5, kind: 'rail' },
    { id: 'quarry-mid-south', ax: 114.7, ay: 1.15, az: -31.0, bx: 114.7, by: 1.15, bz: -29.5, kind: 'rail' },
    // the terminal's descent: mezz-rail's A end runs down the mezzanine's own
    // slope to the concourse, where terminal-link's A end answers it.
    { id: 'mezz-drop', ax: 250.0, ay: 2.5, az: -14.0, bx: 246.6, by: 0.9, bz: -14.0, kind: 'rail' },
    // the ramp's crest: ramp-handrail's B end (the top, y 2.7) continues flat
    // north to the deck line's steel — the ramp finally leads somewhere.
    { id: 'ramp-line', ax: 215.5, ay: 2.7, az: -25.0, bx: 215.2, by: 2.7, bz: -17.5, kind: 'rail' },
]
// #10853 — THE CREST: the eighth park, east of the yards. The yards' edge
// (336) is the seam; its ballast run-out ends by 332, so the seam column
// pours flat 0 and the parks are continuous by construction — the same law
// every prior park rode. The crest is where the city's streets CLIMB out of
// the freight flats: four terraces in a rising shelf staircase, each step a
// retaining wall whose crisp cap is the ledge the line pops and stalls, the
// street climbing through switchback ramps on the lower shelf, stoops on the
// crest green, and the crest arch over the top step — the only structure in
// the game the rider climbs TO (the card's tour closes under it). The ledge
// chain is the caps' own rails (CREST_RAILS, appended LAST so every stored
// grind.ri index rides untouched): each cap rail rides 0.7 over its cap —
// the house law — so the line pops terrace-to-cap, grinds the cap's rail
// north-south, rolls off onto the next terrace and pops the next cap:
// ledge-to-ledge up the hill, the frozen set's streets clip as the bar.
export const PARK8 = {
    key: 'the-crest',
    name: 'THE CREST',
    x0: 336, x1: 384, z0: -48, z1: 48,
}

// THE TERRACES: the rising shelf staircase — banded boxes with crisp edges
// (the lot's footing law), each shelf a terrace, each step 0.9 m: pop-able,
// stall-able, never a wall. The shelves run the full north-south span; the
// climb lives ON the lower shelf (the ramps below), so every terrace stays
// one continuous ledge.
export const TERRACES8 = [
    { x0: 338, x1: 350, z0: -44, z1: 44, h: 0.9 },   // T1 — the seam's landing shelf
    { x0: 351, x1: 362, z0: -44, z1: 44, h: 1.8 },   // T2
    { x0: 363, x1: 372, z0: -44, z1: 44, h: 2.7 },   // T3
    { x0: 373, x1: 382, z0: -44, z1: 44, h: 3.6 },   // T4 — the crest green
]

// THE RETAINING WALLS' CAPS: the riser's top — a crisp 1 m cap at the upper
// terrace's height standing on the lower shelf's east edge. The cap is the
// ledge: pop onto it (0.9), stall its lip, grind its rail (0.7 over, the
// house law).
export const CAPS8 = [
    { x0: 350, x1: 351, z0: -44, z1: 44, h: 1.8 },   // C1 — between T1 and T2
    { x0: 362, x1: 363, z0: -44, z1: 44, h: 2.7 },   // C2 — between T2 and T3
    { x0: 372, x1: 373, z0: -44, z1: 44, h: 3.6 },   // C3 — between T3 and T4
]

// THE STREET: the climb through the hill — RAMP6's smoothstep law facing +x
// ON the lower shelf (the foot's zero grade the roll-on, the crest's zero
// grade the hand-off onto the cap): 0.9 m over a 4 m run per step, so the
// climb rides like a grade and not a wall. The ramp bands shift south-to-
// north per step so the street switchbacks up the hill instead of running
// straight.
export const RAMPS8 = [
    { x0: 346, x1: 350, z0: -10, z1: 10, lo: 0.9, h: 1.8 },  // the first climb (T1 -> C1)
    { x0: 358, x1: 362, z0: -14, z1: 6, lo: 1.8, h: 2.7 },   // the second climb (T2 -> C2)
    { x0: 368, x1: 372, z0: -18, z1: 2, lo: 2.7, h: 3.6 },   // the third climb (T3 -> C3)
]

// THE STOOPS: the hillside cottages' front steps on the crest green — crisp
// 0.6 m boxes over T4, the stall lips the card's middle objective closes on.
export const STOOPS8 = [
    { x0: 375, x1: 377, z0: -30, z1: -24, h: 4.2 },
    { x0: 375, x1: 377, z0: -14, z1: -8, h: 4.2 },
    { x0: 375, x1: 377, z0: 10, z1: 16, h: 4.2 },
]

// THE CREST'S STEEL: the caps' own rails — furniture that exists nowhere
// else. Each rides 0.7 over its cap (the house law, the yard's gantry's own
// read) and runs 56 m of the terrace's north-south span (z −28..28 — the
// city's longest grinds, the ledge-to-ledge chain the line hops cap to cap):
// three long grinds splitting the hill. Appended LAST: every stored
// grind.ri index rides untouched (the deck-bar precedent, #8096).
export const CREST_RAILS = [
    { id: 'cap-rail-1', ax: 350.5, ay: 2.5, az: -28, bx: 350.5, by: 2.5, bz: 28, kind: 'rail' },
    { id: 'cap-rail-2', ax: 362.5, ay: 3.4, az: -28, bx: 362.5, by: 3.4, bz: 28, kind: 'rail' },
    { id: 'cap-rail-3', ax: 372.5, ay: 4.3, az: -28, bx: 372.5, by: 4.3, bz: 28, kind: 'rail' },
]

// #10921 — THE SPEEDWAY: the ninth park, east of the crest. The crest's edge
// (384) is the seam; its stoops end by 382 and the top terrace's pour runs
// flat to the seam column, so the parks are continuous by construction — the
// same law every prior park rode. The speedway is the city's banked oval:
// one elliptical ring — flat infield clay, the bank rising on a smoothstep
// to the lip's crest (zero grade at the apron edge AND at the lip: the lip
// is a crest, never a wall), the outer pour down to flat (the bail face).
// It is the only curved ground in the game: the track IS the line — drop on
// the clay, ride up the bank, carve the transitions, pop the lip's crest for
// the mega, pour down the outside and run it again. The gate's steel is THE
// PALING (SPEEDWAY_RAILS, appended LAST so every stored grind.ri index rides
// untouched): 32 m on the west approach's flat, 0.7 over (the house law) —
// the fence rail the whole ground turns around.
export const PARK9 = {
    key: 'the-speedway',
    name: 'THE SPEEDWAY',
    x0: 384, x1: 432, z0: -48, z1: 48,
}

// THE RING: the oval's own numbers. m2 = ((x−408)/17)² + (z/35)²; the
// infield is m2 < 0.30 (flat clay), the bank 0.30..1 (2.2 m up the
// smoothstep — grade 0.29 at the sides, 0.14 at the poles: pumpable, the
// #8520 hill tier), the lip at m2 = 1 (the crest, zero grade), the pour
// 1..1.7 (the bail face down to flat). Every bound holds inside the park:
// the pour reaches x 385.8..430.2 and z ±45.6 — the seam column (384) and
// the world's edges stay flat 0, continuous by construction.
export const RING9 = { x: 408, z: 0, rx: 17, rz: 35, h: 2.2, in: 0.30, out: 1.7 }

// THE PALING: the west gate's rail — 32 m on the approach's flat (x = 385
// stands at m2 ≥ 1.83, strictly past the pour: the ground under every
// sample is flat 0), 0.7 over (the house law, the cap chain's own read).
// Appended LAST: every stored grind.ri index rides untouched (the
// deck-bar and cap-chain precedents, #8096/#10853).
export const SPEEDWAY_RAILS = [
    { id: 'paling', ax: 385, ay: 0.7, az: -16, bx: 385, by: 0.7, bz: 16, kind: 'rail' },
    // #11232 — the speedway's own line, appended LAST (the index law): the
    // infield chord rides the clay's long axis straight ahead of the drop-in
    // (seat 404,-14 faces east down it), and the north apron rail closes the
    // line past the pour on the flat the masts already stand on. Both chords
    // stand on flat 0 ground end to end (infield m2 <= 0.30 at every sample,
    // apron m2 >= 1.9), 0.7 over — the house law the paling reads by.
    { id: 'infield-line', ax: 408, ay: 0.7, az: -18, bx: 408, by: 0.7, bz: 18, kind: 'rail' },
    { id: 'apron-north', ax: 386, ay: 0.7, az: 20, bx: 386, by: 0.7, bz: 44, kind: 'rail' },
]

// #10939 — THE AMPHITHEATRE: the tenth park, east of the speedway. The
// speedway's edge (432) is the seam; its pour ends by 430.2 and the apron's
// flat runs to the seam column, so the parks are continuous by construction —
// the same law every prior park rode. The amphitheatre is the city's
// open-air theatre: five curved tiers rising around a low stage — the only
// curved STEPPED ground in the game (the speedway's curve is a smooth bank,
// the crest's steps are straight shelves). The bowl IS the line — drop on
// the apron, pop the tiers east on the crest's own 0.9 steps laid out on
// arcs, chain the reverts down the rounded faces, launch the top rim, and
// close on THE STAGE RAIL (STAGE_RAILS, appended LAST so every stored
// grind.ri index rides untouched): 28 m on the apron's flat, 0.7 over the
// house law exact — the steel every line ends over.
export const PARK10 = {
    key: 'the-amphitheatre',
    name: 'THE AMPHITHEATRE',
    x0: 432, x1: 480, z0: -48, z1: 48,
}

// THE ORCHESTRA POINT: the tiers' centre — the bowl opens WEST, at the
// diameter line (x = ARC10.x), toward the stage; the crescents wrap the
// eastern half. The roll is the diameter line's own law: the tiers ramp up
// from the flat over 3 m, so the bowl's ends are slopes, never walls (the
// quarry benches' roll-on read).
export const ARC10 = { x: 446, z: 0, r0: 6, roll: 3 }

// THE TIERS: the crescents' own numbers — five radial bands, each 4 m wide
// on top, each 0.9 m up (the crest's step law on arcs): T1 the first step
// off the apron, T5 the top rim — its outer face (d 26..26.6, 4.5 m down the
// smoothstep) is the launch. Every bound holds inside the park: the tiers'
// reach is x 446..472.6, z ±26.6 — the seam column (432) and the world's
// edges stay flat 0, continuous by construction. The shared radii compose
// through max(): the upper tier wins each junction the way the terrace
// chain's caps did.
export const TIERS10 = [
    { r0: 6, r1: 10, h: 0.9 },    // T1 — the first step off the apron
    { r0: 10, r1: 14, h: 1.8 },   // T2
    { r0: 14, r1: 18, h: 2.7 },   // T3
    { r0: 18, r1: 22, h: 3.6 },   // T4
    { r0: 22, r1: 26, h: 4.5 },   // T5 — the top rim, the city's view
]

// THE STAGE: the theatre's own box at the west end — a crisp 0.9 over the
// apron's flat (the footings' law, the stoops' own read): pop onto it, stall
// its lip, and the stage rail waits 2 m east of its face — the pop-off and
// the steel are one line.
export const STAGE10 = { x0: 434, x1: 440, z0: -10, z1: 10, h: 0.9 }

// THE STAGE RAIL: the apron's steel — 28 m on the strictly flat apron (x =
// 442 stands west of the tiers' reach and east of the stage's fade: the
// ground under every sample is flat 0), 0.7 over (the house law, the paling's
// own read). Appended LAST: every stored grind.ri index rides untouched (the
// paling and cap-chain precedents, #10921/#10853).
export const STAGE_RAILS = [
    { id: 'stage-rail', ax: 442, ay: 0.7, az: -14, bx: 442, by: 0.7, bz: 14, kind: 'rail' },
]

// #11231 — THE PODIUM LINE and THE GREAT GATE: the amphitheatre's south
// apron opened on flat, empty concrete out to the horizon (Jon, 2026-12-25,
// #7803 item 2 — "nothing to grind, jump or ride toward is in view"): the
// tenth park's bowl and stage sat behind the rider, and the sector the
// drop-in faces was the one place in the park with nothing in it. The
// slice's answer is a line of its own across that empty sector, on the
// apron's own flat and clear of everything the park already owns: straddling
// the frozen run's own straight corridor (x = 444, the v5 cruise's measured
// line), south of the stage's own box (z > 10.6) and past the stage rail's
// south end (z > 14), its east fade meeting the tiers' roll-on at x = 446. THE PODIUM — three crisp 0.45
// slabs running south from the stage rail's end (z 16) to the gate's head
// (z 39), each a box of the stage's own law (the 0.6 fade, the footings'
// read) — with two missing slabs between them (z 24..26.5 and 33..35.5):
// the gaps the line ollies. THE GREAT GATE at the line's end — the
// theatre's own vomitorium portal: two 5.5 piers flanking the podium's
// mouth, crisp as the stage's box, the silhouette the drop-in rides toward.
// The curb rails ride the podium's west edge segment for segment (the house
// law, 0.72 over the slab's own 0.45 top) and the gate's threshold bar
// crosses the walkway's mouth at the gate's head — the steel every line
// ends over. The west curb's last run stops short of the gate's z fade
// (the piers rise from 38.4 — a rail sample inside the pier's slope would
// read the pier, not the slab, and the mount law measures every sample). The bar rides the mouth's OWN FLAT (442.2..445.3, the piers'
// 0.6 fades clear at both ends) so the mount law measures its 0.72 along
// every sample — an end buried in a pier's fade would read the pier's
// height, not the apron's. Appended LAST into AMPHI_RAILS so every stored
// grind.ri index rides untouched (the stage rail's own precedent, #10939).
export const PODIUM10 = { x0: 441.5, x1: 446, h: 0.45, segs: [[16, 24], [26.5, 33], [35.5, 39]] }
export const GATE10 = { x0w: 439, x1w: 441.5, x0e: 446, x1e: 448.3, z0: 39, z1: 42, h: 5.5 }
export const AMPHI_RAILS = [
    { id: 'amphi-podium-w1', ax: 441.5, ay: 1.17, az: 16.6, bx: 441.5, by: 1.17, bz: 23.4, kind: 'rail' },
    { id: 'amphi-podium-w2', ax: 441.5, ay: 1.17, az: 27.1, bx: 441.5, by: 1.17, bz: 32.4, kind: 'rail' },
    { id: 'amphi-podium-w3', ax: 441.5, ay: 1.17, az: 36.1, bx: 441.5, by: 1.17, bz: 38.3, kind: 'rail' },
    { id: 'amphi-gate-bar', ax: 442.2, ay: 0.72, az: 40.5, bx: 445.3, by: 0.72, bz: 40.5, kind: 'rail' },
]

// #11081 — THE BATHS's steel: the tank's own coping line and the deep end's
// own bar — two rail INSTANCES under the existing laws (no new steel CATEGORY;
// the stage rail's own precedent, #10939, appended LAST so every stored
// grind.ri index rides untouched). Coordinates are literals over the pool's
// geometry: the rim rides the tank's north lip (z −9, the pool's edge — the
// lip line itself reads flat 0, the pour's mouth a step south) 0.72 over the
// concourse's flat, the plaza's latch height, the house law, kind 'coping' so
// the stall locks tail-in over the lip; and the deep bar crosses the tank at
// the HEAD of the deep end (x 562, where the floor's constant −3.2 runs the
// rail's whole length — 0.72 over it, the same latch geometry every floor
// rail proved), three and a half metres west of the springboard's launch so
// the board's lip and the bar never share ground.
export const BATHS_RAILS = [
    { id: 'baths-rim', ax: 534, ay: 0.72, az: -9, bx: 570, by: 0.72, bz: -9, kind: 'coping' },
    { id: 'baths-deep', ax: 562, ay: -2.48, az: -5, bx: 562, by: -2.48, bz: 5, kind: 'rail' },
]

// #11141 — THE CAMPUS's steel: the hall roof's own coping line and the dorm
// deck's own coping — two rail INSTANCES under the existing laws (no new steel
// CATEGORY; the stage rail's own precedent, #10939, appended LAST so every
// stored grind.ri index rides untouched). Coordinates are literals over the
// campus's geometry: the hall rail rides the roof's north lip (z −13.5, half a
// metre inside the block's north edge z −14) 0.72 over the roof's flat (2.4),
// the plaza's latch height, the house law, kind 'coping' so the stall locks
// tail-in over the lip; and the dorm rail crosses the deck's north edge (z 6.5,
// half a metre inside the deck's z 6) 0.72 over the deck's flat (2.4) — the
// same latch geometry every floor rail proved. The gate's gap is the line's
// threshold, not steel: the wall is a barrier, never a grind.
export const CAMPUS_RAILS = [
    { id: 'campus-hall', ax: 594, ay: 3.12, az: -13.5, bx: 612, by: 3.12, bz: -13.5, kind: 'coping' },
    { id: 'campus-dorm', ax: 598, ay: 3.12, az: 6.5, bx: 614, by: 3.12, bz: 6.5, kind: 'coping' },
]

// #11273 — THE CAMPUS's second steel: the gatehouse's threshold bar across
// the gap's mouth (the amphitheatre gate bar's own law, #11231 — the steel
// every line ends over: 0.72 over the gap's own flat, the towers' 0.6 fades
// clear at both ends so the mount law measures the flat along every sample)
// and the stair's lip coping along the top band's south edge (0.72 over the
// top band's own 2.4 flat — the lip the stair ends over, kind coping so the
// stall locks tail-in). Appended LAST into RAILS after AMPHI_RAILS so every
// stored grind.ri index rides untouched (the stage rail's own precedent).
export const CAMPUS2_RAILS = [
    { id: 'campus-gate-bar', ax: 616, ay: 0.72, az: -11, bx: 616, by: 0.72, bz: -5, kind: 'rail' },
    { id: 'campus-steps-lip', ax: 606, ay: 3.12, az: -1.5, bx: 613, by: 3.12, bz: -1.5, kind: 'coping' },
]

// #11229 — THE VIADUCT's standing steel: the SPAN RAIL cap-to-cap over the
// missing span — the crest cap-chain's own law (#10853, 0.7 over each cap's
// top), the standing line the gap hangs on: fly it (the launch's arc passes
// under) or ollie onto the rail and grind the gap the combo climbs over (the
// reference set's continuous-line bar). And the GATE THRESHOLD — the campus
// gate bar's own law (#11273, "the steel every line ends over"): across the
// towpath at the iron gate's mouth, 0.72 over the flat, the pylons' 0.6 fades
// clear at both ends, the pour's flight crossing it airborne on the landing.
// Appended LAST into RAILS after CAMPUS2_RAILS so every stored grind.ri index
// rides untouched (the stage rail's own precedent).
// #11757 — the span rail wears `lip: true` with the chain's other two (the
// pop-arc reach, derived at VIAD3_RAILS): the chain is collinear at 6.1, and
// the launch's end pop drops the rider 0.58 under the span's line by the time
// the 0.4 s cooldown expires — past the symmetric ±0.52, inside the lip's
// 0.82. The span caps no deck (the hole is under it) and the fly-under line
// still reads launch air, which never latches (#8520) — the reach answers
// only the arc the authored chain's own pops throw.
export const VIAD2_RAILS = [
    { id: 'viad-span-rail', ax: 500.6, ay: 6.1, az: 0, bx: 511.4, by: 6.1, bz: 0, kind: 'rail', lip: true },
    { id: 'viad-gate-bar', ax: 527.4, ay: 0.72, az: -6, bx: 527.4, by: 0.72, bz: 6, kind: 'rail' },
]

// #11511 — THE VIADUCT's trick line: the missing span wears a chain — rail to
// gap to rail over the hole (#11451 item 4: "the missing span is a trick hole,
// not a trick line… ours asks one grind and a landing"). The standing steel
// (#11229) gains its two shoulders: the LAUNCH rail on cap 500's shelf and the
// LANDING rail on cap 512's, both 0.7 over the cap's top (the house law, the
// span rail's own 6.1), both on the line's own axis (z 0) so the chain rides
// straight: ollie onto the launch, pop the 0.8 m shoulder gap, grind the span
// rail over the hole, pop the second gap, land the landing rail and pour off
// onto the east deck. RAIL_LINE pays the second steel and TRIPLE_LINE the
// third (#3941's own escalation — the chain is steel; the laws already ship,
// no new economy). The authored chains' own share (findTransfer's comment:
// each link starts 0.4–2.5 m past the rail it leaves — 0.8 is that range).
// Appended LAST after STAIRLINE_RAILS so every stored grind.ri index rides
// untouched (the index law — the viaduct's 59..60 and the stair line's 61
// never move; the new steel is 62..63).
// #11757 — the chain wears `lip: true` (the span rail in VIAD2_RAILS above +
// the two shoulders here), the deck-catch reach (#3941 slice 28): the chain
// is collinear at 6.1 — 0.7 over the deck it rides — and the symmetric apex
// window (GRIND_DY ±0.52) broke it at both ends. Below: the rail-end pop
// (vy 1.2) plus the 0.4 s grind cooldown drops
// the rider 0.58 UNDER the next rail's line by the time the cooldown expires
// (6.1 + 1.2·0.4 − ½·13.23·0.4² = 5.52) — past ±0.52, inside the lip's 0.82,
// so every pop-arc transfer now catches and the chain links at line speed.
// Above: a line-speed ollie's apex (6.66..6.80 at 8..10 m/s) clears the
// 2.6 m launch rail's own ±0.52 top and the rider catches the long span
// steel instead — the lip never raises the top (the window's upward edge is
// GRIND_DY on every rail), it only answers the fall. Grounded honesty is
// untouched (slice 28's own law: a rolling board still never auto-grinds —
// the reach is for the board the arc brings), and the drop-away flight still
// reads launch air, which never latches (#8520): the fly-under line stays
// honest until the ridden line re-cuts. The plaza ledge's own 0.65..0.7
// mount is the reach's authored home; the viaduct's 0.7 is the same law.
export const VIAD3_RAILS = [
    { id: 'viad-launch-rail', ax: 497.2, ay: 6.1, az: 0, bx: 499.8, by: 6.1, bz: 0, kind: 'rail', lip: true },
    { id: 'viad-landing-rail', ax: 512.2, ay: 6.1, az: 0, bx: 514.8, by: 6.1, bz: 0, kind: 'rail', lip: true },
]

// #11390 rebase resolution: STAIRLINE_RAILS keeps the append-LAST position
// (the index law) — it rides AFTER VIAD2_RAILS so the viaduct's stored
// grind.ri indices (main's own pins) stay untouched; the stairline's own
// census pins re-anchor on the re-run grindcheck after this rebase.
export const RAILS = [...PLAZA_RAILS, ...PARK2_RAILS, ...PARK3_RAILS, ...PARK4_RAILS, ...TERMINAL_RAILS, ...PARK5_RAILS, ...YARDS_RAILS, ...LINE_LINKS, ...CREST_RAILS, ...SPEEDWAY_RAILS, ...STAGE_RAILS, ...BATHS_RAILS, ...CAMPUS_RAILS, ...AMPHI_RAILS, ...CAMPUS2_RAILS, ...VIAD2_RAILS, ...STAIRLINE_RAILS, ...VIAD3_RAILS]

// #10977 — THE VIADUCT: the eleventh park, east of the amphitheatre. The
// amphitheatre's edge (480) is the seam; the park's first term (the ramp's
// foot) starts at the seam column with the smoothstep's zero grade, so the
// parks are continuous by construction — the same law every prior park rode.
// The viaduct is the city's last street crossed in brick: a soot-dark deck
// band riding 5.4 over the towpath — the game's FIRST TRUE SECOND LEVEL, a
// flat high line the rider climbs to on the west ramp and pours off the east
// end of. The piers are a row of crisp boxes under the deck (the stage's own
// box law), their caps flush with the deck's top and projecting 2 m past its
// edges — every pier cap a ledge the line can hang on. One span is missing
// (SPAN11): the gap through the line, a drop the combo counter climbs over.
// Nothing is a prop the physics cannot read: the deck is a raised band, the
// piers crisp boxes, the towpath the flat ground threading their feet.
export const PARK11 = {
    key: 'the-viaduct',
    name: 'THE VIADUCT',
    x0: 480, x1: 528, z0: -48, z1: 48,
}

// THE CLIMB: RAMP7's smoothstep law facing +x off the towpath's flat — 5.4
// over a 10 m run (the dump's own proportion, gentler than the gantry's 0.7:
// a grade and not a wall). The foot's zero grade is the roll-on at the seam
// column (480 — flat 0, continuous with the amphitheatre's apron by
// construction); the crest's zero grade hands the rider to the deck.
export const RAMP11 = { x0: 480, x1: 490, z0: -5, z1: 5, h: 5.4 }

// THE DECK: the raised band — the first true second level, 5.4 over the
// towpath (above the yards' 5.2 stacks: the deck line riding high above).
// Two crisp bands (the stage's own read — the 0.6 fade IS the crisp edge)
// around the missing span: the towpath reads through the break.
export const DECK11 = { z0: -5, z1: 5, h: 5.4 }
export const DECK11_BANDS = [
    { x0: 490, x1: 500 },   // the west band — the climb's crest hands to it
    { x0: 512, x1: 524 },   // the east band — the landing side, the pour-off
]

// THE MISSING SPAN: the deck's absence between the standing caps at 500 and
// 512 — twelve metres of broken line, 5.4 over the towpath. The gap through
// the line the reference set asks for: fly it (the combo climbs over) or
// drop to the towpath and roll out past the caps' feet (the pocket is open
// at z ±7.6 — never a trap).
export const SPAN11 = { x0: 500, x1: 512 }

// THE PIERS: the row of crisp boxes under the deck, the arch rhythm's own
// beat (every 6 m: 494, 500, 512, 518, 524 — the missing span takes the bay
// between 500 and 512, pier and deck both). Each cap is 2.4 × 14, flush with
// the deck's top (max() — the deck wins each junction under it) and
// projecting 2 m past the deck's edges: at every beat the riding surface
// widens into a shelf whose crisp outer edge is the stall — every pier cap a
// ledge the line can hang on. The caps at 500 and 512 stand at the missing
// span's shoulders: the launch and the landing.
export const PIERS11 = [494, 500, 512, 518, 524].map((c) => ({
    x0: c - 1.2, x1: c + 1.2, z0: -7, z1: 7, h: 5.4,
}))

// #11229 — THE IRON GATE: Jon's 2026-12-25 look, verbatim: "The Viaduct, the
// Amphitheatre and the Speedway open on flat, empty concrete out to the
// horizon. Nothing to grind, jump or ride toward is in view." The slice's
// answer at the head of the axis: two crisp iron pylons standing on cap 524's
// shelf flanking the pour-off (x 523.0..525.2, legs z ±5.4..7.6 — clear of the
// deck band's own ±5 so the pour's lip keeps its full width), footing 0 to
// h 11.0 (5.6 above the deck): the silhouette at the end of the axis 26 m from
// the seat, the portal the pour rides through and down into the city below.
// The house law's own boxes (the 0.6 fade, the max() compose over the cap) —
// nothing is a prop the physics cannot read.
export const GATE11 = { x0: 523.0, x1: 525.2, h: 11.0, zN0: -7.6, zN1: -5.4, zS0: 5.4, zS1: 7.6 }

// #11081 — THE BATHS: the twelfth park, east of the viaduct. The viaduct's
// edge (528) is the seam; the park's first term (the pool's west wall) starts
// 6 m east of the seam column with the smoothstep's zero grade, so the parks
// are continuous by construction — the same law every prior park rode. The
// baths are the city's drained municipal bathhouse at its east edge: a long
// rectangular tank (36 × 18), flat tiled bottom, smooth poured walls, a crisp
// coping band at the rim — and a springboard's launch lip over the deep end.
// DRAINED: the tank is empty (no water — TIDAL RUSH owns the water); the bowl
// you ride is the tile itself. The first park whose ground goes BELOW grade:
// the plaza's bowl law (the negative heights ride the field and the mesh — the
// SECRET floor's own proof) squared into architecture.
export const PARK12 = {
    key: 'the-baths',
    name: 'THE BATHS',
    x0: 528, x1: 576, z0: -48, z1: 48,
}

// THE POOL: the tank — the sunken bowl. x 534..570 (36 m, the park's long
// axis), z −9..9 (18 m). The depth law reads the tank's own profile: a
// shallow west shelf (2.0) ramping to the flat tiled bottom (3.2) over the
// first 10 m, then the deep end's own floor (3.8) over the last 8..4 m. The
// walls are the park's one smooth pour: a 2.5 m smoothstep band on every side
// (the max grade ≈ 2.3 — under the pipe's 2.4 peak, a transition the board
// can ride, never a trap). The rim is where the pour meets the concourse:
// flat 0 to the lip line, then the wall — the coping band the art reads.
export const POOL12 = { x0: 534, x1: 570, z0: -9, z1: 9, wall: 2.5, shallow: 2.0, floor: 3.2, deep: 3.8 }

// THE SPRINGBOARD: the launch lip over the deep end — a crisp 0.55 rise over
// the deep-end floor (the band's 0.6 fade IS the crisp edge), 2 × 2.2 at
// x 565.5..567.5: the board hits it and the lip throws the rider up and back
// across the tank. The plank's own read as terrain — the deep end's launch.
export const SPRING12 = { x0: 565.5, x1: 567.5, z0: -1.1, z1: 1.1, rise: 0.55 }

/** The terminal's surface height at (x, z). The same helper laws (ss/band),
 *  a different park: the mezzanine's climb and slab, the bearing wall and
 *  its broken window, the hall-side kicker, the shaft's leaning crown and
 *  the gate desks — everything else flat concourse floor. Pure and
 *  deterministic like all six fields; flat 0 at the seam column (240). */
export function park6Height(x, z) {
    let h = 0
    // The mezzanine — the climb and the slab: max() against each other, the
    // two meet at the crest column and never stack (the deck's own law).
    if (x > RAMP6.x0 - 1 && x < MEZZ6.x1 + 1 && z > MEZZ6.z0 - 1 && z < MEZZ6.z1 + 1) {
        const zb = band(z, MEZZ6.z0 - 1, MEZZ6.z0, MEZZ6.z1, MEZZ6.z1 + 1)
        const ramp = MEZZ6.h * ss(RAMP6.x0, RAMP6.x1, x) * zb
        const plate = MEZZ6.h * band(x, MEZZ6.x0 - 1, MEZZ6.x0, MEZZ6.x1, MEZZ6.x1 + 1) * zb
        h = Math.max(h, ramp, plate)
    }
    // The wall — the ridge with the broken window: the notch drops the wall
    // to its sill, the rest stands at full height. max() against the field.
    // (#9011: the term itself IS wallFieldHeight below — the wall's own voice
    // reads the same field, one law, one expression.)
    h = Math.max(h, wallFieldHeight(x, z))
    // The kicker — K2's law (a pow(ss, 2) wedge) facing the window (+x):
    // the zero grade at the west end is the roll-on, the crest's step-off
    // is the launch over the sill.
    if (x > KICKER6.x0 && x <= KICKER6.x1 && z > KICKER6.z0 - 0.8 && z < KICKER6.z1 + 0.8) {
        const ssx = Math.min(1, Math.max(0, (x - KICKER6.x0) / (KICKER6.x1 - KICKER6.x0)))
        h = Math.max(h, KICKER6.h * ssx * ssx * band(z, KICKER6.z0 - 0.8, KICKER6.z0, KICKER6.z1, KICKER6.z1 + 0.8))
    }
    // The shaft's crown — the leaning dump law: the north roll-on gentle,
    // the south face the angle of repose, the crest spits the rider south.
    const rzM = z < MOUND6.z ? MOUND6.rzN : MOUND6.rzS
    const m2 = ((x - MOUND6.x) / MOUND6.rx) ** 2 + ((z - MOUND6.z) / rzM) ** 2
    if (m2 < 1) h += MOUND6.h * Math.pow(1 - m2, 0.7)
    // The desks — the gates' banded pads at gate height (FOOTINGS5's law).
    for (const d of DESKS6) {
        h += DESK6_H * band(x, d.x - 1.55, d.x - 1.25, d.x + 1.25, d.x + 1.55) *
            band(z, d.z - 0.85, d.z - 0.55, d.z + 0.55, d.z + 0.85)
    }
    return h
}

/** The wall field's OWN height at (x, z) — the bearing ridge where the notch
 *  does not drop it, the sill where it does, 0 outside the band. THE WALL'S
 *  OWN VOICE (#9011): the sim's landing snap and grounded follow ask this,
 *  never max() — no other field's height enters the question, so the sill's
 *  floor route, the mezzanine's slab, the kicker's face, the roof, the
 *  transitions, the banks and the desks keep their own laws untouched. One
 *  law, one expression: park6Height's wall term IS this function. */
export function wallFieldHeight(x, z) {
    if (x > WALL6.x0 - 0.6 && x < WALL6.x1 + 0.6 && z > WALL6.z0 && z < WALL6.z1) {
        const inWindow = z > WINDOW6.z0 && z < WINDOW6.z1
        const wh = inWindow ? WINDOW6.sill : WALL6.h
        return wh * band(x, WALL6.x0 - 0.6, WALL6.x0, WALL6.x1, WALL6.x1 + 0.6)
    }
    return 0
}

/** The terminal's gradient — park5GradAt's central-difference law on
 *  park6Height. */
export function park6GradAt(x, z) {
    const e = 0.22
    return {
        gx: (park6Height(x + e, z) - park6Height(x - e, z)) / (2 * e),
        gz: (park6Height(x, z + e) - park6Height(x, z - e)) / (2 * e),
    }
}

/** The terminal's baked shading — park5ShadeAt's ring-curvature law on
 *  park6Height (VISUAL ONLY, the sim never sees it). */
export function park6ShadeAt(x, z) {
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += park6Height(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * park6Height(x, z)) / 8
    return 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
}

/** The yards' surface height at (x, z). The same helper laws (ss/band),
 *  a different park: the container maze's stacks, the gantry's climb and
 *  platform, the north leg and its dump — everything else flat ballast.
 *  Pure and deterministic like all seven fields; flat 0 at the seam column
 *  (288). */
export function park7Height(x, z) {
    let h = 0
    // The stacks — the maze's container walls: banded boxes with crisp edges
    // (the lot's footing law), the tops the ledges, the corridors the lanes.
    for (const s of STACKS7) {
        if (x > s.x0 - 0.6 && x < s.x1 + 0.6 && z > s.z0 - 0.6 && z < s.z1 + 0.6) {
            h = Math.max(h, s.h * band(x, s.x0 - 0.6, s.x0, s.x1, s.x1 + 0.6) *
                band(z, s.z0 - 0.6, s.z0, s.z1, s.z1 + 0.6))
        }
    }
    // The climb — RAMP6's smoothstep law facing +x off the maze floor: the
    // foot's zero grade is the roll-on, the crest hands the rider to the
    // platform at gantry height.
    if (x > RAMP7.x0 - 1 && x < RAMP7.x1 + 1 && z > RAMP7.z0 - 1 && z < RAMP7.z1 + 1) {
        h = Math.max(h, RAMP7.h * ss(RAMP7.x0, RAMP7.x1, x) *
            band(z, RAMP7.z0 - 1, RAMP7.z0, RAMP7.z1, RAMP7.z1 + 1))
    }
    // The platform — the south leg's base, the beam's mount deck.
    if (x > PLAT7.x0 - 0.6 && x < PLAT7.x1 + 0.6 && z > PLAT7.z0 - 0.6 && z < PLAT7.z1 + 0.6) {
        h = Math.max(h, PLAT7.h * band(x, PLAT7.x0 - 0.6, PLAT7.x0, PLAT7.x1, PLAT7.x1 + 0.6) *
            band(z, PLAT7.z0 - 0.6, PLAT7.z0, PLAT7.z1, PLAT7.z1 + 0.6))
    }
    // The north leg — the beam's far bearing, its top the pop-off deck.
    if (x > LEG7N.x0 - 0.6 && x < LEG7N.x1 + 0.6 && z > LEG7N.z0 - 0.6 && z < LEG7N.z1 + 0.6) {
        h = Math.max(h, LEG7N.h * band(x, LEG7N.x0 - 0.6, LEG7N.x0, LEG7N.x1, LEG7N.x1 + 0.6) *
            band(z, LEG7N.z0 - 0.6, LEG7N.z0, LEG7N.z1, LEG7N.z1 + 0.6))
    }
    // The dump — the north leg's east face poured down to the ballast: the
    // crest's zero grade is the roll-off, the foot's zero grade the run-out's
    // roll-on (the smoothstep inverted, the dump law's own read).
    if (x > RAMP7N.x0 && x < RAMP7N.x1 + 1 && z > RAMP7N.z0 - 1 && z < RAMP7N.z1 + 1) {
        h = Math.max(h, RAMP7N.h * (1 - ss(RAMP7N.x0, RAMP7N.x1, x)) *
            band(z, RAMP7N.z0 - 1, RAMP7N.z0, RAMP7N.z1, RAMP7N.z1 + 1))
    }
    return h
}

/** The yards' gradient — park6GradAt's central-difference law on
 *  park7Height. */
export function park7GradAt(x, z) {
    const e = 0.22
    return {
        gx: (park7Height(x + e, z) - park7Height(x - e, z)) / (2 * e),
        gz: (park7Height(x, z + e) - park7Height(x, z - e)) / (2 * e),
    }
}

/** The yards' baked shading — park6ShadeAt's ring-curvature law on
 *  park7Height (VISUAL ONLY, the sim never sees it). */
export function park7ShadeAt(x, z) {
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += park7Height(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * park7Height(x, z)) / 8
    return 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
}

/** The crest's surface height at (x, z). The same helper laws (ss/band),
 *  a different park: the terrace shelves, the retaining caps, the street's
 *  switchback climbs and the crest stoops — everything else flat street.
 *  Pure and deterministic like all eight fields; flat 0 at the seam column
 *  (336). */
export function park8Height(x, z) {
    let h = 0
    // The terraces — the rising shelves: banded boxes with crisp edges, the
    // tops the lines, the caps' feet their east edges.
    for (const s of TERRACES8) {
        if (x > s.x0 - 0.6 && x < s.x1 + 0.6 && z > s.z0 - 0.6 && z < s.z1 + 0.6) {
            h = Math.max(h, s.h * band(x, s.x0 - 0.6, s.x0, s.x1, s.x1 + 0.6) *
                band(z, s.z0 - 0.6, s.z0, s.z1, s.z1 + 0.6))
        }
    }
    // The caps — the retaining walls' tops: crisp 1 m ledges at the upper
    // terrace's height, the pops and stalls the chain is made of.
    for (const c of CAPS8) {
        if (x > c.x0 - 0.6 && x < c.x1 + 0.6 && z > c.z0 - 0.6 && z < c.z1 + 0.6) {
            h = Math.max(h, c.h * band(x, c.x0 - 0.6, c.x0, c.x1, c.x1 + 0.6) *
                band(z, c.z0 - 0.6, c.z0, c.z1, c.z1 + 0.6))
        }
    }
    // The street's climbs — smoothstep grades on the lower shelf: the foot's
    // zero grade the roll-on, the crest's zero grade the hand-off onto the cap.
    for (const r of RAMPS8) {
        if (x > r.x0 - 1 && x < r.x1 + 1 && z > r.z0 - 1 && z < r.z1 + 1) {
            h = Math.max(h, (r.lo + (r.h - r.lo) * ss(r.x0, r.x1, x)) *
                band(z, r.z0 - 1, r.z0, r.z1, r.z1 + 1))
        }
    }
    // The stoops — the cottages' front steps on the crest green.
    for (const s of STOOPS8) {
        if (x > s.x0 - 0.6 && x < s.x1 + 0.6 && z > s.z0 - 0.6 && z < s.z1 + 0.6) {
            h = Math.max(h, s.h * band(x, s.x0 - 0.6, s.x0, s.x1, s.x1 + 0.6) *
                band(z, s.z0 - 0.6, s.z0, s.z1, s.z1 + 0.6))
        }
    }
    return h
}

/** The crest's gradient — park7GradAt's central-difference law on
 *  park8Height. */
export function park8GradAt(x, z) {
    const e = 0.22
    return {
        gx: (park8Height(x + e, z) - park8Height(x - e, z)) / (2 * e),
        gz: (park8Height(x, z + e) - park8Height(x, z - e)) / (2 * e),
    }
}

/** The crest's baked shading — park7ShadeAt's ring-curvature law on
 *  park8Height (VISUAL ONLY, the sim never sees it): the terraces age by
 *  their own curvature, the caps' crisp edges reading darker in the crease. */
export function park8ShadeAt(x, z) {
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += park8Height(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * park8Height(x, z)) / 8
    return 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
}

/** The speedway's surface height at (x, z). The same helper law (ss), a
 *  different park: one elliptical ring — the infield flat, the bank on the
 *  smoothstep up to the lip's crest, the pour down — everything else flat
 *  approach. Pure and deterministic like all nine fields; flat 0 at the seam
 *  column (384), where m2 reads 1.99, past the pour's own reach (1.7). */
export function park9Height(x, z) {
    const m2 = ((x - RING9.x) / RING9.rx) ** 2 + ((z - RING9.z) / RING9.rz) ** 2
    if (m2 <= RING9.in) {
        // #11232 — the infield pump bump: one cosine dome on the clay at the
        // chord's far end (seat 404,-14 rides the chord SOUTH down it), the
        // line's first pop — pump the chord, pop the bump, land toward the
        // south bank the grandstand silhouettes. Cosine to zero at the rim
        // (d = 3.5), and the whole dome sits strictly inside the infield's
        // m2 <= 0.30 (its far rim reads 0.215, past the bank branch's own
        // grade law — the bank's max-grade pin never feels it): every pinned
        // probe (408,0 / 400,0 / 404,-14 / 416,8 / 408,18) stands past the
        // rim, the chord rail clears it by 4 m, and the seam column never
        // feels it.
        const d = Math.hypot(x - 412, z - 8)
        if (d < 3.5) return 0.55 * 0.5 * (1 + Math.cos(Math.PI * d / 3.5))
        return 0                                       // the infield clay — flat
    }
    if (m2 <= 1) return RING9.h * ss(RING9.in, 1, m2)   // the bank — up to the lip
    return RING9.h * (1 - ss(1, RING9.out, m2))         // the pour — down to flat
}

/** The speedway's gradient — park8GradAt's central-difference law on
 *  park9Height. */
export function park9GradAt(x, z) {
    const e = 0.22
    return {
        gx: (park9Height(x + e, z) - park9Height(x - e, z)) / (2 * e),
        gz: (park9Height(x, z + e) - park9Height(x, z - e)) / (2 * e),
    }
}

/** The speedway's baked shading — park8ShadeAt's ring-curvature law on
 *  park9Height (VISUAL ONLY, the sim never sees it): the bank ages by its
 *  own curvature, the lip's crest reading where the noon sun pools on the
 *  smoothstep's zero grade. */
export function park9ShadeAt(x, z) {
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += park9Height(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * park9Height(x, z)) / 8
    return 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
}

/** The amphitheatre's surface height at (x, z). The same helper laws (band/
 *  ss), a different park: the stage's crisp box at the west end, the tiers'
 *  radial step bands on the bowl's eastern half — everything else flat
 *  apron. Pure and deterministic like all ten fields; flat 0 at the seam
 *  column (432), west of the stage's own fade and the tiers' reach. */
export function park10Height(x, z) {
    let h = 0
    // The stage — the theatre's own box: the crisp 0.9 over the apron's flat
    // (the footings' law, the stoops' own read): pop onto it, stall its lip.
    if (x > STAGE10.x0 - 0.6 && x < STAGE10.x1 + 0.6 && z > STAGE10.z0 - 0.6 && z < STAGE10.z1 + 0.6) {
        h = Math.max(h, STAGE10.h * band(x, STAGE10.x0 - 0.6, STAGE10.x0, STAGE10.x1, STAGE10.x1 + 0.6) *
            band(z, STAGE10.z0 - 0.6, STAGE10.z0, STAGE10.z1, STAGE10.z1 + 0.6))
    }
    // #11231 — the podium's slabs and the gate's piers: boxes of the stage's
    // own law on the south apron's flat — the line the drop-in faces and the
    // silhouette at its end, clear of the tiers' reach and the stage's box.
    if (x > PODIUM10.x0 - 0.6 && x < PODIUM10.x1 + 0.6 && z > PODIUM10.segs[0][0] - 0.6 && z < PODIUM10.segs[2][1] + 0.6) {
        for (const [z0, z1] of PODIUM10.segs) {
            if (z > z0 - 0.6 && z < z1 + 0.6) {
                h = Math.max(h, PODIUM10.h * band(x, PODIUM10.x0 - 0.6, PODIUM10.x0, PODIUM10.x1, PODIUM10.x1 + 0.6) *
                    band(z, z0 - 0.6, z0, z1, z1 + 0.6))
            }
        }
    }
    if (x > GATE10.x0w - 0.6 && x < GATE10.x1e + 0.6 && z > GATE10.z0 - 0.6 && z < GATE10.z1 + 0.6) {
        const pier = Math.max(
            band(x, GATE10.x0w - 0.6, GATE10.x0w, GATE10.x1w, GATE10.x1w + 0.6),
            band(x, GATE10.x0e - 0.6, GATE10.x0e, GATE10.x1e, GATE10.x1e + 0.6))
        h = Math.max(h, GATE10.h * pier * band(z, GATE10.z0 - 0.6, GATE10.z0, GATE10.z1, GATE10.z1 + 0.6))
    }
    // The tiers — the crescents: each a radial band around the orchestra
    // point on the bowl's eastern half (x ≥ ARC10.x), the crest's own 0.6 m
    // step fades (the shared radii compose through max() the way the terrace
    // chain's caps did — the upper tier wins each junction), and the roll-on
    // law at the diameter line: the crescents ramp up from the flat over 3 m,
    // so the bowl's ends are slopes, never walls. The top rim's outer face
    // (d 26..26.6, 4.5 m down) is the launch.
    if (x >= ARC10.x) {
        const d = Math.hypot(x - ARC10.x, z - ARC10.z)
        const roll = ss(ARC10.x, ARC10.x + ARC10.roll, x)
        if (roll > 0) {
            for (const t of TIERS10) {
                if (d > t.r0 - 0.6 && d < t.r1 + 0.6) {
                    h = Math.max(h, t.h * band(d, t.r0 - 0.6, t.r0, t.r1, t.r1 + 0.6) * roll)
                }
            }
        }
    }
    return h
}

/** The amphitheatre's gradient — park9GradAt's central-difference law on
 *  park10Height. */
export function park10GradAt(x, z) {
    const e = 0.22
    return {
        gx: (park10Height(x + e, z) - park10Height(x - e, z)) / (2 * e),
        gz: (park10Height(x, z + e) - park10Height(x, z - e)) / (2 * e),
    }
}

/** The amphitheatre's baked shading — park9ShadeAt's curvature law on
 *  park10Height (VISUAL ONLY, the sim never sees it): the tiers age by their
 *  own curvature, the rims' crests reading where the dusk sun pools on the
 *  smoothstep's zero grade. */
export function park10ShadeAt(x, z) {
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += park10Height(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * park10Height(x, z)) / 8
    return 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
}

/** The viaduct's surface height at (x, z). The same helper laws (band/ss),
 *  a different park: the climb's smoothstep, the deck's two crisp bands
 *  around the missing span, the piers' cap boxes — everything else the flat
 *  towpath. Pure and deterministic like all eleven fields; flat 0 at the seam
 *  column (480), west of the ramp's own foot. */
export function park11Height(x, z) {
    let h = 0
    // The climb — RAMP7's smoothstep law facing +x off the towpath's flat:
    // the foot's zero grade is the roll-on at the seam column, the crest's
    // zero grade hands the rider to the deck at 5.4.
    if (x > RAMP11.x0 - 1 && x < RAMP11.x1 + 1 && z > RAMP11.z0 - 1 && z < RAMP11.z1 + 1) {
        h = Math.max(h, RAMP11.h * ss(RAMP11.x0, RAMP11.x1, x) *
            band(z, RAMP11.z0 - 1, RAMP11.z0, RAMP11.z1, RAMP11.z1 + 1))
    }
    // The deck — the raised band, the first true second level: two crisp
    // bands around the missing span, the stage's own box law (the 0.6 fade
    // IS the crisp edge). The towpath reads through the break.
    for (const d of DECK11_BANDS) {
        if (x > d.x0 - 0.6 && x < d.x1 + 0.6 && z > DECK11.z0 - 0.6 && z < DECK11.z1 + 0.6) {
            h = Math.max(h, DECK11.h * band(x, d.x0 - 0.6, d.x0, d.x1, d.x1 + 0.6) *
                band(z, DECK11.z0 - 0.6, DECK11.z0, DECK11.z1, DECK11.z1 + 0.6))
        }
    }
    // The piers — the row of crisp boxes under the deck (the stage's own box
    // law): caps flush with the deck's top under it (max() — the deck wins
    // each junction), projecting 2 m past its edges everywhere — every pier
    // cap a ledge the line can hang on (the shelf's crisp outer edge the
    // stall). At the missing span the caps at 500 and 512 stand at the
    // shoulders: the launch and the landing.
    for (const p of PIERS11) {
        if (x > p.x0 - 0.6 && x < p.x1 + 0.6 && z > p.z0 - 0.6 && z < p.z1 + 0.6) {
            h = Math.max(h, p.h * band(x, p.x0 - 0.6, p.x0, p.x1, p.x1 + 0.6) *
                band(z, p.z0 - 0.6, p.z0, p.z1, p.z1 + 0.6))
        }
    }
    // #11229 — the iron gate: two crisp pylons on cap 524's shelf flanking the
    // pour-off (the campus gatehouse's own law, #11273 — towers flanking the
    // line's threshold; here steel at the deck's end, footing 0 to 11.0). The
    // legs stand clear of the deck band's ±5 so the pour's lip keeps its full
    // width; max() composes them over the cap's own 5.4.
    if (x > GATE11.x0 - 0.6 && x < GATE11.x1 + 0.6) {
        for (const [z0, z1] of [[GATE11.zN0, GATE11.zN1], [GATE11.zS0, GATE11.zS1]]) {
            if (z > z0 - 0.6 && z < z1 + 0.6) {
                h = Math.max(h, GATE11.h * band(x, GATE11.x0 - 0.6, GATE11.x0, GATE11.x1, GATE11.x1 + 0.6) *
                    band(z, z0 - 0.6, z0, z1, z1 + 0.6))
            }
        }
    }
    return h
}

/** The viaduct's gradient — park10GradAt's central-difference law on
 *  park11Height. */
export function park11GradAt(x, z) {
    const e = 0.22
    return {
        gx: (park11Height(x + e, z) - park11Height(x - e, z)) / (2 * e),
        gz: (park11Height(x, z + e) - park11Height(x, z - e)) / (2 * e),
    }
}

/** The viaduct's baked shading — park10ShadeAt's curvature law on
 *  park11Height (VISUAL ONLY, the sim never sees it): the caps' shelves age
 *  by their own curvature, the deck's crisp edges reading where the overcast
 *  lid pools no colour at all. */
export function park11ShadeAt(x, z) {
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += park11Height(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * park11Height(x, z)) / 8
    return 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
}

/** The baths' surface height at (x, z). The same helper laws (ss/band), a
 *  different park: the pool's smooth poured walls down to the flat tiled
 *  bottom, the deep end's own floor, the springboard's crisp launch lip —
 *  everything else the flat concourse. Pure and deterministic like all
 *  twelve fields; flat 0 at the seam column (528) — the pool's west wall
 *  starts 6 m east of it — and flat 0 at the park's east edge (the tank ends
 *  at 570). The first field that goes BELOW grade: the plaza's bowl's own
 *  negative-height read (the SECRET floor's proof) squared into a tank. */
export function park12Height(x, z) {
    let h = 0
    // The pool — the drained tank: the walls' smoothstep pour (zero grade at
    // the rim line, steepening inward over the 2.5 m band — the park's one
    // smooth pour), the depth law's profile (shallow shelf → flat bottom →
    // deep end), the plaza's bowl's own negative heights. min() against the
    // field — the tank is the ground's absence, and the concourse reads
    // through everywhere the pour has not reached.
    if (x > POOL12.x0 - 1 && x < POOL12.x1 + 1 && z > POOL12.z0 - 1 && z < POOL12.z1 + 1) {
        const inside = ss(POOL12.x0, POOL12.x0 + POOL12.wall, x) * (1 - ss(POOL12.x1 - POOL12.wall, POOL12.x1, x)) *
            ss(POOL12.z0, POOL12.z0 + POOL12.wall, z) * (1 - ss(POOL12.z1 - POOL12.wall, POOL12.z1, z))
        const d = POOL12.shallow + (POOL12.floor - POOL12.shallow) * ss(POOL12.x0, POOL12.x0 + 10, x) +
            (POOL12.deep - POOL12.floor) * ss(POOL12.x1 - 8, POOL12.x1 - 4, x)
        h = Math.min(h, -d * inside)
    }
    // The springboard — the deep end's launch lip: a crisp rise over the
    // local floor (the band's 0.6 fade IS the crisp edge), additive over the
    // tank's own ground — the plank reads as terrain, the lip throws. The
    // spring's own box sits wholly inside the pool, so the pour below it is
    // always the deep end's floor when this term wakes.
    if (x > SPRING12.x0 - 1 && x < SPRING12.x1 + 1 && z > SPRING12.z0 - 1 && z < SPRING12.z1 + 1) {
        h += SPRING12.rise * band(x, SPRING12.x0 - 0.6, SPRING12.x0, SPRING12.x1, SPRING12.x1 + 0.6) *
            band(z, SPRING12.z0 - 0.6, SPRING12.z0, SPRING12.z1, SPRING12.z1 + 0.6)
    }
    return h
}

/** The baths' gradient — park11GradAt's central-difference law on
 *  park12Height. */
export function park12GradAt(x, z) {
    const e = 0.22
    return {
        gx: (park12Height(x + e, z) - park12Height(x - e, z)) / (2 * e),
        gz: (park12Height(x, z + e) - park12Height(x, z - e)) / (2 * e),
    }
}

/** The baths' baked shading — park11ShadeAt's curvature law on park12Height
 *  (VISUAL ONLY, the sim never sees it): the tank ages by its own curvature,
 *  the bowl's poured walls and crisp lip reading where the raking light pools
 *  no colour at all. */
export function park12ShadeAt(x, z) {
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += park12Height(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * park12Height(x, z)) / 8
    return 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
}

// #11141 — THE CAMPUS: the thirteenth park, east of the baths. The baths'
// edge (576) is the seam; the park's first term (the hall's ramp) starts 6 m
// east of the seam column with the smoothstep's zero grade, so the parks are
// continuous by construction — the same law every prior park rode. The campus
// is the city's university at its east edge: the first BUILT park — discrete
// blocks the ground pours up into. A lecture hall of oxide-red brick (a banded
// plate) with a smoothstep ramp climbing its west face to the roof the line
// grinds; a dorm row low and long across the quad (a pour-deck — west pour
// up, flat deck, east pour down); and the campus's east wall with its gate
// standing open — a banded wall the ground raises across the east approach
// with a gate's gap left flat through it, the line's threshold and the
// reference set's continuous-line bar (a gap through a window) answered in the
// campus's own architecture. The quad's flat between them is the park's open
// ground; a low fountain plinth stands in it. Nothing is a prop the physics
// cannot read: every block, ramp, deck and wall is the field's own law.
export const PARK13 = {
    key: 'the-campus',
    name: 'THE CAMPUS',
    x0: 576, x1: 624, z0: -48, z1: 48,
}

// THE HALL: the lecture hall's block — the stacks' banded plate (crisp edges,
// the footing law), x 594..612 (18 m, the park's long axis), z −14..−2 (12 m),
// 2.4 m tall. The roof IS the line: the coping rail rides its north lip and the
// pour off its east end drops the rider to the apron. The height rides the
// ramp's climb law — a 2.4 m roof over a 14 m ramp is a 0.257 max grade, the
// HILL band (gm ≤ PUMP_HILL_SLOPE 0.30): the pump's hill tier (3.2) out-climbs
// the relieved slope gravity (#8520), so a slow rider walks the climb holding B
// and a cruise rider crests it coasting (measured: 6.5 m/s crests with ~2.7 to
// spare) — a transition grade (the old 4.5/12 = 0.56) would be a trap neither
// could climb (the viaduct's own 0.81 ramp is why its seat sits ON the deck).
export const HALL13 = { x0: 594, x1: 612, z0: -14, z1: -2, h: 2.4 }

// THE HALL'S RAMP: the west face's smoothstep climb — RAMP6/7's law, 14 m
// (x 580..594) rising 0→2.4 to the roof (max grade 0.257, the HILL band — the
// pump's hill tier climbs it, the cruise crests it). The foot's zero grade (4 m
// east of the seam) is the roll-on; the crest hands the rider to the roof at
// hall height.
export const RAMP13 = { x0: 580, x1: 594, z0: -14, z1: -2, h: 2.4 }

// THE DORM: the dorm row's pour-deck — x 594..614 (the deck's flat 598..614),
// z 6..12, 2.4 m tall. One expression carries the whole profile: the west pour
// (ss up over 4 m), the flat deck, the east pour (ss down over 4 m — the dump
// law inverted). The rider rolls east up the west pour, the deck's north coping
// carries a grind, the east pour drops them to the flat.
export const DORM13 = { x0: 594, x1: 614, z0: 6, z1: 12, h: 2.4, pour: 4 }

// THE GATE: the campus's east wall — a banded wall x 618..620 (2 m thick),
// 4.0 m tall, z −30..30, with the gate's gap left flat through it (z −12..−4,
// 8 m wide, centred on the line's own axis z −8 — the seat, the ramp, the roof
// and the gap all ride the same z, so the line is one straight shot east: the
// rider rolls through the gap and out the far side without a single steer). The
// wall is the campus's bound and the line's threshold. The jambs stand crisp at
// the gap's edges (the wall's own face — a barrier, never a climb); the wall's
// steep 0.6 m fades are the terminal's bearing-wall law (a wall, not a ramp).
export const GATE13 = { x0: 618, x1: 620, h: 4.0, z0: -30, z1: 30, gateZ0: -12, gateZ1: -4 }

// THE FOUNTAIN: the quad's low plinth — the mound law (MOUND6's elliptical
// dome), (602, 2), 2.5 m radius, 0.7 m tall. The quad's own furniture: the
// rider ollies it or rides around it; drained like the baths (no water —
// TIDAL RUSH owns the water), its stone ring the quad's compass.
export const FOUNT13 = { x: 602, z: 2, rx: 2.5, rz: 2.5, h: 0.7 }

// #11273 — THE GATEHOUSE and THE LIBRARY STEPS: Jon's 2026-12-25 look,
// verbatim: "The Campus opens on a bare slab between two blank walls"
// (#7803 item 2 — the drop-in's first five seconds held nothing worth riding
// toward). The slice's answer is the campus's own architecture at both ends
// of the line's axis. THE GATEHOUSE — two crisp 7.5 m towers flanking the
// gate's gap on the wall's west face (x 614..618, the gap's own jambs widened
// into towers): the portal the drop-in rides toward, the line's threshold made
// a room, the silhouette at the end of the axis. THE LIBRARY STEPS — the
// quad's grand stair (x 606..616, z 4 climbing north to the hall's south lip
// in six crisp 0.4 m bands): the jump line up the stair, the lip the top
// landing grinds, the hall's own architecture made ground. Both are boxes of
// the house law (the 0.6 fade, the footing's read) on the quad's own flat,
// clear of the fountain's dome and the frozen line's axis (z −8): the
// gatehouse flanks the gap the line rides through, the steps stand south of
// the roof the line grinds. Nothing is a prop the physics cannot read.
export const GATEHOUSE13 = { x0: 614, x1: 618, h: 7.5, zN0: -16, zN1: -12, zS0: -4, zS1: 0 }
export const STEPS13 = { x0: 606, x1: 616, zTop: -2, zBot: 4, h: 2.4, bands: 6 }

/** The campus' surface height at (x, z). The same helper laws (ss/band), a
 *  different park: the hall's banded plate and its smoothstep west ramp, the
 *  dorm's pour-deck (one expression — west pour, flat deck, east pour), the
 *  gate wall's gap left flat through it, the fountain's elliptical dome —
 *  everything else the flat quad. Pure and deterministic like all thirteen
 *  fields; flat 0 at the seam column (576) — the hall's ramp starts 4 m east
 *  of it — and flat 0 at the park's east edge (the gate ends at 620). */
export function park13Height(x, z) {
    let h = 0
    // The hall — the lecture hall's block: the stacks' banded plate (crisp
    // edges, the footing law), the roof the line grinds. max() against the
    // field — the block is the ground's presence.
    if (x > HALL13.x0 - 0.6 && x < HALL13.x1 + 0.6 && z > HALL13.z0 - 0.6 && z < HALL13.z1 + 0.6) {
        h = Math.max(h, HALL13.h * band(x, HALL13.x0 - 0.6, HALL13.x0, HALL13.x1, HALL13.x1 + 0.6) *
            band(z, HALL13.z0 - 0.6, HALL13.z0, HALL13.z1, HALL13.z1 + 0.6))
    }
    // The hall's ramp — the west face's smoothstep climb (RAMP6/7's law): the
    // foot's zero grade is the roll-on, the crest hands the rider to the roof
    // at hall height. max() against the plate — the two meet at the crest
    // column (594) and never stack (the deck's own law).
    if (x > RAMP13.x0 - 1 && x < RAMP13.x1 + 1 && z > RAMP13.z0 - 1 && z < RAMP13.z1 + 1) {
        h = Math.max(h, RAMP13.h * ss(RAMP13.x0, RAMP13.x1, x) *
            band(z, RAMP13.z0 - 1, RAMP13.z0, RAMP13.z1, RAMP13.z1 + 1))
    }
    // The dorm — the pour-deck: ONE expression carries the whole profile. The
    // west pour (ss up over the 4 m band), the flat deck, the east pour (ss
    // down over the 4 m band — the dump law inverted); the z band is the deck's
    // own width with the roll-on's ease. max() against the field.
    if (x > DORM13.x0 - 1 && x < DORM13.x1 + DORM13.pour + 1 && z > DORM13.z0 - 1 && z < DORM13.z1 + 1) {
        const zb = band(z, DORM13.z0 - 1, DORM13.z0, DORM13.z1, DORM13.z1 + 1)
        const profile = DORM13.h * ss(DORM13.x0, DORM13.x0 + DORM13.pour, x) *
            (1 - ss(DORM13.x1, DORM13.x1 + DORM13.pour, x))
        h = Math.max(h, profile * zb)
    }
    // The gate — the campus's east wall: the banded plate's own height where
    // the wall stands, flat 0 in the gate's gap (the threshold the line rides
    // through). The gap is the ground's absence — the wall's own face reads
    // crisp at the jambs (a barrier, never a climb; the terminal's law).
    if (x > GATE13.x0 - 0.6 && x < GATE13.x1 + 0.6 && z > GATE13.z0 && z < GATE13.z1) {
        const inGate = z > GATE13.gateZ0 && z < GATE13.gateZ1
        if (!inGate) h = Math.max(h, GATE13.h * band(x, GATE13.x0 - 0.6, GATE13.x0, GATE13.x1, GATE13.x1 + 0.6))
    }
    // #11273 — the gatehouse towers: the gap's jambs widened into towers,
    // crisp as the wall's own law (the 0.6 fades — a portal, never a climb).
    // max() against the field and the wall — the towers stand west of the
    // wall's own band and compose through it at the seam column.
    if (x > GATEHOUSE13.x0 - 0.6 && x < GATEHOUSE13.x1 + 0.6) {
        for (const [z0, z1] of [[GATEHOUSE13.zN0, GATEHOUSE13.zN1], [GATEHOUSE13.zS0, GATEHOUSE13.zS1]]) {
            if (z > z0 - 0.6 && z < z1 + 0.6) {
                h = Math.max(h, GATEHOUSE13.h * band(x, GATEHOUSE13.x0 - 0.6, GATEHOUSE13.x0, GATEHOUSE13.x1, GATEHOUSE13.x1 + 0.6) *
                    band(z, z0 - 0.6, z0, z1, z1 + 0.6))
            }
        }
    }
    // #11273 — the library steps: six crisp bands climbing the quad's south
    // apron to the hall's south lip (the stair the jump line climbs). Band k
    // tops at h·(k+1)/bands over its own 1 m tread; the top band's flat meets
    // the hall's south face at z −2 and never stacks (the deck's own law).
    if (x > STEPS13.x0 - 0.6 && x < STEPS13.x1 + 0.6 && z > STEPS13.zTop - 0.6 && z < STEPS13.zBot + 0.6) {
        const tread = (STEPS13.zBot - STEPS13.zTop) / STEPS13.bands
        for (let k = 0; k < STEPS13.bands; k++) {
            const z0 = STEPS13.zBot - (k + 1) * tread
            const z1 = z0 + tread
            if (z > z0 - 0.6 && z < z1 + 0.6) {
                const hk = STEPS13.h * (k + 1) / STEPS13.bands
                h = Math.max(h, hk * band(x, STEPS13.x0 - 0.6, STEPS13.x0, STEPS13.x1, STEPS13.x1 + 0.6) *
                    band(z, z0 - 0.6, z0, z1, z1 + 0.6))
            }
        }
    }
    // The fountain — the quad's plinth: the mound law's elliptical dome,
    // additive over the flat (the quad's own furniture, clear of every block).
    const m2 = ((x - FOUNT13.x) / FOUNT13.rx) ** 2 + ((z - FOUNT13.z) / FOUNT13.rz) ** 2
    if (m2 < 1) h += FOUNT13.h * Math.pow(1 - m2, 0.7)
    return h
}

/** The campus' gradient — park12GradAt's central-difference law on
 *  park13Height. */
export function park13GradAt(x, z) {
    const e = 0.22
    return {
        gx: (park13Height(x + e, z) - park13Height(x - e, z)) / (2 * e),
        gz: (park13Height(x, z + e) - park13Height(x, z - e)) / (2 * e),
    }
}

/** The campus' baked shading — park12ShadeAt's curvature law on park13Height
 *  (VISUAL ONLY, the sim never sees it): the campus ages by its own curvature,
 *  the blocks' crisp edges and the gate's jambs reading where the raking light
 *  pools no colour at all. */
export function park13ShadeAt(x, z) {
    const R = 1.7
    let s = 0
    for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4
        s += park13Height(x + Math.cos(a) * R, z + Math.sin(a) * R)
    }
    const conc = (s - 8 * park13Height(x, z)) / 8
    return 1 - Math.min(0.26, Math.max(0, conc * 0.7)) + Math.min(0.08, Math.max(0, -conc * 0.7))
}

export function railAt(rail, t) {
    return {
        x: rail.ax + (rail.bx - rail.ax) * t,
        y: rail.ay + (rail.by - rail.ay) * t,
        z: rail.az + (rail.bz - rail.az) * t,
    }
}
export function railLen(rail) {
    return Math.hypot(rail.bx - rail.ax, rail.bz - rail.az)
}

/** Closest point on a rail's horizontal projection; t is the parametre. */
export function railClosest(rail, x, z) {
    const dx = rail.bx - rail.ax, dz = rail.bz - rail.az
    const L2 = dx * dx + dz * dz
    let t = L2 === 0 ? 0 : ((x - rail.ax) * dx + (z - rail.az) * dz) / L2
    t = Math.max(0, Math.min(1, t))
    const px = rail.ax + dx * t, pz = rail.az + dz * t
    return { t, d: Math.hypot(x - px, z - pz) }
}

// The kicker lip and the north landing — the arrow's gap anchors (full law
// at "The objective line" below). Declared BEFORE the letters because since
// slice 60 the pop letter hangs on this row: the objective table references
// these points, so the K↔gap relation is structural, not by comment — and
// since slice 80 (#4583 C) it is a LINE share: K rides the anchor's row,
// the arrow keeps the point.
export const GAP_LIP = { x: 4, z: 3.2, y: parkHeight(4, 3.2) + 1.0 }
export const GAP_LAND = { x: 5, z: 12.0, y: parkHeight(5, 12.0) + 1.0 }

// ── Letters S-K-A-T-E — spell the drain (#3941 slices 59 + 60) ───────────
// The keys are free; the positions are physical facts. The park's drain
// flows drop-in → the pop → north landing → pipe-floor plate → exit
// run-out, and every driven line (WP, WP_RAIL, WP_SPOT, WP_V3) rides that
// order, so the keys now read S-K-A-T-E left-to-right as you skate it —
// the strip lights slot 1,2,3,4,5 in a clean run, and the word closes on
// the exit blast. Nothing else moves: the sim pays +50 per letter
// identity-free and search.js counts letters without naming them, so the
// relabel is physics-invisible — the witness/searched pins stand
// byte-identical BY CONSTRUCTION (grindcheck proves it).
// S is earned, not gifted: old S sat 0.9 m from the rider at t0 — banked
// free on the spawn pad, the word's first letter before the run began. It
// now floats 1.1 m above the drop-in face, 6.4 m from the pad — beyond
// LETTER_R — so the word only starts when you commit to the ramp.
// Slice 60 times the middle letter to its trick: K left the run-up lane
// (t215 — banked while still rolling INTO the takeoff) for the lip itself.
// K rode GAP_LIP — the pop point — so the strip lit the instant you committed
// to the gap, and S-K-A read drop-in, pop, land. A failed try that drops into
// the trench still crosses the lip and banks K; the second run-up re-aims at it
// like everything else at the lip (slice 58's law, one spot for both).
// Slice 80 (#4583 C) swapped the POINT for the LINE: THPS never double-paints
// a spot — the objective arrow owns its anchor. K now rides the lip's ROW
// (z ≡ GAP_LIP.z) half a metre down it from the anchor, so the arrow marks the
// pop commit at (4, 3.2) while the letter sits beside it on the same line
// every driven loop pops along (grindsites phase 0: v0–v6 all cross z 3.2 near
// x 4). Measured: the strip still lights at commitment — t262, nine ticks
// ahead of the pop, seed-invariant — and every pin stands (witness 19530/t1035,
// searched 33594/t2894 five seeds, RIM 18970/t1238).
export const LETTERS = [
    { k: 'S', x: 5.8, z: -25, y: parkHeight(5.8, -25) + 1.1 },  // mid drop-in — the commit
    { k: 'K', x: GAP_LIP.x + 0.5, z: GAP_LIP.z, y: parkHeight(GAP_LIP.x + 0.5, GAP_LIP.z) + 1.0 },  // the pop — K rides the lip LINE beside the anchor (#4583 slice 80)
    { k: 'A', x: 5, z: 13, y: 1.1 },                             // north landing, past the trench
    { k: 'T', x: -35, z: -3.8, y: -2.8 + 1.1 },                  // pipe-floor plate — the deep commit
    { k: 'E', x: -12, z: -1, y: 1.1 },                           // exit run-out — closes at speed
]

// ── The word moves house (#3941 slice 61) ──────────────────────────────────
// THPS charges a new session a park that has SHIFTED: the objectives are the
// same five, but they sit in new places, so every restart re-teaches where the
// word lives. Slice 61 opened the machinery with the one UNANCHORED tenant: S
// is the letter no driven line anchors (grindcheck's eleven-anchor law pins
// K, A, T and E into WP/WP_RAIL/WP_SPOT/WP_V3 through LIT), so back then S
// was the only spot that could move without bending a
// line — and a ride that does not bend keeps every pin: witness 19530/t1035
// and searched 33594/t2894 stand byte-identical on ALL layouts (S banks early
// or late, +50 identity-free, and the bank tick never feeds a decision).
// The layouts: three honest moments on the drop-in face, each measured on the
// witness line, five seeds invariant —
//   THE TIP   — just off the roll-over, the word opens the INSTANT you commit
//               (t29: 13 m down the face, past the spawn's reach by any law);
//   THE DRAIN — slice 59's mid-descent home (t72);
//   THE FOOT  — the ramp's foot, earned all the way down (t102).
// A session picks its layout from its own seed (seed % 3) — pure, replayable,
// share-codec-clean: a line replayed from seed re-reads the same spots the run
// was skated on, no extra state in the save.
//
// ── Slice 62: the WHOLE word shifts (#3941) ──────────────────────────────
// Slice 61 moved the only UNANCHORED tenant; slice 62 rotates the anchored
// letters the same honest way. The trick is that letters never had to pull the
// LINE toward them — they sit where the frozen witness line physically passes
// (measured ticks on 19530/t1035): every station here is a point the driven
// drain crosses, so physics, both pins (witness 19530/t1035, searched
// 33594/t2894) and the win tick ride byte-identical on all three layouts.
// What rotates is what the park ASKS you to hit, and where the word lives.
// Two laws survive the rotation by design:
//   · THE WORD READS ALONG THE DRAIN — every lease spells S-K-A-T-E in ride
//     order (slice 59's promise, kept per-layout);
//   · K MARKS A COMMITTED MOMENT — the lip ROW at home (slice 80 slid it 0.5 m
//     down the takeoff line off the anchor point, so the arrow keeps the point
//     to itself), the POINT at FOOT (K rides GAP_LIP structurally, #4583 B) and
//     the LANDING at TIP (K rides GAP_LAND structurally). Never
//     mid-lane: that was slice 60's finding, and it holds in every lease —
//     only the flavor of commitment changes.
// TIP's word moves ≥ 25 ticks from its home tick at every letter (min pair
// S 30), and FOOT sits ≥ 25 ticks from TIP's stamps at every letter — three
// leases, three words, three cadences; every letter is at a new spot everywhere
// except E (which holds the door) — the WHOLE word shifts.
// Stations (the bank loop rides the GROUNDED path, so every station sits where
// a board is actually on the deck on EVERY driven line — witness v0, thinking
// v3, SPOT loop v5 — never mid-air):
//   THE DRAIN — home: face t72 · lip t262 (slice 80: K sits 0.5 m down the
//               lip row, one tick later than the anchor crossed at t261) ·
//               north landing t332 · pipe floor
//               t868 · exit t1034. Layout 0 IS the exported LETTERS object —
//               every pre-61 anchor law, stamp law and pin stands untouched.
//   THE TIP   — the word opens the instant you commit and then flows the
//               whole circuit: tip t29 (S, slice 61) · THE LANDING t331 —
//               K rides GAP_LAND (structural, the slice-57 constant; the
//               pop's payoff spot) · THE FLOOR — A on the plate's EAST lip,
//               the deep commit (#9560: a spot of its own, one metre off home
//               T's row — the plate's name is the plate's band) · THE RAIL
//               t911 — the pipe-exit lip that
//               aims the diagonal · exit.
//   THE FOOT  — the same descent, opened at the other end of the ramp: foot
//               t102 — S earned all the way down the face, 73 ticks behind the
//               TIP's instant commit · lip · landing deck · floor · exit.
//               UPDATE #3941 slice 79 (#4583 B): FOOT and TIP no longer share
//               K/A/T. FOOT re-hangs the drain's OWN committed crossings —
//               K LIP t261 — so each lease reads a distinct word at distinct
//               moments (FOOT sits ≥25 ticks from
//               TIP's stamps at EVERY letter). UPDATE #9560: FOOT's A and T
//               left the home rows — A takes the deck's west corner (4,12), T
//               the plate's south lip (-35.5,-4.5) — and TIP's A took the
//               plate's east lip (-34,-3.8), so no two leases share a station
//               point anywhere but the door. Why the drains' crossings and
//               not v6's new rim ground: measured on every loop
//               (scripts/grindsites.mjs) — the SPOT loop v5 never touches the
//               backside strip at all, and the thinker v3 bottoms out at
//               z ≈ −4.8 above it, while the flats bands split per loop (v0
//               hugs z −2.2, v5 crawls z +1.4, v6 mid at −1.4) and the only
//               ground every line shares is the door's own doorstep — inside
//               E's 25-tick spacing. Rim letters would leave loops that cannot
//               spell the word; the drain crossings are the ground every line
//               CAN answer. Landing → floor → rail → door is
// the grounded descent every line shares. The win is order-free (slice 24),
// the drain spell is not.
// E holds the door in every lease — the closing letter stays on the exit
// blast, so the win fires at the same tick everywhere and the score freeze
// (identity-free banks, +50×5) never moved. All stations sit on GROUNDED
// crossings of both driven lines — the bank loop rides the grounded path,
// and neither line touches down over the trench.
// ── READ YOUR LEASE (#3941 slice 63) ───────────────────────────────────────
// THPS reads you the objectives BEFORE the session — this table says out loud
// where slice 62 quietly moved the word. Each lease carries a five-station
// ROSTER beside its letters, and the names are NOT free: stationName() below
// derives every name from PHYSICS CONSTANTS (the exit row identity, GAP_LIP,
// the landing-deck band around GAP_LAND, the pipe floor and pipe-exit lip,
// the drop-in-face z bands), and grindcheck WORDS63 pins spots[j] ===
// stationName(station[j]) on every lease — painted name == steered spot.
export const SESSIONS = [
    {
        tag: 'THE DRAIN',
        spots: ['DRAIN', 'LIP', 'LAND', 'FLOOR', 'DOOR'],
        s: LETTERS,
    },
    {
        tag: 'THE TIP',
        spots: ['TIP', 'LAND', 'FLOOR', 'RAIL', 'DOOR'],
        s: [
            { k: 'S', x: 5.4, z: -28.5, y: parkHeight(5.4, -28.5) + 1.1 },   // t29 — just off the roll-over
            { k: 'K', x: GAP_LAND.x, z: GAP_LAND.z, y: GAP_LAND.y },           // t331 — THE LANDING (structural: GAP_LAND)
            { k: 'A', x: -34, z: -3.8, y: -2.8 + 1.1 },                         // #9560: the plate's EAST lip — a spot of its own, one metre off home T's row (#9560)
            { k: 'T', x: -27, z: -2.7, y: parkHeight(-27, -2.7) + 1.1 },        // t911 — THE RAIL — pipe-exit lip
            LETTERS[4],                                                          // THE exit — E holds the door
        ],
    },
    {
        tag: 'THE FOOT',
        spots: ['FOOT', 'LIP', 'LAND', 'FLOOR', 'DOOR'],
        s: [
            { k: 'S', x: 6.2, z: -21.8, y: parkHeight(6.2, -21.8) + 1.1 },   // t102 — earned all the way down
            { k: 'K', x: GAP_LIP.x, z: GAP_LIP.z, y: GAP_LIP.y },              // t261 — THE LIP (structural: GAP_LIP — the pop commit, re-hung deeper)
            { k: 'A', x: 4, z: 12, y: 1.1 },                                    // #9560: the deck's west corner — a spot of its own, off home A's row (#9560)
            { k: 'T', x: -35.5, z: -4.5, y: -2.8 + 1.1 },                        // #9560: the plate's SOUTH lip — a spot of its own, off home T's row (the v2 manual line never reaches the west lip — measured) (#9560)
            LETTERS[4],                                                          // THE exit — E holds the door
        ],
    },
]
export const lettersAt = (seed) => SESSIONS[(seed >>> 0) % SESSIONS.length].s
export const sessionTagAt = (seed) => SESSIONS[(seed >>> 0) % SESSIONS.length].tag

// #3941 slice 63 — READ YOUR LEASE. A station's NAME is a physical fact, not
// a label choice: each rule below keys off a constant the sim itself steers by
// (or the measured band a driven line crosses), so a roster that lies about a
// station is structurally impossible while the letters stay honest — and
// grindcheck WORDS63 asserts spots[j] === stationName(station[j]) per lease.
//   DOOR  — the exit row itself (object identity with LETTERS[4], the door E
//           holds in every lease);
//   LIP   — the kicker's pop ROW: GAP_LIP's z-line (slice 57's takeoff
//           constant), within half a metre of the anchor column — home K rides
//           the line 0.5 m down it (#4583 slice 80), FOOT sits on the anchor
//           itself (#4583 B);
//   FLOOR / RAIL — the pipe floor plate (the band around -35,-3.8 — the
//           deepest commit the line reaches; #9560 widened the plate's name to
//           its own 1.5 m band so the lease stations sitting on the plate's
//           lips read FLOOR too) and the pipe-exit lip (-27,-2.7, the rail
//           that aims the diagonal to the door) — the two measured descent
//           crossings;
//   LAND  — the north landing deck: the z-band that holds GAP_LAND (z 12, the
//           paid-landing constant) and the home A row (z 13) — the same deck
//           crossing, 1 m of paint apart;
//   TIP / DRAIN / FOOT — the drop-in face split where the word has been
//           measured to light: past the roll-over (t29, z < −27), mid-descent
//           (t72, −27 ≤ z < −23), the foot earned all the way down (t102,
//           z ≥ −23). The bands ARE the three leases' S stations.
export const LAND_Z0 = 11
export const LAND_Z1 = 13.5
export const FACE_TIP_Z = -27
export const FACE_FOOT_Z = -23
export const PIPE_FLOOR = { x: -35, z: -3.8 }
export const PIPE_RAIL = { x: -27, z: -2.7 }
export const stationName = (L) => {
    if (L.x === LETTERS[4].x && L.z === LETTERS[4].z) return 'DOOR'
    if (Math.abs(L.z - GAP_LIP.z) < 0.05 && Math.abs(L.x - GAP_LIP.x) <= 0.55) return 'LIP'
    if (Math.abs(L.x - PIPE_FLOOR.x) <= 1.5 && Math.abs(L.z - PIPE_FLOOR.z) <= 1.5) return 'FLOOR'
    if (Math.abs(L.x - PIPE_RAIL.x) < 0.05 && Math.abs(L.z - PIPE_RAIL.z) < 0.05) return 'RAIL'
    if (L.x >= 4 && L.z >= LAND_Z0 && L.z <= LAND_Z1) return 'LAND'
    return L.z < FACE_TIP_Z ? 'TIP' : L.z < FACE_FOOT_Z ? 'DRAIN' : 'FOOT'
}

// The drop-in card's text, pure and seed-derived like the layout itself:
// a replayed seed reads the same card it skate'd on. Line = the whole word,
// key by station, in ride order — 43 chars worst case, phone-width safe.
export const leaseCallAt = (seed) => {
    const g = SESSIONS[(seed >>> 0) % SESSIONS.length]
    return { tag: g.tag, line: g.s.map((L, j) => `${L.k} ${g.spots[j]}`).join(' · ') }
}

// #3941 slice 71 — WHO MOVED? The drop-in spell (index.jsx) lights the SKATE
// chip letter by letter as the card's roster reveals, and each letter's colour
// must tell the truth about the lease: moved = the letter sits at a different
// spot than its home row this seed; held = same spot as home. The flags are
// table facts, not style: lease 0 IS the exported LETTERS rows (identity by
// slice 61), so DRAIN has ZERO movers; TIP re-sits S-K-A-T (slice 62) and
// reads [S,K,A,T] moved; FOOT re-hangs the drain and read [S,K] until #9560
// moved its A off home A's row (the deck's west corner) and its T off home T's
// row (the plate's west lip) — FOOT now reads [S,K,A,T] too, and slice 80's
// line-swap had already moved home K off the anchor point FOOT still rides. The
// chip can never claim a move that the table denies, and hide one the table
// made — grindcheck WORDS71 pins the pattern per lease and the equality to
// the coordinates. Pure seed math like leaseCallAt; the sim never sees it.
export const leaseMoversAt = (seed) => {
    const g = SESSIONS[(seed >>> 0) % SESSIONS.length]
    return g.s.map((L, j) => L.x !== LETTERS[j].x || L.z !== LETTERS[j].z)
}

// #3941 slice 64 — TEACH BY RIDING. THPS marks its objectives IN the park,
// not just on the objective screen — so the lease's five words are painted
// on the deck AT the physics spot of their station. The table is the card's
// own seed math one notch further: positions are the SESSIONS letters objects
// (byte-identical to lettersAt — same rows, same numbers, so painted ==
// steered BY CONSTRUCTION), and each word is the roster name, which WORDS63
// already pins to stationName(that spot) — painted == named. Pure seed math
// like leaseCallAt: a replayed seed skate'd the same paint it read on.
// The words of all three leases draw from eight cans: DRAIN LIP LAND FLOOR
// DOOR TIP RAIL FOOT — grindcheck WORDS64 shelves them.
export const PAINT_CANS = ['DRAIN', 'LIP', 'LAND', 'FLOOR', 'DOOR', 'TIP', 'RAIL', 'FOOT']
// #3941 slice 65 — READ IT FROM THE SADDLE. Slice 64 faced every word north,
// which suits the five north-flowing stations (drop-in face, lip, landing) but
// leaves the east-west legs side-on: THE FLOOR is ridden WEST (the line drives
// to the far coping and out of the pipe) and THE DOOR sits on an eastbound
// run-out, so those riders crossed their word along its baseline. The bake's
// frame (art.js) is text-up = travel direction, reading axis = the rider's
// right, upright for anyone looking along the line — so per station, yaw is
// simply the ride heading: the vector from the PREVIOUS station to this one
// (the lease spells its spots in ride order, and the WP legs measure the same
// way: WP i4→i5 drives west into the floor, i5→i6 east out of the pipe, and
// WORDS65 cross-checks the signs). j = 0 has no previous station — its
// approach is the roll-over at the drop-in crest, the coping line the park
// declares at z −29.5 (deckedge) in the face lane x 5–6 — so the crest is the
// virtual first waypoint. Pure seed math like the rest: replay reads the paint
// it skate'd; the sim never sees yaw, both pins byte-identical.
export const DROPIN_CREST = { x: 5.5, z: -29.5 }
// #3941 slice 66 — PER-PASS YAW. Slice 65's headings are station VECTORS —
// straight lines between two named spots. The driven line carves, so the
// saddle knew what the table didn't: at THE FLOOR the rider banks grounded at
// y −2.8 doing 11.2 m/s already driving EAST — the pipe runs along z and the
// floor letter sits ON the U-turn, so the deep commit is ridden out, not in
// (slice 65's A→T vector says −111.8°, WP's own i4→i5 leg −101.9°, the live
// witness +75.6°). The refinement is the ride itself: SADDLE_YAWS[j][layout]
// holds the sim's `heading` (cos,sin frame, converted π/2 − h into the
// paint's (sin,cos) frame) frozen at the WORDS62 bank tick of the witness —
// the exact moment the letter banks at that station. Seed-invariant per
// layout (measured identical on 19530/3/33594, 7/1, 5/2), so it stays pure
// seed math: a replayed seed reads the same turn it skate'd. The station
// vectors it replaces (DROPIN_CREST above) stand as a law-confirmed
// approximation for the north-flowing words (all agree within ~0.15 rad;
// FLOOR was the lie). grindcheck WORDS66 re-drives every lease and pins the
// table to the live saddle at each bank (±0.01 rad) — the constants cannot
// rot; physics re-audits them every run. sim.js never mentions yaw, so the
// witness 20896/t1044 and searched 36530/t2672 pins stay byte-identical.
export const SADDLE_YAWS = [
    // THE DRAIN — S@t44 · K@t235 · A@t306 · T@t867 · E@t1023 (slice 80 slid K
    // half a metre down the lip row; #7800 momentum re-timed the bank; #8322
    // moved T/FLOOR 1.319383 → 1.280046 — the U-turn spend is caught a step
    // later on the faster line). #8520 FOLD re-ground: ROLL 0.012 + the hill
    // relief band moved every bank tick again (S 69→44, K 252→235, A 322→306,
    // T 890→867, E 1045→1023) and the headings with them — A drifts the most
    // (0.119 rad: the bank fires 16 ticks earlier, mid U-turn spend), FLOOR
    // 0.038, the rest ≤ 0.002. Re-derived by scripts/gcsaddle.mjs (the laws'
    // own witness drive), WORDS66 re-audits it every run. #9575 FLAT COAST
    // re-ground: the coast feed re-timed every bank (S@44 K@234 A@304 T@857
    // E@1009) — A rides with K now (0.008715: the bank fires 10 ticks
    // earlier, so the U-turn spend is shorter at the catch).
    [-0.069619, 0.008715, 0.008715, 1.317733, 1.552733],
    // THE TIP — S@t14 · K@t303 · A@t872 · T@t915 · E@t1023 (#9560: TIP's A took
    // the plate's east lip (-34,-3.8)). #8322: the A/FLOOR heading fell to meet
    // the T/RAIL one (1.319383/1.280216 → 1.280046 both — the faster line
    // spends the U-turn before the rail bank). #8520 fold: under the folded feed
    // they separate again (A 1.317733 / T 1.278567). #9560 re-ground (gcsaddle):
    // A's bank fires 5 ticks later (867→872) but the floor stays flat east, so
    // the A heading holds 1.317733 — the row is byte-identical to the #8520 fold.
    [-0.030452, 0.047881, 1.317733, 1.278567, 1.552733],
    // THE FOOT — S@t70 · K@t235 · A@t303 · T@t861 · E@t1023 (#9560: FOOT's A
    // took the deck's west corner (4,12), its T the plate's south lip
    // (-35.5,-4.5) — no two leases share a station point but the door). #8322:
    // the K/LIP crossing now measures the same flat heading as the drain's.
    // #8520 fold: K banks on the lip row's flat. #9560 re-ground (gcsaddle):
    // A's bank fires 3 ticks earlier (306→303), mid U-turn spend — the heading
    // drifts 0.117 rad, the same A-drift #8520 measured; T's bank moves 867→861
    // but the plate floor stays flat east through the spend, so T holds 1.317733.
    [-0.069619, 0.008715, 0.047881, 1.317733, 1.552733],
]
// #3941 slice 67 — BEND IT LIKE THE LINE. A frozen yaw is one angle, but the
// driven line CARVES across the plate: off the witness, the saddle turns 11.2°
// while the rider crosses THE LAND (the landing carve keeps curving after the
// paid bank), ~9° across THE RAIL, and dead 0° across the drop-in faces, the
// lip and the floor — the U-turn's wide part spends itself over 14 m of pipe,
// not under the word. So each word carries FIVE headings, one per v-row of the
// plate: SADDLE_ARCS[layout][j][k] is the paint-frame heading (π/2 − h) at
// flow station ARC_D[k] metres along the word's text-up axis (+ = ahead, the
// direction the line rides over it), sampled at the tick the rider's position
// crosses that plane (bank ±40 window; a plane past the ride-end freeze takes
// the final approach heading — THE DOOR stops the line at itself, so its row
// is flat at the frozen value, which is what the rider watched all the way in).
// Seed-invariant per layout (measured identical to full precision on
// 19530/3/33594, 7/1, 5/2) — pure seed math like the rest; a replay bends
// over the same carve it skate'd. Note these are ABSOLUTE crossed headings,
// NOT deviations from SADDLE_YAWS: the bank fires at radius contact ~1.0–1.5 m
// BEFORE plate centre, so WORDS66's frozen value is the APPROACH heading while
// row k is the CROSSING heading (at THE LAND they differ by 0.35 rad — the
// carve between contact and centre). The mesh keeps posing at Y[j]; the
// geometry fans its rows by (arc[k] − yaw), so every slice-64/65/66 law and
// the deckPaint view-side bearing stand untouched. grindcheck WORDS67 re-drives
// the witness and audits every crossing plane against this table (±0.01 rad,
// 75 audited numbers), pins the bend where the line bends (LAND monotone,
// sweep ≥ 0.15 every lease) and the flat where it doesn't, and keeps both
// sim pins byte-identical — sim.js never mentions the arcs.
// #8322 re-ground: the stall-speed feed re-drove every crossing (the bill:
// scripts/gcsaddle.mjs). The faces, the lip and the floor stay dead flat
// (≤ 0.0002); RAIL keeps its ~9° sweep; LAND keeps 11.2° on DRAIN/FOOT with
// the U-turn's double step now at the FRONT of the plate (k0→k1 — the faster
// line spends it before centre) and 6.7° on TIP, whose landing crosses the
// first two planes ahead of the ±40 window (the rule's own fallback reads
// them at the late-window heading — observation, not invention).
// #8520 fold: the merged feed (ROLL 0.012 + the relief band, PUSH 2.0/11.0)
// re-drove every crossing again — LAND sweeps 13.5° on DRAIN/FOOT and 11.2°
// on TIP, and TIP's landing now crosses all five planes inside the window
// (the #8322 front-flat fallback no longer triggers); RAIL keeps its 9.0°
// sweep; the faces, the lip and the floor stay flat (≤ 0.002), FLOOR's pose
// moves 0.038 with its bank tick. gcsaddle re-derived, WORDS67 re-audits.
export const ARC_D = [-0.36, -0.18, 0, 0.18, 0.36]
export const SADDLE_ARCS = [
    // THE DRAIN — rows S · K · A(LAND) · T(FLOOR) · E(DOOR)
    [
        [-0.069619, -0.069619, -0.069619, -0.069619, -0.069619],
        [0.087048, 0.087048, 0.087048, 0.087048, 0.087048],
        [-0.265452, -0.343785, -0.382952, -0.461285, -0.500452],
        [1.317733, 1.317733, 1.317733, 1.317733, 1.317733],
        [1.552733, 1.552733, 1.552733, 1.552733, 1.552733],
    ],
    // THE TIP
    [
        [-0.030452, -0.030452, -0.030452, -0.030452, -0.030452],
        [0.008715, -0.069619, -0.108785, -0.147952, -0.187119],
        [1.317733, 1.317733, 1.317733, 1.317733, 1.278567],
        [1.356900, 1.396067, 1.435233, 1.474400, 1.513567],
        [1.552733, 1.552733, 1.552733, 1.552733, 1.552733],
    ],
    // THE FOOT — rows S · K(LIP) · A(LAND) · T(FLOOR) · E(DOOR): the drain's
    // crossings under a foot-open word (#4583 B). #9560 re-ground (gcsaddle):
    // rows 1 (K/LIP) and 3 (T/FLOOR) still equal the DRAIN's — K did not move
    // and the plate floor stays flat east — but row 2 (A/LAND) is FOOT's own
    // now: A took the deck's west corner (4,12), so its five crossing planes
    // read the west-corner carve, not the drain's (5,13) landing row.
    [
        [-0.069619, -0.069619, -0.069619, -0.069619, -0.069619],
        [0.087048, 0.087048, 0.087048, 0.087048, 0.087048],
        [0.008715, -0.030452, -0.069619, -0.147952, -0.187119],
        [1.317733, 1.317733, 1.317733, 1.317733, 1.317733],
        [1.552733, 1.552733, 1.552733, 1.552733, 1.552733],
    ],
]
export const deckWordsAt = (seed) => {
    const li = (seed >>> 0) % SESSIONS.length
    const g = SESSIONS[li]
    const Y = SADDLE_YAWS[li]
    const A = SADDLE_ARCS[li]
    return g.s.map((L, j) => ({ k: L.k, x: L.x, z: L.z, word: g.spots[j], yaw: Y[j], arc: A[j] }))
}

// ── #3941 slice 72 — PREVIEW FLIGHT (THPS camera tour) ─────────────────────
// THPS2 flies you over the park before it hands you the board: every
// objective gets a beat, in ride order, framed the way the line reads it.
// The tour's five stops ARE the lease table (lettersAt coords — tour ==
// steered == painted by construction), each with a crane viewpoint standing
// TOUR_BACK metres PAST the station along its approach vector — the slice-65
// rule: the vector from the previous station, and the DROPIN_CREST roll-over
// for j = 0 — looking back at the trick. Past, not behind, is runway-marking
// grammar: paint puts a word's TOP toward the traffic it directs (slice 64's
// bake), so the face that reads is the side the line approaches FROM — the
// tour cam sits out on the line ahead and frames the word the way it reads.
// (Measured, not assumed: the first build stood behind and ground the words
// upside down — shot grindarc-tour.png is the witness this law now keeps.)
// The crane hovers TOUR_UP above the station, floored at parkHeight(view) +
// TOUR_CLEAR so the body can never sit inside the concrete it is filming
// (grindcheck TOURS72 re-derives every number from the returned table).
// Pure seed math like everything above: a replayed seed flies the same tour;
// the sim never sees any of it — both pins byte-identical BY CONSTRUCTION.
export const TOUR_BACK = 6.5    // m the viewpoint stands past the station along the approach
export const TOUR_UP = 3.4      // m above the station the crane hovers
export const TOUR_CLEAR = 1.2   // m of clear air the crane keeps off the ground
export const TOUR_DWELL = 0.7   // s a stop holds so the word reads
export const TOUR_FLY = 0.9     // s of eased travel between stops
export const TOUR_TOTAL = 5 * TOUR_DWELL + 4 * TOUR_FLY
// #3941 slice 82 — CURVE THE CRANE + SEED DWELL (#4611). Banked verbatim
// from slice 81's honest gap: "the fly leg is a linear glide between composed
// frames; the original THPS2 preview curves its crane path between beats…
// longer dwells on arc stops where the word lands late". Presentation-only:
// sim.js never imports any of it — both pins byte-identical BY CONSTRUCTION.
export const TOUR_ARC = 2.8           // m of lateral bow at mid-leg (peak at e = 0.5)
export const TOUR_ARC_LIFT = 1.0     // m of mid-leg climb — the crane crests between beats
// #3941 slice 83 — SHARPNESS-SCALED BOW (#4616 item 1): slice 82 bowed every
// fly leg a fixed TOUR_ARC, so a 1° bend arced like a 75° one. THPS2 eases
// the arc with the turn. The bend the sign already reads — |cross(w, C−A)| over
// |w|·|C−A| = sin of the corner the crane banks toward (same fallback chain:
// next corner, else where it came from, else straight) — becomes the amplitude
// law: scale = FLOOR + (1−FLOOR)·min(1, sin/SHARP). Measured on the three
// leases, corners are bimodal (sin ≈ 0.83–1.0 at the arcs, ≤ 0.18 on the
// run-ins), so SHARP = 0.5 puts every real arc at full bow and every straight
// leg at the floor — and the floor keeps straight legs BREATHING (0.98 m of
// bow, the slice-82 gap word for word: THPS2 never glides on a rail).
export const TOUR_ARC_FLOOR = 0.35   // fraction of TOUR_ARC a straight leg still bows
export const TOUR_ARC_SHARP = 0.5    // sin of the corner where the bow goes full
// #3941 slice 85 — LEAN THE PEAK (#4631): slice 82 bowed every leg with the
// symmetric sin(πe) — widest dead mid-leg, so the crane met the composed frame
// still sliding sideways. THPS2's flyover crests LATE: it swings wide, then
// tucks INTO the beat, arriving already settled. tourArcShape(e) is the same
// unit-height bell re-timed to peak at e = TOUR_ARC_PEAK: sin(π·e^p) with
// p = ln(0.5)/ln(peak) puts e^p through 0.5 exactly at the peak, keeps the
// shape ZERO at BOTH edges (segment ends stay byte-exact on the slice-81
// breathed poses — the dwell, the arrival cut and the drive's 0.3 m anchor
// never feel it), monotone up-then-down, never above 1. Both previews consume
// it through tourFlyPoseAt; the slice-83 sharpness scale multiplies on top.
export const TOUR_ARC_PEAK = 0.62
export const tourArcShapeAt = (e, q) => Math.sin(Math.PI * Math.pow(e, Math.log(0.5) / Math.log(q)))
export const tourArcShape = (e) => tourArcShapeAt(e, TOUR_ARC_PEAK)
export const TOUR_DWELL_MAX = 1.0    // s, the per-stop ceiling (slice-72 clock band)
export const TOUR_DWELL_ARC_K = 0.20 // s of extra hold per radian of paint arc
// #3941 slice 83 — SETTLING DWELL (#4616 item 2): the PAINT arc is not why
// every card lands late. A stop flown off a long chord arrives with more lag —
// the eased target sweeps ~50 m of park in 0.9 s on the run-in legs and the
// lerp eats the last meters — so the card READS late even on a straight word.
// Fold a measured-approach bonus in: chord (m) between the two BREATHED poses
// the crane just flew, × SET_K, capped so it stays a nudge, not a second
// dwell. (The issue's other axis — deep retreat — is law'd out here rather
// than guessed at: the stance puts every viewpoint rd = 7.3 m out, uniform
// across all three leases, so depth adds no settle variance this build.)
// Stop 0 arrives by CUT (camCut, instant) — no approach, no bonus.
export const TOUR_SET_K = 0.002      // s of extra hold per meter of fly-leg chord
export const TOUR_SET_MAX = 0.12     // s, ceiling on the settle bonus alone
export const TOUR_TOTAL_MAX = 8.0    // s, hard ceiling on a seed's whole tour (band top)
// #4555 polish pass — DWELL MARGIN: the preview films a 2.4 × 0.9 m plate
// (art.arcWordGeometry's half-extents, mirrored here as PLATE_HW/HH so the
// law and the builder share one size). Measured with the REAL camera before
// the fix, the plate's near corner kissed or buried the bottom frame line at
// dwells (0.89–1.46 across the eight seeds). Root cause: the crane stood on
// the word's BLIND side, looking back along the prev→this CHORD while the
// plate is baked to SADDLE_YAWS — at the arcs (up to ~75° apart) that view
// frames the back of the paint, and the near edge hangs below the frame line.
// The fix is the stance itself (see tourPathRawAt: traffic side, the word's
// own axis) plus the crisp settle in index (k 0.22 → 0.45, the beat lands ON
// the pose). Measured after: every dwelled corner on all 8 seeds sits at
// ≤ 0.93 of viewport height — the graze survived, thinner. #4587 deepens it:
// the dwell now BREATHES (TOUR_DOLLY retreat along the station→view axis,
// index.jsx brakes the fly leg onto the breathed pose), measured 0.76–0.84
// live, so TOUR_EDGE_TARGET tightens 0.93 → 0.87 — ≥ 0.13 of clean bottom
// frame for shake, cam-rig slide and phone chrome. PLATE_HW/HH +
// TOUR_EDGE_TARGET stay exported for grindcheck/grindarcdrive, which project
// the live corners at the BREATHED dwell pose and legislate the margin.
export const PLATE_HW = 1.2
export const PLATE_HH = 0.45
export const TOUR_EDGE_TARGET = 0.87
// #3941 slice 82 — SEED DWELL (#4611): each stop holds for
// TOUR_DWELL + a bonus proportional to the paint ARC at that station
// (|SADDLE_ARCS[li][j]| radians — the sharpness the word is drawn on).
// The arc stops are where the word lands late: the plate yaws hardest there,
// the settle takes longer, and slice 81 banked "longer dwells on arc stops
// where the word lands late" verbatim. Bonus capped so every stop stays in
// the slice-72 clock band (0.5–1.0 s); a per-seed limiter keeps the whole
// tour ≤ TOUR_TOTAL_MAX (8 s) even if a lease arrives all-arcs.
// #3941 slice 83 — settling dwell (#4616 item 2): the paint arc and the
// measured approach chord fold into ONE per-stop bonus, capped into the
// slice-72 band, then slice-82's seed limiter keeps the whole tour ≤ 8 s.
const tourDwellBonuses = (li, rows) => {
    let bonus = SESSIONS[li].s.map((_, j) => {
        const R = SADDLE_ARCS[li][j]
        const arc = R ? Math.max(...R.map(Math.abs)) : 0
        const p = tourBreathAt(rows[j])
        const chord = j > 0 ? Math.hypot(p.x - tourBreathAt(rows[j - 1]).x, p.z - tourBreathAt(rows[j - 1]).z) : 0   // stop 0 arrives by cut
        const settle = Math.min(chord * TOUR_SET_K, TOUR_SET_MAX)
        return Math.min(arc * TOUR_DWELL_ARC_K + settle, TOUR_DWELL_MAX - TOUR_DWELL)
    })
    const head = TOUR_TOTAL_MAX - TOUR_TOTAL
    const sum = bonus.reduce((t, b) => t + b, 0)
    if (head <= 0) return bonus.map(() => 0)
    if (sum > head) { const f = head / sum; bonus = bonus.map((b) => b * f) }
    return bonus
}
const tourPathRawAt = (seed) => {
    const li = (seed >>> 0) % SESSIONS.length
    const g = SESSIONS[li]
    const Y = SADDLE_YAWS[li]
    let px = DROPIN_CREST.x, pz = DROPIN_CREST.z
    const rows = g.s.map((L, j) => {
        let dx = L.x - px, dz = L.z - pz
        const d = Math.hypot(dx, dz) || 1
        dx /= d; dz /= d
        px = L.x; pz = L.z
        // #4555 polish — the chord lies at the arcs, AND the crane stood on
        // the word's blind side: the bake puts the text-top along the station's
        // refined heading (SADDLE_YAWS × local +z, slice 64/67), so the side
        // that READS is where the top projects HIGHER — the approach side, the
        // way the skater reads it rolling in (the slice-72 witness proved the
        // LETTER CARDS read; the PAINT plate flew its own word backwards, the
        // upside-down FLOOR the eye caught at the rim dwell). Stand on the
        // word's own axis, traffic side: the view looks back down the line the
        // word directs — runway grammar done right.
        dx = -Math.sin(Y[j]); dz = -Math.cos(Y[j])
        const cx = L.x + dx * TOUR_BACK, cz = L.z + dz * TOUR_BACK
        const cy = Math.max(L.y + TOUR_UP, parkHeight(cx, cz) + TOUR_CLEAR)
        return { k: L.k, word: g.spots[j], x: L.x, y: L.y, z: L.z, dx, dz, cx, cy, cz }
    })
    const DW = tourDwellBonuses(li, rows)   // #3941 slice 83 — needs the BREATHED chord
    return rows.map((s, j) => ({ ...s, dwell: TOUR_DWELL + DW[j] }))
}
export const tourPathAt = (seed) => tourPathRawAt(seed).map((s) => ({ k: s.k, word: s.word, x: s.x, y: s.y, z: s.z, cx: s.cx, cy: s.cy, cz: s.cz, dwell: s.dwell }))

// ── #3941 slice 73 — TOUR READ: frame low-third, keep the label off the trick
// THPS2's flyover never draws over what it shows you: the objective sits clean
// in the LOWER third of the frame while text rides off-axis. Slice 72 looked at
// station+0.9, which parked each station dead-centre — behind the attract title
// column (justify-centre: GRIND CITY, best line, mode buttons, stage line). So
// the tour look point lifts to station+TOUR_LOOK_LIFT: the lens tilts up, and
// the station slides down the frame. tourFrameAt projects each stop's SUBJECTS
// — the floating gold letter (TOUR_LETTER_FLOAT above the station, the same
// float buildLetters and the per-frame repose use) and the painted word (deck
// level) — at the NOMINAL crane pose, rebuilding the exact basis three.js `look-
// At` builds (forward = normalize(look−cam); up = normalize(ũ − f(ũ·f)) with
// ũ = +y) and answering screen fractions, 0 = top edge, 1 = bottom. The park's
// stations all sit high enough that the crane is TOUR_UP above the station it
// films on every lease, so the relative pose is uniform: measured, letters land
// at 0.707 and words at 0.757 — inside the low third, under the title column,
// clear of the pad zone (VirtualControls hides on attract). Pure seed math like
// the path itself; the sim never sees any of it.
export const TOUR_LOOK_LIFT = 3.0
export const TOUR_LETTER_FLOAT = 0.6
// #3941 slice 81 / #4587 — DWELL DOLLY: the stance fix alone left the plate's
// NEAR edge hanging 0.07 under the frame line at dwells (nominal corners
// 0.85–0.89 measured over 24 seeds × 5 stops). THPS2's flyover never holds
// still on a beat — it eases BACK while you read the trick, so the station
// expands into frame. Retreat TOUR_DOLLY m along the unit station→view axis
// across the dwell; tourFrameAt answers both endpoints so grindcheck
// legislates framing without a browser. Measured at full dolly near edge
// 0.747–0.765 (≥ 0.23 margin), letter 0.645, word 0.679 — still low-third,
// still under the title column. Pure seed math; the sim never sees it.
export const TOUR_DOLLY = 2.6
export const HALF_PLATE = 0.45   // m the word ribbon half-lengths along the line (art.HH)
export const tourFrameAt = (seed, fovDeg = 82, dolly = 0) => {
    const T = tourPathAt(seed)
    return T.map((s, j) => {
    // pose: retreat along the unit station→viewpoint axis by `dolly`, scaled by
    // the stop's own breath ratio (#4645 slice 97 — deeper where the arrival
    // crowned late; dolly = 0 answers the slice-73 nominal untouched)
    const dS = dolly * tourBreathScaleAt(T, j)
    let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
    const rd = Math.hypot(rx, ry, rz) || 1
    const cx = s.cx + (rx / rd) * dS, cy = s.cy + (ry / rd) * dS, cz = s.cz + (rz / rd) * dS
    let fx = s.x - cx, fy = s.y + TOUR_LOOK_LIFT - cy, fz = s.z - cz
    const fd = Math.hypot(fx, fy, fz) || 1
    fx /= fd; fy /= fd; fz /= fd
    let ux = -fx * fy, uy = 1 - fy * fy, uz = -fz * fy
    const ud = Math.hypot(ux, uy, uz) || 1
    ux /= ud; uy /= ud; uz /= ud
    const tan = Math.tan((fovDeg * Math.PI) / 360)
    const frac = (px, py, pz) => {
        const vx = px - cx, vy = py - cy, vz = pz - cz
        const fwd = vx * fx + vy * fy + vz * fz
        const upv = vx * ux + vy * uy + vz * uz
        return (1 - upv / (tan * fwd)) / 2
    }
    // near edge: the plate's crane-facing end — HALF_PLATE m toward the
    // viewpoint (horizontal, the line the ribbon lies along) at the DRAWN
    // mesh height, i.e. what actually sits nearest the bottom frame line.
    let hx = s.cx - s.x, hz = s.cz - s.z
    const hd = Math.hypot(hx, hz) || 1
    const nx2 = s.x + (hx / hd) * HALF_PLATE, nz2 = s.z + (hz / hd) * HALF_PLATE
    return {
        k: s.k, word: s.word,
        scale: tourBreathScaleAt(T, j),
        letter: frac(s.x, s.y + TOUR_LETTER_FLOAT, s.z),
        wordF: frac(s.x, s.y, s.z),
        near: frac(nx2, meshHeightAt(nx2, nz2), nz2),
    }
    })
}

// ── #3941 slice 82 — CURVE THE CRANE (#4611): the fly leg BANKS ───────────
// THPS2's flyover never travels in a straight line: the crane curves through
// the park between beats, banking toward the corner it is flying into. The
// fly-leg TARGET is the eased lerp between the two BREATHED poses (#4587)
// plus a lateral bow TOUR_ARC·shape(e) perpendicular to the CRANE chord
// (shape = tourArcShape, the slice-85 leaned bell), banked toward the next
// pose in the chain (fallback: the one just left,
// then +), plus a mid-leg climb TOUR_ARC_LIFT·shape(e), floored at drawn-mesh
// + TOUR_CLEAR so the curved path can never dive into the concrete it films.
// The corner is measured on the CHAIN OF BREATHED POSES — the line the crane
// actually flies. (Station ground points would lie: every viewpoint retreats
// ~9 m along its OWN word axis, so the crane chain turns where the deck
// chain does not.) shape(0)=shape(1)=0: segment edges still land exactly
// on the breathed poses — slice-81's breath and the drive's 0.3 m dwell
// anchor untouched. Pure seed math for the tour; for the recap flight the
// same helper consumes whichever stop chain the ride produced.
export const tourBreathAt = (s, dolly = TOUR_DOLLY) => {
    let rx = s.cx - s.x, ry = s.cy - s.y, rz = s.cz - s.z
    const rd = Math.hypot(rx, ry, rz) || 1
    return { x: s.cx + rx / rd * dolly, y: s.cy + ry / rd * dolly, z: s.cz + rz / rd * dolly }
}
export const tourArcSignAt = (stops, j, dolly = TOUR_DOLLY) => {
    const cr = (ax, az, bx, bz) => az * bx - ax * bz   // y of the cross product
    const A = tourBreathAt(stops[j], dolly), B = tourBreathAt(stops[j + 1], dolly)
    const wx = B.x - A.x, wz = B.z - A.z
    const side = (Q) => cr(wx, wz, Q.x - A.x, Q.z - A.z)
    if (j + 2 < stops.length) {
        const t = side(tourBreathAt(stops[j + 2], dolly))
        if (Math.abs(t) > 1e-6) return t > 0 ? 1 : -1   // bank toward the next corner
    }
    if (j > 0) {
        const t = side(tourBreathAt(stops[j - 1], dolly))
        if (Math.abs(t) > 1e-6) return t > 0 ? 1 : -1    // straight leg: bow toward where it came from
    }
    return 1
}
// #3941 slice 83 / #4616 item 1 — the corner's SHARPNESS, same read as the
// sign: |cross(w, Q−A)| / (|w|·|Q−A|) = sin of the angle between the chord
// being flown and the line to the corner the crane banks toward (next pose,
// fallback the one left, else straight = 0). tourArcScaleAt turns that into
// the amplitude law; the sign stays tourArcSignAt's own so the slice-82
// bank law and its arcbank mutant keep their exact teeth.
export const tourArcBendAt = (stops, j, dolly = TOUR_DOLLY) => {
    const A = tourBreathAt(stops[j], dolly), B = tourBreathAt(stops[j + 1], dolly)
    const wx = B.x - A.x, wz = B.z - A.z
    const wd = Math.hypot(wx, wz) || 1
    const cr = (ax, az, bx, bz) => az * bx - ax * bz
    const bendAt = (Q) => Math.min(1, Math.abs(cr(wx, wz, Q.x - A.x, Q.z - A.z)) / (wd * (Math.hypot(Q.x - A.x, Q.z - A.z) || 1)))
    if (j + 2 < stops.length) { const b = bendAt(tourBreathAt(stops[j + 2], dolly)); if (b > 1e-6) return b }
    if (j > 0) { const b = bendAt(tourBreathAt(stops[j - 1], dolly)); if (b > 1e-6) return b }
    return 0
}
export const tourArcScaleAt = (stops, j, dolly = TOUR_DOLLY) =>
    TOUR_ARC_FLOOR + (1 - TOUR_ARC_FLOOR) * Math.min(1, tourArcBendAt(stops, j, dolly) / TOUR_ARC_SHARP)
// #3941 slice 87 — ADAPTIVE CROWN: the slice-85 bell crowned every leg at the
// SAME e = TOUR_ARC_PEAK, and its own honest gap named what stayed parked:
// "the tilt is ONE constant for every leg — THPS2 varies the swoosh with leg
// length and corner direction". The tuck-in is a SPATIAL manoeuvre: the crane
// unwinds a roughly fixed width of lateral line before it lands the beat, so
// the leg that travels farther (or swings wider into a sharper corner) holds
// the wide line LONGER and crests later; a short, gentle hop must start coming
// home early to land soft. tourArcPeakAt reads exactly that off the leg it
// flies — chord of the breathed poses over the median chord of every tour leg
// (measured: 8.1–49.5 m, median 25.1 across the three leases) plus the
// slice-83 bend the sign already reads — clamped to [TOUR_PEAK_MIN,
// TOUR_PEAK_MAX]. The floor IS the slice-85 crown, so the gentlest legs fly
// byte-exactly what slice 85 shipped and the lean law's ≥0.58 floor holds
// untouched; the ceiling 0.72 keeps the tuck real (the drive's back-loading
// mirror, lag k 0.45 @ 60 fps: const 1.86 mean → adaptive 2.51, and NO leg
// below the const baseline at 10/30/60 fps). The direction the bank leans is
// still tourArcSignAt's own; this law only answers WHEN, per leg.
export const TOUR_PEAK_LEN_K = 0.10   // crown shift per unit of leg-length ratio
export const TOUR_PEAK_BEND_K = 0.08  // crown shift per unit of corner sharpness (0..1)
export const TOUR_PEAK_MIN = 0.62     // = the slice-85 crown: the floor changes nothing
export const TOUR_PEAK_MAX = 0.72
// #3941 slice 88 — THE BUSY CORNER HOLDS (#4647): slice-87's honest gap,
// verbatim: "the crown law reads chord and bend, not the word the leg carries
// — THPS2 also slows the sweep over a busy corner (a dwell-coupled crown,
// dwellSec feeding q, stays parked)". The word is the word: the arrival stop's
// DWELL is exactly how busy that corner is (slice-83 stamps it from the paint
// arc the plate is drawn on plus the settling chord). A long dwell means the
// frame has room to settle INSIDE the hold, so the crane may hold its wide
// line later into the leg; a short dwell demands the crown early so the frame
// is home and still before the cut. The third axis reads the arrival stop's
// dwell over the median stop dwell of every lease (derived below, like the
// chord median): `+ TOUR_PEAK_DWELL_K·(dwell/median − 1)`, inside the SAME
// [MIN, MAX] band — a leg may sit higher or lower than slice 87 put it, but
// never outside the adaptive band, and a leg whose three axes all sit at the
// floor still flies slice-85's constant bell byte-exact. recapPathAt
// re-measures dwell on the ride's own chain (slice 85), so the recap crowns on
// the RIDE's busy corners, not the tour's — transitively, with no lookup.
// K mirror-calibrated (lag k 0.45 @ 10/30/60 fps, see SLICE88 laws): the
// back-load mean rides 2.488 → 2.526 @60 fps (3.071 → 3.116 @10, 2.778 →
// 2.821 @30) and NO leg drops below the slice-87 minimum (1.86 @60, 2.08
// @30, 2.34 @10) — the busy corners hold later, the calm ones give nothing
// back. 0.10 matches the sibling LEN_K; bigger K only buys hundredths.
export const TOUR_PEAK_DWELL_K = 0.10  // crown shift per unit of word-share difference (both word axes; slice 94)
// #3941 slice 89 — THE DEPARTING WORD VOTES TOO (#4661): slice-88's honest gap,
// verbatim: "dwell-coupling rides the ARRIVAL stop's dwell only — whether the
// departure stop's word also deserves a vote stays parked". It does. The ease-out
// of a long hold eats into the front of the leg that follows it: when the crane
// has just lingered on a busy word at the departure stop, its line into the
// flight starts slower, so the wide crown crests later still. The fourth axis
// reads the DEPARTURE stop's dwell over the SAME median (TOUR_DWELL_REF):
// `+ DEP_K·(stops[j].dwell / TOUR_DWELL_REF − 1)`, inside the SAME
// [MIN, MAX] band. Slice 89 set DEP_K as HALF of DWELL_K on doctrine — the prior
// word is the weaker signal: the arrival's hold is what the beat is waiting for;
// the departure only delays the take-off (mirror, lag k 0.45, this session's Node
// mirror of the cabinet clock: back-load mean 2.884 → 2.894 @60 fps,
// 3.432 → 3.445 @30, 3.969 → 3.982 @10, and every floor leg byte-standing).
// A leg whose FOUR axes all sit at the floor still flies slice-85's constant
// bell byte-exact: no slice-88 floor leg leaves the floor at K = 0.05 (the
// SLICE89 floor law pins all 24 of them; the SLICE92 re-derive below keeps
// every one of them pinned — a smaller K can only pull toward the floor, and
// the floor legs' summed deltas are ≤ 0). recapPathAt re-measures dwell on the
// ride's own chain (slice 85), so the departure word rides the recap transitively
// too — the crane hears both ends of the leg the player actually rode.
// median fly-leg chord over every lease, computed once at load (seed li lands
// on lease li — the same modulo the tour itself uses).
const tourChordMedian = (() => {
    const ws = []
    for (let li = 0; li < SESSIONS.length; li++) {
        const T = tourPathAt(li)
        for (let j = 0; j < T.length - 1; j++) {
            const A = tourBreathAt(T[j]), B = tourBreathAt(T[j + 1])
            ws.push(Math.hypot(B.x - A.x, B.z - A.z))
        }
    }
    ws.sort((a, b) => a - b)
    return ws[ws.length >> 1]
})()
export const TOUR_LEN_REF = tourChordMedian
// median per-stop dwell over every lease, computed once at load (the dwell
// axis's denominator, sibling of the chord median above; slice 88 / #4647).
const tourDwellMedian = (() => {
    const ds = []
    for (let li = 0; li < SESSIONS.length; li++) for (const s of tourPathAt(li)) ds.push(s.dwell)
    ds.sort((a, b) => a - b)
    return ds[ds.length >> 1]
})()
export const TOUR_DWELL_REF = tourDwellMedian
// #3941 slice 93 — THE PRIOR WORD VOTES BY ITS OWN SHARE: slice-92's honest
// gap, verbatim: "park-wide share vs per-leg saturating discount" (filed to
// #4659 too). Slice 92 learned ONE discount for every leg — the median word's
// share of the shot. But a short prior word occupies LESS of its own frame
// than the median does and a long one more: the crane hears the word the leg
// actually carries, not the park's average one. The departure axis now reads
// the PRIOR WORD'S OWN share of its leg, `+ TOUR_PEAK_DWELL_K · (dp/(dp +
// TOUR_FLY) − median/(median + TOUR_FLY))`, inside the SAME [MIN, MAX] band.
// Zero new constants — the same DWELL_K, the same TOUR_DWELL_REF, the same
// TOUR_FLY, and the parked constant DEP_K retires with them: the discount
// is a function of the leg, not a number on the shelf. And it SATURATES: a
// word's share is always < 1, so however long the hold grows the prior push
// can never exceed DWELL_K × (1 − ref-share) ≈ 0.052 — the crane cannot crest
// later than the shot itself allows, where slice-92's linear form grew without
// bound. Near the median the vote keeps its sign (share is strictly
// increasing); away from it, the crowding of a busy frame compresses the vote
// — strictly concave increments, |share(d) − share(m)| < |d/m − 1| for every
// park, so the prior stays the weaker signal emergently, and harder than any
// parked constant could ever be: f(m) = DWELL_K · share(m) still learns the
// park's word-share and a repainted park re-learns itself. The pinned set is
// IDENTICAL to slice-92's (all 24 floor bells: the compress-toward-zero delta
// near the median never wakes a sleeping leg — pinned by law), witness/
// searched/RIM lines byte-standing, RUN_V untouched: presentation-only.
export const tourWordShare = (d) => d / (d + TOUR_FLY)  // how much of a leg's screen time its word holds
// #3941 slice 94 — THE BUSY CORNER SPEAKS IN ITS OWN SHARE: slice-93's honest
// gap, verbatim: "the arrival axis stays linear in dwell: if saturation is right
// for the prior word, DWELL_K·(share(dw) − ref-share) may be its natural twin —
// a bigger change, every arrival-leg crown moves". It is the twin. The third axis
// now reads the ARRIVAL word's own share of its frame, `+ TOUR_PEAK_DWELL_K ·
// (tourWordShare(dw) − tourWordShare(TOUR_DWELL_REF))` — zero new constants, and
// no linear dwell ratio survives anywhere in the crown law. The chord axis keeps
// its ratio (a chord has no frame to fill; that stays an honest gap). Consequences
// measured over seeds 0..23 × every fly leg: 40 of 96 crowns repaint (max |Δ|
// 0.0162); the 24 pinned floor bells sleep byte-identical — the compress-toward-
// zero delta crosses no clamp edge anywhere in the domain; the sign law holds
// (every unclamped leg sits off the word-less form with sign +(dw − median)); and
// the push SATURATES at ±DWELL_K·(1 − ref-share)/ref-share ≈ ±0.05 — no corner
// crowns later than its own shot allows. Near the median the twin pays
// share(m)·(1 − share(m)) ≈ 0.2496 of the linear slope — the park's learned word-
// share times its complement, both from the same byte. Live dwells span
// 0.713–1.000 s, so the arrival axis pays ≤0.0047 — the compression is the point
// (slice-88's pay/crest thresholds amend accordingly). recapPathAt re-measures
// dwell on the ride's own chain, so the ride's busy corners saturate transitively
// too. RUN_V untouched: presentation-only.
// #3941 slice 95 — THE CHORD LIVES IN ITS RATIO: slice-94's first honest gap,
// verbatim: "the chord axis stays linear in length (LEN_K·(wd/median − 1)): a
// chord has no frame to fill, so the share function has no natural reading — if
// the saturation doctrine is right, the chord wants its own bounded transform
// (e.g. a sigmoid around the median) with its own justification". Its own
// justification: the word axes saturate because a WORD is a share of its shot
// (a share cannot pass 1); the CHORD axis reads a RATIO, and ratios live on log
// scales — the canonical saturation odd in ln(wd/median) is
// `sat(wd) = (wd − median)/(wd + median) = tanh(½·ln(wd/median))`. That form is
// RECIPROCAL-SYMMETRIC: a chord twice the median pushes the crown out by exactly
// what a chord half the median pulls it home (measured bit-exact; the linear
// ratio paid +0.097 at 2× against only −0.050 at ½× — doubling answered with
// twice the voice of halving, on a timing axis that is itself a fraction). It is
// bounded at ±1 — the beat can never move by more than a whole LEN_K however
// long the leg runs — sign-preserving, strictly monotone, and it compresses
// toward zero on BOTH sides (|sat| < |r−1| for every r > 0), and it costs zero
// new constants: the same LEN_K, the same park-learned median. Near the median
// it runs at exactly ½ of slice-87's linear slope (the geometry of the form,
// tanh'(0)·½ in log units over the linear metre slope); measured over seeds
// 0..23 × every fly leg, 11 of 12 legs-per-lease repaint, max |Δ| 0.0644 (the
// chord is the crown's loudest axis — the widest leg at r 1.97 paid 0.097 linear,
// pays 0.0327 saturating), and the floors sleep through it: the pinned set at
// MIN is IDENTICAL to slice-94's (every leg's compression lift ≤ 0.0172 < the
// worst pinned margin 0.0343 — set-to-set compared, per the slice-94 lesson).
// The adaptive crown stays real: 9 distinct crowns, clamped spread 0.085 ≥ 0.05.
// recapPathAt re-measures chord on the ride's own chain (slice 85), so the
// ride's long gaps saturate transitively too. RUN_V untouched: presentation-only.
export const tourChordSat = (wd) => (wd - TOUR_LEN_REF) / (wd + TOUR_LEN_REF)  // bounded, reciprocal-symmetric chord ratio (slice 95)
// #3941 slice 96 — THE KNOWN WORD READS AT HALF-FRAME: slice-95's first honest
// gap, verbatim: "Familiarity/re-look discount inside tourWordShare (inherited
// from slice 93/71): a word the card already re-taught could saturate EARLIER
// — a per-word re-look discount inside the share". It lands, on the card's own
// colour truth. Slice 71 painted every roster letter MOVED-orange or HELD-green
// — and HELD is the re-taught one: the card said "same as home", and home is
// where the letter has lived every session since, so the player knew this word
// before the crane ever filmed it. A known word still occupies its frame, but
// half the READING job is already done — so its attention share reads over the
// TWO frames the player has seen it in, the card's shot and the crane's:
// `tourFamShare(d) = d/(d + TOUR_FLY + TOUR_FLY)` — the re-look pays both
// frames, and the two looks split one read. Algebra says the same thing the
// other way: `= tourWordShare(d/2)`, the word read at HALF-FRAME — the known
// word's dwell registers at exactly half the fresh slope at zero (a central
// difference pins it byte-for-1e-6; two teachers — card + crane — splitting one
// read, the ½ is the count of looks, not a fitted constant; TOUR_FLY twice is
// the two shots, zero new constants on the shelf). Direction: fam < fresh at
// every finite dwell, so a known word never pushes the crown later — it pulls
// it EARLIER, the beat the reader is already done with (slice-92's "needs less
// hold time on the second look", signed). Monotone in dwell, bounded below 1,
// and its late cap MEETS the fresh cap: an absurdly long hold still crowns as
// late as the frame allows — familiarity discounts the READ, not the shot.
// The ref stays the park's fresh learned median (slice-92's anchor untouched):
// the standard of attention on this ride is what a typical FRESH look needs,
// and a known word answers below standard at standard dwell (−0.0164 median,
// measured). MOVED letters — learned THIS session, the card's orange — keep
// the full fresh share: the crane still has something to teach. The flag rides
// recap stops only (below): at title the card has never shown, so the free
// attract preview has nothing re-taught and flies slice-95's crowns
// byte-identical. Measured over seeds 0..23 × recap legs: 56 of 96 crowns
// repaint, ALL earlier, max |Δ| 0.0333, zero monotone violations; THE DRAIN —
// the identity lease, zero movers — is fully known, and its known legs hug the
// slice-85 floor bell (24 recap legs newly pin at MIN, none unpins — known can
// only pull); the adaptive recap crown stays real: 7 distinct crowns, spread
// 0.085 ≥ 0.05, MAX leg still live at 0.7053. RUN_V untouched:
// presentation-only; park.js stays the one source.
export const tourFamShare = (d) => d / (d + TOUR_FLY + TOUR_FLY)  // two frames, one read: the re-look share (slice 96)
// #3941 slice 97 — HABIT WORDS READ AT N-FRAME: slice-96's first honest gap,
// verbatim: "The stamp is HELD-vs-MOVED only: a word the player REPEATEDLY
// banked across sessions (a habit word) is not tracked — familiarity is one-bit
// (card truth), not a count. A deeper tier wants persistent memory the
// presentation side does not have, and the sim must never hear it; parked
// honestly." The wall is passable at the desk — the cabinet already keeps a
// cross-session store (grindcity.best.v1) that park.js never touches — so the
// bit becomes a COUNT. Slice 96 read a known word over the TWO frames it had
// been seen in; a word banked before has been seen in more: one general form,
// `tourLookShare(d, n) = d/(d + n·TOUR_FLY)` — n looks splitting one read, the
// word registers at 1/n-frame. Its family hosts both shipped forms byte-exactly:
// n=1 IS tourWordShare (one look — nothing to divide), n=2 IS tourFamShare =
// tourWordShare(d/2) (slice-96's half-frame pinned again as a member case;
// doubling is exact in binary, so the identities are bit-identical, not just
// within a tolerance). The slope at zero is 1/(n·TOUR_FLY): the discount
// factor IS the count of teachers — zero new constants, and each extra look
// hurries the beat LESS than the last (the marginal share falls ~1/n²), so the
// habit tier is self-saturating: no fitted cap, physics owns the ceiling.
// Direction is slice-96's, signed: more looks, never later. The count itself
// enters through recapPathAt's habit param — plain data handed over at the
// cabinet; park.js names no storage and the sim never hears it. Stops with no
// looks (the attract tour — nothing taught at title) read n=1 by the default:
// a fresh profile flies slice-96's crowns byte-identical.
export const tourLookShare = (d, n = 1) => d / (d + n * TOUR_FLY)  // n looks, one read (slice 97)
export const tourArcPeakAt = (stops, j, dolly = TOUR_DOLLY) => {
    const A = tourBreathAt(stops[j], dolly), B = tourBreathAt(stops[j + 1], dolly)
    const wd = Math.hypot(B.x - A.x, B.z - A.z)
    return Math.max(TOUR_PEAK_MIN, Math.min(TOUR_PEAK_MAX,
        TOUR_ARC_PEAK + TOUR_PEAK_LEN_K * tourChordSat(wd) + TOUR_PEAK_BEND_K * tourArcBendAt(stops, j, dolly) + TOUR_PEAK_DWELL_K * (tourLookShare(stops[j + 1].dwell, stops[j + 1].looks) - tourWordShare(TOUR_DWELL_REF)) + TOUR_PEAK_DWELL_K * (tourLookShare(stops[j].dwell, stops[j].looks) - tourWordShare(TOUR_DWELL_REF))))
}
// #4645 polish (slice 97) — BREATH IN ITS RATIO: the bell arrives with lateral
// speed ∝ p = ln½/ln q, so a leg crowned at MAX (0.72, p 2.11) tucks 45% faster
// at the arrival cut than a floor leg (0.62, p 1.45) — the portrait-phone
// "overshoot then snap" #4645 item 1 names. The issue prescribes the medicine
// ("the breath may need its own per-leg scale next"): each stop breathes by its
// ARRIVAL LEG'S OWN CROWN RATIO, q/MIN ∈ [1, MAX/MIN]. Zero new constants; the
// floor breathes byte-exact (q = MIN ⇒ scale 1 — every slice-85 floor leg and
// every slice-0 stop sleep unchanged); monotone in the crown. Apparent tuck
// speed scales ∝ 1/d, so the frame goes deeper exactly where the crown lates,
// and the long-dwell leg of item 2 reads as a composed wide shot, not a stall.
// The DWELL and both leg-ends meeting at a stop share that stop's depth, so the
// pose stays continuous across every edge. The crown's OWN geometry (chord,
// bend, sign, peak) stays measured on the NOMINAL-dolly chain — the scale is
// framing, not geometry; every slice-87/88/89/93/94/95 pin rides it untouched.
// recap chains run the same helpers, so recaps inherit per ride-leg transitively.
export const tourBreathScaleAt = (stops, j) => (j > 0 ? tourArcPeakAt(stops, j - 1) / TOUR_PEAK_MIN : 1)
export const tourFlyPoseAt = (stops, j, e, dolly = TOUR_DOLLY) => {
    const A = tourBreathAt(stops[j], dolly * tourBreathScaleAt(stops, j))
    const B = tourBreathAt(stops[j + 1], dolly * tourBreathScaleAt(stops, j + 1))
    const bow = tourArcShapeAt(e, tourArcPeakAt(stops, j, dolly))   // #3941 slice 87 — the crown rides the leg
    let wx = B.x - A.x, wz = B.z - A.z
    const wd = Math.hypot(wx, wz) || 1
    const px = wz / wd, pz = -wx / wd                    // horizontal perpendicular of the crane chord
    const sgn = tourArcSignAt(stops, j, dolly)
    const amp = TOUR_ARC * tourArcScaleAt(stops, j, dolly)   // #3941 slice 83 — ease the arc with the turn
    const x = A.x + (B.x - A.x) * e + px * amp * bow * sgn
    const z = A.z + (B.z - A.z) * e + pz * amp * bow * sgn
    let y = A.y + (B.y - A.y) * e + TOUR_ARC_LIFT * bow
    const fy = meshHeightAt(x, z) + TOUR_CLEAR
    if (y < fy) y = fy                                   // the crane flies OVER the park, always
    const a = stops[j], b = stops[j + 1]
    return {
        x, y, z,
        lx: a.x + (b.x - a.x) * e,
        ly: a.y + (b.y - a.y) * e + TOUR_LOOK_LIFT,
        lz: a.z + (b.z - a.z) * e,
    }
}
// Per-stop dwell rides the stop table (tourPathAt stamps it; recapPathAt
// re-measures its settle on the ride's own chords — slice 85), so one clock
// helper serves both previews: bounds[j] is the
// second the crane LANDS on stop j, total the second it hands the lens back.
export const tourBoundsOf = (stops) => {
    const b = [0]
    for (let j = 1; j < stops.length; j++) b[j] = b[j - 1] + stops[j - 1].dwell + TOUR_FLY
    return b
}
export const tourTotalOf = (stops) => (stops.length ? tourBoundsOf(stops)[stops.length - 1] + stops[stops.length - 1].dwell : 0)

// ── #3941 slice 75 — RECAP FLIGHT: the preview, earned ──────────────────────
// The attract tour (slice 72) is FREE: every visitor flies all five stations
// before touching the board. This is the same crane grammar spent on the run
// the player ALREADY rode: stops = the letters they actually banked, in the
// order they banked them (the run's ride record, recap.js). The ride ORDER
// picks which stops and their sequence; the crane STANDS where the tour stands
// — on each word's own axis, traffic side (#4578). The old recap rule put the
// viewpoint TOUR_BACK past the stop along the vector from the PREVIOUS RIDDEN
// stop (the first from DROPIN_CREST): ride grammar in theory, but the chord
// lies at the arcs (slice 66/67 — up to ~75° off the driven heading) and the
// chord stands the crane downrange of the word it films. The bake runs text-
// top along SADDLE_YAWS (slice 64/66), and on THE TIP/THE FOOT the A→T chord
// nearly EQUALS the RAIL heading — so the chord stance filmed the T·RAIL dwell
// back-forward, upside-down paint on the recap (the #4578 eye-witness). The
// fix is the tour's own stance, inherited per stop: SADDLE_YAWS IS the line's
// heading at the bank tick, so −heading × TOUR_BACK revisits each trick exactly
// as the rider read it — the honest version of "the side the line came in on".
// Stations, words, heights, viewpoints and the clear-air floor are the tour's
// table (subset BY CONSTRUCTION: a stop here is tourPathAt's row for the same
// k — so the #4555 TOUR_EDGE_TARGET margin and the upright audit hold for the
// recap dwells transitively). Order entries the park
// doesn't carry are dropped, repeats ignored — the sim already fires each
// letter once, this is just belt-and-braces. Empty/one-stop tables can't fly
// (a flight is a LINE; the cabinet only arms this at ≥2 stops). Pure seed +
// ride math: the sim never sees any of it — both pins byte-identical.
// #3941 slice 99 — THE STARE CREDIT: slice 97's bank counts a ride as a look;
// a run whose recap the player skipped was a ride the crane filmed but the
// player never re-saw. The cabinet measures what the player actually WATCHED —
// screen-milliseconds each plate sat held while the crane was on it, folded
// across sessions — and hands the map over here as plain data (watch = {}).
// A word whose accumulated hold reaches TOUR_STARE_MS gets ONE extra look at
// the vote: a crossed threshold, never a meter — past two held seconds the
// word is known, and slice 97 already taught that extra looks hurry the beat
// LESS each time, so metering the seconds would only reliticate knowledge the
// share curve discounts anyway. Two seconds is a product promise, not
// geometry: it is two fully-held stops (TOUR_DWELL + the settle a corner
// earns ≈ 1 s each) — the time it takes to READ a plate, not just flash past
// it. Additive by law, slice-98's doctrine: a stare can only ever hurry the
// crown, never delay it, and a lost or corrupt watch map falls back to the
// slice-98 weights — forgetting the watching never punishes the player. The
// glance/stare split lands exactly where slice 97's first banked look lives:
// a HELD word banked once read n=3 (card + crane + bank); stared, it reads
// n=4 — same history, different eyes. Fresh profile: no dwell map, n unchanged
// byte-for-byte. park.js still names no store and no wall clock — the seconds
// arrive already counted, exactly like the counts did in slice 97.
export const TOUR_STARE_MS = 2000
export const recapPathAt = (seed, order, habit = {}, watch = {}) => {
    const li = (seed >>> 0) % SESSIONS.length
    const byK = {}
    for (const s of tourPathAt(seed)) byK[s.k] = s
    const seen = {}
    const out = []
    for (const k of (Array.isArray(order) ? order : [])) {
        const st = byK[k]
        if (!st || seen[k]) continue
        seen[k] = true
        // #4578 — inherit the station's own tour view (word axis, traffic side);
        // the chord stance filmed downrange words back-forward at the arcs.
        out.push({ k: st.k, word: st.word, x: st.x, y: st.y, z: st.z, cx: st.cx, cy: st.cy, cz: st.cz, dwell: st.dwell })
    }
    // #3941 slice 85 — MEASURE THE RIDE (#4631): the tour's dwell rides the
    // TOUR-order chords, but the crane flies the RIDE order — a recap's first
    // stop may be the tour's last (its inherited bonus describes an approach
    // it never flies), and two letters banked back-to-back can fly a chord far
    // longer than the tour put between them. Re-measure each stop's settle from
    // the flight's OWN chord of breathed poses (stop 0 arrives by cut — no
    // approach, no bonus, mirroring the tour), keep the station's paint-arc
    // bonus (a property of the word, same source as the tour), cap into the
    // slice-72 band, and keep the whole recap ≤ TOUR_TOTAL_MAX.
    let prevB = null
    const raw = out.map((st) => {
        const jL = SESSIONS[li].s.findIndex((L) => L.k === st.k)
        const R = jL > -1 ? SADDLE_ARCS[li][jL] : null
        const arc = R ? Math.max(...R.map(Math.abs)) : 0
        const b = tourBreathAt(st)
        const settle = prevB ? Math.min(Math.hypot(b.x - prevB.x, b.z - prevB.z) * TOUR_SET_K, TOUR_SET_MAX) : 0
        prevB = b
        return Math.min(arc * TOUR_DWELL_ARC_K + settle, TOUR_DWELL_MAX - TOUR_DWELL)
    })
    const nominal = out.length * TOUR_DWELL + Math.max(0, out.length - 1) * TOUR_FLY
    const head = TOUR_TOTAL_MAX - nominal
    const sum = raw.reduce((t, b) => t + b, 0)
    const bon = head <= 0 ? raw.map(() => 0) : (sum > head ? raw.map((b) => b * (head / sum)) : raw)
    // #3941 slice 96 — the re-look flag: a recap stop whose letter HELD its
    // home row this lease (slice-71's movers say green) is a word the card
    // already re-taught where it always lived — tourArcPeakAt reads its dwell
    // at half-frame (tourFamShare). MOVED letters (learned this session) keep
    // the fresh share; a letter the park doesn't carry never reaches this
    // table (dropped above), so fam is defined on every recap stop. The ATTRACT
    // tour never stamps — nothing has been taught at title (slice-71's card
    // shows at drop-in), so tourPathAt stops stay byte-identical to slice-95.
    const MV = leaseMoversAt(seed)
    // #3941 slice 97 — the look count: every fly stop carries `looks` = the
    // frames this word has been read in — the crane's shot now (1), the card's
    // re-teach when HELD (+1, slice-96's fam truth), and one per bank the
    // cabinet's habit store remembers for this trick word across past rides.
    // habit is PLAIN DATA (default {}): park.js names no storage, the sim
    // never hears it; empty habit gives looks ≡ fam ? 2 : 1, which reads
    // byte-identical to slice 96. Counts sanitize to non-negative integers;
    // the physics is self-saturating (each look hurries less than the last),
    // so no cap rides the engine — the store caps itself at the desk.
    return out.map((st, i) => { const jL = SESSIONS[li].s.findIndex((L) => L.k === st.k); return { ...st, dwell: TOUR_DWELL + bon[i], fam: jL > -1 && !MV[jL], looks: (jL > -1 && !MV[jL] ? 2 : 1) + Math.max(0, Math.trunc(Number(habit[st.word]) || 0)) + (Number(watch[st.word]) >= TOUR_STARE_MS ? 1 : 0) } })
}

// #3941 slice 68 — HUG THE CONCRETE → slice 69 — HUG THE DRAWN PARK:
// per-vertex seating for a word plate. Slices 64–67 posed each plate as a
// RIGID plane: centre on parkHeight + CLEAR, attitude from the coarse ±0.6 m
// chord normal (SEAT_E). A chord matches the ground at its two sample points
// and nowhere else — measured, the rigid RAIL plate sank 1.4 cm at the pipe
// wall and the LIP plate floated +3.7 cm at the kicker's ss² crest. Slice 68
// lifted each vertex onto parkHeight (the analytic surface physics rides);
// slice 69 re-targeted the solve onto meshHeightAt — the 0.8 m triangulation
// the renderer actually shows — because the analytic hug still left FLOOR
// buried 4.5 mm inside a pipe facet and LIP floating 66 mm at the crest.
// wordSeatDy(W, lx, lz) answers the LOCAL +y offset (along the plate's baked
// normal) that puts the vertex covering local (lx, 0, lz) exactly CLEAR above
// meshHeightAt at its world position. The pose is reconstructed here — the
// SAME math index.jsx runs (chord normal at SEAT_E, then yaw about local +y,
// in the same multiply order) — in plain JS, so grindcheck WORDS69 audits the
// exact formula the cabinet bakes: flats keep the byte-zero anchor (mesh ==
// park there), slopes pay the centre's sag correction; one refinement pass
// re-samples x/z at the lifted point (the tilt tilts the horizontal too).
// Seed math like everything here: seats are pure functions of the station, so
// a replayed seed hugs the same concrete it skate'd; the sim never sees them.
export const SEAT_E = 0.6
export const SEAT_CLEAR = 0.05
// #3941 slice 69 — HUG THE DRAWN PARK: seats must clear the surface the
// player SEES, not the analytic ideal physics rides. The ground mesh samples
// parkHeight on this grid (art.buildPark imports these constants — one
// triangulation, structurally) and flat-facets between nodes; measured on
// 0.05 m before choosing, the analytic hug left FLOOR buried −4.5 mm under
// the drawn pipe on every lease (hidden paint), RAIL −4.5 mm on two, LIP
// −23 mm at the wall and +66 mm floating at the crest. meshHeightAt(x,z) is
// the mesh's own piecewise-linear surface — same cells, same d–b diagonal,
// same node heights — so seating against it lands 0.00 mm everywhere the
// plates live. Where the plaza is flat the mesh equals parkHeight EXACTLY
// (constant interpolation of a constant), so flats still seat nothing.
// Beyond the drawn park there is no mesh; the ideal stands.
export const MESH_RANGE = BOUND + 4
export const MESH_STEP = 0.8
// #8161 — THE DISTRICT BECOMES REAL TERRAIN (approach (a); slice 219's
// residual): the drawn mesh no longer stops at the ±52 seam — east of it the
// grid runs on to the district's own east edge (PARK2.x1), and both the mesh
// and meshHeightAt sample the district's field (park2Height). The seam is
// POSITIONAL, not staged: west of it the plaza's field, east of it the
// district's. The plaza's own sampling never crosses the seam (its clamp is
// 48, the seam 52), so every plaza pin stays byte-identical; the east stage
// rides the district's ground the moment its gate opens.
// #7770 — THE QUARRY extends the same law: MESH_EAST is now the WORLD's east
// edge (PARK3.x1), the grid runs on past the district across the tram
// corridor (flat apron — the corridor's furniture keeps its seating), and the
// seam law gains its third field east of PARK2.x1. Every district and plaza
// column keeps its node heights byte-identical: columns are added only at the
// far east, and the seam column at PARK2.x1 still reads park2Height (its
// features end there, flat 0 — the same height the quarry's apron pours).
// #8727 — THE COMMONS extends the same law again: MESH_EAST is the WORLD's
// east edge (PARK4.x1), and the seam law gains its fourth field east of
// PARK3.x1. Every district, quarry and plaza column keeps its node heights
// byte-identical: columns are added only at the far east, and the seam
// column at PARK3.x1 still reads park3Height (its features end at 150,
// flat 0 — the same height the commons' lawn pours).
// #8780 — THE LOT extends the same law once more: MESH_EAST is the WORLD's
// east edge (PARK5.x1), and the seam law gains its fifth field east of
// PARK4.x1. Every district, quarry, commons and plaza column keeps its node
// heights byte-identical: columns are added only at the far east, and the
// seam column at PARK4.x1 still reads park4Height (its features end at 194,
// flat 0 — the same height the lot's asphalt pours).
// #8820 — THE TERMINAL extends the same law once more: MESH_EAST is the
// WORLD's east edge (PARK6.x1), and the seam law gains its sixth field east
// of PARK5.x1. Every district, quarry, commons, lot and plaza column keeps
// its node heights byte-identical: columns are added only at the far east,
// and the seam column at PARK5.x1 still reads park5Height (its curb ends at
// 236, flat 0 — the same height the terminal's floor pours).
// #8858 — THE YARDS extends the same law once more: MESH_EAST is the WORLD's
// east edge (PARK7.x1), and the seam law gains its seventh field east of
// PARK6.x1. Every column west keeps its node heights byte-identical: columns
// are added only at the far east, and the seam column at PARK6.x1 still reads
// park6Height (the terminal's desks and crown end by 284, flat 0 — the same
// height the yards' ballast pours).
// #10939 — THE AMPHITHEATRE extends the same law once more: MESH_EAST is the
// WORLD's east edge (PARK10.x1), and the seam law gains its tenth field east
// of PARK9.x1. Every column west keeps its node heights byte-identical:
// columns are added only at the far east, and the seam column at PARK9.x1
// still reads park9Height (the speedway's pour ends by 430.2, flat 0 — the
// same height the amphitheatre's apron pours).
// #10977 — THE VIADUCT extends the same law once more: MESH_EAST is the
// WORLD's east edge (PARK11.x1), and the seam law gains its eleventh field
// east of PARK10.x1. Every column west keeps its node heights byte-identical:
// columns are added only at the far east, and the seam column at PARK10.x1
// still reads park10Height (the amphitheatre's tiers end by 473.2, flat 0 —
// the same height the viaduct's ramp foot pours).
// #11081 — THE BATHS extends the same law once more: MESH_EAST is the
// WORLD's east edge (PARK12.x1), and the seam law gains its twelfth field
// east of PARK11.x1. Every column west keeps its node heights byte-identical:
// columns are added only at the far east, and the seam column at PARK11.x1
// still reads park11Height (the viaduct's deck and piers end by 525.8, flat
// 0 — the same height the baths' concourse pours; the pool's west wall
// starts at 534, six metres east of the seam).
// #11141 — THE CAMPUS extends the same law once more: MESH_EAST is the
// WORLD's east edge (PARK13.x1), and the seam law gains its thirteenth field
// east of PARK12.x1. Every column west keeps its node heights byte-identical:
// columns are added only at the far east, and the seam column at PARK12.x1
// still reads park12Height (the baths' tank ends at 570, flat 0 — the same
// height the campus' quad pours; the hall's ramp starts at 580, four metres
// east of the seam).
export const MESH_EAST = PARK13.x1
/** The ground the sim rides and the mesh draws — ONE law, one source (the
 *  slice-69 standing): the plaza's field west of the seam, the district's
 *  east of it, the quarry's east of the district's edge, the commons' east
 *  of the quarry's, the lot's east of the commons', the terminal's east of
 *  the lot's, the yards' east of the terminal's, the crest's east of the
 *  yards', the speedway's east of the crest's, the amphitheatre's east of
 *  the speedway's, the viaduct's east of the amphitheatre's, the baths' east
 *  of the viaduct's, the campus' east of the baths'. Pure and deterministic
 *  like all thirteen fields. */
export function groundHeightAt(x, z) {
    return x > PARK12.x1 ? park13Height(x, z) : x > PARK11.x1 ? park12Height(x, z) : x > PARK10.x1 ? park11Height(x, z) : x > PARK9.x1 ? park10Height(x, z) : x > PARK8.x1 ? park9Height(x, z) : x > PARK7.x1 ? park8Height(x, z) : x > PARK6.x1 ? park7Height(x, z) : x > PARK5.x1 ? park6Height(x, z) : x > PARK4.x1 ? park5Height(x, z) : x > PARK3.x1 ? park4Height(x, z) : x > PARK2.x1 ? park3Height(x, z) : x > MESH_RANGE ? park2Height(x, z) : parkHeight(x, z)
}
/** The gradient half of the same seam law — gradAt west, park2GradAt
 *  second, park3GradAt third, park4GradAt fourth, park5GradAt fifth,
 *  park6GradAt sixth, park7GradAt east, park8GradAt the crest's,
 *  park9GradAt the speedway's, park10GradAt the amphitheatre's,
 *  park11GradAt the viaduct's, park12GradAt the baths', park13GradAt the
 *  campus'. */
export function groundGradAt(x, z) {
    return x > PARK12.x1 ? park13GradAt(x, z) : x > PARK11.x1 ? park12GradAt(x, z) : x > PARK10.x1 ? park11GradAt(x, z) : x > PARK9.x1 ? park10GradAt(x, z) : x > PARK8.x1 ? park9GradAt(x, z) : x > PARK7.x1 ? park8GradAt(x, z) : x > PARK6.x1 ? park7GradAt(x, z) : x > PARK5.x1 ? park6GradAt(x, z) : x > PARK4.x1 ? park5GradAt(x, z) : x > PARK3.x1 ? park4GradAt(x, z) : x > PARK2.x1 ? park3GradAt(x, z) : x > MESH_RANGE ? park2GradAt(x, z) : gradAt(x, z)
}
/** The baked-shading half of the same seam law (VISUAL ONLY, like shadeAt):
 *  shadeAt west, park2ShadeAt second, park3ShadeAt third, park4ShadeAt
 *  fourth, park5ShadeAt fifth, park6ShadeAt sixth, park7ShadeAt east,
 *  park8ShadeAt the crest's, park9ShadeAt the speedway's, park10ShadeAt the
 *  amphitheatre's, park11ShadeAt the viaduct's, park12ShadeAt the baths',
 *  park13ShadeAt the campus' — the blocks age by their own curvature. */
export function groundShadeAt(x, z) {
    return x > PARK12.x1 ? park13ShadeAt(x, z) : x > PARK11.x1 ? park12ShadeAt(x, z) : x > PARK10.x1 ? park11ShadeAt(x, z) : x > PARK9.x1 ? park10ShadeAt(x, z) : x > PARK8.x1 ? park9ShadeAt(x, z) : x > PARK7.x1 ? park8ShadeAt(x, z) : x > PARK6.x1 ? park7ShadeAt(x, z) : x > PARK5.x1 ? park6ShadeAt(x, z) : x > PARK4.x1 ? park5ShadeAt(x, z) : x > PARK3.x1 ? park4ShadeAt(x, z) : x > PARK2.x1 ? park3ShadeAt(x, z) : x > MESH_RANGE ? park2ShadeAt(x, z) : shadeAt(x, z)
}
// #8161 — THE GATE opens: the district's own east edge is the east branch's
// bound. The plaza's clamp (±BOUND = 48) sits inside the seam (52) — the
// plaza's cards never sample the district, byte-identical by construction.
// The east cards ride the merged world east to PARK2.x1: the bridge IS drawn
// and ridden ground, so the west stays the plaza's edge — one continuous
// world, not a wall mid-mesh with the plaza visible beyond it.
export const EAST_BOUND = PARK2.x1
// #8161 — the district's drop-in seat: on the roof butte's slab where the
// 14 m north-face ramp lands (its crest at ROOF2.z0 = -29), 2 m past it,
// facing the south coping — the district's hot drop-in the field already
// carries (6.0 m over the slab's crisp south edge; the plaza's is 3.2 m).
// The plaza's seat (6, -31.5) is untouched: plaza runs stay byte-identical.
export const DISTRICT_SEAT = { x: 68, z: -27 }
// #7770 — THE QUARRY's gate: its own east edge is its bound, and its seat is
// the north rim's flat apron (2 m north of the pit's crisp-rounded lip at
// z = −30, west of the kicker's lane), facing +z the same heading law both
// parks use — the rider rolls south off the apron and down into the pit.
// The plaza's and district's seats never move: byte-identical by
// construction, each park's cards dropping on their own ground.
export const QUARRY_BOUND = PARK3.x1
// #11372 — the drop-in faces its line: the seat sits ON the bench line's own
// axis (x = 114.7, the shelves' ledge line and the #8974/#8989 links' axis) at
// the line's south end on the flat apron, and the heading law (+z, unchanged)
// rolls the rider DOWN the steel: link-south's rail 3 m from the feet,
// bench-south's ledge line at y 1.55 down-axis, the tip pop, the kicker lane,
// bench-north and link-north, and the north apron's crowd, machines and flood
// towers at the far end. The old seat (130, −33) faced the pit's south rim
// across a 10.6 m skyline tower standing 13 m ahead INSIDE the pit's own
// ellipse — the park's signature was not in the first cone at all (#11372's
// measured frame, seed 42 tick 0). The seat law seats WHERE, the heading law
// faces the line: the crest's own law (#11297), the quarry's own axis.
export const QUARRY_SEAT = { x: 114.7, z: -40 }
// #8727 — THE COMMONS's gate: its own east edge is its bound, and its seat
// is the north lawn's flat apron (west of the berm, north of the esplanade
// walk), facing +z the same heading law all parks use — the rider rolls
// south off the apron, crests the berm and drops into the flow between
// berm and garden. The other three seats never move: byte-identical by
// construction, each park's cards dropping on their own ground.
export const COMMONS_BOUND = PARK4.x1
export const COMMONS_SEAT = { x: 158, z: -34 }
// #8780 — THE LOT's gate: its own east edge is its bound, and its seat is
// the ramp foot's north apron (2 m north of the foot at z = −40, in the
// ramp lane's heading), facing +z the same heading law all parks use — the
// rider rolls south off the apron, onto the ramp's foot, climbs to the
// deck and pours off its south face onto the mound and the footing field.
// The other four seats never move: byte-identical by construction, each
// park's cards dropping on their own ground.
export const LOT_BOUND = PARK5.x1
export const LOT_SEAT = { x: 220, z: -42 }
// #8820 — THE TERMINAL's gate: its own east edge is its bound, and its seat
// is the mezzanine slab itself — the first park whose drop-in starts INDOOR
// and ABOVE: the rider drops on the 2.2 m gallery where the hot drop-in used
// to be the park's entry, rolls south with the mezzanine rail run at its
// edge, and pops the slab's crisp south face onto the hall floor — the line
// through the architecture starts at the top of it. The other five seats
// never move: byte-identical by construction, each park's cards dropping on
// their own ground.
export const TERMINAL_BOUND = PARK6.x1
export const TERMINAL_SEAT = { x: 252, z: -19 }
// #8858 — THE YARDS's gate: its own east edge is its bound, and its seat is
// the top of the seat stack (A1, 5.2 m over the ballast) — the card's hot
// drop-in lands on the container's top and pops its crisp south edge into the
// maze, the climb through the architecture starts at the top of it. The other
// six seats never move: byte-identical by construction, each park's cards
// dropping on their own ground.
export const YARDS_BOUND = PARK7.x1
export const YARDS_SEAT = { x: 292.5, z: -37 }
// #10853 — THE CREST's gate: its own east edge is its bound, and its seat is
// the first terrace's flat apron west of cap C1 (2 m east of the seam's
// flat), facing +x the climb heading — the rider rolls east off the apron
// and up the terrace staircase. #11297 seats it ON the chain's axis
// (340, 0): all three switchback climbs align on-axis there, so the drop-in's
// first cone holds the street's climbs, the cap lips stacking up the
// staircase and the arch at the head of the climb — the old seat (340, −34)
// faced the empty north horizon with the staircase reading as floor at eye
// height. The yards' seat never moves: byte-identical by construction.
export const CREST_BOUND = PARK8.x1
export const CREST_SEAT = { x: 340, z: 0 }
// #10921 — THE SPEEDWAY's gate: its own east edge is its bound, and its seat
// is the infield's own clay (404, −14 — the apron inside the ring's inner
// ellipse, m2 0.22 < 0.30), facing +x the climb heading — the rider rolls
// east off the clay and up the bank: the line starts with the ground itself,
// the oval's first rise in the east. The crest's seat never moves:
// byte-identical by construction.
export const PARK9_BOUND = PARK9.x1
export const PARK9_SEAT = { x: 404, z: -14 }
// #10939 — THE AMPHITHEATRE's gate: its own east edge is its bound, and its
// seat is the apron's own flat (444, 0 — the packed dust between the stage
// rail and the first tier: x < ARC10.x, so no tier term reaches it, and east
// of the stage's fade), facing +x the climb heading — the rider rolls east
// off the apron and pops the first tier: the line starts with the bowl's
// first step in the east. The speedway's seat never moves: byte-identical by
// construction.
export const PARK10_BOUND = PARK10.x1
export const PARK10_SEAT = { x: 444, z: 0 }
// #10977 — THE VIADUCT's gate: its own east edge is its bound, and its seat
// is the deck's own flat, facing +x the climb heading — the FIRST park whose
// drop-in starts on a SECOND LEVEL: the rider drops on the deck's high line
// and rolls east past the cap shelves, over the missing span and off the
// deck's east end onto the towpath. The amphitheatre's seat never moves:
// byte-identical by construction.
// #12660 — the seat moves to the HEAD of the west band (491.5, 0), measured
// on the drop-in itself (?stage=17, seed 7, the rayAt probe): the old seat
// (497) opened on a dead slab — the launch rail's west end stood 0.2 m ahead
// of the sheet at chest height and the frame's centre was the missing span's
// far shoulder — while the look page's line (the arch rhythm receding pier
// after pier, the deck riding high, the white lid) sat below the sightline.
// At 491.5 the sheet stands where the climb's crest hands to the deck: east
// of the ramp term's window (x < 491) and west of the cap at 494's fade
// (x 492.2), so the deck's band alone is the ground under it (the viadflat
// tooth survives) and the opening view looks down the whole line — the first
// cap beat 1.3 m out, the launch rail and the missing span mid-frame, the
// gate at the axis head against the white lid.
export const PARK11_BOUND = PARK11.x1
export const PARK11_SEAT = { x: 491.5, z: 0 }
// #11081 — THE BATHS's gate: its own east edge is its bound, and its seat is
// the concourse's own flat on the tank's north-lip apron (530, −9 — 2 m east
// of the seam column, 4 m west of the rim rail's start: the pool's west wall
// starts at 534, so no pool term reaches it, and the concourse's flat 0 is
// the ground under it), facing +x the ride heading — the rider rolls east off
// the apron and onto the rim rail's start: the park's hot drop-in is the rim
// line's own pour, the 36 m coping grind along the tank's lip, and the pour
// off its east end drops the rider into the tank (or back onto the
// concourse). The viaduct's seat never moves: byte-identical by construction.
export const PARK12_BOUND = PARK12.x1
export const PARK12_SEAT = { x: 530, z: -9 }
// #11141 — THE CAMPUS's gate: its own east edge is its bound, and its seat is
// the quad's own flat on the hall's west apron (578, −8 — 2 m east of the seam
// column, 2 m west of the hall ramp's foot: the ramp starts at 580, so no ramp
// term reaches it, and the quad's flat 0 is the ground under it), facing +x the
// ride heading — the rider rolls east off the apron and onto the ramp's roll-on:
// the park's hot drop-in is the ramp's climb to the hall roof (a 0.257 max
// grade, the HILL band — the pump climbs it, the cruise crests it), the 18 m
// coping grind along the roof's north lip, and the pour off the roof's east end
// drops the rider to the apron and on through the gate's gap to the east bound.
// The baths' seat never moves: byte-identical by construction.
export const PARK13_BOUND = PARK13.x1
export const PARK13_SEAT = { x: 578, z: -8 }
export function meshHeightAt(x, z) {
    // #8161 — the district grid: the same MESH_STEP lattice running east from
    // the seam column to MESH_EAST. Node heights come from groundHeightAt —
    // the seam column itself (x = MESH_RANGE) still reads the PLAZA field, so
    // the bridge quad from the plaza's edge down onto the district's floor IS
    // the mesh's own triangulation, and this function reconstructs it exactly.
    if (x > MESH_RANGE) {
        if (x > MESH_EAST || Math.abs(z) > MESH_RANGE) return parkHeight(x, z)
        const ni = Math.ceil((MESH_EAST - MESH_RANGE) / MESH_STEP)
        const i = Math.min(Math.floor((x - MESH_RANGE) / MESH_STEP), ni - 1)
        const j = Math.min(Math.floor((z + MESH_RANGE) / MESH_STEP), Math.ceil((MESH_RANGE * 2) / MESH_STEP) - 1)
        const fx = (x - MESH_RANGE) / MESH_STEP - i
        const fz = (z + MESH_RANGE) / MESH_STEP - j
        const xa = MESH_RANGE + i * MESH_STEP, za = -MESH_RANGE + j * MESH_STEP
        const va = groundHeightAt(xa, za)
        const vb = groundHeightAt(xa, za + MESH_STEP)
        const vd = groundHeightAt(xa + MESH_STEP, za)
        const ve = groundHeightAt(xa + MESH_STEP, za + MESH_STEP)
        // same d–b diagonal as the plaza grid and buildPark's quads
        return fx + fz <= 1
            ? va + (vd - va) * fx + (vb - va) * fz
            : ve + (vb - ve) * (1 - fx) + (vd - ve) * (1 - fz)
    }
    if (Math.abs(x) > MESH_RANGE || Math.abs(z) > MESH_RANGE) return parkHeight(x, z)
    const n = Math.ceil((MESH_RANGE * 2) / MESH_STEP)
    const i = Math.min(Math.floor((x + MESH_RANGE) / MESH_STEP), n - 1)
    const j = Math.min(Math.floor((z + MESH_RANGE) / MESH_STEP), n - 1)
    const fx = (x + MESH_RANGE) / MESH_STEP - i
    const fz = (z + MESH_RANGE) / MESH_STEP - j
    const xa = -MESH_RANGE + i * MESH_STEP, za = -MESH_RANGE + j * MESH_STEP
    const va = parkHeight(xa, za)
    const vb = parkHeight(xa, za + MESH_STEP)
    const vd = parkHeight(xa + MESH_STEP, za)
    const ve = parkHeight(xa + MESH_STEP, za + MESH_STEP)
    // buildPark's quads split a(d,b) and e(b,d) — shared diagonal d–b:
    return fx + fz <= 1
        ? va + (vd - va) * fx + (vb - va) * fz
        : ve + (vb - ve) * (1 - fx) + (vd - ve) * (1 - fz)
}
export function wordSeatDy(W, lx, lz) {
    const nX = parkHeight(W.x + SEAT_E, W.z) - parkHeight(W.x - SEAT_E, W.z)
    const nZ = parkHeight(W.x, W.z + SEAT_E) - parkHeight(W.x, W.z - SEAT_E)
    // quaternion UP → n̂ (closed form for a fixed reference axis, then yaw q = qt·qy)
    const nl = Math.hypot(-nX, 2 * SEAT_E, -nZ)
    const a = -nX / nl, b = 2 * SEAT_E / nl, c = -nZ / nl
    let tx = c, ty = 0, tz = -a, tw = 1 + b
    const tl = Math.hypot(tx, ty, tz, tw) || 1
    tx /= tl; ty /= tl; tz /= tl; tw /= tl
    const hy = Math.sin(W.yaw / 2), cy = Math.cos(W.yaw / 2)
    const x = tx * cy - tz * hy, y = tw * hy, z = tz * cy + tx * hy, w = tw * cy
    // rows of R = quat→matrix we need to keep y exact: world y = H0 + R10·lx + R11·dy + R12·lz
    const R10 = 2 * (x * y + w * z)
    const R11 = 1 - 2 * (x * x + z * z)
    const R12 = 2 * (y * z - w * x)
    const H0 = parkHeight(W.x, W.z) + SEAT_CLEAR
    // slice 69: the target is the DRAWN surface — the rigid centre pose (H0)
    // stays the slice-64 parkHeight pose, but each vertex seats CLEAR above
    // meshHeightAt, the triangulation the renderer actually shows. On flats
    // this is word-for-word slice 68 (the two surfaces coincide there).
    const solve = (px, pz) => (meshHeightAt(px, pz) + SEAT_CLEAR - H0 - R10 * lx - R12 * lz) / R11
    const X = W.x + (1 - 2 * (y * y + z * z)) * lx + 2 * (x * z + w * y) * lz
    const Z = W.z + 2 * (x * z - w * y) * lx + (1 - 2 * (x * x + y * y)) * lz
    // fixed-point lift: the lift rides the normal, so it nudges x/z too (tilt
    // ≤ ~0.4 rad). Two passes converge to <1 mm even on the kicker crest,
    // where parkHeight's ss² curvature is the sharpest in the park.
    let dy = solve(X, Z)
    dy = solve(X + 2 * (x * y - w * z) * dy, Z + 2 * (y * z + w * x) * dy)
    return solve(X + 2 * (x * y - w * z) * dy, Z + 2 * (y * z + w * x) * dy)
}

// The gap of the day: fly the trench along +z without touching it.
export const GAP = { x0: -3.5, x1: 13.5, z0: 4, z1: 10.5, floor: -1.0 }

// ── The objective line (#3941 slice 56) ────────────────────────────────────
// THPS's arrow answers one question: WHERE IS THE OBJECTIVE NEXT. It reads
// the surface, not the sim — letters and the gap are park fixtures, and the
// rider's position is plain world state. Order-free like the win itself
// (slice 24: the goal fires at whatever letter lands last): the arrow points
// at the NEAREST uncollected letter, and once S-K-A-T-E is spelled the job
// left on the line is the trench — so the arrow hands over to the gap. When
// every objective is banked there is nothing left to find, and it goes dark.
// Slice 57 — the arrow marks what you must HIT, never the void between.
// GAP_LIP is the kicker's pop point, the same spot all three driven lines
// name as their takeoff waypoint: WP, WP_SPOT and WP_V3 now wire onto this
// constant, so what used to be a comment-only coincidence is structural —
// and since slice 60 the letters table rides it too (K sits on the lip).
// GAP_LAND sits past the trench's north edge — the sim pays a clear when the
// landing grounds at z ≥ GAP.z1 − 1.2, so past z1 is solid ground, aimable.
// Both anchors are OUTSIDE the hole: the arrow never aims into it.
// (Both constants are declared above LETTERS, where slice 60 needs them.)
// Slice 58 — the park's own hole predicate: the sim sets its paid-clear
// overHole flag on EXACTLY this test (sim.js), so the arrow and the scoring
// agree structurally on where the void is. A board more than AIM_AIR metres
// above the surface is flying; the sim lands the instant y touches h, so a
// grounded board reads h to the centimetre.
export const overVoid = (x, z) => parkHeight(x, z) < GAP.floor
export const AIM_AIR = 0.25
// The letter-leg void law (#9933, slice 56's still-open gap): does the
// straight approach from (x0,z0) to (x1,z1) cross the trench's hole? Sampled
// at 0.5 m against overVoid — the park's own floor predicate, the same test
// the sim's paid-clear rides — endpoints excluded (the rider's spot and the
// letter's pad are ground by definition; only the path between is judged).
export const crossesVoid = (x0, z0, x1, z1) => {
    const d = Math.hypot(x1 - x0, z1 - z0)
    const n = Math.max(1, Math.ceil(d / 0.5))
    for (let i = 1; i < n; i++) {
        const t = i / n
        if (overVoid(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return true
    }
    return false
}
export const nextObjective = (letters, gapDone, x, z, y = null, hdg = null, spots = LETTERS) => {
    let best = null
    let bestLeg = null
    for (const l of spots) {
        if (letters[l.k]) continue
        const d = Math.hypot(x - l.x, z - l.z)
        if (!best || d < best.d) best = { kind: 'letter', k: l.k, x: l.x, z: l.z, y: l.y, d }
        // #9933: the leg rides the best survivable line, not merely the
        // nearest pad. A letter whose straight approach crosses the void is
        // a flight the arrow does not owe the rider — the gap hand-over owns
        // flights, and only once the word is spelled. Prefer the NEAREST
        // letter whose line stays off the hole; if every line crosses it (a
        // rider stalled in the pit, or one ringed by the pipe's own floor),
        // nearest stands as the honest least-bad aim. The corridor laws
        // below are untouched — this re-cut only re-orders the letter legs.
        if (!crossesVoid(x, z, l.x, l.z) && (!bestLeg || d < bestLeg.d)) bestLeg = { kind: 'letter', k: l.k, x: l.x, z: l.z, y: l.y, d }
    }
    if (bestLeg) return bestLeg
    if (best) return best
    if (!gapDone) {
        // Slice 57: over the hole the arrow steers the landing; anywhere else
        // it marks the takeoff lip. Slice 58 makes "over" honest — slice 57's
        // corridor keyed on z alone, so a rider GROUNDED on the trench floor
        // (dropped in, failed short) was still steered at the north landing
        // while climbing out. Grounded in the pit re-arms the lip: the same
        // law the post-gap north already obeys — a failed try is paid by the
        // second run-up, not by the first landing. Airborne in the corridor
        // (the honest case slice 57 meant) keeps the landing hand-over, and a
        // rider beside the hole on solid ground keeps it too: ground reaches
        // the landing pad from there. A y the caller omits reads as grounded
        // — the conservative aim is the takeoff spot.
        // Slice 59 (#4464) — the arrow reads the FACE. THPS steers you the
        // way you are pointed, and the trench has two outs: the north wall
        // rises +2.2 m off the pit floor as a ride-up bank (landing speed
        // carries you up: land() keeps max(0.94·speed, airVXZ), and the flat
        // pit floor gm < 0.18 takes pushes), while the south rim +3.2 m and
        // GAP_LIP +4.2 m are the HARDER side. So a pit-stalled rider facing
        // north aims GAP_LAND — the honest near exit, still outside the hole —
        // and facing south (or unreported heading) keeps slice 58's lip. The
        // same face test governs airborne-over-void, which kills slice 58's
        // named flicker: a southbound hop out of the pit reads LIP at apex
        // AND touchdown (no ground/air flip-flop); northbound reads LAND
        // throughout. And a rider AIRBORNE over SOLID ground inside the z
        // corridor (x outside the trench) is not committed — THPS commits
        // only when the gap is under the board — so the lip wins there;
        // grounded beside the hole keeps slice 58's unconditional LAND.
        const sunk = overVoid(x, z)
        const grounded = !Number.isFinite(y) || y <= parkHeight(x, z) + AIM_AIR
        const face = Number.isFinite(hdg) ? Math.sin(hdg) : null
        // 1e-9 so a due-south heading (sin(π) = 1.2e-16) reads south, not
        // north; anything with a real +z component reads north.
        const pitNorth = face !== null && face > 1e-9
        const airNorth = face === null || face > 1e-9
        const committed = z > GAP.z0 && z < GAP.z1 && (grounded || sunk)
        const a = grounded && sunk
            ? (pitNorth ? GAP_LAND : GAP_LIP)
            : committed
                ? (airNorth ? GAP_LAND : GAP_LIP)
                : GAP_LIP
        return { kind: 'gap', k: 'GAP', x: a.x, z: a.z, y: a.y, d: Math.hypot(x - a.x, z - a.z) }
    }
    return null
}

// ── GEMS (#3246) — score-mode objects, +100 each ──────────────────────────
// Optional points off the win line, laid in three clusters: four along the
// roof (the second line's prize), six packed inside the secret bowl, four
// tucked at the far corners of the plaza. The win law never needs one.
export const GEM_PTS = 100
const gem = (x, z) => ({ x, z, y: parkHeight(x, z) + 1.0 })
export const GEMS = [
    // the roof line
    gem(-26, 18), gem(-21, 18), gem(-16, 18), gem(-11, 18),
    // the secret hoard
    gem(26, 6), gem(28, 6), gem(24, 6), gem(26, 8), gem(26, 4), gem(27.4, 7.4),
    // far corners of the plaza
    gem(-40, -16), gem(18, -14), gem(-16, 9), gem(30, 14),
]

// ── #3941 slice 84 (#4617): THE CARD LANDS ON TIME ─────────────────────────
// Every presentation timer in the cabinet used to decrement one fixed DT per
// rAF frame, so the 3.2 s lease card rode ~6.4 real seconds at 30 fps and the
// 15–20 the slice-72 harness measured on CI's software renderer. Juice that
// lands late reads as lag — on a phone it is the difference between a card you
// read and a card you waited through. This is the tick those timers ride:
// REAL seconds, clamped at the loop's own catch-up ceiling (PRES_CLAMP_MS —
// one long stall never eats a whole card), scaled by the special-trick slow-mo
// so a punch decays over the seconds the player actually lives inside the
// trick. The sim never calls this: cards, chips, camera kicks and the preview
// flight are presentation, and the sim's own clocks stay on their ticks.
export const PRES_CLAMP_MS = 250
export function presentationDelta(ms, slowMo) {
    return Math.max(0, Math.min(ms, PRES_CLAMP_MS)) / 1000 * Math.max(0, slowMo)
}
