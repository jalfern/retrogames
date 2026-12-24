// rollercheck.mjs — MARBLE RUSH (#3107). Node proves the rules, the chrome
// proves it runs: boot, the physics laws (grade accelerates, the shared grip
// budget slides you outward, edges drop you, gaps swallow the slow, bumpers
// kick, bridges carry you), every stage is winnable by the autopilot within
// the BRONZE bound, determinism (seed + pads ⇒ identical hashes), and the
// parity bridge: art.js extrudes floors through course.pointOf and index.jsx
// places the marble and decks through the same pointOf/moverDeck the sim rides
// — plus a geometry check that the built mesh actually carries those samples.
// The last section drives it in real headless Chrome — opt-in on the lane:
// the CI scope gate is Node-only (skyward's pattern), so pass --browser:
// attract, key-start, throttle, drive off the edge, die, retry — zero page errors.
//
// [8b] is the best-run ghost (#7136): the pure ghost.js core (recording,
// playback, crossing staircase, signed delta, corrupt-proof store) gated in
// Node; the Chrome half seeds a synthetic ghost and proves the cabinet wires
// it — mesh placed, recording banking, delta reading AHEAD of a slower ghost.
// [8c] is the shelf's rivals (#7149 item 1, rival half): the pure roster, the
// synthesized pace sheets (monotone, calibrated to the medal band, shaped not
// linear), the weave/hop containment, and the law that keeps them render-only
// — the sim never sees them, so every pinned hash survives.
// [8d] is the run total (#10706 scout): the sim's score is per-shelf, the
// cabinet banks it — presentation-only, so the sim stays byte-identical and
// the wiring laws live here (Node half); the Chrome half [11] drives a real
// shelf-1 clear and proves the cards carry the total across shelves.
//
// Run: npm run rollercheck                           (CI half, Node-only)
//      npm run rollercheck -- --browser              (+ Chrome drive, lane-run)
//      node scripts/rollercheck.mjs --mutate            (edge fall muted → red)
//      node scripts/rollercheck.mjs --mutate=budget     (grip budget dead → red)

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { plant, restoreAll } from './lib/mutateguard.mjs'

const mutArg = process.argv.find((a) => a.startsWith('--mutate'))
const MUT = mutArg ? (mutArg.split('=')[1] || 'edge') : null
const BROWSER = process.argv.includes('--browser')
let pass = 0, fail = 0
const ok = (name, cond) => { if (cond) { pass++; console.log(`  ok  ${name}`) } else { fail++; console.log(`  FAIL ${name}`) } }

if (MUT) {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..')
    const ANCHORS = {
        // the edge stops dropping you — the shelf's whole threat vanishes
        edge: { from: '} else if (!overGap && Math.abs(gs.u - deckE.u) > deckE.w + MARBLE_R * 0.25) {', to: '} else if (false) {', note: 'edge fall muted' },
        // grip never runs out — curves stop throwing the marble outward
        budget: { from: 'const excess = need - avail', to: 'const excess = 0', note: 'centripetal budget muted' },
        // the sweeping bar stops knocking — the stage 2 verb is gone
        sweep: { from: 'gs.swHits += 1', to: 'gs.swHits += 0', note: 'sweeper knock muted' },
        // the checkpoint never arms — late falls lose the whole shelf
        gate: { from: 'gs.cpArmed = true', to: 'gs.cpArmed = false', note: 'checkpoint arming muted' },
        // the trick hop loses its pop — speed paid, no arc bought (#3224)
        hop: { from: 'gs.vy = HOP_V', to: 'gs.vy = 0', note: 'trick hop muted' },
        // the trick spin never accrues — holding A in the air is cosmetic (#7116)
        spin: { from: 'gs.spinAcc += SPIN_RATE * DT', to: 'gs.spinAcc += 0', note: 'trick spin muted' },
        // the ghost recording cap dies — a stalled run balloons the store (#7136)
        ghost: { file: 'ghost.js', from: 'if (rec.length >= REC_CAP * 3) return rec', to: 'if (false) return rec', note: 'ghost recording cap muted' },
        // the rival's finish calibration dies — every resident runs the raw
        // unit-speed integration instead of landing on its medal-band time (#7149)
        rival: { file: 'rivals.js', from: 'const scale = finish / tRaw', to: 'const scale = 1', note: 'rival finish calibration muted' },
    }
    const a = ANCHORS[MUT]
    if (!a) { console.error(`unknown mutant '${MUT}' (have: ${Object.keys(ANCHORS).join(', ')})`); process.exit(1) }
    const target = join(root, 'src/games/MarbleRush', a.file || 'sim.js')
    const src = readFileSync(target, 'utf8')
    if (!src.includes(a.from)) { console.error(`mutant anchor missing in ${a.file || 'sim.js'} (${MUT})`); process.exit(1) }
    plant(target, src.replace(a.from, a.to))
    console.log(`[mutant] ${a.note} — check must go red`)
}

const { STAGES } = await import('../src/games/MarbleRush/course.js')
const { makeGame, step, autoPad, mergePad, respawn, stateOf, stateHash, courseFor, STAGE_COUNT, HOP_V, HOP_COST, TRICK_SCORE } = await import('../src/games/MarbleRush/sim.js')
const R = await import('../src/games/MarbleRush/rivals.js')

const drive = (gs, maxS, padFn = null) => {
    let g = 0
    while (!gs.done && g < 60 * maxS) { step(gs, padFn ? padFn(gs) : autoPad(gs)); g++ }
    return gs
}

console.log('\n[1] boot + shape')
{
    const gs = makeGame(7, 0)
    const s = stateOf(gs)
    ok('boot: tick 0, on the shelf, not done', s.tick === 0 && !s.done && gs.s > 0 && gs.len > 150)
    ok('state is JSON-safe', JSON.stringify(s) === JSON.stringify(JSON.parse(JSON.stringify(s))))
    ok('ten stages, names, ascending medal bounds', STAGE_COUNT === 10 && STAGES.every((st) => st.name && st.medals[0] < st.medals[1] && st.medals[1] < st.medals[2]))
    ok('stage 2 grew the shelf: three early shelves ungated (no cp/sweepers), the rest carry cp', STAGES.slice(3).every((st) => st.cp > 0) && STAGES.slice(0, 3).every((st) => st.cp === 0 && st.sweepers.length === 0))
}

console.log('\n[2] course compiles honest')
for (let i = 0; i < STAGE_COUNT; i++) {
    const c = courseFor(i)
    const gapRuns = c.segs.filter((g0) => g0.gap).length
    const wantGaps = STAGES[i].segs.filter(([, , , w]) => w <= 0).length
    const propsInside = c.bumpers.every((b) => b.s > 0 && b.s < c.len && Math.abs(b.u) < c.halfWidthOf(b.s))
        && c.movers.every((m) => m.from > 0 && m.to < c.len && m.to > m.from)
        && c.kickers.every((k) => k.s > 0 && k.s < c.len)
        && c.sweepers.every((sw) => sw.s > 0 && sw.s < c.len && c.gapAt(sw.s) === 0 && Math.abs(sw.A) + sw.w < c.halfWidthOf(sw.s) + 0.11)
        && (c.cp === 0 || (c.cp > 0 && c.cp < c.len && c.gapAt(c.cp) === 0))
    // every metre of hole must have a ride over it: a deck, or a kicker flight
    let gapCovered = true
    for (let s = 1; s < c.len - 1; s += 1) {
        if (!c.gapAt(s)) continue
        const onDeck = c.movers.some((mv) => s >= mv.from && s < mv.to)
        const onFlight = c.kickers.some((kk) => kk.s <= s && s < kk.gapTo)
        if (!onDeck && !onFlight) { gapCovered = false; break }
    }
    ok(`stage ${i + 1} ${STAGES[i].name}: len ${Math.round(c.len)}m, gaps ${gapRuns}, props inside`, c.len > 150 && gapRuns === wantGaps && propsInside && gapCovered)
}

console.log('\n[3] the physics laws')
{
    const gs = makeGame(1, 4)
    gs.s = 70; gs.t = 1.1; gs.phase = 1          // the drop-in ramp of SKY SHOT
    const v0 = gs.v
    for (let i = 0; i < 120; i++) step(gs, { throttle: 0, steer: 0, brake: false })
    ok('grade: downhill rolls you with no throttle', gs.v > v0 + 1.2 && !gs.falling)
}
{
    const gs = makeGame(1, 0)
    gs.phase = 1; gs.t = 1.1
    let fell = false
    for (let i = 0; i < 240 && !gs.done; i++) { step(gs, { throttle: 0, steer: 1, brake: false }); if (gs.falling) fell = true }
    ok('edge: steering off the shelf drops you', fell && gs.done && gs.fail)
}
{
    const gs = makeGame(1, 1)
    gs.phase = 1; gs.t = 1.1; gs.s = 34; gs.v = 19
    // commit to SWITCHBACK's first banked left at speed, hands off: inertia
    // must spend the budget and walk the marble OUTWARD (+u on a left turn)
    let uMax = 0
    for (let i = 0; i < 120 && !gs.done; i++) { step(gs, { throttle: 1, steer: 0, brake: false }); uMax = Math.max(uMax, gs.u) }
    ok('budget: too fast hands-off through a hard curve slides you outward', gs.falling || uMax > 0.5)
}
{
    const gs = drive(makeGame(1, 2), 120)
    ok('bumper alley: the run kicks bumpers (score banked)', !gs.fail && gs.score >= 50)
}
{
    const gs = drive(makeGame(1, 3), 120)
    ok('swing bridge: riding both oscillating decks home', !gs.fail && gs.done)
}
{
    const gs = makeGame(1, 4)
    gs.phase = 1; gs.t = 1.1; gs.s = 96; gs.v = 4   // arrive at the lip cold
    drive(gs, 60, () => ({ throttle: 0, steer: 0, brake: false }))
    ok('sky shot: crawl to the lip and the gap swallows you', gs.fail)
}

console.log('\n[3b] the stage 2 verbs: sweeping bars + checkpoint gates')
{
    // sit in THE MILL's bar lane, hands off: the bar must hit you, knock you
    // sideways and bite your speed
    const gs = makeGame(7, 7)
    gs.phase = 1; gs.t = 1.1; gs.s = 214; gs.v = 12
    let knocked = false
    let wlatAt = 0
    const v0 = gs.v
    for (let i = 0; i < 600 && gs.swHits === 0; i++) {
        step(gs, { throttle: 0, steer: 0, brake: false })
        if (gs.swHits > 0) { knocked = true; wlatAt = gs.wlat }
    }
    ok('bar lane: the sweeping bar finds you and knocks sideways', knocked && Math.abs(wlatAt) > 3 && gs.v < v0)
    // cooldown pins one knock per pass: stay on the station for 0.4 s of
    // bar-crossing and no second bite lands
    const gs2 = makeGame(7, 7)
    gs2.phase = 1; gs2.t = 1.1; gs2.s = 214; gs2.v = 12
    for (let i = 0; i < 600 && gs2.swHits === 0; i++) step(gs2, { throttle: 0, steer: 0, brake: false })
    const first = gs2.swHits
    const cd = gs2.swCd
    for (let i = 0; i < 24; i++) { gs2.s = 214; step(gs2, { throttle: 0, steer: 0, brake: false }) }
    ok('cooldown: one knock per pass, then immunity', first === 1 && cd > 0.4 && gs2.swHits === 1)
}
{
    // gate arms once crossed, not before
    const gs = makeGame(7, 5)   // UPPER DECK, cp at 150
    gs.phase = 1; gs.t = 1.1; gs.s = 140; gs.v = 10
    for (let i = 0; i < 60 && !gs.cpArmed; i++) step(gs, { throttle: 1, steer: 0, brake: false })
    ok('gate arms exactly when crossed', gs.cpArmed && gs.s >= 150)
    ok('a clear lap does not arm the gate at the start', !makeGame(7, 5).cpArmed)
    // fall after the gate: respawn AT the gate on the same running clock
    gs.falling = true; gs.y = -8; gs.done = true; gs.fail = true
    const tBefore = gs.t
    const scoreBefore = gs.score
    const moved = respawn(gs)
    ok('respawn at the gate keeps clock + score (medals stay honest)',
        moved && gs.cpArmed && Math.abs(gs.s - 146) < 0.01 && gs.t === tBefore && gs.score === scoreBefore && !gs.done && !gs.fail && gs.respawned === 1)
    // respawn refuses when there is nothing to respawn from
    gs.done = true; gs.fail = false
    ok('respawn refuses after finishing the shelf', respawn(gs) === false)
    // no gate on the first three shelves — a fall costs the whole run there
    const g5 = makeGame(7, 2)   // BUMPER ALLEY, last ungated shelf
    ok('rung 1 shelves stay ungated', g5.cpS === 0 && respawn(g5) === false)
}

console.log('\n[3c] the trick hop (#3224): speed now, arc later')
{
    const Z = { throttle: 0, steer: 0, brake: false }
    const mk = () => { const g = makeGame(7, 5); g.phase = 1; g.t = 1.1; g.s = 113; g.v = 16; return g }
    const g1 = mk()
    const v0 = g1.v
    step(g1, { ...Z, a: true })
    ok('hop pops off the deck: air, hop event, speed cost paid',
        g1.air && g1.vy === HOP_V && g1.y === 0.01 &&
        g1.v <= v0 * HOP_COST + 1e-9 && g1.v >= v0 * HOP_COST * 0.99 &&
        g1.hops === 1 && g1.events.some((e) => e.type === 'hop'))
    const y1 = g1.y
    step(g1, { ...Z, a: true })
    ok('no double-hop in the air', g1.air && g1.hops === 1 && g1.y > y1)
    let airT = 1, landed = false
    while (!landed && airT < 60) { step(g1, Z); if (g1.air) airT++; landed = g1.events.some((e) => e.type === 'land') }
    ok('the arc lands within a breath (~0.5 s), honest and on deck', landed && !g1.air && !g1.falling && airT >= 20 && airT <= 38)
    // the verb MEANS something: UPPER DECK's bar at s=118 reaches |u| ≤ A=1.0
    // < w + R = 1.27, so a marble riding u=0 through the station ALWAYS eats
    // the knock grounded — but one well-timed hop carries the whole zone.
    const g2 = mk()
    for (let i = 0; i < 60 && g2.s < 121 && !g2.falling; i++) step(g2, Z)
    ok('baseline: riding flat through the bar station takes the knock', g2.swHits === 1 && !g2.falling)
    const g3 = mk()
    for (let i = 0; i < 60 && g3.s < 121 && !g3.falling; i++) step(g3, { ...Z, a: g3.s >= 113 && g3.s < 116 })
    ok('the hop skips the knock: same line, one arc, speed paid', g3.swHits === 0 && g3.hops === 1 && !g3.falling && g3.v < v0 - 1)
    // and autoPad's a:false keeps it untouched: bot lines + hashes unchanged
    const bot = drive(makeGame(7, 5), 60)
    ok('the autopilot never hops — pinned bot lines and baselines survive', bot.done && !bot.fail && bot.hops === 0)
}

console.log('\n[3d] the trick spin (#7116): hold A in the air, land it to bank it')
{
    // NOTE: the hop is a fresh PRESS (#7121), so a held A does not re-hop on
    // the landing tick; the gates below still stop at the FIRST land event
    // (the bank, the announce, the reset) and the press-to-hop pin is right
    // next to it.
    const tick = (g, pad) => { step(g, pad); return g.events.slice() }
    const Z = { throttle: 0, steer: 0, brake: false }
    const mk = () => { const g = makeGame(7, 5); g.phase = 1; g.t = 1.1; g.s = 113; g.v = 16; return g }
    const runToLand = (g, padFn, max = 150) => {
        let evs = []
        for (let i = 0; i < max; i++) {
            evs = evs.concat(tick(g, padFn(i)))
            if (evs.some((e) => e.type === 'land')) break
        }
        return evs
    }
    // a hop is one rotation of air: hold A through the arc, bank exactly one
    const g1 = mk()
    tick(g1, { ...Z, a: true })                    // the hop itself
    const evs1 = runToLand(g1, () => ({ ...Z, a: true }))
    const land1 = evs1.find((e) => e.type === 'land')
    ok('hop + hold A: the arc spins, one trick banks on landing',
        land1 && land1.tricks === 1 && land1.points === TRICK_SCORE && g1.score === TRICK_SCORE)
    ok('the spin announces itself and resets after the bank',
        evs1.some((e) => e.type === 'spin') && evs1.some((e) => e.type === 'trick' && e.n === 1) &&
        g1.spinTricks === 0 && g1.spinAcc === 0 && !g1.spinning)
    // the faucet is closed (#7121): a held A through the landing tick does
    // not re-hop — the spin can no longer farm the flat on one hold
    ok('a held A through the landing tick does NOT re-hop — the faucet is closed',
        g1.hops === 1 && !g1.air)
    // and the hop is still press-to-hop: release, then a fresh press pops
    tick(g1, Z)                                            // settle the edge
    tick(g1, { ...Z, a: true })                             // fresh press
    ok('a fresh press re-hops from the ground', g1.hops === 2 && g1.air && g1.events.some((e) => e.type === 'hop'))
    // a kicker-sized arc on the same proven-safe deck: every rotation counts
    const g2 = mk()
    g2.v = 0; g2.air = true; g2.y = 0.01; g2.vy = 6.6
    const evs2 = runToLand(g2, () => ({ ...Z, a: true }))
    const land2 = evs2.find((e) => e.type === 'land')
    ok('big air: three rotations, three tricks, all banked',
        land2 && land2.tricks === 3 && land2.points === 3 * TRICK_SCORE && g2.score === 3 * TRICK_SCORE)
    ok('each rotation announces itself (trick events n = 1, 2, 3)',
        JSON.stringify(evs2.filter((e) => e.type === 'trick').map((e) => e.n)) === '[1,2,3]')
    // releasing A mid-air freezes the spin — no free rotations — but what you
    // have already banked still lands
    const g3 = mk()
    tick(g3, { ...Z, a: true })
    let spinFrozen = 0
    const evs3 = runToLand(g3, (i) => {
        if (i === 26) spinFrozen = g3.spin
        return i < 26 ? { ...Z, a: true } : { ...Z, a: false }
    })
    ok('releasing A mid-air freezes the spin; earned tricks still bank',
        Math.abs(g3.spin - spinFrozen) < 1e-9 && evs3.find((e) => e.type === 'land').tricks === 1 && !g3.spinning)
    // a run lost over the gap loses the unbanked tricks — air is their only home
    const g4 = makeGame(7, 4)                       // SKY SHOT: kicker lip at 102, gap under it
    g4.phase = 1; g4.t = 1.1; g4.s = 104; g4.v = 0
    g4.air = true; g4.y = 0.5; g4.vy = 2           // a short hop over the hole
    let evs4 = []
    for (let i = 0; i < 150 && !g4.falling; i++) evs4 = evs4.concat(tick(g4, { ...Z, a: true }))
    const fall4 = evs4.find((e) => e.type === 'fall')
    ok('a run lost over the gap loses its unbanked tricks',
        fall4 && fall4.lost >= 1 && g4.score === 0 && g4.spinTricks === 0 && !g4.spinning)
    // and the autopilot never presses A: no tricks, no spin, lines untouched
    const bot2 = drive(makeGame(7, 5), 60)
    ok('autoPad never spins — pinned bot lines and baselines survive',
        bot2.done && !bot2.fail && bot2.spinTricks === 0 && !bot2.spinning && bot2.hops === 0)
}

console.log('\n[3e] the one-pad merge (#7228): keys + analog + holder fold into one verb set')
{
    // THE one pad (#420): readPad folds the keyboard keys, the analog stick
    // vector (padState — touch stick and tilt write it) and the holder fields
    // (currentPad — the digital dir codes and face buttons every pad type
    // writes) into the verb set step() reads. The holder half is what the
    // tilt contract drives; before #7228 readPad ignored it, so brake, the
    // dpad type's steer and the tilt back-tilt never reached the sim.
    const kb = { left: false, right: false, up: false, down: false, a: false }
    const idle = { engaged: false, x: 0, y: 0 }
    const m = (k, s, h) => mergePad({ ...kb, ...k }, s, { left: false, right: false, up: false, down: false, a: false, ...h })
    ok('merge: keyboard alone is the old law',
        m({ right: true }, idle, {}).steer === 1 && m({ up: true }, idle, {}).throttle === 1 &&
        m({ down: true }, idle, {}).brake === true && m({ a: true }, idle, {}).a === true)
    ok('merge: analog engaged IS the marble — steer rides it and beats the holder digital',
        m({ right: true }, { engaged: true, x: 0.6, y: 0 }, { left: true }).steer === 0.6)
    ok('merge: analog throttle needs y < -0.12',
        m({}, { engaged: true, x: 0, y: -0.5 }, {}).throttle === 0.5 && m({}, { engaged: true, x: 0, y: -0.1 }, {}).throttle === 0)
    ok('merge: holder digital steers + throttles when analog is idle (the dpad type)',
        m({}, idle, { left: true }).steer === -1 && m({}, idle, { up: true }).throttle === 1)
    ok('merge: holder brake + hop reach the sim (tilt back-tilt, face buttons)',
        m({}, idle, { down: true }).brake === true && m({}, idle, { a: true }).a === true)
    ok('merge: brake is not gated by the analog (back-tilt while leaning)',
        m({}, { engaged: true, x: 0.4, y: 0 }, { down: true }).brake === true)
    ok('merge: steer clamps to ±1', m({ right: true }, { engaged: true, x: 5, y: 0 }, {}).steer === 1)
}

console.log('\n[4] every shelf is winnable, inside bronze')
for (let i = 0; i < STAGE_COUNT; i++) {
    const res = [1, 7, 42].map((seed) => drive(makeGame(seed, i), 120))
    const allWon = res.every((gs) => gs.done && !gs.fail)
    const allMedal = res.every((gs) => gs.t <= STAGES[i].medals[2])
    const goldRoom = res.every((gs) => gs.t <= STAGES[i].medals[0])
    ok(`stage ${i + 1}: autopilot wins on 3 seeds, medals land (gold ${res[0].t.toFixed(1)}s ≤ ${STAGES[i].medals[0]}s)`, allWon && allMedal && goldRoom)
}

console.log('\n[5] determinism')
{
    const a = makeGame(7, 1); const b = makeGame(7, 1)
    let same = true
    for (let t = 0; t < 900; t++) {
        const p = autoPad(a)
        step(a, p); step(b, { ...p })
        if (stateHash(a) !== stateHash(b)) same = false
    }
    ok('seed + pads ⇒ identical hashes (900 ticks)', same)
    ok('hash walks with the run', stateHash(a) !== stateHash(makeGame(7, 1)))
    // the seed owns the bridge phases — another seed is another moment
    const d7 = makeGame(7, 3); const d9 = makeGame(9, 3)
    let diff = false
    for (let t = 0; t < 900 && !(diff || d7.done || d9.done); t++) { step(d7, autoPad(d7)); step(d9, autoPad(d9)); if (stateHash(d7) !== stateHash(d9)) diff = true }
    ok('a different seed swings different bridges (streams diverge)', diff)
    ok('state carries seed + hash', Number.isInteger(makeGame(5, 0).seed) && Number.isInteger(stateOf(makeGame(5, 0)).hash))
}

console.log('\n[6] the parity bridge (drawn ≡ ridden)')
{
    const root = join(dirname(fileURLToPath(import.meta.url)), '..')
    const art = readFileSync(join(root, 'src/games/MarbleRush/art.js'), 'utf8')
    const idx = readFileSync(join(root, 'src/games/MarbleRush/index.jsx'), 'utf8')
    ok('art.js builds floors through course.pointOf', art.includes('course.pointOf('))
    ok('index.jsx places the marble via pointOf(s,u,y)', idx.includes('course.pointOf(gs.s, gs.u, gs.y)'))
    ok('decks move by the sim function moverDeck(t + seeded phase)', idx.includes('moverDeck(course, mi, gs.t + gs.mvPhase[mi])') && (await import('../src/games/MarbleRush/course.js')).moverDeck.length === 3)
    ok('bars sweep by the sim function sweeperBar(t + seeded phase)', idx.includes('sweeperBar(course, si, gs.t + gs.swPhase[si])') && (await import('../src/games/MarbleRush/course.js')).sweeperBar.length === 3)
    // structural proof: the first built vertex of stage 1's floor equals the
    // manifold sample the physics rides
    const THREE = await import('three')
    const { buildStage } = await import('../src/games/MarbleRush/art.js')
    void THREE
    const built = buildStage(courseFor(0))
    const posAttr = built.mesh.geometry.getAttribute('position')
    const p0 = courseFor(0).pointOf(0, -Math.max(0.25, courseFor(0).halfWidthOf(0)))
    const near = (posAttr.getX(0) - p0.x) ** 2 + (posAttr.getY(0) - p0.y) ** 2 + (posAttr.getZ(0) - p0.z) ** 2 < 1e-4
    ok('stage 1 mesh vertex 0 sits exactly on the manifold', near)
    ok('stage 1 mesh has real extent', posAttr.count > 400)
    // Floor plates must carry the COURSE hue: buildStage once normalised the hue
    // before handing it to plateColor (which expects degrees — it nudges ±8° for
    // banking, then divides by 360 inside hsl()), so every shelf's road rendered
    // rose-red against its own rails (#6979). Median plate hue must sit within
    // the banking nudge of course.hue.
    const colAttr = built.mesh.geometry.getAttribute('color')
    const uvAttr = built.mesh.geometry.getAttribute('uv')
    const c0 = courseFor(0)
    const hslTmp = { h: 0, s: 0, l: 0 }
    const cTmp = new THREE.Color()
    const plateHues = []
    for (let i = 0; i < colAttr.count; i++) {
        const sM = uvAttr.getY(i) * 18 // v is in plate cells; 18 m per tile (two cells, #10551)
        if (sM < 3.4 || sM > c0.len - 2.4) continue // start/goal checkers, not plate tone
        cTmp.setRGB(colAttr.getX(i), colAttr.getY(i), colAttr.getZ(i))
        cTmp.getHSL(hslTmp, THREE.SRGBColorSpace)
        if (hslTmp.s < 0.2) continue
        let hDeg = hslTmp.h * 360
        while (hDeg - c0.hue > 180) hDeg -= 360
        while (c0.hue - hDeg > 180) hDeg += 360
        plateHues.push(hDeg)
    }
    plateHues.sort((a, b) => a - b)
    const medHue = plateHues[Math.floor(plateHues.length / 2)]
    ok(`stage 1 floor plates carry the course hue (median ${Math.round(medHue)}° vs ${c0.hue}°)`,
        plateHues.length > 100 && Math.abs(medHue - c0.hue) <= 12)
}

console.log('\n[7] stateHash survives JSON snapshot/restore')
{
    const gs = drive(makeGame(9, 0), 60)
    const snap = JSON.parse(JSON.stringify(gs))
    const h1 = stateHash(gs)
    Object.assign(gs, JSON.parse(JSON.stringify(snap)))
    ok('snapshot round-trip hash-equal', stateHash(gs) === h1)
}

console.log('\n[8] surface tone (plated plates + sky ambience)')
{
    const { plateTone, skyAmbience, PLATES } = await import('../src/games/MarbleRush/plates.js')
    const allTagsValid = STAGES.every((st) =>
        (st.plate === undefined || PLATES.includes(st.plate)) &&
        st.segs.every(([, , , , , tag]) => tag === undefined || PLATES.includes(tag)))
    ok('every plate tag is a known surface (segs + stage-level)', allTagsValid)

    const firstRoll = courseFor(0)
    ok('FIRST ROLL stays satin everywhere', firstRoll.plateAt(1) === 'satin' && firstRoll.plateAt(firstRoll.len - 1) === 'satin')

    const ghostLine = courseFor(6)
    let ghostSolidAllIce = true
    for (let s = 1; s < ghostLine.len - 1; s += 1) {
        if (ghostLine.gapAt(s)) continue
        if (ghostLine.plateAt(s) !== 'ice') { ghostSolidAllIce = false; break }
    }
    ok('GHOST LINE carries ice on all solid samples', ghostSolidAllIce)

    const spire = courseFor(9)
    let spireSolidAllIce = true
    for (let s = 1; s < spire.len - 1; s += 1) {
        if (spire.gapAt(s)) continue
        if (spire.plateAt(s) !== 'ice') { spireSolidAllIce = false; break }
    }
    ok('THE SPIRE carries ice on all solid samples', spireSolidAllIce)

    const exceed = courseFor(8)  // LONG DROP
    ok('LONG DROP: gravel on the ramp, satin elsewhere',
        exceed.plateAt(78) === 'gravel' && exceed.plateAt(10) === 'satin' && exceed.plateAt(2) === 'satin')

    const switchback = courseFor(1)
    ok('SWITCHBACK: gravel only on the banked curves',
        switchback.plateAt(36) === 'gravel' && switchback.plateAt(110) === 'gravel' && switchback.plateAt(20) === 'satin')

    ok('plateAt outside range falls back to satin', courseFor(1).plateAt(-1) === 'satin' && courseFor(1).plateAt(9999) === 'satin')

    const satin = plateTone('satin', 18)
    ok('satin tone == the shipped hum exactly (44 base / 6.2 per m/s, sawtooth)',
        satin.freq === 44 + 18 * 6.2 && satin.type === 'sawtooth' && satin.noise === 0 &&
        Math.abs(satin.vol - (0.028 + Math.min(0.035, 18 * 0.0018))) < 1e-9)

    const gravel = plateTone('gravel', 18)
    const ice = plateTone('ice', 18)
    ok('gravel is lower + rougher (seen in noise) than satin at the same speed',
        gravel.freq < satin.freq && gravel.noise > 0 && gravel.type === 'sawtooth')
    ok('ice is higher + airy (triangle, light noise) than satin at the same speed',
        ice.freq > satin.freq && ice.type === 'triangle' && ice.noise > 0 && ice.noise < gravel.noise)
    ok('unknown plate falls back to satin', JSON.stringify(plateTone('bogus', 18)) === JSON.stringify(satin))

    const skies = ['dawn', 'day', 'dusk', 'storm']
    const amb = skies.map((sk) => skyAmbience(sk))
    ok('all four skies map to ambience', amb.every((a) => a && a.freq > 0 && a.vol > 0 && a.vol < 0.03))
    ok('storm ambience is a low sawtooth (<60 Hz)', skyAmbience('storm').freq < 60 && skyAmbience('storm').type === 'sawtooth')
    ok('dawn ambience is a warm triangle near 90 Hz', skyAmbience('dawn').freq >= 80 && skyAmbience('dawn').freq <= 100 && skyAmbience('dawn').type === 'triangle')

    // gates now live on SWING BRIDGE + SKY SHOT (stage 2 shelves; rung 1 stays ungated)
    ok('SWING BRIDGE + SKY SHOT carry a gate', STAGES[3].cp === 150 && STAGES[4].cp === 155 && courseFor(3).cp === 150 && courseFor(4).cp === 155)
    ok('both new gates sit on solid ground', courseFor(3).gapAt(150) === 0 && courseFor(4).gapAt(155) === 0)
}

console.log('\n[8b] the ghost of your best run (#7136)')
const G = await import('../src/games/MarbleRush/ghost.js')

// the recording: poses bank in centimetres, the cap holds the line
{
    const rec = []
    G.pushPose(rec, { tick: 1, s: 1.234, u: -0.5, y: 0 })
    ok('GHOST: pushPose banks the pose in centimetres', rec.length === 3 && rec[0] === 123 && rec[1] === -50 && rec[2] === 0)
    for (let i = 0; i < G.REC_CAP + 10; i++) G.pushPose(rec, { tick: i, s: i / 100, u: 0, y: 0 })
    ok('GHOST: the cap holds — a stalled run cannot grow the store forever', rec.length === G.REC_CAP * 3)
}

// the playback: sample j lives at tick j+1, clamped at both ends
{
    const rec = [0, 0, 0, 100, 0, 0, 200, 0, 0]   // three samples: s = 0, 1, 2 m
    ok('GHOST: poseAt clamps before the first sample and after the last',
        G.poseAt(rec, 0).s === 0 && G.poseAt(rec, 1).s === 0 && G.poseAt(rec, 3).s === 2 && G.poseAt(rec, 99).s === 2)
    ok('GHOST: poseAt on an empty recording is null', G.poseAt([], 5) === null)
}

// the crossing staircase: monotone in station and clock, the fall adds nothing
{
    const rec = []
    for (let i = 0; i < 60; i++) rec.push(0, 0, 0)               // the countdown stand at the line
    for (let j = 1; j <= 100; j++) rec.push(j, 0, 0)             // the ride forward
    for (let j = 0; j < 30; j++) rec.push(100, 0, -3 - j * 0.2)  // the fall (below the rim)
    const x = G.crossingTimes(rec)
    let mono = true
    for (let i = 1; i < x.length; i++) if (x[i][0] <= x[i - 1][0] || x[i][1] < x[i - 1][1]) mono = false
    ok('GHOST: crossings are monotone in station and clock', mono && x.length === 101)
    ok('GHOST: the fall adds no crossings', x[x.length - 1][0] === 1)   // 100 cm = 1 m
}

// the delta: signed both ways, lerped inside a bracket, null without a ghost
{
    const rec = []
    for (let i = 0; i < 60; i++) rec.push(0, 0, 0)
    for (let j = 1; j <= 120; j++) rec.push(j * 0.5, 0, 0)       // 0.5 cm/tick — a crawling ghost
    const x = G.crossingTimes(rec)
    ok('GHOST: delta is negative when the player is AHEAD of the ghost', G.deltaAt(x, 1.0, 6.0) < 0)
    ok('GHOST: delta is positive when the player is BEHIND (lerped on the staircase)', G.deltaAt(x, 5.0, 0.1025) > 0)
    ok('GHOST: no ghost, no delta', G.deltaAt([], 1, 1) === null && G.deltaAt(null, 1, 1) === null)
}

// the pace mark: stationAt inverts the staircase (#7149) — clamped at both
// ends, lerped inside a bracket, null without a ghost
{
    const rec = []
    for (let i = 0; i < 60; i++) rec.push(0, 0, 0)               // countdown at the line
    for (let j = 1; j <= 100; j++) rec.push(j, 0, 0)             // 1 cm/tick forward
    const x = G.crossingTimes(rec)
    ok('GHOST: stationAt parks on the first station before the clock starts', G.stationAt(x, -1) === 0)
    ok('GHOST: stationAt parks on the last station after the run ends', G.stationAt(x, 99) === 1)
    ok('GHOST: stationAt lerps inside a bracket', Math.abs(G.stationAt(x, 25.5 / 60) - 0.255) < 1e-9)
    ok('GHOST: stationAt without a ghost is null', G.stationAt([], 1) === null && G.stationAt(null, 1) === null)
}

// the overtake pop trigger (#7149): first reading silent, decisive flips pop,
// noise around even keeps the side — two near-identical runs must not spam
{
    const first = G.overtakeFlip(0, -4)
    ok('GHOST: the first delta reading commits the side silently', first.sign === -1 && first.pop === false)
    const pass = G.overtakeFlip(1, -4)
    ok('GHOST: a decisive flip to AHEAD pops', pass.sign === -1 && pass.pop === true)
    const noise = G.overtakeFlip(1, -0.05)
    ok('GHOST: noise around even keeps the side — no pop spam', noise.sign === 1 && noise.pop === false)
    const caught = G.overtakeFlip(-1, 0.3)
    ok('GHOST: a decisive flip to BEHIND pops', caught.sign === 1 && caught.pop === true)
    ok('GHOST: the deadband edge pops (|d| >= POP_MIN)', G.overtakeFlip(1, -G.POP_MIN).pop === true)
}

// the store: round-trip, corrupt-proof, private-mode-proof
{
    const mem = new Map()
    const store = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) }
    G.saveGhost(store, 2, 12.34, [1, 2, 3])
    const loaded = G.loadGhosts(store)
    ok('GHOST: save/load round-trips the best run', loaded.length === 3 && loaded[2] && loaded[2].t === 12.34 && loaded[2].d.length === 3)
    store.setItem(G.GHOST_KEY, '{not json')
    ok('GHOST: corrupt storage degrades to no ghosts', G.loadGhosts(store).length === 0)
    store.setItem(G.GHOST_KEY, '{"a":1}')
    ok('GHOST: non-array storage degrades to no ghosts', G.loadGhosts(store).length === 0)
    const hostile = { getItem: () => { throw new Error('private mode') }, setItem: () => { throw new Error('private mode') } }
    let threw = false
    try { G.saveGhost(hostile, 0, 1, [1, 2, 3]); G.loadGhosts(hostile) } catch { threw = true }
    ok('GHOST: private-mode storage never throws', !threw)
}

// the visibility toggle (#7149): defaults ON, an explicit off round-trips,
// corrupt or private-mode storage degrades to ON — the same luxury-not-a-
// crash rule as the ghost itself
{
    const mem = new Map()
    const store = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) }
    ok('GHOST: the toggle defaults to on with an empty store', G.loadGhostOn(store) === true)
    G.saveGhostOn(store, false)
    ok('GHOST: an explicit off survives the round-trip', G.loadGhostOn(store) === false && mem.get(G.GHOSTON_KEY) === '0')
    G.saveGhostOn(store, true)
    ok('GHOST: turning it back on round-trips', G.loadGhostOn(store) === true && mem.get(G.GHOSTON_KEY) === '1')
    store.setItem(G.GHOSTON_KEY, 'garbage')
    ok('GHOST: corrupt toggle storage degrades to on', G.loadGhostOn(store) === true)
    const hostile = { getItem: () => { throw new Error('private mode') }, setItem: () => { throw new Error('private mode') } }
    let threw = false
    try { G.saveGhostOn(hostile, false); G.loadGhostOn(hostile) } catch { threw = true }
    ok('GHOST: the toggle never throws in private mode and degrades to on', !threw && G.loadGhostOn(hostile) === true)
}

console.log('\n[8c] the shelf\'s rivals (#7149 item 1, the rival half)')

// the roster: one resident per shelf, unique names, valid tints, and every
// finish calibrated inside the gold→silver band of its shelf — a real contest,
// never a math problem
{
    ok('RIVAL: one resident per shelf', R.RIVALS.length === STAGE_COUNT)
    const names = new Set(R.RIVALS.map((r) => r.name))
    ok('RIVAL: the roster names are unique', names.size === R.RIVALS.length)
    const hex = /^#[0-9a-f]{6}$/i
    ok('RIVAL: every tint and glow is a valid hex', R.RIVALS.every((r) => hex.test(r.tint) && hex.test(r.glow)))
    ok('RIVAL: every finish lands in its shelf\'s gold→silver band', R.RIVALS.every((r, i) => {
        const f = R.rivalFinish(r)
        return f >= STAGES[i].medals[0] - 0.01 && f <= STAGES[i].medals[1] + 0.01
    }))
}

// the pace sheet, per shelf: the ghost's own staircase shape — monotone in both
// axes, start at the line, landing exactly on the calibrated finish, and never
// a plain linear glide (the wobble and the character terms give each resident
// its own shape)
{
    let allMono = true, allLand = true, allShape = true, allStart = true
    for (let i = 0; i < STAGE_COUNT; i++) {
        const course = courseFor(i)
        const def = R.RIVALS[i]
        const sheet = R.rivalPace(course, def)
        if (JSON.stringify(sheet.x) !== JSON.stringify(R.rivalPace(course, def).x)) allStart = false // deterministic
        const x = sheet.x
        if (x[0][0] !== 0 || x[0][1] !== 0) allStart = false
        const last = x[x.length - 1]
        if (Math.abs(last[0] - course.len) > 1e-9 || Math.abs(last[1] - sheet.finish) > 0.01) allLand = false
        for (let j = 1; j < x.length; j++) {
            if (x[j][0] <= x[j - 1][0] || x[j][1] <= x[j - 1][1]) allMono = false
        }
        // not a linear glide: some sample deviates from finish·s/len by a real margin
        let dev = 0
        for (const [s, t] of x) dev = Math.max(dev, Math.abs(t - (sheet.finish * s) / course.len))
        if (dev < 0.05) allShape = false
    }
    ok('RIVAL: the pace sheets are deterministic (same course + def ⇒ same sheet)', allStart)
    ok('RIVAL: every staircase starts at the line and lands on the calibrated finish', allLand)
    ok('RIVAL: every staircase is monotone in station and clock', allMono)
    ok('RIVAL: every resident has a pace shape, not a linear glide', allShape)
}

// the weave and the hop: the rival stays inside the deck it rides, and it hops
// the holes instead of swallowing them
{
    let inside = true, alive = true, hopOk = true, hopOff = true
    for (let i = 0; i < STAGE_COUNT; i++) {
        const course = courseFor(i)
        const def = R.RIVALS[i]
        const sheet = R.rivalPace(course, def)
        let maxU = 0
        for (let s = 1; s < course.len; s += 3.7) {
            const u = R.rivalU(def, course, s)
            const hw = course.halfWidthOf(s)
            if (Math.abs(u) > hw * def.weave + 1e-6 || Math.abs(u) > hw + 1e-6) inside = false
            maxU = Math.max(maxU, Math.abs(u))
            const h = R.rivalHop(sheet.gaps, s)
            if (h < 0) hopOk = false
            const inGap = sheet.gaps.some(([g0, g1]) => s > g0 && s < g1)
            if (!inGap && h !== 0) hopOff = false
        }
        if (maxU < 0.1) alive = false
        // every gap range carries a real arc: the midpoint peaks near the top
        for (const [g0, g1] of sheet.gaps) {
            const peak = R.rivalHop(sheet.gaps, (g0 + g1) / 2)
            if (peak < 0.9) hopOk = false
        }
    }
    ok('RIVAL: the weave stays inside the deck half-width', inside)
    ok('RIVAL: the weave is alive — every resident moves laterally', alive)
    ok('RIVAL: the hop arc peaks over every gap and never dips below the deck', hopOk)
    ok('RIVAL: the hop arc is flat exactly where the deck carries', hopOff)
}

// the readout: ghost.js's deltaAt drives a rival's staircase unchanged — even
// at the line, and at the rival's own finish
{
    const course = courseFor(3)
    const sheet = R.rivalPace(course, R.RIVALS[3])
    const dEnd = G.deltaAt(sheet.x, sheet.finish, course.len)
    const dStart = G.deltaAt(sheet.x, 0, 0)
    ok('RIVAL: deltaAt reads even at the rival\'s own finish', dEnd != null && Math.abs(dEnd) < 0.01)
    ok('RIVAL: deltaAt reads even at the start line', dStart != null && Math.abs(dStart) < 0.01)
    ok('RIVAL: stationAt places the rival mid-run', (() => {
        const at = G.stationAt(sheet.x, sheet.finish / 2)
        return at > 0 && at < course.len
    })())
}

// the determinism law: rivals are render-only. The module is pure (no
// Math.random, no THREE), and the sim never imports or mentions it — so
// stateHash, autoPad and every pinned bot line are untouched by design
{
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src/games/MarbleRush/rivals.js'), 'utf8')
    ok('RIVAL: rivals.js is pure — no Math.random call, no THREE import', !/Math\.random\s*\(/.test(src) && !/from ['"]three/.test(src))
    const simSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src/games/MarbleRush/sim.js'), 'utf8')
    ok('RIVAL: the sim never sees the rivals', !/rival/i.test(simSrc))
}

console.log('\n[8d] the run total (#10706 scout): presentation-only wiring laws')
{
    const root = join(dirname(fileURLToPath(import.meta.url)), '..')
    const idx = readFileSync(join(root, 'src/games/MarbleRush/index.jsx'), 'utf8')
    const simSrc = readFileSync(join(root, 'src/games/MarbleRush/sim.js'), 'utf8')
    // the law that keeps this honest: the carry is shell-side, so the sim's
    // per-shelf zeroing (and every pinned hash) survives untouched
    ok('SCORE: the sim still zeroes per shelf — the bank lives in the cabinet', /score: 0/.test(simSrc))
    ok('SCORE: every cleared shelf banks into the run before the card reads it', idx.includes('runScoreRef.current += gs.score'))
    ok('SCORE: a NEW run from attract resets the bank; retries and advances carry it', idx.includes('if (fresh) runScoreRef.current = 0'))
    ok('SCORE: the HUD chip ticks the shelf score per frame through a DOM ref', idx.includes('hud.score.textContent = `SCORE ${gs.score}`'))
    // fall, cp-fall and clear cards all print the total; the final card prints
    // the banked ten-shelf number
    ok('SCORE: the end cards print the run total', idx.split('result.total').length - 1 >= 3 && idx.includes('all ten shelves banked'))
}

if (BROWSER) {
    console.log('\n[9] Chrome drive (real keys)')
    const { launch, openGame, requireDevServer } = await import('./lib/harness.mjs')
    // seed pinned (#3224): UPPER DECK's seeded bar phases decide whether a
    // throttle-only drive survives to the gate — an un-pinned seed made the
    // gate flow flake ~2/3 on any box. seed=1 provably reaches the gate on
    // ArrowUp alone (sim-searched; rollercheck [3b] covers the rest).
    const url = `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/marble-rush?lite=1&seed=1`
    await requireDevServer(url)
    const browser = await launch()
    const page = await openGame(browser, { url, hook: '__marbleRushTest', wait: 600 })
    let errors = 0
    page.on('pageerror', () => { errors += 1 })
    page.on('console', (m) => { if (m.type() === 'error') errors += 1 })

    const s0 = await page.evaluate(() => window.__marbleRushTest.probe())
    ok('attract: boots onto the attract screen', s0.screen === 'attract' && s0.tick >= 0)
    ok('attract: autopilot preview is rolling', s0.progress > 0)

    await page.keyboard.press('Space')
    await page.waitForTimeout(1400)
    const s1 = await page.evaluate(() => window.__marbleRushTest.probe())
    ok('key-start: Space starts a shelf, clock runs past the countdown', s1.screen === 'play' && s1.t > 0.05)

    await page.keyboard.down('ArrowUp')
    await page.waitForTimeout(2200)
    const s2 = await page.evaluate(() => window.__marbleRushTest.probe())
    await page.keyboard.up('ArrowUp')
    ok('drive: throttle walks s and gains speed', s2.progress > s1.progress && s2.speed > 2)

    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(2800)
    await page.keyboard.up('ArrowRight')
    await page.waitForFunction(() => window.__marbleRushTest.probe().screen === 'over', null, { timeout: 6000 }).catch(() => {})
    const s3 = await page.evaluate(() => window.__marbleRushTest.probe())
    ok('die: holding into the sky ends the run', s3.screen === 'over' || s3.falling || s3.fail)

    await page.keyboard.press('Space')
    await page.waitForTimeout(1400)
    const s4 = await page.evaluate(() => window.__marbleRushTest.probe())
    ok('retry: Space puts you back on the start pad', s4.screen === 'play' && s4.progress < 0.2)

    // checkpoint flow on UPPER DECK (shelf 6, gate at 61 %): run past the
    // gate, drop off the edge past it, and Space must return you AT the gate
    await page.evaluate(() => window.__marbleRushTest.setStage(5))
    await page.keyboard.press('Space')
    await page.evaluate(() => window.__marbleRushTest.press('ArrowUp'))
    await page.waitForFunction(() => window.__marbleRushTest.probe().progress > 0.63, null, { timeout: 25000 }).catch(() => {})
    await page.waitForFunction(() => window.__marbleRushTest.probe().cpArmed === true, null, { timeout: 15000 }).catch(() => {})
    await page.evaluate(() => window.__marbleRushTest.press('ArrowRight'))
    await page.waitForFunction(() => window.__marbleRushTest.probe().screen === 'over', null, { timeout: 12000 }).catch(() => {})
    await page.evaluate(() => { window.__marbleRushTest.release('ArrowUp'); window.__marbleRushTest.release('ArrowRight') })
    const s5 = await page.evaluate(() => window.__marbleRushTest.probe())
    ok('gate flow: fell past the gate, card offers the gate', s5.screen === 'over' && s5.cpArmed && s5.fail)
    await page.keyboard.press('Space')
    await page.waitForTimeout(500)
    const s6 = await page.evaluate(() => window.__marbleRushTest.probe())
    ok('gate flow: Space returns at the gate (mid-shelf, respawn counted)', s6.screen === 'play' && s6.cpArmed && s6.respawns === 1 && s6.progress > 0.5 && s6.progress < 0.66)

    // fall drama (last so it can't disturb the flows above): over the edge
    // the marble must TUMBLE, the view must tilt down with it, and its
    // sky-reflection must dim (render-only, sim untouched; the fall is forced
    // via hook — the Node gate test drives gs the same way; windows are wide
    // for the software-rendered frame floor)
    await page.evaluate(() => window.__marbleRushTest.forceFall())
    await page.waitForFunction(() => window.__marbleRushTest.view().y < -0.5, null, { timeout: 8000 })
    const d1 = await page.evaluate(() => window.__marbleRushTest.view())
    await page.waitForTimeout(800)
    const d2 = await page.evaluate(() => window.__marbleRushTest.view())
    ok('fall: the free marble tumbles as it drops', d2.falling && Math.abs(d2.spinZ - d1.spinZ) > 0.5)
    ok('fall: camera sinks with it and the sky-reflection dims', d1.camY - d2.camY > 0.3 && d1.envI - d2.envI > 0.05)

    const frame = await page.evaluate(() => window.__game.frame())
    ok('frame: canvas actually draws', typeof frame === 'string' && frame.length > 20000)
    const cState = await page.evaluate(() => {
        const st = window.__game.reset(1234)
        for (let i = 0; i < 600; i++) window.__game.step({ up: true, x: Math.sin(i * 0.02) * 0.4 })
        const s = window.__game.state()
        window.__game.release()
        return s
    })
    ok('contract: 600 contract ticks, JSON state, real progress', cState.tick > 0 && typeof cState.progress === 'number' && !Number.isNaN(cState.progress) && cState.progress > 0)

    // the ghost (#7136): seed a synthetic stage-0 best run — 60 countdown
    // ticks standing at the line, then 0.5 cm/tick for 300 ticks (0.3 m/s,
    // slower than any real run). FIRST ROLL opens with 34 m of dead straight,
    // so a 120-tick full-throttle drive ends ~8 m out, still riding: the delta
    // must read AHEAD (negative, green), the mesh must be placed, the
    // recording must have banked one sample per tick. Then clear the store:
    // no best run, no ghost, readout dark.
    await page.evaluate(() => {
        const d = []
        for (let i = 0; i < 60; i++) d.push(0, 0, 0)
        for (let j = 1; j <= 300; j++) d.push(j * 0.5, 0, 0)
        localStorage.setItem('marble-rush-ghost-v1', JSON.stringify([{ t: 5, d }]))
        window.__marbleRushTest.setStage(0)
        window.__game.reset(1234)
        for (let i = 0; i < 120; i++) window.__game.step({ up: true })
    })
    const gv = await page.evaluate(async () => { await window.__game.frame(); return window.__marbleRushTest.ghostView() })
    ok('ghost: the saved best run loads and the recording banks per tick', gv.has === true && gv.recN === 120)
    ok('ghost: the ghost mesh is placed on the shelf', gv.vis === true && Number.isFinite(gv.px) && Number.isFinite(gv.py) && Number.isFinite(gv.pz))
    ok('ghost: the delta reads AHEAD of a slower ghost (negative, green)', gv.delta.startsWith('GHOST −') && gv.dColor === 'rgb(125, 240, 168)')
    // ghost juice (#7149): the pace mark ticks along the progress bar at the
    // ghost's station, the trail banks the ghost's pose, the sign memory is
    // committed — and the first reading is silent, so no pop yet
    ok('ghost: the pace mark is live and placed down-course', gv.mark && gv.mark.op === '0.9' && parseFloat(gv.mark.left) > 0)
    ok('ghost: the trail banks, the sign memory commits, the first reading stays quiet', gv.trail >= 1 && gv.gSign === -1 && gv.pop === false)
    // the visibility toggle (#7149): a real G keydown during play hides the
    // whole ghost presence — mesh, trail, pace mark, delta readout — and
    // persists it; pressing again brings it all back, sign memory re-quiet
    await page.keyboard.press('g')
    const gvOff = await page.evaluate(async () => {
        for (let i = 0; i < 24; i++) await window.__game.frame()
        return { view: window.__marbleRushTest.ghostView(), stored: localStorage.getItem('marble-rush-ghoston-v1') }
    })
    ok('ghost toggle: G hides the ghost — mesh hidden, mark and delta dark, trail drained, sign reset', gvOff.view.on === false && gvOff.view.vis === false && gvOff.view.mark.op === '0' && gvOff.view.dOp === '0' && gvOff.view.trail === 0 && gvOff.view.gSign === 0)
    ok('ghost toggle: the off state persists to the store', gvOff.stored === '0')
    await page.keyboard.press('g')
    const gvOn = await page.evaluate(async () => { await window.__game.frame(); return { view: window.__marbleRushTest.ghostView(), stored: localStorage.getItem('marble-rush-ghoston-v1') } })
    ok('ghost toggle: G brings the ghost back — mesh placed, mark live, delta reads AHEAD', gvOn.view.on === true && gvOn.view.vis === true && gvOn.view.mark.op === '0.9' && gvOn.view.delta.startsWith('GHOST −'))
    ok('ghost toggle: the on state persists, the sign memory re-commits silently', gvOn.stored === '1' && gvOn.view.gSign === -1 && gvOn.view.pop === false)
    await page.evaluate(() => {
        localStorage.removeItem('marble-rush-ghost-v1')
        window.__game.reset(1234)
        for (let i = 0; i < 60; i++) window.__game.step({ up: true })
    })
    const gv2 = await page.evaluate(async () => { await window.__game.frame(); window.__game.release(); return window.__marbleRushTest.ghostView() })
    ok('ghost: no best run, no ghost — mesh hidden, readout dark, recording restarted', gv2.has === false && gv2.vis === false && gv2.dOp === '0' && gv2.recN === 60)
    ok('ghost: no ghost, no juice — mark dark, trail drained, sign reset', gv2.mark.op === '0' && gv2.trail === 0 && gv2.gSign === 0)

    // the on-screen pad with REAL touch events (#7228): a phone player's
    // brake, trick hop and dpad steer ride the one-pad holder — the half of
    // the contract readPad used to ignore. Wake-then-tap (#2759): the trusted
    // Space that starts the stage hides the pad; one bare touch re-shows it.
    // The tilt SENSOR itself cannot be driven headless (this Chrome's
    // requestPermission answers 'prompt', never 'granted', without a real iOS
    // gesture) — the tilt verbs ride the same holder writes these pins prove,
    // and the Node [3e] table pins the merge law itself.
    console.log('\n[10] the on-screen pad (real touches)')
    {
        const phone = await browser.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })
        let pErr = 0
        phone.on('pageerror', () => { pErr += 1 })
        await phone.goto(url, { waitUntil: 'load' })
        await phone.waitForFunction(() => !!window.__marbleRushTest, null, { timeout: 15000 })
        await phone.waitForTimeout(700)
        await phone.keyboard.press('Space')      // starts the stage; a trusted keydown hides the pad
        await phone.waitForTimeout(1700)
        await phone.touchscreen.tap(195, 350)    // wake-then-tap: touchstart re-shows it
        await phone.waitForTimeout(350)
        const cdp = await phone.context().newCDPSession(phone)
        const probe = () => phone.evaluate(() => window.__marbleRushTest.probe())
        const box = await phone.locator('[data-vc="a"]').boundingBox()
        const ax = box.x + box.width / 2, ay = box.y + box.height / 2
        const hops0 = (await probe()).hops
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: ax, y: ay }] })
        await phone.waitForTimeout(300)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await phone.waitForTimeout(300)
        const hops1 = (await probe()).hops
        ok('pad: the A button pops the trick hop (held touch, real events)', hops1 > hops0)
        // the fixed stick: up builds speed through the analog path, then the
        // SAME touch slides down — the holder dir code must brake it
        const sb = await phone.locator('[data-vc="fixedstick"]').boundingBox()
        const sx = sb.x + sb.width / 2, sy = sb.y + sb.height / 2
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sx, y: sy }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sx, y: sy - 70 }] })
        await phone.waitForTimeout(2200)
        const vUp = (await probe()).speed
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sx, y: sy + 70 }] })
        await phone.waitForTimeout(700)
        const sDown = await probe()
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        ok('pad: stick-down brakes — the merged pad says brake and the speed falls',
            sDown.pad.brake === true && vUp > 2 && sDown.speed < vUp - 1)
        ok('pad: zero page errors on the phone drive', pErr === 0)
        await phone.close()
        // the dpad type: its digital steer rides the holder too
        const dp = await browser.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true })
        await dp.goto(`${url}&padtype=dpad`, { waitUntil: 'load' })
        await dp.waitForFunction(() => !!window.__marbleRushTest, null, { timeout: 15000 })
        await dp.waitForTimeout(700)
        await dp.keyboard.press('Space')
        await dp.waitForTimeout(1500)
        await dp.touchscreen.tap(195, 350)
        await dp.waitForTimeout(300)
        const dcdp = await dp.context().newCDPSession(dp)
        const db = await dp.locator('[data-vc="dpad"]').boundingBox()
        await dcdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: db.x + db.width * 0.2, y: db.y + db.height / 2 }] })
        await dp.waitForTimeout(250)
        const st = (await dp.evaluate(() => window.__marbleRushTest.probe())).pad
        await dcdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        ok('pad: the dpad type steers through the holder (was dead before #7228)', st.steer < 0)
        await dp.close()
    }

    // the run total (#10706 scout), driven on a FRESH page with real keys:
    // the HUD chip is live from the first play frame, a shelf-1 clear on
    // ArrowUp alone (the scout's line) prints the shelf score AND the run
    // total on the card, and the next shelf's fall card must CARRY that same
    // total — a run survives its shelves.
    console.log('\n[11] the run total (fresh page, real keys)')
    {
        const sp = await browser.newPage({ viewport: { width: 1280, height: 720 } })
        let spErr = 0
        sp.on('pageerror', () => { spErr += 1 })
        await sp.goto(url, { waitUntil: 'load' })
        await sp.waitForFunction(() => !!window.__marbleRushTest, null, { timeout: 15000 })
        await sp.waitForTimeout(600)
        // the HUD wrapper is always mounted and merely fades out off-play, so
        // innerText keeps the chip's text on attract — the pin is the fade
        const chipAttract = await sp.evaluate(() => {
            const el = [...document.querySelectorAll('div')].find((d) => /^SCORE \d+$/.test(d.textContent || ''))
            return el ? getComputedStyle(el.parentElement.parentElement).opacity : 'missing'
        })
        ok('score: the HUD chip is faded out on the attract screen', chipAttract === '0')
        await sp.keyboard.press('Space')
        await sp.waitForTimeout(1500)
        const chip0 = await sp.evaluate(() => {
            const el = [...document.querySelectorAll('div')].find((d) => /^SCORE \d+$/.test(d.textContent || ''))
            return { text: el ? el.textContent : null, sim: window.__marbleRushTest.probe().score }
        })
        ok('score: the HUD chip is live from the first play frame and tracks the sim', chip0.text === `SCORE ${chip0.sim}`)
        await sp.keyboard.down('ArrowUp')
        await sp.waitForFunction(() => window.__marbleRushTest.probe().screen === 'over', null, { timeout: 90000 }).catch(() => {})
        await sp.keyboard.up('ArrowUp')
        const clear = await sp.evaluate(() => ({ txt: document.body.innerText, score: window.__marbleRushTest.probe().score }))
        const clearedCard = clear.txt.includes('SHELF CLEARED') || /MEDAL/.test(clear.txt)
        ok('score: shelf 1 clears on ArrowUp alone and the chip banked it', clearedCard && clear.score > 0)
        ok('score: the clear card prints the shelf score AND the run total',
            clear.txt.includes(`Shelf score ${clear.score}`) && clear.txt.includes(`run total ${clear.score}`))
        // advance to shelf 2: the chip resets to the new shelf's zero, the
        // bank does not — a fall here must print the carried total
        await sp.keyboard.press('Space')
        await sp.waitForTimeout(1700)
        const chip2 = await sp.evaluate(() => {
            const el = [...document.querySelectorAll('div')].find((d) => /^SCORE \d+$/.test(d.textContent || ''))
            return { text: el ? el.textContent : null, sim: window.__marbleRushTest.probe().score }
        })
        ok('score: the next shelf starts its own chip — the bank carries',
            chip2.text === `SCORE ${chip2.sim}` && chip2.sim < clear.score)
        await sp.evaluate(() => window.__marbleRushTest.forceFall())
        await sp.waitForFunction(() => window.__marbleRushTest.probe().screen === 'over', null, { timeout: 12000 }).catch(() => {})
        const fell = await sp.evaluate(() => document.body.innerText)
        ok('score: the fall card carries the run total across shelves', fell.includes(`run total ${clear.score}`))
        ok('score: zero page errors on the run-total drive', spErr === 0)
        await sp.close()
    }

    ok('zero page errors across the whole drive', errors === 0)
    await browser.close()
}

console.log(`\nrollercheck: ${pass}/${pass + fail} pass${MUT ? ` (mutant: ${MUT})` : ''}`)
restoreAll()
if (MUT) {
    // mutant-run convention (stomp/grind/skyward): a planted bug killing at
    // least one check is the GOOD outcome — exit 0, the nightly gate wants
    // the survivor red, not the catcher.
    console.log(fail ? `ALL MUTANTS CAUGHT (${fail} check(s) died under ${MUT})` : `mutant SURVIVED — ${MUT} broke nothing`)
    process.exit(fail ? 0 : 1)
}
if (fail) process.exit(1)
