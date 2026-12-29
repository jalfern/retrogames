// STOMPTOWN — the pure simulation. Zero DOM, zero Math.random: every random the
// sim consumes comes from the seed, so seed + pads ⇒ identical hashes (the #494
// determinism law). Physics, layout and scoring are promoted from Jon's prototype
// (branch prototype/stomptown, issue #3094) — times converted from seconds to
// fixed 60 Hz ticks. It re-implements the 1986 giant-monster city-breaker
// genre with STOMPTOWN's own roster (GROG / ZARRA / FENRIS), its
// own title, and none of any original's characters, names, credits or audio.
//
// The shell (index.jsx) owns juice: particles, shake, popups, camera-shake and
// sound, all replayed from gs.events. The sim owns rules: movement, climbing,
// punching, windows, the military, eating, revert-and-rescue, the day ledger.
//
// Verify with `npm run stompcheck` (Node, no browser).

export const W = 1280
export const H = 720
export const GROUND = H - 96
export const FIXED_DT = 1000 / 60

// One tick = 1/60 s. Speeds are px/tick, accelerations px/tick².
const GRAV = 2600 / 3600
const MOVE = 330 / 60
const JUMP_V = -1080 / 60
const CLIMB_V = 195 / 60
const PUSH_VX = 310 / 60
const PUSH_VY = -560 / 60

export const ATTACK_T = 16      // punch animation window (~0.26 s)
export const EAT_T = 24
export const INVULN_T = 48      // mercy flicker after a hit (0.8 s)
export const RESPAWN_T = 132    // mercy after the blimp drops you back (2.2 s)
export const LAND_T = 8
export const STUN_T = 78        // bomb-in-the-window stun (1.3 s)
export const CLEAR_T = 144      // CITY CLEARED banner (2.4 s)
export const CRUMBLE_T = 63     // a building falls flat in ~1.05 s
export const WALK_T = 90        // human phase before the blimp arrives (1.5 s)
export const CARRY_T = 18
export const COMBO_DECAY = 300  // 5 s at ×N after the last meal
export const BULLET_DMG = 9
export const HP_MAX = 100
export const EAT_HEAL = 16
export const FOOD_HEAL = 18
export const START_LIVES = 3
export const LIFE_CAP = 6
export const DAYS = 12          // clear the twelfth city and the tour is won
export const COMBO_CAP = 8

// The stomp: the giant's feet are a weapon, not just travel (#never-dry rung).
// A boot landing on the street flattens traffic and civilians; tanks are too
// heavy to crush underfoot — they take a stomp only on the landing edge, and
// they hold STOMP_RANGE away instead of driving through the monster.
export const STOMP_DMG = 2       // a landing boot deals 2 to a tank deck (tank hp is 4)
export const STOMP_RANGE = 130   // tanks hold this far from the giant — never charge through
const STOMP_CAR_X = 54           // foot-box half-width against a car (body half ~33)
const STOMP_CIV_X = 34           // foot-box half-width against a civilian (body half ~8, arms ±14)
const STOMP_TANK_X = 58          // foot-box half-width against a tank (hull half ~38)
const GRAB_R = 96                // HURL reach: a car this close to the boots is grabbable
const HURL_VX = 540 / 60         // thrown-car speed (px/tick) — it outruns the crowd
const HURL_VY = -300 / 60        // thrown-car loft: a flat arc, not a moon shot
const HURL_G = 1500 / 3600       // thrown-car gravity — heavier than the giant's own jump
const HURL_SPIN = 0.24           // thrown-car tumble (rad/tick): end over end, WITH the throw (#12407)

// The hunter sinks (#6362): a chopper's loft band (y 70–160) sits 464–554 px
// above the street — no street-level attack can reach it, so the sky was
// scenery, not a fight. Now a reloaded chopper with the giant in range makes
// an attack run instead: it dives from the loft band to a strafe band, holds
// and fires there, then climbs home. The strafe band is where the giant's
// up-punch owns the sky — at the jump apex (feet y≈400) the up-punch hit
// point sits at y≈290 and a strafing chopper's hit-circle centre at y≈338,
// inside the 82 px punch budget with room to align. Only the strafe fires;
// the dive is the telegraph. The stomp stays street-only (#6355).
export const STRAFE_Y = 320        // strafe-band centre — reachable by the jump up-punch
const STRAFE_T = 90                // ticks held in the band (~1.5 s): jump, align, punch
const HELI_VY = 150 / 60           // px/tick dive & climb — the sink reads as a telegraph

// Our own monster cast (#3094: no names, characters or credits from the 1986 original).
export const MONSTERS = {
    grog: { name: 'GROG', sub: 'THE BREAKER', ac: '#4dff7a', glow: '#8dffb3', dark: '#123a1f', body: 'ape', power: 'TOWERS TAKE 2 PER PUNCH' },
    zarra: { name: 'ZARRA', sub: 'THE RIPSAW', ac: '#35e0d4', glow: '#9ffff4', dark: '#0b3a38', body: 'reptile', power: 'A MEAL HEALS 24' },
    fenris: { name: 'FENRIS', sub: 'THE MOONFANG', ac: '#c98cff', glow: '#e2bdff', dark: '#2c1744', body: 'wolf', power: 'FRENZY AT 40 HP: +35% SPEED' },
}
export const MONSTER_KEYS = Object.keys(MONSTERS)

// The roster is no longer cosmetic (#6376): one signature rule per monster,
// keyed here so the pick changes the RULES, not just the rig. Zero new rng
// draws live in any of them — seed + pads stay hash-identical (#494).
export const MONSTER_RULES = {
    grog: { punchDmg: 2 },                                         // THE BREAKER: a punch costs a tower 2 hp
    zarra: { eatHeal: 24 },                                        // THE RIPSAW: a meal heals 24, not 16
    fenris: { frenzyHp: 40, frenzyMove: 1.35, frenzyClimb: 1.35 }, // THE MOONFANG: at hp<=40 it walks & climbs x1.35
}
export const monsterRule = (gs) => MONSTER_RULES[gs.monster] || {}
export const isFrenzied = (gs) => {
    const rule = MONSTER_RULES[gs.monster]
    return !!rule && rule.frenzyHp != null && gs.player.hp <= rule.frenzyHp
}

// A US tour of real cities (geography, not anyone's IP) — the prototype's list.
export const CITIES = ['PEORIA, IL', 'CHICAGO, IL', 'DULUTH, MN', 'KANSAS CITY, MO', 'ST. LOUIS, MO', 'JACKSONVILLE, FL', 'ATLANTA, GA', 'TAMPA, FL', 'MIAMI, FL', 'NEW ORLEANS, LA', 'HOUSTON, TX', 'DALLAS, TX', 'AUSTIN, TX', 'EL PASO, TX', 'SAN ANTONIO, TX', 'OKLAHOMA CITY, OK', 'TULSA, OK', 'SPRINGFIELD, MO', 'COLUMBIA, MO', 'WICHITA, KS', 'TOPEKA, KS', 'DENVER, CO', 'SALT LAKE CITY, UT', 'LAS VEGAS, NV', 'PHOENIX, AZ', 'LOS ANGELES, CA', 'SAN DIEGO, CA', 'SAN FRANCISCO, CA', 'SEATTLE, WA', 'PORTLAND, OR', 'VANCOUVER, BC', 'TORONTO, ON', 'MONTREAL, QC', 'OTTAWA, ON']

export const cityName = (idx) => CITIES[Math.min(idx, CITIES.length - 1)]

// ------------------------------------------------------------- rng ----
export function mulberry32(seed) {
    let a = seed >>> 0
    return () => {
        a |= 0; a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

// ---------------------------------------------------------- factory ----
export function makeGame(opts = {}) {
    const seed = (opts.seed ?? 1) >>> 0 || 1
    const gs = {
        seed,
        rng: mulberry32(seed),
        tick: 0,
        monster: MONSTERS[opts.monster] ? opts.monster : 'grog',
        day: 1,
        cityIndex: 0,
        score: 0,
        combo: 1,
        comboT: 0,
        lives: opts.lives ?? START_LIVES,
        state: 'play',        // play | clear
        clearT: 0,
        dayStartScore: 0,
        end: null,            // 'over' | 'won'
        won: false,
        camX: 0,
        events: [],
        prev: {},
        buildings: [],
        rubbles: [],
        civilians: [],
        tanks: [],
        cars: [],
        helicopters: [],
        bullets: [],
        projectiles: [],
        blimpOut: null,
        cityLen: 0,
        player: null,
    }
    gs.player = newPlayer()
    buildCity(gs)
    return gs
}

function newPlayer() {
    return {
        x: 140, y: GROUND, vx: 0, vy: 0, w: 52, h: 104,
        hp: HP_MAX, facing: 1,
        attackT: 0, eatT: 0, hurtT: 0, landT: 0, invuln: 0, stunT: 0,
        walk: 0, onGround: true,
        climb: null, climbSide: 0, punchAim: 'straight',
        held: null,
        reverting: false, revertPhase: null, revertT: 0, revertDir: 0,
        humanX: 140, humanY: GROUND, humanDir: 0, blimp: null,
    }
}

const rnd = (gs, a, b) => a + gs.rng() * (b - a)

export function buildCity(gs) {
    gs.cityLen = 4800 + gs.day * 260
    gs.dayStartScore = gs.score
    gs.blimpOut = null
    gs.buildings = []
    gs.rubbles = []
    gs.civilians = []
    gs.tanks = []
    gs.cars = []
    gs.helicopters = []
    gs.bullets = []
    gs.projectiles = []
    const n = Math.min(9 + Math.floor(gs.day / 2), 14)
    const margin = 260
    for (let i = 0; i < n; i++) {
        const x = margin + (gs.cityLen - 2 * margin - 220) * (i / (n - 1)) + rnd(gs, -40, 40)
        const w = rnd(gs, 140, 230)
        const h = rnd(gs, 170, 380)
        const cols = Math.floor(w / 34)
        const rows = Math.floor(h / 46)
        const wins = []
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                wins.push({ lit: gs.rng() < 0.5, warm: gs.rng() < 0.75, ph: gs.rng() * 6.28, shattered: false })
            }
        }
        gs.buildings.push({ x, w, h, hp: Math.ceil(h / 34), maxhp: Math.ceil(h / 34), wins, cols, rows, alive: true, crumbling: 0, crumblingTop: 0 })
    }
    const CIV_COLORS = ['#d98a8a', '#7aa8d9', '#d9b27a', '#8ad97a', '#d97ad1']
    for (let i = 0; i < 7 + gs.day; i++) {
        gs.civilians.push({
            x: rnd(gs, 80, gs.cityLen - 80), y: GROUND, vx: 0, wob: gs.rng() * 6.28,
            waving: gs.rng() < 0.5, corpse: false, eaten: false,
            color: CIV_COLORS[Math.floor(gs.rng() * 5)], hat: gs.rng() < 0.4,
        })
    }
    for (let i = 0; i < Math.min(1 + Math.floor(gs.day / 2), 4); i++) {
        gs.tanks.push({ x: rnd(gs, gs.cityLen * 0.3, gs.cityLen * 0.95), y: GROUND, vx: 0, hp: 4, reload: rnd(gs, 1, 2.5), wob: gs.rng() * 6.28 })
    }
    for (let i = 0; i < 2 + (gs.day % 3); i++) {
        gs.cars.push({ x: rnd(gs, 100, gs.cityLen - 100), y: GROUND, vx: (gs.rng() < 0.5 ? -1 : 1) * rnd(gs, 90, 160) / 60, hp: 2, reload: rnd(gs, 1.4, 3) * 60, wob: gs.rng() * 6.28 })
    }
    for (let i = 0; i < Math.min(1 + Math.floor(gs.day / 3), 3); i++) {
        // draw order fixed (x, band, sign, speed, reload, wobble) — the loft
        // band is also the climb-home target (#6362), so it is kept in loftY
        const hx = rnd(gs, 200, gs.cityLen - 200)
        const hy = rnd(gs, 70, 160)
        const vx = (gs.rng() < 0.5 ? -1 : 1) * rnd(gs, 60, 110) / 60
        const reload = rnd(gs, 1.2, 2.6) * 60
        const wob = gs.rng() * 6.28
        gs.helicopters.push({ x: hx, y: hy, loftY: hy, vx, hp: 3, reload, wob, mode: 'loft', strafeT: 0 })
    }
}

// ----------------------------------------------------------- scoring ----
function addScore(gs, n, x, y) {
    const pts = Math.round(n * gs.combo)
    gs.score += pts
    gs.events.push({ t: 'points', pts, x, y })
    return pts
}

// -------------------------------------------------- buildings & windows ----
export function windowRect(b, r, c) {
    const cw = b.w / (b.cols + 1)
    const ch = b.h / (b.rows + 1)
    return { x: b.x + cw * (c + 1) - cw * 0.28, y: (GROUND - b.h) + ch * (r + 1) - ch * 0.26, w: cw * 0.56, h: ch * 0.5 }
}

function damageBuilding(gs, b) {
    if (!b.alive || b.crumbling) return
    // GROG, THE BREAKER: a punch costs a tower 2 hp (#6376) — demolition runs
    // about twice as fast; every other monster lands 1.
    b.hp -= monsterRule(gs).punchDmg || 1
    gs.events.push({ t: 'punch', x: b.x + b.w / 2, y: GROUND - b.h })
    if (b.hp <= 0) {
        b.crumbling = 0.0001
        b.crumblingTop = GROUND - b.h
        gs.events.push({ t: 'crumble', x: b.x + b.w / 2 })
        addScore(gs, 300, b.x + b.w / 2, GROUND - b.h - 20)
    }
}

function smashWindow(gs, b, r, c, wr) {
    const win = b.wins[r * b.cols + c]
    if (win.shattered) return
    win.shattered = true
    win.lit = false
    gs.events.push({ t: 'shatter', x: wr.x + wr.w / 2, y: wr.y })
    const roll = gs.rng()
    if (roll < 0.45) {
        gs.player.hp = Math.min(HP_MAX, gs.player.hp + FOOD_HEAL)
        addScore(gs, 60, wr.x, wr.y - 10)
        gs.events.push({ t: 'popup', msg: '+FOOD', x: wr.x + wr.w / 2, y: wr.y - 34 })
        gs.events.push({ t: 'pickup' })
    } else if (roll < 0.8) {
        addScore(gs, 120, wr.x, wr.y - 10)
        gs.events.push({ t: 'popup', msg: '+$', x: wr.x + wr.w / 2, y: wr.y - 34 })
        gs.events.push({ t: 'pickup' })
    } else if (roll < 0.92) {
        gs.events.push({ t: 'popup', msg: 'BOMB!', x: wr.x + wr.w / 2, y: wr.y - 34 })
        gs.events.push({ t: 'bomb', x: wr.x })
        for (const t of gs.tanks) if (Math.abs(t.x - wr.x) < 260) { t.hp -= 2; if (t.hp <= 0) { t.dead = true; gs.events.push({ t: 'boom', x: t.x, y: t.y - 40, s: 1.1 }); addScore(gs, 400, t.x, t.y - 90) } }
        for (const c2 of gs.cars) if (Math.abs(c2.x - wr.x) < 260) { c2.hp -= 2; if (c2.hp <= 0) { c2.dead = true; gs.events.push({ t: 'boom', x: c2.x, y: c2.y - 25, s: 0.8 }); addScore(gs, 300, c2.x, c2.y - 70) } }
        for (const h of gs.helicopters) if (Math.abs(h.x - wr.x) < 260) { h.hp -= 2; if (h.hp <= 0) { h.dead = true; gs.events.push({ t: 'boom', x: h.x, y: h.y + 20, s: 1.2 }); addScore(gs, 500, h.x, h.y) } }
        for (const cv of gs.civilians) if (Math.abs(cv.x - wr.x) < 200 && !cv.corpse) killCivilian(gs, cv, false)
    } else {
        gs.player.stunT = STUN_T
        gs.events.push({ t: 'popup', msg: 'STUNNED!', x: wr.x + wr.w / 2, y: wr.y - 34 })
        gs.events.push({ t: 'stun' })
    }
}

function killCivilian(gs, c, byPunch) {
    if (c.corpse) return
    c.corpse = true
    addScore(gs, byPunch ? 100 : 50, c.x, c.y - 60)
    if (c.waving) {
        addScore(gs, 150, c.x, c.y - 90)
        gs.combo = Math.min(gs.combo + 0.5, COMBO_CAP)
        gs.comboT = COMBO_DECAY
    }
    gs.events.push({ t: 'kill', x: c.x })
}

function eatCivilian(gs, c) {
    c.corpse = true
    c.eaten = true
    // ZARRA, THE RIPSAW: the combo engine bites harder — a meal heals 24,
    // not 16 (#6376). Window FOOD is city loot and stays 18 for everyone.
    gs.player.hp = Math.min(HP_MAX, gs.player.hp + (monsterRule(gs).eatHeal || EAT_HEAL))
    addScore(gs, 250, c.x, c.y - 70)
    gs.combo = Math.min(gs.combo + 0.5, COMBO_CAP)
    gs.comboT = COMBO_DECAY
    gs.events.push({ t: 'eat', x: c.x + gs.player.facing * 30, y: gs.player.y - 100 })
}

// exported for stompcheck: the harness must be able to deal the exact hit the
// military deals, at a known tick, without praying that a bullet finds the target.
export function damagePlayer(gs, n) {
    const p = gs.player
    if (p.invuln > 0 || p.reverting || gs.end) return
    p.hp -= n
    p.invuln = INVULN_T
    p.hurtT = 15
    gs.combo = 1
    gs.comboT = 0
    gs.events.push({ t: 'hit' })
    if (p.hp <= 0) {
        p.hp = 0
        gs.lives -= 1
        if (gs.lives <= 0) {
            gs.end = 'over'
            gs.events.push({ t: 'over' })
            return
        }
        p.reverting = true
        p.revertPhase = 'walk'
        p.revertT = 0
        p.held = null   // the shrinking giant drops whatever it was hauling
        p.revertDir = p.x < gs.cityLen / 2 ? -1 : 1
        p.humanX = p.x
        p.humanY = GROUND
        p.humanDir = p.revertDir
        p.stunT = 0
        gs.events.push({ t: 'revert' })
    }
}

// ------------------------------------------------------------- punch ----
function nearestClimbBuilding(gs) {
    const p = gs.player
    for (const b of gs.buildings) {
        if (!b.alive || b.crumbling) continue
        const top = GROUND - b.h
        const side = p.x + p.w / 2 <= b.x ? -1 : (p.x - p.w / 2 >= b.x + b.w ? 1 : 0)
        if (side === 0) continue
        const dist = side === -1 ? b.x - (p.x + p.w / 2) : (p.x - p.w / 2) - (b.x + b.w)
        if (dist > 26) continue
        if (p.y < top + 20) continue
        return { b, side }
    }
    return null
}

function doPunch(gs) {
    const p = gs.player
    const aim = p.punchAim
    const hx = p.x + p.facing * 74
    const hy = p.y - 60 + (aim === 'up' ? -50 : aim === 'down' ? 52 : 0)
    const R = 46
    for (const b of gs.buildings) {
        if (!b.alive) continue
        const top = GROUND - b.h
        const cx = Math.max(b.x, Math.min(hx, b.x + b.w))
        const cy = Math.max(top, Math.min(hy, GROUND))
        if (Math.hypot(hx - cx, hy - cy) < R + 30) damageBuilding(gs, b)
    }
    for (const b of gs.buildings) {
        if (!b.alive || b.crumbling) continue
        for (let r = 0; r < b.rows; r++) {
            for (let c = 0; c < b.cols; c++) {
                const win = b.wins[r * b.cols + c]
                if (win.shattered) continue
                const wr = windowRect(b, r, c)
                const wx = Math.max(wr.x, Math.min(hx, wr.x + wr.w))
                const wy = Math.max(wr.y, Math.min(hy, wr.y + wr.h))
                if (Math.hypot(hx - wx, hy - wy) < R) smashWindow(gs, b, r, c, wr)
            }
        }
    }
    for (const c of gs.civilians) {
        if (c.corpse) continue
        if (Math.hypot(c.x - hx, (c.y - 40) - hy) < R + 26) killCivilian(gs, c, true)
    }
    for (const t of gs.tanks) {
        if (Math.hypot(t.x - hx, (t.y - 40) - hy) < R + 34) { t.hp--; if (t.hp <= 0) { t.dead = true; gs.events.push({ t: 'boom', x: t.x, y: t.y - 40, s: 1.1 }); addScore(gs, 400, t.x, t.y - 90) } }
    }
    for (const c of gs.cars) {
        if (Math.hypot(c.x - hx, (c.y - 28) - hy) < R + 30) { c.hp--; if (c.hp <= 0) { c.dead = true; gs.events.push({ t: 'boom', x: c.x, y: c.y - 25, s: 0.8 }); addScore(gs, 300, c.x, c.y - 70) } }
    }
    for (const h of gs.helicopters) {
        if (Math.hypot(h.x - hx, (h.y + 18) - hy) < R + 36) { h.hp--; if (h.hp <= 0) { h.dead = true; gs.events.push({ t: 'boom', x: h.x, y: h.y + 20, s: 1.2 }); addScore(gs, 500, h.x, h.y) } }
    }
}

// --------------------------------------------------------------- hurl ----
// The 1986 signature move: the giant picks a car up and THROWS it. HURL grabs
// the nearest traffic within reach; HURL or PUNCH again releases it on a flat
// arc that crushes whatever it lands on. Ground-only grab, any-state release.
//
// grabbableCar() is the reach rule's one source of truth (#12411): grabCar()
// takes exactly the car it returns, and the shell marks exactly that car with
// the in-range tell — so the tell cannot drift from the rule it previews. The
// state guards mirror the input path: a stunned giant's pad is zeroed, a
// mid-revert one returns before input, a hauling one throws instead of grips,
// and a climbing, airborne or ended giant never reaches the grab at all.
export function grabbableCar(gs) {
    const p = gs.player
    if (p.held || p.climb || !p.onGround || p.stunT > 0 || p.reverting || gs.end) return null
    let best = null, bd = 1e9
    for (const c of gs.cars) {
        if (c.dead) continue
        const d = Math.abs(c.x - p.x)
        if (d < GRAB_R && d < bd) { best = c; bd = d }
    }
    return best
}

function grabCar(gs) {
    const p = gs.player
    const best = grabbableCar(gs)
    if (!best) return false
    gs.cars.splice(gs.cars.indexOf(best), 1)
    p.held = best
    best.vx = p.facing
    gs.events.push({ t: 'grab', x: best.x, y: best.y - 30 })
    return true
}

function throwHeld(gs) {
    const p = gs.player
    const c = p.held
    p.held = null
    if (!c) return
    // the release sets the tumble: a car thrown forward flips forward (#12407)
    gs.projectiles.push({ x: p.x + p.facing * 30, y: p.y - 128, vx: p.facing * HURL_VX, vy: HURL_VY, t: 0, rot: 0, vr: p.facing * HURL_SPIN })
    gs.events.push({ t: 'hurl', x: p.x + p.facing * 30, y: p.y - 128 })
}

// Which standing tower covers a point — the facades eat shells (#6326).
// Crumbling towers do not: they are already coming down, concrete and all.
function buildingAt(gs, x, y) {
    for (let i = 0; i < gs.buildings.length; i++) {
        const b = gs.buildings[i]
        if (!b.alive || b.crumbling) continue
        if (x > b.x && x < b.x + b.w && y > GROUND - b.h && y < GROUND) return i
    }
    return -1
}

function fireBullet(gs, x, y, tx, ty, speed, col) {
    const dx = tx - x, dy = ty - y
    const d = Math.hypot(dx, dy) || 1
    // inB: the tower (if any) the muzzle is already inside — a tank that drove
    // through a footprint fires from behind its own wall, and that shell keeps
    // flying. Every OTHER facade crossing kills the shell on the concrete.
    gs.bullets.push({ x, y, vx: dx / d * speed / 60, vy: dy / d * speed / 60, life: 180, col, inB: buildingAt(gs, x, y) })
}

// ----------------------------------------------- revert + blimp rescue ----
function updateRevert(gs) {
    const p = gs.player
    p.revertT++
    if (gs.blimpOut) {
        gs.blimpOut.x += gs.blimpOut.dir * 230 / 60
        if (gs.blimpOut.x < -200 || gs.blimpOut.x > gs.cityLen + 200) gs.blimpOut = null
    }
    if (p.revertPhase === 'walk') {
        p.humanX += p.humanDir * 78 / 60
        p.humanX = Math.max(24, Math.min(gs.cityLen - 24, p.humanX))
        if (p.revertT > WALK_T || p.humanX <= 24 || p.humanX >= gs.cityLen - 24) {
            p.revertPhase = 'blimp_in'
            p.revertT = 0
            // The news blimp enters one screen-length AHEAD of the fleeing human
            // and intercepts them where they fell (#6338: the old fixed x=160
            // corner hauled a right-half giant 4 000+ px home and left the
            // camera whipping across a razed city to an empty street corner).
            p.blimp = { x: p.humanX + p.humanDir * 560, y: 92 }
            gs.events.push({ t: 'blimp_in' })
        }
    } else if (p.revertPhase === 'blimp_in') {
        p.humanX += p.humanDir * 36 / 60
        p.humanX = Math.max(24, Math.min(gs.cityLen - 24, p.humanX))
        // track the human, not a corner: the lift happens over them, so the
        // gondola hang in the renderer is continuous — no teleport at 'descend'
        const d = Math.sign(p.humanX - p.blimp.x) || 1
        p.blimp.x += d * 265 / 60
        if (Math.abs(p.blimp.x - p.humanX) < 14) { p.revertPhase = 'descend'; p.revertT = 0 }
    } else if (p.revertPhase === 'descend') {
        p.blimp.y += 215 / 60
        if (p.blimp.y >= GROUND - 175) { p.blimp.y = GROUND - 175; p.revertPhase = 'carry'; p.revertT = 0; gs.events.push({ t: 'lift', x: p.blimp.x, y: p.blimp.y + 84 }) }
    } else if (p.revertPhase === 'carry') {
        if (p.revertT > CARRY_T) {
            p.reverting = false
            p.revertPhase = null
            const bx = p.blimp.x
            p.blimp = null
            gs.blimpOut = { x: bx, y: GROUND - 175, dir: gs.rng() < 0.5 ? -1 : 1 }
            p.x = Math.max(40, Math.min(gs.cityLen - 40, bx))
            p.y = GROUND
            p.vx = 0; p.vy = 0; p.onGround = true
            p.humanX = p.x; p.humanY = p.y
            p.hp = HP_MAX
            p.invuln = RESPAWN_T
            p.hurtT = 0; p.stunT = 0; p.attackT = 0; p.eatT = 0; p.climb = null
            p.revertDir = 0; p.humanDir = 0
            gs.score = gs.dayStartScore
            gs.combo = 1; gs.comboT = 0
            gs.events.push({ t: 'back', x: p.x, y: p.y - 140 })
        }
    }
    const focus = p.revertPhase === 'walk' ? p.humanX : (p.blimp ? p.blimp.x : p.humanX)
    const targetCam = Math.max(0, Math.min(gs.cityLen - W, focus - W * 0.5))
    gs.camX += (targetCam - gs.camX) * Math.min(1, 5 / 60)
}

// ------------------------------------------------------------ the day ----
function nextCity(gs) {
    gs.cityIndex++
    gs.day++
    if (gs.day > DAYS) {
        gs.end = 'won'
        gs.won = true
        gs.state = 'play'
        gs.events.push({ t: 'win' })
        return
    }
    buildCity(gs)
    gs.player.x = 140
    gs.player.y = GROUND
    gs.player.vx = 0; gs.player.vy = 0; gs.player.onGround = true
    gs.player.held = null   // no haul rides into the morning
    gs.camX = 0
    gs.combo = 1
    gs.lives = Math.min(gs.lives + 1, LIFE_CAP)   // the morning papers print a fresh giant
    gs.state = 'play'
    gs.events.push({ t: 'newday', day: gs.day, city: cityName(gs.cityIndex) })
}

// --------------------------------------------------------------- step ----
export function step(gs, pad) {
    pad = pad || {}
    if (gs.end) { gs.tick++; return }
    gs.tick++
    const p = gs.player
    const prev = gs.prev            // capture BEFORE overwriting: the just() closure
    gs.prev = { ...pad }           // must compare against LAST tick's pads, not this one's
    const just = (k) => !!pad[k] && !prev[k]
    let streetLanding = false   // set when a boot meets the STREET after being airborne — the stomp edge

    if (gs.state === 'clear') {
        gs.clearT--
        if (gs.clearT <= 0) nextCity(gs)
        return
    }

    // combo decay
    if (gs.comboT > 0) { gs.comboT--; if (gs.comboT <= 0) gs.combo = 1 }

    for (const k of ['invuln', 'attackT', 'eatT', 'landT', 'hurtT', 'stunT']) if (p[k] > 0) p[k]--

    // blimpOut drifts even mid-revert
    if (p.reverting) { updateRevert(gs); return }

    let left = !!pad.left, right = !!pad.right, heldUp = !!pad.up, heldDown = !!pad.down
    let jump = just('up'), punch = just('a'), eat = just('b'), hurl = just('throw')
    if (p.stunT > 0) {
        left = right = heldUp = heldDown = jump = punch = eat = hurl = false
    }

    // ---- climbing ----
    if (p.climb) {
        const b = p.climb
        if (!b.alive || b.crumbling) p.climb = null
        else {
            const top = GROUND - b.h
            const side = p.climbSide
            p.x = side === -1 ? b.x - p.w / 2 - 1 : b.x + b.w + p.w / 2 + 1
            p.facing = side === -1 ? 1 : -1
            p.vx = 0; p.vy = 0
            if (heldUp) p.y -= CLIMB_V * (isFrenzied(gs) ? monsterRule(gs).frenzyClimb : 1)
            if (heldDown) p.y += CLIMB_V * (isFrenzied(gs) ? monsterRule(gs).frenzyClimb : 1)
            if (left || right) {
                const away = side === -1 ? -1 : 1
                p.climb = null; p.onGround = false
                p.vx = away * PUSH_VX; p.vy = PUSH_VY; p.facing = away
                gs.events.push({ t: 'jump' })
            }
            if (p.climb) {
                if (p.y <= top) {
                    p.y = top; p.onGround = true; p.climb = null; p.vx = 0
                    p.x = Math.max(b.x + 24, Math.min(b.x + b.w - 24, p.x))
                    gs.events.push({ t: 'jump' })
                } else if (heldDown && p.y >= GROUND) {
                    p.y = GROUND; p.onGround = true; p.climb = null; p.vy = 0
                }
            }
        }
    }

    if (!p.climb) {
        const wasAirborne = !p.onGround
        const target = (right ? 1 : 0) - (left ? 1 : 0)
        // FENRIS, THE MOONFANG: at hp<=40 the wolf frenzies — it walks x1.35
        // (#6376). attackT is a visual window only, so the frenzy lives in the
        // two real movement rates, walk and climb.
        p.vx = target * MOVE * (isFrenzied(gs) ? monsterRule(gs).frenzyMove : 1)
        if (target !== 0) p.facing = target
        if (jump) {
            const climb = nearestClimbBuilding(gs)
            if (climb) {
                p.climb = climb.b; p.climbSide = climb.side
                p.vx = 0; p.vy = 0; p.onGround = false
                p.facing = climb.side === -1 ? 1 : -1
                gs.events.push({ t: 'jump' })
            } else if (p.onGround) {
                p.vy = JUMP_V; p.onGround = false
                gs.events.push({ t: 'jump' })
            }
        }
        if (!p.climb) {
            p.vy += GRAV
            p.x += p.vx
            p.y += p.vy
            if (p.vy >= 0) {
                for (const b of gs.buildings) {
                    if (!b.alive || b.crumbling) continue
                    const top = GROUND - b.h
                    const overlaps = p.x + p.w / 2 > b.x && p.x - p.w / 2 < b.x + b.w
                    if (overlaps && p.y >= top && p.y <= top + 44) { p.y = top; p.vy = 0; p.onGround = true; break }
                }
            }
            if (p.y >= GROUND) { p.y = GROUND; p.vy = 0; p.onGround = true }
            if (wasAirborne && p.onGround) { p.landT = LAND_T; gs.events.push({ t: 'land', x: p.x, y: p.y }); if (p.y >= GROUND - 8) streetLanding = true }
            p.x = Math.max(40, Math.min(gs.cityLen - 40, p.x))

            // buildings block the street: push-out
            for (const b of gs.buildings) {
                if (!b.alive || b.crumbling) continue
                const top = GROUND - b.h
                if (p.x + p.w / 2 > b.x && p.x - p.w / 2 < b.x + b.w && p.y - 30 > top + 40) {
                    if (p.x < b.x + b.w / 2) p.x = b.x - p.w / 2 - 1
                    else p.x = b.x + b.w + p.w / 2 + 1
                    p.vx = 0
                }
            }
        }
    }
    p.walk += Math.abs(p.vx) * 0.045
    if (p.held) { p.held.x = p.x + p.facing * 6; p.held.y = p.y - 128 + Math.sin(p.walk * 1.7) * 5; p.held.vx = p.facing }

    // ---- punch ----
    const onRoof = p.onGround && p.y < GROUND - 2
    p.punchAim = heldDown ? 'down' : heldUp ? 'up' : (onRoof ? 'down' : 'straight')
    if (punch) {
        if (p.held) throwHeld(gs)   // a raised car IS the punch — it flies instead
        else {
            p.attackT = ATTACK_T
            gs.events.push({ t: 'punchswipe', x: p.x + p.facing * 34, y: p.y - 100 })
            doPunch(gs)
        }
    }

    // ---- hurl: grab the traffic, throw it ----
    if (hurl) {
        if (p.held) throwHeld(gs)
        else if (!p.climb && p.onGround) grabCar(gs)
    }

    if (eat) {
        let best = null, bd = 1e9
        for (const c of gs.civilians) {
            if (c.eaten) continue
            const d = Math.abs(c.x - p.x)
            if (d < 95 && d < bd) { best = c; bd = d }
        }
        if (best) { eatCivilian(gs, best); p.eatT = EAT_T }
    }

    // ---- civilians ----
    // Panic runs AWAY from the threat (#6336): within earshot the crowd flees
    // the monster — away, not into its mouth. The boulevard-edge clamp below
    // corners the fleeing, so a meal is a chase and a catch, never a gift.
    for (const c of gs.civilians) {
        if (c.corpse) continue
        c.wob += 1 / 60
        const dir = Math.sign(c.x - p.x) || 1
        c.vx = Math.abs(p.x - c.x) < 420 ? dir * 55 / 60 : Math.sin(c.wob * 0.7) * 22 / 60
        c.x += c.vx
        c.x = Math.max(50, Math.min(gs.cityLen - 50, c.x))
    }

    // ---- the stomp: the giant's feet are a weapon ----
    // A boot landing on the street flattens whatever is under it, and simply
    // walking over traffic crushes cars and civilians too. Tanks are too heavy
    // to flatten underfoot — they take a stomp ONLY on the landing edge
    // (STOMP_DMG per boot, never a walk-over), and below they hold their
    // ground at STOMP_RANGE instead of driving through the monster. The EAT
    // above already ran, so a meal at point-blank wins the race.
    if (!p.climb && p.onGround && p.y >= GROUND - 8) {
        for (const c of gs.cars) {
            if (c.dead) continue
            if (Math.abs(c.x - p.x) < STOMP_CAR_X) {
                c.dead = true
                gs.events.push({ t: 'boom', x: c.x, y: c.y - 25, s: 0.8 })
                addScore(gs, 300, c.x, c.y - 70)
                gs.events.push({ t: 'stomp', x: c.x, y: GROUND })
            }
        }
        for (const c of gs.civilians) {
            if (c.corpse || c.eaten) continue
            if (Math.abs(c.x - p.x) < STOMP_CIV_X) {
                killCivilian(gs, c, true)
                gs.events.push({ t: 'stomp', x: c.x, y: GROUND })
            }
        }
        if (streetLanding) {
            for (const t of gs.tanks) {
                if (t.dead) continue
                if (Math.abs(t.x - p.x) < STOMP_TANK_X) {
                    t.hp -= STOMP_DMG
                    gs.events.push({ t: 'stomp', x: t.x, y: GROUND })
                    if (t.hp <= 0) { t.dead = true; gs.events.push({ t: 'boom', x: t.x, y: t.y - 40, s: 1.1 }); addScore(gs, 400, t.x, t.y - 90) }
                }
            }
        }
    }

    // ---- the military ----
    for (const t of gs.tanks) {
        const dir = Math.sign(p.x - t.x) || 1
        const dist = Math.abs(p.x - t.x)
        // stand-off: the tank holds STOMP_RANGE off the giant and guns it from
        // there — it never drives through the monster to reach the far side.
        t.vx = dist < 620 && dist > STOMP_RANGE ? dir * 42 / 60 : 0
        t.x += t.vx
        t.reload--
        if (t.reload <= 0 && dist < 780) {
            t.reload = rnd(gs, 2.2, 3.4) * 60
            fireBullet(gs, t.x, t.y - 46, p.x + rnd(gs, -30, 30), p.y - 50, 430, '#ff8a5c')
            gs.events.push({ t: 'shoot' })
        }
    }
    for (const c of gs.cars) {
        c.x += c.vx
        if (c.x < 60) { c.x = 60; c.vx = Math.abs(c.vx) }
        if (c.x > gs.cityLen - 60) { c.x = gs.cityLen - 60; c.vx = -Math.abs(c.vx) }
        c.reload--
        const dist = Math.abs(c.x - p.x)
        if (c.reload <= 0 && dist < 520 && Math.abs(c.y - p.y) < 140) {
            c.reload = rnd(gs, 1.8, 3) * 60
            fireBullet(gs, c.x, c.y - 30, p.x, p.y - 50, 520, '#ffd166')
            gs.events.push({ t: 'shoot' })
        }
    }
    for (const h of gs.helicopters) {
        h.x += h.vx
        h.wob += 1 / 60
        if (h.x < 100) h.vx = Math.abs(h.vx)
        if (h.x > gs.cityLen - 100) h.vx = -Math.abs(h.vx)
        h.reload--
        const dist = Math.abs(h.x - p.x)
        // the hunter sinks (#6362): loft → dive → strafe-and-fire → climb.
        // No new rng draws on the ticks — the determinism law (#494) holds.
        if (h.mode === 'loft') {
            if (h.reload <= 0 && dist < 640) h.mode = 'dive'
        } else if (h.mode === 'dive') {
            h.y += HELI_VY
            if (h.y >= STRAFE_Y) { h.y = STRAFE_Y; h.mode = 'strafe'; h.strafeT = STRAFE_T }
        } else if (h.mode === 'strafe') {
            if (h.reload <= 0 && dist < 640) {
                h.reload = rnd(gs, 1.5, 2.8) * 60
                fireBullet(gs, h.x, h.y + 30, p.x, p.y - 40, 380, '#ff6b8a')
                gs.events.push({ t: 'shoot' })
            }
            h.strafeT--
            if (h.strafeT <= 0) h.mode = 'climb'
        } else {
            h.y -= HELI_VY
            if (h.y <= h.loftY) { h.y = h.loftY; h.mode = 'loft' }
        }
    }
    for (const b of gs.bullets) {
        b.x += b.vx; b.y += b.vy; b.life--
        if (b.y >= GROUND - 4 || b.life <= 0) { b.dead = true; continue }
        // facades eat shells (#6326): a standing tower stops enemy fire, so the
        // boulevard has cover and every hit the giant eats has a visible path.
        const cover = buildingAt(gs, b.x, b.y)
        if (cover >= 0 && cover !== b.inB) {
            b.dead = true
            gs.events.push({ t: 'clink', x: b.x, y: b.y })
            continue
        }
        if (Math.abs(b.x - p.x) < 34 && b.y > p.y - 96 && b.y < p.y - 4) { b.dead = true; damagePlayer(gs, BULLET_DMG) }
    }
    gs.bullets = gs.bullets.filter((b) => !b.dead)
    gs.civilians = gs.civilians.filter((c) => !c.eaten)
    gs.tanks = gs.tanks.filter((t) => !t.dead)
    gs.cars = gs.cars.filter((c) => !c.dead)
    gs.helicopters = gs.helicopters.filter((h) => !h.dead)

    // ---- hurled cars: arcs of stolen metal ----
    // The flight crushes whatever it meets first — a civilian, a tank, a
    // gunship, a facade — and the street takes the rest in a blast that
    // flattens nearby traffic. One projectile, one victim, one arc.
    for (let i = gs.projectiles.length - 1; i >= 0; i--) {
        const pr = gs.projectiles[i]
        pr.vy += HURL_G
        pr.x += pr.vx
        pr.y += pr.vy
        pr.t++
        // the tumble integrates through the whole flight, and every third tick
        // the arc marks itself so the shell can shed trim off the stolen metal
        pr.rot += pr.vr
        if (pr.t % 3 === 0) gs.events.push({ t: 'trail', x: pr.x, y: pr.y, vx: pr.vx, vy: pr.vy })
        let dead = pr.t > 300 || pr.x < 20 || pr.x > gs.cityLen - 20
        for (const c of gs.civilians) {
            if (c.corpse || c.eaten) continue
            if (Math.abs(c.x - pr.x) < 36 && Math.abs(c.y - 34 - pr.y) < 54) { killCivilian(gs, c, true); dead = true; break }
        }
        if (!dead) for (const t of gs.tanks) {
            if (t.dead) continue
            if (Math.abs(t.x - pr.x) < 46 && pr.y > GROUND - 100) {
                t.hp -= 2
                gs.events.push({ t: 'boom', x: pr.x, y: GROUND - 50, s: 0.9 })
                if (t.hp <= 0) { t.dead = true; gs.events.push({ t: 'boom', x: t.x, y: t.y - 40, s: 1.1 }); addScore(gs, 400, t.x, t.y - 90) }
                dead = true
                break
            }
        }
        if (!dead) for (const h of gs.helicopters) {
            if (h.dead) continue
            if (Math.abs(h.x - pr.x) < 48 && Math.abs(h.y - pr.y) < 46) {
                h.hp -= 2
                if (h.hp <= 0) { h.dead = true; gs.events.push({ t: 'boom', x: h.x, y: h.y + 20, s: 1.2 }); addScore(gs, 500, h.x, h.y) }
                dead = true
                break
            }
        }
        // no facade rule here: the haul was in the giant's hands — foreground
        // plane, in front of the towers — and the throw keeps that plane. The
        // facades eat the military's shells (#6326), not the giant's haul.
        if (!dead && pr.y >= GROUND - 12) {
            gs.events.push({ t: 'boom', x: pr.x, y: GROUND - 16, s: 1 })
            for (const c of gs.cars) {
                if (c.dead) continue
                if (Math.abs(c.x - pr.x) < 110) {
                    c.hp -= 2
                    if (c.hp <= 0) { c.dead = true; gs.events.push({ t: 'boom', x: c.x, y: c.y - 25, s: 0.8 }); addScore(gs, 300, c.x, c.y - 70) }
                }
            }
            dead = true
        }
        if (dead) gs.projectiles.splice(i, 1)
    }

    if (gs.end) return   // the last hit was the last life

    // ---- building collapse animation ----
    for (const b of gs.buildings) {
        if (!b.crumbling) continue
        b.crumbling += 1 / CRUMBLE_T
        const prog = Math.min(1, b.crumbling)
        b.crumblingTop = GROUND - b.h * (1 - prog)
        if (prog >= 1) {
            b.crumbling = 0
            b.alive = false
            gs.rubbles.push({ x: b.x, w: b.w, h: rnd(gs, 20, 40) })
            gs.events.push({ t: 'landed', x: b.x + b.w / 2 })
        }
    }

    // ---- city clear ----
    const remaining = gs.buildings.filter((b) => b.alive || b.crumbling).length
    if (remaining === 0 && gs.state === 'play' && !gs.end) {
        gs.state = 'clear'
        gs.clearT = CLEAR_T
        addScore(gs, 1000, p.x, p.y - 140)
        gs.events.push({ t: 'clear', day: gs.day, city: cityName(gs.cityIndex) })
    }

    // ---- camera ----
    const camTarget = Math.max(0, Math.min(gs.cityLen - W, p.x - W * 0.42 + p.facing * 60))
    gs.camX += (camTarget - gs.camX) * Math.min(1, 5 / 60)
}

export function buildingsLeft(gs) {
    return gs.buildings.filter((b) => b.alive || b.crumbling).length
}

// --------------------------------------------------------- state hash ----
const q = (v) => Math.round(v * 8)
export function stateHash(gs) {
    const p = gs.player
    const rows = [
        'st', gs.seed, gs.tick, gs.day, gs.cityIndex, gs.score, gs.lives,
        gs.won ? 1 : 0, gs.end || '-', gs.state, q(gs.combo),
        q(p.x), q(p.y), q(p.vx), q(p.vy), p.facing, p.hp | 0,
        p.attackT, p.eatT, p.stunT, p.invuln, p.onGround ? 1 : 0,
        p.climb ? 1 : 0, p.climbSide, p.reverting ? 1 : 0, p.revertPhase || '-',
        q(gs.camX), q(gs.cityLen),
    ]
    for (const b of gs.buildings) rows.push(q(b.x), q(b.h), b.alive ? 1 : 0, b.hp, b.crumbling ? q(b.crumbling) : 0, b.wins.filter((w) => w.shattered).length)
    for (const c of gs.civilians) rows.push(q(c.x), c.corpse ? 1 : 0)
    for (const t of gs.tanks) rows.push(q(t.x), t.hp)
    for (const c of gs.cars) rows.push(q(c.x), c.hp)
    for (const h of gs.helicopters) rows.push(q(h.x), q(h.y), h.hp)
    for (const b of gs.bullets) rows.push(q(b.x), q(b.y))
    rows.push(p.held ? q(p.held.x) : -9999)
    for (const pr of gs.projectiles) rows.push(q(pr.x), q(pr.y), q(pr.vx), q(pr.vy))
    let h = 0x811c9dc5
    for (const v of rows) {
        const s = String(v)
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
    }
    return h >>> 0
}
