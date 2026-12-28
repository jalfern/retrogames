// RALLY CHECK — the RALLY CO-DRIVER harness (#1251). Pure Node: the sim is
// the whole game's truth, so every rule is pinned here without a browser.
//
//   1. the stage is real   — seeded ribbons with >= 10 corners, and crests
//                            that genuinely hide the next corner (honesty)
//   2. the co-driver is honest — the CPU calls each corner once, in order,
//                            with the true dir/sev; late and missed calls
//                            are graded by the ledger
//   3. the note grammar    — the pad edges and the spoken path
//   4. it is deterministic — same seed, same pads → same digest
//   5. it can be won       — the CPU pair (autopilot + co-driver) finishes
//                            two laps on several seeds
//
// Run: npm run rallycheck   (no dev server needed)

import { readFileSync } from 'node:fs'
import {
    createSim, tickSim, state, stateHash, cpuDriverPad, cpuCoDriverPad,
    visibleAhead, distAhead, gearOf, slopeAt, lapProgress, postsFor, groundFor, controlS,
    STAGE_L, FOG_RANGE, VMAX, OFF_CAP, LATE_WINDOW, ROAD_HALF, SHOULDER,
    WEATHERS, WEATHER_ORDER, CURATED,
} from '../src/games/RallyCoDriver/sim.js'
import { makeStage, kappaAt, cornerAhead, GROUND_CLEAR } from '../src/games/RallyCoDriver/stage.js'
import { parseCoCall, coCallFromPad, decideCoCall, applyCallEvent, callLabel, leadDist } from '../src/games/RallyCoDriver/calls.js'
import { senseRally } from '../src/games/RallyCoDriver/sensors/pacecard.js'
import { createPaceBrain, modelSeatPad } from '../src/games/RallyCoDriver/agent/pacebrain.js'

const SEEDS = [1, 7, 11, 23, 42]

let pass = 0, fail = 0
const ok = (name, cond, extra = '') => {
    if (cond) { pass++; console.log(`  ok  ${name}`) }
    else { fail++; console.log(`  FAIL ${name}${extra ? ' — ' + extra : ''}`) }
}

// ---- 1. the stage is real -------------------------------------------------
console.log('stage:')
for (const seed of SEEDS) {
    const st = makeStage(seed)
    const n = st.corners.length
    ok(`seed ${seed}: >= 10 corners`, n >= 10, `got ${n}`)
    ok(`seed ${seed}: corners in range with real dir/sev`,
        st.corners.every((c) => c.s >= 0 && c.s < st.L && (c.dir === -1 || c.dir === 1) && c.sev >= 1 && c.sev <= 3))
    // honesty: at least one corner sits behind a crest that eats the sightline
    // to the NEXT corner (visibleAhead from the crest < road distance ahead)
    let hidden = 0
    for (let i = 0; i < n; i++) {
        const vis = visibleAhead(st, st.corners[i].s)
        const toNext = distAhead(st, st.corners[i].s, st.corners[(i + 1) % n].s)
        if (vis < toNext) hidden++
    }
    ok(`seed ${seed}: a crest hides the next corner`, hidden >= 1, `${hidden}/${n} hidden`)
    // the elevation must do its job: on some sample the fog is eaten by a hill
    let crestEaten = 0
    for (let i = 0; i < st.N; i += 37) {
        if (visibleAhead(st, i * st.ds) < FOG_RANGE - 10) crestEaten++
    }
    ok(`seed ${seed}: hills eat the fog`, crestEaten > 0, `${crestEaten} samples`)
}
{
    // the start-line law (#11980): the line sits at the MIDPOINT of the longest
    // straight between consecutive corners, so no stage opens on a corner's
    // heels and the co-driver's first note never fires from the start line.
    // Pre-fix LAKE opened 35 units past the line on a sev-2 corner — the first
    // call fired on tick 0 and the pace the notes teach was the pace you crash
    // at, learned all at once. The law is the half-gap pin (the line cannot be
    // nearer to a corner than half the longest gap, ± one sample of rounding);
    // START_CLEAR is the curated shelf's straight promise (measured minimum at
    // the fix: 505 road units).
    const START_CLEAR = 400
    for (const seed of SEEDS) {
        const st = makeStage(seed)
        const cs = st.corners.map((c) => c.s).sort((a, b) => a - b)
        let gapBest = 0
        for (let i = 0; i < cs.length; i++) {
            const b = i + 1 < cs.length ? cs[i + 1] : cs[0] + st.L
            gapBest = Math.max(gapBest, b - cs[i])
        }
        ok(`seed ${seed}: the start line sits mid-straight — first note >= half the longest gap`,
            cs[0] >= gapBest / 2 - st.ds - 1e-9 && cs[0] >= START_CLEAR,
            `first=${cs[0].toFixed(0)} halfGap=${(gapBest / 2).toFixed(0)}`)
        ok(`seed ${seed}: the co-driver is silent at GO — the first call never fires from the line`,
            decideCoCall(createSim(seed, 2)) === null)
    }
}
{
    // curvature is the source of the notes: a sev-3 corner is sharper than sev-1
    const st = makeStage(7)
    const by = (sev) => st.corners.filter((c) => c.sev === sev).map((c) => Math.abs(kappaAt(st, c.s)))
    const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length
    const m1 = by(1), m3 = by(3)
    ok('severity orders curvature', m3.length > 0 && m1.length > 0 && mean(m3) > mean(m1),
        `sev3 ${mean(m3).toFixed(5)} > sev1 ${mean(m1).toFixed(5)}`)
}

// ---- 2. the co-driver is honest -------------------------------------------
console.log('co-driver:')
{
    const g = createSim(7, 2)
    const n = g.stage.corners.length
    let noise = 0, cardsSeen = 0, cardLies = 0
    for (let t = 0; t < 20000 && g.lapsDone < 1; t++) {
        const n0 = g.events.length
        tickSim(g, [cpuDriverPad(g), cpuCoDriverPad(g)])
        for (const e of g.events.slice(n0)) if (e.kind === 'noisecall') noise++
        for (const n of g.card) {
            if (n.atS == null) continue
            cardsSeen++
            const c = g.stage.corners.find((c) => c.s === n.atS)
            if (!c || c.dir !== n.dir || c.sev !== n.sev) cardLies++
        }
    }
    ok('CPU co-driver: no noise calls', noise === 0, `${noise}`)
    const st = state(g)
    ok('CPU co-driver: every lap-1 corner got a call', st.stats.called >= n - 1, `called=${st.stats.called} corners=${n}`)
    ok('CPU co-driver: nothing missed while driving', st.stats.missed === 0, `missed=${st.stats.missed}`)
    ok('CPU co-driver: ledger adds up', st.stats.correct + st.stats.late + st.stats.missed <= st.stats.called)
    ok('pace card never lies about a corner', cardsSeen > 0 && cardLies === 0, `${cardLies}/${cardsSeen}`)
}
{
    // late: a call made inside LATE_WINDOW of the corner is graded late
    const g = createSim(7, 2)
    const c = g.stage.corners.find((c) => c.s > 300)
    g.car.s = (c.s - (LATE_WINDOW - 2) + STAGE_L) % STAGE_L
    g.car.prevS = g.car.s
    g.car.v = 1
    applyCallEvent(g, { dir: c.dir, sev: c.sev }, 'human')
    for (let t = 0; t < 300 && g.stats.late === 0 && !g.done; t++) {
        tickSim(g, [cpuDriverPad(g), {}]) // {} = silent co seat
    }
    ok('late call inside the window is graded late', g.stats.late === 1, `late=${g.stats.late} correct=${g.stats.correct}`)
}
{
    // missed: a silent co-driver (seat off) loses every corner it doesn't call
    const g = createSim(7, 1)
    for (let t = 0; t < 2000 && g.stats.missed === 0 && !g.done; t++) tickSim(g, [cpuDriverPad(g)])
    ok('silent co-driver: passed corners are graded missed', g.stats.missed >= 1, `missed=${g.stats.missed}`)
}
{
    // decideCoCall: honest by construction — the next corner only, at its lead
    const g = createSim(7, 2)
    const c = g.stage.corners[0]
    ok('CPU co-driver: silent outside the lead',
        decideCoCall(g) === null || distAhead(g.stage, 0, c.s) <= leadDist(c.sev))
    g.car.s = (c.s - leadDist(c.sev) + 1 + STAGE_L) % STAGE_L
    const call = decideCoCall(g)
    ok('CPU co-driver: calls the true next corner at its lead',
        !!call && call.dir === c.dir && call.sev === c.sev, JSON.stringify(call))
}

// ---- 3. the note grammar ----------------------------------------------------
console.log('grammar:')
{
    const P = (t, want) => {
        const got = parseCoCall(t)
        ok(`parse ${JSON.stringify(t)}`, JSON.stringify(got) === JSON.stringify(want), `got ${JSON.stringify(got)}`)
    }
    P('left two', { dir: -1, sev: 2 })
    P('right three', { dir: 1, sev: 3 })
    P('straight on', { dir: 0, sev: 1 })
    P('hard left', { dir: -1, sev: 3 })
    P('snap right', { dir: 1, sev: 3 })
    P('two', null)          // a number with no side is noise
    P('hello', null)
    P('', null)
    // field QA (#1427): accent mis-hears are deterministic — the recognizer
    // mangles the same word the same way, so the grammar takes the mis-hear.
    P('left tree', { dir: -1, sev: 3 })    // "three" with a flattened TH
    P('right free', { dir: 1, sev: 3 })    // th-fronting can also free the F
    P('write two', { dir: 1, sev: 2 })     // "right" homophone
    P('too left', { dir: -1, sev: 2 })     // "two" heard as a homophone
    P('right won', { dir: 1, sev: 1 })     // "one" with a W-onset
    // caution/crest: a warning word. Alone it is a CAUTION card (dir 0,
    // sev 2); with a side it floors severity at 2 and stamps the call.
    P('caution crest', { dir: 0, sev: 2, crest: true })
    P('blind crest', { dir: 0, sev: 2, crest: true })
    P('caution left', { dir: -1, sev: 2, crest: true })
    P('caution right three', { dir: 1, sev: 3, crest: true })
    ok('CAUTION labels the crest card', callLabel({ dir: 0, sev: 2, crest: true }) === 'CAUTION')
    // negation is silence: a negated note played as a note is worse than none
    P('no left', null)
    P('not right three', null)
    P('no three', null)
    P('don\'t take it flat', null)
    P('cancel left', null)
    // a caution reaches the card but links to no corner (it names no side)
    const g = createSim(7, 2)
    const linked = applyCallEvent(g, parseCoCall('caution crest'), 'voice')
    ok('caution card: unlinked, crest-stamped',
        linked === -1 && g.card.length === 1 && g.card[0].crest === true && g.card[0].atS === null)
    ok('a straight call never sets crest', (() => { const c = parseCoCall('straight on'); return c && !c.crest })())
    // the pad edge: a note is a moment, not a hold
    ok('pad edge: left tap → left 1', JSON.stringify(coCallFromPad({}, { left: true })) === JSON.stringify({ dir: -1, sev: 1 }))
    ok('pad edge: right+b → right 3', JSON.stringify(coCallFromPad({}, { right: true, b: true })) === JSON.stringify({ dir: 1, sev: 3 }))
    ok('pad edge: holding up twice → one note', coCallFromPad({ up: true }, { up: true }) === null)
}

// ---- 4. determinism ----------------------------------------------------------
console.log('determinism:')
{
    const run = (seed, ticks) => {
        const g = createSim(seed, 2)
        for (let t = 0; t < ticks && !g.done; t++) tickSim(g, [cpuDriverPad(g), cpuCoDriverPad(g)])
        return { h: stateHash(g), j: JSON.stringify(state(g)) }
    }
    const a = run(7, 300), b = run(7, 300), c = run(9, 300)
    ok('same seed, same pads → same digest', a.h === b.h, `${a.h} vs ${b.h}`)
    ok('same seed, same pads → same state', a.j === b.j)
    ok('different seed → different state', a.j !== c.j)
}

// ---- physics: the off-track penalty is real ---------------------------------
console.log('physics:')
{
    const g = createSim(7, 2)
    g.car.lat = 40 // thrown onto the gravel
    g.car.v = VMAX
    for (let t = 0; t < 60 && g.car.v > OFF_CAP + 0.01; t++) tickSim(g, [{}, {}])
    ok('gravel caps the speed', g.car.v <= OFF_CAP + 0.01, `v=${g.car.v.toFixed(3)}`)
    ok('off-track is reported', g.car.off === true)
    // the off-track streak (#11980): counts while off, resets on the ribbon,
    // and the contract state carries it so the shell's callout is provable
    const g2 = createSim(7, 2)
    g2.car.lat = 40 // parked on the gravel; v=0 so nothing drifts it home
    for (let t = 0; t < 10; t++) tickSim(g2, [{}, {}])
    ok('off-track streak counts the ticks', g2.car.offFor === 10, `offFor=${g2.car.offFor}`)
    ok('state carries the streak', state(g2).offFor === 10)
    g2.car.lat = 0
    tickSim(g2, [{}, {}])
    ok('streak resets back on the ribbon', g2.car.off === false && g2.car.offFor === 0)
}

// ---- 5. it can be won ----------------------------------------------------------
console.log('win:')
for (const c of CURATED) {
    const g = createSim(c.seed, 2)
    let t = 0
    while (!g.done && t < 20000) {
        tickSim(g, [cpuDriverPad(g), cpuCoDriverPad(g)])
        t++
    }
    const st = state(g)
    ok(`seed ${c.seed} (${c.name}): CPU pair finishes two laps`, g.done && g.win && st.laps === st.LAPS,
        `done=${g.done} laps=${st.laps} t=${t} stats=${JSON.stringify(st.stats)}`)
}

// ---- 6. feel signals (#1365 polish) — gears, crests, lap splits ------------
console.log('feel:')
{
    // stepped-RPM: several distinct gears over the range, monotonic in v
    // (a single continuous sweep would collapse to one gear / jitter)
    const gears = new Set()
    let mono = true
    for (let v = 0; v <= VMAX; v += 0.05) {
        const { gear, frac } = gearOf(v)
        gears.add(gear)
        if (gear < gearOf(Math.max(0, v - 0.05)).gear || frac < 0 || frac > 1) mono = false
    }
    ok('engine: stepped gears cover the range', gears.size >= 4, `${gears.size} gears`)
    ok('engine: gear never drops while speeding up, frac in [0,1]', mono)
}
for (const seed of SEEDS) {
    // every seed must have a crest the landing thud can fire on: the slope
    // falls from climb to drop across a 48-unit window (the shell keys the
    // sound off exactly this, armed once per crest)
    const st = makeStage(seed)
    let crests = 0, armed = true
    for (let i = 0; i < 3600; i++) {
        const s = (i / 3600) * STAGE_L
        const over = slopeAt(st, s - 48) > 0.015 && slopeAt(st, s) < -0.015
        if (over && armed) { crests++; armed = false }
        if (!over) armed = true
    }
    ok(`seed ${seed}: crests to land on`, crests >= 1, `${crests}`)
}
for (const seed of [7, 11, 23, 42]) {
    // lap-line banner data: splits recorded per lap, summing to the clock
    const g = createSim(seed, 2)
    let t = 0
    while (!g.done && t < 20000) { tickSim(g, [cpuDriverPad(g), cpuCoDriverPad(g)]); t++ }
    const st = state(g)
    ok(`seed ${seed}: lap splits recorded and sum to the stage time`,
        st.splits.length === st.LAPS && st.splits.every((x) => x > 1000) &&
        Math.abs(st.splits.reduce((a, b) => a + b, 0) - st.score) <= 40,
        `splits=${JSON.stringify(st.splits)} score=${st.score}`)
}

// ---- 7. stage variety + the lap strip (#1407) -------------------------------
console.log('variety:')
{
    // the curated shelf: distinct real stages; the presets only take away
    // (fog never extends the sight, rain never ADDS grip)
    const seeds = CURATED.map((c) => c.seed)
    ok('curated: five distinct named stages', seeds.length === 5 && new Set(seeds).size === 5
        && CURATED.every((c) => typeof c.name === 'string' && c.name.length > 0))
    ok('curated: every stage keeps the corner floor',
        seeds.every((s) => makeStage(s).corners.length >= 10))
    ok('presets: order keys all exist, fog ≤ 1, grip ≥ 1',
        WEATHER_ORDER.length === 3 && WEATHER_ORDER.every((k) => {
            const w = WEATHERS[k]
            return !!w && w.fog <= 1 && w.fog > 0 && w.grip >= 1
        }))
}
{
    // the fog law under weather: the wall is a CAP — a shorter cap can never
    // extend a sightline, and on seed 7 it genuinely bites (crest or flat)
    const st = makeStage(7)
    let longer = 0, bite = 0
    for (let i = 0; i < st.N; i += 30) {
        const s = i * st.ds
        const v = visibleAhead(st, s)
        for (const k of ['mist', 'rain']) {
            const vw = visibleAhead(st, s, FOG_RANGE * WEATHERS[k].fog)
            if (vw > v + 1e-9) longer++
            if (v - vw > 20) bite++
        }
    }
    ok('weather: the fog wall never extends the sightline', longer === 0, `${longer} violations`)
    ok('weather: mist/rain genuinely shorten it', bite > 10, `${bite} sample-pairs`)
}
{
    // rain is a grip law, not a paint job: no input through the sharpest
    // corner of seed 7 flings the car WIDER under rain, to the same side
    const st = makeStage(7)
    const c = st.corners.reduce((a, b) =>
        Math.abs(kappaAt(st, a.s)) > Math.abs(kappaAt(st, b.s)) ? a : b)
    const fling = (wx, ticks = 90) => {
        const g = createSim(7, 2, wx)
        g.car.s = (c.s - 30 + st.L) % st.L
        g.car.prevS = g.car.s
        g.car.v = VMAX
        g.car.align = 0
        for (let t = 0; t < ticks; t++) tickSim(g, [{}, null])
        return g.car.lat
    }
    const lc = fling('clear'), lr = fling('rain')
    ok('rain: a hands-off corner flings wider than clear, same side',
        Math.abs(lr) > Math.abs(lc) * 1.1 && Math.sign(lr) === Math.sign(lc) && Math.abs(lr) > 1,
        `clear ${lc.toFixed(2)} rain ${lr.toFixed(2)}`)
}
for (const k of ['mist', 'rain']) {
    // fair play holds in the wet: the CPU pair still wins every curated stage
    for (const c of CURATED) {
        const g = createSim(c.seed, 2, k)
        let t = 0
        while (!g.done && t < 24000) { tickSim(g, [cpuDriverPad(g), cpuCoDriverPad(g)]); t++ }
        ok(`fair play in ${k}: ${c.name} (seed ${c.seed}) is CPU-winnable`,
            g.done && g.win && state(g).laps === 2, `t=${t}`)
    }
}
{
    // the state carries the weather; an unknown key degrades to clear
    ok('state: carries the weather preset', state(createSim(1, 2, 'rain')).weather === 'rain')
    ok('state: unknown weather degrades to clear', state(createSim(1, 2, 'squall')).weather === 'clear')
    const run = (wx, ticks) => {
        const g = createSim(7, 2, wx)
        for (let t = 0; t < ticks && !g.done; t++) tickSim(g, [cpuDriverPad(g), cpuCoDriverPad(g)])
        return stateHash(g)
    }
    ok('determinism: same seed + weather + pads → same digest', run('rain', 400) === run('rain', 400))
}
{
    // the NOTES-card lap strip (seed 7, full run): it shows the corners
    // BEHIND the car and only those — no leak of what is ahead, it reaches
    // full within every lap, and it is monotone within the lap
    const g = createSim(7, 2)
    const st = g.stage
    const total = st.corners.length
    const countBehind = (s) => st.corners.filter((c) => c.s <= s + 1e-9).length
    let truth = true, noLeak = true, shape = true, mono = true, filled = true
    let maxCount = 0
    let prevCount = countBehind(g.car.s)
    for (let t = 0; t < 20000 && !g.done; t++) {
        const lapBefore = g.lapsDone
        tickSim(g, [cpuDriverPad(g), cpuCoDriverPad(g)])
        const p = lapProgress(g)
        const countAfter = countBehind(g.car.s)
        if (p.total !== total || p.done.length !== countAfter) truth = false
        if (!p.done.every((d, i) => st.corners[i].s <= g.car.s + 1e-9)) noLeak = false
        if (!p.done.every((d, i) => d.dir === st.corners[i].dir && d.sev === st.corners[i].sev)) shape = false
        // both laps wrap inside the loop (the done tick is processed too)
        if (g.lapsDone !== lapBefore) {
            if (maxCount < total) filled = false
            maxCount = 0
        } else if (countAfter < prevCount) mono = false
        maxCount = Math.max(maxCount, countAfter)
        prevCount = countAfter
    }
    ok('strip: matches exactly the corners behind the car', truth)
    ok('strip: never shows a corner ahead (no leak)', noLeak)
    ok('strip: done entries carry the true dir/sev', shape)
    ok('strip: fills to the full corner count within every lap', filled)
    ok('strip: monotone within a lap', mono)
}

// ---- 8. depth: checkpoint clock + reflector posts (#1427) -------------------
console.log('depth (#1427):')
for (const seed of SEEDS) {
    const st = makeStage(seed)
    const ctl = controlS(st)
    const minCorner = Math.min(...st.corners.map((c) => Math.min(distAhead(st, ctl, c.s), distAhead(st, c.s, ctl))))
    ok(`seed ${seed}: time control sits off the corners`, ctl > 0 && ctl < st.L && minCorner >= 150,
        `ctl=${ctl.toFixed(0)} nearestCorner=${minCorner.toFixed(0)}`)
    ok(`seed ${seed}: time control sits mid-lap`, Math.min(ctl, st.L - ctl) >= st.L / 4,
        `ctl=${ctl.toFixed(0)}`)
    const cl = createSim(seed, 2, 'clear'), rn = createSim(seed, 2, 'rain')
    ok(`seed ${seed}: control mark identical in rain`, cl.control === rn.control)
}
// the win clock stamps S-splits: exactly one crossing per lap, monotonic,
// S1 lands inside lap 1 and S2 inside lap 2 — real rally checkpoint behaviour
const winRun = (seed) => {
    const g = createSim(seed, 2)
    let t = 0
    while (!g.done && t < 20000) { tickSim(g, [cpuDriverPad(g), cpuCoDriverPad(g)]); t++ }
    return state(g)
}
for (const seed of [7, 42]) {
    const st = winRun(seed)
    ok(`seed ${seed}: two laps stamp two time controls`,
        st.controls.length === st.LAPS && st.controls.every((x, i) => i === 0 || x > st.controls[i - 1]),
        `controls=${JSON.stringify(st.controls)}`)
    ok(`seed ${seed}: S-splits sit inside their laps`,
        st.controls.length === st.LAPS &&
        st.controls[0] > 5000 && st.controls[0] < st.splits[0] &&
        st.controls[1] > st.splits[0] && st.controls[1] < st.splits[0] + st.splits[1],
        `controls=${JSON.stringify(st.controls)} splits=${JSON.stringify(st.splits)}`)
    ok(`seed ${seed}: checkpoint clock is deterministic`,
        JSON.stringify(winRun(seed).controls) === JSON.stringify(st.controls))
}
for (const seed of SEEDS) {
    const st = makeStage(seed)
    const posts = postsFor(st)
    ok(`seed ${seed}: posts sorted, in range, sides valid`,
        posts.length > 0 && posts.every((p, i) => (i === 0 || p.s >= posts[i - 1].s) &&
            p.s >= 0 && p.s < st.L && [-1, 0, 1].includes(p.side)))
    // variation beyond the shipped amber: severity-scaled mouth warns (sev 3
    // outnumbers sev 2), inside exit count-markers, and crest pairs on real
    // terrain reversals — posts describe the road, never what hides behind it
    const hard = st.corners.filter((c) => c.sev >= 2)
    const pastApex = (c, p) => (((p.s - c.s) % st.L) + st.L) % st.L
    ok(`seed ${seed}: every hard corner gets a severity-scaled mouth warn`,
        hard.every((c) => posts.filter((p) => p.kind === 'amber' && p.sev === c.sev && p.side === -c.dir &&
            Math.min(pastApex(c, p), st.L - pastApex(c, p)) <= 20).length === Math.min(3, c.sev + 1)))
    ok(`seed ${seed}: hard corners get exit count-markers on the inside`,
        hard.every((c) => posts.filter((p) => p.kind === 'exit' && p.side === c.dir &&
            pastApex(c, p) > 0 && pastApex(c, p) <= 30).length === c.sev - 1))
    const crests = posts.filter((p) => p.kind === 'crest')
    ok(`seed ${seed}: crest posts sit only on true reversals`,
        crests.length >= 1 && crests.every((p) => slopeAt(st, p.s - 40) > 0 && slopeAt(st, p.s + 40) < 0),
        `${crests.length} crest posts`)
    ok(`seed ${seed}: posts vary beyond the amber`,
        posts.some((p) => p.kind === 'exit') && posts.some((p) => p.kind === 'crest'))
}

// ---- 7b. #8596 ground mottling: the void beyond the verge gets pinned law ----
// groundFor is pure integer law (same pattern as postsFor): byte-stable per
// seed, never touches Math.random, and no blotch may land on asphalt or gravel.
for (const seed of SEEDS) {
    const st = makeStage(seed)
    const g1 = JSON.stringify(groundFor(st))
    const realRandom = Math.random
    let ground
    try {
        Math.random = () => { throw new Error('groundFor used Math.random') }
        ground = groundFor(st)
    } finally {
        Math.random = realRandom
    }
    ok(`seed ${seed}: groundFor is deterministic and rng-free`,
        JSON.stringify(groundFor(st)) === g1 && ground.length > 0)
    ok(`seed ${seed}: ground blotches sorted, ranged, valid`,
        ground.every((b, i) => (i === 0 || b.s >= ground[i - 1].s) &&
            b.s >= 0 && b.s < st.L && [-1, 1].includes(b.side) &&
            [0, 1, 2].includes(b.tone) && b.w > 0 && b.h > 0 && Number.isFinite(b.off)))
    ok(`seed ${seed}: no blotch inside road + shoulder + clearance`,
        ground.every((b) => b.off >= ROAD_HALF + SHOULDER + GROUND_CLEAR),
        `min off ${Math.min(...ground.map((b) => b.off))}`)
    ok(`seed ${seed}: ground count bounded (draw cost is stage-proportional)`,
        ground.length < st.L / 8, `${ground.length} blotches`)
}


// ---- 8. #1427 model seat: the docs/AI.md spine drives seat 1 -----------------
// sensor (pacecard) + brain (pacebrain) — the seat nightly/RL soak. The spine
// must be honest (never see past the crest), legal (declared skills, contract
// keys), alive (finishes the stage), deterministic, and stall-honest (its
// progress currency stops when the car stops, so AgentLoop's watchdog bites).
const LEGAL_KEYS = new Set(['up', 'down', 'left', 'right', 'a'])
const modelRun = (seed, maxTicks = 60 * 260) => {
    const gs = createSim(seed, 2)
    const brain = createPaceBrain(gs)
    let bad = 0, off = 0, hidden = 0, mono = true, lastProg = -1
    while (!gs.done && gs.tick < maxTicks) {
        const p = senseRally(gs)
        const d = brain.step(p, {})
        if (!d || d.skill !== 'pad' || Object.keys(d.args).some((k) => !LEGAL_KEYS.has(k))) bad++
        if (p.extra.corners.some((c) => c.d > p.extra.fog)) bad++
        // a real corner inside 400 units that the percept does NOT report:
        // the crest ate it. The trim must actually bite, not just exist.
        if (cornerAhead(gs.stage, gs.car.s, 400).length && !p.extra.corners.length) hidden++
        const prog = brain.progress(p)
        if (prog < lastProg) mono = false
        lastProg = prog
        if (gs.car.off) off++
        tickSim(gs, [d && d.skill === 'pad' ? d.args : {}, null])
    }
    return { gs, bad, off, hidden, mono, ticks: gs.tick }
}
ok('model seat: percept carries every spine field',
    ['room', 'ego', 'actors', 'inventory', 'message', 'score', 'moves', 'extra', 'ts', 'sensor']
        .every((k) => k in senseRally(createSim(7, 2))))
ok('model seat: a silent co-driver is a null+conf-0 hole, not a missing key',
    senseRally(createSim(7, 2)).message.text === null && senseRally(createSim(7, 2)).message.conf === 0)
{
    const fresh = createSim(7, 2)
    const b = createPaceBrain(fresh)
    ok('model seat: modelSeatPad mirrors step→skill exactly',
        JSON.stringify(modelSeatPad(fresh, b)) === JSON.stringify(b.step(b.sense('ram'), {}).args))
    ok('model seat: progress stalls with a stuck car (the watchdog still bites)',
        b.progress(senseRally(fresh)) === b.progress(senseRally(fresh)))
}
const modelRuns = SEEDS.map((seed) => modelRun(seed))
ok('model seat: percepts never leak past the sightline (all seeds)',
    modelRuns.every((r) => r.bad === 0))
ok('model seat: crests bite the spine too — corners hidden behind hills go unreported',
    modelRuns.reduce((n, r) => n + r.hidden, 0) > 0)
ok('model seat: the pace brain names only its declared skill, with contract keys',
    modelRuns.every((r) => r.bad === 0))
ok('model seat: progress currency is monotonic across the lap wrap',
    modelRuns.every((r) => r.mono))
for (const [i, seed] of SEEDS.entries()) {
    const r = modelRuns[i]
    ok(`seed ${seed}: the pace brain finishes two laps (seat 1 via the spine)`,
        r.gs.done, `tick ${r.ticks}, laps ${r.gs.lapsDone}`)
    ok(`seed ${seed}: spine-driven off-track share stays under 10%`,
        r.off / Math.max(1, r.ticks) < 0.10, `${(100 * r.off / Math.max(1, r.ticks)).toFixed(1)}%`)
}
ok('model seat: determinism — identical spine runs digest identical',
    stateHash(modelRun(7).gs) === stateHash(modelRun(7).gs))
ok('model seat: the spine digest rides the same determinism law on a second seed',
    stateHash(modelRun(11).gs) === stateHash(modelRun(11).gs))


// ---- probe shape (#2167) --------------------------------------------------
// watchcheck's rally note reads { lap, progress } as NUMBERS, but the contract
// state names them `laps` and `progress: {total, done}` — the old probe passed
// those raw and the nightly note printed "lap NaN/2, progress NaN%". Pin the
// mapping the seat exports: runtime shape first, then the source lines.
{
    const rx = readFileSync('src/games/RallyCoDriver/index.jsx', 'utf8')
    ok('index.jsx maps probe + feedback laps from the contract names (#2167)',
        rx.includes('lap: s.laps') && rx.includes('play.g.lapsDone'))
    ok('the probe never passes the absent s.lap through (#2167)',
        !/probe:[^\n]*lap: s\.lap,/.test(rx))
    let bad = ''
    for (const seed of SEEDS) {
        const g = createSim(seed, 2)
        while (!g.done && g.tick < 60 * 260) {
            tickSim(g, [cpuDriverPad(g), cpuCoDriverPad(g)])
            if (g.tick % 97 === 0) {
                const s = state(g)
                const total = s.progress.total || 0
                const frac = total ? Math.min(1, s.progress.done.length / total) : 0
                if (!Number.isInteger(s.laps) || !Number.isFinite(frac) || frac < 0 || frac > 1) { bad = `seed ${seed} tick ${g.tick}`; break }
            }
        }
        if (bad) break
    }
    ok('state stays probe-ready mid-race (laps integer, progress fraction 0..1, 5 seeds)', bad === '', bad)
}

// #4077 art law — chrome clearance: the shared pills (ARCADE/FEEDBACK top-left,
// PAUSE/PADS top-right, docked WATCH pill under them, centered footer at the
// bottom) overlay the canvas at fit; every HUD text row must live OUTSIDE those
// bands. Static scan (the sim has no DOM): the y literals ARE the law.
{
    const rx = readFileSync('src/games/RallyCoDriver/index.jsx', 'utf8')
    const startLineY = +(rx.match(/fillText\(startLine, W \/ 2, (\d+)\)/) || [])[1] || -1
    ok('attract start line sits BELOW the WATCH pill band (y 189–205)', startLineY >= 214 && startLineY <= 230, `y=${startLineY}`)
    const hintY = +(rx.match(/Y: WATCH THE PACENOTE ROUTE', W \/ 2, (\d+)\)/) || [])[1] || -1
    ok('attract WATCH hint is its own row under the start line', hintY > startLineY && hintY <= 240, `y=${hintY}`)
    const cardY = +(rx.match(/ctx\.fillRect\(6, (\d+), 118, cardH \+ 9\)/) || [])[1] || -1
    ok('pace card plate starts below the ARCADE/FEEDBACK pills (y>27)', cardY >= 30, `y=${cardY}`)
    ok('NOTES label + call rows ride inside the moved card', /fillText\('NOTES', 12, (4\d)\)/.test(rx) && /fillText\(label, 12, (4\d|5\d) \+ i \* 13\)/.test(rx))
    const lapY = +(rx.match(/LAP \$\{[^}]*\}\/\$\{g\.LAPS\}`, [^,]+, (\d+)\)/) || [])[1] || -1
    ok('LAP/time cluster starts below the docked WATCH pill (y>45)', lapY >= 50, `y=${lapY}`)
    ok('progress strip rides under the card, not under the pills', /const stripY = (\d+) \+ cardH \+ 3/.test(rx) && +rx.match(/const stripY = (\d+) \+ cardH/)[1] >= 30)
    ok('first-seconds help line clears the centered footer zone (was H−10)', /fillText\(hint, W \/ 2, H - (3\d|4\d)\)/.test(rx))
}

// #4083 art law — night depth: the void is graded dusk (rule 3), stars are
// seeded and readable, and roadside kit catches the headlights. Static scan
// (the sim has no canvas truth): these tokens ARE the law — anchored on the
// DRAW sites, not the declarations, so ripping a feature out reddens its law.
{
    const rx = readFileSync('src/games/RallyCoDriver/index.jsx', 'utf8')
    // #7412 rung-7: the dusk gradient now stops at the horizon seam (HOR) and
    // stacks dark-over-lit; the glow band sits ON the seam, not at the zenith.
    ok('night void is a vertical dusk gradient to the seam, not a flat fill (rule 3)', /ctx\.createLinearGradient\(0, 0, 0, HOR\)/.test(rx) && !/ctx\.fillStyle = '#060910'/.test(rx))
    ok('a horizon glow band sits on the seam, fading up (#7412)', /addColorStop\(1, HORIZON_GLOW\)/.test(rx) && /ctx\.createLinearGradient\(0, HOR - 40, 0, HOR\)/.test(rx))
    ok('the sky dims with the weather fog (mist/rain swallow it)', /ctx\.globalAlpha = st\.a \* tw \* skyL/.test(rx) && /Math\.max\(0\.35, Math\.min\(1, \(g\.w && g\.w\.fog\)/.test(rx))
    ok('stars are seeded per stage with a readable alpha floor', /starsFor\(g\.seed\)/.test(rx) && /a: STAR_MIN_A \+ rng\(\)/.test(rx) && !/i \* 733/.test(rx))
    ok('stars draw in their own core colour (not an inherited fill)', /ctx\.fillStyle = '#cfd9ee'/.test(rx))
    ok('stars stay in the sky band (top 36% of canvas)', /H \* 0\.36/.test(rx))
    ok('the moon is seeded and drawn with halo + craters (#7412)', /moonFor\(g\.seed\)/.test(rx) && /createRadialGradient\(moon\.x/.test(rx) && /moon\.craters/.test(rx))
    ok('cloud bands drift on the sim clock and wrap (#7412)', /cloudsFor\(g\.seed\)/.test(rx) && /g\.tick \* c\.v/.test(rx))
    ok('the ridge reads as a silhouette darker than the lit seam (#7412)', /ctx\.fillStyle = '#05080f'/.test(rx))
    ok('trees are two-tone: road-facing lit flank inside headlight reach', /ctx\.fillStyle = LIT_TREE/.test(rx) && /const hl = headLit\(d\)/.test(rx))
    ok('rocks get a lit crown', /ctx\.fillStyle = LIT_ROCK/.test(rx))
    ok('chevron boards burn a reflective tip spec', /ctx\.fillStyle = SPEC_CHEVRON/.test(rx))
    ok('reflector posts burn a hot core up close', /ctx\.fillStyle = POST_CORE/.test(rx))
    ok('the fog wall matches the dusk (road dissolves into haze)', /rgba\(13,20,36,0\.88\)/.test(rx) && !/rgba\(6,9,16,0\.9\)/.test(rx))
}

// #5237 art law — the road wears its grain (ART.md bar 3): asphalt carries
// worn tyre lanes and seeded speckle, gravel shoulders carry speckle, and a
// faint white edge line binds the two. Anchored on the DRAW sites in
// drawWorld, so ripping the grain out reddens its law.
{
    const rx = readFileSync('src/games/RallyCoDriver/index.jsx', 'utf8')
    const dw = rx.slice(rx.indexOf('const drawWorld'), rx.indexOf('const drawHud'))
    ok('grain hash is deterministic and seeded per road distance', /function grainHash\(s, k\)/.test(rx) && /Math\.imul\(h \^ \(h >>> 13\), 1274126177\)/.test(rx))
    ok('worn tyre lanes are drawn down the asphalt, not implied', /worn tyre lanes/.test(dw) && /rgba\(10,12,16,0\.45\)/.test(dw))
    ok('a white edge line binds asphalt to gravel on both sides', /binding asphalt to gravel/.test(dw) && /rgba\(220,216,204,0\.5\)/.test(dw))
    ok('asphalt and gravel carry seeded speckle (texture, not flat fills)', /grainHash\(s, k\)/.test(dw) && /rgba\(126,110,84,0\.50\)/.test(dw) && /rgba\(210,220,235,0\.16\)/.test(dw))
}

// ---- 9. #11980 round 3: short landscape keeps the whole frame --------------
// The canvas width carries the --shell-h cap (TidyBot #819 / GravelYard
// family), so an 844x390 shell letterboxes the 480x270 stage instead of
// cover-cropping it: the HUD cluster clears the right chrome column and the
// speed line stays on screen. Geometry recomputed here, not eyeballed; the
// narrowest-landscape WATCH-pill residual is logged in the README, not fixed.
{
    const rx = readFileSync('src/games/RallyCoDriver/index.jsx', 'utf8')
    ok('the canvas width carries the --shell-h cap (#11980)', /canvas\.style\.width = 'min\(100%, calc\(\(var\(--shell-h\) - 80px\) \* 480 \/ 270\)\)'/.test(rx))
    const SW = 844, SH = 390
    const w = Math.min(SW, (SH - 80) * 480 / 270)
    const h = (w * 270) / 480
    const s = w / 480
    const xoff = (SW - w) / 2
    const yoff = (SH - h) / 2
    ok('short landscape: the whole 480x270 frame fits the shell', h <= SH)
    ok('short landscape: the right HUD cluster clears the chrome column (x>=720)', xoff + 470 * s < 720)
    ok('short landscape: the speed line stays on screen', yoff + 258 * s < SH)
    ok('desktop keeps its width — the cap never bites above the fold', Math.min(900, (760 - 80) * 480 / 270) === 900)
    ok('portrait keeps its width — the cap never bites', Math.min(390, (844 - 80) * 480 / 270) === 390)
}

// ---- 10. #11980 round 4: the chrome dodge — HUD clears the WATCH pill and
// the pad A face on the narrowest landscape (667x375). Round 3 left this as a
// README residual; the fix measures each chrome overlap in the letterbox
// margin and shifts the right HUD column / speed row inside the clearance, so
// the stage keeps its --shell-h size instead of shrinking the canvas.
{
    const rx = readFileSync('src/games/RallyCoDriver/index.jsx', 'utf8')
    ok('the dodge measures both chrome columns (#11980)', /hudInsetRef = useRef\(\{ top: 0, bot: 0 \}\)/.test(rx)
        && /inset\('\[data-watch-toggle\]', 46, 100\)/.test(rx) && /inset\('\[data-vc="a"\]', 238, 262\)/.test(rx))
    ok('the cluster anchors inside the clearance', rx.includes('W - 10 - hudInsetRef.current.top'))
    ok('the speed row anchors inside the clearance', /const bx = W - 10 - hudInsetRef\.current\.bot/.test(rx)
        && rx.includes("fillText('km/h', bx, H - 12)"))
    // the inset re-measures on screen/paused transitions, not only resize —
    // the pill and the A face mount and unmount with the screen
    ok('the insets re-measure when the chrome mounts', /useEffect\(\(\) => \{ updateHudInset\(\) \}, \[screen, paused, updateHudInset\]\)/.test(rx))
    // geometry recomputed, not eyeballed — same derivation as §9. The pill is
    // deterministic: right 12px + width 112 (WatchButton PILL minWidth).
    const SW = 667, SH = 375
    const w = Math.min(SW, (SH - 80) * 480 / 270)
    const h = (w * 270) / 480
    const s = w / 480
    const xoff = (SW - w) / 2
    const pillLeft = SW - 12 - 112 // 543
    const canvasRight = xoff + w
    ok('667x375: the cluster really did sit under the pill before the dodge', xoff + 470 * s > pillLeft)
    const inset = Math.max(0, Math.min(160, (canvasRight - (pillLeft - 8)) * (480 / w)))
    ok('667x375: the dodge clears the pill with the 8px gutter', xoff + (470 - inset) * s <= pillLeft - 8)
    ok('667x375: the dodged cluster stays on the stage', 470 - inset >= 380)
    // 844x390 control: the chrome clears the canvas, the inset must compute 0
    const SW2 = 844, SH2 = 390
    const w2 = Math.min(SW2, (SH2 - 80) * 480 / 270)
    const pillLeft2 = SW2 - 12 - 112 // 720
    const inset2 = Math.max(0, Math.min(160, (((SW2 - w2) / 2 + w2) - (pillLeft2 - 8)) * (480 / w2)))
    ok('844x390: the chrome clears the canvas — inset stays 0', inset2 === 0)
}

console.log(`\nrallycheck: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
