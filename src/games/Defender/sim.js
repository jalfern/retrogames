// sim.js — the seeded engine and arcade scoring of DEFENDER (#1473 batch 17).
//
// Pre-port the Feb shell had no score, no lives and no terminal — the ship
// could not die — and terrain, wave dice and jitter all rolled off the raw
// unseeded RNG. This module extracts the whole simulation into one pure,
// seeded engine so Node audits can replay a planet and the scoring law without
// a browser, and so `?seed=N` replays the exact world (mulberry32 via
// seedRng, #1473).
//
// Fidelity (Williams arcade, 1981): landers (150) descend, abduct a human and
// haul it skyward; shot while carrying, the human falls — catch it (+250) and
// deliver it back to the surface (+500); a human that hits the ground is gone
// for the whole game. A lander that reaches the ground empty mutates into a
// mutant (1500) and hunts the ship — and so does one that reaches the TOP with
// its catch: the hauled human turns hostile there (#3453, the original's own
// mutant genesis). Clearing every lander and mutant resurfaces
// the wave — and pays the cabinet's survivor bonus, 100 per humanoid that
// lived (#9612; ten saved = the 1,000 cap). 3 lives, extra ship every 10,000,
// ~0.5 s death freeze
// (#1531), respawn grace, and the
// run ends honestly at GAME OVER. Documented gaps (see README): hyperspace,
// meteor-swarm bonus. Every position-based collision reads the wrap through
// wrapDelta — lasers, catch, friendly fire, ship contact, the diver's
// descent and the bomb blast — so the wrap seam is not a dead zone.
//
// The smart bomb (#3443 — Jon's #2016 answer A, "port it. Smart bomb on the
// B/secondAction button, 3 per wave"): B vaporizes every hostile inside the
// 1000 px screen window (a quarter of the planet — 2000 px at the arcade's
// 2:1 aspect), credits the normal table, drops a hauler's human falling, and
// never touches the fighter or a foot soldier. 3 per wave, refilled on the
// wave beat. Press-driven and rand-free: the witness stream cannot shift.

export const WORLD_WIDTH = 4000
export const HUMAN_COUNT = 10 // #9597: the cabinet carries ten humanoids per wave
export const LANDER_SPEED = 0.9      // descend/ascend pace, px per tick
export const MUTANT_SPEED = 2.4
// #3456 stage 3 — the 1981 endgame rule: when the wave's last LANDER dies, the
// surviving mutants speed up (the cabinet's "speeders"). The wave never ends
// quietly; the duel gets faster.
export const SPEEDER_SPEED = 3.0
export const WALK_SPEED = 0.3
// #3453 polish — the 1981 wave pressure timer: each wave runs a countdown and
// when it expires the LANDERS run hot (steeper dives, faster hauls). The
// cabinet's beat; rand-free, so the witness stream cannot shift.
export const WAVE_TIME = 60 * 60            // seconds × ticks-per-second
export const URGENT_LANDER_SPEED = LANDER_SPEED * 1.5

// #9669: the trickle — a wave's members arrive one every TRICKLE_EVERY ticks,
// not all at the wave tick. The cabinet's landers descend in sequence; a wave
// is not "in the level" until it has landed. Index-staggered and pure (no
// dice): spawnWave keeps its exact signature and draw order, and the two wave
// call sites stamp born = tick + i * TRICKLE_EVERY after the call. Hand-built
// worlds (defendercheck's `s.enemies = [...]` overwrite sites) carry no born
// field and read as born-at-arrival, so they pass unmodified.
export const TRICKLE_EVERY = 30             // ticks between arrivals (0.5 s)

// #9669: the born gate — an enemy interacts only once its arrival tick has
// come. Undefined born (hand-built worlds, storm rocks, mid-game spawns) is
// born-at-arrival.
export const isBorn = (e, tick) => e.born === undefined || e.born <= tick

// Arcade score table: lander 150, mutant 1500, falling human caught 250,
// carried human delivered 500, wave-end bonus 100 per living humanoid (ten
// saved pays the cabinet's 1,000 cap), extra ship every 10,000.
export const SCORE_LANDER = 150
export const SCORE_MUTANT = 1500
export const SCORE_CATCH = 250
export const SCORE_DELIVER = 500
export const SCORE_WAVE = 1000 // #9612: the cap — all ten saved
export const SCORE_HUMAN_SAVED = 100 // #9612: the cabinet's per-survivor bonus
export const BONUS_LIFE_EVERY = 10000
// #3453 — the 1981 Meteor Storm. Every fifth wave is a BONUS wave: twelve
// meteors streak west across the planet in a staggered column, each worth 250,
// and all twelve down inside 5 s pays the cabinet's 5,000 bonus. A meteor kills
// the fighter on contact (the existing contact law, read through the wrap) and
// is vaporized by laser or smart bomb at table value. No landers share a bonus
// wave — the storm IS the wave. rand-FREE spawn: the seedpin law holds.
export const BONUS_WAVE_EVERY = 5
export const METEOR_COUNT = 12
export const METEOR_SPEED = 8
export const SCORE_METEOR = 250
export const METEOR_BONUS = 5000
export const METEOR_BONUS_TICKS = 5 * 60

export const START_LIVES = 3
export const RESPAWN_DELAY = 60     // ~1 s dark before the ship returns
export const INVULN_TICKS = 120     // ~2 s blinking grace after respawn
export const DEATH_FREEZE = 30      // ~0.5 s the machine holds the dead frame
                                    // before the respawn countdown (#1531)

// #3443 (Jon's #2016 answer A): the smart bomb — 3 per wave, and the blast
// window is 1000 px of the 4000 px planet, wrap-aware and centered on the
// fighter. The cabinet showed a quarter of the field; 1000 px covers this
// port's widest view, so "everything on screen" is honest on every device.
export const BOMBS_PER_WAVE = 3
export const BOMB_SCREEN = 1000

// #9391 scout round — the cabinet's hostiles shoot back. Landers fire at the
// fighter and hunting mutants fire while they chase ("a ship is lost if it is
// hit by an enemy or its projectiles"). rand-FREE by law: the fire schedule
// derives from per-enemy tick counters seeded off geometry and the aim off the
// fire-tick's own vector, so the seed stream cannot shift by a single draw.
export const SHOT_SPEED = 2.6        // px/tick — loose like the cabinet's aim, dodgeable
export const SHOT_LIFE = 160         // ticks in flight before the round burns out
export const SHOT_BOX_X = 180        // engagement window: |wrap dx| to open fire
export const SHOT_BOX_Y = 80         // engagement window: |dy| to open fire
export const LANDER_FIRE_EVERY = 300 // one lander round every ~5 s
export const MUTANT_FIRE_EVERY = 210 // a hunting mutant every ~3.5 s
export const SHOT_HIT_X = 9          // the kill box a round has to land in
export const SHOT_HIT_Y = 7

// #9649 — the second wave roster. The cabinet's post-first-stage additions
// (Wikipedia, the source the README gap cites): "Baiters are fast moving discs
// that will shoot at or crash into the player ship. Bombers continually
// deposit floating mines throughout the playfield. Pods are slow moving objects
// that burst into a group of swarmers when shot. Swarmers, like baiters, home
// in on the player ship while shooting at it." Jarvis's own design intent
// (Retro Gamer, cited in the same article): swarmers and pods attack the SHIP,
// never the astronauts; baiters exist to stop the fighter lingering. Every die
// below rides the sim's seeded stream; the mine drop and the fire cadences are
// geometry-seeded and rand-FREE, the #9391 law.
export const BAITER_SPEED = 3.2       // fast discs — faster than a hunting mutant
export const SWARMER_SPEED = 2.7      // pod-burst hunters, a shade under a baiter
export const BOMBER_DRIFT = 0.5       // slow dridders that layer the sky
export const POD_DRIFT = 0.3          // slower still — the burst is their bite
export const BAITER_FIRE_EVERY = 240  // a baiter round every ~4 s
export const SWARMER_FIRE_EVERY = 270 // a swarmer round every ~4.5 s
export const BOMBER_DROP_EVERY = 200  // a mine every ~3.3 s — "continually"
export const MINE_SINK = 0.22         // mines FLOAT down, slowly
export const MINE_LIFE = 900          // ~15 s of floating before the burn-out
export const MINE_HIT_X = 10          // the kill box a mine has to land in
export const MINE_HIT_Y = 10
export const SWARM_BURST = 3          // a pod bursts into three swarmers
export const SCORE_BAITER = 500       // this port's own table, scaled to the
export const SCORE_BOMBER = 400       // cabinet's (lander 150 / mutant 1500 /
export const SCORE_POD = 200          // meteor 250): the pod pays least because
export const SCORE_SWARMER = 300      // shooting it feeds three hunters back

// #2167: thrust-hum pitch from the fighter's speed, finite AT THE SOURCE.
// A non-finite vx (any physics edge) must not silence the hum into a dropped
// audio cue — the arcade hum stays pitched, the NaN is named by the gates.
export const thrustHum = (vx) => 50 + (Number.isFinite(vx) ? Math.abs(vx) : 0) * 8

// Shortest signed distance on the wrap-around planet.
export function wrapDelta(dx, width = WORLD_WIDTH) {
    let d = dx % width
    if (d > width / 2) d -= width
    if (d < -width / 2) d += width
    return d
}

// Heightmap: one sample per 10 px, seeded wandering between the limits of
// the original's terrain band.
export function makeTerrain(rand, width, height) {
    const pts = []
    let y = height - 100
    for (let x = 0; x <= width; x += 10) {
        y += (rand() - 0.5) * 40
        if (y > height - 20) y = height - 20
        if (y < height - 200) y = height - 200
        pts.push(y)
    }
    return pts
}

// #9626: the floorless sky. A destroyed planet's terrain is null, and every
// ground reader (the ship's floor clamp, the autopilot's seat/wall/shot laws,
// the walk/fall/haul geometry) asks groundAt — the dead planet's answer is a
// floor so deep no law can reach it: the wall veto never grinds, the seat
// never dives, and the terrain kill (which reads the same number) never
// fires. Finite, never Infinity: the lookaheads subtract groundAt from
// groundAt (the rise law), and Infinity - Infinity is NaN.
export const VOID_DEPTH = 1e6

export function groundAt(pts, x) {
    if (!pts) return VOID_DEPTH
    const w = pts.length * 10 - 10
    let xi = x % w
    if (xi < 0) xi += w
    const i = Math.min(Math.floor(xi / 10), pts.length - 2)
    const t = (xi - i * 10) / 10
    return pts[i] * (1 - t) + pts[i + 1] * t
}

// #4704 peak-following band edges — the ONE source for renderer and harness law.
// #4699 stroked the wireframe in fixed 250 px slices of world index, so a mountain
// could straddle two tones at a slice edge. The cabinet palette followed whole peaks:
// every band edge sits at a VALLEY FLOOR — the ground sample nearest its nominal
// slot whose (flat) run is lower than BOTH flanking samples. The search goes out
// from the nominal index, ties to the earlier side; every summit's flanks run down
// to valley floors, so an edge never cuts a mountain — whole peaks render one tone,
// and no strict summit can coincide with an edge. The palette still cycles k % 4
// over 16 nominal slots, colour-true across the wrap seam (#4699's rhythm, kept).
// On cyclic terrain a valley always exists (the lowest point's run qualifies); a
// flat planet has none and keeps its nominal slots. Pure read of pts: zero RNG,
// zero physics — groundAt and every witness stream stay bit-stable.
export const TERRAIN_BAND_PTS = 25 // #4699's nominal band: 250 px, 16 around the planet

export function terrainBandBounds(pts, bandPts = TERRAIN_BAND_PTS) {
    const n = pts.length - 1 // live samples are 0..n-1; pts[n] mirrors the wrap seam
    // True valley floor: the maximal run of equal samples strictly below BOTH flanks.
    const isValley = (j) => {
        const c = pts[j]
        let a = j
        let b = j
        for (let g = 0; g < n && pts[(a - 1 + n) % n] === c; g++) a = (a - 1 + n) % n
        for (let g = 0; g < n && pts[(b + 1) % n] === c; g++) b = (b + 1) % n
        return pts[(a - 1 + n) % n] < c && pts[(b + 1) % n] < c
    }
    const bounds = []
    for (let b = 0; b < n; b += bandPts) {
        let v = b % n
        if (!isValley(v)) {
            for (let d = 1; d <= n; d++) { // nearest valley floor, earlier side first
                if (isValley((b - d + n) % n)) { v = (b - d + n) % n; break }
                if (isValley((b + d) % n)) { v = (b + d) % n; break }
            }
        }
        bounds.push(v)
    }
    return bounds
}

// Ten humans (#9597 — the cabinet's own ten per wave), evenly spread around
// the planet, each walking one way.
export function makeHumans(rand, pts) {
    const humans = []
    const seg = WORLD_WIDTH / HUMAN_COUNT
    for (let i = 0; i < HUMAN_COUNT; i++) {
        const x = (i + 0.2 + 0.6 * rand()) * seg
        humans.push({ x, y: groundAt(pts, x) - 4, dir: rand() < 0.5 ? -1 : 1, state: 'walk' })
    }
    return humans
}

// #9597 — the wave beat restores the street: the cabinet opens the wave with
// ten humanoids, so the beat seeds NEW walkers until the living count is ten
// again. A rescue in flight is never eaten (falling/carried humans keep their
// state and index — they land normally); the dead stay dead (a corpse is
// never resurrected — its slot stays 'dead', invisible to the renderer and
// to every hunter); the seed stream is the sim's own rand, so the witness
// cannot shift. The caller skips an overrun planet (#4305's desperation law
// fired; #9626's planet restoration owns that state until the fifth wave).
export function repopulateHumans(rand, pts, humans) {
    const out = humans.slice() // indices hold: s.carrying and e.carry point here
    let alive = 0
    for (const h of out) if (h.state !== 'dead') alive += 1
    while (alive < HUMAN_COUNT) {
        const x = rand() * WORLD_WIDTH
        out.push({ x, y: groundAt(pts, x) - 4, dir: rand() < 0.5 ? -1 : 1, state: 'walk' })
        alive += 1
    }
    return out
}

// #9649 — the wave's roster shape. Wave one is the cabinet's first stage:
// landers only. Every wave after the first staggers the next member in —
// baiters at 2, bombers at 3, pods at 4, swarmers at 6 (the fifth wave is the
// Meteor Storm and rides pure, #3453's no-join law) — then the mix persists
// and the counts keep growing, so late waves finally change shape. Pure
// function of the wave number: zero draws, pinned exactly.
export function rosterCounts(wave) {
    if (wave < 2) return { baiter: 0, bomber: 0, pod: 0, swarmer: 0 }
    const grow = (base, from, every, cap) => (wave < from ? 0 : Math.min(base + Math.floor((wave - from) / every), cap))
    return {
        baiter: grow(2, 2, 4, 4),
        bomber: grow(1, 3, 5, 2),
        pod: grow(1, 4, 6, 2),
        swarmer: grow(2, 6, 4, 4),
    }
}

// Wave field: the original opened with 8 landers; each wave adds one, capped
// at 12 so late waves stay survivable. #9649: from wave two the field also
// carries the second-wave roster — every member's place draws off the seeded
// stream (two draws each, plus one drift vx for the two dridders), so the
// wave-1 stream is untouched and every wave-2+ world replays bit-exact.
export function spawnWave(rand, wave, height) {
    const landers = []
    const count = Math.min(7 + wave, 12)
    for (let i = 0; i < count; i++) {
        landers.push({
            x: rand() * WORLD_WIDTH,
            y: 60 + rand() * Math.max(60, height * 0.45),
            vx: (rand() - 0.5) * 1.2,
            vy: 0.2 + rand() * 0.4,
            type: 'lander',
            state: 'wander',
            carry: null,
        })
    }
    const roster = rosterCounts(wave)
    const sky = () => 60 + rand() * Math.max(60, height * 0.45)
    for (let i = 0; i < roster.baiter; i++) {
        landers.push({ x: rand() * WORLD_WIDTH, y: sky(), vx: 0, vy: 0, type: 'baiter', state: 'hunt', carry: null })
    }
    for (let i = 0; i < roster.bomber; i++) {
        landers.push({ x: rand() * WORLD_WIDTH, y: sky(), vx: (rand() - 0.5) * BOMBER_DRIFT, vy: 0, type: 'bomber', state: 'drift', carry: null })
    }
    for (let i = 0; i < roster.pod; i++) {
        landers.push({ x: rand() * WORLD_WIDTH, y: sky(), vx: (rand() - 0.5) * POD_DRIFT, vy: 0, type: 'pod', state: 'drift', carry: null })
    }
    for (let i = 0; i < roster.swarmer; i++) {
        landers.push({ x: rand() * WORLD_WIDTH, y: sky(), vx: 0, vy: 0, type: 'swarmer', state: 'hunt', carry: null })
    }
    return landers
}

// How many extra ships the score has earned (arcade: one per 10,000).
export const livesForScore = (score) => Math.floor(score / BONUS_LIFE_EVERY)

// Meteor Storm (#3453): the bonus wave's column. Fixed geometry, NOT the seed
// stream — the storm enters at a deterministic place, westbound at 8 px/tick,
// twelve rocks in a diagonal band 70…334 so the low sky and the high line stay
// flyable. `burn` bounds the sweep: a rock that crosses the planet unseen burns
// up (no score) instead of orbiting forever, so every bonus wave still ends.
export function spawnBonusWave() {
    const meteors = []
    for (let i = 0; i < METEOR_COUNT; i++) {
        meteors.push({
            x: (2600 + i * 60) % WORLD_WIDTH,
            y: 70 + i * 24,
            vx: -METEOR_SPEED,
            vy: 0,
            type: 'meteor',
            state: 'streak',
            carry: null,
            burn: Math.ceil((WORLD_WIDTH + i * 60) / METEOR_SPEED) + 60,
        })
    }
    return meteors
}

// Count of still-living humans (walk/abducted/falling/carried all count;
// only `dead` is gone).
export const humansAlive = (humans) => humans.filter((h) => h.state !== 'dead').length

// WATCH route (#1637 batch 18; defends the humans since batch 19) — the patrol
// the attract screen already flies, extracted from index.jsx so ONE brain drives
// attract, seat and proof (the no-forked-brain law). Pure per-tick reaction: the
// planet's own job ranking. A lander HAULING a human outranks everything — shoot
// it and the human drops, recoverable; a lander on a dive is next. A held human
// is carried down the elevator and set back on the surface (+500, and a full
// street at wave clear is the arcade's own bonus). A falling human is flown into,
// not shot at: sit just above it and let gravity bring it into the harness (+250).
// Otherwise chase the nearest threat on the wrap (vertical proximity weighs more —
// the guns fire flat along the facing), lift off the wireframe it hugs, and fire
// at anything level inside laser range — EXCEPT when a walking human stands in the
// laser line closer than the target (the arcade's friendly-fire law runs both
// ways). No rand, no memory — honest from any position.
// Honest measure (defendercheck's WITNESS, two seeded 150-second patrol sets),
// re-read after #3445 (mortal grace) AND #3456 (the fidelity fix that made hunt
// mutants actually move): the route now survives 19/20 + 16/20 at the horizon,
// banks >= 9,650 + 5,950, clears waves on every seed and rescues 49 + 47.
// The copy claim "the patrol survives" stays retired until both sets are 20/20
// honestly. Any input takes over, and the seat releases with the run.
// The flat-line gun law (#3456 stage 3, factored so the HAUL can use it too):
// anything legally shootable down this level line takes the shot — nearest
// first — and a walking human closer than the target vetoes the line (the
// arcade friendly-fire law runs both ways). Returns { gun, hold } so the
// held-trigger tell travels with the veto wherever the route is working.
const lineGun = (s, p) => {
    let gunD = Infinity
    let gun = false
    let hold = false
    for (const e of s.enemies) {
        if (!isBorn(e, s.tick)) continue // #9669: pending members are not in the level yet
        const ex = wrapDelta(e.x - p.x)
        if (ex === 0 || Math.abs(ex) > 560 || Math.sign(ex) !== p.facing) continue
        if (Math.abs(e.y - p.y) >= 15) continue
        let blocked = false
        for (const h of s.humans) {
            if (h.state !== 'walk') continue
            const hd = wrapDelta(h.x - p.x)
            if ((hd === 0 ? p.facing : Math.sign(hd)) === Math.sign(ex) && Math.abs(hd) < Math.abs(ex) + 8 && Math.abs(h.y - p.y) < 10) blocked = true
        }
        if (blocked) { hold = true; continue }
        if (Math.abs(ex) < gunD) { gunD = Math.abs(ex); gun = true }
    }
    return { gun, hold }
}

// Wall veto (#3528): no job may ACCELERATE the hull into a riser it cannot
// out-climb. The #3497 race projects BRAKING and fires only while climbing —
// but the surviving holdout deaths were its mirror: the hover/aim jobs kept
// the throttle pressed toward a ~2 px/px ridge while cruising at vx ≈ 0.3, so
// the speed-scaled horizon (look = 24 + |vx|·20 ≈ 30 px) never reached the
// riser, and the projected line braked while the real hull accelerated (#3274
// at the killing tick: clr 17 with the floor 12 px ABOVE the hull just 20 px
// ahead, vx +0.28 and building). Braking stays the race's job — the veto
// refuses only presses that add speed toward the grind: it runs the REAL
// flight model (thrust as keyed, climb pressed from now) and lifts the press
// when that line grinds the wireframe; if coasting still grinds, the hull
// reverses; if even reversing grinds (a deep slot), climb alone. The guns
// keep firing — an escape never muzzles the fighter. Cruise-only: the
// package owns its brace laws (the #3497 diedHauling lesson).
const wallVeto = (s, input) => {
    const p = s.player
    if (s.over || p.dark > 0 || s.carrying !== null) return input
    const push = (input.right ? 1 : 0) - (input.left ? 1 : 0)
    if (!push || push * p.vx < -0.05) return input
    // The escape question is always the CLIMB line: thrust as keyed (thrust arg,
    // 0 = coast, −push = reverse) with the lift pressed from now. A line that
    // grinds despite climbing is a riser the job must not drive into; a valley
    // an elevator descends into is NOT — climbing out of it never grinds, so
    // the rescue dive keeps its horizontal press untouched.
    const fly = (thrust) => {
        let sx = p.x, sy = p.y, svx = p.vx, svy = p.vy
        for (let t = 0; t < 18; t++) {
            svx = Math.max(-8, Math.min(8, (svx + thrust * 0.5) * 0.98))
            svy = Math.max(-8, Math.min(8, (svy - 0.5) * 0.95))
            sx = ((sx + svx) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
            sy = Math.max(60, sy + svy)
            if (groundAt(s.terrain, sx) - sy < 10) return true
        }
        return false
    }
    if (!fly(push)) return input
    if (push > 0) input.right = false; else input.left = false
    if (!fly(0)) return input // coast + climb clears — lift the press, keep the job's vertical
    input.up = true
    input.down = false
    if (!fly(-push)) { if (push > 0) input.left = true; else input.right = true }
    return input
}

// #9391: the round veto — narrow BY LAW. Only a round already inside 70 px and
// closing gets a say, and it says it on the VERTICAL axis only: the job keeps
// its lane, its gun and its facing, because the wide-band veto measured WORSE
// (5/20 + 9/20 — it panicked the route out of its own evasions and muzzled it).
// The cabinet's pilot breaks the line at the last moment; so does the route:
// climb with a climbing round, drop off a diving one only when the wireframe
// leaves room. Terrain safety stays above it (wallVeto runs after this).
const shotVeto = (s, input) => {
    if (!s.eshots || s.over || s.player.dark > 0) return input
    const p = s.player
    // #9649: the mines join the scan — they float slow and straight, so the
    // same 70 px closing law and the same vertical-axis answer apply. One
    // brain drives attract, seat and proof; a hazard it cannot see is a
    // broken promise.
    const hazards = s.mines.length ? s.shots.concat(s.mines) : s.shots
    for (const sh of hazards) {
        const dx = wrapDelta(sh.x - p.x)
        const dy = sh.y - p.y
        if (dx * dx + dy * dy > 4900) continue
        if (dx * sh.vx + dy * sh.vy >= 0) continue
        input.up = false
        input.down = false
        // 96, not 56: a down-press runs ~15 ticks before the round leaves the
        // band and vy builds to ~7 — the 56 px window let the hull grind a
        // riser mid-evacuation (the witness set's one terrain death measured
        // at #9391). Clearance has to cover the SINK, like the terrain seat.
        if (sh.vy >= 0 && groundAt(s.terrain, p.x) - p.y > 96) input.down = true
        else input.up = true
        break
    }
    return input
}

export const watchRoute = (s) => wallVeto(s, shotVeto(s, cruiseRoute(s)))

const cruiseRoute = (s) => {
    const input = { left: false, right: false, up: false, down: false, fire: false }
    const p = s.player
    if (s.over || p.dark > 0) return input
    const dir = p.vx >= 0 ? 1 : -1
    // The endgame shape (#3456 stage 3): the wave's landers are all dead and
    // the surviving mutants run hot (SPEEDER_SPEED). Fleeing at cruise no
    // longer outlasts the last hunter — the route must fight the duel instead
    // of trailing it, and the wave can only close by killing. #9649 reads the
    // rule LITERALLY — no living lander, not "every enemy a mutant": the
    // roster's hunters ride the same endgame, and a dead planet's converted
    // wave (mutants + roster, no landers) runs hot like the cabinet's does.
    const onlyMutants = s.enemies.length > 0 && !s.enemies.some((e) => e.type === 'lander')
    // Terrain seat (#3456 stage 2): the look-ahead horizon scales with speed AND
    // with arrest distance — pressing up only buys ~0.5/tick of lift while inertia
    // keeps sinking ~2.7×vy, so the margin must cover the SINK, not the climb rate
    // (the old flat 30 px panic-climb fired late on a fast dive and grazed anyway;
    // the /wasup taxonomy proved the press was already down when the hull died).
    const sink = Math.max(0, p.vy) * 3
    const look = 24 + Math.abs(p.vx) * 20
    let aheadFloor = groundAt(s.terrain, p.x)
    for (let d = 14; d <= look; d += 14) aheadFloor = Math.min(aheadFloor, groundAt(s.terrain, p.x + dir * d))
    // Margin = current sink + terrain RISE across the horizon (closing
    // horizontally into rising ground adds relative descent vy alone misses).
    const climbMargin = 14 + sink + Math.max(0, groundAt(s.terrain, p.x) - aheadFloor) * 0.6
    const climbing = aheadFloor - p.y < climbMargin
    if (climbing) input.up = true
    // Canyon rule (#3456): a wall that gains more height over the horizon than a
    // full climb can gain is not a hill, it is a trap — turn off it and come back
    // along the contour. (Terrain here climbs up to 2 px per px; at dash speed
    // that outruns the fighter's lift, and /wasup deaths were exactly this.)
    const tRemain = Math.abs(p.vx) > 0.5 ? look / Math.abs(p.vx) : 60
    const climbGain = Math.min(8 * tRemain, 0.25 * tRemain * tRemain) * 0.8
    const riseAhead = groundAt(s.terrain, p.x) - groundAt(s.terrain, p.x + dir * look)
    const canyon = climbing && riseAhead > climbGain + 12
    // Mid-horizon ridge law (#3497): the canyon rule judges the horizon's END, so a
    // spike with clear air past it never fires — and every terrain death in the stage-4
    // autopsy (witness 6 + holdout 3, none of them hauling) reads the same: `up` was
    // HELD at the killing tick (vy down to −4.9) while the ridge gained faster than the
    // climb could buy. The race is decided by speed, not distance, so run the race:
    // project this hull BRAKING AND CLIMBING (the escape both presses at once — braking
    // lengthens the arrival time so ridges out-climbed at cruise pass under the climb,
    // and the horizon shrinks with the speed until the law releases by itself) and fire
    // only when even that best line grinds the wireframe inside the horizon. Slope
    // thresholds were measured first and rejected: they stole the haul (diedHauling
    // 1→6) and turned off climbable hills, the max-rise rule's 36→48 shape again.
    // Cruise-only — the package has its own brace laws below.
    if (climbing && !canyon && s.carrying === null) {
        let sy = p.y
        let svy = p.vy
        let svx = Math.abs(p.vx)
        let travelled = 0
        let doomed = false
        for (let t = 0; t < 40 && travelled < Math.min(look, 90); t++) {
            svy = Math.max(-8, (svy - 0.5) * 0.95)
            svx = Math.max(0, svx - 0.5) * 0.98
            sy += svy
            travelled += svx
            if (groundAt(s.terrain, p.x + dir * travelled) - sy < 10) { doomed = true; break }
        }
        if (doomed) {
            if (p.vx >= 0) input.left = true; else input.right = true
            // The gun stays live through the maneuver (#3456 architecture: the
            // flat-line law is independent of the steering job) — an escape from
            // the wireframe never muzzles the fighter.
            const escGun = lineGun(s, p)
            if (escGun.hold) input.holdTell = true
            if (escGun.gun) input.fire = true
            return input
        }
    }
    if (canyon) { if (p.vx >= 0) input.left = true; else input.right = true; return input }
    // Pulsed descent law: no branch free-falls past a gentle gait, and nothing
    // dives inside the near-ground zone (the elevator auto-delivers at clearance
    // 18, comfortably above this line).
    const canDown = p.vy < 2.6 && groundAt(s.terrain, p.x) - p.y > 26

    // Meteor Storm dodge (#3453): at 8 px/tick a streak owns the horizontal —
    // the escape is altitude, and it has to START while the fuse is long,
    // because ~1 px/tick of elevator cannot clear a ±16 kill band late. Reads
    // the projected hull like every momentum law on this planet: the press
    // starts before the rock is visible-dangerous, and terrain stays the boss
    // (prefer the dive only with real floor room, else climb).
    let rock = null
    let rockD = Infinity
    for (const e of s.enemies) {
        if (!isBorn(e, s.tick)) continue // #9669: pending members are not in the level yet
        if (e.type !== 'meteor') continue
        const fx = ((p.x + p.vx * 20) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
        const ex = Math.min(Math.abs(wrapDelta(e.x - p.x)), Math.abs(wrapDelta(e.x - fx)))
        if (ex < 460 && Math.abs(e.y - p.y) < 64 && ex < rockD) { rockD = ex; rock = e }
    }
    if (rock) {
        if (rock.y > p.y && canDown && aheadFloor - p.y > 110) input.down = true
        else input.up = true
        if (input.up && input.down) input.down = false
    }

    // Delivery, valley-site (#3456 stage 2): the held human only commits to the
    // floor while the floor within reach still admits the seat — if any sampled
    // ground ahead rises into the descent line, hold height and drift until the
    // ridge has passed (the seat itself is safe; it is the RIDING to it that died).
    if (s.carrying !== null) {
        const seat = groundAt(s.terrain, p.x) - 13
        const clrNow = groundAt(s.terrain, p.x) - p.y
        const elevatorD = p.vy < (clrNow > 26 ? 2.6 : 1.0)
        let riseAhead = false
        for (let d = 14; d <= 60 + Math.abs(p.vx) * 12; d += 14) {
            if (groundAt(s.terrain, p.x + dir * d) - p.y < 8 + sink) { riseAhead = true; break }
        }
        // Guns live during the haul (#3456 stage 3): the arcade fighter never
        // muzzles its cargo. The same flat-line law and friendly-fire veto that
        // guard the cruise apply at the elevator — ±1.2 px/tick of brake never
        // outran a 2.4 cap anyway; diedHauling (12 + 11) was the package being
        // hunted by a route that could neither flee nor answer.
        const haulGun = lineGun(s, p)
        if (haulGun.hold) input.holdTell = true
        if (haulGun.gun) input.fire = true
        // Nearest hostile in the package's airspace — with the same momentum
        // law (#3456 stage 3): read the fighter's projected position too, so
        // the brace starts before a dash commits the package into the hunter.
        let hunt = null
        let huntD = Infinity
        const hx = ((p.x + p.vx * 10) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
        const hy = p.y + p.vy * 6
        for (const e of s.enemies) {
            if (!isBorn(e, s.tick)) continue // #9669: pending members are not in the level yet
            const bx = Math.min(Math.abs(wrapDelta(e.x - p.x)), Math.abs(wrapDelta(e.x - hx)))
            const by = Math.min(Math.abs(e.y - p.y), Math.abs(e.y - hy))
            if (bx > 170 || by > 70) continue
            if (bx < huntD) { huntD = bx; hunt = { bx: wrapDelta(e.x - p.x), by: e.y - p.y, vy: e.vy } }
        }
        // Overhead pocket (#3456 stage 4): a hunter nearly ON the column and
        // closing vertically is beyond the horizontal laser — and the vertical
        // race is lost before it starts (climb is 0.5/tick, its dive is 3).
        // Every stage-4 package death read |bx| < 18, |by| 11–15, kvy ±2…3.
        // The package breaks the COLUMN instead: dash off the contact line at
        // full cruise (mutants track at 2.4 — cruise outruns), hold height,
        // and the elevator resumes once the tracker has passed.
        if (hunt && huntD < 40 && Math.abs(hunt.by) < 60 && hunt.by * hunt.vy < -0.2) {
            if (hunt.bx >= 0) input.left = true
            else input.right = true
            if (input.up && input.down) input.down = false
            return input
        }
        // The elevator is no blind spot (#3456): too close at delivery height
        // aborts the drop to cruise band rather than trading the haul for a
        // hull; the resume happens next tick once the threat clears.
        let facingLive = false
        if (hunt && huntD < 120 && Math.abs(hunt.by) < 46 && clrNow < 70) {
            input.up = true
            input.down = false
        } else if (hunt) {
            // Turn-and-brace WITH the package: flip toward the hunter so its own
            // approach walks into the 20/tick laser, hop off the kill band when
            // it comes level, and keep the seat line — the delivery resumes the
            // tick the lane clears.
            if (hunt.bx > 0) { input.right = true; facingLive = true }
            else if (hunt.bx < 0) { input.left = true; facingLive = true }
            if (huntD < 80 && Math.abs(hunt.by) < 17) {
                if (hunt.by >= 0 || clrNow < 100) input.up = true
                else if (canDown) input.down = true
            } else if (p.y > seat + 2) input.up = true
            else if (elevatorD && !climbing && !riseAhead && p.y < seat - 2) input.down = true
        } else {
            if (p.y > seat + 2) input.up = true
            else if (elevatorD && !climbing && !riseAhead && p.y < seat - 2) input.down = true
        }
        // Station-keeping: brake into the hover only while the airspace is
        // clear; braced, cap the dash instead of pinning the hull still.
        // L/R interlock (#3497, the holdout's kill shape): the cap yields
        // while a facing press is live inside hop distance — demanding the
        // OPPOSITE key there cancels thrust to ~0 and parks the package in
        // the ±16 kill box (holdout #6638 read left+right together at
        // vx −4.2, kdx 2). The dash INTO the laser line is the weapon
        // (mutants track at 2.4); braking at point-blank hands over the
        // kill. v1 yielded on any live facing press and re-scattered the
        // brace timing (minScore 35,850→20,200) — the <80 gate keeps the
        // cap everywhere the hop band hasn't committed.
        if (!hunt || huntD > 120) {
            if (p.vx > 1.2) input.left = true
            else if (p.vx < -1.2) input.right = true
        } else if (!(facingLive && huntD < 80)) {
            if (p.vx > 4) input.left = true
            else if (p.vx < -4) input.right = true
        }
        if (input.up && input.down) input.down = false
        return input
    }

    // Rescue: a human already falling is worth banking if the ship can get under
    // it before the surface — chase only a realistically reachable one (scaled to
    // how far it still has to fall and how low it already is), then sit just
    // above and let it drop into the harness.
    let fall = null
    let fallD = Infinity
    for (const h of s.humans) {
        if (h.state !== 'falling') continue
        const d = Math.abs(wrapDelta(h.x - p.x)) + Math.abs(h.y - p.y) * 3
        if (d < fallD) { fallD = d; fall = h }
    }
    if (fall && fallD < 1000 && !climbing) {
        const fdx = wrapDelta(fall.x - p.x)
        if (Math.abs(fdx) > 16) {
            if (fdx > 4) input.right = true
            else if (fdx < -4) input.left = true
        } else if (p.vx > 1.6) input.left = true
        else if (p.vx < -1.6) input.right = true
        const wantY = Math.min(fall.y - 12, groundAt(s.terrain, fall.x) - 18)
        if (canDown && p.y < wantY - 4) input.down = true
        else if (p.y > wantY + 6) input.up = true
        if (input.up && input.down) input.down = false
        return input
    }

    // Threat choice, weighted by the planet's job: a hauler is the top priority,
    // a diver next, everything else nearest-first. Fresh-facing gate (#3456):
    // nearest-after-wrap is NOT nearest — a target behind the nose only wins by
    // flipping the fighter and sweeping the corridor through its kill band, the
    // channel the enemy-death column counted under V6. It costs 3.5× here.
    let best = null
    let bestD = Infinity
    for (const e of s.enemies) {
        if (!isBorn(e, s.tick)) continue // #9669: pending members are not in the level yet
        // #3453: a storm rock is not a job — it comes to you, and the flat-line
        // gun below still takes every legal shot at it. Chasing one is how the
        // hull parks itself in an 8 px/tick lane.
        if (e.type === 'meteor') continue
        let d = Math.abs(wrapDelta(e.x - p.x)) + Math.abs(e.y - p.y) * 6
        if (e.type === 'lander' && e.carry !== null) d *= 0.25
        else if (e.type === 'lander' && e.state === 'descend') d *= 0.7
        const edx = wrapDelta(e.x - p.x)
        const eface = edx === 0 ? p.facing : Math.sign(edx)
        // A hauler is never demoted by the facing gate — the rescue job outranks
        // the sweep risk (the planet's own law, pinned in defendercheck). Nor is
        // anything in the speeder endgame: with only hunters left, EVERY target
        // is the duel and the tax would have the route fly with its back turned.
        if (eface !== p.facing && !(e.type === 'lander' && e.carry !== null)) d *= 3.5
        if (d < bestD) { bestD = d; best = e }
    }
    if (best) {
        const dx = wrapDelta(best.x - p.x)
        const dy = best.y - p.y
        const f = dx === 0 ? p.facing : Math.sign(dx)
        const aligned = Math.abs(dy) < 15 && Math.abs(dx) < 560 && (dx === 0 || Math.sign(dx) === p.facing)
        // Friendly-fire guard: never send a laser down a line where a walking
        // human stands closer than the target — your shots kill humans too.
        let shield = false
        if (aligned) {
            for (const h of s.humans) {
                if (h.state !== 'walk') continue
                const hd = wrapDelta(h.x - p.x)
                if (Math.abs(hd) < Math.abs(dx) + 8 && Math.sign(hd || p.facing) === Math.sign(dx || p.facing) && Math.abs(h.y - p.y) < 10) shield = true
            }
        }
        // A hostile closing from astern (#3456): turn and BRACE, don't flee.
        // Fleeing at cruise outruns a mutant (cap 2.4) forever — several holdout
        // seeds scored 7,800 and never cleared the wave because they could never
        // shake or kill the last hunter. Facing it makes its own approach close
        // the duel at 2.4 while the laser (20/tick, and the guns are already
        // level-aligned) wins the range war; vertical dodge stays live under it.
        // A hostile on the side the nose does NOT point at (#3456 stage 3,
        // re-keyed from velocity to FACING — the death taxonomy showed 123/151
        // witness contacts landing while the hull faced away from the killer):
        // that hunter gets FACED. Its own closing speed walks it into the
        // 20/tick laser, the wave actually ends, and braked drift no longer
        // presents a free back to anything astern. Vertical: match its altitude
        // with room, hop off the line if it arrives level before the gun can.
        let rear = null
        let rearD = Infinity
        for (const e of s.enemies) {
            if (!isBorn(e, s.tick)) continue // #9669: pending members are not in the level yet
            const bx = wrapDelta(e.x - p.x)
            // In the speeder endgame the duel is whatever the nose does not
            // point at; otherwise stage 2's velocity-key (an astern chaser of a
            // fleeing hull) stands.
            const onRear = p.vx >= 0 ? bx < -8 : bx > 8
            if (onRear && Math.abs(bx) < 150 && Math.abs(e.y - p.y) < 40 && Math.abs(bx) < rearD) { rearD = Math.abs(bx); rear = e }
        }
        // The rescue job outranks the brace (the planet's law): while a hauler is
        // THE job, steer the job, not the duel.
        const chaserBehind = rear !== null && !(best.type === 'lander' && best.carry !== null)
        // Hover-kill (#3456 — the elevator's ±1.2 rule generalized): INSIDE the
        // late bracket the hull stops paying the duel with its body — the laser
        // closes at 20 whatever the hull does, so braking just keeps the hull out
        // of the ±16 band while the shot walks the rest. Late, not early: dwelling
        // at range is what fed chasers in v1.
        const hover = !chaserBehind && !shield && f === p.facing && Math.abs(dy) < 24 && Math.abs(dx) < 220
        // Crossfire bail (#3456): anything already inside the outer band is
        // dodged out of the kill band VERTICALLY, whatever the target list says —
        // mutants match horizontal speed, but few vertical sprints. Autopsy: the
        // route kept dying at dy +9..14 with its guns aimed elsewhere. Stage 3
        // widens the band (90/34): the failing seeds died at dy 18–30 with the
        // general aim still steering the hull TOWARD the hunter one axis while
        // it closed on the other — bail starts before the aim can deliver it.
        let close = null
        let closeD = Infinity
        // Stage 3 momentum law: the band reads the ship's PROJECTED position
        // (10 ticks of velocity ahead), not just its foot. Every stage-3
        // autopsy death was momentum — a dash or vy built by the aim/flight of
        // earlier ticks carrying the hull into a threat the escape already
        // "saw"; a memoryless brain that only reacts at contact distance can
        // never null 8 px/tick in 20 px. Reading ahead is the fix.
        const qx = ((p.x + p.vx * 10) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
        const qy = p.y + p.vy * 6
        for (const e of s.enemies) {
            if (!isBorn(e, s.tick)) continue // #9669: pending members are not in the level yet
            const ex = Math.min(Math.abs(wrapDelta(e.x - p.x)), Math.abs(wrapDelta(e.x - qx)))
            const ey = Math.min(Math.abs(e.y - p.y), Math.abs(e.y - qy))
            if (ex < 90 && ey < 34 && ex < closeD) { closeD = ex; close = e }
        }
        if (close) {
            // Flee the hug in BOTH axes at cruise (> the mutant's 2.4 cap) —
            // braking inside the danger bubble is how v1 fed the route to the
            // hunters; separation first, the brace kills it at range after.
            const cy = close.y - p.y
            if (cy > 4) input.up = true
            else if (canDown && aheadFloor - p.y > 70) input.down = true
            const cx = wrapDelta(close.x - p.x)
            if (cx > 0) { if (p.vx > -4.5) input.left = true }
            else if (p.vx < 4.5) input.right = true
        } else if (shield) {
            // The shot the rules refuse, the body must also refuse: RUN from a
            // blocked line (mutants cap at 2.4 — cruise outruns them) until the
            // foot soldier has walked out (0.3/tick); creeping into a shielded
            // target was the front-+dy enemy bucket this stage had to close.
            // (#1907 tell lives in the gun block — one source, one mutant.)
            if (Math.abs(dx) < 300) {
                if (dx > 0) { if (p.vx > -4.2) input.left = true }
                else if (p.vx < 4.2) input.right = true
            }
            if (canDown && dy > 24) input.down = true
            else if (dy < -12) input.up = true
        } else if (chaserBehind) {
            const rr = Math.sign(wrapDelta(rear.x - p.x))
            if (onlyMutants && s.enemies.length === 1 && rearD > 90 && Math.abs(rear.y - p.y) < 12) {
                // Last-hunter endgame (#3456 stage 3): with the wave's landers
                // gone, trailing the survivor past the horizon never closes it.
                // When it is ALREADY level (the gun will fire the tick the nose
                // comes around) and at clean range, flip and let its approach
                // walk into the laser — a bounded, shootable duel, not a trade.
                if (rr > 0) input.right = true
                else input.left = true
            } else {
                if (p.vx * rr > -1.4) { if (rr > 0) input.right = true; else input.left = true }
                const ry = rear.y - p.y
                if (canDown && ry > 10) input.down = true
                else if (ry < -10) input.up = true
            }
        } else if (hover) {
            if (p.vx > 2.2) input.left = true
            else if (p.vx < -2.2) input.right = true
            else if (Math.abs(p.vx) < 0.9) { if (f > 0) input.right = true; else input.left = true }
        } else if (dx > 6) input.right = true
        else if (dx < -6) input.left = true
        if (!climbing && !shield && !close) {
            // Stage 3: vertical AIM never commits the hull into a contact
            // column — an enemy just off the nose vertically closes into the
            // ±16 kill band faster than a built-up vy nulls. When the shot
            // line is also a contact column, hold height; the target presents
            // itself (and `close` owns the escape) long before the climb does.
            const contactColumn = (towardDown) => s.enemies.some(e => {
                if (!isBorn(e, s.tick)) return false // #9669: pending members are not in the level yet
                const ex = Math.abs(wrapDelta(e.x - p.x))
                const ey = e.y - p.y
                return ex < 60 && (towardDown ? (ey > 10 && ey < 90) : (ey < -10 && ey > -90))
            })
            if (canDown && dy > 10 && !contactColumn(true)) input.down = true
            else if (dy < -10 && !contactColumn(false)) input.up = true
        }
    }
    // The gun is independent of the patrol's chosen job (#3456): anything legally
    // shootable down this flat line takes the shot — nearest first — whatever the
    // threat list decided, and walking human-closer-than-target vetoes the line
    // (the arcade friendly-fire law runs both ways). An aligned-but-vetoed line
    // still shows the hold tell.
    const line = lineGun(s, p)
    if (line.hold) input.holdTell = true
    if (line.gun) input.fire = true
    // Thrust interlock (#3456): lift always outranks dive. U-and-D together used
    // to cancel to ~0 and the trace showed the route sinking into rising ground
    // one neutered tick at a time while both keys were held.
    if (input.up && input.down) input.down = false
    return input
}

// One full simulation step. `input` = {left,right,up,down,fire}; the planet
// wrap, scoring, abduction chain, mutation and terminal all live here, driven
// by a single mulberry32 stream `rand` (seedRng(seed)).
export function createSim({ rand, height, twoPlayer = false, eshots = true }) {
    const s = {
        tick: 0,
        score: 0,
        lives: START_LIVES,
        wave: 1,
        over: false,
        bonusLives: 0,
        // #3533: hot-seat 2P — alternating turns. One fighter, one world, two
        // scorecards. `players` holds per-player {score, lives, bonusLives};
        // s.score/s.lives/s.bonusLives stay mirrored to the ACTIVE player, so
        // every 1P reader (and every witness) keeps the exact same value.
        players: [{ score: 0, lives: START_LIVES, bonusLives: 0 }],
        active: 0,
        twoPlayer: twoPlayer === true,
        terrain: makeTerrain(rand, WORLD_WIDTH, height),
        humans: [],
        enemies: [],
        lasers: [],
        shots: [],          // #9391: hostile rounds in flight (landers + mutants)
        mines: [],          // #9649: floating mines in flight (bombers' weapon)
        eshots: eshots !== false, // #9391: the fire law; tests of older laws pin it off
        particles: [],
        player: { x: 200, y: 200, vx: 3, vy: 0, facing: 1, cooldown: 0, dark: 0, invuln: 0 },
        carrying: null,
        freeze: 0,
        celebrate: 0, // #1907: wave-clear celebration ticks (the planet-explode beat)
        bombs: BOMBS_PER_WAVE, // #3443: smart-bomb stock, refilled at every wave beat
        prevBomb: false,       // edge-trigger: one press = one bomb, held ≠ stream
        bombFlash: 0,          // the white detonation beat the renderer paints
        speedMode: false,      // #3456 stage 3: landerless wave — the mutants run hot
        waveClock: WAVE_TIME,  // #3453: per-wave countdown; at 0 the landers go urgent
        urgent: false,
        overrun: false,        // #4305: desperation law fired — every human lost, the planet is mutants-only
        planetDead: false,     // #9626: the planet blew — terrain null, open space, until the fifth wave rebuilds it
        bonus: false,          // #3453: the fifth wave is a Meteor Storm
        meteorsDown: 0,        // rocks vaporized this bonus wave (12 in 5 s = +5,000)
        bonusTimer: 0,         // the storm's 5-second full-clear window
        events: [],
    }
    if (s.twoPlayer) s.players.push({ score: 0, lives: START_LIVES, bonusLives: 0 })
    s.humans = makeHumans(rand, s.terrain)
    s.enemies = spawnWave(rand, 1, height)
    // #9669: the opening wave trickles in from tick 0, one member per beat —
    // member 0 lands at once, the rest follow every TRICKLE_EVERY ticks.
    s.enemies.forEach((e, i) => { e.born = s.tick + i * TRICKLE_EVERY })

    // 1P reads s.score/s.lives/s.bonusLives directly (the 1P witness keeps the
    // exact same stream); the players[0] mirror exists so the 2P scorecards
    // report honestly — the canonical score lives in s.score for 1P.
    // 2P's canonical score lives in players[active]; s.* mirrors it back so
    // 1P-shaped readers (and the harness) still work, and addScore/die route
    // through the active player.
    const syncActive = () => {
        const a = s.players[s.active]
        s.score = a.score
        s.lives = a.lives
        s.bonusLives = a.bonusLives
    }
    const syncMirror = () => {
        const a = s.players[0]
        a.score = s.score
        a.lives = s.lives
        a.bonusLives = s.bonusLives
    }

    // #1907: kills read by COLOR, like the cabinet — landers pop green, mutants
    // burst red, the wreck burns orange, a lost human sparks gold.
    // #3540: the same draw, three shapes. The lander puffs — slow, lingering,
    // growing cloud. The mutant cracks — a fast streak. The meteor shards —
    // cold rock that falls. Every kind consumes the same rand draws (one vx,
    // one vy per particle), so the seed stream cannot shift; the shape comes
    // from how the drawn velocity is scaled, how long the particle lives and
    // how the renderer draws it.
    const killFx = (x, y, n, col = '#ffffff', kind = null) => {
        for (let i = 0; i < n; i++) {
            const vx = (rand() - 0.5) * 10
            const vy = (rand() - 0.5) * 10
            if (kind === 'puff') {
                s.particles.push({ x, y, vx: vx * 0.5, vy: vy * 0.5, life: 40, col, kind })
            } else if (kind === 'crack') {
                s.particles.push({ x, y, vx: vx * 1.6, vy: vy * 1.6, life: 22, col, kind })
            } else if (kind === 'shard') {
                s.particles.push({ x, y, vx: vx * 0.8, vy: vy * 0.8 - 1.2, life: 34, col, kind, grav: 0.18 })
            } else {
                s.particles.push({ x, y, vx, vy, life: 30, col })
            }
        }
    }
    // #1907: a rand-FREE burst — the seedpin law says the witness stream may
    // not shift by a single draw, so announced flashes use a fixed pattern.
    const flashBurst = (x, y, col) => {
        for (let i = 0; i < 8; i++) {
            s.particles.push({ x, y, vx: Math.cos(i * Math.PI / 4) * 4, vy: Math.sin(i * Math.PI / 4) * 4, life: 22, col })
        }
    }

    const addScore = (pts) => {
        if (s.twoPlayer) {
            const a = s.players[s.active]
            a.score += pts
            if (livesForScore(a.score) > a.bonusLives) { a.bonusLives += 1; a.lives += 1; s.events.push({ t: 'bonus' }) }
            syncActive()
        } else {
            s.score += pts
            if (livesForScore(s.score) > s.bonusLives) { s.bonusLives += 1; s.lives += 1; s.events.push({ t: 'bonus' }) }
            syncMirror()
        }
    }

    // #3453: a vaporized rock — table value 250, and twelve inside the 5 s
    // window pay the cabinet's 5,000 storm bonus. rand-FREE FX (seedpin).
    const meteorKill = (e, fx) => {
        addScore(SCORE_METEOR)
        s.meteorsDown += 1
        // #7053: the event carries the rock's death spot so the renderer can
        // pop +250 WHERE the kill happened — the last silent 250-point payout.
        // Still rand-FREE and state-free: x/y are read off the rock, never drawn.
        s.events.push({ t: 'killMeteor', pts: SCORE_METEOR, x: e.x, y: e.y })
        fx(e.x, e.y, '#9ad8ff') // cold-blue ice-rock burst — distinct from green/red
        if (s.bonus && s.bonusTimer > 0 && s.meteorsDown >= METEOR_COUNT) {
            addScore(METEOR_BONUS)
            s.events.push({ t: 'meteorBonus', pts: METEOR_BONUS })
        }
    }

    // #9649: "Pods are slow moving objects that burst into a group of swarmers
    // when shot" (Wikipedia). The burst is a fixed fan — three swarmers at
    // 60° steps below the horizontal, rand-FREE, the seedpin holds by
    // construction; the burst is the pod's bite, not a bonus. A BOMB-killed pod
    // does NOT burst: the detonation cleared the window itself, and a burst
    // into it would read as a broken promise (#9391's round-eating law,
    // applied to the burst).
    const podBurst = (e) => {
        for (let i = 0; i < SWARM_BURST; i++) {
            const ang = Math.PI / 2 + (i - 1) * (Math.PI / 3) // straight down ±60°
            s.enemies.push({
                x: e.x + Math.cos(ang) * 16,
                y: e.y + Math.sin(ang) * 16,
                vx: Math.cos(ang) * 1.6,
                vy: Math.sin(ang) * 1.6,
                type: 'swarmer',
                state: 'hunt',
                carry: null,
            })
        }
        s.events.push({ t: 'podBurst', x: e.x, y: e.y })
    }

    // #3443 — the smart bomb (Jon's #2016 answer A). One press vaporizes every
    // hostile inside the 1000 px screen window around the fighter, wrap-aware,
    // each dying at its table value; a hauler's cargo drops FALLING (catchable,
    // the same law as a shot hauler). The blast is selective like the cabinet's:
    // never the pilot, never a foot soldier. rand-FREE end to end — the FX use
    // the fixed flash pattern, so even a human pressing B cannot shift the seed
    // stream (the seedpin law), and watchRoute never presses at all.
    const smartBomb = (p) => {
        s.bombs -= 1
        s.bombFlash = 18
        let kills = 0
        for (const e of s.enemies) {
            if (!isBorn(e, s.tick)) continue // #9669: pending members are not in the level yet
            if (e.dead || Math.abs(wrapDelta(e.x - p.x)) > BOMB_SCREEN / 2) continue
            e.dead = true
            kills += 1
            if (e.type === 'lander') {
                addScore(SCORE_LANDER)
                s.events.push({ t: 'killLander', pts: SCORE_LANDER })
                flashBurst(e.x, e.y, '#3dff5e')
                if (e.carry !== null) {
                    const h = s.humans[e.carry]
                    h.state = 'falling'
                    h.vy = 1
                    e.carry = null
                }
            } else if (e.type === 'meteor') {
                meteorKill(e, flashBurst)
            } else if (e.type === 'baiter') {
                addScore(SCORE_BAITER)
                s.events.push({ t: 'killBaiter', pts: SCORE_BAITER, x: e.x, y: e.y })
                flashBurst(e.x, e.y, '#ff5ea8')
            } else if (e.type === 'bomber') {
                addScore(SCORE_BOMBER)
                s.events.push({ t: 'killBomber', pts: SCORE_BOMBER, x: e.x, y: e.y })
                flashBurst(e.x, e.y, '#7b8cff')
            } else if (e.type === 'pod') {
                // #9649: the bomb kills the pod SILENTLY — no burst. The
                // detonation cleared the window itself; spawning three hunters
                // into it would read as a broken promise (#9391's law).
                addScore(SCORE_POD)
                s.events.push({ t: 'killPod', pts: SCORE_POD, x: e.x, y: e.y })
                flashBurst(e.x, e.y, '#8affd4')
            } else if (e.type === 'swarmer') {
                addScore(SCORE_SWARMER)
                s.events.push({ t: 'killSwarm', pts: SCORE_SWARMER, x: e.x, y: e.y })
                flashBurst(e.x, e.y, '#c77dff')
            } else {
                addScore(SCORE_MUTANT)
                s.events.push({ t: 'killMutant', pts: SCORE_MUTANT })
                flashBurst(e.x, e.y, '#ff5555')
            }
        }
        // #9391: the blast eats the rounds already in flight inside the window —
        // a detonation that leaves incoming fire alive reads as a broken promise.
        s.shots = s.shots.filter((sh) => Math.abs(wrapDelta(sh.x - p.x)) > BOMB_SCREEN / 2)
        // #9649: and the mines — the same law, the same window.
        s.mines = s.mines.filter((m) => Math.abs(wrapDelta(m.x - p.x)) > BOMB_SCREEN / 2)
        // The detonation ring — fixed pattern, deterministic, no rand.
        for (let i = 0; i < 16; i++) {
            s.particles.push({ x: p.x, y: p.y, vx: Math.cos(i * Math.PI / 8) * 7, vy: Math.sin(i * Math.PI / 8) * 7, life: 18, col: '#ffffff' })
        }
        s.events.push({ t: 'bomb', kills })
    }

    const die = () => {
        s.events.push({ t: 'die' })
        killFx(s.player.x, s.player.y, 16, '#ff8a3c')
        if (s.twoPlayer) {
            const a = s.players[s.active]
            a.lives -= 1
            if (a.lives <= 0) {
                a.lives = 0
                syncActive()
                const other = s.players[s.active ^ 1]
                if (other && other.lives > 0) {
                    // #3533: the seat passes — the waiting player takes the
                    // stick on the same world. No freeze, no respawn countdown:
                    // the handoff is its own beat.
                    s.active ^= 1
                    syncActive()
                    s.player.x = 200
                    s.player.y = 200
                    s.player.vx = 3
                    s.player.vy = 0
                    s.player.dark = 0
                    s.player.invuln = INVULN_TICKS
                    s.player.cooldown = 0
                    s.freeze = 0
                    s.events.push({ t: 'turn', player: s.active + 1 })
                    // A human carried at death drops — catchable by the new seat.
                    if (s.carrying !== null) {
                        const h = s.humans[s.carrying]
                        h.state = 'falling'
                        h.vy = 1
                        s.carrying = null
                    }
                    return
                }
                syncActive()
                s.over = true
                s.events.push({ t: 'over' })
                return
            }
            syncActive()
        } else {
            s.lives -= 1
            if (s.lives <= 0) {
                s.lives = 0
                syncMirror()
                s.over = true
                s.events.push({ t: 'over' })
                return
            }
            syncMirror()
        }
        s.player.x = 200
        s.player.y = 200
        s.player.vx = 3
        s.player.vy = 0
        s.player.dark = RESPAWN_DELAY
        s.player.invuln = RESPAWN_DELAY + INVULN_TICKS
        s.freeze = DEATH_FREEZE // the machine holds the explosion on screen
        // A ship captured at death is dropped; if it falls through the ground
        // it dies, like everything else that hits the surface.
        if (s.carrying !== null) { s.humans[s.carrying].state = 'falling'; s.humans[s.carrying].vy = 1; s.carrying = null }
    }

    s.step = (input) => {
        s.tick += 1
        s.events = []
        if (s.over) return s
        // Death pause (#1531): the cabinet froze the screen with the wreck on
        // it for half a second before the respawn countdown — nothing moves,
        // particles included; only the clock runs.
        if (s.freeze > 0) { s.freeze -= 1; return s }
        if (s.celebrate > 0) s.celebrate -= 1 // #1907: the wave-clear beat burns its own clock
        if (s.bombFlash > 0) s.bombFlash -= 1 // #3443: the detonation white fades

        // #3453: the per-wave countdown. At zero the wave goes urgent — landers
        // dive and haul at URGENT_LANDER_SPEED until the wave turns over. The
        // edge fires once per wave; freeze (GAME OVER beat) pauses the clock.
        if (s.waveClock > 0) s.waveClock -= 1
        // #3453: the storm's full-clear window burns on the same clock.
        if (s.bonus && s.bonusTimer > 0) s.bonusTimer -= 1
        if (s.waveClock === 0 && !s.urgent) {
            s.urgent = true
            s.events.push({ t: 'waveUrgent' })
        }

        const p = s.player

        // Speeder endgame (#3456 stage 3, the 1981 rule): with every lander of
        // the wave dead, the surviving mutants hunt faster — the wave cannot be
        // finished by outlasting the last hunter. The transition is rand-free
        // (a state edge, not a draw), so the seed stream cannot shift. #9649:
        // the rule is read LITERALLY — no living lander. The old every-mutant
        // proxy was equivalent while waves held only landers and mutants; the
        // roster's hunters (and a dead planet's converted wave) keep the prose
        // true and the endgame chaining.
        const speedMode = s.enemies.length > 0 && !s.enemies.some((e) => e.type === 'lander')
        if (speedMode && !s.speedMode) s.events.push({ t: 'speedup' })
        s.speedMode = speedMode

        // --- Player flight (inertia like the Jupiter fighter) ---
        if (p.dark > 0) {
            p.dark -= 1
        } else {
            if (input.left) { p.vx -= 0.5; p.facing = -1 }
            if (input.right) { p.vx += 0.5; p.facing = 1 }
            if (input.up) p.vy -= 0.5
            if (input.down) p.vy += 0.5
        }
        // #3445: the grace burns EVERY tick, not only while dark. The pre-fix
        // line sat inside the dark branch, so once dark hit 0 invuln froze at
        // 120 — every collision check (invuln <= 0) was false forever and the
        // pilot was immortal after its first crash. The cabinet promises ~1 s
        // dark + ~2 s blinking invulnerability, then you are mortal again.
        if (p.invuln > 0) p.invuln -= 1
        p.vx *= 0.98
        p.vy *= 0.95
        p.vx = Math.max(-8, Math.min(8, p.vx))
        p.vy = Math.max(-8, Math.min(8, p.vy))
        p.x = ((p.x + p.vx) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
        p.y += p.vy
        if (p.y < 60) p.y = 60
        if (s.planetDead) {
            // #9626: open space — no wireframe, no floor hazard. The screen's
            // bottom edge is the limit (the planet's deepest sample was
            // height-20; the hull stays a hair above it).
            if (p.y > height - 16) p.y = height - 16
        } else {
            const ceil = groundAt(s.terrain, p.x)
            if (p.dark <= 0 && p.invuln <= 0 && ceil - p.y < 8) { die(); return s }
            if (p.y > ceil - 8) p.y = ceil - 8
        }
        if (p.cooldown > 0) p.cooldown -= 1

        // --- Smart bomb (#3443): edge-triggered B, never during dark/death ---
        const bombPress = !!input.bomb && !s.prevBomb
        s.prevBomb = !!input.bomb
        if (bombPress && s.bombs > 0 && p.dark <= 0) smartBomb(p)

        // --- Lasers ---
        if (input.fire && p.cooldown <= 0 && p.dark <= 0) {
            s.lasers.push({ x: p.x + (p.facing === 1 ? 20 : -20), y: p.y, vx: p.facing * 20, life: 60 })
            p.cooldown = 10
        }
        s.lasers.forEach((l) => {
            l.x = ((l.x + l.vx) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
            l.life -= 1
        })
        s.lasers = s.lasers.filter((l) => l.life > 0)

        // --- Hostile rounds in flight (#9391): wrap-aware, burn out off the
        // sky, and honest — a round inside the kill box kills the fighter under
        // the same grace law as every other death (dark/invuln honored). ---
        s.shots.forEach((sh) => {
            sh.x = ((sh.x + sh.vx) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
            sh.y += sh.vy
            sh.life -= 1
        })
        s.shots = s.shots.filter((sh) => sh.life > 0 && sh.y > 30 && sh.y < height + 60)
        if (p.dark <= 0 && p.invuln <= 0) {
            for (const sh of s.shots) {
                if (Math.abs(wrapDelta(sh.x - p.x)) < SHOT_HIT_X && Math.abs(sh.y - p.y) < SHOT_HIT_Y) {
                    sh.life = 0
                    die()
                    break
                }
            }
            s.shots = s.shots.filter((sh) => sh.life > 0)
        }

        // --- Floating mines (#9649): the bomber's weapon. They float DOWN
        // through the playfield and burn out; a mine inside the kill box kills
        // the fighter under the same grace law as a round (dark/invuln
        // honored). The smart bomb eats them in its window (#9391's law) and
        // the wave beat clears them. Lasers pass through: a mine is a hazard,
        // not a target — the same law hostile rounds live under. ---
        s.mines.forEach((m) => {
            m.x = ((m.x + m.vx) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
            m.y += m.vy
            m.life -= 1
        })
        s.mines = s.mines.filter((m) => m.life > 0 && m.y < height + 40)
        if (p.dark <= 0 && p.invuln <= 0) {
            for (const m of s.mines) {
                if (Math.abs(wrapDelta(m.x - p.x)) < MINE_HIT_X && Math.abs(m.y - p.y) < MINE_HIT_Y) {
                    m.life = 0
                    die()
                    break
                }
            }
            s.mines = s.mines.filter((m) => m.life > 0)
        }

        // --- Humans ---
        s.humans.forEach((h) => {
            if (h.state === 'walk') {
                h.x = ((h.x + h.dir * WALK_SPEED) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
                h.y = groundAt(s.terrain, h.x) - 4
            } else if (h.state === 'abducted' || h.state === 'carried') {
                // position is owned by the carrier below
            } else if (h.state === 'falling') {
                h.vy += 0.05
                h.y += h.vy
                if (h.y >= groundAt(s.terrain, h.x) - 4) {
                    h.state = 'dead'
                    h.y = groundAt(s.terrain, h.x) - 4
                    s.events.push({ t: 'humanDied' })
                    killFx(h.x, h.y, 6, '#ffd23f')
                }
            }
        })

        // --- Enemies: landers (wander → descend → abduct → ascend) and mutants ---
        s.enemies.forEach((e) => {
            if (!isBorn(e, s.tick)) return // #9669: pending members are not in the level yet
            if (e.type === 'meteor') {
                // #3453: a streak flies straight and holds its altitude — the storm
                // is weather, not a hunter. rand-FREE: the sweep cannot shift the
                // seed stream. A rock that crosses the planet unseen burns up
                // (no score), which is what makes every bonus wave END.
                e.x = ((e.x + e.vx) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
                e.burn -= 1
                if (e.burn <= 0) e.dead = true
                return
            }
            if (e.type === 'mutant') {
                // Fast, evasive chase on the wrap. In the speeder endgame
                // (#3456 stage 3) the same hunt runs hotter — the cabinet's
                // landerless-wave speedup: more drive, higher cap, tighter jitter.
                const cap = speedMode ? SPEEDER_SPEED : MUTANT_SPEED
                const drive = speedMode ? 0.155 : 0.12
                const dx = wrapDelta(p.x - e.x)
                const dy = p.y - e.y
                e.vx += Math.sign(dx) * drive
                e.vy += Math.sign(dy) * drive
                if (rand() < (speedMode ? 0.05 : 0.03)) e.vy += (rand() - 0.5) * 3
                e.vx = Math.max(-cap, Math.min(cap, e.vx))
                e.vy = Math.max(-cap, Math.min(cap, e.vy))
                // #3456 fidelity fix: hunt mutants' chase velocity was tracked
                // every tick but never integrated — the state-machine movement
                // block below belongs to the landers, so mutants were STATUES
                // that the README (and two seasons of WITNESS prose) swore were
                // chasing. The 1981 mutant hunts the fighter; now it actually
                // moves, and the route's braces/dodges face a real hunter.
                e.x = ((e.x + e.vx) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
                e.y += e.vy
            } else if (e.type === 'baiter' || e.type === 'swarmer') {
                // #9649: the fast pursuit discs — "will shoot at or crash into
                // the player ship" (baiters), "home in on the player ship while
                // shooting at it" (swarmers). They never abduct and never care
                // about the humans: the ship IS the target (Jarvis's intent,
                // Retro Gamer via Wikipedia). The chase draws seeded dice off
                // the stream — the same jitter law the mutant's chase uses —
                // so the world replays bit-exact under ?seed=N.
                const cap = e.type === 'baiter' ? BAITER_SPEED : SWARMER_SPEED
                const dx = wrapDelta(p.x - e.x)
                const dy = p.y - e.y
                e.vx += Math.sign(dx) * 0.16
                e.vy += Math.sign(dy) * 0.16
                if (rand() < 0.02) e.vy += (rand() - 0.5) * 2
                e.vx = Math.max(-cap, Math.min(cap, e.vx))
                e.vy = Math.max(-cap, Math.min(cap, e.vy))
                e.x += e.vx
                e.y += e.vy
            } else if (e.type === 'bomber' || e.type === 'pod') {
                // #9649: the slow dridders. A bomber layers the sky with mines
                // — the drop clock seeds off the bomber's own geometry, the
                // #9391 rand-FREE law, so the stream cannot shift; the renderer
                // reads e.cool for the chute telegraph. A pod never fires: its
                // bite is the burst (the laser-hit branch owns it). Both drift
                // and bob from tick + own x — deterministic, zero draws.
                e.x += e.vx
                e.y += Math.sin((s.tick + e.x) * 0.03) * 0.12
                if (e.type === 'bomber' && s.eshots) {
                    if (e.cool == null) e.cool = 60 + (Math.abs(Math.round(e.x)) % 120)
                    e.cool -= 1
                    if (e.cool <= 0) {
                        s.mines.push({ x: e.x, y: e.y + 10, vx: e.vx * 0.5, vy: MINE_SINK, life: MINE_LIFE })
                        e.cool = BOMBER_DROP_EVERY
                        s.events.push({ t: 'mineDrop', x: e.x, y: e.y + 10 })
                    }
                }
            } else {
                const held = e.carry !== null ? s.humans[e.carry] : null
                if (e.state === 'wander') {
                    e.vy += (rand() - 0.42) * 0.06
                    e.vy = Math.max(-0.4, Math.min(0.6, e.vy))
                    if (rand() < 0.008) {
                        // Pick the nearest living walking human and dive for it.
                        let best = null
                        let bestD = Infinity
                        s.humans.forEach((h, i) => {
                            if (h.state !== 'walk') return
                            const d = Math.abs(wrapDelta(h.x - e.x))
                            if (d < bestD) { bestD = d; best = i }
                        })
                        if (best !== null) { e.state = 'descend'; e.target = best }
                    }
                } else if (e.state === 'descend') {
                    const h = s.humans[e.target]
                    if (!h || h.state !== 'walk') {
                        // Losing the target mid-dive must never leave a human
                        // frozen mid-air: whatever it held starts falling.
                        if (e.carry !== null) {
                            const held0 = s.humans[e.carry]
                            if (held0.state === 'abducted') { held0.state = 'falling'; held0.vy = 1 }
                        }
                        e.carry = null
                        e.state = 'ascend'
                    } else {
                        const dx = wrapDelta(h.x - e.x)
                        const dy = (h.y - 14) - e.y
                        const lsp = s.urgent ? URGENT_LANDER_SPEED : LANDER_SPEED // #3453: expired clock, steeper dives
                        e.x += Math.sign(dx) * Math.min(Math.abs(dx), lsp)
                        e.y += Math.sign(dy) * Math.min(Math.abs(dy), lsp)
                        if (Math.abs(dx) < 6 && Math.abs(dy) < 8) {
                            // Abduction: the human dangles below and rises with it.
                            h.state = 'abducted'
                            e.carry = e.target
                            e.target = null
                            e.state = 'ascend'
                            s.events.push({ t: 'abduct' })
                        }
                    }
                } else if (e.state === 'ascend') {
                    e.vy = -(s.urgent ? URGENT_LANDER_SPEED : LANDER_SPEED) * 0.8 // #3453: urgent hauls race the surface
                    if (held) {
                        // Haul the human toward the surface again — if it lands
                        // with its catch, the human is gone and the shell mutates.
                        if (e.y > groundAt(s.terrain, e.x) - 14) {
                            held.state = 'dead'
                            held.y = groundAt(s.terrain, held.x) - 4
                            held.vy = 0
                            e.carry = null
                            e.state = 'hunt'
                            e.type = 'mutant'
                            e.vy = -1.5
                            s.events.push({ t: 'humanDied' })
                            s.events.push({ t: 'mutate' })
                            flashBurst(e.x, e.y, '#b1ff5e') // #1907: mutation flash, same tell as a ground mutate
                        }
                    }
                    if (e.state === 'ascend' && e.y < 70) {
                        // 1981 law, re-verified for #3453 against the original's
                        // documented mechanics: the lander takes its catch TO THE
                        // TOP and there the pair turns into a mutant — "Mutants,
                        // captured humans that had turned hostile" (Jarvis). The
                        // human is lost at the top; the shell does NOT survive as
                        // a lander (pre-fix bug: it wandered the sky empty). The
                        // README's older note that the cabinet "re-descends" its
                        // catch was wrong — no top turn exists; the save window is
                        // the ascent itself (shoot: the catch falls, catchable).
                        if (held) {
                            held.state = 'dead'
                            held.vy = 0
                            held.y = groundAt(s.terrain, held.x) - 4
                            e.carry = null
                            e.state = 'hunt'
                            e.type = 'mutant'
                            e.vy = -1.5
                            s.events.push({ t: 'humanDied' })
                            s.events.push({ t: 'mutate' })
                            flashBurst(e.x, e.y, '#b1ff5e') // the mutation flash, same tell as a ground mutate
                        } else {
                            e.state = 'wander'
                        }
                    }
                }
                if (e.state === 'wander' || e.state === 'descend') {
                    e.x = ((e.x + e.vx) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
                    e.y += e.vy
                } else if (e.state === 'ascend') {
                    e.x = ((e.x + e.vx * 0.5) % WORLD_WIDTH + WORLD_WIDTH) % WORLD_WIDTH
                    e.y += e.vy
                }
                // Empty lander touching the ground mutates (the 1981 law).
                if (e.type === 'lander' && !e.carry && e.y >= groundAt(s.terrain, e.x) - 12) {
                    e.type = 'mutant'
                    e.state = 'hunt'
                    e.vy = -1.5
                    s.events.push({ t: 'mutate' })
                    flashBurst(e.x, e.y, '#b1ff5e') // #1907: the shell flashes green as it turns
                }
                // Carried human rides just below the shell.
                if (e.carry !== null) {
                    const h2 = s.humans[e.carry]
                    h2.x = e.x
                    h2.y = e.y + 16
                }
            }
            e.x = ((e.x % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH
            e.y = Math.max(55, Math.min(groundAt(s.terrain, e.x) - 2, e.y))
        })

        // --- Hostile fire (#9391): the cabinet's landers and mutants shoot back.
        // rand-FREE: the cooldown seed is the enemy's own spawn geometry (no draw
        // from the stream), the aim is the fire-tick's vector, the cadence is a
        // constant — so the seedpin law holds and the stream cannot shift. A
        // hunting mutant fires while it chases; a lander fires at the fighter
        // whenever the pair sits inside the engagement window. ---
        if (s.eshots && p.dark <= 0) {
            for (const e of s.enemies) {
                if (!isBorn(e, s.tick)) continue // #9669: pending members are not in the level yet
                if (e.dead || e.type === 'meteor') continue
                // #9649: a bomber's weapon is the mine layer and a pod's is the
                // burst — neither joins the round family (and the bomber's
                // e.cool stays the drop clock, seeded in its own step branch).
                if (e.type === 'bomber' || e.type === 'pod') continue
                if (e.type === 'mutant' && e.state !== 'hunt') continue
                if (e.cool == null) e.cool = 90 + (Math.abs(Math.round(e.x)) % 150)
                e.cool -= 1
                const dx = wrapDelta(e.x - p.x)
                const dy = e.y - p.y
                if (Math.abs(dx) > SHOT_BOX_X || Math.abs(dy) > SHOT_BOX_Y || e.cool > 0) continue
                const d = Math.hypot(dx, dy) || 1
                s.shots.push({
                    x: e.x, y: e.y,
                    vx: (-dx / d) * SHOT_SPEED, vy: (-dy / d) * SHOT_SPEED,
                    life: SHOT_LIFE, from: e.type,
                })
                e.cool = e.type === 'mutant' ? MUTANT_FIRE_EVERY
                    : e.type === 'baiter' ? BAITER_FIRE_EVERY
                    : e.type === 'swarmer' ? SWARMER_FIRE_EVERY
                    : LANDER_FIRE_EVERY
                s.events.push({ t: 'eshot', from: e.type })
            }
        }

        // --- Laser hits: the arcade's scoring table ---
        s.lasers.forEach((l) => {
            s.enemies.forEach((e) => {
                if (!isBorn(e, s.tick)) return // #9669: pending members are not in the level yet
                if (e.dead || l.life <= 0) return
                if (Math.abs(wrapDelta(l.x - e.x)) < 20 && Math.abs(l.y - e.y) < 16) {
                    e.dead = true
                    l.life = 0
                    if (e.type === 'lander') {
                        addScore(SCORE_LANDER)
                        s.events.push({ t: 'killLander', pts: SCORE_LANDER })
                        killFx(e.x, e.y, 10, '#3dff5e', 'puff') // the arcade's green lander pop (#1907) — a soft puff, #3540
                        if (e.carry !== null) {
                            const h = s.humans[e.carry]
                            h.state = 'falling'
                            h.vy = 1
                            e.carry = null
                        }
                    } else if (e.type === 'meteor') {
                        meteorKill(e, (x, y, c) => killFx(x, y, 8, c, 'shard'))
                    } else if (e.type === 'baiter') {
                        addScore(SCORE_BAITER)
                        s.events.push({ t: 'killBaiter', pts: SCORE_BAITER, x: e.x, y: e.y })
                        killFx(e.x, e.y, 10, '#ff5ea8', 'crack') // the fast disc cracks magenta (#9649)
                    } else if (e.type === 'bomber') {
                        addScore(SCORE_BOMBER)
                        s.events.push({ t: 'killBomber', pts: SCORE_BOMBER, x: e.x, y: e.y })
                        killFx(e.x, e.y, 12, '#7b8cff', 'puff') // the heavy drifter puffs indigo
                    } else if (e.type === 'pod') {
                        addScore(SCORE_POD)
                        s.events.push({ t: 'killPod', pts: SCORE_POD, x: e.x, y: e.y })
                        killFx(e.x, e.y, 8, '#8affd4', 'puff')
                        podBurst(e) // the burst is the pod's bite — three swarmers, fixed fan
                    } else if (e.type === 'swarmer') {
                        addScore(SCORE_SWARMER)
                        s.events.push({ t: 'killSwarm', pts: SCORE_SWARMER, x: e.x, y: e.y })
                        killFx(e.x, e.y, 8, '#c77dff', 'crack') // the pod's children crack violet
                    } else {
                        addScore(SCORE_MUTANT)
                        s.events.push({ t: 'killMutant', pts: SCORE_MUTANT })
                        killFx(e.x, e.y, 10, '#ff5555', 'crack') // mutants burst red (#1907) — a fast crack, #3540
                    }
                }
            })
            // Friendly fire exists in the original — your shots can kill the
            // very humans you are defending.
            s.humans.forEach((h) => {
                if (h.state === 'walk' && Math.abs(wrapDelta(l.x - h.x)) < 8 && Math.abs(l.y - h.y) < 8) {
                    l.life = 0
                    h.state = 'dead'
                    s.events.push({ t: 'humanDied' })
                }
            })
        })
        s.enemies = s.enemies.filter((e) => !e.dead)
        s.lasers = s.lasers.filter((l) => l.life > 0)

        // --- Planet-destruction law (#9626): the cabinet's own beat — the
        // Atari 2600 manual: "When all live Humanoids have been destroyed ...
        // the city blows up and disappears"; the Williams arcade manual: "With
        // every fifth wave, a destroyed planet reappears and all ten humanoids
        // are replaced." The instant the last humanoid dies (the desperation
        // law's own trigger — a falling or carried human still counts ALIVE),
        // the terrain leaves the world: the fighter flies open space, the
        // starfield is the world, and groundAt's VOID_DEPTH floor retires the
        // terrain kill and the seat laws with it. The blow draws NO dice —
        // the seed stream cannot shift on a world that merely lost its planet
        // (the restoration at the fifth wave is the only draw, and only a
        // dead planet pays for it). The scanner keeps its red: the HUD reads
        // overrun OR planetDead, so the empty-field extinction (no lander to
        // convert, #4305's flag silent) still tells the player the planet is
        // lost.
        if (!s.planetDead && humansAlive(s.humans) === 0) {
            s.planetDead = true
            s.terrain = null
            s.events.push({ t: 'planetDead', wave: s.wave })
        }

        // --- Desperation law (#4305): the Williams manual's own line —
        // "If all Humans are killed, all Landers turn into Mutants." Once the
        // planet's humans are extinct, every surviving lander turns hostile on
        // the spot: the rescue chain is over and what remains is a pure hunt
        // (and a landerless planet runs hot — next tick speedMode reads it).
        // A falling or carried human still counts ALIVE (catchable), so the
        // desperation waits for the last human to truly die. The conversion
        // draws no dice: rand-FREE, the seed stream cannot shift. New waves
        // spawn onto a dead planet and convert a tick after arrival — the
        // shells flash green exactly like the ground/top mutates, so the tell
        // is learned once.
        if (humansAlive(s.humans) === 0) {
            let turned = 0
            s.enemies.forEach((e) => {
                if (!isBorn(e, s.tick)) return // #9669: pending members are not in the level yet
                if (e.type !== 'lander' || e.dead) return
                e.type = 'mutant'
                e.state = 'hunt'
                e.target = null
                e.carry = null
                e.vy = -1.5
                flashBurst(e.x, e.y, '#b1ff5e') // the same mutation flash, learned once
                turned += 1
            })
            if (turned > 0) {
                s.overrun = true // the scanner reds — the planet is lost for good
                s.events.push({ t: 'overrun', n: turned })
            }
        }

        // --- Falling humans: mid-air catch, then delivery ---
        s.humans.forEach((h, i) => {
            if (h.state === 'falling' && p.dark <= 0 && s.carrying === null) {
                if (Math.abs(wrapDelta(h.x - p.x)) < 16 && Math.abs(h.y - p.y - 12) < 16) {
                    h.state = 'carried'
                    s.carrying = i
                    addScore(SCORE_CATCH)
                    s.events.push({ t: 'catch', pts: SCORE_CATCH })
                }
            }
            if (h.state === 'carried') {
                h.x = p.x
                h.y = p.y + 12
                if (groundAt(s.terrain, h.x) - h.y < 6) {
                    h.state = 'walk'
                    h.y = groundAt(s.terrain, h.x) - 4
                    s.carrying = null
                    addScore(SCORE_DELIVER)
                    s.events.push({ t: 'deliver', pts: SCORE_DELIVER })
                }
            }
        })

        // --- Ship collision: enemies kill the fighter ---
        if (p.dark <= 0 && p.invuln <= 0) {
            for (const e of s.enemies) {
                if (!isBorn(e, s.tick)) continue // #9669: pending members are not in the level yet
                if (Math.abs(wrapDelta(e.x - p.x)) < 18 && Math.abs(e.y - p.y) < 16) { die(); break }
            }
        }

        // --- Wave clear ---
        if (s.enemies.length === 0) {
            // #9612 — the cabinet's wave-end rule, verbatim: the beat pays for
            // the street that LIVED. 100 per living humanoid (walk, abducted,
            // carried, falling — the same humansAlive count #9597's restock and
            // #4305's guard read); ten saved pays SCORE_WAVE's 1,000 cap, and a
            // dead street pays NOTHING — saving humans is the point of the game
            // and the beat finally says so. Deterministic: count x 100, zero
            // new seed draws, the seed-pin holds by construction. The
            // desperation law above ran earlier this tick, so an overrun street
            // reads its post-extinction truth (zero living) on this very beat.
            const wavePts = humansAlive(s.humans) * SCORE_HUMAN_SAVED
            addScore(wavePts)
            s.wave += 1
            // #9626: the fifth wave rebuilds the world — the Williams arcade
            // manual: "With every fifth wave, a destroyed planet reappears and
            // all ten humanoids are replaced" (the Atari manual counts the
            // takeover in waves: "revert to Humanoids in Wave 5 or a multiple
            // of Wave 5"). A destroyed planet comes back exactly at the wave
            // beat that opens wave 5, 10, 15 …: fresh terrain rolls off the
            // seeded stream, ten NEW humanoids walk it, and the lost-planet
            // flags clear. In this port the fifth wave is also the Meteor
            // Storm (#3453) — the planet is reborn AS the storm arrives, the
            // Atari manual's own beat ("the rebirth of the Earth attracts more
            // Aliens"). The draws belong to the dead planet alone: a living
            // world never reaches this branch, so every stream that did not
            // lose its planet is untouched by construction.
            if (s.planetDead && s.wave % BONUS_WAVE_EVERY === 0) {
                s.terrain = makeTerrain(rand, WORLD_WIDTH, height)
                s.humans = makeHumans(rand, s.terrain)
                s.planetDead = false
                s.overrun = false // the planet is not lost anymore — the scanner's red retires
                s.events.push({ t: 'planetRestored', wave: s.wave })
            }
            // #3453: every fifth wave is the Meteor Storm — the cabinet's bonus
            // wave. No landers join a storm; the column IS the wave.
            if (s.wave % BONUS_WAVE_EVERY === 0) {
                s.bonus = true
                s.meteorsDown = 0
                s.bonusTimer = METEOR_BONUS_TICKS
                s.enemies = spawnBonusWave()
                s.events.push({ t: 'bonusWave' })
            } else {
                s.bonus = false
                s.enemies = spawnWave(rand, s.wave, height)
                // #9669: the wave beat trickles — member 0 lands at the beat,
                // the rest arrive one per TRICKLE_EVERY ticks. The storm branch
                // above stays pure (#3453 no-join law): rocks all born at once.
                s.enemies.forEach((e, i) => { e.born = s.tick + i * TRICKLE_EVERY })
            }
            s.bombs = BOMBS_PER_WAVE // #3443 (Jon #2016): 3 per wave — the wave beat restocks
            s.waveClock = WAVE_TIME // #3453: new wave, fresh countdown
            s.urgent = false
            s.shots = [] // #9391: the wave beat clears the sky of hostile rounds
            s.mines = [] // #9649: and of the mines the bombers layered into it
            s.celebrate = 100 // #1907: the planet-exploses celebration beat before the new wave settles
            s.events.push({ t: 'wave', pts: wavePts }) // #9612: the event carries what the beat paid
            // #9597: the wave beat restores the street to the cabinet's ten —
            // a rescue in flight lands normally, the dead stay dead, and a
            // DEAD street stays dead. The guard reads the living count, not
            // just the flag: extinction with an empty field has no lander to
            // convert, so #4305's flag cannot fire that tick — but the street
            // is still dead, and the beat still pays nothing (#4305's
            // dead-planet law owns it until gap 2's restoration). The
            // desperation law above ran earlier this tick, so both read the
            // post-extinction truth for this very beat.
            if (!s.overrun && humansAlive(s.humans) > 0) s.humans = repopulateHumans(rand, s.terrain, s.humans)
        }

        // --- Particles ---
        s.particles.forEach((pt) => {
            pt.x += pt.vx; pt.y += pt.vy
            if (pt.grav) pt.vy += pt.grav // #3540: meteor shards fall as they fly
            pt.life -= 1
        })
        s.particles = s.particles.filter((pt) => pt.life > 0)
        return s
    }

    return s
}
