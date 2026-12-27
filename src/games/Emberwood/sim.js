// EMBERWOOD — pure deterministic simulation. No DOM, no THREE, no Math.random.
// All randomness flows from the seed (mulberry32). The renderer, the contract,
// the attract bot and the Node harness all drive THIS module.
//
// pad input (computed by the shell from keys/contract pad):
//   { lx, ly, aHeld, aPressed, aReleased, bPressed, cPressed }
// Units: world px; TS=16 tiles; screens 16x11 tiles.

import { SCREENS, TS, SW, SH, tileAt, isSolidTile, SHOP, SECRET_SHOP } from './world.js'

const FIXED = 1000 / 60

export function mulberry32(seed) {
    let a = seed >>> 0
    return function () {
        a |= 0; a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const ENEMY_SPEC = {
    cinderling: { hp: 2, w: 11, h: 11, dmg: 1 },
    bat: { hp: 1, w: 10, h: 8, dmg: 1 },
    spitter: { hp: 2, w: 12, h: 12, dmg: 1 },
    husk: { hp: 3, w: 13, h: 13, dmg: 1 },
    wisp: { hp: 1, w: 10, h: 10, dmg: 1, phase: true },
    sprig: { hp: 1, w: 10, h: 10, dmg: 1 },
    tuskroot: { hp: 3, w: 12, h: 10, dmg: 1 },
    pod: { hp: 2, w: 11, h: 11, dmg: 1 },
    maw: { hp: 8, w: 26, h: 26, dmg: 1, boss: 1 },
    wyrm: { hp: 6, w: 22, h: 22, dmg: 1, boss: 2 },
    king: { hp: 10, w: 26, h: 26, dmg: 1, boss: 3 },
    hawk: { hp: 9, w: 20, h: 16, dmg: 1, boss: 4 },
}

const HERO = { w: 10, h: 8, speed: 1.45 }

// #9311 scout round 7: the rise window. A death card that names the button
// must never reach the screen before the button is live, so the card renders
// only once this window has opened — one law, read by the sim (the gate) and
// by the shell (the card). 90 ticks = 1.5 s of death beat in plain light.
export const RISE_AFTER = 90
// #10288 scout round 21: ticks after a room change during which the warp home
// (a warp whose `to` is the screen just left) stays inert — the momentum window
// in which a held direction used to ping-pong the player back through the warp
// they arrived by. 45 ticks = 0.75 s: enough for a held walk to clear the one
// tile of adjacency every return warp sits on, short enough to be imperceptible.
export const WARP_COOL = 45

const NUDGE = 6

function cornerNudge(free) {
    let up = 0, dn = 0
    for (let d = 1; d <= NUDGE; d++) { if (free(-d)) { up = d; break } }
    for (let d = 1; d <= NUDGE; d++) { if (free(d)) { dn = d; break } }
    if (up > 0 && dn > 0) return 0
    if (up > 0) return -Math.min(up, HERO.speed)
    if (dn > 0) return Math.min(dn, HERO.speed)
    return 0
}

const tileOf = (v) => Math.floor(v / TS)

export function createSim(seed = 1) {
    const sim = {
        tick: 0,
        seed: seed >>> 0,
        rng: mulberry32(seed >>> 0),
        screen: 'ow-11',
        hero: { x: 5 * TS + 8, y: 6 * TS + 6, dir: 'up', hp: 3, max: 3, inv: 0, hurt: 0 },
        items: { sword: true, bow: false, shield: false, blade: false, gale: false, step: false, bombs: 0, arrows: 0, potions: 0, keys: 0, bigkey: false },
        score: 0,
        swing: 0, swingDir: 'down', swingId: 0, cool: 0, holdT: 0, drawing: false,
        arc: 0, arcDir: 'down', arcId: 0,
        bombCool: 0,
        bHoldT: 0, pendingB: 0, galeCool: 0, galing: false,
        hitStop: 0,        // frozen frames after a kill / blast (hit-stop for weight)
        warpCool: 0,       // #10288: warp-home inertness ticks (spawnRoom arms it)
        homeScreen: null,  // the screen just left — the warp home leads back here
        shop: { open: false, sel: 0, id: null },
        paused: false,
        death: false, deathT: 0, win: false,
        enemies: [], projectiles: [], bombs: [], drops: [], blocks: [],
        fx: [],
        msg: null, msgT: 0,
        cut: {},           // 'scr:x,y' tall grass permanently cut
        flags: {
            cracked: {}, doorsOpen: {}, switchesOn: {}, chestsOpen: {}, ventsOff: {},
            killed: {}, boss1: false, boss2: false, boss3: false, boss4: false,
            emberTaken: false, dawnheart: false,
        },
        roomName: '', nameT: 0,
        lastDungeonEntry: {}, // dungeon id -> overworld screen+pos
    }
    spawnRoom(sim, 'ow-11', null)
    return sim
}

const scr = (sim) => SCREENS[sim.screen]

function say(sim, text, t = 180) { sim.msg = text; sim.msgT = t }

function emit(sim, k, x, y, extra) { sim.fx.push({ k, x, y, ...(extra || {}) }) }

// #1063 Ashfell reads too empty: the sim scatters drifting ember motes on a
// deterministic tick schedule (seed-pure — they never enter hashState) and the
// renderer gives each a slow upward drift. Ashfell's signature: the vale and the
// act-one deep stay mote-free.
function stepAmbient(sim) {
    const s = scr(sim)
    if (!s || s.req !== 'emberTaken') return
    if (sim.tick % 6 !== 0) return
    const r = (n) => { const x = Math.sin((sim.tick * 7 + n) * 12.9898) * 43758.5453; return x - Math.floor(x) }
    emit(sim, 'mote', 12 + r(1) * 232, 12 + r(2) * 152, { z: 5 + r(3) * 11 })
}

function blocked(sim, x, y, w, h, phase, climb) {
    if (phase) return false
    const s = scr(sim)
    const x0 = tileOf(x - w / 2), x1 = tileOf(x + w / 2 - 0.001)
    const y0 = tileOf(y - h / 2), y1 = tileOf(y + h / 2 - 0.001)
    for (let ty = y0; ty <= y1; ty++) {
        for (let tx = x0; tx <= x1; tx++) {
            let ch = tileAt(s, tx, ty)
            const d = doorAt(s, tx, ty)
            if (d && !doorOpen(sim, d)) return true
            if (d) continue
            if (ch === 'C') { if (!sim.flags.cracked[crackAt(s, tx, ty)?.id]) return true }
            else if (ch === 'v') {
                // crag, unless a sealed vent has crumbled it into a step
                const vt = (s.vents || []).find(v => v.x === tx && v.y === ty)
                if (!(vt && sim.flags.ventsOff[vt.id])) return true
            }
            else if (ch === 'A') {
                // burned cinder face (#1623): solid to everything, but the
                // CINDERSTEP lets the hero walk it (climb param, hero-only)
                if (!climb) return true
            }
            else if (isSolidTile(ch)) return true
            else if (ch === '.') {
                const c = chestAt(sim, tx, ty)
                if (c) return true
                if (sim.blocks.some(b => b.x === tx && b.y === ty)) return true
            }
        }
    }
    return false
}

const crackAt = (s, tx, ty) => (s.cracks || []).find(c => c.x === tx && c.y === ty)
const doorAt = (s, tx, ty) => (s.doors || []).find(d => d.x === tx && d.y === ty)
const chestAt = (sim, tx, ty) => (scr(sim).chests || []).find(c => c.x === tx && c.y === ty && !sim.flags.chestsOpen[c.id] && (!c.after || sim.flags[c.after]))
const plateAt = (s, tx, ty) => (s.plates || []).find(p => p.x === tx && p.y === ty)
// townsfolk walk (#994), so interaction follows the LIVE position: tier 1 is
// the tile the hero faces (the old rule), tier 2 a close-range catch so a
// strolling npc can be hailed from any side. `requires` still gates the colporter.
// #11066 scout round 32: the two tiers answer separately. interactTarget reads
// the facing tile FIRST (npc, sign, chest, door) and the close-range catch
// LAST, so a keeper standing beside the hero no longer steals the press from
// the sign the hero faces — the hug is the fallback when nothing is in front,
// which keeps #10576's law (the prompt asks the press's own predicate).
function npcOnFacingTile(sim, tx, ty) {
    const px = tx * TS + 8, py = ty * TS + 8
    let best = null, bd = 14
    for (const n of sim.npcs || []) {
        if (n.requires && !sim.items[n.requires]) continue
        const d = Math.hypot(n.x - px, n.y - py)
        if (d < bd) { bd = d; best = n }
    }
    return best
}
function npcHugging(sim) {
    let best = null, bd = 24
    for (const n of sim.npcs || []) {
        if (n.requires && !sim.items[n.requires]) continue
        const d = Math.hypot(n.x - sim.hero.x, n.y - sim.hero.y)
        if (d < bd) { bd = d; best = n }
    }
    return best
}
const warpAt = (s, tx, ty) => (s.warps || []).find(w => w.x === tx && w.y === ty)

export function doorOpen(sim, d) {
    if (d.kind === 'switch') return !!sim.flags.switchesOn[d.switch] || !!sim.flags.doorsOpen[d.id]
    if (d.kind === 'heart') return !!sim.flags.emberTaken
    return !!sim.flags.doorsOpen[d.id]
}

export function spawnRoom(sim, id, entry) {
    const s = SCREENS[id]
    const from = sim.screen
    sim.screen = id
    // #10288 scout round 21: every room change arms the warp-home inertness —
    // the warp that leads BACK to the screen just left does not fire for
    // WARP_COOL ticks (see checkTransitions). Eight of the thirteen warp
    // arrivals land orthogonally beside their own return warp, and a player
    // holding a direction through the transition (climbing the burned face,
    // stepping out of a dungeon mouth) walked straight back through it within
    // a second — the clifftop reward was skipped and dungeon mouths swallowed
    // their own visitors.
    sim.homeScreen = from || null
    sim.warpCool = WARP_COOL
    // #7392 boss-door entry grace: standing on a boss spawn used to chip a
    // full-health player within 1-2 s (one heart per 45-tick i-frame cycle),
    // so two of the four boss doors read as ambushes instead of duels. Sixty
    // ticks of no-damage entry makes every boss door a telegraphed duel; the
    // first hit after the grace lands exactly when the room asks for it.
    sim.grace = (s.enemies || []).some(e => e.boss) ? 60 : 0
    // #10484 scout round 25: an open vent breathes spore once a second at
    // anything inside 22px (stepVents), and a room entry can land the hero 20px
    // from one — HOLLOW SPIRE III's entry row sits that close to v-3c, so a
    // arriving player lost hearts to a hazard they had not read yet. The #7392
    // law gives boss doors sixty ticks of no-damage entry; the vent rooms get
    // the same doorstep: every open vent's breath is armed to a second on spawn
    // (and on continue — loadState re-spawns the room), so the first pulse
    // lands once the spore tell and the VENTS BREATHING count have been read.
    if (s.vents && s.vents.length) {
        if (!sim.ventCool) sim.ventCool = {}
        for (const v of s.vents) if (!sim.flags.ventsOff[v.id]) sim.ventCool[v.id] = VENT_ENTRY_GRACE
    }
    sim.enemies = (s.enemies || []).map(e => makeEnemy(e))
    sim.projectiles = []
    sim.bombs = []
    sim.drops = []
    sim.blocks = (s.blocks || []).map(b => ({ id: b.id, x: b.x, y: b.y, cool: 0 }))
    // push blocks may be defined via meta blocks[]; default from 'x' tiles? blocks live in meta only.
    sim.npcs = (s.npcs || []).map(n => makeNpc(sim, n))
    const sp = entry || s.spawn || [5, 6]
    sim.hero.x = sp[0] * TS + TS / 2
    sim.hero.y = sp[1] * TS + TS / 2 + 4
    // #7758 edge-spawn clamp: a spawn/entry on a border row or col used to land
    // the hero center ON the exit threshold (ow-20 spawn [8,10] → y=172 >=
    // SH*TS-8=168), so checkTransitions bounced the player straight back on
    // tick 0 — the heart door and the north climb both read as a wall and act
    // two was unreachable. Nudge only the spawns that actually sit on a
    // threshold (row SH-1, col 0, col SW-1; a row-0 entry lands at y=12, above
    // the <=8 north bound), just inside, mirroring the edge-exit handler.
    if (sp[1] === SH - 1 && sim.hero.y >= SH * TS - 8) sim.hero.y = (SH - 1) * TS - 4
    if (sp[0] === 0 && sim.hero.x <= 8) sim.hero.x = TS + 4
    if (sp[0] === SW - 1 && sim.hero.x >= SW * TS - 8) sim.hero.x = (SW - 1) * TS - 4
    sim.roomName = s.name
    sim.nameT = 140
    sim.swing = 0; sim.drawing = false; sim.holdT = 0
    sim.arc = 0
    sim.shop.open = false
    sim.shop.id = null
    // #10139 a room's words belong to that room: a vent sealed in HOLLOW
    // SPIRE III used to still say "THE GUST SEALS THE VENT" inside the Hollow
    // King's lair — the message drifted across a wall it never earned, and
    // the player read the new room as talking about itself. spawnRoom is the
    // one boundary every room change crosses (warps, doors, edge exits,
    // revive), so the clear lives here: the new room speaks with its own
    // name banner (roomName/nameT above). The shop-open boundary already
    // clears msgT the same way (the trade hint above).
    sim.msg = null; sim.msgT = 0
}

function makeEnemy(e) {
    const spec = ENEMY_SPEC[e.type]
    return {
        type: e.type, i: e.i, drop: e.drop || null, boss: e.boss || 0,
        x: e.x * TS + TS / 2, y: e.y * TS + TS / 2 + 2,
        hp: spec.hp, w: spec.w, h: spec.h, dmg: spec.dmg,
        t: 0, st: 0, vx: 0, vy: 0, hitT: 0, open: 0, stagger: 0, hidden: e.type === 'sprig',
        charging: 0, rest: 0, chx: 0, chy: 0, gen: 0,
        mantle: e.type === 'king' ? 3 : 0, summoned: 0,
        perch: (e.perch || []).map(p => [p[0] * TS + TS / 2, p[1] * TS + TS / 2 + 2]), roost: 0,
        fx: 0, fy: 1, seedOff: (e.i || 0) * 37 + 11, dead: false,
        seg: [],
    }
}

// ---- townsfolk wander (#994) ----
// A townsman dwells at a waypoint, then walks the next one of his hand-drawn
// loop (world.js `wander`: free floor tiles, unit steps, looping). He halts
// the moment the hero is close, so talk and trade keep working; the schedule
// is seed-derived (no rng consumed, so drop tables and the proof route never
// move). Movement still asks blocked() like everything that moves.
const NPC_SPEED = 0.45
const NPC_HALT = 44
const NPC_DWELL = 90
// #10484: one second — the breath cycle of an open vent (stepVents) and the
// doorstep grace every room entry arms it to (#7392's boss-door law, extended)
const VENT_ENTRY_GRACE = 60

function makeNpc(sim, n) {
    const path = (n.wander && n.wander.length >= 2) ? n.wander.map(t => [t[0], t[1]]) : [[n.x, n.y]]
    return {
        id: n.id, kind: n.kind, requires: n.requires || null, msg: n.msg,
        x: n.x * TS + 8, y: n.y * TS + 8,
        wx: n.x * TS + 8, wy: n.y * TS + 8,
        path, wi: 0,
        dwell: NPC_DWELL + ((sim.seed + n.id.length * 131) % 4) * 40,
        moving: false,
    }
}

// deterministic per-enemy pseudo random from tick + id
function moveEnemy(sim, e, dx, dy, speed) {
    const len = Math.hypot(dx, dy) || 1
    const vx = (dx / len) * speed
    const vy = (dy / len) * speed
    e.fx = dx / len; e.fy = dy / len
    const spec = ENEMY_SPEC[e.type]
    if (!blocked(sim, e.x + vx, e.y, spec.w, spec.h, spec.phase)) e.x += vx
    if (!blocked(sim, e.x, e.y + vy, spec.w, spec.h, spec.phase)) e.y += vy
    e.x = Math.max(TS, Math.min(SW * TS - TS, e.x))
    e.y = Math.max(TS, Math.min(SH * TS - TS, e.y))
}

const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const ARC_DUR = 12 // swipe-trail frames (outlives the 10-frame blade by 2)

export function stepSim(sim, inp) {
    sim.tick++
    if (sim.hitStop > 0) { sim.hitStop--; return sim }
    if (sim.msgT > 0) sim.msgT--
    if (sim.nameT > 0) sim.nameT--
    if (sim.warpCool > 0) sim.warpCool--
    if (sim.fx.length > 400) sim.fx.splice(0, sim.fx.length - 400)

    if (sim.death) {
        sim.deathT++
        if (sim.deathT > RISE_AFTER && inp.aPressed) revive(sim)
        drainFxKeeps(sim, ['text'])
        return sim
    }
    if (sim.win) return sim

    if (sim.shop.open) { stepShop(sim, inp); stepPickups(sim); return sim }

    const h = sim.hero
    if (h.inv > 0) h.inv--
    if (h.hurt > 0) h.hurt--
    if (sim.grace > 0) sim.grace--
    if (sim.cool > 0) sim.cool--
    if (sim.bombCool > 0) sim.bombCool--
    if (sim.galeCool > 0) sim.galeCool--
    for (const b of sim.blocks) if (b.cool > 0) b.cool--

    // ---- movement ----
    let lx = inp.lx, ly = inp.ly
    if (Math.abs(lx) < 0.15) lx = 0
    if (Math.abs(ly) < 0.15) ly = 0
    const moving = lx !== 0 || ly !== 0
    sim.moving = moving
    // #3148 juice bar (#1130): every direction here was pixel-only — the audit
    // measured up on tall-grass idle and heard nothing back. A fresh press scuffs
    // a small dust trail behind the boots, same frame; holding never repeats it.
    // Cosmetics only — the walk itself is untouched.
    if (moving && !sim._wasMoving) {
        const len0 = Math.hypot(lx, ly)
        emit(sim, 'dust', h.x, h.y + HERO.h / 2, { dirx: -lx / len0 * 0.5, diry: -ly / len0 * 0.5, step: 1 })
    }
    sim._wasMoving = moving
    if (moving) {
        const len = Math.hypot(lx, ly)
        const vx = (lx / len) * HERO.speed
        const vy = (ly / len) * HERO.speed
        const climb = !!sim.items.step // CINDERSTEP: the hero walks burned faces (#1623)
        if (!blocked(sim, h.x + vx, h.y, HERO.w, HERO.h, false, climb)) h.x += vx
        else if (vx !== 0) h.y += cornerNudge((d) => !blocked(sim, h.x + vx, h.y + d, HERO.w, HERO.h, false, climb) && !blocked(sim, h.x, h.y + d, HERO.w, HERO.h, false, climb))
        if (!blocked(sim, h.x, h.y + vy, HERO.w, HERO.h, false, climb)) h.y += vy
        else if (vy !== 0) h.x += cornerNudge((d) => !blocked(sim, h.x + d, h.y + vy, HERO.w, HERO.h, false, climb) && !blocked(sim, h.x + d, h.y, HERO.w, HERO.h, false, climb))
        if (Math.abs(lx) >= Math.abs(ly)) h.dir = lx > 0 ? 'right' : 'left'
        else h.dir = ly > 0 ? 'down' : 'up'
        tryPush(sim, lx, ly)
    }

    // ---- A: tap=sword/interact, hold=draw bow ----
    // #3148: the tap's payoff (sword/interact) fires on RELEASE by design (the
    // tap-vs-hold split, #1500), which lands outside a 150 ms reaction window —
    // a held A read as silence until it was already over. The grip ticks the
    // same frame the press arrives; the release still pays exactly as before.
    if (inp.aPressed) { sim.holdT = 1; emit(sim, 'ready', h.x, h.y, { dir: h.dir }) } else if (inp.aHeld && sim.holdT > 0) {
        sim.holdT++
        if (sim.holdT === 12 && !interactTarget(sim)) {
            if (sim.items.bow && sim.items.arrows > 0) { sim.drawing = true; emit(sim, 'draw', h.x, h.y) }
            else say(sim, 'THE BOW NEEDS ARROWS', 90)
        }
    } else if (inp.aReleased) {
        if (sim.drawing) { fireArrow(sim) }
        else if (sim.cool === 0) { primaryAction(sim) }
        sim.holdT = 0; sim.drawing = false
    }

    // ---- sword active ----
    if (sim.swing > 0) {
        sim.swing--
        swordHits(sim)
    }
    // ---- swipe trail lingers ~2 frames past the blade for a readable arc ----
    if (sim.arc > 0) sim.arc--

    // ---- B: tap = bomb, hold >=12 + release = the Gale Charm's wind gust ----
    // Symmetric with A (tap slash / hold draw). A press arms `pendingB`; the
    // bomb leaves on release of a short tap (or one tick after an unarmed
    // press, which is what the attract bot's single-tick bPressed is), and a
    // long hold becomes the charm instead — never both.
    if (inp.bPressed) { sim.pendingB = 1; sim.bHoldT = 1 }
    else if (inp.bHeld && sim.bHoldT > 0) {
        sim.bHoldT++
        // #7294 scout round 3: the hold used to clear pendingB on every frame,
        // so the bomb only ever left on a sub-16 ms tap — a human tap (4–7
        // frames at 60 fps) fell into this branch, lost the bomb and never
        // reached bHoldT 12: the B button was dead at human speed. The hold now
        // only spends its pending bomb when it turns into the Gale charm; any
        // other release pays the bomb below ("never both" still holds: galing
        // clears pendingB at the conversion tick).
        if (sim.bHoldT === 12 && sim.items.gale && sim.galeCool === 0) {
            sim.galing = true
            sim.pendingB = 0
            emit(sim, 'galecharge', h.x, h.y)
        }
    } else if (sim.pendingB > 0) {
        if (sim.items.bombs > 0 && sim.bombCool === 0) {
            sim.items.bombs--
            sim.bombCool = 30
            sim.bombs.push({ x: h.x, y: h.y + 4, fuse: 70 })
            emit(sim, 'placebomb', h.x, h.y)
        } else if (sim.items.bombs === 0) {
            // An empty satchel used to answer a B tap with silence — a dead
            // button in the first minute on every platform (the pad shows B).
            // Symmetric with the bow's 'THE BOW NEEDS ARROWS': the press gets
            // an answer before the player concludes the button broke.
            say(sim, 'NO BOMBS IN THE SATCHEL', 90)
        }
        sim.pendingB = 0; sim.bHoldT = 0
    }
    if (inp.bReleased) {
        if (sim.galing) castGale(sim)
        sim.galing = false
        sim.pendingB = 0; sim.bHoldT = 0
    }

    // ---- C: potion ----
    if (inp.cPressed && sim.items.potions > 0 && h.hp < h.max) {
        sim.items.potions--; h.hp = h.max
        emit(sim, 'potion', h.x, h.y)
    } else if (inp.cPressed && sim.items.potions === 0) {
        // Scout round 40 (#11699): the last verb without an answer. An empty
        // flask used to reply to the C press with silence — the dead button the
        // satchel law closed for B ('NO BOMBS IN THE SATCHEL') and the bow for A
        // ('THE BOW NEEDS ARROWS'), on the pad that carries a POTION chip on
        // every platform. The press gets an answer before the player concludes
        // the button broke. A full-HP sip stays the player's own choice: the
        // rule is untouched, only the empty slot answers.
        say(sim, 'NO POTIONS LEFT', 90)
    }

    stepBombs(sim)
    stepProjectiles(sim)
    stepVents(sim)
    stepNpcs(sim)
    stepEnemies(sim)
    stepAmbient(sim)
    stepPickups(sim)
    checkTransitions(sim)

    if (h.hp <= 0) {
        h.hp = 0; sim.death = true; sim.deathT = 0
        emit(sim, 'heroDeath', h.x, h.y)
    }
    return sim
}

function drainFxKeeps(sim) { sim.fx.length = 0 }

// The facing UI target a press would act on — npc, sign, chest or locked door.
// #9929 scout round 11: the bow's draw cue (#8444, tick 12 of a held A) used to
// fire on the very hold whose RELEASE opens the trade card, stamping
// 'THE BOW NEEDS ARROWS' over the panel the player had just opened — a weapon
// message on a purse screen. One predicate, shared by primaryAction and the
// cue: at an interact target the press is an interact, never a draw.
export function interactTarget(sim) {
    const h = sim.hero
    const [dvx, dvy] = DIRV[h.dir]
    const tx = tileOf(h.x + dvx * (TS * 0.9))
    const ty = tileOf(h.y + dvy * (TS * 0.9))
    const s = scr(sim)
    const npc = npcOnFacingTile(sim, tx, ty)
    if (npc) return { kind: 'npc', npc }
    const sg = (s.signs || []).find(v => v.x === tx && v.y === ty)
    if (sg) return { kind: 'sign', sign: sg }
    const chest = chestAt(sim, tx, ty) || chestAt(sim, tileOf(h.x), tileOf(h.y) + (dvy !== 0 ? dvy : 0))
    if (chest && Math.hypot(chest.x * TS + 8 - h.x, chest.y * TS + 8 - h.y) < TS * 1.8) return { kind: 'chest', chest }
    const d = doorAt(s, tx, ty)
    if (d && !doorOpen(sim, d)) return { kind: 'door', door: d }
    // #11066: the keeper's close-range hug is the LAST resort — it trades only
    // when the facing tile holds nothing to read, open or talk to.
    const hug = npcHugging(sim)
    if (hug) return { kind: 'npc', npc: hug }
    // #11644 scout round 39: two town posts stand on PLAIN FLOOR — (13,3) the
    // shrine way and (1,8) the colporter — and plain floor is walkable, so
    // walking up to a post SEATS the hero on it and the facing tile is the
    // empty floor beyond: the natural press read nothing (measured live: hero
    // (216,57) on the (13,3) post, dir down, A -> null). The post underfoot
    // answers A too: stand at a signpost and the press is the sign, facing or
    // no. Order keeps the laws: the facing tile leads (#11066), the hug beats
    // the post (a living keeper beside you is the trade, not the post), and
    // the post is the last word before silence.
    const own = (s.signs || []).find(v => v.x === tileOf(h.x) && v.y === tileOf(h.y))
    if (own) return { kind: 'sign', sign: own }
    return null
}

// #10576 scout round 26: ONE law for the trade beat, read by both sides. The
// press trades with the facing-tile shop npc (npcOnFacingTile's 14px window on
// the tile 0.9*TS ahead of the hero, requires-gated); the HUD's "A — TRADE"
// prompt used to be a separate 26px any-direction proximity, so a player
// inside that band facing away from the keeper was promised a trade and got a
// slash clank (measured live: prompt in the DOM, shop false after the press).
// The prompt now asks the press's own predicate: it shows exactly when A would
// trade. #11066 scout round 32 kept that law and fixed the order under it: the
// facing tile is read first (npc, sign, chest, door) and the 24px hug is the
// fallback, so a sign in front beats the keeper standing beside it.
export function tradeNpc(sim) {
    const t = interactTarget(sim)
    return t && t.kind === 'npc' && t.npc.kind === 'shop' ? t.npc : null
}

function primaryAction(sim) {
    const h = sim.hero
    const t = interactTarget(sim)
    if (t) {
        if (t.kind === 'npc') {
            const npc = t.npc
            if (npc.kind === 'shop') {
                // the trade card takes the screen to itself: a toast born mid-hold
                // (or in the walk up) must not stamp over the panel (#9929)
                sim.shop.open = true; sim.shop.sel = 0; sim.shop.id = npc.id; sim.msgT = 0
                emit(sim, 'ui', h.x, h.y)
            }
            else if (npc.id === 'elder' && !sim.flags.elderGifted) {
                sim.flags.elderGifted = true
                grant(sim, 'potion')
                say(sim, 'THE ELDER PRESSES A SMOULDERING POTION INTO YOUR HAND', 320)
            }
            else say(sim, npc.msg, 320)
        }
        else if (t.kind === 'sign') { say(sim, t.sign.msg, 340); emit(sim, 'read', h.x, h.y) }
        else if (t.kind === 'chest') openChest(sim, t.chest)
        else if (t.kind === 'door') tryDoor(sim, t.door)
        return
    }
    // otherwise: swing sword
    if (sim.cool === 0) {
        sim.swing = 10; sim.cool = 16; sim.swingDir = h.dir; sim.swingId++
        sim.arc = ARC_DUR; sim.arcDir = h.dir; sim.arcId = sim.swingId
        emit(sim, 'sword', h.x, h.y, { dir: h.dir })
    }
}

function tryDoor(sim, d) {
    if (d.kind === 'key') {
        if (sim.items.keys > 0) {
            sim.items.keys--; sim.flags.doorsOpen[d.id] = true
            emit(sim, 'unlock', d.x * TS + 8, d.y * TS + 8)
        } else say(sim, 'A LOCKED DOOR — YOU NEED A KEY', 120)
    } else if (d.kind === 'bigkey') {
        if (sim.items.bigkey) {
            sim.flags.doorsOpen[d.id] = true
            emit(sim, 'unlock', d.x * TS + 8, d.y * TS + 8)
        } else say(sim, 'A MOSSY DOOR — A GREATER KEY LURKS NEARBY', 140)
    } else if (d.kind === 'heart') {
        if (sim.flags.emberTaken) {
            sim.flags.doorsOpen[d.id] = true
            emit(sim, 'unlock', d.x * TS + 8, d.y * TS + 8)
        } else say(sim, 'ASHFELL GATE — IT OPENS ONLY FOR ONE WHO CARRIES THE EMBER HEART', 180)
    }
}

function openChest(sim, c) {
    sim.flags.chestsOpen[c.id] = true
    grant(sim, c.item)
    emit(sim, 'chest', c.x * TS + 8, c.y * TS + 8)
}

function grant(sim, item) {
    const h = sim.hero
    if (item === 'key') sim.items.keys++
    else if (item === 'bigkey') sim.items.bigkey = true
    else if (item === 'heart') { h.max++; h.hp = h.max; say(sim, 'HEART CONTAINER — HEART UP!', 160) }
    else if (item === 'emberheart') { h.max += 2; h.hp = h.max; sim.win = true; sim.flags.emberTaken = true; say(sim, 'THE EMBER HEART — THE WOOD IS SAFE', 600) }
    else if (item === 'dawnheart') { h.max += 2; h.hp = h.max; sim.win = true; sim.flags.dawnheart = true; say(sim, 'DAWN OVER EMBERWOOD — THE VALE IS FREE AT LAST', 700) }
    else if (item === 'gale') { sim.items.gale = true; say(sim, 'THE GALE CHARM! HOLD B, RELEASE TO LOOSE THE WIND', 260) }
    else if (item === 'cinderstep') { sim.items.step = true; say(sim, 'THE CINDERSTEP! BURNED STONE REMEMBERS FOOTFALLS — THE FACE YIELDS', 280) }
    else if (item === 'bow') { sim.items.bow = true; sim.items.arrows += 10; say(sim, 'THE ELDER BOW! HOLD A TO DRAW, RELEASE TO LOOSE', 240) }
    else if (item === 'arrows') sim.items.arrows += 10
    else if (item === 'shield') sim.items.shield = true
    else if (item === 'blade') { sim.items.blade = true; say(sim, 'THE EMBER BLADE — TEMPERED IN WYRMFIRE, EVERY SLASH BITES TWICE', 240) }
    else if (item === 'potion') sim.items.potions++
    else if (item === 'bombs') sim.items.bombs += 1
    emit(sim, 'grant', h.x, h.y, { item })
}

function fireArrow(sim) {
    if (!(sim.items.bow && sim.items.arrows > 0)) return
    sim.items.arrows--
    const [dx, dy] = DIRV[sim.hero.dir]
    sim.projectiles.push({ kind: 'arrow', x: sim.hero.x + dx * 8, y: sim.hero.y + dy * 8, vx: dx * 3.2, vy: dy * 3.2 })
    emit(sim, 'shoot', sim.hero.x, sim.hero.y)
}

// the Gale Charm's gust: a short-range cone of wind (one gust on the field,
// ~64px of reach) that seals vents, trips wind-runes, walks push-blocks,
// strips the Hollow King's cinder mantle and knocks trash back.
function castGale(sim) {
    if (!sim.items.gale) return
    sim.galeCool = 24
    const [dx, dy] = DIRV[sim.hero.dir]
    sim.projectiles.push({ kind: 'gust', x: sim.hero.x + dx * 10, y: sim.hero.y + dy * 10, vx: dx * 1.9, vy: dy * 1.9, life: 34 })
    emit(sim, 'gust', sim.hero.x, sim.hero.y, { dir: sim.hero.dir })
}

function swordHits(sim) {
    const [dx, dy] = DIRV[sim.swingDir]
    const hx = sim.hero.x + dx * 13, hy = sim.hero.y + dy * 13
    const hw = dx !== 0 ? 14 : 16, hh = dy !== 0 ? 14 : 16
    // cut tall grass under the arc
    const s = scr(sim)
    for (let ty = tileOf(hy - hh / 2); ty <= tileOf(hy + hh / 2); ty++) {
        for (let tx = tileOf(hx - hw / 2); tx <= tileOf(hx + hw / 2); tx++) {
            if (tileAt(s, tx, ty) === '"') {
                const key = `${sim.screen}:${tx},${ty}`
                if (!sim.cut[key]) {
                    sim.cut[key] = true
                    emit(sim, 'cut', tx * TS + 8, ty * TS + 8)
                    const r = sim.rng()
                    if (r < 0.3) spawnDrop(sim, tx * TS + 8, ty * TS + 8, 'ember')
                    else if (r < 0.38) spawnDrop(sim, tx * TS + 8, ty * TS + 8, 'heart')
                }
            }
        }
    }
    for (const e of sim.enemies) {
        if (e.dead || e.hidden || e.hitSwing === sim.swingId) continue
        if (Math.abs(e.x - hx) < (hw + e.w) / 2 && Math.abs(e.y - hy) < (hh + e.h) / 2) {
            e.hitSwing = sim.swingId
            hurtEnemy(sim, e, sim.items.blade ? 2 : 1, dx, dy)
        }
    }
}

function hurtEnemy(sim, e, dmg, dx, dy) {
    if (e.type === 'husk') {
        // front armor, positionally (#10667 scout r29): the husk's gaze — the
        // direction it last looked — governs a 60° front cone. Steel arriving
        // from a hero inside that cone clanks; from outside it falls, whatever
        // the swing's quantized direction was. The old check read the slash
        // direction, and 4-way facing quantization could bend a clean 79°
        // flank slash back into the cone (measured: toward 0.65 from a seat
        // the old rule called safe); with the neck snapping to the hero every
        // tick, every aimed attack clanked and "kill it from behind" was a
        // lie. The gaze now freezes in the stare (case 'husk') and the cone is
        // positional: step out of the sight line and any steel, arrow or bomb
        // opens the nape.
        const bx = sim.hero.x - e.x, by = sim.hero.y - e.y
        const bl = Math.hypot(bx, by) || 1
        if ((bx / bl) * e.fx + (by / bl) * e.fy > 0.5) { emit(sim, 'clank', e.x, e.y); say(sim, 'THE HUSK\u2019S FRONT DEFLECTS STEEL', 90); return }
    }
    if (e.type === 'maw' && e.open <= 0) { emit(sim, 'clank', e.x, e.y); return }
    if (e.type === 'wyrm' && e.stagger <= 0) { emit(sim, 'clank', e.x, e.y); say(sim, 'THE SCALECLOAK SHRUGS IT OFF — USE ARROWS!', 120); return }
    if (e.type === 'king' && e.mantle > 0) { emit(sim, 'clank', e.x, e.y); say(sim, 'CINDER MANTLE — LOOSE THE WIND TO STRIP IT', 120); return }
    if (e.type === 'hawk' && e.charging > 0) { emit(sim, 'clank', e.x, e.y); say(sim, 'STEEL WILL NOT CATCH THE HAWK — STRIKE AT THE ROOST', 140); return }
    e.hp -= dmg
    e.hitT = 8
    if (e.stagger > 0 && e.hp <= 0) e.stagger = 0
    // #8271: the knockback asks blocked() like everything that moves (AGENTS
    // law). Before this it was the one movement path in the sim that did not
    // ask — moveEnemy, the gust push and the hero contact push all do — and
    // it also bypassed moveEnemy's floor clamp. A slash beside a wall pinned
    // the enemy inside the solid tile for the 8-tick hit-flash, then
    // moveEnemy refused every blocked destination: stuck in the rock, still
    // dealing contact damage THROUGH the wall (the contact check has no
    // line-of-sight). Now the 5px push slides along the wall (full -> x-only
    // -> y-only, the hero contact-push idiom) or does not move at all; a
    // cardinal push into a wall is a no-op, a diagonal bomb push slides.
    // Wisps (phase: true) are untouched — phasing is their design.
    const kx = dx * 5, ky = dy * 5
    const spec = ENEMY_SPEC[e.type]
    if (!blocked(sim, e.x + kx, e.y + ky, spec.w, spec.h, spec.phase)) { e.x += kx; e.y += ky }
    else if (!blocked(sim, e.x + kx, e.y, spec.w, spec.h, spec.phase)) e.x += kx
    else if (!blocked(sim, e.x, e.y + ky, spec.w, spec.h, spec.phase)) e.y += ky
    emit(sim, 'hit', e.x, e.y)
    if (e.hp <= 0) killEnemy(sim, e)
}

function killEnemy(sim, e) {
    e.dead = true
    sim.hitStop = Math.max(sim.hitStop, e.boss ? 6 : 3)
    emit(sim, 'die', e.x, e.y, { type: e.type, boss: e.boss })
    const wasKey = e.drop === 'key' && !sim.flags.killed[`${sim.screen}:${e.i}`]
    sim.flags.killed[`${sim.screen}:${e.i}`] = true
    if (e.type === 'pod' && !e.gen) {
        emit(sim, 'split', e.x, e.y)
        for (const off of [-10, 10]) {
            const kid = makeEnemy({ type: 'cinderling', x: 0, y: 0, i: 90 + (e.i || 0) * 2 + (off < 0 ? 0 : 1), drop: 'ember' })
            kid.hp = 1; kid.gen = 1
            kid.x = e.x + off; kid.y = e.y; kid.t = e.t
            kid.hitSwing = sim.swingId // the pop survives the swing that burst the pod
            if (blocked(sim, kid.x, kid.y, kid.w, kid.h)) kid.x = e.x; if (blocked(sim, kid.x, kid.y, kid.w, kid.h)) kid.y = e.y - 10
            sim.enemies.push(kid)
        }
    }
    if (wasKey) spawnDrop(sim, e.x, e.y, 'key')
    else if (e.boss) {
        if (e.boss === 1) { sim.flags.boss1 = true; say(sim, 'THE BRAMBLE MAW FALLS', 200) }
        if (e.boss === 2) { sim.flags.boss2 = true; say(sim, 'THE CINDER WYRM BREAKS INTO EMBERS', 240) }
        if (e.boss === 3) { sim.flags.boss3 = true; say(sim, 'THE HOLLOW KING COLLAPSES INTO ASH', 260) }
        if (e.boss === 4) { sim.flags.boss4 = true; say(sim, 'THE CINDERHAWK FOLDS — THE MESA IS YOURS', 240) }
        spawnDrop(sim, e.x, e.y, 'heart'); spawnDrop(sim, e.x + 8, e.y + 4, 'heart')
    } else {
        const r = sim.rng()
        if (r < 0.45) spawnDrop(sim, e.x, e.y, 'ember')
        else if (r < 0.6) spawnDrop(sim, e.x, e.y, 'heart')
    }
}

function spawnDrop(sim, x, y, kind) {
    // #11419 scout r35: a drop never seeds on ground the hero cannot stand on.
    // Phasing foes (wisps) walk through water and rock by design, so a wisp
    // killed over the lake died ON a solid tile and seeded its ember/heart
    // there: the 20px magnet and the 8px collect radius never reach a seat two
    // tiles offshore, and #3966's waiting heart skips both at full health —
    // the "kept for later" pulse floated mid-lake forever (measured: a kill at
    // the arc's far edge over water lands 21.8-23.8px from the closest
    // standable seat, uncollected after 900 ticks at hurt hp). The seed now
    // snaps to the nearest walkable tile — deterministic Chebyshev rings, no
    // rng consumed, drops unhashed and untraced so the port contract holds.
    const s = scr(sim)
    let tx = Math.floor(x / TS), ty = Math.floor(y / TS)
    if (isSolidTile(tileAt(s, tx, ty))) {
        outer:
        for (let r = 1; r <= 6; r++) {
            for (let dy = -r; dy <= r; dy++) {
                for (let dx = -r; dx <= r; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
                    const nx = tx + dx, ny = ty + dy
                    if (nx < 0 || ny < 0 || nx >= SW || ny >= SH) continue
                    if (!isSolidTile(tileAt(s, nx, ny))) { tx = nx; ty = ny; break outer }
                }
            }
        }
        x = tx * TS + 8; y = ty * TS + 8
    }
    sim.drops.push({ kind, x, y, t: 0 })
}

// #3966 waiting hearts: a heart picked up at full health used to vanish
// through Math.min — a heal spent on nothing. Genre law (the lineage this
// game descends from): a heart at full health WAITS on the ground — neither
// magnet nor pickup answers to it while the hero is whole; the moment HP
// drops it flies in as before. hashState mixes no drops and golden traces
// capture no drops, so the rule is hash- and trace-neutral by construction;
// kill schedules and rng consumption are untouched (no sim.rng() here).
function stepPickups(sim) {
    const h = sim.hero
    for (let i = sim.drops.length - 1; i >= 0; i--) {
        const p = sim.drops[i]
        p.t++
        const dx = h.x - p.x, dy = h.y - p.y
        const d2 = dx * dx + dy * dy
        const waiting = p.kind === 'heart' && h.hp >= h.max
        if (waiting) continue
        if (d2 < 20 * 20) { p.x += dx * 0.18; p.y += dy * 0.18 }
        if (d2 < 8 * 8) {
            if (p.kind === 'ember') { sim.score += 1; sim.items._e = (sim.items._e || 0) + 1; emit(sim, 'coin', p.x, p.y) }
            else if (p.kind === 'heart') { h.hp = Math.min(h.max, h.hp + 1); emit(sim, 'heart', p.x, p.y) }
            else if (p.kind === 'key') { sim.items.keys++; emit(sim, 'key', p.x, p.y) }
            sim.drops.splice(i, 1)
        }
    }
}

// embers double as currency: score IS embers.
export const embersOf = (sim) => sim.score

function stepProjectiles(sim) {
    const s = scr(sim)
    for (let i = sim.projectiles.length - 1; i >= 0; i--) {
        const p = sim.projectiles[i]
        p.x += p.vx; p.y += p.vy
        const tx = tileOf(p.x), ty = tileOf(p.y)
        const sw = (s.switches || []).find(w => w.x === tx && w.y === ty)
        if (sw) {
            // wind-runes answer only to the gust; arrow-runes only to arrows
            if ((p.kind === 'gust') === (sw.via === 'gust')) {
                if (!sim.flags.switchesOn[sw.id]) {
                    sim.flags.switchesOn[sw.id] = true
                    if (sw.opens) sim.flags.doorsOpen[sw.opens] = true
                    emit(sim, 'switch', p.x, p.y)
                    say(sim, 'A MECHANISM GRINDS OPEN', 120)
                }
                sim.projectiles.splice(i, 1); continue
            }
        }
        if (p.kind === 'gust') {
            if (--p.life <= 0) { sim.projectiles.splice(i, 1); continue }
            // wind-runes and vents read the tile it flies over; vents are crag
            // tiles, so they are checked BEFORE the generic solid stop
            const vt = (s.vents || []).find(v => v.x === tx && v.y === ty)
            if (vt && !sim.flags.ventsOff[vt.id]) {
                sim.flags.ventsOff[vt.id] = true
                emit(sim, 'seal', p.x, p.y)
                say(sim, 'THE GUST SEALS THE VENT — THE SPORE THINS', 120)
                sim.projectiles.splice(i, 1); continue
            }
            const bk = sim.blocks.find(b => b.x === tx && b.y === ty)
            if (bk) {
                if (bk.cool === 0) {
                    const bx = Math.sign(p.vx), by = Math.sign(p.vy)
                    const nx = bk.x + (bx || 0), ny = bk.y + (by || 0)
                    const chT = tileAt(s, nx, ny)
                    const free = chT === '.' && !doorAt(s, nx, ny) && !chestAt(sim, nx, ny) &&
                        !sim.blocks.some(q => q !== bk && q.x === nx && q.y === ny)
                    if (free) {
                        bk.x = nx; bk.y = ny; bk.cool = 8
                        emit(sim, 'push', nx * TS + 8, ny * TS + 8)
                        const plate = plateAt(s, nx, ny)
                        if (plate && !sim.flags.switchesOn[plate.id]) {
                            sim.flags.switchesOn[plate.id] = true
                            if (plate.opens) sim.flags.doorsOpen[plate.opens] = true
                            emit(sim, 'switch', nx * TS + 8, ny * TS + 8)
                            say(sim, 'A MECHANISM GRINDS OPEN', 120)
                        }
                    }
                }
                sim.projectiles.splice(i, 1); continue
            }
            const king = sim.enemies.find(en => en.type === 'king' && !en.dead && Math.hypot(en.x - p.x, en.y - p.y) < 20)
            if (king) {
                const allSealed = (s.vents || []).every(v => sim.flags.ventsOff[v.id])
                if (king.mantle > 0) {
                    if (allSealed) {
                        king.mantle--
                        emit(sim, 'mantle', king.x, king.y)
                        say(sim, king.mantle > 0 ? 'A LAYER OF CINDER PEELS AWAY' : 'THE MANTLE FALLS — THE CORE IS BARE!', 140)
                    } else { emit(sim, 'clank', king.x, king.y); say(sim, 'THE MANTLE HOLDS — SEAL THE SPORE VENTS FIRST', 130) }
                }
                sim.projectiles.splice(i, 1); continue
            }
            for (const e of sim.enemies) {
                if (e.dead || e.hidden || e.boss) continue
                if (Math.hypot(e.x - p.x, e.y - p.y) < 16) {
                    const kx = Math.sign(p.vx) * 10, ky = Math.sign(p.vy) * 10
                    if (!blocked(sim, e.x + kx, e.y + ky, e.w, e.h, ENEMY_SPEC[e.type].phase)) { e.x += kx; e.y += ky }
                    else if (!blocked(sim, e.x + kx, e.y, e.w, e.h, ENEMY_SPEC[e.type].phase)) e.x += kx
                    if (e.type !== 'husk') hurtEnemy(sim, e, 1, Math.sign(p.vx) || 1, Math.sign(p.vy) || 0)
                    else emit(sim, 'clank', e.x, e.y)
                }
            }
            continue
        }
        // burned cinder faces are open sky to flying things (#1623)
        const pch = tileAt(s, tx, ty)
        if ((pch === '#' || pch === 'C' || isSolidTile(pch)) && pch !== 'A') {
            emit(sim, 'thunk', p.x, p.y)
            sim.projectiles.splice(i, 1); continue
        }
        if (p.kind === 'arrow') {
            let gone = false
            for (const e of sim.enemies) {
                if (e.dead || e.hidden) continue
                if (e.type === 'wyrm') {
                    if (e.open > 0 && Math.hypot(e.x - p.x, e.y - p.y) < 14) {
                        e.stagger = 110; e.open = 0
                        emit(sim, 'stagger', e.x, e.y)
                        say(sim, 'THE WYRM STAGGERS — ITS CORE IS BARE!', 140)
                        gone = true; break
                    }
                    continue
                }
                // the husk's front armor is positional now (#10667 r29) — the
                // hurtEnemy check below reads the hero's seat against the gaze;
                // the old projectile-direction special case inverted under the
                // frozen gaze (it clanked shots from behind). Fall through.
                if (Math.abs(e.x - p.x) < (e.w + 4) / 2 && Math.abs(e.y - p.y) < (e.h + 4) / 2) {
                    const dx = Math.sign(p.vx) || 0, dy = Math.sign(p.vy) || 0
                    hurtEnemy(sim, e, 1, dx, dy)
                    gone = true; break
                }
            }
            if (gone) { sim.projectiles.splice(i, 1); continue }
        } else {
            // enemy orb — the shield covers the hemisphere the hero FACES
            // (#11182 scout r33): an orb moving AGAINST the facing — coming at
            // the face — clanks off; an orb from behind or across lands. The
            // pre-fix test (`p.vx * -dx + p.vy * -dy < 0`) blocked a velocity
            // aligned WITH the facing, i.e. an orb hitting the hero's back, so
            // the front took the hit and the back clanked.
            const h = sim.hero
            if (Math.hypot(h.x - p.x, h.y - p.y) < 9) {
                if (sim.items.shield) {
                    const [dx, dy] = DIRV[h.dir]
                    if (p.vx * dx + p.vy * dy < 0) { emit(sim, 'clank', p.x, p.y); sim.projectiles.splice(i, 1); continue }
                }
                hurtHero(sim, 1)
                sim.projectiles.splice(i, 1); continue
            }
        }
        if (p.x < 0 || p.y < 0 || p.x >= SW * TS || p.y >= SH * TS) sim.projectiles.splice(i, 1)
    }
}

function stepBombs(sim) {
    const s = scr(sim)
    for (let i = sim.bombs.length - 1; i >= 0; i--) {
        const b = sim.bombs[i]
        b.fuse--
        if (b.fuse > 0) continue
        sim.bombs.splice(i, 1)
        emit(sim, 'boom', b.x, b.y)
        sim.hitStop = Math.max(sim.hitStop, 4)
        for (let ty = tileOf(b.y - 24); ty <= tileOf(b.y + 24); ty++) {
            for (let tx = tileOf(b.x - 24); tx <= tileOf(b.x + 24); tx++) {
                if (Math.hypot(tx * TS + 8 - b.x, ty * TS + 8 - b.y) > 28) continue
                const c = crackAt(s, tx, ty)
                if (c && !sim.flags.cracked[c.id]) {
                    sim.flags.cracked[c.id] = true
                    emit(sim, 'crack', tx * TS + 8, ty * TS + 8)
                    if (c.reveal === 'embers') { for (let k = 0; k < c.amount; k++) spawnDrop(sim, tx * TS + 8, ty * TS + 8, 'ember') }
                    else if (c.reveal === 'bow') grant(sim, 'bow')
                    else if (c.reveal === 'heart') grant(sim, 'heart')
                    else if (c.reveal === 'arrows') grant(sim, 'arrows')
                    else if (c.reveal === 'cinderstep') grant(sim, 'cinderstep')
                }
            }
        }
        for (const e of sim.enemies) {
            if (e.dead || e.hidden) continue
            if (Math.hypot(e.x - b.x, e.y - b.y) < 30) {
                const dx = Math.sign(e.x - b.x) || 1, dy = Math.sign(e.y - b.y)
                hurtEnemy(sim, e, e.boss ? 2 : 3, dx, dy)
            }
        }
    }
}

function tryPush(sim, lx, ly) {
    const dx = Math.sign(lx), dy = Math.sign(ly)
    const hx = sim.hero.x + dx * 8, hy = sim.hero.y + dy * 8
    const tx = tileOf(hx + dx * 4), ty = tileOf(hy + dy * 4)
    for (const b of sim.blocks) {
        if (b.cool > 0) continue
        if (b.x === tx && b.y === ty) {
            const nx = b.x + dx, ny = b.y + dy
            const s = scr(sim)
            const ch = tileAt(s, nx, ny)
            const free = ch === '.' && !doorAt(s, nx, ny) && !chestAt(sim, nx, ny) && !blocked(sim, nx * TS + 8, ny * TS + 8 + 4, HERO.w, HERO.h)
            if (free) {
                b.x = nx; b.y = ny; b.cool = 8
                emit(sim, 'push', nx * TS + 8, ny * TS + 8)
                const plate = plateAt(s, nx, ny)
                if (plate && !sim.flags.switchesOn[plate.id]) {
                    sim.flags.switchesOn[plate.id] = true
                    if (plate.opens) sim.flags.doorsOpen[plate.opens] = true
                    emit(sim, 'switch', nx * TS + 8, ny * TS + 8)
                    say(sim, 'A MECHANISM GRINDS OPEN', 120)
                }
            }
        }
    }
}

function hurtHero(sim, dmg) {
    const h = sim.hero
    if (h.inv > 0) return
    if (sim.grace > 0) return
    h.inv = 45; h.hurt = 12
    h.hp -= dmg
    emit(sim, 'hurt', h.x, h.y)
}

function stepVents(sim) {
    const s = scr(sim)
    const vents = s.vents || []
    if (!vents.length) return
    if (!sim.ventCool) sim.ventCool = {}
    for (const v of vents) {
        sim.ventCool[v.id] = (sim.ventCool[v.id] || 0) - 1
        if (sim.flags.ventsOff[v.id]) continue
        if (Math.hypot(sim.hero.x - (v.x * TS + 8), sim.hero.y - (v.y * TS + 8)) < 22 && sim.ventCool[v.id] <= 0) {
            sim.ventCool[v.id] = 60
            emit(sim, 'spore', v.x * TS + 8, v.y * TS + 8)
            hurtHero(sim, 1)
        }
    }
    // the Hollow King re-kilns its mantle while any vent still breathes
    const king = sim.enemies.find(e => e.type === 'king' && !e.dead)
    if (king && king.mantle < 3 && vents.some(v => !sim.flags.ventsOff[v.id]) && sim.tick % 300 === 0) {
        king.mantle++
        emit(sim, 'mantle', king.x, king.y)
    }
}

function stepNpcs(sim) {
    const h = sim.hero
    for (const n of sim.npcs) {
        if (n.path.length < 2) continue
        if (Math.hypot(h.x - n.x, h.y - n.y) < NPC_HALT) { n.moving = false; continue }
        if (!n.moving) {
            if (--n.dwell > 0) continue
            n.wi = (n.wi + 1) % n.path.length
            const [tx, ty] = n.path[n.wi]
            n.wx = tx * TS + 8; n.wy = ty * TS + 8
            n.moving = true
        }
        const dx = n.wx - n.x, dy = n.wy - n.y
        const d = Math.hypot(dx, dy)
        if (d <= NPC_SPEED) {
            n.x = n.wx; n.y = n.wy
            n.moving = false
            n.dwell = NPC_DWELL + ((n.wi * 97 + n.id.charCodeAt(0) * 31) % 3) * 40
        } else {
            const vx = (dx / d) * NPC_SPEED, vy = (dy / d) * NPC_SPEED
            if (!blocked(sim, n.x + vx, n.y, 10, 10)) n.x += vx
            if (!blocked(sim, n.x, n.y + vy, 10, 10)) n.y += vy
            if (blocked(sim, n.x + dx * 0.1, n.y + dy * 0.1, 10, 10)) {
                n.wi = (n.wi + 1) % n.path.length
                const [tx, ty] = n.path[n.wi]
                n.wx = tx * TS + 8; n.wy = ty * TS + 8
            }
        }
    }
}

function stepEnemies(sim) {
    const h = sim.hero
    for (const e of sim.enemies) {
        if (e.dead) continue
        e.t++
        if (e.hitT > 0) { e.hitT--; continue }
        const dx = h.x - e.x, dy = h.y - e.y
        const dist = Math.hypot(dx, dy)

        switch (e.type) {
            case 'cinderling':
                moveEnemy(sim, e, dx, dy, 0.55 + 0.15 * Math.sin((e.t + e.seedOff) * 0.12))
                break
            case 'bat': {
                const phase = (e.t + e.seedOff) % 75
                if (phase < 45) { e.vx = 0; e.vy = 0 }
                else if (phase === 45) { const l = dist || 1; e.vx = dx / l; e.vy = dy / l }
                else { e.x += e.vx * 1.15; e.y += e.vy * 1.15 + Math.sin(e.t * 0.5) * 0.6; if (blocked(sim, e.x, e.y, e.w, e.h)) { e.x -= e.vx * 1.15; e.vy = 0 } }
                break
            }
            case 'spitter':
                if (dist > 80) moveEnemy(sim, e, dx, dy, 0.5)
                else if (dist < 52) moveEnemy(sim, e, -dx, -dy, 0.55)
                if ((e.t + e.seedOff) % 100 === 0 && dist < 120) {
                    const ax = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0
                    const ay = ax === 0 ? Math.sign(dy) : 0
                    sim.projectiles.push({ kind: 'orb', x: e.x, y: e.y, vx: ax * 1.35, vy: ay * 1.35 })
                    emit(sim, 'spit', e.x, e.y)
                }
                break
            case 'husk': {
                // The husk's gaze is its last look (#10667 scout r29). It tracks
                // the hero only while advancing — moveEnemy snaps the neck there.
                // In the stare (rooted at dist <= 20) the neck FREEZES at the
                // approach bearing, so the back the game teaches ("kill it from
                // behind") exists: step out of the gaze lane and strike. Before
                // this the neck snapped to the hero every tick, every slash
                // aimed at the husk drove steel into the front armor, and no
                // back ever faced the player — the taught rule was a lie. Head-on
                // steel still clanks while the gaze is on you; the sprite's flip
                // (render.js) shows where it looks.
                if (dist > 20) moveEnemy(sim, e, dx, dy, 0.5)
                break
            }
            case 'wisp':
                moveEnemy(sim, e, dx, dy, 0.6 + 0.2 * Math.sin(e.t * 0.2))
                break
            case 'sprig':
                if (e.hidden) { if (dist < 34) { e.hidden = false; e.st = 14; emit(sim, 'pop', e.x, e.y) } }
                else if (e.st > 0) e.st--
                else if (e.st === 0 && e.t % 90 < 28) moveEnemy(sim, e, dx, dy, 1.7)
                else if (e.t % 90 >= 28 && dist < 34) { e.st = 10 }
                break
            case 'tuskroot': {
                if (e.st > 0) {
                    e.st--
                    if (e.st === 0) { const l = dist || 1; e.chx = dx / l; e.chy = dy / l; e.charging = 42 }
                    else if (e.st === 34) emit(sim, 'dust', e.x - e.fx * 5, e.y - e.fy * 5 + 3, { dirx: -e.fx, diry: -e.fy }) // pawing puff
                    break
                }
                if (e.charging > 0) {
                    e.charging--
                    const nx = e.x + e.chx * 2.7, ny = e.y + e.chy * 2.7
                    if (e.charging === 0 || blocked(sim, nx, e.y, e.w, e.h) || blocked(sim, e.x, ny, e.w, e.h)) {
                        e.charging = 0; e.rest = 55
                    } else {
                        e.fx = e.chx; e.fy = e.chy; e.x = nx; e.y = ny
                        // #877 charge-dust: earth kicked behind the heels, every
                        // 6th moving frame, opposite the locked charge vector.
                        if ((e.t + e.seedOff) % 6 === 0) emit(sim, 'dust', e.x - e.chx * 7, e.y - e.chy * 7, { dirx: -e.chx, diry: -e.chy })
                    }
                    break
                }
                if (e.rest > 0) { e.rest--; break }
                if (dist < 92 && (e.t + e.seedOff) % 80 === 0) { e.st = 36; emit(sim, 'grunt', e.x, e.y); break }
                moveEnemy(sim, e, dx, dy, 0.32)
                break
            }
            case 'pod':
                if (e.t % 70 < 26) moveEnemy(sim, e, dx, dy, 0.5)
                break
            case 'maw': {
                const cyc = (e.t + e.seedOff) % 220
                e.open = cyc < 80 ? 1 : 0
                const sp = e.open ? 0.35 : 1.25
                if (e.vx === 0 && e.vy === 0) { e.vx = 1; e.vy = 0.8 }
                let nx = e.x + e.vx * sp, ny = e.y + e.vy * sp
                if (blocked(sim, nx, e.y, e.w, e.h)) e.vx = -e.vx
                if (blocked(sim, e.x, ny, e.w, e.h)) e.vy = -e.vy
                if (!blocked(sim, e.x + e.vx * sp, e.y + e.vy * sp, e.w, e.h)) { e.x += e.vx * sp; e.y += e.vy * sp }
                break
            }
            case 'wyrm': {
                e.seg.unshift({ x: e.x, y: e.y })
                if (e.seg.length > 60) e.seg.pop()
                const cyc = (e.t + e.seedOff) % 300
                e.open = cyc >= 200 && e.stagger <= 0 ? 1 : 0
                if (e.stagger > 0) { e.stagger-- }
                else {
                    const chase = Math.sin(e.t * 0.02) * 0.5 + 0.5
                    const wob = Math.sin(e.t * 0.05)
                    const spd = 0.85
                    moveEnemy(sim, e, dx / (dist || 1) * chase + wob * 0.8, dy / (dist || 1) * chase + Math.cos(e.t * 0.05) * 0.8, spd)
                }
                break
            }
            case 'king': {
                // The Hollow King: cinder mantle (gale strips it, only with the
                // vents sealed), slow heavy tread, telegraphed stomp-lunge, and
                // one pod-summon at half its fire. Steel reaches only the bare core.
                e.open = e.mantle <= 0 ? 1 : 0
                if (e.hp <= 5 && !e.summoned) {
                    e.summoned = 1
                    emit(sim, 'roar', e.x, e.y)
                    for (const off of [-14, 14]) {
                        const kid = makeEnemy({ type: 'pod', x: 0, y: 0, i: 70 + (off < 0 ? 0 : 1), drop: null })
                        kid.x = e.x + off; kid.y = e.y + 6; kid.t = e.t
                        if (blocked(sim, kid.x, kid.y, kid.w, kid.h)) kid.x = e.x
                        sim.enemies.push(kid)
                    }
                }
                if (e.st > 0) {
                    e.st--
                    if (e.st === 0) { const l = dist || 1; e.chx = dx / l; e.chy = dy / l; e.charging = 34 }
                    break
                }
                if (e.charging > 0) {
                    e.charging--
                    const nx = e.x + e.chx * 2.3, ny = e.y + e.chy * 2.3
                    if (e.charging === 0 || blocked(sim, nx, e.y, e.w, e.h) || blocked(sim, e.x, ny, e.w, e.h)) { e.charging = 0; e.rest = 50 }
                    else { e.fx = e.chx; e.fy = e.chy; e.x = nx; e.y = ny }
                    break
                }
                if (e.rest > 0) { e.rest--; break }
                if (dist < 110 && (e.t + e.seedOff) % 110 === 0) { e.st = 30; emit(sim, 'grunt', e.x, e.y); break }
                moveEnemy(sim, e, dx, dy, 0.72)
                break
            }
            case 'hawk': {
                // The Cinderhawk (#1623): rings the mesa stones, screeches to lock
                // the hero's row or column, then stoops down that locked line at
                // speed — the dodge is to step off the line. Steel only reaches it
                // while it sits the perch (dive is guarded in hurtEnemy).
                if (!e.roostSet) {
                    e.roostSet = 1
                    e.x = e.perch[0][0]; e.y = e.perch[0][1]
                    e.rest = 70; e.roost = 0
                }
                if (e.st > 0) { // screeching — the line locks as the call ends
                    e.st--
                    if (e.st === 0) {
                        e.lockAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'
                        e.dirSign = (e.lockAxis === 'x' ? Math.sign(dx) : Math.sign(dy)) || 1
                        e.charging = 56
                        emit(sim, 'dust', e.x, e.y)
                    }
                    break
                }
                if (e.charging > 0) {
                    e.charging--
                    const sp = 2.4
                    const nx = e.lockAxis === 'x' ? e.x + e.dirSign * sp : e.x
                    const ny = e.lockAxis === 'y' ? e.y + e.dirSign * sp : e.y
                    if (e.charging === 0 || blocked(sim, nx, ny, e.w, e.h)) {
                        e.charging = 0
                        e.roost = (e.roost + 1) % e.perch.length
                    } else {
                        e.x = nx; e.y = ny
                        e.fx = e.lockAxis === 'x' ? e.dirSign : 0
                        e.fy = e.lockAxis === 'y' ? e.dirSign : 0
                    }
                    break
                }
                // glide to the next perch, settle, ring a while, call again
                const p = e.perch[e.roost]
                const gx = p[0] - e.x, gy = p[1] - e.y
                const gd = Math.hypot(gx, gy)
                if (gd > 2.5) {
                    e.x += (gx / gd) * 1.5; e.y += (gy / gd) * 1.5
                    e.fx = gx / gd; e.fy = gy / gd
                } else {
                    e.x = p[0]; e.y = p[1]
                    if (e.rest <= 0) e.rest = 70
                    e.rest--
                    if (e.rest === 0 && dist < 140) { e.st = 24; emit(sim, 'roar', e.x, e.y) }
                }
                break
            }
        }

        // contact damage
        if (!e.hidden && Math.abs(h.x - e.x) < (HERO.w + e.w) / 2 && Math.abs(h.y - e.y) < (HERO.h + e.h) / 2 + 2) {
            hurtHero(sim, e.dmg)
            const l = Math.hypot(dx, dy) || 1
            const kx = (dx / l) * 7, ky = (dy / l) * 7
            if (!blocked(sim, h.x + kx, h.y + ky, HERO.w, HERO.h)) { h.x += kx; h.y += ky }
            else if (!blocked(sim, h.x + kx, h.y, HERO.w, HERO.h)) h.x += kx
            else if (!blocked(sim, h.x, h.y + ky, HERO.w, HERO.h)) h.y += ky
        }
    }
    if (sim.tick % 30 === 0) sim.enemies = sim.enemies.filter(e => !e.dead)
}

function checkTransitions(sim) {
    const s = scr(sim)
    const h = sim.hero
    // warp tiles (stairs / portals)
    const tx = tileOf(h.x), ty = tileOf(h.y)
    const w = warpAt(s, tx, ty)
    if (w) {
        // #10288 scout round 21: the warp HOME is inert for WARP_COOL ticks after
        // a room change — the return warp sitting beside an arrival spawn must not
        // catch a player who is still holding a direction through the transition.
        // Warps to any other screen fire on sight: the mouth stays a mouth.
        if (sim.warpCool > 0 && w.to === sim.homeScreen) return
        const dId = w.to.startsWith('d') ? w.to.slice(0, 4) : null
        if (dId) sim.lastDungeonEntry[dId] = { screen: sim.screen, x: h.x, y: h.y }
        spawnRoom(sim, w.to, [w.sx, w.sy])
        emit(sim, 'warp', h.x, h.y)
        return
    }
    // opened dungeon doors: stepping onto the tile walks you through (#781 —
    // before this, doors unlocked but led nowhere and the game was unwinnable)
    const dr = doorAt(s, tx, ty)
    if (dr && dr.to && doorOpen(sim, dr)) {
        const dId = dr.to.startsWith('d') ? dr.to.slice(0, 4) : null
        if (dId) sim.lastDungeonEntry[dId] = { screen: sim.screen, x: h.x, y: h.y }
        spawnRoom(sim, dr.to, dr.entry || SCREENS[dr.to].spawn || [7, 8])
        emit(sim, 'warp', h.x, h.y)
        return
    }
    // edge exits — thresholds at the border-tile CENTER (#781: the old <2/>SW*TS-2
    // bounds were physically unreachable, so on-foot overworld travel never worked;
    // a hero's center stops at ~4/172 against the wall)
    const cx = tileOf(h.x), cy = tileOf(h.y)
    let ex = null
    if (cy < 0 || h.y <= 8) ex = s.exits?.n
    else if (cy >= SH || h.y >= SH * TS - 8) ex = s.exits?.s
    else if (cx < 0 || h.x <= 8) ex = s.exits?.w
    else if (cx >= SW || h.x >= SW * TS - 8) ex = s.exits?.e
    if (ex) {
        const to = SCREENS[ex.to]
        spawnRoom(sim, ex.to, null)
        sim.hero.x = ex.x * TS + TS / 2
        sim.hero.y = ex.y * TS + TS / 2 + 4
        // keep hero just inside the new screen
        if (ex.y === 0) sim.hero.y = TS + 6
        if (ex.y === SH - 1) sim.hero.y = (SH - 1) * TS - 4
        if (ex.x === 0) sim.hero.x = TS + 4
        if (ex.x === SW - 1) sim.hero.x = (SW - 1) * TS - 4
        emit(sim, 'warp', sim.hero.x, sim.hero.y)
        void to
    }
}

function revive(sim) {
    sim.death = false
    sim.hero.hp = Math.min(sim.hero.max, 3)
    const m = /^d3-/.test(sim.screen) ? 'd3-e0' : /^d2-/.test(sim.screen) ? 'd2-f0' : /^d1-/.test(sim.screen) ? 'd1-e0' : /^d4-/.test(sim.screen) ? 'd4-0' : null
    if (m) spawnRoom(sim, m, SCREENS[m].spawn)
    else spawnRoom(sim, 'ow-11', null)
    emit(sim, 'revive', sim.hero.x, sim.hero.y)
}

function stepShop(sim, inp) {
    const menu = sim.shop.id === 'colporter' ? SECRET_SHOP : SHOP
    if (inp.aPressed) {
        const offer = menu[sim.shop.sel]
        if (offer.item === 'shield' && sim.items.shield) { say(sim, 'YE ALREADY CARRY A SHIELD', 100); return }
        if (offer.item === 'blade' && sim.items.blade) { say(sim, 'YE ALREADY CARRY THE EMBER BLADE', 100); return }
        // #10197: the README's law is ONE container for 400 embers — the shop's
        // two other one-time goods already guard their re-buy; the container did
        // not, so a farmed purse could grow hearts without bound.
        // #10197: the README's law is ONE container for 400 embers — the shop's
        // two other one-time goods already guard their re-buy; the container did
        // not, so a farmed purse could grow hearts without bound.
        if (offer.item === 'heart' && sim.flags.heartBox) { say(sim, 'ONE HEART CONTAINER PER TRAVELER', 100); return }
        if (sim.score >= offer.price) {
            sim.score -= offer.price
            if (offer.item === 'arrows') { grant(sim, 'arrows'); if (sim.shop.id === 'colporter') sim.items.arrows += 10 }
            else if (offer.item === 'bombs') { grant(sim, 'bombs'); sim.items.bombs += 3 } // shop bundle 4 = +3 after grant
            else grant(sim, offer.item)
            emit(sim, 'buy', sim.hero.x, sim.hero.y)
            if (offer.item === 'heart') sim.flags.heartBox = true
        } else say(sim, 'NOT ENOUGH EMBERS', 90)
    }
    if (inp.bPressed || inp.startPressed) sim.shop.open = false
        if (inp.upPressed) sim.shop.sel = (sim.shop.sel + menu.length - 1) % menu.length
    if (inp.downPressed) sim.shop.sel = (sim.shop.sel + 1) % menu.length
}

// ---- state & hash ----

const ITEM_BITS = (sim) =>
    (sim.items.sword ? 1 : 0) | (sim.items.bow ? 2 : 0) | (sim.items.shield ? 4 : 0) |
    (sim.items.bigkey ? 8 : 0) | (sim.items.gale ? 16 : 0)

const FLAG_BITS = (sim) => {
    let f = 0
    const keys = Object.keys(sim.flags).filter(k => k !== 'killed' && k !== 'chestsOpen' && k !== 'cracked' && k !== 'doorsOpen' && k !== 'switchesOn')
    keys.forEach(k => { if (sim.flags[k]) f |= 1 << (k.charCodeAt(0) % 8) })
    f |= Object.keys(sim.flags.cracked).length << 8
    f |= Object.keys(sim.flags.doorsOpen).length << 12
    f |= Object.keys(sim.flags.switchesOn).length << 16
    f |= Object.keys(sim.flags.chestsOpen).length << 20
    f |= Object.keys(sim.cut).length << 24
    return f | (sim.items.keys << 4)
}

export function hashState(sim) {
    let h = 2166136261
    const mix = (v) => { h ^= v | 0; h = Math.imul(h, 16777619) }
    mix(sim.tick); mix(sim.score); mix(sim.hero.hp); mix(sim.hero.max)
    mix(sim.seed)
    mix(Math.round(sim.hero.x * 4)); mix(Math.round(sim.hero.y * 4))
    mix(sim.screen.split('').reduce((a, c) => a + c.charCodeAt(0), 0))
    mix(ITEM_BITS(sim)); mix(FLAG_BITS(sim))
    mix(sim.enemies.reduce((a, e) => a + (e.dead ? 1 : 0) * 7 + Math.round(e.x) + Math.round(e.y) * 3, 0))
    mix(sim.npcs.reduce((a, n) => a + Math.round(n.x) + Math.round(n.y) * 3, 0))
    mix(Object.keys(sim.flags.ventsOff || {}).length)
    mix(sim.death ? 1 : 0); mix(sim.win ? 1 : 0)
    return h >>> 0
}

export function simState(sim) {
    return {
        tick: sim.tick,
        score: sim.score,
        done: !!sim.win,
        seed: sim.seed,
        hash: hashState(sim),
        hp: sim.hero.hp,
        maxHp: sim.hero.max,
        death: sim.death,
        deathT: sim.deathT,
        win: !!sim.win,
        shop: sim.shop.open,
        shopId: sim.shop.open ? sim.shop.id : null,
        screen: sim.screen,
        arc: sim.arc > 0 ? { dir: sim.arcDir, id: sim.arcId, frames: sim.arc, p: 1 - sim.arc / ARC_DUR } : null,
        items: { ...sim.items },
        progress: {
            cracked: { ...sim.flags.cracked },
            doors: { ...sim.flags.doorsOpen },
            switches: { ...sim.flags.switchesOn },
            chests: { ...sim.flags.chestsOpen },
            ventsOff: { ...sim.flags.ventsOff },
            boss1: sim.flags.boss1,
            boss2: sim.flags.boss2,
            boss3: sim.flags.boss3,
            boss4: sim.flags.boss4,
            emberTaken: sim.flags.emberTaken,
            dawnheart: sim.flags.dawnheart,
        },
        winKind: sim.flags.dawnheart ? 'dawn' : 'ember',
    }
}

// ---- save / continue (the vale remembers your name) ----
// Plain fields only: sim.rng is a closure, so the save is seed + everything the
// hash sees (#391). load rebuilds on a fresh createSim(seed) and restores the
// room's dynamic entities (pushed blocks) — enemies respawn on load exactly as
// they respawn on re-entry, which is what a save standing at a door means.
export function saveState(sim) {
    return {
        v: 1,
        seed: sim.seed,
        tick: sim.tick,
        screen: sim.screen,
        hero: { ...sim.hero },
        items: { ...sim.items },
        score: sim.score,
        flags: {
            cracked: { ...sim.flags.cracked }, doorsOpen: { ...sim.flags.doorsOpen },
            switchesOn: { ...sim.flags.switchesOn }, chestsOpen: { ...sim.flags.chestsOpen },
            ventsOff: { ...sim.flags.ventsOff },
            killed: { ...sim.flags.killed }, boss1: sim.flags.boss1, boss2: sim.flags.boss2, boss3: sim.flags.boss3, boss4: sim.flags.boss4,
            emberTaken: !!sim.flags.emberTaken, dawnheart: !!sim.flags.dawnheart,
            elderGifted: !!sim.flags.elderGifted,
            heartBox: !!sim.flags.heartBox, // #10197: the one-container law rides the save
        },
        cut: { ...sim.cut },
        lastDungeonEntry: { ...sim.lastDungeonEntry },
        blocks: sim.blocks.map(b => ({ id: b.id, x: b.x, y: b.y })),
        npcs: sim.npcs.map(n => ({ id: n.id, x: n.x, y: n.y, wi: n.wi, dwell: n.dwell })),
        win: !!sim.win,
        // #10288: the inertness window rides the save — a save made while the hero
        // stands inert ON a return warp must not fire it the moment a continue
        // restores the position with a cold clock.
        homeScreen: sim.homeScreen || null,
        warpCool: sim.warpCool | 0,
    }
}

export function loadState(sim, d) {
    if (!d || d.v !== 1 || !SCREENS[d.screen]) return false
    const fresh = createSim(d.seed)
    fresh.tick = d.tick | 0
    Object.assign(fresh.items, d.items)
    Object.assign(fresh.flags, d.flags)
    Object.assign(fresh.cut, d.cut)
    Object.assign(fresh.lastDungeonEntry, d.lastDungeonEntry)
    fresh.score = d.score | 0
    fresh.win = !!d.win
    spawnRoom(fresh, d.screen, null)
    for (const sb of d.blocks || []) {
        const b = fresh.blocks.find(x => x.id === sb.id)
        if (b) { b.x = sb.x; b.y = sb.y }
    }
    // townsfolk resume their stroll mid-step (old saves without npcs fall back
    // to the anchor — a harmless migration, #994)
    for (const sn of d.npcs || []) {
        const n = fresh.npcs.find(x => x.id === sn.id)
        if (n) { n.x = sn.x; n.y = sn.y; n.wi = sn.wi; n.dwell = sn.dwell }
    }
    Object.assign(fresh.hero, d.hero)
    // #10288: an old save carries no inertness window — arm the full cooldown so
    // a continue can never fire the warp home the saved position stands beside.
    fresh.homeScreen = d.homeScreen || null
    fresh.warpCool = d.warpCool != null ? d.warpCool | 0 : WARP_COOL
    Object.assign(sim, fresh)
    return true
}

export const TICK_MS = FIXED
