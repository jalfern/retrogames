// HEXWARDENS CHECK — the sim's laws, proven in pure Node. No browser, no DOM:
// sim.js is importable headless (that is its contract), so every rule the
// game runs on is pinned here with crafted, deterministic scenes.
//
// Groups: boot · source hygiene · hex laws · movement · combat math · fog ·
// turn flow · win/loss · rung 3 (mission data, marsh, grove heal, survive,
// escort) · CPU brain (slice 1: strike/perch/memory; slice 2: threat map,
// threat-avoid movement, wounded preference, hold-fire floor, bodyguard
// intercept, general retreat) · rung 4 (freight doctrine: haul, screen) ·
// rung 5 (blood memory: record, zones, avoidance) · rung 6 (self-preservation:
// wounded veto, fall back, general anchor, clock yield, duty gates, ford floor)
// · rung 7 (grudge: per-unit memory — record at all four death points, fog
// gate, the target-choice flip, the floor respected, hash ride)
// · rung 8 (grudge deepens and cools — the {n, t} stamp, accumulation, the
// cap, the linear fade, the stack-flip and fade-revert decision A/Bs)
// · rung 9 (the grudge hunt — a live grudge becomes a move target: the
// selector, its chain slot below `seen`, duty and self-preservation above
// it, prey-in-view not diverted, the trail riding the hash)
// · rung 10 (the hunt leads a moving target — the roll, the one-step lead,
// the same-turn/stationary/off-map guards, the heading riding the hash)
// · rung 11 (the lead is fresh and keeps time — the Δturn===1 gate, the
// age-scaled k, the class-mov cap, the k>1 off-map clamp, the age-1 parity)
// · rung 12 (the lead reads the sighting history — the per-turn-deduped roll,
// the recency-weighted heading, the same-turn/stationary/off-map guards,
// the cap, the history riding the hash)
// · self-play termination + determinism.
//
// Scenes overwrite makeGame's board with flat ground and place units by hand;
// every distance the scenes rely on is re-derived with the sim's OWN hex
// laws inside the check (a scene that stopped being what it claims SKIPs
// loudly instead of quietly passing).
import { readFileSync } from 'node:fs'
import { Report } from './lib/harness.mjs'
import {
    COLS, ROWS, TILES, MAX_TURNS, HIST_LEN, CPU_BEAT, CLASSES, SQUAD, ARMIES, TERRAIN, MISSIONS,
    key, inBounds, hexDist, neighbors, heightBonus, terrDef,
    makeGame, computeVision, visibleTo, hiddenFrom, reachable, canAttack,
    damageOf, attack, moveUnit, endPlayerTurn, cpuStep, cpuActUnit, cpuStrike, autoStep,
    stateHash, strikeThreat, unitAt, healAtTurnStart,
    ownFreight, freightIntruder, screensFreight, bloodZones, grudgeWeight, grudgeHunt,
} from '../src/games/Hexwardens/sim.js'

const r = new Report('hexwardenscheck')

// A crafted board: flat plains unless `tiles` overrides, units placed by hand.
// ids are the spec order. phase defaults to 'cpu' so cpuActUnit's guard passes.
// mission defaults to MISSIONS[0] (ambush — the old slay-the-general law), so
// every legacy scene keeps its semantics; objective groups pass their own.
function scene(spec, { turn = 1, phase = 'cpu', tiles = null, mission = null } = {}) {
    const gs = makeGame(1)
    for (const t of gs.tiles) { t.elev = 0; t.terr = 'plain' }
    if (tiles) for (const [c, rr, e, terr] of tiles) gs.tiles[key(c, rr)] = { elev: e, terr: terr || 'plain' }
    gs.units = spec.map((u, i) => ({
        id: i, side: u.side, cls: u.cls, c: u.c, r: u.r,
        hp: u.hp ?? CLASSES[u.cls].hp, maxHp: CLASSES[u.cls].hp,
        acted: false, moved: false, alive: true,
        ...(u.goal && { goal: { ...u.goal } }),
    }))
    gs.phase = phase; gs.end = null; gs.turn = turn; gs.events = []
    gs.mission = mission || MISSIONS[0]
    gs.vis = [new Set(), new Set()]
    gs.observed = [new Uint8Array(TILES), new Uint8Array(TILES)]
    gs.lastSeen = [{}, {}]
    gs.blood = [new Map(), new Map()]
    gs.grudge = [new Map(), new Map()]
    gs.cpuOrder = []; gs.cpuIdx = 0; gs.cpuBeat = 0; gs.sel = null; gs.score = 0
    computeVision(gs, 0); computeVision(gs, 1)
    return gs
}
const at = (gs, id) => gs.units.find((u) => u.id === id)
const attacksIn = (gs) => gs.events.filter((e) => e.type === 'attack')
// min hex distance from any landable tile of u to (c, r) — "can u strike it?"
const strikeReach = (gs, u, c, rr) => {
    let m = Infinity
    for (const k of reachable(gs, u).keys()) m = Math.min(m, hexDist(k % COLS, (k / COLS) | 0, c, rr))
    return m
}

// ------------------------------------------------------------------- boot ---
{
    // seeds 3/4/5 walk the three missions in order (seed % MISSIONS.length)
    const gsA = makeGame(3), gsF = makeGame(4), gsS = makeGame(5)
    r.check('boot: mission pick follows seed % 3 (ambush/ford/shrine)',
        gsA.mission.id === 'ambush' && gsF.mission.id === 'ford' && gsS.mission.id === 'shrine' &&
        makeGame(7).mission.id === 'ford' && makeGame(8).mission.id === 'shrine' && makeGame(9).mission.id === 'ambush')
    r.check('boot: ambush fields 4 squad + 5 warband', gsA.units.length === 9 &&
        gsA.units.filter((u) => u.side === 0).length === 4 && gsA.units.filter((u) => u.side === 1).length === 5)
    r.check('boot: squad/warband classes exact',
        gsA.units.filter((u) => u.side === 0).map((u) => u.cls).sort().join() === [...SQUAD].sort().join() &&
        gsA.units.filter((u) => u.side === 1).map((u) => u.cls).sort().join() === [...ARMIES.warband.roster].sort().join())
    r.check('boot: ford fields the general-less marauders; shrine fields the cart',
        !gsF.units.some((u) => u.cls === 'general') && gsF.units.filter((u) => u.side === 1).length === 5 &&
        gsS.units.some((u) => u.side === 0 && u.cls === 'cart') && gsS.units.length === 10)
    let bootOk = true
    for (const gs of [gsA, gsF, gsS]) {
        if (!(gs.phase === 'player' && gs.turn === 1)) bootOk = false
        if (!gs.units.every((u) => u.alive && u.hp === CLASSES[u.cls].hp)) bootOk = false
        if (!(gs.tiles.length === TILES && gs.tiles.every((t) => t.elev >= 0 && t.elev <= 3))) bootOk = false
        if (new Set(gs.units.map((u) => key(u.c, u.r))).size !== gs.units.length) bootOk = false
        if (!gs.units.every((u) => inBounds(u.c, u.r))) bootOk = false
        if (gs.squadMax !== gs.units.filter((u) => u.side === 0).length) bootOk = false
        if (gs.armyMax !== gs.units.filter((u) => u.side === 1).length) bootOk = false
    }
    r.check('boot: every mission opens on player turn 1, full hp, distinct in-bounds deployment', bootOk)
    // cpu order: the general acts LAST — for both armies that field one
    const order = gsA.cpuOrder.map((id) => gsA.units.find((u) => u.id === id).cls)
    r.check('boot: cpu order puts the general LAST', order[order.length - 1] === 'general' && order.length === 5)
    const orderS = gsS.cpuOrder.map((id) => gsS.units.find((u) => u.id === id).cls)
    r.check('boot: ironclad cpu order also ends on its general', orderS[orderS.length - 1] === 'general')
    // the shrine exit is plain ground nobody stands on at boot
    r.check('boot: shrine exit tile is plain and empty at boot',
        gsS.tiles[key(MISSIONS[2].exit.c, MISSIONS[2].exit.r)].terr === 'plain' &&
        !unitAt(gsS, MISSIONS[2].exit.c, MISSIONS[2].exit.r))
}

// --------------------------------------------------------- source hygiene ---
{
    const src = readFileSync(new URL('../src/games/Hexwardens/sim.js', import.meta.url), 'utf8')
    r.check('source: sim.js never calls Math.random', !/Math\s*\.\s*random\s*\(/.test(src))
}

// -------------------------------------------------------------- hex laws ---
{
    let sym = true, self0 = true, nbr = true, adjSym = true
    for (let a = 0; a < ROWS; a++) for (let b = 0; b < COLS; b++) {
        if (hexDist(b, a, b, a) !== 0) self0 = false
        for (let c = 0; c < ROWS; c++) for (let d = 0; d < COLS; d++) {
            if (hexDist(b, a, d, c) !== hexDist(d, c, b, a)) sym = false
        }
        for (const n of neighbors(b, a)) {
            if (!inBounds(n.c, n.r) || hexDist(b, a, n.c, n.r) !== 1) nbr = false
            if (!neighbors(n.c, n.r).some((m) => m.c === b && m.r === a)) adjSym = false
        }
    }
    r.check('hex: distance is 0 to self', self0)
    r.check('hex: distance is symmetric (full sweep)', sym)
    r.check('hex: every neighbor is in bounds at distance 1', nbr)
    r.check('hex: adjacency is symmetric', adjSym)
    r.check('hex: key/inBounds round-trip', key(3, 4) === 4 * COLS + 3 && !inBounds(COLS, 0) && !inBounds(0, ROWS))
}

// ------------------------------------------------------------- movement -----
{
    // cliff: a Δelev-3 step is impassable even when adjacent
    const gs = scene([
        { side: 1, cls: 'warden', c: 7, r: 6 },
    ], { tiles: [[8, 6, 3]] })
    const u = at(gs, 0)
    const land = reachable(gs, u)
    r.check('move: own tile is landable at cost 0', land.get(key(7, 6)) === 0)
    r.check('move: every landing tile costs ≤ mov', [...land.values()].every((d) => d <= CLASSES.warden.mov))
    r.check('move: cliff (Δelev 3) blocks the adjacent tile', !land.has(key(8, 6)))
    // enemies block landing; friends pass but cannot be ended on
    const gs2 = scene([
        { side: 1, cls: 'lancer', c: 7, r: 6 },
        { side: 0, cls: 'warden', c: 8, r: 6 },
        { side: 1, cls: 'vigil', c: 6, r: 6 },
    ])
    const land2 = reachable(gs2, at(gs2, 0))
    r.check('move: enemy tile is not landable', !land2.has(key(8, 6)))
    r.check('move: friendly tile is not landable', !land2.has(key(6, 6)))
    r.check('move: lancer mov 5 reaches 5 steps', [...reachable(gs2, at(gs2, 0)).values()].every((d) => d <= 5) &&
        reachable(gs2, at(gs2, 0)).size > 20)
}

// --------------------------------------------------------- combat math ------
{
    // flat plain: warden(atk6) vs lancer(def1) → 5; counter = floor((6−2)/2) = 2
    const gs = scene([
        { side: 0, cls: 'warden', c: 7, r: 6 },
        { side: 1, cls: 'lancer', c: 8, r: 6 },
    ], { phase: 'player' })
    const res = attack(gs, 0, 1)
    r.check('combat: flat-plain damage 6−1 = 5, counter 2', res && res.dmg === 5 && res.counter === 2 && !res.killed)
    r.check('combat: hp applied both ways', at(gs, 1).hp === 10 && at(gs, 0).hp === 17)
    // high ground: +2 per level of advantage, capped +4
    r.check('combat: heightBonus +2/level, capped +4', heightBonus(1, 0) === 2 && heightBonus(2, 0) === 4 &&
        heightBonus(3, 0) === 4 && heightBonus(0, 3) === 0)
    const gsE = scene([
        { side: 0, cls: 'warden', c: 7, r: 6 },
        { side: 1, cls: 'lancer', c: 8, r: 6 },
    ], { phase: 'player', tiles: [[7, 6, 2]] })
    r.check('combat: +2 elevation buys +4 damage (6+4−1 = 9)', damageOf(gsE, at(gsE, 0), at(gsE, 1)) === 9)
    const gsE3 = scene([
        { side: 0, cls: 'warden', c: 7, r: 6 },
        { side: 1, cls: 'lancer', c: 8, r: 6 },
    ], { phase: 'player', tiles: [[7, 6, 3]] })
    r.check('combat: elevation 3 still caps at +4 (not +6)', damageOf(gsE3, at(gsE3, 0), at(gsE3, 1)) === 9)
    // grove/ruin cover: −1 def
    const gsG = scene([
        { side: 0, cls: 'lancer', c: 7, r: 6 },
        { side: 1, cls: 'warden', c: 8, r: 6 },
    ], { phase: 'player', tiles: [[8, 6, 0, 'grove']] })
    r.check('combat: grove cover shaves 1 (6−2−1 = 3)', damageOf(gsG, at(gsG, 0), at(gsG, 1)) === 3 && terrDef({ terr: 'ruin' }) === 1)
    // range band: skirmisher [2,3] cannot stab adjacent, cannot snipe at 4
    const gsR = scene([
        { side: 1, cls: 'skirmisher', c: 7, r: 6 },
        { side: 0, cls: 'warden', c: 8, r: 6 },
        { side: 0, cls: 'vigil', c: 3, r: 6 },
    ])
    const s = at(gsR, 0)
    r.check('combat: skirmisher band [2,3] — no adjacent stab, no 4-snipe',
        !canAttack(gsR, s, at(gsR, 1)) && !canAttack(gsR, s, at(gsR, 2)))
    // kill: no counter, victim dies
    const gsK = scene([
        { side: 0, cls: 'warden', c: 7, r: 6 },
        { side: 1, cls: 'vigil', c: 8, r: 6, hp: 3 },
    ], { phase: 'player' })
    const resK = attack(gsK, 0, 1)
    r.check('combat: kill lands, no counter, victim down', resK.killed && !at(gsK, 1).alive && at(gsK, 1).hp === 0 && resK.counter === 0)
}

// ------------------------------------------------------------------ fog ------
{
    const gs = scene([
        { side: 0, cls: 'vigil', c: 2, r: 5 },          // sight 6
        { side: 1, cls: 'fighter', c: 4, r: 5 },        // dist 2 → seen
        { side: 1, cls: 'lancer', c: 14, r: 0 },        // far → unseen
    ])
    r.check('fog: own tile is seen by own side', visibleTo(gs, 0, 2, 5))
    r.check('fog: far corner is outside sight', !visibleTo(gs, 0, 14, 11))
    r.check('fog: nearby enemy remembered, distant enemy not',
        gs.lastSeen[0][1] && gs.lastSeen[0][1].c === 4 && gs.lastSeen[0][1].r === 5 && !gs.lastSeen[0][2])
    r.check('fog: hiddenFrom agrees with visibleTo', hiddenFrom(gs, 0, at(gs, 2)) === !visibleTo(gs, 0, 14, 0))
    // elevation widens sight: +1 per level on the unit's own tile
    const gsE = scene([
        { side: 0, cls: 'vigil', c: 2, r: 5 },
    ], { tiles: [[2, 5, 2]] })
    computeVision(gsE, 0)
    r.check('fog: elevation 2 widens vigil sight 6→8 (tile at dist 7 seen)',
        visibleTo(gsE, 0, 9, 5) && hexDist(2, 5, 9, 5) === 7)
    const gsF = scene([{ side: 0, cls: 'vigil', c: 2, r: 5 }])
    r.check('fog: on flat ground the same tile at dist 7 is NOT seen', !visibleTo(gsF, 0, 9, 5))
}

// ------------------------------------------------------------ turn flow -----
{
    const gs = scene([
        { side: 0, cls: 'warden', c: 1, r: 1 },
        { side: 1, cls: 'fighter', c: 7, r: 6 },
        { side: 1, cls: 'general', c: 12, r: 6 },
    ], { phase: 'player' })
    gs.cpuOrder = [1, 2]
    r.check('turn: endPlayerTurn flips to cpu, resets the beat', endPlayerTurn(gs) && gs.phase === 'cpu' && gs.cpuIdx === 0 && gs.cpuBeat === 0)
    r.check('turn: cpuStep waits out CPU_BEAT before acting', !cpuStep(gs) && gs.cpuBeat === 1)
    gs.cpuBeat = CPU_BEAT
    cpuStep(gs)
    r.check('turn: one enemy unit acts per beat', gs.cpuIdx === 1 && at(gs, 1).acted)
    let guard = 0
    while (gs.phase === 'cpu' && guard++ < 50) { gs.cpuBeat = CPU_BEAT; cpuStep(gs) }
    r.check('turn: drained warband hands back to the player, turn++',
        gs.phase === 'player' && gs.turn === 2 && gs.units.every((u) => !u.acted && !u.moved))
    r.check('turn: turn events bracket the phase',
        gs.events.some((e) => e.type === 'turn' && e.side === 1) && gs.events.some((e) => e.type === 'turn' && e.side === 0))
    // the stall law: MAX_TURNS is a loss of nerve, not a draw — it lands when
    // the cpu phase drains and the next player turn would begin
    const gsT = scene([{ side: 0, cls: 'warden', c: 1, r: 1 }], { phase: 'player', turn: MAX_TURNS })
    endPlayerTurn(gsT)
    gsT.cpuBeat = CPU_BEAT
    cpuStep(gsT)
    r.check('turn: turn MAX_TURNS ends the game as a loss', gsT.end === 'loss' && gsT.phase === 'over')
}

// ------------------------------------------------------------ win / loss -----
{
    // behead: the enemy general dies → win, even with the rest of the warband up
    const gs = scene([
        { side: 0, cls: 'warden', c: 7, r: 6 },
        { side: 1, cls: 'general', c: 8, r: 6, hp: 4 },
        { side: 1, cls: 'brute', c: 9, r: 6 },
    ], { phase: 'player' })
    const res = attack(gs, 0, 1)
    r.check('end: general killed → win, board over', res.killed && gs.end === 'win' && gs.phase === 'over' && at(gs, 2).alive)
    // wipe: the whole squad down → loss (triggered through the cpu act path)
    const gsL = scene([
        { side: 1, cls: 'brute', c: 8, r: 6 },
        { side: 0, cls: 'warden', c: 7, r: 6, hp: 1 },
    ])
    cpuActUnit(gsL, at(gsL, 0))
    r.check('end: squad wiped → loss, board over', gsL.end === 'loss' && gsL.phase === 'over')
}

// -------------------------------------------------- rung 3: mission data -----
{
    // one mission per law, well-formed rosters, distinct armies, full terrain
    const kinds = MISSIONS.map((m) => m.objective.kind).join()
    r.check('data: three missions, one per law (slay/survive/escort)',
        MISSIONS.length === 3 && kinds === 'slay,survive,escort')
    let rosterOk = true
    for (const m of MISSIONS) {
        if (!ARMIES[m.army]) rosterOk = false
        for (const cls of [...m.squad, ...ARMIES[m.army].roster]) if (!CLASSES[cls]) rosterOk = false
        if (!m.squad.includes('warden')) rosterOk = false
        if (m.objective.kind === 'survive' && !(m.objective.turns > 0)) rosterOk = false
        if (m.objective.kind === 'escort' &&
            !(m.exit && inBounds(m.exit.c, m.exit.r) && m.squad.includes(m.objective.cls))) rosterOk = false
        if (!m.name || !m.winLine || !m.loseLine) rosterOk = false
    }
    r.check('data: every mission fields a known roster, a warden, honest objective data', rosterOk)
    const sig = (roster) => [...roster].sort().join()
    const arms = Object.values(ARMIES).map((a) => sig(a.roster))
    r.check('data: the three armies are distinct', arms.length === 3 && new Set(arms).size === 3)
    let terrOk = true
    for (const t of ['plain', 'grove', 'ruin', 'marsh']) {
        const e = TERRAIN[t]
        if (!e || typeof e.def !== 'number' || typeof e.cost !== 'number' || typeof e.heal !== 'number') terrOk = false
    }
    r.check('data: terrain table covers every terr with def/cost/heal', terrOk &&
        TERRAIN.grove.def === 1 && TERRAIN.ruin.def === 1 && TERRAIN.plain.def === 0 && TERRAIN.marsh.def === 0 &&
        TERRAIN.grove.heal === 1 && TERRAIN.ruin.heal === 0 && TERRAIN.marsh.heal === 0 &&
        TERRAIN.plain.cost === 1 && TERRAIN.grove.cost === 1 && TERRAIN.ruin.cost === 1 && TERRAIN.marsh.cost === 2)
}

// -------------------------------------------------------- terrain: marsh -----
{
    // marsh costs 2: a mov-3 warden reaches the first marsh hex at cost 2 but
    // cannot cross a chained pair (2+2 = 4 > 3)
    const gs = scene([
        { side: 0, cls: 'warden', c: 7, r: 6 },
    ], { tiles: [[8, 6, 0, 'marsh'], [9, 6, 0, 'marsh']] })
    const land = reachable(gs, at(gs, 0))
    r.check('marsh: entering costs 2 — first hex at 2, chained pair out of reach',
        land.get(key(8, 6)) === 2 && !land.has(key(9, 6)))
    r.check('marsh: no cover — terrDef is 0 like plain', terrDef({ terr: 'marsh' }) === 0)
    // the damage math agrees: a strike INTO marsh shaves nothing
    const gsD = scene([
        { side: 0, cls: 'lancer', c: 7, r: 6 },
        { side: 1, cls: 'warden', c: 8, r: 6 },
    ], { phase: 'player', tiles: [[8, 6, 0, 'marsh']] })
    r.check('marsh: damage 6−2−0 = 4 (no cover shave)', damageOf(gsD, at(gsD, 0), at(gsD, 1)) === 4)
}

// --------------------------------------------------------- terrain: heal -----
{
    // groves mend at the START of the owner's turn: a wounded fighter on grove
    // ground heals when the cpu phase drains back to the player
    const gs = scene([
        { side: 0, cls: 'fighter', c: 7, r: 6, hp: 5 },
    ], { phase: 'player', tiles: [[7, 6, 0, 'grove']] })
    endPlayerTurn(gs)
    gs.cpuBeat = CPU_BEAT
    cpuStep(gs)   // empty cpu order drains → startPlayerTurn → side-0 heal
    r.check('heal: wounded fighter on grove mends 1 at turn start (5→6)',
        at(gs, 0).hp === 6 && gs.events.some((e) => e.type === 'heal' && e.id === 0 && e.amount === 1))
    // plain ground: no mend, no event
    const gsP = scene([
        { side: 0, cls: 'fighter', c: 7, r: 6, hp: 5 },
    ], { phase: 'player' })
    endPlayerTurn(gsP)
    gsP.cpuBeat = CPU_BEAT
    cpuStep(gsP)
    r.check('heal: plain ground mends nothing', at(gsP, 0).hp === 5 && !gsP.events.some((e) => e.type === 'heal'))
    // the cap: heals to maxHp and never past; full hp emits nothing
    const gsC = scene([
        { side: 0, cls: 'fighter', c: 7, r: 6, hp: 12 },   // maxHp 13
    ], { phase: 'player', tiles: [[7, 6, 0, 'grove']] })
    healAtTurnStart(gsC, 0)
    r.check('heal: mends to the cap (12→13), never past maxHp', at(gsC, 0).hp === 13)
    healAtTurnStart(gsC, 0)
    r.check('heal: full hp emits nothing', at(gsC, 0).hp === 13 &&
        gsC.events.filter((e) => e.type === 'heal').length === 1)
    // side 1 heals too — the warband mends at the top of ITS turn
    const gsE = scene([
        { side: 1, cls: 'brute', c: 7, r: 6, hp: 10 },   // maxHp 16
    ], { phase: 'player', tiles: [[7, 6, 0, 'grove']] })
    endPlayerTurn(gsE)
    r.check('heal: side 1 mends at endPlayerTurn (10→11)', at(gsE, 0).hp === 11)
}

// ----------------------------------------------------- objective: survive ----
{
    // hold the field for 12 turns: the win lands at the START of turn 13 —
    // turn 12 itself is still playing (the > is strict)
    const SURVIVE = { id: 'test-survive', name: 'TEST', objective: { kind: 'survive', turns: 12, title: 'x' } }
    const gs = scene([
        { side: 0, cls: 'warden', c: 1, r: 1 },
        { side: 1, cls: 'general', c: 12, r: 6 },
    ], { phase: 'player', turn: 11, mission: SURVIVE })
    endPlayerTurn(gs)
    gs.cpuBeat = CPU_BEAT
    cpuStep(gs)   // drains → startPlayerTurn → turn 12
    r.check('survive: turn 12 arrives, still playing (not yet the win)', gs.turn === 12 && gs.end === null)
    endPlayerTurn(gs)
    gs.cpuBeat = CPU_BEAT
    cpuStep(gs)   // → turn 13 → checkEnd fires the survive win
    r.check('survive: start of turn 13 (> 12) wins, board over', gs.end === 'win' && gs.phase === 'over')
}

// ----------------------------------------------------- objective: escort -----
{
    const ESCORT = MISSIONS[2]   // shrine: cart to exit (7,6)
    // win: the cart lands on the shrine tile through moveUnit
    const gs = scene([
        { side: 0, cls: 'cart', c: 6, r: 6 },
        { side: 1, cls: 'general', c: 12, r: 6 },
    ], { phase: 'player', mission: ESCORT })
    r.check('escort: cart mov 2 reaches the exit one step away', moveUnit(gs, 0, 7, 6))
    r.check('escort: cart on the shrine tile → win, board over', gs.end === 'win' && gs.phase === 'over')
    // loss: the cart breaks while the squad stands — chargeLost, squad alive.
    // The brain takes the strike: the cart is hp 2 (kill bonus dominates).
    const gsL = scene([
        { side: 0, cls: 'warden', c: 7, r: 5 },
        { side: 0, cls: 'cart', c: 7, r: 6, hp: 2 },
        { side: 1, cls: 'brute', c: 8, r: 6 },
    ], { mission: ESCORT })
    gsL.cpuOrder = [2]
    gsL.cpuBeat = CPU_BEAT
    cpuStep(gsL)   // the brute strikes the cart
    r.check('escort: cart broken → loss with the squad alive', gsL.end === 'loss' && gsL.phase === 'over' &&
        at(gsL, 0).alive && at(gsL, 1).alive === false)
    // the fielded guard: a hand-built scene with NO cart never insta-loses
    const gsN = scene([
        { side: 0, cls: 'warden', c: 7, r: 6 },
        { side: 1, cls: 'general', c: 12, r: 6 },
    ], { phase: 'player', mission: { id: 'test-escortless', objective: { kind: 'escort', cls: 'cart', title: 'x' }, exit: { c: 7, r: 6 } } })
    const moved = moveUnit(gsN, 0, 8, 6)
    r.check('escort: no cart fielded → the mission never insta-loses', moved && gsN.end === null)
}

// ------------------------------------------------- CPU brain: strikeThreat ---
{
    // no enemies → no threat, and friends never contribute
    const gs0 = scene([
        { side: 1, cls: 'fighter', c: 7, r: 6 },
        { side: 1, cls: 'warden', c: 0, r: 0 },
    ])
    r.check('threat: empty with no enemies (friends excluded)', strikeThreat(gs0, at(gs0, 0)).size === 0)
    // known value on flat ground: warden(atk6) at (7,3) threatens (7,4) for 6−def1 = 5
    const gs = scene([
        { side: 1, cls: 'fighter', c: 7, r: 6 },
        { side: 0, cls: 'warden', c: 7, r: 3 },
    ])
    const th = strikeThreat(gs, at(gs, 0))
    r.check('threat: flat-plain value is atk−def (5 at a ranged-off tile)', th.get(key(7, 4)) === 5 && th.get(key(7, 6)) > 0)
    r.check('threat: deterministic (two calls, identical map)',
        JSON.stringify([...strikeThreat(gs, at(gs, 0)).entries()].sort()) === JSON.stringify([...th.entries()].sort()))
    let bounded = true
    for (const k of th.keys()) {
        const c = k % COLS, rr = (k / COLS) | 0
        if (!gs.units.some((e) => e.alive && e.side !== 1 && hexDist(e.c, e.r, c, rr) <= CLASSES[e.cls].mov + CLASSES[e.cls].rng[1])) bounded = false
    }
    r.check('threat: every marked tile is inside enemy reach + band', bounded)
}

// ------------------------------------------- CPU brain: slice-1 laws afield ---
{
    // wounded preference: one scoring law, and the wounded lancer outscores
    // the healthy warden — dmg 6 vs hp 8 (+21 wounded) beats dmg 5 vs hp 19
    const gs = scene([
        { side: 1, cls: 'brute', c: 7, r: 6 },
        { side: 0, cls: 'warden', c: 8, r: 6 },          // healthy, hp 19
        { side: 0, cls: 'lancer', c: 6, r: 6, hp: 8 },   // wounded
    ])
    const b = at(gs, 0)
    cpuActUnit(gs, b)
    const atk = attacksIn(gs).pop()
    r.check('brain: prefers the wounded target (lancer, not warden)',
        atk && atk.def === 2 && atk.dmg === 6 && at(gs, 2).hp === 2 && at(gs, 1).hp === 19)
    // hold-fire floor: a trade that kills u for less than it takes is refused
    const gsH = scene([
        { side: 1, cls: 'fighter', c: 7, r: 6, hp: 3 },
        { side: 0, cls: 'brute', c: 8, r: 6 },
    ])
    cpuActUnit(gsH, at(gsH, 0))
    r.check('brain: hold-fire refuses a lethal trade (hp 3 vs brute)',
        attacksIn(gsH).length === 0 && at(gsH, 0).hp === 3 && at(gsH, 1).hp === 16)
    // ...and the SAME board with hp 13 takes the strike: the floor is the hp, not fear
    const gsH2 = scene([
        { side: 1, cls: 'fighter', c: 7, r: 6 },
        { side: 0, cls: 'brute', c: 8, r: 6 },
    ])
    cpuActUnit(gsH2, at(gsH2, 0))
    const atk2 = attacksIn(gsH2).pop()
    r.check('brain: healthy fighter takes the same strike (floor is hp-bound)',
        atk2 && atk2.def === 1 && atk2.dmg === 4 && at(gsH2, 1).hp === 12 && at(gsH2, 0).hp === 10)
    // slice 1: the ambush perch — an empty field sends the general to cover on high ground
    const gsP = scene([
        { side: 1, cls: 'general', c: 12, r: 6 },
    ], { tiles: [[11, 6, 1, 'grove']] })
    const g = at(gsP, 0)
    const resP = cpuActUnit(gsP, g)
    r.check('brain: ambush perch — general walks to the grove at elev 1',
        resP && resP.perch === true && g.c === 11 && g.r === 6)
    // slice 1: hunt by memory — no visible foe, fresh memory wins the step
    const gsM = scene([{ side: 1, cls: 'fighter', c: 7, r: 6 }])
    gsM.lastSeen[1][99] = { c: 2, r: 2, turn: 1 }
    const m = at(gsM, 0)
    const d0 = hexDist(m.c, m.r, 2, 2)
    cpuActUnit(gsM, m)
    r.check('brain: memory hunt — steps toward the last-seen mark', hexDist(m.c, m.r, 2, 2) < d0)
}

// --------------------------------------- CPU brain: threat-avoid movement ----
{
    // Score conformance for the step law, on a scene that forces the
    // distance-vs-threat trade: fighter F hunts a MEMORY mark (no foe visible;
    // the skirmisher S sits ≥6 tiles off, outside F's mov 4 + band 1, so no
    // strike option exists). The harness scans memory marks and keeps the
    // first where every closest landing tile is INSIDE S's threat cloud and a
    // safe tile sits exactly one step further — the point where −threat*4
    // (16) must beat one step of −d*10 (10). The brain's landing must then be
    // the safe tile; set THREAT_W to 0 and it lands on the hot tile instead,
    // outside the predicted jitter band. Prediction uses the sim's own hex
    // laws and threat map: s(k) = −d*10 + elev*2 + terrDef − threat*4.
    const gs = scene([
        { side: 1, cls: 'fighter', c: 7, r: 6 },         // 0: F — the mover
        { side: 0, cls: 'skirmisher', c: 13, r: 6 },     // 1: S — threat source, unattackable
    ])
    const f = at(gs, 0), s = at(gs, 1)
    const land = [...reachable(gs, f).keys()].filter((k) => k !== key(f.c, f.r))
    const th = strikeThreat(gs, f)
    const threatAt = (k) => th.get(k) ?? 0
    const score = (k, m) => -hexDist(k % COLS, (k / COLS) | 0, m.c, m.r) * 10
        + gs.tiles[k].elev * 2 + terrDef(gs.tiles[k]) - threatAt(k) * 4
    // find the mark: closest tiles all hot (threat ≥ 3), a safe tile one step out
    let mark = null
    outer:
    for (let rr = 0; rr < ROWS; rr++) for (let c = 0; c < COLS; c++) {
        if (hexDist(c, rr, f.c, f.r) < 5 || hexDist(c, rr, f.c, f.r) > 7) continue
        if (unitAt(gs, c, rr)) continue
        const m = { c, r: rr }
        const ds = land.map((k) => hexDist(k % COLS, (k / COLS) | 0, c, rr))
        const dmin = Math.min(...ds)
        const closest = land.filter((k) => ds[land.indexOf(k)] === dmin)
        const allHot = closest.every((k) => threatAt(k) >= 3)
        const safeOneOut = land.some((k) => ds[land.indexOf(k)] === dmin + 1 && threatAt(k) === 0)
        if (allHot && safeOneOut) { mark = m; break outer }
    }
    if (hexDist(f.c, f.r, s.c, s.r) < 6 || strikeReach(gs, f, s.c, s.r) < 2) {
        r.skip('threat-avoid movement', 'scene geometry drifted (threat source attackable)')
    } else if (visibleTo(gs, 1, s.c, s.r)) {
        r.skip('threat-avoid movement', 'threat source visible — memory branch would not run')
    } else if (!mark) {
        r.skip('threat-avoid movement', 'no mark forces the distance-vs-threat trade — question not askable')
    } else {
        gs.lastSeen[1][99] = { c: mark.c, r: mark.r, turn: 1 }
        const ds = land.map((k) => hexDist(k % COLS, (k / COLS) | 0, mark.c, mark.r))
        const dmin = Math.min(...ds)
        const d0 = hexDist(f.c, f.r, mark.c, mark.r)
        cpuActUnit(gs, f)
        const k = key(f.c, f.r)
        const best = Math.max(...land.map((kk) => score(kk, mark)))
        const got = score(k, mark)
        r.check('threat-avoid: pays one step of distance to shed threat (step-law optimum)',
            attacksIn(gs).length === 0 && hexDist(f.c, f.r, mark.c, mark.r) === dmin + 1 &&
            threatAt(k) === 0 && got >= best - 0.5,
            `landed threat ${threatAt(k)} at d ${dmin}+1, score ${got} vs best ${best}`)
    }
}

// ------------------------------------------- CPU brain: bodyguard intercept ---
{
    // Brute B (hp 2 — any strike with a counter ≥ 2 is hold-fire refused) sits
    // beside a SEEN warden C but must intercept the lancer I that walked within
    // 2 of its general G: the intercept IS the objective, and the step law is
    // distance-to-intruder.
    const gs = scene([
        { side: 1, cls: 'general', c: 12, r: 6 },        // 0: G
        { side: 1, cls: 'brute', c: 12, r: 9, hp: 2 },   // 1: B — the mover
        { side: 0, cls: 'lancer', c: 13, r: 4 },         // 2: I — the intruder (dist 2 to G, 5 to B)
        { side: 0, cls: 'warden', c: 10, r: 8 },         // 3: C — seen, closer to B, strike refused
    ])
    const g = at(gs, 0), b = at(gs, 1), i = at(gs, 2), c = at(gs, 3)
    const dIG = hexDist(i.c, i.r, g.c, g.r)
    const land = reachable(gs, b)
    const dStart = hexDist(b.c, b.r, i.c, i.r)
    if (dIG > 2) {
        r.skip('bodyguard intercept', 'intruder not within 2 of the general — scene drifted')
    } else if (strikeReach(gs, b, i.c, i.r) < 2) {
        r.skip('bodyguard intercept', 'brute could strike the intruder — scene drifted')
    } else if (!visibleTo(gs, 1, c.c, c.r)) {
        r.skip('bodyguard intercept', 'decoy warden not seen — scene drifted')
    } else {
        const dmin = Math.min(...[...land.keys()].map((k) => hexDist(k % COLS, (k / COLS) | 0, i.c, i.r)))
        cpuActUnit(gs, b)
        r.check('bodyguard: ignores the closer seen warden, closes on the intruder',
            attacksIn(gs).length === 0 && hexDist(b.c, b.r, i.c, i.r) === dmin && dmin < dStart &&
            hexDist(b.c, b.r, c.c, c.r) >= 2,
            `dI ${dStart}→${hexDist(b.c, b.r, i.c, i.r)} (min ${dmin}), dC ${hexDist(b.c, b.r, c.c, c.r)}`)
    }
}

// -------------------------------------------- CPU brain: general retreat ------
{
    // General G at hp 7 stands under a 3-damage skirmisher threat (≥ hp−4)
    // with no strike available (the skirmisher sits 6 away, outside G's
    // mov 4 + band 1 reach). The law: retreat to the safest landable tile.
    const gs = scene([
        { side: 1, cls: 'general', c: 6, r: 6, hp: 7 },  // 0: G
        { side: 0, cls: 'skirmisher', c: 12, r: 6 },     // 1: S — 6 tiles east
    ])
    const g = at(gs, 0), s = at(gs, 1)
    const th = strikeThreat(gs, g)
    const thStart = th.get(key(g.c, g.r)) ?? 0
    const land = reachable(gs, g)
    if (thStart < g.hp - 4) {
        r.skip('general retreat', 'threat under the hp−4 floor — scene drifted')
    } else if (strikeReach(gs, g, s.c, s.r) < 2) {
        r.skip('general retreat', 'general could strike the skirmisher — scene drifted')
    } else {
        const res = cpuActUnit(gs, g)
        const thEnd = th.get(key(g.c, g.r)) ?? 0
        r.check('retreat: badly threatened general withdraws to safer ground',
            res && res.retreat === true && attacksIn(gs).length === 0 &&
            (g.c !== 6 || g.r !== 6) && thEnd < thStart,
            `threat ${thStart}→${thEnd}`)
    }
}

// ------------------------------------------------ rung 4: freight doctrine ---
{
    // HAUL — the data layer: makeGame stamps the shrine's exit onto the cart
    // as a unit property. Seeds 3/4/5 walk ambush/ford/shrine (seed % 3).
    const gShrine = makeGame(5)
    const cartS = gShrine.units.find((u) => u.cls === 'cart')
    const gSlay = makeGame(3), gFord = makeGame(4)
    r.check('freight: the shrine cart carries the exit as its goal',
        !!cartS && !!cartS.goal && cartS.goal.c === MISSIONS[2].exit.c && cartS.goal.r === MISSIONS[2].exit.r,
        JSON.stringify(cartS && cartS.goal))
    r.check('freight: no goal outside the shrine mission',
        gSlay.units.every((u) => !u.goal) && gFord.units.every((u) => !u.goal))

    // HAUL A/B — one board, two carts: one carries the goal, one does not.
    // The foe sits 6 due north (outside the cart's sight 2, so no memory):
    // the goal-less cart probes north, the goal-carrying cart hauls south.
    // Distances re-derived with the sim's own hex laws; SKIP loudly on drift.
    const GOAL = { c: 7, r: 9 }, FOE = { c: 7, r: 0 }
    const dGoal0 = hexDist(7, 6, GOAL.c, GOAL.r), dFoe0 = hexDist(7, 6, FOE.c, FOE.r)
    if (dGoal0 !== 3 || dFoe0 !== 6) {
        r.skip('haul A/B', `geometry drifted: dGoal ${dGoal0}, dFoe ${dFoe0}`)
    } else {
        const gsA = scene([
            { side: 0, cls: 'cart', c: 7, r: 6, goal: { ...GOAL } },
            { side: 1, cls: 'brute', c: FOE.c, r: FOE.r },
        ])
        const gsB = scene([
            { side: 0, cls: 'cart', c: 7, r: 6 },
            { side: 1, cls: 'brute', c: FOE.c, r: FOE.r },
        ])
        cpuActUnit(gsA, at(gsA, 0))
        cpuActUnit(gsB, at(gsB, 0))
        const a = at(gsA, 0), b = at(gsB, 0)
        const dGoalA = hexDist(a.c, a.r, GOAL.c, GOAL.r), dFoeA = hexDist(a.c, a.r, FOE.c, FOE.r)
        const dGoalB = hexDist(b.c, b.r, GOAL.c, GOAL.r), dFoeB = hexDist(b.c, b.r, FOE.c, FOE.r)
        r.check('haul: the goal-carrying cart steps toward its goal',
            dGoalA < dGoal0 && dFoeA >= dFoe0, `dGoal ${dGoal0}→${dGoalA}, dFoe ${dFoe0}→${dFoeA}`)
        r.check('haul: the goal-less cart ignores the goal tile and probes the foe',
            dFoeB < dFoe0 && dGoalB >= dGoal0, `dFoe ${dFoe0}→${dFoeB}, dGoal ${dGoal0}→${dGoalB}`)
    }

    // SCREEN — the strike bonus: a foe within 2 of the cart is the freight's
    // intruder and earns the bodyguard's +20. The wounded fighter (hp 7,
    // value 0) outscores the healthy skirmisher (value +6) ONLY with the
    // bonus — 63 vs 66 without it, 83 vs 66 with it. Ids differ between the
    // two scenes (the cart shifts them), so the hit is read back by class.
    const gsA = scene([
        { side: 0, cls: 'cart', c: 7, r: 6 },
        { side: 0, cls: 'warden', c: 5, r: 6 },
        { side: 1, cls: 'fighter', c: 6, r: 6, hp: 7 },      // intruder: dist 1 to cart
        { side: 1, cls: 'skirmisher', c: 5, r: 9 },            // richer decoy, dist 3 to cart
    ])
    const gsB = scene([
        { side: 0, cls: 'warden', c: 5, r: 6 },
        { side: 1, cls: 'fighter', c: 6, r: 6, hp: 7 },
        { side: 1, cls: 'skirmisher', c: 5, r: 9 },
    ])
    const wA = at(gsA, 1), fi = freightIntruder(gsA, wA)
    if (!fi || fi.cls !== 'fighter') {
        r.skip('freight screen strike', 'no fighter intruder at the cart — scene drifted')
    } else if (hexDist(5, 9, 7, 6) <= 2) {
        r.skip('freight screen strike', 'the decoy is also at the cart — scene drifted')
    } else if (strikeReach(gsA, wA, fi.c, fi.r) > 2 || strikeReach(gsA, wA, 5, 9) > 3) {
        r.skip('freight screen strike', 'the warden cannot reach both targets — scene drifted')
    } else {
        cpuActUnit(gsA, wA)
        cpuActUnit(gsB, at(gsB, 0))
        const hitA = attacksIn(gsA).find((e) => e.att === wA.id)
        const hitB = attacksIn(gsB).find((e) => e.att === 0)
        const clsA = hitA && gsA.units.find((u) => u.id === hitA.def)?.cls
        const clsB = hitB && gsB.units.find((u) => u.id === hitB.def)?.cls
        r.check('freight screen: the intruder at the cart wins the strike', clsA === 'fighter',
            `struck ${clsA}`)
        r.check('freight screen: without the cart the richer target wins', clsB === 'skirmisher',
            `struck ${clsB}`)
    }

    // SCREEN movement — symmetry with the bodyguard intercept: a foe at the
    // cart pulls the guard even past a closer seen decoy. Brute B (hp 2 —
    // hold-fire refuses any strike that trades) closes on the intruder I,
    // ignoring the decoy D one step away.
    const gs = scene([
        { side: 0, cls: 'cart', c: 7, r: 6 },
        { side: 0, cls: 'brute', c: 10, r: 8, hp: 2 },
        { side: 1, cls: 'fighter', c: 6, r: 6 },              // I — intruder, dist 1 to cart
        { side: 1, cls: 'fighter', c: 11, r: 8 },             // D — decoy, dist 1 to B
    ])
    const b = at(gs, 1), i = at(gs, 2), d = at(gs, 3)
    const dI0 = hexDist(b.c, b.r, i.c, i.r), dD0 = hexDist(b.c, b.r, d.c, d.r)
    const land = reachable(gs, b)
    const dmin = Math.min(...[...land.keys()].map((k) => hexDist(k % COLS, (k / COLS) | 0, i.c, i.r)))
    if (dI0 <= CLASSES.brute.mov + CLASSES.brute.rng[1]) {
        r.skip('freight screen move', 'the brute could strike the intruder — scene drifted')
    } else if (!visibleTo(gs, 0, d.c, d.r) || dD0 >= dI0) {
        r.skip('freight screen move', 'decoy not seen or not closer — scene drifted')
    } else {
        cpuActUnit(gs, b)
        r.check('freight screen: ignores the closer decoy, closes on the intruder at the cart',
            attacksIn(gs).length === 0 && hexDist(b.c, b.r, i.c, i.r) === dmin && dmin < dI0 &&
            hexDist(b.c, b.r, d.c, d.r) > dD0,
            `dI ${dI0}→${hexDist(b.c, b.r, i.c, i.r)} (min ${dmin}), dD ${dD0}→${hexDist(b.c, b.r, d.c, d.r)}`)
    }

    // screensFreight — the lane geometry, pinned directly (exported): a tile
    // screens when it is nearer the cart than a SEEN foe and on the lane.
    const geo = scene([
        { side: 0, cls: 'cart', c: 7, r: 6 },
        { side: 0, cls: 'warden', c: 9, r: 6 },               // watcher, sight 3
        { side: 1, cls: 'fighter', c: 10, r: 6 },              // foe, dist 3 from the cart
    ])
    const w = at(geo, 1), cart = at(geo, 0)
    if (!visibleTo(geo, 0, 10, 6)) {
        r.skip('screensFreight geometry', 'the watcher cannot see the foe — scene drifted')
    } else {
        r.check('screensFreight: ownFreight finds the cart for pawns, never for the cart',
            ownFreight(geo, w) === cart && ownFreight(geo, cart) === null)
        r.check('screensFreight: lane tiles between a seen foe and the cart screen',
            screensFreight(geo, w, 8, 6) && screensFreight(geo, w, 9, 6))
        r.check('screensFreight: a nearer-but-off-lane tile does not screen',
            !screensFreight(geo, w, 7, 8))
        const geo2 = scene([
            { side: 0, cls: 'cart', c: 7, r: 6 },
            { side: 0, cls: 'warden', c: 7, r: 9 },            // sight 3 — foe 6 away, unseen
            { side: 1, cls: 'fighter', c: 10, r: 6 },
        ])
        r.check('screensFreight: an unseen foe screens nothing',
            !visibleTo(geo2, 0, 10, 6) && !screensFreight(geo2, at(geo2, 1), 8, 6))
        const geo3 = scene([
            { side: 0, cls: 'warden', c: 9, r: 6 },
            { side: 1, cls: 'fighter', c: 10, r: 6 },
        ])
        r.check('screensFreight: no cart fielded → nothing to screen',
            !screensFreight(geo3, at(geo3, 0), 9, 6) && !screensFreight(geo, cart, 8, 6))
    }
}

// ------------------------------------------------- rung 5: blood memory ---
{
    // A fresh game carries two empty maps — the memory is per-game state.
    const fresh = makeGame(5)
    r.check('blood: a fresh game carries two empty maps',
        Array.isArray(fresh.blood) && fresh.blood.length === 2 &&
        fresh.blood[0].size === 0 && fresh.blood[1].size === 0)

    // RECORD — the player's strike law: a kill stamps the dead unit's tile on
    // the dead unit's OWN side's map. The fighter falls at (7,6): side 1's
    // map learns it, side 0's stays blank (the winner learned nothing). The
    // far cart keeps the squad alive so the game does not end mid-pin.
    const gs = scene([
        { side: 0, cls: 'warden', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 7, r: 6, hp: 1 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
    ], { phase: 'player' })
    const res = attack(gs, 0, 1)
    if (!res || !res.killed) {
        r.skip('blood record (player kill)', 'the strike did not land — scene drifted')
    } else {
        r.check('blood: a kill stains the losing side',
            gs.blood[1].get(key(7, 6)) === 1 && gs.blood[0].size === 0,
            `blood1 ${JSON.stringify([...gs.blood[1]])}, blood0 ${gs.blood[0].size}`)
    }

    // RECORD — the counter-kill: the player's strike dies on the counter.
    // The hp-2 lancer strikes the warden (dmg 4, warden lives) and the
    // counter (floor((6−1)/2) = 2) kills it: side 0's map learns (6,6).
    const gs2 = scene([
        { side: 0, cls: 'lancer', c: 6, r: 6, hp: 2 },
        { side: 1, cls: 'warden', c: 7, r: 6 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
    ], { phase: 'player' })
    const res2 = attack(gs2, 0, 1)
    r.check('blood: a counter-kill stains the striking side',
        !!res2 && res2.killed === false && res2.counter === 2 &&
        !at(gs2, 0).alive && gs2.blood[0].get(key(6, 6)) === 1 && gs2.blood[1].size === 0,
        `counter ${res2 && res2.counter}, blood0 ${JSON.stringify([...gs2.blood[0]])}`)

    // RECORD — the CPU strike law: the warband's kill stamps side 0's map.
    // The brute (atk 7) finishes the hp-1 fighter at (6,6); the far cart
    // again keeps the squad alive.
    const gs3 = scene([
        { side: 1, cls: 'brute', c: 7, r: 6 },
        { side: 0, cls: 'fighter', c: 6, r: 6, hp: 1 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
    ])
    cpuActUnit(gs3, at(gs3, 0))
    r.check('blood: a CPU kill stains the losing side',
        !at(gs3, 1).alive && gs3.blood[0].get(key(6, 6)) === 1 && gs3.blood[1].size === 0,
        `blood0 ${JSON.stringify([...gs3.blood[0]])}`)

    // ZONES — the geometry, pinned directly (exported). Two single deaths
    // flanking a tile stain ONLY that tile: the flanks hold one death each
    // (below BLOOD_N), the middle holds both.
    const geo = scene([
        { side: 1, cls: 'lancer', c: 5, r: 6 },
        { side: 0, cls: 'cart', c: 12, r: 6 },
    ])
    geo.blood[1].set(key(9, 6), 1)
    geo.blood[1].set(key(11, 6), 1)
    const z1 = bloodZones(geo, 1)
    r.check('blood zones: flanking deaths stain exactly the tile between',
        z1.size === 1 && z1.has(key(10, 6)), JSON.stringify([...z1]))
    const geo2 = scene([{ side: 1, cls: 'lancer', c: 5, r: 6 }])
    geo2.blood[1].set(key(10, 6), 1)
    r.check('blood zones: a lone death stains nothing (threshold)',
        bloodZones(geo2, 1).size === 0)
    const geo3 = scene([{ side: 1, cls: 'lancer', c: 5, r: 6 }])
    geo3.blood[1].set(key(7, 6), 2)
    const want = new Set([key(7, 6), ...neighbors(7, 6).map((p) => key(p.c, p.r))])
    const z3 = bloodZones(geo3, 1)
    r.check('blood zones: a double death stains the tile and its ring',
        z3.size === want.size && [...want].every((k) => z3.has(k)),
        `zones ${z3.size}, want ${want.size}`)
    r.check('blood zones: the maps never mix sides',
        bloodZones(geo, 0).size === 0 && geo.blood[1].size === 2)

    // AVOIDANCE A/B — the decision the memory buys. One board, one lancer,
    // one far cart (the probe target at d7: out of strike reach, unseen; its
    // reach brushes threat onto the corridor tile alone). Clean ground: the
    // lancer takes the unique best step (10,6), d2 from the target. Stained:
    // deaths at (9,6)+(11,6) zone (10,6) and the lancer steps aside to the
    // clean high tile (9,6). Geometry re-derived with the sim's own hex
    // laws; SKIP loudly on drift.
    const L = { c: 5, r: 6 }, T = { c: 12, r: 6 }
    const dLT = hexDist(L.c, L.r, T.c, T.r)
    const stain = (g) => { g.blood[1].set(key(9, 6), 1); g.blood[1].set(key(11, 6), 1) }
    const mkAB = (opts) => scene([
        { side: 1, cls: 'lancer', c: L.c, r: L.r },
        { side: 0, cls: 'cart', c: T.c, r: T.r },
    ], { tiles: [[9, 6, 1]], ...opts })
    if (dLT !== 7) {
        r.skip('blood A/B', `geometry drifted: dLT ${dLT}`)
    } else {
        const gsA = mkAB()
        if (visibleTo(gsA, 1, T.c, T.r)) {
            r.skip('blood A/B', 'the cart is in lancer sight — scene drifted')
        } else if (strikeReach(gsA, at(gsA, 0), T.c, T.r) <= CLASSES.lancer.rng[1]) {
            r.skip('blood A/B', 'the lancer can reach the cart — scene drifted')
        } else {
            cpuActUnit(gsA, at(gsA, 0))
            const a = at(gsA, 0)
            r.check('blood A/B: clean ground — the lancer closes the distance',
                a.c === 10 && a.r === 6 && attacksIn(gsA).length === 0,
                `landed (${a.c},${a.r})`)
        }
        const gsB = mkAB()
        stain(gsB)
        const zB = bloodZones(gsB, 1)
        if (zB.size !== 1 || !zB.has(key(10, 6))) {
            r.skip('blood A/B stained', `zone geometry drifted: ${JSON.stringify([...zB])}`)
        } else {
            cpuActUnit(gsB, at(gsB, 0))
            const b = at(gsB, 0)
            r.check('blood A/B: stained ground — the lancer steps aside',
                b.c === 9 && b.r === 6 && attacksIn(gsB).length === 0,
                `landed (${b.c},${b.r})`)
        }
        // URGENCY — near the clock the aversion fades (×0.25): the stained
        // shortcut wins again, because the world must resolve.
        const gsC = mkAB({ turn: MAX_TURNS - 10 })
        stain(gsC)
        if (gsC.turn <= MAX_TURNS - 12) {
            r.skip('blood urgency', 'turn no longer past the fade line — scene drifted')
        } else {
            cpuActUnit(gsC, at(gsC, 0))
            const cc = at(gsC, 0)
            r.check('blood: near the clock the aversion fades — the shortcut wins',
                cc.c === 10 && cc.r === 6 && attacksIn(gsC).length === 0,
                `landed (${cc.c},${cc.r})`)
        }
    }

    // HASH — blood rides the state hash: same board, stained ≠ clean.
    const gH = scene([{ side: 0, cls: 'warden', c: 7, r: 6 }])
    const hBefore = stateHash(gH)
    gH.blood[0].set(key(7, 6), 1)
    r.check('hash: blood memory rides the state hash', stateHash(gH) !== hBefore)
}

// ------------------------------------------- rung 4: shrine winnability ------
{
    // The doctrine's promise, measured: escort seeds (seed % 3 === 2) are
    // winnable CPU-vs-CPU. Before the freight doctrine the self-play squad
    // went 1 win in 20 on this batch (the cart wandered and broke); with
    // haul + screen it wins the majority. Pinned as a floor with headroom —
    // a regression to "the cart always breaks" turns this red.
    // Rung 5 re-measure: blood memory is neutral within noise — this batch
    // 9/20 with blood, 67-game batch 26/67 with vs 29/67 without (0.7σ).
    let wins = 0, stalls = 0, games = 0
    for (let seed = 2000; seed < 2060; seed++) {
        if (seed % 3 !== 2) continue
        games++
        const gs = makeGame(seed)
        let n = 0
        while (!gs.end && n < 20000) { autoStep(gs); n++ }
        if (!gs.end) stalls++
        else if (gs.end === 'win') wins++
    }
    r.check('shrine: escort is winnable self-play (haul + screen doctrine)',
        games === 20 && stalls === 0 && wins >= 7, `win ${wins}/${games}, stall ${stalls}`)
}

// ------------------------------- rung 6: the wounded fall back --------------
{
    // The pacing law (#6237 item 5), measured: without it combat is a grind
    // to the last man — on the ford the squad's survivors ran 0.2 against the
    // marauders' 2.2. The law reads UNITS only, like every law here: a unit
    // at a third of its hp or less stops trading blood. The veto (in
    // strikeScore) refuses the strikes that would bleed it; the kill is
    // always taken; with no strike taken the unit falls back to the safest
    // ground it can reach — distance from the threat paid, threat shunned
    // with the general's own weight, groves preferred, cover and height
    // breaking ties, blood ground shunned. A living general on EITHER banner
    // anchors the field and the whole law yields (the battle turns on the
    // head); near the clock it yields too (the world must resolve); duty
    // outranks self-preservation (the hauling courier hauls, the bodyguard
    // screens); and a unit already on the safest ground HOLDS it — in HOLD
    // THE FORD, holding is the objective. No win rule, deployment count or
    // damage curve is touched: the law only changes what the brain does with
    // the rules it already has.
    //
    // Wounded := hp·3 ≤ maxHp. The scene hp values sit on exact boundaries —
    // lancer 4/15, vigil 4/13, skirmisher 4/12, cart 2/8 wounded; 15/15,
    // 13/13, 3/8 not. Every distance is re-derived with the sim's own hex
    // laws; a scene that drifted SKIPs loudly.
    const wounded = (cls, hp) => hp * 3 <= CLASSES[cls].hp

    // ---- the veto: the wounded refuse a bleeding trade ----
    {
        // A wounded lancer (4/15) next to a full fighter: the trade pays dmg
        // 5 for counter 2 — refused. With no strike taken, the unit falls
        // back instead: both halves of the law in one scene.
        const gs = scene([
            { side: 0, cls: 'lancer', c: 8, r: 6, hp: 4 },
            { side: 1, cls: 'fighter', c: 7, r: 6 },
        ])
        if (hexDist(8, 6, 7, 6) !== 1 || !wounded('lancer', 4)) {
            r.skip('rung 6: veto', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 0))
            r.check('rung 6: the wounded refuse a bleeding trade — and fall back',
                res.fallback === true && attacksIn(gs).length === 0 && at(gs, 0).hp === 4,
                `res=${JSON.stringify(res)}`)
        }
    }
    {
        // Control: the healthy lancer (15/15) takes the same trade.
        const gs = scene([
            { side: 0, cls: 'lancer', c: 8, r: 6 },
            { side: 1, cls: 'fighter', c: 7, r: 6 },
        ])
        if (hexDist(8, 6, 7, 6) !== 1 || wounded('lancer', CLASSES.lancer.hp)) {
            r.skip('rung 6: veto control', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 0))
            r.check('rung 6: the healthy do not — the trade is taken',
                res.dmg === 5 && at(gs, 1).hp === 8 && at(gs, 0).hp === 13,
                `res=${JSON.stringify(res)}`)
        }
    }
    {
        // The kill is always taken — offence is still defence: the fighter
        // at 3 hp dies to the strike, and the dead deal no counter.
        const gs = scene([
            { side: 0, cls: 'lancer', c: 8, r: 6, hp: 4 },
            { side: 1, cls: 'fighter', c: 7, r: 6, hp: 3 },
        ])
        if (hexDist(8, 6, 7, 6) !== 1 || !wounded('lancer', 4)) {
            r.skip('rung 6: kill', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 0))
            r.check('rung 6: the kill is always taken — no counter from the dead',
                res.killed === true && res.counter === 0 && !at(gs, 1).alive && at(gs, 0).hp === 4,
                `res=${JSON.stringify(res)}`)
        }
    }
    {
        // The counter-0 kite: the wounded skirmisher (4/12) shoots from
        // range 2 — outside the fighter's band — so no counter can answer.
        // A shot that cannot bleed the shooter is always taken.
        const gs = scene([
            { side: 0, cls: 'skirmisher', c: 5, r: 6, hp: 4 },
            { side: 1, cls: 'fighter', c: 7, r: 6 },
        ])
        if (hexDist(5, 6, 7, 6) !== 2 || !wounded('skirmisher', 4)) {
            r.skip('rung 6: kite', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 0))
            r.check('rung 6: a counter-0 shot is always taken — the kite holds',
                res.dmg === 4 && res.counter === 0 && at(gs, 1).hp === 9 && at(gs, 0).hp === 4,
                `res=${JSON.stringify(res)}`)
        }
    }
    {
        // THE ANCHOR: a living general on either banner turns the battle on
        // its head — the veto yields. The same board as the first pin plus a
        // general the lancer cannot reach (d 7, mov 5): the wounded lancer
        // now takes the trade it refused at turn 1.
        const gs = scene([
            { side: 0, cls: 'lancer', c: 8, r: 6, hp: 4 },
            { side: 1, cls: 'fighter', c: 7, r: 6 },
            { side: 1, cls: 'general', c: 12, r: 11 },
        ])
        if (hexDist(8, 6, 7, 6) !== 1 || !wounded('lancer', 4)
            || strikeReach(gs, at(gs, 0), 12, 11) <= 1) {
            r.skip('rung 6: anchor veto', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 0))
            r.check('rung 6: a living general anchors the field — the veto yields',
                res.dmg === 5 && at(gs, 1).hp === 8 && at(gs, 0).hp === 2,
                `res=${JSON.stringify(res)}`)
        }
    }

    // ---- the fall back: no strike taken ⇒ run for safer ground ----
    {
        // A wounded vigil (4/13) with a fighter at exactly its sight range —
        // visible, but beyond the fighter's reach (mov 4 + band 1 = 5). No
        // strike is possible, so the unit falls back: the distance from the
        // threat grows.
        const gs = scene([
            { side: 0, cls: 'vigil', c: 2, r: 6, hp: 4 },
            { side: 1, cls: 'fighter', c: 8, r: 6 },
        ])
        if (hexDist(2, 6, 8, 6) !== CLASSES.vigil.sight || !wounded('vigil', 4)) {
            r.skip('rung 6: fall back', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 0))
            const u = at(gs, 0)
            r.check('rung 6: the wounded fall back to safer ground',
                res.fallback === true && hexDist(u.c, u.r, 8, 6) > CLASSES.vigil.sight,
                `landed (${u.c},${u.r}), res=${JSON.stringify(res)}`)
        }
    }
    {
        // Control: the healthy vigil (13/13) advances on the seen foe —
        // self-preservation is a wounded man's law only.
        const gs = scene([
            { side: 0, cls: 'vigil', c: 2, r: 6 },
            { side: 1, cls: 'fighter', c: 8, r: 6 },
        ])
        if (hexDist(2, 6, 8, 6) !== CLASSES.vigil.sight || wounded('vigil', CLASSES.vigil.hp)) {
            r.skip('rung 6: fall back control', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 0))
            const u = at(gs, 0)
            r.check('rung 6: the healthy advance — no fall back',
                !res.fallback && res.moved === true && hexDist(u.c, u.r, 8, 6) <= CLASSES.vigil.sight,
                `landed (${u.c},${u.r}), res=${JSON.stringify(res)}`)
        }
    }
    {
        // Fog-honest: the threat it flees is a SEEN foe, else the freshest
        // memory. The fighter is out of sight (d 10 > 6) — the wounded vigil
        // still flees the ground it remembers.
        const gs = scene([
            { side: 0, cls: 'vigil', c: 2, r: 6, hp: 4 },
            { side: 1, cls: 'fighter', c: 12, r: 6 },
        ])
        gs.lastSeen[0][99] = { c: 8, r: 6, turn: 1 }
        if (hexDist(2, 6, 12, 6) !== 10 || hexDist(2, 6, 12, 6) <= CLASSES.vigil.sight
            || !wounded('vigil', 4)) {
            r.skip('rung 6: memory', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 0))
            const u = at(gs, 0)
            r.check('rung 6: the wounded flee the freshest memory — fog-honest',
                res.fallback === true && hexDist(u.c, u.r, 8, 6) > 6,
                `landed (${u.c},${u.r}), res=${JSON.stringify(res)}`)
        }
    }
    {
        // HOLD: a unit already on the safest ground holds it — in HOLD THE
        // FORD, holding IS the objective. The corner (0,0) on a grove, the
        // threat remembered at (0,8): rows diverge in cube space, so every
        // tile on row 0 sits at distance 8 from the mark — the grove (+8)
        // and its cover (+2) make the corner the unique argmax by a margin
        // the seeded jitter (≤ 0.5) cannot flip. The score is re-derived
        // here with the sim's own laws; drift SKIPs loudly.
        const gs = scene([
            { side: 0, cls: 'vigil', c: 0, r: 0, hp: 4 },
            { side: 1, cls: 'fighter', c: 14, r: 11 },
        ], { tiles: [[0, 0, 0, 'grove']] })
        gs.lastSeen[0][99] = { c: 0, r: 8, turn: 1 }
        const u = at(gs, 0)
        const threat = strikeThreat(gs, u)
        const zones = bloodZones(gs, 0)
        let top = null, second = null
        for (const k of reachable(gs, u).keys()) {
            const t = gs.tiles[k]
            const s = hexDist(k % COLS, (k / COLS) | 0, 0, 8) * 6 - (threat.get(k) ?? 0) * 10
                + (t.terr === 'grove' ? 8 : 0) + t.elev * 2 + terrDef(t) * 2
                - (zones.has(k) ? 12 : 0)
            if (!top || s > top.s) { second = top; top = { k, s } }
            else if (!second || s > second.s) second = { k, s }
        }
        if (hexDist(0, 0, 0, 8) !== 8 || hexDist(0, 0, 14, 11) <= CLASSES.vigil.sight
            || !wounded('vigil', 4) || !top || top.k !== key(0, 0) || top.s - second.s <= 0.5) {
            r.skip('rung 6: hold', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, u)
            r.check('rung 6: a unit already on the safest ground holds it',
                res.held === true && u.c === 0 && u.r === 0 && u.acted === true,
                `argmax ${top.s} vs ${second?.s}, res=${JSON.stringify(res)}`)
        }
    }
    {
        // THE ANCHOR, fall-back side: the wounded vigil of the fall-back pin
        // plus a general far out of its reach (this pins the anchor, not a
        // strike): the law yields and the vigil advances on the seen foe.
        const gs = scene([
            { side: 0, cls: 'vigil', c: 2, r: 6, hp: 4 },
            { side: 1, cls: 'fighter', c: 8, r: 6 },
            { side: 1, cls: 'general', c: 12, r: 11 },
        ])
        if (hexDist(2, 6, 8, 6) !== CLASSES.vigil.sight || !wounded('vigil', 4)
            || strikeReach(gs, at(gs, 0), 12, 11) <= 1) {
            r.skip('rung 6: anchor fall back', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 0))
            r.check('rung 6: a living general anchors the field — the fall back yields',
                !res.fallback && res.moved === true && attacksIn(gs).length === 0,
                `res=${JSON.stringify(res)}`)
        }
    }

    // ---- the clock: near it the world must resolve ----
    {
        // Turn 49 — the first turn past MAX_TURNS−12: the veto yields and
        // the wounded lancer takes the trade it refused at turn 1.
        const gs = scene([
            { side: 0, cls: 'lancer', c: 8, r: 6, hp: 4 },
            { side: 1, cls: 'fighter', c: 7, r: 6 },
        ], { turn: MAX_TURNS - 11 })
        if (hexDist(8, 6, 7, 6) !== 1 || !wounded('lancer', 4) || gs.turn <= MAX_TURNS - 12) {
            r.skip('rung 6: clock veto', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 0))
            r.check('rung 6: near the clock the veto yields — the trade is taken',
                res.dmg === 5 && at(gs, 1).hp === 8,
                `res=${JSON.stringify(res)}`)
        }
    }
    {
        // Same turn, fall-back side: the wounded vigil no longer runs — it
        // advances on the seen foe like any healthy unit.
        const gs = scene([
            { side: 0, cls: 'vigil', c: 2, r: 6, hp: 4 },
            { side: 1, cls: 'fighter', c: 8, r: 6 },
        ], { turn: MAX_TURNS - 11 })
        if (hexDist(2, 6, 8, 6) !== CLASSES.vigil.sight || !wounded('vigil', 4)
            || gs.turn <= MAX_TURNS - 12) {
            r.skip('rung 6: clock fall back', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 0))
            r.check('rung 6: near the clock the fall back yields — the world resolves',
                !res.fallback && res.moved === true,
                `res=${JSON.stringify(res)}`)
        }
    }

    // ---- duty outranks self-preservation ----
    {
        // SCREEN: a foe at the cart. The wounded vigil (4/13), six hexes
        // from that foe, does NOT fall back while the freight is threat-
        // ened — it closes the distance instead (bodyguard duty).
        const gs = scene([
            { side: 0, cls: 'cart', c: 3, r: 6 },
            { side: 1, cls: 'fighter', c: 5, r: 6 },
            { side: 0, cls: 'vigil', c: 11, r: 6, hp: 4 },
        ])
        if (hexDist(3, 6, 5, 6) !== 2 || hexDist(11, 6, 5, 6) !== 6 || !wounded('vigil', 4)) {
            r.skip('rung 6: screen duty', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 2))
            const u = at(gs, 2)
            r.check('rung 6: the bodyguard does not fall back — the screen holds',
                !res.fallback && hexDist(u.c, u.r, 5, 6) <= 6,
                `landed (${u.c},${u.r}), res=${JSON.stringify(res)}`)
        }
    }
    {
        // HAUL: the wounded cart (2/8) with a fighter at its wheel (visible,
        // d 2) keeps hauling — the freight's destination outranks everything.
        const gs = scene([
            { side: 0, cls: 'cart', c: 3, r: 6, hp: 2, goal: { c: 9, r: 6 } },
            { side: 1, cls: 'fighter', c: 5, r: 6 },
        ])
        if (hexDist(3, 6, 5, 6) !== 2 || hexDist(3, 6, 9, 6) !== 6 || !wounded('cart', 2)) {
            r.skip('rung 6: haul duty', 'scene drifted')
        } else {
            const res = cpuActUnit(gs, at(gs, 0))
            const u = at(gs, 0)
            r.check('rung 6: the hauling courier keeps hauling — duty outranks self-preservation',
                res.moved === true && !res.fallback && hexDist(u.c, u.r, 9, 6) < 6,
                `landed (${u.c},${u.r}), res=${JSON.stringify(res)}`)
        }
    }

    // ---- the measured promise: the ford floor ----
    {
        // HOLD THE FORD is the cruelest mission — the law's reason for
        // existing. No general anchors it (the marauders field none), so the
        // wounded on both sides preserve themselves. Measured on this batch:
        // the squad wins 6/40 without the law, 9/40 with it (x10 batch:
        // 14 → 24). The rung-7 grudge reorders target choice and moved
        // this batch to 8/40 — rung 8's deepening-and-cooling re-measured
        // the same 8/40. The pin sits exactly on its bound; either
        // law removed turns it red. Zero stalls: the clock yield guarantees the world
        // resolves; the law never turtles.
        let wins = 0, stalls = 0, games = 0
        for (let seed = 1000; seed < 1120; seed++) {
            if (seed % 3 !== 1) continue
            games++
            const gs = makeGame(seed)
            let n = 0
            while (!gs.end && n < 20000) { autoStep(gs); n++ }
            if (!gs.end) stalls++
            else if (gs.end === 'win') wins++
        }
        r.check('rung 6: the ford floor — self-preservation makes HOLD THE FORD winnable',
            games === 40 && stalls === 0 && wins >= 8, `win ${wins}/${games}, stall ${stalls}`)
    }
}

// ------------------------------------------------- rung 7: grudge memory ----
{
    // A fresh game carries two empty maps — the memory is per-game state.
    const fresh = makeGame(6)
    r.check('grudge: a fresh game carries two empty maps',
        Array.isArray(fresh.grudge) && fresh.grudge.length === 2 &&
        fresh.grudge[0].size === 0 && fresh.grudge[1].size === 0)

    // RECORD 1 — the player's kill: side 1's map learns the warden's uid
    // (id 0); side 0's stays blank (the winner remembers nothing).
    const gs = scene([
        { side: 0, cls: 'warden', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 7, r: 6, hp: 1 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
    ], { phase: 'player' })
    const res = attack(gs, 0, 1)
    if (!res || !res.killed) {
        r.skip('grudge record (player kill)', 'the strike did not land — scene drifted')
    } else {
        r.check('grudge: a player kill remembers the killer',
            gs.grudge[1].get(0)?.n === 1 && gs.grudge[1].get(0)?.t === gs.turn && gs.grudge[0].size === 0,
            `grudge1 ${JSON.stringify([...gs.grudge[1]])}`)
    }

    // RECORD 2 — the counter-kill: the hp-2 lancer dies on the warden's
    // counter; side 0's map learns the warden's uid (id 1).
    const gs2 = scene([
        { side: 0, cls: 'lancer', c: 6, r: 6, hp: 2 },
        { side: 1, cls: 'warden', c: 7, r: 6 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
    ], { phase: 'player' })
    const res2 = attack(gs2, 0, 1)
    r.check('grudge: a counter-kill remembers the defender',
        !!res2 && res2.killed === false && !at(gs2, 0).alive &&
        gs2.grudge[0].get(1)?.n === 1 && gs2.grudge[0].get(1)?.t === gs2.turn && gs2.grudge[1].size === 0,
        `counter ${res2 && res2.counter}, grudge0 ${JSON.stringify([...gs2.grudge[0]])}`)

    // RECORD 3 — the CPU kill: the brute finishes the hp-1 fighter; side
    // 0's map learns the brute's uid (id 0).
    const gs3 = scene([
        { side: 1, cls: 'brute', c: 7, r: 6 },
        { side: 0, cls: 'fighter', c: 6, r: 6, hp: 1 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
    ])
    cpuActUnit(gs3, at(gs3, 0))
    r.check('grudge: a CPU kill remembers the CPU killer',
        !at(gs3, 1).alive && gs3.grudge[0].get(0)?.n === 1 && gs3.grudge[0].get(0)?.t === gs3.turn && gs3.grudge[1].size === 0,
        `grudge0 ${JSON.stringify([...gs3.grudge[0]])}`)

    // RECORD 4 — the CPU's counter-kill, pinned at the stamp itself: the
    // hold-fire floor makes the path unreachable through cpuActUnit (the
    // floor refuses exactly the trade this stamp future-proofs), so the
    // check calls cpuStrike directly. The hp-2 lancer dies on the warden's
    // counter; side 1's map learns the warden's uid (id 1).
    const gs4 = scene([
        { side: 1, cls: 'lancer', c: 7, r: 6, hp: 2 },
        { side: 0, cls: 'warden', c: 6, r: 6 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
    ])
    cpuStrike(gs4, at(gs4, 0), at(gs4, 1))
    r.check('grudge: a CPU counter-kill remembers the player defender',
        !at(gs4, 0).alive && gs4.grudge[1].get(1)?.n === 1 && gs4.grudge[1].get(1)?.t === gs4.turn && gs4.grudge[0].size === 0,
        `grudge1 ${JSON.stringify([...gs4.grudge[1]])}`)

    // FOG — the grudge starves like the blood: the skirmisher kills the
    // cart from 3 hexes, outside the cart side's sight (the cart sees 2,
    // and it is the only unit on side 0). The fall stains the blood (a
    // side always sees its own), but no grudge is written — the killer was
    // never seen. The skirmisher stands on high ground so the strike law
    // anchors the shot at range (height + tile elevation outrank the 0.5
    // jitter): it never walks into the cart's sight to take the kill.
    const gs5 = scene([
        { side: 1, cls: 'skirmisher', c: 9, r: 6 },
        { side: 0, cls: 'cart', c: 6, r: 6, hp: 4 },
    ], { tiles: [[9, 6, 2, 'plain']] })
    if (hexDist(6, 6, 9, 6) !== 3 || visibleTo(gs5, 0, 9, 6)) {
        r.skip('grudge fog gate', 'scene drifted')
    } else {
        cpuActUnit(gs5, at(gs5, 0))
        const ev = attacksIn(gs5)
        r.check('grudge: fog starves the memory — an unseen killer leaves no grudge',
            ev.length === 1 && ev[0].killed && !at(gs5, 1).alive &&
            gs5.blood[0].size === 1 && gs5.grudge[0].size === 0 &&
            at(gs5, 0).c === 9 && at(gs5, 0).r === 6,
            `struck ${JSON.stringify(ev.map((e) => e.def))}, killer at (${at(gs5, 0).c},${at(gs5, 0).r}), blood0 ${gs5.blood[0].size}, grudge0 ${gs5.grudge[0].size}`)
    }

    // A/B — the decision the memory buys. The brute weighs two adjacent
    // trades on flat ground: the clean vigil (id 1, target value 4, counter
    // 1) scores 59; the slightly wounded fighter (id 2, wounded +3, counter
    // 2) scores 53 — control: the brain takes the juicier CLEAN target.
    // Stamp the fighter as the killer of a comrade: +10 flips it to 63 and
    // the brain takes the fighter instead. Margins (4) dwarf the 0.5 rng
    // jitter, so both directions are deterministic.
    const n0 = neighbors(6, 6).find((p) => !(p.c === 7 && p.r === 6))
    const abScene = (stamped) => {
        const g = scene([
            { side: 1, cls: 'brute', c: 6, r: 6 },
            { side: 0, cls: 'vigil', c: 7, r: 6 },
            { side: 0, cls: 'fighter', c: n0.c, r: n0.r, hp: 12 },
        ])
        if (stamped) g.grudge[1].set(2, { n: 1, t: g.turn })
        return g
    }
    const gsA = abScene(false)
    cpuActUnit(gsA, at(gsA, 0))
    const gsB = abScene(true)
    cpuActUnit(gsB, at(gsB, 0))
    const defA = attacksIn(gsA).map((e) => e.def)
    const defB = attacksIn(gsB).map((e) => e.def)
    r.check('grudge A/B: without the stamp the brain takes the juicier clean target',
        defA.length === 1 && defA[0] === 1, `struck ${JSON.stringify(defA)}`)
    r.check('grudge A/B: the remembered killer flips the target choice',
        defB.length === 1 && defB[0] === 2, `struck ${JSON.stringify(defB)}`)

    // FLOOR — grudge never rescues a refused trade: the hp-2 lancer cannot
    // afford the warden's counter (floor((6−1)/2) = 2 ≥ 2) and the strike
    // is not the kill, so the hold-fire floor refuses — grudge on the
    // warden or not, no strike happens. Melee both ways: the lancer (rng
    // [1,1]) cannot kite to a counter-0 tile the way a skirmisher could.
    // Rung 8 stamps the grudge DEEP (n: 5 — past the cap): the stack cannot
    // resurrect a refused trade either; the floor is a gate before scoring.
    const gs6 = scene([
        { side: 1, cls: 'lancer', c: 6, r: 6, hp: 2 },
        { side: 0, cls: 'warden', c: 7, r: 6 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
    ])
    gs6.grudge[1].set(1, { n: 5, t: 1 })
    cpuActUnit(gs6, at(gs6, 0))
    r.check('grudge: never rescues a floor-refused trade',
        attacksIn(gs6).length === 0 && gs6.grudge[1].get(1)?.n === 5,
        `attacks ${attacksIn(gs6).length}`)

    // HASH — the grudge rides the state hash like the blood: the stack count
    // AND the last-stamp turn both ride (rung 8).
    const gsh = scene([{ side: 0, cls: 'cart', c: 6, r: 6 }])
    const h1 = stateHash(gsh)
    gsh.grudge[0].set(3, { n: 2, t: 1 })
    r.check('grudge rides the state hash', stateHash(gsh) !== h1)
    const h2 = stateHash(gsh)
    gsh.grudge[0].set(3, { n: 2, t: 2 })
    r.check('grudge: the last-stamp turn rides the hash too', stateHash(gsh) !== h2)
}

// ------------------------------------------- rung 8: deepen and cool ----
{
    // ACCUMULATION — the same blade falls twice: the stamp counts (n: 1 → 2)
    // and the turn refires (t tracks the LAST witnessed death). The warden
    // kills the hp-1 fighter on turn 1, the hp-1 vigil on turn 3.
    const n0 = neighbors(6, 6).find((p) => !(p.c === 7 && p.r === 6))
    const gsa = scene([
        { side: 0, cls: 'warden', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 7, r: 6, hp: 1 },
        { side: 1, cls: 'vigil', c: n0.c, r: n0.r, hp: 1 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
    ], { phase: 'player' })
    const ra = attack(gsa, 0, 1)
    gsa.turn = 3
    const rb = attack(gsa, 0, 2)
    r.check('rung 8: the memory deepens — two kills by one blade stack to n:2, t refreshes',
        !!ra && ra.killed && !!rb && rb.killed &&
        gsa.grudge[1].get(0)?.n === 2 && gsa.grudge[1].get(0)?.t === 3,
        `grudge1 ${JSON.stringify([...gsa.grudge[1]])}`)

    // WEIGHT — the exported law directly: rung 7's flat for the first death,
    // the stack per further death, the cap, the linear fade, the zero.
    const gw = scene([{ side: 0, cls: 'cart', c: 6, r: 6 }], { turn: 10 })
    gw.grudge[0].set(7, { n: 1, t: 10 })    // fresh, one death  → 10 (rung 7's flat, kept)
    gw.grudge[0].set(8, { n: 2, t: 10 })    // fresh, two deaths → 14
    gw.grudge[0].set(9, { n: 3, t: 10 })    // fresh, three      → 18 (cap weight)
    gw.grudge[0].set(10, { n: 9, t: 10 })   // deep past the cap → 18 (cap holds)
    gw.grudge[0].set(11, { n: 1, t: 7 })    // age 3 of 6        → 5 (half-cooled)
    gw.grudge[0].set(12, { n: 2, t: 5 })    // age 5 of 6        → 14/6 (near-cooled)
    gw.grudge[0].set(13, { n: 3, t: 4 })    // age 6 ≥ FADE      → 0 (cold)
    r.check('rung 8: the weight stacks and cools — 10 / 14 / 18 / cap / half / near / zero',
        grudgeWeight(gw, 0, 7) === 10 && grudgeWeight(gw, 0, 8) === 14 &&
        grudgeWeight(gw, 0, 9) === 18 && grudgeWeight(gw, 0, 10) === 18 &&
        grudgeWeight(gw, 0, 11) === 5 &&
        Math.abs(grudgeWeight(gw, 0, 12) - 14 / 6) < 1e-9 &&
        grudgeWeight(gw, 0, 13) === 0 && grudgeWeight(gw, 0, 99) === 0,
        `w ${grudgeWeight(gw, 0, 7)},${grudgeWeight(gw, 0, 8)},${grudgeWeight(gw, 0, 9)},${grudgeWeight(gw, 0, 10)},${grudgeWeight(gw, 0, 11)},${grudgeWeight(gw, 0, 12)},${grudgeWeight(gw, 0, 13)}`)

    // DECISION A/B — the stack alone flips the choice. The brute weighs the
    // same two trades as the rung-7 A/B (vigil 59 base, fighter 53): with
    // BOTH grudged one death each the juicier base target holds (69 vs 63 —
    // equal memory, duty decides); deepen the fighter's memory to three and
    // the stack alone flips it (69 vs 71). The n's are the only difference.
    const stackScene = (vn, fn) => {
        const g = scene([
            { side: 1, cls: 'brute', c: 6, r: 6 },
            { side: 0, cls: 'vigil', c: 7, r: 6 },
            { side: 0, cls: 'fighter', c: n0.c, r: n0.r, hp: 12 },
        ])
        if (vn) g.grudge[1].set(1, { n: vn, t: g.turn })
        if (fn) g.grudge[1].set(2, { n: fn, t: g.turn })
        return g
    }
    const gsE = stackScene(1, 1)
    cpuActUnit(gsE, at(gsE, 0))
    const gsF = stackScene(1, 3)
    cpuActUnit(gsF, at(gsF, 0))
    const defE = attacksIn(gsE).map((e) => e.def)
    const defF = attacksIn(gsF).map((e) => e.def)
    r.check('rung 8 A/B: equal grudges keep the juicier base target',
        defE.length === 1 && defE[0] === 1, `struck ${JSON.stringify(defE)}`)
    r.check('rung 8 A/B: the deeper grudge alone flips the target choice',
        defF.length === 1 && defF[0] === 2, `struck ${JSON.stringify(defF)}`)

    // DECISION A/B — the fade reverts the flip. The rung-7 scene with the
    // fighter stamped ONE death: fresh (t = turn) the +10 flips the choice to
    // the fighter (the rung-7 pin above); aged past GRUDGE_FADE turns the
    // memory is cold, the weight is zero, and the base order returns. The
    // stamp's n is identical — only its age differs.
    const gsG = scene([
        { side: 1, cls: 'brute', c: 6, r: 6 },
        { side: 0, cls: 'vigil', c: 7, r: 6 },
        { side: 0, cls: 'fighter', c: n0.c, r: n0.r, hp: 12 },
    ], { turn: 8 })
    gsG.grudge[1].set(2, { n: 1, t: 2 })   // stamped turn 2, now turn 8 — age 6 = FADE
    cpuActUnit(gsG, at(gsG, 0))
    const defG = attacksIn(gsG).map((e) => e.def)
    r.check('rung 8 A/B: the cooled grudge reverts to the base choice',
        defG.length === 1 && defG[0] === 1, `struck ${JSON.stringify(defG)}`)
}

// ------------------------------------------- rung 9: the grudge hunt ----
{
    // THE HUNT LAW: with nothing in view and no duty, a side holding a live
    // grudge steps toward the killer's last-known tile AHEAD OF GENERIC
    // MEMORY — the grudge redirects the pack even when the competing memory
    // is fresher. Measured narrowing (#6167): the hunt ABOVE `seen` cost the
    // ford floor a win (7/40 < 8), so the law skirmishes first and hunts the
    // ghost second — the "prey in view" pin below documents that narrowing.
    //
    // A/B — the stamp redirects. The vigil (id 0) sees nothing: both foes
    // stand ≥ 10 hexes out, beyond its 6 sight. Two hand-set trails in
    // DIVERGING directions, both at distance 5: the ungrudged fighter's is
    // FRESH (turn 5, east, (7,6)); the grudged killer's is OLDER (turn 2,
    // age 4 of 6 → weight 10·⅓ > 0, south-west, (1,11)). Without the stamp
    // the memory branch takes the fresher trail — the step lands on (3,6),
    // distance 5 from the killer's trail; with it the hunt takes the
    // killer's — the step lands on (1,7)/(2,7), distance 5–6 from the fresh
    // trail. The redirect pin is two-sided on purpose: a hunt-for-memory
    // swap lands at distance 5 from the killer's trail and fails its first
    // clause; a memory-order flip lands 5–6 from the fresh trail and fails
    // pin 1. (The first cut of this scene put the trails at (7,6)/(5,3):
    // both 5 out, every landing tile within 5 of BOTH — neither pin could
    // fail a mutant. The gauntlet caught it; the trails now diverge.) The
    // killer stands at (13,8), far from both — approaching the trail proves
    // the trail, not the ghost's current tile, was the target.
    const huntScene = (stamped) => {
        const g = scene([
            { side: 0, cls: 'vigil', c: 2, r: 6 },
            { side: 1, cls: 'fighter', c: 12, r: 6 },
            { side: 1, cls: 'fighter', c: 13, r: 8 },
        ], { turn: 6 })
        g.lastSeen[0][1] = { c: 7, r: 6, turn: 5 }     // fresh, ungrudged — east
        g.lastSeen[0][2] = { c: 1, r: 11, turn: 2 }    // older — the killer's — south-west
        if (stamped) g.grudge[0].set(2, { n: 1, t: 2 })
        return g
    }
    const gsH = huntScene(false)
    if (visibleTo(gsH, 0, 12, 6) || visibleTo(gsH, 0, 13, 8)) {
        r.skip('rung 9 A/B', 'scene drifted — a foe is in view')
    } else {
        const u0 = at(gsH, 0)
        cpuActUnit(gsH, u0)
        r.check('rung 9 A/B: without the stamp the fresher memory wins the step',
            hexDist(u0.c, u0.r, 7, 6) < 5, `landed (${u0.c},${u0.r})`)
        const gsH2 = huntScene(true)
        const u1 = at(gsH2, 0)
        cpuActUnit(gsH2, u1)
        r.check('rung 9 A/B: the grudge redirects the hunt to the killer\'s older trail',
            hexDist(u1.c, u1.r, 1, 11) < 5 && hexDist(u1.c, u1.r, 7, 6) >= 5,
            `landed (${u1.c},${u1.r})`)
    }

    // DUTY OUTRANKS VENGEANCE — the hauling cart never even computes a hunt:
    // the goal branch wins the chain, and the live grudge + trail point the
    // other way (south-west) from the haul (east).
    const gsD = scene([
        { side: 0, cls: 'cart', c: 2, r: 6, goal: { c: 12, r: 6 } },
        { side: 1, cls: 'fighter', c: 12, r: 2 },
    ], { turn: 6 })
    gsD.grudge[0].set(1, { n: 1, t: 6 })
    gsD.lastSeen[0][1] = { c: 0, r: 9, turn: 5 }
    if (visibleTo(gsD, 0, 12, 2)) {
        r.skip('rung 9: duty outranks vengeance', 'scene drifted — the foe is in view')
    } else {
        const uD = at(gsD, 0)
        cpuActUnit(gsD, uD)
        r.check('rung 9: duty outranks vengeance — the hauling cart hauls past a live grudge',
            hexDist(uD.c, uD.r, 12, 6) < 10 && hexDist(uD.c, uD.r, 0, 9) > 3,
            `landed (${uD.c},${uD.r})`)
    }

    // THE WOUNDED DON'T HUNT — self-preservation outranks vengeance: the
    // rung-6 fall-back branch returns before the move chain, so a wounded
    // unit with a live grudge flees the freshest memory instead of chasing
    // the killer. The fall-back maximises distance from its source — the
    // vigil ends up FARTHER from the (7,6) trail than it started.
    const gsW = scene([
        { side: 0, cls: 'vigil', c: 2, r: 6, hp: 4 },
        { side: 1, cls: 'fighter', c: 12, r: 6 },
    ], { turn: 6 })
    gsW.grudge[0].set(1, { n: 1, t: 5 })
    gsW.lastSeen[0][1] = { c: 7, r: 6, turn: 5 }
    const uW = at(gsW, 0)
    const resW = cpuActUnit(gsW, uW)
    r.check('rung 9: the wounded don\'t hunt — the fall-back fires with a grudge live',
        !!resW && resW.fallback === true && hexDist(uW.c, uW.r, 7, 6) > 5,
        `res=${JSON.stringify(resW)}, landed (${uW.c},${uW.r})`)

    // PREY IN VIEW IS NOT DIVERTED — the narrowing's documentation. The
    // vigil stands on elevation 1: sight 6+1=7, so the decoy (d6) and the
    // grudged killer (d7) are both in view and both out of strike reach
    // (mov 4 + rng 1 = 5). (Elevation 2 would do the sight too — but a
    // Δelev-2 cliff walls the hill in and the step law holds; 1 is the
    // walkable rung.) `seen` takes the nearer decoy; the hunt — which the
    // ABOVE-`seen` measurement would have played for the killer — waits in
    // the fog. The killer's trail is its own tile (computeVision rewrites
    // it every turn it is seen).
    const gsV = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 1, cls: 'vigil', c: 12, r: 6 },
        { side: 1, cls: 'fighter', c: 2, r: 0 },
    ], { turn: 6, tiles: [[6, 6, 1, 'plain']] })
    gsV.grudge[0].set(2, { n: 1, t: 6 })
    if (!visibleTo(gsV, 0, 12, 6) || !visibleTo(gsV, 0, 2, 0) ||
        hexDist(6, 6, 12, 6) !== 6 || hexDist(6, 6, 2, 0) !== 7) {
        r.skip('rung 9: prey in view', 'scene drifted')
    } else {
        const uV = at(gsV, 0)
        cpuActUnit(gsV, uV)
        r.check('rung 9: prey in view is not diverted — seen outranks the hunt',
            attacksIn(gsV).length === 0 && hexDist(uV.c, uV.r, 12, 6) < 6,
            `landed (${uV.c},${uV.r})`)
    }

    // THE SELECTOR DIRECTLY — each law in its own scene, so each has a
    // hand-mutation that turns it red alone. (grudgeHunt is pure and
    // exported; no cpuActUnit here.)
    // HOTTEST FIRST — two living grudged killers with trails: the deeper
    // grudge (n:3 → w18) wins over the shallower (n:1 → w10).
    const s1 = scene([
        { side: 0, cls: 'cart', c: 6, r: 6 },        // id 0 — the hunter
        { side: 1, cls: 'fighter', c: 12, r: 6 },    // id 1 — trail (8,6) d2, w10
        { side: 1, cls: 'fighter', c: 13, r: 8 },    // id 2 — trail (3,6) d3, w18
    ], { turn: 6 })
    s1.lastSeen[0][1] = { c: 8, r: 6, turn: 6 }
    s1.lastSeen[0][2] = { c: 3, r: 6, turn: 6 }
    s1.grudge[0].set(1, { n: 1, t: 6 })
    s1.grudge[0].set(2, { n: 3, t: 6 })
    const h1 = grudgeHunt(s1, at(s1, 0))
    r.check('rung 9: hottest first — the deeper grudge wins the hunt',
        !!h1 && h1.id === 2 && h1.c === 3 && h1.r === 6 && h1.w === 18 && h1.d === 3,
        JSON.stringify(h1))

    // NO TRAIL, NO HUNT — the HOTTEST grudge belongs to a killer this side
    // never saw move (no lastSeen entry — markGrudge refuses unseen killers,
    // so this is belt-and-braces): it is skipped, the hunt falls to the one
    // candidate with a trail.
    const s2 = scene([
        { side: 0, cls: 'cart', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 12, r: 6 },    // id 1 — trail (8,6), w10
        { side: 1, cls: 'fighter', c: 14, r: 2 },    // id 2 — NO trail, w18
    ], { turn: 6 })
    s2.lastSeen[0][1] = { c: 8, r: 6, turn: 6 }
    s2.grudge[0].set(1, { n: 1, t: 6 })
    s2.grudge[0].set(2, { n: 3, t: 6 })
    const h2 = grudgeHunt(s2, at(s2, 0))
    r.check('rung 9: no trail, no hunt — the fog skips the untraceable killer',
        !!h2 && h2.id === 1 && h2.w === 10, JSON.stringify(h2))

    // THE DEAD ARE NOT PREY — the hottest killer died; the hunt falls to
    // the next hottest living one.
    const s3 = scene([
        { side: 0, cls: 'cart', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 12, r: 6 },
        { side: 1, cls: 'fighter', c: 13, r: 8 },
    ], { turn: 6 })
    s3.lastSeen[0][1] = { c: 8, r: 6, turn: 6 }
    s3.lastSeen[0][2] = { c: 3, r: 6, turn: 6 }
    s3.grudge[0].set(1, { n: 1, t: 6 })
    s3.grudge[0].set(2, { n: 3, t: 6 })
    at(s3, 2).alive = false
    const h3 = grudgeHunt(s3, at(s3, 0))
    r.check('rung 9: the dead are not prey — the hunt falls to the next hottest',
        !!h3 && h3.id === 1 && h3.w === 10, JSON.stringify(h3))

    // EQUAL HEAT, NEATER TRAIL — under the rung-8 weight formula equal
    // weight means equal tier AND equal age, so the only tie the selector
    // ever sees is distance: the nearer trail wins.
    const s4 = scene([
        { side: 0, cls: 'cart', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 12, r: 6 },    // id 1 — trail (8,6) d2
        { side: 1, cls: 'fighter', c: 13, r: 8 },    // id 2 — trail (3,6) d3
    ], { turn: 6 })
    s4.lastSeen[0][1] = { c: 8, r: 6, turn: 6 }
    s4.lastSeen[0][2] = { c: 3, r: 6, turn: 6 }
    s4.grudge[0].set(1, { n: 1, t: 6 })
    s4.grudge[0].set(2, { n: 1, t: 6 })
    const h4 = grudgeHunt(s4, at(s4, 0))
    r.check('rung 9: equal heat goes to the nearer trail',
        !!h4 && h4.id === 1 && h4.d === 2, JSON.stringify(h4))

    // COOLED — age 6 = FADE → weight 0 → nothing to hunt.
    const s5 = scene([
        { side: 0, cls: 'cart', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 12, r: 6 },
    ], { turn: 6 })
    s5.lastSeen[0][1] = { c: 8, r: 6, turn: 0 }
    s5.grudge[0].set(1, { n: 1, t: 0 })
    r.check('rung 9: a cooled grudge leaves nothing to hunt',
        grudgeHunt(s5, at(s5, 0)) === null)

    // HASH — the trail rides the state hash like the blood and the grudge:
    // the hunt steps toward lastSeen, so lastSeen is determinism-visible.
    const gsh = scene([{ side: 0, cls: 'cart', c: 6, r: 6 }])
    const hA = stateHash(gsh)
    gsh.lastSeen[0][3] = { c: 1, r: 1, turn: 1 }
    r.check('rung 9: the trail rides the state hash', stateHash(gsh) !== hA)
    const hB = stateHash(gsh)
    gsh.lastSeen[0][3] = { c: 1, r: 1, turn: 2 }
    r.check('rung 9: the trail\'s turn rides the hash too', stateHash(gsh) !== hB)
}

// ------------------------- rung 10: the hunt leads a moving target ----------
{
    // THE LEAD — prev → last gives the heading; when the sighting spans
    // turns the hunt aims ONE observed step past the last tile instead of
    // chasing where the killer WAS. Same scene with the trail's prev present
    // vs absent: the roll is the only difference, so the pair kills
    // lead→off from both sides.
    const mkLead = (trail) => {
        const s = scene([
            { side: 0, cls: 'cart', c: 6, r: 6 },
            { side: 1, cls: 'fighter', c: 12, r: 6 },
        ], { turn: 6 })
        s.lastSeen[0][1] = trail
        s.grudge[0].set(1, { n: 1, t: 6 })
        return grudgeHunt(s, at(s, 0))
    }
    const leadOn = mkLead({ c: 8, r: 6, turn: 6, prev: { c: 7, r: 6, turn: 5 } })
    r.check('rung 10: the hunt leads one observed step along the heading',
        !!leadOn && leadOn.id === 1 && leadOn.c === 9 && leadOn.r === 6, JSON.stringify(leadOn))
    const leadOff = mkLead({ c: 8, r: 6, turn: 6 })
    r.check('rung 10: no prev — the hunt keeps rung 9 (chases the last tile)',
        !!leadOff && leadOff.id === 1 && leadOff.c === 8 && leadOff.r === 6, JSON.stringify(leadOff))

    // ONE STEP, NOT TWO — the lead is one observed displacement, not a
    // multiple of it: prev (7,6) → last (9,6) is dc=2, so the lead is
    // (11,6); a k=2 mutant aims (13,6) and dies here.
    const twoStep = mkLead({ c: 9, r: 6, turn: 6, prev: { c: 7, r: 6, turn: 5 } })
    r.check('rung 10: the lead is one displacement, not a multiple of it',
        !!twoStep && twoStep.id === 1 && twoStep.c === 11 && twoStep.r === 6, JSON.stringify(twoStep))

    // SAME TURN, NO LEAD — the lead spans turns only: refreshVision runs
    // several times per turn, so a trail rolled within one turn has no
    // observed heading yet and chases the tile.
    const sameTurn = mkLead({ c: 8, r: 6, turn: 6, prev: { c: 7, r: 6, turn: 6 } })
    r.check('rung 10: a same-turn trail has no heading — no lead',
        !!sameTurn && sameTurn.c === 8 && sameTurn.r === 6, JSON.stringify(sameTurn))

    // STATIONARY, NO LEAD — prev == last: zero displacement, nothing to
    // extrapolate; the lead tile IS the last tile (documentation pin).
    const still = mkLead({ c: 8, r: 6, turn: 6, prev: { c: 8, r: 6, turn: 5 } })
    r.check('rung 10: a stationary trail leads nowhere',
        !!still && still.c === 8 && still.r === 6, JSON.stringify(still))

    // OFF-MAP FALLBACK — the lead must stay on the map: last (14,6) + dc=1
    // would be (15,6), off a COLS=15 board, so the hunt keeps (14,6).
    const edge = mkLead({ c: 14, r: 6, turn: 6, prev: { c: 13, r: 6, turn: 5 } })
    r.check('rung 10: a lead off the map falls back to the last tile',
        !!edge && edge.c === 14 && edge.r === 6, JSON.stringify(edge))

    // THE ROLL — computeVision rolls the old sighting into prev: a fresh
    // trail has no prev; a re-sighting stamps the old tile as the heading's
    // tail. Kills roll→off (no prev would ever exist — the lead is dead).
    const rg = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },        // sight 6 — sees the fighter
        { side: 1, cls: 'fighter', c: 10, r: 6 },
    ], { turn: 6 })
    const roll0 = rg.lastSeen[0][1]
    const rollFresh = !!roll0 && !roll0.prev && roll0.c === 10 && roll0.r === 6 && roll0.turn === 6
    at(rg, 1).c = 11
    computeVision(rg, 0)
    const roll1 = rg.lastSeen[0][1]
    const rollRolled = !!roll1 && roll1.c === 11 && roll1.r === 6 && roll1.turn === 6 &&
        !!roll1.prev && roll1.prev.c === 10 && roll1.prev.r === 6 && roll1.prev.turn === 6
    r.check('rung 10: computeVision rolls the old sighting into prev',
        rollFresh && rollRolled, JSON.stringify([roll0, roll1]))

    // HASH — the heading rides the state hash like the trail itself: the
    // same entry with a rolled prev differs from the entry without one.
    const gsh2 = scene([{ side: 0, cls: 'cart', c: 6, r: 6 }])
    const rhA = stateHash(gsh2)
    gsh2.lastSeen[0][3] = { c: 1, r: 1, turn: 1 }
    const rhB = stateHash(gsh2)
    gsh2.lastSeen[0][3] = { c: 1, r: 1, turn: 1, prev: { c: 2, r: 1, turn: 0 } }
    r.check('rung 10: the rolled heading rides the state hash',
        rhB !== rhA && stateHash(gsh2) !== rhB)
}

// ------------------------- rung 11: the lead is fresh and keeps time ----------
{
    // mkHunt: rung 10's mkLead parameterised by the killer's class and the
    // scene turn — age = turn − trail.turn. The grudge stamp rides the scene
    // turn so the fade never gates the hunt. The hunter stays the cart.
    const mkHunt = (trail, cls = 'fighter', turn = 6) => {
        const s = scene([
            { side: 0, cls: 'cart', c: 6, r: 6 },
            { side: 1, cls, c: 12, r: 6 },
        ], { turn })
        s.lastSeen[0][1] = trail
        s.grudge[0].set(1, { n: 1, t: turn })
        return grudgeHunt(s, at(s, 0))
    }

    // STALE HEADING, NO LEAD — prev TWO turns back (Δturn 2): the sighting
    // pair averages velocity across a fog gap, a direction the killer may
    // never have held. Rung 10 led along it; rung 11 chases the last tile.
    // A/B against rung 10's two-step pin: SAME tiles, prev one turn vs two.
    const stale = mkHunt({ c: 9, r: 6, turn: 6, prev: { c: 7, r: 6, turn: 4 } })
    r.check('rung 11: a stale heading (Δturn>1) leads nowhere — the fog-gap average is not trusted',
        !!stale && stale.id === 1 && stale.c === 9 && stale.r === 6, JSON.stringify(stale))

    // THE LEAD KEEPS TIME — last seen 3 turns ago on a fresh heading:
    // k = min(max(1, 3), mov). Lancer (mov 5): k=3 → (11,6).
    const timed = mkHunt({ c: 8, r: 6, turn: 6, prev: { c: 7, r: 6, turn: 5 } }, 'lancer', 9)
    r.check('rung 11: a fresh heading keeps time — a 3-turn-old trail leads 3 steps (lancer, mov 5)',
        !!timed && timed.c === 11 && timed.r === 6, JSON.stringify(timed))

    // THE CLASS CAP BINDS — the SAME trail and age, a cart (mov 2): k=2 →
    // (10,6), not the lancer's (11,6). One scene, two classes, two targets:
    // the per-class speed model exists or this pin is red.
    const capped = mkHunt({ c: 8, r: 6, turn: 6, prev: { c: 7, r: 6, turn: 5 } }, 'cart', 9)
    r.check("rung 11: the lead is capped by the killer's class mov — cart (mov 2) leads 2, not 3",
        !!capped && capped.c === 10 && capped.r === 6, JSON.stringify(capped))

    // THE CAP IS THE CEILING — age 10 on a lancer: k = min(10, 5) = 5 →
    // (13,2); an uncapped-age mutant aims (18,2), off a COLS=15 board.
    const ceiling = mkHunt({ c: 8, r: 2, turn: 2, prev: { c: 7, r: 2, turn: 1 } }, 'lancer', 12)
    r.check('rung 11: age past the class mov caps the lead — 10 turns unseen leads 5 (lancer)',
        !!ceiling && ceiling.c === 13 && ceiling.r === 2, JSON.stringify(ceiling))

    // OFF-MAP AT k>1 — last (12,6) + heading·3 = (15,6) is off the board:
    // the hunt keeps (12,6) (rung 10's clamp, now exercised at k>1).
    const offmap = mkHunt({ c: 12, r: 6, turn: 6, prev: { c: 11, r: 6, turn: 5 } }, 'lancer', 9)
    r.check('rung 11: a k>1 lead off the map falls back to the last tile',
        !!offmap && offmap.c === 12 && offmap.r === 6, JSON.stringify(offmap))

    // AGE-1 PARITY — one turn unseen: k = max(1, 1) = 1, rung 10's step.
    const fresh1 = mkHunt({ c: 8, r: 6, turn: 6, prev: { c: 7, r: 6, turn: 5 } }, 'fighter', 7)
    r.check('rung 11: age 1 holds rung 10 parity — one observed step',
        !!fresh1 && fresh1.c === 9 && fresh1.r === 6, JSON.stringify(fresh1))
}

// ------------------------- rung 12: the lead reads the sighting history ----------
{
    // mkHist: rung 11's mkHunt — the trail now carries the per-turn-deduped
    // sighting HISTORY that computeVision rolls. Same scene, same grudge, the
    // only difference from a rung-11 trail is the hist field, so every pin
    // below isolates the history's law. The hist leads when it can; rung 11's
    // prev path is the fallback, intact (the rung-10 pins still pin it).
    const mkHist = (trail, cls = 'fighter', turn = 6) => {
        const s = scene([
            { side: 0, cls: 'cart', c: 6, r: 6 },
            { side: 1, cls, c: 12, r: 6 },
        ], { turn })
        s.lastSeen[0][1] = trail
        s.grudge[0].set(1, { n: 1, t: turn })
        return grudgeHunt(s, at(s, 0))
    }

    // THE HISTORY LEADS WHERE THE HEADING CANNOT — no `prev` at all: rung 9
    // chased the last tile, rung 10 needed a prev pair. Two adjacent-turn
    // sightings give the history a heading of its own: (7,6)→(8,6), k=1 → (9,6).
    const hLead = mkHist({ c: 8, r: 6, turn: 6, hist: [{ c: 7, r: 6, turn: 5 }, { c: 8, r: 6, turn: 6 }] })
    r.check('rung 12: the history leads where the heading cannot — no prev, two sightings',
        !!hLead && hLead.id === 1 && hLead.c === 9 && hLead.r === 6, JSON.stringify(hLead))

    // THE HISTORY OUTRANKS THE HEADING — prev (9,6)→(8,6) points BACKWARDS
    // (a rung-11 lead would aim (7,6)); the history's (7,6)→(8,6) leads (9,6).
    // Precedence is the law: history first, prev only as the fallback.
    const hWins = mkHist({ c: 8, r: 6, turn: 6, prev: { c: 9, r: 6, turn: 5 }, hist: [{ c: 7, r: 6, turn: 5 }, { c: 8, r: 6, turn: 6 }] })
    r.check('rung 12: the history outranks a conflicting heading',
        !!hWins && hWins.c === 9 && hWins.r === 6, JSON.stringify(hWins))

    // SAME-TURN DOUBLE SIGHTING — prev dies here (Δturn 0, rung 10's wall:
    // refreshVision runs several times per turn); the history dedupes instead.
    // (8,6)@5 → (10,6)@6 is one pair, cube (2,−2,0), k=1 → (12,6): a killer
    // glimpsed twice in one turn still leads.
    const hDouble = mkHist({ c: 10, r: 6, turn: 6, prev: { c: 9, r: 6, turn: 6 }, hist: [{ c: 8, r: 6, turn: 5 }, { c: 10, r: 6, turn: 6 }] })
    r.check('rung 12: a killer seen twice in one turn still leads — the history dedupes',
        !!hDouble && hDouble.c === 12 && hDouble.r === 6, JSON.stringify(hDouble))

    // FOG-BROKEN HISTORY — Δturn 4 between the sightings: no adjacent pair,
    // no heading, no prev → the last tile (rung 9's law, intact). The fog-gap
    // average is not trusted at any rung, history or not.
    const hFog = mkHist({ c: 8, r: 6, turn: 6, hist: [{ c: 7, r: 6, turn: 2 }, { c: 8, r: 6, turn: 6 }] })
    r.check('rung 12: fog-broken history (no adjacent pair) chases the last tile',
        !!hFog && hFog.c === 8 && hFog.r === 6, JSON.stringify(hFog))

    // STATIONARY NEWEST PAIR — (8,6)@6 → (8,6)@7: the newest pair is zero,
    // the killer has stopped; the older pairs' velocity is not extrapolated
    // (a killer that bent and stopped leads nowhere). Guard-off aims (9,6).
    const hStill = mkHist({ c: 8, r: 6, turn: 7, hist: [{ c: 4, r: 6, turn: 4 }, { c: 6, r: 6, turn: 5 }, { c: 8, r: 6, turn: 6 }, { c: 8, r: 6, turn: 7 }] })
    r.check('rung 12: a stationary newest pair leads nowhere',
        !!hStill && hStill.c === 8 && hStill.r === 6, JSON.stringify(hStill))

    // OFF-MAP AT k>1 — lancer, age 2: the pairs (1,−1,0)·2 from (13,6) aim
    // (15,6), off a COLS=15 board → the last tile (rung 10's clamp, the
    // history's too). led stays true: no prev fallback re-aims the tile.
    const hOff = mkHist({ c: 13, r: 6, turn: 6, hist: [{ c: 11, r: 6, turn: 4 }, { c: 12, r: 6, turn: 5 }, { c: 13, r: 6, turn: 6 }] }, 'lancer', 8)
    r.check('rung 12: an off-map history lead falls back to the last tile',
        !!hOff && hOff.c === 13 && hOff.r === 6, JSON.stringify(hOff))

    // KEEPS TIME — lancer, age 4: k = min(4, 5) = 4, pair (1,−1,0) → (12,6).
    const hTime = mkHist({ c: 8, r: 6, turn: 5, hist: [{ c: 7, r: 6, turn: 4 }, { c: 8, r: 6, turn: 5 }] }, 'lancer', 9)
    r.check('rung 12: the history lead keeps time — a 4-turn-old trail leads 4 steps (lancer, mov 5)',
        !!hTime && hTime.c === 12 && hTime.r === 6, JSON.stringify(hTime))

    // THE CLASS CAP BINDS — the SAME trail and age, a cart (mov 2): k=2 →
    // (10,6), not the lancer's (12,6). One trail, two classes, two targets.
    const hCap = mkHist({ c: 8, r: 6, turn: 5, hist: [{ c: 7, r: 6, turn: 4 }, { c: 8, r: 6, turn: 5 }] }, 'cart', 9)
    r.check("rung 12: the history lead is capped by the killer's class mov — cart leads 2",
        !!hCap && hCap.c === 10 && hCap.r === 6, JSON.stringify(hCap))

    // RECENCY WEIGHTS BEND THE LEAD — (5,6)→(7,6) then (7,6)→(8,5): the pairs
    // are cube (2,−2,0)@j0 and (2,−1,−1)@j1; the 2^j-weighted average
    // (2,−4/3,−2/3) rounds to (2,−1,−1) — errors 0,⅓,⅔, both tie branches
    // converge, no FP knife-edge — lead (8,5). Flat weights average
    // (2,−3/2,−1/2), exact halves tie y/z → (2,−2,0) → lead (9,6): the newest
    // sighting dominates, the average does not. One trail, two weightings.
    const hBend = mkHist({ c: 7, r: 6, turn: 6, hist: [{ c: 5, r: 6, turn: 4 }, { c: 7, r: 6, turn: 5 }, { c: 8, r: 5, turn: 6 }] })
    r.check('rung 12: recency weights bend the lead — the newest pair dominates, not the average',
        !!hBend && hBend.c === 8 && hBend.r === 5, JSON.stringify(hBend))

    // THE ROLL — computeVision builds the history per-turn: a fresh sighting
    // seeds one entry; a SAME-turn re-sighting REPLACES the newest (last seen
    // in a turn wins, like the entry itself — `prev` rolls to Δturn 0 here);
    // a NEW-turn sighting pushes. Kills roll→push: the dedup is the law.
    const rg = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },        // sight 6 — sees the fighter
        { side: 1, cls: 'fighter', c: 10, r: 6 },
    ], { turn: 6 })
    const roll0 = rg.lastSeen[0][1]
    const rollSeeded = !!roll0 && !roll0.prev && roll0.hist.length === 1 &&
        roll0.hist[0].c === 10 && roll0.hist[0].r === 6 && roll0.hist[0].turn === 6
    at(rg, 1).c = 11
    computeVision(rg, 0)
    const roll1 = rg.lastSeen[0][1]
    const rollDedup = !!roll1 && roll1.hist.length === 1 &&
        roll1.hist[0].c === 11 && roll1.hist[0].r === 6 && roll1.hist[0].turn === 6 &&
        !!roll1.prev && roll1.prev.c === 10 && roll1.prev.turn === 6
    rg.turn = 7
    at(rg, 1).c = 12
    computeVision(rg, 0)
    const roll2 = rg.lastSeen[0][1]
    const rollPush = !!roll2 && roll2.hist.length === 2 &&
        roll2.hist[0].c === 11 && roll2.hist[0].turn === 6 &&
        roll2.hist[1].c === 12 && roll2.hist[1].r === 6 && roll2.hist[1].turn === 7
    r.check('rung 12: computeVision dedupes same-turn sightings and pushes new-turn ones',
        rollSeeded && rollDedup && rollPush, JSON.stringify([roll0, roll1, roll2]))

    // THE CAP — six turns of sightings on a stationary visible fighter: the
    // oldest entries drop; the history ends as turns 3..6, length HIST_LEN.
    const cg = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 10, r: 6 },
    ])
    for (let t = 1; t <= 6; t++) { cg.turn = t; computeVision(cg, 0) }
    const capH = cg.lastSeen[0][1].hist
    r.check('rung 12: the history is capped at HIST_LEN, oldest dropped',
        capH.length === HIST_LEN && capH.map((s) => s.turn).join(',') === '3,4,5,6',
        JSON.stringify(capH))

    // HASH — the history rides the state hash like the trail and the heading:
    // the same entry with a history differs from the entry without one, and
    // every history shape differs from the next (mutate, then rehash).
    const gsh3 = scene([{ side: 0, cls: 'cart', c: 6, r: 6 }])
    const rhA = stateHash(gsh3)
    gsh3.lastSeen[0][3] = { c: 1, r: 1, turn: 1 }
    const rhB = stateHash(gsh3)
    gsh3.lastSeen[0][3] = { c: 1, r: 1, turn: 1, hist: [{ c: 1, r: 1, turn: 1 }] }
    const rhC = stateHash(gsh3)
    gsh3.lastSeen[0][3] = { c: 1, r: 1, turn: 1, hist: [{ c: 2, r: 1, turn: 1 }] }
    const rhD = stateHash(gsh3)
    gsh3.lastSeen[0][3] = { c: 1, r: 1, turn: 1, hist: [{ c: 1, r: 1, turn: 1 }, { c: 2, r: 2, turn: 2 }] }
    r.check('rung 12: the sighting history rides the state hash',
        rhB !== rhA && rhC !== rhB && rhD !== rhC && stateHash(gsh3) !== rhD)
}

// --------------------------------- self-play: termination + determinism ------
{
    const outcomes = []
    let stalled = 0, overlong = 0
    for (let seed = 1000; seed < 1012; seed++) {
        const gs = makeGame(seed)
        let n = 0
        while (!gs.end && n < 20000) { autoStep(gs); n++ }
        if (!gs.end) stalled++
        else if (gs.turn > MAX_TURNS) overlong++
        outcomes.push(gs.end)
    }
    r.check('self-play: every seed terminates (no stall)', stalled === 0)
    r.check('self-play: no game runs past MAX_TURNS', overlong === 0)
    r.check('self-play: both sides win across seeds (balanced brain)',
        outcomes.includes('win') && outcomes.includes('loss'), outcomes.join(''))
    // determinism: same seed ⇒ identical hashes; different seed ⇒ different
    const run = (seed) => {
        const gs = makeGame(seed)
        for (let i = 0; i < 40 && !gs.end; i++) autoStep(gs)
        return stateHash(gs)
    }
    r.check('determinism: same seed replays identically', run(42) === run(42))
    r.check('determinism: different seed diverges', run(42) !== run(43))
    // the mission id rides the hash: same board, different mission ≠ same hash
    const g1 = scene([{ side: 0, cls: 'warden', c: 7, r: 6 }], { mission: MISSIONS[0] })
    const g2 = scene([{ side: 0, cls: 'warden', c: 7, r: 6 }], { mission: MISSIONS[1] })
    r.check('hash: the mission id rides the state hash', stateHash(g1) !== stateHash(g2))
}

r.exit()