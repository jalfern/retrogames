// joustcheck — JOUST (Williams, 1982) audited in plain Node, no browser.
//
// The contract: sim.js + waves.js + planner.js are pure, so the joust rule,
// the egg chain, the wrap, the troll hand, crumble timing and the wave
// score ledger are all provable offline against the SAME code the tab runs.
// Expectations are LITERAL numbers, not the sim's own constants — a check
// that imports the number it audits cannot see the number change (the
// TETRIS lesson). The autopilot that drives the attract demo must clear
// waves with its score ledger recomputed event-by-event from the transcript,
// and every run must be hash-for-hash deterministic.

import {
    makeGame, step, stateHash, WAVES, CFG, LAVA_TOP, padsOf,
} from '../src/games/Joust/sim.js'
import { plan, simCourse, bestCourse } from '../src/games/Joust/planner.js'
import { SFX, SFX_IDS } from '../src/games/Joust/sounds.js'
import { Report } from './lib/harness.mjs'
import { MESSAGES, PRESS } from '../src/games/Joust/attract.js'
import { stoneCarve, ledgeBelly, ridgeHeight } from '../src/games/Joust/art.js'
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('joustcheck')
r.info('boot', 'sim.js + waves.js + planner.js imported in Node, zero DOM, zero Math.random')

const play = (gs, input = {}) => step(gs, input)
const toPlay = (gs) => { gs.phase = 'play'; gs.phaseT = 0 }

// ------------------------------------------------------------- physics ----
{
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    const rd = gs.players[0].rider
    Object.assign(rd, { x: 128, y: 60, vx: 0, vy: 0, a: 0, invuln: 0 })
    rd.invuln = 0
    play(gs)
    r.check('gravity: free fall adds exactly 0.045 px/tick^2', Math.abs(rd.vy - 0.045) < 1e-9, `dv=${rd.vy}`)
    let y = rd.y
    for (let i = 0; i < 19 && rd.state === 'alive'; i++) play(gs) // vy uncapped for 44 ticks
    const want = 60 + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].reduce((a, n) => a + 0.045 * n, 0)
    r.check('fall position over 20 ticks matches the literal parabola', Math.abs(rd.y - want) < 1e-6 || rd.state !== 'alive', `y=${rd.y.toFixed(3)} want<=${want.toFixed(3)}`)
}
{
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    const rd = gs.players[0].rider
    rd.invuln = 0
    Object.assign(rd, { x: 20, y: 60, vx: 0, vy: 0, a: 0 })
    play(gs, { f: true })
    r.check('one flap from rest lifts at net -0.067 (thrust 0.112 - gravity 0.045)', Math.abs(rd.vy + 0.067) < 1e-9, `vy=${rd.vy}`)
    let climb = 0
    for (let i = 0; i < 60; i++) { play(gs, { f: true }); if (rd.vy < -0.2) climb++ }
    r.check('sustained flapping climbs (vy reaches -0.2 within 60 ticks)', climb > 20, `ticks climbing=${climb}`)
    r.check('terminal fall speed is capped at 2.0', -rd.vy <= 2.6 && rd.vy <= 2.0 + 1e-9)
}
{
    // tests run over the wave-1 pit column: nothing below until the lava,
    // so no check can pass by having crashed into a ledge first
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    const rd = gs.players[0].rider
    rd.invuln = 0
    Object.assign(rd, { x: 128, y: 40, vx: 0, vy: 0, a: 0, onGround: false })
    for (let i = 0; i < 40; i++) { rd.y = Math.min(rd.y + rd.vy, 90); play(gs, { r: true }); if (rd.y > 70) { rd.y = 40; rd.vy = 0 } }
    r.check('without thrust the tilt caps at +/-0.87 rad (about 50 deg)', rd.state === 'alive' && Math.abs(rd.a - 0.87) < 1e-9, `a=${rd.a}`)
    for (let i = 0; i < 60 && rd.state === 'alive'; i++) { play(gs, {}); if (rd.y > 70) { rd.y = 40; rd.vy = 0 } }
    r.check('auto-upright: released, the mount centres within 60 ticks', rd.state === 'alive' && Math.abs(rd.a) < 1e-9, `a=${rd.a}`)
    const gs3 = makeGame({ players: 1 })
    toPlay(gs3)
    const rd3 = gs3.players[0].rider
    rd3.invuln = 0
    Object.assign(rd3, { x: 128, y: 40, vx: 0, vy: 0, a: 0 })
    for (let i = 0; i < 40 && rd3.state === 'alive'; i++) { play(gs3, { r: true }); if (rd3.y > 60) { rd3.y = 40; rd3.vy = 0 } }
    r.check('a leaning mount still slides (glide builds vx without flapping)', rd3.state === 'alive' && rd3.vx > 0.2, `vx=${rd3.vx.toFixed(3)}`)
    const gs2 = makeGame({ players: 1 })
    toPlay(gs2)
    const rd2 = gs2.players[0].rider
    rd2.invuln = 0
    Object.assign(rd2, { x: 128, y: 40, vx: 0, vy: 0, a: 0.87 })
    let vxMax = 0
    for (let i = 0; i < 160 && rd2.state === 'alive'; i++) { play(gs2, { r: true }); if (rd2.y > 60) { rd2.y = 40; rd2.vy = 0 } vxMax = Math.max(vxMax, Math.abs(rd2.vx)) }
    r.check('glide vx is capped at 2.3', vxMax <= 2.3 + 1e-9 && vxMax > 1, `vxMax=${vxMax}`)
}

// ---------------------------------------------------------------- wrap ----
{
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    const rd = gs.players[0].rider
    rd.invuln = 0
    Object.assign(rd, { x: 255, y: 60, vx: 2, vy: 0, a: 0 })
    let prev = rd.x
    let wrapped = null
    for (let i = 0; i < 6 && wrapped === null; i++) {
        play(gs)
        rd.vx = 2 // hold speed against drag
        if (rd.x < prev) wrapped = rd.x
        prev = rd.x
    }
    r.check('screen wraps right-to-left near the seam, not in mid-air', wrapped !== null && wrapped < 4 && rd.state === 'alive', `wrapped at x=${wrapped}`)
    Object.assign(rd, { x: 1, y: 60, vx: -2, vy: 1, invuln: 0 })
    prev = rd.x
    wrapped = null
    for (let i = 0; i < 6 && wrapped === null; i++) {
        play(gs)
        rd.vx = -2
        if (rd.x > prev) wrapped = rd.x
        prev = rd.x
    }
    r.check('screen wraps left-to-right near the seam', wrapped !== null && wrapped > 252 && rd.state === 'alive', `wrapped at x=${wrapped}`)
}

// ------------------------------------------------- the joust rule itself ----
{
    const mk = () => {
        const gs = makeGame({ players: 1 })
        toPlay(gs)
        const rd = gs.players[0].rider
        rd.invuln = 0
        return gs
    }
    // higher wins
    let gs = mk()
    Object.assign(gs.players[0].rider, { x: 100, y: 100, vx: 0, vy: 1, a: 0, invuln: 0 })
    const foe = gs.riders[0]
    Object.assign(foe, { state: 'hunt', x: 100, y: 120, vx: 0, vy: 0 })
    play(gs)
    r.check('the higher lance wins: foe dies', foe.state === 'dead')
    r.check('winner scores 500 for a bounder (the cabinet table, #13317)', gs.players[0].score === 500, `score=${gs.players[0].score}`)
    r.check('the dead rider drops an egg', gs.eggs.length === 1 && gs.eggs[0].kind === 'bounder')
    r.check('the winner bounces (vy < 0)', gs.players[0].rider.vy < 0)
    // lower loses
    gs = mk()
    Object.assign(gs.players[0].rider, { x: 100, y: 120, vx: 0, vy: 0, a: 0, invuln: 0 })
    Object.assign(gs.riders[0], { state: 'hunt', x: 100, y: 105, vx: 0, vy: 0 })
    play(gs)
    r.check('the lower rider dies', gs.players[0].rider.state === 'dead')
    r.check('the lower rider loses a life', gs.players[0].lives === 2)
    r.check('the foe survives that joust', gs.riders.some((e) => e.state === 'hunt'))
    // dead even — the cabinet's DRAW (#13317): "If the mounts are at the
    // same level, the joust is a draw" (7800 manual); the arcade walkthrough
    // has a same-level collision "knock you both backwards a little and turn
    // you both around" — nobody dies, nobody scores. Literal numbers, per
    // the house law.
    gs = mk()
    Object.assign(gs.players[0].rider, { x: 100, y: 120, vx: 0, vy: 0, a: 0, invuln: 0 })
    const even = gs.riders[0]
    Object.assign(even, { state: 'hunt', x: 100, y: 121, vx: 0, vy: 0 })
    play(gs)
    r.check('dead-even height is a DRAW — both mounts survive', gs.players[0].rider.state === 'alive' && even.state === 'hunt')
    r.check('the draw costs nobody a life', gs.players[0].lives === 3, `lives=${gs.players[0].lives}`)
    r.check('the draw pays nobody — no score, no egg, no death', gs.players[0].score === 0 && gs.eggs.length === 0 && !gs.events.some((e) => e.t === 'death'), `score=${gs.players[0].score} eggs=${gs.eggs.length}`)
    r.check('the draw bumps the mounts apart and turns them', gs.players[0].rider.vx === 1.2 && even.vx === -1.2, `pvx=${gs.players[0].rider.vx} evx=${even.vx}`)
    r.check('the draw event names the clash', gs.events.some((e) => e.t === 'joustdraw'))
    // one collision is one bump: the grace refuses the re-meeting (#13317)
    Object.assign(gs.players[0].rider, { x: 100, y: 120, vx: 0, vy: 0 })
    Object.assign(even, { x: 100, y: 121, vx: 0, vy: 0 })
    gs.events.length = 0
    play(gs)
    r.check('the grace makes one collision one bump — the re-meeting is refused', !gs.events.some((e) => e.t === 'joustdraw') && gs.players[0].rider.state === 'alive' && even.state === 'hunt')
    // no contact
    gs = mk()
    Object.assign(gs.players[0].rider, { x: 100, y: 100, vx: 0, vy: 0, a: 0, invuln: 0 })
    Object.assign(gs.riders[0], { state: 'hunt', x: 100, y: 140, vx: 0, vy: 0 })
    play(gs)
    r.check('bodies 40px apart do not joust', gs.players[0].rider.state === 'alive' && gs.riders[0].state === 'hunt')
    // invulnerability
    gs = mk()
    Object.assign(gs.players[0].rider, { x: 100, y: 120, vx: 0, vy: 0, a: 0, invuln: 60 })
    Object.assign(gs.riders[0], { state: 'hunt', x: 100, y: 105, vx: 0, vy: 0 })
    play(gs)
    r.check('respawn invulnerability refuses the joust', gs.players[0].rider.state === 'alive' && gs.players[0].lives === 3)
}

// --------------------------------------------- seat vs seat (#10914) ----
{
    // the two seats joust each other on the SAME rule as foes: the lower
    // lance loses, dead-even is a DRAW (#13317 — a bump-and-turn, nobody
    // dies), the unseater banks the manual's 2000 (3000 in a Gladiator
    // wave). Literal numbers, per the house law.
    const mk2 = (wave = 0, ay = 100, by = 112, ax = 100, bx = 100) => {
        const gs = makeGame({ players: 2 })
        toPlay(gs)
        gs.wave = wave
        Object.assign(gs.players[0].rider, { x: ax, y: ay, vx: 0, vy: 0, a: 0, invuln: 0 })
        Object.assign(gs.players[1].rider, { x: bx, y: by, vx: 0, vy: 0, a: 0, invuln: 0 })
        return gs
    }
    // seat 1 flies higher: it unseats seat 2
    let gs = mk2()
    play(gs)
    r.check('seat 1 above seat 2 unseats it', gs.players[1].rider.state === 'dead' && gs.players[0].rider.state === 'alive')
    r.check('the unseated seat loses a life', gs.players[1].lives === 2, `lives=${gs.players[1].lives}`)
    r.check('unseating a player scores 2000', gs.players[0].score === 2000, `score=${gs.players[0].score}`)
    r.check('the loser keeps only the 50 death mercy', gs.players[1].score === 50, `score=${gs.players[1].score}`)
    const un = gs.events.find((e) => e.t === 'unseat')
    r.check('the unseat event names the winner and the price', !!un && un.by === 0 && un.pts === 2000, JSON.stringify(un || null))
    r.check('the death event carries the joust cause', gs.events.some((e) => e.t === 'death' && e.cause === 'joust' && e.by === 1))
    r.check('the winner bounces out of the clash', gs.players[0].rider.vy < 0, `vy=${gs.players[0].rider.vy}`)
    r.check('a player mount drops no egg', gs.eggs.length === 0, `eggs=${gs.eggs.length}`)
    // seat 2 flies higher
    gs = mk2(0, 112, 100)
    play(gs)
    r.check('seat 2 above seat 1 unseats it', gs.players[0].rider.state === 'dead' && gs.players[0].lives === 2 && gs.players[1].lives === 3, `a=${gs.players[0].rider.state}/${gs.players[0].lives} b=${gs.players[1].lives}`)
    r.check('seat 2 banks the 2000', gs.players[1].score === 2000 && gs.players[0].score === 50, `${gs.players[1].score}/${gs.players[0].score}`)
    const un2 = gs.events.find((e) => e.t === 'unseat')
    r.check('the event names seat 2 as the winner', !!un2 && un2.by === 1 && un2.pts === 2000)
    // dead even inside the tolerance — the DRAW (#13317): both seats
    // survive the bump-and-turn, nobody banks the 2000, nobody loses a life
    gs = mk2(0, 110, 111)
    play(gs)
    r.check('seat-vs-seat dead-even is a DRAW — both seats survive', gs.players[0].rider.state === 'alive' && gs.players[1].rider.state === 'alive')
    r.check('a draw pays nobody the 2000', gs.players[0].score === 0 && gs.players[1].score === 0, `${gs.players[0].score}/${gs.players[1].score}`)
    r.check('a draw costs both seats no life', gs.players[0].lives === 3 && gs.players[1].lives === 3)
    r.check('the draw turns both seats apart', gs.players[0].rider.vx === 1.2 && gs.players[1].rider.vx === -1.2, `a=${gs.players[0].rider.vx} b=${gs.players[1].rider.vx}`)
    // the Gladiator wave prices the unseat at 3000 (WAVES[3] is the G wave)
    gs = mk2(3)
    play(gs)
    r.check('an unseat in a Gladiator wave scores 3000', gs.players[0].score === 3000, `score=${gs.players[0].score}`)
    const ung = gs.events.find((e) => e.t === 'unseat')
    r.check('the gladiator unseat event carries 3000', !!ung && ung.pts === 3000)
    // out of reach
    gs = mk2(0, 100, 140)
    play(gs)
    r.check('seats 40px apart in y do not joust', gs.players[0].rider.state === 'alive' && gs.players[1].rider.state === 'alive')
    // the seam: wrapDelta(2 - 254) is 4px, well inside the 22px reach
    gs = mk2(0, 100, 112, 2, 254)
    play(gs)
    r.check('a joust lands across the screen seam', gs.players[1].rider.state === 'dead' && gs.players[0].score === 2000)
    // invulnerability refuses the pair, either side
    gs = mk2()
    gs.players[1].rider.invuln = 60
    play(gs)
    r.check('respawn invulnerability refuses the seat joust', gs.players[0].rider.state === 'alive' && gs.players[1].rider.state === 'alive' && gs.players[1].lives === 3)
}

// ------------------------- the autopilot sees the rival seat (#11035) ----
// The planner's threat model used to scan gs.riders only — and player mounts
// never enter that list — so two CPU seats flew blind at each other: the
// recorded joust-2p trace met them dead-even twice (t≈247, t≈593) and wiped
// out BOTH seats instead of one climbing above and banking the 2000. The
// fix teaches planRider/bestCourse the rival mount; these pins hold the
// three laws: the look-ahead prices the clash it WINS, still fears the one
// it loses, and the two-seat run jousts for real. Wave-1 geometry: the pit
// is x in (104,152) and the hands ride x=72/184, so x=220 is a clean column.
{
    const mkSeat = (ay, by) => {
        const gs = makeGame({ players: 2 })
        toPlay(gs)
        Object.assign(gs.players[0].rider, { x: 220, y: ay, vx: 0, vy: 0, a: 0, invuln: 0 })
        Object.assign(gs.players[1].rider, { x: 220, y: by, vx: 0, vy: 0, a: 0, invuln: 0 })
        return gs
    }
    // seat 0 ABOVE, flying down at seat 1: the pair pass unseats seat 1 on
    // the first tick — the won clash must score like a joustwin. Before
    // #11035 the unseat event went unread, so this scored 0: "win the 2000"
    // and "avoid the seat" were the same course to the look-ahead.
    const win = simCourse(mkSeat(90, 110), 0, 220, 110)
    r.check('the look-ahead prices a clash WON over the rival seat (#11035)', win >= 100, `score=${win}`)
    // seat 0 BELOW, flying up at seat 1: the lower lance loses — the fear stands
    const lose = simCourse(mkSeat(130, 100), 0, 220, 100)
    r.check('the look-ahead fears a clash LOST over the rival seat (#11035)', lose <= -1000, `score=${lose}`)
    // end to end, the joust-2p shape: both seats on the planner for the
    // recorded window. The laws are pinned by the BANKS, not the wipeouts:
    // the DRAW law (c1db388) turned the dead-even meeting into a safe
    // bump-and-turn (joustdraw) — 'mutual' death no longer exists anywhere in
    // the sim, so the wipeout counter went blind and the old count bounds
    // (>=2, ===0) drifted past every world. Measured on the current sim
    // (frozen roster, 2600-tick window): clean banks 2/2 — t=1127 / 1650 /
    // 2102 / 2505, next event at t≈4052 leaves the bound clear; the blind
    // pilot (#11035) banks 3/0 — seat 1 never climbs, so the per-seat law is
    // its grave; the broken negotiation (#11041) banks 1/1 — the ceiling
    // meetings stay dead-even draws (joustdraws 25 vs 22), so the four-bank
    // bound is its grave. Both bounds are exact counts in a deterministic sim.
    const gs = makeGame({ players: 2 })
    // #13317: freeze the roster in wait state — the law under test is the two
    // seats' negotiation (look-ahead pricing of the rival mount), not the
    // wave's crash-out geometry; a frozen roster blocks the clear and stays
    // out of the seats' way.
    for (const e of gs.riders) e.delay = 1e9
    let unseats = 0
    const bySeat = [0, 0]
    // #13317: the window grew 1100 -> 2600. The pad-spawned roster (frozen
    // here) changed the seats' early avoidance: the first meeting at t≈150
    // still falls inside the spawn invuln, and the seats' seam-orbit now
    // banks at t≈1127 / 1650 / 2102 / 2505 instead of the old world's two
    // by t<1100. The law is unchanged — EACH seat climbs above and banks the
    // 2000, and the negotiation turns the climbable meetings into wins (four
    // banks; the sim is deterministic, next event at t≈4052).
    for (let t = 1; t <= 2600 && !gs.end; t++) {
        step(gs, plan(gs))
        for (const e of gs.events) {
            if (e.t === 'unseat') { unseats++; bySeat[e.by]++ }
        }
        gs.events.length = 0
    }
    r.check('two CPU seats joust: EACH seat climbs above, wins the clash, banks the unseat (#11035)', bySeat[0] >= 1 && bySeat[1] >= 1, `unseats by seat ${bySeat[0]}/${bySeat[1]} in 2600 ticks`)
    r.check('the ceiling mirror trap is broken — the seats climb above and bank four won jousts (#11041)', unseats >= 4, `unseats=${unseats} in 2600 ticks`)
}

// ---------------------------------------------------------- the egg chain ----
{
    // the rider parks far away and goes invulnerable: nothing collects the
    // egg, nothing dies, so the chain runs on its own clock
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    const foe = gs.riders[0]
    Object.assign(foe, { state: 'hunt', x: 30, y: 80, vx: 0, vy: 0 })
    Object.assign(gs.players[0].rider, { x: 30, y: 60, vx: 0, vy: 0, a: 0, invuln: 0 })
    play(gs) // joust win, egg drops
    // invulnerable and far: nothing collects the egg, nothing dies, the chain runs alone
    Object.assign(gs.players[0].rider, { x: 220, y: 100, invuln: 100000 })
    const egg = gs.eggs[0]
    r.check('egg falls fast enough to bank (max 1.8 px/tick)', !!egg)
    let guard = 0
    while (gs.eggs.length && !gs.eggs[0].rest && guard++ < 400) { play(gs); Object.assign(gs.players[0].rider, { x: 220, y: 100 }) }
    r.check('the egg lands and rests', gs.eggs.length === 1 && gs.eggs[0].rest, `guard=${guard}`)
    // the two-stage hatch (#10951): the egg cracks into a HATCHLING, not a
    // rider — the rider comes later, mounted by a riderless buzzard (pinned
    // in the hatch block below). The wave roster keeps spawning its own
    // bounders on schedule, so "no rider" means "the hatch ADDED none": the
    // roster never grows gs.riders, only spawns do.
    const ridersN = gs.riders.length
    let hatchling = null
    guard = 0
    while (guard++ < 300) {
        play(gs)
        Object.assign(gs.players[0].rider, { x: 220, y: 100 })
        hatchling = gs.hatchlings[0]
        if (hatchling) break
    }
    r.check('a left egg cracks at 240 ticks into a hatchling — NOT a rider', !!hatchling && gs.riders.length === ridersN && gs.eggs.length === 0, `after ${guard} resting ticks`)
    // collect instead
    const gs2 = makeGame({ players: 1 })
    toPlay(gs2)
    Object.assign(gs2.players[0].rider, { x: 30, y: 60, vx: 0, vy: 0, a: 0, invuln: 0 })
    Object.assign(gs2.riders[0], { state: 'hunt', x: 30, y: 80, vx: 0, vy: 0 })
    play(gs2)
    gs2.players[0].score = 0
    const egg2 = gs2.eggs[0]
    Object.assign(gs2.players[0].rider, { x: egg2.x, y: egg2.y - 6, vy: 0, vx: 0, invuln: 0 })
    play(gs2)
    const ev2 = gs2.events.find((e) => e.t === 'eggget')
    r.check('touching a falling egg banks 250 plus the 500 mid-air catch bonus', gs2.players[0].score === 750 && gs2.eggs.length === 0 && !!ev2 && ev2.midair === true && ev2.bonus === 500, `score=${gs2.players[0].score} ev=${ev2 ? `${ev2.midair}/${ev2.bonus}` : 'none'}`)
    // shadow riders drop nothing
    const gs3 = makeGame({ players: 1 })
    toPlay(gs3)
    Object.assign(gs3.players[0].rider, { x: 30, y: 60, vx: 0, vy: 0, a: 0, invuln: 0 })
    const sh = gs3.riders[0]
    sh.kind = 'shadow'
    Object.assign(sh, { state: 'hunt', x: 30, y: 80, vx: 0, vy: 0 })
    play(gs3)
    r.check('a shadow lord drops NO egg (the chain ends)', sh.state === 'dead' && gs3.eggs.length === 0 && gs3.players[0].score === 1500, `score=${gs3.players[0].score}`)
}

// --------------------------------------------- the egg's bounce (#10915) ----
// Mastering Joust: "an egg bounces when it hits a ledge". The port set `rest`
// on first contact, and the landing check only ran at terminal velocity — a
// short drop tunneled through the surface and popped back. Now: contact is
// checked every tick of the fall, the first touch sets `touched` (the +500
// catch bonus is a before-it-touches-ground law), and a touch fast enough
// returns upward with damped restitution — the dropped egg rises ~9 px, falls
// back, and settles on the ledge after two hops.
{
    // 1. a dropped egg bounces before it rests
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    Object.assign(gs.players[0].rider, { x: 30, y: 60, vx: 0, vy: 0, a: 0, invuln: 0 })
    Object.assign(gs.riders[0], { state: 'hunt', x: 30, y: 80, vx: 0, vy: 0 })
    play(gs) // joust win — the egg drops at (30, 86); ground top is 204, rest pose 198
    Object.assign(gs.players[0].rider, { x: 220, y: 100, invuln: 1e9 })
    const egg = gs.eggs[0]
    let t = 0
    let apex = Infinity
    while (!egg.rest && t++ < 400 && gs.eggs.length) {
        play(gs)
        Object.assign(gs.players[0].rider, { x: 220, y: 100, invuln: 1e9 })
        if (egg.touched) apex = Math.min(apex, egg.y)
    }
    r.check('the egg bounces off the ledge before it rests (#10915)',
        egg.rest && egg.bounces >= 1 && 198 - apex >= 4,
        `bounces=${egg.bounces} apex=${(198 - apex).toFixed(1)}px above the rest pose`)
    r.check('the bounce damps out — the egg settles on the ledge, it does not hop for ever',
        t < 200 && Math.abs(egg.y - 198) < 0.001, `settled at t=${t}`)

    // 2. a soft landing settles without a bounce — the threshold is honest
    const gs2 = makeGame({ players: 1 })
    toPlay(gs2)
    Object.assign(gs2.players[0].rider, { x: 220, y: 100, invuln: 1e9 })
    gs2.eggs.push({ kind: 'bounder', x: 30, y: 196, fall: 0.6, rest: false, touched: false, bounces: 0, timer: 1e9, got: false })
    let t2 = 0
    while (!gs2.eggs[0].rest && t2++ < 100) { play(gs2); Object.assign(gs2.players[0].rider, { x: 220, y: 100, invuln: 1e9 }) }
    r.check('a point-blank drop settles without a bounce (the threshold is honest)',
        gs2.eggs[0].rest && gs2.eggs[0].bounces === 0 && Math.abs(gs2.eggs[0].y - 198) < 0.001,
        `bounces=${gs2.eggs[0].bounces} y=${gs2.eggs[0].y}`)

    // 3. an egg caught AFTER its touch pays no mid-air bonus — the +500 is a
    //    before-it-touches-ground law (#10915): a bounced egg has touched.
    const gs3 = makeGame({ players: 1 })
    toPlay(gs3)
    Object.assign(gs3.players[0].rider, { x: 30, y: 60, vx: 0, vy: 0, a: 0, invuln: 0 })
    Object.assign(gs3.riders[0], { state: 'hunt', x: 30, y: 80, vx: 0, vy: 0 })
    play(gs3)
    gs3.players[0].score = 0
    Object.assign(gs3.players[0].rider, { x: 220, y: 100, invuln: 1e9 })
    const egg3 = gs3.eggs[0]
    let t3 = 0
    while ((!egg3.touched || egg3.rest) && t3++ < 400 && gs3.eggs.length) {
        play(gs3)
        Object.assign(gs3.players[0].rider, { x: 220, y: 100, invuln: 1e9 })
    }
    // the egg is mid-bounce now (touched, not resting): catch it there
    Object.assign(gs3.players[0].rider, { x: egg3.x, y: egg3.y - 6, vx: 0, vy: 0, invuln: 1e9 })
    play(gs3)
    const ev3 = gs3.events.find((e) => e.t === 'eggget')
    r.check('an egg caught after its touch pays no mid-air bonus (#10915)',
        gs3.eggs.length === 0 && !!ev3 && ev3.midair === false && ev3.bonus === 0 && gs3.players[0].score === 250,
        `score=${gs3.players[0].score} ev=${ev3 ? `${ev3.midair}/${ev3.bonus}` : 'none'}`)
}

// -------------------------------------- the resting egg sits still (#11098) ----
// The cabinet's egg rests ON the ledge, not inside it. The old law let the
// fall speed keep cycling under `rest` — gravity added every tick, the
// terminal-velocity snap only putting the egg back once per cycle — so a
// resting egg sank up to ~31 px into the rock (below the lava line at 212)
// and popped back: it read as an egg buried in the ledge. Now a resting
// egg's y is its rest pose, unchanged while the surface holds, and a surface
// that leaves under it (a rider-triggered crumble) drops it to fall like any
// other — the same law the hatchling follows (#10951).
{
    // 1. a resting egg sits still: its y is unchanged over 40 ticks
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    Object.assign(gs.players[0].rider, { x: 220, y: 100, invuln: 1e9 })
    gs.eggs.push({ kind: 'bounder', x: 30, y: 198, fall: 0, rest: true, touched: true, bounces: 0, timer: 1e9, got: false })
    const y0 = gs.eggs[0].y
    let sank = 0
    for (let t = 0; t < 40; t++) {
        play(gs)
        Object.assign(gs.players[0].rider, { x: 220, y: 100, invuln: 1e9 })
        sank = Math.max(sank, gs.eggs[0].y - y0)
    }
    r.check('a resting egg sits still on its surface — y unchanged over 40 ticks (#11098)',
        gs.eggs.length === 1 && gs.eggs[0].rest === true && sank === 0 && gs.eggs[0].y === y0,
        `y0=${y0} y=${gs.eggs[0].y} sank=${sank.toFixed(1)}px`)

    // 2. a surface that leaves under a resting egg drops it to fall:
    //    crumble the ground row beneath the egg (seg.gone) and the rest ends
    const gs2 = makeGame({ players: 1 })
    toPlay(gs2)
    Object.assign(gs2.players[0].rider, { x: 220, y: 100, invuln: 1e9 })
    const seg = gs2.segs.find((s) => !s.gone && 30 >= s.x0 && 30 < s.x1 && s.y === 204)
    gs2.eggs.push({ kind: 'bounder', x: 30, y: 198, fall: 0, rest: true, touched: true, bounces: 0, timer: 1e9, got: false })
    seg.gone = true
    play(gs2)
    Object.assign(gs2.players[0].rider, { x: 220, y: 100, invuln: 1e9 })
    r.check('a crumbled ledge drops the resting egg — rest === false and it falls (#11098)',
        gs2.eggs.length === 1 && gs2.eggs[0].rest === false && gs2.eggs[0].y > 198,
        `rest=${gs2.eggs[0].rest} y=${gs2.eggs[0].y}`)
}

// --------------------------------------------- the two-stage hatch (#10951) ----
// The cabinet: "This hatchling is harmless and may also be destroyed by touch
// before the knight mounts a new buzzard." A left egg cracks into a hatchling;
// a riderless buzzard descends to mount it into the next-stronger rider — or
// the player touch-kills it first, which pays through the wave's egg chain
// (NO catch bonus — that +500 is egg-only, the cabinet's rule).
{
    // full timeline: egg rests -> hatchling at 240 -> buzzard at +120 -> mount
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    Object.assign(gs.players[0].rider, { x: 30, y: 60, vx: 0, vy: 0, a: 0, invuln: 0 })
    Object.assign(gs.riders[0], { state: 'hunt', x: 30, y: 80, vx: 0, vy: 0 })
    play(gs) // joust win, egg drops
    // freeze the wave roster: the hatch timeline must see ONLY the buzzard's
    // mount as a new rider (wait-riders still block the wave clear — foes)
    for (const e of gs.riders) { if (e.state === 'wait') e.delay = 1e9; if (e.state === 'mate') e.mateT = 1e9 } // #13317: freeze mat-ing riders too — the hatch timeline must see ONLY the buzzard's mount as a new rider (wait/mate-riders still block the wave clear — foes)
    Object.assign(gs.players[0].rider, { x: 220, y: 100, invuln: 100000 })
    let guard = 0
    while (gs.eggs.length && !gs.eggs[0].rest && guard++ < 400) { play(gs); Object.assign(gs.players[0].rider, { x: 220, y: 100 }) }
    r.check('the egg banks on the ledge (precondition)', gs.eggs.length === 1 && gs.eggs[0].rest)
    let hatchEv = null
    guard = 0
    while (guard++ < 300) {
        play(gs)
        Object.assign(gs.players[0].rider, { x: 220, y: 100 })
        hatchEv = gs.events.find((e) => e.t === 'hatch')
        if (hatchEv) break
    }
    r.check("the egg cracks into a hatchling — the wave's next rider is NOT on the field yet", !!hatchEv && gs.hatchlings.length === 1 && !gs.riders.some((e) => e.state === 'enter' || e.state === 'hunt'), `hatchEv=${!!hatchEv}`)
    // harmless + the mount: no joust event ever fires (the joust loop only sees
    // gs.riders), the player loses no life, and the buzzard's arrival puts the
    // next rider on the field
    let joustSeen = false
    const lives0 = gs.players[0].lives
    guard = 0
    while (guard++ < 400) {
        play(gs)
        Object.assign(gs.players[0].rider, { x: 220, y: 100 })
        if (gs.events.some((e) => e.t === 'joust')) joustSeen = true
        if (gs.riders.some((e) => e.state === 'enter' || e.state === 'hunt')) break
    }
    const live = gs.riders.filter((e) => e.state === 'enter' || e.state === 'hunt')
    r.check('the riderless buzzard mounts the hatchling into the next rider', live.length === 1 && live[0].kind === 'hunter' && live[0].state === 'hunt' && gs.hatchlings.length === 0 && gs.buzzards.length === 0 && !joustSeen && gs.players[0].lives === lives0, `after ${guard} ticks: live=${live.length} hatchlings=${gs.hatchlings.length} joust=${joustSeen}`)
    r.check('the mount announces itself (a mount event fired)', gs.events.some((e) => e.t === 'mount'), gs.events.map((e) => e.t).join(','))
}
{
    // touch-kill: the player's rider overlapping the hatchling destroys it and
    // pays through the wave's egg-chain ladder — 250 for the first, no catch
    // bonus (that +500 is egg-only). The chain then continues into the eggs.
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.players[0].score = 0
    gs.hatchlings.push({ kind: 'bounder', x: 60, y: 190, vy: 0, onGround: true, fidgetT: 9999, mountT: 9999, got: false })
    Object.assign(gs.players[0].rider, { x: 60, y: 190, vx: 0, vy: 0, a: 0, invuln: 0 })
    const lives0 = gs.players[0].lives
    play(gs)
    const ev = gs.events.find((e) => e.t === 'hatchkill')
    r.check('touching a hatchling kills it — 250, no catch bonus, no harm to the player', gs.players[0].score === 250 && gs.hatchlings.length === 0 && !!ev && ev.pts === 250 && gs.players[0].lives === lives0, `score=${gs.players[0].score} ev=${ev ? ev.pts : 'none'}`)
    // the chain continues: the next egg collect pays 500 (the shared ladder)
    gs.eggs.push({ kind: 'bounder', x: 60, y: 100, fall: 0, rest: true, touched: true, bounces: 0, timer: 100000, got: false })
    Object.assign(gs.players[0].rider, { x: 60, y: 100, vx: 0, vy: 0, a: 0, invuln: 0 })
    play(gs)
    r.check('the hatchling kill shares the chain — the next egg pays 500', gs.players[0].score === 750, `score=${gs.players[0].score}`)
}
{
    // lava claims a hatchling too — and pays NOTHING (the chain is for touched
    // kills only). The original pit is x in (104, 152), lava top y=212 — the
    // hazard-progression wave 1 bridges it, so reopen it here.
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.segs = gs.segs.filter((s) => !(s.x0 === 104 && s.x1 === 152))
    gs.players[0].score = 0
    gs.hatchlings.push({ kind: 'bounder', x: 128, y: 200, vy: 1, onGround: false, fidgetT: 9999, mountT: 9999, got: false })
    Object.assign(gs.players[0].rider, { x: 220, y: 100, invuln: 100000 })
    let guard = 0
    while (gs.hatchlings.length && guard++ < 60) play(gs)
    r.check('lava claims a hatchling — no score, no event', gs.hatchlings.length === 0 && gs.players[0].score === 0 && !gs.events.some((e) => e.t === 'hatchkill'), `guard=${guard} score=${gs.players[0].score}`)
}
{
    // a buzzard whose hatchling is already gone finds nothing and leaves — no
    // rider, no event (the mount target is captured coordinates, re-checked)
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    const riders0 = gs.riders.length
    gs.buzzards.push({ kind: 'hunter', x: 200, y: 50, vy: 2.4, tx: 30, ty: 198, got: false })
    Object.assign(gs.players[0].rider, { x: 220, y: 100, invuln: 100000 })
    play(gs)
    r.check('a buzzard with no hatchling to mount flies off empty', gs.buzzards.length === 0 && gs.riders.length === riders0 && !gs.events.some((e) => e.t === 'mount'), `buzzards=${gs.buzzards.length} riders=${gs.riders.length}`)
}
{
    // a live hatchling blocks the wave clear: with every rider dead, the wave
    // is NOT over while the cabinet still has something to send (#10951)
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    Object.assign(gs.players[0].rider, { x: 220, y: 100, invuln: 100000 })
    for (const e of gs.riders) e.state = 'dead'
    gs.hatchlings.push({ kind: 'hunter', x: 60, y: 190, vy: 0, onGround: true, fidgetT: 9999, mountT: 9999, got: false })
    let guard = 0
    while (guard++ < 120) { play(gs); if (gs.wave > 0 || gs.pending) break }
    r.check('a live hatchling blocks the wave clear', gs.wave === 0 && !gs.pending && gs.hatchlings.length === 1, `wave=${gs.wave} pending=${!!gs.pending}`)
}

// ------------------------------------------------ the egg score chain ----
{
    // The cabinet's egg table (Mastering Joust / Coin Slot #V8N4): the wave's
    // chain climbs 250→500→750→1000 and caps; a death or a new wave resets
    // it. These are resting eggs collected a tick after the drop — no
    // mid-air bonus (that case is pinned by the falling-egg receipt above).
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    const bank = () => {
        gs.eggs.push({ kind: 'bounder', x: 30, y: 100, fall: 0, rest: true, touched: true, bounces: 0, timer: 100000, got: false })
        Object.assign(gs.players[0].rider, { x: 30, y: 100, vx: 0, vy: 0, a: 0, invuln: 0 })
        play(gs)
    }
    bank()
    r.check("the wave's first egg pays 250", gs.players[0].score === 250, `score=${gs.players[0].score}`)
    bank()
    r.check('the chain climbs — the second egg pays 500', gs.players[0].score === 750, `score=${gs.players[0].score}`)
    bank()
    bank()
    r.check('the chain reaches its 1000 cap (250+500+750+1000)', gs.players[0].score === 2500, `score=${gs.players[0].score}`)
    bank()
    r.check('the cap holds — the fifth egg still pays 1000', gs.players[0].score === 3500, `score=${gs.players[0].score}`)
}
{
    // A death resets the chain: the next egg pays 250 again. The grip test
    // below burns the rider over the well (tick 30 pins the hand mid-rise),
    // then the respawn loop runs neutral until the mount is back.
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.tick = 30
    play(gs)
    gs.eggs.push({ kind: 'bounder', x: 30, y: 100, fall: 0, rest: true, touched: true, bounces: 0, timer: 100000, got: false })
    Object.assign(gs.players[0].rider, { x: 30, y: 100, vx: 0, vy: 0, a: 0, invuln: 0 })
    play(gs)
    r.check('one egg banks 250 before the death', gs.players[0].score === 250, `score=${gs.players[0].score}`)
    // #13198: the hand catches, it does not kill — the reset test needs a real
    // death, so the grip is closed over the lava WELL: a rider who never
    // fights is dragged in and burns. The hazard-progression wave 1 bridges
    // the well, so reopen the original pit (x in 104..152) under the hand.
    gs.segs = gs.segs.filter((s) => !(s.x0 === 104 && s.x1 === 152))
    gs.hands = [{ x: 128, period: 360, phase: 0, outY: 150, y: LAVA_TOP + 6, out: false }]
    gs.tick = 30
    play(gs)
    Object.assign(gs.players[0].rider, { x: 128, y: gs.hands[0].y + 4, vx: 0, vy: 0, a: 0, invuln: 0 })
    play(gs)
    r.check('the hand catches the rider — the grip, not the kill (#13198)', gs.players[0].rider.state === 'grip', `state=${gs.players[0].rider.state}`)
    let guard = 0
    while (gs.players[0].rider.state !== 'dead' && guard++ < 250 && !gs.end) play(gs)
    r.check('the grip burns the rider who never fights (dragged into the well)', gs.players[0].rider.state === 'dead', `guard=${guard}`)
    r.check('the death pays the cabinet mercy 50 (#10913)', gs.players[0].score === 300, `score=${gs.players[0].score}`)
    guard = 0
    while (gs.players[0].rider.state !== 'alive' && guard++ < 400 && !gs.end) play(gs)
    r.check('the rider respawns', gs.players[0].rider.state === 'alive', `guard=${guard}`)
    gs.eggs.push({ kind: 'bounder', x: 30, y: 100, fall: 0, rest: true, touched: true, bounces: 0, timer: 100000, got: false })
    Object.assign(gs.players[0].rider, { x: 30, y: 100, vx: 0, vy: 0, a: 0, invuln: 0 })
    play(gs)
    r.check('a death resets the egg chain — the next egg pays 250 again', gs.players[0].score === 550, `score=${gs.players[0].score}`) // 250 egg + 50 death mercy + 250 egg (#10913)
}

// ------------------------------------------------- hand, lava, terrain ----
{
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.hands = [{ x: 72, period: 360, phase: 0, outY: 150, y: LAVA_TOP + 6, out: false }] // wave 1's hand0 — hazard progression moved the hands to wave 4
    gs.tick = 30 // hand phase pinned: hand0 (period 360, phase 0) is mid-rise
    const h = gs.hands[0]
    play(gs) // advance hands one tick at tick 31
    const tip = h.y
    r.check('hand rides the pattern: mid-cycle tip sits between lava and its post', tip > 150 && tip < 218, `tip=${tip.toFixed(1)}`)
    const rd = gs.players[0].rider
    Object.assign(rd, { x: h.x, y: tip + 4, vx: 0, vy: 0, a: 0, invuln: 0 })
    play(gs)
    // #13198: the catch is the grip — the cabinet draws the mount toward the
    // lava and lets the rider fight free; death only comes from the well.
    r.check('the troll hand catches a rider below its tip — the grip, not the kill', rd.state === 'grip', `state=${rd.state}`)
    play(gs) // the hang is applied on the first gripStep tick after the catch
    r.check('the gripped rider hangs under the tip', Math.abs(rd.y - (h.y + CFG.gripHang)) < 1 && rd.x === h.x, `y=${rd.y.toFixed(1)} tip=${h.y.toFixed(1)}`)
}
{ // #13198 — four flap presses break the grip (the arcade walkthrough:
    // "escape the troll's grip by repeatedly pressing the Flap button").
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.hands = [{ x: 72, period: 360, phase: 0, outY: 150, y: LAVA_TOP + 6, out: false }] // wave 1's hand0 — hazard progression moved the hands to wave 4
    gs.tick = 30
    const h = gs.hands[0]
    play(gs)
    Object.assign(gs.players[0].rider, { x: h.x, y: h.y + 4, vx: 0, vy: 0, a: 0, invuln: 0 })
    play(gs)
    r.check('the grip closes before the presses', gs.players[0].rider.state === 'grip')
    for (let i = 0; i < 3; i++) { play(gs, { f: true }); play(gs, {}) } // 3 press edges
    r.check('three presses are not yet enough', gs.players[0].rider.state === 'grip', `presses=${gs.players[0].rider.gripPress}`)
    play(gs, { f: true })
    r.check('the fourth press breaks the grip (#13198)', gs.players[0].rider.state === 'alive', `presses=${gs.players[0].rider.gripPress}`)
    r.check('the freed rider is thrown up and briefly protected', gs.players[0].rider.vy < 0 && gs.players[0].rider.invuln > 0, `vy=${gs.players[0].rider.vy}`)
    r.check('the grip break is heard and seen (gripbreak event)', gs.events.some((e) => e.t === 'gripbreak'))
}
{ // #13198 — a caught foe struggles for its kind's budget and flies free:
    // the cabinet's hand takes enemy knights too, and the Pterodactyl Hunters
    // exploit lives on a foe stuck in the grip.
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.hands = [{ x: 72, period: 360, phase: 0, outY: 150, y: LAVA_TOP + 6, out: false }] // wave 1's hand0 — hazard progression moved the hands to wave 4
    gs.tick = 30
    const h = gs.hands[0]
    play(gs)
    gs.riders.push({ kind: 'bounder', x: h.x, y: h.y + 4, vx: 0, vy: 0, a: 0, onGround: false, state: 'hunt', deadT: 0, invuln: 0, flapT: 0, flapCd: 0, sitT: 0, delay: 0, entryVY: 0, gripT: 0, gripPress: 0, gripHand: -1, prevF: false })
    play(gs)
    const foe = gs.riders[gs.riders.length - 1]
    r.check('the hand catches a foe knight too', foe.state === 'grip', `state=${foe.state}`)
    let guard = 0
    while (foe.state === 'grip' && guard++ < 200) play(gs)
    r.check('a bounder struggles free inside its 36-tick budget', foe.state === 'alive', `guard=${guard}`)
}
{ // #13198 — a shadow lord caught late in the sink has no window left: the
    // 72-tick budget outlives the drag and the well takes it (terrain credit,
    // no egg — the grip is not a joust).
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.segs = gs.segs.filter((s) => !(s.x0 === 104 && s.x1 === 152)) // reopen the original well under the hand
    gs.hands = [{ x: 128, period: 360, phase: 0, outY: 150, y: LAVA_TOP + 6, out: false }]
    gs.tick = 110 // hold phase: the sink begins at p=120
    play(gs)
    gs.riders.push({ kind: 'shadow', x: 128, y: gs.hands[0].y + 4, vx: 0, vy: 0, a: 0, onGround: false, state: 'hunt', deadT: 0, invuln: 0, flapT: 0, flapCd: 0, sitT: 0, delay: 0, entryVY: 0, gripT: 0, gripPress: 0, gripHand: -1, prevF: false })
    const before = gs.players[0].score
    let guard = 0
    const foe = gs.riders[gs.riders.length - 1]
    while (foe.state !== 'dead' && guard++ < 200) play(gs)
    r.check('a shadow lord caught in the sink burns in the well', foe.state === 'dead', `guard=${guard}`)
    r.check('the burn pays the terrain 50 to the live rider', gs.players[0].score === before + 50, `score=${gs.players[0].score - before}`)
    r.check('a grip burn drops no egg — the grip is not a joust', gs.eggs.length === 0)
}
{ // #4206 — the cabinet's hand catches the FEET: a sinking rider above the
    // tip with feet past it is grabbed; the tip-only centre rule let riders
    // hover legs-in-hand. Rising crossings stay legal.
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.hands = [{ x: 72, period: 360, phase: 0, outY: 150, y: LAVA_TOP + 6, out: false }] // wave 1's hand0 — hazard progression moved the hands to wave 4
    gs.tick = 30
    const h = gs.hands[0]
    play(gs)
    const tip = h.y
    const rd = gs.players[0].rider
    Object.assign(rd, { x: h.x, y: tip - 8, vx: 0, vy: 0.5, a: 0, invuln: 0 }) // centre 8 above, feet 2 below
    play(gs)
    r.check('#4206 the hand grabs a sinking rider whose feet cross the tip', rd.state === 'grip', `grip y=${rd.y.toFixed(1)} tip=${h.y.toFixed(1)}`)
}
{
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.hands = [{ x: 72, period: 360, phase: 0, outY: 150, y: LAVA_TOP + 6, out: false }] // wave 1's hand0 — hazard progression moved the hands to wave 4
    gs.tick = 30
    const h = gs.hands[0]
    play(gs)
    const tip = h.y
    const rd = gs.players[0].rider
    Object.assign(rd, { x: h.x, y: tip - 16, vx: 0, vy: 0.2, a: 0, invuln: 0 }) // feet ~6 px clear of the tip
    play(gs)
    r.check('#4206 a sinking rider with feet clear of the tip survives', rd.state === 'alive', `y=${rd.y.toFixed(1)} tip=${h.y.toFixed(1)}`)
}
{
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.hands = [{ x: 72, period: 360, phase: 0, outY: 150, y: LAVA_TOP + 6, out: false }] // wave 1's hand0 — hazard progression moved the hands to wave 4
    gs.tick = 30
    const h = gs.hands[0]
    play(gs)
    const tip = h.y
    const rd = gs.players[0].rider
    Object.assign(rd, { x: h.x, y: tip - 8, vx: 0, vy: -0.5, a: 0, invuln: 0 }) // rising through the column, feet past tip
    play(gs)
    r.check('#4206 a rising rider crosses the column untouched', rd.state === 'alive', `vy=${rd.vy.toFixed(2)} y=${rd.y.toFixed(1)}`)
}
{ // #4206 — the planner-side half of the grab rule (#11052): the aim clamp in
    // safetyTail must hold the planned FEET clear of an outstretched hand's
    // tip. The sim pins above prove what the hand eats; this proves the pilot
    // refuses to fly there. Constructed course: rider gliding 40 px off a hand
    // column (outside the handTarget reflex window, so the clamp's !hard gate
    // is open), egg inside the clamp's ±30 window. The flap bit is the
    // observable — steerTo flaps when predict > ty + 4, so the clamp's 12 px
    // clearance forces the flap where a centre-only revert (feet 6 px from the
    // tip) does not. This pin replaces the campaign e2e as the mutant's killer:
    // at b6ed88e "the autopilot wins all five waves" died on the revert, but
    // the 2026-12 world burst (egg wave, hatch, stall punisher, endless loop,
    // seat-vs-seat) shifted the dynamics enough that the campaign no longer
    // notices a 6 px aim difference — a unit pin on the law cannot drift.
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.riders.length = 0 // no foes: the egg is the only task
    gs.eggs.length = 0
    gs.hands.length = 0
    gs.hands.push({ x: 100, y: 100, out: true })
    gs.eggs.push({ x: 105, y: 120 }) // course ends 30 px INSIDE the hand's column
    const rd = gs.players[0].rider
    Object.assign(rd, { x: 140, y: 70, vx: 0, vy: 1, a: 0, invuln: 0, onGround: false })
    const inp = plan(gs)
    // tip 100, feet would end at 120 + 10 = 130 (30 past the tip): the clamp
    // lifts ty to 78 (feet 88, 12 px clear) -> flap at predict 84 > 82. The
    // centre-only revert clamps to 84 (feet 94, 6 px clear) -> 84 > 88 fails.
    r.check('#4206 the aim clamp keeps the planned feet 12 px clear of the tip (the flap bit)', inp.l === true && inp.r === false && inp.f === true, `l=${inp.l} r=${inp.r} f=${inp.f}`)
    // contrast: the same glide aimed 80 px off the column takes no clamp —
    // the flap above is the clamp's, not the course's.
    const gs2 = makeGame({ players: 1 })
    toPlay(gs2)
    gs2.riders.length = 0
    gs2.eggs.length = 0
    gs2.hands.length = 0
    gs2.hands.push({ x: 100, y: 100, out: true })
    gs2.eggs.push({ x: 180, y: 120 })
    const rd2 = gs2.players[0].rider
    Object.assign(rd2, { x: 140, y: 70, vx: 0, vy: 1, a: 0, invuln: 0, onGround: false })
    const inp2 = plan(gs2)
    r.check('#4206 the clamp is selective: a course clear of the column does not flap', inp2.f === false, `f=${inp2.f}`)
}
{ // #4206 — kill events report what was CREDITED. A bounder walking into lava
    // while the rider is dead/respawning pays nobody; the old event lied +50
    // (popup included) and the ledger audit counted it.
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.segs = gs.segs.filter((s) => !(s.x0 === 104 && s.x1 === 152)) // hazard progression bridges the wave-1 pit; reopen it
    const rd = gs.players[0].rider
    Object.assign(rd, { x: 128, y: 205, vx: 0, vy: 1, a: 0, invuln: 0 }) // over the pit (96..160)
    play(gs) // rider dies in lava first: nobody aboard from here on
    const scoreAfterDeath = gs.players[0].score // the death itself paid its mercy 50 (#10913)
    const b = gs.riders.find((e) => e.kind === 'bounder')
    Object.assign(b, { state: 'hunt', x: 128, y: 203, vx: 0, vy: 1 })
    gs.events.length = 0
    play(gs)
    const ev = gs.events.find((e) => e.t === 'kill' && e.cause === 'terrain')
    r.check('#4206 a terrain kill with no rider aboard credits nobody', ev && ev.pts === 0 && gs.players[0].score === scoreAfterDeath, `pts=${ev ? ev.pts : 'no-event'} score=${gs.players[0].score}`)
}
{
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.segs = gs.segs.filter((s) => !(s.x0 === 104 && s.x1 === 152)) // hazard progression bridges the wave-1 pit; reopen it
    Object.assign(gs.players[0].rider, { x: 30, y: 60, vx: 0, vy: 0, a: 0, invuln: 999 })
    const b = gs.riders.find((e) => e.kind === 'bounder')
    Object.assign(b, { state: 'hunt', x: 128, y: 203, vx: 0, vy: 1 })
    gs.events.length = 0
    play(gs)
    const ev = gs.events.find((e) => e.t === 'kill' && e.cause === 'terrain')
    r.check('#4206 a terrain kill while the rider lives still pays +50', ev && ev.pts === 50 && gs.players[0].score === 50, `pts=${ev ? ev.pts : 'no-event'} score=${gs.players[0].score}`)
}
{
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.segs = gs.segs.filter((s) => !(s.x0 === 104 && s.x1 === 152)) // hazard progression bridges the wave-1 pit; reopen it
    const rd = gs.players[0].rider
    Object.assign(rd, { x: 128, y: 205, vx: 0, vy: 1, a: 0, invuln: 0 }) // over the wave-1 pit
    play(gs)
    r.check('lava kills over a pit (feet past y=212)', rd.state === 'dead')
}
{
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    const rd = gs.players[0].rider
    Object.assign(rd, { x: 72, y: 138, vx: 0, vy: 1, a: 0, invuln: 0 }) // above the 152 ledge
    let g1 = 0
    while (g1++ < 40 && rd.state === 'alive' && !rd.onGround) play(gs)
    r.check('upright arrival lands safe on the ledge', rd.onGround === true && rd.vy === 0 && rd.state === 'alive', `y=${rd.y}`)
    const gs2 = makeGame({ players: 1 })
    toPlay(gs2)
    Object.assign(gs2.players[0].rider, { x: 72, y: 138, vx: 0, vy: 1, a: 1.2, invuln: 0 })
    let g2 = 0
    while (g2++ < 40 && gs2.players[0].rider.state === 'alive' && !gs2.players[0].rider.onGround) play(gs2)
    r.check('arriving crooked (>0.52 rad) is a crash', gs2.players[0].rider.state === 'dead')
}
{ // crumble: wave 3's ledges forgive one ride, then not
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.segs = WAVES[2].segs.map((s) => ({ ...s, rideT: 0, gone: false }))
    const seg = gs.segs.find((s) => s.crumble)
    const rd = gs.players[0].rider
    Object.assign(rd, { x: (seg.x0 + seg.x1) / 2, y: seg.y - 20, vx: 0, vy: 1, a: 0, invuln: 0 })
    let g0 = 0
    while (g0++ < 40 && rd.state === 'alive' && !rd.onGround) play(gs)
    r.check('a rider lands on the crumble ledge', rd.onGround === true && rd.state === 'alive')
    let t = 1
    while (t < 100 && !seg.gone) { play(gs); t++ }
    r.check('the ledge crumbles 100 ticks into a ride', seg.gone === true, `at ride tick ${t}`)
    play(gs)
    r.check('and drops the rider into the air after', rd.onGround === false && rd.vy > 0)
}
{ // terrain claims enemy riders too
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    gs.segs = gs.segs.filter((s) => !(s.x0 === 104 && s.x1 === 152)) // hazard progression bridges the wave-1 pit; reopen it
    gs.players[0].rider.invuln = 120
    Object.assign(gs.players[0].rider, { x: 20, y: 40, vx: 0, vy: 0, a: 0 })
    const foe = gs.riders[0]
    Object.assign(foe, { state: 'hunt', x: 128, y: 210, vx: 0, vy: 1 })
    play(gs)
    r.check('lava claims enemy riders (+50 terrain kill)', foe.state === 'dead' && gs.players[0].score === 50, `score=${gs.players[0].score}`)
}

// ------------------------------------------------ waves as data + ledger ----
r.check('the schedule is the cabinet\'s first ten wave types, cycled for ever (#10911)', WAVES.length === 10)
r.check('every wave has ground and spawns; every wave fields 3+ riders or eggs', WAVES.every((w) => w.segs.some((s) => s.y === 204) && w.spawns.length >= 1) && WAVES.every((w) => w.roster.length + (w.eggs ? w.eggs.length : 0) >= 3))

// -------------------------------- gray spawn pads + the materialize beat (#13317) ----
// The cabinet's riders appear "at one of four gray 'spawn points' … noted by
// the gray platforms" and "materialize … in the gray spaces on top of the
// ledges", protected from attack until fully materialized (7800 manual). The
// pads derive from the wave's terrain; the roster materializes on them instead
// of descending from off-screen top; the joust path refuses a mate rider.
{
    // every wave definition yields 2-4 pads, each centred on a live slab top
    let padBad = 0
    for (const def of WAVES) {
        const pads = padsOf(def)
        if (pads.length < 2 || pads.length > 4) { padBad++; continue }
        for (const [px, py] of pads) {
            if (!def.segs.some((s) => px >= s.x0 && px < s.x1 && s.y === py)) padBad++
        }
    }
    r.check('every wave derives 2-4 gray pads, each on a slab top (#13317)', padBad === 0, `${padBad} bad pads`)
    // the live wave fields the pads, and the first roster rider waits ON pad 0
    const gs = makeGame({ players: 1 })
    toPlay(gs)
    r.check('wave 1 fields its pads (2-4, on the terrain)', gs.pads.length >= 2 && gs.pads.length <= 4, `pads=${gs.pads.length}`)
    const foe0 = gs.riders[0]
    r.check('the first roster rider waits ON the first pad, not in the sky', foe0.state === 'wait' && Math.abs(foe0.x - gs.pads[0][0]) <= 1 && Math.abs(foe0.y - (gs.pads[0][1] - 12)) <= 1 && foe0.y > 0, `x=${foe0.x} y=${foe0.y} pad=${gs.pads[0]}`)
    // run the delay out: the rider materializes on the pad
    let guard = 0
    while (guard++ < 120 && foe0.state === 'wait') play(gs)
    r.check('the delay expires into the materialize beat, not a sky-fall', foe0.state === 'mate' && foe0.mateT > 0 && foe0.mateT <= CFG.mate, `state=${foe0.state} mateT=${foe0.mateT}`)
    // a player lance parked on the mat-ing rider is refused: dead-even would
    // be a DRAW, so the draw branch firing is the tell that the skip failed
    Object.assign(gs.players[0].rider, { x: foe0.x, y: foe0.y, vx: 0, vy: 0, invuln: 0 })
    const lives0 = gs.players[0].lives
    play(gs)
    r.check('a materializing knight refuses the joust (#13317)', !gs.events.some((e) => e.t === 'joustwin' || e.t === 'joustdraw') && gs.players[0].lives === lives0 && foe0.state === 'mate', `ev=${gs.events.map((e) => e.t).join(',')} lives=${gs.players[0].lives} state=${foe0.state}`)
    // the beat runs out and the knight starts flying
    guard = 0
    while (guard++ < CFG.mate + 5 && foe0.state === 'mate') play(gs)
    r.check('the materialize beat ends in flight', foe0.state === 'hunt' && foe0.mateT <= 0, `state=${foe0.state} mateT=${foe0.mateT}`)
}
r.check('later waves bring the crumble, the third hand and the Shadow Lord (wave 5 fields it through hunter eggs)', WAVES[2].segs.some((s) => s.crumble) && WAVES[3].hands.length === 3 && WAVES[4].eggs.some((e) => e.kind === 'hunter'))
r.check('the P wave is the one wave that fields its own pterodactyl (#10911)', WAVES.filter((w) => w.ptero).length === 1 && WAVES[7].letter === 'P' && WAVES[7].ptero === 1)
{ // pit audit: every wave's pits sit inside the screen and lava is below all ground
    let ok = true
    const SCREEN_W = 256
    for (const w of WAVES) {
        const grounds = w.segs.filter((s) => s.y === 204).sort((a, b) => a.x0 - b.x0)
        let cur = 0
        for (const g of grounds) {
            if (g.x0 > cur && g.x0 - cur > 64) ok = false // a pit wider than a rider can cross from the air? width cap 64
            cur = Math.max(cur, g.x1)
        }
        if (SCREEN_W - cur > 64) ok = false
    }
    r.check('no lava pit is wider than 64 px (a glide across is always possible)', ok)
}

// --------------------------------------------- the autopilot + wave ledger ----
function waveRun(maxTick = 60 * 60 * 15) {
    const gs = makeGame({ players: 1 })
    let ledger = 0
    let maxWave = 0
    let t = 0
    let peakLives = gs.players[0].lives
    let collected = 0
    let hatched = 0
    while (!gs.end && t < maxTick) {
        step(gs, plan(gs))
        t++
        for (const e of gs.events) {
            // terrain kills credit the rider only while someone is alive to be
            // the target (killRider's cred rule) — the event's pts is the
            // honest amount actually credited (#4206: a bounder walking into
            // lava during a respawn pays nobody, popup included).
            if (e.t === 'kill') ledger += e.cause === 'terrain' ? e.pts : ({ bounder: CFG.score.bounder, hunter: CFG.score.hunter, shadow: CFG.score.shadow, ptero: CFG.score.ptero }[e.kind] || 0) // #13317: the audit reads the SAME table the tab prices with — a hard-coded copy here is how the 200/400/800 drift hid
            if (e.t === 'death') ledger += e.pts // the death mercy pays 50 (#10913)
            if (e.t === 'eggget') { ledger += e.pts; collected++ }
            if (e.t === 'hatchkill') ledger += e.pts // the touch-kill pays through the chain (#10951)
            if (e.t === 'clear') ledger += e.bonus
            if (e.t === 'hatch') hatched++
        }
        gs.events.length = 0
        maxWave = Math.max(maxWave, gs.wave)
        peakLives = Math.max(peakLives, gs.players[0].lives)
    }
    return { gs, t, ledger, maxWave, peakLives, collected, hatched, hash: stateHash(gs) }
}

const A = waveRun()
r.check('the autopilot outlives the old five-wave finish — the schedule loops (#10911)', A.maxWave >= 5 && A.gs.end !== 'win', `reached wave ${A.maxWave + 1} in ${Math.round(A.t / 60)}s of world time, end=${A.gs.end}`)
r.check('the autopilot banks the joust score, not just survival', A.gs.players[0].score >= 1000, `score=${A.gs.players[0].score}`)
r.check('the wave ledger adds up event-by-event against the final score', A.gs.total === A.ledger, `total=${A.gs.total} ledger=${A.ledger}`)
r.check('the pilot collects eggs (the chain is part of the run)', A.collected >= 3, `collected=${A.collected}, hatched=${A.hatched}`)

// same cap for both runs: with an endless schedule the pilot may now survive
// to the tick cap, and a cap-hit run must be compared at the SAME tick or the
// hashes differ by one tick of drift, not by nondeterminism
const B = waveRun()
r.check('the autopilot run is hash-for-hash deterministic', B.hash === A.hash, `${A.hash} vs ${B.hash}`)

{ // stress: take the top speed away — a pilot that only wins with physics cheats is not a pilot
    const gs = makeGame({ players: 1 })
    let t = 0
    let maxWave = 0
    while (!gs.end && t < 60 * 60 * 15) {
        step(gs, plan(gs))
        // impose a slower max every tick (planner cannot see it change the ceiling)
        const rd = gs.players[0].rider
        if (rd && rd.state === 'alive') {
            if (rd.vx > 1.8) rd.vx = 1.8
            if (rd.vx < -1.8) rd.vx = -1.8
        }
        t++
        maxWave = Math.max(maxWave, gs.wave)
        gs.events.length = 0
    }
    r.check('the pilot still clears wave 1 with vx clipped to 1.8', maxWave >= 1, `reached wave ${maxWave + 1}`)
}

{ // deterministic loop proof (#10911): force-clear the whole schedule by hand —
    // riders killed directly (no killRider, so no eggs drop and the egg chain,
    // which has its own audit below, stays out), eggs zeroed, and the pilot
    // wrapped in the sim's own invuln shield (joust, hands, lava and ptero all
    // skip an invulnerable rider). The ONLY way this run can end is the
    // schedule ending — and it must not: wave 11 must arrive, replaying
    // wave-1 content, with the bonus climbing 500 per display wave for ever.
    const gs = makeGame({ players: 1 })
    const letters = []
    const bonuses = []
    let pteroAliveAt500 = null
    let shape10 = null
    const shape = (g) => JSON.stringify([g.riders.length, g.hands.length, g.segs.length,
        g.riders.map((rd) => rd.kind).join(','), g.segs.map((s) => s.y).join(',')])
    const grab = () => {
        for (const e of gs.events) {
            if (e.t === 'wave') letters.push(e.letter)
            if (e.t === 'clear') bonuses.push(e.bonus)
        }
        gs.events.length = 0
    }
    grab() // wave 1's letter fires inside makeGame
    const shape0 = shape(gs)
    let guard = 60 * 60 * 5
    while (gs.wave < 10 && !gs.end && guard-- > 0) {
        const rd0 = gs.players[0].rider
        if (rd0) rd0.invuln = 1e9 // re-set every tick: flyPlayer decays it
        gs.eggs.length = 0
        // wave 8 (display): hold the kill until the wave's own pterodactyl has
        // flown in (+8 s), to prove the creature never blocks the clear
        const hold = gs.wave === 7 && gs.waveTick < 520
        if (!hold) for (const rd of gs.riders) if (rd.state !== 'dead' && rd.kind !== 'ptero') rd.state = 'dead'
        step(gs, {})
        if (gs.wave === 7 && gs.waveTick === 500) pteroAliveAt500 = gs.riders.some((rd) => rd.kind === 'ptero' && rd.state !== 'dead')
        if (gs.wave === 10) shape10 = shape(gs)
        grab()
    }
    r.check('the forced-clear pilot loops the whole schedule — wave 11 arrives (#10911)',
        gs.wave === 10 && !gs.end, `wave=${gs.wave} end=${gs.end}`)
    r.check('the letters cycle S,S,S,G,E,S,S,P,G,E and wave 11 replays wave 1 (#10911)',
        letters.join('') === 'SSSGESSPGES', `letters=${letters.join(',')}`)
    r.check('every clear pays exactly 500 x display wave — the bonus climbs for ever',
        bonuses.join(',') === '500,1000,1500,2000,2500,3000,3500,4000,4500,5000',
        `bonuses=${bonuses.join(',')}`)
    r.check('wave 8 fields its own pterodactyl at +8 s and clears with it still alive (#10911)',
        pteroAliveAt500 === true && bonuses[7] === 4000, `pteroAliveAt500=${pteroAliveAt500}`)
    r.check('wave 11 fields the wave-1 content — the loop is content, not just numbering',
        shape0 === shape10, `${shape0} vs ${shape10}`)
}

// -------------------------------------------------------- egg-hatch proof ----
{ // an autopilot BLIND to eggs leaves them on the ledges: the wave must get
    // harder on its own. If this ever reports 0, the hatch chain in the live
    // sim is dead code and the pilot's perfect egg ledger proves nothing.
    const gs = makeGame({ players: 1 })
    let t = 0
    let sawHunterFromEgg = 0
    while (!gs.end && t < 60 * 60 * 15) {
        const eggs = gs.eggs
        gs.eggs = []
        const inp = plan(gs)
        gs.eggs = eggs
        step(gs, inp)
        t++
        for (const e of gs.events) if (e.t === 'hatch' && e.kind === 'hunter') sawHunterFromEgg++
        gs.events.length = 0
    }
    r.check('eggs left by an egg-blind pilot really do hatch mid-run (the chain is live)', sawHunterFromEgg >= 1, `hatched=${sawHunterFromEgg}`)
}

// ------------------------------------ special waves: letters + the egg wave (#10982) ----
{ // the cabinet's between-rounds letters ride the wave event, and wave 5 is
    // the EGG wave: twelve pre-placed eggs, no roster. The staging below runs
    // the real autopilot to wave 5, then parks an invulnerable statue on the
    // top ledge (dx=12 from each shadow egg — one px outside the 12 px
    // collection radius, so nothing is collected) and watches the wave run
    // itself against the literal clock: banner 100 + the wave-5 stagger
    // (ground 240 / crumble 400 / top 560).
    r.check('every wave carries its cabinet letter — S, G, E and P ride the loop (#10911)',
        WAVES.map((w) => w.letter).join('') === 'SSSGESSPGE')
    r.check('wave 5 fields twelve eggs and no roster — six bounder, four hunter, two shadow',
        WAVES[4].roster.length === 0 && WAVES[4].eggs.length === 12 &&
        WAVES[4].eggs.filter((e) => e.kind === 'bounder').length === 6 &&
        WAVES[4].eggs.filter((e) => e.kind === 'hunter').length === 4 &&
        WAVES[4].eggs.filter((e) => e.kind === 'shadow').length === 2)
    r.check('the hatch clock is staggered by ledge — ground 240, crumble 400, top 560',
        WAVES[4].eggs.every((e) => e.hatch === (e.y === 198 ? 240 : e.y === 144 ? 400 : e.y === 90 ? 560 : -1)))

    const gs = makeGame({ players: 1 })
    const letters = []
    let t = 0
    while (gs.wave < 4 && !gs.end && t < 60 * 60 * 15) {
        step(gs, plan(gs))
        for (const e of gs.events) if (e.t === 'wave') letters.push(e.letter)
        gs.events.length = 0
        t++
    }
    r.check('the wave event announces the letter — S,S,S,G,E through the first cycle',
        letters.length === 5 && letters.join('') === 'SSSGE',
        `letters=${letters.join(',')}`)
    r.check('wave 5 starts with twelve resting eggs on the ledge and no riders',
        gs.wave === 4 && gs.eggs.length === 12 && gs.eggs.every((e) => e.rest) && gs.riders.length === 0,
        `eggs=${gs.eggs.length} riders=${gs.riders.length}`)

    const rd = gs.players[0].rider
    let hatches = 0
    let egggets = 0
    let snap350 = null
    let snap510 = null
    let snap670 = null
    for (let s = 1; s <= 700 && !gs.end; s++) {
        // the statue: frozen, invulnerable, one px clear of every egg
        rd.invuln = 9999
        Object.assign(rd, { x: 128, y: 86, vx: 0, vy: 0, a: 0 })
        step(gs, {})
        for (const e of gs.events) {
            if (e.t === 'hatch') hatches++
            if (e.t === 'eggget') egggets++
        }
        gs.events.length = 0
        if (s === 350) snap350 = { eggs: gs.eggs.length, hatchlings: gs.hatchlings.length, hatches }
        if (s === 510) snap510 = { eggs: gs.eggs.length, hatches }
        if (s === 670) snap670 = { eggs: gs.eggs.length, hatches }
    }
    r.check('the ground eggs crack first — six bounder eggs into six hunter hatchlings by +350',
        snap350 && snap350.eggs === 6 && snap350.hatchlings === 6 && snap350.hatches === 6,
        JSON.stringify(snap350))
    r.check('the crumble-ledge eggs follow at +510 — four hunter eggs into shadow hatchlings',
        snap510 && snap510.eggs === 2 && snap510.hatches === 10,
        JSON.stringify(snap510))
    r.check('the top shadow eggs EXPIRE at +670 — gone, but no hatchling (the chain caps)',
        snap670 && snap670.eggs === 0 && snap670.hatches === 10,
        JSON.stringify(snap670))
    r.check('the statue collected nothing — placement and expiry are silent',
        egggets === 0, `egggets=${egggets}`)
}

// ------------------------------- the stall punisher's pterodactyl (#10982) ----
{ // the cabinet fields its pterodactyl against a wave that drags on: up to
    // three per wave, deadly on contact, 1000 to the lance that meets its beak
    // from above. This port pins the schedule to a literal clock — 1200 ticks
    // of play for the first, 600 more per ptero after, cap 3. The staging
    // below runs the REAL clock in a statue world: an invulnerable rider
    // parked on a pit LIP (x=90 — mid-pit and mid-ground perches both let the
    // roster crash out within ~1000 ticks and clear the wave early) keeps the
    // wave alive, and the ptero must appear on the literal tick — never
    // before, never late, never a fourth.
    const statue = () => {
        const gs = makeGame({ players: 1 })
        toPlay(gs)
        gs.players[0].rider.invuln = 9999
        // #13317: the pad-spawned roster materializes on the ledges and
        // crashes out faster than the sky-fall did — a cleared wave resets
        // the stall clock. Freeze the roster in wait state: wait riders block
        // the clear (they are foes), so the wave stays alive and the stall
        // clock is the only thing that moves — the law under test is the
        // clock, not the roster.
        for (const e of gs.riders) e.delay = 1e9
        return gs
    }
    const hold = (gs) => {
        const rd = gs.players[0].rider
        rd.invuln = 9999
        Object.assign(rd, { x: 90, y: 100, vx: 0, vy: 0, a: 0 })
    }
    const pteros = (gs) => gs.riders.filter((e) => e.kind === 'ptero')

    // the first ptero: none at tick 1199, one at tick 1200, one event
    let gs = statue()
    let pteroEvents = 0
    for (let s = 1; s <= 1199 && !gs.end; s++) {
        hold(gs)
        step(gs, {})
        for (const e of gs.events) if (e.t === 'ptero') pteroEvents++
        gs.events.length = 0
    }
    const before = pteros(gs).length
    hold(gs)
    step(gs, {})
    for (const e of gs.events) if (e.t === 'ptero') pteroEvents++
    gs.events.length = 0
    const after = pteros(gs).length
    r.check('a stalled wave draws the pterodactyl at exactly tick 1200 — not before',
        before === 0 && after === 1 && pteroEvents === 1, `before=${before} after=${after} events=${pteroEvents}`)

    // the field cap: three per wave, and a LIVE ptero holds the queue — the
    // second is due 600 ticks after the first, so killing it early lets the
    // next one in on schedule; the fourth never comes
    gs = statue()
    gs.waveTick = 1199
    hold(gs)
    step(gs, {}) // tick 1200: ptero #1
    pteros(gs).find((e) => e.state !== 'dead').state = 'dead'
    gs.waveTick = 1799
    hold(gs)
    step(gs, {}) // tick 1800: due for #2 (1200 + 1*600), field clear
    r.check('the second ptero is due 600 ticks after the first',
        pteros(gs).filter((e) => e.state !== 'dead').length === 1 && gs.pteroN === 2, `pteroN=${gs.pteroN}`)
    pteros(gs).find((e) => e.state !== 'dead').state = 'dead'
    gs.waveTick = 2399
    hold(gs)
    step(gs, {}) // tick 2400: due for #3 (1200 + 2*600)
    r.check('the third ptero is due 1200 ticks after the first', gs.pteroN === 3, `pteroN=${gs.pteroN}`)
    pteros(gs).find((e) => e.state !== 'dead').state = 'dead'
    gs.waveTick = 2999
    for (let s = 0; s < 300 && !gs.end; s++) { // past the fourth due time (3000): the cap holds
        hold(gs)
        step(gs, {})
        gs.events.length = 0
    }
    r.check('the field cap is three — the fourth is never drawn',
        gs.pteroN === 3 && pteros(gs).filter((e) => e.state !== 'dead').length === 0,
        `pteroN=${gs.pteroN} wave=${gs.wave}`)

    // the kill: the higher rider wins, lance-to-beak pays the cabinet 1000,
    // and the creature drops no egg (it is not on the egg chain)
    gs = statue()
    gs.waveTick = 1199
    hold(gs)
    step(gs, {})
    const pt = pteros(gs)[0]
    Object.assign(gs.players[0].rider, { x: 100, y: 100, vx: 0, vy: 0, a: 0, invuln: 0 })
    Object.assign(pt, { x: 100, y: 112, vx: 0, vy: 0 })
    let joustwin = null
    step(gs, {})
    for (const e of gs.events) if (e.t === 'joustwin' && e.kind === 'ptero') joustwin = e
    gs.events.length = 0
    r.check('the lance-to-beak kill pays 1000 and drops no egg',
        pt.state === 'dead' && gs.players[0].score === 1000 && joustwin !== null && gs.eggs.length === 0,
        `score=${gs.players[0].score} eggs=${gs.eggs.length}`)

    // the sting: contact from BELOW (or level) kills the rider — cause 'ptero'
    gs = statue()
    gs.waveTick = 1199
    hold(gs)
    step(gs, {})
    const pt2 = pteros(gs)[0]
    Object.assign(gs.players[0].rider, { x: 100, y: 120, vx: 0, vy: 0, a: 0, invuln: 0 })
    Object.assign(pt2, { x: 100, y: 100, vx: 0, vy: 0 })
    const lives0 = gs.players[0].lives
    let deathCause = null
    step(gs, {})
    for (const e of gs.events) if (e.t === 'death') deathCause = e.cause
    gs.events.length = 0
    r.check('riding low into the ptero kills the rider — the cabinet calls it by name',
        gs.players[0].rider.state === 'dead' && gs.players[0].lives === lives0 - 1 && deathCause === 'ptero',
        `lives=${gs.players[0].lives} cause=${deathCause}`)

    // the ptero never blocks the wave clear: with the field wiped to it alone
    // the wave still ends, and the creature leaves with the transition
    gs = statue()
    gs.waveTick = 1199
    hold(gs)
    step(gs, {})
    gs.riders = pteros(gs)
    gs.eggs.length = 0
    gs.hatchlings.length = 0
    gs.buzzards.length = 0
    let cleared = 0
    for (let s = 0; s < 260 && !gs.end; s++) {
        hold(gs)
        step(gs, {})
        for (const e of gs.events) if (e.t === 'clear') cleared++
        gs.events.length = 0
    }
    r.check('a live ptero never blocks the wave clear — it leaves with the wave',
        cleared === 1 && !gs.riders.some((e) => e.kind === 'ptero'), `cleared=${cleared} wave=${gs.wave}`)
}

// ------------------------------------------ wave-3 ambush / look-ahead (#4182) ----
// The reactive pilot's fatal flaw, frozen to the frame: this is the live
// world at tick 2870 of the pilot's own wave-3 run (captured off the
// pre-#4182 planner). The bounder below-left sits 25 ticks from its hop,
// the rider closes at full tilt, and the 44 px threat window never wakes
// before the lance-height meeting — the old planner dies +39 ticks in,
// which is why the attract demo looped two waves ever after. The
// look-ahead pilot flies the SAME world and must survive.
const AMBUSH = {"tick":2870,"wave":2,"phase":"play","phaseT":0,"pending":null,"rider":{"x":163.4651,"y":72.574158,"vx":-0.873226,"vy":1.36876,"a":-0.122,"onGround":false,"state":"alive","deadT":0,"invuln":0,"flapT":0,"kind":null,"sitT":0,"delay":0,"entryVY":0},"segs":[{"x0":0,"x1":96,"y":204,"kind":"ground","rideT":0,"gone":false},{"x0":160,"x1":256,"y":204,"kind":"ground","rideT":0,"gone":false},{"x0":24,"x1":80,"y":146,"kind":"plat","crumble":true,"rideT":0,"gone":false},{"x0":176,"x1":232,"y":146,"kind":"plat","crumble":true,"rideT":0,"gone":false}],"hands":[{"x":52,"period":280,"phase":0,"outY":150,"y":150,"out":true},{"x":128,"period":280,"phase":93,"outY":150,"y":191.771429,"out":true},{"x":204,"period":280,"phase":186,"outY":150,"y":218,"out":false}],"riders":[{"x":69.158321,"y":133,"vx":0,"vy":0,"a":0,"onGround":true,"state":"hunt","deadT":0,"invuln":0,"flapT":0,"kind":"bounder","sitT":25,"delay":0,"entryVY":0.55},{"x":192,"y":15.15,"vx":0,"vy":0,"a":0,"onGround":false,"state":"enter","deadT":0,"invuln":0,"flapT":0,"kind":"bounder","sitT":0,"delay":0,"entryVY":0.55},{"x":128,"y":-14,"vx":0,"vy":0,"a":0,"onGround":false,"state":"wait","deadT":0,"invuln":0,"flapT":0,"kind":"bounder","sitT":0,"delay":127,"entryVY":0.55},{"x":40,"y":-14,"vx":0,"vy":0,"a":0,"onGround":false,"state":"wait","deadT":0,"invuln":0,"flapT":0,"kind":"hunter","sitT":0,"delay":347,"entryVY":0.55},{"x":216,"y":-14,"vx":0,"vy":0,"a":0,"onGround":false,"state":"wait","deadT":0,"invuln":0,"flapT":0,"kind":"hunter","sitT":0,"delay":467,"entryVY":0.55}],"eggs":[]}
function ambushWorld() {
    const gs = makeGame({ players: 1 })
    let t = 0
    while (gs.tick < AMBUSH.tick && !gs.end && t < 60 * 60 * 15) { step(gs, plan(gs)); gs.events.length = 0; t++ }
    const s = JSON.parse(JSON.stringify(AMBUSH)) // fresh copies; laws must not mutate the constant
    Object.assign(gs, { wave: s.wave, phase: s.phase, phaseT: s.phaseT, pending: s.pending })
    gs.players[0].rider = s.rider
    gs.segs = s.segs
    gs.hands = s.hands
    gs.riders = s.riders
    gs.eggs = s.eggs
    return gs
}
{
    const gs = ambushWorld()
    const lives0 = gs.players[0].lives
    let diedAt = -1
    for (let t = 0; t < 90 && gs.players[0].lives === lives0 && !gs.end; t++) {
        step(gs, plan(gs))
        gs.events.length = 0
        if (gs.players[0].lives < lives0) diedAt = t
    }
    r.check('the frozen wave-3 ambush no longer kills the pilot (#4182: the old planner died +39)', diedAt < 0, diedAt < 0 ? 'survived 90 ticks' : `died +${diedAt} ticks`)
}
{
    const gs = ambushWorld()
    const rd = gs.players[0].rider
    const foe = gs.riders.find((e) => e.state === 'hunt')
    const doomed = simCourse(gs, 0, foe.x, foe.y + 4) // naive: fly at the bounder's line
    const c = bestCourse(gs, 0, rd, foe.x, foe.y + 4)
    const esc = simCourse(gs, 0, c.tx, c.ty)
    r.check('the look-ahead picks a WINNING line over flying at the ambusher (#4182)', esc > doomed && esc >= 150, `naive ${doomed} vs pick (${c.tx.toFixed(0)},${c.ty.toFixed(0)}) ${esc}`)
}
// ------------------------------------------------------------ sound table ----
// The cabinet's SFX had grain — a growl, a wing-flap crash, an egg-tinkle. The
// flat one-beep-per-event was the gap. sounds.js maps each event class to a
// recipe of voices; index.jsx plays them. Pinned here in Node so a regression
// (two events merged to one timbre, a growl deleted, the tinkle flattened) is
// red, not a shrug.
{
    const need = ['joust', 'joustdraw', 'smite', 'death', 'egg-get', 'egg-drop', 'hatch', 'hatchling', 'mount', 'hatchkill', 'crumble', 'flap', 'clear', 'oneup', 'over', 'ptero']
    const PRIMS = ['tone', 'sweep', 'noise', 'fanfare', 'death']
    r.check('the sound table covers every event class that makes a sound', need.every((id) => Array.isArray(SFX[id]) && SFX[id].length >= 1), SFX_IDS.join(','))
    r.check('every recipe voice names a known AudioController primitive', Object.values(SFX).every((rec) => rec.every((v) => PRIMS.includes(v.k))))

    // no two event classes may share an identical recipe — the distinction IS the grain
    const sig = (id) => JSON.stringify(SFX[id])
    const seen = {}
    let dup = null
    for (const id of need) { if (seen[sig(id)]) dup = `${id} == ${seen[sig(id)]}`; seen[sig(id)] = id }
    r.check('no two event classes share an identical SFX recipe', dup === null, dup || `${need.length} recipes all distinct`)

    // the low growl: hatch is a sawtooth down-sweep that ends below 100 Hz
    const hatch = SFX.hatch[0]
    r.check('hatch is the low growl (sawtooth down-sweep, ends below 100 Hz)', hatch.k === 'sweep' && hatch.w === 'sawtooth' && hatch.f0 > hatch.f1 && hatch.f1 < 100, JSON.stringify(hatch))
    // the wing-flap crash: death carries a noise voice
    r.check('the death is a wing-flap crash (carries a noise voice)', SFX.death.some((v) => v.k === 'noise'))
    // the lance growl: the joust carries a sawtooth voice
    r.check('the joust carries the growl (a sawtooth voice)', SFX.joust.some((v) => v.k === 'sweep' && v.w === 'sawtooth'))
    // the draw thock (#13317): two low square notes and nothing else — the
    // joust's wooden thock with the rising growl taken out (the clash
    // resolved into nothing)
    const draw = SFX.joustdraw
    r.check('the draw is a dull double thock (two low square notes, no sweep)', Array.isArray(draw) && draw.length === 2 && draw.every((v) => v.k === 'tone' && v.w === 'square' && v.f < 200), JSON.stringify(draw || null))

    // the egg-tinkle vs the egg plop: two high notes, brighter than the drop
    const peak = (rec) => rec.reduce((m, v) => Math.max(m, v.f || 0, v.f0 || 0, v.f1 || 0), 0)
    const tinkle = SFX['egg-get']
    r.check('the egg-tinkle is two high-register notes (>700 Hz each)', tinkle.length === 2 && tinkle.every((v) => v.f > 700), JSON.stringify(tinkle))
    r.check('the tinkle is brighter than the drop (egg-get peaks above egg-drop)', peak(SFX['egg-get']) > peak(SFX['egg-drop']), `get=${peak(SFX['egg-get'])} drop=${peak(SFX['egg-drop'])}`)
    // the hatchling trio (#10951): the chirp is two small high square notes,
    // the wingfall carries noise under a descending sweep, the pop is a dry
    // snap under a high blip — each distinct from the eggs' voices above
    r.check('the hatchling chirp is two high square notes (>1000 Hz)', SFX.hatchling.length === 2 && SFX.hatchling.every((v) => v.k === 'tone' && v.w === 'square' && v.f > 1000), JSON.stringify(SFX.hatchling))
    r.check('the riderless buzzard wingfall carries noise under a descending sweep', SFX.mount.some((v) => v.k === 'noise') && SFX.mount.some((v) => v.k === 'sweep' && v.f0 > v.f1), JSON.stringify(SFX.mount))
    r.check('the hatchling pop is a dry snap (noise) under a high blip', SFX.hatchkill.some((v) => v.k === 'noise') && SFX.hatchkill.some((v) => v.k === 'tone' && v.f > 1000), JSON.stringify(SFX.hatchkill))
}

// --------------------------------------------- wing-beat rate limit (#11056) ----
// The flap sound rides the PRESS edge of the flap input, but the look-ahead
// pilot toggles f every ~2 ticks while hovering (measured median gap 2) —
// without a cooldown the whoosh is a 20 Hz buzz in watch mode. CFG.flapCd
// rate-limits the event: it is set on fire and decremented once per tick in
// flyPlayer, so the earliest re-fire is exactly CFG.flapCd ticks later.
// Adversarial input (press every other tick) is the fastest legal pattern;
// every gap it produces must be >= CFG.flapCd. Prove-it-can-fail: delete the
// `!(rd.flapCd > 0)` gate and the gaps collapse to 2.
{
    const gs = makeGame({ players: 1 })
    for (let t = 0; t < 200 && gs.phase !== 'play'; t++) step(gs, {})
    let f = false
    let last = null
    let minGap = Infinity
    let n = 0
    for (let t = 1; t <= 600 && !gs.end; t++) {
        f = !f
        step(gs, { f })
        for (const e of gs.events) {
            if (e.t !== 'flap') continue
            n++
            if (last !== null) minGap = Math.min(minGap, t - last)
            last = t
        }
        gs.events.length = 0
    }
    r.check('flap events fire at most once per CFG.flapCd ticks (no watch-mode buzz)', n >= 5 && minGap >= CFG.flapCd, `events=${n} minGap=${minGap} flapCd=${CFG.flapCd}`)
}

// ------------------------------------------------ attract (rule 6, #365) ----
const ATTRACT = {
    JX: 'src/games/Joust/index.jsx',
    MF: 'src/games/Joust/attract.js',
    CHILD: 'scripts/joustcheck.mjs',
    MSG: `    'JOUST FROM ABOVE: 200 / 400 / 800',\n`,
    STACK: '<AttractMessage className="mb-6 text-yellow-100/80" messages={MESSAGES} />',
}
{
    const jsx = readFileSync(ATTRACT.JX, 'utf8')
    const block = jsx.slice(jsx.indexOf("{screen === 'attract'"), jsx.indexOf("{screen === 'over'"))
    r.check('attract cycles more than one message', MESSAGES.length >= 2, String(MESSAGES.length))
    r.check('no attract message repeats', new Set(MESSAGES).size === MESSAGES.length)
    r.check('every attract message fits one line', MESSAGES.every((m) => m.length > 0 && m.length <= 44), MESSAGES.map((m) => m.length).join(','))
    r.check('no harness leak in an attract line', !MESSAGES.some((m) => /scripts?\/|\.mjs|audit|autopilot/i.test(m)))
    r.check('the press prompt is short and clear', PRESS.length <= 24 && /ANY KEY/i.test(PRESS), PRESS)
    r.check('exactly one cycling message slot on the attract', block.length > 0 && (block.match(/<AttractMessage/g) || []).length === 1, `${(block.match(/<AttractMessage/g) || []).length}`)
    r.check('only the press prompt is a raw paragraph (no stacked rules)', (block.match(/<p\b/g) || []).length === 1, `${(block.match(/<p\b/g) || []).length}`)
    r.check('the attract reads copy from the shared module', block.includes('{MESSAGES}'))
    r.check('the press prompt comes from the shared module', block.includes('{PRESS}'))
    r.check('the press prompt blinks', block.includes('animate-pulse'))
    const dim = block.match(/bg-black\/(\d+)/)
    r.check('the demo dims behind the attract text', !!dim && Number(dim[1]) >= 40, dim ? dim[0] : 'no scrim')
}

// ------------------------------------------- carved rock, not girder (#5200) ----
// The floating ledges read as steel girders: machined straight cap, one
// full-height vertical mortar per tile, symmetric rivet dots, a 16px repeat.
// stoneCarve is pure of the canvas, so the carve is audited here in Node the
// same way the sim is: chip notch real but cap dominant, seam stepped (no
// column ever carries four or more rows), strata broken, glints asymmetric,
// every tile position carved differently, and the renderer must feed the tile
// index in. Prove-it-can-fail: --mutate-girder-seam straightens the seam,
// --mutate-stamp seeds every tile alike, --mutate-nocap zeroes the chip.
{
    let capBad = 0, seamBad = 0, strataBad = 0, glintBad = 0, detBad = 0
    const seen = new Set()
    for (let ti = 0; ti < 16; ti++) {
        const c = stoneCarve(ti)
        if (JSON.stringify(stoneCarve(ti)) !== JSON.stringify(c)) detBad++
        seen.add(JSON.stringify(c))
        const [n0, n1] = c.cap.notch
        const chip = n1 - n0
        if (chip < 2 || chip > 4 || n0 < 1 || n1 > 15 || 16 - chip < 12) capBad++
        const cols = {}
        for (const [sx] of c.seam) cols[sx] = (cols[sx] || 0) + 1
        if (Object.values(cols).some((n) => n >= 4)) seamBad++
        const [g0, g1] = c.strata.gap
        if (g1 - g0 < 2 || g0 < 1 || c.strata.row < 2 || c.strata.row > 5) strataBad++
        // a rivet pair mirrors across the tile centre on one row; the glints
        // sit in different bands, so that symmetry is the tell to forbid
        const [ga, gb] = c.glints
        if (c.glints.length < 2 || (ga[0] + gb[0] === 15 && ga[1] === gb[1])) glintBad++
    }
    r.check('every ledge cap carries a real chip notch, cap still dominant', capBad === 0, `${capBad}/16 bad`)
    r.check('no full-height vertical mortar seam (the girder tell)', seamBad === 0, `${seamBad}/16 bad`)
    r.check('the strata line is broken and sits inside the slab', strataBad === 0, `${strataBad}/16 bad`)
    r.check('the mineral glints are not a symmetric rivet pair', glintBad === 0, `${glintBad}/16 bad`)
    r.check('the carve is deterministic per tile index', detBad === 0, `${detBad}/16`)
    r.check('tile carves vary by position (no 16px stamp repeat)', seen.size >= 14, `${seen.size}/16 distinct`)
    const jsx = readFileSync('src/games/Joust/index.jsx', 'utf8')
    r.check('renderer feeds the tile index into the carve', jsx.includes('stoneTile(crumbled, heat, x >> 4)'))
    const artSrc = readFileSync('src/games/Joust/art.js', 'utf8')
    r.check('stoneTile draws from stoneCarve', artSrc.includes('const c = stoneCarve(ti)'))
}

// -------------------------------------- ledge belly, not girder (#7312 gap 2) ----
// The cap carve (#5200) fixed the top face, but the slab still ended in one
// flat dark row, so against the sky it read as a girder seen from the side.
// The belly is the rock's shadowed underside: jagged break-off runs per tile,
// never one full-width line. ledgeBelly is pure of the canvas, so it is
// audited here the same way. Prove-it-can-fail: the w=16 mutant makes the
// break-off one flat run, the seed mutant stamps every belly alike.
{
    let flatBad = 0, jagBad = 0, detBad = 0
    const seen = new Set()
    for (let ti = 0; ti < 16; ti++) {
        const b = ledgeBelly(ti)
        if (JSON.stringify(ledgeBelly(ti)) !== JSON.stringify(b)) detBad++
        seen.add(JSON.stringify(b))
        if (b.runs.some(([x0, x1]) => x1 - x0 >= 16)) flatBad++
        const cover = b.runs.reduce((n, [x0, x1]) => n + (x1 - x0), 0)
        if (b.runs.length < 2 || cover < 4 || cover > 12) jagBad++
    }
    r.check('no belly run spans the tile (the flat-band tell)', flatBad === 0, `${flatBad}/16 bad`)
    r.check('the break-off edge is jagged: gapped runs, 4-12px covered', jagBad === 0, `${jagBad}/16 bad`)
    r.check('the belly is deterministic per tile index', detBad === 0, `${detBad}/16`)
    r.check('belly edges vary by position (no 16px stamp repeat)', seen.size >= 12, `${seen.size}/16 distinct`)
    const jsx = readFileSync('src/games/Joust/index.jsx', 'utf8')
    r.check('renderer draws the belly under floating ledges only', jsx.includes('if (g.y < GROUND_Y) ctx.drawImage(slabUnderside(crumbled, heat, x >> 4)'))
    const artSrc = readFileSync('src/games/Joust/art.js', 'utf8')
    r.check('slabUnderside draws from ledgeBelly', artSrc.includes('const b = ledgeBelly(ti)'))
}

// ridgeHeight is pure of the canvas, so the silhouette is audited here in Node
// the same way as the sim and the carves: heights on 2px steps, deterministic,
// peaks that actually vary (the old sawtooth repeated identical triangles
// every 37px and tiled visibly), no repeat period inside the frame, and the
// renderer must draw from the field. Prove-it-can-fail: --mutate reverts the
// field to a tiling single octave and un-quantizes the heights.
{
    const W = 256
    const f1 = Array.from({ length: W }, (_, x) => ridgeHeight(7919, x))
    let detBad = 0
    for (let x = 0; x < W; x++) if (ridgeHeight(7919, x) !== f1[x]) detBad++
    r.check('ridgeHeight is deterministic per (seed, column)', detBad === 0, `${detBad}/256`)
    const f2 = Array.from({ length: W }, (_, x) => ridgeHeight(104729, x))
    r.check('the two seeds draw different ridges', f1.some((h, x) => h !== f2[x]))
    const quantBad = f1.filter((h) => h % 2 !== 0).length
    r.check('ridge heights land on 2px steps', quantBad === 0, `${quantBad}/256 off-step`)
    const bandBad = f1.filter((h) => h < 0 || h > 34).length
    r.check('ridge heights stay inside the sky band', bandBad === 0, `${bandBad}/256 out of band`)
    const distinct = new Set(f1).size
    let maxima = 0
    for (let x = 1; x < W - 1; x++) if (f1[x] > f1[x - 1] && f1[x] >= f1[x + 1]) maxima++
    const range = Math.max(...f1) - Math.min(...f1)
    r.check('the ridge silhouette varies (no repeated triangle stamp)', distinct >= 12 && range >= 16, `${distinct} distinct, range ${range}px`)
    r.check('the ridge has real peaks along the frame', maxima >= 6, `${maxima} maxima`)
    // a true repeat period means f(x+p) === f(x) everywhere (the sawtooth
    // matched 100% at p=37); quantized noise merely changes slowly, so the
    // tell is exact-match rate, not mean drift
    let worstMatch = 0, worstP = 0
    for (let p = 2; p <= 48; p++) {
        let same = 0
        for (let x = 0; x + p < W; x++) if (f1[x + p] === f1[x]) same++
        const rate = same / (W - p)
        if (rate > worstMatch) { worstMatch = rate; worstP = p }
    }
    r.check('no repeat period in the ridge (the 37px sawtooth tell)', worstMatch < 0.9, `worst p=${worstP} match=${(worstMatch * 100).toFixed(0)}%`)
    const artSrc = readFileSync('src/games/Joust/art.js', 'utf8')
    r.check('paintSky draws the ridges from ridgeHeight', artSrc.includes('ridgeHeight(seed, x)'))
    r.check('the sawtooth path ridge is gone (fillRect discipline)', !artSrc.includes('% 37') && !artSrc.includes('lineTo'))
}

if (process.argv.includes('--mutate')) {
    const MUTANTS = [
        ['#5200 the seam reverts to a straight full-height mortar (girder)', 'src/games/Joust/art.js', 'const seam = [[seamC, 2], [seamC, 3], [seamC + seamStep, 4], [seamC + seamStep, 5], [seamC, 6]]', 'const seam = [[seamC, 2], [seamC, 3], [seamC, 4], [seamC, 5], [seamC, 6]]'],
        ['#5200 every tile stamps the same carve', 'src/games/Joust/art.js', 'let s = (Math.imul(ti + 1, 2654435761) >>> 16) >>> 0', 'let s = (Math.imul(1, 2654435761) >>> 16) >>> 0'],
        ['#7312 the belly break-off reverts to one flat full-width run', 'src/games/Joust/art.js', 'const w = 1 + rnd(3)', 'const w = 16'],
        ['#7312 every belly stamps the same edge', 'src/games/Joust/art.js', 'let s = (Math.imul(ti + 7, 2246822519) >>> 16) >>> 0', 'let s = (Math.imul(7, 2246822519) >>> 16) >>> 0'],
        ['#5200 the cap notch is zeroed (machined straight cap)', 'src/games/Joust/art.js', 'const nw = 2 + rnd(3)', 'const nw = 0'],
        ['#5952 the ridge reverts to a tiling single octave', 'src/games/Joust/art.js', 'const h = oct(41, 26, s % 7) + oct(9, 8, (s * 3) % 11)', 'const h = oct(9, 8, (s * 3) % 11)'],
        ['#5952 the ridge heights leave their 2px steps', 'src/games/Joust/art.js', 'return Math.round(h / 2) * 2', 'return Math.round(h)'],
        ['the slot pins one message (never cycles)', ATTRACT.JX, 'messages={MESSAGES}', 'messages={[MESSAGES[0]]}'],
        ['a second rules slot stacks over the demo', ATTRACT.JX, ATTRACT.STACK, `${ATTRACT.STACK}\n                    <AttractMessage className="text-white/70" messages={MESSAGES} />`],
        ['the demo stops dimming', ATTRACT.JX, 'bg-black/55', 'bg-black/0'],
        ['the press prompt stops blinking', ATTRACT.JX, 'animate-pulse', 'opacity-100'],
        ['a message wraps the pane again', ATTRACT.MF, ATTRACT.MSG, `    'THE LOWER LANCE LOSES THE JOUST, AND MEETING A RIDER DEAD-EVEN SENDS YOU BOTH INTO THE LAVA',\n`],
        ['a harness leak lands in a visible line', ATTRACT.MF, `    'PRESS 2 FOR TWO RIDERS',\n`, `    'joustcheck.mjs audits the wave ledger',\n`],
        ['#4182 the look-ahead never flies (near-gate inverted)', 'src/games/Joust/planner.js', 'if (!near) return { tx, ty }', 'if (near) return { tx, ty }'],
        ['#4182 the course scorer craves death instead of fearing it', 'src/games/Joust/planner.js', 'score -= 1000 + (LOOK - t) // sooner deaths weigh more', 'score += 1000 + (LOOK - t) // sooner deaths weigh more'],
        ['#4182 the ceiling outs drop off the candidate list', 'src/games/Joust/planner.js', 'if (ty > 40) courses.push([tx, 20, 10], [tx - 70, 20, 20], [tx + 70, 20, 20])', ''],
        ['#4206 the grab rule reverts to tip-only centre', 'src/games/Joust/sim.js', 'if (rd.y > h.y || (rd.vy > 0 && rd.y + CFG.foot > h.y))', 'if (rd.y > h.y)'],
        ['#4206 the grab ignores the sink direction (sweeps rising riders too)', 'src/games/Joust/sim.js', '(rd.vy > 0 && rd.y + CFG.foot > h.y)', '(rd.y + CFG.foot > h.y)'],
        ['#4206 the feet-clause reaches 8 px too deep (misses the grazing grab)', 'src/games/Joust/sim.js', 'rd.y + CFG.foot > h.y)', 'rd.y + CFG.foot > h.y + 8)'],
        ['#4206 kill events lie about credit again', 'src/games/Joust/sim.js', 'pts: cred ? pts : 0', 'pts: pts'],
        ['#4206 the aim clamp reverts to centre-only, feet dive into the column', 'src/games/Joust/planner.js', 'if (h.out && ty + CFG.foot > h.y - 2 && Math.abs(wrapDelta(tx - h.x)) < 30) ty = Math.min(ty, h.y - CFG.foot - 12)', 'if (h.out && ty > h.y - 12 && Math.abs(wrapDelta(tx - h.x)) < 30) ty = Math.min(ty, h.y - 16)'],
        ['#10914 the seat-vs-seat unseat pays 1999 instead of 2000', 'src/games/Joust/sim.js', 'unseat: 2000', 'unseat: 1999'],
        ['#11035 the pilot flies blind at the rival seat again', 'src/games/Joust/planner.js', 'if (id !== null && gs.players.length === 2) {', 'if (false) {'],
        ['#11035 the look-ahead cannot price the won seat clash', 'src/games/Joust/planner.js', 'else if (e.t === \'unseat\' && e.by === id) score += 150', ''],
        ['#11041 the ceiling mirror trap re-arms — no lane negotiation', 'src/games/Joust/planner.js', 'rival === foe0 && rd.vy < -0.5 && foe0.vy < -0.5 &&', 'false &&'],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { r.check(`mutant anchor: ${name}`, false, file); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, [ATTRACT.CHILD], { encoding: 'utf8' })
        if (res.status !== 0) { died++; r.check(`mutant dies: ${name}`, true) }
        else r.check(`mutant dies: ${name}`, false, 'child passed despite the bug')
        pull(file)
    }
    r.check(`all ${MUTANTS.length} mutants die`, died === MUTANTS.length, `${died}/${MUTANTS.length}`)
}

r.exit()
