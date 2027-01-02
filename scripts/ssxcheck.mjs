// SSX — the Node audit. Boots the pure game, pins every load-bearing rule,
// proves the autopilot wins all three heats AND Showoff, re-proves both at a
// 0.75x trick economy with the chain capped at x3 (the slack rule), and
// replays identical scripts to identical hashes. No browser, no randomness.

import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { makeGame, step, loadHeat, CFG, PLACE_PTS, cloneGame, stateHash, CARVE_FADE, grabKindFor, GRAB_NAMES, GRAB_POSES, flipDirFromTilt, bodyFromTilt, STICK_TILT, trickPreview, crashCallout, fmtTime, rankLabel, ROSTER, RIDER_COLORS, contactPass, punchPass, boardStats, statGrowth, grownStats, GROWTH_MAX_XP, GROWTH_CAP } from '../src/games/SSX/sim.js'
import { qualifies, loadUnlocks, saveUnlocks, LAWS, STARTERS, UNLOCK_KEY, beatBest, loadFreerideBest, saveFreerideBest, FREERIDE_BEST_KEY, loadCareer, saveCareer, bankCareer, medalFor, xpFor, rankFor, payCues, CAREER_KEY, RANKS, RANK_XP, emptyCareer, loadVenues, saveVenues, qualifiesVenues, VENUE_LAWS, VENUE_KEY } from '../src/games/SSX/progress.js'
import { decide, PACE, SKILL, MISS, missChance } from '../src/games/SSX/planner.js'
import { buildCourse, terrainY, slopePos, COURSE_COUNT, HEATS, tournament, rotationName, gapAt, expressAt, chuteAt, GAP_X, EXPRESS, DS, WALL_X, sceneryPlan, SHELF_PROPS, outcropAt, gladeDefs, SECRET_COUNT, ALL_COURSES, venueById, venueCourseIdx } from '../src/games/SSX/course.js'
import { MUSIC } from '../src/utils/AudioController.js'
import { computeStandings } from '../src/games/SSX/net.js'
import * as THREE from 'three'
import { MUSIC_TRACKS, MUSIC_STEP, START_VISTA, propYaw, buildScenery, PLACEHOLDER_IDS, primitivesToKeep, swapPlaceholders, surfaceInfo, windAt, flagSway, crowdPlan, crowdHop, crowdHype, animateDecor, speedStreakK, streakHalfWidth, CROWD, makeRider, poseRider, fitHeroBox, buildCrystals, animateCrystals, CRYSTAL_TIERS, streakInk } from '../src/games/SSX/art.js'
import { plant, pull } from './lib/mutateguard.mjs'

let pass = 0, fail = 0
const ok = (name, cond) => { if (cond) { pass++; console.log(`PASS ${name}`) } else { fail++; console.log(`FAIL ${name}`) } }

// #808 mutant: side-blind 'across' yaw (the old `-p.th`) — one stand in every
// pair turns its back, and the facing gate below MUST catch it.
const ART_SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'SSX', 'art.js')
const SRC_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'src')
const YAW_GOOD = 'p.th + Math.sign(e.x) * Math.PI / 2'
const YAW_BAD = 'p.th - Math.sign(e.x) * Math.PI / 2'
if (process.argv.includes('--mutate')) {
    let src = readFileSync(ART_SRC, 'utf8')
    if (!src.includes(YAW_GOOD)) { console.error('MUTATE: facing law not found — stale code.'); process.exit(2) }
    plant(ART_SRC, src.replace(YAW_GOOD, YAW_BAD))
    let done = false
    try {
        const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { encoding: 'utf8' })
        done = child.status !== 0
        console.log(done ? 'ok  mutant detected: child run failed as demanded' : 'FAIL mutant escaped: child run still green')
    } finally {
        pull(ART_SRC)
    }
    process.exit(done ? 0 : 1)
}

const run = (g, ticks, inp = {}) => { for (let i = 0; i < ticks; i++) step(g, inp) }
const autopilot = (g, maxT = 400000) => {
    let t = 0
    while (!g.end && t < maxT) { step(g, g.phase === 'run' ? decide(g, g.riders[0]) : {}); t++ }
    return g
}
const hasEv = (g, type, pred = () => true) => g.events.some((e) => e.type === type && pred(e))
const clear = (g) => g.events.splice(0)

// ---- 1. boots ---------------------------------------------------------------
{
    const g = makeGame('race')
    ok('boots: race game exists with 6 riders', g.riders.length === 6)
    ok('boots: starts on countdown', g.phase === 'count' && g.count === 180)
    run(g, 181)
    ok('boots: countdown releases to run', g.phase === 'run')
    const s = makeGame('showoff')
    ok('boots: showoff timer', Math.round(s.showoffLeft) === CFG.showoffTime)
    ok('boots: six courses exist (#889)', COURSE_COUNT === 6)
    ok('#889 the race is still three heats', HEATS === 3)
    ok('#889 seed 0 keeps the classic triple', JSON.stringify(tournament(0)) === '[0,1,2]')
    ok('#889 odd seeds rotate to the backcountry', JSON.stringify(tournament(1)) === '[3,4,5]' && JSON.stringify(tournament(7)) === '[3,4,5]')
    ok('#889 every seed rides three distinct mountains', [0, 1, 2, 3].every((s) => new Set(tournament(s)).size === 3))
    // #911: the HUD ribbon names the tour — the same law the triple rotates on
    ok('#911 ribbon names the classic side on even seeds', rotationName(0) === 'CLASSIC SIDE' && rotationName(4) === 'CLASSIC SIDE')
    ok('#911 ribbon names the backcountry on odd seeds', rotationName(1) === 'BACKCOUNTRY' && rotationName(9) === 'BACKCOUNTRY')
    ok('#911 rotation name and the triple agree for every seed',
        [0, 1, 2, 3, 4, 5, 6, 7].every((s) => (tournament(s)[0] < 3) === (rotationName(s) === 'CLASSIC SIDE')))
}

// ---- #911 express chute envelope ---------------------------------------------
{
    let n = 0
    for (let c = 0; c < COURSE_COUNT; c++) {
        const co = buildCourse(c)
        for (const ch of co.chutes) {
            const sMid = ((ch.i0 + ch.i1) / 2) * DS
            ok(`${co.name} chute ${n}: envelope peaks at the lane centre`, chuteAt(co, sMid, ch.x) > 0.9)
            ok(`${co.name} chute ${n}: envelope dies outside the trough`,
                chuteAt(co, sMid, ch.x + ch.w + 0.3) === 0 && chuteAt(co, sMid, ch.x - ch.w - 0.3) === 0)
            ok(`${co.name} chute ${n}: envelope and ridden law agree`,
                [-1.6, -0.7, 0, 0.7, 1.6].every((dx) =>
                    [0.02, 0.25, 0.5, 0.75, 0.98].every((f) => {
                        const s = (ch.i0 + 0.5 + f * (ch.i1 - ch.i0 - 1)) * DS
                        return (expressAt(co, s, ch.x + dx) > 1) === (chuteAt(co, s, ch.x + dx) > 0)
                    })))
            n++
        }
    }
    ok('#911 every one of the six courses carries a chute', n >= 8)
}

// ---- 2. course integrity ----------------------------------------------------
for (let c = 0; c < COURSE_COUNT; c++) {
    const co = buildCourse(c)
    ok(`course ${co.name}: long enough`, co.N > 150)
    let mono = true
    for (let i = 1; i < co.N; i++) if (co.segs[i].y > co.segs[i - 1].y + 1e-9) mono = false
    ok(`course ${co.name}: whole mountain falls downhill`, mono)
    ok(`course ${co.name}: drop is real`, co.segs[0].y - co.segs[co.N - 1].y > 8)
    ok(`course ${co.name}: features on the map`, co.kickers.length >= 3 && (c === 2 ? co.pipes.length === 2 : co.obstacles.length >= 8))
    const inside = co.kickers.every((k) => k.i0 > 4 && k.i1 < co.N - 2) &&
        co.rails.every((r) => r.i0 > 4 && r.i1 < co.N - 2) &&
        co.obstacles.every((o) => o.i > 4 && o.i < co.N - 2)
    ok(`course ${co.name}: features within bounds`, inside)
    ok(`course ${co.name}: deterministic build`, JSON.stringify(buildCourse(c)) === JSON.stringify(co))
    // #889 — doubled length and a full set of route choices on every mountain
    ok(`course ${co.name}: #889 doubled length (${co.length} m)`, co.length >= 1200)
    ok(`course ${co.name}: #889 route choices present`,
        co.gaps.length >= 1 && co.chutes.length >= 1 && co.kickers.some((k) => k.gap))
    ok(`course ${co.name}: #889 gaps are clean ground`, co.gaps.every((gp) =>
        gp.i0 > 12 && gp.i1 < co.N - 6 &&
        co.chutes.every((ch) => ch.i1 * DS <= gp.s0 - 8 || ch.i0 * DS >= gp.s1 + 8) &&
        co.rails.every((rl) => rl.i1 * DS <= gp.s0 - 8 || rl.i0 * DS >= gp.s1 + 8) &&
        co.kickers.every((k) => k.gap || k.i1 * DS <= gp.s0 - 40 || k.i0 * DS >= gp.s1 + 8) &&
        co.obstacles.every((ob) => (ob.i * DS < gp.s0 - 2 || ob.i * DS > gp.s1 + 2) || Math.abs(ob.x) >= GAP_X)))
}
{ // #889: the high line exists across the mountain range
    let highN = 0
    for (let c = 0; c < COURSE_COUNT; c++) highN += buildCourse(c).rails.filter((r) => r.high).length
    ok('#889 the high line exists on every rail course (BIG AIR BASIN is pipes-only by character)', highN === COURSE_COUNT - 1)
}
{ // #889 regression: the ONLINE tournament spans HEATS, not the course catalog —
    // the cabinet scores heat idx 0..HEATS-1, so the standings reducer must say
    // done there (with 6 courses in the catalog, COURSE_COUNT meant never).
    const seats = [0, 1]
    const fin = { 0: [40, 41, 42], 1: [43, 44, 45] }
    const st = computeStandings(seats, fin, HEATS)
    ok('#889 online standings close after HEATS heats', st.done && st.podium[0] === 0)
    ok('#889 a 6-slot heats table is NOT done at HEATS=3 (the bug shape)', computeStandings(seats, { 0: [1, 1, 1, 1, null, null], 1: [2, 2, 2, 2, null, null] }, 6).done === false)
}

// ---- 3. rule pins -----------------------------------------------------------
{ // gravity feeds the hill, carving takes it back
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]
    p.x = 0; p.v = 10
    const v0 = p.v
    run(g, 60)
    ok('gravity accelerates downhill', p.v > v0 + 1)
    const g2 = makeGame('race'); run(g2, 181); clear(g2)
    const q = g2.riders[0]; q.x = 0; q.v = 20
    const before = q.v
    run(g2, 60, { steer: 1 })
    ok('hard carving bleeds speed', q.v < before + 4.5)
}
{ // powder: off-piste sucks the speed out toward 14 m/s
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]; p.x = 1.25; p.v = 24
    run(g, 60)
    ok('powder drag caps off-piste speed', p.v < 20)
}
{ // wall: hard edge of the valley crashes you
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]; p.x = WALL_X - 0.03; p.v = 18
    run(g, 8, { steer: 1 })
    ok('the rock wall bails you', p.tumble > 0 && hasEv(g, 'crash'))
}
{ // #731 rock tops are bounce pads: down from above = points, not punishment
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]
    const ob = g.course.obstacles.find((o) => o.kind === 'rock')
    const os = ob.i * DS
    p.air = true; p.s = os; p.x = ob.x; p.v = 20; p.vy = -1
    p.y = terrainY(g.course, os, ob.x) + 1.1 - 0.05
    const s0 = p.score
    let t = 0
    while (!hasEv(g, 'rockbounce') && t < 10) { step(g, {}); t++ }
    ok('#731 landing on a rock from above bounces', hasEv(g, 'rockbounce') && p.air && p.vy > 0)
    ok('#731 the bounce pays points', p.score - s0 === CFG.rockPts)
    ok('#731 a bounce is not a bail', p.tumble === 0)
}
{ // #731 second contact with the same rock crashes; trees never bounce
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]
    const ob = g.course.obstacles.find((o) => o.kind === 'rock')
    p.air = true; p.s = ob.i * DS; p.x = ob.x; p.v = 20; p.vy = -1
    p.bounceOb = ob.i
    p.y = terrainY(g.course, ob.i * DS, ob.x) + 1.1 - 0.05
    step(g, {})
    ok('#731 re-landing on a bounced rock is a crash', p.tumble > 0 && hasEv(g, 'crash', (e) => e.what === 'rock'))
    const g2 = makeGame('race'); run(g2, 181); clear(g2)
    const q = g2.riders[0]
    const tr = g2.course.obstacles.find((o) => o.kind === 'tree')
    q.air = true; q.s = tr.i * DS; q.x = tr.x; q.v = 6; q.vy = -1
    q.y = terrainY(g2.course, tr.i * DS, tr.x) + 1.2
    let t = 0
    while (!hasEv(g2, 'crash') && t < 300) { step(g2, {}); t++ }
    ok('#731 trees still swallow you whole', hasEv(g2, 'crash', (e) => e.what === 'tree') && !hasEv(g2, 'rockbounce'))
}
{ // #731 head-on at ground level still bails
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]
    const ob = g.course.obstacles.find((o) => o.kind === 'rock')
    p.s = ob.i * DS - 2; p.x = ob.x; p.v = 18; p.air = false
    let t = 0
    while (!hasEv(g, 'crash') && t < 60) { step(g, {}); t++ }
    ok('#731 riding into a rock face still bails', p.tumble > 0 && hasEv(g, 'crash', (e) => e.what === 'rock'))
}
{ // #731 scenery plan: four tree species, per-instance tint/scale, ids on the shelf
    const shelfIds = new Set(JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../public/models/shelf.json'))).entries.map((e) => e.id))
    let speciesOk = true, tintOk = true, varietyOk = true, shelfOk = true
    for (let c = 0; c < COURSE_COUNT; c++) {
        const plan = sceneryPlan(buildCourse(c))
        const trees = plan.filter((e) => e.id.startsWith('tree'))
        const species = new Set(trees.map((e) => e.id))
        if (species.size < 4) speciesOk = false
        if (!trees.every((e) => e.tint != null && e.tint > 0.7 && e.tint < 1.3)) tintOk = false
        if (new Set(trees.map((e) => e.scale.toFixed(3))).size < 8 || new Set(trees.map((e) => e.rot.toFixed(3))).size < 8) varietyOk = false
        if (!plan.every((e) => SHELF_PROPS.includes(e.id) && shelfIds.has(e.id))) shelfOk = false
    }
    ok('#731 every course carries all four tree species', speciesOk)
    ok('#731 every tree instance carries an in-range tint', tintOk)
    ok('#731 scale and rotation vary across trees', varietyOk)
    ok('#731 every plan id is a real shelf prop', shelfOk)
}
{ // #808 facing law (extended #844): every side-aware prop — 'across' stands
    // AND 'along' fence panels — shows its face to the racing line from
    // whichever side it sits on; the front (local +z rotated by the yaw
    // art.js applies) must look at the nearest centreline point. The old
    // 'along' yaw (-p.th - π/2) baked in a side: right-hand fences faced
    // outbound and every fence skewed by 2θ on curves.
    let facingOk = true, facingN = 0
    for (let c = 0; c < COURSE_COUNT; c++) {
        const co = buildCourse(c)
        for (const e of sceneryPlan(co)) {
            if (e.orient !== 'across' && e.orient !== 'along') continue
            facingN++
            const p = slopePos(co, e.s, e.x)
            const yaw = propYaw(e, p)
            const fx = Math.sin(yaw), fz = Math.cos(yaw)
            let bx = 0, bz = 0, bd = Infinity
            for (let s = 0; s <= (co.N - 1) * DS; s += DS / 4) {
                const q = slopePos(co, s, 0)
                const dd = (q.x - p.x) ** 2 + (q.z - p.z) ** 2
                if (dd < bd) { bd = dd; bx = q.x; bz = q.z }
            }
            const dx = bx - p.x, dz = bz - p.z
            if ((fx * dx + fz * dz) / (Math.hypot(dx, dz) || 1) < 0.3) facingOk = false
        }
    }
    ok(`#808 ${facingN} across/along props audited (≥ 20)`, facingN >= 20)
    ok('#808 every facing prop looks at the racing line', facingOk)
}
{ // #844: 'along' fence panels lie lengthwise along the piste (long axis is
    // the model's local x) — not broadside across the fall line
    let axisOk = true, axisN = 0
    for (let c = 0; c < COURSE_COUNT; c++) {
        const co = buildCourse(c)
        for (const e of sceneryPlan(co)) {
            if (e.orient !== 'along') continue
            axisN++
            const p = slopePos(co, e.s, e.x)
            const yaw = propYaw(e, p)
            const ax = Math.cos(yaw), az = -Math.sin(yaw)
            const { seg } = { seg: co.segs[Math.min(co.N - 1, Math.round(e.s / DS))] }
            const d = Math.abs(ax * Math.sin(seg.th) + az * Math.cos(seg.th))
            if (d < 0.9) axisOk = false
        }
    }
    ok(`#844 ${axisN} fence panels audited (≥ 20)`, axisN >= 20)
    ok('#844 fence panels run along the piste, not broadside', axisOk)
}
{ // #844 exposed rock faces: authored outcrops per course, and the plan lays
    // a run of angular/snow-topped rock on the authored side, clear of the
    // fence line and of the gully walls; the piste itself stays snow
    let spanN = 0, clusterOk = true, cleanOk = true, inSpanOk = true, idsOk = true
    const ROCK_IDS = new Set(['rock', 'rock_angular', 'rock_snow', 'boulder', 'boulder_snow'])
    for (let c = 0; c < COURSE_COUNT; c++) {
        const co = buildCourse(c)
        spanN += co.outcrops.length
        if (co.outcrops.length < 1) clusterOk = false
        for (const oc of co.outcrops) {
            for (const gl of co.gullies) {
                if (oc.s0 < gl.s1 + 40 && oc.s1 > gl.s0 - 40) cleanOk = false
            }
            const props = sceneryPlan(co).filter((e) => ROCK_IDS.has(e.id)
                && e.s >= oc.s0 - 1 && e.s <= oc.s1 + 1 && Math.sign(e.x) === oc.side && Math.abs(e.x) > WALL_X + 0.6)
            if (props.length < 6) clusterOk = false
        }
        if (!sceneryPlan(co).every((e) => SHELF_PROPS.includes(e.id))) idsOk = false
        for (let s = 60; s < co.N * DS - 40; s += DS) {
            for (const x of [-1.4, -0.7, 0, 0.7, 1.4]) {
                if (surfaceInfo(co, s, x).rockT > 0.05) inSpanOk = false
            }
        }
    }
    ok('#844 every course has ≥1 authored outcrop span, ≥5 total', clusterOk && spanN >= 5)
    ok('#844 outcrops cluster ≥6 rock props on their side', clusterOk)
    ok('#844 outcrops avoid the gully walls', cleanOk)
    ok('#844 outcrop ids are real shelf props', idsOk)
    ok('#844 outcrops never touch the piste (|x|<1.5 stays snow)', inSpanOk)
}
{ // #975 the day glade is plan data, the primitives mirror the plan 1:1, and
    // the shelf swap degrades per model: a placeholder survives exactly when
    // its own GLB failed to load. Nothing with legs (or a trunk) stands in a
    // crevasse — painted == ridden from the very first frame.
    const day = [], night = []
    for (let c = 0; c < COURSE_COUNT; c++) {
        const co = buildCourse(c)
        ;(co.theme === 'day' ? day : night).push(co)
    }
    ok('#975 the glade is day-only', day.length >= 2 && night.every((co) => gladeDefs(co).length === 0))
    ok('#975 the day glade carries ≥14 big trees per course', day.every((co) => gladeDefs(co).length >= 14))
    ok('#975 glade defs are deterministic', JSON.stringify(gladeDefs(day[0])) === JSON.stringify(gladeDefs(day[0])))
    ok('#975 every glade tree is in the scenery plan (survives attachShelf)', day.every((co) => {
        const plan = sceneryPlan(co)
        return gladeDefs(co).every((d) => plan.some((e) => Math.abs(e.s - d.s) < 1 && Math.abs(e.x - d.x) < 0.01 && e.id.startsWith('tree') && e.scale >= 1.5))
    }))
    let gapClean = true
    for (let c = 0; c < COURSE_COUNT; c++) {
        const co = buildCourse(c)
        for (const e of sceneryPlan(co)) {
            if (PLACEHOLDER_IDS.includes(e.id) && gapAt(co, e.s) !== null && Math.abs(e.x) < GAP_X) gapClean = false
        }
        const ph = buildScenery(co).children.filter((o) => o.userData.ph != null).length
        const exp = sceneryPlan(co).reduce((n, e) => n + (PLACEHOLDER_IDS.includes(e.id) ? (e.id.startsWith('tree') ? 2 : 1) : 0), 0)
        if (ph !== exp) gapClean = false
    }
    ok('#975 placeholder count mirrors the plan on every course', gapClean)
    {
        const co = buildCourse(0)
        const plan = sceneryPlan(co)
        let posOk = true
        for (const ch of buildScenery(co).children) {
            const k = ch.userData.ph
            if (k == null) continue
            const e = plan[k]
            const p = slopePos(co, e.s, e.x)
            if (Math.hypot(ch.position.x - p.x, ch.position.z - p.z) > 0.01) posOk = false
            if (Math.abs(ch.scale.x - e.scale) > 1e-9) posOk = false
        }
        ok('#975 every primitive sits on its plan slot (id/pos/scale parity)', posOk)
    }
    ok('#975 no placeholder stands in a crevasse', (() => {
        for (let c = 0; c < COURSE_COUNT; c++) {
            const co = buildCourse(c)
            const plan = sceneryPlan(co)
            for (const ch of buildScenery(co).children) {
                const k = ch.userData.ph
                if (k == null) continue
                const e = plan[k]
                if (gapAt(co, e.s) !== null && Math.abs(e.x) < GAP_X) return false
            }
        }
        return true
    })())
    {
        const co = buildCourse(0)
        const plan = sceneryPlan(co)
        const loaded = {}
        for (const id of new Set(plan.map((e) => e.id))) loaded[id] = {}
        ok('#975 full shelf keeps zero primitives', primitivesToKeep(plan, loaded).size === 0)
        const half = { ...loaded }
        let pineN = 0
        plan.forEach((e, k) => { if (e.id === 'tree_pine') pineN++ })
        half.tree_pine = null
        const keep = primitivesToKeep(plan, half)
        ok('#975 a failed model keeps exactly its own primitives', keep.size === pineN
            && [...keep].every((k) => plan[k].id === 'tree_pine'))
        half.tree_pine = {}
        { // #975: the removal walk reaches NESTED primitives — the scenery
            // group lives a level below world; a children-only scan left all
            // 360 placeholders double-drawing in the browser.
            const THREE = await import('three')
            const world2 = new THREE.Group()
            world2.add(buildScenery(co))
            const expN = plan.reduce((n, e) => n + (PLACEHOLDER_IDS.includes(e.id) ? (e.id.startsWith('tree') ? 2 : 1) : 0), 0)
            const removed = swapPlaceholders(world2, plan, loaded)
            let left = 0
            world2.traverse((o) => { if (o.userData.ph != null) left++ })
            ok('#975 swap removes nested placeholders (360 -> 0)', removed === expN && left === 0)
            const world3 = new THREE.Group()
            world3.add(buildScenery(co))
            const halfModels = { ...loaded }
            halfModels.tree_pine = null
            swapPlaceholders(world3, plan, halfModels)
            let leftPine = 0
            world3.traverse((o) => { if (o.userData.ph != null) leftPine++ })
            ok('#975 failed-model primitives survive the nested swap', leftPine === 2 * pineN)
        }
        const noFlag = { ...loaded }
        noFlag.flag = null
        ok('#975 non-placeholder ids never enter the keep set', primitivesToKeep(plan, noFlag).size === 0)
    }
}
{ // clean landing banks the trick; a half-finished flip eats it
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]
    p.air = true; p.y = terrainY(g.course, p.s, p.x) + 6; p.vy = 2; p.spin = 540; p.grab = 1
    let t = 0; while (p.air && t < 300) { step(g, {}); t++ }
    ok('spin+grab banks on landing', hasEv(g, 'land', (e) => /540/.test(e.name || '')) && p.score > 0)
    const g2 = makeGame('race'); run(g2, 181); clear(g2)
    const q = g2.riders[0]
    q.air = true; q.y = terrainY(g2.course, q.s, q.x) + 6; q.vy = 2; q.flip = 200
    t = 0; while (q.air && t < 300) { step(g2, {}); t++ }
    ok('a half-done flip is a bail', q.tumble > 0 && hasEv(g2, 'crash'))
}
{ // #9829 item 1: the touch chip's GRAB tap is a LATCH, not a press — a
    // one-tick pulse banks at landing even when the held key never appears
    // (the frame-gap-starved tap the round-8 leg saw pay a bare AIR), a
    // second pulse lets go mid-air, and the held path (#844) is untouched.
    const launch = () => {
        const g = makeGame('race'); run(g, 181); clear(g)
        g.course.obstacles.length = 0
        const p = g.riders[0]
        p.x = 0; p.v = 24
        p.air = true; p.airT = 0.2; p.spin = 0; p.flip = 0; p.grab = 0; p.over = false
        p.y = terrainY(g.course, p.s, p.x) + 6; p.vy = 2
        return { g, p }
    }
    { // the starved tap: one pulse tick, inp.grab never true — it still banks
        const { g, p } = launch()
        step(g, { grabTap: true })
        ok('#9829 a one-tick grab pulse latches with no held key', p.grab === 1)
        let t = 0; while (p.air && t < 300) { step(g, {}); t++ }
        ok('#9829 the pulsed grab banks at landing (not a bare AIR)',
            /INDY|MUTE|METHOD|SALISBURY|NOSEGRAB|TAILGRAB/.test(p.lastTrick || '') && p.score > 0,
            `${p.lastTrick} ${p.score}`)
    }
    { // a second pulse lets go mid-air — the ledger keeps the air, loses the grab
        const { g, p } = launch()
        step(g, { grabTap: true })
        step(g, { grabTap: true })
        ok('#9829 a second pulse releases the latch mid-air', p.grab === 0)
    }
    { // the held path (#844) is untouched: a held key latches and outlives release
        const { g, p } = launch()
        step(g, { grab: true })
        ok('#844 the held grab still latches on the first tick', p.grab === 1)
        step(g, {})
        ok('#844 the latch outlives the key release', p.grab === 1)
    }
}
{ // #791 doubles: big normal air opens the ledger to a second flip; short air stays single
    const launch = (who, airT, dy, vy, dir, held) => {
        const g = makeGame('race'); run(g, 181); clear(g)
        g.course.obstacles.length = 0
        const p = g.riders[who]
        p.x = 0; p.v = 24
        p.air = true; p.airT = airT; p.spin = 0; p.flip = 0; p.grab = 0; p.over = false
        p.y = terrainY(g.course, p.s, p.x) + dy; p.vy = vy
        let t = 0; let maxF = 0
        const evs = []
        while (!evs.some((e) => (e.type === 'land' || e.type === 'crash') && e.who === who) && t < 400) {
            maxF = Math.max(maxF, Math.abs(p.flip))
            step(g, held ? { flip: dir } : {})
            evs.push(...g.events.splice(0))
            t++
        }
        return { e: evs.find((x) => x.who === who && (x.type === 'land' || x.type === 'crash')), maxF, p }
    }
    const d = launch(0, 0, 60, 2, 1, true)
    ok('#791 a held flip through big normal air banks a DOUBLE BACKFLIP without OVER',
        !!d.e && d.e.type === 'land' && /DOUBLE BACKFLIP/.test(d.e.name) && !d.e.over)
    ok('#791 the double is capped where a clean landing still fits (720+~20)',
        d.maxF >= 740 && d.maxF < 750)
    ok('#791 a double pays both rotations (≥ 700 flip points)', !!d.e && d.e.pts >= 700)
    const s = launch(0, 0, 2, 2, 1, true)
    ok('#791 short air stays single: the second flip only opens past a second of hang',
        !!s.e && s.e.type === 'land' && !/DOUBLE/.test(s.e.name) && s.maxF <= 328)
    const f = launch(0, 0, 60, 2, 2, true)
    ok('#791 the ledger names the direction: held front flip banks DOUBLE FRONTFLIP',
        !!f.e && f.e.type === 'land' && /DOUBLE FRONTFLIP/.test(f.e.name))
    ok('#791 a half-finished double (560°+) is still a bail', (() => {
        const g = makeGame('race'); run(g, 181); clear(g)
        g.course.obstacles.length = 0
        const p = g.riders[0]
        p.x = 0; p.v = 24
        p.air = true; p.airT = 1.2; p.spin = 0; p.grab = 0; p.over = false; p.flip = 560
        p.y = terrainY(g.course, p.s, p.x) + 3; p.vy = -4
        let t = 0; while (!hasEv(g, 'crash') && t < 300) { step(g, {}); t++ }
        return p.tumble > 0 && hasEv(g, 'crash')
    })())
    {
        const airRide = (rid, flip, extra) => {
            const g = makeGame('race'); run(g, 181); clear(g)
            const r = g.riders[rid]
            Object.assign(r, { air: true, airT: 0.2, spin: 0, grab: 0, over: false, v: 24, x: 0, flip, ...extra })
            r.y = terrainY(g.course, r.s, r.x) + 30; r.vy = 2
            return decide(g, r).flip
        }
        ok('#791 seat 1 opens the second flip when the hang pays, and releases inside the clean window',
            airRide(1, 0) === true && airRide(1, 500) === true && airRide(1, 660) === true && airRide(1, 668) === false)
        ok('#791 seat 2 (skill 0.78) never reaches for the double — it releases at the single',
            airRide(2, 0) === true && airRide(2, 324) === false && airRide(2, 500) === false)
        ok('#791 the double is seat-1 only — seat 3 (skill 0.72) never reaches past its single',
            airRide(3, 324) === false)
    }
}
{ // chains multiply; bails reset to x1
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]
    const bankOnce = () => {
        p.air = true; p.y = terrainY(g.course, p.s, p.x) + 5; p.vy = 1; p.spin = 360; p.flip = 0; p.grab = 0
        let t = 0; while (p.air && t < 300) { step(g, {}); t++ }
    }
    bankOnce(); clear(g)
    bankOnce()
    const e = g.events.find((ev) => ev.type === 'land')
    ok('second clean trick pays x2', e && e.mult === 2)
    p.tumble = 1; p.chain = 0
}
{ // OVER: full meter at takeoff doubles the ledger
    const base = (() => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.meter = 50
        p.air = true; p.y = terrainY(g.course, p.s, p.x) + 5; p.vy = 1; p.spin = 360
        let t = 0; while (p.air && t < 300) { step(g, {}); t++ }
        return g.events.find((e) => e.type === 'land').pts
    })()
    const over = (() => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.meter = 100
        p.air = true; p.y = terrainY(g.course, p.s, p.x) + 5; p.vy = 1; p.spin = 360; p.over = true
        let t = 0; while (p.air && t < 300) { step(g, {}); t++ }
        const e = g.events.find((ev) => ev.type === 'land')
        ok('OVER is announced in the name', /OVER/.test(e.name))
        return e.pts
    })()
    ok('OVER doubles the pay', over === base * 2)
}
{ // #10190: the throw SPENDS the bank — a full meter arms OVER once, then empties,
    // so the apex of the trick economy is a rhythm, not a refund loop. Proven
    // through the real ollie path (compress, release), not a set flag.
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]
    p.meter = 100; p.x = 0; p.v = 24
    for (let i = 0; i < 20; i++) step(g, { jump: true })   // compress
    step(g, {})                                             // release — the snap-off
    ok('ollie arms OVER on a full meter', p.over === true)
    ok('the throw spends the bank', p.meter === 0)
    p.spin = 200   // give the landing a 180 to pay for
    let t = 0; while (p.air && t < 300) { step(g, {}); t++ }
    const e = g.events.find((ev) => ev.type === 'land')
    ok('the spent OVER still pays the double', !!e && /OVER/.test(e.name) && e.pts > 0)
    // the rhythm closes: the landing's PAY refills part of the bank (boostGain
    // per point) — never the whole thing off one 180, so the next takeoff is
    // not armed until tricks have re-filled it
    ok('the landing pays the bank back, not refunds the throw', p.meter > 0 && p.meter < 100)
    p.v = 24
    for (let i = 0; i < 20; i++) step(g, { jump: true })
    step(g, {})
    ok('a second takeoff without a full bank is not OVER', p.over === false)
}
{ // boost: spends meter, lifts the ceiling to 38 (pace 1)
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]; p.meter = 60; p.x = 0; p.v = 28
    run(g, 120, { boost: true })
    ok('boost drains the meter', p.meter < 60 - 20)
    ok('boost raises the ceiling', p.v > CFG.top + 2 && p.v <= CFG.boostTop + 0.01)
}
{ // crash penalty: speed, meter and chain all dump
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]; p.v = 26; p.meter = 80; p.chain = 2
    p.x = WALL_X - 0.03
    run(g, 8, { steer: 1 })
    ok('crash dumps speed', p.v < 20)
    ok('crash dumps half the meter', Math.abs(p.meter - 40) < 1)
    ok('crash resets the chain', p.chain === 0)
}
{ // rails: grind pays trickle points and ignores spins
    const g = makeGame('race', 0)
    g.phase = 'run'; g.count = 0
    const p = g.riders[0]
    const rl = g.course.rails[0]
    p.s = rl.i0 * DS + 2; p.x = rl.x; p.v = 20
    clear(g)
    run(g, 45, { steer: 1 })
    ok('grind trickles points', hasEv(g, 'grind', (e) => e.pts > 0) || p.score > 0)
    ok('grind pins the line', p.grind !== null && Math.abs(p.x - rl.x) < 0.05)
}
{ // finish: places count and standings book correctly
    const g = makeGame('race'); run(g, 181); clear(g)
    const finishS = g.course.finish * DS
    g.riders[1].s = finishS + 1
    step(g, {})
    ok('CPU crossing first books 10 pts', g.standings[1] === PLACE_PTS[0])
    p: {
        const p = g.riders[0]; p.s = finishS + 1
        step(g, {})
        ok('player crossing second books 7 pts', g.standings[0] === PLACE_PTS[1] && p.place === 2)
        ok('heat ends when the player finishes', g.phase === 'heatEnd')
        // #7588: the player's place is banked per heat at the line, not read
        // back from the single-entry heatResults log at tourney end.
        ok('#7588 heatPlaces banks this heat the moment the line is crossed', g.heatPlaces[0] === 2)
    }
}
{ // heat progression: a win walks three heats off the seed rotation (#889)
    const g = autopilot(makeGame('race'))
    ok('race wins end after three heats', g.end === 'win' && g.heat === HEATS - 1 && g.place === 1)
    ok('winner books every heat', g.standings[0] === PLACE_PTS[0] * HEATS)
    // #7588: every heat's player place is banked, so the final table's
    // "each heat" row can list all three instead of one mislabeled entry.
    ok('#7588 heatPlaces lists one place per heat, last matches lastHeatPlace',
        g.heatPlaces.length === HEATS && g.heatPlaces.every((pl) => pl >= 1 && pl <= 6) && g.heatPlaces[HEATS - 1] === g.lastHeatPlace)
}
{ // #7764: the field is real — DNF riders classify by progress and bank
    const g = autopilot(makeGame('race'))
    ok('#7764 every rider holds points after the tournament', g.standings.every((v) => v > 0))
    ok('#7764 the standings pay the full table every heat',
        g.standings.reduce((a, b) => a + b, 0) === PLACE_PTS.reduce((a, b) => a + b, 0) * HEATS)
    ok('#7764 the champion still beats the classified field', g.standings[0] === PLACE_PTS[0] * HEATS)
}
{ // #11423 (scout r30): the World Circuit cuts — a top-three miss ends the run.
    // FLOW: a dragged rider crosses last in the preliminary; the circuit ends
    // after that heat instead of quietly riding heats 2-3 (the original sends
    // the rider home — Wikipedia citing the PS2 manual: top-three to advance).
    const g = makeGame('race')
    g.phase = 'run'; g.count = 0
    const t0 = g.tick
    while (g.phase === 'run' && g.tick - t0 < 80000) { g.riders[0].v = Math.min(g.riders[0].v, 2.5); step(g, {}) }
    ok('#11423 a dragged rider still crosses the line', g.phase === 'heatEnd', `phase=${g.phase}`)
    ok('#11423 the preliminary signed the cut at the line', g.cut != null && g.cut.heat === 0 && g.cut.place > 3, JSON.stringify(g.cut))
    // #11673 (scout r33): the cut heat rode a book of its own — the drag line
    // still landed tricks and took bails. The cut path ends the circuit with
    // no loadHeat rebuild and no endHeatEnd, so the bank must ride the cut
    // branch or the summary prints the pre-heat totals under a trick heat.
    g.riders[0].tricksLanded = 5
    g.riders[0].crashes = 2
    run(g, 400)
    ok('#11673 the cut heat books bank into the tournament totals', g.totTricks === 5 && g.totCrashes === 2, `totTricks=${g.totTricks} totCrashes=${g.totCrashes}`)
    ok('#11423 the cut ends the tournament after the heat that cut it', g.end === 'cut' && g.heat === 0, `end=${g.end} heat=${g.heat}`)
    ok('#11423 the sheet names the heat and the law', /PRELIMINARY/.test(g.why) && /top three/.test(g.why), g.why)
    ok('#11423 only the ridden heat books a place', g.heatPlaces.length === 1 && g.heatPlaces[0] === g.cut.place)
    ok('#11423 the cut event rides the ledger', hasEv(g, 'cut', (e) => e.heat === 0 && e.place === g.cut.place))
}
{ // #11423: the cut law's edges — top-three goes through, the final never cuts
    const g = makeGame('race')
    g.phase = 'heatEnd'; g.heat = 0; g.heatT = 400; g.heatPlaces = [3]
    step(g, {})
    ok('#11423 P3 goes through to the semi-final', g.end == null && g.heat === 1, `end=${g.end} heat=${g.heat}`)
    const s = makeGame('race')
    s.phase = 'heatEnd'; s.heat = 1; s.heatT = 400; s.cut = { heat: 1, place: 4 }
    step(s, {})
    ok('#11423 the semi-final cut names SEMI-FINAL', s.end === 'cut' && /SEMI-FINAL/.test(s.why), s.why)
    const f = makeGame('race')
    f.phase = 'heatEnd'; f.heat = HEATS - 1; f.heatT = 400; f.heatPlaces = [2, 2, 6]
    step(f, {})
    ok('#11423 the final heat never cuts — the tourney decides', f.end !== 'cut' && (f.end === 'win' || f.end === 'lose'), `end=${f.end}`)
}
{ // #10216: the field ARRIVES at the line — the front seats cross inside the
    // #7764 ride-out window instead of dissolving mid-mountain. The old pace
    // ladder capped every seat 12-24% under the player's top: 5 of 6 riders
    // DNF'd every heat, 257-629 m short at the player's crossing (round-14
    // scout, #10190). The #10216 ladder (same spread, ridden up toward the
    // player's pace) puts the front of the field in the window on both
    // rotations — the standings stop reading scenery and the rival contests
    // the line. Threshold: >= 2 CPU finishers per tournament; measured 5 on
    // seed 0 (was 0) and 2 on seed 1 (was 1); the champion laws are pinned
    // by the legs above, and reverting the PACE ladder turns this leg red.
    for (const seed of [0, 1]) {
        const g = autopilot(makeGame('race', seed))
        const cpuFins = g.events.filter((e) => e.type === 'finish' && e.who > 0).length
        ok(`#10216 seed ${seed}: the CPU field crosses the line — ${cpuFins} finishers in the ride-out window`, cpuFins >= 2)
    }
}
{ // #10232: the ride-out is physical — the field arrives INTO a pack, not
    // through ghosts. The old heatEnd stepped riders without contactPass, so
    // boards converging on the line slid through each other (0 contact events,
    // 10-15 overlapping pairs per tournament, seeds 0/1/5). The pass now runs
    // in the ride-out too; this leg counts its events on the blind-autopilot
    // line the #10216 leg already rides. Threshold: >= 3 across the tournament
    // (measured 6 on seed 0 post-fix) — reverting the heatEnd call turns it red.
    let rideContacts = 0
    for (const seed of [0, 1]) {
        const g = makeGame('race', seed)
        let t = 0
        while (!g.end && t < 400000) {
            const phase = g.phase
            const before = g.events.length
            step(g, phase === 'run' ? decide(g, g.riders[0]) : {})
            if (phase === 'heatEnd') rideContacts += g.events.slice(before).filter((e) => e.type === 'contact').length
            t++
        }
    }
    ok(`#10232 the ride-out shoves — ${rideContacts} contact events in the heatEnd window (seeds 0+1)`, rideContacts >= 3)
}
{ // #10689 scout round 23: the swing — the original's other half of the pack.
    // SSX (EA Canada, 2000) "allows and encourages slamming opponents out of
    // the race" (MobyGames), a well-timed swing knocking a rival off their
    // board (Edge; Eurogamer's "Road Rash-style jolts"). Our pack was
    // physical but passive — contactPass shoves, never strikes. These legs
    // pin the new law: a committed swing puts a rival inside the arm's reach
    // on their back through crash(); a whiff costs the same cooldown; the
    // reach is the arm's, not the board's; airborne/down riders cannot swing;
    // and the cold planner never swings — the CPU line, the attract demo and
    // every WATCH replay stay byte-identical (the #3901 manual law).
    const stage = (g) => {
        run(g, 200) // into the run, past the gun's stagger
        clear(g)
        const p = g.riders[0], r = g.riders[1]
        p.air = false; p.tumble = 0; p.punchT = 0; p.finished = false
        r.air = false; r.tumble = 0; r.hitT = 0; r.finished = false
        p.s = r.s - 0.6; p.x = r.x - 0.4
        return { p, r }
    }
    { // a clean swing lands, through the very crash a bail uses
        const g = makeGame('race')
        const { p, r } = stage(g)
        const crashesBefore = r.crashes
        step(g, { punchTap: 1 })
        ok('#10689 a clean swing puts a rival alongside on their back',
            r.tumble >= 69 && r.crashes === crashesBefore + 1 && hasEv(g, 'punch', (e) => e.who === 0 && e.at === 1))
        ok('#10689 the swing commits — the cooldown rides the attacker', p.punchT === CFG.punchCd)
    }
    { // the reach is the arm's, not the board's: inside pays, outside whiffs
        const g = makeGame('race')
        const { p, r } = stage(g)
        r.x = p.x + CFG.punchX + 0.3 // just past the lateral reach
        step(g, { punchTap: 1 })
        const whiff = r.tumble === 0
        p.punchT = 0
        r.x = p.x + CFG.punchX - 0.3 // just inside
        step(g, { punchTap: 1 })
        ok('#10689 the reach is the arm\'s — inside pays, outside whiffs', whiff && r.tumble >= 69)
    }
    { // a whiff commits: the cooldown eats the swing that follows a rival
        const g = makeGame('race')
        const { p, r } = stage(g)
        r.s = p.s + 40 // out of reach — a whiff
        step(g, { punchTap: 1 })
        const committed = p.punchT === CFG.punchCd && r.tumble === 0
        r.s = p.s + 0.6; r.x = p.x // walk a rival into the arm mid-commitment
        step(g, { punchTap: 1 })
        ok('#10689 a whiff commits — the cooldown eats the swing that follows', committed && r.tumble === 0)
    }
    { // airborne and down riders cannot swing
        const g = makeGame('race')
        const { p } = stage(g)
        p.air = true
        const air = punchPass(g, p, 1) === false
        p.air = false; p.tumble = 30
        const down = punchPass(g, p, 1) === false
        ok('#10689 airborne and down riders cannot swing', air && down)
    }
    { // the cold planner never swings — no punch event and no hot decide in
        // two whole blind tournaments: the field, the attract and the WATCH
        // lines stay byte-identical to the pre-swing build
        let punches = 0, hotDecide = 0
        for (const seed of [0, 1]) {
            const g = makeGame('race', seed)
            let t = 0
            while (!g.end && t < 400000) {
                const inp = g.phase === 'run' ? decide(g, g.riders[0]) : {}
                if (inp.punchTap) hotDecide++
                step(g, inp)
                punches += g.events.filter((e) => e.type === 'punch').length
                clear(g)
                t++
            }
        }
        ok(`#10689 the cold planner never swings — ${punches} punch events, ${hotDecide} hot decides in two blind tournaments`, punches === 0 && hotDecide === 0)
    }
}
{ // scout round 24 (#10774): seat 2 swings too — the couch keyboard's left
    // half gets the same verb the right half's KeyP carries. One hand per
    // swing: each seat's tap commits THAT seat's punchPass and nobody else's;
    // a rival in reach falls whichever seat threw it (Road-Rash law is two-
    // way), and solo has no inp2 channel at all.
    // Stage law: the CPUs park deep behind the start (clean snow), the actors
    // ride the grid band (-14..-10 — the ground a fresh run crosses without a
    // bail), and each leg places exactly the rivals its swing may find. The
    // grid's lateral band is fenced, so separation is longitudinal only.
    const stage2 = (g) => {
        run(g, 200) // into the run, past the gun's stagger
        clear(g)
        for (const x of g.riders) { x.air = false; x.tumble = 0; x.punchT = 0; x.hitT = 0; x.finished = false }
        g.riders.slice(2).forEach((x, i) => { x.s = -200 - i * 20; x.x = 0 })
        return g.riders
    }
    { // seat 2's clean swing lands, through the very crash a bail uses
        const g = makeGame('race', 0, 0, { twoP: true })
        const [p, q, r] = stage2(g)
        q.s = -14; q.x = 0 // seat 2 alongside a CPU
        r.s = -13.4; r.x = 0.4
        p.s = -11; p.x = 0 // seat 1 three metres back — its hand must stay cold
        const crashesBefore = r.crashes
        step(g, {}, { punchTap: 1 })
        ok('#10774 seat 2\'s clean swing puts a rival alongside on their back',
            r.tumble >= 69 && r.crashes === crashesBefore + 1 && hasEv(g, 'punch', (e) => e.who === 1 && e.at === 2))
        ok('#10774 seat 2\'s swing commits — the cooldown rides the attacker', q.punchT === CFG.punchCd && p.punchT === 0)
    }
    { // one hand per swing: each seat's tap commits THAT seat's cooldown
        const g = makeGame('race', 0, 0, { twoP: true })
        const [p, q] = stage2(g)
        p.s = -14; p.x = 0 // both seats swing at empty snow
        q.s = -11; q.x = 0
        step(g, { punchTap: 1 }, { punchTap: 1 })
        ok('#10774 each seat\'s tap commits its own swing — both cooldowns ride their own attacker, nobody falls',
            p.punchT === CFG.punchCd && q.punchT === CFG.punchCd && g.riders.every((x) => x.tumble === 0) && !hasEv(g, 'punch'))
        // and a seat-1 tap with a rival INSIDE seat 1's reach falls to seat 1's
        // hand, never booking a swing for seat 2
        const g2 = makeGame('race', 0, 0, { twoP: true })
        const [p2, q2] = stage2(g2)
        p2.s = -14; p2.x = 0
        q2.s = -13.4; q2.x = 0
        step(g2, { punchTap: 1 }, {})
        ok('#10774 seat 1 can knock seat 2 over — the jolt is two-way, the hands stay separate',
            q2.tumble >= 69 && hasEv(g2, 'punch', (e) => e.who === 0 && e.at === 1) && q2.punchT === 0)
    }
    { // solo has no inp2 channel: a stray tap-count there swings nobody
        const g = makeGame('race')
        const [p, q, r] = stage2(g)
        q.s = -13.4; q.x = 0
        r.s = -14; r.x = 0.4
        step(g, {}, { punchTap: 1 })
        ok('#10774 solo ignores the inp2 channel entirely',
            p.punchT === 0 && q.punchT === 0 && r.tumble === 0 && !hasEv(g, 'punch'))
    }
    { // the cold planner stays cold on BOTH seats: two blind 2P tournaments,
        // zero punch events — the CPU lines and the WATCH replays keep their law
        let punches = 0
        for (const seed of [0, 1]) {
            const g = makeGame('race', seed, 0, { twoP: true })
            let t = 0
            while (!g.end && t < 400000) {
                const riding = g.phase === 'run'
                step(g, riding ? decide(g, g.riders[0]) : {}, riding ? decide(g, g.riders[1]) : {})
                punches += g.events.filter((e) => e.type === 'punch').length
                clear(g)
                t++
            }
        }
        ok(`#10774 the cold planner never swings from either seat — ${punches} punch events in two blind 2P tournaments`, punches === 0)
    }
}
{ // #8002 unit: the rank chip never reads a place that does not exist
    const g = makeGame('race')
    ok('#8002 the gate keeps the design P1/6, never the unbooked P0/6', rankLabel(g) === 'P1/6')
    run(g, 181); clear(g)
    ok('#8002 the first run tick replaces it with the live place',
        g.riders[0].place >= 1 && rankLabel(g) === `P${g.riders[0].place}/6`)
    const s = makeGame('showoff')
    ok('#8002 showoff never shows a place', rankLabel(s) === 'SHOWOFF')
}
{ // #7764 unit: finishers keep their line books, DNFs take the next places by s
    const g = makeGame('race'); run(g, 181); clear(g)
    const finishS = g.course.finish * DS
    g.riders[1].s = finishS + 1; step(g, {})
    const p = g.riders[0]; p.s = finishS + 1; step(g, {})
    ok('#7764 the player finished second here', g.phase === 'heatEnd' && g.standings[0] === PLACE_PTS[1])
    g.phase = 'heatEnd'; g.heatT = 240
    g.riders[2].s = 900; g.riders[3].s = 800; g.riders[4].s = 700; g.riders[5].s = 600
    step(g, {})
    ok('#7764 DNFs classify by progress, after the finishers',
        g.standings[2] === PLACE_PTS[2] && g.standings[3] === PLACE_PTS[3] && g.standings[4] === PLACE_PTS[4] && g.standings[5] === PLACE_PTS[5]
        && g.riders[2].place === 3 && g.riders[5].place === 6)
    ok('#7764 finishers keep their line books', g.standings[1] === PLACE_PTS[0] && g.riders[1].place === 1)
}
{ // #8650 unit: the time book mirrors the place book — per heat, player-only
    const g = makeGame('race'); run(g, 181); clear(g)
    let finishS = g.course.finish * DS
    g.riders[0].s = finishS + 1; step(g, {})
    ok('#8650 the heat books its time at the line', g.phase === 'heatEnd' && g.heatTimes[0] === g.riders[0].finishT && g.heatTimes[0] > 0)
    ok('#8650 the field books no times', g.heatTimes.filter((t) => t != null).length === 1)
    g.phase = 'heatEnd'; g.heatT = 340; step(g, {})
    ok('#8650 the next heat opens with no time of its own', g.heat === 1 && g.heatTimes[1] === undefined)
    run(g, 181); clear(g)
    finishS = g.course.finish * DS
    g.riders[0].s = finishS + 1; step(g, {})
    ok('#8650 heat 2 books its own time', g.heatTimes[1] === g.riders[0].finishT && g.heatTimes[0] !== undefined)
    const jsx = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#8650 the interlude names the heat time', jsx.includes('heatEndUi.t / 60'))
    ok('#8650 the end sheet names the heat times', jsx.includes('HEAT TIMES'))
}
{ // #9829 bullet 3 unit: the interlude band never reads two times at once —
  // the ride-out timer (g.heatT, reset to 0 at heatEnd for the sim's own book)
  // is not a race clock; the band freezes on the booked finish time, and the
  // finished rider's frozen speed dims to the stale language instead of
  // reading as a live number that never was. Chrome-only: the sim never sees it.
    const jsx = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#9829 the interlude clock freezes on the booked finish time', jsx.includes("g.phase === 'heatEnd' ? fmtTime(g.riders[0].finishT / 60) : fmtTime(g.heatT / 60)"))
    ok('#9829 the finished speed dims to the stale language', (jsx.match(/g\.phase === 'heatEnd' \? '0\.35' : '1'/g) || []).length === 2)
}
{ // #9880 unit: the trick-meter plate splits status from teaching — the
  // caption's suffix ("FULL ARMS OVER") was standing teaching copy from tick 0
  // of every heat, even after the player had thrown their first OVER and the
  // blinking OVER!! plus the warmup instructor ("TAKEOFF FULL = OVER") had
  // already taught it. The suffix now retires on the experience: latched on
  // the sim's own r.over (takeoff with a full meter — it rides the whole air
  // time, so the 66ms HUD throttle cannot miss it), gated to the play screen
  // so the attract demo's fuel-fed rider cannot spend the lesson, session-
  // scoped like warmupDoneRef. The status word ("TRICK METER") never leaves:
  // it labels the bar, it does not teach. Chrome-only: the sim never sees it.
    const jsx = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#9880 the caption is two nodes — the status word unconditional, the teaching suffix its own fading span',
        jsx.includes('>TRICK METER<span ref={setHud(\'meterTeach\')} className="transition-opacity duration-700"> · FULL ARMS OVER</span></span>') &&
        !jsx.includes('text-cyan-100">TRICK METER · FULL ARMS OVER</span>'))
    ok('#9880 the lesson retires on the sim\'s own OVER — latched on p.over, gated to the play screen, session-scoped',
        /screenRef\.current === 'play' && !mt\.seen && p\.over/.test(jsx) &&
        /meterTeachRef = useRef\(\{ seen: false, fadeAt: 0 \}\)/.test(jsx))
    ok('#9880 the suffix fades, then the pill collapses to the status word (no dead space on the plate)',
        /h\.meterTeach\.style\.opacity = '0'/.test(jsx) &&
        /now - mt\.fadeAt > 800/.test(jsx) &&
        /h\.meterTeach\.style\.display = 'none'/.test(jsx))
}
{ // #12989 residual 2 unit: landscape WATCH must not stack the meter cluster
  // on the yielded HEAT band. While the prover rides at compact height the
  // band yields under the WATCHING badge, and that yielded row (score · mode
  // · rank/clock) landed exactly on the right column's cluster slot —
  // measured 844x390: meter [576,124 256x69] X rank/clock [573,127 60x21].
  // Normal landscape, portrait and desktop measure clean, so the collision is
  // watch-mode-only: in watch at compact height the cluster now takes the
  // left column as a bar-only readout (caption + OVER!! retire, the blink
  // stays on the bar's flash layer — residual 1's language), narrowed to
  // w-40 so the yielded band row's SCORE chip (measured left edge x211)
  // clears it. Chrome-only: the sim never sees it.
    const jsx = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#12989 residual 2: watch at compact height takes the left column, bar-only',
        jsx.includes('const barOnly = tinyPortrait || (compact && watching && !twoP)') &&
        jsx.includes(': compact && watching && !twoP') &&
        jsx.includes("top: 'calc(7.25rem + var(--sat, 0px))', left: 'calc(0.75rem + var(--sal, 0px))'") &&
        jsx.includes('{barOnly ? ('))
    ok('#12989 residual 2: the watch-left bar narrows to w-40 — the yielded band row measures x211',
        jsx.includes("const meterW = compact && watching && !twoP ? 'w-40' : 'w-64'") &&
        jsx.includes('className={`absolute ${meterW} ${meterAnchor.cls}`}'))
    ok('#12989 residual 2: the right-column compact anchor is untouched outside watch',
        jsx.includes("top: 'calc(7.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))'"))
}
{ // #13345: the stick arm bottom-anchors its trick meter on the published pad
  // band. The band top IS the ring's own top (VirtualControls' fixed-sibling
  // scan counts the stick), and the shared portrait top anchor parked the
  // meter 4px below that line — the ring painted over the meter's left half
  // at every portrait size, red on chrome + webkit at 390x844. The full/tilt
  // top anchor stays byte-for-byte (the full arm's tall band always lets the
  // watch-pill term win there). Behavior proof: padfitcheck's #13345 arm.
    const jsx = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#13345: the stick-arm meter bottom-anchors on --vcpad-h, 4px clear of the ring',
        /TOUCH && tallPhone\s*\n\s*\?\s*padTypeUI === 'stick'/.test(jsx) &&
        jsx.includes("bottom: 'calc(var(--vcpad-h, 15rem) + 0.25rem)'"))
    ok('#13345: the full/tilt portrait meter keeps the #7778 top anchor',
        jsx.includes("top: 'max(calc(34% + 6rem + 0.25rem + var(--sat, 0px)), calc(100% - var(--vcpad-h, 15rem) + 0.25rem))'"))
}
{ // #10430 unit: couch 2P gives seat 2 its own trick-meter plate — the right
  // half's strip already mirrored score/rank/speed from rider 1's book, but
  // the meter, the readout the whole OVER economy lives on, had no seat-2
  // node: the second driver could never see their own fill or the OVER!!
  // blink. The plate mirrors P1's markup with its own setHud keys, its own
  // 160ms blink clock, and its own teach latch (meterTeach2Ref) so each
  // seat's OVER retires only its own caption. Chrome-only: the sim never
  // sees it.
    const jsx = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#10430 seat 2 has its own plate node — data-hud="meter2", distinct keys, gated on twoP',
        jsx.includes('data-hud="meter2"') &&
        jsx.includes("setHud('meterFill2')") &&
        jsx.includes("setHud('meterFull2')") &&
        jsx.includes("setHud('meterTeach2')"))
    ok('#10430 the 2P sync writes seat 2\'s fill and blink from q.meter — same clocks as P1',
        /h\.meterFill2\.style\.width = `\$\{q\.meter\.toFixed\(0\)\}%`/.test(jsx) &&
        /h\.meterFull2\.style\.opacity = q\.meter >= 100 \? \(Math\.floor\(now \/ 160\) % 2 \? '1' : '0\.3'\) : '0'/.test(jsx))
    ok('#10430 seat 2\'s lesson retires on its own OVER — q.over latch, its own session-scoped ref',
        /meterTeach2Ref = useRef\(\{ seen: false, fadeAt: 0 \}\)/.test(jsx) &&
        /screenRef\.current === 'play' && !mt2\.seen && q\.over/.test(jsx) &&
        /h\.meterTeach2\.style\.display = 'none'/.test(jsx))
}
{ // #12989 residual 1 unit: ≤700px portrait retires the meter cluster's
  // caption + OVER!! rows — the FULL pad arm's band starts at 283px on a
  // 667px-tall viewport and the rows sank the bar onto the pad chip row.
  // The bar alone reads the meter there, blink moved onto its own flash
  // layer; tall portrait, landscape and the 2P plate keep the full plate.
  // Chrome-only: the sim never sees it.
    const jsx = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#12989 the tiny-portrait gate exists — portrait and max-height 700px, live listener',
        (jsx.match(/\(orientation: portrait\) and \(max-height: 700px\)/g) || []).length === 2 &&
        /const \[tinyPortrait, setTinyPortrait\] = useState/.test(jsx) &&
        /const on = \(e\) => setTinyPortrait\(e\.matches\)/.test(jsx))
    ok('#12989 the cluster is conditional — barOnly swaps in the bar-only readout, full plate stays in the else',
        /barOnly \? \([\s\S]*?setHud\('meterBar'\)/.test(jsx) &&
        jsx.includes("setHud('meterTeach')") &&
        jsx.includes("setHud('meterFull')") &&
        (jsx.match(/setHud\('meterBar'\)/g) || []).length === 1)
    ok('#12989 the bar keeps its full-meter blink — flash layer, same 160ms cadence as the plate',
        jsx.includes('bg-yellow-300/70') &&
        /h\.meterBar\.style\.opacity = p\.meter >= 100 \? \(Math\.floor\(now \/ 160\) % 2 \? '1' : '0\.3'\) : '0'/.test(jsx))
    ok('#12989 seat 2 is untouched — the 2P plate never mounts on touch, no tiny gate on it',
        !/meterBar2/.test(jsx) && jsx.includes('data-hud="meter2"'))
}
{ // #7764: a classified rider crossing during the pause does not double-book
    const g = makeGame('race'); run(g, 181); clear(g)
    const finishS = g.course.finish * DS
    const p = g.riders[0]; p.s = finishS + 1; step(g, {})
    g.phase = 'heatEnd'; g.heatT = 240
    step(g, {})
    const booked = g.standings[1]
    ok('#7764 MAC classified second at the line', booked === PLACE_PTS[1] && g.riders[1].classified === true)
    g.riders[1].s = finishS + 1
    step(g, {})
    ok('#7764 a classified rider crossing late does not double-book', g.standings[1] === booked)
}
{ // #7989: the summary reads tournament totals — the books survive the
    // loadHeat rider rebuild, and every heat banks a place (finished or DNF)
    const g = makeGame('race', 3); run(g, 181)
    g.riders[0].tricksLanded = 4
    g.riders[0].crashes = 1
    loadHeat(g, 1)
    ok('#7989 loadHeat banks the leaving heat\u2019s books into the totals', g.totTricks === 4 && g.totCrashes === 1)
    ok('#7989 the new heat starts with fresh books', g.riders[0].tricksLanded === 0 && g.riders[0].crashes === 0)
    autopilot(g)
    ok('#7989 the final heat\u2019s books bank at endHeatEnd', g.totTricks >= 4 && g.totCrashes >= 1)
    ok('#7989 every heat banks a place for the summary, finished or classified',
        g.heatPlaces.length === HEATS && g.heatPlaces.every((pl) => pl >= 1 && pl <= 6))
    const s = makeGame('showoff'); run(s, 181)
    s.riders[0].tricksLanded = 3
    s.showoffLeft = 0.01
    step(s, {})
    ok('#7989 showoff totals are the session books', s.end !== null && s.totTricks === 3 && s.totCrashes === 0)
}
{ // #7990: freeride — the practice ride. One rider, no field, no standings:
    // the line ends the run with the sheet, the clock only counts, and the
    // step after the line is a no-op.
    const g = makeGame('freeride', 0)
    ok('#7990 freeride fields exactly one rider, the player', g.riders.length === 1 && g.riders[0].isP)
    ok('#7990 the rank chip reads FREERIDE, never a place', rankLabel(g) === 'FREERIDE')
    ok('#7990 freeride keeps the showoff clock off', g.showoffLeft === 0)
    autopilot(g)
    ok('#7990 the line ends the ride', g.end === 'done' && g.why.startsWith('FREERIDE DONE'))
    ok('#7990 the sheet carries score, tricks and bails', /FREERIDE DONE — \d+ pts · \d+ tricks · \d+ bails/.test(g.why))
    ok('#7294 the practice sheet names the ride time too — the #8650 law for the solo mode',
        /FREERIDE DONE — \d+ pts · \d+ tricks · \d+ bails · \d+:\d\d\.\d\d$/.test(g.why) &&
        g.why.endsWith(fmtTime(g.riders[0].finishT / 60)))
    ok('#7990 the session books are the totals', g.totTricks === g.riders[0].tricksLanded && g.totCrashes === g.riders[0].crashes)
    ok('#7990 the line banks no standings points', g.standings.every((v) => v === 0))
    ok('#7990 no classified event — there is no field to classify', !hasEv(g, 'classified'))
    ok('#7990 the ride ends done, not win or lose', hasEv(g, 'finish', (e) => e.place === 1) && !hasEv(g, 'win') && !hasEv(g, 'lose'))
    ok('#7990 the clock is honest — elapsed time counted up', g.heatT > 180 && g.riders[0].finishT > 0)
    const h0 = stateHash(g)
    run(g, 30)
    ok('#7990 the step after the line changes nothing', stateHash(g) === h0)
}
{ // #7294 scout: the freeride memory book — a practice ride leaves its best
    // on the device, the same guarded shape as the unlock ladder.
    // the law, pure: only banked MORE points take the book; a tie keeps the
    // incumbent (the first ride to a number holds it); a zero ride never writes
    ok('#7294 law: a fresh device\u2019s first scoring ride opens the book',
        beatBest(null, { score: 100, tricks: 4, t: 4000 }).score === 100)
    ok('#7294 law: a smaller ride never takes the book',
        beatBest({ score: 100, tricks: 4, t: 4000 }, { score: 99, tricks: 9, t: 3900 }).score === 100)
    ok('#7294 law: a tie keeps the incumbent',
        beatBest({ score: 100, tricks: 4, t: 4000 }, { score: 100, tricks: 1, t: 5000 }).t === 4000)
    ok('#7294 law: a zero-point ride never writes',
        beatBest(null, { score: 0, tricks: 0, t: 0 }) === null &&
        beatBest({ score: 5, tricks: 1, t: 60 }, { score: 0, tricks: 0, t: 0 }).score === 5)
    // persistence: a fresh device has no best; the book round-trips; junk and
    // corruption are no best yet — the memory never bricks and never invents
    const stub = {
        store: {},
        getItem(k) { return Object.prototype.hasOwnProperty.call(this.store, k) ? this.store[k] : null },
        setItem(k, v) { this.store[k] = String(v) },
    }
    globalThis.localStorage = stub
    try {
        ok('#7294 persist: a fresh device has no best yet', loadFreerideBest() === null)
        saveFreerideBest({ score: 23975, tricks: 24, t: 4030 })
        ok('#7294 persist: the best round-trips',
            JSON.stringify(loadFreerideBest()) === JSON.stringify({ score: 23975, tricks: 24, t: 4030 }))
        stub.store[FREERIDE_BEST_KEY] = '{not json'
        ok('#7294 persist: a corrupted book is no best yet', loadFreerideBest() === null)
        stub.store[FREERIDE_BEST_KEY] = JSON.stringify({ score: -1, tricks: 1, t: 1 })
        ok('#7294 persist: a junk book is no best yet', loadFreerideBest() === null)
    } finally {
        delete globalThis.localStorage
    }
    // the render pin: the sheet names the memory — the beat banner and the
    // standing best line (the time itself rides the sim's why, proven above)
    const jsx = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#7294 the sheet renders the memory — beat banner + standing best line',
        /NEW MOUNTAIN BEST/.test(jsx) && /mountain best \$\{result\.best\.score\} pts/.test(jsx) &&
        /result\.newBest && result\.best/.test(jsx))
    // the attract reset rebuilds its visuals — a freeride book has one rig,
    // makeGame('race') wants six; a bare swap throws every frame after (#7294)
    const attractReset = jsx.match(/if \(g\.end && screenRef\.current === 'attract'\) \{([\s\S]{0,220}?)\}/)
    ok('#7294 the attract reset rebuilds the visuals with the new field',
        !!attractReset && /setCourseVisuals\(\)/.test(attractReset[1]))
}
{ // #9002 scout: the career's reward loop — medals per set, XP, a rank walk.
    // The original's World Circuit paid a medal per heat-set, XP grew the
    // rider, and a NEWBIE→MASTER ladder named the standing (SSX (2000), EA
    // Canada). These are the same laws on our books, pure and guarded.
    // the medal law, pure: the tournament place pays gold/silver/bronze; P4+
    // pays nothing; showoff scales off the house bank (x10/x5/x1 — a cleared
    // house always pays at least bronze); warmup and freeride bank nothing.
    ok('#9002 medal law: the podium pays — P1 gold, P2 silver, P3 bronze',
        medalFor({ mode: 'race', end: 'win', place: 1 }) === 'GOLD' &&
        medalFor({ mode: 'race', end: 'win', place: 2 }) === 'SILVER' &&
        medalFor({ mode: 'race', end: 'lose', place: 3 }) === 'BRONZE')
    ok('#9002 medal law: P4+ pays no medal',
        medalFor({ mode: 'race', end: 'lose', place: 4 }) === null &&
        medalFor({ mode: 'race', end: 'lose', place: 6 }) === null)
    ok('#9002 medal law: showoff scales off the house — x1 bronze, x5 silver, x10 gold',
        medalFor({ mode: 'showoff', end: 'win', score: CFG.showoffTarget }) === 'BRONZE' &&
        medalFor({ mode: 'showoff', end: 'win', score: CFG.showoffTarget * 5 }) === 'SILVER' &&
        medalFor({ mode: 'showoff', end: 'win', score: CFG.showoffTarget * 10 }) === 'GOLD')
    ok('#9002 medal law: an uncleared house pays nothing',
        medalFor({ mode: 'showoff', end: 'time', score: CFG.showoffTarget * 20 }) === null)
    ok('#9002 medal law: warmup and freeride bank nothing',
        medalFor({ mode: 'warmup', end: 'warm' }) === null &&
        medalFor({ mode: 'freeride', end: 'done' }) === null)
    // the XP law, pure: race place points x10 (the table rule 6 already pays);
    // showoff score/100; a ride that banks nothing pays nothing
    ok('#9002 xp law: the place table pays x10 — P1 100, P6 10',
        xpFor({ mode: 'race', end: 'win', place: 1 }) === 100 &&
        xpFor({ mode: 'race', end: 'lose', place: 6 }) === 10)
    ok('#9002 xp law: showoff pays score/100',
        xpFor({ mode: 'showoff', end: 'win', score: 12345 }) === 123)
    ok('#9002 xp law: a ride that banks nothing pays nothing',
        xpFor({ mode: 'freeride', end: 'done', score: 99999 }) === 0 &&
        xpFor({ mode: 'warmup', end: 'warm', score: 99999 }) === 0)
    // the rank walk: the original's ten names, monotone by construction
    ok('#9002 rank law: ten names, NEWBIE at zero, MASTER at the top',
        RANKS.length === 10 && RANKS[0] === 'NEWBIE' && RANKS[9] === 'MASTER')
    ok('#9002 rank law: the walk is monotone and names the marks',
        rankFor(0) === 'NEWBIE' && rankFor(RANK_XP[1] - 1) === 'NEWBIE' &&
        rankFor(RANK_XP[1]) === RANKS[1] && rankFor(1e9) === 'MASTER')
    // the bank, pure: a new book from the old plus one run's pay; a repeat
    // never takes a medal back; the totals only grow
    ok('#9002 bank law: a fresh book grows by one run',
        JSON.stringify(bankCareer(emptyCareer(), { medal: 'GOLD', xp: 100 })) ===
        JSON.stringify({ medals: { GOLD: 1, SILVER: 0, BRONZE: 0 }, xp: 100, runs: 1 }))
    ok('#9002 bank law: medals stack and xp never goes back',
        bankCareer({ medals: { GOLD: 1, SILVER: 1, BRONZE: 0 }, xp: 250, runs: 2 }, { medal: 'GOLD', xp: 100 }).medals.GOLD === 2 &&
        bankCareer({ medals: { GOLD: 0, SILVER: 0, BRONZE: 0 }, xp: 250, runs: 2 }, { medal: null, xp: 0 }).xp === 250)
    // #9283 item 2: the pay ceremony's voice, pure — a banked medal stings in
    // its tier (gold rings the widest arpeggio, bronze the humblest two
    // notes), a rank walk adds one ascending swell that lands after the
    // sting, and a ride that banks nothing says nothing. Every cue stays
    // finite and inside the house volume band.
    const goldCues = payCues({ medal: 'GOLD' })
    const silverCues = payCues({ medal: 'SILVER' })
    const bronzeCues = payCues({ medal: 'BRONZE' })
    ok('#9283 ceremony law: a blank ride is silent',
        payCues({}).length === 0 && payCues({ medal: null, rankUp: false }).length === 0)
    ok('#9283 ceremony law: the tier climbs — gold rings widest, bronze humblest',
        goldCues.length > silverCues.length && silverCues.length > bronzeCues.length &&
        Math.max(...goldCues.map((c) => c.freq)) > Math.max(...bronzeCues.map((c) => c.freq)))
    ok('#9283 ceremony law: the rank walk swells after the sting', (() => {
        const solo = payCues({ rankUp: true })
        const paired = payCues({ medal: 'GOLD', rankUp: true })
        const sting = paired.filter((c) => c.kind === 'tone')
        const swell = paired.filter((c) => c.kind === 'sweep')
        return solo.length === 1 && solo[0].to > solo[0].freq &&
            swell.length === 1 && sting.length === goldCues.length &&
            swell[0].delay >= Math.max(...sting.map((c) => c.delay + c.dur))
    })())
    ok('#9283 ceremony law: every cue finite, in the house volume band',
        [...goldCues, ...silverCues, ...bronzeCues, ...payCues({ medal: 'SILVER', rankUp: true })]
            .every((c) => Number.isFinite(c.freq) && Number.isFinite(c.dur) && c.dur > 0 &&
                c.vol >= 0.04 && c.vol <= 0.12 && (c.kind !== 'sweep' || (Number.isFinite(c.to) && c.to > c.freq))))
    // persistence: a fresh device is a fresh career; the book round-trips;
    // junk and corruption are a fresh career yet — the book never bricks
    const stub = {
        store: {},
        getItem(k) { return Object.prototype.hasOwnProperty.call(this.store, k) ? this.store[k] : null },
        setItem(k, v) { this.store[k] = String(v) },
    }
    globalThis.localStorage = stub
    try {
        ok('#9002 persist: a fresh device starts at zero',
            JSON.stringify(loadCareer()) === JSON.stringify(emptyCareer()))
        saveCareer({ medals: { GOLD: 2, SILVER: 1, BRONZE: 3 }, xp: 742, runs: 6 })
        ok('#9002 persist: the career book round-trips',
            JSON.stringify(loadCareer()) === JSON.stringify({ medals: { GOLD: 2, SILVER: 1, BRONZE: 3 }, xp: 742, runs: 6 }))
        stub.store[CAREER_KEY] = '{not json'
        ok('#9002 persist: a corrupted book is a fresh career yet', JSON.stringify(loadCareer()) === JSON.stringify(emptyCareer()))
        stub.store[CAREER_KEY] = JSON.stringify({ medals: 'nope', xp: -5, runs: 1 })
        ok('#9002 persist: a junk book is a fresh career yet', JSON.stringify(loadCareer()) === JSON.stringify(emptyCareer()))
    } finally {
        delete globalThis.localStorage
    }
    // the render pins: the sheet speaks the pay (medal, XP, rank, tally) and
    // the select wears the standing — the mountain keeps score where a player
    // can read it (#9002 scout: the original's sheets spoke medal and rank)
    const jsx = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#9002 the sheet speaks the pay — medal, XP, rank and the tally',
        /result\.medal \&\& \(/.test(jsx) && /result\.xp > 0/.test(jsx) &&
        /RANK \$\{rankFor\(result\.career\.xp\)\}/.test(jsx) &&
        /GOLD \{result\.career\.medals\.GOLD\}/.test(jsx))
    ok('#9002 the select wears the standing — rank + tally line',
        /data-career-line="1"/.test(jsx) && /RANK \{rankFor\(career\.xp\)\}/.test(jsx))
}
{ // #11477 scout round 31: the career's mechanical payoff — the original's
  // "experience that grew the rider's stats" (#9002's own note of the SSX
  // (2000) law, English Wikipedia's "improved the boarder's abilities"). The
  // books banked XP and walked the rank; no stat ever moved. These gates pin
  // the curve pure (identity at zero — every harness run stays byte-identical),
  // the seat law (human seats grow, AI seats never do), and the two render
  // seams (the card's bars and startPlay's opts read the same grownStats).
    const g0 = statGrowth(0)
    ok('#11477 growth law: a fresh book is the exact identity',
        g0.top === 1 && g0.spin === 1 && g0.tuck === 1 &&
        JSON.stringify(grownStats(ROSTER[0].stats, null, 0)) === JSON.stringify(ROSTER[0].stats) &&
        JSON.stringify(grownStats(ROSTER[4].stats, 'ALPINE', 0)) === JSON.stringify(boardStats(ROSTER[4].stats, 'ALPINE')))
    ok('#11477 growth law: monotone in XP, capped at the MASTER mark', (() => {
        let prev = -1
        for (const xp of [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200]) {
            const g = statGrowth(xp)
            if (g.top <= prev) return false
            prev = g.top
        }
        const cap = statGrowth(GROWTH_MAX_XP)
        return cap.top === 1 + GROWTH_CAP.top && cap.spin === 1 + GROWTH_CAP.spin && cap.tuck === 1 + GROWTH_CAP.tuck &&
            JSON.stringify(statGrowth(99999)) === JSON.stringify(cap) &&
            JSON.stringify(statGrowth(-50)) === JSON.stringify(g0)
    })())
    ok('#11477 growth law: the cap is a reward, not a second game',
        GROWTH_CAP.top <= 0.1 && GROWTH_CAP.spin <= 0.15 && GROWTH_CAP.tuck <= 0.1 &&
        GROWTH_MAX_XP === RANK_XP[RANK_XP.length - 1])
    ok('#11477 growth law: a null stat set stays null', grownStats(null, 'BX', 3200) === null)
    const fresh = makeGame('race', 7, 2)
    const grown = makeGame('race', 7, 2, { xp: GROWTH_MAX_XP })
    const zeroed = makeGame('race', 7, 2, { xp: 0 })
    ok('#11477 seat law: xp 0 is byte-identical to no opts at all',
        stateHash(zeroed) === stateHash(fresh) && JSON.stringify(zeroed.riders[0].stats) === JSON.stringify(fresh.riders[0].stats))
    ok('#11477 seat law: the picked seat rides the grown stats',
        JSON.stringify(grown.riders[0].stats) === JSON.stringify(grownStats(ROSTER[2].stats, null, GROWTH_MAX_XP)))
    ok('#11477 seat law: the AI field never grows',
        grown.riders.slice(1).every((r) => r.stats === null))
    const twoP = makeGame('race', 7, 2, { twoP: true, xp: GROWTH_MAX_XP })
    ok('#11477 seat law: couch 2P grows both human seats — one shared book',
        JSON.stringify(twoP.riders[0].stats) === JSON.stringify(grownStats(ROSTER[2].stats, null, GROWTH_MAX_XP)) &&
        JSON.stringify(twoP.riders[1].stats) === JSON.stringify(grownStats(ROSTER[3].stats, null, GROWTH_MAX_XP)))
    const stacked = makeGame('race', 7, 2, { board: 'ALPINE', xp: GROWTH_MAX_XP })
    ok('#11477 seat law: board and growth stack on the same seam, card order',
        JSON.stringify(stacked.riders[0].stats) === JSON.stringify(grownStats(ROSTER[2].stats, 'ALPINE', GROWTH_MAX_XP)))
    ok('#11477 seat law: the same book rides the same hash',
        stateHash(makeGame('race', 7, 2, { xp: 742 })) === stateHash(makeGame('race', 7, 2, { xp: 742 })))
    const jsx2 = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#11477 render: the card bars read the grown stats the seat rides',
        /grownStats\(r\.stats, rankIdx >= \(boardById\(board\)\?\.gate \?\? 0\) \? board : null, career\.xp\)/.test(jsx2))
    ok('#11477 render: startPlay carries the book — never online, the rack law',
        jsx2.includes('xp: net.active ? 0 : careerRef.current.xp') && jsx2.includes('careerRef.current = career'))
    ok('#11477 render: the sim seam is one grownStats call — board first, growth on top',
        readFileSync(join(SRC_DIR, 'games', 'SSX', 'sim.js'), 'utf8').includes('grownStats(pick.stats, board ? board.id : null, opts.xp | 0)'))
}
{ // #889 the rotation names: seed 0 classic, seed 1 backcountry
    const names = (seed) => {
        const g = makeGame('race', seed)
        const seen = [g.course.name]
        let t = 0
        while (!g.end && t < 400000) {
            const before = g.events.length
            step(g, g.phase === 'run' ? decide(g, g.riders[0]) : {})
            for (const e of g.events.slice(before)) if (e.type === 'heat') seen.push(g.course.name)
            t++
        }
        return seen.join('|')
    }
    ok('#889 seed 0 rides ALPINE → NEON → BASIN', names(0) === 'ALPINE GLADE|NEON HEIGHTS|BIG AIR BASIN')
    ok('#889 seed 1 rides BACKCOUNTRY → TIMBER → PIPE WORKS', names(1) === 'BACKCOUNTRY BOWL|TIMBER LINE|PIPE WORKS')
}

// ---- 3d. #889 route choices: crevasses, chutes, high rails ------------------
{ // a crevasse: speed flies, a crawl gets swallowed, the shoulder survives
    const co = buildCourse(3)
    const gp = co.gaps[0]
    const trial = (v, x) => {
        const g = makeGame('race')
        g.course = co
        g.phase = 'run'; g.count = 0
        clear(g)
        const p = g.riders[0]
        p.s = gp.s0 - DS * 2; p.x = x; p.v = v; p.y = terrainY(co, p.s, x)
        for (let i = 0; i < 150 && p.s < gp.s1 + 20; i++) step(g, {})
        return g.events.some((e) => e.type === 'crash' && e.what === 'gap' && e.who === 0)
    }
    ok('#889 a fast fall-line flies the crevasse', !trial(28, 0))
    ok('#889 a crawl off the lip gets swallowed', trial(6, 0))
    ok('#889 the shoulder line skirts it (slow but alive)', !trial(6, GAP_X + 0.25))
    ok('#889 the crest launch rides the hash (deterministic)', (() => {
        const two = [0, 1].map(() => {
            const g = makeGame('race')
            g.course = co
            g.phase = 'run'; g.count = 0
            const p = g.riders[0]
            p.s = gp.s0 - DS * 2; p.x = 0; p.v = 28; p.y = terrainY(co, p.s, 0)
            run(g, 40)
            return stateHash(g)
        })
        return two[0] === two[1]
    })())
    ok('#889 gapAt reports the span and rim', (() => {
        const a = gapAt(co, gp.s0 + 4), b = gapAt(co, gp.s1 + 4)
        return a !== null && a.rim === gp.rim && b === null
    })())
}
{ // chutes: the trough carries more ground than the same push on open snow
    const co = buildCourse(0)
    const ch = co.chutes[0]
    const trial = (x) => {
        const g = makeGame('race')
        g.course = co
        g.phase = 'run'; g.count = 0
        const p = g.riders[0]
        p.s = ch.i0 * DS + 2; p.x = x; p.v = 20; p.y = terrainY(co, p.s, x)
        const s0 = p.s
        for (let i = 0; i < 30 && p.s < ch.i1 * DS; i++) step(g, {})
        return p.s - s0
    }
    ok('#889 the express chute outruns the snow beside the line', trial(ch.x) > trial(0) * 1.2)
    ok('#889 expressAt reads the lane and saturates', expressAt(co, ch.i0 * DS + 10, ch.x) === EXPRESS && expressAt(co, ch.i0 * DS + 10, ch.x + ch.w + 0.5) === 1)
}
{ // high rails pay double trickle against the standard rail
    const co = buildCourse(0)
    const hi = co.rails.find((r) => r.high)
    const lo = co.rails.find((r) => !r.high)
    const grind = (rl) => {
        const g = makeGame('race')
        g.course = co
        g.phase = 'run'; g.count = 0
        const p = g.riders[0]
        p.s = rl.i0 * DS + 2; p.x = rl.x; p.v = 20; p.y = terrainY(co, p.s, rl.x)
        clear(g)
        step(g, {})   // snap onto the rail first
        for (let i = 0; i < 40 && p.grind; i++) step(g, {})
        return p.score
    }
    ok('#889 the high line pays roughly double the low rail', grind(hi) > grind(lo) * 1.7)
}

// ---- 3b. carved tracks ----------------------------------------------------
{ // the slope remembers your line for ~5 s, nothing when straight or airborne
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]; p.x = 0; p.v = 20
    run(g, 40, { steer: 1 })
    ok('hard carving leaves grooves', p.carves.length >= 30)
    const nAir = p.carves.length
    p.air = true; p.y = terrainY(g.course, p.s, p.x) + 4; p.vy = 0
    run(g, 20, { steer: 1 })
    ok('airborne boards carve nothing', p.carves.length === nAir)
    const g2 = makeGame('race'); run(g2, 181); clear(g2)
    const q = g2.riders[0]; q.x = 0; q.v = 20
    run(g2, 40, { steer: 1 })
    ok('carving marks accumulate', q.carves.length > 0)
    run(g2, CARVE_FADE + 5)
    ok('carved tracks fade within ~5 s', q.carves.length === 0)
    const g3 = makeGame('race'); run(g3, 181); clear(g3)
    run(g3, 40)
    ok('straight riding leaves no grooves', g3.riders[0].carves.length === 0)
}

// ---- 3c. steer sign + tuck/scrub (#547) ------------------------------------
{ // the render basis: +x must land on the rider's RIGHT on the chase-cam
    // screen (cam looks along d=(sin th, cos th) -> right = d × up = (-cos, sin)).
    // The old (+cos, -sin) basis mirrored the mountain: steer steered backwards.
    const co = buildCourse(0)
    const probe = (x) => {
        const p = slopePos(co, 400, x), p0 = slopePos(co, 400, 0)
        return (p.x - p0.x) * -Math.cos(p.th) + (p.z - p0.z) * Math.sin(p.th)
    }
    ok('+x is screen-right on the chase-cam', probe(0.5) > 0)
    ok('-x is screen-left on the chase-cam', probe(-0.5) < 0)
    { // and the input drives it the honest way: ArrowRight (steer +1) pushes x right
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]; p.x = 0; p.v = 20
        run(g, 20, { steer: 1 })
        const pa = slopePos(g.course, p.s, p.x), p0 = slopePos(g.course, p.s, 0)
        const lat = (pa.x - p0.x) * -Math.cos(p0.th) + (pa.z - p0.z) * Math.sin(p0.th)
        ok('steer right carves right — sim AND screen', p.x > 0.1 && lat > 0)
    }
}
{ // tuck (↑) is faster than sitting tall; scrub (↓) checks speed
    const fresh = (v) => { const g = makeGame('race'); run(g, 181); clear(g); const p = g.riders[0]; p.x = 0; p.v = v; return g }
    const a = fresh(12), b = fresh(12), d = fresh(12)
    run(a, 90)
    run(b, 90, { tuck: true })
    run(d, 90, { scrub: true })
    ok('tuck (↑) outruns sitting tall', b.riders[0].v > a.riders[0].v + 1)
    ok('scrub (↓) bleeds speed', d.riders[0].v < a.riders[0].v - 1)
    ok('tuck reads on the rig state', b.riders[0].tuck === true)
    ok('the upright board neither tucks nor scrubs', a.riders[0].tuck === false && a.riders[0].scrub === false)
}
{ // steering stays live while the ollie charges (#547: stick up charged a
    // jump-lock before; steering must survive the charge)
    const g = makeGame('race'); run(g, 181); clear(g)
    const p = g.riders[0]; p.x = 0; p.v = 18
    run(g, 12, { jump: true, steer: 1 })
    ok('steering is live mid-jump-charge', p.crouch === true && p.x > 0.05)
}

// ---- 4. win proofs -----------------------------------------------------------
{
    const g = autopilot(makeGame('race'))
    ok('PROVEN: the autopilot is MOUNTAIN CHAMPION', g.end === 'win')
    const p = g.riders[0]
    ok('the champion actually thrashed the field', p.tricksLanded > 0 && p.crashes === 0)
    const so = autopilot(makeGame('showoff'))
    ok('PROVEN: showoff clears the house target', so.end === 'win' && so.riders[0].score >= CFG.showoffTarget)
    const g1 = autopilot(makeGame('race', 1))
    ok('PROVEN: the backcountry rotation is winnable too (#889)', g1.end === 'win' && g1.place === 1 && g1.riders[0].crashes === 0)
    ok('#889 the field actually risks the crevasses (seeded gap falls)', g1.events.filter((e) => e.type === 'crash' && e.what === 'gap' && e.who !== 0).length >= 2)
}

// ---- 4b. #9260 the house pays for SHOW ----------------------------------------
{ // a pure-air landing banks nothing in Showoff; a real trick pays as ever
    const g = makeGame('showoff'); run(g, 181); clear(g)
    const p = g.riders[0]
    p.air = true; p.y = terrainY(g.course, p.s, p.x) + 6; p.vy = 2
    let t = 0; while (p.air && t < 300) { step(g, {}); t++ }
    ok('#9260 a pure-air landing banks nothing in Showoff',
        p.score === 0 && p.tricksLanded === 0 && p.chain === 0 && p.meter === 0 && !hasEv(g, 'land'))
    const g2 = makeGame('showoff'); run(g2, 181); clear(g2)
    const q = g2.riders[0]
    q.air = true; q.y = terrainY(g2.course, q.s, q.x) + 6; q.vy = 2; q.spin = 540; q.grab = 1
    t = 0; while (q.air && t < 300) { step(g2, {}); t++ }
    ok('#9260 a real trick still pays in Showoff',
        hasEv(g2, 'land', (e) => /540/.test(e.name || '')) && q.score > 0 && q.tricksLanded === 1 && q.chain === 1)
    // the gate is the mode's, not the economy's — air keeps its full pay elsewhere
    const g3 = makeGame('race'); run(g3, 181); clear(g3)
    const r3 = g3.riders[0]
    r3.air = true; r3.y = terrainY(g3.course, r3.s, r3.x) + 6; r3.vy = 2
    t = 0; while (r3.air && t < 300) { step(g3, {}); t++ }
    ok("#9260 air keeps its pay in race — the gate is the mode's, not the economy's",
        r3.score > 0 && r3.tricksLanded === 1)
    // the headline law: a rider who never touches a key cannot farm the house
    const idle = makeGame('showoff')
    t = 0
    while (!idle.end && t < 400000) { step(idle, {}); t++ }
    const ip = idle.riders[0]
    ok('#9260 an idle rider cannot farm the house', idle.end === 'time' && ip.score === 0 && ip.tricksLanded === 0)
}

// ---- 5. slack rule -----------------------------------------------------------
{ // one fewer of every supply the winning script consumes
    const gain = CFG.boostGain, cap = CFG.comboCap
    CFG.slack = true; CFG.boostGain = gain * 0.75; CFG.comboCap = 3
    try {
        const g = autopilot(makeGame('race'))
        ok('SLACK: race still wins at 0.75x trick economy, chain cap x3', g.end === 'win')
        const g1 = autopilot(makeGame('race', 1))
        ok('SLACK: the backcountry rotation still wins (#889)', g1.end === 'win')
        const so = autopilot(makeGame('showoff'))
        ok('SLACK: showoff still clears', so.end === 'win')
    } finally { CFG.slack = false; CFG.boostGain = gain; CFG.comboCap = cap }
}

// ---- 6. determinism ----------------------------------------------------------
{
    const a = makeGame('race'), b = makeGame('race')
    const script = []
    for (let i = 0; i < 4000; i++) script.push(i % 500 < 20 ? { steer: 1, boost: i % 7 === 0 } : {})
    let ha = [], hb = []
    for (let i = 0; i < script.length; i++) {
        step(a, script[i]); step(b, script[i])
        if (i % 500 === 0) { ha.push(stateHash(a)); hb.push(stateHash(b)) }
    }
    ok('replay is hash-for-hash identical', ha.join(',') === hb.join(','))
    const g = cloneGame(a)
    ok('cloneGame snapshots without aliasing', stateHash(g) === stateHash(a) && g !== a)
    // no Math.random anywhere in the deterministic spine
    const here = dirname(fileURLToPath(import.meta.url))
    const spine = ['course.js', 'sim.js', 'planner.js'].map((f) => readFileSync(join(here, '..', 'src', 'games', 'SSX', f), 'utf8'))
    ok('no Math.random in course/sim/planner', spine.every((src) => !/Math\.random\s*\(/.test(src)))
}

// ---- 7. planner/CFG agreement -----------------------------------------------
{
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'SSX', 'planner.js'), 'utf8')
    const grab = (k) => Number(src.match(new RegExp(`${k}: ([0-9.]+)`))?.[1])
    ok('planner mirrors CFG.G', grab('G') === CFG.G)
    ok('planner mirrors CFG.STEER', grab('STEER') === CFG.STEER)
    ok('planner mirrors CFG.CENT', grab('CENT') === CFG.CENT)
    ok('planner mirrors CFG.flipRate', grab('flipRate') === CFG.flipRate)
    ok('#791 planner mirrors CFG.revertSpin', grab('revertSpin') === CFG.revertSpin)
    ok('#791 miss rate mirrors the planner LCG modulus', Number(src.match(/1664525/)?.[0]) === 1664525)
    ok('CPU seats are honest under the player top', PACE.every((v) => v < 1))
}

// ---- 8. feel pass (#780): soundtrack beds + summit vista --------------------
{
    const themes = []
    for (let c = 0; c < COURSE_COUNT; c++) themes.push(buildCourse(c).theme)
    ok('#780 every mountain theme has a big-beat bed',
        themes.every((t) => MUSIC_TRACKS[t] && MUSIC[MUSIC_TRACKS[t]]))
    let bedsOk = true, stepsOk = true
    for (const t of Object.keys(MUSIC_TRACKS)) {
        const P = MUSIC[MUSIC_TRACKS[t]]
        if (!P || P.lead.length !== P.bass.length || P.lead.length !== P.perc.length || P.lead.length % 8 !== 0) { bedsOk = false; continue }
        if (!P.perc.some((v) => v === 1) || !P.perc.some((v) => v === 2)) bedsOk = false
        if (MUSIC_STEP[MUSIC_TRACKS[t]] !== P.step) stepsOk = false
        if (!(P.step >= 0.1 && P.step <= 0.17)) stepsOk = false
    }
    ok('#780 beds are driving kick/tek patterns of equal lanes', bedsOk)
    ok('#780 resting tempo pinned to the track grid, liftable band', stepsOk)
}
{
    const V = START_VISTA
    ok('#780 the start camera is twice the chase-cam distance back', V.back >= 9.5 * 2)
    ok('#780 the start camera towers over the gate', V.up >= 10)
    ok('#780 the vista looks down the whole face, not into the near slope', V.look >= 48)
    ok('#780 the vista FOV opens wider than the chase rig', V.fov > 70 && V.fov < 100)
}

// ---- 9. #791 CPU miss rate: the field falls, places change hands ------------
{
    ok('#791 the witness (skill 1) is exempt from the miss rate', missChance(1, PACE[0]) === 0)
    let mono = true
    for (let i = 1; i < SKILL.length; i++) if (!(missChance(SKILL[i], PACE[i]) >= missChance(SKILL[i - 1], PACE[i - 1]))) mono = false
    ok('#791 miss chance rises with seat number, stays sane',
        mono && SKILL.every((s, i) => missChance(s, PACE[i]) > 0 && missChance(s, PACE[i]) < 0.5))
    ok('#791 the miss knobs are exported and mirrored', MISS.base > 0 && MISS.paceK > 0)

    const driveRace = (seed) => {
        const g = makeGame('race', seed)
        const orders = []
        let cur = []
        let t = 0
        while (!g.end && t < 400000) {
            step(g, g.phase === 'run' ? decide(g, g.riders[0]) : {})
            for (const e of g.events.slice(-2)) {
                if (e.type === 'heat') { if (cur.length) orders.push(cur.join('')); cur = [] }
                if (e.type === 'finish' && e.who !== 0) cur.push(e.who)
            }
            t++
        }
        if (cur.length) orders.push(cur.join(''))
        return { g, orders }
    }

    let cpuFalls = 0, missFalls = 0, witnessClean = true, seedWin = true
    const allOrders = []
    for (const seed of [0, 7, 13]) {
        const { g, orders } = driveRace(seed)
        const falls = g.events.filter((e) => e.type === 'crash' && e.who !== 0)
        cpuFalls += falls.length
        missFalls += falls.filter((e) => e.what === 'miss').length
        if (seed !== 7 && g.riders[0].crashes !== 0) witnessClean = false
        // #11423 (scout r30): seed 7's witness now ends in heat 0's cut after
        // two organic terrain crashes — the clean-witness guard reads the seeds
        // where the line goes through; seed 7's shape is asserted by the cut
        // branch below. The miss-EXEMPTION proof is the missChance unit above
        // and never rode this read.
        // #11423 (scout r30): the cut law changed what seed 7's run CAN be —
        // the certified line finishes P5 in the preliminary there, and the
        // circuit ends with it instead of riding the heats left to win them.
        // The win assertion holds on the seeds where the line goes through;
        // seed 7 now proves the cut signs instead (the fall/miss/determinism
        // proofs below are per-heat and ride unchanged).
        if (seed === 7) { if (!(g.end === 'cut' && g.heatPlaces[0] > 3 && g.heat === 0)) seedWin = false }
        else if (g.end !== 'win') seedWin = false
        allOrders.push(...orders)
    }
    ok('#791 the CPU field actually takes falls', cpuFalls >= 4)
    ok('#791 seeded wipeouts land as what=miss crashes', missFalls >= 2)
    ok('#791 places change hands among the rivals', new Set(allOrders).size >= 2)
    ok('#791 the witness still thrashes a fallible field', witnessClean && seedWin)

    const d1 = driveRace(7), d2 = driveRace(7)
    const crashSeq = (g) => g.events.filter((e) => e.type === 'crash').map((e) => `${e.who}:${e.what}`).join(',')
    ok('#791 every seeded fall replays exactly', crashSeq(d1.g) === crashSeq(d2.g) && stateHash(d1.g) === stateHash(d2.g))
    ok('#791 seeded misses ride the g._rs LCG, not Math.random',
        !/Math\.random\s*\(/.test(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'SSX', 'planner.js'), 'utf8')))
}

// ---- 9a. #791 slice 10: line-bobble — the field clips lines, not just landings --
{
    // recovery odds scale with skill: a skilled seat saves a clip, a rookie eats it
    ok('#791 the bobble knobs are exported and sane',
        CFG.bobbleK > 0 && CFG.bobbleK <= 1 && CFG.bobbleDrag > 0.5 && CFG.bobbleDrag < 1 &&
        CFG.bobbleKick > 0 && CFG.bobbleMeter >= 0 && CFG.bobbleT > 0)
    let mono = true
    for (let i = 1; i < SKILL.length; i++) if (!(CFG.bobbleK * SKILL[i] <= CFG.bobbleK * SKILL[i - 1])) mono = false
    ok('#791 clip recovery rises with seat skill and stays sane',
        mono && SKILL.every((s) => CFG.bobbleK * s > 0 && CFG.bobbleK * s < 1))
    ok('#791 the bobble gate reads the seat skill and rides the seeded LCG',
        /SKILL\[r\.id - 1\]/.test(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'SSX', 'sim.js'), 'utf8')) &&
        !/Math\.random\s*\(/.test(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'SSX', 'sim.js'), 'utf8')))

    // a deterministic bobble: seed the LCG so a weak seat recovers off a rock
    const bob = makeGame('race'); run(bob, 181); clear(bob)
    const rb = bob.riders[5]
    const rob = bob.course.obstacles.find((o) => o.kind === 'rock')
    rb.air = false; rb.s = rob.i * DS; rb.x = rob.x; rb.v = 20; rb.meter = 60
    rb.y = terrainY(bob.course, rob.i * DS, rob.x)
    bob._rs = 0
    const v0 = rb.v, m0 = rb.meter
    step(bob, {})
    ok('#791 a CPU that clips a rock bobbles past it, not a wipeout',
        hasEv(bob, 'bobble', (e) => e.who === 5) && rb.tumble === 0 && rb.bobble > 0)
    ok('#791 a clip costs speed and meter but keeps the rider rolling',
        rb.v < v0 && rb.v > v0 * 0.6 && rb.meter < m0 && !hasEv(bob, 'crash'))
    ok('#791 the clip knocks the board off its line', Math.abs(rb.x - rob.x) >= rob.r)

    // the player is never exempt: the same contact is a straight bailing
    const pla = makeGame('race'); run(pla, 181); clear(pla)
    const p = pla.riders[0]
    const pob = pla.course.obstacles.find((o) => o.kind === 'rock')
    p.air = false; p.s = pob.i * DS; p.x = pob.x; p.v = 20
    p.y = terrainY(pla.course, pob.i * DS, pob.x)
    pla._rs = 0
    step(pla, {})
    ok('#791 the player still bails on an obstacle — never bobbles',
        !hasEv(pla, 'bobble') && p.tumble > 0 && hasEv(pla, 'crash', (e) => e.who === 0))

    // across heats: the field actually bobbles, the witness is clean, places move
    const raceBob = (seed) => {
        const g = makeGame('race', seed)
        let t = 0
        while (!g.end && t < 400000) { step(g, g.phase === 'run' ? decide(g, g.riders[0]) : {}); t++ }
        return g
    }
    let bobbles = 0, obCrash = 0, playerBob = 0, orders = []
    for (const seed of [0, 4, 5, 6, 8, 9]) {
        const g = raceBob(seed)
        const bobs = g.events.filter((e) => e.type === 'bobble')
        bobbles += bobs.length
        playerBob += bobs.filter((e) => e.who === 0).length
        obCrash += g.events.filter((e) => e.type === 'crash' && (e.what === 'rock' || e.what === 'tree')).length
        orders.push(g.riders.filter((r) => r.id !== 0 && r.finished).map((r) => r.place).join(''))
    }
    ok('#791 the CPU field bobbles past obstacles across heats', bobbles >= 6)
    ok('#791 a bobble is never credited to the player', playerBob === 0)
    ok('#791 bobbles soften but never erase the obstacle fall', obCrash >= 1)
    ok('#791 places still change hands with the bobble in play', new Set(orders).size >= 2)

    // determinism: the same seed replays bobble-for-bobble. #10216 re-seeds the
    // witness 4 -> 8: the faster field avoids obstacles cleanly enough that
    // seed 4 stopped bobbling altogether, and a replay with no bobbles proves
    // nothing — seed 8 still throws two (tree, rock), so the leg keeps its
    // teeth. Calibration only; the law (identical scripts, identical hashes)
    // is seed-independent.
    const seq = (g) => g.events.filter((e) => e.type === 'bobble' || e.type === 'crash').map((e) => `${e.type}:${e.who}:${e.what}`).join(',')
    const r1 = raceBob(8), r2 = raceBob(8)
    ok('#791 the bobble sequence replays exactly, hash included',
        seq(r1) === seq(r2) && stateHash(r1) === stateHash(r2) && hasEv(r1, 'bobble'))
    const rc = cloneGame(r1); rc.riders[5].bobble = (rc.riders[5].bobble + 3) % 34
    ok('#791 the off-balance wobble rides the replay hash', stateHash(rc) !== stateHash(r1))
}

// ---- 9b. #791 analog steer: edge pressure, not binary twitch -----------------
{
    const RAMP = Math.round(60 / CFG.PRESS)
    ok('#791 the pressure knob is exported and sane', CFG.PRESS >= 6 && CFG.PRESS <= 20)
    const fresh = () => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]; p.x = 0; p.v = 20
        return g
    }

    const g = fresh(); const p = g.riders[0]
    ok('#791 a rider starts with no edge pressure', p.press === 0)
    step(g, { steer: 1 })
    ok('#791 the first frame of a held turn is a shallow bite, not full lock', p.press > 0 && p.press < 1)
    let t = 1
    while (p.press < 1 && t < 60) { step(g, { steer: 1 }); t++ }
    ok('#791 held steer loads the edge fully in ~0.1 s', Math.abs(t - RAMP) <= 1)
    run(g, RAMP + 1)
    ok('#791 releasing lets the edge come back to neutral', p.press < 1e-9)

    const h = fresh(); const q = h.riders[0]
    run(h, RAMP * 2, { steer: 0.5 })
    ok('#791 a half-pressure target holds halfway over — analog, not binary', Math.abs(q.press - 0.5) < 1e-9)

    const deep = fresh(); run(deep, 12, { steer: 1 })
    const shal = fresh(); run(shal, 12, { steer: 0.5 })
    ok('#791 deeper pressure carves a wider line', Math.abs(deep.riders[0].x) > Math.abs(shal.riders[0].x) * 1.4)

    const tap = fresh(); run(tap, 2, { steer: 1 }); run(tap, RAMP + 2)
    ok('#791 a quick tap nips the edge and never locks', tap.riders[0].press < 1e-9 && Math.abs(tap.riders[0].x) < 0.05)

    const s = fresh(); run(s, RAMP * 2, { steer: 9 })
    ok('#791 input saturates at the rail', s.riders[0].press === 1)

    const a = fresh(); const ar = a.riders[0]
    ar.air = true; ar.y = terrainY(a.course, ar.s, ar.x) + 6; ar.vy = 4
    run(a, RAMP + 6, { steer: 1 })
    const binary = CFG.spinRate * (RAMP + 6) / 60
    ok('#791 air rotation is pressure-scaled too', Math.abs(ar.spin) > binary * 0.5 && Math.abs(ar.spin) < binary * 0.9)

    const z1 = fresh(), z2 = fresh()
    run(z1, 10, { steer: 1 }); run(z2, 10, { steer: 1 })
    ok('#791 pressure history rides the replay hash', stateHash(z1) === stateHash(z2) && stateHash(z1) !== stateHash(fresh()))
}

// ---- 9c. #791 slice 6: authentic grabs — the name follows the reach --------
{
    const name = (k) => GRAB_NAMES[k]
    ok('#791 the grab vocabulary is six authentic names', JSON.stringify(GRAB_NAMES) === JSON.stringify(['INDY', 'MUTE', 'METHOD', 'SALISBURY', 'NOSEGRAB', 'TAILGRAB']))
    ok('#791 every grab has its own pose', GRAB_POSES.length === 6 && new Set(GRAB_POSES).size === 6)

    // hand: steer sign at grab picks the reaching hand, stance decides front/back
    ok('#791 front hand + toe = MUTE (regular, steer left)', name(grabKindFor(-0.5, false, false, true)) === 'MUTE')
    ok('#791 back hand + toe = INDY (regular, steer right)', name(grabKindFor(0.5, false, false, true)) === 'INDY')
    ok('#791 back hand + heel press = METHOD', name(grabKindFor(0.5, false, true, true)) === 'METHOD')
    ok('#791 front hand + heel press = SALISBURY', name(grabKindFor(-0.5, false, true, true)) === 'SALISBURY')
    ok('#791 front hand committed forward = NOSEGRAB', name(grabKindFor(-0.5, true, false, true)) === 'NOSEGRAB')
    ok('#791 back hand committed aft = TAILGRAB', name(grabKindFor(0.5, true, false, true)) === 'TAILGRAB')
    ok('#791 goofy mirrors the hands', name(grabKindFor(-0.5, false, false, false)) === 'INDY' && name(grabKindFor(0.5, false, false, false)) === 'MUTE')
    ok('#791 flip commits fore for the front hand, aft for the back — mirrored on goofy',
        name(grabKindFor(0.5, true, false, true)) === 'TAILGRAB' && name(grabKindFor(0.5, true, false, false)) === 'NOSEGRAB' && name(grabKindFor(-0.5, true, false, false)) === 'TAILGRAB')

    // end-to-end: the banked trick name comes from the live inputs, not a cycle
    const air = (inp, pre = 0) => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.x = 0; p.v = 20
        if (pre) run(g, pre)
        p.air = true; p.y = terrainY(g.course, p.s, p.x) + 3; p.vy = -1
        run(g, 2, inp)
        run(g, 40)
        const ev = g.events.find((e) => e.type === 'land' && e.who === 0)
        return ev ? ev.name : null
    }
    ok('#791 steering left into the grab banks a MUTE', /MUTE/.test(air({ grab: true, steer: -1 }) || ''))
    ok('#791 steering right into the grab banks an INDY', /INDY/.test(air({ grab: true, steer: 1 }) || ''))
    ok('#791 the same grab at a different tick names the same trick',
        air({ grab: true, steer: 1 }, 60) === air({ grab: true, steer: 1 }))
    ok('#791 heel press renames the same hand reach',
        /METHOD/.test(air({ grab: true, steer: 1, scrub: true }) || '') && /INDY/.test(air({ grab: true, steer: 1 }) || ''))

    const g1 = makeGame('race'); run(g1, 181)
    const g2 = makeGame('race'); run(g2, 181)
    ok('#791 a named grab still rides the replay hash', (() => {
        const setup = (g) => { const p = g.riders[0]; p.x = 0; p.v = 20; p.air = true; p.y = terrainY(g.course, p.s, p.x) + 3; p.vy = -1; return p }
        setup(g1); setup(g2)
        run(g1, 2, { grab: true, steer: -1 }); run(g2, 2, { grab: true, steer: -1 })
        run(g1, 40); run(g2, 40)
        return stateHash(g1) === stateHash(g2)
    })())
}

// ---- 9d. #791 attract hotness: the demo throws OVERs visibly ----------------
{
    ok('#791 the attract fuel knob is exported and sane', CFG.attractFuel >= 10 && CFG.attractFuel <= 60)
    const heat1 = (hot, hashes = false) => {
        const g = makeGame('race')
        let overs = 0, crashes = 0, fullTakeoffs = 0, takeoffs = 0, maxScore = 0, t = 0
        const hs = []
        while (!g.end && g.heat === 0 && t < 400000) {
            step(g, g.phase === 'run' ? (hot ? decide(g, g.riders[0], true) : decide(g, g.riders[0])) : {})
            const p = g.riders[0]
            maxScore = Math.max(maxScore, p.score)
            if (hashes && t % 500 === 0) hs.push(stateHash(g))
            for (const e of g.events) {
                if (e.type === 'jump' && e.who === 0) { takeoffs++; if (p.meter >= 100) fullTakeoffs++ }
                if (e.type === 'land' && e.who === 0 && e.over) overs++
                if (e.type === 'crash' && e.who === 0) crashes++
            }
            g.events.splice(0)
            t++
        }
        return { overs, crashes, fullTakeoffs, takeoffs, maxScore, hs }
    }
    const cold = heat1(false)
    const hot = heat1(true, true)
    ok('#791 the race economy is untouched — the cold witness arrives short at the lips',
        cold.fullTakeoffs <= 2 && cold.overs <= 1)
    ok('#791 the hot demo arrives OVER at almost every lip', hot.fullTakeoffs >= hot.takeoffs - 2)
    ok('#791 the hot demo banks doubled OVER pay — visibly hotter than the race line',
        hot.overs >= 4 && hot.overs > cold.overs * 2 && hot.maxScore > cold.maxScore)
    ok('#791 the hot demo rides clean — hot, not sloppy', hot.crashes === 0)
    const hot2 = heat1(true, true)
    ok('#791 the hot attract demo replays hash-for-hash', hot.hs.join(',') === hot2.hs.join(','))
}

// ---- 9d. #791 landing impact drives the body: stomp pose + sized burst ----
{
    const drop = (h, vy) => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.x = 0; p.v = 8
        p.air = true; p.airT = 0.9   // rollers hang long enough to bank (base ≥ 60)
        p.y = terrainY(g.course, p.s, p.x) + h
        p.vy = vy
        const evs = []
        let t = 0
        while (!evs.some((e) => e.type === 'land') && t < 180) { step(g, {}); evs.push(...g.events.splice(0)); t++ }
        const e = evs.find((x) => x.type === 'land')
        const st = p.stomp
        t = 0
        while (p.stomp > 0 && t < 300 && !p.air) { step(g, {}); t++ }
        return { e, st, zeroed: p.stomp === 0 }
    }
    const soft = drop(0.35, -1)
    const hard = drop(6, -2)
    ok('#791 a touchdown reports finite impact, harder falls hit bigger',
        !!soft.e && !!hard.e && Number.isFinite(soft.e.impact) && Number.isFinite(hard.e.impact) && hard.e.impact > soft.e.impact + 4)
    ok('#791 the body stomps on touchdown — harder landings stomp deeper and longer',
        soft.st > 0 && hard.st > soft.st)
    ok('#791 the stomp is a beat, not a state — it relaxes back to stand',
        soft.zeroed && hard.zeroed && soft.st > 0 && hard.st > soft.st)
    ok('#791 a rider cruising the snow carries no stomp',
        (() => { const g = makeGame('race'); run(g, 240); return g.riders[0].stomp === 0 })())
    ok('#791 a bail never stomps — the tumble owns the body', (() => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.x = 0; p.v = 8; p.air = true; p.airT = 0.5
        p.y = terrainY(g.course, p.s, p.x) + 5; p.vy = -2
        p.flip = 200
        let t = 0
        while (!hasEv(g, 'crash') && t < 180) { step(g, {}); t++ }
        return hasEv(g, 'crash') && p.stomp === 0
    })())
    ok('#791 a takeoff clears any stomp still ringing', (() => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.stomp = 12; p.stompPow = 0.8
        step(g, { jump: true })
        step(g, {})
        return p.air === true && p.stomp === 0
    })())
    const wit = autopilot(makeGame('race'))
    const lands = wit.events.filter((e) => e.type === 'land')
    ok('#791 every banked landing of a full race carries its impact',
        lands.length >= 10 && lands.every((e) => Number.isFinite(e.impact) && e.impact >= 0))
    ok('#791 impact + stomp ride the replay hash', stateHash(wit) === stateHash(autopilot(makeGame('race'))))
}

// ---- 9e. #791 boost is a sustained rising engine, not a one-shot whine ------
{
    ok('#791 the boost-rev knob is exported and sane', CFG.boostRev >= 0.2 && CFG.boostRev <= 3)
    const fresh = () => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]; p.x = 0; p.v = 20; p.meter = 100
        return g
    }

    const g = fresh(); const p = g.riders[0]
    ok('#791 a cold rider idles — the engine bed starts at rest', p.boostHum === 0)

    step(g, { boost: true })
    ok('#791 the first frame of a held boost is a kick, not redline', p.boostHum > 0 && p.boostHum < 1)

    const climb = [p.boostHum]
    let topped = -1
    for (let t = 1; t < 120 && p.meter > 0; t++) {
        step(g, { boost: true })
        climb.push(p.boostHum)
        if (p.boostHum >= 1 && topped < 0) topped = t
    }
    let mono = true
    for (let i = 1; i < climb.length; i++) if (climb[i] < climb[i - 1] - 1e-9) mono = false
    ok('#791 the pitch climbs every frame the Shift stays down — a rising engine', mono)
    ok('#791 held boost winds up to the redline', topped >= 0)
    const REV_FRAMES = Math.round(60 / CFG.boostRev)
    ok('#791 the wind-up takes ~1/rev seconds, then holds', Math.abs(topped - REV_FRAMES) <= 2 && p.boostHum === 1)
    ok('#791 the redline is a ceiling, not a runaway — it saturates at 1', climb.every((h) => h <= 1))

    step(g, {})
    ok('#791 letting go cuts the engine back to idle', p.boost === false && p.boostHum === 0)

    step(g, { boost: true })
    ok('#791 a fresh hold re-kicks from the floor, not mid-pitch', p.boostHum > 0 && p.boostHum < 0.05)

    const h = fresh(); run(h, 40, { boost: true })
    const b = fresh(); run(b, 40)
    const h2 = fresh(); run(h2, 40, { boost: true })
    ok('#791 the engine rev rides the replay hash — same hold, same hum',
        h.riders[0].boostHum > 0 && h.riders[0].boostHum === h2.riders[0].boostHum && stateHash(h) === stateHash(h2))
    ok('#791 the rev changes the run — a boosted line hashes apart from a coasted one',
        stateHash(h) !== stateHash(b))
}

// ---- 9f. #791 slice 9: revert — land spun against the takeoff carve --------
{
    ok('#791 the revert knobs are exported and sane',
        CFG.revertPts >= 100 && CFG.revertPts <= 400 && CFG.revertTake >= 0.1 && CFG.revertTake <= 0.5 && CFG.revertSpin >= 60 && CFG.revertSpin <= 240)

    const launch = (steerHeld) => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]; p.x = 0; p.v = 20
        run(g, 10, { steer: steerHeld, jump: true })
        step(g, {})
        return p
    }
    ok('#791 a carve-loaded takeoff signs the board', launch(1).takeSpin === 1 && launch(-1).takeSpin === -1)
    ok('#791 a straight takeoff owns no direction', launch(0).takeSpin === 0)

    const drop = (takeSpin, spin) => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.x = 0; p.v = 8
        p.air = true; p.airT = 0.9
        p.takeSpin = takeSpin; p.spin = spin
        p.y = terrainY(g.course, p.s, p.x) + 4; p.vy = -2
        let t = 0
        while (!hasEv(g, 'land') && t < 180) { step(g, {}); t++ }
        return { e: g.events.find((x) => x.type === 'land'), meter: p.meter, takeSpin: p.takeSpin }
    }
    const back = drop(1, 240)
    const rev = drop(1, -240)
    ok('#791 spinning against the takeoff carve banks a REVERT',
        !!rev.e && rev.e.revert === true && /REVERT/.test(rev.e.name))
    ok('#791 spinning with the carve is just a spin — no revert',
        !!back.e && !back.e.revert && !/REVERT/.test(back.e.name))
    ok('#791 the revert pays its bonus on top of the same spin — nothing else',
        !!rev.e && !!back.e && rev.e.pts - back.e.pts === CFG.revertPts)
    ok('#791 the revert is style, not fuel — the bonus never feeds the boost meter',
        !!rev.e && !!back.e && Math.abs(rev.meter - back.meter) < 1e-9)
    const weak = drop(1, -60)
    ok('#791 a small opposite wiggle does not revert', !!weak.e && !weak.e.revert)
    const flat = drop(0, -240)
    ok('#791 an unloaded takeoff has nothing to revert', !!flat.e && !flat.e.revert)
    ok('#791 landing forgets the carve — the next jump starts clean', rev.takeSpin === 0)
    {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.x = 0; p.v = 8; p.air = true; p.airT = 0.9; p.takeSpin = 1; p.spin = -300; p.flip = 200
        p.y = terrainY(g.course, p.s, p.x) + 5; p.vy = -2
        let t = 0
        while (!hasEv(g, 'crash') && t < 180) { step(g, {}); t++ }
        ok('#791 a bail eats the revert with the rest of the trick',
            hasEv(g, 'crash') && p.takeSpin === 0 && !hasEv(g, 'land', (e) => e.revert))
    }
    const hs = (takeSpin, spin) => {
        const g = makeGame('race'); run(g, 181)
        const p = g.riders[0]; p.x = 0; p.v = 8; p.air = true; p.airT = 0.9
        p.takeSpin = takeSpin; p.spin = spin
        p.y = terrainY(g.course, p.s, p.x) + 4; p.vy = -2
        run(g, 60)
        return stateHash(g)
    }
    ok('#791 the carve and the revert ride the replay hash',
        hs(1, -240) === hs(1, -240) && hs(1, -240) !== hs(1, 240))
    {
        const g = makeGame('race')
        let reverts = 0, crashes = 0, t = 0
        while (!g.end && g.heat === 0 && t < 400000) {
            step(g, g.phase === 'run' ? decide(g, g.riders[0], true) : {})
            for (const e of g.events) {
                if (e.type === 'land' && e.who === 0 && e.revert) reverts++
                if (e.type === 'crash' && e.who === 0) crashes++
            }
            g.events.splice(0)
            t++
        }
        ok('#791 the hot attract demo throws REVERTs visibly — and lands them clean', reverts >= 2 && crashes === 0)
    }
}

// ---- 9g. #3901 manuals — land paid with the edge held, release clean and get paid ----
{
    ok('#3901 the manual knobs are exported and sane',
        CFG.manualPts >= 100 && CFG.manualPts <= 300 && CFG.manualCap >= 0.6 && CFG.manualCap <= 2)

    // Drop a spin 200 with scrub held through the landing — a paid trick that
    // should roll into the manual. Then hold `hold` ticks and release.
    const land = (scrubAtLanding, hold = 0) => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.x = 0; p.v = 8
        p.air = true; p.airT = 0.9; p.spin = 200
        p.y = terrainY(g.course, p.s, p.x) + 4; p.vy = -2
        let t = 0
        while (p.air && t < 180) { step(g, { scrub: scrubAtLanding }); t++ }
        const entered = p.manual
        const startEv = hasEv(g, 'manualstart')
        const sc0 = p.score
        const mt0 = p.meter
        for (let i = 0; i < hold; i++) step(g, { scrub: scrubAtLanding })
        const heldDelta = p.score - sc0
        clear(g)
        step(g, {})   // release — the manual hands off
        return { g, p, entered, startEv, heldDelta, ev: g.events.find((e) => e.type === 'manual'), dScore: p.score - sc0, dMeter: p.meter - mt0 }
    }
    const m = land(true, 45)
    ok('#3901 a paid landing with the edge held enters the manual', m.entered === true && m.startEv === true)
    ok('#3901 the same landing with the edge free rides out plain', land(false, 45).entered === false)
    ok('#3901 the hold itself adds nothing — the clean release is the collect', m.heldDelta === 0)
    ok('#3901 releasing clean pays and renames the trick MANUAL',
        !!m.ev && m.ev.pts > 0 && /MANUAL/.test(m.p.lastTrick))

    // Pay arithmetic without long ground rolls (the hold timer drives it all).
    const payOf = (secs, chain = null) => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.x = 0; p.v = 8
        p.air = true; p.airT = 0.9; p.spin = 200
        p.y = terrainY(g.course, p.s, p.x) + 4; p.vy = -2
        let t = 0
        while (p.air && t < 180) { step(g, { scrub: true }); t++ }
        if (chain !== null) p.chain = chain
        p.manualT = secs
        const sc0 = p.score; const mt0 = p.meter
        clear(g)
        step(g, {})
        const ev = g.events.find((e) => e.type === 'manual')
        return { pts: ev ? ev.pts : 0, dScore: p.score - sc0, dMeter: p.meter - mt0 }
    }
    // chain is 1 after the banking spin — the manual lands on the x2 rung
    ok('#3901 a full hold pays base x the chain mult', payOf(CFG.manualCap).pts === CFG.manualPts * 2)
    ok('#3901 half a hold pays half — the pay scales with the seconds', payOf(CFG.manualCap / 2).pts === Math.round(CFG.manualPts * 0.5 * 2))
    ok('#3901 the hold is capped — sitting in a manual cannot farm',
        payOf(CFG.manualCap * 3).pts === payOf(CFG.manualCap).pts)
    ok('#3901 the chain multiplies the manual like the trick it grew from',
        payOf(CFG.manualCap, 3).pts === CFG.manualPts * CFG.comboCap && payOf(CFG.manualCap, 3).pts === 2 * payOf(CFG.manualCap).pts)
    {
        const f = payOf(CFG.manualCap)
        ok('#3901 the manual feeds the meter at the trick-economy rate (rails precedent)',
            Math.abs(f.dMeter - f.pts * CFG.boostGain) < 1e-9 && f.dScore === f.pts)
    }

    // Exits: crash forfeits silently; the ollie and the rail pay on the way out.
    {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.x = 0.8; p.v = 16
        p.air = true; p.airT = 0.9; p.spin = 200
        p.y = terrainY(g.course, p.s, p.x) + 4; p.vy = -2
        let t = 0
        while (p.air && t < 180) { step(g, { scrub: true }); t++ }
        p.manualT = 1.0
        const sc0 = p.score
        t = 0
        while (!hasEv(g, 'crash') && t < 400) { step(g, { scrub: true, steer: 1 }); t++ }
        ok('#3901 a crash eats the manual — no pay, and it leaves no paid event',
            hasEv(g, 'crash') && p.manual === false && !hasEv(g, 'manual', (e) => e.pts > 0))
    }
    {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.x = 0; p.v = 14
        p.air = true; p.airT = 0.9; p.spin = 200
        p.y = terrainY(g.course, p.s, p.x) + 4; p.vy = -2
        let t = 0
        while (p.air && t < 180) { step(g, { scrub: true }); t++ }
        p.manualT = 1.0
        run(g, 6, { scrub: true, jump: true })
        clear(g)
        run(g, 3, { scrub: true })   // release the ollie
        ok('#3901 buttering off the snow pays the manual on the way into the air',
            p.air === true && p.manual === false && hasEv(g, 'manual', (e) => e.pts > 0))
    }
    {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.x = 0; p.v = 14
        p.air = true; p.airT = 0.9; p.spin = 200
        p.y = terrainY(g.course, p.s, p.x) + 4; p.vy = -2
        let t = 0
        while (p.air && t < 180) { step(g, { scrub: true }); t++ }
        p.manualT = 1.0
        const rl = g.course.rails[0]
        p.s = rl.i0 * DS + 4; p.x = rl.x
        clear(g)
        step(g, { scrub: true })
        ok('#3901 buttering onto a rail pays the manual and the rail takes over',
            p.grind !== null && hasEv(g, 'manual', (e) => e.pts > 0))
    }

    ok('#3901 the manual rides the replay hash — same drive, same state; held vs free hashes apart',
        (() => {
            const hs = (scrub) => {
                const g = makeGame('race'); run(g, 181)
                const p = g.riders[0]
                p.x = 0; p.v = 8
                p.air = true; p.airT = 0.9; p.spin = 200
                p.y = terrainY(g.course, p.s, p.x) + 4; p.vy = -2
                let t = 0
                while (p.air && t < 180) { step(g, { scrub }); t++ }
                run(g, 30, { scrub })
                return stateHash(g)
            }
            return hs(true) === hs(true) && hs(true) !== hs(false)
        })())

    // The witness field rides cold: the planner never sends scrub, so autopilot
    // worlds — attract, CPU seats, WATCH — never manual, and every existing
    // witness pin keeps byte-identical lines.
    {
        const g = makeGame('race')
        let manuals = 0, t = 0
        while (!g.end && t < 400000) {
            step(g, g.phase === 'run' ? decide(g, g.riders[0], true) : {})
            for (const e of g.events) if (e.type === 'manual') manuals++
            g.events.splice(0)
            t++
        }
        ok('#3901 the cold planner never manuals — attract/WITNESS lines are untouched', manuals === 0)
    }
}

// ---- #791 slice 11: wind + crowd life ----------------------------------------
// The face is never frozen: every flag rides one deterministic wind field, and
// the finish grandstands hop as the line comes up. Pure art.js functions — the
// sim is untouched — so the gates are pure too.
{
    let lo = 1, hi = 0, sum = 0, sum2 = 0, m = 0
    for (let t = 0; t < 6000; t++) {
        for (const s of [0, 37.3, 91.5, 240, 512]) {
            const w = windAt(t, s)
            lo = Math.min(lo, w); hi = Math.max(hi, w); sum += w; sum2 += w * w; m++
        }
    }
    ok('#791 the wind field stays inside [0,1]', lo >= 0 && hi <= 1)
    ok('#791 the wind actually breathes — gust + ripple give real variance',
        Math.sqrt(sum2 / m - (sum / m) ** 2) > 0.12)
    ok('#791 the wind is deterministic', windAt(1234, 88.25) === windAt(1234, 88.25))
    ok('#791 the gust travels — far-apart points at one tick differ',
        Math.abs(windAt(900, 0) - windAt(900, 160)) > 1e-3)

    let lmax = 0, bounded = true
    for (let t = 0; t < 3000; t++) {
        const sw = flagSway(t, 0.7, 64)
        lmax = Math.max(lmax, Math.abs(sw.lean))
        if (sw.stretch < 0.85 || sw.stretch > 1.15 || Math.abs(sw.lean) > 0.16) bounded = false
    }
    ok('#791 flag lean is a bend, not a breakage (|lean| ≤ 0.16 rad, stretch ±15%)', bounded)
    ok('#791 flags lean hard when the wind blows', lmax >= 0.05)
    ok('#791 neighbouring flags are out of phase — the line never claps in unison',
        flagSway(777, 0, 40).lean !== flagSway(777, 1.9, 40).lean)
    {
        const series = []
        for (let t = 0; t < 2400; t++) series.push([windAt(t, 200), Math.abs(flagSway(t, 0.3, 200).lean)])
        series.sort((a, b) => b[0] - a[0])
        let hiSum = 0, loSum = 0
        for (let i = 0; i < 240; i++) hiSum += series[i][1]
        for (let i = series.length - 240; i < series.length; i++) loSum += series[i][1]
        ok('#791 gustier ticks lean deeper on average — the flags read the wind', hiSum > loSum * 1.5)
    }

    const A = crowdPlan(3), B = crowdPlan(9)
    ok('#791 every grandstand packs the tiers — 12+ spectators, three rows',
        A.length >= 12 && new Set(A.map((b) => b.y.toFixed(2))).size === 3)
    ok('#791 seats are seeded, not gridded — two stands differ',
        A.length !== B.length || A.some((b, i) => b.x !== B[i].x || b.c !== B[i].c))
    ok('#791 the crowd wears a kit, not one colour', new Set(A.map((b) => b.c)).size >= 4)
    ok('#791 a stand rebuilds identically — replay-safe crowds',
        JSON.stringify(crowdPlan(3)) === JSON.stringify(crowdPlan(3)))

    let hopMax = 0, allZero = true
    for (let t = 0; t < 3000; t++) {
        if (crowdHop(t, A[0], 0) !== 0) allZero = false
        hopMax = Math.max(hopMax, crowdHop(t, A[0], 1))
    }
    ok('#791 far up the face the seats stay still — hype 0 is seated', allZero)
    ok('#791 hype has hop in it, bounded by the crowd constant',
        hopMax > 0.08 && hopMax <= CROWD.hop + 1e-9)
    ok('#791 no two spectators land on the same beat', crowdHop(512, A[0], 1) !== crowdHop(512, A[1], 1))
    ok('#791 hype: full at the line, dead far up, monotone, symmetric through the finish',
        crowdHype(500, 520) === 1 && crowdHype(0, 520) === 0 &&
        crowdHype(520, 500) === crowdHype(500, 520) &&
        crowdHype(420, 500) > crowdHype(320, 500))
    {
        const fm = { rotation: { z: 0 }, scale: { x: 1 } }
        const cm = { position: { y: 0.91 }, rotation: { z: 0 } }
        const grp = {
            userData: {
                anim: {
                    flags: [{ m: fm, s: 120, phase: 0.4, baseZ: 0, baseS: 1 }],
                    crowd: [{ m: cm, y0: 0.91, b: crowdPlan(3)[0] }],
                },
            },
        }
        const n1 = animateDecor(grp, 1234, 1)
        const n2 = animateDecor(grp, 1290, 1)
        ok('#791 the frame animator drives both tag lists and counts them',
            n1 === 2 && n2 === 2 && (fm.rotation.z !== 0 || fm.scale.x !== 1) && cm.position.y >= 0.91)
        ok('#791 a world with no shelf attached degrades whole — zero touched',
            animateDecor({ userData: {} }, 10, 1) === 0)
    }
}

{ // #791 slice 12: the invert — a grabbed board rolled about its long axis
    const airInvert = (opts = {}) => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        Object.assign(p, { air: true, y: terrainY(g.course, p.s, p.x) + 8, vy: 1.5, spin: 0, flip: 0, grab: 0, over: false, invert: 0, invertSign: 1, press: opts.press || 0 })
        let t = 0
        while (p.air && t < 400) {
            if (opts.hold && t >= (opts.hold[0] || 0) && t < (opts.hold[1] ?? 400)) step(g, { grab: true, invert: true })
            else step(g, opts.press !== undefined ? {} : {})
            t++
        }
        return { g, p, e: g.events.find((ev) => (ev.type === 'land' || ev.type === 'crash') && ev.who === 0) }
    }
    const nike = airInvert({ hold: [0, 60] })
    ok('#791 a held grab+invert rolls the board and lands a named NIKE INVERT',
        nike.e && nike.e.type === 'land' && /NIKE INVERT/.test(nike.e.name) && nike.e.invert === 1)
    ok('#791 the invert pays its rotation (≥ 400)', nike.e && nike.e.pts >= 400)
    const solid = airInvert({ press: -0.9, hold: [0, 60] })
    ok('#791 steering left at the shove names the SOLID direction',
        solid.e && solid.e.type === 'land' && /SOLID INVERT/.test(solid.e.name) && solid.p.invertSign === -1)
    const half = airInvert({ hold: [0, 33] })   // 33 × 7° = 231° — past the escape hatch, short of the window
    ok('#791 a half-done invert eats it — invertCheck is law like flipCheck',
        half.e && half.e.type === 'crash' && half.p.tumble > 0)
    const nograb = (() => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        Object.assign(p, { air: true, y: terrainY(g.course, p.s, p.x) + 8, vy: 1.5, spin: 0, flip: 0, grab: 0, over: false, invert: 0 })
        let t = 0; while (p.air && t < 400) { step(g, { invert: true }); t++ }
        const e = g.events.find((ev) => ev.type === 'land')
        ok('#791 hands off the board, no invert: V alone never rolls it',
            p.invert === 0 && e && !/INVERT/.test(e.name))
        return e ? e.pts : 0
    })()
    ok('#791 the invert scores on top of the same air with hands off (Δ ≥ 400)',
        nike.e.pts - nograb >= 400)
    const invHash = () => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        Object.assign(p, { air: true, y: terrainY(g.course, p.s, p.x) + 8, vy: 1.5, spin: 0, flip: 0, grab: 0, over: false, invert: 0 })
        let t = 0; while (p.air && t < 400) { step(g, { grab: true, invert: true }); t++ }
        return stateHash(g)
    }
    ok('#791 the invert rolls identically on replay — and hashes apart from hands-off',
        invHash() === invHash() && invHash() !== stateHash((() => { const g = makeGame('race'); run(g, 181); clear(g); return g })()))
}

// ---- #894 analogue touch stick (Jon's #873 answer: use analogue) ----------
{
    ok('#894 tilt law: forward commits FRONT (2), back commits BACK (1), neutral nothing',
        flipDirFromTilt(-1) === 2 && flipDirFromTilt(1) === 1 && flipDirFromTilt(0) === 0)
    ok('#894 the flip commits at the threshold, not before',
        flipDirFromTilt(-(STICK_TILT.flip - 0.05)) === 0 && flipDirFromTilt(-STICK_TILT.flip) === 2 &&
        flipDirFromTilt(STICK_TILT.flip) === 1 && flipDirFromTilt(STICK_TILT.flip - 0.05) === 0)
    ok('#894 the law is odd-symmetric and saturates both ends',
        flipDirFromTilt(-0.77) === flipDirFromTilt(-1) && flipDirFromTilt(0.77) === flipDirFromTilt(1))
    ok('#894 body tilt splits tuck/scrub around a neutral band',
        bodyFromTilt(-0.9).tuck && !bodyFromTilt(-0.9).scrub &&
        bodyFromTilt(0.9).scrub && !bodyFromTilt(0.9).tuck &&
        !bodyFromTilt(-(STICK_TILT.body - 0.1)).tuck && !bodyFromTilt(0).scrub)
    // sim integration: the direction the tilt commits must reach the trick
    // ledger with the right sign — front rotates negative, back positive.
    const airFlipPeak = (dir) => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        Object.assign(p, { air: true, y: terrainY(g.course, p.s, p.x) + 8, vy: 1.5, spin: 0, flip: 0, grab: 0, over: false, invert: 0 })
        let peak = 0, t = 0
        while (p.air && t < 400) { step(g, { flip: dir }); if (p.air) peak = p.flip; t++ }
        return peak
    }
    const frontPeak = airFlipPeak(flipDirFromTilt(-0.9))
    const backPeak = airFlipPeak(flipDirFromTilt(0.9))
    ok('#894 a tilt-committed FLIP rotates the ledger FRONT, not back',
        frontPeak < -20 && backPeak > 20, `front ${frontPeak.toFixed(0)} back ${backPeak.toFixed(0)}`)
    const src = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#894 the pad mounts a physical stick (base + knob)',
        /data-ssx-stick="1"/.test(src) && /data-ssx-stick-knob="1"/.test(src))
    ok('#894 the discrete FRNT touch button is gone — tilt picks the direction',
        !src.includes("'FRNT', 'KeyC'") && /flipDirFromTilt\(tiltY\) \|\| 1 : 1/.test(src))
    ok('#894 stick depth outranks the canvas drag on the steer line',
        /steer: tiltActive \? tiltX : dragSteer !== null/.test(src))
    ok('#894 tilt reaches the body verbs beside the arrows',
        /bodyFromTilt\(tiltY\)\.tuck/.test(src) && /bodyFromTilt\(tiltY\)\.scrub/.test(src))
}

// #828 (Jon, pad + pause): source gates on the input layer of index.jsx —
// '?' pauses whatever layout delivers it (key === '?' needs no shiftKey; a
// non-US keyboard or synthesized event used to fall through to keys.add), and
// the physical stick rides the analog steer line beside the canvas drag.
{
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/SSX/index.jsx'), 'utf8')
    ok('#828 "?" pauses by key, not only shift+Slash (layout-proof pause)', /e\.key === '\?' \? 'Question'/.test(src))
    ok('#828 left stick analog steer: index.jsx reads padState.x on the steer line',
        /import \{ padState \}/.test(src) && /padState\.engaged \? padState\.x/.test(src))
}

// #8543 (phone landscape) then #9156 (scout slot a): the warmup lesson card
// is HUD furniture too — at 844x390 a painted slot put it over the banner and
// the SCORE/mode chips, and the 15% desktop slot sat ON the pop row at 720p
// and on the portrait phone (band bottom ~158px vs 108px / 127px), so the
// trick name painted through the instructor while the game teaches tricks.
// The law is now measured, not painted: a ResizeObserver on the top band
// carries its live bottom edge and the card rides 8px under it on every
// geometry; the pin keeps that path and the pre-measurement fallback (old
// compact anchor, then 15%) in one place, so neither leg can drift back alone.
{
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/SSX/index.jsx'), 'utf8')
    ok('#9156 the coach card anchors under the measured top-band bottom (ResizeObserver + 8px gap) with the pre-measurement compact anchor then 15% as fallback',
        /const ro = new ResizeObserver\(\(\) => setBandBottom\(el\.getBoundingClientRect\(\)\.bottom\)\)/.test(src) &&
        /top: bandBottom \? `\$\{bandBottom \+ 8\}px` : compact \? 'calc\(11rem \+ var\(--sat, 0px\)\)' : '15%'/.test(src) &&
        /ref=\{bandRef\}/.test(src))
}

// ---- #904 (Jon, phone): flips somersault front/back, inverts/carves roll ----
// The rig is root -> yaw -> roll (art.js); the board is built long-axis = local
// x, up = +y. A FRONT/BACK somersault swings the nose into the vertical plane of
// travel = a rotation about z; a board-roll (invert, rail-up carve) keeps the nose
// level and tips the deck edge-first = about x. The old code had these swapped, so
// committing a flip tipped the board left/right — Jon: "flips are around the wrong
// axes — left/right instead of front/back." These gates read the posed board's real
// world axes, so they go red if flip/invert ever trade places again.
{
    const q = new THREE.Quaternion()
    const nose = new THREE.Vector3()
    const up = new THREE.Vector3()
    const posed = (r) => {
        const rig = makeRider(0xffffff)
        rig.userData.yaw.rotation.set(0, 0, 0)
        poseRider(rig, r, 0)
        rig.updateMatrixWorld(true)
        const rot = rig.userData.roll.getWorldQuaternion(q)
        nose.set(1, 0, 0).applyQuaternion(rot)
        up.set(0, 1, 0).applyQuaternion(rot)
        return { noseY: nose.y, noseZ: nose.z, upZ: up.z }
    }
    const AIR = { tumble: 0, crouch: false, tuck: false, grab: false, grabKind: 0, steerSm: 0 }
    const f = posed({ ...AIR, air: true, flip: 90, invert: 0 })
    ok('#904 a flip pitches the nose into the vertical plane — a FRONT/BACK somersault about z',
        Math.abs(f.noseY) > 0.5 && Math.abs(f.noseZ) < 0.3)
    const iv = posed({ ...AIR, air: true, flip: 0, invert: 90 })
    ok('#904 an invert keeps the nose level and tips the deck on its edge — a board-roll about x',
        Math.abs(iv.noseY) < 0.15 && Math.abs(iv.upZ) > 0.5)
    const cv = posed({ ...AIR, air: false, flip: 0, invert: 0, steerSm: 1 })
    ok('#904 carving lifts a rail while the nose stays down the fall line — tilt about x',
        Math.abs(cv.noseY) < 0.1 && Math.abs(cv.upZ) > 0.1)
}
// #10660: the rig fit measures the body, not props. The mage's unskinned hat +
// cape stretched the fit box and shrank that whole rig to 0.58 while the
// field rode 0.71-0.80 — a half-size rider sunk between the bindings. This
// gate builds a body plus an oversized unskinned prop and reads the fit box.
{
    const rig = new THREE.Group()
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.4), new THREE.MeshBasicMaterial())
    body.isSkinnedMesh = true // a real pack body carries a skeleton; the flag is all the fit reads
    body.position.y = 0.9
    rig.add(body)
    const cape = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.0, 0.2), new THREE.MeshBasicMaterial())
    cape.position.y = 1.0
    rig.add(cape)
    const box = fitHeroBox(rig)
    ok('#10660 the rig fit measures skinned bodies, not unskinned props (mage hat/cape)',
        Math.abs(box.max.y - box.min.y - 1.8) < 0.01 && Math.abs(box.min.y) < 0.01)
}

// #1497: live trick naming — the screen must spell the trick WHILE it is
// being built, not only on landing. trickPreview is a pure mirror of
// evalTrick's naming block: same tables, same order, and a rotation names
// only once locked (spin past the 175° bank threshold; flip/invert inside
// the ±55° window the bail checks forgive) so the label never promises what
// landing won't pay.
{
    const R = (o) => ({ air: true, spin: 0, flip: 0, invert: 0, invertSign: 1, grab: 0, grabKind: 0, takeSpin: 0, over: false, ...o })
    ok('#1497 names nothing on the ground — the line belongs to the air',
        trickPreview(R({ air: false })) === '')
    ok('#1497 an unlocked jump reads plain AIR',
        trickPreview(R({ spin: 90, flip: 40 })) === 'AIR')
    ok('#1497 a spin names at its bank threshold (174° silent, 175° pays 180)',
        trickPreview(R({ spin: 174 })) === 'AIR' && trickPreview(R({ spin: 175 })) === '180')
    ok('#1497 spins count the ledger to the 1080 cap',
        trickPreview(R({ spin: 540 })) === '540' && trickPreview(R({ spin: -1080 })) === '1080' &&
        trickPreview(R({ spin: 1300 })) === '1080')
    ok('#1497 a grab names before the spin — METHOD 540, the evalTrick order',
        trickPreview(R({ spin: 540, grab: 1, grabKind: 2 })) === `${GRAB_NAMES[2]} 540`)
    ok('#1497 a half flip stays unnamed (200°) and locks inside the bail-forgiven window (330°)',
        trickPreview(R({ flip: 200 })) === 'AIR' && trickPreview(R({ flip: 330 })) === 'BACKFLIP AIR')
    ok('#1497 flip direction and doubles read live — FRONT and DOUBLE',
        trickPreview(R({ flip: -330 })) === 'FRONTFLIP AIR' &&
        trickPreview(R({ flip: 770 })) === 'DOUBLE BACKFLIP AIR')
    ok('#1497 inverts name by sign and count (after the grab), and a half roll (200°) stays silent',
        trickPreview(R({ invert: 400, grab: 1, grabKind: 2 })) === `${GRAB_NAMES[2]} NIKE INVERT AIR` &&
        trickPreview(R({ invert: -760, invertSign: -1, grab: 1, grabKind: 2 })) === `${GRAB_NAMES[2]} DOUBLE SOLID INVERT AIR` &&
        !trickPreview(R({ invert: 200, grab: 1 })).includes('INVERT'))
    ok('#1497 OVER heads the label while the meter still reads full',
        trickPreview(R({ over: true, spin: 360 })) === 'OVER!! 360')
    ok('#1497 a committed opposite spin previews REVERT (and only that)',
        trickPreview(R({ takeSpin: 1, spin: -420 })) === 'REVERT 360' &&
        !trickPreview(R({ takeSpin: 1, spin: -100 })).startsWith('REVERT') &&
        !trickPreview(R({ takeSpin: 1, spin: 420 })).startsWith('REVERT'))
    ok('#1497 the preview is pure — same ledger, same name',
        trickPreview(R({ spin: 720, grab: 1, grabKind: 5 })) === trickPreview(R({ spin: 720, grab: 1, grabKind: 5 })))
    const idx = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#1497 the HUD renders the live preview on the air line and the probe reports it',
        /trickPreview\(p\)/.test(idx) && /liveTrick:\s*trickPreview\(p\)/.test(idx) &&
        /h\.air\.textContent\s*=\s*named \? pv : 'A I R'/.test(idx))
}

// #1624 WATCH: while Y is on, the game feeds the human seat planner.decide —
// the cold witness line, the same one ssxcheck proves winnable. Riding it as
// the only input must carry the whole tournament on the seed: that is what the
// watcher sees, at real speed, in the real race.
{
    let allDone = true
    for (const seed of [0, 1, 2, 3, 4]) {
        const g = makeGame('race', seed)
        let t = 0
        while (!g.end && t < 400000) { step(g, decide(g, g.riders[0])); t++ }
        if (!g.end || g.heat !== 2 || !g.riders[0].finished) allDone = false
    }
    ok('#1624 the watch line (cold decide) rides five seeded tournaments to the flag', allDone)
    const g2 = makeGame('race', 3)
    const s0 = g2.riders[0].s
    step(g2, decide(g2, g2.riders[0]))
    ok('#1624 watch ticks idle through the start lights', g2.phase === 'count' && g2.riders[0].s === s0 && g2.tick === 1)
}

// ---- #7580: the race clock times the heat — fmtTime takes SECONDS ------------
{
    ok('#7580 fmtTime(0) reads 0:00.00', fmtTime(0) === '0:00.00')
    ok('#7580 fmtTime(5.84) reads 0:05.84', fmtTime(5.84) === '0:05.84')
    ok('#7580 fmtTime(60) rolls the minute', fmtTime(60) === '1:00.00')
    ok('#7580 fmtTime(65.3) reads 1:05.30', fmtTime(65.3) === '1:05.30')
    ok('#7580 fmtTime(90) reads 1:30.00', fmtTime(90) === '1:30.00')
    ok('#7580 fmtTime(3599.99) reads 59:59.99', fmtTime(3599.99) === '59:59.99')
    ok('#7580 fmtTime clamps negatives to 0:00.00', fmtTime(-3) === '0:00.00')
    // The HUD contract: the clock element is fed SECONDS (heatT ticks / 60) —
    // the old body read that input as ticks and swept seconds through the
    // hundredths field, so the clock never rolled a minute.
    const idx = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#7580 the HUD feeds fmtTime seconds (g.heatT / 60)', /fmtTime\(g\.heatT \/ 60\)/.test(idx))
    // The sim side: a minute of run ticks reads one minute on the clock.
    // (No-input input rides ~400 m in 60 s — the heat cannot reload inside the
    // gate, and heatT++ runs before any crash handling.)
    const g = makeGame('race')
    while (g.phase === 'count') step(g, {})
    run(g, 3600)
    ok('#7580 a minute of run ticks reads 1:00.00', g.heatT === 3600 && fmtTime(g.heatT / 60) === '1:00.00')
}

// ---- #8002 item 5: the warmup slope — the instructor's descent before heat 1 ----
{
    const g = makeGame('warmup', 0)
    ok('warmup: boots solo on the countdown', g.phase === 'count' && g.count === 180 && g.riders.length === 1 && g.riders[0].isP)
    const race = makeGame('race', 0)
    ok('warmup: the slope is the race course cut short', g.course.name === race.course.name && g.course.finish < race.course.finish && g.course.finish === Math.round(g.course.N * 0.4))
    ok('warmup: the rank law reads WARMUP — no field to place', rankLabel(g) === 'WARMUP')
    ok('warmup: the race itself is untouched', race.riders.length === 6 && race.course.finish === race.course.N - 4)
    while (g.phase === 'count') step(g, {})
    ok('warmup: the countdown releases to run', g.phase === 'run')
    // ride it out with the certified autopilot — the same one that proves the
    // race winnable; the warmup must end the way a player's does.
    let t = 0
    while (!g.end && t < 60000) { step(g, g.phase === 'run' ? decide(g, g.riders[0]) : {}); t++ }
    ok('warmup: the practice line ends the ride', g.end === 'warm' && g.why.startsWith('WARMUP COMPLETE'))
    ok('warmup: the instructor spoke on the slope', g.coached.carve === true && g.coached.line === true)
    ok('warmup: nothing is banked — no places, no standings, no books', g.standings.every((v) => v === 0) && (g.heatPlaces || []).length === 0 && !g.lastHeatPlace && g.totTricks === 0 && g.totCrashes === 0)
    // the warmEnd beat: 150 ticks of coast under the card, then the end.
    const g2 = makeGame('warmup', 0)
    while (g2.phase === 'count') step(g2, {})
    let t2 = 0
    while (g2.phase === 'run' && t2 < 60000) { step(g2, decide(g2, g2.riders[0])); t2++ }
    ok('warmup: the line switches to the warmEnd beat', g2.phase === 'warmEnd' && g2.heatT === 0 && g2.riders[0].finished)
    step(g2, {})
    for (let k = 0; k < 148; k++) step(g2, {})
    ok('warmup: the beat holds 150 ticks before the end', !g2.end && g2.heatT === 149)
    step(g2, {})
    ok('warmup: the beat ends into the warm end', g2.end === 'warm' && g2.heatT === 150)
}

// ---- #13546 scout round 43: the coach's air line quotes the sim's ledger,
// not the reversed pair. The ledger is the spec (sim.js flipName: r.flip < 0
// is FRONT, > 0 is BACK) and the input map agrees (KeyZ -> flip=1 -> positive
// -> BACK, KeyC -> flip=2 -> negative -> FRONT, index.jsx + sim.js flipRate).
// The desktop coach (g.touch false reads `text`) once taught "Z FRONT · C
// BACK" — the reverse — while the registry shoulders (L1 B-FLIP / R1 F-FLIP)
// and the ledger said the opposite, so a player following the banner pressed
// the wrong key for the flip they wanted. #8928 fixed the shoulders and the
// book but left this line; this pin keeps it from slipping back.
{
    const sim = readFileSync(join(SRC_DIR, 'games', 'SSX', 'sim.js'), 'utf8')
    ok('#13546 the coach air line names the flips in ledger order (Z BACK · C FRONT)',
        sim.includes('Z BACK FLIP · C FRONT FLIP') && !sim.includes('Z FRONT FLIP') && !sim.includes('C BACK FLIP'))
}

// ---- #8002 item 4: the rider roster — the pick rides, the stats are real ----
{
    // the table: eight original riders (#9024 — the cabinet wore eight),
    // three classes, modest multipliers. Seats are APPEND-ONLY: the saved
    // unlock book holds rider indices, so the first six never move.
    ok('roster: eight riders — the cabinet wore eight (#9024)',
        ROSTER.length === 8 && ROSTER.every((r) => r.name && r.klass) &&
        ROSTER.filter((r) => r.klass === 'ALLAROUND').length === 3 &&
        ROSTER.filter((r) => r.klass === 'FREESTYLER').length === 3 &&
        ROSTER.filter((r) => r.klass === 'DOWNHILLER').length === 2)
    ok('roster: one color per seat — the select swatch would crash on a hole',
        RIDER_COLORS.length === ROSTER.length && RIDER_COLORS.every((c) => Number.isInteger(c) && c > 0))
    ok('roster: the stats are modest multipliers',
        ROSTER.every((r) => ['top', 'spin', 'tuck'].every((k) => r.stats[k] >= 0.95 && r.stats[k] <= 1.08)))

    // the pick: the chosen card rides into the game, the default is unchanged
    const pick = makeGame('race', 0, 4)
    ok('pick: the chosen rider card rides the player seat', JSON.stringify(pick.riders[0].stats) === JSON.stringify(ROSTER[4].stats))
    ok('pick: the CPU seats keep the plain pace law', pick.riders.slice(1).every((r) => r.stats === null))
    const def = makeGame('race')
    ok('pick: the default seat is the neutral all-rounder', JSON.stringify(def.riders[0].stats) === JSON.stringify(ROSTER[0].stats) && ROSTER[0].stats.top === 1 && ROSTER[0].stats.spin === 1 && ROSTER[0].stats.tuck === 1)
    ok('pick: an out-of-range id falls back to the default', JSON.stringify(makeGame('race', 0, 99).riders[0].stats) === JSON.stringify(ROSTER[0].stats))
    ok('pick: the solo modes ride the card too', JSON.stringify(makeGame('freeride', 0, 2).riders[0].stats) === JSON.stringify(ROSTER[2].stats) && JSON.stringify(makeGame('warmup', 0, 3).riders[0].stats) === JSON.stringify(ROSTER[3].stats))
    ok('pick: the last two seats ride too (#9024)', JSON.stringify(makeGame('race', 0, 6).riders[0].stats) === JSON.stringify(ROSTER[6].stats) && JSON.stringify(makeGame('freeride', 0, 7).riders[0].stats) === JSON.stringify(ROSTER[7].stats))
    const kept = makeGame('race', 0, 4)
    loadHeat(kept, 1)
    ok('pick: the card survives the per-heat rebuild', JSON.stringify(kept.riders[0].stats) === JSON.stringify(ROSTER[4].stats))

    // the wiring, proven with extreme stats — the mechanism, not the table
    const tuckRun = (tuck) => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]; p.x = 0; p.v = 12
        p.stats = { top: 1, spin: 1, tuck }
        run(g, 90, { tuck: true })
        return p.v - 12
    }
    const gain3 = tuckRun(3), gain1 = tuckRun(1)
    // drag saturates near the top cap, so 3x push lands past 2x gain — the
    // unwired law would give the two runs the SAME gain (ratio 1.0)
    ok('stats: the tuck multiplier scales the aero push', gain3 > gain1 * 2 && gain3 > gain1 + 4)
    const spinRun = (spin) => {
        const g = makeGame('race'); run(g, 181); clear(g)
        const p = g.riders[0]
        p.x = 0; p.v = 20
        p.stats = { top: 1, spin, tuck: 1 }
        p.air = true; p.y = terrainY(g.course, p.s, p.x) + 3; p.vy = -1
        run(g, 16, { steer: 1 })
        return p.spin
    }
    const spin3 = spinRun(3), spin1 = spinRun(1)
    ok('stats: the spin multiplier scales the air rotation', spin3 > spin1 * 2 && spin1 > 0)
    // the top/flip wirings share the same `st` mechanism — pin the lines so a
    // refactor cannot silently drop them (the dynamic proofs above cover tuck+spin)
    const SIM_SRC = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'SSX', 'sim.js'), 'utf8')
    ok('stats: the pace law carries the top multiplier', SIM_SRC.includes('r.isP ? (st ? st.top : 1) : PACE'))
    ok('stats: the flip ledger carries the spin multiplier', SIM_SRC.includes('CFG.flipRate * (st ? st.spin : 1) * dt'))
}

// ---- #8002 item 4 stage 2: the unlock ladder — earned riders, pure laws ----
{
    // the table's half: three starters (one per class), five earned (#9024 —
    // the house's medal tiers open its last two), every earned seat named by
    // its gate and covered by a law
    ok('unlock: three starters, one per class',
        STARTERS.length === 3 && ['ALLAROUND', 'FREESTYLER', 'DOWNHILLER'].every((c) =>
            STARTERS.filter((i) => ROSTER[i].klass === c).length === 1))
    const earned = ROSTER.map((r, i) => (r.earn ? i : -1)).filter((i) => i >= 0)
    ok('unlock: five earned — every class earns one, the last two are the house tiers (#9024)',
        earned.length === 5 && ['ALLAROUND', 'FREESTYLER', 'DOWNHILLER'].every((c) =>
            earned.filter((i) => ROSTER[i].klass === c).length >= 1) &&
        earned.every((i) => typeof ROSTER[i].earn === 'string' && ROSTER[i].earn.length > 0))
    ok('unlock: every earned seat has exactly one law and every law names an earned seat',
        LAWS.length === earned.length && earned.every((i) => LAWS.filter((l) => l.rider === i).length === 1) &&
        LAWS.every((l) => earned.includes(l.rider)))

    // the laws themselves, read off the run's book exactly as the sim ends it
    ok('law: the mountain win opens MAC — and the podium it stands on',
        JSON.stringify(qualifies({ mode: 'race', end: 'win', place: 1 })) === JSON.stringify([1, 5]))
    ok('law: a circuit podium opens KAELI without the win',
        JSON.stringify(qualifies({ mode: 'race', end: 'lose', place: 2 })) === JSON.stringify([5]) &&
        JSON.stringify(qualifies({ mode: 'race', end: 'lose', place: 3 })) === JSON.stringify([5]))
    ok('law: P4 and below open nothing',
        qualifies({ mode: 'race', end: 'lose', place: 4 }).length === 0 &&
        qualifies({ mode: 'race', end: 'lose', place: 0 }).length === 0)
    ok('law: clearing the house opens SIG',
        JSON.stringify(qualifies({ mode: 'showoff', end: 'win', place: 0 })) === JSON.stringify([3]))
    ok('law: the house silver opens NOVA — and one point below it, only SIG (#9024)',
        JSON.stringify(qualifies({ mode: 'showoff', end: 'win', score: CFG.showoffTarget * 5 })) === JSON.stringify([3, 6]) &&
        JSON.stringify(qualifies({ mode: 'showoff', end: 'win', score: CFG.showoffTarget * 5 - 1 })) === JSON.stringify([3]))
    ok('law: the house gold opens the last seat — VEX (#9024)',
        JSON.stringify(qualifies({ mode: 'showoff', end: 'win', score: CFG.showoffTarget * 10 })) === JSON.stringify([3, 6, 7]))
    ok('law: the gates are the medal tiers the house already pays (#9002 ↔ #9024)',
        medalFor({ mode: 'showoff', end: 'win', score: CFG.showoffTarget * 5 }) === 'SILVER' &&
        medalFor({ mode: 'showoff', end: 'win', score: CFG.showoffTarget * 10 }) === 'GOLD')
    ok('law: the clock keeps it — nothing opens',
        qualifies({ mode: 'showoff', end: 'time', place: 0 }).length === 0)
    ok('law: warmup and freeride bank nothing, so they open no gate',
        qualifies({ mode: 'warmup', end: 'warm', place: 0 }).length === 0 &&
        qualifies({ mode: 'freeride', end: 'done', place: 0 }).length === 0)

    // persistence: a fresh device rides the starters; the saved book comes
    // back, drops junk seats, and never loses a starter
    ok('persist: a fresh device rides the starters',
        JSON.stringify(loadUnlocks()) === JSON.stringify(STARTERS))
    const stub = {
        store: {},
        getItem(k) { return Object.prototype.hasOwnProperty.call(this.store, k) ? this.store[k] : null },
        setItem(k, v) { this.store[k] = String(v) },
    }
    globalThis.localStorage = stub
    try {
        saveUnlocks([4, 1, 0, 2])
        ok('persist: the book round-trips, sorted', stub.store[UNLOCK_KEY] === JSON.stringify([0, 1, 2, 4]))
        ok('persist: the saved book comes back', JSON.stringify(loadUnlocks()) === JSON.stringify([0, 1, 2, 4]))
        stub.store[UNLOCK_KEY] = '[99, "x", 3]'
        ok('persist: junk seats drop, starters never leave',
            JSON.stringify(loadUnlocks()) === JSON.stringify([0, 2, 3, 4]))
        stub.store[UNLOCK_KEY] = '{not json'
        ok('persist: a corrupted book falls back to the starters',
            JSON.stringify(loadUnlocks()) === JSON.stringify(STARTERS))
    } finally {
        delete globalThis.localStorage
    }
}

// ---- #8455 boardercross contact — the pack is physical, not a procession ----
{
    ok('#8455 the contact knobs are exported and sane',
        CFG.contactS > 0 && CFG.contactS < 3 && CFG.contactX > 0 && CFG.contactX < 2 &&
        CFG.contactDrag > 0.5 && CFG.contactDrag < 1 && CFG.contactPop >= 0 && CFG.contactClose > 0 &&
        CFG.contactCd > 0 && CFG.contactGrace >= 0)

    // unit: two stacked boards push apart, the trailing rider pays the scrub
    const g = makeGame('race')
    run(g, 181) // countdown released
    clear(g)
    const a = g.riders[0], b = g.riders[1]
    a.s = 120; a.x = 0.1; a.air = false; a.tumble = false; a.v = 20
    b.s = 120.5; b.x = 0.1; b.air = false; b.tumble = false; b.v = 8 // b half a board ahead, a closing
    const vA = a.v
    contactPass(g)
    ok('#8455 stacked boards push apart laterally', Math.abs(a.x - b.x) > 0.4)
    ok('#8455 the push respects the piste walls', Math.abs(a.x) < WALL_X && Math.abs(b.x) < WALL_X)
    ok('#8455 the trailing rider scrubs speed into the bump', Math.abs(a.v - vA * CFG.contactDrag) < 1e-9)
    ok('#8455 a contact reads to the render as a contact', hasEv(g, 'contact'))

    // unit: airborne riders pass over the pack — no shove, no read
    clear(g)
    a.hitT = 0; b.hitT = 0
    a.air = true
    const xBefore = a.x, xb = b.x
    contactPass(g)
    ok('#8455 an airborne rider passes over the pack', a.x === xBefore && b.x === xb && !hasEv(g, 'contact'))
    a.air = false

    // unit: contact never crashes — competition, not failure
    clear(g)
    a.hitT = 0; b.hitT = 0
    const crashes0 = g.riders.map((r) => r.crashes)
    for (let i = 0; i < 6; i++) contactPass(g)
    ok('#8455 six shoves never crash a rider', g.riders.every((r, i2) => r.crashes === crashes0[i2] && !r.tumble))

    // unit: solo modes carry one rider — the pass is a no-op
    const solo = makeGame('freeride')
    const soloHash = stateHash(solo)
    contactPass(solo)
    ok('#8455 freeride (one rider) is untouched by the pass', stateHash(solo) === soloHash)

    // the live loop: a stacked field in step() separates and reads contact
    // (past the gun's grace, so the pass is live here)
    const g2 = makeGame('race')
    run(g2, 181 + CFG.contactGrace + 3)
    clear(g2)
    g2.riders[0].s = 140; g2.riders[0].x = 0; g2.riders[0].v = 30
    g2.riders[1].s = 140.5; g2.riders[1].x = 0.1; g2.riders[1].v = 10
    g2.riders[2].s = 141; g2.riders[2].x = -0.1; g2.riders[2].v = 10
    run(g2, 3)
    ok('#8455 step() separates the stacked pack', Math.abs(g2.riders[0].x - g2.riders[1].x) >= CFG.contactX - 1e-6)
    ok('#8455 step() reads the bump', hasEv(g2, 'contact'))

    // determinism: the pass is a pure function of the state, hash-replayable
    const g3 = makeGame('race')
    run(g3, 181)
    g3.riders[0].s = 150; g3.riders[0].x = 0.2; g3.riders[0].v = 25
    g3.riders[1].s = 150.5; g3.riders[1].x = -0.2; g3.riders[1].v = 5
    const h3 = stateHash(g3)
    const g4 = cloneGame(g3)
    contactPass(g3); contactPass(g4)
    ok('#8455 the pass is deterministic (same hash in, same hash out)', stateHash(g3) === stateHash(g4) && stateHash(g3) !== h3)
}

// #8544: the house crystals of the dusk basin — Showoff's multiplier layer.
// Authored into the measured flight corridor (zero RNG, byte-identical
// builds), brushed airborne (player only — the CPU traffic never spends or
// scores them), banked as SCORE only (the meter keeps the pre-crystal points
// — the #3901/revert law), and eaten by a crash.
{
    // -- the data: authored, tiered, deterministic, the basin's alone --
    const c2 = buildCourse(2)
    ok('#8544 the basin carries eight authored crystals in the three house tiers',
        c2.crystals.length === 8 && c2.crystals.every((cy) => [2, 3, 5].includes(cy.mult))
        && c2.crystals.filter((cy) => cy.mult === 5).length === 2
        && c2.crystals.every((cy) => cy.h > 1 && cy.h < 17))
    ok('#8544 the build is deterministic — no draw touches the seed stream',
        JSON.stringify(buildCourse(2).crystals) === JSON.stringify(c2.crystals))
    ok('#8544 the other mountains stay clean — crystals are the showoff layer of the basin alone',
        buildCourse(0).crystals.length === 0 && buildCourse(4).crystals.length === 0)

    // -- the brush: airborne, in the band, once per session, player only --
    const intoBand = (g, r, cy) => {
        r.air = true; r.airT = 0.4; r.vy = 0.5; r.spin = 540; r.flip = 0
        r.s = cy.s; r.x = cy.x
        r.y = terrainY(g.course, cy.s, cy.x) + cy.h
    }
    const brushRun = (mode, riderIdx) => {
        const g = makeGame('showoff')
        run(g, 181)
        g.mode = mode
        const cy = g.course.crystals[0]
        intoBand(g, g.riders[riderIdx], cy)
        const n0 = g.events.length
        step(g, {})
        return { g, cy, evs: g.events.slice(n0).filter((e) => e.type === 'crystal') }
    }
    {
        const { g, cy, evs } = brushRun('showoff', 0)
        ok('#8544 the airborne brush spends the gem and banks the tier on the rider',
            evs.length === 1 && evs[0].mult === 2 && cy.spent === true && g.riders[0].crys === 2)
        const n1 = g.events.length
        step(g, {})
        ok('#8544 one brush per session — the spent gem never fires twice',
            g.events.slice(n1).filter((e) => e.type === 'crystal').length === 0)
    }
    {
        const { g, cy, evs } = brushRun('showoff', 1)
        ok('#8544 the CPU traffic passes through — nothing spent, nothing scored',
            evs.length === 0 && cy.spent === false && g.riders[1].crys === 0)
    }
    {
        const { g, cy, evs } = brushRun('race', 0)
        ok('#8544 race mode on the same course data ignores the crystals entirely',
            evs.length === 0 && cy.spent === false)
    }

    // -- the bank: score times the tier, meter kept pre-crystal (#3901 law).
    // Paired falls — identical physics, the only difference is whether the gem
    // is already spent — so the ratio assertion is exact, not approximate.
    const fallRun = (preSpent) => {
        const g = makeGame('showoff')
        run(g, 181)
        const cy = g.course.crystals[0]
        if (preSpent) cy.spent = true
        intoBand(g, g.riders[0], cy)
        let t = 0
        while (g.riders[0].air && t < 400) { step(g, {}); t++ }
        return { g, cy, land: g.events.filter((e) => e.type === 'land').pop() }
    }
    {
        const a = fallRun(false)
        const b = fallRun(true)
        ok('#8544 the banked pay is the tier times the flat pay — and the flat pay is unchanged',
            a.land && b.land && a.land.pts === b.land.pts * 2 && a.land.crystal === 2 && b.land.crystal === undefined)
        ok('#8544 the meter keeps the PRE-crystal points — the boost economy stays the trick economy',
            Math.abs(a.g.riders[0].meter - b.g.riders[0].meter) < 1e-9 && a.g.riders[0].score > b.g.riders[0].score)
        ok('#8544 the bank consumed the crystal — the next airtime starts clean',
            a.g.riders[0].crys === 0 && a.g.course.crystals[0].spent === true)
    }
    {
        // a crash eats it: half a flip after the brush bails, pays nothing
        const g = makeGame('showoff')
        run(g, 181)
        const cy = g.course.crystals[0]
        const r = g.riders[0]
        intoBand(g, r, cy)
        r.crys = 5
        r.flip = 200   // half-done: the bail check eats the trick — and the gem with it
        let t = 0
        while (r.air && t < 400) { step(g, {}); t++ }
        ok('#8544 a crash eats the crystal — the multiplier rides a trick that must land',
            r.score === 0 && r.crys === 0 && g.events.some((e) => e.type === 'crash')
            && !g.events.some((e) => e.type === 'land'))
    }

    // -- the preview says what landing will pay (#1497's law) --
    {
        const P = (o) => ({ air: true, spin: 0, flip: 0, invert: 0, invertSign: 1, grab: 0, grabKind: 0, takeSpin: 0, over: false, ...o })
        ok('#8544 the preview rides the banked gem — ×3 on the label, nothing without one',
            trickPreview(P({ spin: 540, crys: 3 })) === '540 ×3' && trickPreview(P({ spin: 540 })) === '540')
    }

    // -- the real line: the autopilot's own showoff run brushes the corridor --
    {
        const so = autopilot(makeGame('showoff'))
        ok('#8544 PROVEN: the natural line brushes the corridor — crystals are targets, not decoration',
            so.end === 'win' && so.events.filter((e) => e.type === 'crystal').length >= 4)
    }

    // -- the art pass: gems at their perches, the tier ladder, the spent pop --
    {
        const co = buildCourse(2)
        const grp = buildCrystals(co)
        const gems = grp.userData.gems
        ok('#8544 one holder per authored gem, in the tier colour, at its authored perch',
            gems.length === co.crystals.length && gems.length === 8 && gems.every((gm, i) => {
                const cy = co.crystals[i]
                const p = slopePos(co, cy.s, cy.x)
                return Math.abs(gm.holder.position.x - p.x) < 1e-6
                    && Math.abs(gm.holder.position.y - (p.y + cy.h)) < 1e-6
                    && Math.abs(gm.holder.position.z - p.z) < 1e-6
                    && gm.gem.material.color.getHex() === CRYSTAL_TIERS[cy.mult].color
            }))
        ok('#8544 the mountains without a basin carry no gems — buildCrystals stays honest',
            buildCrystals(buildCourse(0)).userData.gems.length === 0)
        ok('#8544 the tier table is the basins ladder — three tiers, colours distinct, chimes ascending',
            Object.keys(CRYSTAL_TIERS).map(Number).join() === '2,3,5'
            && new Set([2, 3, 5].map((m) => CRYSTAL_TIERS[m].color)).size === 3
            && CRYSTAL_TIERS[2].tone < CRYSTAL_TIERS[3].tone && CRYSTAL_TIERS[3].tone < CRYSTAL_TIERS[5].tone)
    }
    {
        const co = buildCourse(2)
        const gems = buildCrystals(co).userData.gems
        const gm = gems[0]
        animateCrystals(gems, 500)
        ok('#8544 the gem life is a pure function of the tick — spin, bob, a restore replays the pose',
            gm.gem.rotation.y === 500 * 0.05 + gm.phase
            && Math.abs(gm.holder.position.y - (gm.baseY + Math.sin(500 * 0.03 + gm.phase) * 0.2)) < 1e-9)
        gm.cy.spent = true
        for (let t = 501; t <= 520; t++) animateCrystals(gems, t)
        ok('#8544 a spent gem flares and folds — then it is gone, while the untouched ones keep spinning',
            gm.holder.visible === false && gm.holder.scale.x === 0
            && gems[1].holder.visible === true && gems[1].gem.rotation.y === 520 * 0.05 + gems[1].phase)
    }
}

// #8922 (scout, lane e 2026-12-19): the play HUD's chrome reads in one theme
// and vanishes in the other. The right-column chips carried NO text colour —
// they inherited the page default (black) over bg-black/45 glass, which only
// read because /45 composited to a mid-grey over day snow; over night snow the
// same glass composites to near-black (pinned crop mean luma 13.9) and
// speed/place/clock disappeared. The trick-meter caption was the mirror image:
// light text on bare snow, ~2:1 over day snow. The house chrome language is
// /60 glass + light text (select cards, result sheets). These gates read the
// markup, so either failure mode — an inherited dark text colour, or glass too
// thin to carry light text over either snow — goes red.
{
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/games/SSX/index.jsx'), 'utf8')
    const chipLines = src.split('\n').filter(
        (l) => /data-hud="(score|heat|rank|clock|speed)"/.test(l) && /bg-black\//.test(l))
    ok('#8922 every play-HUD chip carries /60-or-darker glass (thin glass cannot carry light text over day snow OR night snow)',
        chipLines.length >= 7 && chipLines.every((l) => /bg-black\/[6-9][0-9](?![0-9])/.test(l)))
    ok('#8922 every play-HUD chip sets its own light text colour — none inherits the page default (black text vanishes at night)',
        chipLines.every((l) => /text-(cyan|yellow|orange|fuchsia)-(50|100|200|300)/.test(l)))
    ok('#8922 the trick-meter caption rides glass with light text (it was light-on-bare-snow)',
        /inline-block bg-black\/[6-9][0-9](?![0-9])[^"]*text-cyan-100">TRICK METER/.test(src))
}

// ---- 10. #9022 couch 2P: two humans, one keyboard, honest books --------------
{
    // boots: the toggle seats exactly two humans and nobody else
    const g2 = makeGame('race', 0, 0, { twoP: true })
    ok('#9022 twoP seats exactly two humans', g2.twoP === true && g2.riders.filter((r) => r.isP).length === 2)
    ok('#9022 seat 0 is YOU, seat 1 is P2 — never two YOUs', g2.riders[0].name === 'YOU' && g2.riders[1].name === 'P2')
    ok("#9022 P2 rides the next roster card after P1's pick", g2.riders[1].stats === ROSTER[1].stats && g2.riders[0].stats === ROSTER[0].stats)
    ok('#9022 both human seats start on the grid (gridBack 2)', g2.riders[0].s === -14 && g2.riders[1].s === -14)
    ok('#9022 the CPUs keep the field law', g2.riders.slice(2).every((r) => !r.isP))
    ok('#9022 warmup stays solo — the toggle cannot seat two on the practice line',
        makeGame('warmup', 0, 0, { twoP: true }).twoP === false)
    ok('#9022 solo default is untouched', makeGame('race').twoP === false && makeGame('race').riders.filter((r) => r.isP).length === 1)
    ok('#9022 the 2P books exist as parallel columns',
        g2.totTricks2 === 0 && g2.totCrashes2 === 0 && Array.isArray(g2.heatPlaces2) && g2.place2 === 0 && g2.end2 === null)

    // the heat-end law: P1's line waits on P2's
    const race = makeGame('race', 0, 0, { twoP: true })
    run(race, 181)
    const finS = race.course.finish * DS
    race.riders[0].s = finS + 1
    step(race, {}, {})
    ok('#9022 P1 alone at the line does NOT open the ride-out', race.phase === 'run' && race.riders[0].finished && !race.riders[1].finished)
    ok("#9022 P1's finish books the P1 column only", race.heatPlaces[0] >= 1 && !race.heatPlaces2[0])
    race.riders[1].s = finS + 1
    step(race, {}, {})
    ok('#9022 when BOTH seats cross, the heat ends for the whole field', race.phase === 'heatEnd' && race.riders[1].finished)
    ok("#9022 P2's finish books the P2 column", race.heatPlaces2[0] >= 1 && race.heatTimes2[0] > 0)
    // solo flips on the first human line — byte-identical law
    const solo = makeGame('race')
    run(solo, 181)
    solo.riders[0].s = solo.course.finish * DS + 1
    step(solo, {})
    ok('#9022 solo still flips the phase on the first line', solo.phase === 'heatEnd')

    // both seats ride a full tournament under the CPU brain
    const ap2 = (g, maxT = 400000) => {
        let t = 0
        while (!g.end && t < maxT) {
            const riding = g.phase === 'run'
            step(g, riding ? decide(g, g.riders[0]) : {}, riding ? decide(g, g.riders[1]) : {})
            t++
        }
        return g
    }
    const full = ap2(makeGame('race', 0, 0, { twoP: true }))
    ok('#9022 the 2P tournament runs to its end', full.end === 'win' || full.end === 'lose')
    ok('#9022 both seats finish all three heats', full.heatPlaces.length === 3 && full.heatPlaces2.length === 3)
    ok("#9022 both seats' trick books bank", full.totTricks > 0 && full.totTricks2 > 0)
    ok("#9022 P1's place reads the CPUs only (1..5 among four)", full.place >= 1 && full.place <= 5)
    ok('#9022 P2 gets its own place and verdict', full.place2 >= 1 && full.place2 <= 5 && (full.end2 === 'win' || full.end2 === 'lose'))

    // freeride 2P: the first to the line ends the session and books BY SEAT
    const fr = makeGame('freeride', 0, 0, { twoP: true })
    ok('#9022 freeride 2P seats both humans, no field', fr.riders.length === 2 && fr.riders.every((r) => r.isP))
    run(fr, 181)
    fr.riders[0].tricksLanded = 3
    fr.riders[1].tricksLanded = 7
    fr.riders[1].s = fr.course.finish * DS + 1 // P2 first to the line
    step(fr, {}, {})
    ok('#9022 P2 first to the line still ends the freeride session', fr.end === 'done')
    ok('#9022 freeride books BY SEAT INDEX, not by finisher', fr.totTricks === 3 && fr.totTricks2 === 7)

    // showoff 2P: the house falls if EITHER seat beats the target
    const so2 = makeGame('showoff', 0, 0, { twoP: true })
    ok('#9022 showoff 2P seats both humans', so2.riders[0].isP && so2.riders[1].isP && so2.riders[1].name === 'P2')
    run(so2, 181)
    so2.showoffLeft = 1 / 60
    so2.riders[0].score = 0
    so2.riders[1].score = CFG.showoffTarget + 10
    so2.riders[1].tricksLanded = 5
    step(so2, {}, {})
    ok('#9022 P2 beating the house wins the 2P showoff', so2.end === 'win')
    ok("#9022 showoff 2P banks both seats' totals", so2.totTricks2 === 5 && so2.totTricks === 0)
    // ...and the gate never leaks into solo: a high CPU score is not a win
    const so1 = makeGame('showoff')
    run(so1, 181)
    so1.showoffLeft = 1 / 60
    so1.riders[0].score = 0
    so1.riders[1].score = CFG.showoffTarget + 10
    step(so1, {})
    ok("#9022 solo showoff ignores the field's score — the gate holds", so1.end === 'time' && so1.totTricks2 === 0)

    // hash law: the flag rides the hash, solo hashes stay as pinned
    const hSolo = stateHash(makeGame('race'))
    const h2p = stateHash(makeGame('race', 0, 0, { twoP: true }))
    ok('#9022 the 2P flag rides the state hash', hSolo !== h2p)
    const ra = makeGame('race', 0, 0, { twoP: true })
    const rb = makeGame('race', 0, 0, { twoP: true })
    let ha = '', hb = ''
    for (let i = 0; i < 600; i++) {
        step(ra, { steer: 1 }, { steer: -1 })
        step(rb, { steer: 1 }, { steer: -1 })
        if (i % 100 === 0) { ha += stateHash(ra); hb += stateHash(rb) }
    }
    ok('#9022 2P replay is hash-for-hash identical', ha === hb && ha.length > 0)

    // rankLabel: the seat picks the mirror, solo string unchanged
    const rg = makeGame('race', 0, 0, { twoP: true })
    rg.riders[0].place = 3
    rg.riders[1].place = 5
    ok('#9022 rankLabel(g) is the seat-0 string', rankLabel(rg) === 'P3/6')
    ok('#9022 rankLabel(g, 1) reads seat 2', rankLabel(rg, 1) === 'P5/6')
    ok('#9022 solo rankLabel is byte-identical to before', rankLabel(makeGame('race')) === 'P1/6')
}

// ---- #9023: the secret venues — earned spines that ride past the rotation ----
{
    // the shelf: two venues, past the six rotation mountains, one mode each
    ok('#9023 two secret venues exist past the rotation',
        SECRET_COUNT === 2 && ALL_COURSES === COURSE_COUNT + 2)
    const pipe = venueById('pipe'), untracked = venueById('untracked')
    ok('#9023 each venue demands exactly one mode', pipe.mode === 'showoff' && untracked.mode === 'freeride')
    ok('#9023 an unknown id is not a venue', venueById('junk') === null && venueCourseIdx('junk') === -1)
    ok('#9023 the venue slots sit past the rotation',
        venueCourseIdx('pipe') === COURSE_COUNT && venueCourseIdx('untracked') === COURSE_COUNT + 1)

    // the rotation never sees them: tournament() wraps at COURSE_COUNT
    ok('#9023 tournament() never returns a secret slot',
        [0, 1, 2, 3, 7, 99, 12345].every((sd) => tournament(sd).every((i) => i >= 0 && i < COURSE_COUNT)))
    ok('#9023 buildCourse builds the venues by name, keeping the raw idx',
        buildCourse(COURSE_COUNT).name === 'PIPE DREAM' && buildCourse(COURSE_COUNT).idx === COURSE_COUNT &&
        buildCourse(COURSE_COUNT + 1).name === 'UNTRACKED' && buildCourse(COURSE_COUNT + 1).idx === COURSE_COUNT + 1)
    ok('#9023 the venue spines are mountains like any other',
        buildCourse(COURSE_COUNT).N > 0 && buildCourse(COURSE_COUNT + 1).N > 0 &&
        buildCourse(COURSE_COUNT).finish > 0 && buildCourse(COURSE_COUNT + 1).finish > 0)

    // the sim's mode law: a venue rides in the mode it demands; anything
    // else is ignored and the game is the pre-venue build
    const pg = makeGame('showoff', 0, 0, { venue: 'pipe' })
    ok('#9023 showoff + pipe rides PIPE DREAM on its own slot',
        pg.venue === 'pipe' && pg.course.name === 'PIPE DREAM' && pg.course.idx === COURSE_COUNT)
    const ug = makeGame('freeride', 0, 0, { venue: 'untracked' })
    ok('#9023 freeride + untracked rides UNTRACKED on its own slot',
        ug.venue === 'untracked' && ug.course.name === 'UNTRACKED' && ug.course.idx === COURSE_COUNT + 1)
    const mg = makeGame('freeride', 0, 0, { venue: 'pipe' })
    ok('#9023 a mode mismatch is ignored — the rotation ride stands',
        mg.venue === null && mg.course.name === buildCourse(tournament(0)[0]).name)
    const jg = makeGame('showoff', 0, 0, { venue: 'junk' })
    ok('#9023 an unknown venue is ignored — the showoff default stands',
        jg.venue === null && jg.course.name === buildCourse(2).name)
    const ng = makeGame('showoff', 0, 0)
    ok('#9023 no venue is the pre-venue showoff', ng.venue === null && ng.course.name === buildCourse(2).name)

    // hash law: the venue rides the hash; the solo rotation hashes stay put
    const hPipe = stateHash(makeGame('showoff', 0, 0, { venue: 'pipe' }))
    const hSo = stateHash(makeGame('showoff', 0, 0))
    ok('#9023 the venue flag rides the state hash', hPipe !== hSo)
    const ha = makeGame('showoff', 0, 0, { venue: 'pipe' })
    const hb = makeGame('showoff', 0, 0, { venue: 'pipe' })
    let h1 = '', h2 = ''
    for (let i = 0; i < 600; i++) {
        step(ha, { steer: 1 }); step(hb, { steer: 1 })
        if (i % 100 === 0) { h1 += stateHash(ha); h2 += stateHash(hb) }
    }
    ok('#9023 venue replay is hash-for-hash identical', h1 === h2 && h1.length > 0)

    // the laws, pure: one showoff win opens PIPE DREAM, one banked freeride
    // opens UNTRACKED; nothing else opens anything
    ok('#9023 law: a showoff win opens PIPE DREAM',
        JSON.stringify(qualifiesVenues({ mode: 'showoff', end: 'win' })) === JSON.stringify(['pipe']))
    ok('#9023 law: a finished freeride opens UNTRACKED',
        JSON.stringify(qualifiesVenues({ mode: 'freeride', end: 'done' })) === JSON.stringify(['untracked']))
    ok('#9023 law: a showoff timeout, a race, a warmup, an empty book open nothing',
        qualifiesVenues({ mode: 'showoff', end: 'time' }).length === 0 &&
        qualifiesVenues({ mode: 'race', end: 'win' }).length === 0 &&
        qualifiesVenues({ mode: 'warmup', end: 'warm' }).length === 0 &&
        qualifiesVenues({}).length === 0)

    // persistence: both venues locked on a fresh device; the book round-trips
    // and drops stale ids, the way the rider ladder's does
    ok('#9023 persist: a fresh device has no venues', JSON.stringify(loadVenues()) === '[]')
    const stub = {
        store: {},
        getItem(k) { return Object.prototype.hasOwnProperty.call(this.store, k) ? this.store[k] : null },
        setItem(k, v) { this.store[k] = String(v) },
    }
    globalThis.localStorage = stub
    try {
        saveVenues(['untracked', 'pipe', 'pipe'])
        ok('#9023 persist: the book round-trips, deduped', stub.store[VENUE_KEY] === JSON.stringify(['untracked', 'pipe']))
        ok('#9023 persist: the saved book comes back', JSON.stringify(loadVenues()) === JSON.stringify(['untracked', 'pipe']))
        stub.store[VENUE_KEY] = '["pipe", "junk", 42]'
        ok('#9023 persist: a stale id drops, the real one stays', JSON.stringify(loadVenues()) === JSON.stringify(['pipe']))
        stub.store[VENUE_KEY] = '{not json'
        ok('#9023 persist: a corrupted book falls back to locked', JSON.stringify(loadVenues()) === '[]')
    } finally {
        delete globalThis.localStorage
    }

    // the rides: the autopilot clears the house on PIPE DREAM (and brushes
    // every crystal on the measured corridors) and banks the freeride on
    // UNTRACKED — the laws' proof rides, the same autopilot the gates use
    const ps = makeGame('showoff', 0, 0, { venue: 'pipe' })
    autopilot(ps)
    ok('#9023 PIPE DREAM is winnable — the autopilot beats the house',
        ps.end === 'win' && ps.riders[0].score > CFG.showoffTarget)
    ok('#9023 the venue showoff brushes its crystals — all four, every ride',
        ps.course.crystals.length === 4 && ps.course.crystals.every((cy) => cy.spent))
    const uf = makeGame('freeride', 0, 0, { venue: 'untracked' })
    autopilot(uf)
    ok('#9023 UNTRACKED banks the freeride — the line ends the ride',
        uf.end === 'done' && uf.why.startsWith('FREERIDE DONE') && uf.riders[0].finished)
    // the book law reads the ride's own result — the wins above open their gates
    ok('#9023 the PIPE DREAM ride opens its own gate', qualifiesVenues({ mode: ps.mode, end: ps.end }).includes('pipe'))
    ok('#9023 the UNTRACKED ride opens its own gate', qualifiesVenues({ mode: uf.mode, end: uf.end }).includes('untracked'))

    // 2P rides the venue too — both seats on the same secret mountain
    const p2 = makeGame('showoff', 0, 0, { twoP: true, venue: 'pipe' })
    ok('#9023 2P showoff rides the venue', p2.venue === 'pipe' && p2.twoP && p2.course.name === 'PIPE DREAM')
    const f2 = makeGame('freeride', 0, 0, { twoP: true, venue: 'untracked' })
    ok('#9023 2P freeride rides the venue', f2.venue === 'untracked' && f2.twoP && f2.course.name === 'UNTRACKED' && f2.riders.length === 2)

    // the race never rides a venue, whatever the book says
    const rg = makeGame('race', 0, 0, { venue: 'pipe' })
    ok('#9023 the race ignores every venue — the tournament stands',
        rg.venue === null && rg.course.name === buildCourse(tournament(0)[0]).name)
}

{ // #9170: the watch-exit gate law — one owner, and the WATCH tap seats the
    // prover on a multi-screen boot. The attract card's WATCH (Space then Y,
    // the #1656 tap) lands its Y on the select grid on SSX; the select branch
    // arms the prover and confirms in the same beat, startPlay consumes the
    // arm once (a session starts cold, a ride seats watched), and the
    // warmup→race chain — this session's hand-off — keeps the prover seated.
    // The gate law itself: React `screen` owns the HUD wrapper's opacity AND
    // the attract card's mount, and over → attract is held 900 ms on BOTH the
    // key and the pointer paths, so the 300 ms crossfade can never meet chips.
    const src = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    const selArm = src.match(/if \(sc === 'select'\) \{([\s\S]{0,2600}?)\n            \}/)
    ok('#9170 the select branch arms the prover on the watch key and confirms in the same beat',
        !!selArm && /isWatchKey\(e\)\) \{ armWatchRef\.current = true; confirmSelRef\.current\?\.\(\); return \}/.test(selArm[1]))
    ok('#9170 startPlay consumes the watch arm once — a ride seats watched, a session starts cold',
        /const armed = armWatchRef\.current\n            armWatchRef\.current = false\n            watchingRef\.current = armed\n            setWatching\(armed\)\n            if \(armed\) playWatchStart\(\)/.test(src))
    const chain = src.match(/if \(g\.end === 'warm' && g\.mode === 'warmup' && screenRef\.current === 'play'\) \{([\s\S]{0,500}?)\n            \}/)
    ok('#9170 the warmup→race chain keeps the prover seated across the session hand-off',
        !!chain && /const w = watchingRef\.current\n                startPlay\('race'\)\n                if \(w\) \{ watchingRef\.current = true; setWatching\(true\) \}/.test(chain[1]))
    ok('#9170 one owner for the gate: `screen` drives the HUD opacity AND the attract mount, and over→attract is held 900 ms on both paths',
        /const play = screen === 'play'/.test(src) &&
        /transition-opacity duration-300 \$\{play \? 'opacity-100' : 'opacity-0'\}/.test(src) &&
        /\{screen === 'attract' && !\(netUi && netUi\.role\) && \(/.test(src) &&
        /if \(performance\.now\(\) - overAt < 900\) return/.test(src) &&
        /sc === 'over' && performance\.now\(\) - overAt > 900/.test(src))
}

{ // #9288: the gun drop-in — two wounds, two laws. (1) The BAIL! at the gun
    // was the warmup's rock-crash callout riding across the warmup→race
    // hand-off: startPlay must clear the strip, and the hold must count SIM
    // TICKS (in doSim), not frames — a slow frame pace stretched 90 ticks
    // into seconds and spilled the pop past the count into the run (the
    // scout's 1-in-3: the crash was deterministic, its visibility was not).
    // (2) The "pin at x = -0.50 (the left wall edge)" was never a pin:
    // WALL_X is ±1.75, the wall is a release valve (clamp, then crash —
    // never sticky), and the freeze windows that do exist are the lateral
    // law under zero steer — curve≈0 segments freeze x, bounded and
    // self-recovering. The gates: source pins on both fix sites, plus the
    // sim-side proofs that the gun never crashes on zero input and the wall
    // is never occupied by a live rider.
    const jsx = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    const startPlay = jsx.match(/const startPlay = \(mode, venue\) => \{([\s\S]*?)\n        \}/)
    ok('#9288 startPlay clears the callout strip — a warmup BAIL! can never ride into the race count and gun',
        !!startPlay && /pop = ''; popT = 0; popCol = ''/.test(startPlay[1]))
    const doSim = jsx.match(/const doSim = \(\) => \{([\s\S]*?)\n            const p = g\.riders\[0\]/)
    ok('#9288 the callout hold ticks with the sim (doSim), exactly once — 90 ticks at any frame pacing',
        !!doSim && /if \(popT > 0\) popT--/.test(doSim[1]) && (jsx.match(/popT--/g) || []).length === 1)
    let gunClean = true, nearWallZero = false
    for (const seed of [0, 1, 2, 3]) {
        const g = makeGame('race', seed, 0)
        for (let t = 0; t < 1400 && !g.end; t++) {
            step(g, {}, {})
            const p = g.riders[0]
            if (g.runT <= 600 && (p.crashes > 0 || p.tumble > 0)) gunClean = false
            if (Math.abs(p.x) >= WALL_X - 0.13) nearWallZero = true
        }
    }
    ok('#9288 the gun never BAILs on zero input — seeds 0-3 ride clean through the launch window', gunClean)
    ok('#9288 zero-input drift never reaches the wall edge — the freeze windows are mid-course straight law', !nearWallZero)
    const gw = makeGame('race', 0, 0)
    let wallEvents = 0, occupied = false, maxAbsX = 0
    for (let t = 0; t < 2500 && !gw.end; t++) {
        step(gw, { steer: 1 }, {})
        for (const e of gw.events) if (e.type === 'crash' && e.what === 'wall') wallEvents++
        gw.events.length = 0
        const p = gw.riders[0]
        maxAbsX = Math.max(maxAbsX, Math.abs(p.x))
        if (p.tumble === 0 && Math.abs(p.x) >= WALL_X) occupied = true
    }
    ok('#9288 the wall always crashes, never pins — steer-in fires wall crashes and no live rider occupies the edge',
        wallEvents >= 1 && !occupied && maxAbsX <= WALL_X)
}

// ---- #7294 scout round 8: the wipeout callout names the hazard -----------
{
    // The sim's crash() call sites emit exactly these `what` values: gap
    // (crevasse span), rock (second contact), tree/rock via ob.kind, wall
    // (valley wall), bail (a half-finished trick landing) and miss (the
    // seeded CPU washout — the player is exempt). Every one a PLAYER can eat
    // must read as the hazard's name on the pop strip, not a blanket BAIL!.
    const named = { gap: 'CREVASS!', tree: 'TREE!', rock: 'ROCK!', wall: 'WALL!' }
    for (const [what, word] of Object.entries(named)) {
        ok(`#9820 crashCallout('${what}') names the hazard`, crashCallout(what) === word, crashCallout(what))
    }
    ok('#9820 crashCallout keeps BAIL! for what is actually a bail', crashCallout('bail') === 'BAIL!')
    ok('#9820 crashCallout falls back to BAIL! on unknown or missing', crashCallout('nope') === 'BAIL!' && crashCallout(undefined) === 'BAIL!')
    // and a LIVE crash event carries the hazard the table reads
    const g = makeGame('race', 0, 0)
    run(g, 181)
    let liveNamed = false
    for (let t = 0; t < 2500 && !liveNamed; t++) {
        step(g, { steer: 1 }, {})
        for (const e of g.events) if (e.type === 'crash' && crashCallout(e.what) !== 'BAIL!') liveNamed = true
        g.events.length = 0
    }
    ok('#9820 a live crash event names its hazard through the table', liveNamed)
}

// ---- #9860: the streak ink law — a day ride must SEE its speed cue ----
{
    const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    const day = streakInk('day')
    const night = streakInk('night')
    const dusk = streakInk('dusk')
    ok('#9860 day streak ink is dark and non-additive (contrast over the white slope)',
        !day.additive && luma(day.rgb) < 0.45, JSON.stringify(day))
    ok('#9860 day streak ink carries a bigger sprite than the night glow', day.size > night.size)
    ok('#9860 night/dusk streak ink stays the additive pale glow (white ink, the sprite passes through)',
        night.additive && dusk.additive && luma(night.rgb) > 0.9 && luma(dusk.rgb) > 0.9,
        JSON.stringify([night, dusk]))
    // the paint path seats the ink where the theme swaps (the streak field
    // rides the camera, so a course swap never rebuilds it) — #10414: every
    // seat's field re-inks, in the per-seat loop
    const src = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    const at = src.indexOf('const setCourseVisuals')
    const body = at < 0 ? '' : src.slice(at, at + 6000)
    ok('#9860 setCourseVisuals re-inks the streak material per theme',
        body.includes('streakInk(g.course.theme)')
        && body.includes('for (const st of streaks)')
        && body.includes('st.line.material.blending')
        && body.includes('st.line.material.color.setRGB'))
}

// ---- #10545: the plain race tuck must SEE its speed cue -------------------
{
    // Round 20's frames (tuck 80 vs topspeed 102): the dominant heat state —
    // a plain tuck at 100-115 km/h — rode the old /35 ramp with no floor
    // (K 0.3-0.7), so the cue arrived only under boost (+0.55) or a chute
    // (+0.85), and the world-unit half-width left the far field a 1px
    // hairline: the day tuck streamed nothing past the camera and the hill
    // read slow. The law now opens at 0.45 above 90 and ramps /40; the
    // half-width rides |z| so every ribbon keeps one apparent screen weight.
    const k95 = speedStreakK(95, false, false)
    const k102 = speedStreakK(102, false, false)
    const k110 = speedStreakK(110, false, false)
    ok('#10545 a plain tuck at 95 km/h reads (target opacity >= 0.45)',
        Math.min(0.8, k95 * 0.85) >= 0.45, String(k95))
    ok('#10545 a plain tuck at 102 km/h reads strongly (target >= 0.6)',
        Math.min(0.8, k102 * 0.85) >= 0.6, String(k102))
    ok('#10545 the plain tuck still lifts with speed (95 < 102 < 110)',
        k95 < k102 && k102 < k110)
    ok('#10545 under 90 the law stays dead exactly as #911 seated it',
        speedStreakK(89, false, false) === 0 && speedStreakK(60, false, false) === 0)
    ok('#10545 the boost and chute terms ride on top unchanged',
        speedStreakK(60, false, true) === 0.85 && speedStreakK(70, true, false) === 0.55)
    ok('#10545 boost lifts a mid-speed ride into the cue',
        speedStreakK(75, true, false) > speedStreakK(75, false, false) + 0.5)
    // Apparent thickness: hw/|z| is the screen weight — one band across the
    // field's depth, not a hairline falling off with distance.
    const app = (z, size) => streakHalfWidth(z, size) / Math.abs(z)
    const dayNear = app(-6, streakInk('day').size)
    const dayFar = app(-40, streakInk('day').size)
    ok('#10545 the day ribbon keeps one apparent thickness from z=-6 to z=-40',
        Math.abs(dayFar - dayNear) / dayNear < 0.1, `${dayNear} vs ${dayFar}`)
    ok('#10545 the night glow stays the thinner of the two (the #9860 order survives the width law)',
        app(-20, streakInk('night').size) < app(-20, streakInk('day').size))
    ok('#10545 the half-width never collapses below the old near-field weight',
        streakHalfWidth(-40, 0.85) >= 0.4)
    // Source pin: the ribbon loop rides the pure width law, not a world constant.
    const src = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#10545 the ribbon loop rides streakHalfWidth (no world-unit half-width constant)',
        src.includes('streakHalfWidth(d.z, st.ink ? st.ink.size : 0.5)')
        && !src.includes('st.ink.size * 0.09'))
}

// ---- #10414: per-seat speed streaks — the split carries the cue on both halves ----
{
    const src = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#10414 the streak field is per seat (streakFor), seat 1 mounting camera2 into the scene',
        src.includes('const streakFor = (i)')
        && src.includes('const cam = i === 0 ? camera : camera2')
        && src.includes('if (i === 1 && !camera2.parent) scene.add(camera2)')
        && src.includes('cam.add(line)'))
    ok('#10414 each split render pass shows only its own seat\'s streaks (a frustumCulled=false camera-attached field paints in whichever lens renders)',
        src.includes('streaks[0].line.visible = true')
        && src.includes('streaks[1].line.visible = false')
        && src.includes('streaks[0].line.visible = false')
        && src.includes('streaks[1].line.visible = true'))
    ok('#10414 the update loop drives each seat from its own rider, seat 1 only in 2P',
        src.includes('for (let seat = 0; seat < (g.twoP ? 2 : 1); seat++)')
        && src.includes('const ps = g.riders[seat]')
        && src.includes('speedStreakK(kmh, ps.boost')
        && src.includes('spawnStreak(d, st.cam)'))
    ok('#10414 the streaks DEV hook reports per-seat opacity and mount',
        src.includes('streaks: () => streaks.map'))
}

// ---- #10430 item 3: the speed cue is a motion ribbon, not a snow speck ----
{
    const src = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#10430 the streak field draws camera-facing ribbon quads, not Points dots',
        src.includes('new THREE.Mesh(geo, new THREE.MeshBasicMaterial')
        && !src.includes('new THREE.Points(geo, new THREE.PointsMaterial'))
    ok('#10430 each streak is a 4-vertex quad (head/tail pair, 12 floats, indexed)',
        src.includes('new Float32Array(STREAKS * 12)')
        && src.includes('idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3)'))
    ok('#10430 the tail rides the stream axis (camera z) and scales with flow and ink weight',
        src.includes('const tz = d.z - len')
        && src.includes('const len = (1.6 + flow * 0.055) * weight'))
    ok('#10430 the ribbon width rides the ink weight (constant apparent thickness)',
        src.includes('streakHalfWidth(d.z, st.ink ? st.ink.size : 0.5)'))
}

// ---- #11976: the landing powder burst rides the 0..1 impact law (#791),
// not the raw touchdown m/s — the units mismatch threw a screen-wide bokeh
// field on every landing; the sim event pins never see the renderer ----
{
    const src = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#11976 the land block normalizes touchdown m/s once (stompPow\'s own law, #791)',
        src.includes('const landImp = Math.min(1, e.impact / 11)'))
    ok('#11976 every burst formula and the thud volume ride the normalized scale',
        src.includes('const nb = 4 + Math.round(landImp * 10)')
        && src.includes('(1.5 + landImp * 2.4)')
        && src.includes('(2.5 + landImp * 2)')
        && src.includes('2.2 + landImp * 3.5')
        && src.includes('0.04 + landImp * 0.1'))
    ok('#11976 no size formula reads raw e.impact again (the pre-fix shapes)',
        !/Math\.round\(e\.impact/.test(src)
        && !/e\.impact \* 2\.4/.test(src)
        && !/e\.impact \* 2\)/.test(src)
        && !/e\.impact \* 3\.5/.test(src)
        && !/e\.impact \* 0\.1/.test(src))
    ok('#11976 the burst fire gates stay raw — WHEN a burst fires is unchanged',
        src.includes('else if (e.impact > 0.25)')
        && src.includes('if (e.impact > 0.25) {'))
}

// ---- #11433: the bass-floor gate — a bail or a dropped place keeps the bass
// line alone; clean riding brings the full mix back (SSX1's mix law) ----
{
    const ac = readFileSync(join(SRC_DIR, 'utils', 'AudioController.js'), 'utf8')
    const src = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#11433 the bed opens at full mix and books a floor the game can ease',
        ac.includes('vibrato: null, lift: 0, floor: 1 }')
        && ac.includes('setMusicFloor(level)')
        && ac.includes('this.music.floor = Math.min(1, level)'))
    ok('#11433 at floor 0 only the bass line sounds — lead/mid/lift/perc skipped, bass never gated',
        ac.includes('const full = m.floor > 0.02')
        && ac.includes('if (ln && full)')
        && ac.includes('if (mn && full)')
        && ac.includes('if (lv && full && m.lift > 0)')
        && ac.includes('if (pv && full)')
        && ac.includes('if (bn) this._note(f(bn)'))
    ok('#11433 the skipped grid stays byte-identical (nextTime advances whether or not a note sounds)',
        ac.includes('m.nextTime += m.stepDur')
        && ac.includes('m.step++'))
    ok('#11433 _musicState reports the floor so a browser leg can prove it',
        ac.includes('floor: this.music ? this.music.floor : 1'))
    ok('#11433 a bail holds the floor for ~3.5 s; a place outside the top-3 holds it too',
        src.includes('musicFloorT = 3500')
        && src.includes('musicFloorT > 0 || p.place > 3 ? 0 : 1'))
    ok('#11433 the floor eases down fast and back up slow, and rides the bed every frame',
        src.includes('musicFloor - ft / 400')
        && src.includes('musicFloor + ft / 2500')
        && src.includes('audioController.setMusicFloor(musicFloor)'))
    ok('#11433 every ride opens with the full mix — no floor rides across the handoff',
        src.includes('musicFloor = 1; musicFloorT = 0'))
}

// ---- #13226 scout round 41: switch stance — ride the hill backwards. The
// original's board racks made stance a board law: English Wikipedia's SSX board
// list calls the ALPINE plate "not intended for reverse riding", which only
// reads if reverse riding exists, and the series kept the law (SSX3's rider
// controller carries a switch flag; its FAQ shows tricks banking with a SWITCH
// prefix). One tap toggles, the steer inverts with the rider, the ALPINE tail
// drags backwards, and the bank names the stance ----
{
    // the tap toggles once per tap, counted not held — and only the human seats
    const g = makeGame('race'); run(g, 181)
    const p = g.riders[0]
    step(g, { backTap: 1 })
    ok('#13226 one switch tap flips the stance on', p.back === 1)
    step(g, { backTap: 1 })
    ok('#13226 a second tap flips it back', p.back === 0)
    ok('#13226 the CPU seats never switch on their own', g.riders.slice(1).every((r) => r.back === 0))
    ok('#13226 the flip speaks — a switch event rides the wire', (() => {
        const ge = makeGame('race'); run(ge, 181)
        step(ge, { backTap: 1 })
        return hasEv(ge, 'switch', (e) => e.who === 0 && e.back === 1)
    })())

    // the world turns with the rider: forwards, a right carve leans right;
    // backwards, the same hand leans the rider's way
    const a = makeGame('race'); run(a, 181)
    const xa0 = a.riders[0].x
    run(a, 30, { steer: 1 })
    const da = a.riders[0].x - xa0
    const b = makeGame('race'); run(b, 181)
    step(b, { backTap: 1 })
    const xb0 = b.riders[0].x
    run(b, 30, { steer: 1 })
    const db = b.riders[0].x - xb0
    ok('#13226 forwards, a right carve leans right', da > 0)
    ok('#13226 backwards, the same carve inverts with the stance', db < 0 && Math.abs(db) > 0)

    // the ALPINE rack was never meant for reverse riding — backwards on it the
    // tail drags; on any other rack the stance is pure feel, no tax
    const ga = makeGame('race', 0, 0, { board: 'ALPINE' }); run(ga, 181)
    const gb = cloneGame(ga)
    gb.riders[0].back = 1
    run(ga, 90)
    run(gb, 90)
    ok('#13226 the ALPINE tail drags backwards — the quick plate sheds speed in switch',
        gb.riders[0].v < ga.riders[0].v * 0.9)
    ok('#13226 and only on ALPINE — the other racks pay no stance tax', (() => {
        const fx = makeGame('race', 0, 0, { board: 'FREESTYLE' }); run(fx, 181)
        const fy = cloneGame(fx); fy.riders[0].back = 1
        run(fx, 90); run(fy, 90)
        return fy.riders[0].v === fx.riders[0].v
    })())

    // the bank names the stance — the series' own law (SSX3's FAQ)
    const gt = makeGame('race'); run(gt, 181)
    const pt = gt.riders[0]
    step(gt, { backTap: 1 })
    pt.air = true; pt.vy = -1; pt.airT = 0.6; pt.spin = 180
    let tLand = 0
    while (!pt.lastTrick && tLand < 600) { step(gt, {}); tLand++ }
    ok('#13226 a backwards landing banks the trick with the SWITCH prefix',
        (pt.lastTrick || '').startsWith('SWITCH '))
    const gf = makeGame('race'); run(gf, 181)
    const pf = gf.riders[0]
    pf.air = true; pf.vy = -1; pf.airT = 0.6; pf.spin = 180
    let tLand2 = 0
    while (!pf.lastTrick && tLand2 < 600) { step(gf, {}); tLand2++ }
    ok('#13226 the same landing forwards carries no prefix', !(pf.lastTrick || '').startsWith('SWITCH'))

    // hash law: the stance rides the hash the #9022 way — conditional, so an
    // unswitched ride's replay stays byte-identical and a switched one is its own
    ok('#13226 the stance rides the replay hash — same script, switched hashes apart', (() => {
        const h1 = makeGame('race'); run(h1, 181); step(h1, { backTap: 1 }); run(h1, 30)
        const h2 = makeGame('race'); run(h2, 181); step(h2, {}); run(h2, 30)
        return stateHash(h1) !== stateHash(h2)
    })())
    ok('#13226 a switched replay is hash-for-hash identical', (() => {
        const r1 = makeGame('race'); run(r1, 181); step(r1, { backTap: 1 }); run(r1, 60, { steer: -1 })
        const r2 = makeGame('race'); run(r2, 181); step(r2, { backTap: 1 }); run(r2, 60, { steer: -1 })
        return stateHash(r1) === stateHash(r2)
    })())

    // the component wiring pins — the key, the chip, the rig, the probe, the tag
    const src = readFileSync(join(SRC_DIR, 'games', 'SSX', 'index.jsx'), 'utf8')
    ok('#13226 the switch key rides the tap-count law with the grab latch\'s jitter gate',
        src.includes("if (code === 'KeyN' && !e.repeat)")
        && src.includes('backTapSeq++')
        && src.includes('backPulseAt'))
    ok('#13226 the tap spends one stance flip per input tick', src.includes('backTap: takeBackTap()'))
    ok('#13226 the rig turns a half turn in switch — the rider faces uphill',
        src.includes('+ (r.back ? Math.PI : 0)'))
    ok('#13226 the probe reports the stance', src.includes('back: p.back ? 1 : 0'))
    ok('#13226 the HUD names the stance while it is lit',
        src.includes('>SWITCH</div>') && src.includes('>SWITCH</span>'))
    ok('#13226 the pad grows a SWITCH chip — phones get the stance with no second path',
        src.includes("thirdAction={{ label: 'SWITCH', code: 'KeyN' }}"))
    ok('#13226 the sim law pins — toggle, inverted steer, ALPINE drag, SWITCH prefix', (() => {
        const sim = readFileSync(join(SRC_DIR, 'games', 'SSX', 'sim.js'), 'utf8')
        return sim.includes('if (inp.backTap) { r.back = r.back ? 0 : 1')
            && sim.includes('const steerW = r.back ? -steer : steer')
            && sim.includes("if (r.back && g.board === 'ALPINE') r.v *=")
            && sim.includes("${r.back ? 'SWITCH ' : ''}")
    })())
    // the full pad declares its verbs in the registry — the VC bar's thirdAction
    // chip never renders there (#3108 law), so SWITCH rides the open R2 slot
    // under the #10689 precedent (PUNCH's L2)
    ok('#13226 the full pad declares SWITCH on the open R2 slot — stick/tilt keep the VC chip', (() => {
        const reg = readFileSync(join(SRC_DIR, 'config', 'games.js'), 'utf8')
        return reg.includes("{ label: 'SWITCH', code: 'KeyN', pad: 7 }")
            && src.includes("thirdAction={{ label: 'SWITCH', code: 'KeyN' }}")
    })())
}

console.log(`\n${pass}/${pass + fail} ${fail ? 'FAILURES: ' + fail : 'PASS'}`)
process.exit(fail ? 1 : 0)
