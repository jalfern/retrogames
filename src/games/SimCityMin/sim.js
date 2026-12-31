// SIMCITY-MIN — the pure simulation. step(state, input) is the whole city:
// a grid, a yearly economy, power that flows ALONG the road network with a
// range limit (long mains need relay plants), and scripted disasters.
// Zero Math.random anywhere — citycheck freezes it and replays every economy
// tick. All money is integer dollars: the ledger conserves to the dollar and
// the harness proves it every year.
//
// The one economic law everything else hangs off: RESIDENTS FOLLOW JOBS.
// Demand for each zone type is computed from the counts the OTHER types
// produce, with a hysteresis band (grow above, shrink below), so a city with
// no input settles instead of exploding or crashing — "stable" is a number
// in scripts/citycheck.mjs, not an adjective.

import { W, H, SCEN, terrainOf } from './scen.js'

export const T = { GRASS: 0, WATER: 1, ROCK: 2, ROAD: 3, PLANT: 4, RES: 5, COM: 6, IND: 7, FIRE: 8, PARK: 9, LEVEE: 10 }
export const isZone = (t) => t >= T.RES && t <= T.IND
const conducts = (t) => t === T.ROAD || t === T.PLANT

export const CFG = {
    yearTicks: 240,          // 4 s per year at 60 Hz
    powerRange: 13,          // road-graph steps a plant's current travels
    fireRadius: 5,           // Chebyshev douse radius of a fire station
    fireYears: 2,
    spreadMod: 5,            // a burning cell ignites a neighbour when (7x+13y+year)%3==0
    quakeFireMod: 3,         // #6272: quake rubble catches fire when (7x+13y+year)%3==0 —
                             // the fire law's own hash picks which rubble burns
    popPerLevel: 6,
    jobsI: 14, jobsC: 7,
    maxLvl: 4,
    overhead: 20,            // civic overhead: doing NOTHING still bills
    leveeRadius: 3,          // #6071: Chebyshev reach of a levee — a developed lot
                             // within it of ANY levee stands when the surge comes
    floodYears: 2,           // #6081: years standing water persists after a surge —
                             // the lake DRAINS (scar=3 outlives it by a year, so the
                             // water recedes before the scarred land reads bare)
    cost: { road: 10, plant: 150, res: 20, com: 20, ind: 20, fire: 160, park: 15, levee: 40, doze: 2 },
    rate: { [T.RES]: 14, [T.COM]: 20, [T.IND]: 26 },
    upkeep: { [T.ROAD]: 1, [T.PLANT]: 6, [T.FIRE]: 4, [T.PARK]: 1, [T.LEVEE]: 2 },
    growCooldown: 3,         // a level rises at most every N years per tile
    taxBest: 7,
    taxMax: 20,
}

const idx = (x, y) => y * W + x
export const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const roadAdj = (g, x, y) => N4.some(([dx, dy]) => inB(x + dx, y + dy) && g.grid[idx(x + dx, y + dy)].t === T.ROAD)

// --------------------------------------------------------------- construction ----
function place(g, x, y, toolAtTap) {
    if (!inB(x, y)) { g.events.push({ type: 'deny', why: 'OFFMAP', x, y }); return false }
    const cell = g.grid[idx(x, y)]
    // #12850: the tool stamped onto the tap at input time wins. A script-
    // driven place (the planner path) stamps its tool in the same tick, so
    // the consume-time `g.tool` is that tool anyway. Nullish, not
    // undefined-check: a JSON wire drops undefined to null, and a restored
    // snapshot must still digest a legacy unstamped tap with the tool in hand.
    const tool = toolAtTap ?? g.tool
    if (tool === 'doze') {
        if (cell.t < T.ROAD) { g.events.push({ type: 'deny', why: 'NOTHING', x, y }); return false }
        if (g.funds < CFG.cost.doze) { g.events.push({ type: 'deny', why: 'BROKE', x, y }); return false }
        g.funds -= CFG.cost.doze
        g.spent += CFG.cost.doze
        cell.t = T.GRASS; cell.lvl = 0; cell.burn = 0; cell.flood = 0
        g.events.push({ type: 'doze', x, y, cost: CFG.cost.doze })
        return true
    }
    if (cell.t !== T.GRASS || cell.burn) { g.events.push({ type: 'deny', why: 'GROUND', x, y }); return false }
    const cost = CFG.cost[[null, null, null, 'road', 'plant', 'res', 'com', 'ind', 'fire', 'park', 'levee'][tool]]
    if (cost === undefined) { g.events.push({ type: 'deny', why: 'TOOL', x, y }); return false }
    if (tool !== T.ROAD && !roadAdj(g, x, y)) { g.events.push({ type: 'deny', why: 'NOROAD', x, y }); return false }
    if (g.funds < cost) { g.events.push({ type: 'deny', why: 'BROKE', x, y }); return false }
    g.funds -= cost
    g.spent += cost
    cell.t = tool
    cell.flood = 0            // #6081: construction displaces standing water
    g.events.push({ type: 'place', t: tool, x, y, cost })
    return true
}

// ------------------------------------------------------------------- the grid ----
// Power travels the ROAD graph (ducts under the street): BFS from every plant
// through road/plant cells, `powerRange` steps. A zone is lit when a
// neighbour cell is lit. Recomputed every tick — it is 384 cells, the renderer
// may draw wires live without lying.
export function litSet(g) {
    const lit = new Set()
    const q = []
    for (let i = 0; i < g.grid.length; i++) {
        if (g.grid[i].t === T.PLANT) { lit.add(i); q.push([i, 0]) }
    }
    while (q.length) {
        const [i, d] = q.shift()
        if (d >= CFG.powerRange) continue
        const x = i % W, y = (i - x) / W
        for (const [dx, dy] of N4) {
            const nx = x + dx, ny = y + dy
            if (!inB(nx, ny)) continue
            const ni = idx(nx, ny)
            if (lit.has(ni) || !conducts(g.grid[ni].t)) continue
            lit.add(ni); q.push([ni, d + 1])
        }
    }
    return lit
}

const taxPen = (tax) => Math.abs(tax - CFG.taxBest) * 0.06

function indNear(g, x, y) {
    let n = 0
    for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
            if (dx * dx + dy * dy > 9) continue
            const nx = x + dx, ny = y + dy
            if (inB(nx, ny) && g.grid[idx(nx, ny)].t === T.IND) n++
        }
    }
    return n
}

// #12812 the smog field, made readable: the SAME poison the year economy
// reads (the −0.15·smog growth term and the −0.3·smog income term) exposed
// as derived state for the renderer — a read-only walk, no grid field,
// `stateHash` untouched (the smolder's contract). Maps cell index → IND
// stack count for every non-industrial cell with industry within 3 tiles;
// IND itself is the source, never the victim, so it stays out of the map.
export function smogSet(g) {
    const m = new Map()
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            if (g.grid[idx(x, y)].t === T.IND) continue
            const n = indNear(g, x, y)
            if (n > 0) m.set(idx(x, y), n)
        }
    }
    return m
}

// developed residents within reach — the workforce industry consumes. An
// industry tile bootstraps at level 1 (the jobs that residents follow), but it
// only rises PAST level 1 while homes stand nearby; a bare stack of factories
// with no neighbourhood stalls at one level, so industry can no longer
// outgrow the city. This is the RCI leg the one-street trap exploited.
function resNear(g, x, y) {
    let n = 0
    for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
            if (dx * dx + dy * dy > 9) continue
            const nx = x + dx, ny = y + dy
            if (!inB(nx, ny)) continue
            const c = g.grid[idx(nx, ny)]
            if (c.t === T.RES && c.lvl > 0) n++
        }
    }
    return n
}
const adjOf = (g, x, y, t) => N4.filter(([dx, dy]) => inB(x + dx, y + dy) && g.grid[idx(x + dx, y + dy)].t === t).length

function nearDeveloped(g, x, y) {
    // the strike cell: a scripted fire hits the city WHERE THE CITY IS —
    // the nearest developed burnable cell anywhere on the map, not just at
    // the script's corner (a city that never built at the corner never
    // burned at all). Fixed scan order, strict < on distance: the pick is
    // deterministic and ties go to the lower cell index.
    let best = null, bd = Infinity
    for (let i = 0; i < g.grid.length; i++) {
        const c = g.grid[i]
        if (c.burn) continue
        if (!isZone(c.t) || c.lvl <= 0) continue
        const nx = i % W, ny = (i - nx) / W
        const d = (nx - x) * (nx - x) + (ny - y) * (ny - y)
        if (d < bd) { bd = d; best = [nx, ny] }
    }
    return best
}

// #6110 the strike law, in one place. The seed cell when it stands developed,
// else the nearest developed burnable cell — the rule the strike loop runs and
// the rule the fire forecast (#6110) points at. ONE helper, two readers: the
// warning cannot drift from the law it warns about, because it IS the law.
export function strikeCellFor(g, x, y) {
    const at = g.grid[idx(x, y)]
    return isZone(at.t) && at.lvl > 0 ? [x, y] : nearDeveloped(g, x, y)
}

// #6099 the smolder — the fire script's year of lead time. One year before a
// seed strikes (f.year - 1), its cell SMOLDERS: a charred patch, embers
// breathing on the slow clock, an announced crackle. The smolder persists
// until the seed actually strikes (doneFire 'i'); a dud year does NOT clear
// it — the seed stays armed (the fire law's own dud rule), and so does its
// warning. Derived state: a read-only walk over the script, no grid field,
// stateHash untouched — the legibility layer shows the plan, never changes it.
export function smolderingSeeds(g) {
    const S = SCEN[g.sc]
    const out = []
    for (let i = 0; i < S.fires.length; i++) {
        const f = S.fires[i]
        if (f.year - 1 > g.year) continue           // the watch has not opened
        if (g.doneFire?.includes(i + 'i')) continue // the seed has struck
        out.push(f)
    }
    return out
}

// #6110 the fire forecast — the smolder's year of lead time, pointed at the
// damage. Same window as smolderingSeeds (the watch year on, until the seed
// strikes), and each entry carries the cell the fire law will strike, computed
// through strikeCellFor — the strike loop's own helper. Derived state: a
// read-only walk over the script, no grid field, stateHash untouched — the
// smolder's own precedent, one layer further: the smolder says SOMETHING is
// coming, the forecast says WHERE. The forecast is the city as it stands; the
// strike is the city as the strike year's economy left it — one growth beat of
// honest uncertainty (the original never told you where the fire would break
// either), and a station inside the marked cell's douse ring answers it either
// way. A null strike is the dud year made visible: nothing developed anywhere.
export function fireForecasts(g) {
    const S = SCEN[g.sc]
    const out = []
    for (let i = 0; i < S.fires.length; i++) {
        const f = S.fires[i]
        if (f.year - 1 > g.year) continue           // the watch has not opened
        if (g.doneFire?.includes(i + 'i')) continue // the seed has struck
        out.push({ i, x: f.x, y: f.y, strike: strikeCellFor(g, f.x, f.y) })
    }
    return out
}

// #6213 the earth's tell — derived state, the smolder's own precedent: ONE
// year before the quake the ground stirs, and the shell cracks the epicenter
// open as a warning. No grid field, no hash movement; yearTick pushes the
// matching `quakewatch` event on the same law (q.year - 1 === g.year — and
// years only ever climb +1, so the watch opens exactly once). Null outside
// the watch year: the crack is the warning, never the quake itself.
export function quakeWatch(g) {
    const q = SCEN[g.sc].quake
    if (!q || q.year - 1 !== g.year || g.doneQuake) return null
    return { x: q.x, y: q.y, r: q.r }
}

// --------------------------------------------------------------- the economy ----
function yearTick(g) {
    const S = SCEN[g.sc]
    g.year++
    const lit = litSet(g)
    const P = g.pop, J = g.jobs
    // RCI demand snapshot (#6056): the counters the zone loop below fills with
    // the sim's OWN grow/shrink verdicts — the original's signature instrument,
    // read by the shell's bars. Desire, not the phase-gated build: a lot that
    // WANTS up counts even on an off-beat year. Reset every year.
    const dem = g.demand
    dem.res.up = dem.res.down = dem.res.n = 0
    dem.com.up = dem.com.down = dem.com.n = 0
    dem.ind.up = dem.ind.down = dem.ind.n = 0
    let income = 0
    let expense = CFG.overhead
    let pop = 0, jobs = 0
    const stations = []
    for (let i = 0; i < g.grid.length; i++) if (g.grid[i].t === T.FIRE) stations.push(i)

    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            const c = g.grid[idx(x, y)]
            c.lit = false
            for (const [dx, dy] of N4) {
                if (inB(x + dx, y + dy) && lit.has(idx(x + dx, y + dy))) { c.lit = true; break }
            }
            if (c.scar > 0) c.scar--
            if (c.flood > 0) c.flood--   // #6081: the lake drains one year per yearTick
            expense += CFG.upkeep[c.t] || 0
            if (!isZone(c.t)) continue
            if (c.burn) continue
            const roadA = roadAdj(g, x, y)
            const parks = adjOf(g, x, y, T.PARK)
            const water = adjOf(g, x, y, T.WATER)
            const smog = c.t === T.IND ? 0 : indNear(g, x, y)
            const nearFire = stations.some((si) => Math.max(Math.abs((si % W) - x), Math.abs(((si - (si % W)) / W) - y)) <= CFG.fireRadius)
            let qv = 0
            if (c.t === T.RES) {
                const jobF = J > P + 6 ? 1.4 : (J > 0 && J >= P * 0.65 ? 0.45 : -0.9)
                qv = jobF + (c.lit ? 0.4 : -1.6) + (roadA ? 0 : -1.3) + 0.15 * parks - 0.15 * smog - taxPen(g.tax) + (nearFire ? 0.2 : -0.2)
            } else if (c.t === T.COM) {
                qv = (P >= c.lvl * 24 + 16 ? 1.15 : -0.85) + (c.lit ? 0.45 : -1.6) + (roadA ? 0 : -1.3) + 0.1 * parks - taxPen(g.tax)
            } else {
                // IND is the one zone that can outgrow the city. It bootstraps
                // at level 1 (no workforce needed to break ground — that is the
                // job base residents then follow), but rises PAST level 1 only
                // while homes stand within reach. A bare stack of factories with
                // no neighbourhood stalls at one level: the one-street trap.
                const qv0 = 0.85 + (c.lit ? 0.3 : -1.6) + (roadA ? 0 : -1.3) - taxPen(g.tax) - (g.tax > 13 ? 0.6 : 0)
                qv = (c.lvl >= 1 && resNear(g, x, y) < 1) ? qv0 - 1.5 : qv0
            }
            // the demand tally (#6056) mirrors the two growth branches below
            // MINUS the build beat: up when the lot wants a level, down when
            // it wants out (and stands to lose one). Exclusive per lot, so
            // up+down never exceeds the lots that exist. Burning lots are
            // skipped above — a burning block is not demand, it is ash waiting.
            const dk = c.t === T.RES ? dem.res : c.t === T.COM ? dem.com : dem.ind
            dk.n++
            const wantsUp = qv >= 0.7 && c.lit && roadA && c.lvl < CFG.maxLvl
            if (wantsUp) dk.up++
            else if ((qv <= -0.4 || !c.lit || !roadA) && c.lvl > 0) dk.down++
            // growth is BLOCK BY BLOCK: a level only rises when the demand
            // says yes AND the construction cooldown has run out, so a city
            // ratchets toward its job base instead of saturating in a season
            // block-by-block growth with a per-cell phase: every tile builds
            // on a growCooldown-year beat, but tiles start at different beats
            // (by position and level). Unphased, a synchronised town PULSEs
            // half-a-level every cycle — that is what failed the stability pin.
            const phase = (x * 7 + y * 13 + c.lvl * 2) % CFG.growCooldown
            if (qv >= 0.7 && c.lit && roadA && c.lvl < CFG.maxLvl && g.year % CFG.growCooldown === phase) c.lvl++
            else if (qv <= -0.4 || !c.lit || !roadA) c.lvl = Math.max(0, c.lvl - 1)
            if (c.lvl > 0) {
                if (c.t === T.RES) pop += c.lvl * CFG.popPerLevel
                jobs += c.t === T.IND ? c.lvl * CFG.jobsI : c.t === T.COM ? c.lvl * CFG.jobsC : 0
                const v = 1 + (c.lit ? 1 : 0) + 0.5 * parks + 0.5 * water - 0.3 * smog - 0.3 * c.scar
                income += Math.max(0, Math.round(c.lvl * Math.max(0.2, v) * CFG.rate[c.t] * g.tax / 100))
            }
        }
    }

    // #6099 the smolder's crackle: ONE year before a seed strikes, the city
    // hears it — the seed is armed and the map says so (drawCell reads
    // smolderingSeeds: charred patch, breathing embers; derived state, no
    // grid field). Years only ever advance +1 (step's yearTick), so
    // f.year === g.year + 1 fires exactly once per seed. A dud does not
    // re-announce: the seed stays armed and keeps smoldering, the script is
    // never mutated, and the hash never moves.
    for (let i = 0; i < S.fires.length; i++) {
        const f = S.fires[i]
        if (f.year !== g.year + 1 || g.doneFire?.includes(i + 'i')) continue
        // #6110: the crackle carries the forecast — the cell the fire law will
        // strike, computed on the same city the player is looking at (the
        // strike loop below runs the identical helper on the strike year's
        // economy). The toast can now point at the damage, not just the seed.
        g.events.push({ type: 'firewatch', x: f.x, y: f.y, year: g.year, strike: strikeCellFor(g, f.x, f.y) })
    }

    // disasters: scripted ignition, deterministic spread, stations douse
    for (let i = 0; i < S.fires.length; i++) {
        const f = S.fires[i]
        // a seed stays armed until it finds something to burn: it strikes
        // the nearest developed cell on the map — the city where the city
        // is — so a competent game always sees its disasters. A city with
        // nothing built anywhere gets one announced dud; the retry after
        // that is silent, and the script itself is never mutated.
        if (f.year > g.year || g.doneFire?.includes(i + 'i')) continue
        // plants are concrete — they stand (the tornado rule is the fire
        // rule): an undoused fire burns blocks and scar, never the grid.
        // #6110: the strike runs the forecast's own helper — the law is one
        // code path, so the marked cell and the struck cell cannot disagree
        // about what the law is (only about the year's growth).
        const cell = strikeCellFor(g, f.x, f.y)
        if (cell) {
            g.doneFire.push(i + 'i')
            g.grid[idx(cell[0], cell[1])].burn = CFG.fireYears
            g.events.push({ type: 'fire', x: cell[0], y: cell[1], year: g.year })
        } else if (!g.doneFire.includes(i + 'd')) {
            g.doneFire.push(i + 'd')
            g.events.push({ type: 'dudfire', x: f.x, y: f.y, year: g.year })
        }
    }
    // floods (#6062): the river's second signature disaster — a scripted surge
    // drowns DEVELOPED zones in the floodplain: cells within the seed's
    // Chebyshev radius that touch water (8-adjacency — water spreads
    // diagonally). Roads and plants stand (graded corridor, concrete — the
    // fire laws), parks stand, and burning lots are skipped — fire already
    // owns that cell's fate. Deterministic: fixed grid scan, no dice, and a
    // set operation cannot tie. The surge strikes once per seed, in the
    // yearTick that makes f.year — after the economy has counted the year
    // that just passed, exactly like the fire script above.
    //
    // #6071 — the levee answers water. A developed lot within Chebyshev
    // reach of ANY levee stands: the wall holds the river back from the
    // district behind it, the same radius language as the floodplain and
    // the station's douse ring. A held lot is NOT silent — it reports a
    // `floodheld` event so the shell can show the wall doing its job. The
    // reach is checked per lot against the levee map frozen at the surge:
    // fixed scan order, no dice, and building a levee mid-sweep cannot
    // save a lot already drowned earlier in the same yearTick.
    for (let i = 0; i < (S.floods || []).length; i++) {
        const f = S.floods[i]
        if (f.year > g.year || g.doneFlood.includes(i)) continue
        g.doneFlood.push(i)
        const levees = []
        for (let li = 0; li < g.grid.length; li++) if (g.grid[li].t === T.LEVEE) levees.push(li)
        const walled = (x, y) => levees.some((li) => {
            const lx = li % W, ly = (li - lx) / W
            return Math.max(Math.abs(x - lx), Math.abs(y - ly)) <= CFG.leveeRadius
        })
        for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
                if (Math.max(Math.abs(x - f.x), Math.abs(y - f.y)) > f.r) continue
                const c = g.grid[idx(x, y)]
                if (!isZone(c.t) || c.lvl <= 0 || c.burn) continue
                let touches = false
                for (let dy = -1; dy <= 1 && !touches; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        const nx = x + dx, ny = y + dy
                        if (inB(nx, ny) && g.grid[idx(nx, ny)].t === T.WATER) { touches = true; break }
                    }
                }
                if (!touches) continue
                if (walled(x, y)) { g.events.push({ type: 'floodheld', x, y, year: g.year }); continue }
                c.t = T.GRASS; c.lvl = 0; c.burn = 0; c.scar = 3
                // #6081: the drowned lot keeps its water — standing flood for
                // CFG.floodYears, so the surge leaves a visible lake that drains
                // instead of a scar pixel-identical to fire ash.
                c.flood = CFG.floodYears
                g.events.push({ type: 'flood', x, y, year: g.year })
            }
        }
    }
    // earthquake (#6213): the original's fourth disaster. The ground opens and
    // every DEVELOPED lot inside the epicenter's Chebyshev radius falls to
    // scar — zones only (the flood law, tightened): roads, plants, stations,
    // parks and levees STAND, the grid is engineered and the lots are not.
    // Burning lots are skipped — fire already owns that cell's fate. No
    // counter-answer exists in 1989 and none is invented here: the quake is
    // placement, not hardware — a city that builds away from its epicenters
    // never feels it. The year before, the ground stirs: a `quakewatch` event
    // (the shell's crack marker reads quakeWatch — derived, like the smolder).
    // One fixed grid scan, no dice; the strike happens once per scenario, in
    // the yearTick that makes q.year — after the economy, exactly like the
    // fire and flood scripts above. #6272: the quake also pays for its
    // collapse — scattered rubble catches fire, and the fire lifecycle below
    // owns the aftermath in the SAME yearTick.
    const q = S.quake
    if (q) {
        if (q.year - 1 === g.year && !g.doneQuake) {
            g.events.push({ type: 'quakewatch', x: q.x, y: q.y, r: q.r, year: g.year })
        } else if (q.year === g.year && !g.doneQuake) {
            g.doneQuake = true
            for (let y = 0; y < H; y++) {
                for (let x = 0; x < W; x++) {
                    if (Math.max(Math.abs(x - q.x), Math.abs(y - q.y)) > q.r) continue
                    const c = g.grid[idx(x, y)]
                    if (!isZone(c.t) || c.lvl <= 0 || c.burn) continue
                    c.t = T.GRASS; c.lvl = 0; c.burn = 0; c.scar = 3
                    g.events.push({ type: 'quake', x, y, year: g.year })
                    // #6272 the aftermath: the fire law's OWN hash picks which
                    // rubble burns — (7x+13y+year) under quakeFireMod, the
                    // spread's family, so the scatter is as deterministic as
                    // the collapse. Lit rubble joins the burn list below in
                    // this same yearTick and the fire law owns it from there:
                    // a station douses, the hash spreads to developed
                    // neighbours, the clock burns out to scar.
                    if ((x * 7 + y * 13 + g.year) % CFG.quakeFireMod === 0) {
                        c.burn = CFG.fireYears
                        g.events.push({ type: 'quakefire', x, y, year: g.year })
                    }
                }
            }
        }
    }
    if (S.tornado && g.year >= S.tornado.startYear && g.year - S.tornado.startYear < S.tornado.path.length) {
        const [tx, ty] = S.tornado.path[g.year - S.tornado.startYear]
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const nx = tx + dx, ny = ty + dy
                if (!inB(nx, ny)) continue
                const c = g.grid[idx(nx, ny)]
                if (c.t === T.PLANT) continue      // plants are concrete; they stand
                if (c.t >= T.ROAD && c.t !== T.WATER && c.t !== T.ROCK) {
                    const was = c.t
                    c.t = T.GRASS; c.lvl = 0; c.burn = 0; c.scar = 3
                    g.events.push({ type: 'wreck', x: nx, y: ny, was, year: g.year })
                }
            }
        }
        g.tornadoAt = [tx, ty]
        g.events.push({ type: 'tornado', x: tx, y: ty, year: g.year })
    } else if (g.tornadoAt) {
        g.tornadoAt = null
    }
    // fire lifecycle: doused first (a station near a fire wins), then spread, then burnout
    const burns = []
    for (let i = 0; i < g.grid.length; i++) if (g.grid[i].burn) burns.push(i)
    for (const i of burns) {
        const x = i % W, y = (i - x) / W
        if (stations.some((si) => Math.max(Math.abs((si % W) - x), Math.abs(((si - (si % W)) / W) - y)) <= CFG.fireRadius)) {
            g.grid[i].burn = 0
            g.events.push({ type: 'doused', x, y, year: g.year })
            continue
        }
        const c = g.grid[i]
        c.burn--
        if (c.burn > 0) {
            for (const [dx, dy] of N4) {
                const nx = x + dx, ny = y + dy
                if (!inB(nx, ny)) continue
                const n = g.grid[idx(nx, ny)]
                if (n.burn || !isZone(n.t) || n.lvl <= 0) continue
                if ((nx * 7 + ny * 13 + g.year) % CFG.spreadMod === 0) {
                    n.burn = CFG.fireYears
                    g.events.push({ type: 'spread', x: nx, y: ny, year: g.year })
                }
            }
        } else {
            const was = c.t
            c.t = T.GRASS; c.lvl = 0; c.scar = 3; c.gc = 0
            g.events.push({ type: 'ash', x, y, was, year: g.year })
        }
    }

    g.income = income
    g.expense = expense
    g.funds += income - expense
    g.score += income
    g.pop = pop
    g.jobs = jobs
    g.popHistory.push(pop)
    g.events.push({ type: 'year', year: g.year, income, expense, spent: g.spent, delta: income - expense - g.spent, pop, funds: g.funds })
    g.spent = 0
    if (g.funds < 0) { g.end = 'lose'; g.endWhy = 'BANKRUPT'; g.events.push({ type: 'lose', why: 'BANKRUPT', year: g.year }) }
    else if (g.pop >= S.target) { g.end = 'win'; g.endWhy = 'POP'; g.events.push({ type: 'win', pop: g.pop, year: g.year }) }
    else if (g.year >= S.deadline) { g.end = 'lose'; g.endWhy = 'MISSED'; g.events.push({ type: 'lose', why: 'MISSED', year: g.year, pop: g.pop }) }
}

// ------------------------------------------------------------------- the loop ----
// One honest constructor. The state carries ONLY `sc` — scenario config is
// read from the import when needed, so structuredClone(state) round-trips
// without dragging config (or a function) through it.
export function newCity(scenIdx = 0, { fundsCut = 0 } = {}) {
    const rows = terrainOf(scenIdx)
    const S = SCEN[scenIdx]
    const grid = []
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            const ch = rows[y][x]
            grid.push({ t: ch === '~' ? T.WATER : ch === '#' ? T.ROCK : T.GRASS, lvl: 0, scar: 0, burn: 0, flood: 0, lit: false, gc: 0 })
        }
    }
    if (S.seed) {
        for (const [x, y] of S.seed.roads || []) grid[idx(x, y)].t = T.ROAD
        for (const [x, y] of S.seed.plants || []) grid[idx(x, y)].t = T.PLANT
    }
    return {
        sc: scenIdx,
        tick: 0, year: 0, yTick: 0, spent: 0,
        funds: S.funds - fundsCut, tax: S.tax, tool: T.ROAD,
        pop: 0, jobs: 0, income: 0, expense: 0, score: 0,
        // RCI demand snapshot (#6056): per zone type, the grow/shrink verdict
        // counts yearTick made for the year just past. Read-only output for the
        // shell's bars — deliberately NOT in stateHash, so replays and pins
        // compare the world, never the readout.
        demand: { res: { up: 0, down: 0, n: 0 }, com: { up: 0, down: 0, n: 0 }, ind: { up: 0, down: 0, n: 0 } },
        grid, events: [], end: null, endWhy: null,
        doneFire: [], doneFlood: [], doneQuake: false, tornadoAt: null, popHistory: [], inbox: [],
        cursor: { x: 11, y: 8 },
    }
}

// The cursor is a BRUSH, not a clock: moving it is a state mutation, not a
// step. The old shell ran a full step() per arrow press (time passed, a year
// could end, and its events were spliced away before the UI ever saw them).
export function moveCursor(g, dx, dy) {
    g.cursor.x = Math.max(0, Math.min(W - 1, g.cursor.x + dx))
    g.cursor.y = Math.max(0, Math.min(H - 1, g.cursor.y + dy))
    return g
}

// Taps are REQUESTS, not booleans: the shell pushes one per press (keyboard
// or pointer, wherever the brush is) and the city digests at most one per
// tick. Two quick taps are two placements, not one. A tap carries the tool
// in hand AT PRESS TIME (#12850): the frame loop re-stamps `g.tool` every
// frame, so a tool read at CONSUME time would build a queued tap with the
// NEW tool — on a slow device, or a fast double-tap into T, the wrong thing
// gets built or the tap dies on a deny. `tool === undefined` (a script-
// driven tap) keeps the old law: the consume-time `g.tool`.
export const INBOX_CAP = 8
export function tapInbox(g, x, y, tool) {
    if (g.inbox.length < INBOX_CAP) g.inbox.push(tool === undefined ? [x, y] : [x, y, tool])
    return g
}

export function step(g, input = {}) {
    g.events = []
    if (g.end) return g
    g.tick++
    if (input.tool !== undefined) g.tool = input.tool
    if (input.tax !== undefined) g.tax = Math.max(0, Math.min(CFG.taxMax, input.tax))
    if (input.cursor) {
        g.cursor.x = Math.max(0, Math.min(W - 1, input.cursor[0]))
        g.cursor.y = Math.max(0, Math.min(H - 1, input.cursor[1]))
    }
    const spot = input.place || (g.inbox.length ? g.inbox.shift() : null)
    if (spot) place(g, spot[0], spot[1], spot[2])
    if (g.yTick < CFG.yearTicks - 1) g.yTick++
    else { g.yTick = 0; yearTick(g) }
    return g
}

export function stateHash(g) {
    const cells = []
    for (let i = 0; i < g.grid.length; i++) {
        const c = g.grid[i]
        if (c.t !== 0 || c.lvl || c.burn || c.scar || c.flood || c.gc) cells.push(`${i}:${c.t}/${c.lvl}/${c.burn}/${c.scar}/${c.flood}/${c.gc}`)
    }
    return [g.tick, g.year, g.funds, g.tax, g.pop, g.jobs, g.score, g.tool, g.end, g.endWhy,
        g.cursor.x, g.cursor.y, g.inbox.length, g.doneFire.join('-'), g.doneFlood.join('-'), g.doneQuake ? 1 : 0, JSON.stringify(g.tornadoAt), cells.join(',')].join('|')
}
