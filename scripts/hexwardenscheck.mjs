// HEXWARDENS CHECK — the sim's laws, proven in pure Node. No browser, no DOM:
// sim.js is importable headless (that is its contract), so every rule the
// game runs on is pinned here with crafted, deterministic scenes.
//
// Groups: boot · source hygiene · hex laws · movement · combat math · fog ·
// turn flow · win/loss · CPU brain (slice 1: strike/perch/memory; slice 2:
// threat map, threat-avoid movement, wounded preference, hold-fire floor,
// bodyguard intercept, general retreat) · self-play termination + determinism.
//
// Scenes overwrite makeGame's board with flat ground and place units by hand;
// every distance the scenes rely on is re-derived with the sim's OWN hex
// laws inside the check (a scene that stopped being what it claims SKIPs
// loudly instead of quietly passing).
import { readFileSync } from 'node:fs'
import { Report } from './lib/harness.mjs'
import {
    COLS, ROWS, TILES, MAX_TURNS, CPU_BEAT, CLASSES, SQUAD, WARBAND,
    key, inBounds, hexDist, neighbors, heightBonus, terrDef,
    makeGame, computeVision, visibleTo, hiddenFrom, reachable, canAttack,
    damageOf, attack, endPlayerTurn, cpuStep, cpuActUnit, autoStep,
    stateHash, strikeThreat, unitAt,
} from '../src/games/Hexwardens/sim.js'

const r = new Report('hexwardenscheck')

// A crafted board: flat plains unless `tiles` overrides, units placed by hand.
// ids are the spec order. phase defaults to 'cpu' so cpuActUnit's guard passes.
function scene(spec, { turn = 1, phase = 'cpu', tiles = null } = {}) {
    const gs = makeGame(1)
    for (const t of gs.tiles) { t.elev = 0; t.terr = 'plain' }
    if (tiles) for (const [c, rr, e, terr] of tiles) gs.tiles[key(c, rr)] = { elev: e, terr: terr || 'plain' }
    gs.units = spec.map((u, i) => ({
        id: i, side: u.side, cls: u.cls, c: u.c, r: u.r,
        hp: u.hp ?? CLASSES[u.cls].hp, maxHp: CLASSES[u.cls].hp,
        acted: false, moved: false, alive: true,
    }))
    gs.phase = phase; gs.end = null; gs.turn = turn; gs.events = []
    gs.vis = [new Set(), new Set()]
    gs.observed = [new Uint8Array(TILES), new Uint8Array(TILES)]
    gs.lastSeen = [{}, {}]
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
    const gs = makeGame(7)
    r.check('boot: 9 units (4 squad + 5 warband)', gs.units.length === 9 &&
        gs.units.filter((u) => u.side === 0).length === 4 && gs.units.filter((u) => u.side === 1).length === 5)
    r.check('boot: squad/warband classes exact',
        gs.units.filter((u) => u.side === 0).map((u) => u.cls).sort().join() === [...SQUAD].sort().join() &&
        gs.units.filter((u) => u.side === 1).map((u) => u.cls).sort().join() === [...WARBAND].sort().join())
    r.check('boot: opens on player turn 1, full hp', gs.phase === 'player' && gs.turn === 1 &&
        gs.units.every((u) => u.alive && u.hp === CLASSES[u.cls].hp))
    r.check('boot: board is COLS×ROWS tiles', gs.tiles.length === TILES && gs.tiles.every((t) => t.elev >= 0 && t.elev <= 3))
    const order = gs.cpuOrder.map((id) => gs.units.find((u) => u.id === id).cls)
    r.check('boot: cpu order puts the general LAST', order[order.length - 1] === 'general' && order.length === 5)
    r.check('boot: deployment tiles distinct and in bounds',
        new Set(gs.units.map((u) => key(u.c, u.r))).size === 9 && gs.units.every((u) => inBounds(u.c, u.r)))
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
}

r.exit()