// MOMENTUM RUNNER — the gate audit. No browser, no dev server.
//
//   npm run runnercheck              # every velocity-reachability claim the run makes
//   npm run runnercheck -- --mutate  # silence one physics rule, watch a NAMED check red
//
// This game's whole contract is that SPEED, not a button, opens the level. So
// the audit does not ask "is it fun" — it asks, per muscle the issue named,
// "can the sim be driven THROUGH this without the physics the level assumes?"
//
//   WORLD     segments march forward, the loop sits on a real floor, the apex
//             rings are ON the loop arc and NOWHERE a grounded runner can reach.
//   SLOPES    a body released on a downhill beats the flat-run cap with NO
//             input (gravity, not the key, is the engine); landings project
//             the velocity vector onto the new tangent (down adds, up eats).
//   JETS      the jump is variable — an early release clips the apex, monotonic.
//             a spring pad really throws a real body over a declared pit.
//   LOOP      the centripetal floor is v^2 >= 5*g*r: just below it the body
//             peels off the apex, just above it completes. The far spike's
//             ONLY rings live on the arc, so skipping the loop = a ringless death.
//   HAZARD    a hazard with rings staggers and strips them; without, it kills;
//             a pit kills; a totem moves where death puts you back.
//   SHED      a hit scatters the shed rings in a fixed fan that comes back;
//             a patrol staggers a grounded body, a hover only an air body
//             reaches, and the proven route destroys one.
//   CHAIN     the autopilot wins with ZERO deaths, every pit lands with real
//             margin measured on the REPLAY (not the planner's hope), the loop
//             entry is >=1.25x the need, every spike is passed holding rings,
//             replays are bit-identical, and a dropped tick is noticed.

import { spawnSync } from 'node:child_process'
import * as s from '../src/games/MomentumRunner/sim.js'
import { musicStep, LIFT } from '../src/games/MomentumRunner/music.js'
import { MUSIC } from '../src/utils/AudioController.js'

const args = process.argv.slice(2)
const MUT = args.includes('--mutate')
const MAP = args.includes('--map')
const MUT_NAME = process.env.RUNNER_MUT || null

const { ZONES, CFG, G, RUN_TOP, VMAX, FIXED_DT, BODY_R, RING_R } = s

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (t) => console.log(`\n\x1b[1m${t}\x1b[0m`)

// Every load-bearing rule, one each. A MUT that survives is a check that has
// quietly stopped touching the line it mutates.
const MUTANTS = {
    slopeDrive: 'downhill stops driving speed — flat-run becomes the only engine, the loop is unreachable',
    loopContact: 'the loop stops needing centripetal force — slow entries magically stick to the apex',
    springLaunch: 'spring pads stop firing — two pits become unsurvivable',
    ringsProtect: 'rings stop protecting — a hazard that should stagger now kills',
    checkpointSaves: 'checkpoints stop saving — death forgets the totem you passed',
    landProject: 'landings stop projecting onto the slope — downhill impact speed is thrown away',
    jumpCut: 'the jump stops being variable — tap and hold become the same height',
    pitDeath: 'pits stop killing — the whole level becomes a safe walk',
    pitWalls: 'a pit\'s far lip becomes a ramp — a runner that falls in at speed climbs out instead of dying',
    boostPads: 'boost strips stop adding speed — the sprint pads do nothing',
    zoneTally: 'the goal tally stops counting up — the time and ring bonuses vanish',
    roll: 'rolling stops working — down does nothing, so steering and full drag stay',
    ringScatter: 'shed rings stop scattering — a hit strips you permanently',
    drones: 'drones stop existing — patrols and hovers never touch the runner',
    multiLoop: 'only the first loop per zone is honoured — the second loop is never taken',
    routeFork: 'fast lanes stop opening — the high deck and its rings are unreachable at any speed',
    breakFlats: 'the tail re-flattens — beat joins chain back into dead straights (#1499)',
    watchWaitSeat: 'the WATCH seat stops proving the wait — Y silently declines at bad drone phases again (#1828)',
}
if (MUT_NAME) {
    if (!(MUT_NAME in MUTANTS)) { console.error(`unknown mutant ${MUT_NAME}`); process.exit(2) }
    CFG[MUT_NAME] = false
    console.log(`\x1b[33mMUTANT ACTIVE: ${MUT_NAME} = false\x1b[0m  (${MUTANTS[MUT_NAME]})`)
}

// per-zone pit spans derived from the SAME segment lists the sim walks
const pitsOf = (z) => {
    const out = []
    for (let i = 0; i < z.segs.length - 1; i++) {
        const a = z.segs[i][2], b = z.segs[i + 1][0]
        if (b > a + 30) {
            const spring = z.springs.some(sp => sp[0] >= a - 30 && sp[0] <= b + 4)
            out.push({ near: a, far: b, spring })
        }
    }
    return out
}

if (MAP) {
    for (let z = 0; z < ZONES.length; z++) {
        const zz = ZONES[z]
        const W = 60
        const lines = []
        for (let i = 0; i < 3; i++) lines.push('')
        for (let x = zz.segs[0][0]; x < zz.segs[zz.segs.length - 1][2]; x += 8) {
            const gy = s.groundY(zz, x)
            let col = '·'
            if (gy !== null) col = '#'
            if (zz.spikes.some(sp => x >= sp[0] && x <= sp[1])) col = '^'
            if (zz.springs.some(sp => Math.abs(sp[0] - x) < 8)) col = '='
            if (zz.rings.some(r => Math.abs(r[0] - x) < 6)) col = 'o'
            if ((zz.highRings || []).some(r => Math.abs(r[0] - x) < 6)) col = 'O'
            if ((zz.loops || []).some(L => Math.abs(L.cx - x) < 6)) col = 'O'
            if (x >= zz.ck - 4 && x <= zz.ck + 4) col = 'T'
            if (x >= zz.goal - 4 && x <= zz.goal + 4) col = 'G'
            lines[1] += col
        }
        console.log(`\nZONE ${z} ${zz.name}`)
        console.log(lines.join('\n'))
    }
    process.exit(0)
}

// ---------------------------------------------------------------- world ----
section('WORLD (segments march forward; the loop sits on a real floor)')
{
    for (const z of ZONES) {
        ok(z.segs.every(sg => sg[2] - sg[0] > 20), `${z.name}: a near-vertical/zero-width segment`)
        ok(z.segs.every((sg, i) => i === 0 || sg[0] >= z.segs[i - 1][2]), `${z.name}: segments overlap out of order`)
        for (const sp of z.spikes) ok(s.groundY(z, (sp[0] + sp[1]) / 2) !== null, `${z.name}: a spike floats over a pit`)
        if (z.loops && z.loops.length) {
            // every loop's mouth sits on a real floor at the circle's bottom
            for (const L of z.loops) {
                const gy = s.groundY(z, L.cx)
                ok(gy !== null && Math.abs(gy - (L.cy + L.r)) < 1.5, `${z.name}: a loop mouth (${L.cx}) is not on a floor`)
            }
            // apex rings must lie ON the load-bearing loop's inner arc — only
            // loops flagged loadBearing carry the "skip = ringless death" debt
            const L0 = z.loops.find(L => L.loadBearing)
            if (L0) {
                const arcR = (rx, ry) => Math.hypot(rx - L0.cx, ry - (L0.cy - BODY_R))
                for (const [rx, ry] of z.rings) {
                    const d = arcR(rx, ry)
                    ok(Math.abs(d - L0.r) < 3, `${z.name}: apex ring (${rx},${ry}) is ${d.toFixed(1)} from the loop centre, arc r=${L0.r}`)
                    const gyR = s.groundY(z, rx)
                    ok(gyR === null || (gyR - ry) > (RING_R + BODY_R), `${z.name}: a loop ring is close enough to the ground to grab while rolling`)
                }
            }
        }
        for (const d of z.drones) {
            if (d.kind === 'patrol' || d.kind === 'hop') {
                ok(s.groundY(z, d.x0) !== null && s.groundY(z, d.x1) !== null,
                    `${z.name}: a ${d.kind} drone (${d.x0}-${d.x1}) sweeps over a pit`)
            } else if (d.kind === 'diver') {
                const gy = s.groundY(z, d.x)
                ok(gy !== null && (gy - s.BODY_R) - (d.y + (d.amp || 50)) > s.DRONE_R + BODY_R,
                    `${z.name}: a diver drone (${d.x}) dives into the grounded envelope — its low point must stay an air-only threat`)
            } else {
                const gy = s.groundY(z, d.x)
                ok(gy !== null && (gy - s.BODY_R) - d.y > s.DRONE_R + BODY_R + 10,
                    `${z.name}: a hover drone (${d.x},${d.y}) is reachable while grounded — it must be an air-only prize`)
            }
        }
    }
}

// --------------------------------------------------------------- slopes ----
section('SLOPES (gravity, not the key, is the engine — angle-based collision)')
{
    // a body released (NO input) on a long downhill must beat the flat-run cap
    const z = ZONES[2]                                  // [150,40,950,413] long downhill, no pit
    const g = s.makeGame(); g.zone = 2; g.p.x = 170; g.p.y = s.groundY(z, 170); g.p.mode = 'track'; g.p.s = 0
    let peak = 0
    for (let t = 0; t < 130; t++) { s.step(g, {}); if (g.p.mode === 'track') peak = Math.max(peak, g.p.s) }
    ok(peak > RUN_TOP + 50, `no-input downhill only peaked at ${peak.toFixed(0)} — flat-run cap ${RUN_TOP}: slopeDrive is the engine, this must exceed it`)

    // landing projection: the SAME falling velocity onto a DOWNHILL lands
    // FASTER than onto flat (the vertical speed is added by projecting onto
    // the tangent), and slower onto an UPHILL. Drives the real step() landing.
    const dropOn = (x0, y0) => {
        const g = s.makeGame()
        g.p.x = x0; g.p.y = y0; g.p.mode = 'air'; g.p.vx = 300; g.p.vy = 300; g.p.s = 0
        for (let t = 0; t < 40; t++) { s.step(g, { right: false }); if (g.p.mode === 'track') return g.p.s }
        return null
    }
    const z1 = ZONES[0]
    const downLand = dropOn(440, s.groundY(z1, 440) - 30)     // downhill [340,180,540,234]
    const flatLand = dropOn(120, s.groundY(z1, 120) - 30)     // flat     [0,180,340,180]
    const upLand = dropOn(880, s.groundY(z1, 880) - 30)       // uphill   [860,272,1160,240]
    ok(downLand !== null && flatLand !== null && downLand > flatLand + 20,
        `downhill landing (${downLand}) did not gain over flat (${flatLand}) — landProject is dead`)
    ok(flatLand !== null && upLand !== null && upLand < flatLand - 20,
        `uphill landing (${upLand}) did not eat speed vs flat (${flatLand}) — landProject is dead`)
}

// ----------------------------------------------------------------- jets ----
section('JETS (variable jump + spring pads throw real bodies)')
{
    const apex = (cutTick) => {
        const g = s.makeGame(); g.p.s = 150
        let y0 = null, minY = 1e9
        for (let t = 0; t < 90; t++) {
            s.step(g, { right: false, jumpEdge: t === 0, jumpCut: cutTick != null && t === cutTick })
            if (g.p.mode === 'air') { if (y0 === null) y0 = g.p.y; if (g.p.y < minY) minY = g.p.y }
        }
        return y0 - minY
    }
    const hold = apex(null), c2 = apex(2), c6 = apex(6), c12 = apex(12)
    ok(hold > 90, `a held jump barely rose ${hold.toFixed(0)}px — the jump is dead`)
    ok(c2 < c6 - 6 && c6 < c12 - 6 && c12 < hold - 6,
        `jump not variable (monotonic): cut2 ${c2.toFixed(0)} < cut6 ${c6.toFixed(0)} < cut12 ${c12.toFixed(0)} < hold ${hold.toFixed(0)}`)

    // spring pad launches over its declared pit
    const z = ZONES[0]
    const g = s.makeGame(); g.p.x = 1230; g.p.y = s.groundY(z, 1230); g.p.mode = 'track'; g.p.s = 300
    let fired = false, pitDeath = false, landX = 0
    for (let t = 0; t < 160; t++) {
        s.step(g, { right: true }); s.maybeEnterLoop(g)
        if (g.ev.some(e => e.type === 'spring')) fired = true
        if (g.ev.some(e => e.type === 'land')) landX = g.p.x
        if (g.ev.some(e => e.type === 'die' && e.why === 'pit')) pitDeath = true
    }
    ok(fired, 'touching a spring pad produced no launch')
    ok(!pitDeath && landX > 1540, `the spring did not clear the pit (land ${Math.round(landX)}, pit far lip 1540)`)
}

// ----------------------------------------------------------------- loop ----
section('LOOP (the centripetal floor is v^2 >= 5*g*r — entry speed is load-bearing)')
{
    const r = ZONES[2].loops[0].r
    const need = s.loopRequire(r)
    ok(need === 5 * G * r, `loopRequire(${r}) = ${need}, expected ${5 * G * r}`)
    const vNeed = Math.sqrt(need)
    const trial = (v) => {
        const g = s.makeGame(); g.zone = 2
        g.p.x = 1080; g.p.y = s.groundY(ZONES[2], 1080); g.p.mode = 'track'; g.p.s = v; g.p.lastTheta = 0
        s.maybeEnterLoop(g)
        let crash = false, done = false
        for (let t = 0; t < 260; t++) {
            s.step(g, { right: true }); s.maybeEnterLoop(g)
            if (g.ev.some(e => e.type === 'crash')) crash = true
            if (g.ev.some(e => e.type === 'loop')) done = true
        }
        return { crash, done }
    }
    const slow = trial(vNeed - 20), fast = trial(vNeed + 160)
    ok(slow.crash && !slow.done, `entry at ${Math.round(vNeed - 20)} (< v=${vNeed.toFixed(0)}) did NOT peel off the apex (crash=${slow.crash} done=${slow.done})`)
    ok(fast.done && !fast.crash, `entry at ${Math.round(vNeed + 160)} did not complete the loop`)

    // SKIPPING the loop is fatal: the far spike's only rings live on the arc,
    // so a runner deposited at the loop exit with no rings dies there.
    const skip = s.makeGame(); skip.zone = 2
    skip.p.x = ZONES[2].loops[0].cx; skip.p.y = s.groundY(ZONES[2], ZONES[2].loops[0].cx); skip.p.mode = 'track'; skip.p.s = 400; skip.p.lastTheta = 0; skip.loopTaken = true; skip.loopsTaken.add(2 * 100 + 0); skip.loopsTaken.add(2 * 100 + 1)
    let skipDie = false, skipHit = false
    for (let t = 0; t < 400; t++) {
        s.step(skip, { right: true }); s.maybeEnterLoop(skip)
        if (skip.ev.some(e => e.type === 'hit')) skipHit = true
        if (skip.ev.some(e => e.type === 'die')) skipDie = true
    }
    ok(skipDie && !skipHit, `skipping the loop survived the far spike (die=${skipDie} hit=${skipHit}) — the apex rings are not load-bearing`)
}

// --------------------------------------------------------------- hazard ----
section('HAZARD (rings stagger; no rings kill; pits kill; the totem remembers)')
{
    const z = ZONES[0]
    // spike WITH rings
    {
        const g = s.makeGame(); g.p.x = 1000; g.p.y = s.groundY(z, 1000); g.p.mode = 'track'; g.p.s = 300; g.rings = 3
        let hit = false, die = false
        for (let t = 0; t < 130; t++) { s.step(g, { right: true }); s.maybeEnterLoop(g); if (g.ev.some(e => e.type === 'hit')) hit = true; if (g.ev.some(e => e.type === 'die')) die = true }
        ok(hit && !die, `a spike WITH rings did not stagger-survive (hit=${hit} die=${die})`)
    }
    // spike WITHOUT rings
    {
        const g = s.makeGame(); g.p.x = 1010; g.p.y = s.groundY(z, 1010); g.p.mode = 'track'; g.p.s = 200; g.rings = 0
        let die = false
        for (let t = 0; t < 130; t++) { s.step(g, { right: true }); s.maybeEnterLoop(g); if (g.ev.some(e => e.type === 'die')) die = true }
        ok(die, 'a spike with NO rings let the runner through — ringsProtect has inverted')
    }
    // pit kills even with rings
    {
        const g = s.makeGame(); g.p.x = 600; g.p.y = 400; g.p.mode = 'air'; g.p.vx = 0; g.p.vy = 0; g.rings = 5
        let die = false
        for (let t = 0; t < 200; t++) { s.step(g, {}); if (g.ev.some(e => e.type === 'die')) die = true }
        ok(die, 'falling into a pit did not kill — pitDeath is dead')
    }
    // #641: a RUNNER too slow to clear a pit hits the far WALL and falls — it
    // must not snap up onto the lip and keep running.
    {
        const flat = pitsOf(z).find(p => !p.spring && p.far - p.near <= 140 &&
            Math.abs(s.groundY(z, p.near - 4) - s.groundY(z, p.far + 4)) < 60)
        ok(!!flat, 'no spring-free flat pit to test the wall rule')
        if (flat) {
            const g = s.makeGame()
            const sx = flat.near - 240
            g.p.x = sx; g.p.y = s.groundY(z, sx); g.p.mode = 'track'; g.p.s = 260; g.p.invuln = 0
            let died = false, landed = 0
            for (let t = 0; t < 300 && !g.end; t++) {
                s.step(g, { right: true })
                for (const e of g.ev) {
                    if (e.type === 'die' && e.why === 'pit') died = true
                    if (e.type === 'land' && e.x > flat.near) landed = e.x
                }
                if (died) break
            }
            ok(died, `a runner rolling into pit ${flat.near}-${flat.far} at 260 climbed out (landed ${landed}) — pit walls are ramps`)
        }
    }
    // checkpoint moves the respawn
    {
        const g = s.makeGame(); g.p.x = 1860; g.p.y = s.groundY(z, 1860); g.p.mode = 'track'; g.p.s = 200
        for (let t = 0; t < 60; t++) s.step(g, { right: true })        // roll onto the totem
        const saved = g.save.x === z.ck
        g.p.x = 600; g.p.y = 400; g.p.mode = 'air'; g.p.vx = 0; g.p.vy = 0; g.rings = 0
        for (let t = 0; t < 200; t++) s.step(g, {})                    // fall in the pit
        ok(saved && g.deaths === 1 && Math.round(g.p.x) === z.ck, `death returned to ${Math.round(g.p.x)}, checkpoint said ${z.ck}`)
    }
}

// ---------------------------------------------------------- boost + roll ----
section('BOOST + ROLL (new momentum verbs: sprint strips, the ball)')
{
    const z = ZONES[0]
    // BOOST: crossing a sprint strip beats plain ground from the same start speed
    const peakOnFlat = (x0, ticks) => {
        const g = s.makeGame(); g.p.x = x0; g.p.y = s.groundY(z, x0); g.p.mode = 'track'; g.p.s = 120
        let peak = 0
        for (let t = 0; t < ticks; t++) { s.step(g, { right: true }); s.maybeEnterLoop(g); if (g.p.mode === 'track') peak = Math.max(peak, g.p.s) }
        return peak
    }
    const boosted = peakOnFlat(742, 12)   // crosses the [740,850] strip
    const plain = peakOnFlat(40, 12)      // same flat, no strip
    ok(boosted > plain + 80, `a sprint strip peaked at ${boosted.toFixed(0)} vs ${plain.toFixed(0)} plain — boostPads is dead`)

    // ROLL: down while moving = a ball with light drag and NO steering
    const speedAfter = (inp, ticks = 30) => {
        const g = s.makeGame(); g.p.x = 120; g.p.y = s.groundY(z, 120); g.p.mode = 'track'; g.p.s = 400
        for (let t = 0; t < ticks; t++) { s.step(g, inp); s.maybeEnterLoop(g) }
        return g.p.s
    }
    const roll = speedAfter({ down: true })
    const stand = speedAfter({})
    ok(roll > stand + 12, `rolling kept ${roll.toFixed(0)} vs ${stand.toFixed(0)} standing — the light-drag ball is dead`)
    const rollBrake = speedAfter({ down: true, left: true })
    ok(Math.abs(rollBrake - roll) < 25, `left still steered a roll (${rollBrake.toFixed(0)} vs ${roll.toFixed(0)}) — a ball must not steer`)
}

// ------------------------------------------------------------ shed + drones ----
section('SHED + DRONES (hits scatter; patrols and hovers are speed puzzles)')
{
    const z = ZONES[0]
    // SCATTER: a hit sheds your rings in a fixed forward fan; a runner carrying
    // speed scoops them back before the fan fades (no ground rings in the window)
    {
        const g = s.makeGame(); g.p.x = 1000; g.p.y = s.groundY(z, 1000); g.p.mode = 'track'; g.p.s = 300; g.rings = 3
        let re = 0
        for (let t = 0; t < 130; t++) {
            s.step(g, { right: true }); s.maybeEnterLoop(g)
            for (const e of g.ev) if (e.type === 'ring' && g.p.x < 1550) re++
        }
        ok(re > 0, `shed rings never came back (re-collected ${re}) — ringScatter is dead`)
    }
    // PATROL: a grounded body with rings stagger-survives the ground drone
    {
        const g = s.makeGame(); g.p.x = 760; g.p.y = s.groundY(z, 760); g.p.mode = 'track'; g.p.s = 300; g.rings = 4
        let hit = false, die = false
        for (let t = 0; t < 120; t++) {
            s.step(g, { right: true }); s.maybeEnterLoop(g)
            for (const e of g.ev) { if (e.type === 'hit' && e.why === 'drone') hit = true; if (e.type === 'die') die = true }
        }
        ok(hit && !die, `a grounded body with rings never staggered on the patrol drone (hit=${hit} die=${die}) — drones are dead`)
    }
    // HOVER: only an AIR body reaches it — the spring flight blows it away
    {
        const g = s.makeGame(); g.p.x = 1230; g.p.y = s.groundY(z, 1230); g.p.mode = 'track'; g.p.s = 500
        let destroyed = false, die = false
        for (let t = 0; t < 200; t++) {
            s.step(g, { right: true }); s.maybeEnterLoop(g)
            for (const e of g.ev) { if (e.type === 'drone') destroyed = true; if (e.type === 'die') die = true }
        }
        ok(destroyed && !die, `the spring flight never destroyed the hover drone (destroyed=${destroyed} die=${die}) — air contact is dead`)
    }
}

// ----------------------------------------------------------------- fork ----
section('FORK (two routes: speed opens the high deck; the low line stays safe)')
{
    const { FORK_SPEED, FORK_RAMP } = s
    for (const z of ZONES) {
        const f = z.routes && z.routes.high
        ok(f && f.length >= 3, `${z.name}: no high-deck route — the fork is missing`)
        if (!f) continue
        ok(Math.abs(s.groundY(z, f[0][0], 'high') - s.groundY(z, f[0][0], 'low')) < 0.5,
            `${z.name}: the on-ramp does not start ON the low line (commit would teleport)`)
        ok(Math.abs(s.groundY(z, f[f.length - 1][2], 'high') - s.groundY(z, f[f.length - 1][2], 'low')) < 0.5,
            `${z.name}: the off-ramp does not return to the low line (rejoin would teleport)`)
        // #627: ramps must be arcs, not straight boards — every deck carries
        // more than 3 segments, and its on-ramp bends (successive tangents
        // change by 4..25 degrees without a sign flip).
        ok(f.length > 3, `${z.name}: fork ramps are still straight boards (only ${f.length} segments)`)
        let bends = 0
        for (let i = 0; i + 1 < f.length; i++) {
            const a = Math.atan2(f[i][3] - f[i][1], f[i][2] - f[i][0]) / Math.PI * 180
            const b = Math.atan2(f[i + 1][3] - f[i + 1][1], f[i + 1][2] - f[i + 1][0]) / Math.PI * 180
            const d = Math.abs(a - b)
            if (d > 4 && d < 25 && (a === 0 || b === 0 || Math.sign(a) === Math.sign(b))) bends++
        }
        ok(bends >= 4, `${z.name}: only ${bends} ramp bends — the deck ramps are angular, not curved`)
        const mid = (f[0][0] + f[f.length - 1][2]) / 2
        const yl = s.groundY(z, mid, 'low'), yh = s.groundY(z, mid, 'high')
        ok(yl !== null && yh !== null && yl - yh > s.FORK_DY - 1,
            `${z.name}: the deck does not put two ground paths over the same x`)
    }
    const drive = (s0, zIdx) => {
        const z = ZONES[zIdx]
        const fx = z.routes.high[0][0]
        const g = s.makeGame(); g.zone = zIdx
        // start 40px before the mouth, past the sprint strip: same ground,
        // same input — SPEED alone is the variable being tested.
        g.p.x = fx - 40; g.p.y = s.groundY(z, g.p.x, 'low'); g.p.mode = 'track'; g.p.s = s0
        let high = false, rejoined = false, rings = 0
        for (let t = 0; t < 500; t++) {
            s.step(g, { right: true })
            for (const e of g.ev) {
                if (e.type === 'fork' && e.route === 'high') high = true
                if (e.type === 'fork' && e.route === 'low') rejoined = true
                if (e.type === 'ring' && e.high) rings++
            }
            if (rejoined) break
        }
        return { high, rejoined, rings }
    }
    for (let zi = 0; zi < ZONES.length; zi++) {
        const fast = drive(FORK_SPEED + 80, zi)
        const slow = drive(FORK_SPEED - 250, zi)
        const pay = ZONES[zi].highRings.length
        ok(fast.high && fast.rejoined && fast.rings === pay,
            `${ZONES[zi].name}: a fast body did not commit, bank the deck and rejoin (${JSON.stringify(fast)})`)
        ok(!slow.high && slow.rings === 0,
            `${ZONES[zi].name}: a slow body reached the high route (${JSON.stringify(slow)}) — the fork is not speed-gated`)
    }
}

// ---------------------------------------------------------------- music ----
section('MUSIC (#833: the sector bed lifts its tempo with your speed, SSX-style)')
{
    const BED_STEP = { runnerCity: 0.105, runnerForge: 0.13, runnerOrbit: 0.17 }
    const beds = ['runnerCity', 'runnerForge', 'runnerOrbit']
    ok(LIFT === 0.16, `lift band moved (${LIFT}) — the reactive range is part of the feel contract`)
    for (const b of beds) {
        ok(MUSIC[b] && MUSIC[b].step === BED_STEP[b],
            `${b}: resting step moved (grid ${MUSIC[b] && MUSIC[b].step}, pinned ${BED_STEP[b]})`)
        const base = BED_STEP[b]
        ok(musicStep(base, 0) === base && musicStep(base, RUN_TOP) === base,
            `${b}: the bed lifts at/below the flat-run cap ${RUN_TOP} — coasting must sit at the resting tempo`)
        ok(Math.abs(musicStep(base, VMAX) - base * (1 - LIFT)) < 1e-9,
            `${b}: step at VMAX is ${musicStep(base, VMAX)}, not ${base}x${1 - LIFT}`)
        ok(Math.abs(musicStep(base, VMAX + 400) - musicStep(base, VMAX)) < 1e-9,
            `${b}: step does not clamp above VMAX`)
        ok(Math.abs(musicStep(base, -200) - base) < 1e-9,
            `${b}: rolling backwards speeds the music up (s=-200 -> ${musicStep(base, -200)})`)
        let prev = musicStep(base, RUN_TOP), mono = true
        for (let v = RUN_TOP; v <= VMAX; v += 50) {
            const x = musicStep(base, v)
            if (x > prev + 1e-12) mono = false
            prev = x
        }
        ok(mono, `${b}: step is not monotonic in speed — the lift wobbles`)
    }
}

// ----------------------------------------------------------------- chain ----
section('CHAIN (the autopilot wins; margins measured on the REAL replay)')
{
    let plan = null
    {
        const t0 = Date.now()
        plan = s.planRun()
        ok(plan.ok && plan.end === 'win', `planRun did not win (${plan.end}) — the attract demo has no proof to replay`)
        ok(Date.now() - t0 < 5000, 'the autopilot got too slow to gate merges')
    }
    const rec = plan.receipt
    ok(rec.deaths === 0, `the proven route is no longer zero-death (${rec.deaths} deaths)`)
    const totalLoops = ZONES.reduce((n, z) => n + (z.loops || []).length, 0)
    ok(totalLoops >= 2, `expected at least two loops across the zones, found ${totalLoops} — the loops list is not populated`)
    ok(rec.loops.length === totalLoops, `the autopilot took ${rec.loops.length} of ${totalLoops} loops — the multi-loop route is not committed`)
    ok(rec.loops.every(l => l.entryV2 >= l.need), `a loop was entered below its centripetal floor: ${JSON.stringify(rec.loops)}`)
    const L0 = rec.loops.find(l => l.zone === 2 && l.idx === 0)
    ok(L0 && L0.entryV2 >= 1.25 * L0.need,
        `load-bearing loop entry v^2 ${L0 ? L0.entryV2.toFixed(0) : '-'} is under 1.25x its need ${L0?.need} — no headroom`)
    ok(rec.ringsAtHit.every(n => n > 0) && rec.hits >= 3, `a spike was passed ringless: ${JSON.stringify(rec.ringsAtHit)}`)
    ok(rec.drones >= 1, `no drone was destroyed on the proven route — the air-destroy rule is unproven`)

    // #627 — CURVES: ground built from smooth arcs, not straight boards. A run
    // of successive segments whose tangents each step 4..18 degrees with the
    // same sign is an arc; every sector must carry a real amount of them.
    for (const z of ZONES) {
        let arcSteps = 0
        for (let i = 0; i + 1 < z.segs.length; i++) {
            const a = Math.atan2(z.segs[i][3] - z.segs[i][1], z.segs[i][2] - z.segs[i][0]) / Math.PI * 180
            const b = Math.atan2(z.segs[i + 1][3] - z.segs[i + 1][1], z.segs[i + 1][2] - z.segs[i + 1][0]) / Math.PI * 180
            const d = Math.abs(a - b)
            if (d >= 4 && d <= 18 && a * b > 0) arcSteps++
        }
        ok(arcSteps >= 24, `${z.name}: only ${arcSteps} arc steps — the ground is straight ramps, not curves`)
    }

    // #900 — FLATNESS: "the courses are mostly flat and angular". A flat
    // expanse = one ground segment >=400px wide at constant height (short
    // flat bands around jumps/springs/run-ups are verb architecture, not
    // expanse). Before #900 every sector sat at 56-63% flat; the rework must
    // hold every sector under 45%.
    for (const z of ZONES) {
        const x0 = z.segs[0][0], x1 = z.segs[z.segs.length - 1][2]
        let flat = 0
        for (const sg of z.segs) if (Math.abs(sg[3] - sg[1]) < 2 && sg[2] - sg[0] >= 400) flat += sg[2] - sg[0]
        const frac = flat / (x1 - x0)
        ok(frac < 0.45, `${z.name}: ${(frac * 100).toFixed(1)}% of the ground is flat expanse (>=400px slab) — #900 asked for fewer flats (was 56-63%)`)
    }

    // #1499 — FLAT-RUNS: FLATNESS counts per-segment flats, but tangent-flat
    // beat JOINS chain two beats' exits into one slab a player reads as dead
    // ground ("too many flat expanses"). Measure contiguous flat RUNS on the
    // low line. Justified flats: the fork speed runway (detected via its
    // 600px boost strip — the zone's first) and the 1200px landing apron
    // after each pit (ballistics need a flat catch). Everything else past
    // 600px must bend. Mutant breakFlats re-flattens the tail -> this is red.
    for (const z of ZONES) {
        const segs = z.segs
        // Mutant mode: count the gentle crest arcs as flat too — if the
        // humps were not terrain, the dead straights would measure back.
        const isFlat = CFG.breakFlats === false
            ? sg => Math.abs(sg[3] - sg[1]) < 2 || Math.abs(sg[3] - sg[1]) / (sg[2] - sg[0]) < 0.35
            : sg => Math.abs(sg[3] - sg[1]) < 2
        const rwStart = Math.min(...z.boosts.filter(b => b[1] - b[0] === 600).map(b => b[0])) - 900
        const rwEnd = rwStart + 2600
        const runs = []
        let cur = null
        segs.forEach((sg, i) => {
            const fl = isFlat(sg)
            const gap = i > 0 && sg[0] - segs[i - 1][2] >= 30
            const cont = cur && fl && Math.abs(sg[1] - cur.y) < (CFG.breakFlats === false ? 60 : 2) && Math.abs(sg[0] - cur.end) < 1
            if (cont) cur.end = sg[2]
            else { if (cur) runs.push(cur); cur = fl ? { y: sg[1], start: sg[0], end: sg[2], gap } : null }
        })
        if (cur) runs.push(cur)
        for (const r of runs) {
            const allow = Math.max(rwEnd, r.gap ? r.start + 1200 : r.start)
            const viol = r.end - Math.max(r.start, allow)
            ok(viol < 600, `${z.name}: ${Math.round(viol)}px of unjustified flat ground @ ${Math.round(Math.max(r.start, allow))} — #1499: no dead straights outside the fork runway and pit landing aprons`)
        }
    }

    // #900 — SPRING-HIGH: the deck routes. A fast sprung body lands on the
    // hill-top deck and banks its rings; a slow one never reaches it.
    {
        const driveSpringHigh = (zi, s0) => {
            const z = ZONES[zi]
            const sp = z.springs.find(q => Math.abs(q[2] + 820) < 1)
            if (!sp) return { spring: false }
            const g = s.makeGame(); g.zone = zi
            g.p.x = sp[0] - (s0 >= 700 ? 200 : 60); g.p.y = s.groundY(z, g.p.x); g.p.mode = 'track'; g.p.s = s0; g.p.invuln = 999
            let spring = false, onDeck = false, rings = 0, died = false
            for (let t = 0; t < 260; t++) {
                s.step(g, { right: true })
                for (const e of g.ev) {
                    if (e.type === 'spring') spring = true
                    if (e.type === 'ring' && g.p.route === 'low' && Math.abs(g.p.y + s.FORK_DY - s.groundY(z, g.p.x)) > 40) rings++
                    if (e.type === 'land' && g.p.y < sp[1] - 40) onDeck = true
                    if (e.type === 'die') died = true
                }
                if (died) break
            }
            return { spring, onDeck, rings, died }
        }
        for (const zi of [0, 1]) {
            ok((ZONES[zi].deckRings || []).length >= 3, `zone ${zi}: no spring-high deck rings — the high route pays nothing`)
            const fast = driveSpringHigh(zi, 800)
            ok(fast.spring && fast.onDeck && !fast.died, `zone ${zi}: a fast sprung body did not land on the spring-high deck (${JSON.stringify(fast)})`)
            const slow = driveSpringHigh(zi, 200)
            ok(slow.spring && (!slow.onDeck || slow.died), `zone ${zi}: a slow body reached the spring-high deck (${JSON.stringify(slow)}) — the route is not earned by speed`)
        }
        // the proven route banks at least one deck ring per zone that has one
        let deckHit = 0
        const gD = s.replayScript(plan.script)
        for (const [zi, z] of ZONES.entries()) {
            if (!z.deckRings) continue
            let hit = 0
            for (const [rx, ry] of z.deckRings) {
                const k = z.rings.findIndex(r => r[0] === rx && r[1] === ry)
                if (k >= 0 && gD.taken.has(zi * 100 + k)) hit++
            }
            ok(hit >= 1, `zone ${zi}: the autopilot banked 0 of ${z.deckRings.length} spring-high deck rings — the deck route is not drivable`)
            deckHit += hit
        }
        ok(deckHit >= 2, `only ${deckHit} deck rings banked run-wide — spring-high routes are scenery`)
    }

    // #627 — EARLY LOOP: zone 1 shows a loop inside the first ~20s, zone 2 too.
    ok((ZONES[0].loops || []).length >= 1, 'zone 1 has no loop — every player must see one early')
    ok((ZONES[1].loops || []).length >= 1, 'zone 2 has no loop')
    const early = rec.loops.find(l => l.zone === 0)
    ok(early && early.tick <= 1200,
        `zone 1's loop was taken at tick ${early ? early.tick : '-'} — the ask is inside the first ~20s`)

    // #627 — ENEMIES: every zone carries drones, big enough to read on a phone.
    ok(s.DRONE_R >= 16, `drone radius ${s.DRONE_R} is too small to read at a glance`)
    ok(ZONES.every(z => (z.drones || []).length >= 2), 'a zone carries no enemies — every zone needs a visible threat')

    // FORK ON THE PROVEN ROUTE: the autopilot arrives fast, so the fast lane
    // IS the proven route — every sector commits, banks every deck ring, and
    // rejoins the low line. Without routeFork the run stays low and this dies.
    {
        let hi = 0, re = 0, hiRings = 0
        s.replayScript(plan.script, { onTick: (g) => {
            for (const e of g.ev) {
                if (e.type === 'fork' && e.route === 'high') hi++
                if (e.type === 'fork' && e.route === 'low') re++
                if (e.type === 'ring' && e.high) hiRings++
            }
        } })
        ok(hi === ZONES.length && re === ZONES.length,
            `the proven route used the fork in ${hi}/${ZONES.length} sectors — the speed gamble is not part of the autopilot's line`)
        const pay = ZONES.reduce((n, z) => n + z.highRings.length, 0)
        ok(hiRings === pay, `the proven route banked ${hiRings} high-deck rings, expected ${pay} — the fast lane pays nothing`)
    }

    // TALLY: each goal counts up a time bonus + a ring bonus (the whole run pays out)
    {
        const tallies = []
        s.replayScript(plan.script, { onTick: (g) => { for (const e of g.ev) if (e.type === 'tally') tallies.push(e) } })
        ok(tallies.length === ZONES.length, `expected a tally at each of the ${ZONES.length} goals, got ${tallies.length} — zoneTally is dead`)
        ok(tallies.some(t => t.total > 0), `no goal produced a tally bonus: ${JSON.stringify(tallies)}`)
    }

    // DURATION: the "longer zones" ask — each sector must take the autopilot
    // 60-90s (3600-5400 ticks). A zone that clears in seconds has no game.
    {
        const dur = []
        let start = 0
        s.replayScript(plan.script, { onTick: (g) => {
            for (const e of g.ev) if (e.type === 'goal') { dur.push(g.tick - start); start = g.tick }
        }})
        ok(dur.length === ZONES.length, `expected a goal in each of the ${ZONES.length} sectors, saw ${dur.length}`)
        for (let i = 0; i < ZONES.length; i++) {
            const t = dur[i] || 0
            ok(t >= 3600 && t <= 5400, `sector ${i} (${ZONES[i].name}) took ${(t / 60).toFixed(1)}s — the ask is 60-90s`)
        }
    }

    // independent margin re-measurement on the REPLAY (not the planner's hope):
    // for each jump pit, the real body must land >=12px past the far lip.
    const replayPits = new Map()
    ZONES.forEach((z, zi) => pitsOf(z).filter(p => !p.spring).forEach(p => replayPits.set(`${zi}:${p.far}`, { ...p, cleared: false })))
    let airborne = null
    const g2 = s.replayScript(plan.script, {
        onTick: (g) => {
            const gy = s.groundY(ZONES[g.zone], g.p.x)
            if (gy === null && !airborne) {
                const far = (pitsOf(ZONES[g.zone]).find(p => g.p.x >= p.near - 4 && g.p.x <= p.far) || {}).far
                airborne = { zone: g.zone, far }
            } else if (g.p.mode === 'track' && airborne) {
                const key = `${airborne.zone}:${airborne.far}`
                const p = replayPits.get(key)
                if (p && airborne.far) { p.margin = g.p.x - airborne.far; p.cleared = p.margin >= 12 }
                airborne = null
            }
            for (const e of g.ev) if (e.type === 'respawn' || e.type === 'die') { ok(false, 'a death occurred on the replayed proof route') }
        },
    })
    const jumpPits = [...replayPits.values()]
    ok(jumpPits.length >= 3, `expected >=3 jump pits, replay saw ${jumpPits.length}`)
    for (const p of jumpPits) ok(p.cleared, `a jump pit (far ${p.far}) was not cleared with >=12px margin (margin ${p.margin?.toFixed?.(1)})`)
    ok(g2.end === 'win' && g2.deaths === 0, 'the recorded script no longer wins cleanly')

    // determinism
    const a = s.replayScript(plan.script), b = s.replayScript(plan.script)
    ok(s.stateHash(a) === s.stateHash(b), 'two replays of one script disagree — the sim grew an RNG')
    const cut = plan.script.slice(0, 500).concat(plan.script.slice(501))
    ok(s.stateHash(s.replayScript(cut)) !== s.stateHash(a), 'the hash ignores a dropped command — a desync could hide')
}

// --------------------------------------------------------- waiting-seat ----
// #1828 — the WATCH seat must seat at EVERY phase, not just the clean ones. The
// drones sweep on ABSOLUTE ticks, so a greedy planRun declines at ~1/3 of spawn
// phases; seatPlan instead proves "coast k ≤ 6 clean ticks, THEN the win script"
// and carries the wait in the script. Regression: if the engine stops proving the
// wait, watchcheck's single-press gate goes red — and this section names WHY.
section('WAITING-SEAT (#1828: seatPlan proves "coast k, then win" at bad phases)')
{
    const advance = (t) => { const g = s.makeGame(); for (let i = 0; i < t; i++) { s.step(g, {}); s.maybeEnterLoop(g) } return g }
    // the measured bad phases from the issue (greedy planRun declines): 1,5,8,9,...
    // every one of them must now seat with a proven wait of 1..6 ticks.
    const BAD = [1, 5, 8, 9, 13, 17, 20, 21]
    const replayAt = (t, script) => {
        const g = advance(t)
        for (const inp of script) { if (g.end) break; s.step(g, inp); s.maybeEnterLoop(g) }
        return g
    }
    let seated = 0
    for (const t of BAD) {
        const seat = s.seatPlan(advance(t))
        // the script was proven k ticks LATER than t — replay it from t+wait.
        if (seat && seat.end === 'win' && seat.wait >= 0 && seat.wait <= 6
            && replayAt(t + seat.wait, seat.script).end === 'win') seated++
    }
    ok(seated === BAD.length, `only ${seated}/${BAD.length} measured bad phases got a proven waiting-seat that replays to a win`)
    // determinism: two seatPlans at one phase must agree on k, and the waited
    // script must win tick-for-tick from the state it was proven at.
    {
        const t = BAD[0]
        const p1 = s.seatPlan(advance(t)), p2 = s.seatPlan(advance(t))
        ok(!!p1 && p1.wait === p2.wait
            && s.stateHash(replayAt(t + p1.wait, p1.script)) === s.stateHash(replayAt(t + p2.wait, p2.script))
            && replayAt(t + p1.wait, p1.script).end === 'win',
            'seatPlan is not deterministic at a bad phase — the waiting-seat grew an RNG or lies about the win')
    }
}

// -------------------------------------------------------------- mutants ----
if (MUT) {
    section('MUTATIONS — each silenced rule MUST turn a named check red')
    for (const name of Object.keys(MUTANTS)) {
        const child = spawnSync(process.execPath, [process.argv[1]], {
            env: { ...process.env, RUNNER_MUT: name }, encoding: 'utf8',
        })
        const caught = child.status !== 0
        console.log(`  mut ${name}: ${caught ? 'caught' : 'SURVIVED (BAD)'}`)
        ok(caught, `mutant '${name}' SURVIVED — a check stopped touching this rule`)
    }
}

console.log(`\nrunnercheck: ${pass}/${pass + fails.length} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
fails.forEach(f => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
