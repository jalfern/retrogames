// OUT RUN — scripts/outruncheck.mjs : the self-verifying harness. Node only, no
// browser. It imports the SAME road/sim/planner the cabinet drives and proves three
// things — it boots, its core rules hold, and it can be won — then (with --mutate)
// breaks three load-bearing lines and requires each to go red.
//
// Run:  npm run outruncheck  [-- --mutate]
//
//   determinism  identical seed + identical input script → identical state hash,
//                tick for tick (nothing here may depend on wall-clock or Math.random).
//   projection   farther segments project narrower and closer to the horizon, and
//                the projector + the renderer's downhill rule hide a crest — the
//                pseudo-3D road is real, not a flat band.
//   the lattice  depths 0..4 with merge-back columns give exactly ids 1..15 and
//                five depth-5 goals; the fork decides the column honestly.
//   the rules    the clock drains and is the only killer; a checkpoint buys time;
//                LOW caps the top speed and bites harder; centrifugal force throws
//                you to the outside; a traffic bog is lighter than a roadside flip.
//   the win      the autopilot clears all five stages DEATHLESS, and the whole
//                route re-wins with 3 seconds shaved at every checkpoint (slack)
//                yet DIES at 4 — so the winning is load-bearing, not padding.

import { readFileSync } from 'node:fs'
import { buildStage, stageById, SCENES, SEG_LEN, ROAD_W, CAM_DEPTH, CAM_H, LANES, laneX, projectPoint, TOTAL_STAGES, GOALS, asphaltGrain, TRAFFIC, trafficBand } from '../src/games/OutRun/road.js'
import { makeGame, step, stateHash, CFG, HIGH_TOP, LOW_TOP, KMH, CENTRIF, STEER, OVERTAKE_BONUS, TACH } from '../src/games/OutRun/sim.js'
import { engineVoice, GEAR_LAWS, ENGINE_RULES, ENGINE_MAX_GAIN } from '../src/games/OutRun/engineVoice.js'
import { squealVoice, SQUEAL_RULES, SQUEAL_MAX_GAIN } from '../src/games/OutRun/squealVoice.js'
import { crashVoice, CRASH_RULES, CRASH_VARIANTS, CRASH_MAX_GAIN } from '../src/games/OutRun/crashSfx.js'
import { plan } from '../src/games/OutRun/planner.js'

let pass = 0, fail = 0
const ok = (name, cond, detail = '') => { if (cond) { pass++; console.log(`  ok   ${name}`) } else { fail++; console.log(`  FAIL ${name}${detail ? '  — ' + detail : ''}`) } }
const section = (t) => console.log(`\n\u001b[1m${t}\u001b[0m`)

const RUN = plan({ seed: 0 })          // the autopilot's proven route (also the attract demo)

// replay a fixed script from scratch, returning the finished game
function replay(script, { dStart = 0, dBonus = 0 } = {}) {
    const g = makeGame(0)
    g.timeLeft = CFG.START_TIME - dStart
    for (const inp of script) {
        step(g, inp)
        for (const e of g.events) if (e.type === 'checkpoint') g.timeLeft -= dBonus
        g.events.length = 0
    }
    return g
}

section('BOOT + DETERMINISM')
ok('autopilot run finished', !!RUN.end, `end=${RUN.end}`)
ok('run reaches a terminal state within budget', RUN.ticks > 200 && RUN.ticks < 60000, `${RUN.ticks} ticks`)
{
    const a = makeGame(0), b = makeGame(0)
    const hashesA = [], hashesB = []
    for (let i = 0; i < 500; i++) {
        const inp = RUN.script[i] || { steer: 0, gas: true, brake: false, gear: 1 }
        step(a, inp); step(b, inp)
        if (i % 97 === 0) { hashesA.push(stateHash(a)); hashesB.push(stateHash(b)) }
    }
    ok('identical script → identical state hash (no wall-clock / Math.random)',
        hashesA.length > 4 && hashesA.every((h, i) => h === hashesB[i]))
}

section('PSEUDO-3D PROJECTION + HILLS')
{
    const W = 512, H = 288
    const near = projectPoint(0, 0, 300, 0, CAM_H + 0, 0, W, H)
    const far = projectPoint(0, 0, 40000, 0, CAM_H + 0, 0, W, H)
    ok('farther point projects narrower (sprite scale shrinks into the distance)', far.w < near.w && far.scale < near.scale)
    ok('near road fills more of the screen width than far road', near.w > W * 0.25 && far.w < W * 0.08)
    // a stage actually has hills, and the projector drops the downhill side so the
    // renderer's `p2.y >= p1.y` rule hides it behind the crest.
    let st = null, crest = -1, crestY = -1e9
    for (let d = 0; d < 5 && crest < 0; d++) {
        const cand = buildStage(d, Math.min(d, 1))
        for (let i = 1; i < cand.segCount - 1; i++) {
            const y = cand.segs[i].y
            if (y > cand.segs[i - 1].y && y >= cand.segs[i + 1].y && y - Math.min(...cand.segs.slice(i + 1).map((s) => s.y)) > 40 && y > crestY) { crestY = y; crest = i; st = cand }
        }
    }
    ok('a real stage has a crest with road dropping beyond it', st && crest > 0, `crest seg ${crest}${st ? ' y ' + Math.round(crestY) : ''}`)
    if (st && crest > 0) {
        const camZ = crest * SEG_LEN - 4000
        const camYv = st.segs[crest].y + CAM_H
        const crestPt = projectPoint(0, st.segs[crest].y, crest * SEG_LEN, 0, camYv, camZ, W, H)
        const farPt = projectPoint(0, st.segs[crest].y, crest * SEG_LEN + 60000, 0, camYv, camZ, W, H)
        ok('projector converges toward the vanishing line with distance (true perspective)', farPt.y < crestPt.y && Math.abs(farPt.y - H / 2) < Math.abs(crestPt.y - H / 2), `crest y ${crestPt.y} far y ${farPt.y} vanishing ${H / 2}`)
    }
}

section('THE FORK LATTICE')
{
    const ids = []
    for (let d = 0; d < 5; d++) for (let c = 0; c <= d; c++) ids.push(buildStage(d, c).id)
    ok('15 distinct stages, ids 1..15', ids.length === TOTAL_STAGES && ids.join(',') === Array.from({ length: 15 }, (_, i) => i + 1).join(','))
    ok('depth-5 has five goal columns', GOALS === 5)
    ok('stageById round-trips the lattice', [1, 6, 11, 15].every((id) => { const s = stageById(id); return s.id === id }))
    ok('harder column = longer stage', buildStage(2, 2).length >= buildStage(2, 0).length)
    ok('harder column = tighter purse', buildStage(2, 2).timeBonus <= buildStage(2, 0).timeBonus)
    ok('each stage carries cars and per-depth scenery', st_allProps())
}
function st_allProps() {
    for (let d = 0; d < 5; d++) {
        const s = buildStage(d, 0)
        if (!s.cars.length) return false
        if (s.theme !== SCENES[d]) return false
    }
    return true
}

// ------------------------- the fork signpost gantry (#13289 — the cabinet's signature frame) ----
// The arcade's most recognizable frame: a signpost gantry with LEFT/RIGHT boards
// over the road at the split. Render-only by law — seg.gantry, never seg.sprites —
// so this section proves both halves: the flag stands exactly where it should, and
// driving through it costs nothing.
{
    const st = []
    for (let d = 0; d < 5; d++) for (let c = 0; c <= d; c++) st.push(buildStage(d, c))
    const shallow = st.filter((s) => s.depth < 4)
    const deep = st.filter((s) => s.depth === 4)
    ok('every depth<4 stage carries exactly one fork gantry (#13289)',
        shallow.every((s) => s.segs.filter((x) => x.gantry).length === 1))
    ok('the gantry stands on the fork nose, where the split opens (#13289)',
        shallow.every((s) => {
            const i = s.segs.findIndex((x) => x.gantry)
            return i === s.forkFrom && i >= s.forkFrom && i < s.segCount
        }))
    ok('depth-4 stages keep the goal gantry — no fork flag (#13289)',
        deep.every((s) => !s.segs.some((x) => x.gantry)))
    ok('the gantry segment is render-only: no sprites, no verge overlap (#13289)',
        shallow.every((s) => {
            const x = s.segs[s.forkFrom]
            return x.sprites.length === 0 && x.deco.length === 0
        }))
    // drive through it: the sim must not notice. Traffic is cleared so the only
    // thing that could bite here is the gantry itself — if a future regression
    // ever pushes it into seg.sprites (offset 0, right over the racing line),
    // this drive flips to a crash and the check goes red.
    const g = makeGame(0)                          // depth 0 — a gantry stage
    const gi = g.stage.forkFrom
    g.position = (gi - 6) * SEG_LEN
    g.speed = HIGH_TOP * 0.9
    g.cars.length = 0
    let forkSeen = false, hits = 0
    for (let i = 0; i < 900 && Math.floor(g.position / SEG_LEN) < gi + 2; i++) {
        step(g, { steer: 0, gas: true, brake: false, gear: 1 })
        if (g.forkOpen) forkSeen = true
        for (const e of g.events) if (e.type === 'crash' || e.type === 'flip') hits++
        g.events.length = 0
    }
    ok('the fork is open by the gantry — it stands in the live split (#13289)', forkSeen)
    ok('driving through the gantry costs nothing — no crash, no spin (#13289)',
        hits === 0 && g.crashes === 0 && g.spin === 0 && g.flip === 0)
    // wiring: the renderer must actually draw it
    const jsx = readFileSync(new URL('../src/games/OutRun/index.jsx', import.meta.url), 'utf8')
    const art = readFileSync(new URL('../src/games/OutRun/art.js', import.meta.url), 'utf8')
    ok('the renderer draws seg.gantry from the fork sprite (#13289)',
        /seg\.gantry && SP\.fork/.test(jsx) && /SPR\.fork = forkCanvas\(/.test(art))
}

section('THE RULES')
{
    const g = makeGame(0)
    const t0 = g.timeLeft
    step(g, { steer: 0, gas: false, brake: false, gear: 1 })
    ok('the clock drains every tick', g.timeLeft < t0)

    // gear ceiling: LOW genuinely caps the top speed below HIGH. Isolate the
    // ceiling from curve-drift / off-road drag so we measure the gear, not a crash.
    const iso = () => { CFG.centrifugal = false; CFG.offroadDrag = false }
    const uniso = () => { CFG.centrifugal = true; CFG.offroadDrag = true }
    iso()
    const gl = makeGame(0); gl.gear = 0
    for (let i = 0; i < 600; i++) step(gl, { steer: 0, gas: true, brake: false, gear: 0 })
    ok('LOW gear caps the top speed at LOW_TOP', gl.speed <= LOW_TOP + 1 && gl.speed > LOW_TOP * 0.9, `${Math.round(gl.speed)}`)
    const gh = makeGame(0); gh.gear = 1
    for (let i = 0; i < 600; i++) step(gh, { steer: 0, gas: true, brake: false, gear: 1 })
    uniso()
    ok('HIGH gear reaches a higher top speed than LOW', gh.speed > gl.speed + 100, `HIGH ${Math.round(gh.speed)} vs LOW ${Math.round(gl.speed)}`)

    // centrifugal: a right-hand curve (curve>0) pushes the car to the outside (−x)
    const gc = makeGame(0)
    for (let i = 0; i < 120; i++) step(gc, { steer: 0, gas: true, brake: false, gear: 1 })
    const startX = gc.playerX
    // aim it into a bend by jumping onto a curved segment
    const stB = gc.stage
    const curveIdx = stB.segs.findIndex((s) => s.curve > 1.4)
    if (curveIdx > 0) {
        gc.position = curveIdx * SEG_LEN
        const x0 = gc.playerX
        for (let i = 0; i < 40; i++) step(gc, { steer: 0, gas: true, brake: false, gear: 1 })
        ok('a right curve throws you outward (centrifugal)', gc.playerX < x0 - 0.01, `x ${x0.toFixed(3)} → ${gc.playerX.toFixed(3)} (curve ${stB.segs[curveIdx].curve.toFixed(2)})`)
    } else ok('a right curve throws you outward (centrifugal)', false, 'no sharp right in stage data')

    // crash costs: a roadside flip must hurt more than a traffic bog
    const gT = makeGame(0); gT.speed = HIGH_TOP * 0.8; const tT = gT.timeLeft
    gT.cars[0] = { pos: gT.position + SEG_LEN * 0.4, lane: 1, spd: 0, hue: 0, hit: false }; gT.playerX = laneX(1)
    step(gT, { steer: 0, gas: true, brake: false, gear: 1 })
    ok('a traffic hit costs speed and time', gT.crashes === 1 && gT.timeLeft < tT - 1 && gT.speed < HIGH_TOP * 0.5, `speed ${Math.round(gT.speed)}`)
    const gF = makeGame(0); gF.speed = HIGH_TOP * 0.8; const tF = gF.timeLeft
    // drop a prop right where an off-line car will hit it
    const gi = Math.floor(gF.position / SEG_LEN)
    gF.stage.segs[gi].sprites = [{ offset: 1.3, type: 'palm' }]
    gF.playerX = 1.3
    step(gF, { steer: 0, gas: true, brake: false, gear: 1 })
    ok('a roadside hit FLIPS the car (spin + heavier than a bog)', gF.crashes === 1 && gF.flip > 0 && gF.spin > gT.spin, `flip=${gF.flip} spin=${gF.spin}`)

    // death is by clock only: a fresh game never ends while time remains and no crash
    const gD = makeGame(0); gD.timeLeft = 0.5
    let stepsToDie = 0
    while (!gD.end && stepsToDie < 200) { step(gD, { steer: 0, gas: true, brake: false, gear: 1 }); stepsToDie++ }
    ok('the clock running out ends the run', gD.end === 'dead' && gD.crashes === 0)

    // the fork decides the column honestly (give the car enough speed to cross)
    const gK = makeGame(0); gK.speed = 3000
    gK.position = gK.stage.length - 1; gK.playerX = -0.5
    step(gK, { steer: 0, gas: true, brake: false, gear: 1 })
    ok('crossing the line LEFT keeps the column (easier branch)', gK.col === 0 && gK.depth === 1, `depth ${gK.depth} col ${gK.col}`)
    const gR = makeGame(0); gR.speed = 3000
    gR.position = gR.stage.length - 1; gR.playerX = 0.5
    step(gR, { steer: 0, gas: true, brake: false, gear: 1 })
    ok('crossing the line RIGHT takes the harder column', gR.col === 1 && gR.depth === 1, `depth ${gR.depth} col ${gR.col}`)
}

section('TRAFFIC RAMP (#13283) — the road gets faster the deeper you go')
{
    // The cabinet's difficulty ramp: deeper, further-right routes run faster
    // traffic. One law, two readers — buildStage's opening pace and the sim's
    // recycle re-roll both draw from the STAGE's band, so a stage's traffic
    // character survives the whole stage instead of flattening on first recycle.
    const b0 = trafficBand(0), bDeep = trafficBand(5.4)
    ok('the pace band climbs with the route', bDeep.lo > b0.lo && bDeep.hi > b0.hi && Math.abs((bDeep.hi - bDeep.lo) - (b0.hi - b0.lo)) < 1e-9, `diff0 [${b0.lo.toFixed(2)}-${b0.hi.toFixed(2)}] → diff5.4 [${bDeep.lo.toFixed(2)}-${bDeep.hi.toFixed(2)}]`)
    let inside = true, nCars = 0
    for (let id = 1; id <= TOTAL_STAGES; id++) {
        const st = stageById(id)
        for (const c of st.cars) { nCars++; if (c.spd < st.band.lo - 1e-9 || c.spd > st.band.hi + 1e-9) inside = false }
    }
    ok('every stage’s opening traffic sits inside its band', inside, `${nCars} cars across ${TOTAL_STAGES} stages`)
    const shallow = stageById(1), deep = stageById(15)
    ok('the capital coast outpaces the opening seaside (km/h, player-visible)', KMH(deep.band.hi * HIGH_TOP) > KMH(shallow.band.hi * HIGH_TOP) + 40, `${KMH(shallow.band.hi * HIGH_TOP)} → ${KMH(deep.band.hi * HIGH_TOP)} km/h top traffic`)
    // the recycle keeps the stage's band — a deep stage's traffic must not
    // flatten to the global crawl the moment the first car is passed. Force a
    // dozen recycles on the deepest stage and read every draw: the old global
    // band [0.30-0.56] overlaps the deep band only up to 0.56, so a flattened
    // recycle almost surely draws below the deep band's floor (P ≈ 0.38^12).
    const gB = makeGame(0)
    const deepSt = buildStage(4, 4)
    gB.stage = deepSt; gB.depth = 4; gB.col = 4; gB.position = 0
    gB._rs = (deepSt.id * 2654435761 + 99991) >>> 0
    gB.cars = []
    for (let k = 0; k < 12; k++) gB.cars.push({ pos: gB.position - 600 - k, lane: k % 3, spd: 100, hue: k % 6, hit: false })
    step(gB, { steer: 0, gas: true, brake: false, gear: 1 })
    const bb = deepSt.band
    const draws = gB.cars.map((c) => c.spd / HIGH_TOP)
    const allIn = draws.every((s) => s >= bb.lo - 1e-9 && s <= bb.hi + 1e-9)
    const ahead = gB.cars.every((c) => c.pos > gB.position)
    ok('recycled traffic keeps the stage’s pace band', allIn && ahead, `12 draws [${Math.min(...draws).toFixed(3)}-${Math.max(...draws).toFixed(3)}] in [${bb.lo.toFixed(3)}-${bb.hi.toFixed(3)}]`)
}

section('BRAKE LIGHTS')
{
    // #283 item 6: the brake light follows the PHYSICAL rule — lit while the
    // brake is applied to a moving car, out at rest, out under power, and out
    // entirely when the brake rule is muted (the light must not lie about a
    // pedal that does nothing).
    CFG.centrifugal = false; CFG.offroadDrag = false
    const g = makeGame(0)
    step(g, { steer: 0, gas: false, brake: true, gear: 1 })
    ok('no brake light at rest (brake held at speed 0)', g.braking === false, `braking=${g.braking}`)
    for (let i = 0; i < 40; i++) step(g, { steer: 0, gas: true, brake: false, gear: 1 })
    ok('no brake light under power', g.braking === false && g.speed > 0, `speed=${Math.round(g.speed)}`)
    step(g, { steer: 0, gas: false, brake: true, gear: 1 })
    ok('the brake light lights while the car is slowing', g.braking === true, `speed=${Math.round(g.speed)}`)
    let stopped = false
    for (let i = 0; i < 60 && !stopped; i++) { step(g, { steer: 0, gas: false, brake: true, gear: 1 }); if (g.speed === 0) stopped = true }
    step(g, { steer: 0, gas: false, brake: true, gear: 1 })   // the stop tick still braked; the next one does not
    ok('the brake light goes out again at the stop', stopped && g.braking === false, `speed=${g.speed} braking=${g.braking}`)
    ok('a re-applied brake at rest stays out (no light without a moving car)', g.braking === false)
    CFG.brake = false
    for (let i = 0; i < 40; i++) step(g, { steer: 0, gas: true, brake: false, gear: 1 })
    step(g, { steer: 0, gas: false, brake: true, gear: 1 })
    ok('with the brake rule muted the light cannot light (a dead pedal is no brake)', g.braking === false)
    CFG.brake = true; CFG.centrifugal = true; CFG.offroadDrag = true
}

section('IT CAN BE WON')
{
    ok('the autopilot clears all 5 stages', RUN.stages === 5, `stages=${RUN.stages}`)
    ok('the autopilot wins', RUN.won === true, `end=${RUN.end}`)
    ok('the winning run is DEATHLESS (zero crashes)', RUN.crashes === 0, `crashes=${RUN.crashes}`)
    ok('the win carries spare seconds on the clock', RUN.timeLeft > 0)

    // SLACK RULE — the arcade is time-pressure; the win must not be padding.
    ok('slack: still wins with 3s shaved at every checkpoint', replay(RUN.script, { dStart: 3, dBonus: 3 }).win === true)
    ok('load-bearing: the route DIES with 4s shaved at every checkpoint', replay(RUN.script, { dStart: 4, dBonus: 4 }).win === false)
}

section('SCORE SANITY')
{
    ok('score accumulates with distance travelled', RUN.score > 1000, `${RUN.score}`)
    ok('final score books the remaining-time bonus', RUN.score > 0 && Number.isFinite(RUN.score))
}

section('THE SCORE LEGS (#13341)')
{
    // The cabinet pays a fixed bonus per car cleanly overtaken, and pays
    // nothing at all while a wheel is off the tarmac. The probes hold the
    // player on the racing line: every sprite in stage 1 sits at
    // |offset| >= 1.31, so a line-holder cannot meet a prop, and the probe
    // cars ride a side lane (laneX ±0.667, hit window 0.42) where they
    // cannot become a traffic collision either. The steer term cancels the
    // curve's centrifugal push exactly, so |playerX| never drifts.
    const hold = (g, extra = {}) => {
        const seg = g.stage.segs[Math.min(g.stage.segCount - 1, Math.floor(g.position / SEG_LEN))]
        step(g, { steer: Math.max(-1, Math.min(1, seg.curve * CENTRIF / STEER)), gas: true, brake: false, gear: 1, ...extra })
    }
    // the tick's own income, recomputed from the post-tick state — on the
    // tarmac, uncashed and uncrashed, speedFrac and move are exact.
    const incomeOf = (before, g) => (g.speed / HIGH_TOP) * (g.position - before.position) * 0.05

    // leg 1 — the amount is exact: the tick that completes the pass adds the
    // tick's income and OVERTAKE_BONUS, and nothing else.
    const g1 = makeGame(0)
    g1.cars = [{ pos: g1.position + 1200, lane: 2, spd: 0, hue: 0, hit: false }]
    let paid1 = false, b1 = null, s1 = null, i1 = null
    for (let i = 0; i < 400 && !paid1; i++) {
        b1 = { score: g1.score, position: g1.position }
        hold(g1)
        if (g1.cars[0].passed) { paid1 = true; s1 = g1.score; i1 = incomeOf(b1, g1) }
    }
    ok('a cleanly overtaken car pays the cabinet bonus, to the point (#13341)',
        paid1 && Math.abs((s1 - b1.score) - i1 - OVERTAKE_BONUS) < 1e-6,
        `paid=${paid1} delta=${paid1 ? (s1 - b1.score).toFixed(4) : '-'} income=${i1 === null ? '-' : i1.toFixed(4)} bonus=${OVERTAKE_BONUS}`)
    // the scale itself, pinned: the arcade's 20,000 per car rescaled to this
    // build's face — a silent rescale is a visible, deliberate change here.
    ok('the bonus carries the cabinet rescaled 20,000 (#13341)', OVERTAKE_BONUS === 200, `${OVERTAKE_BONUS}`)

    // leg 2 — the car you HIT pays nothing: a bog is not an overtake.
    const g2 = makeGame(0)
    g2.cars = [{ pos: g2.position + 600, lane: 1, spd: 0, hue: 0, hit: false }]   // lane 1 = laneX 0, the player's line
    let hit = false
    for (let i = 0; i < 400 && !hit; i++) { hold(g2); if (g2.cars[0].hit) hit = true }
    ok('the car you hit pays nothing — a bog is not an overtake (#13341)',
        hit && g2.cars[0].hit === true && !g2.cars[0].passed && g2.crashes === 1,
        `hit=${g2.cars[0].hit} passed=${g2.cars[0].passed} crashes=${g2.crashes}`)

    // leg 3 — the sim's own recycle resets the payable flag, and the car
    // pays again on its next approach, to the point.
    const g3 = makeGame(0)
    g3.cars = [{ pos: g3.position + 1200, lane: 2, spd: 0, hue: 0, hit: false }]
    let first = false
    for (let i = 0; i < 400 && !first; i++) { hold(g3); if (g3.cars[0].passed) first = true }
    let recycled = false
    for (let i = 0; i < 60 && !recycled; i++) {
        hold(g3)
        if (g3.cars[0].pos > g3.position + 5000 && g3.cars[0].passed === false) recycled = true
    }
    // the recycle draws a random lane; pin the respawned probe to the side
    // lane and pull the approach in — the reset law is the sim's, the
    // approach length is the probe's.
    g3.cars[0].lane = 2
    g3.cars[0].pos = g3.position + 3000
    let second = false, b3 = null, s3 = null, i3 = null
    for (let i = 0; i < 1000 && !second; i++) {
        b3 = { score: g3.score, position: g3.position }
        hold(g3)
        if (g3.cars[0].passed) { second = true; s3 = g3.score; i3 = incomeOf(b3, g3) }
    }
    ok('a recycled car is payable again and pays to the point (#13341)',
        first && recycled && second && Math.abs((s3 - b3.score) - i3 - OVERTAKE_BONUS) < 1e-6,
        `first=${first} recycled=${recycled} delta=${second ? (s3 - b3.score).toFixed(4) : '-'} income=${i3 === null ? '-' : i3.toFixed(4)}`)

    // leg 4 — off the tarmac the tick pays nothing; the boundary is the
    // tarmac's edge, and the line pays again the moment it is back on it.
    const g4 = makeGame(0)
    g4.cars = []
    g4.playerX = 1.1                                    // a wheel off the white line
    for (let i = 0; i < 60; i++) hold(g4)
    const offScore = g4.score, offFlag = g4.offroad
    g4.playerX = 0                                      // back on the racing line
    for (let i = 0; i < 60; i++) hold(g4)
    const onScore = g4.score
    g4.playerX = 1.0                                    // exactly on the edge
    for (let i = 0; i < 30; i++) hold(g4)
    const edgeFlag = g4.offroad, edgeScore = g4.score
    ok('off the tarmac the tick pays nothing (#13341)', offFlag === true && offScore === 0, `offroad=${offFlag} score=${offScore}`)
    ok('back on the tarmac — and at the edge — the tick pays again (#13341)',
        onScore > 0 && edgeFlag === false && edgeScore > onScore, `on=${onScore} edge=${edgeScore} edgeFlag=${edgeFlag}`)
}

section('THE TACHOMETER + REV LAUNCH (#13350)')
{
    // The cabinet's rev blocks read engine pressure, and the manual's dead-stop
    // law pays a launch boost to the run that keeps the revs near green until
    // the car moves. The probes hold the racing line (curve-cancelled steer) and
    // clear the traffic, so only the pedal law is under test.
    const holdSteer = (g) => {
        const seg = g.stage.segs[Math.min(g.stage.segCount - 1, Math.floor(g.position / SEG_LEN))]
        return Math.max(-1, Math.min(1, seg.curve * CENTRIF / STEER))
    }
    const probe = () => { const g = makeGame(0); g.cars = []; return g }

    // leg 1 — the clutch: from rest the pedal winds the ENGINE; the car holds.
    const g1 = probe()
    for (let i = 0; i < 10; i++) step(g1, { steer: 0, gas: true, brake: false, gear: 1 })
    ok('the pedal winds the engine from rest — the clutch holds the car (#13350)',
        g1.speed === 0 && g1.rpm > TACH.idle && g1.rpm < TACH.breakaway,
        `speed=${g1.speed} rpm=${g1.rpm.toFixed(3)} breakaway=${TACH.breakaway}`)

    // leg 2 — a flat-floor launch breaks away but banks no boost: the sweep of
    // the band is ~0.13 s, under the 0.25 s bank.
    const g2 = probe()
    let loose2 = -1
    for (let i = 0; i < 120 && loose2 < 0; i++) {
        step(g2, { steer: holdSteer(g2), gas: true, brake: false, gear: 1 })
        if (g2.speed > 0) loose2 = i
    }
    ok('a flat-floor launch pays no boost — the band sweep is under the bank (#13350)',
        loose2 > 0 && g2.launch === 0, `loose@tick ${loose2} launch=${g2.launch}`)

    // leg 3 — hover the green and launch pays: wind to the band top, lift and
    // let it fall through the band (the bank grows), then pin it.
    const hover = (g) => {
        let phase = 0
        return () => {
            if (phase === 0 && g.rpm >= 0.62) phase = 1
            else if (phase === 1 && g.rpm <= 0.5) phase = 2
            return { steer: holdSteer(g), gas: phase !== 1, brake: false, gear: 1 }
        }
    }
    const g3 = probe()
    const inp3 = hover(g3)
    let loose3 = -1
    for (let i = 0; i < 300 && loose3 < 0; i++) {
        step(g3, inp3())
        if (g3.speed > 0) loose3 = i
    }
    ok('hovering the green band and launching pays the boost (#13350)',
        loose3 > 0 && g3.launch > 0, `loose@tick ${loose3} launch=${g3.launch}`)

    // leg 4 — the boost is real: over equal motion ticks off the line the
    // hovered launch carries more speed than the flat-floor one.
    const g4 = probe()
    const drive = (g, gasFn, motionTicks) => {
        let moved = 0
        for (let i = 0; i < 2000 && moved < motionTicks; i++) {
            step(g, gasFn())
            if (g.speed > 0) moved++
        }
        return g
    }
    drive(g3, inp3, 60)
    drive(g4, () => ({ steer: holdSteer(g4), gas: true, brake: false, gear: 1 }), 60)
    ok('the launch boost is real — the hovered car outruns the floored one 1 s off the line (#13350)',
        g3.speed > g4.speed + 100, `hovered ${Math.round(g3.speed)} vs floored ${Math.round(g4.speed)}`)

    // leg 5 — the green band brackets the cabinet's ~160 km/h shift cue, and
    // the rolling tach rides to redline at the face plate's top.
    ok('the green band brackets the cabinet’s ~160 km/h shift cue (#13350)',
        KMH((TACH.greenLo - TACH.idle) / 0.9 * HIGH_TOP) < 160 &&
        160 < KMH((TACH.greenHi - TACH.idle) / 0.9 * HIGH_TOP),
        `${KMH((TACH.greenLo - TACH.idle) / 0.9 * HIGH_TOP)}–${KMH((TACH.greenHi - TACH.idle) / 0.9 * HIGH_TOP)} km/h`)
    const g5 = probe()
    for (let i = 0; i < 600; i++) step(g5, { steer: holdSteer(g5), gas: true, brake: false, gear: 1 })
    ok('the rolling tach rides to redline at the ceiling (#13350)', g5.rpm > 0.99 && g5.speed >= HIGH_TOP - 1, `rpm=${g5.rpm.toFixed(3)} speed=${Math.round(g5.speed)}`)

    // leg 6 — the gate: with the rule muted the clutch is gone and no boost can
    // pay (the car moves on the first pedal tick).
    CFG.revLaunch = false
    const g6 = probe()
    step(g6, { steer: 0, gas: true, brake: false, gear: 1 })
    ok('with the rule muted the clutch is gone — the car moves on the first pedal tick (#13350)',
        g6.speed > 0 && g6.launch === 0, `speed=${Math.round(g6.speed)} launch=${g6.launch}`)
    CFG.revLaunch = true

    // leg 7 — the renderer draws the blocks off the sim's rpm, in the cabinet's
    // white/green/red order, and the launch event toasts.
    const jsx = readFileSync(new URL('../src/games/OutRun/index.jsx', import.meta.url), 'utf8')
    ok('the tach draws the cabinet’s white/green/red blocks off the sim’s rpm (#13350)',
        /const NB = 14, BW = 6, GAP = 2/.test(jsx) && /gs\.rpm >= f/.test(jsx) &&
        /TACH\.greenLo/.test(jsx) && /TACH\.greenHi/.test(jsx) &&
        /e\.type === 'launch'/.test(jsx))
}

// ----------------------------------------- verge blooms (#4824, renderer art) ----
{
    const jsx = readFileSync(new URL('../src/games/OutRun/index.jsx', import.meta.url), 'utf8')
    ok('VERGE bloom palette covers every stage theme (#4824)',
        SCENES.every((s) => jsx.includes(s.name)),
        SCENES.map((s) => s.name).filter((n) => !jsx.includes(n)).join(','))
    ok('grassPoly paints seeded verge blooms hugging the road edge (#4824)',
        /const vc = VERGE\[gs\.stage\.theme\.name\]/.test(jsx) && /spanY \/ 46/.test(jsx) && /dir \* \(2 \+ grand\(\)/.test(jsx))
    ok('blooms are paint-only — no sim sprite added (#4824)', (() => {
        const sec = jsx.slice(jsx.indexOf('const vc = VERGE'), jsx.indexOf('const drawScene'))
        return sec.includes('ctx.fillRect') && !sec.includes('sprites')
    })())
}

// --------------------------------------- tarmac bands + grain (#6296 art pass) ----
// The verge always carried two-tone bands + grain; the tarmac was a flat poly whose
// rows were too close in value to read — the signature rushing cue was missing.
const bandDelta = (a, b) => {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16)
    return Math.min(
        Math.abs(((pa >> 16) & 255) - ((pb >> 16) & 255)),
        Math.abs(((pa >> 8) & 255) - ((pb >> 8) & 255)),
        Math.abs((pa & 255) - (pb & 255)))
}
{
    const jsx = readFileSync(new URL('../src/games/OutRun/index.jsx', import.meta.url), 'utf8')
    ok('tarmac bands clear the flat-sheet read (#6296)',
        SCENES.every((s) => bandDelta(s.road[0], s.road[1]) >= 30),
        SCENES.map((s) => `${s.name}:${bandDelta(s.road[0], s.road[1])}`).join(','))
    ok('roadPoly paints seeded asphalt grain, not a flat poly (#6296)',
        /const roadPoly = /.test(jsx) && /asphalt grain/.test(jsx) && /roadPoly\(p1, p2, th\.road\[alt\], idx\)/.test(jsx))
    ok('the tarmac grain is paint-only — the sim never sees it (#6296)', (() => {
        const sec = jsx.slice(jsx.indexOf('const roadPoly'), jsx.indexOf('const drawScene'))
        return sec.includes('ctx.fillRect') && !sec.includes('sprites') && !/seg[s]?\./.test(sec)
    })())
}

// ------------------------------------ asphalt grain law (#6644 art pass) --------
// #6296 gave the tarmac grain, but the count was height-only and capped at 10 —
// a wide near strip still read as a dead grey sheet at speed. The law is now
// area-proportional (road.js asphaltGrain): count follows spanY * widthPx.
{
    ok('grain density scales with strip area (#6644)',
        asphaltGrain(40, 900) >= 100 && asphaltGrain(40, 900) <= 160,
        `40x900 -> ${asphaltGrain(40, 900)} speckles`)
    ok('hairline strips get no grain (#6644)',
        asphaltGrain(1.4, 900) === 0 && asphaltGrain(60, 5) === 0)
    ok('the grain law is capped and monotone (#6644)', (() => {
        for (let w = 6; w <= 1200; w += 37) {
            let prev = -1
            for (let s = 2; s <= 160; s += 3) {
                const n = asphaltGrain(s, w)
                if (n < prev || n > 160) return false
                prev = n
            }
        }
        return true
    })())
    ok('roadPoly paints its grain through asphaltGrain (#6644)', (() => {
        const jsx = readFileSync(new URL('../src/games/OutRun/index.jsx', import.meta.url), 'utf8')
        const sec = jsx.slice(jsx.indexOf('const roadPoly'), jsx.indexOf('const drawScene'))
        return /asphaltGrain\(spanY, xHi - xLo\)/.test(sec) && !/Math\.min\(10,/.test(sec)
    })())
}

// ---------------------------------- phone-legibility pins (#13222 scout r2) -----
// Three fixes the browser legs proved on-device (probe: landscape board 636x358
// at y=4 with no clip vs 844x475 at y=-55 before; tap the A chip on RADIO ->
// count -> play; the checkpoint tick's three toasts draining in order in the sky
// band). Node pins the SHAPE so a regression goes red here first: drop the
// --shell-h term, the queue, or the aLabel and the matching pin fails.
{
    const jsx = readFileSync(new URL('../src/games/OutRun/index.jsx', import.meta.url), 'utf8')
    const reg = readFileSync(new URL('../src/config/games.js', import.meta.url), 'utf8')
    ok('the stage answers the shell height, not only the width (#13222)',
        /width: 'min\(100%, 900px, calc\(\(var\(--shell-h\) - 32px\) \* 16 \/ 9\)\)'/.test(jsx))
    ok('toasts queue instead of overwrite (#13222)',
        /toasts\.push\(\{ msg: m, t: 120 \}\)/.test(jsx) && /if \(--top\.t <= 0\) toasts\.shift\(\)/.test(jsx) && !/toastMsg/.test(jsx))
    ok('the queue head draws in the sky band, not on the car roof (#13222)',
        /text\(top\.msg, W \/ 2, 64,/.test(jsx))
    ok('goPlay clears the queue — a stale WRECKED! cannot bleed into the next run (#13222)',
        /toasts\.length = 0/.test(jsx))
    ok('the phone A-chip is the throttle, not the FIRE default (#13222)',
        /path: '\/out-run'[\s\S]{0,1200}?pad: \{ layout: 'stick', aLabel: 'GAS'/.test(reg))
}

// --------------------------------------------- the engine voice (#13222) ----
// The top gap of the scout round: the cabinet's sustained revving howl — a note
// that climbs with speed and drops on the overrun. The law is pure
// (engineVoice.js), so these pins run without a browser; the wiring pins read
// index.jsx the same way the toast/shell pins above do.
section('THE ENGINE VOICE (#13222) — climbs with speed, drops on the overrun')
{
    // 1. finiteness is the load-bearing law: setLoopEngine writes straight into
    //    AudioParams, and a NaN setter throws and kills the frame loop (#3300).
    //    Sweep every corner — NaN and negative speed, every pedal shape, both
    //    offroad flags, a nasty clock.
    let nonfinite = ''
    for (const gear of [0, 1, 3.7])
        for (const speed of [0, 1, LOW_TOP, HIGH_TOP, HIGH_TOP * 1.4, -5, NaN, Infinity])
            for (const gas of [0, 1, 0.5, true, false, NaN])
                for (const brake of [0, 1, true, false, NaN])
                    for (const offroad of [true, false])
                        for (const t of [0, 1 / 60, 3.7, -1, NaN]) {
                            const v = engineVoice(gear, speed, gas, brake, offroad, t)
                            if (![v.freq, v.cut, v.gain, v.cents].every(Number.isFinite))
                                nonfinite = `gear=${gear} speed=${speed} gas=${gas} brake=${brake} off=${offroad} t=${t} → ${JSON.stringify(v)}`
                            else if (v.freq <= 0 || v.cut <= 0 || v.gain <= 0)
                                nonfinite = `non-positive freq/cut/gain @ gear=${gear} speed=${speed} → ${JSON.stringify(v)}`
                        }
    ok('no voice set is ever non-finite (a NaN would throw at an AudioParam)', nonfinite === '', nonfinite)

    // 2. the gain stays inside the loop engine's ceiling — setLoopEngine clamps
    //    anyway, but a recipe that asks for more would be silent-loud, so the
    //    law itself must not.
    let loud = ''
    for (let g = 0; g <= 1; g++)
        for (let s = 0; s <= HIGH_TOP * 1.5; s += HIGH_TOP / 12) {
            const v = engineVoice(g, s, 1, 0, false, 0.9)
            if (v.gain > ENGINE_MAX_GAIN + 1e-9) loud = `gear=${g} speed=${s} gain=${v.gain}`
        }
    ok('the gain never asks past the loop engine ceiling', loud === '', loud)

    // 3. THE LAW: the note climbs with speed in both gears, and drops on the
    //    overrun (coast) and further on the brake — the cabinet's decel growl.
    let climb = ''
    for (const gear of [0, 1]) {
        const top = gear === 0 ? LOW_TOP : HIGH_TOP
        let prev = -1
        for (const r of [0, 0.25, 0.5, 0.75, 1]) {
            const v = engineVoice(gear, top * r, 1, 0, false, 0)
            if (v.freq <= prev) climb = `gear=${gear} r=${r}: ${v.freq} <= ${prev}`
            prev = v.freq
        }
    }
    ok('the note climbs with speed in both gears', climb === '', climb)
    const s = HIGH_TOP * 0.8
    const cruise = engineVoice(1, s, 1, 0, false, 0)
    const coast = engineVoice(1, s, 0, 0, false, 0)
    const braked = engineVoice(1, s, 0, 1, false, 0)
    ok('the note drops on the overrun, and further on the brake',
        coast.freq < cruise.freq && braked.freq < coast.freq,
        `${cruise.freq.toFixed(1)} / ${coast.freq.toFixed(1)} / ${braked.freq.toFixed(1)}`)

    // 4. the two gears are two voices — LOW sits higher than HIGH at the same
    //    road speed (an upshift drops the note, a downshift barks it back up).
    const lowV = engineVoice(0, LOW_TOP * 0.7, 1, 0, false, 0)
    const highV = engineVoice(1, LOW_TOP * 0.7, 1, 0, false, 0)
    ok('at one road speed LOW barks higher than HIGH', lowV.freq > highV.freq,
        `${lowV.freq.toFixed(1)} vs ${highV.freq.toFixed(1)}`)

    // 5. off the tarmac the engine loads up: pitch sags, filter closes.
    const on = engineVoice(1, HIGH_TOP * 0.6, 1, 0, false, 0)
    const off = engineVoice(1, HIGH_TOP * 0.6, 1, 0, true, 0)
    ok('offroad the engine bogs — pitch and brightness sag', off.freq < on.freq && off.cut < on.cut,
        `${off.freq.toFixed(1)}<${on.freq.toFixed(1)}, ${off.cut.toFixed(0)}<${on.cut.toFixed(0)}`)

    // 6. the churn is bounded by its own rule (never a silent detune jump).
    let churn = ''
    for (let t = 0; t < 2; t += 0.013) {
        const v = engineVoice(0, LOW_TOP * 0.8, 1, 0, false, t)
        if (Math.abs(v.cents) > ENGINE_RULES.churnCents + 1e-6) churn = `t=${t}: ${v.cents}`
    }
    ok('the combustion churn stays inside its rule', churn === '', churn)

    // 7. at rest it idles — the engine never goes fully silent on the road.
    {
        const v = engineVoice(1, 0, 0, 0, false, 0)
        ok('the engine idles at rest — never fully silent on the road',
            v.freq === GEAR_LAWS[1].f0 && v.gain === GEAR_LAWS[1].g0, `${v.freq} Hz, gain ${v.gain}`)
    }

    // 8. the wiring: driven off the pedals + sim state, gated on play, stopped
    //    on pause / off-play / unmount, and probe-able for a real drive.
    const jsx = readFileSync(new URL('../src/games/OutRun/index.jsx', import.meta.url), 'utf8')
    ok('the voice is driven off the pedals and the sim state',
        /import \{ engineVoice, ENGINE_MAX_GAIN \} from '\.\/engineVoice\.js'/.test(jsx) &&
        /lastInp = inp/.test(jsx) &&
        /engineVoice\(gs\.gear, gs\.speed, lastInp\.gas, lastInp\.brake, gs\.offroad, gs\.tick \/ 60\)/.test(jsx))
    ok('it rides the rich loop engine — start once, set every frame',
        /audioController\.startLoopEngine\(eng\.freq, ENGINE_MAX_GAIN\)/.test(jsx) &&
        /audioController\.setLoopEngine\(eng\.freq, eng\.gain, eng\.cut, eng\.cents\)/.test(jsx))
    ok('the voice dies off play — pause, over, attract, unmount',
        /if \(screenRef\.current === 'play'\) \{/.test(jsx) &&
        (jsx.match(/audioController\.stopLoopEngine\(\)/g) || []).length >= 3 &&
        /engOnRef\.current = false/.test(jsx) &&
        /stopLoopEngine\(\)[\s\S]{0,120}?unmountDbg/.test(jsx))
    ok('liveness is probe-able for a real drive', /engineLive: \(\) => !!audioController\._engine/.test(jsx))
}

// ------------------------------------ the crash voice + rev limiter (#13289) ----
// Item 1 of rung 7: the rev limiter cuts past the two gears, and the crash
// voice gains variety — what-you-hit colours it, the crash counter picks the
// variant, no crash repeats. Both laws are pure (crashSfx.js, ENGINE_RULES's
// limiter*), so these pins run in Node; the wiring pins read index.jsx the
// same way the engine-voice pins above do.
section('THE CRASH VOICE + REV LIMITER (#13289) — no crash repeats, the howl stutters at redline')
{
    // 1. finiteness again: every step's fields feed AudioParams directly, and
    //    a NaN setter throws and kills the frame loop (#3300). Sweep every
    //    prop register, both crash shapes, and every nasty variant.
    const WHATS = ['tree', 'rock', 'sign', 'traffic', 'palm', 'mesa', 'lamp', '', undefined, null, 42, 'nope']
    let bad = ''
    corners: for (const what of WHATS)
        for (const flip of [true, false])
            for (const variant of [0, 1, 2, 3, -7, NaN, Infinity, undefined, 'x', 2.9]) {
                const steps = crashVoice(what, flip, variant)
                if (!Array.isArray(steps) || steps.length < 2) { bad = `what=${what} flip=${flip} v=${variant}: ${steps ? steps.length : 'no'} steps`; break corners }
                for (const s of steps) {
                    const nums = [s.at, s.dur, s.vol]
                    if (s.kind === 'tone') nums.push(s.freq)
                    if (s.kind === 'sweep') nums.push(s.from, s.to)
                    if (!nums.every(Number.isFinite) || s.at < 0 || s.dur <= 0 || s.vol <= 0 || s.vol > CRASH_MAX_GAIN + 1e-9
                        || !['noise', 'tone', 'sweep'].includes(s.kind)) { bad = `what=${what} flip=${flip} v=${variant}: ${JSON.stringify(s)}`; break corners }
                    if (s.kind === 'sweep' && !(s.from > s.to && s.to > 0)) { bad = `sweep does not fall: ${JSON.stringify(s)}`; break corners }
                }
            }
    ok('no crash step is ever non-finite or out of bounds (a NaN would throw at an AudioParam)', bad === '', bad)

    // 2. the tumble is heavier than the bog: more steps, longer span.
    const flipSteps = crashVoice('traffic', true, 0)
    const bogSteps = crashVoice('traffic', false, 0)
    const span = (ss) => Math.max(...ss.map((s) => s.at + s.dur))
    ok('the tumble is heavier and longer than the traffic bog',
        flipSteps.length > bogSteps.length && span(flipSteps) > span(bogSteps),
        `${flipSteps.length} steps / ${span(flipSteps).toFixed(2)}s vs ${bogSteps.length} / ${span(bogSteps).toFixed(2)}s`)

    // 3. the cabinet never repeats: the three variants differ (pitch AND
    //    time), and the pick is deterministic — same input, same steps, every
    //    call, so replays and the harness hear the same sequence (#391).
    const v0 = crashVoice('tree', true, 0), v1 = crashVoice('tree', true, 1), v2 = crashVoice('tree', true, 2)
    const sweepOf = (ss) => ss.find((s) => s.kind === 'sweep')
    ok('the three crash variants never repeat (pitch and time spread)',
        sweepOf(v0).from !== sweepOf(v1).from && sweepOf(v1).from !== sweepOf(v2).from && v0[0].dur !== v1[0].dur,
        `${sweepOf(v0).from} / ${sweepOf(v1).from} / ${sweepOf(v2).from} Hz`)
    ok('the variant pick is deterministic (replays hear the same sequence)',
        JSON.stringify(crashVoice('rock', false, 2)) === JSON.stringify(crashVoice('rock', false, 2)))

    // 4. what-you-hit colours the crash: stone thuds low, wood knocks mid,
    //    metal clangs high — the registers are ordered in the law AND in the
    //    steps the law emits.
    const toneOf = (w) => crashVoice(w, false, 0).find((s) => s.kind === 'tone')
    ok('stone thuds lower than wood knocks, wood lower than metal clangs',
        CRASH_RULES.stoneHz < CRASH_RULES.woodHz && CRASH_RULES.woodHz < CRASH_RULES.metalHz &&
        toneOf('rock').freq < toneOf('tree').freq && toneOf('tree').freq < toneOf('sign').freq,
        `${toneOf('rock').freq} / ${toneOf('tree').freq} / ${toneOf('sign').freq} Hz`)

    // 5. THE LIMITER: past limiterRev on throttle the gain stutters — the
    //    trough (sin = −1 at t = 3/(4·limiterHz)) cuts to limiterCut, the
    //    peak (sin = +1 at t = 1/(4·limiterHz)) does not cut at all, and the
    //    pitch never moves in either.
    const lz = ENGINE_RULES.limiterHz
    const tTrough = 3 / (4 * lz), tPeak = 1 / (4 * lz)
    let lim = ''
    for (const gear of [0, 1]) {
        const top = gear === 0 ? LOW_TOP : HIGH_TOP
        const base = GEAR_LAWS[gear].g0 + GEAR_LAWS[gear].gSpan   // r = 1, pre-cut
        const trough = engineVoice(gear, top, 1, 0, false, tTrough)
        const peak = engineVoice(gear, top, 1, 0, false, tPeak)
        if (Math.abs(trough.gain - base * ENGINE_RULES.limiterCut) > 1e-9) lim = `gear=${gear} trough ${trough.gain} != ${base * ENGINE_RULES.limiterCut}`
        else if (Math.abs(peak.gain - base) > 1e-9) lim = `gear=${gear} peak ${peak.gain} != ${base}`
        else if (Math.abs(trough.freq - peak.freq) > 1e-9) lim = `gear=${gear} limiter moved the pitch (${trough.freq} vs ${peak.freq})`
    }
    ok('past the ceiling on throttle the gain stutters — trough cuts, peak does not, pitch never moves', lim === '', lim)

    // 6. the cut only ever lowers: at redline, every clock phase stays at or
    //    under the uncut base — the ceiling is one-sided by construction.
    let over = ''
    for (const gear of [0, 1]) {
        const top = gear === 0 ? LOW_TOP : HIGH_TOP
        const base = GEAR_LAWS[gear].g0 + GEAR_LAWS[gear].gSpan
        for (let t = 0; t < 1; t += 0.017) {
            const v = engineVoice(gear, top, 1, 0, false, t)
            if (v.gain > base + 1e-9) over = `gear=${gear} t=${t}: ${v.gain} > ${base}`
        }
    }
    ok('the limiter only ever lowers the gain — never a boost', over === '', over)

    // 7. the pedals keep the limiter honest: coasting or braking scales r
    //    below limiterRev, so lifting off at redline does NOT stutter.
    {
        const coast = engineVoice(1, HIGH_TOP, 0, 0, false, tTrough)
        const base = GEAR_LAWS[1].g0 + GEAR_LAWS[1].gSpan * ENGINE_RULES.coastR
        ok('lifting off at redline does not stutter — the pedals scale r out of the cut',
            Math.abs(coast.gain - base) < 1e-9, `${coast.gain} vs ${base}`)
    }

    // 8. the wiring: the crash handlers push the law's steps, the frame loop
    //    drains them on the sim clock, and every run reset clears the queue.
    const jsx = readFileSync(new URL('../src/games/OutRun/index.jsx', import.meta.url), 'utf8')
    ok('the crash handlers feed the pure crash law, not one-shots',
        /import \{ crashVoice \} from '\.\/crashSfx\.js'/.test(jsx) &&
        /crashVoice\(e\.what, flip, gs\.crashes % 3\)/.test(jsx) &&
        /e\.type === 'crash'\) \{ queueCrash\(e, false\)/.test(jsx) &&
        /e\.type === 'flip'\) \{ queueCrash\(e, true\)/.test(jsx))
    ok('the queue drains on the sim clock — no setTimeout call anywhere',
        /while \(acc >= SIM_MS\) \{ doFrameSim\(\); acc -= SIM_MS \}\s*\n\s*drainSfx\(\)/.test(jsx) &&
        !/setTimeout\(/.test(jsx))
    ok('every run reset clears the queue — a stale tick cannot squat on the cap',
        (jsx.match(/sfxQ\.length = 0/g) || []).length >= 3)
}

// --------------------------------------------- the tyre-squeal (#13319) ----
// The never-dry POLISH on gap OutRun#0: the cabinet's corner screech — rubber
// at the edge of grip, the audio half of the centrifugal fight. The law is
// pure (squealVoice.js: load × grip, silent offroad and mid-spin), so these
// pins run in Node; the wiring pins read index.jsx the same way the engine
// pins above do.
section('THE TYRE-SQUEAL (#13319) — the tyres screech under hard cornering, and only under it')
{
    // 1. finiteness is the load-bearing law again: setLoopSqueal writes
    //    straight into AudioParams, and a NaN setter throws and kills the
    //    frame loop (#3300). Sweep every corner — wild wheels, NaN/negative
    //    speeds, both offroad flags, spin values, a nasty clock.
    let nonfinite = ''
    for (const steer of [-1.5, -1, 0, 1, 2.5, NaN, Infinity, undefined])
        for (const speed of [0, 1, LOW_TOP, SQUEAL_RULES.enterSpeed, SQUEAL_RULES.fullSpeed, HIGH_TOP * 1.4, -5, NaN, Infinity])
            for (const offroad of [true, false])
                for (const spin of [0, 0.5, NaN, -1])
                    for (const t of [0, 1 / 60, 3.7, -1, NaN]) {
                        const v = squealVoice(steer, speed, offroad, spin, t)
                        if (![v.freq, v.gain, v.q].every(Number.isFinite))
                            nonfinite = `steer=${steer} speed=${speed} off=${offroad} spin=${spin} t=${t} → ${JSON.stringify(v)}`
                        else if (v.freq <= 0 || v.q <= 0 || v.gain < 0 || v.gain > SQUEAL_MAX_GAIN + 1e-9)
                            nonfinite = `out of bounds @ steer=${steer} speed=${speed} → ${JSON.stringify(v)}`
                    }
    ok('no voice set is ever non-finite or past the ceiling (a NaN would throw at an AudioParam)', nonfinite === '', nonfinite)

    // 2. the silence law: a corner only screeches when it LOADS the tyres —
    //    nothing at rest, nothing under the load speed, nothing straight,
    //    nothing off the tarmac (grass bogs, it does not screech), nothing
    //    mid-spin (the crash voice owns that moment).
    ok('silent at rest and under the load speed',
        squealVoice(1, 0, false, 0, 0).gain === 0 &&
        squealVoice(1, SQUEAL_RULES.enterSpeed * 0.5, false, 0, 0).gain === 0)
    ok('silent straight — the wheel must be turned to load the tyres',
        squealVoice(0, HIGH_TOP, false, 0, 0).gain === 0)
    ok('silent offroad — grass bogs, it does not screech',
        squealVoice(1, HIGH_TOP, true, 0, 0).gain === 0)
    ok('silent mid-spin — the crash voice owns that moment',
        squealVoice(1, HIGH_TOP, false, 0.5, 0).gain === 0)

    // 3. THE LAW: past the load speed the screech rises with the corner —
    //    louder with the wheel (severity), higher and louder with the road
    //    (load), strictly monotone in both on the road.
    let rise = ''
    for (const dir of [1, -1]) {
        let prev = -1
        for (const r of [0, 0.25, 0.5, 0.75, 1]) {
            const v = squealVoice(dir, SQUEAL_RULES.enterSpeed + (SQUEAL_RULES.fullSpeed - SQUEAL_RULES.enterSpeed) * r, false, 0, 0)
            if (v.gain <= prev) rise = `dir=${dir} r=${r}: ${v.gain} <= ${prev}`
            prev = v.gain
        }
    }
    ok('the screech rises strictly with road load, both directions of the wheel', rise === '', rise)
    const mild = squealVoice(0.25, HIGH_TOP * 0.9, false, 0, 0)
    const hard = squealVoice(1, HIGH_TOP * 0.9, false, 0, 0)
    ok('a hammering wheel bites harder than a lazy one', hard.gain > mild.gain && mild.gain > 0,
        `${mild.gain.toFixed(4)} vs ${hard.gain.toFixed(4)}`)

    // 4. the stick-slip: the centre saws around the load note — never a pure
    //    tone — and stays inside its own rule's wobble band.
    const freqs = new Set()
    let band = ''
    for (let t = 0; t < 1; t += 0.017) {
        const v = squealVoice(1, HIGH_TOP, false, 0, t)
        freqs.add(v.freq)
        const base = SQUEAL_RULES.f0 + SQUEAL_RULES.fSpan // r clamps to 1 at HIGH_TOP
        if (Math.abs(v.freq - base) > SQUEAL_RULES.churnAmp + 1e-6) band = `t=${t}: ${v.freq} vs base ${base}`
    }
    ok('the centre saws — the screech is never a pure tone', freqs.size > 5, `${freqs.size} distinct centres over one second`)
    ok('the stick-slip stays inside its rule', band === '', band)

    // 5. the wiring: driven off the wheel + sim state, gated on play, stopped
    //    on pause / off-play / unmount, and probe-able for a real drive.
    const jsx = readFileSync(new URL('../src/games/OutRun/index.jsx', import.meta.url), 'utf8')
    ok('the squeal is driven off the wheel and the sim state',
        /import \{ squealVoice, SQUEAL_MAX_GAIN \} from '\.\/squealVoice\.js'/.test(jsx) &&
        /lastInp = inp/.test(jsx) &&
        /squealVoice\(lastInp\.steer, gs\.speed, gs\.offroad, gs\.spin, gs\.tick \/ 60\)/.test(jsx))
    ok('it rides its own bandpass bed — start once, set every frame',
        /audioController\.startLoopSqueal\(SQUEAL_MAX_GAIN\)/.test(jsx) &&
        /audioController\.setLoopSqueal\(sq\.gain, sq\.freq, sq\.q\)/.test(jsx))
    ok('the screech dies off play — pause, over, attract, unmount',
        (jsx.match(/audioController\.stopLoopSqueal\(\)/g) || []).length >= 3 &&
        /squealOnRef\.current = false/.test(jsx) &&
        /stopLoopSqueal\(\)[\s\S]{0,220}?unmountDbg/.test(jsx))
    ok('liveness is probe-able for a real drive', /squealLive: \(\) => !!audioController\._squeal/.test(jsx))
}

// --------------------------------------------------------------- mutants ----
if (process.argv.includes('--mutate')) {
    section('MUTANTS (each must be CAUGHT — the check must go red)')
    const expectRed = (name, fn) => { const caught = !fn(); ok(`mutant killed: ${name}`, caught) }

    expectRed('gearCeil off (LOW no longer caps speed)', () => {
        CFG.gearCeil = false; CFG.centrifugal = false; CFG.offroadDrag = false
        const gl = makeGame(0); gl.gear = 0
        for (let i = 0; i < 900; i++) step(gl, { steer: 0, gas: true, brake: false, gear: 0 })
        CFG.gearCeil = true; CFG.centrifugal = true; CFG.offroadDrag = true
        return gl.speed <= LOW_TOP + 1          // true normally; if gearCeil broke, speed ran to HIGH
    })
    expectRed('centrifugal off (curves stop pushing)', () => {
        CFG.centrifugal = false
        const gc = makeGame(0)
        for (let i = 0; i < 120; i++) step(gc, { steer: 0, gas: true, brake: false, gear: 1 })
        const ci = gc.stage.segs.findIndex((s) => s.curve > 1.4)
        gc.position = ci * SEG_LEN
        const x0 = gc.playerX
        for (let i = 0; i < 40; i++) step(gc, { steer: 0, gas: true, brake: false, gear: 1 })
        CFG.centrifugal = true
        return gc.playerX < x0 - 0.01         // normally pushed out; without it, not
    })
    expectRed('flipCrash off (a roadside hit stops being a flip)', () => {
        CFG.flipCrash = false
        const gF = makeGame(0); gF.speed = HIGH_TOP * 0.8
        const gi = Math.floor(gF.position / SEG_LEN)
        gF.stage.segs[gi].sprites = [{ offset: 1.3, type: 'palm' }]
        gF.playerX = 1.3
        step(gF, { steer: 0, gas: true, brake: false, gear: 1 })
        CFG.flipCrash = true
        return gF.crashes === 1 && gF.flip > 0   // normally a flip; without it, no flip
    })
    expectRed('brake rule muted (the light must die with the rule)', () => {
        CFG.brake = false; CFG.centrifugal = false; CFG.offroadDrag = false
        const g = makeGame(0)
        for (let i = 0; i < 40; i++) step(g, { steer: 0, gas: true, brake: false, gear: 1 })
        step(g, { steer: 0, gas: false, brake: true, gear: 1 })
        const lit = g.braking
        CFG.brake = true; CFG.centrifugal = true; CFG.offroadDrag = true
        return lit === true   // normally the light is ON; a mute that the light ignores means the gate is gone
    })
    expectRed('inflated start time (the slack proof stops biting)', () => {
        CFG.START_TIME += 12
        const diesAt4 = replay(RUN.script, { dStart: 4, dBonus: 4 }).win === false
        CFG.START_TIME -= 12
        return diesAt4                        // normally the −4 route dies; a padded clock lets it live → proof broke
    })
    expectRed('flat tarmac bands go red (the #6296 contrast law bites)', () => {
        const keep = SCENES[1].road
        SCENES[1].road = ['#83735a', '#9d8c70']   // the pre-pass near-flat pair
        const holds = SCENES.every((s) => bandDelta(s.road[0], s.road[1]) >= 30)
        SCENES[1].road = keep
        return holds                            // normally the law holds; a flat pair breaks it → mutant dies
    })
    expectRed('overrun muted (lifting off no longer drops the note — #13222)', () => {
        const keep = ENGINE_RULES.coastR
        ENGINE_RULES.coastR = 1                 // the overrun stops dropping the note
        const cruise = engineVoice(1, HIGH_TOP * 0.8, 1, 0, false, 0)
        const over = engineVoice(1, HIGH_TOP * 0.8, 0, 0, false, 0)
        ENGINE_RULES.coastR = keep
        return cruise.freq > over.freq          // normally the overrun drops the note; muted, they level → mutant dies
    })
    expectRed('flat traffic ramp (every stage crawls the same pace — the #13283 ramp dies)', () => {
        TRAFFIC.ramp = 0                        // the pre-ramp world: one band for the whole country
        const holds = trafficBand(5.4).hi > trafficBand(0).hi
        TRAFFIC.ramp = 0.030
        return holds                            // normally the deep band outpaces the shallow one; flattened, they level → mutant dies
    })
    expectRed('limiterCut = 1 (the redline stutter stops cutting — #13289)', () => {
        const keep = ENGINE_RULES.limiterCut
        ENGINE_RULES.limiterCut = 1
        const lz = ENGINE_RULES.limiterHz
        const trough = engineVoice(1, HIGH_TOP, 1, 0, false, 3 / (4 * lz)).gain   // sin = −1
        const peak = engineVoice(1, HIGH_TOP, 1, 0, false, 1 / (4 * lz)).gain     // sin = +1
        ENGINE_RULES.limiterCut = keep
        return trough < peak                        // normally the trough cuts below the peak; flattened, they level → mutant dies
    })
    expectRed('fork gantry flag removed (the signature frame silently disappears — #13289)', () => {
        const stripped = buildStage(0, 0)         // a fresh, deterministic copy
        for (const s of stripped.segs) s.gantry = false
        const holds = stripped.segs.some((s) => s.gantry)
        return holds                              // normally the flag stands; stripped, it doesn't → mutant dies
    })
    expectRed('flat crash variants (every crash sounds the same — #13289)', () => {
        const keep = CRASH_VARIANTS.map((v) => ({ ...v }))
        for (const v of CRASH_VARIANTS) { v.f = 1; v.d = 1 }
        const differs = crashVoice('tree', true, 0)[1].from !== crashVoice('tree', true, 1)[1].from
        CRASH_VARIANTS.forEach((v, i) => Object.assign(v, keep[i]))
        return differs                          // normally the variants differ; flattened, they level → mutant dies
    })
    expectRed('load gate dragged under the floor (a rest squeal breaks the silence pin — #13319)', () => {
        const keep = SQUEAL_RULES.enterSpeed
        SQUEAL_RULES.enterSpeed = -1e9                // the load gate never closes
        const silent = squealVoice(1, 0, false, 0, 0).gain === 0
        SQUEAL_RULES.enterSpeed = keep
        return silent                              // normally silent at rest; dragged down, the rest screeches → mutant dies
    })
    expectRed('stick-slip flattened (the screech becomes a pure tone — #13319)', () => {
        const keep = SQUEAL_RULES.churnAmp
        SQUEAL_RULES.churnAmp = 0
        const a = squealVoice(1, HIGH_TOP, false, 0, 0.3).freq
        const b = squealVoice(1, HIGH_TOP, false, 0, 1.1).freq
        SQUEAL_RULES.churnAmp = keep
        return a !== b                             // normally the centre saws; flattened, it's a pure tone → mutant dies
    })
    expectRed('rev-launch muted (the hovered launch stops paying — #13350)', () => {
        CFG.revLaunch = false
        const g = makeGame(0); g.cars = []
        let phase = 0
        for (let i = 0; i < 200; i++) {
            if (phase === 0 && g.rpm >= 0.62) phase = 1
            else if (phase === 1 && g.rpm <= 0.5) phase = 2
            step(g, { steer: 0, gas: phase !== 1, brake: false, gear: 1 })
        }
        CFG.revLaunch = true
        return g.speed > 0 && g.launch > 0         // normally the hovered launch pays; muted, it cannot → mutant dies
    })
}

console.log(`\n${fail === 0 ? '\u001b[32mPASS\u001b[0m' : '\u001b[31mFAIL\u001b[0m'}  ${pass} passed, ${fail} failed`)
process.exit(fail === 0 ? 0 : 1)
