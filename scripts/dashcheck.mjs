// BOULDER DASH — the cave audit. No browser, no dev server, ~1 s.
//
//   npm run dashcheck              # prove every cave winnable + pin every rule
//   npm run dashcheck -- --mutate  # silence one engine rule, watch a check red
//   npm run dashcheck -- --map 3   # ASCII view of a cave
//
// Why this exists (the issue's two named muscles — "cellular automata +
// headless reachability/explosion audit"): a Boulder Dash cave that cannot
// actually be won — a quota buried behind steel, a boulder that will crush the
// only route, a fire that outruns the harvest — never shows up in a screenshot.
// Every one of those is decided inside sim.js, so the gate is the SAME planner
// the attract demo replays: it digs the route with nothing but arrow moves and
// no peeks, and a cave it cannot clear with its own hazards live fails build.
//
// Four claims ride on top, each of which is exactly the sort of bug that hides:
//   - REACHABILITY: a flood-fill from the spawn (through dirt you can dig)
//     reaches the quota of gems AND the exit, independent of the planner — so
//     a green win is not one lucky route but a structurally solvable cave.
//   - PROVES: each cave's advertised rule (fell/roll/convert/fly/burn) was
//     genuinely observed firing during the run. Scenery that never happens is
//     caught here.
//   - DETERMINISM: the engine has no RNG, so the planner's recorded script
//     replays to an identical hash — and a script with one move dropped does not
//     (the tamper probe proves the check could actually see a desync).
//   - MUTATIONS: each CFG switch, silenced in a child process, must turn a real
//     check red. A mutant that survives is a report about a check, not the game.

import { spawnSync } from 'node:child_process'
import { LEVELS, buildLevel } from '../src/games/BoulderDash/levels.js'
import * as sim from '../src/games/BoulderDash/sim.js'

const args = process.argv.slice(2)
const MUT = args.includes('--mutate')
const mapArg = args.includes('--map') ? +args[args.indexOf('--map') + 1] : null
const MUT_NAME = process.env.DASH_MUT || null

const { W, H, EMPTY, DIRT, BOULDER, DIAMOND, STEEL, FIRE, AMO_HEAD, AMO_BODY, PUSHWALL, BOULDERMAN, CFG } = sim

const TOKEN = {
    dig: 'dig', fell: 'fell', roll: 'roll', convert: 'gemlost', fly: 'ignite', burn: 'spread',
    push: 'push', crush: 'crush', amoeba: 'amoeba', dissolve: 'dissolve',
    gait: 'amoTurn', pour: 'amoDrop', vise: 'mirror',        // #2428 variant receipts
    fork: 'amoFork',                                          // #2444 multi-head receipt
    drift: 'drift',                                           // #2453 butterfly flap receipt
    ferryDrop: 'ferryDrop',                                   // #2463 cargo lands on the pad
    carryDone: 'carryDone',                                   // #2463 the burdened fly perishes
    grab: 'grab',                                             // #2463 a free butterfly takes a gem
    slide: 'slide',                                           // #2468 a fallen wall kept sliding
    bounce: 'bounce',                                         // #9672 the iron pair ricocheted
}

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\n\x1b[1m${s}\x1b[0m`)

// ------------------------------------------------------------------- mutate ----
// Silencing a rule is how we prove it is load-bearing. The parent spawns a
// child per mutant (fresh module state, no cross-contamination) with the switch
// flipped off; the child runs the SAME checks and MUST go red.
const MUTANTS = {
    gravity: 'rocks/gems stop falling — the chute cave never drains',
    roll: 'blocked rocks stop levelling out — no pile settles',
    convert: 'fallen gems stay gems — the greed tax vanishes',
    fireSpread: 'fire stops spreading — there is no chain, only a match',
    flyIgnite: 'the firefly stops lighting things — no explosion at all',
    flyTravel: 'the firefly stops holding its heading — the orbit never reaches the seam, the corridor stays empty',
    flyDrift: 'the butterfly forgets to flap — GOSSAMER HOLLOW is a straight corridor patrol again, the drift receipt dies',
    flyCarry: 'the transport stops hauling — SILK GULCH loses its ferried supply and cannot close the quota (ferry-only strands at 4/6)',
    fallKill: 'a falling boulder stops crushing — the hazard is theatre',
    amoeba: 'the slime stops growing — the wave never crosses its pocket, never eats the bait',
    amoTurn: 'the two-phase head stops cornering — the wave leaks perpendiculars like classic and never walks its square-corner gait',
    amoDrop: 'the dropper stops preferring down — it never pours into the shaft below it',
    amoFork: 'the fork head stops planting siblings — the wave grows one finger like classic and never wraps the pillar (multi-head is dead)',
    push: 'push walls stop sliding — SLIME VAULT stays bolted shut',
    pushCrush: 'walls stop crushing rocks — the boulder chokes the choke corridor forever',
    wallMomentum: 'walls forget their shove — SLIDERS LEDGE parks the bolt in its own landing shaft and seals the corridor',
    bm: 'the hunting boulder never wakes — THE CHUTE stops hunting and the man laws go quiet',
    volman: 'Volman and Milo freeze in the vault — SLIDERS LEDGE loses its bounce-killers and the ricochet receipt dies',
}

if (MUT_NAME) {
    if (!(MUT_NAME in MUTANTS)) { console.error(`unknown mutant ${MUT_NAME}`); process.exit(2) }
    CFG[MUT_NAME] = false
    console.log(`\x1b[33mMUTANT ACTIVE: ${MUT_NAME} = false\x1b[0m  (${MUTANTS[MUT_NAME]})`)
}

// --------------------------------------------------------------- ascii map ----
if (mapArg !== null) {
    const { meta, grid } = buildLevel(mapArg)
    console.log(`LEVEL ${mapArg} — ${meta.name}  spawn(${meta.spawn.x},${meta.spawn.y}) exit(${meta.exit.x},${meta.exit.y}) need ${meta.need} time ${meta.timeTicks} proves ${JSON.stringify(meta.proves)}`)
    for (let y = 0; y < H; y++) {
        let line = ''
        for (let x = 0; x < W; x++) {
            const t = grid[y * W + x]
            line += x === meta.spawn.x && y === meta.spawn.y ? '@'
                : x === meta.exit.x && y === meta.exit.y ? 'E'
                    : t === DIRT ? '#' : t === BOULDER ? 'O' : t === DIAMOND ? '*' : t === STEEL ? '=' : t === FIRE ? '~'
                        : t === AMO_HEAD || t === AMO_BODY ? 's' : t === PUSHWALL ? '+' : '.'
        }
        console.log(line)
    }
    process.exit(0)
}

// run the planner on a fresh game, capturing every event token exactly once.
// playerMove pushes events onto g.events without clearing them, and step() clears
// at its start — so the move's events are read from the slice playerMove appended,
// and the step's events are read whole after step (which reset the buffer).
function runPlanner(levelIdx) {
    const { meta, grid } = buildLevel(levelIdx)
    const g = sim.makeGame(meta, grid)
    const seen = new Set()
    const t0 = Date.now()
    while (!g.end && g.tick < meta.timeTicks) {
        if (g.tick % CFG.moveEvery === 0) {
            const before = g.events.length
            const dir = sim.planStep(g)
            if (dir) sim.playerMove(g, dir)
            for (let k = before; k < g.events.length; k++) seen.add(g.events[k].type)
        }
        sim.step(g)
        for (const e of g.events) seen.add(e.type)
    }
    return { g, meta, grid, seen, cmds: g.cmds, ms: Date.now() - t0 }
}

// a dig-flood-fill: what can the player reach by tunnelling through dirt/air
// from the spawn? Gems are enterable doors; boulder/fire/steel are walls.
function digReachable(meta, grid) {
    const seen = new Uint8Array(W * H)
    // #9433: the man's cell is not diggable — walking into it is death, so the
    // audit counts it as a wall (the seeding lives in makeGame, not the grid).
    const manAt = new Set((meta.boulderman || []).map(([x, y]) => y * W + x))
    const q = [meta.spawn.y * W + meta.spawn.x]
    seen[q[0]] = 1
    for (let h = 0; h < q.length; h++) {
        const i = q[h], x = i % W, y = (i - x) / W
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
            const nx = x + dx, ny = y + dy
            if (nx < 1 || nx >= W - 1 || ny < 1 || ny >= H - 1) continue
            const j = ny * W + nx, t = grid[j]
            if (t === STEEL || t === BOULDER || manAt.has(j)) continue
            if (!seen[j]) { seen[j] = 1; q.push(j) }
        }
    }
    return seen
}

// ------------------------------------------------------- winnability + prove ---
for (let i = 0; i < LEVELS.length; i++) {
    const r = runPlanner(i)
    section(`LEVEL ${i} — ${r.meta.name}`)
    ok(r.g.win === true, `${r.meta.name}: the planner did NOT win (have ${r.g.have}/${r.meta.need}, end=${r.g.end}) — the cave is not winnable`)
    ok(r.g.have >= r.meta.need, `${r.meta.name}: gathered ${r.g.have}, needed ${r.meta.need}`)
    ok(r.g.player.alive, `${r.meta.name}: the planned route died to its own hazards`)
    ok(r.ms < 4000, `${r.meta.name}: planner took ${r.ms} ms — the audit must stay a second`)
    for (const tok of r.meta.proves) {
        ok(r.seen.has(TOKEN[tok]), `${r.meta.name}: advertised '${tok}' (${TOKEN[tok]}) never fired — that mechanic is scenery, not game`)
    }
}

// ---------------------------------------------------------------- reachability ---
{
    section('REACHABILITY AUDIT (heistcheck-style: solvable by construction)')
    for (let i = 0; i < LEVELS.length; i++) {
        const { meta, grid } = buildLevel(i)
        const reach = digReachable(meta, grid)
        let gems = 0
        for (let j = 0; j < W * H; j++) if (grid[j] === DIAMOND && reach[j]) gems++
        // #2463: each burdened transport is a FUTURE gem (it delivers one at
        // the pad and perishes) — supply arithmetic counts the carriers, and
        // the pad itself when still empty of both jobs. Levels without ferries
        // add 0 — every older cave's audit is unchanged.
        gems += ((meta.butterflies) || []).filter((b) => b.carry === 1).length
        ok(gems >= meta.need, `${meta.name}: only ${gems} dig-reachable gems but the quota is ${meta.need}`)
        ok(reach[meta.exit.y * W + meta.exit.x] === 1, `${meta.name}: the exit is NOT dig-reachable from the spawn`)
    }
}

// -------------------------------------------------------------- determinism ----
{
    section('DETERMINISTIC REPLAY (attract mode IS this replay)')
    const { meta, grid } = buildLevel(0)
    const cmds = runPlanner(0).cmds
    const a = sim.replay(meta, grid, cmds)
    const b = sim.replay(meta, grid, cmds)
    ok(sim.stateHash(a) === sim.stateHash(b), 'two replays of one script disagree — the sim is not a pure function')
    ok(a.win === true && a.have >= meta.need, `the replayed script did not reproduce the win (${a.have}/${meta.need})`)
    const tampered = cmds.slice(0, 3).concat(cmds.slice(4))       // drop one mid-run move
    const c = sim.replay(meta, grid, tampered)
    ok(sim.stateHash(c) !== sim.stateHash(a), 'the hash ignores a dropped move — the determinism check could not catch a desync')
}

// ------------------------------------------------------------------ rule pins ----
{
    section('RULE PINS (each is the game, not a mood)')

    const mk = (ops, player) => {
        const g = new Uint8Array(W * H).fill(DIRT)
        for (let x = 0; x < W; x++) { g[x] = STEEL; g[(H - 1) * W + x] = STEEL }
        for (let y = 0; y < H; y++) { g[y * W] = STEEL; g[y * W + W - 1] = STEEL }
        for (const [x, y, t] of ops) g[y * W + x] = t
        const meta = { spawn: { x: player[0], y: player[1] }, exit: { x: player[0], y: player[1] }, need: 1, timeTicks: 600, flies: [] }
        const gm = sim.makeGame(meta, g)
        return gm
    }

    // a resting boulder beside the player does NOT crush them
    {
        const g = mk([[4, 10, BOULDER], [3, 10, EMPTY]], [5, 10])   // rests on the dirt floor at y11
        for (let t = 0; t < 40; t++) sim.step(g)
        ok(g.player.alive, 'a RESTING boulder killed the player — "falling boulders" became "any boulder"')
        ok(g.grid[10 * W + 4] === BOULDER, 'the resting boulder drifted on its own — gravity has a false positive')
    }
    // a falling boulder DOES crush the player
    {
        const g = mk([[6, 6, BOULDER], [6, 7, EMPTY], [6, 8, EMPTY], [6, 9, EMPTY], [6, 10, EMPTY]], [6, 10])
        let died = -1
        for (let t = 0; t < 40; t++) { sim.step(g); if (!g.player.alive && died < 0) died = t }
        ok(died >= 0, 'a boulder fell THROUGH the standing player without crushing them — fallKill is dead')
    }
    // a gem that falls and lands turns to dirt
    {
        const g = mk([[8, 6, DIAMOND], [8, 7, EMPTY], [8, 8, EMPTY], [8, 9, EMPTY]], [2, 2])
        for (let t = 0; t < 40; t++) sim.step(g)
        ok(g.grid[9 * W + 8] === DIRT, 'a fallen gem did not become dirt — the greed tax (the reason not to over-dig) is gone')
    }
    // a rock blocked below rolls off an open shoulder
    {
        const g = mk([[12, 6, BOULDER], [12, 7, BOULDER], [13, 6, EMPTY], [13, 7, EMPTY]], [2, 2])
        g.grid[8 * W + 12] = DIRT; g.grid[8 * W + 13] = EMPTY   // floor under the column, a hole to the right
        let rolled = false
        for (let t = 0; t < 30 && !rolled; t++) { sim.step(g); if (g.events.some(e => e.type === 'roll')) rolled = true }
        ok(rolled, 'a blocked boulder did not level out sideways — rock heaps would grow a tower instead of a slope')
    }
    // a fire chain spreads, then burns out to empty
    {
        const g = mk([[20, 20, EMPTY]], [2, 2])
        for (let x = 18; x <= 24; x++) for (let y = 18; y <= 22; y++) g.grid[y * W + x] = DIRT
        g.grid[20 * W + 21] = FIRE; g.burn[20 * W + 21] = CFG.burn
        let spread = false
        for (let t = 0; t < CFG.burn * 6 + 20; t++) {
            sim.step(g)
            if (g.events.some(e => e.type === 'spread')) spread = true
        }
        ok(spread, 'fire did not spread to neighbours — there is no chain reaction')
        let dirtLeft = 0
        for (let x = 18; x <= 24; x++) for (let y = 18; y <= 22; y++) if (g.grid[y * W + x] === DIRT) dirtLeft++
        ok(dirtLeft === 0, `the fire left ${dirtLeft} unburnt dirt — the chain dies before consuming the pocket`)
    }
    // fire never crosses steel (a wall that only stops the low road is no wall)
    {
        const g = mk([], [2, 2])
        for (let x = 15; x <= 25; x++) for (let y = 5; y <= 16; y++) g.grid[y * W + x] = DIRT
        for (let y = 1; y <= H - 2; y++) g.grid[y * W + 20] = STEEL         // a steel wall, full height, no way around
        g.grid[10 * W + 17] = FIRE; g.burn[10 * W + 17] = CFG.burn
        for (let t = 0; t < CFG.burn * 12 + 40; t++) sim.step(g)
        ok(g.grid[10 * W + 20] === STEEL, 'fire burned through steel — the one surface a chain respects is gone')
        ok(g.grid[10 * W + 22] === DIRT, 'fire crossed the steel wall — a wall is no longer a strategy')
        ok(g.grid[10 * W + 16] !== DIRT, 'fire never spread on the lit side of the wall — the chain itself is dead')
    }
    // the firefly moves and ignites what it touches
    {
        const g = mk([], [2, 2])
        for (let x = 10; x <= 16; x++) for (let y = 3; y <= 9; y++) g.grid[y * W + x] = DIRT
        g.level.flies = [{ x: 13, y: 6, dir: 0 }]
        g.flies = [{ id: 0, x: 13, y: 6, dir: 0 }]
        const start = { x: 13, y: 6 }
        let ignited = false, moved = false
        for (let t = 0; t < 12; t++) { sim.step(g); if (g.events.some(e => e.type === 'ignite')) ignited = true; if (g.flies[0].x !== start.x || g.flies[0].y !== start.y) moved = true }
        ok(ignited, 'the firefly set nothing alight — the explosion automaton is inert')
        ok(moved, 'the firefly never moved — its cycle is frozen')
    }
    // the quota binds: reaching the exit short is not a win
    {
        const { meta, grid } = buildLevel(0)
        const g = sim.makeGame(meta, grid)
        g.player.x = 35; g.player.y = 3
        g.have = meta.need - 1
        sim.playerMove(g, 'ArrowRight')                                   // step onto the exit, one short
        ok(!g.win && g.end === null && g.player.alive, 'stepping onto the exit one gem SHORT was allowed to win — the quota is decorative')
        g.player.x = 35; g.player.y = 3; g.have = meta.need
        sim.playerMove(g, 'ArrowRight')
        ok(g.win === true && g.end === 'clear', 'the exit did not open when the quota WAS met — the win path is broken')
    }
}

// ------------------------------------------ SLIME & BOLTS (#2411) rule pins ----
{
    section('SLIME & BOLTS (#2411) — the amoeba wave and the push wall, pinned as rules')

    const mk = (ops, player) => {
        const g = new Uint8Array(W * H).fill(DIRT)
        for (let x = 0; x < W; x++) { g[x] = STEEL; g[(H - 1) * W + x] = STEEL }
        for (let y = 0; y < H; y++) { g[y * W] = STEEL; g[y * W + W - 1] = STEEL }
        for (const [x, y, t] of ops) g[y * W + x] = t
        const meta = { spawn: { x: player[0], y: player[1] }, exit: { x: player[0], y: player[1] }, need: 1, timeTicks: 600, flies: [] }
        return sim.makeGame(meta, g)
    }
    const isAmo = (t) => t === AMO_HEAD || t === AMO_BODY

    // the wave crosses open space eastward and its tail dissolves behind it
    {
        const g = mk([[10, 5, AMO_HEAD], [11, 5, EMPTY], [12, 5, EMPTY], [13, 5, EMPTY], [14, 5, EMPTY]], [2, 2])
        let grewAt = -1
        for (let t = 0; t < CFG.amoEvery * 4 && grewAt < 0; t++) {
            sim.step(g)
            if (isAmo(g.grid[5 * W + 11])) grewAt = t
        }
        ok(grewAt >= 0, 'the slime never grew into the open cell ahead — the amoeba automaton is inert')
        for (let t = 0; t < CFG.amoEvery * (CFG.amoGens + 8); t++) sim.step(g)
        ok(!isAmo(g.grid[5 * W + 11]), 'the wave left a permanent stain — bodies must expire or the cave just fills')
        ok(!isAmo(g.grid[5 * W + 14]), 'the wave is still occupying the far cell after its generations ran out — the tail never catches up')
    }
    // a diamond in the wave path dissolves — and is NOT collected
    {
        const g = mk([[10, 5, AMO_HEAD], [11, 5, EMPTY], [12, 5, DIAMOND]], [2, 2])
        let dissolved = false
        for (let t = 0; t < CFG.amoEvery * 4 + 4 && !dissolved; t++) {
            sim.step(g)
            if (g.events.some(e => e.type === 'dissolve')) dissolved = true
        }
        ok(dissolved, 'the slime touched a diamond and nothing happened — the eating rule is gone')
        ok(isAmo(g.grid[5 * W + 12]), 'the diamond cell did not become slime — the wave stopped short')
        ok(g.have === 0, 'a slime-dissolved gem paid out — greed should get nothing from the goo')
    }
    // the slime cannot eat through dirt; and it branches perpendicular when shut in
    {
        const g = mk([[10, 5, AMO_HEAD], [10, 4, EMPTY]], [2, 2])   // east stays DIRT
        let sideward = false
        for (let t = 0; t < CFG.amoEvery * 3 + 2; t++) {
            sim.step(g)
            if (isAmo(g.grid[4 * W + 10])) sideward = true
        }
        ok(!isAmo(g.grid[5 * W + 11]), 'amoeba grew into DIRT — uncarved rock must be a wall to the wave')
        ok(sideward, 'a wall-shut head never branched sideways — the blob cannot flow around corners')
    }
    // engulf both ways: walking into slime dies, slime growing onto the player dies
    {
        const g = mk([[10, 5, AMO_HEAD], [11, 5, EMPTY], [12, 5, EMPTY]], [12, 5])
        g.player.x = 11; g.player.y = 5; g.grid[5 * W + 11] = EMPTY
        sim.playerMove(g, 'ArrowLeft')                                  // step onto the seeded cell
        ok(!g.player.alive && g.deathCause === 'amoeba', 'walking into slime was survivable — the pocket is theatre, not hazard')
        const h = mk([[10, 5, AMO_HEAD], [11, 5, EMPTY]], [11, 5])
        let engulfed = -1
        for (let t = 0; t < CFG.amoEvery * 2 + 2 && engulfed < 0; t++) { sim.step(h); if (!h.player.alive) engulfed = t }
        ok(engulfed >= 0 && h.deathCause === 'amoeba', 'the wave grew over a standing player without engulfing them')
    }
    // a bolt slides east one cell per shove; the player follows into the vacated cell
    {
        const g = mk([[6, 5, PUSHWALL], [7, 5, EMPTY]], [5, 5])
        const moved = sim.playerMove(g, 'ArrowRight')
        ok(moved && g.grid[5 * W + 6] === EMPTY && g.grid[5 * W + 7] === PUSHWALL, 'the shove did not slide the wall — push is dead')
        ok(g.player.x === 6 && g.player.y === 5, 'the player did not step into the vacated cell — the shove is one-way theatre')
        ok(g.events.some(e => e.type === 'push'), 'the wall moved but no push event fired — the proves-token cannot see the mechanic')
    }
    // BD lifts nothing: a wall below you does not slide up when you shove it
    {
        const g = mk([[6, 4, PUSHWALL]], [6, 5])
        const moved = sim.playerMove(g, 'ArrowUp')
        ok(!moved && g.grid[4 * W + 6] === PUSHWALL && g.player.y === 5, 'a push wall slid upward — gravity law broken, nothing gets lifted')
    }
    // the shove crushes the rock in its path — and a crushed gem pays nothing
    {
        const g = mk([[6, 5, PUSHWALL], [7, 5, BOULDER], [8, 5, EMPTY]], [5, 5])
        sim.playerMove(g, 'ArrowRight')
        ok(g.grid[5 * W + 7] === PUSHWALL, 'the wall stopped at a boulder instead of crushing it — the choke stays choked')
        ok(g.events.some(e => e.type === 'crush' && e.kind === BOULDER), 'a crushed boulder fired no event — the gate cannot see the crush')
        const h = mk([[6, 5, PUSHWALL], [7, 5, DIAMOND], [8, 5, EMPTY]], [5, 5])
        sim.playerMove(h, 'ArrowRight')
        ok(h.grid[5 * W + 7] === PUSHWALL && h.have === 0, 'a gem crushed under the wall paid out — destroyed loot must stay destroyed')
    }
    // a resting bolt is scenery, a falling bolt is death (the boulder law, doubled)
    {
        const g = mk([[6, 6, PUSHWALL], [6, 7, DIRT]], [6, 8])
        g.grid[9 * W + 6] = DIRT
        for (let t = 0; t < 40; t++) sim.step(g)
        ok(g.player.alive && g.grid[6 * W + 6] === PUSHWALL, 'a resting pushwall killed the player or drifted — the moving/not-moving law is gone')
        const h = mk([[6, 4, PUSHWALL], [6, 5, EMPTY], [6, 6, EMPTY], [6, 7, EMPTY]], [6, 7])
        let died = -1
        for (let t = 0; t < 40 && died < 0; t++) { sim.step(h); if (!h.player.alive) died = t }
        ok(died >= 0 && h.deathCause === 'pushwall', 'a pushwall fell through the player without crushing them — falling bolts are free')
    }
    // SLIME VAULT end-to-end: the bolts really work the vault and the slime
    // stays in its pocket across the whole planner win-run.
    {
        const { meta, grid } = buildLevel(4)
        const g = sim.makeGame(meta, grid)
        let pushes = 0, crushes = 0, fellWalls = 0, viol = null
        const tally = (e) => {
            if (e.type === 'push') pushes++
            else if (e.type === 'crush') crushes++
            else if (e.type === 'fell' && e.kind === PUSHWALL) fellWalls++
        }
        while (!g.end && g.tick < meta.timeTicks) {
            const before = g.events.length                       // capture move events before step() clears them
            if (g.tick % CFG.moveEvery === 0) { const d = sim.planStep(g); if (d) sim.playerMove(g, d) }
            for (let k = before; k < g.events.length; k++) tally(g.events[k])
            sim.step(g)
            for (const e of g.events) tally(e)
            for (let i = 0; i < g.grid.length; i++) {
                if (!isAmo(g.grid[i])) continue
                const x = i % W, y = (i - x) / W
                if (!(x >= 24 && x <= 28 && y >= 13 && y <= 16)) viol = viol || `tick ${g.tick} slime at ${x},${y}`
            }
        }
        ok(g.win === true, `SLIME VAULT was not winnable end-to-end (have ${g.have}/${meta.need}, end ${g.end})`)
        ok(pushes >= 4, `only ${pushes} pushes across the win-run — the vault and choke bolts were not worked`)
        ok(crushes === 1, `expected exactly 1 crush on the route, saw ${crushes} — the boulder choke changed shape`)
        ok(fellWalls >= 2, `only ${fellWalls} pushwalls dropped into pits — a bolt that never falls never opens the tube`)
        ok(!viol, `the slime left its pocket (${viol}) — the harvest and the tube are no longer provably safe`)
    }
}

// ------------------------------------------------ AMOEBA FAMILY (#2428) pins ----
{
    section('AMOEBA FAMILY (#2428) — the gait, the dropper, the vise, and the frozen old caves')

    const mk = (ops, player, lv = {}) => {
        const g = new Uint8Array(W * H).fill(DIRT)
        for (let x = 0; x < W; x++) { g[x] = STEEL; g[(H - 1) * W + x] = STEEL }
        for (let y = 0; y < H; y++) { g[y * W] = STEEL; g[y * W + W - 1] = STEEL }
        for (const [x, y, t] of ops) g[y * W + x] = t
        const meta = { spawn: { x: player[0], y: player[1] }, exit: { x: player[0], y: player[1] }, need: 1, timeTicks: 600, flies: [], ...lv }
        return sim.makeGame(meta, g)
    }
    const isAmo = (t) => t === AMO_HEAD || t === AMO_BODY
    const run = (g, passes) => {
        const target = sim.CFG.amoEvery * passes + 2
        for (let t = 0; t < target && g.player.alive && !g.end; t++) sim.step(g)
    }

    // TWO-PHASE GAIT: shut in, the head CORNERS (right first) and the new
    // heading persists — the children march the new way. Silence the law and
    // the head leaks both perpendiculars pointing the old way instead.
    {
        const open = [[11, 5], [12, 5], [13, 5], [14, 5], [14, 6], [14, 7], [14, 8], [15, 7]]
        const g = mk([[10, 5, AMO_HEAD], ...open.map(([x, y]) => [x, y, EMPTY])], [2, 2], { amoebaDir: [1, 0], amoebaVariant: 'twophase' })
        const turned = []
        const tickTo = sim.CFG.amoEvery * 9
        for (let t = 0; t < tickTo && g.player.alive; t++) { sim.step(g); for (const e of g.events) if (e.type === 'amoTurn') turned.push(e) }
        ok(turned.length >= 1, 'a two-phase head shut at a wall never CORNERED — the BD II gait is dead')
        ok(isAmo(g.grid[8 * W + 14]), 'the two-phase head turned but its children did not march on (persist is gone) — the wave would stop at every corner')
        ok(!isAmo(g.grid[7 * W + 15]), 'the two-phase wave leaked east past its corner — it turns as a creature or not at all')
        ok(!isAmo(g.grid[4 * W + 14]), 'the two-phase wave leaked both perpendiculars like classic — the single persistent corner is the whole point')
    }
    // THE DROPPER: down is the first offer; when the floor arrives it resumes
    // its lateral heading — slime poured down a shaft.
    {
        const g = mk([[10, 5, AMO_HEAD], [11, 5, EMPTY], [10, 6, EMPTY], [10, 7, EMPTY], [11, 7, EMPTY], [12, 7, EMPTY]], [2, 2], { amoebaDir: [1, 0], amoebaVariant: 'drop' })
        const drops = []
        for (let t = 0; t < sim.CFG.amoEvery * 4 + 2 && g.player.alive; t++) { sim.step(g); for (const e of g.events) if (e.type === 'amoDrop') drops.push(e) }
        ok(drops.length >= 2, 'the dropper claimed sideways while open ground yawned BELOW it — down-first is the dropper law')
        ok(isAmo(g.grid[7 * W + 10]), 'the dropper never reached the shaft floor — it is not pouring')
        ok(isAmo(g.grid[7 * W + 11]), 'the dropper stalled at the floor instead of resuming its heading — poured slime keeps flowing')
    }
    // THE VISE: two classic waves, dirs 180° apart, front each other down a
    // corridor. While open ground remains they claim in the same passes (the
    // vise receipt), each front drives at least three cells, and neither wave
    // ever claims through the other — slime is solid to slime.
    {
        const corridor = []
        for (let x = 11; x <= 16; x++) corridor.push([x, 5, EMPTY])
        const g = mk(corridor, [2, 2], {
            amoebas: [
                { cells: [[10, 5]], dir: [1, 0], variant: 'classic' },
                { cells: [[17, 5]], dir: [-1, 0], variant: 'classic' },
            ],
        })
        const fronts = []
        for (let t = 0; t < sim.CFG.amoEvery * 5 + 2 && g.player.alive; t++) {
            sim.step(g)
            for (const e of g.events) if (e.type === 'mirror') fronts.push(g.amoPass)
        }
        ok(fronts.length >= 2, `the mirrored pair shared only ${fronts.length} closing passes — the vise does not close`)
        const g2 = mk(corridor, [2, 2], {
            amoebas: [
                { cells: [[10, 5]], dir: [1, 0], variant: 'classic' },
                { cells: [[17, 5]], dir: [-1, 0], variant: 'classic' },
            ],
        })
        let maxA = 10, minB = 17, crossed = false
        for (let t = 0; t < sim.CFG.amoEvery * 5 + 2 && g2.player.alive; t++) {
            sim.step(g2)
            for (const e of g2.events) {
                if (e.type !== 'amoeba') continue
                if (e.w === 1 && e.x >= minB) crossed = true
                if (e.w === 2 && e.x <= maxA) crossed = true
                if (e.w === 1) maxA = Math.max(maxA, e.x)
                if (e.w === 2) minB = Math.min(minB, e.x)
            }
        }
        ok(maxA - 10 >= 3 && 17 - minB >= 3, `fronts advanced ${maxA - 10}/${17 - minB} — a vise front that stalls at 2 barely closes`)
        ok(!crossed, 'one wave claimed THROUGH the other — solid slime stops slime; the vise halts, it never mixes')
    }
    // NO DERBY: variant waves still obey every #2411 containment law. Across
    // the REAL planner win-run of GOO GALLERY the slime never leaves its four
    // pockets, and the harvest at row 18 stays clean.
    {
        const { meta, grid } = buildLevel(5)
        const g = sim.makeGame(meta, grid)
        let viol = null
        while (!g.end && g.tick < meta.timeTicks) {
            if (g.tick % CFG.moveEvery === 0) { const d = sim.planStep(g); if (d) sim.playerMove(g, d) }
            sim.step(g)
            for (let i = 0; i < g.grid.length; i++) {
                if (!isAmo(g.grid[i])) continue
                const x = i % W, y = (i - x) / W
                const inside = (x >= 6 && x <= 16 && y >= 4 && y <= 5) || (x >= 15 && x <= 16 && y >= 6 && y <= 8) ||
                    (x === 30 && y >= 2 && y <= 8) || (x >= 20 && x <= 34 && y >= 12 && y <= 13)
                if (!inside) viol = viol || `tick ${g.tick} slime at ${x},${y}`
            }
        }
        ok(!viol, `variant slime left its pockets (${viol}) — the harvest is no longer provably safe`)
        ok(g.win === true, `GOO GALLERY was not winnable with all three variants live (have ${g.have}/${meta.need}, end ${g.end})`)
    }
    // THE FROZEN FLOOR: the five pre-#2428 caves replay to their recorded
    // hashes — the variant state never perturbs a classic wave, byte for byte.
    {
        // (#9433: THE CHUTE's recorded hash moved on purpose — the hunting
        // boulder moved in; its replay determinism is pinned again in the
        // BOULDER MAN section, and the new value below is that pinned digest.)
        // (#9537: FIRST CUT's hash moved on purpose — the wake-drop boulder and
        // the three embedded rocks moved in; the fell token now proves here too.)
        const recorded = { 0: '56b89b58', 1: '4d309fcc', 2: 'fb495932', 3: '580a2db5', 4: 'fd18f2fb' }
        for (let i = 0; i <= 4; i++) {
            const { meta, grid } = buildLevel(i)
            const g = sim.makeGame(meta, grid)
            sim.planRun(g)
            const r = sim.replay(meta, grid, g.cmds)
            ok(sim.stateHash(r) === recorded[i], `LEVEL ${i} (${meta.name}) drifted off its recorded hash (${sim.stateHash(r)} ≠ ${recorded[i]}) — the variant refactor perturbed a classic cave`)
            ok(g.amoExt === false, `LEVEL ${i} claims variant state — old caves must not fold direction into their hash`)
        }
        const b5 = buildLevel(5)
        ok(sim.makeGame(b5.meta, b5.grid).amoExt === true, 'GOO GALLERY does not flag variant state — its hash would under-observe divergence')
    }
    // lids lie check for GOO GALLERY (same #2417 law): every marked dirt cap
    // must really be dirt capping pocket air (or seeded slime).
    {
        const { meta, grid } = buildLevel(5)
        const lids = meta.lids || []
        ok(lids.length > 0, 'GOO GALLERY ships no lid telegraph — three open pockets hide under plain rock')
        ok(lids.every(([x, y]) => grid[y * W + x] === DIRT && grid[(y + 1) * W + x] !== DIRT),
            'a GOO GALLERY lid-marked cell is not dirt capping pocket air — the green telegraph would sit over the wrong rock')
    }
}

// ------------------------------------------------ MULTI-HEAD AMOEBA (#2444) pins ----
{
    section('MULTI-HEAD AMOEBA (#2444) — one origin, several fingers: the fork, the wrap, the cap, the dissolve')

    const mk2 = (ops, player, lv = {}) => {
        const g = new Uint8Array(W * H).fill(DIRT)
        for (let x = 0; x < W; x++) { g[x] = STEEL; g[(H - 1) * W + x] = STEEL }
        for (let y = 0; y < H; y++) { g[y * W] = STEEL; g[y * W + W - 1] = STEEL }
        for (const [x, y, t] of ops) g[y * W + x] = t
        const meta = { spawn: { x: player[0], y: player[1] }, exit: { x: player[0], y: player[1] }, need: 1, timeTicks: 600, flies: [], ...lv }
        return sim.makeGame(meta, g)
    }
    const isAmo2 = (t) => t === AMO_HEAD || t === AMO_BODY

    // THE WRAP: a vertical wall (col 13, rows 3..8) cuts an open room, with a gap
    // at the top and bottom. A single-finger wave stalls at the wall; a fork wave
    // sprouts heads that corner and reach the far side through a gap. The wall
    // cells themselves must stay DIRT — slime eats only EMPTY/DIAMOND. The player
    // parks in a sealed nook so its death never truncates the growth we measure.
    {
        const room = [[13, 2, EMPTY], [13, 9, EMPTY]]   // the two gaps over/under the wall
        for (let x = 10; x <= 18; x++) for (let y = 2; y <= 9; y++) if (x !== 13) room.push([x, y, EMPTY])
        const wall = [[13, 3], [13, 4], [13, 5], [13, 6], [13, 7], [13, 8]]   // stay DIRT; coords for the assertion
        const g = mk2(room, [2, 2], { amoebaDir: [1, 0], amoebaVariant: 'fork', amoebas: [{ cells: [[11, 6]], dir: [1, 0], variant: 'fork' }] })
        const forks = []
        let maxFronts = 1, distinctDirsEver = new Set(), pastAny = false, peak = 0, cleared = false
        for (let t = 0; t < sim.CFG.amoEvery * 60; t++) {
            sim.step(g)
            for (const e of g.events) if (e.type === 'amoFork') forks.push(e)
            let n = 0, frontsNow = 0, dirs = new Set()
            for (let i = 0; i < g.grid.length; i++) {
                if (g.grid[i] === AMO_HEAD) { dirs.add(g.amoHead[i]); if (g.amoGen[i] === g.amoPass) frontsNow++ }
                if (isAmo2(g.grid[i])) {
                    n++
                    const x = i % W, y = (i - x) / W
                    if (x >= 14) pastAny = true
                }
            }
            maxFronts = Math.max(maxFronts, frontsNow)
            peak = Math.max(peak, n)
            if (peak > 6 && n === 0) cleared = true
            distinctDirsEver = new Set([...distinctDirsEver, ...dirs])
        }
        ok(forks.length >= 1, 'the fork head never planted a sibling — the wave grew one finger; multi-head is dead')
        ok(maxFronts >= 2, `the wave never held more than ${maxFronts} front head(s) at once — it is single-fingered, not multi-head`)
        ok(distinctDirsEver.size >= 2, `the fingers never diverged in heading (${[...distinctDirsEver]}) — a blob that only grows one way is a line, not a creature`)
        ok(pastAny, 'the wave never reached the far side of the wall — a fork wave corners and grows AROUND an obstacle')
        ok(wall.every(([x, y]) => g.grid[y * W + x] === DIRT), 'slime grew THROUGH the rock wall — growth claims only EMPTY/DIAMOND, never DIRT')
        ok(maxFronts <= sim.CFG.amoForkMax, `the wave grew ${maxFronts} front heads over the cap ${sim.CFG.amoForkMax} — the containment budget is not a hard ceiling`)
        ok(cleared, `the fork wave never dissolved (peak ${peak}) — generations must empty it (the #2411 never-fills law holds even for multi-head)`)
    }

    // CONTAINMENT on the real cave: across the planner win-run of FORK BASIN the
    // blob never crosses its dirt ring, never touches the harvest seam at row 18
    // or the exit, and the cave is winnable with the fork live.
    {
        const { meta, grid } = buildLevel(6)
        const g = sim.makeGame(meta, grid)
        let viol = null, peak = 0
        while (!g.end && g.tick < meta.timeTicks) {
            if (g.tick % CFG.moveEvery === 0) { const d = sim.planStep(g); if (d) sim.playerMove(g, d) }
            sim.step(g)
            let n = 0
            for (let i = 0; i < g.grid.length; i++) {
                if (!isAmo2(g.grid[i])) continue
                n++
                const x = i % W, y = (i - x) / W
                if (!(x >= 22 && x <= 28 && y >= 4 && y <= 8)) viol = viol || `tick ${g.tick} slime at ${x},${y}`
            }
            peak = Math.max(peak, n)
        }
        ok(!viol, `fork slime escaped FORK BASIN's pocket (${viol}) — the harvest and exit are no longer provably safe`)
        ok(peak > 6, `the fork blob only reached ${peak} cells — too timid to read as a multi-headed creature`)
        ok(g.win === true, `FORK BASIN was not winnable with the fork live (have ${g.have}/${meta.need}, end ${g.end})`)
        ok(g.amoExt === true, 'FORK BASIN does not flag variant state — its hash would under-observe divergence')
    }
}

// ------------------------------------------------------------ FLY RELEASE (#2364) ----
{
    section('FLY RELEASE (#2364) — momentum patrol out of the pit, cave still cannot burn')

    // (a) the escape: the fly's first eastbound pass bores the dust seam and
    // enters the roof corridor; the seam cells burn; the shuttle keeps coming
    // back — a one-off lurch is not a patrol.
    {
        const { meta, grid } = buildLevel(3)
        const g = sim.makeGame(meta, grid)
        let escapeTick = -1, bored = false, prevIn = false, visits = 0
        for (let t = 0; t < 140; t++) {
            sim.step(g)
            const f = g.flies[0]
            if (escapeTick < 0 && f.x >= 17) escapeTick = g.tick
            for (const e of g.events) if (e.type === 'ignite' && e.y === 8 && (e.x === 15 || e.x === 16)) bored = true
            const inC = f.x >= 17
            if (inC && !prevIn) visits++
            prevIn = inC
        }
        ok(escapeTick >= 1 && escapeTick <= 10, `the fly did not reach the corridor within 10 ticks (got ${escapeTick}) — flyTravel or the seam is broken`)
        ok(bored, 'the seam cells never ignited — the escape door was never bored open')
        ok(visits >= 3, `the patrol entered the corridor only ${visits}× in 140 ticks — the shuttle dead-ended`)
    }

    // (b) containment invariant across the REAL planner win-run: the fly stays
    // inside pit ∪ seam ∪ corridor every tick — neither fire nor fly can ever
    // reach the harvest at row 18.
    {
        const { meta, grid } = buildLevel(3)
        const g = sim.makeGame(meta, grid)
        let viol = null
        while (!g.end && g.tick < meta.timeTicks) {
            if (g.tick % CFG.moveEvery === 0) { const d = sim.planStep(g); if (d) sim.playerMove(g, d) }
            sim.step(g)
            const f = g.flies[0]
            const zone = (f.x >= 11 && f.x <= 28 && f.y === 8) || (f.x >= 11 && f.x <= 14 && f.y >= 4 && f.y <= 8)
            if (!zone) viol = `tick ${g.tick} fly at ${f.x},${f.y}`
        }
        ok(g.win === true && g.have >= meta.need, `FLY PIT is not winnable with the corridor open (have ${g.have}/${meta.need}, end ${g.end})`)
        ok(!viol, `the fly left pit∪seam∪corridor during a win-run (${viol}) — the harvest could burn`)
    }

    // (c) the gap game: the harness places the player at the shaft top under
    // the floor gap (a real player digs there — the audit tests the collision
    // law, not the dig). A climb that times the passes survives; a climb that
    // stands in the corridor in the fly's path dies.
    const climb = (upTick, downTick) => {
        const { meta, grid } = buildLevel(3)
        const g = sim.makeGame(meta, grid)
        g.player.x = 22; g.player.y = 10
        for (let t = 0; t < 120 && g.player.alive && !g.end; t++) {
            if (g.tick === upTick) { sim.playerMove(g, 'ArrowUp'); sim.playerMove(g, 'ArrowUp') }   // shaft -> gap -> corridor
            if (downTick >= 0 && g.tick === downTick) sim.playerMove(g, 'ArrowDown')                 // back down the shaft
            sim.step(g)
        }
        return g.player.alive
    }
    // The corridor column stays lit for a few ticks after the fly passes (it
    // ignites what it touches — even air), so the winning line threads
    // between the trail cooling and the next pass arriving.
    ok(climb(51, 56), 'a climb through the gap between two fly passes was fatal — the game of chicken has no winning line')
    ok(!climb(44, -1), 'a player standing in the corridor survived the fly running over them — the gap is theatre, not hazard')

    // (d) #2374 readability data pin: the dust-seam cells the painter tints
    // must stay exactly the two DIRT cells the fly can bore open, in the pit's
    // east wall. If someone later re-carves the seam, the old sparkle would
    // mislead the player — and this check goes red instead.
    {
        const { meta, grid } = buildLevel(3)
        const dust = (meta.dust || []).map(([x, y]) => `${x},${y}`).sort().join('|')
        ok(dust === '15,8|16,8', `FLY PIT dust marks drifted off the bored seam (got "${dust}") — the readability tint lies`)
        const allDirt = (meta.dust || []).every(([x, y]) => grid[y * sim.W + x] === DIRT)
        ok(allDirt, 'a dust-marked cell is not DIRT — the seam must stay ignitable, not steel')
    }

    // (e) #2417 readability data pins: the bolt arrows and the pocket-lid
    // green are painted from meta, NOT read off the grid — so meta must stay
    // truthful about the vault. Bolts = exactly the pushwalls, each giving
    // east into a pit or boulder; lids = the whole dirt row capping the slime
    // pocket, two cells under the tube. Re-carve the vault and these go red
    // instead of the cues quietly starting to lie.
    {
        const { meta, grid } = buildLevel(4)
        const bolts = meta.bolts || []
        const walls = []
        for (let y = 0; y < sim.H; y++) for (let x = 0; x < sim.W; x++) if (grid[y * sim.W + x] === PUSHWALL) walls.push(`${x},${y}`)
        const bs = bolts.map(([x, y]) => `${x},${y}`).sort().join('|')
        ok(bs === walls.sort().join('|'), `SLIME VAULT bolt marks (${bs}) drifted off its pushwalls (${walls.join('|')}) — an arrow on a cell that cannot move is a lie`)
        ok(bolts.every(([, , d]) => d === 'E'), 'a vault bolt is marked to give a direction other than east — gravity holds every other face')
        ok(bolts.every(([x, y, d]) => d === 'E' && (grid[y * sim.W + x + 1] === EMPTY || grid[y * sim.W + x + 1] === BOULDER)), 'a bolt marked EAST has a wall on its give side — the arrow promises a slide that cannot happen')
        const lids = meta.lids || []
        const ls = lids.map(([x, y]) => `${x},${y}`).sort().join('|')
        ok(ls === '24,12|25,12|26,12|27,12|28,12', `pocket-lid marks drifted (got "${ls}") — the green telegraph would sit over the wrong rock`)
        ok(lids.every(([x, y]) => grid[y * sim.W + x] === DIRT && grid[(y + 1) * sim.W + x] === EMPTY), 'a lid-marked cell is not DIRT over pocket air — the telegraph must cap the pocket, not hover beside it')
    }
}

// -------------------------------------------------------- BUTTERFLY DRIFT (#2453) ----
{
    section('BUTTERFLY DRIFT (#2453) — flaps weave open ground, never a lined corridor')

    // (a) CORRIDOR-INVARIANCE BY LAW: in a 1-cell tube steel-lined on both
    // faces and capped at both ends, every flap candidate is wall — drift can
    // NEVER perturb a shuttle patrol. This is the fairness law that lets the
    // FLY PIT chicken-game survive drift existing at all.
    {
        const g0 = new Uint8Array(W * H).fill(DIRT)
        for (let x = 0; x < W; x++) { g0[x] = STEEL; g0[(H - 1) * W + x] = STEEL }
        for (let y = 0; y < H; y++) { g0[y * W] = STEEL; g0[y * W + W - 1] = STEEL }
        for (let x = 11; x <= 29; x++) g0[6 * W + x] = EMPTY
        for (let x = 10; x <= 30; x++) { g0[5 * W + x] = STEEL; g0[7 * W + x] = STEEL }
        g0[6 * W + 10] = STEEL; g0[6 * W + 30] = STEEL
        const meta = { spawn: { x: 2, y: 2 }, exit: { x: 2, y: 2 }, need: 1, timeTicks: 800, butterflies: [{ x: 12, y: 6, dir: 1 }] }
        const g = sim.makeGame(meta, g0)
        ok(g.flyExt === true, 'a level with butterflies must fold drift state into the hash (flyExt)')
        let flaps = 0
        const cells = new Set()
        for (let t = 0; t < 600; t++) {
            sim.step(g)
            flaps += g.events.filter((e) => e.type === 'drift').length
            cells.add(g.flies[0].y * W + g.flies[0].x)
        }
        ok(flaps === 0, `the butterfly flapped ${flaps}× inside a lined corridor — drift could make predictable patrols unfair`)
        ok(cells.size === 19, `the shuttle patrol broke (visited ${cells.size} cells, expected the full 19-cell tube intact)`)
    }

    // (b) THE WEAVE: in open ground the same automaton flaps constantly and
    // sweeps the chamber — the README gap made visible.
    {
        const g0 = new Uint8Array(W * H).fill(DIRT)
        for (let x = 0; x < W; x++) { g0[x] = STEEL; g0[(H - 1) * W + x] = STEEL }
        for (let y = 0; y < H; y++) { g0[y * W] = STEEL; g0[y * W + W - 1] = STEEL }
        for (let y = 4; y <= 11; y++) for (let x = 10; x <= 19; x++) g0[y * W + x] = EMPTY
        for (let y = 3; y <= 12; y++) { g0[y * W + 9] = STEEL; g0[y * W + 20] = STEEL }
        const meta = { spawn: { x: 2, y: 2 }, exit: { x: 2, y: 2 }, need: 1, timeTicks: 800, butterflies: [{ x: 12, y: 6, dir: 1 }] }
        const g = sim.makeGame(meta, g0)
        let flaps = 0
        const cells = new Set()
        const dirs = new Set()
        for (let t = 0; t < 500; t++) {
            sim.step(g)
            flaps += g.events.filter((e) => e.type === 'drift').length
            cells.add(g.flies[0].y * W + g.flies[0].x)
            dirs.add(g.flies[0].dir)
        }
        ok(flaps >= 40, `open-ground weave produced only ${flaps} flaps in 500 ticks — the butterfly reads as a rail, not a critter`)
        ok(cells.size >= 40, `the butterfly covered only ${cells.size} distinct cells of an 80-cell chamber — no sweep`)
        ok(dirs.size === 4, 'the weave never tried every heading — momentum-only turning is back')
    }

    // (c) GOSSAMER HOLLOW live: the butterfly leaves its gallery through the
    // tube once the lane under the tube mouth is open, and it never burns
    // anything — the harvest row provably never sees FIRE, and a digger who
    // dawdles the lane at a fixed cadence gets eaten (the mechanic, not a
    // mood). The planner still brings the quota home (per-cave loop above).
    {
        const { meta, grid } = buildLevel(7)
        const g = sim.makeGame(meta, grid)
        ok(g.flies[0].drift === 1 && g.flies[0].digs === 0 && g.flies[0].ignites === 0,
            'meta.butterflies must map to a drift-fly that neither bores nor ignites — the original butterfly did neither')
        let descend = -1, fires = 0, harvestHot = null
        let tubeOpen = -1
        for (let t = 0; t < 900 && g.player.alive && !g.end; t++) {
            if (g.tick % 4 === 0 && g.player.x < 36) sim.playerMove(g, 'ArrowRight')
            sim.step(g)
            fires += g.events.filter((e) => e.type === 'ignite' || e.type === 'spread').length
            if (tubeOpen < 0 && g.grid[18 * W + 27] === EMPTY) tubeOpen = g.tick
            const f = g.flies[0]
            if (descend < 0 && f.y >= 12) descend = g.tick
            for (let x = 8; x <= 13; x++) if (g.grid[18 * W + x] === FIRE) harvestHot = `tick ${g.tick} fire at ${x},18`
        }
        ok(tubeOpen >= 0, 'the lane never opened under the tube mouth — the hollow can never interact')
        ok(descend >= 0 && descend < 600, `the butterfly never came down the tube (reached row ${g.flies[0].y} by tick ${g.tick}) — the cavern proper stays un-swept`)
        ok(fires === 0 && !harvestHot, `GOSSAMER HOLLOW produced fire (${fires} events ${harvestHot || ''}) — the butterfly must not burn; the harvest sits cool by law`)
        ok(g.deathCause === 'fly', `a digger dawdling the open lane survived with cause ${JSON.stringify(g.deathCause)} — the roaming butterfly is theatre, not hazard`)
    }

    // (d) determinism for the drift cave + the opt-in pin: only GOSSAMER
    // HOLLOW folds flap state; every older cave keeps flyExt false (their
    // recorded hashes above stay the law).
    {
        const { meta, grid } = buildLevel(7)
        const r = runPlanner(7)
        const a = sim.replay(meta, grid, r.cmds)
        const b = sim.replay(meta, grid, r.cmds)
        ok(sim.stateHash(a) === sim.stateHash(b), 'GOSSAMER HOLLOW replays differ — the drift hash is not a pure function')
        ok(a.flies[0].flaps > 0 && a.flyExt === true, 'the cave-8 replay carried no flap state — drift is not riding the hash')
        const tampered = r.cmds.slice(0, 3).concat(r.cmds.slice(4))
        ok(sim.stateHash(sim.replay(meta, grid, tampered)) !== sim.stateHash(a), 'the cave-8 hash ignores a dropped move — determinism could not see a desync')
        for (let i = 0; i < 7; i++) {
            const m = buildLevel(i)
            ok(sim.makeGame(m.meta, m.grid).flyExt === false, `LEVEL ${i} folds drift state — opt-in must stay exclusive to cave 8`)
        }
    }
}

// ---------------------------------------------- AMOEBA POLISH (#2438) pins ----
{
    section('AMOEBA POLISH (#2438) — the painter marks and the vise condition they ride on')

    // FORK BASIN pillar marks: the painter shades them "wrap me" — they must be
    // the pillar rock, and every cell must touch the pocket air the fingers run.
    {
        const m = buildLevel(6)
        ok(m.meta.name === 'FORK BASIN', `pillar marks moved to ${m.meta.name} — the pin followed the wrong cave`)
        const pil = m.meta.pillar || []
        ok(pil.length === 6, `FORK BASIN pillar marks count ${pil.length} ≠ 6 — the telegraph drifted off the pillar`)
        ok(pil.every(([x, y]) => m.grid[y * W + x] === DIRT), 'a pillar-marked cell is not the DIRT pillar — the wrap hint would sit on open air')
        ok(pil.every(([x, y]) => [[1, 0], [0, 1], [-1, 0], [0, -1]].some(([dx, dy]) => m.grid[(y + dy) * W + x + dx] === EMPTY)),
            'a pillar cell touches no pocket air — no finger can wrap it, the hint lies')
    }
    // GOSSAMER tube mark: the painter tints the dirt cap where the harvest lane
    // meets the tube column — it must be diggable rock over a clear tube.
    {
        const m = buildLevel(7)
        ok(m.meta.name === 'GOSSAMER HOLLOW', `tube marks moved to ${m.meta.name} — the pin followed the wrong cave`)
        const tb = (m.meta.tubes || []).map(([x, y]) => `${x},${y}`).join('|')
        ok(tb === '27,18', `tube marks drifted (got "${tb}") — the descent hint would sit off the tube column`)
        ok(m.grid[18 * W + 27] === DIRT, 'the tube-mouth mark is not DIRT — the climb it promises cannot be dug')
        ok([13, 14, 15, 16, 17].every(y => m.grid[y * W + 27] === EMPTY), 'the tube column above the mark is blocked — the telegraph promises a climb that dead-ends')
    }
    // GOO GALLERY vise condition: the painter shades the lane and drones ONLY
    // while two wave fronts sit within 4 cells. If the cave were re-carved so
    // the mirrored pair never closes that tightly, the telegraph would be dead
    // scenery — so run the cave hazard-live (no commands) and pin the closure.
    {
        const m = buildLevel(5)
        ok(m.meta.name === 'GOO GALLERY', 'vise condition pinned to the wrong cave')
        const g = sim.makeGame(m.meta, m.grid)
        let minGap = 99, rowPair = false
        for (let t = 0; t < 240 && g.player.alive && !g.end; t++) {
            sim.step(g)
            const fronts = []
            for (let i = 0; i < g.grid.length; i++) {
                if (g.grid[i] === AMO_HEAD && g.amoGen[i] === g.amoPass) fronts.push({ w: g.amoWave[i], x: i % W, y: (i - (i % W)) / W })
            }
            for (let a = 0; a < fronts.length; a++) {
                for (let b = a + 1; b < fronts.length; b++) {
                    const p = fronts[a], q = fronts[b]
                    if (p.w === q.w) continue
                    const gap = Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y))
                    if (gap < minGap) minGap = gap
                    if (gap <= 4 && p.y === q.y) rowPair = true
                }
            }
        }
        ok(minGap <= 4, `the GOO GALLERY vise never closes within the telegraph window (min gap ${minGap}) — the green lane and the drone would never fire`)
        ok(rowPair, 'the vise closes off-axis (never two fronts sharing a corridor row within 4) — the between-fronts lane shade would paint nothing')
    }
}

// ------------------------------------------------- BUTTERFLY FERRY (#2463) pins ----
{
    section('BUTTERFLY FERRY (#2463) — the transport takes, lands, serialises, and perishes')

    // (a) PAD LAWS in a synthetic lined shaft: the loaded fly descends, the
    // cargo lands as a real gem on the steel-floored pad (rests — never
    // falls/converts), the bearer perishes (carryDone + removed from the
    // flock), and a SECOND loaded fly is REFUSED while the pad holds the gem
    // (diamonds block flies) until the harness empties the pad — deliveries
    // serialise, nothing is cloned.
    {
        const g0 = new Uint8Array(W * H).fill(DIRT)
        for (let x = 0; x < W; x++) { g0[x] = STEEL; g0[(H - 1) * W + x] = STEEL }
        for (let y = 0; y < H; y++) { g0[y * W] = STEEL; g0[y * W + W - 1] = STEEL }
        for (let y = 3; y <= 8; y++) { g0[y * W + 12] = EMPTY; g0[y * W + 11] = STEEL; g0[y * W + 13] = STEEL }
        g0[9 * W + 12] = STEEL                          // the pad floor — steel, so gems rest as gems
        const meta = {
            spawn: { x: 2, y: 2 }, exit: { x: 2, y: 2 }, need: 1, timeTicks: 400,
            dropCells: [[12, 8]],
            butterflies: [{ x: 12, y: 4, dir: 0, carry: 1 }, { x: 12, y: 3, dir: 0, carry: 1 }],
        }
        const g = sim.makeGame(meta, g0)
        ok(g.carryExt === true, 'a level with dropCells must fold cargo state into the hash (carryExt)')
        const padIdx = 8 * W + 12
        let drops = 0, done = 0, collected = false, restTicks = 0
        for (let t = 0; t < 80; t++) {
            sim.step(g)
            drops += g.events.filter((e) => e.type === 'ferryDrop').length
            done += g.events.filter((e) => e.type === 'carryDone').length
            if (g.grid[padIdx] === DIAMOND) restTicks++
            // the harness plays the collector at tick 40 (a real player digs in)
            if (g.tick === 40 && g.grid[padIdx] === DIAMOND) { g.grid[padIdx] = EMPTY; collected = true }
        }
        ok(drops === 2 && done === 2, `pad serialisation broke: ${drops} drops / ${done} carryDone (expected 2/2 — one before, one after collecting)`)
        ok(g.flies.length === 0, `${g.flies.length} transport(s) survived delivering — the burden must perish (carryDone)`)
        ok(restTicks > 4 && collected, 'the delivered gem did not rest as a gem on the steel pad (it fell, converted, or never landed)')
        ok(g.grid[padIdx] === DIAMOND, 'the second delivery did not land after the pad was emptied — the bounce-and-wait law is dead')
        const padsNow = g.flies.filter((f) => f.carry === 1).length
        ok(padsNow === 0, 'a transport survived carrying — cargo outlived the bearer')
    }

    // (b) SILK GULCH live, across the REAL planner win-run: both ferries land
    // on the pad (20,16) and perish; the weaver never dives the mine (the
    // loaded-only law contains it by rule); it flaps in the gallery meanwhile;
    // nothing ever burns (the harvest row stays cool by the no-ignition law).
    {
        const { meta, grid } = buildLevel(8)
        const g = sim.makeGame(meta, grid)
        const mineSet = new Set(meta.mine.map(([x, y]) => y * W + x))
        let drops = 0, done = 0, flaps = 0, fires = 0, weaverDived = null, harvestHot = null
        while (!g.end && g.tick < meta.timeTicks) {
            if (g.tick % CFG.moveEvery === 0) { const d = sim.planStep(g); if (d) sim.playerMove(g, d) }
            sim.step(g)
            drops += g.events.filter((e) => e.type === 'ferryDrop' && e.y === 16 && e.x === 20).length
            done += g.events.filter((e) => e.type === 'carryDone').length
            flaps += g.events.filter((e) => e.type === 'drift').length
            fires += g.events.filter((e) => e.type === 'ignite' || e.type === 'spread').length
            for (const f of g.flies) if (f.carry === 0 && mineSet.has(f.y * W + f.x)) weaverDived = weaverDived || `tick ${g.tick} fly ${f.id} at ${f.x},${f.y}`
            for (let x = 8; x <= 10; x++) if (g.grid[18 * W + x] === FIRE) harvestHot = `tick ${g.tick} fire at ${x},18`
        }
        ok(g.win === true, `SILK GULCH was not winnable with the ferry live (have ${g.have}/${meta.need}, end ${g.end})`)
        ok(drops === 2 && done === 2, `the ferried quota was ${drops} pad-drops / ${done} perished (expected 2/2)`)
        ok(!weaverDived, `an unburdened butterfly entered the mine (${weaverDived}) — the loaded-only refusal is dead, the weaver could eat the pad`)
        ok(flaps >= 10, `the weaver flapped only ${flaps}× during the run — the gallery reads as scenery, not a critter`)
        ok(fires === 0 && !harvestHot, `SILK GULCH produced fire (${fires} events ${harvestHot || ''}) — butterflies light nothing; the harvest is cool by law`)
        ok(g.have === meta.need, `the harvest took ${g.have} gems, quota ${meta.need} — supply arithmetic (seam 3 + pocket 1 + ferried 2) leaked`)
    }

    // (c) FERRY-ONLY: silence the transport on the live cave and the quota
    // CANNOT close — the ferried supply stops existing. This is the load-
    // bearing proof (same class as SLIME VAULT's push mutant stranding it).
    {
        CFG.flyCarry = false
        const r = runPlanner(8)
        CFG.flyCarry = true
        ok(!r.g.win && r.g.have < r.meta.need, `with flyCarry silenced the cave still finished ${r.g.have}/${r.meta.need} win=${r.g.win} — the ferry is decoration, not the quota`)
    }

    // (d) determinism + opt-in exclusivity: SILK GULCH replays byte-identical
    // (cargo rides the hash), a dropped move changes it, and NO older cave
    // folds cargo/mine state (no dropCells there).
    {
        const { meta, grid } = buildLevel(8)
        const r = runPlanner(8)
        const a = sim.replay(meta, grid, r.cmds)
        const b = sim.replay(meta, grid, r.cmds)
        ok(sim.stateHash(a) === sim.stateHash(b), 'SILK GULCH replays differ — cargo state is not a pure function')
        ok(a.carryExt === true && a.flyExt === true, 'SILK GULCH must fold BOTH flap and cargo state into the hash')
        ok(sim.stateHash(sim.replay(meta, grid, r.cmds.slice(0, 3).concat(r.cmds.slice(4)))) !== sim.stateHash(a), 'the cave-9 hash ignores a dropped move — determinism could not see a desync')
        for (let i = 0; i < 8; i++) {
            const m = buildLevel(i)
            ok(sim.makeGame(m.meta, m.grid).carryExt === false, `LEVEL ${i} folds cargo state — the ferry opt-in must stay exclusive to SILK GULCH`)
        }
    }

    // (e) readability marks stay truthful (#2374/#2417 law): the shaft tint
    // marks open mine cells; the pad telegraph sits at the tunnel end facing
    // the pocket gem it promises.
    {
        const { meta, grid } = buildLevel(8)
        ok(meta.name === 'SILK GULCH', `ferry marks pinned to the wrong cave (${meta.name})`)
        const mineSet = new Set(meta.mine.map(([x, y]) => y * W + x))
        ok((meta.dust || []).map(([x, y]) => `${x},${y}`).sort().join('|') === '20,13|20,14', 'the shaft tint drifted off the bore column')
        ok((meta.dust || []).every(([x, y]) => grid[y * W + x] === EMPTY && mineSet.has(y * W + x)), 'a shaft-marked cell is not open mine — the delivery hint would sit on rock')
        ok((meta.pads || []).map(([x, y]) => `${x},${y}`).join('|') === '18,16', 'the pad telegraph drifted off the tunnel end')
        ok(grid[16 * W + 18] === EMPTY && grid[16 * W + 19] === DIAMOND, 'the pad telegraph no longer faces the pocket gem — the hint lies')
        ok(grid[16 * W + 20] === EMPTY && grid[17 * W + 20] === STEEL, 'the pad is not a steel-floored cup — ferried gems would fall or convert')
    }
}

// ------------------------------------------------ WALL MOMENTUM (#2468) ----
{
    section('WALL MOMENTUM (#2468) — a fallen wall keeps sliding; opt-in, honest, and load-bearing')
    const mkM = (ops, player) => {
        const g = new Uint8Array(W * H).fill(DIRT)
        for (let x = 0; x < W; x++) { g[x] = STEEL; g[(H - 1) * W + x] = STEEL }
        for (let y = 0; y < H; y++) { g[y * W] = STEEL; g[y * W + W - 1] = STEEL }
        for (const [x, y, t] of ops) g[y * W + x] = t
        return sim.makeGame({ spawn: { x: player[0], y: player[1] }, exit: { x: player[0], y: player[1] }, need: 1, timeTicks: 600, flies: [], momentum: true }, g)
    }
    // the flat-ground law survives: one cell per SHOVE — an armed wall on solid
    // floor does NOT auto-slide (that would rewrite #2411 under everyone's feet).
    {
        const g = mkM([[6, 10, EMPTY], [7, 10, PUSHWALL], [8, 10, EMPTY]], [6, 10])   // floor row 11 is dirt
        sim.playerMove(g, 'ArrowRight')
        const t1 = g.grid[10 * W + 8]
        for (let t = 0; t < 50; t++) sim.step(g)
        ok(t1 === PUSHWALL && g.grid[10 * W + 8] === PUSHWALL && g.grid[10 * W + 9] !== PUSHWALL,
            'a shoved wall slid on flat ground — #2411 one-cell-per-shove is only broken by a FALL')
    }
    // the combo: shoved off a lip, the wall falls, lands, and walks on until
    // steel stops it — then its momentum is dead for good.
    {
        const g = mkM([[6, 10, EMPTY], [7, 10, PUSHWALL], [8, 10, EMPTY], [8, 11, EMPTY], [8, 12, EMPTY],
            [9, 12, EMPTY], [10, 12, EMPTY], [11, 12, STEEL]], [6, 10])
        sim.playerMove(g, 'ArrowRight')                     // shove onto the lip at (8,10)
        const slides = []
        for (let t = 0; t < 40; t++) { sim.step(g); for (const e of g.events) if (e.type === 'slide') slides.push(`${e.x},${e.y}`) }
        ok(g.grid[12 * W + 10] === PUSHWALL && slides.join('|') === '9,12|10,12',
            `the fallen wall did not walk its lane (rest at ${g.grid[12 * W + 10]}, slides ${slides.join('|')})`)
        const before = g.grid[12 * W + 10]
        for (let t = 0; t < 40; t++) sim.step(g)
        ok(g.grid[12 * W + 10] === before && slides.length === 2, 'a blocked slide kept moving — momentum must die at the wall')
    }
    // no drift mid-fall: gravity owns the descent, the lane is entered where it lands
    {
        const g = mkM([[6, 10, EMPTY], [7, 10, PUSHWALL], [8, 10, EMPTY], [8, 11, EMPTY], [8, 12, EMPTY],
            [8, 13, EMPTY], [9, 13, EMPTY], [10, 13, EMPTY], [11, 13, STEEL]], [6, 10])
        sim.playerMove(g, 'ArrowRight')
        for (let t = 0; t < 40; t++) sim.step(g)
        ok(g.grid[13 * W + 10] === PUSHWALL, 'a falling wall drifted sideways mid-air — the slide resumes only on the ground')
    }
    // the slide flattens a player standing in the lane (same cause as a fall)
    {
        const g = mkM([[6, 10, EMPTY], [7, 10, PUSHWALL], [8, 10, EMPTY], [8, 11, EMPTY], [9, 11, EMPTY], [10, 11, EMPTY], [11, 11, STEEL]], [6, 10])
        sim.playerMove(g, 'ArrowRight')
        g.player.x = 9; g.player.y = 11   // step into the lane after the shove
        let cause = null
        for (let t = 0; t < 40; t++) { sim.step(g); if (!g.player.alive) { cause = g.deathCause; break } }
        ok(cause === 'pushwall', `a sliding wall passed through the player (${cause}) — FLATTENED must be real`)
    }
    // the slide douses fire instead of stopping (the shove's give-law, kept)
    {
        const g = mkM([[6, 10, EMPTY], [7, 10, PUSHWALL], [8, 10, EMPTY], [8, 11, EMPTY], [9, 11, FIRE], [10, 11, EMPTY], [11, 11, STEEL]], [6, 10])
        g.burn[11 * W + 9] = 50
        sim.playerMove(g, 'ArrowRight')
        for (let t = 0; t < 40; t++) sim.step(g)
        ok(g.grid[11 * W + 9] !== FIRE && g.grid[11 * W + 10] === PUSHWALL,
            `the slide did not douse the fire it crossed (9,11=${g.grid[11 * W + 9]}, wall at ${g.grid[11 * W + 10] === PUSHWALL ? '10,11' : 'elsewhere'})`)
    }
    // a wall that falls WITHOUT a shove stays put — the combo needs both halves
    {
        const g = mkM([[7, 8, PUSHWALL], [7, 9, EMPTY], [7, 10, EMPTY], [8, 10, EMPTY], [9, 10, EMPTY], [10, 10, STEEL]], [4, 10])
        for (let t = 0; t < 40; t++) sim.step(g)
        ok(g.grid[10 * W + 7] === PUSHWALL, 'an unshoved fallen wall slid anyway — momentum comes from the SHOVE, not the fall')
    }
    // the decoy law: a slide through a gem CRUSHES it — the gem is lost, not gained
    {
        const g = mkM([[6, 10, EMPTY], [7, 10, PUSHWALL], [8, 10, EMPTY], [8, 11, EMPTY], [9, 11, DIAMOND], [10, 11, EMPTY], [11, 11, STEEL]], [6, 10])
        sim.playerMove(g, 'ArrowRight')
        let crushed = null
        for (let t = 0; t < 40; t++) { sim.step(g); for (const e of g.events) if (e.type === 'crush') crushed = e }
        ok(crushed && crushed.kind === DIAMOND && crushed.x === 9 && g.grid[11 * W + 9] !== DIAMOND && g.have === 0,
            'the slide did not lose the gem honest — crushed paydirt is spent, not collected')
    }
    // legacy law byte-kept: SLIME VAULT (no `momentum`) parks its dropped bolt
    {
        const { meta, grid } = buildLevel(4)
        const g = sim.makeGame(meta, grid)
        ok(sim.makeGame(meta, grid).momExt === false, 'SLIME VAULT folds momentum state — the opt-in must stay exclusive')
        g.player.x = 21; g.player.y = 10
        sim.playerMove(g, 'ArrowRight')
        for (let t = 0; t < 60; t++) sim.step(g)
        ok(g.grid[11 * W + 23] === PUSHWALL, 'the legacy vault bolt slid on after landing — old caves keep the park-in-the-pit law')
    }
    // opt-in exclusivity + hash determinism: only SLIDERS LEDGE folds momentum,
    // its replay is byte-identical, and a dropped move desyncs the digest.
    {
        for (let i = 0; i < 9; i++) {
            const m = buildLevel(i)
            ok(sim.makeGame(m.meta, m.grid).momExt === false, `LEVEL ${i} folds momentum state — the #2468 opt-in must stay exclusive to SLIDERS LEDGE`)
        }
        const { meta, grid } = buildLevel(9)
        ok(sim.makeGame(meta, grid).momExt === true, 'SLIDERS LEDGE does not flag momentum state — its hash would under-observe divergence')
        const r = runPlanner(9)
        const a = sim.replay(meta, grid, r.cmds)
        const b = sim.replay(meta, grid, r.cmds)
        ok(sim.stateHash(a) === sim.stateHash(b), 'SLIDERS LEDGE replays differ — momentum is not a pure function')
        ok(sim.stateHash(sim.replay(meta, grid, r.cmds.slice(0, 3).concat(r.cmds.slice(4)))) !== sim.stateHash(a), 'the cave-10 hash ignores a dropped move — determinism could not see a desync')
        ok((meta.bolts || []).length === 1 && meta.bolts[0][2] === 'E' && grid[meta.bolts[0][1] * W + meta.bolts[0][0] + 1] === EMPTY,
            'the SLIDERS LEDGE bolt mark drifted — the arrow would promise a shove that cannot happen')
        ok(grid[12 * W + 23] === DIRT && grid[12 * W + 24] === EMPTY,
            'the corridor mouth law drifted — a parked bolt must seal the only road (that is what makes momentum load-bearing)')
    }
}

// -------------------------------------------------- BOULDER MAN (#9433) ----
{
    section('BOULDER MAN (#9433) — the hunting boulder: wake, chase, contact, gravity, the sealed lair')
    const mkB = (bm, ops = [], player = [5, 10]) => {
        const g = new Uint8Array(W * H).fill(DIRT)
        for (let x = 0; x < W; x++) { g[x] = STEEL; g[(H - 1) * W + x] = STEEL }
        for (let y = 0; y < H; y++) { g[y * W] = STEEL; g[y * W + W - 1] = STEEL }
        for (let x = 1; x < W - 1; x++) g[10 * W + x] = EMPTY   // one open corridor
        for (const [x, y, t] of ops) g[y * W + x] = t
        return sim.makeGame({ spawn: { x: player[0], y: player[1] }, exit: { x: player[0], y: player[1] }, need: 1, timeTicks: 600, flies: [], boulderman: bm }, g)
    }
    const manAt = (g) => { for (let i = 0; i < g.grid.length; i++) if (g.grid[i] === BOULDERMAN) return [i % W, (i - (i % W)) / W]; return null }
    // the seed: the man IS a cell, asleep, out of wake range
    {
        const g = mkB([[12, 10]])
        ok(g.grid[10 * W + 12] === BOULDERMAN && g.bmExt === true, 'the man did not seed — the cave has no hunter to hunt')
        for (let t = 0; t < 8; t++) sim.step(g)
        ok(g.bmAwoke.size === 0 && g.grid[10 * W + 12] === BOULDERMAN, 'a man woke from across the cave — the wake law has no range')
    }
    // wake on proximity, the chase lane closes, contact is death
    {
        const g = mkB([[12, 10]])
        sim.playerMove(g, 'ArrowRight')            // (6,10): Manhattan 6 == CFG.bmWake
        let woke = false, nearest = 12
        for (let t = 0; t < 60 && g.player.alive; t++) {
            sim.step(g)
            for (const e of g.events) if (e.type === 'bmWake') woke = true
            const m = manAt(g); if (m) nearest = Math.min(nearest, m[0])
        }
        ok(woke, 'the man never woke as the digger closed — proximity is not enough')
        ok(nearest === 6, `the man did not walk its chase lane into the digger (nearest x ${nearest}) — one cell per pass, closing`)
        ok(!g.player.alive && g.deathCause === 'boulderman', `the man did not kill on contact (cause ${g.deathCause}) — HUNTED must be real`)
    }
    // never digs: sealed behind dirt the man wakes but stays put — the honest
    // simplification the README names, pinned so it can never quietly become a digger
    {
        const g = mkB([[12, 10]], [[8, 10, DIRT], [9, 10, DIRT], [10, 10, DIRT], [11, 10, DIRT]])
        for (let k = 0; k < 3; k++) sim.playerMove(g, 'ArrowRight')   // dig to (8,10), distance 4
        for (let t = 0; t < 12; t++) sim.step(g)
        ok(g.bmAwoke.size === 1, 'the man did not wake through the dirt wall — wake is Manhattan distance, not line of sight')
        ok(g.grid[10 * W + 12] === BOULDERMAN, 'the man dug through dirt — it walks open ground only')
    }
    // gravity: open the floor under an awake man and it falls like any rock
    {
        const g = mkB([[12, 10]])
        for (let k = 0; k < 3; k++) sim.playerMove(g, 'ArrowRight')   // (8,10), distance 4
        for (let t = 0; t < 4; t++) sim.step(g)
        ok(g.bmAwoke.size === 1, 'the adjacent man did not wake — the wake range drifted')
        g.grid[11 * W + 12] = EMPTY
        for (let t = 0; t < 3; t++) sim.step(g)
        ok(g.grid[11 * W + 12] === BOULDERMAN && g.grid[10 * W + 12] === EMPTY,
            'the man did not fall when the floor gave — gravity must own him like every other rock')
    }
    // the opt-in is exclusive and the hunt is a pure function: only THE CHUTE
    // folds man state, and its replay reproduces the wake-for-wake digest.
    {
        for (let i = 0; i < LEVELS.length; i++) {
            const m = buildLevel(i)
            ok(sim.makeGame(m.meta, m.grid).bmExt === (i === 1),
                `LEVEL ${i} folds man state it does not own — the #9433 opt-in must stay exclusive to THE CHUTE`)
        }
        const { meta, grid } = buildLevel(1)
        const cmds = runPlanner(1).cmds
        const ra = sim.replay(meta, grid, cmds)
        const rb = sim.replay(meta, grid, cmds)
        ok(sim.stateHash(ra) === sim.stateHash(rb), 'THE CHUTE replays differ with the man aboard — the hunt is not a pure function')
        ok(ra.win === true && ra.player.alive, 'the man broke the chute run — the sealed lair must never touch the planned route')
    }
}

// ------------------------------------------------- #9672 volman and milo ----
{
    section('VOLMAN AND MILO (#9672) — the bounce law, pin by pin')

    const mkV = (ops, player, balls) => {
        const g = new Uint8Array(W * H).fill(DIRT)
        for (let x = 0; x < W; x++) { g[x] = STEEL; g[(H - 1) * W + x] = STEEL }
        for (let y = 0; y < H; y++) { g[y * W] = STEEL; g[y * W + W - 1] = STEEL }
        for (const [x, y, t] of ops) g[y * W + x] = t
        const meta = { spawn: { x: player[0], y: player[1] }, exit: { x: player[0], y: player[1] }, need: 1, timeTicks: 600, flies: [], balls }
        return sim.makeGame(meta, g)
    }
    // a 5x5 hall lined in steel inside the dirt: (4..8)^2 EMPTY, the ring
    // (3..9) framed in STEEL. A ball inside it can only ricochet.
    const hall = (g) => {
        for (let y = 3; y <= 9; y++) for (let x = 3; x <= 9; x++) {
            const edge = x === 3 || x === 9 || y === 3 || y === 9
            g.grid[y * W + x] = edge ? STEEL : EMPTY
        }
    }
    const bounces = (g) => g.events.filter((e) => e.type === 'bounce').length

    // the bounce law: a ball in a sealed hall ping-pongs forever, never leaves,
    // never alters its hall, and keeps firing the receipt.
    {
        const g = mkV([], [1, 1], [{ x: 5, y: 5, dx: 1, dy: 1 }])
        hall(g)
        let inside = true, heard = 0
        for (let t = 0; t < 60; t++) {
            sim.step(g)
            heard += bounces(g)
            const b = g.balls[0]
            if (b.x < 4 || b.x > 8 || b.y < 4 || b.y > 8) inside = false
        }
        ok(heard > 0, 'a ball in a steel box never bounced — the bounce law is silent')
        ok(inside, 'a ball left its steel hall — the reflect law is leaking')
        let dirty = 0
        for (let y = 4; y <= 8; y++) for (let x = 4; x <= 8; x++) if (g.grid[y * W + x] !== EMPTY) dirty++
        ok(dirty === 0, 'a ball altered its hall — the balls are ghosts of the terrain, not diggers')
    }
    // the contact law, BOTH directions: a ball stepping onto the digger is a
    // kill, and so is the digger stepping onto a ball. Cause 'volman'.
    {
        const g = mkV([], [7, 7], [{ x: 4, y: 4, dx: 1, dy: 1 }])
        hall(g)
        for (let t = 0; t < 30 && g.player.alive; t++) sim.step(g)
        ok(!g.player.alive && g.deathCause === 'volman',
            `the ball did not kill on contact (cause ${g.deathCause}) — RICOCHETED must be real`)
    }
    {
        const g = mkV([], [5, 6], [{ x: 6, y: 6, dx: 1, dy: 1 }])
        hall(g)
        sim.playerMove(g, 'ArrowRight')
        ok(!g.player.alive && g.deathCause === 'volman',
            'the digger walked into a ball and lived — the contact law is one-way')
    }
    // the ghost law: fire does not slow a Volman and a ball eats no gems — both
    // pass through untouched. The hall is steel-lined so the fire cannot spread
    // into dirt and confuse the pin.
    {
        const g = mkV([], [1, 1], [{ x: 5, y: 5, dx: 1, dy: 1 }])
        hall(g)
        g.grid[6 * W + 6] = FIRE
        g.burn[6 * W + 6] = CFG.burn          // a fire placed by hand needs its fuse armed
        g.grid[8 * W + 8] = DIAMOND
        let crossed = false
        for (let t = 0; t < 30; t++) {
            sim.step(g)
            const b = g.balls[0]
            if (!crossed && b.x === 6 && b.y === 6) {
                crossed = true
                ok(g.grid[6 * W + 6] === FIRE, 'the fire went out under a passing ball — fire must not touch a Volman')
            }
        }
        ok(crossed, 'the ball never crossed the fire cell — the ghost law failed')
        ok(g.grid[8 * W + 8] === DIAMOND, 'a ball ate a gem — Volman must not collect')
    }
    // the recovery law: a reflection that still faces rock slides along the
    // first open axis. This is the door-open edge — a ball wedged against the
    // door's south wall, where a naive reflect law freezes it forever. It must
    // slide THROUGH the open door, not stall.
    {
        const g = mkV([], [1, 1], [{ x: 8, y: 7, dx: 1, dy: 1 }])
        hall(g)
        g.grid[7 * W + 9] = EMPTY              // the door, chipped open
        let throughDoor = false
        for (let t = 0; t < 12; t++) {
            sim.step(g)
            const b = g.balls[0]
            if (b.x === 9 && b.y === 7) throughDoor = true
        }
        ok(throughDoor, 'the wedged ball never slid through the open door — the recovery law is missing (the door-open trap)')
    }
}

// #9672: SLIDERS LEDGE hosts the pair. The vault is sealed by construction,
// the door is the one breach, the planner's route never meets a ball, and the
// opt-in stays exclusive to this cave.
{
    section('SLIDERS LEDGE — THE VAULT (#9672)')
    for (let i = 0; i < LEVELS.length; i++) {
        const m = buildLevel(i)
        ok(sim.makeGame(m.meta, m.grid).ballExt === (i === 9),
            `LEVEL ${i} folds ball state it does not own — the #9672 opt-in must stay exclusive to SLIDERS LEDGE`)
    }
    const { meta, grid } = buildLevel(9)
    ok((meta.balls || []).length === 2, 'SLIDERS LEDGE does not declare the pair — Volman and Milo must both be there')
    ok(grid[12 * W + 15] === DIRT, 'the vault door is gone — the pair is sealed in forever, or loose before the digger arrives')
    let gaps = 0
    for (let x = 7; x <= 15; x++) {
        if (grid[11 * W + x] !== STEEL) gaps++
        if (grid[16 * W + x] !== STEEL) gaps++
    }
    for (let y = 11; y <= 16; y++) {
        if (grid[y * W + 7] !== STEEL) gaps++
        if (grid[y * W + 15] !== STEEL) gaps++
    }
    ok(gaps === 1, `the vault ring has ${gaps} gaps — exactly one (the door) may be open`)
    let dirty = 0
    for (let y = 12; y <= 15; y++) for (let x = 8; x <= 14; x++) if (grid[y * W + x] !== EMPTY) dirty++
    ok(dirty === 0, 'the vault interior is not clear — the pair has no room to ricochet')
    const r = runPlanner(9)
    ok(r.g.win === true && r.g.player.alive, 'the pair broke the SLIDERS LEDGE run — the vault is not contained')
    ok(r.seen.has('bounce'), 'the advertised ricochet never fired in the vault — the pair is scenery')
    const ra = sim.replay(meta, grid, r.cmds)
    const rb = sim.replay(meta, grid, r.cmds)
    ok(sim.stateHash(ra) === sim.stateHash(rb), 'SLIDERS LEDGE replays differ with the pair aboard — the bounce is not a pure function')
}

// -------------------------------------------------------------- mutation gate ----
if (MUT) {
    section('MUTATIONS — each silenced rule MUST turn a real check red')
    for (const name of Object.keys(MUTANTS)) {
        const child = spawnSync(process.execPath, [process.argv[1]], {
            env: { ...process.env, DASH_MUT: name },
            encoding: 'utf8',
        })
        const caught = child.status !== 0
        console.log(`  mut ${name}: ${caught ? 'caught by the audit' : 'SURVIVED (BAD)'}`)
        ok(caught, `mutant '${name}' SURVIVED — a check has quietly stopped touching this rule`)
    }
}

console.log(`\ndashcheck: ${pass}/${pass + fails.length} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
fails.forEach(f => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
