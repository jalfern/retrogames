// SMASH TV — pure simulation. step(state, input) -> state, zero Math.random():
// crate picks, thrower wander and add spawns come from a seeded LCG, so
// scripts/smashcheck.mjs audits the rules and replays the pilot hash-for-hash.
//
// Load-bearing rules (the harness pins these):
//   - ONE HIT KILLS: any enemy bullet, grenade blast or contact ends a life;
//     there is NO mercy — room entries and respawns land unshielded, as the
//     arcade's law (#2491: the arcade gives none; the old spawn shields were
//     the deviation). Zero lives -> game over.
//   - exits stay SEALED until every enemy in the room is dead (and the wave
//     has fully spawned); then they open and walking into one advances the room.
//   - crates shatter under fire and reveal their weapon; touching it swaps the
//     gun. LASER burns energy per shot; B drops a FIREBOMB (kills every live
//     enemy, pays their points) for 34 energy. Energy refills on room clear.
//   - bonus rooms: timer, fleeing civilians, 100 + 50*combo per hit, exits
//     open when the timer expires; the run advances like any other room.
//   - killing THE ANNOUNCER (room 9) wins the game.
//   - the coin-op's second chance (#13305 gap 2): zero lives does NOT end the
//     run instantly — the show asks CONTINUE? and the countdown runs while the
//     room you died in stays on screen. YES (fire) drops you back into that
//     room with fresh lives, the bank intact; NO (bomb) or the clock running
//     out ends it for good.
//   - THE ANNOUNCER is always on camera (#2024): he paces the middle of the
//     live camera window (the same cast midpoint the renderer pans to) and the
//     finale boards wide with the rest of the show — fully framed everywhere.
//   - score ledger: final score == sum of every scored event.

import {
    GW, GH, CELL, HUD_H, CW, CH, EXITS, exitsOf, ENEMIES, WEAPONS, TRAIN_GAP,
    SNAKE_SURFACE, SNAKE_UNDER_MAX, SNAKE_UNDER_SPEED, SNAKE_RISE_R, SNAKE_TELEGRAPH,
    TOTAL_ROOMS, genRoom, isBonus, isBoss, START, startColOf, roomGw, lcg, PRIZE_PTS,
    POWER_PTS, FAST_FEET_TICKS, FAST_FEET_MULT, SHIELD_TICKS,
    BLADE_N, BLADE_HITS, BLADE_R, BLADE_CUT_R, BLADE_SPIN,
} from './levels.js'
import { TELEGRAPH, BOSS_DEATH_T } from './enemies.js'
import { MURMUR_TICKS, ALERT_RADIUS, ALERT_CD } from './audio.js'
import { FAR_EXIT_PX, walkHype } from './juice.js'

export { GW, GH, CELL, HUD_H, CW, CH, EXITS, ENEMIES, WEAPONS, TOTAL_ROOMS, isBonus, isBoss }

// the room's own width in px (#1973): standard arenas fill the screen, big
// rooms run wider than the camera and the camera follows the contestant
export const boardW = (gs) => gwOf(gs) * CELL
const gwOf = (gs) => (gs.roomData ? gs.roomData.gw : GW)

export const CFG = {
    playerSpeed: 1.2,
    playerR: 5,
    lives: 3,
    extraLife: 20000,
    roomBonus: 1000,
    deadFreeze: 70,
    // #2491: NO spawn shields — the arcade gives none. `invuln` stays on the
    // seat as a harness isolation hook (scripts set it to park a seat out of
    // harm's way while they audit other laws); the game itself never grants it.
    firebombCost: 34,
    maxEnergy: 100,
    // #13305 gap 2 — the coin-op's second chance: the ask runs while the room
    // you died in stays on screen. 600 ticks = 10 s, our measurement (the
    // cabinet's exact countdown length is not in our references).
    contTicks: 600,
    // #2507 dry-tank: the planner's reload threshold (#2491) — below this,
    // LASER lead is gone and the HUD screams (powerLow) before the gun does.
    dryLimit: 30,
    grenadeSpeed: 1.3,
    grenadeTicks: 80,
    grenadeR: 16,
    bulletR: 2,
    contactR: 9,
}

// ---------------------------------------------------------- bonus theatre ----
// The studio shows its hand: the combo climbs the warm end of the spectrum, and
// the house lights flicker harder the closer the clock runs to zero. Pure
// (tick/combo) functions so the harness can pin them without a browser.
export const COMBO_COLORS = ['#8fb0ff', '#8fff9f', '#ffd23f', '#ff8a3f', '#ff4f4f', '#ff2b8a']
export const comboColor = (n) => COMBO_COLORS[Math.min(Math.max(1, n) - 1, COMBO_COLORS.length - 1)]

// 0..1 studio-light flicker for a bonus room with `bonusT` ticks left. Steady
// for most of the ten seconds; the final 3 s (or last 30% of a shorter room)
// hunt for a black-out.
export function flickerPhase(bonusT, bonusTime) {
    const t = Math.max(0, bonusT)
    const window = Math.min(180, Math.max(1, bonusTime) * 0.3)
    if (t > window) return 0.06
    const p = t / window
    const fast = Math.sin(t / 2.1) * Math.sin(t / 5.7 + 1.3)
    return Math.min(1, 0.5 + 0.5 * Math.max(0, fast) * (1 - p) + (1 - p) * 0.28)
}

const cx = (c) => c * CELL + CELL / 2
const cy = (r) => HUD_H + r * CELL + CELL / 2
export const cellOf = (x, y) => [Math.floor(x / CELL), Math.floor((y - HUD_H) / CELL)]

function wallSet(room) {
    const s = new Set(['border'])
    for (const [c, r] of room.walls) s.add(`${c},${r}`)
    return s
}

function blockedPx(gs, x, y, r) {
    const bw = boardW(gs)
    const x0 = x - r, x1 = x + r, y0 = y - r, y1 = y + r
    if (x0 < CFG.playerR || x1 > bw - CFG.playerR || y0 < HUD_H + CFG.playerR || y1 > CH - CFG.playerR) return true
    for (const [px, py] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
        const [c, rr] = cellOf(px, py)
        if (c < 0 || rr < 0 || c >= gwOf(gs) || rr >= GH) return true
        if (gs.walls.has(`${c},${rr}`)) return true
    }
    return false
}
export { blockedPx }

const q8 = (dx, dy) => {
    if (!dx && !dy) return [0, 0]
    const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4)
    return [Math.round(Math.cos(a)), Math.round(Math.sin(a))]
}
export { q8 }

const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by)

function los(gs, x0, y0, x1, y1) {
    const d = dist(x0, y0, x1, y1)
    const steps = Math.ceil(d / 5)
    for (let i = 1; i < steps; i++) {
        const t = i / steps
        const [c, r] = cellOf(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
        if (gs.walls.has(`${c},${r}`)) return false
    }
    return true
}
export { los }

// ---------------------------------------------------------------- setup ----
// A seat: position + the player's own bank. score / lives / upTo / weapon ride
// on the seat, so 1UP and 2UP are honest (#496). For seat 1 the game object
// keeps score / lives / upTo / weapon as ACCESSORS onto the seat, which is how
// every legacy line (hash, ledger, HUD, the whole single-player sim) stays
// byte-identical while both seats share one shape.
function makeSeat(x, y, invuln, seed) {
    return {
        x, y, aim: [0, -1], fireT: 0, deadT: 0, invuln, walk: 0, fastT: 0, blades: null,
        score: 0, lives: CFG.lives, upTo: CFG.extraLife, weapon: 'twin', out: false, seed,
    }
}

export function makeGame(seed = 0, opts = {}) {
    const seats = Math.max(1, Math.min(2, opts.players | 0 || 1))
    const start = { x: cx(startColOf(roomGw(0))), y: cy(START.r) }
    const gs = {
        seed, rng: { v: (seed * 97 + 13) | 0 }, slack: !!opts.slack,
        tick: 0, room: 0, lives: CFG.lives, score: 0, end: null, cont: null,
        events: [], _nextId: 1, upTo: CFG.extraLife,
        players: [], player: null, enemies: [], bullets: [], ebullets: [], crates: [],
        items: [], civilians: [], grenades: [],
        energy: CFG.maxEnergy, weapon: 'twin',
        cleared: false, spawnT: 0, bonusT: 0, combo: 0, roomsCleared: 0,
        bossDead: false, bossDeath: null, alertCd: 0, walls: null, roomData: null,
    }
    gs.players.push(makeSeat(start.x, start.y, 0, seed))
    if (seats > 1) gs.players.push(makeSeat(start.x, start.y, 0, (seed ^ 0x5f3a) | 0))
    gs.player = gs.players[0]
    // seat 1's bank IS the game's bank: one property, two names, one value
    for (const k of ['score', 'lives', 'upTo', 'weapon']) {
        delete gs[k]
        Object.defineProperty(gs, k, {
            get() { return gs.players[0][k] },
            set(v) { gs.players[0][k] = v },
            enumerable: true, configurable: true,
        })
    }
    loadRoom(gs, 0)
    return gs
}

function loadRoom(gs, idx) {
    gs.room = idx
    const room = genRoom(gs.seed, idx)
    gs.roomData = room
    gs.walls = wallSet(room)
    gs.enemies = []
    gs.bullets = []
    gs.ebullets = []
    gs.grenades = []
    gs.items = []
    gs.civilians = []
    gs.cleared = false
    gs.spawnT = room.spawnAt
    gs.bonusT = room.bonus ? room.bonusTime : 0
    gs.combo = 0
    gs.energy = CFG.maxEnergy
    if (room.boss) gs.bossDead = false
    gs.crates = room.crates.map((k) => ({ id: gs._nextId++, x: cx(k.c), y: cy(k.r), hp: 2, weapon: k.weapon, shake: 0 }))
    const energyCells = gs.slack ? 0 : room.energyCells
    if (gs.slack && gs.crates.length) gs.crates.shift()
    if (energyCells) gs.items.push({ id: gs._nextId++, t: 'energy', x: cx(3), y: cy(2) })
    for (const pz of room.prizes) gs.items.push({ id: gs._nextId++, t: 'prize', v: pz.v, x: cx(pz.c), y: cy(pz.r) })
    // the manual's other pick-ups (#11680): one power-up on the floor
    for (const pw of room.powers) gs.items.push({ id: gs._nextId++, t: 'power', v: pw.v, x: cx(pw.c), y: cy(pw.r) })
    const inv = 0 // #2491: the arcade gives no spawn invulnerability — land exposed
    const p1 = gs.players[0]
    p1.x = landX(gs, cy(START.r), p1); p1.y = cy(START.r)
    p1.aim = [0, -1]; p1.fireT = 0; p1.deadT = 0; p1.invuln = inv; p1.walk = 0
    gs.player = p1
    if (gs.players.length > 1) {
        const p2 = gs.players[1]
        // partner takes a knee beside the first hero — whichever side is road
        let px = p1.x - 14
        if (blockedPx(gs, px, p1.y, CFG.playerR)) px = p1.x + 14
        if (blockedPx(gs, px, p1.y, CFG.playerR)) px = p1.x
        p2.x = px; p2.y = p1.y
        p2.aim = [0, -1]; p2.fireT = 0; p2.deadT = 0; p2.invuln = inv; p2.walk = 0
    }
    if (room.bonus) {
        const gw = room.gw
        for (let i = 0; i < room.civilians; i++) {
            const c = 2 + Math.floor(lcg(gs.rng) * (gw - 4))
            const r = 2 + Math.floor(lcg(gs.rng) * (GH - 4))
            gs.civilians.push({ id: gs._nextId++, x: cx(c), y: cy(r), dx: 0, dy: 0, panic: 0, walk: i, sprintT: 0, sprintCd: 30 + ((i * 53) % 150), sprintRng: { v: ((gs.seed + 1) * 2654435761 + i * 40503 + 12345) | 0 }, sdir: [0, 0], soff: 0 })
        }
    }
    gs.events.push({ type: 'room', room: idx, bonus: room.bonus, boss: room.boss })
}

function addScore(gs, pts, meta, pi = 0) {
    const seat = gs.players[pi] || gs.players[0]
    seat.score += pts
    if (seat.score >= seat.upTo) { seat.lives++; seat.upTo += CFG.extraLife; gs.events.push({ type: '1up', pi }) }
    if (meta) gs.events.push({ type: 'score', pts, pi, ...meta })
    else gs.events.push({ type: 'score', pts, pi })
    // room bonuses belong to the show, not a seat: in co-op every live seat pays
    // its share into its own bank so both HUDs climb (single seat = legacy line)
}

// ---------------------------------------------------------------- death ----
function killPlayer(gs, p, how, pi = 0) {
    if (p.deadT > 0 || p.out || gs.end || p.invuln > 0) return
    p.deadT = CFG.deadFreeze
    p.lives--
    gs.events.push({ type: 'death', how, lives: p.lives, pi })
}

// the seats still on the floor this tick (deadT counting down or spent)
const liveSeats = (gs) => gs.players.filter((q) => q.deadT === 0 && !q.out)

// who the studio cameras are after: the nearest living seat to (x, y), seat 1
// breaking ties; a seat counting down its death freeze is already below.
// Single-player: nearest of [p1] === p1, exactly the legacy read.
function target(gs, x, y) {
    const live = liveSeats(gs)
    if (!live.length) return gs.players[0]
    let best = live[0], bd = dist(x, y, best.x, best.y)
    for (let i = 1; i < live.length; i++) {
        const d = dist(x, y, live[i].x, live[i].y)
        if (d < bd) { bd = d; best = live[i] }
    }
    return best
}

// ---------------------------------------------------------------- firing ----
const LATERAL = 3

// #2032 — the two guns the ladder was missing (the cabinet's heat-seeker and
// fireball). All constants are LAW, pinned by smashcheck:
//   MISSILE_TURN bounds the heat-seeker's curve (rad/tick): guidance, not a
//   tractor beam — a sidestepped missile misses, exactly like the original.
//   MISSILE_LIFE ends a missile's hunt; MISSILE_BLAST is its warhead radius.
//   FLAME_LIFE caps the fire at ~45 px of reach: contact-range king, useless
//   across the stage. The fan offsets are fixed numbers — no dice, replayable.
export const MISSILE_TURN = 0.16
export const MISSILE_LIFE = 150
export const MISSILE_BLAST = 10
// Reach ≈ speed × life ≈ 45 px at the centre pellet: a third of the board's
// height, king at contact range, useless across the stage. It must at least
// cover the pilot's doctrinal 40 px duel standoff (planner), or the gun is a
// trap no doctrine can fire — seed 4 learned this the hard way against the fan.
export const FLAME_LIFE = 20
export const FLAME_FAN = 0.17
export const FLAME_SLOW = 0.88

// the hottest thing on the board, from a point: the nearest living enemy.
function nearestEnemy(gs, x, y) {
    let best = null, bd = Infinity
    for (const e of gs.enemies) {
        const d = dist(x, y, e.x, e.y)
        if (d < bd) { bd = d; best = e }
    }
    return best
}
export { nearestEnemy }

function firePlayer(gs, p, pi = 0) {
    const w = WEAPONS[p.weapon]
    const [fx, fy] = p.aim
    if (w.energy > 0 && gs.energy < w.energy) return
    gs.energy -= w.energy
    p.fireT = w.interval
    // perpendicular offset for twin barrels
    const ox = -fy * LATERAL, oy = fx * LATERAL
    if (p.weapon === 'spread') {
        const a = Math.atan2(fy, fx)
        for (const d of [-0.38, 0, 0.38]) {
            gs.bullets.push({ id: gs._nextId++, by: pi, x: p.x, y: p.y, dx: Math.cos(a + d) * w.speed, dy: Math.sin(a + d) * w.speed, pierce: w.pierce, dmg: w.dmg, kind: p.weapon })
        }
    } else if (p.weapon === 'homing') {
        // ONE missile per shot (the cabinet fired heat-seekers singly), locked
        // on the nearest living enemy to the muzzle at launch. The lock may be
        // behind the barrel — the bounded turn makes catching up the story.
        const e = nearestEnemy(gs, p.x + fx * 12, p.y + fy * 12)
        gs.bullets.push({ id: gs._nextId++, by: pi, x: p.x + ox, y: p.y + oy, dx: fx * w.speed, dy: fy * w.speed, pierce: w.pierce, dmg: w.dmg, kind: 'homing', lock: e ? e.id : null, age: 0 })
    } else if (p.weapon === 'flame') {
        // a three-pellet fire puff: centre pellet full speed, the outer two
        // eased and splayed — fixed offsets, so the stream replays identically.
        const a = Math.atan2(fy, fx)
        for (const [d, sp] of [[-FLAME_FAN, FLAME_SLOW], [0, 1], [FLAME_FAN, FLAME_SLOW]]) {
            gs.bullets.push({ id: gs._nextId++, by: pi, x: p.x, y: p.y, dx: Math.cos(a + d) * w.speed * sp, dy: Math.sin(a + d) * w.speed * sp, pierce: w.pierce, dmg: w.dmg, kind: 'flame', age: 0 })
        }
    } else {
        gs.bullets.push({ id: gs._nextId++, by: pi, x: p.x + ox, y: p.y + oy, dx: fx * w.speed, dy: fy * w.speed, pierce: w.pierce, dmg: w.dmg, kind: p.weapon })
        gs.bullets.push({ id: gs._nextId++, by: pi, x: p.x - ox, y: p.y - oy, dx: fx * w.speed, dy: fy * w.speed, pierce: w.pierce, dmg: w.dmg, kind: p.weapon })
    }
    gs.events.push({ type: 'shoot', weapon: p.weapon, pi, x: p.x, y: p.y })
}

function firebomb(gs, pi = 0) {
    if (gs.energy < CFG.firebombCost) { gs.events.push({ type: 'bombFail', pi }); return }
    gs.energy -= CFG.firebombCost
    let killed = 0
    for (const e of gs.enemies) {
        if (e.kind === 'boss') continue
        addScore(gs, ENEMIES[e.kind].pts, { kind: e.kind }, pi)
        gs.events.push({ type: 'kill', id: e.id, kind: e.kind, x: e.x, y: e.y, bomb: true, pts: ENEMIES[e.kind].pts, bossAdd: e.born !== undefined, pi })
        killed++
    }
    gs.enemies = gs.enemies.filter((e) => e.kind === 'boss')
    gs.ebullets = []
    gs.grenades = []
    gs.events.push({ type: 'bomb', killed, pi })
}

// ---------------------------------------------------------------- enemies ----
function spawnQueued(gs) {
    const room = gs.roomData
    if (gs.spawnT > 0) { gs.spawnT--; return }
    if (!room.spawns.length) return
    const s = room.spawns.shift()
    const e = makeEnemy(gs, s.kind, cx(s.c), cy(s.r))
    gs.enemies.push(e)
    gs.events.push({ type: 'spawn', kind: s.kind, x: e.x, y: e.y })
}

function makeEnemy(gs, kind, x, y) {
    return { id: gs._nextId++, kind, x, y, hp: ENEMIES[kind].hp, cd: ENEMIES[kind].cd ? Math.floor(ENEMIES[kind].cd / 2) : 0, wanderT: 0, wdx: 0, wdy: 0, hitT: 0, dir: 1, walk: 0, moving: false, chg: 0, aim: [0, 0] }
}

// the tracked aim: unit vector from the enemy to its chosen contestant (sees
// through walls once a charge has started — the cameras are everywhere)
function trackAim(gs, e) {
    const p = target(gs, e.x, e.y)
    const d = dist(e.x, e.y, p.x, p.y) || 1
    e.aim = [(p.x - e.x) / d, (p.y - e.y) / d]
}

// the telegraph: TELEGRAPH ticks of visible tracking before the shot commits
function beginCharge(gs, e) {
    e.chg = TELEGRAPH
    trackAim(gs, e)
    gs.events.push({ type: 'charge', kind: e.kind })
}

function moveEnemy(gs, e, sp) {
    const p = target(gs, e.x, e.y)
    const [mx, my] = q8(p.x - e.x, p.y - e.y)
    const k = sp * (mx && my ? 0.7071 : 1)
    const nx = e.x + mx * k, ny = e.y + my * k
    const x0 = e.x, y0 = e.y
    if (!blockedPx(gs, nx, ny, 6)) { e.x = nx; e.y = ny }
    else if (!blockedPx(gs, nx, e.y, 6)) e.x = nx
    else if (!blockedPx(gs, e.x, ny, 6)) e.y = ny
    if (e.x !== x0 || e.y !== y0) { e.walk = (e.walk || 0) + k; e.moving = true }
}

function enemyShoot(gs, e, dx, dy, speed, kind, dmg) {
    const d = Math.hypot(dx, dy) || 1
    gs.ebullets.push({ id: gs._nextId++, x: e.x, y: e.y, dx: (dx / d) * speed, dy: (dy / d) * speed, dmg: dmg || 1, kind: kind || 'shot' })
    gs.events.push({ type: 'eshoot', kind: e.kind })
}

// #13305 gap 1 — the orb-train's body: segment i rides the head's trail at
// (i + 1) × TRAIN_GAP ticks back. Pure: drawEnemies renders exactly these and
// the contact law kills on exactly these. Before the head has taken TRAIN_GAP
// steps the chain has not materialized yet — a trail has no segments ahead of
// its own path.
export function trainSegs(e, def) {
    const out = []
    const t = e.trail || []
    const n = def ? def.segs : ENEMIES[e.kind].segs
    for (let i = 0; i < n; i++) {
        const j = (i + 1) * TRAIN_GAP * 2
        if (t.length > j + 1) out.push([t[j], t[j + 1]])
    }
    return out
}

function updateEnemies(gs) {
    for (const e of gs.enemies) {
        const def = ENEMIES[e.kind]
        // this gun's chosen contestant: the nearest seat still on the floor
        const p = target(gs, e.x, e.y)
        if (e.hitT > 0) e.hitT--
        if (e.cd > 0) e.cd--
        e.moving = false
        if (def.kind === 'chaser') {
            moveEnemy(gs, e, def.speed * (1 + gs.room * 0.03))
        } else if (def.kind === 'turret') {
            if (e.chg > 0) {
                trackAim(gs, e)
                e.chg--
                if (e.chg === 0) { e.cd = def.cd; enemyShoot(gs, e, e.aim[0], e.aim[1], 1.8) }
            } else if (e.cd <= TELEGRAPH && e.cd > 0 && p.deadT === 0 && los(gs, e.x, e.y, p.x, p.y)) {
                beginCharge(gs, e)
            } else if (e.cd <= 0 && p.deadT === 0 && los(gs, e.x, e.y, p.x, p.y)) {
                e.cd = def.cd
                enemyShoot(gs, e, p.x - e.x, p.y - e.y, 1.8)
            }
        } else if (def.kind === 'thrower') {
            e.wanderT--
            if (e.wanderT <= 0) {
                e.wanderT = 40
                const a = Math.floor(lcg(gs.rng) * 8) * Math.PI / 4
                e.wdx = Math.round(Math.cos(a)); e.wdy = Math.round(Math.sin(a))
            }
            const k = def.speed * (e.wdx && e.wdy ? 0.7071 : 1)
            const nx = e.x + e.wdx * k, ny = e.y + e.wdy * k
            if (!blockedPx(gs, nx, ny, 6)) { e.x = nx; e.y = ny; e.walk = (e.walk || 0) + k; e.moving = true } else e.wanderT = 0
            if (e.cd <= 0 && p.deadT === 0 && los(gs, e.x, e.y, p.x, p.y)) {
                e.cd = def.cd
                gs.grenades.push({ id: gs._nextId++, x: e.x, y: e.y, dx: (p.x - e.x) / (dist(e.x, e.y, p.x, p.y) || 1) * CFG.grenadeSpeed, dy: (p.y - e.y) / (dist(e.x, e.y, p.x, p.y) || 1) * CFG.grenadeSpeed, t: CFG.grenadeTicks })
                gs.events.push({ type: 'throw' })
            }
        } else if (def.kind === 'heavy') {
            moveEnemy(gs, e, def.speed)
            if (e.chg > 0) {
                trackAim(gs, e)
                e.chg--
                if (e.chg === 0) {
                    e.cd = def.cd
                    const a = Math.atan2(e.aim[1], e.aim[0])
                    for (const d of [-0.35, 0, 0.35]) enemyShoot(gs, e, Math.cos(a + d), Math.sin(a + d), 1.6)
                }
            } else if (e.cd <= TELEGRAPH && e.cd > 0 && p.deadT === 0 && los(gs, e.x, e.y, p.x, p.y)) {
                beginCharge(gs, e)
            } else if (e.cd <= 0 && p.deadT === 0 && los(gs, e.x, e.y, p.x, p.y)) {
                e.cd = def.cd
                const a = Math.atan2(p.y - e.y, p.x - e.x)
                for (const d of [-0.35, 0, 0.35]) enemyShoot(gs, e, Math.cos(a + d), Math.sin(a + d), 1.6)
            }
        } else if (def.kind === 'train') {
            // #13305 gap 1 — THE ORB-TRAIN: the head snakes toward the nearest
            // seat on a slow sine weave (the phase rides the entity id, so two
            // trains never march in lockstep), and the body IS the trail —
            // every tick the head's position is pushed, and the segments sample
            // it back at TRAIN_GAP spacing. The chain therefore follows the
            // path the head actually took, walls and all: it reads as one
            // snake across the board, and dodging it means reading the weave.
            const weave = Math.sin(gs.tick / 22 + e.id * 1.7) * 0.85
            const a = Math.atan2(p.y - e.y, p.x - e.x) + weave
            const k = def.speed * (1 + gs.room * 0.03)
            const nx = e.x + Math.cos(a) * k, ny = e.y + Math.sin(a) * k
            if (!blockedPx(gs, nx, ny, 6)) { e.x = nx; e.y = ny; e.walk = (e.walk || 0) + k; e.moving = true }
            e.trail = e.trail || []
            e.trail.unshift(e.x, e.y)
            const cap = (def.segs + 2) * TRAIN_GAP * 2
            if (e.trail.length > cap) e.trail.length = cap
        } else if (def.kind === 'snake') {
            // #13305 gap 1 — THE SNAKE: burrow, run under the floor, rise out
            // of the dirt. Three beats on a clock: it slithers at the nearest
            // seat for SNAKE_SURFACE ticks (the same id-phased sine the train
            // weaves on, so two snakes never march in lockstep), then dives —
            // underground it wears no silhouette and crosses the board at
            // SNAKE_UNDER_SPEED straight at the seat, walls and all (the floor
            // is dirt to it), rising when it is within SNAKE_RISE_R or the
            // clock runs out. The rise is the telegraph: SNAKE_TELEGRAPH ticks
            // of mound before the snake is lethal again. The cabinet
            // telegraphs everything, and the ambush is no exception — the dirt
            // is the read the player dodges by.
            if (e.phase === undefined) { e.phase = 0; e.t = SNAKE_SURFACE }
            if (e.phase === 0) {
                const weave = Math.sin(gs.tick / 18 + e.id * 2.1) * 0.95
                const a = Math.atan2(p.y - e.y, p.x - e.x) + weave
                const k = def.speed * (1 + gs.room * 0.03)
                const nx = e.x + Math.cos(a) * k, ny = e.y + Math.sin(a) * k
                const x0 = e.x, y0 = e.y
                if (!blockedPx(gs, nx, ny, 6)) { e.x = nx; e.y = ny }
                else if (!blockedPx(gs, nx, e.y, 6)) e.x = nx
                else if (!blockedPx(gs, e.x, ny, 6)) e.y = ny
                if (e.x !== x0 || e.y !== y0) { e.walk = (e.walk || 0) + k; e.moving = true }
                if (--e.t <= 0) { e.phase = 1; e.t = SNAKE_UNDER_MAX; gs.events.push({ type: 'burrow', x: e.x, y: e.y }) }
            } else if (e.phase === 1) {
                // under the floor: no walls, no silhouette — the dust wake is
                // the only read (the renderer paints it from e.trail)
                const d = dist(e.x, e.y, p.x, p.y) || 1
                e.x += ((p.x - e.x) / d) * SNAKE_UNDER_SPEED
                e.y += ((p.y - e.y) / d) * SNAKE_UNDER_SPEED
                e.x = Math.max(12, Math.min(boardW(gs) - 12, e.x))
                e.y = Math.max(HUD_H + 12, Math.min(CH - 12, e.y))
                e.walk = (e.walk || 0) + SNAKE_UNDER_SPEED
                e.moving = true
                e.trail = e.trail || []
                e.trail.unshift(e.x, e.y)
                if (e.trail.length > 24) e.trail.length = 24
                if (d < SNAKE_RISE_R || --e.t <= 0) { e.phase = 2; e.t = SNAKE_TELEGRAPH; gs.events.push({ type: 'mound', x: e.x, y: e.y }) }
            } else {
                // the mound: the snake is in the dirt, rising — the telegraph
                // runs its full SNAKE_TELEGRAPH ticks and the seat gets its
                // read before the snake is lethal again
                e.moving = false
                if (--e.t <= 0) { e.phase = 0; e.t = SNAKE_SURFACE; gs.events.push({ type: 'emerge', x: e.x, y: e.y }) }
            }
        } else if (def.kind === 'tank') {
            // #13305 gap 1 — THE TANK: the cabinet's armoured push. No weave,
            // no shot, no stop — the tank drives straight at the nearest seat
            // at a crawl (the slowest mover on the board) and grinds along
            // whatever wall it meets: a push does not redirect, it slides.
            // The armour is the read — four hits to bring down, each hit the
            // plates flash before they give — and the seat outsprints it on
            // every gait: the tank is a wall that walks, not a hunter
            // (#2530's wedge lesson: a push slower than the seat's escape can
            // never kite).
            const d = dist(e.x, e.y, p.x, p.y) || 1
            const k = def.speed * (1 + gs.room * 0.03)
            const nx = e.x + ((p.x - e.x) / d) * k, ny = e.y + ((p.y - e.y) / d) * k
            const x0 = e.x, y0 = e.y
            if (!blockedPx(gs, nx, ny, 6)) { e.x = nx; e.y = ny }
            else if (!blockedPx(gs, nx, e.y, 6)) e.x = nx
            else if (!blockedPx(gs, e.x, ny, 6)) e.y = ny
            if (e.x !== x0 || e.y !== y0) { e.walk = (e.walk || 0) + k; e.moving = true }
        } else if (def.kind === 'boss') {
            const bw = boardW(gs)
            // #2024: THE ANNOUNCER is always on camera. His studio now boards
            // wide with the whole show, so a world-fixed pace line would half-
            // clip him at the viewport edge whenever the camera clamps behind
            // the player. The law rides the shot instead: he works the middle
            // of the live camera window — the same cast midpoint the renderer
            // pans to — so his 40px crown stays fully inside the screen at
            // every tick, anywhere on the floor. He is TV; the camera never
            // loses him. The snap (not just the flip) holds containment when
            // the shot slides faster than his 0.7 pace.
            const seats = liveSeats(gs)
            const mid = seats.length ? seats.reduce((s, q) => s + q.x, 0) / seats.length : bw / 2
            const cam = Math.max(0, Math.min(Math.round(mid - CW / 2), bw - CW))
            const lo = cam + 48
            const hi = cam + CW - 48
            e.x += e.dir * def.speed
            if (e.x > hi) { e.x = hi; e.dir = -1 }
            else if (e.x < lo) { e.x = lo; e.dir = 1 }
            if (e.cd <= 0 && p.deadT === 0) {
                e.cd = def.cd
                const a = Math.atan2(p.y - e.y, p.x - e.x)
                for (const d of [-0.4, 0, 0.4]) enemyShoot(gs, e, Math.cos(a + d), Math.sin(a + d), 1.55)
            }
            gs._adds = gs.enemies.filter((x) => x.kind !== 'boss').length
            e.spawnT = (e.spawnT || 0) - 1
            if (e.spawnT <= 0 && gs._adds < 3) {
                e.spawnT = 360
                const kind = lcg(gs.rng) < 0.5 ? 'walkcam' : 'runner'
                const e2 = makeEnemy(gs, kind, 24 + lcg(gs.rng) * (bw - 48), cy(2))
                e2.born = gs.tick
                gs.enemies.push(e2)
                gs.events.push({ type: 'spawn', kind, x: e2.x, y: e2.y, bossAdd: true })
            }
        }
        // contact kills either seat (invuln respected inside killPlayer).
        // #13305 gap 1 — the snake in the dirt is not yet lethal: the burrow
        // and the mound are the read; contact kills only once it has risen.
        const snakeInDirt = e.kind === 'snake' && e.phase > 0
        for (let i = 0; i < gs.players.length; i++) {
            const q = gs.players[i]
            if (!snakeInDirt && q.deadT === 0 && dist(e.x, e.y, q.x, q.y) < CFG.contactR) killPlayer(gs, q, `touch-${e.kind}`, i)
        }
        // #13305 gap 1 — the train's body is as lethal as its head: every
        // segment that rides the trail kills a seat it touches
        for (const [sx, sy] of trainSegs(e, def)) {
            for (let i = 0; i < gs.players.length; i++) {
                const q = gs.players[i]
                if (q.deadT === 0 && dist(sx, sy, q.x, q.y) < CFG.contactR) killPlayer(gs, q, 'touch-train', i)
            }
        }
    }
}

// the single-enemy-close warning: one alert event per ALERT_CD ticks while the
// nearest gun sits inside ALERT_RADIUS of any hero on the floor — the players'
// own ears, not the lights
function alertClose(gs) {
    gs.alertCd = Math.max(0, gs.alertCd - 1)
    const seats = liveSeats(gs)
    if (!seats.length) return
    let best = Infinity, bx = seats[0].x, by = seats[0].y
    for (const e of gs.enemies) {
        for (const q of seats) {
            const d = dist(e.x, e.y, q.x, q.y)
            if (d < best) { best = d; bx = e.x; by = e.y }
        }
    }
    if (best < ALERT_RADIUS && gs.alertCd === 0) {
        gs.alertCd = ALERT_CD
        gs.events.push({ type: 'alert', x: bx, y: by })
    }
}

// ---------------------------------------------------------------- shots ----
function damageEnemy(gs, e, dmg, via, pi = 0) {
    e.hp -= dmg
    e.hitT = 4
    gs.events.push({ type: 'enemyHit', id: e.id, kind: e.kind, via })
    if (e.hp <= 0) {
        addScore(gs, ENEMIES[e.kind].pts, { kind: e.kind }, pi)
        gs.events.push({ type: 'kill', id: e.id, kind: e.kind, x: e.x, y: e.y, pts: ENEMIES[e.kind].pts, bossAdd: e.born !== undefined, pi })
        gs.enemies = gs.enemies.filter((x) => x.id !== e.id)
        if (e.kind === 'boss') { gs.bossDead = true; gs.bossDeath = { x: e.x, y: e.y, t: BOSS_DEATH_T }; gs.events.push({ type: 'bossKill' }) }
    }
}

function updateBullets(gs) {
    const bw = boardW(gs)
    for (const b of gs.bullets) {
        const owner = b.by || 0
        if (b.kind === 'homing' || b.kind === 'flame') {
            b.age++
            if (b.kind === 'flame') {
                if (b.age > FLAME_LIFE) { b.done = true; continue }
            } else if (b.age > MISSILE_LIFE) {
                b.done = true
                gs.events.push({ type: 'missileFizzle', x: b.x, y: b.y })
                continue
            }
            if (b.kind === 'homing') {
                // steer toward the lock — at most MISSILE_TURN per tick. A dead
                // lock re-acquires the nearest heat: the seeker never goes dead,
                // but every course change costs ticks, which is how it stays fair.
                let t = b.lock != null ? gs.enemies.find((e) => e.id === b.lock) : null
                if (!t) { t = nearestEnemy(gs, b.x, b.y); if (t) b.lock = t.id }
                if (t) {
                    const spd = Math.hypot(b.dx, b.dy)
                    const cur = Math.atan2(b.dy, b.dx)
                    let diff = Math.atan2(t.y - b.y, t.x - b.x) - cur
                    while (diff > Math.PI) diff -= Math.PI * 2
                    while (diff < -Math.PI) diff += Math.PI * 2
                    const a = cur + Math.max(-MISSILE_TURN, Math.min(MISSILE_TURN, diff))
                    b.dx = Math.cos(a) * spd
                    b.dy = Math.sin(a) * spd
                }
            }
        }
        b.x += b.dx; b.y += b.dy
        if (b.x < 4 || b.x > bw - 4 || b.y < HUD_H + 4 || b.y > CH - 4) { b.done = true; continue }
        const [c, r] = cellOf(b.x, b.y)
        if (gs.walls.has(`${c},${r}`)) { b.done = true; gs.events.push({ type: 'wallHit', x: b.x, y: b.y }); continue }
        let hitCrate = false
        for (const k of gs.crates) {
            if (k.hp <= 0) continue
            if (Math.abs(b.x - k.x) < 8 && Math.abs(b.y - k.y) < 8) {
                k.hp -= b.dmg; k.shake = 5
                hitCrate = true
                if (k.hp <= 0) {
                    addScore(gs, 50, { kind: 'crate' }, owner)
                    gs.items.push({ id: gs._nextId++, t: 'weapon', w: k.weapon, x: k.x, y: k.y })
                    gs.events.push({ type: 'crateBreak', x: k.x, y: k.y, weapon: k.weapon, pi: owner })
                }
                break
            }
        }
        if (hitCrate && !b.pierce) { b.done = true; continue }
        for (const e of gs.enemies) {
            if (dist(b.x, b.y, e.x, e.y) < (e.kind === 'boss' ? 14 : 7)) {
                damageEnemy(gs, e, b.dmg, b.kind, owner)
                if (!b.pierce) b.done = true
                if (b.kind === 'homing') {
                    // the warhead detonates: everything inside MISSILE_BLAST of
                    // the impact takes a point — the cabinet's missile blast.
                    gs.events.push({ type: 'missileHit', x: b.x, y: b.y })
                    const snapped = gs.enemies.slice()
                    for (const q of snapped) {
                        if (q === e) continue // the direct hit already paid; the splash is for the neighbours
                        if (!gs.enemies.includes(q)) continue // the primary hit already buried it
                        if (dist(b.x, b.y, q.x, q.y) < MISSILE_BLAST + (q.kind === 'boss' ? 14 : 7)) damageEnemy(gs, q, 1, 'blast', owner)
                    }
                }
                break
            }
        }
    }
    gs.bullets = gs.bullets.filter((b) => !b.done)

    for (const b of gs.ebullets) {
        b.x += b.dx; b.y += b.dy
        const [c, r] = cellOf(b.x, b.y)
        if (b.x < 4 || b.x > bw - 4 || b.y < HUD_H + 4 || b.y > CH - 4 || gs.walls.has(`${c},${r}`)) { b.done = true; continue }
        for (let i = 0; i < gs.players.length; i++) {
            const q = gs.players[i]
            if (q.deadT === 0 && dist(b.x, b.y, q.x, q.y) < CFG.bulletR + CFG.playerR) {
                b.done = true
                killPlayer(gs, q, `shot-${b.kind}`, i)
                break
            }
        }
    }
    gs.ebullets = gs.ebullets.filter((b) => !b.done)

    for (const g of gs.grenades) {
        g.x += g.dx; g.y += g.dy; g.t--
        const [c, r] = cellOf(g.x, g.y)
        if (g.t <= 0 || gs.walls.has(`${c},${r}`)) {
            g.done = true
            gs.events.push({ type: 'blast', x: g.x, y: g.y, r: CFG.grenadeR })
            for (let i = 0; i < gs.players.length; i++) {
                const q = gs.players[i]
                if (q.deadT === 0 && dist(g.x, g.y, q.x, q.y) < CFG.grenadeR + CFG.playerR) { killPlayer(gs, q, 'grenade', i); break }
            }
        }
    }
    gs.grenades = gs.grenades.filter((g) => !g.done)
}

// ---------------------------------------------------------------- civilians ----
function updateCivilians(gs) {
    for (const v of gs.civilians) {
        const p = target(gs, v.x, v.y)
        const d = dist(v.x, v.y, p.x, p.y)
        if (d < 52) {
            const [qx, qy] = q8(v.x - p.x, v.y - p.y)
            if (qx || qy) { v.dx = qx; v.dy = qy; v.panic = 30 }
        }
        if (v.panic > 0) v.panic--
        else if (gs.tick % 40 === 0) {
            const a = Math.floor(lcg(gs.rng) * 8) * Math.PI / 4
            v.dx = Math.round(Math.cos(a)); v.dy = Math.round(Math.sin(a))
        }
        const sp = v.panic > 0 ? 1.0 : 0.45
        const k = sp * (v.dx && v.dy ? 0.7071 : 1)
        const nx = v.x + v.dx * k, ny = v.y + v.dy * k
        const bw = boardW(gs)
        if (nx < 12 || nx > bw - 12) { v.dx = -v.dx; v.panic = Math.max(v.panic, 10) }
        else v.x = nx
        if (ny < HUD_H + 12 || ny > CH - 12) { v.dy = -v.dy; v.panic = Math.max(v.panic, 10) }
        else v.y = ny
        v.walk += sp
        // THEATRE: a random sprint — the sprite dashes from its spot and eases
        // back, with a scream. Pure showmanship on its own rng: it never touches
        // x/y/dx/dy/panic, so the shared rng (and the autopilot's proven run)
        // is exactly what it was before the theatre.
        if (v.sprintT > 0) v.sprintT--
        else if (--v.sprintCd <= 0) {
            v.sprintCd = 90 + Math.floor(lcg(v.sprintRng) * 180)
            v.sprintT = 22 + Math.floor(lcg(v.sprintRng) * 30)
            const a = Math.floor(lcg(v.sprintRng) * 8) * Math.PI / 4
            v.sdir = [Math.round(Math.cos(a)), Math.round(Math.sin(a))]
            v.walk += 6
            gs.events.push({ type: 'scream', x: v.x, y: v.y })
        }
        if (v.sprintT > 0) v.soff = Math.min(10, v.soff + 0.8)
        else if (v.soff > 0) v.soff = Math.max(0, v.soff - 1.5)
    }
}

function shootCivilians(gs) {
    for (const b of gs.bullets) {
        for (const v of gs.civilians) {
            if (v.done) continue
            if (dist(b.x, b.y, v.x, v.y) < 7) {
                v.done = true
                gs.combo++
                const pts = 100 + (gs.combo - 1) * 50
                addScore(gs, pts, { kind: 'civilian', combo: gs.combo }, b.by || 0)
                gs.events.push({ type: 'civKill', id: v.id, x: v.x, y: v.y, pts, combo: gs.combo, pi: b.by || 0 })
                if (!b.pierce) b.done = true
                break
            }
        }
    }
    gs.civilians = gs.civilians.filter((v) => !v.done)
}

// ---------------------------------------------------------------- items ----
// #13238: the manual's ninja blades — a ring of cutters orbiting the seat.
// Each live blade cuts the first enemy it touches this tick (one cut per blade
// per tick) and flies off after BLADE_HITS cuts. The angle rides the tick, so
// the ring is pure sim: same seed, same ring, byte-identical.
function updateBlades(gs) {
    for (let pi = 0; pi < gs.players.length; pi++) {
        const q = gs.players[pi]
        if (!q.blades || q.deadT > 0 || q.out) continue
        q.blades.ang = (q.blades.ang + BLADE_SPIN) % (Math.PI * 2)
        for (let i = 0; i < q.blades.n; i++) {
            if (q.blades.hits[i] <= 0) continue
            const a = q.blades.ang + (i * Math.PI * 2) / q.blades.n
            const bx = q.x + Math.cos(a) * BLADE_R
            const by = q.y + Math.sin(a) * BLADE_R
            for (const e of gs.enemies.slice()) {
                if (dist(bx, by, e.x, e.y) < BLADE_CUT_R) {
                    damageEnemy(gs, e, 1, 'blades', pi)
                    q.blades.hits[i] -= 1
                    if (q.blades.hits[i] === 0) gs.events.push({ type: 'bladepop', x: bx, y: by })
                    break
                }
            }
        }
    }
}

function updateItems(gs) {
    for (const it of gs.items) {
        if (it.taken) continue
        for (let i = 0; i < gs.players.length; i++) {
            const q = gs.players[i]
            if (q.deadT > 0 || q.out || dist(it.x, it.y, q.x, q.y) > 10) continue
            it.taken = true
            if (it.t === 'weapon') {
                if (it.w === 'blades') {
                    // #13238: the manual's ninja blades — an orbiting cutter ring
                    // that rides on top of the gun and wears one blade per three
                    // cuts. Re-grabbing refreshes the ring; it never eats the shot.
                    q.blades = { n: BLADE_N, hits: Array(BLADE_N).fill(BLADE_HITS), ang: 0 }
                    addScore(gs, POWER_PTS, { kind: 'power', v: 'blades' }, i)
                    gs.events.push({ type: 'pickup', t: 'blades', x: it.x, y: it.y, pi: i })
                } else {
                    q.weapon = it.w; gs.events.push({ type: 'pickup', t: 'weapon', w: it.w, pi: i })
                }
            }
            else if (it.t === 'energy') { gs.energy = CFG.maxEnergy; gs.events.push({ type: 'pickup', t: 'energy', pi: i }) }
            else if (it.t === 'prize') { addScore(gs, PRIZE_PTS, { kind: 'prize', v: it.v }, i); gs.events.push({ type: 'pickup', t: 'prize', v: it.v, x: it.x, y: it.y, pi: i }) }
            else if (it.t === 'power') {
                // the manual's other pick-ups (#11680): every grab pays the
                // table's 5010, and the type rides on top — quick steps, the
                // dome (the floor's only mercy, never a spawn shield), the heart.
                addScore(gs, POWER_PTS, { kind: 'power', v: it.v }, i)
                if (it.v === 'fast') q.fastT = FAST_FEET_TICKS
                else if (it.v === 'shield') q.invuln = Math.max(q.invuln, SHIELD_TICKS)
                else { q.lives++; gs.events.push({ type: '1up', pi: i }) }
                gs.events.push({ type: 'pickup', t: 'power', v: it.v, x: it.x, y: it.y, pi: i })
            }
            break
        }
    }
    gs.items = gs.items.filter((it) => !it.taken)
}

// ---------------------------------------------------------------- rooms ----
// the room bonus is the show's money: every seat still in the contest banks it
// (one seat = the legacy single payment)
function payAll(gs, pts, meta) {
    for (let i = 0; i < gs.players.length; i++) {
        if (gs.players[i].out) continue
        addScore(gs, pts, meta, i)
    }
}

function checkClear(gs) {
    if (gs.cleared) return
    const room = gs.roomData
    if (room.bonus) {
        if (gs.bonusT <= 0) {
            gs.cleared = true
            payAll(gs, CFG.roomBonus, { kind: 'roomBonus', bonus: true })
            gs.events.push({ type: 'clear', room: gs.room, bonus: true })
        }
        return
    }
    if (room.boss) {
        if (gs.bossDead && (!gs.bossDeath || gs.bossDeath.t <= 0) && gs.enemies.length === 0 && !room.spawns.length) {
            gs.end = 'win'
            payAll(gs, CFG.roomBonus * 3, { kind: 'finalBonus' })
            gs.events.push({ type: 'win' })
        }
        return
    }
    if (gs.spawnT <= 0 && !room.spawns.length && gs.enemies.length === 0) {
        gs.cleared = true
        payAll(gs, CFG.roomBonus, { kind: 'roomBonus' })
        gs.events.push({ type: 'clear', room: gs.room })
    }
}

function checkExit(gs) {
    if (!gs.cleared || !EXITS.length) return
    // any hero walking an open door takes the whole cast to the next room;
    // the doors sit on the room's own width (#1973)
    const exits = exitsOf(gwOf(gs))
    for (let i = 0; i < gs.players.length; i++) {
        const p = gs.players[i]
        if (p.deadT > 0 || p.out) continue
        for (const ex of exits) {
            const x = cx(ex.c), y = cy(ex.r)
            if (Math.abs(p.x - x) < 7 && Math.abs(p.y - y) < 7) {
                gs.roomsCleared++
                if (gs.room + 1 >= TOTAL_ROOMS) return
                gs.events.push({ type: 'advance', room: gs.room })
                loadRoom(gs, gs.room + 1)
                return
            }
        }
    }
}

// ---------------------------------------------------------------- step ----
// #2491 open-door landing — with zero spawn shield, the body-physics still
// refuse a body inside a body: the world freezes while seats die, so a chaser
// can park ON the spawn cell and every respawn would die on contact without
// ever moving (slack seed 1: three lives spent against a frozen walkcam).
// Land the seat at the nearest clear cell along the spawn row — the door is
// clear, the shield is not: zero invulnerability rides along, and any round
// already in the room still kills on arrival.
function landX(gs, y, self) {
    const sx = cx(startColOf(gwOf(gs)))
    for (const dc of [0, -1, 1, -2, 2, -3, 3]) {
        const nx = cx(startColOf(gwOf(gs)) + dc)
        if (blockedPx(gs, nx, y, CFG.playerR)) continue
        if (gs.players.some((q) => q !== self && !q.out && q.deadT === 0 && Math.hypot(q.x - nx, q.y - y) < CFG.contactR + CFG.playerR)) continue
        if (gs.enemies.some((e) => e.hp > 0 && Math.hypot(e.x - nx, e.y - y) < CFG.contactR)) continue
        return nx
    }
    return sx
}

// #2507 item 2 — the open-door landing must READ as a dodge, not a teleport.
// landX shifts the seat a cell or two when a body parks the spawn row; the
// beat rides the respawn event (presentation-only, like the wizfire cast point
// in MagicCarpet — never the hash): `shift` says the seat stepped off the door
// cell, `tx/ty` name the living body that OWNS the old cell (the same
// occupancy test landX uses: within contactR of the cell centre) so the render
// can stamp the stealer. A clean door reports shift=false, tx=null — silence.
export function respawnBeat(gs, self) {
    const sx = cx(startColOf(gwOf(gs)))
    const y = cy(START.r)
    if (self.x === sx) return { shift: false, tx: null, ty: null }
    const th = gs.enemies.find((e) => e.hp > 0 && Math.hypot(e.x - sx, e.y - y) < CFG.contactR)
    return { shift: true, tx: th ? th.x : null, ty: th ? th.y : null }
}

export function step(gs, inp = {}, inp2 = null) {
    gs.tick++
    if (gs.end) return gs
    // THE ANNOUNCER's death sequence: the arena holds its breath as he
    // explodes — nothing moves, no add can land a hit, until the sequence runs
    // out and the world (and the WIN check) resumes.
    if (gs.bossDeath && gs.bossDeath.t > 0) { gs.bossDeath.t--; return gs }
    // #13305 gap 2 — THE CONTINUE ASK: the show ended and asked; the world is
    // frozen (the room you died in stays on screen, exactly as the cabinet
    // holds it) while the countdown runs. YES = a fresh press of fire, NO =
    // the bomb, and the clock running out ends the run for good.
    if (gs.cont) {
        const c = gs.cont
        if (inp.fire || (inp2 && inp2.fire)) {
            // yes — back into the room you died in: fresh lives, the bank
            // (score / upTo / weapon) rides on, the room re-enters clean and
            // the seat lands unshielded (#2491 — no mercy, not even here)
            gs.cont = null
            for (const q of gs.players) { q.lives = CFG.lives; q.out = false; q.blades = null; q.fastT = 0 }
            gs.events.push({ type: 'cont-yes', room: c.room })
            loadRoom(gs, c.room)
            return gs
        }
        if (inp.bomb || (inp2 && inp2.bomb)) {
            gs.cont = null
            gs.end = 'over'
            gs.events.push({ type: 'over', pi: 0 })
            return gs
        }
        c.t--
        if (c.t <= 0) {
            gs.cont = null
            gs.end = 'over'
            gs.events.push({ type: 'over', pi: 0 })
        }
        return gs
    }
    const p = gs.player
    const co = gs.players.length > 1
    // #2507 dry-tank alarm: once the tank drops into the planner's reload
    // zone the trigger answers with silence (#2491) — bark once on the edge;
    // the HUD's red pulse keeps the warning up until fuel lands.
    const dryNow = p.weapon === 'laser' && gs.energy < CFG.dryLimit
    if (dryNow && !gs._dryWarn) gs.events.push({ type: 'powerLow' })
    gs._dryWarn = dryNow

    if (!co) {
        // ---- single seat: the legacy death / respawn / game-over ladder ----
        if (p.deadT > 0) {
            p.deadT--
            if (p.deadT === 0) {
                if (p.lives <= 0) { gs.cont = { t: CFG.contTicks, room: gs.room }; gs.events.push({ type: 'cont-start' }); return gs }
                p.x = landX(gs, cy(START.r), p); p.y = cy(START.r)
                p.invuln = 0 // #2491: respawn lands unshielded — the arcade gives none
                p.fastT = 0 // #11680: death strips the quick-steps burst too
                p.blades = null // #13238: the cutter ring dies with the seat
                gs.energy = CFG.maxEnergy
                gs.events.push({ type: 'respawn', ...respawnBeat(gs, p) }) // #2507 item 2: the beat rides the event
            }
            return gs
        }
    } else {
        // ---- co-op ladder: each seat its own freeze; the show only ends when
        // BOTH seats spend their last life, and a shared pause falls only while
        // every seat is down together ----
        const seats = gs.players
        for (let i = 0; i < seats.length; i++) {
            const q = seats[i]
            if (q.out || q.deadT === 0) continue
            q.deadT--
            if (q.deadT === 0) {
                if (q.lives <= 0) q.out = true
                else {
                    q.x = landX(gs, cy(START.r), q); q.y = cy(START.r)
                    q.invuln = 0 // #2491: respawn lands unshielded — the arcade gives none
                    q.fastT = 0 // #11680: death strips the quick-steps burst too
                    q.blades = null // #13238: the cutter ring dies with the seat
                    if (i === 0) gs.energy = CFG.maxEnergy
                    gs.events.push({ type: 'respawn', pi: i, ...respawnBeat(gs, q) }) // #2507 item 2: the beat rides the event
                }
            }
        }
        if (seats.every((q) => q.out)) { gs.cont = { t: CFG.contTicks, room: gs.room }; gs.events.push({ type: 'cont-start' }); return gs }
        if (seats.every((q) => q.out || q.deadT > 0)) return gs
    }

    const room = gs.roomData
    const moves = [inp, inp2 || {}]
    // twin-stick input per seat: movement + independent 8-way fire
    for (let i = 0; i < gs.players.length; i++) {
        const q = gs.players[i]
        if (q.out || q.deadT > 0) continue
        const mi = moves[i] || {}
        if (q.invuln > 0) q.invuln--
        if (q.fastT > 0) q.fastT--
        const [mx, my] = q8(Math.sign(mi.mx || 0), Math.sign(mi.my || 0))
        if (mx || my) {
            // quick steps (#11680): the fast-feet burst multiplies the walk —
            // the seat's speed finally has a floor counterpart
            const k = CFG.playerSpeed * (q.fastT > 0 ? FAST_FEET_MULT : 1) * (mx && my ? 0.7071 : 1)
            const nx = q.x + mx * k, ny = q.y + my * k
            if (!blockedPx(gs, nx, ny, CFG.playerR)) { q.x = nx; q.y = ny }
            else if (!blockedPx(gs, nx, q.y, CFG.playerR)) q.x = nx
            else if (!blockedPx(gs, q.x, ny, CFG.playerR)) q.y = ny
            q.walk += k
            q.aim = [mx, my]
        }
        const [fx, fy] = q8(Math.sign(mi.fx ?? mi.mx ?? 0), Math.sign(mi.fy ?? mi.my ?? 0))
        if (fx || fy) q.aim = [fx, fy]
        if (q.fireT > 0) q.fireT--
        if (mi.fire && q.fireT <= 0) firePlayer(gs, q, i)
        if (mi.bomb) firebomb(gs, i)
    }

    if (room.bonus) {
        // the crowd murmur bed: only while the bonus clock runs, one burst
        // per MURMUR_TICKS (the component spaces them into a continuous hum)
        if (gs.tick % MURMUR_TICKS === 0) gs.events.push({ type: 'murmur' })
        gs.bonusT--
        updateCivilians(gs)
        shootCivilians(gs)
    } else {
        spawnQueued(gs)
        updateEnemies(gs)
        alertClose(gs)
    }
    if (gs.end) return gs
    if (!co && gs.players[0].deadT > 0) return gs
    updateBullets(gs)
    updateBlades(gs)
    updateItems(gs)
    checkClear(gs)
    checkExit(gs)

    // #2011 — the walk home: on the wide boards a cleared room can still be a
    // cross-board stroll to the door. The crowd keeps breathing toward it — one
    // burst per MURMUR_TICKS while the nearest open door is farther than
    // FAR_EXIT_PX, swelling with distance (walkHype). Bonus rooms keep their
    // own bed (above); the finale ends on the win, not a walk.
    if (gs.cleared && !room.bonus && !gs.end && gs.tick % MURMUR_TICKS === 0) {
        let d = Infinity
        for (const q of gs.players) {
            if (q.deadT > 0 || q.out) continue
            for (const ex of exitsOf(gwOf(gs))) d = Math.min(d, Math.hypot(q.x - cx(ex.c), q.y - cy(ex.r)))
        }
        if (d > FAR_EXIT_PX) gs.events.push({ type: 'murmur', hype: walkHype(d, gwOf(gs) * CELL) })
    }
    return gs
}

// ---------------------------------------------------------------- hash ----
function fnv(str) {
    let h = 0x811c9dc5
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
    return h.toString(16)
}

export function stateHash(gs) {
    const p = gs.player
    const parts = [
        gs.tick, gs.room, gs.lives, gs.score, gs.energy, gs.weapon, gs.cleared ? 1 : 0,
        gs.end || '-', p.x.toFixed(2), p.y.toFixed(2), p.aim.join(','), p.deadT, p.invuln,
        ...gs.enemies.map((e) => `${e.id}${e.kind}${e.x.toFixed(2)},${e.y.toFixed(2)}h${e.hp}`),
        ...gs.bullets.map((b) => `${b.id}${b.x.toFixed(2)},${b.y.toFixed(2)}`),
        ...gs.ebullets.map((b) => `${b.id}${b.x.toFixed(2)},${b.y.toFixed(2)}`),
        ...gs.crates.map((k) => `${k.id}${k.hp}${k.weapon}`),
        ...gs.items.map((i) => `${i.id}${i.t}${i.taken ? 'T' : ''}`),
        ...gs.civilians.map((v) => `${v.id}${v.x.toFixed(2)},${v.y.toFixed(2)}`),
        ...gs.grenades.map((g) => `${g.id}${g.t}`),
    ]
    // #13238: the cutter ring enters the digest only while a seat wears it, so
    // every pre-blades hash stays byte-identical.
    if (gs.player.blades) parts.push('B1', gs.player.blades.hits.join(''), gs.player.blades.ang.toFixed(2))
    if (gs.players[1] && gs.players[1].blades) parts.push('B2', gs.players[1].blades.hits.join(''), gs.players[1].blades.ang.toFixed(2))
    // #13305 gap 2: the continue ask enters the digest only while it is up, so
    // every pre-continue hash stays byte-identical (the #13238 precedent).
    if (gs.cont) parts.push('C1', gs.cont.t, gs.cont.room)
    // co-op (#496): the partner's own bank and body enter the digest; a seat 2
    // that never exists adds nothing, so every single-player hash is untouched.
    if (gs.players.length > 1) {
        const q = gs.players[1]
        parts.push('P2', q.score, q.lives, q.weapon, q.out ? 'O' : '',
            q.x.toFixed(2), q.y.toFixed(2), q.aim.join(','), q.deadT, q.invuln)
    }
    return fnv(parts.join('|'))
}
