// SIM — Hyrule as a pure step(state, input). No DOM, no Math.random, ever:
// every enemy is a deterministic script reacting to Link, the same way the
// NES AI reacts with no RNG. The Node harness imports this file UNCHANGED and
// the attract demo replays the planner's own proven tick stream through it.
//
// Coordinates are pixels in the 256x176 play field; tiles are 16px.

import { TILE, COLS, ROWS, W, PLAY_H, screenOf, at, isWall } from './world.js'

export const CFG = {
    spd: 1.05, dmgBig: 2, dmgSmall: 1, iframe: 72, swingDur: 12,
    bombFuse: 70, bombR: 26, shopPrice: 20, invulnPickup: 0,
    // #13126: the 1986 manual's law — "Link can carry at most eight bombs."
    // The purse never counts past the cabinet's capacity: a gift that would
    // overflow lands at the cap (the capacity is the cabinet's, not the
    // gift's), and the HUD never reads above it. One law at every
    // bomb-grant site: giveBombs().
    bombCap: 8,
    // #11245: bow & arrows — the original's Level-1 bow hides under a
    // push-block staircase; arrows are a one-time 80-rupee shop trade and
    // then cost one rupee per shot. Arrow damage matches a bomb (2): the
    // fidelity record says Aquamentus falls to "2 bombs, 3 arrows".
    arrowPrice: 80, arrowCost: 1, arrowDmg: 2,
    // #11245: the blue candle — the shop's 60-rupee trade (the original's
    // price). One flame per screen (the blue candle's law), 1 damage like the
    // wooden sword, and it eats the forest's one burnable tree open to a
    // secret staircase.
    candlePrice: 60, flameDmg: 1, flameLife: 20, flameSpd: 1.6,
    // #11245: the boomerang — the original's Level-1 drop. It stuns most
    // monsters (a fixed freeze, the original's stun law) and one-shots the
    // weak ones (hp 1 — gels and kin die outright). No rupee cost; the
    // README records the placement move.
    boomerangSpd: 2.2, boomerangRange: 88, boomerangStun: 120,
}
export { W, PLAY_H }

const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const ENEMY = {
    octorok: { hp: 1, spd: 0.55, big: false }, blueoc: { hp: 2, spd: 0.62, big: true },
    moblin: { hp: 1, spd: 0.65, big: false }, bluemob: { hp: 2, spd: 0.7, big: true },
    tektite: { hp: 1, spd: 0, big: false }, keese: { hp: 1, spd: 0.5, big: false },
    zol: { hp: 2, spd: 0, big: false }, gel: { hp: 1, spd: 0.9, big: false },
    stalfos: { hp: 2, spd: 0.75, big: true },
    aquamentus: { hp: 6, spd: 0, big: true },
}

const fnv = (h, s) => { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0 } return h }

export function stateHash(s) {
    let h = 2166136261
    h = fnv(h, `${s.scr}|${Math.round(s.px * 4)},${Math.round(s.py * 4)}|${s.dir}|${s.hearts}|${s.rupees}|${s.bombs}|${s.keys}|${s.end}|${[s.flags.sword, s.flags.swordTier, s.flags.crack, s.flags.switch, s.flags.keyDoor, s.flags.bossDead, s.flags.triforce, s.flags.bow, s.flags.arrows, s.flags.candle, s.flags.burnt, s.flags.recorder, s.flags.raft, s.flags.boomerang, s.flags.ladder].join(',')}|${s.tick}`) // #11282: keys + the key door join the determinism pin; #11245 gap 5: the blade tier joins too; #11245: the bow + arrows join; #11245: the candle + the burnt tree join; #11245: the raft joins; #11245: the boomerang joins; #11245 gap 5: the ladder joins
    for (const e of s.enemies) h = fnv(h, `${e.type}${Math.round(e.x * 4)},${Math.round(e.y * 4)},${e.hp},${e.t},${e.stun || 0}`) // #11245: the stun timer joins the enemy pin — a frozen monster hashes differently from a walking one at the same spot
    for (const q of s.shots) h = fnv(h, `q${Math.round(q.x * 4)},${Math.round(q.y * 4)}`)
    return h >>> 0
}

function findBlocks(scr) {
    const out = []
    if (scr.kind !== 'dungeon') return out
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (at(scr, c, r) === 'B') out.push({ c, r, id: out.length })
    }
    return out
}
function findPots(scr) {
    const out = []
    if (scr.kind !== 'dungeon') return out
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (at(scr, c, r) === 'p') out.push({ c, r, smashed: false, loot: null })
    }
    return out
}
// pot loot: fixed, per room, in scan order (no rolls anywhere in this game)
const POT_LOOT = { D0: ['rupee5', 'heart', 'rupee1'], D1: ['heart', 'rupee5', 'rupee1'], D2: ['rupee5', 'heart'], D1W: ['rupee5', 'heart'] }

// #11245 gap 5: the original's three blades — fixed damage per swing, fixed
// world placements, never drops. Wooden (the cave gift) deals 1, the white
// sword 2, the magical sword 4. The upgrades wait where the original's maps
// put theirs: the white sword on the east shore of the lake pond (LAKE
// SHORE 0,0), the magical sword under the graveyard's west gravestone
// (GRAVEYARD 1,2). You find them; they don't find you.
export const SWORD_DMG = { 1: 1, 2: 2, 3: 4 }
const GIVE_WHAT = { 2: 'white', 3: 'magical' }
export const SWORD_PLACES = [
    { scr: '0,0', c: 9, r: 3, tier: 2 }, // white sword — east shore of the lake
    { scr: '1,2', c: 3, r: 7, tier: 3 }, // magical sword — under the west gravestone
]

// #11245: the recorder — the original's whirlwind-warp item hides in Level 4,
// which this port does not carry; the graveyard's northeast field holds it
// instead (the README records the move). Facing UP and playing it opens the
// port's one door: the warp lands Link on DOOR CLIFFS at the Level-1 entrance.
export const RECORDER_PLACE = { scr: '1,2', c: 12, r: 2 }

// #11245: the raft — the original's water-crossing item. This port's two lakes
// are landlocked, so the raft's job is the SOUTH SHORE islet: one dirt tile
// ringed by water, holding the heart container the raft buys (world.js and the
// README record the move). The find is fixed and walk-over, on LAKE SHORE's
// south bank — the shore the lake is named for.
export const RAFT_PLACE = { scr: '0,0', c: 7, r: 4 }
// #11245: the boomerang — the original's Level-1 drop. This port sets it on
// D1's open south corridor (the gel-room floor of the original's Level 1, in
// spirit); walk-over take, like every other fixed placement. Open floor, off
// every locked/secret edge: the planner's BFS route never notices it.
export const BOOMERANG_PLACE = { scr: 'D1', c: 4, r: 9 }
// #11245 gap 5: the ladder — the original's gap-crosser. This port's one
// gap: the chasm glade on NORTHERN FLATS ('2,0'), a 2x2 pocket ringed by
// chasm tiles and the screen edge, holding the heart container the ladder
// buys. The find waits on TEKTITE FLATS' open field, one screen south of
// the glade — fixed placement, walk-over take, the law of every gift.
export const LADDER_PLACE = { scr: '2,1', c: 12, r: 7 }

function doorsOf(id) {
    const scr = screenOf(id)
    const out = []
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const ch = at(scr, c, r)
        // #11282: 'L' is the locked-door tile (the legend always carried it);
        // 'O' the open doorway. Both resolve through the screen's edge data.
        if (ch !== 'O' && ch !== 'L') continue
        let dir = r === 0 ? 'up' : r === ROWS - 1 ? 'down' : c === 0 ? 'west' : 'east'
        const e = scr[dir]
        if (!e) continue
        out.push({ c, r, to: e.to, dir, locked: !!e.locked, key: !!e.key })
    }
    return out
}

function makeEnemy(d, i) {
    const E = ENEMY[d.type]
    return {
        type: d.type, i, x: d.x * TILE, y: d.y * TILE, hp: E.hp, t: i * 13,
        dir: ['left', 'up', 'right', 'down'][i % 4], kx: 0, ky: 0, state: 0, t0: 0, dx: 0, dy: 0,
        stun: 0, // #11245: the boomerang's freeze timer — 0 means walking
    }
}

export function makeGame(opts = {}) {
    const st = {
        tick: 0, scr: '1,1', px: 7 * TILE, py: 5 * TILE, dir: 'up', anim: 0, walk: 0,
        hearts: 6, maxHearts: 6, rupees: 0, bombs: 0, keys: 0, // #11282: keys join the purse
        inv: 0, swing: 0, swingDir: 'up', prevA: false, prevB: false, prevC: false, prevE: false, prevRec: false, prevG: false, hit: [], pushDir: null, pushN: 0, kx: 0, // #11245: prevRec — the recorder's edge; #11245: prevG — the boomerang's edge
        trans: null, talk: null, bomb: null, dieT: 0, end: null, noCross: 0, candleUsed: false, // #11245: candleUsed — the blue candle's one flame per screen, reset by startWipe
        emptyT: 0, gotT: 0, gotWhat: null, cool: 0, // #6946: empty-hand jab + sword-get celebration timers; #11245: gotWhat picks the get-banner, cool is the buyfail beat
        enemies: [], items: [], shots: [], parts: [],
        blocks: [], pots: [],
        flags: { sword: false, swordTier: 0, crack: false, switch: false, keyDoor: false, swordTaken: false, bombsTaken: false, bought: false, bossDead: false, triforce: false, bow: false, arrows: false, candle: false, burnt: false, recorder: false, raft: false, boomerang: false, ladder: false, container: {} }, // #11245: the recorder + the raft join the flags; #11282: keyDoor — the west L door stays open once a key turns it; #11245 gap 5: swordTier 0 none / 1 wooden / 2 white / 3 magical; #11245: bow + arrows; #11245: candle + burnt (the burnable tree, eaten by flame); #11245: the boomerang joins; #11245 gap 5: the ladder joins
        visited: { '1,1': true },
        ledger: { kills: {}, dmgTaken: 0, blocked: 0, rupeeGot: 0, rupeeSpent: 0, bombsUsed: 0, bossHits: 0, pots: 0, swings: 0 },
        events: [], slack: !!opts.slack, price: opts.slack ? 5 : CFG.shopPrice, arrowPrice: CFG.arrowPrice, candlePrice: CFG.candlePrice,
    }
    const scr = screenOf(st.scr)
    st.enemies = (scr.enemies || []).filter((d) => ENEMY[d.type]).map(makeEnemy)
    spawnLoot(st, scr, st.scr) // #13084: the fresh cart wears the START screen's loot with its cast
    return st
}

// The ground-loot law (#13084): a room's authored drops are worn on EVERY
// entry — fresh cart included. enterRoom and makeGame both call this, so the
// START lawn wears its rupees and hearts identically fresh and re-entered
// (scout round 2 found it wore two states: makeGame spawned only the cast).
function spawnLoot(s, scr, id) {
    s.items = []
    for (const d of (scr.enemies || [])) {
        if (d.type === 'rupee' || d.type === 'heart') {
            if (s.slack && d.type === 'heart' && id === '1,0') continue
            s.items.push({ kind: d.type, worth: d.worth || 2, x: d.x * TILE, y: d.y * TILE, t: 0 })
        }
    }
    if (scr.container && !s.flags.container[id]) {
        if (!s.slack) s.items.push({ kind: 'container', x: scr.container[0] * TILE, y: scr.container[1] * TILE, t: 0 })
    }
}

// room entry: rebuild the per-visit cast (respawn, like the original), keep
// the persistent flags (cracked wall, pushed block, triforce, purchases)
function enterRoom(s, id, spawnC, spawnR, dir, kind = 'wipe') {
    s.scr = id
    const scr = screenOf(id)
    s.enemies = (scr.enemies || []).filter((d) => ENEMY[d.type]).map(makeEnemy)
    s.shots.length = 0
    s.bomb = null
    s.talk = null
    if (scr.kind === 'dungeon') {
        s.pots = findPots(scr).map((p, i) => ({ ...p, loot: (POT_LOOT[id] || [])[i] || null }))
        if (!s.blocks.length) s.blocks = findBlocks(screenOf('D1'))
    }
    spawnLoot(s, scr, id)
    if (!s.visited[id]) { s.visited[id] = true; s.events.push({ e: 'discover', scr: id }) }
    s.events.push({ e: 'enter', scr: id })
    // solid-spawn: slide inward until not inside geometry
    let c = Math.max(1, Math.min(COLS - 2, spawnC)); let r = Math.max(1, Math.min(ROWS - 2, spawnR))
    const trySpots = [[c, r], [c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]
    for (const [tc, tr] of trySpots) {
        if (!solid(s, tc * TILE + 8, tr * TILE + 10)) { c = tc; r = tr; break }
    }
    s.px = c * TILE; s.py = r * TILE - 2
    // step IN from the tripwire: landing with px<=6 after a left-cross means
    // the next tick computes dir='left' again and the screens ping-pong
    if (kind === 'wipe') {
        // Do NOT nudge the spawn — that parks the box inside the boulder row.
        // Instead: for a few ticks the edge we came in from is refused, so the
        // tripwire can't ping-pong us back before the route turns away.
        s.noCross = 24
    }
    if (id === 'D2') s.events.push({ e: 'bossroom' })
}

// Death does not end the quest: the original wakes Link at the first house
// with the sword, rupees, bombs and every persistent flag intact. The old
// path (end='dead' -> GAME OVER -> attract -> makeGame) wiped the whole run
// — scout round 1 (#11212) measured it: hearts 6, rupees 0, bombs 0,
// swordTaken false after a restart. wakeAtHome keeps purse + flags, refills
// hearts, and rebuilds the START cast like any other room entry. The
// gameover screen in index.jsx is now unreachable by design; it stays put
// until a polish pass decides its fate.
function wakeAtHome(s) {
    s.hearts = s.maxHearts
    s.inv = CFG.iframe * 2
    s.kx = 0
    s.dieT = 0
    enterRoom(s, '1,1', 7, 5, 'up')
    s.events.push({ e: 'wake' })
}

const startWipe = (s, to, c, r, dir, kind = 'wipe') => {
    s.candleUsed = false // #11245: the blue candle's one-flame-per-screen law resets on every screen change — the original's exact rule
    s.trans = { t: 0, kind, to, c, r, dir }
    s.events.push({ e: kind === 'cave' ? 'caveOut' : 'wipe' })
}

function solid(s, x, y, sail) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return true
    const scr = screenOf(s.scr)
    const kind = scr.kind
    const c = Math.floor(x / TILE); const r = Math.floor(y / TILE)
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return true
    const ch = at(scr, c, r)
    // #11283: block solidity is ENTITY-driven, never the map char. The 'B' in
    // the rows is only the spawn marker findBlocks() reads; once the block is
    // pushed its entity moves and the vacated tile must open. A `ch === 'B'`
    // wall here pinned the spawn tile forever, so the block could move exactly
    // once and the bot could never follow it onto the switch (the D1 push leg
    // of the win route stalled here).
    if (s.blocks.some((b) => b.c === c && b.r === r)) return true
    if (s.pots.some((p) => p.c === c && p.r === r && !p.smashed)) return true
    if (ch === 'T') return !s.flags.crack
    if (ch === 'Y') return !s.flags.burnt // #11245: the burnable tree walls the planner's BFS until the candle's flame eats it
    // #11245: the raft — with it, water is a deck, not a wall. Only the player's
    // move path asks (sail=true): enemies, shots and the planner's BFS never
    // sail, so the lake stays shore-bound for everything but Link.
    if (ch === 'W' && sail && s.flags.raft) return false
    // #11245 gap 5: the ladder — with it, the chasm is a step, not a wall.
    // The raft's exact law worn by a rift: only the player's move path and
    // knockback ask (sail=true), so enemies, shots and the planner's BFS
    // never cross, and the glade stays sealed for everything but Link.
    if (ch === 'G' && sail && s.flags.ladder) return false
    if (ch === 'O' || ch === 'L') { // #11282: the L tile is a door, not just a wall
        const d = doorsOf(s.scr).find((q) => q.c === c && q.r === r)
        if (d) {
            if (d.locked && !s.flags.switch) return true
            if (d.key && !s.flags.keyDoor && s.keys === 0) return true // the key door holds until a key is in hand
            return false
        }
    }
    return isWall(ch, kind)
}

function boxSolid(s, cx, cy, sail) {
    const HW = 5; const HH = 5
    return solid(s, cx - HW, cy - HH, sail) || solid(s, cx + HW, cy - HH, sail) || solid(s, cx - HW, cy + HH, sail) || solid(s, cx + HW, cy + HH, sail)
}

function tryMove(s, dx, dy, sail) {
    let cx = s.px + 8; let cy = s.py + 10
    if (dx && !boxSolid(s, cx + dx, cy, sail)) s.px += dx
    if (dy && !boxSolid(s, cx, cy + dy, sail)) s.py += dy
}


function hurt(s, amt, fromX) {
    if (s.inv > 0 || s.end || s.trans || s.dieT) return
    s.hearts -= amt
    s.ledger.dmgTaken += amt
    s.inv = CFG.iframe
    s.kx = (s.px + 8 < fromX ? -1 : 1) * 3
    s.events.push({ e: 'hurt' })
    if (s.hearts <= 0) { s.hearts = 0; s.dieT = 80; s.events.push({ e: 'die' }) }
}

function killEnemy(s, e, idx) {
    s.ledger.kills[e.type] = (s.ledger.kills[e.type] || 0) + 1
    s.events.push({ e: 'kill', type: e.type, x: e.x, y: e.y })
    if (e.type === 'zol') {
        for (const [ox] of [[-6], [6]]) s.enemies.push({ type: 'gel', i: e.i + 9, x: e.x + ox, y: e.y, hp: 1, t: 0, dir: 'down', kx: 0, ky: 0, state: 0, t0: 0, dx: 0, dy: 0, stun: 0 })
    }
    // NES drop tables were per-enemy and fixed, not random — keep it fixed.
    // octoroks and blue octoroks feed you (NES drop tables leaned heavily on
    // hearts at low levels); keese pay the rent in rupees.
    if (e.type === 'tektite') s.items.push({ kind: 'rupee', worth: 1, x: e.x, y: e.y, t: 0 })
    // #11282: the moblin carries a key — the 1986 cabinet's dungeon enemies
    // held the keys on fixed tables, and D1's key door is the sink.
    if (e.type === 'moblin') s.items.push({ kind: 'key', x: e.x, y: e.y, t: 0 })
    // #13113: the stalfos pays — the 1986 cabinet's Stalfos drops from a
    // fixed ten-slot table: 5 rupees most often, then a rupee, a heart, a
    // clock (59% of kills). The port's law is one fixed drop per enemy, and
    // the modal row is the chart's C group — 5 rupees — the #11282 comment
    // always claimed the stalfos wore. Now it does.
    if (e.type === 'stalfos') s.items.push({ kind: 'rupee', worth: 5, x: e.x, y: e.y, t: 0 })
    // #13524: one drop per enemy, the port's own law (#13113). The keese used
    // to sit on BOTH lines — a heart from the feeder row plus its table drop
    // — paying a double purse for one kill. It wears the table only: hearts
    // on the even slots, the rent rupee on the odd ones.
    if (e.type === 'blueoc' || e.type === 'octorok' || (e.type === 'gel' && e.i % 3 === 0)) s.items.push({ kind: 'heart', x: e.x, y: e.y, t: 0 })
    if (e.type === 'keese') s.items.push(e.i % 2 === 0 ? { kind: 'heart', x: e.x, y: e.y, t: 0 } : { kind: 'rupee', worth: 1, x: e.x, y: e.y, t: 0 })
    if (e.type === 'aquamentus') { s.flags.bossDead = true; s.events.push({ e: 'bossdown' }) }
    s.enemies.splice(idx, 1)
}

function swordBox(s) {
    const [dx, dy] = DIRV[s.swingDir]
    const cx = s.px + 8 + dx * 18; const cy = s.py + 10 + dy * 18
    return { x: cx - 9, y: cy - 9, w: 18, h: 18 }
}
const inBox = (e, b) => e.x + 12 > b.x && e.x + 4 < b.x + b.w && e.y + 13 > b.y && e.y + 4 < b.y + b.h

// #13126: one law at every bomb-grant site — the purse clamps at the
// cabinet's capacity (CFG.bombCap; the 1986 manual: "Link can carry at most
// eight bombs"). A gift that would overflow lands at the cap, and the
// returned `got` lets the grant event tell the truth about what landed
// instead of eating the excess silently. The authored gift sizes are the
// port's content; the cap is the cabinet's rule that constrains them.
function giveBombs(s, n) {
    const got = Math.max(0, Math.min(n, CFG.bombCap - s.bombs))
    s.bombs += got
    return got
}

export function step(s, inp) {
    if (s.noCross > 0) s.noCross--
    s.tick++
    if (s.inv > 0) s.inv--
    if (s.emptyT > 0) s.emptyT--
    if (s.gotT > 0) s.gotT--
    if (s.cool > 0) s.cool-- // #11245: the buyfail beat counts down — the merchant gives the player room to step back

    if (s.trans) {
        s.trans.t++
        if (s.trans.t === 18) {
            const tr = s.trans
            if (tr.to === null) { s.end = s.end || 'dead' } // (death handled elsewhere)
            else enterRoom(s, tr.to, tr.c, tr.r, tr.dir, tr.kind)
        }
        if (s.trans.t >= 36) s.trans = null
        return drain(s)
    }

    if (s.dieT > 0) {
        s.dieT--
        if (s.dieT === 0) wakeAtHome(s)
        return drain(s)
    }
    if (s.end) return drain(s)

    // ---- talk -----------------------------------------------------------
    if (s.talk) {
        const pressed = inp.a && !s.prevA
        if (pressed) {
            s.talk.i++
            s.events.push({ e: 'talk' })
            if (s.talk.i >= s.talk.lines.length) {
                const g = s.talk.gives
                if (g === 'sword' && !s.flags.swordTaken) { s.flags.sword = s.flags.swordTaken = true; s.flags.swordTier = Math.max(s.flags.swordTier, 1); s.gotT = 90; s.gotWhat = 'sword'; s.events.push({ e: 'give', what: 'sword' }) } // #11245 gap 5: the gift is the wooden blade — it never downgrades a world-found white/magical sword; #11245: gotWhat picks the get-banner (a later bow must not re-banner as a sword)
                if (g === 'bombs5' && !s.flags.bombsTaken) {
                    // #13126: the gift keeps its authored size; the purse's cap is the rule that constrains it.
                    s.flags.bombsTaken = true
                    const got = giveBombs(s, s.slack ? 4 : 5)
                    s.events.push({ e: 'give', what: 'bombs', got })
                }
                if (g === 'buy') {
                    // #13126: the trade charges its spoken price; the cap is what lands.
                    if (s.rupees >= s.price) { s.rupees -= s.price; s.ledger.rupeeSpent += s.price; const got = giveBombs(s, 4); s.flags.bought = true; s.events.push({ e: 'buy', got }) }
                    else { s.events.push({ e: 'buyfail' }); s.cool = 45 } // #11245: the refused trade shuts the talk for ~0.75s — without the beat a broke player stood in a talk-restart loop forever
                }
                if (g === 'arrows') { // #11245: the arrow trade — one-time 80 rupees, then a rupee per shot (the original's law)
                    if (s.rupees >= s.arrowPrice) { s.rupees -= s.arrowPrice; s.ledger.rupeeSpent += s.arrowPrice; s.flags.arrows = true; s.events.push({ e: 'buy' }) }
                    else { s.events.push({ e: 'buyfail' }); s.cool = 45 }
                }
                if (g === 'candle') { // #11245: the candle trade — one-time 60 rupees, the original's price (the blue candle)
                    if (s.rupees >= s.candlePrice) { s.rupees -= s.candlePrice; s.ledger.rupeeSpent += s.candlePrice; s.flags.candle = true; s.events.push({ e: 'buy' }) }
                    else { s.events.push({ e: 'buyfail' }); s.cool = 45 }
                }
                s.talk = null
            }
        }
        s.prevA = inp.a
        return drain(s)
    }

    const scr = screenOf(s.scr)

    // shop/cave touch talks
    const doneTalk = (g) => (g === 'sword' && s.flags.swordTaken) || (g === 'bombs5' && s.flags.bombsTaken)
    // #11245: the merchant trades in sequence — the bomb trade first (this
    // port's one-shot buy), then the arrow trade, then the candle; once all
    // three are done the counter closes. The original's menu shows all goods
    // at once; a single merchant upsells instead (README: port deviations).
    // `cool` is the buyfail beat: a refused trade shuts the talk briefly so
    // the player can walk away instead of being held in a restart loop.
    const tradeDone = (g) => (g === 'buy' && s.flags.bought) || (g === 'arrows' && s.flags.arrows) || (g === 'candle' && s.flags.candle)
    const talkDef = scr.kind === 'shop' && s.cool <= 0
        ? (tradeDone('buy') ? (tradeDone('arrows') ? (tradeDone('candle') ? null : scr.talk3) : scr.talk2) : scr.talk)
        : null
    const chat = talkDef && !doneTalk(talkDef.gives)
    if (chat) {
        const [tc, tr] = talkDef.at
        const vr = talkDef.gives === 'buy' || talkDef.gives === 'arrows' || talkDef.gives === 'candle' ? 14 : 24
        if (Math.abs(s.px + 8 - (tc * TILE + 8)) < 14 && Math.abs(s.py + 10 - (tr * TILE + 8)) < vr) {
            s.talk = { ...talkDef, i: 0 }
            s.events.push({ e: 'talkStart', who: talkDef.who })
            s.prevA = inp.a
            return drain(s)
        }
    }

    // ---- movement -------------------------------------------------------
    let mx = (inp.r ? 1 : 0) - (inp.l ? 1 : 0)
    let my = (inp.d ? 1 : 0) - (inp.u ? 1 : 0)
    if (mx || my) {
        s.walk++
        s.dir = mx > 0 ? (my > 0 ? 'down' : my < 0 ? 'up' : 'right') : mx < 0 ? (my > 0 ? 'down' : my < 0 ? 'up' : 'left') : my > 0 ? 'down' : my < 0 ? 'up' : s.dir
    } else s.walk = 0
    const sp = CFG.spd
    if (mx && my) { const d = sp * 0.78; tryMove(s, mx * d, my * d, true) } // #11245: the player's move path is the only one that asks — sail=true
    else if (mx) tryMove(s, mx * sp, 0, true)
    else if (my) tryMove(s, 0, my * sp, true)

    // knockback
    if (s.kx) { tryMove(s, s.kx, 0, true); s.kx *= 0.6; if (Math.abs(s.kx) < 0.3) s.kx = 0 } // #11245: knockback is the player's own slide — a hit at the lake's edge slides a sailing Link across the water instead of dead-stopping him at the shore

    // ---- push blocks ----------------------------------------------------
    if ((mx || my) && s.walk > 0) {
        const dx = Math.sign(mx); const dy = Math.sign(my)
        const dir = dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up'
        const fx = s.px + 8 + dx * 9; const fy = s.py + 10 + dy * 9
        const fc = Math.floor(fx / TILE); const fr = Math.floor(fy / TILE)
        const blk = s.blocks.find((b) => b.c === fc && b.r === fr)
        if (blk && dir === (dx ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'))) {
            if (s.pushDir === dir) s.pushN++
            else { s.pushDir = dir; s.pushN = 1 }
            if (s.pushN >= 10 && s.pushN % 10 === 0) {
                const nc = fc + dx; const nr = fr + dy
                const ch = at(scr, nc, nr)
                if (!solid(s, nc * TILE + 8, nr * TILE + 8) && ch !== 'O' && ch !== 's') {
                    blk.c = nc; blk.r = nr; s.events.push({ e: 'push' })
                } else if (ch === 's') {
                    blk.c = nc; blk.r = nr; s.flags.switch = true
                    s.events.push({ e: 'switch' })
                }
            }
        } else { s.pushDir = null; s.pushN = 0 }
    } else { s.pushDir = null; s.pushN = 0 }

    // ---- sword ----------------------------------------------------------
    const aPress = inp.a && !s.prevA
    if (aPress && !s.swing) {
        // #6946: before the old man's gift, A is an empty-hand jab with real
        // feedback (the old code swung an invisible sword — the playtest read
        // it as "Z does nothing"). After the gift, the arc as always.
        if (!s.flags.sword) { s.emptyT = 16; s.events.push({ e: 'empty' }) }
        else if (scr.kind !== 'shop') { s.swing = CFG.swingDur; s.swingDir = s.dir; s.hit = []; s.ledger.swings++ ; s.events.push({ e: 'swing' }) }
    }
    if (s.swing) {
        s.swing--
        if (s.swing <= CFG.swingDur - 4 && s.swing >= 4) {
            const b = swordBox(s)
            for (let i = s.enemies.length - 1; i >= 0; i--) {
                const e = s.enemies[i]
                if (s.hit.includes(i) || !inBox(e, b)) continue
                s.hit.push(i)
                e.hp -= SWORD_DMG[s.flags.swordTier] || 1 // #11245 gap 5: blade-tier damage (the || 1 guards a pre-tier save)
                if (e.type === 'aquamentus') s.ledger.bossHits++
                s.events.push({ e: 'ehit', x: e.x, y: e.y })
                if (e.hp <= 0) killEnemy(s, e, i)
            }
            for (const p of s.pots) {
                if (!p.smashed && p.c === Math.floor((b.x + b.w / 2) / TILE) && p.r === Math.floor((b.y + b.h / 2) / TILE)) {
                    p.smashed = true; s.ledger.pots++
                    s.events.push({ e: 'pot', x: p.c, y: p.r })
                    if (p.loot) {
                        const kind = p.loot === 'heart' ? 'heart' : 'rupee'
                        s.items.push({ kind, worth: p.loot === 'rupee5' ? 5 : 1, x: p.c * TILE, y: p.r * TILE, t: 0 })
                    }
                }
            }
        }
        if (s.swing === 0) s.hit = []
    }
    s.prevA = inp.a

    // ---- bombs ----------------------------------------------------------
    if (inp.b && !s.prevB && s.bombs > 0 && !s.bomb && scr.kind !== 'shop') {
        s.bombs--; s.ledger.bombsUsed++
        s.bomb = { x: s.px + 8 + DIRV[s.dir][0] * 26, y: s.py + 10 + DIRV[s.dir][1] * 26, t: 0 }
        s.events.push({ e: 'bomb' })
    }
    s.prevB = inp.b

    // #11245: the bow — C fires an arrow while Link carries BOTH the bow and
    // arrows; the original charges one rupee per shot. The arrow is a real
    // projectile (2 damage, same as a bomb), wall-blocked, and never hurts
    // Link — the shots loop's arrow branch owns that law.
    if (inp.c && !s.prevC && s.flags.bow && s.flags.arrows && s.rupees >= CFG.arrowCost && scr.kind !== 'shop') {
        s.rupees -= CFG.arrowCost; s.ledger.rupeeSpent += CFG.arrowCost
        const [dx, dy] = DIRV[s.dir]
        s.shots.push({ kind: 'arrow', x: s.px + 8 + dx * 10, y: s.py + 10 + dy * 10, vx: dx * 2.2, vy: dy * 2.2, dmg: CFG.arrowDmg })
        s.events.push({ e: 'bowshot' })
    }
    s.prevC = inp.c

    // #11245: the candle — E throws the blue candle's one flame per screen.
    // 1 damage like the wooden sword, it eats the forest's burnable tree, and
    // (like the arrow) it never hurts Link — a recorded port law, and the
    // shots loop's flame branch owns the rest.
    if (inp.e && !s.prevE && s.flags.candle && !s.candleUsed && scr.kind !== 'shop') {
        s.candleUsed = true
        const [fx, fy] = DIRV[s.dir]
        s.shots.push({ kind: 'flame', x: s.px + 8 + fx * 10, y: s.py + 10 + fy * 10, vx: fx * CFG.flameSpd, vy: fy * CFG.flameSpd, dmg: CFG.flameDmg, life: CFG.flameLife })
        s.events.push({ e: 'candle' })
    }
    s.prevE = inp.e

    // #11245: the recorder — R (pad: REC) plays the whirlwind song. The
    // original's law: the direction Link faces picks the destination. This
    // port carries one dungeon, so facing UP opens the one door — the warp
    // lands Link on DOOR CLIFFS at the Level-1 entrance, facing the door.
    // Any other direction: the song plays and the whirlwind does not come.
    if (inp.rec && !s.prevRec && s.flags.recorder && scr.kind !== 'shop') {
        if (s.dir === 'up') { startWipe(s, '1,0', 7, 1, 'up', 'warp'); s.events.push({ e: 'warp' }) }
        else { s.events.push({ e: 'warpfail' }) }
    }
    s.prevRec = inp.rec

    // #11245: the boomerang — G (pad: BOOM) throws it. One boomerang in
    // flight at a time (the original's law: you cannot juggle two), and the
    // shop wall stands like every other throw. The shots loop's boomerang
    // branch owns the out-and-return law and the stun/kill law.
    if (inp.g && !s.prevG && s.flags.boomerang && !s.shots.some((q) => q.kind === 'boomerang') && scr.kind !== 'shop') {
        const [gx, gy] = DIRV[s.dir]
        s.shots.push({ kind: 'boomerang', x: s.px + 8 + gx * 10, y: s.py + 10 + gy * 10, vx: gx * CFG.boomerangSpd, vy: gy * CFG.boomerangSpd, phase: 'out', dist: 0, ttl: 300, hits: [] })
        s.events.push({ e: 'throw' })
    }
    s.prevG = inp.g
    if (s.bomb) {
        s.bomb.t++
        if (s.bomb.t >= CFG.bombFuse) {
            const { x, y } = s.bomb
            s.events.push({ e: 'boom', x, y })
            s.bomb = null
            for (let i = s.enemies.length - 1; i >= 0; i--) {
                const e = s.enemies[i]
                if ((e.x + 8 - x) ** 2 + (e.y + 8 - y) ** 2 < CFG.bombR ** 2) {
                    e.hp -= 2
                    if (e.type === 'aquamentus') s.ledger.bossHits++
                    if (e.hp <= 0) killEnemy(s, e, i)
                }
            }
            const tc = Math.floor(x / TILE); const tr = Math.floor(y / TILE)
            for (const [c, r] of [[tc, tr], [tc + 1, tr], [tc - 1, tr], [tc, tr + 1], [tc, tr - 1]]) {
                if (at(scr, c, r) === 'T' && !s.flags.crack) { s.flags.crack = true; s.events.push({ e: 'secret' }) }
            }
            if ((s.px + 8 - x) ** 2 + (s.py + 10 - y) ** 2 < CFG.bombR ** 2) hurt(s, 2, x)
        }
    }

    // ---- pickups --------------------------------------------------------
    for (let i = s.items.length - 1; i >= 0; i--) {
        const it = s.items[i]; it.t++
        if (Math.abs(it.x - s.px) < 14 && Math.abs(it.y - s.py) < 16) {
            if (it.kind === 'rupee') { s.rupees += it.worth; s.ledger.rupeeGot += it.worth; s.events.push({ e: 'rupee', v: it.worth }) }
            if (it.kind === 'heart') { s.hearts = Math.min(s.maxHearts, s.hearts + 2); s.events.push({ e: 'heart' }) }
            if (it.kind === 'key') { s.keys++; s.events.push({ e: 'key' }) } // #11282: the key joins the purse
            if (it.kind === 'container') { s.maxHearts += 2; s.hearts = s.maxHearts; s.flags.container[s.scr] = true; s.events.push({ e: 'container' }) }
            s.items.splice(i, 1)
        }
    }

    // ---- world sword shrines (#11245 gap 5) --------------------------------
    // Fixed placements, walk-over pickup. A shrine only ever UPGRADES the
    // tier (the magical sword never downgrades to white, a taken shrine
    // never re-fires), and taking one IS taking a sword — flags.sword
    // lights even if the cave gift was skipped. The `what` name comes from
    // a table, never a ternary on the push line: the §9(d) event audit
    // scrapes ternary shapes that follow an event key, and a ternary here
    // would file white/magical as phantom events (this comment learned that
    // the hard way — do not put a question-mark ternary near an event key).
    for (const pl of SWORD_PLACES) {
        if (pl.scr !== s.scr || s.flags.swordTier >= pl.tier) continue
        if (Math.abs(pl.c * TILE + 8 - (s.px + 8)) < 12 && Math.abs(pl.r * TILE + 8 - (s.py + 10)) < 14) {
            s.flags.sword = true
            s.flags.swordTier = pl.tier
            s.gotT = 90
            s.gotWhat = 'sword' // #11245: the banner names the gift — a bow taken earlier must not re-banner
            s.events.push({ e: 'give', what: GIVE_WHAT[pl.tier] })
        }
    }

    // #11245: the recorder — one fixed placement (the graveyard's east
    // field), walk-over take, banner like every other gift. The original's
    // Level 4 is not in this port; the README records the relocation.
    if (RECORDER_PLACE.scr === s.scr && !s.flags.recorder &&
        Math.abs(RECORDER_PLACE.c * TILE + 8 - (s.px + 8)) < 12 && Math.abs(RECORDER_PLACE.r * TILE + 8 - (s.py + 10)) < 14) {
        s.flags.recorder = true; s.gotT = 90; s.gotWhat = 'recorder'; s.events.push({ e: 'give', what: 'recorder' })
    }

    // #11245: the raft — one fixed placement (LAKE SHORE's south bank), walk-over
    // take, banner like every other gift. The original's raft crosses open sea to
    // islands; this port's lakes are landlocked, so the raft's prize is the
    // SOUTH SHORE islet's heart container (README records the move).
    if (RAFT_PLACE.scr === s.scr && !s.flags.raft &&
        Math.abs(RAFT_PLACE.c * TILE + 8 - (s.px + 8)) < 12 && Math.abs(RAFT_PLACE.r * TILE + 8 - (s.py + 10)) < 14) {
        s.flags.raft = true; s.gotT = 90; s.gotWhat = 'raft'; s.events.push({ e: 'give', what: 'raft' })
    }

    // #11245: the boomerang — one fixed placement (D1's open south corridor,
    // the original's Level-1 drop in spirit), walk-over take, banner like
    // every other gift. The original hides it in a Level-1 side room behind
    // the gel pack; this port sets it in the open (README records the move).
    if (BOOMERANG_PLACE.scr === s.scr && !s.flags.boomerang &&
        Math.abs(BOOMERANG_PLACE.c * TILE + 8 - (s.px + 8)) < 12 && Math.abs(BOOMERANG_PLACE.r * TILE + 8 - (s.py + 10)) < 14) {
        s.flags.boomerang = true; s.gotT = 90; s.gotWhat = 'boomerang'; s.events.push({ e: 'give', what: 'boomerang' })
    }

    // #11245 gap 5: the ladder — one fixed placement (TEKTITE FLATS' open
    // field, one screen south of its chasm glade), walk-over take, banner
    // like every other gift. The original's ladder crosses gaps; this port's
    // world has the one gap — NORTHERN FLATS' glade, whose heart container
    // the ladder buys (README records the move).
    if (LADDER_PLACE.scr === s.scr && !s.flags.ladder &&
        Math.abs(LADDER_PLACE.c * TILE + 8 - (s.px + 8)) < 12 && Math.abs(LADDER_PLACE.r * TILE + 8 - (s.py + 10)) < 14) {
        s.flags.ladder = true; s.gotT = 90; s.gotWhat = 'ladder'; s.events.push({ e: 'give', what: 'ladder' })
    }

    // ---- triforce / doors / edges ----------------------------------------
    // #11245: the dragon guards the room — the pedestal only counts once
    // Aquamentus is down (flags.bossDead, set in killEnemy). The original's
    // law: the Triforce Piece sits behind the boss, not beside it.
    const cc = Math.floor((s.px + 8) / TILE); const cr = Math.floor((s.py + 10) / TILE)
    if (scr.kind === 'dungeon' && at(scr, cc, cr) === 'F' && !s.flags.triforce && s.flags.bossDead) {
        s.flags.triforce = true; s.end = 'win'; s.events.push({ e: 'triforce' })
        return drain(s)
    }
    // #11245: the bow cache — the D1W annex's V tile, walk-over pickup like
    // the sword shrines. The original hides it under a push-block staircase
    // in Level-1's secret room; this port sets it in the open annex (README).
    if (scr.kind === 'dungeon' && at(scr, cc, cr) === 'V' && !s.flags.bow) {
        s.flags.bow = true; s.gotT = 90; s.gotWhat = 'bow'; s.events.push({ e: 'give', what: 'bow' })
        return drain(s)
    }
    if (at(scr, cc, cr) === 'C' && scr.cave) { startWipe(s, scr.cave.to, 6, 8, 'down', 'cave'); return drain(s) }
    if (at(scr, cc, cr) === 'C' && scr.secret) { startWipe(s, scr.secret.cave.to, 6, 8, 'down', 'cave'); return drain(s) }
    if (at(scr, cc, cr) === 'D') { startWipe(s, scr.door.to, cc, 1, 'up'); return drain(s) }
    if (at(scr, cc, cr) === 'S') { startWipe(s, scr.shop.to, 5, 2, 'down', 'cave'); return drain(s) }
    // #11245: the burnt tree is a staircase — the original's burnt-bush stairs
    // (H4's heart container). Step on the black spot and the cave opens.
    if (at(scr, cc, cr) === 'Y' && s.flags.burnt && scr.burnSecret) { startWipe(s, scr.burnSecret.cave.to, 6, 8, 'down', 'cave'); return drain(s) }
    const tile = at(scr, cc, cr) // #11282: 'L' joins 'O' as a traversable door tile
    if (tile === 'O' || tile === 'L') {
        const d = doorsOf(s.scr).find((q) => q.c === cc && q.r === cr)
        if (d) {
            if (d.key && !s.flags.keyDoor && s.keys > 0) {
                s.keys--; s.flags.keyDoor = true; s.events.push({ e: 'keyuse' }) // the 1986 cabinet: one key per lock, the lock vanishes with it
            }
            const open = d.key ? s.flags.keyDoor : (!d.locked || s.flags.switch)
            if (open) {
                const sc = d.dir === 'up' ? [cc, 9] : d.dir === 'down' ? [cc, 1] : d.dir === 'west' ? [1, cr] : [13, cr]
                startWipe(s, d.to, sc[0], sc[1], d.dir === 'east' ? 'right' : d.dir === 'west' ? 'left' : d.dir)
                return drain(s)
            }
        }
    }
    if (scr.kind === 'shop') {
        if (s.py >= PLAY_H - TILE - 6) {
            const host = screenOf(scr.exit.to)
            let hc = scr.exit.c
            for (const t of [hc, hc - 1, hc + 1]) if (!isWall(at(host, t, scr.exit.r), host.kind)) { hc = t; break }
            startWipe(s, scr.exit.to, hc, scr.exit.r, 'down', 'cave')
            return drain(s)
        }
    } else if (scr.kind === 'over') {
        const out = crossEdge(s, cc, cr, inp)
        if (out) return drain(s)
    }

    // ---- enemies --------------------------------------------------------
    for (let i = s.enemies.length - 1; i >= 0; i--) updateEnemy(s, s.enemies[i])

    // ---- shots ----------------------------------------------------------
    for (let i = s.shots.length - 1; i >= 0; i--) {
        const q = s.shots[i]
        if (q.kind === 'boomerang') {
            // #11245: the boomerang's law — it flies out the way thrown,
            // reverses at max range or at a wall, homes back to Link and
            // vanishes on his hand (the ttl is the safety valve for a Link
            // who runs forever). One hit per enemy per flight: the weak
            // (hp 1 — gels and kin) die outright, the rest freeze for
            // boomerangStun ticks. It never hurts Link — the arrow law.
            q.ttl--
            if (q.ttl <= 0) { s.shots.splice(i, 1); continue }
            if (q.phase === 'out') {
                q.x += q.vx; q.y += q.vy; q.dist += CFG.boomerangSpd
                if (q.dist >= CFG.boomerangRange || solid(s, q.x, q.y) || q.x < -8 || q.x > W + 8 || q.y < -8 || q.y > PLAY_H + 8) q.phase = 'back'
            } else {
                const tx = s.px + 8 - q.x; const ty = s.py + 10 - q.y
                const d = Math.hypot(tx, ty) || 1
                q.vx = (tx / d) * CFG.boomerangSpd; q.vy = (ty / d) * CFG.boomerangSpd
                q.x += q.vx; q.y += q.vy
                if (d < 8) { s.shots.splice(i, 1); continue }
            }
            for (let j = s.enemies.length - 1; j >= 0; j--) {
                const e = s.enemies[j]
                if (q.hits.includes(e.i)) continue
                if (Math.abs(q.x - (e.x + 8)) < 9 && Math.abs(q.y - (e.y + 8)) < 10) {
                    q.hits.push(e.i)
                    s.events.push({ e: 'ehit', x: e.x, y: e.y })
                    if (e.hp <= 1) killEnemy(s, e, j) // the original's law: gels die to one boomerang hit
                    else e.stun = CFG.boomerangStun
                    break
                }
            }
            continue
        }
        q.x += q.vx; q.y += q.vy
        if (q.kind === 'flame') {
            // #11245: the flame's law — it lives ~2 tiles, eats the one
            // burnable tree on the way (the original's burnt-bush stairs),
            // and like the arrow it never touches Link; the enemy branch
            // below owns its damage. Checked before the solid splice so the
            // tree burns on the tick the flame reaches it.
            q.life--
            const bc = Math.floor(q.x / TILE); const br = Math.floor(q.y / TILE)
            if (bc >= 0 && bc < COLS && br >= 0 && br < ROWS && at(scr, bc, br) === 'Y' && !s.flags.burnt) {
                s.flags.burnt = true; s.events.push({ e: 'burn' }); s.shots.splice(i, 1); continue
            }
            if (q.life <= 0) { s.shots.splice(i, 1); continue }
        }
        if (solid(s, q.x, q.y) || q.x < -8 || q.x > W + 8 || q.y < -8 || q.y > PLAY_H + 8) { s.shots.splice(i, 1); continue }
        if (q.kind === 'arrow' || q.kind === 'flame') {
            // #11245: the arrow's law — it hurts monsters, never Link (the
            // Link-hit branch below is enemy-fire only). One enemy per arrow,
            // 2 damage like a bomb, and Aquamentus books a bossHit. The
            // candle's flame shares the branch at 1 damage (the wooden
            // sword's number — the fidelity record's flame law).
            for (let j = s.enemies.length - 1; j >= 0; j--) {
                const e = s.enemies[j]
                if (Math.abs(q.x - (e.x + 8)) < 9 && Math.abs(q.y - (e.y + 8)) < 10) {
                    e.hp -= q.dmg
                    if (e.type === 'aquamentus') s.ledger.bossHits++
                    s.events.push({ e: 'ehit', x: e.x, y: e.y })
                    if (e.hp <= 0) killEnemy(s, e, j)
                    s.shots.splice(i, 1)
                    break
                }
            }
            continue
        }
        if (Math.abs(q.x - (s.px + 8)) < 10 && Math.abs(q.y - (s.py + 10)) < 12) {
            // #11266: no face-block. The 1986 cabinet has none for a
            // shieldless Link — the port carries no shield item — so a rock
            // or spear on his rail hits him; the sidestep and the sword are
            // the answers. The old facing branch deleted any non-magic shot
            // Link merely faced (a ding, no swing), turning combat into
            // "face the shooter and wait".
            hurt(s, q.big ? CFG.dmgBig : CFG.dmgSmall, q.x)
            s.shots.splice(i, 1)
        }
    }

    return drain(s)
}

function crossEdge(s, cc, cr, inp = {}) {
    const scr = screenOf(s.scr)
    const cx = s.px + 8; const cy = s.py + 10
    // Intent, not geometry: a screen change happens when you WALK into the
    // edge. Position alone ping-pongs across boulder corridors at px238 with
    // no input at all; a player never crosses without pushing.
    let dir = null
    if (inp.d && s.py >= PLAY_H - TILE - 6 && !boxSolid(s, cx, PLAY_H - TILE - 1)) dir = 'down'
    else if (inp.u && s.py <= 6) dir = 'up'
    else if (inp.l && s.px <= 6) dir = 'left'
    else if (inp.r && s.px >= W - TILE - 6) dir = 'right'
    if (!dir) return false
    void cx; void cy
    if (s.noCross > 0) return false
    const e = scr[dir]
    if (!e) return clampBack(s, dir)
    const span = e.cols || e.rows
    const v = dir === 'up' || dir === 'down' ? cc : cr
    if (v < span[0] || v > span[1]) return clampBack(s, dir)
    let c = cc; let r = cr
    if (dir === 'up') r = ROWS - 1
    if (dir === 'down') r = 0
    if (dir === 'left') c = COLS - 1
    if (dir === 'right') c = 0
    startWipe(s, e.to, c, r, dir)
    return true
}
function clampBack(s, dir) {
    if (dir === 'left') s.px = 0; if (dir === 'right') s.px = W - TILE
    if (dir === 'up') s.py = 0; if (dir === 'down') s.py = PLAY_H - TILE - 1
    return false
}

const OCTDIRS = ['left', 'right', 'up', 'down']
function freeLine(s, x, y, vx, vy) {
    for (let k = 1; k < 16; k++) {
        const px = x + vx * k * 16; const py = y + vy * k * 16
        if (px < 0 || px >= W || py < 0 || py >= PLAY_H) return k
        if (solid(s, px, py)) return k - 1
        if (Math.abs(px - (s.px + 8)) < 12 && Math.abs(py - (s.py + 10)) < 12) return k
    }
    return 16
}

function updateEnemy(s, e) {
    const E = ENEMY[e.type]
    e.t++
    if (e.kx || e.ky) {
        const ox = e.x; e.x += e.kx; e.y += e.ky; e.kx *= 0.7; e.ky *= 0.7
        if (solid(s)) { e.x = ox }
        if (Math.abs(e.kx) < 0.3) e.kx = 0
        if (Math.abs(e.ky) < 0.3) e.ky = 0
    }
    const pcx = s.px + 8; const pcy = s.py + 10
    const ecx = e.x + 8; const ecy = e.y + 8
    const hitP = (amt) => { if (Math.abs(ecx - pcx) < 13 && Math.abs(ecy - pcy) < 14) hurt(s, amt, ecx) }

    // #11245: the boomerang's stun — a frozen monster moves nothing and
    // touches nothing (the original's stun law); the timer ticks down and
    // the knockback above still slides it, so a hit while stunned reads.
    if (e.stun > 0) { e.stun--; return }

    if (e.type === 'aquamentus') {
        e.y = 88 + Math.sin((s.tick + e.i * 7) * 0.016) * 52
        if (e.t % 110 === 60) {
            const base = Math.atan2(pcy - ecy, pcx - ecx)
            for (const off of [-0.42, 0, 0.42]) {
                s.shots.push({ kind: 'fire', x: ecx, y: ecy, vx: Math.cos(base + off) * 1.15, vy: Math.sin(base + off) * 1.15, big: true })
            }
            s.events.push({ e: 'fireball' })
        }
        hitP(CFG.dmgBig)
        return
    }
    if (e.type === 'keese') {
        const ph = (s.tick * 0.09 + e.i * 2.3)
        e.vx = Math.sin(ph) * 0.9 + Math.cos(ph * 0.37) * 0.5
        e.vy = Math.cos(ph * 0.71 + 1) * 0.9
        const nx = e.x + e.vx; const ny = e.y + e.vy
        if (!solid(s, nx + 4, e.y + 4) && !solid(s, nx + 12, e.y + 12)) e.x = nx
        if (!solid(s, e.x + 4, ny + 4) && !solid(s, e.x + 12, ny + 12)) e.y = ny
        hitP(CFG.dmgSmall)
        return
    }
    if (e.type === 'tektite') {
        const P = 46
        const k = e.t % P
        if (k === 0) {
            e.dx = Math.sign(pcx - e.x) * (0.7 + (e.i % 3) * 0.25) || 1
            e.dy = Math.sign(pcy - e.y) * (0.35 + (e.i % 2) * 0.35)
        }
        const hop = Math.sin((k / P) * Math.PI)
        if (k < P) { const nx = e.x + e.dx * hop * 1.4; const ny = e.y + e.dy * hop * 1.6; if (!solid(s, nx + 8, ny + 12)) { e.x = nx; e.y = ny } }
        e.hop = hop
        hitP(CFG.dmgSmall)
        return
    }
    if (e.type === 'zol' || e.type === 'gel') {
        const P = e.type === 'zol' ? 56 : 26
        const k = e.t % P
        if (k === 0) { e.dx = Math.sign(pcx - e.x) || 1; e.dy = Math.sign(pcy - e.y) }
        const hop = Math.sin((k / P) * Math.PI)
        const step = (e.type === 'zol' ? 1.1 : 1.6) * hop
        const nx = e.x + e.dx * step; const ny = e.y + e.dy * step
        if (!solid(s, nx + 4, ny + 13) && !solid(s, nx + 12, ny + 13)) e.x = nx
        if (!solid(s, e.x + 4, ny + 13) && !solid(s, e.x + 12, ny + 4)) e.y = ny
        hitP(CFG.dmgSmall)
        return
    }
    if (e.type === 'stalfos') {
        if (e.t % 2 === 0) {
            const dx = Math.sign(pcx - ecx); const dy = Math.sign(pcy - ecy)
            const step = (ox, oy) => { const nx = e.x + ox; const ny = e.y + oy; return !solid(s, nx + 4, ny + 13) && !solid(s, nx + 12, ny + 13) && !solid(s, nx + 4, ny + 4) && !solid(s, nx + 12, ny + 4) ? (e.x = nx, e.y = ny, true) : false }
            if (Math.abs(pcx - ecx) > Math.abs(pcy - ecy)) { if (!step(dx * E.spd, 0)) step(0, dy * E.spd) }
            else { if (!step(0, dy * E.spd)) step(dx * E.spd, 0) }
            if (dx) e.dir = dx > 0 ? 'right' : 'left'; else if (dy) e.dir = dy > 0 ? 'down' : 'up'
        }
        hitP(CFG.dmgBig)
        return
    }
    // octorok / moblin: patrol + aimed shot
    const turn = e.type.startsWith('mob') ? 38 : 32
    if (e.t % turn === 0) {
        const opt = OCTDIRS[(OCTDIRS.indexOf(e.dir) + 1 + (e.i % 2) * 2 + Math.floor(e.t / turn)) % 4]
        e.dir = opt
    }
    const [ux, uy] = DIRV[e.dir]
    const nx = e.x + ux * E.spd; const ny = e.y + uy * E.spd
    if (solid(s, nx + 4 + (ux > 0 ? 4 : 0), ny + 12) || solid(s, nx + 12 + (ux < 0 ? -4 : 0), ny + 12) || (uy && solid(s, nx + 8, ny + (uy > 0 ? 14 : 3)))) {
        e.dir = OCTDIRS[(OCTDIRS.indexOf(e.dir) + 1 + e.i) % 4]
    } else { e.x = nx; e.y = ny }
    const shootP = e.type.startsWith('mob') ? 95 : 80
    const phase = e.t % shootP
    if (phase === (e.i % 2 ? 30 : 55) && !s.trans) {
        const row = Math.abs(ecy - pcy) < 8; const col = Math.abs(ecx - pcx) < 8
        let vx = 0; let vy = 0
        if (row && freeLine(s, ecx, ecy, Math.sign(pcx - ecx), 0) > 1) vx = Math.sign(pcx - ecx) * (e.type.startsWith('mob') ? 1.5 : 1.15)
        else if (col && freeLine(s, ecx, ecy, 0, Math.sign(pcy - ecy)) > 1) vy = Math.sign(pcy - ecy) * (e.type.startsWith('mob') ? 1.5 : 1.15)
        if (vx || vy) {
            // rocks graze for half a heart (NES); blue moblin spears take a full one
            s.shots.push({ kind: e.type.startsWith('mob') ? 'spear' : 'rock', x: ecx + (vx ? Math.sign(vx) * 10 : 0), y: ecy + (vy ? Math.sign(vy) * 10 : 0), vx, vy, big: e.type.startsWith('mob') })
            s.events.push({ e: 'shoot', type: e.type })
        }
    }
    hitP(CFG.dmgSmall)
}

function drain(s) {
    // fx decay for the renderer (does not affect logic)
    if (s.parts.length > 60) s.parts.splice(0, s.parts.length - 60)
    return s.events.splice(0)
}
