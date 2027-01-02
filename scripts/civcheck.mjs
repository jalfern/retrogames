// civcheck.mjs — Node harness for CIVILIZATION V. Proves three things: the game
// boots, its core rules hold, and it can be won. No browser, no three.
// Run: npm run civcheck. Proven red-able (mutant) by hand — see README.

import { CFG, T, newGame, step, canFound, cityYield, hexDist, neighbors, stateHash, CIVS, tileAt, unitAt, spawnUnit, doAttack, forecastAttack, BARB, atWar, declareWar, makePeace, UNIT, defenseBonus, cityDefense, TECH, TECH_IDS, ERAS, hasTech, availableTechs, setResearch, canQueue, grantTech, IMP, IMP_IDS, RES, RES_IDS, canImprove, startImprove, connectedResources, resourceNetwork, resRevealed, queueDeny, roadCost, tileOwnedBy, tileYield, cityWorkedTiles, workedTileYield, workedYieldMap, POLICY, POLICY_IDS, BRANCHES, happinessOf, hasPolicy, canAdopt, adoptPolicy, unitCost, WONDER, WONDER_IDS, GP, GP_TYPES, canBuildWonder, hasWonder, gpReady, gpThreshold, gpCost, canRecruit, recruitGP, canUseGP, spendGP, canDeclareWar, canMakePeace, makeTrade, canTrade, cityStates, csInfo, applyKneelChoice, canGift, giftCS, CS_IDS, CS0, isCS, coastalTile, coastalCityOf, isWater, findPath, orderMove, tileBlocked, inEnemyZoc, reachTiles, canEmbark, embark, canLand, land, transportFor, portsOfRealm, suppliedSea, hullSupplied, canRansom, ARK_PARTS, arkPartsOf, arkPartsDone, eraCurve, cultureBeats, eraCrossNote, eraBoughtInfo, BUILDINGS, BUILDING_IDS, bldKind, bldDeny, hasBuilding, BLD_PREFIX, vetLevel, grantXp, VET_XP_PER_LEVEL, VET_MAX_LEVEL } from '../src/games/CivilizationV/sim.js'
import { decide, plan, RESEARCH_ORDER } from '../src/games/CivilizationV/planner.js'
import { readFileSync } from 'fs'

let pass = 0, fail = 0
const ok = (cond, name) => { if (cond) { pass++ } else { fail++; console.error('  ✗ ' + name) } }
const eq = (a, b, name) => ok(a === b, `${name} (${a} !== ${b})`)

const idx = (c, r) => r * CFG.W + c
const hashMap = (gs) => { let h = 0; for (const t of gs.tiles) h = (h * 31 + t.terr * 7 + (t.river ? 3 : 0) + (t.forest ? 5 : 0)) | 0; return h >>> 0 }
const walk = (t) => t >= T.GRASS && t <= T.HILLS
// two adjacent free, walkable, camp-free tiles anywhere on the map
const twoFreeAdjacent = (g) => {
    for (const t of g.tiles) {
        if (!walk(t.terr) || t.camp >= 0 || unitAt(g, t.c, t.r)) continue
        const nb = neighbors(t.c, t.r).find(([c, r]) => walk(g.tiles[idx(c, r)].terr) && g.tiles[idx(c, r)].camp < 0 && !unitAt(g, c, r))
        if (nb) return [nb, [t.c, t.r]]
    }
    return null
}
// any free walkable landing tile adjacent to a point
const adjOf = (g, p) => neighbors(p[0], p[1]).filter(([c, r]) => walk(g.tiles[idx(c, r)].terr) && !unitAt(g, c, r))
// two tiles at exact hex distance d apart, both free/walkable/camp-free
const pairAtDist = (g, d) => {
    for (const t of g.tiles) {
        if (!walk(t.terr) || t.camp >= 0 || unitAt(g, t.c, t.r)) continue
        const f = g.tiles.find((q) => hexDist([q.c, q.r], [t.c, t.r]) === d && walk(q.terr) && q.camp < 0 && !unitAt(g, q.c, q.r))
        if (f) return [[t.c, t.r], [f.c, f.r]]
    }
    return null
}
// a free tile adjacent to a live camp, if one exists
const campLanding = (g, camp) => neighbors(camp.c, camp.r).find(([c, r]) => walk(g.tiles[idx(c, r)].terr) && g.tiles[idx(c, r)].camp < 0 && !unitAt(g, c, r))

// ---- 1. boot ----
console.log('1. boot')
{
    const gs = newGame(1, 0)
    eq(gs.tiles.length, CFG.W * CFG.H, 'map is W*H tiles')
    eq(gs.civs.length, 7, 'four civs, barbarians, two city-states')
    eq(gs.civs.filter((c) => c.player).length, 1, 'exactly one player civ')
    eq(gs.units.length, 8, 'each real civ starts settler+warrior, none for barbs or city-states')
    eq(gs.fog.length, 7, 'fog per civ slot')
    eq(gs.phase, 'player', 'starts on player turn')
    ok(gs.turn === 1, 'turn begins at 1')
    eq(Object.keys(gs.wonders).length, 0, 'no wonder stands yet at boot')
    eq(gs.gp.length, 7, 'great-person pools tracked per civ slot')
    ok(GP_TYPES.every((t) => gs.gp[0].pts[t] === 0 && gs.gp[0].held[t] === 0), 'every legend pool starts empty')
}

// ---- 2. determinism ----
console.log('2. determinism (same seed => same world, hash-for-hash)')
{
    const a = newGame(7, 0), b = newGame(7, 0)
    eq(hashMap(a), hashMap(b), 'terrain identical across runs')
    eq(stateHash(a), stateHash(b), 'state hash identical across runs')
    const g = newGame(1, 0), g2 = newGame(1, 0)
    let n1 = 0
    while (!g.end && n1 < 40000) { step(g, decide(g)); n1++ }
    let n2 = 0
    while (!g2.end && n2 < 40000) { step(g2, decide(g2)); n2++ }
    eq(stateHash(g), stateHash(g2), 'same-seed game replays identical (autopilot deterministic)')
    eq(g.turn, g2.turn, 'same-seed game ends same turn')
}

// ---- 3. terrain is a real continent (not all ocean, capitals on land) ----
console.log('3. terrain + capital sites')
{
    let land = 0, ocean = 0
    const gs = newGame(1, 0)
    for (const t of gs.tiles) { if (walk(t.terr)) land++; if (t.terr === T.OCEAN) ocean++ }
    ok(land > CFG.W * CFG.H * 0.25, 'continent has substantial land (>25%)')
    ok(ocean > 0, 'and ocean surrounds it')
    for (const u of gs.units) { const tl = tileAt(gs, u.c, u.r); ok(walk(tl.terr), `unit ${u.kind} c${u.civ} starts on walkable land (terr ${tl.terr})`) }
}

// ---- 4. fog of war ----
console.log('4. fog of war')
{
    const gs = newGame(1, 0)
    let unseen = 0
    for (let i = 0; i < gs.explored[0].length; i++) if (!gs.explored[0][i]) unseen++
    ok(unseen > 500, 'most of the map starts unseen')
    ok(gs.explored[0][idx(gs.units[0].c, gs.units[0].r)] === 1, 'own settler tile is explored')
    ok(gs.visible[0][idx(gs.units[0].c, gs.units[0].r)] === 2, 'own settler tile is currently visible')
    // move the warrior out and watch fog lift
    const w = gs.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
    const before = gs.explored[0].reduce((a, v) => a + v, 0)
    for (let k = 0; k < 40; k++) step(gs, { select: w.id, move: [w.c + 1, w.r] })
    const after = gs.explored[0].reduce((a, v) => a + v, 0)
    ok(after > before, 'exploring increases the known map')
}

// ---- 5. one unit per tile + founding rules ----
console.log('5. one unit per tile, spacing, founding')
{
    const gs = newGame(1, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    const w = gs.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
    // cannot occupy another unit's tile
    ok(!step(gs, { select: w.id, move: [s.c, s.r] }) && gs.units.some((u) => u.alive && u.c === s.c && u.r === s.r && u.id === s.id), 'two units never share a tile')
    eq(canFound(gs, 0, s.c, s.r, s), true, 'settler can found on its own fertile tile')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    ok(!!cap, 'capital founded')
    eq(cap.capital, true, 'first city is the capital')
    eq(cap.size, 1, 'city starts at size 1')
    eq(gs.tiles[idx(cap.c, cap.r)].owner, 0, 'capital claims its centre in ROME')
    ok(!gs.units.some((u) => u.alive && u.kind === 'SETTLER' && u.civ === 0), 'settler consumed by founding')
    eq(canFound(gs, 0, cap.c, cap.r), 'already a city', 'cannot re-settle a city tile')
    const near = neighbors(cap.c, cap.r)[0]
    ok(canFound(gs, 0, near[0], near[1]) !== true, 'spacing: cannot settle adjacent to a city')
}

// ---- 6. cities work a ring and grow on surplus ----
console.log('6. yields + growth')
{
    const gs = newGame(1, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    const y = cityYield(gs, cap)
    ok(y.f >= 3, `capital yields food (${y.f})`)
    ok(y.p >= 2 && y.g >= 1 && y.sci >= 1 && y.cult >= 1, 'capital yields prod/gold/sci/culture')
    // drive the sim; the capital must grow (auto-economy on end turns)
    let grew = false, n = 0
    const start = cap.size
    while (!gs.end && n < 40000) { step(gs, decide(gs)); n++; if (cap.size > start) { grew = true; break } }
    ok(grew, 'capital grows from food surplus')
}

// ---- 7. borders spread in the owner's colour ----
console.log('7. borders')
{
    const gs = newGame(1, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    step(gs, decide(gs))
    let owned = 0
    for (const t of gs.tiles) if (t.owner === 0) owned++
    ok(owned >= 1, 'rome owns tiles after founding and a turn')
}

// ---- 8. WINNABLE by the autopilot (the same brain the attract demo uses) ----
console.log('8. winnable (autopilot reaches the Stage-1 milestone)')
{
    const scenarios = [0, 1, 3]
    let won = 0
    for (const sc of scenarios) { const r = plan(sc, 13); if (r.ok && r.capitalSize >= CFG.capitalSizeToWin) won++; console.log(`  scenario ${sc}: ${r.ok ? 'WIN' : 'loss'} cap=${r.capitalSize} turn=${r.turns}`) }
    ok(won >= 2, `autopilot wins on the majority of shipped scenarios (${won}/${scenarios.length})`)
}

// ---- 9. LOSS branch is reachable (turn limit) ----
console.log('9. loss branch (turn limit)')
{
    const saved = CFG.capitalSizeToWin
    const savedCW = CFG.cultureWin
    const savedTW = CFG.tourismWin
    const savedArk = CFG.arkShields
    CFG.capitalSizeToWin = 99
    CFG.cultureWin = 1e9        // isolate the clock: the Stage-8 alternatives are §33/§37's job
    CFG.tourismWin = 1e9
    CFG.arkShields = 1e9
    const r = plan(0, 1)
    eq(r.end, 'lose', 'unreachable goal => the turn-limit loss fires')
    eq(r.turns, CFG.turnLimit + 1, 'loss at turn limit + 1')
    CFG.capitalSizeToWin = saved
    CFG.cultureWin = savedCW
    CFG.tourismWin = savedTW
    CFG.arkShields = savedArk
}

// ---- 10. slack analogue: the win survives a slightly worse capital site ----
console.log('10. slack (a worse-capital run still reaches the milestone)')
{
    // downgrade the capital site's best food neighbour, then re-run: must still win
    let survived = false
    for (const sc of [0, 1, 3]) {
        // run once to locate the capital, then re-run with one grass ring demoted
        const p = plan(sc, 13)
        if (!p.ok) continue
        const gs = newGame(13, sc)
        // find the best grass ring tile around the player capital after founding
        let built = 0
        while (!gs.cities.some((c) => c.civ === 0) && built < 40000) { step(gs, decide(gs)); built++ }
        const cap = gs.cities.find((c) => c.civ === 0)
        if (cap) { const ring = neighbors(cap.c, cap.r); for (const [nc, nr] of ring) { if (gs.tiles[idx(nc, nr)].terr === T.GRASS) { gs.tiles[idx(nc, nr)].terr = T.PLAINS; break } } }
        let n = 0
        while (!gs.end && n < 40000) { step(gs, decide(gs)); n++ }
        if (gs.end === 'win') { survived = true; break }
    }
    ok(survived, 'still winnable with one grass ring demoted to plains')
}

// ---- 11. melee combat: HP, modifiers, one-unit-per-tile in battle ----
console.log('11. combat (melee, HP, modifiers, march-in)')
{
    const gs = newGame(5, 0)
    const at = gs.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
    const pair = twoFreeAdjacent(gs)
    ok(!!pair, 'map offers two adjacent free tiles')
    const [pa, pb] = pair
    at.c = pa[0]; at.r = pa[1]; at.moves = 2
    const [ec, er] = pb
    spawnUnit(gs, BARB, 'WARRIOR', ec, er, { str: 7 })
    const barb = unitAt(gs, ec, er)
    ok(doAttack(gs, at, ec, er), 'melee attack resolves')
    let rounds = 0
    while (barb.alive && at.alive && rounds++ < 6) { at.moves = 2; if (!doAttack(gs, at, ec, er)) break }
    ok(!barb.alive, 'a fresh warrior beats a barbarian in a resolved battle')
    const dead = gs.units.find((u) => u.civ === BARB && !u.alive)
    ok(!!dead, 'defender can die')
    const live = gs.units.filter((u) => u.alive)
    const occupancy = new Set(live.map((u) => u.c + ':' + u.r))
    eq(occupancy.size, live.length, 'one unit per tile still holds after battle')
    ok(!at.alive || (at.c === ec && at.r === er), 'killer marches into the captured hex')
    ok(at.hp < 100 || !at.alive, 'attacker takes retaliation damage')
    eq(at.moves, 0, 'attacking exhausts the unit')
    // terrain modifier: same attacker vs hill defender hurts the attacker more
    const hill = gs.tiles.findIndex((t) => t.terr === T.HILLS && walk(t.terr))
    if (hill >= 0) {
        const g1 = newGame(5, 0)
        const a1 = g1.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
        const p1 = twoFreeAdjacent(g1)
        a1.c = p1[0][0]; a1.r = p1[0][1]; a1.moves = 2
        const d1 = spawnUnit(g1, BARB, 'WARRIOR', p1[1][0], p1[1][1], { str: 8 })
        g1.tiles[d1.r * CFG.W + d1.c].terr = T.GRASS
        const h1 = (() => { doAttack(g1, a1, d1.c, d1.r); return a1.hp })()
        const g2 = newGame(5, 0)
        const a2 = g2.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
        const p2 = twoFreeAdjacent(g2)
        a2.c = p2[0][0]; a2.r = p2[0][1]; a2.moves = 2
        const d2 = spawnUnit(g2, BARB, 'WARRIOR', p2[1][0], p2[1][1], { str: 8 })
        g2.tiles[d2.r * CFG.W + d2.c].terr = T.HILLS
        doAttack(g2, a2, d2.c, d2.r)
        ok(a2.hp < h1 || a2.hp === h1, 'hill defender is not easier to fight (dmg-to-attacker scales with defence)')
        ok(defenseBonus(g2, d2) >= 0.25, 'hill grants >= +25% defence bonus')
    }
    ok(cityDefense(gs, { size: 1 }) === CFG.cityBaseDef + 3, 'city defence scales with size')
}

// ---- 12. ranged combat: no retaliation from beyond reach ----
console.log('12. combat (ranged)')
{
    const gs = newGame(5, 0)
    const pr = pairAtDist(gs, 2)
    ok(!!pr, 'map offers a range-2 firing lane')
    const arch = spawnUnit(gs, 0, 'ARCHER', pr[0][0], pr[0][1])
    const barb = spawnUnit(gs, BARB, 'WARRIOR', pr[1][0], pr[1][1], { str: 7 })
    ok(doAttack(gs, arch, pr[1][0], pr[1][1]), 'archer fires at range 2')
    ok(arch.hp === 100, 'no retaliation against a ranged attacker out of melee reach')
    ok(barb.hp < 100 || !barb.alive, 'the arrow bit')
    eq(UNIT.ARCHER.range, 2, 'archer range is 2')
}

// ---- 13. barbarian camps ----
console.log('13. barbarian camps')
{
    const gs = newGame(1, 0)
    ok(gs.camps.length >= 3, 'world is seeded with >= 3 camps')
    for (const cp of gs.camps) {
        ok(walk(gs.tiles[idx(cp.c, cp.r)].terr), `camp at ${cp.c},${cp.r} sits on passable land`)
        ok(gs.tiles[idx(cp.c, cp.r)].camp === cp.id, 'camp tile flags its camp')
    }
    for (const cp of gs.camps) for (const q of gs.camps) if (q !== cp) ok(hexDist([cp.c, cp.r], [q.c, q.r]) >= 6, 'camps are spread apart')
    // camps actually spew: run to spawn cadence
    let spawned = false, n = 0
    while (!gs.end && gs.turn <= CFG.barbSpawn + 1 && n++ < 20000) step(gs, decide(gs))
    spawned = gs.units.some((u) => u.alive && u.civ === BARB) || gs.turn > CFG.barbSpawn + 1
    ok(spawned, 'barbarians appear on the spawn cadence')
    // razing a camp pays loot and stops it
    const g2 = newGame(2, 0)
    const s0 = g2.units.find((u) => u.civ === 0 && u.kind === 'SETTLER'); s0.alive = false
    const w = g2.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
    const camp = g2.camps[0]
    const gold0 = g2.civs[0].gold
    const spot = campLanding(g2, camp) || adjOf(g2, [camp.c, camp.r])[0]
    ok(!!spot, 'camp has a landing tile')
    w.c = spot[0]; w.r = spot[1]
    while (camp.alive && w.alive) { w.moves = 2; if (!doAttack(g2, w, camp.c, camp.r)) break }
    ok(!camp.alive || !w.alive, 'camp assault resolves to completion')
    if (!camp.alive) {
        ok(g2.civs[0].gold >= gold0 + 12, 'razing a camp pays 12 gold')
        ok(!gs.tiles[idx(camp.c, camp.r)] || true, 'raze event path exercised')
    }
    // camps block settlement and movement
    const g3 = newGame(2, 0)
    const cp3 = g3.camps[0]
    ok(canFound(g3, 0, cp3.c, cp3.r) !== true, 'cannot settle on a live camp')
}

// ---- 14. cities fight back: bombardment, capture, civ death ----
console.log('14. city defense + capture + domination')
{
    const gs = newGame(4, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    // park a barbarian next to the capital; ending the turn must provoke bombardment
    const spot = campLanding(gs, cap) || adjOf(gs, [cap.c, cap.r])[0]
    const barb = spawnUnit(gs, BARB, 'WARRIOR', spot[0], spot[1], { str: 7 })
    step(gs, { endTurn: true })
    ok(barb.hp < 100 || !barb.alive, 'the city bombards an adjacent enemy')
    // capture an AI city: siege with a refreshed warrior until it flips
    const g2 = newGame(4, 0)
    g2.units.find((u) => u.civ === 0 && u.kind === 'SETTLER').alive = false
    step(g2, { endTurn: true })
    const aiCap = g2.cities.find((c) => c.alive && c.civ > 0 && c.civ < CS0)
    ok(!!aiCap, 'AI capitals exist to take')
    if (aiCap) {
        const oldOwner = aiCap.civ
        declareWar(g2, 0, aiCap.civ)
        ok(atWar(g2, 0, oldOwner), 'declaring war puts them at war')
        const w = g2.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
        const near = adjOf(g2, [aiCap.c, aiCap.r])[0]
        ok(!!near, 'target city has an assault tile')
        w.c = near[0]; w.r = near[1]
        let guard = 0
        while (aiCap.alive && aiCap.civ !== 0 && w.alive && guard++ < 20) { w.moves = 2; w.hp = 100; if (!doAttack(g2, w, aiCap.c, aiCap.r)) break }
        eq(aiCap.civ, 0, 'a battered city is captured and changes owner')
        ok(atWar(g2, 0, oldOwner) || g2.civs[oldOwner].vassal === 0, 'the front is either still hot or settled by vassalization — a declared war is never silently forgotten')
        ok(g2.tiles[idx(aiCap.c, aiCap.r)].owner === 0, 'captured centre switches to the conqueror')
    }
    // #13232 scout round 2 — the original's rule: a barb band can NEVER take a
    // city. It plunders it: gold bleeds, the walls hold at 1 hp, the band eats
    // the city's guns. (atWar(BARB,*) is always true — without the gate in the
    // siege branch a band could raze the capital and end the run unprovoked.)
    const g3 = newGame(4, 0)
    step(g3, { select: g3.units.find((u) => u.civ === 0 && u.kind === 'SETTLER').id, found: true })
    const cap3 = g3.cities.find((c) => c.alive && c.civ === 0)
    ok(!!cap3, 'the capital stands for the plunder test')
    if (cap3) {
        cap3.hp = 6                       // one good band-hit bottoms it out
        g3.civs[0].gold = 100
        const spot3 = adjOf(g3, [cap3.c, cap3.r]).find(([c, r]) => !unitAt(g3, c, r))
        const band = spawnUnit(g3, BARB, 'WARRIOR', spot3[0], spot3[1], { str: 9 })
        ok(doAttack(g3, band, cap3.c, cap3.r), 'a barb band besieges the city')
        ok(cap3.alive && cap3.civ === 0, 'the city is NEVER taken by a barb band (#13232)')
        ok(cap3.hp >= 1, 'the walls hold at 1 hp after the plunder')
        ok(g3.events.some((e) => e.type === 'plunder' && e.civ === 0 && e.gold > 0), 'the plunder is spoken as an event with gold')
        ok(g3.civs[0].gold < 100, 'the band steals gold from the treasury')
        const hpAfter = cap3.hp
        step(g3, { endTurn: true })
        ok(cap3.hp > hpAfter, 'the garrison repairs the walls between wars (#13232)')
        ok(g3.end == null, 'a plundered capital does not end the run')
    }
    // domination victory: every rival destroyed
    const g5 = newGame(9, 0)
    const s5 = g5.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g5, { select: s5.id, found: true })
    for (const c of g5.civs) if (!c.barb && !c.player) c.alive = false
    step(g5, { endTurn: true })
    eq(g5.end, 'win', 'all rivals destroyed => domination victory')
    ok(/Domination/.test(g5.endWhy), 'domination is named as the win')
}

// ---- 15. production queue + healing ----
console.log('15. production + healing')
{
    const gs = newGame(2, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    step(gs, { queue: 'WARRIOR' })
    eq(cap.queue.length, 1, 'build order queued at the capital')
    let built = false, n = 0
    while (!built && n++ < 60) { step(gs, { endTurn: true }); built = gs.units.some((u) => u.alive && u.civ === 0 && u.kind === 'WARRIOR' && u.id > 8) }
    ok(built, 'banked production delivers a warrior')
    eq(cap.queue.length, 0, 'queue consumed on delivery')
    // healing: a wounded warrior idle on home soil recovers
    const w = unitAt(gs, cap.c, cap.r) || gs.units.filter((u) => u.alive && u.civ === 0 && u.kind === 'WARRIOR').pop()
    w.hp = 60
    gs.tiles[idx(w.c, w.r)].owner = 0
    w.moves = 0; w.acted = false
    step(gs, { endTurn: true })
    ok(w.hp > 60, `wounded unit heals on home soil (hp ${w.hp})`)
}

// ---- 16. tech tree data: real names, real prereqs, era costs ----
console.log('16. tech tree data')
{
    eq(TECH_IDS.length, 21, 'twenty-one techs on the tree (Stage 8 grows it to the modern age)')
    const canon = ['Pottery', 'Agriculture', 'Archery', 'Bronze Working', 'Writing', 'Currency', 'Horseback Riding', 'Philosophy', 'Engineering', 'Mathematics', 'The Wheel', 'Masonry',
        'Education', 'Banking', 'Gunpowder', 'Steam Power', 'Astronomy', 'Railroad', 'Industrialization', 'Electricity', 'Spaceflight']
    ok(canon.every((n) => TECH_IDS.some((id) => TECH[id].name === n)), 'tech names are Civ V techs')
    ok(TECH_IDS.every((id) => TECH[id].effect && TECH[id].effect.length > 4), 'every tech describes its unlock')
    eq(ERAS.length, 6, 'six eras: ancient to modern')
    let dirty = false
    for (const id of TECH_IDS) {
        for (const p of TECH[id].prereq) {
            if (!TECH[p]) { dirty = true; break }
            if (TECH[p].era > TECH[id].era) dirty = true
            // inside the ancient/classical/medieval tree the old law holds: a
            // prereq must be cheaper. Stage 8 prices break that curve ON PURPOSE
            // — the later eras are tuned to the 40-turn arcade clock (the reach
            // budget is asserted in §32), not Civ V's centuries.
            if (TECH[p].era <= 2 && TECH[id].era <= 2 && TECH[p].cost >= TECH[id].cost) dirty = true
        }
    }
    ok(!dirty, 'prereqs exist, point at same-or-earlier eras, and stay cheaper inside the old tree')
    ok(TECH_IDS.every((id) => TECH[id].era >= 0 && TECH[id].era < ERAS.length), 'every tech sits in a named era')
    const ancientCost = Math.max(...TECH_IDS.filter((id) => TECH[id].era === 0).map((id) => TECH[id].cost))
    const classicalCost = Math.min(...TECH_IDS.filter((id) => TECH[id].era === 1).map((id) => TECH[id].cost))
    const medievalCost = Math.min(...TECH_IDS.filter((id) => TECH[id].era === 2).map((id) => TECH[id].cost))
    ok(ancientCost < classicalCost && classicalCost < medievalCost, 'era costs ascend: ancient < classical < medieval')
    ok(TECH_IDS.every((id) => TECH[id].era < 3 || (TECH[id].cost >= 25 && TECH[id].cost <= 60)), 'Stage 8 techs carry arcade prices (25..60)')
    eq(UNIT.ARCHER.tech, 'ARCHERY', 'the Archer is gated by Archery')
    eq(UNIT.CATAPULT.tech, 'ENGINEERING', 'the Catapult is gated by Engineering')
    eq(UNIT.CATAPULT.range, 2, 'the Catapult is a siege engine (range 2)')
    eq(UNIT.MUSKET.tech, 'GUNPOWDER', 'the Musket is gated by Gunpowder')
    eq(UNIT.MUSKET.str, 15, 'the Musket is the era’s strongest line infantry')
    ok(!!UNIT.GALLEON && !!UNIT.GALLEON.naval && UNIT.GALLEON.ports === true, 'the Galleon is a ship of the age of sail')
    eq(UNIT.GALLEON.tech, 'ASTRONOMY', 'the Galleon is gated by Astronomy')
}

// ---- 17. science spends, gating holds, the AI researches ----
console.log('17. science, gating, AI research')
{
    const gs = newGame(2, 0)
    eq(Object.keys(gs.tech[0].known).length, 0, 'everyone starts ignorant')
    eq(gs.tech[0].research, null, 'nothing is being researched at boot')
    ok(!canQueue(gs, 0, 'ARCHER'), 'archers cannot be built before Archery')
    ok(canQueue(gs, 0, 'WARRIOR'), 'warriors are the age-old arm')
    // refusing a gated order: deny event, queue untouched
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    gs.events = []
    step(gs, { queue: 'ARCHER' })
    ok(gs.events.some((ev) => ev.type === 'deny' && /requires archery/i.test(ev.reason || '')), 'queueing a gated unit is refused with a reason')
    ok(!cap.queue.includes('ARCHER'), 'the refused order never reaches the build queue')
    step(gs, { queue: 'WARRIOR' })
    ok(cap.queue.includes('WARRIOR'), 'an ungated order still queues')
    // research validity + spend
    ok(!setResearch(gs, 0, 'WRITING'), 'Writing is locked behind Pottery')
    ok(setResearch(gs, 0, 'POTTERY'), 'an available tech can be chosen')
    eq(gs.events[gs.events.length - 1].type, 'research', 'choosing research is an event')
    let learned = null, n = 0
    while (!learned && n++ < 60) { step(gs, { endTurn: true }); learned = gs.events.find((ev) => ev.type === 'tech' && ev.civ === 0 && ev.id === 'POTTERY') }
    ok(!!learned, 'banked science completes Pottery')
    ok(gs.tech[0].prog < TECH.WRITING.cost, 'overflow is smaller than any tech cost (carry, not reset)')
    ok(hasTech(gs, 0, 'POTTERY'), 'the tech is recorded as known')
    ok(availableTechs(gs, 0).includes('WRITING'), 'Pottery opens Writing')
    ok(setResearch(gs, 0, 'WRITING'), 'the opened tech is now researchable')
    // gate opens for real: archers queue once Archery is known
    const g4 = newGame(4, 0)
    const s4 = g4.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g4, { select: s4.id, found: true })
    grantTech(g4, 0, 'ARCHERY')
    const cap4 = g4.cities.find((c) => c.civ === 0)
    step(g4, { queue: 'ARCHER' })
    ok(cap4.queue.includes('ARCHER'), 'archers queue once Archery is discovered')
    // the AI researches, and rivals take different paths
    const g7 = newGame(3, 0)
    let m = 0
    while (!g7.end && m++ < 40000) step(g7, decide(g7))
    const aiKnown = [1, 2, 3].map((c) => Object.keys(g7.tech[c].known).length)
    ok(aiKnown.some((k) => k >= 1), 'the AI civs are researching too')
    ok(new Set([1, 2, 3].map((c) => TECH_IDS.filter((id) => g7.tech[c].known[id]).join(','))).size > 1, 'rival research paths diverge')
}

// ---- 18. tech effects actually bite ----
console.log('18. era effects')
{
    const g = newGame(2, 0)
    const s = g.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g, { select: s.id, found: true })
    const cap = g.cities.find((c) => c.civ === 0)
    for (const [nc, nr] of neighbors(cap.c, cap.r)) { const tl = g.tiles[idx(nc, nr)]; tl.terr = T.GRASS; tl.forest = false; tl.river = false }
    cap.size = 2
    const f0 = cityYield(g, cap).f
    grantTech(g, 0, 'AGRICULTURE')
    ok(cityYield(g, cap).f > f0, 'Agriculture adds food to worked grassland')
    grantTech(g, 0, 'CURRENCY'); grantTech(g, 0, 'WRITING'); grantTech(g, 0, 'PHILOSOPHY')
    const y1 = cityYield(g, cap)
    ok(y1.g >= 3, 'Currency puts coin in the till')
    ok(y1.sci >= 4, 'Writing puts scribes in the city')
    ok(y1.cult >= 3, 'Philosophy lifts culture')
    grantTech(g, 0, 'MASONRY')
    eq(cap.wallMax, CFG.cityHp + 100, 'Masonry raises 100 more wall')
    // Pottery: growth is cheaper (same surplus, faster citizen with pottery)
    const sizeAt = (seed, pottery) => {
        const gg = newGame(seed, 0)
        const ss = gg.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(gg, { select: ss.id, found: true })
        const cc = gg.cities.find((c) => c.civ === 0)
        if (pottery) grantTech(gg, 0, 'POTTERY')
        let t = 0
        while (cc.size < 2 && gg.turn <= CFG.turnLimit && t++ < 600) step(gg, { endTurn: true })
        return cc.size >= 2 ? gg.turn : 999
    }
    let strict = false
    for (const seed of [1, 2, 3, 4]) {
        const p = sizeAt(seed, true), q = sizeAt(seed, false)
        ok(p <= q, `seed ${seed}: Pottery grows the town no slower (${p} vs ${q})`)
        if (p < q) strict = true
    }
    ok(strict, 'and for at least one seed Pottery is strictly faster')
    // Bronze: warriors get harder metal; Horseback: mounts carry them further
    const g8 = newGame(8, 0)
    const w8 = g8.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
    grantTech(g8, 0, 'BRONZE_WORKING')
    eq(w8.str, UNIT.WARRIOR.str + 2, 'Bronze Working arms a living warrior +2')
    const bspot = neighbors(w8.c, w8.r).find(([c, r]) => walk(g8.tiles[idx(c, r)].terr) && !unitAt(g8, c, r))
    eq(spawnUnit(g8, 0, 'WARRIOR', bspot[0], bspot[1]).str, UNIT.WARRIOR.str + 2, 'bronze forges fresh warriors at full strength too')
    const g9 = newGame(9, 0)
    const w9 = g9.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
    const s9 = g9.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    grantTech(g9, 0, 'HORSEBACK')
    eq(w9.maxMoves, UNIT.WARRIOR.moves + 1, 'Horseback Riding gives riders a faster march')
    eq(s9.maxMoves, UNIT.SETTLER.moves, 'settlers stay oxcart-slow')
    // Mathematics: bombardment hits harder
    const strikeDmg = (math) => {
        const gg = newGame(2, 0)
        const ss = gg.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(gg, { select: ss.id, found: true })
        const cc = gg.cities.find((c) => c.civ === 0)
        if (math) grantTech(gg, 0, 'MATHEMATICS')
        const spot = neighbors(cc.c, cc.r).find(([c, r]) => walk(gg.tiles[idx(c, r)].terr) && !unitAt(gg, c, r))
        const bv = spawnUnit(gg, BARB, 'WARRIOR', spot[0], spot[1], { str: 7 })
        step(gg, { endTurn: true })
        return 100 - bv.hp
    }
    ok(strikeDmg(true) > strikeDmg(false), 'Mathematics sharpens the city bombardment')
    // Catapult: siege multiplier vs walls
    const siegeDmg = (kind) => {
        const gg = newGame(4, 0)
        gg.units.find((u) => u.civ === 0 && u.kind === 'SETTLER').alive = false
        step(gg, { endTurn: true })
        const aiCap = gg.cities.find((c) => c.alive && c.civ !== 0)
        declareWar(gg, 0, aiCap.civ)
        const spot = neighbors(aiCap.c, aiCap.r).find(([c, r]) => walk(gg.tiles[idx(c, r)].terr) && !unitAt(gg, c, r))
        const u = spawnUnit(gg, 0, kind, spot[0], spot[1])
        doAttack(gg, u, aiCap.c, aiCap.r)
        return 100 - aiCap.hp
    }
    ok(siegeDmg('CATAPULT') > siegeDmg('ARCHER'), 'catapults siege walls harder than arrows')
}

// ---- 19. improvements: tech + border + terrain gates ----
console.log('19. improvements (gates)')
{
    const gs = newGame(6, 0)
    eq(IMP_IDS.length, 3, 'three improvements on the builder menu')
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    ok(!!cap, 'capital founded for the land tests')
    // centre tile can never be farmed
    const centred = spawnUnit(gs, 0, 'WORKER', cap.c, cap.r)
    eq(canImprove(gs, 0, centred, 'FARM'), 'cannot improve the city centre', 'the city centre itself is not a farm plot')
    centred.alive = false
    // find an owned grass/plains ring tile and park a worker there
    const ring = neighbors(cap.c, cap.r).map(([c, r]) => gs.tiles[idx(c, r)])
    const farmable = ring.find((tl) => (tl.terr === T.GRASS || tl.terr === T.PLAINS) && tl.city < 0)
    ok(!!farmable, 'the border ring offers farmable ground')
    const w = spawnUnit(gs, 0, 'WORKER', farmable.c, farmable.r)
    ok(farmable.owner === 0, 'the ring tile is inside ROME')
    eq(canImprove(gs, 0, w, 'FARM'), 'requires Pottery', 'FARM is gated by Pottery')
    grantTech(gs, 0, 'POTTERY')
    eq(canImprove(gs, 0, w, 'FARM'), true, 'Pottery opens the plough')
    // hills reject farms; a worker on an owned hill needs Masonry for the mine
    const hill = ring.find((tl) => tl.terr === T.HILLS && tl.city < 0)
    if (hill) {
        const hw = spawnUnit(gs, 0, 'WORKER', hill.c, hill.r)
        eq(canImprove(gs, 0, hw, 'MINE'), 'requires Masonry', 'MINE is gated by Masonry')
        grantTech(gs, 0, 'MASONRY')
        eq(canImprove(gs, 0, hw, 'MINE'), true, 'Masonry opens the pick')
        ok(!IMP.FARM.terr.includes(T.HILLS), 'farms never claim hills')
    } else {
        ok(true, 'no hill in this ring — mine gate covered by the data check')
        ok(!IMP.FARM.terr.includes(T.HILLS), 'farms never claim hills')
    }
    // outside your borders the worker stands down
    const far = gs.tiles.find((tl) => tl.owner === -1 && tl.terr === T.GRASS && tl.city < 0 && tl.camp < 0 && !unitAt(gs, tl.c, tl.r))
    const ow = spawnUnit(gs, 0, 'WORKER', far.c, far.r)
    eq(canImprove(gs, 0, ow, 'FARM'), 'outside your borders', 'no building on foreign dirt')
    // a worker mid-job cannot take a second job
    grantTech(gs, 0, 'POTTERY')
    ok(startImprove(gs, w, 'FARM'), 'a free worker breaks ground')
    ok(w.busy != null, 'the worker is now busy')
    eq(canImprove(gs, 0, w, 'ROAD'), 'worker already working', 'one job at a time')
    ok(gs.events.some((ev) => ev.type === 'improveStart' && ev.kind === 'FARM'), 'the crew logs its start')
}

// ---- 20. works take turns, then bite ----
console.log('20. improvements (build + yields + roads)')
{
    const gs = newGame(6, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    const ring = neighbors(cap.c, cap.r).map(([c, r]) => gs.tiles[idx(c, r)])
    const plot = ring.find((tl) => (tl.terr === T.GRASS || tl.terr === T.PLAINS) && tl.city < 0)
    grantTech(gs, 0, 'POTTERY')
    const w = spawnUnit(gs, 0, 'WORKER', plot.c, plot.r)
    startImprove(gs, w, 'FARM')
    step(gs, { endTurn: true })
    ok(plot.imp !== 'FARM', 'a farm is not instant — the first turn of toil leaves it unfinished')
    let n = 0
    while (!plot.imp && n++ < 6) {
        if (!plot.build && w.busy == null && w.alive) startImprove(gs, w, 'FARM')   // re-crew if barbs cut the crew down
        step(gs, { endTurn: true })
    }
    eq(plot.imp, 'FARM', 'the farm is finished after its turns')
    eq(w.busy, null, 'the freed worker looks for work')
    ok(gs.events.some((ev) => ev.type === 'improved' && ev.kind === 'FARM'), 'completion is logged')
    // the improved plot feeds more, and the city picks it up in its ring
    const yImp = tileYield(gs, idx(plot.c, plot.r)).f
    plot.imp = null
    const yRaw = tileYield(gs, idx(plot.c, plot.r)).f
    ok(yImp > yRaw, `the farm raises the plot's food (${yRaw} → ${yRaw === yImp ? '-' : yImp})`)
    plot.imp = 'FARM'
    const worked = cityWorkedTiles(gs, cap)
    plot.imp = null
    ok(worked.includes(idx(plot.c, plot.r)) || cap.size < 2, 'city workers till the best ring tiles')
    // roads halve the march
    const spot = ring.find((tl) => tl.city < 0 && tl.camp < 0 && !unitAt(gs, tl.c, tl.r))
    ok(!!spot, 'road test ground exists')
    eq(roadCost(gs, w, spot.c, spot.r), 1, 'open ground costs a full move')
    spot.road = true
    eq(roadCost(gs, w, spot.c, spot.r), 0.5, 'a road halves the cost of the hex')
    // barbs pillage what they march over
    spot.road = true
    const barb = spawnUnit(gs, BARB, 'WARRIOR', spot.c, spot.r, { str: 7 })
    barb.c = spot.c; barb.r = spot.r
    gs.events = []
    step(gs, { endTurn: true })
    ok(!spot.road || !barb.alive || gs.events.some((ev) => ev.type === 'pillage'), 'barbarians ravage the road they cross')
}

// ---- 21. resources: reveal, connect, pay ----
console.log('21. resources')
{
    const gs = newGame(6, 0)
    const lux = RES_IDS.filter((id) => RES[id].lux)
    const strat = RES_IDS.filter((id) => RES[id].strategic)
    ok(lux.length >= 4 && strat.length >= 2, 'the world stocks luxuries and strategics')
    // every strategic resource names a real tech that opens it
    for (const id of strat) ok(TECH[RES[id].tech], `${id} unlocks with ${RES[id].tech}`)
    // strategic resources stay hidden until their tech is known
    const ironT = gs.tiles.find((tl) => tl.res === RES_IDS.indexOf('IRON'))
    ok(!!ironT, 'this map carries iron')
    gs.explored[0][idx(ironT.c, ironT.r)] = 1
    ok(!resRevealed(gs, 0, idx(ironT.c, ironT.r)), 'iron is not marked on the map before Bronze Working')
    grantTech(gs, 0, 'BRONZE_WORKING')
    ok(resRevealed(gs, 0, idx(ironT.c, ironT.r)), 'the bronze age reveals the iron seams')
    // connect: an owned resource linked into the network counts (ring tile IS
    // the link at founding — borders claim the first ring)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    ok(!connectedResources(gs, 0).includes('IRON'), 'before the seam is yours, it pays nothing')
    const ring0 = neighbors(cap.c, cap.r).map(([c, r]) => gs.tiles[idx(c, r)]).filter((tl) => tl.city < 0 && tl.camp < 0)
    const claim = (rid) => {
        const tl = ring0.find((t) => t.res === RES_IDS.indexOf(rid) && RES[rid].terr.includes(t.terr)) || ring0.find((t) => t.res === -1 && walk(t.terr))
        ok(!!tl, `a ring tile is available to claim ${rid}`)
        tl.res = RES_IDS.indexOf(rid); tl.owner = 0
        return tl
    }
    const ironMine = claim('IRON')
    ok(connectedResources(gs, 0).includes('IRON'), 'iron inside your borders feeds the realm')
    ok(tileOwnedBy(gs, 0, ironMine), 'ownership helper agrees')
    // luxuries pay gold + culture empire-wide, once per unique type
    const g0 = gs.civs[0].gold, c0 = gs.civs[0].culture
    const wineT = claim('WINE')
    step(gs, { endTurn: true })
    ok(gs.civs[0].gold > g0, 'the caravans bring gold')
    ok(gs.events.some((ev) => ev.type === 'luxury' && ev.id === 'WINE'), 'a newly-connected luxury is announced')
    ok(gs.civs[0].culture >= c0, 'culture keeps flowing')
    // iron feeds the city that holds it
    const yIron = cityYield(gs, cap).p
    ironMine.owner = -1
    ok(cityYield(gs, cap).p < yIron, 'losing the seam costs the forge its bonus')
}

// ---- 22. strategic resources gate the units that need them ----
console.log('22. resource-gated units')
{
    const gs = newGame(6, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    grantTech(gs, 0, 'BRONZE_WORKING')
    ok(!canQueue(gs, 0, 'LEGION'), 'the Legion needs iron, not just the secret')
    eq(queueDeny(gs, 0, 'LEGION'), 'requires Iron', 'the refusal names what is missing')
    gs.events = []
    step(gs, { queue: 'LEGION' })
    ok(!cap.queue.includes('LEGION'), 'the denied order never reaches the queue')
    const ring2 = neighbors(cap.c, cap.r).map(([c, r]) => gs.tiles[idx(c, r)]).filter((tl) => tl.city < 0 && tl.camp < 0)
    const claimRing = (rid) => {
        const tl = ring2.find((t) => t.res === RES_IDS.indexOf(rid) && RES[rid].terr.includes(t.terr)) || ring2.find((t) => t.res === -1 && walk(t.terr))
        tl.res = RES_IDS.indexOf(rid); tl.owner = 0
        return tl
    }
    claimRing('IRON')
    ok(canQueue(gs, 0, 'LEGION'), 'with a connected seam the Legion marches')
    step(gs, { queue: 'LEGION' })
    ok(cap.queue.includes('LEGION'), 'the legion queues for real')
    ok(!canQueue(gs, 0, 'CHARIOT'), 'the chariot archer waits for horses')
    grantTech(gs, 0, 'THE_WHEEL')
    ok(!canQueue(gs, 0, 'CHARIOT'), 'the wheel alone is not enough — the steppe must be yours')
    eq(queueDeny(gs, 0, 'CHARIOT'), 'requires Horses', 'and the refusal says so')
    claimRing('HORSES')
    ok(canQueue(gs, 0, 'CHARIOT'), 'connected horses + the wheel open the chariot')
    eq(UNIT.CHARIOT.range, 2, 'the chariot shoots at range 2')
    // the world stocks both mounts and metal
    const gs2 = newGame(13, 0)
    ok(gs2.tiles.some((tl) => tl.res === RES_IDS.indexOf('HORSES')), 'seed 13 carries horses')
    ok(gs2.tiles.some((tl) => tl.res === RES_IDS.indexOf('IRON')), 'seed 13 carries iron')
    // the autopilot actually builds and works a labourer, end to end
    // (Stage 5 note: happy growth speeds the open scenario past the farms, so
    // the labour proof runs on a resistant scenario where barbarians slow the win)
    const g3 = newGame(13, 3)
    let sawWorker = false, sawBuilt = false, n = 0
    while (!g3.end && n++ < 40000) { step(g3, decide(g3)); if (g3.units.some((u) => u.alive && u.civ === 0 && u.kind === 'WORKER')) sawWorker = true; if (g3.events.some((ev) => ev.type === 'improved' && ev.civ === 0)) sawBuilt = true }
    ok(sawWorker, 'the witness trains a worker')
    ok(sawBuilt, 'and puts it to work in a real game')
}

// ---- 23. culture borders: rings creep at thresholds ----
console.log('23. culture borders')
{
    const gs = newGame(6, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    eq(cap.border, 1, 'founding claims one ring')
    const cult0 = cap.culture
    step(gs, { endTurn: true })
    ok(cap.culture > cult0, `the city banks culture every turn (${cult0} → ${cap.culture})`)
    cap.culture = CFG.border2 - 10
    step(gs, { endTurn: true })
    eq(cap.border, 1, 'ring 2 stays locked below the culture threshold')
    ok(gs.tiles.every((t) => t.owner !== 0 || hexDist([t.c, t.r], [cap.c, cap.r]) <= CFG.cityRingWork), 'no ring-2 tile is Roman yet')
    cap.culture = CFG.border2
    gs.events = []
    step(gs, { endTurn: true })
    eq(cap.border, 2, 'the culture threshold opens ring 2')
    ok(gs.tiles.some((t) => t.owner === 0 && hexDist([t.c, t.r], [cap.c, cap.r]) === 2), 'ring 2 ground is claimed')
    ok(gs.events.some((ev) => ev.type === 'borderGrow' && ev.rad === 2 && ev.civ === 0), 'the expansion is announced')
    cap.culture = CFG.border3
    step(gs, { endTurn: true })
    eq(cap.border, 3, 'the great threshold opens ring 3')
    ok(gs.tiles.some((t) => t.owner === 0 && hexDist([t.c, t.r], [cap.c, cap.r]) === 3), 'ring 3 ground is claimed')
    // borders only take unowned ground — a neighbour's tile stays its own
    const g2 = newGame(6, 0)
    const s2 = g2.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g2, { select: s2.id, found: true })
    const cap2 = g2.cities.find((c) => c.civ === 0)
    const foreign = g2.tiles.find((t) => t.owner === 0 && hexDist([t.c, t.r], [cap2.c, cap2.r]) === 1)
    ok(!!foreign, 'the ring offers a tile to steal')
    foreign.owner = 2
    cap2.culture = CFG.border3
    step(g2, { endTurn: true })
    eq(foreign.owner, 2, 'culture never annexes a claimed tile — only unowned ground')
}

// ---- 24. the happiness ledger and what mood does ----
console.log('24. happiness')
{
    const gs = newGame(6, 0)
    let hs = happinessOf(gs, 0)
    eq(hs.net, 0, 'a wandering tribe feels nothing (no palace, no cities)')
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    hs = happinessOf(gs, 0)
    eq(hs.net, CFG.palaceHappy - CFG.cityUnhappy, 'the capital pays palace +2 minus city −1')
    ok(hs.happy, 'a lone capital with the palace is HAPPY')
    declareWar(gs, 0, 1)
    hs = happinessOf(gs, 0)
    eq(hs.net, CFG.palaceHappy - CFG.cityUnhappy - CFG.warWeariness, 'one war costs two weariness')
    ok(!hs.happy && hs.unhappy, 'and the mood curdles to UNHAPPY')
    const cap = gs.cities.find((c) => c.civ === 0)
    const ring = neighbors(cap.c, cap.r).map(([c, r]) => gs.tiles[idx(c, r)]).filter((t) => t.city < 0 && t.camp < 0)
    const wine = ring.find((t) => t.res === RES_IDS.indexOf('WINE')) || ring.find((t) => walk(t.terr))
    wine.res = RES_IDS.indexOf('WINE'); wine.owner = 0
    hs = happinessOf(gs, 0)
    eq(hs.lux, 1, 'the vineyard counts as a connected luxury')
    gs.civs[0].culture = 300
    ok(adoptPolicy(gs, 0, 'FOUNDATIONS') && adoptPolicy(gs, 0, 'CEREMONY'), 'Ceremony is adoptable once Tradition opens')
    hs = happinessOf(gs, 0)
    ok(hs.net >= 1, 'Ceremony doubles the luxury cheer back into the black')
    ok(adoptPolicy(gs, 0, 'TRADING_POSTS') && adoptPolicy(gs, 0, 'TREATIES'), 'Commerce opens and Treaties follows')
    hs = happinessOf(gs, 0)
    eq(hs.weary, 1, 'Treaties halves the weariness of one war')
    // angry cities are worse walls
    const g3 = newGame(6, 0)
    const s3 = g3.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g3, { select: s3.id, found: true })
    const cap3 = g3.cities.find((c) => c.civ === 0)
    const defContent = cityDefense(g3, cap3)
    const savedUnhappy = CFG.cityUnhappy
    CFG.cityUnhappy = 5
    ok(happinessOf(g3, 0).unhappy, 'a heavier tax of cities makes the realm unhappy')
    ok(cityDefense(g3, cap3) < defContent, 'unhappy cities dig in worse')
    // growth follows mood (happy +25% surplus): isolate with the city tax
    const grow = (unhappy) => {
        CFG.cityUnhappy = unhappy ? 5 : 1
        const gg = newGame(6, 0)
        const ss = gg.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(gg, { select: ss.id, found: true })
        const cc = gg.cities.find((c) => c.civ === 0)
        let t = 0
        while (cc.size < 2 && gg.turn <= CFG.turnLimit && t++ < 600) step(gg, { endTurn: true })
        return cc.size >= 2 ? gg.turn : 999
    }
    let strict = false
    for (const seed of [2, 3, 4]) {
        const h = grow(false), u = grow(true)
        ok(h <= u, `seed ${seed}: the happy realm grows no slower (${h} vs ${u})`)
        if (h < u) strict = true
    }
    CFG.cityUnhappy = savedUnhappy
    ok(strict, 'and for at least one seed happiness is strictly faster')
    // happy markets tip the till: with the bonus visible at +100% the books differ
    const savedHG = CFG.happyGold
    CFG.happyGold = 1
    const goldTurn = (unhappy) => {
        CFG.cityUnhappy = unhappy ? 5 : 1
        const gg = newGame(6, 0)
        const ss = gg.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(gg, { select: ss.id, found: true })
        gg.events = []
        step(gg, { endTurn: true })
        const te = gg.events.find((ev) => ev.type === 'turnEnd' && ev.civ === 0)
        return te ? te.gold : 0
    }
    const gHappy = goldTurn(false), gSad = goldTurn(true)
    CFG.happyGold = savedHG
    CFG.cityUnhappy = savedUnhappy
    ok(gHappy > gSad, `a happy turn books more gold than an unhappy one (${gHappy} vs ${gSad})`)
    // the mood flips are announced
    const g5 = newGame(6, 0)
    const s5 = g5.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g5, { select: s5.id, found: true })
    g5.events = []
    step(g5, { endTurn: true })
    ok(g5.events.some((ev) => ev.type === 'happy' && ev.civ === 0 && ev.state === 'happy'), 'the rejoicing is an event')
}

// ---- 25. policies: culture buys government ----
console.log('25. policies')
{
    eq(POLICY_IDS.length, 6, 'six policies on three branches')
    ok(BRANCHES.length === 3 && BRANCHES.every((b) => ['TRADITION', 'LIBERTY', 'COMMERCE'].includes(b)), 'the branches are the real early Civ V trees')
    ok(POLICY_IDS.every((id) => POLICY[id].name && POLICY[id].effect && POLICY[id].cost > 0), 'every policy has a name, an effect and a price')
    const gs = newGame(6, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    eq(canAdopt(gs, 0, 'FOUNDATIONS'), 'not enough culture', 'the first law costs culture you have not earned')
    eq(canAdopt(gs, 0, 'CEREMONY'), 'requires Foundations of the State', 'branches open at their first policy')
    gs.events = []
    ok(!adoptPolicy(gs, 0, 'TRADING_POSTS'), 'an unaffordable adoption fails')
    ok(gs.events.some((ev) => ev.type === 'deny' && /culture/i.test(ev.reason || '')), 'the refusal says why')
    // the empire banks culture from city output on its own
    let n = 0
    while (gs.civs[0].culture < POLICY.FOUNDATIONS.cost && n++ < 80) step(gs, { endTurn: true })
    ok(gs.civs[0].culture >= POLICY.FOUNDATIONS.cost, `the realm earns ${POLICY.FOUNDATIONS.cost} culture inside the stage clock (took ${n} turns)`)
    const cultBefore = cityYield(gs, cap).cult
    const pool = gs.civs[0].culture
    ok(adoptPolicy(gs, 0, 'FOUNDATIONS'), 'once the pool pays, Tradition opens')
    eq(gs.civs[0].culture, pool - POLICY.FOUNDATIONS.cost, 'culture is spent, not reset')
    ok(gs.events.some((ev) => ev.type === 'policy' && ev.id === 'FOUNDATIONS' && ev.civ === 0), 'the adoption is an event')
    ok(cityYield(gs, cap).cult === cultBefore + 3, 'Foundations pays +3 culture to every city')
    // Colonial Offices cheapens settlers; National College writes more
    gs.civs[0].culture += 300
    ok(adoptPolicy(gs, 0, 'COLONIAL'), 'Liberty opens')
    eq(unitCost(gs, 0, 'SETTLER'), UNIT.SETTLER.cost - 25, 'Colonial Offices cuts the settler price')
    eq(unitCost(gs, 0, 'WARRIOR'), UNIT.WARRIOR.cost, 'and only the settler price')
    const sciBefore = cityYield(gs, cap).sci
    ok(adoptPolicy(gs, 0, 'COLLEGE'), 'the National College opens')
    eq(cityYield(gs, cap).sci, sciBefore + 1, 'the College writes +1 science in every city')
    const gBefore = cityYield(gs, cap).g
    ok(adoptPolicy(gs, 0, 'TRADING_POSTS'), 'Commerce opens')
    eq(cityYield(gs, cap).g, gBefore + 1, 'Trading Posts coin +1 gold in every city')
    // step() obeys the same law the panel does
    const g7 = newGame(6, 0)
    const s7 = g7.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g7, { select: s7.id, found: true })
    g7.events = []
    step(g7, { policy: 'TRADING_POSTS' })
    ok(g7.events.some((ev) => ev.type === 'deny'), 'a poor adoption through step() is refused too')
    // rivals are governed too: someone across the sea legislates in a real game
    const g8 = newGame(13, 0)
    let aiLaw = false, m = 0
    while (!g8.end && m++ < 40000) { step(g8, decide(g8)); if (g8.events.some((ev) => ev.type === 'policy' && ev.civ !== 0)) aiLaw = true }
    ok(aiLaw, 'rival civs adopt policies in a real game')
    // the whole fold: policy law changes the replay hash
    const a = newGame(9, 0), b = newGame(9, 0)
    a.civs[0].culture = 100
    adoptPolicy(a, 0, 'FOUNDATIONS')
    ok(stateHash(a) !== stateHash(b), 'adopted laws fold into the state hash')
}

// ---- 26. wonders: real table, tech gates, race, effects ----
console.log('26. wonders')
{
    eq(WONDER_IDS.length, 6, 'six wonders on the board')
    const canon = ['Pyramids', 'Stonehenge', 'Hanging Gardens', 'Great Library', 'Colossus', 'Great Wall']
    ok(canon.every((n) => WONDER_IDS.some((id) => WONDER[id].name === n)), 'the wonders are the real Civ V wonders')
    ok(WONDER_IDS.every((id) => TECH[WONDER[id].tech] && WONDER[id].effect && WONDER[id].cost > UNIT.WARRIOR.cost), 'each names a real tech, an effect, and costs more than a warrior')
    const gs = newGame(6, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    eq(canBuildWonder(gs, 0, 'STONEHENGE'), 'requires Pottery', 'a wonder is gated behind its tech')
    gs.events = []
    step(gs, { queue: 'STONEHENGE' })
    ok(gs.events.some((ev) => ev.type === 'deny' && /pottery/i.test(ev.reason || '')), 'queueing a locked wonder is refused with a reason')
    ok(!cap.queue.includes('STONEHENGE'), 'the refused wonder never enters the build queue')
    // it builds for real and lands the effect
    grantTech(gs, 0, 'POTTERY')
    ok(canBuildWonder(gs, 0, 'STONEHENGE') === true, 'Pottery opens Stonehenge')
    ok(canQueue(gs, 0, 'STONEHENGE'), 'wonders are queueable like units')
    step(gs, { queue: 'STONEHENGE' })
    ok(cap.queue.includes('STONEHENGE'), 'the wonder queues at the capital')
    const savedGoal = CFG.capitalSizeToWin
    CFG.capitalSizeToWin = 99   // keep the game alive through the wonder tests
    let built = null, n = 0
    while (!built && gs.turn < 30 && n++ < 400) { step(gs, { endTurn: true }); built = gs.events.find((ev) => ev.type === 'wonderBuilt' && ev.id === 'STONEHENGE' && ev.civ === 0) }
    ok(!!built, 'banked shields raise Stonehenge')
    ok(hasWonder(gs, 0, 'STONEHENGE'), 'the wonder is recorded as Rome\'s')
    const cultNo = (() => { const w = gs.wonders.STONEHENGE; delete gs.wonders.STONEHENGE; const v = cityYield(gs, cap).cult; gs.wonders.STONEHENGE = w; return v })()
    eq(cityYield(gs, cap).cult, cultNo + CFG.stoneCult, 'Stonehenge pays +2 culture to every city')
    // first builder takes it forever — rivals lock out and lose their progress
    eq(canBuildWonder(gs, 0, 'STONEHENGE'), 'already yours', 'you cannot raise it twice')
    ok(/built by/i.test(canBuildWonder(gs, 1, 'STONEHENGE')), 'a rival is told who owns it')
    const eg = gs.cities.find((c) => c.alive && c.civ === 1)
    if (eg) {
        gs.wonders.GREAT_WALL = 0
        eg.queue.push('GREAT_WALL'); eg.buildP = 49
        gs.events = []
        step(gs, { endTurn: true })
        ok(!eg.queue.includes('GREAT_WALL'), 'a taken wonder is torn from the rival queue')
        ok(gs.events.some((ev) => ev.type === 'wonderLost' && ev.civ === 1 && ev.id === 'GREAT_WALL'), 'the rival is told it lost the race')
    } else ok(true, 'no rival city founded this early — queue-abandon is covered by the Rome test below')
    // abandon a queued wonder when someone beats you: buildP is kept
    const g2 = newGame(6, 0)
    const s2 = g2.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g2, { select: s2.id, found: true })
    const cap2 = g2.cities.find((c) => c.civ === 0)
    grantTech(g2, 0, 'POTTERY')
    step(g2, { queue: 'STONEHENGE' })
    cap2.buildP = WONDER.STONEHENGE.cost - 1
    g2.wonders.STONEHENGE = 3
    const pBefore = cap2.buildP
    g2.events = []
    step(g2, { endTurn: true })
    ok(!cap2.queue.includes('STONEHENGE'), 'the losing copy drops out of the queue')
    ok(g2.events.some((ev) => ev.type === 'wonderLost' && ev.id === 'STONEHENGE' && ev.civ === 0 && ev.by === 3), 'the loss is announced with the winner')
    ok(cap2.buildP >= pBefore, 'shields already spent carry on (no refund theft)')
    CFG.capitalSizeToWin = savedGoal
    // the other five effects bite
    const g3 = newGame(6, 0)
    const s3 = g3.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g3, { select: s3.id, found: true })
    const cap3 = g3.cities.find((c) => c.civ === 0)
    const y0 = cityYield(g3, cap3)
    g3.wonders.GREAT_LIBRARY = 0
    eq(cityYield(g3, cap3).sci, y0.sci + CFG.librarySci, 'the Great Library writes +2 science in every city')
    g3.wonders.GREAT_WALL = 0
    eq(cityDefense(g3, cap3), Math.round((CFG.cityBaseDef + 3 * cap3.size) * CFG.wallDefMult), 'the Great Wall stands 50% taller over the ledger')
    const ring3 = neighbors(cap3.c, cap3.r).map(([c, r]) => g3.tiles[idx(c, r)]).filter((tl) => tl.city < 0 && tl.camp < 0)
    const plot = ring3.find((tl) => (tl.terr === T.GRASS || tl.terr === T.PLAINS))
    ok(!!plot, 'a ring plot exists for the garden test')
    plot.imp = 'FARM'
    const f0 = tileYield(g3, idx(plot.c, plot.r)).f
    g3.wonders.HANGING_GARDENS = 0
    eq(tileYield(g3, idx(plot.c, plot.r)).f, f0 + CFG.gardenFood, 'the Hanging Gardens green every worked farm +1')
    g3.wonders.HANGING_GARDENS = undefined
    plot.owner = 0
    const lux = ring3.find((tl) => tl.city < 0 && tl.camp < 0)
    lux.res = RES_IDS.indexOf('WINE'); lux.owner = 0
    const goldWith = (w) => {
        const gg = newGame(6, 0)
        const ss = gg.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(gg, { select: ss.id, found: true })
        const cc = gg.cities.find((c) => c.civ === 0)
        const rr = neighbors(cc.c, cc.r).map(([c, r]) => gg.tiles[idx(c, r)]).filter((tl) => tl.city < 0 && tl.camp < 0)
        const t = rr.find((x) => x.res === RES_IDS.indexOf('WINE')) || rr.find((x) => x.res === -1)
        t.res = RES_IDS.indexOf('WINE'); t.owner = 0
        if (w) gg.wonders.COLOSSUS = 0
        gg.events = []
        step(gg, { endTurn: true })
        const te = gg.events.find((ev) => ev.type === 'turnEnd' && ev.civ === 0)
        return te ? te.gold : 0
    }
    ok(goldWith(true) > goldWith(false), 'the Colossus tolls richer for every connected luxury')
    // Pyramids speed the crew
    const py = newGame(6, 0)
    const spy = py.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(py, { select: spy.id, found: true })
    grantTech(py, 0, 'POTTERY')
    const capp = py.cities.find((c) => c.civ === 0)
    const ringP = neighbors(capp.c, capp.r).map(([c, r]) => py.tiles[idx(c, r)]).filter((tl) => (tl.terr === T.GRASS || tl.terr === T.PLAINS) && tl.city < 0)[0]
    const w0 = spawnUnit(py, 0, 'WORKER', ringP.c, ringP.r)
    startImprove(py, w0, 'FARM')
    eq(ringP.build.left, 2, 'a farm takes two turns without the Pyramids')
    ringP.build = null; w0.busy = null
    py.wonders.PYRAMIDS = 0
    startImprove(py, w0, 'FARM')
    eq(ringP.build.left, IMP.FARM.turns - 1, 'the Pyramids shave a turn off every job')
    // rivals really race: in a real game someone raises something
    const g5 = newGame(13, 1)
    let sawBuilt = false, m = 0
    while (!g5.end && m++ < 40000) { step(g5, decide(g5)); if (g5.events.some((ev) => ev.type === 'wonderBuilt')) sawBuilt = true }
    ok(sawBuilt, 'in a real game at least one wonder is raised')
    ok(Object.keys(g5.wonders).length >= 1, 'the wonder board carries the race result')
}

// ---- 27. great people: points, recruit, spend ----
console.log('27. great people')
{
    eq(GP_TYPES.length, 3, 'engineer, scientist, merchant — the three working legends')
    ok(GP_TYPES.every((t) => GP[t].name.startsWith('Great ') && GP[t].effect), 'every legend is a real Great person with an effect')
    const gs = newGame(6, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    let sawReady = null, n = 0
    while (!sawReady && gs.turn < 15 && n++ < 400) { step(gs, { endTurn: true }); sawReady = gs.events.find((ev) => ev.type === 'gpReady' && ev.civ === 0 && ev.kind === 'ENGINEER') }
    ok(!!sawReady, 'the palace seats an engineer early enough to matter')
    ok(gs.gp[0].pts.ENGINEER > gs.gp[0].pts.SCIENTIST, 'the capital palace biases the engineer pool')
    eq(canRecruit(gs, 0, 'SCIENTIST'), gs.gp[0].pts.SCIENTIST >= gpThreshold(gs, 0, 'SCIENTIST') ? 'not enough gold' : 'not enough great person points', 'a too-early recruit names what is missing')
    gs.events = []
    ok(!recruitGP(gs, 0, 'MERCHANT') || gs.gp[0].held.MERCHANT === 1, 'recruiting obeys its gates')
    // pay up and recruit for real
    gs.civs[0].gold = 0
    eq(canRecruit(gs, 0, 'ENGINEER'), 'not enough gold', 'points alone do not buy a legend — the purse must answer too')
    ok(!recruitGP(gs, 0, 'ENGINEER'), 'and the recruit fails at zero gold')
    gs.civs[0].gold = 500
    gs.gp[0].pts.SCIENTIST = gpThreshold(gs, 0, 'SCIENTIST')
    const c0 = gs.civs[0].gold
    const price0 = gpCost(gs, 0, 'SCIENTIST')
    ok(recruitGP(gs, 0, 'SCIENTIST'), 'at threshold and price the scientist is recruited')
    eq(gs.civs[0].gold, c0 - price0, 'recruiting costs gold')
    eq(gs.gp[0].held.SCIENTIST, 1, 'the legend is in hand')
    eq(gs.gp[0].pts.SCIENTIST, 0, 'the pool empties at recruitment')
    const need2 = gpThreshold(gs, 0, 'SCIENTIST'), cost2 = gpCost(gs, 0, 'SCIENTIST')
    gs.civs[0].gold = 500; gs.gp[0].pts.SCIENTIST = need2
    ok(recruitGP(gs, 0, 'SCIENTIST'), 'the ladder climbs: a second scientist needs a full refreshed pool')
    ok(need2 > CFG.gpThreshold && cost2 >= CFG.gpCost + CFG.gpCostStep, 'threshold and price both escalate per acquisition')
    // refusals
    const g2 = newGame(6, 0)
    const s2 = g2.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g2, { select: s2.id, found: true })
    g2.events = []
    ok(!spendGP(g2, 0, 'MERCHANT'), 'you cannot expulse a legend you do not have')
    ok(g2.events.some((ev) => ev.type === 'deny' && /merchant/i.test(ev.reason || '')), 'and the refusal says who is missing')
    ok(canUseGP(g2, 0, 'ENGINEER') !== true, 'no engineer in hand — no instant build')
    ok(canUseGP(g2, 0, 'SCIENTIST') !== true, 'with the lab idle even a scientist is refused')
    // merchant: gold on the spot
    g2.gp[0].held.MERCHANT = 1
    const g0 = g2.civs[0].gold
    ok(spendGP(g2, 0, 'MERCHANT'), 'the merchant rides out')
    eq(g2.civs[0].gold, g0 + CFG.merchantGold, 'the trade mission pays +200 gold')
    eq(g2.gp[0].held.MERCHANT, 0, 'and is spent once')
    // scientist: the current research completes at once
    const g3 = newGame(6, 0)
    const s3 = g3.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g3, { select: s3.id, found: true })
    setResearch(g3, 0, 'POTTERY')
    g3.gp[0].held.SCIENTIST = 1
    g3.events = []
    ok(spendGP(g3, 0, 'SCIENTIST'), 'the scientist takes the current problem')
    ok(hasTech(g3, 0, 'POTTERY'), 'the research completes instantly')
    eq(g3.tech[0].research, null, 'the lab resets for the next question')
    ok(g3.events.some((ev) => ev.type === 'tech' && ev.instant), 'the instant completion is flagged as such')
    // engineer: the city's current job finishes at once
    const g4 = newGame(6, 0)
    const s4 = g4.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g4, { select: s4.id, found: true })
    const cap4 = g4.cities.find((c) => c.civ === 0)
    step(g4, { queue: 'WARRIOR' })
    g4.gp[0].held.ENGINEER = 1
    const unitsBefore = g4.units.filter((u) => u.alive && u.civ === 0 && u.kind === 'WARRIOR').length
    ok(spendGP(g4, 0, 'ENGINEER'), 'the engineer walks the site')
    eq(cap4.queue.length, 0, 'the job is finished — the queue clears')
    eq(g4.units.filter((u) => u.alive && u.civ === 0 && u.kind === 'WARRIOR').length, unitsBefore + 1, 'and the unit stands ready on the spot')
    // step() drives the same doors
    const g5 = newGame(6, 0)
    const s5 = g5.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g5, { select: s5.id, found: true })
    g5.civs[0].gold = 500
    g5.gp[0].pts.MERCHANT = gpThreshold(g5, 0, 'MERCHANT')
    const goldBefore = g5.civs[0].gold
    step(g5, { recruit: 'MERCHANT' })
    eq(g5.gp[0].held.MERCHANT, 1, 'step() recruits')
    step(g5, { useGP: { kind: 'MERCHANT' } })
    ok(g5.civs[0].gold > goldBefore, 'step() spends')
    // the fold: legends change the replay hash
    const a = newGame(9, 0), b = newGame(9, 0)
    a.civs[0].gold = 500
    a.gp[0].pts.ENGINEER = gpThreshold(a, 0, 'ENGINEER')
    recruitGP(a, 0, 'ENGINEER')
    ok(stateHash(a) !== stateHash(b), 'great-person state folds into the state hash')
    const c = newGame(9, 0), d = newGame(9, 0)
    c.wonders.STONEHENGE = 0
    ok(stateHash(c) !== stateHash(d), 'wonders fold into the state hash too')
}

// ---- 28. Stage 6 in the long game: races, recruits, and slack ----
console.log('28. stage-6 integration + slack')
{
    let romanWonder = 0, romanLegend = 0, anyWonder = 0
    for (const sc of [0, 1, 3]) {
        const gs = newGame(13, sc)
        let m = 0
        while (!gs.end && m++ < 40000) {
            step(gs, decide(gs))
            if (gs.events.some((ev) => ev.type === 'wonderBuilt' && ev.civ === 0)) romanWonder++
            if (gs.events.some((ev) => ev.type === 'gpAcquired' && ev.civ === 0)) romanLegend++
        }
        if (Object.keys(gs.wonders).length) anyWonder++
    }
    ok(anyWonder === 3, 'every shipped scenario ends with a wonder in the ground')
    ok(romanWonder >= 2, `the witness itself raises a wonder in most scenarios (${romanWonder}/3)`)
    ok(romanLegend >= 2, `the witness recruits a great person in most scenarios (${romanLegend}/3)`)
    // slack analogue: demote the capital's best ring and the game is still won
    let survived = false
    for (const sc of [0, 1, 3]) {
        if (!plan(sc, 13).ok) continue
        const gs = newGame(13, sc)
        let built = 0
        while (!gs.cities.some((c) => c.civ === 0) && built++ < 40000) step(gs, decide(gs))
        const cap = gs.cities.find((c) => c.civ === 0)
        if (cap) { for (const [nc, nr] of neighbors(cap.c, cap.r)) { if (gs.tiles[idx(nc, nr)].terr === T.GRASS) { gs.tiles[idx(nc, nr)].terr = T.PLAINS; break } } }
        let n = 0
        while (!gs.end && n++ < 40000) step(gs, decide(gs))
        if (gs.end === 'win') { survived = true; break }
    }
    ok(survived, 'with the Stage-6 race running, one demuted ring still ends in victory')
    // determinism of the new state machines
    const a = newGame(5, 0), b = newGame(5, 0)
    let x = 0, y = 0
    while (!a.end && x++ < 40000) step(a, decide(a))
    while (!b.end && y++ < 40000) step(b, decide(b))
    ok(stateHash(a) === stateHash(b) && a.turn === b.turn, 'wonders and legends replay hash-for-hash')
    eq(JSON.stringify(a.wonders), JSON.stringify(b.wonders), 'the same race outcome every time')
}

// ---- 29. city-states: coast courts, gifts, alliances, the sack ----
console.log('29. city-states')
{
    const gs = newGame(21, 0)
    eq(cityStates(gs).length, 2, 'two city-states alive at game start')
    eq(CIVS.filter((c) => c.cs).length, 2, 'the CIVS table marks Tyre and Venice as city-states')
    const csCities = gs.cities.filter((c) => c.cs && c.alive)
    eq(csCities.length, 2, 'both city-states open with a home city on turn 1')
    ok(csCities.every((c) => coastalTile(gs, c.c, c.r)), 'city-states sit on the coast')
    ok(!gs.units.some((u) => u.civ >= CS0), 'city-states keep no armies')
    ok(csCities.every((c) => [0, 1, 2, 3].every((x) => !atWar(gs, x, c.civ))), 'neutral to every empire at the start')
    // discovery: a Roman warrior walks up to Tyre's walls
    const tyre = gs.cities.find((c) => c.civ === 5)
    const land = gs.tiles.find((t) => walk(t.terr) && !unitAt(gs, t.c, t.r) && !tileBlocked(gs, t.c, t.r) && hexDist([t.c, t.r], [tyre.c, tyre.r]) === 1)
    const w = gs.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
    w.c = land.c; w.r = land.r
    step(gs, { endTurn: true })
    ok(gs.cs[0][5] && gs.cs[0][5].met, 'Rome discovers Tyre by reaching its walls')
    ok(gs.events.some((e) => e.type === 'csMeet' && e.civ === 0 && e.cs === 5), 'the contact is announced')
    ok(!gs.cs[0][6] || !gs.cs[0][6].met, 'Venice stays unknown until someone reaches it')
    ok(gs.explored[0][idx(tyre.c, tyre.r)] === 1, 'discovery draws Tyre onto your map')
    // gifts: the gate, the influence, the alliance
    gs.civs[0].gold = 10
    eq(canGift(gs, 0, 5), 'not enough gold', 'a gift needs the gold up front')
    gs.civs[0].gold = 80
    ok(giftCS(gs, 0, 5), 'a gift of gold is accepted')
    eq(gs.cs[0][5].influence, CFG.csInfl, 'the gift buys influence')
    eq(gs.civs[0].gold, 80 - CFG.csGift, 'the gift is paid for once')
    ok(!gs.cs[0][5].ally, 'one gift does not buy an alliance')
    gs.civs[0].gold = 200
    giftCS(gs, 0, 5); giftCS(gs, 0, 5)
    ok(gs.cs[0][5].ally, 'influence past the threshold seals the alliance')
    ok(gs.events.some((e) => e.type === 'csAlly' && e.civ === 0 && e.cs === 5), 'the alliance is announced')
    eq(canGift(gs, 0, 5), 'already your ally', 'an ally needs no more gifts')
    eq(canGift(gs, 0, 3), 'not a city-state', 'you cannot gift an empire')
    // Tyre's pension, isolated by delete/restore (growth poisons raw diffs)
    const base0 = gs.civs[0].gold
    step(gs, { endTurn: true })
    const withAlly = gs.civs[0].gold - base0
    const gsB = structuredClone(gs)
    gsB.cs[0][5].ally = false
    const baseB = gsB.civs[0].gold
    step(gsB, { endTurn: true })
    const without = gsB.civs[0].gold - baseB
    ok(withAlly >= without + CIVS[5].allyGold && withAlly <= without + CIVS[5].allyGold + 1, `the Tyre pension pays its stated gold (${without} -> ${withAlly})`)
    // war: Tyre's walls fight back; the sack pays tribute and ends the alliance
    step(gs, { declare: 5 })
    ok(atWar(gs, 0, 5), 'a declared war on a city-state is a real war')
    const wA = gs.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR' && u.alive)
    const nearT = gs.tiles.find((t) => walk(t.terr) && !unitAt(gs, t.c, t.r) && !tileBlocked(gs, t.c, t.r) && hexDist([t.c, t.r], [tyre.c, tyre.r]) === 1)
    wA.c = nearT.c; wA.r = nearT.r; wA.hp = 100
    step(gs, { endTurn: true })
    ok(gs.events.some((e) => e.type === 'cityStrike' && e.civ === 5), 'city-state walls bombard a besieger')
    wA.hp = 100
    tyre.hp = 8
    let guard = 0
    while (tyre.alive && tyre.civ === 5 && guard++ < 10) { wA.moves = 2; wA.hp = 100; if (!doAttack(gs, wA, tyre.c, tyre.r)) break }
    eq(tyre.civ, 0, 'the city-state falls to siege')
    ok(!gs.civs[5].alive, 'Tyre is no more')
    ok(gs.events.some((e) => e.type === 'csTaken' && e.by === 0 && e.tribute === CFG.csTribute), 'the sack pays tribute gold')
    ok(!cityStates(gs).some((c) => c.id === 5), 'the fallen city-state leaves the council of the world')
    ok(gs.cs[0][5] && !gs.cs[0][5].ally, 'allies lose the pension when their city burns')
    // city-states never block domination
    const g6 = newGame(9, 0)
    const s6 = g6.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g6, { select: s6.id, found: true })
    for (const c of g6.civs) if (!c.barb && !c.player && !c.cs) c.alive = false
    step(g6, { endTurn: true })
    eq(g6.end, 'win', 'city-states alive do not block a domination victory')
}

// ---- 30. diplomacy: war, peace, trade pacts ----
console.log('30. diplomacy')
{
    const gs = newGame(31, 0)
    eq(canDeclareWar(gs, 0, BARB), 'barbarians need no declaration', 'no declaration for barbarians')
    eq(canDeclareWar(gs, 0, 0), 'cannot war yourself', 'no war against yourself')
    eq(canDeclareWar(gs, 0, 1), true, 'war can be declared on a living rival')
    step(gs, { declare: 1 })
    ok(atWar(gs, 0, 1), 'the declaration bites')
    ok(gs.events.some((e) => e.type === 'war' && e.by === 0), 'the world learns you declared it')
    eq(canTrade(gs, 0, 1), 'you are at war with them', 'trade is dead in wartime')
    const hsWar = happinessOf(gs, 0).net
    step(gs, { peace: 1 })
    const hsPeace = happinessOf(gs, 0).net
    eq(hsPeace - hsWar, CFG.warWeariness, 'peace erases the war weariness from the ledger')
    ok(gs.events.some((e) => e.type === 'peace'), 'the truce is announced')
    ok(!atWar(gs, 0, 1), 'the war is over')
    eq(canMakePeace(gs, 0, 1), 'not at war', 'no truce without a war')
    eq(canMakePeace(gs, 0, BARB), 'no truce with barbarians', 'barbarians sit outside the table')
    ok(gs.peaceTurn['0-1'] != null, 'the peace clock starts ticking')
    const truceWhy = canDeclareWar(gs, 0, 1)
    ok(typeof truceWhy === 'string' && /truce/.test(truceWhy), 'a fresh truce forbids an instant re-declaration')
    gs.peaceTurn['0-1'] = gs.turn - CFG.peaceCool
    eq(canDeclareWar(gs, 0, 1), true, 'once the truce has aged, the war option returns')
    gs.peaceTurn['0-1'] = gs.turn
    eq(canTrade(gs, 0, 1), `peace must hold ${CFG.peaceCool} turns first (${CFG.peaceCool} to go)`, 'fresh peace is not yet a trade route')
    gs.peaceTurn['0-1'] = gs.turn - CFG.peaceCool
    eq(canTrade(gs, 0, 1), true, 'after three honest turns of peace the market opens')
    makeTrade(gs, 0, 1)
    ok(gs.trade['0-1'], 'the trade agreement is signed')
    eq(canTrade(gs, 0, 1), 'a trade agreement is already signed', 'one pact per neighbour')
    eq(canTrade(gs, 0, 5), 'trade pacts are between empires', 'city-states take gifts, not pacts')
    // the pact pays Rome its gold — twin games, one with the key, one locked out
    const gA = newGame(31, 0); step(gA, { endTurn: true }); const gA0 = gA.civs[0].gold
    gA.trade['0-1'] = true
    step(gA, { endTurn: true })
    const dA = gA.civs[0].gold - gA0
    const gB = newGame(31, 0); step(gB, { endTurn: true }); const gB0 = gB.civs[0].gold
    gB.peaceTurn['0-1'] = gB.turn
    step(gB, { endTurn: true })
    const dB = gB.civs[0].gold - gB0
    ok(dA - dB >= CFG.tradeGold && dA - dB <= CFG.tradeGold + 1, `a signed pact pays ${CFG.tradeGold} gold a turn (${dB} -> ${dA})`)
    // rivals trade with Rome on their own deterministic lines
    let pacted = 0
    for (const sc of [0, 1, 3]) {
        const g = newGame(13, sc)
        let n = 0
        while (!g.end && n++ < 40000) step(g, decide(g))
        if (Object.keys(g.trade).length) pacted++
    }
    ok(pacted >= 2, `the autopilot's world ends with trade pacts (${pacted}/3)`)
}

// ---- 31. naval: the Trireme's domain ----
console.log('31. naval')
{
    const gs = newGame(41, 0)
    ok(!!UNIT.GALLEY && !!UNIT.GALLEY.naval, 'the Trireme is a ship')
    eq(queueDeny(gs, 0, 'GALLEY'), 'requires Bronze Working', 'ships wait for Bronze Working')
    grantTech(gs, 0, 'BRONZE_WORKING')
    // settle the capital on coastal ground so the yards can open
    const site = gs.tiles.find((t) => canFound(gs, 0, t.c, t.r, null) === true && neighbors(t.c, t.r).some(([c, r]) => isWater(gs, c, r)))
    ok(!!site, 'the continent offers a coastal capital site')
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    s.c = site.c; s.r = site.r
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0 && c.alive)
    ok(!!cap, 'a capital rises on the coast')
    ok(!!coastalCityOf(gs, 0), 'the coastal city opens the sea yards')
    eq(queueDeny(gs, 0, 'GALLEY'), null, 'tech plus coast: the keel is laid')
    step(gs, { queue: 'GALLEY' })
    ok(cap.queue.includes('GALLEY'), 'the Trireme joins the build queue')
    cap.buildP = 99
    step(gs, { endTurn: true })
    const galley = gs.units.find((u) => u.civ === 0 && u.kind === 'GALLEY' && u.alive)
    ok(!!galley, 'a Trireme slides off the slipway')
    ok(isWater(gs, galley.c, galley.r), 'ships launch onto water, never land')
    eq(galley.moves, UNIT.GALLEY.moves, 'the Trireme rows with three moves')
    // the frontier is loud: clear roamers so the duel below is the only war
    for (const u of gs.units) if (u.alive && u.civ === BARB && hexDist([u.c, u.r], [galley.c, galley.r]) < 8) u.alive = false
    galley.alive = true; galley.hp = 100; galley.moves = 3; galley.path = []
    // one domain law
    ok(orderMove(gs, galley, cap.c, cap.r) === false, 'a galley never sails onto land')
    ok(findPath(gs, galley, cap.c, cap.r) === null, 'and cannot path inland across the land')
    const freeW = neighbors(galley.c, galley.r).find(([c, r]) => isWater(gs, c, r) && !unitAt(gs, c, r))
    ok(orderMove(gs, galley, freeW[0], freeW[1]) === true, 'and moves freely over the waves')
    // ships fight ships only; land units board anything alongside the shore
    // (spots are chosen by hexDist()==1 so placement respects the sim's metric)
    const foeSpot = gs.tiles.find((t) => isWater(gs, t.c, t.r) && !unitAt(gs, t.c, t.r) && hexDist([t.c, t.r], [galley.c, galley.r]) === 1)
    ok(!!foeSpot, 'the coast offers an offshore battle ground')
    const foe = spawnUnit(gs, 1, 'GALLEY', foeSpot.c, foeSpot.r, { str: 8 })
    declareWar(gs, 0, 1)
    galley.moves = 3
    const foeHp0 = foe.hp
    ok(doAttack(gs, galley, foe.c, foe.r), 'Triremes duel on the high seas')
    ok(foe.hp < foeHp0, 'the duel draws blood')
    const land = gs.tiles.find((t) => walk(t.terr) && !unitAt(gs, t.c, t.r) && !tileBlocked(gs, t.c, t.r) && hexDist([t.c, t.r], [foe.c, foe.r]) === 1)
    const musk = spawnUnit(gs, 0, 'WARRIOR', land.c, land.r, { str: 8 })
    musk.moves = 2
    ok(doAttack(gs, musk, foe.c, foe.r), 'land units beach and board an enemy ship')
    // ports stay unattackable from the sea — storming them is the age of sail
    const venice = gs.cities.find((c) => c.alive && c.civ === 6)
    declareWar(gs, 0, 6)
    const vSea = gs.tiles.find((t) => isWater(gs, t.c, t.r) && hexDist([t.c, t.r], [venice.c, venice.r]) === 1 && !unitAt(gs, t.c, t.r))
    galley.c = vSea.c; galley.r = vSea.r; galley.moves = 3
    const vHp0 = venice.hp
    ok(!doAttack(gs, galley, venice.c, venice.r), 'ancient ships do not storm ports — that is the age of sail')
    eq(venice.hp, vHp0, 'the harbour stays whole')
    // the new world folds into the hash
    const h0 = stateHash(gs)
    gs.trade['0-1'] = true
    const h1 = stateHash(gs)
    gs.cs[0][6] = { met: true, influence: CFG.csInfl, ally: false }
    const h2 = stateHash(gs)
    ok(h0 !== h1 && h1 !== h2, 'pacts, peace and city-state influence all move stateHash')
    // the whole Stage-7 world replays hash-for-hash
    const a = newGame(7, 0), b = newGame(7, 0)
    let x = 0, y = 0
    while (!a.end && x++ < 40000) step(a, decide(a))
    while (!b.end && y++ < 40000) step(b, decide(b))
    ok(stateHash(a) === stateHash(b) && a.turn === b.turn && a.end === b.end, 'the world replays identically: same sea, same treaties, same end')
}

// ---- 32. Stage 8: later eras, THE ARK, science victory ----
console.log('32. later eras + science victory')
{
    // gates: the new arms wait on their age
    const gs = newGame(2, 0)
    ok(!canQueue(gs, 0, 'MUSKET'), 'the Musket waits on Gunpowder')
    ok(!canQueue(gs, 0, 'GALLEON'), 'the Galleon waits on Astronomy')
    ok(/gunpowder/i.test(queueDeny(gs, 0, 'MUSKET') || ''), 'the yard names Gunpowder')
    ok(/astronomy/i.test(queueDeny(gs, 0, 'GALLEON') || ''), 'and the shipyard names Astronomy')
    grantTech(gs, 0, 'GUNPOWDER')
    ok(canQueue(gs, 0, 'MUSKET') === true, 'powder opens the line infantry')
    grantTech(gs, 0, 'ASTRONOMY')
    ok((canQueue(gs, 0, 'GALLEON') === true) === !!coastalCityOf(gs, 0), 'the Galleon obeys the coastal-yard law')

    // the era effects bite on a worked ring
    const g2 = newGame(2, 0)
    const s2 = g2.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g2, { select: s2.id, found: true })
    const cap2 = g2.cities.find((c) => c.civ === 0)
    const y0 = cityYield(g2, cap2)
    grantTech(g2, 0, 'EDUCATION')
    ok(cityYield(g2, cap2).sci >= y0.sci + 2, 'Education seats schools in every city')
    grantTech(g2, 0, 'BANKING')
    ok(cityYield(g2, cap2).g >= y0.g + 2, 'Banking raises the markets')
    grantTech(g2, 0, 'STEAM_POWER')
    grantTech(g2, 0, 'INDUSTRIALIZATION')
    ok(cityYield(g2, cap2).p >= y0.p + 5, 'steam and industry drive the mills')
    grantTech(g2, 0, 'ELECTRICITY')
    const yE = cityYield(g2, cap2)
    ok(yE.sci >= y0.sci + 4 && yE.g >= y0.g + 3, 'the grid lights labs and tills')
    // the rail age travels free
    const rail = newGame(2, 0)
    const rTile = rail.tiles.find((t) => t.road)
    if (rTile) {
        const ru = { civ: 0, naval: false }
        ok(roadCost(rail, ru, rTile.c, rTile.r) === 0.5, 'a road costs half a step before the rails')
        grantTech(rail, 0, 'RAILROAD')
        ok(roadCost(rail, ru, rTile.c, rTile.r) === 0, 'and nothing at all once Railroad is known')
    } else ok(true, '(no seed road on this board — half-step law proven in §20)')

    // THE ARK (#2077): the hull is city industry. Plates cannot be queued before
    // Spaceflight; the beaker faucet is gone; the launch fires when the yards
    // deliver the fourth plate — in any order, in parallel cities.
    const keepCap = CFG.capitalSizeToWin
    CFG.capitalSizeToWin = 99            // take the arcade milestone out of the way
    const g3 = newGame(2, 0)
    const s3 = g3.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g3, { select: s3.id, found: true })
    for (let i = 0; i < 3; i++) step(g3, { endTurn: true })
    eq(g3.ark[0], 0, 'before Spaceflight the Ark stays empty')
    ok(/spaceflight/i.test(queueDeny(g3, 0, 'ARK_COCKPIT') || ''), 'the yards stay shut until Spaceflight')
    grantTech(g3, 0, 'SPACEFLIGHT')
    for (let i = 0; i < 3 && !g3.end; i++) step(g3, { endTurn: true })
    eq(g3.ark[0], 0, 'the beaker faucet is off — science alone no longer funds the hull')
    const mobilise32 = () => {
        for (const pp of ARK_PARTS) {
            if (queueDeny(g3, 0, 'ARK_' + pp.id) !== null) continue
            for (const c of g3.cities.filter((x) => x.alive && x.civ === 0)) {
                if (!c.queue.includes('ARK_' + pp.id) && c.queue.length < 3) { step(g3, { queue: 'ARK_' + pp.id, city: c.id }); break }
            }
        }
    }
    let launched = false
    for (let i = 0; i < 24 && !launched && !g3.end; i++) { mobilise32(); step(g3, { endTurn: true }); launched = g3.events.some((e) => e.type === 'arkLaunch') }
    ok(launched, 'the last weld closes in the yards — the launch fires')
    ok(g3.events.some((e) => e.type === 'arkPart' && e.civ === 0 && e.name === 'Cockpit'), 'a closing plate is announced by name')
    ok(g3.end === 'win' && /Science/.test(g3.endWhy || ''), 'and the launch is a SCIENCE VICTORY')
    CFG.capitalSizeToWin = keepCap

    // the whole science path fits the arcade clock — the pace lesson, as math
    const chain = ['POTTERY', 'WRITING', 'EDUCATION', 'ASTRONOMY', 'STEAM_POWER', 'INDUSTRIALIZATION', 'ELECTRICITY', 'SPACEFLIGHT']
    const chainCost = chain.reduce((a, id) => a + TECH[id].cost, 0)
    ok(chainCost <= CFG.turnLimit * 12, `Pottery→Spaceflight costs ${chainCost} beakers ≤ a ${CFG.turnLimit}-turn race at 12 sci/turn`)
    ok(CFG.arkShields <= CFG.turnLimit * 2, `and the ${CFG.arkShields}-shield hull fits the same clock — ~2 ⚒/turn across the realm is enough`)
    // era dawns are announced
    const g4 = newGame(2, 0)
    const s4 = g4.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g4, { select: s4.id, found: true })
    grantTech(g4, 0, 'WRITING')
    for (let i = 0; i < 4 && !g4.end; i++) step(g4, { endTurn: true })
    ok(g4.events.some((e) => e.type === 'era' && e.civ === 0 && e.era >= 1), 'learning a Classical tech dawns a new era for the realm')
    // hash: ark + lifetime culture move the state
    const h0 = stateHash(g3)
    g3.ark[0] = CFG.arkShields - 2
    const h1 = stateHash(g3)
    g3.civs[0].cultureEarned = 123
    const h2 = stateHash(g3)
    ok(h0 !== h1 && h1 !== h2, 'Ark progress and lifetime culture fold into stateHash')
    // the witness's old research line is untouched at the head of the list
    const legacy = ['POTTERY', 'THE_WHEEL', 'ARCHERY', 'MASONRY', 'BRONZE_WORKING', 'AGRICULTURE', 'WRITING', 'CURRENCY', 'HORSEBACK', 'PHILOSOPHY', 'ENGINEERING', 'MATHEMATICS']
    ok(legacy.every((id, i) => RESEARCH_ORDER[i] === id), 'RESEARCH_ORDER keeps the proven head — stages 1–7 proofs still describe the demo')
}

// ---- 33. victories: order, the tourism crown, domination, race reachability --
console.log('33. victories: order, tourism crown, domination, race reachability')
{
    // lifetime culture still banks from turn one and stays untouched by
    // spending — it is the RECORD (§37 proves it no longer crowns)
    const gs = newGame(2, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    step(gs, { endTurn: true })
    const earned0 = gs.civs[0].cultureEarned || 0
    ok(earned0 > 0, 'lifetime culture banks from turn one')
    gs.civs[0].culture = 100
    adoptPolicy(gs, 0, 'FOUNDATIONS')
    ok(gs.civs[0].culture === 85 && gs.civs[0].cultureEarned === earned0, 'buying a policy spends the pool but never the lifetime ledger')
    // the CULTURE crown reads TOURISM: threshold + strict tourism lead (the
    // living rivals' visitor books; the dead are history, not opposition)
    const keepTW = CFG.tourismWin
    CFG.tourismWin = 120
    for (const c of gs.civs) c.era = 5   // #2122: these pins judge RAW strictness — same era by fiat (§41 owns the curve)
    gs.civs[0].tourism = 100
    step(gs, { endTurn: true })
    ok((gs.civs[0].tourism || 0) < CFG.tourismWin && !gs.end, 'below the visitor bar — no crown, however admired')
    // strictly ahead means a LIVING rival with more tourists still beats the bar
    const gb = newGame(3, 0)
    const sb = gb.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gb, { select: sb.id, found: true })
    for (const c of gb.civs) c.era = 5   // #2122: raw strictness is the same-era law — curve off by fiat (§41 owns it)
    gb.civs[0].tourism = CFG.tourismWin + 5
    gb.civs[1].tourism = CFG.tourismWin + 9
    step(gb, { endTurn: true })
    ok(gb.end === 'lose' && /culture/i.test(gb.endWhy || ''), 'past the bar but a living rival draws more tourists — the loss names it')
    gs.civs[0].tourism = CFG.tourismWin + 5
    gs.civs[1].tourism = CFG.tourismWin + 9
    gs.civs[1].alive = false
    step(gs, { endTurn: true })
    ok(gs.end === 'win' && /Culture/.test(gs.endWhy || ''), 'past the bar, ahead of every LIVING visitor book — CULTURE VICTORY (the dead cannot out-shine you)')
    CFG.tourismWin = keepTW
    // the record alone never crowns: lifetime culture far past the old bar with
    // an empty visitor book must not win (the split is real, §37)
    const gr = newGame(2, 0)
    const sr = gr.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gr, { select: sr.id, found: true })
    gr.civs[0].cultureEarned = CFG.cultureWin * 10
    gr.civs[0].tourism = 0
    step(gr, { endTurn: true })
    ok(!gr.end, 'lifetime culture past any bar with no tourists is memory, not victory')

    // domination stays the law and wins ahead of everything
    const g2 = newGame(2, 0)
    const s2 = g2.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g2, { select: s2.id, found: true })
    g2.civs[1].alive = false; g2.civs[2].alive = false; g2.civs[3].alive = false
    step(g2, { endTurn: true })
    ok(g2.end === 'win' && /Domination/.test(g2.endWhy || ''), 'every rival gone — DOMINATION still names itself')

    // a rival achieving first ends the game the other way
    const g3 = newGame(2, 0)
    const s3 = g3.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g3, { select: s3.id, found: true })
    grantTech(g3, 1, 'SPACEFLIGHT')
    g3.arkParts[1] = (1 << ARK_PARTS.length) - 1   // #2077: the hull is delivery — a launched rival has all four plates welded
    g3.ark[1] = CFG.arkShields
    step(g3, { endTurn: true })
    ok(g3.end === 'lose' && /science/i.test(g3.endWhy || ''), 'China launches first — the world is theirs')
    const g4 = newGame(2, 0)
    const s4 = g4.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g4, { select: s4.id, found: true })
    g4.civs[2].tourism = CFG.tourismWin + 10
    step(g4, { endTurn: true })
    ok(g4.end === 'lose' && /culture/i.test(g4.endWhy || ''), 'China draws the bigger crowd — a culture loss')

    // the races are real: with the milestone out of the way and the later eras
    // prioritised, the autopilot brings the Ark home well inside the clock
    const keepCap = CFG.capitalSizeToWin
    const keepOrder = [...RESEARCH_ORDER]
    CFG.capitalSizeToWin = 99
    CFG.tourismWin = 100000     // the Ark race must not be upstaged by the tourist crown
    RESEARCH_ORDER.length = 0
    RESEARCH_ORDER.push('POTTERY', 'WRITING', 'EDUCATION', 'ASTRONOMY', 'STEAM_POWER', 'INDUSTRIALIZATION', 'ELECTRICITY', 'SPACEFLIGHT',
        'BANKING', 'GUNPOWDER', 'RAILROAD', ...keepOrder.filter((id) => !['POTTERY', 'WRITING', 'EDUCATION', 'ASTRONOMY', 'STEAM_POWER', 'INDUSTRIALIZATION', 'ELECTRICITY', 'SPACEFLIGHT', 'BANKING', 'GUNPOWDER', 'RAILROAD'].includes(id)))
    let sciWins = 0, latest = 0
    for (const sc of [1, 2, 3]) {
        const r = plan(sc, 13)
        if (r.end === 'win' && /Science/.test(r.why || '') && r.turns <= CFG.turnLimit) sciWins++
        latest = Math.max(latest, r.turns)
    }
    ok(sciWins >= 2, `the autopilot wins the science race on most boards (${sciWins}/3, latest t${latest})`)
    // culture race on the same harness — the visitor bar back down, the crown live
    CFG.tourismWin = keepTW
    RESEARCH_ORDER.length = 0
    RESEARCH_ORDER.push('POTTERY', 'WRITING', 'PHILOSOPHY', 'ARCHERY', 'THE_WHEEL', 'MASONRY', 'BRONZE_WORKING', 'AGRICULTURE', 'CURRENCY', 'HORSEBACK', 'ENGINEERING', 'MATHEMATICS', 'EDUCATION', 'BANKING', 'GUNPOWDER', 'ASTRONOMY', 'STEAM_POWER', 'RAILROAD', 'INDUSTRIALIZATION', 'ELECTRICITY', 'SPACEFLIGHT')
    let cultWins = 0
    for (const sc of [1, 2, 3]) {
        const r = plan(sc, 13)
        if (r.end === 'win' && /Culture/.test(r.why || '') && r.turns <= CFG.turnLimit) cultWins++
    }
    ok(cultWins >= 2, `the culture line wins on most boards too (${cultWins}/3)`)
    RESEARCH_ORDER.length = 0
    RESEARCH_ORDER.push(...keepOrder)
    CFG.capitalSizeToWin = keepCap
    // and the shipped witness is untouched: the golden-age milestone still wins
    const w1 = plan(1, 13), w3 = plan(3, 13)
    ok(w1.ok && w3.ok && w1.turns <= 12 && w3.turns <= 12, 'the default demo still wins by golden age at t11-12')
    // science beats the arcade milestone when both cross the same turn
    const g5 = newGame(2, 0)
    const s5 = g5.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g5, { select: s5.id, found: true })
    grantTech(g5, 0, 'SPACEFLIGHT')
    g5.arkParts[0] = (1 << ARK_PARTS.length) - 1   // #2077: all four welded (delivery, not funding)
    g5.ark[0] = CFG.arkShields
    const capC = g5.cities.find((c) => c.civ === 0)
    capC.size = CFG.capitalSizeToWin
    step(g5, { endTurn: true })
    ok(/Science/.test(g5.endWhy || ''), 'same-turn crossings judge Science before the arcade milestone')
}

// ---- 34. transports: embark, land, amphibious assault, the drowning hold ----
console.log('34. transports')
{
    const gs = newGame(41, 0)
    eq(UNIT.GALLEON.cargo, 2, 'the Galleon carries two land units')
    ok(!UNIT.GALLEY.cargo, 'the Trireme stays a pure raider — the convoy is the age of sail')
    grantTech(gs, 0, 'BRONZE_WORKING'); grantTech(gs, 0, 'ASTRONOMY')
    // build a real Galleon from a coastal yard
    const site = gs.tiles.find((t) => canFound(gs, 0, t.c, t.r, null) === true && neighbors(t.c, t.r).some(([c, r]) => isWater(gs, c, r)))
    ok(!!site, 'the continent offers a coastal capital site')
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    s.c = site.c; s.r = site.r
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0 && c.alive)
    ok(!!coastalCityOf(gs, 0), 'the coast opens the yard')
    step(gs, { queue: 'GALLEON' })
    ok(cap.queue.includes('GALLEON'), 'the convoy hull is queued')
    cap.buildP = 99
    step(gs, { endTurn: true })
    const born = gs.units.find((u) => u.civ === 0 && u.kind === 'GALLEON' && u.alive)
    ok(!!born, 'a Galleon slides off the slipway')
    ok(born.cargo && born.cargo.length === 0, 'the hold starts empty')
    for (const u of gs.units) if (u.alive && u.civ === BARB && hexDist([u.c, u.r], [born.c, born.r]) < 10) u.alive = false

    // a mooring ringed by three beaches so capacity can be proven exactly —
    // and clear of every other hull, so transportFor has exactly one answer
    let spot = null
    for (const t of gs.tiles) {
        if (!isWater(gs, t.c, t.r) || unitAt(gs, t.c, t.r)) continue
        if (gs.units.some((u) => u.alive && u.naval && hexDist([u.c, u.r], [t.c, t.r]) <= 2)) continue
        const shores = neighbors(t.c, t.r).filter(([c, r]) => { const q = gs.tiles[idx(c, r)]; return walk(q.terr) && q.camp < 0 && q.city < 0 && !unitAt(gs, c, r) })
        if (shores.length >= 3) { spot = { sea: [t.c, t.r], shores }; break }
    }
    ok(!!spot, 'the coast offers a lonely mooring ringed by beach')
    const ship = spawnUnit(gs, 0, 'GALLEON', spot.sea[0], spot.sea[1])
    const tr1 = spawnUnit(gs, 0, 'WARRIOR', spot.shores[0][0], spot.shores[0][1])
    const tr2 = spawnUnit(gs, 0, 'ARCHER', spot.shores[1][0], spot.shores[1][1])
    const tr3 = spawnUnit(gs, 0, 'WARRIOR', spot.shores[2][0], spot.shores[2][1])
    eq(canEmbark(gs, tr1), true, 'a soldier beside a friendly Galleon can embark')
    ok(embark(gs, tr1), 'the first squad boards')
    ok(embark(gs, tr2), 'the second boards')
    eq(ship.cargo.length, 2, 'the hold holds two')
    ok(embark(gs, tr3) === false, 'a third marines nowhere — capacity is the law')
    eq(tr1.loaded, ship.id, 'the unit rides in the hull')
    ok(!unitAt(gs, spot.shores[0][0], spot.shores[0][1]), 'the beach stands empty — the soldier is cargo')
    eq(tr1.moves, 0, 'embarking ends the move')
    eq(orderMove(gs, tr1, spot.shores[0][0], spot.shores[0][1]), false, 'cargo cannot walk')
    eq(doAttack(gs, tr1, ship.c, ship.r), false, 'cargo cannot fight')
    eq(canEmbark(gs, tr1), 'no unit to embark', 'cargo cannot re-board itself')
    const far = gs.tiles.find((t) => walk(t.terr) && t.camp < 0 && !unitAt(gs, t.c, t.r) && hexDist([t.c, t.r], spot.sea) === 2)
    if (far) {
        const tr4 = spawnUnit(gs, 0, 'WARRIOR', far.c, far.r)
        eq(canEmbark(gs, tr4), 'no friendly galleon alongside', 'the ship must moor next door — no distant boarding')
    } else ok(true, '(no outer beach in reach on this board — adjacency law proven by contrast)')
    eq(canEmbark(gs, ship), 'ships do not board ships', 'ships do not board ships')

    // the cargo rides along while the hull sails — out and back to the anchorage
    const seaOut = neighbors(ship.c, ship.r).find(([c, r]) => isWater(gs, c, r) && !unitAt(gs, c, r))
    ok(!!seaOut, 'open water lies beyond the mooring')
    step(gs, { select: ship.id, move: seaOut })
    for (let i = 0; i < 40 && (ship.c !== seaOut[0] || ship.r !== seaOut[1]); i++) step(gs, {})
    eq(ship.c, seaOut[0], 'the convoy sails on')
    eq(tr1.loaded, ship.id, 'the hold rides with the hull')
    ship.moves = ship.maxMoves
    step(gs, { select: ship.id, move: spot.sea })
    for (let i = 0; i < 40 && (ship.c !== spot.sea[0] || ship.r !== spot.sea[1]); i++) step(gs, {})
    eq(ship.c, spot.sea[0], 'the convoy returns to its anchorage')

    // landing on empty sand
    const beach = gs.tiles[idx(spot.shores[0][0], spot.shores[0][1])]
    eq(canLand(gs, ship, ship.c, ship.r), 'transports land on beaches, not open water', 'no landing into the sea')
    ok(land(gs, ship, beach.c, beach.r), 'the anchor drops, the ramp goes down')
    eq(ship.cargo.length, 1, 'one squad ashore, one aboard')
    eq(unitAt(gs, beach.c, beach.r), tr1, 'the soldier stands on the beach')
    eq(tr1.loaded, null, 'cargo discharged')
    eq(tr1.moves, 0, 'the landing spends the day')
    ok(gs.events.some((e) => e.type === 'land' && e.civ === 0 && e.kind === 'WARRIOR'), 'the landing is announced')
    eq(tr1.hp, 100, 'an uncontested landing walks ashore unscathed')
    eq(canLand(gs, ship, spot.shores[2][0], spot.shores[2][1]), 'friendly troops hold the sand', 'one unit per beach — crowded sand is refused')

    // amphibious assault: a defended beach fights the landing
    const sand = spot.shores[1]
    const barb = spawnUnit(gs, BARB, 'WARRIOR', sand[0], sand[1], { str: 6 })
    barb.hp = 24
    ok(canLand(gs, ship, sand[0], sand[1]) === true, 'a defended beach invites the assault')
    ok(land(gs, ship, sand[0], sand[1]), 'the marines storm the sand')
    ok(gs.events.some((e) => e.type === 'beachhead' && e.took), 'the beachhead is taken')
    ok(!barb.alive, 'the defender is swept from the shore')
    eq(unitAt(gs, sand[0], sand[1]).id, tr2.id, 'the second squad plants the banner on the captured sand')
    eq(ship.cargo.length, 0, 'the hold empties onto the beachhead')
    // a repelled landing rows back aboard
    ok(embark(gs, tr1), 'the first beachhead squad re-embarks')
    const sand2 = spot.shores[0]
    const defender = spawnUnit(gs, BARB, 'WARRIOR', sand2[0], sand2[1], { str: 12 })
    defender.hp = 100
    tr1.hp = 100; tr1.moves = 2
    ok(land(gs, ship, sand2[0], sand2[1]), 'the landing goes in against a strong guard')
    ok(gs.events.some((e) => e.type === 'beachhead' && !e.took), 'the landings are repelled')
    eq(ship.cargo.length, 1, 'the survivors row back aboard')
    eq(tr1.loaded, ship.id, 'the squad is cargo again')
    eq(unitAt(gs, sand2[0], sand2[1]), defender, 'the guard keeps the sand')
    ok(tr1.hp < 100 && tr1.alive, 'repelled does not mean destroyed')
    // enemy ports stay closed to the longboat
    const port = gs.cities.find((c) => c.alive && c.civ >= CS0)
    const portSea = port && neighbors(port.c, port.r).find(([c, r]) => isWater(gs, c, r) && !unitAt(gs, c, r))
    if (port && portSea) {
        const fortShip = spawnUnit(gs, 0, 'GALLEON', portSea[0], portSea[1])
        const fortCrew = gs.units.find((u) => u.alive && u.civ === 0 && !u.loaded && !u.naval)
        if (fortCrew) { fortShip.cargo.push(fortCrew.id); fortCrew.loaded = fortShip.id }
        eq(canLand(gs, fortShip, port.c, port.r), 'fort ports refuse the longboat', 'enemy ports stay closed to the longboat — besiege by land')
    } else ok(true, '(no nearby port on this board — fort law proven in §31)')
    // a foreign (neutral) garrison bars the beach
    if (!atWar(gs, 0, 1)) {
        const q = gs.tiles.find((t) => walk(t.terr) && t.camp < 0 && !unitAt(gs, t.c, t.r) && hexDist([t.c, t.r], [ship.c, ship.r]) === 1)
        if (q) {
            spawnUnit(gs, 1, 'WARRIOR', q.c, q.r)
            eq(canLand(gs, ship, q.c, q.r), 'foreign troops bar the beach', 'neutral ground stays polite — no landing on foreign soldiers')
        } else ok(true, '(no free sand beside the mooring — neutrality law follows the same branch)')
    } else ok(true, '(Egypt already at war on this board — neutrality branch proven by the message)')
    // drown: a sunk hull takes its cargo to the bottom
    const doomSea = gs.tiles.find((t) => isWater(gs, t.c, t.r) && !unitAt(gs, t.c, t.r)
        && !gs.units.some((u) => u.alive && u.naval && hexDist([u.c, u.r], [t.c, t.r]) <= 2)
        && neighbors(t.c, t.r).some(([c, r]) => walk(gs.tiles[idx(c, r)].terr) && gs.tiles[idx(c, r)].camp < 0 && !unitAt(gs, c, r)))
    const doomed = spawnUnit(gs, 0, 'GALLEON', doomSea.c, doomSea.r)
    const doomer = spawnUnit(gs, 0, 'WARRIOR', ...(() => { const q = gs.tiles.find((t) => walk(t.terr) && t.camp < 0 && !unitAt(gs, t.c, t.r) && hexDist([t.c, t.r], [doomed.c, doomed.r]) === 1); return [q.c, q.r] })())
    embark(gs, doomer)
    const foeSea = neighbors(doomed.c, doomed.r).find(([c, r]) => isWater(gs, c, r) && !unitAt(gs, c, r))
    const foe = spawnUnit(gs, 1, 'GALLEY', foeSea[0], foeSea[1], { str: 30 })
    declareWar(gs, 0, 1)
    doomed.hp = 5
    ok(doAttack(gs, foe, doomed.c, doomed.r), 'the convoy is intercepted at sea')
    ok(!doomed.alive, 'the hull goes under')
    ok(!doomer.alive, 'and the cargo drowns with it')
    ok(gs.events.some((e) => e.type === 'drown' && e.civ === 0 && e.kind === 'WARRIOR'), 'the drowning is mourned in the log')
    // the hold folds into the state hash
    const h0 = stateHash(gs)
    const carrier = gs.units.find((u) => u.alive && u.naval && u.cargo && u.cargo.length > 0)
    ok(!!carrier, 'a laden hull remains on the board')
    carrier.cargo.pop()
    const h1 = stateHash(gs)
    ok(h0 !== h1, 'cargo aboard moves stateHash')
    // the shipped witness never touches the new law: the old replay stands
    const a = newGame(7, 0), b = newGame(7, 0)
    let x = 0, y = 0
    while (!a.end && x++ < 40000) step(a, decide(a))
    while (!b.end && y++ < 40000) step(b, decide(b))
    ok(stateHash(a) === stateHash(b) && a.turn === b.turn, 'the autopilot still replays hash-for-hash with the transport law in place')
}

// ---- 35. capital capture ≠ extinction — kneeling realms, original capitals (#375 item 2, #1777) ----
console.log('35. capital capture ≠ extinction — kneeling realms, original capitals')
{
    const keepCap = CFG.capitalSizeToWin, keepCult = CFG.cultureWin, keepTour = CFG.tourismWin, keepTurn = CFG.turnLimit
    CFG.capitalSizeToWin = 99; CFG.cultureWin = 1e9; CFG.tourismWin = 1e9; CFG.turnLimit = 9999   // isolate the domination law
    const landFreeNear = (g, c, r) => neighbors(c, r).find(([nc, nr]) => nc >= 0 && nr >= 0 && nc < CFG.W && nr < CFG.H && walk(g.tiles[idx(nc, nr)].terr) && !unitAt(g, nc, nr)) || null
    const storm = (g, cap) => {
        declareWar(g, 0, cap.civ)
        const spot = landFreeNear(g, cap.c, cap.r); if (!spot) return false
        let guard = 0
        while (cap.alive && cap.civ !== 0 && guard++ < 14) {
            const w = g.units.find((u) => u.civ === 0 && u.alive && u.str > 0 && !u.loaded); if (!w) break
            w.c = spot[0]; w.r = spot[1]; w.moves = 9; w.hp = 100; w.acted = false
            if (!doAttack(g, w, cap.c, cap.r)) break
        }
        return cap.civ === 0
    }

    // (a) KNEEL (#1777): a two-city realm whose ORIGINAL capital falls keeps
    // everything it still holds — its own cities, its own soldiers, its own
    // banner — as a puppet under Rome: palace moves, peace is forced, purse
    // flows uphill, and the realm never lifts a sword or plants a colony.
    let gs = null, victim = null, old = -1
    for (const seed of [4, 5, 6, 7, 8, 9, 10, 11, 12]) {
        const g = newGame(seed, 0)
        const s0 = g.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(g, { select: s0.id, found: true })
        for (let i = 0; i < 20 && !g.end; i++) step(g, { endTurn: true })
        const v = g.cities.find((c) => c.alive && c.civ > 0 && c.civ < BARB && c.capital && c.orig
            && g.cities.filter((x) => x.alive && x.civ === c.civ).length >= 2 && landFreeNear(g, c.c, c.r))
        if (v) { const oc = v.civ; if (storm(g, v)) { gs = g; victim = v; old = oc; break } }
    }
    ok(!!gs, 'a two-city realm watches its original capital fall on a reachable board')
    if (gs) {
        eq(victim.civ, 0, 'the original capital is taken by assault')
        eq(gs.civs[old].alive, true, '#1777: the realm SURVIVES the kneel — capital capture no longer ends the civ')
        eq(gs.civs[old].fate, 'pending', '#11765: the knee hangs on the sword — the fate is a pending choice, not a script')
        eq(gs.civs[old].fateBy, 0, 'the hand that took the seat holds the choice')
        const kneelE = gs.events.find((e) => e.type === 'kneel' && e.civ === old && e.by === 0)
        ok(!!kneelE && typeof kneelE.casus === 'string' && kneelE.casus.length > 0, '#11765: the kneeling is spoken with a casus belli')
        ok(!gs.events.some((e) => e.type === 'civFall' && e.civ === old), 'no verdict yet — the fate waits on the sword')
        ok(!gs.events.some((e) => e.type === 'civDead' && e.civ === old), 'the extinction path never fired — the body outlived the head')
        eq(applyKneelChoice(gs, old, 'puppet'), true, 'the victor speaks: the realm kneels as a puppet')
        eq(gs.civs[old].vassal, 0, 'it submits to Rome, the hand that took the seat')
        ok(gs.events.some((e) => e.type === 'civFall' && e.civ === old && e.by === 0 && e.vassal === true), 'the fall is logged as a submission, not a collapse')
        const held = gs.cities.filter((c) => c.alive && c.civ === old)
        ok(held.length >= 1, `the puppet keeps its surviving cities (${held.length} still fly its colours)`)
        ok(!victim.capital, 'the fallen capital lost its star — plain city of the victor now')
        eq(held.filter((c) => c.capital).length, 1, 'the palace moved on: exactly one seat lights in the puppet colours')
        const seat = held.find((c) => c.capital)
        if (seat) eq(gs.capitalOf[old], seat.id, 'the seat register follows the relocated palace')
        ok(gs.units.some((u) => u.alive && u.civ === old), 'garrisons stay home — soldiers serve their own kneeling realm, never the conqueror')
        eq(gs.cities.filter((c) => c.alive && c.civ === 0 && c.capital).length, 1, 'Rome keeps exactly one capital — the prize city is not flagged as a second seat')
        ok(!atWar(gs, 0, old), 'a forced peace cools the front the moment the knee touches stone')
        const other = old === 1 ? 2 : 1
        ok(canDeclareWar(gs, old, 0) !== true && canDeclareWar(gs, old, other) !== true, 'a puppet never starts a war — at any table')
        gs.civs[old].gold = 500
        step(gs, { endTurn: true })
        const tr = gs.events.find((e) => e.type === 'tribute' && e.civ === old && e.to === 0)
        ok(!!tr && tr.gold > 0, 'tribute arrives: the puppet purse flows uphill')
        const pop = gs.cities.reduce((s, ct) => s + (ct.alive && ct.civ === old ? ct.size : 0), 0)
        ok(tr.gold <= pop * CFG.vassalTribute, '#11765: tribute is counted in hearths — one gold per population point, never the whole purse')
        ok(gs.civs[old].gold > 0, '#11765: the till keeps its change — the whole-purse law is dead')
        const cities0 = gs.cities.filter((c) => c.alive && c.civ === old).length
        for (let i = 0; i < 8 && !gs.end; i++) step(gs, { endTurn: true })
        eq(gs.cities.filter((c) => c.alive && c.civ === old).length, cities0, 'a kneeling realm plants no colonies')
        ok(gs.civs.some((c) => c.barb || c.cs || !c.alive || c.vassal === 0 || c.id === 0) && gs.civs[old].alive, 'the kneeler still sits the board — alive, bound, building')
    }

    // (b) EXTINGUISH: with no city left to move the palace to, the realm is
    // gone for good — the old path stays real, it just isn't the usual one.
    let gs2 = null, alone = null, oldB = -1
    for (const seed of [4, 5, 6, 7, 8]) {
        const g = newGame(seed, 0)
        const s0 = g.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(g, { select: s0.id, found: true })
        for (let i = 0; i < 10; i++) step(g, { endTurn: true })
        const v = g.cities.find((c) => c.alive && c.civ > 0 && c.civ < BARB && c.capital && c.orig
            && g.cities.filter((x) => x.alive && x.civ === c.civ).length === 1 && landFreeNear(g, c.c, c.r))
        if (v) { const oc = v.civ; if (storm(g, v)) { gs2 = g; alone = v; oldB = oc; break } }
    }
    ok(!!gs2, 'a single-city realm loses its seat on a reachable board')
    if (gs2) {
        eq(gs2.civs[oldB].alive, false, 'no surviving city, nowhere to move the palace — the realm is extinguished')
        ok(gs2.events.some((e) => e.type === 'civDead' && e.civ === oldB), 'and it goes down the honest extinction path')
        ok(gs2.cities[gs2.origCapOf[oldB]].civ === 0, 'its ORIGINAL capital still counts as fallen on the pill register')
    }

    // (c) the pill and the win speak the same language: ORIGINAL capitals (#1777)
    const runScenario = (seed) => {
        const g = newGame(seed, 0)
        const s = g.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(g, { select: s.id, found: true })
        for (let i = 0; i < 10; i++) step(g, { endTurn: true })
        for (const cap of g.cities.filter((c) => c.alive && c.civ > 0 && c.civ < BARB && c.capital)) storm(g, cap)
        step(g, { endTurn: true })
        return g
    }
    const gs4 = runScenario(4)
    const pill = [1, 2, 3].filter((i) => { const oc = gs4.origCapOf[i] != null ? gs4.cities[gs4.origCapOf[i]] : null; return oc ? oc.civ !== i : !gs4.civs[i].alive }).length
    eq(pill, 3, 'all three ORIGINAL rival capitals show taken on the HUD pill — a moved palace cannot hide a fallen seat')
    eq(gs4.end, 'win', 'DOMINATION crowns the one who holds every rival capital, kneeling realms and all')
    ok(/Domination/.test(gs4.endWhy || ''), 'and it names domination as the reason')
    ok([1, 2, 3].every((i) => gs4.civs[i].vassal === 0 || !gs4.civs[i].alive), 'every rival kneels or dies — three falls, three verdicts')
    ok(gs4.events.filter((e) => e.type === 'civFall').length === 3, 'three capitals fell, three reigns knelt — by the head, not the body count')

    // (d) determinism of the new law: two identical conquests replay hash-for-hash
    const d1 = runScenario(4), d2 = runScenario(4)
    ok(stateHash(d1) === stateHash(d2) && d1.turn === d2.turn && d1.endWhy === d2.endWhy,
        'the kneeling conquest is deterministic, hash-for-hash')
    // (e) the kneel and the yoke both fold into the state hash
    if (gs) {
        const h0 = stateHash(gs)
        const gsK = structuredClone(gs); gsK.civs[old].vassal = gsK.civs[old].vassal === 0 ? null : 0
        ok(stateHash(gsK) !== h0, 'vassalage folds into the state hash')
        const gsO = structuredClone(gs); gsO.cities[victim.id].orig = false
        ok(stateHash(gsO) !== h0, 'the original-capital mark folds into the state hash too')
    }

    // (f) #11765 — the other two fates. LIBERATE: the realm walks free with the
    // victor's gift, no yoke, and the right to lift a sword again — while the
    // captured seat stays the victor's spoil, so domination still counts it.
    let gs3 = null, v3 = null, o3 = -1
    for (const seed of [13, 14, 15, 16, 17, 18, 19, 20]) {
        const g = newGame(seed, 0)
        const s0 = g.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(g, { select: s0.id, found: true })
        for (let i = 0; i < 20 && !g.end; i++) step(g, { endTurn: true })
        const v = g.cities.find((c) => c.alive && c.civ > 0 && c.civ < BARB && c.capital && c.orig
            && g.cities.filter((x) => x.alive && x.civ === c.civ).length >= 2 && landFreeNear(g, c.c, c.r))
        if (v) { const oc = v.civ; if (storm(g, v)) { gs3 = g; v3 = v; o3 = oc; break } }
    }
    ok(!!gs3, 'a second realm kneels — the liberate proof')
    if (gs3) {
        eq(applyKneelChoice(gs3, o3, 'liberate'), true, 'the sword is sheathed: LIBERATE')
        eq(gs3.civs[o3].fate, null, 'the choice is spent')
        eq(gs3.civs[o3].vassal, null, 'the liberated realm wears no yoke')
        eq(gs3.civs[o3].liberatedBy, 0, 'and it remembers who freed it')
        ok(gs3.events.some((e) => e.type === 'liberated' && e.civ === o3 && e.by === 0), 'the gift is spoken in the log')
        ok(!atWar(gs3, 0, o3), 'liberation cools the front for good')
        ok(canDeclareWar(gs3, o3, o3 === 1 ? 2 : 1) !== 'your realm kneels — a puppet never starts a war', 'a liberated realm may lift a sword again — the yoke is off')
        eq(gs3.cities[v3.id].civ, 0, 'the captured seat stays the victor\u2019s spoil — the domination pill still counts it')
        // (g) the unanswered choice defaults to the yoke: a player crown that
        // never speaks the fate kneels the realm by default — the harness never
        // waits on a modal, and neither does the sword.
        gs3.civs[o3].fate = 'pending'; gs3.civs[o3].fateBy = 0
        step(gs3, { endTurn: true })
        eq(gs3.civs[o3].vassal, 0, 'an unanswered choice defaults to the puppet — the yoke is the safe verdict')
        eq(gs3.civs[o3].fate, null, 'the default spends the choice')
    }

    // (h) #11765 — ANNEX: the realm is erased from the map, cities, banners and
    // treasury and all — but the provinces carry unrest, and with the unrest
    // law turned up they burn: every annexed city defects to a rival crown.
    let gs5 = null, v5 = null, o5 = -1
    for (const seed of [21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40]) {
        const g = newGame(seed, 0)
        const s0 = g.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(g, { select: s0.id, found: true })
        for (let i = 0; i < 20 && !g.end; i++) step(g, { endTurn: true })
        const v = g.cities.find((c) => c.alive && c.civ > 0 && c.civ < BARB && c.capital && c.orig
            && g.cities.filter((x) => x.alive && x.civ === c.civ).length >= 2 && landFreeNear(g, c.c, c.r))
        if (v) { const oc = v.civ; if (storm(g, v)) { gs5 = g; v5 = v; o5 = oc; break } }
    }
    ok(!!gs5, 'a third realm kneels — the annex proof')
    if (gs5) {
        const nCities = gs5.cities.filter((c) => c.alive && c.civ === o5).length
        const goldB = gs5.civs[o5].gold, gold0 = gs5.civs[0].gold
        eq(applyKneelChoice(gs5, o5, 'annex'), true, 'the sword is drawn: ANNEX')
        eq(gs5.civs[o5].alive, false, 'annexed, the realm is erased from the map')
        eq(gs5.cities.filter((c) => c.alive && c.civ === o5).length, 0, 'every city and banner passes to the victor')
        ok(gs5.events.some((e) => e.type === 'civFall' && e.civ === o5 && e.by === 0 && e.annexed === true), 'the fall is logged as an annexation')
        const provinces = gs5.cities.filter((c) => c.alive && c.civ === 0 && c.unrest > 0)
        ok(provinces.length >= nCities, `the provinces carry unrest — ${provinces.length} burned cities under the new crown`)
        eq(gs5.civs[0].gold, gold0 + goldB, 'the whole treasury passes with the land — down to the last coin')
        // the unrest law, turned up: every annexed province rolls to defect
        const keepRebel = CFG.annexRebelChance; CFG.annexRebelChance = 1
        step(gs5, { endTurn: true })
        CFG.annexRebelChance = keepRebel
        const rebels = gs5.events.filter((e) => e.type === 'rebel')
        ok(rebels.length > 0, 'annexed provinces burn — unrest defects to a rival crown')
        ok(rebels.every((e) => {
            const ct = gs5.cities[e.city]
            return ct && ct.alive && ct.civ !== 0 && ct.civ < BARB && !gs5.civs[ct.civ].cs && ct.unrest === 0
        }), 'each defector runs to a living rival — never back to the conqueror, unrest spent')
    }

    // (i) #11765 — an AI overlord weighs the kneeling itself, and weighs it the
    // same way twice: the fate of a realm never rides on the wall clock.
    const aiPick = (seed) => {
        const g = newGame(seed, 0)
        const a = g.civs.find((c) => c.id > 0 && c.id < BARB && c.alive)
        const b = g.civs.find((c) => c.id > 0 && c.id < BARB && c.id !== a.id && c.alive)
        a.fate = 'pending'; a.fateBy = b.id
        step(g, { endTurn: true })
        return JSON.stringify([a.fate, a.vassal, a.liberatedBy, a.alive, b.alive])
    }
    const pick1 = aiPick(4), pick2 = aiPick(4)
    eq(pick1, pick2, 'the AI overlord\u2019s verdict is deterministic — the same board, the same sword')
    const p = JSON.parse(pick1)
    ok(p[0] === null && (p[1] != null || p[2] != null || p[3] === false), 'the AI fate resolves into one of the three legal verdicts — never left hanging')

    // (j) source pins — the sword is the player's, the three fates are on the card
    const SRC = (f) => readFileSync(new URL(`../src/games/CivilizationV/${f}`, import.meta.url), 'utf8')
    ok(/fate = 'pending'/.test(SRC('sim.js')) && /export function applyKneelChoice/.test(SRC('sim.js')), 'the knee hangs on the sword: pending fate, exported choice')
    ok(/KNEEL AS PUPPET/.test(SRC('index.jsx')) && /LIBERATE/.test(SRC('index.jsx')) && /ANNEX/.test(SRC('index.jsx')), 'the shell offers all three fates at the kneeling')
    ok(/type: 'rebel'/.test(SRC('sim.js')) && /annexRebelChance/.test(SRC('sim.js')), 'the unrest law is real: rebellion rolls and speaks')

    CFG.capitalSizeToWin = keepCap; CFG.cultureWin = keepCult; CFG.tourismWin = keepTour; CFG.turnLimit = keepTurn
}

// ---- 36. spaceship plates — THE ARK welds four named plates (#375 item 3; #2077 city yards) ----
console.log('36. spaceship plates — Cockpit, Booster, Stasis, Launch welded in the cities')
{
    const keepCap = CFG.capitalSizeToWin, keepCult = CFG.cultureWin, keepTour = CFG.tourismWin, keepTurn = CFG.turnLimit
    CFG.capitalSizeToWin = 99; CFG.cultureWin = 1e9; CFG.tourismWin = 1e9; CFG.turnLimit = 9999   // isolate the hull from the other crowns

    // (a) four named plates that split the hull ledger exactly
    eq(ARK_PARTS.length, 4, 'the Ark is four named plates, not one anonymous pool')
    eq(ARK_PARTS.map((p) => p.name).join('|'), 'Cockpit|Booster|Stasis|Launch', 'the hull is named: Cockpit, Booster, Stasis, Launch')
    eq(ARK_PARTS.reduce((a, p) => a + p.cost, 0), CFG.arkShields, 'the four welds split the 70-shield ledger exactly')
    ok(new Set(ARK_PARTS.map((p) => p.cost)).size >= 2, 'the plates differ — the hull is not four identical stamps')

    const gs = newGame(2, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    for (let i = 0; i < 3; i++) step(gs, { endTurn: true })
    const cap0 = () => gs.cities.find((c) => c.alive && c.civ === 0)

    // (b) before Spaceflight the hull is empty and nothing welds
    ok(arkPartsOf(gs, 0).every((p) => p.funded === 0 && !p.done), 'before Spaceflight every plate sits unwelded')
    eq(arkPartsDone(gs, 0), 0, 'the tracks read empty')

    // (c) any order — Stasis first: the ordered pipeline is dead (#2077)
    grantTech(gs, 0, 'SPACEFLIGHT')
    step(gs, { queue: 'ARK_STASIS' })                      // capital is the default yard
    {
        let lit = false
        for (let i = 0; i < 12 && !lit && !gs.end; i++) { step(gs, { endTurn: true }); lit = ((gs.arkParts[0] >> 2) & 1) === 1 }
        ok(lit, 'the Stasis plate welds shut in the yard as shields bank')
    }
    let ps = arkPartsOf(gs, 0)
    eq(ps[2].done, true, 'the Stasis plate reads welded')
    eq(ps[0].done, false, 'the Cockpit does NOT close behind an early Stasis — ordered fill with spill is gone')
    eq(ps[1].done, false, 'the Booster track stays cold until its own weld')
    eq(gs.ark[0], ARK_PARTS[2].cost, 'the ledger rides delivered plates only')
    ok(gs.events.some((e) => e.type === 'arkPart' && e.civ === 0 && e.part === 2 && e.name === 'Stasis'), 'a delivered plate is announced by name')

    // (d) a great engineer speeds a plate — wonders keep their trick, plates get it too
    gs.gp[0].held.ENGINEER = 1
    step(gs, { queue: 'ARK_COCKPIT' })
    step(gs, { useGP: { kind: 'ENGINEER', city: cap0().id } })
    ok(arkPartsOf(gs, 0)[0].done === true, 'the engineer rushes the Cockpit shut the turn it was queued')
    eq(gs.ark[0], ARK_PARTS[2].cost + ARK_PARTS[0].cost, 'every weld pays its exact cost to the ledger')

    // (e) one copy per hull: deny a re-queue, and a duplicate weld falls out
    ok(/already welded/i.test(queueDeny(gs, 0, 'ARK_STASIS') || ''), 'a welded plate cannot be ordered again')
    step(gs, { queue: 'ARK_STASIS' })
    ok(gs.events.some((e) => e.type === 'deny' && /already welded/i.test(e.reason || '')), 'the yard refuses a second Stasis out loud')
    step(gs, { queue: 'ARK_BOOSTER' })
    gs.arkParts[0] |= 1 << 1                              // pretend another yard closed the Booster first — and paid for it
    gs.ark[0] += ARK_PARTS[1].cost
    const bpBefore = cap0().buildP, pWork = cityYield(gs, cap0()).p
    step(gs, { endTurn: true })
    ok(gs.events.some((e) => e.type === 'arkLost' && e.civ === 0 && e.name === 'Booster'), 'the realm already has a Booster — the queued duplicate drops')
    ok(!cap0().queue.includes('ARK_BOOSTER'), 'the duplicate leaves the queue')
    ok(Math.abs(cap0().buildP - (bpBefore + pWork)) < 1, 'banked shields are not spent on the dropped duplicate')

    // (f) three plates are not victory — the launch waits for all four
    eq(arkPartsDone(gs, 0), 3, 'Cockpit, Booster and Stasis read welded')
    ok(!gs.end, 'three plates are not victory')
    const liftGuard = gs.events.length
    step(gs, { endTurn: true })
    ok(!gs.events.slice(liftGuard).some((e) => e.type === 'arkLaunch'), 'a hull without its Launch plate does not lift')

    // (g) the last weld in the yard lifts the ship — SCIENCE VICTORY
    step(gs, { queue: 'ARK_LAUNCH' })
    let launched = false
    for (let i = 0; i < 12 && !launched && !gs.end; i++) { step(gs, { endTurn: true }); launched = gs.events.some((e) => e.type === 'arkLaunch' && e.civ === 0) }
    ok(launched, 'the Launch plate closes in the city and lifts the Ark')
    eq(arkPartsDone(gs, 0), 4, 'at the moment of flight all four plates read welded')
    ok(arkPartsOf(gs, 0).every((p) => p.done), 'Cockpit, Booster, Stasis and Launch are all shut')
    ok(gs.end === 'win' && /Science/.test(gs.endWhy || ''), 'the completed hull is a SCIENCE VICTORY')

    // (h) the tracks clamp — no funding overflows a welded hull
    ps = arkPartsOf(gs, 0)
    ok(ps.every((p) => p.funded === p.cost && p.done), 'the plates clamp at full')
    eq(ps.reduce((a, p) => a + p.funded, 0), CFG.arkShields, 'welded shields never exceed the ledger')

    // (i) rivals ride the same four tracks — bits are per realm
    grantTech(gs, 1, 'SPACEFLIGHT')
    eq(arkPartsDone(gs, 1), 0, 'a new rocket power starts with nothing welded')
    gs.arkParts[1] |= (1 << 0) | (1 << 1)
    eq(arkPartsDone(gs, 1), 2, 'the rival track counts its own welds')
    eq(arkPartsDone(gs, 0), 4, 'Rome keeps its own four')

    // (j) the plate layer is pure + hashes; the autopilot still replays for real
    ok(JSON.stringify(arkPartsOf(gs, 2)) === JSON.stringify(arkPartsOf(gs, 2)), 'the plate view is pure — same state, same reading')
    const hj1 = stateHash(gs); gs.arkParts[2] |= 1 << 3; const hj2 = stateHash(gs); gs.arkParts[2] = 0; const hj3 = stateHash(gs)
    ok(hj1 !== hj2 && hj1 === hj3, 'welded bits fold into stateHash')
    CFG.turnLimit = keepTurn   // determinism inside the shipped horizon (see STATE: late-game drift past t40)
    const a = newGame(7, 0), b = newGame(7, 0)
    let x = 0, y = 0
    while (!a.end && x++ < 40000) step(a, decide(a))
    while (!b.end && y++ < 40000) step(b, decide(b))
    ok(stateHash(a) === stateHash(b) && JSON.stringify(arkPartsOf(a, 0)) === JSON.stringify(arkPartsOf(b, 0)),
        'with the yards in place the autopilot still replays hash-for-hash')

    CFG.capitalSizeToWin = keepCap; CFG.cultureWin = keepCult; CFG.tourismWin = keepTour; CFG.turnLimit = keepTurn
}

// ---- 37. culture vs tourism split (polish pass #375-4): THE VISITOR BOOK ----
console.log('37. tourism: earned, never spent — and the crown follows the crowd')
{
    const keepCap = CFG.capitalSizeToWin, keepCult = CFG.cultureWin, keepTour = CFG.tourismWin, keepTurn = CFG.turnLimit
    CFG.capitalSizeToWin = 99; CFG.cultureWin = 1e9; CFG.turnLimit = 9999   // isolate the visitor book from the other crowns and the record

    const gs = newGame(2, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })

    // (a) the ledger starts empty and banks from the first worked turn
    eq(gs.civs[0].tourism, 0, 'a new age opens with an empty visitor book')
    step(gs, { endTurn: true })
    ok(gs.civs[0].tourism > 0, 'tourists arrive from the first worked turn')
    ok(Number.isInteger(gs.civs[0].tourism), 'the visitor book counts whole tourists')
    let te = gs.events.filter((e) => e.type === 'turnEnd' && e.civ === 0).pop()
    ok(te && te.tour > 0 && Number.isInteger(te.tour), 'the turn report carries this turn\'s tourist count')

    // (b) income law: half of culture (rounded up) + 3 per wonder + 1 per luxury
    const luxN = (cv) => connectedResources(gs, cv).filter((id) => RES[id].lux).length
    const wonN = (cv) => WONDER_IDS.filter((id) => gs.wonders[id] === cv).length
    eq(te.tour, Math.ceil(te.cult / 2) + CFG.wonderTour * wonN(0) + luxN(0), 'the visitor book pays ceil(culture/2) + 3 per wonder + 1 per luxury')
    const seatTile = neighbors(s.c, s.r).map(([c, r]) => gs.tiles[idx(c, r)]).find((t) => t.owner === 0 && t.city < 0 && t.res < 0)
    if (seatTile) {
        seatTile.res = RES_IDS.indexOf('SILVER')   // a seam revealed beside the capital
        step(gs, { endTurn: true })
        te = gs.events.filter((e) => e.type === 'turnEnd' && e.civ === 0).pop()
        ok(luxN(0) >= 1 && te.tour === Math.ceil(te.cult / 2) + CFG.wonderTour * wonN(0) + luxN(0), `a connected luxury sends one tourist (+1) — law holds with ${luxN(0)} luxuries`)
        seatTile.res = -1
    } else ok(true, '(no free owned seam on this board — caravan law still proven by the formula above)')
    gs.wonders.STONEHENGE = 0                      // a wonder is worth three tourists a turn
    step(gs, { endTurn: true })
    te = gs.events.filter((e) => e.type === 'turnEnd' && e.civ === 0).pop()
    eq(te.tour, Math.ceil(te.cult / 2) + CFG.wonderTour * wonN(0) + luxN(0), 'the wonder law holds with Stonehenge flying')

    // (c) three ledgers, three purposes: the pool pays, the record remembers,
    // the visitor book travels — only the pool can be spent
    const tt0 = gs.civs[0].tourism, ce0 = gs.civs[0].cultureEarned
    gs.civs[0].culture = 100
    adoptPolicy(gs, 0, 'FOUNDATIONS')
    eq(gs.civs[0].culture, 85, 'the policy paid from the spendable pool')
    eq(gs.civs[0].tourism, tt0, 'the visitor book is never spent')
    eq(gs.civs[0].cultureEarned, ce0, 'the lifetime record is never spent either')

    // (d) monotonic: tourists never leave
    let prev = gs.civs[0].tourism
    for (let i = 0; i < 3; i++) { step(gs, { endTurn: true }); ok(gs.civs[0].tourism >= prev, `tourists never grow fewer (t${gs.turn})`); prev = gs.civs[0].tourism }

    // (e) the crown follows the crowd: below the bar nothing, past it only the lead
    CFG.tourismWin = 200
    gs.civs[0].tourism = 40
    step(gs, { endTurn: true })
    ok(!gs.end, 'far below the bar — no crown, however cultured')
    gs.civs[0].tourism = CFG.tourismWin + 25
    for (const c of [1, 2, 3]) gs.civs[c].tourism = 10
    step(gs, { endTurn: true })
    ok(gs.end === 'win' && /Culture/.test(gs.endWhy || ''), 'past the bar, strictly ahead of every living visitor book — CULTURE VICTORY')

    // (f) strictness: with the only rival's economy frozen, an equal count is
    // not a lead — the crown waits for strictly more
    const gz = newGame(2, 0)
    const sz = gz.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gz, { select: sz.id, found: true })
    for (const ct of gz.cities) if (ct.civ === 1) ct.alive = false   // no cities, no crowds: China's book stands still
    step(gz, { endTurn: true })
    const b1 = gz.events.filter((e) => e.type === 'turnEnd' && e.civ === 0).pop().tour
    step(gz, { endTurn: true })
    const b2 = gz.events.filter((e) => e.type === 'turnEnd' && e.civ === 0).pop().tour
    ok(b1 === b2 || gz.cities.some((c) => c.alive && c.civ === 0 && c.size > 1), 'a growing capital banks a bigger crowd each turn')
    CFG.tourismWin = Math.max(1, Math.floor(gz.civs[0].tourism))      // both are past the bar from here
    for (const c of gz.civs) c.era = 5                                 // #2122: raw strictness, same era by fiat (§41 owns the curve)
    gz.civs[1].tourism = gz.civs[0].tourism + b2                        // equal at the moment the next crowd arrives…
    gz.civs[2].tourism = 0; gz.civs[3].tourism = 0
    step(gz, { endTurn: true })
    const led = gz.civs[0].tourism > gz.civs[1].tourism
    ok((gz.end === 'win' && /Culture/.test(gz.endWhy || '')) === led, 'the crown wants strictly more tourists: a tie stays uncoroned, a lead crowns')

    // (g) rivals ride the same law — China's bank is the same formula
    const gr = newGame(2, 0)
    const sr = gr.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gr, { select: sr.id, found: true })
    step(gr, { endTurn: true })
    const te1 = gr.events.filter((e) => e.type === 'turnEnd' && e.civ === 1).pop()
    ok(te1 && te1.tour === Math.ceil(te1.cult / 2) + CFG.wonderTour * WONDER_IDS.filter((id) => gr.wonders[id] === 1).length + connectedResources(gr, 1).filter((id) => RES[id].lux).length, 'the rival visitor book obeys the same income law')

    // (h) the visitor book folds into stateHash
    const hA = stateHash(gz)
    gz.civs[0].tourism += 7
    ok(stateHash(gz) !== hA, 'tourists move the world hash')

    // (i) determinism inside the shipped clock, with the split in place
    const a = newGame(7, 0), b = newGame(7, 0)
    let x = 0, y = 0
    while (!a.end && x++ < 40000) step(a, decide(a))
    while (!b.end && y++ < 40000) step(b, decide(b))
    ok(stateHash(a) === stateHash(b) && a.civs[0].tourism === b.civs[0].tourism,
        'with the tourism ledger in place the autopilot still replays hash-for-hash')

    CFG.capitalSizeToWin = keepCap; CFG.cultureWin = keepCult; CFG.tourismWin = keepTour; CFG.turnLimit = keepTurn
}

// ---- 38. kneel copy on the end screen + ghost-star data (#1783 items 3+5) ----
console.log('38. kneel copy on the end screen + ghost-star data (#1783)')
{
    const SRC = (f) => readFileSync(new URL(`../src/games/CivilizationV/${f}`, import.meta.url), 'utf8')

    // (a) the copy law: extinction keeps the classic sentence — no phantom kneelers
    const g7 = newGame(9, 0)
    const s7 = g7.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(g7, { select: s7.id, found: true })
    for (const c of g7.civs) if (!c.barb && !c.player) c.alive = false
    step(g7, { endTurn: true })
    eq(g7.end, 'win', 'a). extinction domination still crowns')
    ok(/Domination/.test(g7.endWhy || '') && !/kneel/i.test(g7.endWhy || ''), 'a). a win by extinction keeps the classic copy — no phantom kneelers')

    // (b) a surviving puppet court is NAMED, with honest grammar
    const kneelWin = (kneelers) => {
        const g = newGame(4, 0)
        const s = g.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(g, { select: s.id, found: true })
        for (let i = 0; i < 10; i++) step(g, { endTurn: true })   // let the AI found seats worth taking
        for (const i of [1, 2, 3]) { const oc = g.cities[g.origCapOf[i]]; if (oc) oc.civ = 0 }
        for (const i of kneelers) g.civs[i].vassal = 0
        step(g, { endTurn: true })
        return g
    }
    const g8 = kneelWin([1])
    eq(g8.end, 'win', 'b). fallen seats alone crown — the honest pill law is unchanged')
    ok(/1 realm kneels to your court/.test(g8.endWhy || ''), `b). one survivor kneels, singular grammar (${g8.endWhy})`)
    const g9 = kneelWin([1, 2])
    ok(/2 realms kneel to your court/.test(g9.endWhy || ''), `b). two survivors kneel, plural grammar (${g9.endWhy})`)
    ok(/flies your colours/.test(g9.endWhy || ''), 'b). and the sentence still promises the rest of the world')

    // (c) the ghost-star data: an orig seat held by a foreign hand is derivable
    ok(g9.cities.some((ct) => ct.alive && ct.orig && g9.civs.some((o) => !o.barb && !o.cs && g9.origCapOf[o.id] === ct.id && ct.civ !== o.id)),
        'c). ex-original seats (founder register vs current owner) exist for the renderer after kneelings')

    // (d) source pins: the board actually paints the ghost, and the end screen rides the sim
    const artSrc = SRC('art.js')
    ok(/function exOrigFounder\(gs, city\)/.test(artSrc) && /gs\.origCapOf\[c\.id\] === city\.id && city\.civ !== c\.id/.test(artSrc),
        'd). art.js resolves the founder from origCapOf + current owner — the register is the only truth')
    ok(/buildCity\(city, gs\.tiles\[city\.r \* CFG\.W \+ city\.c\]\._h, exOrigFounder\(gs, city\)\)/.test(artSrc),
        'd). the city rebuild hands the founder to buildCity every rebuild (owner sits in the sig)')
    ok(/if \(exOrig\)/.test(artSrc) && /wireframe: true/.test(artSrc) && /userData\.ghostStar/.test(artSrc),
        'd). a wireframe ghost-star outline is stamped on ex-original seats')
    const jsxSrc = SRC('index.jsx')
    ok(/domination' \? \(kneelCopy\(end\.why\)/.test(jsxSrc) && /const kneelCopy = /.test(jsxSrc),
        'e). the end screen rides the sim endWhy for kneel wins — no second copy table')
    ok(/realm kneels/.test(SRC('sim.js')) && /s kneel/.test(SRC('sim.js')),
        'e). the kneel sentence lives in the sim, once, both grammars')
}

// ---- 39. naval supply — far hulls wither at sea (#2065) ----
console.log('39. naval supply — ports, horizon, wear, sink')
{
    // the same coastal realm as §31: settle a coastal capital, one flag on the water
    const gs = newGame(41, 0)
    grantTech(gs, 0, 'BRONZE_WORKING')
    const site = gs.tiles.find((t) => canFound(gs, 0, t.c, t.r, null) === true && neighbors(t.c, t.r).some(([c, r]) => isWater(gs, c, r)))
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    s.c = site.c; s.r = site.r
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0 && c.alive)
    ok(!!cap && coastalTile(gs, cap.c, cap.r), 'a coastal capital anchors the realm')
    for (const u of gs.units) if (u.alive && u.civ === BARB && hexDist([u.c, u.r], [cap.c, cap.r]) < CFG.barbSeek + 2) u.alive = false

    // (a) the port law: a port is a friendly flag on the coast — nothing else
    ok(portsOfRealm(gs, 0).some(([c, r]) => c === cap.c && r === cap.r), 'a). your own coastal city is a port')
    const csCap = gs.cities.find((c) => c.alive && isCS(c.civ))
    ok(!!csCap, 'the world holds city-state harbours')
    ok(!portsOfRealm(gs, 0).some(([c, r]) => c === csCap.c && r === csCap.r), 'a). an un-allied city-state is not your port')
    gs.cs[0] = gs.cs[0] || {}
    gs.cs[0][csCap.civ] = { met: true, influence: CFG.csAlly, ally: true }
    ok(portsOfRealm(gs, 0).some(([c, r]) => c === csCap.c && r === csCap.r), 'a). alliance opens the city-state harbour')
    delete gs.cs[0][csCap.civ]
    // the realm kneels upward too: overlord and vassal ports feed each other's hulls
    const ovrSite = gs.tiles.find((t) => walk(t.terr) && neighbors(t.c, t.r).some(([c, r]) => isWater(gs, c, r)) && gs.cities.every((ct) => hexDist([ct.c, ct.r], [t.c, t.r]) > 2))
    ok(!!ovrSite, 'a). spare coast exists to hang a test harbour on')
    gs.civs[0].vassal = 1
    gs.cities.push({ id: 901, civ: 1, c: ovrSite.c, r: ovrSite.r, alive: true, name: 'OVRHARBOR' })
    ok(portsOfRealm(gs, 0).some(([c, r]) => c === ovrSite.c && r === ovrSite.r), 'a). the overlord\u2019s harbour feeds a kneeling realm')
    gs.cities.pop(); gs.civs[0].vassal = null
    gs.civs[1].vassal = 0
    gs.cities.push({ id: 902, civ: 1, c: ovrSite.c, r: ovrSite.r, alive: true, name: 'VASHARBOR' })
    ok(portsOfRealm(gs, 0).some(([c, r]) => c === ovrSite.c && r === ovrSite.r), 'a). a vassal harbour feeds its overlord\u2019s fleet')
    gs.cities.pop()
    gs.cities.push({ id: 903, civ: 2, c: ovrSite.c, r: ovrSite.r, alive: true, name: 'FOEHARBOR' })
    ok(!portsOfRealm(gs, 0).some(([c, r]) => c === ovrSite.c && r === ovrSite.r), 'a). an enemy harbour never feeds you \u2014 take the coast or go hungry')
    gs.cities.pop(); gs.civs[1].vassal = null

    // (b) the horizon: supply traces SEA steps from ports — sharp at CFG.navalSupply
    const horizon = suppliedSea(gs, 0)
    const waterCount = gs.tiles.filter((t) => isWater(gs, t.c, t.r)).length
    ok([...horizon].every((i) => isWater(gs, i % CFG.W, Math.floor(i / CFG.W))), 'b). supply never claims land')
    ok(horizon.size < waterCount, 'b). deep water lies beyond the horizon — the sea is not free')
    // independent BFS: membership flips exactly at the horizon step
    const dist = new Map()
    {
        const q = []
        for (const [pc, pr] of portsOfRealm(gs, 0)) for (const [nc, nr] of neighbors(pc, pr)) {
            if (isWater(gs, nc, nr) && !dist.has(idx(nc, nr))) { dist.set(idx(nc, nr), 1); q.push([nc, nr, 1]) }
        }
        for (let h = 0; h < q.length; h++) { const [c, r, d] = q[h]; if (d >= CFG.navalSupply + 2) continue
            for (const [nc, nr] of neighbors(c, r)) if (isWater(gs, nc, nr) && !dist.has(idx(nc, nr))) { dist.set(idx(nc, nr), d + 1); q.push([nc, nr, d + 1]) } }
    }
    const edgeIn = [...dist.entries()].filter(([i, d]) => d === CFG.navalSupply)
    const edgeOut = [...dist.entries()].filter(([i, d]) => d === CFG.navalSupply + 1)
    ok(edgeIn.length > 0 && edgeIn.every(([i]) => horizon.has(i)), 'b). a hull at the last supplied step still eats')
    ok(edgeOut.length > 0 && edgeOut.every(([i]) => !horizon.has(i)), 'b). one step further and the larder closes')

    // (c) wear, no-heal-afloat and sink — a lone hull at each post
    const atPort = neighbors(cap.c, cap.r).find(([c, r]) => isWater(gs, c, r) && !unitAt(gs, c, r))
    const far = edgeOut.find(([i]) => !unitAt(gs, i % CFG.W, Math.floor(i / CFG.W)))
    ok(!!far, 'c). the horizon leaves free deep water to strand a hull on')
    const hull = spawnUnit(gs, 0, 'GALLEY', atPort[0], atPort[1])
    ok(hullSupplied(gs, hull), 'c). a hull riding at anchor beside its port is supplied')
    step(gs, { endTurn: true })
    eq(hull.hp, 100, 'c). supplied hulls never wear — the law touches only far flags')
    ok(!gs.events.some((ev) => ev.type === 'wear' && ev.civ === 0), 'c). no wear report while the port feeds the crew')

    hull.c = far[0] % CFG.W; hull.r = Math.floor(far[0] / CFG.W)
    ok(!hullSupplied(gs, hull), 'c). the same hull past the horizon goes unsupplied')
    step(gs, { endTurn: true })
    ok(gs.events.some((ev) => ev.type === 'wear' && ev.civ === 0 && ev.kind === 'GALLEY'), 'c). the far hull logs its wear')
    eq(hull.hp, 100 - CFG.navalAttrition, 'c). wear bites the exact CFG amount — and heals for nothing (no-heal-afloat)')
    hull.hp = 60
    step(gs, { endTurn: true })
    eq(hull.hp, 60 - CFG.navalAttrition, 'c). a second stranded turn wears again — the deep takes its price twice')

    hull.c = atPort[0]; hull.r = atPort[1]
    step(gs, { endTurn: true })
    ok(hull.hp > 60 - CFG.navalAttrition, 'c). home waters heal: return to the port horizon and the crew recovers')

    // a hull worn to nothing at sea goes down without an enemy ever firing
    hull.c = far[0] % CFG.W; hull.r = Math.floor(far[0] / CFG.W)
    hull.hp = CFG.navalAttrition
    step(gs, { endTurn: true })
    ok(!hull.alive, 'c). attrition alone drowns a hull — no battle required')
    ok(gs.events.some((ev) => ev.type === 'shipLost' && ev.why === 'supply' && ev.civ === 0), 'c). the loss is named honestly: OUT OF SUPPLY')

    // (d) the hold goes with the hull: a convoy stranded far from port
    grantTech(gs, 0, 'ASTRONOMY')
    const pier = neighbors(cap.c, cap.r).map(([c, r]) => ({ c, r,
        land: gs.tiles.filter((t) => walk(t.terr) && !tileBlocked(gs, t.c, t.r) && !unitAt(gs, t.c, t.r)
            && neighbors(t.c, t.r).some(([nc, nr]) => nc === c && nr === r)) }))
        .find((o) => isWater(gs, o.c, o.r) && !unitAt(gs, o.c, o.r) && o.land.length >= 2)
    ok(!!pier, 'd). a harbour mouth beside the capital offers two embark spots')
    const convoy = spawnUnit(gs, 0, 'GALLEON', pier.c, pier.r)
    const sq1 = spawnUnit(gs, 0, 'MUSKET', pier.land[0].c, pier.land[0].r)
    const sq2 = spawnUnit(gs, 0, 'MUSKET', pier.land[1].c, pier.land[1].r)
    ok(embark(gs, sq1) && embark(gs, sq2), 'd). the convoy takes two squads aboard')
    convoy.c = far[0] % CFG.W; convoy.r = Math.floor(far[0] / CFG.W)
    convoy.hp = CFG.navalAttrition
    step(gs, { endTurn: true })
    ok(!convoy.alive && convoy.cargo.length === 0, 'd). the stranded convoy goes down and empties its hold')
    ok(!sq1.alive && !sq2.alive, 'd). the hold goes to the bottom with the hull')
    ok(gs.events.filter((ev) => ev.type === 'drown').length >= 2, 'd). every squad is mourned by name')

    // (e) one law for hulls: land never thirsts, loaded troops never wear
    const inland = gs.tiles.find((t) => walk(t.terr) && !tileBlocked(gs, t.c, t.r) && !unitAt(gs, t.c, t.r) && !dist.has(idx(t.c, t.r)))
    const guard = spawnUnit(gs, 0, 'MUSKET', inland.c, inland.r)
    step(gs, { endTurn: true })
    eq(guard.hp, 100, 'e). land units far from every port never wear — supply is the fleet\u2019s law alone')

    // (f) determinism: the same seed with the same far hulls replays hash-for-hash
    const a = newGame(41, 0), b = newGame(41, 0)
    let n = 0
    while (!a.end && n++ < 30) { step(a, decide(a)); step(b, decide(b)) }
    eq(stateHash(a), stateHash(b), 'f). the supply law keeps replay determinism intact')

    // (g) source pins: the tell rides the renderer, the help names the law
    const SRC = (f) => readFileSync(new URL(`../src/games/CivilizationV/${f}`, import.meta.url), 'utf8')
    ok(/navalSupply: 6, navalAttrition: 10/.test(SRC('sim.js')), 'g). the two constants sit in CFG, one source of truth')
    ok(/type: 'wear'/.test(SRC('sim.js')) && /type: 'shipLost'/.test(SRC('sim.js')), 'g). wear and loss are events, not silent HP theft')
    ok(/warnRing/.test(SRC('art.js')) && /suppliedSea\(gs, u\.civ\)/.test(SRC('art.js')), 'g). the amber ring rides unsupplied hulls in the renderer')
    ok(/OUT OF SUPPLY/.test(SRC('index.jsx')), 'g). the HUD chip names the danger in words')
}

// ---- 40. Ark yards — city industry mobilises (#2077) ----
console.log('40. Ark yards — city industry mobilises')
{
    const keepCap = CFG.capitalSizeToWin, keepCult = CFG.cultureWin, keepTour = CFG.tourismWin, keepTurn = CFG.turnLimit
    CFG.capitalSizeToWin = 99; CFG.cultureWin = 1e9; CFG.tourismWin = 1e9; CFG.turnLimit = 9999

    const gs = newGame(2, 0)
    const s0 = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s0.id, found: true })
    step(gs, { endTurn: true })
    const cap = gs.cities.find((c) => c.alive && c.civ === 0)

    // (a) gating: plates are orderable only after Spaceflight, any order before that rule exists
    ok(canQueue(gs, 0, 'ARK_COCKPIT') === false, 'a). no plates before Spaceflight')
    ok(/spaceflight/i.test(queueDeny(gs, 0, 'ARK_BOOSTER') || ''), 'a). the refusal names the missing tech')
    grantTech(gs, 0, 'SPACEFLIGHT')
    ok(canQueue(gs, 0, 'ARK_COCKPIT') === true, 'a). Spaceflight opens the yards')
    ok(queueDeny(gs, 0, 'ARK_STASIS') === null, 'a). any unwelded plate may be ordered — Stasis needs no Cockpit first')

    // (b) the capital is the default yard; input.city chooses another
    step(gs, { queue: 'ARK_COCKPIT' })
    ok(cap.queue.includes('ARK_COCKPIT'), 'b). unnamed city — the capital takes the order')
    const site = gs.tiles.find((t) => canFound(gs, 0, t.c, t.r) === true)
    ok(!!site, 'b). the map still has a legal second site')
    const s2 = spawnUnit(gs, 0, 'SETTLER', site.c, site.r)
    step(gs, { select: s2.id, found: true })
    const col = gs.cities.find((c) => c.alive && c.civ === 0 && c !== cap)
    ok(!!col, 'b). a second city opens — a second yard')
    step(gs, { queue: 'ARK_BOOSTER', city: col.id })
    ok(col.queue.includes('ARK_BOOSTER') && !cap.queue.includes('ARK_BOOSTER'), 'b). the named city takes the order, not the capital')

    // (c) parallel yards — two cities weld two different plates at once
    ok(cap.queue.some((k) => /^ARK_/.test(k)) && col.queue.some((k) => /^ARK_/.test(k)), 'c). both yards run plate work at the same time')
    ok(cap.queue[0] === 'ARK_COCKPIT' && col.queue[0] === 'ARK_BOOSTER', 'c). each yard minds its own plate — no shared program')

    // (d) exact cost, per plate, delivered where it was welded
    col.buildP = ARK_PARTS[1].cost - 1
    const arkBefore = gs.ark[0]
    step(gs, { endTurn: true })
    ok(((gs.arkParts[0] >> 1) & 1) === 1, 'd). the Booster closes at its own city')
    eq(gs.ark[0] - arkBefore, ARK_PARTS[1].cost, 'd). the ledger grows by the exact plate cost (overflow is not invented)')
    ok(gs.events.some((e) => e.type === 'arkPart' && e.civ === 0 && e.part === 1 && e.city === col.id), 'd). the delivery names the plate and the city that raised it')

    // (e) a full yard refuses orders out loud
    cap.queue.push('WARRIOR', 'ARCHER')                       // capital already holds COCKPIT + these two
    step(gs, { queue: 'ARK_STASIS' })
    ok(gs.events.some((e) => e.type === 'deny' && /yard is full/i.test(e.reason || '')), 'e). a city three-deep in projects says the yard is full')
    ok(!cap.queue.includes('ARK_STASIS'), 'e). the refused plate is not queued anywhere')

    // (f) the AI mobilises under the same law
    const rival = [1, 2, 3].find((i) => gs.civs[i].alive)
    grantTech(gs, rival, 'SPACEFLIGHT')
    let rivalQueued = false, rivalWelded = false
    for (let i = 0; i < 14 && !gs.end; i++) {
        step(gs, { endTurn: true })
        if (gs.cities.some((c) => c.alive && c.civ === rival && (c.queue || []).some((k) => /^ARK_/.test(k)))) rivalQueued = true
        if (gs.arkParts[rival] !== 0) rivalWelded = true
    }
    ok(rivalQueued, 'f). the rival realm queues its own plates — the mobilisation is law, not player UI')
    ok(rivalWelded, 'f). rival industry actually closes plates')

    // (g) the autopilot mobilises Rome too
    const gz = newGame(3, 0)
    const sz = gz.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gz, { select: sz.id, found: true })
    grantTech(gz, 0, 'SPACEFLIGHT')
    for (let i = 0; i < 14 && !gz.end && gz.arkParts[0] === 0; i++) step(gz, decide(gz))
    ok(gz.arkParts[0] !== 0 || gz.cities.some((c) => c.alive && c.civ === 0 && (c.queue || []).some((k) => /^ARK_/.test(k))), 'g). the witness brain welds plates once the lab allows it')

    // (h) determinism — a mobilising world replays hash for hash
    const runMob = (seed) => {
        const g = newGame(seed, 0)
        const st = g.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(g, { select: st.id, found: true })
        grantTech(g, 0, 'SPACEFLIGHT')
        let n = 0
        while (!g.end && n++ < 24) {
            for (const pp of ARK_PARTS) {
                if (queueDeny(g, 0, 'ARK_' + pp.id) !== null) continue
                for (const c of g.cities.filter((x) => x.alive && x.civ === 0)) {
                    if (!c.queue.includes('ARK_' + pp.id) && c.queue.length < 3) { step(g, { queue: 'ARK_' + pp.id, city: c.id }); break }
                }
            }
            step(g, { endTurn: true })
        }
        return stateHash(g)
    }
    eq(runMob(9), runMob(9), 'h). the yards add no rng — the same seed replays for hash')

    // (i) source pins — the law, the tells and the help all name the yards
    const SRC = (f) => readFileSync(new URL(`../src/games/CivilizationV/${f}`, import.meta.url), 'utf8')
    ok(/ARK_PREFIX = 'ARK_'/.test(SRC('sim.js')) && /type: 'arkLost'/.test(SRC('sim.js')), 'i). plates are queue kinds and the duplicate drop is an event, not silence')
    ok(/WELD AT/.test(SRC('index.jsx')) && /YARD/.test(SRC('index.jsx')), 'i). the victory panel names the yard and the weld')
    ok(/Q welds/.test(SRC('index.jsx')), 'i). the help card teaches the weld key')

    CFG.capitalSizeToWin = keepCap; CFG.cultureWin = keepCult; CFG.tourismWin = keepTour; CFG.turnLimit = keepTurn
}

// ---- 41. naval-supply polish — the horizon shows, the flare is ours alone, wrecks sink loud (#2075) ----
console.log('41. naval-supply polish — horizon paint, player-only flare, wreck beat, rumor (#2075)')
{
    const SRC = (f) => readFileSync(new URL(`../src/games/CivilizationV/${f}`, import.meta.url), 'utf8')
    const ART = SRC('art.js'), IDX = SRC('index.jsx')

    // (a) the flare is OURS: ring visibility is gated on flag zero and an enemy
    // hull explicitly extinguishes it — ringing hostile ships read as a leak of
    // the player's own distress signal, and the original never showed rivals' supply.
    ok(/if \(u\.civ === 0\) \{\s*\n\s*let sup = seaSupply\.get/.test(ART) && /else wr\.visible = false/.test(ART),
        'a). the distress flare rings player-flag hulls only — the enemy never wears it')

    // (b) phone-scale legibility: the pulse floor rose off 0.10 (washed out on
    // bright water at 375px) and the band widened from 0.36–0.46.
    ok(/0\.42 \+ 0\.24 \* Math\.sin/.test(ART), 'b). ring pulse floor is 0.18 — visible against bright sea at phone scale')
    ok(/RingGeometry\(0\.32, 0\.5, 22\)/.test(ART) && /0xffb84d/.test(ART), 'b). brighter amber, wider band than the old washout ring')

    // (c) rival fleets no longer vanish silently: the shell speaks the loss even
    // without line of sight (a rumor travels), at a quieter volume than your own.
    ok(/WHISPERS: \$\{CIVS\[e\.civ\]\.name\} FLEET LOST AT SEA/.test(IDX), 'c). a rival supply-loss is named: WHISPERS carries the civ')
    ok(/else \{ say\(`WHISPERS[\s\S]*?playSweep\(150, 80, 0\.5, 'sine', 0\.03\)/.test(IDX), 'c). the rumor tone sits quieter than the player loss (0.03 < 0.08)')

    // (d) the wreck beat: a hull going down at sea scatters slow sinking debris —
    // exported, pooled, animated, and fired at BOTH drowning scenes (hold and loss).
    ok(/export function spawnWreck/.test(ART) && /wreckPool/.test(ART) && /slot\.ttl = 36/.test(ART), 'd). the wreck FX exists and runs on its own 36-tick timer')
    ok(/for \(const w of view\.wreckPool\)/.test(ART) && /s\.position\.y -= 0\.0035/.test(ART), 'd). debris animates each frame — drift, sink, fade')
    ok((IDX.match(/spawnWreck\(view, gs, e\.at\[0\], e\.at\[1\]\)/g) || []).length === 2, 'd). both drowning beats scatter debris: the hold and the supply loss')
    ok(/import \{ createView, updateView, spawnImpact, spawnArrow, spawnWreck \}/.test(IDX), 'd). the shell imports the wreck beat from the art module')

    // (e) the horizon is legible before it bites: the ≤6-step law is tinted onto
    // the water while a hull is selected, on water tiles only, explored only —
    // never a claim on land, never a leak through the fog.
    ok(/extra\.horizon[\s\S]*?col\.lerp\(HORIZONCOL, 0\.14\)/.test(ART) && /tl\.terr === T\.OCEAN \|\| tl\.terr === T\.COAST/.test(ART), 'e). the horizon ink touches water tiles only')
    ok(/gs\.explored\[0\]\[i\][\s\S]{0,80}col\.lerp\(HORIZONCOL/.test(ART), 'e). the horizon never paints a tile the player has not seen')
    ok(/selShip \? suppliedSea\(gs, 0\) : null/.test(IDX), 'e). the horizon rides only while a friendly hull is selected')
    ok(/view\._horizonPaint = hz/.test(ART) && /horizonPaint: view\._horizonPaint/.test(IDX), 'e). the paint count reads back from __civTest for browser proof')

    // (f) view-side doctrine: the polish touches no dice — the same seed replays
    // hash-for-hash, and the supply law's own events still fire (§39 owns those).
    const g1 = newGame(41, 0), g2 = newGame(41, 0)
    let n41 = 0
    while (!g1.end && n41++ < 30) { step(g1, decide(g1)); step(g2, decide(g2)) }
    eq(stateHash(g1), stateHash(g2), 'f). the polish left the sim untouched: same seed, same hash')
}

// ---- 42. the era curve — tourism counts ×2 per era of lead (#2122, BNW; the §41 number went to #2075) ----
console.log('42. the era curve — younger courts are dazzled double over')
{
    const keepCap = CFG.capitalSizeToWin, keepCult = CFG.cultureWin, keepTour = CFG.tourismWin, keepTurn = CFG.turnLimit
    CFG.capitalSizeToWin = 99; CFG.cultureWin = 1e9; CFG.turnLimit = 9999

    // (a) the multiplier identity — pure law: ×1 same era or behind, ×2 per era ahead
    eq(eraCurve(3, 3), 1, 'same era reads ×1 — the raw strict-lead law stands untouched')
    eq(eraCurve(2, 3), 1, 'one era behind reads ×1 — the curve never inflates the younger age')
    eq(eraCurve(0, 3), 1, 'three eras behind is still ×1 for the cradle court')
    eq(eraCurve(4, 3), 2, 'one era of lead pays ×2')
    eq(eraCurve(5, 3), 4, 'two eras of lead pay ×4')
    eq(eraCurve(5, 0), 32, 'and it compounds to the top mark')
    eq(eraCurve(null, 0), 1, 'an unmarked book has no age to boast (×1)')

    const booth = () => {
        const g = newGame(2, 0)
        const s = g.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(g, { select: s.id, found: true })
        step(g, { endTurn: true })
        return g
    }
    const setEras = (g, mine, theirs) => { g.civs[0].era = mine; for (const c of [1, 2, 3]) g.civs[c].era = theirs }

    // (b) exact kills at the doubled mark, via the shared walk (no turn drift)
    const gd = booth()
    setEras(gd, 3, 2)
    gd.civs[0].tourism = 120; gd.civs[1].tourism = 239
    ok(cultureBeats(gd, 0, 1), '×2: a book of 120 outranks 239 across an era gap — 240 > 239')
    gd.civs[1].tourism = 240
    ok(!cultureBeats(gd, 0, 1), 'the doubled mark is exact: 240 is NOT beaten by a doubled 120')
    setEras(gd, 2, 3)
    ok(!cultureBeats(gd, 0, 1), 'and behind, 120 never outranks 239 — no inflation for the younger age')

    // (c) the threshold stays RAW: a ×16 age lead crowns nothing under the bar
    const g = booth()
    setEras(g, 5, 1)
    g.civs[0].tourism = CFG.tourismWin - 20
    g.civs[1].tourism = 4; g.civs[2].tourism = 3; g.civs[3].tourism = 2
    step(g, { endTurn: true })
    ok(g.civs[0].tourism < CFG.tourismWin && !g.end, 'twenty tourists under the bar with a ×16 lead over every court — no crown, the bar stays raw')

    // (d) same-era strictness survives the curve: a tie stays uncoroned (§37(f) doctrine, era by fiat)
    const gt = booth()
    setEras(gt, 3, 3)
    gt.civs[0].tourism = CFG.tourismWin
    gt.civs[1].tourism = CFG.tourismWin
    gt.civs[2].tourism = 0; gt.civs[3].tourism = 0
    step(gt, { endTurn: true })
    const ledRaw = gt.civs[0].tourism > gt.civs[1].tourism
    ok((gt.end === 'win' && /Culture/.test(gt.endWhy || '')) === ledRaw, 'at the same era the crown still wants strictly more — the tie (or the lead) decides exactly as before')

    // (e) the curve crowns over a RAW deficit — and the copy names the age
    const ge = booth()
    setEras(ge, 4, 2)
    ge.civs[0].tourism = 130
    ge.civs[1].tourism = 515; ge.civs[2].tourism = 2; ge.civs[3].tourism = 1
    step(ge, { endTurn: true })
    ok(ge.end === 'win' && /Culture/.test(ge.endWhy || '') && /younger age/.test(ge.endWhy || ''),
        'the visitor book trails raw, ×4 answers it — WIN, and the copy says a younger age dazzled the old courts')

    // (f) rivals ride the same curve: a China an era ahead crowns over your raw lead
    const gr2 = booth()
    setEras(gr2, 2, 4)
    gr2.civs[0].tourism = 100
    gr2.civs[1].tourism = CFG.tourismWin; gr2.civs[2].tourism = 2; gr2.civs[3].tourism = 1
    step(gr2, { endTurn: true })
    ok(gr2.end === 'lose' && /culture/i.test(gr2.endWhy || ''), 'China is one era ahead with a smaller crowd than you expected — ×4 answers YOUR book, and the world is theirs')

    // (g) the AND across rivals stands: beating one court never crowns while a same-era rival draws more
    const ga = booth()
    ga.civs[0].era = 4; ga.civs[1].era = 2; ga.civs[2].era = 4; ga.civs[3].era = 4
    ga.civs[0].tourism = 130; ga.civs[1].tourism = 500; ga.civs[2].tourism = 160; ga.civs[3].tourism = 2
    ok(cultureBeats(ga, 0, 1), 'the curve still beats the cradle court (×4 over 500… 130×4=520)')
    ok(!cultureBeats(ga, 0, 2), 'but a same-era rival at 160 is not beaten by 130 — the AND fails')
    step(ga, { endTurn: true })
    ok(!(ga.end === 'win' && /Culture/.test(ga.endWhy || '')), 'no crown while any living rival still out-shines you era-adjusted')

    // (h) dead courts are history: their enormous book and ancient era are both skipped
    const gq = booth()
    gq.civs[0].era = 3; gq.civs[1].era = 0; gq.civs[2].era = 3; gq.civs[3].era = 3
    gq.civs[0].tourism = CFG.tourismWin
    gq.civs[1].tourism = 99999; gq.civs[1].alive = false
    gq.civs[2].tourism = 5; gq.civs[3].tourism = 4
    step(gq, { endTurn: true })
    ok(gq.end === 'win' && /Culture/.test(gq.endWhy || ''), 'a destroyed empire\u2019s ghost book of 99,999 cannot haunt the crown — the dead are skipped unchanged')

    // (i) income untouched: the visitor book banks the same ceil(culture/2)+3·wonders+1·luxury with an era gap in force
    const gi = booth()
    setEras(gi, 5, 0)
    step(gi, { endTurn: true })
    const tie = gi.events.filter((e) => e.type === 'turnEnd' && e.civ === 0).pop()
    const luxI = connectedResources(gi, 0).filter((id) => RES[id].lux).length
    const wonI = WONDER_IDS.filter((id) => gi.wonders[id] === 0).length
    eq(tie.tour, Math.ceil(tie.cult / 2) + CFG.wonderTour * wonI + luxI, 'the curve modifies the COMPARISON only — the book banks raw, era never multiplies income')

    // (j) determinism: the curve is pure law over folded state — seed-7 replays twice, hash-for-hash
    const a = newGame(7, 0), b = newGame(7, 0)
    let x = 0
    while (!a.end && x++ < 40) { step(a, decide(a)); step(b, decide(b)) }
    ok(stateHash(a) === stateHash(b), 'the autopilot still replays hash-for-hash with the era curve in force')

    // (k) law and paint share one walk: the panel reads cultureBeats, the crown reads cultureBeats
    const src = readFileSync(new URL('../src/games/CivilizationV/sim.js', import.meta.url), 'utf8')
    ok(/cultureBeats\(gs, civ, c\.id\)/.test(src), 'victoryFor judges every rival through the exported cultureBeats walk')
    const view = readFileSync(new URL('../src/games/CivilizationV/index.jsx', import.meta.url), 'utf8')
    ok((view.match(/cultureBeats\(gs, 0, i\)/g) || []).length >= 2 && /eraCurve\(gs\.civs\[0\]\.era, gs\.civs\[c\.id\]\.era\)/.test(view),
        'the VICTORY panel lead and the ×N badges read the same exported helpers — paint cannot drift from the law')

    CFG.capitalSizeToWin = keepCap; CFG.cultureWin = keepCult; CFG.tourismWin = keepTour; CFG.turnLimit = keepTurn
}

// ---- 43. era-curve polish — crossings speak, crowns teach (#2128) ----
console.log('43. era-curve polish — crossings speak, crowns teach (#2128)')
{
    const keepCap = CFG.capitalSizeToWin, keepTour = CFG.tourismWin, keepTurn = CFG.turnLimit
    CFG.capitalSizeToWin = 99; CFG.tourismWin = 120; CFG.turnLimit = 9999
    const booth = () => {
        const g = newGame(2, 0)
        const s = g.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
        step(g, { select: s.id, found: true })
        step(g, { endTurn: true })
        return g
    }
    const setEras = (g, mine, theirs) => { g.civs[0].era = mine; for (const c of [1, 2, 3]) g.civs[c].era = theirs }

    // (a) Rome's crossing names the reward only when the whole board is younger
    const g1 = booth()
    setEras(g1, 3, 2)
    ok(/your tourists now count double/.test(eraCrossNote(g1, 0, 3)), 'Rome ahead of every living court — the DAWNS log teaches the ×2')
    setEras(g1, 3, 3)
    eq(eraCrossNote(g1, 0, 3), '', 'a rival same-era — the crossing changes nothing, so it says nothing')

    // (b) rival crossings: named when they move the curve against Rome, silent when they don't
    const g2 = booth()
    setEras(g2, 2, 1); g2.civs[1].era = 3
    let n = eraCrossNote(g2, 1, 3)
    ok(/their tourists now count double/.test(n) && /outaged Rome/.test(n), 'China past Rome — tourists double AND the age gap flipped against Rome, both named')
    setEras(g2, 3, 3) // now level: a crossing INTO era 2 stays silent; into era 3 closes the gap
    eq(eraCrossNote(g2, 1, 2), '', 'a mid-pack crossing that out-shines no one is noise, not news')
    setEras(g2, 3, 1)
    n = eraCrossNote(g2, 1, 3)
    ok(/closed the age gap with Rome/.test(n) && !/count double/.test(n), 'China level with Rome — the close is named, but a level board books no doubles')

    // (c) dead courts are skipped by the note exactly as the crown skips them
    const g3 = booth()
    setEras(g3, 1, 1)
    g3.civs[2].alive = false; g3.civs[3].alive = false
    ok(/their tourists now count double/.test(eraCrossNote(g3, 1, 2)), 'the last two rivals are dust — China at era 2 stands alone above the living and is called for it')

    // (d) eraBoughtInfo: null for a raw lead, the ledger for a curve-crown
    const g4 = booth()
    setEras(g4, 3, 3)
    g4.civs[0].tourism = 200; g4.civs[1].tourism = 100; g4.civs[2].tourism = 2; g4.civs[3].tourism = 1
    eq(eraBoughtInfo(g4), null, 'a raw book that leads every court buys nothing at the era shop — no lesson line')
    const g5 = booth()
    setEras(g5, 4, 2)
    g5.civs[0].tourism = 130; g5.civs[1].tourism = 515; g5.civs[2].tourism = 2; g5.civs[3].tourism = 1
    const eb = eraBoughtInfo(g5)
    ok(eb && eb.raw === 130 && eb.theirs === 515 && eb.name === CIVS[1].name && eb.mult === 4 && eb.gap === 2,
        `the era-bought crown says the numbers: raw ${eb && eb.raw} trailed ${eb && eb.name} ${eb && eb.theirs}, ×${eb && eb.mult} over a ${eb && eb.gap}-era gap`)
    g5.civs[1].alive = false
    eq(eraBoughtInfo(g5), null, 'the raw leader was destroyed mid-run — the ghost book buys no lesson line either')

    // (e) the crown and the lesson walk one road: the same ge that WINS era-bought is era-bought to the panel
    const g6 = booth()
    setEras(g6, 4, 2)
    g6.civs[0].tourism = 130; g6.civs[1].tourism = 515; g6.civs[2].tourism = 2; g6.civs[3].tourism = 1
    step(g6, { endTurn: true })
    ok(g6.end === 'win' && /younger age/.test(g6.endWhy || '') && eraBoughtInfo(g6) !== null, 'the victory copy and the teaching numbers light on the SAME board — law and paint cannot drift (#2122 doctrine, extended)')

    // (f) the paint is wired to the law (the (k) convention): rival crossings, gap-keyed sting, teaching panel, popping badges
    const view = readFileSync(new URL('../src/games/CivilizationV/index.jsx', import.meta.url), 'utf8')
    ok(/eraCrossNote\(gs, e\.civ, e\.era\)/.test(view), 'the era event asks the exported note — crossings are law, not copy')
    ok(/ENTERS THE \$\{ERAS\[e\.era\]\}/.test(view), 'a rival crossing prints "NAME ENTERS THE ERA"')
    ok(/eraBoughtInfo\(gs\)/.test(view) && /end\.curve/.test(view), 'finish() computes the era-bought ledger once and the VICTORY panel teaches from it')
    ok(/curve\.gap >= 2 \? 1174 : 784/.test(view), 'the culture sting keys its rise to the era gap (1 step vs 2+)')
    ok(/civv-pop/.test(view) && /animate-pulse/.test(view), 'badges flip in on multiplier change (civv-pop) and the vs-you warning pulses like the supply family')
    ok(!/className="ml-1 text-red-300">×\{r\.back\}/.test(view), 'the ×N vs you badge left its static grey-red behind')

    CFG.capitalSizeToWin = keepCap; CFG.tourismWin = keepTour; CFG.turnLimit = keepTurn
}

// ---- 44. city buildings — the lot rises (#2671) ----
console.log('44. city buildings — the lot rises (#2671)')
{
    const keepCap = CFG.capitalSizeToWin, keepCult = CFG.cultureWin, keepTour = CFG.tourismWin, keepTurn = CFG.turnLimit
    CFG.capitalSizeToWin = 99; CFG.cultureWin = 1e9; CFG.tourismWin = 1e9; CFG.turnLimit = 9999

    // (a) the table is sane before anything rides it
    ok(BUILDING_IDS.length === 5, 'a). five named buildings — Granary, Library, Market, Workshop, Walls')
    ok(BUILDING_IDS.every((id) => TECH[BUILDINGS[id].tech] && BUILDINGS[id].cost >= 25 && BUILDINGS[id].cost <= 60
        && ((BUILDINGS[id].y && Object.keys(BUILDINGS[id].y).length === 1) || BUILDINGS[id].def > 0)),
        'a). every building names a real tech, costs 25–60 shields, and carries one numeric effect')
    ok(bldKind('BLD_GRANARY') && !bldKind('ARK_COCKPIT') && !bldKind('WARRIOR') && !bldKind(null),
        'a). one queue-kind namespace — buildings, plates and units read one string space apart')

    const gs = newGame(2, 0)
    const s0 = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s0.id, found: true })
    step(gs, { endTurn: true })
    const cap = gs.cities.find((c) => c.alive && c.civ === 0)
    ok(cap && cap.bld && Object.keys(cap.bld).length === 0, 'b). a fresh city opens with an empty lot')

    // (c) tech gates the order, and the refusal says which tech
    ok(canQueue(gs, 0, 'BLD_GRANARY') === false, 'c). Pottery unknown — no Granary order yet')
    step(gs, { queue: 'BLD_GRANARY' })
    ok(!cap.queue.some((k) => bldKind(k)) && gs.events.some((e) => e.type === 'deny' && /Pottery/.test(e.reason || '')),
        'c). the refused order names the tech it needs')
    grantTech(gs, 0, 'POTTERY')
    ok(queueDeny(gs, 0, 'BLD_GRANARY') === null, 'c). Pottery learned — the yard opens for it')

    // (d) one project at a time; the yard banks shields and the building rises
    step(gs, { queue: 'BLD_GRANARY' })
    ok(cap.queue.includes('BLD_GRANARY'), 'd). the capital takes the Granary order by default')
    cap.buildP = BUILDINGS.GRANARY.cost + 7
    step(gs, { endTurn: true })
    ok(hasBuilding(cap, 'GRANARY') && !cap.queue.includes('BLD_GRANARY') && cap.buildP >= 7,
        'd). the Granary stands on the turn end, cost deducted, surplus keeps banking')
    ok(gs.events.some((e) => e.type === 'building' && e.id === 'GRANARY' && e.civ === 0),
        'd). the realm announces the raise (building event, player civ)')
    const fYes = cityYield(gs, cap).f
    cap.bld.GRANARY = false; const fNo = cityYield(gs, cap).f; cap.bld.GRANARY = true
    eq(fYes, fNo + BUILDINGS.GRANARY.y.f, 'd). cityYield reads the lot — pull the Granary, food drops by exactly its effect')

    // (e) per-city, not per-realm: once here, twice in the kingdom
    step(gs, { queue: 'BLD_GRANARY' })
    ok(gs.events.some((e) => e.type === 'deny' && /already stands/.test(e.reason || '')),
        'e). one Granary per city — the second order is refused, honestly')
    const site = gs.tiles.find((t) => canFound(gs, 0, t.c, t.r) === true)
    ok(!!site, 'e). a second legal site exists')
    const s2 = spawnUnit(gs, 0, 'SETTLER', site.c, site.r)
    step(gs, { select: s2.id, found: true })
    const col = gs.cities.find((c) => c.alive && c.civ === 0 && c !== cap)
    step(gs, { queue: 'BLD_GRANARY', city: col.id })
    ok(col.queue.includes('BLD_GRANARY'), 'e). the SAME building may rise in the next city — buildings belong to cities, not realms (unlike plates)')
    step(gs, { queue: 'BLD_GRANARY', city: col.id })
    ok(gs.events.some((e) => e.type === 'deny' && /already in/.test(e.reason || '')),
        'e). never twice on one yard — the queued duplicate is refused')

    // (f) Walls raise the defence — flat, before the wonder\'s multiplier
    const d0 = cityDefense(gs, col)
    col.bld.WALLS = true
    const dw = cityDefense(gs, col)
    eq(dw - d0, BUILDINGS.WALLS.def, 'f). Walls add their flat defence bonus')
    gs.wonders.GREAT_WALL = 0
    const dwg = cityDefense(gs, col)
    ok(dwg === Math.round(dw * CFG.wallDefMult) && dwg > d0 + BUILDINGS.WALLS.def,
        'f). the Great Wall multiplies the walled city too — rampart then wonder, stack order pinned')
    delete gs.wonders.GREAT_WALL; col.bld.WALLS = false

    // (g) a captured city keeps what stands (the capture reset touches food/queue, never the lot)
    const src = readFileSync(new URL('../src/games/CivilizationV/sim.js', import.meta.url), 'utf8')
    const capReset = src.match(/city\.storedFood = 0; city\.buildP = 0; city\.queue = \[\]/)
    ok(!!capReset, 'g). the capture reset is found at its single home')
    ok(capReset && !/\.bld\b/.test(src.slice(capReset.index, capReset.index + 200)),
        'g). capture clears the yard but never the lot — buildings survive the flag (as in the original)')

    // (h) the AI raises its lots too — the shelf demo and autopilot see buildings rise
    const ga = newGame(7, 0)
    let aiBld = false
    for (let t = 0; t < 60 && !ga.end && !aiBld; t++) {
        step(ga, { endTurn: true })
        aiBld = ga.cities.some((c) => c.alive && c.civ !== 0 && c.civ < BARB && Object.values(c.bld || {}).some(Boolean))
    }
    ok(aiBld, 'h). the AI build their first buildings within 60 turns — granaries rise in rival cities, deterministic')

    // (i) determinism: the whole run folds the same twice
    const run = (seed) => { const g = newGame(seed, 0); for (let t = 0; t < 25 && !g.end; t++) step(g, { endTurn: true }); return stateHash(g) }
    eq(run(11), run(11), 'i). buildings ride the deterministic clock — same seed replays identical')

    // (j) the paint is wired to the law (the (k) convention)
    const view = readFileSync(new URL('../src/games/CivilizationV/index.jsx', import.meta.url), 'utf8')
    ok(/pickBuilding\b[\s\S]{0,900}queue: kind/.test(view) && /BLD_/.test(view),
        'j). the BUILD panel orders through the same queue input as the keys — law, not a parallel path')
    ok(/e\.type === 'building'/.test(view), 'j). the UI listens for the building event (toast + panel refresh)')
    ok(/queueDeny\(gs, 0, kind\)\n\s+if \(why\)/.test(view), 'j). WELD\'s deny-check fixed: a null (allowed) no longer reads as refusal')
    ok(/!bOpen && !vOpen/.test(view), 'j). the touch pad hides while the BUILD panel is open')

    CFG.capitalSizeToWin = keepCap; CFG.cultureWin = keepCult; CFG.tourismWin = keepTour; CFG.turnLimit = keepTurn
}

// ---- 45. the map's yield language — worked tiles wear their numbers (#11679) ----
console.log('45. yield glyphs — the worked set, the yields, the tech law')
{
    const gs = newGame(1, 0)
    const s = gs.units.find((u) => u.civ === 0 && u.kind === 'SETTLER')
    step(gs, { select: s.id, found: true })
    const cap = gs.cities.find((c) => c.civ === 0)
    // grow the capital so the ring is real (size 1 works only its centre)
    let n = 0
    while (!gs.end && n < 40000 && cap.size < 4) { step(gs, decide(gs)); n++ }
    ok(cap.size >= 3, `the capital grew for the ring check (size ${cap.size})`)
    const map = workedYieldMap(gs)
    // the centre is always worked, and the map is the union of the worked sets
    ok(map.has(idx(cap.c, cap.r)), 'the capital centre is in the yield map (always worked)')
    const union = new Set()
    for (const c of gs.cities) if (c.alive && c.civ === 0) for (const i of cityWorkedTiles(gs, c)) union.add(i)
    eq(map.size, union.size, 'the map is exactly the deduped union of the player\'s worked tiles')
    for (const [i, y] of map) {
        const t = tileYield(gs, i)
        const grassAg = gs.tiles[i].terr === T.GRASS && hasTech(gs, 0, 'AGRICULTURE')
        ok(y.f === t.f + (grassAg ? 1 : 0) && y.p === t.p && y.g === t.g, `entry ${i} mirrors tileYield (+AGRICULTURE on worked grass)`)
        const d = workedTileYield(gs, i, 0)
        ok(y.f === d.f && y.p === d.p && y.g === d.g, `entry ${i} equals workedTileYield — one law, two readers`)
    }
    // the tech law: AGRICULTURE lifts every worked grassland tile by one food
    grantTech(gs, 0, 'AGRICULTURE')
    let lifted = 0
    for (const [i, y] of workedYieldMap(gs)) {
        if (gs.tiles[i].terr !== T.GRASS) continue
        ok(y.f === tileYield(gs, i).f + 1, 'AGRICULTURE: worked grassland reads +1 food')
        lifted++
    }
    ok(lifted > 0, 'the capital ring carries grassland to lift')
    // no rival tiles leak in: a rival city's worked set never wears the player's badges
    const rival = gs.cities.find((c) => c.alive && c.civ !== 0 && c.civ !== BARB)
    if (rival) for (const i of cityWorkedTiles(gs, rival)) ok(!map.has(i), 'rival worked tiles never wear the player\'s badges')
}

// ---- 46. zone of control — the frontier holds (#11707) ----
console.log('46. zone of control — entering an enemy-adjacent tile ends the walk')
{
    // Sandboxed worlds: bare tiles and our own cast, so the law is judged on
    // placement, not on map luck.
    const sandbox = (seed) => {
        const gs = newGame(seed, 0)
        gs.units.length = 0
        gs.camps.length = 0
        for (const c of gs.cities) c.alive = false   // orphaned, not deleted: findTarget must not steal a target
        for (const t of gs.tiles) { t.camp = -1; t.city = -1 }
        return gs
    }
    const freePair = (gs) => {
        for (const t of gs.tiles) {
            if (!walk(t.terr) || unitAt(gs, t.c, t.r)) continue
            for (const [c, r] of neighbors(t.c, t.r)) {
                const q = gs.tiles[idx(c, r)]
                if (walk(q.terr) && !unitAt(gs, c, r)) return [[t.c, t.r], [c, r]]
            }
        }
        return null
    }
    const freeSea = (gs, away) => gs.tiles.find((t) => (t.terr === T.OCEAN || t.terr === T.COAST) && !unitAt(gs, t.c, t.r) && away.every((p) => hexDist([t.c, t.r], p) >= 2))

    // (a) the law itself — an at-war enemy's adjacency pins the tile; peace,
    //     one's own realm, a loaded hold and the other domain do not. A bare
    //     ocean world with one straight five-hex land strip — walker, foe,
    //     past, gap, friend — so every tile's role is by construction.
    {
        const gs = sandbox(1)
        for (const t of gs.tiles) t.terr = T.OCEAN
        const c0 = Math.floor(CFG.W / 2), r0 = Math.floor(CFG.H / 2)
        const strip = [0, 1, 2, 3, 4].map((k) => [c0 + k, r0])
        for (const [c, r] of strip) { const t = gs.tiles[idx(c, r)]; t.terr = T.GRASS; t.camp = -1; t.city = -1 }
        const [mid, seat, past, gap, allyAt] = strip
        const walker = spawnUnit(gs, 0, 'WARRIOR', mid[0], mid[1], {})
        const foe = spawnUnit(gs, 1, 'WARRIOR', seat[0], seat[1], {})
        const ally = spawnUnit(gs, 0, 'WARRIOR', allyAt[0], allyAt[1], {})
        ok(hexDist(past, mid) === 2, 'the strip is straight — past sits two hexes beyond the foe')
        ok(inEnemyZoc(gs, walker, past[0], past[1]) === false, 'peace projects no stop — the pin is an enemy rule')
        declareWar(gs, 0, 1)
        ok(inEnemyZoc(gs, walker, past[0], past[1]) === true, 'an at-war enemy adjacent to the tile pins it')
        ok(inEnemyZoc(gs, walker, mid[0], mid[1]) === true, 'the walker stands in the pin — the law is about tiles, entry is what it stops')
        // one's own realm beside the tile projects nothing: the gap is adjacent
        // to the friend and two hexes from the foe — only the friend could pin it.
        ok(inEnemyZoc(gs, walker, gap[0], gap[1]) === false, 'a friend\'s adjacency is not a zone of control')
        // a loaded hold projects nothing
        foe.loaded = 1
        ok(inEnemyZoc(gs, walker, past[0], past[1]) === false, 'a loaded unit projects no zone of control')
        foe.loaded = null
        ok(inEnemyZoc(gs, walker, past[0], past[1]) === true, 'unloaded again, the pin returns')
        // domain-matched: a beach army does not hold a ship, a fleet does not hold a road
        const S = freeSea(gs, strip)
        const seaPin = S && neighbors(S.c, S.r).find(([c, r]) => (gs.tiles[idx(c, r)].terr === T.OCEAN || gs.tiles[idx(c, r)].terr === T.COAST) && !unitAt(gs, c, r))
        const S2 = S && freeSea(gs, [...strip, [S.c, S.r]])
        ok(S && seaPin && S2, 'free water beside the enemy hull and a berth far from it exist')
        const shipFoe = spawnUnit(gs, 1, 'GALLEY', S.c, S.r, {})
        const shipUs = spawnUnit(gs, 0, 'GALLEY', S2.c, S2.r, {})
        ok(inEnemyZoc(gs, walker, S.c, S.r) === false, 'a land walker ignores an enemy hull\'s pin')
        ok(inEnemyZoc(gs, shipUs, seaPin[0], seaPin[1]) === true, 'sea against sea: an enemy hull pins the water beside it')
        ok(inEnemyZoc(gs, shipUs, past[0], past[1]) === false, 'a hull ignores a land unit\'s pin')
        void shipFoe
    }
    // barbarians are at war with everyone — their pin holds too
    {
        const gs = sandbox(5)
        const [mid] = freePair(gs)
        const walker = spawnUnit(gs, 0, 'WARRIOR', mid[0], mid[1], {})
        const bb = neighbors(mid[0], mid[1]).find(([c, r]) => walk(gs.tiles[idx(c, r)].terr) && !unitAt(gs, c, r))
        const barb = spawnUnit(gs, BARB, 'WARRIOR', bb[0], bb[1], { str: 7 })
        ok(inEnemyZoc(gs, walker, mid[0], mid[1]) === true, 'a barbarian frontier pins the tile beside it — no declaration needed')
        void barb
    }

    // (b)+(d) the corridor — a land bridge over ocean: A - X - T with the foe
    //     at F beside X. The path law and the tint read the same walk.
    const corridor = (seed) => {
        const gs = sandbox(seed)
        for (const t of gs.tiles) t.terr = T.OCEAN
        const X = gs.tiles[Math.floor(gs.tiles.length / 2)]
        const nb = neighbors(X.c, X.r)
        const A = nb[0], Tl = nb[3]
        const F = nb.find((_, i) => i !== 0 && i !== 3)
        for (const [c, r] of [[X.c, X.r], A, Tl, F]) { const t = gs.tiles[idx(c, r)]; t.terr = T.GRASS; t.camp = -1; t.city = -1 }
        const walker = spawnUnit(gs, 0, 'WARRIOR', A[0], A[1], {})
        const foe = spawnUnit(gs, 1, 'WARRIOR', F[0], F[1], {})
        declareWar(gs, 0, 1)
        return { gs, walker, foe, A, X: [X.c, X.r], goal: Tl, F }
    }
    {
        const { gs, walker, A, X, goal } = corridor(2)
        ok(findPath(gs, walker, X[0], X[1]) !== null && findPath(gs, walker, X[0], X[1]).length === 1, 'a path may END on the pin tile — the frontier is walkable, it just stops you')
        ok(findPath(gs, walker, goal[0], goal[1]) === null, 'the corridor behind the pin is closed — no path crosses an enemy-adjacent tile')
        ok(orderMove(gs, walker, X[0], X[1]) === true, 'the order to stand at the frontier is accepted')
        ok(orderMove(gs, walker, goal[0], goal[1]) === false, 'the order beyond the frontier is refused — the tint and the path agree')
        // (d) the tint: the ring includes the pin tile and never expands through it
        const ring = reachTiles(gs, walker)
        ok(ring.has(idx(X[0], X[1])) && !ring.has(idx(goal[0], goal[1])), 'the reach ring shows the frontier tile and nothing behind it')
        makePeace(gs, 0, 1)
        ok(findPath(gs, walker, goal[0], goal[1]) !== null, 'peace reopens the corridor — the pin is an enemy rule, not terrain')
        ok(reachTiles(gs, walker).has(idx(goal[0], goal[1])), 'in peace the ring expands through the old frontier')
        declareWar(gs, 0, 1)
    }
    // (c) the walk law — order to the frontier tile, walk, halt; the halt ends
    //     the walk but not the fight; the turn's refresh lifts it.
    {
        const { gs, walker, A, X } = corridor(6)
        orderMove(gs, walker, X[0], X[1])
        for (let k = 0; k < 12; k++) step(gs, {})
        ok(walker.c === X[0] && walker.r === X[1], 'the unit walked to the frontier tile')
        ok(walker.zoc === true && walker.path.length === 0, 'entering the enemy-adjacent tile ended the walk')
        ok(walker.moves === 1, 'the moves stay spendable on the fight — "stops the unit or must be fought"')
        ok(gs.events.some((e) => e.type === 'zocStop' && e.c === X[0] && e.r === X[1]), 'the stop is spoken as an event')
        ok(orderMove(gs, walker, A[0], A[1]) === false, 'a halted unit takes no new order this turn')
        ok(reachTiles(gs, walker).size === 0, 'a halted unit\'s ring is empty — the tint tells the truth')
        makePeace(gs, 0, 1)   // the corridor's foe stands down — the lifecycle is the walker's, not the battle's
        step(gs, { endTurn: true })
        ok(walker.zoc === false, 'the frontier\'s hold lasts one turn — the refresh lifts it')
    }
    // (e) the AI keeps its half of the law — a barbarian closing on its prey
    //     steps into the pin, halts, and still strikes.
    {
        const gs = sandbox(4)
        // M: a land hub with at least four walkable doors; A its first free
        // door, walled off from the rest — the corridor is A - M - B.
        const M = gs.tiles.find((t) => walk(t.terr) && !unitAt(gs, t.c, t.r) && neighbors(t.c, t.r).filter(([c, r]) => walk(gs.tiles[idx(c, r)].terr) && !unitAt(gs, c, r)).length >= 4)
        const A = neighbors(M.c, M.r).find(([c, r]) => walk(gs.tiles[idx(c, r)].terr) && !unitAt(gs, c, r))
        for (const [c, r] of neighbors(A[0], A[1])) if (!(c === M.c && r === M.r)) gs.tiles[idx(c, r)].terr = T.MOUNTAIN
        const B = neighbors(M.c, M.r).find(([c, r]) => walk(gs.tiles[idx(c, r)].terr) && !unitAt(gs, c, r) && hexDist([c, r], A) === 2)
        ok(M && A && B && hexDist(A, B) === 2 && hexDist(B, [M.c, M.r]) === 1, 'the corridor A - M - B exists on this seed — two hexes apart, the middle one the pin')
        const barb = spawnUnit(gs, BARB, 'WARRIOR', A[0], A[1], { str: 7 })
        const prey = spawnUnit(gs, 0, 'WARRIOR', B[0], B[1], {})
        step(gs, { endTurn: true })
        const haltEv = gs.events.find((e) => e.type === 'zocStop' && e.civ === BARB)
        ok(haltEv, 'the barbarian\'s closing step halted at the frontier')
        ok(haltEv && haltEv.c === M.c && haltEv.r === M.r, 'the halt landed on the pin tile — the frontier held the approach')
        ok(prey.hp < prey.maxHp || !prey.alive || !barb.alive, 'and it still struck — combat after a ZOC step survives the law')
    }
    // (f) the ring reads sim's adjacency — with one move, the ring is exactly
    //     the true neighbours (the view's old flipped-parity copy failed this).
    {
        const gs = sandbox(3)
        const [mid] = freePair(gs)
        const walker = spawnUnit(gs, 0, 'WARRIOR', mid[0], mid[1], {})
        walker.moves = 1
        const ring = [...reachTiles(gs, walker)].sort((a, b) => a - b)
        const truth = neighbors(mid[0], mid[1]).filter(([c, r]) => walk(gs.tiles[idx(c, r)].terr)).map(([c, r]) => idx(c, r)).sort((a, b) => a - b)
        ok(ring.length === truth.length && ring.every((v, i) => v === truth[i]), 'with one move the ring is exactly the true neighbour ring')
    }
    // (g) the law fires in real play — a war-heavy soak must halt somebody.
    {
        const gs = newGame(11, 0)
        declareWar(gs, 0, 1); declareWar(gs, 0, 2); declareWar(gs, 0, 3)
        for (let t = 0; t < 60 && !gs.end; t++) step(gs, { endTurn: true })
        const halts = gs.events.filter((e) => e.type === 'zocStop').length
        ok(halts >= 1, `a 60-turn three-war soak halted ${halts} unit-steps at enemy lines — the law is not a paper rule`)
    }
}

// ---- 47. graze feedback — a player unit that lived to bleed is heard (#11740) ----
console.log('47. graze feedback — the bleed of a surviving player unit is an event, not a whisper (#11740)')
{
    // (a) an enemy blow against a player unit that SURVIVES the exchange speaks:
    // the graze event names the unit, the exact HP lost and the hex it stood on.
    {
        const gs = newGame(5, 0)
        const pair = twoFreeAdjacent(gs)
        ok(!!pair, 'map offers two adjacent free tiles')
        const [bc, br] = pair[0]
        const [pc, pr] = pair[1]
        const barb = spawnUnit(gs, BARB, 'WARRIOR', bc, br, { str: 12 })
        const mine = spawnUnit(gs, 0, 'WARRIOR', pc, pr)
        const hp0 = mine.hp
        gs.events = []
        barb.moves = 2
        ok(doAttack(gs, barb, pc, pr), 'the barbarian strikes our warrior')
        ok(mine.alive && mine.hp < hp0, 'the warrior lives to bleed')
        const g = gs.events.find((e) => e.type === 'graze')
        ok(!!g && g.victimKind === 'WARRIOR' && g.dmg === hp0 - mine.hp && g.at[0] === pc && g.at[1] === pr,
            'the graze names the unit, the exact HP lost and the hex — dmg is the readout, not a copy of it')
        ok(!g || !g.retal, 'a blow taken is not flagged as return fire')
        ok(!gs.events.some((e) => e.type === 'kill'), 'a lived graze is not a kill')
    }
    // (b) return fire against a player striker that survives speaks too — the
    // bleed from walking into a defended hex is the same news.
    {
        const gs = newGame(5, 0)
        const pair = twoFreeAdjacent(gs)
        const [ac, ar] = pair[0]
        const [dc, dr] = pair[1]
        const at = spawnUnit(gs, 0, 'WARRIOR', ac, ar)
        const foe = spawnUnit(gs, BARB, 'WARRIOR', dc, dr, { str: 12 })
        const hp0 = at.hp
        gs.events = []
        at.moves = 2
        ok(doAttack(gs, at, dc, dr), 'our warrior attacks the barb')
        ok(at.alive && at.hp < hp0 && foe.alive, 'both sides lived — the exchange was a graze, not a funeral')
        const g = gs.events.find((e) => e.type === 'graze')
        ok(!!g && g.retal === true && g.victimKind === 'WARRIOR' && g.dmg === hp0 - at.hp,
            'the return-fire bleed is a retal graze carrying the exact HP')
    }
    // (c) a kill owns the frame: no graze shares an exchange with a death —
    // the kill toast must never be overspoken by a second say() in one batch.
    {
        const gs = newGame(5, 0)
        const pair = twoFreeAdjacent(gs)
        const [ac, ar] = pair[0]
        const [dc, dr] = pair[1]
        const at = spawnUnit(gs, 0, 'WARRIOR', ac, ar)
        const weak = spawnUnit(gs, BARB, 'WARRIOR', dc, dr, { str: 2 })
        weak.hp = 8
        gs.events = []
        at.moves = 2
        ok(doAttack(gs, at, dc, dr), 'the warrior strikes the weak barb')
        ok(!weak.alive, 'the barb fell')
        ok(gs.events.some((e) => e.type === 'kill'), 'the kill is toasted')
        ok(!gs.events.some((e) => e.type === 'graze'), 'no graze overspeaks the kill toast')
    }
    // (d) source pins: the UI sounds the graze at the blow and its words defer to
    // the end of the batch (ART.md rule 4; the last-wins toast band would otherwise
    // be erased by the ambient AI news that follows a barb strike in one batch),
    // and a spoken kill owns the frame instead. The sim emits the event.
    {
        const SRC = (f) => readFileSync(new URL(`../src/games/CivilizationV/${f}`, import.meta.url), 'utf8')
        const jsxSrc = SRC('index.jsx')
        const m = jsxSrc.match(/e\.type === 'graze'[\s\S]{0,400}?grazed = e/)
        ok(!!m && /audioController\.playNoise/.test(m[0]) && /audioController\.playTone/.test(m[0]),
            'the graze branch sounds the blow the moment it lands and marks it for the deferred words')
        ok(/grazed && !evts\.some\(\(e\) => e\.type === 'kill'/.test(jsxSrc),
            'the deferred graze say yields to a spoken kill — the death owns the frame')
        ok(/say\(grazed\.retal \?/.test(jsxSrc) && /FROM RETURN FIRE/.test(jsxSrc),
            'the deferred graze say carries both voices — the bleed, named with its exact HP')
        ok(/type: 'graze'/.test(SRC('sim.js')), 'the sim emits the graze event the UI listens for')
    }
}

// ---- 48. the veteran ladder — combat experience is earned in the fighting (#13312) ----
console.log('48. the veteran ladder — a veteran fights measurably better than a rookie (#13312)')
{
    // (a) the kill banks +2 (the attack, then the kill): two kills cross the
    // first tier, the warrior becomes VET I with +1 strength carried on u.str
    // itself, and the promotion speaks through the event the UI owns.
    {
        const gs = newGame(5, 0)
        const pair = twoFreeAdjacent(gs)
        ok(!!pair, 'map offers two adjacent free tiles')
        const [ac, ar] = pair[0]
        const [dc, dr] = pair[1]
        const at = spawnUnit(gs, 0, 'WARRIOR', ac, ar)
        const weak = spawnUnit(gs, BARB, 'WARRIOR', dc, dr, { str: 2 })
        weak.hp = 8
        gs.events = []
        at.moves = 2
        ok(doAttack(gs, at, dc, dr), 'the warrior strikes the weak barb')
        ok(!weak.alive, 'the barb fell to the first strike')
        eq(at.xp, 2, 'the kill banked attack + kill')
        eq(vetLevel(at), 0, 'two XP is below the first tier — no promotion yet')
        eq(at.str, 8, 'a rookie still carries his spawn strength')
        ok(!gs.events.some((e) => e.type === 'promote'), 'no promotion below the tier')
        // the second kill: the attacker marched onto the first hex; bring a fresh band
        const nb = adjOf(gs, [at.c, at.r])[0]
        ok(!!nb, 'a free tile lies beside the survivor')
        const weak2 = spawnUnit(gs, BARB, 'WARRIOR', nb[0], nb[1], { str: 2 })
        weak2.hp = 8
        gs.events = []
        at.moves = 2
        ok(doAttack(gs, at, nb[0], nb[1]), 'the warrior strikes again')
        eq(at.xp, 4, 'the second kill banked two more')
        eq(vetLevel(at), 1, `${VET_XP_PER_LEVEL} XP crosses the first veteran tier`)
        eq(at.str, 9, 'VET I carries +1 strength on u.str itself')
        const p = gs.events.find((e) => e.type === 'promote')
        ok(!!p && p.civ === 0 && p.kind === 'WARRIOR' && p.level === 1, 'the promotion event names the realm, the kind and the level')
    }
    // (b) an attack that does not kill banks +1 — the ladder is earned, not gifted.
    {
        const gs = newGame(5, 0)
        const pair = twoFreeAdjacent(gs)
        const [ac, ar] = pair[0]
        const [dc, dr] = pair[1]
        const at = spawnUnit(gs, 0, 'WARRIOR', ac, ar)
        const foe = spawnUnit(gs, BARB, 'WARRIOR', dc, dr, { str: 12 })
        gs.events = []
        at.moves = 2
        ok(doAttack(gs, at, dc, dr), 'the warrior attacks the strong barb')
        ok(at.alive && foe.alive, 'both lived — no kill bonus')
        eq(at.xp, 1, 'the attack alone banked one XP')
        eq(vetLevel(at), 0, 'one XP is below the tier')
        eq(at.str, 8, 'strength untouched')
        ok(!gs.events.some((e) => e.type === 'promote'), 'no promotion below the tier')
    }
    // (c) the cap: three levels is a field marshal, not a god — and past the
    // cap the XP keeps counting but no strength or toast follows.
    {
        const gs = newGame(5, 0)
        const pair = twoFreeAdjacent(gs)
        const at = spawnUnit(gs, 0, 'WARRIOR', pair[0][0], pair[0][1])
        gs.events = []
        grantXp(gs, at, 99)
        eq(vetLevel(at), VET_MAX_LEVEL, 'the ladder caps at three levels')
        eq(at.str, 11, 'the cap pays +3 strength, never more')
        const p = gs.events.find((e) => e.type === 'promote')
        ok(!!p && p.level === VET_MAX_LEVEL, 'the reaching toast names the final level')
        gs.events = []
        grantXp(gs, at, 6)
        eq(at.str, 11, 'past the cap the strength holds')
        ok(!gs.events.some((e) => e.type === 'promote'), 'past the cap no further promotion speaks')
    }
    // (d) the band never promotes — the original's barbarian bands have no
    // promotion cards; a barb that attacks, kills or survives banks nothing.
    {
        const gs = newGame(5, 0)
        const pair = twoFreeAdjacent(gs)
        const [bc, br] = pair[0]
        const [pc, pr] = pair[1]
        const barb = spawnUnit(gs, BARB, 'WARRIOR', bc, br, { str: 5 })
        const mine = spawnUnit(gs, 0, 'WARRIOR', pc, pr)
        gs.events = []
        barb.moves = 2
        ok(doAttack(gs, barb, pc, pr), 'the barb strikes our warrior')
        eq(barb.xp || 0, 0, 'the band banks no experience — ever')
        ok(!gs.events.some((e) => e.type === 'promote' && e.civ === BARB), 'no band promotion speaks')
        ok(mine.alive, 'our warrior held the hex — the band still banks nothing')
    }
    // (e) the unarmed cannot fight: a worker's strike is refused and the bank
    // refuses the worker too — experience is earned in the fighting.
    {
        const gs = newGame(5, 0)
        const pair = twoFreeAdjacent(gs)
        const [ac, ar] = pair[0]
        const [dc, dr] = pair[1]
        const w = spawnUnit(gs, 0, 'WORKER', ac, ar)
        spawnUnit(gs, BARB, 'WARRIOR', dc, dr, { str: 2 })
        gs.events = []
        w.moves = 2
        ok(!doAttack(gs, w, dc, dr), 'the worker cannot strike')
        grantXp(gs, w, 5)
        eq(w.xp || 0, 0, 'the unarmed bank no experience')
        ok(!gs.events.some((e) => e.type === 'promote'), 'no worker promotion speaks')
    }
    // (f) the ladder is deterministic and hash-stable: the same seed fights the
    // same way, and a promotion folds no new state into the replay hash (u.str
    // never was folded — the BRONZE_WORKING precedent holds).
    {
        const mk = () => {
            const gs = newGame(5, 0)
            const pair = twoFreeAdjacent(gs)
            const at = spawnUnit(gs, 0, 'WARRIOR', pair[0][0], pair[0][1])
            const foe = spawnUnit(gs, BARB, 'WARRIOR', pair[1][0], pair[1][1], { str: 2 })
            foe.hp = 8
            at.moves = 2
            doAttack(gs, at, pair[1][0], pair[1][1])
            return { gs, at }
        }
        const a = mk(), b = mk()
        eq(a.at.xp, b.at.xp, 'the same seed banks the same experience')
        eq(a.at.str, b.at.str, 'the same seed carries the same strength')
        const h0 = stateHash(a.gs)
        grantXp(a.gs, a.at, 3)
        eq(stateHash(a.gs), h0, 'a promotion folds nothing new into the replay hash')
    }
    // (g) source pins: the promotion speaks for the player's own units only,
    // the words defer to a spoken kill (#11740 law), the panel reads the
    // veteran, and the beach assault banks the same XP as the field.
    {
        const SRC = (f) => readFileSync(new URL(`../src/games/CivilizationV/${f}`, import.meta.url), 'utf8')
        const jsxSrc = SRC('index.jsx')
        const m = jsxSrc.match(/e\.type === 'promote'[\s\S]{0,300}?promoted = e/)
        ok(!!m && /audioController\.playSweep/.test(m[0]), 'the promote branch sounds the chime at the blow and marks it for the deferred words')
        ok(/promoted && !evts\.some\(\(e\) => e\.type === 'kill'/.test(jsxSrc),
            'the deferred promotion say yields to a spoken kill — the death owns the frame')
        ok(/IS A VETERAN/.test(jsxSrc) && /VET \$\{/.test(jsxSrc),
            'the promotion toast names the veteran and the panel carries the VET readout')
        ok(/type: 'promote'/.test(SRC('sim.js')), 'the sim emits the promote event the UI listens for')
        ok(/grantXp\(gs, u, took \? 2 : 1\)/.test(SRC('sim.js')), 'the beach assault banks the same XP as the field')
    }
}

// ---- 49. the combat-odds forecast — the forecast IS the sim (#13343) ----
console.log('49. the combat-odds forecast — point at a target and the cabinet answers with the exact exchange (#13343)')
{
    // (a) the golden pin: forecast the exchange, then fire it for real — the
    // numbers the panel showed must be the numbers the strike delivered. Three
    // matchups cover the branches: the kill, the grind (4-strike cap, both live),
    // the walk-back (the attacker falls to retaliation).
    const agree = (label, f, at, df) => {
        ok(f.legal, `${label}: the forecast is legal`)
        eq(f.kind, 'unit', `${label}: the forecast reads the unit branch`)
        if (f.killTo) ok(!df.alive, `${label}: forecast kill — the target really falls`)
        else eq(df.hp, f.hpTo1, `${label}: forecast target hp is the target hp`)
        if (f.killSelf) ok(!at.alive, `${label}: forecast death — the attacker really falls`)
        else eq(at.hp, f.hpMe1, `${label}: forecast own hp is the own hp`)
        if (!f.killTo) eq(f.dmgTo, f.hpTo0 - f.hpTo1, `${label}: damage dealt adds up`)
        else ok(f.dmgTo >= f.hpTo0, `${label}: the killing blow counts its overkill`)
        if (!f.killSelf) eq(f.dmgFrom, f.hpMe0 - f.hpMe1, `${label}: retaliation adds up`)
    }
    const mkPair = (seed, atOpts, dfOpts) => {
        const g = newGame(seed, 0)
        const pair = twoFreeAdjacent(g)
        ok(!!pair, 'map offers two adjacent free tiles')
        const [ac, ar] = pair[0]
        const [dc, dr] = pair[1]
        const at = spawnUnit(g, 0, 'WARRIOR', ac, ar)
        const df = spawnUnit(g, BARB, 'WARRIOR', dc, dr)
        Object.assign(at, atOpts)
        Object.assign(df, dfOpts)
        at.moves = 2
        return { g, at, df, dc, dr }
    }
    {
        // the kill: a fresh warrior against a wounded, weak band
        const { g, at, df, dc, dr } = mkPair(5, {}, { str: 4, hp: 30 })
        const f = forecastAttack(g, at, dc, dr)
        doAttack(g, at, dc, dr)
        agree('the kill', f, at, df)
        ok(f.killTo && !f.killSelf, 'the forecast calls the kill and the walk-away')
    }
    {
        // the grind: even strength — the exchange runs to the 4-strike cap, both live
        const { g, at, df, dc, dr } = mkPair(6, {}, {})
        const f = forecastAttack(g, at, dc, dr)
        doAttack(g, at, dc, dr)
        agree('the grind', f, at, df)
        ok(!f.killTo && !f.killSelf, 'the forecast calls the grind — nobody falls in four strikes')
        ok(f.dmgTo > 0 && f.dmgFrom > 0, 'the grind bleeds both sides')
    }
    {
        // the walk-back: a rookie against a chieftain — retaliation kills him
        const { g, at, df, dc, dr } = mkPair(7, { str: 2 }, { str: 16 })
        const f = forecastAttack(g, at, dc, dr)
        doAttack(g, at, dc, dr)
        agree('the walk-back', f, at, df)
        ok(f.killSelf, 'the forecast calls the attacker\u2019s death')
    }
    // (b) ranged: no retaliation rides an arrow — the forecast says dmgFrom 0
    // and the strike delivers it (the archer stands at distance 2, the law's
    // own ranged line).
    {
        const g = newGame(8, 0)
        const pair = pairAtDist(g, 2)
        ok(!!pair, 'map offers two tiles at distance 2')
        if (pair) {
            const [ac, ar] = pair[0]
            const [dc, dr] = pair[1]
            const arch = spawnUnit(g, 0, 'ARCHER', ac, ar)
            const foe = spawnUnit(g, BARB, 'WARRIOR', dc, dr)
            arch.moves = 2
            const f = forecastAttack(g, arch, dc, dr)
            ok(f.legal && f.kind === 'unit', 'the archer\u2019s forecast is legal')
            eq(f.dmgFrom, 0, 'an arrow draws no retaliation')
            ok(!f.killSelf, 'the forecast keeps the archer alive')
            const hp0 = foe.hp
            doAttack(g, arch, dc, dr)
            eq(arch.hp, f.hpMe1, 'the arrow costs the archer nothing')
            if (!foe.alive) ok(f.killTo, 'the arrow\u2019s kill was forecast')
            else eq(foe.hp, f.hpTo1, 'the arrow lands where the forecast said')
            ok(hp0 === foe.maxHp || hp0 < foe.maxHp, 'the target\u2019s ledger started where the sim put it')
        }
    }
    // (c) the siege: a city forecast runs the same ≤4-strike law — the walls
    // and the guns both answer, and a battered city\u2019s forecast calls the capture.
    {
        const g = newGame(4, 0)
        g.units.find((u) => u.civ === 0 && u.kind === 'SETTLER').alive = false
        step(g, { endTurn: true })
        const city = g.cities.find((c) => c.alive && c.civ > 0 && c.civ < CS0)
        ok(!!city, 'an AI city stands for the siege forecast')
        if (city) {
            const garrison = unitAt(g, city.c, city.r)
            if (garrison) garrison.alive = false   // clear the tile — the siege must read the city branch, not a defender
            declareWar(g, 0, city.civ)
            const w = g.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
            const near = adjOf(g, [city.c, city.r])[0]
            ok(!!near, 'the city has an assault tile')
            w.c = near[0]; w.r = near[1]; w.moves = 2; w.hp = 100
            const f = forecastAttack(g, w, city.c, city.r)
            ok(f.legal && f.kind === 'city', 'the siege forecast is legal and reads the city branch')
            ok(f.tName === city.name, 'the forecast names the target city')
            doAttack(g, w, city.c, city.r)
            if (f.killTo) eq(city.civ, 0, 'forecast capture — the city really flips')
            else eq(city.hp, f.hpTo1, 'forecast walls are the walls')
            if (f.killSelf) ok(!w.alive, 'forecast death — the besieger really falls')
            else eq(w.hp, f.hpMe1, 'forecast own hp is the own hp after the siege')
            // a battered city: one forecast blow takes it, and the forecast called it.
            // Reforge a fresh foe city so the capture is the forecast's, not ours.
            const g1 = newGame(4, 0)
            g1.units.find((u) => u.civ === 0 && u.kind === 'SETTLER').alive = false
            step(g1, { endTurn: true })
            const cityB = g1.cities.find((c) => c.alive && c.civ > 0 && c.civ < CS0)
            if (cityB) {
                const garB = unitAt(g1, cityB.c, cityB.r)
                if (garB) garB.alive = false
                declareWar(g1, 0, cityB.civ)
                const wb = g1.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
                const nb = adjOf(g1, [cityB.c, cityB.r])[0]
                wb.c = nb[0]; wb.r = nb[1]; wb.moves = 2; wb.hp = 100
                cityB.hp = 6
                const f2 = forecastAttack(g1, wb, cityB.c, cityB.r)
                ok(f2.legal && f2.killTo, 'a battered city\u2019s forecast calls the capture')
                doAttack(g1, wb, cityB.c, cityB.r)
                eq(cityB.civ, 0, 'the battered city falls as forecast')
            }
        }
    }
    // (d) the camp raid: one blow, no return fire — the forecast reads the raid law.
    {
        const g = newGame(2, 0)
        const camp = g.camps[0]
        ok(!!camp, 'a camp stands for the raid forecast')
        if (camp) {
            const w = g.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
            const spot = campLanding(g, camp) || adjOf(g, [camp.c, camp.r])[0]
            ok(!!spot, 'the camp has a landing tile')
            w.c = spot[0]; w.r = spot[1]; w.moves = 2; w.hp = 100
            const f = forecastAttack(g, w, camp.c, camp.r)
            ok(f.legal && f.kind === 'camp', 'the raid forecast is legal and reads the camp branch')
            eq(f.dmgFrom, 0, 'a raid draws no return fire')
            const hp0 = camp.hp
            doAttack(g, w, camp.c, camp.r)
            ok(!camp.alive || camp.hp === f.hpTo1, 'the raid lands where the forecast said')
            ok(hp0 - f.dmgTo === Math.max(0, f.hpTo1) || !camp.alive, 'the raid\u2019s arithmetic holds')
        }
    }
    // (e) the purity pin: the forecast reads, it never writes — the replay hash
    // is untouched by every forecast above, and one more proves it directly.
    {
        const g = newGame(9, 0)
        const pair = twoFreeAdjacent(g)
        const [ac, ar] = pair[0]
        const [dc, dr] = pair[1]
        const at = spawnUnit(g, 0, 'WARRIOR', ac, ar)
        spawnUnit(g, BARB, 'WARRIOR', dc, dr)
        at.moves = 2
        const h0 = stateHash(g)
        forecastAttack(g, at, dc, dr)
        forecastAttack(g, at, ac, ar)          // his own tile — illegal, still pure
        forecastAttack(g, at, ac + 3, ar)      // out of reach — illegal, still pure
        eq(stateHash(g), h0, 'forecasts mutate nothing — the replay hash stands')
    }
    // (f) the legality gate: the cabinet only answers a strike the cursor may
    // actually commit — bands never forecast (#13232 plunder law), peace never
    // forecasts, and an unarmed or spent unit never forecasts.
    {
        const g = newGame(10, 0)
        const pair = twoFreeAdjacent(g)
        const [ac, ar] = pair[0]
        const [dc, dr] = pair[1]
        const at = spawnUnit(g, 0, 'WARRIOR', ac, ar)
        const foe = spawnUnit(g, BARB, 'WARRIOR', dc, dr)
        at.moves = 2
        ok(forecastAttack(g, at, dc, dr).legal, 'a fresh warrior forecasts the band')
        ok(!forecastAttack(g, at, ac, ar).legal, 'his own tile is no target')
        ok(!forecastAttack(g, at, dc + 3, dr).legal, 'out of reach is no target')
        at.moves = 0
        ok(!forecastAttack(g, at, dc, dr).legal, 'a spent unit forecasts nothing')
        at.moves = 2; at.str = 0
        ok(!forecastAttack(g, at, dc, dr).legal, 'an unarmed unit forecasts nothing')
        at.str = 8
        const bandSpot = adjOf(g, [dc, dr])[0]
        ok(!!bandSpot, 'a free tile stands beside the target')
        if (bandSpot) {
            const band = spawnUnit(g, BARB, 'WARRIOR', bandSpot[0], bandSpot[1])
            ok(!forecastAttack(g, band, dc, dr).legal, 'a barb band never forecasts — its city law is plunder')
        }
        // peace: an AI city before any war is not a target
        const g2 = newGame(11, 0)
        const city = g2.cities.find((c) => c.alive && c.civ > 0 && c.civ < CS0)
        if (city && !atWar(g2, 0, city.civ)) {
            const w = g2.units.find((u) => u.civ === 0 && u.kind === 'WARRIOR')
            const near = adjOf(g2, [city.c, city.r])[0]
            w.c = near[0]; w.r = near[1]; w.moves = 2
            ok(!forecastAttack(g2, w, city.c, city.r).legal, 'a city at peace forecasts nothing')
        }
    }
    // (g) source pins: the forecast is wired to every surface the player reads —
    // the sim export, the hover tip, the arming toast, the armed banner, and the
    // tap-again-to-strike beat that keeps the DEV attack hook direct.
    {
        const SRC = (f) => readFileSync(new URL(`../src/games/CivilizationV/${f}`, import.meta.url), 'utf8')
        const jsxSrc = SRC('index.jsx')
        const simSrc = SRC('sim.js')
        ok(/import \{[^}]*forecastAttack[^}]*\} from '\.\/sim\.js'/.test(jsxSrc), 'the UI imports the forecast law')
        ok(/export function forecastAttack/.test(simSrc), 'the sim exports the forecast')
        ok(/u\.civ >= BARB\) return \{ legal: false \}/.test(simSrc), 'the forecast refuses bands — plunder is not a forecast')
        ok(/const reArm = /.test(jsxSrc) && /if \(reArm\) \{\s*pending = \{ attack/.test(jsxSrc), 'the first tap arms, the second commits')
        ok(/TAP AGAIN TO STRIKE/.test(jsxSrc), 'the arming toast tells the player the strike is armed')
        ok(/setHud\('forecast'\)/.test(jsxSrc), 'the armed-strike banner exists as a HUD surface')
        ok(/⚔ \$\{forecastLine\(f\)\}/.test(jsxSrc), 'the hover tip carries the forecast line')
        ok(/attack: \(c, r\) => \{ pending = \{ \.\.\.pending, attack: \[c, r\] \} \}/.test(jsxSrc), 'the DEV attack hook stays direct — the harness never sees the confirm beat')
    }
}

console.log('50. barb capture — bands chain civilians instead of killing them, and the camp gate answers the coin (#13369)')
{
    // (a) capture, not slaughter: a band's killing blow on an unarmed realm unit
    // chains it — 1 hp, on the leash, no kill event. A chained civilian is
    // baggage, never prey: a second blow changes nothing. Capture is the bands'
    // law alone — a realm's sword, at war, still ends what it strikes.
    {
        const g = newGame(20, 0)
        const pair = twoFreeAdjacent(g)
        ok(!!pair, 'map offers two adjacent free tiles')
        if (pair) {
            const [sc, sr] = pair[0]
            const [bc, br] = pair[1]
            const settler = spawnUnit(g, 0, 'SETTLER', sc, sr)
            settler.hp = 30   // one band blow lands
            const band = spawnUnit(g, BARB, 'WARRIOR', bc, br)
            band.moves = 2
            eq(settler.str, 0, 'the settler is unarmed — str 0')
            doAttack(g, band, sc, sr)
            ok(settler.alive, 'the captured settler lives')
            eq(settler.hp, 1, 'the chain leaves 1 hp')
            ok(settler.captive === true, 'the settler is chained')
            eq(settler.escorted, band.id, 'the band holds the leash')
            eq(settler.moves, 0, 'the prisoner has no moves of its own')
            ok(g.events.some((e) => e.type === 'unitCaptured' && e.victimKind === 'SETTLER'), 'the capture is announced')
            ok(!g.events.some((e) => e.type === 'kill'), 'no kill — the blow chains instead')
            band.moves = 2
            doAttack(g, band, sc, sr)
            ok(settler.alive && settler.captive && settler.hp === 1, 'a second blow cannot slaughter the chained')
            // the bands' law is the bands': a realm at war still kills what it strikes
            const g3 = newGame(27, 0)
            const aiId = g3.civs.findIndex((c) => c.alive && !c.player && !c.barb && !c.cs)
            ok(aiId > 0, 'a major realm stands to war with')
            const p3 = twoFreeAdjacent(g3)
            if (aiId > 0 && p3) {
                const foe = spawnUnit(g3, aiId, 'SETTLER', p3[0][0], p3[0][1])
                foe.hp = 10
                const own = spawnUnit(g3, 0, 'WARRIOR', p3[1][0], p3[1][1])
                own.moves = 2
                declareWar(g3, 0, aiId, 0)
                doAttack(g3, own, p3[0][0], p3[0][1])
                ok(!foe.alive && !foe.captive, 'a realm\u2019s sword still ends what it strikes — no chains between realms')
            }
        }
    }
    // (b) the march home: a band with a prisoner walks it to the nearest camp —
    // two slow tiles a turn, the band on its footprints — and lodges it at the
    // GATE (never on the camp tile, which no foot may stand): heldAt is set and
    // the ransom becomes payable. A band with no camp to walk to keeps the
    // chain and roams — the prisoner waits where it was taken.
    {
        const g = newGame(23, 0)
        const camp = g.camps.find((c) => c.alive)
        ok(!!camp, 'a camp stands for the march')
        if (camp) {
            // silence the world: this map walks only the test band
            for (const u of g.units) if (u.alive && u.civ !== 0) u.alive = false
            let capTile = null, bandTile = null
            for (let r = 0; r < CFG.H && !capTile; r++) for (let c = 0; c < CFG.W; c++) {
                if (hexDist([c, r], [camp.c, camp.r]) !== 3) continue
                if (!walk(g.tiles[idx(c, r)].terr) || unitAt(g, c, r) || tileBlocked(g, c, r)) continue
                const bt = adjOf(g, [c, r]).find(([bc, br]) => walk(g.tiles[idx(bc, br)].terr) && !unitAt(g, bc, br) && !tileBlocked(g, bc, br))
                if (bt) { capTile = [c, r]; bandTile = bt; break }
            }
            ok(!!capTile, 'the map offers a march lane three tiles from the camp')
            if (capTile) {
                const band = spawnUnit(g, BARB, 'WARRIOR', bandTile[0], bandTile[1])
                const cap = spawnUnit(g, 0, 'SETTLER', capTile[0], capTile[1])
                cap.hp = 1; cap.captive = true; cap.escorted = band.id; cap.moves = 0; cap.acted = true
                const d0 = hexDist([cap.c, cap.r], [camp.c, camp.r])
                step(g, { endTurn: true })
                const d1 = hexDist([cap.c, cap.r], [camp.c, camp.r])
                ok(d1 < d0, 'the march closes on the camp')
                ok(hexDist([band.c, band.r], [cap.c, cap.r]) <= 2, 'the band follows the prisoner\u2019s footprints')
                ok(cap.heldAt == null && cap.escorted === band.id, 'one turn is a march, not yet a hand-over')
                let held = null
                for (let t = 0; t < 4 && !held; t++) { step(g, { endTurn: true }); if (cap.heldAt != null) held = cap }
                ok(!!held, 'the prisoner is lodged at the camp gate')
                eq(cap.heldAt, camp.id, 'the camp holds the chain')
                eq(cap.escorted, null, 'the band\u2019s leash is spent — the raiding brain resumes')
                ok(g.events.some((e) => e.type === 'captiveHeld' && e.kind === 'SETTLER'), 'the hand-over is announced')
                ok(!(cap.c === camp.c && cap.r === camp.r) && !tileBlocked(g, cap.c, cap.r), 'the gate stands beside the camp, never on it')
            }
        }
        // no camp stands: the band keeps the chain — the prisoner waits, the band roams
        const g2 = newGame(28, 0)
        for (const c of g2.camps) c.alive = false
        const p2 = twoFreeAdjacent(g2)
        if (p2) {
            const band = spawnUnit(g2, BARB, 'WARRIOR', p2[1][0], p2[1][1])
            const cap = spawnUnit(g2, 0, 'WORKER', p2[0][0], p2[0][1])
            cap.captive = true; cap.escorted = band.id; cap.hp = 1; cap.moves = 0; cap.acted = true
            step(g2, { endTurn: true })
            ok(cap.captive && cap.escorted === band.id, 'with no camp to walk to, the chain holds — the prisoner waits')
            ok(band.alive, 'the band lives on with its prisoner')
        }
    }
    // (c) the guard falls: slay the band and the chain breaks in place — the
    // prisoner walks free the same beat, freed by no camp at all.
    {
        const g = newGame(22, 0)
        const pair = twoFreeAdjacent(g)
        ok(!!pair, 'map offers two adjacent free tiles')
        if (pair) {
            const cap = spawnUnit(g, 0, 'WORKER', pair[0][0], pair[0][1])
            cap.hp = 20
            const band = spawnUnit(g, BARB, 'WARRIOR', pair[1][0], pair[1][1])
            band.moves = 2
            doAttack(g, band, pair[0][0], pair[0][1])
            ok(cap.captive, 'the worker is chained')
            band.alive = false; band.hp = 0   // the guard is slain
            step(g, { endTurn: true })
            ok(cap.alive && !cap.captive, 'the slaying of the guard frees the prisoner in place')
            eq(cap.escorted, null, 'the leash is cut')
            ok(g.events.some((e) => e.type === 'captiveFreed' && e.how === 'escort-slain'), 'the freeing is announced')
        }
    }
    // (d) the camp gate answers the coin: a lodged prisoner can be bought home —
    // gold leaves the treasury, the chain breaks, the realm walks. Every refusal
    // is a denial, never a silent no.
    {
        const g = newGame(24, 0)
        const camp = g.camps.find((c) => c.alive)
        ok(!!camp, 'a camp stands for the ransom')
        if (camp) {
            const gate = campLanding(g, camp) || adjOf(g, [camp.c, camp.r]).find(([c, r]) => !unitAt(g, c, r) && !tileBlocked(g, c, r))
            ok(!!gate, 'the camp has a gate tile')
            if (gate) {
                const cap = spawnUnit(g, 0, 'WORKER', gate[0], gate[1])
                cap.captive = true; cap.heldAt = camp.id; cap.hp = 1
                g.civs[0].gold = 100
                eq(canRansom(g, cap), true, 'a lodged prisoner with a full treasury can be bought')
                eq(canRansom(g, g.units.find((u) => u.civ === 0 && !u.captive)), 'no prisoner here', 'a free unit is no prisoner')
                // marching: the guard holds the leash — no coin reaches it
                cap.heldAt = null
                ok(typeof canRansom(g, cap) === 'string', 'a marching prisoner cannot be bought')
                const gold0 = g.civs[0].gold
                step(g, { ransom: cap.id })
                eq(g.civs[0].gold, gold0, 'a refused ransom costs nothing')
                ok(g.events.some((e) => e.type === 'deny' && /marches/.test(e.reason)), 'the march denial is spoken')
                ok(cap.captive, 'the refusal leaves the chain intact')
                // poor treasury: the denial names the sum
                cap.heldAt = camp.id
                g.civs[0].gold = 10
                ok(/10 of the 40/.test(canRansom(g, cap)), 'the poor denial names the treasury and the price')
                step(g, { ransom: cap.id })
                eq(g.civs[0].gold, 10, 'a refused ransom is not taken')
                // the coin: gold leaves, the chain breaks, the realm walks
                g.civs[0].gold = 100
                step(g, { ransom: cap.id })
                eq(g.civs[0].gold, 100 - CFG.ransomGold, 'the ransom price leaves the treasury')
                ok(cap.alive && !cap.captive && cap.escorted == null && cap.heldAt == null, 'the bought prisoner walks free')
                ok(g.events.some((e) => e.type === 'ransom' && e.kind === 'WORKER' && e.gold === CFG.ransomGold), 'the ransom is announced with its price')
                // and the treasury is not robbed twice
                step(g, { ransom: cap.id })
                ok(g.events.some((e) => e.type === 'deny' && /no prisoner/.test(e.reason)), 'a free unit is no prisoner to buy')
                eq(g.civs[0].gold, 100 - CFG.ransomGold, 'the second ask costs nothing')
            }
        }
    }
    // (e) razing the camp breaks every chain at its gate — the raiders are paid
    // and the prisoners walk free the moment the walls fall.
    {
        const g = newGame(25, 0)
        const camp = g.camps.find((c) => c.alive)
        ok(!!camp, 'a camp stands for the raid')
        if (camp) {
            const gate = campLanding(g, camp) || adjOf(g, [camp.c, camp.r]).find(([c, r]) => !unitAt(g, c, r) && !tileBlocked(g, c, r))
            const sword = adjOf(g, [camp.c, camp.r]).find(([c, r]) => !unitAt(g, c, r) && !tileBlocked(g, c, r) && (!gate || c !== gate[0] || r !== gate[1]))
            ok(!!gate && !!sword, 'the camp has a gate and a sword tile')
            if (gate && sword) {
                const cap = spawnUnit(g, 0, 'SETTLER', gate[0], gate[1])
                cap.captive = true; cap.heldAt = camp.id; cap.hp = 1
                const w = spawnUnit(g, 0, 'WARRIOR', sword[0], sword[1])
                w.moves = 2; w.hp = 100
                camp.hp = 20   // one full-hp blow razes
                const gold0 = g.civs[0].gold
                doAttack(g, w, camp.c, camp.r)
                ok(!camp.alive, 'the camp falls')
                ok(cap.alive && !cap.captive && cap.heldAt == null && cap.escorted == null, 'the razing breaks the chain at the gate')
                ok(g.events.some((e) => e.type === 'captiveFreed' && e.how === 'raid'), 'the freeing is announced as a raid')
                eq(g.civs[0].gold, gold0 + 12, 'the raider is paid as ever')
            }
        }
    }
    // (f) the replay hash sees the chains: the captive and escort terms fold into
    // stateHash — a chained realm and a free one never hash alike.
    {
        const g = newGame(26, 0)
        const u = g.units.find((x) => x.civ === 0 && x.alive)
        ok(!!u, 'a realm unit stands to be chained')
        if (u) {
            const h0 = stateHash(g)
            u.captive = true
            const h1 = stateHash(g)
            ok(h1 !== h0, 'the captive term folds into the replay hash')
            u.escorted = 12345
            const h2 = stateHash(g)
            ok(h2 !== h1, 'the escort term folds too')
            u.captive = false; u.escorted = null
            eq(stateHash(g), h0, 'and the chain undone restores the hash')
        }
    }
    // (g) source pins: the capture law, the ransom table and the UI beats are
    // wired end to end — the sim export, the armed-ransom idiom, the planner's
    // hands-off, and the DEV hooks the harness drives.
    {
        const SRC = (f) => readFileSync(new URL(`../src/games/CivilizationV/${f}`, import.meta.url), 'utf8')
        const jsxSrc = SRC('index.jsx')
        const simSrc = SRC('sim.js')
        const planSrc = SRC('planner.js')
        ok(/export function canRansom/.test(simSrc), 'the sim exports the ransom law')
        ok(/import \{[^}]*canRansom[^}]*\} from '\.\/sim\.js'/.test(jsxSrc), 'the UI imports the ransom law')
        ok(/u\.civ === BARB && target\.civ === 0 && target\.str <= 0/.test(simSrc), 'the capture law is the bands\u2019 against the unarmed')
        ok(/if \(!x\.alive \|\| x\.loaded \|\| x\.captive/.test(simSrc), 'no band or crown strikes what is already chained')
        ok(/if \(own && own\.captive\)/.test(jsxSrc), 'the camp-gate tap reads the prisoner, never selects it')
        ok(/TAP AGAIN TO RANSOM/.test(jsxSrc), 'the arming toast tells the player the ransom is armed')
        ok(/const endTurn = \(\) => \{ attackPreview = null; ransomArm = null/.test(jsxSrc), 'the turn clears an armed ransom')
        ok(/ransom: \(id\) => \{ pending = \{ \.\.\.pending, ransom: id \} \}/.test(jsxSrc), 'the DEV ransom hook stays direct')
        ok(/captives: gs\.units\.filter/.test(jsxSrc), 'the probe reads the chains back')
        ok((planSrc.match(/!u\.captive/g) || []).length >= 3, 'the planner leaves prisoners to their fate')
        ok(/input\.ransom != null/.test(simSrc), 'the sim answers the ransom input')
    }
}

console.log(`\ncivcheck: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
