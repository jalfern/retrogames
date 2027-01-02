// britanniacheck — proves BRITANNIA boots its world and its rules hold,
// without a browser (#1128 M1): the original data decodes byte-perfect,
// Britannia's shape is intact, the eight moongates are real inland places,
// foot/ship block rules are consistent, and the pilgrimage is winnable.
// Prove-it-can-fail: break a threshold (e.g. landMin) or tamper WORLD.MAP.

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { inflateRawSync } from 'node:zlib'
import { plant, pull } from './lib/mutateguard.mjs'
import { zipRead, makeWorld, findStars, isSea, isLand, isRock, MAPW, MAP_BYTES } from '../src/games/Britannia/britmap.js'
import { WX, WX_EPOCH, SNOW_LINE, stormNight, weatherAt, flashAt, flashOnset, isFrozen, reliefBias, ROCK, SHADOW_D, SHADOW_MAX, UPLIFT_MAX, SUMMIT, windOf, driftOf, windNow, WX_WIND_NAME } from '../src/games/Britannia/weather.js'
import { AMB, AMB_CELL, CELL_DRIFT, ambientAt, rollOf, flockOf, flightOf, progressOf } from '../src/games/Britannia/ambient.js'
import { FACES, faceFor, walkFrame, drawAvatar, MATES } from '../src/games/Britannia/avatar.js'
import { WARP_LEN, WARP_PEAK, warpActive, warpFlash, warpSwapAt, warpRing, warpMotes } from '../src/games/Britannia/warp.js'
import { MOONS, PHASES, DAY_TICKS, moonPhase, moonName, phaseLit, PHASE_FLAVOR, gateFlavor, routeDest, ROUTE_OFFSET } from '../src/games/Britannia/moons.js'
import { shadeAt, mixHex, builtPalette, cobbleBlock, TERR, stoneGrain, stoneMottle, worldNoise, TILE } from '../src/games/Britannia/tiles.js'
import { TOWN_R, FLAT as TOWN_FLAT, townScore, hasCottage, stepVoice } from '../src/games/Britannia/towns.js'
import { decodeCon, decodeRecord, CON_TERR, FLAT } from '../src/games/Britannia/ega.js'
import { SWELL_TILE, SWELL_PH, PH_T, crest, crestLane, foam, landSides, foamPatches, SPLAT, splatIntensity, dimples, splashStrikes, SPLAT_GAP, ROUGH_MEMORY, seaRough, crestGain, foamGain, SAIL_DRAG, shipCd, SURF_FLOOR, surfVoice, surfDue } from '../src/games/Britannia/swell.js'
import { SHRINE_DIST, AVATARS, shrineTitle, shrineSpot, plotShrines } from '../src/games/Britannia/shrines.js'
import { plotVillage, cottageSeed, villageTriples, KEEP_RING, PLAZA_MIN_TS, doorFace, townToast, nearestGateIndex, lampLit, roofShade } from '../src/games/Britannia/village.js'
import { plotWalls, wallTriples, openTriples } from '../src/games/Britannia/walls.js'
import { HULL_MAX, STRAIN_STORM, strain, wear, repair, nearestCoast, GROAN_GAP, sailState } from '../src/games/Britannia/hull.js'
import { START_GOLD, FARE, TRIBUTE, payToll, tribute, moorReach } from '../src/games/Britannia/purse.js'
import { PARTY, REST, WAKE_CAP, pushWake, resetWake, memberState } from '../src/games/Britannia/company.js'
import { flowRows, wrapLines } from '../src/games/Britannia/hud.js'

// Prove-it-can-fail mutants (#1876): --mutate-shrine shrinks SHRINE_DIST to 1
// (sanctums onto the gate's approach ring), --mutate-block deletes the foot
// refusal at the sanctum. Either must redden the child suite; the guard rewinds
// the tree on every exit path.
// #1829 hazard adds three more: --mutate-hull-zero zeroes the storm strain
// (back to a harmless sea), --mutate-hull-sky drops the storm-sky requirement
// (rain starts eating hulls), --mutate-founder deletes the founder branch
// (the pilgrim drowns instead of washing ashore).
const ARGS = process.argv.slice(2)
const MUT = {
    '--mutate-shrine': { target: 'src/games/Britannia/shrines.js', from: 'export const SHRINE_DIST = 2', to: 'export const SHRINE_DIST = 1', name: 'SHRINE_DIST 2->1' },
    '--mutate-block': { target: 'src/games/Britannia/index.jsx', from: "} else if (shrineBlock.has(nx + ',' + ny)) {", to: '} else if (false) {', name: 'sanctum refusal deleted' },
    '--mutate-hull-zero': { target: 'src/games/Britannia/hull.js', from: 'export const STRAIN_STORM = 0.5', to: 'export const STRAIN_STORM = 0', name: 'storm strain zeroed' },
    '--mutate-hull-sky': { target: 'src/games/Britannia/hull.js', from: 'if (wx !== WX.STORM) return 0', to: 'if (false) return 0', name: 'storm-sky requirement dropped' },
    '--mutate-founder': { target: 'src/games/Britannia/index.jsx', from: 'if (S.hull <= 0 && S.worn <= 0) {', to: 'if (false) {', name: 'founder branch deleted' },
    // #2345 purse: --mutate-toll-free makes boarding free again (the gap the
    // stage closes, re-opened); --mutate-purse-hollow empties the starting
    // bounty; --mutate-tithe-mint lets the tithe mint gold past the cap.
    '--mutate-toll-free': { target: 'src/games/Britannia/index.jsx', from: 'if (!toll.paid) {', to: 'if (false) {', name: 'boarding toll refusal deleted' },
    '--mutate-purse-hollow': { target: 'src/games/Britannia/purse.js', from: 'export const START_GOLD = 250', to: 'export const START_GOLD = 0', name: 'starting purse emptied' },
    '--mutate-tithe-mint': { target: 'src/games/Britannia/purse.js', from: 'return Math.min(START_GOLD, g + TRIBUTE)', to: 'return g + TRIBUTE', name: 'tithe minting past the cap' },
    '--mutate-moor-drift': { target: 'src/games/Britannia/purse.js', from: 'return g >= FARE ? 1 : 2', to: 'return 1', name: 'the light-purse boat drifting back to the waterline' },
    '--mutate-sail-locked': { target: 'src/games/Britannia/hull.js', from: 'return w <= 0 ? 0 : w === 1 ? 1 : 2', to: 'return w <= -1 ? 0 : w === 1 ? 1 : 2', name: 'a sail frozen full under a becalmed sky' },
    // #2494 village: --mutate-village-block deletes the cottage refusal (the
    // ghost-town relapse the stage exists to fix); --mutate-village-flood
    // seeds a cottage on EVERY plaza tile — the anti-stranding pin must see a
    // gate lose its ring to the sprawl.
    '--mutate-village-block': { target: 'src/games/Britannia/index.jsx', from: "} else if (villageBlock.has(nx + ',' + ny)) {", to: '} else if (false) {', name: 'cottage refusal deleted' },
    // POLISH walls: flat-law dropped (stone on sea and forest), and the gate
    // sealed (wall with no opening strands every plaza).
    '--mutate-wall-flat': { target: 'src/games/Britannia/walls.js', from: 'const wallable = ringTiles(gate.x, gate.y).filter(([x, y]) => FLAT.has(terrainAt(x, y)))', to: 'const wallable = ringTiles(gate.x, gate.y)', name: 'walls sit on any terrain' },
    '--mutate-wall-noopen': { target: 'src/games/Britannia/walls.js', from: "const walls = new Set(wallable.filter(([x, y]) => x + ',' + y !== openK).map(([x, y]) => x + ',' + y))", to: "const walls = new Set(wallable.map(([x, y]) => x + ',' + y))", name: 'gate sealed — no opening in the ring' },
    '--mutate-village-flood': { target: 'src/games/Britannia/village.js', from: 'if (cottageSeed(x, y) >= 40) continue', to: 'if (false) continue', name: 'cottage seed law flooded' },
    // #2499 door/footstep: --mutate-door-blind ignores the gate (every door
    // faces east — the plaza-facing law gone); --mutate-door-flip points a
    // vertical door away from its gate; --mutate-stone-grass steals the
    // plaza's stone tick back to the grass mutter.
    '--mutate-door-blind': { target: 'src/games/Britannia/village.js', from: 'const dx = d(gate.x, c.x), dy = d(gate.y, c.y)', to: 'const dx = 1, dy = 0', name: 'door faces ignore the gate' },
    '--mutate-door-flip': { target: 'src/games/Britannia/village.js', from: "return dy >= 0 ? 's' : 'n'", to: "return dy >= 0 ? 'n' : 's'", name: 'vertical doors look away from the gate' },
    '--mutate-stone-grass': { target: 'src/games/Britannia/towns.js', from: 'export const stepVoice = (ts, tick) => ts > 0', to: 'export const stepVoice = (ts, tick) => ts > 99', name: 'plaza stone trampled back to grass' },
    '--mutate-captain-echo': { target: 'src/games/Britannia/index.jsx', from: "audioController.playTone(300, 0.09, 'square', 0.10)\n                    audioController.playTone(190, 0.16, 'square', 0.10)", to: "audioController.playSweep(96, 60, 0.14, 'square', 0.16)", name: 'the captain stealing the chapel thud back' },
    // scout #11729: --mutate-toast-stomp lifts the free-slot guard at the sky
    // site — ambient chatter stomps a live teaching word again (the scout leg's
    // 'Thou enterest the town by its gate.' dying under the rain line).
    '--mutate-toast-stomp': { target: 'src/games/Britannia/index.jsx', from: "if (S.toast <= 0) {\n                    if (sky === WX.RAIN) { S.toast = 110; S.toastMsg = 'Rain sweeps low over the moor.' }", to: "if (S.toast <= 99999) {\n                    if (sky === WX.RAIN) { S.toast = 110; S.toastMsg = 'Rain sweeps low over the moor.' }", name: 'ambient chatter stomps a live teaching word again' },
    // #2499 greetings/lamps/roofs: one greeting for all towns, a village
    // where every lamp is shuttered, and a shelf of identical flat roofs
    // each undo one of the polish laws.
    '--mutate-toast-same': { target: 'src/games/Britannia/village.js', from: 'export const townToast = (gi) => TOWN_TOASTS[((gi % TOWN_TOASTS.length) + TOWN_TOASTS.length) % TOWN_TOASTS.length]', to: 'export const townToast = (gi) => TOWN_TOASTS[0]', name: 'all eight towns greet with one line' },
    '--mutate-lamp-dark': { target: 'src/games/Britannia/village.js', from: 'export const lampLit = (tx, ty) => cottageSeed(tx, ty) % 3 !== 0', to: 'export const lampLit = (tx, ty) => false', name: 'every lamp shuttered — the town dies at nightfall' },
    '--mutate-roof-flat': { target: 'src/games/Britannia/village.js', from: 'export const roofShade = (tx, ty) => cottageSeed(tx, ty) % 2', to: 'export const roofShade = (tx, ty) => 0', name: 'one shade for every roof — the shingle variance is gone' },
    // #5242 stone grain: --mutate-stone-flat re-flattens the slabs (coverage
    // red), --mutate-stone-stamp seeds every tile alike (variety red),
    // --mutate-stone-relief leans the wedge uphill (slope red).
    '--mutate-stone-flat': { target: 'src/games/Britannia/tiles.js', from: 'export function stoneGrain(tx, ty, v = 3) {', to: 'export function stoneGrain(tx, ty, v = 3) {\n    if (true) return { cracks: [], chips: [], wedge: null, crackC: "#000", chipC: "#fff", midC: "#000" }', name: 'the stone slabs go flat concrete again' },
    '--mutate-stone-stamp': { target: 'src/games/Britannia/tiles.js', from: 'let x = hash2(tx, ty, 21 + i) * TILE\n        let y = 1 + hash2(tx, ty, 25 + i) * (TILE - 2)', to: 'let x = hash2(0, 0, 21 + i) * TILE\n        let y = 1 + hash2(0, 0, 25 + i) * (TILE - 2)', name: 'every stone tile stamps the same crack' },
    '--mutate-stone-relief': { target: 'src/games/Britannia/tiles.js', from: 'wedge = { x: gx < 0 ? 0 : TILE / 2, y: 0, w: TILE / 2, h: TILE, a }', to: 'wedge = { x: gx < 0 ? TILE / 2 : 0, y: 0, w: TILE / 2, h: TILE, a }', name: 'the relief wedge leans uphill' },
    '--mutate-stone-mottle': { target: 'src/games/Britannia/tiles.js', from: 'export function stoneMottle(tx, ty) {', to: 'export function stoneMottle(tx, ty) {\n    return [0, 0, 0, 0]', name: 'the stone body goes flat again' },
    // #4487 mountains: --mutate-rock-free re-opens the peaks (the gap this stage
    // closes); --mutate-rock-hill makes hills impassable too — hills must stay walk.
    '--mutate-rock-free': { target: 'src/games/Britannia/index.jsx', from: '} else if (isRock(v)) {', to: '} else if (false) {', name: 'mountains made walkable' },
    '--mutate-rock-hill': { target: 'src/games/Britannia/britmap.js', from: 'export const isRock = v => v === 3', to: 'export const isRock = v => v === 3 || v === 4', name: 'hills made impassable' },
    // #4491 company: --mutate-party-lone sends the Avatar back out alone (the
    // gap this stage closes); --mutate-wake-heels folds every companion onto
    // the leader's own tile — the strung-out file collapses into a heap.
    '--mutate-party-lone': { target: 'src/games/Britannia/company.js', from: 'export const PARTY = 3', to: 'export const PARTY = 0', name: 'the Avatar walks alone again' },
    '--mutate-wake-heels': { target: 'src/games/Britannia/company.js', from: 'const slot = wake.length - 1 - (who + 1)', to: 'const slot = wake.length - 1', name: 'every companion trampling the Avatar\'s heels' },
    // #13424 (gap Britannia#0): --mutate-hud-k unreads the phone factor in the
    // bar (the 4.6px gap re-opened); --mutate-hud-nowrap and --mutate-toast-nowrap
    // drop the flow/wrap law — items and words run off the plate.
    '--mutate-hud-k': { target: 'src/games/Britannia/index.jsx', from: 'const K = uiK\n            const tx = Math.max(16, ins.left)', to: 'const K = 1\n            const tx = Math.max(16, ins.left)', name: 'the HUD bar stops reading the phone factor' },
    '--mutate-hud-nowrap': { target: 'src/games/Britannia/hud.js', from: 'if (rows[rows.length - 1].length > 0 && x + gap + w > maxWidth) {', to: 'if (false) {', name: 'the HUD flow never wraps — items run off the plate' },
    '--mutate-toast-nowrap': { target: 'src/games/Britannia/hud.js', from: 'if (cur && widthOf(next) > maxW) { lines.push(cur); cur = wd } else cur = next', to: 'cur = next', name: 'the toast never wraps — the words run off the plate' },
}
const mutKey = Object.keys(MUT).find(k => ARGS.includes(k))
if (mutKey) {
    const m = MUT[mutKey]
    const src = readFileSync(m.target, 'utf8')
    if (!src.includes(m.from)) { console.log('FAIL  mutate target line not found'); process.exit(1) }
    plant(m.target, src.replace(m.from, m.to))
    const kid = spawnSync(process.execPath, ['scripts/britanniacheck.mjs'], { encoding: 'utf8' })
    pull(m.target)
    const fails = (kid.stdout.match(/^FAIL/gm) || []).length
    const red = kid.status !== 0 && fails > 0
    console.log(`${red ? 'PASS' : 'FAIL'}  mutant ${m.name} reddened the suite (${fails} FAIL lines, child exit ${kid.status})`)
    process.exit(red ? 0 : 1)
}

const path = 'public/games/ultima4.jsdos'
let fails = 0
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) fails++ }

const buf = readFileSync(path)
const zip = await zipRead(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))

ok(!!zip['WORLD.MAP'], 'WORLD.MAP found in ultima4.jsdos')
ok(zip['WORLD.MAP'] && zip['WORLD.MAP'].length === MAP_BYTES, `WORLD.MAP inflates to ${MAP_BYTES} bytes (got ${zip['WORLD.MAP'] && zip['WORLD.MAP'].length})`)

// byte-perfect check of the game's own inflate against node's reference zlib
const entries = []
{
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
    let eocd = -1
    for (let i = buf.length - 22; i >= 0; i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break } }
    const count = dv.getUint16(eocd + 10, true)
    let off = dv.getUint32(eocd + 16, true)
    for (let n = 0; n < count; n++) {
        const nl = dv.getUint16(off + 28, true), el = dv.getUint16(off + 30, true), cm = dv.getUint16(off + 32, true)
        entries.push([new TextDecoder().decode(buf.subarray(off + 46, off + 46 + nl)), dv.getUint32(off + 42, true)])
        off += 46 + nl + el + cm
    }
}
const world = makeWorld(zip['WORLD.MAP'])
const ref = inflateRawSync(buf.subarray(
    (() => {
        const [, lho] = entries.find(([n]) => n === 'WORLD.MAP')
        const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
        return 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true) + lho
    })()))
let diff = 0
for (let i = 0; i < MAP_BYTES; i++) if (zip['WORLD.MAP'][i] !== ref[i]) diff++
ok(diff === 0, `game inflate is byte-perfect vs node zlib (diff ${diff})`)

// Britannia's shape: border is all ocean, land ratio plausible
let borderBad = 0, land = 0
for (let i = 0; i < MAPW; i++) {
    for (const [x, y] of [[i, 0], [i, MAPW - 1], [0, i], [MAPW - 1, i]]) if (!isSea(world.get(x, y))) borderBad++
}
for (let y = 0; y < MAPW; y++) for (let x = 0; x < MAPW; x++) if (!isSea(world.get(x, y))) land++
const landFrac = land / (MAPW * MAPW)
ok(borderBad === 0, `map border is all ocean (${borderBad} bad tiles)`)
ok(landFrac > 0.25 && landFrac < 0.75, `land fraction ${(landFrac * 100).toFixed(1)}% in 25..75`)

// moongates: 8 detected, inland, mutually far apart
const { gates } = findStars(world)
ok(gates.length === 8, `8 moongates detected (got ${gates.length})`)
ok(gates.every(g => !isSea(world.get(g.x, g.y))), 'all gates stand on land')
let close = 0
for (let i = 0; i < gates.length; i++) for (let j = i + 1; j < gates.length; j++) {
    if ((gates[i].x - gates[j].x) ** 2 + (gates[i].y - gates[j].y) ** 2 < 22 * 22) close++
}
ok(close === 0, 'gates mutually >=22 tiles apart')

// rules: from gate I, foot BFS roams the continent... and the sea is one
// connected ocean (ships go anywhere the water goes). Gates near towns sit
// inland; the sea check uses a true coast tile (open ocean + adjacent land).
const wrap = v => ((v % MAPW) + MAPW) % MAPW
const bfs = (sx, sy, passable) => {
    const seen = new Set([sx + ',' + sy])
    const q = [[sx, sy]]
    while (q.length) {
        const [x, y] = q.pop()
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = wrap(x + dx), ny = wrap(y + dy)
            const k = nx + ',' + ny
            if (seen.has(k) || !passable(world.get(nx, ny))) continue
            seen.add(k); q.push([nx, ny])
        }
    }
    return seen
}
const inland = bfs(gates[0].x, gates[0].y, v => !isSea(v))
ok(inland.size > 500, `foot can roam ${inland.size} land tiles from gate I`)
let coast = null
for (let y = 0; y < MAPW && !coast; y++) {
    for (let x = 0; x < MAPW && !coast; x++) {
        if (isSea(world.get(x, y)) && !isSea(world.get(x + 1, y))) coast = [x, y]
    }
}
let seaFrac = 0
if (coast) {
    const water = bfs(coast[0], coast[1], isSea)
    seaFrac = water.size / (MAPW * MAPW - land)
    ok(seaFrac > 0.8, `the ocean is one connected sea (${(seaFrac * 100).toFixed(1)}% of all water from any coast)`)
} else {
    ok(false, 'a coast tile exists (sea meets land)')
}

// winnable (#1862 rewrite): the old gate was vacuous — it added a gate per
// loop no matter what the network said. Honest version: rides obey tonight's
// offset on the wheel. A new-moon pilgrim (+1) chains seven moonlit rides and
// visits all 8 exactly once; and full-moon rides (+4) alone reach only the
// diametric pair — the wheel means something, the pilgrimage spans nights.
{
    const chain = [0]
    for (let ride = 0; ride < 7; ride++) chain.push(routeDest(chain[chain.length - 1], 0, 8))
    ok(new Set(chain).size === 8, 'winnable: seven moonlit rides at new moon visit all 8 gates exactly once')
    const fullOrbits = [0, 1, 2, 3].map(g => new Set([g, routeDest(g, 4, 8)]))
    ok(fullOrbits.every(o => o.size === 2) && new Set(fullOrbits.flatMap(o => [...o])).size === 8,
        'full-moon rides alone reach exactly the four diametric pairs — reach comes from the wheel, not a free picker')
}

// weather (#1135): a deterministic sky, latitude-correct precipitation, lightning
// only at night inside storms, one flash per strike, and skies that drift.
// Prove-it-can-fail: flip SNOW_LINE or the night window in weather.js.
ok(isFrozen(SNOW_LINE - 1) && !isFrozen(SNOW_LINE), `snow line exact at y=${SNOW_LINE}`)
ok(weatherAt(100, 100, 3000) === weatherAt(100, 100, 3000) && weatherAt(100, 100, 3000, 7) === weatherAt(100, 100, 3000, 7), 'weather deterministic per place+time+seed')
let snowSouth = 0, rainNorth = 0, clearCnt = 0, wetCnt = 0, tot = 0
for (let y = 0; y < MAPW; y += 8) for (let x = 0; x < MAPW; x += 8) for (let ep = 0; ep < 6; ep++) {
    const w = weatherAt(x, y, ep * 1440 + 7)
    tot++
    if (w === WX.CLEAR) clearCnt++
    else wetCnt++
    if (w === WX.SNOW && y >= SNOW_LINE) snowSouth++
    if (w === WX.RAIN && y < SNOW_LINE) rainNorth++
}
const clearFrac = clearCnt / tot
ok(snowSouth === 0 && rainNorth === 0, `snow only north, rain only south (${snowSouth} stray snow, ${rainNorth} stray rain)`)
ok(clearFrac > 0.45 && clearFrac < 0.85, `sky mostly clear but not always (${(clearFrac * 100).toFixed(1)}% clear over 6 epochs)`)
ok(wetCnt > tot * 0.1, `weather reaches most of the land over time (${(wetCnt / tot * 100).toFixed(1)}% wet samples)`)
let stuck = 0
for (let i = 0; i < 40; i++) {
    const set = new Set()
    for (let ep = 0; ep < 24; ep++) set.add(weatherAt((i * 37) % MAPW, (i * 53) % MAPW, ep * 1440 + 13))
    if (set.size === 1) stuck++
}
ok(stuck === 0, 'the sky drifts: no spot stays under one weather for 24 epochs')
let badFlash = 0, flashSeen = 0, dayFlash = 0, onset = 0, multiPeak = 0
for (let y = 8; y < MAPW; y += 8) for (let x = 8; x < MAPW; x += 8) {
    if (weatherAt(x, y, 1800) !== WX.STORM) continue
    for (let b = 0; b < 4; b++) {
        let peaks = 0
        for (let t = b * 90; t < b * 90 + 90; t++) {
            const f = flashAt(x, y, t, 0.5)
            if (f > 0) { flashSeen++; if (!stormNight(0.5)) badFlash++ }
            if (f >= 1) peaks++
            if (flashOnset(x, y, t, 0.5)) onset++
            if (flashAt(x, y, t, 0.1) > 0) dayFlash++
        }
        if (peaks > 1) multiPeak++
    }
}
ok(flashSeen > 0 && badFlash === 0, `lightning strikes at night in storms (${flashSeen} flash frames)`)
ok(dayFlash === 0, 'no lightning during the day')
ok(onset > 0 && multiPeak === 0, `each strike flashes exactly once (${onset} thunder cues scheduled)`)

// fronts (#1135, speed made variable by #1853): the sky rides west-to-east
// on a seeded pressure wind of 0..3 regions per epoch, so a weather cell keeps
// its kind as it travels: the pattern sampled at (x, y, t0) must reappear at
// (x + 16*dd, y, t1), dd = drift(t0→t1) measured in booked (literal) wind.
// Prove-it-can-fail: freeze the drift in weather.js (driftOf -> 0) or flatten
// windOf to a constant and these gates go red.
{
    // expected wind BOOKED HERE as literals — re-deriving it from weather.js
    // would let a mutant pick its own target (#1822 lesson).
    const litHash3 = (a, b, c) => {
        let h = (a * 374761393 + b * 668265263 + c * -1640531527) | 0
        h = (h ^ (h >>> 13)) * 1274126177
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296
    }
    const litWind = (e, sd = 0) => {
        const h = litHash3(e, 17, ((sd ^ 0x9e37) * 2654435761) | 0)
        return h < 0.4 ? 1 : h < 0.75 ? 2 : h < 0.9 ? 0 : 3
    }
    const litDrift = (t, sd = 0) => {
        const n = Math.floor(t / WX_EPOCH)
        let d = 0
        if (n >= 0) for (let e = 0; e < n; e++) d += litWind(e, sd)
        else for (let e = n; e < 0; e--) d += litWind(e, sd)
        return d
    }
    let invBad = 0, invTot = 0, moved = 0
    const WINDOWS = [[137, 137 + WX_EPOCH], [2000, 2000 + 2 * WX_EPOCH], [33333, 33333 + 3 * WX_EPOCH]]
    for (let y = 8; y < MAPW; y += 16) for (let x = 8; x < MAPW - 160; x += 16) for (const [t0, t1] of WINDOWS) {
        const dd = litDrift(t1, 0) - litDrift(t0, 0)
        if (dd > 0) moved++
        invTot++
        if (weatherAt(x, y, t0, 0) !== weatherAt(x + 16 * dd, y, t1, 0)) invBad++
    }
    ok(invBad === 0 && moved > 0, `fronts ride east on the wind: the pattern moves exactly drift(t0→t1) regions (${invTot - invBad}/${invTot} samples hold, ${moved} of them riding a moving epoch)`)
    let ride = 0, rideBad = 0
    for (let y = 8; y < MAPW; y += 8) for (let x = 8; x < MAPW - 48; x += 8) for (let b = 1; b < 16; b++) {
        if (flashAt(x, y, b * 90, 0.5) < 1) continue
        ride++
        const dd = litWind(Math.floor((b * 90) / WX_EPOCH), 0)
        if (weatherAt(x + 16 * dd, y, b * 90 + WX_EPOCH, 0) !== WX.STORM) rideBad++
    }
    ok(ride > 0 && rideBad === 0, `lightning rides with its storm: one epoch on, the cell its wind carried it east of is still storming (${ride} strikes, ${rideBad} lost storms)`)

    // the pressure wind itself (#1853)
    const modSpeeds = new Set(), litSpeeds = new Set()
    for (let e = 0; e < 80; e++) { modSpeeds.add(windOf(e, 0)); litSpeeds.add(litWind(e, 0)) }
    ok(modSpeeds.size >= 3 && litSpeeds.size >= 3, `the pressure cycle varies: ${modSpeeds.size} distinct winds in 80 epochs (module ${[...modSpeeds].sort().join('/')} / booked ${[...litSpeeds].sort().join('/')})`)
    let agreeBad = 0, monoBad = 0
    for (let sd = 0; sd < 6; sd++) {
        let prev = -1
        for (let e = 0; e < 80; e++) {
            if (windOf(e, sd) !== litWind(e, sd)) agreeBad++
            const d = driftOf(e * WX_EPOCH + 7, sd)
            if (d < prev) monoBad++
            prev = d
        }
    }
    ok(agreeBad === 0, `weather.js winds match the booked pressure series (6 seeds x 80 epochs)`)
    ok(monoBad === 0, 'drift is monotone east: the sky never blows backward')
    const naive = (t, sd = 0) => { let d = 0; for (let e = 0; e < Math.floor(t / WX_EPOCH); e++) d += windOf(e, sd); return d }
    let memBad = 0, memN = 0
    for (const t of [1, 1439, 1440, 70000, 432111, 999983]) for (const sd of [0, 3, 42]) { memN++; if (driftOf(t, sd) !== naive(t, sd)) memBad++ }
    ok(memBad === 0, `memoized drift equals the naive sum up to a million ticks (${memN} probes)`)
    let negBad = 0
    for (let sd = 0; sd < 3; sd++) {
        let acc = 0
        for (let e = -1; e >= -12; e--) { acc += windOf(e, sd); if (driftOf(e * WX_EPOCH, sd) !== -acc) negBad++ }
    }
    ok(negBad === 0, 'memory ticks before epoch 0 integrate backward honestly (swell memory crosses zero)')
    let stepBad = 0
    for (let e = -6; e < 6; e++) if (driftOf((e + 1) * WX_EPOCH, 2) - driftOf(e * WX_EPOCH, 2) !== windOf(e, 2)) stepBad++
    ok(stepBad === 0, 'each epoch adds exactly its wind to the drift, across zero')
    ok(WX_WIND_NAME.join(',') === 'BECALMED,STEADY,FRESH,GALE' && windNow(0, 0) === windOf(0, 0) && windNow(WX_EPOCH - 1, 0) === windOf(0, 0),
        'the HUD wind names are booked and windNow reads the current epoch')
    {
        const idx = readFileSync('src/games/Britannia/index.jsx', 'utf8')
        ok(/const wind = windNow\(S\.tick, S\.seed\)/.test(idx), 'index.jsx: the shell reads the live wind each tick')
        ok(/WX_WIND_NAME\[S\.wind\]/.test(idx) && /S\.wind === 1 \? ''/.test(idx), 'index.jsx: the HUD names the wind only when it is not the steady baseline')
        ok(/A gale! The fronts race east\./.test(idx) && /A high settles — the fronts stall\./.test(idx), 'index.jsx: gale and becalmed shifts are toasted')
        ok(/wind: S\.wind, windName: WX_WIND_NAME\[S\.wind\], drift: driftOf\(S\.tick, S\.seed\)/.test(idx), 'index.jsx: the harness can watch wind and drift under the Avatar')
    }
}

// rain shadow (#1135): fronts ride west-to-east, so rock is a wind barrier —
// the leeward (east) side of a ridge dries out, the windward (west) side gets
// uplift, the bias decays with distance, oceans cast nothing, and the shell
// feeds the real WORLD.MAP into the sky. Prove-it-can-fail: zero reliefBias
// (or flip its signs) and the orientation/conversion/storm gates go red.
{
    const ridge = rx => (x, y) => (x === rx ? ROCK : 0)
    const flat = () => 0
    const RX = 100
    ok(reliefBias(100, 100, null) === 0 && weatherAt(100, 100, 3000, 5) === weatherAt(100, 100, 3000, 5, null),
        'no terrain passed = exactly the old drift field (all 4-arg callers unchanged)')
    ok(reliefBias(RX, 50, ridge(RX)) === SUMMIT && reliefBias(RX + 4, 50, ridge(RX)) < 0 && reliefBias(RX - 4, 50, ridge(RX)) > 0,
        'orientation: summit lifts, east of a ridge is dry (leeward), west is wet (windward)')
    let monoS = true, monoU = true
    for (let d = 1; d < SHADOW_D; d++) {
        if (Math.abs(reliefBias(RX + d + 1, 50, ridge(RX))) >= Math.abs(reliefBias(RX + d, 50, ridge(RX)))) monoS = false
        if (Math.abs(reliefBias(RX - d - 1, 50, ridge(RX))) >= Math.abs(reliefBias(RX - d, 50, ridge(RX)))) monoU = false
    }
    ok(monoS && monoU && reliefBias(RX + SHADOW_D + 1, 50, ridge(RX)) === 0,
        `the bias decays with distance and dies past ${SHADOW_D} tiles (linear falloff both sides)`)
    const twin = (x, y) => (x === RX - 4 || x === RX + 4 ? ROCK : 0)
    ok(reliefBias(RX, 50, twin) === 0, 'rock equidistant on both sides cancels: no shadow in a valley between twins')
    ok(reliefBias(50, 50, flat) === 0 && reliefBias(171, 23, flat) === 0,
        'sea casts no shadow (flat terrain biases nothing anywhere)')
    ok(reliefBias(120, 50, ridge(RX)) === reliefBias(120, 50, ridge(RX)), 'rain shadow deterministic per place+terrain')
    let dry = 0, wetBack = 0
    for (let d = 1; d <= SHADOW_D; d++) for (let ep = 0; ep < 320; ep++) {
        const t = ep * 37 + 11
        const base = weatherAt(RX + d, 50, t, 3)
        const wx = weatherAt(RX + d, 50, t, 3, ridge(RX))
        if (base !== WX.CLEAR && wx === WX.CLEAR) dry++
        if (base === WX.CLEAR && wx !== WX.CLEAR) wetBack++
    }
    ok(dry > 0 && wetBack === 0, `the shadow actually dries land (${dry} fronts turned clear east of the ridge; ${wetBack} impossible reversals)`)
    let windWet = 0, windDry = 0
    for (let d = 1; d <= SHADOW_D; d++) for (let ep = 0; ep < 240; ep++) for (let sd = 0; sd < 24; sd++) {
        const t = ep * 41 + 7
        const base = weatherAt(RX - d, 50, t, sd)
        const wx = weatherAt(RX - d, 50, t, sd, ridge(RX))
        if (base === WX.CLEAR && wx !== WX.CLEAR) windWet++
        if (base !== WX.CLEAR && wx === WX.CLEAR) windDry++
    }
    ok(windWet > 0 && windDry === 0, `the windward face actually wets (${windWet} fronts lifted into rain; ${windDry} impossible dryings)`)
    let stormEastBase = 0, stormEastShadow = 0, stormWest = 0
    for (let ep = 0; ep < 480; ep++) {
        const t = ep * 23 + 5
        if (weatherAt(RX + 1, 50, t, 9) === WX.STORM) stormEastBase++
        if (weatherAt(RX + 1, 50, t, 9, ridge(RX)) === WX.STORM) stormEastShadow++
        if (weatherAt(RX - 1, 50, t, 9, ridge(RX)) === WX.STORM) stormWest++
    }
    ok(stormEastBase > 0 && stormEastShadow === 0,
        `the first leeward tile never storms (base saw ${stormEastBase} storms there; shadow keeps it at ${stormEastShadow})`)
    ok(stormWest > 0, `storms do reach the windward face (${stormWest} windward storms)`)
    let flashE = 0
    for (let ep = 0; ep < 240; ep++) if (flashOnset(RX + 1, 50, ep * 29 + 3, 0.5, 9, ridge(RX))) flashE++
    ok(flashE === 0, 'no lightning in the rain shadow (no storm, no strike)')
    let rockTiles = 0, bites = 0, holdFar = 0, farTot = 0
    const rockWrap = (x, y) => world.get(x, y)
    for (let y = 0; y < MAPW; y += 3) for (let x = 0; x < MAPW; x += 3) if (world.get(x, y) === ROCK) rockTiles++
    for (let y = 8; y < MAPW; y += 4) for (let x = 8; x < MAPW; x += 1) {
        const b = reliefBias(x, y, rockWrap)
        if (b === 0) { farTot++; if (weatherAt(x, y, 7777, 3, rockWrap) === weatherAt(x, y, 7777, 3)) holdFar++ }
        else if (weatherAt(x, y, 7777, 3, rockWrap) !== weatherAt(x, y, 7777, 3)) bites++
    }
    ok(rockTiles > 0, `Britannia has rock to block the wind (${rockTiles * 9} rock tiles sampled)`)
    ok(bites > 0 && holdFar === farTot,
        `real Britannia: the sky changes where ridges stand (${bites} altered cells) and never does where they don't (${farTot - holdFar}/${farTot} far cells moved)`)
    const wsrc = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/const terrainAt = \(x, y\) => \(world \? world\.get\(x, y\) : 0\)/.test(wsrc), 'index.jsx: the real WORLD.MAP is the terrain the sky reads')
    ok(/weatherAt\(S\.x, S\.y, S\.tick, S\.seed, terrainAt\)/.test(wsrc), 'index.jsx: the avatar sky is terrain-aware')
    ok(/flashAt\(S\.x, S\.y, S\.tick, tod\(\), S\.seed, terrainAt\)/.test(wsrc) && /flashOnset\(S\.x, S\.y, S\.tick, tod\(\), S\.seed, terrainAt\)/.test(wsrc), 'index.jsx: lightning obeys the shadow too')
    ok(/shadow: reliefBias\(S\.x, S\.y, terrainAt\)/.test(wsrc), 'index.jsx: the harness can see the shadow under the Avatar')
}

// ambient life (#1135): birds wheel over the moors and fish break at sea, so
// the land never feels empty — deterministic, habitat-correct (never birds on
// the water, never fish on the hills), riding the same west-to-east wind as
// the fronts, no starved cells over a long horizon, coasts livelier than open
// ocean, and flocks that cross their cell instead of flickering in place.
// Prove-it-can-fail: swap the land/sea gate in ambient.js, drop the coast
// bias, freeze driftCells (coverage goes red), or freeze progressOf.
{
    ok(ambientAt(100, 100, 1, false, 500) === ambientAt(100, 100, 1, false, 500) &&
        ambientAt(100, 100, 1, false, 500, 9) === ambientAt(100, 100, 1, false, 500, 9),
        'ambient deterministic per place+time+seed')
    let seedShift = 0
    for (let e = 0; e < 40; e++) {
        const x = (e * 13) % MAPW, y = (e * 29) % MAPW, t = e * 97 + 5
        const terr = world.get(x, y)
        if (ambientAt(x, y, terr, terr === 0, t, 0) !== ambientAt(x, y, terr, terr === 0, t, 5)) seedShift++
    }
    ok(seedShift > 3, `seed changes the wildlife (${seedShift}/40 cells differ)`)

    const cellCentre = (cx, cy) => [cx * AMB_CELL + AMB_CELL / 2, cy * AMB_CELL + AMB_CELL / 2]
    const NCELL = MAPW / AMB_CELL
    let birdSea = 0, fishLand = 0
    const landCells = [], coastCells = [], openCells = []
    for (let cy = 0; cy < NCELL; cy++) for (let cx = 0; cx < NCELL; cx++) {
        const [wx, wy] = cellCentre(cx, cy)
        const terr = world.get(wx, wy)
        if (terr === 0) {
            const coast = !isSea(world.get(wx + 1, wy)) || !isSea(world.get(wx - 1, wy)) || !isSea(world.get(wx, wy + 1)) || !isSea(world.get(wx, wy - 1))
            ;(coast ? coastCells : openCells).push([wx, wy])
        } else landCells.push([wx, wy])
        for (let k = 0; k < 8; k++) {
            const t = k * CELL_DRIFT + 7
            const a = ambientAt(wx, wy, terr, terr === 0 && (!isSea(world.get(wx + 1, wy)) || !isSea(world.get(wx - 1, wy)) || !isSea(world.get(wx, wy + 1)) || !isSea(world.get(wx, wy - 1))), t, 0)
            if (a === AMB.BIRD && terr === 0) birdSea++
            if (a === AMB.FISH && terr !== 0) fishLand++
        }
    }
    ok(birdSea === 0 && fishLand === 0, `habitat correct: birds only on land, fish only at sea (${birdSea} gulls-on-hill, ${fishLand} fish-on-moor)`)

    let starved = 0
    for (const [wx, wy] of landCells) {
        let seenBird = false
        for (let k = 0; k < 64; k++) if (ambientAt(wx, wy, 1, false, k * CELL_DRIFT + 3, 0) === AMB.BIRD) { seenBird = true; break }
        if (!seenBird) starved++
    }
    ok(landCells.length > 200 && starved === 0, `no moor waits forever: every land cell gets birds within 64 drift steps (${landCells.length} cells, ${starved} starved)`)
    let fishless = 0
    for (const [wx, wy] of openCells) {
        let seenFish = false
        for (let k = 0; k < 64; k++) if (ambientAt(wx, wy, 0, false, k * CELL_DRIFT + 3, 0) === AMB.FISH) { seenFish = true; break }
        if (!seenFish) fishless++
    }
    ok(openCells.length > 100 && fishless === 0, `open ocean gets callers too: every sea cell sees fish within 64 drift steps (${openCells.length} cells, ${fishless} fishless)`)

    let coastFish = 0, openFish = 0, tot = 0
    for (const [wx, wy] of coastCells) for (let k = 0; k < 64; k++) if (ambientAt(wx, wy, 0, true, k * CELL_DRIFT + 3, 0) === AMB.FISH) coastFish++
    for (const [wx, wy] of openCells) for (let k = 0; k < 64; k++) if (ambientAt(wx, wy, 0, false, k * CELL_DRIFT + 3, 0) === AMB.FISH) openFish++
    {
        const cr = coastFish / Math.max(1, coastCells.length * 64), or = openFish / Math.max(1, openCells.length * 64)
        ok(cr > or + 0.1, `shallows are livelier: ${(cr * 100).toFixed(1)}% fishy at the coast vs ${(or * 100).toFixed(1)}% on the open sea`)
    }
    tot = 0
    let busyBird = 0, busyFish = 0, seaTot = 0
    for (let cy = 0; cy < NCELL; cy++) for (let cx = 0; cx < NCELL; cx++) {
        const [wx, wy] = cellCentre(cx, cy)
        const terr = world.get(wx, wy)
        const coast = terr === 0 && (!isSea(world.get(wx + 1, wy)) || !isSea(world.get(wx - 1, wy)) || !isSea(world.get(wx, wy + 1)) || !isSea(world.get(wx, wy - 1)))
        const a = ambientAt(wx, wy, terr, coast, 1234, 0)
        if (terr === 0) { seaTot++; if (a === AMB.FISH) busyFish++ }
        else { tot++; if (a === AMB.BIRD) busyBird++ }
    }
    const bb = busyBird / tot, bf = busyFish / seaTot
    ok(bb > 0.15 && bb < 0.8, `one glance at the moors shows life but not a plague (${(bb * 100).toFixed(1)}% of land cells with birds)`)
    ok(bf > 0.02 && bf < 0.6, `the sea is mostly calm, rarely dead (${(bf * 100).toFixed(1)}% of sea cells with fish)`)

    let rideBad = 0, rideTot = 0
    for (let cy = 0; cy < NCELL; cy++) for (let cx = 4; cx < NCELL - 4; cx++) for (const k of [1, 2, 3]) {
        rideTot++
        if (rollOf(cx * AMB_CELL + 4, cy * AMB_CELL + 4, 137, 0) !== rollOf(cx * AMB_CELL + 4 + AMB_CELL * k, cy * AMB_CELL + 4, 137 + k * CELL_DRIFT, 0)) rideBad++
    }
    ok(rideBad === 0, `wildlife rides the wind: the roll at (x, t) reappears at (x+8k, t+k*drift) (${rideTot - rideBad}/${rideTot} samples hold)`)

    ok(progressOf(5) < progressOf(6) && progressOf(CELL_DRIFT - 1) > progressOf(CELL_DRIFT - 2) && progressOf(CELL_DRIFT) === 0, 'progress sweeps the flock west-to-east once per cell-life, then resets')
    {
        let dir = 0, probe = null
        for (let cy = 0; cy < NCELL && !dir; cy++) for (let cx = 0; cx < NCELL && !dir; cx++) {
            const [wx, wy] = cellCentre(cx, cy)
            const f = flockOf(wx, wy, 0, 0)
            if (f.dir === 1 && f.n >= 3) { dir = 1; probe = [wx, wy] }
        }
        ok(!!probe && flightOf(probe[0], probe[1], 100, 0) > flightOf(probe[0], probe[1], 20, 0), 'flocks fly across their cell — a dir=1 flock is further east later in its life')
    }
    {
        const f1 = flockOf(100, 100, 500), f2 = flockOf(100, 100, 500)
        ok(f1.n === f2.n && f1.dir === f2.dir && f1.n >= 3 && f1.n <= 5, 'flock size is deterministic and plausible (3..5 birds)')
        const seen = new Set()
        for (let cy = 0; cy < NCELL; cy++) for (let cx = 0; cx < NCELL; cx++) seen.add(flockOf(cx * AMB_CELL + 4, cy * AMB_CELL + 4, 0, 0).dir)
        ok(seen.has(1) && seen.has(-1), 'some flocks ride the wind east, some fly against it (not a one-direction wallpaper)')
    }

    {
        const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
        ok(/const amb = ambAt\(S\.x, S\.y, S\.tick, S\.seed\)/.test(src), 'index.jsx: step() listens for wildlife under the Avatar')
        ok(/audioController\.playTone\(2280/.test(src) && /audioController\.playNoise\(0\.14, 0\.05\)/.test(src), 'index.jsx: bird chirps and fish splashes sound when the wildlife arrives')
        ok((src.match(/drawAmbient/g) || []).length === 3, 'index.jsx: ambient life is drawn in play and in attract (one definition, two call sites)')
        ok(/ambient: AMB_NAME\[S\.amb\]/.test(src), 'index.jsx: the harness can see the wildlife over the Avatar')
    }
}

// walk sprites (#1135): 4 facings x 3 frames of a procedurally drawn Avatar,
// provable headless with a recording ctx — a facing that never turns, legs
// that never stride, a back view that shows its face, or a left that is not
// the right's mirror all fail here. Prove-it-can-fail: draw a circle always.
const rec = () => {
    const ops = []
    let tx = 0, ty = 0, sc = 1
    return {
        ops,
        save() {}, restore() {}, beginPath() {}, closePath() {}, fill() {}, stroke() {},
        translate(x, y) { tx += x * sc; ty += y },
        scale(x) { sc *= x },
        moveTo(x, y) { ops.push(`M${(x * sc + tx).toFixed(1)},${(y + ty).toFixed(1)}`) },
        lineTo(x, y) { ops.push(`L${(x * sc + tx).toFixed(1)},${(y + ty).toFixed(1)}`) },
        arc(x, y, r) { ops.push(`C${(x * sc + tx).toFixed(1)},${(y + ty).toFixed(1)}:${r}`) },
        fillRect(x, y, w, h) { ops.push(`R${(x * sc + tx).toFixed(1)},${(y + ty).toFixed(1)},${w},${h}`) },
        set fillStyle(v) { ops.push(`k${v}`) },
        get fillStyle() { return '#000' },
        lineWidth: 1,
    }
}
const sprite = (face, frame, bob = 0) => { const r = rec(); drawAvatar(r, face, frame, bob); return r.ops.join('|') }
ok(FACES.length === 4 && ['down', 'left', 'right', 'up'].every(f => FACES.includes(f)), 'the Avatar has four facings')
ok(faceFor(-1, 0) === 'left' && faceFor(1, 0) === 'right' && faceFor(0, -1) === 'up' && faceFor(0, 1) === 'down', 'faceFor maps every cardinal press to its facing')
ok(walkFrame(0, false) === 0 && walkFrame(1, true) === 2 && walkFrame(2, true) === 1 && walkFrame(3, true) === 2, 'a walk cycle is idle + two striding frames, alternating')
const sigs = [0, 1, 2].map(f => sprite('down', f))
ok(sigs[0] !== sigs[1] && sigs[1] !== sigs[2] && sigs[0] !== sigs[2], 'the three frames are visibly different sprites (not one pose re-stamped)')
ok(sprite('down', 1, 2) !== sprite('down', 1, 0), 'bob actually moves the sprite (the walk has spring, not a frozen stamp)')
ok(!sprite('up', 1).includes('#e8c89a'), 'the back view shows hair, never a face')
ok(sprite('down', 0).includes('#e8c89a') && sprite('left', 0).includes('#e8c89a'), 'front and profile views show the face')
ok(sprite('left', 1) !== sprite('right', 1), 'left and right profiles are distinct drawings')
{
    const negX = s => s.split('|').map(op => {
        if (op[0] === 'k') return op
        const parts = op.slice(1).split(',')
        parts[0] = (-parseFloat(parts[0])).toFixed(1)
        return op[0] + parts.join(',')
    }).join('|')
    ok(negX(sprite('left', 1)) === sprite('right', 1), 'the profile is one drawing mirrored, not two drifting art assets')
}
ok(sprite('down', 1) === sprite('down', 1) && sprite('up', 2) === sprite('up', 2), 'sprites are deterministic (same facing+frame, same pixels)')
{
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/S\.face = faceFor\(dx, dy\)/.test(src) && /S\.anim\+\+/.test(src), 'index.jsx: walking turns the Avatar (face + anim update on every land move)')
    ok(/drawAvatar\(ctx, S\.face, walkFrame\(/.test(src), 'index.jsx: the hero renders through the sprite, not a single bobbing blob')
    ok(/face: S\.face, frame:/.test(src), 'index.jsx: face/frame exposed to the harness so bots can watch the walk')
    ok(/pad\.b \|\| pad\.start\) \{ S\.dismissed = S\.gate; S\.gate = -1 \}/.test(src) && /gi !== S\.dismissed/.test(src) && /if \(gi < 0\) S\.dismissed = -1/.test(src), 'index.jsx: a cancelled moongate stays cancelled until thee walk away (B no longer locks the pilgrim beside the gate)')
}

// fellowship grounding (#4732): every walker carries a contact shadow and the
// hero wears a cream foot-ring, so the party sits IN the frame and "where am I"
// answers at a glance. Classic CON-sheet mode must stay period-clean.
{
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/const footShadow = /.test(src), 'index.jsx: the fellowship has a foot-shadow routine')
    ok(/rgba\(10,12,20,0\.16\)/.test(src) && /rgba\(10,12,20,0\.26\)/.test(src),
        'the contact shadow is two-part (softener + core) — one flat disc would float as much as nothing')
    ok(/if \(!classicOn\) footShadow\(\)/.test(src), 'index.jsx: companions are grounded under their feet')
    ok(/if \(!classicOn\) \{\s*footShadow\(\)/.test(src), 'index.jsx: the hero is grounded too')
    ok(/rgba\(232,224,200,0\.40\)/.test(src) && /ctx\.ellipse\(0, 12, 9\.5, 3\.4/.test(src),
        'the hero carries the cream foot-ring — a marker in the HUD\'s own warm ink')
    const grounded = src.match(/footShadow\(\)/g) || []
    ok(grounded.length >= 2, `both the hero and the mates call it (${grounded.length} call sites)`)
    {
        const lines = src.split('\n')
        const ungated = lines.flatMap((l, i) => (l.includes('footShadow()') &&
            !l.includes('classicOn') && !lines.slice(Math.max(0, i - 2), i).some(p => p.includes('!classicOn')) ? [i + 1] : []))
        ok(ungated.length === 0, `every grounding call sits behind the classic-mode gate (ungated at lines ${ungated.join(',') || 'none'})`)
    }
}

// moongate warp (#1135): the signature action is now a short deterministic
// journey, not an instant cut — the world whites out, the position swaps on the
// single hidden peak frame, and the Avatar is held still the whole time.
// Prove-it-can-fail: make warpSwapAt true at age 0 (an instant cut), freeze the
// white-out, or let the ring stop growing — the peak/swap/ring gates go red.
{
    ok(warpActive(0) && warpActive(WARP_LEN - 1) && !warpActive(WARP_LEN) && !warpActive(-1),
        `a warp is active for exactly WARP_LEN ticks (0..${WARP_LEN - 1})`)
    let rampOk = true, fallOk = true
    for (let a = 0; a < WARP_PEAK; a++) if (!(warpFlash(a) < warpFlash(a + 1))) rampOk = false
    for (let a = WARP_PEAK; a < WARP_LEN; a++) if (!(warpFlash(a) >= warpFlash(a + 1))) fallOk = false
    ok(rampOk && fallOk, 'the white-out ramps up to the peak then fades (a journey, not a blink)')
    ok(warpFlash(0) === 0 && Math.abs(warpFlash(WARP_PEAK) - 1) < 1e-9 && warpFlash(WARP_LEN - 1) < 0.12 && warpFlash(WARP_LEN) === 0,
        `the white-out is 0 at the start, full (1.0) at the peak, near-zero at the end (peak age ${WARP_PEAK})`)
    ok(!warpSwapAt(0) && !warpSwapAt(WARP_PEAK - 1) && warpSwapAt(WARP_PEAK) && warpSwapAt(WARP_LEN - 1) && !warpSwapAt(WARP_LEN),
        'the position swap is only the white-out peak — never the first frame (no instant cut)')
    ok(warpFlash(WARP_PEAK) >= 0.99, 'the swap is hidden: the peak frame is a full white-out')
    const r0 = warpRing(0), r1 = warpRing(Math.floor(WARP_LEN / 2)), r2 = warpRing(WARP_LEN - 1)
    ok(!!r0 && !!r2 && r1.r > r0.r && r2.r > r1.r && r0.a > 0 && r2.a > 0,
        'the portal ring opens wide over the journey (radius grows, stays visible)')
    ok(warpRing(-1) === null && warpRing(WARP_LEN) === null, 'no ring outside the warp window')
    const m1 = warpMotes(10, 3, 7), m2 = warpMotes(10, 3, 7)
    const same = m1.length === m2.length && m1.every((m, i) => m.x === m2[i].x && m.y === m2[i].y && m.a === m2[i].a && m.sz === m2[i].sz)
    ok(m1.length === 42 && same, 'the light motes are deterministic (same age+gate+seed, same burst)')
    ok(m1.every(m => m.a >= 0 && m.a <= 1 && Math.abs(m.x) < 200 && Math.abs(m.y) < 160), 'the motes stay on screen and alpha is in [0,1]')
    ok(warpMotes(-1, 3, 7).length === 0 && warpMotes(WARP_LEN, 3, 7).length === 0, 'no motes outside the warp window')
    ok(warpMotes(5, 3, 7).some(m => m.a > 0) && warpMotes(WARP_LEN - 2, 3, 7).every(m => m.a < 0.3), 'the burst thins out toward the arrival')
}

// wiring: the warp is what the pilgrim actually sees, and the old instant cut is gone
{
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/S\.warp = \{ dest, t0: S\.tick, swapped: false \}/.test(src), 'index.jsx: choosing a gate starts a warp (S.warp), not an instant teleport')
    ok(/if \(!S\.warp\.swapped && warpSwapAt\(age\)\)/.test(src), 'index.jsx: the position swaps only under warpSwapAt (the hidden peak)')
    const teleIdx = src.indexOf('S.x = g.x; S.y = g.y; S.ship = false')
    const swapIdx = src.indexOf('warpSwapAt(age)')
    ok(teleIdx > swapIdx && swapIdx >= 0, 'index.jsx: the teleport sits after warpSwapAt(age) — inside the peak, not the menu')
    ok(/if \(age >= WARP_LEN\) S\.warp = null/.test(src), 'index.jsx: the warp ends and releases the Avatar after WARP_LEN ticks')
    ok(/warpRing\(age\)/.test(src) && /warpMotes\(age, S\.warp\.dest, S\.seed\)/.test(src) && /warpFlash\(age\)/.test(src), 'index.jsx: the swirl, the motes and the white-out are all drawn')
    ok(/warping: !!S\.warp, warpFlash:/.test(src), 'index.jsx: the harness can see a warp in flight')
    const menuA = (src.split('if (pad.a) {')[1] || '').split('if (pad.b')[0] || ''
    ok(!/S\.x = g\.x; S\.y = g\.y; S\.ship = false/.test(menuA), 'index.jsx: the gate menu no longer cuts to the destination on the spot')
}

// moon flavor (#1135): every gate bears one of the eight virtue-moons and the
// sky shows tonight's phase, cycled once per in-world day so the menu can't lie
// about the moon it claims to follow.
{
    ok(MOONS.length === 8 && new Set(MOONS).size === 8 && PHASES.length === 8,
        'eight named moons and eight moon phases (the original wheel)')
    ok([0, 1, 2, 3, 4, 5, 6, 7].every(g => MOONS.includes(moonName(g))) && new Set([0, 1, 2, 3, 4, 5, 6, 7].map(moonName)).size === 8,
        'the eight gates carry eight distinct moons')
    ok(moonPhase(0) === 0 && moonPhase(DAY_TICKS - 1) === 0 && moonPhase(DAY_TICKS) === 1 && moonPhase(DAY_TICKS * 8) === 0,
        'the phase rolls once per in-world day and cycles the full wheel')
    let mono = true
    for (let p = 0; p <= 4; p++) if (phaseLit(p) !== p / 4) mono = false
    ok(mono && phaseLit(0) === 0 && phaseLit(4) === 1 && Math.abs(phaseLit(2) - 0.5) < 1e-9 && Math.abs(phaseLit(7) - 0.25) < 1e-9,
        'the disc lit-fraction runs new→full→new with the phase (0, .25, .5, .75, 1, .75, .5, .25)')
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/moonPhase\(S\.tick\)/.test(src) && /the \$\{PHASES\[ph\]\} rules the sky/.test(src),
        'index.jsx: the gate menu names tonight\'s moon phase from the world clock')
    ok(/\$\{ROMAN\[i\]\} — \$\{shrineTitle\(i\)\}/.test(src), 'index.jsx: each menu row names its shrine by virtue-moon, not "gate N" (#1876: the moon now speaks as its shrine)')
    ok(/whirls thee to the \$\{shrineTitle\(S\.warp\.dest\)\.toLowerCase\(\)\}, where \$\{AVATARS\[S\.warp\.dest\]\} standeth of old/.test(src),
        'index.jsx: the arrival toast keeps a named destination — shrine and keeper (the slice did not hollow the warp)')
}

// gate-menu phase flavor + hover chirp (#1135): the menu prints one mood line
// per moon phase — eight distinct lines, each naming the phase it claims, all
// short enough for the 420px panel — and a mouse travelling the rows makes the
// row it crosses chirp, so pointer guests get what the arrows always gave.
// Prove-it-can-fail: make every PHASE_FLAVOR entry the same string (distinct
// red), strip a phase word from one line (self-naming red), delete the hover
// chirp or the pointermove wiring (source pins red).
{
    ok(PHASE_FLAVOR.length === 8 && new Set(PHASE_FLAVOR).size === 8,
        'eight distinct phase-flavor lines (one per phase, no filler copies)')
    ok(PHASE_FLAVOR.every((s, i) => s.toLowerCase().includes(PHASES[i])),
        'every flavor line names the very phase it decorates')
    ok([0, 1, 2, 3, 4, 5, 6, 7].every(p => gateFlavor(p) === PHASE_FLAVOR[p] && gateFlavor(p + 8) === gateFlavor(p) && gateFlavor(-1) === PHASE_FLAVOR[7]),
        'gateFlavor maps the wheel deterministically and wraps both ways')
    const lens = PHASE_FLAVOR.map(s => s.length)
    ok(Math.max(...lens) <= 48 && Math.min(...lens) >= 20,
        `lines fit the 520px panel (longest ${Math.max(...lens)} ≤ 48 chars) and carry some verse (shortest ${Math.min(...lens)} ≥ 20)`)
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/gateFlavor\(ph\)/.test(src), 'index.jsx: the open gate menu prints tonight\'s phase flavor')
    ok(/addEventListener\('pointermove', onMove\)/.test(src) && /S\.hoverRow = row/.test(src),
        'index.jsx: pointer hover over the menu tracks and selects rows')
    ok(/S\.sel = row; audioController\.playTone\(420/.test(src),
        'index.jsx: hovering onto a new row chirps (audio parity with the arrows)')
    ok(/hoverRow: S\.gate >= 0 \? S\.hoverRow : -1/.test(src) && /gateFlavor: S\.gate >= 0 \? gateFlavor\(moonPhase\(S\.tick\)\)/.test(src),
        'index.jsx: hover row and tonight\'s flavor ride the harness state (menu closed => -1/empty)')
    ok(/by \+ 29 \* K, 9 \* K/.test(src) && /by \+ 34 \* K\)/.test(src) && /rowTop: 62/.test(src),
        'index.jsx: the phase line + disc share the title row (disc by+29K, caption by+34K) and rows start at by+62K — #1352 no overprint of row I, at the #13388 phone scale')
}

// moon-phase routing (#1862): the gate is no taxi — tonight's moon decides the
// destination. The wheel is a fixed rotation per phase (waxing widens 1,3,5,7;
// full moon rides diameters; waning mirrors), held to shifts 1..n-1 so every
// phase is a derangement. Prove-it-can-fail: ROUTE_OFFSET[4] 4->2 reddens the
// wheel (a); deleting the refusal branch in index.jsx reddens the rule pins (b).
{
    // (a) the wheel itself
    ok(ROUTE_OFFSET.length === 8 && ROUTE_OFFSET.every(o => o >= 1 && o <= 7),
        'the wheel is eight fixed non-zero offsets (no phase routes home)')
    ok(String(ROUTE_OFFSET) === '1,3,5,7,4,7,5,3',
        `the wheel's shape: widens waxing, diameters full, mirrors waning (got ${ROUTE_OFFSET})`)
    let permOk = true, selfOk = true
    for (let p = 0; p < 8; p++) {
        const dests = [0, 1, 2, 3, 4, 5, 6, 7].map(g => routeDest(g, p, 8))
        if (new Set(dests).size !== 8) permOk = false
        if (dests.some((d, g) => d === g)) selfOk = false
    }
    ok(permOk, 'every phase permutes the eight gates (no destination orphaned)')
    ok(selfOk, 'no gate ever routes to itself, at any phase')
    ok(routeDest(3, 4, 8) === 7 && routeDest(7, 4, 8) === 3 && [0, 1, 2, 3].every(g => routeDest(g, 4, 8) === (g + 4) % 8),
        'the full moon rides diameters (I<->V, II<->VI, III<->VII, IV<->VIII)')
    ok(moonPhase(0) === 0 && routeDest(0, moonPhase(DAY_TICKS), 8) !== routeDest(0, moonPhase(0), 8),
        'the road turns with the sky: same gate, next day, different destination')
    ok([0, 1, 2, 3].every(g => routeDest(g, 8, 8) === routeDest(g, 0, 8) && routeDest(g, -1, 8) === routeDest(g, 7, 8)),
        'routeDest wraps the wheel both ways and stays deterministic')
    ok(routeDest(-1, 3, 8) === routeDest(7, 3, 8) && routeDest(9, 3, 8) === routeDest(1, 3, 8),
        'gate indices wrap the circle (no crash, no off-board destination)')
    let shapeOk = true
    for (let n = 2; n <= 8; n++) {
        for (let p = 0; p < 8; p++) {
            const dests = Array.from({ length: n }, (_, g) => routeDest(g, p, n))
            if (new Set(dests).size !== n || dests.some((d, g) => d === g)) shapeOk = false
        }
    }
    ok(shapeOk, 'well-formed derangement for every map size 2..8 (the 1..n-1 clamp holds)')
    // (b) wiring: the refusal, the mark, the probe — all in one seat
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/const routed = routeDest\(S\.gate, moonPhase\(S\.tick\), n\)/.test(src) && /if \(dest === routed\) \{/.test(src),
        'index.jsx: only tonight\'s routed road may begin a warp')
    ok(/refuseth \$\{ROMAN\[dest\]\}.*moon routeth to \$\{ROMAN\[routed\]\} of \$\{moonName\(routed\)\}/.test(src),
        'index.jsx: the refusal names the gate it refuseth AND tonight\'s true road — the wheel gets taught, not hidden')
    ok(/const moonlit = i === routed/.test(src) && /ctx\.arc\(bx \+ 18 \* K, row \+ 17 \* K, 3\.5 \* K/.test(src),
        'index.jsx: the menu marks the moonlit row with a silver disc beside it (scaled by the #13388 phone factor)')
    ok(/tonight's moon routeth hence to \$\{ROMAN\[routed\]\} of \$\{moonName\(routed\)\}/.test(src),
        'index.jsx: the caption names the same routed gate the disc marks (words cannot lie about the wheel)')
    ok(/moonRoute: S\.gate >= 0 \? routeDest\(S\.gate, moonPhase\(S\.tick\), gates\.length\) : -1/.test(src) && /toastMsg: S\.toastMsg/.test(src) && /toast: S\.toast,/.test(src),
        'index.jsx: the harness sees tonight\'s road, the last toast AND the slot countdown (menu closed => -1; #11729 free-slot law is only provable from outside if the slot is visible)')
    const caption = "tonight's moon routeth hence to VIII of Spirituality"
    ok(caption.length * 8 <= 520 - 56, `the route caption fits the 520px box (${caption.length} chars ≈ ${caption.length * 8}px at 13px monospace)`)
    ok(/GM = \{ w: 520, rowTop: 62, pitch: 36, foot: 64 \}/.test(src) &&
        /const bh = \(GM\.rowTop \+ \(gates\.length - 1\) \* GM\.pitch \+ GM\.foot\) \* K/.test(src) &&
        !/GM\.pitch \+ 44/.test(src),
        'index.jsx: the taller box lives in GM.foot alone, scaled by K — pointer handlers read gmBox(), no drifted copies')
    // #13388 (scout round 2): the #1147 portrait letterbox shrank the menu to
    // ~5px text / ~11px tap rows. The tiles keep the band; the menu grows by
    // UI_K_PHONE whenever a coarse pointer fits the canvas under half size.
    // Desktop and landscape (fit >= 0.5) stay K=1, byte-identical.
    {
        ok(/const UI_K_PHONE = 1\.8/.test(src) && /let uiK = 1/.test(src) && /const K = uiK/.test(src),
            'index.jsx: one phone-scale factor, read by the menu paint (K) — no second constant')
        ok(/uiK = IS_TOUCH && containMap\(VIEW_W, VIEW_H, crect\.width, crect\.height\)\.s < 0\.5 \? UI_K_PHONE : 1/.test(src),
            'index.jsx: the scale is the live fit on a coarse pointer under half size — desktop/landscape keep 1')
        ok((src.match(/GM\.rowTop \* uiK/g) || []).length === 2 && (src.match(/GM\.pitch \* uiK/g) || []).length === 2,
            'index.jsx: both pointer handlers (hover + tap) read the SAME scaled row geometry as the paint — selection cannot drift')
        // the phone arithmetic, booked literally beside the module: at 390x844
        // the fit is 390/1280 = 0.3047, so a K=1.8 menu stands ~19.7 CSS px
        // per row and ~9.3 CSS px of row text, inside the 219 px band
        const s = 390 / 1280
        const bh = (62 + 7 * 36 + 64) * 1.8
        ok(bh * s <= 720 * s && 36 * 1.8 * s >= 12 && 17 * 1.8 * s >= 8,
            `phone menu: box ${Math.round(bh * s)}px of the ${Math.round(720 * s)}px band, rows ${(36 * 1.8 * s).toFixed(1)}px, text ${(17 * 1.8 * s).toFixed(1)}px — tap- and read-sized`)
        ok(36 * 1 * s < 12 && 17 * 1 * s < 6,
            'the unscaled menu is the gap this closes: K=1 rows are sub-12px taps and sub-6px text at 390x844')
    }
}

// PHONE HUD/TOAST LAW (#13424, gap Britannia#0): the letterbox fit shrank the
// bar's 15px rows to ~4.6 CSS px and the 18px toast to ~5.5 at 390x844 — the
// purse being charged and the road the moon just named stopped being readable.
// The #13388 factor (uiK) now reads the bar and the toast too: the row text
// lands at 9.3 CSS px, the title at 11.0, the toast at 9.9; the bar FLOWS at
// measured widths (the desktop's absolute x stations would collide at ~2x
// text) and the toast WRAPS instead of running off its plate. The painter runs
// flowRows/wrapLines with the live measureText; this block runs the same laws
// with the booked 0.6em monospace advance and the worst-case strings. Prove-it-
// can-fail: --mutate-hud-k / --mutate-hud-nowrap / --mutate-toast-nowrap.
{
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    const s = 390 / 1280                        // the live fit at 390x844 (booked by #13388)
    const K = 1.8                               // UI_K_PHONE
    const rowPx = 17 * K, titlePx = 20 * K, toastPx = 18 * K
    ok(rowPx * s >= 9 && titlePx * s >= 9 && toastPx * s >= 9,
        `phone HUD: rows ${(rowPx * s).toFixed(1)} CSS px, title ${(titlePx * s).toFixed(1)}, toast ${(toastPx * s).toFixed(1)} — read-sized`)
    ok(15 * s < 5 && 18 * s < 6,
        'the unscaled bar and toast are the gap this closes: ~4.6 / ~5.5 CSS px at 390x844')
    // the booked worst case: the longest wind label, the longest refusal and
    // the longest warp toast, at the 0.6em monospace advance the browser uses
    const wOf = (px) => (t) => t.length * 0.6 * px
    const gap = 14 * K
    const titleW = wOf(titlePx)('BRITANNIA')
    const reserve = wOf(rowPx)('STORM BECALMED') + 32 * K + 16
    const maxWidth = 1280 - 16 - reserve
    const items = [
        { text: 'x:123 y:456', coin: false },
        { text: 'SHIP 20', coin: false },
        { text: '19:00 NIGHT', coin: false },
        { text: 'MOONGATES 0/8', coin: false },
        { text: 'PURSE 250', coin: true },
    ].map((it) => ({ ...it, w: wOf(rowPx)(it.text) + (it.coin ? 26 * K : 0) }))
    const rows = flowRows(items, (it) => it.w, gap, maxWidth, titleW + gap)
    ok(rows.length <= 2, `the worst-case bar flows into ${rows.length} row(s) (<= 2) — the bar never eats the band`)
    ok(rows.every((row) => row.every(({ it, x }) => x + it.w <= maxWidth + 1e-6)),
        'no flowed item crosses the plate — the wind label keeps its right edge')
    ok(rows.flat().length === items.length, 'the flow never drops an item')
    const barH = Math.max(46 * K, 40 * K, 30 * K - 1 + (rows.length - 1) * 24 * K + 12 * K)
    ok(barH * s <= (720 * s) / 3,
        `the two-row bar stands ${(barH * s).toFixed(1)} CSS px of the ${Math.round(720 * s)} px band (under a third)`)
    const maxW = 1280 - 28 * K
    const refusal = 'The waxing crescent refuseth VIII — tonight the moon routeth to VIII of Spirituality.'
    const warp = 'The moon gate whirls thee to the shrine of spirituality, where Naergius standeth of old.'
    for (const msg of [refusal, warp]) {
        const lines = wrapLines(msg, wOf(toastPx), maxW)
        ok(lines.length <= 2 && lines.every((ln) => ln.length * 0.6 * toastPx <= maxW + 1e-6),
            `the toast wraps to ${lines.length} line(s) inside the plate: "${msg.slice(0, 26)}…"`)
        ok(lines.join(' ') === msg, 'the wrap keeps every word — the plate grows, the words do not drop')
    }
    // wiring: the painter reads the same factor and runs these laws
    ok(/import \{ flowRows, wrapLines \} from '\.\/hud\.js'/.test(src) && /const phoneRows = K > 1/.test(src)
        && /flowRows\(\[/.test(src) && /wrapLines\(S\.toastMsg, widthOf, VIEW_W - 28 \* K\)/.test(src),
        'index.jsx: the bar and the toast run the hud.js law with the live measureText, under the same K')
    ok(/const drawHud = \(n\) => \{[\s\S]{0,900}?const K = uiK/.test(src),
        'index.jsx: drawHud reads uiK — the #13388 factor, not a second constant')
    ok(/17 \* K\}px monospace/.test(src) && /18 \* K\}px monospace/.test(src) && /bold \$\{20 \* K\}px monospace/.test(src),
        'index.jsx: the phone row/title/toast fonts scale by K — the booked 9.3 / 11.0 / 9.9 CSS px')
}

// land texture (#1146): the modern tiles shade from a smooth field keyed to
// WORLD position, so the land reads as soft, continuous terrain — never the
// per-pixel salt-and-pepper static, and never a repeating tile stamp. grain =
// fraction of adjacent 16px blocks that differ in shade, sampled at exactly the
// block centers the renderer paints (shadeAt). The old per-block hash sat at
// ~0.6; a smooth field sits far below 0.3, and flattening it to one shade drops
// it toward 0. Prove-it-can-fail: make worldNoise a raw per-block hash (grain ->
// ~0.5) or a constant (grain -> 0) and these go red.
{
    const step = 16, span = 512
    let t = 0, d = 0
    for (let y = 0; y < span; y += step) for (let x = 0; x < span; x += step) {
        const s = shadeAt(x + 8, y + 8)
        if (x + step < span) { t++; if (s !== shadeAt(x + step + 8, y + 8)) d++ }
        if (y + step < span) { t++; if (s !== shadeAt(x + 8, y + step + 8)) d++ }
    }
    const g = d / t
    ok(g < 0.3, `land mottle is smooth, not static: grain ${g.toFixed(2)} (< 0.30)`)
    ok(g > 0.02, `land still varies (not one flat shade): grain ${g.toFixed(2)} (> 0.02)`)
    // and the renderer must actually paint from that field, not a per-tile stamp
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/blockShades\(tx, ty\)/.test(src), 'index.jsx: the modern tile shades come from the world-continuous field (blockShades)')
    ok(!/sheet\[v < 9 \? v : 8\]|tiles\.modern/.test(src), 'index.jsx: no per-tile stamp cache remains for the modern land')
}

// stone grain (#5242): rock and hill are never featureless slabs — every stone
// tile carries seeded crack polylines + chip specks drawn in its own palette
// tones, and the relief wedge darkens the downhill half of the world-noise
// slope. Pure derivation from hash2 + worldNoise, so the gate recomputes the
// slope independently and holds the renderer to it.
// Prove-it-can-fail: --mutate-stone-flat empties the grain (coverage goes
// red), --mutate-stone-stamp seeds every tile alike (variety goes red),
// --mutate-stone-relief flips the wedge uphill (the slope gate goes red).
{
    let covered = 0, tot = 0, slopeBad = 0, detBad = 0
    const firsts = new Set()
    for (let ty = 0; ty < 48; ty += 3) for (let tx = 0; tx < 48; tx += 3) for (const v of [3, 4]) {
        tot++
        const g = stoneGrain(tx, ty, v)
        if (g.cracks.length >= 2 && g.chips.length >= 6 && g.crackC !== g.chipC && g.speckC) covered++
        const f0 = g.cracks[0] && g.cracks[0][0]
        firsts.add(v + ':' + (f0 ? f0[0].toFixed(2) + ',' + f0[1].toFixed(2) : 'none'))
        const again = stoneGrain(tx, ty, v)
        if (JSON.stringify(g) !== JSON.stringify(again)) detBad++
        // the wedge, when the slope is steep enough, must sit downhill of it
        const wx = tx * TILE + TILE / 2, wy = ty * TILE + TILE / 2
        const gx = worldNoise(wx + 24, wy) - worldNoise(wx - 24, wy)
        const gy = worldNoise(wx, wy + 24) - worldNoise(wx, wy - 24)
        const steep = Math.max(Math.abs(gx), Math.abs(gy))
        if (steep > 0.05) {
            const horiz = Math.abs(gx) >= Math.abs(gy)
            const downhill = horiz ? (gx < 0 ? 0 : TILE / 2) : (gy < 0 ? 0 : TILE / 2)
            const got = g.wedge ? (horiz ? g.wedge.x : g.wedge.y) : null
            if (got !== downhill) slopeBad++
        } else if (g.wedge) slopeBad++
    }
    let mottBad = 0, mottFlat = 0
    for (let ty = 0; ty < 48; ty += 3) for (let tx = 0; tx < 48; tx += 3) {
        const m = stoneMottle(tx, ty)
        if (JSON.stringify(m) !== JSON.stringify(stoneMottle(tx, ty))) mottBad++
        for (const a of m) if (Math.abs(a) > 0.13 + 1e-9) mottBad++
        if (m.every(a => Math.abs(a) < 0.02)) mottFlat++
    }
    ok(mottBad === 0, `stone mottle deterministic and clamped to +-0.13 (${mottBad} bad)`)
    ok(mottFlat < tot * 0.2, `stone mottle is never all-flat (${mottFlat}/${tot} flat stone tiles)`)
    ok(covered === tot, `every stone tile carries grain: ${covered}/${tot} with cracks+chips in palette tones`)
    ok(firsts.size > tot * 0.9, `stone grain never repeats a stamp (${firsts.size}/${tot} distinct crack starts)`)
    ok(detBad === 0, `stone grain is deterministic per tile (${tot - detBad}/${tot} samples hold)`)
    ok(slopeBad === 0, `the relief wedge leans downhill of the noise slope (${tot - slopeBad}/${tot} samples hold)`)
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/stoneGrain\(tx, ty, v\)/.test(src), 'index.jsx: the modern stone tiles paint the grain field')
    ok(/stoneMottle\(tx, ty\)/.test(src), 'index.jsx: the modern stone tiles paint the mottle body')
    ok(/if \(v === 3 \|\| v === 4\)/.test(src), 'index.jsx: grain rides stone only — grass, sea and town keep their surfaces')
}

// coastal swell (#1135): the sea is never flat static color — a plane of
// swells rides west-to-east (the same wind the fronts drift on), foam gathers
// only where land holds the water back, swells with every passing crest, and
// breaks into seeded speckles hugging the right land edge.
// Prove-it-can-fail: set PH_T = 0 in swell.js (the ride/east gates go red),
// drop the coast gate in foam() (open-ocean foam goes red), swap the 'e'/'w'
// clusters in foamPatches() (the edge gate goes red).
{
    ok(crest(40, 60, 500) === crest(40, 60, 500) && crestLane(40, 60, 3) === crestLane(40, 60, 3),
        'swells deterministic per place+time+lane-seed')
    ok(PH_T < 0, `phase falls as ticks rise at fixed x (PH_T=${PH_T.toFixed(5)}) => crests run east, with the wind`)
    let rideBad = 0, rideTot = 0
    for (let ty = 0; ty < 64; ty += 5) for (let tx = 0; tx < 64; tx += 3) for (const k of [1, 2, 3]) {
        rideTot++
        if (Math.abs(crest(tx, ty, 137) - crest(tx + k, ty, 137 + k * SWELL_TILE)) > 1e-6) rideBad++
    }
    ok(rideBad === 0, `swells ride east: the crest at (x, t) reappears at (x+k, t+k*${SWELL_TILE}) (${rideTot - rideBad}/${rideTot} samples hold)`)
    ok(Math.abs(crest(40, 60, 300) - crest(40, 60, 300 + Math.round(SWELL_TILE / SWELL_PH))) < 1e-6 &&
        Math.abs(crest(40, 60, 307) - crest(40, 60, 313)) > 1e-3,
        'the swell field is periodic (~48 ticks) but not frozen between repeats')
    let cmin = 1, cmax = 0
    for (let ty = 0; ty < 96; ty += 7) for (let tx = 0; tx < 96; tx += 5) for (let tt = 0; tt < SWELL_TILE; tt += 3) {
        const c = crest(tx, ty, tt + 5)
        if (c < cmin) cmin = c
        if (c > cmax) cmax = c
    }
    ok(cmin < 0.15 && cmax > 0.55, `the sea visibly breathes: crest band spans ${cmin.toFixed(2)}..${cmax.toFixed(2)} (not flat, not all crest)`)
    let lmin = 99, lmax = 0
    for (let i = 0; i < 200; i++) {
        const l = crestLane(i % 60, (i * 7) % 60, 0)
        if (l < lmin) lmin = l
        if (l > lmax) lmax = l
    }
    ok(lmin >= 6 && lmax <= 26 && lmax - lmin > 8, `crest lanes vary tile to tile (${lmin.toFixed(1)}..${lmax.toFixed(1)}) so the sea never paints in lockstep`)
    let foamSea = 0
    for (let i = 0; i < 300; i++) if (foam(i % 97, (i * 13) % 97, false, i * 5, i % 7) > 0) foamSea++
    ok(foamSea === 0, `open ocean never foams (${foamSea} foaming mid-sea tiles)`)
    let vanish = 0
    for (let i = 0; i < 300; i++) if (foam(i % 97, (i * 13) % 97, true, i * 5, i % 7) < 0.25) vanish++
    ok(vanish === 0, 'shore foam is always there (never vanishes entirely)')
    let pulseBad = 0, pulseTot = 0
    for (let tx = 0; tx < 40; tx += 3) for (let ty = 0; ty < 40; ty += 5) {
        let fmin = 1, fmax = 0
        for (let tt = 0; tt < SWELL_TILE * 2; tt++) {
            const st = foam(tx, ty, true, tt, 0)
            if (st < fmin) fmin = st
            if (st > fmax) fmax = st
        }
        pulseTot++
        if (fmax - fmin < 0.2) pulseBad++
    }
    ok(pulseBad === 0, `foam swells as crests pass at every shore tile (${pulseTot} tiles all pulsing >0.2)`)
    let monoBad = 0
    for (let i = 0; i < 120; i++) {
        const tx = i % 41, ty = 7 + (i * 3) % 37
        for (let a = 0; a < 24; a++) for (let b = 0; b < 24; b++) {
            const ca = crest(tx, ty, a * 2), cb = crest(tx, ty, b * 2)
            const fa = foam(tx, ty, true, a * 2, 3), fb = foam(tx, ty, true, b * 2, 3)
            if (ca < cb - 1e-9 && fa > fb + 1e-9) monoBad++
        }
    }
    ok(monoBad === 0, 'foam tracks the swell: a bigger crest is never a thinner line')
    let coastSeen = 0, openSeen = 0
    for (let y = 0; y < MAPW; y += 4) for (let x = 0; x < MAPW; x += 4) {
        if (!isSea(world.get(x, y))) continue
        if (landSides(x, y, world).length) coastSeen++
        else openSeen++
    }
    ok(coastSeen > 50 && openSeen > 50, `Britannia has both coast and open sea for the renderer (${coastSeen} coast, ${openSeen} open sampled)`)
    const p1 = foamPatches(50, 60, 'e', 100, 0, 0.8)
    const p2 = foamPatches(50, 60, 'e', 100, 0, 0.8)
    ok(p1.length === p2.length && p1.every((p, i) => p.x === p2[i].x && p.y === p2[i].y && p.sz === p2[i].sz && p.a === p2[i].a),
        'foam speckles deterministic (same tile+side+time+seed, same blobs)')
    ok(p1.length >= 4 && p1.length <= 8, `a shore edge carries a plausible scatter (${p1.length} blobs)`)
    ok(foamPatches(50, 60, 'e', 100, 0, 0).length === 0, 'no speckles without foam strength')
    ok(p1.every(p => p.x >= 0 && p.x <= 32 && p.y >= 0 && p.y <= 32 && p.a > 0 && p.a <= 1 && p.sz >= 1),
        'every speckle sits inside its tile with a sane size and alpha')
    {
        const edgeOf = s => s === 'e' ? ['x', 20] : s === 'w' ? ['x', 0] : s === 's' ? ['y', 20] : ['y', 0]
        let edgeBad = 0
        for (const s of ['n', 's', 'e', 'w']) for (let i = 0; i < 12; i++) {
            const [axis, lo] = edgeOf(s)
            for (const p of foamPatches(i * 3 + 1, i * 5 + 2, s, i * 7, 0, 0.7)) {
                if (p[axis] < lo - p.sz || p[axis] > lo + 12 + p.sz) edgeBad++
            }
        }
        ok(edgeBad === 0, 'foam hugs the land side: every blob sits against the edge it belongs to')
    }
    ok(JSON.stringify(p1) !== JSON.stringify(foamPatches(50, 60, 'e', 100, 4, 0.8)), 'seed changes the foam scatter')
    {
        const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
        ok(/crest\(tx, ty, t\)/.test(src) && /foamPatches\(tx, ty, sd, t, S\.seed, st\)/.test(src), 'index.jsx: ocean tiles paint crest lines and shore foam in drawTile')
        ok(/landSides\(tx, ty, world\)/.test(src), 'index.jsx: foam lands only on edges with real land beside them')
        ok(/swell: crest\(S\.x, S\.y, S\.tick\)/.test(src), 'index.jsx: the harness can watch the swell under the Avatar')
        const classicIdx = src.indexOf('if (classicOn) {')
        const swellIdx = src.indexOf('crest(tx, ty, t)')
        ok(classicIdx >= 0 && swellIdx > classicIdx, 'index.jsx: classic (C) mode still paints its clean tile sheet before any swell')
    }
}

// rain winds the swell (#1822): precipitation raises the sea beyond the
// dimples. seaRough remembers the sky that stood over the tile — the drift
// carries a cell east one region per epoch, so reading weatherAt at
// (t - d*epoch) is the front that already moved off this tile, d epochs back.
// A storm now is a full sea; a storm one epoch gone leaves it half up; four
// clear epochs return it bit-exactly to the calm field the gates above prove.
// Prove-it-can-fail: zero ROUGH_MEMORY[1..3] in swell.js (the linger,
// bracket and memory-contribution gates go red), pin crestGain/foamGain to 1
// (the gain gates go red).
{
    ok(seaRough(41, 55, 4000, 7) === seaRough(41, 55, 4000, 7),
        'sea state deterministic: same tile + tick + seed, same roughness')
    // the expected weights live HERE as literals, not re-derived from the
    // module under test — a harness that re-reads the mutant's constants can
    // never go red (#1822 lesson, first mutant run).
    const LIT = [1, 0.5, 0.24, 0.11]
    ok(ROUGH_MEMORY.join(',') === LIT.join(','), `wind memory profile is the booked halving ${LIT.join(' / ')}`)
    let rBad = 0, rMax = 0, calm = 0, wet = 0
    const E = WX_EPOCH
    for (let i = 0; i < 800; i++) {
        const tx = 8 + (i * 17) % 84, ty = 40 + (i * 7) % 52, t = 300 + i * 97, sd = i % 5
        const r = seaRough(tx, ty, t, sd)
        if (r < 0 || r > 1 + 1e-9) rBad++
        if (r > rMax) rMax = r
        if (r === 0) { calm++; if (weatherAt(tx, ty, t, sd) !== WX.CLEAR) rBad++ }
        if (r > 0) wet++
        if (weatherAt(tx, ty, t, sd) === WX.CLEAR && r > 0.85 + 1e-9) rBad++
    }
    ok(rBad === 0, `roughness bounded [0..1], calm only under clear sky, a cleared-now sea never wears full storm heave (${rBad} bad of 800)`)
    ok(calm > 100 && wet > 100, `both states exist at scale: ${calm} glass tiles, ${wet} wind-lifted tiles of 800`)
    ok(rMax >= SPLAT.storm, `some seas reach the full storm heave (max ${rMax.toFixed(2)})`)
    let stormBad = 0, stormN = 0, lingerN = 0, bracketBad = 0, contribBad = 0
    for (let i = 0; i < 900; i++) {
        const tx = 8 + (i * 13) % 84, ty = 40 + (i * 11) % 52, t = 500 + i * 173, sd = i % 6
        const wx = weatherAt(tx, ty, t, sd)
        if (wx === WX.STORM) { stormN++; if (seaRough(tx, ty, t, sd) < 1 - 1e-9) stormBad++ }
        if (wx === WX.CLEAR && weatherAt(tx, ty, t - E, sd) === WX.RAIN) {
            lingerN++
            const r = seaRough(tx, ty, t, sd)
            if (!(r >= 0.275 - 1e-9 && r <= 0.275 + 0.35 + 1e-9)) bracketBad++
        }
        for (let d = 0; d < LIT.length; d++) {
            if (seaRough(tx, ty, t, sd) + 1e-9 < LIT[d] * splatIntensity(weatherAt(tx, ty, t - d * E, sd))) contribBad++
        }
    }
    ok(stormN > 5 && stormBad === 0, `storm overhead = sea fully up: every sampled storm tile sits at roughness 1 (${stormN} storms, ${stormBad} flat)`)
    ok(lingerN > 5 && bracketBad === 0, 'the sea remembers the front: rain one epoch back leaves 0.5x its heave (0.275), decayed older epochs can add at most 0.35')
    ok(contribBad === 0, `every epoch of memory contributes its booked weight: rough >= w[d] * sky(d epochs back) for d=0..${LIT.length - 1} (${900 * LIT.length} samples)`)
    ok(seaRough(41, 55, 4000, 7) !== seaRough(41, 55, 4000 + E, 7) || weatherAt(41, 55, 4000, 7) === weatherAt(41, 55, 4000 + E, 7),
        'the sea state rides the fronts: a new epoch brings a new sky (or the same cell has not passed)')
    ok(crestGain(0) === 1 && crestGain(0.5) === 1.3 && crestGain(1) === 1.6,
        'crest gain is exactly 1 on a calm sea and climbs to 1.6 in wind (the 0.6 slope)')
    ok(foamGain(0) === 1 && foamGain(1) === 1.45,
        'shore foam climbs 1 -> 1.45 with the wind but is untouched on a calm sea')
    ok(seaRough(41, 55, 4000, 7) === seaRough(41, 55, 4000, 7, null) && Number.isFinite(seaRough(41, 55, 4000, 7, (x, y) => 0)),
        'seaRough keeps the 4-arg weather contract: terrain-aware and terrain-free callers both work')
    {
        const src = readFileSync('src/games/Britannia/swell.js', 'utf8')
        ok(/weatherAt\(tx, ty, t - d \* WX_EPOCH, seed, terrainAt\)/.test(src),
            'swell.js: memory reads the sky at (t - d*epoch) — the cell the drift already moved off this tile')
        const idx = readFileSync('src/games/Britannia/index.jsx', 'utf8')
        ok(/const rough = seaRough\(tx, ty, t, S\.seed, terrainAt\)/.test(idx), 'index.jsx: every sea tile knows its wind state')
        ok(/crestGain\(rough\)/.test(idx) && /foamGain\(rough\)/.test(idx) && /rough > 0\.45/.test(idx),
            'index.jsx: crests gain stroke, foam gains body, and big crests whitecap in wind')
        ok(/seaRough: seaRough\(S\.x, S\.y, S\.tick, S\.seed, terrainAt\)/.test(idx),
            'index.jsx: the harness can watch the wind state under the Avatar')
        ok(/S\.cd = shipCd\(seaRough\(nx, ny, S\.tick, S\.seed, terrainAt\), SHIP_CD\)/.test(idx),
            'index.jsx: a ship crossing a sea tile waits out the drag that water demands (sail law wired to motion)')
        ok(/surfDue\(seaRough\(S\.x, S\.y, S\.tick, S\.seed, terrainAt\), S\.tick\)/.test(idx),
            'index.jsx: aboard, the hull hears the swell it rides')
    }
}

// ---- sail drag + surf voice (#1829 item 1) -----------------------------
// The sea reads aboard: shipCd scales the ship's cadence by the wind-memory
// of the tile just crossed; surfVoice/surfDue give the heaving sea its hull
// roar. The laws that MUST hold: calm identity (rough 0 is bit-exactly the
// old cadence — pre-existing voyages replay unchanged), monotone integer
// drag, clamped inputs, silence below the surf floor. britannidrive proves
// the law with real motion (same budget, calm vs heavy corridor).
{
    ok(shipCd(0, 5) === 5, 'sail identity: calm water (rough 0) keeps the exact old ship cadence')
    ok(shipCd(1, 5) === 5 + SAIL_DRAG, `worst sea adds exactly SAIL_DRAG=${SAIL_DRAG} ticks`)
    let mono = true, integ = true
    let prev = -1
    for (let i = 0; i <= 100; i++) {
        const c = shipCd(i / 100, 5)
        if (c < prev) mono = false
        if (!Number.isInteger(c)) integ = false
        prev = c
    }
    ok(mono, 'drag is monotone: heavier water is never faster')
    ok(integ, 'cooldowns are integers — the fixed-timestep contract survives the drag law')
    ok(shipCd(-1, 5) === 5 && shipCd(2, 5) === 5 + SAIL_DRAG,
        'roughness is clamped to [0,1] before drag (a bad sensor reading cannot warp the cadence)')
    ok(surfVoice(0) === null && surfVoice(SURF_FLOOR - 1e-9) === null,
        'calm water aboard is silent — the pre-#1829 quiet survives')
    ok(surfVoice(SURF_FLOOR) !== null && surfVoice(1).dur > surfVoice(0.5).dur && surfVoice(1).vol > surfVoice(0.5).vol,
        'the hull roar grows longer and louder as the sea heaves')
    ok(surfDue(0, 0) === null, 'surfDue is silent on a calm sea at every cadence')
    let heard = 0, calms = 0
    for (let t = 0; t < 240; t++) {
        if (surfDue(1, t)) heard++
        if (surfDue(SURF_FLOOR, t)) calms++
    }
    ok(heard >= 240 / 8 && calms >= 240 / 21 && heard > calms,
        'a storm slaps the hull more often than a fresh breeze, with an 8-tick floor (never machine-guns)')
    ok(surfDue(1, 0) !== null && surfDue(1, 8) !== null && surfDue(1, 4) === null,
        'the heavy cadence is exact: every 8th tick at full roughness')
}

// ---- storm endangers the hull (#1829 item 1, hazard half) --------------
// The sea was made felt (#1822) and slow (#1829-drag); now it bites. Laws
// that MUST hold: only a STORM sky strains (rain/snow/clear replay bit-exact
// — the pre-hazard voyages survive), full sea under storm = exactly
// STRAIN_STORM per tile, integer hull with honest fractional accumulation
// (no rounding into immortality), repair capped at capacity, and a founder
// always washes ashore — the hazard is real but never fatal and never
// winnable-breaking. Literal expectations (12 / 0.5 / 24) live HERE, not in
// the module under test — a harness re-reading a mutant's constants can
// never go red (#1822 doctrine).
{
    ok(HULL_MAX === 12 && STRAIN_STORM === 0.5,
        'the hull profile is exactly what the design booked: capacity 12, a full storm tile costs 0.5')
    ok(GROAN_GAP === 20, 'the groan gap is booked at 20 ticks — the hull creaks, never machine-guns (SPLAT_GAP doctrine)')
    ok(strain(1, WX.RAIN) === 0 && strain(1, WX.SNOW) === 0 && strain(1, WX.CLEAR) === 0,
        'no sky but the storm strains the planks — rain, snow and clear voyages replay untouched')
    ok(strain(1, WX.STORM) === STRAIN_STORM, 'a full sea under storm takes exactly STRAIN_STORM per tile')
    let sMono = true
    for (let i = 1; i <= 100; i++) if (strain(i / 100, WX.STORM) < strain((i - 1) / 100, WX.STORM)) sMono = false
    ok(sMono && strain(-1, WX.STORM) === 0 && strain(2, WX.STORM) === STRAIN_STORM,
        'strain is monotone in the swell and clamped inputs cannot warp it')
    ok(strain(0.5, WX.STORM) === strain(0.5, WX.STORM) && wear(HULL_MAX, 0.25, 0.8, WX.RAIN).hull === HULL_MAX,
        'pure + deterministic: same inputs, same verdict; a non-storm tile wears nothing')
    // fraction accumulation: half-planks land on whole planks, small strains
    // still bite eventually (the worn accumulator forbids rounding immortality)
    const h1 = wear(HULL_MAX, 0, 1, WX.STORM)
    const twoHalves = wear(h1.hull, h1.worn, 1, WX.STORM)
    ok(twoHalves.hull === HULL_MAX - 1 && twoHalves.worn === 0,
        'two full-storm tiles cost exactly one plank (0.5 a tile) — half-points land on whole planks')
    let trickle = { hull: HULL_MAX, worn: 0 }, tn = 0
    while (!(trickle.hull <= 0 && trickle.worn <= 0) && tn < 500) { trickle = wear(trickle.hull, trickle.worn, 0.1, WX.STORM); tn++ }
    ok(trickle.hull <= 0 && tn <= Math.ceil(HULL_MAX / (0.5 * 0.1)) + 2,
        `a drizzle of storm (rough 0.1) still finishes her in ${tn} tiles — no rounding immortality`)
    ok(wear(0, 0.4, 1, WX.STORM).hull === 0, 'the hull never reads below zero (a finished ship is zero, not negative)')
    ok(repair(HULL_MAX) === HULL_MAX && repair(HULL_MAX - 1) === HULL_MAX,
        'repair is bit-exact at capacity — a repaired ship is exactly the pre-hazard ship')
    let rChain = 0
    for (let h = 0; h < HULL_MAX; h = repair(h)) rChain++
    ok(rChain === HULL_MAX, `a wrecked hull is made sound ashore in exactly ${HULL_MAX} ticks`)
    // voyage sims — the hazard at scale, literal expectations from the design:
    // a heavy 15-tile crossing WITHOUT storm overhead (the drive corridor:
    // rain-memory swell under moving skies) loses nothing; a straight 24-tile
    // storm crossing from sound founders a sound ship. Sims accumulate strain
    // as the sim does (hull+worn carried forward) and read the final hull.
    let calmStrain = 0
    for (let k = 0; k < 15; k++) calmStrain += strain(1, WX.RAIN)
    ok(HULL_MAX - Math.floor(calmStrain) === HULL_MAX,
        'the heavy drive corridor (full swell, no storm overhead) crosses unharmed — britannidrive stays green')
    let sim = { hull: HULL_MAX, worn: 0 }, sinkAt = -1
    for (let k = 1; k <= 30 && sinkAt < 0; k++) {
        sim = wear(sim.hull, sim.worn, 1, WX.STORM)
        if (sim.hull <= 0 && sim.worn <= 0) sinkAt = k
    }
    ok(sinkAt === 24, `a straight 24-tile storm crossing finishes a sound ship — sank at tile ${sinkAt} (must be 24)`)
    // the rescue: on the REAL map, every sampled deep-sea tile washes the
    // pilgrim onto a coast tile (open water with land at hand), always the
    // same one, never null — the hazard can never drown the pilgrimage.
    const deep = []
    for (let y = 0; y < MAPW && deep.length < 40; y += 7) for (let x = 0; x < MAPW && deep.length < 40; x += 11) {
        if (isSea(world.get(x, y))) deep.push([x, y])
    }
    let rescued = 0, onCoast = 0, same = 0
    for (const [x, y] of deep) {
        const c = nearestCoast(x, y, world)
        if (c) rescued++
        if (c && !isSea(world.get(c.x + 1, c.y)) + !isSea(world.get(c.x - 1, c.y)) + !isSea(world.get(c.x, c.y + 1)) + !isSea(world.get(c.x, c.y - 1)) >= 1) onCoast++
        if (c && c.x === nearestCoast(x, y, world).x && c.y === nearestCoast(x, y, world).y) same++
    }
    ok(rescued === deep.length && onCoast === deep.length && same === deep.length,
        `every deep-sea wreck finds the same shore: ${rescued}/${deep.length} rescued, ${onCoast} onto land-holding tiles, deterministic`)
    const rc = nearestCoast(128, 128, world)
    ok(rc !== null && isSea(world.get(rc.x, rc.y)), 'the dead centre of the map still washes ashore (the BFS sea is one body)')
    // wiring pins: the hazard rides motion, repair rides the shore, the hull
    // speaks on HUD + harness — and the block writes only sim hull fields.
    const src = readFileSync('src/games/Britannia/hull.js', 'utf8')
    const idx = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/wear\(S\.hull, S\.worn, rough, wxn\)/.test(idx),
        'index.jsx: the mid-sea move pays the strain of the tile it enters (hazard wired to motion)')
    ok(/if \(S\.hull <= 0 && S\.worn <= 0\) \{[\s\S]{0,240}nearestCoast\(nx, ny, world\)/.test(idx),
        'index.jsx: a finished hull founders — and the BFS shore takes the pilgrim back')
    ok(/if \(S\.hull < HULL_MAX && !isSea\(terrainAt\(S\.x, S\.y\)\)\) S\.hull = repair\(S\.hull\)/.test(idx),
        'index.jsx: standing on dry land the hull knits back a point a tick (the rescue coast itself never heals her)')
    ok(/S\.tick - S\.groan >= GROAN_GAP/.test(idx),
        'index.jsx: the plank groan rides the rate-limit law (a hammering storm creaks at most once per gap)')
    ok(/hull: S\.hull,/.test(idx), 'index.jsx: the harness can watch the planks')
    ok(/`SHIP \$\{S\.hull\}`/.test(idx), 'index.jsx: the HUD carries the hull where the ship word stood')
    ok(!/S\.(x|y|ship|cd|visited|gate|warp)\s*=/.test(src),
        'hull.js purity: the hazard module never touches positions or flags — it only judges the planks')
}

// classic tiles (#1135): C mode stamps the ORIGINAL terrain tiles. The mapping
// is Origin's own: the tilesets live in files named BY TERRAIN (GRASS.CON,
// MARSH.CON, BRUSH.CON, HILL.CON, FOREST.CON, SHORE.CON) — nothing guessed,
// unlike the SHAPES.EGA base table, which is absent from the bundle and whose
// one AVATAR.EXE candidate contradicts the sheet's colour runs (would mislabel
// marsh vs heath vs plains), so sea/cliff/plains honestly stay flat fills.
// Prove-it-can-fail: swap FOREST.CON and GRASS.CON contents in the zip view
// (the trunk gate goes red), truncate a CON (length gate), corrupt record 1 of
// one file (shared-header gate).
{
    const CON = ['GRASS.CON', 'MARSH.CON', 'BRUSH.CON', 'HILL.CON', 'FOREST.CON', 'SHORE.CON', 'BRICK.CON']
    ok(CON.every(n => zip[n] && zip[n].length === 192), `six terrain CON tilesets (+BRICK) present at 192B (${CON.map(n => `${n}:${zip[n] ? zip[n].length : 'MISSING'}`).join(' ')})`)
    const hdrHas = n => { const t = decodeRecord(zip[n], 32); return t.includes(12) && t.includes(13) }
    ok(CON.every(hdrHas), 'record 1 carries the same magenta marker pair (12+13) in every CON file — a shared header field, so the 32B record alignment is real, not assumed')
    const sets = {}
    let idxBad = 0
    for (const n of CON) {
        sets[n] = decodeCon(zip[n])
        for (const t of sets[n]) for (const p of t) if (p > 15) idxBad++
    }
    ok(Object.values(sets).every(s => s.length === 4) && idxBad === 0, `each CON decodes to 4 variant tiles x 64 in-range 4bpp indices (${idxBad} out-of-range pixels)`)
    const cnt = (tile, idx) => tile.reduce((a, p) => a + (p === idx ? 1 : 0), 0)
    ok(sets['GRASS.CON'].every(t => cnt(t, 4) >= 16 && cnt(t, 4) > Math.max(cnt(t, 1), cnt(t, 2), cnt(t, 6), cnt(t, 7), cnt(t, 8))), 'GRASS.CON variants are ground-dominant (index 4 the top colour of every tile) — the file really is plain grass')
    ok(sets['FOREST.CON'].every(t => cnt(t, 6) >= 1 && cnt(t, 4) >= 1) && sets['FOREST.CON'].some(t => cnt(t, 6) > cnt(sets['GRASS.CON'][0], 6) + 8), 'FOREST.CON carries brown trunk pixels over green ground — distinct from GRASS.CON, not the same tileset relabelled')
    ok(sets['SHORE.CON'].some(t => cnt(t, 1) + cnt(t, 2) >= 8) && sets['SHORE.CON'].some(t => cnt(t, 4) >= 4), 'SHORE.CON mixes blue/cyan water with green land — these are coast tiles, so terrain 8 really is the beach ring')
    ok(sets['HILL.CON'].every(t => cnt(t, 7) + cnt(t, 8) >= 1) && sets['MARSH.CON'].some(t => cnt(t, 1) + cnt(t, 2) >= 1), 'HILL.CON shows grey rock and MARSH.CON shows standing water — the two terrain tilesets say what their names say')
    ok(sets['BRICK.CON'].filter(t => cnt(t, 3) >= 24).length === 4, 'BRICK.CON is solid cyan masonry with yellow accents — real wall tiles, reserved for the stage-2 cities')
    ok(Object.keys(CON_TERR).length === 6 && [...Object.keys(CON_TERR), ...Object.keys(FLAT)].map(Number).sort((a, b) => a - b).join(',') === '0,1,2,3,4,5,6,7,8', 'every terrain 0..8 is either a named original tileset or an honest flat fill (no silent gaps)')
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/tiles = buildTileCaches\(zip\)/.test(src), 'index.jsx: the classic cache is built from the original bundle bytes')
    ok(/cs\[variantOf\(hash2, tx, ty, walled \? 9 : vv\) % cs\.length\]/.test(src), 'index.jsx: classic mode stamps the decoded variants, deterministic per world tile (walls pick the BRICK seed, POLISH #2516 ladder)')
}

// rain on the sea (#1135): precipitation used to add nothing on open water
// beyond the screen tint — now wet cells dimple the surface with seeded rings
// that open, fade and die. Prove-it-can-fail: remove the intensity<=0 guard
// (dry seas start dimpling), swap the rain/snow intensities (the order gate
// goes red), or drop the weatherAt call in drawTile (wiring goes red).
{
    const d1 = dimples(40, 200, SPLAT.storm, 777, 3)
    const d2 = dimples(40, 200, SPLAT.storm, 777, 3)
    ok(JSON.stringify(d1) === JSON.stringify(d2), 'dimples are deterministic (same tile+intensity+tick+seed, same strikes)')
    ok(splatIntensity(WX.CLEAR) === 0 && dimples(40, 200, 0, 777, 3).length === 0,
        'a clear sky (or zero intensity) strikes the sea nothing — dry sea stays glass')
    ok(splatIntensity(WX.STORM) === SPLAT.storm && splatIntensity(WX.RAIN) === SPLAT.rain && splatIntensity(WX.SNOW) === SPLAT.snow,
        'each wet kind maps to its intensity (rain/snow/storm)')
    ok(dimples(9, 9, SPLAT.storm, 5, 1).length > dimples(9, 9, SPLAT.rain, 5, 1).length &&
        dimples(9, 9, SPLAT.rain, 5, 1).length > dimples(9, 9, SPLAT.snow, 5, 1).length &&
        dimples(9, 9, SPLAT.snow, 5, 1).length > 0,
        'more rain, more dimples: storm > rain > snow > clear, every tile, every tick')
    let boundsOk = true
    for (let i = 0; i < 40; i++) for (const d of dimples(i * 7, i * 13, SPLAT.storm, i * 31, i)) {
        if (d.x < 0 || d.x > 32 || d.y < 0 || d.y > 32 || d.r <= 0 || d.r > 3.5 || d.a < 0 || d.a > 1) boundsOk = false
    }
    ok(boundsOk, 'every dimple stays inside its 32px tile with sane radius and alpha')
    const alphas = []
    for (let t = 0; t < 600; t++) for (const d of dimples(50, 180, SPLAT.rain, t, 2)) alphas.push(d.a)
    const peak = Math.max(...alphas)
    ok(peak > 0.1 && alphas.some(a => a < peak * 0.1),
        'dimples live and die (alpha runs to near-zero in a window) — struck water, not static dots')
    let seas = 0, wetSeen = 0, drySeen = 0, mismatch = 0
    for (let y = 0; y < MAPW; y += 6) for (let x = 0; x < MAPW; x += 6) for (let ep = 0; ep < 8; ep++) {
        if (!isSea(world.get(x, y))) continue
        seas++
        const wx = weatherAt(x, y, ep * 1440 + x, 5, v => world.get(x, y) && v >= 0 ? world.get(x, y) : 0)
        const dd = dimples(x, y, splatIntensity(wx), ep * 1440 + x, 5)
        if (wx === WX.CLEAR) { drySeen++; if (dd.length) mismatch++ } else { wetSeen++; if (!dd.length) mismatch++ }
    }
    ok(seas > 50 && wetSeen > 0 && drySeen > 0, `real Britannia offers both weather states at sea (${seas} sea samples, ${wetSeen} wet, ${drySeen} dry)`)
    ok(mismatch === 0, `dimples sit exactly where the sky is wet over real ocean (${mismatch} mismatches over ${seas} samples)`)
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/const wxh = weatherAt\(tx, ty, t, S\.seed, terrainAt\)/.test(src), 'index.jsx: the sea asks the (terrain-aware) sky per tile')
    ok(/dimples\(tx, ty, si, t, S\.seed\)/.test(src), 'index.jsx: wet sea tiles are drawn with dimples')
    ok(/seaRain: splatIntensity\(weatherAt\(S\.x, S\.y, S\.tick, S\.seed, terrainAt\)\)/.test(src),
        'index.jsx: the harness can see the rain striking the Avatar\'s sea tile')
}

{
    // the sea speaks (#1829 item 3): every dimple ring that OPENS is a drop
    // striking the water, and the splash voice fires from that same truth —
    // sound and paint can never drift apart (they read one hash field).
    const vsrc = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    const s1 = splashStrikes(40, 200, SPLAT.storm, 777, 3)
    const s2 = splashStrikes(40, 200, SPLAT.storm, 777, 3)
    ok(s1 === s2, `splashStrikes is deterministic (same tile+intensity+tick+seed, ${s1} strikes)`)
    ok(splashStrikes(40, 200, 0, 777, 3) === 0, 'a glass sea never speaks (intensity 0 -> no strikes)')
    let drift = 0, over = 0
    for (let t = 0; t < 600; t++) for (const [tx, ty, sd] of [[50, 180, 2], [9, 9, 1], [120, 40, 7]]) {
        const dd = dimples(tx, ty, SPLAT.rain, t, sd)
        if (splashStrikes(tx, ty, SPLAT.rain, t, sd) !== dd.filter(d => d.o).length) drift++
        if (splashStrikes(tx, ty, SPLAT.rain, t, sd) > dd.length) over++
    }
    ok(drift === 0 && over === 0,
        `the voice counts exactly the rings that open (${drift} drift, ${over} over-counts over 1800 ticks)`)
    let freshOk = true
    for (let t = 0; t < 600; t++) {
        if (splashStrikes(50, 180, SPLAT.storm, t, 2) > 0) {
            if (!dimples(50, 180, SPLAT.storm, t, 2).some(d => d.o && d.r < 0.95)) freshOk = false
        }
    }
    ok(freshOk, 'every strike tick shows a brand-new ring (r at its minimum) — sound lands on the painted drop')
    const win = (int, sd) => { let k = 0; for (let t = 0; t < 600; t++) k += splashStrikes(50, 180, int, t, sd); return k }
    const kStorm = win(SPLAT.storm, 2), kRain = win(SPLAT.rain, 2), kSnow = win(SPLAT.snow, 2)
    ok(kStorm > kRain && kRain > kSnow && kRain > 0,
        `wetter skies speak more: storm ${kStorm} > rain ${kRain} > snow ${kSnow} > glass 0 in a 600-tick window`)
    ok(SPLAT_GAP >= 4 && SPLAT_GAP <= 12, `SPLAT_GAP ${SPLAT_GAP}: a storm shatters, never machine-guns`)
    ok(/if \(isSea\(terrainAt\(S\.x, S\.y\)\)\) \{/.test(vsrc) && /splashStrikes\(S\.x, S\.y, sis, S\.tick, S\.seed\)/.test(vsrc),
        'index.jsx: the splash voice is gated on sea under foot and the strikes on that tile')
    ok(/S\.tick - S\.splat >= SPLAT_GAP/.test(vsrc) && /S\.splat = S\.tick/.test(vsrc),
        'index.jsx: the voice rate-limits itself with SPLAT_GAP')
    const vblk = vsrc.split('#1829 item 3')[1].split('// #1853')[0]
    ok(!/S\.(x|y|tick|wx|seed)\s*(=|\+\+)/.test(vblk),
        'the splash block writes only S.splat — sim truth and the hash law survive the voice')
    const ssrc = readFileSync('src/games/Britannia/swell.js', 'utf8')
    ok(/o: ph === 0 \}\)/.test(ssrc),
        'swell.js: a strike is the landing tick itself (ph === 0), not a phase guess — sound paints the drop')
}

{
    // towns before walls (#1135): built-up ground rides the detected gates
    const terrain = (x, y) => world.get(x, y)
    const synthetic = { '1 grass': 1, '6 heath': 6, '7 plains': 7 }
    let flatOk = true
    for (const v of Object.values(synthetic)) if (townScore(0, 0, [{ x: 0, y: 0 }], () => v) <= 0) flatOk = false
    ok(flatOk, 'level ground (grass/heath/plains) at a gate reads built-up')
    let hardOk = true
    for (const v of [0, 2, 3, 4, 5, 8, 9, 76]) if (townScore(0, 0, [{ x: 0, y: 0 }], () => v) !== 0) hardOk = false
    ok(hardOk, 'sea, marsh, rock, hill, forest, sand and POI tiles never build (towns sit on level ground)')
    let farOk = true
    for (const g of gates) for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy))
        if (d <= TOWN_R) continue
        if (townScore(g.x + dx, g.y + dy, gates, terrain) > 0 && d > TOWN_R) {
            const others = gates.some(o => o !== g && Math.max(Math.abs(o.x - g.x - dx), Math.abs(o.y - g.y - dy)) <= TOWN_R)
            if (!others) farOk = false
        }
    }
    ok(farOk, `nothing reads built-up beyond TOWN_R=${TOWN_R} from every gate (its own radius, no bleed)`)
    let decayOk = true, plazaOk = true
    const allFlat = () => 1
    for (let r = 1; r <= TOWN_R; r++) {
        const prev = townScore(10 + r - 1, 10, [{ x: 10, y: 10 }], allFlat)
        const ring = townScore(10 + r, 10, [{ x: 10, y: 10 }], allFlat)
        if (ring > prev || (ring === prev && r > 0)) decayOk = false
    }
    if (townScore(10, 10, [{ x: 10, y: 10 }], allFlat) <= 0) decayOk = false
    for (const g of gates) {
        if (townScore(g.x, g.y, gates, terrain) <= 0 && !isSea(world.get(g.x, g.y)) && TOWN_FLAT.has(world.get(g.x, g.y))) plazaOk = false
    }
    ok(decayOk, 'on level ground the built-up score strictly decays with distance from the gate')
    ok(plazaOk, 'gate plazas themselves read built-up when their ground is level')
    let popOk = true
    const popCounts = gates.map(g => {
        let n = 0
        for (let dy = -TOWN_R; dy <= TOWN_R; dy++) for (let dx = -TOWN_R; dx <= TOWN_R; dx++) {
            if (townScore(g.x + dx, g.y + dy, gates, terrain) > 0) n++
        }
        return n
    })
    for (const n of popCounts) if (n < 8) popOk = false
    ok(popOk, `every one of the eight gates has a town around it (${popCounts.join(', ')} built tiles ≥ 8)`)
    let cleanOk = true
    for (let y = 0; y < MAPW; y += 3) for (let x = 0; x < MAPW; x += 3) {
        if (townScore(x, y, gates, terrain) > 0 && (isSea(world.get(x, y)) || !TOWN_FLAT.has(world.get(x, y)))) cleanOk = false
    }
    ok(cleanOk, 'over the whole real map, built ground is always flat land')
    const grass = ['#27521f', '#316527', '#3d7a31']
    const spread = h => Math.max(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))) - Math.min(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)))
    const bp = builtPalette(grass, 1)
    ok(bp.join() !== grass.join() && bp.every((h, i) => spread(h) < spread(grass[i])),
        'built-up grass is greyer than moor grass (mortar wash, not a new hue)')
    ok(mixHex('#316527', [104, 100, 92], 0) === '#316527' && /^#[0-9a-f]{6}$/.test(bp[0]),
        'mixHex is identity at t=0 and always emits a hex colour')
    let cobbleDet = true, cobbleN = 0, cobbleTot = 0
    for (let i = 0; i < 200; i++) {
        const g = gates[i % gates.length]
        for (let by = 0; by < 2; by++) for (let bx = 0; bx < 2; bx++) {
            const c = cobbleBlock(g.x + (i % 7) - 3, g.y + (i % 5) - 2, bx, by)
            if (cobbleBlock(g.x + (i % 7) - 3, g.y + (i % 5) - 2, bx, by) !== c) cobbleDet = false
            cobbleTot++; if (c) cobbleN++
        }
    }
    const frac = cobbleN / cobbleTot
    ok(cobbleDet && frac > 0.1 && frac < 0.9, `cobble grout is deterministic and scattered (${(frac * 100).toFixed(1)}% of town blocks paved)`)
    const tsrc = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/const ts = townScore\(tx, ty, gates, terrainAt\)/.test(tsrc) && /builtPalette\(TERR\[vv\], ts\)/.test(tsrc),
        'index.jsx: drawTile washes and paves built-up ground in modern mode')
    ok(/classical|classicOn/.test(tsrc) && !/builtPalette\(TERR\[vv\], ts\)/.test(tsrc.slice(0, tsrc.indexOf('const ts = townScore')) || ''),
        'index.jsx: the wash lives in the modern branch (classic sheet stays clean)')
    ok(/if \(ts > 0 && cobbleBlock\(tx, ty, bx, by\)\)/.test(tsrc), 'index.jsx: town blocks darken onto cobble grout')
    ok(/inTown && !S\.wasTown/.test(tsrc) && /townToast\(nearestGateIndex/.test(tsrc) && /town lieth nigh/.test(readFileSync('src/games/Britannia/village.js', 'utf8')), 'index.jsx: entering town toasts once, and gate I\'s greeting still reads town-lieth-nigh')
    ok(/town: townScore\(S\.x, S\.y, gates, terrainAt\)/.test(tsrc), 'index.jsx: the harness can see the town under the Avatar')
}

// first-time player pass (#1352): the goal is on screen from the first second,
// gates are legible at noon, a compass points at the next gate, towns keep
// their promise of cottages, the HUD is pinned to the content top (not sunk
// into the map by the letterbox), the clock agrees with the sky, and the gate
// menu speaks the keys the game actually binds.
// Prove-it-can-fail: revert the gate alpha to pulse*(0.5+0.5*n) (noon glow
// goes red), drop the fit.oy term in hudInsets (the bar sinks again), restore
// the un-shifted clock (noon reads 00:00), or delete the compass.
{
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/GOAL: find and ride all eight moongates/.test(src) &&
        (src.match(/GOAL: find and ride all eight moongates/g) || []).length === 2,
        'index.jsx: the goal is stated twice — fixed line on attract AND the first toast')
    ok(/S\.toast = 300; S\.toastMsg = 'GOAL/.test(src),
        'index.jsx: the goal toast fires the moment play begins')
    ok((src.match(/if \(S\.toast <= 0\) \{/g) || []).length === 2 &&
        /if \(sky === WX\.RAIN\) audioController\.playNoise\(0\.35, 0\.07\)/.test(src) &&
        /if \(wind === 3\) audioController\.playSweep\(140, 320, 0\.8, 'sawtooth', 0\.08\)/.test(src),
        'index.jsx: sky and wind keep their voice on every shift, but their WORD speaks only into a FREE toast slot (scout #11729) — GOAL (#1352) and every teaching line outrank the chatter')

    // day glow: the core alpha is pulse*(0.55+0.45*n)+0.28 — at noon (n=0) it
    // spans 0.445..0.72 and never the old 0.15..0.40; an anchor ring adds a
    // dark teal edge so the swirl never disappears on tan grass
    const coreAlpha = (p, n) => Math.min(0.94, p * (0.55 + 0.45 * n) + 0.28)
    ok(coreAlpha(0.3, 0) >= 0.4 && coreAlpha(0.8, 0) <= 0.94 && coreAlpha(0.8, 1) > coreAlpha(0.8, 0),
        `noon gate glow is plainly bright (core alpha ${coreAlpha(0.3, 0).toFixed(2)}..${coreAlpha(0.8, 0).toFixed(2)}, night burns harder)`)
    ok(/rgba\(16,70,88,0\.55\)/.test(src) && /pulse \* \(0\.55 \+ 0\.45 \* n\) \+ 0\.28/.test(src),
        'index.jsx: the anchor ring + steady bright core replace the day-invisible glow')

    ok(/const nearestUnvisited = \(\) =>/.test(src) &&
        /S\.visited\.has\(i\)/.test(src) && /if \(gx < 0 \|\| gx > VIEW_W \|\| gy < 0 \|\| gy > VIEW_H\)/.test(src),
        'index.jsx: a compass computes the nearest UNVISITED gate and points only when the gate itself is off-screen')
    ok(/`to \$\{moonName\(gd\.i\)\} · \$\{gd\.d\} paces`/.test(src),
        'index.jsx: the compass names its target by virtue and distance (never a bare arrow, never a bare numeral — #1876)')
    ok(/const lbl = `to \$\{moonName\(gd\.i\)\} · \$\{gd\.d\} paces`/.test(src) &&
        /const lw = ctx\.measureText\(lbl\)\.width/.test(src) &&
        /ctx\.fillStyle = 'rgba\(8,10,22,0\.78\)'/.test(src) &&
        /ctx\.roundRect\(ax - lw \/ 2 - 7, ay \+ 13, lw \+ 14, 17, 5\)/.test(src) &&
        /ctx\.fillText\(lbl, ax, ay \+ 24\)/.test(src),
        'index.jsx: the compass label rides a measured dark pill, legible over sand and the party (#5575)')
    {
        // wrap-aware nearest: a gate one tile west across the seam must read as
        // 1 pace, not 255 — same wrap law as the walk itself
        const dWrap = (a, b) => { let d = b - a; if (d > MAPW / 2) d -= MAPW; if (d < -MAPW / 2) d += MAPW; return d }
        ok(dWrap(2, 254) === -4 && dWrap(254, 2) === 4 && dWrap(10, 13) === 3,
            'compass directions wrap the map seam like the walk does')
    }

    ok(hasCottage(10, 10) === hasCottage(10, 10) && hasCottage(10, 11) !== undefined,
        'hasCottage is deterministic per tile')
    {
        let seen = 0, tot = 0
        for (const g of gates) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (g.x + dx === g.x && g.y + dy === g.y) continue
            tot++; if (hasCottage(g.x + dx, g.y + dy)) seen++
        }
        ok(seen >= 2, `gate plazas actually host cottages to walk past (${seen} of ${tot} plaza tiles)`)
        let varied = new Set()
        for (let i = 0; i < 400; i++) varied.add(hasCottage(i % 20, (i * 7) % 20))
        ok(varied.has(true) && varied.has(false), 'cottages scatter, not stamp (some plots built, some empty)')
    }
    ok(/if \(villageBlock\.has\(tx \+ ',' \+ ty\)\) drawCottage/.test(src),
        'index.jsx: cottages are painted exactly where the village law stands them (evolved #1352 — the seen map IS the walked map, never under a gate: village.js excludes gates)')
    ok(PLAZA_MIN_TS === 0.5, 'the cottage skirt is the built-up half of the plaza (spec value pinned, not read from itself)')
    ok(/hearth smoke|drawCottage/.test(src) && /rgba\(214,214,220/.test(src),
        'index.jsx: smoke wisps lift off the roofs — the town toast is not a lie')

    ok(/const contentTop = rect\.top \+ fit\.oy/.test(src) && /contentTop >= Math\.max/.test(src),
        'index.jsx: HUD insets measure against the letterbox content top, not the canvas element (#1352 bar no longer floats)')
    ok(/contentLeft\) \/ fit\.s/.test(src) && /contentRight - pause\.left/.test(src),
        'index.jsx: side insets are letterbox-aware too')

    ok(/Math\.floor\(\(\(tod\(\) \+ 0\.5\) % 1\) \* 24\)/.test(src),
        'index.jsx: the clock is offset half a cycle — tod 0 is noon, so noon no longer reads 00:00')
    {
        const DAY2 = 7200
        const nightN = t => { const x = (t % DAY2) / DAY2; return x < 0.25 ? 0 : x < 0.34 ? (x - 0.25) / 0.09 : x < 0.72 ? 1 : x < 0.81 ? 1 - (x - 0.72) / 0.09 : 0 }
        const hrs = t => Math.floor((((t % DAY2) / DAY2 + 0.5) % 1) * 24)
        ok(hrs(0) === 12 && nightN(0) <= 0.5, 'high sun (tick 0) reads 12:00 DAY')
        ok(hrs(Math.floor(DAY2 * 0.5)) === 0 && nightN(Math.floor(DAY2 * 0.5)) > 0.5, 'tick mid-cycle reads 00:00 NIGHT')
        let agree = true
        for (let t = 0; t < DAY2; t += 7) {
            const hr = hrs(t), dark = nightN(t) > 0.5
            if (dark && hr >= 8 && hr <= 16) agree = false
            if (!dark && (hr <= 1 || hr >= 22)) agree = false
        }
        ok(agree, 'hour and DAY/NIGHT label never contradict across a whole day (night only 19..06, day only 06..19)')
    }

    ok(/Z\/Esc cancel/.test(src) && !/B cancel/.test(src),
        'index.jsx: the menu hint names Z/Esc — the keys actually bound to cancel')
    ok(/Escape: 'start'/.test(src) && /pad\.b \|\| pad\.start\) \{ S\.dismissed/.test(src),
        'index.jsx: Esc really does close the gate menu (start-dismiss path)')
    {
        // menu geometry: rows clear of the header, hint clear of the border
        const W = 1280, H = 720
        const g = { w: 520, rowTop: 62, pitch: 36 }, rows = 7
        const bh = g.rowTop + rows * g.pitch + 64
        ok(g.rowTop >= 56 && bh <= H * 0.75, `menu box stands clear (rows from by+${g.rowTop}, box height ${bh})`)
        const footer = 'arrows + SPACE choose · 1-8 jump · Z/Esc cancel'
        ok(footer.length * 8.4 <= g.w - 56, `footer hint fits inside the ${g.w}px box (${footer.length} chars ≈ ${(footer.length * 8.4) | 0}px)`)
        const longest = '  VIII — Shrine of Spirituality  [visited]'
        ok(longest.length * 10.2 <= g.w - 56, `longest gate row fits (${longest.length} chars ≈ ${(longest.length * 10.2) | 0}px)`)
    }
    // #11744: the touch legends — the strips speak the pad on glass. Every
    // pin can fail: delete a variant or the detector and the grep reddens.
    ok(/const IS_TOUCH = typeof window !== 'undefined'/.test(src) && /'\(pointer: coarse\)'/.test(src),
        'index.jsx: IS_TOUCH reads the pointer — coarse first, so a touchscreen laptop keeps the keyboard legend')
    {
        const touchFooter = 'tap a gate to ride · tap away to stay'
        ok(src.includes(touchFooter), 'index.jsx: the touch footer names the two real gestures (a row tap rides, a tap away cancels)')
        ok(touchFooter.length * 8.4 <= 520 - 56, `touch footer fits the 520px box (${touchFooter.length} chars ≈ ${(touchFooter.length * 8.4) | 0}px)`)
        ok(src.includes('tap to walk the land again'), 'index.jsx: the end screen asks for a tap, not SPACE, on glass')
        ok(/const helpMsg = IS_TOUCH \? '' : 'C classic · \? help'/.test(src) && /if \(helpMsg\) ctx\.fillText\(helpMsg/.test(src),
            'index.jsx: the C/? strip draws only off touch, and helpW still measures it so the wind label keeps its offset')
    }
}

// ---- shrines (#1876): the moongates land at named chapels ----
// The eight virtue-shrines of the original (Ultima IV, Origin 1985) become the
// destinations: one consecrated plot per gate, cardinal, exactly SHRINE_DIST
// away, on built-up ground; foot refuses the sanctum; the words name the shrine
// and its statue-keeper. Prove-it-can-fail lives at the top of this file:
// --mutate-shrine (dist 2->1 reddens the distance + approach-ring pins) and
// --mutate-block (deleting the foot refusal reddens the wiring pin).
{
    const terrain = (x, y) => world.get(x, y)
    const spots = plotShrines(gates, terrain)
    ok(spots.every((s) => s !== null) && new Set(spots.filter(Boolean).map(s => s.x + ',' + s.y)).size === 8,
        'all 8 gates get a shrine plot, and the eight sanctums are eight distinct tiles')
    ok(SHRINE_DIST === 2, 'the chapel law is two paces (spec value pinned, not read from itself)')
    let geoOk = true, ringOk = true, flatOk = true, dirsOk = true
    for (const [i, s] of spots.entries()) {
        if (!s) continue
        const g = gates[i]
        if (Math.abs(s.dx) + Math.abs(s.dy) !== 1) dirsOk = false
        const md = Math.abs(s.x - g.x) + Math.abs(s.y - g.y)
        if (md !== 2) geoOk = false
        for (const gg of gates) if (Math.max(Math.abs(s.x - gg.x), Math.abs(s.y - gg.y)) < 2) ringOk = false
        const v = world.get(s.x, s.y)
        if (isSea(v) || !TOWN_FLAT.has(v)) flatOk = false
    }
    ok(dirsOk, 'every plot sits on a cardinal of its gate (the door can face the gate head-on)')
    ok(geoOk, `every chapel stands exactly SHRINE_DIST=${SHRINE_DIST} tiles from its gate`)
    ok(ringOk, 'no sanctum ever sits inside a gate\'s approach ring — stone cannot strand a pilgrim')
    ok(flatOk, 'every chapel stands on built-up ground (the town FLAT law: not sea, cliff, hill, forest, marsh or a POI)')

    // canonical Ultima IV: the eight statues who keep the virtue-shrines, in
    // the order moons.js names the virtues — the menu and the keeper always
    // speak the same virtue.
    const KEEPERS = [
        ['Humility', 'Dracmato'], ['Honesty', 'Ires'], ['Compassion', 'Emoj'], ['Valor', 'Dactio'],
        ['Spirituality', 'Naergius'], ['Justice', 'Agdash'], ['Sacrifice', 'Gordam'], ['Honor', 'Andros'],
    ]
    ok(AVATARS.length === 8 && new Set(AVATARS).size === 8, 'eight distinct statue-keepers')
    const alignOk = KEEPERS.every(([v, k]) => moonName(MOONS.indexOf(v)) === v && AVATARS[MOONS.indexOf(v)] === k)
    ok(alignOk, 'keepers align virtue-for-statue as the original carves them (Dracmato/Humility … Andros/Honor)')
    ok([0, 1, 2, 3, 4, 5, 6, 7].every(i => shrineTitle(i) === `Shrine of ${MOONS[i]}`), 'every shrine title names its gate\'s own moon-virtue')

    // determinism: same land, same gates => the same eight plots, 40 times over
    const first = JSON.stringify(spots)
    let detOk = true
    for (let i = 0; i < 40; i++) if (JSON.stringify(plotShrines(gates, terrain)) !== first) detOk = false
    ok(detOk, 'the shrine sweep is deterministic (40 recomputes, byte-identical)')

    // a world that offers nothing returns null rather than a lie: gate in open
    // sea plots nothing, and a foreign gate keeps its chapel (world-agnostic)
    const SEA = () => 0
    ok(shrineSpot(0, { x: 100, y: 100 }, SEA) === null, 'a gate surrounded by sea gets no plot (null, no crash)')
    const ALIEN = () => 1
    ok(shrineSpot(0, { x: 100, y: 100 }, ALIEN) !== null, 'a foreign land still hosts a chapel at its gate')

    // stone changes the walk but never strands anyone: with every sanctum
    // blocked, the only land the pilgrim loses is the eight chapel floors
    // themselves — no corridor, bridge or isle landing disappears, and gates
    // keep exactly the reach the sea alone gave them (gates on isles stay the
    // ship's business they have always been — the ocean is one connected sea,
    // proven above).
    const blockedKeys = new Set(spots.filter(Boolean).map(s => s.x + ',' + s.y))
    const openWater = (x, y) => isSea(world.get(x, y))
    const roamFree = bfs(gates[0].x, gates[0].y, v => !isSea(v))
    const seen = new Set([gates[0].x + ',' + gates[0].y])
    const q = [[gates[0].x, gates[0].y]]
    while (q.length) {
        const [x, y] = q.pop()
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = wrap(x + dx), ny = wrap(y + dy), k = nx + ',' + ny
            if (seen.has(k) || blockedKeys.has(k) || openWater(nx, ny)) continue
            seen.add(k); q.push([nx, ny])
        }
    }
    let lost = 0, lostBeyond = 0
    for (const k of roamFree) if (!seen.has(k)) { lost++; if (!blockedKeys.has(k)) lostBeyond++ }
    ok(roamFree.size > 500 && lostBeyond === 0 && lost <= 8,
        `sanctums as walls: the land keeps every tile but the chapel floors themselves (lost ${lost}, beyond-floor ${lostBeyond})`)
    const gatesOnFoot = (s) => gates.filter(g => s.has(g.x + ',' + g.y)).length
    ok(gatesOnFoot(seen) === gatesOnFoot(roamFree),
        `gates keep exactly the reach the sea alone gave them on foot (${gatesOnFoot(seen)}/8 walled = unwalled; isles stay the ship's business, ocean connectivity proven above)`)

    // wiring: the words and the walk
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/else if \(shrineBlock\.has\(nx \+ ',' \+ ny\)\)/.test(src),
        'index.jsx: foot-walk asks the shrine block before stepping onto a sanctum')
    ok(/is stone — about face/.test(src), 'index.jsx: the first touch names the shrine whose stone refused thee')
    ok(/S\.cd = 26/.test(src), 'index.jsx: the refusal pays a cooldown (no thudding every frame)')
    ok(/whirls thee to the \$\{shrineTitle\(S\.warp\.dest\)\.toLowerCase\(\)\}, where \$\{AVATARS\[S\.warp\.dest\]\} standeth of old\./.test(src),
        'index.jsx: the arrival toast names the shrine AND its keeper — the landing has a name now')
    ok(/if \(!classicOn\) \{/.test(src) && /drawChapel\(sx, sy, s, i, t, n\)/.test(src),
        'index.jsx: chapels are painted pass by pass, and classic mode stays the clean CON sheet')
    ok(/createRadialGradient\(sx \+ 16, sy \+ 4, 1/.test(src) && /rgba\(150,235,255,/.test(src),
        'index.jsx: the bell-cote carries a moonstone in the gate\'s own ink, haloed at night')
    ok(/shrines: shrines\.map\(s => \(s \? \[s\.x, s\.y\] : null\)\)/.test(src),
        'index.jsx: the eight plots ride the harness state (panel can be compared with the Node sweep)')
    ok(/bumped: S\.bumped\.size/.test(src), 'index.jsx: shrine touches are countable by the harness')
}

// ---- village (#2494): the cottages have substance ----
// The seeded plaza cottages (#1352) were ghosts — walk-through, draw-only.
// Village law now STANDS them: the walk refuses timber with its own knock, the
// seed hash decides placement, and a deterministic descent guarantees no gate
// ever loses its walkable ring to the village. Prove-it-can-fail lives at the
// top of this file: --mutate-village-block (ghost relapse reddens the wiring
// pin) and --mutate-village-flood (seed the whole plaza — the anti-stranding
// pin sees the sprawl take a gate's ring).
{
    const terrain = (x, y) => world.get(x, y)
    const spots = plotShrines(gates, terrain)
    const v1 = plotVillage(gates, terrain, spots)
    ok(v1.length >= 4, `the towns host standing cottages (${v1.length} across the shelf — "cottages and smoke" keeps its promise solid)`)

    // determinism: same land, same gates => the same village, 40 times over
    const first = JSON.stringify(villageTriples(v1))
    let detOk = true
    for (let i = 0; i < 40; i++) if (JSON.stringify(villageTriples(plotVillage(gates, terrain, plotShrines(gates, terrain)))) !== first) detOk = false
    ok(detOk, 'the village plot is deterministic (40 recomputes, byte-identical)')

    // every cottage obeys the land: seeded hash, built-up skirt, level ground,
    // never a gate tile, never a chapel sanctum (the stone owns that flag).
    const gateKeys = new Set(gates.map(g => g.x + ',' + g.y))
    const sancKeys = new Set(spots.filter(Boolean).map(s => s.x + ',' + s.y))
    ok(v1.every(c => cottageSeed(c.x, c.y) < 40), 'every cottage stands where the #1352 seed hash seeds it (law, not list)')
    ok(v1.every(c => !gateKeys.has(c.x + ',' + c.y)), 'no cottage ever crowds a moongate tile')
    ok(v1.every(c => !sancKeys.has(c.x + ',' + c.y)), 'no cottage ever rises on a chapel sanctum (the stone keeps its ground)')
    ok(v1.every(c => { const v = world.get(c.x, c.y); return !isSea(v) && TOWN_FLAT.has(v) && townScore(c.x, c.y, gates, terrain) >= PLAZA_MIN_TS }),
        'every cottage stands on the built-up skirt: level town score >= 0.5, never sea, cliff, hill, forest or marsh')
    ok(new Set(v1.map(c => c.x + ',' + c.y)).size === v1.length, 'no tile hosts two cottages')

    // #2499 item 1: doors face the plaza. The door glyph rides the cottage
    // side that looks at its own gate — dot > 0 against the gate delta on the
    // dominant axis, ties turning e/w — so the eye reads housefronts, not a
    // row of identical backs, and the timber knock lands on a visible front.
    const wd = (a, b) => { let v = a - b; if (v > MAPW / 2) v -= MAPW; if (v < -MAPW / 2) v += MAPW; return v }
    const FACEV = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] }
    let faceOk = true
    const faces = new Set()
    for (const c of v1) {
        const g = gates[c.gi], f = doorFace(c, g), fv = FACEV[f]
        faces.add(f)
        const dx = wd(g.x, c.x), dy = wd(g.y, c.y)
        if (fv[0] * dx + fv[1] * dy <= 0) faceOk = false
        if (f === 'e' || f === 'w' ? Math.abs(dx) < Math.abs(dy) : Math.abs(dy) < Math.abs(dx)) faceOk = false
    }
    ok(faceOk, `every cottage door faces its own gate (${v1.length} cottages, dot > 0 on the dominant axis)`)
    ok(faces.size >= 3, `doors turn with the plaza, not one way for all (${[...faces].sort().join('/')} seen across the shelf)`)
    const dxSrc = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/doorFace\(c, gates\[c\.gi\]\)/.test(dxSrc), 'index.jsx: the panel derives each cottage door face from that cottage\'s own gate (view follows the law)')
    ok(/#8a5a2b/.test(dxSrc) && /ctx\.fillStyle = '#9a948a'; ctx\.fillRect\(cx \+ ddx - 1, sy \+ dtop \+ 7/.test(dxSrc),
        'index.jsx: the door is framed oak with a sill stone — a house front, not a hole in the wall')

    // #2499 item 4: footstep voice on built-up ground — the grass mutter
    // stays bit-identical (#1135); past ts > 0, the threshold the town toast
    // and tint already read, the step turns hard, short and higher.
    const gStep = stepVoice(0, 7), sStep = stepVoice(0.5, 7)
    ok(gStep.f === 90 + (7 % 3) * 14 && gStep.type === 'triangle' && gStep.d === 0.03 && gStep.g === 0.06,
        'open-ground mutter unchanged (grass keeps its exact #1135 voice)')
    ok(sStep.type === 'square' && sStep.d < gStep.d && sStep.f > gStep.f,
        'built-up ground ticks hard and short (stone against mutter: wave, length and pitch all differ)')
    ok(stepVoice(0.001, 7).type === 'square' && stepVoice(0, 7).type === 'triangle',
        'the stone voice switches at ts > 0 — the same threshold the toast and tint read')
    ok(/stepVoice\(townScore\(nx, ny, gates, terrainAt\)/.test(dxSrc),
        'index.jsx: the footstep voice reads the tile being stepped ONTO, not the one left behind')

    // #2499 item 3: eight towns, eight greetings. The arrival toast reads the
    // nearest gate's own line — gate I keeps the original #1135 ink, and no
    // two gates on the shelf share a greeting.
    ok(townToast(0) === 'Cottages and smoke: a town lieth nigh.',
        'gate I keeps the original arrival toast (#1135 ink unbroken)')
    const toasts = Array.from({ length: 8 }, (_, i) => townToast(i))
    ok(new Set(toasts).size === 8, `every gate greets with its own line (${new Set(toasts).size}/8 distinct — eight towns no longer read as one)`)
    ok(toasts.every(s => s.length > 12 && s.endsWith('.')), 'every greeting is a full sentence the toast bar can show')
    ok(townToast(8) === townToast(0) && townToast(-1) === townToast(7), 'townToast wraps both directions (foreign maps of any gate count)')
    ok(nearestGateIndex(gates, gates[2].x, gates[2].y) === 2 && nearestGateIndex(gates, gates[5].x + 1, gates[5].y) === 5,
        'nearestGateIndex names the gate whose ground ye stand on (and its doorstep)')
    ok(/townToast\(nearestGateIndex\(gates, S\.x, S\.y\)\)/.test(dxSrc),
        'index.jsx: the arrival toast reads the town ye actually enter (nearest gate), not a fixed line')

    // #2499 item 2: lamps at night — seeded off the cottage hash, no
    // Math.random in the law, and the shelf shows both lit and shuttered
    // cottages (a uniformly glowing village is a stage set, not a town).
    const vLit = v1.filter(c => lampLit(c.x, c.y)).length
    ok(vLit > 0 && vLit < v1.length, `lamps vary cottage to cottage (${vLit}/${v1.length} lit — some hearth dark, the town reads inhabited, not uniform)`)
    const vilSrc = readFileSync('src/games/Britannia/village.js', 'utf8')
    ok(!/Math\.random/.test(vilSrc), 'village.js carries no Math.random (the lamp law is the same tonight and at britanniacheck time)')
    ok(/lampLit\(tx, ty\)/.test(dxSrc), 'index.jsx: the window follows the lamp law')
    ok(/255,190,90/.test(dxSrc), 'index.jsx: a lit lamp casts a warm night halo around the window')

    // #2499 item 5: two-tone shingles — both shade variants occur across the
    // shelf, and the view dresses roofs through the seeded law.
    ok(new Set(v1.map(c => roofShade(c.x, c.y))).size === 2, 'both roof shades stand somewhere on the shelf (no two cottages read as one flat patch)')
    ok(/roofShade\(tx, ty\)/.test(dxSrc), 'index.jsx: roof dressing follows the seeded shade law')
    ok(/#6d5439/.test(dxSrc) && /ridge cap/.test(dxSrc), 'index.jsx: shingle courses and a ridge cap are painted on the roof triangle')

    // anti-stranding, verified HERE independently of village.js: block every
    // cottage + sanctum and walk the land; every gate keeps >= KEEP_RING of
    // its eight ring neighbours reachable through free town ground.
    const bKey = new Set([...v1.map(c => c.x + ',' + c.y), ...sancKeys])
    let strand = 0
    for (const g of gates) {
        const seen = new Set([g.x + ',' + g.y])
        const q = [[g.x, g.y]]
        while (q.length) {
            const [x, y] = q.pop()
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = wrap(x + dx), ny = wrap(y + dy), k = nx + ',' + ny
                if (seen.has(k) || bKey.has(k)) continue
                const v = world.get(nx, ny)
                if (isSea(v)) continue
                const inField = gates.some((g) => {
                    const dx = Math.abs(nx - g.x), dy = Math.abs(ny - g.y)
                    return Math.max(Math.min(dx, MAPW - dx), Math.min(dy, MAPW - dy)) <= TOWN_R
                })
                if (!inField) continue
                seen.add(k); q.push([nx, ny])
            }
        }
        const open = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
            .filter(([dx, dy]) => seen.has(wrap(g.x + dx) + ',' + wrap(g.y + dy))).length
        if (open < KEEP_RING) strand++
    }
    ok(strand === 0, `no gate is stranded by its village (every gate keeps >= ${KEEP_RING} reachable ring tiles)`)

    // the descent itself must DO work somewhere: on an all-level foreign world,
    // find a seed position whose raw seed places >= KEEP_RING+1 cottages on the
    // ring — there plotVillage must drop until the ring breathes again.
    const FLATTIE = () => 6
    let descentProven = false
    outer: for (let gy = 8; gy < 96; gy++) {
        for (let gx = 8; gx < 96; gx++) {
            let raw = 0
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue
                if (cottageSeed(gx + dx, gy + dy) < 40) raw++
            }
            if (raw < KEEP_RING + 1) continue // ring not crowded — nothing to prove here
            const out = plotVillage([{ x: gx, y: gy }], FLATTIE, [])
            const onRing = out.filter(c => Math.max(Math.abs(c.x - gx), Math.abs(c.y - gy)) === 1).length
            if (onRing < raw && onRing <= 8 - KEEP_RING) { descentProven = true; break outer }
        }
    }
    ok(descentProven, `the repair descent is real: on an all-level world a crowded ring sheds cottages until the gate breathes (<= ${8 - KEEP_RING} stand on a crowded ring)`)

    // worlds that offer nothing answer honestly: sea plots no village, a
    // foreign flat keeps one (the law travels with the engine).
    ok(plotVillage([{ x: 100, y: 100 }], () => 0, []).length === 0, 'a gate in open sea gets no village (empty, no crash)')
    ok(plotVillage([{ x: 100, y: 100 }], () => 1, []).length > 0, 'a foreign level land still hosts cottages at its gate')

    // wiring: draw and block read the SAME map, the refusal has its own voice,
    // and the panel carries the village for live parity.
    const src = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/else if \(villageBlock\.has\(nx \+ ',' \+ ny\)\)/.test(src),
        'index.jsx: foot-walk asks the village block before stepping onto a cottage (no more ghost walk-through)')
    ok(/barred with iron/.test(src), 'index.jsx: the barred door speaks when first knocked')
    ok(/S\.cd = 24/.test(src), 'index.jsx: the cottage knock pays its own cooldown (24, under the chapel\'s 26)')
    ok(/if \(villageBlock\.has\(tx \+ ',' \+ ty\)\) drawCottage/.test(src),
        'index.jsx: cottages are PAINTED exactly where they BLOCK — the seen town is the walked town')
    ok(/village: villageTriples\(village\)/.test(src) && /knocked: S\.knocked\.size/.test(src),
        'index.jsx: the village and the knocks ride the harness state (panel compares with the Node sweep)')
}

// PURSE LAW (#2345) — gold rides with the pilgrim and passage is not free.
// Literal expectations (250 / 5 / 20 / day-25) live HERE, not in purse.js —
// a harness that re-reads the module's constants can never go red (#1822).
{
    ok(START_GOLD === 250, 'the purse starts at the original\'s bounty: 250 gold (spec value pinned)')
    ok(FARE === 5, 'the standing fare is 5 gold a passage (spec value pinned)')
    ok(TRIBUTE === 20, 'the day-turn tithe is 20 gold (spec value pinned)')
    // toll law: sound purse pays, light purse is refused, the refusal keeps
    // every coin (refusal is a door, not a fine)
    const t250 = payToll(250)
    ok(t250.paid === true && t250.gold === 245, 'a full purse pays exactly the fare (250 -> 245)')
    const tExact = payToll(FARE)
    ok(tExact.paid === true && tExact.gold === 0, 'the last five gold buy the last passage (exactly zero is enough)')
    const tLight = payToll(FARE - 1)
    ok(tLight.paid === false && tLight.gold === FARE - 1, 'four gold refuseth: no passage and no robbed discount (4 stays 4)')
    const tEmpty = payToll(0)
    ok(tEmpty.paid === false && tEmpty.gold === 0, 'an empty purse refuseth clean (0 stays 0)')
    ok(payToll(-9).gold === 0 && payToll(-9).paid === false, 'a negative purse clamps to zero (no gold debts)')
    const tDet = JSON.stringify(payToll(FARE + 5))
    let tDetOk = true
    for (let i = 0; i < 40; i++) if (JSON.stringify(payToll(FARE + 5)) !== tDet) tDetOk = false
    ok(tDetOk, 'the toll is deterministic (40 recomputes, byte-identical)')
    // tithe law: lands at the bounty, never above it, monotone
    ok(tribute(0) === TRIBUTE, 'the tithe lifts an empty purse by the full tribute (0 -> 20)')
    ok(tribute(START_GOLD - TRIBUTE) === START_GOLD, 'the tithe lands exactly on the starting bounty (230 -> 250)')
    ok(tribute(START_GOLD) === START_GOLD, 'the tithe never mints past the cap (250 stays 250)')
    ok(tribute(-5) === TRIBUTE, 'a negative purse still gets the full tithe (clamped, then tithed)')
    let mon = true, prevT = -1
    for (let g = 0; g <= 300; g++) { const tr = tribute(g); if (tr < prevT) mon = false; prevT = tr }
    ok(mon, 'the tithe is monotone in the purse across 0..300')
    // economy at scale — the two pilgrims: moderate lives on the tithe, a
    // spendthrift drains the bounty and pays the literal day it runs dry.
    let mod = START_GOLD, modOk = true
    for (let d = 1; d <= 30; d++) { for (let n = 0; n < 2; n++) mod = payToll(mod).gold; mod = tribute(mod) }
    modOk = mod === START_GOLD
    ok(modOk, 'a moderate pilgrim (2 boardings a day) rides the tithe forever — the purse never dips from 250')
    // Two computations of the drain, per the #1822 doctrine: a BOOKED loop
    // with the literal constants spelled out here (250 gold, +20 tithe at
    // each dawn after day 0, -5 a toll, 6 a day), and the module-run loop.
    // They must agree, and the booked day must match the hand count: day 23
    // opens with 20 gold (250 - 10*23), so the fifth boarding refuseth.
    let gb = 250, refuseB = -1
    outerBooked: for (let d = 0; d <= 60; d++) {
        if (d > 0) gb = Math.min(250, gb + 20)
        for (let n = 0; n < 6; n++) { if (gb < 5) { refuseB = d; break outerBooked } gb -= 5 }
    }
    let sp = START_GOLD, refusedAt = -1
    outerSpend: for (let d = 0; d <= 60; d++) {
        if (d > 0) sp = tribute(sp)
        for (let n = 0; n < 6; n++) { const t = payToll(sp); if (!t.paid) { refusedAt = d; break outerSpend } sp = t.gold }
    }
    ok(refuseB === 23 && refusedAt === refuseB,
        `a spendthrift (6 boardings a day, net -10) is refused on day ${refusedAt} — booked 23 (day 23 opens with 20 gold, the fifth fare fails), module agrees`)
    let capOk = true, cp = START_GOLD
    for (let d = 1; d <= 40; d++) { cp = tribute(cp); if (cp > START_GOLD) capOk = false }
    ok(capOk, 'the tithe alone can never climb past the bounty across 40 days')
    // the empty purse: the sea is closed until the land pays again
    let shut = true, ep = 0
    for (let i = 0; i < 100; i++) { const t = payToll(ep); if (t.paid) shut = false; ep = t.gold }
    ok(shut, 'a zero purse is refused a hundred boardings on end — the sea is closed to penniless')
    ok(payToll(tribute(0)).paid === true, 'the first tithe reopens the sea (20 gold >= one fare)')
    // winnable with an empty purse: the pilgrimage is the moon's, not the
    // captain's — seven moonlit rides at new moon visit all 8 gates without
    // ever asking a ship (the #1862 chain, re-asserted under purse law).
    const chain = [0]
    for (let ride = 0; ride < 7; ride++) chain.push(routeDest(chain[chain.length - 1], 0, 8))
    ok(new Set(chain).size === 8 && payToll(0).paid === false,
        'winnable with an empty purse: the moon chain reaches all 8 gates while every boarding is refused')
    // purity: purse.js judges numbers only — no positions, no flags, no S.
    const purseSrc = readFileSync('src/games/Britannia/purse.js', 'utf8')
    ok(!/\bS\./.test(purseSrc) && !/\b(ship|x|y)\s*=/.test(purseSrc),
        'purse.js purity: numbers in, numbers out — the purse never touches the walk')
    // wiring: boarding asks the purse BEFORE the keel touches water; the
    // refusal keeps the pilgrim dry and names the fare; payment debits.
    const idx = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/const toll = payToll\(S\.gold\)/.test(idx), 'index.jsx: boarding asks the purse before the keel goes in')
    const refBlock = idx.match(/if \(!toll\.paid\) \{([\s\S]{0,320})\}/)
    ok(!!refBlock && refBlock[1].includes('The captain asketh'),
        'index.jsx: the light-purse refusal names the fare the captain asketh')
    ok(!!refBlock && !refBlock[1].includes('S.ship = true') && !refBlock[1].includes('S.x = nx'),
        'index.jsx: the refusal boards nobody — the pilgrim stays dry and where they stood')
    ok(/S\.gold = toll\.gold/.test(idx), 'index.jsx: a paid passage debits the purse')
    ok(/S\.gold < FARE \? '#e06060'/.test(idx), 'index.jsx: the HUD reddens the purse when the next fare cannot be paid')
    ok(/`Aye, a ship! \$\{FARE\} gold to the captain/.test(idx), 'index.jsx: the boarding toast names the fare paid')
    ok(/const day = Math\.floor\(S\.tick \/ DAY\)/.test(idx) && /S\.gold = tribute\(S\.gold\)/.test(idx),
        'index.jsx: the day turn pays the tithe (boundary read + tribute wired)')
    ok(/New day: the gate-towns tithe \$\{TRIBUTE\} gold into thy purse\./.test(idx),
        'index.jsx: the tithe announces itself in words')
    ok(/PURSE \$\{S\.gold\}/.test(idx), 'index.jsx: the HUD carries the purse as the original did')
    ok(/gold: S\.gold,/.test(idx) && /fare: FARE,/.test(idx), 'index.jsx: gold and the standing fare ride the harness state')
    ok(/\+ S\.gold \* 13\) >>> 0/.test(idx), 'index.jsx: the state hash carries the purse (tolls are hash-visible)')
    ok(/setGold: g => \{ S\.gold = Math\.max\(0, g \| 0\) \}/.test(idx), 'index.jsx: the DEV hook can drive the refusal')
}

// TOLL SEEN (#2351) — the purse law was true but invisible; this makes the
// captain, his boat, his price and the wind all READ on screen. The reach and
// the sail are pure law (numbers in, numbers out) and pinned as law; the rest
// is wiring — the presentation must stay bolted to the payment it describes.
{
    const idx = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    const purseSrc = readFileSync('src/games/Britannia/purse.js', 'utf8')
    const refBlock = idx.match(/if \(!toll\.paid\) \{([\s\S]{0,320})\}/)
    // moorReach: a payable purse moors at the waterline; a light one watches
    // her ride an honest tile further out. Pure, clamped, deterministic.
    ok(moorReach(FARE) === 1, 'moorReach: exactly-the-fare gold moors at the waterline (reach 1)')
    ok(moorReach(START_GOLD) === 1, 'moorReach: a full purse moors at the waterline')
    ok(moorReach(FARE - 1) === 2, 'moorReach: four gold sees the boat ride out of the step (reach 2)')
    ok(moorReach(0) === 2 && moorReach(-9) === 2, 'moorReach: empty and negative purses both watch her ride out (clamped)')
    ok(moorReach(FARE + 1) === moorReach(START_GOLD), 'moorReach: past the fare the reach stops growing (the law, not the number, moves the boat)')
    const mDet = moorReach(2)
    ok(mDet === 2 && moorReach(2) === mDet, 'moorReach: deterministic')
    // sailState: the canvas obeys the named wind class — Origin's ship sails
    // when the wind does and lies becalmed when it does not.
    ok(sailState(0) === 0, 'sailState: BECALMED furles the sail (0)')
    ok(sailState(1) === 1, 'sailState: STEADY sails reefed (1)')
    ok(sailState(2) === 2 && sailState(3) === 2, 'sailState: FRESH and GALE carry full canvas (2)')
    ok(sailState(-3) === 0 && sailState(9) === 2, 'sailState: out-of-range winds clamp into the four classes')
    ok(sailState(1.7) === 1 && sailState(2.9) === 2, 'sailState: fractional wind floors into its class')
    // wiring: the presentation is bolted to the payment.
    ok(/if \(S\.coins\)[\s\S]{0,80}COIN_ARC/.test(idx), 'index.jsx: the coin arc decays on the world clock')
    ok(/S\.coins = \{ ox: nx - dx, oy: ny - dy, dx, dy, t: 0 \}/.test(idx), 'index.jsx: a paid fare looses the coin arc from sand toward deck')
    ok(/S\.purseFlash = 30/.test(idx), 'index.jsx: gold moving flashes the HUD purse')
    ok(/moorReach\(S\.gold\)/.test(idx), 'index.jsx: the moored boat reads the purse before the step')
    ok(/const sail = sailState\(S\.wind\)/.test(idx), 'index.jsx: the under-way sail is set by the wind class')
    ok(/sail === 2 \? 12 : 6/.test(idx), 'index.jsx: reefed canvas is smaller than set canvas')
    ok(/fillRect\(-5, -9, 10, 3\)/.test(idx), 'index.jsx: a becalmed ship shows the furled canvas, not a frozen balloon')
    // the captain's own voice: two deny tones, and NOT the chapel thud reused.
    ok(!!refBlock && (refBlock[1].match(/playTone\(/g) || []).length >= 2,
        'index.jsx: the refusal is the captain\u2019s two-tone deny')
    ok(!!refBlock && !/playSweep\(96, 60/.test(refBlock[1]),
        'index.jsx: the captain no longer borrows the chapel-stone thud')
    ok(/S\.toast = 150; S\.toastMsg = `The captain asketh/.test(idx),
        'index.jsx: the refusal holds the words on screen a beat longer (150)')
    // purity: the new law is still numbers-only, like the purse it extends.
    ok(!/\bS\./.test(purseSrc), 'purse.js stays pure after moorReach: the purse never touches the walk')
    const hullSrc = readFileSync('src/games/Britannia/hull.js', 'utf8')
    ok(!/\bctx\.|\bS\./.test(hullSrc), 'hull.js stays pure after sailState: the hull reads numbers, not the painter')
    // harness visibility: a drive can prove the theatre fired.
    ok(/coinFx: S\.coins \? 1 : 0, purseFlash: S\.purseFlash,/.test(idx), 'index.jsx: coin arc and purse flash ride the harness state')
    ok(/moor: S\.ship \? -1 : moorReach\(S\.gold\), sail: sailState\(S\.wind\)/.test(idx), 'index.jsx: mooring reach and sail state ride the harness state')
}

// ---- town walls (POLISH #2516 ladder): the towns become places ----
// One seeded gate per walled town, stone only on level ground, never strands,
// never costs a road. Expectations (6 walled towns, side names) are BOOKED
// literally HERE — a harness that re-reads walls.js can never go red (#1822).
{
    const terrain = (x, y) => world.get(((x % MAPW) + MAPW) % MAPW, ((y % MAPW) + MAPW) % MAPW)
    const { walls, opens } = plotWalls(gates, terrain)
    const wSet = new Set(walls.map((w) => w.x + ',' + w.y))
    // determinism
    let wDet = true
    const firstW = JSON.stringify([wallTriples(walls), openTriples(opens)])
    for (let i = 0; i < 40; i++) {
        const p = plotWalls(gates, terrain)
        if (JSON.stringify([wallTriples(p.walls), openTriples(p.opens)]) !== firstW) wDet = false
    }
    ok(wDet, 'the wall plot is deterministic (40 recomputes, byte-identical)')

    // booked result on real Britannia
    ok(walls.length > 0 && opens.length === 6, `six gate-towns stand walled on real Britannia (got ${opens.length}; towns 2 and 6 are thin isles — under six level ring tiles, honest skips)`,
        `tiles ${walls.length}, gates ${opens.map((o) => `${o.gi}:${o.dir}`).join(' ')}`)
    ok(opens.every((o) => o.gi >= 0 && o.gi < 8 && 'snew'.includes(o.dir)), 'every opening names a cardinal side of its town')

    // siting law (recomputed here, independently): level ground only, never a
    // gate, sanctum, cottage, or another town's opening
    const sancta = new Set(plotShrines(gates, terrain).filter(Boolean).map((s) => s.x + ',' + s.y))
    const cotta = new Set(plotVillage(gates, terrain, plotShrines(gates, terrain)).map((c) => c.x + ',' + c.y))
    const gateK = new Set(gates.map((g) => g.x + ',' + g.y))
    const openK = new Set(opens.map((o) => o.x + ',' + o.y))
    ok(walls.every((w) => TOWN_FLAT.has(terrain(w.x, w.y))), 'every wall tile stands on level ground (FLAT: grass/heath/plains)')
    ok(walls.every((w) => !gateK.has(w.x + ',' + w.y) && !sancta.has(w.x + ',' + w.y) && !cotta.has(w.x + ',' + w.y) && !openK.has(w.x + ',' + w.y)),
        'walls never cover a gate, a sanctum, a cottage, or an opening')

    // ring law: inside the ring, every level tile is masonry or THE gate
    let ringOK = true
    for (const o of opens) {
        const g = gates[o.gi]
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== 3) continue
            const x = ((g.x + dx) % 256 + 256) % 256, y = ((g.y + dy) % 256 + 256) % 256
            if (!TOWN_FLAT.has(terrain(x, y))) continue
            const k = x + ',' + y
            if (!wSet.has(k) && !(x === o.x && y === o.y)) ringOK = false
        }
    }
    ok(ringOK, 'each walled town: level ring-3 ground is fully walled except the single gate (gaps only where the land itself is not level)')

    // never strands: booked BFS from the gate, around the walls, out to the land
    const reachOut = (g, blocked) => {
        const seen = new Set([g.x + ',' + g.y]); const q = [[g.x, g.y]]
        while (q.length) {
            const [x, y] = q.shift()
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = ((x + dx) % 256 + 256) % 256, ny = ((y + dy) % 256 + 256) % 256
                const k = nx + ',' + ny
                if (seen.has(k) || terrain(nx, ny) === 0 || blocked.has(k)) continue
                if (Math.max(Math.abs(nx - g.x), Math.abs(ny - g.y)) > 7) continue
                seen.add(k); q.push([nx, ny])
            }
        }
        return [...seen].some((k) => {
            const [x, y] = k.split(',').map(Number)
            return Math.max(Math.abs(x - g.x), Math.abs(y - g.y)) > 3
        })
    }
    ok(opens.every((o) => reachOut(gates[o.gi], wSet)), 'no walled town strands its pilgrim: the gate really lets the foot out')

    // never costs a road: rim connectivity at radius 6 unchanged by the walls
    const rimComp = (g, blocked) => {
        const rim = []
        for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== 6) continue
            const x = g.x + dx, y = g.y + dy
            if (terrain(((x % 256) + 256) % 256, ((y % 256) + 256) % 256) !== 0) rim.push([x, y])
        }
        const comp = new Map()
        for (const [x, y] of rim) {
            const k = x + ',' + y
            if (comp.has(k)) continue
            const seen = new Set([k]); const q = [[x, y]]
            while (q.length) {
                const [cx, cy] = q.shift()
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const nx = cx + dx, ny = cy + dy, nk = nx + ',' + ny
                    if (seen.has(nk) || Math.max(Math.abs(nx - g.x), Math.abs(ny - g.y)) > 6) continue
                    if (terrain(((nx % 256) + 256) % 256, ((ny % 256) + 256) % 256) === 0) continue
                    if (blocked.has(nk)) continue
                    seen.add(nk); q.push([nx, ny])
                }
            }
            for (const sk of seen) if (!comp.has(sk)) comp.set(sk, k)
        }
        return comp
    }
    let roadsOK = true
    for (const o of opens) {
        const g = gates[o.gi]
        const after = rimComp(g, wSet), before = rimComp(g, new Set())
        for (const [ka, va] of after) for (const [kb, vb] of after) {
            if (before.get(ka) === before.get(kb) && va !== vb) roadsOK = false
        }
    }
    ok(roadsOK, 'walls never cost a country road (rim connectivity at radius 6 unchanged, every walled town)')

    // foreign worlds answer honestly
    ok(plotWalls([{ x: 100, y: 100 }], () => 0).walls.length === 0, 'a gate in open sea gets no walls (empty, no crash)')
    const flatWorld = plotWalls([{ x: 40, y: 40 }], () => 1)
    ok(flatWorld.walls.length === 23 && flatWorld.opens.length === 1, 'level foreign land: a full 24-tile ring minus one honest gate (23 stones)')

    // purity + wiring
    const wallsSrc = readFileSync('src/games/Britannia/walls.js', 'utf8')
    ok(!/\bctx\.|\bS\./.test(wallsSrc), 'walls.js stays pure: numbers in, tiles out, never the walk itself')
    const wIdx = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(/else if \(wallBlock\.has\(nx \+ ',' \+ ny\)\)/.test(wIdx), 'index.jsx: the foot asks the wall before stepping onto stone')
    ok(/wallBlock\.has\(tx \+ ',' \+ ty\)\) \{ drawWall/.test(wIdx), 'index.jsx: walls are PAINTED exactly where they BLOCK'
    )
    ok(/tiles\.brick \? tiles\.brick : tiles\.classic\[vv\]/.test(wIdx), 'index.jsx: classic mode stamps ORIGIN\'S BRICK.CON on the walls')
    ok(/barrest the way/.test(wIdx) && /enterest the town by its gate/.test(wIdx), 'index.jsx: the wall knocks and the gate threshold both speak')
    ok(/walls: wallTriples\(walls\)/.test(wIdx) && /opens: openTriples\(wallOpens\)/.test(wIdx), 'index.jsx: walls and gates ride the harness state (panel parity)')
    ok(/buildBrickStamps/.test(readFileSync('src/games/Britannia/ega.js', 'utf8')), 'ega.js: BRICK.CON (the held city tileset) is decoded for classic walls')
}

// #4487 mountain law — the grey peaks bar the foot (Ultima IV, Origin 1985)
{
    const idx = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    ok(isRock(3) === true && isRock(0) === false && isRock(1) === false && isRock(4) === false && isRock(6) === false && isRock(7) === false && isRock(8) === false,
        'isRock names terrain 3 alone (sea boards, hills/heath/plains/sand/grass walk)')
    ok(!isSea(3) && isLand(3) && isRock(3), 'terrain 3 is land AND rock — a peak, not water')
    let rockTiles = 0
    for (let y = 0; y < MAPW; y++) for (let x = 0; x < MAPW; x++) if (isRock(world.get(x, y))) rockTiles++
    ok(rockTiles > 200, `real Britannia has mountains to bar the foot (${rockTiles} rock tiles, ${(rockTiles / land * 100).toFixed(1)}% of land)`)
    // painted where blocked: the mountain tile renders the grey stone palette
    ok(/^#4c4636/.test(TERR[3][0]), 'the mountain tile renders grey stone (the peak is seen before it is felt)')
    // never strands: the same set of gates stands on foot whether or not the peaks
    // bar the way (gates V/VI are isles — the ship's business both ways)
    const footFree = bfs(gates[0].x, gates[0].y, v => !isSea(v))
    const footRock = bfs(gates[0].x, gates[0].y, v => !isSea(v) && !isRock(v))
    const gatesReach = (seen) => gates.filter(g => seen.has(wrap(g.x) + ',' + wrap(g.y))).length
    ok(gatesReach(footFree) === gatesReach(footRock) && gatesReach(footRock) === 6,
        `mountains strand no reachable gate: ${gatesReach(footRock)}/8 foot-reachable with rock vs ${gatesReach(footFree)}/8 without (the isles stay the ship's business)`)
    // no arrival is walled in by rock: every gate keeps a foot exit or its own warp
    ok(gates.every(g => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const v = world.get(g.x + dx, g.y + dy); return !isSea(v) && !isRock(v) })),
        'no gate is locked by stone: every landing keeps a foot exit (and the gate to warp on)')
    ok(/else if \(isRock\(v\)\)/.test(idx), "index.jsx: the pilgrim's foot asks the mountain before it steps")
    ok(/the mountain barrest the way/.test(idx), 'index.jsx: the first grey mile names the way round')
    ok(/rockKnocks: S\.rockKnocks\.size/.test(idx), 'index.jsx: mountain knocks ride the harness state (drive parity)')
    ok(/playSweep\(58, 32/.test(idx) && /playNoise\(0\.14, 0\.12\)/.test(idx), 'index.jsx: the mountain has its own lowest knock (distinct from wall and chapel)')
}

// #4491 the company — the Avatar never walks alone (Ultima IV, Origin 1985)
{
    const idx = readFileSync('src/games/Britannia/index.jsx', 'utf8')
    const av = readFileSync('src/games/Britannia/avatar.js', 'utf8')
    // the fellowship: four on the map, three trailing
    ok(PARTY === 3, 'the fellowship is four: the Avatar plus three companions, as the original\'s map walked')
    ok(MATES.length === PARTY && new Set(MATES.map(m => m.CLOAK)).size === PARTY && new Set(MATES.map(m => m.HEAD)).size === PARTY && MATES.every(m => m.name && m.TRIM && m.SKIN),
        'three distinct companions on the shelf (own cloak, trim, skin and headgear each — never a clone of the Avatar)')
    ok(!/Math\.random|Date\.now|document\./.test(av.slice(av.indexOf('export const MATES'))), 'drawCompanion stays pure canvas ops — seeded art, headless-provable')
    // bunched at the leader's feet while the wake is short (spawn, landing, warp)
    const rest0 = resetWake([], 60, 60)
    const rest = [0, 1, 2].map(w => memberState(rest0, 60, 60, false, 0, w))
    ok(rest.every((m, i) => m.resting && m.x === 60 + REST[i][0] && m.y === 60 + REST[i][1]),
        'the party bunches at the leader\'s feet before the trail runs deep (the diamond the map gathers in at rest)')
    ok(new Set(rest.map(m => m.x + ',' + m.y)).size === PARTY && rest.every(m => m.x !== 60 || m.y !== 60),
        'companions never stand on the Avatar\'s own tile (no heel-standing heap at rest)')
    // the wake law: every companion sits on a tile the leader himself stood on.
    // Replay a fixed march — no dice anywhere, so the trail is pure history.
    const march = []
    const w = resetWake([], 20, 20)
    const path = [[1, 0], [1, 0], [0, 1], [1, 0], [-1, 0], [0, 1], [0, 1], [1, 0], [1, 0], [1, 0], [0, -1], [1, 0]]
    let cx = 20
    let cy = 20
    const seenByLeader = new Set(['20,20'])
    for (const [dx, dy] of path) {
        cx = wrap(cx + dx); cy = wrap(cy + dy)
        if (w[w.length - 1].x === cx && w[w.length - 1].y === cy) continue // a refusal leaves no ghost step
        pushWake(w, cx, cy)
        seenByLeader.add(cx + ',' + cy)
        march.push([cx, cy])
    }
    const deep = [0, 1, 2].map(i => memberState(w, cx, cy, true, 5, i))
    ok(deep.every((m, i) => m.x === w[w.length - 2 - i].x && m.y === w[w.length - 2 - i].y),
        'every companion stands exactly (i+1) tiles back in the leader\'s own wake')
    ok(deep.every(m => seenByLeader.has(m.x + ',' + m.y)),
        'no companion ever occupies a tile the pilgrim has not proved safe')
    ok(new Set(deep.map(m => m.x + ',' + m.y)).size === PARTY && deep.every(m => m.x !== cx || m.y !== cy),
        'after a mile the file is strung out: three distinct tiles, none under the Avatar')
    ok(deep.every((m, i) => i === 0 || (m.x !== deep[i - 1].x || m.y !== deep[i - 1].y)),
        'the file never doubles back onto itself (single file, first-in-first-walked)')
    // faces: a mate looks along the trail toward the leader — the file reads walking
    const turns = resetWake([], 10, 10)
    pushWake(turns, 10, 9); pushWake(turns, 11, 9)
    ok(memberState(turns, 11, 9, true, 1, 0).face === 'right' && memberState(turns, 11, 9, true, 1, 1).face === 'up',
        'the trailing mates face along the path toward the pilgrim (right at the corner, up the lane behind)')
    ok(memberState([{ x: 1, y: 5 }, { x: 0, y: 5 }, { x: 255, y: 5 }], 255, 5, true, 1, 0).face === 'left',
        'the seam reads true: a mate at x=0 has the leader at x=255 one tile west, and faces him')
    // refusals leave no ghost steps; boarding and warps reform the company
    const before = w.length
    pushWake(w, cx, cy)
    ok(w.length === before, 're-pressing the same tile leaves no phantom footstep in the wake')
    const marchLen = w.length // resetWake works in place — bank the march length before collapsing w
    const aboard = resetWake(w, 100, 100)
    ok(aboard.length === 1 && memberState(aboard, 100, 100, false, 0, 0).resting,
        'the wake collapses to the leader on board and warp — the company reforms at the far side, not marooned')
    // determinism + cap
    const wA = resetWake([], 20, 20)
    const wB = resetWake([], 20, 20)
    for (const [dx, dy] of path) { cx = wrap(cx + dx); cy = wrap(cy + dy); pushWake(wA, cx, cy); pushWake(wB, cx, cy) }
    ok(JSON.stringify(wA) === JSON.stringify(wB) && wA.length === marchLen,
        'the wake is deterministic: the same march replays tile-identical (replay and RL-friendly)')
    const capped = resetWake([], 0, 0)
    for (let i = 1; i <= WAKE_CAP + 60; i++) pushWake(capped, wrap(i), 0)
    ok(capped.length === WAKE_CAP, `the wake caps at ${WAKE_CAP} tiles (a long march never grows the trail)`)
    const capMates = [0, 1, 2].map(i => memberState(capped, wrap(WAKE_CAP + 60), 0, true, 3, i))
    ok(capMates.every(m => !m.resting), 'even at cap the file walks the wake, never the rest diamond')
    // wiring pins: the real game records, reforms, hides and paints the company
    ok(/pushWake\(S\.trail, nx, ny\)/.test(idx), 'index.jsx: every footstep is recorded in the wake')
    ok((idx.match(/seedWake\(S\)/g) || []).length >= 5, `index.jsx: the company forms up at spawn, start, reset, landing, warp and the DEV seats (${(idx.match(/seedWake\(S\)/g) || []).length} sites)`)
    ok(/resetWake\(S\.trail, nx, ny\)/.test(idx), 'index.jsx: boarding collapses the wake — the company goes below decks with the hull')
    ok(/mates: S\.ship \|\| S\.warp \? null/.test(idx), 'index.jsx: the company rides the warp and the ship out of sight, as the swirl and the hull should')
    ok(/drawCompanion\(ctx, q\.m\.face/.test(idx), 'index.jsx: the companions are painted on foot, back-to-front around the Avatar')
    ok(/wakeLen: S\.trail\.length/.test(idx), 'index.jsx: the wake rides the harness state (drive parity)')
}

console.log(fails ? `\nBRITANNIA: ${fails} FAILURES` : '\nBRITANNIA: all checks pass')
process.exit(fails ? 1 : 0)
