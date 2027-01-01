// ICE CLIMBER CO-OP — the level audit. No browser, no dev server, ~1 s.
//
//   npm run icecheck              # solve every mountain + pin the rules
//   npm run icecheck -- --mutate  # put the load-bearing rules back to broken,
//                                 # watch the solver lose (a green mutant here
//                                 # means a check stopped touching the code)
//   npm run icecheck -- --map 2   # ASCII view of a mountain (bored = EMPTY)
//
// Why this exists (the issue's gate): the two muscles #70 asked for are the
// mutable tilemap and the second simultaneous input path. A mountain that
// cannot actually be bored is not a puzzle, and a co-op that a solo climber
// can finish is not co-op. None of that shows in a screenshot; all of it is
// decided in sim.js. The gate is the SAME closed-loop autopilot the attract
// demo runs — it may only speak like a player (per-tick two-player input
// vectors), and:
//
//   dig off      — the solver cannot leave the floor (tilemap not mutable)
//   shoulder off — THE STACK becomes impossible (co-op not geometric)
//   revive       — pinned: touch revives, and the audit's --mutate proves a
//                  revive-off run of the same forced accident does NOT recover
//   slack rule   — one fewer LIFE than the run consumes: still winnable
//   determinism  — replay hashes identical; one flipped input tick is not

import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { LEVELS, buildLevel } from '../src/games/IceClimber/levels.js'
import * as sim from '../src/games/IceClimber/sim.js'
import { plan, replay, nextMountain, BAIL_PER_MOUNTAIN } from '../src/games/IceClimber/planner.js'
import { plant, pull } from './lib/mutateguard.mjs'

const args = process.argv.slice(2)
const MUT = args.includes('--mutate')
const mapArg = args.includes('--map') ? +args[args.indexOf('--map') + 1] : null

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

if (mapArg !== null) {
    const meta = buildLevel(mapArg)
    console.log(`MOUNTAIN ${mapArg} — ${meta.name}  spawn(${meta.spawn.x}) carrot(${meta.carrot})`)
    for (let y = 0; y < sim.H; y++) {
        let line = ''
        for (let x = 0; x < sim.W; x++) {
            line += x === Math.floor(meta.spawn.x) && y === meta.spawn.y ? 'S'
                : x === meta.carrot[0] && y === meta.carrot[1] ? '@'
                    : meta.grid[y * sim.W + x] === sim.ICE ? '#'
                        : meta.grid[y * sim.W + x] === sim.ROCK ? '='
                            : meta.grid[y * sim.W + x] === sim.PLAT ? '-' : '.'
        }
        console.log(line)
    }
    process.exit(0)
}

// --------------------------------------------------- the full three-summit run ----
const t0 = Date.now()
const full = plan(sim.makeGame(buildLevel(0)))
const runMs = Date.now() - t0

section('THE ROUTE (the autopilot that IS the attract demo)')
ok(full.ok, `the autopilot did not finish the mountain range: end=${full.end} reason=${full.reason}`)
ok(runMs < 6000, `the solve took ${runMs} ms — the audit must stay a second, not a minute`)
ok(full.receipts.digs >= 60, `only ${full.receipts.digs} tiles punched — the route did not really bore the massif (mutable tilemap unused)`)
ok(full.receipts.stack === 1, `stack receipt ${full.receipts.stack} — THE STACK was not won by a climber on a climber`)
ok(full.receipts.dodges === 1, 'condor-pass phase-wait never ran')
{
    const aAct = full.script.filter(t => t.a.l || t.a.r || t.a.u).length
    const bAct = full.script.filter(t => t.b.l || t.b.r || t.b.u).length
    ok(aAct > 0 && bAct > 0, `input streams: A=${aAct} B=${bAct} ticks active — a dead key set is not a second player`)
    ok(full.script.every(t => 'a' in t && 'b' in t), 'a tick lacked one player\'s input vector')
}

// ----------------------------------------- #1653: the bail, scaled + resumable ----
section('BAIL (per remaining mountain, entry-relative)')
{
    const src = readFileSync(new URL('../src/games/IceClimber/planner.js', import.meta.url), 'utf8')
    ok(Number.isFinite(BAIL_PER_MOUNTAIN) && BAIL_PER_MOUNTAIN <= 12000,
        `BAIL_PER_MOUNTAIN=${BAIL_PER_MOUNTAIN} — the bail must stay trimmed (observed worst solve 4743 ticks; the old flat bail was 60000)`)
    ok(!/g\.tick < 60000/.test(src), 'planner still carries the flat 60000-tick bail — the #1653 trim regressed')
    ok(/g\.tick - entryTick < \(3 - g\.level\) \* BAIL_PER_MOUNTAIN/.test(src),
        'the bail loop no longer scales to the remaining mountains (#1653)')
    ok(full.script.length < BAIL_PER_MOUNTAIN,
        `full range burned ${full.script.length} script ticks vs a ${3 * BAIL_PER_MOUNTAIN}-tick fresh budget — headroom is not luck`)
    // Entry-relative accounting: an aged live state (a PROGNOSIS clone deep
    // in a session) gets its full remaining budget and still wins. An
    // absolute `g.tick < budget` bail would refuse this game instantly.
    const aged = sim.makeGame(buildLevel(2))
    aged.tick = 45000
    const ra = plan(aged)
    ok(ra.ok, `aged-state resume refused the route (${ra.end} ${ra.reason}) — the bail is not entry-relative`)
}

// ------------------------------------------- each mountain, alone, with proofs ----
for (let i = 0; i < LEVELS.length; i++) {
    section(`MOUNTAIN ${i} — ${LEVELS[i].name}`)
    const g = sim.makeGame(buildLevel(i))
    const r = plan(g)
    ok(r.ok || g.end === 'win', `${LEVELS[i].name}: not winnable alone (${g.end} ${r.reason})`)
    for (const token of LEVELS[i].proves) {
        if (token === 'dig') ok(g.climbers.reduce((n, c) => n + c.digs, 0) > 15, `${LEVELS[i].name}: 'dig' claimed but nobody bored anything`)
        if (token === 'shoulder') ok((r.receipts || {}).stack === 1 || g.climbers[0].y < 4, `${LEVELS[i].name}: 'shoulder' claimed with no head-stand`)
        if (token === 'dodge') ok((r.receipts || {}).dodges === 1, `${LEVELS[i].name}: 'dodge' claimed but the condor wait never ran`)
    }
    // SLACK RULE: one fewer of every supply the winning script consumes.
    // The consumed supply here is LIVES — deaths cost lives, and with zero
    // deaths a fresh -1 game must STILL be winnable (a single misstep must
    // not mathematically lose the game).
    const meta = buildLevel(i)
    const tight = sim.makeGame({ ...meta, lives: sim.CFG.lives - 1 })
    const rt = plan(tight)
    ok(rt.ok, `${LEVELS[i].name}: ZERO SLACK — with ${sim.CFG.lives - 1} lives the solver itself cannot win; a human who loses one has lost`)
}

// ------------------------------------------------------------- rule pins --------
section('RULE PINS (each one is the game, not a mood)')
{
    // punching a massif actually changes the map, and the change PERSISTS.
    // Measured on M1 ALONE: plan() carries on through M2/M3 and those
    // mountains' ice counts differ by design (#9556 stage silhouettes), so
    // counting the route's final grid would mix content change with mutation.
    const meta = buildLevel(0)
    const g = sim.makeGame(meta)
    const before = g.grid.filter(t => t === sim.ICE).length
    const one = plan(g)
    ok(one.ok, `pin run failed: ${one.reason}`)
    const m1 = sim.makeGame(meta)
    for (let i = 0; i < one.advanceAt[0]; i++) sim.step(m1, one.script[i])
    const after = m1.grid.filter(t => t === sim.ICE).length
    ok(before - after >= 20, `only ${before - after} ice cells destroyed across a won M1 — the tilemap is not mutable`)
}
{
    // un-punched ice blocks an upward climb; a bored shaft does not
    const g = sim.makeGame(buildLevel(0))
    g.beasts.length = 0   // mechanism pin — the animal is pinned in BEASTS, not here
    let t = 0
    for (; t < 900 && Math.abs(g.climbers[0].x - 8.5) > 0.12; t++) sim.step(g, { a: { r: 1 }, b: {} })
    const y0 = g.climbers[0].y
    for (let i = 0; i < 3; i++) sim.step(g, { a: { u: 1 }, b: {} })
    ok(g.climbers[0].y < y0 || g.climbers[0].climbing, 'UP under un-bored ice did not even grab the column')
}
{
    // condor downs (and spends a life); touch revives; revive-off does NOT.
    // Climbers are placed under the bird's start (setup rig) — the only
    // physics involved is the patrol clock.
    const g2 = sim.makeGame(buildLevel(1))
    g2.climbers[0].x = 12.4; g2.climbers[0].y = 6      // bird starts at 12.6
    let downAt = -1
    for (let t = 0; t < 60 && downAt < 0; t++) {
        sim.step(g2, { a: {}, b: {} })
        if (g2.events.some(e => e.type === 'down')) downAt = t
    }
    ok(downAt >= 0, 'a climber parked under the condor was never downed')
    ok(g2.lives === sim.CFG.lives - 1, `a down must cost exactly one shared life: lives=${g2.lives}`)
    ok(g2.climbers[1].y === 32 && !g2.climbers[1].down, 'the partner must survive on the floor')
    g2.climbers[1].x = g2.climbers[0].x; g2.climbers[1].y = g2.climbers[0].y
    g2.birds[0].x = 8.95            // park the bird at its far fence first:
    g2.birds[0].dir = 1             // a partner teleported into the band is
    sim.step(g2, { a: {}, b: {} })  // a second accident, not a rescue
    ok(!g2.climbers[0].down && g2.events.some(e => e.type === 'revive'),
        'touching the body did not revive — revive is dead')
    const g3 = sim.makeGame(buildLevel(1))
    sim.CFG.revive = false
    g3.climbers[0].x = 12.4; g3.climbers[0].y = 6
    for (let t = 0; t < 10; t++) sim.step(g3, { a: {}, b: {} })
    g3.birds[0].x = 8.95; g3.birds[0].dir = 1
    if (g3.climbers[0].down) { g3.climbers[1].x = g3.climbers[0].x; g3.climbers[1].y = g3.climbers[0].y }
    ok(g3.climbers[0].down && !g3.climbers[1].down, 'revive-off pin lost the wrong climber (setup bug, not a rule)')
    for (let t = 0; t < 20; t++) sim.step(g3, { a: {}, b: {} })
    sim.CFG.revive = true
    ok(g3.climbers[0].down, 'a touch revived with revive DISABLED — the rule switch is not wired')
}
// ------------------------------------------------ down-respawn: the reserve ----
section('DOWN-RESPAWN (the mountain gives the body back)')
{
    // Scout finding (#NEW): solo on the teaching mountain, a beast downed the
    // climber and the run soft-locked — nobody could reach the body and the
    // clock ran out on a life already spent. The original's answer is the
    // respawn rule: the hit costs the life, the body returns to the bottom.
    // Touch-revive stays the fast path (checked first, same tick); the timer
    // is only what a body nobody reaches gets.
    const knock = (g) => {
        g.climbers[0].x = 12.4; g.climbers[0].y = 6   // the proven rig above: under the condor
        for (let t = 0; t < 60; t++) {
            sim.step(g, { a: {}, b: {} })
            if (g.climbers[0].down) return t
        }
        return -1
    }
    const g = sim.makeGame(buildLevel(1))
    ok(knock(g) >= 0, 'setup rig lost the down — cannot test respawn')
    ok(g.lives === sim.CFG.lives - 1, 'the down costs one life')
    const livesAtDown = g.lives
    for (let i = 0; i < sim.CFG.downRespawnTicks - 2; i++) sim.step(g, { a: {}, b: {} })
    ok(g.climbers[0].down, 'must stay down until the timer is up')
    sim.step(g, { a: {}, b: {} })
    ok(!g.climbers[0].down, 'a downed climber nobody reaches must get back up')
    ok(g.climbers[0].x === g.spawn.x && g.climbers[0].y === g.spawn.y,
        `respawn must put the body at the floor (${g.climbers[0].x},${g.climbers[0].y})`)
    ok(g.lives === livesAtDown, 'respawn must not charge another life — the down already charged it')
    ok(g.events.some(e => e.type === 'respawn' && e.who === 0), 'respawn must emit an event (the shell speaks it)')
    ok(!g.end, 'respawn must not end the game — the run continues')
    // The partner's touch stays strictly faster: reach the body and the timer
    // never fires.
    const g2 = sim.makeGame(buildLevel(1))
    ok(knock(g2) >= 0, 'setup rig lost the down (race test)')
    g2.climbers[1].x = g2.climbers[0].x; g2.climbers[1].y = g2.climbers[0].y
    g2.birds[0].x = 8.95; g2.birds[0].dir = 1   // park the bird: a partner teleported into the band is an accident, not a rescue
    sim.step(g2, { a: {}, b: {} })
    ok(!g2.climbers[0].down && g2.events.some(e => e.type === 'revive'),
        'touch-revive must still win the race — respawn is the reserve, not a replacement')
    ok(!g2.events.some(e => e.type === 'respawn'), 'a touch-revived climber must never emit respawn')
    // The flag gates it: off means the body never gets up (the revive-off pin
    // above depends on a down being able to persist).
    const g3 = sim.makeGame(buildLevel(1))
    sim.CFG.downRespawn = false
    try {
        ok(knock(g3) >= 0, 'setup rig lost the down (flag-off test)')
        for (let i = 0; i < sim.CFG.downRespawnTicks + 30; i++) sim.step(g3, { a: {}, b: {} })
        ok(g3.climbers[0].down, 'downRespawn=false must never resurrect')
    } finally { sim.CFG.downRespawn = true }
}
// ------------------------------------------------------- ground beasts #9465 ----
section('BEASTS (#9465: the animal owns the floor row)')
{
    // Every mountain walks with one, and the band obeys two geometry laws:
    // its reach never touches an idle spawn, and it lives only where a full
    // jump exists — the open approach. Under the massif the jump ceiling is
    // 0.5 and a beast there would be a wall, not a dodge.
    for (let i = 0; i < LEVELS.length; i++) {
        const meta = buildLevel(i)
        const g = sim.makeGame(meta)
        ok(g.beasts.length === 1, `${meta.name}: ${g.beasts.length} beasts — every mountain walks with exactly one`)
        const e = g.beasts[0]
        const reach = sim.CFG.hw + e.hw
        ok(e.min - reach > meta.spawn.x,
            `${meta.name}: beast reach ${(e.min - reach).toFixed(2)} touches the spawn ${meta.spawn.x} — an idle climber dies before the walk`)
        ok(e.max < 5,
            `${meta.name}: beast band reaches the massif flank (col 5) — the dodge stall lives at the face, the band must stay in the open approach`)
        ok(e.y === sim.H - 2, `${meta.name}: beast feet at y=${e.y}, not the floor row ${sim.H - 2}`)
    }
}
{
    // Walking into a beast downs the climber, spends one shared life, and the
    // event names the cause. This is the pin the `beast=false` mutant kills.
    const g = sim.makeGame(buildLevel(0))
    g.climbers[0].x = 2.5
    let downAt = -1
    for (let t = 0; t < 90 && downAt < 0; t++) {
        sim.step(g, { a: { r: 1 }, b: {} })
        if (g.events.some(e => e.type === 'down')) downAt = t
    }
    ok(downAt >= 0, 'a climber walking the corridor into a beast was never downed')
    ok(g.events.some(e => e.type === 'down' && e.cause === 'beast'), 'the down did not name the beast')
    ok(g.lives === sim.CFG.lives - 1, `a beast down must cost exactly one shared life: lives=${g.lives}`)
    ok(g.climbers[1].y === 32 && !g.climbers[1].down, 'the beast took the wrong climber (setup bug, not a rule)')
}
{
    // The dodge is a skill, not a lottery: the player policy the planner's hop
    // gate implements — walk right, tap JUMP when a CLOSING beast sits inside
    // the hop window [1.9, 2.5] (the rise of 2.1 clears the animal's 1.0 with
    // the crossing finishing mid-air) — crosses the whole band with the
    // climber alive and the jump counted.
    const g = sim.makeGame(buildLevel(0))
    const c = g.climbers[0]
    c.x = 2.5
    let crossed = false
    for (let t = 0; t < 240 && !crossed; t++) {
        const e = g.beasts[0]
        const dx = e.x - c.x
        const hop = c.grounded && dx > 0 && dx >= 1.9 && dx <= 2.5 && dx * e.dir < 0
        sim.step(g, { a: hop ? { r: 1, j: 1 } : { r: 1 }, b: {} })
        crossed = c.x > 5.6 && !c.down   // past the band's right reach (4.8 + 0.75)
    }
    ok(crossed, `the timed hop did not cross the band (x=${c.x.toFixed(2)}, down=${c.down}) — the dodge is a lottery`)
    ok(c.jumps >= 1, 'the crossing never jumped — the policy walked through the animal')
    ok(!c.down, 'the timed hop still ate the beast — the rise of 2.1 does not clear 1.0')
}

// ------------------------------------------- the swooping nitpickers ----
section('THE NITPICKERS (#12901: the sine-swoop — a clock you read, never a coin flip)')
{
    // Placement: M0 teaches nothing in the air (the teach-mountain stays
    // clean); CONDOR PASS flies a single-file pair in phase — the offset
    // (0.8) is what breaks the mirror pair's wall, where one bird always
    // sat inside the landing reach; THE STACK flies one bird a quarter-cycle
    // out so its dive never rhymes with the pass above.
    const l0 = buildLevel(0), l1 = buildLevel(1), l2 = buildLevel(2)
    ok(!(l0.nitpickers || []).length, 'FIRST FROST grew a nitpicker — the teach mountain must stay clean')
    ok(l1.nitpickers.length === 2 && l1.nitpickers[0].phase === l1.nitpickers[1].phase,
        'CONDOR PASS pair is not in phase — the layering IS the formation')
    ok(Math.abs(Math.abs(l1.nitpickers[0].x - l1.nitpickers[1].x) - 0.8) < 1e-9,
        `CONDOR PASS pair offset is not the single-file 0.8 (${Math.abs(l1.nitpickers[0].x - l1.nitpickers[1].x)})`)
    ok(l2.nitpickers.length === 1 && Math.abs(l2.nitpickers[0].phase - Math.PI / 2) < 1e-9,
        'THE STACK nitpicker is missing or not a quarter-cycle out')

    const g = sim.makeGame(l1)
    ok(g.nitpickers.length === 2, 'makeGame did not birth the nitpickers')
    // The law is pure in t: y lives inside the amp band, and it never rests.
    let inBand = true
    for (let t = 0; t < 400; t++) {
        sim.step(g, { a: {}, b: {} })
        for (const b of g.nitpickers)
            if (b.y < b.baseY - b.amp - 1e-9 || b.y > b.baseY + b.amp + 1e-9) inBand = false
    }
    ok(inBand, 'a nitpicker left its amp band — the law is no longer pure in t')
    // The hash sees the bird: a clone that ignored g.nitpickers would fork the world.
    const h0 = sim.stateHash(g)
    const c2 = sim.cloneGame(g)
    c2.nitpickers[0].y += 0.5
    ok(sim.stateHash(c2) !== h0, 'stateHash is blind to nitpickers — the replay can fork silently')
    ok(c2.nitpickers !== g.nitpickers && c2.nitpickers[0] !== g.nitpickers[0],
        'cloneGame aliased the nitpickers — the clone is not a world of its own')
    // The cry: the in-phase pair answers together — the formation's signature.
    // One cry per bird per period, at the apex's commit: the top of the
    // 320-tick sine is t=240, and the bird leaves its highest point a few
    // ticks later — the cry is the read before the bite, never before the top.
    const g2 = sim.makeGame(l1)
    let cries = 0
    const cryAt = []
    for (let t = 0; t < 320; t++) {
        sim.step(g2, { a: {}, b: {} })
        for (const ev of g2.events) if (ev.type === 'nitpick') { cries++; cryAt.push(t) }
    }
    ok(cries === 2, `the in-phase pair cried ${cries} time(s) in one period — the clock must speak once per swoop, per bird`)
    ok(cryAt.length === 2 && cryAt[0] === cryAt[1],
        `the two cries did not land on one tick (${cryAt}) — the layering broke`)
    ok(cryAt[0] > 240 && cryAt[0] < 275,
        `the cry landed at t=${cryAt[0]} — not at the apex's commit (just past the top of a 320-tick sine)`)
}
{
    // The hit law, pinned at both ends: the DIP side kills the walker
    // (the bird's body reaches into the standing span), the APEX side kills
    // the jumper (the hovering body reaches into the hop arc). One rule,
    // two readings — the sine is the whole tell. The rig, not the rule: the
    // bear's band overlaps the patrol, so the geometry pins clear it — the
    // bear's own law has its own section.
    const dipSetup = (g) => {
        const b = g.nitpickers[0]
        b.t = b.period * 0.25 - 1                   // next step lands t=80: sin=+1, the dip's low end
        g.beasts = []                               // the band is the swooper's scene here
        g.climbers[0].x = b.x                       // over the walker
        g.climbers[1].x = 1.5                       // out of the revive touch
    }
    const dip = () => {
        const g = sim.makeGame(buildLevel(1))
        dipSetup(g)
        sim.step(g, { a: {}, b: {} })
        return g.climbers[0].down && g.events.some(ev => ev.type === 'down' && ev.cause === 'nitpicker')
    }
    ok(dip(), 'the dip side no longer kills the walker — the body no longer reaches the standing span')
    const hover = () => {
        const g = sim.makeGame(buildLevel(1))
        const b = g.nitpickers[0]
        b.t = b.period * 0.75 - 1                   // next step lands t=240: sin=-1, the apex
        const c = g.climbers[0]
        c.x = b.x
        c.y = b.baseY - b.amp + sim.CFG.h - 0.1     // the body spanned the bird at its post-step apex
        c.vy = -0.05; c.grounded = false; c.climbing = false
        g.beasts = []
        g.climbers[1].x = 1.5
        sim.step(g, { a: { u: 1 }, b: {} })
        return c.down && g.events.some(ev => ev.type === 'down' && ev.cause === 'nitpicker')
    }
    ok(hover(), 'the apex side no longer kills the jumper — the hovering body lost the hop arc')
    // The shield holds for the nitpicker too: the invulnerability after a
    // revive is the mountain's mercy, not a bear-band privilege.
    const shielded = () => {
        const g = sim.makeGame(buildLevel(1))
        dipSetup(g)
        g.climbers[0].invuln = 60
        sim.step(g, { a: {}, b: {} })
        return !g.climbers[0].down
    }
    ok(shielded(), 'invulnerability did not shield the climber from the nitpicker — the mercy has a hole')
    // One life, honestly spent: the down is a life, not a slap.
    {
        const g = sim.makeGame(buildLevel(1))
        dipSetup(g)
        const lives0 = g.lives
        sim.step(g, { a: {}, b: {} })
        ok(g.lives === lives0 - 1, `the nitpicker down did not cost a life (${lives0} → ${g.lives})`)
    }
}
// ------------------------------------------------- the trailhead pair ----
section('THE TRAILHEAD PAIR (#12825: two bodies side by side, like the original)')
{
    // The totem: both climbers on ONE point read as one figure — the first
    // frame of every run and of the attract demo must show TWO climbers,
    // side by side on the floor row, P1 west (the original's order).
    for (let i = 0; i < LEVELS.length; i++) {
        const meta = buildLevel(i)
        const g = sim.makeGame(meta)
        const [a, b] = g.climbers
        ok(a.x !== b.x, `${meta.name}: the spawn is a totem — both climbers on one point`)
        ok(a.x < b.x, `${meta.name}: P1 does not start west of P2`)
        ok(Math.abs(a.y - meta.spawn.y) < 1e-9 && Math.abs(b.y - meta.spawn.y) < 1e-9,
            `${meta.name}: the pair is not side by side on the floor row`)
        // the quiet window: east of the post's grab zone, west of the band's
        // reach — an idle member is never touched and never auto-grabs
        const e = g.beasts[0]
        const reach = sim.CFG.hw + e.hw
        const zone = meta.hammer[0] + 1.3
        ok(a.x > zone && b.x < e.min - reach,
            `${meta.name}: the pair (${a.x.toFixed(2)}/${b.x.toFixed(2)}) sits outside the quiet window [${zone.toFixed(2)}, ${(e.min - reach).toFixed(2)}]`)
    }
    // the mountain change re-seats the pair — never the totem
    const seated = sim.makeGame(buildLevel(0))
    nextMountain(seated)
    ok(seated.climbers[0].x !== seated.climbers[1].x && seated.climbers[0].x < seated.climbers[1].x,
        'nextMountain re-seated the totem — the pair must survive the mountain change')
    // and the idle law holds from the PAIR's own spots: a run with no input
    // never downs either body and never takes the hammer off the post
    for (let i = 0; i < LEVELS.length; i++) {
        const idle = sim.makeGame(buildLevel(i))
        for (let t = 0; t < 600 && !idle.end; t++) sim.step(idle, {})
        ok(!idle.climbers.some(c => c.down), `${LEVELS[i].name}: an idle pair was touched — the quiet window is a lie`)
        ok(!idle.hammerTaken, `${LEVELS[i].name}: an idle body auto-grabbed the hammer — the detour is gone`)
    }
}
// ------------------------------------------------- the ceiling answers ----
section('THE CEILING ANSWERS (#12901: falling icicles — deep-gap bundle item 1)')
{
    // Placement doctrine: FIRST FROST is the no-hazard teach mountain; the
    // other two each hang two spikes in the corridor ceiling (the massif's
    // underside, y=30) flanking the taught bore column 8 — the proven route
    // walks clean, an off-column punch is the gamble.
    ok(!buildLevel(0).icicles?.length, 'FIRST FROST carries icicles — the teach mountain is no-hazard doctrine')
    for (let i = 1; i < LEVELS.length; i++) {
        const meta = buildLevel(i)
        const g = sim.makeGame(meta)
        ok(g.icicles.length === 2, `${meta.name}: ${g.icicles.length} icicles — the ceiling must hang two`)
        ok(g.icicles.every(ic => ic.state === 'hang' && ic.y === sim.ICICLE_CEIL_Y),
            `${meta.name}: an icicle does not hang from the corridor ceiling (y=${sim.ICICLE_CEIL_Y})`)
        ok(g.icicles.every(ic => ic.col !== 8), `${meta.name}: an icicle hangs over the taught bore column 8`)
        ok(g.icicles.every(ic => ic.x === ic.col + 0.5), `${meta.name}: an icicle is not centred in its column`)
    }
    // the mountain change rebuilds the ceiling — a stale spike never survives
    const seated = sim.makeGame(buildLevel(0))
    nextMountain(seated)
    ok(seated.icicles.length === 2 && seated.icicles.every(ic => ic.state === 'hang'),
        'nextMountain did not re-hang the ceiling for the next mountain')
}
{
    // Hang is inert: with no body under the column the spike is scenery —
    // 200 idle ticks, no state change, no icicle event at all.
    const g = sim.makeGame(buildLevel(1))
    for (const e of g.beasts) e.stun = 1e9   // isolate the spike from the band
    let evs = 0
    for (let t = 0; t < 200; t++) { sim.step(g); evs += g.events.filter(e => e.type.startsWith('icicle')).length }
    ok(g.icicles.every(ic => ic.state === 'hang'), `an untriggered icicle moved on its own: ${g.icicles.map(i => i.state)}`)
    ok(evs === 0, `an untriggered icicle made ${evs} events — hang must be inert`)
}
{
    // The tell: a body walking into the trigger column starts the shake, and
    // the shake is long enough to read (the bear's own tell law, widened).
    const g = sim.makeGame(buildLevel(1))
    for (const e of g.beasts) e.stun = 1e9
    const c = g.climbers[0]
    c.x = 5.2; c.y = 32; c.grounded = true
    let told = -1
    for (let t = 0; t < 60 && told < 0; t++) {
        sim.step(g, { a: { r: 1 }, b: {} })
        if (g.events.some(e => e.type === 'icicleTell')) told = t
    }
    ok(told >= 0, 'walking into the icicle column never started the tell')
    ok(g.icicles[0].state === 'shake', `the tell did not shake the spike (state=${g.icicles[0].state})`)
    ok(sim.CFG.icicleShake >= 24, `icicleShake=${sim.CFG.icicleShake} — the tell must out-read the bear's 24-tick crouch`)
}
{
    // The dodge is a skill, not a lottery: enter, step out during the shake —
    // the body lives, the spike takes the floor, no life is spent.
    const g = sim.makeGame(buildLevel(1))
    for (const e of g.beasts) e.stun = 1e9
    // …and the swooper, same isolation as the band: the exit walk steps WEST,
    // straight through the nitpicker patrol (max x 5.2, reach ~5.95). The two
    // laws are proven apart — the dive in its own section, the composed world
    // by the planner gate below — so this block proves the spike alone.
    g.nitpickers.length = 0
    const c = g.climbers[0]
    c.x = 5.2; c.y = 32; c.grounded = true
    let told = false, out = false
    for (let t = 0; t < 200; t++) {
        const inp = { a: {}, b: {} }
        if (!told) { inp.a.r = 1; if (g.events.some(e => e.type === 'icicleTell')) told = true }
        else if (!out) { inp.a.l = 1; if (c.x < 5.4) out = true }
        sim.step(g, inp)
    }
    ok(out, 'the dodging climber never made it out of the column')
    ok(!c.down && g.lives === sim.CFG.lives, `the readable dodge still cost a life (down=${c.down} lives=${g.lives})`)
    ok(g.icicles[0].state === 'gone', `the dodged spike never broke (state=${g.icicles[0].state})`)
    ok(g.events.some(e => e.type === 'icicleBreak') || g.icicles[0].state === 'gone',
        'the spike that missed did not report its break')
}
{
    // The hit: stand in the column through the release — down, the cause is
    // named, exactly one shared life, and the spike is spent on the body.
    const g = sim.makeGame(buildLevel(1))
    for (const e of g.beasts) e.stun = 1e9
    const c = g.climbers[0]
    c.x = 6.5; c.y = 32; c.grounded = true; c.vy = 0
    let downAt = -1
    for (let t = 0; t < 200 && downAt < 0; t++) { sim.step(g, { a: {}, b: {} }); if (g.events.some(e => e.type === 'down')) downAt = t }
    ok(downAt >= 0, 'standing in the icicle column was never downed — the hazard is a ghost')
    ok(g.events.some(e => e.type === 'down' && e.cause === 'icicle'), 'the down did not name the icicle')
    ok(g.lives === sim.CFG.lives - 1, `an icicle down must cost exactly one shared life: lives=${g.lives}`)
    ok(g.icicles[0].state === 'gone', `the spike that hit did not break (state=${g.icicles[0].state})`)
    ok(!g.climbers[1].down && g.climbers[1].y === 32, 'the icicle took the wrong climber (setup bug, not a rule)')
    // the fall must not outrun the hit box: at max fall speed the body is 1.5
    // tall, so one tick of travel can never skip the overlap window
    ok(sim.CFG.maxFall < 1.5, `maxFall=${sim.CFG.maxFall} — a falling spike can tunnel through a body`)
}
{
    // The dig trigger: the tile the spike hangs from is punched away (the
    // bore law at work — hammer and punch both qualify) and the ceiling
    // answers even with no body under it now.
    const g = sim.makeGame(buildLevel(1))
    for (const e of g.beasts) e.stun = 1e9
    g.grid[29 * sim.W + 6] = sim.EMPTY
    let told = false, broke = false
    for (let t = 0; t < 200 && !broke; t++) {
        sim.step(g, { a: {}, b: {} })
        if (g.events.some(e => e.type === 'icicleTell')) told = true
        if (g.events.some(e => e.type === 'icicleBreak')) broke = true
    }
    ok(told, 'punching the ceiling tile away never shook the icicle loose')
    ok(broke && g.icicles[0].state === 'gone', `the loose spike never broke (told=${told} state=${g.icicles[0].state})`)
    ok(!g.climbers.some(c => c.down) && g.lives === sim.CFG.lives,
        'the loose spike downed a body that was nowhere near it')
    // and the trigger law is the ceiling LINE: a body above it (the shelf
    // walks, the stack) can never trip a corridor spike
    const shelf = sim.makeGame(buildLevel(2))
    for (const e of shelf.beasts) e.stun = 1e9
    shelf.climbers[0].x = 6.5; shelf.climbers[0].y = 6; shelf.climbers[0].grounded = true
    for (let t = 0; t < 120; t++) sim.step(shelf, { a: {}, b: {} })
    ok(shelf.icicles.every(ic => ic.state === 'hang'),
        'a body on the SHELF tripped a corridor icicle — the trigger law is the ceiling line, not the column')
}
{
    // The clone must copy the spikes — the hop gate and the condor phase both
    // dry-run on clones, and an aliased icicle would rewrite the live mountain.
    const g = sim.makeGame(buildLevel(1))
    const t = sim.cloneGame(g)
    t.icicles[0].state = 'shake'
    ok(g.icicles[0].state === 'hang', 'cloneGame aliased the icicles — a dry run would shake the live ceiling')
}
section('THE MOVING ICE (#12901 item 4: the floor has variety)')
{
    // Placement doctrine: FIRST FROST is the teach mountain — no new
    // furniture. CONDOR PASS gets a horizontal slider over the corridor's
    // east end; THE STACK a vertical lift on col 13, the one column open on
    // all three mountains. Each mountain's floor plan is pairwise distinct —
    // the audit pins the identity so no future edit flattens the three back
    // into one ice-column plan.
    const g0 = sim.makeGame(buildLevel(0)), g1 = sim.makeGame(buildLevel(1)), g2 = sim.makeGame(buildLevel(2))
    ok(g0.slabs.length === 0, 'FIRST FROST carries slabs — the teach mountain introduces no new furniture')
    ok(g1.slabs.length === 1 && g1.slabs[0].kind === 'slide', 'CONDOR PASS has no horizontal slider over the corridor')
    ok(g2.slabs.length === 1 && g2.slabs[0].kind === 'lift', 'THE STACK has no vertical lift on col 13')
    const plan = (g) => JSON.stringify(g.slabs.map(s => [s.kind, s.x, s.y, s.hw, s.min, s.max]))
    ok(plan(g0) !== plan(g1) && plan(g1) !== plan(g2) && plan(g0) !== plan(g2),
        'the three floor plans are no longer pairwise distinct — the variety regressed to one plan')

    // Fence law: a slab is stage fabric, never a bore bypass. The west reach
    // stays east of col 9 (the taught bore is col 8) and the topmost reach
    // stays far below the shelf row (y=6): no slab can ever stand a body up
    // toward the shelf or the bore.
    for (const g of [g1, g2]) for (const s of g.slabs) {
        const west = s.kind === 'lift' ? s.x - s.hw : s.min - s.hw
        ok(west > 9.5, `the slab fence reaches west to ${west.toFixed(1)} — the bore-bypass doctrine is broken`)
        const top = s.kind === 'lift' ? s.min : s.y
        ok(top > 7, `the slab rises to y=${top} — the shelf row is no longer above every slab's reach`)
    }

    // Geometry law: the swept band never enters a solid cell. The carry snaps
    // a body along the sweep and solidColsBlock is NOT consulted, so a band
    // that touched a wall would shove the body into it. Sample the whole
    // fence-to-fence sweep; every cell the band covers must be EMPTY.
    // (Strict epsilons: THE STACK's band ends exactly at the wall face x=14.0
    // — touching a face is not entering a cell.)
    const sweepBlocked = (g, s) => {
        const eps = 1e-6
        const lift = s.kind === 'lift'
        for (let t = s.min; t <= s.max + eps; t += 0.05) {
            const x0 = lift ? s.x - s.hw : t - s.hw, x1 = lift ? s.x + s.hw : t + s.hw
            const y0 = lift ? t : s.y, y1 = y0 + sim.SLAB_H
            for (let r = Math.floor(y0 + eps); r <= Math.floor(y1 - eps); r++)
                for (let c = Math.floor(x0 + eps); c <= Math.floor(x1 - eps); c++)
                    if (g.grid[r * sim.W + c] !== sim.EMPTY) return `cell(${c},${r})=${g.grid[r * sim.W + c]}`
        }
        return null
    }
    for (const [g, name] of [[g1, 'CONDOR PASS'], [g2, 'THE STACK']]) for (const s of g.slabs) {
        const bad = sweepBlocked(g, s)
        ok(!bad, `${name}: the slab sweep enters ${bad} — the carry would shove a body into solid`)
    }

    // Carry law: a grounded body rides the slab — the position tracks the
    // sweep every tick (the carry snaps the displacement, the landing law
    // re-catches). First the dwell: the held slab is a clock that has not
    // started. Then the ride: the rider moves with the band, feet on it.
    {
        const g = g1
        for (const e of g.beasts) e.stun = 1e9
        const c = g.climbers[0], s = g.slabs[0]
        c.x = 11.5; c.y = s.y; c.grounded = true; c.onSlab = s.id
        for (let t = 0; t < 50; t++) sim.step(g, { a: {}, b: {} })
        ok(s.x === 11.0, 'the slider left its west fence before the hold expired — the dwell is not a clock to read')
        ok(c.grounded && Math.abs(c.y - 31.5) < 0.01 && c.onSlab === s.id,
            'a rider standing on the held slider fell or drifted — the carry lost the body')
        s.hold = 0
        const sx = s.x
        for (let t = 0; t < 30; t++) sim.step(g, { a: {}, b: {} })
        ok(Math.abs((c.x - 11.5) - (s.x - sx)) < 0.05 && c.grounded && Math.abs(c.y - 31.5) < 0.01,
            `the rider did not ride the moving slab (ride=${(c.x - 11.5).toFixed(3)} vs sweep=${(s.x - sx).toFixed(3)}) — the carry is not load-bearing`)
    }

    // Jump-off law: the slab is not a trap. THE STACK mid-shaft: col 13 is
    // open rows 1-31, the full rise clears. CONDOR PASS at x=10.5: col 10
    // carries no spur above (the spur is cols 11-12), so the full rise
    // clears there too. (Under the spur the head clamp is honest — apex is
    // the slab itself — and the body can still walk off or drop through.)
    {
        const g = g2
        for (const e of g.beasts) e.stun = 1e9
        const c = g.climbers[0], s = g.slabs[0]
        c.x = s.x; c.y = 24; s.y = 24; s.hold = 0; c.grounded = true; c.onSlab = s.id
        let minY = 24
        for (let t = 0; t < 30; t++) { sim.step(g, { a: { j: 1 }, b: {} }); minY = Math.min(minY, c.y) }
        ok(24 - minY >= 1.0, `the lift mid-shaft gave only ${(24 - minY).toFixed(2)} of rise — the slab is a trap`)
    }
    {
        const g = sim.makeGame(buildLevel(1))
        for (const e of g.beasts) e.stun = 1e9
        const c = g.climbers[0]
        c.x = 10.5; c.y = g.slabs[0].y; c.grounded = true; c.onSlab = g.slabs[0].id
        const y0 = c.y
        let minY = c.y
        for (let t = 0; t < 30; t++) { sim.step(g, { a: { j: 1 }, b: {} }); minY = Math.min(minY, c.y) }
        ok(y0 - minY >= 1.0, `the slider at x=10.5 gave only ${(y0 - minY).toFixed(2)} of rise — the jump-off is blocked`)
    }

    // Up-through law: the band is never a ceiling — a body jumping from the
    // corridor floor passes up THROUGH it (apex 29.9 clears the slab top
    // 31.5) and lands on it from above. PLAT's own law, in the landing
    // law's voice. And the classic drop-through (#3151) reaches the moving
    // ice: DOWN answers like the shelf does.
    {
        const g = sim.makeGame(buildLevel(1))
        for (const e of g.beasts) e.stun = 1e9
        const c = g.climbers[0], s = g.slabs[0]
        c.x = 10.5; c.y = 32; c.grounded = true; c.onSlab = -1
        let apex = 32
        for (let t = 0; t < 30; t++) { sim.step(g, { a: { j: 1 }, b: {} }); apex = Math.min(apex, c.y) }
        ok(apex < s.y - 0.05, `the jump from the floor stopped at ${apex.toFixed(2)} — the slab band acted as a ceiling`)
        for (let t = 0; t < 60; t++) sim.step(g, { a: {}, b: {} })
        ok(c.grounded && c.onSlab === s.id && Math.abs(c.y - 31.5) < 0.01,
            'the body never landed on the slab from above — the landable-from-above law regressed')
    }
    {
        const g = sim.makeGame(buildLevel(1))
        for (const e of g.beasts) e.stun = 1e9
        const c = g.climbers[0], s = g.slabs[0]
        c.x = 11.5; c.y = s.y; c.grounded = true; c.onSlab = s.id
        sim.step(g, { a: { d: 1 }, b: {} })
        ok(g.events.some(e => e.type === 'drop' && e.way === 'slab'), 'the slab did not answer DOWN — the drop-through never reached the moving ice')
        for (let t = 0; t < 40; t++) sim.step(g, { a: {}, b: {} })
        ok(c.grounded && c.y === 32 && c.onSlab === -1, 'the dropped body never reached the corridor floor — the band wedged it')
    }

    // Boarding law: THE STACK's bottom fence waits at y=30 — the full jump
    // from the corridor floor (apex 29.9) clears the slab top and the catch
    // takes it. The dwell makes the window a clock to read, not a coin flip.
    {
        const g = sim.makeGame(buildLevel(2))
        for (const e of g.beasts) e.stun = 1e9
        const c = g.climbers[0], s = g.slabs[0]
        c.x = s.x; c.y = 32; c.grounded = true; c.onSlab = -1
        let apex = 32
        for (let t = 0; t < 30; t++) { sim.step(g, { a: { j: 1 }, b: {} }); apex = Math.min(apex, c.y) }
        ok(apex < 30, `the jump from the floor never cleared the lift's bottom fence (apex=${apex.toFixed(3)}) — boarding is a coin flip`)
        for (let t = 0; t < 45; t++) sim.step(g, { a: {}, b: {} })
        ok(c.grounded && c.onSlab === s.id && Math.abs(c.y - 30) < 0.01,
            'the body never landed on the waiting lift — the bottom fence is not boardable')
    }

    // Dismount law: THE STACK's lift waits at the top long enough to step
    // off WEST onto the serac top (cols 11-12, surface y=18) — the grid
    // law's own shoulder takes the body at the slab's tolerance edge.
    {
        const g = g2
        for (const e of g.beasts) e.stun = 1e9
        const c = g.climbers[0], s = g.slabs[0]
        c.x = 13.5; c.y = 18; s.y = 18; s.hold = 90; c.grounded = true; c.onSlab = s.id
        for (let t = 0; t < 30; t++) sim.step(g, { a: { l: 1 }, b: {} })
        ok(c.grounded && Math.abs(c.y - 18) < 0.01 && c.x <= 12.9 && c.onSlab === -1,
            `the lift top never handed the body to the serac (x=${c.x.toFixed(2)} y=${c.y.toFixed(2)} onSlab=${c.onSlab}) — the dismount is broken`)
    }

    // Motion law: the slab is a clock — held at the fence, then it moves.
    // 50 ticks in it is still held; 110 ticks in it has left the fence.
    {
        const ga = sim.makeGame(buildLevel(1)), gb = sim.makeGame(buildLevel(2))
        const sa = ga.slabs[0], sb = gb.slabs[0]
        for (let t = 0; t < 50; t++) sim.step(ga, { a: {}, b: {} })
        ok(sa.x === 11.0, 'the slider moved before its hold expired — the dwell is gone')
        for (let t = 0; t < 60; t++) sim.step(ga, { a: {}, b: {} })
        ok(sa.x > 11.0 && sa.x <= 12.6, `the slider never left its fence after 110 ticks (x=${sa.x}) — the motion regressed`)
        for (let t = 0; t < 50; t++) sim.step(gb, { a: {}, b: {} })
        ok(sb.y === 30, 'the lift left its bottom fence before the hold expired — the dwell is gone')
        for (let t = 0; t < 60; t++) sim.step(gb, { a: {}, b: {} })
        ok(sb.y < 30 && sb.y >= 18, `the lift never rose after 110 ticks (y=${sb.y}) — the motion regressed`)
    }

    // The clone must copy the slabs — the planner's dry runs step clones,
    // and an aliased band would move the live mountain's fence.
    {
        const g = sim.makeGame(buildLevel(2))
        const t = sim.cloneGame(g)
        t.slabs[0].y = 25
        ok(g.slabs[0].y === 30, 'cloneGame aliased the slab — a dry run would move the live lift')
    }
}
// --------------------------------------------------------------- the hammer ----
section('THE HAMMER (#9556: the floor has counterplay)')
{
    // the post hands its hammer to the first body that reaches it — and the
    // post itself sits west of the beast band's whole reach, a detour not a gamble
    for (let i = 0; i < LEVELS.length; i++) {
        const meta = buildLevel(i)
        const g = sim.makeGame(meta)
        ok(!!g.hammer, `${meta.name}: no hammer post stocked`)
        const reach = sim.CFG.hw + g.beasts[0].hw
        ok(meta.hammer[0] + 1.3 < meta.beasts[0].min - reach,
            `${meta.name}: the hammer post's grab zone touches the beast band — grabbing it is a gamble, not a detour`)
    }
    const g = sim.makeGame(buildLevel(0))
    g.climbers[0].x = 1.5   // inside the post's grab zone; the partner at the trailhead's east spot is outside it
    sim.step(g, {})
    ok(g.events.some(e => e.type === 'hammer') && g.hammerWho === 0 && g.hammerT === sim.CFG.hammerTime,
        'the post did not hand over the hammer (or handed it to the wrong body)')
    ok(!g.climbers[1].down && g.hammerWho === 0, 'the pickup fired for a body outside the zone')
}
{
    // the swing pops the ice above the head — on its own clock, and only
    // while the clock runs
    const mk = (swingT) => {
        const g = sim.makeGame(buildLevel(0))
        g.hammerTaken = true; g.hammerWho = 0; g.hammerT = 60; g.swingT = swingT
        g.climbers[0].x = 8.5; g.climbers[0].y = 20   // col 8, ice at row 17 above the head
        return g
    }
    const g = mk(0)
    sim.step(g, {})
    const sw = g.events.find(e => e.type === 'swing')
    ok(sw && sw.broke === 1 && g.grid[17 * sim.W + 8] === sim.EMPTY,
        'the first swing did not pop the ice above the head (broke=' + (sw ? sw.broke : 'none') + ')')
    const g2 = mk(999)
    sim.step(g2, {})
    ok(!g2.events.some(e => e.type === 'swing') && g2.grid[17 * sim.W + 8] === sim.ICE,
        'the swing fired off its clock — the cadence is not load-bearing')
}
{
    // THE ROPE TWIST: a partner within arm's reach bores with you — and the
    // stacked pair (the shoulder geometry) clears TWO cells per swing, while
    // a partner out of reach leaves the swing a solo tool
    const stacked = sim.makeGame(buildLevel(0))
    stacked.hammerTaken = true; stacked.hammerWho = 0; stacked.hammerT = 60; stacked.swingT = 0
    stacked.climbers[0].x = 8.5; stacked.climbers[0].y = 20
    stacked.climbers[1].x = 8.5; stacked.climbers[1].y = 18.5   // on the head: feet +1.5
    sim.step(stacked, {})
    const sw = stacked.events.find(e => e.type === 'swing')
    ok(sw && sw.broke === 2 && stacked.grid[17 * sim.W + 8] === sim.EMPTY && stacked.grid[16 * sim.W + 8] === sim.EMPTY,
        'the stacked pair did not bore two cells — the co-op twist is decorative')
    const apart = sim.makeGame(buildLevel(0))
    apart.hammerTaken = true; apart.hammerWho = 0; apart.hammerT = 60; apart.swingT = 0
    apart.climbers[0].x = 7.5; apart.climbers[0].y = 20
    apart.climbers[1].x = 12.5; apart.climbers[1].y = 32   // out of arm's reach
    sim.step(apart, {})
    const sw2 = apart.events.find(e => e.type === 'swing')
    ok(sw2 && sw2.broke === 1 && apart.grid[17 * sim.W + 7] === sim.EMPTY,
        'a swing reached a partner out of arm\'s reach — the twist is not geometry')
}
{
    // the CARRIED hammer is a shield: the arc stuns any beast that enters it
    // the moment it arrives — every tick, not only on swing ticks (walking
    // blind into the band between swings must not be a death). swingT is set
    // high so NO swing can fire during the run: survival must come from the
    // aura. And the SAME geometry without the hammer is a death, so the stun
    // is the counterplay, not a cosmetic.
    const run = (withHammer) => {
        const g = sim.makeGame(buildLevel(0))
        g.beasts[0].x = 4.2; g.beasts[0].dir = -1   // inside the fence [3.7, 4.8], walking INTO the climber
        if (withHammer) { g.hammerTaken = true; g.hammerWho = 0; g.hammerT = 60; g.swingT = 999 }
        g.climbers[0].x = 3.0   // INSIDE the band's reach (edge 2.95) — the shield
                                // test is about the contact, and the quiet-window
                                // law keeps a beast off any body clear of the fence
        g.climbers[1].x = 12.5   // away from the body — the revive touch cannot mask the down
        const evs = []
        for (let t = 0; t < 40; t++) { sim.step(g, {}); evs.push(...g.events) }
        return { g, evs }
    }
    const h = run(true)
    ok(h.g.beasts[0].stun > 0 && !h.evs.some(e => e.type === 'down'),
        'the aura did not stun the closing beast — no counterplay between swings')
    ok(h.g.lives === sim.CFG.lives, 'the shield still cost a life')
    const n = run(false)
    ok(n.evs.some(e => e.type === 'down' && e.cause === 'beast') && n.g.lives === sim.CFG.lives - 1,
        'the same contact WITHOUT the hammer did not down the climber — the baseline is not a death')
}
{
    // the clock is honest in both directions: the hammer fades when its time
    // is spent, and the bearer who goes down drops it back to the post
    const g = sim.makeGame(buildLevel(0))
    g.hammerTaken = true; g.hammerWho = 0; g.hammerT = 1; g.swingT = 999
    sim.step(g, {})
    ok(g.hammerT === 0 && g.hammerWho === -1 && g.events.some(e => e.type === 'hammerOut'),
        'the hammer outstayed its clock')
    const g2 = sim.makeGame(buildLevel(1))
    g2.hammerTaken = true; g2.hammerWho = 0; g2.hammerT = 300; g2.swingT = 999
    const c = g2.climbers[0]
    c.x = g2.birds[0].x; c.y = g2.birds[0].y + 0.75   // into the condor's own body
    sim.step(g2, {})
    ok(c.down && g2.events.some(e => e.type === 'hammerLost') && g2.hammerWho === -1,
        'the bearer went down still holding the hammer')
    ok(!g2.hammerTaken, 'the mountain did not return the dropped hammer to its post')
}
{
    // the bore law holds for the hammer: dig off, the swing breaks nothing
    const g = sim.makeGame(buildLevel(0))
    g.hammerTaken = true; g.hammerWho = 0; g.hammerT = 60; g.swingT = 0
    g.climbers[0].x = 8.5; g.climbers[0].y = 20
    sim.CFG.dig = false
    sim.step(g, {})
    sim.CFG.dig = true
    ok(g.grid[17 * sim.W + 8] === sim.ICE, 'the swing broke ice with dig off — the bore law has a hole')
}
{
    // the shoulder rule is NOT decorative: stand a climber on a climber
    const g = sim.makeGame(buildLevel(2))
    const [a, b] = g.climbers
    a.x = 9.4; a.y = 6; b.x = 9.4; b.y = 6
    let landed = false
    for (let t = 0; t < 90 && !landed; t++) {
        sim.step(g, { a: { j: t === 5 ? 1 : t === 6 ? 0 : 0 }, b: {} })
        landed = a.grounded && a.onPartner
    }
    ok(landed, 'a climber could not land on the partner head — the shoulder rule is dead')
    sim.CFG.shoulder = false
    let solo = null
    {
        const s = sim.makeGame(buildLevel(2))
        const [c1, c2] = s.climbers
        c1.x = 9.4; c1.y = 6; c2.x = 9.4; c2.y = 6
        for (let t = 0; t < 200; t++) sim.step(s, { a: { j: t === 5 ? 1 : 0 }, b: {} })
        solo = c1
    }
    sim.CFG.shoulder = true
    ok(!solo.grounded || solo.y > 3.4, 'a SOLO climber reached the carrot shelf without the shoulder rule')
}
{
    // #3151 THE DOWN VERB ANSWERS, AND THE BORE LAW HOLDS. From the floor:
    // a crouch tell, no falling through rock. Off the summit shelf: the
    // classic drop-through, landing on the floor below. While climbing: a
    // dive that releases the grip and falls faster than gravity alone.
    const g = sim.makeGame(buildLevel(0))
    const a = g.climbers[0]
    sim.step(g, { a: {}, b: {} })          // let the spawn settle first
    g.events.length = 0
    sim.step(g, { a: { d: 1 }, b: {} })
    ok(g.events.some(e => e.type === 'crouch' && e.who === 0),
        'DOWN on solid ground was silent — the verb must answer (#3151)')
    ok(a.y === 32 && a.grounded, `DOWN opened the massif floor (y=${a.y}) — solid rock stays solid`)
    // shelf drop-through: stand on PLAT row 6, press DOWN once — the body
    // passes the shelf and lands on the flank below it, not on the shelf.
    const s = sim.makeGame(buildLevel(0))
    const p = s.climbers[0]
    p.x = 9.5; p.y = 6; p.grounded = true; p.vy = 0
    g.events.length = 0; s.events.length = 0
    sim.step(s, { a: { d: 1 }, b: {} })
    ok(s.events.some(e => e.type === 'drop' && e.way === 'shelf'),
        'DOWN on a snow shelf did not drop through — the classic is dead')
    const evs = []
    for (let t = 0; t < 240 && !(p.grounded && p.y > 6.5); t++) { sim.step(s, { a: {}, b: {} }); evs.push(...s.events) }
    ok(p.grounded && p.y > 6.5, `the shelf drop never left the shelf row (y=${p.y}, grounded=${p.grounded})`)
    ok(!evs.some(e => e.type === 'land' && Math.round(p.y) === 6), 'the drop re-landed ON the shelf it fell through')
    // dive: grip the column, then DOWN releases it with a fast-fall kick
    const d = sim.makeGame(buildLevel(0))
    d.beasts.length = 0   // mechanism pin — the animal is pinned in BEASTS, not here
    const c = d.climbers[0]
    let t = 0
    for (; t < 900 && Math.abs(c.x - 8.5) > 0.12; t++) sim.step(d, { a: { r: 1 }, b: {} })
    for (let i = 0; i < 12; i++) sim.step(d, { a: { u: 1 }, b: {} })
    ok(c.climbing, 'dive setup: could not grab the column')
    d.events.length = 0
    const vy0 = c.vy
    sim.step(d, { a: { u: 1, d: 1 }, b: {} })
    ok(!c.climbing && c.vy >= sim.CFG.dive + vy0 - 1e-9,
        `DOWN while climbing did not dive (climbing=${c.climbing}, vy ${vy0}→${c.vy})`)
    ok(d.events.some(e => e.type === 'dive'), 'the dive was silent — no event for the verb')
}
{
    // #3151 THE BORE ANSWERS WHILE IT WORKS: chips arrive before the cell pops.
    const g = sim.makeGame(buildLevel(0))
    g.beasts.length = 0   // mechanism pin — the animal is pinned in BEASTS, not here
    const c = g.climbers[0]
    let t = 0
    for (; t < 900 && Math.abs(c.x - 8.5) > 0.12; t++) sim.step(g, { a: { r: 1 }, b: {} })
    const chipsSeen = []
    for (let i = 0; i < 9; i++) { sim.step(g, { a: { u: 1 }, b: {} }); chipsSeen.push(...g.events.map(e => e.type)) }
    const chips = chipsSeen.filter(e => e === 'punchTick').length
    ok(chips >= 2, `nine ticks of drilling emitted ${chips} chips — the bore is silent until it pops (#3151)`)
    ok(chipsSeen.includes('dig'), 'the nine-tick bore never punched a cell (setup drift?)')
    ok(chipsSeen.indexOf('punchTick') < chipsSeen.lastIndexOf('dig'),
        'a chip never arrived before the dig — the bore still only answers at the pop')
    // UP against un-grabbable massif grunts too (every 4th tick of the push)
    const w = sim.makeGame(buildLevel(0))
    const wEvs = []
    for (let i = 0; i < 9; i++) { sim.step(w, { a: { u: 1 }, b: {} }); wEvs.push(...w.events.map(e => e.type)) }
    ok(wEvs.includes('push'), 'UP into a wall that cannot be grabbed is silent (#3151)')
}

// ------------------------------------------------------- determinism + tamper ----
section('THE THIEF & THE CLOCK (#9940: the carrot is cargo, the clock is the law)')
{
    // The autopilot's own run: every vegetable banked means every dodge worked.
    const thiefG = sim.makeGame(buildLevel(0))
    const thiefP = plan(thiefG)
    ok(thiefP.ok, `the run still wins with the thief live: ${thiefP.end}${thiefP.reason ? ` (${thiefP.reason})` : ''}`)
    ok(thiefG.vegTally === 3, `the autopilot banked ${thiefG.vegTally}/3 vegetables — the dive is dodgeable and the dodge is proven`)

    // Standing in the committed column loses the vegetable — the column is
    // the contract, and the stage still clears: the thief changes what the
    // carrot is WORTH, never whether the mountain ends.
    const stood = sim.makeGame(buildLevel(0))
    stood.climbers[0].x = 10.5
    stood.climbers[0].y = 6
    sim.step(stood, {})
    ok(stood.steal && stood.steal.who === 0, 'the grab opened the thief window')
    ok(!stood.end, 'the stage does NOT clear on the grab — the carrot is cargo now')
    let stolen = false
    for (let t = 0; t < sim.CFG.stealWindow && !stood.end; t++) {
        sim.step(stood, {})
        if (stood.events.some(e => e.type === 'vegStolen')) stolen = true
    }
    ok(stolen, 'standing in the impact column let the condor take it')
    ok(stood.end === 'clear' && stood.vegTally === 0, 'a stolen vegetable still clears the stage — worth nothing, worth the climb')

    // The rotating prize (#7294 scout r3): the middle peak's vegetable is the
    // original's CORN — the ear that buys a climber back — and the swap rides
    // nextMountain into the run. M1 stays the carrot; THE STACK is eggplant.
    ok(LEVELS.map((l) => l.veg).join(',') === 'CARROT,CORN,EGGPLANT',
        `the condor's prize rotates with the peak: ${LEVELS.map((l) => l.veg).join(', ')}`)
    const cornG = sim.makeGame(buildLevel(1))
    ok(cornG.veg === 'CORN' && cornG.lives === sim.CFG.lives, 'CONDOR PASS carries the corn at the trailhead')
    cornG.climbers[0].x = 10.5
    cornG.climbers[0].y = 6
    sim.step(cornG, {})
    ok(cornG.lives === sim.CFG.lives + 1, `the corn grab bought a climber back (lives=${cornG.lives})`)
    ok(cornG.events.some((e) => e.type === 'carrot' && e.veg === 'CORN'), 'the grab event names the vegetable')
    const before = cornG.lives
    nextMountain(cornG)
    ok(cornG.veg === 'EGGPLANT' && cornG.lives === before, `nextMountain swapped the prize and kept the life (veg=${cornG.veg})`)

    // The clock: an idle run ends — and only the clock ends it (quiet mountain:
    // no beast, no bird, so the ONLY hazard left is the time).
    const clocked = sim.makeGame(buildLevel(0))
    clocked.beasts = []
    clocked.birds = []
    let cause = null
    let blizzards = 0
    for (let t = 0; t < sim.CFG.stageTime + 60 && !clocked.end; t++) {
        sim.step(clocked, {})
        const e = clocked.events.find(ev => ev.type === 'over')
        if (e) cause = e.cause
        blizzards += clocked.events.filter(ev => ev.type === 'blizzard').length
    }
    ok(clocked.end === 'dead' && cause === 'time', `the stage clock ended the idle run (end=${clocked.end}, cause=${cause})`)
    // #12842: the announce is the SIM's — the shell answers the crossing with
    // sound, text and a shove. Exactly once per mountain: the clock counts
    // down through blizzardAt a single time (nextMountain resets it).
    ok(blizzards === 1, `the blizzard crossing announced exactly once (saw ${blizzards})`)
}

section('DETERMINISM (the attract demo IS a replay of this solve)')
{
    const g = sim.makeGame(buildLevel(0))
    const p = plan(g)
    const h1 = sim.stateHash(g)
    const r = replay(buildLevel(0), p.script, p.advanceAt)
    ok(sim.stateHash(r) === h1, `replaying the solve through step() diverged — the sim is not a pure function (replay ${sim.stateHash(r)} vs ${h1})`)
    // tamper: flip the LAST player-A jump (THE STACK's hop onto the carrot —
    // the co-op apex; the earlier A jumps are beast hops, and dropping one of
    // those only costs a life, which proves nothing about the stack)
    const jTick = p.script.findLastIndex(t => t.a.j)
    ok(jTick > 0, 'the winning script contains no player-A jump — tamper probe could not run')
    const bad = p.script.map((t, i) => (i === jTick ? { ...t, a: { ...t.a, j: 0 } } : t))
    const w = replay(buildLevel(0), bad, p.advanceAt)
    ok(sim.stateHash(w) !== h1, 'the hash ignores a dropped jump — determinism could not catch a desync')
    ok(w.end !== 'win', 'THE STACK was cleared with the carrot hop not taken — the stack was theatre')
}

// --------------------------------------------------- the bonus field ---- (#12901 item 5)
section('BONUS FIELD (#12901 item 5: the interstitial — a prize, not a fight)')
{
    // the rig: a run mid-flight, dropped into the field the way the shell's
    // clear gate drops it (the planner never sees this — see the honesty pin)
    const field = () => {
        const g = sim.makeGame(buildLevel(0))
        g.timeLeft = 1234              // the mountain's clock, to be proven frozen
        sim.startBonus(g)
        return g
    }

    // ---- the drop itself: the field's own law
    {
        const g = field()
        ok(g.bonus && g.bonus.t === sim.BONUS.time, 'startBonus opens the round on the full clock')
        ok(g.end === null, 'startBonus re-opens the run (the gate had set end=clear)')
        ok(g.bonusPlayed[0] === true, 'the field is marked played for this mountain')
        ok(g.events.some(e => e.type === 'bonusStart'), 'the drop announces itself')
        let floorLaw = true
        for (let x = 0; x < sim.W; x++) {
            const inHole = sim.BONUS.holes.some(([hx]) => x === hx || x === hx + 1)
            for (let y = 32; y < sim.H; y++) {
                const t = g.grid[y * sim.W + x]
                if (inHole ? t !== sim.EMPTY : t !== sim.ROCK) { floorLaw = false; break }
            }
        }
        ok(floorLaw, 'the field floor: snow everywhere except the two-column holes')
        for (const c of g.climbers)
            ok(g.grid[Math.floor(c.y) * sim.W + Math.floor(c.x)] === sim.ROCK,
                `the trailhead is solid ground under P${c.id + 1} — the round is enterable, not a lottery`)
        ok(g.birds.length === 0 && g.beasts.length === 0 && g.icicles.length === 0 &&
            g.nitpickers.length === 0 && g.slabs.length === 0 && !g.hammer && !g.carrot && !g.steal,
            'the field clears every mountain threat')
        ok(!g.hammerTaken && g.hammerWho === -1 && g.hammerT === 0 && g.swingT === 0,
            'a carried hammer goes with the mountain — no stale carry pose over nothing')
    }

    // ---- the mountain's clock is FROZEN while the field runs
    {
        const g = field()
        g.timeLeft = 5                 // one breath from the dead end
        for (let t = 0; t < 120; t++) sim.step(g, {})
        ok(g.timeLeft === 5 && g.end !== 'dead',
            `the stage clock ticked during the field (timeLeft ${g.timeLeft}, end ${g.end}) — the bonus branch must run before it`)
        ok(g.bonus && g.bonus.t === sim.BONUS.time - 120, 'the field runs its own clock')
    }

    // ---- determinism: two fields, one script, one hash — and the clone sees it
    {
        const script = []
        for (let t = 0; t < 300; t++)
            script.push({ a: { r: t % 60 < 30 ? 1 : 0, j: t % 97 === 0 ? 1 : 0 }, b: { l: t % 40 < 20 ? 1 : 0 } })
        const g1 = field(), g2 = field()
        let h1 = null, h2 = null
        for (let t = 0; t < script.length; t++) {
            sim.step(g1, script[t]); sim.step(g2, script[t])
            if (t === 149) { h1 = sim.stateHash(g1); h2 = sim.stateHash(g2) }
        }
        ok(h1 === h2, `two fields with one script diverged — the bonus is not a pure function (${h1} vs ${h2})`)
        // the clone sees the field, and the hash sees the field: a fresh rig,
        // so the taken-bit flip cannot be masked by a vegetable the script ate
        const g3 = field()
        const cl = sim.cloneGame(g3)
        ok(sim.stateHash(cl) === sim.stateHash(g3), 'cloneGame dropped the field — the clone would fork the round')
        cl.bonus.veg[0].taken = true
        ok(sim.stateHash(cl) !== sim.stateHash(g3), 'the hash ignores a taken vegetable — determinism could not catch a field desync')
    }

    // ---- the vegetables: the mountain's grab band, scattered; points by kind
    for (const [kind, pts] of Object.entries(sim.BONUS.points)) {
        const g = field()
        g.veg = kind
        const v = g.bonus.veg[0]
        Object.assign(g.climbers[0], { x: v.x + 0.5, y: v.y + 1, vy: 0, grounded: true })
        const score0 = g.score
        sim.step(g, {})
        const e = g.events.find(ev => ev.type === 'bonusVeg')
        ok(e && e.veg === kind && e.pts === pts, `${kind} in the field pays ${pts} (event: ${e ? `${e.veg}/${e.pts}` : 'none'})`)
        ok(g.score === score0 + pts, `the score took the ${kind} points`)
        ok(g.bonus.veg[0].taken, 'the taken vegetable is gone from the scatter')
    }
    {
        // the first CORN of the round buys a climber back — once per round
        const g = field()
        g.veg = 'CORN'
        const lives0 = g.lives
        Object.assign(g.climbers[0], { x: g.bonus.veg[0].x + 0.5, y: 32, vy: 0, grounded: true })
        sim.step(g, {})
        ok(g.lives === lives0 + 1 && g.bonus.corn, 'the first CORN of the round buys a climber back')
        Object.assign(g.climbers[0], { x: g.bonus.veg[1].x + 0.5, y: 32, vy: 0, grounded: true })
        sim.step(g, {})
        ok(g.lives === lives0 + 1, 'a second CORN paid no second life — the 1UP is once per round')
        ok(g.bonus.veg[1].taken, 'the second corn was still taken (points, not nothing)')
    }

    // ---- the claw: a RISING head in the band takes the prize — 10x, round ends
    {
        const g = field()
        g.veg = 'CARROT'
        const c = g.climbers[0], cd = g.bonus.condor
        c.x = cd.x; c.y = sim.BONUS.clawY + sim.CFG.h   // the head rides the band
        c.vy = -0.1; c.grounded = false                  // rising
        const score0 = g.score
        sim.step(g, {})
        const e = g.events.find(ev => ev.type === 'bonusClaw')
        const prize = sim.BONUS.points.CARROT * sim.BONUS.clawMult
        ok(e && e.pts === prize, `the claw pays 10x the vegetable (event pts: ${e ? e.pts : 'none'})`)
        ok(g.score === score0 + prize, 'the score took the claw prize')
        ok(!g.bonus && g.end === 'clear' && g.events.some(ev => ev.type === 'bonusEnd' && ev.way === 'claw'),
            'the claw grab ENDS the round — the field closes on the prize')
    }
    {
        // the rise law, isolated: the same body in the same band, FALLING,
        // collects nothing — a fall falls OUT, it does not take
        const g = field()
        const c = g.climbers[0]
        c.x = g.bonus.condor.x; c.y = sim.BONUS.clawY + sim.CFG.h
        c.vy = 0.1; c.grounded = false
        g.bonus.condor.x = c.x
        sim.step(g, {})
        ok(!g.events.some(ev => ev.type === 'bonusClaw'), 'a falling body grabbed on the way down — the rise law is broken')
        ok(g.bonus, 'the round is still running (no claw on the fall)')
    }
    {
        // a body planted on the snow NEVER reaches: the band lives where the
        // jump apex exists, nowhere else — standing under the condor is not a grab
        const g = field()
        const c = g.climbers[0]
        Object.assign(c, { x: 11.5, y: 32, vy: 0, grounded: true })
        g.bonus.condor.x = 11.5
        sim.step(g, {})
        ok(!g.events.some(ev => ev.type === 'bonusClaw'), 'a grounded body under the condor grabbed — the band must stay out of reach of the planted')
        ok(g.bonus, 'the round is still running (standing is not a grab)')
    }

    // ---- the holes: out for the round, NO life spent
    {
        const g = field()
        const c = g.climbers[0]
        Object.assign(c, { x: 4.5, y: 31, vy: 0.2, grounded: false })   // over hole columns 4/5
        const lives0 = g.lives
        for (let t = 0; t < 200 && !g.bonus.out[0]; t++) sim.step(g, {})
        ok(g.bonus && g.bonus.out[0], 'P1 fell through the hole and is OUT for the round')
        ok(g.lives === lives0, `the fall-out cost NO life (lives ${lives0} -> ${g.lives}) — the field is a prize, not a fight`)
        ok(g.events.some(ev => ev.type === 'bonusOut' && ev.who === 0), 'the fall-out announced itself')
        // and when BOTH are out, the field closes
        Object.assign(g.climbers[1], { x: 9.5, y: 31, vy: 0.2, grounded: false })  // over 9/10
        for (let t = 0; t < 200 && g.bonus; t++) sim.step(g, {})
        ok(!g.bonus && g.end === 'clear' && g.events.some(ev => ev.type === 'bonusEnd' && ev.way === 'out'),
            'both bodies out closed the field')
    }

    // ---- the round's own endings: the clock and the warn
    {
        const g = field()
        g.bonus.t = sim.BONUS.warnAt + 1
        sim.step(g, {})
        ok(g.events.some(ev => ev.type === 'bonusWarn'), 'the last ten seconds announced themselves')
    }
    {
        const g = field()
        g.bonus.t = 3
        for (let t = 0; t < 3; t++) sim.step(g, {})
        ok(!g.bonus && g.end === 'clear', 'the clock closed the field (bonus nulled, end=clear)')
        const e = g.events.find(ev => ev.type === 'bonusEnd')
        ok(e && e.way === 'time', `the field closed on TIME (way=${e ? e.way : 'none'})`)
    }

    // ---- the condor: fenced patrol on a fixed clock
    {
        const g = field()
        let minX = 99, maxX = -99, flipped = false
        const dir0 = g.bonus.condor.dir
        for (let t = 0; t < 600 && g.bonus; t++) {
            sim.step(g, {})
            const cd = g.bonus.condor
            minX = Math.min(minX, cd.x); maxX = Math.max(maxX, cd.x)
            if (cd.dir !== dir0) flipped = true
        }
        ok(minX >= 1.4 - 1e-9 && maxX <= sim.W - 1.4 + 1e-9,
            `the condor patrolled outside its fence (${minX.toFixed(2)}..${maxX.toFixed(2)})`)
        ok(flipped, 'the condor never flipped — the fixed clock is broken')
    }

    // ---- honesty: the planner never sees the field. A PROGNOSIS mid-bonus is
    // an honest decline (plan() catches everything) or a consistent dry-run —
    // never a crash, never a script the shell could not replay.
    {
        const g = field()
        for (let t = 0; t < 30; t++) sim.step(g, {})
        let threw = null, p = null
        try { p = plan(sim.cloneGame(g)) } catch (e) { threw = e }
        ok(!threw, `plan() threw on a field state: ${threw && threw.message}`)
        ok(p && (p.ok === false || Array.isArray(p.script)),
            'plan() answered the field honestly (a decline, or a script)')
    }
}

// --------------------------------------------------------------- mutations ------
{
    // The bear (#9962 scout round 2): the original's charging animal on the
    // two later mountains. The march is the topi's; the sweep is the bear's —
    // crouch tell, fence-capped charge, calm — and the commit law keeps the
    // planner's proof its own: only a GROUNDED body inside the reach is ever
    // charged, so a hop passes over, a stun-walk passes sleep, and the hop
    // gate's waiting body holds outside the fence.
    section('the bear (#9962)')
    ok(LEVELS[0].beasts[0].kind !== 'bear' && LEVELS[1].beasts[0].kind === 'bear' && LEVELS[2].beasts[0].kind === 'bear',
        'roster: FIRST FROST marches the topi, CONDOR PASS and THE STACK walk the bear')
    {
        // an idle spawn never charges: the bear patrols, the tell stays quiet
        const g = sim.makeGame(buildLevel(1))
        let stirred = false
        for (let t = 0; t < 300 && !stirred; t++) {
            sim.step(g)
            stirred = g.beasts[0].tell > 0 || g.beasts[0].charge > 0
        }
        ok(!stirred, `idle spawn: the bear charged a climber that never walked (tell ${g.beasts[0].tell}, charge ${g.beasts[0].charge})`)
    }
    {
        // grounded prey inside the reach: the tell, then a fence-capped sweep.
        // The body standing IN the band is downed by the march law on the way
        // in (standing in the reach is death even while the bear crouches —
        // the tell is a read, not a pass); what the sweep owes this rig is the
        // fence cap: the lunge dies at the fence, never past it.
        const g = sim.makeGame(buildLevel(1))
        const e = g.beasts[0]
        g.climbers[0].x = 4.3; g.climbers[0].y = sim.H - 2; g.climbers[0].grounded = true
        let tellAt = -1, chargeSeen = 0, capped = true, downAt = -1
        for (let t = 0; t < 240; t++) {
            sim.step(g)
            if (tellAt < 0 && e.tell > 0) tellAt = t
            if (e.charge > 0) {
                chargeSeen++
                if (e.x < e.min - 0.01 || e.x > e.max + 0.01) capped = false
            }
            if (downAt < 0 && g.climbers[0].down) downAt = t
        }
        ok(tellAt >= 0, 'grounded prey inside the reach: the bear never told')
        ok(chargeSeen > 3, `the tell never became a sweep (${chargeSeen} charge ticks — a 1-cell fence caps the lunge near 9)`)
        ok(capped, 'the sweep left its fence — a waiting body outside the band was reached')
        ok(downAt >= 0, 'a body standing in the band was never downed — the march law lost its teeth')
    }
    // ---- #12901 item 3: the sweep CARRIES. The old law downed on the sweep's
    // touch, and the degenerate read was the head-stack: stand a body above the
    // band and the sweep could not reach it. The bear's violence is now
    // displacement — a committed sweep shoves every overlapping grounded body
    // off its feet (kickT/kickTo, the get-up stagger's own machinery), the
    // extended reach catches the stacker's crown, and the body lands wherever
    // the momentum leaves it. The march and the cool keep their teeth: a
    // SET-DOWN body touched by an awake bear is still downed.
    {
        // the sweep shoves, not downs: a grounded body caught mid-charge is
        // carried, never downed by the touch — and the carry answers no input
        const g = sim.makeGame(buildLevel(1))
        g.nitpickers = []   // rig, not rule: the dive shares the band; its law has its own pins
        const e = g.beasts[0]
        e.x = 3.9; e.dir = 1; e.stun = 0; e.tell = 0; e.charge = 40; e.cool = 0
        g.climbers[0].x = 4.3; g.climbers[0].y = sim.H - 2; g.climbers[0].grounded = true
        let shoveAt = -1, kickToAtShove = null, xAtShove = null, xNext = null, downed = false
        for (let t = 0; t < 60; t++) {
            sim.step(g, { a: { r: 1 }, b: {} })   // input PRESSED — the carry must answer nothing
            const sh = g.events.find(ev => ev.type === 'shove' && ev.who === 0)
            if (shoveAt < 0 && sh) { shoveAt = t; kickToAtShove = g.climbers[0].kickTo; xAtShove = g.climbers[0].x }
            else if (shoveAt >= 0 && xNext == null) xNext = g.climbers[0].x
            if (g.climbers[0].down) downed = true
        }
        ok(shoveAt >= 0, 'the committed sweep never shoved the grounded body it caught — the carry is not wired')
        ok(!downed, 'the sweep DOWNS the body it caught — the shove regressed to death')
        ok(g.lives === sim.CFG.lives, `a carried body must not cost a life: lives=${g.lives}`)
        ok(kickToAtShove != null && kickToAtShove > xAtShove + 1.0,
            `the shove did not throw the body away from the bear (kickTo ${kickToAtShove} vs x ${xAtShove})`)
        // input dead: the carry slides at exactly kickSpeed even with r held —
        // a live input would add the 0.062 walk on top of the 0.09 slide
        ok(Math.abs((xNext - xAtShove) - sim.CFG.kickSpeed) < 1e-6,
            `the carried body answered input mid-slide (${xNext - xAtShove} vs kickSpeed ${sim.CFG.kickSpeed}) — the stagger is not input-dead`)
    }
    {
        // ownership, the death-sentence flaw closed: a body shoved on the
        // sweep's ENDING tick still overlaps the bear on the next cool tick.
        // The old cool-touch law would down it there — a shove with a delay
        // on the kill. kickT > 0 owns the feet until the body is set down:
        // the bear passes through, no re-shove, no down.
        const g = sim.makeGame(buildLevel(1))
        g.nitpickers = []
        const e = g.beasts[0]
        e.x = e.min; e.dir = -1; e.stun = 0; e.tell = 0; e.charge = 1; e.cool = 0
        g.climbers[0].x = 4.1; g.climbers[0].y = sim.H - 2; g.climbers[0].grounded = true
        sim.step(g, { a: {}, b: {} })   // the ending tick: fence clamps, cool stamps, dir flips
        ok(e.charge === 0 && e.cool === sim.CFG.bearCool && e.dir === 1,
            'the fence-end tick did not stamp cool and flip dir — the ending-tick marker has nothing to read')
        const sh = g.events.find(ev => ev.type === 'shove' && ev.who === 0)
        ok(sh && sh.dir === 1, 'the ending tick did not carry the body — the marker (charge 0, cool bearCool) is not read')
        ok(g.climbers[0].kickTo > 4.1, 'the ending-tick carry threw the body INTO the fence — the dir flip did not steer it')
        let shoves = 0, downed = false
        for (let t = 0; t < 40; t++) {
            sim.step(g, { a: { r: 1 }, b: {} })
            shoves += g.events.filter(ev => ev.type === 'shove' && ev.who === 0).length
            if (g.climbers[0].down) downed = true
        }
        ok(shoves === 0, `the owned body was re-shoved ${shoves} times — the stagger window is not ownership`)
        ok(!downed, 'the bear downed a body it owned on the cool tick after its own sweep — the death sentence is back')
    }
    {
        // the reprieve is not immunity: ride the carry out on its own clock,
        // then the awake bear's touch on the SET-DOWN body still downs —
        // the shove bought position, never safety
        const g = sim.makeGame(buildLevel(1))
        g.nitpickers = []
        const e = g.beasts[0]
        e.x = 3.9; e.dir = 1; e.stun = 0; e.tell = 0; e.charge = 40; e.cool = 0
        g.climbers[0].x = 4.3; g.climbers[0].y = sim.H - 2; g.climbers[0].grounded = true
        for (let t = 0; t < 40 && g.climbers[0].kickT > 0; t++) sim.step(g, { a: {}, b: {} })
        ok(g.climbers[0].kickT === 0 && !g.climbers[0].down, 'the carry never set the body down alive')
        // walk back into the band under live input — the bear is in cool (it
        // cannot commit, cannot move), so the march law's touch is the only
        // law there is: the set-down body downs
        for (let t = 0; t < 60 && !g.climbers[0].down; t++) sim.step(g, { a: { l: 1 }, b: {} })
        ok(g.climbers[0].down, 'a body set down by the carry, walked back into the awake bear, was not downed — the reprieve became immunity')
        ok(g.events.some(ev => ev.type === 'down' && ev.cause === 'beast'), 'the set-down down did not name the beast')
    }
    {
        // the head-stack no longer dodges: feet at 30.5 (a partner's crown,
        // 32 - CFG.h) sit ABOVE the strict band (30.65) and the sweep's
        // extended reach (30.05) catches them. The rig is honest: a real
        // partner under the stacker — the shoulder law re-grounds the crown
        // every tick, and the pair is scattered together (both bodies shoved).
        const g = sim.makeGame(buildLevel(2))
        g.nitpickers = []
        const e = g.beasts[0]
        e.x = 4.2; e.dir = 1; e.stun = 0; e.tell = 0; e.charge = 40; e.cool = 0
        g.climbers[0].x = 4.0; g.climbers[0].y = sim.H - 2; g.climbers[0].grounded = true
        g.climbers[1].x = 4.2; g.climbers[1].y = sim.H - 2 - sim.CFG.h
        g.climbers[1].grounded = true; g.climbers[1].onPartner = true
        let shoved = false, partnerShoved = false
        for (let t = 0; t < 30 && !shoved; t++) {
            sim.step(g, { a: {}, b: {} })
            if (g.events.some(ev => ev.type === 'shove' && ev.who === 1)) shoved = true
            if (g.events.some(ev => ev.type === 'shove' && ev.who === 0)) partnerShoved = true
        }
        ok(shoved, 'a head-stacked body (feet 30.5) dodged the sweep — the extended reach is not wired')
        ok(partnerShoved, 'the sweep carried the stacker but left the partner standing — the scatter is not the pair\'s')
    }
    {
        // airborne dodges by physics: the shove asks c.grounded, so a body
        // crossing the reach zone IN THE AIR is untouchable — the hop is not
        // swallowed. This body sits at 30.3, inside the extended zone
        // (30.05-30.65) but airborne: drop the grounded requirement and it
        // is carried on tick 1. (The hop apex, 29.9, clears the zone twice
        // over: above the reach AND in the air.)
        const g = sim.makeGame(buildLevel(2))
        g.nitpickers = []
        const e = g.beasts[0]
        e.x = 4.2; e.dir = 1; e.stun = 0; e.tell = 0; e.charge = 40; e.cool = 0
        g.climbers[0].x = 4.2; g.climbers[0].y = 30.3; g.climbers[0].grounded = false
        g.climbers[1].x = 2.0
        let shoved = false, downed = false
        for (let t = 0; t < 8; t++) {
            sim.step(g, { a: {}, b: {} })
            if (g.events.some(ev => ev.type === 'shove')) shoved = true
            if (g.climbers[0].down) downed = true
        }
        ok(!shoved && !downed, 'an airborne body crossing the sweep zone was touched — the hop is not physics-dodged')
    }
    {
        // the carry is the BEAR's alone: the topi's march never shoves, even
        // in a rigged charge the commit law could never produce
        const g = sim.makeGame(buildLevel(0))
        g.nitpickers = []
        const e = g.beasts[0]
        e.charge = 40; e.dir = 1; e.stun = 0
        g.climbers[0].x = e.x + 0.3; g.climbers[0].y = sim.H - 2; g.climbers[0].grounded = true
        sim.step(g, { a: {}, b: {} })
        ok(g.climbers[0].down && !g.events.some(ev => ev.type === 'shove'),
            'the topi shoved — the carry is not the bear\'s alone')
    }
    {
        // airborne prey is not prey: a proven hop passes over the sweep
        const g = sim.makeGame(buildLevel(1))
        const e = g.beasts[0]
        g.climbers[0].x = 4.3; g.climbers[0].y = 30.4; g.climbers[0].grounded = false; g.climbers[0].vy = -0.1
        let stirred = false
        for (let t = 0; t < 160; t++) {
            sim.step(g)
            if (e.tell > 0 || e.charge > 0) stirred = true
        }
        ok(!stirred, 'airborne prey inside the reach: the bear charged a hopping climber')
    }
    {
        // the hammer's arc still answers the bear: sleep, and no commit while asleep
        const g = sim.makeGame(buildLevel(1))
        const e = g.beasts[0]
        g.climbers[0].x = e.x - 0.8; g.climbers[0].y = sim.H - 2; g.climbers[0].grounded = true
        g.hammerTaken = true; g.hammerWho = 0; g.hammerT = 60; g.swingT = 0
        let slept = false, stirred = false, baseline = 0
        for (let t = 0; t < 120; t++) {
            sim.step(g)
            if (e.stun > 0) { if (!slept) { slept = true; baseline = e.tell + e.charge }; if (e.tell + e.charge > baseline) stirred = true }
        }
        ok(slept, 'the hammer arc never stunned the bear')
        ok(!stirred, 'a sleeping bear committed a fresh tell or sweep — the stun is not a shield against the commit')
    }
    {
        // the dodge law by height: the bear stands 1.35 and a full jump rises
        // 2.1 — the open approach keeps clearing it. The hop itself is proven
        // where it matters: the gate's hopSafe dry-run against the live bear
        // on M2/M3 (the route pins above), which is the same clone-and-survive
        // idiom this height law only bounds.
        ok(sim.BEAST_KINDS.bear.h < 2.1 && sim.BEAST_KINDS.bear.h > sim.BEAST_KINDS.topi.h,
            `the bear's height ${sim.BEAST_KINDS.bear.h} must sit between the topi's ${sim.BEAST_KINDS.topi.h} and the jump rise 2.1`)
    }
}

section('THE GET-UP KICK (#9983: the mountain gives them room)')
{
    // The scout's trap, observed live (#9962 round): down, revive, down,
    // revive — a body revived in the band was re-downed the moment its 1.5 s
    // invulnerability expired, next to the awake animal that downed it, while
    // the partner stood by. The kick gives the pair an exit: the body that
    // gets up inside the reach is set down outside it, and it survives the
    // invulnerability expiry with the bear awake and patrolling.
    const g = sim.makeGame(buildLevel(1))          // CONDOR PASS — the bear
    // The rig, not the rule: this scene tests the BEAR's kick. The nitpickers
    // (#12901) now share the band — a walk-in is intercepted by the dive
    // before the bear ever commits, and the idle partner's revive touch
    // collapses the scene inside one step. The same normalization the bear's
    // own position gets below; the nitpicker's law has its own pins.
    g.nitpickers = []
    g.climbers[0].x = 2.5
    let downAt = -1
    for (let t = 0; t < 120 && downAt < 0; t++) {
        sim.step(g, { a: { r: 1 }, b: {} })
        if (g.climbers[0].down) downAt = t
    }
    ok(downAt >= 0, 'the rig never downed a climber in the band — cannot test the kick')
    ok(g.lives === sim.CFG.lives - 1, 'the band down must cost one life')
    // Normalize the scene (the rig, not the rule): the body at a known spot in
    // the band, the bear awake at its east fence, patrolling west.
    g.climbers[0].x = 3.9; g.climbers[0].y = 32; g.climbers[0].vy = 0
    const e = g.beasts[0]
    e.x = 4.8; e.dir = -1; e.stun = 0; e.tell = 0; e.charge = 0; e.cool = 0
    // The partner walks in from the spawn line — the touch the pitch promises.
    let revived = false
    for (let t = 0; t < 60 && !revived; t++) {
        sim.step(g, { a: {}, b: { r: 1 } })
        revived = !g.climbers[0].down
    }
    ok(revived, 'the partner walking into the band never revived the body')
    ok(g.events.some(ev => ev.type === 'kick' && ev.who === 0), 'the get-up kick did not fire on the revive')
    ok(!g.events.some(ev => ev.type === 'kick' && ev.who === 1), 'the kick fired on the REVIVER — the reviver keeps full control')
    // The partner walks out under their own input — the exit is theirs too.
    for (let t = 0; t < 80 && g.climbers[1].x > g.spawn.x + 0.001; t++) sim.step(g, { a: {}, b: { l: 1 } })
    ok(g.climbers[1].x <= g.spawn.x + 0.001, 'the partner could not walk out of the band')
    // The stagger lands on the spawn line — the clear ground west of the fence.
    for (let t = 0; t < 40; t++) sim.step(g, { a: {}, b: {} })
    ok(g.climbers[0].x === g.spawn.x,
        `the kicked body did not land on the clear line (${g.climbers[0].x} vs ${g.spawn.x})`)
    // The invulnerability expires with the bear awake and patrolling: no second down.
    let downs0 = 0
    for (let t = 0; t < 240; t++) {
        sim.step(g, { a: {}, b: {} })
        for (const ev of g.events) if (ev.type === 'down' && ev.who === 0) downs0++
    }
    ok(downs0 === 0, `the revived climber was re-downed ${downs0} time(s) — the loop is back`)
}
{
    // The side law: a body EAST of the beast is set down EAST — past the
    // fence's reach, the same clear-ground rule as the west line.
    const g = sim.makeGame(buildLevel(1))
    // The rig, not the rule: the kick's east line (5.7) sits inside the
    // nitpickers' patrol reach — an idle pair there is dipped by the clock,
    // which is honest behavior but not what this scene tests. Same
    // normalization as the west rig above.
    g.nitpickers = []
    const e = g.beasts[0]
    e.x = 3.4; e.dir = 1; e.stun = 0; e.tell = 0; e.charge = 0; e.cool = 0
    g.climbers[0].x = 5.2; g.climbers[0].y = 32; g.climbers[0].down = true; g.climbers[0].downT = 0
    g.climbers[1].x = 5.75; g.climbers[1].y = 32
    sim.step(g, { a: {}, b: {} })
    ok(!g.climbers[0].down && g.events.some(ev => ev.type === 'kick' && ev.who === 0),
        'the east-side revive did not fire the kick')
    const to = e.max + sim.CFG.hw + e.hw + 0.15
    for (let t = 0; t < 30; t++) sim.step(g, { a: {}, b: {} })
    ok(g.climbers[0].x >= to - 0.001,
        `the body was not set down past the east reach (${g.climbers[0].x} vs ${to})`)
    let downs = 0
    for (let t = 0; t < 240; t++) {
        sim.step(g, { a: {}, b: {} })
        for (const ev of g.events) if (ev.type === 'down') downs++
    }
    ok(downs === 0, `the east-set-down pair was re-downed ${downs} time(s)`)
}
{
    // A sleeping beast owes nobody a stagger — the hammer's stun is already
    // the counterplay, and the body gets up where it fell.
    const g = sim.makeGame(buildLevel(1))
    const e = g.beasts[0]
    e.x = 3.9; e.stun = 300
    g.climbers[0].x = 3.9; g.climbers[0].y = 32; g.climbers[0].down = true; g.climbers[0].downT = 0
    g.climbers[1].x = 3.55; g.climbers[1].y = 32
    sim.step(g, { a: {}, b: {} })
    ok(!g.climbers[0].down && !g.events.some(ev => ev.type === 'kick'),
        'a stunned bear forced a stagger — the sleep exemption is not wired')
    for (let t = 0; t < 10; t++) sim.step(g, { a: {}, b: {} })
    ok(g.climbers[0].x === 3.9, 'the body moved without a kick — the scoping leaked')
}
{
    // The band is the floor's law: a body revived up high (the shelf, the
    // condor's fall) gets up plain — no stagger on a ledge.
    const g = sim.makeGame(buildLevel(1))
    g.climbers[0].x = 9; g.climbers[0].y = 6; g.climbers[0].down = true; g.climbers[0].downT = 0
    g.climbers[1].x = 9.4; g.climbers[1].y = 6
    sim.step(g, { a: {}, b: {} })
    ok(!g.climbers[0].down && g.events.some(ev => ev.type === 'revive'), 'the shelf revive did not fire')
    ok(!g.events.some(ev => ev.type === 'kick'), 'a high body was kicked — the band law is not the floor law')
    for (let t = 0; t < 10; t++) sim.step(g, { a: {}, b: {} })
    ok(g.climbers[0].x === 9, 'the high body slid — the scoping leaked')
}

section('THE SHAFT LAW (#9993: a fall down the bored column lands on its bottom)')
{
    // The bore column is one cell wide and the body's hug rest — walked to the
    // column's left edge — rests with its flank inside the pocket wall. The
    // old laws read that overlap as solid twice over: the landing scan wedged
    // a falling climber in mid-air on the pocket wall's face (standing on
    // nothing, inside the shaft), and the horizontal clamp teleported the body
    // LEFT through the whole massif, one solid column per tick, out of the
    // shaft it was climbing. The penetration law frees a move that shrinks the
    // hug overlap; the shaft law lets a fall pass the flank walls and land on
    // the shaft bottom. The shelf catch and the pocket stand keep theirs:
    // there the centre cell is PLAT / ICE, never EMPTY.
    const bored = () => {
        const g = sim.makeGame(buildLevel(0))
        for (let y = 7; y <= 29; y++) g.grid[y * sim.W + 8] = sim.EMPTY
        g.climbers[0].x = 8.05; g.climbers[0].y = 22
        g.climbers[0].vy = 0; g.climbers[0].grounded = false; g.climbers[0].climbing = false
        return g
    }
    const wedgeFree = () => {
        const g = bored()
        let wedged = false
        for (let t = 0; t < 120; t++) {
            sim.step(g, { a: {}, b: {} })
            if (g.climbers[0].grounded && g.climbers[0].y < 30) wedged = true
        }
        return !wedged && g.climbers[0].grounded && g.climbers[0].y >= 31.9
    }
    const hugRight = () => {
        const g = bored()
        let minX = g.climbers[0].x
        for (let t = 0; t < 60; t++) {
            sim.step(g, { a: { r: true }, b: {} })
            minX = Math.min(minX, g.climbers[0].x)
        }
        return minX >= 7.7 && g.climbers[0].x > 8.05
    }
    ok(wedgeFree(), 'a fall down the bored column wedged in mid-air on the pocket wall — the shaft law is gone')
    ok(hugRight(), 'a rightward move from the shaft hug teleported the body through the massif — the penetration law is gone')

    // regression guards: the shelf catch and the pocket stand still land
    const shelfCatch = () => {
        const g = sim.makeGame(buildLevel(0))
        for (let y = 7; y <= 29; y++) g.grid[y * sim.W + 8] = sim.EMPTY
        g.climbers[0].x = 8.05; g.climbers[0].y = 5; g.climbers[0].vy = 0.02
        for (let t = 0; t < 40; t++) sim.step(g, { a: {}, b: {} })
        return g.climbers[0].grounded && g.climbers[0].y <= 6.05
    }
    const pocketStand = () => {
        const g = sim.makeGame(buildLevel(0))
        g.climbers[0].x = 7.5; g.climbers[0].y = 5; g.climbers[0].vy = 0.02
        for (let t = 0; t < 40; t++) sim.step(g, { a: {}, b: {} })
        return g.climbers[0].grounded && g.climbers[0].y <= 6.05
    }
    ok(shelfCatch(), 'a hug fall onto the shelf row no longer lands on the shelf/pocket strip — the catch regressed')
    ok(pocketStand(), 'the pocket stand (the condor\'s safe strip) no longer lands — the shaft law ate it')
}

if (MUT) {
    section('MUTATIONS — each one MUST turn an honest check red')
    const tryMut = (name, apply, probe) => {
        const base = probe()
        ok(base, `mutation harness broken: baseline for '${name}' is already false`)
        const save = { ...sim.CFG }
        Object.assign(sim.CFG, apply)
        const verdict = probe()
        Object.assign(sim.CFG, save)
        console.log(`  mut ${name}: ${verdict ? 'SURVIVED (BAD)' : 'caught by the audit'}`)
        ok(!verdict, `${name} SURVIVED — a check stopped touching this rule`)
    }
    tryMut('dig=false (ice never breaks)', { dig: false }, () => plan(sim.makeGame(buildLevel(0))).ok)
    tryMut('shoulder=false (no head-stand)', { shoulder: false }, () => plan(sim.makeGame(buildLevel(2))).ok)
    tryMut('charge=false (the bear never sweeps)', { charge: false }, () => {
        const g = sim.makeGame(buildLevel(1))
        const e = g.beasts[0]
        g.climbers[0].x = 4.3; g.climbers[0].y = sim.H - 2; g.climbers[0].grounded = true
        let swept = false
        for (let t = 0; t < 240; t++) { sim.step(g); if (e.tell > 0 || e.charge > 0) swept = true }
        return swept
    })
    // #12901 item 3: the carry must be load-bearing for its own pins — each
    // switch off shortens the violence back to the old death, and the audit
    // must lose the accident with it
    tryMut('shove=false (the sweep reverts to death)', { shove: false }, () => {
        const g = sim.makeGame(buildLevel(1))
        g.nitpickers = []
        const e = g.beasts[0]
        e.x = 3.9; e.dir = 1; e.stun = 0; e.tell = 0; e.charge = 40; e.cool = 0
        g.climbers[0].x = 4.3; g.climbers[0].y = sim.H - 2; g.climbers[0].grounded = true
        let shoved = false
        for (let t = 0; t < 30 && !g.climbers[0].down; t++) {
            sim.step(g, { a: {}, b: {} })
            if (g.events.some(ev => ev.type === 'shove')) shoved = true
        }
        return shoved && !g.climbers[0].down
    })
    tryMut('shoveTicks=12 (the carry is half as long)', { shoveTicks: 12 }, () => {
        const g = sim.makeGame(buildLevel(1))
        g.nitpickers = []
        const e = g.beasts[0]
        e.x = 3.9; e.dir = 1; e.stun = 0; e.tell = 0; e.charge = 40; e.cool = 0
        g.climbers[0].x = 4.3; g.climbers[0].y = sim.H - 2; g.climbers[0].grounded = true
        for (let t = 0; t < 13; t++) sim.step(g, { a: {}, b: {} })
        return g.climbers[0].kickT > 0
    })
    tryMut('shoveDist=0 (the carry goes nowhere)', { shoveDist: 0 }, () => {
        const g = sim.makeGame(buildLevel(1))
        g.nitpickers = []
        const e = g.beasts[0]
        e.x = 3.9; e.dir = 1; e.stun = 0; e.tell = 0; e.charge = 40; e.cool = 0
        g.climbers[0].x = 4.3; g.climbers[0].y = sim.H - 2; g.climbers[0].grounded = true
        for (let t = 0; t < 30; t++) sim.step(g, { a: {}, b: {} })
        return g.climbers[0].x > 5.3
    })
    tryMut('climb=0 (no upward hold)', { climb: 0 }, () => plan(sim.makeGame(buildLevel(0))).ok)
    tryMut('jumpV=0 (no jumps at all)', { jumpV: 0 }, () => plan(sim.makeGame(buildLevel(2))).ok)
    tryMut('moveRight=false (P1 key path dead)', { moveRight: false }, () => plan(sim.makeGame(buildLevel(0))).ok)
    // #3151: the DOWN verb must be load-bearing for its own checks, not the win
    tryMut('down=false (the DOWN verb goes silent)', { down: false }, () => {
        const g = sim.makeGame(buildLevel(0))
        sim.step(g, { a: {}, b: {} })
        sim.step(g, { a: { d: 1 }, b: {} })
        return g.events.some(e => e.type === 'crouch')
    })
    // #9465: the beast must be load-bearing for its own pin — silence it and
    // the walk-into-animal check loses its accident (the animal is a ghost)
    tryMut('beast=false (the animal is a ghost)', { beast: false }, () => {
        const g = sim.makeGame(buildLevel(0))
        g.climbers[0].x = 2.5
        for (let t = 0; t < 90; t++) sim.step(g, { a: { r: 1 }, b: {} })
        return g.climbers[0].down
    })
    // #12901: the ceiling must answer its own pin — silence the switch and the
    // tell/fall/hit checks lose their accident (the spike is a stalactite)
    tryMut('icicle=false (the ceiling never answers)', { icicle: false }, () => {
        const g = sim.makeGame(buildLevel(1))
        for (const e of g.beasts) e.stun = 1e9
        g.climbers[0].x = 6.5; g.climbers[0].y = 32; g.climbers[0].grounded = true
        let answered = false
        for (let t = 0; t < 200 && !g.end; t++) {
            sim.step(g, { a: {}, b: {} })
            if (g.icicles[0].state !== 'hang' || g.climbers[0].down) answered = true
        }
        return answered
    })
    // #12901 item 4: the moving ice must be load-bearing for its own pins —
    // silence the switch and the carry/landing checks lose their accident:
    // the body falls through the band it was standing on
    tryMut('slabs=false (the moving ice is stage dressing)', { slabs: false }, () => {
        const g = sim.makeGame(buildLevel(1))
        const c = g.climbers[0], s = g.slabs[0]
        c.x = 11.5; c.y = s.y; c.grounded = true; c.onSlab = s.id
        s.hold = 0
        for (let t = 0; t < 10; t++) sim.step(g, { a: {}, b: {} })
        return c.grounded && Math.abs(c.y - s.y) < 0.01
    })
    // #9556: the hammer must be load-bearing for its own pin — silence the post
    // and the pickup flow loses its accident (the post is just a wall)
    tryMut('hammer=false (the post is just a wall)', { hammer: false }, () => {
        const g = sim.makeGame(buildLevel(0))
        g.climbers[0].x = 1.5
        sim.step(g, {})
        return g.hammerTaken
    })
    // #9940: the thief must be load-bearing for its own pin — silence the
    // switch and the banked-tally check loses its accident (the carrot is
    // free again and nobody ever dodges)
    tryMut('steal=false (the thief never comes)', { steal: false }, () => {
        const g = sim.makeGame(buildLevel(0))
        return plan(g).ok && g.vegTally === 3
    })
    // #9940: the clock must be load-bearing for its own pin — silence it and
    // the idle run lives forever (the mountain never closes)
    tryMut('time=false (idle forever)', { time: false }, () => {
        const g = sim.makeGame(buildLevel(0))
        g.beasts = []
        g.birds = []
        for (let t = 0; t < sim.CFG.stageTime + 60 && !g.end; t++) sim.step(g, {})
        return g.end === 'dead'
    })
    // #NEW: the respawn reserve must be load-bearing for its own pin — silence
    // it and the soft-lock check loses its accident (the body never gets up)
    tryMut('downRespawn=false (the mountain never gives them back)', { downRespawn: false }, () => {
        const g = sim.makeGame(buildLevel(1))
        g.climbers[0].x = 12.4; g.climbers[0].y = 6
        let down = false
        for (let t = 0; t < 60 && !down; t++) { sim.step(g, { a: {}, b: {} }); down = g.climbers[0].down }
        if (!down) return false
        for (let i = 0; i < sim.CFG.downRespawnTicks + 30; i++) sim.step(g, { a: {}, b: {} })
        return !g.climbers[0].down
    })
    // #9983: the get-up kick must be load-bearing for its own pin — silence it
    // and the loop check loses its exit (the body is re-downed in the band)
    tryMut('reviveKick=false (the mountain gives no room)', { reviveKick: false }, () => {
        const g = sim.makeGame(buildLevel(1))
        const e = g.beasts[0]
        e.x = 4.8; e.dir = -1; e.stun = 0; e.tell = 0; e.charge = 0; e.cool = 0
        g.climbers[0].x = 3.9; g.climbers[0].y = 32; g.climbers[0].down = true; g.climbers[0].downT = 0
        g.climbers[1].x = 3.55; g.climbers[1].y = 32
        sim.step(g, { a: {}, b: {} })
        if (g.climbers[0].down) return false
        let downs = 0
        for (let t = 0; t < 240; t++) {
            sim.step(g, { a: {}, b: {} })
            for (const ev of g.events) if (ev.type === 'down' && ev.who === 0) downs++
        }
        return downs === 0
    })
    // #12901: the swoopers must be load-bearing for their own pin — silence
    // the switch and the dip-side down loses its accident (the clock is a ghost)
    tryMut('nitpickers=false (the swoop is a ghost)', { nitpickers: false }, () => {
        const g = sim.makeGame(buildLevel(1))
        const b = g.nitpickers[0]
        b.t = b.period * 0.25 - 1                   // next step lands t=80: the dip's low end
        g.beasts = []
        g.climbers[0].x = b.x
        g.climbers[1].x = 1.5
        sim.step(g, { a: {}, b: {} })
        return g.events.some(ev => ev.type === 'down' && ev.cause === 'nitpicker')
    })
    // #9993: the penetration law must be load-bearing for its own pin — silence
    // it and the hug-move check loses its freedom (the old rule clamps every
    // move that touches an overlapped flank column, teleporting the body left
    // through the massif out of the shaft)
    tryMut('shaftPen=false (the hug is a trap)', { shaftPen: false }, () => {
        const g = sim.makeGame(buildLevel(0))
        for (let y = 7; y <= 29; y++) g.grid[y * sim.W + 8] = sim.EMPTY
        g.climbers[0].x = 8.05; g.climbers[0].y = 22
        g.climbers[0].vy = 0; g.climbers[0].grounded = false; g.climbers[0].climbing = false
        let minX = g.climbers[0].x
        for (let t = 0; t < 60; t++) {
            sim.step(g, { a: { r: true }, b: {} })
            minX = Math.min(minX, g.climbers[0].x)
        }
        return minX >= 7.7 && g.climbers[0].x > 8.05
    })
    // #9993: the shaft law must be load-bearing for its own pin — silence it
    // and the fall check loses its landing (the body wedges in mid-air on the
    // pocket wall's face instead of dropping to the shaft bottom)
    tryMut('shaftFall=false (the fall wedges on the wall)', { shaftFall: false }, () => {
        const g = sim.makeGame(buildLevel(0))
        for (let y = 7; y <= 29; y++) g.grid[y * sim.W + 8] = sim.EMPTY
        g.climbers[0].x = 8.05; g.climbers[0].y = 22
        g.climbers[0].vy = 0; g.climbers[0].grounded = false; g.climbers[0].climbing = false
        let wedged = false
        for (let t = 0; t < 120; t++) {
            sim.step(g, { a: {}, b: {} })
            if (g.climbers[0].grounded && g.climbers[0].y < 30) wedged = true
        }
        return !wedged && g.climbers[0].grounded && g.climbers[0].y >= 31.9
    })
}


// ------------------------------------------------------------- attract rule 6 ----
// ART.md rule 6 (#365): the attract shows ONE informational message at a
// time, cycling, over a dimmed demo — never a stacked tagline + rules wall.
// attract.js is the copy the shell actually renders, so this audit cannot rot
// away from the pixels.
section('attract (rule 6)')
{
    const { MESSAGES, PRESS } = await import('../src/games/IceClimber/attract.js')
    ok(MESSAGES.length >= 2, 'attract cycles through more than one message')
    ok(new Set(MESSAGES).size === MESSAGES.length, 'attract messages are unique')
    ok(MESSAGES.every((m) => m.length <= 44), 'no attract message wraps a narrow pane')
    ok(!!PRESS, 'attract keeps its press prompt')
    const jsx = readFileSync(new URL('../src/games/IceClimber/index.jsx', import.meta.url), 'utf8')
    const block = jsx.slice(jsx.indexOf("{screen === 'attract'"), jsx.indexOf("{screen === 'over'"))
    ok(block.length > 0, 'the attract block exists')
    ok(!/<br/.test(block), 'the attract stacks no hard line breaks')
    ok((block.match(/<p\b/g) || []).length === 1, 'the attract draws exactly one <p> (the press prompt)')
    ok(/<AttractMessage\b[^>]*messages=\{MESSAGES\}/.test(block), 'rules ride the cycling <AttractMessage>')
    ok(/bg-black\/[45]\d/.test(block), 'the attract dims the demo')
}

// ------------------------------------------------------------- motion rule 2 ----
// ART.md rule 2 (#4660): everything that moves animates — and the two climbers
// ARE this game's subject. Their paint block must carry a deterministic pose
// phase (goldens can pin the frames) and live poses for stride, hoist, tuck
// and flail. Static sprite = the audit goes red.
section('motion (rule 2)')
{
    const jsx = readFileSync(new URL('../src/games/IceClimber/index.jsx', import.meta.url), 'utf8')
    const loop = jsx.slice(jsx.indexOf('const ANIM ='), jsx.indexOf('for (let i = parts.length'))
    ok(/for \(const c of gs\.climbers\)/.test(loop), 'the climber paint loop exists')
    ok(/const ANIM = Math\.floor\(gs\.tick \/ 6\) % 2/.test(loop), 'sprite pose rides a deterministic tick-driven 2-frame phase')
    ok(!/Math\.random/.test(loop), 'the sprite loop is deterministic — frame goldens can pin it')
    ok(/const striding = !carried && c\.grounded && lp != null && Math\.abs\(c\.x - lp\.x\) > 0\.0005/.test(loop), 'stride detects motion against the last frame (walk pose is live)')
    // #12901: the carried body leans into its slide — a staggered body that
    // still played the stride read as running in place, and the carry was a
    // slide with a gait. The lean is the read: boots braced, no bob, tilt
    // toward kickTo until the body is set down.
    ok(/const carried = c\.kickT > 0/.test(loop) && /ctx\.rotate\(Math\.sign\(c\.kickTo - c\.x\) \* 0\.18\)/.test(loop),
        'the carried body leans into its slide (#12901 — the stagger reads as a carry, not a run)')
    ok(/hoisting/.test(loop) && /rising/.test(loop) && /flailing/.test(loop), 'hoist, tuck and flail poses exist — climb, jump and fall all animate')
}

// --------------------------------------------------------- bore marks #4664 ----
// The shaft must read as chewed ice, not open sky: paint consults the authored
// mountain (deterministic) to find cells this run PUNCHED, and paints a scored
// face + chip facets on their ice sides. Natural faces (authored EMPTY) wear
// nothing. Source pins — the pixel proof lives in iceplay.
section('bore marks (#4664)')
{
    const jsx = readFileSync(new URL('../src/games/IceClimber/index.jsx', import.meta.url), 'utf8')
    ok(/const authored = \(lvl\)/.test(jsx), 'paint can read the authored mountain (punched vs always-open)')
    ok(/const au = authored\(gs\.level\)/.test(jsx), 'paint consults the authored grid for the live level')
    ok(/if \(au\[y \* W \+ x\] === ICE\) \{/.test(jsx), 'marks answer only cells that were authored ICE (punched), never natural faces')
    ok(/rgba\(158,200,250,0\.5\)/.test(jsx) && /rgba\(214,236,255,0\.8\)/.test(jsx), 'the scored face and the chip facets both paint, in ice tones')
    const marksBlock = jsx.slice(jsx.indexOf('if (au[y * W + x] === ICE) {'), jsx.indexOf('ctx.fillStyle = `rgb(${_r},${_g},${_bl})`'))
    ok(!/Math\.random/.test(marksBlock), 'the marks block is deterministic — same hash family as the flecks')
}
if (MUT) {
    const jsxPath = new URL('../src/games/IceClimber/index.jsx', import.meta.url).pathname
    const jsxOrig = readFileSync(jsxPath, 'utf8')
    const markMutants = [
        ['the bore marks vanish (shaft is bare sky again)', jsxPath, jsxOrig,
            'if (au[y * W + x] === ICE) {', 'if (false && au[y * W + x] === ICE) {'],
        ['marks smear onto natural faces (history-blind)', jsxPath, jsxOrig,
            'if (au[y * W + x] === ICE) {', 'if (true) {'],
    ]
    for (const [name, path, orig, from, to] of markMutants) {
        if (!orig.includes(from)) { ok(false, `marks mutant anchor: ${name}`); continue }
        plant(path, orig.replace(from, to))
        try {
            const child = spawnSync(process.execPath, [process.argv[1]], { encoding: 'utf8' })
            ok(child.status !== 0, `marks mutant SURVIVED: ${name}`)
        } finally {
            pull(path)
        }
    }
}
if (MUT) {
    const jsxPath = new URL('../src/games/IceClimber/index.jsx', import.meta.url).pathname
    const jsxOrig = readFileSync(jsxPath, 'utf8')
    const motionMutants = [
        ['the sprite phase freezes to one frame', jsxPath, jsxOrig,
            'const ANIM = Math.floor(gs.tick / 6) % 2', 'const ANIM = 0'],
        ['the fist jitters with Math.random again', jsxPath, jsxOrig,
            'ctx.fillRect(-2 + (Math.floor(gs.tick / 4) % 2 ? 3 : -3), -26, 4, 5)',
            'ctx.fillRect(-2 + (Math.random() > 0.5 ? 3 : -3), -26, 4, 5)'],
        ['the stride pose is dead (walk looks like stand)', jsxPath, jsxOrig,
            'const striding = !carried && c.grounded && lp != null', 'const striding = false && !carried && c.grounded && lp != null'],
    ]
    for (const [name, path, orig, from, to] of motionMutants) {
        if (!orig.includes(from)) { ok(false, `motion mutant anchor: ${name}`); continue }
        plant(path, orig.replace(from, to))
        try {
            const child = spawnSync(process.execPath, [process.argv[1]], { encoding: 'utf8' })
            ok(child.status !== 0, `motion mutant SURVIVED: ${name}`)
        } finally {
            pull(path)
        }
    }
}
if (MUT) {
    const jsxPath = new URL('../src/games/IceClimber/index.jsx', import.meta.url).pathname
    const copyPath = new URL('../src/games/IceClimber/attract.js', import.meta.url).pathname
    const jsxOrig = readFileSync(jsxPath, 'utf8')
    const copyOrig = readFileSync(copyPath, 'utf8')
    const attractMutants = [
        ['attract stacks a second message', jsxPath, jsxOrig,
            'animate-pulse">{PRESS}</p>',
            'animate-pulse">{PRESS}</p>\n                    <p>ANOTHER RULE LINE STACKED</p>'],
        ['an attract message wraps the pane', copyPath, copyOrig,
            "'STAND ON YOUR PARTNER FOR THE LAST CARROT',",
            "'THE LAST CARROT HANGS ONE HEAD TALLER THAN ANY JUMP — STAND ON YOUR PARTNER',"],
        ['the attract stops dimming the demo', jsxPath, jsxOrig,
            'bg-black/55 flex flex-col',
            'bg-transparent flex flex-col'],
    ]
    for (const [name, path, orig, from, to] of attractMutants) {
        if (!orig.includes(from)) { ok(false, `attract mutant anchor: ${name}`); continue }
        plant(path, orig.replace(from, to))
        try {
            const child = spawnSync(process.execPath, [process.argv[1]], { encoding: 'utf8' })
            ok(child.status !== 0, `attract mutant SURVIVED: ${name}`)
        } finally {
            pull(path)
        }
    }
}
if (MUT) {
    const simPath = new URL('../src/games/IceClimber/sim.js', import.meta.url).pathname
    const planPath = new URL('../src/games/IceClimber/planner.js', import.meta.url).pathname
    const simOrig = readFileSync(simPath, 'utf8')
    const planOrig = readFileSync(planPath, 'utf8')
    const cornMutants = [
        ['the corn stops buying a climber back', simPath, simOrig,
            "if (CFG.cornLife && g.veg === 'CORN') g.lives++",
            'if (false && CFG.cornLife && g.veg === \'CORN\') g.lives++'],
        ['nextMountain forgets the prize rotation', planPath, planOrig,
            "g.veg = meta.veg || 'CARROT'",
            "g.veg = 'CARROT'"],
    ]
    for (const [name, path, orig, from, to] of cornMutants) {
        if (!orig.includes(from)) { ok(false, `corn mutant anchor: ${name}`); continue }
        plant(path, orig.replace(from, to))
        try {
            const child = spawnSync(process.execPath, [process.argv[1]], { encoding: 'utf8' })
            ok(child.status !== 0, `corn mutant SURVIVED: ${name}`)
        } finally {
            pull(path)
        }
    }
}

if (MUT) {
    // #12901 item 4: the placements themselves must answer — freeze the
    // slider, breach its fence west, or drag the lift column into the
    // serac, and the audit above must lose the accident with each.
    const levelsPath = new URL('../src/games/IceClimber/levels.js', import.meta.url).pathname
    const levelsOrig = readFileSync(levelsPath, 'utf8')
    const slabMutants = [
        ['the slider stops moving (the floor is static again)', levelsPath, levelsOrig,
            'spd: 0.03', 'spd: 0'],
        ['the slider fence breaches west (the bore bypass returns)', levelsPath, levelsOrig,
            'min: 11.0', 'min: 8.0'],
        ['the lift column breaches into the serac (the carry would shove)', levelsPath, levelsOrig,
            'x: 13.5', 'x: 12.5'],
    ]
    for (const [name, path, orig, from, to] of slabMutants) {
        if (!orig.includes(from)) { ok(false, `slab mutant anchor: ${name}`); continue }
        plant(path, orig.replace(from, to))
        try {
            const child = spawnSync(process.execPath, [process.argv[1]], { encoding: 'utf8' })
            ok(child.status !== 0, `slab mutant SURVIVED: ${name}`)
        } finally {
            pull(path)
        }
    }
}

console.log(`\nicecheck: ${pass}/${pass + fails.length} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
fails.forEach(f => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
