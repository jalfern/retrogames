// OUTPOST — the Node gate. No browser, no dev server.
//
//   npm run outpostcheck              # audit + pins + proven runs + slack
//   npm run outpostcheck -- --mutate  # re-break the load-bearing rules
//
// Sections: Math.random is banned at import · generator audit (every seed:
// the beacon room IS sealed, every bush is actionable, the walker's world is
// one component) · A* optimality == BFS · the deny matrix · the forge (ore
// gate, exact spend, the sharpened dig) · the un-build (a designation taken
// back, #12770) · job-queue
// integrity DURING a live run (claims unique, claims belong to working
// dwarves, resolved jobs leave the queue, a death RETURNS its claim) ·
// the food ledger to the unit every tick · starvation really kills inside
// its budget · the proven runs (attract replays these) with a PER-DEPTH
// dig probe — a stroll win is a failure, not a win · the SLACK RULE (one
// fewer dwarf, one fewer ration, every seed) · determinism · mutants.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'
import { CFG, newRun, newDepth, step, stateHash, astar, W, H, ROCK, FLOOR, STAIRS } from '../src/games/Outpost/sim.js'
import { gen, flood } from '../src/games/Outpost/cave.js'
import { plan, autopilot, rockDist, decide } from '../src/games/Outpost/planner.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const SRC = join(HERE, '../src/games/Outpost')
const MUT = process.argv.includes('--mutate')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)
const idx = (x, y) => y * W + x
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]]

const SIM_SEEDS = [0, 1, 2, 3, 4, 5, 6, 7]
const GEN_SEEDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]

// ------------------------------------------------------------ math banned ----
section('MATH.RANDOM IS A SIM CRIME')
for (const f of ['sim.js', 'cave.js', 'planner.js']) {
    const raw = readFileSync(join(SRC, f), 'utf8')
    const src = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    ok(!/Math\s*\.\s*random/.test(src), `${f} contains Math.random — the depths may never gamble`)
}
{
    const real = Math.random
    Math.random = () => { throw new Error('Math.random called — the cave is SEEDED') }
    let froze = false
    try {
        const gs = newRun(3)
        autopilot(gs, 2000)
        froze = true
    } catch (e) { fails.push(`frozen random hit: ${e.message}`) }
    Math.random = real
    ok(froze, 'a 2000-tick autopilot run survives with Math.random THROWN at the call site')
}

// --------------------------------------------------------- generator audit ----
section('GENERATOR AUDIT — every seed, every depth')
{
    let sealedOk = 0, bushyOk = 0
    for (const seed of GEN_SEEDS) {
        for (let depth = 1; depth <= 3; depth++) {
            const cave = gen(seed, depth)
            const tag = `seed ${seed} d${depth}`
            ok(cave.t[idx(cave.spawn[0], cave.spawn[1])] === FLOOR, `${tag}: spawn is not floor`)
            ok(cave.t[idx(cave.depot[0], cave.depot[1])] === FLOOR, `${tag}: depot buried`)
            ok(cave.t[idx(cave.stairs[0], cave.stairs[1])] === STAIRS, `${tag}: beacon is not STAIRS`)
            // THE SEAL: the beacon is unreachable until you dig. A stroll win
            // is dead code wearing a green test.
            const seen = flood(cave.t, cave.spawn)
            const sealed = !seen.has(idx(cave.stairs[0], cave.stairs[1]))
            ok(sealed, `${tag}: the beacon room is ALREADY WALKABLE — the dig would never run`)
            if (sealed) sealedOk++
            const bushes = []
            for (let i = 0; i < W * H; i++) if (cave.bush[i]) bushes.push(i)
            ok(bushes.length >= 3, `${tag}: only ${bushes.length} bushes — the colony starves by design`)
            // every bush actionable: reachable from spawn on foot
            const bad = bushes.filter((i) => !seen.has(i))
            ok(bad.length === 0, `${tag}: ${bad.length} bushes stand behind sealed rock — an un-actionable job`)
            if (bad.length === 0 && bushes.length >= 3) bushyOk++
            // every ore seam touches the walker's floor
            for (let i = 0; i < W * H; i++) {
                if (!cave.ore[i]) continue
                const x = i % W, y = (i - x) / W
                ok(N4.some(([dx, dy]) => seen.has(idx(x + dx, y + dy))), `${tag}: ore seam at ${x},${y} touches no reachable floor`)
            }
            // determinism: the same seed carves the same cave
            const again = gen(seed, depth)
            ok(Buffer.from(again.t).equals(Buffer.from(cave.t)), `${tag}: the seed carved twice differently`)
        }
    }
    ok(sealedOk === GEN_SEEDS.length * 3, `sealed beacons ${sealedOk}/${GEN_SEEDS.length * 3}`)
    console.log(`  ..    ${sealedOk}/${GEN_SEEDS.length * 3} beacons sealed, ${bushyOk}/${GEN_SEEDS.length * 3} depths stocked`)
}

// ---------------------------------------------------------------- A* truth ----
section("A* — OPTIMAL OR HONESTLY NOTHING (unit cost: length must equal BFS)")
{
    const cave = gen(5, 1)
    const gs = { cave }
    const seen = [...flood(cave.t, cave.spawn)]
    // BFS distance (the optimal answer) on the same graph
    const bfs = (si) => {
        const d = new Map([[si, 0]])
        const q = [si]
        while (q.length) {
            const i = q.shift()
            for (const [dx, dy] of N4) {
                const nx = i % W + dx, ny = ((i - (i % W)) / W) + dy
                if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
                const ni = ny * W + nx
                if (cave.t[ni] === ROCK || d.has(ni)) continue
                d.set(ni, d.get(i) + 1); q.push(ni)
            }
        }
        return d
    }
    let checks = 0
    for (let k = 0; k < 40; k++) {
        const si = seen[(k * 137) % seen.length]
        const ti = seen[(k * 89 + 31) % seen.length]
        const p = astar(gs, [si % W, (si - (si % W)) / W], [ti % W, (ti - (ti % W)) / W])
        const d = bfs(si).get(ti)
        checks++
        ok(p && p.length === d, `A* returned ${p ? p.length : 'null'} where BFS says ${d} — the path is a lie`)
        if (p) {
            // every step adjacent, start and end true
            let px = si % W, py = (si - (si % W)) / W, adj = true
            for (const [x, y] of p) {
                if (Math.abs(x - px) + Math.abs(y - py) !== 1) adj = false
                px = x; py = y
            }
            ok(adj && px === ti % W && py === ((ti - (ti % W)) / W), `A* path takes a diagonal or lands wrong (${checks})`)
        }
    }
    // sealed beacon: A* must say NULL, never a lie of a path
    ok(astar(gs, [cave.spawn[0], cave.spawn[1]], cave.stairs) === null, 'A* found a path through SEALED rock — it lies')
    // and the 0-1 tunnel BFS agrees the shortest dig is >= 1 for a sealed beacon
    const rd = rockDist(gs, cave.stairs)
    ok(rd[idx(cave.spawn[0], cave.spawn[1])] >= 1, 'rockDist says the sealed beacon needs zero digs')
    console.log(`  ..    ${checks} reachable pairs matched BFS exactly; the sealed beacon answered null`)
}

// ----------------------------------------------------------- deny matrix ----
section('THE DENY MATRIX — every wrong click answered by the SIM')
{
    const gs = newRun(0)
    const deny = (tool, x, y) => { step(gs, { tool, designate: [x, y] }); const e = gs.events.find((ev) => ev.type === 'deny'); return e ? e.why : null }
    ok(deny('dig', gs.cave.spawn[0], gs.cave.spawn[1]) === 'NOTROCK', 'digging a floor tile answered nothing')
    // a rock with no open neighbour: deep inside the sealed beacon room wall
    const cave = gs.cave
    const deep = []
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
        if (cave.t[idx(x, y)] === ROCK && !N4.some(([dx, dy]) => cave.t[idx(x + dx, y + dy)] !== ROCK)) deep.push([x, y])
    }
    ok(deep.length > 0 && deny('dig', ...deep[0]) === 'SEALED', 'digging a rock with no open neighbour was accepted')
    const rock = []
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        if (cave.t[idx(x, y)] === ROCK && N4.some(([dx, dy]) => flood(cave.t, cave.spawn).has(idx(x + dx, y + dy)))) rock.push([x, y])
    }
    ok(rock.length > 0, 'this cave has no diggable rock next to open floor — audit is vacuous')
    ok(deny('dig', ...rock[0]) === null, 'the first legal dig was refused')
    // #12770 bullet 3: the second tap TAKES THE DESIGNATION BACK instead of
    // answering DUP — no deny, exactly one job leaves the queue, the rock
    // stays rock (the UN-BUILD section proves both queue states).
    {
        const before = gs.jobs.length
        ok(deny('dig', ...rock[0]) === null, 're-tapping a marked rock was denied instead of cancelled')
        ok(gs.jobs.length === before - 1, 'the re-tap did not clear exactly one dig job')
        ok(gs.events.some((e) => e.type === 'undesignate' && e.kind === 'dig' && e.x === rock[0][0] && e.y === rock[0][1]), 'the cancel pushed no undesignate event')
        ok(gs.cave.t[idx(rock[0][0], rock[0][1])] === ROCK, 'the cancelled dig still cut the rock')
    }
    ok(deny('farm', ...rock[0]) === 'NOTGROUND', 'a farm was accepted on stone')
    ok(deny('farm', gs.cave.depot[0], gs.cave.depot[1]) === 'DEPOT', 'a farm was accepted on the depot')
    ok(deny('rally', gs.cave.spawn[0], gs.cave.spawn[1]) === 'NOTSTAIRS', 'rally accepted a floor tile')
    ok(deny('warp', 3, 3) === 'TOOL', 'an unknown tool was accepted')
    ok(deny('dig', -1, 5) === 'OFFMAP', 'the map accepted a designation outside itself')
    // a refusal the player cannot SEE is still silence: every deny event must
    // carry the position (and its reason) so the shell can flash the tile red
    {
        const gs2 = newRun(0)
        step(gs2, { tool: 'dig', designate: [gs2.cave.spawn[0], gs2.cave.spawn[1]] })
        const e = gs2.events.find((ev) => ev.type === 'deny')
        ok(!!e && e.why === 'NOTROCK' && e.x === gs2.cave.spawn[0] && e.y === gs2.cave.spawn[1],
            'a deny event arrived without a reason+position — the UI has nothing to flash')
    }
    step(gs, { tool: 'farm', designate: [gs.cave.spawn[0] + 1, gs.cave.spawn[1]] })
    ok(!gs.events.find((e) => e.type === 'deny' && e.why === 'TOOL'), 'a legal farm tool was rejected')
}

// ------------------------------------------------------------------ forge ----
// The dig-span helper lives above the section so the mutant probes below can
// share it: identical cave, identical designation, one anvil apart. The
// optional module parameter lets the structural dig-dwell mutant run the
// SAME probe against an edited copy of the sim.
const forgeDigSpan = (withAnvil, mod) => {
    const M = mod || { newRun, step }
    const gs4 = M.newRun(0)
    const open = flood(gs4.cave.t, gs4.cave.spawn)
    let rock = null
    for (let y = 1; y < H - 1 && !rock; y++) for (let x = 1; x < W - 1; x++) {
        if (gs4.cave.t[idx(x, y)] === ROCK && N4.some(([dx, dy]) => open.has(idx(x + dx, y + dy)))) { rock = [x, y]; break }
    }
    if (!rock) return -1
    if (withAnvil) { gs4.forge[idx(gs4.cave.spawn[0], gs4.cave.spawn[1])] = 1; gs4.forgeN = 1 }
    M.step(gs4, { tool: 'dig', designate: rock })
    let workStart = -1, dugAt = -1
    for (let t = 0; t < 800 && dugAt < 0; t++) {
        M.step(gs4, {})
        if (workStart < 0 && gs4.dwarves.some((d) => d.alive && d.act === 'work' && d.workKind === 'dig')) workStart = t
        if (gs4.cave.t[idx(rock[0], rock[1])] === FLOOR) dugAt = t
    }
    return dugAt - workStart
}

section('THE FORGE — ore buys an anvil, and the anvil sharpens the pick (#12786)')
{
    // 1. validity: an anvil stands on dug ground only — floor, clear of
    //    bush/crop/anvil, never the depot, never the beacon stairs.
    const gs = newRun(0)
    const deny = (tool, x, y) => { step(gs, { tool, designate: [x, y] }); const e = gs.events.find((ev) => ev.type === 'deny'); return e ? e.why : null }
    const [sx, sy] = gs.cave.spawn
    ok(deny('forge', sx, sy) === null, 'a forge on dug floor was refused')
    // #12770 bullet 3: the re-tap cancels instead of answering DUP (the ore
    // gate keeps this job pending; the UN-BUILD section proves both states).
    {
        const before = gs.jobs.length
        ok(deny('forge', sx, sy) === null, 're-tapping a marked ground was denied instead of cancelled')
        ok(gs.jobs.length === before - 1, 'the re-tap did not clear exactly one forge job')
    }
    ok(deny('forge', gs.cave.depot[0], gs.cave.depot[1]) === 'DEPOT', 'an anvil was accepted on the depot')
    ok(deny('forge', gs.cave.stairs[0], gs.cave.stairs[1]) === 'NOTGROUND', 'an anvil was accepted on the beacon stairs')
    let rockCell = null
    for (let y = 1; y < H - 1 && !rockCell; y++) for (let x = 1; x < W - 1; x++) {
        if (gs.cave.t[idx(x, y)] === ROCK && N4.some(([dx, dy]) => gs.cave.t[idx(x + dx, y + dy)] !== ROCK)) { rockCell = [x, y]; break }
    }
    ok(!!rockCell && deny('forge', ...rockCell) === 'NOTGROUND', 'an anvil was accepted on stone')

    // 2. the gate and the exact spend: with an empty depot the job WAITS
    //    unclaimed (no wasted trips); with ore in the depot a dwarf raises
    //    the anvil and the ledger takes the cost to the unit.
    const gs2 = newRun(0)
    const f = [gs2.cave.spawn[0] + 1, gs2.cave.spawn[1]]
    const fi = idx(f[0], f[1])
    gs2.cave.t[fi] = FLOOR          // force a workable plot beside the spawn
    gs2.cave.bush[fi] = 0
    step(gs2, { tool: 'forge', designate: f })
    ok(!gs2.events.some((e) => e.type === 'deny'), 'seed 0: a legal forge designation was denied')
    for (let t = 0; t < 200; t++) step(gs2, {})
    const jf = gs2.jobs.find((j) => j.kind === 'forge')
    ok(!!jf && jf.claim === null, 'a forge job was claimed with an empty depot — the ore gate leaked')
    ok(gs2.spent === 0 && gs2.forgeN === 0 && gs2.ore === 0, 'ore moved with no depot ore')
    gs2.ore = 8; gs2.minedOre = 8   // a seam is hauled in: the ledger stays honest
    let forgedAt = -1, sawEvent = false
    for (let t = 0; t < 400 && forgedAt < 0; t++) {
        step(gs2, {})
        if (gs2.events.some((e) => e.type === 'forge')) sawEvent = true
        if (gs2.forgeN === 1) forgedAt = t
    }
    ok(forgedAt >= 0, 'the anvil never rose in 400 ticks with ore in the depot')
    ok(sawEvent, 'the anvil rose without a forge event — the shell has nothing to celebrate')
    ok(gs2.ore === 8 - CFG.FORGE_COST, `ore after the build: ${gs2.ore}, want ${8 - CFG.FORGE_COST}`)
    ok(gs2.spent === CFG.FORGE_COST, `the spent ledger took ${gs2.spent}, want ${CFG.FORGE_COST}`)
    const carried = gs2.dwarves.reduce((n, d) => n + (d.alive ? d.carryOre : 0), 0)
    ok(gs2.minedOre === gs2.ore + carried + gs2.spent, 'the ore ledger broke at the anvil: mined != ore + carried + spent')
    ok(!gs2.jobs.some((j) => j.kind === 'forge'), 'the resolved forge job stayed in the queue — release leaked')

    // 3. the anvil holds its ground: no second anvil, no crop beneath it.
    const deny2 = (tool, x, y) => { step(gs2, { tool, designate: [x, y] }); const e = gs2.events.find((ev) => ev.type === 'deny'); return e ? e.why : null }
    ok(deny2('forge', f[0], f[1]) === 'BUILT', 'a second anvil was accepted on the same ground')
    ok(deny2('farm', f[0], f[1]) === 'NOTGROUND', 'a farm was accepted on an anvil')

    // 4. the anvil belongs to its depth: the descent rebuilds the world —
    //    but the spent ledger is a lifetime counter, not a room.
    newDepth(gs2, 2)
    ok(gs2.forgeN === 0 && gs2.forge.every((v) => v === 0), 'the anvil survived the descent — structures reset per depth')
    ok(gs2.spent === CFG.FORGE_COST, 'the lifetime spent counter reset with the depth — it is a ledger, not a room')

    // 5. the same-tick race: the claim passed the gate, a rival haul drains
    //    the depot mid-walk — the hammer falls on nothing: a SEEN refusal,
    //    the claim returns, the designation WAITS for ore that may yet come.
    const gs3 = newRun(1)
    const f3 = [gs3.cave.spawn[0] + 1, gs3.cave.spawn[1]]
    const fi3 = idx(f3[0], f3[1])
    gs3.cave.t[fi3] = FLOOR; gs3.cave.bush[fi3] = 0
    step(gs3, { tool: 'forge', designate: f3 })
    gs3.ore = CFG.FORGE_COST; gs3.minedOre = CFG.FORGE_COST
    let claimed = false
    for (let t = 0; t < 300 && !claimed; t++) { step(gs3, {}); claimed = gs3.jobs.some((j) => j.kind === 'forge' && j.claim !== null) }
    ok(claimed, 'the forge job was never claimed with ore in the depot — the gate blocks even the rich')
    gs3.ore = 0; gs3.minedOre = 0    // the rival haul: drained between claim and resolve
    let sawNoore = false
    for (let t = 0; t < 300 && !sawNoore; t++) { step(gs3, {}); sawNoore = gs3.events.some((e) => e.type === 'deny' && e.why === 'NOORE') }
    ok(sawNoore, 'the same-tick drain was silent — the hammer fell on nothing with no SEEN refusal')
    const j3 = gs3.jobs.find((j) => j.kind === 'forge')
    ok(!!j3 && j3.claim === null, 'the refused designation did not return to the queue')
    ok(gs3.forgeN === 0 && gs3.spent === 0, 'ore moved on a refused forge')

    // 6. the bite: the same tunnel, one anvil apart — the dig resolves in
    //    DIG_FORGED ticks with the anvil standing, DIG without. The queue
    //    rhythm IS the feedback; the proof is the exact span.
    const plain = forgeDigSpan(false), shod = forgeDigSpan(true)
    ok(plain === CFG.DIG, `the unshod dig took ${plain} ticks, want ${CFG.DIG}`)
    ok(shod === CFG.DIG_FORGED, `the shod dig took ${shod} ticks, want ${CFG.DIG_FORGED}`)
}

// -------------------------------------------------------------- un-build ----
// #12770 bullet 3: the foreman takes a designation back — the 1994
// original's build-and-un-build. Pending AND claimed; rally toggles; the
// autopilot never rides the cancel branch, so the proven runs stay the runs.
section('THE UN-BUILD — a designation can be taken back (#12770 bullet 3)')
{
    const gs = newRun(0)
    // 1. the PENDING branch: the ore-gated forge waits unclaimed, so the
    //    cancel runs on a job no dwarf holds — deterministically.
    const f = [gs.cave.spawn[0] + 1, gs.cave.spawn[1]]
    const fi = idx(f[0], f[1])
    gs.cave.t[fi] = FLOOR
    gs.cave.bush[fi] = 0
    step(gs, { tool: 'forge', designate: f })
    const jf = gs.jobs.find((j) => j.kind === 'forge')
    ok(!!jf && jf.claim === null, 'the forge job was not pending — the pending-cancel proof is vacuous')
    step(gs, { tool: 'forge', designate: f })
    ok(!gs.jobs.some((j) => j.id === jf.id), 'the re-tap did not remove the pending forge job')
    ok(gs.events.some((e) => e.type === 'undesignate' && e.kind === 'forge' && e.x === f[0] && e.y === f[1]), 'the pending cancel pushed no undesignate event')
    ok(!gs.events.some((e) => e.type === 'deny'), 'the cancel answered a deny instead of succeeding')

    // 2. the CLAIMED branch: step until a digger holds the job, cancel —
    //    the claimant is freed (idle, unbound), the rock stays rock.
    const open = flood(gs.cave.t, gs.cave.spawn)
    let rock = null
    for (let y = 1; y < H - 1 && !rock; y++) for (let x = 1; x < W - 1; x++) {
        if (gs.cave.t[idx(x, y)] === ROCK && N4.some(([dx, dy]) => open.has(idx(x + dx, y + dy)))) { rock = [x, y]; break }
    }
    ok(!!rock, 'no diggable rock — the claimed-cancel proof is vacuous')
    step(gs, { tool: 'dig', designate: rock })
    let jd = null
    for (let t = 0; t < 300 && !jd; t++) {
        step(gs, {})
        jd = gs.jobs.find((j) => j.kind === 'dig' && j.x === rock[0] && j.y === rock[1] && j.claim !== null) || null
    }
    ok(!!jd, 'the dig job was never claimed in 300 ticks — the claimed-cancel proof is vacuous')
    const claimId = jd.claim
    step(gs, { tool: 'dig', designate: rock })
    ok(!gs.jobs.some((j) => j.id === jd.id), 'the re-tap did not remove the claimed dig job')
    const dw = gs.dwarves.find((d) => d.id === claimId)
    ok(!!dw && dw.jobId === null && dw.act === 'idle' && dw.workKind === null && dw.path === null,
        'the cancel left the claimant bound to a gone job — still walking or working on it')
    ok(gs.cave.t[idx(rock[0], rock[1])] === ROCK, 'the cancelled dig still cut the rock')
    ok(gs.dug === 0, 'the cancelled dig still counted as dug')
    ok(gs.events.some((e) => e.type === 'undesignate' && e.kind === 'dig'), 'the claimed cancel pushed no undesignate event')

    // 3. the freed claimant is whole again: whatever it takes next tick is
    //    a claim that IS in the queue — never the job that was cancelled.
    step(gs, {})
    const dw3 = gs.dwarves.find((d) => d.id === claimId)
    ok(dw3.jobId === null || gs.jobs.some((j) => j.id === dw3.jobId),
        'the freed dwarf holds a claim that is not in the queue — the contract broke')

    // 4. RALLY toggles: post, call off, post again. The sealed beacon keeps
    //    the descent check out of the way — this is the state flag alone.
    const [bx, by] = gs.cave.stairs
    step(gs, { tool: 'rally', designate: [bx, by] })
    ok(gs.rally === true, 'the rally post failed')
    step(gs, { tool: 'rally', designate: [bx, by] })
    ok(gs.rally === false, 'the re-tap did not call the rally off')
    ok(gs.events.some((e) => e.type === 'unrally'), 'the rally cancel pushed no unrally event')
    step(gs, { tool: 'rally', designate: [bx, by] })
    ok(gs.rally === true, 'the rally could not be re-posted after a cancel')
    step(gs, { tool: 'rally', designate: [bx, by] })   // called off again: leave the world clean

    // 5. the cancel is SAME-TOOL: a dig tap on farm-marked ground answers
    //    NOTROCK and the farm mark survives.
    step(gs, { tool: 'farm', designate: f })
    const farmJob = gs.jobs.find((j) => j.kind === 'farm' && j.x === f[0] && j.y === f[1])
    ok(!!farmJob, 'the farm designation on cleared ground did not post')
    step(gs, { tool: 'dig', designate: f })
    ok(gs.jobs.some((j) => j.id === farmJob.id), 'a dig tap cancelled a FARM mark — the undo must be same-tool')
    ok(!!gs.events.find((e) => e.type === 'deny' && e.why === 'NOTROCK'), 'the dig tap on farmed ground answered no NOTROCK')

    // 6. world-posted pick jobs are the colony's foraging, not the foreman's
    //    orders: the pick tool is not in the player's vocabulary — a stray
    //    tool='pick' input still answers TOOL and the job survives. Force a
    //    ripe plot on the cleared tile so the pick job exists by construction.
    gs.farm[fi] = 1; gs.farmAge[fi] = CFG.FARM_GROW
    step(gs, {})
    const pickJob = gs.jobs.find((j) => j.kind === 'pick' && j.x === f[0] && j.y === f[1])
    ok(!!pickJob, 'the forced ripe plot posted no pick job — the pick-stays proof is vacuous')
    step(gs, { tool: 'pick', designate: f })
    ok(gs.jobs.some((j) => j.id === pickJob.id), 'a stray pick input cancelled a world-posted pick job')
    ok(!!gs.events.find((e) => e.type === 'deny' && e.why === 'TOOL'), 'the stray pick input answered no TOOL')

    // 7. the autopilot never rides the cancel branch: no two consecutive
    //    inputs designate the same tile with the same tool, so the proven
    //    runs and the attract replay stay byte-identical with this change.
    const run = plan(0)
    ok(run.ok, `the proven run no longer wins after the un-build change: ${run.receipts.why}`)
    let reTap = 0
    for (let k = 1; k < run.script.length; k++) {
        const a = run.script[k - 1], b = run.script[k]
        if (a.tool && b.tool && a.tool === b.tool && a.designate && b.designate
            && a.designate[0] === b.designate[0] && a.designate[1] === b.designate[1]) reTap++
    }
    ok(reTap === 0, `the autopilot re-designated a marked tile ${reTap} times — the proven run now rides the cancel branch`)
}

// ------------------------------------------------ job integrity (LIVE run) ----
section('JOB QUEUE INTEGRITY DURING A PROVEN RUN')
{
    const r = plan(2)
    ok(r.ok, `the integrity fixture seed did not win: ${r.receipts.why}`)
    const gs = newRun(2)
    let ticks = 0, seenClaim = 0
    let broken = null
    for (const inp of r.script) {
        step(gs, inp)
        ticks++
        const ids = new Set(gs.jobs.map((j) => j.id))
        if (ids.size !== gs.jobs.length) { broken = `duplicate job id at tick ${ticks}`; break }
        const where = new Map()
        for (const j of gs.jobs) {
            const key = `${j.kind}@${j.x},${j.y}`
            if (where.has(key)) { broken = `two live jobs ${key} (tick ${ticks})`; break }
            where.set(key, j.id)
            if (j.kind === 'dig' && j.claim === null && gs.cave.t[idx(j.x, j.y)] !== ROCK) { broken = `an unclaimed dig job points at a FLOOR cell (tick ${ticks})`; break }
            if (j.claim !== null) {
                seenClaim++
                const d = gs.dwarves.find((dd) => dd.id === j.claim)
                if (!d || !d.alive) broken = `job ${j.id} is claimed by a dwarf who is gone (tick ${ticks})`
                else if (d.jobId !== j.id) broken = `dwarf ${d.id} claims job ${j.id} but is on ${d.jobId} (tick ${ticks})`
                else if (d.act === 'idle') broken = `dwarf ${d.id} claims job ${j.id} while idle (tick ${ticks})`
                if (broken) break
            }
        }
        if (broken) break
    }
    ok(!broken, broken || 'integrity scan ended silently')
    ok(seenClaim > 30, `only ${seenClaim} claim-states observed — the scan never touched a working queue`)
    console.log(`  ..    ${ticks} ticks scanned live, ${seenClaim} claims all one-to-one`)
}

// ------------------------------------------------------------ food ledger ----
section('THE FOOD LEDGER BALANCES TO EVERY UNIT, EVERY TICK')
{
    for (const seed of [0, 1]) {
        const gs = newRun(seed, { dwarfCut: 1, foodCut: 1 })
        let breaks = 0
        for (let t = 0; t < 1400; t++) {
            step(gs, {})
            const carry = gs.dwarves.reduce((n, d) => n + (d.alive ? d.carryFood : 0), 0)
            if (gs.food + carry + gs.eaten + gs.rotten !== gs.food0 + gs.harvested) breaks++
            const cOre = gs.dwarves.reduce((n, d) => n + (d.alive ? d.carryOre : 0), 0)
            if (gs.minedOre !== gs.ore + cOre + gs.spent) breaks++
        }
        ok(breaks === 0, `seed ${seed}: the ledger broke on ${breaks} of 1400 ticks`)
    }
}

// ------------------------------------------------------- farms actually ripe ----
section('FARMS ACTUALLY RIPE — a planted plot pays out in live ticks (#10510)')
{
    // The wrap that killed this: farmAge was a Uint8Array, FARM_GROW is 520,
    // so the counter wrapped at 255 and farm===2 was unreachable in live play.
    // This grades the REAL path (designate -> dwarf works -> age -> ripen) and
    // the exact ripening lag: the plant zeroes the age inside dwarfTick, the
    // farm loop increments in the same step, so the plot ripens FARM_GROW-1
    // ticks after planting. A Uint8Array regression never ripens at all.
    for (const seed of [0, 1]) {
        const gs = newRun(seed)
        const f = [gs.cave.spawn[0] + 1, gs.cave.spawn[1]]
        const fi = idx(f[0], f[1])
        gs.cave.t[fi] = FLOOR
        gs.cave.bush[fi] = 0
        step(gs, { tool: 'farm', designate: f })
        ok(!gs.events.some((e) => e.type === 'deny'), `seed ${seed}: a legal farm designation was denied`)
        let plantedAt = -1
        let ripenedAt = -1
        for (let t = 0; t < CFG.FARM_GROW + 400; t++) {
            step(gs, {})
            if (plantedAt < 0 && gs.farm[fi] === 1) plantedAt = t
            if (gs.farm[fi] === 2) { ripenedAt = t; break }
        }
        ok(plantedAt >= 0, `seed ${seed}: the plot was never planted in ${CFG.FARM_GROW + 400} live ticks`)
        ok(ripenedAt >= 0, `seed ${seed}: the plot NEVER ripened — farmAge wrapped below FARM_GROW=${CFG.FARM_GROW} (#10510)`)
        if (plantedAt >= 0 && ripenedAt >= 0) {
            ok(ripenedAt - plantedAt === CFG.FARM_GROW - 1,
                `seed ${seed}: ripened ${ripenedAt - plantedAt} ticks after planting, want exactly ${CFG.FARM_GROW - 1}`)
        }
    }
}

// --------------------------------------------------------- rally is absolute ----
section('RALLY IS ABSOLUTE — ripe crops never steal a dwarf off the stairs (#10510)')
{
    // The descend rule wants EVERY living dwarf ON the stairs. Once farms
    // actually ripened (#10510), their pick jobs (priority 2) pulled dwarves
    // standing on the stairs off to harvest and the rally never resolved —
    // the proven runs timed out with a full larder. Fixture: carve a
    // corridor so the stairs are reachable, ripen one plot by the spawn,
    // then rally with the pick job still on the board.
    const gs = newRun(0)
    const [sx, sy] = gs.cave.stairs
    let [cx, cy] = gs.cave.spawn
    // Carve an L-corridor spawn -> stairs, painting ROCK only: the STAIRS
    // tile itself must stay STAIRS or the rally designation gets NOTSTAIRS.
    while (cx !== sx) { cx += Math.sign(sx - cx); const i = idx(cx, cy); if (gs.cave.t[i] === ROCK) gs.cave.t[i] = FLOOR }
    while (cy !== sy) { cy += Math.sign(sy - cy); const i = idx(cx, cy); if (gs.cave.t[i] === ROCK) gs.cave.t[i] = FLOOR }
    const f = [gs.cave.spawn[0] + 1, gs.cave.spawn[1]]
    const fi = idx(f[0], f[1])
    gs.cave.t[fi] = FLOOR
    gs.cave.bush[fi] = 0
    step(gs, { tool: 'farm', designate: f })
    for (let t = 0; t < CFG.FARM_GROW + 200 && gs.farm[fi] !== 2; t++) step(gs, {})
    ok(gs.farm[fi] === 2, 'the fixture plot never ripened — the rally fixture grades nothing')
    gs.food = 40   // the larder is not the subject: hunger is time-based and 4 dwarves x 3 hunger cycles want ~15 meals
    step(gs, { tool: 'rally', designate: gs.cave.stairs })
    ok(gs.rally, 'the rally designation was denied')
    let descended = false
    for (let t = 0; t < 4000 && !descended; t++) {
        step(gs, {})
        descended = gs.events.some((e) => e.type === 'descend')
    }
    ok(descended, 'the rally never resolved with a ripe plot on the board — pick jobs steal dwarves off the stairs (#10510)')
}

// ------------------------------------------------------ hunger and vacancy ----
section('HUNGER KILLS INSIDE ITS BUDGET — AND THE DEAD RETURN THEIR CLAIM')
{
    const gs = newRun(0)
    // a farm FAR from spawn: bushes are harvested in the first few hundred
    // ticks, so the walking-claim fixture must create its own long errand
    const seen0 = flood(gs.cave.t, gs.cave.spawn)
    let far = null
    for (const i of seen0) {
        const x = i % W, y = (i - (i % W)) / W
        const d = Math.abs(x - gs.cave.spawn[0]) + Math.abs(y - gs.cave.spawn[1])
        if (d >= 6 && gs.cave.t[i] === FLOOR && !gs.cave.bush[i]) { far = [x, y]; break }
    }
    ok(!!far, 'this cave has no reachable floor 6+ steps from spawn — walking fixture vacuous')
    let walker = null
    for (let t = 0; t < 900 && !walker; t++) {
        if (far && t % 30 === 0) step(gs, { tool: 'farm', designate: far })
        else step(gs, {})
        walker = gs.dwarves.find((d) => d.alive && d.act === 'walk' && d.jobId !== null && d.path && d.path.length > 2) || null
    }
    ok(!!walker, 'no dwarf ever walked a claimed job in 900 ticks — the queue is theatre')
    if (walker) {
        const jobId = walker.jobId
        const job = gs.jobs.find((j) => j.id === jobId)
        ok(job && job.claim === walker.id, 'the walking dwarf does not own its claim')
        // starve them dead: the claim must re-enter the queue, not rot with the body
        gs.food = 0
        for (const d of gs.dwarves) if (d.alive && d.id !== walker.id) d.hunger = 0
        walker.hunger = CFG.HUNGER_MAX + 1
        walker.starve = CFG.STARVE_MAX
        let died = -1
        for (let t = 1; t <= CFG.STARVE_MAX + 3; t++) {
            step(gs, {})
            if (!walker.alive) { died = t; break }
        }
        ok(died > 0 && died <= CFG.STARVE_MAX + 2, `the starving dwarf survived ${CFG.STARVE_MAX + 2}+ ticks past full hunger`)
        const back = gs.jobs.find((j) => j.id === jobId)
        ok(back && back.claim === null, 'the dead dwarf took its claim into the ground — the job is stranded')
        // and someone else finishes the job: the dig resolves
        const target = job && job.kind === 'dig' ? [job.x, job.y] : null
        let dugIt = false
        for (let t = 0; t < 4000 && !dugIt; t++) {
            step(gs, {})
            if (target && gs.cave.t[idx(target[0], target[1])] === FLOOR) dugIt = true
        }
        if (target) ok(dugIt, `nobody re-claimed and dug the returned job at ${target}`)
        else pass++
    }
}

// -------------------------------------------------------- doing nothing ----
section('DOING NOTHING LOSES (an unfed colony is a dead colony)')
{
    const gs = newRun(1)
    let t = 0
    while (!gs.end && t < 60 * 60 * 30) { step(gs, {}); t++ }
    ok(gs.end === 'lose', `an idle colony ended ${gs.end} — hunger must collect`)
    ok(gs.dwarves.every((d) => !d.alive), 'an idle colony lost while dwarves still walked — the lose rule is wrong')
}

// ------------------------------------------------------------ proven runs ----
section('THE PROVEN RUNS (attract replays these; every depth must DIG)')
{
    for (const seed of SIM_SEEDS) {
        const r = plan(seed)
        const x = r.receipts
        ok(r.ok, `seed ${seed} did NOT win: ${x.why} at d${x.depth}`)
        ok(x.alive === CFG.DWARVES, `seed ${seed} won with ${x.alive} of ${CFG.DWARVES} dwarves — the demo shows casualties`)
        // PER-DEPTH dig probe: replay and require dug>0 in EVERY depth. A
        // win with dug==0 means the beacon was never sealed — dead code.
        const gs = newRun(seed)
        const dugByDepth = {}
        let i = 0
        while (!gs.end && i < r.script.length) {
            step(gs, r.script[i++])
            dugByDepth[gs.depth] = (dugByDepth[gs.depth] || 0) + gs.events.filter((e) => e.type === 'dig').length
            const carry = gs.dwarves.reduce((n, d) => n + (d.alive ? d.carryFood : 0), 0)
            if (gs.food + carry + gs.eaten + gs.rotten !== gs.food0 + gs.harvested) ok(false, `seed ${seed}: ledger break at tick ${gs.tick}`)
        }
        const depths = [1, 2, 3]
        for (const d of depths) ok((dugByDepth[d] || 0) > 0, `seed ${seed} depth ${d}: ZERO digs — a stroll win, the tunnel was dead code`)
        const evs = []
        const gs2 = newRun(seed)
        i = 0
        while (!gs2.end && i < r.script.length) { step(gs2, r.script[i++]); for (const e of gs2.events) if (['rally', 'descend', 'win'].includes(e.type)) evs.push(e.type) }
        // three depths: rally+descend on each of the first two, and the
        // THIRD rally's descend is the win itself
        ok(evs.filter((e) => e === 'descend').length === 3 && evs[evs.length - 1] === 'win' && evs.filter((e) => e === 'rally').length === 3,
            `seed ${seed} ended without three rally->descend chains and a win: ${evs.join('>')}`)
        console.log(`  ..    seed ${seed} WIN d3 alive ${x.alive} dug ${x.dug} eaten ${x.eaten} ticks ${(x.ticks / 60) | 0}s`)
    }
}

// -------------------------------------------------------- body blocking ----
section('BODY BLOCKING (#12770 bullet 5) — corridors queue, rooms gather')
{
    // Replay every proven run and watch the crowd. Rooms — the beacon, the
    // depot, the entrance (spawn) — are where the colony gathers, so they
    // never block and are not sampled; the law applies to corridors and work
    // sites: an open tile never holds three dwarves at once (the push-through
    // valve allows a transient pair, never a mass), and open-ground sharing
    // stays rare. With the valve defused (BLOCK_PASS=1) sharing runs ~20% of
    // ticks — this section is what turns that red.
    let pairTicks = 0, totalTicks = 0, worst = 0, crowded = 0
    for (const seed of SIM_SEEDS) {
        const r = plan(seed)
        const gs = newRun(seed)
        let i = 0
        while (!gs.end && i < r.script.length) {
            step(gs, r.script[i++])
            totalTicks++
            const spawnI = gs.cave.spawn[1] * W + gs.cave.spawn[0]
            const depotI = gs.cave.depot[1] * W + gs.cave.depot[0]
            const seen = new Map()
            for (const d of gs.dwarves) {
                if (!d.alive) continue
                const ti = d.y * W + d.x
                if (gs.cave.t[ti] === STAIRS || ti === depotI || ti === spawnI) continue
                seen.set(ti, (seen.get(ti) || 0) + 1)
            }
            for (const n of seen.values()) {
                if (n > worst) worst = n
                if (n >= 2) { pairTicks += n - 1; crowded++ }
            }
        }
    }
    ok(worst <= 2, `three dwarves stood on one open tile — body blocking leaked (worst ${worst})`)
    ok(pairTicks * 20 < totalTicks, `open-ground sharing ran ${pairTicks}/${totalTicks} tick-pairs (>=5%) — the crowd mass is back`)
    console.log(`  ..    pair-ticks ${pairTicks}/${totalTicks} (${(100 * pairTicks / totalTicks).toFixed(2)}%), worst-per-tile ${worst}, crowded tile-ticks ${crowded}`)
}

// ------------------------------------------------------------ slack rule ----
section('SLACK RULE — one fewer dwarf AND one fewer ration, every seed')
{
    for (const seed of SIM_SEEDS) {
        const r = plan(seed, { dwarfCut: 1, foodCut: 1 })
        const x = r.receipts
        ok(r.ok, `seed ${seed} is NOT winnable with one fewer dwarf (${CFG.DWARVES - 1}) and one fewer ration (${CFG.FOOD0 - 1}) — zero slack is a build failure`)
        ok(x.alive <= CFG.DWARVES - 1, `seed ${seed} slack run had ${x.alive} dwarves — it cheated the roster`)
        ok(x.food0 === CFG.FOOD0 - 1, `seed ${seed} slack run started on ${x.food0} rations — it cheated the larder`)
        console.log(`  ..    seed ${seed} slack @D${CFG.DWARVES - 1}/F${CFG.FOOD0 - 1}: ${r.ok ? 'WINS' : 'LOSES'} d${x.depth} alive ${x.alive} dug ${x.dug}`)
    }
    // and a colony with NO rations must feel it immediately
    const gs = newRun(0, { foodCut: CFG.FOOD0 })
    ok(gs.food === 0, 'foodCut did not reach the depot')
    let hungry = false
    for (let t = 0; t < CFG.HUNGER_TICK * CFG.HUNGER_MAX + 20 && !hungry; t++) { step(gs, {}); hungry = gs.dwarves.some((d) => d.hunger >= CFG.HUNGER_MAX) }
    ok(hungry, 'the colony never felt the empty larder — hunger is theatre')
}

// ------------------------------------------------------------ determinism ----
section('DETERMINISM')
{
    const a = plan(3), b = plan(3)
    ok(JSON.stringify(a.receipts) === JSON.stringify(b.receipts), 'two autopilots of seed 3 ended differently')
    ok(a.script.length === b.script.length && a.script.every((inp, i) => JSON.stringify(inp) === JSON.stringify(b.script[i])), 'two autopilots of seed 3 issued different commands')
    const g1 = newRun(2), g2 = newRun(2)
    for (let t = 0; t < 300; t++) { step(g1, {}); step(g2, {}) }
    ok(stateHash(g1) === stateHash(g2), 'two fresh identical worlds hash differently')
    g2.dwarves[0].hunger += 1
    ok(stateHash(g1) !== stateHash(g2), 'stateHash ignores a hunger change')
    const g3 = newRun(2)
    step(g3, { tool: 'dig', designate: [g3.cave.spawn[0] + 1, g3.cave.spawn[1]] })
    const g4 = newRun(2)
    step(g4, { tool: 'farm', designate: [g4.cave.spawn[0] + 1, g4.cave.spawn[1]] })
    ok(stateHash(g3) !== stateHash(g4), 'stateHash ignores the job queue')
}

// ---------------------------------------------------------------- mutants ----
if (MUT) {
    section('MUTATIONS — each MUST turn an honest check red')

    const tryMut = (name, apply, probe) => {
        const save = {}
        for (const k of Object.keys(apply)) save[k] = CFG[k]
        Object.assign(CFG, apply)
        const v = probe()
        Object.assign(CFG, save)
        console.log(`  mut ${name}: ${v === true ? 'SURVIVED (BAD)' : 'caught by the audit'}`)
        ok(v !== true, `${name} SURVIVED — a check stopped touching this rule`)
    }

    // 1. hunger never ticks: starvation becomes a myth
    tryMut('HUNGER_TICK 8 -> 100000 (nobody ever gets hungry)', { HUNGER_TICK: 100000 }, () => {
        const gs = newRun(1, { foodCut: CFG.FOOD0 })
        for (let t = 0; t < 1200; t++) step(gs, {})
        return gs.dwarves.some((d) => d.alive && d.hunger > 0)   // honest code: they DO
    })

    // 2. farms reap NOTHING: the renewable economy is a lie.
    //    (Survived its first life on a bush-rich fixture — so THIS fixture
    //    has no bushes and grades a full plant->ripen->pick->haul cycle.)
    //    Non-vacuous since #10510: the honest run must first prove the cycle
    //    exists — the old Uint8Array wrap made this probe return false for
    //    honest code too, so the mutant was "caught" while proving nothing.
    const farmCycle = () => {
        const gs = newRun(0)
        for (let i = 0; i < W * H; i++) if (gs.cave.bush[i]) gs.cave.bush[i] = 0
        gs.jobs = gs.jobs.filter((j) => j.kind !== 'pick')
        const f = [gs.cave.spawn[0] + 1, gs.cave.spawn[1]]
        gs.cave.t[idx(f[0], f[1])] = FLOOR
        gs.farm[idx(f[0], f[1])] = 1
        gs.farmAge[idx(f[0], f[1])] = CFG.FARM_GROW - 2
        const before = gs.harvested
        let ate = false
        for (let t = 0; t < 3000; t++) {
            step(gs, {})
            if (gs.harvested > before) ate = true
        }
        return ate
    }
    ok(farmCycle() === true, 'honest code does not run the plant->ripen->pick->haul cycle — the FARM_FOOD mutant grades nothing (#10510)')
    tryMut('FARM_FOOD 2 -> 0 (a harvest yields nothing)', { FARM_FOOD: 0 }, farmCycle)

    // 3. starve budget infinite: the starving never die, they just linger
    tryMut('STARVE_MAX 40 -> 100000 (starving dwarves are immortal)', { STARVE_MAX: 100000 }, () => {
        const gs = newRun(0)
        gs.food = 0
        const d = gs.dwarves[0]
        d.hunger = CFG.HUNGER_MAX + 1
        let died = false
        for (let t = 0; t < 5000; t++) { step(gs, {}); if (!d.alive) { died = true; break } }
        return died                              // honest code: death comes
    })

    // 4. farms never ripen: the renewable engine stalls, silently
    tryMut('FARM_GROW 520 -> 10^9 (plots never ripen)', { FARM_GROW: 1e9 }, () => {
        const gs = newRun(0)
        const f = [gs.cave.spawn[0] + 1, gs.cave.spawn[1]]
        gs.cave.t[idx(f[0], f[1])] = FLOOR
        gs.farm[idx(f[0], f[1])] = 1
        let ripened = false
        for (let t = 0; t < 2000; t++) {
            step(gs, {})
            if (gs.events.some((e) => e.type === 'job' && e.kind === 'pick' && e.x === f[0] && e.y === f[1])) ripened = true
        }
        return ripened                           // honest code: it ripens and summons
    })

    // --- structural mutants: edited copies of sim.js, imported fresh -------
    const dir = '/var/folders/41/gz22zd5d55g08jn448xnd90m0000gn/T/opencode/mutant-src'
    mkdirSync(dir, { recursive: true })
    const cavePath = join(SRC, 'cave.js').replace(/\\/g, '/')
    const mutSim = async (anchor, replacement) => {
        const orig = readFileSync(join(SRC, 'sim.js'), 'utf8')
        if (!orig.includes(anchor)) { ok(false, `mutant anchor not found: ${anchor} — a silent skip is a green suite that tested nothing`); return null }
        const f = join(dir, `sim-mut-${Date.now()}-${Math.floor(performance.now() * 1000) % 100000}.mjs`)
        writeFileSync(f, orig.replace(anchor, replacement).replace("from './cave.js'", `from '${cavePath}'`))
        return import(pathToFileURL(f).href)
    }

    // 5. a resolved job never releases its claim: the queue clogs. (Survived
    //    its first life on the WIN condition — runs still won on leftover
    //    dig jobs — so the probe is the LIVE integrity scan.)
    {
        const mod = await mutSim("if (kind === 'dig' || kind === 'farm' || kind === 'pick') release(gs, d)", 'if (false) release(gs, d)')
        if (mod) {
            const gs = mod.newRun(1)
            let clogged = false
            for (let t = 0; t < 3000 && !clogged; t++) {
                mod.step(gs, {})
                for (const j of gs.jobs) {
                    if (j.claim === null) continue
                    const d = gs.dwarves.find((dd) => dd.id === j.claim)
                    if (!d || !d.alive || d.jobId !== j.id) { clogged = true; break }
                }
            }
            console.log(`  mut structural release-leak: ${clogged ? 'caught by the audit' : 'SURVIVED (BAD)'}`)
            ok(clogged, 'a resolved-claim leak survived the live integrity scan')
        }
    }

    // 6. A* goes GREEDY (heuristic without g) — BFS-equality must catch it.
    //    (An earlier version of this mutant replaced the heuristic with pure
    //    Dijkstra — which is OPTIMAL, so it survived by being a lie about
    //    being a mutation. This one actually drops g.)
    {
        const mod = await mutSim(
            'f: ng + Math.abs((ni % W) - (gi % W)) + Math.abs(((ni - (ni % W)) / W) - ((gi - (gi % W)) / W))',
            'f: Math.abs((ni % W) - (gi % W)) + Math.abs(((ni - (ni % W)) / W) - ((gi - (gi % W)) / W))')
        if (mod) {
            const cave = (await import(pathToFileURL(cavePath).href)).gen(9, 1)
            const gs = { cave }
            const seen = [...flood(cave.t, cave.spawn)]
            let worse = false
            for (let k = 0; k < 120 && !worse; k++) {
                const si = seen[(k * 137 + 5) % seen.length]
                const ti = seen[(k * 91 + 13) % seen.length]
                const p = mod.astar(gs, [si % W, (si - (si % W)) / W], [ti % W, (ti - (ti % W)) / W])
                const q = astar(gs, [si % W, (si - (si % W)) / W], [ti % W, (ti - (ti % W)) / W])
                if (p && q && p.length > q.length) worse = true
            }
            console.log(`  mut structural greedy-A*: ${worse ? 'caught by the audit' : 'SURVIVED (BAD)'}`)
            ok(worse, 'a greedy (non-optimal) A* survived the BFS-equality pin')
        }
    }

    // 7. deaths keep their claim: the job rots with the body
    {
        const mod = await mutSim('if (j && !j.done) j.claim = null', 'if (j && !j.done && false) j.claim = null')
        if (mod) {
            const gs = mod.newRun(0)
            const seen0 = flood(gs.cave.t, gs.cave.spawn)
            let far = null
            for (const i of seen0) {
                const x = i % W, y = (i - (i % W)) / W
                if (Math.abs(x - gs.cave.spawn[0]) + Math.abs(y - gs.cave.spawn[1]) >= 6 && gs.cave.t[i] === FLOOR && !gs.cave.bush[i]) { far = [x, y]; break }
            }
            let walker = null
            for (let t = 0; t < 900 && !walker; t++) {
                mod.step(gs, far && t % 30 === 0 ? { tool: 'farm', designate: far } : {})
                walker = gs.dwarves.find((d) => d.alive && d.act === 'walk' && d.jobId !== null && d.path && d.path.length > 2) || null
            }
            if (!walker) ok(false, 'claim-return mutant fixture never produced a walking claim')
            else {
                const wid = walker.id
                gs.food = 0
                walker.hunger = CFG.HUNGER_MAX + 1
                walker.starve = CFG.STARVE_MAX
                for (let t = 0; t < CFG.STARVE_MAX + 4 && walker.alive; t++) mod.step(gs, {})
                const stranded = gs.jobs.find((j) => j.claim === wid)
                console.log(`  mut structural claim-leak-on-death: ${stranded ? 'caught by the audit' : 'SURVIVED (BAD)'}`)
                ok(!!stranded, 'the mutant let the claim return — the harness never proved the return')
            }
        }
    }

    // 8. deny reasons go silent: the refusal still happens but the UI has
    //    nothing to show — the first-time player just watches nothing happen.
    {
        const mod = await mutSim("gs.events.push({ type: 'deny', why: bad, x, y })", "gs.events.push({ type: 'deny', x, y })")
        if (mod) {
            const gs = mod.newRun(0)
            mod.step(gs, { tool: 'dig', designate: [gs.cave.spawn[0], gs.cave.spawn[1]] })
            const whyless = gs.events.find((e) => e.type === 'deny' && !e.why)
            console.log(`  mut structural deny-without-reason: ${whyless ? 'caught by the audit' : 'SURVIVED (BAD)'}`)
            ok(!!whyless, 'a reasonless deny survived — the matrix never proves the reason arrives')
        }
    }

    // 9. the anvil is free: the ore gate opens with an empty depot and the
    //    currency becomes a lie (#12786)
    tryMut('FORGE_COST 4 -> 0 (the anvil is free)', { FORGE_COST: 0 }, () => {
        const gs = newRun(0)
        const f = [gs.cave.spawn[0] + 1, gs.cave.spawn[1]]
        gs.cave.t[idx(f[0], f[1])] = FLOOR
        gs.cave.bush[idx(f[0], f[1])] = 0
        step(gs, { tool: 'forge', designate: f })
        for (let t = 0; t < 200; t++) step(gs, {})
        return gs.forgeN === 0 && gs.spent === 0   // honest code: nothing rises for free
    })

    // 10. the anvil sharpens nothing: the dig dwell ignores the standing forge
    //     (#12786) — the same span probe the section runs, against a copy
    {
        const mod = await mutSim(
            "const need = d.workKind === 'dig' && gs.forgeN > 0 ? CFG.DIG_FORGED : (DWELL[d.workKind] || 1)",
            'const need = DWELL[d.workKind] || 1')
        if (mod) {
            const span = forgeDigSpan(true, mod)
            console.log(`  mut structural dig-dwell-ignores-forge: ${span === CFG.DIG_FORGED ? 'SURVIVED (BAD)' : 'caught by the audit'}`)
            ok(span !== CFG.DIG_FORGED, 'the dig dwell ignored the anvil — the sharpened-pick proof never proved it')
        }
    }
}

// -------------------------------------------------------------- chrome law ----
section('CHROME.LAW — the play HUD docks below the top band (#4393)')
{
    const raw = readFileSync(join(SRC, 'index.jsx'), 'utf8')
    // #11003: the dock moved from an inline style={{ top }} to a class-form
    // top-[calc(Nrem+var(--sat,0px))] so a portrait: override can dock below
    // the phone's TALLER WATCH stack (it runs to y120 = 7.5rem, past the
    // declared y56-100 band). Doctrine unchanged: default >= 6.5rem (#3916),
    // portrait >= the default and >= 8rem so JOBS never sits under WATCH.
    const dock = raw.match(/top-\[calc\((\d+(?:\.\d+)?)rem\+var\(--sat,0px\)\)\]\s+portrait:top-\[calc\((\d+(?:\.\d+)?)rem/)
    ok(!!dock, 'the play HUD row carries a calc(Nrem) dock below the chrome stack (class-form)')
    ok(dock && parseFloat(dock[1]) >= 6.5,
        `HUD default dock is ${dock ? `${dock[1]}rem` : 'missing'} — chrome owns the band (ARCADE y12-38, FEEDBACK y44-70, WATCH y56-100), so the DEPTH row starts at ≥6.5rem (#3916 doctrine)`)
    ok(dock && parseFloat(dock[2]) >= 8 && parseFloat(dock[2]) >= parseFloat(dock[1]),
        `the portrait dock is ${dock ? `${dock[2]}rem` : 'missing'} — the phone WATCH stack runs to y120 (7.5rem), so portrait docks below it and the JOBS chip stays readable (#11003)`)
    ok(!/absolute top-2 left-3 right-3/.test(raw), 'nothing returns to top-2 left-3 — ARCADE lives there; the DEPTH plate superimposed it (#4393)')
    ok(/left: 'calc\(0\.75rem \+ var\(--rail-w, 0px\)\)'/.test(raw),
        'the HUD row insets past the cabinet rails (#5160) — at left-3 the rail painted over the DEPTH plate and the depth counter never showed in play (#5347)')
}

// -------------------------------------------------------------- phone law ----
// #11003 scout round 1: at 390x844 the un-wrapping chip row ran out under the
// WATCH pill (JOBS clipped) and the bottom-2 legend sat inside the 212px
// --vcpad-h pad band (D-pad + T/FIRE covered beacon+bush). Both are game-side
// readability fixes; these pins keep them from regressing.
section('PHONE.LAW — the phone ledger clears the cabinet (#11003)')
{
    const raw = readFileSync(join(SRC, 'index.jsx'), 'utf8')
    ok(/data-op-legend="1"[^>]*portrait:\[bottom:calc\(0\.5rem\+var\(--vcpad-h,0px\)\)\]/.test(raw),
        'the glyph legend lifts above the --vcpad-h pad band on portrait (#8920) — bottom-2 put it inside the pad band and the D-pad/FIRE covered beacon+bush')
    ok(/flex flex-wrap items-center gap-x-3/.test(raw),
        'the HUD chip row wraps instead of clipping under the WATCH pill on narrow screens')
}

// ------------------------------------------------------ famine economy ----
// #12770 bullet 4: the bush scatter was generous — supply ran 4.5-11x demand,
// the larder ended at 73-94 food and famine was unreachable, so the player
// never felt the food economy bite (starvation only via losses/DebugKit).
// The scatter thinned to 4+depth (topped up to the audit floor of three) and
// a bush now pays 1 ration, not 3. These pins keep the bite: every proven
// seed ends lean, and the leanest proven run still eats into its starting
// rations. Recalibrated with #12770 bullet 7: the autopilot's hunger-gated
// rally hold forages and eats before it assembles, so the proven runs no
// longer reach the near-starve dip (<=3) — the bar is now near-dry (<=5,
// below FOOD0=6, the strictest bite that still means something). The bite
// stays pinned: lean endFood, the idle colony still loses, and a generous
// economy (BUSH_FOOD back to 3) still reddens this section.
section('THE FAMINE ECONOMY — the larder runs lean, famine is reachable (#12770 bullet 4)')
{
    let famineSeen = false
    for (const seed of SIM_SEEDS) {
        const gs = newRun(seed)
        let minFood = gs.food
        while (!gs.end && gs.tick < 60 * 60 * 12) { step(gs, decide(gs)); if (gs.food < minFood) minFood = gs.food }
        ok(gs.end === 'win', `seed ${seed} famine-economy run ended ${gs.end} (${gs.endWhy}) — the thinned scatter must still be winnable`)
        ok(gs.food <= 20, `seed ${seed} ended with a fat larder (${gs.food} food > 20) — the generous economy is back`)
        if (minFood <= 5) famineSeen = true
        console.log(`  ..    seed ${seed}: minFood ${minFood}, endFood ${gs.food}, eaten ${gs.eaten}, harvested ${gs.harvested}`)
    }
    ok(famineSeen, 'no proven seed ever dropped the larder below its starting rations (<=5 food) — the famine economy is generous again and the bite is gone')
}

console.log(`\noutpostcheck: ${pass}/${pass + fails.length} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
fails.forEach((f) => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
