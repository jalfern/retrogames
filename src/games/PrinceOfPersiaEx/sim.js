// sim.js — PRINCE OF PERSIA EX: the pure deterministic engine, step(g, input)
// at 60 Hz. The 1989 rules (Broderbund, Jordan Mechner) taken further: the
// ledge is caught automatically as you fall toward it and the climb-over is
// one fluid motion (the recent-PoP fluidity the #7243 ask names), but the
// hour still owns everything — no lives, death restarts the level while the
// clock keeps running, falls are measured in floors, and the exit is a door
// you reach on foot. No randomness anywhere: the same inputs replay exactly.
//
// Units: pixels and ticks. The prince's (x, y) is his FEET CENTRE; the body
// is BODY_W × BODY_H above it. The level grid is TILE px per cell.

import { LEVELS, ROOM_W } from './levels.js'

export const CFG = {
    TILE: 48,
    GRAV: 0.5,
    JUMP_V: 10.5,          // tap-jump apex ≈ 110 px (2.3 floors)
    JUMP_HOLD_G: 0.6,      // gravity while rising WITH jump held (apex ≈ 183 px)
    RUN_MAX: 3.6,
    RUN_ACCEL: 0.16,
    SKID: 0.3,             // decel when reversing a run
    FRICTION: 0.22,
    AIR_ACCEL: 0.09,
    VMAX_FALL: 13,
    BODY_W: 20,
    BODY_H: 44,
    HANG_REACH: 15,        // px past the body edge a ledge top may be caught
    HANG_DROP: 62,         // feet hang this far below the ledge top (arms up)
    CLIMB_TICKS: 26,
    GRAB_COOLDOWN: 14,     // ticks after a release/hang-jump before re-grabbing
    FALL_HURT: 2,          // floors of fall that draw blood (1989: two costs blood)
    FALL_DEATH: 3,         // floors of fall that kill (1989: three kills)
    DYING_TICKS: 96,
    CLEAR_TICKS: 70,
    clock: 60 * 60 * 60,   // one hour; 1 tick = 1 second of game time
    startHP: 3,
    // ---- stage 2b of #7243: the duel (1989 rules, EX idioms) ----------------
    // The guard's numbers are the 1989 rebuild's, tick for tick: an 18-tick
    // wind-up telegraph, a hit window on ticks 13–19 of the lunge, a 44-tick
    // cool-down after the swing, and a parry that leaves the guard stunned for
    // 28. The prince answers with Strike (X / B — 24 ticks, live on 8–16, a
    // small lunge) and Block (Up while grounded — parries a swing in the
    // window and opens the guard). A guard's reach out-ranges the prince's
    // strike, so the duel is answered with timing, not with speed.
    GUARD_HP: 3,
    GUARD_WALK: 1.2,       // patrol and approach speed
    GUARD_SIGHT: 240,      // px — the guard sees the prince this far along its floor
    GUARD_REACH: 52,       // px — the trigger range (1989: reach + 8); the swing
                           // itself lands at REACH − 4 and the approach stops at
                           // REACH − 14, the old module's offsets
    GUARD_WIND: 18,
    GUARD_HIT0: 13,
    GUARD_HIT1: 19,
    GUARD_COOL: 44,
    GUARD_PATROL: 4,       // tiles of beat either side of the post
    PARRY_STUN: 28,
    // ---- stage 5 slice 1 of #7243: the vizier --------------------------------
    // The rebuild's numbers, tick for tick (its jaffar: speed 1.7, windT 13,
    // coolT 24 — and six hearts, the most any guard carries). The hit window
    // is EX's own adaptation: the rebuild's offsets (13/19) assume its 18-tick
    // wind and would leave the vizier's 13-tick fuse no window at all, so EX
    // keeps the guard's five-tick tail — lunge ticks 8..12 — on the shorter
    // fuse, as it widened the 1989 hop window for its own jump.
    JAFFAR_HP: 6,
    JAFFAR_WALK: 1.7,
    JAFFAR_WIND: 13,
    JAFFAR_HIT0: 8,
    JAFFAR_HIT1: 14,
    JAFFAR_COOL: 24,
    // #8189: the vizier's second phase — the fury at three hearts. When the
    // six fall to three, the duel changes once: a rage beat (RAGE_BEAT ticks)
    // cancels any blade in the air — a phase flip landing mid-swing would
    // re-rule a blade already committed, and the parry's stun is the
    // precedent for cancelling one — and the numbers swap with it: the fuse
    // shortens 13 → 9 while the window keeps its five-tick tail (4/9 on the
    // shorter fuse), the cool shortens 24 → 16, the pace rises 1.7 → 2.3.
    // The post guards never phase: the fury is the vizier's, and the throne
    // door still answers only his fall.
    JAFFAR_PHASE2_HP: 3,
    RAGE_BEAT: 20,
    JAFFAR2_WIND: 9,
    JAFFAR2_HIT0: 4,
    JAFFAR2_HIT1: 9,
    JAFFAR2_COOL: 16,
    JAFFAR2_WALK: 2.3,
    // stage 4 slice 4 of #7243: the gallery's etiquette — the escort's
    // standoff, GUARD_REACH + GUARD_ESCORT past the prince (~24 px beyond the
    // duelist's reach): the second guard walks to it and waits its turn,
    // never winding, until the duelist falls and it is promoted
    GUARD_ESCORT: 24,
    STRIKE_DUR: 24,
    STRIKE_HIT0: 8,
    STRIKE_HIT1: 16,
    STRIKE_LUNGE: 1.6,
    STRIKE_LUNGE_T: 10,
    STRIKE_REACH: 44,
    // ---- stage 3 slice 1 of #7243: the flasks (the 1989 rebuild, ported) ------
    // Four of the rebuild's five potions land here: 'r' red (one heart back,
    // capped), '+' large red (a heart AND a max-heart — the reward), 'b' blue
    // poison (a heart lost; at zero, death by poison), and — stage 6 of #8201 —
    // 'u' upside-down (the rebuild's flipDur: the whole court turns over for
    // FLIP_TICKS ticks while the HUD stays upright; the turn is sight-only,
    // the physics never know it — the rebuild's sim only sets and decrements
    // flip, its art rotates the scene). The rebuild's 'f' is slow-fall, not a
    // fire aura, and it stays an honest cut: EX's grid is one floor thick — the
    // tallest reachable fall is the Night Court's two-floor ledge, a bleed,
    // never the counted death FALL_DEATH asks of — so there is no killing drop
    // for levitation to soften, and its levG gravity would un-price the brain's
    // measured hops. Its home comes with the full level set's verticality.
    // drinkT is animation-only, as in the rebuild: drinking never locks input.
    FLIP_TICKS: 600,        // the rebuild's flipDur — the upside-down's turn length
    DRINK_TICKS: 26,
    FLASK_REACH: 8,        // px of grab slack past the body half-width (rebuild: HW + 8)
    MIRROR_REACH: 24,      // px of glass reach from the mirror's centre (the rebuild's mirrorReach, verbatim)
    // ---- stage 4 slice 2 of #7243: the shadow (the 1989 rebuild, verbatim) ----
    // The shadow re-enacts the prince's moves SHADOW_DELAY ticks late on the
    // same grid; it never jumps and tops out at SHADOW_WALK. Its touch kills
    // once fully awake (bornAt + delay) — in the lair it never kills: at the
    // exit threshold it peels off the replay and glides (SHADOW_ASSIST) to
    // the sheathed prince, and MERGE_RANGE is the touch that folds it back
    // into him. The phantom flasks ride the rebuild's hearts: one poison
    // kills it, a red heals it to maxHP.
    SHADOW_DELAY: 210,     // ticks of replay lag (the rebuild's shadowDelay)
    SHADOW_WALK: 2.4,      // its top pace (the rebuild's shadowWalk)
    SHADOW_ASSIST: 6,      // the lair threshold's peel-off glide, px/tick (the rebuild's +6)
    MERGE_RANGE: 26,       // the merge's touch range (the rebuild's mergeRange, verbatim)
    SHADOW_HP: 1,          // the rebuild's shadow hearts
    SHADOW_MAX_HP: 2,
    // ---- stage 4 slice 3 of #7243: the mouse, the raise button, the chomper ----
    // The rebuild's numbers, verbatim. The princess's mouse runs its room's
    // walk row and holds the raise button; the gate climbs while held and
    // falls — slowly — once released (the rebuild's retreat, which is what
    // makes "the door is up — race the close" a real law); the chomper's jaws
    // snap shut on a scheduled cycle, phase (c % 3) * 22, and the cell is
    // death while they are down. The warn whine leads the snap by 20 ticks.
    MOUSE_SPEED: 1.1,      // the rebuild's mouseSpeed
    GATE_RISE: 0.12,       // the rebuild's gateRise — per tick while held
    GATE_FALL: 0.004,      // the rebuild's gateFall — the slow retreat
    GATE_OPEN: 0.7,        // the rebuild's gateOpen threshold — "the door is up"
    CHOMP_PERIOD: 150,     // the rebuild's chompPeriod
    CHOMP_WAIT: 96,        // the rebuild's chompWait — the up window, ticks
    CHOMP_DROP: 30,        // the rebuild's chompDrop — the snap, ticks
    CHOMP_REST: 8,         // the rebuild's chompRest — the jaws stay shut, ticks
    CHOMP_WARN_LEAD: 20,   // the rebuild's chompWarnLead — the whine's lead-in
    // ---- stage 4 slice 4 of #7243: the trapdoor (the no-escape court) --------
    // The prince's weight on an unopened plank starts TRAP_WARN ticks of
    // wobble; the plank gives way when the warn completes and HOLDS when the
    // weight leaves it in time (the wobble resets). The number is the court's
    // whole pacing: a run crosses a two-cell field in ~27 ticks, so the walk
    // resets every warn — 36 is the width of a hesitating prince's chance.
    TRAP_WARN: 36,
    // ---- #13211: the pool's second law — water is a space the prince moves
    // THROUGH. The 1989 swim (Broderbund, 1989): the pools are swum, not
    // stood in — the prince floats at the surface line, strokes at a pace
    // under the walk, and the blade stays sheathed in the water. The stroke's
    // numbers are EX's own (the original keeps no constants): a crawl's top
    // pace, a build under the run's, a drag that bleeds a fast entry to the
    // stroke's pace, and the float line — feet this far below the surface's
    // top row, head and shoulders above it. The climb-out is the pool's rim
    // beat: one arm's pull (a course and a hair), the ledge climb's own
    // rise-beside-then-swing-over grammar (#8221) shortened to the water's
    // edge.
    SWIM_MAX: 1.5,
    SWIM_ACCEL: 0.12,
    SWIM_DRAG: 0.25,
    SWIM_SINK: 18,
    CLIMBOUT_TICKS: 22,
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0)

export function makeGame(levelIndex = 0, opts = {}) {
    const level = LEVELS[((levelIndex % LEVELS.length) + LEVELS.length) % LEVELS.length]
    const g = {
        tick: 0,
        levelIndex,
        level,
        W: level.W,
        H: level.H,
        // stage 3 slice 2: the room-flip chain — every court is nRooms rooms
        // of ROOM_W columns; the prince starts in room 0 and the camera locks
        // to it (the slab slam rides the 'room' event below)
        room: 0,
        nRooms: level.nRooms,
        p: {
            x: level.start.c * CFG.TILE + CFG.TILE / 2,
            y: (level.start.r + 1) * CFG.TILE,
            vx: 0, vy: 0,
            facing: 1,
            onGround: true,
            state: 'idle',            // idle|run|jump|fall|hang|climb|climbout|swim|dying
            hangCol: -1, hangRow: -1, hangX: 0, hangY: 0,
            climbT: 0,
            // #13211: the climb-out's own beats (the pool's rim — one arm's
            // pull, the climb grammar's rise-beside-then-swing-over)
            climboutT: 0, climboutFromX: 0, climboutFromY: 0,
            climboutTopY: 0, climboutLandX: 0,
            fallFrom: 0,
            grabCD: 0,
            hurtT: 0,
            hp: opts.hp ?? CFG.startHP,
            maxHP: opts.maxHP ?? CFG.startHP,
            drinkT: 0,
            flip: 0,                 // stage 6 of #8201: the upside-down's turn, ticks left (sight-only)
            jumpHeld: false,
            deathReason: null,
            // stage 2b: the second verb. strikeT counts the swing's elapsed
            // ticks (1..STRIKE_DUR, 0 = no swing); block is the grounded Up
            // stance that parries a swing inside the guard's hit window.
            strikeT: 0,
            strikeHitDone: false,
            strikeHeld: false,
            block: false,
        },
        // stage 3 slice 1: the flasks of the court. Each is a copy of its
        // glyph — taken is per-run state, the grid itself is never mutated.
        // shadowTaken is the shadow's own drink ledger (stage 4 slice 2: it
        // drinks even the flasks already taken).
        pots: level.pots.map((pot) => ({ ...pot, taken: false, shadowTaken: false })),
        // stage 2b: the guard post. A guard is patrol-bound to its post, sees
        // the prince along its own floor, winds up before it swings (the
        // telegraph is the whole lesson) and dies in GUARD_HP strikes.
        // stage 5 slice 1: the vizier carries the rebuild's own numbers —
        // six hearts, the 13-tick telegraph, the 24-tick cool, the 1.7 pace —
        // while the post guards keep the standing constants (per-guard so the
        // step reads one code path for both).
        guards: level.guards.map((s) => {
            const boss = !!s.boss
            return {
                x: s.c * CFG.TILE + CFG.TILE / 2,
                y: (s.r + 1) * CFG.TILE,
                homeC: s.c,
                room: Math.floor(s.c / ROOM_W),   // the room the guard owns (slice 2)
                dir: -1,
                facing: -1,
                state: 'patrol',          // patrol|alert|escort|wind|cool|stunned|dead
                windT: 0, coolT: 0, stunT: 0, hurtT: 0,
                // #8189: the second phase — the fury is one-shot per fight
                phase2: false, rageT: 0,
                hp: boss ? CFG.JAFFAR_HP : CFG.GUARD_HP,
                dead: false,
                boss,
                type: s.type || 'green',
                walk: boss ? CFG.JAFFAR_WALK : CFG.GUARD_WALK,
                windMax: boss ? CFG.JAFFAR_WIND : CFG.GUARD_WIND,
                hit0: boss ? CFG.JAFFAR_HIT0 : CFG.GUARD_HIT0,
                hit1: boss ? CFG.JAFFAR_HIT1 : CFG.GUARD_HIT1,
                coolMax: boss ? CFG.JAFFAR_COOL : CFG.GUARD_COOL,
            }
        }),
        // stage 4 slice 2: the shadow of the lair. It seeps in at its glyph,
        // re-enacts the prince's movement inputs SHADOW_DELAY ticks late
        // (hist is the replay buffer — reset on every load, deaths included)
        // and its touch kills once fully awake — in the lair it never kills:
        // the merge folds it back into the prince and opens the door.
        hist: [],
        merged: false,
        shadow: level.shadowStart ? {
            x: level.shadowStart.c * CFG.TILE + CFG.TILE / 2,
            y: (level.shadowStart.r + 1) * CFG.TILE,
            vx: 0, vy: 0,
            facing: 1,
            onGround: true,
            anim: 'idle', animT: 0,
            hp: CFG.SHADOW_HP, maxHP: CFG.SHADOW_MAX_HP,
            dead: false, dieT: 0, dieWhy: '',
            bornAt: 0,
        } : null,
        // stage 3 slice 3: the magic mirror fires once per court entry; the
        // rebuild's mirrorUsed — reset on every load (death and advance alike)
        mirrorUsed: false,
        // stage 4 slice 3: the princess's mouse, the raise button's gate and
        // the chomper jaws. The mouse starts at its glyph on the walk row and
        // runs its room; the gate starts shut; the chomps are the level's
        // scheduled cells (phase is law — (c % 3) * 22, the rebuild's)
        mouse: level.mouseStart ? {
            x: (level.mouseStart.c + 0.5) * CFG.TILE,
            y: (level.mouseStart.r + 1) * CFG.TILE,
            dir: 1,
            onButton: false,
            holds: null,                // which button it parked on: 'k' or 'd'
            room: Math.floor(level.mouseStart.c / ROOM_W),
        } : null,
        gateOpen: 0,
        chomps: level.chomps.map((ch) => ({ ...ch })),
        // stage 4 slice 4: the trapdoor field — the grid's value 3 is law, but
        // whether a plank has given way is the run's: per-run trap state, reset
        // on every load (death and advance alike)
        traps: level.traps.map((t) => ({ ...t, warnT: 0, open: false })),
        status: 'play',               // play|dying|clear|won|lost
        statusT: 0,
        clock: opts.clock ?? CFG.clock,
        events: [],
    }
    return g
}

// Stage 2a of #7243: below the grid is the VOID, not bedrock. A hole punched
// in the floor row is a bottomless shaft — step() kills the fall. Spikes
// (value 2) are SOLID like stone but kill on touch, so they block a move the
// same way and the prince dies standing on them just as he dies walking into
// their flank (the 1989 rebuild's rule: solid but lethal — jump the run).
// Stage 4 slice 4 adds the third value: a trapdoor (3) is a plank over the
// shaft — solid until the prince's weight opens it, then a hole like any
// other (the per-run trap state decides; spikeAt only reads 2, so the
// doorway/lair laws keep working untouched).
export const isSolid = (g, c, r) => {
    if (c < 0 || c >= g.W) return true
    if (r < 0 || r >= g.H) return false
    const v = g.level.solid[r * g.W + c]
    if (v === 3) {
        for (const t of g.traps || []) {
            if (t.c === c && t.r === r) return !t.open
        }
        return true
    }
    return v === 1 || v === 2
}

// ---- collision ------------------------------------------------------------

function moveX(g, dx) {
    const p = g.p
    if (dx === 0) return
    p.x += dx
    const t = p.y - CFG.BODY_H + 6
    const b = p.y - 2
    const r0 = Math.floor(t / CFG.TILE)
    const r1 = Math.floor(b / CFG.TILE)
    if (dx > 0) {
        const c = Math.floor((p.x + CFG.BODY_W / 2) / CFG.TILE)
        for (let r = r0; r <= r1; r++) {
            if (isSolid(g, c, r)) { p.x = c * CFG.TILE - CFG.BODY_W / 2 - 0.01; p.vx = 0; return }
        }
    } else {
        const c = Math.floor((p.x - CFG.BODY_W / 2) / CFG.TILE)
        for (let r = r0; r <= r1; r++) {
            if (isSolid(g, c, r)) { p.x = (c + 1) * CFG.TILE + CFG.BODY_W / 2 + 0.01; p.vx = 0; return }
        }
    }
}

// returns true when the move landed on floor
function moveY(g, dy) {
    const p = g.p
    p.y += dy
    const l = p.x - CFG.BODY_W / 2 + 3
    const r = p.x + CFG.BODY_W / 2 - 3
    const c0 = Math.floor(l / CFG.TILE)
    const c1 = Math.floor(r / CFG.TILE)
    if (dy > 0) {
        const row = Math.floor(p.y / CFG.TILE)
        for (let c = c0; c <= c1; c++) {
            if (isSolid(g, c, row)) {
                p.y = row * CFG.TILE - 0.01
                p.vy = 0
                return true
            }
        }
        return false
    }
    if (dy < 0) {
        const row = Math.floor((p.y - CFG.BODY_H) / CFG.TILE)
        for (let c = c0; c <= c1; c++) {
            if (isSolid(g, c, row)) {
                p.y = (row + 1) * CFG.TILE + CFG.BODY_H
                p.vy = 0
                return false
            }
        }
    }
    return false
}

// the row of floor under the feet (the surface a landing snaps to), or -1
function grounded(g) {
    const p = g.p
    if (p.vy < 0) return -1
    const l = p.x - CFG.BODY_W / 2 + 3
    const r = p.x + CFG.BODY_W / 2 - 3
    const row = Math.floor((p.y + 1) / CFG.TILE)
    for (let c = Math.floor(l / CFG.TILE); c <= Math.floor(r / CFG.TILE); c++) {
        if (isSolid(g, c, row)) return row
    }
    return -1
}

// does the prince touch a spike? The body box runs 1 px wide on each side and
// 1 px below the feet, so the flank-blocked press against a spike run kills on
// contact (the block parks the body exactly at the spike's face) and so does
// standing or landing on top of one. Jumping the run keeps the box above the
// spike row and reads clean.
function spikeAt(g) {
    const p = g.p
    const c0 = Math.floor((p.x - CFG.BODY_W / 2 - 1) / CFG.TILE)
    const c1 = Math.floor((p.x + CFG.BODY_W / 2 + 1) / CFG.TILE)
    const r0 = Math.floor((p.y - CFG.BODY_H) / CFG.TILE)
    const r1 = Math.floor((p.y + 1) / CFG.TILE)
    for (let r = r0; r <= r1; r++) {
        if (r < 0 || r >= g.H) continue
        for (let c = c0; c <= c1; c++) {
            if (c < 0 || c >= g.W) continue
            if (g.level.solid[r * g.W + c] === 2) return true
        }
    }
    return false
}

// #8396 — the pool's law: does the prince's body box touch water? The fall
// law's third honest landing — bedrock counts floors, the void kills, water
// catches at ANY depth. Water is never solid (isSolid's own law reads it
// open), so guards ask blocked() through it and wade, and the brain's wall
// probe passes it; this ask is the fall's and the art's.
export function waterAt(g) {
    const p = g.p
    const c0 = Math.floor((p.x - CFG.BODY_W / 2) / CFG.TILE)
    const c1 = Math.floor((p.x + CFG.BODY_W / 2) / CFG.TILE)
    const r0 = Math.floor((p.y - CFG.BODY_H) / CFG.TILE)
    const r1 = Math.floor((p.y + 1) / CFG.TILE)
    for (let r = r0; r <= r1; r++) {
        if (r < 0 || r >= g.H) continue
        for (let c = c0; c <= c1; c++) {
            if (c < 0 || c >= g.W) continue
            if (g.level.solid[r * g.W + c] === 4) return true
        }
    }
    return false
}

// #13211 — the surface's row: the topmost water row of column c, or -1. The
// float line reads it (feet SWIM_SINK under the top, head above); the pool
// bottom law keeps bedrock under every drop, so the top row is the surface
// the swimmer treads at.
export function waterTopRow(g, c) {
    if (c < 0 || c >= g.W) return -1
    for (let r = 0; r < g.H; r++) {
        if (g.level.solid[r * g.W + c] === 4) return r
    }
    return -1
}

// ---- stage 4 slice 3: the chomper and the mouse --------------------------------

// The rebuild's chompDown, verbatim: the jaws are down from CHOMP_WAIT through
// the snap (CHOMP_DROP) and the rest (CHOMP_REST) — the cell is death on that
// window and open air on the up window and the rise after it.
export function chompDown(g, ch) {
    const ph = (g.tick + ch.phase) % CFG.CHOMP_PERIOD
    return ph >= CFG.CHOMP_WAIT && ph < CFG.CHOMP_WAIT + CFG.CHOMP_DROP + CFG.CHOMP_REST
}

// The rebuild's kill check, verbatim: the prince's foot cell on the jaw cell
// while the jaws are down. The jaws are not solid — he walks the cell — so
// the timing IS the hazard (a jump over it reads a different foot row: clean).
function chompAt(g) {
    const p = g.p
    const fc = Math.floor(p.x / CFG.TILE)
    const fr = Math.floor((p.y - 1) / CFG.TILE)
    return g.chomps.some((ch) => ch.c === fc && ch.r === fr && chompDown(g, ch))
}

// ---- the princess's mouse: runs ahead and holds the button -------------------
// The rebuild's stepMouse, verbatim where the numbers exist: it runs its room's
// walk row at MOUSE_SPEED, reverses at the room's edges (the room it was born
// in — a mouse does not cross a doorway), and the first time it reaches a
// button's cell it stops there and holds it for the rest of the court. Stage 4
// slice 4 widens "a button" to either kind: the 'k' raise or the 'd' drop —
// the mouse parks on whichever it reaches first and never lets go (that is the
// whole law; on a drop-button court the never-letting-go is the slam law's
// answer — a holder that never leaves is the only holder that works).
// It never jumps.
function stepMouse(g) {
    const m = g.mouse
    if (!m) return
    const btns = []
    if (g.level.button) btns.push(g.level.button)
    if (g.level.dropButton) btns.push(g.level.dropButton)
    if (!btns.length) return
    if (!m.onButton) {
        m.x += m.dir * CFG.MOUSE_SPEED
        const mc = Math.floor(m.x / CFG.TILE)
        const mr = Math.floor((m.y - 1) / CFG.TILE)
        for (const k of btns) {
            if (mc === k.c && mr === k.r) {
                m.onButton = true
                m.holds = k.kind
                g.events.push({ type: 'mouse' })
                break
            }
        }
        if (mc >= (m.room + 1) * ROOM_W - 1) m.dir = -1
        if (m.x <= m.room * ROOM_W * CFG.TILE) m.dir = 1
    }
}

// ---- outcomes --------------------------------------------------------------

function die(g, why) {
    const p = g.p
    p.state = 'dying'
    p.deathReason = why
    p.vx = 0
    p.vy = 0
    g.status = 'dying'
    g.statusT = 0
    g.events.push({ type: 'die', why })
}

function land(g) {
    const p = g.p
    // the landing snap sits 0.01 px above the tile top, so the floor count
    // carries a hair of epsilon — a true two-floor fall must not read 1.9998
    const fall = (p.y - p.fallFrom + 0.05) / CFG.TILE
    p.onGround = true
    p.state = 'idle'
    p.vy = 0
    if (waterAt(g)) {
        // #8396 — the pool's law: water breaks what bedrock counts. The third
        // honest landing — bedrock measures the floors, the void kills the
        // fall, the pool catches it at ANY depth: no blood, no death, a splash
        // the art and the SFX hang on.
        g.events.push({ type: 'splash', fall: +fall.toFixed(1) })
        return
    }
    if (fall >= CFG.FALL_DEATH) { die(g, 'fall'); return }
    if (fall >= CFG.FALL_HURT) {
        p.hp--
        p.hurtT = 26
        g.events.push({ type: 'hurt', fall: +fall.toFixed(1) })
        if (p.hp <= 0) { die(g, 'fall'); return }
    }
    g.events.push({ type: 'land', fall: +fall.toFixed(1) })
}

function reloadLevel(g) {
    // death restarts the court — at full health, and with the max-health the
    // flasks earned (the rebuild keeps bonusMax across deaths and rooms)
    const fresh = makeGame(g.levelIndex, { clock: g.clock, hp: g.p.maxHP, maxHP: g.p.maxHP })
    g.p = fresh.p
    g.guards = fresh.guards
    // and the court's flasks come back fresh — the rebuild's loadLevel resets
    // every pot on every room load, deaths included; the max heart you earned
    // is the part that stays yours (a second '+' then lifts it again, as there)
    g.pots = fresh.pots
    g.mirrorUsed = fresh.mirrorUsed   // a death gives the glass back (slice 3)
    // the shadow seeps in again on every death (stage 4 slice 2): the replay
    // buffer is empty, the merge is undone, and the lair's door stays barred
    // until the (new) shadow folds back into the prince
    g.shadow = fresh.shadow
    g.hist = fresh.hist
    g.merged = fresh.merged
    // stage 4 slice 3: a death gives the mouse back to its glyph and the gate
    // back to its sill — the button court starts shut, as every court does
    g.mouse = fresh.mouse
    g.gateOpen = fresh.gateOpen
    g.chomps = fresh.chomps
    // stage 4 slice 4: a death gives the trapdoor field back — every plank
    // closed, every warn reset (the court starts as whole as it ever was)
    g.traps = fresh.traps
    g.status = 'play'
    g.statusT = 0
    g.level = fresh.level
    g.levelIndex = fresh.levelIndex
    g.W = fresh.W
    g.H = fresh.H
    g.room = fresh.room          // a death restarts in room 0 (slice 2)
    g.nRooms = fresh.nRooms
    g.events.push({ type: 'restart' })
}

function advance(g) {
    if (g.levelIndex + 1 >= LEVELS.length) {
        g.status = 'won'
        g.events.push({ type: 'win' })
    } else {
        // the next court answers to the health you carry (the rebuild keeps
        // hp and bonusMax across rooms — a '+' drunk here is still yours there)
        const next = makeGame(g.levelIndex + 1, { clock: g.clock, hp: g.p.hp, maxHP: g.p.maxHP })
        g.p = next.p
        g.guards = next.guards
        // the next court brings its own flasks, all fresh — the old court's
        // pots must not ride along (the rebuild's loadLevel resets them too)
        g.pots = next.pots
        g.mirrorUsed = next.mirrorUsed   // the next court brings its own glass
        // the next court brings its own shadow — or none at all (stage 4 slice 2)
        g.shadow = next.shadow
        g.hist = next.hist
        g.merged = next.merged
        // the next court brings its own mouse, gate and jaws — or none at all
        // (stage 4 slice 3): the old court's held gate must not ride along
        g.mouse = next.mouse
        g.gateOpen = next.gateOpen
        g.chomps = next.chomps
        // the next court brings its own trapdoor field (stage 4 slice 4) —
        // the old court's opened planks must not ride along
        g.traps = next.traps
        g.level = next.level
        g.levelIndex = next.levelIndex
        g.W = next.W
        g.H = next.H
        g.room = next.room       // the next court starts in its own room 0
        g.nRooms = next.nRooms
        g.status = 'play'
        g.statusT = 0
        g.events.push({ type: 'next' })
    }
}

// ---- the ledge grammar -----------------------------------------------------

// #8262 — the hang's landing box (feet HANG_DROP below the ledge top, the
// body at the x it hangs from) against every column but the grabbed one: the
// same overlap math the climb law's pins use. True when no foreign cell
// intersects the box the settle will arrive at.
function hangBoxClear(g, col, topY, x) {
    const top = topY + CFG.HANG_DROP - CFG.BODY_H
    const bot = topY + CFG.HANG_DROP
    const x0 = x - CFG.BODY_W / 2
    const x1 = x + CFG.BODY_W / 2
    const c0 = Math.max(0, Math.floor(x0 / CFG.TILE))
    const c1 = Math.min(g.W - 1, Math.floor((x1 - 0.001) / CFG.TILE))
    const r0 = Math.max(0, Math.floor(top / CFG.TILE))
    const r1 = Math.min(g.H - 1, Math.floor((bot - 0.001) / CFG.TILE))
    for (let c = c0; c <= c1; c++) {
        if (c === col) continue
        for (let r = r0; r <= r1; r++) {
            if (!isSolid(g, c, r)) continue
            const oy = Math.min(bot, (r + 1) * CFG.TILE) - Math.max(top, r * CFG.TILE)
            if (oy <= 0) continue
            const ox = Math.min(x1, (c + 1) * CFG.TILE) - Math.max(x0, c * CFG.TILE)
            if (ox > 0) return false
        }
    }
    return true
}

function tryGrab(g) {
    const p = g.p
    const T = CFG.TILE
    // one side only — the side you face. Steering away while falling is the
    // leap of faith: no grab, straight down, and the floors are measured.
    const side = p.facing
    const col = Math.floor((p.x + side * (CFG.BODY_W / 2 + 4)) / T)
    const topLo = p.y - 4          // ledge top at or just above the feet …
    const topHi = p.y + CFG.HANG_DROP + 6  // … down to a full hang below
    for (let row = Math.floor(topLo / T); row <= Math.floor(topHi / T); row++) {
        if (!isSolid(g, col, row)) continue
        if (isSolid(g, col, row - 1)) continue          // not a ledge top
        // The bedrock law stands alone: the floor he is about to land on is
        // never a grab — the course below the ledge top must exist INSIDE the
        // grid (the court's bedrock under the bottom row does not count; this
        // is also why a shaft's floor edge cannot be caught). The wall-face
        // clause is gone, grown into the thin-edge exception (#8387): a course
        // that is MISSING inside the grid no longer refuses — a one-tile lip
        // with open air under it has no face to press, and the 1989 ledge lip
        // is catchable from the side. The two laws that keep the grab honest
        // bind the thin case exactly as they bind the wall face: the press/
        // landing gap window below, and the drop zone that asks (#8262) — a
        // catch the world cannot receive is still no catch.
        if (row + 1 >= g.H) continue
        const topY = row * T
        if (topY < topLo || topY > topHi) continue
        // the gap between the body edge and the wall face: pressing the face
        // (≈0) catches, falling onto the top (body over the column, gap very
        // negative) is a landing, not a grab, and out-of-reach is out of reach
        const edge = side > 0 ? p.x + CFG.BODY_W / 2 : p.x - CFG.BODY_W / 2
        const faceX = side > 0 ? col * T : (col + 1) * T
        const gap = side > 0 ? faceX - edge : edge - faceX
        if (gap < -4 || gap > CFG.HANG_REACH) continue
        // #8262 — the drop zone asks: the box the body will settle into must
        // be clear of FOREIGN stone. A stepped ledge — a face with stone a
        // course below and beside it — would settle the hang INTO the step
        // (measured: 252 px² on the Night Court ledge's east face, 880 where
        // the face is buried under the ledge's own mass). The 1989 set's
        // ledges never embed; the void rule's precedent ("no ledge to grab")
        // is the shape — a catch the world cannot receive is no catch, and
        // the prince lands where he was already going. The grabbed column's
        // own press is exempt: #8221's pull-in owns it (pinned); a foreign
        // column's stone answers to no pull-in.
        if (!hangBoxClear(g, col, topY, p.x)) continue
        // caught it: settle into the hang over the next ticks (no teleport)
        p.state = 'hang'
        p.hangCol = col
        p.hangRow = row
        p.hangX = p.x
        p.hangY = topY + CFG.HANG_DROP
        p.vx = 0
        p.vy = 0
        p.facing = side
        p.onGround = false
        g.events.push({ type: 'grab', c: col, r: row })
        return
    }
}

function stepHang(g, inp, jumpEdge) {
    const p = g.p
    // settle into the hang
    p.y += (p.hangY - p.y) * 0.25
    p.vy = 0
    if (jumpEdge) {
        // hang-jump: push off the wall — the cooldown is what makes the
        // leap of faith a commit, not an accident
        p.state = 'fall'
        p.vy = -8.6
        p.vx = -p.facing * 2.4
        p.fallFrom = p.y
        p.grabCD = CFG.GRAB_COOLDOWN + 6
        g.events.push({ type: 'jump', hang: true })
        return
    }
    if (inp.up) {
        p.state = 'climb'
        p.climbT = 0
        p.climbFromY = p.y
        p.climbFromX = p.x
        g.events.push({ type: 'climb' })
        return
    }
    if (inp.down) {
        p.state = 'fall'
        p.vy = 1
        p.fallFrom = p.y
        p.grabCD = CFG.GRAB_COOLDOWN
        g.events.push({ type: 'drop' })
        return
    }
    // shimmy along the ledge edge — the wall asks: the shimmy never presses
    // the body past the face it hangs on (#8221; the catch's own press is the
    // climb's pull-in to answer, the shimmy must not deepen it)
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0)
    if (dir !== 0) {
        let nx = clamp(p.x + dir * 0.7, p.hangX - 9, p.hangX + 9)
        const faceX = p.facing > 0 ? p.hangCol * CFG.TILE : (p.hangCol + 1) * CFG.TILE
        if (p.facing > 0) nx = Math.min(nx, faceX - CFG.BODY_W / 2)
        else nx = Math.max(nx, faceX + CFG.BODY_W / 2)
        p.x = nx
    }
    p.vx = 0
}

function stepClimb(g) {
    const p = g.p
    const T = CFG.TILE
    p.climbT++
    const k = clamp(p.climbT / CFG.CLIMB_TICKS, 0, 1)
    const topY = p.hangRow * T
    // the tuck-and-swing (#8221): the old path slid the body over the corner
    // while the feet were still below the ledge top — a few px of the body
    // swept the stone at speed. The climb is now three beats on the sim's own
    // clock: pull in (the body's edge settles half a pixel clear of the wall
    // face — the catch's press comes out first), rise (the feet climb beside
    // the column, never crossing it, until they are at the ledge top), and
    // swing (the body crosses the corner above the stone to the stand). The
    // body never intersects the ledge it climbs.
    const side = p.facing >= 0 ? 1 : -1
    const faceX = side > 0 ? p.hangCol * T : (p.hangCol + 1) * T
    const safeX = faceX - side * (CFG.BODY_W / 2 + 0.5)
    const landX = clamp(p.climbFromX, p.hangCol * T + CFG.BODY_W / 2 + 2, (p.hangCol + 1) * T - CFG.BODY_W / 2 - 2)
    // pull-in over the first quarter, ease-out — the press leaves fast
    const pk = clamp(k / 0.25, 0, 1)
    const px = 1 - (1 - pk) * (1 - pk)
    // rise over the first 62% — smoothstep, the feet to the ledge top
    const rk = clamp(k / 0.62, 0, 1)
    const re = rk * rk * (3 - 2 * rk)
    p.x = p.climbFromX + (safeX - p.climbFromX) * px
    p.y = p.climbFromY + (topY - 3 - p.climbFromY) * re
    if (k > 0.62) {
        // swing over: the feet stay at or above the stone the whole crossing
        const sk = (k - 0.62) / 0.38
        const se = sk * sk * (3 - 2 * sk)
        p.x = safeX + (landX - safeX) * se
        p.y = topY - 3 + 3 * se
    }
    if (p.climbT >= CFG.CLIMB_TICKS) {
        p.y = topY - 0.01
        p.x = landX
        p.state = 'idle'
        p.onGround = true
        p.vx = 0
        p.vy = 0
        g.events.push({ type: 'climbed' })
    }
}

// ---- #13211: the swim (the pool's second law) ---------------------------------
// Water in the 1989 original is a space the prince moves THROUGH — the pools
// are swum, not stood in (#8396 pinned the catch; this is the motion). The
// swim state owns the grounded-in-water body: the float line (feet SWIM_SINK
// under the surface's top row, head and shoulders above), the stroke's pace
// and build, the drag that bleeds a fast entry, and no jump and no blade —
// the swimmer's grammar is the stroke alone. The two ways out are the pool's
// own: an open rim steps out (the body leaves the water, gravity closes the
// gap and the floor math reads it soft), and a face with a reachable rim
// answers the climb-out — one arm's pull, the ledge climb's rise-beside-then-
// swing-over grammar (#8221), shortened to the water's edge. The wade is
// dead: waterAt grounds him here, and step()'s arbitration is the one door
// in.

// can the prince stand here? The climb-out's drop-zone ask (#8262's shape):
// the box the body will settle into on the rim must be clear of stone — a
// climb-out onto a spike run is a death the beat would hand him, and a catch
// the world cannot receive is no catch.
function standClear(g, x, topY) {
    const l = x - CFG.BODY_W / 2 + 3
    const r = x + CFG.BODY_W / 2 - 3
    const r0 = Math.floor((topY - CFG.BODY_H) / CFG.TILE)
    const r1 = Math.floor((topY - 0.01) / CFG.TILE)
    for (let c = Math.floor(l / CFG.TILE); c <= Math.floor(r / CFG.TILE); c++) {
        for (let row = r0; row <= r1; row++) {
            if (isSolid(g, c, row)) return false
        }
    }
    return true
}

function stepSwim(g, inp) {
    const p = g.p
    const T = CFG.TILE
    // the stroke steers (the blade is sheathed — no swing roots a swimmer)
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0)
    if (dir !== 0) p.facing = dir

    // horizontal: the stroke's build and top pace; a fast entry bleeds to the
    // stroke's pace under the water's drag — no instant clamp, the plunk reads
    if (dir !== 0) {
        p.vx += dir * CFG.SWIM_ACCEL
        if (sign(p.vx) === dir && Math.abs(p.vx) > CFG.SWIM_MAX) {
            p.vx -= dir * Math.min(CFG.SWIM_DRAG, Math.abs(p.vx) - CFG.SWIM_MAX)
        }
    } else if (Math.abs(p.vx) <= CFG.FRICTION) p.vx = 0
    else p.vx -= sign(p.vx) * CFG.FRICTION

    // the climb-out ask: pressing a face whose rim stands one arm's pull
    // above the feet — the ledge top's own window (solid, open above), the
    // drop zone clear. No reachable rim: press the face and reverse — the
    // pool's open edge is never far, and a press is not a soft-lock.
    if (dir !== 0) {
        const side = dir
        const col = Math.floor((p.x + side * (CFG.BODY_W / 2 + 4)) / T)
        if (col >= 0 && col < g.W) {
            const r0 = Math.floor((p.y - CFG.BODY_H) / T)
            const r1 = Math.floor(p.y / T)
            for (let row = r0; row <= r1; row++) {
                if (!isSolid(g, col, row)) continue
                if (isSolid(g, col, row - 1)) continue          // not a ledge top
                const topY = row * T
                if (topY < p.y - T - 6 || topY > p.y - 6) continue   // one arm's pull
                const landX = clamp(p.x, col * T + CFG.BODY_W / 2 + 2, (col + 1) * T - CFG.BODY_W / 2 - 2)
                if (!standClear(g, landX, topY)) continue
                p.state = 'climbout'
                p.climboutT = 0
                p.climboutFromX = p.x
                p.climboutFromY = p.y
                p.climboutTopY = topY
                p.climboutLandX = landX
                p.vx = 0
                p.vy = 0
                g.events.push({ type: 'climbout' })
                return
            }
        }
    }

    moveX(g, p.vx)

    // the float line: the topmost water row over the body's columns; the feet
    // ease to SWIM_SINK under it and the water holds him (vy never builds —
    // the surface is his floor)
    const c0 = Math.floor((p.x - CFG.BODY_W / 2) / T)
    const c1 = Math.floor((p.x + CFG.BODY_W / 2) / T)
    let surf = -1
    for (let c = c0; c <= c1; c++) {
        const r = waterTopRow(g, c)
        if (r >= 0 && (surf < 0 || r < surf)) surf = r
    }
    if (surf >= 0) {
        const floatY = surf * T + CFG.SWIM_SINK
        p.y += (floatY - p.y) * 0.2
        p.vy = 0
    }
    p.onGround = true

    // the step-out: the body is out of the water — the float ends, gravity
    // closes the last gap to the floor (a short fall the floor math reads
    // soft — the pool's catch never left him)
    if (!waterAt(g)) {
        p.state = 'fall'
        p.onGround = false
        p.fallFrom = p.y
        p.vy = 0
    }
}

// the climb-out beat (#13211): the pool's rim, worn as the ledge climb's own
// grammar — rise beside the column over the first 55% (the feet climb in the
// water course, never crossing the stone), then swing over the rim above it.
// CLIMBOUT_TICKS is one short beat: the pull is an arm's, not a wall's.
function stepClimbout(g) {
    const p = g.p
    p.climboutT++
    const k = clamp(p.climboutT / CFG.CLIMBOUT_TICKS, 0, 1)
    const topY = p.climboutTopY
    const rk = clamp(k / 0.55, 0, 1)
    const re = rk * rk * (3 - 2 * rk)
    p.y = p.climboutFromY + (topY - 3 - p.climboutFromY) * re
    p.x = p.climboutFromX
    if (k > 0.55) {
        const sk = (k - 0.55) / 0.45
        const se = sk * sk * (3 - 2 * sk)
        p.x = p.climboutFromX + (p.climboutLandX - p.climboutFromX) * se
        p.y = topY - 3 + 3 * se
    }
    if (p.climboutT >= CFG.CLIMBOUT_TICKS) {
        p.y = topY - 0.01
        p.x = p.climboutLandX
        p.state = 'idle'
        p.onGround = true
        p.vx = 0
        p.vy = 0
    }
}

// ---- ground and air ----------------------------------------------------------

function stepAirOrGround(g, inp, jumpEdge) {
    const p = g.p
    // a swing roots the prince (facing locked, no steering) and Block is a
    // stance: standing ground, no walking into the blade's face
    const striking = p.strikeT > 0
    const dir = (striking || p.block) ? 0 : (inp.right ? 1 : 0) - (inp.left ? 1 : 0)
    if (dir !== 0) p.facing = dir

    // horizontal: run builds, reverse skids, air keeps a little steer
    if (dir !== 0) {
        const reversing = sign(p.vx) === -dir && Math.abs(p.vx) > 0.5
        const a = p.onGround ? (reversing ? CFG.SKID : CFG.RUN_ACCEL) : CFG.AIR_ACCEL
        p.vx += dir * a
        if (sign(p.vx) === dir && Math.abs(p.vx) > CFG.RUN_MAX) p.vx = dir * CFG.RUN_MAX
    } else if (p.onGround) {
        if (Math.abs(p.vx) <= CFG.FRICTION) p.vx = 0
        else p.vx -= sign(p.vx) * CFG.FRICTION
    }

    // jump — hold to fly farther (variable gravity while rising). No jump
    // out of a swing: the blade is committed until it recovers.
    if (jumpEdge && p.onGround && !striking) {
        p.vy = -CFG.JUMP_V
        p.onGround = false
        p.state = 'jump'
        p.fallFrom = p.y
        g.events.push({ type: 'jump' })
    }

    const grav = CFG.GRAV * (p.vy < 0 && inp.jump ? CFG.JUMP_HOLD_G : 1)
    p.vy = Math.min(p.vy + grav, CFG.VMAX_FALL)

    const wasGround = p.onGround
    const yBefore = p.y
    moveX(g, p.vx)
    const landed = moveY(g, p.vy)

    if (landed) {
        if (wasGround || p.state === 'run' || p.state === 'idle') {
            // already walking this floor — settle, no fall math, no re-land
            p.onGround = true
            p.state = Math.abs(p.vx) > 0.3 ? 'run' : 'idle'
        } else {
            land(g)
        }
    } else {
        // walked or fell off an edge: remember where the fall began
        if (wasGround && !p.onGround && p.state !== 'jump') p.fallFrom = yBefore
        const row = grounded(g)
        p.onGround = row >= 0
        if (p.onGround) {
            // snap to the surface so the floor count is exact (the +1 probe
            // can fire a pixel early; a true two-floor fall must read 2)
            p.y = row * CFG.TILE - 0.01
            if (!wasGround) land(g) // settled onto floor without a downward collision
            else p.state = Math.abs(p.vx) > 0.3 ? 'run' : 'idle'
        } else {
            p.state = p.vy < 0 ? 'jump' : 'fall'
            if (p.vy > 1 && p.grabCD === 0) tryGrab(g)
        }
    }
    if (p.onGround && p.state !== 'dying' && p.state !== 'idle' && p.state !== 'run') {
        p.state = Math.abs(p.vx) > 0.3 ? 'run' : 'idle'
    }

    // the swing's clock: elapsed ticks 1..STRIKE_DUR, the lunge carries the
    // first STRIKE_LUNGE_T of them, and the blade is live on HIT0..HIT1
    if (striking) {
        p.strikeT++
        if (p.strikeT <= CFG.STRIKE_LUNGE_T) moveX(g, p.facing * CFG.STRIKE_LUNGE)
        if (p.strikeT >= CFG.STRIKE_HIT0 && p.strikeT <= CFG.STRIKE_HIT1) strikeHits(g)
        if (p.strikeT >= CFG.STRIKE_DUR) { p.strikeT = 0; p.strikeHitDone = false }
    }
}

// ---- the duel (stage 2b of #7243) --------------------------------------------
//
// The 1989 rules, tick for tick where the old rebuild kept them: the guard
// patrols its post, sees the prince along its own floor, and winds up for
// GUARD_WIND ticks before the blade is out — the wind-up IS the swing (the
// old module counts one countdown and lands the hit on its last ticks), so
// the telegraph is readable and the parry is a timing answer, not a guess.
// A parry (Block held inside the hit window) leaves the guard reeling for
// PARRY_STUN ticks — that is the opening the prince takes. Steel lands inside
// the prince's own window and knocks the guard back; a trade is possible
// (the old module lets a wind-up finish through a hit — so does this one).
// A live guard is also the corridor wall: bodies do not pass bodies.

// may the guard step to nx? A wall, the lip of a ledge or the prince's body
// all answer no — a guard never leaves its floor and never walks the prince.
function guardWalk(g, gd, nx) {
    const dir = sign(nx - gd.x) || gd.dir
    const edge = nx + dir * 10
    const col = Math.floor(edge / CFG.TILE)
    const feetRow = Math.floor((gd.y + 2) / CFG.TILE)
    const bodyRow = Math.floor((gd.y - CFG.BODY_H + 6) / CFG.TILE)
    // stage 3 slice 2: a guard never crosses its room's doorway — the backstop
    // under the patrol clamp and the seen clause
    if (col < gd.room * ROOM_W || col >= (gd.room + 1) * ROOM_W) return true
    if (isSolid(g, col, bodyRow)) return true          // a wall
    if (!isSolid(g, col, feetRow)) return true         // the lip of the floor
    const p = g.p
    if (p.state !== 'dying' && Math.abs(p.y - gd.y) < 8 &&
        Math.abs(p.x - nx) < CFG.BODY_W / 2 + 12 && sign(p.x - gd.x) === dir) return true
    return false
}

// ---- stage 4 slice 4 of #7243: the etiquette (the 1989 gallery law) -----------
// Two guards and one prince: the closest live guard on the prince's floor,
// inside sight, takes the field (the DUELIST); the others ESCORT — they walk
// to a standoff of GUARD_REACH + GUARD_ESCORT past the prince and hold it
// (both ways, #8211), never winding, until the duelist falls and it is
// promoted and takes the field. A swing already in the air is committed: the
// etiquette arbitrates approaches, not blades. Tie → first index (the guards
// array's own order — the post's priority).
export function duelistOf(g) {
    const p = g.p
    if (g.status !== 'play' || p.state === 'dying') return null
    let best = null
    let bestDx = Infinity
    for (const gd of g.guards) {
        if (gd.dead || gd.room !== g.room) continue
        if (Math.abs(p.y - gd.y) >= CFG.TILE * 0.6) continue
        const dx = Math.abs(p.x - gd.x)
        if (dx > CFG.GUARD_SIGHT) continue
        if (dx < bestDx) { bestDx = dx; best = gd }
    }
    return best
}

function stepGuard(g, gd, duelist) {
    if (gd.dead) return
    const p = g.p
    if (gd.hurtT > 0) gd.hurtT--
    const dx = p.x - gd.x
    // stage 3 slice 2: the guard sees only inside its own room — no sight
    // reaches across the doorway into the next room
    const seen = g.status === 'play' && p.state !== 'dying' && gd.room === g.room &&
        Math.abs(p.y - gd.y) < CFG.TILE * 0.6 && Math.abs(dx) <= CFG.GUARD_SIGHT
    switch (gd.state) {
        case 'patrol': {
            if (seen && gd === duelist) { gd.state = 'alert'; g.events.push({ type: 'guardAlert' }); break }
            // stage 4 slice 4: the etiquette — a guard that sees the prince
            // but is not the duelist escorts: the standoff is its whole job
            if (seen && duelist) { gd.state = 'escort'; g.events.push({ type: 'guardEscort' }); break }
            // walk the beat around the post; turn at the bounds, walls and lips
            // — and at the room's doorway (stage 3 slice 2: the patrol is
            // clamped to the guard's own room, so the cut never strands him)
            const roomLo = gd.room * ROOM_W * CFG.TILE + CFG.TILE / 2
            const roomHi = (gd.room + 1) * ROOM_W * CFG.TILE - CFG.TILE / 2
            const lo = Math.max((gd.homeC - CFG.GUARD_PATROL) * CFG.TILE + CFG.TILE / 2, roomLo)
            const hi = Math.min((gd.homeC + CFG.GUARD_PATROL) * CFG.TILE + CFG.TILE / 2, roomHi)
            let nx = gd.x + gd.dir * gd.walk
            if (nx < lo) { nx = lo; gd.dir = 1 }
            else if (nx > hi) { nx = hi; gd.dir = -1 }
            if (guardWalk(g, gd, nx)) gd.dir = -gd.dir
            else gd.x = nx
            gd.facing = gd.dir
            break
        }
        case 'escort': {
            if (!seen) { gd.state = 'patrol'; break }
            // promoted: the duelist fell — the closest escort takes the field
            if (gd === duelist) { gd.state = 'alert'; g.events.push({ type: 'guardAlert' }); break }
            // the standoff: GUARD_REACH + GUARD_ESCORT past the prince — walk
            // to it and hold it, BOTH ways (#8211): an escort that only walked
            // IN stood where the prince closed to — inside its own wind
            // trigger — so the promotion after the duelist's fall wound at
            // point-blank, inside the prince's committed swing's lockout,
            // where no Block could answer it. Held, the promoted escort must
            // cover the ring first: past the swing's 16-tick tail, the window
            // always opens after the blade is sheathed. Never winding: the
            // etiquette waits its turn, and the standoff sits past the
            // prince's own strike reach, so the duel is one cut at a time.
            gd.facing = sign(dx) || gd.facing
            const standoff = CFG.GUARD_REACH + CFG.GUARD_ESCORT
            const gap = Math.abs(dx)
            if (gap !== standoff) {
                const nx = gd.x + (gap > standoff ? gd.facing : -gd.facing) * gd.walk
                if (!guardWalk(g, gd, nx)) gd.x = nx
            }
            break
        }
        case 'alert': {
            if (!seen) { gd.state = 'patrol'; break }
            // stage 4 slice 4: the etiquette arbitrates approaches — an alert
            // guard that is no longer the duelist falls back to the escort.
            // (A wind in the air is the exception: the blade is committed,
            // and wind never re-arbitrates — see below.)
            if (duelist && gd !== duelist) { gd.state = 'escort'; g.events.push({ type: 'guardEscort' }); break }
            gd.facing = sign(dx) || gd.facing
            if (Math.abs(dx) <= CFG.GUARD_REACH) {
                // the wind-up: a readable telegraph before the blade arrives —
                // the guard's 18 ticks, the vizier's 13 (stage 5 slice 1)
                gd.state = 'wind'
                gd.windT = gd.windMax
                g.events.push({ type: 'guardWind', boss: gd.boss })
                break
            }
            if (Math.abs(dx) > CFG.GUARD_REACH - 14) {
                const nx = gd.x + gd.facing * gd.walk
                if (!guardWalk(g, gd, nx)) gd.x = nx
            }
            break
        }
        case 'wind': {
            // the blade tracks the prince through the telegraph (the old
            // module re-faces every tick of the wind-up)
            gd.facing = sign(dx) || gd.facing
            gd.windT--
            if (gd.windT > 0 &&
                gd.windT <= gd.windMax - gd.hit0 &&
                gd.windT >= gd.windMax - gd.hit1 &&
                Math.abs(dx) <= CFG.GUARD_REACH - 4 &&
                Math.abs(p.y - gd.y) < CFG.TILE && p.state !== 'hang') {
                if (p.block && p.onGround) {
                    // parried: the guard reels, open for the riposte
                    gd.state = 'stunned'
                    gd.stunT = CFG.PARRY_STUN
                    gd.windT = 0
                    g.events.push({ type: 'parry' })
                } else if (p.hurtT <= 0) {
                    p.hp--
                    p.hurtT = 26
                    p.vx = sign(p.x - gd.x || gd.facing) * 2.5
                    g.events.push({ type: 'hurt', src: 'guard' })
                    if (p.hp <= 0) die(g, 'guard')
                }
            }
            if (gd.state === 'wind' && gd.windT <= 0) { gd.state = 'cool'; gd.coolT = 0 }
            break
        }
        case 'cool': {
            gd.coolT++
            if (gd.coolT >= gd.coolMax) {
                gd.coolT = 0
                // the wake answers the etiquette: the duelist takes the field
                // again, anyone else escorts (stage 4 slice 4)
                gd.state = seen ? (gd === duelist ? 'alert' : 'escort') : 'patrol'
                if (gd.state === 'escort') g.events.push({ type: 'guardEscort' })
            }
            break
        }
        case 'stunned': {
            // the parry's reward: the guard backs away, blade useless
            gd.stunT--
            const nx = gd.x - gd.facing * 1.2
            if (!guardWalk(g, gd, nx)) gd.x = nx
            if (gd.stunT <= 0) {
                gd.state = seen ? (gd === duelist ? 'alert' : 'escort') : 'patrol'
                if (gd.state === 'escort') g.events.push({ type: 'guardEscort' })
            }
            break
        }
        case 'rage': {
            // #8189: the fury's beat — the blade cancelled, he stands tall
            // facing the prince: readable, hittable, harmless. The wake
            // answers the etiquette like any cool's end.
            gd.facing = sign(dx) || gd.facing
            gd.rageT--
            if (gd.rageT <= 0) {
                gd.state = seen ? (gd === duelist ? 'alert' : 'escort') : 'patrol'
                if (gd.state === 'escort') g.events.push({ type: 'guardEscort' })
            }
            break
        }
    }
}

// ---- stage 4 slice 2 of #7243: the shadow ------------------------------------
// The shadow re-enacts the prince's moves late: it replays the movement
// inputs from SHADOW_DELAY ticks ago on the same grid. It never jumps (it is
// a coward), it drinks phantom flasks — even the ones already taken — falls
// and spikes kill it (dormant in the lair, whose floor is flat and whole by
// law — the first hazard court wakes them), steel passes through it (it is
// not a strike target: strikeHits knows only guards), and its touch kills
// once it has fully woken. In the lair the touch never kills: at the exit
// threshold the shadow peels off the replay and glides to the sheathed
// prince, and the merge folds it back into him (the rebuild's lair law).
function shadowKill(g, why) {
    const s = g.shadow
    s.dead = true
    s.dieT = 0
    s.dieWhy = why
    g.events.push({ type: 'shadowDown', why })
}

// the shadow's own body: the prince's collision laws on a body that never
// jumps — gravity only ever pulls it down, the lair's masonry holds it up
function moveShadowX(g, s, nx) {
    if (nx === s.x) return
    const dx = nx - s.x
    s.x = nx
    const t = s.y - CFG.BODY_H + 6
    const b = s.y - 2
    const r0 = Math.floor(t / CFG.TILE)
    const r1 = Math.floor(b / CFG.TILE)
    if (dx > 0) {
        const c = Math.floor((s.x + CFG.BODY_W / 2) / CFG.TILE)
        for (let r = r0; r <= r1; r++) {
            if (isSolid(g, c, r)) { s.x = c * CFG.TILE - CFG.BODY_W / 2 - 0.01; s.vx = 0; return }
        }
    } else {
        const c = Math.floor((s.x - CFG.BODY_W / 2) / CFG.TILE)
        for (let r = r0; r <= r1; r++) {
            if (isSolid(g, c, r)) { s.x = (c + 1) * CFG.TILE + CFG.BODY_W / 2 + 0.01; s.vx = 0; return }
        }
    }
}

function stepShadow(g, inp) {
    // the replay buffer: every play tick pushes the prince's directional
    // input; the shadow reads the entry SHADOW_DELAY ticks old. The buffer is
    // not fed through dying/clear — every load resets it anyway.
    g.hist.push({ left: !!inp.left, right: !!inp.right })
    if (g.hist.length > CFG.SHADOW_DELAY + 400) g.hist.splice(0, g.hist.length - CFG.SHADOW_DELAY - 400)
    const s = g.shadow
    if (!s || g.status !== 'play') return
    if (s.dead) { s.dieT++; return }

    const replay = g.hist[g.hist.length - 1 - CFG.SHADOW_DELAY]
    const dirIn = replay ? (replay.right ? 1 : 0) - (replay.left ? 1 : 0) : 0
    if (dirIn !== 0) {
        s.facing = dirIn
        if (Math.abs(s.vx) < CFG.SHADOW_WALK) s.vx = clamp(s.vx + CFG.RUN_ACCEL * dirIn, -CFG.SHADOW_WALK, CFG.SHADOW_WALK)
        else s.vx = sign(s.vx) * Math.max(CFG.SHADOW_WALK, Math.abs(s.vx) - CFG.FRICTION)
    } else if (s.onGround) {
        s.vx = Math.abs(s.vx) < CFG.FRICTION ? 0 : s.vx - CFG.FRICTION * sign(s.vx)
    }
    moveShadowX(g, s, s.x + s.vx)
    // gravity — the shadow never jumps, so it only ever falls
    s.vy = Math.min(s.vy + CFG.GRAV, CFG.VMAX_FALL)
    s.onGround = false
    s.y += s.vy
    const l = s.x - CFG.BODY_W / 2 + 3
    const r = s.x + CFG.BODY_W / 2 - 3
    if (s.vy > 0) {
        const row = Math.floor(s.y / CFG.TILE)
        for (let c = Math.floor(l / CFG.TILE); c <= Math.floor(r / CFG.TILE); c++) {
            if (isSolid(g, c, row)) { s.y = row * CFG.TILE - 0.01; s.vy = 0; s.onGround = true; break }
        }
    }
    // the void law on its own feet: a fall is its death (dormant in the lair)
    if (s.y > g.H * CFG.TILE + 64) { shadowKill(g, 'fall'); return }

    // phantom flasks: the shadow drinks even the ones already taken (the
    // rebuild's law) — the lair's red is its heal; a future court's blue is
    // its death, not yours
    const stand = Math.floor(s.y / CFG.TILE)
    for (const pot of g.pots) {
        if (pot.shadowTaken) continue
        if (Math.abs(s.x - (pot.c + 0.5) * CFG.TILE) < CFG.BODY_W / 2 + CFG.FLASK_REACH &&
            Math.abs(stand - pot.r) <= 1) {
            pot.shadowTaken = true
            g.events.push({ type: 'shadowDrink', kind: pot.type })
            if (pot.type === 'b') { s.hp -= 1; if (s.hp <= 0) { shadowKill(g, 'poison'); return } }
            else if (pot.type === 'r' || pot.type === '+') s.hp = Math.min(s.maxHP, s.hp + 1)
        }
    }
    // its own hazards: standing on spikes kills it (dormant in the lair)
    if (s.onGround) {
        const fc = Math.floor(s.x / CFG.TILE)
        if (g.level.solid[stand * g.W + fc] === 2) { shadowKill(g, 'spikes'); return }
    }

    // the gait — the prince's clip vocabulary, read off its own pace
    s.animT++
    if (s.onGround) s.anim = Math.abs(s.vx) > 0.2 ? (Math.abs(s.vx) > 2.2 ? 'run' : 'walk') : 'idle'
    else s.anim = s.vy < 0 ? 'jump' : 'fall'

    // the lair threshold: the shadow peels off the replay and glides to the
    // sheathed prince — a shadow does not obey stone (the glide ignores the
    // masonry; the rebuild's +6)
    const p = g.p
    if (g.level.merge && g.room === Math.floor(g.level.exit.c / ROOM_W)) {
        s.x += sign(p.x - s.x) * CFG.SHADOW_ASSIST
    }
    // the touch: death — or, in the lair, the merge that ends the court. Only
    // once fully awake (bornAt + delay): a freshly seeped-in shadow is inert
    // even standing inside the prince.
    if (g.tick > s.bornAt + CFG.SHADOW_DELAY &&
        Math.abs(s.x - p.x) < CFG.MERGE_RANGE && Math.abs(s.y - p.y) < CFG.TILE) {
        if (g.level.merge) {
            s.dead = true
            s.dieT = 0
            s.dieWhy = 'merge'
            g.merged = true
            g.events.push({ type: 'merge' })
        } else if (p.state !== 'dying') {
            die(g, 'shadow')
        }
    }
}

// the prince's swing, resolved inside stepAirOrGround's tick: the hit window
// is STRIKE_HIT0..STRIKE_HIT1 elapsed ticks, one guard per swing (the old
// module's atkHitDone), and a downed guard stays down.
function strikeHits(g) {
    const p = g.p
    if (p.strikeHitDone) return
    for (const gd of g.guards) {
        if (gd.dead) continue
        if (Math.abs(gd.y - p.y) >= CFG.TILE) continue
        const dx = gd.x - p.x
        if (Math.abs(dx) > CFG.STRIKE_REACH || sign(dx) !== p.facing) continue
        p.strikeHitDone = true
        gd.hp--
        gd.hurtT = 24
        // the knockback asks blocked() — 8 px into a wall simply does not move
        // (stage 3 slice 2: and a guard never leaves its room — the doorway
        // holds even against a blow)
        const dir = sign(dx) || p.facing
        const nx = gd.x + dir * 8
        const col = Math.floor((nx + dir * 10) / CFG.TILE)
        const row = Math.floor((gd.y - 2) / CFG.TILE)
        const inRoom = col >= gd.room * ROOM_W && col < (gd.room + 1) * ROOM_W
        if (!isSolid(g, col, row) && inRoom) gd.x = nx
        g.events.push({ type: 'guardHit', hp: gd.hp })
        // #8189: the fury at three hearts — the vizier's second phase, once
        // per fight. The beat cancels any blade in the air (a phase flip
        // landing mid-swing would re-rule a committed blade — the parry's
        // stun is the precedent), and the numbers swap with it, so the next
        // wind is the shorter fuse. Zero still belongs to the fall below.
        if (gd.boss && !gd.phase2 && gd.hp > 0 && gd.hp <= CFG.JAFFAR_PHASE2_HP) {
            gd.phase2 = true
            gd.state = 'rage'
            gd.rageT = CFG.RAGE_BEAT
            gd.windT = 0
            gd.coolT = 0
            gd.stunT = 0
            gd.windMax = CFG.JAFFAR2_WIND
            gd.hit0 = CFG.JAFFAR2_HIT0
            gd.hit1 = CFG.JAFFAR2_HIT1
            gd.coolMax = CFG.JAFFAR2_COOL
            gd.walk = CFG.JAFFAR2_WALK
            g.events.push({ type: 'jaffarPhase2' })
        }
        if (gd.hp <= 0) {
            gd.dead = true
            gd.state = 'dead'
            g.events.push({ type: 'guardDown', boss: gd.boss })
        }
        return
    }
}

// ---- the step -----------------------------------------------------------------

export function step(g, inp = {}) {
    if (g.status !== 'play') {
        g.statusT++
        if (g.status === 'dying' && g.statusT > CFG.DYING_TICKS) reloadLevel(g)
        if (g.status === 'clear' && g.statusT > CFG.CLEAR_TICKS) advance(g)
        g.tick++
        return
    }
    const p = g.p
    g.tick++

    // the hour owns everything — it runs through deaths and restarts alike.
    // Sunrise, though, ends the run: 'lost' is terminal (the original's rule),
    // while a death merely restarts the court with the hour still draining.
    g.clock--
    if (g.clock <= 0) {
        g.clock = 0
        g.status = 'lost'
        g.statusT = 0
        p.state = 'dying'
        p.deathReason = 'time'
        p.vx = 0
        p.vy = 0
        g.events.push({ type: 'die', why: 'time' })
        return
    }

    const jumpEdge = !!inp.jump && !p.jumpHeld
    p.jumpHeld = !!inp.jump
    if (p.hurtT > 0) p.hurtT--
    if (p.grabCD > 0) p.grabCD--
    if (p.drinkT > 0) p.drinkT--
    if (p.flip > 0) p.flip--

    // stage 2b: the second verb. Strike is edge-triggered (X / B) and roots
    // the prince; Block is the grounded Up stance — held inside the guard's
    // hit window it parries, and a parry is the opening. Both are read before
    // the state branch so every grounded state obeys them.
    const strikeEdge = !!inp.strike && !p.strikeHeld
    p.strikeHeld = !!inp.strike
    const groundedIdle = p.state !== 'hang' && p.state !== 'climb' && p.state !== 'climbout' && p.state !== 'dying'
    // #13211 — the swimmer's blade stays sheathed: no strike and no block
    // stance in the water (the 1989 swim grammar — the stroke is the only
    // verb there). The ask reads the body's own box, so the pool's columns
    // gate exactly as the water reads them.
    const inWater = waterAt(g)
    p.block = !!inp.up && p.onGround && p.strikeT === 0 && groundedIdle && !inWater
    if (strikeEdge && p.onGround && p.strikeT === 0 && groundedIdle && !inWater) {
        p.strikeT = 1
        p.strikeHitDone = false
        p.block = false
        g.events.push({ type: 'strike' })
    }

    if (p.state === 'hang') stepHang(g, inp, jumpEdge)
    else if (p.state === 'climb') stepClimb(g)
    else if (p.state === 'climbout') stepClimbout(g)
    else if (p.state === 'swim') stepSwim(g, inp)
    else if (p.state === 'dying') { /* handled by status */ }
    else stepAirOrGround(g, inp, jumpEdge)

    // #13211 — the pool's second law's one door in: grounded in water with a
    // sheathed blade, the wade dies and the stroke takes the body. The
    // arbitration sits after the dispatch so the landing branch's own settle
    // (and the fall's catch) feed it the same tick; a swing in the air keeps
    // its commitment (the no-jump-out-of-a-swing law, extended to the water).
    if (g.status === 'play' && p.state !== 'dying' && p.state !== 'swim' &&
        p.state !== 'climbout' && p.onGround && p.strikeT === 0 && waterAt(g)) {
        p.state = 'swim'
        p.vy = 0
        g.events.push({ type: 'swim' })
    }

    // stage 2a's two teeth: below the grid is the void (a hole in the floor
    // row is a bottomless shaft), and a spike is solid but lethal on touch.
    // Both are checked here so every state — run, fall, hang, climb — obeys.
    // Stage 4 slice 3 adds the third tooth: the chomper's cell is open air,
    // but standing on it while the jaws are down slices (the rebuild's rule).
    if (g.status === 'play' && p.state !== 'dying') {
        if (p.y > g.H * CFG.TILE) die(g, 'void')
        else if (spikeAt(g)) die(g, 'spike')
        else if (chompAt(g)) die(g, 'chomper')
    }

    // stage 3 slice 3: the magic mirror. The glass is not solid — the prince
    // walks THROUGH its tile (the rebuild's MIRROR is not in SOLIDISH) — and
    // stepping into it carries him to the far side 'M', once per court entry.
    // The reach is the rebuild's mirrorReach (24 px from the glass's centre),
    // the row gate the flask's own (|stand − r| ≤ 1). It fires after the void
    // and the spikes (a fall through the floor row is still a death) and
    // before the room chain — the far side may be another room, and the flip
    // rides the same tick.
    if (g.level.mirrors.length && !g.mirrorUsed && g.status === 'play' && p.state !== 'dying') {
        for (const m of g.level.mirrors) {
            if (Math.abs(p.x - (m.c + 0.5) * CFG.TILE) < CFG.MIRROR_REACH &&
                Math.abs(Math.floor(p.y / CFG.TILE) - m.r) <= 1) {
                p.x = (m.to.c + 0.5) * CFG.TILE
                p.y = (m.to.r + 1) * CFG.TILE
                p.vx = 0
                p.vy = 0
                p.state = 'idle'
                p.onGround = true
                p.fallFrom = p.y
                g.mirrorUsed = true
                g.events.push({ type: 'mirror' })
                break
            }
        }
    }

    // stage 3 slice 2: the room chain. The prince's centre column crossing a
    // room line flips the court — one event per crossing, and from this tick
    // the sim's room is the truth; the camera is allowed to lag it by the
    // slab slam's cover (index.jsx arms the slam, art.js cuts under it).
    if (g.status === 'play' && p.state !== 'dying') {
        const room = Math.min(g.nRooms - 1, Math.max(0, Math.floor(p.x / (ROOM_W * CFG.TILE))))
        if (room !== g.room) {
            g.events.push({ type: 'room', room, from: g.room })
            g.room = room
        }
    }

    // stage 3 slice 1: the flasks. Walking within grab range on the pot's
    // floor row takes it — the 1989 rebuild's geometry, verbatim: |dx| < the
    // body half-width plus FLASK_REACH, and |stand − pot.r| ≤ 1, with NO
    // onGround check (a jump two floors above reads |Δrow| ≥ 2 — clean air,
    // which is what lets the brain hop the poison; its hop window is measured
    // against EX's longer jump so the radius crossing happens near the apex).
    if (g.status === 'play' && p.state !== 'dying') {
        const stand = Math.floor(p.y / CFG.TILE)
        for (const pot of g.pots) {
            if (pot.taken || p.state === 'dying') continue
            if (Math.abs(p.x - (pot.c + 0.5) * CFG.TILE) < CFG.BODY_W / 2 + CFG.FLASK_REACH &&
                Math.abs(stand - pot.r) <= 1) {
                pot.taken = true
                p.drinkT = CFG.DRINK_TICKS
                g.events.push({ type: 'flask', kind: pot.type })
                if (pot.type === 'r') p.hp = Math.min(p.maxHP, p.hp + 1)
                else if (pot.type === '+') { p.maxHP += 1; p.hp += 1 }
                else if (pot.type === 'b') {
                    p.hp -= 1
                    if (p.hp <= 0) die(g, 'poison')
                }
                // stage 6 of #8201: the upside-down — the rebuild's flip law,
                // verbatim: the turn is the art's; the sim only keeps the count
                else if (pot.type === 'u') p.flip = CFG.FLIP_TICKS
            }
        }
    }

    // stage 4 slice 3: the princess's mouse, the raise button's gate and the
    // chomper's schedule. The mouse thinks with the guards (it is a body on
    // the walk row); the gate climbs while the prince stands on the button or
    // the mouse holds it, and falls — slowly — once released (the rebuild's
    // retreat, the law that makes "the door is up — race the close" real).
    // The chomper's warn whine leads its snap by CHOMP_WARN_LEAD; both fire in
    // the chomper's own room, as the rebuild's chompWarn does.
    stepMouse(g)
    // stage 4 slice 4: the drop-button's slam. A 'k' court's gate retreats at
    // GATE_FALL once released (the rebuild's slow retreat — the door stays up
    // long enough to race); a 'd' court's gate does NOT retreat: the moment
    // the hold leaves it, it SLAMS shut (gateOpen → 0, a gateSlam event). The
    // slam is the law that makes a holder that never leaves necessary — the
    // no-escape court's mouse parks on the drop-button and holds it for the
    // rest of the court, as the princess's mouse holds the raise.
    const kBtn = g.level.button
    const dBtn = g.level.dropButton
    if (kBtn || dBtn) {
        // the mouse's hold counts for the button it parked on (holds is law in
        // real play — stepMouse always sets it; the null-tolerant read keeps
        // the white-boxed pins of the slice-3 contract honest)
        const mouseOn = (b) => g.mouse && g.mouse.onButton &&
            (g.mouse.holds == null || g.mouse.holds === b.kind)
        const onBtn = (b) => !!b && (mouseOn(b) ||
            (Math.floor(g.p.x / CFG.TILE) === b.c && Math.floor((g.p.y - 1) / CFG.TILE) === b.r &&
                g.p.state !== 'dying'))
        const held = onBtn(kBtn) || onBtn(dBtn)
        const was = g.gateOpen
        if (held) g.gateOpen = Math.min(1, was + CFG.GATE_RISE)
        else if (dBtn) {
            g.gateOpen = 0
            if (was > 0) g.events.push({ type: 'gateSlam' })
        } else g.gateOpen = Math.max(0, was - CFG.GATE_FALL)
        if (was < CFG.GATE_OPEN && g.gateOpen >= CFG.GATE_OPEN) g.events.push({ type: 'gate' })
        if (was >= CFG.GATE_OPEN && g.gateOpen < CFG.GATE_OPEN) g.events.push({ type: 'gateShut' })
    }
    for (const ch of g.chomps) {
        if (ch.room !== g.room) continue
        const ph = (g.tick + ch.phase) % CFG.CHOMP_PERIOD
        if (ph === CFG.CHOMP_WAIT - CFG.CHOMP_WARN_LEAD) g.events.push({ type: 'chompWarn', c: ch.c, r: ch.r })
        else if (ph === CFG.CHOMP_WAIT) g.events.push({ type: 'chomp', c: ch.c, r: ch.r })
    }

    // stage 4 slice 4: the trapdoor field. The prince's weight on an unopened
    // plank starts the warn — one trapWarn, TRAP_WARN ticks of wobble — and
    // the plank gives way (trapDrop) when the warn completes: the cell becomes
    // a hole in the floor row, and under the void rule a bottomless shaft.
    // The plank bears the prince's weight ONLY: step off during the warn and
    // the wobble resets — the plank holds. A prince who keeps walking crosses
    // the field (every plank he steps off holds); one who stands still on a
    // warning plank falls when it opens under him — the warn is his chance.
    if (g.traps.length && g.status === 'play' && p.state !== 'dying') {
        const fc = Math.floor(p.x / CFG.TILE)
        const fr = Math.floor((p.y + 1) / CFG.TILE)
        for (const t of g.traps) {
            if (t.open) continue
            if (p.onGround && t.c === fc && t.r === fr) {
                if (t.warnT === 0) g.events.push({ type: 'trapWarn', c: t.c, r: t.r })
                t.warnT++
                if (t.warnT >= CFG.TRAP_WARN) {
                    t.open = true
                    t.warnT = 0
                    g.events.push({ type: 'trapDrop', c: t.c, r: t.r })
                }
            } else if (t.warnT > 0) {
                t.warnT = 0
            }
        }
    }

    // stage 2b: the duel. Guards think after the prince moves, and a live
    // guard is the corridor wall — bodies do not pass bodies (the 1989
    // corridor; EX's own bodies answer to it). A hang or climb is over the
    // guard's head, and a different floor is out of arm's reach.
    // stage 4 slice 4: the etiquette arbitrates once per tick — the closest
    // engaged guard takes the field, the others escort (duelistOf, above).
    const duelist = duelistOf(g)
    for (const gd of g.guards) stepGuard(g, gd, duelist)
    for (const gd of g.guards) {
        if (gd.dead || p.state === 'dying' || p.state === 'hang' || p.state === 'climb') continue
        if (Math.abs(p.y - gd.y) >= 8) continue
        const dx = p.x - gd.x
        const sep = CFG.BODY_W / 2 + 10
        if (Math.abs(dx) >= sep) continue
        const side = sign(dx) || -gd.facing
        const nx = gd.x + side * sep
        // the push asks blocked() — never shove the prince into stone
        const col = Math.floor((nx + side * (CFG.BODY_W / 2 + 1)) / CFG.TILE)
        const row = Math.floor((p.y - 2) / CFG.TILE)
        if (!isSolid(g, col, row)) {
            p.x = nx
            if (sign(p.vx) === -side) p.vx = 0
        }
    }

    // stage 4 slice 2: the shadow thinks after the prince and the guards —
    // it re-enacts them, so it must see their latest tick first
    stepShadow(g, inp)

    // the exit door: reach it on foot and the court is cleared — in the lair
    // the door answers only the merged prince (stage 4 slice 2), in a button
    // court it answers only a gate at GATE_OPEN or more (stage 4 slice 3; the
    // drop-button court keeps the same barred-door law, stage 4 slice 4), and
    // in the throne room it answers only the vizier's fall (stage 5 slice 1):
    // the story beat is the mechanic, not decoration, in all of them
    if (g.status === 'play' && p.state !== 'dying' && !(g.level.merge && !g.merged) &&
        !(g.level.boss && g.guards.some((gd) => gd.boss && !gd.dead)) &&
        ((!g.level.button && !g.level.dropButton) || g.gateOpen >= CFG.GATE_OPEN)) {
        const ec = g.level.exit.c
        const er = g.level.exit.r
        const l = p.x - CFG.BODY_W / 2
        const r = p.x + CFG.BODY_W / 2
        const t = p.y - CFG.BODY_H
        if (r > ec * CFG.TILE + 8 && l < (ec + 1) * CFG.TILE - 8 &&
            p.y > er * CFG.TILE + 4 && t < (er + 1) * CFG.TILE) {
            g.status = 'clear'
            g.statusT = 0
            p.vx = 0
            g.events.push({ type: 'clear' })
        }
    }
}

// ---- read-outs ------------------------------------------------------------------

export function clockText(g) {
    const s = Math.max(0, g.clock)
    const m = Math.floor(s / 3600)
    const sec = Math.floor((s % 3600) / 60)
    return `${m}:${String(sec).padStart(2, '0')}`
}

export function stateHash(g) {
    const p = g.p
    const s = `${g.tick}|${g.clock}|${g.status}|${g.mirrorUsed ? 1 : 0}|${g.levelIndex}|${p.x.toFixed(2)}|${p.y.toFixed(2)}|${p.vx.toFixed(2)}|${p.vy.toFixed(2)}|${p.hp}|${p.maxHP}|${p.drinkT}|${p.flip}|${p.state}|${p.facing}|${p.hangCol}|${p.hangRow}|${p.climbT}|${p.deathReason || ''}|${p.strikeT}|${p.block ? 1 : 0}|${g.pots.map((pot) => (pot.taken ? 1 : 0)).join('')}|${g.guards.map((gd) => `${gd.state}${gd.hp}${gd.dead ? 1 : 0}${gd.x.toFixed(2)}${gd.windT}${gd.coolT}${gd.stunT}${gd.hurtT}${gd.dir}${gd.phase2 ? 1 : 0}${gd.rageT}`).join(',')}|${g.merged ? 1 : 0}|${g.shadow ? `${g.shadow.dead ? 1 : 0}${g.shadow.dieWhy}${g.shadow.x.toFixed(2)}${g.shadow.y.toFixed(2)}${g.shadow.hp}${g.shadow.animT}` : ''}|${g.gateOpen.toFixed(3)}|${g.mouse ? `${g.mouse.onButton ? 1 : 0}${g.mouse.x.toFixed(2)}${g.mouse.dir}` : ''}|${g.traps.map((t) => `${t.warnT}${t.open ? 1 : 0}`).join('')}`
    let h = 5381
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
    return h >>> 0
}

// deep enough for the DebugKit's prognosis: the level grid is shared (never
// mutated), the prince, the guards, the flasks, the shadow and the clock are
// copied, events are dropped. The pots are copied per-run — a prognosis must
// not drink them — and the shadow's replay buffer is sliced, not shared (the
// prognosis pushes every tick; the live game's timeline must not move).
export function cloneGame(g) {
    return { ...g, p: { ...g.p }, guards: g.guards.map((gd) => ({ ...gd })), pots: g.pots.map((pot) => ({ ...pot })), shadow: g.shadow ? { ...g.shadow } : null, hist: g.hist.slice(), mouse: g.mouse ? { ...g.mouse } : null, chomps: g.chomps.map((ch) => ({ ...ch })), traps: g.traps.map((t) => ({ ...t })), events: [] }
}

export { LEVELS }