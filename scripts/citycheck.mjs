// SIMCITY-MIN — the Node gate. No browser, no dev server.
//
//   npm run citycheck              # audit + pins + proven runs + slack + stability
//   npm run citycheck -- --mutate  # re-break the load-bearing rules
//
// Sections: frozen Math.random · scenario audit · construction/economy pins
// (ROAD adjacency, power-along-roads, POP-IS-RES-ONLY, ledger to the dollar)
// · the tap path (cursor moves don't tick, taps queue, alerts survive)
// · disaster pins (scripted fire, dousing, spread determinism, tornado cut,
//   the smolder's year of lead time, the forecast's marked cell, the quake's
//   scattered fires — the aftermath the fire law owns)
// · doing nothing loses · the proven runs (the attract demo replays these)
// · the SLACK RULE (one fewer plant, one fewer station, one plant less cash)
// · the STABILITY/FUN stat harness (growth saturates, never explodes or
//   crashes — the economy must PLATEAU) · determinism · mutants.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { newCity, step, T, CFG, inB, stateHash, moveCursor, tapInbox, smolderingSeeds, fireForecasts, quakeWatch, INBOX_CAP } from '../src/games/SimCityMin/sim.js'
import { plan } from '../src/games/SimCityMin/planner.js'
import { SCEN, W, H } from '../src/games/SimCityMin/scen.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const MUT = process.argv.includes('--mutate')

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)
const idx = (x, y) => y * W + x

// ---------------------------------------------------------------- math is banned ----
section('MATH.RANDOM IS A SIM CRIME')
for (const f of ['sim.js', 'scen.js', 'planner.js']) {
    const raw = readFileSync(join(HERE, '../src/games/SimCityMin', f), 'utf8')
    const src = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    ok(!/Math\s*\.\s*random/.test(src), `${f} contains Math.random — the economy may never gamble`)
}
{
    const real = Math.random
    Math.random = () => { throw new Error('Math.random called during plan — the city is scripted') }
    let froze = false
    try { plan(2); froze = true } catch (e) { fails.push(`frozen random hit: ${e.message}`) }
    Math.random = real
    ok(froze, 'a full disaster-scenario plan runs with Math.random THROWN at the call site')
}

// ---------------------------------------------------------------- scenario audit ----
section('SCENARIO AUDIT')
{
    SCEN.forEach((S, i) => {
        ok(S.target > 0 && S.deadline > 15, `s${i}: nonsense target/deadline`)
        ok(S.funds >= 800, `s${i}: ${S.funds} start funds cannot survive year one`)
        ok(S.map.length === H && S.map.every((r) => r.length === W), `s${i}: map is not ${H}x${W}`)
        for (const f of S.fires) {
            ok(inB(f.x, f.y) && f.year < S.deadline, `s${i}: fire ${JSON.stringify(f)} outside the game window`)
            ok(S.map[f.y][f.x] === '.', `s${i}: fire @${f.x},${f.y} lands on terrain, not a buildable cell`)
        }
        if (S.tornado) {
            ok(S.tornado.startYear + S.tornado.path.length <= S.deadline, `s${i}: tornado outlasts the deadline`)
            ok(S.tornado.path.every(([x, y]) => inB(x, y)), `s${i}: tornado leaves the map`)
        }
    })
    ok(SCEN.length === 3, `${SCEN.length} scenarios — three halls, like the arcade demands`)
}

// ------------------------------------------------------------- terrain texture ----
// #3887 — the look lives in the shell, so the shell gets source pins: the grain
// and ripple colours are named constants, and a mutant that flattens the
// terrain back to a spreadsheet reddens these lines (cityplay grades pixels).
section('TERRAIN TEXTURE (#3887)')
{
    const raw = readFileSync(join(HERE, '../src/games/SimCityMin/index.jsx'), 'utf8')
    ok(/const tileRand = \(x, y, k\)/.test(raw), 'tileRand — the per-tile grain hash — is gone')
    ok(raw.includes("'#182f19'") && raw.includes("'#2b5229'"), 'grass grain tones removed — the field is flat again')
    ok(raw.includes("'#2f6690'"), 'the river lost its ripple tone — water is flat again')
}

// ---------------------------------------------------- tornado presentation ----
// #6118 — the funnel the law always walked is drawn at last: the shell gets
// the same source pin the terrain got (#3887). The toast and the sweep were
// the whole performance — g.tornadoAt persisted for the active year and
// nothing rendered it. A mutant that drops the funnel back to an invisible
// toast reddens these lines; the PR carries the before/after pixels.
section('TORNADO PRESENTATION (#6118)')
{
    const raw = readFileSync(join(HERE, '../src/games/SimCityMin/index.jsx'), 'utf8')
    ok(/if \(gs\.tornadoAt\) \{/.test(raw), 'the funnel is gone — the tornado is an invisible toast again')
    ok(raw.includes("'#c8b89a'") && raw.includes("'#b3905e'") && raw.includes("'#8f7448'"), 'the funnel lost its dust-band tones')
    ok(/e\.type === 'tornado'[\s\S]{0,220}playFilteredNoise/.test(raw), 'the tornado lost its rumble bed')
    ok(/dustTk/.test(raw), 'the funnel lost its trailing dust')
}

// ----------------------------------------------------------- quake presentation (#6238)
// The toast is a pure function of gs.tick: one line per yearTick with a
// priority slot, so the year's warning can never be swallowed by a routine
// event in the same tick, and the strike line can never linger into the next
// year. The scar is the quake's own language — rubble, a broken block, a
// charred smear, a torn seam — the fire/flood look never leans on it. The
// per-lot burst is the earth speaking cell by cell.
section('QUAKE PRESENTATION (#6238)')
{
    const raw = readFileSync(join(HERE, '../src/games/SimCityMin/index.jsx'), 'utf8')
    ok(/const TOAST_TICKS = 150/.test(raw), 'the toast lifetime is gone — the line could outlive its year')
    ok(raw.includes('const resetToast'), 'resetToast is gone — the line can linger across modes')
    ok(raw.includes('prio > toastPrio') && raw.includes('toastPrio = 0'), 'the toast is not a priority-slot per yearTick anymore')
    ok(raw.includes('const say = (m, prio = 10)'), 'say() lost its default priority — every sayer is equal again')
    ok(/if \(c\.scar > 0\) \{/.test(raw), 'the scar branch is gone — collapsed lots are flat earth again')
    ok(raw.includes("'#4a4034'") && raw.includes("'#16120d'") && raw.includes("'#0f0d09'"), 'the scar lost its rubble/char/seam tones — the ground is undifferentiated')
    ok(/for \(const e of quakes\) burst\(/.test(raw), 'the per-lot earth burst is gone — the quake is silent in space')
}

// ------------------------------------------------------------- construction pins ----
section('ENGINE PINS')
{
    const g = newCity(0)
    step(g, { tool: T.RES, place: [5, 4] })
    ok(!!g.events.find((e) => e.type === 'deny' && e.why === 'NOROAD'), 'a zone with no road answered nothing, not NOROAD')
    step(g, { tool: T.ROAD, place: [5, 4] })
    ok(g.grid[idx(5, 4)].t === T.ROAD, 'a road on grass was refused')
    step(g, { tool: T.ROAD, place: [14, 10] })
    ok(!!g.events.find((e) => e.type === 'deny' && e.why === 'GROUND'), 'water accepted a road')
    step(g, { tool: T.RES, place: [5, 3] })
    ok(g.grid[idx(5, 3)].t === T.RES, 'a road-adjacent zone was refused')
    g.funds = 0
    step(g, { tool: T.ROAD, place: [6, 4] })
    ok(!!g.events.find((e) => e.type === 'deny' && e.why === 'BROKE'), 'a bankrupt city built anyway')

    // POWER: a zone two steps off the plant network goes dark once unpowered
    const p = newCity(0)
    for (let x = 4; x <= 20; x++) step(p, { tool: T.ROAD, place: [x, 8] })
    step(p, { tool: T.PLANT, place: [5, 7] })
    for (const x of [6, 8]) step(p, { tool: T.RES, place: [x, 9] })
    for (let t = 0; t < CFG.yearTicks * 10; t++) step(p, {})
    const litSome = p.grid.filter((c) => c.lit).length
    ok(litSome > 0, 'the seeded plant lit nothing at all')
    step(p, { tool: 'doze', place: [5, 7] })
    for (let t = 0; t < CFG.yearTicks * 3; t++) step(p, {})
    ok(p.grid[idx(6, 9)].lvl === 0 && p.grid[idx(8, 9)].lvl === 0,
        'zones stayed lit after the only plant was demolished — power is theatre')

    // POP IS RES ONLY — the original bug: commerce was counted as residents
    const c = newCity(0)
    for (let x = 4; x <= 8; x++) step(c, { tool: T.ROAD, place: [x, 8] })
    step(c, { tool: T.PLANT, place: [6, 7] })
    for (let x = 5; x <= 8; x++) step(c, { tool: T.COM, place: [x, 9] })
    for (const [x, y] of [[5, 7], [7, 7]]) step(c, { tool: T.IND, place: [x, y] })
    for (let t = 0; t < CFG.yearTicks * 4; t++) step(c, {})
    ok(c.pop === 0 && c.jobs > 0, `commerce and industry alone produced ${c.pop} residents / ${c.jobs} jobs — POP must count RES only`)
    ok(c.grid[idx(5, 7)].lvl > 0 && c.grid[idx(7, 7)].lvl > 0, 'powered industry next to a road never developed')

    // block-by-block: one level per cooldown at most. "Grew" is tracked as
    // a high-water mark: a scripted fire can reduce the fixture's lone tile
    // (it strikes the city where the city is, and one tile is a city), but
    // that tests disasters, not growth — the anti-vacuity pin is "it ever
    // rose", and the mechanic pin is "never more than one level a year".
    const b = newCity(0)
    step(b, { tool: T.ROAD, place: [6, 8] })
    step(b, { tool: T.PLANT, place: [6, 7] })
    step(b, { tool: T.IND, place: [7, 8] })
    let peak = 0, prev = 0, big = 0
    for (let t = 0; t < CFG.yearTicks * 14; t++) {
        step(b, {})
        if (b.events.find((e) => e.type === 'year')) {
            const lvl = b.grid[idx(7, 8)].lvl
            if (lvl - prev > 1) big++
            prev = lvl
            peak = Math.max(peak, lvl)
        }
    }
    ok(peak > 0, 'block-by-block fixture never grew at all — the pin was vacuous')
    ok(big === 0, 'a block jumped more than one level in a year — growth is not block-by-block')
}

// ---------------------------------------------------------------- the tap path ----
section('THE TAP PATH — the cursor is a brush, taps queue, alerts survive')
{
    // A cursor move is a BRUSH mutation, not a step: the clock, the year and
    // any alert already in flight must all survive it. (The old shell ran a
    // full step() per arrow press and spliced the events away before the UI
    // could hear them.)
    const g = newCity(0)
    g.events.push({ type: 'fire', x: 3, y: 3 })   // an alert in flight
    const t0 = g.tick, y0 = g.year
    moveCursor(g, -99, -99)
    ok(g.cursor.x === 0 && g.cursor.y === 0, `a fling to (-99,-99) left the brush at ${g.cursor.x},${g.cursor.y} — the walls are not there`)
    ok(g.tick === t0, `an arrow move advanced the clock ${t0} -> ${g.tick} — the cursor is a step, not a brush`)
    ok(g.year === y0, 'a cursor move ended a year')
    ok(g.events.length === 1 && g.events[0].type === 'fire', 'a cursor move ate the fire alert in flight')
    moveCursor(g, 99, 99)
    ok(g.cursor.x === W - 1 && g.cursor.y === H - 1, 'a fling to (+99,+99) walked through the east/south wall')

    // Two taps in one tick interval are TWO placements: the inbox digests one
    // request per step and the sim answers each one (the first lands, the
    // second on the same cell is refused — but neither is silently dropped).
    const c = newCity(0)
    step(c, { tool: T.ROAD, place: [11, 8] })
    const funds0 = c.funds
    tapInbox(c, 11, 9); tapInbox(c, 11, 9)   // a fast double tap
    step(c, { tool: T.RES })
    ok(c.grid[idx(11, 9)].t === T.RES, 'the first queued tap never placed')
    ok(c.funds === funds0 - CFG.cost.res, `the first tap charged ${funds0 - c.funds} (want ${CFG.cost.res})`)
    step(c, { tool: T.RES })
    const refused = c.events.find((e) => e.type === 'deny' && e.why === 'GROUND')
    ok(c.grid[idx(11, 9)].t === T.RES && !!refused, 'the second tap on an occupied cell was swallowed instead of refused')
    ok(c.funds === funds0 - CFG.cost.res, `the refused tap still charged money (${c.funds} vs ${funds0 - CFG.cost.res})`)
    step(c, {})
    ok(c.inbox.length === 0 && !c.events.some((e) => e.type === 'place' || e.type === 'deny'), 'a drained inbox still produces work')

    // #12850 — a tap carries the tool in hand AT PRESS TIME: the frame loop
    // re-stamps g.tool every frame, so a queued tap that outlives a tool
    // switch must still build what the player tapped. The scout's repro:
    // four road taps queued on bare grass, tool flipped to PLANT before the
    // inbox drains — under a consume-time read all four NOROAD-die (plants
    // need road adjacency) and nothing is built; stamped, the roads land one
    // per tick.
    const d = newCity(0)
    const spots = []
    for (let y = 0; y < H && spots.length < 4; y++) {
        for (let x = 0; x < W && spots.length < 4; x++) {
            if (d.grid[idx(x, y)].t === T.GRASS && !d.grid[idx(x, y)].burn) spots.push([x, y])
        }
    }
    const fundsD = d.funds
    for (const [sx, sy] of spots) tapInbox(d, sx, sy, T.ROAD)
    const built = []
    for (let k = 0; k < spots.length; k++) { step(d, { tool: T.PLANT }); built.push(...d.events.filter((e) => e.type === 'place').map((e) => e.t)) }
    ok(built.length === 4 && built.every((t) => t === T.ROAD),
        `road taps queued ahead of a PLANT switch built ${built.length ? built.join(',') : 'nothing'} — the taps lost their tool`)
    ok(spots.every(([sx, sy]) => d.grid[idx(sx, sy)].t === T.ROAD), 'the queued road taps never landed as roads')
    ok(d.funds === fundsD - 4 * CFG.cost.road, `the stamped road taps charged ${fundsD - d.funds} (want ${4 * CFG.cost.road})`)

    // the snapshot contract (#6211 × #12850): the inbox survives the wire —
    // structuredClone carries the stamped tool as-is; a JSON wire drops
    // undefined to null, so the nullish fallback still digests a legacy
    // unstamped tap with the tool in hand at consume time.
    const w = newCity(0)
    tapInbox(w, 11, 8, T.ROAD)
    tapInbox(w, 11, 9) // legacy: script-driven, unstamped
    const wire = JSON.parse(JSON.stringify({ inbox: w.inbox })).inbox
    ok(wire[0][2] === T.ROAD && wire[1].length === 2, 'a JSON wire mangled the inbox taps')
    const r2 = newCity(0)
    r2.inbox = wire
    step(r2, { tool: T.RES })
    ok(r2.grid[idx(11, 8)].t === T.ROAD, 'a wire-round-tripped stamped tap did not build its stamped tool')
    step(r2, { tool: T.RES })
    ok(r2.grid[idx(11, 9)].t === T.RES, 'a wire-round-tripped legacy tap did not fall back to the tool in hand')

    // the inbox is a queue with a cap, not a boolean: a burst of taps keeps
    // them all (up to the cap) and the state hash sees the backlog.
    const b = newCity(0)
    for (let i = 0; i < INBOX_CAP + 5; i++) tapInbox(b, 5, 4)
    ok(b.inbox.length === INBOX_CAP, `a ${INBOX_CAP + 5}-tap burst left ${b.inbox.length} queued — the cap is a lie`)
    ok(stateHash(b) !== stateHash(newCity(0)), 'stateHash ignores taps waiting in the inbox')
}

// ----------------------------------------------------------------- ledger audit ----
section('LEDGER CONSERVES TO THE DOLLAR')
{
    let years = 0
    for (const sc of [0, 1, 2]) {
        const r = plan(sc)
        const g2 = newCity(sc)
        let funds = g2.funds
        for (const inp of r.script) {
            step(g2, inp)
            const ev = g2.events.find((e) => e.type === 'year')
            if (ev) {
                years++
                ok(g2.funds === funds + ev.income - ev.expense - ev.spent, `s${sc} y${g2.year}: ledger break (${funds}+${ev.income}-${ev.expense}-${ev.spent} != ${g2.funds})`)
                funds = g2.funds
            }
        }
    }
    console.log(`  ..    ${years} year-ends balanced to the dollar`)
}

// ---------------------------------------------------------------- disaster pins ----
section('DISASTER PINS')
{
    // a scripted fire IGNITES a developed block (plants stand — they are
    // concrete), burns neighbours (deterministic mod), and a station within
    // radius DOUSES — unattended it must reach ash.
    const mk = (withStation) => {
        const g = newCity(1)
        for (let x = 4; x <= 18; x++) step(g, { tool: T.ROAD, place: [x, 12] })
        step(g, { tool: T.PLANT, place: [10, 11] })
        for (const [x, y] of [[9, 11], [11, 11], [12, 11]]) step(g, { tool: T.IND, place: [x, y] })
        for (const [x, y] of [[10, 13], [11, 13], [13, 13], [14, 11]]) step(g, { tool: T.RES, place: [x, y] })
        if (withStation) step(g, { tool: T.FIRE, place: [12, 13] })
        for (let t = 0; t < CFG.yearTicks * 16; t++) { step(g, {}); if (g.end) break }
        return g
    }
    const scarred = (g) => g.grid.filter((c) => c.scar > 0).length
    const burned = mk(false)
    const ashed = scarred(burned)
    ok(ashed > 0, `unattended fire scorched nothing — disaster mode is theatre`)

    // the SAME script with a station in dousing range: fewer cells scar
    const saved = mk(true)
    ok(scarred(saved) < ashed, `a guarded city took ${scarred(saved)} scars vs ${ashed} unguarded — dousing does nothing`)

    // spread is deterministic: two runs of the identical world burn identical cells
    const a = mk(false), b = mk(false)
    const scarOf = (g) => g.grid.map((c, i) => (c.scar ? i : '')).join(',')
    ok(scarOf(a) === scarOf(b), 'the same fire burned different cells twice — the spread rolls dice')

    // tornado: named path, fixed year; plants stand, a road cut UNLITS the far side
    const tn = newCity(2)
    const bY = SCEN[2].tornado.path[0][1]
    for (let x = 2; x <= 20; x++) step(tn, { tool: T.ROAD, place: [x, bY] })
    step(tn, { tool: T.PLANT, place: [8, bY - 1] })
    step(tn, { tool: T.RES, place: [19, bY - 1] })
    let eastLitBefore = false, eastLitAfter = null
    for (let t = 0; t < CFG.yearTicks * (SCEN[2].tornado.startYear + 4); t++) {
        step(tn, {})
        if (tn.year === SCEN[2].tornado.startYear - 1) eastLitBefore = tn.grid[idx(19, bY - 1)].lit
        if (tn.year === SCEN[2].tornado.startYear + 3) eastLitAfter = tn.grid[idx(19, bY - 1)].lit
    }
    ok(eastLitBefore === true, 'the far bank was never lit to begin with — the cut test is vacuous')
    ok(eastLitAfter === false, 'the tornado cut the corridor and the far bank stayed powered — power does not ride the road')

    // floods (#6062): the river's second signature disaster. A scripted surge
    // drowns DEVELOPED zones in the floodplain (cells touching water within
    // the seed's radius); roads and plants stand; a station's dousing range
    // covers the lots and the water answers neither; the same world twice
    // drowns the same cells. Placement is the counter — and the proven runs
    // never build in a floodplain, so no pin below may see a flood event.
    // The test city hugs RIVERBEND's north/east banks: road row y7, IND at
    // (14,8) (jobs — residents follow), two RES lots at (15,8)/(16,8) (the
    // (16,8) lot also earns the water bonus), a plant at (17,8), and a
    // station at (15,9) whose dousing range covers both lots.
    const floodCity = (withStation) => {
        const g = newCity(0)
        for (let x = 13; x <= 17; x++) step(g, { tool: T.ROAD, place: [x, 7] })
        step(g, { tool: T.IND, place: [14, 8] })
        step(g, { tool: T.RES, place: [15, 8] })
        step(g, { tool: T.RES, place: [16, 8] })
        step(g, { tool: T.PLANT, place: [17, 8] })
        step(g, { tool: T.ROAD, place: [14, 9] })
        if (withStation) step(g, { tool: T.FIRE, place: [15, 9] })
        return g
    }
    const runToYear = (g, yy) => { while (g.year < yy && !g.end) step(g, {}) }
    const F = SCEN[0].floods[0]
    const flooded = floodCity(true)
    runToYear(flooded, F.year - 1)
    // vacuity guard: the lots must be developed and lit BEFORE the surge
    ok(flooded.grid[idx(15, 8)].t === T.RES && flooded.grid[idx(15, 8)].lvl >= 1 && flooded.grid[idx(15, 8)].lit,
        'the flood test city never developed its riverbank lots — the drown test is vacuous')
    ok(flooded.grid[idx(16, 8)].t === T.RES && flooded.grid[idx(16, 8)].lvl >= 1,
        'the water-bonus lot never developed — the drown test is vacuous')
    const si = flooded.grid.findIndex((c) => c.t === T.FIRE)
    const sx = si % W, sy = (si - sx) / W
    ok(si >= 0 && Math.max(Math.abs(sx - 15), Math.abs(sy - 8)) <= CFG.fireRadius,
        'the station was never in dousing range of the lots — the no-answer test is vacuous')
    runToYear(flooded, F.year)
    const drownOf = (g) => g.grid.map((c, i) => (c.t === T.GRASS && c.scar > 0 ? i : null)).filter((i) => i !== null).join(',')
    ok(flooded.grid[idx(15, 8)].t === T.GRASS && flooded.grid[idx(15, 8)].scar > 0,
        'a developed riverbank lot stood through the surge — floods are theatre')
    ok(flooded.grid[idx(16, 8)].t === T.GRASS && flooded.grid[idx(16, 8)].scar > 0,
        'the water-bonus lot stood through the surge — the floodplain means nothing')
    ok(flooded.grid[idx(17, 8)].t === T.PLANT && flooded.grid[idx(14, 9)].t === T.ROAD && flooded.grid[idx(15, 9)].t === T.FIRE,
        'the surge washed away the corridor — plants, roads and stations stand (the fire laws)')
    ok(flooded.grid[idx(14, 8)].t === T.IND && flooded.grid[idx(14, 8)].lvl >= 1,
        'a lot inside the surge radius but away from water drowned — the floodplain is water contact, not radius alone')
    // no answer from infrastructure is proven ABOVE: the station's dousing
    // range covered both lots and the water drowned them anyway. The bare
    // city (no station) tells the other half of the rule — the surge only
    // drowns what STANDS: unguarded, the year-9 fire took the factory, the
    // jobless homes shrank to level 0, and the year-16 surge found a dead
    // riverbank with nothing to drown.
    const bare = floodCity(false)
    runToYear(bare, F.year)
    ok(bare.grid[idx(14, 8)].t === T.GRASS && bare.grid[idx(15, 8)].lvl === 0 && bare.grid[idx(16, 8)].lvl === 0,
        'the bare city did not follow the fire→jobs→shrink law — the comparison is meaningless')
    ok(drownOf(bare) === '', 'the surge drowned level-0 lots — the flood is a rule about developed riverbank lots, not a map eraser')
    // determinism: two runs of the identical world drown the identical cells
    const again = floodCity(true)
    runToYear(again, F.year)
    ok(drownOf(again) === drownOf(flooded), 'the same flood drowned different cells twice — the surge rolls dice')

    // ── THE SMOLDER (#6099) — a year of lead time before the seed strikes ──
    // Real stepping on a bare RIVERBEND (nothing developed: the seed duds at
    // its strike year and stays armed — the fire law's own dud rule). The
    // crackle fires exactly once, in the yearTick that makes f.year - 1, and
    // the derived smolder state opens the same year and outlives the dud.
    {
        const g = newCity(0)
        const F0 = SCEN[0].fires[0]
        let watch = 0, watchYear = -1, dudYear = -1, strikeYear = -1
        for (let t = 0; t < CFG.yearTicks * (F0.year + 2) && !g.end; t++) {
            step(g, {})
            for (const e of g.events) {
                if (e.type === 'firewatch' && e.x === F0.x && e.y === F0.y) { watch++; watchYear = e.year }
                if (e.type === 'dudfire') dudYear = e.year
                if (e.type === 'fire') strikeYear = e.year
            }
        }
        ok(watch === 1, `the seed's crackle fired ${watch} times — the watch must announce exactly once`)
        ok(watchYear === F0.year - 1, `the crackle announced in year ${watchYear}, not ${F0.year - 1} — the lead time is not a year`)
        ok(dudYear === F0.year, `the bare city's seed ${dudYear === -1 ? 'never duded' : `duded in year ${dudYear}`} — the dud law moved`)
        ok(strikeYear === -1, 'a bare city struck a fire — nearDeveloped invented blocks out of nothing')
        ok(smolderingSeeds(g).some((f) => f.x === F0.x && f.y === F0.y), 'the dud cleared the smolder — an armed seed must keep smoldering')
    }
    // the law itself, on every seed of every scenario: the watch opens at
    // f.year - 1, a strike ('i') clears the smolder, a dud ('d') does not.
    for (let sc = 0; sc < SCEN.length; sc++) {
        for (let i = 0; i < SCEN[sc].fires.length; i++) {
            const f = SCEN[sc].fires[i]
            const g = newCity(sc)
            const has = () => smolderingSeeds(g).some((s) => s.x === f.x && s.y === f.y)
            g.year = f.year - 2
            ok(!has(), `s${sc} seed ${i} smoldered before its watch year — the lead time is a lie`)
            g.year = f.year - 1
            ok(has(), `s${sc} seed ${i} did not smolder in its watch year — the city got no warning`)
            g.doneFire.push(i + 'd')
            ok(has(), `s${sc} seed ${i} lost its smolder to a dud — the seed is not armed anymore`)
            g.doneFire.push(i + 'i')
            ok(!has(), `s${sc} seed ${i} still smolders after the strike — the warning outlived the fire`)
        }
    }
    // purity: the legibility layer never writes to the law
    {
        const g = newCity(2)
        g.year = SCEN[2].fires[1].year - 1
        const h0 = stateHash(g)
        smolderingSeeds(g)
        ok(stateHash(g) === h0, 'smolderingSeeds wrote to the city — the warning changed the law')
    }

    // ── THE FORECAST (#6110) — the smolder's warning, pointed at the damage ──
    // fireForecasts is the smolder's window with the strike law's own answer
    // attached: same year gate, same doneFire gate, and every entry's strike
    // computed through strikeCellFor — the helper the strike loop runs. These
    // pins hold that promise from three sides: the window (per seed, every
    // scenario), the answer (an independent re-implementation of the
    // nearest-developed-burnable-cell law, agreeing on a developed city and
    // going null on a bare one), and the payoff (real stepping: the marked
    // cell is where the fire lands, and a station in its ring answers it).
    // purity: the legibility layer never writes to the law
    {
        const g = newCity(2)
        g.year = SCEN[2].fires[1].year - 1
        const h0 = stateHash(g)
        fireForecasts(g)
        ok(stateHash(g) === h0, 'fireForecasts wrote to the city — the forecast changed the law')
    }
    // the window itself, on every seed of every scenario: the forecast opens
    // at f.year - 1, a dud ('d') keeps it, a strike ('i') ends it
    for (let sc = 0; sc < SCEN.length; sc++) {
        for (let i = 0; i < SCEN[sc].fires.length; i++) {
            const f = SCEN[sc].fires[i]
            const g = newCity(sc)
            const has = () => fireForecasts(g).some((p) => p.i === i)
            g.year = f.year - 2
            ok(!has(), `s${sc} seed ${i} was forecast before its watch year — the warning is a lie`)
            g.year = f.year - 1
            ok(has(), `s${sc} seed ${i} had no forecast in its watch year — the city got no warning`)
            g.doneFire.push(i + 'd')
            ok(has(), `s${sc} seed ${i} lost its forecast to a dud — the seed is not armed anymore`)
            g.doneFire.push(i + 'i')
            ok(!has(), `s${sc} seed ${i} still forecasts after the strike — the warning outlived the fire`)
        }
    }
    // the answer: an independent oracle. The check script re-implements the
    // fire law from its README text — the seed cell when it stands developed,
    // else the nearest developed burnable cell, fixed scan order, strict <,
    // ties to the lower index, burning cells skipped — and it must agree with
    // the forecast on a developed city at the watch year. Vacuity guards:
    // the seed stands on terrain, and the city has lots for the law to find.
    const oracleStrike = (g, x, y) => {
        const zone = (t) => t >= T.RES && t <= T.IND
        const at = g.grid[idx(x, y)]
        if (zone(at.t) && at.lvl > 0) return [x, y]
        let best = null, bd = Infinity
        for (let i = 0; i < g.grid.length; i++) {
            const c = g.grid[i]
            if (c.burn) continue
            if (!zone(c.t) || c.lvl <= 0) continue
            const nx = i % W, ny = (i - nx) / W
            const d = (nx - x) * (nx - x) + (ny - y) * (ny - y)
            if (d < bd) { bd = d; best = [nx, ny] }
        }
        return best
    }
    {
        const f0 = SCEN[0].fires[0]
        const g = floodCity(true)
        runToYear(g, f0.year - 1)
        const seed = g.grid[idx(f0.x, f0.y)]
        ok(!(seed.t >= T.RES && seed.t <= T.IND && seed.lvl > 0),
            'the seed cell stood developed — the oracle agreement never tests the near-law')
        const fc = fireForecasts(g).find((p) => p.i === 0)
        const want = oracleStrike(g, f0.x, f0.y)
        ok(!!want, 'the oracle found nothing to burn in a developed city — the agreement test is vacuous')
        ok(!!fc && !!fc.strike && fc.strike[0] === want[0] && fc.strike[1] === want[1],
            `the forecast marked ${fc && fc.strike ? fc.strike.join(',') : 'nothing'}, the law strikes ${want ? want.join(',') : 'nothing'}`)
        ok(!!fc && !!fc.strike && !(fc.strike[0] === f0.x && fc.strike[1] === f0.y),
            'the forecast echoed the seed — it points at the corner, not the damage')
        // the bare city: the dud year made visible — nothing developed, null strike
        const bare = newCity(0)
        bare.year = f0.year - 1
        const bf = fireForecasts(bare)
        ok(bf.length > 0 && bf.every((p) => p.strike === null),
            'a bare city forecast a strike — the dud year is not null')
    }
    // the payoff, by real stepping: on the station city the marked cell is
    // where the fire lands AND the station answers it (doused, burn cleared
    // in the same yearTick). On the bare city the same mark is doom: the
    // fire lands on it and burns (CFG.fireYears of it, no station to answer).
    {
        const f0 = SCEN[0].fires[0]
        const guarded = floodCity(true)
        runToYear(guarded, f0.year - 1)
        const fc = fireForecasts(guarded).find((p) => p.i === 0)
        ok(!!fc && !!fc.strike, 'the guarded city had no forecast at its watch year — the counterplay test is vacuous')
        const si = guarded.grid.findIndex((c) => c.t === T.FIRE)
        ok(si >= 0 && !!fc && !!fc.strike && Math.max(Math.abs((si % W) - fc.strike[0]), Math.abs(((si - (si % W)) / W) - fc.strike[1])) <= CFG.fireRadius,
            "the station sat outside the marked cell's douse ring — the answer test is vacuous")
        let fireEvt = null, doused = false
        for (let t = 0; t < CFG.yearTicks * 2 && !guarded.end; t++) {
            step(guarded, {})
            for (const e of guarded.events) {
                if (e.type === 'fire' && !fireEvt) fireEvt = e
                if (e.type === 'doused') doused = true
            }
            if (fireEvt && doused) break
        }
        ok(!!fireEvt, 'the guarded city never saw its forecast fire — the promise is theatre')
        ok(!!fireEvt && !!fc && fireEvt.x === fc.strike[0] && fireEvt.y === fc.strike[1],
            `the fire struck ${fireEvt ? fireEvt.x + ',' + fireEvt.y : 'nothing'}, the forecast marked ${fc && fc.strike ? fc.strike.join(',') : 'nothing'}`)
        ok(doused && !!fc && !!fc.strike && guarded.grid[idx(fc.strike[0], fc.strike[1])].burn === 0,
            "the station never answered the forecast fire — the marked cell's ring is a lie")
        const bare = floodCity(false)
        runToYear(bare, f0.year - 1)
        const bf = fireForecasts(bare).find((p) => p.i === 0)
        let bareEvt = null
        for (let t = 0; t < CFG.yearTicks * 2 && !bare.end; t++) {
            step(bare, {})
            for (const e of bare.events) if (e.type === 'fire' && !bareEvt) bareEvt = e
            if (bareEvt) break
        }
        ok(!!bareEvt && !!bf && bareEvt.x === bf.strike[0] && bareEvt.y === bf.strike[1],
            `the bare city's fire struck ${bareEvt ? bareEvt.x + ',' + bareEvt.y : 'nothing'}, the forecast marked ${bf && bf.strike ? bf.strike.join(',') : 'nothing'}`)
        ok(!!bareEvt && bare.grid[idx(bareEvt.x, bareEvt.y)].burn > 0,
            "the bare city's forecast fire burned nothing — the marked cell was doom and survived")
    }

    // ── LEVEES (#6071) — the wall that answers water ──
    // The construction laws first: a levee is grass-only, road-adjacent,
    // $40 a cell, $2 a year of upkeep, and doze-able like any plant.
    {
        const g = newCity(0)
        const f0 = g.funds
        step(g, { tool: T.LEVEE, place: [5, 5] })
        ok(!!g.events.find((e) => e.type === 'deny' && e.why === 'NOROAD'), 'an inland levee with no road answered nothing, not NOROAD')
        step(g, { tool: T.ROAD, place: [16, 8] })
        step(g, { tool: T.LEVEE, place: [16, 9] })
        ok(!!g.events.find((e) => e.type === 'deny' && e.why === 'GROUND'), 'water accepted a levee — the berm is earth, not a bridge')
        step(g, { tool: T.LEVEE, place: [16, 8] })
        ok(!!g.events.find((e) => e.type === 'deny' && e.why === 'GROUND'), 'a levee was placed on a road tile')
        step(g, { tool: T.LEVEE, place: [16, 7] })
        ok(g.grid[idx(16, 7)].t === T.LEVEE && g.funds === f0 - CFG.cost.road - CFG.cost.levee,
            `a road-adjacent levee was refused, or charged ${g.funds === f0 - CFG.cost.road - CFG.cost.levee ? '?' : f0 - g.funds - CFG.cost.road} instead of ${CFG.cost.levee}`)
        step(g, { tool: T.LEVEE, place: [16, 7] })
        ok(!!g.events.find((e) => e.type === 'deny' && e.why === 'GROUND'), 'a second levee on the same berm was accepted')
        step(g, { tool: 'doze', place: [16, 7] })
        ok(g.grid[idx(16, 7)].t === T.GRASS, 'the dozer could not reclaim the levee — walls are forever')
        const upkeepOf = () => {
            let ev = []
            for (let t = 0; t < CFG.yearTicks * 2; t++) { step(g, {}); ev = ev.concat(g.events.filter((e) => e.type === 'year')) }
            return ev.length ? ev[ev.length - 1].expense : -1
        }
        ok(upkeepOf() === CFG.overhead + CFG.upkeep[T.ROAD], 'the road-only upkeep baseline is wrong — the levee bill has nothing to stand on')
        step(g, { tool: T.LEVEE, place: [16, 7] })
        ok(upkeepOf() === CFG.overhead + CFG.upkeep[T.ROAD] + CFG.upkeep[T.LEVEE],
            `a levee did not add its $${CFG.upkeep[T.LEVEE]}/yr to the upkeep bill`)
    }
    // the hold: the SAME riverbank city, two berms north of the frontage.
    // (15,6)/(16,6) sit Chebyshev 2 from the (15,8)/(16,8) lots — inside
    // leveeRadius 3 — so the year-16 surge must find both lots STANDING and
    // two floodheld events on the ledger. The no-wall twin above is the
    // control: same city, same seed, drown instead of hold.
    {
        const g = floodCity(true)
        step(g, { tool: T.LEVEE, place: [15, 6] })
        step(g, { tool: T.LEVEE, place: [16, 6] })
        ok(g.grid[idx(15, 6)].t === T.LEVEE && g.grid[idx(16, 6)].t === T.LEVEE, 'the test city could not raise its berms — the hold test is vacuous')
        runToYear(g, F.year - 1)
        ok(g.grid[idx(15, 8)].t === T.RES && g.grid[idx(15, 8)].lvl >= 1 && g.grid[idx(15, 8)].lit,
            'the walled city never developed its riverbank lots — the hold test is vacuous')
        ok(g.grid[idx(16, 8)].t === T.RES && g.grid[idx(16, 8)].lvl >= 1,
            'the walled city never developed its water-bonus lot — the hold test is vacuous')
        let held = 0, floods = 0, ledger = true, funds = g.funds
        while (g.year < F.year && !g.end) {
            step(g, {})
            held += g.events.filter((e) => e.type === 'floodheld').length
            floods += g.events.filter((e) => e.type === 'flood').length
            const ye = g.events.find((e) => e.type === 'year')
            if (ye) { ledger = ledger && g.funds === funds + ye.income - ye.expense - ye.spent; funds = g.funds }
        }
        ok(g.grid[idx(15, 8)].t === T.RES && g.grid[idx(15, 8)].scar === 0 && g.grid[idx(15, 8)].lvl >= 1,
            `the walled city's riverbank lot drowned behind its own berm — the levee is theatre (t${g.grid[idx(15, 8)].t} lvl${g.grid[idx(15, 8)].lvl} scar${g.grid[idx(15, 8)].scar})`)
        ok(g.grid[idx(16, 8)].t === T.RES && g.grid[idx(16, 8)].scar === 0,
            'the walled city drowned its water-bonus lot behind its own berm')
        ok(held === 2, `the surge held ${held} lots behind the berms — want 2 floodheld events`)
        ok(floods === 0, `the surge drowned ${floods} lots in a walled city — the hold leaked`)
        ok(drownOf(g) === '', 'the walled city drowned SOMETHING — the berm radius is not what the pin says it is')
        ok(ledger, 'the walled city broke its ledger across the surge year — the hold is not free, it is accounted')
        ok(g.grid[idx(15, 6)].t === T.LEVEE && g.grid[idx(16, 6)].t === T.LEVEE,
            'the surge washed the berms away — the wall is not earth that stands in water')
    }
    // reach is a radius, not a presence: a berm four cells from the lots
    // (Chebyshev 4 > leveeRadius 3) must hold NOTHING — the same two lots
    // drown as the no-wall control. Without this pin, "any levee anywhere
    // saves the city" would pass every check above.
    {
        const g = floodCity(true)
        step(g, { tool: T.ROAD, place: [13, 5] })
        step(g, { tool: T.LEVEE, place: [13, 4] })
        ok(g.grid[idx(13, 4)].t === T.LEVEE, 'the out-of-reach berm could not be raised — the reach test is vacuous')
        runToYear(g, F.year)
        ok(g.grid[idx(15, 8)].t === T.GRASS && g.grid[idx(15, 8)].scar > 0 && g.grid[idx(16, 8)].t === T.GRASS,
            'a berm out of reach still held the lots — the levee is a presence, not a radius')
        ok(!g.events.some((e) => e.type === 'floodheld'), 'an out-of-reach berm reported a hold — the reach check is dead code')
    }
    // ── FLOOD WATERS (#6081) — the lake that drains ──
    // The surge leaves standing water on every drowned lot: c.flood starts at
    // CFG.floodYears, counts down one per yearTick, and is gone BEFORE the
    // scar (scar=3 outlives it by a year — the water recedes, then the bare
    // earth reads). Construction displaces it; held lots stay dry (the wall
    // holds the LOT — no water stands on it); the renderer's berm lap reads
    // c.flood on the N4 neighbour, so a levee raised AFTER the surge still
    // gets water leaning on it.
    {
        const g = floodCity(true)
        runToYear(g, F.year)
        ok(g.grid[idx(15, 8)].flood === CFG.floodYears && g.grid[idx(16, 8)].flood === CFG.floodYears,
            'the surge drowned its lots without leaving standing water — the flood is still a toast')
        ok(g.grid[idx(14, 8)].flood === 0 && g.grid[idx(17, 8)].flood === 0,
            'standing water appeared on a lot the surge did not drown — the water is a map eraser')
        // the held city: the wall holds the lots, and NO water stands anywhere
        const w = floodCity(true)
        step(w, { tool: T.LEVEE, place: [15, 6] })
        step(w, { tool: T.LEVEE, place: [16, 6] })
        runToYear(w, F.year)
        ok(w.grid[idx(15, 8)].flood === 0 && w.grid[idx(16, 8)].flood === 0,
            'a held lot kept standing water — the levee holds the lot, the water holds nothing')
        // the drain: one year per yearTick, scar outliving the water by one year
        runToYear(g, F.year + 1)
        ok(g.grid[idx(15, 8)].flood === CFG.floodYears - 1 && g.grid[idx(15, 8)].scar === 2,
            'the lake did not drain one year per yearTick — the waterline is frozen')
        runToYear(g, F.year + 2)
        ok(g.grid[idx(15, 8)].flood === 0 && g.grid[idx(15, 8)].scar > 0,
            'the water receded but the scar went with it — flood scar and fire ash are the same picture again')
        // construction displaces standing water: a road over the lake, then the dozer
        const c2 = floodCity(true)
        runToYear(c2, F.year)
        step(c2, { tool: T.ROAD, place: [15, 8] })
        ok(c2.grid[idx(15, 8)].flood === 0 && c2.grid[idx(15, 8)].t === T.ROAD,
            'paving a drowned lot kept its standing water — roads do not float')
        step(c2, { tool: 'doze', place: [15, 8] })
        ok(c2.grid[idx(15, 8)].flood === 0 && c2.grid[idx(15, 8)].t === T.GRASS,
            'the dozer returned standing water to reclaimed earth')
        // determinism survives the new field: the same world twice drains alike
        const h1 = stateHash(g), h2 = (() => { const r = floodCity(true); runToYear(r, F.year + 2); return stateHash(r) })()
        ok(h1 === h2, 'the flood-water world diverged across identical runs — the countdown rolls dice')
    }
    // the tornado is the one water-proof thing that still takes a levee:
    // EMBERFALL's storm walks row 9 (years 26..31) and the wreck rule
    // (t >= ROAD, plants excepted) tears the berm like any other plant.
    {
        const g = newCity(2)
        step(g, { tool: T.ROAD, place: [9, 9] })
        step(g, { tool: T.LEVEE, place: [10, 9] })
        ok(g.grid[idx(10, 9)].t === T.LEVEE, 'the storm fixture could not raise its berm — the wreck test is vacuous')
        let wrecked = null
        for (let t = 0; t < CFG.yearTicks * (SCEN[2].tornado.startYear + 3) && !g.end; t++) {
            step(g, {})
            const w = g.events.find((e) => e.type === 'wreck' && e.x === 10 && e.y === 9)
            if (w) { wrecked = w.year; break }
        }
        ok(wrecked !== null && wrecked >= SCEN[2].tornado.startYear,
            `the tornado never tore the levee on its path — the wreck rule spares walls (wrecked@${wrecked})`)
        ok(g.grid[idx(10, 9)].t === T.GRASS && g.grid[idx(10, 9)].scar > 0,
            'the torn berm did not scar the earth')
    }
    // placement is the counter: the proven runs never build in a floodplain
    for (const sc of [0, 1, 2]) {
        const r = plan(sc)
        const g = newCity(sc)
        let floods = 0
        for (const inp of r.script) { step(g, inp); for (const e of g.events) if (e.type === 'flood') floods++ }
        ok(r.ok && floods === 0, `s${sc} ${SCEN[sc].name}: the competent city took ${floods} flood(s) — placement stopped being the counter`)
    }
    // earthquake (#6213): the original's fourth disaster — scripted epicenter,
    // Chebyshev shake radius, zones-only collapse (roads/plants/stations/parks/
    // levees stand), burning lots skipped, and the year-before `quakewatch`
    // foreshock (derived quakeWatch — the shell's crack marker). The quake has
    // NO counter: placement is the whole answer, so the proven runs must TAKE
    // the strike (it falls inside all three winning runs) and be touched by
    // nothing — every epicenter is a field the competent city never builds on.
    for (const sc of [0, 1, 2]) {
        const S = SCEN[sc], q = S.quake
        ok(!!q && q.year >= 2 && q.year < S.deadline && q.r >= 1 && inB(q.x, q.y),
            `s${sc} ${S.name}: the quake script is not sane (${JSON.stringify(q)})`)
        ok(S.map[q.y][q.x] !== '~', `s${sc}: the epicenter sits in water — the crack would float`)
    }
    {
        // the fixture city hugs SMOKESTACK's quake field (the north-east
        // flats, rows 3-7 cols 16-20, are all grass): a road row with a stub,
        // a plant, two IND (the job base — residents follow), two RES, and
        // the standing proof — a station, a park, a levee — ALL inside the
        // shake radius. One more IND is set alight the year before the
        // strike (AFTER the capture, so the !burn guard excludes it): fire
        // owns a burning cell's fate, the quake must skip it. The builder
        // also collects the foreshock count and the pre-strike capture of
        // what SHOULD fall — developed, unburned zones inside the radius.
        const q = SCEN[1].quake
        const quakeCity = () => {
            const g = newCity(1)
            for (let x = 16; x <= 20; x++) step(g, { tool: T.ROAD, place: [x, 5] })
            step(g, { tool: T.ROAD, place: [16, 4] })
            step(g, { tool: T.PLANT, place: [16, 6] })
            step(g, { tool: T.IND, place: [17, 4] })
            step(g, { tool: T.IND, place: [18, 4] })
            step(g, { tool: T.IND, place: [19, 6] })
            step(g, { tool: T.RES, place: [19, 4] })
            step(g, { tool: T.RES, place: [20, 4] })
            step(g, { tool: T.FIRE, place: [16, 3] })
            step(g, { tool: T.PARK, place: [20, 6] })
            step(g, { tool: T.LEVEE, place: [17, 6] })
            // the stunted lot: surgery, because place() would demand a road.
            // Unlit and roadless at (20,7) — inside the shake radius, its qv
            // sits at ~-1.15 every year: it NEVER develops, and an
            // undeveloped lot has nothing to collapse (the flood law's guard).
            g.grid[idx(20, 7)].t = T.RES
            let burnSet = false, watch = 0, expected = null, sawWatch = false
            for (let t = 0; t < CFG.yearTicks * (q.year + 1) && !g.end; t++) {
                step(g, {})
                watch += g.events.filter((e) => e.type === 'quakewatch').length
                if (g.year === q.year - 1) {
                    sawWatch = true
                    if (!burnSet) { g.grid[idx(19, 6)].burn = CFG.fireYears; burnSet = true }
                    expected = []
                    for (let yy = q.y - q.r; yy <= q.y + q.r; yy++) {
                        for (let xx = q.x - q.r; xx <= q.x + q.r; xx++) {
                            if (!inB(xx, yy)) continue
                            const c = g.grid[idx(xx, yy)]
                            if (c.t >= T.RES && c.t <= T.IND && c.lvl > 0 && !c.burn) expected.push(`${xx},${yy}`)
                        }
                    }
                }
                if (g.year === q.year) break
            }
            return { g, watch, expected, sawWatch }
        }
        const { g, watch, expected, sawWatch } = quakeCity()
        ok(g.year === q.year, `the fixture never reached the quake year (ended at ${g.year}, end=${g.end}) — the pin is vacuous`)
        // the foreshock: exactly one quakewatch, and quakeWatch is silent
        // outside the watch year (the crack is the warning, never the quake)
        ok(sawWatch, 'the fixture never reached the watch year — the foreshock pin is vacuous')
        ok(watch === 1, `the foreshock fired ${watch}× — the ground must stir exactly once`)
        ok(g.doneQuake === true, 'the strike never fired — doneQuake is false after the quake year')
        ok(quakeWatch(g) === null, 'quakeWatch still barked after the strike — the crack would outlive the warning')
        ok(quakeWatch(newCity(1)) === null, 'quakeWatch barked before the watch year opened')
        // the collapse law: the strike's events ARE the pre-strike capture
        ok(expected !== null && expected.length >= 4, `only ${expected === null ? 0 : expected.length} developed lots inside the shake radius — the fixture built nothing to collapse`)
        const quakes = g.events.filter((e) => e.type === 'quake')
        ok(quakes.length === expected.length && quakes.every((e) => expected.includes(`${e.x},${e.y}`)),
            `the quake collapsed [${quakes.map((e) => `${e.x},${e.y}`).join(' ')}] but the law said [${expected ? expected.join(' ') : '?'}]`)
        for (const e of quakes) {
            const c = g.grid[idx(e.x, e.y)]
            ok(c.t === T.GRASS && c.lvl === 0 && c.scar === 3, `the collapsed lot at ${e.x},${e.y} is not scarred earth`)
        }
        // the standing proof: roads, plant, station, park, levee — all inside
        // the radius, all engineered, all stand
        for (const [x, y, t] of [[16, 5, T.ROAD], [17, 5, T.ROAD], [18, 5, T.ROAD], [19, 5, T.ROAD], [20, 5, T.ROAD], [16, 4, T.ROAD], [16, 6, T.PLANT], [16, 3, T.FIRE], [20, 6, T.PARK], [17, 6, T.LEVEE]]) {
            ok(g.grid[idx(x, y)].t === t, `the cell at ${x},${y} fell — only zones collapse`)
        }
        // fire owns a burning cell: the quake skipped the lit lot
        ok(!quakes.some((e) => e.x === 19 && e.y === 6), 'the quake collapsed a burning lot — fire owns that cell\'s fate')
        // the stunted lot: undeveloped ground inside the radius stands — the
        // quake falls on BUILT lots, never on empty zoning (prove-failed:
        // dropping the `c.lvl <= 0` guard reddens this pin and the match)
        ok(!quakes.some((e) => e.x === 20 && e.y === 7) && g.grid[idx(20, 7)].t === T.RES,
            'an undeveloped lot collapsed — nothing to collapse, the quake spares empty ground')
        // determinism: the same world twice collapses the same lots
        const { g: g2 } = quakeCity()
        const scarOf = (c) => c.grid.map((cell, i) => (cell.scar ? i : '')).join(',')
        ok(scarOf(g) === scarOf(g2), 'the same quake fell different lots twice — the scan rolls dice')
    }
    // quake aftermath (#6272): the 1989 manual's promise — the quake "will
    // start fires" — and the fire law's OWN hash picks which rubble burns
    // ((7x+13y+year)%quakeFireMod===0, the spread's family). This fixture is
    // the quakeCity above MINUS the station: nothing to douse, so the full
    // lifecycle owns the rubble — spread jumps from burning rubble to the
    // developed lot just outside the shake radius ((17,2): (2·17+3·2+10)%5==0)
    // and the clock burns out to scar. The surgery sets every zone to level 2
    // the year before the strike, so the developed set is the layout, not the
    // growth curve.
    {
        const q = SCEN[1].quake
        const burnCity = () => {
            const g = newCity(1)
            for (let x = 16; x <= 20; x++) step(g, { tool: T.ROAD, place: [x, 5] })
            for (let y = 2; y <= 4; y++) step(g, { tool: T.ROAD, place: [16, y] })
            step(g, { tool: T.PLANT, place: [16, 6] })
            step(g, { tool: T.IND, place: [17, 4] })
            step(g, { tool: T.IND, place: [18, 4] })
            step(g, { tool: T.IND, place: [19, 6] })
            step(g, { tool: T.RES, place: [19, 4] })
            step(g, { tool: T.RES, place: [20, 4] })
            step(g, { tool: T.RES, place: [17, 6] })
            step(g, { tool: T.RES, place: [17, 3] })
            step(g, { tool: T.RES, place: [17, 2] })
            const evts = []
            let set = false, expected = null
            for (let t = 0; t < CFG.yearTicks * (q.year + 3) && !g.end; t++) {
                step(g, {})
                evts.push(...g.events)
                if (g.year === q.year - 1 && !set) {
                    set = true
                    for (const [zx, zy] of [[17, 3], [17, 4], [18, 4], [19, 4], [20, 4], [17, 6], [19, 6], [17, 2]]) g.grid[idx(zx, zy)].lvl = 2
                    expected = []
                    for (let yy = q.y - q.r; yy <= q.y + q.r; yy++) {
                        for (let xx = q.x - q.r; xx <= q.x + q.r; xx++) {
                            if (!inB(xx, yy)) continue
                            const c = g.grid[idx(xx, yy)]
                            if (c.t >= T.RES && c.t <= T.IND && c.lvl > 0) expected.push(`${xx},${yy}`)
                        }
                    }
                }
                if (g.year === q.year + 2) break
            }
            return { g, evts, expected }
        }
        const { g, evts, expected } = burnCity()
        ok(g.year === q.year + 2 && !g.end, `the aftermath fixture never reached year ${q.year + 2} (year ${g.year}, end=${g.end}) — the pins are vacuous`)
        const qev = evts.filter((e) => e.type === 'quake')
        const qf = evts.filter((e) => e.type === 'quakefire')
        // the collapse is unchanged: the quake still falls on the same lots
        ok(expected !== null && expected.length >= 4, `only ${expected === null ? 0 : expected.length} developed lots inside the shake radius — the fixture built nothing to burn`)
        ok(qev.length === expected.length && qev.every((e) => expected.includes(`${e.x},${e.y}`)),
            `the quake collapsed [${qev.map((e) => `${e.x},${e.y}`).join(' ')}] but the layout said [${expected ? expected.join(' ') : '?'}]`)
        // the scatter law: rubble burns exactly when the fire law's hash says so
        const law = qev.filter((e) => (e.x * 7 + e.y * 13 + e.year) % CFG.quakeFireMod === 0)
        ok(qf.length === law.length && law.every((l) => qf.some((f) => f.x === l.x && f.y === l.y)),
            `rubble lit at [${qf.map((e) => `${e.x},${e.y}`).join(' ')}] but the law said [${law.map((e) => `${e.x},${e.y}`).join(' ')}]`)
        // SCATTERED, not total: some rubble stands unlit, and some burns — the
        // manual's word, pinned both ways (mod 999 reddens the floor, mod 1
        // reddens the subset)
        ok(qf.length >= 2, `the scatter lit only ${qf.length} rubble lot(s) — the aftermath is a rumour`)
        ok(qf.length < qev.length, `all ${qev.length} collapsed lots caught fire — the scatter is a SUBSET or the aftermath is lava`)
        // no station on the map → nothing doused: the full lifecycle runs
        ok(!evts.some((e) => e.type === 'doused'), 'a fire was doused with no station on the map — the douse rule fired from nowhere')
        // spread: fire jumps from burning rubble to the developed lot just
        // OUTSIDE the shake radius — rubble is a fire source, the hash still
        // the law ((17,2) is the only developed neighbour of any lit lot)
        const spreads = evts.filter((e) => e.type === 'spread')
        ok(spreads.length === 1 && spreads[0].x === 17 && spreads[0].y === 2 && spreads[0].year === q.year,
            `spread was [${spreads.map((e) => `${e.x},${e.y}@y${e.year}`).join(' ')}] — the rubble did not become a fire source`)
        // burnout: every fire ends as the law's own ending — ash on scar, never
        // silence (rubble ash + the spread lot's ash, inside the window)
        const ashes = evts.filter((e) => e.type === 'ash')
        ok(ashes.length === qf.length + spreads.length, `ash events ${ashes.length} ≠ fires ${qf.length} + spreads ${spreads.length} — the lifecycle never finished`)
        for (const a of ashes) {
            const c = g.grid[idx(a.x, a.y)]
            ok(c.t === T.GRASS && c.scar > 0 && !c.burn, `the burnout at ${a.x},${a.y} did not leave scarred earth`)
        }
        // determinism: the same world lights the same rubble twice
        const { g: g2, evts: evts2 } = burnCity()
        ok(stateHash(g) === stateHash(g2), 'the same quake burned different lots twice — the scatter rolls dice')
        ok(JSON.stringify(evts2.filter((e) => e.type === 'quakefire')) === JSON.stringify(qf), 'the quakefire sequence differed between two runs of the same world')
        // the shell must speak of the aftermath — the presentation contract
        // in #6238's language: the toast names the fires, the events are read
        const raw = readFileSync(join(HERE, '../src/games/SimCityMin/index.jsx'), 'utf8')
        ok(raw.includes("'quakefire'"), 'the shell never reads quakefire — the aftermath is silent in the city')
        ok(raw.includes('IN THE RUBBLE'), 'the quake toast never names the fires it started')
    }
    // placement is the counter: the quake strikes DURING every proven run and
    // touches nothing — and it must actually strike (an empty sky proves less)
    for (const sc of [0, 1, 2]) {
        const r = plan(sc)
        const g = newCity(sc)
        let hits = 0, struck = false
        for (const inp of r.script) {
            step(g, inp)
            for (const e of g.events) if (e.type === 'quake') hits++
            if (g.doneQuake) struck = true
        }
        ok(r.ok && hits === 0 && struck, `s${sc} ${SCEN[sc].name}: the competent city took ${hits} quake hit(s), struck=${struck} — placement stopped being the counter`)
    }
}

// ---------------------------------------------------- the dumb recipe (#270) ----
section('THE DUMB ONE-STREET RECIPE NOW LOSES')
{
    // The recipe from the issue: one main street, a plant mid-street, 8
    // industry at one end, ~22 homes at the other, nothing after. It used to
    // win every map inside a fifth of the deadline; the RCI leg (industry
    // stalls at level 1 without a neighbourhood) must kill it on all three.
    for (const sc of [0, 1, 2]) {
        const S = SCEN[sc]
        const g = newCity(sc)
        let bestY = 8, bestLen = 0
        for (let y = 1; y < H - 1; y++) {
            let run = 0
            for (let x = 0; x <= W; x++) {
                const isG = x < W && S.map[y][x] === '.'
                if (isG) run++; else { if (run > bestLen) { bestLen = run; bestY = y }; run = 0 }
            }
        }
        const y = bestY
        for (let x = 1; x < W - 1; x++) if (S.map[y][x] === '.') g.grid[idx(x, y)].t = T.ROAD
        const py = S.map[y - 1] && S.map[y - 1][12] === '.' ? y - 1 : y + 1
        g.grid[idx(12, py)].t = T.PLANT
        const placeZ = (zx, tool) => {
            for (const dy of [-1, 1]) {
                const zy = y + dy
                if (!inB(zx, zy) || S.map[zy][zx] !== '.' || g.grid[idx(zx, zy)].t !== T.GRASS) continue
                g.grid[idx(zx, zy)].t = tool; return true
            }
            return false
        }
        let ind = 0, res = 0
        for (let x = 2; x <= 10 && ind < 8; x++) if (placeZ(x, T.IND)) ind++
        for (let x = 14; x <= 22; x++) { if (placeZ(x, T.RES)) res++; if (res < 22 && placeZ(x, T.RES)) res++ }
        for (let t = 0; t < CFG.yearTicks * 80 && !g.end; t++) step(g, {})
        ok(g.end === 'lose', `s${sc} ${S.name}: the one-street recipe (I${ind}/R${res}) ended ${g.end} @y${g.year} pop ${g.pop} — the trap still pays`)
    }
}

// ------------------------------------------------- disasters are actually seen ----
section('DISASTERS ARE SEEN IN A COMPETENT GAME')
{
    // A scripted fire no longer waits at its corner: it strikes the nearest
    // developed cell to the seed — the city where the city is. So a competent
    // run must actually see its disasters: every map scripts fires, at least
    // one ignites before the run ends, the first strike lands by mid-deadline,
    // and nothing duds (a city that exists has something to burn).
    for (const sc of [0, 1, 2]) {
        const S = SCEN[sc]
        const g = newCity(sc)
        const r = plan(sc)
        const fired = []
        let duds = 0
        for (const inp of r.script) {
            step(g, inp)
            for (const e of g.events) {
                if (e.type === 'fire') fired.push(e.year)
                if (e.type === 'dudfire') duds++
            }
        }
        ok(S.fires.length > 0, `s${sc} ${S.name}: no scripted disasters — a map with nothing to answer for`)
        ok(fired.length > 0, `s${sc} ${S.name}: no scripted fire ever ignited in a competent game — the disasters are invisible`)
        // a fire in the WIN year still counts as seen: inside yearTick the
        // disasters strike before the end check, so the player sees the
        // strike and the answer in the same year the city takes the crown.
        // A fire AFTER the end never ignites at all — that is the
        // "late decoration" this pin hunts.
        ok(fired.some((yy) => yy <= g.year), `s${sc}: fires at [${fired.join(',')}] all after the end (y${g.year}) — a late decoration, not a mid-game threat`)
        ok(fired.length && Math.min(...fired) <= Math.floor(S.deadline / 2), `s${sc}: first strike y${Math.min(...fired) || '?'} — past mid-deadline (${S.deadline})`)
        ok(duds === 0, `s${sc}: ${duds} fire(s) duded — the city existed, the strike found nothing`)
    }
}

// ------------------------------------------------------------- doing nothing ----
section('DOING NOTHING LOSES')
{
    for (const sc of [0, 1, 2]) {
        const g = newCity(sc)
        let t = 0
        while (!g.end && t < CFG.yearTicks * 80) { step(g, {}); t++ }
        ok(g.end === 'lose', `s${sc}: an empty field ended ${g.end} — overhead or the deadline must collect`)
    }
}

// ---------------------------------------------------------- proven + slack ----
section('THE PROVEN RUNS (the attract demo replays these, tick for tick)')
const base = []
{
    for (const sc of [0, 1, 2]) {
        const r = plan(sc)
        base.push(r.receipts)
        ok(r.ok, `s${sc} did NOT win: ${r.receipts.why} @y${r.receipts.year} pop ${r.receipts.pop}`)
        ok(r.receipts.year >= 10, `s${sc} won in ${r.receipts.year} years — a sprint, not a long horizon`)
        ok(r.receipts.year <= SCEN[sc].deadline - 5, `s${sc} won at the buzzer (${r.receipts.year}/${SCEN[sc].deadline})`)
        const f = r.receipts.popHistory
        const kinds = new Set(r.script.filter((i) => i.place && [T.RES, T.COM, T.IND].includes(i.tool)).map((i) => i.tool))
        ok(kinds.size === 3, `s${sc} built only ${[...kinds].join('/') || 'nothing'} — a one-zone town is not an economy`)
        console.log(`  ..    s${sc} WIN y${r.receipts.year} pop ${r.receipts.pop} plants ${r.receipts.plants} stations ${r.receipts.fires} funds ${r.receipts.funds}`)
    }
}

section('SLACK RULE — one fewer plant, one fewer station, one plant less cash')
{
    SCEN.forEach((_, sc) => {
        const b = base[sc]
        ok(b.plants >= 1 && (sc === 0 || b.fires >= 1), `s${sc}: slack needs consumables to remove (P${b.plants} F${b.fires})`)
        const r = plan(sc, { plantCap: b.plants - 1, fireCap: b.fires - 1, fundsCut: CFG.cost.plant })
        ok(r.ok, `s${sc} is NOT winnable with one fewer plant (${b.plants - 1}), one fewer station (${b.fires - 1}) and $${CFG.cost.plant} less — zero slack is a build failure`)
        ok(r.receipts.plants <= b.plants - 1 && r.receipts.fires <= Math.max(0, b.fires - 1),
            `s${sc} slack run cheated the caps: ${r.receipts.plants}P/${r.receipts.fires}F vs ${b.plants - 1}/${b.fires - 1}`)
        ok(r.receipts.year <= SCEN[sc].deadline - 3, `s${sc} slack won at the buzzer (${r.receipts.year}) — no margin for a human`)
        console.log(`  ..    s${sc} slack @P${b.plants - 1}/F${b.fires - 1}/-$${CFG.cost.plant}: ${r.ok ? 'WINS' : 'LOSES'} y${r.receipts.year} pop ${r.receipts.pop}`)
    })
}

// ------------------------------------------------------- stability (the stat harness) ----
section('THE ECONOMY PLATEAUS — stable AND fun')
{
    // take each scenario, make the target unreachable (play to the deadline),
    // and grade the shape of the curve the greedy engine walks: it must climb,
    // saturate, and sit still — no explosion, no collapse, cash never negative.
    SCEN.forEach((S, sc) => {
        const real = S.target
        S.target = 1e9
        const r = plan(sc, { maxYears: 60 })
        S.target = real
        const f = r.receipts.popHistory
        ok(f.length >= 30, `s${sc}: economy died before the horizon`)
        const firstIdx = f.findIndex((v) => v > 0)
        ok(firstIdx >= 0 && firstIdx <= 6, `s${sc}: first residents at year ${firstIdx + 1} — too slow to be a game`)
        // stability measures DRAWS on the peak, not growth: a curve still
        // climbing capacity is healthy; one that gives back a fifth of its
        // population in a cycle is the oscillation this pin hunts
        // only the MATURE end is graded: mid-game swings while the city is
        // filling its map are residents chasing jobs — that is the game.
        // Saturation means the last 15 years don't give back a fifth.
        let worst = 0
        const tail = f.slice(Math.max(0, f.length - 18), Math.max(0, f.length - 3))
        if (tail.length > 8) {
            for (let i = 4; i < tail.length; i++) {
                const peak = Math.max(...tail.slice(0, i + 1))
                if (peak > 60) worst = Math.max(worst, (peak - tail[i]) / peak)
            }
        }
        ok(worst <= 0.2, `s${sc}: the mature economy still swung ${(worst * 100).toFixed(0)}% off its peak — oscillating, not saturating`)
        const grow = f[10] >= f[firstIdx + 1] * 2
        ok(grow, `s${sc}: population did not double within 9 years of first residents (${f[firstIdx + 1]} -> ${f[10]}) — the economy is a crawl, not a curve`)
        ok(f[f.length - 1] >= f[Math.floor(f.length / 2)], 'the mature city shrank over the back half — no plateau')
        console.log(`  ..    s${sc} free-run y30→y50 pop ${f[29] || f[f.length - 1]}→${f[Math.min(49, f.length - 1)]}`)
    })
}

// ------------------------------------------------------------------ determinism ----
section('DETERMINISM')
{
    const run = () => {
        const g = newCity(2)
        const r = plan(2)
        r.script.forEach((i) => step(g, i))
        return { end: g.end, why: g.endWhy, year: g.year, pop: g.pop, funds: g.funds, score: g.score }
    }
    const a = run(), b = run()
    ok(JSON.stringify(a) === JSON.stringify(b), 'two identical runs of the same city diverged')
    const g1 = newCity(0), g2 = newCity(0)
    for (const g of [g1, g2]) for (let t = 0; t < 300; t++) step(g, {})
    ok(stateHash(g1) === stateHash(g2), 'two fresh identical worlds hash differently')
    g2.grid[idx(5, 5)].lvl = 3
    ok(stateHash(g1) !== stateHash(g2), 'stateHash ignores a zoning change')
    const g3 = newCity(0)
    g3.funds += 1
    ok(stateHash(g3) !== stateHash(newCity(0)), 'stateHash ignores the treasury')
}

// ------------------------------------------------------------------- mutants ----
if (MUT) {
    section('MUTATIONS — each MUST turn an honest check red')

    const tryMut = (name, apply, probe) => {
        const baseV = probe()
        ok(baseV === true, `mutation harness broken: baseline for '${name}' is not green`)
        const save = {}
        for (const k of Object.keys(apply)) save[k] = CFG[k]
        Object.assign(CFG, apply)
        const v = probe()
        Object.assign(CFG, save)
        console.log(`  mut ${name}: ${v === true ? 'SURVIVED (BAD)' : 'caught by the audit'}`)
        ok(v !== true, `${name} SURVIVED — a check stopped touching this rule`)
    }

    // 1. block-by-block growth off: instant saturating town
    tryMut('maxLvl 4 -> 1 (buildings never rise)', { maxLvl: 1 }, () => plan(0).ok)

    // 2. power no longer rides roads with a range — relays are pointless
    tryMut('powerRange 12 -> 200 (one plant lights the map)', { powerRange: 200 }, () => {
        const p = newCity(0)
        for (let x = 4; x <= 20; x++) step(p, { tool: T.ROAD, place: [x, 8] })
        step(p, { tool: T.PLANT, place: [4, 7] })
        step(p, { tool: T.IND, place: [20, 9] })
        for (let t = 0; t < CFG.yearTicks * 8; t++) step(p, {})
        return p.grid[idx(20, 9)].lvl === 0
    })

    // 3. fire spreads to every neighbour every year: fires become lava
    tryMut('spreadMod 5 -> 1 (burns all neighbours)', { spreadMod: 1 }, () => {
        const g = newCity(0)
        for (let x = 4; x <= 18; x++) step(g, { tool: T.ROAD, place: [x, 8] })
        step(g, { tool: T.PLANT, place: [10, 9] })
        step(g, { tool: T.IND, place: [9, 9] })
        step(g, { tool: T.IND, place: [11, 9] })
        for (let x = 8; x <= 12; x++) step(g, { tool: T.RES, place: [x, 7] })
        for (let x = 9; x <= 11; x++) step(g, { tool: T.RES, place: [x, 6] })
        for (let t = 0; t < CFG.yearTicks * 6; t++) step(g, {})
        // light the centre house directly: mod 5 may catch a neighbour or two,
        // mod 1 must ignite every neighbour at once
        g.grid[idx(10, 7)].burn = CFG.fireYears
        let spreads = 0
        for (let t = 0; t < CFG.yearTicks * 2; t++) {
            step(g, {})
            spreads += g.events.filter((e) => e.type === 'spread').length
        }
        return spreads <= 2
    })

    // 4. the city forgets to bill overhead: an empty field is free forever
    tryMut('overhead 20 -> 0 (an empty field costs nothing)', { overhead: 0 }, () => {
        const g = newCity(0)
        let ev = []
        for (let t = 0; t < CFG.yearTicks * 3; t++) { step(g, {}); ev = ev.concat(g.events.filter((e) => e.type === 'year')) }
        return ev.length > 0 && ev[ev.length - 1].expense === 20
    })

    // 5. fires fizzle: burn=0 ignition is silently nothing. The probe must
    //    give the strike a DEVELOPED block — plants are concrete and never
    //    burn (the tornado rule is the fire rule), and s1's rock cluster
    //    eats naive row-7 fixtures, so this mirrors the mk() disaster
    //    fixture's row-12 layout: jobs that make the blocks develop.
    tryMut('fireYears 2 -> 0 (scripted fires fizzle)', { fireYears: 0 }, () => {
        const g = newCity(1)
        for (let x = 4; x <= 18; x++) step(g, { tool: T.ROAD, place: [x, 12] })
        step(g, { tool: T.PLANT, place: [10, 11] })
        for (const [x, y] of [[9, 11], [11, 11], [12, 11]]) step(g, { tool: T.IND, place: [x, y] })
        for (const [x, y] of [[10, 13], [11, 13], [13, 13], [14, 11]]) step(g, { tool: T.RES, place: [x, y] })
        for (let t = 0; t < CFG.yearTicks * 16; t++) step(g, {})
        return g.grid.filter((c) => c.scar > 0).length > 0
    })

    // 6. commerce stops employing: the jobs mix that drags residents forward
    tryMut('jobsC 7 -> 0 (commerce creates no work)', { jobsC: 0 }, () => {
        const c = newCity(0)
        for (let x = 4; x <= 8; x++) step(c, { tool: T.ROAD, place: [x, 8] })
        step(c, { tool: T.PLANT, place: [6, 7] })
        step(c, { tool: T.IND, place: [5, 7] })
        for (let x = 5; x <= 8; x++) step(c, { tool: T.COM, place: [x, 9] })
        step(c, { tool: T.RES, place: [7, 7] })
        for (let t = 0; t < CFG.yearTicks * 10; t++) step(c, {})
        const iOnly = c.grid.reduce((n, cc) => n + (cc.t === T.IND ? cc.lvl * 14 : 0), 0)
        return c.jobs > iOnly
    })

    // 7. the upkeep schedule — a city that never pays for its roads never
    //    faces the trade-off the slack rule grades
    tryMut('road upkeep 1 -> 0 (streets are free forever)', { upkeep: { ...CFG.upkeep, [T.ROAD]: 0 } }, () => {
        const g = newCity(0)
        for (let x = 4; x <= 20; x++) step(g, { tool: T.ROAD, place: [x, 8] })
        let ev = []
        for (let t = 0; t < CFG.yearTicks * 2; t++) { step(g, {}); ev = ev.concat(g.events.filter((e) => e.type === 'year')) }
        return ev.length > 0 && ev[ev.length - 1].expense === CFG.overhead + 17
    })

    // 8. #6071 the levee radius collapses to nothing: berms stand but hold
    //    nothing, and the walled riverbank city drowns like the control
    tryMut('leveeRadius 3 -> 0 (the wall stops answering water)', { leveeRadius: 0 }, () => {
        const g = newCity(0)
        for (let x = 13; x <= 17; x++) step(g, { tool: T.ROAD, place: [x, 7] })
        step(g, { tool: T.IND, place: [14, 8] })
        step(g, { tool: T.RES, place: [15, 8] })
        step(g, { tool: T.RES, place: [16, 8] })
        step(g, { tool: T.PLANT, place: [17, 8] })
        step(g, { tool: T.ROAD, place: [14, 9] })
        step(g, { tool: T.FIRE, place: [15, 9] })
        step(g, { tool: T.LEVEE, place: [15, 6] })
        step(g, { tool: T.LEVEE, place: [16, 6] })
        while (g.year < SCEN[0].floods[0].year && !g.end) step(g, {})
        return g.grid[idx(15, 8)].t === T.RES && g.grid[idx(16, 8)].t === T.RES
    })

    // 9. #6272 the scatter law breaks in both directions: the quake never
    //    lights its rubble (the aftermath — manual and pins — never arrives),
    //    or it lights ALL of it (the aftermath is lava). One probe, two
    //    mutations: the strike must fall on the fixture (qev===2) and light a
    //    STRICT SUBSET of the rubble (1 ≤ qf < qev).
    const scatterProbe = () => {
        const q = SCEN[1].quake
        const g = newCity(1)
        for (let x = 17; x <= 19; x++) step(g, { tool: T.ROAD, place: [x, 5] })
        step(g, { tool: T.PLANT, place: [18, 6] })
        step(g, { tool: T.IND, place: [17, 4] })
        step(g, { tool: T.IND, place: [19, 4] })
        let set = false, qev = 0, qf = 0
        for (let t = 0; t < CFG.yearTicks * (q.year + 1) && !g.end; t++) {
            step(g, {})
            if (g.year === q.year - 1 && !set) { set = true; g.grid[idx(17, 4)].lvl = 2; g.grid[idx(19, 4)].lvl = 2 }
            qev += g.events.filter((e) => e.type === 'quake').length
            qf += g.events.filter((e) => e.type === 'quakefire').length
        }
        return qev === 2 && qf >= 1 && qf < qev
    }
    tryMut('quakeFireMod 3 -> 999 (the quake never lights its rubble)', { quakeFireMod: 999 }, scatterProbe)
    tryMut('quakeFireMod 3 -> 1 (the aftermath is lava)', { quakeFireMod: 1 }, scatterProbe)
}

console.log(`\ncitycheck: ${pass}/${pass + fails.length} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
fails.forEach((f) => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
