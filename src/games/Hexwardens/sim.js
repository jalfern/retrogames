// HEXWARDENS — the pure sim. No DOM, no React: Node can import this file
// directly (hexwardenscheck proves the rules with it). Every random the sim
// consumes comes from the seed (seedRng / mulberry32) — Math.random never
// touches anything here, so seed + input stream ⇒ identical hashes.
//
// The board is a pointy-top hex field stored as odd-r offset tiles and
// reasoned about in cube coordinates. Elevation is a tactical resource:
// cliffs (Δelev ≥ 2) are impassable, high ground buys vision (+1 per level
// above the unit's own tile... no — sight radius gains the unit's elevation)
// and strikes (+2 damage per level of advantage, capped +4). Groves and
// ruins are cover (+1 def). Fog of war is per-side: a unit standing outside
// a side's vision is invisible TO THAT SIDE — the CPU general hunts only
// what it has seen, and remembers where it last saw things. That is the
// ambush: hide in the dark and the warband walks past you.
//
// Turn loop: player phase (act each unit once: move, then strike or wait)
// → CPU phase (one enemy unit acts per beat, general last) → next turn.
// Win by killing the enemy GENERAL; lose when the whole squad is down.

import { seedRng } from '../../utils/gameContract.js'

export const COLS = 15
export const ROWS = 12
export const HEX = 15                 // pointy-top hex radius (px)
export const LIFT = 4                 // px of plate rise per elevation level
export const TILES = COLS * ROWS
export const CURSOR_REPEAT = 7        // ticks between cursor steps while held
export const CPU_BEAT = 26            // ticks between enemy unit actions (#6944: 14 ≈ 0.23 s was a blur; 26 ≈ 0.43 s lets the eye follow each step)
export const MAX_TURNS = 60           // the board never runs forever; a stall is a loss of nerve, not a draw

export const CLASSES = {
    warden:     { name: 'WARDEN',     hp: 19, mov: 3, atk: 6, def: 2, rng: [1, 1], sight: 3 },
    lancer:     { name: 'LANCER',     hp: 15, mov: 5, atk: 6, def: 1, rng: [1, 1], sight: 3 },
    skirmisher: { name: 'SKIRMISHER', hp: 12, mov: 4, atk: 5, def: 0, rng: [2, 3], sight: 4 },
    vigil:      { name: 'VIGIL',      hp: 13, mov: 4, atk: 4, def: 1, rng: [1, 1], sight: 6 },
    general:    { name: 'GENERAL',    hp: 16, mov: 4, atk: 6, def: 2, rng: [1, 1], sight: 4 },
    brute:      { name: 'BRUTE',      hp: 16, mov: 3, atk: 7, def: 1, rng: [1, 1], sight: 3 },
    fighter:    { name: 'FIGHTER',    hp: 13, mov: 4, atk: 5, def: 1, rng: [1, 1], sight: 3 },
    cart:       { name: 'CART',       hp: 8,  mov: 2, atk: 0, def: 0, rng: [0, 0], sight: 2 },
}
export const SQUAD = ['warden', 'lancer', 'skirmisher', 'vigil']

// Rung 3 (#6167): armies, terrain effects and missions are DATA. The CPU brain
// never reads these tables — it reads units — so a new army or mission needs
// no brain change.
export const ARMIES = {
    warband:   { name: 'THE WARBAND',   roster: ['general', 'brute', 'fighter', 'fighter', 'skirmisher'] },
    marauders: { name: 'THE MARAUDERS', roster: ['brute', 'fighter', 'fighter', 'fighter', 'skirmisher'] },
    ironclad:  { name: 'THE IRONCLAD',  roster: ['general', 'vigil', 'brute', 'fighter', 'skirmisher'] },
}

// def = cover bonus, cost = movement points to enter, heal = hp restored at
// the START of the owner's turn (groves mend the wounded; marsh bogs feet).
export const TERRAIN = {
    plain: { def: 0, cost: 1, heal: 0 },
    grove: { def: 1, cost: 1, heal: 1 },
    ruin:  { def: 1, cost: 1, heal: 0 },
    marsh: { def: 0, cost: 2, heal: 0 },
}

// One mission per seed (seed % MISSIONS.length). Each names its own squad,
// enemy army and objective law; `exit` is the shrine's fixed destination.
export const MISSIONS = [
    {
        id: 'ambush', name: 'AMBUSH AT CRANEFORD', army: 'warband', squad: SQUAD,
        objective: { kind: 'slay', title: 'Slay the enemy general' },
        winLine: 'THE GENERAL FALLS', loseLine: 'THE WARDENS BREAK',
    },
    {
        id: 'ford', name: 'HOLD THE FORD', army: 'marauders', squad: SQUAD,
        objective: { kind: 'survive', turns: 12, title: 'Hold the field for 12 turns' },
        winLine: 'THE FIELD IS HELD', loseLine: 'THE FORD IS LOST',
    },
    {
        id: 'shrine', name: 'ESCORT TO THE SHRINE', army: 'ironclad',
        squad: ['warden', 'lancer', 'vigil', 'fighter', 'cart'],
        exit: { c: 7, r: 6 },
        objective: { kind: 'escort', cls: 'cart', title: 'Escort the cart to the shrine' },
        winLine: 'THE SHRINE IS REACHED', loseLine: 'THE CART BREAKS',
    },
]

// ---------------------------------------------------------------- hexes ----
export const key = (c, r) => r * COLS + c
export const inBounds = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS

const CUBE_DIRS = [[1, -1, 0], [1, 0, -1], [0, 1, -1], [-1, 1, 0], [-1, 0, 1], [0, -1, 1]]

export function toCube(c, r) {
    const x = c - ((r - (r & 1)) >> 1)
    const z = r
    return { x, y: -x - z, z }
}
function fromCube(x, z) {
    return { c: x + ((z - (z & 1)) >> 1), r: z }
}
export function hexDist(c1, r1, c2, r2) {
    const a = toCube(c1, r1), b = toCube(c2, r2)
    return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z))
}
export function neighbors(c, r) {
    const { x, z } = toCube(c, r)
    const out = []
    for (const [dx, , dz] of CUBE_DIRS) {
        const p = fromCube(x + dx, z + dz)
        if (inBounds(p.c, p.r)) out.push(p)
    }
    return out
}
// screen position of a tile's CENTER (odd-r offset, pointy-top)
export const hexX = (c, r) => HEX * Math.sqrt(3) * (c + (r & 1) * 0.5) + HEX * Math.sqrt(3) / 2
export const hexY = (r) => HEX * 1.5 * r + HEX

// ------------------------------------------------------------ terrain ------
export const terrDef = (t) => TERRAIN[t.terr].def
export const heightBonus = (ae, de) => Math.min(4, 2 * Math.max(0, ae - de))

function genElevation(rng) {
    // smooth value noise: a 4x3 control grid, smoothstep-upsampled to the board
    const GW = 4, GH = 3
    const ctrl = []
    for (let i = 0; i < GW * GH; i++) ctrl.push(rng())
    const smooth = (t) => t * t * (3 - 2 * t)
    const elev = new Uint8Array(TILES)
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const gx = (c / (COLS - 1)) * (GW - 1)
            const gy = (r / (ROWS - 1)) * (GH - 1)
            const x0 = Math.floor(gx), y0 = Math.floor(gy)
            const x1 = Math.min(x0 + 1, GW - 1), y1 = Math.min(y0 + 1, GH - 1)
            const fx = smooth(gx - x0), fy = smooth(gy - y0)
            const v00 = ctrl[y0 * GW + x0], v10 = ctrl[y0 * GW + x1]
            const v01 = ctrl[y1 * GW + x0], v11 = ctrl[y1 * GW + x1]
            const v = (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy
            elev[key(c, r)] = Math.max(0, Math.min(3, Math.round(v * 3.4 - 0.2)))
        }
    }
    return elev
}

function connected(elev, from, to) {
    // BFS over passable steps (Δelev ≤ 1) from `from`; is `to` reached?
    const seen = new Uint8Array(TILES)
    const q = [key(from.c, from.r)]
    seen[q[0]] = 1
    const target = key(to.c, to.r)
    while (q.length) {
        const k = q.pop()
        if (k === target) return true
        const c = k % COLS, r = (k / COLS) | 0
        for (const n of neighbors(c, r)) {
            const nk = key(n.c, n.r)
            if (seen[nk]) continue
            if (Math.abs(elev[nk] - elev[k]) > 1) continue
            seen[nk] = 1
            q.push(nk)
        }
    }
    return false
}

function deployTiles(rng, side, want) {
    // want spread-out tiles on the side's edge (cols 0-2 player, right enemy)
    const cols = side === 0 ? [0, 1, 2] : [COLS - 1, COLS - 2, COLS - 3]
    const picks = []
    let guard = 0
    while (picks.length < want && guard++ < 400) {
        const c = cols[(rng() * cols.length) | 0]
        const r = (rng() * ROWS) | 0
        if (picks.some((p) => hexDist(p.c, p.r, c, r) < 2)) continue
        picks.push({ c, r })
    }
    // top-up deterministically if the random picks clustered
    for (let r = 1; r < ROWS && picks.length < want; r += 2) {
        for (const c of cols) {
            if (picks.length >= want) break
            if (!picks.some((p) => p.c === c && p.r === r)) picks.push({ c, r })
        }
    }
    return picks.slice(0, want)
}

export function makeGame(seed) {
    seed = (seed >>> 0) || 1
    const rng = seedRng(seed)
    const mission = MISSIONS[seed % MISSIONS.length]
    const squadRoster = mission.squad
    const armyRoster = ARMIES[mission.army].roster
    let elev = null, terr = null, pDep = null, eDep = null
    // a board that cannot be crossed is not a board — regenerate deterministically
    for (let attempt = 0; attempt < 48; attempt++) {
        const e = genElevation(rng)
        const t = new Array(TILES)
        for (let i = 0; i < TILES; i++) {
            const roll = rng()
            t[i] = { elev: e[i], terr: roll < 0.12 ? 'grove' : roll < 0.18 ? 'ruin' : roll < 0.30 ? 'marsh' : 'plain' }
        }
        const pd = deployTiles(rng, 0, squadRoster.length)
        const ed = deployTiles(rng, 1, armyRoster.length)
        // deployment tiles must be passable ground and the field must connect
        const okDep = pd.every((p) => Math.abs(e[key(p.c, p.r)] - e[key(pd[0].c, pd[0].r)]) <= 2)
        let ok = okDep
        if (ok) {
            for (let i = 1; i < pd.length && ok; i++) ok = connected(e, pd[0], pd[i])
            for (let i = 1; i < ed.length && ok; i++) ok = connected(e, ed[0], ed[i])
            if (ok) ok = connected(e, pd[0], ed[0])
            // the shrine's exit must sit on the same walkable field
            if (ok && mission.exit) ok = connected(e, pd[0], mission.exit)
        }
        if (ok) { elev = e; terr = t; pDep = pd; eDep = ed; break }
    }
    if (!elev) {
        // practically unreachable: flatten the world rather than ship a broken board
        elev = new Uint8Array(TILES)
        terr = new Array(TILES).fill(0).map(() => ({ elev: 0, terr: 'plain' }))
        pDep = deployTiles(seedRng(seed ^ 0x51), 0, squadRoster.length)
        eDep = deployTiles(seedRng(seed ^ 0x9e), 1, armyRoster.length)
    }
    const tiles = terr.map((t, i) => ({ elev: elev[i], terr: t.terr }))
    // force deployment ground (and the shrine exit) plain — the ≤2 elevation
    // band check ran at generation
    const put = (list) => list.forEach((p) => { tiles[key(p.c, p.r)].terr = 'plain' })
    put(pDep); put(eDep)
    if (mission.exit) put([mission.exit])

    const units = []
    let id = 0
    pDep.forEach((p, i) => units.push(mkUnit(id++, 0, squadRoster[i], p.c, p.r)))
    eDep.forEach((p, i) => units.push(mkUnit(id++, 1, armyRoster[i], p.c, p.r)))
    // rung 4 — freight doctrine: the shrine's exit rides the CART as a unit
    // property. The brain reads UNITS, never mission names: a unit carrying a
    // goal hauls to it. makeGame is the data layer that wires mission→unit,
    // exactly as rung 3 wired armies→units.
    if (mission.exit) for (const u of units) if (u.cls === 'cart') u.goal = { c: mission.exit.c, r: mission.exit.r }

    const gs = {
        seed, tick: 0, turn: 1, phase: 'player', end: null, score: 0,
        mission, squadMax: squadRoster.length, armyMax: armyRoster.length,
        tiles, units,
        observed: [new Uint8Array(TILES), new Uint8Array(TILES)],
        vis: [new Set(), new Set()],
        lastSeen: [{}, {}],           // side → { unitId: {c,r,turn} } — memory of the enemy (rung 9's trail; rung 13 retired the lead machinery)
        blood: [new Map(), new Map()], // side → Map(tileKey → deaths) — memory of where OURS fell
        grudge: [new Map(), new Map()], // side → Map(killerUid → {n, t}) — memory of WHO killed OURS, how deep, how fresh (rung 8)
        sel: null,                    // { id, moved } | null
        cursor: { c: pDep[0].c, r: pDep[0].r },
        prev: { left: false, right: false, up: false, down: false, a: false, b: false },
        hold: { left: 0, right: 0, up: 0, down: 0 },
        cpuOrder: [], cpuIdx: 0, cpuBeat: 0,
        events: [],
        rng,
    }
    // CPU order: fighters first, the general LAST — it reacts to the board
    // its pawns have just made.
    gs.cpuOrder = units.filter((u) => u.side === 1).sort((a, b) => (a.cls === 'general' ? 1 : 0) - (b.cls === 'general' ? 1 : 0)).map((u) => u.id)
    computeVision(gs, 0)
    computeVision(gs, 1)
    return gs
}

function mkUnit(id, side, cls, c, r) {
    const k = CLASSES[cls]
    return { id, side, cls, c, r, hp: k.hp, maxHp: k.hp, acted: false, moved: false, alive: true }
}

// ---------------------------------------------------------------- fog ------
export function sightRadius(gs, u) {
    return CLASSES[u.cls].sight + gs.tiles[key(u.c, u.r)].elev
}

export function computeVision(gs, side) {
    const vis = new Set()
    for (const u of gs.units) {
        if (!u.alive || u.side !== side) continue
        const rad = sightRadius(gs, u)
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (hexDist(u.c, u.r, c, r) <= rad) {
                    const k = key(c, r)
                    vis.add(k)
                    gs.observed[side][k] = 1
                }
            }
        }
    }
    gs.vis[side] = vis
    // memory: where did the OTHER side's units stand, as seen by this side?
    for (const e of gs.units) {
        if (e.side === side || !e.alive) continue
        if (vis.has(key(e.c, e.r))) {
            // Rung 9's trail: where the enemy WAS, as seen by this side.
            // Rung 13 retired the lead machinery that read this trail —
            // rung 10's `prev` heading and rung 12's `hist` history fed a
            // velocity extrapolation; three probes measured it (heading a
            // coin flip, 92% of gated aims the killer did neither stay nor
            // keep-going-as-led, ZERO divergent games) and refused it. The
            // sighting is the bare tile again: the grudge remembers WHERE
            // the killer was and stops guessing where it is going.
            gs.lastSeen[side][e.id] = { c: e.c, r: e.r, turn: gs.turn }
        }
    }
}
const refreshVision = (gs) => { computeVision(gs, 0); computeVision(gs, 1) }
export const visibleTo = (gs, side, c, r) => gs.vis[side].has(key(c, r))
export const hiddenFrom = (gs, side, u) => !visibleTo(gs, side, u.c, u.r)

// ----------------------------------------------------------- movement -----
export function unitAt(gs, c, r) {
    return gs.units.find((u) => u.alive && u.c === c && u.r === r) || null
}

// Dijkstra over passable steps; enemies block, friends pass but cannot be
// ended on. Returns Map(key → cost) of LANDABLE tiles (includes own tile).
export function reachable(gs, u) {
    const start = key(u.c, u.r)
    const dist = new Map([[start, 0]])
    const frontier = [[0, start]]
    const mov = CLASSES[u.cls].mov
    while (frontier.length) {
        frontier.sort((a, b) => a[0] - b[0])
        const [d, k] = frontier.shift()
        if (d > (dist.get(k) ?? Infinity)) continue
        if (d >= mov) continue
        const c = k % COLS, r = (k / COLS) | 0
        for (const n of neighbors(c, r)) {
            const nk = key(n.c, n.r)
            const nd = d + TERRAIN[gs.tiles[nk].terr].cost   // marsh bogs: 2 pts
            if (nd > mov) continue
            if (Math.abs(gs.tiles[nk].elev - gs.tiles[k].elev) > 1) continue // cliff
            const occ = unitAt(gs, n.c, n.r)
            if (occ && occ.side !== u.side) continue                          // enemies block
            if (nd < (dist.get(nk) ?? Infinity)) {
                dist.set(nk, nd)
                frontier.push([nd, nk])
            }
        }
    }
    const land = new Map()
    for (const [k, d] of dist) {
        const c = k % COLS, r = (k / COLS) | 0
        const occ = unitAt(gs, c, r)
        if (occ && occ.id !== u.id) continue                                  // cannot end on anyone
        land.set(k, d)
    }
    return land
}

export function canAttack(gs, att, def) {
    if (!att.alive || !def.alive || att.side === def.side) return false
    const [lo, hi] = CLASSES[att.cls].rng
    const d = hexDist(att.c, att.r, def.c, def.r)
    return d >= lo && d <= hi
}
export function damageOf(gs, att, def, fromC, fromR) {
    const ae = gs.tiles[key(fromC ?? att.c, fromR ?? att.r)].elev
    const de = gs.tiles[key(def.c, def.r)].elev
    // rung 19: the burning side's blade burns (the one reader — burnAtk)
    return Math.max(1, CLASSES[att.cls].atk + burnAtk(gs, att) + heightBonus(ae, de) - CLASSES[def.cls].def - terrDef(gs.tiles[key(def.c, def.r)]))
}
export function targetsFrom(gs, u, c, r) {
    const [lo, hi] = CLASSES[u.cls].rng
    return gs.units.filter((e) => e.alive && e.side !== u.side && (() => {
        const d = hexDist(c, r, e.c, e.r)
        return d >= lo && d <= hi
    })())
}

// #12663 — the enemy danger zone: the hexes a VISIBLE warband warden can act on
// this turn — every tile it can stand on (its move reach, plus the tile it
// stands on) and every tile it can swing from each of those. The player phase
// tints them so a move can be planned around enemy reach instead of walking
// into a counter blind. Fog-honest: only wardens side 0 can see contribute (a
// ghost in the fog paints nothing). Pure, zero rng — the render reads it, the
// pins pin it, and nothing about the win rules, the stats or the CPU moves.
export function dangerZone(gs) {
    const out = new Set()
    for (const e of gs.units) {
        if (!e.alive || e.side === 0) continue
        if (!visibleTo(gs, 0, e.c, e.r)) continue
        const [lo, hi] = CLASSES[e.cls].rng
        const spots = new Set(reachable(gs, e).keys())
        spots.add(key(e.c, e.r))
        for (const k of spots) {
            out.add(k)
            const c = k % COLS, r = (k / COLS) | 0
            for (let dc = -hi; dc <= hi; dc++) {
                for (let dr = -hi; dr <= hi; dr++) {
                    const nc = c + dc, nr = r + dr
                    if (!inBounds(nc, nr)) continue
                    const d = hexDist(c, r, nc, nr)
                    if (d >= lo && d <= hi) out.add(key(nc, nr))
                }
            }
        }
    }
    return out
}

// #6944 item 3 — the strike preview, in the sim's OWN arithmetic: the two
// numbers a hovered target would trade. From the unit's current hex when its
// range covers the target (the exact trade pressing A now delivers); when the
// unit has not moved yet and the target only answers from a landing tile, the
// best such tile's trade (most damage, then least counter) — the red ring
// already promises the target is reachable. Exported: hexwardenscheck pins it
// against attack()'s real law, counter included.
export function previewOf(gs, u, target) {
    if (!u || !u.alive || !target || !target.alive || u.side === target.side) return null
    const [lo, hi] = CLASSES[u.cls].rng
    // the trade from striking `target` while standing on (fc, fr). The counter
    // rides attack()'s law verbatim: half the defender's own damageOf (floor,
    // min 1), only when the target survives AND its range covers the strike
    // hex — the proxy def carries the STRIKE hex so height/terrain read there.
    const trade = (fc, fr) => {
        const dmg = damageOf(gs, u, target, fc, fr)
        const killed = target.hp - dmg <= 0
        let counter = 0
        if (!killed) {
            const [dlo, dhi] = CLASSES[target.cls].rng
            const d = hexDist(target.c, target.r, fc, fr)
            if (d >= dlo && d <= dhi) counter = Math.max(1, Math.floor(damageOf(gs, target, { c: fc, r: fr, cls: u.cls }, target.c, target.r) / 2))
        }
        return { dmg, counter, from: [fc, fr] }
    }
    const dNow = hexDist(u.c, u.r, target.c, target.r)
    if (dNow >= lo && dNow <= hi) return trade(u.c, u.r)
    if (u.moved) return null   // spent its move: only the hex it stands on can strike
    let best = null
    for (const k of reachable(gs, u).keys()) {
        const c = k % COLS, r = (k / COLS) | 0
        const d = hexDist(c, r, target.c, target.r)
        if (d < lo || d > hi) continue
        const p = trade(c, r)
        if (!best || p.dmg > best.dmg || (p.dmg === best.dmg && p.counter < best.counter)) best = p
    }
    return best
}

export function moveUnit(gs, id, c, r) {
    const u = gs.units.find((x) => x.id === id)
    if (!u || !u.alive || u.moved || gs.phase !== 'player' || u.side !== 0) return false
    if (!reachable(gs, u).has(key(c, r))) return false
    gs.events.push({ type: 'move', id, from: [u.c, u.r], to: [c, r] })
    u.c = c; u.r = r; u.moved = true
    refreshVision(gs)
    checkEnd(gs)   // the cart reaching the shrine ends it the moment it lands
    return true
}

export function attack(gs, attId, defId) {
    const att = gs.units.find((x) => x.id === attId)
    const def = gs.units.find((x) => x.id === defId)
    if (!att || !def || !att.alive || !def.alive || gs.phase !== 'player') return null
    if (!canAttack(gs, att, def)) return null
    const dmg = damageOf(gs, att, def)
    def.hp -= dmg
    const killed = def.hp <= 0
    if (killed) { def.hp = 0; def.alive = false; markBlood(gs, def, def.c, def.r); markGrudge(gs, def, att) }
    let counter = 0
    if (!killed && canAttack(gs, def, att)) {
        counter = Math.max(1, Math.floor(damageOf(gs, def, att) / 2))
        att.hp -= counter
        if (att.hp <= 0) { att.hp = 0; att.alive = false; markBlood(gs, att, att.c, att.r); markGrudge(gs, att, def) }
    }
    att.acted = true; att.moved = true
    gs.sel = null
    if (att.side === 0) gs.score += dmg * 10 + (killed ? 150 : 0)
    gs.events.push({ type: 'attack', att: attId, def: defId, dmg, counter, killed, at: [def.c, def.r] })
    refreshVision(gs)
    checkEnd(gs)
    return { dmg, counter, killed }
}

export function waitUnit(gs, id) {
    const u = gs.units.find((x) => x.id === id)
    if (!u || !u.alive || !u.moved || gs.phase !== 'player') return false
    u.acted = true
    gs.sel = null
    return true
}

export function endPlayerTurn(gs) {
    if (gs.phase !== 'player' || gs.end) return false
    gs.phase = 'cpu'
    gs.cpuIdx = 0; gs.cpuBeat = 0
    gs.sel = null
    gs.events.push({ type: 'turn', side: 1 })
    healAtTurnStart(gs, 1)   // the warband mends at the top of its turn
    return true
}

// Grove healing: at the START of a side's turn every wounded unit standing on
// grove ground recovers TERRAIN.heal hp, capped at maxHp. Evented so the shell
// can chime and pop it; deterministic, no rng.
export function healAtTurnStart(gs, side) {
    for (const u of gs.units) {
        if (u.side !== side || !u.alive) continue
        const heal = TERRAIN[gs.tiles[key(u.c, u.r)].terr].heal
        if (heal > 0 && u.hp < u.maxHp) {
            u.hp = Math.min(u.maxHp, u.hp + heal)
            gs.events.push({ type: 'heal', id: u.id, amount: heal, at: [u.c, u.r] })
        }
    }
}

function startPlayerTurn(gs) {
    gs.turn++
    gs.phase = 'player'
    for (const u of gs.units) { u.acted = false; u.moved = false }
    refreshVision(gs)
    gs.events.push({ type: 'turn', side: 0 })
    healAtTurnStart(gs, 0)
    if (gs.turn > MAX_TURNS) { gs.end = 'loss'; gs.phase = 'over'; gs.events.push({ type: 'end', result: 'loss' }) } // a stall is a loss of nerve
    checkEnd(gs)   // survive: the win lands at the start of turn N+1
}

function checkEnd(gs) {
    if (gs.end) return   // idempotent: hooks may fire more than once per beat
    if (objectivesWin(gs)) gs.end = 'win'
    else if (objectivesLost(gs)) gs.end = 'loss'
    if (gs.end) { gs.phase = 'over'; gs.events.push({ type: 'end', result: gs.end }) }
}

// The mission's own win law. No mission (hand-built scenes) ⇒ the old law:
// the enemy general falls.
function objectivesWin(gs) {
    const o = gs.mission && gs.mission.objective
    if (!o || o.kind === 'slay') {
        const gen = gs.units.find((u) => u.side === 1 && u.cls === 'general')
        return !!(gen && !gen.alive)   // the `gen &&` guard: an army with no
                                       // general (marauders) can never insta-win
    }
    if (o.kind === 'survive') return gs.turn > o.turns
    if (o.kind === 'escort') {
        return gs.units.some((u) => u.side === 0 && u.alive && u.cls === o.cls &&
            u.c === gs.mission.exit.c && u.r === gs.mission.exit.r)
    }
    return false
}

function objectivesLost(gs) {
    const squad = gs.units.filter((u) => u.side === 0 && u.alive)
    if (squad.length === 0) return true
    const o = gs.mission && gs.mission.objective
    if (o && o.kind === 'escort') {
        // the freight IS the mission: a cart that was fielded but broke ends
        // it. The fielded guard keeps hand-built scenes without a cart from
        // insta-losing.
        const fielded = gs.units.some((u) => u.side === 0 && u.cls === o.cls)
        const alive = gs.units.some((u) => u.side === 0 && u.alive && u.cls === o.cls)
        return fielded && !alive
    }
    return false
}

// ------------------------------------------------------------ CPU brain ----
// Slice 2: the ambush brain deepens (#6167 feature 4). The warband reads the
// threat map — it shuns tiles the squad can hit hard and flanks around them,
// silences soft targets first, finishes the wounded, refuses trades that kill
// it for less than they take, screens its general (anything within 2 is
// intercepted), and the general retreats to safe ground when badly threatened
// with no kill available. Rung 5 adds blood memory: the step law shuns ground
// where this side has already fallen. Rung 6 adds self-preservation: the
// wounded fall back — a trade veto in strikeScore and a fall-back move that
// reads units only (hp, goal, duty, the generals), never mission names;
// a living general — either banner — anchors the field and the law yields.
// Slice 1's laws survive: strike what it
// can see, hunt what it has seen, the empty-field ambush perch. Still
// deterministic: seeded tie-breaks only, zero Math.random.
const TARGET_VALUE = { skirmisher: 6, vigil: 4, brute: 2, fighter: 0, lancer: 0, warden: 0, general: 0 }
const COUNTER_W = 5        // score weight of a strike's expected counter damage
const THREAT_W = 4         // score weight of a move tile's incoming threat
const SCREEN_W = 6         // score weight of a move tile that screens the freight
const BLOOD_N = 2          // deaths in a neighborhood that stain it (blood memory)
const BLOOD_W = 12         // score weight of a step tile inside a blood zone
// Rung 6 (#6237 item 5): self-preservation — "the wounded fall back". The
// measured lopsidedness (README, rung 5): combat is a grind to the last man,
// ford the cruelest (squad survivors 0.2 vs marauders 2.2 — the squad fights
// to the death instead of kiting). The law reads UNITS only, like every law
// here: a unit at a third of its hp or less stops trading blood and falls
// back to safe ground. It is anchored out by a living general — EITHER
// banner: the brain's own centre of gravity (prize, bodyguard, retreat,
// perch all read it), so while a head walks the field the battle turns on
// it and the wounded hold; where no general anchors (the marauders' ford,
// a fight to the last man) the wounded preserve themselves. Near the clock
// (turn > MAX_TURNS−12) the whole law yields — the world must resolve, the
// turtle hazard is real.
const WOUND_N = 1, WOUND_D = 3   // wounded ⇔ hp·WOUND_D ≤ maxHp·WOUND_N (⅓ of max hp)
const FLEE_D = 6                 // score weight per tile of distance from the threat
const FLEE_W = 10                // score weight of a fall-back tile's threat (the general's own)
const HEAL_W = 8                 // score weight of grove ground — groves heal at turn start
const GRUDGE_W = 10              // grudge weight of the FIRST remembered death (rung 7's flat — kept)
const GRUDGE_STEP = 4            // extra weight per further remembered death, up to the cap (rung 8)
const GRUDGE_CAP = 3             // stack ceiling: max 10+4·2 = +18 — under bodyguard 20 / general 25 / kill 80
export const GRUDGE_FADE = 6     // turns until the memory fully cools; a re-stamp re-ignites it (rung 8 — exported for the ledger's fade readout, rung 15)
export const GRUDGE_RHYTHM = 2   // rung 20 — extra turns of memory per remembered death past the first, up to the cap: the window is the stamp's own clock (exported for the pins)
export const LAST_STAND_N = 1    // rung 16 — a side at or below this many living units, with a living enemy, is CORNERED: its grief does not cool (exported for the pins)
export const BLEED_N = 2         // rung 17 — a side whose fallen outnumber the enemy's fallen by this margin or more, with a living unit and a living enemy, is BLEEDING: its grief does not cool (exported for the pins)
export const TOLL_N = 4          // rung 18 — total living units on the field at or below this ("the field is nearly spent"): an OPEN side's fade window compresses (exported for the pins)
export const TOLL_FADE = 2       // rung 18 — the compressed window: one turn of burn, then release — two is a memory (the BLOOD_N/BLEED_N precedent; exported for the pins)
export const BURN_ATK = 3        // rung 19 — the floor's blade: a burning side's attacks burn for this much extra atk (exported for the pins)

// ---------------------------------------------------- freight doctrine ------
// Rung 4 (#6167): the escort is winnable CPU-vs-CPU because the brain now
// hauls AND screens. Two laws, both reading UNITS only — never mission names.
//
// HAUL: makeGame stamps the shrine's exit onto the cart as `u.goal` (the data
// layer wires mission→unit, exactly as rung 3 wired armies→units). A unit
// carrying a goal hauls to it, ahead of seen foes, memory and probe.
//
// SCREEN: symmetry with the general's bodyguard. A foe within 2 of OUR cart
// is an intruder — fog-honest, because the cart's sight is 2, so anything
// that close is always seen by the cart's side. It gets the same +20 guard
// bonus in strikeScore and becomes the intercept move target; and any tile
// that stands between a SEEN foe and the cart scores SCREEN_W, so the guard
// forms a lane even before the foe is next to the freight.
export function ownFreight(gs, u) {
    if (u.cls === 'cart') return null
    return gs.units.find((x) => x.side === u.side && x.cls === 'cart' && x.alive) || null
}
export function freightIntruder(gs, u) {
    const cart = ownFreight(gs, u)
    if (!cart) return null
    return gs.units.find((f) => f.alive && f.side !== u.side
        && hexDist(f.c, f.r, cart.c, cart.r) <= 2) || null
}
// Does tile (c,r) screen the cart — nearer the cart than a SEEN foe and on
// the lane between them? Exported: hexwardenscheck pins the geometry.
export function screensFreight(gs, u, c, r) {
    const cart = ownFreight(gs, u)
    if (!cart) return false
    const dc = hexDist(c, r, cart.c, cart.r)
    for (const f of gs.units) {
        if (!f.alive || f.side === u.side) continue
        if (!visibleTo(gs, u.side, f.c, f.r)) continue
        const df = hexDist(f.c, f.r, cart.c, cart.r)
        if (dc >= df) continue
        if (hexDist(f.c, f.r, c, r) + dc <= df + 1) return true
    }
    return false
}

// ------------------------------------------------------ blood memory ------
// Rung 5 (#6167, follow-up #6237-4): the side that bled remembers the ground
// that ate it. Every death is stamped on the DEAD UNIT'S OWN side's blood map
// at the hex it fell on; a tile whose neighborhood (itself + 6 neighbors)
// holds at least BLOOD_N deaths becomes a blood zone, and the brain's step
// law shuns zones (BLOOD_W, urgency-faded like threat so the endgame still
// resolves). Strike, retreat and perch are untouched — blood shapes where a
// unit walks, not what it fights.
//
// Fog honesty lives in the stamp: markBlood only writes ground the dying side
// could see. A side always sees its own units, so a side's own fallen always
// stain — the enemy's fallen leave this map blank (their threat is read
// through strikeThreat, not through blood).
//
// Design note (#237): the #6237-4 example — "player loses two units… CPU
// avoids that lane" — has the direction backwards. The side that bled is the
// side that avoids: the map is keyed by the LOSING side's own units. In a
// human game the CPU's blood is written by the player's ambushes; in
// self-play both sides learn from their own losses.
export function bloodZones(gs, side) {
    const zones = new Set()
    const m = gs.blood[side]
    if (m.size === 0) return zones
    // only tiles near a death can stain: the death tiles plus their rings
    const cand = new Set(m.keys())
    for (const k of m.keys()) {
        const c = k % COLS, r = (k / COLS) | 0
        for (const p of neighbors(c, r)) cand.add(key(p.c, p.r))
    }
    for (const k of cand) {
        const c = k % COLS, r = (k / COLS) | 0
        let sum = m.get(k) ?? 0
        for (const p of neighbors(c, r)) sum += m.get(key(p.c, p.r)) ?? 0
        if (sum >= BLOOD_N) zones.add(k)
    }
    return zones
}

function markBlood(gs, dead, c, r) {
    if (!visibleTo(gs, dead.side, c, r)) return   // fog: only witnessed ground stains
    const k = key(c, r)
    const m = gs.blood[dead.side]
    m.set(k, (m.get(k) ?? 0) + 1)
}

// ------------------------------------------------------ grudge memory ------
// Rung 7 (#6167): the side that bled remembers WHO did it. Alongside every
// blood stamp, a witnessed death writes the killer's uid onto the dying
// side's grudge map; strikeScore adds a bonus to any trade against a
// remembered killer. The weight is deliberately small — under the kill
// (+80), the general (+25) and the bodyguard (+20) — so it only reorders
// trades the floor already allowed: it never rescues a hold-fire refusal,
// never overrides the rung-6 wounded veto, and puts duty above vengeance.
// Fog honesty lives in the stamp, as with blood: a unit killed by an
// unseen bow leaves no grudge — the fog starves the memory the same way.
//
// Rung 8: the memory DEEPENS and COOLS. The stamp is {n, t} — n remembered
// deaths, t the turn of the LAST one. The weight stacks with the deaths
// (GRUDGE_W + GRUDGE_STEP per death past the first, capped at GRUDGE_CAP so
// it never reaches a duty term) and fades linearly over the stamp's window
// since the last stamp: grief cools in about one battle's time, and a
// killer who keeps killing stays hot (every stamp refreshes t).
//
// Rung 20 (#7076): the cooldown is the stamp's OWN clock — the window scales
// with the remembered deaths (grudgeWindow), so a killer that has cost the
// side more kin is remembered longer and the deep grudge and the forgotten
// one no longer cool at the same rate. The weight law is untouched.
//
// Rung 9: the memory gets TEETH — grudgeHunt turns a live grudge into a
// move target (the killer's trail) when nothing is in view, ahead of generic
// memory and below every duty, the wounded fall-back and the nearest-visible
// skirmish. See grudgeHunt.
function markGrudge(gs, dead, killer) {
    if (!killer || !killer.alive) return
    if (!visibleTo(gs, dead.side, killer.c, killer.r)) return   // fog: only seen killers are grudged
    const m = gs.grudge[dead.side]
    const e = m.get(killer.id)
    m.set(killer.id, { n: (e?.n ?? 0) + 1, t: gs.turn })
}

// THE BLEED (rung 17, #6167): the floor's second door. A side is BLEEDING
// when it holds the field (living > 0), the enemy still stands (living > 0),
// and its own dead outnumber the enemy's dead by BLEED_N or more — down two
// bodies, still fighting. The measurement that chose the margin (wide batch,
// counterfactual laws run through a patched sim): cornered-only fires in ~7%
// of games, so most of the field ran cool and forgetful — only 26% of
// residual pairs were lit at the bell. A 1-margin law bit 74% of games and
// erased the fade texture; a first-blood law put 84% in early burn. TWO is
// the same precedent as BLOOD_N = 2: two graves is a memory the warden keeps,
// and it bites in 68% of games with runway left. The bleed reads the dead,
// not the odds — same shape as the cornered floor, same read sites, one more
// door. Pure, no rng — exported: hexwardenscheck pins it directly.
export function bleeds(gs, side) {
    let own = 0, foe = 0, dOwn = 0, dFoe = 0
    for (const u of gs.units) {
        if (!u.alive) {
            if (u.side === side) dOwn++; else dFoe++
            continue
        }
        if (u.side === side) own++
        else foe++
    }
    return own > 0 && foe > 0 && dOwn >= dFoe + BLEED_N
}

// CORNERED (rung 16, #6167): the floor's first door. A side has exactly
// LAST_STAND_N living units and the enemy side still has a living one — zero
// living is not cornered, it is gone, and a field with no enemy is not a
// cornering (the rung-8 weight pin's cart-against-no-one field is not a
// cornering). Pure, no rng — exported: hexwardenscheck pins it directly, and
// the ledger banner reads it to tell the corner from the bleed.
export function cornered(gs, side) {
    let own = 0, foe = 0
    for (const u of gs.units) {
        if (!u.alive) continue
        if (u.side === side) own++
        else foe++
    }
    return own > 0 && own <= LAST_STAND_N && foe > 0
}

// THE LAST STAND (rung 16, #6167 — floor widened by rung 17): the endgame's
// pressure. The floor is the UNION of its two doors: cornered (rung 16) or
// bleeding (rung 17). While on the floor the side's grief does NOT cool:
// grudgeWeight floors at the full stack weight, grudgeGhost stays vivid, and
// through the existing read sites — grudgeHunt's weight gate, strikeScore's
// bonus — its hunts never stand down. The duality answers rung 14's clock
// finding: a side that holds the field and is not bleeding still cools (the
// fade runs), and a side on the floor burns to the last ember — it hunts the
// blade that killed its kin to the death. Pure, no rng — exported:
// hexwardenscheck pins it directly.
export function lastStand(gs, side) {
    return cornered(gs, side) || bleeds(gs, side)
}

// THE BURN (rung 19, #6167): the floor's blade. Rungs 16–17 lit the floor and
// rung 18 bent the window around it — but the floor never touched the FIGHT:
// the burning side's grief stayed hot while its blade obeyed the same math as
// an open side's. The burn is the floor's third read: while a side is on the
// floor — cornered OR bleeding, every door that lights it — its attacks burn
// for BURN_ATK extra atk. The law reads the floor, never the grudge: the blade
// burns for every target alike, so "grudge never rescues a refused trade"
// stands — a trade that is still no-kill after the burn stays refused, and the
// hold-fire floor (counter kills u, strike no-kill → null) is untouched. It
// widens the kill window the wounded veto and the hold-fire floor already read
// (`f.hp > dmg`): a burning side's kill is easier to take, and the kill is
// always taken. ONE reader — every damage site asks `burnAtk`: the real
// strike (damageOf, player and cpu alike), the brain's strike evaluation
// (strikeScore), its counter estimate (counterAgainst) and the threat map
// (strikeThreat), so the brain never weighs a blade the strike will not swing.
// Pure, no rng — exported: hexwardenscheck pins it directly.
export function burnAtk(gs, u) {
    return lastStand(gs, u.side) ? BURN_ATK : 0
}

// Rung 18 (THE TOLL): the field is under half its starting strength — the
// total living on the board is ≤ TOLL_N. One reader for "is the toll on the
// field", so the ledger banner, the hunt lens and the pins all ask the same
// question. Pure, no rng — exported: hexwardenscheck pins it directly.
export function tolls(gs) {
    let living = 0
    for (const u of gs.units) if (u.alive) living++
    return living <= TOLL_N
}

// THE TOLL (rung 18, #6167): the fade window must fit the world that is left.
// Rung 8 chose GRUDGE_FADE = 6 before anyone measured the games' length;
// rung 14 measured it: median game 5 turns, 57% of games shorter than the
// window — "comfort cools" was dead code (9.3% of games ever saw a faded
// pair). The toll reads the FIELD, not the clock: when the total living on
// the board is ≤ TOLL_N (= 4, under half of the 9–10 unit start — the field
// is nearly spent), an OPEN side's window compresses from GRUDGE_FADE to
// TOLL_FADE (= 2): grief that can no longer be served by the blade is
// released, not held. The floor skips the fade entirely — lastStand returns
// the full stack before any window is read — so the toll never touches a
// burning side; it yields the fade and never adds. The BASE window reader:
// rung 20's grudgeWindow extends it per stamp, and every read site
// (grudgeWeight, grudgeGhost, the ledger's HOT countdown) asks the per-stamp
// reader, so no read site lies about the window.
// Pure, no rng — exported: hexwardenscheck pins it directly.
export function grudgeFade(gs, side) {
    if (lastStand(gs, side)) return GRUDGE_FADE   // the floor never reads a compressed window
    let living = 0
    for (const u of gs.units) if (u.alive) living++
    return living <= TOLL_N ? TOLL_FADE : GRUDGE_FADE
}

// THE RHYTHM (rung 20, #7076): the window is the stamp's OWN clock. Rung 8
// left the gap honest — "the fade is one linear window for every grudge — a
// beloved enemy's killer and a forgotten one cool at the same rate; there is
// no per-killer rhythm" — and rung 18 confirmed the beloved texture still
// unbuilt. A killer that has cost the side more kin is remembered longer: on
// an OPEN field the window is GRUDGE_FADE + GRUDGE_RHYTHM·(min(n, GRUDGE_CAP)
// − 1) — {6, 8, 10} for depths 1/2/3+, the cap holding the ceiling where the
// weight cap holds the stack. The floor still never cools (its weight floors
// before any window is read; the window here mirrors grudgeFade's floor
// branch so the ledger's countdown stays honest), and the toll still
// compresses uniformly: grief that can no longer be served by the blade is
// released at any depth — the rhythm shapes the open field only. Pure, no
// rng — exported: hexwardenscheck pins it directly.
export function grudgeWindow(gs, side, uid) {
    const e = gs.grudge[side].get(uid)
    if (!e) return GRUDGE_FADE
    if (lastStand(gs, side)) return GRUDGE_FADE
    if (tolls(gs)) return TOLL_FADE
    return GRUDGE_FADE + GRUDGE_RHYTHM * (Math.min(e.n, GRUDGE_CAP) - 1)
}

// The grudge's current score weight for `side` striking `uid`: rung 7's flat
// GRUDGE_W for one remembered death, stacked by GRUDGE_STEP per further
// death up to GRUDGE_CAP, faded linearly to zero over the stamp's OWN window
// (grudgeWindow — rung 20's per-killer rhythm) since the last stamp
// (age 0 → full, age ≥ window → nothing).
// Rung 16: while `side` is on the floor (lastStand) the fade yields — the
// weight floors at the full stack at any age. Rung 18: the open side's
// window is the toll's when the field is nearly spent — and the toll
// compresses at any depth, the rhythm shapes the open field only.
// Pure, no rng — exported: hexwardenscheck pins it directly.
export function grudgeWeight(gs, side, uid) {
    const e = gs.grudge[side].get(uid)
    if (!e) return 0
    const w = GRUDGE_W + GRUDGE_STEP * (Math.min(e.n, GRUDGE_CAP) - 1)
    if (lastStand(gs, side)) return w   // rung 16: the cornered side's grief does not cool
    const fade = grudgeWindow(gs, side, uid)   // rung 20: the stamp's own clock (toll/floor yield inside)
    const age = Math.max(0, gs.turn - e.t)
    if (age >= fade) return 0
    return w * (1 - age / fade)
}

// side's watchers last saw unit `uid` (#6504 item 1) — the memory ghost
// the board paints: fresher memory, stronger ghost. Null once the grudge has
// cooled (age ≥ the stamp's window — the same clock that fades the hunt
// weight), with no stamp, or with no trail to place. Rung 16: the cornered
// side's ghost never cools out — the same floor as the hunt weight, fresh
// held at 1. Rung 20: the window is the stamp's own `grudgeWindow`, so an
// open side under the toll paints a ghost that releases in two turns and a
// deep grudge holds its ghost where a shallow one has let go. Presentation
// data only; never read by any law path. Pure, no rng — exported:
// hexwardenscheck pins it directly.
export function grudgeGhost(gs, side, uid) {
    const e = gs.grudge[side].get(uid)
    if (!e) return null
    const floor = lastStand(gs, side)
    const fade = grudgeWindow(gs, side, uid)   // rung 20: the ghost cools on the stamp's own window
    const age = gs.turn - e.t
    if (!floor && (age < 0 || age >= fade)) return null
    const seen = gs.lastSeen[side][uid]
    if (!seen) return null
    // 7082 — carry the grudge count so the ghost can carry the depth
    return { c: seen.c, r: seen.r, fresh: floor ? 1 : 1 - age / fade, n: e.n }
}

// THE GRUDGE HUNT (rung 9, restored by rung 13): the hottest living grudged
// killer this side can follow — grudgeWeight > 0 with a trail in lastSeen.
// Hottest first (weight desc), ties by the nearer trail: under the rung-8
// weight formula equal weight means equal stack tier AND equal age, so
// freshness needs no tie-break of its own. The target is the TRAIL tile —
// the tile last seen. Rungs 10–12 led the trail along an observed heading
// (rung 10's prev, rung 12's recency-weighted sighting history), guessing
// where the killer is GOING; three probes measured that guess and refused
// it — the heading is a coin flip, 92% of gated aims had the killer doing
// neither staying nor keeping-on-as-led, and the lead changed zero games —
// so rung 13 stops extrapolating: the grudge remembers WHERE the killer
// was and no longer guesses where it is going. Fog stays honest.
// computeVision rewrites the trail every turn the killer is seen, so a
// killer in view is hunted to the tile and a ghost to where it was last.
// A dead killer is never prey; a trail-less grudge is skipped (belt-and-
// braces — markGrudge already refuses unseen killers). Pure, no rng —
// exported: hexwardenscheck pins it directly.
export function grudgeHunt(gs, u) {
    let best = null
    for (const f of gs.units) {
        if (!f.alive || f.side === u.side) continue
        const w = grudgeWeight(gs, u.side, f.id)
        if (w <= 0) continue
        const m = gs.lastSeen[u.side][f.id]
        if (!m) continue                                  // fog: no trail, no hunt
        // Rung 13 — the aim stops extrapolating. Rung 9 chased the last-seen
        // tile; rungs 10–12 led it along an observed heading (prev, then a
        // recency-weighted sighting history) to guess where the killer is
        // going. Three probes measured that guess and refused it: the heading
        // is a coin flip, 92% of gated aims had the killer doing neither
        // "stayed" nor "kept going as led", and the lead changed ZERO games.
        // The grudge still remembers WHERE the killer was — it just stops
        // guessing where it is going. The trail tile is the aim, full stop.
        const tc = m.c, tr = m.r
        const d = hexDist(u.c, u.r, tc, tr)
        if (!best || w > best.w || (w === best.w && d < best.d)) best = { id: f.id, c: tc, r: tr, w, d }
    }
    return best
}

// ---------------------------------------------------------- war ledger ------
// Rung 15 (#6167): the grudge memory is stamped for BOTH sides — in a human
// game the CPU's grudge is written by the player's kills — but only the CPU
// brain ever READ it: a human player's own pursuit stays in the human's
// hands (rung 9's CPU-only law, named in every rung since). The ledger is
// the reader for the human half: every killer `side` remembers, how deep
// the grief runs (n), how hot it still burns (w, with the fade age), and
// where this side last saw the killer (the trail). It ships NO law — the
// memory is the human's to act on, exactly as the gap asks.
//
// Fog honesty is the stamp's law carried through (rung 7): a row never
// carries the killer's CURRENT tile unless `side` can see it right now —
// off-sight the ledger knows only what it knew, the trail. (A dead killer
// is safe to name: units only die in combat, and the only blades that reach
// the other side belong to this side — a SLAIN row is the human's own kill.)
// Pure, zero rng, deterministic (total sort by id) — exported:
// hexwardenscheck pins it directly.
export function ledgerRows(gs, side) {
    const rows = []
    for (const [uid, e] of gs.grudge[side]) {
        const foe = gs.units.find((u) => u.id === uid)
        const w = grudgeWeight(gs, side, uid)
        const trail = gs.lastSeen[side][uid] || null
        const seen = !!foe && foe.alive && visibleTo(gs, side, foe.c, foe.r)
        rows.push({
            id: uid,
            cls: foe ? foe.cls : '',
            alive: !!foe && foe.alive,
            seen,
            c: seen ? foe.c : -1,      // fog: the current tile rides the row ONLY in sight
            r: seen ? foe.r : -1,
            n: e.n, t: e.t,
            age: Math.max(0, gs.turn - e.t),
            w,
            window: grudgeWindow(gs, side, uid),   // rung 20: the row's own clock — the HOT countdown never lies
            trail: trail ? { c: trail.c, r: trail.r, age: Math.max(0, gs.turn - trail.turn) } : null,
        })
    }
    // Hot rows first (hottest first, id breaks ties), cooled rows after
    // (freshest memory first). Map order is insertion order; the sort is a
    // total order, so the reader is deterministic.
    rows.sort((a, b) => {
        const ha = a.w > 0 ? 1 : 0, hb = b.w > 0 ? 1 : 0
        if (ha !== hb) return hb - ha
        return (ha ? b.w - a.w : b.t - a.t) || a.id - b.id
    })
    return rows
}

// The worst damage `u` would take standing on each landable tile, from the
// enemy's NEXT-TURN reach: every enemy unit's Dijkstra landing tiles (plus
// where it stands), its range band around the candidate tile, and the damage
// math against u's real def and the tile's terrain. No rng — deterministic.
// Exported: hexwardenscheck pins it.
export function strikeThreat(gs, u) {
    const threat = new Map()
    for (const e of gs.units) {
        if (!e.alive || e.side === u.side) continue
        const [lo, hi] = CLASSES[e.cls].rng
        for (const k of reachable(gs, e).keys()) {
            const ec = k % COLS, er = (k / COLS) | 0
            for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                    const d = hexDist(ec, er, c, r)
                    if (d < lo || d > hi) continue
                    const tk = key(c, r)
                    const dmg = Math.max(1, CLASSES[e.cls].atk + burnAtk(gs, e) + heightBonus(gs.tiles[k].elev, gs.tiles[tk].elev)
                        - CLASSES[u.cls].def - terrDef(gs.tiles[tk]))
                    if (dmg > (threat.get(tk) ?? 0)) threat.set(tk, dmg)
                }
            }
        }
    }
    return threat
}

// Can `f` hit `u` standing on tile k, and for how much? The brain asks about
// the tile it is CONSIDERING, not where u stands now — so u.c/u.r are ignored
// and k's elevation/terrain feed the math.
function counterAgainst(gs, u, k, f) {
    const [flo, fhi] = CLASSES[f.cls].rng
    const d = hexDist(f.c, f.r, k % COLS, (k / COLS) | 0)
    if (d < flo || d > fhi) return 0
    const dmg = Math.max(1, CLASSES[f.cls].atk + burnAtk(gs, f) + heightBonus(gs.tiles[key(f.c, f.r)].elev, gs.tiles[k].elev)
        - CLASSES[u.cls].def - terrDef(gs.tiles[k]))
    return Math.max(1, Math.floor(dmg / 2))
}

// ONE scoring law for every strike option the brain weighs: damage ×10, the
// kill +80, target value, the wounded +3×missing hp, counter risk −5×expected
// counter, the general prize +25 on both sides, the bodyguard +20 (general's
// intruder OR the freight's intruder — `guard`). Returns null when the
// hold-fire floor refuses the trade — the counter would kill u and this
// strike would not kill f — and the unit repositions instead. `anchored`:
// a general walks the field (either banner) — the rung-6 self-preservation
// veto yields while it lives (the battle turns on the head).
function strikeScore(gs, u, k, f, guard, anchored) {
    const dmg = Math.max(1, CLASSES[u.cls].atk + burnAtk(gs, u) + heightBonus(gs.tiles[k].elev, gs.tiles[key(f.c, f.r)].elev)
        - CLASSES[f.cls].def - terrDef(gs.tiles[key(f.c, f.r)]))
    const counter = counterAgainst(gs, u, k, f)
    if (counter >= u.hp && f.hp > dmg) return null
    // Self-preservation (rung 6): the wounded refuse a trade that would bleed
    // them — the counter hurts and this strike is not the kill. The kill is
    // always taken (offence is still defence), and a counter-0 shot — fired
    // from outside the foe's band, the skirmisher's kite — is always taken.
    // A living general anchors the field (either banner): the veto yields.
    // Near the clock the law yields too: the world must resolve.
    if (!anchored && gs.turn <= MAX_TURNS - 12 && u.hp * WOUND_D <= u.maxHp * WOUND_N && f.hp > dmg && counter > 0) return null
    let s = dmg * 10 + (f.hp <= dmg ? 80 : 0) + gs.tiles[k].elev * 2 + terrDef(gs.tiles[k]) * 3
    if (f.cls === 'general') s += 25
    s += TARGET_VALUE[f.cls] ?? 0
    s += (f.maxHp - f.hp) * 3
    s -= counter * COUNTER_W
    if (f === guard) s += 20
    // Grudge (rung 7→8): the killer of a comrade is preferred — the memory
    // stacks with how many fell to that blade and cools with the turns since
    // (grudgeWeight). It reorders only the trades the floor above allowed.
    s += grudgeWeight(gs, u.side, f.id)
    return { s, dmg, counter, killed: f.hp <= dmg }
}

export function cpuActUnit(gs, u) {
    if (!u.alive || gs.phase !== 'cpu') return false
    const foes = gs.units.filter((e) => e.alive && e.side !== u.side)
    // The rung-6 anchor: a general walks the field — either banner. While a
    // head lives the battle turns on it and self-preservation yields (the law
    // reads UNITS only, and the general is the brain's own centre of gravity:
    // prize, bodyguard, retreat and perch all read it). The marauders field
    // no general — their ford is a fight to the last man, and there the
    // wounded preserve themselves.
    const anchored = gs.units.some((e) => e.alive && e.cls === 'general')
    const land = [...reachable(gs, u).keys()]
    const threat = strikeThreat(gs, u)
    const threatAt = (k) => threat.get(k) ?? 0
    // bodyguard: a foe within 2 of OUR general — every non-general pawn
    // intercepts it (strike bonus + move target). Side 0 has no general, so
    // the law never fires there; the squad's own shield is its formation.
    const ownGen = u.side === 1 ? gs.units.find((x) => x.side === 1 && x.cls === 'general' && x.alive) : null
    const intruder = ownGen && u.cls !== 'general'
        ? foes.find((f) => hexDist(f.c, f.r, ownGen.c, ownGen.r) <= 2) || null
        : null
    // freight doctrine (rung 4): the cart's intruder gets the same guard
    // bonus. Side 1 fields no cart, so this law lives on the escort side.
    const fintruder = freightIntruder(gs, u)
    const guard = intruder || fintruder
    let best = null
    for (const k of land) {
        const c = k % COLS, r = (k / COLS) | 0
        for (const f of foes) {
            const [lo, hi] = CLASSES[u.cls].rng
            const d = hexDist(c, r, f.c, f.r)
            if (d < lo || d > hi) continue
            const sc = strikeScore(gs, u, k, f, guard, anchored)
            if (!sc) continue                                  // hold-fire floor: refused
            const s = sc.s + gs.rng() * 0.5                    // seeded tie-break
            if (!best || s > best.s) best = { k, c, r, f, s, dmg: sc.dmg, counter: sc.counter }
        }
    }
    if (best) {
        if (best.c !== u.c || best.r !== u.r) { u.c = best.c; u.r = best.r }
        const res = cpuStrike(gs, u, best.f)
        u.acted = true
        return res
    }
    // the general survives: no kill available and badly threatened where it
    // stands (worst case ≥ hp−4) → retreat to the safest landable tile —
    // threat first, then cover, then height. Offence is still defence: a kill
    // above is always taken first.
    if (u.cls === 'general' && threatAt(key(u.c, u.r)) >= u.hp - 4) {
        let safe = null
        for (const k of land) {
            const c = k % COLS, r = (k / COLS) | 0
            const s = -threatAt(k) * 10 + gs.tiles[k].elev * 2 + terrDef(gs.tiles[k]) * 2 + gs.rng() * 0.5
            if (!safe || s > safe.s) safe = { k, c, r, s }
        }
        if (safe && (safe.c !== u.c || safe.r !== u.r)) {
            u.c = safe.c; u.r = safe.r; u.acted = true
            return { moved: true, retreat: true }
        }
    }
    // SELF-PRESERVATION (rung 6): the wounded fall back. A unit at a third of
    // its hp or less — with no freight goal and no bodyguard duty, the two
    // laws that outrank self-preservation — stops trading blood: the veto
    // above refuses the bleeding strikes, the kill is always taken first, and
    // with no strike taken the unit falls back to the safest ground it can
    // reach. Distance from the nearest threat is paid, threat is shunned with
    // the general's own weight, groves are preferred (they heal at turn
    // start), cover and height break ties, blood ground is shunned like the
    // step law, seeded tie-break. Fog-honest: the threat it flees is a SEEN
    // foe, else the freshest memory — nothing seen or remembered ⇒ nothing to
    // flee ⇒ the unit advances as before. A living general anchors the field
    // (either banner) and the whole law yields while it walks — the battle
    // turns on the head. Near the clock the law yields too (the world must
    // resolve), and a unit already on the safest ground holds it — in HOLD
    // THE FORD, holding IS the objective. (A courier defending its OWN
    // general needs no term of its own: the carrier has its general in
    // sight by definition, so `!anchored` already subsumes that guard.)
    if (!anchored && gs.turn <= MAX_TURNS - 12 && u.hp * WOUND_D <= u.maxHp * WOUND_N
        && !u.goal && !fintruder) {
        const seenF = foes.filter((f) => visibleTo(gs, u.side, f.c, f.r))
        let src = null
        if (seenF.length) {
            seenF.sort((a, b) => hexDist(u.c, u.r, a.c, a.r) - hexDist(u.c, u.r, b.c, b.r))
            src = { c: seenF[0].c, r: seenF[0].r }
        } else {
            const mem = Object.entries(gs.lastSeen[u.side]).map(([id, m]) => ({ id: +id, ...m }))
            mem.sort((a, b) => (b.turn - a.turn) || (hexDist(u.c, u.r, a.c, a.r) - hexDist(u.c, u.r, b.c, b.r)))
            if (mem.length) src = { c: mem[0].c, r: mem[0].r }
        }
        if (src) {
            const zones = bloodZones(gs, u.side)
            let fb = null
            for (const k of land) {
                const c = k % COLS, r = (k / COLS) | 0
                const d = hexDist(c, r, src.c, src.r)
                const s = d * FLEE_D - threatAt(k) * FLEE_W
                    + (gs.tiles[k].terr === 'grove' ? HEAL_W : 0)
                    + gs.tiles[k].elev * 2 + terrDef(gs.tiles[k]) * 2
                    - (zones.has(k) ? BLOOD_W : 0)
                    + gs.rng() * 0.5
                if (!fb || s > fb.s) fb = { k, c, r, s }
            }
            if (fb && fb.k !== key(u.c, u.r)) {
                u.c = fb.c; u.r = fb.r; u.acted = true
                return { moved: true, fallback: true }
            }
            u.acted = true
            return { held: true }
        }
    }
    // no strike available — move
    const seen = foes.filter((f) => visibleTo(gs, u.side, f.c, f.r))
    // THE GRUDGE HUNT (rung 9): duty outranks vengeance — a unit with a job
    // (haul/intercept/screen) never computes a hunt; the wounded fall back
    // above this chain and never reach it. What remains hunts the remembered
    // killer's trail ahead of generic memory — but only with nothing in view
    // (measured: the hunt ABOVE `seen` cost the ford floor a win, #6167).
    const hunt = u.goal || intruder || fintruder ? null : grudgeHunt(gs, u)
    let target = null
    if (u.goal) {
        // HAUL: the freight's destination outranks everything — the cart
        // cannot fight, so its only job is to move the cargo.
        target = { c: u.goal.c, r: u.goal.r, kind: 'haul' }
    } else if (intruder) {
        // bodyguard first: the intercept IS the objective, seen or not
        target = { c: intruder.c, r: intruder.r, kind: 'intercept' }
    } else if (fintruder) {
        // freight screen: a foe at the cart — close it down, seen or not
        target = { c: fintruder.c, r: fintruder.r, kind: 'screen' }
    } else if (seen.length) {
        seen.sort((a, b) => hexDist(u.c, u.r, a.c, a.r) - hexDist(u.c, u.r, b.c, b.r))
        target = { c: seen[0].c, r: seen[0].r, kind: 'seen' }
    } else if (hunt) {
        // the grudge hunts: with nothing in view the pack turns on the
        // remembered killer's trail ahead of generic memory. (Rung 9 measured
        // this ABOVE `seen` first — it cost the ford floor a win; the narrow
        // law skirmishes first, hunts the ghost second. See #6167.)
        target = { c: hunt.c, r: hunt.r, kind: 'hunt' }
    } else if (u.cls === 'general') {
        // AMBUSH PERCH: cover on high ground within 3, nearer the middle than the edge
        let perch = null
        for (const k of land) {
            const c = k % COLS, r = (k / COLS) | 0
            const t = gs.tiles[k]
            if (t.terr === 'plain') continue
            if (t.elev < 1) continue
            if (hexDist(u.c, u.r, c, r) > 3) continue
            const mid = 1 - Math.abs(c - (COLS - 1) / 2) / ((COLS - 1) / 2)
            const s = t.elev * 2 + terrDef(t) * 2 + mid * 3 + gs.rng() * 0.5
            if (!perch || s > perch.s) perch = { k, c, r, s }
        }
        if (perch && (perch.c !== u.c || perch.r !== u.r)) { u.c = perch.c; u.r = perch.r; u.acted = true; return { moved: true, perch: true } }
        target = null // otherwise hold the line
    }
    if (!target) {
        // hunt by memory: nearest thing this side ever saw, freshest first
        const mem = Object.entries(gs.lastSeen[u.side]).map(([id, m]) => ({ id: +id, ...m }))
        mem.sort((a, b) => (b.turn - a.turn) || (hexDist(u.c, u.r, a.c, a.r) - hexDist(u.c, u.r, b.c, b.r)))
        if (mem.length) target = { c: mem[0].c, r: mem[0].r, kind: 'memory' }
        else {
            const dep = gs.units.filter((e) => e.side !== u.side)
            const cc = dep.reduce((s, e) => s + e.c, 0) / dep.length
            const cr = dep.reduce((s, e) => s + e.r, 0) / dep.length
            target = { c: Math.round(cc), r: Math.round(cr), kind: 'probe' }
        }
    }
    // step toward the target: best landable tile minimises distance, then
    // elevation, then cover, then sheds threat weight, shuns blood ground,
    // plus SCREEN_W for a tile that screens the freight, seeded tie-break.
    // Urgency: near the clock the world must resolve, so threat weight fades
    // (×0.25 past turn MAX_TURNS−12) — measured, the turtle hazard is real.
    const urgency = gs.turn > MAX_TURNS - 12 ? 0.25 : 1
    // blood memory (rung 5): ground this side bled on stains — shunned with
    // the same urgency fade as threat, so the endgame still resolves.
    const zones = bloodZones(gs, u.side)
    let stepBest = null
    for (const k of land) {
        const c = k % COLS, r = (k / COLS) | 0
        if (c === u.c && r === u.r) continue
        const d = hexDist(c, r, target.c, target.r)
        const s = -d * 10 + gs.tiles[k].elev * 2 + terrDef(gs.tiles[k])
            - threatAt(k) * THREAT_W * urgency
            + (screensFreight(gs, u, c, r) ? SCREEN_W : 0)
            - (zones.has(k) ? BLOOD_W * urgency : 0)
            + gs.rng() * 0.5
        if (!stepBest || s > stepBest.s) stepBest = { k, c, r, s }
    }
    if (stepBest && (stepBest.c !== u.c || stepBest.r !== u.r)) {
        u.c = stepBest.c; u.r = stepBest.r
        u.acted = true
        // after moving, strike if something walked into range — same scoring
        // law and hold-fire floor as the strike-first path
        const t2 = targetsFrom(gs, u, u.c, u.r).filter((f) => visibleTo(gs, u.side, f.c, f.r))
        let best2 = null
        for (const f of t2) {
            const sc = strikeScore(gs, u, key(u.c, u.r), f, guard, anchored)
            if (!sc) continue                                  // hold-fire floor: refused
            const s = sc.s + gs.rng() * 0.5
            if (!best2 || s > best2.s) best2 = { f, s }
        }
        if (best2) cpuStrike(gs, u, best2.f)
        // #6504 item 1 — telegraph the grudge hunt: this step is the pack
        // turning on a remembered killer, and until now it looked identical
        // to a routine reposition. The event REPORTS an existing decision
        // (stateHash covers units+grudge+lastSeen only, so events can never
        // perturb the law pins); presentation reads it in index/art.
        if (target.kind === 'hunt') {
            gs.events.push({ type: 'grudge', id: u.id, side: u.side, prey: hunt.id, at: [hunt.c, hunt.r], turn: gs.turn })
        }
        return { moved: true }
    }
    u.acted = true
    return { held: true }
}

// Exported: hexwardenscheck pins the counter-kill stamp directly — the
// hold-fire floor makes this path unreachable through cpuActUnit, and the
// stamp is future-proofing for any caller.
export function cpuStrike(gs, u, f) {
    const dmg = damageOf(gs, u, f)
    f.hp -= dmg
    const killed = f.hp <= 0
    if (killed) { f.hp = 0; f.alive = false; markBlood(gs, f, f.c, f.r); markGrudge(gs, f, u) }
    let counter = 0
    if (!killed && canAttack(gs, f, u)) {
        counter = Math.max(1, Math.floor(damageOf(gs, f, u) / 2))
        u.hp -= counter
        // the hold-fire floor refuses trades that kill u without killing f,
        // so this stamp is future-proofing: the law holds for any caller
        if (u.hp <= 0) { u.hp = 0; u.alive = false; markBlood(gs, u, u.c, u.r); markGrudge(gs, u, f) }
    }
    if (f.side === 0) gs.score = Math.max(0, gs.score - counter * 5)
    gs.events.push({ type: 'attack', att: u.id, def: f.id, dmg, counter, killed, at: [f.c, f.r], cpu: true })
    refreshVision(gs)
    checkEnd(gs)
    return { dmg, counter, killed }
}

// one enemy unit acts per beat; the whole phase drains into the player's turn
export function cpuStep(gs) {
    if (gs.phase !== 'cpu' || gs.end) return false
    gs.cpuBeat++
    if (gs.cpuBeat < CPU_BEAT) return false
    gs.cpuBeat = 0
    while (gs.cpuIdx < gs.cpuOrder.length) {
        const u = gs.units.find((x) => x.id === gs.cpuOrder[gs.cpuIdx])
        gs.cpuIdx++
        if (!u || !u.alive) continue
        const res = cpuActUnit(gs, u)
        gs.events.push({ type: 'cpuact', id: u.id, res: res || {} })
        if (gs.end) return true
        return true
    }
    startPlayerTurn(gs)
    return true
}

// ------------------------------------------------------- self-play driver ---
// Attract mode and the PROGNOSIS harness run the brain on BOTH sides: one unit
// acts per call, sides alternate, turns advance when side 0 comes back around.
// Phase stays 'cpu' so cpuActUnit's guard passes for either side.
export function autoStep(gs) {
    if (gs.end) return false
    if (!gs.auto) gs.auto = { side: 0, idx: 0 }
    gs.phase = 'cpu'
    const side = gs.auto.side
    const order = side === 1
        ? gs.cpuOrder
        : gs.units.filter((u) => u.side === 0).map((u) => u.id)
    while (gs.auto.idx < order.length) {
        const u = gs.units.find((x) => x.id === order[gs.auto.idx])
        gs.auto.idx++
        if (!u || !u.alive || u.acted) continue
        cpuActUnit(gs, u)
        if (gs.end) return true
        checkEnd(gs)   // escort: cpuActUnit moves units directly — the cart on
                       // the shrine tile must be noticed here too
        return true
    }
    // side finished — flip; a full round (back to side 0) is one turn
    gs.auto.side = 1 - side
    gs.auto.idx = 0
    if (gs.auto.side === 0) {
        gs.turn++
        for (const u of gs.units) { u.acted = false; u.moved = false }
        refreshVision(gs)
        healAtTurnStart(gs, 0)
        if (gs.turn > MAX_TURNS) { gs.end = 'loss'; gs.events.push({ type: 'end', result: 'loss' }) }
        checkEnd(gs)
    } else {
        healAtTurnStart(gs, 1)
    }
    return false
}

// ------------------------------------------------------------ the tick -----
// step() advances ONE 60 Hz tick. Input is the held pad; edges are derived
// here so the contract, the keyboard and the touch path all drive the same
// machine. The cursor is row/column based (up/down walk rows) — the shape
// your eye expects on an odd-r field.
export function step(gs, pad) {
    gs.tick++
    if (gs.end) return
    const p = {
        left: !!pad?.left, right: !!pad?.right, up: !!pad?.up, down: !!pad?.down,
        a: !!pad?.a, b: !!pad?.b,
    }
    if (gs.phase === 'player') {
        // cursor with hold-repeat
        for (const d of ['left', 'right', 'up', 'down']) {
            if (p[d] && !gs.prev[d]) {
                gs.hold[d] = 1
                moveCursor(gs, d)
            } else if (p[d]) {
                gs.hold[d]++
                if (gs.hold[d] % CURSOR_REPEAT === 0) moveCursor(gs, d)
            } else gs.hold[d] = 0
        }
        const aHit = p.a && !gs.prev.a
        const bHit = p.b && !gs.prev.b
        if (aHit) confirmAt(gs, gs.cursor.c, gs.cursor.r)
        if (bHit) {
            if (gs.sel) gs.sel = null
            else endPlayerTurn(gs)
        }
    } else if (gs.phase === 'cpu') {
        cpuStep(gs)
    }
    gs.prev = p
}

function moveCursor(gs, d) {
    const { c, r } = gs.cursor
    if (d === 'left' && c > 0) gs.cursor.c--
    else if (d === 'right' && c < COLS - 1) gs.cursor.c++
    else if (d === 'up' && r > 0) gs.cursor.r--
    else if (d === 'down' && r < ROWS - 1) gs.cursor.r++
}

// the confirm law: select → move → strike → wait, one button deep
export function confirmAt(gs, c, r) {
    const u = unitAt(gs, c, r)
    if (!gs.sel) {
        if (u && u.side === 0 && !u.acted) { gs.sel = { id: u.id, moved: false }; gs.cursor.c = c; gs.cursor.r = r; gs.events.push({ type: 'select', id: u.id }) }
        return
    }
    const me = gs.units.find((x) => x.id === gs.sel.id)
    if (!me || !me.alive) { gs.sel = null; return }
    if (u && u.side === 1) {
        // strike from the hex the unit stands on — moveUnit updates u.c/u.r in
        // place, so the post-move hex IS the current one (the old moved? ternary
        // had identical branches and proved nothing)
        const from = [me.c, me.r]
        const [lo, hi] = CLASSES[me.cls].rng
        const d = hexDist(from[0], from[1], u.c, u.r)
        if (d >= lo && d <= hi) attack(gs, me.id, u.id)
        // #6944 item 5: a confirm that cannot land says so — out of range is
        // a refusal, not a dropped click
        else gs.events.push({ type: 'denied', at: [u.c, u.r] })
        return
    }
    if (u && u.side === 0 && u.id !== me.id && !u.acted && !me.moved) {
        gs.sel = { id: u.id, moved: false }
        gs.events.push({ type: 'select', id: u.id })
        return
    }
    if (!me.moved) {
        if (moveUnit(gs, me.id, c, r)) { gs.sel = { id: me.id, moved: true }; gs.cursor.c = c; gs.cursor.r = r }
        else if (c === me.c && r === me.r) { waitUnit(gs, me.id) } // confirm on self = hold
        // #6944 item 5: the move failed (out of reach / blocked) — the tap was
        // not dropped, the ground refused. Evented so the shell can cue it.
        else gs.events.push({ type: 'denied', at: [c, r] })
        return
    }
    // moved state: confirm on own hex = wait; anything else deselects
    if (c === me.c && r === me.r) waitUnit(gs, me.id)
    else gs.sel = null
}

// pointer path: a tap is a cursor jump + confirm (touch plays the same game)
export function tapAt(gs, c, r) {
    if (gs.phase !== 'player' || gs.end) return
    if (!inBounds(c, r)) return
    gs.cursor.c = c; gs.cursor.r = r
    confirmAt(gs, c, r)
}

export function endTurnNow(gs) {
    if (gs.phase === 'player') endPlayerTurn(gs)
}

// ------------------------------------------------------------- hash -------
export function stateHash(gs) {
    let h = 0x811c9dc5
    const put = (v) => { h ^= v & 0xff; h = Math.imul(h, 0x01000193); h ^= (v >>> 8) & 0xff; h = Math.imul(h, 0x01000193) }
    put(gs.tick); put(gs.turn); put(gs.phase === 'player' ? 1 : gs.phase === 'cpu' ? 2 : 3)
    put(gs.end === 'win' ? 1 : gs.end === 'loss' ? 2 : 0)
    put(Math.round(gs.score))
    if (gs.mission) for (const ch of gs.mission.id) put(ch.charCodeAt(0))
    for (const u of gs.units) {
        put(u.id); put(u.side); put(u.c); put(u.r); put(u.hp); put(u.alive ? 1 : 0); put(u.acted ? 1 : 0)
    }
    // blood memory rides the hash (rung 5): Map iteration is insertion order,
    // so the same action sequence hashes the same. Grudge (rung 7) rides it
    // too — and rung 8's stack count and last-stamp turn both ride it.
    for (const m of gs.blood) for (const [k, n] of m) { put(k); put(n) }
    for (const m of gs.grudge) for (const [id, e] of m) { put(id); put(e.n); put(e.t) }
    // the trail rides too (rung 9): the grudge hunt steps toward lastSeen,
    // so the memory of WHERE the enemy was rides the hash like everything.
    // (lastSeen entries are plain objects — Object.entries; integer-like keys
    // iterate in ascending order, deterministic across runs.) Rung 13: the
    // lead machinery is retired — `prev`/`hist` no longer exist, so the trail
    // is the bare sighting and nothing else rides it.
    for (const m of gs.lastSeen) for (const [id, e] of Object.entries(m)) {
        put(+id); put(e.c); put(e.r); put(e.turn)
    }
    for (let s = 0; s < 2; s++) {
        let sum = 0
        for (let i = 0; i < TILES; i += 7) sum += gs.observed[s][i]
        put(sum)
    }
    put(gs.sel ? gs.sel.id + (gs.sel.moved ? 1000 : 0) : -1)
    return h >>> 0
}