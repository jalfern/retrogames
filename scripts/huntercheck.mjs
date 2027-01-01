// SPY HUNTER — the harness. No browser, a few seconds. This is the gate for
// the issue's muscle ("faithful replica of the original arcade"): the stages
// are audited tick by tick as DATA before the autopilot ever drives them —
// oil may never seal all three lanes, nothing may spawn inside a wall, every
// stage must carry its supplies, the factory's line may never over-deliver,
// and the bridge's rubble may never seal all three lanes (the oil law,
// generalized). Then the campaign runs for real through the same step() the
// player drives, the score ledger is recomputed from events the machine
// itself booked, and the slack rule re-wins it with one fewer missile per
// crate, with NO missiles at all, and with one fewer life.
//
//   npm run huntercheck
//   npm run huntercheck -- --mutate   # re-break the load-bearing rules;
//                                     # a surviving mutant means a check
//                                     # stopped touching the code
import { makeGame, step, CFG, PY, ROAD_L, ROAD_R, stateHash, FAC_TYPES, rackInert } from '../src/games/SpyHunter/sim.js'
import { STAGES, L1, L2, L3, stageEvents, stageLabel } from '../src/games/SpyHunter/script.js'
import { plan, decide } from '../src/games/SpyHunter/planner.js'
import fs from 'node:fs'

const MUT = process.argv.includes('--mutate')
let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)
const LANES = [L1, L2, L3]

section('STAGE LABEL — one numbering on every surface (#13082, scout round 2)')
// The HUD box and the clear card count the campaign 1..4; the start banner
// used to wear the data's own names, so road 2 announced "STAGE 2" beside a
// box reading 3. stageLabel is the single source all three read now.
for (let s = 0; s < STAGES.length; s++) {
    const st = STAGES[s]
    const label = stageLabel(s)
    if (st.kind == null) ok(label === `STAGE ${s + 1}`, `stageLabel(${s}) is the box/clear-card ordinal, got ${label}`)
    else ok(label === st.name, `stageLabel(${s}) keeps the named intermission banner, got ${label}`)
}
ok(stageLabel(2) === 'STAGE 3', 'road 2 announces STAGE 3 — the number the box wore all along', stageLabel(2))

// Project one road stage as data: a ghost camera drives the real step() and
// the laws are read off the world — oil seal, wall spawns, which scripted
// types reach the driving row, and how many spawns the loop actually booked.
// `events` is the table the stage is expected to fire: the base script on
// loop 0, the merged script on a deepened loop (#7343) — the law is the
// same, the data is not.
const projectRoad = (s, loop, events) => {
    const st = STAGES[s]
    const g = makeGame(s, loop)
    let maxSeal = 0, sealedAt = -1, wallSpawn = 0
    const seen = new Set()
    const spawns = new Set()
    for (let t = 0; t < st.ticks + 300; t++) {
        g.player.invuln = 99   // the ghost is a camera, not a casualty
        // …and a camera the pit mechanics cannot drag: sweepers push and
        // rambler pits shove a NON-STEERING ghost toward the verge, and the
        // tracking cars then follow it off-road — camera noise, not a data
        // violation. The law ("nothing spawns off-road") is measured from a
        // road-centered reference car.
        g.player.x = 112
        step(g, {})
        // nothing spawns inside a car already on the road, or off-road
        // (the heli flies over the river — its spawn line is the sky)
        for (const e of g.ents) {
            spawns.add(e.id)
            if (e.y > -18 && e.y < PY && e.type !== 'heli') {
                if (e.x < ROAD_L + 12 || e.x > ROAD_R - 12) wallSpawn++
            }
            if (e.state === 'run' && e.y > PY - 30) seen.add(e.type)
        }
        // lane sealing: how many lane lines does oil currently cover
        // in the window where the player must already have committed?
        const win = g.oils.filter((o) => o.y > PY - 120 && o.y < PY - 20)
        const blocked = LANES.filter((lx) => win.some((o) => Math.abs(o.x - lx) < o.w / 2 + 4))
        if (blocked.length > maxSeal) { maxSeal = blocked.length; sealedAt = t }
        g.events.length = 0
    }
    return { maxSeal, sealedAt, wallSpawn, seen, spawns: spawns.size }
}

// ---------------------------------------------------------------- road audit ----
section('ROAD AUDIT (the script is projected, not trusted)')
{
    for (let s = 0; s < STAGES.length; s++) {
        const st = STAGES[s]
        if (st.kind === 'factory' || st.kind === 'river') continue   // the intermissions have their own audits below
        const pr = projectRoad(s, 0, st.events)
        ok(pr.maxSeal <= 2, `stage ${s + 1}: oil sealed ${pr.maxSeal} lanes at t=${pr.sealedAt} — three-wide oil is an execution, not a hazard`)
        ok(pr.wallSpawn === 0, `stage ${s + 1}: ${pr.wallSpawn} cars spawned inside the walls/river`)
        // every scripted car actually reaches the player's row
        for (const type of ['laker', 'rambler', 'sweeper', 'killer', 'traffic', 'heli', 'supporter']) {
            if (!st.events.some((e) => e.type === type)) continue
            ok(pr.seen.has(type), `stage ${s + 1}: scripted ${type} never reached the driving row`)
        }
    }
    // supplies exist per stage: at least one missile crate and the boat that
    // makes missiles matter
    for (let s = 0; s < STAGES.length; s++) {
        if (STAGES[s].kind === 'factory') continue   // no river, no boat, no slack lever here
        const crates = STAGES[s].events.filter((e) => e.type === 'supporter' && e.crate === 'missile')
        ok(crates.length >= 1, `stage ${s + 1} carries no missile crate — the boat is unbeatable and the slack rule is vacuous`)
    }
    // the boat actually fires
    {
        const g = makeGame(0)
        let fires = 0
        for (let t = 0; t < 900; t++) { g.player.invuln = 99; step(g, {}); fires += g.events.filter((e) => e.type === 'boatfire').length; g.events.length = 0 }
        ok(fires > 0, 'the gunboat never fired once — the missile has no reason to exist')
    }
}

// ------------------------------------------------- the deepened road (#7343) ----
section('THE DEEPENED ROAD (loops ≥ 1: the overlay is data, audited like the base)')
{
    // the density law: loop 0 IS the base table; every deepened loop fires
    // strictly more road spawns; the base table survives every merge (the
    // crate/boat contract is law across loops); and the deepening SATURATES —
    // an endless road is an unwinnable road, so loop 5 fires what loop 2 does.
    for (const s of [0, 2]) {
        const base = STAGES[s].events
        const l1 = stageEvents(s, 1), l2 = stageEvents(s, 2), l5 = stageEvents(s, 5)
        ok(stageEvents(s, 0) === base, `stage ${s + 1}: loop 0 is not the base table — the determinism replay would lie`)
        ok(l1.length > base.length, `stage ${s + 1}: loop 1 is not denser than loop 0 — the ramp would still be speed-only`)
        ok(l2.length > l1.length, `stage ${s + 1}: loop 2 does not deepen past loop 1`)
        ok(l5.length === l2.length, `stage ${s + 1}: the deepening does not saturate — loop 5 fires ${l5.length}, loop 2 fires ${l2.length}`)
        ok(base.every((ev) => l1.includes(ev)), `stage ${s + 1}: loop 1 dropped a base event — the crate/boat contract must survive every loop`)
        ok(l1.every((ev) => l2.includes(ev)), `stage ${s + 1}: loop 2 dropped a loop-1 event`)
        // the placement laws hold on the MERGED road, at both deepened loops
        for (const [loop, evs] of [[1, l1], [2, l2]]) {
            const pr = projectRoad(s, loop, evs)
            ok(pr.maxSeal <= 2, `stage ${s + 1} loop ${loop}: oil sealed ${pr.maxSeal} lanes at t=${pr.sealedAt} — the deepened road obeys the oil law`)
            ok(pr.wallSpawn === 0, `stage ${s + 1} loop ${loop}: ${pr.wallSpawn} spawns off-road — the deepened road obeys the placement law`)
            for (const type of ['laker', 'rambler', 'sweeper', 'killer', 'traffic', 'heli', 'supporter']) {
                if (!evs.some((e) => e.type === type)) continue
                ok(pr.seen.has(type), `stage ${s + 1} loop ${loop}: scripted ${type} never reached the driving row`)
            }
        }
        // behavior, not data: the deepened loop really books more spawns
        const p0 = projectRoad(s, 0, base), p1 = projectRoad(s, 1, l1)
        ok(p1.spawns > p0.spawns, `stage ${s + 1}: loop 1 booked ${p1.spawns} spawns vs loop 0's ${p0.spawns} — the deepening is theatre`)
    }
    // the factory breather stays a breather on every loop — it does NOT deepen
    ok(stageEvents(1, 2).length === STAGES[1].events.length, 'the factory deepened on loop 2 — the breather is not a breather')
}

// ------------------------------------------------- the deepened river (#7368) ----
// The river run deepens too — the gap's second bullet, and its own proof
// project (the pin this replaces said the river's roster was law "until its
// own proof says otherwise"). The bridge act (t < bridgeTicks) is law and
// stays untouched; the tier additions are river-run only. No supporter is
// added — the crate economy and the slack rule's lever fire identically.
section('THE DEEPENED RIVER (loops ≥ 1: the bridge is law, the channel deepens)')
{
    const base = STAGES[3].events
    const l1 = stageEvents(3, 1), l2 = stageEvents(3, 2), l5 = stageEvents(3, 5)
    ok(stageEvents(3, 0) === base, 'stage 4: loop 0 is not the base table — the determinism replay would lie')
    ok(l1.length > base.length, 'stage 4: loop 1 is not denser than loop 0 — the river would still be speed-only')
    ok(l2.length > l1.length, 'stage 4: loop 2 does not deepen past loop 1')
    ok(l5.length === l2.length, `stage 4: the river deepening does not saturate — loop 5 fires ${l5.length}, loop 2 fires ${l2.length}`)
    ok(base.every((ev) => l1.includes(ev)), 'stage 4: loop 1 dropped a base event — the crate/boat contract must survive every loop')
    ok(l1.every((ev) => l2.includes(ev)), 'stage 4: loop 2 dropped a loop-1 event')
    // the bridge act is law: every base demolition event below bridgeTicks survives every merge
    const bridge = base.filter((ev) => ev.t < STAGES[3].bridgeTicks)
    ok(bridge.every((ev) => l2.includes(ev)), `stage 4: the bridge act deepened — its ${bridge.length} demolition events are law on every loop`)
    // the tier additions: river-run only, ground types on lane centers, no supporter / collapse
    const added = l2.filter((ev) => !base.includes(ev))
    ok(added.length > 0, 'stage 4: the river carries no tier events — the deepening is theatre')
    ok(added.every((ev) => ev.t >= STAGES[3].bridgeTicks && ev.t < STAGES[3].ticks), 'stage 4: a tier event sits outside the river-run clock — the bridge or the far bank was touched')
    ok(added.every((ev) => ev.type === 'heli' || LANES.includes(ev.x)), 'stage 4: a tier event spawns off a lane center — the channel placement law')
    ok(added.every((ev) => ev.type !== 'supporter' && ev.type !== 'collapse'), 'stage 4: a tier added a supporter or a collapse — the crate economy and the bridge choreography are law every loop')
}

// ---------------------------------------------------- the weapons factory ----
// #7242 stage 2: the intermission is audited with the same contract as the
// road — the line is projected as data before anyone drives it. Every scripted
// weapon spawns, the line feeds the chute, the gun can reach every item, the
// clock ends the stage, and NOTHING in the factory can kill (it is the
// breather between road sections — a factory that dies is not a breather).
section('THE WEAPONS FACTORY (stage 2 of #7242: the line is projected, not trusted)')
{
    const facIdx = STAGES.findIndex((s) => s.kind === 'factory')
    ok(facIdx >= 0, 'no factory stage in STAGES — intermission one is missing')
    const fac = STAGES[facIdx]
    ok(fac.events.length >= 8, `the line carries ${fac.events.length} weapons — an intermission needs a real output`)
    for (const ev of fac.events) ok(FAC_TYPES[ev.type] != null, `factory script fires unknown weapon '${ev.type}' — the line would spawn a ghost`)

    // the whole intermission, projected cold: spawns match the script, the
    // line feeds the chute, the boat stays in its river, the clock ends it
    {
        const g = makeGame(facIdx)
        let spawns = 0, ships = 0, boatFires = 0, deaths = 0, cleared = 0
        for (let t = 0; t < fac.ticks + CFG.bannerTicks + 60; t++) {
            step(g, {})
            for (const e of g.events) {
                if (e.type === 'facspawn') spawns++
                if (e.type === 'ship') ships++
                if (e.type === 'boatfire') boatFires++
                if (e.type === 'death') deaths++
                if (e.type === 'stageclear' && e.stage === facIdx) cleared++
            }
            g.events.length = 0
        }
        ok(spawns === fac.events.length, `the line spawned ${spawns}/${fac.events.length} scripted weapons`)
        ok(ships > 0 && ships <= fac.events.length, `${ships} weapons shipped — the chute must feed and never over-deliver`)
        ok(boatFires === 0, `the gunboat fired ${boatFires} times inside the factory — it stays in its river`)
        ok(deaths === 0, `the factory killed ${deaths} times with the gun cold — the intermission is not safe`)
        ok(cleared === 1, `the factory clock booked ${cleared} stage clears — exactly one, when the time runs out`)
        ok(g.stage === facIdx + 1, `the factory ended on stage ${g.stage} — the road must take the car back`)
    }

    // the gun can reach the line: armor falls chip by chip, then the kill
    // books — the DISPLACEMENT of hp, not merely a hit event
    {
        const g = makeGame(facIdx)
        for (let t = 0; t < fac.events[0].t + 5; t++) { g.player.invuln = 99; step(g, {}) }
        const it = g.line[0]
        ok(!!it, 'no weapon on the line after its spawn time — the line is empty')
        ok(it.y < PY - 40 && it.y > 8, `the line sits at y=${it.y} — outside the gun's answer arc`)
        // a hand-placed 3-hp weapon: the vulcan must chip it TWICE before the
        // kill books (a hp-1 rocket would prove nothing about the armor)
        g.line.length = 0
        g.line.push({ id: 'fac-probe', type: 'tank', x: it.x, y: CFG.facLineY, hp: 3, maxHp: 3, build: 0.5, state: 'run', t: 0 })
        const probe = g.line[0]
        let chips = 0, killed = false
        for (let t = 0; t < 400 && !killed; t++) {
            if (probe.state === 'run') g.player.x = probe.x
            g.player.invuln = 99
            step(g, { f: probe.state === 'run' })
            chips += g.events.filter((e) => e.type === 'hit' && e.kind === 'tank').length
            if (g.events.some((e) => e.type === 'kill' && e.kind === 'tank')) killed = true
            g.events.length = 0
        }
        ok(chips >= 2 && killed, `the gun never chipped the armor (chips=${chips} killed=${killed}) — the factory is decoration`)
    }

    // the floor is safe even parked against the wall with the trigger hot:
    // walls, grass and the river are road hazards, and this is not the road
    {
        const g = makeGame(facIdx)
        g.player.invuln = 0
        g.player.x = 13
        let deaths = 0
        for (let t = 0; t < fac.ticks; t++) {
            step(g, { f: true, l: true })
            deaths += g.events.filter((e) => e.type === 'death').length
            g.events.length = 0
        }
        ok(deaths === 0 && g.lives === CFG.life, `the factory spent ${CFG.life - g.lives} lives parked at the wall — the intermission must be a breather`)
    }

    // smoke and oil are road weapons: they do not fire in the factory, and
    // they spend nothing there (the limit is not theatre in either direction)
    {
        const g = makeGame(facIdx)
        g.rack = 2
        step(g, { f: true })
        ok(g.smokes.length === 0 && g.smoke === CFG.smokeStart, 'smoke fired in the factory — road weapons are not intermission weapons')
        g.rack = 3
        step(g, { f: true })
        ok(g.oils.length === 0 && g.oilAmmo === CFG.oilStart, 'oil fired in the factory — the floor has no wheeled enemies to spin')
        // the missile DOES answer to the line: the rack's warhead chips armor
        g.missiles = 1
        g.rack = 1
        for (let t = 0; t < fac.events[0].t + 5; t++) { g.player.invuln = 99; step(g, {}) }
        const it = g.line[0]
        g.player.x = it.x
        step(g, { f: true })
        let mslKill = false
        for (let t = 0; t < 200 && !mslKill; t++) {
            if (it.state === 'run') g.player.x = it.x
            g.player.invuln = 99
            step(g, {})
            mslKill = g.events.some((e) => e.type === 'kill' && e.kind === it.type)
            g.events.length = 0
        }
        ok(mslKill, 'a missile never destroyed a line weapon — the warhead ignores the conveyor')
    }
}

// ------------------------------------------------- intermission two: bridge & river ----
// #7242 stage 3: the bridge is projected as data before anyone drives it —
// the oil law, generalized: the rubble may never seal all three lanes (a
// sealed crossing is an execution, not a hazard). The river run carries the
// same contract as the road: spawns match the script, the solids are solid
// (the gun answers to THREATS, not to the water), the threats answer (mines
// die to one chip, patrol boats chip before the kill books, and the boats
// shoot back), the launch is booked and clears the bridge's world, the clock
// ends the run — and the run has TEETH: a passive driver dies. An
// intermission that cannot be won is a build failure; so is one that cannot
// kill (that law belongs to the factory floor — the river run is the mission).
section('INTERMISSION TWO — THE BRIDGE & THE RIVER (stage 3 of #7242)')
{
    const rivIdx = STAGES.findIndex((s) => s.kind === 'river')
    ok(rivIdx >= 0, 'no river stage in STAGES — intermission two is missing')
    const riv = STAGES[rivIdx]
    ok(riv.bridgeTicks > 0 && riv.bridgeTicks < riv.ticks, `bridgeTicks ${riv.bridgeTicks} outside (0, ${riv.ticks}) — the intermission needs two acts`)
    ok(riv.events.length >= 20, `the script carries ${riv.events.length} events — an intermission needs a real river`)
    // the clock fires events in ARRAY order — an unsorted script spawns late
    // (the stage-3 audit caught exactly that: a killer queued behind a later
    // collapse spawned 30 ticks late and never finished its arc)
    for (let i = 1; i < riv.events.length; i++) {
        ok(riv.events[i].t >= riv.events[i - 1].t, `the river script is unsorted at index ${i} (t=${riv.events[i].t} after ${riv.events[i - 1].t}) — the clock fires in array order`)
    }
    const KNOWN = new Set(['laker', 'rambler', 'sweeper', 'killer', 'traffic', 'heli', 'supporter', 'collapse', 'log', 'rock', 'mine', 'patrol'])
    for (const ev of riv.events) ok(KNOWN.has(ev.type), `the river script fires unknown type '${ev.type}' — the sim would spawn a ghost`)
    const collapses = riv.events.filter((e) => e.type === 'collapse')
    ok(collapses.length >= 3, `the bridge gets ${collapses.length} collapses — the demolition is the act, it needs a script`)
    for (const ev of collapses) ok(LANES.includes(ev.x), `a collapse fired off-lane (x=${ev.x}) — rubble in the walls is not demolition`)
    ok(riv.events.some((e) => e.type === 'supporter' && e.crate === 'missile'), 'the river carries no missile crate — the supply contract is broken')
    ok(riv.events.some((e) => e.type === 'mine') && riv.events.some((e) => e.type === 'patrol'), 'the river carries no threats — "dodge, shoot, reach the end" needs things to shoot')
    // spawns stay on the water (data level: every non-heli event spawns in the lanes)
    for (const ev of riv.events) {
        if (ev.type === 'heli') continue   // the heli flies over the bank — its spawn line is the sky
        ok(ev.x > ROAD_L + 12 && ev.x < ROAD_R - 12, `stage ${rivIdx + 1}: a ${ev.type} spawned at x=${ev.x} — off the water`)
    }

    // the whole intermission, projected cold: the launch books once at
    // bridgeTicks and clears the bridge's world, the spawns match the script,
    // every type reaches the driving row, the gunboat stays in its river, the
    // rubble never seals three lanes, and the clock ends the run in a win
    {
        const g = makeGame(rivIdx)
        const seenIds = new Set()
        const spawns = new Map()           // script type -> distinct ents observed
        const reached = new Set()          // script types that reached the driving row
        let launches = 0, launchTick = -1, clears = 0, boatFires = 0, rubbleAfterLaunch = -1
        let maxSeal = 0, sealedAt = -1
        // the audit freezes at the beat (#7242 stage 4): the MISSION COMPLETE
        // beat ends the river's world, and the loop that follows rebuilds the
        // FIRST road — its spawns belong to loop 1, not to this stage's script
        let missions = 0, beatSeen = false, boatAtBeat = null
        for (let t = 0; t < riv.ticks + CFG.missionTicks + 60 && !g.end; t++) {
            g.player.invuln = 99   // the ghost is a camera, not a casualty
            step(g, {})
            if (!beatSeen) {
                for (const e of g.ents) {
                    // the script says collapse; the water says rubble — one name
                    const type = e.type === 'rubble' ? 'collapse' : e.type
                    if (!seenIds.has(e.id)) {
                        seenIds.add(e.id)
                        spawns.set(type, (spawns.get(type) || 0) + 1)
                    }
                    if (e.state === 'run' && e.y > PY - 30) reached.add(type)
                }
                // the bridge seal law: rubble in the commit window (the oil
                // audit's window) — how many lanes are blocked at once?
                const win = g.ents.filter((e) => e.type === 'rubble' && e.state === 'run' && e.y > PY - 120 && e.y < PY - 20)
                const blocked = LANES.filter((lx) => win.some((e) => Math.abs(e.x - lx) < 16))
                if (blocked.length > maxSeal) { maxSeal = blocked.length; sealedAt = t }
            }
            for (const e of g.events) {
                if (e.type === 'launch') { launches++; launchTick = g.stageT; rubbleAfterLaunch = g.ents.filter((x) => x.type === 'rubble').length }
                if (e.type === 'stageclear') clears++
                if (e.type === 'boatfire') boatFires++
                if (e.type === 'missioncomplete') { missions++; beatSeen = true; boatAtBeat = g.boat.state }
            }
            g.events.length = 0
        }
        ok(launches === 1 && launchTick === riv.bridgeTicks, `the launch booked ${launches} time(s) at stageT ${launchTick} — exactly once, at bridgeTicks`)
        ok(rubbleAfterLaunch === 0, `${rubbleAfterLaunch} rubble ent(s) survived the launch — the scene swap must clear the bridge's world`)
        const want = new Map()
        for (const ev of riv.events) want.set(ev.type, (want.get(ev.type) || 0) + 1)
        for (const [type, n] of want) ok(spawns.get(type) === n, `the river spawned ${spawns.get(type) || 0}/${n} scripted ${type} — spawns must match the script`)
        for (const [type] of want) ok(reached.has(type), `stage ${rivIdx + 1}: scripted ${type} never reached the driving row`)
        ok(maxSeal <= 2, `the bridge sealed ${maxSeal} lanes at t=${sealedAt} — a three-wide seal is an execution, not a hazard`)
        ok(maxSeal === 2, `the double drop never sealed two lanes (max ${maxSeal}) — the demolition's drama is data, and the data says two`)
        ok(boatFires === 0 && boatAtBeat === 'gone', `the gunboat fired ${boatFires} time(s) inside intermission two — it stays in its river`)
        ok(clears === 1 && missions === 1 && g.loop === 1 && g.stage === 0 && g.boat.state === 'run',
            `the intermission booked ${clears} clear(s) and ${missions} beat(s), loop=${g.loop} stage=${g.stage} boat=${g.boat.state} — the clock must end the mission in the MISSION COMPLETE beat exactly once, and the mission must loop back to the first road with the boat on it`)
    }

    // the solids are solid and the threats answer — hand-placed, in the river
    // act, with the script held silent (spawnIdx at the end): the gun chews
    // the mine, chips the patrol's armor before the kill books, and CANNOT
    // touch the river itself
    {
        const g = makeGame(rivIdx)
        g.stageT = riv.bridgeTicks + 1
        g.spawnIdx = riv.events.length
        g.player.x = 112
        const rock = { id: 'i2-rock', type: 'rock', x: 112, y: 60, vy: 0, t: 0, hp: 1, state: 'run' }
        const mine = { id: 'i2-mine', type: 'mine', x: 112, y: 40, vy: 0, t: 0, hp: 1, state: 'run' }
        const patrol = { id: 'i2-patrol', type: 'patrol', x: 112, y: 20, vy: 0, t: 0, hp: 2, state: 'run', fire: 9999 }
        g.ents.push(rock, mine, patrol)
        let solidHits = 0, mineKill = false, patrolChips = 0, patrolKill = false
        for (let t = 0; t < 400 && !(mineKill && patrolKill); t++) {
            g.player.invuln = 99
            step(g, { f: true })
            for (const e of g.events) {
                if ((e.type === 'hit' || e.type === 'kill') && e.kind === 'rock') solidHits++
                if (e.type === 'kill' && e.kind === 'mine') mineKill = true
                if (e.type === 'hit' && e.kind === 'patrol') patrolChips++
                if (e.type === 'kill' && e.kind === 'patrol') patrolKill = true
            }
            g.events.length = 0
        }
        ok(solidHits === 0 && rock.state === 'run', `the gun chewed the river itself (${solidHits} hit(s) on a rock) — solids are dodged, not shot`)
        ok(mineKill, 'the gun never destroyed a mine — the vulcan has no purpose on the water')
        ok(patrolChips >= 1 && patrolKill, `the patrol boat's armor never fell (chips=${patrolChips}) — a hp-2 boat must chip before the kill books`)
    }

    // the patrol boats shoot back — one aimed shot per pass (the interval
    // must fit the pass at 4.4 px/tick, or the boat sails past silent)
    {
        const g = makeGame(rivIdx)
        g.stageT = riv.bridgeTicks + 1
        g.spawnIdx = riv.events.length
        g.player.invuln = 99
        g.ents.push({ id: 'i2-patrolfire', type: 'patrol', x: 112, y: -20, vy: 4.4, t: 0, hp: 2, state: 'run', fire: CFG.patrolFire })
        let fires = 0
        for (let t = 0; t < 60; t++) { step(g, {}); fires += g.events.filter((e) => e.type === 'patrolfire').length; g.events.length = 0 }
        ok(fires >= 1, 'the patrol boat sailed past silent — the river run is "dodge, shoot", and the boats must shoot first')
    }

    // water rules: oil refuses on the moving river and spends nothing; smoke
    // works there (it answers to patrol fire); the bridge is the road's last
    // crossing, so road weapons work ON it
    {
        const g = makeGame(rivIdx)
        g.stageT = riv.bridgeTicks + 1
        g.spawnIdx = riv.events.length
        g.rack = 3
        step(g, { f: true })
        ok(g.oils.length === 0 && g.oilAmmo === CFG.oilStart, 'oil fired on the moving river — the current washes it away; it must refuse and spend nothing')
        g.rack = 2
        step(g, { f: true })
        ok(g.smokes.length === 1 && g.smoke === CFG.smokeStart - 1, 'smoke refused on the river — the cloud answers to patrol fire there')
        const g2 = makeGame(rivIdx)
        g2.rack = 3
        step(g2, { f: true })
        ok(g2.oils.length === 1 && g2.oilAmmo === CFG.oilStart - 1, 'oil refused on the bridge — the bridge is the road, and road weapons are road weapons')
    }

    // #11023 scout round 1: a weapon the scene refuses must SAY so. The chip
// wears the inert state (rackInert), and a dry pull books one named rackdry
// per interval — a rhythm, never a silent trigger and never a magazine of
// screams. The throttle is p.dryCd and never p.rcd: the firing cadence the
// proven campaign and the slack rule are proved against must not move.
section('THE DRY RACK (#11023: a refused weapon names itself, on the chip and on the trigger)')
{
    const facIdx = STAGES.findIndex((s) => s.kind === 'factory')
    const rivIdx2 = STAGES.findIndex((s) => s.kind === 'river')
    const riv2 = STAGES[rivIdx2]
    // the law table: which scenes refuse which rack weapon
    ok(!rackInert(makeGame(0), 2) && !rackInert(makeGame(0), 3), 'rackInert refuses a road weapon on the road')
    const facG = makeGame(facIdx)
    ok(rackInert(facG, 2) && rackInert(facG, 3) && !rackInert(facG, 0) && !rackInert(facG, 1), 'the factory refuses smoke and oil; gun and missiles stay live')
    const rivG = makeGame(rivIdx2)
    rivG.stageT = riv2.bridgeTicks + 1
    ok(rackInert(rivG, 3) && !rackInert(rivG, 2) && !rackInert(rivG, 1), 'the river refuses oil and keeps smoke live')
    ok(!rackInert(makeGame(rivIdx2), 3), 'the bridge deck is road: oil is live on it')
    // river: the dry pull books one rackdry per interval, spends nothing,
    // and never touches the firing cadence
    const g = makeGame(rivIdx2)
    g.stageT = riv2.bridgeTicks + 1
    g.spawnIdx = riv2.events.length
    g.rack = 3
    let dries = 0
    for (let t = 0; t < 60; t++) { step(g, { f: true }); dries += g.events.filter((e) => e.type === 'rackdry' && e.kind === 'oil').length; g.events.length = 0 }
    ok(dries >= 1 && dries <= 2, `a held dry trigger pulsed ${dries}x in 60 ticks — a rhythm, not a scream`)
    ok(g.oilAmmo === CFG.oilStart && !g.oils.some((o) => o.mine), 'the dry river oil spent ammo or dropped a slick')
    ok(g.player.rcd === 0, 'the dry refusal touched p.rcd — the firing cadence moved')
    // factory: smoke and oil both refuse with a named dry
    const gf = makeGame(facIdx)
    gf.rack = 2
    gf.events.length = 0
    step(gf, { f: true })
    ok(gf.events.some((e) => e.type === 'rackdry' && e.kind === 'smoke') && gf.smoke === CFG.smokeStart, 'the factory smoke refusal did not name itself or spent')
    gf.rack = 3
    gf.events.length = 0
    step(gf, { f: true })
    ok(gf.events.some((e) => e.type === 'rackdry' && e.kind === 'oil') && gf.oilAmmo === CFG.oilStart, 'the factory oil refusal did not name itself or spent')
    ok(gf.player.dryCd.smoke > 0 && gf.player.dryCd.oil > 0, 'the dry throttle is not per-weapon — one weapon\'s refusal muted the next weapon\'s')
    // empty warheads: the rack names the empty too; the LEGACY missile key
    // stays silent — the proven campaign's path is byte-identical
    const gm = makeGame(0)
    gm.rack = 1; gm.missiles = 0
    gm.events.length = 0
    step(gm, { f: true })
    ok(gm.events.some((e) => e.type === 'rackdry' && e.kind === 'missile') && gm.missiles === 0, 'the empty missile rack did not name itself')
    const gl = makeGame(0)
    gl.missiles = 0
    gl.events.length = 0
    step(gl, { m: true })
    ok(!gl.events.some((e) => e.type === 'rackdry'), 'the legacy missile key booked a rackdry — the proven path moved')
    // a live road pull books its slick and NO dry
    const gr = makeGame(0)
    gr.rack = 3
    gr.events.length = 0
    step(gr, { f: true })
    ok(gr.events.some((e) => e.type === 'oilpop') && !gr.events.some((e) => e.type === 'rackdry'), 'a live road oil pull booked a dry — the refusal fired when there was none')
}

    // the run has teeth: a passive driver (cold wheel, cold trigger) dies.
    // Deterministic — the sim never rolls a die, so this pin is a number.
    {
        const g = makeGame(rivIdx)
        let deaths = 0
        for (let t = 0; t < riv.ticks + 200 && !g.end; t++) {
            step(g, {})
            deaths += g.events.filter((e) => e.type === 'death').length
            g.events.length = 0
        }
        ok(deaths >= 1, 'intermission two killed NOBODY with the wheel cold — "dodge, shoot, reach the end" is theatre without teeth')
    }
}

// --------------------------------------------------------- the campaign run ----
section('THE CAMPAIGN (autopilot = attract demo) + LEDGER')
const t0 = Date.now()
let ledger = 0
let facKills = 0
let riverKills = 0
let launches = 0
const clears = []
const FAC_KINDS = new Set(Object.keys(FAC_TYPES))
const RIVER_KINDS = new Set(['mine', 'patrol'])
const r = plan({
    onEvent: (e) => {
        if (e.type === 'kill' || e.type === 'crate' || e.type === 'dist' || e.type === 'stageclear') ledger += e.pts
        if (e.type === 'stageclear') clears.push(e.stage)
        if (e.type === 'kill' && FAC_KINDS.has(e.kind)) facKills++
        if (e.type === 'kill' && RIVER_KINDS.has(e.kind)) riverKills++
        if (e.type === 'launch') launches++
    },
})
const solveMs = Date.now() - t0
ok(r.ok, `the autopilot did not clear the campaign: loop=${r.game.loop} end=${r.game.end} stage=${r.game.stage}`)
ok(solveMs < 40000, `solve took ${solveMs}ms — the gate must stay seconds`)
ok(r.receipts.kills >= 12, `only ${r.receipts.kills} kills — the highway did not really fight back`)
ok(r.receipts.missilesFired >= 1, 'the proven run fired ZERO missiles — the slack rule would be vacuous')
ok(r.receipts.crates >= 1, 'the proven run caught no crate — the Supporter is theatre')
ok(r.game.score === ledger, `score ledger lies: score says ${r.game.score}, events say ${ledger}`)
// the full loop (#7242 stage 4): the win is no longer the end of the run —
// the last stage's clear books the MISSION COMPLETE beat exactly once, and
// the mission loops back to the first road inside the same credit: score
// carries (the ledger above recomputes it across the beat) and lives carry
// (start lives minus booked deaths — the beat spends nothing)
ok(r.game.loop === 1 && r.game.stage === 0 && r.receipts.missionCompletes === 1,
    `the campaign ended at loop=${r.game.loop} stage=${r.game.stage} with ${r.receipts.missionCompletes} beat(s) — the last stage's clear must book the MISSION COMPLETE beat exactly once, then loop to the first road`)
ok(r.game.lives === CFG.life - r.receipts.deaths, `lives do not carry across the beat: ${r.game.lives} left after ${r.receipts.deaths} death(s) of ${CFG.life}`)
// the campaign passes THROUGH the factory AND intermission two: the
// intermissions are not skipped by the proven run, the autopilot actually
// shoots the line, and the car actually becomes a boat on the river
{
    const facIdx = STAGES.findIndex((s) => s.kind === 'factory')
    const rivIdx = STAGES.findIndex((s) => s.kind === 'river')
    ok(clears.includes(facIdx), `the proven run never cleared the factory intermission (clears: ${clears.join(',')})`)
    ok(clears.includes(rivIdx), `the proven run never cleared intermission two (clears: ${clears.join(',')})`)
    ok(clears.length === STAGES.length, `the campaign booked ${clears.length} stage clears across ${STAGES.length} stages`)
    ok(facKills >= 5, `the autopilot destroyed only ${facKills} factory weapons — the line was not really shot`)
    ok(riverKills >= 3, `the autopilot destroyed only ${riverKills} river threats — the run was not really fought`)
    ok(launches >= 1, 'the proven run never launched — the car stayed a car on the river')
}

// loop 1 AND loop 2 are winnable end to end (#7242 stage 4; deepened river
// #7368; the loop-2 bar #7387): the proven autopilot — which prices the REAL
// step(), ramp and deepening included, and now commits to its lane (#7387) —
// clears loop 1's FULL chain (the deepened road, the factory breather, the
// second road, the bridge and the deepened river) AND loop 2's saturated
// chain, where the 1700-heli's bomb cascade at ramp 1.2 killed the first
// autopilot, with the same wheel and trigger it used on loop 0, and ZERO
// deaths. A clone: r.game stays untouched for the determinism replay below.
{
    const g = structuredClone(r.game)
    const mem = {}
    let deaths = 0
    const cleared = new Set()
    let riverCleared = false, river2Cleared = false
    for (let t = 0; t < 26000 && !river2Cleared; t++) {
        step(g, decide(g, mem))
        for (const e of g.events) {
            if (e.type === 'death') deaths++
            if (e.type === 'stageclear') cleared.add(e.stage)
            if (e.type === 'stageclear' && e.stage === 3) {
                if (g.loop === 1) riverCleared = true
                if (g.loop === 2) river2Cleared = true
            }
        }
        g.events.length = 0
        if (g.end) break
    }
    ok(riverCleared && river2Cleared && deaths === 0 && !g.end,
        `loop 1/2 is not winnable: ${g.end ? `the run ended (${g.end})` : deaths ? `the proven autopilot died ${deaths}×` : !riverCleared ? `loop 1's deepened river was never cleared` : `loop 2's saturated river was never cleared`} — the deepening must stay inside the autopilot's answer`)
    ok(cleared.has(0) && cleared.has(1) && cleared.has(2) && cleared.has(3),
        `loop 1 did not clear every stage before the river: cleared [${[...cleared].sort().join(', ')}]`)
}

// ---------------------------------------------------------------- determinism ----
section('DETERMINISM (the attract replay is not theatre)')
{
    const g = makeGame(0)
    for (const inp of r.script) step(g, inp)
    ok(g.score === r.game.score && g.tick === r.game.tick, 'replay diverged from the proven run')
    // drop a fire and compare FIVE TICKS LATER, while the missing bullet is
    // still airborne. Comparing only the end of the run proves nothing: a
    // shot that missed everything reconverges, and that is not a bug.
    const g2 = makeGame(0)
    const g3 = makeGame(0)
    const j = r.script.findIndex((i) => i.f)
    ok(j > 0, 'winning script never fired the gun — tamper probe cannot run')
    for (let k = 0; k < j + 5 && k < r.script.length; k++) {
        step(g3, r.script[k])
        step(g2, k === j ? { ...r.script[k], f: false } : r.script[k])
    }
    ok(stateHash(g2) !== stateHash(g3), 'dropping one fire left no bullet missing — the sim ignores bullets')
}

// ------------------------------------------------------------------ slack rule ----
section('SLACK RULE (fewer supplies, same win — or the goods were theatre)')
{
    const base = r.receipts.missilesFired
    for (const tax of [1, 2, 3]) {
        const rs = plan({ missileTax: tax })
        ok(rs.ok, `ZERO SLACK — with the Supporter carrying ${3 - tax} missiles per crate the campaign dies before the beat (end=${rs.game.end}, loop=${rs.game.loop})`)
        ok(rs.receipts.missilesFired < base || tax === 3, `tax=${tax} fired the same ${rs.receipts.missilesFired} missiles — the tax was not paid`)
    }
    const rl = plan({ lives: 2 })
    ok(rl.ok, 'ZERO SLACK — the campaign cannot survive one fewer life')
}

// ------------------------------------------------------------ rules honesty ----
section('RULES THE ARCADE PROMISED')
{
    // the gun can NEVER touch the boat — that is what the missiles are for
    const g = makeGame(0)
    g.player.x = ROAD_R - 8
    for (let t = 0; t < 400; t++) step(g, { f: true })
    ok(!g.events.some((e) => e.type === 'kill' && e.kind === 'boat'), 'a ROAD bullet killed the boat — the river is not the road')
    // a missile can
    {
        const g2 = makeGame(0)
        g2.missiles = 5
        g2.player.x = ROAD_R - 10
        let killed = false
        for (let t = 0; t < 900 && !killed; t++) {
            g2.player.invuln = 99
            g2.player.spin = 0
            g2.oils.length = 0
            g2.ents.length = 0   // aim test, not a duel: the missile homes on the NEAREST car,
            // and a laker 2 px closer steals every salvo (which is correct behavior —
            // and was exactly why this probe once "failed" against a working missile)
            const boat = g2.boat
            step(g2, { m: boat.state === 'run' && boat.y > 40 && boat.y < 150 && t % 20 === 0 })
            killed = g2.events.some((e) => e.type === 'kill' && e.kind === 'boat')
            g2.events.length = 0
        }
        ok(killed, 'a missile never killed the boat either — the river is simply unreachable')
        // and it comes back for more
        let back = false
        for (let t = 0; t < 700 && !back; t++) { step(g2, {}); back = g2.events.some((e) => e.type === 'boatback'); g2.events.length = 0 }
        ok(back, 'the boat stayed dead — the river emptied forever')
    }
    // oil spins, once per slick
    {
        const g3 = makeGame(0)
        g3.player.invuln = 0
        g3.oils.push({ x: g3.player.x, y: PY - 30, w: 38, vy: CFG.scroll, hit: false })
        let spins = 0
        for (let t = 0; t < 80; t++) { step(g3, {}); spins += g3.events.filter((e) => e.type === 'spin').length; g3.events.length = 0 }
        ok(spins === 1, `one slick caused ${spins} spins — a slick must grab once, not re-grab`)
        ok(g3.player.spin === 0, 'the spin never ended — no recovery from oil')
    }
    // the gun overheats and then will NOT fire until it cools
    {
        const g4 = makeGame(0)
        let hot = false
        for (let t = 0; t < 400 && !hot; t++) { step(g4, { f: true }); hot = g4.events.some((e) => e.type === 'overheat'); g4.events.length = 0 }
        ok(hot, '400 held-down trigger ticks and the gun never overheated — heat is theatre')
        let shots = 0
        for (let t = 0; t < 50; t++) { const n = g4.shots.length; step(g4, { f: true }); if (g4.shots.length > n) shots++; g4.events.length = 0 }
        ok(shots === 0, `it fired ${shots} times while the lockout ran — overheat is theatre`)
        for (let t = 0; t < 250; t++) step(g4, {})
        const n = g4.shots.length
        for (let t = 0; t < 20; t++) step(g4, { f: true })
        ok(g4.shots.length > n, 'the gun never recovered after cooling — overheat is a death sentence, not a pause')
    }
    // grass kills slowly; the wall kills now
    {
        const g5 = makeGame(0)
        g5.player.x = ROAD_L - 6
        let died = ''
        for (let t = 0; t < CFG.offMax + 40; t++) {
            step(g5, {})
            const d = g5.events.find((e) => e.type === 'death')
            if (d) { died = d.why; break }
            g5.events.length = 0
        }
        ok(died === 'offroad', `grass did not eventually kill the car (died: ${died || 'never'})`)
        const g6 = makeGame(0)
        g6.player.invuln = 0
        g6.player.x = ROAD_L - 14
        step(g6, {})
        ok(g6.player.dead > 0, 'the wall let a car drive through it')
    }
    // the sweeper shoves instead of killing
    {
        const g7 = makeGame(0)
        g7.player.invuln = 0
        const x0 = g7.player.x
        g7.ents.push({ id: 'mut-sweep', type: 'sweeper', x: x0 - 12, y: PY, vy: 1.0, t: 0, hp: 3, state: 'run', push: 1 })
        step(g7, {})
        ok(g7.player.dead === 0 && g7.player.x > x0, 'the sweeper did not shove (or killed) — it is a plow, not a wall')
    }
    // the bonus car pays 2000 and only once
    {
        const g8 = makeGame(0)
        g8.stageT = STAGES[0].ticks - 2
        let pts = 0
        for (let t = 0; t < STAGES[0].ticks; t++) {
            g8.player.invuln = 99
            g8.player.x = g8.bonusAlive ? g8.bonusX : 112
            step(g8, { f: true })
            for (const e of g8.events) if (e.kind === 'bonus') pts += e.pts
            g8.events.length = 0
        }
        ok(pts === 0 || pts === CFG.points.bonus, `bonus car paid ${pts} — one crossing pays 0 or exactly 2000, twice is a bug`)
    }
    // deaths book nothing: a kill credited to its victim would lie in the ledger
    {
        const g9 = makeGame(0)
        g9.player.invuln = 0
        g9.ents.push({ id: 'mut-kill', type: 'killer', x: g9.player.x, y: PY, vy: 0.3, t: 1, hp: 1, state: 'run', fire: 9999 })
        step(g9, {})
        ok(!g9.events.some((e) => e.type === 'kill'), 'the car that ran you over was credited as YOUR kill')
    }
}

// ------------------------------------------------------------- the rack ----
// #7242 stage 1: the weapon rack — vulcan / missiles / smoke / oil, each
// with its own ammo. Every pin reads BEHAVIOR (displacement, spin duration,
// annihilation), never the event alone — the README's two probe lessons.
section('THE RACK (stage 1 of #7242: vulcan / missiles / smoke / oil)')
{
    // the rack starts on the vulcan and the w edge walks it and wraps
    const g = makeGame(0)
    ok(g.rack === 0, 'the rack does not start on the vulcan — the proven campaign would not be byte-identical')
    const walked = []
    for (let i = 0; i < 5; i++) { step(g, { w: 1 }); walked.push(g.rack); g.events.length = 0 }
    ok(walked.join(',') === '1,2,3,0,1', `the rack walked ${walked.join(',')} — expected 1,2,3,0,1`)
    // absolute select (the HUD tap) lands and books
    const g1 = makeGame(0)
    step(g1, { rk: 2 })
    ok(g1.rack === 2 && g1.events.some((e) => e.type === 'rack'), 'rk select did not land the rack')
    // the trigger fires the SELECTED weapon — oil drops a slick, the ammo
    // moves, and an empty rack drops nothing (the limit is not theatre)
    const g2 = makeGame(0)
    g2.rack = 3
    step(g2, { f: true })
    ok(g2.oils.some((o) => o.mine) && g2.oilAmmo === CFG.oilStart - 1, 'the oil rack did not drop a slick / move the ammo')
    g2.oilAmmo = 0
    const n2 = g2.oils.length
    step(g2, { f: true })
    ok(g2.oils.length === n2, 'an empty oil rack still dropped slicks — the limit is theatre')
    // the missile rack fires on the trigger and spends the warhead
    const g3 = makeGame(0)
    g3.rack = 1; g3.missiles = 2
    step(g3, { f: true })
    ok(g3.missilesFly.length === 1 && g3.missiles === 1, 'the missile rack did not fire on the trigger')
    // SMOKE: a cloud annihilates enemy fire aimed at the car — and without
    // the cloud the same shot kills (the control is the smoke, not luck)
    const shotAtCar = (gg) => { gg.eshots.push({ x: gg.player.x, y: PY - 60, vx: 0, vy: 2.5 }) }
    const g4 = makeGame(0)
    g4.rack = 2; g4.player.invuln = 0
    step(g4, { f: true })
    ok(g4.smokes.length === 1 && g4.smoke === CFG.smokeStart - 1, 'the smoke rack did not lay a cloud / move the ammo')
    shotAtCar(g4)
    let smoked = false, died4 = false
    for (let t = 0; t < 60; t++) { step(g4, {}); if (g4.events.some((e) => e.type === 'smoked')) smoked = true; if (g4.events.some((e) => e.type === 'death')) died4 = true; g4.events.length = 0 }
    ok(smoked && !died4, `smoke did not annihilate the shot aimed at the car (smoked=${smoked} died=${died4})`)
    const g5 = makeGame(0)
    g5.smoke = 0; g5.player.invuln = 0
    shotAtCar(g5)
    let died5 = false
    for (let t = 0; t < 60; t++) { step(g5, {}); if (g5.events.some((e) => e.type === 'death')) died5 = true; g5.events.length = 0 }
    ok(died5, 'without smoke the shot did not kill — the smoke control is rigged')
    // YOUR oil vs the road: one grab per slick, and the spin DURATION is
    // the stolen control (an event alone would survive a spin=0 mutant)
    const g6 = makeGame(0)
    g6.player.invuln = 99
    g6.ents.push({ id: 'rack-oil', type: 'rambler', x: g6.player.x, y: PY + 40, vy: 0, t: 0, hp: 1, state: 'run' })
    g6.rack = 3
    step(g6, { f: true })
    let ospins = 0, spunTicks = 0
    for (let t = 0; t < 60; t++) {
        step(g6, {})
        ospins += g6.events.filter((e) => e.type === 'ospin').length
        if (g6.ents[0] && g6.ents[0].spin > 0) spunTicks++
        g6.events.length = 0
    }
    ok(ospins === 1 && spunTicks >= CFG.enemySpin - 4, `your oil spun the interceptor ${ospins}x for ${spunTicks} ticks — once per slick, control stolen for the full spin`)
    // your own slick is never a trap for yourself
    const g7 = makeGame(0)
    g7.player.invuln = 0
    g7.oils.push({ x: g7.player.x, y: PY, w: 38, vy: 0, hit: false, mine: true })
    for (let t = 0; t < 10; t++) step(g7, {})
    ok(g7.player.spin === 0, 'the player spun on their OWN oil — the rack oil is not a trap for yourself')
    // the black interceptor PITTES: alongside, it shoves toward the nearest
    // verge — displacement, not just the event
    const g8 = makeGame(0)
    g8.player.invuln = 99
    g8.player.x = 130                       // right of centre: the pit points at the right verge
    g8.ents.push({ id: 'rack-pit', type: 'rambler', x: 130, y: PY, vy: 0, t: 0, hp: 1, state: 'run' })
    const x0 = g8.player.x
    let pitEv = false
    for (let t = 0; t < 20; t++) { step(g8, {}); if (g8.events.some((e) => e.type === 'pit')) pitEv = true; g8.events.length = 0 }
    ok(g8.player.x > x0 + CFG.pitPush * 12 && pitEv, `the interceptor did not pit (x ${x0} -> ${g8.player.x.toFixed(1)} in 20 ticks, pit event ${pitEv})`)
    // crates resupply the rack (the economy, not a one-shot)
    const g9 = makeGame(0)
    g9.smoke = 0; g9.oilAmmo = 0
    g9.crates.push({ kind: 'smoke', x: g9.player.x, y: PY, vy: 0 })
    g9.crates.push({ kind: 'oil', x: g9.player.x, y: PY, vy: 0 })
    step(g9, {})
    ok(g9.smoke === 2 && g9.oilAmmo === 2, 'the smoke/oil crates did not resupply the rack')
    // the legacy missile button BYPASSES the rack — the proven campaign's
    // path stays byte-identical no matter where the rack points
    const g10 = makeGame(0)
    g10.rack = 2; g10.missiles = 2
    step(g10, { m: true })
    ok(g10.missilesFly.length === 1 && g10.missiles === 1 && g10.smokes.length === 0, 'the legacy m path changed — the campaign is no longer byte-identical')
    // the rack fires on an INTERVAL: a held trigger is a rhythm, not a
    // magazine dump (the browser probe caught the dump first), and the rack
    // re-fires once the interval elapses
    const pops = (gg) => { const n = gg.events.filter((e) => e.type === 'oilpop').length; gg.events.length = 0; return n }
    const g11 = makeGame(0)
    g11.rack = 3
    let fired = 0
    for (let t = 0; t < 10; t++) { step(g11, { f: true }); fired += pops(g11) }
    ok(fired === 1 && g11.oilAmmo === CFG.oilStart - 1, `a held trigger fired ${fired} oil shots in 10 ticks — the rack needs a fire interval`)
    for (let t = 0; t < CFG.rackCd + 4; t++) { step(g11, { f: true }); fired += pops(g11) }
    ok(fired === 2, `the rack fired ${fired} times across the interval — it must re-fire once, not dump again`)
}

// ------------------------------------------------------------------ mutations ----
if (MUT) {
    section('MUTATIONS — each MUST turn an honest check red')
    const BONUS0 = CFG.points.bonus
    const spinProbe = () => {
        const g = makeGame(0)
        g.player.invuln = 0
        g.oils.push({ x: g.player.x, y: PY - 30, w: 38, vy: CFG.scroll, hit: false })
        for (let t = 0; t < 80; t++) {
            step(g, {})
            // the EVENT alone would survive a spin=0 mutant — the spin
            // DURATION is the control that was stolen
            const e = g.events.find((e) => e.type === 'spin')
            if (e && g.player.spin > 0) return true
            g.events.length = 0
        }
        return false
    }
    const heatProbe = () => {
        const g = makeGame(0)
        for (let t = 0; t < 400; t++) { step(g, { f: true }); if (g.events.some((e) => e.type === 'overheat')) return true; g.events.length = 0 }
        return false
    }
    const recoverProbe = () => {
        const g = makeGame(0)
        for (let t = 0; t < 400; t++) { g.player.invuln = 99; step(g, { f: true }) }
        for (let t = 0; t < 250; t++) { g.player.invuln = 99; step(g, {}) }
        const n = g.shots.length
        for (let t = 0; t < 40; t++) { g.player.invuln = 99; step(g, { f: true }) }
        // one sputtering shot through a re-lock is NOT recovery: heat must
        // actually fall, which buys the sustained burst of a real cooldown
        return g.shots.length - n >= 2
    }
    const grassProbe = () => {
        const g = makeGame(0)
        g.player.x = ROAD_L - 6
        for (let t = 0; t < 400; t++) { step(g, {}); if (g.events.some((e) => e.type === 'death')) return true; g.events.length = 0 }
        return false
    }
    const boatProbe = () => {
        const g = makeGame(0)
        let f = 0
        for (let t = 0; t < 900; t++) { step(g, {}); f += g.events.filter((e) => e.type === 'boatfire').length; g.events.length = 0 }
        return f > 0
    }
    const bonusProbe = () => {
        const g = makeGame(0)
        g.stageT = STAGES[0].ticks - 2
        let pts = 0
        for (let t = 0; t < 400; t++) { g.player.x = g.bonusAlive ? g.bonusX : 112; step(g, { f: true }); for (const e of g.events) if (e.kind === 'bonus') pts += e.pts; g.events.length = 0 }
        return pts === 0 || pts === BONUS0
    }
    const tryMut = (name, apply, probe, expect = true) => {
        const base = probe()
        ok(base === expect, `mutation harness broken: baseline for '${name}' is not the expected ${expect}`)
        const save = apply()
        const v = probe()
        for (const k of Object.keys(save)) {
            if (save[k] && typeof save[k] === 'object') CFG.points[k] = save[k].points
            else CFG[k] = save[k]
        }
        console.log(`  mut ${name}: ${v === expect ? 'SURVIVED (BAD)' : 'caught by the audit'}`)
        ok(v !== expect, `${name} SURVIVED — a check stopped touching this rule`)
    }
    const flat = (patch) => () => { const save = {}; for (const k of Object.keys(patch)) { save[k] = CFG[k]; CFG[k] = patch[k] } return save }
    tryMut('spin=0 (oil is floor polish)', flat({ spin: 0 }), spinProbe)
    tryMut('heatMax=inf (gun never overheats)', flat({ heatMax: 1e9 }), heatProbe)
    tryMut('heatCool=0 (gun stays dead)', flat({ heatCool: 0 }), recoverProbe)
    tryMut('offMax=inf (grass is pavement)', flat({ offMax: 1e9 }), grassProbe)
    tryMut('boatFire=inf (the river goes quiet)', flat({ boatFire: 100000 }), boatProbe)
    tryMut('bonus=10 (double-dipping pays)', () => { const save = { points: CFG.points.bonus }; CFG.points.bonus = 10; return save }, bonusProbe)
    // #7242 stage 1: the rack's three new rules each get a mutant that must
    // turn an honest check red — the cloud that decorates, oil that polishes
    // the floor, interceptors that only ram.
    const smokeProbe = () => {
        const g = makeGame(0)
        g.rack = 2; g.player.invuln = 0
        step(g, { f: true })
        if (g.smokes.length === 0) return false
        g.eshots.push({ x: g.player.x, y: PY - 60, vx: 0, vy: 2.5 })
        for (let t = 0; t < 60; t++) { step(g, {}); if (g.events.some((e) => e.type === 'smoked')) return true; g.events.length = 0 }
        return false
    }
    const oilSpinProbe = () => {
        const g = makeGame(0)
        g.player.invuln = 99
        g.rack = 3
        g.ents.push({ id: 'mut-oilspin', type: 'rambler', x: g.player.x, y: PY + 40, vy: 0, t: 0, hp: 1, state: 'run' })
        step(g, { f: true })
        for (let t = 0; t < 60; t++) { step(g, {}); if (g.ents[0] && g.ents[0].spin > 0) return true; g.events.length = 0 }
        return false
    }
    const pitProbe = () => {
        const g = makeGame(0)
        g.player.invuln = 99
        g.player.x = 130
        g.ents.push({ id: 'mut-pit', type: 'rambler', x: 130, y: PY, vy: 0, t: 0, hp: 1, state: 'run' })
        const x0 = g.player.x
        for (let t = 0; t < 20; t++) { step(g, {}); g.events.length = 0 }
        return g.player.x > x0 + 8      // the DISPLACEMENT is the pit, not the event
    }
    tryMut('smokeR=0 (the cloud is decoration)', flat({ smokeR: 0 }), smokeProbe)
    tryMut('enemySpin=0 (your oil is floor polish)', flat({ enemySpin: 0 }), oilSpinProbe)
    tryMut('pitPush=0 (interceptors only ram)', flat({ pitPush: 0 }), pitProbe)
    const dumpProbe = () => {
        const g = makeGame(0)
        g.rack = 3
        let fired = 0
        for (let t = 0; t < 10; t++) { step(g, { f: true }); fired += g.events.filter((e) => e.type === 'oilpop').length; g.events.length = 0 }
        return fired === 1
    }
    tryMut('rackCd=0 (the rack is a magazine dump)', flat({ rackCd: 0 }), dumpProbe)
    // #7242 stage 2: the factory's three load-bearing rules — the conveyor
    // moves, the gun can reach the line, the chute is at the END of it.
    const facIdxMut = STAGES.findIndex((s) => s.kind === 'factory')
    const lineProbe = () => {
        const g = makeGame(facIdxMut)
        for (let t = 0; t < STAGES[facIdxMut].events[0].t + 30; t++) step(g, {})
        const it = g.line[0]
        if (!it) return false
        const x0 = it.x
        for (let t = 0; t < 60; t++) step(g, {})
        // the DISPLACEMENT is the conveyor, not a 'moved' event
        return g.line.some((i) => i.id === it.id && i.x > x0 + 10)
    }
    tryMut('facLineV=0 (the conveyor is decoration)', flat({ facLineV: 0 }), lineProbe)
    const reachProbe = () => {
        const g = makeGame(facIdxMut)
        for (let t = 0; t < STAGES[facIdxMut].events[0].t + 5; t++) step(g, {})
        const it = g.line[0]
        if (!it) return false
        let killed = false
        for (let t = 0; t < 400 && !killed; t++) {
            if (it.state === 'run') g.player.x = it.x
            g.player.invuln = 99
            step(g, { f: it.state === 'run' })
            killed = g.events.some((e) => e.type === 'kill' && e.kind === it.type)
            g.events.length = 0
        }
        return killed
    }
    tryMut('facLineY=400 (the line is out of gun reach)', flat({ facLineY: 400 }), reachProbe)
    const shipProbe = () => {
        const g = makeGame(facIdxMut)
        let ships = 0
        for (let t = 0; t < 200; t++) { step(g, {}); ships += g.events.filter((e) => e.type === 'ship').length; g.events.length = 0 }
        return ships === 0   // baseline: the first weapon cannot reach the chute in 200 ticks
    }
    tryMut('facShipX=0 (everything ships the instant it spawns)', flat({ facShipX: 0 }), shipProbe)
    // #7242 stage 3: intermission two's load-bearing rules — the rubble
    // actually falls, the patrol boats actually shoot, the launch actually
    // comes before the end.
    const rivIdxMut = STAGES.findIndex((s) => s.kind === 'river')
    const rubbleProbe = () => {
        const g = makeGame(rivIdxMut)
        for (let t = 0; t < 400; t++) { g.player.invuln = 99; step(g, {}) }
        // the DISPLACEMENT is the fall: rubble must reach the driving row
        return g.ents.some((e) => e.type === 'rubble' && e.y > PY - 30)
    }
    tryMut('rubbleV=0 (the bridge never falls)', flat({ rubbleV: 0 }), rubbleProbe)
    const patrolFireProbe = () => {
        const g = makeGame(rivIdxMut)
        g.stageT = STAGES[rivIdxMut].bridgeTicks + 1
        g.spawnIdx = STAGES[rivIdxMut].events.length
        g.player.invuln = 99
        g.ents.push({ id: 'mut-patrolfire', type: 'patrol', x: 112, y: -20, vy: 4.4, t: 0, hp: 2, state: 'run', fire: CFG.patrolFire })
        let fires = 0
        for (let t = 0; t < 60; t++) { step(g, {}); fires += g.events.filter((e) => e.type === 'patrolfire').length; g.events.length = 0 }
        return fires >= 1
    }
    tryMut('patrolFire=inf (the river goes quiet)', flat({ patrolFire: 1e9 }), patrolFireProbe)
    // the launch must come BEFORE the end — a stage-data mutant needs its own
    // save/restore (tryMut's flat() only patches CFG)
    {
        const riv = STAGES[rivIdxMut]
        const save = riv.bridgeTicks
        const launchProbe = () => {
            const g = makeGame(rivIdxMut)
            let launches = 0, launchTick = -1
            for (let t = 0; t < riv.ticks + 60 && !g.end; t++) {
                g.player.invuln = 99
                step(g, {})
                for (const e of g.events) if (e.type === 'launch') { launches++; launchTick = g.stageT }
                g.events.length = 0
            }
            // the river run must EXIST before the clock ends it: the launch
            // books at bridgeTicks, strictly inside the stage
            return launches === 1 && launchTick < riv.ticks - 60
        }
        const base = launchProbe()
        ok(base === true, `mutation harness broken: baseline for 'bridgeTicks=ticks' is not the expected true`)
        riv.bridgeTicks = riv.ticks
        const v = launchProbe()
        riv.bridgeTicks = save
        console.log(`  mut bridgeTicks=ticks (the launch never comes): ${v === true ? 'SURVIVED (BAD)' : 'caught by the audit'}`)
        ok(v !== true, 'bridgeTicks=ticks SURVIVED — a check stopped touching the launch')
    }
    // #7242 stage 4: the loop laws each get a mutant that must turn an honest
    // check red — a ramp that never wakes, a ramp that never caps, and a beat
    // you can blink through (the beat is a beat: ~5 s on the world clock).
    const rampProbe = () => {
        const g0 = makeGame(0)
        g0.stageT = 59
        step(g0, {})
        const g1 = makeGame(0)
        g1.loop = 1
        g1.stageT = 59
        step(g1, {})
        return g0.ents.length > 0 && g1.ents.length > 0 && g1.ents[0].vy > g0.ents[0].vy
    }
    tryMut('loopRamp=0 (the loop never wakes)', flat({ loopRamp: 0 }), rampProbe)
    const capProbe = () => {
        const g5 = makeGame(0)
        g5.loop = 5
        g5.stageT = 59
        step(g5, {})
        const g10 = makeGame(0)
        g10.loop = 10
        g10.stageT = 59
        step(g10, {})
        return g5.ents.length > 0 && g10.ents.length > 0 && g10.ents[0].vy === g5.ents[0].vy
    }
    tryMut('loopRampMax=inf (the ramp never caps)', flat({ loopRampMax: 1e9 }), capProbe)
    const beatProbe = () => {
        const g = makeGame(STAGES.length - 1)
        g.stageT = STAGES[g.stage].ticks - 2
        let beat = 0
        let saw = false
        for (let t = 0; t < 500; t++) {
            step(g, {})
            if (g.phase === 'mission') { saw = true; beat++ }
            else if (saw) return beat >= 100
        }
        return false
    }
    tryMut('missionTicks=0 (the beat is not a beat)', flat({ missionTicks: 0 }), beatProbe)
    // #7343: the deepening itself gets a mutant — a road that never deepens
    // IS the speed-only ramp the gap flagged. #7368 extends it to the river:
    // the roads AND the river must deepen, or the ramp is still speed-only.
    // The probe counts SPAWNS (entity ids booked over the stage clock), not
    // table lengths: a probe that reads data instead of behavior survives
    // exactly the bug it is supposed to catch (the README's own lesson).
    const deepenProbe = () => {
        const count = (stage, loop) => {
            const g = makeGame(stage, loop)
            const seen = new Set()
            for (let t = 0; t < STAGES[stage].ticks + 300; t++) {
                g.player.invuln = 99
                step(g, {})
                for (const e of g.ents) seen.add(e.id)
                g.events.length = 0
            }
            return seen.size
        }
        return count(0, 1) > count(0, 0) && count(3, 1) > count(3, 0)
    }
    tryMut('rosterDeepen=0 (the roads and river never deepen)', flat({ rosterDeepen: 0 }), deepenProbe)
}

// #4198 (ART.md bar 3): the oil slick is glossy oil, not a pothole. Pinned at
// source level like the pacman hem (#4193 law): the sheen must ride the WORLD tick
// (pause freezes mid-shimmer, replays match hash for hash), stay clipped inside the
// slick, and stay all-dark — a glowing slick would read as road, the very misread
// this pass fixes.
// #6671 (ART.md bar 1, one pixel language): the slick is INK, not a vector — the
// silhouette and its clip are integer row spans of the ellipse, so no hazard carries
// an anti-aliased edge on the 1:1 pixel frame.
{
    const idx = fs.readFileSync(new URL('../src/games/SpyHunter/index.jsx', import.meta.url), 'utf8')
    ok(/const drift = Math\.floor\(gs\.tick \/ 9\)/.test(idx), 'the oil sheen shimmers off the WORLD tick, not wall time (#4198)')
    ok(!/ctx\.ellipse\(/.test(idx), 'no vector ellipse anywhere in the play draw — the slick is pixel row spans (#6671)')
    const oilBlock = idx.slice(idx.indexOf('for (const o of gs.oils)'), idx.indexOf('// boats'))
    ok(/ctx\.fillRect\(cx - span \/ 2, cy \+ dy, span, 1\)/.test(oilBlock), 'the slick body is integer row spans of the ellipse (#6671)')
    ok(/ctx\.rect\(cx - span \/ 2, cy \+ dy, span, 1\)/.test(oilBlock), 'the sheen clip is integer row spans of the inner ellipse (#6671)')
    const order = ['ctx.save()', 'ctx.clip()', 'Math.max(4, o.w >> 2), 1)', 'ctx.restore()'].map((m) => oilBlock.indexOf(m))
    ok(order.every((i) => i >= 0) && order[0] < order[1] && order[1] < order[2] && order[2] < order[3], `oil draw order save<clip<glint<restore, got ${order.join('<')} (#4198)`)
    const sheen = idx.match(/const OIL_SHEEN = \[([^\]]+)\]/)
    const cols = sheen ? [...sheen[1].matchAll(/#([0-9a-f]{6})/g)].map((m) => m[1]) : []
    ok(cols.length >= 4, `OIL_SHEEN has ${cols.length} colors — need >= 4 for an iridescent sheen (#4198)`)
    const dark = cols.length > 0 && cols.every((c) => [0, 1, 2].every((i) => parseInt(c.slice(i * 2, i * 2 + 2), 16) < 0x60))
    ok(dark, 'an OIL_SHEEN color is too bright — the slick must still read as oil (#4198)')
}

console.log(`\nhuntercheck: ${pass}/${pass + fails.length} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
fails.forEach((f) => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
