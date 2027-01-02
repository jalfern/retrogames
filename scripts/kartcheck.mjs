// kartcheck — SUPER MARIO KART's Node gate (no browser, ~3 s).
//
// Three contracts, in the order the repo has learned to demand them:
//  1. the CIRCUIT is audited as DATA before anyone drives on it — minimum
//     radius, no self-crossing road, every feature on asphalt;
//  2. the GP is WON, in Node, by the same autopilot the attract demo
//     replays — from last place, and again with every item box deleted
//     (the slack rule), with checkpoints held honest by an explicit
//     infield-cut probe;
//  3. the machine is DETERMINISTIC: the same race twice, hash for hash.
// `--mutate` breaks the checkpoint gate and demands this file go red —
// a check that cannot fail is a check that is not watching.

import { readFileSync, writeFileSync } from 'node:fs'
import { TRACK, COURSES, DONUT, GHOST, BOWSER, BOOSTS, BOXES, SLICKS, CHECKPOINTS, surfaceAt } from '../src/games/MarioKart/track.js'
import { makeGame, step, stateHash, fmtTime, CFG, CCS, DRIVERS } from '../src/games/MarioKart/sim.js'
import { decide } from '../src/games/MarioKart/planner.js'
import { SNES, KART, buildSky, grainShift, DRIVER_COLORS } from '../src/games/MarioKart/art.js'

const R = { fail: 0 }
const check = (label, ok, detail = '') => {
    console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  (' + detail + ')' : ''}`)
    if (!ok) R.fail++
}

const T = TRACK
const WALL = T.WALL_R

// a "grey" is a low-saturation mid tone: the road must read as asphalt, and
// this is the predicate that turns "someone put the tan back" into a red line.
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const isGrey = (h) => { const [r, g, b] = rgb(h); return Math.abs(r - g) < 16 && Math.abs(g - b) < 16 && r > 70 && r < 210 }

console.log('— circuit (data audit) —')
let minR = Infinity; let minI = 0
for (let i = 0; i < T.N; i++) {
    const k = Math.abs(T.pts[i].k)
    if (k > 1e-9 && 1 / k < minR) { minR = 1 / k; minI = i }
}
check('drivable: min radius >= 200 (flat-out at top speed)', minR >= 200, `minR ${minR.toFixed(0)} at s=${T.pts[minI].s.toFixed(0)}`)

const HALF = WALL + 16
let crossings = 0
for (let i = 0; i < T.N; i += 2) {
    for (let j = 0; j < T.N; j += 2) {
        if (i === j) continue
        let arc = Math.abs(T.pts[j].s - T.pts[i].s)
        arc = Math.min(arc, T.len - arc)
        if (arc < 750) continue
        const A = T.pts[i]; const B = T.pts[j]
        if (Math.hypot(A.x - B.x, A.y - B.y) > HALF * 2 + 40) continue
        const ax = Math.cos(A.a + Math.PI / 2); const ay = Math.sin(A.a + Math.PI / 2)
        const bx = Math.cos(B.a + Math.PI / 2); const by = Math.sin(B.a + Math.PI / 2)
        const x1 = A.x - ax * HALF, y1 = A.y - ay * HALF, x2 = A.x + ax * HALF, y2 = A.y + ay * HALF
        const x3 = B.x - bx * HALF, y3 = B.y - by * HALF, x4 = B.x + bx * HALF, y4 = B.y + by * HALF
        const ccw = (px, py, qx, qy, rx, ry) => (rx - px) * (qy - py) - (qx - px) * (ry - py)
        if (ccw(x1, y1, x2, y2, x3, y3) * ccw(x1, y1, x2, y2, x4, y4) < 0 &&
            ccw(x3, y3, x4, y4, x1, y1) * ccw(x3, y3, x4, y4, x2, y2) < 0) crossings++
    }
}
check('road never crosses itself', crossings === 0, `${crossings} crossings`)
check('4 checkpoint gates', CHECKPOINTS.length === 4)

const offBoost = BOOSTS.filter((b) => surfaceAt(b.x, b.y, b.i).surf !== 'road').length
check('every dash panel on asphalt', offBoost === 0)
const offBox = BOXES.filter((b) => surfaceAt(b.x, b.y, -1).surf !== 'road').length
check('every item box on asphalt', offBox === 0)
const offSlick = SLICKS.filter((s) => surfaceAt(s.x, s.y, s.i).surf !== 'road').length
check('every oil slick on asphalt', offSlick === 0)
const slickSpill = SLICKS.filter((s) => Math.abs(s.lat) + s.r > TRACK.ROAD_R).length
check('every slick’s stain fits inside the road', slickSpill === 0)
check('the circuit carries four oil slicks', SLICKS.length === 4)
check('no slick before the first corner’s exit (the launch zone stays clean)', SLICKS.every((s) => s.s > T.len * 0.2))

// #11343: course two is audited by the SAME laws before anyone drives on it.
// A second course that evades the first course's audit is not a second
// course, it is a bug with a palette.
console.log('— course two: DONUT PLAINS 1 (the same data audit) —')
{
    const D = DONUT
    let dMinR = Infinity; let dMinI = 0
    for (let i = 0; i < D.N; i++) {
        const k = Math.abs(D.pts[i].k)
        if (k > 1e-9 && 1 / k < dMinR) { dMinR = 1 / k; dMinI = i }
    }
    check('DONUT drivable: min radius >= 200 (flat-out at top speed)', dMinR >= 200, `minR ${dMinR.toFixed(0)} at s=${D.pts[dMinI].s.toFixed(0)}`)

    const dHALF = D.WALL_R + 16
    let dCross = 0
    for (let i = 0; i < D.N; i += 2) {
        for (let j = 0; j < D.N; j += 2) {
            if (i === j) continue
            let arc = Math.abs(D.pts[j].s - D.pts[i].s)
            arc = Math.min(arc, D.len - arc)
            if (arc < 750) continue
            const A = D.pts[i]; const B = D.pts[j]
            if (Math.hypot(A.x - B.x, A.y - B.y) > dHALF * 2 + 40) continue
            const ax = Math.cos(A.a + Math.PI / 2); const ay = Math.sin(A.a + Math.PI / 2)
            const bx = Math.cos(B.a + Math.PI / 2); const by = Math.sin(B.a + Math.PI / 2)
            const x1 = A.x - ax * dHALF, y1 = A.y - ay * dHALF, x2 = A.x + ax * dHALF, y2 = A.y + ay * dHALF
            const x3 = B.x - bx * dHALF, y3 = B.y - by * dHALF, x4 = B.x + bx * dHALF, y4 = B.y + by * dHALF
            const ccw = (px, py, qx, qy, rx, ry) => (rx - px) * (qy - py) - (qx - px) * (ry - py)
            if (ccw(x1, y1, x2, y2, x3, y3) * ccw(x1, y1, x2, y2, x4, y4) < 0 &&
                ccw(x3, y3, x4, y4, x1, y1) * ccw(x3, y3, x4, y4, x2, y2) < 0) dCross++
        }
    }
    check('DONUT road never crosses itself', dCross === 0, `${dCross} crossings`)
    check('DONUT carries 4 checkpoint gates', D.CHECKPOINTS.length === 4)

    const dOffBoost = D.BOOSTS.filter((b) => D.surfaceAt(b.x, b.y, b.i).surf !== 'road').length
    check('DONUT: every dash panel on asphalt', dOffBoost === 0)
    const dOffBox = D.BOXES.filter((b) => D.surfaceAt(b.x, b.y, -1).surf !== 'road').length
    check('DONUT: every item box on asphalt', dOffBox === 0)
    const dOffSlick = D.SLICKS.filter((s) => D.surfaceAt(s.x, s.y, s.i).surf !== 'road').length
    check('DONUT: every oil slick on asphalt', dOffSlick === 0)
    const dSpill = D.SLICKS.filter((s) => Math.abs(s.lat) + s.r > D.ROAD_R).length
    check('DONUT: every slick’s stain fits inside the road', dSpill === 0)
    check('DONUT carries four oil slicks', D.SLICKS.length === 4)
    check('DONUT: no slick before the first corner’s exit', D.SLICKS.every((s) => s.s > D.len * 0.2))
    const dScen = D.SCENERY.filter((sc) => { const s = D.surfaceAt(sc.x, sc.y, -1).surf; return s === 'road' || s === 'kerb' }).length
    check('DONUT: scenery never stands on the road or kerb', dScen === 0, `${dScen} offenders`)

    // the river is this course's signature — and it is DATA, render-only:
    // MARIO carries no band, DONUT's start gate stands clear of the water,
    // and the centerline crosses the band on exactly two bridges (one per
    // side), each bridge crossing both banks once.
    check('DONUT carries a river band; MARIO does not', !!D.river && !TRACK.river, D.river ? `y ${D.river.y0}-${D.river.y1}` : 'none')
    check('DONUT: the start gate stands clear of the river',
        D.pts[0].y < D.river.y0 - D.WALL_R || D.pts[0].y > D.river.y1 + D.WALL_R, `start y ${D.pts[0].y.toFixed(0)}`)
    let e0 = 0; let e1 = 0
    for (let i = 0; i < D.N; i++) {
        const a = D.pts[i].y; const b = D.pts[(i + 1) % D.N].y
        if ((a - D.river.y0) * (b - D.river.y0) < 0) e0++
        if ((a - D.river.y1) * (b - D.river.y1) < 0) e1++
    }
    check('DONUT: the river is crossed on exactly two bridges', e0 === 2 && e1 === 2, `${e0} north-bank / ${e1} south-bank crossings`)

    // identity laws: the second course is its own race, and the franchise
    // law survives the repaint — the road stays grey (#226) while the plains
    // get their own greens and the fence gets white.
    // (the two centerlines sample at different counts — compare the overlap)
    const dN = Math.min(D.N, TRACK.N)
    const shared = D.pts.slice(0, dN).filter((p, i) => Math.abs(p.x - TRACK.pts[i].x) < 1 && Math.abs(p.y - TRACK.pts[i].y) < 1).length
    check('DONUT is its own race (centerline differs from MARIO)', shared < dN * 0.5, `${shared}/${dN} shared samples`)
    const dpal = { ...SNES, ...(D.palette || {}) }
    check('DONUT: the road stays grey (#226 franchise law)', isGrey(dpal.road) && dpal.road === SNES.road, dpal.road)
    check('DONUT: its own greens and a white fence', dpal.grass !== SNES.grass && dpal.barrier !== SNES.barrier && dpal.barrierTop !== SNES.barrierTop,
        `${dpal.grass} / ${dpal.barrier}`)
    check('the arcade carries four courses', COURSES.length === 4 && COURSES[0] === TRACK && COURSES[1] === DONUT && COURSES[2] === GHOST && COURSES[3] === BOWSER)
}

// #11165 item 3: course three is audited by the SAME laws before anyone
// drives on it — a third course that evades the audit is not a course, it
// is a bug with a night palette. The identity laws travel with the repaint:
// GHOST VALLEY 1 is its own race, the road keeps its grey (#226), and the
// swamp band obeys the same bridge law as DONUT's river.
console.log('— course three: GHOST VALLEY 1 (the same data audit) —')
{
    const GV = GHOST
    let gvMinR = Infinity; let gvMinI = 0
    for (let i = 0; i < GV.N; i++) {
        const k = Math.abs(GV.pts[i].k)
        if (k > 1e-9 && 1 / k < gvMinR) { gvMinR = 1 / k; gvMinI = i }
    }
    check('GHOST drivable: min radius >= 200 (flat-out at top speed)', gvMinR >= 200, `minR ${gvMinR.toFixed(0)} at s=${GV.pts[gvMinI].s.toFixed(0)}`)

    const gvHALF = GV.WALL_R + 16
    let gvCross = 0
    for (let i = 0; i < GV.N; i += 2) {
        for (let j = 0; j < GV.N; j += 2) {
            if (i === j) continue
            let arc = Math.abs(GV.pts[j].s - GV.pts[i].s)
            arc = Math.min(arc, GV.len - arc)
            if (arc < 750) continue
            const A = GV.pts[i]; const B = GV.pts[j]
            if (Math.hypot(A.x - B.x, A.y - B.y) > gvHALF * 2 + 40) continue
            const ax = Math.cos(A.a + Math.PI / 2); const ay = Math.sin(A.a + Math.PI / 2)
            const bx = Math.cos(B.a + Math.PI / 2); const by = Math.sin(B.a + Math.PI / 2)
            const x1 = A.x - ax * gvHALF, y1 = A.y - ay * gvHALF, x2 = A.x + ax * gvHALF, y2 = A.y + ay * gvHALF
            const x3 = B.x - bx * gvHALF, y3 = B.y - by * gvHALF, x4 = B.x + bx * gvHALF, y4 = B.y + by * gvHALF
            const ccw = (px, py, qx, qy, rx, ry) => (rx - px) * (qy - py) - (qx - px) * (ry - py)
            if (ccw(x1, y1, x2, y2, x3, y3) * ccw(x1, y1, x2, y2, x4, y4) < 0 &&
                ccw(x3, y3, x4, y4, x1, y1) * ccw(x3, y3, x4, y4, x2, y2) < 0) gvCross++
        }
    }
    check('GHOST road never crosses itself', gvCross === 0, `${gvCross} crossings`)
    check('GHOST carries 4 checkpoint gates', GV.CHECKPOINTS.length === 4)

    const gvOffBoost = GV.BOOSTS.filter((b) => GV.surfaceAt(b.x, b.y, b.i).surf !== 'road').length
    check('GHOST: every dash panel on asphalt', gvOffBoost === 0)
    const gvOffBox = GV.BOXES.filter((b) => GV.surfaceAt(b.x, b.y, -1).surf !== 'road').length
    check('GHOST: every item box on asphalt', gvOffBox === 0)
    const gvOffSlick = GV.SLICKS.filter((s) => GV.surfaceAt(s.x, s.y, s.i).surf !== 'road').length
    check('GHOST: every oil slick on asphalt', gvOffSlick === 0)
    const gvSpill = GV.SLICKS.filter((s) => Math.abs(s.lat) + s.r > GV.ROAD_R).length
    check('GHOST: every slick’s stain fits inside the road', gvSpill === 0)
    check('GHOST carries four oil slicks', GV.SLICKS.length === 4)
    check('GHOST: no slick before the first corner’s exit', GV.SLICKS.every((s) => s.s > GV.len * 0.2))
    const gvScen = GV.SCENERY.filter((sc) => { const s = GV.surfaceAt(sc.x, sc.y, -1).surf; return s === 'road' || s === 'kerb' }).length
    check('GHOST: scenery never stands on the road or kerb', gvScen === 0, `${gvScen} offenders`)

    // the swamp band is this course's signature — and it is DATA, render-only,
    // under the same bridge law as DONUT's river: the start gate stands clear
    // of the water and the centerline crosses each bank exactly twice (one
    // bridge per side: the east climb and the west run).
    check('GHOST carries a swamp band', !!GV.river, GV.river ? `y ${GV.river.y0}-${GV.river.y1}` : 'none')
    check('GHOST: the start gate stands clear of the swamp',
        GV.pts[0].y < GV.river.y0 - GV.WALL_R || GV.pts[0].y > GV.river.y1 + GV.WALL_R, `start y ${GV.pts[0].y.toFixed(0)}`)
    let gvE0 = 0; let gvE1 = 0
    for (let i = 0; i < GV.N; i++) {
        const a = GV.pts[i].y; const b = GV.pts[(i + 1) % GV.N].y
        if ((a - GV.river.y0) * (b - GV.river.y0) < 0) gvE0++
        if ((a - GV.river.y1) * (b - GV.river.y1) < 0) gvE1++
    }
    check('GHOST: the swamp is crossed on exactly two bridges', gvE0 === 2 && gvE1 === 2, `${gvE0} north-bank / ${gvE1} south-bank crossings`)

    // identity laws: the third course is its own race, and the franchise law
    // survives the night repaint — the road stays grey (#226) while the
    // valley gets its dark ground and the barrier becomes wood.
    const gvN = Math.min(GV.N, TRACK.N)
    const gvShared = GV.pts.slice(0, gvN).filter((p, i) => Math.abs(p.x - TRACK.pts[i].x) < 1 && Math.abs(p.y - TRACK.pts[i].y) < 1).length
    check('GHOST is its own race (centerline differs from MARIO)', gvShared < gvN * 0.5, `${gvShared}/${gvN} shared samples`)
    const gvpal = { ...SNES, ...(GV.palette || {}) }
    check('GHOST: the road stays grey (#226 franchise law)', isGrey(gvpal.road) && gvpal.road === SNES.road, gvpal.road)
    check('GHOST: its own night ground and a wood railing', gvpal.grass !== SNES.grass && gvpal.barrier !== SNES.barrier && gvpal.barrierTop !== SNES.barrierTop,
        `${gvpal.grass} / ${gvpal.barrier}`)
}

// #11411 stage 1: course four is audited by the SAME laws before anyone
// drives on it — a fourth course that evades the audit is not a course, it
// is a bug with a fire-glow palette. The identity laws travel with the
// repaint: BOWSER CASTLE 1 is its own race, the road keeps its grey (#226),
// and the lava moat obeys the same bridge law as DONUT's river.
console.log('— course four: BOWSER CASTLE 1 (the same data audit) —')
{
    const BW = BOWSER
    let bwMinR = Infinity; let bwMinI = 0
    for (let i = 0; i < BW.N; i++) {
        const k = Math.abs(BW.pts[i].k)
        if (k > 1e-9 && 1 / k < bwMinR) { bwMinR = 1 / k; bwMinI = i }
    }
    check('BOWSER drivable: min radius >= 200 (flat-out at top speed)', bwMinR >= 200, `minR ${bwMinR.toFixed(0)} at s=${BW.pts[bwMinI].s.toFixed(0)}`)

    const bwHALF = BW.WALL_R + 16
    let bwCross = 0
    for (let i = 0; i < BW.N; i += 2) {
        for (let j = 0; j < BW.N; j += 2) {
            if (i === j) continue
            let arc = Math.abs(BW.pts[j].s - BW.pts[i].s)
            arc = Math.min(arc, BW.len - arc)
            if (arc < 750) continue
            const A = BW.pts[i]; const B = BW.pts[j]
            if (Math.hypot(A.x - B.x, A.y - B.y) > bwHALF * 2 + 40) continue
            const ax = Math.cos(A.a + Math.PI / 2); const ay = Math.sin(A.a + Math.PI / 2)
            const bx = Math.cos(B.a + Math.PI / 2); const by = Math.sin(B.a + Math.PI / 2)
            const x1 = A.x - ax * bwHALF, y1 = A.y - ay * bwHALF, x2 = A.x + ax * bwHALF, y2 = A.y + ay * bwHALF
            const x3 = B.x - bx * bwHALF, y3 = B.y - by * bwHALF, x4 = B.x + bx * bwHALF, y4 = B.y + by * bwHALF
            const ccw = (px, py, qx, qy, rx, ry) => (rx - px) * (qy - py) - (qx - px) * (ry - py)
            if (ccw(x1, y1, x2, y2, x3, y3) * ccw(x1, y1, x2, y2, x4, y4) < 0 &&
                ccw(x3, y3, x4, y4, x1, y1) * ccw(x3, y3, x4, y4, x2, y2) < 0) bwCross++
        }
    }
    check('BOWSER road never crosses itself', bwCross === 0, `${bwCross} crossings`)
    check('BOWSER carries 4 checkpoint gates', BW.CHECKPOINTS.length === 4)

    const bwOffBoost = BW.BOOSTS.filter((b) => BW.surfaceAt(b.x, b.y, b.i).surf !== 'road').length
    check('BOWSER: every dash panel on asphalt', bwOffBoost === 0)
    const bwOffBox = BW.BOXES.filter((b) => BW.surfaceAt(b.x, b.y, -1).surf !== 'road').length
    check('BOWSER: every item box on asphalt', bwOffBox === 0)
    const bwOffSlick = BW.SLICKS.filter((s) => BW.surfaceAt(s.x, s.y, s.i).surf !== 'road').length
    check('BOWSER: every oil slick on asphalt', bwOffSlick === 0)
    const bwSpill = BW.SLICKS.filter((s) => Math.abs(s.lat) + s.r > BW.ROAD_R).length
    check('BOWSER: every slick’s stain fits inside the road', bwSpill === 0)
    check('BOWSER carries four oil slicks', BW.SLICKS.length === 4)
    check('BOWSER: no slick before the first corner’s exit', BW.SLICKS.every((s) => s.s > BW.len * 0.2))
    const bwScen = BW.SCENERY.filter((sc) => { const s = BW.surfaceAt(sc.x, sc.y, -1).surf; return s === 'road' || s === 'kerb' }).length
    check('BOWSER: scenery never stands on the road or kerb', bwScen === 0, `${bwScen} offenders`)

    // the lava moat is this course's signature — and it is DATA, render-only,
    // under the same bridge law as DONUT's river: the start gate stands clear
    // of the fire and the centerline crosses each bank exactly twice (one
    // bridge per side: the east climb and the west run).
    check('BOWSER carries a lava moat', !!BW.river, BW.river ? `y ${BW.river.y0}-${BW.river.y1}` : 'none')
    check('BOWSER: the start gate stands clear of the moat',
        BW.pts[0].y < BW.river.y0 - BW.WALL_R || BW.pts[0].y > BW.river.y1 + BW.WALL_R, `start y ${BW.pts[0].y.toFixed(0)}`)
    let bwE0 = 0; let bwE1 = 0
    for (let i = 0; i < BW.N; i++) {
        const a = BW.pts[i].y; const b = BW.pts[(i + 1) % BW.N].y
        if ((a - BW.river.y0) * (b - BW.river.y0) < 0) bwE0++
        if ((a - BW.river.y1) * (b - BW.river.y1) < 0) bwE1++
    }
    check('BOWSER: the moat is crossed on exactly two bridges', bwE0 === 2 && bwE1 === 2, `${bwE0} north-bank / ${bwE1} south-bank crossings`)

    // the castle's own law: the colonnade rides the course — every tree slot
    // outside the barrier is a pillar, and stage 1 carries no gophers (the
    // burrows are MARIO CIRCUIT's until a stage says otherwise; the cart's
    // zippers/ramps/Thwomps are stage 2).
    const bwTrees = BW.SCENERY.filter((sc) => sc.kind === 'tree').length
    const bwPillars = BW.SCENERY.filter((sc) => sc.kind === 'pillar').length
    check('BOWSER: the colonnade is pillars, not trees', bwTrees === 0 && bwPillars > 0, `${bwPillars} pillars, ${bwTrees} trees`)
    check('BOWSER carries no gophers (the burrow is MARIO’s signature)', BW.GOPHERS.length === 0)

    // identity laws: the fourth course is its own race, and the franchise law
    // survives the fire repaint — the road stays grey (#226) while the keep
    // gets its dark stone and the moat its fire.
    const bwN = Math.min(BW.N, TRACK.N)
    const bwShared = BW.pts.slice(0, bwN).filter((p, i) => Math.abs(p.x - TRACK.pts[i].x) < 1 && Math.abs(p.y - TRACK.pts[i].y) < 1).length
    check('BOWSER is its own race (centerline differs from MARIO)', bwShared < bwN * 0.5, `${bwShared}/${bwN} shared samples`)
    const bwpal = { ...SNES, ...(BW.palette || {}) }
    check('BOWSER: the road stays grey (#226 franchise law)', isGrey(bwpal.road) && bwpal.road === SNES.road, bwpal.road)
    check('BOWSER: its own stone ground and castle walls', bwpal.grass !== SNES.grass && bwpal.barrier !== SNES.barrier && bwpal.barrierTop !== SNES.barrierTop,
        `${bwpal.grass} / ${bwpal.barrier}`)
    check('BOWSER: the moat runs on fire, not water', bwpal.water !== SNES.water && bwpal.waterDeep !== SNES.waterDeep,
        `${bwpal.water} / ${bwpal.waterDeep}`)
}

const race = (opts = {}) => {
    // #11343: the same autopilot races whichever course is asked for; the
    // default IS the proven MARIO stream (makeGame() with no arguments).
    // #11430: opts.solo strips the field for the TIME TRIAL proof — same
    // brain, same laws, rivals removed.
    const g = makeGame(opts.cc ?? 1, opts.course || TRACK, opts.driver ?? 0, !!opts.solo)
    if (opts.noBoxes) g.boxes = []
    let t = 0
    while (!g.end && t < 60 * 150) { step(g, decide(g)); t++ }
    return { g, t }
}

console.log('— the GP (autopilot, from P8) —')
const { g, t } = race()
const P = g.karts[0]
check('autopilot WINS the 5-lap GP', g.end === 'win' && P.place === 1 && P.lap === 5, `${g.end} place ${P.place} in ${fmtTime(P.finishT)}`)
check('race length sane (50-150 s)', P.finishT > 60 * 50 && P.finishT < 60 * 150, fmtTime(P.finishT))
check('five clean laps recorded', P.lapTimes.length === 5 && P.lapTimes.every((x) => x > 300))

const slack = race({ noBoxes: true })
check('slack: still wins with ZERO item boxes', slack.g.end === 'win' && slack.g.karts[0].place === 1,
    `${slack.g.end} in ${fmtTime(slack.g.karts[0].finishT)}`)

// #11343: the second course is won by the SAME brain — decide(g) reads the
// course off g.trk, so a win here is the proof that the course factory and
// the planner agree, not a second planner wearing Mario's hat.
console.log('— course two: DONUT PLAINS 1 (the same autopilot wins) —')
{
    const dg = race({ course: DONUT })
    const dP = dg.g.karts[0]
    check('autopilot WINS the DONUT PLAINS 1 GP', dg.g.end === 'win' && dP.place === 1 && dP.lap === 5,
        `${dg.g.end} place ${dP.place} in ${fmtTime(dP.finishT)}`)
    check('DONUT race length sane (50-150 s)', dP.finishT > 60 * 50 && dP.finishT < 60 * 150, fmtTime(dP.finishT))
    const dSlack = race({ course: DONUT, noBoxes: true })
    check('DONUT slack: still wins with ZERO item boxes', dSlack.g.end === 'win' && dSlack.g.karts[0].place === 1,
        `${dSlack.g.end} in ${fmtTime(dSlack.g.karts[0].finishT)}`)
}

// #11165 item 3: the third course is won by the SAME brain — decide(g) reads
// the course off g.trk, so a win here is the proof that the course factory
// and the planner agree on Ghost Valley too, not a second planner.
console.log('— course three: GHOST VALLEY 1 (the same autopilot wins) —')
{
    const gvRace = race({ course: GHOST })
    const gvP = gvRace.g.karts[0]
    check('autopilot WINS the GHOST VALLEY 1 GP', gvRace.g.end === 'win' && gvP.place === 1 && gvP.lap === 5,
        `${gvRace.g.end} place ${gvP.place} in ${fmtTime(gvP.finishT)}`)
    check('GHOST race length sane (50-150 s)', gvP.finishT > 60 * 50 && gvP.finishT < 60 * 150, fmtTime(gvP.finishT))
    const gvSlack = race({ course: GHOST, noBoxes: true })
    check('GHOST slack: still wins with ZERO item boxes', gvSlack.g.end === 'win' && gvSlack.g.karts[0].place === 1,
        `${gvSlack.g.end} in ${fmtTime(gvSlack.g.karts[0].finishT)}`)
}

// #11411 stage 1: the fourth course is won by the SAME brain — decide(g) reads
// the course off g.trk, so a win here is the proof that the course factory and
// the planner agree on Bowser Castle too, not a second planner.
console.log('— course four: BOWSER CASTLE 1 (the same autopilot wins) —')
{
    const bwRace = race({ course: BOWSER })
    const bwP = bwRace.g.karts[0]
    check('autopilot WINS the BOWSER CASTLE 1 GP', bwRace.g.end === 'win' && bwP.place === 1 && bwP.lap === 5,
        `${bwRace.g.end} place ${bwP.place} in ${fmtTime(bwP.finishT)}`)
    check('BOWSER race length sane (45-150 s — the floor scales with the course: shortest on the shelf at 4632px, theoretical floor 41.9 s at top speed, so 45 s = 107% still catches a degenerate run)',
        bwP.finishT > 60 * 45 && bwP.finishT < 60 * 150, fmtTime(bwP.finishT))
    const bwSlack = race({ course: BOWSER, noBoxes: true })
    check('BOWSER slack: still wins with ZERO item boxes', bwSlack.g.end === 'win' && bwSlack.g.karts[0].place === 1,
        `${bwSlack.g.end} in ${fmtTime(bwSlack.g.karts[0].finishT)}`)
}

// #11430: TIME TRIAL — the field with the rivals REMOVED, not a second
// engine. The same machine, the same autopilot, the same lap law: one kart
// on pole, no item boxes, hazards still riding the course, and the run
// still hashes for hash.
console.log('— TIME TRIAL (#11430): solo is the field minus the rivals —')
{
    const sg = makeGame(1, TRACK, 0, true)
    check('solo field: ONE kart, the player, on pole', sg.karts.length === 1 && sg.karts[0].isPlayer && sg.karts[0].place === 1,
        `${sg.karts.length} kart(s)`)
    check('solo fields NO item boxes (the 1992 cart\'s TT has none)', sg.boxes.length === 0)
    check('solo keeps the hazards (gophers ride the course)', sg.gophers.length === (TRACK.GOPHERS || []).length,
        `${sg.gophers.length} burrows`)
    // determinism: the solo stream is the GP stream's own law — same input,
    // same hash, twice over
    const sa = makeGame(1, TRACK, 0, true); const sb = makeGame(1, TRACK, 0, true)
    for (let i = 0; i < 900; i++) { step(sa, decide(sa)); step(sb, decide(sb)) }
    check('solo stream is deterministic (hash-identical)', stateHash(sa) === stateHash(sb), stateHash(sa))
    // and the proof that matters: the SAME brain wins the solo run under
    // the SAME lap law — five clean laps, checkered flag, place 1.
    const tr = race({ solo: true })
    const trP = tr.g.karts[0]
    check('TIME TRIAL: solo autopilot WINS 5 laps', tr.g.end === 'win' && trP.place === 1 && trP.lap === 5,
        `${tr.g.end} in ${fmtTime(trP.finishT)}`)
    check('TT race length sane (40-150 s)', trP.finishT > 60 * 40 && trP.finishT < 60 * 150, fmtTime(trP.finishT))
    check('TT records five clean laps', trP.lapTimes.length === 5 && trP.lapTimes.every((x) => x > 300))
}

console.log('— the pack (it must be a RACE, not a victory lap) —')
// the launch-bearing bug #197 caught: CPUs aiming 70 degrees sideways at
// standstill, and contact welding karts into queues, made the "pack" lap
// 2x the winner while a green suite said nothing. Pace is the tell.
{
    const lag = g.karts.map((k) => {
        const laps = k.lapTimes.length ? k.lapTimes.reduce((a, x) => a + x, 0) / k.lapTimes.length : 0
        return { name: k.name, done: k.lap, avg: laps / 60 }
    }).filter((x) => x.done > 0)
    const worst = Math.max(...lag.map((x) => x.avg))
    const mostDone = Math.max(...g.karts.map((k) => k.lap))
    check('worst measured lap pace <= 15 s (no walking-in-corners pack)', worst <= 15,
        lag.map((x) => `${x.name}:${x.avg.toFixed(1)}`).join(' '))
    check('at least one rival reaches lap 4 by the flag', mostDone >= 4, `max laps done ${mostDone}`)
    const prog = (k) => k.lap + (k.finished ? 0 : T.pts[k.idx].s / T.len)
    const cut = Math.max(...g.karts.map((k) => prog(g.karts.find((x) => x.place === 1)) - prog(k)))
    check('nobody lapped by 2 laps', cut < 2, `cut ${cut.toFixed(1)}`)
}

console.log('— human thumbs (a crude driver must finish the GP) —')
// centerline chaser, wide deadzone, fearful brakes — roughly a first-time
// human. It must survive five laps with a handful of wall taps: the drift/
// grip tuning is load-bearing for real thumbs, and this is where a future
// steering nerf shows up as RED instead of as a bored player.
{
    const wrap2 = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }
    const thumb = (g2, k) => {
        const inp = { u: true, d: false, l: false, r: false, drift: false, item: false }
        if (g2.phase !== 'race' || k.finished) { inp.u = false; return inp }
        const look = 6 + Math.round(k.v * 2.2)
        const t = T.pts[(k.idx + look) % T.N]
        const da = wrap2(Math.atan2(t.y - k.y, t.x - k.x) - k.a)
        if (da < -0.035) inp.l = true
        if (da > 0.035) inp.r = true
        const kmax = T.aheadK((k.idx + look) % T.N, look + 10)
        const vmax = Math.min(9.2, 0.040 / Math.max(kmax, 8e-4))
        if (k.v > vmax * 1.12) { inp.d = true; inp.u = false }
        if (Math.abs(da) > 0.16 && k.v > 5) inp.drift = true
        if (k.item === 'mushroom' && kmax < 0.0012) inp.item = true
        if (k.item === 'shell' || k.item === 'banana') inp.item = true
        return inp
    }
    const g2 = makeGame()
    const P2 = g2.karts[0]
    let taps = 0
    let lastTap = -99
    while (!g2.end && g2.tick < 60 * 200) {
        step(g2, thumb(g2, P2))
        if (g2.events.some((ev) => ev.e === 'bump' && ev.who === 'PLAYER') && g2.tick - lastTap > 15) { taps++; lastTap = g2.tick }
        g2.events.splice(0, g2.events.length)
    }
    check('crude driver finishes all five laps', P2.lap >= 5, `lap ${P2.lap} ${g2.end}`)
    check('crude driver finishes under 100 s', P2.finished && P2.finishT < 60 * 100, P2.finished ? fmtTime(P2.finishT) : 'dnf')
    check('crude driver taps the wall <= 3 times', taps <= 3, `taps ${taps}`)
    // the lap table makes every banked lap PUBLIC: a lap faster than the
    // physics allows (T.len at the boost cap) is a machine lie, not a fast
    // player — a bad timer, a teleport or a track shortcut would land here.
    // (The boost regression that first banked fake 3.9 s laps does NOT show
    // up in these lap times — the overspeed wastes itself off-course — so it
    // is pinned directly by the cap gate further down.)
    check('no banked lap beats the physics (every lap >= T.len / v_max)',
        P2.lapTimes.length === 5 && P2.lapTimes.every((t) => t >= T.len / (CFG.top + CFG.boostOver) - 10),
        P2.lapTimes.map((t) => (t / 60).toFixed(1) + 's').join(' '))
}

console.log('— rules (proven by state, not prose) —')
{
    // #7018 — the rocket is a hold, not a latch: the gas must still be on
    // at the tick GO fires. The issue's table (a tap @ tick 1 / 40 / 189
    // each bought the boost) is now the regression list: every tap dies,
    // the hold fires, and the analog throttle keeps parity with the digital
    // key. The autopilot and the crude driver both gas nothing during the
    // count (planner.js / thumb), so no pinned stream below moved.
    const g2 = makeGame()
    for (let i = 0; i < CFG.count; i++) step(g2, { u: true })
    const P2 = g2.karts[0]
    check('rocket: gas held at countdown fires a boost at GO',
        g2.events.some((e) => e.e === 'rocket') && P2.boostT > 0,
        `boostT ${P2.boostT}`)
    const g3 = makeGame()
    for (let i = 0; i < CFG.count; i++) step(g3, {})
    check('rocket: no gas held = no boost', g3.events.every((e) => e.e !== 'rocket') && g3.karts[0].boostT === 0)
    const g5 = makeGame()
    for (let i = 0; i < 10; i++) step(g5, { u: true })   // tap early in the countdown
    for (let i = 0; i < CFG.count; i++) step(g5, {})      // released — coast through GO
    check('rocket: an early tap does not latch (#7018)',
        !g5.events.some((e) => e.e === 'rocket') && g5.karts[0].boostT === 0 && g5.rocket === false,
        `rocket ${g5.rocket} boostT ${g5.karts[0].boostT}`)
    const g6 = makeGame()
    for (let i = 0; i < CFG.count - 2; i++) step(g6, {})  // coast to the tick before the last
    step(g6, { u: true })                                 // tap on the last tick before GO
    step(g6, {})                                          // GO tick: gas already released
    check('rocket: a last-tick tap dies at GO (#7018)',
        !g6.events.some((e) => e.e === 'rocket') && g6.karts[0].boostT === 0,
        `boostT ${g6.karts[0].boostT}`)
    const g7 = makeGame()
    for (let i = 0; i < CFG.count; i++) step(g7, { thr: 1 })
    check('rocket: analog throttle held at GO fires too (#7018 parity)',
        g7.events.some((e) => e.e === 'rocket') && g7.karts[0].boostT > 0,
        `boostT ${g7.karts[0].boostT}`)
    const jsx7018 = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
    const sim7018 = readFileSync(new URL('../src/games/MarioKart/sim.js', import.meta.url), 'utf8')
    check('the marquee promises a HOLD and the sim judges the hold at GO (#7018 coherence)',
        /HOLD X AT 3-2-1 = ROCKET/.test(jsx7018) && /g\.rocket = held/.test(sim7018))
}
{
    // #11165 item 2 — engine classes: the ladder must be a REAL ladder.
    // 50cc is slower than 100cc is slower than 150cc, and the shipped
    // default (makeGame()) is the 100cc column the pinned stream hashes.
    check('engine classes ship in order 50 < 100 < 150',
        CCS.length === 3 && CCS[0].top < CCS[1].top && CCS[1].top < CCS[2].top
            && CCS[0].acc < CCS[1].acc && CCS[1].acc < CCS[2].acc,
        CCS.map((c) => c.name).join(' '))
    const g0 = makeGame(0), g1 = makeGame(), g2c = makeGame(2)
    check('default class is the 100cc column (the pinned stream)', g1.cc === 1 && g0.cc === 0 && g2c.cc === 2,
        `${g0.cc}/${g1.cc}/${g2c.cc}`)
    for (const [a, b, an, bn, bi] of [[g0, g1, '50cc', '100cc', 1], [g1, g2c, '100cc', '150cc', 2]]) {
        // both games share the deterministic grid: hold the gas through the
        // countdown and 1.5 s of the run (long enough to separate, short
        // enough that neither has reached the first corner) — the slower
        // class must lag, and the faster one must obey its ceiling. The
        // eight-row footprint puts the player's row on a curve (the
        // arc-length fix moved row 7 off the old straight tail), so the run
        // carries the centerline law — without the steer the FASTER class
        // digs into the kerb first and the surface cap, not the engine,
        // reads slower (the inversion bug #11384 stage 2 caught).
        const wrapC = (x) => { while (x > Math.PI) x -= Math.PI * 2; while (x < -Math.PI) x += Math.PI * 2; return x }
        const run = (g) => {
            const k = g.karts[0]
            const look = 6 + Math.round(k.v * 2.2)
            const t = g.trk.pts[(k.idx + look) % g.trk.N]
            const da = wrapC(Math.atan2(t.y - k.y, t.x - k.x) - k.a)
            step(g, { u: true, l: da < -0.035, r: da > 0.035 })
        }
        for (let i = 0; i < CFG.count; i++) { step(a, {}); step(b, {}) }
        for (let i = 0; i < 90; i++) { run(a); run(b) }
        const pa = a.karts[0], pb = b.karts[0]
        // v only: on a curving track a wall brush can flip the heading, so
        // x is not a reliable yardstick — the speed gap is the honest one
        check(`${an} is slower than ${bn} over 1.5 s of gas`,
            pa.v < pb.v,
            `v ${pa.v.toFixed(2)} vs ${pb.v.toFixed(2)}`)
        check(`${bn} obeys its own ceiling`, pb.v <= CCS[bi].top + 1e-6, `v ${pb.v.toFixed(2)}`)
    }
    // CPU pace scales with the class too — a 50cc phantom must not run the
    // 100cc pace (planner + cpuInput both read the class). Average the pace
    // so a stray boost pad can't flip the verdict.
    const g3 = makeGame(0)
    for (let i = 0; i < CFG.count; i++) step(g3, {})
    let sum = 0, n = 0
    for (let i = 0; i < 60 * 8; i++) {
        step(g3, decide(g3))
        if (i % 30 === 29) { sum += Math.max(...g3.karts.map((k) => k.v)); n++ }
    }
    check('50cc CPU averages under the 100cc top',
        sum / n < CCS[1].top, `avg ${(sum / n).toFixed(2)} vs ${CCS[1].top}`)
}
{
    // #6997 — the countdown face is 3-2-1 on BOTH sides: the sim's count
    // events announce exactly 3-2-1, and the HUD must never print a digit
    // the events did not announce. CFG.count 190 made raw ceil(count/60)
    // flash a 4 for the first 9 ticks over a "3-2-1" world; the renderer
    // now clamps, and this pins both halves of that contract.
    const g4 = makeGame()
    const digits = []
    for (let i = 0; i < CFG.count + 2; i++) {
        step(g4, {})
        for (const ev of g4.events) if (ev.e === 'count') digits.push(ev.n)
        g4.events.length = 0
    }
    check('countdown events announce exactly 3-2-1', digits.join(',') === '3,2,1', digits.join(','))
    const jsx = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
    const face = jsx.match(/fillText\(g\.phase === 'race' \? 'GO!' : (.+)\), W \/ 2, 120\)/)
    check('the HUD countdown face is clamped to the first announced digit',
        !!face && /Math\.min\(\s*3\s*,/.test(face[1]), face ? face[1].trim() : 'countdown fillText not found')
}
{
    // #7027 gap 2 — the engine voice, the one continuous sound the cabinet
    // always carries. The headless sim cannot hear, so this pins the
    // renderer recipe: a sawtooth retriggered every 5 ticks while live,
    // pitch voice + v*7.5 Hz (spools from the GO launch, rides boost
    // overspeed, bogs on grass), 0.03 quiet enough to sit under every
    // event tone (0.08-0.14). #11411: the base is the driver's weight-class
    // voice off the DRIVERS table (the kart carries it through the
    // makeGame spread) — the recipe's other clauses stand. Red-proven:
    // breaking the pitch expression or the live gate drops this pin.
    const jsxEng = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
    const engFound = /if \(live && g\.tick % 5 === 0 && g\.karts\[0\]\.v > 0\.6\)/.test(jsxEng) &&
        /audioController\.playTone\(g\.karts\[0\]\.voice \+ g\.karts\[0\]\.v \* 7\.5, 0\.09, 'sawtooth', 0\.03\)/.test(jsxEng)
    check('the engine voice is a live-gated weight-class-pitched sawtooth retrigger (#7027, #11411)',
        engFound,
        engFound ? 'recipe: 5-tick sawtooth, DRIVERS voice + v*7.5 Hz, 0.03 under event tones' : 'engine voice wiring not found in index.jsx')
}
{
    // #7046 gap 1 — the rocket presentation. The sim only says the rocket
    // fired; the renderer owes a flame burst, a screen flash and a camera
    // kick, live-only (the attract replay stays quiet). #13429: the wiring
    // is per-seat — the seat gate routes 'PLAYER' to seat 1's pool and the
    // sim's own 'PLAYER 2' to seat 2's; a CPU's event rides neither.
    // Source-pinned like the engine voice: the headless sim cannot see any
    // of it.
    const jsx1 = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
    const g1Found = /if \(!live\) return[\s\S]*?const pool = ev\.who === 'PLAYER' \? fx : ev\.who === 'PLAYER 2' \? fx2 : null[\s\S]*?if \(ev\.e === 'rocket' && pool\) \{ pool\.burstT = 26; pool\.flashT = 16; shake = 14 \}/.test(jsx1) &&
        /if \(pool\.burstT > 0\) \{/.test(jsx1) && /pool\.flames\.push\(\{/.test(jsx1)
    check('the rocket is presented: burst flames + flash + camera kick, live-only (#7046)',
        g1Found,
        g1Found ? 'recipe: burstT 26 frame + flashT 16 + shake 14, 3 flames/frame, cap 220, per-seat pool via the who-gate (#13429)' : 'rocket presentation wiring not found in index.jsx')
}
{
    // #7046 gap 4 — the item pickup. A lone tone reads as a generic chirp;
    // the item identity lives in a layered arpeggio (banana on triangle), and
    // the HUD slot springs once per PLAYER pickup (the spin is a
    // squash-stretch illusion on the icon + a gold flash, PLAYER-only).
    // #11170: the red shell adds a fourth voice — the same square family
    // pitched above the green shell's, so the pursuit weapon announces itself.
    // #11179: the starman adds a fifth, the highest of all — invincibility
    // announces itself from above the pack.
    const jsx2 = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
    const g2Found = /const seq = \{ mushroom: \[784, 988, 1318\], shell: \[660, 880, 1174\], redshell: \[988, 1244, 1480\], star: \[1046, 1318, 1568, 2093\], lightning: \[1568, 1046, 1864, 1244\], feather: \[1244, 1568, 1976\], banana: \[620, 830, 1040\], coin: \[1046, 1318, 1760\], boo: \[988, 830, 660\] \}/.test(jsx2) &&
        /seq\.forEach\(\(f, i\) => audioController\.playTone\(f, 0\.11, type, 0\.12, i \* 0\.055\)\)/.test(jsx2) &&
        /if \(ev\.e === 'pickup' && ev\.who === 'PLAYER'\) \{ fx\.itemSpinT = 16 \}/.test(jsx2) &&
        /const prog = 1 - fx\.itemSpinT \/ 16/.test(jsx2)
    check('the item pickup is an arpeggio + slot spring, live-gated (#7046, #11170, #11179, #11165)',
        g2Found,
        g2Found ? 'recipe: 5-note seq (banana triangle, redshell above shell, star highest, lightning zigzag below it, feather rising under the star, coin under the star\'s top, boo falling under the coin), 0.11/0.055 spacing, slot spin 16 frames' : 'pickup arpeggio or slot spring not found in index.jsx')
}
{
    // #7046 gap 5 — the finish sting. Win-only: the stock playFanfare stays
    // untouched; the win layers a rising triangle sweep, a lingering note and
    // a rumble on top, plus confetti that freezes its seeds at spawn and a
    // camera kick. Losses keep the bare playDeath. #13429: the sting rides
    // the seat that WON — MATCH reads the human who crossed first (fin2),
    // solo reads the event's own place as shipped.
    const jsx3 = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
    const g3Found = /if \(ev\.e === 'end'\) \{[\s\S]*?const wonPlace = fin2 \? g\.karts\[1\]\.place : ev\.place[\s\S]*?if \(wonPlace === 1\) \{[\s\S]*?audioController\.playFanfare\(\)[\s\S]*?playSweep\(440, 1760, 0\.9, 'triangle', 0\.16, null, 0\.05\)[\s\S]*?audioController\.playTone\(1568, 0\.4, 'square', 0\.14, 0\.75\)[\s\S]*?rumble\(500, 0\.8\)[\s\S]*?\} else audioController\.playDeath\(\)/.test(jsx3) &&
        /if \(wonPlace === 1\) \{ spawnConfetti\(fin2 \? fx2 : fx\); shake = 18 \}/.test(jsx3) &&
        /pool\.confetti = confetti/.test(jsx3)
    check('the win is a sting: layered fanfare + confetti + kick, losses untouched (#7046)',
        g3Found,
        g3Found ? 'recipe: playFanfare + 440->1760 triangle 0.9s + 1568 Hz tail + rumble, win only, confetti frozen at spawn, sting rides the winning seat (#13429)' : 'win sting wiring not found in index.jsx')
}
{
    // #8152 items 1-2 — HUD legibility. The speed bar's track must clamp to the
    // space left of the place readout (at PORT_W 256 the fixed 84px track ran
    // under it and ate the readout's left stem), the empty item slot carries a
    // dim "?" placeholder so the chrome never reads unfinished, and the attract
    // watch-hint sits on its own dark plate instead of the live track showing
    // through the 0.62 band under 8px type.
    const jsx4 = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
    const g4Found = /const trackW = inOverlay \? Math\.min\(84, Math\.max\(28, W - 22 - psW - 150\)\) : 84/.test(jsx4) &&
        /ctx\.fillText\('\?', 25, PLAY_H \+ 18\)/.test(jsx4) &&
        /ctx\.fillRect\(W \/ 2 - hw \/ 2 - 5, 133, hw \+ 10, 11\)/.test(jsx4)
    check('HUD: clamped speed track, slot placeholder, plated watch hint (#8152)',
        g4Found,
        g4Found ? 'recipe: trackW clamps left of the readout, dim ? in the empty slot, 0.85 plate under the hint line' : 'one of the #8152 HUD fixes not found in index.jsx')
}
{
    const g2 = makeGame()
    g2.phase = 'race'
    const k = g2.karts[1]
    for (let i = 0; i < 40; i++) step(g2, {})
    g2.shells.push({ x: k.x - Math.cos(k.a) * 70, y: k.y - Math.sin(k.a) * 70, a: k.a, v: 13.5, life: 40, from: 'PLAYER' })
    for (let i = 0; i < 10; i++) step(g2, {})
    check('shell spun the kart it hit', k.spinT > 0 || g2.events.some((e) => e.e === 'spin' && e.who === k.name), `spinT ${k.spinT}`)
}
{
    const g2 = makeGame()
    g2.phase = 'race'
    const k = g2.karts[2]
    for (let i = 0; i < 40; i++) step(g2, {})
    const nn = T.nearest(k.x, k.y, k.hint)
    g2.bananas.push({ x: k.x + Math.cos(k.a) * 60, y: k.y + Math.sin(k.a) * 60, from: 'PLAYER' })
    for (let i = 0; i < 20; i++) step(g2, {})
    check('banana spun the kart that touched it', k.spinT > 0 || g2.events.some((e) => e.e === 'spin' && e.who === k.name))
}
{
    // #11165 item 1 — the triple green shells: ONE volley item, THREE
    // shells. Each press fires the next green shell (the single shell's own
    // law — same speed, life, wall law); the slot keeps the item until the
    // third shell is spent, then clears. The append law: the back tables
    // grew to eight entries and the first seven rolls stayed the proven
    // cycle — only MARIO's stream rolled past the prefix (one volley, re-
    // pinned 953a9103 -> 363a27f7); DONUT and GHOST kept their pins.
    const g2 = makeGame()
    g2.phase = 'race'
    const k = g2.karts[0]
    for (let i = 0; i < 40; i++) step(g2, {})
    k.item = 'tripleshell'; k.triCharges = 3
    const n0 = g2.shells.length
    step(g2, { item: true })
    const one = g2.shells.length - n0
    const held = k.item === 'tripleshell' && k.triCharges === 2
    step(g2, { item: true })
    step(g2, { item: true })
    const total = g2.shells.length - n0
    const cleared = k.item === null && k.triCharges === 0
    check('the triple shells fire one per press and clear on the third (#11165 item 1)',
        one === 1 && held && total === 3 && cleared,
        `one=${one} held=${held} total=${total} cleared=${cleared}`)
}
console.log('— the oil slicks (#11165 item 6) —')
// The hazard law, proven on the stain itself: a ROLLING kart that touches one
// spins (the peel's law); the star aura and the leap ride over; a parked kart
// is untouched; and the oil grips ONCE per pass — cooled it lets go, expired
// over the same stain it grips again.
const slickSpin = (g2, name) => g2.events.some((e) => e.e === 'spin' && e.who === name && e.why === 'slick')
const seatSlick = (k, s) => { k.x = s.x; k.y = s.y; k.hint = s.i; k.v = 6 }
{
    const g2 = makeGame()
    g2.phase = 'race'
    const k = g2.karts[2]
    for (let i = 0; i < 40; i++) step(g2, {})
    seatSlick(k, SLICKS[0])
    for (let i = 0; i < 3; i++) step(g2, {})
    check('the slick spun the kart that rolled over it', k.spinT > 0 || slickSpin(g2, k.name), `spinT ${k.spinT} cd ${k.slickCd}`)
}
{
    const g2 = makeGame()
    g2.phase = 'race'
    const k = g2.karts[2]
    for (let i = 0; i < 40; i++) step(g2, {})
    seatSlick(k, SLICKS[0]); k.starT = 200
    for (let i = 0; i < 3; i++) step(g2, {})
    check('the star rides over the slick (the aura is a road gift)', k.spinT === 0 && !slickSpin(g2, k.name), `spinT ${k.spinT}`)
}
{
    const g2 = makeGame()
    g2.phase = 'race'
    const k = g2.karts[2]
    for (let i = 0; i < 40; i++) step(g2, {})
    seatSlick(k, SLICKS[0]); k.featherT = 200
    for (let i = 0; i < 3; i++) step(g2, {})
    check('the leap passes over the slick (the peel law holds)', k.spinT === 0 && !slickSpin(g2, k.name), `spinT ${k.spinT}`)
}
{
    const g2 = makeGame()
    g2.phase = 'race'
    const k = g2.karts[2]
    for (let i = 0; i < 40; i++) step(g2, {})
    seatSlick(k, SLICKS[0]); k.v = 0
    for (let i = 0; i < 2; i++) step(g2, {})
    check('a parked kart is untouched by the oil', k.spinT === 0 && !slickSpin(g2, k.name), `spinT ${k.spinT} v ${k.v.toFixed(2)}`)
}
{
    const g2 = makeGame()
    g2.phase = 'race'
    const k = g2.karts[2]
    for (let i = 0; i < 40; i++) step(g2, {})
    seatSlick(k, SLICKS[0]); k.spinT = 0; k.slickCd = 90
    for (let i = 0; i < 3; i++) step(g2, {})
    const cooled = !slickSpin(g2, k.name)
    seatSlick(k, SLICKS[0]); k.spinT = 0; k.slickCd = 0
    for (let i = 0; i < 3; i++) step(g2, {})
    const gripped = k.spinT > 0 || slickSpin(g2, k.name)
    check('the oil grips once per pass — cooled it lets go, expired it grips again', cooled && gripped, `cooled ${cooled} gripped ${gripped}`)
}
console.log('— the gophers (#11411) —')
{
    // The circuit's living hazard: a burrower that leaps onto a ROLLING kart
    // and rides it until the driver shakes it loose by ALTERNATING L/R.
    // Course audit first — the same laws the slicks carry (asphalt, launch
    // zone, grid footprint), plus the issue's own scope: MARIO CIRCUIT is
    // the signature course, the other circuits ship none.
    check('MARIO CIRCUIT carries three gophers', TRACK.GOPHERS.length === 3)
    const gOffRoad = TRACK.GOPHERS.filter((gp) => surfaceAt(gp.x, gp.y, gp.i).surf !== 'road').length
    check('every gopher burrow on asphalt', gOffRoad === 0)
    check('no gopher before the first corner’s exit (the launch zone stays clean)', TRACK.GOPHERS.every((gp) => gp.s > TRACK.len * 0.2))
    check('no gopher inside the grid footprint (rows 60-480 behind the line)', TRACK.GOPHERS.every((gp) => gp.s < TRACK.len - 520))
    check('DONUT PLAINS ships no gophers (the burrow is MARIO’s signature)', DONUT.GOPHERS.length === 0)
    check('GHOST VALLEY ships no gophers', GHOST.GOPHERS.length === 0)
    // The grab law, seat-style like the slicks: park the player on a burrow
    // at speed and watch the leap. Prove-red: CFG.gopherGrabR to 0 → every
    // grab gate fails, restore → green.
    const seatGopher = (g2, gp) => { const k = g2.karts[0]; k.x = gp.x; k.y = gp.y; k.hint = gp.i; k.idx = gp.i; k.v = 6 }
    const gOnEv = (g2, name) => g2.events.some((e) => e.e === 'gopheron' && e.who === name)
    const gOffEv = (g2, name) => g2.events.some((e) => e.e === 'gopheroff' && e.who === name)
    {
        const g2 = makeGame(); g2.phase = 'race'
        seatGopher(g2, g2.gophers[0])
        g2.events.length = 0
        step(g2, { u: true })
        const gp = g2.gophers[0]; const k = g2.karts[0]
        check('the gopher grabbed the rolling kart that drove over its burrow',
            gp.state === 'ride' && gp.rider === 'PLAYER' && k.gopherOn && gOnEv(g2, 'PLAYER'),
            `state ${gp.state} rider ${gp.rider} on ${k.gopherOn}`)
    }
    // The immunity family — the slick's own laws: star, leap ride past; a
    // parked kart is untouched.
    {
        const g2 = makeGame(); g2.phase = 'race'
        seatGopher(g2, g2.gophers[0]); g2.karts[0].starT = 200
        g2.events.length = 0
        step(g2, { u: true })
        check('the star rides over the burrow (the aura is a road gift)',
            g2.gophers[0].state === 'lurk' && !gOnEv(g2, 'PLAYER'), `state ${g2.gophers[0].state}`)
    }
    {
        const g2 = makeGame(); g2.phase = 'race'
        seatGopher(g2, g2.gophers[0]); g2.karts[0].featherT = 200
        g2.events.length = 0
        step(g2, { u: true })
        check('the leap passes over the burrow (the peel law holds)',
            g2.gophers[0].state === 'lurk' && !gOnEv(g2, 'PLAYER'), `state ${g2.gophers[0].state}`)
    }
    {
        const g2 = makeGame(); g2.phase = 'race'
        seatGopher(g2, g2.gophers[0]); g2.karts[0].v = 0
        g2.events.length = 0
        step(g2, {})
        check('a parked kart is untouched by the burrow',
            g2.gophers[0].state === 'lurk' && !gOnEv(g2, 'PLAYER'), `state ${g2.gophers[0].state}`)
    }
    // The rider's drag: aboard, the road cap takes gopherSlow — the same seat
    // on the same stretch crawls where the clean kart runs at the cap. The
    // clean run's burrow is disarmed (cd) so only the drag differs.
    {
        const g2 = makeGame(); g2.phase = 'race'
        seatGopher(g2, g2.gophers[0])
        step(g2, { u: true })                       // the grab
        for (let i = 0; i < 60; i++) step(g2, { u: true })
        const vRidden = g2.karts[0].v
        const g3 = makeGame(); g3.phase = 'race'
        seatGopher(g3, g3.gophers[0]); g3.gophers[0].cd = 1e9
        for (let i = 0; i < 61; i++) step(g3, { u: true })
        check('the rider drags the road cap (gopherSlow) — cargo, not a free hitch',
            g2.karts[0].gopherOn && vRidden <= CFG.top * CFG.gopherSlow + 0.6 && g3.karts[0].v > vRidden + 2,
            `ridden ${vRidden.toFixed(2)} clean ${g3.karts[0].v.toFixed(2)} cap ${(CFG.top * CFG.gopherSlow).toFixed(2)}`)
    }
    // The shake law: ALTERNATING L/R throws it; holding one direction does
    // nothing — the mash IS the mechanic.
    {
        const g2 = makeGame(); g2.phase = 'race'
        seatGopher(g2, g2.gophers[0])
        step(g2, { u: true })                       // the grab
        for (let i = 0; i < 30; i++) step(g2, { u: true, l: true })
        check('holding one direction does not shake the gopher loose',
            g2.gophers[0].state === 'ride' && g2.karts[0].gopherShakes === 0,
            `state ${g2.gophers[0].state} shakes ${g2.karts[0].gopherShakes}`)
        for (let i = 0; i < CFG.gopherShakes + 2 && g2.gophers[0].state === 'ride'; i++) {
            step(g2, i % 2 ? { u: true, r: true } : { u: true, l: true })
        }
        check('alternating L/R shakes the gopher loose (the mash IS the mechanic)',
            g2.gophers[0].state === 'lurk' && g2.gophers[0].cd > 0 && !g2.karts[0].gopherOn && gOffEv(g2, 'PLAYER'),
            `state ${g2.gophers[0].state} cd ${g2.gophers[0].cd} on ${g2.karts[0].gopherOn}`)
    }
    // The spin throws the rider — a gopher cannot hold on in a swirl.
    {
        const g2 = makeGame(); g2.phase = 'race'
        seatGopher(g2, g2.gophers[0])
        step(g2, { u: true })                       // the grab
        g2.karts[0].spinT = 30
        g2.events.length = 0
        step(g2, {})
        check('a spin-out throws the rider (the gopher cannot hold on in a swirl)',
            g2.gophers[0].state === 'lurk' && gOffEv(g2, 'PLAYER'), `state ${g2.gophers[0].state}`)
    }
    // The burrow rests after a throw — it does not instantly re-grab.
    {
        const g2 = makeGame(); g2.phase = 'race'
        seatGopher(g2, g2.gophers[0])
        step(g2, { u: true })                       // the grab
        for (let i = 0; i < 8 && g2.gophers[0].state === 'ride'; i++) step(g2, i % 2 ? { r: true } : { l: true })
        const rested = g2.gophers[0].state === 'lurk' && g2.gophers[0].cd > 0
        seatGopher(g2, g2.gophers[0])              // park it back on the resting burrow
        g2.events.length = 0
        step(g2, { u: true })
        check('the burrow rests after a throw — no instant re-grab',
            rested && g2.gophers[0].state === 'lurk' && !gOnEv(g2, 'PLAYER'),
            `rested ${rested} state ${g2.gophers[0].state} cd ${g2.gophers[0].cd}`)
    }
    // The planner's one honor (#11411): it mashes the shake law if a rider
    // ever lands. Source-pinned — the burrows ride OFF the certified line's
    // envelope (track.js placement), and the certified WIN gate elsewhere in
    // this suite is the behavioural proof: the autopilot still wins the GP
    // from last without ever riding one.
    {
        const plannerSrc = readFileSync(new URL('../src/games/MarioKart/planner.js', import.meta.url), 'utf8')
        check('the autopilot mashes the shake law if a rider lands',
            /k\.gopherOn/.test(plannerSrc) && /inp\.l = true; inp\.r = false/.test(plannerSrc),
            'mash wired in planner.js')
    }
    // The burrows' placement law (#11411): the certified line threads every
    // waiting burrow at more than the grab radius plus a margin — measured
    // by the WIN gate's own race (this suite runs it); pinned here as the
    // geometry the placement promises.
    {
        const g4 = makeGame()
        for (const gp of g4.gophers) gp.cd = 1e9   // the natural line: no grab, no awareness
        let t4 = 0; const mind = g4.gophers.map(() => 1e9)
        while (!g4.end && t4 < 60 * 150) {
            step(g4, decide(g4)); t4++
            const P = g4.karts[0]
            g4.gophers.forEach((gp, i) => { const d = Math.hypot(P.x - gp.x, P.y - gp.y); if (d < mind[i]) mind[i] = d })
            g4.events.length = 0
        }
        const closest = Math.min(...mind)
        check('the certified line threads every burrow clear of the grab (placement law)',
            g4.end === 'win' && closest > CFG.gopherGrabR + 20,
            `closest ${closest.toFixed(0)} px, grabR ${CFG.gopherGrabR}, end ${g4.end}`)
    }
    // The renderer's moments (#11411): the waiting burrower on the asphalt,
    // the rider on the helmet, the SHAKE call, and the grab/throw chirps.
    {
        const jsx = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
        const lurk = /gp\.state === 'lurk' && gp\.cd === 0/.test(jsx) && /img: S\.gopher/.test(jsx)
        const rider = /it\.o\.gopherOn/.test(jsx) && /SHAKE! L\/R/.test(jsx)
        const chirps = /ev\.e === 'gopheron'/.test(jsx) && /ev\.e === 'gopheroff'/.test(jsx)
        check('the renderer shows the burrower, the rider and the SHAKE call (#11411)', lurk && rider && chirps,
            `lurk ${lurk} rider ${rider} chirps ${chirps}`)
    }
}
console.log('— the castle mechanics (#11411 stage 2): zippers + Thwomps —')
{
    // The castle's own signatures: the rim's zippers (boost strips stronger
    // than the dash panels) and the keep's Thwomps (a deterministic slam
    // clock that crushes a rolling kart under it). The course audit first —
    // the same laws the burrows carry (asphalt, launch zone, grid footprint),
    // plus the scope: the castle is the signature course, the others ship
    // none. Placement rides OFF the certified line's envelope — the placement
    // law below measures it on the WIN gate's own race recipe.
    check('BOWSER CASTLE carries two zippers and two Thwomps', BOWSER.ZIPPS.length === 2 && BOWSER.THWOMPS.length === 2)
    const st2OffRoad = (arr) => arr.filter((o) => BOWSER.surfaceAt(o.x, o.y, o.i).surf !== 'road').length
    check('every zipper on asphalt', st2OffRoad(BOWSER.ZIPPS) === 0)
    check('every Thwomp on asphalt', st2OffRoad(BOWSER.THWOMPS) === 0)
    check('no zipper before the first corner’s exit (the launch zone stays clean)', BOWSER.ZIPPS.every((z) => z.s > BOWSER.len * 0.2))
    check('no Thwomp before the first corner’s exit', BOWSER.THWOMPS.every((t) => t.s > BOWSER.len * 0.2))
    check('no zipper inside the grid footprint (rows 60-480 behind the line)', BOWSER.ZIPPS.every((z) => z.s < BOWSER.len - 520))
    check('no Thwomp inside the grid footprint', BOWSER.THWOMPS.every((t) => t.s < BOWSER.len - 520))
    check('the zipper strips fit inside the road', BOWSER.ZIPPS.every((z) => Math.abs(z.lat) + CFG.zipHalf <= BOWSER.ROAD_R),
        `ROAD_R ${BOWSER.ROAD_R}`)
    check('MARIO CIRCUIT ships no zippers or Thwomps (the castle’s signatures)', TRACK.ZIPPS.length === 0 && TRACK.THWOMPS.length === 0)
    check('DONUT PLAINS ships no zippers or Thwomps', DONUT.ZIPPS.length === 0 && DONUT.THWOMPS.length === 0)
    check('GHOST VALLEY ships no zippers or Thwomps', GHOST.ZIPPS.length === 0 && GHOST.THWOMPS.length === 0)

    // The ramp (#11411 stage 3): the castle's launch wedge and its air law.
    // The audit is the zippers' own — asphalt, launch zone clean, grid clear,
    // and clear of every hazard the arc is supposed to pass over (the wedge
    // rides the road's middle, so the clearance is measured against each
    // feature's own footprint). Prove-red: CFG.rampLaunchV to 99 → the launch
    // law below fails, restore → green.
    check('BOWSER CASTLE carries the ramp (stage 3 of #11411)', BOWSER.RAMPS.length === 1)
    check('the ramp rides the road', st2OffRoad(BOWSER.RAMPS) === 0)
    check('no ramp before the first corner’s exit (the launch zone stays clean)', BOWSER.RAMPS.every((r) => r.s > BOWSER.len * 0.2))
    check('no ramp inside the grid footprint (rows 60-480 behind the line)', BOWSER.RAMPS.every((r) => r.s < BOWSER.len - 520))
    check('the wedge fits inside the road', BOWSER.RAMPS.every((r) => Math.abs(r.lat) + CFG.rampHalf <= BOWSER.ROAD_R),
        `ROAD_R ${BOWSER.ROAD_R}`)
    const arcD = (a, b) => { const d = Math.abs(a.s - b.s); return Math.min(d, BOWSER.len - d) }
    // the spin hazards are the clearance law: the arc passes over slicks and
    // Thwomps by design, so the wedge's window (arc ± half) must stay clear
    // of both. Boxes and dash panels are pickups/boosts — the feather's own
    // law lets a leaping kart take one, so they ride the zone freely.
    check('the ramp is clear of every slick and Thwomp (the spin hazards the arc passes over)',
        BOWSER.RAMPS.every((r) => [...BOWSER.SLICKS, ...BOWSER.THWOMPS].every((o) =>
            arcD(r, o) > r.half + (o.r || CFG.thwompR) + 20)),
        `len ${BOWSER.len.toFixed(0)}`)
    check('MARIO / DONUT / GHOST ship no ramps (the castle’s signature)',
        TRACK.RAMPS.length === 0 && DONUT.RAMPS.length === 0 && GHOST.RAMPS.length === 0)

    // The air law, seat-style like the slicks and the Thwomp: seat a rolling
    // kart at the wedge's mouth at launch speed and roll over it. The launch
    // is the gate's law (v >= rampLaunchV over the window); the arc is the
    // hop family's (airT counts down from rampDur); the landing announces
    // itself with the pop's own event (#7087); and the zone is clean, so the
    // whole pass takes no spin. A slow kart is untouched — the wedge launches
    // a racer, not a parked one.
    {
        const g2 = makeGame(1, BOWSER, 0)
        g2.phase = 'race'
        const k = g2.karts[0]
        for (let i = 0; i < 40; i++) step(g2, {})
        const r = BOWSER.RAMPS[0]
        k.x = r.x - Math.cos(r.a) * 40; k.y = r.y - Math.sin(r.a) * 40
        k.hint = r.i; k.idx = r.i; k.a = r.a; k.v = 8
        let launched = false; let airMid = 0; let landed = false; let spunAir = false
        for (let i = 0; i < 70; i++) {
            step(g2, { u: true })
            if (g2.events.some((e) => e.e === 'launch' && e.who === k.name)) launched = true
            if (k.airT > airMid) airMid = k.airT
            if (k.airT > 0 && g2.events.some((e) => e.e === 'spin' && e.who === k.name)) spunAir = true
            if (launched && g2.events.some((e) => e.e === 'land' && e.who === k.name)) landed = true
        }
        check('the wedge launched a rolling kart at launch speed', launched, `airT peak ${airMid}`)
        check('the launch rode the hop family’s sine arc from rampDur', airMid === CFG.rampDur, `airT peak ${airMid} of ${CFG.rampDur}`)
        check('the arc landed with the pop’s own land event (#7087)', landed)
        check('the airborne pass took no spin inside the clean zone', !spunAir)
        check('a slow kart over the wedge does not launch (the gate’s law)', (() => {
            const g3 = makeGame(1, BOWSER, 0)
            g3.phase = 'race'
            const k3 = g3.karts[0]
            for (let i = 0; i < 40; i++) step(g3, {})
            k3.x = r.x - Math.cos(r.a) * 40; k3.y = r.y - Math.sin(r.a) * 40
            k3.hint = r.i; k3.idx = r.i; k3.a = r.a; k3.v = 2
            for (let i = 0; i < 70; i++) step(g3, { u: true })
            return !g3.events.some((e) => e.e === 'launch' && e.who === k3.name)
        })())
        check('the arc is additive state — stateHash never mixes it (the pins stand)', (() => {
            const g4 = makeGame(1, BOWSER, 0)
            g4.phase = 'race'
            const k4 = g4.karts[0]
            for (let i = 0; i < 40; i++) step(g4, {})
            const h0 = stateHash(g4)
            k4.airT = CFG.rampDur; k4.rampCd = CFG.rampCd
            return stateHash(g4) === h0
        })())
    }

    // The crush law, seat-style like the slicks: seat the player under a
    // Thwomp one tick before it lands and roll. The clock is set the honest
    // way — g.tick is the sim's only time, so the proof sets it and steps.
    // Prove-red: CFG.thwompR to 0 → every crush gate fails, restore → green.
    const thwompSpin = (g2, name) => g2.events.some((e) => e.e === 'spin' && e.who === name && e.why === 'thwomp')
    const seatThwomp = (g2, tw, before) => {
        const k = g2.karts[0]
        k.x = tw.x; k.y = tw.y; k.hint = tw.i; k.idx = tw.i; k.v = 6
        const land = tw.period - CFG.thwompDown + CFG.thwompSlam
        g2.tick = ((land - tw.phase - before) % tw.period + tw.period) % tw.period
    }
    {
        const g2 = makeGame(1, BOWSER, 0); g2.phase = 'race'
        seatThwomp(g2, g2.trk.THWOMPS[0], 1)
        g2.events.length = 0
        step(g2, { u: true })
        check('the Thwomp crushed the rolling kart under it when it landed',
            g2.karts[0].spinT > 0 || thwompSpin(g2, 'PLAYER'), `spinT ${g2.karts[0].spinT}`)
    }
    // The immunity family — the slick's own laws: star, leap ride past; a
    // parked kart is untouched; the landing thud is the castle's own voice
    // (it fires with no kart under it at all).
    {
        const g2 = makeGame(1, BOWSER, 0); g2.phase = 'race'
        seatThwomp(g2, g2.trk.THWOMPS[0], 1); g2.karts[0].starT = 200
        g2.events.length = 0
        step(g2, { u: true })
        check('the star rides over the Thwomp (the aura is a road gift)',
            g2.karts[0].spinT === 0 && !thwompSpin(g2, 'PLAYER'), `spinT ${g2.karts[0].spinT}`)
    }
    {
        const g2 = makeGame(1, BOWSER, 0); g2.phase = 'race'
        seatThwomp(g2, g2.trk.THWOMPS[0], 1); g2.karts[0].featherT = 200
        g2.events.length = 0
        step(g2, { u: true })
        check('the leap passes over the Thwomp (the peel law holds)',
            g2.karts[0].spinT === 0 && !thwompSpin(g2, 'PLAYER'), `spinT ${g2.karts[0].spinT}`)
    }
    {
        const g2 = makeGame(1, BOWSER, 0); g2.phase = 'race'
        seatThwomp(g2, g2.trk.THWOMPS[0], 1); g2.karts[0].v = 0
        g2.events.length = 0
        step(g2, {})
        check('a parked kart is untouched by the stone',
            g2.karts[0].spinT === 0 && !thwompSpin(g2, 'PLAYER'), `spinT ${g2.karts[0].spinT}`)
    }
    {
        const g2 = makeGame(1, BOWSER, 0); g2.phase = 'race'
        const tw = g2.trk.THWOMPS[0]
        for (const k of g2.karts) { k.x = tw.x + 900; k.y = tw.y + 900 }
        const land = tw.period - CFG.thwompDown + CFG.thwompSlam
        g2.tick = ((land - tw.phase - 1) % tw.period + tw.period) % tw.period
        g2.events.length = 0
        step(g2, { u: true })
        check('the landing thud is the castle’s voice (it fires with no kart under it)',
            g2.events.some((e) => e.e === 'thwompland'), 'no thud on the landing tick')
    }

    // The zipper's fire, seat-style: the player on the strip's rim rolls and
    // the boost fires — stronger than the dash panels' 55. Prove-red:
    // CFG.zipBoost to 50 → the "stronger than the panels" half fails.
    const seatZip = (g2, z) => { const k = g2.karts[0]; k.x = z.x; k.y = z.y; k.hint = z.i; k.idx = z.i; k.v = 6; k.boostT = 0 }
    const zipEv = (g2) => g2.events.some((e) => e.e === 'zip' && e.who === 'PLAYER')
    {
        const g2 = makeGame(1, BOWSER, 0); g2.phase = 'race'
        seatZip(g2, g2.trk.ZIPPS[0])
        g2.events.length = 0
        step(g2, { u: true })
        check('the zipper fired a boost stronger than the dash panels',
            g2.karts[0].boostT >= CFG.zipBoost && CFG.zipBoost > 55 && zipEv(g2),
            `boostT ${g2.karts[0].boostT} zipBoost ${CFG.zipBoost}`)
    }
    {
        const g2 = makeGame(1, BOWSER, 0); g2.phase = 'race'
        const z = g2.trk.ZIPPS[0]
        const k = g2.karts[0]
        // the same arc station, 90 px off the rim (the strip's half-width is
        // 25) — on the road, but not on the strip.
        k.x = z.x + Math.cos(z.a + Math.PI / 2) * 90; k.y = z.y + Math.sin(z.a + Math.PI /2) * 90
        k.hint = z.i; k.idx = z.i; k.v = 6; k.boostT = 0
        g2.events.length = 0
        step(g2, { u: true })
        check('a kart off the strip’s rim gets no zip', !zipEv(g2) && g2.karts[0].boostT === 0, `boostT ${g2.karts[0].boostT}`)
    }

    // The placement law (#11411 stage 2): the certified line threads every
    // zipper and Thwomp clear of the fire/crush radius — measured by the
    // WIN gate's own race recipe (the burrows' gate). The pins stand because
    // the proven paces never touch one; the human line rides the rim.
    {
        const g4 = makeGame(1, BOWSER, 0)
        const feats = [...g4.trk.ZIPPS, ...g4.trk.THWOMPS]
        let t4 = 0; const mind = feats.map(() => 1e9)
        while (!g4.end && t4 < 60 * 150) {
            step(g4, decide(g4)); t4++
            const P = g4.karts[0]
            feats.forEach((o, i) => { const d = Math.hypot(P.x - o.x, P.y - o.y); if (d < mind[i]) mind[i] = d })
            g4.events.length = 0
        }
        const zipClosest = Math.min(mind[0], mind[1])
        const twClosest = Math.min(mind[2], mind[3])
        check('the certified line threads every zipper clear of the strip (placement law)',
            g4.end === 'win' && zipClosest > CFG.zipHalf + 20,
            `closest ${zipClosest.toFixed(0)} px, half ${CFG.zipHalf}, end ${g4.end}`)
        check('the certified line threads every Thwomp clear of the crush (placement law)',
            g4.end === 'win' && twClosest > CFG.thwompR + 20,
            `closest ${twClosest.toFixed(0)} px, R ${CFG.thwompR}, end ${g4.end}`)
    }

    // The renderer's moments (#11411 stage 2): the ember strips on the
    // ground texture, the hovering block on the sim's own clock, the
    // shadow's shrink with the drop, and the two voices.
    {
        const jsx = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
        const art = readFileSync(new URL('../src/games/MarioKart/art.js', import.meta.url), 'utf8')
        const zipTex = /for \(const z of T\.ZIPPS\)/.test(art)
        const twDraw = /thwompCycle\(g\.tick, tw\.phase, tw\.period\)/.test(jsx) && /img: S\.thwomp/.test(jsx)
        const shadow = /it\.liftPx/.test(jsx)
        const voices = /ev\.e === 'zip'/.test(jsx) && /ev\.e === 'thwompland'/.test(jsx)
        check('the renderer shows the strips, the hovering block and the voices (#11411 stage 2)',
            zipTex && twDraw && shadow && voices,
            `strips ${zipTex} block ${twDraw} shadow ${shadow} voices ${voices}`)
    }
}
console.log('— the red shell (#11170) —')
{
    // The cabinet's pursuit law, proven with a geometry where the CURVE is
    // load-bearing: the shooter sits 90 px off the start straight's centre
    // line at pts[4], the lock 180 px down at pts[16] on the centre — three
    // hit radii of lateral offset. The green shell's straight law sails past
    // the lock; the red shell's 0.08 rad/tick curve closes and spins her
    // out. The lock is frozen the honest way: the missile is launched by the
    // real spendItem in the race phase, then the phase flips to count, which
    // locks every CPU's throttle (sim.js: `if (locked) ci.u = false`) while
    // shellsStep keeps steering. Irrelevant karts are parked 3 000 px ahead
    // so nobody bumps the stage; every box is disarmed so nobody rolls.
    // Prove-red: CFG.homeTurn to 0 → the red leg fails like the green one,
    // restore → green.
    const wrapL = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }
    const stage = (item) => {
        const g2 = makeGame()
        g2.phase = 'race'
        for (const b of g2.boxes) b.taken = 1e9   // no rolls on the stage
        const k = g2.karts[0]                     // PLAYER — the shooter
        const t = g2.karts[4]                     // BOWSER — the lock
        const park = [500, 530, 560, 590, 620, 650]   // the rest, far ahead: unfinished (so the
        let pn = 0                                      //  shooter's table stays honest) but irrelevant
        g2.karts.forEach((o, i) => {                    //  (i 4 is BOWSER — the lock — placed below)
            if (i === 0 || i === 4) return
            const pi = park[pn++]
            const p = T.pts[pi]
            o.x = p.x; o.y = p.y; o.a = p.a; o.idx = pi; o.hint = pi; o.v = 0
        })
        const p0 = T.pts[4], p1 = T.pts[16]
        k.x = p0.x + Math.cos(p0.a + Math.PI / 2) * 90
        k.y = p0.y + Math.sin(p0.a + Math.PI / 2) * 90
        k.a = p0.a; k.idx = 4; k.hint = 4; k.v = 0
        t.x = p1.x; t.y = p1.y
        t.a = p1.a; t.idx = 16; t.hint = 16; t.v = 0
        k.item = item
        step(g2, { item: true })                  // the real spendItem launches it
        g2.phase = 'count'                        // freeze the CPUs; the missile still flies
        return g2
    }
    const gR = stage('redshell')
    const s = gR.shells[0]
    check('the red shell launches with a lock on the kart ahead',
        !!s && s.red === true && s.home === true && s.target === 'BOWSER' &&
        gR.events.some((e) => e.e === 'redshell' && e.who === 'PLAYER'),
        s ? `red ${s.red} home ${s.home} target ${s.target}` : 'no shell in flight')
    const a1 = s.a
    const da0 = wrapL(Math.atan2(gR.karts[4].y - s.y, gR.karts[4].x - s.x) - s.a)
    for (let i = 0; i < 5; i++) step(gR, {})
    const da5 = wrapL(s.a - a1)
    check('the missile steers toward its lock (heading turns at homeTurn)',
        Math.abs(da5) >= 0.25 && Math.sign(da5) === Math.sign(da0),
        `turn ${da5.toFixed(3)} vs bearing ${da0.toFixed(3)}`)
    for (let i = 0; i < 90; i++) step(gR, {})
    const spun = gR.events.some((e) => e.e === 'spin' && e.who === 'BOWSER' && e.why === 'redshell' && e.by === 'PLAYER')
    check('the homing red shell closed the offset and spun the lock out',
        spun || gR.karts[4].spinT > 0, `spinT ${gR.karts[4].spinT}`)
    check('the missile dies on the hit', gR.shells.length === 0, `${gR.shells.length} in flight`)
    const gG = stage('shell')
    const sG = gG.shells[0]
    const aG = sG.a
    for (let i = 0; i < 40; i++) step(gG, {})
    check('the same geometry: the straight green shell sails past (the curve is the difference)',
        gG.karts[4].spinT === 0 && !gG.events.some((e) => e.e === 'spin' && e.who === 'BOWSER') &&
        sG.a === aG,
        `spinT ${gG.karts[4].spinT}`)
}
{
    // The back-of-the-grid law (#11384 stage 2): the field is EIGHT and the
    // player starts row 7 — the comeback ladder runs places 5-8. Each place
    // is staged the way the old five-kart stage did it: rivals parked far
    // ahead (pts[500+], unfinished so they outrank the player and the table
    // that rolls is the staged one — the 30 px spacing is the proven safe
    // park), and where the place needs karts BEHIND, parked just short of
    // the line (pts[3..0]) and spun out — a spun kart holds its line (the
    // spin law never updates idx), so the behind rank is STABLE while the
    // player rolls; CPU input would otherwise drive them onto the box. One
    // box, re-armed and re-placed 60 px ahead of the player each roll — the
    // full cycle must come out in order. Tables 1-5 never move: the proven
    // cycles stand (the append law's spirit — a re-pinned stream, not a
    // re-rolled one; #11179 extended the cycle from four, #11165 appended
    // the equalizer and the leap). The back tier climbs: the arsenal
    // (redshell/star/lightning/feather) runs 4/7 at 5th and 6th, 5/7 at
    // 7th, 6/7 at 8th, and LIGHTNING rides only 5th (the proven table) and
    // the very back — the shrink-storm stays at the certified era's
    // frequency, one back-tier kart's gift. Mushroom leads EVERY cycle; no
    // banana, ever, in the back.
    const stagePlace = (nAhead) => {
        const g2 = makeGame()
        g2.phase = 'race'
        for (const b of g2.boxes) b.taken = 1e9
        const k = g2.karts[0]
        const aheadPark = [500, 530, 560, 590, 620, 650, 680]
        const behindPark = [3, 2, 1, 0]
        let na = 0; let nb = 0
        g2.karts.slice(1).forEach((o) => {
            const ahead = na < nAhead
            const pi = ahead ? aheadPark[na++] : behindPark[nb++]
            const p = T.pts[pi]
            o.x = p.x; o.y = p.y; o.a = p.a; o.idx = pi; o.hint = pi; o.v = 0
            if (!ahead) o.spinT = 1e9
        })
        const p0 = T.pts[4]
        k.x = p0.x; k.y = p0.y; k.a = p0.a; k.idx = 4; k.hint = 4; k.v = 2.5
        step(g2, {})
        return { g2, k }
    }
    const rollCycle = (g2, k) => {
        const seen = []
        const b = g2.boxes[0]
        for (let roll = 0; roll < 7; roll++) {
            b.taken = 0
            b.x = k.x + Math.cos(k.a) * 60
            b.y = k.y + Math.sin(k.a) * 60
            for (let i = 0; i < 90 && !k.item; i++) step(g2, { u: true })
            if (k.item) { seen.push(k.item); step(g2, { u: true, item: true }) }
        }
        return seen.join(',')
    }
    const cycles = {}
    for (const place of [5, 6, 7, 8]) {
        const { g2, k } = stagePlace(place - 1)
        check(`staged ${place}th — the rivals bracket the player`, k.place === place, `place ${k.place}`)
        cycles[place] = rollCycle(g2, k)
    }
    check('5th rolls the proven cycle: mushroom, redshell, star, mushroom, shell, lightning, feather',
        cycles[5] === 'mushroom,redshell,star,mushroom,shell,lightning,feather', `cycle ${cycles[5]}`)
    check('6th climbs: a second red shell joins the proven shape, mushroom still leads',
        cycles[6] === 'mushroom,redshell,star,mushroom,shell,feather,redshell', `cycle ${cycles[6]}`)
    check('7th climbs again: a second star, no lightning (the storm stays at the very back)',
        cycles[7] === 'mushroom,redshell,star,shell,feather,redshell,star', `cycle ${cycles[7]}`)
    check('8th — the very back — rolls the full arsenal cycle with the equalizer',
        cycles[8] === 'mushroom,redshell,star,lightning,feather,redshell,star', `cycle ${cycles[8]}`)
    const arsenal = (c) => c.split(',').filter((x) => ['redshell', 'star', 'lightning', 'feather'].includes(x)).length
    check('the back tier never inverts: arsenal 4/7 → 4/7 → 5/7 → 6/7',
        arsenal(cycles[5]) <= arsenal(cycles[6]) && arsenal(cycles[6]) <= arsenal(cycles[7])
        && arsenal(cycles[7]) <= arsenal(cycles[8]),
        [5, 6, 7, 8].map((p) => `${p}th ${arsenal(cycles[p])}/7`).join(' · '))
}
console.log('— the starman (#11179) —')
{
    // The cabinet's invincibility gift, proven with staged geometry — the
    // red shell's honest-freezing pattern: the real spendItem in the race
    // phase, irrelevant karts parked off-canvas, every box disarmed. The
    // laws: (1) spending opens a CFG.starT window and announces it;
    // (2) contact spins a rival out (why 'star', by the holder) and leaves
    //     the holder untouched; (3) shells and peels cannot touch the
    //     holder while the window lives; (4) the grass ends the window
    //     early, the kerb does not; (5) the window expires on its own;
    // (6) two stars rub — neither spins; (7) the CPU and the certified
    //     autopilot spend it through the same gate as every item.
    // Prove-red: the kartBump star law off by hand → the contact leg fails,
    // restore → green.
    const stage = (rival) => {
        const g2 = makeGame()
        g2.phase = 'race'
        for (const b of g2.boxes) b.taken = 1e9   // no rolls on the stage
        const k = g2.karts[0]                     // PLAYER — the holder
        const p0 = T.pts[4]
        k.x = p0.x; k.y = p0.y; k.a = p0.a; k.idx = 4; k.hint = 4; k.v = 5
        if (rival === 'contact') {
            const r = g2.karts[4]                 // BOWSER — overlapping: the club test
            r.x = k.x + 10; r.y = k.y; r.a = p0.a; r.idx = 4; r.hint = 4; r.v = 0
        } else {
            for (const o of g2.karts.slice(1)) { o.x = -5000; o.y = -5000 }
        }
        k.item = 'star'
        step(g2, { item: true })                  // the real spendItem opens the window
        return g2
    }
    {
        const g2 = stage('far')
        const k = g2.karts[0]
        check('spending the star opens the window and announces it',
            k.starT === CFG.starT && g2.events.some((e) => e.e === 'star' && e.who === 'PLAYER'),
            `starT ${k.starT}`)
    }
    {
        const g2 = stage('contact')
        check('the star is a club: contact spins the rival out',
            g2.karts[4].spinT > 0 &&
            g2.events.some((e) => e.e === 'spin' && e.who === 'BOWSER' && e.why === 'star' && e.by === 'PLAYER'),
            `spinT ${g2.karts[4].spinT}`)
        check('the holder is untouched by its own club',
            g2.karts[0].spinT === 0 && g2.karts[0].starT > 0,
            `spinT ${g2.karts[0].spinT} starT ${g2.karts[0].starT}`)
    }
    {
        const g2 = stage('far')
        const k = g2.karts[0]
        g2.shells.push({ x: k.x, y: k.y, a: k.a, v: 0, life: 5, from: 'DAISY' })
        g2.bananas.push({ x: k.x, y: k.y, from: 'DAISY' })
        g2.events.length = 0
        step(g2, {})
        check('ordnance cannot touch the holder while the window lives',
            k.spinT === 0 && !g2.events.some((e) => e.e === 'spin' && e.who === 'PLAYER') &&
            g2.shells.length === 1 && g2.bananas.length === 1,
            `spinT ${k.spinT} shells ${g2.shells.length} bananas ${g2.bananas.length}`)
    }
    {
        // the off-course law: the grass ends the window; the kerb is track
        // furniture and does not. Lateral bands of the start straight's
        // point: kerb (ROAD_R..KERB_R) at 160, grass (KERB_R..WALL_R) at 188.
        const g2 = stage('far')
        const k = g2.karts[0]
        const p0 = T.pts[4]
        const lat = (d) => { k.x = p0.x + Math.cos(p0.a + Math.PI / 2) * d; k.y = p0.y + Math.sin(p0.a + Math.PI / 2) * d }
        lat(160)
        g2.events.length = 0
        step(g2, {})
        check('the kerb does not cancel the star', k.starT > 0 && !g2.events.some((e) => e.e === 'staroff'),
            `starT ${k.starT}`)
        lat(188)
        g2.events.length = 0
        step(g2, {})
        check('the grass ends the window early',
            k.starT === 0 && g2.events.some((e) => e.e === 'staroff' && e.who === 'PLAYER'),
            `starT ${k.starT}`)
    }
    {
        const keep = CFG.starT
        CFG.starT = 20
        const g2 = stage('far')
        CFG.starT = keep
        const k = g2.karts[0]
        const px = k.x, py = k.y, pa = k.a
        for (let i = 0; i < 25; i++) { k.x = px; k.y = py; k.a = pa; step(g2, {}) }
        check('the window expires on its own', k.starT === 0, `starT ${k.starT}`)
    }
    {
        const g2 = makeGame()
        g2.phase = 'race'
        for (const b of g2.boxes) b.taken = 1e9
        const k = g2.karts[0]; const r = g2.karts[4]
        const p0 = T.pts[4]
        k.x = p0.x; k.y = p0.y; k.a = p0.a; k.idx = 4; k.hint = 4; k.v = 5
        r.x = k.x + 10; r.y = k.y; r.a = p0.a; r.idx = 4; r.hint = 4; r.v = 0
        k.starT = CFG.starT; r.starT = CFG.starT   // two gifts, both live
        g2.events.length = 0
        step(g2, {})
        check('two stars rub: neither spins',
            k.spinT === 0 && r.spinT === 0 && !g2.events.some((e) => e.e === 'spin'),
            `spinT ${k.spinT}/${r.spinT}`)
    }
    {
        const gP = makeGame(); gP.phase = 'race'
        gP.karts[0].item = 'star'
        check('the autopilot spends the star the instant it lands', decide(gP).item === true)
        const gC = makeGame(); gC.phase = 'race'
        gC.karts[1].item = 'star'
        step(gC, {})
        check('a CPU spends it through the same gate',
            gC.karts[1].item === null && gC.karts[1].starT > 0,
            `item ${gC.karts[1].item} starT ${gC.karts[1].starT}`)
    }
}
console.log('— the lightning (#11165 item 1) —')
{
    // The great equalizer, proven with staged geometry — the starman's
    // pattern: the real spendItem in the race phase, irrelevant karts parked
    // off-canvas, every box disarmed. The laws: (1) spending shrinks every
    //     other unfinished kart and announces it, the shooter untouched;
    // (2) the shrunk kart crawls — measured against an unshrunk control on
    //     the same straight, under its lowered road cap; (3) a finished kart
    //     is spared; (4) the bolt pierces the star aura — the star guards
    //     what TOUCHES its holder, lightning is the sky's own verdict;
    // (5) the window expires on its own; (6) the autopilot and the CPU spend
    //     it through the same gate as every item.
    // Prove-red: spendItem's `o === k` skip off by hand → the shooter check
    // fails, restore → green.
    const stage = () => {
        const g2 = makeGame()
        g2.phase = 'race'
        for (const b of g2.boxes) b.taken = 1e9
        const k = g2.karts[0]
        const p0 = T.pts[4]
        k.x = p0.x; k.y = p0.y; k.a = p0.a; k.idx = 4; k.hint = 4; k.v = 5
        for (const o of g2.karts.slice(1)) { o.x = -5000; o.y = -5000 }
        k.item = 'lightning'
        step(g2, { item: true })                  // the real spendItem strikes the field
        return g2
    }
    {
        const g2 = stage()
        const k = g2.karts[0]
        // the window counts down in drive() on the SAME tick it opens, so a
        // fresh rival reads lightT - 1 — one tick spent, exactly once.
        check('spending the lightning shrinks the field and announces it',
            g2.karts.slice(1).every((o) => o.smallT === CFG.lightT - 1) && k.smallT === 0 &&
            g2.events.some((e) => e.e === 'lightning' && e.who === 'PLAYER'),
            `rivals ${g2.karts.slice(1).map((o) => o.smallT).join('/')} shooter ${k.smallT}`)
    }
    {
        // the shrunk crawl, measured: the same kart on the same pinned start
        // straight, once struck and once not — the shrink is the only
        // difference, and the control pattern is the boost section's own.
        const run = (struck) => {
            const g2 = makeGame(); g2.phase = 'race'
            for (const b of g2.boxes) b.taken = 1e9
            for (const o of g2.karts.slice(1)) { o.x = -5000; o.y = -5000 }
            const k = g2.karts[0]
            const p0 = T.pts[4]
            k.x = p0.x; k.y = p0.y; k.a = p0.a; k.idx = 4; k.hint = 4; k.v = 0
            if (struck) k.smallT = CFG.lightT
            const px = k.x, py = k.y, pa = k.a
            for (let i = 0; i < 240; i++) { k.x = px; k.y = py; k.a = pa; step(g2, { u: true }) }
            return k.v
        }
        const plain = run(false); const struck = run(true)
        const cap = (CCS[1].top) * CFG.lightSlow
        check('the shrunk kart crawls: clearly behind the control, under its lowered cap',
            struck < plain * 0.75 && struck <= cap + 1,
            `plain ${plain.toFixed(2)} struck ${struck.toFixed(2)} cap ${cap.toFixed(2)}`)
    }
    {
        const g2 = makeGame(); g2.phase = 'race'
        for (const b of g2.boxes) b.taken = 1e9
        for (const o of g2.karts.slice(1)) { o.x = -5000; o.y = -5000 }
        const k = g2.karts[0]
        g2.karts[1].finished = true               // the verdict spares the finished
        k.item = 'lightning'
        step(g2, { item: true })
        check('a finished kart is spared the verdict',
            g2.karts[1].smallT === 0 && g2.karts.slice(2).every((o) => o.smallT === CFG.lightT - 1),
            `finished ${g2.karts[1].smallT}`)
    }
    {
        const g2 = makeGame(); g2.phase = 'race'
        for (const b of g2.boxes) b.taken = 1e9
        for (const o of g2.karts.slice(1)) { o.x = -5000; o.y = -5000 }
        const k = g2.karts[0]
        g2.karts[1].starT = CFG.starT             // a rival under the star
        k.item = 'lightning'
        step(g2, { item: true })
        check('the bolt pierces the star aura: the holder shrinks anyway',
            g2.karts[1].smallT === CFG.lightT - 1 && g2.karts[1].starT > 0,
            `smallT ${g2.karts[1].smallT} starT ${g2.karts[1].starT}`)
    }
    {
        const keep = CFG.lightT
        CFG.lightT = 20
        const g2 = stage()
        CFG.lightT = keep
        const r = g2.karts[1]
        const p0 = T.pts[4]
        r.x = p0.x; r.y = p0.y; r.a = p0.a; r.idx = 4; r.hint = 4; r.v = 0
        const px = r.x, py = r.y, pa = r.a
        for (let i = 0; i < 25; i++) { r.x = px; r.y = py; r.a = pa; step(g2, {}) }
        check('the shrunk window expires on its own', r.smallT === 0, `smallT ${r.smallT}`)
    }
    {
        const gP = makeGame(); gP.phase = 'race'
        gP.karts[0].item = 'lightning'
        check('the autopilot spends the lightning the instant it lands', decide(gP).item === true)
        const gC = makeGame(); gC.phase = 'race'
        gC.karts[1].item = 'lightning'
        step(gC, {})
        check('a CPU spends it through the same gate',
            gC.karts[1].item === null && gC.karts.slice(2).every((o) => o.smallT === CFG.lightT - 1),
            `item ${gC.karts[1].item} rivals ${gC.karts.slice(2).map((o) => o.smallT).join('/')}`)
    }
}
console.log('— the feather (#11165 item 1) —')
{
    // The back of the grid's way up, proven with staged geometry — the
    // lightning's pattern: the real spendItem in the race phase, irrelevant
    // karts parked off-canvas, every box disarmed. The laws: (1) spending
    //     opens the window and announces it; (2) the peel passes underneath
    //     — no spin, and the peel stays for the next kart (the star aura's
    //     own law, #11179); (3) the shell passes underneath; (4) a rival is
    //     passed OVER — no push, no rub, and the star's club cannot reach
    //     a leap (the star guards what TOUCHES its holder); (5) the window
    //     expires on its own and lands; (6) the autopilot and the CPU spend
    //     it through the same gate as every item.
    // Prove-red: the banana loop's `k.featherT > 0` skip off by hand → the
    // peel leg fails, restore → green.
    const stage = () => {
        const g2 = makeGame()
        g2.phase = 'race'
        for (const b of g2.boxes) b.taken = 1e9
        const k = g2.karts[0]
        const p0 = T.pts[4]
        k.x = p0.x; k.y = p0.y; k.a = p0.a; k.idx = 4; k.hint = 4; k.v = 5
        for (const o of g2.karts.slice(1)) { o.x = -5000; o.y = -5000 }
        k.item = 'feather'
        step(g2, { item: true })                  // the real spendItem opens the leap
        return g2
    }
    {
        const g2 = stage()
        const k = g2.karts[0]
        // the spender's own window opens at full length: spendItem runs
        // AFTER the spender's drive() in step(), so the opening tick does
        // not decrement it (the rival strike reads lightT - 1 because it
        // lands BEFORE the rival loop — the two readings, both pinned).
        check('spending the feather opens the window and announces it',
            k.featherT === CFG.featherDur &&
            g2.events.some((e) => e.e === 'feather' && e.who === 'PLAYER'),
            `featherT ${k.featherT}`)
    }
    {
        // the peel passes underneath: a banana staged on the start straight,
        // the leaping kart rolls over it — no spin, and the peel stays.
        const g2 = stage()
        const k = g2.karts[0]
        g2.bananas.push({ x: k.x + Math.cos(k.a) * 120, y: k.y + Math.sin(k.a) * 120, from: 'DAISY' })
        for (let i = 0; i < 30; i++) step(g2, { u: true })
        check('the leaping kart passes over the peel: no spin, the peel stays',
            k.spinT === 0 && !g2.events.some((e) => e.e === 'spin' && e.who === 'PLAYER') && g2.bananas.length === 1,
            `spinT ${k.spinT} bananas ${g2.bananas.length}`)
    }
    {
        // the shell passes underneath: staged ahead of the leaping kart,
        // flying at it — the shell cannot touch what is in the air.
        const g2 = stage()
        const k = g2.karts[0]
        g2.shells.push({ x: k.x + Math.cos(k.a) * 150, y: k.y + Math.sin(k.a) * 150,
            a: k.a + Math.PI, v: CFG.shellV, life: CFG.shellLife, from: 'DAISY' })
        for (let i = 0; i < 24; i++) step(g2, { u: true })
        check('the leaping kart passes under the shell: no spin',
            k.spinT === 0 && !g2.events.some((e) => e.e === 'spin' && e.who === 'PLAYER'),
            `spinT ${k.spinT}`)
    }
    {
        // the rival passed over: the same geometry twice — once leaping,
        // once not — against a star-powered rival parked on the line. The
        // club law (#11179) fires on the kart that TOUCHES the holder; a
        // leap is not a touch, so the control spins and the leap does not.
        const run = (leap) => {
            const g2 = makeGame(); g2.phase = 'race'
            for (const b of g2.boxes) b.taken = 1e9
            for (const o of g2.karts.slice(2)) { o.x = -5000; o.y = -5000 }
            const k = g2.karts[0]
            const p0 = T.pts[4]
            k.x = p0.x; k.y = p0.y; k.a = p0.a; k.idx = 4; k.hint = 4; k.v = 5
            if (leap) k.featherT = CFG.featherDur
            const r = g2.karts[1]
            r.starT = CFG.starT
            const p1 = T.pts[6]
            r.x = p1.x; r.y = p1.y; r.a = p1.a; r.idx = 6; r.hint = 6; r.v = 0
            for (let i = 0; i < 20; i++) step(g2, { u: true })
            return g2
        }
        const control = run(false)
        check('the star club fires on a kart that touches it (the control)',
            control.events.some((e) => e.e === 'spin' && e.who === 'PLAYER' && e.why === 'star'),
            'no spin in the control')
        const leaping = run(true)
        check('the leaping kart passes over the star holder: the club cannot reach it',
            leaping.karts[0].spinT === 0 &&
            !leaping.events.some((e) => e.e === 'spin' && e.who === 'PLAYER'),
            `spinT ${leaping.karts[0].spinT}`)
    }
    {
        const keep = CFG.featherDur
        CFG.featherDur = 20
        const g2 = stage()
        CFG.featherDur = keep
        const k = g2.karts[0]
        for (let i = 0; i < 25; i++) step(g2, { u: true })
        check('the leap expires on its own and lands',
            k.featherT === 0 && g2.events.some((e) => e.e === 'featherland' && e.who === 'PLAYER'),
            `featherT ${k.featherT}`)
    }
    {
        const gP = makeGame(); gP.phase = 'race'
        gP.karts[0].item = 'feather'
        check('the autopilot spends the feather the instant it lands', decide(gP).item === true)
        const gC = makeGame(); gC.phase = 'race'
        gC.karts[1].item = 'feather'
        step(gC, {})
        check('a CPU spends it through the same gate',
            gC.karts[1].item === null && gC.karts[1].featherT === CFG.featherDur,
            `item ${gC.karts[1].item} featherT ${gC.karts[1].featherT}`)
    }
}
{
    const g2 = makeGame()
    g2.phase = 'race'
    const k = g2.karts[0]
    const far = g2.karts.slice(1)
    for (const o of far) { o.x = -5000; o.y = -5000 }   // one kart on the canvas: no grid bumping
    k.boostT = 60
    for (let i = 0; i < 30; i++) step(g2, { u: true })
    check('mushroom-style boost outruns plain throttle', k.v > 6, `v ${k.v.toFixed(2)}`)
    const g3 = makeGame(); g3.phase = 'race'
    for (const o of g3.karts.slice(1)) { o.x = -5000; o.y = -5000 }
    for (let i = 0; i < 30; i++) step(g3, { u: true })
    check('throttle alone cannot exceed it that fast', g3.karts[0].v < g2.karts[0].v - 1,
        `plain ${g3.karts[0].v.toFixed(2)} vs boost ${g2.karts[0].v.toFixed(2)}`)
}
{
    // the boost is a surge TO the boost cap, not an escalator past it. With
    // the cap removed, each boost tick adds boostAcc unboundedly, so a single
    // mushroom rode v to ~3x top speed and banked 3-second "laps" (the browser
    // driver did this for real). Pin the kart to the start straight so the
    // surface stays asphalt and ONLY the accel rule is under test — a lap-time
    // probe cannot see it, because the overspeed wastes itself off-course.
    const g2 = makeGame(); g2.phase = 'race'
    const k = g2.karts[0]
    for (const o of g2.karts.slice(1)) { o.x = -5000; o.y = -5000 }
    const px = k.x, py = k.y, pa = k.a
    k.v = CFG.top; k.boostT = CFG.boostDur
    let vMax = k.v
    for (let i = 0; i < CFG.boostDur; i++) {
        k.x = px; k.y = py; k.a = pa
        step(g2, { u: true })
        if (k.v > vMax) vMax = k.v
    }
    const cap = CFG.top + CFG.boostOver
    check('a mushroom cannot ride v past the boost cap (top+boostOver)', vMax <= cap + 0.5,
        `vMax ${vMax.toFixed(2)} vs cap ${cap.toFixed(2)}`)
}
console.log('— the coin item (#13434): the gold economy\'s own dispenser —')
{
    // The manual's twelve-item table's COIN: "adds 2 coins to your total",
    // GP/MATCH only. It joins EVERY cycle as its LAST entry (the append law —
    // the pinned 7-roll cycles above never moved), the spend is a gift with
    // no aim (instant for CPUs and the autopilot, the mushroom's own law),
    // and the arena's table filter never hands it out — the battle fields no
    // gold, the purse law's own spirit (#13249).
    {
        const g2 = makeGame(); g2.phase = 'race'
        const k = g2.karts[0]
        for (let i = 0; i < 40; i++) step(g2, {})
        k.item = 'coin'
        const before = k.coins
        step(g2, { u: true, item: true })
        check('spending the coin item adds 2 to the purse and clears the slot',
            k.coins === before + 2 && k.item === null, `coins ${before} -> ${k.coins}, item ${k.item}`)
        check('the dispenser announces itself', g2.events.some((e) => e.e === 'coinItem' && e.who === 'PLAYER'),
            'coinItem event')
    }
    {
        const gP = makeGame(); gP.phase = 'race'
        gP.karts[0].item = 'coin'
        check('the autopilot spends the coin the instant it lands', decide(gP).item === true)
        const gC = makeGame(); gC.phase = 'race'
        const c = gC.karts[1]
        const cb = c.coins
        c.item = 'coin'
        step(gC, {})
        check('a CPU spends it through the same gate',
            c.item === null && c.coins === cb + 2, `item ${c.item} coins ${cb} -> ${c.coins}`)
    }
    {
        // GP/MATCH only: stage the player last (the parked pack holds the
        // rank STABLE while the roll comes out — the spin law never updates
        // idx), arm ONE box at the coin index of the nine-entry table, and
        // roll it on both fields: the road hands the dispenser out, the
        // arena never does.
        const rollAt = (battle) => {
            const g2 = makeGame(1, TRACK, 0, false, false, battle)
            g2.phase = 'race'
            for (const b of g2.boxes) b.taken = 1e9
            const aheadPark = [500, 530, 560, 590, 620, 650, 680]
            g2.karts.slice(1).forEach((o, na) => {
                const pi = aheadPark[na]
                const p = T.pts[pi]
                o.x = p.x; o.y = p.y; o.a = p.a; o.idx = pi; o.hint = pi; o.v = 0
                o.spinT = 1e9
            })
            const k = g2.karts[0]
            k.boxes = 8 // the coin slot of the nine-entry table (the player rides 8th)
            const p0 = T.pts[4]
            k.x = p0.x; k.y = p0.y; k.a = p0.a; k.idx = 4; k.hint = 4; k.v = 2.5
            const b = g2.boxes[0]
            b.taken = 0
            b.x = k.x + Math.cos(k.a) * 60
            b.y = k.y + Math.sin(k.a) * 60
            for (let i = 0; i < 90 && !k.item; i++) step(g2, { u: true })
            return k.item
        }
        const gpItem = rollAt(false)
        const btItem = rollAt(true)
        check('the road hands the dispenser out at the coin index', gpItem === 'coin', `item ${gpItem}`)
        check('the arena never hands it out — GP/MATCH only', btItem !== 'coin', `item ${btItem}`)
        check('the arena\'s filtered cycle keeps its shape (the filter, not a re-roll)',
            btItem === 'mushroom', `item ${btItem}`)
    }
    {
        // source pins: the slot's icon map must know the coin (an unknown
        // item would drawImage(undefined)), and the dispenser's chime rides
        // the course blip's own family.
        const jsx3 = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
        const coinFound = /tripleshell: S\.shell, coin: S\.coin \}\[P\.item\]/.test(jsx3)
            && /ev\.e === 'coinItem' && ev\.who === 'PLAYER'/.test(jsx3)
        check('the slot draws the coin and the dispenser chimes (source-pinned)', coinFound,
            coinFound ? 'icon map + coinItem chime in index.jsx' : 'coin icon or chime missing in index.jsx')
    }
}
console.log('— the character weapons & the ghost\'s theft (#13434 gap 2) —')
{
    // BOWSER's bouncing fireball, YOSHI's egg, PEACH/TOAD's poison mushroom:
    // the CPU's own arsenal on a deterministic seat clock — never a table
    // item, and (the throw law's documented reading) the PLAYER's trial
    // only: rival karts pass through a weapon untouched. The boo is the
    // table's own theft item: the invisibility window (booT), the
    // hazard/ordnance immunity, and the nearest rival's item. All additive:
    // stateHash never reads g.weapons / weaponCd / booT (the balloons' own
    // law). The certified win pins above race WITH the arsenal live — the
    // laws below are the contract those wins rest on.

    // — the append law: boo joins EVERY cycle LAST, behind the coin —
    {
        const rollAt = (battle) => {
            const g2 = makeGame(1, TRACK, 0, false, false, battle)
            g2.phase = 'race'
            for (const b of g2.boxes) b.taken = 1e9
            const aheadPark = [500, 530, 560, 590, 620, 650, 680]
            g2.karts.slice(1).forEach((o, na) => {
                const pi = aheadPark[na]
                const p = T.pts[pi]
                o.x = p.x; o.y = p.y; o.a = p.a; o.idx = pi; o.hint = pi; o.v = 0
                o.spinT = 1e9
            })
            const k = g2.karts[0]
            k.boxes = 9 // the boo slot of the ten-entry table (the player rides 8th)
            const p0 = T.pts[4]
            k.x = p0.x; k.y = p0.y; k.a = p0.a; k.idx = 4; k.hint = 4; k.v = 2.5
            const b = g2.boxes[0]
            b.taken = 0
            b.x = k.x + Math.cos(k.a) * 60
            b.y = k.y + Math.sin(k.a) * 60
            for (let i = 0; i < 90 && !k.item; i++) step(g2, { u: true })
            return k.item
        }
        const gpItem = rollAt(false)
        const btItem = rollAt(true)
        check('the road hands the ghost out at the boo index', gpItem === 'boo', `item ${gpItem}`)
        check('the arena never hands it out — GP/MATCH only', btItem !== 'boo', `item ${btItem}`)
    }

    // — the seat clock in the wild: the certified stream, censused —
    {
        const g2 = makeGame(); g2.phase = 'race'
        const fired = []
        let t = 0
        while (!g2.end && t < 4000) {
            step(g2, decide(g2))
            for (const e of g2.events) if (e.e === 'weapon') fired.push(e)
            g2.events.length = 0
            t++
        }
        const bySeat = {}
        for (const e of fired) bySeat[e.who] = e.kind
        check('the CPU arsenal fires in the wild — every seat its own weapon',
            bySeat.BOWSER === 'fireball' && bySeat.YOSHI === 'egg'
            && bySeat.PEACH === 'poison' && bySeat.TOAD === 'poison',
            JSON.stringify(bySeat))
        check('the throw-or-lay law shows both forms across the race',
            fired.some((e) => e.thrown) && fired.some((e) => !e.thrown),
            `thrown ${fired.filter((e) => e.thrown).length}, laid ${fired.filter((e) => !e.thrown).length}`)
    }

    // — the hit laws, staged on the peel's own anvil —
    {
        const g2 = makeGame(); g2.phase = 'race'
        const k = g2.karts[0]
        for (let i = 0; i < 40; i++) step(g2, {})
        const stage = (over, kind, grace) => {
            g2.weapons.length = 0; g2.events.length = 0
            k.v = 3; k.spinT = 0 // a ROLLING kart — the peel's law needs speed
            g2.weapons.push({ kind, from: 'BOWSER', thrown: true, x: over.x, y: over.y, a: over.a, v: 0, turn: 0, life: 100, grace })
        }
        // the newborn grace: a weapon cannot hit for its first weaponGrace
        // ticks — it must leave the firer's hands first (the measured BOWSER
        // CASTLE ambush: born and dead in one step, tick 1464).
        stage(k, 'fireball', CFG.weaponGrace)
        step(g2, {})
        check('a newborn weapon cannot hit — the grace window', k.spinT === 0 && !g2.events.some((e) => e.e === 'spin'),
            `spinT ${k.spinT}`)
        // the grace spent: the same weapon, point-blank, spins and pays the
        // coin law — four of the purse, the fireball/egg's own figure.
        const w = g2.weapons[0]
        w.grace = 1; k.coins = 10
        step(g2, {})
        check('the spent grace lands the hit — spin plus four coins',
            k.spinT > 0 && k.coins === 6 && g2.events.some((e) => e.e === 'spin' && e.why === 'fireball' && e.by === 'BOWSER'),
            `spinT ${k.spinT} coins ${k.coins}`)
        // the human-only law: a rival running the same wheel-to-wheel line
        // passes through untouched — the arsenal is the PLAYER's trial.
        const r = g2.karts[1]
        r.v = 3; r.spinT = 0; r.starT = 0; r.featherT = 0; r.airT = 0; r.booT = 0
        stage(r, 'fireball', 0)
        const w2 = g2.weapons[0]
        w2.x = r.x; w2.y = r.y
        step(g2, {})
        check('the pack\'s race is the pack\'s own — rivals pass through untouched',
            r.spinT === 0 && !g2.events.some((e) => e.e === 'spin'), `rival spinT ${r.spinT}`)
        // the poison's own law: the shrink OR the cure.
        const g3 = makeGame(); g3.phase = 'race'
        const k3 = g3.karts[0]
        for (let i = 0; i < 40; i++) step(g3, {})
        const lay = (kind) => {
            g3.weapons.length = 0; g3.events.length = 0
            k3.v = 3; k3.spinT = 0
            g3.weapons.push({ kind, from: 'PEACH', thrown: false, x: k3.x + Math.cos(k3.a) * 2, y: k3.y + Math.sin(k3.a) * 2, life: 100, grace: 0 })
        }
        k3.smallT = 0
        lay('poison')
        step(g3, {})
        check('the poison shrinks a normal kart', k3.smallT > 0 && g3.events.some((e) => e.e === 'shrink' && e.who === 'PLAYER' && e.by === 'PEACH'),
            `smallT ${k3.smallT}`)
        lay('poison')
        step(g3, {})
        check('the poison cures a shrunk kart — the manual\'s own revert',
            k3.smallT === 0 && g3.events.some((e) => e.e === 'cure' && e.who === 'PLAYER'), `smallT ${k3.smallT}`)
        // the ghost's window rides over the arsenal: no hit while booT lives.
        k3.booT = 100
        g3.weapons.length = 0; g3.events.length = 0
        k3.v = 3; k3.spinT = 0
        g3.weapons.push({ kind: 'fireball', from: 'BOWSER', thrown: true, x: k3.x, y: k3.y, a: k3.a, v: 0, turn: 0, life: 100, grace: 0 })
        step(g3, {})
        check('the ghost\'s window rides over the arsenal — no hit while booT lives',
            k3.spinT === 0 && !g3.events.some((e) => e.e === 'spin'), `spinT ${k3.spinT}`)
    }

    // — the ghost's theft —
    {
        const g2 = makeGame(); g2.phase = 'race'
        g2.boxes = [] // no pickups mid-probe: the field is frozen at the stage
        const k = g2.karts[0]
        for (let i = 0; i < 40; i++) step(g2, {})
        g2.boxes = []
        for (const o of g2.karts) o.item = null
        const r = g2.karts[1]
        r.item = 'tripleshell'; r.triCharges = 2 // the nearest holder, the volley riding it
        k.item = 'boo'
        g2.events.length = 0
        step(g2, { u: true, item: true })
        check('the boo takes the nearest rival\'s item and its volley charges',
            k.item === 'tripleshell' && k.triCharges === 2 && r.item === null && r.triCharges === 0
            && g2.events.some((e) => e.e === 'boo' && e.who === 'PLAYER' && e.stole === 'tripleshell'),
            `k.item ${k.item} x${k.triCharges}, r.item ${r.item}`)
        check('the theft opens the invisibility window', k.booT > 0, `booT ${k.booT}`)
        // nobody holding: the ghost found nothing and the slot simply clears.
        const g3 = makeGame(); g3.phase = 'race'
        const k3 = g3.karts[0]
        for (let i = 0; i < 40; i++) step(g3, {})
        g3.boxes = []
        for (const o of g3.karts) o.item = null
        k3.item = 'boo'
        g3.events.length = 0
        step(g3, { u: true, item: true })
        check('with nobody holding, the ghost finds nothing and clears',
            k3.item === null && g3.events.some((e) => e.e === 'boo' && e.who === 'PLAYER' && e.stole === null),
            `item ${k3.item}`)
        const gP = makeGame(); gP.phase = 'race'
        gP.karts[0].item = 'boo'
        check('the autopilot spends the boo the instant it lands', decide(gP).item === true)
    }

    // — the additive law & the landfill —
    {
        const gA = makeGame(); const gB = makeGame()
        for (let i = 0; i < 200; i++) { step(gA, {}); step(gB, {}) }
        gB.weapons.push({ kind: 'fireball', from: 'BOWSER', thrown: true, x: 0, y: 0, a: 0, v: 1, turn: 0, life: 50, grace: 5 })
        for (const o of gB.karts) { o.weaponCd = 9999; o.booT = 120 }
        check('the arsenal and the ghost are additive — stateHash never reads them',
            stateHash(gA) === stateHash(gB), `${stateHash(gA)} vs ${stateHash(gB)}`)
        const simSrc = readFileSync(new URL('../src/games/MarioKart/sim.js', import.meta.url), 'utf8')
        check('the landfill law caps the live weapons (source-pinned)',
            /while \(g\.weapons\.length > CFG\.weaponCap\) g\.weapons\.shift\(\)/.test(simSrc), 'weaponCap shift law')
    }

    // — the renderer's share (source-pinned, the coin item's own pattern) —
    {
        const jsx4 = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
        const artSrc = readFileSync(new URL('../src/games/MarioKart/art.js', import.meta.url), 'utf8')
        const rend = /for \(const w of g\.weapons\)/.test(jsx4) && /boo: S\.boo/.test(jsx4)
            && /ev\.e === 'boo' && ev\.who === 'PLAYER'/.test(jsx4) && /ghost: k\.booT > 0/.test(jsx4)
            && /fireball: sprite/.test(artSrc) && /egg: sprite/.test(artSrc)
            && /poison: sprite/.test(artSrc) && /boo: sprite/.test(artSrc)
        check('the arsenal renders, the slot knows the ghost, the theft chimes (source-pinned)', rend,
            rend ? 'weapons + boo visuals, HUD icon and chime in place' : 'a weapon/boo visual or sound is missing')
    }
}
console.log('— mini-turbo (#7045) —')
{
    // drift charge → spark threshold → release boost, proven rule by rule.
    // Each probe pins the kart to the start straight (the mushroom-cap
    // pattern) so ONLY the charge/release rules are under test: no corner,
    // no traffic, no surface surprise. Thresholds are read from CFG, not
    // hard-coded, so a re-tune of mt1/mt2 does not break the contract.
    const fresh = () => {
        const g2 = makeGame(); g2.phase = 'race'
        const k = g2.karts[0]
        for (const o of g2.karts.slice(1)) { o.x = -5000; o.y = -5000 }
        return { g2, k }
    }
    const charge = (g2, k, ticks) => {
        const px = k.x, py = k.y, pa = k.a
        for (let i = 0; i < ticks; i++) {
            k.x = px; k.y = py; k.a = pa; k.v = CFG.top
            step(g2, { u: true, drift: true, r: true })
        }
    }
    {
        const { g2, k } = fresh()
        charge(g2, k, CFG.mt1)
        check('charge accumulates while the drift is held', k.driftT === CFG.mt1, `driftT ${k.driftT}`)
        g2.events.length = 0
        step(g2, { u: true })
        const ev = g2.events.find((e) => e.e === 'mini')
        check('an orange release pays the lvl-1 boost', !!ev && ev.lvl === 1 && k.boostT === CFG.mt1Boost,
            ev ? `lvl ${ev.lvl} boostT ${k.boostT}` : 'no mini event')
    }
    {
        const { g2, k } = fresh()
        charge(g2, k, CFG.mt2)
        g2.events.length = 0
        step(g2, { u: true })
        const ev = g2.events.find((e) => e.e === 'mini')
        check('a blue release pays the lvl-2 boost', !!ev && ev.lvl === 2 && k.boostT === CFG.mt2Boost,
            ev ? `lvl ${ev.lvl} boostT ${k.boostT}` : 'no mini event')
    }
    {
        const { g2, k } = fresh()
        charge(g2, k, CFG.mt1 - 1)
        g2.events.length = 0
        step(g2, { u: true })
        check('a release below the threshold pays nothing',
            !g2.events.some((e) => e.e === 'mini') && k.boostT === 0 && k.driftT === 0, `boostT ${k.boostT}`)
    }
    {
        // the v > 4.5 gate: a drift that stalls out (wall crash, spin-out)
        // releases into nothing — charge you never finished is charge you
        // never banked
        const { g2, k } = fresh()
        charge(g2, k, CFG.mt1)
        let guard = 0
        while (k.driftT > 0 && guard++ < 200) step(g2, { d: true, drift: true, r: true })
        g2.events.length = 0
        step(g2, {})
        check('a stalled-out drift (v <= 4.5 at release) pays nothing',
            k.driftT === 0 && k.v <= 4.5 && !g2.events.some((e) => e.e === 'mini') && k.boostT === 0,
            `v ${k.v.toFixed(2)} boostT ${k.boostT}`)
    }
    {
        const { g2, k } = fresh()
        charge(g2, k, CFG.mt2)
        g2.shells.push({ x: k.x, y: k.y, a: k.a, v: 0, life: 5, from: 'DAISY' })
        step(g2, { u: true, drift: true, r: true })
        check('a shell hit cancels the charge', k.spinT > 0 && k.driftT === 0, `spinT ${k.spinT} driftT ${k.driftT}`)
        g2.events.length = 0
        for (let i = 0; i < 70; i++) step(g2, {})
        check('the cancelled charge never resurrects into a boost',
            !g2.events.some((e) => e.e === 'mini') && k.boostT === 0, `boostT ${k.boostT}`)
    }
    {
        const { g2, k } = fresh()
        charge(g2, k, CFG.mt2)
        g2.events.length = 0
        step(g2, { u: true })
        const px = k.x, py = k.y, pa = k.a
        let vMax = k.v
        for (let i = 0; i < CFG.mt2Boost; i++) {
            k.x = px; k.y = py; k.a = pa
            step(g2, { u: true })
            if (k.v > vMax) vMax = k.v
        }
        check('a mini-turbo cannot ride v past the boost cap',
            vMax <= CFG.top + CFG.boostOver + 0.5, `vMax ${vMax.toFixed(2)}`)
    }
    {
        // the certified stream: the autopilot that has to WIN the GP must
        // also EARN the mechanic — the proven line charges minis on its own
        const g2 = makeGame()
        let minis = 0; let ticks2 = 0
        while (!g2.end && ticks2 < 60 * 150) {
            step(g2, decide(g2)); ticks2++
            for (const ev of g2.events) if (ev.e === 'mini' && ev.who === 'PLAYER') minis++
            g2.events.length = 0
        }
        check('the certified autopilot line earns mini-turbos', g2.end === 'win' && minis >= 2,
            `${g2.end} in ${fmtTime(g2.karts[0].finishT)}, ${minis} player minis`)
    }
    {
        const jsxMt = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
        const ramp = /P\.driftT >= CFG\.mt2 \? 2 : P\.driftT >= CFG\.mt1 \? 1 : 0/.test(jsxMt)
        const chirp = /ev\.e === 'mini' && ev\.who === 'PLAYER'/.test(jsxMt) &&
            /playSweep\(700, 1700, 0\.4, 'square', 0\.12\)/.test(jsxMt) &&
            /playSweep\(500, 1200, 0\.28, 'square', 0\.1\)/.test(jsxMt)
        check('the renderer shows the charge ramp and chirps the release (#7045)',
            ramp && chirp,
            ramp && chirp ? 'spark ramp + both chirps wired' : 'spark ramp or mini chirp not found in index.jsx')
    }
}
console.log('— mini-turbo hop (#7087) —')
{
    // the release pop: ANY held drift releases into a hop. Same pinned-to-
    // the-start-straight pattern as the mini-turbo section — no corner, no
    // traffic, only the pop rule under test. The pop is FEEL, never
    // handling: the stream-identity pin below is the law.
    const fresh = () => {
        const g2 = makeGame(); g2.phase = 'race'
        const k = g2.karts[0]
        for (const o of g2.karts.slice(1)) { o.x = -5000; o.y = -5000 }
        return { g2, k }
    }
    const charge = (g2, k, ticks) => {
        const px = k.x, py = k.y, pa = k.a
        for (let i = 0; i < ticks; i++) {
            k.x = px; k.y = py; k.a = pa; k.v = CFG.top
            step(g2, { u: true, drift: true, r: true })
        }
    }
    {
        const { g2, k } = fresh()
        charge(g2, k, CFG.mt1)
        g2.events.length = 0
        step(g2, { u: true })
        const ev = g2.events.find((e) => e.e === 'hop')
        check('a charged drift release pops the kart', k.hopT > 0 && !!ev && ev.lvl === 1,
            `hopT ${k.hopT} ${ev ? `lvl ${ev.lvl}` : 'no hop event'}`)
    }
    {
        // the original pops on ANY release — the charge decides the boost,
        // not the pop
        const { g2, k } = fresh()
        charge(g2, k, 1)
        g2.events.length = 0
        step(g2, { u: true })
        const ev = g2.events.find((e) => e.e === 'hop')
        check('a one-tick drift still pops (lvl 0)', k.hopT > 0 && !!ev && ev.lvl === 0,
            `hopT ${k.hopT} ${ev ? `lvl ${ev.lvl}` : 'no hop event'}`)
    }
    {
        const { g2, k } = fresh()
        for (let i = 0; i < 20; i++) step(g2, { u: true })
        check('no drift, no pop', k.hopT === 0 && !g2.events.some((e) => e.e === 'hop'), `hopT ${k.hopT}`)
    }
    {
        // the pop is feel, not handling: with the hop disabled the race
        // stream must be byte-identical — nothing that moves reads hopT
        const run = () => {
            const { g2, k } = fresh()
            const hashes = []
            charge(g2, k, CFG.mt2)
            step(g2, { u: true })
            for (let i = 0; i < 40; i++) { step(g2, { u: true, r: i % 7 < 3 }); hashes.push(stateHash(g2)) }
            return hashes.join(',')
        }
        const withHop = run()
        const keep = CFG.hopDur
        CFG.hopDur = 0
        const withoutHop = run()
        CFG.hopDur = keep
        check('the hop never touches the race stream (hash-identical with the hop off)',
            withHop === withoutHop && withHop.length > 0, `len ${withHop.length}`)
    }
    {
        const { g2, k } = fresh()
        charge(g2, k, CFG.mt2)
        step(g2, { u: true })
        check('the kart is airborne after the pop', k.hopT > 0, `hopT ${k.hopT}`)
        g2.shells.push({ x: k.x, y: k.y, a: k.a, v: 0, life: 5, from: 'DAISY' })
        step(g2, { u: true })
        check('a hit cancels the hop mid-air', k.spinT > 0 && k.hopT === 0, `spinT ${k.spinT} hopT ${k.hopT}`)
    }
    {
        const { g2, k } = fresh()
        charge(g2, k, CFG.mt1)
        step(g2, { u: true })
        g2.events.length = 0
        for (let i = 0; i < CFG.hopDur + 2; i++) step(g2, { u: true })
        check('the hop lands — no hover', k.hopT === 0 && g2.events.some((e) => e.e === 'land' && e.who === 'PLAYER'),
            `hopT ${k.hopT}`)
    }
    {
        // the certified line must still WIN and pop on its own — the hop is
        // part of the shipped machine, not a lab fixture. Count only hops
        // with real air behind them (hopT > 0), so a dead hop state reads
        // red here too, not just in the lab pins.
        const g2 = makeGame()
        let hops = 0; let ticks2 = 0
        while (!g2.end && ticks2 < 60 * 150) {
            step(g2, decide(g2)); ticks2++
            for (const ev of g2.events) if (ev.e === 'hop' && ev.who === 'PLAYER' && g2.karts[0].hopT > 0) hops++
            g2.events.length = 0
        }
        check('the certified autopilot still WINS and pops on its own', g2.end === 'win' && hops >= 2,
            `${g2.end} in ${fmtTime(g2.karts[0].finishT)}, ${hops} player hops`)
    }
    {
        const jsxHop = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
        const lift = /P\.hopT > 0 \? Math\.sin\(Math\.PI \* \(1 - P\.hopT \/ CFG\.hopDur\)\)/.test(jsxHop) &&
            /it\.o\.hopT > 0 \? Math\.sin\(Math\.PI \* \(1 - it\.o\.hopT \/ CFG\.hopDur\)\)/.test(jsxHop)
        const puff = /ev\.e === 'land' && ev\.who === 'PLAYER'/.test(jsxHop)
        const pop = /ev\.e === 'hop' && ev\.who === 'PLAYER'/.test(jsxHop)
        check('the renderer lifts the hopping kart, puffs the landing and pops the sfx (#7087)',
            lift && puff && pop, `lift ${lift} puff ${puff} pop ${pop}`)
    }
}
{
    const g2 = makeGame()
    g2.phase = 'race'
    const P5 = g2.karts[0]
    P5.place = 5; P5.item = null; P5.boxes = 0
    const b = g2.boxes[0]; b.taken = 0
    P5.x = b.x; P5.y = b.y; P5.v = 5
    const n = T.nearest(b.x, b.y, -1); P5.idx = n.i; P5.hint = n.i
    step(g2, {})
    check('P5 item table opens with the good stuff', P5.item === 'mushroom', `got ${P5.item}`)
    const g3 = makeGame(); g3.phase = 'race'
    const P1 = g3.karts[0]; P1.place = 1; P1.boxes = 0
    const b3 = g3.boxes[1]; b3.taken = 0
    P1.x = b3.x; P1.y = b3.y; P1.v = 5
    const n3 = T.nearest(b3.x, b3.y, -1); P1.idx = n3.i; P1.hint = n3.i
    step(g3, {})
    check('P1 item table opens with crumbs', P1.item === 'banana', `got ${P1.item}`)
}
{
    // the infield-cut probe: parked behind the line with an empty
    // checkpoint mask, crossing must NOT bank a lap
    const g2 = makeGame()
    g2.phase = 'race'
    const k = g2.karts[0]
    const p = T.pts[T.N - 8]
    k.x = p.x; k.y = p.y; k.a = p.a; k.idx = T.N - 8; k.hint = k.idx; k.lastS = p.s; k.cp = 0; k.lap = 1
    const lapBefore = k.lap
    for (let i = 0; i < 60; i++) step(g2, { u: true })
    check('crossing the line off-checkpoints banks nothing', k.lap === lapBefore || k.cp === 7,
        `lap ${k.lap} cp ${k.cp.toString(2)}`)
}
{
    // #11184: the first-lap place chip. Fresh grid, the CPUs race themselves:
    // the first kart to cross the start line must rank FIRST while the rest
    // are still on the straight behind it — and the crossing must still be
    // UN-BANKED (lap 0): the chip is ordering, the bank gate stays pinned
    // above. This is the inversion a player saw at the start of every race.
    const g5 = makeGame()
    g5.phase = 'race'
    let cross = null
    for (let i = 0; i < 60 * 20 && !cross; i++) {
        step(g5, {})
        for (const k of g5.karts) {
            if (k.lap === 0 && !k.finished && T.pts[k.idx].s < 600) { cross = k; break }
        }
    }
    check('first-lap chip: the crosser ranks ahead of the start straight (#11184)',
        !!cross && cross.place === 1 && cross.lap === 0,
        cross ? `${cross.name} pl${cross.place} lap ${cross.lap} s ${T.pts[cross.idx].s.toFixed(0)}` : 'nobody crossed in 20 s')
    if (cross) {
        // the window holds: 15 ticks later the crosser is still first and
        // still un-banked — the chip is not a one-tick artifact
        for (let i = 0; i < 15; i++) step(g5, {})
        check('the crosser keeps place 1 through the un-banked window (#11184)',
            cross.place === 1 && cross.lap === 0 && cross.crossed === true,
            `pl${cross.place} lap ${cross.lap} crossed ${cross.crossed}`)
    }
}

console.log('— art (#226: the SNES redraw) —')
// the road is the whole point of #226: it must be GREY asphalt, not the old
// tan, and it is the one color a screenshot cannot audit in Node — so the
// palette is pinned here. Every role is named, so "make the road grey" is a
// one-line change the harness can see.
// the ceiling moved 24 -> 30 with the #8149 horizon strata ramp (six named
// bed tones); the guard still bounds the table, the bound follows the art.
check('named SNES palette (bounded)', SNES && Object.keys(SNES).length >= 14 && Object.keys(SNES).length <= 30,
    `${Object.keys(SNES).length} named`)
check('road is GREY asphalt, not the old tan #e8d8b8', isGrey(SNES.road) && SNES.road !== '#e8d8b8', SNES.road)
// ART.md bar 3: ground has grain. grainShift is pure, so the grain's density
// and neutrality grade in Node: a flat-slab regression (grain off or too
// sparse) or grain that tints the asphalt both go red here.
let gNz = 0, gSum = 0, gN = 0
for (let y = 0; y < 512; y += 2) for (let xx = 0; xx < 512; xx += 2) {
    const s = grainShift(xx, y)
    if (s !== 0) gNz++
    gSum += s; gN++
}
check('the road wears grain, not a flat slab', gNz / gN >= 0.35, `${(100 * gNz / gN).toFixed(1)}% of blocks shifted`)
check('the road grain is luminance-neutral (the road still grades grey)', Math.abs(gSum / gN) <= 0.3, `mean ${(gSum / gN).toFixed(2)}`)
check('kerb carries red AND white', !!SNES.kerbRed && !!SNES.kerbWhite, `${SNES.kerbRed} / ${SNES.kerbWhite}`)
check('a low barrier ring is named', !!SNES.barrier && !!SNES.barrierTop, `${SNES.barrier} / ${SNES.barrierTop}`)
check('the kart reads WIDER than tall', KART.w > KART.h, `${KART.w} x ${KART.h}`)
check('the kart has 3+ steering poses (left/straight/right)', KART.frames >= 3, `${KART.frames} poses`)
// #269: the grandstands left the grass — the far scenery is a parallax
// background band. buildSky() is pure (no document), so its skyline is
// gradeable in Node: a few stands (max well above the horizon line) but
// sparse (most of the circle is hills, min === 0). A solid wall or no
// skyline at all both go red here.
const sky = buildSky()
const standMax = Math.max(...sky.stand)
const standMin = Math.min(...sky.stand)
check('the grandstand skyline is a sparse background band (present, not a wall)',
    sky.stand.length === 512 && standMax > 8 && standMin === 0,
    `max ${standMax.toFixed(0)}px, min ${standMin}`)

{
    // #6856 QA art pass — the shared shell footer (JALFERN.COM + label, fixed
    // bottom-centre in App.jsx) painted grey text-over-text on the game's own
    // in-canvas bottom HUD band (speed/boost strip + place chip) in BOTH
    // attract and play. ART.md bar 6: text is never drawn over the HUD. The
    // in-canvas HUD owns its band (SuperMario #5492 / magic-carpet #5443 /
    // Frogger #3436 precedent), so the /mario-kart entry opts the footer out.
    const reg = readFileSync('src/config/games.js', 'utf8')
    const at = reg.indexOf("path: '/mario-kart'")
    const nextPath = reg.indexOf("path: '", at + 1)
    const block = reg.slice(at, nextPath < 0 ? undefined : nextPath)
    check('#6856 the footer never paints over the HUD band — the /mario-kart entry owns its bottom strip (footer: none drops the JALFERN.COM watermark + label off the playfield)',
        at >= 0 && /footer:\s*'none'/.test(block),
        'registry pin')
}

console.log('— determinism —')
const a = race(); const b = race()
check('same race twice, hash for hash', stateHash(a.g) === stateHash(b.g) && a.g.karts[0].finishT === b.g.karts[0].finishT,
    `${stateHash(a.g)} ${fmtTime(a.g.karts[0].finishT)} vs ${stateHash(b.g)} ${fmtTime(b.g.karts[0].finishT)}`)
// #11343: the second course is deterministic too — two games on DONUT never
// see each other's asphalt, and neither drifts from itself.
const da = race({ course: DONUT }); const db = race({ course: DONUT })
check('DONUT: same race twice, hash for hash', stateHash(da.g) === stateHash(db.g) && da.g.karts[0].finishT === db.g.karts[0].finishT,
    `${stateHash(da.g)} ${fmtTime(da.g.karts[0].finishT)} vs ${stateHash(db.g)} ${fmtTime(db.g.karts[0].finishT)}`)
// #11165: the third course is deterministic too — two games on Ghost Valley
// never see each other's asphalt, and neither drifts from itself.
const gva = race({ course: GHOST }); const gvb = race({ course: GHOST })
check('GHOST: same race twice, hash for hash', stateHash(gva.g) === stateHash(gvb.g) && gva.g.karts[0].finishT === gvb.g.karts[0].finishT,
    `${stateHash(gva.g)} ${fmtTime(gva.g.karts[0].finishT)} vs ${stateHash(gvb.g)} ${fmtTime(gvb.g.karts[0].finishT)}`)
// #11411: the fourth course is deterministic too — two games on Bowser Castle
// never see each other's asphalt, and neither drifts from itself.
const bwa = race({ course: BOWSER }); const bwb = race({ course: BOWSER })
check('BOWSER: same race twice, hash for hash', stateHash(bwa.g) === stateHash(bwb.g) && bwa.g.karts[0].finishT === bwb.g.karts[0].finishT,
    `${stateHash(bwa.g)} ${fmtTime(bwa.g.karts[0].finishT)} vs ${stateHash(bwb.g)} ${fmtTime(bwb.g.karts[0].finishT)}`)

if (process.argv.includes('--mutate')) {
    console.log('— mutant: checkpoint gate must NOT be free —')
    const src = readFileSync('src/games/MarioKart/sim.js', 'utf8')
    const ANCHOR = 'if (crossed && k.cp === (1 << CHECKPOINTS.length) - 1) {'
    if (!src.includes(ANCHOR)) { console.error('  FAIL  mutant anchor missing'); R.fail++ }
    else {
        // the mutant runs from a copy in /tmp that imports the real
        // track/planner by absolute path — the tree is NEVER mutated, so a
        // crash cannot leave a mutant on disk (it once did: a rewrite
        // dropped `from`, the import threw, the restore never ran)
        const copy = '/tmp/mut-sim.mjs'
        const rewritten = src.replace(ANCHOR, 'if (crossed && true) {')
            .replace(/from '\.\/track\.js'/g, `from '${process.cwd()}/src/games/MarioKart/track.js'`)
            .replace(/from '\.\/planner\.js'/g, `from '${process.cwd()}/src/games/MarioKart/planner.js'`)
        writeFileSync(copy, rewritten)
        const M = await import(copy)
        // the exact cheat the honest audit refused above: with the gate
        // dead the mutated machine banks the lap — proof the gate is the
        // thing that was stopping it (a mutant the audit cannot distinguish
        // is a check that is not watching)
        const g3 = M.makeGame(); g3.phase = 'race'
        const k = g3.karts[0]
        const pp = T.pts[T.N - 8]
        k.x = pp.x; k.y = pp.y; k.a = pp.a; k.idx = T.N - 8; k.hint = k.idx; k.lastS = pp.s; k.cp = 0; k.lap = 1
        for (let i = 0; i < 60; i++) M.step(g3, { u: true })
        check('mutant flips the cheat probe: gate is load-bearing', k.lap === 2,
            `lap ${k.lap} cp ${k.cp}`)

        // mutant 2: resurrect the ENTIRE disease #197 shipped with — flat
        // fear for every CPU, contact welding the faster kart to the
        // slower, and the uncapped lateral aim that launched the front row
        // sideways. Each piece alone is system-absorbable in the balanced
        // build (all three were tried solo; the pack ate them) — a mutant
        // that cannot produce red is a report about the test, so this one
        // is the historical machine, where the pack lapped 2x the winner.
        const sim2 = '/tmp/mut-sim-old.mjs'
        const ANCHORS = [
            ['const fear = k.skill * 0.0492', 'const fear = 0.041'],
            [`const dv = Math.abs(a.v - b.v)
                if (a.v > b.v) a.v -= dv * 0.04; else b.v -= dv * 0.04`,
                `const slow = Math.min(a.v, b.v) * 0.5 + Math.max(a.v, b.v) * 0.5
                a.v = Math.min(a.v, slow * 0.96); b.v = Math.min(b.v, slow * 0.96)`],
            ['lat = Math.max(-arc * 0.3, Math.min(arc * 0.3, lat))', 'lat = +lat'],
        ]
        let s2 = src
        for (const [from, to] of ANCHORS) {
            if (!s2.includes(from)) { console.error(`  FAIL  old-disease anchor missing: ${from.slice(0, 40)}…`); R.fail++ }
            s2 = s2.replace(from, to)
        }
        writeFileSync(sim2, s2
            .replace(/from '\.\/track\.js'/g, `from '${process.cwd()}/src/games/MarioKart/track.js'`)
            .replace(/from '\.\/planner\.js'/g, `from '${process.cwd()}/src/games/MarioKart/planner.js'`))
        if (R.fail) process.exit(1)
        const M2 = await import(sim2)
        const g4 = M2.makeGame()
        let n = 0
        while (!g4.end && n < 60 * 200) { M2.step(g4, decide(g4)); n++ }
        const paces = g4.karts.filter((x) => x.lapTimes.length).map((x) => x.lapTimes.reduce((a, y) => a + y, 0) / x.lapTimes.length / 60)
        const worst2 = Math.max(...paces)
        // the disease was caught red-handed in this build by the WIN gate
        // (P5 could not bring the GP home through its own traffic jam);
        // pace is the second witness. Either screaming is enough — a
        // mutant that passes BOTH is a suite that stopped racing.
        check('the old disease is red: P5 win dies or the pack crawls',
            !(g4.end === 'win' && worst2 <= 15),
            `end ${g4.end} place ${g4.karts[0].place} worst pace ${worst2.toFixed(1)}s`)
    }
}

{
    // Analog opt-in (#290 step 4): steer/thr/brk are the pad-state read of the
    // same physics. At 0/1 they must be bit-identical to the digital keys the
    // CPUs and the planner still use, and they scale strictly between.
    const a = makeGame(); a.phase = 'race'
    const b = makeGame(); b.phase = 'race'
    for (const g of [a, b]) for (const o of g.karts.slice(1)) { o.x = -5000; o.y = -5000 }
    step(a, { u: true, l: true })
    step(b, { thr: 1, steer: -1 })
    const ka = a.karts[0], kb = b.karts[0]
    check('analog thr/steer at 1.0 is bit-identical to the digital keys',
        ka.v === kb.v && ka.a === kb.a && ka.x === kb.x && ka.y === kb.y,
        `v ${ka.v.toFixed(4)} a ${ka.a.toFixed(4)} vs v ${kb.v.toFixed(4)} a ${kb.a.toFixed(4)}`)
    const c = makeGame(); c.phase = 'race'
    const d = makeGame(); d.phase = 'race'
    for (const g of [c, d]) for (const o of g.karts.slice(1)) { o.x = -5000; o.y = -5000 }
    step(c, { u: true })
    step(d, { thr: 0.5 })
    check('half throttle is strictly between coasting and full throttle',
        d.karts[0].v > 0 && d.karts[0].v < c.karts[0].v,
        `half ${d.karts[0].v.toFixed(4)} vs full ${c.karts[0].v.toFixed(4)}`)
}

// ---------------------------------------------------------------------
console.log('— the driver\'s seat (#11384) —')
{
    // the 1992 cart's eight — the roster IS the spec (Wikipedia-verified):
    // MARIO, LUIGI, PEACH, YOSHI, BOWSER, DK JR., KOOPA, TOAD. DAISY is off
    // the roster (she is not on the cart's eight); her sprite stays in the
    // bank, unused, the way the law says an unused asset lives.
    const names = DRIVERS.map((d) => d.name)
    check('the roster is the cart\'s eight, in grid order',
        names.join(',') === 'MARIO,LUIGI,YOSHI,PEACH,BOWSER,DK JR.,KOOPA,TOAD',
        names.join(','))
    check('DAISY is off the roster but her palette stays in the bank spec',
        !names.includes('DAISY') && 'daisy' in DRIVER_COLORS,
        'daisy palette unused')
    // every driver rides a kart the bank can actually draw — index.jsx does
    // S[k.color] for every rival and a missing key is a crash mid-race.
    // buildSprites() needs a DOM, so the law is pinned in two halves: the
    // palette table carries every roster color, and the bank is built FROM
    // that table (the source regex below).
    const bankSrc = readFileSync(new URL('../src/games/MarioKart/art.js', import.meta.url), 'utf8')
    check('every roster color has a palette entry, and the bank is built from it',
        DRIVERS.every((d) => DRIVER_COLORS[d.color])
        && /Object\.entries\(DRIVER_COLORS\)/.test(bankSrc),
        DRIVERS.map((d) => d.color).join(','))
    // the weight classes: bounded, and the extremes are the extremes
    const tops = DRIVERS.map((d) => d.topMul); const accs = DRIVERS.map((d) => d.accMul)
    check('weight classes are bounded (0.88..1.12)',
        tops.every((v) => v >= 0.88 && v <= 1.12) && accs.every((v) => v >= 0.88 && v <= 1.12),
        `top ${Math.min(...tops)}..${Math.max(...tops)} acc ${Math.min(...accs)}..${Math.max(...accs)}`)
    check('BOWSER is the heaviest top, TOAD the lightest and quickest',
        DRIVERS[4].topMul === Math.max(...tops) && DRIVERS[4].accMul === Math.min(...accs)
        && DRIVERS[7].topMul === Math.min(...tops) && DRIVERS[7].accMul === Math.max(...accs),
        `BOWSER ${DRIVERS[4].topMul}/${DRIVERS[4].accMul} TOAD ${DRIVERS[7].topMul}/${DRIVERS[7].accMul}`)
    // the engine voice class (#11411): the weight class also sets the
    // engine note's base — one table (DRIVERS), and BOTH the note (index.jsx
    // reads the player kart's voice, which rides the makeGame spread) and
    // the select screen's stat bars read these same rows. Heavier lugs
    // deeper, lighter revs higher; the extremes are the extremes.
    const voices = DRIVERS.map((d) => d.voice)
    check('every driver carries a bounded engine voice (40..55 Hz)',
        voices.every((v) => Number.isFinite(v) && v >= 40 && v <= 55),
        `voice ${Math.min(...voices)}..${Math.max(...voices)} Hz`)
    check('the engine voice tracks the weight class — heavier is deeper (#11411)',
        [...DRIVERS].sort((a, b) => a.topMul - b.topMul)
            .every((d, i, byTop) => i === 0 || d.voice <= byTop[i - 1].voice),
        [...DRIVERS].sort((a, b) => a.topMul - b.topMul).map((d) => `${d.name}:${d.voice}`).join(' '))
    // MARIO at 1.0/1.0 is the shipped baseline: the default player's physics
    // never moved — the certified streams re-pinned on the GRID, not the driver
    check('the default driver is MARIO at the 1.0/1.0 baseline',
        DRIVERS[0].name === 'MARIO' && DRIVERS[0].topMul === 1 && DRIVERS[0].accMul === 1,
        `${DRIVERS[0].name} ${DRIVERS[0].topMul}/${DRIVERS[0].accMul}`)

    // the grid laws: the player rides the chosen driver (name stays PLAYER —
    // the event contract ev.who === 'PLAYER' carries the renderer's SFX and
    // the check counters), LAST on the grid — row 7 of eight; the rivals are
    // the rest of the roster in order (stage 2, #11384: the field of eight
    // and the ITEM_TABLES extension for places 6-8).
    const g0 = makeGame()
    check('the default grid: PLAYER on MARIO stats, row 7, the seven rivals ahead',
        g0.karts.length === 8 && g0.karts[0].name === 'PLAYER' && g0.karts[0].isPlayer
        && g0.karts[0].row === 7 && g0.karts[0].place === 8 && g0.karts[0].topMul === 1
        && g0.karts.slice(1).map((k) => k.name).join(',') === 'LUIGI,YOSHI,PEACH,BOWSER,DK JR.,KOOPA,TOAD'
        && g0.karts.slice(1).every((k, i) => k.row === i),
        g0.karts.map((k) => `${k.name} r${k.row}`).join(' '))
    const g7 = makeGame(1, TRACK, 7)
    check('picking TOAD seats TOAD as the player and re-fields the rest',
        g7.karts[0].name === 'PLAYER' && g7.karts[0].isPlayer && g7.karts[0].topMul === 0.92
        && g7.karts[0].accMul === 1.11 && g7.karts[0].color === 'toad'
        && g7.karts.slice(1).map((k) => k.name).join(',') === 'MARIO,LUIGI,YOSHI,PEACH,BOWSER,DK JR.,KOOPA',
        g7.karts.map((k) => k.name).join(','))
    // the voice rides the spread (#11411): the note reads g.karts[0].voice,
    // so the picked driver's column must land on the player kart — the
    // default MARIO, the heaviest BOWSER and the lightest TOAD measured.
    const gBowser = makeGame(1, TRACK, 4)
    check('the player kart carries the picked driver\'s engine voice (#11411)',
        g0.karts[0].voice === 46 && gBowser.karts[0].voice === 43 && g7.karts[0].voice === 50,
        `MARIO ${g0.karts[0].voice} BOWSER ${gBowser.karts[0].voice} TOAD ${g7.karts[0].voice}`)
    check('every driver fields the same eight-kart grid',
        [0, 1, 2, 3, 4, 5, 6, 7].every((d) => {
            const gd = makeGame(1, TRACK, d)
            return gd.karts.length === 8 && gd.karts[0].row === 7 && gd.karts[0].place === 8
        }),
        '8 drivers x 8 karts')

    // the grid footprint (#11384 stage 2): eight rows, CFG.gridSp apart by
    // ARC LENGTH, must land on clean asphalt on every circuit. The laws,
    // measured from the real makeGame positions (not a model):
    //  - no row within 48 px of a slick (the slick law kills a v>1 kart
    //    inside 36; +12 of launch drift) or within 66 px of a box (46 px
    //    pickup + 20 — a row starting on a box rolls a free item at GO);
    //  - no row's s inside a dash panel band ±10 (the panel is a pure s-band
    //    at v>=1 — a free boost at GO breaks the rocket law's spirit, #7018);
    //  - no row BEHIND a slick in its narrow column (lateral gap < 51 = 36 +
    //    15 drift): it would cross the stain at launch and spin at GO — the
    //    old segment-count grid only dodged MARIO by accident.
    // Prove-red: CFG.gridSp at 118 (the old spacing) lands rows on the DONUT
    // panel (4323-4433), the GHOST panel (4129-4239) and behind the MARIO
    // slick column (4717) — the audit goes red on all three circuits.
    for (const [cname, c] of [['MARIO', TRACK], ['DONUT', DONUT], ['GHOST', GHOST], ['BOWSER', BOWSER]]) {
        const gc = makeGame(1, c, 0)
        let worstSlick = 1e9; let worstBox = 1e9; let worstPanel = 1e9
        const crossed = []
        for (const k of gc.karts) {
            const n = c.nearest(k.x, k.y, k.idx)
            for (const sl of c.SLICKS) {
                const d = Math.hypot(k.x - sl.x, k.y - sl.y)
                if (d < worstSlick) worstSlick = d
                const sn = c.nearest(sl.x, sl.y, -1)
                if (Math.abs(n.lat - sn.lat) < 51 && n.s < sn.s) crossed.push(`r${k.row}<slick@${Math.round(sn.s)}`)
            }
            for (const b of c.BOXES) {
                const d = Math.hypot(k.x - b.x, k.y - b.y)
                if (d < worstBox) worstBox = d
            }
            for (const bp of c.BOOSTS) {
                const m = n.s < bp.s0 ? bp.s0 - n.s : n.s > bp.s1 ? n.s - bp.s1 : -1
                if (m < 0) crossed.push(`r${k.row}@panel${Math.round(bp.s0)}`)
                else if (m < worstPanel) worstPanel = m
            }
        }
        check(`${cname}: the eight-row grid lands on clean asphalt (slick ${worstSlick.toFixed(0)} box ${worstBox.toFixed(0)} panel ${worstPanel.toFixed(0)})`,
            worstSlick >= 48 && worstBox >= 66 && worstPanel >= 10 && crossed.length === 0,
            crossed.length ? crossed.join(' ') : 'clear')
    }

    // the course gold (#13249, scout round 2): the cart's coin economy ships —
    // the placement audit first (contract 1's own spirit: the circuit is DATA
    // before anyone drives on it), then the laws in the machine.
    {
        // the placement audit, per course: every coin rides the asphalt, clear
        // of the slicks' kill column (40 = the 36 spin radius + launch drift),
        // clear of the box rows (30 — a coin inside a box column reads as one
        // pickup family), clear of the grid footprint (48 — the grid's own
        // margin), and on BOWSER clear of the Thwomps, the zip strips and the
        // ramp band (the keep's furniture). The lats ride the certified line's
        // own envelope — the purse is the racing line's reward — measured off
        // the autopilot run, never guessed.
        for (const [cname, c] of [['MARIO', TRACK], ['DONUT', DONUT], ['GHOST', GHOST], ['BOWSER', BOWSER]]) {
            const gc = makeGame(1, c, 0)
            const offRoad = c.COINS.filter((co) => c.surfaceAt(co.x, co.y, co.i).surf !== 'road').length
            let worstSlick = 1e9; let worstBox = 1e9; let worstGrid = 1e9; let worstFurn = 1e9
            let zipOn = 0
            for (const co of c.COINS) {
                for (const sl of c.SLICKS) worstSlick = Math.min(worstSlick, Math.hypot(co.x - sl.x, co.y - sl.y))
                for (const b of c.BOXES) worstBox = Math.min(worstBox, Math.hypot(co.x - b.x, co.y - b.y))
                for (const k of gc.karts) worstGrid = Math.min(worstGrid, Math.hypot(co.x - k.x, co.y - k.y))
                for (const tw of c.THWOMPS || []) worstFurn = Math.min(worstFurn, Math.hypot(co.x - tw.x, co.y - tw.y))
                // the zip's own grab law, mirrored: inside the s-band AND
                // within zipHalf of the strip's lat is ON the launch — a coin
                // there is flagged, not measured; every other coin's distance
                // to the strip's lat is the margin it keeps.
                for (const z of c.ZIPPS || []) {
                    if (co.s > z.s0 && co.s < z.s1 && Math.abs(co.lat - z.lat) < CFG.zipHalf + 26) zipOn++
                    else worstFurn = Math.min(worstFurn, Math.abs(co.lat - z.lat))
                }
                for (const r of c.RAMPS || []) worstFurn = Math.min(worstFurn, co.s < r.s0 ? r.s0 - co.s : co.s > r.s1 ? co.s - r.s1 : -1)
            }
            check(`${cname}: the gold rides the line's asphalt, clear of every hazard (slick ${worstSlick.toFixed(0)} box ${worstBox.toFixed(0)} grid ${worstGrid.toFixed(0)} furniture ${worstFurn === 1e9 ? '—' : worstFurn.toFixed(0)})`,
                offRoad === 0 && c.COINS.length >= 8 && zipOn === 0 && worstSlick >= 40 && worstBox >= 30 && worstGrid >= 48 && worstFurn >= 40,
                offRoad ? `${offRoad} off-road` : zipOn ? `${zipOn} coins on a zip strip` : `${c.COINS.length} coins`)
        }
    }
    console.log('— the course gold (#13249) —')
    {
        // the pickup law: a ROLLING kart that rolls over a coin pockets it —
        // purse, the taken flag, the event. One-time per race (the cart's
        // coins do not respawn), and a parked kart is untouched (the v gate,
        // the slicks' own law).
        const g = makeGame(1, TRACK, 0)
        g.phase = 'race'
        const P = g.karts[0]
        const co = g.coins[0]
        const i0 = g.trk.pts.findIndex((p) => p.s >= co.s)
        P.x = co.x; P.y = co.y; P.idx = i0; P.hint = i0; P.v = 3
        const n0 = P.coins
        step(g, { u: true })
        const picked = P.coins === n0 + 1 && co.taken === 1 && g.events.some((e) => e.e === 'coin' && e.who === 'PLAYER')
        // the one-time law: a second kart rolls the SAME coin — nothing
        const Q = g.karts[1]
        Q.x = co.x; Q.y = co.y; Q.idx = i0; Q.hint = i0; Q.v = 3
        const n1 = Q.coins
        step(g, {})
        const once = Q.coins === n1 && co.taken === 1
        // the parked law: a stationary kart on a fresh coin pockets nothing
        const g2 = makeGame(1, TRACK, 0)
        g2.phase = 'race'
        const P2 = g2.karts[0]
        const c2 = g2.coins[1]
        P2.x = c2.x; P2.y = c2.y; P2.v = 0
        step(g2, {})
        const parked = P2.coins === 0 && c2.taken === 0
        check('a rolling kart pockets the gold; once per race, and never parked',
            picked && once && parked,
            `picked ${picked} once ${once} parked ${parked}`)
    }
    {
        // the cap law: the purse rides the ROAD cap only (the CCS law — grass
        // and kerb stay absolute), capped at coinCap. Measured with the kart
        // PINNED to one point (position and angle staged every tick, v free):
        // the cap law is v -> baseTop under throttle at a fixed surface, and
        // pinning isolates exactly that — an unpinned kart with no steering
        // leaves any curve, and a measurement riding the grass cap proves
        // nothing. Coins and boxes cleared off the course so the purse cannot
        // top itself up mid-run: ten coins lift the road ceiling, ten coins on
        // grass lift nothing.
        const anchor = TRACK.pts[200]
        const topWith = (coins, off) => {
            const gg = makeGame(1, TRACK, 0)
            gg.phase = 'race'
            gg.coins = []; gg.boxes = []
            gg.karts = [gg.karts[0]] // no rivals to bump the pinned kart
            const k = gg.karts[0]
            k.coins = coins
            const lat = off ? TRACK.ROAD_R + 25 : 0 // the grass band, inside the wall
            const p = off
                ? { x: anchor.x + Math.cos(anchor.a + Math.PI / 2) * lat, y: anchor.y + Math.sin(anchor.a + Math.PI / 2) * lat, a: anchor.a }
                : anchor
            for (let t = 0; t < 200; t++) { // 200 ticks at 0.075 accel clears the 9.2 ceiling
                k.x = p.x; k.y = p.y; k.a = p.a; k.idx = 200; k.hint = 200
                step(gg, { u: true })
            }
            // the overspeed bleed (-0.2 vs 0.075 accel) leaves a limit cycle
            // around the cap — a single-tick sample is phase luck, so the
            // measurement is the cycle's visible ceiling: the last 40 ticks'
            // max rides the cap itself (9.2 for an empty purse, 9.3 for ten).
            let max = 0
            for (let t = 160; t < 200; t++) {
                k.x = p.x; k.y = p.y; k.a = p.a; k.idx = 200; k.hint = 200
                step(gg, { u: true })
                max = Math.max(max, k.v)
            }
            return { v: max, surf: TRACK.surfaceAt(k.x, k.y, k.hint).surf }
        }
        const road0 = topWith(0, false); const road10 = topWith(10, false)
        const grass0 = topWith(0, true); const grass10 = topWith(10, true)
        check('the purse lifts the road cap to the cart\'s ceiling, and the grass stays absolute',
            road0.surf === 'road' && road10.surf === 'road'
            && road10.v > road0.v + 0.05 && Math.abs(grass10.v - grass0.v) < 0.001,
            `road ${road0.v.toFixed(2)} -> ${road10.v.toFixed(2)} (${road0.surf}/${road10.surf}) · grass ${grass0.v.toFixed(2)} = ${grass10.v.toFixed(2)}`)
    }
    {
        // the costs, the manual's own table: an ITEM hit spends four; a bump
        // spends one apiece, once per cooldown (a long rub is one contact).
        const g = makeGame(1, TRACK, 0)
        g.phase = 'race'
        const k = g.karts[0]
        k.coins = 5
        for (let i = 0; i < 40; i++) step(g, {})
        g.shells.push({ x: k.x - Math.cos(k.a) * 70, y: k.y - Math.sin(k.a) * 70, a: k.a, v: 13.5, life: 40, from: 'X' })
        for (let i = 0; i < 12; i++) step(g, {})
        const itemCost = k.coins === 1 && k.spinT > 0
        // the bump: two karts in contact spend one apiece, once per enemy
        const g2 = makeGame(1, TRACK, 0)
        g2.phase = 'race'
        const [a2, b2] = g2.karts
        a2.coins = 3; b2.coins = 2
        b2.x = a2.x + 20; b2.y = a2.y
        step(g2, {})
        const bumped = a2.coins === 2 && b2.coins === 1 && a2.bumpPairAt[1] === g2.tick && b2.bumpPairAt[0] === g2.tick
        // the second rub against the SAME enemy inside the window spends nothing
        b2.x = a2.x + 20; b2.y = a2.y
        step(g2, {})
        const cooled = a2.coins === 2 && b2.coins === 1
        check('the manual\'s table: an item hit spends four, a bump spends one per enemy and cools off',
            itemCost && bumped && cooled,
            `item ${itemCost} bump ${bumped} cool ${cooled}`)
    }
    {
        // the field law: the gold rides the GP and the MATCH field; TIME TRIAL
        // fields none (the wiki's own law — no items, no coins) and so does the
        // arena (balloons are the battle's health). The grid starts EMPTY —
        // the manual's "collect as many as you can"; no rank purse (sourced
        // nowhere, dropped before it shipped).
        const gp = makeGame(1, TRACK, 0)
        const mt = makeGame(1, TRACK, 0, false, true)
        const tt = makeGame(1, TRACK, 0, true)
        const bt = makeGame(1, TRACK, 0, false, false, true)
        check('GP and MATCH field the gold; TT and the arena field none; the grid starts empty',
            gp.coins.length === TRACK.COINS.length && mt.coins.length === TRACK.COINS.length
            && tt.coins.length === 0 && bt.coins.length === 0
            && gp.karts.every((k) => k.coins === 0),
            `gp ${gp.coins.length} match ${mt.coins.length} tt ${tt.coins.length} battle ${bt.coins.length}`)
    }
    {
        // the surface law: the coin is render-only chrome over the sim's state
        // — the HUD gate (GP/MATCH only, never the compact half-view band),
        // the course-side sprite push, and the pickup blip all live in
        // index.jsx; the sim never draws.
        const src = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
        const hudGate = src.includes("st.mode === 'gp' || st.mode === 'match'") && src.includes('×${P.coins}')
        const spritePush = src.includes('for (const c of g.coins) if (!c.taken)')
        const blip = src.includes("ev.e === 'coin'")
        check('the gold reads on the HUD (GP/MATCH only), rides the road, and blips at pickup',
            hudGate && spritePush && blip,
            `hud ${hudGate} sprite ${spritePush} blip ${blip}`)
    }

    // the laws in the machine: the road cap and the engine ride the class,
    // the grass/kerb caps stay ABSOLUTE (the road's fault, not the engine's —
    // the CCS law), and the CPU brake scales with the class so a heavy CPU
    // carries its top speed instead of braking it away.
    const simSrc = readFileSync(new URL('../src/games/MarioKart/sim.js', import.meta.url), 'utf8')
    check('the road cap rides the weight class, grass/kerb stay absolute',
        /grass' \? CFG\.grassTop : surf\.surf === 'kerb' \? CFG\.kerbTop : C\.top \* k\.topMul/.test(simSrc),
        'baseTop law')
    check('the engine accel rides the weight class', /C\.acc \* k\.accMul \* thr/.test(simSrc), 'acc law')
    check('the CPU brake scales with the weight class (fear stays skill\'s)',
        /k\.skill \* k\.topMul/.test(simSrc) && /const fear = k\.skill \* 0\.0492/.test(simSrc), 'vmax law')

    // the feel, staged: the same full-throttle run on the start straight for
    // three weight classes — the lightweight pulls ahead early and tops out
    // lower, the heavyweight bogs off the line. Rivals are moved off the
    // stage so the measurement is the driver's class and nothing else.
    const feel = (driver) => {
        const gg = makeGame(1, TRACK, driver)
        gg.phase = 'race'
        for (const o of gg.karts.slice(1)) { o.x = -5000; o.y = -5000 }
        const k = gg.karts[0]
        k.x = TRACK.pts[0].x; k.y = TRACK.pts[0].y; k.a = TRACK.pts[0].a; k.v = 0
        k.idx = 0; k.hint = 0
        const inp = { u: true, d: false, l: false, r: false, drift: false, item: false }
        let v60 = 0; let v720 = 0
        for (let i = 0; i < 720; i++) {
            step(gg, inp)
            if (i === 59) v60 = k.v
            if (i === 719) v720 = k.v
        }
        return { v60, v720 }
    }
    const fM = feel(0); const fT = feel(7); const fB = feel(4)
    check('TOAD pulls ahead early (acc 1.11) and tops out lower (top 0.92)',
        fT.v60 > fM.v60 + 0.2 && fT.v720 < fM.v720 - 0.2,
        `60t ${fT.v60.toFixed(2)} vs ${fM.v60.toFixed(2)} · 720t ${fT.v720.toFixed(2)} vs ${fM.v720.toFixed(2)}`)
    check('BOWSER bogs off the line (acc 0.88) — the heavyweight tax is real',
        fB.v60 < fM.v60 - 0.2,
        `60t ${fB.v60.toFixed(2)} vs ${fM.v60.toFixed(2)}`)
    // the grass/kerb caps stay ABSOLUTE — the baseTop law above is the proof
    // (the regex pins the exact branches: grass and kerb take no multiplier,
    // only the road does). A behavioral grass run is not stageable: the band
    // is 40 px wide (KERB_R..WALL_R) and a staged kart drifts across it in a
    // dozen ticks, so the ceiling it measures is whoever it landed on.

    // the seat's chrome: the driver-select screen between course and race,
    // in the course-select card language, with the same actuator laws.
    const jsx = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
    check('the driver-select screen exists and speaks the card language',
        /const drawDriver = \(\) =>/.test(jsx) && /'CHOOSE DRIVER'/.test(jsx)
        && /TAP A DRIVER TO RACE/.test(jsx) && /const driverCardRects = \(W\) =>/.test(jsx),
        'drawDriver + driverCardRects')
    check('the race runs the chosen driver (and the ghost with it)',
        /const twoP = !demo && st\.mode === 'match'/.test(jsx)
        && /makeGame\(demo \? 1 : st\.cc, demo \? COURSES\[0\] : COURSES\[st\.course\], demo \? 0 : st\.driver, solo, twoP, battle\)/.test(jsx)
        && /makeGame\(st\.cc, COURSES\[st\.course\], st\.driver\) : null/.test(jsx),
        'resetTo + gGhost')
    // #11430: TIME TRIAL is the same makeGame with the field stripped — the
    // mode rides resetTo into the sim, the finish banks the board, and the
    // hooks expose the mode so the browser suite can drive it.
    check('#11430: TIME TRIAL rides the same machine (solo field + board + hooks)',
        /const solo = !demo && st\.mode === 'tt'/.test(jsx)
        && /st\.ttNew = ttRecord\(ev\.t, g\.cc, g\.trk\.name\)/.test(jsx)
        && /mode: \(\) => st\.mode/.test(jsx)
        && /const modeRects = \(W\) =>/.test(jsx),
        'resetTo solo + ttRecord + modeRects + hooks')
    check('the driver screen is a menu: no race HUD under the cards',
        /st\.screen !== 'select' && st\.screen !== 'driver'/.test(jsx), 'drawHud gate')
    check('the seat\'s actuator laws: arrows/1-8 pick, Y races AND watches, tap races THAT driver',
        /st\.screen === 'driver'/.test(jsx) && /'Digit8'/.test(jsx)
        && /if \(hit >= 0\) st\.driver = hit/.test(jsx)
        && /driver: \(\) => st\.driver/.test(jsx),
        'kd + tapRef + hooks')
    check('the course select walks on to the seat (it no longer races)',
        (jsx.match(/resetTo\('driver'\)/g) || []).length >= 2,
        `${(jsx.match(/resetTo\('driver'\)/g) || []).length} walks to the seat`)
    check('#11384 stage 2 — the grid tableau: the field of eight reads at the start',
        /const tabAge = g\.phase === 'count' \? -1 : g\.tick - g\.karts\[0\]\.lapStart/.test(jsx)
        && /\[\.\.\.g\.karts\]\.sort\(\(x, y\) => x\.row - y\.row\)/.test(jsx)
        && /if \(tab <= 0\) for \(const k of g\.karts\.slice\(1\)\)/.test(jsx),
        'count-phase grid card + fade gating (draw-only, streams untouched)')
}

console.log('— the purse\'s shield half (#13420) —')
{
    // The manual's "if you don't have any coins and an enemy hits you, you
    // will spin out" — the spend half shipped in #13249; the spin half rides
    // behind a BOUNCE gate (coinBumpSpinV = 12). Our contacts are continuous
    // rubs, the original's were bounces, and the scout measured what an
    // ungated spin does to the eight-kart pack: the rubs never stop and every
    // course's certified win flips. The grid search (#13420, in the session
    // scratch) found the line: the hardest contact the certified field
    // measures rides below 11 — one at 10.5 flips MARIO's knife-edge win —
    // so 12 sits just above it. Only a true head-on bounce reaches; the
    // pack's welds and rear-end taps stay below, and the spin never
    // cascades: a spun kart decelerates to a crawl (the pair's next contact
    // is soft, the gate shut), spin()'s own guard holds the line, and the
    // coinBumpCd window cools each enemy.
    // The six win proofs at the top of this file ARE the law's certification:
    // MARIO/DONUT/GHOST/BOWSER × GP + slack all still win, byte-identical
    // streams — the gate rides the sim without touching the proven paces.
    const duel = (va, vb, coinsA, opts = {}) => {
        // A head-on duel on the straight: the victim (PLAYER, the purse
        // `coinsA`) rides at `va`; the rammer meets it nose-to-nose at `vb`
        // — the original's bounce shape. Hazards off, two karts on the field,
        // one tick of contact is the whole law (kartBump reads the tick's
        // velocities).
        const g = makeGame(1, TRACK, 0)
        g.phase = 'race'
        g.trk = { ...g.trk, SLICKS: [], THWOMPS: [], GOPHERS: [] }
        g.coins = []; g.boxes = []; g.shells = []; g.bananas = []; g.gophers = []
        g.karts = g.karts.slice(0, 2)
        const [victim, rammer] = g.karts
        victim.coins = coinsA
        victim.slickCd = 1e9; rammer.slickCd = 1e9
        if (opts.starVictim) victim.starT = 300
        const p = TRACK.pts[200]
        victim.x = p.x; victim.y = p.y; victim.a = p.a; victim.v = va; victim.idx = 200; victim.hint = 200
        const bx = p.x + Math.cos(p.a) * (CFG.kartR * 2 - 14)
        const by = p.y + Math.sin(p.a) * (CFG.kartR * 2 - 14)
        rammer.x = bx; rammer.y = by; rammer.a = p.a + Math.PI; rammer.v = vb; rammer.idx = 200; rammer.hint = 200
        step(g, {})
        return g
    }
    const bumpSpun = (g, who) => g.events.some((e) => e.e === 'spin' && e.who === who && e.why === 'bump')
    // (1) the law fires: an empty purse + a head-on bounce-hard hit = spin.
    const hard = duel(6, 6.5, 0)   // closing 12.5 >= 12
    check('a zero-purse kart SPINS OUT when an enemy hits it hard (the manual\'s shield half)',
        hard.karts[0].spinT > 0 && bumpSpun(hard, 'PLAYER') &&
        hard.events.find((e) => e.e === 'spin' && e.why === 'bump').by === hard.karts[1].name,
        `spinT ${hard.karts[0].spinT} by ${hard.karts[1].name}`)
    // (2) the gate holds — the pack's own band: a rear-end tap at closing 10
    // (the hardest the certified field measures) and a soft head-on at
    // closing 2 pay NOTHING. PROVE-RED: drop coinBumpSpinV to 0.01 and this
    // goes red — the rub spins, the field drowns (the scout's measurement).
    const tap = duel(0, 10, 0)     // rear-end: closing 10 < 12
    const soft = duel(1, 1, 0)     // head-on soft: closing 2 < 12
    check('the bounce gate: the pack\'s rear-end band and a soft rub never spin the purse',
        tap.karts[0].spinT === 0 && !bumpSpun(tap, 'PLAYER')
        && soft.karts[0].spinT === 0 && !bumpSpun(soft, 'PLAYER'),
        `tap spinT ${tap.karts[0].spinT} · soft spinT ${soft.karts[0].spinT}`)
    // (3) a full purse pays the SPEND, not the spin (#13249's law stands).
    const rich = duel(6, 6.5, 3)
    check('a full purse pays the bump\'s coin, not the spin',
        rich.karts[0].coins === 2 && rich.karts[0].spinT === 0,
        `coins ${rich.karts[0].coins} spinT ${rich.karts[0].spinT}`)
    // (4) the star pays nothing and is never spun by the purse law (the club
    // law's own spirit — #11179 owns the star's contacts).
    const starred = duel(6, 6.5, 0, { starVictim: true })
    check('a star-powered kart is never spun by the purse law',
        starred.karts[0].spinT === 0 && !bumpSpun(starred, 'PLAYER'),
        `spinT ${starred.karts[0].spinT}`)
    // (5) the cascade stays dead: EVERY purse forced empty for a full race —
    // every hard contact a spin candidate — the spins stay BOUNDED (the
    // scout's ungated build drowned the field: the rubs never stop, every win
    // flips) and the race still ends. The bound is the certified field's own
    // measurement times headroom: the gate + spin()'s guard + the window hold
    // the pack under it.
    const drown = makeGame(1, TRACK, 0)
    drown.phase = 'race'
    drown.trk = { ...drown.trk, SLICKS: [], THWOMPS: [], GOPHERS: [] }
    const perKart = Object.fromEntries(drown.karts.map((k) => [k.name, 0]))
    let drownSpins = 0
    let dt = 0
    while (!drown.end && dt < 60 * 150) {
        drown.karts.forEach((k) => { k.coins = 0 })
        step(drown, decide(drown))
        for (const e of drown.events) if (e.e === 'spin' && e.why === 'bump') { drownSpins++; perKart[e.who]++ }
        drown.events.length = 0
        dt++
    }
    const worstKart = Object.entries(perKart).sort((a, b) => b[1] - a[1])[0]
    check('the empty-purse cascade stays bounded: every purse empty for a full race, the spins stay a handful and the race ends',
        drown.end && drownSpins <= 60 && worstKart[1] <= 12,
        `${drownSpins} spins, worst ${worstKart[0]} ${worstKart[1]}, end ${drown.end}`)
}

console.log('— BALLOON BATTLE (#11411 round 4) —')
{
    const bg = makeGame(1, TRACK, 0, false, false, true)
    check('battle fields the GP grid, three balloons each', bg.battle === true && bg.karts.length === 8 && bg.karts.every((k) => k.balloons === 3 && !k.out), `${bg.karts.length} karts`)
    const R = bg.karts[1]
    const pop = () => { bg.shells.push({ x: R.x, y: R.y, a: 0, v: 0, life: 85, from: 'NONE', red: false }); step(bg, {}); R.spinT = 0 }
    pop()
    check('a shell hit pops one balloon (the pop rides the spin choke point)', R.balloons === 2 && !R.out && bg.events.some((e) => e.e === 'pop' && e.who === R.name), `balloons ${R.balloons}`)
    pop(); pop()
    check('the third pop is OUT — the arena says the kart is gone', R.out === true && R.balloons === 0 && bg.events.some((e) => e.e === 'out' && e.who === R.name), `out ${R.out}`)
    const rx = R.x; const ry = R.y
    bg.phase = 'race'; bg.count = 0
    step(bg, {}); step(bg, {})
    check('an OUT kart never moves again while the field rides', R.x === rx && R.y === ry && R.v === 0, `drift ${Math.hypot(R.x - rx, R.y - ry).toFixed(3)}`)
    bg.karts.forEach((k) => { if (k !== bg.karts[0]) k.out = true })
    step(bg, {})
    check('last kart standing WINS the battle', bg.end === 'win' && bg.events.some((e) => e.e === 'end' && e.battle), `${bg.end}`)
    const lg = makeGame(1, TRACK, 0, false, false, true)
    lg.karts[0].out = true
    step(lg, {})
    check('a popped player LOSES the battle', lg.end === 'lose' && lg.events.some((e) => e.e === 'end' && e.battle), `${lg.end}`)
    const gp = makeGame()
    check('the GP default fields no balloons — the pinned streams stand', gp.battle === false && gp.karts.every((k) => k.balloons === 0 && !k.out), `battle ${gp.battle}`)
    const simSrc = readFileSync(new URL('../src/games/MarioKart/sim.js', import.meta.url), 'utf8')
    check('the battle suppresses the lap flag (the arena fields no finish)', /k\.lap >= LAPS && !g\.battle/.test(simSrc), 'checkpoints guard')
    const jsx = readFileSync(new URL('../src/games/MarioKart/index.jsx', import.meta.url), 'utf8')
    check('the mode strip carries the BATTLE tab', /'BATTLE', 'battle'/.test(jsx), 'modeRects + strip')
    check('the HUD carries the battle pips', /st\.mode === 'battle'/.test(jsx) && /BALLOONS/.test(jsx), 'drawHud')
    check("the end card is the arena's own", /LAST KART STANDING!/.test(jsx) && /BALLOONS POPPED!/.test(jsx), 'drawEnd')
    // #13434: the DEV hook must be able to SEAT the battle — setMode used to
    // drop 'battle' to 'gp', so no harness replay / screenshot / autopilot run
    // could ever reach the fourth mode (the "unplayed half"). Pin the wiring.
    check('the DEV hook seats the battle (#13434)', /v === 'battle' \? 'battle'/.test(jsx), 'setMode battle')
}

console.log(`\nkartcheck: ${R.fail === 0 ? 'ALL GREEN' : R.fail + ' FAILED'}`)
process.exit(R.fail ? 1 : 0)
