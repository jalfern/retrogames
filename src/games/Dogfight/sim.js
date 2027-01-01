// WWI DOGFIGHT — the pure sky. step(state, input) is the whole world:
// one scout, a patrol of Albatroses, synchronized guns, and an energy
// budget you cannot cheat.
//
// The disciplines this file exists to keep (the archery/galaga lessons,
// wearing a flying cap):
//   - zero Math.random, zero Date.now — a patrol is a PROOF, and the attract
//     demo replays the autopilot's own witness tick for tick;
//   - the fixed-wing contract is the GAME: velocity is forward × airspeed,
//     so pitching up spends speed (−g·sin γ), speed buys height, and below
//     the pinned stall speed lift collapses and the nose drops by itself.
//     There is no hover, no strafe, no undo;
//   - an exact rounds ledger EVERY tick: belt + flying + hit + missed ==
//     total, per plane. A round may change state, never go for a walk.
//
// Muscles the issue named:
//   - flight model: thrust − drag − gravity-along-path; coordinated bank
//     turns (ω = TURN·g·tan φ / v); elevators bite proportionally to how
//     much air is on the tail;
//   - stall: under V_STALL the wing stops flying — pitch authority fades,
//     the nose pitches over, and the deck is suddenly very interested in you;
//   - ammo belts: a finite synchronized Vickers per plane, ballistically
//     dropping tracers, and a bot that forward-simulates the EXACT bullet
//     integrator before it commits a round (the archery rule: aim with the
//     integrator you fly, not the raycast you wish you had).

import { buildMission } from './levels.js'

export const FIXED_DT = 1 / 30
export const G = 9.8

export const CFG = {
    thrust: 12,           // m/s^2 at full throttle
    drag0: 0.6,
    dragK: 0.0018,        // terminal at full throttle: sqrt((12-0.6)/K) ≈ 79.6 m/s
    stall: 33,            // m/s — below this the wing stops flying
    sink: 0.05,           // rad/s of nose-dropped per (stall − v)
    pitchRate: 0.9,       // rad/s elevator authority at full bite
    rollRate: 2.1,
    rollReturn: 1.4,      // dihedral: the wings want level
    maxRoll: 1.1,
    turn: 1.8,            // ω = turn·g·tanφ/v — banked, coordinated, or nothing
    minSpeed: 14,
    muzzle: 400,          // m/s out of the synchronized Vickers
    rofTicks: 4,          // ~7.5 rounds/s per gun
    hitR: 6.5,            // a biplane is a big slow target
    bulletLife: 3.4,      // seconds — bullets that find no dirt retire as 'miss'
    deck: 6,              // ground plane
    ceil: 620,
    // burst discipline: an air-cooled Vickers held closed-belt glows red and
    // starts to walk. ~13 rounds to redline (1.7 s of trigger), ~5.5 s of
    // silence back to cold, a soft band where the aim is untouched, and at
    // full heat ±0.045 rad — ~7 m across at 250 m, wider than the biplane.
    heatShot: 0.077,
    heatCool: 0.006,      // per tick
    heatSoft: 0.25,
    heatSpread: 0.045,    // rad at full heat
    // jam epilogue: a redline Vickers held closed-belt doesn't just walk —
    // the synchronization gear overheats and seizes. 6 rounds fired while the
    // barrel sits at ≥ jamHeat (rounds 13–18 of a held trigger, ~0.8 s past
    // redline) stop the gun for 5 s: strip the stopper, then back to work.
    jamHeat: 0.9,
    jamRounds: 6,
    jamTicks: 150,        // 5 s at 30 Hz
    // the tail light: the pilot's six-o'clock geometry as ONE law the cockpit
    // shares — a live bandit inside this range and behind this dot is on your
    // tail (the warning light reads the same numbers the autopilot flies by).
    tailRange: 220,
    tailDot: -0.3,
    // the second fight (#13186): a missed merge settles into a hold — the
    // lead sits beyond his own gun envelope and the trailing phase goes
    // silent. Measured: NO physical state tells a missed merge from a fight
    // in progress — the lead's terminal speed (74 m/s), altitude, hold length
    // and standoff-debt are identical between the audit autopilot and a pilot
    // running quiet. The one honest signal is the pilot's OWN gun: fire, and
    // you are in the fight and the lead works you; stay silent on standoff
    // after contact, and you have missed the merge. So the patrol presses the
    // SILENT pilot — `met` arms on first contact (flight-level: the lead
    // rotates, the missed merge belongs to the patrol), the hold counts only
    // while the pilot has fired NOTHING and sits beyond reattackRange inside
    // the box, and at reattackHold the current lead commits a run of
    // reattackRun ticks: full throttle, his own envelope kept, fired inside
    // the SAME honest gate.
    // The audit and every slack win fire at the merge, so the trigger is
    // structurally silent for them. The fence still bends the run. Events-only
    // tell ('reattack'); stateHash never sees the counters.
    reattackRange: 340,   // m — beyond the lead's own envelope (300/220)
    reattackHold: 150,    // ticks of SILENT hold (5 s) before he commits
    reattackRun: 540,     // ticks of committed run (18 s) per commit
    // test-only switches so the harness can prove each muscle is load-bearing
    stallOn: true,
    bulletGravity: true,
    dragOn: true,
    consume: true,        // false: the belt feeds air — a machine gun on a statue
    turnOn: true,         // false: the bank flies nowhere
    hitScale: 1,
    heatOn: true,         // false: the barrel never warms — spray is free
    jamOn: true,          // false: a redline barrel never jams — the trigger is free
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

export function wrap(a) {
    let w = a
    while (w > Math.PI) w -= Math.PI * 2
    while (w < -Math.PI) w += Math.PI * 2
    return w
}

const fwd = (p) => {
    const cp = Math.cos(p.pitch)
    return { x: Math.sin(p.yaw) * cp, y: Math.sin(p.pitch), z: Math.cos(p.yaw) * cp }
}

// ----------------------------------------------------------------- the tail ----
// One pure read for the cockpit: WHO IS ASTERN. The pilot has always flown by
// this geometry (its threatBehind); lifting it verbatim into an exported read
// means the warning light and the autopilot can never disagree about the sky.
// A live bandit within CFG.tailRange whose horizontal offset sits behind the
// nose (dot against the forward vector below CFG.tailDot). Nearest wins;
// null = the six is clear. Pure: reads state, writes nothing.
export function tailThreat(g) {
    const me = g.p
    if (!me.alive) return null
    const f2 = fwd(me)
    let best = null, bd = 1e18
    for (const f of g.foes) {
        if (!f.alive) continue
        const dx = f.x - me.x, dy = f.y - me.y, dz = f.z - me.z
        const d = Math.hypot(dx, dy, dz)
        if (d > CFG.tailRange) continue
        const dot = (dx * f2.x + dz * f2.z) / (d || 1)
        if (dot >= CFG.tailDot) continue
        if (d < bd) { bd = d; best = f }
    }
    return best ? { foe: best, d: bd } : null
}

// --------------------------------------------------------------- the box ----
// The patrol box is the operating area, and the machine never gets lost in it:
// the bandits' fence bends their turn-home at 0.82 r (and the idle scout's
// autopilot holds the box at 0.8 r). The human flies without the fence — this
// pure read is the cockpit's answer: the bandits' own fence line, so the tell
// and the autopilot can never disagree about where home is.
// Pure: reads state, writes nothing.
export const BOX_FENCE = 0.82

export function boxState(g) {
    const d = Math.hypot(g.p.x - g.arena.cx, g.p.z - g.arena.cz)
    const fence = g.arena.r * BOX_FENCE
    // relative bearing to the arena centre in the pilot's own frame — the
    // compass-needle-home the box has never had, in one number (0 = dead ahead)
    const home = wrap(Math.atan2(g.arena.cx - g.p.x, g.arena.cz - g.p.z) - g.p.yaw)
    return { d, fence, r: g.arena.r, out: d > fence, home }
}

export function newGame(missionIdx = 0) {
    const m = buildMission(missionIdx)
    const plane = (src, faction, id, name) => ({
        id, faction, name,
        x: src.x, y: src.y, z: src.z,
        yaw: src.yaw, pitch: 0, roll: 0,
        v: faction === 0 ? 55 : 62,
        throttle: faction === 0 ? 0.85 : 1,
        // a bandit spec without a belt would feed the gun NaN, and NaN > 0
        // is false — the simulation would look "peaceful", not broken.
        belt: src.belt ?? 240, total: src.belt ?? 240, hp: src.hp ?? 2,
        alive: true, deadT: 0, cooldown: 0, stalled: false,
        heat: 0, jamT: 0, hotShots: 0,
        skill: src.skill ?? 0, slot: src.slot ?? 0,
        hits: 0, missed: 0, fired: 0,
        // the second fight (#13186, read by banditInput only): `attack`
        // counts down a committed run. The merge/hold bookkeeping is
        // FLIGHT-LEVEL on g (the lead rotates), see newGame below.
        attack: 0,
    })
    const g = {
        name: m.name, clock: m.clock, arena: m.arena, minAlt: m.minAlt,
        p: plane(m.player, 0, 0, 'SCOUT'),
        foes: m.enemies.map((e, i) => plane(e, 1, i + 1, `ALBATROS ${String.fromCharCode(65 + i)}`)),
        bullets: [], bulletSeq: 0,
        tick: 0, end: null, why: '', events: [], cmds: [],
        // the last-thirty-seconds call fires once per threshold (#11230)
        fuel30: false, fuel10: false,
        // the second fight's flight-level bookkeeping (#13186): `met` arms on
        // first contact inside the lead's gun envelope, `hold` counts the
        // ticks of SILENT long-range standoff. Flight-level, not per-bandit:
        // the lead ROTATES (measured: the closest bandit changes 26-39 times
        // in a silent standoff), and a missed merge belongs to the patrol.
        // stateHash mixes a fixed field list — none of these ever enter it.
        met: false, hold: 0,
    }
    return g
}

const all = (g) => [g.p, ...g.foes]

// ------------------------------------------------------------- flight model ----
function flyPlane(g, pl, inp) {
    if (!pl.alive) {
        // a downed scout falls: nose heavy, no authority, until the deck
        const y0 = pl.y
        pl.y -= (52 + pl.deadT * 6) * FIXED_DT
        pl.pitch = Math.max(-1.1, pl.pitch - 0.5 * FIXED_DT)
        pl.deadT++
        // #13152: the wreck call (deadT 20) told the sky this airframe was
        // falling; the deck crossing tells the ground WHERE it landed — the
        // other half of the kill story, and the only half the player can
        // point at. Events only: stateHash never sees them, so replays stay
        // law. The crossing is the law — exactly once per fall, because from
        // the crossing tick on, y0 is already at or below the deck. A wing
        // that crashed ALIVE into the deck ('crash' path below) starts its
        // dead branch under the deck line, so it never double-announces.
        if (y0 > CFG.deck && pl.y <= CFG.deck) g.events.push({ type: 'impact', who: pl.id, faction: pl.faction })
        return
    }
    const i = inp || { roll: 0, pitch: 0, throttle: pl.throttle, fire: false }
    const stalling = CFG.stallOn && pl.v < CFG.stall
    const bite = clamp(pl.v / CFG.stall, 0.35, 1.1)

    // roll: ailerons + dihedral weathervaning back to level
    pl.roll = clamp(pl.roll + (i.roll || 0) * CFG.rollRate * FIXED_DT, -CFG.maxRoll, CFG.maxRoll)
    if (!i.roll) pl.roll -= pl.roll * CFG.rollReturn * FIXED_DT

    // coordinated turn — the bank flies the arc, or nothing turns you
    if (CFG.turnOn) {
        // ω = g·tanφ / v — and the v in that fraction is why SPEED is the
        // argument in a turning fight: slow down, and your circle shrinks
        // under his. (Clamp only to keep the frame integrable at min speed.)
        const w = clamp(CFG.turn * G * Math.tan(pl.roll) / Math.max(pl.v, 25), -0.85, 0.85)
        pl.yaw = wrap(pl.yaw + w * FIXED_DT)
    }

    // elevator: authority is how much air is on the tail. A stall takes the
    // air away — and then the wing drops the nose all by itself.
    pl.pitch = clamp(pl.pitch + (i.pitch || 0) * CFG.pitchRate * bite * FIXED_DT, -1.25, 1.25)
    if (stalling) {
        pl.pitch = clamp(pl.pitch - (CFG.stall - pl.v) * CFG.sink * FIXED_DT, -1.25, 1.25)
        if (!pl.stalled) { pl.stalled = true; g.events.push({ type: 'stall', who: pl.id }) }
    } else if (pl.v > CFG.stall + 4) pl.stalled = false

    // the energy budget, in one line: engine in, drag out, gravity on the hill
    const thrustA = CFG.thrust * clamp(i.throttle ?? pl.throttle, 0, 1)
    const drag = CFG.dragOn ? CFG.drag0 + CFG.dragK * pl.v * pl.v : 0
    pl.v = clamp(pl.v + (thrustA - drag - G * Math.sin(pl.pitch)) * FIXED_DT, CFG.minSpeed, 130)

    const f = fwd(pl)
    pl.x += f.x * pl.v * FIXED_DT
    pl.y += f.y * pl.v * FIXED_DT
    pl.z += f.z * pl.v * FIXED_DT
    pl.y = Math.min(pl.y, CFG.ceil)

    if (pl.y <= CFG.deck && pl.alive) {
        pl.alive = false; pl.deadT = 0
        g.events.push({ type: 'crash', who: pl.id, cause: pl.faction === 0 ? 'into the deck' : 'down in no-man\u2019s-land' })
    }
}

// ------------------------------------------------------------- synchronized guns ----
// Burst discipline. An air-cooled Vickers held closed-belt overheats: the
// barrel glows, sags and walks its tracers across the sky. The cone is
// deterministic — each round steps around it by the golden angle (Math.random
// is banned here, and even a real hot barrel does not put every round in the
// same sector). `predictHit` folds in the SAME deviation with the SAME
// azimuth, so the receipt stays exact: when the barrel runs hot, the sky
// stops honouring long shots, and spray buys misses instead of hits.
const GOLD = 2.399963229728653 // golden angle in radians

export function heatDev(pl) {
    return CFG.heatOn ? CFG.heatSpread * Math.max(0, (pl.heat || 0) - CFG.heatSoft) : 0
}

// Rotate the spawn velocity by `dev` radians off the bore: u is the horizon
// perpendicular (|pitch| ≤ 1.25 keeps the bore off vertical), n = f × u.
// seq is the id the round is about to take (own fired counter — a foe's gun
// on the same tick must not shift a plane's own cone).
function coneVel(f, seq, dev, v) {
    if (!dev) return v
    let ux = f.z, uz = -f.x
    const un = Math.hypot(ux, uz) || 1
    ux /= un; uz /= un
    const n = { x: f.y * uz, y: f.z * ux - f.x * uz, z: -f.y * ux }
    const ang = seq * GOLD
    const sp = Math.hypot(v.x, v.y, v.z)
    const c = Math.cos(ang) * sp * dev
    const s = Math.sin(ang) * sp * dev
    return { x: v.x + c * ux + s * n.x, y: v.y + s * n.y, z: v.z + c * uz + s * n.z }
}

function flyGun(g, pl, fire) {
    if (CFG.heatOn) pl.heat = Math.max(0, pl.heat - CFG.heatCool)   // a silent barrel cools
    if (CFG.jamOn && pl.heat < CFG.jamHeat) pl.hotShots = 0          // cooled back under the stop zone
    if (pl.jamT > 0) {
        // seized: the gear is stripping, no round leaves however hard the trigger is held
        pl.jamT--
        if (pl.jamT === 0) g.events.push({ type: 'jamclear', who: pl.id })
        return
    }
    if (pl.cooldown > 0) pl.cooldown--
    if (!fire || !pl.alive || pl.cooldown > 0) return
    if (pl.belt <= 0) {
        if (pl.cooldown === 0) { g.events.push({ type: 'dry', who: pl.id }); pl.cooldown = 8 }
        return
    }
    const f = fwd(pl)
    // the round flies with the heat it leaves behind, not the heat it adds
    const dev = heatDev(pl)
    const seq = pl.fired + 1
    pl.belt--
    pl.fired++
    if (!CFG.consume) pl.belt++          // mutant: the belt feeds air
    pl.cooldown = CFG.rofTicks
    if (CFG.heatOn) {
        const before = pl.heat
        pl.heat = Math.min(1, pl.heat + CFG.heatShot)
        if (before < 0.75 && pl.heat >= 0.75) g.events.push({ type: 'overheat', who: pl.id })
    }
    if (CFG.jamOn && pl.heat >= CFG.jamHeat) {
        pl.hotShots++
        if (pl.hotShots >= CFG.jamRounds) {
            pl.jamT = CFG.jamTicks
            pl.hotShots = 0
            g.events.push({ type: 'jam', who: pl.id })
        }
    }
    const v = coneVel(f, seq, dev, {
        x: f.x * CFG.muzzle + f.x * pl.v * 0.4,
        y: f.y * CFG.muzzle + f.y * pl.v * 0.4,
        z: f.z * CFG.muzzle + f.z * pl.v * 0.4,
    })
    g.bullets.push({
        id: ++g.bulletSeq, faction: pl.faction, owner: pl.id,
        x: pl.x + f.x * 5, y: pl.y + f.y * 5, z: pl.z + f.z * 5,
        vx: v.x, vy: v.y, vz: v.z,
        dev,
        age: 0,
    })
    g.events.push({ type: 'shot', who: pl.id })
}

function spendBullet(g, b, why) {
    const shooter = all(g).find((q) => q.id === b.owner)
    if (shooter) shooter.missed++
    const k = g.bullets.indexOf(b)
    if (k >= 0) g.bullets.splice(k, 1)
    // #13172: the miss carries its own coordinates — a round that finds the
    // dirt answers it at the round's own mark, not at a generic point. The
    // bullets are already spent here, so the renderer cannot look the mark
    // up afterwards. Events only: stateHash never sees them, replays stay law.
    if (why) g.events.push({ type: 'miss', who: b.owner, why, x: b.x, z: b.z })
}

function stepBullets(g) {
    for (let i = g.bullets.length - 1; i >= 0; i--) {
        const b = g.bullets[i]
        b.age++
        if (CFG.bulletGravity) b.vy -= G * FIXED_DT
        const sp = Math.hypot(b.vx, b.vy, b.vz)
        const steps = Math.max(1, Math.ceil((sp * FIXED_DT) / 3))
        let done = false
        for (let s = 0; s < steps && !done; s++) {
            b.x += (b.vx * FIXED_DT) / steps
            b.y += (b.vy * FIXED_DT) / steps
            b.z += (b.vz * FIXED_DT) / steps
            if (b.y <= 0) { spendBullet(g, b, 'dirt'); done = true; break }
            for (const q of all(g)) {
                if (!q.alive || q.faction === b.faction) continue
                if (Math.hypot(q.x - b.x, q.y - b.y, q.z - b.z) < CFG.hitR * CFG.hitScale) {
                    q.hp--
                    const shooter = all(g).find((p) => p.id === b.owner)
                    if (shooter) shooter.hits++
                    const k = g.bullets.indexOf(b)
                    if (k >= 0) g.bullets.splice(k, 1)
                    g.events.push({ type: 'hit', who: b.owner, victim: q.id, hp: q.hp })
                    if (q.hp <= 0 && q.alive) {
                        q.alive = false; q.deadT = 0
                        g.events.push({ type: 'down', who: q.id, victim: q.faction === 1 ? 'bandit' : 'scout' })
                    }
                    done = true
                    break
                }
            }
        }
        if (!done && (b.age > CFG.bulletLife * 30 ||
            Math.hypot(b.x - g.arena.cx, b.z - g.arena.cz) > g.arena.r * 2)) {
            spendBullet(g, b, 'flight')
        }
    }
}

// ----------------------------------------------------------------- the bandits ----
// Scripted energy pursuit: bank toward the bearing, pull only when the nose
// is roughly on, fire only inside an honest gate, respect the stall (a bandit
// that stalls is a bandit the harness could defeat by flying in a circle).
// And the SECOND FIGHT (#13186): a missed merge settles into a long-range
// hold — the lead does NOT hold silent. The missed merge is read off the
// PILOT's gun, because no physical state separates it from a fight in
// progress (measured: the lead flies 74 m/s terminal at the same altitude,
// with the same hold and the same standoff-debt, whether the pilot is the
// audit autopilot or running quiet). Once the patrol has had contact and the
// pilot has fired NOTHING and the lead holds beyond his own gun envelope for
// reattackHold ticks (player still inside the patrol box: a pilot who has
// left the box has left the fight, and the fence law already answers him), he
// commits a run of reattackRun ticks — full throttle, his own envelope kept
// even if the swarm reforms around him, fired inside the SAME honest gate. The audit and every slack win fire at the merge, so
// the trigger is structurally silent for them; the fence still bends the run.
// Events-only tell ('reattack'); stateHash never sees the counters.
function banditInput(g, e) {
    if (!e.alive || !g.p.alive) return null
    // Circus doctrine: ONE bandit — the closest — is the lead and works the
    // player at gun range. The wingmen fly the chase too (the swarm is the
    // shape of the fight) but hold their fire to a desperate self-defence
    // range. Three guns firing simultaneously is not a dogfight, it is an
    // execution, and no honest autopilot wins an execution.
    let lead = g.foes[0]
    let ld = 1e18
    for (const f of g.foes) {
        if (!f.alive) continue
        const d = (f.x - g.p.x) ** 2 + (f.y - g.p.y) ** 2 + (f.z - g.p.z) ** 2
        if (d < ld) { ld = d; lead = f }
    }
    // A committed attacker keeps his OWN envelope even when the swarm reforms
    // around him and he is no longer the closest — the run is a commitment,
    // not a formation slot (measured: the run bandit was not-lead 64% of the
    // run, and at wingman range 140 the second fight could never land).
    const gunRange = (e === lead || e.attack > 0) ? (e.skill > 0 ? 300 : 220) : 140

    const dx0 = g.p.x - e.x, dy0 = g.p.y - e.y, dz0 = g.p.z - e.z
    const range = Math.hypot(dx0, dy0, dz0)

    // the second fight's bookkeeping — BEFORE the honesty branches, so a
    // committed run keeps its clock even while the gear recovers from a stall.
    // FLIGHT-LEVEL, not per-plane: the lead ROTATES (measured: the closest
    // bandit changes 26-39 times in a silent standoff), and a missed merge
    // belongs to the patrol, not to whichever plane happens to be closest
    // this tick. The missed merge is read off the PILOT's gun: once he has
    // fired he is in the fight and the lead works him; a pilot who had
    // contact and then went silent on standoff has missed the merge, and the
    // patrol commits a run to bring the fight back. No physical state
    // separates the two (the lead flies 74 m/s terminal in every one), so
    // the gun is the signal.
    if (e.attack > 0) e.attack--                    // this run's clock, per plane
    if (e === lead) {
        if (range < gunRange) g.met = true          // contact: the merge happened
        const running = g.foes.some((f) => f.alive && f.attack > 0)
        if (!running && g.met && g.p.fired === 0 && range > CFG.reattackRange &&
            Math.hypot(g.p.x - g.arena.cx, g.p.z - g.arena.cz) < g.arena.r) {
            // the hold: the pilot has fired NOTHING, and he sits beyond the
            // envelope with the fight still inside the box
            if (++g.hold >= CFG.reattackHold) {
                e.attack = CFG.reattackRun          // the current lead commits the run
                g.hold = 0
                g.met = false                       // re-arm: the next run needs a second contact
                g.events.push({ type: 'reattack', who: e.id })
            }
        } else {
            g.hold = 0
        }
    }

    // the aim vector: the BODY — in the run as in the approach. The pipper's
    // receipt solve is graded at gun-range geometry by the LEAD audit pin,
    // but walked over a 3-4 s round flight from 400 m standoff it lands
    // 150-200 m ahead and the chase limit-cycles; and even INSIDE the
    // envelope it does not convert against a defender who keeps breaking
    // (measured: gate-pass 0 on both patrols with either aim law — ω =
    // g·tanφ/v gives the BREAKING defender the tighter circle, so the run's
    // value is the COMMITMENT, not a new aiming law). The run keeps the
    // approach's steering — the same law that already produces return fire
    // at the merge — and its own envelope. The range and closing gates read
    // the body: honest envelope, honest rounds.
    const dx = dx0, dy = dy0, dz = dz0
    const bearing = wrap(Math.atan2(dx, dz) - e.yaw)
    const pitchErr = Math.atan2(dy, Math.hypot(dx, dz) || 1) - e.pitch
    const gain = e.skill > 0 ? 1.7 : 1.15

    // energy + deck honesty FIRST. A bandit that porpoises into a hillside is
    // not an adversary, it is scenery with a hangar — and an audit that
    // "wins" against crashing AI proves nothing about the pilot.
    if (e.v < CFG.stall + 9) return { roll: -e.roll * 0.8, pitch: -0.7, throttle: 1, fire: false }
    if (e.y < 120 && Math.sin(e.pitch) < 0.02) return { roll: e.roll * 0.4, pitch: 0.4, throttle: 1, fire: false }

    let roll = 0, pitch = 0
    if (Math.hypot(e.x - g.arena.cx, e.z - g.arena.cz) > g.arena.r * BOX_FENCE) {
        roll = clamp(wrap(Math.atan2(g.arena.cx - e.x, g.arena.cz - e.z) - e.yaw) * gain, -1, 1)
    } else {
        // roll works the bearing, pitch works the elevation — BOTH axes, all
        // the time. A bandit that zeroes pitch while banked is a bandit who
        // never brings his gun to the merge, and a sky with no return fire is
        // a shooting gallery, not a patrol.
        // PD, not P: pitch and bank both INTEGRATE their command, so a pure
        // P aim limit-cycles across the gate forever and the merge is
        // gun-free theatre. The D is the aircraft's own last-tick attitude.
        const bearD = wrap(bearing - (e.bearPrev ?? bearing))
        const pitchD = pitchErr - (e.pitchPrev ?? pitchErr)
        e.bearPrev = bearing
        e.pitchPrev = pitchErr
        roll = clamp(bearing * (Math.abs(bearing) > 0.1 ? gain * 0.6 : 1.4) - bearD * 5, -1, 1)
        pitch = clamp(pitchErr * 1.6 - pitchD * 6, -0.5, 0.5)
    }
    if (e.v < CFG.stall + 20) pitch = Math.min(pitch, 0)
    const closing = dx0 * Math.sin(e.yaw) + dz0 * Math.cos(e.yaw) > 0
    const fire = Math.abs(bearing) < (e.skill > 0 ? 0.05 : 0.07) && Math.abs(pitchErr) < 0.06 &&
        range < gunRange && closing && e.v > 50 && e.belt > 0
    // a committed run flies the altitude it has: full throttle, no cruise.
    // (Energy-management cornering was measured and refused: cutting the
    // throttle to buy the tighter circle — ω = turn·g·tanφ/v — deepened no
    // penetration and landed no round; the defender's break turn resets the
    // geometry either way. Full throttle it is.)
    const throttle = e.attack > 0 ? 1 : (e.v < 66 ? 1 : 0.88)
    return { roll, pitch, throttle, fire }
}

// ------------------------------------------------------------------- the lead ----
// The RECEIPT-HONEST intercept: the point ahead of a moving target where a
// round fired NOW arrives — the target's velocity walked over the round's own
// flight time (muzzle PLUS the shooter's 0.4v share, the same add predictHit
// simulates and the spawned bullet actually carries), iterated twice, gravity
// drop included. The gunsight pip draws it and the LEAD audit pin grades it:
// nose on the pip, the integrator must agree. NOTE (#13106): the pilot's
// POLICY aim below deliberately keeps its own over-leading solve — the
// patrols' whole balance, winnable-by-human included, is tuned around it,
// and the slack-Circus win rides that quirk (measured: flipping the pilot
// onto this solve re-flips the knife-edge — the slack pilot fires 2 rounds,
// hits 2, then circles for 79 s while wingmen pick it apart). Unifying the
// two solves is a balance session of its own, not a patch; see the README's
// Honest-gaps.
export function leadPoint(me, tgt) {
    const vmuz = CFG.muzzle + 0.4 * me.v
    let tx = tgt.x, ty = tgt.y, tz = tgt.z
    const tvx = Math.sin(tgt.yaw) * Math.cos(tgt.pitch) * tgt.v
    const tvy = Math.sin(tgt.pitch) * tgt.v
    const tvz = Math.cos(tgt.yaw) * Math.cos(tgt.pitch) * tgt.v
    for (let pass = 0; pass < 2; pass++) {
        const t = Math.hypot(tx - me.x, ty - me.y, tz - me.z) / vmuz
        tx = tgt.x + tvx * t
        ty = tgt.y + tvy * t + 0.5 * G * t * t
        tz = tgt.z + tvz * t
    }
    return { x: tx, y: ty, z: tz }
}

// One policy drives the attract demo AND the harness: keep the energy
// budget honest (never stall, never find the deck), solve the lead, and
// fire ONLY what the real bullet integrator says will arrive. The slack
// rule grades this function with 20 rounds and 40 metres fewer.
export function pilotInput(g) {
    const me = g.p
    if (!me.alive) return null
    const foes = g.foes.filter((f) => f.alive)
    if (!foes.length) return { roll: 0, pitch: 0, throttle: 0.7, fire: false }

    let tgt = foes[0], bd = 1e18
    for (const f of foes) {
        const d = (f.x - me.x) ** 2 + (f.y - me.y) ** 2 + (f.z - me.z) ** 2
        if (d < bd) { bd = d; tgt = f }
    }
    const range = Math.sqrt(bd)

    // lead: iterate the shot on the bullet's OWN measured flight time —
    // one fixed lead walked itself out of every pass against a turning foe.
    // The POLICY aim: muzzle velocity alone, which over-leads the round's
    // true speed (muzzle + 0.4v) on purpose — the balance is tuned around
    // it; see leadPoint's note before touching either solve.
    let tx = tgt.x, ty = tgt.y, tz = tgt.z
    const tvx = Math.sin(tgt.yaw) * Math.cos(tgt.pitch) * tgt.v
    const tvy = Math.sin(tgt.pitch) * tgt.v
    const tvz = Math.cos(tgt.yaw) * Math.cos(tgt.pitch) * tgt.v
    for (let pass = 0; pass < 2; pass++) {
        const t = Math.hypot(tx - me.x, ty - me.y, tz - me.z) / CFG.muzzle
        tx = tgt.x + tvx * t
        ty = tgt.y + tvy * t + 0.5 * G * t * t
        tz = tgt.z + tvz * t
    }
    const yawWant = Math.atan2(tx - me.x, tz - me.z)
    const pitchWant = Math.atan2(ty - me.y, Math.hypot(tx - me.x, tz - me.z))
    const yawErr = wrap(yawWant - me.yaw)
    const pitchErr = pitchWant - me.pitch

    // the trigger gate: the attitude is on the solution AND the exact
    // integrator says this round arrives at the foe's own future position.
    // No receipt, no round.
    let fire = false
    if (me.belt > 0 && range < 380 && me.v > 52 &&
        Math.abs(yawErr) < 0.05 && Math.abs(pitchErr) < 0.05) {
        fire = predictHit(g, me, tgt) >= 0
    }

    let roll = clamp(yawErr * 1.9, -1, 1)
    let pitch = clamp(pitchErr * 2.2, -1, 1)
    // throttle is a WEAPON: in a hard turn the circle shrinks with speed,
    // so the pilot pays km/h to buy degrees. But the debt is only payable
    // from an energy surplus — at the deck, or with a bandit on the tail,
    // speed IS altitude and the answer is full throttle and a break turn.
    let throttle = me.v < 56 ? 1 : 0.85
    // the same geometry the cockpit's TAIL light reads — one law, two readers
    const threatBehind = tailThreat(g) !== null
    if (Math.abs(roll) > 0.55 && me.v > 66 && !threatBehind && me.y > g.minAlt + 60) throttle = 0.45
    if (threatBehind) { throttle = 1; roll = clamp(yawErr * 1.9 + (me.roll || 0.001) * 0.2, -1, 1) }
    if (me.y < g.minAlt + 55) throttle = Math.max(throttle, 0.95)
    if (me.v > 88) throttle = 0.4

    // the honest dodge: an enemy round is visible state. If one is inbound
    // and close, break HARD — roll perpendicular to its line, dive a touch,
    // throttle for the energy to outrun the next deflection. A pilot that
    // cannot dodge what it can see is not an autopilot, it is a target.
    for (const b of g.bullets) {
        if (b.faction === 0) continue
        const bx = b.x - me.x, by = b.y - me.y, bz = b.z - me.z
        const d = Math.hypot(bx, by, bz)
        if (d > 150) continue
        const closing = bx * b.vx + by * b.vy + bz * b.vz < 0
        if (!closing) continue
        throttle = 1
        // break the OTHER way: a deflected shot already aims where you were
        // continuing, so reversing the turn is what actually misses the round
        roll = me.roll > 0 ? -0.95 : 0.95
        pitch = me.y > g.minAlt + 80 ? Math.min(pitch, -0.25) : Math.max(pitch, 0.3)
        break
    }

    // energy honesty comes before the solution: a stalled scout has no
    // elevator, and a scout under the deck has no second chance
    if (me.v < CFG.stall + 8) { pitch = -0.9; roll = -me.roll; throttle = 1 }
    else if (me.y < g.minAlt + 45 && (Math.sin(me.pitch) < 0 || me.v < CFG.stall + 14)) pitch = Math.max(pitch, 0.5)
    if (me.v > 92) pitch = Math.max(pitch, 0.35)

    // hold the patrol box
    if (Math.hypot(me.x - g.arena.cx, me.z - g.arena.cz) > g.arena.r * 0.8) {
        const home = Math.atan2(g.arena.cx - me.x, g.arena.cz - me.z)
        roll = clamp(wrap(home - me.yaw) * 1.9, -1, 1)
    }
    return { roll, pitch, throttle, fire }
}

// forward-simulate the ACTUAL bullet the trigger would spawn (muzzle offset,
// gravity, substeps) against the foe's own FUTURE position, extrapolated
// linearly from its current velocity — the archery rule: predictions that
// ignore the integrator promise shots the sky will never allow. The lead
// point the caller aims at is NOT re-led here — that double-counted the foe's
// motion and put every "proven" shot behind him.
export function predictHit(g, me, tgt) {
    // a seized gear issues no receipts: no round can leave, so no round may
    // be promised — the pilot holds the trigger instead of spraying at a jam
    if (CFG.jamOn && me.jamT > 0) return -1
    const f = fwd(me)
    let x = me.x + f.x * 5, y = me.y + f.y * 5, z = me.z + f.z * 5
    // the receipt simulates the round the trigger would ACTUALLY spawn —
    // barrel heat and cone azimuth included (own fired counter, +1: this is
    // the id the round takes if the pilot commits it this tick)
    const v0 = coneVel(f, me.fired + 1, heatDev(me), {
        x: f.x * CFG.muzzle + f.x * me.v * 0.4,
        y: f.y * CFG.muzzle + f.y * me.v * 0.4,
        z: f.z * CFG.muzzle + f.z * me.v * 0.4,
    })
    const vx = v0.x
    let vy = v0.y
    const vz = v0.z
    const ttx = Math.sin(tgt.yaw) * Math.cos(tgt.pitch) * tgt.v
    const tty = Math.sin(tgt.pitch) * tgt.v
    const ttz = Math.cos(tgt.yaw) * Math.cos(tgt.pitch) * tgt.v
    const sp = Math.hypot(vx, vy, vz)
    const steps = Math.max(1, Math.ceil((sp * FIXED_DT) / 3))
    for (let t = 0; t < CFG.bulletLife * 30; t++) {
        if (CFG.bulletGravity) vy -= G * FIXED_DT
        for (let s = 0; s < steps; s++) {
            x += (vx * FIXED_DT) / steps
            y += (vy * FIXED_DT) / steps
            z += (vz * FIXED_DT) / steps
            if (y <= 0) return -1
        }
        const dtT = t / 30
        const dx = tgt.x + ttx * dtT - x
        const dy = tgt.y + tty * dtT - y
        const dz = tgt.z + ttz * dtT - z
        if (dx * dx + dy * dy + dz * dz < (CFG.hitR * 0.85) ** 2) return t
        if (Math.hypot(x - g.arena.cx, z - g.arena.cz) > g.arena.r * 2) return -1
    }
    return -1
}

// ------------------------------------------------------------------ the tick ----
export function step(g, input = null) {
    if (g.end) return
    flyPlane(g, g.p, input)
    for (const e of g.foes) {
        const inp = banditInput(g, e)
        flyPlane(g, e, inp)
        flyGun(g, e, inp ? inp.fire : false)
    }
    flyGun(g, g.p, input?.fire)
    stepBullets(g)
    for (const q of all(g)) {
        if (!q.alive && q.faction === 1 && q.hp <= 0 && q.deadT === 20) {
            g.events.push({ type: 'wreck', who: q.id })
        }
    }
    g.tick++
    // the fuel announces itself: a pilot locked in a turning merge is not
    // watching the corner — T-30 amber + a call, T-10 red + an urgent one,
    // each exactly once (#11230). fuelS is SECONDS: (clock*30 - tick)/30.
    const fuelS = g.clock - g.tick / 30
    if (fuelS <= 30 && !g.fuel30) { g.fuel30 = true; g.events.push({ type: 'fuelow', left: 30 }) }
    if (fuelS <= 10 && !g.fuel10) { g.fuel10 = true; g.events.push({ type: 'fuelow', left: 10 }) }
    if (g.p.alive && !g.foes.some((f) => f.alive)) { g.end = 'win'; g.why = 'patrol cleared' }
    else if (!g.p.alive) { g.end = 'lose'; g.why = g.p.hp <= 0 ? 'shot down' : 'into the deck' }
    else if (g.tick >= g.clock * 30) {
        g.end = 'time'
        g.why = 'fuel dry — the patrol went home without you'
    }
    if (g.end) g.events.push({ type: 'over', end: g.end, why: g.why })
}

export function stateHash(g) {
    let h = 0x811c9dc5
    const mix = (n) => {
        let v = Math.round(n * 256) | 0
        h ^= v & 0xff; h = Math.imul(h, 0x01000193)
        h ^= (v >>> 8) & 0xff; h = Math.imul(h, 0x01000193)
        h ^= (v >>> 16) & 0xff; h = Math.imul(h, 0x01000193)
    }
    mix(g.tick)
    for (const q of all(g)) {
        mix(q.x); mix(q.y); mix(q.z); mix(q.v); mix(q.yaw); mix(q.pitch)
        mix(q.belt); mix(q.hp); mix(q.alive ? 1 : 0); mix(q.heat); mix(q.jamT)
    }
    mix(g.bullets.length); mix(g.bulletSeq)
    for (const b of g.bullets) { mix(b.id); mix(b.x); mix(b.y); mix(b.z) }
    mix(g.p.fired); mix(g.p.hits); mix(g.p.missed)
    return (h >>> 0).toString(16)
}

export function replay(missionIdx, cmds, opts = {}) {
    const g = newGame(missionIdx)
    const byTick = new Map()
    for (const c of cmds) byTick.set(c.tick, c.in)
    const max = opts.maxTicks ?? g.clock * 30 + 60
    while (!g.end && g.tick < max) step(g, byTick.get(g.tick) ?? null)
    return g
}

export function recordMission(missionIdx = 0, opts = {}) {
    const g = newGame(missionIdx)
    if (opts.belt) g.p.belt = g.p.total = opts.belt
    if (opts.alt) g.p.y = opts.alt
    const cap = g.clock * 30 + 60
    while (!g.end && g.tick < cap) {
        const inp = pilotInput(g)
        g.cmds.push({ tick: g.tick, in: inp })
        step(g, inp)
    }
    return g
}

// deep copy for the DebugKit's PROGNOSIS: fly the PILOT again from the live,
// possibly-cheated state and answer "can this patrol still be cleared?"
export function cloneGame(g) {
    return structuredClone(g)
}
