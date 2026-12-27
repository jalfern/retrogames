// IRON RING shared fighting core (#1095). One engine, many fighters: the state
// machine, frame data resolution, hitboxes/hurtboxes, motion-input parser,
// round flow, projectiles and the tiered CPU live here so any 1v1 fighter
// (IRON RING now, the Mortal-Kombat-style title #1096 next) plugs in its roster
// as data and never re-implements the rules.
//
// #1096 options (VIPER PIT), all default-off so IRON RING's sims are
// bit-identical: `guardButton` (blocking needs the dedicated pad.bk verb,
// back-walking never blocks) and move-level `finisher`/`finishAt` (a signature
// finishing move that ends the round outright — in style — when it drops an
// already-wounded opponent). #1106 adds `juggle`: launched victims hang in a
// pocket instead of flinging away, exactly ONE aerial follow-up connects per
// launch, and the juggle lock clears when the victim's back touches the floor.
// #2334 adds `props`: seeded destructible crates/barrels in the pit — attack
// boxes and projectiles smash them, and some breaks drop a collectable meter
// orb. Off by default, like every option here.
//
// Determinism law (#494/#495): createMatch(seed) + identical pad streams ⇒
// identical matchHash every tick. Every random the SIM consumes comes from the
// seed; renderer juice (particles, shake) may use Math.random, this file may
// not. Pure Node: no DOM, no timers — step() advances exactly one tick.
//
// Units: metres, +x = right, +y = up, floor y=0, facing ±1 (1 = facing right).

export const FIXED_DT = 1000 / 60
export const WALL = 9
export const GRAV = 0.00435
export const JUMP_VY = 0.098
export const WALK_F = 0.088
export const WALK_B = 0.068
export const BODY_HALF = 0.42
export const THROW_RANGE = 1.5
export const ROUND_TIME = 99
export const KO_FREEZE = 170
export const INTRO_FREEZE = 150
// Guard crush (#1106, VIPER PIT): a hidden guard gauge drains while a fighter
// blocks; when it empties the guard CRUSHES — a long stun the opponent can
// punish. The gauge regens while not guarding. Off by default (IRON RING
// stays bit-identical); createMatch({ guardCrush: true }) turns it on.
export const GUARD_MAX = 100
export const CRUSH_FRAMES = 46
export const CRUSH_CHIP = 7
export const GUARD_REGEN = 0.35
// Input stun (#1785, the v2 backlog's second stagger): mashing attacks fills a
// hidden meter; at full the fighter is STUNNED — a stagger that cannot attack
// (walking and stand-block still work). Off by default so other consumers stay
// bit-identical; createMatch({ inputStun: true }) turns it on.
export const STUN_MAX = 100
export const STUN_FRAMES = 90
export const STUN_FILL = 12
export const STUN_REGEN = 0.3
// Air-escapable throws (#1785, the v2 backlog's third entry): a throw that
// connects on a CONTROLLABLE airborne victim starts an escape window — any
// attack button in the window breaks the grab (the jump continues); when the
// window closes the throw lands. A helpless (hitair) victim still eats it.
// Off by default; createMatch({ airThrow: true }) turns it on.
export const AIR_GRAB_FRAMES = 10
// Destructible props + meter orbs (#2334, VIPER PIT): the pit furniture goes
// LIVE — seeded crates and barrels stand at the fight's edges; any active
// attack box or projectile that overlaps one damages it (heavy = 2 dmg,
// light = 1 — crates take two lights or one heavy, barrels pop at once).
// A break can drop a meter orb (crates hold loot more often than barrels,
// the 1992 arcade rule) that either fighter collects by touch for ORB_METER
// meter. Off by default so IRON RING stays bit-identical; createMatch
// ({ props: true }) turns it on. Prop/orb state folds into matchHash when
// on — both seats agree, and replays verify against the sim.
export const ORB_METER = 20
export const ORB_TTL = 420

// ---- rng (mulberry32 — the repo's seeded stream) ------------------------------
export function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

// ---- default frame data ---------------------------------------------------------
// box: [x0, y0, x1, y1] relative to the fighter, x forward-positive.
// low = must be crouch-blocked; overhead = cannot be crouch-blocked.
export const BASE_MOVES = {
    lp: { type: 'punch', startup: 4, active: 3, recovery: 7, dmg: 4, hitstun: 13, blockstun: 8, push: 0.05, box: [0.55, 1.15, 1.55, 1.55], cancel: ['hp', 'lk', 'hk', 'sp', 'super'] },
    hp: { type: 'punch', startup: 8, active: 4, recovery: 15, dmg: 9, hitstun: 19, blockstun: 11, push: 0.12, box: [0.6, 1.1, 2.0, 1.7], cancel: ['sp', 'super'] },
    lk: { type: 'kick', startup: 5, active: 3, recovery: 9, dmg: 5, hitstun: 14, blockstun: 9, push: 0.06, box: [0.6, 0.75, 1.75, 1.25], cancel: ['hk', 'sp', 'super'] },
    hk: { type: 'kick', startup: 9, active: 4, recovery: 16, dmg: 11, hitstun: 20, blockstun: 12, push: 0.16, launch: 0.05, box: [0.6, 0.6, 2.3, 1.3], cancel: ['sp', 'super'] },
    clp: { type: 'punch', startup: 4, active: 3, recovery: 8, dmg: 4, hitstun: 13, blockstun: 8, push: 0.05, box: [0.5, 0.7, 1.45, 1.1], cancel: ['chp', 'clk', 'chk', 'sp', 'super'] },
    chp: { type: 'punch', startup: 8, active: 4, recovery: 16, dmg: 9, hitstun: 19, blockstun: 11, push: 0.12, box: [0.5, 0.65, 1.9, 1.25], cancel: ['sp', 'super'] },
    clk: { type: 'kick', startup: 5, active: 3, recovery: 9, dmg: 5, hitstun: 14, blockstun: 9, push: 0.05, low: true, box: [0.5, 0.05, 1.6, 0.55], cancel: ['chk', 'sp', 'super'] },
    chk: { type: 'kick', startup: 9, active: 5, recovery: 18, dmg: 10, hitstun: 18, blockstun: 11, push: 0.1, low: true, box: [0.5, 0.02, 2.2, 0.6], cancel: ['sp', 'super'] },
    al: { type: 'kick', startup: 5, active: 6, recovery: 6, dmg: 7, hitstun: 16, blockstun: 10, push: 0.08, overhead: true, box: [0.35, 0.5, 1.7, 1.5] },
    throw: { type: 'throw', startup: 3, active: 2, recovery: 20, dmg: 12, hitstun: 30, push: 0.14, launch: 0.09, box: [0.4, 0.6, 1.45, 1.8] },
}

export function fighterMoves(def) {
    const mv = {}
    for (const k of Object.keys(BASE_MOVES)) mv[k] = { ...BASE_MOVES[k], ...(def.reach ? { reachMul: def.reach } : {}) }
    for (const k of Object.keys(def.moves || {})) mv[k] = { ...def.moves[k] }
    return mv
}

// ---- fighter --------------------------------------------------------------------
function createFighter(def, side) {
    return {
        def, side,
        x: side === 0 ? -2.6 : 2.6, y: 0, vx: 0, vy: 0,
        facing: side === 0 ? 1 : -1,
        hp: def.hp || 100, meter: 0, guard: GUARD_MAX, stunMeter: 0,
        st: 'idle', sf: 0, move: null, phase: '', hitOnce: {},
        blockHeld: false, crouchBlock: false,
        buf: [], press: null, btnBuf: null,
        charge: 0,
        combo: 0, comboTimer: 0,
        juggled: 0,
        wins: 0,
        cpuScript: [], cpuCool: 0, cpuSeenAtk: -999,
        lastAnim: 'idle', animT: 0,
    }
}

export function createMatch(cfg) {
    const { seed, p1, p2, rounds = 2, time = ROUND_TIME } = cfg
    const m = {
        seed: seed >>> 0, rounds, maxRounds: 2 * rounds + 1,
        guardButton: !!cfg.guardButton,
        juggle: !!cfg.juggle,
        guardCrush: !!cfg.guardCrush,
        perfectCall: !!cfg.perfectCall,
        inputStun: !!cfg.inputStun,
        airThrow: !!cfg.airThrow,
        propsOn: !!cfg.props,
        rng: mulberry32((seed >>> 0) ^ 0x1234abc9),
        tick: 0, phase: 'intro', phaseT: INTRO_FREEZE,
        timer: time * 60, hitstop: 0, round: 1,
        banner: 'ROUND 1', bannerT: INTRO_FREEZE,
        fx: [],
        fighters: [createFighter(p1, 0), createFighter(p2, 1)],
        projectiles: [],
        props: [],
        orbs: [],
        winner: null,
        events: [],
    }
    spawnProps(m)
    return m
}

export function resetRound(m) {
    for (const f of m.fighters) {
        f.x = f.side === 0 ? -2.6 : 2.6
        f.y = 0; f.vx = 0; f.vy = 0
        f.facing = f.side === 0 ? 1 : -1
        f.hp = f.def.hp || 100
        f.st = 'idle'; f.sf = 0; f.move = null; f.phase = ''; f.hitOnce = {}
        f.buf = []; f.press = null; f.btnBuf = null; f.charge = 0
        f.combo = 0; f.comboTimer = 0
        f.juggled = 0
        f.guard = GUARD_MAX
        f.stunMeter = 0
        f.cpuScript = []; f.cpuCool = 40
    }
    m.projectiles = []
    spawnProps(m)
    m.timer = ROUND_TIME * 60
    m.phase = 'intro'; m.phaseT = INTRO_FREEZE
    m.banner = `ROUND ${m.round}`; m.bannerT = INTRO_FREEZE
    m.hitstop = 0
}

// ---- destructible props + pickups (#2334, VIPER PIT) ---------------------------
// Positions ride a seeded template on a DEDICATED rng stream (seed ^ salt ^
// round) — the layout is reproducible from the seed alone and never consumes
// m.rng, so CPU rolls are untouched. Fighters stand at ±2.6, so the slots
// hug the pit edges; a fifth slot sometimes drops between them like the
// barrels of the 1992 arcade.
function spawnProps(m) {
    if (!m.propsOn) { m.props = []; m.orbs = []; return }
    const r = mulberry32((m.seed ^ 0xb105f00d ^ (m.round * 7919)) >>> 0)
    const slots = [-5.8, -4.2, 4.2, 5.8]
    if (r() < 0.7) slots.push(-1.4 + r() * 2.8)
    m.props = slots.map((sx, i) => {
        const barrel = r() < 0.55
        return {
            id: i, kind: barrel ? 'barrel' : 'crate',
            x: sx + (r() - 0.5) * 0.6, w: barrel ? 0.75 : 0.95, h: barrel ? 1.0 : 0.9,
            hp: barrel ? 1 : 2, broken: false, brokeT: -1,
            orb: r() < (barrel ? 0.35 : 0.6),
        }
    })
    m.orbs = []
}

function propBox(p) {
    // the smash zone rides a hand's width above the rim so punches as well as
    // kicks land on the furniture (chest-high boxes would sail over a barrel)
    return { x0: p.x - p.w / 2, x1: p.x + p.w / 2, y0: 0, y1: p.h + 0.35 }
}

function hurtProp(m, p, dmg, bySide) {
    p.hp -= dmg
    if (p.hp > 0) return false
    p.broken = true; p.brokeT = m.tick
    m.events.push({ t: m.tick, kind: 'propbreak', by: bySide, id: p.id, prop: p.kind, x: +p.x.toFixed(2) })
    if (p.orb) {
        m.orbs.push({ id: `o${p.id}`, x: p.x, y: 0.85, ttl: ORB_TTL })
        m.events.push({ t: m.tick, kind: 'orbdrop', x: +p.x.toFixed(2) })
    }
    return true
}

// an orb is collectable while it floats; a body walking through it banks the
// meter (helpless bodies cannot — down/win/lose do not collect)
function updateOrbs(m) {
    for (const o of m.orbs) {
        o.ttl--
        for (const f of m.fighters) {
            if (f.st === 'down' || f.st === 'win' || f.st === 'lose') continue
            if (overlap({ x0: o.x - 0.3, x1: o.x + 0.3, y0: o.y - 0.3, y1: o.y + 0.3 }, hurtBox(f))) {
                o.ttl = 0
                f.meter = Math.min(100, f.meter + ORB_METER)
                m.events.push({ t: m.tick, kind: 'orbtake', by: f.side, x: +o.x.toFixed(2) })
                break
            }
        }
    }
    m.orbs = m.orbs.filter((o) => o.ttl > 0)
}

// #11930 — harness hook: break one prop through the REAL damage path and
// return what dropped. A point-blank break is collected the same tick by the
// meter rule above (any overlapping body banks the orb — BODY_HALF 0.42 over
// an orb box of ±0.3 means anything within ~0.72 of the prop takes it), so
// this picks the unbroken orb prop FARTHEST from every body: the drop then
// floats long enough to be seen and proven. Returns null when no orb prop
// stands unbroken.
export function forceDropLoot(m, bySide = 0) {
    if (!m.propsOn) return null
    let best = null
    let bestD = -1
    for (const p of m.props) {
        if (p.broken || !p.orb) continue
        const d = Math.min(...m.fighters.map((f) => Math.abs(f.x - p.x)))
        if (d > bestD) { bestD = d; best = p }
    }
    if (!best) return null
    hurtProp(m, best, 99, bySide)
    return { id: best.id, x: best.x, dist: +bestD.toFixed(2) }
}

// ---- motion inputs ---------------------------------------------------------------
// Tokens are facing-relative so both sides read the same motions.
function dirToken(pad, facing) {
    const f = facing === 1 ? pad.right : pad.left
    const b = facing === 1 ? pad.left : pad.right
    const u = !!pad.up, d = !!pad.down
    if (u && f) return 'uf'
    if (u && b) return 'ub'
    if (d && f) return 'df'
    if (d && b) return 'db'
    if (f) return 'f'
    if (b) return 'b'
    if (d) return 'd'
    if (u) return 'u'
    return 'n'
}

// subsequence match over the direction history: pattern tokens must appear in
// order, each within gap of the previous, whole thing inside the window.
// #11731 gap 3: window 16/gap 9 gave ~0.27 s first-direction-to-button and a
// genre-speed roll (150 ms per direction) whiffed on the boundary; 24/12 gives
// ~0.4 s and a full 150 ms beat of slack between tokens. Shared core — both
// fighting titles gated with the change (ironringcheck + viperpitcheck).
function matchMotion(hist, pattern, window = 24, gap = 12) {
    if (!hist.length) return false
    const now = hist[hist.length - 1].t
    let i = 0
    let last = -9999
    const set = (tok) => (tok === 'u' ? ['u', 'uf', 'ub'] : tok === 'd' ? ['d', 'df', 'db'] : tok === 'f' ? ['f', 'df', 'uf'] : tok === 'b' ? ['b', 'db', 'ub'] : [tok])
    for (const e of h_iter(hist)) {
        if (i >= pattern.length) break
        if (now - e.t > window) continue
        if (set(pattern[i]).includes(e.dir) && (i === 0 || e.t - last <= gap)) { i++; last = e.t }
    }
    return i >= pattern.length
}
function h_iter(hist) { return hist }

const MOTION = {
    qcf: ['d', 'f'],
    dp: ['f', 'd', 'u'],
    rdp: ['b', 'd', 'u'],
    qcb: ['d', 'b'],
    qcbf: ['d', 'b', 'd', 'f'],
}

function pushHistory(f, pad) {
    f.hf = (f.hf || 0) + 1
    const dir = dirToken(pad, f.facing)
    const top = f.buf[f.buf.length - 1]
    if (!top || top.dir !== dir) f.buf.push({ dir, t: f.hf })
    else top.t = f.hf
    if (f.buf.length > 24) f.buf.splice(0, f.buf.length - 24)
}

// ---- move start ------------------------------------------------------------------
function startMove(m, f, key) {
    f.st = 'attack'; f.sf = 0; f.move = key; f.phase = 'startup'; f.hitOnce = {}; f.cancelGate = false; f.btnBuf = null
    // juice-only event: every attack start gives the shell a same-frame reaction
    // (SFX + fx). Never hashed, never counted — pure feedback noise.
    if (key !== 'throw') m.events.push({ t: m.tick, kind: 'whiff', by: f.side, mv: key })
}

function tryStartSpecial(f, strength) {
    const sp = f.def.specials || {}
    const hist = f.buf
    const fire = (name) => {
        if (name === 'charge') f.charge = 0
        if (f.meter >= 100 && sp[name].super) { f.meter = 0; return `${name}_S` }
        if (f.meter >= 50 && sp[name].ex) { f.meter -= 50; return `${name}x` }
        return name
    }
    // finisher (VIPER PIT): ↓←↓→ at a full bar — checked first so its `d,f`
    // tail can't be stolen by the plain qcf parse below.
    if (sp.qcbf && f.meter >= 100 && matchMotion(hist, MOTION.qcbf, 26, 10)) { f.meter = 0; return 'qcbf' }
    if (sp.qcb && matchMotion(hist, MOTION.qcb)) return fire('qcb') // after qcbf so the finisher's d,b prefix isn't stolen
    if (sp.rdp && strength !== 'k' && matchMotion(hist, MOTION.rdp)) return fire('rdp')
    if (sp.dp && strength !== 'k' && matchMotion(hist, MOTION.dp)) return fire('dp')
    if (sp.qcf && matchMotion(hist, MOTION.qcf)) return fire('qcf')
    if (sp.charge && f.charge >= 40 && strength !== 'k') return fire('charge')
    return null
}

// ---- attack intent from a pad ------------------------------------------------------
const BTN_NORMAL = { lp: 'lp', hp: 'hp', lk: 'lk', hk: 'hk' }
const BTN_CROUCH = { lp: 'clp', hp: 'chp', lk: 'clk', hk: 'chk' }
const BTN_ORDER = ['lp', 'lk', 'hp', 'hk']

function attackIntent(pad, prevPad) {
    for (const k of BTN_ORDER) {
        if (pad[k] && !(prevPad && prevPad[k])) return k
    }
    return null
}

// #1734 item 2 (cancel chains): hitstop used to discard the whole input
// pipeline — and a chain's next motion is exactly what players press during
// the freeze on contact. Presses taken mid-freeze are banked for PRESS_BUF
// sim-ticks and delivered by pressKey() once the freeze ends; direction
// history keeps recording through hitstop (senseInputs), so the motion parser
// reads buffered inputs exactly like a human's.
const PRESS_BUF = 10
function pressKey(f, pad) {
    const now = attackIntent(pad, f.padPrev)
    if (now) return now
    if (f.btnBuf && f.hf - f.btnBuf.t <= PRESS_BUF) return f.btnBuf.key
    return null
}

// how many attack buttons went down this tick (input-stun fills per press —
// a mash, not a held button, is the offense)
function countPresses(pad, prev) {
    let n = 0
    for (const k of BTN_ORDER) if (pad[k] && !(prev && prev[k])) n++
    return n
}

// ---- per-fighter update -------------------------------------------------------------
function updateFighter(m, f, opp, pad) {
    const mv = f.def.moves
    const dir = dirToken(pad, f.facing)
    const fwd = dir === 'f' || dir === 'df' || dir === 'uf'
    const back = dir === 'b' || dir === 'db' || dir === 'ub'
    // a stunned fighter still stands the guard (holding back blocks)
    const groundedIdle = f.y === 0 && (f.st === 'idle' || f.st === 'crouch' || f.st === 'blockstun' || f.st === 'stunned')
    if (m.guardButton) {
        f.blockHeld = !!pad.bk && groundedIdle
        f.crouchBlock = f.blockHeld && (pad.down || dir === 'd' || dir === 'db')
    } else {
        f.blockHeld = back && groundedIdle
        f.crouchBlock = f.blockHeld && (pad.down || dir === 'db' || dir === 'd')
    }

    if (f.charge >= 45) f.charge = 45
    else if (back) f.charge++
    else if (dir === 'n') f.charge = Math.max(0, f.charge - 1)

    f.sf++
    switch (f.st) {
        case 'idle':
        case 'crouch': {
            const wantCrouch = (pad.down || dir === 'd') && f.y === 0
            f.st = wantCrouch ? 'crouch' : 'idle'
            if (f.y === 0) {
                const wm = f.def.walkMul || 1
                if (fwd) f.vx = WALK_F * wm * f.facing
                else if (back) f.vx = -WALK_B * wm * f.facing
                else f.vx = 0
            }
            if (pad.up && f.y === 0) { f.vy = JUMP_VY * (f.def.jumpMul || 1); f.st = 'jump'; f.sf = 0; f.vx = fwd ? WALK_F * 0.9 * f.facing : back ? -WALK_B * 0.9 * f.facing : 0 }
            const btn = pressKey(f, pad)
            if (btn) {
                const strength = btn === 'hp' || btn === 'hk' ? 'p' : btn === 'lk' ? 'k' : 'p'
                const sp = tryStartSpecial(f, f.def.specials && (btn === 'hp' || btn === 'lp') ? 'p' : strength)
                const close = Math.abs(opp.x - f.x) < THROW_RANGE && f.y === 0 && opp.st !== 'down' && opp.st !== 'getup'
                const throwBtn = (btn === 'hp' || btn === 'hk') && fwd && mv.throw
                if (sp && mv[sp]) startMove(m, f, sp)
                else if (throwBtn && close) startMove(m, f, 'throw')
                else {
                    const key = f.st === 'crouch' && BTN_CROUCH[btn] ? BTN_CROUCH[btn] : BTN_NORMAL[btn]
                    if (mv[key]) startMove(m, f, key)
                }
            }
            break
        }
        case 'jump': {
            if (f.y <= 0 && f.vy <= 0) { f.y = 0; f.vy = 0; f.st = 'idle'; f.sf = 0 }
            const btn = pressKey(f, pad)
            if (btn && mv.al) startMove(m, f, 'al')
            break
        }
        case 'attack': {
            const move = mv[f.move]
            if (!move) { f.st = 'idle'; f.sf = 0; break }
            if (f.phase === 'startup' && f.sf >= move.startup) { f.phase = 'active'; f.sf = 0 }
            else if (f.phase === 'active' && f.sf >= move.active) { f.phase = 'recovery'; f.sf = 0 }
            else if (f.phase === 'recovery' && f.sf >= move.recovery) { f.st = f.y > 0 ? 'jump' : 'idle'; f.sf = 0; f.move = null }
            if (f.y === 0) f.vx *= 0.7
            // travel: a committed rush drives forward through startup+active so
            // multi-hit moves keep contact with the victim (#1699)
            if (move.travel && (f.phase === 'startup' || f.phase === 'active')) f.vx = move.travel * f.facing
            if (f.move && f.move.startsWith('rdp') && f.phase === 'startup' && f.sf === move.startup - 1) { f.vy = 0.105 }
            if (f.move && f.move === 'qcf_S' && f.phase === 'startup') f.vx = 0.05 * f.facing
            // cancels: a landed/blocked hit opens the gate for a stronger move
            if (f.cancelGate && f.sf >= 1) {
                const btn = pressKey(f, pad)
                if (btn) {
                    const sp = tryStartSpecial(f, btn === 'hp' || btn === 'lp' ? 'p' : 'k')
                    const next = sp && mv[sp] ? sp : (BTN_NORMAL[btn] && (move.cancel || []).includes(BTN_NORMAL[btn]) ? BTN_NORMAL[btn] : null)
                    if (next && next !== f.move) startMove(m, f, next)
                }
            }
            break
        }
        case 'blockstun': {
            f.vx = 0
            if (f.sf >= f.stun) { f.st = (pad.down || dir === 'd') && f.y === 0 ? 'crouch' : 'idle'; f.sf = 0 }
            break
        }
        case 'crush': {
            // guard crushed — a long helplessness the opponent can punish; the
            // guard resets full when it wears off.
            f.vx = 0
            if (f.sf >= f.stun) { f.st = (pad.down || dir === 'd') && f.y === 0 ? 'crouch' : 'idle'; f.sf = 0; if (m.guardCrush) f.guard = GUARD_MAX }
            break
        }
        case 'stunned': {
            // input-stun stagger: the mashing was the offense — attacks and
            // jumps are dead, but the feet still walk and hold-back still
            // blocks. The meter resets full-when-free when it wears off.
            if (f.y === 0) {
                const wm = f.def.walkMul || 1
                if (fwd) f.vx = WALK_F * wm * f.facing
                else if (back) f.vx = -WALK_B * wm * f.facing
                else f.vx = 0
            }
            if (f.sf >= f.stun) { f.st = 'idle'; f.sf = 0; f.stunMeter = 0 }
            break
        }
        case 'hitstun': {
            if (f.y > 0) { f.vx *= 0.985 } else f.vx *= 0.8
            if (f.sf >= f.stun) {
                if (f.y > 0) { f.st = 'hitair'; f.sf = 0 }
                else { f.st = 'idle'; f.sf = 0 }
            }
            break
        }
        case 'hitair': {
            if (m.juggle) f.vx *= 0.8
            if (f.y <= 0 && f.vy <= 0) { f.y = 0; f.vy = 0; f.st = 'down'; f.sf = 0; f.juggled = 0 }
            break
        }
        case 'airthrow': {
            // air-grab window: held in the air while the grab decides — any
            // attack button breaks the grab and keeps the jump; when the
            // window closes the throw lands through resolveHit.
            f.vx = 0
            const esc = pressKey(f, pad)
            if (esc) {
                f.st = 'jump'; f.sf = 0
                m.events.push({ t: m.tick, kind: 'airescape', by: f.side })
            } else if (f.sf >= f.stun) {
                const tvm = opp.def && opp.def.moves ? opp.def.moves.throw : null
                if (tvm) resolveHit(m, opp, f, tvm, opp.side)
                if (f.st === 'airthrow') { f.st = 'jump'; f.sf = 0 } // whiffed (juggle lock) — land free
            }
            break
        }
        case 'down': {
            f.vx = 0
            if (f.hp <= 0) break
            if (f.sf >= 46) { f.st = 'getup'; f.sf = 0 }
            break
        }
        case 'getup': {
            f.vx = 0
            if (f.sf >= 22) { f.st = 'idle'; f.sf = 0 }
            break
        }
        case 'win': f.vx = 0; break
        case 'lose': f.vx = 0; break
        default: break
    }

    // physics
    if (f.y > 0 || f.vy > 0) {
        f.vy -= GRAV
        f.y += f.vy
        if (f.y <= 0) {
            f.y = 0; f.vy = 0
            if (f.st === 'jump') { f.st = 'idle'; f.sf = 0 }
            if (f.st === 'attack' && mv[f.move] && mv[f.move].overhead) { f.st = 'idle'; f.sf = 0; f.move = null }
        }
    }
    f.x += f.vx
    f.x = Math.max(-WALL, Math.min(WALL, f.x))

    if (m.guardCrush && f.st !== 'blockstun' && f.st !== 'crush') f.guard = Math.min(GUARD_MAX, f.guard + GUARD_REGEN)

    // input-stun: a full meter on a grounded or committed state STUNS (a
    // helpless victim can't input-stun itself — the trigger waits for a state
    // the fighter controls again). The trigger reads the meter BEFORE this
    // tick's regen, or the regen would cap it at STUN_MAX - STUN_REGEN and the
    // stagger could never fire.
    if (m.inputStun && f.stunMeter >= STUN_MAX && f.st !== 'stunned' &&
        (f.st === 'idle' || f.st === 'crouch' || f.st === 'attack' || f.st === 'blockstun' || f.st === 'jump')) {
        f.st = 'stunned'; f.stun = STUN_FRAMES; f.sf = 0; f.move = null
        m.events.push({ t: m.tick, kind: 'stunned', by: f.side })
    }
    if (m.inputStun && f.st !== 'stunned') f.stunMeter = Math.max(0, f.stunMeter - STUN_REGEN)

    if (f.comboTimer > 0) { f.comboTimer--; if (f.comboTimer === 0) f.combo = 0 }
}

// ---- hitboxes -----------------------------------------------------------------------
export function moveBox(f) {
    const mv = f.def.moves[f.move]
    if (!mv || f.phase !== 'active' || !mv.box) return null
    const mul = mv.reachMul || 1
    const [x0, y0, x1, y1] = mv.box
    const fx = f.facing
    return {
        x0: f.x + (fx === 1 ? x0 * mul : -x1 * mul),
        x1: f.x + (fx === 1 ? x1 * mul : -x0 * mul),
        y0: f.y + y0,
        y1: f.y + y1,
    }
}

export function hurtBox(f) {
    const crouching = f.st === 'crouch' || f.st === 'blockstun' && f.crouchBlock
    const h = crouching ? 1.15 : 1.8
    const lean = f.st === 'down' || f.st === 'getup' ? 0.3 : 0
    return { x0: f.x - BODY_HALF, x1: f.x + BODY_HALF, y0: f.y + lean * 0, y1: f.y + h }
}

function overlap(a, b) {
    return a && b && a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
}

function resolveHit(m, atk, def, move, seq) {
    // multi-hit moves (#1699): `hits` caps what one move may score, `rehit`
    // spaces the hits. Non-final hits push soft so the rush keeps contact;
    // the final hit pushes (and launches) with full force. Absent fields ⇒
    // exactly the old single-hit behavior.
    const maxHits = move.hits || 1
    const lgPrev = atk.hitOnce[seq]
    const finalHit = lgPrev ? lgPrev.n + 1 >= maxHits : true
    const blocked = def.blockHeld && def.y === 0 && move.type !== 'throw' &&
        def.st !== 'down' && def.st !== 'getup' && def.st !== 'hitstun' && def.st !== 'hitair' && def.st !== 'crush' &&
        (!move.low || def.crouchBlock) && (!move.overhead || !def.crouchBlock)
    const raw = move.dmg
    const defStunned = def.st === 'stunned'
    // air-escapable throw: a throw on a JUMPING (controllable, uncommitted)
    // airborne victim is a grab with an escape window, not a guaranteed hit
    // (#1785). A helpless (hitair) or committed (aerial attack) victim eats
    // the throw — and the deferred landing call (def already 'airthrow')
    // falls straight through to the hit path below.
    const airGrab = m.airThrow && move.type === 'throw' && def.y > 0 && def.st === 'jump'
    if (airGrab) {
        def.st = 'airthrow'; def.stun = AIR_GRAB_FRAMES; def.sf = 0; def.vx = 0
        m.events.push({ t: m.tick, kind: 'airgrab', by: atk.side })
    } else if (blocked) {
        def.st = 'blockstun'; def.stun = move.blockstun; def.sf = 0
        def.vx = move.push * (maxHits > 1 && !finalHit ? 0.15 : 0.5) * (def.facing === 1 ? -1 : 1)
        def.meter = Math.min(100, def.meter + raw * 0.35)
        atk.meter = Math.min(100, atk.meter + raw * 0.4)
        if (move.type !== 'throw' && move.dmg >= 9) def.hp = Math.max(1, def.hp - 1)
        if (atk.st === 'attack') { atk.cancelGate = true }
        m.events.push({ t: m.tick, kind: 'block', by: atk.side })
        if (m.guardCrush) {
            def.guard = Math.max(0, def.guard - raw)
            if (def.guard <= 0) {
                def.st = 'crush'; def.stun = CRUSH_FRAMES; def.sf = 0
                def.vx = move.push * 0.6 * (def.facing === 1 ? -1 : 1)
                def.hp = Math.max(1, def.hp - CRUSH_CHIP)
                m.hitstop = Math.max(m.hitstop, 8)
                m.events.push({ t: m.tick, kind: 'crush', by: atk.side, dmg: CRUSH_CHIP })
            }
        }
    } else {
        const airborne = def.y > 0 || def.st === 'hitair'
        if (m.juggle && airborne && def.juggled >= 1) {
            // juggle lock: one aerial follow-up per launch, then the body is
            // brittle — no third hit until the floor resets it.
            return
        }
        const inCombo = def.st === 'hitstun' || def.st === 'hitair'
        atk.combo = inCombo ? atk.combo + 1 : 1
        atk.comboTimer = 60
        def.hp = Math.max(0, def.hp - raw)
        def.st = 'hitstun'; def.stun = move.hitstun; def.sf = 0
        def.vx = move.push * atk.facing * (m.juggle && (airborne || move.launch) ? 0.3 : maxHits > 1 && !finalHit ? 0.3 : 1)
        if (move.launch && finalHit) { def.vy = move.launch; def.y = Math.max(def.y, 0.01) }
        if (m.juggle && airborne) {
            def.juggled++
            def.vy = Math.max(def.vy, 0.06)
        }
        if (!airborne) def.juggled = 0
        atk.meter = Math.min(100, atk.meter + raw * 0.8)
        def.meter = Math.min(100, def.meter + raw * 0.5)
        if (atk.st === 'attack') { atk.cancelGate = true }
        m.hitstop = Math.max(m.hitstop, raw >= 9 ? 7 : 4)
        m.events.push({ t: m.tick, kind: 'hit', by: atk.side, dmg: raw, combo: atk.combo, mv: atk.move })
        if (move.finisher && def.hp <= (move.finishAt || 30)) {
            def.hp = 0
            m.hitstop = Math.max(m.hitstop, 12)
            m.events.push({ t: m.tick, kind: 'finish', by: atk.side })
            koRound(m, atk)
            m.banner = 'FINISH!'
        } else if (def.hp <= 0) koRound(m, atk)
    }
    // any hit (blocked or clean) interrupts an input-stun: the stagger ends
    // and the meter starts over
    if (defStunned) def.stunMeter = 0
    if (atk.st === 'attack') {
        const lg = atk.hitOnce[seq] || (atk.hitOnce[seq] = { n: 0, last: -99 })
        lg.n++; lg.last = m.tick
    }
}

// re-hit gate (#1699): a logged hit no longer hard-blocks the box — the move
// may score again while under `hits` and at least `rehit` match-ticks have
// passed since its last registered hit (hitstop ticks count, so a rattling
// super re-arms right as the freeze clears).
function canHit(lg, mv, tick) {
    if (!lg) return true
    if (lg.n >= (mv.hits || 1)) return false
    return tick - lg.last >= (mv.rehit || 6)
}

function koRound(m, winner) {
    m.phase = 'ko'; m.phaseT = KO_FREEZE
    // #11731 gap 1 (1991 arcade law): a round taken without taking a scratch
    // shouts PERFECT, not K.O. — opt-in per cabinet (createMatch({ perfectCall }))
    // because VIPER PIT already presents PERFECT through its #1106 judge quotes
    // and would double up. The finisher branch in resolveHit still gets its own
    // FINISH! banner right after this returns — it outranks both.
    const flawless = m.perfectCall && winner.hp >= (winner.def.hp || 100)
    m.banner = flawless ? 'PERFECT!' : 'K.O.'; m.bannerT = KO_FREEZE
    winner.wins++
    winner.st = 'win'; winner.sf = 0; winner.move = null; winner.vx = 0
    const loser = m.fighters[winner.side === 0 ? 1 : 0]
    loser.st = 'down'; loser.sf = 0; loser.move = null
}

// forceKO ends a round immediately — a harness/debug seam, not a game mechanic.
export function forceKO(m, winnerIdx) {
    if (m.phase !== 'fight') return m
    const winner = m.fighters[winnerIdx]
    m.fighters[winnerIdx === 0 ? 1 : 0].hp = 0
    koRound(m, winner)
    return m
}

// ---- projectiles --------------------------------------------------------------------
function projectileSpawn(m, f, mv) {
    if (m.projectiles.some((p) => p.owner === f.side && p.kind === mv.name)) return false
    m.projectiles.push({
        owner: f.side, kind: mv.name || 'orb',
        x: f.x + f.facing * 1.1, y: 1.15 + (mv.y || 0),
        vx: (mv.speed || 0.16) * f.facing,
        vy: mv.vy || 0, grav: !!mv.grav,
        dmg: mv.dmg, hitstun: mv.hitstun, blockstun: mv.blockstun || 10,
        push: mv.push || 0.12, ttl: mv.ttl || 150, super: !!mv.super,
    })
    return true
}

function updateProjectiles(m) {
    const dead = []
    for (const p of m.projectiles) {
        p.x += p.vx
        if (p.grav) p.vy -= GRAV * 0.55
        p.y += p.vy
        p.ttl--
        if (p.x < -WALL - 2 || p.x > WALL + 2 || p.ttl <= 0 || (p.grav && p.y < 0.05)) { dead.push(p); continue }
        const def = m.fighters[p.owner === 0 ? 1 : 0]
        const pb = { x0: p.x - 0.35, x1: p.x + 0.35, y0: p.y - 0.3, y1: p.y + 0.3 }
        // #2334: a fireball smashes into the furniture before it reaches the
        // fighter behind it — the prop eats the projectile (1992 arcade law).
        if (m.propsOn) {
            let smashed = false
            for (const pr of m.props) {
                if (pr.broken) continue
                if (overlap(pb, propBox(pr))) {
                    hurtProp(m, pr, p.dmg >= 9 ? 2 : 1, p.owner)
                    smashed = true
                    break
                }
            }
            if (smashed) { dead.push(p); continue }
        }
        if (overlap(pb, hurtBox(def)) && def.st !== 'down' && def.st !== 'getup') {
            const mv = { dmg: p.dmg, hitstun: p.hitstun, blockstun: p.blockstun, push: p.push, type: 'special', low: false }
            resolveHit(m, m.fighters[p.owner], def, mv, 'proj')
            dead.push(p)
        }
    }
    m.projectiles = m.projectiles.filter((p) => !dead.includes(p))
}

// ---- CPU ----------------------------------------------------------------------------
// A tiered opponent that emits PAD FRAMES, not intentions — its scripts drive the
// same motion-input parser a human uses, so specials/throws are earned, never cheated.
const CPU_TIER = { easy: 0.32, normal: 0.55, hard: 0.72, brutal: 0.86, insane: 1 }

function cpuDecide(m, f, opp) {
    const tier = CPU_TIER[f.def.cpu] || 0.55
    const style = f.def.cpuStyle || {}
    const r = m.rng()
    const dist = Math.abs(opp.x - f.x)
    const toward = opp.x > f.x ? 'right' : 'left'
    const away = toward === 'right' ? 'left' : 'right'
    const sp = f.def.specials || {}
    const qcfKey = sp.qcf ? 'qcf' : null

    // threatened by an incoming projectile?
    const inc = m.projectiles.find((p) => p.owner !== f.side && Math.abs(p.x - f.x) < 3.4 && Math.sign(p.vx) === Math.sign(f.x - p.x))
    if (inc) {
        if (r < tier * 0.7) return [{ [away]: true, down: true, bk: true }, { [away]: true, down: true, bk: true }, { [away]: true, down: true, bk: true }, { [away]: true, down: true, bk: true }]
        if (r < tier * 0.85) return [{ up: true }]
    }
    // punish jump-ins from below
    if (opp.st === 'jump' && dist < 2.2 && r < tier * 0.5 && f.def.moves.dp && sp.dp) {
        return scriptMotion(sp.dp.kick ? "k" : "p", "dp", f)
    }
    if (dist > 3.2) {
        if (qcfKey && r < tier * (style.zone || 0.35)) {
            return scriptMotion(sp.qcf.kick ? "k" : "p", "qcf", f)
        }
        const n = 12 + Math.floor(m.rng() * 20)
        const s = []
        for (let i = 0; i < n; i++) s.push({ [toward]: true })
        if (m.rng() < (style.jump || 0.15) * tier) { s.push({ [toward]: true, up: true }); s.push({ [toward]: true, up: true }); s.push({ [toward]: true, hk: true }); s.push({ [toward]: true }) }
        return s
    }
    // close range
    if (m.rng() < 0.22 * tier) {
        const s = [{ [away]: true, bk: true }, { [away]: true, bk: true }, { [away]: true, bk: true }]
        if (m.rng() < 0.3) s.push({ [away]: true, down: true, bk: true })
        return s
    }
    if (f.def.moves.throw && dist < 1.35 && m.rng() < tier * 0.3 && opp.st !== 'down' && opp.st !== 'hitstun') {
        return [{ [toward]: true }, { [toward]: true, hp: true }, { [toward]: true }]
    }
    if (f.def.moves.qcbf && f.meter >= 100 && opp.hp <= (f.def.moves.qcbf.finishAt || 30) && dist < 2.6 && m.rng() < 0.35 + tier * 0.6) {
        return scriptMotion('p', 'qcbf', f)
    }
    // A projectile qcb is a keep-away tool, so the CPU throws it at range (the
    // old `dist < 2.2` gate could never land a slow ward and scriptMotion had no
    // qcb case — both fixed here so the CPU earns its special like a human). #1732
    if (sp.qcb && f.def.moves.qcb && f.def.moves.qcb.projectile && dist > 2.4 && m.rng() < tier * 0.28) return scriptMotion('p', 'qcb', f)
    // #2151: the close-range counter branch beside it. #1735 deleted the pre-existing
    // `dist < 2.2` line because scriptMotion had no qcb case then — it has one since
    // #1732, so the branch lands now. Without it no CPU ever throws ANY fighter's qcb
    // counter (VIPER PIT's blade/flare/back-axle/shoulder/headbutt are all non-projectile),
    // and SABLE's ward walls off at point-blank too — which is what a ward is for.
    if (sp.qcb && f.def.moves.qcb && dist < 2.2 && m.rng() < tier * 0.22) return scriptMotion('p', 'qcb', f)
    if (sp.dp && m.rng() < tier * 0.14) return scriptMotion("p", "dp", f)
    if (qcfKey && m.rng() < tier * 0.2) return scriptMotion(sp.qcf.kick ? "k" : "p", "qcf", f)
    const pick = m.rng()
    const move = pick < 0.3 ? 'lp' : pick < 0.5 ? 'lk' : pick < 0.72 ? 'hp' : 'hk'
    const mv = f.def.moves[move]
    return [{ [move]: true }, ...Array(mv.startup + mv.active + 2).fill({}), { }]
}

function scriptMotion(strength, name, f) {
    const toward = f.facing === 1 ? 'right' : 'left'
    const away = toward === 'right' ? 'left' : 'right'
    const btn = strength === 'k' ? (name === 'dp' ? 'hk' : 'lk') : (name === 'dp' ? 'hp' : 'lp')
    if (name === 'qcf') return [{ down: true }, { down: true, [toward]: true }, { [toward]: true }, { [toward]: true, [btn]: true }, { [toward]: true }]
    if (name === 'qcbf') return [{ down: true }, { down: true, [away]: true }, { [away]: true }, { down: true }, { down: true, [toward]: true }, { [toward]: true }, { [toward]: true, [btn]: true }, { [toward]: true }]
    if (name === 'dp') return [{ [toward]: true }, { [toward]: true, down: true }, { down: true }, { up: true }, { up: true, [btn]: true }, {}]
    if (name === 'qcb') return [{ down: true }, { down: true, [away]: true }, { [away]: true }, { [away]: true, [btn]: true }, { [away]: true }]
    return [{}]
}
function cpuPad(m, f, opp) {
    if (f.cpuCool > 0) f.cpuCool--
    if (f.cpuScript.length) return f.cpuScript.shift()
    if (f.cpuCool <= 0) {
        f.cpuScript = cpuDecide(m, f, opp) || [{}]
        const tier = CPU_TIER[f.def.cpu] || 0.55
        f.cpuCool = Math.floor(4 + (1 - tier) * 14 + m.rng() * 8)
    }
    return {}
}

// read both pads once per tick — facing rules + direction history (#1734: also
// runs through hitstop, so a chain's next motion can be pressed during the
// freeze instead of being swallowed by it)
function senseInputs(m, pads) {
    const padsIn = []
    for (let i = 0; i < 2; i++) {
        const f = m.fighters[i]
        const pad = f.def.cpu ? cpuPad(m, f, m.fighters[i === 0 ? 1 : 0]) : pads[i === 0 ? 0 : 1] || emptyPad()
        padsIn[i] = pad
        // input-stun: every fresh attack press fills the hidden meter; the
        // meter is frozen (and the stun holds) once the stagger is on
        if (m.inputStun && f.st !== 'stunned') f.stunMeter = Math.min(STUN_MAX, f.stunMeter + STUN_FILL * countPresses(pad, f.padPrev))
        f.facing = m.fighters[i === 0 ? 1 : 0].x >= f.x ? 1 : -1
        if (f.st === 'attack' || f.st === 'hitstun' || f.st === 'blockstun' || f.st === 'down' || f.st === 'getup' || f.st === 'hitair' || f.st === 'crush') {
            // keep facing locked mid-commit for fairness
            if (f.st === 'attack') f.facing = f.commitFace || f.facing
        } else f.commitFace = f.facing
        pushHistory(f, pad)
    }
    return padsIn
}

// ---- match step -----------------------------------------------------------------------
export function step(m, pads) {
    if (m.phase === 'intro') {
        m.phaseT--
        if (m.phaseT <= 0) { m.phase = 'fight'; m.banner = 'FIGHT!'; m.bannerT = 45 }
        else if (m.phaseT < INTRO_FREEZE - 40) { m.banner = 'READY' }
        for (const f of m.fighters) { f.padPrev = emptyPad() }
        m.tick++
        return m
    }
    if (m.bannerT > 0) m.bannerT--
    if (m.phase === 'ko' || m.phase === 'time') {
        m.phaseT--
        // let bodies settle during the freeze
        if (m.hitstop > 0) { m.hitstop--; }
        else {
            for (let i = 0; i < 2; i++) {
                const f = m.fighters[i]
                settleBody(f)
            }
        }
        if (m.phaseT <= 0) nextRound(m)
        m.tick++
        return m
    }

    if (m.hitstop > 0) {
        m.hitstop--
        // the freeze holds bodies and animations, not the player: keep sensing
        // so motions banked mid-freeze parse after it, and remember presses
        // (#1734 cancel chains — hitstop no longer swallows the next link)
        const frozen = senseInputs(m, pads)
        for (let i = 0; i < 2; i++) {
            const f = m.fighters[i]
            const btn = attackIntent(frozen[i], f.padPrev)
            if (btn) f.btnBuf = { key: btn, t: f.hf }
            f.padPrev = frozen[i]
        }
        m.tick++
        return m
    }

    m.timer--
    if (m.timer <= 0) {
        m.timer = 0
        const [a, b] = m.fighters
        const w = a.hp === b.hp ? (a.wins !== b.wins ? (a.wins > b.wins ? a : b) : a) : (a.hp > b.hp ? a : b)
        m.phase = 'time'; m.phaseT = KO_FREEZE
        m.banner = a.hp === b.hp ? 'DRAW' : 'TIME UP'
        m.bannerT = KO_FREEZE
        w.wins++
        w.st = 'win'; w.sf = 0; w.move = null; w.vx = 0
        const l = m.fighters[w.side === 0 ? 1 : 0]
        l.st = 'down'; l.sf = 0; l.move = null
        m.tick++
        return m
    }

    const padsIn = senseInputs(m, pads)
    for (let i = 0; i < 2; i++) {
        const f = m.fighters[i]
        if (f.st === 'attack' && f.move) {
            const mv = f.def.moves[f.move]
            if (mv && mv.projectile && f.phase === 'startup' && f.sf === mv.startup - 1) {
                if (projectileSpawn(m, f, mv.projectile)) { /* spawned */ }
            }
        }
        updateFighter(m, f, m.fighters[i === 0 ? 1 : 0], padsIn[i])
        f.padPrev = padsIn[i]
    }

    // pushboxes
    const [a, b] = m.fighters
    const gap = Math.abs(a.x - b.x)
    const minGap = BODY_HALF * 2
    if (gap < minGap && a.y < 1.2 && b.y < 1.2) {
        const push = (minGap - gap) / 2
        const dir = a.x <= b.x ? -1 : 1
        a.x = Math.max(-WALL, Math.min(WALL, a.x + dir * push))
        b.x = Math.max(-WALL, Math.min(WALL, b.x - dir * push))
    }

    // melee hits
    for (let i = 0; i < 2; i++) {
        const atk = m.fighters[i], def = m.fighters[1 - i]
        const box = moveBox(atk)
        if (!box) continue
        if (atk.move && atk.def.moves[atk.move].type === 'throw' && Math.abs(def.x - atk.x) > THROW_RANGE) continue
        const hb = hurtBox(def)
        if (overlap(box, hb) && def.st !== 'down' && def.st !== 'win' && def.st !== 'lose' && def.st !== 'getup' && canHit(atk.hitOnce[i], atk.def.moves[atk.move], m.tick)) {
            resolveHit(m, atk, def, atk.def.moves[atk.move], i)
        }
    }

    // prop hits (#2334): an active attack box smashes the pit furniture —
    // heavy 2 dmg, light 1; one registered hit per move instance (canHit).
    if (m.propsOn) {
        for (let i = 0; i < 2; i++) {
            const atk = m.fighters[i]
            const box = moveBox(atk)
            if (!box) continue
            const mv = atk.def.moves[atk.move]
            for (const pr of m.props) {
                if (pr.broken) continue
                if (overlap(box, propBox(pr)) && canHit(atk.hitOnce['p' + pr.id], mv, m.tick)) {
                    const lg = atk.hitOnce['p' + pr.id] || (atk.hitOnce['p' + pr.id] = { n: 0, last: -99 })
                    lg.n++; lg.last = m.tick
                    hurtProp(m, pr, mv.dmg >= 9 ? 2 : 1, atk.side)
                }
            }
        }
        updateOrbs(m)
    }

    updateProjectiles(m)
    m.tick++
    return m
}

function settleBody(f) {
    if (f.y > 0 || f.vy > 0) {
        f.vy -= GRAV
        f.y += f.vy
        if (f.y <= 0) { f.y = 0; f.vy = 0 }
    }
    f.x += f.vx
    f.vx *= 0.9
    f.x = Math.max(-WALL, Math.min(WALL, f.x))
    f.sf++
}

function nextRound(m) {
    const [a, b] = m.fighters
    if (a.wins >= m.rounds || b.wins >= m.rounds || m.round >= m.maxRounds) {
        m.phase = 'done'
        m.winner = a.wins === b.wins ? (a.wins >= b.wins ? 0 : 1) : (a.wins > b.wins ? 0 : 1)
        m.banner = `${a.wins === b.wins ? 'DRAW GAME' : `${a.wins > b.wins ? a.def.name : b.def.name} WINS`}`
        m.bannerT = 999999
    } else {
        m.round++
        resetRound(m)
    }
}

export function emptyPad() {
    return { left: false, right: false, up: false, down: false, lp: false, hp: false, lk: false, hk: false, bk: false }
}

// ---- hash -------------------------------------------------------------------------
function q(n) { return Math.round(n * 1000) | 0 }

export function matchHash(m) {
    let h = 0x811c9dc5
    const mix = (n) => { h ^= n | 0; h = Math.imul(h, 0x01000193) }
    mix(m.tick); mix(m.phase === 'done' ? 7 : m.phase === 'ko' ? 5 : m.phase === 'fight' ? 3 : 1)
    mix(q(m.timer))
    mix(m.projectiles.length)
    for (const p of m.projectiles) { mix(p.owner); mix(q(p.x)); mix(q(p.y)) }
    if (m.propsOn) {
        // #2334: what's standing, how hurt it is, and what loot floats — both
        // seats must agree on the furniture, so it rides the hash.
        let alive = 0
        for (const pr of m.props) if (!pr.broken) { alive++; mix(q(pr.x)); mix(pr.hp) }
        mix(alive)
        mix(m.orbs.length)
        for (const o of m.orbs) mix(q(o.x))
    }
    for (const f of m.fighters) {
        mix(q(f.x)); mix(q(f.y)); mix(q(f.hp)); mix(q(f.meter))
        mix(f.wins); mix(hashStr(f.st + (f.move || '') + f.phase))
    }
    return h >>> 0
}

function hashStr(s) {
    let h = 0
    for (let i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0 }
    return h
}

// ---- query helpers for renderers/harness ------------------------------------------------
export function fightersState(m) {
    return m.fighters.map((f) => ({
        id: f.def.id, name: f.def.name, x: f.x, y: f.y, vx: f.vx, hp: f.hp, meter: f.meter,
        guard: f.guard, stunMeter: f.stunMeter,
        facing: f.facing, st: f.st, sf: f.sf, move: f.move, phase: f.phase, wins: f.wins,
        combo: f.combo,
    }))
}

export { CPU_TIER }

// propsState (#2334) — harness/renderer snapshot of the live furniture and
// floating loot; null when the option is off (IRON RING has no props).
export function propsState(m) {
    if (!m.propsOn) return null
    return {
        props: m.props.map((p) => ({ id: p.id, kind: p.kind, x: +p.x.toFixed(2), hp: p.hp, broken: p.broken, orb: p.orb })),
        orbs: m.orbs.map((o) => ({ id: o.id, x: +o.x.toFixed(2), ttl: o.ttl })),
    }
}
