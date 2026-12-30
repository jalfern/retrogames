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
// · rung 13 (the lead is refused — the hunt chases the last-seen tile again;
// the prev/history lead machinery is retired, the sighting is the bare tile)
// · rung 15 (the war ledger — the human-side grudge memory made readable:
// the record row off the real stamp, fog honesty carried through the reader,
// in-sight/slain/cooled tags, the hot-first sort, the sides never mix)
// · rung 16 (the last stand — the cornered side's grief does not cool: the
// law, the weight floor, the vivid ghost, the hunt that never stands down,
// the winner-cools/cornered-burns duality, the trade flip through strikeScore)
// · rung 20 (the rhythm — the grudge's window is the stamp's own clock: the
// ladder 6/8/10 past the cap, the one-age-three-fevers weight A/B, the floor
// and the toll beating it, the ghost/hunt/ledger riding the stamp)
// · input law (step's edge-derived pad, the cursor's clamp + hold-repeat, the
// confirm law one button deep — select/move/strike/wait, B deselect-then-end,
// the tap path)
// · preview law + denied cues (#6944 — the hovered trade speaks attack()'s
// exact law, counter included; a confirm that cannot land says so)
// · self-play termination + determinism.
//
// Scenes overwrite makeGame's board with flat ground and place units by hand;
// every distance the scenes rely on is re-derived with the sim's OWN hex
// laws inside the check (a scene that stopped being what it claims SKIPs
// loudly instead of quietly passing).
import { readFileSync } from 'node:fs'
import { Report } from './lib/harness.mjs'
import {
    COLS, ROWS, TILES, MAX_TURNS, CPU_BEAT, CURSOR_REPEAT, CLASSES, SQUAD, ARMIES, TERRAIN, MISSIONS,
    key, inBounds, hexDist, neighbors, heightBonus, terrDef,
    makeGame, computeVision, visibleTo, hiddenFrom, reachable, canAttack,
    damageOf, attack, moveUnit, step, confirmAt, tapAt, endPlayerTurn, cpuStep, cpuActUnit, cpuStrike, autoStep,
    previewOf, dangerZone,
    stateHash, strikeThreat, unitAt, healAtTurnStart,
    ownFreight, freightIntruder, screensFreight, bloodZones, grudgeWeight, grudgeHunt, grudgeGhost, grudgeWindow,
    lastStand, cornered, bleeds, LAST_STAND_N, BLEED_N, burnAtk, BURN_ATK,
    TOLL_N, TOLL_FADE, grudgeFade, tolls,
    ledgerRows, GRUDGE_FADE, GRUDGE_RHYTHM,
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
    // r19 fillers: a lone unit is cornered and the burn lights its blade —
    // these pins measure the base math, so both sides keep a second body.
    const gs = scene([
        { side: 0, cls: 'warden', c: 7, r: 6 },
        { side: 1, cls: 'lancer', c: 8, r: 6 },
        { side: 0, cls: 'fighter', c: 0, r: 0 },   // r19 filler: side 0 off the floor
        { side: 1, cls: 'fighter', c: 14, r: 11 }, // r19 filler: side 1 off the floor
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
        { side: 0, cls: 'fighter', c: 0, r: 0 },   // r19 filler: attacker off the floor
    ], { phase: 'player', tiles: [[7, 6, 2]] })
    r.check('combat: +2 elevation buys +4 damage (6+4−1 = 9)', damageOf(gsE, at(gsE, 0), at(gsE, 1)) === 9)
    const gsE3 = scene([
        { side: 0, cls: 'warden', c: 7, r: 6 },
        { side: 1, cls: 'lancer', c: 8, r: 6 },
        { side: 0, cls: 'fighter', c: 0, r: 0 },   // r19 filler: attacker off the floor
    ], { phase: 'player', tiles: [[7, 6, 3]] })
    r.check('combat: elevation 3 still caps at +4 (not +6)', damageOf(gsE3, at(gsE3, 0), at(gsE3, 1)) === 9)
    // grove/ruin cover: −1 def
    const gsG = scene([
        { side: 0, cls: 'lancer', c: 7, r: 6 },
        { side: 1, cls: 'warden', c: 8, r: 6 },
        { side: 0, cls: 'fighter', c: 0, r: 0 },   // r19 filler: attacker off the floor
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
        { side: 0, cls: 'fighter', c: 0, r: 0 },   // r19 filler: attacker off the floor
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
        { side: 0, cls: 'fighter', c: 0, r: 0 },   // r19 filler: threat source off the floor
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
        { side: 1, cls: 'fighter', c: 0, r: 0 },        // r19 filler: actor off the floor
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
        { side: 1, cls: 'fighter', c: 0, r: 0 },   // r19 filler: striker off the floor
        { side: 0, cls: 'fighter', c: 14, r: 11 }, // r19 filler: defender off the floor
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
        { side: 0, cls: 'fighter', c: 0, r: 0 },   // r19 filler: warden off the floor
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
        { side: 1, cls: 'fighter', c: 14, r: 11 }, // r19 filler: counterer off the floor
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
        // r19 filler: a second cart keeps side 0 off the floor (the burn
        // would light the probe cart's blade and flip the corridor score).
        // It sits at (12,5) — the centroid stays (12,6), and a cart's reach
        // (mov 2, atk 0 → threat 1) never brushes the corridor tiles.
        { side: 0, cls: 'cart', c: 12, r: 5 },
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
            { side: 0, cls: 'fighter', c: 0, r: 0 },   // r19 filler: striker off the floor
            { side: 1, cls: 'fighter', c: 14, r: 11 }, // r19 filler: counterer off the floor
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
            { side: 0, cls: 'fighter', c: 0, r: 0 },   // r19 filler: shooter off the floor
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
            { side: 0, cls: 'fighter', c: 0, r: 0 },   // r19 filler: lancer off the floor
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
            { side: 0, cls: 'fighter', c: 0, r: 0 },   // r19 filler: lancer off the floor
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
        // the same 8/40. Rung 16's last stand moved it to 7/40: on the
        // cruelest mission the cornered wardens hunt instead of kiting —
        // the last stand makes HOLD THE FORD crueler, not unwinnable (the
        // same move rung 7 documented when it took 9 → 8). Rung 17's bleed
        // re-measured the same 7/40 — the floor's second door did not move
        // the cruelest mission. Rung 18's toll re-measured the same 7/40:
        // the spent-field release did not move HOLD THE FORD either. Still
        // winnable, zero stalls. The pin sits exactly on its bound; either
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
            games === 40 && stalls === 0 && wins >= 7, `win ${wins}/${games}, stall ${stalls}`)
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
    // the stack per further death, the cap, the linear fade on each stamp's
    // OWN window (rung 20's rhythm: depth 1/2/3 → 6/8/10 turns), the zero. The
    // field carries FIVE living units on purpose: rung 18 compresses an open
    // side's window to TOLL_FADE at ≤ TOLL_N (= 4) living, and this pin is
    // about the rung-8/20 fade curve on the open-field windows — the toll gets
    // its own pins in the rung-18 group below. Four far carts keep living at 5.
    const gw = scene([
        { side: 0, cls: 'cart', c: 6, r: 6 },
        { side: 0, cls: 'cart', c: 0, r: 11 },
        { side: 0, cls: 'cart', c: 14, r: 0 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
        { side: 0, cls: 'cart', c: 14, r: 11 },
    ], { turn: 10 })
    gw.grudge[0].set(7, { n: 1, t: 10 })    // fresh, one death  → 10 (rung 7's flat, kept)
    gw.grudge[0].set(8, { n: 2, t: 10 })    // fresh, two deaths → 14
    gw.grudge[0].set(9, { n: 3, t: 10 })    // fresh, three      → 18 (cap weight)
    gw.grudge[0].set(10, { n: 9, t: 10 })   // deep past the cap → 18 (cap holds)
    gw.grudge[0].set(11, { n: 1, t: 7 })    // age 3 of 6        → 5 (half-cooled)
    gw.grudge[0].set(12, { n: 2, t: 5 })    // age 5 of 8        → 21/4 (near-cooled — the rhythm's window)
    gw.grudge[0].set(13, { n: 3, t: 0 })    // age 10 ≥ rhythm window → 0 (cold)
    r.check('rung 8: the weight stacks and cools — 10 / 14 / 18 / cap / half / near / zero',
        grudgeWeight(gw, 0, 7) === 10 && grudgeWeight(gw, 0, 8) === 14 &&
        grudgeWeight(gw, 0, 9) === 18 && grudgeWeight(gw, 0, 10) === 18 &&
        grudgeWeight(gw, 0, 11) === 5 &&
        Math.abs(grudgeWeight(gw, 0, 12) - 21 / 4) < 1e-9 &&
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
        // rung 16: a distant second side-1 unit keeps the brute UN-cornered,
        // so the fade law this pin measures is the one under test — a lone
        // brute would be cornered (last stand) and its grief would never cool.
        { side: 1, cls: 'fighter', c: 0, r: 0 },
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
        // rung 16: a distant second side-0 unit keeps the cart UN-cornered —
        // a lone cart is cornered (last stand) and its grief would never cool.
        { side: 0, cls: 'fighter', c: 0, r: 0 },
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

// ------------------- rung 13: the lead is refused, the trail is the aim ----
{
    // THE REFUSAL — a hand-built trail still carries the retired lead shape
    // (rung 10's `prev`, rung 12's `hist`) and grudgeHunt ignores it: the
    // aim is the last-seen tile, full stop, not a step past it. The extra
    // fields are dead weight, not fuel — a leadable trail is still chased
    // as it stands.
    const s = scene([
        { side: 0, cls: 'cart', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 12, r: 6 },
    ], { turn: 6 })
    s.lastSeen[0][1] = {
        c: 8, r: 6, turn: 6,
        prev: { c: 7, r: 6, turn: 5 },
        hist: [{ c: 7, r: 6, turn: 5 }, { c: 8, r: 6, turn: 6 }],
    }
    s.grudge[0].set(1, { n: 1, t: 6 })
    const aim = grudgeHunt(s, at(s, 0))
    r.check('rung 13: the lead is refused — a leadable trail still chases the last tile',
        !!aim && aim.id === 1 && aim.c === 8 && aim.r === 6, JSON.stringify(aim))

    // THE SIGHTING — computeVision stamps the bare tile: {c, r, turn} and
    // nothing else. A fresh sighting carries no heading; a re-sighting after
    // the killer moved still carries none. The lead machinery is gone from
    // the memory itself, not just from the reader. (The vigil's sight 6
    // covers odd-r distances 4 at (10,6) and 5 at (11,6) from (6,6), flat.)
    const rg = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 10, r: 6 },
    ])
    const m0 = rg.lastSeen[0][1]
    r.check('rung 13: the sighting is the bare tile — no prev, no hist',
        m0 && m0.c === 10 && m0.r === 6 && m0.turn === 1 &&
            !('prev' in m0) && !('hist' in m0), JSON.stringify(m0))
    at(rg, 1).c = 11
    rg.turn = 7
    computeVision(rg, 0)
    const m1 = rg.lastSeen[0][1]
    r.check('rung 13: the re-sighting is bare too — the memory carries no heading',
        m1 && m1.c === 11 && m1.r === 6 && m1.turn === 7 &&
            !('prev' in m1) && !('hist' in m1), JSON.stringify(m1))

    // HASH — the bare trail still rides the state hash (rung 9's ride
    // survives the refusal), and the retired fields ride NOTHING: a stale
    // `prev` slapped on the sighting changes no hash. Dead, not dormant.
    const gsh = scene([{ side: 0, cls: 'cart', c: 6, r: 6 }])
    const hA = stateHash(gsh)
    gsh.lastSeen[0][3] = { c: 1, r: 1, turn: 1 }
    const hB = stateHash(gsh)
    gsh.lastSeen[0][3] = { c: 1, r: 1, turn: 1, prev: { c: 2, r: 2, turn: 1 } }
    r.check('rung 13: the bare trail rides the hash — the dead fields ride nothing',
        hB !== hA && stateHash(gsh) === hB)
}

// ------------- #6504 item 1: the grudge telegraph — presentation, pinned ----
{
    // The telegraph adds no law: the hunt is rung 9's, the ghost is a pure
    // read of the grudge book + trail, and the `grudge` event REPORTS a
    // decision cpuActUnit already made (stateHash covers units+grudge+
    // lastSeen only — events cannot perturb any pin above). What is new needs
    // holding honest anyway: the ghost must cool on the grudge's own clock,
    // and the event must fire on exactly the hunt steps and no others.

    // GHOST — a fresh stamp with a trail: the ghost stands on the last-seen
    // tile at full strength (age 0 of GRUDGE_FADE).
    const gsG = scene([{ side: 0, cls: 'vigil', c: 2, r: 6 }], { turn: 2 })
    gsG.grudge[0].set(1, { n: 1, t: 2 })
    gsG.lastSeen[0][1] = { c: 1, r: 11, turn: 2 }
    const gG = grudgeGhost(gsG, 0, 1)
    r.check('#6504 ghost: a fresh grudge stands on its trail, at full strength',
        !!gG && gG.c === 1 && gG.r === 11 && gG.fresh === 1, JSON.stringify(gG))

    // COOLED — the ghost shares the grudge's fade clock: at age GRUDGE_FADE
    // the hunt weight is 0 (rung 9) and so is the ghost.
    gsG.turn = 2 + 6
    r.check('#6504 ghost: a cooled grudge leaves no ghost', grudgeGhost(gsG, 0, 1) === null)

    // NO STAMP — a plain memory is not a grudge: the ungrudged never ghost.
    const gsN = scene([{ side: 0, cls: 'vigil', c: 2, r: 6 }], { turn: 6 })
    gsN.lastSeen[0][1] = { c: 1, r: 11, turn: 5 }
    r.check('#6504 ghost: an ungrudged killer has no ghost', grudgeGhost(gsN, 0, 1) === null)

    // STAMP WITHOUT TRAIL — markGrudge refuses unseen killers, but a
    // hand-built stamp with no trail still has nowhere to stand: null, not a
    // crash (the paint loop must never meet undefined).
    const gsT = scene([{ side: 0, cls: 'vigil', c: 2, r: 6 }], { turn: 6 })
    gsT.grudge[0].set(1, { n: 1, t: 5 })
    r.check('#6504 ghost: a stamp without a trail stands on nothing',
        grudgeGhost(gsT, 0, 1) === null)

    // MONOTONE COOLING, THEN EXIT — turn by turn on the same clock the paint
    // loop reads `fresh` from, dimming strictly, until the ghost is gone.
    const gsM = scene([{ side: 0, cls: 'vigil', c: 2, r: 6 }], { turn: 1 })
    gsM.grudge[0].set(1, { n: 1, t: 1 })
    gsM.lastSeen[0][1] = { c: 1, r: 11, turn: 1 }
    let coolMonotone = true
    let coolPrev = Infinity
    for (let t = 1; t <= 6; t++) {
        gsM.turn = t
        const g = grudgeGhost(gsM, 0, 1)
        if (g) {
            if (g.fresh >= coolPrev) coolMonotone = false
            coolPrev = g.fresh
        }
    }
    gsM.turn = 7
    r.check('#6504 ghost: the memory dims strictly, then goes',
        coolMonotone && grudgeGhost(gsM, 0, 1) === null)

    // RE-STAMP RE-IGNITES — a new kill re-stamps the book on the current
    // turn; the ghost jumps back to full strength on the NEW trail tile.
    gsM.grudge[0].set(1, { n: 2, t: 7 })
    gsM.lastSeen[0][1] = { c: 4, r: 9, turn: 7 }
    const gR = grudgeGhost(gsM, 0, 1)
    r.check('#6504 ghost: a re-stamp re-ignites at full strength on the new trail',
        !!gR && gR.fresh === 1 && gR.c === 4 && gR.r === 9, JSON.stringify(gR))

    // THE EVENT — rung 9's A/B scene, stamped: the vigil's hunt step carries
    // exactly one grudge report naming the prey and its trail tile. The same
    // step is pinned by rung 9 A/B; here it must ALSO speak.
    const evScene = (stamped) => {
        const g = scene([
            { side: 0, cls: 'vigil', c: 2, r: 6 },
            { side: 1, cls: 'fighter', c: 12, r: 6 },
            { side: 1, cls: 'fighter', c: 13, r: 8 },
        ], { turn: 6 })
        g.lastSeen[0][1] = { c: 7, r: 6, turn: 5 }
        g.lastSeen[0][2] = { c: 1, r: 11, turn: 2 }
        if (stamped) g.grudge[0].set(2, { n: 1, t: 2 })
        return g
    }
    const gsE = evScene(true)
    if (visibleTo(gsE, 0, 12, 6) || visibleTo(gsE, 0, 13, 8)) {
        r.skip('#6504 event', 'scene drifted — a foe is in view')
    } else {
        cpuActUnit(gsE, at(gsE, 0))
        const ge = gsE.events.filter((e) => e.type === 'grudge')
        r.check('#6504 event: the hunt step reports itself once — prey and trail named',
            ge.length === 1 && ge[0].id === 0 && ge[0].side === 0 &&
            ge[0].prey === 2 && ge[0].at[0] === 1 && ge[0].at[1] === 11 && ge[0].turn === 6,
            JSON.stringify(ge))
    }

    // NO REPORT ON ANY OTHER STEP — the sting belongs to the hunt alone.
    // Memory walk (rung 9 A/B, unstamped): fresher trail, no grudge, silence.
    const gsEM = evScene(false)
    cpuActUnit(gsEM, at(gsEM, 0))
    r.check('#6504 event: a memory walk says nothing',
        gsEM.events.filter((e) => e.type === 'grudge').length === 0)

    // Haul duty past a live grudge (rung 9's cart): the goal branch wins,
    // the grudge book stays silent.
    const gsED = scene([
        { side: 0, cls: 'cart', c: 2, r: 6, goal: { c: 12, r: 6 } },
        { side: 1, cls: 'fighter', c: 12, r: 2 },
    ], { turn: 6 })
    gsED.grudge[0].set(1, { n: 1, t: 6 })
    gsED.lastSeen[0][1] = { c: 0, r: 9, turn: 5 }
    cpuActUnit(gsED, at(gsED, 0))
    r.check('#6504 event: the hauling cart hauls in silence',
        gsED.events.filter((e) => e.type === 'grudge').length === 0)

    // Prey in view (rung 9's narrowing): `seen` skirmishes, the hunt waits in
    // the fog — a skirmish step is not a grudge step.
    const gsEV = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 1, cls: 'vigil', c: 12, r: 6 },
        { side: 1, cls: 'fighter', c: 2, r: 0 },
    ], { turn: 6, tiles: [[6, 6, 1, 'plain']] })
    gsEV.grudge[0].set(2, { n: 1, t: 6 })
    cpuActUnit(gsEV, at(gsEV, 0))
    r.check('#6504 event: prey in view skirmishes without a grudge report',
        gsEV.events.filter((e) => e.type === 'grudge').length === 0)

    // The wounded fall back (rung 9's fall-back): it returns before the move
    // chain — no step, no report.
    const gsEW = scene([
        { side: 0, cls: 'vigil', c: 2, r: 6, hp: 4 },
        { side: 1, cls: 'fighter', c: 12, r: 6 },
    ], { turn: 6 })
    gsEW.grudge[0].set(1, { n: 1, t: 5 })
    gsEW.lastSeen[0][1] = { c: 7, r: 6, turn: 5 }
    const resEW = cpuActUnit(gsEW, at(gsEW, 0))
    r.check('#6504 event: the wounded fall back without a grudge report',
        !!resEW && resEW.fallback === true &&
        gsEW.events.filter((e) => e.type === 'grudge').length === 0)
}

// ------------------------------------------ rung 15: the war ledger ----
{
    // THE READER — the grudge memory the sim already stamps, made readable
    // by the human half (rung 9's CPU-only law gap). No law ships: the rows
    // are the memory, in the order a player reads them. Fog honesty is the
    // stamp's law carried THROUGH the reader: a row never carries the
    // killer's current tile unless this side can see it right now.

    // FRESH — no memory, no rows, either side.
    const fresh = scene([
        { side: 0, cls: 'warden', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 12, r: 6 },
    ])
    r.check('ledger: a fresh memory carries no rows',
        ledgerRows(fresh, 0).length === 0 && ledgerRows(fresh, 1).length === 0)

    // RECORD — off the REAL stamp: the brute finishes the hp-1 fighter (the
    // dying unit's own sight witnesses the killer, rung 7's law); the cart
    // keeps side 0 alive but cannot see the brute after the kill. The row
    // reads back: class, depth 1, the weight law verbatim, and the TRAIL —
    // not the brute's post-move tile (fog: the reader knows only the memory).
    const rec = scene([
        { side: 1, cls: 'brute', c: 7, r: 6 },
        { side: 0, cls: 'fighter', c: 6, r: 6, hp: 1 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
    ])
    cpuActUnit(rec, at(rec, 0))
    if (!rec.grudge[0].size) {
        r.skip('ledger: the record row', 'scene drifted — no stamp')
    } else {
        const row = ledgerRows(rec, 0)[0]
        r.check('ledger: a CPU kill writes the record row — class, depth, weight law, trail not position',
            row && row.id === 0 && row.cls === 'brute' && row.alive && row.n === 1 &&
            row.age === 0 && row.w === grudgeWeight(rec, 0, 0) && row.w === 10 &&
            !row.seen && row.c === -1 && row.r === -1 &&
            row.trail && row.trail.c === 7 && row.trail.r === 6 && row.trail.age === 0,
            JSON.stringify(row))
    }

    // IN SIGHT — the vigil sees the grudged fighter itself: the row carries
    // the CURRENT tile (sight is this side's own knowledge — honest).
    const vis = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 8, r: 6 },
    ])
    if (hexDist(6, 6, 8, 6) > CLASSES.vigil.sight) {
        r.skip('ledger: the in-sight row', 'scene drifted — the foe is out of sight')
    } else {
        vis.grudge[0].set(1, { n: 1, t: 1 })
        const row = ledgerRows(vis, 0)[0]
        r.check('ledger: an in-sight killer rides its current tile',
            row && row.seen && row.alive && row.c === 8 && row.r === 6 && row.w === 10,
            JSON.stringify(row))
    }

    // FOG / SLAIN / COOLED — one hand-built stamp on a far killer, walked
    // through time: off-sight the row shows the trail and NO position; the
    // stamp's OWN rhythm window cools it; a dead killer is marked SLAIN,
    // never hunted. Five living on the field (rung 20): the cooled leg
    // measures the open-field window, not the toll's.
    const fog = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 13, r: 6 },
        // rung 16: distant side-0 units keep the vigil UN-cornered —
        // a lone vigil is cornered (last stand) and the fade would never
        // cool — and hold the field open (5 living, past the toll's bell).
        { side: 0, cls: 'fighter', c: 0, r: 0 },
        { side: 0, cls: 'cart', c: 1, r: 0 },
        { side: 0, cls: 'brute', c: 2, r: 0 },
    ], { turn: 1 })
    if (hexDist(6, 6, 13, 6) <= CLASSES.vigil.sight) {
        r.skip('ledger: the fog row', 'scene drifted — the killer is in sight')
    } else {
        fog.grudge[0].set(1, { n: 2, t: 1 })
        fog.lastSeen[0][1] = { c: 12, r: 6, turn: 1 }
        const hot = ledgerRows(fog, 0)[0]
        r.check('ledger: an off-sight killer carries the trail, never the tile',
            hot && !hot.seen && hot.c === -1 && hot.w === 14 &&   // n:2 → 10+4, age 0
            hot.trail && hot.trail.c === 12 && hot.trail.age === 0,
            JSON.stringify(hot))
        fog.turn = 1 + GRUDGE_FADE + GRUDGE_RHYTHM
        const cooled = ledgerRows(fog, 0)[0]
        r.check('ledger: the rhythm cools the row — weight zero at the stamp\'s own window',
            cooled && cooled.w === 0 && cooled.age === GRUDGE_FADE + GRUDGE_RHYTHM &&
            cooled.window === GRUDGE_FADE + GRUDGE_RHYTHM,
            JSON.stringify(cooled))
        at(fog, 1).alive = false
        const slain = ledgerRows(fog, 0)[0]
        r.check('ledger: a dead killer is marked, not hunted',
            slain && !slain.alive && !slain.seen && slain.c === -1,
            JSON.stringify(slain))
    }

    // SORT — hot rows first, hottest first; cooled rows after, freshest
    // memory first. Three far killers, one scene, one read.
    const sort = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 13, r: 6 },   // id 1 — hot, w 10
        { side: 1, cls: 'brute', c: 13, r: 1 },     // id 2 — hot, w 18 (n:3)
        { side: 1, cls: 'fighter', c: 0, r: 11 },   // id 3 — cooled (age = FADE)
        // rung 16: a distant second side-0 unit keeps the vigil UN-cornered —
        // a lone vigil is cornered (last stand) and the cooled row would stay hot.
        { side: 0, cls: 'fighter', c: 0, r: 0 },
    ], { turn: 1 + GRUDGE_FADE })
    const far = [[13, 6], [13, 1], [0, 11]].every(([c, rr]) => hexDist(6, 6, c, rr) > CLASSES.vigil.sight)
    if (!far) {
        r.skip('ledger: the sort', 'scene drifted — a killer is in sight')
    } else {
        sort.grudge[0].set(1, { n: 1, t: 1 + GRUDGE_FADE })   // hot, w 10
        sort.grudge[0].set(2, { n: 3, t: 1 + GRUDGE_FADE })   // hot, w 18
        sort.grudge[0].set(3, { n: 1, t: 1 })                 // cooled — age 6 = its n:1 window (GRUDGE_FADE)
        const order = ledgerRows(sort, 0).map((row) => row.id).join()
        r.check('ledger: hot before cooled, hottest first', order === '2,1,3', order)
    }

    // MIX — the two sides' memories never cross the reader.
    const mix = scene([
        { side: 0, cls: 'warden', c: 6, r: 6 },
        { side: 1, cls: 'fighter', c: 12, r: 6 },
    ])
    mix.grudge[1].set(0, { n: 1, t: 1 })
    r.check('ledger: the two sides never mix — side 1\'s memory reads only side 1',
        ledgerRows(mix, 0).length === 0 && ledgerRows(mix, 1).length === 1)
}

// ------------------------------ rung 16: the last stand (endgame pressure) ----
{
    // THE LAW — lastStand(gs, side): own > 0 && own <= LAST_STAND_N living
    // units, with at least one living enemy. Zero living is GONE, not
    // cornered; a field with no enemy is not a cornering (the rung-8 weight
    // pin's cart-against-no-one field stays un-cornered — the floor must not
    // reach hand-built 1-vs-nobody scenes).
    const one = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 1, cls: 'brute', c: 8, r: 6 },
    ])
    const two = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 0, cls: 'fighter', c: 4, r: 6 },
        { side: 1, cls: 'brute', c: 8, r: 6 },
    ])
    const lone = scene([{ side: 0, cls: 'vigil', c: 6, r: 6 }])
    r.check('rung 16: the law — LAST_STAND_N is 1; one living unit against a living enemy is cornered',
        LAST_STAND_N === 1 && lastStand(one, 0) && lastStand(one, 1))
    r.check('rung 16: the law — the count is per side: the pair stands, the lone brute is cornered',
        !lastStand(two, 0) && lastStand(two, 1))
    r.check('rung 16: the law — a field with no enemy is not a cornering',
        !lastStand(lone, 0))
    at(one, 1).alive = false
    r.check('rung 16: the law — the wiped side is gone, not cornered; its winner too',
        !lastStand(one, 0) && !lastStand(one, 1))

    // ONE SCENE, THREE READ SITES — an aged stamp (age 6 = FADE, cold on an
    // open field) with a trail, on a field whose holder is either CORNERED
    // (lone cart) or not (cart + a distant second unit). The only difference
    // between the two fields is that second unit; every read site must
    // answer cornered-hot-at-full-stack / open-cooled-to-nothing.
    const standScene = (lone) => {
        const g = scene([
            { side: 0, cls: 'cart', c: 6, r: 6 },
            { side: 1, cls: 'brute', c: 12, r: 6 },
            { side: 0, cls: 'fighter', c: 0, r: 0 },
        ], { turn: 8 })
        g.lastSeen[0][1] = { c: 11, r: 6, turn: 2 }
        g.grudge[0].set(1, { n: 2, t: 0 })   // age 8 ≥ the rhythm window (n:2 → 8); cornered floors at full stack 14, open reads cold
        if (lone) at(g, 2).alive = false     // the cart alone: cornered
        return g
    }
    const sLone = standScene(true), sOpen = standScene(false)
    const huntLone = grudgeHunt(sLone, at(sLone, 0))
    r.check('rung 16: the floor — the cornered side\'s aged grudge holds full stack, ghost vivid, hunt alive',
        lastStand(sLone, 0) && grudgeWeight(sLone, 0, 1) === 14 &&
        grudgeGhost(sLone, 0, 1)?.fresh === 1 &&
        !!huntLone && huntLone.id === 1 && huntLone.w === 14,
        `w ${grudgeWeight(sLone, 0, 1)}, ghost ${JSON.stringify(grudgeGhost(sLone, 0, 1))}, hunt ${JSON.stringify(huntLone)}`)
    r.check('rung 16: the open field cools as before — zero weight, no ghost, nothing to hunt',
        !lastStand(sOpen, 0) && grudgeWeight(sOpen, 0, 1) === 0 &&
        grudgeGhost(sOpen, 0, 1) === null && grudgeHunt(sOpen, at(sOpen, 0)) === null,
        `w ${grudgeWeight(sOpen, 0, 1)}`)

    // THE FLOOR LEAVES FRESH ALONE — a fresh stamp reads the same weight
    // cornered or not (age 0 → full stack either way): the floor only ever
    // yields the fade, it never adds.
    const freshA = standScene(true), freshB = standScene(false)
    freshA.grudge[0].set(1, { n: 2, t: 8 })
    freshB.grudge[0].set(1, { n: 2, t: 8 })
    r.check('rung 16: the floor never adds — a fresh stamp reads the same cornered or not',
        grudgeWeight(freshA, 0, 1) === 14 && grudgeWeight(freshB, 0, 1) === 14)

    // THE DUALITY — one field, both maps: the WINNER's feuds still cool (the
    // fade runs on for every side that is not cornered) while the CORNERED
    // side burns. Identical aged stamps on both sides; only the unit counts
    // differ.
    const dual = scene([
        { side: 0, cls: 'cart', c: 6, r: 6 },
        { side: 1, cls: 'brute', c: 12, r: 6 },
        { side: 1, cls: 'fighter', c: 0, r: 0 },
    ], { turn: 8 })
    dual.grudge[0].set(1, { n: 2, t: 0 })   // side 0 — cornered, age 8 (the floor holds it at any age)
    dual.grudge[1].set(0, { n: 2, t: 0 })   // side 1 — winner, age 8 = its rhythm window → cold
    r.check('rung 16: the duality — the winner\'s feuds cool, the cornered side burns to the last ember',
        lastStand(dual, 0) && !lastStand(dual, 1) &&
        grudgeWeight(dual, 0, 1) === 14 && grudgeWeight(dual, 1, 0) === 0,
        `cornered w ${grudgeWeight(dual, 0, 1)}, winner w ${grudgeWeight(dual, 1, 0)}`)

    // THE FLIP THROUGH THE BRAIN — the cornered side's aged DEEP grudge still
    // reorders the trade: the lone brute (53 fighter + 18 floored > 59
    // vigil) strikes the grudged fighter; the same brute with a second unit
    // alive reads the cooled stamp at zero and takes the juicier base
    // target. The stamps are identical — only the cornering differs.
    const n0 = neighbors(6, 6).find((p) => !(p.c === 7 && p.r === 6))
    const flipScene = (lone) => {
        const g = scene([
            { side: 1, cls: 'brute', c: 6, r: 6 },
            { side: 0, cls: 'vigil', c: 7, r: 6 },
            { side: 0, cls: 'fighter', c: n0.c, r: n0.r, hp: 12 },
            ...(lone ? [] : [{ side: 1, cls: 'fighter', c: 0, r: 0 }]),
        ], { turn: 8 })
        g.grudge[1].set(2, { n: 3, t: 2 })   // age 6 = FADE; n:3 → full stack 18
        return g
    }
    const gLone = flipScene(true), gOpen = flipScene(false)
    cpuActUnit(gLone, at(gLone, 0))
    const defLone = attacksIn(gLone).map((e) => e.def)
    cpuActUnit(gOpen, at(gOpen, 0))
    const defOpen = attacksIn(gOpen).map((e) => e.def)
    r.check('rung 16: the flip — the cornered brute strikes on cooled memory; the open brute reverts to base',
        defLone.length === 1 && defLone[0] === 2 &&
        defOpen.length === 1 && defOpen[0] === 1,
        `cornered struck ${JSON.stringify(defLone)}, open struck ${JSON.stringify(defOpen)}`)
}

// ------------------------------ rung 17: the bleed (the floor's second door) ----
{
    // THE LAW — bleeds(gs, side): own > 0 && foe > 0 && dOwn >= dFoe + BLEED_N.
    // A side that holds the field but is down two or more bodies than the
    // enemy has lost is on the floor even with plenty of units alive. The
    // margin boundary is the whole law: ONE extra grave is a scratch, TWO is
    // a memory (BLEED_N = 2, the BLOOD_N precedent).
    //
    // bleedField(d0, d1): two living on each side, `d0`/`d1` dead reserves
    // buried per side. Ids: 0-1 side 0 living, 2-3 side 1 living, 4-6 side 0
    // reserves, 7-9 side 1 reserves.
    const bleedField = (d0, d1, turn = 1) => {
        const g = scene([
            { side: 0, cls: 'vigil', c: 6, r: 6 },
            { side: 0, cls: 'fighter', c: 4, r: 6 },
            { side: 1, cls: 'brute', c: 12, r: 6 },
            { side: 1, cls: 'vigil', c: 13, r: 6 },
            { side: 0, cls: 'cart', c: 0, r: 0 },
            { side: 0, cls: 'brute', c: 1, r: 0 },
            { side: 0, cls: 'fighter', c: 2, r: 0 },
            { side: 1, cls: 'cart', c: 14, r: 6 },
            { side: 1, cls: 'brute', c: 13, r: 7 },
            { side: 1, cls: 'vigil', c: 12, r: 7 },
        ], { turn })
        for (let i = 0; i < d0; i++) at(g, 4 + i).alive = false
        for (let i = 0; i < d1; i++) at(g, 7 + i).alive = false
        return g
    }
    r.check('rung 17: the law — BLEED_N is 2; one extra grave is a scratch, two is a memory',
        BLEED_N === 2 &&
        !bleeds(bleedField(1, 0), 0) && bleeds(bleedField(2, 0), 0))
    r.check('rung 17: the law — the margin is per side: side 0 down two bleeds, side 1 (even) does not',
        bleeds(bleedField(2, 0), 0) && !bleeds(bleedField(2, 0), 1) &&
        !bleeds(bleedField(0, 0), 0) && !bleeds(bleedField(0, 0), 1))
    r.check('rung 17: the law — the margin survives the enemy\'s dead: 2-vs-1 is still a scratch, 3-vs-1 bleeds',
        !bleeds(bleedField(2, 1), 0) && bleeds(bleedField(3, 1), 0))
    {
        // guards: the same shapes that keep the cornered law honest — a field
        // with no enemy is not a bleed, and a wiped side is gone, not bleeding
        const noFoe = scene([
            { side: 0, cls: 'vigil', c: 6, r: 6 },
            { side: 0, cls: 'cart', c: 0, r: 0 },
            { side: 0, cls: 'brute', c: 1, r: 0 },
        ])
        at(noFoe, 1).alive = false; at(noFoe, 2).alive = false
        const wiped = bleedField(2, 0)
        for (const u of wiped.units) if (u.side === 0) u.alive = false
        r.check('rung 17: the law — no enemy is not a bleed; a wiped side is gone, not bleeding',
            !bleeds(noFoe, 0) && !bleeds(noFoe, 1) && !bleeds(wiped, 0) && !bleeds(wiped, 1))
    }

    // THE FLOOR REACHES THE BLEEDING-NOT-CORNERED SIDE — a pair of living
    // units (own 2 > LAST_STAND_N) down two reserves: cornered says no, the
    // bleed says floor. Aged stamp (age 8 = the n:2 rhythm window — an open
    // side would read it cold) on the bleeding side must read full stack,
    // vivid ghost, live hunt — every read site the cornered floor reads,
    // through the same lastStand() door.
    const bleedFloor = bleedField(2, 0, 8)
    bleedFloor.lastSeen[0][2] = { c: 11, r: 6, turn: 2 }
    bleedFloor.grudge[0].set(2, { n: 2, t: 0 })   // age 8 ≥ the n:2 window; floor holds the full stack 14
    const bleedHunt = grudgeHunt(bleedFloor, at(bleedFloor, 0))
    r.check('rung 17: the floor — a bleeding-not-cornered side\'s aged grudge holds full stack, ghost vivid, hunt alive',
        lastStand(bleedFloor, 0) &&
        grudgeWeight(bleedFloor, 0, 2) === 14 &&
        grudgeGhost(bleedFloor, 0, 2)?.fresh === 1 &&
        !!bleedHunt && bleedHunt.id === 2 && bleedHunt.w === 14,
        `w ${grudgeWeight(bleedFloor, 0, 2)}, ghost ${JSON.stringify(grudgeGhost(bleedFloor, 0, 2))}, hunt ${JSON.stringify(bleedHunt)}`)

    // THE FLOOR NEVER ADDS — a fresh stamp (age 0) reads the same bleeding or
    // not: the bleed only ever yields the fade, it never stacks.
    const freshBleed = bleedField(2, 0, 8), freshEven = bleedField(0, 0, 8)
    freshBleed.grudge[0].set(2, { n: 2, t: 8 })
    freshEven.grudge[0].set(2, { n: 2, t: 8 })
    r.check('rung 17: the floor never adds — a fresh stamp reads the same bleeding or not',
        grudgeWeight(freshBleed, 0, 2) === 14 && grudgeWeight(freshEven, 0, 2) === 14)

    // THE DUALITY, WIDENED — pressure burns on BOTH doors, comfort still
    // cools: side 0 bleeds (down two) and burns at full stack; side 1 holds
    // the field with even graves and its identical aged stamp cools to zero.
    const dualBleed = bleedField(2, 0, 8)
    dualBleed.grudge[0].set(2, { n: 2, t: 0 })   // side 0 — bleeding, age 8 (the floor holds at any age)
    dualBleed.grudge[1].set(0, { n: 2, t: 0 })   // side 1 — comfortable, age 8 = its n:2 window → cold
    r.check('rung 17: the duality — the bleeding side burns, the comfortable side\'s feuds still cool',
        lastStand(dualBleed, 0) && !lastStand(dualBleed, 1) &&
        grudgeWeight(dualBleed, 0, 2) === 14 && grudgeWeight(dualBleed, 1, 0) === 0,
        `bleeding w ${grudgeWeight(dualBleed, 0, 2)}, comfort w ${grudgeWeight(dualBleed, 1, 0)}`)

    // BOTH DOORS AGREE — a side that is cornered AND bleeding reads the floor
    // once; and the cornered-only side (down no reserves) still floors, so
    // rung 16's door is untouched by the widening.
    const bothDoors = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
        { side: 0, cls: 'brute', c: 1, r: 0 },
        { side: 1, cls: 'brute', c: 12, r: 6 },
        { side: 1, cls: 'fighter', c: 13, r: 6 },
    ], { turn: 8 })
    at(bothDoors, 1).alive = false; at(bothDoors, 2).alive = false
    const corneredOnly = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 1, cls: 'brute', c: 12, r: 6 },
        { side: 1, cls: 'fighter', c: 13, r: 6 },
        { side: 1, cls: 'cart', c: 0, r: 0 },
        { side: 1, cls: 'brute', c: 1, r: 0 },
    ], { turn: 8 })
    at(corneredOnly, 3).alive = false; at(corneredOnly, 4).alive = false
    r.check('rung 17: both doors — cornered-and-bleeding floors once; cornered-only still floors (rung 16 intact)',
        lastStand(bothDoors, 0) && lastStand(corneredOnly, 0) && !bleeds(corneredOnly, 0))
    {
        // the doors, pulled apart: cornered() is the rung-16 door alone — a
        // bleeding PAIR stands (own 2 > LAST_STAND_N), a lone blade is
        // cornered — and lastStand() is exactly the union of the two doors.
        const loneBlade = scene([
            { side: 0, cls: 'vigil', c: 6, r: 6 },
            { side: 1, cls: 'brute', c: 12, r: 6 },
        ])
        const pairField = bleedField(2, 0)
        r.check('rung 17: the doors — cornered() is the rung-16 door alone; lastStand() is their union',
            cornered(loneBlade, 0) && cornered(loneBlade, 1) &&
            !cornered(pairField, 0) && bleeds(pairField, 0) &&
            lastStand(pairField, 0) && lastStand(loneBlade, 0) &&
            lastStand(pairField, 0) === (cornered(pairField, 0) || bleeds(pairField, 0)))
    }

    // THE FLIP THROUGH THE BRAIN, VIA THE BLEED — the same aged deep grudge
    // that cooled on an even field now reorders the trade: side 1's brute
    // (down two reserves, bleeding) strikes the grudged fighter; the same
    // brute with its reserves alive reads the cooled stamp at zero and takes
    // the juicier base target. Identical stamps — only the graves differ.
    const n0 = neighbors(6, 6).find((p) => !(p.c === 7 && p.r === 6))
    const bleedFlip = (bleed) => {
        const g = scene([
            { side: 1, cls: 'brute', c: 6, r: 6 },
            { side: 0, cls: 'vigil', c: 7, r: 6 },
            { side: 0, cls: 'fighter', c: n0.c, r: n0.r, hp: 12 },
            { side: 1, cls: 'fighter', c: 0, r: 0 },
            { side: 1, cls: 'cart', c: 14, r: 6 },
            { side: 1, cls: 'vigil', c: 13, r: 7 },
        ], { turn: 12 })
        g.grudge[1].set(2, { n: 3, t: 2 })   // age 10 = the n:3 rhythm window; the bleeding brute floors at 18, the even field reads cold
        if (bleed) { at(g, 4).alive = false; at(g, 5).alive = false }
        return g
    }
    const gBled = bleedFlip(true), gEven = bleedFlip(false)
    cpuActUnit(gBled, at(gBled, 0))
    const defBled = attacksIn(gBled).map((e) => e.def)
    cpuActUnit(gEven, at(gEven, 0))
    const defEven = attacksIn(gEven).map((e) => e.def)
    r.check('rung 17: the flip — the bleeding brute strikes on cooled memory; the even-field brute reverts to base',
        defBled.length === 1 && defBled[0] === 2 &&
        defEven.length === 1 && defEven[0] === 1,
        `bled struck ${JSON.stringify(defBled)}, even struck ${JSON.stringify(defEven)}`)
}

// ------------------------------ rung 18: the toll (the window fits the world) ----
{
    // THE LAW — grudgeFade(gs, side): an OPEN side's fade window is GRUDGE_FADE
    // (6) while the field holds its strength, and compresses to TOLL_FADE (2)
    // when the TOTAL living on the board is ≤ TOLL_N (= 4, under half of the
    // 9–10 unit start). The floor (lastStand) never reads a compressed window:
    // cornered-and-bleeding sides keep the full fade — the toll yields the
    // fade and never adds, the mirror of rung 16/17. Rung 14 measured the
    // need: 57% of games ended before the 6-turn window elapsed, so "comfort
    // cools" was dead code (9.3% of games ever saw a faded pair). The toll
    // reads the FIELD, not the clock, and one reader — grudgeFade — feeds
    // grudgeWeight, grudgeGhost and the ledger's HOT countdown.
    //
    // tollField(n0, n1): n0 living on side 0, n1 on side 1, all open (own >
    // LAST_STAND_N on both, no graves dug). Positions are spaced; ids follow
    // spec order.
    const tollField = (n0, n1, turn = 1) => {
        const spots = [[6, 6], [4, 6], [8, 6], [6, 5], [6, 7], [4, 5], [8, 7], [5, 6], [7, 6]]
        const spec = []
        for (let i = 0; i < n0; i++) spec.push({ side: 0, cls: i === 0 ? 'vigil' : 'fighter', c: spots[i][0], r: spots[i][1] })
        for (let i = 0; i < n1; i++) spec.push({ side: 1, cls: i === 0 ? 'brute' : 'vigil', c: spots[n0 + i][0], r: spots[n0 + i][1] })
        return scene(spec, { turn })
    }
    r.check('rung 18: the law — TOLL_N is 4, TOLL_FADE is 2; one turn of burn, then release — two is a memory',
        TOLL_N === 4 && TOLL_FADE === 2)
    r.check('rung 18: the law — the field reads whole: five living hold the full window on BOTH sides',
        grudgeFade(tollField(3, 2), 0) === GRUDGE_FADE && grudgeFade(tollField(3, 2), 1) === GRUDGE_FADE &&
        !tolls(tollField(3, 2)))
    r.check('rung 18: the law — at the bell the window compresses on BOTH sides at once',
        grudgeFade(tollField(2, 2), 0) === TOLL_FADE && grudgeFade(tollField(2, 2), 1) === TOLL_FADE &&
        tolls(tollField(2, 2)))
    {
        // the boundary is the whole law: one more living unit and the full
        // window returns — and the dead do not count toward the field.
        const spent = tollField(2, 2)
        const crowded = tollField(3, 2)
        const down = tollField(3, 2)
        at(down, 3).alive = false; at(down, 4).alive = false   // 3 living — still under the bell
        r.check('rung 18: the law — the boundary is the bell: 5 living → 6, 4 → 2, 3 → 2; corpses never lift the toll',
            grudgeFade(crowded, 0) === GRUDGE_FADE &&
            grudgeFade(spent, 0) === TOLL_FADE &&
            grudgeFade(down, 0) === TOLL_FADE &&
            tolls(down) && !tolls(crowded),
            `crowded ${grudgeFade(crowded, 0)}, spent ${grudgeFade(spent, 0)}, down ${grudgeFade(down, 0)}`)
    }
    r.check('rung 18: the floor never reads the toll — a cornered side on a spent field keeps the full window',
        (() => {
            // lone warden vs three: 4 living, toll on the field — but side 0
            // is cornered (own 1 ≤ LAST_STAND_N, foe alive) so its window is
            // the full GRUDGE_FADE, never TOLL_FADE. Side 1 is open on the
            // same spent field and DOES read the compressed window: the toll
            // yields the fade to the burning side and never to the comfortable.
            const g = scene([
                { side: 0, cls: 'vigil', c: 6, r: 6 },
                { side: 1, cls: 'brute', c: 12, r: 6 },
                { side: 1, cls: 'fighter', c: 13, r: 6 },
                { side: 1, cls: 'cart', c: 14, r: 6 },
            ], { turn: 8 })
            return tolls(g) && cornered(g, 0) &&
                grudgeFade(g, 0) === GRUDGE_FADE && grudgeFade(g, 1) === TOLL_FADE
        })())
    r.check('rung 18: the floor never reads the toll — a bleeding side on a spent field keeps the full window',
        (() => {
            // two-vs-two living, side 0 down two reserves: bleeding, not
            // cornered — the toll is on the field but side 0's window holds.
            const g = tollField(2, 2, 8)
            g.units.push(
                { id: 20, side: 0, cls: 'cart', c: 0, r: 0, hp: 1, maxHp: 1, acted: false, moved: false, alive: false },
                { id: 21, side: 0, cls: 'cart', c: 1, r: 0, hp: 1, maxHp: 1, acted: false, moved: false, alive: false })
            return tolls(g) && bleeds(g, 0) && !cornered(g, 0) &&
                grudgeFade(g, 0) === GRUDGE_FADE && grudgeFade(g, 1) === TOLL_FADE
        })())

    // WEIGHT under the toll — the A/B that is the rung: an identical aged
    // stamp (n:2 → full stack 14, age 4 of its open-field window 8) reads
    // HALF on the crowded field and ZERO on the spent one — the toll
    // compresses at any depth. Same memory, same age — only the field differs.
    const weightAB = (living) => {
        const g = living === 5 ? tollField(3, 2, 4) : tollField(2, 2, 4)
        g.grudge[0].set(5, { n: 2, t: 0 })   // age 4
        return grudgeWeight(g, 0, 5)
    }
    r.check('rung 18: the weight — the same aged stamp halves on the crowded field, releases on the spent one',
        weightAB(5) === 7 && weightAB(4) === 0,
        `crowded w ${weightAB(5)}, spent w ${weightAB(4)}`)
    r.check('rung 18: the weight — one turn of burn under the toll: age 1 halves, age 2 releases',
        (() => {
            const g = tollField(2, 2, 3)
            g.grudge[0].set(5, { n: 2, t: 2 })   // age 1 of 2
            const w1 = grudgeWeight(g, 0, 5)
            g.turn = 4                            // age 2
            const w2 = grudgeWeight(g, 0, 5)
            return w1 === 7 && w2 === 0
        })())

    // GHOST follows the window — the toll's release is visible: age 2 on a
    // spent field paints nothing; age 1 paints a half-fresh ghost. The floor
    // side's ghost stays vivid under the same field (rung 16 intact).
    r.check('rung 18: the ghost — the spent field releases the ghost at the window; the floor\'s stays vivid',
        (() => {
            const g = tollField(2, 2, 3)
            g.lastSeen[0][5] = { c: 12, r: 6, turn: 2 }
            g.grudge[0].set(5, { n: 2, t: 2 })   // age 1 of 2 → fresh 0.5
            const fresh1 = grudgeGhost(g, 0, 5)
            g.turn = 4                            // age 2 → null
            const gone = grudgeGhost(g, 0, 5)
            const floor = scene([
                { side: 0, cls: 'vigil', c: 6, r: 6 },
                { side: 1, cls: 'brute', c: 12, r: 6 },
                { side: 1, cls: 'fighter', c: 13, r: 6 },
                { side: 1, cls: 'cart', c: 14, r: 6 },
            ], { turn: 8 })
            floor.lastSeen[0][1] = { c: 11, r: 6, turn: 3 }
            floor.grudge[0].set(1, { n: 2, t: 3 })   // age 5 on a cornered side
            const vivid = grudgeGhost(floor, 0, 1)
            return !!fresh1 && fresh1.fresh === 0.5 && gone === null &&
                !!vivid && vivid.fresh === 1
        })(),
        (() => {
            const g = tollField(2, 2, 3)
            g.lastSeen[0][5] = { c: 12, r: 6, turn: 2 }
            g.grudge[0].set(5, { n: 2, t: 2 })
            return `age1 ${JSON.stringify(grudgeGhost(g, 0, 5))}`
        })())

    // HUNT follows the window — the gate is weight > 0: under the toll an age-
    // 2 grudge has nothing to hunt; age 1 still pulls the blade to the trail.
    r.check('rung 18: the hunt — the spent field ends the hunt at the window; one turn of burn still pulls',
        (() => {
            const mk = (age) => {
                const g = scene([
                    { side: 0, cls: 'vigil', c: 6, r: 6 },
                    { side: 1, cls: 'brute', c: 12, r: 6 },
                    { side: 0, cls: 'fighter', c: 0, r: 0 },
                    { side: 0, cls: 'cart', c: 1, r: 0 },
                ], { turn: 2 + age })
                g.lastSeen[0][1] = { c: 11, r: 6, turn: 2 }
                g.grudge[0].set(1, { n: 2, t: 2 })
                return grudgeHunt(g, at(g, 0))
            }
            const young = mk(1)   // age 1 of 2 → w 7 → hunts
            const old = mk(2)     // age 2 → w 0 → nothing to hunt
            return !!young && young.id === 1 && young.w === 7 && old === null
        })())

    // THE DUALITY AT THE BELL — rung 14's dead code, revived: on a spent
    // field the burning side still burns (full stack at any age) while the
    // OPEN side's feuds release fast (age 4 → 0 under the toll, where the
    // crowded field's rhythm window would still hold 7). Pressure and
    // release both read the same field.
    r.check('rung 18: the duality at the bell — the floor burns, the open side releases where comfort once held',
        (() => {
            const g = tollField(2, 2, 8)
            g.units.push(
                { id: 20, side: 0, cls: 'cart', c: 0, r: 0, hp: 1, maxHp: 1, acted: false, moved: false, alive: false },
                { id: 21, side: 0, cls: 'cart', c: 1, r: 0, hp: 1, maxHp: 1, acted: false, moved: false, alive: false })
            g.grudge[0].set(5, { n: 2, t: 2 })   // side 0 — bleeding, age 6
            g.grudge[1].set(0, { n: 2, t: 4 })   // side 1 — open, age 4
            const burn = grudgeWeight(g, 0, 5)
            const release = grudgeWeight(g, 1, 0)
            const crowded = tollField(3, 2, 8)
            crowded.grudge[1].set(0, { n: 2, t: 4 })
            const comfort = grudgeWeight(crowded, 1, 0)
            return lastStand(g, 0) && !lastStand(g, 1) &&
                burn === 14 && release === 0 && comfort === 7
        })(),
        (() => {
            const g = tollField(2, 2, 8)
            g.units.push(
                { id: 20, side: 0, cls: 'cart', c: 0, r: 0, hp: 1, maxHp: 1, acted: false, moved: false, alive: false },
                { id: 21, side: 0, cls: 'cart', c: 1, r: 0, hp: 1, maxHp: 1, acted: false, moved: false, alive: false })
            g.grudge[0].set(5, { n: 2, t: 2 })
            g.grudge[1].set(0, { n: 2, t: 5 })
            return `burn ${grudgeWeight(g, 0, 5)}, release ${grudgeWeight(g, 1, 0)}`
        })())
}

// ------------------------------------- rung 19: the floor's blade (THE BURN) ----
{
    // THE BURN (#6167, rung 19): rungs 16–17 lit the floor and rung 18 bent
    // the window around it — but the floor never touched the FIGHT: the
    // burning side's grief stayed hot while its blade obeyed the same math as
    // an open side's. The burn is the floor's third read: while a side is on
    // the floor — cornered OR bleeding, every door that lights it — its
    // attacks burn for BURN_ATK extra atk. It reads the floor, never the
    // grudge, and it only widens the kill window the wounded veto and the
    // hold-fire floor already read (`f.hp > dmg`): a burning side's kill is
    // easier to take, and the kill is always taken. ONE reader — damageOf
    // (the real strike), strikeScore, counterAgainst and strikeThreat all ask
    // `burnAtk`, so the brain never weighs a blade the strike will not swing.
    r.check('rung 19: the law — BURN_ATK is 3', BURN_ATK === 3)

    // THE READER: both doors' units burn while the side is on the floor
    const mkPair = (filler) => scene(filler ? [
        { side: 0, cls: 'warden', c: 7, r: 6 },
        { side: 1, cls: 'lancer', c: 8, r: 6 },
        { side: 0, cls: 'fighter', c: 0, r: 0 },
        { side: 1, cls: 'fighter', c: 14, r: 11 },
    ] : [
        { side: 0, cls: 'warden', c: 7, r: 6 },
        { side: 1, cls: 'lancer', c: 8, r: 6 },
    ], { phase: 'player' })
    const gsC = mkPair(false)
    const gsO = mkPair(true)
    r.check('rung 19: the reader — a cornered side burns on BOTH banners',
        burnAtk(gsC, at(gsC, 0)) === BURN_ATK && burnAtk(gsC, at(gsC, 1)) === BURN_ATK)
    r.check('rung 19: the reader — an open side is cold, and a full grudge stack cannot light it',
        (() => {
            gsO.grudge[0].set(3, { n: 3, t: 1 })
            return burnAtk(gsO, at(gsO, 0)) === 0 && !lastStand(gsO, 0)
        })())

    // BOTH DOORS: the bleeding side burns too — not cornered, three living
    const gsB = scene([
        { side: 0, cls: 'fighter', c: 1, r: 1 },
        { side: 0, cls: 'fighter', c: 2, r: 1 },
        { side: 0, cls: 'fighter', c: 3, r: 1 },
        { side: 1, cls: 'fighter', c: 12, r: 9 },
        { side: 0, cls: 'fighter', c: 4, r: 1 },
        { side: 0, cls: 'fighter', c: 5, r: 1 },
    ])
    gsB.units[4].alive = false
    gsB.units[5].alive = false
    r.check('rung 19: both doors light the blade — cornered or bleeding',
        !cornered(gsB, 0) && bleeds(gsB, 0) && burnAtk(gsB, at(gsB, 0)) === BURN_ATK)

    // THE SITES AGREE: the real strike, the counter, the threat map
    r.check('rung 19: damageOf burns on the floor (open 5 → cornered 8)',
        damageOf(gsO, at(gsO, 0), at(gsO, 1)) === 5 && damageOf(gsC, at(gsC, 0), at(gsC, 1)) === 8)
    {
        const gsOA = mkPair(true), gsCA = mkPair(false)
        const resOA = attack(gsOA, 0, 1)
        const resCA = attack(gsCA, 0, 1)
        r.check('rung 19: the counter burns on the floor (open 2 → cornered 3)',
            resOA && resCA && resOA.counter === 2 && resCA.counter === 3,
            `open ${resOA && resOA.counter}, cornered ${resCA && resCA.counter}`)
    }
    {
        const gsTC = scene([
            { side: 1, cls: 'fighter', c: 7, r: 6 },
            { side: 0, cls: 'warden', c: 7, r: 3 },
        ])
        const gsTO = scene([
            { side: 1, cls: 'fighter', c: 7, r: 6 },
            { side: 0, cls: 'warden', c: 7, r: 3 },
            { side: 0, cls: 'fighter', c: 0, r: 0 },
        ])
        r.check('rung 19: the threat map burns with the blade (open 5 → cornered 8)',
            strikeThreat(gsTO, at(gsTO, 0)).get(key(7, 4)) === 5 &&
            strikeThreat(gsTC, at(gsTC, 0)).get(key(7, 4)) === 8)
    }

    // THE FIGHT MOVES: the burn widens the kill window the veto already reads.
    // A wounded lancer (4/15) beside a fighter at 7: the open side refuses
    // (not the kill, a counter answers) and falls back; on the floor the burn
    // makes dmg 8 ≥ 7 the kill — and the kill is always taken. (The mirror —
    // a refused trade stays refused because the burn is no rescue — is the
    // rung-6 veto pin above: fighter at full 13, dmg widens 5 → 8, still
    // short of the kill, the trade is still refused.)
    const gsK = scene([
        { side: 0, cls: 'lancer', c: 8, r: 6, hp: 4 },
        { side: 1, cls: 'fighter', c: 7, r: 6, hp: 7 },
    ])
    const resK = cpuActUnit(gsK, at(gsK, 0))
    r.check('rung 19: the floor widens the kill window — the refused trade becomes the kill',
        resK && resK.killed === true && !at(gsK, 1).alive && at(gsK, 0).hp === 4,
        `res=${JSON.stringify(resK)}`)
    const gsKO = scene([
        { side: 0, cls: 'lancer', c: 8, r: 6, hp: 4 },
        { side: 1, cls: 'fighter', c: 7, r: 6, hp: 7 },
        { side: 0, cls: 'fighter', c: 0, r: 0 },
    ])
    const resKO = cpuActUnit(gsKO, at(gsKO, 0))
    r.check('rung 19: the open side refuses the same trade — the veto stands',
        resKO && resKO.fallback === true && attacksIn(gsKO).length === 0 && at(gsKO, 0).hp === 4,
        `res=${JSON.stringify(resKO)}`)
}

// ------------------------------ rung 20: the rhythm (the stamp's own clock) ----
{
    // THE RHYTHM (#7076): rung 8 left the texture honest — every grudge,
    // beloved or forgotten, cooled on ONE linear window (GRUDGE_FADE), and
    // rung 18 confirmed the beloved texture was still unbuilt. The rhythm
    // gives the memory a per-killer clock: on an OPEN field the window is
    // the stamp's OWN — GRUDGE_FADE + GRUDGE_RHYTHM·(min(n, GRUDGE_CAP) − 1),
    // so a killer that has cost the side more kin is remembered longer, and
    // the deep grudge and the forgotten one no longer cool at the same rate.
    // The weight law is untouched; the floor (rung 16/17) still floors before
    // any window is read, and the toll (rung 18) still compresses uniformly
    // at any depth — the rhythm shapes the open field only. ONE reader —
    // grudgeWindow — feeds grudgeWeight, grudgeGhost and the ledger's
    // row/window, so no read site lies about the clock.
    //
    // rhythmField: six living, two per side, no graves — the OPEN field the
    // rhythm shapes (past the toll's bell, nobody cornered, nobody bleeding).
    // Side 0 holds the grudges; ids 3–5 are side 1's far units.
    const rhythmField = (turn = 1) => scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 0, cls: 'fighter', c: 4, r: 6 },
        { side: 0, cls: 'cart', c: 0, r: 0 },
        { side: 1, cls: 'brute', c: 13, r: 6 },
        { side: 1, cls: 'fighter', c: 14, r: 7 },
        { side: 1, cls: 'cart', c: 0, r: 11 },
    ], { turn })

    r.check('rung 20: the law — GRUDGE_RHYTHM is 2; the window is the stamp\'s own clock',
        GRUDGE_RHYTHM === 2)

    // THE LADDER, DIRECT: depths 1/2/3 read {6, 8, 10}, past the cap the
    // ceiling holds where the weight cap holds the stack, and no stamp reads
    // the base window.
    const ladder = rhythmField()
    ladder.grudge[0].set(3, { n: 1, t: 1 })
    ladder.grudge[0].set(4, { n: 2, t: 1 })
    ladder.grudge[0].set(5, { n: 3, t: 1 })
    ladder.grudge[0].set(6, { n: 9, t: 1 })   // past the cap — the ceiling holds
    r.check('rung 20: the window ladder — 6 / 8 / 10 / 10 (cap) on the open field; no stamp reads the base',
        grudgeWindow(ladder, 0, 3) === 6 && grudgeWindow(ladder, 0, 4) === 8 &&
        grudgeWindow(ladder, 0, 5) === 10 && grudgeWindow(ladder, 0, 6) === 10 &&
        grudgeWindow(ladder, 0, 99) === GRUDGE_FADE,
        `w ${grudgeWindow(ladder, 0, 3)},${grudgeWindow(ladder, 0, 4)},${grudgeWindow(ladder, 0, 5)},${grudgeWindow(ladder, 0, 6)}`)

    // THE WEIGHT A/B — THE TEETH: the same age, seven turns after the last
    // stamp, reads three different fevers on the same open field. The
    // shallow grudge has let go (age 7 ≥ window 6); the deep one still
    // pulls (14·⅛ = 1.75); the deepest still holds (18·0.3 = 5.4). Same
    // memory age — only the graves differ.
    const wa = rhythmField(8)
    wa.grudge[0].set(3, { n: 1, t: 1 })   // age 7 of 6  → 0
    wa.grudge[0].set(4, { n: 2, t: 1 })   // age 7 of 8  → 7/4
    wa.grudge[0].set(5, { n: 3, t: 1 })   // age 7 of 10 → 27/5
    r.check('rung 20: the weight — one age, three fevers: the deep grudge holds where the shallow one has let go',
        grudgeWeight(wa, 0, 3) === 0 &&
        Math.abs(grudgeWeight(wa, 0, 4) - 7 / 4) < 1e-9 &&
        Math.abs(grudgeWeight(wa, 0, 5) - 27 / 5) < 1e-9,
        `w ${grudgeWeight(wa, 0, 3)},${grudgeWeight(wa, 0, 4)},${grudgeWeight(wa, 0, 5)}`)

    // THE FLOOR BEATS THE RHYTHM: the cornered side reads the base window at
    // every depth (its weight floors at any age anyway — rung 16 intact),
    // never the stretched one. Five living, so the toll is not the confound.
    const fl = scene([
        { side: 0, cls: 'cart', c: 6, r: 6 },
        { side: 1, cls: 'brute', c: 12, r: 6 },
        { side: 1, cls: 'fighter', c: 13, r: 6 },
        { side: 1, cls: 'cart', c: 14, r: 6 },
        { side: 1, cls: 'vigil', c: 0, r: 0 },
    ])
    fl.grudge[0].set(1, { n: 3, t: 1 })
    r.check('rung 20: the floor beats the rhythm — a cornered side\'s window is the base, not the stretched one',
        lastStand(fl, 0) && !tolls(fl) && grudgeWindow(fl, 0, 1) === GRUDGE_FADE)

    // THE TOLL BEATS THE RHYTHM: grief that can no longer be served by the
    // blade is released at ANY depth — the deep stamp compresses to
    // TOLL_FADE exactly like the shallow one.
    const tl = scene([
        { side: 0, cls: 'vigil', c: 6, r: 6 },
        { side: 0, cls: 'fighter', c: 4, r: 6 },
        { side: 1, cls: 'brute', c: 12, r: 6 },
        { side: 1, cls: 'fighter', c: 13, r: 6 },
    ])
    tl.grudge[0].set(2, { n: 3, t: 1 })
    tl.turn = 3   // age 2 = the toll's window at any depth
    r.check('rung 20: the toll beats the rhythm — the spent field releases the deep grudge in two turns',
        tolls(tl) && !lastStand(tl, 0) && grudgeWindow(tl, 0, 2) === TOLL_FADE &&
        grudgeWeight(tl, 0, 2) === 0)

    // THE GHOST RIDES THE STAMP'S CLOCK: same age, same trail — the shallow
    // memory has left no ghost, the deep one still stands, fresher the
    // deeper it is (1 − 7/8).
    const gh = rhythmField(8)
    gh.lastSeen[0][3] = { c: 11, r: 6, turn: 1 }
    gh.lastSeen[0][4] = { c: 12, r: 6, turn: 1 }
    gh.grudge[0].set(3, { n: 1, t: 1 })   // age 7 of 6 → gone
    gh.grudge[0].set(4, { n: 2, t: 1 })   // age 7 of 8 → fresh ⅛
    r.check('rung 20: the ghost — the shallow memory has let go, the deep one still stands at fresh ⅛',
        grudgeGhost(gh, 0, 3) === null && grudgeGhost(gh, 0, 4)?.fresh === 0.125,
        `shallow ${JSON.stringify(grudgeGhost(gh, 0, 3))}, deep ${JSON.stringify(grudgeGhost(gh, 0, 4))}`)

    // THE HUNT RIDES THE STAMP'S CLOCK: the gate is weight > 0 — at the same
    // age the shallow grudge has nothing to hunt, the deep one still pulls
    // the blade to the trail.
    const mkHunt = (n) => {
        const g = scene([
            { side: 0, cls: 'vigil', c: 6, r: 6 },
            { side: 1, cls: 'brute', c: 12, r: 6 },
            { side: 0, cls: 'fighter', c: 0, r: 0 },
            { side: 0, cls: 'cart', c: 1, r: 0 },
            { side: 1, cls: 'fighter', c: 0, r: 11 },
        ], { turn: 8 })   // five living — the open field
        g.lastSeen[0][1] = { c: 11, r: 6, turn: 1 }
        g.grudge[0].set(1, { n, t: 1 })   // age 7
        return grudgeHunt(g, at(g, 0))
    }
    const hShallow = mkHunt(1), hDeep = mkHunt(2)
    r.check('rung 20: the hunt — one age: the shallow grudge ends the hunt, the deep one still pulls',
        hShallow === null && !!hDeep && hDeep.id === 1 && Math.abs(hDeep.w - 7 / 4) < 1e-9,
        `shallow ${JSON.stringify(hShallow)}, deep ${JSON.stringify(hDeep)}`)

    // THE LEDGER ROW CARRIES THE STAMP'S CLOCK: the HOT countdown reads
    // row.window − row.age, so the readout never lies about the rhythm.
    const lg = rhythmField(8)
    lg.lastSeen[0][3] = { c: 11, r: 6, turn: 1 }
    lg.lastSeen[0][4] = { c: 12, r: 7, turn: 1 }
    lg.grudge[0].set(3, { n: 1, t: 1 })
    lg.grudge[0].set(4, { n: 2, t: 1 })
    const rows = ledgerRows(lg, 0)
    const shallow = rows.find((row) => row.id === 3)
    const deep = rows.find((row) => row.id === 4)
    r.check('rung 20: the ledger — the row carries its own window; the countdown is the stamp\'s clock',
        !!shallow && !!deep &&
        shallow.window === 6 && shallow.age === 7 && shallow.w === 0 &&
        deep.window === 8 && deep.age === 7 && Math.abs(deep.w - 7 / 4) < 1e-9 &&
        deep.window - deep.age === 1,
        JSON.stringify(rows.map((row) => [row.id, row.window, row.age, row.w])))
}

// ------------------------------------------------------------- input law ---
// step()'s edge-derived pad, the cursor's clamp + hold-repeat, and the confirm
// law the keyboard, the pad and the touch path all ride (confirmAt / tapAt):
// select → move → strike → wait, one button deep; B deselects, then ends.
// These laws had no committed proof — this group is it. Every distance a scene
// relies on is re-derived with the sim's own hex laws; a scene that stopped
// being what it claims SKIPs loudly instead of quietly passing.
{
    const noPad = { left: false, right: false, up: false, down: false, a: false, b: false }
    // one fresh-edge tick: prev cleared, so the pad's press reads as an edge
    const press = (gs, pad) => { gs.prev = { ...noPad }; step(gs, pad) }
    const field = (spec, opts) => scene(spec, { phase: 'player', ...opts })
    // a free hex at exactly dist d from (fc, fr), or null
    const spotAt = (fc, fr, d) => {
        for (let c = 0; c < COLS; c++) for (let rr = 0; rr < ROWS; rr++)
            if (hexDist(fc, fr, c, rr) === d) return { c, r: rr }
        return null
    }

    // --- the cursor: edges, clamp, hold-repeat -------------------------------
    {
        const gs = field([{ side: 0, cls: 'warden', c: 5, r: 5 }])
        gs.cursor = { c: 5, r: 5 }
        const t0 = gs.tick
        press(gs, { left: true }); press(gs, { up: true })
        press(gs, { right: true }); press(gs, { down: true })
        r.check('input: the cursor walks one hex per fresh press (both axes)',
            gs.cursor.c === 5 && gs.cursor.r === 5 && gs.tick === t0 + 4, `tick ${t0}→${gs.tick}`)
    }
    {
        const gs = field([{ side: 0, cls: 'warden', c: 5, r: 5 }])
        gs.cursor = { c: 0, r: 0 }
        press(gs, { left: true }); press(gs, { up: true })
        const tl = gs.cursor.c === 0 && gs.cursor.r === 0
        gs.cursor = { c: COLS - 1, r: ROWS - 1 }
        press(gs, { right: true }); press(gs, { down: true })
        r.check('input: the cursor clamps at all four board edges',
            tl && gs.cursor.c === COLS - 1 && gs.cursor.r === ROWS - 1)
    }
    {
        const gs = field([{ side: 0, cls: 'warden', c: 5, r: 5 }])
        gs.cursor = { c: 2, r: 2 }
        press(gs, { right: true })                            // edge: hold=1, move → 3
        for (let i = 0; i < 6; i++) step(gs, { right: true }) // hold=2..7 → second move at 7
        const after7 = gs.cursor.c
        step(gs, { right: true })                             // hold=8: nothing
        const after8 = gs.cursor.c
        step(gs, noPad)                                       // release resets the hold
        press(gs, { right: true })                            // fresh edge again → 5
        r.check(`input: holding a direction repeats every ${CURSOR_REPEAT} ticks`,
            after7 === 4 && after8 === 4 && gs.cursor.c === 5, `c=${after7}/${after8}/${gs.cursor.c}`)
    }

    // --- A: the confirm edge at the cursor ------------------------------------
    {
        const gs = field([{ side: 0, cls: 'warden', c: 2, r: 2 }])
        gs.cursor = { c: 2, r: 2 }
        press(gs, { a: true })
        r.check('input: A confirms at the cursor — it selects the unit under it',
            gs.sel && gs.sel.id === 0 && gs.sel.moved === false &&
            gs.events.filter((e) => e.type === 'select').length === 1)
        for (let i = 0; i < 4; i++) step(gs, { a: true })
        r.check('input: A is an edge — holding it confirms once',
            gs.events.filter((e) => e.type === 'select').length === 1 && gs.sel.id === 0)
    }
    {
        const gs = field([{ side: 0, cls: 'warden', c: 2, r: 2 }])
        at(gs, 0).acted = true
        gs.cursor = { c: 2, r: 2 }
        press(gs, { a: true })
        r.check('input: an acted unit selects nothing', gs.sel === null && gs.events.length === 0)
    }
    {
        const gs = field([{ side: 0, cls: 'warden', c: 2, r: 2 }])
        confirmAt(gs, 9, 9)
        r.check('input: confirm on an empty field with no selection does nothing',
            gs.sel === null && gs.events.length === 0)
    }

    // --- move → wait: the one-button chain -------------------------------------
    {
        const gs = field([{ side: 0, cls: 'warden', c: 2, r: 2 }])
        confirmAt(gs, 2, 2)
        const t = spotAt(2, 2, 1)
        if (!t) r.skip('input: move/wait chain', 'no hex at dist 1')
        else {
            confirmAt(gs, t.c, t.r)
            const u = at(gs, 0)
            const mv = gs.events.find((e) => e.type === 'move')
            r.check('input: confirm walks the selected unit to a reachable hex',
                u.c === t.c && u.r === t.r && u.moved === true && gs.sel.moved === true &&
                mv && mv.from[0] === 2 && mv.from[1] === 2 && mv.to[0] === t.c && mv.to[1] === t.r &&
                gs.cursor.c === t.c && gs.cursor.r === t.r)
            confirmAt(gs, t.c, t.r)
            r.check('input: confirm on own hex after a move waits (acted, deselected)',
                u.acted === true && gs.sel === null)
        }
    }
    {
        // the shipped quirk: before moving, confirm-on-own-hex is a step-in-place
        // (moveUnit accepts the start hex), and the wait is the SECOND confirm
        const gs = field([{ side: 0, cls: 'warden', c: 2, r: 2 }])
        confirmAt(gs, 2, 2)
        confirmAt(gs, 2, 2)
        const u = at(gs, 0)
        const zero = gs.events.find((e) => e.type === 'move')
        r.check('input: confirm on own hex before moving steps in place (the shipped quirk)',
            u.moved === true && u.acted === false &&
            zero && zero.from[0] === 2 && zero.from[1] === 2 && zero.to[0] === 2 && zero.to[1] === 2)
        confirmAt(gs, 2, 2)
        r.check('input: …and the second confirm is the wait', u.acted === true && gs.sel === null)
    }
    {
        const gs = field([{ side: 0, cls: 'warden', c: 2, r: 2 }, { side: 0, cls: 'lancer', c: 6, r: 6 }])
        confirmAt(gs, 2, 2)
        confirmAt(gs, 6, 6)
        r.check('input: confirm on an idle ally switches the selection',
            gs.sel && gs.sel.id === 1 && gs.events.filter((e) => e.type === 'select').length === 2)
        const gs2 = field([{ side: 0, cls: 'warden', c: 2, r: 2 }, { side: 0, cls: 'lancer', c: 6, r: 6 }])
        confirmAt(gs2, 2, 2)
        const t = spotAt(2, 2, 1)
        confirmAt(gs2, t.c, t.r)                    // the warden moves
        confirmAt(gs2, 6, 6)                       // moved state: deselect, no switch
        r.check('input: a moved unit confirms on an ally as deselect — no switch',
            gs2.sel === null && gs2.events.filter((e) => e.type === 'select').length === 1)
    }

    // --- strike: in range, out of range, the kill ------------------------------
    // The damage FORMULA is pinned in the combat-math group; these pins prove
    // the BUTTON routes to it — and they re-derive the expected damage with the
    // sim's OWN damageOf (a 1v1 field corners BOTH sides — LAST_STAND_N=1 — so
    // BURN_ATK rides, and a hand-computed constant would pin the wrong world).
    {
        const foeAt = spotAt(5, 5, 3)              // the skirmisher's rng is [2,3]
        if (!foeAt) r.skip('input: strike in range', 'no hex at dist 3')
        else {
            const gs = field([
                { side: 0, cls: 'skirmisher', c: 5, r: 5 },
                { side: 1, cls: 'fighter', c: foeAt.c, r: foeAt.r },
            ])
            confirmAt(gs, 5, 5)
            const hp0 = at(gs, 1).hp
            const want = damageOf(gs, at(gs, 0), at(gs, 1))
            if (want >= hp0) r.skip('input: strike in range', 'the blade would kill — not the scene this pin claims')
            else {
                confirmAt(gs, foeAt.c, foeAt.r)
                const ev = gs.events.find((e) => e.type === 'attack')
                // the fighter's rng is [1,1] at dist 3 → no counter, burn or no burn
                r.check('input: confirm on an enemy in range strikes (damageOf rides the button)',
                    ev && ev.att === 0 && ev.def === 1 && ev.dmg === want && ev.counter === 0 &&
                    ev.killed === false && at(gs, 1).hp === hp0 - want &&
                    gs.sel === null && gs.score === want * 10,
                    `hp ${hp0}→${at(gs, 1).hp} want=${want} ev=${JSON.stringify(ev)}`)
            }
        }
    }
    {
        const foeAt = spotAt(5, 5, 5)              // out of the skirmisher's [2,3]
        if (!foeAt) r.skip('input: strike out of range', 'no hex at dist 5')
        else {
            const gs = field([
                { side: 0, cls: 'skirmisher', c: 5, r: 5 },
                { side: 1, cls: 'fighter', c: foeAt.c, r: foeAt.r },
            ])
            confirmAt(gs, 5, 5)
            confirmAt(gs, foeAt.c, foeAt.r)
            r.check('input: confirm on an enemy out of range refuses — with a cue (#6944)',
                gs.events.filter((e) => e.type === 'attack').length === 0 &&
                gs.events.some((e) => e.type === 'denied' && e.at[0] === foeAt.c && e.at[1] === foeAt.r) &&
                at(gs, 1).hp === CLASSES.fighter.hp && gs.sel && gs.sel.id === 0)
            const t = spotAt(5, 5, 1)
            confirmAt(gs, t.c, t.r)
            r.check('input: …and the refusal is not sticky — the unit still moves after',
                at(gs, 0).c === t.c && at(gs, 0).r === t.r && at(gs, 0).moved === true)
        }
    }
    {
        const adj = spotAt(5, 5, 1)                // a foe one hex out, weakened to the blade
        if (!adj) r.skip('input: the kill', 'no hex at dist 1')
        else {
            const gs = field([
                { side: 0, cls: 'warden', c: 5, r: 5 },
                { side: 1, cls: 'fighter', c: adj.c, r: adj.r },
            ])
            confirmAt(gs, 5, 5)
            // weaken the foe to exactly one hp below the sim's own blade, so the
            // kill is the scene's claim whatever the burn law adds
            const want = damageOf(gs, at(gs, 0), at(gs, 1))
            at(gs, 1).hp = Math.max(1, want - 1)
            confirmAt(gs, adj.c, adj.r)
            const ev = gs.events.find((e) => e.type === 'attack')
            r.check('input: the confirm law kills (the score rides: dmg*10 + 150)',
                ev && ev.killed === true && at(gs, 1).alive === false &&
                gs.sel === null && gs.score === want * 10 + 150,
                `want=${want} ev=${JSON.stringify(ev)} score=${gs.score}`)
        }
    }

    // --- the tap path + the B chain --------------------------------------------
    {
        const gs = field([{ side: 0, cls: 'warden', c: 2, r: 2 }])
        gs.cursor = { c: 9, r: 9 }
        tapAt(gs, 2, 2)
        r.check('input: tapAt is the cursor jump + confirm (touch plays the same game)',
            gs.sel && gs.sel.id === 0 && gs.cursor.c === 2 && gs.cursor.r === 2)
        const t = spotAt(2, 2, 1)
        tapAt(gs, t.c, t.r)
        r.check('input: tapAt on a land hex moves the unit',
            at(gs, 0).c === t.c && at(gs, 0).r === t.r && gs.sel.moved === true)
        tapAt(gs, -1, 0)
        r.check('input: tapAt out of bounds is a no-op',
            gs.cursor.c === t.c && gs.cursor.r === t.r && at(gs, 0).moved === true)
        const g2 = field([{ side: 0, cls: 'warden', c: 2, r: 2 }], { phase: 'cpu' })
        g2.cursor = { c: 7, r: 7 }
        tapAt(g2, 2, 2)
        r.check('input: tapAt during the CPU phase is a no-op',
            g2.sel === null && g2.cursor.c === 7 && g2.cursor.r === 7)
    }
    {
        const gs = field([{ side: 0, cls: 'warden', c: 2, r: 2 }])
        const turn0 = gs.turn
        confirmAt(gs, 2, 2)
        press(gs, { b: true })
        r.check('input: B with a selection deselects — the turn lives',
            gs.sel === null && gs.phase === 'player' && gs.turn === turn0)
        press(gs, { b: true })
        r.check('input: B again ends the turn (the pad one-button-deep chain)',
            gs.phase === 'cpu' && gs.events.some((e) => e.type === 'turn' && e.side === 1))
    }
}

// ------------------------- preview law + denied cues (#6944) ------------------
// The strike preview must speak attack()'s law or it lies: same hex, same
// damage, same counter — pinned here against twin scenes where one gets the
// preview and the other gets the real button. And a confirm that cannot land
// (out-of-range enemy, unreachable ground) now pushes a `denied` event instead
// of dropping the click; the cue is the point, the refusal stays a refusal.
{
    const field = (spec, opts) => scene(spec, { phase: 'player', ...opts })
    // a free hex at exactly dist d from (fc, fr), or null
    const spotAt = (fc, fr, d) => {
        for (let c = 0; c < COLS; c++) for (let rr = 0; rr < ROWS; rr++)
            if (hexDist(fc, fr, c, rr) === d) return { c, r: rr }
        return null
    }
    // press A on `me`, then on the foe — the real button, on a twin of the scene
    const strike = (spec) => {
        const gs = field(spec)
        confirmAt(gs, spec[0].c, spec[0].r)
        confirmAt(gs, spec[1].c, spec[1].r)
        return { gs, ev: gs.events.find((e) => e.type === 'attack') }
    }

    // the law, adjacency: warden vs brute — the counter rides (brute survives,
    // its rng covers the strike hex)
    {
        const adj = spotAt(5, 5, 1)
        if (!adj) r.skip('preview: the law (adjacent trade)', 'no hex at dist 1')
        else {
            const spec = [
                { side: 0, cls: 'warden', c: 5, r: 5 },
                { side: 1, cls: 'brute', c: adj.c, r: adj.r },
            ]
            const gs = field(spec)
            const pv = previewOf(gs, at(gs, 0), at(gs, 1))
            const { ev } = strike(spec)
            r.check('preview: the hovered trade IS attack()\'s law, counter included',
                pv && ev && pv.dmg === ev.dmg && pv.counter === ev.counter &&
                pv.counter > 0 && pv.from[0] === 5 && pv.from[1] === 5,
                `pv=${JSON.stringify(pv)} ev=${JSON.stringify(ev)}`)
        }
    }
    // the law at range: skirmisher [2,3] vs a fighter three hexes out — the
    // defender's rng cannot answer, so the preview promises no counter
    {
        const far = spotAt(5, 5, 3)
        if (!far) r.skip('preview: the law (ranged trade)', 'no hex at dist 3')
        else {
            const spec = [
                { side: 0, cls: 'skirmisher', c: 5, r: 5 },
                { side: 1, cls: 'fighter', c: far.c, r: far.r },
            ]
            const gs = field(spec)
            const pv = previewOf(gs, at(gs, 0), at(gs, 1))
            const { ev } = strike(spec)
            r.check('preview: out of the defender\'s reach the preview says "no counter" — and attack agrees',
                pv && ev && pv.dmg === ev.dmg && pv.counter === 0 && ev.counter === 0 &&
                pv.from[0] === 5 && pv.from[1] === 5,
                `pv=${JSON.stringify(pv)} ev=${JSON.stringify(ev)}`)
        }
    }
    // the law on a kill: a foe at the blade's edge trades no counter — the
    // preview must not promise damage it cannot survive
    {
        const adj = spotAt(5, 5, 1)
        if (!adj) r.skip('preview: the law (the killing trade)', 'no hex at dist 1')
        else {
            const spec = [
                { side: 0, cls: 'warden', c: 5, r: 5 },
                { side: 1, cls: 'fighter', c: adj.c, r: adj.r, hp: 2 },   // one hp below the warden's blade
            ]
            const gs = field(spec)
            const pv = previewOf(gs, at(gs, 0), at(gs, 1))
            const { ev, gs: g2 } = strike(spec)
            r.check('preview: a trade that kills promises no counter',
                pv && ev && pv.counter === 0 && ev.counter === 0 && ev.killed === true &&
                pv.dmg === ev.dmg && at(g2, 1).alive === false,
                `pv=${JSON.stringify(pv)} ev=${JSON.stringify(ev)}`)
        }
    }
    // the best landing tile: target out of range, unit unspent — the preview
    // quotes the reachable hex whose trade is best, in the sim's own arithmetic
    {
        const far = spotAt(5, 5, 4)
        if (!far) r.skip('preview: the best landing tile', 'no hex at dist 4')
        else {
            const gs = field([
                { side: 0, cls: 'warden', c: 5, r: 5 },
                { side: 1, cls: 'fighter', c: far.c, r: far.r },
            ])
            const u = at(gs, 0), target = at(gs, 1)
            const pv = previewOf(gs, u, target)
            const reach = reachable(gs, u)
            const [lo, hi] = CLASSES.warden.rng
            const d = pv && hexDist(pv.from[0], pv.from[1], target.c, target.r)
            // counter recomputed from the landing hex, attack()'s law verbatim
            let wantCounter = 0
            if (pv && target.hp - pv.dmg > 0) {
                const [dlo, dhi] = CLASSES.fighter.rng
                if (d >= dlo && d <= dhi)
                    wantCounter = Math.max(1, Math.floor(damageOf(gs, target, { c: pv.from[0], r: pv.from[1], cls: 'warden' }, target.c, target.r) / 2))
            }
            r.check('preview: out of range, the quote is the best reachable tile\'s trade',
                pv && reach.has(key(pv.from[0], pv.from[1])) && d >= lo && d <= hi &&
                pv.dmg === damageOf(gs, u, target, pv.from[0], pv.from[1]) &&
                pv.counter === wantCounter,
                `pv=${JSON.stringify(pv)} reach=${reach.has(key(pv.from[0], pv.from[1]))} d=${d}`)
        }
    }
    // spent move, out of range: the preview refuses to promise a strike the
    // unit cannot deliver — null, never a fake number
    {
        const far = spotAt(5, 5, 4)
        if (!far) r.skip('preview: the spent-move refusal', 'no hex at dist 4')
        else {
            const gs = field([
                { side: 0, cls: 'warden', c: 5, r: 5 },
                { side: 1, cls: 'fighter', c: far.c, r: far.r },
            ])
            at(gs, 0).moved = true
            r.check('preview: spent its move and out of range — the preview promises nothing',
                previewOf(gs, at(gs, 0), at(gs, 1)) === null)
        }
    }
    // the denied cue, ground edition: a confirm on unreachable ground says so
    // instead of dropping the click (the enemy edition is pinned in the input
    // group above — "refuses — with a cue")
    {
        const gs = field([{ side: 0, cls: 'warden', c: 5, r: 5 }])
        confirmAt(gs, 5, 5)
        const far = spotAt(5, 5, 5)                   // warden mov 3 — cannot reach
        confirmAt(gs, far.c, far.r)
        r.check('denied: an unreachable confirm events the refusal and keeps the selection',
            gs.events.some((e) => e.type === 'denied' && e.at[0] === far.c && e.at[1] === far.r) &&
            !gs.events.some((e) => e.type === 'move') &&
            at(gs, 0).c === 5 && at(gs, 0).r === 5 && gs.sel && gs.sel.id === 0)
    }
    // pacing: the enemy turn must be legible — CPU_BEAT is the world's own
    // statement of how long each enemy action takes (#6944 item 2)
    r.check('pacing: CPU_BEAT gives each enemy action a readable beat (>= 20 ticks)',
        CPU_BEAT >= 20, `CPU_BEAT=${CPU_BEAT}`)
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

// ------------------------------------------- #12663 — the enemy danger zone --
{
    // fog-honest: only wardens side 0 can see paint the zone; a ghost far in
    // the fog contributes nothing even though it lives on the board.
    const gs = scene([
        { side: 0, cls: 'vigil', c: 2, r: 5 },          // sight 6
        { side: 1, cls: 'lancer', c: 4, r: 5 },         // dist 2 -> seen, mov 5
        { side: 1, cls: 'fighter', c: 14, r: 0 },       // far -> unseen
    ])
    const dz = dangerZone(gs)
    r.check('danger: the seen warden\'s own tile and move reach are in the zone',
        dz.has(key(4, 5)) && dz.has(key(6, 5)))
    // (10,5) is six hexes out — beyond the lancer's mov-5 reach, so it can
    // only enter the zone as a SWING from a landing tile (the footprint loop).
    // Drop the loop and this hex vanishes while the move-reach pins stay green.
    r.check('danger: the swing footprint reaches past move reach',
        dz.has(key(5, 5)) && dz.has(key(10, 5)))
    r.check('danger: fog-honest — an unseen warden paints nothing',
        !dz.has(key(14, 0)) && !dz.has(key(13, 0)) && !dz.has(key(14, 1)))
    // side 0 never contributes: a squad-only field has no danger zone
    const solo = scene([{ side: 0, cls: 'warden', c: 7, r: 6 }])
    r.check('danger: side 0 never paints the zone', dangerZone(solo).size === 0)
    // the dead are not a threat
    const dead = scene([{ side: 0, cls: 'vigil', c: 2, r: 5 }, { side: 1, cls: 'fighter', c: 4, r: 5 }])
    at(dead, 1).alive = false
    r.check('danger: a dead warden is not a threat', dangerZone(dead).size === 0)
    // pure + deterministic: same board, same set, board untouched
    const a = dangerZone(gs), b = dangerZone(gs)
    const h0 = stateHash(gs)
    r.check('danger: pure — repeated reads agree and leave the board alone',
        a.size === b.size && [...a].every((k) => b.has(k)) && stateHash(gs) === h0)
}

r.exit()