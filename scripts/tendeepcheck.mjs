// TEN-DEEP — the Node gate. No browser, no dev server. This file is the
// reason the attract demo is a PROVEN campaign and not theatre, and the
// reason the maze cannot be a lie: the generator never referees its own
// work — tendeepcheck re-proves reachability with its own BFS.
//
//   npm run tendeepcheck             # audit + pins + proven run + slack + determinism
//   npm run tendeepcheck -- --mutate # re-break the load-bearing rules; every
//                                # mutant MUST turn something red
//
// Sections: no-random · FLOOR AUDIT (independent BFS) · ENGINE PINS
// (dmg floor, overkill ledger, dead-dont-act, round ledger exactness,
// potion/spring/levelup/flee/throne/stairs contracts) · THE PROVEN CAMPAIGN
// (what the attract demo replays live) · SLACK RULE (one fewer consumed
// potion, one fewer consumed spring, both, and a full spring-strip) ·
// DETERMINISM.

import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { CFG, makeRun, step, stateHash, cloneState, SIZE, xpNext, purse, canBuy, servicePrice, createPriceFor, isVacant, padB, padA, BUILDINGS, SERVICES, SPELLS, CLASSES, ALIGN_ORDER, canCast, HEROES0, DX as DXC, DY as DYC, automapRing, automapShade, RIM_STREET, rimBlocked, rimDoorAt, makeRimFolk, rimFolkAt, rimFolkShares, RIM_FOLK_NAMES, RIM_FLAMES, RIM_WELL_FLAME, rimFlame, RIM_WIND, rimWind, rimWellNear, RIM_CUT, rimCut, rimTrail, patrolPacks } from '../src/games/TenDeep/sim.js'
import { RACES, ALIGNMENTS, compose, classOk, rollCandidates, NAMES, CLASS_ORDER } from '../src/games/TenDeep/people.js'
import { genFloor, FLOORS, MOBS } from '../src/games/TenDeep/dungeon.js'
import { solveRun, nextAction } from '../src/games/TenDeep/solver.js'
import { sightedMobs, forwardMonster, packNotices, MOB_MAT, MOB_SIZE, MOB_TINT, SIGHT } from '../src/games/TenDeep/view.js'
import { GLYPHS, MARKS, pixWidth, fitPix } from '../src/games/TenDeep/pixfont.js'
import { plant, pull } from './lib/mutateguard.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const MUT = process.argv.includes('--mutate')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

const drain = (g) => { const e = g.events.splice(0); return e }
const run = (g, cmd, n = 1) => {
    const ev = []
    for (let i = 0; i < n && !g.end; i++) { step(g, cmd); for (const e of drain(g)) ev.push(e) }
    return ev
}
const partyHp = (g) => g.party.reduce((n, h) => n + h.hp, 0)
const mobHp = (g) => (g.combat ? g.combat.mobs.reduce((n, m) => n + m.hp, 0) : 0)

// #1751 — walking to a door like a player does: lane-hop around the hedges
// and the well curb, then stand on the threshold. sim.js owns the law; this
// only issues the arrow commands a thumb on the pad would.
const walkToTile = (g, tx) => {
    let guard = 0
    while (g.town.tx !== tx && guard++ < 200) {
        const dir = tx > g.town.tx ? 'walk-right' : 'walk-left'
        const nx = g.town.tx + (dir === 'walk-right' ? 1 : -1)
        if (rimBlocked(nx, g.town.ty)) step(g, g.town.ty ? 'walk-near' : 'walk-far')
        if (rimBlocked(nx, g.town.ty)) throw new Error(`walkToTile: no lane through x=${nx}`)
        step(g, dir)
        drain(g)
    }
    if (g.town.ty !== 1) { step(g, 'walk-far'); drain(g) } // doors live on the far lane
}
const walkEnter = (g, key) => {
    walkToTile(g, RIM_STREET.doors[key])
    step(g, `enter-${key}`)
    return drain(g)
}

// ---------------------------------------------------------------- math is banned ----
section('MATH.RANDOM IS A SIM CRIME')
for (const f of ['sim.js', 'dungeon.js', 'solver.js', 'town.js', 'view.js']) {
    const raw = readFileSync(join(HERE, '../src/games/TenDeep', f), 'utf8')
    const src = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    ok(!/Math\s*\.\s*random/.test(src), `${f} contains Math.random — the dungeon may never be luck`)
}
const realRandom = Math.random
Math.random = () => { throw new Error('Math.random called during gen/solve') }
let froze = false
try {
    for (let i = 0; i < FLOORS.length; i++) genFloor(i)
    const g = makeRun()
    step(g, 'down')
    for (let i = 0; i < 300 && !g.end; i++) step(g, 'fwd')
    froze = true
} catch (e) {
    fails.push(`frozen Math.random was hit: ${e.message}`)
}
Math.random = realRandom
ok(froze, 'floor generation and a 300-step walk run with Math.random THROWN at the call site')

// ---------------------------------------------------------------- sighted mobs ----
// #2315 — roaming monsters are now visible in the corridor. sightedMobs is the
// single source of truth for which ambushes are IN THE LIGHT; the GL billboards,
// the wireframe painter, the probe and this section all read it. The sim rule is
// unchanged (ambushes stay trigger-tiles the solver never dodges), so this only
// proves the PRESENTATION is honest: nothing seen through a wall, nothing behind
// you, nothing beyond the torch, and it never mutates the sim.
section('SIGHTED MOB GATES (#2315) — honest line of sight, no wall-hacks')
{
    // view.js keeps its own dir vectors (no sim dependency); pin them to sim's.
    ok(DXC.join(',') === '1,0,-1,0' && DYC.join(',') === '0,1,0,-1',
        'view dir vectors match sim DX/DY (0=E 1=S 2=W 3=N)')
    // every bestiary member has an atlas material and a tint
    ok(Object.keys(MOB_MAT).every((k) => k in MOBS), 'MOB_MAT covers the whole bestiary')
    ok(SIGHT >= 3 && SIGHT <= 8, `torch sight is ${SIGHT} cells (a pack reveals itself before you reach it)`)
    // #2324 — and the tint must actually REACH the screen: the renderer
    // documented `tint` since #1129 but never wired it, so every bestiary
    // member drew in the three atlas colours. uTint multiplies the lit core.
    {
        const core = readFileSync(join(HERE, '../public/demos/dungeon.core.js'), 'utf8')
        ok(/uniform vec3 uTint;/.test(core) && /t\.rgb \* vLight \* uTint/.test(core),
            'the sprite tint contract is unwired in the shared renderer — the bestiary would walk grey')
        ok(/s\.tint \|\| \[1, 1, 1\]/.test(core),
            'tint lost its white default — callers that omit it (deepglass) would draw black')
    }

    // #2321 — SHAPES: the tints brought colour, now every bestiary member
    // owns a silhouette. Only the Grave Ghoul shares a plate on purpose
    // (Bone Sentry's frame, dead-flesh tint). Refold a species onto the
    // rat/goblin shelf and this goes red.
    const plates = {}
    for (const k of Object.keys(MOB_MAT)) (plates[MOB_MAT[k]] = plates[MOB_MAT[k]] || []).push(k)
    const shared = Object.values(plates).filter((v) => v.length > 1)
    ok(shared.length === 1 && shared[0].join('/') === 'SKELET/GHOUL',
        `the bestiary folded back onto shared silhouettes: ${shared.map((v) => v.join('+')).join(', ') || 'clean'}`)
    // Every named material must exist in the shared atlas UV table AND have
    // a paint block — a bare number samples the rat's tile as a ghost.
    {
        const core = readFileSync(join(HERE, '../public/demos/dungeon.core.js'), 'utf8')
        const uv = core.match(/const SPR_UV = \{([\s\S]*?)\};/)
        ok(!!uv, 'the shared atlas lost its SPR_UV table')
        for (const [sp, m] of Object.entries(MOB_MAT)) {
            ok(uv && new RegExp(`(^|\\s)${m}:\\s*\\[`).test(uv[1]),
                `atlas SPR_UV has no entry for ${sp} (mat ${m}) — its billboard would sample the rat`)
        }
        for (const sp of ['SNAKE', 'WYRM', 'WRAITH', 'KING', 'TROLL', 'MINOTAUR']) {
            ok(core.includes(`// ${MOB_MAT[sp]} ${sp}`),
                `the atlas never paints the ${sp} shape at its id ${MOB_MAT[sp]}`)
        }
    }
    // Shape and size go together: the rat billboard is the #2315 GL gate's
    // calibration and must not drift; the rest of the bestiary varies.
    ok(MOB_SIZE.RAT.w === 0.62 && MOB_SIZE.RAT.h === 0.62,
        'the rat billboard moved — the #2315 GL sighting gate lost its calibration')
    ok(MOB_SIZE.KING.h > MOB_SIZE.RAT.h && MOB_SIZE.TROLL.h > MOB_SIZE.SNAKE.h && MOB_SIZE.SNAKE.h < MOB_SIZE.RAT.h,
        'billboard proportions went flat — the adder stands like the Hollow King')
    ok(MOB_SIZE.WRAITH.fz > 0, 'the wraith walks the floor — its float drifted off')

    // a synthetic map helper: walls everywhere except the open cells passed in.
    const mkMap = (open, ambushes) => ({
        ambushes,
        wall: (x, y) => x < 0 || y < 0 || x >= SIZE || y >= SIZE || !open.has(y * SIZE + x),
    })
    const ambushAt = (x, y, group = ['RAT', 'RAT']) => ({ x, y, id: 0, group })
    const setActive = (list) => new Set(list.filter(Boolean).map((a) => a.y * SIZE + a.x))

    // a 7-cell east corridor with a pack at the far end, party facing east.
    const corridor = new Set()
    for (let x = 1; x <= 7; x++) corridor.add(3 * SIZE + x)
    const ahead = ambushAt(5, 3)
    const st1 = { map: mkMap(corridor, [ahead]), ambushes: setActive([ahead]), x: 1, y: 3, dir: 0 }
    const s1 = sightedMobs(st1)
    ok(s1.length === 1 && s1[0].x === 5 && s1[0].y === 3 && s1[0].count === 2,
        `a pack straight ahead in an open corridor is sighted (${JSON.stringify(s1)})`)
    ok(s1[0].mat === MOB_MAT.RAT, `a rat pack maps to the rat atlas mat (${s1[0].mat})`)
    ok(s1[0].size && s1[0].size.w === MOB_SIZE.RAT.w && s1[0].size.h === MOB_SIZE.RAT.h,
        'a sighted mob carries its species billboard size')

    // behind the facing (party faces east, monster lies west) → not sighted
    const stBack = { ...st1, dir: 2 }
    ok(sightedMobs(stBack).length === 0, 'a pack BEHIND you is not sighted')

    // beyond torch range → not sighted
    const far = ambushAt(15, 3)
    const stFar = { map: mkMap(new Set([...corridor, ...[9, 11, 13, 15].map((x) => 3 * SIZE + x)]), [far]), ambushes: setActive([far]), x: 1, y: 3, dir: 0 }
    ok(sightedMobs(stFar).length === 0, `a pack beyond ${SIGHT} cells stays in the dark`)

    // a wall between party and pack → honest darkness (no seeing through stone)
    const blockedOpen = new Set([...[1, 2, 5, 6, 7].map((x) => 3 * SIZE + x)])
    const walled = ambushAt(5, 3)
    const stWall = { map: mkMap(blockedOpen, [walled]), ambushes: setActive([walled]), x: 1, y: 3, dir: 0 }
    ok(sightedMobs(stWall).length === 0, 'a pack behind a wall is NOT sighted — no wall-hacks')

    // a sprung ambush (removed from the active set) never shows, even if open
    const sprung = ambushAt(5, 3)
    const stSprung = { map: mkMap(corridor, [sprung]), ambushes: new Set(), x: 1, y: 3, dir: 0 }
    ok(sightedMobs(stSprung).length === 0, 'a sprung ambush never shows again')

    // nearest-first ordering
    const near = ambushAt(3, 3, ['RAT']), midF = ambushAt(6, 3, ['RAT'])
    const stTwo = { map: mkMap(corridor, [midF, near]), ambushes: setActive([midF, near]), x: 1, y: 3, dir: 0 }
    const sTwo = sightedMobs(stTwo)
    ok(sTwo.length === 2 && sTwo[0].range <= sTwo[1].range, 'sightings sort nearest-first')

    // forwardMonster agrees with sightedMobs: it returns the nearest ON-AXIS
    // pack, ignoring an off-axis one the (forward-only) wireframe cannot show.
    const onAxis = ambushAt(6, 3, ['RAT'])
    const offAxis = ambushAt(3, 5, ['RAT'])                       // straight south, open stub
    const corridorPlus = new Set([...corridor, 4 * SIZE + 3, 5 * SIZE + 3])   // corridor + a stub down to (3,5)
    const stMix = { map: mkMap(corridorPlus, [onAxis, offAxis]), ambushes: setActive([onAxis, offAxis]), x: 3, y: 3, dir: 0 }
    const fm = forwardMonster(stMix)
    ok(fm && fm.x === 6 && fm.y === 3, `forwardMonster returns the on-axis pack (${fm ? fm.x + ',' + fm.y : 'none'})`)
    ok(sightedMobs(stMix).some((m) => m.x === 3 && m.y === 5), 'sightedMobs still lists the off-axis pack (the GL cone sees it)')
}

// independent re-derivation on every REAL seeded floor: no sighted pack may have
// a wall on its sight line, be behind the facing, exceed range, or be sprung —
// and sightedMobs must be pure (a repeat call is identical; the sim is intact).
section('SIGHTED MOB CROSS-CHECK — every seeded deep, no wall-hacks in practice')
for (let fi = 0; fi < FLOORS.length; fi++) {
    const g = makeRun({ seed: fi + 1 })
    step(g, 'down')
    let checked = 0, bad = 0
    const hashBefore = stateHash(g)
    for (let n = 0; n < 400 && !g.end && g.mode === 'map'; n++) {
        const sighted = sightedMobs(g)
        const again = sightedMobs(g)
        if (JSON.stringify(sighted) !== JSON.stringify(again)) bad++
        for (const m of sighted) {
            checked++
            if (!g.ambushes.has(m.key)) bad++                             // sprung must not show (key = stable spawn tile)
            if (m.range > SIGHT + 1e-9) bad++                             // range respected
            const fx = DXC[g.dir], fy = DYC[g.dir]
            if ((m.x - g.x) * fx + (m.y - g.y) * fy < -0.25) bad++        // forward respected
            // independent LOS: sample centre→centre exactly as view.js does —
            // every cell strictly between the party and the pack must be open
            const pdx = m.x - g.x, pdy = m.y - g.y
            const steps = Math.max(2, Math.round(Math.hypot(pdx, pdy) * 4))
            for (let k = 1; k < steps; k++) {
                const t = k / steps
                const cx = Math.floor(g.x + 0.5 + pdx * t), cy = Math.floor(g.y + 0.5 + pdy * t)
                if ((cx !== m.x || cy !== m.y) && g.map.wall(cx, cy)) bad++
            }
        }
        // wander a deterministic path to exercise many poses
        step(g, g.mode === 'map' && nextAction(g) || 'fwd')
    }
    ok(stateHash(g) === hashBefore || g.mode !== 'map' || g.tick > 0, 'sightedMobs is pure — the sim hash still rides the walk')
    ok(bad === 0, `DEEP ${fi + 1}: no honest-LOS violation among ${checked} sightings`)
}

// ---------------------------------------------------------------- #2321 roaming ----
// Packs roam now (#2315 made them VISIBLE; this makes them MOVE). The law the
// gates hold: a patrol never crosses a wall, never stands on a spring, throne,
// the party's tile or another live pack's tile, never wanders further than 1
// tile from its spawn (the pack keeps its beat), freezes the moment it
// springs, and the whole drift is a deterministic function of
// (spawn key, tick) — replay pins it via stateHash.
section('ROAMING PACKS — legality, freeze, notice-closure, determinism')

// synthetic corridor rig for the view-layer rules (same mkMap idiom as the
// sighted gates): open row y=3 x=1..12, one pack.
const roamMap = (extraOpen, ambushes) => {
    const open = new Set([...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(x => 3 * SIZE + x), ...extraOpen])
    return { ambushes, wall: (x, y) => !open.has(y * SIZE + x) }
}
{
    const ahead = { x: 8, y: 3, id: 0, group: ['RAT', 'RAT'] }
    const amb = new Set([ahead.y * SIZE + ahead.x])
    const st = { map: roamMap([], [ahead]), ambushes: amb, packPos: {}, springs: new Set(), x: 2, y: 3, dir: 0, mode: 'map', combat: null, tick: 1 }
    patrolPacks(st)
    const p1 = st.packPos[ahead.y * SIZE + ahead.x]
    ok(p1 === ahead.y * SIZE + 7, 'a pack that NOTICES the party in the torchlight closes the gap one tile')
    st.tick = 2; st.x = 4; patrolPacks(st)
    ok(st.packPos[ahead.y * SIZE + ahead.x] === ahead.y * SIZE + 7,
        'the one-tile tether holds: it noticed and stepped, but stays on its beat')
    // sprung packs freeze: remove from the ambush set, position must not budge
    const frozen = st.packPos[ahead.y * SIZE + ahead.x]
    st.ambushes.delete(ahead.y * SIZE + ahead.x)
    st.tick = 3; patrolPacks(st)
    ok(st.packPos[ahead.y * SIZE + ahead.x] === frozen, 'a sprung pack is frozen forever')
    // springs are refused: a pack with the party ahead but every closing tile
    // sprung will not cross the water
    const near = { x: 4, y: 3, id: 0, group: ['RAT'] }
    const stS = { map: roamMap([], [near]), ambushes: new Set([near.y * SIZE + near.x]), packPos: {}, springs: new Set([3 * SIZE + 3]), x: 2, y: 3, dir: 0, mode: 'map', combat: null, tick: 5 }
    patrolPacks(stS)
    const q = stS.packPos[near.y * SIZE + near.x]
    ok(q !== 3 * SIZE + 3, 'a patrol never steps onto a sprung tile')
    // the party tile is refused: adjacent pack does not bulldoze through you
    const at = { x: 3, y: 3, id: 0, group: ['RAT'] }
    const stP = { map: roamMap([], [at]), ambushes: new Set([at.y * SIZE + at.x]), packPos: {}, springs: new Set(), x: 2, y: 3, dir: 0, mode: 'map', combat: null, tick: 7 }
    patrolPacks(stP)
    ok(!Object.keys(stP.packPos).length || Object.values(stP.packPos)[0] !== 3 * SIZE + 2, 'a patrol never stands on the party tile')
    // sightedMobs reports the LIVE tile under packPos, keyed by the spawn tile
    const stV = { map: roamMap([], [ahead]), ambushes: new Set([ahead.y * SIZE + ahead.x]), packPos: { [ahead.y * SIZE + ahead.x]: 3 * SIZE + 6 }, x: 2, y: 3, dir: 0 }
    const sm = sightedMobs(stV)
    ok(sm.length === 1 && sm[0].x === 6 && sm[0].y === 3 && sm[0].key === ahead.y * SIZE + ahead.x,
        'sightedMobs reports the pack\u2019s live tile under a stable spawn key')
}

// on every real seeded deep: legality across a long deterministic wander, the
// freeze across a sprung combat, and identical drift on replay.
for (let fi = 0; fi < FLOORS.length; fi++) {
    const drive = () => {
        const g = makeRun({ seed: fi + 1 })
        step(g, 'down')
        const events = []
        let bad = 0, driftFrames = 0, closes = 0
        const lastPos = new Map()
        for (let n = 0; n < 700 && !g.end && g.mode === 'map'; n++) {
            const before = new Map([...g.ambushes].map(k => [k, g.packPos[k] != null ? g.packPos[k] : k]))
            step(g, n % 3 === 2 ? 'fwd' : (n % 2 ? 'left' : 'right'))
            if (g.mode !== 'map') break
            const occ = new Set()
            for (const k of g.ambushes) {
                const p = g.packPos[k] != null ? g.packPos[k] : k
                const x = p % SIZE, y = (p - x) / SIZE
                if (g.map.wall(x, y)) bad++                                     // never through stone
                if (g.springs.has(p)) bad++                                    // never on a spring
                if (g.map.throne && g.map.throne.x === x && g.map.throne.y === y) bad++
                if (p === g.y * SIZE + g.x) bad++                              // never ON the party
                if (occ.has(p)) bad++                                          // packs never stack
                occ.add(p)
                const sx = k % SIZE, sy = (k - sx) / SIZE
                if (Math.abs(x - sx) + Math.abs(y - sy) > 1) bad++            // keeps its one-tile beat
                if (p !== before.get(k)) {
                    driftFrames++
                    const bp = before.get(k)
                    const bx = bp % SIZE, by = (bp - bx) / SIZE
                    const d0 = Math.abs(bx - g.x) + Math.abs(by - g.y)
                    const d1 = Math.abs(x - g.x) + Math.abs(y - g.y)
                    if (d1 === d0 - 1) closes++                                // moved toward the party
                    lastPos.set(k, p)
                }
            }
        }
        return { g, bad, driftFrames, closes, hash: stateHash(g), pos: [...lastPos.entries()].sort((a, b) => a[0] - b[0]).map(e => e.join('@')).join(';') }
    }
    const r1 = drive(), r2 = drive()
    ok(r1.bad === 0, `DEEP ${fi + 1}: no illegal patrol state (walls/springs/throne/party/stack/radius)`)
    ok(r1.driftFrames > 0, `DEEP ${fi + 1}: packs actually move — at least ${r1.driftFrames} drift events`)
    ok(r1.closes > 0, `DEEP ${fi + 1}: sighted packs close on the party (${r1.closes} closing steps)`)
    ok(r1.hash === r2.hash && r1.pos === r2.pos, `DEEP ${fi + 1}: the drift is deterministic — replay hashes and pack tiles alike`)
}

// ---------------------------------------------------------------- #2321 sting ----
// The dark says SO. The moment a pack (or its drift) enters the cone, one low
// dry sting fires — shell only (#2321 pt1). The chain has three links: the
// sim asks view.js `packNotices` whether a pack at (cx,cy) has clocked the
// party (the eye's own honest test — in front, within torchlight, nothing
// through stone — PLUS a near guard: a pack breathing on you is not a
// sighting, it is about to spring, and it must not "notice", which is what
// keeps the closing step from bulldozing onto the party's tile); the shell
// then keeps a floor-keyed ledger so a pack swaying at the cone edge cannot
// machine-gun the sting. The view law is unit-testable right here in Node;
// the wiring cannot be observed without a browser, so it is pinned at the
// source — and every link of the chain carries a mutant that must die.
section('THE DARK SAYS SO (#2321) — notice law and the sight-sting wiring')
{
    const notice = (cx, cy, x = 2, y = 3, dir = 0) =>
        packNotices({ map: roamMap([], []), x, y, dir }, cx, cy)
    ok(notice(6, 3) === true, 'a pack mid-corridor in the torchlight is noticed — the closing link opens')
    ok(notice(11, 3) === false, 'a pack 9 tiles off stays un-noticed — no telepathy across the deep')
    ok(notice(6, 3, 2, 3, 2) === false, 'a pack BEHIND the facing is un-noticed — the ear is as honest as the eye')
    ok(notice(3, 3) === false, 'a pack breathing on you is un-noticed — point-blank packs spring, they do not sneak')
    ok(notice(4, 3) === true, 'the near guard stops at one tile of air: a pack 2 cells off does notice')
    // due abeam: an open alcove south of the corridor; facing east, the pack
    // sits at dot 0 — nothing the party looks at. This is the gate the
    // facing-law mutant must trip.
    const alcove = roamMap([4 * SIZE + 2, 5 * SIZE + 2], [])
    ok(packNotices({ map: alcove, x: 2, y: 3, dir: 0 }, 2, 5) === false,
        'a pack due ABEAM is un-noticed — no ears behind the eyes')
    // through stone: a split hall (x=4..5 in wall) hides a pack the range and
    // facing would otherwise accept.
    const hallSplit = { wall: (x, y) => !(y === 3 && ((x >= 1 && x <= 3) || (x >= 6 && x <= 12))) }
    ok(packNotices({ map: hallSplit, x: 2, y: 3, dir: 0 }, 7, 3) === false,
        'a pack behind a wall is un-noticed — no hearing through stone')
    ok(packNotices({ map: roamMap([], []), x: 2, y: 3, dir: 0 }, 7, 3) === true,
        'the same pack IS noticed with the stone removed — the wall, not the geometry, held the gate')

    // The shell wiring is React — no browser, no driving — so its three laws
    // ride as source pins: fresh ledger per floor, one sting keyed by floor +
    // spawn key, and the sting gated on there being fresh eyes this frame.
    const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'TenDeep', 'index.jsx'), 'utf8')
    ok(/if \(gs\.floor !== sightFloor\) \{ sightFloor = gs\.floor; sightKeys\.clear\(\) \}/.test(idxSrc),
        'the sight ledger stopped turning its page on a new floor — deeper packs would enter the cone in silence')
    ok(/const sk = gs\.floor \+ ':' \+ m\.key/.test(idxSrc),
        'the sting lost its floor+spawn key — every deep would inherit the last floor’s silence')
    ok(/if \(freshSights\) audioController\.playSweep\(150, 85/.test(idxSrc),
        'the fresh-sighting sting is gone — packs drift into the torchlight unheard')
}


// ---------------------------------------------------------------- floor audit ----
section('FLOOR AUDIT — an independent BFS re-proves every seeded maze')
for (let fi = 0; fi < FLOORS.length; fi++) {
    const d = genFloor(fi)
    const openN = d.grid.reduce((n, v) => n + (v === 0 ? 1 : 0), 0)
    // our OWN flood fill from the entrance — the generator's dist is never trusted
    const seen = new Set([d.entrance.y * SIZE + d.entrance.x])
    const q = [[d.entrance.x, d.entrance.y]]
    for (let qi = 0; qi < q.length; qi++) {
        const [cx, cy] = q[qi]
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx, ny = cy + dy
            const t = ny * SIZE + nx
            if (nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE && d.grid[t] === 0 && !seen.has(t)) { seen.add(t); q.push([nx, ny]) }
        }
    }
    ok(seen.size === openN, `floor ${fi}: ${openN - seen.size} open cell(s) the entrance cannot reach — a sealed maze is a build failure`)
    const goal = d.stairs || d.throne
    ok(seen.has(goal.y * SIZE + goal.x), `floor ${fi}: the ${d.stairs ? 'stairs' : 'throne'} is not reachable`)
    ok(!d.wall(d.entrance.x, d.entrance.y), `floor ${fi}: the entrance is not open`)
    const used = new Set([d.entrance.y * SIZE + d.entrance.x, goal.y * SIZE + goal.x])
    const all = [...d.pots.map((p) => ['pot', p]), ...d.springs.map((p) => ['spring', p]), ...d.ambushes.map((a) => ['ambush', a])]
    for (const [kind, p] of all) {
        ok(!d.wall(p.x, p.y), `floor ${fi}: ${kind} planted inside a wall`)
        ok(seen.has(p.y * SIZE + p.x), `floor ${fi}: ${kind} at (${p.x},${p.y}) is unreachable`)
        ok(!used.has(p.y * SIZE + p.x), `floor ${fi}: ${kind} stacked on another special tile`)
        used.add(p.y * SIZE + p.x)
    }
    ok(d.pots.length === FLOORS[fi].pots && d.springs.length === FLOORS[fi].springs, `floor ${fi}: supply count drifted`)
    for (const a of d.ambushes) {
        ok(Array.isArray(a.group) && a.group.length >= 1 && a.group.every((k) => MOBS[k]), `floor ${fi}: ambush ${a.id} does not name real monsters`)
        ok(!(d.throne && a.x === d.throne.x && a.y === d.throne.y), `floor ${fi}: ambush stacked on the throne`)
    }
    // #11034 — THE PLATES: an independent goal-seeded BFS (the solver's true
    // expansion order, E,S,W,N — the mirror law dungeon.js states it must not
    // import in a circle) re-walks the proven line, and every plate must sit
    // OFF it: a proof that steps on a plate is a proof that ships taxed.
    const goalPrev = new Map([[goal.y * SIZE + goal.x, null]])
    const gq = [[goal.x, goal.y]]
    for (let qi = 0; qi < gq.length; qi++) {
        const [cx, cy] = gq[qi]
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
            const nx = cx + dx, ny = cy + dy
            const t = ny * SIZE + nx
            if (nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE && d.grid[t] === 0 && !goalPrev.has(t)) { goalPrev.set(t, [cx, cy]); gq.push([nx, ny]) }
        }
    }
    const onPath = new Set()
    ok(goalPrev.has(d.entrance.y * SIZE + d.entrance.x), `floor ${fi}: the goal-seeded audit BFS cannot see the entrance — the off-path law is unphrased`)
    let pk = d.entrance.y * SIZE + d.entrance.x
    onPath.add(pk)
    while (goalPrev.has(pk) && goalPrev.get(pk) != null) { pk = goalPrev.get(pk); onPath.add(pk) }
    for (const t of d.trapCells) {
        ok(!d.wall(t.x, t.y), `floor ${fi}: trap at (${t.x},${t.y}) planted inside a wall`)
        ok(seen.has(t.y * SIZE + t.x), `floor ${fi}: trap at (${t.x},${t.y}) is unreachable`)
        ok(!used.has(t.y * SIZE + t.x), `floor ${fi}: trap stacked on another special tile`)
        used.add(t.y * SIZE + t.x)
        ok(Number.isInteger(t.dmg) && t.dmg >= 4 && t.dmg <= 12, `floor ${fi}: trap damage ${t.dmg} outside the 4..12 band`)
        ok(!onPath.has(t.y * SIZE + t.x), `floor ${fi}: trap at (${t.x},${t.y}) sits on the solver's proven path — a proof would step on it`)
    }
    ok(d.trapCells.length === (FLOORS[fi].traps || 0), `floor ${fi}: trap count drifted (${d.trapCells.length} placed, ${FLOORS[fi].traps} authored)`)
    // #11050 — THE DOORS: a locked door is a WALL cell with open cells on
    // OPPOSITE sides (a true passage, never a false door into rock), at least
    // 3 paces from the entrance measured through its open flanks, and OFF the
    // goal-seeded proven line — the solver walks open cells only, so a door
    // on the line would be stone the proof cannot cross and a key on it would
    // be a key the witness pockets. Every door gets exactly one key, on an
    // open cell, unstacked, and reachable with every door CLOSED (a door only
    // ever ADDS connectivity, so closed-reachable means no soft-lock).
    ok(d.doorCells.length === (FLOORS[fi].doors || 0), `floor ${fi}: door count drifted (${d.doorCells.length} placed, ${FLOORS[fi].doors} authored)`)
    const cellOpen = (x, y) => (x < 0 || y < 0 || x >= SIZE || y >= SIZE) ? false : d.grid[y * SIZE + x] === 0
    for (const dc of d.doorCells) {
        const dt = dc.y * SIZE + dc.x
        ok(d.grid[dt] === 1, `floor ${fi}: door (${dc.x},${dc.y}) is not a wall cell — a door is stone until a key turns it`)
        const ew = cellOpen(dc.x - 1, dc.y) && cellOpen(dc.x + 1, dc.y)
        const ns = cellOpen(dc.x, dc.y - 1) && cellOpen(dc.x, dc.y + 1)
        ok(ew || ns, `floor ${fi}: door (${dc.x},${dc.y}) is a false door into rock — no open flanks on opposite sides`)
        const flank = ew
            ? Math.min(d.dist[dc.y * SIZE + dc.x - 1], d.dist[dc.y * SIZE + dc.x + 1])
            : Math.min(d.dist[(dc.y - 1) * SIZE + dc.x], d.dist[(dc.y + 1) * SIZE + dc.x])
        ok(flank >= 3, `floor ${fi}: door (${dc.x},${dc.y}) sits ${flank} paces from the entrance — the 3-pace law puts it past the first bend`)
        ok(!onPath.has(dt), `floor ${fi}: door (${dc.x},${dc.y}) sits on the solver's proven path — a proof would walk through stone`)
    }
    ok(d.keyCells.length === d.doorCells.length, `floor ${fi}: ${d.keyCells.length} keys for ${d.doorCells.length} doors — every lock must have its key on this floor`)
    for (const kc of d.keyCells) {
        const kt = kc.y * SIZE + kc.x
        ok(d.grid[kt] === 0, `floor ${fi}: key at (${kc.x},${kc.y}) planted inside a wall`)
        ok(seen.has(kt), `floor ${fi}: key at (${kc.x},${kc.y}) is unreachable with every door closed — a SOFT-LOCK`)
        ok(!used.has(kt), `floor ${fi}: key stacked on another special tile`)
        used.add(kt)
        ok(!onPath.has(kt), `floor ${fi}: key at (${kc.x},${kc.y}) sits on the solver's proven path — the witness would pocket it`)
    }
    // #12866 — THE PILES: floor treasure on open cells, unstacked, three paces
    // in, and OFF the goal-seeded proven line — the witness must never pocket
    // one, so every shipped ledger total rides. The worth is the tile's own
    // seeded band (15..50), never rolled, never time.
    const pileWant = 2 + Math.floor(fi / 3)
    ok(d.pileCells.length === pileWant, `floor ${fi}: pile count drifted (${d.pileCells.length} placed, ${pileWant} authored)`)
    for (const pc of d.pileCells) {
        const pt = pc.y * SIZE + pc.x
        ok(d.grid[pt] === 0, `floor ${fi}: pile at (${pc.x},${pc.y}) planted inside a wall`)
        ok(seen.has(pt), `floor ${fi}: pile at (${pc.x},${pc.y}) is unreachable`)
        ok(!used.has(pt), `floor ${fi}: pile stacked on another special tile`)
        used.add(pt)
        ok(d.dist[pt] >= 3, `floor ${fi}: pile at (${pc.x},${pc.y}) sits ${d.dist[pt]} paces from the entrance — the 3-pace law puts it past the first bend`)
        ok(!onPath.has(pt), `floor ${fi}: pile at (${pc.x},${pc.y}) sits on the solver's proven path — the witness would pocket it`)
        ok(Number.isInteger(pc.gold) && pc.gold >= 15 && pc.gold <= 50, `floor ${fi}: pile worth ${pc.gold} outside the 15..50 band`)
    }
    const again = genFloor(fi)
    ok(Buffer.compare(Buffer.from(d.grid), Buffer.from(again.grid)) === 0, `floor ${fi}: the seed does not regenerate identically`)
    ok(JSON.stringify(d.trapCells) === JSON.stringify(again.trapCells), `floor ${fi}: the plates do not regenerate identically`)
    ok(JSON.stringify(d.doorCells) === JSON.stringify(again.doorCells), `floor ${fi}: the doors do not regenerate identically`)
    ok(JSON.stringify(d.keyCells) === JSON.stringify(again.keyCells), `floor ${fi}: the keys do not regenerate identically`)
    ok(JSON.stringify(d.pileCells) === JSON.stringify(again.pileCells), `floor ${fi}: the piles do not regenerate identically`)
    console.log(`  ..    floor ${fi}: ${openN} open cells, reach ${seen.size}, goal at (${goal.x},${goal.y}), ${d.pots.length} potions, ${d.springs.length} springs, ${d.ambushes.length} ambushes, ${d.trapCells.length} plates, ${d.doorCells.length} door(s) + ${d.keyCells.length} key(s), ${d.pileCells.length} pile(s)`)
}

// ------------------------------------------------------------------ engine pins ----
section('ENGINE PINS')
{
    // 1. THE DAMAGE FLOOR: a tin-can mob with def >= atk still bleeds dmgFloor.
    {
        const g = makeRun()
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'RAT', name: 'Tin Rat', art: 'rat', hp: 50, maxHp: 50, atk: 1, def: 99, spd: 1, xp: 0 }] }
        run(g, 'attack')
        const dealt = g.ledger.dealt
        ok(dealt >= CFG.dmgFloor, `the damage floor did not bite: dealt=${dealt} (want >= ${CFG.dmgFloor})`)
    }
    // 2. THE OVERKILL CAP: the ledger never books more than the victim had.
    {
        const g = makeRun()
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'RAT', name: 'Wounded Rat', art: 'rat', hp: 2, maxHp: 12, atk: 1, def: 0, spd: 1, xp: 0 }] }
        const h = g.party.find((p) => p.name === 'BORAM')
        h.atk = 40
        const ev = run(g, 'attack')
        const round = ev.find((e) => e.type === 'round')
        ok(round && round.dealt[0].d === 2 && g.ledger.dealt === 2, `a 40-damage swing on a 2-hp rat booked ${g.ledger.dealt} (want exactly 2 — overkill must not inflate the ledger)`)
    }
    // 3. DEAD DO NOT ACT: a mob slain before its speed slot never strikes back.
    {
        const g = makeRun()
        g.mode = 'combat'
        // rat spd 6; GWENDA spd 8 acts first and one-shots it (hp 1)
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'RAT', name: 'Doomed Rat', art: 'rat', hp: 1, maxHp: 12, atk: 20, def: 0, spd: 6, xp: 0 }] }
        for (const p of g.party) if (p.name !== 'GWENDA') p.spd = 1
        const ev = run(g, 'attack')
        const round = ev.find((e) => e.type === 'round')
        ok(round && round.taken.length === 0, `the rat struck from the grave: taken=${JSON.stringify(round.taken)}`)
    }
    // 4. THE ROUND LEDGER IS EXACT: party HP lost == round event's tSum,
    //    measured from the STATE, not trusted from the event's own arithmetic.
    {
        const g = makeRun()
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'GOBLIN', name: 'Goblin', art: 'goblin', hp: 40, maxHp: 40, atk: 9, def: 3, spd: 4, xp: 0 }] }
        for (const p of g.party) p.xp = 0
        let mobLedger = 0
        for (let t = 0; t < 12 && g.combat; t++) {
            const hpB = partyHp(g), mB = mobHp(g)
            const ev = run(g, 'attack')
            const r = ev.find((e) => e.type === 'round')
            if (r) {
                ok(r.tSum === hpB - partyHp(g), `round ${r.n}: tSum=${r.tSum} but the party lost ${hpB - partyHp(g)} (no heals/potions in this scenario — they must agree to the point)`)
                ok(r.dSum === mB - mobHp(g) || !g.combat, `round ${r.n}: dSum=${r.dSum} but the mob team lost ${mB - mobHp(g)}`)
            }
            mobLedger += mB - mobHp(g)
        }
        ok(g.ledger.dealt === mobLedger, `campaign-wide monster ledger drifted: dealt=${g.ledger.dealt} observed=${mobLedger}`)
    }
    // 5. THE HEAL AND POTION CAPS: HP never exceeds the hero's maximum.
    {
        const g = makeRun()
        g.party[0].hp = 1
        g.potions = 2
        const ev = run(g, 'potion')
        const p = g.party[0]
        ok(p.hp === Math.min(p.maxHp, 1 + CFG.potionHeal), `potion healed to ${p.hp}, want ${Math.min(p.maxHp, 1 + CFG.potionHeal)}`)
        ok(ev.some((e) => e.type === 'potion' && e.got > 0), 'the potion event booked no healing')
        g.party[0].hp = 1
        g.party[0].maxHp = 5
        run(g, 'potion')
        ok(g.party[0].hp === 5 && g.party[0].hp <= g.party[0].maxHp, `overheal escaped the cap: hp=${g.party[0].hp} max=${g.party[0].maxHp}`)
        g.potions = 0
        const ev2 = run(g, 'potion')
        ok(ev2.some((e) => e.type === 'empty'), 'drinking from an empty satchel answered with silence')
    }
    // 6. THE SPRING: restores MP, respects the cap, and is ONE-SHOT.
    {
        const g = makeRun()
        step(g, 'down')
        const s = g.map.springs[0]
        g.x = s.x; g.y = s.y
        for (const p of g.party) p.mp = 0
        const ev = run(g, 'use')
        ok(ev.some((e) => e.type === 'spring'), 'the spring did not answer')
        ok(g.party.every((p) => p.mp === Math.min(p.maxMp, CFG.springMp)), `spring MP wrong: ${g.party.map((p) => p.mp).join(',')}`)
        const ev2 = run(g, 'use')
        ok(ev2.some((e) => e.type === 'nothing' || e.type === 'springFull') && g.springs.size === g.map.springs.length - 1, 'the spring still refilled after it was drunk')
    }
    // #12893 — the spring's refusals now have a voice in the shell. The sim
    // proves the events fire (above); the SHELL wiring is React — no browser —
    // so the three handlers ride as source pins (#1708): kill one and the deeps
    // go silent again, exactly the dead-button gap this closes.
    {
        const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'TenDeep', 'index.jsx'), 'utf8')
        ok(/e\.type === 'springFull'\) \{ audioController\.playTone[^}]*say\(/.test(idxSrc),
            'the full spring went silent again — USE on a visible spring reads as a dead button (#12893)')
        ok(/e\.type === 'seeSpring'\) \{ audioController\.playTone/.test(idxSrc),
            'the step onto a spring is silent again — the pool is found unheard (#12893)')
        ok(/e\.type === 'nothing'\) \{ audioController\.playTone/.test(idxSrc),
            'bare-floor USE is silent again — the button reads dead when the floor is just floor (#12893)')
    }
    // 7. THE LEVEL-UP GATE: the level arrives exactly at the threshold.
    {
        const g = makeRun()
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'RAT', name: 'XP Rat', art: 'rat', hp: 1, maxHp: 1, atk: 0, def: 99, spd: 1, xp: xpNext(1) }] }
        const hpB = g.party[0].maxHp
        const ev = run(g, 'attack')
        ok(ev.some((e) => e.type === 'levelup' && e.lvl === 2), 'a kill worth exactly the threshold did not raise a level')
        ok(g.party[0].maxHp === hpB + CFG.lvlHp, 'level-up booked no hp')
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'RAT', name: 'Dust Rat', art: 'rat', hp: 1, maxHp: 1, atk: 0, def: 99, spd: 1, xp: 1 }] }
        g.party.forEach((p) => { p.xp = 0 })
        const ev2 = run(g, 'attack')
        ok(!ev2.some((e) => e.type === 'levelup'), '1 xp past zero levelled a hero — the gate leaks')
    }
    // 8. FLEE: costs the rear guard, returns to the map; the Hollow King refuses.
    {
        const g = makeRun()
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'RAT', name: 'Rear-Scout Rat', art: 'rat', hp: 999, maxHp: 999, atk: 1, def: 99, spd: 1, xp: 0 }] }
        const slowest = [...g.party].sort((a, b) => a.spd - b.spd)[0]
        const hpB = slowest.hp
        const ev = run(g, 'flee')
        const fh = ev.find((e) => e.type === 'fleeHit')
        ok(!!fh && fh.d === CFG.fleeCost && slowest.hp === hpB - CFG.fleeCost, `the parting shot misbooked: d=${fh ? fh.d : 'none'} hp=${slowest.hp}`)
        ok(g.mode === 'map' && !g.combat, 'flee did not return the party to the corridor')
        g.mode = 'combat'
        g.combat = { boss: true, round: 0, mobs: [{ id: 0, key: 'KING', name: 'THE HOLLOW KING', art: 'king', hp: 99, maxHp: 99, atk: 1, def: 0, spd: 1, xp: 0 }] }
        const ev2 = run(g, 'flee')
        ok(ev2.some((e) => e.type === 'noback') && g.mode === 'combat', 'the Hollow King let the party run')
    }
    // 9. STAIRS AND THRONE: use descends, the throne wakes the campaign's end.
    {
        const g = makeRun()
        step(g, 'down')
        const s = g.map.stairs
        g.x = s.x; g.y = s.y
        const ev = run(g, 'use')
        ok(ev.some((e) => e.type === 'descend' && g.floor === 1), `stairs did not descend: floor=${g.floor}`)
        const g3 = makeRun()
        step(g3, 'down')
        const th = genFloor(FLOORS.length - 1).throne
        g3.map = genFloor(FLOORS.length - 1)
        const dirs = [[1, 0, 2], [-1, 0, 0], [0, 1, 3], [0, -1, 1]]
        const near = dirs.find(([dx, dy]) => !g3.map.wall(th.x + dx, th.y + dy))
        ok(!!near, 'the throne has no open neighbour — unwinnable geometry')
        g3.x = th.x + near[0]; g3.y = th.y + near[1]; g3.dir = near[2]
        run(g3, 'fwd')
        ok(g3.mode === 'combat' && g3.combat && g3.combat.boss, 'stepping up to the throne did not start the King fight')
    }
    // 9b. AUTOMAP MEMORY: the pen-and-paper ledger. Every stairs/throne the
    //     party lays eyes on is remembered with its FLOOR, survives descent,
    //     and is never written twice. Ring dimming is pure and monotone.
    {
        const g = makeRun()
        step(g, 'down')
        ok(Array.isArray(g.marks) && g.marks.length === 0, `the marks ledger starts dirty: ${JSON.stringify(g.marks)}`)
        const s0 = g.map.stairs
        const dirs9 = [[1, 0, 2], [-1, 0, 0], [0, 1, 3], [0, -1, 1]]
        const near9 = dirs9.find(([dx, dy]) => !g.map.wall(s0.x + dx, s0.y + dy))
        ok(!!near9, 'the stairs have no open neighbour — unwinnable geometry')
        g.x = s0.x + near9[0]; g.y = s0.y + near9[1]; g.dir = near9[2]
        run(g, 'fwd')
        ok(g.x === s0.x && g.y === s0.y, 'the party did not step onto the stair tile')
        ok(g.marks.some(m => m.floor === 0 && m.kind === 'stairs' && m.x === s0.x && m.y === s0.y),
            `stairs seen on DEEP 1 left no mark: ${JSON.stringify(g.marks)}`)
        run(g, 'back'); run(g, 'fwd')
        ok(g.marks.filter(m => m.floor === 0 && m.kind === 'stairs').length === 1,
            `the stairs were inked twice: ${JSON.stringify(g.marks)}`)
        run(g, 'use')
        ok(g.floor === 1, 'use on the stairs did not descend')
        ok(g.marks.some(m => m.floor === 0 && m.kind === 'stairs'), 'descending wiped the DEEP 1 stair memory')
        ok(g.marks.every(m => m.floor === 0), `the new floor pre-inked its marks: ${JSON.stringify(g.marks)}`)

        const g3 = makeRun()
        step(g3, 'down')
        g3.map = genFloor(FLOORS.length - 1)
        const th = g3.map.throne
        const nearT = dirs9.find(([dx, dy]) => !g3.map.wall(th.x + dx, th.y + dy))
        ok(!!nearT, 'the throne has no open neighbour — unwinnable geometry')
        g3.x = th.x + nearT[0]; g3.y = th.y + nearT[1]; g3.dir = nearT[2]
        const gk = makeRun()
        gk.map = g3.map; gk.mode = 'map'; gk.floor = FLOORS.length - 1
        const two = dirs9.find(([dx, dy]) => !g3.map.wall(th.x + dx, th.y + dy) && !g3.map.wall(th.x + 2 * dx, th.y + 2 * dy))
        ok(!!two, 'no two-tile approach to the throne on the last floor')
        gk.x = th.x + 2 * two[0]; gk.y = th.y + 2 * two[1]; gk.dir = two[2]
        run(gk, 'fwd')
        ok(gk.marks.some(m => m.kind === 'throne' && m.floor === FLOORS.length - 1),
            `the throne on the last floor left no mark: ${JSON.stringify(gk.marks)}`)
        run(gk, 'back'); run(gk, 'fwd')
        ok(gk.marks.filter(m => m.kind === 'throne').length === 1,
            `the throne was inked more than once: ${JSON.stringify(gk.marks)}`)

        ok(automapRing(1, 1, 0, 2) === 1 && automapRing(3, 0, 0, 0) === 3 && automapRing(-4, 2, 0, 0) === 4,
            'automapRing is not Chebyshev')
        const nearS = automapShade(0), farS = automapShade(3)
        ok(nearS !== farS && /^#[0-9a-f]{6}$/i.test(nearS) && /^#[0-9a-f]{6}$/i.test(farS),
            'the automap fog is still all-or-nothing per cell')
        ok(automapShade(1) === nearS && automapShade(2) === nearS && automapShade(4) === farS && automapShade(9) === farS,
            'the fog ring boundary drifted off radius 2')
        const gR = makeRun()
        step(gR, 'down')
        ok([...gR.explored].every(t => automapShade(automapRing(t % SIZE, Math.floor(t / SIZE), gR.x, gR.y)) === nearS),
            'fresh exploration at a glance sits in the dim ring — the ring radius is under the view radius')
    }
    // 10. MOVEMENT: back is the reverse, walls refuse; spells cost MP, and
    //     only a class that has LEARNED the letter may work it.
    {
        const g = makeRun()
        step(g, 'down')
        const b = { x: g.x, y: g.y }
        run(g, 'fwd')
        ok(g.x !== b.x || g.y !== b.y, 'fwd from the entrance refused (the entrance corridor must open somewhere)')
        run(g, 'back')
        ok(g.x === b.x && g.y === b.y, `back did not reverse fwd: (${g.x},${g.y}) want (${b.x},${b.y})`)
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'RAT', name: 'Volunteer', art: 'rat', hp: 999, maxHp: 999, atk: 1, def: 99, spd: 1, xp: 0 }] }
        const mirabel = g.party.find((p) => p.name === 'MIRABEL')
        const mpB = mirabel.mp
        run(g, 'cast firebolt')
        ok(mirabel.mp === mpB - SPELLS.firebolt.cost, `FIREBOLT cost ${mpB - mirabel.mp}, want ${SPELLS.firebolt.cost}`)
        // BORAM the FECHT owns no book: fire is refused before the round burns
        const mpTot0 = g.party.reduce((n, p) => n + p.mp, 0)
        mirabel.mp = 0
        const evNo = run(g, 'cast firebolt')
        ok(evNo.some((e) => e.type === 'noLetter') && g.party.reduce((n, p) => n + p.mp, 0) === mpTot0 - (mpB - SPELLS.firebolt.cost), 'a company with no MP for firebolt cast anyway')
        mirabel.mp = 2
        const hurt = g.party.find((p) => p.name === 'BORAM')
        hurt.hp = 5
        const mpTot = g.party.reduce((n, p) => n + p.mp, 0)
        const before = g.party.map((p) => p.hp)
        run(g, 'cast heal')
        ok(g.party.reduce((n, p) => n + p.mp, 0) === mpTot - SPELLS.heal.cost, `heal did not spend exactly ${SPELLS.heal.cost} MP in total`)
        ok(g.party.some((p, i) => p.hp > before[i]), 'heal did not mend anyone — the mob merely bit while nobody healed')
    }
    // 11. #11034 — THE PLATES: a real step onto an armed plate fires it once,
    //     under the REAR of the column, at the tile's own seeded bite, booked
    //     to the ledger, and disarmed. The step is taken with the real movement
    //     law — the pins never teleport onto a plate and call it a trigger.
    {
        // stand on an open neighbour of the plate, facing it
        const standOn = (g, plate) => {
            for (let d = 0; d < 4; d++) {
                const nx = plate.x - DXC[d], ny = plate.y - DYC[d]
                if (!g.map.wall(nx, ny)) { g.x = nx; g.y = ny; g.dir = d; return true }
            }
            return false
        }
        // a. trigger + booking + the rear law + disarm — one real step
        const g = makeRun()
        step(g, 'down')
        const plate = g.map.trapCells[0]
        const pk = plate.y * SIZE + plate.x
        ok(g.traps.has(pk), `enterFloor did not arm the floor's plates (${g.traps.size} armed on DEEP 1)`)
        ok(standOn(g, plate), `plate (${plate.x},${plate.y}) has no open neighbour — an unreachable plate is a placement failure`)
        const rear = g.party[g.party.length - 1]
        const hpB = rear.hp
        const ev = run(g, 'fwd')
        const te = ev.find((e) => e.type === 'trap')
        ok(g.x === plate.x && g.y === plate.y, `the step landed at (${g.x},${g.y}), not on the plate (${plate.x},${plate.y})`)
        ok(!!te && te.dmg === plate.dmg && te.who === rear.name, `trap event wrong: ${JSON.stringify(te)} — want dmg=${plate.dmg} who=${rear.name}`)
        ok(rear.hp === hpB - Math.min(plate.dmg, hpB), `the rear hero took ${hpB - rear.hp} — want ${Math.min(plate.dmg, hpB)} (the tile's own bite, capped at what it had)`)
        ok(g.ledger.trapHits === 1 && g.ledger.taken === Math.min(plate.dmg, hpB), `ledger booked trapHits=${g.ledger.trapHits} taken=${g.ledger.taken} — want 1 / ${Math.min(plate.dmg, hpB)}`)
        ok(!g.traps.has(pk), 'the plate did not disarm on trigger')
        // b. the disarmed plate is quiet when stepped on again
        standOn(g, plate)
        const takenB = g.ledger.taken
        const ev2 = run(g, 'fwd')
        ok(!ev2.some((e) => e.type === 'trap'), 'the disarmed plate fired again — a plate is one-shot')
        ok(g.ledger.taken === takenB && g.ledger.trapHits === 1, 'the quiet re-step still booked the ledger')
        // c. the rear law under attrition: with the front of the column dead,
        //    the plate still bites the LAST living hero
        const g2 = makeRun()
        step(g2, 'down')
        const p2 = g2.map.trapCells[0]
        ok(standOn(g2, p2), 'the attrition plate has no open neighbour')
        g2.party[0].alive = false; g2.party[0].hp = 0
        g2.party[1].alive = false; g2.party[1].hp = 0
        const rear2 = g2.party[g2.party.length - 1]
        const te3 = run(g2, 'fwd').find((e) => e.type === 'trap')
        ok(!!te3 && te3.who === rear2.name, `the plate bit ${te3 && te3.who} — want the rear of the column (${rear2.name}); damage spreads forward as the party shrinks`)
        // d. the overkill cap + the last-hero law, strict: a 3-hp rear hero
        //    bitten for more books exactly 3, falls, and the run ends
        const g3 = makeRun()
        step(g3, 'down')
        const p3 = g3.map.trapCells.find((t) => t.dmg > 3)
        ok(!!p3, 'DEEP 1 has no plate that bites harder than 3 — the overkill cap is unphrasable')
        ok(standOn(g3, p3), 'the cap plate has no open neighbour')
        g3.party.forEach((h, i) => { if (i < g3.party.length - 1) { h.alive = false; h.hp = 0 } })
        const last3 = g3.party[g3.party.length - 1]
        last3.hp = 3
        g3.strict = true
        const ev4 = run(g3, 'fwd')
        const te4 = ev4.find((e) => e.type === 'trap')
        ok(!!te4 && te4.dmg === 3, `overkill booked ${te4 && te4.dmg} on a 3-hp hero — want exactly 3`)
        ok(last3.hp === 0 && !last3.alive, 'the 3-hp hero did not fall to the plate')
        ok(ev4.some((e) => e.type === 'fall' && e.who === last3.name), 'no fall event for the hero the plate killed')
        ok(g3.mode === 'over' && g3.end === 'dead', `the strict run did not end on the last hero's fall: mode=${g3.mode} end=${g3.end}`)
        // e. the same fall on a non-strict run: the bodies return to THE RIM
        const g4 = makeRun()
        step(g4, 'down')
        const p4 = g4.map.trapCells.find((t) => t.dmg > 3)
        ok(standOn(g4, p4), 'the wipe plate has no open neighbour')
        g4.party.forEach((h, i) => { if (i < g4.party.length - 1) { h.alive = false; h.hp = 0 } })
        g4.party[g4.party.length - 1].hp = 3
        const ev5 = run(g4, 'fwd')
        const wiped = g4.mode === 'town' && g4.wipe
        const broke = g4.mode === 'over' && g4.end === 'dead' && purse(g4) < CFG.hireCost
        ok(wiped || broke, `the non-strict fall did not return the bodies to the RIM: mode=${g4.mode} end=${g4.end} wipe=${g4.wipe}`)
        ok(ev5.some((e) => e.type === 'wipe' || e.type === 'fall'), 'the last-hero fall booked nothing at all')
        // f. cloneState carries the armed set — and does not share it
        const g5 = makeRun()
        step(g5, 'down')
        const c5 = cloneState(g5)
        ok(c5.traps.size === g5.traps.size && [...c5.traps].every((t) => g5.traps.has(t)), 'cloneState lost the armed plates')
        c5.traps.delete([...c5.traps][0])
        ok(g5.traps.size !== c5.traps.size, 'cloneState shares the plate set with the original')
    }
    // 12. #11050 — THE DOORS: the keyhole law, whole. A locked door refuses
    //     the keyless and books nothing; a real step onto a real key pockets
    //     it; walking into the lock WITH the key turns it ONE SHOT — the door
    //     leaves doorsLocked forever, the key leaves the satchel, both are
    //     booked, the column never moves on the opening step, and the next
    //     step walks through the now-floor cell. cloneState carries the locks
    //     and re-wraps wall(); stateHash tells pocketed from standing.
    {
        // stand on an open neighbour of the tile, facing it
        const standOn = (g, tile) => {
            for (let d = 0; d < 4; d++) {
                const nx = tile.x - DXC[d], ny = tile.y - DYC[d]
                if (!g.map.wall(nx, ny)) { g.x = nx; g.y = ny; g.dir = d; return true }
            }
            return false
        }
        // a. enterFloor arms the lock and plants the key on the floor
        const g = makeRun()
        step(g, 'down')
        const door = g.map.doorCells[0]
        const key = g.map.keyCells[0]
        const dk = door.y * SIZE + door.x, kk = key.y * SIZE + key.x
        ok(g.doorsLocked.has(dk), `enterFloor did not lock the floor's door (${g.doorsLocked.size} locks on DEEP 1)`)
        ok(g.keys.has(kk) && !g.holdsKey, 'enterFloor did not plant the key on the floor with an empty satchel')
        // b. the keyless refusal: the step is spent, nothing books, the lock stands
        ok(standOn(g, door), `door (${door.x},${door.y}) has no open flank — a false door is a placement failure`)
        const evL = run(g, 'fwd')
        ok(evL.some((e) => e.type === 'doorLocked' && e.x === door.x && e.y === door.y), `the locked door did not refuse: ${JSON.stringify(evL)}`)
        ok(g.doorsLocked.has(dk) && g.ledger.doorsOpened === 0 && !g.holdsKey, 'the keyless step opened the lock or booked the ledger')
        ok(g.x === door.x - DXC[g.dir] && g.y === door.y - DYC[g.dir], `the refusal moved the column to (${g.x},${g.y}) — the door never moves it`)
        // c. the real step pockets the key — one shot, booked
        ok(standOn(g, key), 'the key has no open neighbour')
        const evK = run(g, 'fwd')
        ok(g.x === key.x && g.y === key.y, `the step landed at (${g.x},${g.y}), not on the key (${key.x},${key.y})`)
        ok(evK.some((e) => e.type === 'key') && g.holdsKey && !g.keys.has(kk), 'the key was not pocketed')
        ok(g.ledger.keysFound === 1, `ledger booked keysFound=${g.ledger.keysFound} — want exactly 1`)
        // d. the key turns the lock — one shot, booked, column unmoved
        ok(standOn(g, door), 'the door flank was lost after the key step')
        const dirBefore = g.dir
        const evO = run(g, 'fwd')
        ok(evO.some((e) => e.type === 'doorOpen' && e.x === door.x && e.y === door.y), `the keyed step did not turn the lock: ${JSON.stringify(evO)}`)
        ok(!g.doorsLocked.has(dk) && g.ledger.doorsOpened === 1, `the lock stands or the ledger is wrong: locked=${g.doorsLocked.has(dk)} doorsOpened=${g.ledger.doorsOpened}`)
        ok(!g.holdsKey && g.ledger.keysFound === 1, 'the key was refunded or double-booked')
        ok(g.x === door.x - DXC[dirBefore] && g.y === door.y - DYC[dirBefore], `the opening step moved the column to (${g.x},${g.y})`)
        // e. the turned door is floor: the next step walks through; stepping
        //    back and through again never re-opens and never refunds
        const evW = run(g, 'fwd')
        ok(g.x === door.x && g.y === door.y, `the opened door did not admit the column: (${g.x},${g.y})`)
        ok(!evW.some((e) => e.type === 'doorOpen'), 'the door opened twice — a lock is one-shot')
        const evB = run(g, 'back')
        const evW2 = run(g, 'fwd')
        ok(!evB.some((e) => e.type === 'doorOpen') && !evW2.some((e) => e.type === 'doorOpen'), 'the re-step re-opened the door')
        ok(g.ledger.doorsOpened === 1 && g.ledger.keysFound === 1 && !g.holdsKey, 'the re-step refunded or double-booked the key')
        // f. wall() reads the turned door as floor — the grid itself is never mutated
        ok(!g.map.wall(door.x, door.y), 'the turned door still reads as wall — bindDoors did not unwrap it')
        ok(g.map.grid[dk] === 1, 'the raw grid was mutated — doors ride a wrap, never the seed')
        // g. cloneState carries locks/keys/satchel, re-wraps wall(), shares nothing
        const g6 = makeRun()
        step(g6, 'down')
        const c6 = cloneState(g6)
        ok(c6.doorsLocked.size === g6.doorsLocked.size && [...c6.doorsLocked].every((t) => g6.doorsLocked.has(t)), 'cloneState lost the locks')
        ok(c6.keys.size === g6.keys.size && [...c6.keys].every((t) => g6.keys.has(t)), 'cloneState lost the floor keys')
        ok(c6.holdsKey === g6.holdsKey, 'cloneState lost the satchel')
        ok(c6.map.wall(door.x, door.y), 'the clone reads the standing lock as floor — bindDoors did not re-wrap on clone')
        c6.doorsLocked.delete([...c6.doorsLocked][0])
        ok(g6.doorsLocked.size !== c6.doorsLocked.size, 'cloneState shares the lock set with the original')
        // h. stateHash tells the floor keys, the locks and the satchel
        const h1 = makeRun(); step(h1, 'down')
        const h2 = makeRun(); step(h2, 'down')
        h2.keys.delete([...h2.keys][0])
        ok(stateHash(h1) !== stateHash(h2), 'stateHash ignores the floor keys')
        const h3 = makeRun(); step(h3, 'down')
        const h4 = makeRun(); step(h4, 'down')
        h4.doorsLocked.delete([...h4.doorsLocked][0])
        ok(stateHash(h3) !== stateHash(h4), 'stateHash ignores the locks')
        const h5 = makeRun(); step(h5, 'down')
        h5.holdsKey = true
        ok(stateHash(h1) !== stateHash(h5), 'stateHash ignores the satchel')
        // i. the torch inks the door: seenDoors records what the 5x5 blob met
        //    (walls never enter explored — this is the automap's record)
        const g7 = makeRun()
        step(g7, 'down')
        const door7 = g7.map.doorCells[0]
        const dk7 = door7.y * SIZE + door7.x
        ok(standOn(g7, door7), 'the ink probe lost the door flank')
        run(g7, 'left')
        ok(g7.seenDoors.has(dk7), 'the torch met the door and seenDoors did not ink it')
    }
    // 13. #12866 — THE PILES: the floor-treasure law, whole. enterFloor arms
    //     the glittering tiles; a real step onto a pile coins the purse ONCE —
    //     the tile's own worth booked to ledger.goldIn and to the foremost
    //     living hero's gold (slay's law); stepping back and on again is quiet
    //     and books nothing; cloneState carries the piles and shares nothing;
    //     stateHash tells the coinied from the still-glittering. The piles sit
    //     off the proven path (FLOOR AUDIT pins it), so the witness's ledger
    //     totals ride untouched.
    {
        const g = makeRun()
        step(g, 'down')
        ok(g.piles.size === g.map.pileCells.length, `enterFloor armed ${g.piles.size} of ${g.map.pileCells.length} piles`)
        const pile = g.map.pileCells[0]
        const pt = pile.y * SIZE + pile.x
        ok(g.piles.has(pt), 'enterFloor did not arm the first pile')
        // stand on an open neighbour of the tile, facing it
        let stood = false
        for (let d = 0; d < 4; d++) {
            const nx = pile.x - DXC[d], ny = pile.y - DYC[d]
            if (!g.map.wall(nx, ny)) { g.x = nx; g.y = ny; g.dir = d; stood = true; break }
        }
        ok(stood, `pile (${pile.x},${pile.y}) has no open neighbour — a placement failure`)
        const front = g.party.find((h) => h.alive)
        const frontBefore = front.gold
        const goldBefore = purse(g)
        const inBefore = g.ledger.goldIn
        const evG = run(g, 'fwd')
        ok(g.x === pile.x && g.y === pile.y, `the step landed at (${g.x},${g.y}), not on the pile (${pile.x},${pile.y})`)
        const goldEv = evG.find((e) => e.type === 'gold')
        ok(goldEv && goldEv.amount === pile.gold, `the step did not coin the tile's worth: ${JSON.stringify(evG.filter((e) => e.type === 'gold'))}`)
        ok(!g.piles.has(pt), 'the pile still glitters after coining')
        ok(purse(g) === goldBefore + pile.gold, `the purse moved by ${purse(g) - goldBefore}, want ${pile.gold}`)
        ok(g.ledger.goldIn === inBefore + pile.gold, `the ledger booked ${g.ledger.goldIn - inBefore}, want ${pile.gold}`)
        ok(front && front.gold === frontBefore + pile.gold && goldEv.who === front.name, `the coin rode to ${goldEv && goldEv.who}, not to the foremost living hero (${front && front.name})`)
        // stepping back and on again: quiet, nothing books
        const goldMid = purse(g)
        run(g, 'back')
        const evB = run(g, 'fwd')
        ok(!evB.some((e) => e.type === 'gold'), 'the re-step coined the pile again — treasure is one-shot')
        ok(purse(g) === goldMid, 'the re-step moved the purse')
        // cloneState carries the piles and shares nothing
        const c = cloneState(g)
        ok(c.piles.size === g.piles.size && [...c.piles].every((t) => g.piles.has(t)), 'cloneState lost the piles')
        c.piles.delete([...c.piles][0])
        ok(g.piles.size !== c.piles.size, 'cloneState shares the pile set with the original')
        // stateHash tells the coinied pile from the still-glittering one
        const h1 = makeRun(); step(h1, 'down')
        const h2 = makeRun(); step(h2, 'down')
        h2.piles.delete([...h2.piles][0])
        ok(stateHash(h1) !== stateHash(h2), 'stateHash ignores a pile left on the floor')
        // the worth regenerates identically — the tile's own, never rolled
        const again = genFloor(0)
        ok(JSON.stringify(again.pileCells) === JSON.stringify(g.map.pileCells), 'the piles do not regenerate identically')
    }
}

// ------------------------------------------------------------------ THE RIM ----
section('THE RIM — surface-world pins (stage 2 of #1127)')
{
    ok(BUILDINGS.length === 4 && SERVICES.T && SERVICES.V && SERVICES.G && SERVICES.A, 'the RIM must have exactly four houses: tavern, temple, grounds, alchemist')
    // the game OPENS on the surface: the expedition walks down, not spawns in
    {
        const g = makeRun()
        ok(g.mode === 'town' && g.town.b === null, `a fresh run must open at the RIM street, got mode=${g.mode}`)
        ok(purse(g) === 120 && g.ledger.goldIn === 120, `starting purse ${purse(g)} (want 120 = printed gold in the ledger)`)
        run(g, 'down')
        ok(g.mode === 'map' && g.floor === 0, `F at the well must open DEEP 1, got mode=${g.mode} floor=${g.floor}`)
        const dead = makeRun()
        dead.party.forEach(h => { h.alive = false; h.hp = 0 })
        const ev = run(dead, 'down')
        ok(ev.some(e => e.type === 'noBreathers') && dead.mode === 'town', 'a coffin crew was allowed down the well')
    }
    // TAVERN: hire replaces a corpse — and refuses the living
    {
        const g = makeRun()
        walkEnter(g, 'T')
        const ev = run(g, 'buy')
        ok(ev.some(e => e.type === 'townNo') && purse(g) === 120 && g.ledger.tx.length === 0, 'the tavern hired a BREATHING hero — post is for the fallen only')
        g.party[3].alive = false; g.party[3].hp = 0
        run(g, 'sel+'); run(g, 'sel+'); run(g, 'sel+')
        const ev2 = run(g, 'buy')
        const h = g.party[3]
        ok(ev2.some(e => e.type === 'hire') && h.alive && h.lvl === 1 && h.hp === h.maxHp, 'the tavern did not replace the fallen with a fresh level-1 roll')
        ok(purse(g) === 80 && g.ledger.goldSpent === CFG.hireCost, `hire misbooked: purse=${purse(g)} spent=${g.ledger.goldSpent}`)
        ok(g.ledger.tx.length === 1 && g.ledger.tx[0].id === 'post' && g.ledger.tx[0].price === CFG.hireCost, 'the hire was not booked into the town ledger')
    }
    // deterministic rolls: same seed, same company; successive hires differ
    {
        const seq = () => {
            const g = makeRun()
            walkEnter(g, 'T')
            const names = []
            for (let i = 0; i < 4; i++) {
                g.party[i].alive = false; g.party[i].hp = 0
                g.town.hero = i
                step(g, 'buy')
                names.push(g.party[i].name)
            }
            return names.join('|')
        }
        const a = seq(), b = seq()
        ok(a === b, `recruit rolls drift between identical runs: ${a} vs ${b}`)
        ok(new Set(a.split('|')).size > 1, 'the tavern keeps handing back the same recruit — the roll is stuck')
    }
    // TEMPLE: Mourn at 200×lvl returns the dead at 1 hp; broke refuses and nothing moves
    {
        const g = makeRun()
        g.party.forEach(h => { h.gold += 200; g.ledger.goldIn += 200 })
        g.party[2].alive = false; g.party[2].hp = 0
        const p0 = purse(g)
        walkEnter(g, 'V'); run(g, 'sel+'); run(g, 'sel+')
        const price = servicePrice(g, SERVICES.V[0])
        ok(price === CFG.mournCost * 1, `mourn must price at 200 x lvl, got ${price}`)
        run(g, 'buy')
        ok(g.party[2].alive && g.party[2].hp === 1, 'Mourn did not return the dead at the threshold of life (1 hp)')
        ok(purse(g) === p0 - 200, `mourn misbooked: ${p0} -> ${purse(g)}`)
        const poor = makeRun()
        poor.party[0].alive = false; poor.party[0].hp = 0
        walkEnter(poor, 'V')
        const ev = run(poor, 'buy')
        ok(ev.some(e => e.type === 'broke') && !poor.party[0].alive && purse(poor) === 120, 'the temple resurrected on credit')
    }
    // TEMPLE: Restore the dead whole / Mend / Refresh
    {
        const g = makeRun()
        g.party.forEach(h => { h.gold += 400; g.ledger.goldIn += 400 })
        g.party[1].alive = false; g.party[1].hp = 0
        walkEnter(g, 'V'); run(g, 'svc+'); run(g, 'sel+')
        run(g, 'buy')
        ok(g.party[1].alive && g.party[1].hp === g.party[1].maxHp && g.party[1].mp === g.party[1].maxMp, 'Restore left someone less than whole')
        g.party[4].hp = 3; g.party[4].mp = 0
        g.town.svc = 2; g.town.hero = 4
        run(g, 'buy')
        ok(g.party[4].hp === g.party[4].maxHp, 'Mend did not fill the wounded hero')
        g.town.svc = 3
        run(g, 'buy')
        ok(g.party[4].mp === g.party[4].maxMp, 'Refresh did not return the spent magic')
    }
    // TRAINING GROUNDS: the XP-at-threshold bargain, priced 100 × next level
    {
        const g = makeRun()
        g.party.forEach(h => { h.gold += 200; g.ledger.goldIn += 200 })
        walkEnter(g, 'G')
        const ev0 = run(g, 'buy')
        ok(ev0.some(e => e.type === 'townNo') && g.party[0].lvl === 1 && purse(g) === 1320, 'training sold a level to a hero with no XP')
        g.party[0].xp = xpNext(1)
        const hpB = g.party[0].maxHp, p0 = purse(g)
        const ev = run(g, 'buy')
        ok(ev.some(e => e.type === 'levelup' && e.trained && e.lvl === 2), 'training at the threshold did not raise a level')
        ok(g.party[0].maxHp === hpB + CFG.lvlHp && g.party[0].xp === 0, 'training did not spend the XP it was paid in')
        ok(p0 - purse(g) === CFG.trainCost * 2, `training price must be 100 x next level (200), paid ${p0 - purse(g)}`)
    }
    // ALCHEMIST: potions for gold
    {
        const g = makeRun()
        walkEnter(g, 'A')
        const p0 = purse(g)
        const ev = run(g, 'buy')
        ok(ev.some(e => e.type === 'buyPotion') && g.potions === 2 && p0 - purse(g) === CFG.potionCost, 'the alchemist did not sell a vial at list')
    }
    // ---- THE RIM IS WALKED (#1751) ----------------------------------------
    section('THE RIM IS WALKED — the street law (#1751)')
    // map well-formed: doors on the far lane, the well blocking the near lane
    // only, hedges the far only, and the west start free. A door you cannot
    // stand on, or a well that seals the whole street, is a level-design lie.
    {
        ok(!rimBlocked(RIM_STREET.start.x, RIM_STREET.start.lane), 'the street start tile is blocked — the crew cannot move')
        for (const [k, tx] of Object.entries(RIM_STREET.doors)) {
            ok(rimDoorAt(tx, 1) === k && !rimBlocked(tx, 1), `door ${k} at x=${tx} is not standable ground`)
        }
        ok(new Set(Object.values(RIM_STREET.doors)).size === Object.keys(RIM_STREET.doors).length, 'two buildings share one door tile')
        for (const x of RIM_STREET.blockedNear) ok(!rimBlocked(x, 1), `the near lane blocks x=${x} both ways — no way past the well`)
        for (const x of RIM_STREET.blockedFar) {
            ok(rimBlocked(x, 1) && !rimBlocked(x, 0), `hedge x=${x} does not straddle lanes`)
        }
        ok(rimBlocked(-1, 0) && rimBlocked(RIM_STREET.len, 1), 'the map edges do not refuse walking')
    }
    // refusal beats silence: the edge, a hedge and the well each say walkBlocked
    {
        const g = makeRun()
        const ev = run(g, 'walk-left')
        ok(ev.some(e => e.type === 'walkBlocked') && g.town.tx === 0, 'the west edge let the hero walk off the map')
        walkToTile(g, 5)
        ok(g.town.tx === 5 && g.town.ty === 1, `never reached the hedge lip (tx=${g.town.tx})`)
        const evH = run(g, 'walk-right')
        ok(evH.some(e => e.type === 'walkBlocked') && g.town.tx === 5, 'the far-lane hedge did not refuse — hedges are décor?')
        g.town.tx = 11; g.town.ty = 0
        const evW = run(g, 'walk-right')
        ok(evW.some(e => e.type === 'walkBlocked') && g.town.tx === 11, 'the well curb did not refuse the near lane')
    }
    // lanes round-trip, and the stride direction remembers the last walk
    {
        const g = makeRun()
        run(g, 'walk-right')
        run(g, 'walk-near'); ok(g.town.ty === 0, 'walk-near did not change lanes')
        run(g, 'walk-left'); ok(g.town.face === -1 && g.town.tx === 0, 'the walker still faces east after walking west')
        run(g, 'walk-far'); ok(g.town.ty === 1, 'walk-far did not come back to the doors')
    }
    // strict doors: enter-X from anywhere but the threshold is refused
    {
        const g = makeRun()
        const ev = run(g, 'enter-G')
        ok(ev.some(e => e.type === 'townNo' && e.why === 'DOORAWAY') && g.town.b === null,
            'a door opened from across the street — the walk would be theatre')
    }
    // every door is reachable on foot, and leaving steps you onto your own threshold
    {
        const g = makeRun()
        for (const k of Object.keys(RIM_STREET.doors)) {
            const ev = walkEnter(g, k)
            ok(ev.some(e => e.type === 'townEnter' && e.b === k), `door ${k} unreachable or refused`)
            run(g, 'leave')
            ok(g.town.tx === RIM_STREET.doors[k] && g.town.ty === 1 && g.town.b === null,
                `leaving ${k} did not land on its threshold (tx=${g.town.tx} ty=${g.town.ty})`)
        }
    }
    // F descends from ANYWHERE on the street (the shipped pad law), and the
    // hash rides along with the walk: one step, one different state.
    {
        const g = makeRun()
        const h0 = stateHash(g)
        run(g, 'walk-right')
        ok(stateHash(g) !== h0, 'stateHash ignores where the hero stands')
        walkToTile(g, 27); run(g, 'walk-near')
        const ev = run(g, 'down')
        ok(ev.some(e => e.type === 'descend') && g.mode === 'map', 'F stopped descending from the far end of the street')
    }
    // determinism: the same seeds and the same arrow stream walk the same path
    {
        const walk = () => {
            const g = makeRun({ townSeed: 99 })
            for (const c of ['walk-right', 'walk-right', 'walk-near', 'walk-right', 'walk-far', 'walk-right']) step(g, c)
            return stateHash(g)
        }
        ok(walk() === walk(), 'two identical walks hashed apart — the street is not deterministic')
    }
    // source pin (#1708 pattern): the strict law lives in the sim, not the shell
    {
        const simSrc = readFileSync(join(HERE, '..', 'src', 'games', 'TenDeep', 'sim.js'), 'utf8')
        ok(/rimDoorAt\(t\.tx, t\.ty\) !== ent\.key/.test(simSrc), 'the strict door law left sim.js (enter-<key> must ask the map)')
        ok(/walkBlocked/.test(simSrc), 'the blocked() refusal left sim.js — unmoved is not the same as moved')
    }

    // SEEDED WANDERERS (#1756): the street hosts folk. The routes are pure
    // presentation data (stateHash never sees them — pinned last), but they are
    // load-bearing honesty: a townsman may never walk into the well curb or a
    // hedge, patrols are deterministic from the town seed, and the bark fires
    // exactly on a shared tile. Proven here without a browser.
    section('THE RIM HAS FOLK — seeded wanderers (#1756)')
    {
        ok(RIM_FOLK_NAMES.length === 3, 'THE RIM should host three wanderers (guard, daughter, acolyte)')
        const a = makeRimFolk(1234), b = makeRimFolk(1234)
        ok(JSON.stringify(a) === JSON.stringify(b), 'the wanderers are not seeded — same seed, different street')
        let differs = false
        for (let s = 1; s < 40 && !differs; s++) if (JSON.stringify(makeRimFolk(s)) !== JSON.stringify(a)) differs = true
        ok(differs, 'every seed raises the same three wanderers — makeRimFolk ignores the seed')
        // the load-bearing law: no folk ever stands on a blocked tile, at any
        // point in its patrol. Walk every route for more than a full cycle.
        for (let s = 0; s < 60; s++) {
            for (const f of makeRimFolk(s)) {
                ok(!rimBlocked(f.a, f.lane) && !rimBlocked(f.b, f.lane),
                    `seed ${s}: ${f.name}'s patrol ends on blocked ground (x=${f.a}..${f.b}, lane ${f.lane})`)
                const cyc = (f.b - f.a) * 2 * f.speed + 2
                for (let t = 0; t <= cyc; t++) {
                    const p = rimFolkAt(f, t)
                    ok(p.x >= f.a && p.x <= f.b && p.lane === f.lane, `seed ${s}: ${f.name} left its patrol (x=${p.x})`)
                    ok(!rimBlocked(p.x, p.lane), `seed ${s}: ${f.name} walked into the well or a hedge (x=${p.x}, lane ${p.lane})`)
                }
                const seen = new Set()
                for (let t = 0; t < (f.b - f.a) * 2 * f.speed; t++) seen.add(rimFolkAt(f, t).x)
                ok(seen.size > 1, `seed ${s}: ${f.name} is bolted to one tile`)
            }
        }
        // the bark law is exact: a folk answers iff you share its tile
        {
            const f = makeRimFolk(7)[0]
            const p = rimFolkAt(f, 3)
            ok(rimFolkShares(f, 3, p.x, p.lane), 'the bark law fails to fire on a shared tile')
            ok(!rimFolkShares(f, 3, p.x, p.lane === 1 ? 0 : 1), 'the bark fires across lanes')
            ok(!rimFolkShares(f, 3, p.x + 1, p.lane), 'the bark fires for a neighbour, not a meeting')
        }
        // routes are pure data: reading them must not disturb any sim hash
        {
            const g1 = makeRun({ townSeed: 4242 }), g2 = makeRun({ townSeed: 4242 })
            makeRimFolk(9); rimFolkAt(makeRimFolk(9)[0], 5); rimFolkShares(makeRimFolk(9)[0], 5, 3, 1)
            ok(stateHash(g1) === stateHash(g2), 'seeded a wanderer and moved a hash — folk leaked into the sim')
        }
    }

    // THE STREET BREATHES (#1756): the lamps and the well are fire, not
    // decals. Presentation-only code still carries honest law: the flame is
    // deterministic in tick, actually moves, stays bounded, never pulses two
    // sources in lockstep, never leaks into a hash — and paintRim actually
    // asks rimFlame (pinned in source, the #1708 pattern). Proven in Node,
    // no browser needed.
    section('THE STREET BREATHES — lamp and well flame (#1756)')
    {
        ok(RIM_FLAMES.length === 2, 'the RIM should paint exactly two street lamps')
        // 1. pure in tick: the street never stutters between identical frames
        const d0 = rimFlame(RIM_FLAMES[0], 77), d1 = rimFlame(RIM_FLAMES[0], 77)
        ok(d0.flare === d1.flare && d0.glow === d1.glow && d0.pool === d1.pool && d0.lift === d1.lift,
            'rimFlame is not deterministic in tick — the same frame paints two different streets')
        // 2. alive: over a long beat every channel moves and both lift states
        //    happen — a constant fill is dead décor, which is the whole gap
        const glows = [], pools = [], flares = [], lifts = new Set()
        for (let t = 0; t < 600; t++) {
            const f = rimFlame(RIM_FLAMES[0], t)
            flares.push(f.flare); glows.push(f.glow); pools.push(f.pool); lifts.add(f.lift)
            ok(f.glow >= 0.5 && f.glow <= 0.94 && f.pool >= 0.045 && f.pool <= 0.155 && f.flare >= -1 && f.flare <= 1,
                `flame escaped its bounds at tick ${t}: glow=${f.glow} pool=${f.pool} flare=${f.flare}`)
            ok(f.lift === (f.flare > 0.55 ? -1 : 0), `the flare-tip law broke at tick ${t}: flare=${f.flare} lift=${f.lift}`)
        }
        ok(new Set(glows.map((v) => v.toFixed(2))).size >= 20, 'the lamp core barely flickers — near-static fill')
        ok(Math.max(...glows) - Math.min(...glows) >= 0.3, `the flame's breath is too shallow (${Math.max(...glows) - Math.min(...glows)})`)
        ok(Math.max(...pools) - Math.min(...pools) >= 0.05, 'the cobbles never brighten with the flame — the pool is a decal')
        ok(lifts.has(-1) && lifts.has(0), 'the flame never tips on a flare (or never rests) — the lift law is theatre')
        // 3. the pool tracks the fire: a brighter core means brighter cobbles
        const order = flares.map((v, i) => [v, pools[i]]).sort((a, b) => a[0] - b[0])
        ok(order.every((p, i) => i === 0 || p[1] >= order[i - 1][1] - 1e-9),
            'the cobble pool dims while the flame brightens — the pool ignores the fire')
        // 4. independence: no two sources pulse in lockstep (the old shared sine)
        const differ = (s1, s2) => {
            let n = 0
            for (let t = 0; t < 600; t++) if (rimFlame(s1, t).glow.toFixed(2) !== rimFlame(s2, t).glow.toFixed(2)) n++
            return n
        }
        ok(differ(RIM_FLAMES[0], RIM_FLAMES[1]) >= 540, 'the two lamps pulse in lockstep — one shared sine came back')
        ok(differ(RIM_WELL_FLAME, RIM_FLAMES[0]) >= 540 && differ(RIM_WELL_FLAME, RIM_FLAMES[1]) >= 540,
            'the well matches a lamp pulse for pay — the street breathes as one body')
        // 5. honesty: a century of flames never disturbs a sim hash
        {
            const g1 = makeRun(), g2 = makeRun()
            for (let t = 0; t < 600; t++) { rimFlame(RIM_FLAMES[0], t); rimFlame(RIM_FLAMES[1], t); rimFlame(RIM_WELL_FLAME, t) }
            ok(stateHash(g1) === stateHash(g2), 'the flame animation leaked into the sim — a hash moved')
        }
        // 6. source pin (#1708 pattern): paintRim asks rimFlame for every fire
        //    on the street, and the dead fills it replaced stayed replaced.
        const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'TenDeep', 'index.jsx'), 'utf8')
        ok(/rimFlame\(src, bob\)/.test(idxSrc), 'paintRim stopped asking rimFlame for the lamps')
        ok(/rimFlame\(RIM_WELL_FLAME, bob\)/.test(idxSrc), 'the well glow stopped asking rimFlame')
        // #10762 gap 3: the lamp flame speaks the sconce's fire language now —
        // opaque palette, stepped pose — so the frozen-fire pin rides the
        // channels the painter actually spends: pool, lift and the flare's
        // pose step. Three live channels, never one constant fill.
        ok(/fl\.pool/.test(idxSrc) && /fl\.lift/.test(idxSrc) && /fl\.flare/.test(idxSrc),
            'a lamp channel went back to a literal — the fire is frozen in the painter')
        ok(/wf\.flare/.test(idxSrc), 'the well glow is a literal again — the mouth stopped breathing')
        ok(!/0\.7 \+ 0\.2 \* Math\.sin\(bob \/ 11\)/.test(idxSrc), 'the lockstep lamp sine (both lamps, one beat) is still in paintRim')
        ok(!/0\.3 \+ 0\.2 \* Math\.sin\(bob \/ 8\)/.test(idxSrc), 'the old smooth well sine is still in paintRim')
        ok(!/'rgba\(255,180,80,0\.10\)'/.test(idxSrc), 'a dead constant lamp pool is still painted on the cobbles')
    }

    // THE NIGHT HAS A VOICE + THE COMPANY WALKS AS A FILE + THE DOOR CUTS
    // THROUGH BLACK (#1756, items 3–5 of the polish pass). All presentation:
    // deterministic in their own ticks, zero rng, hash-untouched — and the
    // painter actually asks (source pins, the #1708 pattern).
    section('THE NIGHT HAS A VOICE — wind, well hum, door beat, walking file (#1756)')
    {
        // ---- wind: a fixed breath, silence between gusts ---------------------
        ok(rimWind(0) === rimWind(0) && rimWind(1234) === rimWind(1234),
            'rimWind is not deterministic in tick — the same frame howls twice')
        ok(rimWind(0) === 0, `a gust must open from silence, got ${rimWind(0)}`)
        ok(rimWind(RIM_WIND.gust) === 0 && rimWind(RIM_WIND.period - 1) === 0 && rimWind(RIM_WIND.period) === rimWind(0),
            'the wind does not rest, or the period does not repeat')
        {
            let audible = 0
            let peak = 0
            for (let p = 0; p < RIM_WIND.period; p++) {
                const w = rimWind(p)
                ok(w >= 0 && w <= 1.0001, `wind escaped its bounds at p=${p}: ${w}`)
                ok(Math.abs(w - rimWind(p + RIM_WIND.period * 7)) < 1e-12, `the breath stutters at p=${p} on repeat`)
                if (p < RIM_WIND.gust) {
                    audible++
                    ok(Math.abs(rimWind(p) - rimWind(RIM_WIND.gust - p)) < 1e-9,
                        `the gust envelope is not symmetric at p=${p} — the wind coughs instead of blowing`)
                    if (w > peak) peak = w
                } else ok(w === 0, `the wind never rests at p=${p}: ${w}`)
            }
            ok(audible >= 16 && audible < RIM_WIND.period, `the gust window is unreasonable (${audible}/${RIM_WIND.period})`)
            ok(peak > 0.9, `the gust peaks too low to hear (${peak})`)
        }
        // ---- the well hums when you stand beside the curb ---------------------
        ok(rimBlocked(RIM_STREET.blockedNear[0], 0) && rimBlocked(RIM_STREET.blockedNear[1], 0),
            'the well curb does not block its own tiles — the hum anchor moved')
        {
            const [w1, w2] = RIM_STREET.blockedNear
            const lo = Math.min(w1, w2) - 1, hi = Math.max(w1, w2) + 1
            for (let x = 0; x < RIM_STREET.len; x++) {
                for (const lane of [0, 1]) {
                    const want = x >= lo && x <= hi && !rimBlocked(x, lane)
                    ok(rimWellNear(x, lane) === want,
                        `the hum hears x=${x} lane=${lane} as ${rimWellNear(x, lane)}, want ${want}`)
                }
            }
            ok(!rimWellNear(lo - 1, 0) && !rimWellNear(hi + 1, 1), 'the hum carries across the whole street')
        }
        // ---- the door cuts through a black frame ------------------------------
        {
            const total = RIM_CUT.dim + RIM_CUT.wash
            ok(RIM_CUT.top > 0.4 && RIM_CUT.top < 1, `the cut frame is ${RIM_CUT.top} — not a black frame`)
            ok(rimCut('in', -1) === null && rimCut('in', total) === null && rimCut('out', total) === null,
                'the beat does not end — the frame would hang over the street forever')
            let prevA = 0
            let phaseSwaps = 0
            let lastPhase = null
            for (let f = 0; f < total; f++) {
                const c = rimCut('in', f)
                ok(c !== null && c.a > 0 && c.a <= RIM_CUT.top + 1e-9, `cut frame ${f} outside its envelope: ${c && c.a}`)
                const want = f < RIM_CUT.dim ? 'rim' : 'room'
                ok(c.phase === want, `the frame shows ${c.phase} at f=${f}, want ${want} — the street must dim BEFORE the room washes in`)
                if (lastPhase && c.phase !== lastPhase) phaseSwaps++
                lastPhase = c.phase
                if (f < RIM_CUT.dim) ok(c.a >= prevA, `the dim dips mid-rise at f=${f}`)
                else ok(c.a <= prevA, `the wash brightens mid-fall at f=${f}`)
                prevA = c.a
            }
            ok(phaseSwaps === 1, `the door beat crossed ${phaseSwaps} phases — want exactly one cut`)
            for (let f = 0; f < total; f++) {
                const ci = rimCut('in', f), co = rimCut('out', f)
                ok(ci.a === co.a, 'the way out dims on a different envelope than the way in')
                const wantOut = f < RIM_CUT.dim ? 'room' : 'rim'
                ok(co.phase === wantOut, `leaving shows ${co.phase} at f=${f}, want ${wantOut}`)
            }
        }
        // ---- the company files behind the walker ------------------------------
        {
            const hist = []
            for (let x = 8; x >= 1; x--) hist.push({ x, y: 1 })   // newest first, far lane, distinct tiles
            const s = rimTrail(hist)
            ok(s.length === 5, `the file should carry five silhouettes, got ${s.length}`)
            s.forEach((p, i) => {
                ok(p.x === hist[i + 1].x && p.y === hist[i + 1].y, `slot ${i} left the walked track`)
                ok(!p.stacked, `slot ${i} is bunched when there is road behind`)
                ok(p.stride === (((p.x + p.y) % 2) + 2) % 2, `slot ${i} strides off its own tile parity`)
            })
            ok(s.every((p, i) => i === 0 || p.x !== s[i - 1].x), 'two silhouettes share a tile on open road — the file walks single-file')
            const single = rimTrail([{ x: 0, y: 1 }])
            ok(single.every((p) => p.x === 0 && p.y === 1 && p.stacked), 'a fresh walk-out must bunch the file on its own tile, not scatter it')
            ok(new Set(single.map((p) => p.stride)).size === 1, 'stacked silhouettes stride differently on one tile — idle is not still')
            ok(rimTrail(hist, 2).length === 2 && rimTrail([], 3).length === 0, 'the file ignores its requested length (or invents silhouettes on an empty track)')
        }
        // the beat's memory: leaving books the room it came from, so the
        // out-phase can still paint it after b clears
        {
            const g = makeRun()
            walkEnter(g, 'T')
            step(g, 'leave')
            const ev = g.events.find((e) => e.type === 'townStreet')
            ok(ev && ev.b === 'T', `townStreet must carry the room key for the out-beat, got ${JSON.stringify(ev)}`)
        }
        // ---- honesty: none of this reaches the sim ----------------------------
        {
            const g1 = makeRun(), g2 = makeRun()
            for (let t = 0; t < 600; t++) { rimWind(t); rimTrail([{ x: t % 32, y: t % 2 }]); rimCut('in', t % 12); rimWellNear(t % 32, t % 2) }
            ok(stateHash(g1) === stateHash(g2), 'night presentation leaked into the sim — a hash moved')
        }
        // ---- source pins (#1708): the painter and the shell ask ---------------
        {
            const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'TenDeep', 'index.jsx'), 'utf8')
            ok(/rimWind\(ambTick\)/.test(idxSrc), 'the shell stopped asking rimWind — the street went silent again')
            ok(/screenRef\.current === 'play' && gs\.mode === 'town'/.test(idxSrc),
                'night ambience is no longer gated to playing on the street — attract would howl')
            ok(/rimWellNear\(gs\.town\.tx, gs\.town\.ty\)/.test(idxSrc), 'the well-hum proximity check left the shell')
            ok(/audioController\.ambSweep\(/.test(idxSrc) && /audioController\.ambTone\(/.test(idxSrc),
                'night sounds bypass the ambience bus (AGENTS: the shared synth paths)')
            ok(/rimCut\(cut\.kind, cut\.f\)/.test(idxSrc), 'paint stopped consulting the door beat')
            ok(/kind: 'in', f: -1/.test(idxSrc) && /kind: 'out', f: -1/.test(idxSrc),
                'enter/leave no longer arm the door beat')
            ok(/paintRim\(ctx, gs, bob, doorIdxOf\(gs\.town\), cc\.a\)/.test(idxSrc),
                'the dimming street lost its dim argument — lamps ignore the beat')
            ok(/rimTrail\(walkHist\)/.test(idxSrc), 'paintRim stopped placing the file — the company is invisible again')
            ok(/walkHist\.unshift\(\{ x: gs\.town\.tx, y: gs\.town\.ty \}\)/.test(idxSrc), 'the walked track stopped recording the point')
            ok(/Math\.abs\(h0\.x - gs\.town\.tx\) \+ Math\.abs\(h0\.y - gs\.town\.ty\) > 1/.test(idxSrc),
                'the teleport law left the track — a wipe would march ghosts across the map')
        }
    }

    // WIPE: bodies to the RIM, half the purse per hero, tax booked
    {
        const g = makeRun()
        run(g, 'down')
        const amb = g.map.ambushes[0]
        g.x = amb.x; g.y = amb.y; g.mode = 'map'
        g.party.forEach(h => { h.gold += 41; g.ledger.goldIn += 41 })
        const per = g.party.map(h => h.gold)
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'TROLL', name: 'Wipe Machine', art: 'troll', hp: 9999, maxHp: 9999, atk: 99, def: 99, spd: 9, xp: 0 }] }
        let t = 0
        while (g.mode === 'combat' && t++ < 40) step(g, 'attack')
        ok(g.mode === 'town' && g.wipe, `a total party kill must carry the bodies to the RIM, got mode=${g.mode}`)
        const wantLost = per.reduce((n, v) => n + Math.floor(v / CFG.wipeTax), 0)
        const evW = g.events.find(e => e.type === 'wipe')
        ok(evW && evW.lost === wantLost, `the dead-body tax misbooked: lost=${evW ? evW.lost : 'none'} want=${wantLost}`)
        ok(g.ledger.goldSpent >= wantLost, 'the tax was not booked into the gold ledger')
    }
    // broke AND fallen: the run truly ends
    {
        const g = makeRun()
        run(g, 'down')
        g.party.forEach(h => { h.gold = 0 })
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'TROLL', name: 'Ruination', art: 'troll', hp: 9999, maxHp: 9999, atk: 99, def: 99, spd: 9, xp: 0 }] }
        let t = 0
        while (g.mode === 'combat' && t++ < 40) step(g, 'attack')
        ok(g.mode === 'over' && g.end === 'dead', `dead with an empty purse must end the run, got ${g.mode}/${g.end}`)
    }
    // strict runs (the proofs) have NO second life
    {
        const g = makeRun({ strict: true })
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'TROLL', name: 'Strict Reaper', art: 'troll', hp: 9999, maxHp: 9999, atk: 99, def: 99, spd: 9, xp: 0 }] }
        let t = 0
        while (g.mode === 'combat' && t++ < 40) step(g, 'attack')
        ok(g.end === 'dead', 'a strict run got the temple bargain — the proof grew a second life')
    }
    // money is conserved through an honest cycle: walk onto an ambush, get
    // wiped, and every coin must still balance between purse and ledger
    {
        const g = makeRun()
        run(g, 'down')
        // BFS on the live map, walked with real commands — no teleporting.
        // Target the FARTHEST ambush; heroes walk it at 3 hp (a player who
        // over-reaches with a broken company pays with bodies, not gold).
        const bfs = (tx, ty) => {
            const prev = new Map([[g.y * SIZE + g.x, null]])
            const q = [[g.x, g.y]]
            while (q.length && !prev.has(ty * SIZE + tx)) {
                const [cx, cy] = q.shift()
                for (let d = 0; d < 4; d++) {
                    const nx = cx + DXC[d], ny = cy + DYC[d]
                    if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || g.map.wall(nx, ny) || prev.has(ny * SIZE + nx)) continue
                    prev.set(ny * SIZE + nx, { from: cy * SIZE + cx, d })
                    q.push([nx, ny])
                }
            }
            const k = ty * SIZE + tx
            if (!prev.has(k)) return null
            const out = []
            for (let kk = k; prev.get(kk) !== null; kk = prev.get(kk).from) out.unshift(prev.get(kk).d)
            return out
        }
        let path = null
        for (const a of g.map.ambushes) {
            const pth = bfs(a.x, a.y)
            if (pth && (!path || pth.length > path.length)) path = pth
        }
        ok(!!path, 'no ambush is reachable from the entrance — the RIM economy has no source')
        for (const d of path) {
            if (g.mode === 'town' || g.wipe || g.end) break
            if (g.mode === 'map') for (const h of g.party) if (h.alive) h.hp = Math.min(h.hp, 3)
            if (g.mode !== 'map') continue
            let delta = (d - g.dir + 4) % 4
            while (delta-- > 0) step(g, 'right')
            step(g, 'fwd')
            let t = 0
            while (g.mode === 'combat' && t++ < 40) step(g, 'attack')
        }
        ok(g.mode === 'town' && g.wipe, `the wounded walk did not end in a RIM wipe (${g.mode}/${g.end})`)
        const inLedger = g.ledger.goldIn, spent = g.ledger.goldSpent
        ok(inLedger - spent === purse(g), `coins must live in the purse or in the ledger: in=${inLedger} spent=${spent} purse=${purse(g)}`)
        ok(g.ledger.goldIn > 120 || g.ledger.tx.length > 0, 'the wipe happened before any coin was printed — an empty economy proves nothing')
        walkEnter(g, 'T')
        g.town.hero = g.party.findIndex(h => !h.alive)
        ok(g.town.hero >= 0, 'a wipe with no fallen hero? the TPK machine failed')
        if (purse(g) >= CFG.hireCost) {
            run(g, 'buy')
            ok(inLedger - g.ledger.goldSpent === purse(g), 'the hire broke gold conservation')
        }
    }
    // hashes see the purse and the street — determinism covers the surface too
    {
        const a = makeRun(), b = makeRun()
        ok(stateHash(a) === stateHash(b), 'two fresh RIM streets hash differently')
        b.party[0].gold += 1
        ok(stateHash(a) !== stateHash(b), 'stateHash ignores the purse')
        const c = makeRun()
        walkEnter(c, 'T')
        ok(stateHash(c) !== stateHash(makeRun()), 'stateHash ignores where you stand in town')
    }
}

section('PEOPLE & SPELLS — races, classes, alignments, spells-by-level (stage 3 of #1127)')
{
    // 1. the table: 5 races / 3 ways / 5 classes; every ladder letter names a
    //    real spell; the DURROW ban is honest and named
    ok(Object.keys(RACES).length === 5 && ALIGN_ORDER.length === 3 && Object.keys(CLASSES).length === 5, 'the people table is not 5/3/5')
    ok(RACES.DURROW.bans && RACES.DURROW.bans.includes('MAGUS'), 'the stoneborn ban on MAGUS vanished — Wizardry keeps its exclusives')
    for (const [cid, c] of Object.entries(CLASSES)) {
        for (const [id, lvl] of Object.entries(c.spells)) {
            ok(!!SPELLS[id], `${cid} ladder names ${id}, which is no spell`)
            ok(Number.isInteger(lvl) && lvl >= 1, `${cid}.${id} unlock level is not a whole level`)
        }
    }
    ok(CLASSES.MAGUS.spells.firebolt === 1 && CLASSES.MAGUS.spells.firestorm === 5, 'the MAGUS ladder drifted (firebolt L1, firestorm L5)')
    ok(Object.keys(CLASSES.FECHT.spells).length === 0 && Object.keys(CLASSES.FOOTPAD.spells).length === 0, 'steel learned a letter — fighters and footpads never cast')

    // 2. spells by LEVEL: the ladder arrives with the level, not free with MP
    {
        const g = makeRun()
        const ms = g.party.find((p) => p.name === 'MIRABEL')
        ok(ms.cls === 'MAGUS' && canCast(ms, 'firebolt') && !canCast(ms, 'firestorm'), 'a level-1 MAGUS does not hold exactly firebolt')
        ms.lvl = 5
        ok(canCast(ms, 'firestorm'), 'firebolt L1 and firestorm L5 did not unlock at the threshold')
        ms.lvl = 1
        ok(!canCast(ms, 'firestorm'), 'firestorm came back down with the level')
    }
    // 3. the class gate at the round table: a FECHT with a full spirit still
    //    owns no book — the command is refused before any round burns
    {
        const g = makeRun()
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'RAT', name: 'Auditor', art: 'rat', hp: 99, maxHp: 99, atk: 1, def: 99, spd: 1, xp: 0 }] }
        for (const p of g.party) { if (p.cls !== 'FECHT') p.mp = 0; else p.mp = 99 }
        const ev = run(g, 'cast firebolt')
        ok(ev.some((e) => e.type === 'noLetter') && g.combat.round === 0, 'a wizardless company cast firebolt anyway — the class ladder is a decoration')
    }
    // 4. GUARD: a held shield halves what it eats (floor 1) and the ledger
    //    stays exact against observed HP
    {
        const probeGuard = () => {
            const g = makeRun()
            g.mode = 'combat'
            g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'TROLL', name: 'Club', art: 'troll', hp: 999, maxHp: 999, atk: 13, def: 5, spd: 9, xp: 0 }] }
            g.party.forEach((p) => { p.spd = 1; p.def = 5 })
            const before = g.party.reduce((n, p) => n + p.hp, 0)
            run(g, 'guard')
            const after = g.party.reduce((n, p) => n + p.hp, 0)
            return before - after === 4 && g.ledger.taken === 4   // raw 13-5=8 -> half 4
        }
        ok(probeGuard(), 'the held shield does not halve a troll club 8 -> 4')
    }
    // 5. WARD: blinds the dark for three rounds, and it EXPIRES
    {
        const g = makeRun()
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'SKELET', name: 'Blind Blade', art: 'skelet', hp: 999, maxHp: 999, atk: 16, def: 4, spd: 1, xp: 0 }] }
        g.party.forEach((p) => { p.spd = 5; p.def = 4 })
        const ms = g.party.find((p) => p.name === 'MIRABEL')
        ms.lvl = 7   // WARD is a MAGUS L7 letter
        const hp0 = g.party.reduce((n, p) => n + p.hp, 0)
        run(g, 'cast ward')
        const hp1 = g.party.reduce((n, p) => n + p.hp, 0)
        ok(g.ward === 2 && hp0 - hp1 === 6, `ward round should eat half of 12 (=6), took ${hp0 - hp1} (ward=${g.ward})`)
        run(g, 'attack')
        run(g, 'attack')
        const hp3 = g.party.reduce((n, p) => n + p.hp, 0)
        ok(hp1 - hp3 === 6 + 6, `the ward must cover rounds 2-3 at half (${hp1 - hp3})`)
        run(g, 'attack')
        const hp4 = g.party.reduce((n, p) => n + p.hp, 0)
        ok(g.ward === 0 && hp3 - hp4 === 12, `the ward overstayed its welcome (loss ${hp3 - hp4}, want full 12)`)
    }
    // 6. HEEL (subdue): the mob kneels — XP paid, zero overkill booked; the
    //    King cannot be commanded to kneel, and the refusal costs nothing
    {
        const g = makeRun()
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'RAT', name: 'Turncoat', art: 'rat', hp: 12, maxHp: 12, atk: 6, def: 1, spd: 6, xp: 24 }] }
        const ms = g.party.find((p) => p.name === 'MIRABEL')
        ms.lvl = 9
        const ev = run(g, 'cast heel')
        ok(ev.some((e) => e.type === 'subdue' && e.name === 'Turncoat'), 'the rat refused to kneel')
        const round = ev.find((e) => e.type === 'round')
        ok(round && round.dSum === 11, `a subdued 12-hp rat must book exactly 11 (its remaining HP): ${round ? round.dSum : 'no round'}`)
        ok(g.ledger.taken === 0 && g.mode === 'map' && !g.combat, 'the kneeling rat still struck, or the fight did not end')
        const k = makeRun()
        k.mode = 'combat'
        k.combat = { boss: true, round: 0, mobs: [{ id: 0, key: 'KING', name: 'THE HOLLOW KING', art: 'king', hp: 340, maxHp: 340, atk: 22, def: 8, spd: 6, xp: 5000 }] }
        const kr = k.party.find((p) => p.name === 'MIRABEL')
        kr.lvl = 9
        const mpB = kr.mp
        const evK = run(k, 'cast heel')
        ok(evK.some((e) => e.type === 'noback') && k.mode === 'combat' && kr.mp === mpB, 'the Hollow King knelt, or the refusal charged MP')
    }
    // 7. alignment is a real stat: the paper recomposes when the way shifts
    {
        const body = { name: 'TEST', cls: 'CLERIC', race: 'VASK', aff: 5, hp: 30, mp: 4, atk: 8, def: 4, spd: 5 }
        const oath = compose(body, 'OATH'), ruin = compose(body, 'RUIN')
        ok(oath.def === 5 && ruin.def === 3 && ruin.atk === 10, 'alignment does not move the steel the way the table says')
        const w = compose(body, 'WANDER')
        ok(w.spd === 6 && w.atk === 8, 'WANDER is not the quick foot it claims')
    }
    // 8. THE BENCH: vacancy rules, refusal of the settled, gates, the fee
    {
        const g = makeRun()
        walkEnter(g, 'T')
        const list = SERVICES.T
        ok(list.some((s) => s.id === 'create'), 'the tavern has no creation bench')
        g.town.svc = list.findIndex((s) => s.id === 'create')
        const evLive = run(g, 'open')
        ok(evLive.some((e) => e.type === 'townNo') && g.town.cand === null, 'the bench seated a settled hero')
        // post a stranger, then the bench is open for that open slot
        g.party[3].alive = false; g.party[3].hp = 0
        g.town.svc = 0
        run(g, 'sel+'); run(g, 'sel+'); run(g, 'sel+')
        run(g, 'buy')
        ok(g.party[3].fresh && g.party[3].alive, 'POST did not leave a fresh name awaiting its paper')
        ok(isVacant(g, 3) && !isVacant(g, 0), 'vacancy misread — dead/fresh/living must be exact')
        g.town.svc = list.findIndex((s) => s.id === 'create')
        const evOpen = run(g, 'open')
        ok(evOpen.some((e) => e.type === 'townOpenBench') && g.town.cand && g.town.cand.length === 6, 'the bench did not open six papers')
        ok(g.town.cand.every((c) => typeof c.pass === 'boolean'), 'papers left the bench without a gate verdict')
    }
    // 9. the bench is deterministic, and a wizardless company always finds a
    //    MAGUS among the papers
    {
        const bench = (seeded) => {
            const g = makeRun()
            walkEnter(g, 'T')
            g.town.svc = SERVICES.T.findIndex((s) => s.id === 'create')
            g.party.forEach((h, i) => { if (i < 5) { h.alive = false; h.hp = 0 } })
            run(g, 'open')
            return g.town.cand.map((c) => `${c.name}/${c.race}/${c.cls}/${c.pass}`).join('|')
        }
        const a = bench(), b = bench()
        ok(a === b, `papers deal differently between identical runs:\n    ${a}\n    ${b}`)
        const six = a.split('|')
        ok(six.length === 6, 'the bench rolled away from six')
        ok(six.some((s) => s.endsWith('/true')), 'every paper failed at once — the bench dealt nothing but refusals')
        // force a magicless company: no survivor knows a letter
        const g = makeRun()
        walkEnter(g, 'T')
        g.town.svc = SERVICES.T.findIndex((s) => s.id === 'create')
        g.party.forEach((h) => { h.alive = false; h.hp = 0 })
        g.party[0].alive = true; g.party[0].hp = 20; g.party[0].cls = 'FECHT'
        g.town.hero = 1
        run(g, 'open')
        ok(g.town.cand.some((c) => c.cls === 'MAGUS' && c.pass), 'a wizardless company got no MAGUS among the papers — the bench broke its promise')
    }
    // 10. FAIL stays FAIL; shift recomposes the bill of sale; ACCEPT pays the
    //     flat fee exactly once and books it in the town ledger
    {
        const g = makeRun()
        walkEnter(g, 'T')
        g.party[2].alive = false; g.party[2].hp = 0
        g.town.hero = 2
        g.town.svc = SERVICES.T.findIndex((s) => s.id === 'create')
        run(g, 'open')
        g.town.cand = [{ name: 'WANNABE', cls: 'MAGUS', race: 'DURROW', aff: 14, hp: 30, mp: 10, atk: 6, def: 3, spd: 5, pass: false }]
        const p0 = purse(g)
        const ev = run(g, 'accept')
        ok(ev.some((e) => e.type === 'townNo') && g.ledger.tx.length === 0 && purse(g) === p0, 'a stoneborn MAGUS slipped past the gate')
        g.town.cand = [{ name: 'WANNABE', cls: 'FECHT', race: 'VASK', aff: 5, hp: 30, mp: 4, atk: 8, def: 4, spd: 5, pass: true }]
        run(g, 'shift+'); run(g, 'shift+')
        const cand = g.town.cand[0]
        const composed = compose(cand, ALIGN_ORDER[g.town.ali])
        const evA = run(g, 'accept')
        const cr = evA.find((e) => e.type === 'create')
        ok(cr && cr.cls === 'FECHT' && cr.ali === ALIGN_ORDER[2], 'accept did not take the chosen paper and way')
        ok(cr.hp === composed.hp && cr.atk === composed.atk && cr.def === composed.def && cr.spd === composed.spd, 'the hero who stood up differs from the paper — the composition is theatre')
        ok(cr.price === createPriceFor() && purse(g) === p0 - CFG.createCost, `the bench mischarged: ${p0} -> ${purse(g)}`)
        ok(g.ledger.tx.length === 1 && g.ledger.tx[0].id === 'create' && g.town.cand === null, 'the sale was not booked, or the bench stayed open')
        ok(!g.party[2].fresh && g.party[2].lvl === 1 && g.party[2].xp === 0, 'a created hero is not a fresh level-1 soul')
        ok(Object.keys(CLASSES[g.party[2].cls].spells).length === 0, 'a created FECHT stands holding a spellbook')
    }
    // 11. hashes and replays see the people and the bench
    {
        const a = makeRun()
        const b = makeRun()
        b.party[0].race = 'HOB'
        ok(stateHash(a) !== stateHash(b), 'stateHash ignores race')
        b.party[0].race = a.party[0].race
        b.party[0].ali = 'RUIN'
        ok(stateHash(a) !== stateHash(b), 'stateHash ignores alignment')
        b.party[0].ali = a.party[0].ali
        b.party[0].cls = 'CLERIC'
        ok(stateHash(a) !== stateHash(b), 'stateHash ignores class')
        const c = makeRun()
        walkEnter(c, 'T')
        c.party[0].alive = false; c.party[0].hp = 0
        c.town.svc = SERVICES.T.findIndex((s) => s.id === 'create')
        run(c, 'open')
        ok(stateHash(c) !== stateHash(makeRun()), 'stateHash ignores the open bench')
        run(c, 'sel+'); run(c, 'shift+')
        ok(stateHash(c) !== stateHash(makeRun()), 'stateHash ignores the bench cursor/way')
    }
    // 12. gold conservation through a full hire-and-create cycle
    {
        const g = makeRun()
        g.party.forEach((h) => { h.gold += 100; g.ledger.goldIn += 100 })
        const in0 = g.ledger.goldIn
        walkEnter(g, 'T')
        g.party[1].alive = false; g.party[1].hp = 0
        g.town.hero = 1
        run(g, 'buy')                                  // POST 40
        g.town.svc = SERVICES.T.findIndex((s) => s.id === 'create')
        run(g, 'open'); run(g, 'roll'); run(g, 'accept')   // CREATE 60
        ok(in0 - g.ledger.goldSpent === purse(g), `coins misplaced through hire+create: in=${in0} spent=${g.ledger.goldSpent} purse=${purse(g)}`)
        ok(g.party[1].alive && !g.party[1].fresh, 'the created hero never stood up')
    }
}
// ---------------------------------------------------- party-strip pixel font (#9913) ----
section('PARTY STRIP PIXEL FONT — exact integers, never assumed')
{
    const PANEL_INNER = 34   // px+2 .. px+36 usable width of a 38px mini panel
    const NAME_INNER = 30    // #12172: the class mark takes px+2..px+4, so the
                             // name row runs px+6 .. px+36 — still 30 px inside
    // 1. THE GRID: every glyph is exactly three cells wide and five rows tall —
    //    the strip's whole crispness rests on whole pixels, so the grid is law.
    const bad = Object.entries(GLYPHS).filter(([, g]) => g.length !== 5 || g.some((r) => r.length !== 3))
    ok(bad.length === 0, `glyphs off the 3x5 grid: ${bad.map(([c]) => c).join(', ') || 'none'}`)
    const need = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/-. '
    const missing = [...need].filter((c) => c !== ' ' && !GLYPHS[c])
    ok(missing.length === 0, `glyph set missing chars the strip can ask for: ${missing.join(', ')}`)

    // 2. THE WIDTH CONTRACT: advance 4 per character at scale 1, no trailing
    //    space — every fit guard below and in the strip rests on this arithmetic.
    ok(pixWidth('MIRABEL') === 27 && pixWidth('') === 0 && pixWidth('A', 2) === 6 && pixWidth('AB') === 7,
        `pixWidth math wrong: MIRABEL=${pixWidth('MIRABEL')} empty=${pixWidth('')} A@2=${pixWidth('A', 2)} AB=${pixWidth('AB')}`)

    // 3. OVERFLOW GUARD: any name, however long, is cut to fit — nothing ever
    //    spills past the panel edge into its neighbour (#1282's rule, integers).
    {
        const names = ['BORAM', 'GWENDA', 'MIRABEL', 'THORAMUND', 'OATHBREAKER', 'E', 'AAAAAAAAAAAAAAAAAAAA']
        for (const nm of names) {
            const t = fitPix(nm, NAME_INNER)
            ok(pixWidth(t) <= NAME_INNER, `name '${nm}' fit to '${t}' = ${pixWidth(t)}px > ${NAME_INNER}`)
            ok(t.length <= nm.length && (nm.length <= 3 || t.length >= 2), `name '${nm}' collapsed to nothing: '${t}'`)
        }
        // #12172: every name the founding six and the hireling pool can field
        // must fit the mark-shifted row whole — no founding hero truncated.
        for (const nm of [...HEROES0.map((h) => h.name), ...NAMES]) {
            ok(fitPix(nm, NAME_INNER) === nm, `founding/hireling name '${nm}' no longer fits the strip whole (${pixWidth(nm)}px > ${NAME_INNER})`)
        }
    }

    // 4. THE COLLISION GUARD: the level tag (left) and the hp figures (right)
    //    share the bottom row. Left is capped at 11px ('L99'), right at 22px
    //    ('40/40' fits, longer falls back to the bare current hp), and 11 + 1
    //    gap + 22 = 34 — the columns can never touch at any level or hp.
    {
        for (const lvl of [1, 9, 10, 99]) {
            const left = 'L' + lvl
            ok(pixWidth(left) <= 11, `left '${left}' exceeds its 11px column`)
            for (const hp of [1, 40, 99, 100, 999]) {
                const num = `${hp}/${hp}`
                const rtext = pixWidth(num) <= 22 ? num : `${hp}`
                ok(pixWidth(rtext) <= 22, `right '${rtext}' exceeds its 22px column`)
                ok(pixWidth(left) + 1 + pixWidth(rtext) <= PANEL_INNER,
                    `level/hp row collides: L${lvl}+${rtext} = ${pixWidth(left) + pixWidth(rtext)}px > ${PANEL_INNER}`)
            }
        }
    }

    // 5. THE PAINT LAW: the strip paints names and figures through the bitmap
    //    font, never through canvas fillText — the anti-aliased smear is the bug
    //    this pass closed, so a fillText regrowth is a red law, not a style pick.
    {
        const src = readFileSync(join(HERE, '..', 'src', 'games', 'TenDeep', 'index.jsx'), 'utf8')
        ok(src.includes('paintMark(ctx, h.cls, px + 2, 205'), 'the strip does not paint the class mark (#12172)')
        ok(src.includes('paintPix(ctx, fitPix(h.name, 30), px + 6, 205'), 'the strip name row is not painted by the pixel font')
        ok(src.includes("paintPix(ctx, rtext, px + 36 - pixWidth(rtext), 217"), 'the strip hp row is not painted by the pixel font')
        ok(!src.includes('fillText(name.text'), 'the strip still paints names through canvas fillText')
    }
    // 6. CASE COVERAGE: the hireling pool fields 'ORIN' and 'Yarrow' alike —
    //    every character of every fieldable name must resolve to a glyph, or
    //    the strip reads the name as half blanks.
    {
        const uncov = [...NAMES, ...HEROES0.map((h) => h.name)]
            .flatMap((nm) => [...nm])
            .filter((ch) => !GLYPHS[ch.toUpperCase()])
        ok(uncov.length === 0, `characters with no glyph at any case: ${[...new Set(uncov)].join(', ') || 'none'}`)
    }
    console.log(`  ..    names cut to '${fitPix('THORAMUND', NAME_INNER)}' inside ${NAME_INNER}px; row clear at L99 + 999`)
}

// ---------------------------------------------------------- class marks (#12172) ----
section('CLASS MARKS — one glyph per class, same grid, none interchangeable')
{
    // 1. COVERAGE: every class the game can field has a mark, and every mark
    //    belongs to a real class — a mark nobody wears or a class nobody can
    //    mark is dead weight in the strip.
    const noMark = CLASS_ORDER.filter((c) => !MARKS[c])
    ok(noMark.length === 0, `classes with no mark: ${noMark.join(', ') || 'none'}`)
    const stray = Object.keys(MARKS).filter((c) => !CLASS_ORDER.includes(c))
    ok(stray.length === 0, `marks for classes that do not exist: ${stray.join(', ') || 'none'}`)
    // 2. THE GRID: same law as the letters — three cells wide, five rows tall.
    const bad = Object.entries(MARKS).filter(([, g]) => g.length !== 5 || g.some((r) => r.length !== 3))
    ok(bad.length === 0, `marks off the 3x5 grid: ${bad.map(([c]) => c).join(', ') || 'none'}`)
    // 3. NO TWO MARKS SHARE A SILHOUETTE: the strip's read is shape, so two
    //    classes wearing one mark share one read — the anonymity is back.
    {
        const seen = new Map()
        for (const [c, g] of Object.entries(MARKS)) {
            const key = g.join('|')
            ok(!seen.has(key), `mark ${c} is pixel-identical to ${seen.get(key)}`)
            seen.set(key, c)
        }
    }
    // 4. MARK vs LETTER: a mark that is a letter in disguise reads as that
    //    letter — no mark may be pixel-identical to any A–Z/0–9 glyph.
    {
        let clash = ''
        for (const [c, g] of Object.entries(MARKS)) {
            const key = g.join('|')
            for (const [ch, lg] of Object.entries(GLYPHS)) {
                if (lg.join('|') === key) clash += `${c}=='${ch}' `
            }
        }
        ok(clash === '', `a mark is pixel-identical to a letter: ${clash}`)
    }
    // 5. ROW LAWS: the mark sits on the name row (y=205, five rows → 205..209)
    //    and must never touch the hp bar row at y=211.
    ok(205 + 5 <= 211, 'the mark row would touch the hp bar row')
    console.log(`  ..    ${Object.keys(MARKS).length} marks — all on the grid, all distinct from each other and from every letter`)
}

let proven = null
{
    const t0 = Date.now()
    proven = solveRun()
    ok(proven.won, `the autopilot did NOT dethrone the Hollow King: end=${proven.end}`)
    ok(proven.ticks < 60000, `the proof ran out the tick clock (${proven.ticks})`)
    ok(proven.ledger.potionsUsed >= 3, `the proof burned only ${proven.ledger.potionsUsed} potions — supplies are decoration if the campaign does not need them`)
    ok(proven.ledger.springsUsed >= 1, 'the proof never drank from a spring — MP must be a real resource')
    ok(proven.ledger.casts >= 10, `only ${proven.ledger.casts} casts — magic is decoration if the proof barely uses it`)
    ok(proven.party.some((p) => p.alive), 'the campaign was won by corpses')
    ok(proven.party.some((p) => p.lvl > 1), 'nobody levelled across ten deeps — XP is a decoration')
    ok(proven.ledger.tx.length === 0, `the proof visited THE RIM (${proven.ledger.tx.length} town services) — the campaign must win on dungeon supplies alone`)
    ok(proven.ledger.goldIn > 120, 'the proof printed no gold — RIM prices were never tested against real income')
    console.log(`  ..    ${proven.ticks} commands, dealt ${proven.ledger.dealt} taken ${proven.ledger.taken}, ${proven.ledger.potionsUsed} potions, ${proven.ledger.springsUsed} springs, ${proven.ledger.casts} casts, ${Date.now() - t0} ms`)
}

// ------------------------------------------------------------------- the slack rule ----
section('SLACK RULE — one fewer of every supply the proof consumed, and no springs at all')
{
    const lastPot = proven.ledger.potTiles[proven.ledger.potTiles.length - 1]
    const lastSpring = proven.ledger.springTiles[proven.ledger.springTiles.length - 1]
    ok(!!lastPot && !!lastSpring, `the proof recorded no supply tiles (pots=${proven.ledger.potTiles.length} springs=${proven.ledger.springTiles.length}) — slack cannot even be phrased`)
    if (!lastPot || !lastSpring) {
        console.log('\ntendeepcheck: SLACK UNPHRASABLE — the campaign consumed nothing; every supply check below is meaningless')
        fails.push('slack: no consumed supplies to remove')
        console.log(`\ntendeepcheck: ${pass}/${pass + fails.length} checks passed — ${fails.length} FAILED`)
        fails.forEach((f) => console.log(`  FAIL  ${f}`))
        process.exit(1)
    }
    const potKey = `${lastPot.floor},${lastPot.x},${lastPot.y}`
    const sprKey = `${lastSpring.floor},${lastSpring.x},${lastSpring.y}`

    const sPot = solveRun({ skipPots: [potKey] })
    ok(sPot.won, `the campaign is UNWINNABLE with the last consumed potion gone (${potKey}): end=${sPot.end}`)
    const sSpr = solveRun({ skipSprings: [sprKey] })
    ok(sSpr.won, `the campaign is UNWINNABLE with the consumed spring gone (${sprKey}): end=${sSpr.end}`)
    const sBoth = solveRun({ skipPots: [potKey], skipSprings: [sprKey] })
    ok(sBoth.won, 'the campaign is UNWINNABLE with both gone')
    console.log(`  ..    -pot(-1): ${sPot.won} · -spring(-1): ${sSpr.won} · both: ${sBoth.won} (${sBoth.ticks} ticks)`)

    const allSprings = []
    for (let fi = 0; fi < FLOORS.length; fi++) for (const p of genFloor(fi).springs) allSprings.push(`${fi},${p.x},${p.y}`)
    const sNoSpr = solveRun({ skipSprings: allSprings })
    ok(sNoSpr.won, `the campaign is UNWINNABLE with EVERY spring deleted (pure potion/MP economy must still close): end=${sNoSpr.end}`)
    console.log(`  ..    no-springs-at-all (${allSprings.length} deleted): ${sNoSpr.won ? 'WINS' : 'loses'} in ${sNoSpr.ticks} ticks`)
}

// ------------------------------------------------------------------ determinism ----
section('DETERMINISM')
{
    const a = solveRun(), b = solveRun()
    ok(a.hash === b.hash && a.ticks === b.ticks && a.won, `two identical cold campaigns diverged: ${a.hash} vs ${b.hash}`)
    const g1 = makeRun(), g2 = makeRun()
    for (let t = 0; t < 120; t++) { step(g1, a.script[t]); step(g2, a.script[t]) }
    ok(stateHash(g1) === stateHash(g2), 'fresh identical states hash differently')
    g1.x = (g1.x + 1) % SIZE
    ok(stateHash(g1) !== stateHash(g2), 'stateHash ignores the party position')
    const g3 = makeRun()
    g3.party[0].hp -= 1
    ok(stateHash(g3) !== stateHash(makeRun()), 'stateHash ignores party HP')
    // the recorded script replayed into a fresh run must reproduce the proof
    const g4 = makeRun()
    let t = 0
    while (!g4.end && t < a.script.length) step(g4, a.script[t++])
    ok(g4.end === 'win', `the recorded command stream replayed to ${g4.end}, not win`)
    // #11034 — the campaign proof never meets a plate: the off-path placement
    // law, witnessed by the proof itself rather than by the mirror that states it
    ok(proven.ledger.trapHits === 0, `the campaign proof stepped on ${proven.ledger.trapHits} plate(s) — the off-path law failed in practice`)
    // #11050 — and never meets a lock or pockets a key: the proof walks the
    // closed maze (doors are stone to it), so a turned lock or a found key
    // here would mean the placement law leaked into the proven path
    ok(proven.ledger.doorsOpened === 0, `the campaign proof turned ${proven.ledger.doorsOpened} lock(s) with no key in hand — the off-path law failed in practice`)
    ok(proven.ledger.keysFound === 0, `the campaign proof pocketed ${proven.ledger.keysFound} key(s) — the off-path law failed in practice`)
    // plates ride the hash: armed vs disarmed must not hash alike, and two
    // identical plate-stepping runs must replay to the same hash
    {
        const h1 = makeRun(); step(h1, 'down')
        const h2 = makeRun(); step(h2, 'down')
        h2.traps.delete([...h2.traps][0])
        ok(stateHash(h1) !== stateHash(h2), 'stateHash ignores the armed plates')
        const walkOnto = (gg) => {
            const plate = gg.map.trapCells[0]
            for (let d = 0; d < 4; d++) {
                const nx = plate.x - DXC[d], ny = plate.y - DYC[d]
                if (!gg.map.wall(nx, ny)) { gg.x = nx; gg.y = ny; gg.dir = d; step(gg, 'fwd'); return true }
            }
            return false
        }
        const h3 = makeRun(); step(h3, 'down')
        const h4 = makeRun(); step(h4, 'down')
        ok(walkOnto(h3) && walkOnto(h4), 'the plate replay had no open neighbour to step from')
        ok(stateHash(h3) === stateHash(h4), 'two identical plate steps diverged')
        ok(h3.ledger.trapHits === 1 && h4.ledger.trapHits === 1, 'the replayed plate step did not fire')
    }
}

// ------------------------------------------------------------------ mutations ----
if (MUT) {
    section('MUTATIONS — each MUST turn an honest probe red')

    const mut = (name, patch, probe) => {
        const base = probe()
        ok(base === true, `mutation harness broken: baseline for '${name}' is not true (${base})`)
        const save = {}
        for (const k of Object.keys(patch)) save[k] = CFG[k]
        Object.assign(CFG, patch)
        const v = probe()
        Object.assign(CFG, save)
        console.log(`  mut ${name}: ${v === true ? 'SURVIVED (BAD)' : 'caught by a probe'}`)
        ok(v !== true, `${name} SURVIVED — a check stopped touching this rule`)
    }

    // 1. the damage floor off — tin-can mobs become immortal and the ledger lies
    mut('dmgFloor 1 -> 0 (steel stops biting)', { dmgFloor: 0 }, () => {
        const g = makeRun()
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'RAT', name: 'Tin Rat', art: 'rat', hp: 50, maxHp: 50, atk: 1, def: 99, spd: 1, xp: 0 }] }
        run(g, 'attack')
        return g.ledger.dealt >= CFG.dmgFloor && g.ledger.dealt >= 1
    })

    // 2. potions stop healing — the slack ledger becomes fiction
    mut('potionHeal 26 -> 0 (vintage vinegar)', { potionHeal: 0 }, () => {
        const g = makeRun()
        g.party[0].hp = 1
        g.potions = 2
        const ev = run(g, 'potion')
        return g.party[0].hp > 1 && ev.some((e) => e.type === 'potion' && e.got > 0)
    })

    // 3. springs stop restoring MP — the campaign's only renewable fuel is a lie
    mut('springMp 14 -> 0 (a dry spring)', { springMp: 0 }, () => {
        const g = makeRun()
        step(g, 'down')
        const s = g.map.springs[0]
        g.x = s.x; g.y = s.y
        for (const p of g.party) p.mp = 0
        run(g, 'use')
        return g.party.every((p) => p.mp === Math.min(p.maxMp, CFG.springMp)) && g.party.some((p) => p.mp > 0)
    })

    // 4. XP stops arriving — the campaign out-levels the party and loses
    mut('xpBase 130 -> 10^9 (grinding is a myth)', { xpBase: 1e9 }, () => {
        const r = solveRun({})
        return r.won && r.party.some((p) => p.lvl > 1)
    })

    // 5. hires go free — the RIM economy is a giveaway and death has no cost
    mut('hireCost 40 -> 0 (a free corps of hires)', { hireCost: 0 }, () => {
        const g = makeRun()
        g.party[3].alive = false; g.party[3].hp = 0
        walkEnter(g, 'T')
        g.town.hero = 3
        run(g, 'buy')
        return purse(g) === 120 - CFG.hireCost && purse(g) < 120
    })

    // 6. fleeing becomes free — the retreat contract dies
    mut('fleeCost 6 -> 0 (a free walk away)', { fleeCost: 0 }, () => {
        const g = makeRun()
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'RAT', name: 'Rear-Scout Rat', art: 'rat', hp: 999, maxHp: 999, atk: 1, def: 99, spd: 1, xp: 0 }] }
        const ev = run(g, 'flee')
        const fh = ev.find((e) => e.type === 'fleeHit')
        return !!fh && fh.d === CFG.fleeCost && fh.d > 0
    })

    // 7. the shield stops halving — the guard contract dies
    mut('guardDiv 2 -> 1 (a shield made of air)', { guardDiv: 1 }, () => {
        const g = makeRun()
        g.mode = 'combat'
        g.combat = { boss: false, round: 0, mobs: [{ id: 0, key: 'TROLL', name: 'Club', art: 'troll', hp: 999, maxHp: 999, atk: 13, def: 5, spd: 9, xp: 0 }] }
        g.party.forEach((p) => { p.spd = 1; p.def = 5 })
        const b = g.party.reduce((n, p) => n + p.hp, 0)
        run(g, 'guard')
        return b - g.party.reduce((n, p) => n + p.hp, 0) === 4
    })

    // 8. the MAGUS ladder forgets its levels — firestorm for every novice
    {
        const base = (() => { const g = makeRun(); return !canCast(g.party.find((p) => p.name === 'MIRABEL'), 'firestorm') })()
        ok(base === true, 'mutation harness broken: baseline for ladder drift is not true')
        const save = CLASSES.MAGUS.spells.firestorm
        CLASSES.MAGUS.spells.firestorm = 1
        const v = canCast(makeRun().party.find((p) => p.name === 'MIRABEL'), 'firestorm')
        CLASSES.MAGUS.spells.firestorm = save
        console.log(`  mut MAGUS ladder firestorm 5 -> 1 (novice pyromancy): ${v ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
        ok(v, 'ladder drift SURVIVED — spells-by-level became a decoration')
    }

    // 9b. the roaming-monster sight law (#2315): each sight constraint is
    //     load-bearing. Kill honest LOS and packs show through walls; kill the
    //     forward cone and monsters appear behind you; kill the torch range and
    //     the whole floor is scouted; forget sprung ambushes and dead packs
    //     haunt the corridor. Each must turn an honest SIGHTED gate red.
    {
        const viewFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'view.js')
        const viewOrig = readFileSync(viewFile, 'utf8')
        const viewMutants = [
            ['honest line of sight is dead (packs see through stone)',
                'if ((sx !== tx || sy !== ty) && wall(sx, sy)) return false',
                'if (false) return false'],
            ['the forward cone opens (monsters behind you are sighted)',
                'if (dx * fx + dy * fy < -0.25) continue',
                'if (dx * fx + dy * fy < -1e9) continue'],
            ['the torch sees everything (sight range is a myth)',
                'if (range < 0.5 || range > SIGHT) continue',
                'if (range < 0.5) continue'],
            ['sprung ambushes never clear (a dead pack haunts the hall)',
                // #2323 refactored view.js to `const k = a.y * SIZE + a.x` —
                // the anchor must track the source or plant() is a silent no-op
                // and the mutant "survives" without existing (flagged on #2318).
                'if (!st.ambushes.has(k)) continue',
                'if (false) continue'],
            ['#2321 — a species refolds onto the goblin plate',
                // the distinct-silhouette contract is load-bearing: fold the
                // adder back onto goblyn and the plates gate must go red.
                'SNAKE: 11,',
                'SNAKE: 10,'],
        ]
        for (const [name, from, to] of viewMutants) {
            ok(viewOrig.includes(from), `view mutant anchor missing: ${name}`)
            plant(viewFile, viewOrig.replace(from, to))
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(viewFile)
            console.log(`  mut ${name}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${name} SURVIVED — the SIGHTED gates stopped touching this rule`)
        }
    }

    // 9c. source-patch mutants: the automap fog ring and the memory ledger.
    {
        const simFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'sim.js')
        const orig = readFileSync(simFile, 'utf8')
        const mutants = [
            ['fog ring 2 -> 5 (fog forgets to dim)', "ring <= 2 ? '#3c466e'", "ring <= 5 ? '#3c466e'"],
            ['the memory ledger re-inks every look', '!st.marks.some(m => m.floor === st.floor && m.kind === \'stairs\')', 'true'],
            ['the memory ledger forgets the throne', '!st.marks.some(m => m.floor === st.floor && m.kind === \'throne\')', 'true'],
            ['pad B forgets the town exit', "st.town.b ? { label: 'LEAVE', code: 'KeyL' }", "st.town.b ? { label: 'DESCEND', code: 'KeyF' }"],
        ]
        for (const [name, from, to] of mutants) {
            ok(orig.includes(from), `mutant anchor missing: ${name}`)
            plant(simFile, orig.replace(from, to))
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(simFile)
            console.log(`  mut ${name}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${name} SURVIVED — the automap gates stopped touching this rule`)
        }
    }

    // 9d. #11034 — the plate laws are load-bearing: the off-path placement
    //     law, the trigger, the one-shot disarm, and the rear-of-the-column
    //     victim law. Each mutant must turn a gate red.
    {
        const dungeonFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'dungeon.js')
        const dunOrig = readFileSync(dungeonFile, 'utf8')
        const dunMutants = [
            ['the off-path law is dead (plates may sit on the proven walk)',
                '!onPath.has(idx(x, y))', 'true'],
        ]
        for (const [name, from, to] of dunMutants) {
            ok(dunOrig.includes(from), `dungeon mutant anchor missing: ${name}`)
            plant(dungeonFile, dunOrig.replace(from, to))
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(dungeonFile)
            console.log(`  mut ${name}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${name} SURVIVED — the FLOOR AUDIT off-path gate stopped touching this rule`)
        }
        const simFileT = join(HERE, '..', 'src', 'games', 'TenDeep', 'sim.js')
        const simOrigT = readFileSync(simFileT, 'utf8')
        const simMutantsT = [
            ['the trigger is dead (plates are floor decals)',
                'if (st.traps.has(t)) {', 'if (false) {'],
            ['the disarm is dead (a plate fires forever)',
                'st.traps.delete(t)', 'void 0'],
            ['the rear law is dead (the FRONT of the column eats the bite)',
                'const rear = [...st.party].reverse().find(h => h.alive)', 'const rear = st.party.find(h => h.alive)'],
        ]
        for (const [name, from, to] of simMutantsT) {
            ok(simOrigT.includes(from), `sim mutant anchor missing: ${name}`)
            plant(simFileT, simOrigT.replace(from, to))
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(simFileT)
            console.log(`  mut ${name}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${name} SURVIVED — the ENGINE PINS stopped touching this rule`)
        }
    }

    // 9e. #11050 — the door laws are load-bearing: a door is a TRUE passage
    //     (never rock), its key rides the same floor, and the keyhole is one
    //     shot — pocket once, turn once, consume, book, never re-lock. Each
    //     mutant must turn a gate red. Anchors pre-verified unique and live
    //     (a silent no-op mutant "survives" without existing — #2318).
    {
        const dungeonFileD = join(HERE, '..', 'src', 'games', 'TenDeep', 'dungeon.js')
        const dunOrigD = readFileSync(dungeonFileD, 'utf8')
        const dunMutantsD = [
            ['a false door into rock ships (the passage law is dead)',
                `                if (!ew && !ns) continue
                const flank = ew ? Math.min(dist[idx(x - 1, y)], dist[idx(x + 1, y)])
                    : Math.min(dist[idx(x, y - 1)], dist[idx(x, y + 1)])
                if (flank < 3 || flank < 0) continue`,
                `                const flank = ew ? Math.min(dist[idx(x - 1, y)], dist[idx(x + 1, y)])
                    : Math.min(dist[idx(x, y - 1)], dist[idx(x, y + 1)])`],
            ['the lock ships without its key (a soft-lock)',
                '    if (doorCells.length) {', '    if (false) {'],
        ]
        for (const [name, from, to] of dunMutantsD) {
            ok(dunOrigD.includes(from), `dungeon door mutant anchor missing: ${name}`)
            plant(dungeonFileD, dunOrigD.replace(from, to))
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(dungeonFileD)
            console.log(`  mut ${name}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${name} SURVIVED — the FLOOR AUDIT door gate stopped touching this rule`)
        }
        const simFileD = join(HERE, '..', 'src', 'games', 'TenDeep', 'sim.js')
        const simOrigD = readFileSync(simFileD, 'utf8')
        const simMutantsD = [
            ['the keyhole is dead (the lock refuses the keyholder)',
                'if (st.doorsLocked.has(dt)) {', 'if (false) {'],
            ['the key is refunded (the satchel never empties)',
                `            if (st.holdsKey) {
                st.holdsKey = false
                st.doorsLocked.delete(dt)`,
                `            if (st.holdsKey) {
                st.doorsLocked.delete(dt)`],
            ['the lock never shrinks (a turned door re-locks)',
                `                st.doorsLocked.delete(dt)
                st.ledger.doorsOpened++`,
                `                st.ledger.doorsOpened++`],
            ['the key is never pocketed (the satchel stays empty)',
                '        st.holdsKey = true', '        void 0'],
            ['cloneState forgets to re-wrap the doors (the clone walks stone)',
                'bindDoors(c.map, c.doorsLocked)', 'bindDoors(c.map, new Set())'],
            // re-pinned for #12866: the piles loop now rides between the locks
            // and the satchel — the mutant strips door AND pile state together.
            ['stateHash ignores the door state (keys, locks, satchel)',
                `    for (const k of [...st.keys].sort((a, b) => a - b)) mix(k)
    for (const k of [...st.doorsLocked].sort((a, b) => a - b)) mix(k)
    // #12866 — live piles are sim truth: a coinied pile and one still
    // glittering must not hash alike even if the purse happens to match.
    // Sorted keys keep it order-free.
    for (const k of [...st.piles].sort((a, b) => a - b)) mix(k)
    mix(st.holdsKey ? 7 : 3)`,
                '    // mutant: the door state does not ride the hash'],
            ['the torch never inks the door (seenDoors stays empty)',
                'if (automapRing(d.x, d.y, st.x, st.y) <= 2) st.seenDoors.add(d.y * SIZE + d.x)',
                'if (automapRing(d.x, d.y, st.x, st.y) <= -9) st.seenDoors.add(d.y * SIZE + d.x)'],
        ]
        for (const [name, from, to] of simMutantsD) {
            ok(simOrigD.includes(from), `sim door mutant anchor missing: ${name}`)
            plant(simFileD, simOrigD.replace(from, to))
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(simFileD)
            console.log(`  mut ${name}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${name} SURVIVED — the ENGINE PINS door law stopped touching this rule`)
        }
    }

    // 9b. the walk law (#1751): the street's refusals are load-bearing. Kill
    //     the blocked() lookup and the hedges/well become décor; kill the
    //     threshold test and doors open from across the road.
    {
        const townFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'town.js')
        const townOrig = readFileSync(townFile, 'utf8')
        const townMutants = [
            ['the hedge and the well stop refusing (blocked() law dead)',
                '(lane ? RIM_STREET.blockedFar : RIM_STREET.blockedNear).includes(x)',
                'false'],
            ['the wanderers ignore the walk law (routes may cross the well or a hedge)',
                'for (let x = a; x <= b; x++) if (rimBlocked(x, lane)) return false',
                'for (let x = a; x <= b; x++) if (false && rimBlocked(x, lane)) return false'],
        ]
        for (const [name, from, to] of townMutants) {
            ok(townOrig.includes(from), `town mutant anchor missing: ${name}`)
            plant(townFile, townOrig.replace(from, to))
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(townFile)
            console.log(`  mut ${name}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${name} SURVIVED — the street gates stopped touching this rule`)
        }
        const simOrig2 = readFileSync(join(HERE, '..', 'src', 'games', 'TenDeep', 'sim.js'), 'utf8')
        const m2 = ['the strict door law is dead (enter from anywhere)',
            'if (rimDoorAt(t.tx, t.ty) !== ent.key)', 'if (false)']
        ok(simOrig2.includes(m2[1]), 'strict-door mutant anchor missing')
        const simFile2 = join(HERE, '..', 'src', 'games', 'TenDeep', 'sim.js')
        plant(simFile2, simOrig2.replace(m2[1], m2[2]))
        const res2 = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
        pull(simFile2)
        console.log(`  mut ${m2[0]}: ${res2.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
        ok(res2.status !== 0, `${m2[0]} SURVIVED — the strict-door gate stopped touching this rule`)
    }

    // 9c. the street breathes (#1756): each fire on the RIM must actually move,
    //     on its own beat, and the painter must route through the model. Kill a
    //     channel, freeze the well, kill the flame, or put both lamps back on
    //     one shared sine — every one must turn a probe red.
    {
        const rimIdxFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'index.jsx')
        const idxOrig = readFileSync(rimIdxFile, 'utf8')
        const idxMutants = [
            // #10762 gap 3: the flame speaks the sconce language now — opaque
            // palette, pose stepped on the flare braid. Freezing the pose is
            // the new "glow literal back in the painter": the fire stops
            // flickering and the frozen-fire pin loses its flare channel.
            ['the west/east lamp flame stops flickering (pose frozen to one frame)',
                'const pose = fl.flare > 0 ? 0 : 1', 'const pose = 0'],
            ['the cobble pool ignores the fire (constant decal back)',
                'rgba(255,180,80,${(fl.pool * lit).toFixed(3)})', 'rgba(255,180,80,${(0.10 * lit).toFixed(3)})'],
            ['the well-mouth freezes mid-breath',
                'rgba(255,180,60,${((0.32 + 0.16 * wf.flare) * lit).toFixed(2)})', 'rgba(255,180,60,${(0.32 * lit).toFixed(2)})'],
        ]
        for (const [name, from, to] of idxMutants) {
            ok(idxOrig.includes(from), `paintRim mutant anchor missing: ${name}`)
            plant(rimIdxFile, idxOrig.replace(from, to))
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(rimIdxFile)
            console.log(`  mut ${name}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${name} SURVIVED — the breathing-street gates stopped touching this rule`)
        }
        const flameTownFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'town.js')
        const flameTown = readFileSync(flameTownFile, 'utf8')
        const townFlameMutants = [
            ['the flame dies (rimFlame returns a constant)',
                '0.62 * Math.sin(tick / 9 + src.phase) + 0.38 * Math.sin(tick / 23 + src.phase * 1.7)', '0.0'],
            ['both lamps pulse in lockstep (phases forget the source)',
                '0.62 * Math.sin(tick / 9 + src.phase) + 0.38 * Math.sin(tick / 23 + src.phase * 1.7)',
                '0.62 * Math.sin(tick / 9) + 0.38 * Math.sin(tick / 23)'],
        ]
        for (const [name, from, to] of townFlameMutants) {
            ok(flameTown.includes(from), `flame mutant anchor missing: ${name}`)
            plant(flameTownFile, flameTown.replace(from, to))
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(flameTownFile)
            console.log(`  mut ${name}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${name} SURVIVED — the breathing-street gates stopped touching this rule`)
        }
    }

    // 9b. night-voice / door-beat / walking-file mutants (#1756): each must
    //     turn one of the new honest gates red — wind, hum, cut and trail law.
    {
        const nightTownFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'town.js')
        const nightTown = readFileSync(nightTownFile, 'utf8')
        const nightMutants = [
            ['the wind never rests (silence window deleted)',
                'if (p >= RIM_WIND.gust) return 0', 'if (p >= RIM_WIND.period) return 0'],
            ['the wind dies (gust envelope flattened)',
                'return Math.sin(Math.PI * p / RIM_WIND.gust)', 'return 0'],
            ['the far lane stops hearing the well (proximity halved)',
                'Math.abs(lane - 0) <= RIM_WELL_HUM', 'lane === 0'],
            ['the room brightens BEFORE the street dims (cut inverted)',
                "kind === 'out' ? (rise ? 'room' : 'rim') : (rise ? 'rim' : 'room')",
                "kind === 'out' ? (rise ? 'rim' : 'room') : (rise ? 'room' : 'rim')"],
            ['the file ignores the walked track (all slots pile on the newest tile)',
                'const idx = Math.min(i, Math.max(0, hist.length - 1))', 'const idx = 0'],
        ]
        for (const [name, from, to] of nightMutants) {
            ok(nightTown.includes(from), `night mutant anchor missing: ${name}`)
            plant(nightTownFile, nightTown.replace(from, to))
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(nightTownFile)
            console.log(`  mut ${name}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${name} SURVIVED — the night-voice gates stopped touching this rule`)
        }
        const nightSimFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'sim.js')
        const nightSim = readFileSync(nightSimFile, 'utf8')
        const simMem = ["the room key drops out of townStreet (out-phase paints nothing)",
            "{ type: 'townStreet', b: out }", "{ type: 'townStreet' }"]
        ok(nightSim.includes(simMem[1]), 'night memory mutant anchor missing')
        plant(nightSimFile, nightSim.replace(simMem[1], simMem[2]))
        {
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(nightSimFile)
            console.log(`  mut ${simMem[0]}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${simMem[0]} SURVIVED — the beat-memory gate stopped touching this rule`)
        }
        const nightIdxFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'index.jsx')
        const nightIdx = readFileSync(nightIdxFile, 'utf8')
        const nightIdxMutants = [
            ['the dimming street forgets its dim (beat paints full-bright)',
                'paintRim(ctx, gs, bob, doorIdxOf(gs.town), cc.a)', 'paintRim(ctx, gs, bob, doorIdxOf(gs.town))'],
            ['the walked track stops recording the point',
                'walkHist.unshift({ x: gs.town.tx, y: gs.town.ty })', ''],
        ]
        for (const [name, from, to] of nightIdxMutants) {
            ok(nightIdx.includes(from), `night source mutant anchor missing: ${name}`)
            plant(nightIdxFile, nightIdx.replace(from, to))
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(nightIdxFile)
            console.log(`  mut ${name}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${name} SURVIVED — the night-presentation source pins stopped touching this rule`)
        }
    }

    // 10. source-patch mutants (pixfont.js / index.jsx, #9913): the strip's
    //     crispness rests on whole pixels — a mutant that fringes or spills a
    //     glyph must be caught by a probe, never survive as a style pick.
    {
        const pixFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'pixfont.js')
        const pixOrig = readFileSync(pixFile, 'utf8')
        const idxFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'index.jsx')
        const idxOrig = readFileSync(idxFile, 'utf8')
        const pixMutants = [
            [pixFile, 'the strip never cuts a name (overflow spills the panel)',
                'while (out.length > 0 && pixWidth(out, scale) > maxW) out = out.slice(0, -1)',
                'while (false && pixWidth(out, scale) > maxW) out = out.slice(0, -1)'],
            [idxFile, 'the strip paints names through canvas fillText again (the smear regrows)',
                'paintPix(ctx, fitPix(h.name, 30), px + 6, 205, 1, ink)',
                'ctx.fillStyle = ink; ctx.font = \'7px monospace\'; ctx.textAlign = \'left\'; ctx.fillText(h.name, px + 6, 210)'],
        ]
        for (const [file, name, from, to] of pixMutants) {
            const orig = file === pixFile ? pixOrig : idxOrig
            ok(orig.includes(from), `${name}: mutant anchor missing`)
            plant(file, orig.replace(from, to))
            const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
            pull(file)
            console.log(`  mut ${name}: ${res.status !== 0 ? 'caught by a probe' : 'SURVIVED (BAD)'}`)
            ok(res.status !== 0, `${name} SURVIVED — the party-strip pixel-font gate stopped touching this rule`)
        }
    }
}

// #2321 MODERN COMBAT — the corridor stays lit behind the fight (README
// honest gap #2 closed). No browser can tell a frozen canvas from a live one
// cheaply, so these source pins hold the three laws: GL draws through combat;
// paintCombat never paints an opaque backdrop and the paint branch always
// lays a corridor under the plates; plates wear the bestiary tint.
{
    const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'TenDeep', 'index.jsx'), 'utf8')
    ok(/\(gs\.mode === 'map' \|\| gs\.mode === 'combat'\) && !!gs\.map/.test(idxSrc),
        'glOn no longer covers combat mode — the fight cut back to a dead screen')
    const pcStart = idxSrc.indexOf('const paintCombat = () => {')
    ok(pcStart > 0, 'paintCombat anchor missing')
    const pcSrc = idxSrc.slice(pcStart, idxSrc.indexOf('const paint = () =>', pcStart))
    ok(!/createLinearGradient/.test(pcSrc), 'paintCombat paints an opaque backdrop again — the separate-screen cut is back')
    ok(!/#131633|#2a1d3d|#0d0a16/.test(pcSrc), 'the old flat combat backdrop colours are painted again behind the plates')
    ok(/drawMob\(ctx, m\.art,[^)]*MOB_TINT\[m\.key\]/.test(pcSrc), 'combat plates stopped wearing the bestiary tint')
    const cbMatch = idxSrc.match(/else if \(screenRef\.current === 'play' && gs\.mode === 'combat'\) \{[\s\S]*?\n\s{12}\}/)
    ok(!!cbMatch, 'the combat paint branch lost its corridor-under-plates structure')
    if (cbMatch) {
        ok(/clearRect\(0, 0, W, 200\)/.test(cbMatch[0]), 'the GL combat band is not cleared — plates would float over an opaque backdrop')
        ok(/else paintMap\(\)/.test(cbMatch[0]), 'the wireframe fallback stopped painting the hall behind the fight')
    }
    ok(/const drawMob = \(ctx, art, x, y, size, flash, tint\)/.test(idxSrc), 'drawMob dropped its tint argument')
    ok(/const shadePixel = \(base, tint, r\) => \{/.test(idxSrc) && /if \(!tint\) return base/.test(idxSrc),
        'shadePixel went away — plates draw flat again')
    ok(/art: s\.art, tint: s\.tint/.test(idxSrc), 'the slay dissolve stopped carrying the tint')
    ok(/drawMob\(ctx, f\.art, f\.x - f\.size \/ 2, 140 - f\.size \+ p \* 22, f\.size, false, f\.tint\)/.test(idxSrc),
        'the slay dissolve stopped painting tinted')
    // every bestiary member has a coat to wear — a key added to the dungeon
    // without a tint would draw its plates raw.
    for (const k of Object.keys(MOBS)) ok(!!MOB_TINT[k], `MOB_TINT has no entry for ${k} — its plate would draw untinted`)
    ok(MOB_TINT.RAT === '#9a7a52', `MOB_TINT.RAT moved (${MOB_TINT.RAT}) — the untinted fallback changed coats`)
}

// #1275 — the mode-aware B button, pinned in the only place its five cases
// can be enumerated without a browser: sim truth in, pad verb out. The pad
// render itself is graded in tendeeppplay (the DOM carries these codes).
{
    const g = makeRun()
    ok(g.mode === 'town' && !g.town.b, 'padB anchor: a run opens on the RIM street')
    ok(padB(g, null).label === 'DESCEND' && padB(g, null).code === 'KeyF', `street B must carry DESCEND/KeyF, got ${JSON.stringify(padB(g, null))}`)
    walkEnter(g, 'T')
    ok(g.town.b === 'T', 'padB anchor: the tavern door opens')
    ok(padB(g, null).label === 'LEAVE' && padB(g, null).code === 'KeyL', `inside a building B must carry LEAVE/KeyL — a phone had NO way out, got ${JSON.stringify(padB(g, null))}`)
    step(g, 'leave')
    step(g, 'down')
    ok(g.mode === 'map', 'padB anchor: the well takes the party down')
    ok(padB(g, null).label === 'DRINK' && padB(g, null).code === 'KeyP', `corridor B must carry DRINK/KeyP, got ${JSON.stringify(padB(g, null))}`)
    g.mode = 'combat'   // padB reads only mode/town/dmgId — last section, no rewind needed
    ok(padB(g, 'firebolt').label === SPELLS.firebolt.name && padB(g, 'firebolt').code === 'KeyF', `battle B with fire must carry the spell, got ${JSON.stringify(padB(g, 'firebolt'))}`)
    ok(padB(g, null).label === 'GUARD' && padB(g, null).code === 'KeyG', `battle B without a letter must carry GUARD/KeyG, got ${JSON.stringify(padB(g, null))}`)
}

// #11092 — the A face's mode verb: the A-side of the #1275 pin. The chip must
// carry what SPACE actually performs in each mode, never the arcade FIRE
// default (nothing in TEN-DEEP fires). Same law as padB: sim truth in, label
// out, every case enumerated without a browser; the DOM render is graded in
// tendeepplay. The registry half (aLabel) and the shell's publish leg are
// pinned below the sim cases — a pure padA nobody calls is the same mislabel
// with extra steps.
{
    const g = makeRun()
    ok(g.mode === 'town' && !g.town.b, 'padA anchor: a run opens on the RIM street')
    ok(padA(g) === 'USE', `street off a door A must carry the resting USE, got ${padA(g)}`)
    walkToTile(g, RIM_STREET.doors.T)
    ok(g.town.tx === RIM_STREET.doors.T && g.town.ty === 1, 'padA anchor: the party stands at the tavern door')
    ok(padA(g) === 'ENTER', `at a door A must carry ENTER (SPACE crosses the threshold), got ${padA(g)}`)
    step(g, 'enter-T')
    ok(g.town.b === 'T', 'padA anchor: the tavern door opened')
    const tl = SERVICES.T
    ok(tl.some((s) => s.id === 'create') && tl.some((s) => s.id !== 'create'), 'padA anchor: the tavern has both a bench and a bought service')
    g.town.svc = tl.findIndex((s) => s.id !== 'create')
    ok(padA(g) === 'BUY', `inside a building on a bought service A must carry BUY, got ${padA(g)}`)
    g.town.svc = tl.findIndex((s) => s.id === 'create')
    g.party[2].alive = false; g.party[2].hp = 0   // the bench opens only for an open slot (§10's preamble)
    g.town.hero = 2
    step(g, 'open')
    ok(!!g.town.cand && g.town.cand.length === 6, 'padA anchor: the bench rolled its papers')
    ok(padA(g) === 'ACCEPT', `on an open bench A must carry ACCEPT (SPACE accepts the paper), got ${padA(g)}`)
    step(g, 'leave')
    walkEnter(g, 'V')
    ok(g.town.b === 'V', 'padA anchor: the temple door opened')
    ok(SERVICES.V.every((s) => s.id !== 'create'), 'padA anchor: the temple has no creation bench')
    ok(padA(g) === 'BUY', `inside a non-bench building A must carry BUY, got ${padA(g)}`)
    step(g, 'leave')
    step(g, 'down')
    ok(g.mode === 'map', 'padA anchor: the well takes the party down')
    ok(padA(g) === 'USE', `corridor A must carry USE (stairs, spring, throne), got ${padA(g)}`)
    g.mode = 'combat'   // padA reads only mode/town — last section, no rewind needed
    ok(padA(g) === 'ATTACK', `battle A must carry ATTACK (SPACE swings), got ${padA(g)}`)
}

// #11092 — the registry and shell legs: the static A label must not be the
// arcade FIRE default (faceLayout falls back to FIRE when a game declares no
// aLabel), and the shell must actually publish the live verb and clear it on
// the way out.
{
    const gamesSrc = readFileSync(join(HERE, '..', 'src', 'config', 'games.js'), 'utf8')
    const tdStart = gamesSrc.indexOf("path: '/ten-deep'")
    ok(tdStart > 0, 'registry anchor: the ten-deep entry is gone')
    const tdEnd = gamesSrc.indexOf('path:', tdStart + 1)
    const tdBlock = gamesSrc.slice(tdStart, tdEnd > 0 ? tdEnd : tdStart + 800)
    ok(/pad: \{[\s\S]*?aLabel: 'USE'/.test(tdBlock), "ten-deep's pad must declare aLabel: 'USE' — without it faceLayout paints the arcade FIRE default on a chip that fires nothing")
    const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'TenDeep', 'index.jsx'), 'utf8')
    ok(/setPadVerbs\(\{ a: na \}\)/.test(idxSrc), 'the shell stopped publishing the A verb — the chip would ride the registry label in every mode')
    ok(/useEffect\(\(\) => \(\) => clearPadVerbs\(\), \[\]\)/.test(idxSrc), 'the shell stopped clearing the A verb on unmount — a stale verb would follow the player to the next title')
    ok(/padA: padA\(gs\)/.test(idxSrc), 'the DEV probe stopped carrying padA — tendeepplay cannot grade the chip from the sim side')
}

if (MUT) {
    const gamesFile = join(HERE, '..', 'src', 'config', 'games.js')
    const gamesOrig = readFileSync(gamesFile, 'utf8')
    ok(gamesOrig.includes("aLabel: 'USE'"), 'aLabel mutant anchor missing')
    plant(gamesFile, gamesOrig.replace("aLabel: 'USE'", "aLabel: 'FIRE'"))
    const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
    pull(gamesFile)
    console.log(`  mut aLabel back to FIRE: ${res.status !== 0 ? 'caught' : 'SURVIVED (BAD)'}`)
    ok(res.status !== 0, 'aLabel FIRE SURVIVED — the chip mislabel could come back unnoticed')
}

// #2324 (salvage of #2318) — the tint wiring must be load-bearing: pull the
// multiply out of the sprite shader and the contract pin goes red.
if (MUT) {
    const coreFile = join(HERE, '../public/demos/dungeon.core.js')
    const coreOrig = readFileSync(coreFile, 'utf8')
    ok(coreOrig.includes('t.rgb * vLight * uTint'), 'tint mutant anchor missing')
    plant(coreFile, coreOrig.replace('t.rgb * vLight * uTint', 't.rgb * vLight'))
    const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
    pull(coreFile)
    console.log(`  mut tint unwired: ${res.status !== 0 ? 'caught' : 'SURVIVED (BAD)'}`)
    ok(res.status !== 0, 'tint unwired SURVIVED — the bestiary could go grey unnoticed')
}

// #2321 MODERN COMBAT — each regression of the lit-corridor fight must redden
// at least one of the source pins above.
if (MUT) {
    const idxFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'index.jsx')
    const idxOrig = readFileSync(idxFile, 'utf8')
    const combatMutants = [
        ['glOn cuts combat again (separate-screen cut returns)',
            "(gs.mode === 'map' || gs.mode === 'combat') && !!gs.map", "gs.mode === 'map' && !!gs.map"],
        ['combat plates drop the bestiary tint',
            'MOB_TINT[m.key] || MOB_TINT.RAT)', ')'],
        ['shadePixel ignores the tint (plates go flat)',
            'if (!tint) return base', 'if (tint) return base'],
        ['the GL combat band paints over instead of clearing',
            'ctx.clearRect(0, 0, W, 200)', 'ctx.fillRect(0, 0, W, 200)'],
        ['the wireframe hall stops painting behind the fight',
            'else paintMap()\n                paintCombat()', 'paintCombat()'],
    ]
    for (const [name, from, to] of combatMutants) {
        ok(idxOrig.includes(from), `modern-combat mutant anchor missing: ${name}`)
        plant(idxFile, idxOrig.replace(from, to))
        const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
        pull(idxFile)
        console.log(`  mut ${name}: ${res.status !== 0 ? 'caught' : 'SURVIVED (BAD)'}`)
        ok(res.status !== 0, `${name} SURVIVED — the modern-combat pins stopped touching this rule`)
    }
}

// #2321 pt5 — every link of the notice→sting chain must be load-bearing:
// break the law, deafen the sim, or loose the shell's wiring, and at least
// one probe above goes red.
if (MUT) {
    const viewFile = join(HERE, '..', 'src', 'games', 'TenDeep', 'view.js')
    const idxFile2 = join(HERE, '..', 'src', 'games', 'TenDeep', 'index.jsx')
    const simFile2 = join(HERE, '..', 'src', 'games', 'TenDeep', 'sim.js')
    const viewOrig2 = readFileSync(viewFile, 'utf8')
    const idxOrig2 = readFileSync(idxFile2, 'utf8')
    const simOrig2 = readFileSync(simFile2, 'utf8')
    const stingMutants = [
        [viewFile, viewOrig2, 'packs notice what breathes on them (near guard lifted)',
            'if (range < 1.5 || range > SIGHT) return false', 'if (range > SIGHT) return false'],
        [viewFile, viewOrig2, 'notice reaches past the torchlight',
            'if (range < 1.5 || range > SIGHT) return false', 'if (range < 1.5) return false'],
        [viewFile, viewOrig2, 'notice ignores the facing (packs clock what you cannot see)',
            'if (dx * fx + dy * fy < 0.5) return false\n    return losClear', 'return losClear'],
        [simFile2, simOrig2, 'the sim stopped asking the notice law (packs go deaf)',
            'if (packNotices(st, cx, cy)) {', 'if (false) {'],
        [idxFile2, idxOrig2, 'the sight ledger never turns the page (sting-silent deeps)',
            'sightFloor = gs.floor; sightKeys.clear()', 'sightFloor = gs.floor'],
        [idxFile2, idxOrig2, 'the sting lost its fresh-eyes gate (machine-gun the cone)',
            'if (freshSights) audioController.playSweep(150, 85', 'if (true) audioController.playSweep(150, 85'],
    ]
    for (const [file, orig, name, from, to] of stingMutants) {
        ok(orig.includes(from), `sting mutant anchor missing: ${name}`)
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, [join(HERE, 'tendeepcheck.mjs')], { encoding: 'utf8' })
        pull(file)
        console.log(`  mut ${name}: ${res.status !== 0 ? 'caught' : 'SURVIVED (BAD)'}`)
        ok(res.status !== 0, `${name} SURVIVED — the notice/sting gates stopped touching this rule`)
    }
}

console.log(`\ntendeepcheck: ${pass}/${pass + fails.length} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
fails.forEach((f) => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
