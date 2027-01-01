// popexcheck.mjs — PRINCE OF PERSIA EX, the Node audit (stages 1, 2a, 2b,
// 3-slice-1, 3-slice-2, 3-slice-3, 4-slice-1, 4-slice-2, 4-slice-3,
// 4-slice-4 and 5-slice-1 of #7243).
// Boots the pure sim and pins the 1989 rules the fork carries: the run that
// builds and skids, the variable jump, the ledge caught automatically as you
// fall toward it and the fluid climb-over, the leap of faith (steer away, no
// grab), falls measured in floors (one safe, two blood, three kills), no
// lives — death restarts the court while the hour keeps running — the hour
// itself, and the court winnable by the game's own brain at full health,
// twice to identical hashes. Stage 2a adds the second court: the void (a hole
// in the floor row is a bottomless shaft — the fall is not caught and it
// kills), the spikes (solid like stone, lethal on touch from flank or crown),
// the moon terrace winnable by the brain. Stage 2b adds the duel: the guard
// patrols its post and alerts on sight, its wind-up is the readable telegraph,
// Block held through the hit window parries and stuns the guard, Strike kills
// it in GUARD_HP hits, the guard is the corridor wall (bodies do not pass
// bodies), and the brain wins the guard post at full health. Stage 3 slice 1
// adds the flasks: the red that teaches, the large red that rewards, the
// poison that kills — the 1989 rebuild's pickup geometry verbatim (the grab
// radius, the one-floor row window, no ground check), max hearts carried
// through deaths and courts, and the brain's measured hop over the poison. Stage
// 4 slice 1 adds the fifth and sixth courts — the spike walk (a traversal
// gauntlet with no guard) and the broken span (the mirror as a bridge over an
// unjumpable chasm) — and the full run now falls to the brain on one clock
// across all six. The animation system is pinned too: every clip samples
// finite, the run cycle is continuous,
// the sash trails the stride. No browser, no DOM — sim/anim/levels/music/planner
// are pure by law.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { makeGame, step, cloneGame, stateHash, clockText, isSolid, chompDown, duelistOf, CFG } from '../src/games/PrinceOfPersiaEx/sim.js'
import { makeDemo, demoInput } from '../src/games/PrinceOfPersiaEx/planner.js'
import { makeAnim, stepAnim, sampleClip, CLIPS, JOINTS } from '../src/games/PrinceOfPersiaEx/anim.js'
import { LEVELS, LEVEL_COUNT, ROOM_W, parse } from '../src/games/PrinceOfPersiaEx/levels.js'
import { trackFor, stepFor, COURT_BEDS, PRESSURE_MIN, PRESSURE_RISER, FINAL_MIN, FINAL_RISER, duelHold, DUEL_DUCK, DUEL_CUES, DUEL_HELD } from '../src/games/PrinceOfPersiaEx/music.js'
import { makeCloth, stepCloth, topPinned, COLS, ROWS, BAND_H, restWidth } from '../src/games/PrinceOfPersiaEx/cloth.js'
import { MUSIC } from '../src/utils/AudioController.js'

let pass = 0, fail = 0
const ok = (name, cond) => { if (cond) { pass++; console.log(`PASS ${name}`) } else { fail++; console.log(`FAIL ${name}`) } }

const T = CFG.TILE
const run = (g, ticks, inp = {}) => { for (let i = 0; i < ticks; i++) step(g, inp) }
const hasEv = (g, type, pred = () => true) => g.events.some((e) => e.type === type && pred(e))
const clearEv = (g) => g.events.splice(0)
const pilot = (g, maxT = 60 * 60 * 2) => {
    const d = makeDemo()
    let t = 0
    while (g.status === 'play' && t < maxT) { step(g, demoInput(d, g)); t++ }
    return t
}

// ---- 1. boots ------------------------------------------------------------------
{
    const g = makeGame(0)
    ok('boots into play', g.status === 'play' && g.p.onGround && g.p.hp === CFG.startHP)
    ok('twelve courts: NIGHT COURT, MOON TERRACE, GUARD POST, HALL OF GLASS, SPIKE WALK, BROKEN SPAN, SHADOW\'S LAIR, PRINCESS\'S MOUSE, CHOMPER\'S WALK, GUARDS\' GALLERY, NO-ESCAPE COURT, THRONE ROOM',
        LEVEL_COUNT === 12 && LEVELS[0].name === 'THE NIGHT COURT' &&
        LEVELS[1].name === 'THE MOON TERRACE' && LEVELS[2].name === 'THE GUARD POST' &&
        LEVELS[3].name === 'THE HALL OF GLASS' &&
        LEVELS[4].name === 'THE SPIKE WALK' && LEVELS[5].name === 'THE BROKEN SPAN' &&
        LEVELS[6].name === "THE SHADOW'S LAIR" &&
        LEVELS[7].name === "THE PRINCESS'S MOUSE" && LEVELS[8].name === "THE CHOMPER'S WALK" &&
        LEVELS[9].name === "THE GUARDS' GALLERY" && LEVELS[10].name === 'THE NO-ESCAPE COURT' &&
        LEVELS[11].name === 'THE THRONE ROOM')
    ok('the guard post stations its relay of three', LEVELS[2].guards.length === 3 &&
        LEVELS[2].guards[0].c === 4 && LEVELS[2].guards[1].c === 9 && LEVELS[2].guards[2].c === 30 &&
        LEVELS[2].guards.every((gd) => LEVELS[2].solid[(gd.r + 1) * LEVELS[2].W + gd.c] === 1) &&
        LEVELS[2].guards.map((gd) => Math.floor(gd.c / ROOM_W)).join(',') === '0,0,1')
    // the guard glyph obeys the same floor law as P and E — a guard with no
    // floor under it fails loudly at parse time (start/exit get valid floors
    // here, so the guard is the only thing that can throw)
    let guardThrew = false
    try {
        parse({ name: 'BAD', rows: ['.G.', '...', '###'] })
    } catch { guardThrew = true }
    ok('a guard with no floor under it throws', guardThrew)
    ok('start stands on floor', g.level.solid[(g.level.start.r + 1) * g.level.W + g.level.start.c] === 1)
    ok('exit stands on floor', g.level.solid[(g.level.exit.r + 1) * g.level.W + g.level.exit.c] === 1)
    ok('torches and banners parsed', g.level.torches.length === 2 && g.level.banners.length === 2)
    ok('the hour is one hour', g.clock === 60 * 60 * 60 && clockText(g) === '60:00')
    ok('prince starts at the marker', Math.round(g.p.x) === g.level.start.c * T + T / 2 && Math.round(g.p.y) === (g.level.start.r + 1) * T)
}

// ---- 2. the run ------------------------------------------------------------------
{
    const g = makeGame(0)
    const x0 = g.p.x
    run(g, 100, { right: true })
    ok('running builds speed', g.p.vx > CFG.RUN_MAX - 0.2 && g.p.state === 'run')
    ok('running covers ground', g.p.x - x0 > 300)
    ok('facing the run', g.p.facing === 1)
    // skid: reverse at speed decelerates hard, then turns
    run(g, 40, { left: true })
    ok('reverse skids then turns', g.p.vx < 0 || g.p.facing === -1)
    // friction stops him
    const vxAfter = Math.abs(g.p.vx)
    run(g, 30, {})
    ok('friction brings him to rest', Math.abs(g.p.vx) < vxAfter)
}

// ---- 3. the jump -------------------------------------------------------------------
{
    const g = makeGame(0)
    run(g, 60, { right: true })
    clearEv(g)
    step(g, { right: true, jump: true }) // the edge
    step(g, { right: true })             // released — a tap
    ok('tap jump leaves the ground', !g.p.onGround && g.p.vy < 0 && g.p.state === 'jump')
    ok('jump fires an event', hasEv(g, 'jump'))
    let tapApex = g.p.y
    for (let i = 0; i < 90 && !g.p.onGround; i++) { step(g, { right: true }); tapApex = Math.min(tapApex, g.p.y) }
    ok('tap jump lands', g.p.onGround && hasEv(g, 'land'))

    const h = makeGame(0)
    run(h, 60, { right: true })
    step(h, { right: true, jump: true })
    let holdApex = h.p.y
    for (let i = 0; i < 120 && !h.p.onGround; i++) { step(h, { right: true, jump: true }); holdApex = Math.min(holdApex, h.p.y) }
    ok('held jump flies higher', holdApex < tapApex - 40)
    ok('held jump still lands', h.p.onGround)
}

// ---- 4. the ledge grammar ----------------------------------------------------------
{
    // white-box: falling beside the wall (cols 16-17, top at row 7)
    const g = makeGame(0)
    g.p.x = 16 * T - 14
    g.p.y = 300
    g.p.vx = 0
    g.p.vy = 2
    g.p.onGround = false
    g.p.state = 'fall'
    g.p.facing = 1
    g.p.fallFrom = 300
    clearEv(g)
    let t = 0
    while (g.p.state !== 'hang' && t++ < 30) step(g, {})
    ok('the ledge is caught as you fall', g.p.state === 'hang' && hasEv(g, 'grab'))
    ok('hang pins to the ledge top', g.p.hangCol === 16 && g.p.hangRow === 7)
    // settle into the hang, then climb over
    run(g, 14, {})
    ok('the body settles into the hang', Math.abs(g.p.y - (7 * T + CFG.HANG_DROP)) < 6)
    clearEv(g)
    run(g, CFG.CLIMB_TICKS + 4, { up: true })
    ok('climb-over stands him on the ledge', g.p.state === 'idle' && g.p.onGround && Math.abs(g.p.y - 7 * T) < 1)
    ok('climb lands him on the wall tile', g.p.x >= 16 * T && g.p.x <= 18 * T)
    ok('climb fires its cues', hasEv(g, 'climb') && hasEv(g, 'climbed'))

    // steering away mid-fall is the leap of faith: no grab, straight down
    const l = makeGame(0)
    l.p.x = 16 * T - 14
    l.p.y = 300
    l.p.vy = 2
    l.p.onGround = false
    l.p.state = 'fall'
    l.p.facing = 1
    l.p.fallFrom = 300
    clearEv(l)
    let t2 = 0
    while (l.p.state === 'fall' && l.p.y < 7 * T + 120 && t2++ < 60) step(l, { left: true })
    ok('steering away refuses the grab (leap of faith)', !hasEv(l, 'grab') && l.p.y > 7 * T)

    // drop from the hang
    const d = makeGame(0)
    d.p.x = 16 * T - 14
    d.p.y = 300
    d.p.vy = 2
    d.p.onGround = false
    d.p.state = 'fall'
    d.p.facing = 1
    let t3 = 0
    while (d.p.state !== 'hang' && t3++ < 30) step(d, {})
    run(d, 12, {})
    clearEv(d)
    step(d, { down: true })
    ok('down lets go', d.p.state === 'fall' && hasEv(d, 'drop'))
    // and the cooldown keeps the re-grab from snapping him straight back
    run(d, 3, { right: true })
    ok('release has a cooldown', d.p.state === 'fall' && !hasEv(d, 'grab'))
}

// ---- 4b. the climb-over's tuck-and-swing (#8221) and the drop zone that asks (#8262) ----
{
    // The honest gap's law: the body never intersects the ledge it climbs.
    // The old path slid the body over the corner while the feet were still
    // below the top — a few px of sweep at speed (28-43 px² measured on the
    // Night Court ledge, and up to 176 px² when the catch pressed the edge
    // into the face). The climb is now three beats on the sim's own clock:
    // pull-in (the edge settles half a pixel clear of the face), rise (the
    // feet climb beside the column, never crossing it), swing (the body
    // crosses the corner above the stone to the stand).
    // #8262's law is the hang side of the same family: the catch asks the
    // drop zone — a face with FOREIGN stone at the hang's landing depth
    // (stepped masonry, a floor row beside the face, the ledge's own mass
    // under a buried face) gives no hang at all, and the prince lands where
    // he was already going. The 1989 set's ledges never embed; the grabbed
    // column's own press is exempt — the pull-in above owns it.
    const bodyOver = (g, col) => {
        const p = g.p
        const x0 = p.x - CFG.BODY_W / 2, x1 = p.x + CFG.BODY_W / 2
        if (x1 <= col * T || x0 >= (col + 1) * T) return 0
        const ox = Math.min(x1, (col + 1) * T) - Math.max(x0, col * T)
        let oy = 0
        for (let r = 0; r < g.H; r++) {
            if (!isSolid(g, col, r)) continue
            const o = Math.min(p.y, (r + 1) * T) - Math.max(p.y - CFG.BODY_H, r * T)
            if (o > 0) oy += o
        }
        return ox * oy
    }
    const stageFall = (x, side, y = 300) => {
        const g = makeGame(0)
        g.p.x = x; g.p.y = y; g.p.vx = 0; g.p.vy = 2
        g.p.onGround = false; g.p.state = 'fall'; g.p.facing = side; g.p.fallFrom = y
        let t = 0
        while (g.p.state !== 'hang' && t++ < 30) step(g, {})
        run(g, 14, {})
        return g
    }
    // the catch range on a face whose DROP ZONE IS CLEAR — the edge from 4px
    // inside the face (the "at speed" catch) to 4px clear, on the ledge's
    // west face (cols 16-17, top row 7; col 15 is open at the hang's depth).
    // Every climb tick from the pull-in's end is measured.
    const cases = [
        ['west face, edge 4px clear', 16 * T - 14, 1],
        ['west face, edge at the face', 16 * T - 10, 1],
        ['west face, edge 4px inside', 16 * T - 6, 1],
    ]
    for (const [name, x, side] of cases) {
        const g = stageFall(x, side)
        ok(`the ledge is caught (${name})`, g.p.state === 'hang')
        const faceX = side > 0 ? g.p.hangCol * T : (g.p.hangCol + 1) * T
        const topY = g.p.hangRow * T
        let sweep = 0, below = 0, ticks = 0
        for (let i = 0; i < CFG.CLIMB_TICKS + 2; i++) {
            step(g, { up: true })
            if (g.p.state === 'idle') break
            if (g.p.state !== 'climb') continue
            const ct = g.p.climbT
            if (ct < 7) continue // the pull-in's own transient is the catch's press
            ticks++
            if (bodyOver(g, g.p.hangCol) > 0) sweep++                       // the corner law
            if (ct <= 16) {                                                  // the rise: clear of the face
                const edge = side > 0 ? g.p.x + CFG.BODY_W / 2 : g.p.x - CFG.BODY_W / 2
                if (side > 0 ? edge > faceX - 0.4 : edge < faceX + 0.4) sweep++
            }
            if (ct >= 17 && g.p.y > topY + 0.01) below++                     // the swing: above the stone
        }
        ok(`the climb never sweeps the corner (${name})`, ticks >= 19 && sweep === 0 && below === 0)
        ok(`the climb-over stands him on the ledge (${name})`, g.p.state === 'idle' && g.p.onGround && Math.abs(g.p.y - topY) < 1)
    }
    // #8262 — the drop zone asks. The same catch range on the ledge's EAST
    // face is stepped masonry: col 18 is solid a course below the face (row
    // 8), so the hang's landing box settles into the step (measured: 252
    // px²) — the catch refuses and the prince lands where he was already
    // going. The 1989 set's ledges never embed; the grabbed column's own
    // press (the west gap-4 case above) is exempt — #8221's pull-in owns it.
    const stepped = [
        // edge 4px inside: the feet probe spans cols 17-18 — the ledge top catches him
        ['east face, edge 4px inside', 18 * T + 6, -1, 7 * T],
        // edge at the face (the issue's repro): the feet probe is col 18 — the step
        ['east face, edge at the face', 18 * T + 10, -1, 8 * T],
        ['east face, edge 3px clear', 18 * T + 13, -1, 8 * T],
    ]
    for (const [name, x, side, landY] of stepped) {
        const g = stageFall(x, side)
        ok(`the stepped face gives no hang (${name})`, g.p.state !== 'hang' && !hasEv(g, 'grab'))
        ok(`the prince lands where he was going (${name})`,
            g.p.state === 'idle' && g.p.onGround && Math.abs(g.p.y - landY) < 1 && g.p.hp === CFG.startHP)
    }
    // the buried face: the ledge's own mass. A fall over the ledge's east
    // half, hugging col 16's east face — a face buried under col 17 — used
    // to anchor the catch at col 16 and settle the body 880 px² INTO the
    // ledge's mass. The drop zone asks: no hang, and the landing is the
    // ledge top he was falling onto.
    {
        const g = stageFall(17 * T + 10, -1)
        ok('the face buried under the ledge mass gives no hang', g.p.state !== 'hang' && !hasEv(g, 'grab'))
        ok('the buried-face fall lands on the ledge', g.p.state === 'idle' && g.p.onGround && Math.abs(g.p.y - 7 * T) < 1)
    }
    // the floor-level step, court-wide: a row-8 step whose floor row runs on
    // beside the face puts the floor band inside the hang's box (252 px² at
    // every such step in eight courts). Staged one course up so the landing
    // is the floor law's own: no hang, floor under the feet, no blood.
    {
        const g = stageFall(28 * T - 10, 1, 8 * T - 20)
        ok('the floor-level step gives no hang', g.p.state !== 'hang' && !hasEv(g, 'grab'))
        ok('the step-side fall lands on the floor unhurt',
            g.p.state === 'idle' && g.p.onGround && Math.abs(g.p.y - 9 * T) < 1 && g.p.hp === CFG.startHP)
    }
    // and the law is not the Night Court's: the Moon Terrace's first step
    // refuses the same way (the scan found stepped faces in eight courts).
    {
        const m = makeGame(1)
        m.p.x = 5 * T - 10; m.p.y = 8 * T - 20; m.p.vx = 0; m.p.vy = 2
        m.p.onGround = false; m.p.state = 'fall'; m.p.facing = 1; m.p.fallFrom = 8 * T - 20
        let t = 0
        while (m.p.state !== 'hang' && t++ < 30) step(m, {})
        run(m, 14, {})
        ok('the Moon Terrace step gives no hang', m.p.state !== 'hang' && !hasEv(m, 'grab'))
        ok('the Moon Terrace step-side fall lands on the floor', m.p.state === 'idle' && m.p.onGround && Math.abs(m.p.y - 9 * T) < 1)
    }
    // the catch's press is the grab's own — and the pull-in takes it out
    {
        const g = stageFall(16 * T - 6, 1) // the edge 4px inside the face
        let press = 0, out = -1
        for (let i = 0; i < CFG.CLIMB_TICKS + 2; i++) {
            step(g, { up: true })
            if (g.p.state === 'idle') break
            if (g.p.state !== 'climb') continue
            if (g.p.climbT === 0) press = bodyOver(g, g.p.hangCol)
            if (g.p.climbT === 6) out = bodyOver(g, g.p.hangCol)
        }
        ok("the catch's press is real and the pull-in takes it out by tick 6", press > 50 && out === 0)
    }
    // the shimmy asks the wall: it never presses the body past the face
    {
        const g = stageFall(16 * T - 14, 1) // the edge 4px clear — room to shimmy in
        let inside = 0
        for (let i = 0; i < 20; i++) {
            step(g, { right: true }) // toward the wall
            if (g.p.x + CFG.BODY_W / 2 > 16 * T + 0.01) inside++
        }
        ok('the shimmy never presses the body into the wall', inside === 0 && g.p.x > 16 * T - 14)
    }
}

// ---- 4c. the thin lip is caught (#8387) ------------------------------------------------
{
    // The wall-face law used to require stone a course below the ledge top:
    // a one-tile lip with open air under it had no face to press, and the
    // prince fell straight past its edge. The 1989 ledge lip is catchable
    // from the side — the relaxation binds the thin case to the same two
    // laws that bind the wall face: the press/landing gap window, and the
    // drop zone that asks (#8262). The bedrock row still refuses: the floor
    // he is about to land on is never a grab, and a shaft's floor edge stays
    // no ledge to grab. The shelf carries one floating lip to meet — Night
    // Court row 7 col 11, open air under it, off every probe the brain
    // steers by (the wall probe reads the walk row, the gap probe the floors
    // below them), so the route is untouched.
    ok('the shelf carries its one floating lip',
        LEVELS[0].solid[7 * LEVELS[0].W + 11] === 1 &&
        LEVELS[0].solid[6 * LEVELS[0].W + 11] === 0 &&
        LEVELS[0].solid[8 * LEVELS[0].W + 11] === 0)
    const stageLipFall = (x, side, y = 200) => {
        const g = makeGame(0)
        g.p.x = x; g.p.y = y; g.p.vx = 0; g.p.vy = 2
        g.p.onGround = false; g.p.state = 'fall'; g.p.facing = side; g.p.fallFrom = y
        let t = 0
        while (g.p.state !== 'hang' && t++ < 60) step(g, {})
        return g
    }
    // the catch: the west face, the edge 4px clear — where the wall-face law
    // used to drop him, the lip is caught and the climb-over stands him on it
    {
        const g = stageLipFall(11 * T - 14, 1)
        ok('the thin lip is caught as you fall', g.p.state === 'hang' && hasEv(g, 'grab'))
        ok('the hang pins to the lip top', g.p.hangCol === 11 && g.p.hangRow === 7)
        run(g, 14, {})
        ok('the body settles into the hang under the lip', Math.abs(g.p.y - (7 * T + CFG.HANG_DROP)) < 6)
        clearEv(g)
        run(g, CFG.CLIMB_TICKS + 4, { up: true })
        ok('the climb-over stands him on the lip', g.p.state === 'idle' && g.p.onGround && Math.abs(g.p.y - 7 * T) < 1)
        ok('the stand is on the lip tile', g.p.x >= 11 * T - 2 && g.p.x <= 12 * T + 2)
    }
    // the gap window still binds the thin case: falling with the body over the
    // lip is a LANDING on its top, never a grab
    {
        const g = makeGame(0)
        g.p.x = 11 * T + T / 2
        g.p.y = 7 * T - 40
        g.p.vx = 0; g.p.vy = 2
        g.p.onGround = false; g.p.state = 'fall'; g.p.facing = 1; g.p.fallFrom = 7 * T - 40
        clearEv(g)
        let t = 0
        while (g.p.state === 'fall' && t++ < 60) step(g, {})
        ok('falling onto the lip lands, never grabs', !hasEv(g, 'grab') && g.p.state !== 'hang')
        ok('the landing is the lip top, unhurt', g.p.onGround && Math.abs(g.p.y - 7 * T) < 1 && g.p.hp === CFG.startHP)
    }
    // steering away mid-fall is still the leap of faith: no grab on the lip
    {
        const g = makeGame(0)
        g.p.x = 11 * T - 14
        g.p.y = 7 * T - 40
        g.p.vx = 0; g.p.vy = 2
        g.p.onGround = false; g.p.state = 'fall'; g.p.facing = 1; g.p.fallFrom = 7 * T - 40
        clearEv(g)
        let t = 0
        while (g.p.state === 'fall' && g.p.y < 7 * T + 60 && t++ < 60) step(g, { left: true })
        ok('steering away refuses the grab on the lip too', !hasEv(g, 'grab') && g.p.y > 7 * T)
    }
    // the bedrock row still refuses: the floor's own edge is never a grab —
    // staged at the east shaft's west lip (col 25, floor row; the body lands
    // on whole floor either way), where the wall-face law and the bedrock
    // clause both used to answer no
    {
        const g = makeGame(0)
        g.p.x = 26 * T + 9
        g.p.y = 8 * T
        g.p.vx = 0; g.p.vy = 2
        g.p.onGround = false; g.p.state = 'fall'; g.p.facing = -1; g.p.fallFrom = 8 * T
        clearEv(g)
        let t = 0
        while (g.p.state === 'fall' && t++ < 60) step(g, {})
        ok('the floor edge gives no hang (bedrock refuses)', g.p.state !== 'hang' && !hasEv(g, 'grab'))
        ok('the floor-edge fall lands safe', g.p.state === 'idle' && g.p.onGround &&
            Math.abs(g.p.y - 9 * T) < 1 && g.p.hp === CFG.startHP)
    }
}

// ---- 5. falls are measured in floors --------------------------------------------------
{
    // one floor: safe
    const g = makeGame(0)
    g.p.x = 18 * T + T / 2 // the step at col 18, top at row 8
    g.p.y = 8 * T
    g.p.fallFrom = 8 * T
    g.p.onGround = true
    g.p.state = 'idle'
    clearEv(g)
    run(g, 40, { right: true }) // walk off the step onto the ground
    ok('one floor lands safe', g.p.hp === CFG.startHP && !hasEv(g, 'hurt') && (hasEv(g, 'land') || g.p.onGround))

    // two floors: blood — a clean vertical drop from two floors up
    const h = makeGame(0)
    h.p.x = 15 * T + T / 2 // over the ground at col 15, two floors up
    h.p.y = 7 * T
    h.p.fallFrom = 7 * T
    h.p.vx = 0
    h.p.onGround = true
    h.p.state = 'idle'
    clearEv(h)
    let th = 0
    while (h.p.onGround && th++ < 60) step(h, {}) // let go of the perch
    run(h, 30, {})                                // and the fall does the rest
    ok('two floors cost blood', h.p.hp === CFG.startHP - 1 && hasEv(h, 'hurt', (e) => e.fall >= 2 && e.fall < 3))

    // three floors and up: death — and the hour keeps running
    const k = makeGame(0, { clock: 5000 })
    k.p.x = 10 * T + T / 2
    k.p.y = 300
    k.p.vy = 2
    k.p.onGround = false
    k.p.state = 'fall'
    k.p.fallFrom = 4 * T // five floors of fall, measured from the launch
    clearEv(k)
    let t = 0
    while (k.status === 'play' && t++ < 90) step(k, {})
    ok('the deep fall kills', k.status === 'dying' && k.p.deathReason === 'fall' && hasEv(k, 'die'))
    const clockAtDeath = k.clock
    run(k, CFG.DYING_TICKS + 4, {})
    ok('death restarts the court', k.status === 'play' && k.p.hp === k.p.maxHP && Math.round(k.p.y) === (k.level.start.r + 1) * T)
    ok('the hour kept running through the death', k.clock < clockAtDeath && k.clock > clockAtDeath - 200)
}

// ---- 5b. the pool's laws: water breaks what bedrock counts (#8396), and the
// pools are swum, not stood in (#13211) ----------------------------------------------
{
    // the court wears its first pool: row 8, cols 30-32 water over bedrock
    const L = LEVELS[0]
    ok('the night court wears its pool',
        [30, 31, 32].every((c) => L.solid[8 * L.W + c] === 4) &&
        [30, 31, 32].every((c) => L.solid[9 * L.W + c] === 1))
    // water is never solid — the move laws, the guards' blocked() and the
    // brain's wall probe all read it open (isSolid is the one law they share)
    const g = makeGame(0)
    ok('water is not solid', !isSolid(g, 30, 8) && !isSolid(g, 31, 8) && !isSolid(g, 32, 8))

    // the third honest landing: a THREE-floor fall into the pool is caught —
    // no blood, no death, a splash (white-box: the prince hangs three floors
    // over the pool's middle column and lets go)
    const w = makeGame(0)
    w.p.x = 31 * T + T / 2
    w.p.y = 6 * T
    w.p.vx = 0
    w.p.vy = 2
    w.p.onGround = false
    w.p.state = 'fall'
    w.p.fallFrom = 6 * T
    clearEv(w)
    let t = 0
    while (w.p.state === 'fall' && t++ < 120) step(w, {})
    ok('the pool catches a three-floor fall',
        w.status === 'play' && w.p.hp === CFG.startHP &&
        hasEv(w, 'splash', (e) => e.fall >= 3) && !hasEv(w, 'hurt') && !hasEv(w, 'die'))
    // and the catch is not the end of it (#13211): the pool is swum, not
    // stood in — the landing feeds the stroke, the prince surfaces (the
    // float line: feet SWIM_SINK under the surface's top row, head above)
    // and the water holds him there
    run(w, 30, {})
    ok('the catch surfaces the swimmer',
        w.p.state === 'swim' && w.p.y < 9 * T - 8 && w.p.y > 8 * T && w.p.vy === 0 && w.p.onGround)
    // the swimmer's grammar is the stroke alone: no jump out of the water
    // (the rim answers — the climb-out below) and no blade in the water
    // (the 1989 law: the sheathed stroke)
    step(w, { jump: true, strike: true })
    ok('no jump and no blade in the water',
        w.p.state === 'swim' && w.p.vy === 0 && w.p.strikeT === 0 && w.p.onGround)
    ok('the stroke tops out under the run', CFG.SWIM_MAX < 2.2 && CFG.SWIM_ACCEL > 0)

    // the law's teeth: the same three floors over dry bedrock (col 15 — the
    // section-5 column, one floor higher), kill — a check that cannot see the
    // difference proves nothing
    const b = makeGame(0)
    b.p.x = 15 * T + T / 2
    b.p.y = 6 * T
    b.p.vx = 0
    b.p.vy = 2
    b.p.onGround = false
    b.p.state = 'fall'
    b.p.fallFrom = 6 * T
    clearEv(b)
    let t2 = 0
    while (b.status === 'play' && t2++ < 120) step(b, {})
    ok('bedrock still counts the floors', b.status === 'dying' && b.p.deathReason === 'fall')

    // the crossing is silent (#13211 keeps #8396's silence): the stroke
    // carries him through on the float — no fall math, no splash, no blood,
    // and the stroke's own cap never exceeded (the '+' flask at col 33 may
    // be drunk on the way out — a gain is not a wound)
    const d = makeGame(0)
    d.p.x = 31 * T + T / 2
    clearEv(d)
    let t3 = 0
    let sawSwim = false
    let maxV = 0
    while (d.p.x <= 33 * T && t3++ < 200) {
        step(d, { right: true })
        if (d.p.state === 'swim') sawSwim = true
        maxV = Math.max(maxV, Math.abs(d.p.vx))
    }
    ok('the stroke crosses silent — the pool is water, not fall',
        sawSwim && d.p.hp >= CFG.startHP && d.status === 'play' && !hasEv(d, 'splash') && !hasEv(d, 'hurt') &&
        maxV <= CFG.SWIM_MAX + 0.01 && d.p.x > 33 * T)

    // and the rim answers the face: swimming west into the step's flank,
    // the climb-out hooks the rim — one arm's pull, the rise beside the
    // column then the swing over (#8221's grammar) — and stands him on top
    // with the landing box clear (#8262's ask)
    const o = makeGame(0)
    o.p.x = 31 * T + T / 2
    o.p.y = 9 * T
    o.p.state = 'idle'
    o.p.onGround = true
    step(o, {})
    ok('the pool grounds the stroke', o.p.state === 'swim')
    let sawBeat = false
    let t4 = 0
    while (t4++ < 400) {
        step(o, { left: true })
        if (o.p.state === 'climbout') sawBeat = true
        if (sawBeat && o.p.state !== 'climbout' && o.p.state !== 'swim') break
    }
    ok('the rim answers the face — the climb-out stands him on the step',
        sawBeat && o.p.state === 'idle' && o.p.onGround &&
        Math.abs(o.p.y - (8 * T - 0.01)) < 0.5 &&
        o.p.x > 28 * T && o.p.x < 30 * T && hasEv(o, 'climbout'))

    // the parse law: water over the void is refused loudly — the #8387
    // thin-lip law's shape (a real surface only where the bottom stands)
    let threw = false
    try {
        parse({
            name: 'THE TEST COURT',
            rows: [
                '....................',
                '....................',
                '....................',
                '....................',
                '....................',
                '....................',
                '....................',
                '....................',
                '.P.................E',
                '##########~#########',
            ],
        })
    } catch { threw = true }
    ok('water over the void is refused', threw)
}

// ---- 6. the hour -----------------------------------------------------------------------
{
    const g = makeGame(0, { clock: 90 })
    run(g, 95, {})
    ok('the sands run out', g.status === 'lost' && g.clock === 0 && g.p.deathReason === 'time')
    ok('clockText counts down', clockText(makeGame(0, { clock: 47 * 60 + 12 })) === '0:47')
}

// ---- 7. winnable, by the game's own brain, twice ----------------------------------------
{
    const a = makeGame(0)
    const ticks = pilot(a)
    ok('the brain clears the court', a.status === 'won' || (a.status === 'clear'), `status=${a.status} ticks=${ticks}`)
    // the brain clears it with the flasks fed to it: the red at col 5 is
    // capped by maxHP, the big flask at col 33 lifts both to startHP + 1 —
    // it never took a hit to get there (stage 3 slice 2 doubles the night's
    // pots, so "unhurt" now reads as "hp at or above the start, never below")
    ok('the brain clears it unhurt', a.p.hp === CFG.startHP + 1, `hp=${a.p.hp}`)
    ok('the clear happens inside the hour', ticks < 60 * 60)

    const b = makeGame(0)
    pilot(b)
    const c = makeGame(0)
    pilot(c)
    ok('the run is deterministic', stateHash(b) === stateHash(c))

    // and the clone is a real clone: mutating it leaves the original alone
    const d = makeGame(0)
    run(d, 30, { right: true })
    const e = cloneGame(d)
    run(e, 60, { right: true, jump: true })
    ok('cloneGame isolates the original', d.p.x !== e.p.x && Math.abs(d.tick - 30) < 1e-9)
}

// ---- 8. the second court: the void and the spikes (stage 2a) ---------------------------------
{
    const g = makeGame(1)
    ok('the second court is THE MOON TERRACE', g.levelIndex === 1 && g.level.name === 'THE MOON TERRACE')
    ok('start and exit stand on floor',
        g.level.solid[(g.level.start.r + 1) * g.W + g.level.start.c] === 1 &&
        g.level.solid[(g.level.exit.r + 1) * g.W + g.level.exit.c] === 1)

    // the floor row is punched with a shaft; below the grid there is no bedrock
    const holes = []
    for (let c = 0; c < g.W; c++) if (g.level.solid[(g.H - 1) * g.W + c] === 0) holes.push(c)
    ok('the floor row carries a bottomless shaft', holes.length === 2 && holes[0] === 10 && holes[1] === 11)
    ok('a hole is not solid', isSolid(g, 10, g.H - 1) === false && isSolid(g, 11, g.H - 1) === false)
    ok('below the grid is nothing (the void, not bedrock)', isSolid(g, 5, g.H) === false)

    // spikes: solid like stone (they block a move the same way) but lethal —
    // the new 40-column terrace carries two runs (stage 3 slice 2)
    let spikeCells = 0
    for (let i = 0; i < g.level.solid.length; i++) if (g.level.solid[i] === 2) spikeCells++
    ok('the spike runs parse to four solid cells', spikeCells === 4 && isSolid(g, 14, 8) === true && isSolid(g, 15, 8) === true)

    // walk into the shaft: the fall is not caught — the bottom row has no
    // course below it, so the ledge grab refuses — and the void kills
    const v = makeGame(1)
    v.p.x = 9 * T + T / 2 // on the floor just left of the hole (col 9)
    v.p.y = (g.H - 1) * T
    v.p.onGround = true
    v.p.state = 'idle'
    v.p.facing = 1
    clearEv(v)
    let tv = 0
    while (v.status === 'play' && tv++ < 300) step(v, { right: true })
    ok('walking into the shaft kills', v.status === 'dying' && v.p.deathReason === 'void' && hasEv(v, 'die', (e) => e.why === 'void'))
    ok('the shaft gives no ledge to grab', !hasEv(v, 'grab'))

    // the spike run from the flank: the block parks the body at the spike
    // face and contact kills — you cannot press a spike run (1989 rule)
    const s = makeGame(1)
    s.p.x = 13 * T + T / 2 // on the floor left of the run (col 13)
    s.p.y = (g.H - 1) * T
    s.p.onGround = true
    s.p.state = 'idle'
    s.p.facing = 1
    clearEv(s)
    let ts = 0
    while (s.status === 'play' && ts++ < 300) step(s, { right: true })
    ok('walking into the spikes kills', s.status === 'dying' && s.p.deathReason === 'spike')

    // and the crown: standing on the spike row kills too — the tips touch the
    // tile top, so there is no safe rim to land on
    const st = makeGame(1)
    st.p.x = 14 * T + T / 2
    st.p.y = 8 * T
    st.p.onGround = true
    st.p.state = 'idle'
    clearEv(st)
    run(st, 3, {})
    ok('standing on the spikes kills', st.status === 'dying' && st.p.deathReason === 'spike')

    // the brain clears the second court, the big flask drunk and carried
    const b = makeGame(1)
    const ticks = pilot(b)
    ok('the brain clears the moon terrace', b.status === 'clear', `status=${b.status} ticks=${ticks}`)
    ok('the brain drinks the big flask and clears with it',
        b.pots[0].taken && b.p.hp === b.p.maxHP && b.p.maxHP === CFG.startHP + 1,
        `hp=${b.p.hp} maxHP=${b.p.maxHP}`)
    ok('the second clear happens inside the hour', ticks < 60 * 60)

    // the whole run: all twelve courts on one clock, through the advances, to
    // won — and deterministic to the hash across two runs
    const runChain = () => {
        const c = makeGame(0)
        const d = makeDemo()
        let t = 0
        let level = 0
        const visited = [0]
        while (c.status !== 'won' && c.status !== 'lost' && t < 60 * 60 * 6) {
            step(c, c.status === 'play' ? demoInput(d, c) : {})
            if (c.levelIndex !== level) { level = c.levelIndex; visited.push(level) }
            t++
        }
        return { c, t, visited }
    }
    const r1 = runChain()
    ok('all twelve courts fall to the brain on one clock',
        r1.c.status === 'won' && r1.visited.length === 12, `status=${r1.c.status} ticks=${r1.t} visited=${r1.visited.join(',')}`)
    ok('the advance fires and the win is announced', hasEv(r1.c, 'next') && hasEv(r1.c, 'win'))
    ok('the full run ends at full health, the big flasks carried through the advances',
        r1.c.p.hp === r1.c.p.maxHP && r1.c.p.maxHP === CFG.startHP + 2 && !hasEv(r1.c, 'restart'))
    const r2 = runChain()
    ok('the full run is deterministic', stateHash(r1.c) === stateHash(r2.c))
}

// ---- 8b. the duel: the guard post (stage 2b) -----------------------------------
{
    // Park the prince on the guard's floor, 30 px from the post — inside the
    // trigger range, outside the body wall. The guard starts patrolling.
    // guards[0] is the gate DUELIST (col 4, #8211) — these pins duel him;
    // the escort (col 9) waits its turn at the standoff, out of this dance.
    const post = () => {
        const g = makeGame(2)
        const gd = g.guards[0]
        g.p.x = gd.x - 30
        g.p.y = gd.y
        g.p.onGround = true
        g.p.state = 'idle'
        g.p.facing = 1
        clearEv(g)
        return { g, gd }
    }

    // the telegraph: sight alerts the guard, and the blade only lands
    // GUARD_HIT0 ticks into the wind-up — never on the spot it sees him
    {
        const { g, gd } = post()
        let alertAt = -1, windAt = -1, hitAt = -1
        for (let i = 0; i < 120 && hitAt < 0; i++) {
            step(g, {})
            for (const e of g.events) {
                if (e.type === 'guardAlert' && alertAt < 0) alertAt = i
                if (e.type === 'guardWind' && windAt < 0) windAt = i
                if (e.type === 'hurt' && hitAt < 0) hitAt = i
            }
            g.events.length = 0
            if (g.status !== 'play') break
        }
        ok('sight alerts the guard', alertAt >= 0 && alertAt <= 2, `alertAt=${alertAt}`)
        ok('the wind-up telegraphs before the blade', windAt >= 0 && hitAt - windAt >= CFG.GUARD_HIT0,
            `windAt=${windAt} hitAt=${hitAt}`)
        ok('the blade costs the prince a heart', g.p.hp === CFG.startHP - 1, `hp=${g.p.hp}`)
        ok('the hit knocks the prince back', g.p.hurtT > 0 && Math.abs(g.p.vx) > 0)
    }

    // the parry: Block held through the hit window leaves the guard reeling —
    // and the prince unhurt. The stun is the opening.
    {
        const { g, gd } = post()
        let parried = false
        for (let i = 0; i < 120 && !parried; i++) {
            step(g, { up: true })
            if (hasEv(g, 'parry')) parried = true
            g.events.length = 0
            if (g.status !== 'play') break
        }
        ok('Block parries the swing', parried)
        ok('the parry leaves the guard reeling', gd.state === 'stunned' && gd.stunT > 0)
        ok('the parry costs the prince nothing', g.p.hp === CFG.startHP, `hp=${g.p.hp}`)
    }

    // the riposte: a scripted duel hand — parry every wind-up, riposte every
    // stun, close the floor between openings — puts the guard down at full
    // health. This is the whole 1989 lesson, played by rules. (The prince
    // starts at the post: the walk there is the brain's own, pinned below.)
    {
        const { g } = post()
        let strikeCD = 0
        let guardDown = false
        for (let i = 0; i < 1500 && !guardDown; i++) {
            const p = g.p
            const gd = g.guards[0]
            const inp = {}
            if (strikeCD > 0) strikeCD--
            const dx = gd.x - p.x
            const adx = Math.abs(dx)
            if (gd.state === 'wind') {
                inp.up = true                                   // parry the telegraph
            } else if (gd.state === 'stunned') {
                if (strikeCD === 0 && adx <= CFG.STRIKE_REACH - 4) {
                    inp.strike = true                           // riposte the stun
                    strikeCD = 30
                } else if (adx > 30) {
                    inp.right = dx > 0                           // the reel runs; close it
                }
            } else if (adx > CFG.GUARD_REACH - 10) {
                inp.right = dx > 0                               // stand just outside trigger
            }
            step(g, inp)
            for (const e of g.events) if (e.type === 'guardDown') guardDown = true
            g.events.length = 0
            if (g.status !== 'play') break
        }
        ok('the duel is winnable with steel alone', guardDown && g.guards[0].dead,
            `guardDead=${g.guards[0].dead} hp=${g.guards[0].hp}`)
        ok('the scripted duel ends at full health', g.p.hp === CFG.startHP, `hp=${g.p.hp}`)
    }

    // a live guard is the corridor wall: the prince cannot walk through it —
    // steel-or-wall, and the wall holds (a cool guard still has a body)
    {
        const { g, gd } = post()
        gd.state = 'cool'          // between swings: no blade, but the body
        gd.coolT = 0               // is still the corridor's wall
        g.p.x = gd.x - 60
        let passed = false
        for (let i = 0; i < 30; i++) {
            step(g, { right: true })
            if (g.p.x > gd.x) passed = true
            g.events.length = 0
            if (g.status !== 'play') break
        }
        ok('the prince cannot walk through a live guard', !passed && g.p.x < gd.x)
        ok('the body wall holds a body-width apart', Math.abs(g.p.x - gd.x) >= CFG.BODY_W / 2 + 8,
            `dx=${(g.p.x - gd.x).toFixed(1)}`)
    }

    // death restarts the court — and the guard post with it: the guard is
    // court state, restored fresh like the prince (the hour keeps running)
    {
        const { g, gd } = post()
        gd.hp = 1
        g.p.y = g.H * T + 10          // below the grid — the void takes him
        g.p.onGround = false
        g.p.state = 'fall'
        clearEv(g)
        let t = 0
        while (g.status === 'play' && t++ < 10) step(g, {})
        ok('the void kills below the grid', g.status === 'dying' && g.p.deathReason === 'void')
        while (g.status !== 'play' && t++ < CFG.DYING_TICKS + 30) step(g, {})
        ok('death restores the guard post', g.guards.every((q) => !q.dead && q.hp === CFG.GUARD_HP),
            `hp=${g.guards.map((q) => q.hp).join(',')} dead=${g.guards.map((q) => q.dead).join(',')}`)
    }

    // the brain alone clears the guard post at full health — the duel is part
    // of the game's own lesson, not an exception to its brain. The post is a
    // relay of three (#8211): the brain answers the gate pair with the
    // gallery's etiquette and the post guard with the inverted sky — all
    // three down, the prince unhit
    {
        const b = makeGame(2)
        const ticks = pilot(b)
        ok('the brain clears the guard post', b.status === 'clear', `status=${b.status} ticks=${ticks}`)
        ok('the brain clears it at full health', b.p.hp === CFG.startHP, `hp=${b.p.hp}`)
        ok('the brain puts all three guards down', b.guards.every((q) => q.dead),
            `dead=${b.guards.map((q) => q.dead).join(',')}`)
        // and the poison flask is left untouched: the brain's hop over it is
        // real, measured against EX's longer jump (stage 3 slice 1). The gate
        // pair's fight is penned west of the ledge (cols 0-9), clear of the
        // poison's grab zone at col 16 — the hop stays exactly as pinned
        ok('the brain never drinks the poison', !b.pots[0].taken && b.p.maxHP === CFG.startHP)
    }

    // the relay (#8211): the gate pair's etiquette is the gallery's law in the
    // post's own court — the closest guard duels, the other escorts at the
    // standoff; the duelist falls and the escort is promoted; the ring is
    // held BOTH ways, so the promotion never winds at point-blank inside the
    // prince's committed swing's lockout
    {
        const g = makeGame(2)
        const [duelist, escort] = g.guards
        // the prince stands at the pair's gate — inside BOTH guards' sight
        // (the escort's sight reaches west to the duelist's own post): the
        // duelist (col 4) is closest and takes the field; the escort (col 9)
        // sees him and escorts. (West of the duelist the prince is out of the
        // escort's sight — the pair's spacing is five columns, 240 px.)
        g.p.x = duelist.x + 30
        g.p.y = duelist.y
        g.p.onGround = true
        g.p.state = 'idle'
        g.p.facing = 1
        clearEv(g)
        run(g, 3)
        ok('the relay: the closest guard duels, the other escorts',
            duelistOf(g) === duelist && duelist.state !== 'patrol' && escort.state === 'escort')
        // the ring is held both ways: park the escort inside the standoff and
        // it walks the gap back out (it never winds while it waits)
        escort.x = g.p.x + 40
        const x0 = escort.x
        let wound = false
        for (let i = 0; i < 20; i++) { step(g, {}); if (escort.state === 'wind') wound = true }
        ok('the relay: the escort inside the standoff walks it back out',
            escort.x > x0 + 12 && !wound, `dx=${(escort.x - x0).toFixed(1)} wound=${wound}`)
        // the duelist falls — the escort is promoted, and promoted at the
        // standoff it must COVER the ring before its first wind: past the
        // swing's 16-tick tail, so the window always opens after the blade
        // is sheathed and a Block can answer it
        duelist.dead = true
        duelist.state = 'dead'
        clearEv(g)
        escort.x = g.p.x + CFG.GUARD_REACH + CFG.GUARD_ESCORT   // at the standoff
        escort.state = 'escort'
        run(g, 3)
        ok('the relay: the escort is promoted when the duelist falls',
            duelistOf(g) === escort && escort.state !== 'escort')
        let windAt = -1
        for (let i = 0; i < 60 && windAt < 0; i++) {
            step(g, {})
            if (hasEv(g, 'guardWind')) windAt = i
        }
        ok('the relay: the promoted escort covers the ring before it winds',
            windAt >= 17, `windAt=${windAt}`)
    }
}

// ---- 8c. the flasks: stage 3 slice 1 of #7243 ---------------------------------------
{
    // the legend: four courts, four flasks — r teaches (Night Court), + rewards
    // (Night's far side and the Moon Terrace, past the spike run), b kills (the
    // Guard Post approach, where the brain's own hop is measured against it).
    // Stage 3 slice 2 doubles the night's and the moon's pots: each court now
    // walks the prince past two flasks on the way to its doorway. Stage 4
    // slice 1 adds the spike walk's red (the teaching item, mid-route) — the
    // new courts carry no large flasks, so the full run's max hearts (the two
    // night/moon rewards) stay exactly as pinned below.
    ok('the night court carries the red and the large red', LEVELS[0].pots.length === 2 &&
        LEVELS[0].pots[0].type === 'r' && LEVELS[0].pots[0].c === 5 && LEVELS[0].pots[0].r === 8 &&
        LEVELS[0].pots[1].type === '+' && LEVELS[0].pots[1].c === 33 && LEVELS[0].pots[1].r === 8)
    ok('the moon terrace carries the large red and the red', LEVELS[1].pots.length === 2 &&
        LEVELS[1].pots[0].type === '+' && LEVELS[1].pots[0].c === 17 && LEVELS[1].pots[0].r === 8 &&
        LEVELS[1].pots[1].type === 'r' && LEVELS[1].pots[1].c === 30 && LEVELS[1].pots[1].r === 8)
    ok('the guard post carries the poison and the upside-down (stage 6 of #8201)',
        LEVELS[2].pots.length === 2 &&
        LEVELS[2].pots[0].type === 'b' && LEVELS[2].pots[0].c === 16 && LEVELS[2].pots[0].r === 8 &&
        LEVELS[2].pots[1].type === 'u' && LEVELS[2].pots[1].c === 27 && LEVELS[2].pots[1].r === 8)
    // every flask stands where the prince walks: solid floor under it, or the
    // parse fails loudly (the same law as P, E and G)
    let flaskThrew = false
    try { parse({ name: 'BAD', rows: ['.P..r..E.', '.........', '##....##.'] }) } catch { flaskThrew = true }
    ok('a flask with no floor under it throws', flaskThrew)
    ok('makeGame carries a max heart in', makeGame(1, { maxHP: 5 }).p.maxHP === 5)

    // white-box pickup, the rebuild's geometry: |dx| < body half-width + 8
    // (=18 px), |stand − pot.r| ≤ 1, and NO onGround check
    {
        const g = makeGame(0)
        const pot = g.pots[0]
        g.p.hp = 1
        g.p.x = (pot.c + 0.5) * T - 40     // 40 px out: outside the 18 px grab
        g.p.y = (pot.r + 1) * T            // on the floor below the flask
        g.p.onGround = true
        g.p.state = 'idle'
        g.p.facing = 1
        clearEv(g)
        run(g, 6)
        ok('a flask 40 px away is not taken', !pot.taken && !hasEv(g, 'flask'))
        let t = 0
        while (!pot.taken && t++ < 40) step(g, { right: true })
        ok('walking into the red flask drinks it', pot.taken && hasEv(g, 'flask', (e) => e.kind === 'r'))
        ok('the red flask gives one heart back', g.p.hp === 2, `hp=${g.p.hp}`)
        ok('the drink pose fires on the sim clock', g.p.drinkT === CFG.DRINK_TICKS, `drinkT=${g.p.drinkT}`)
    }
    // capped: at full health the red is a no-op (but still taken — the rebuild
    // drinks it either way)
    {
        const g = makeGame(0)
        const pot = g.pots[0]
        g.p.x = (pot.c + 0.5) * T - 30
        g.p.y = (pot.r + 1) * T
        g.p.onGround = true
        g.p.state = 'idle'
        let t = 0
        while (!pot.taken && t++ < 40) step(g, { right: true })
        ok('the red flask at full health is a no-op',
            pot.taken && g.p.hp === g.p.maxHP && g.p.hp === CFG.startHP, `hp=${g.p.hp}`)
    }
    // the large red: a heart AND a max-heart — the reward
    {
        const g = makeGame(1)
        const pot = g.pots[0]
        g.p.x = (pot.c + 0.5) * T - 30
        g.p.y = (pot.r + 1) * T
        g.p.onGround = true
        g.p.state = 'idle'
        let t = 0
        while (!pot.taken && t++ < 40) step(g, { right: true })
        ok('the large red flask raises max and health',
            pot.taken && g.p.maxHP === CFG.startHP + 1 && g.p.hp === CFG.startHP + 1,
            `hp=${g.p.hp} maxHP=${g.p.maxHP}`)
    }
    // the poison: a heart lost — and at one heart, death by poison
    {
        const g = makeGame(2)
        const pot = g.pots[0]
        g.p.x = (pot.c + 0.5) * T - 30
        g.p.y = (pot.r + 1) * T
        g.p.onGround = true
        g.p.state = 'idle'
        clearEv(g)
        let t = 0
        while (!pot.taken && t++ < 40) step(g, { right: true })
        ok('the poison flask costs a heart',
            pot.taken && g.p.hp === CFG.startHP - 1 && hasEv(g, 'flask', (e) => e.kind === 'b'),
            `hp=${g.p.hp}`)
    }
    {
        const g = makeGame(2)
        const pot = g.pots[0]
        g.p.hp = 1
        g.p.x = (pot.c + 0.5) * T - 30
        g.p.y = (pot.r + 1) * T
        g.p.onGround = true
        g.p.state = 'idle'
        clearEv(g)
        let t = 0
        while (g.status === 'play' && t++ < 40) step(g, { right: true })
        ok('poison at one heart kills',
            g.status === 'dying' && g.p.deathReason === 'poison' &&
            hasEv(g, 'die', (e) => e.why === 'poison'), `reason=${g.p.deathReason}`)
    }
    // the row rule: two floors up is clean air; the fall into the one-floor
    // window drinks it — in the air, no ground check (this is the clean air
    // the brain's poison hop depends on)
    {
        const g = makeGame(0)
        const pot = g.pots[0]
        g.p.x = (pot.c + 0.5) * T          // dead over the flask
        g.p.y = 6 * T + 10                 // stand 6: |6 − 8| = 2 — clean
        g.p.vx = 0
        g.p.vy = 0
        g.p.onGround = false
        g.p.state = 'fall'
        clearEv(g)
        run(g, 3)
        ok('two floors above the flask is clean air', !pot.taken && !hasEv(g, 'flask'))
        let t = 0
        let takenInAir = false
        while (!pot.taken && t++ < 60) { step(g, {}); if (pot.taken) takenInAir = !g.p.onGround }
        ok('the fall into range drinks it, in the air', pot.taken && takenInAir)
    }
    // maxHP is carried and the flasks come back: a death restart restores the
    // earned max heart, and the court's pots reset — the rebuild's death calls
    // loadLevel, which resets every pot (a second '+' then lifts the cap again)
    {
        const g = makeGame(0)
        g.p.maxHP = 4
        g.p.hp = 2
        g.pots[0].taken = true             // the court's flask, already drunk
        g.p.y = g.H * T + 10               // below the grid — the void takes him
        g.p.onGround = false
        g.p.state = 'fall'
        let t = 0
        while (g.status === 'play' && t++ < 10) step(g, {})
        while (g.status !== 'play' && t++ < CFG.DYING_TICKS + 30) step(g, {})
        ok('a death restart keeps the earned max heart and returns the flasks',
            g.status === 'play' && g.p.maxHP === 4 && g.p.hp === 4 &&
            g.pots.length === LEVELS[0].pots.length && g.pots.every((p) => !p.taken))
    }
    // the advance swaps in the next court's own flasks — the old court's pots
    // must not ride along (the rebuild's loadLevel resets them on every room)
    {
        const g = makeGame(0)
        const d = makeDemo()
        let t = 0
        while (g.levelIndex === 0 && t++ < 60 * 60) step(g, g.status === 'play' ? demoInput(d, g) : {})
        ok('the advance swaps in fresh flasks for the next court',
            g.levelIndex === 1 && g.pots.length === LEVELS[1].pots.length &&
            g.pots.every((p, i) => p.type === LEVELS[1].pots[i].type && !p.taken))
    }
    // the drink clip: one shot, on the sim's own clock, over the gait
    {
        ok('the drink clip exists', CLIPS.drink && CLIPS.drink.dur === CFG.DRINK_TICKS && CLIPS.drink.loop === false)
        const anim = makeAnim()
        anim.prevOnGround = true           // skip the landing accent
        const drinkG = {
            tick: 5, status: 'play',
            p: { x: 264, y: 432, vx: 3, vy: 0, facing: 1, onGround: true, state: 'run', hp: 3, maxHP: 3, hurtT: 0, strikeT: 0, block: false, drinkT: CFG.DRINK_TICKS, deathReason: null, jumpHeld: false },
        }
        stepAnim(anim, drinkG)
        ok('the drink pose outranks the gait', anim.clip === 'drink', `clip=${anim.clip}`)
    }
}

// ---- 8d. the room-flip chains: stage 3 slice 2 of #7243 ------------------------------
{
    // the geometry: courts 0–5 are two rooms of ROOM_W columns, joined at the
    // centre doorway — the lair is three (stage 4 slice 2: a chase needs
    // length); the start in room 0, the exit in the last room
    ok('ROOM_W is twenty columns', ROOM_W === 20)
    ok('every court is rooms wide — six of two, the lair of three',
        LEVELS.every((l, i) => l.W === (i === 6 ? 3 : 2) * ROOM_W && l.nRooms === (i === 6 ? 3 : 2)))
    ok('the start stands in room 0 and the exit in the last room',
        LEVELS.every((l) => l.start.c < ROOM_W && l.exit.c >= ROOM_W))

    // the doorway grammar, enforced at parse: the walk row stays open and the
    // floor row stays solid at every room boundary — and a definition that
    // breaks the chain (or the width law) fails loudly, like every law here
    const bad = (rows) => { try { parse({ name: 'BAD', rows }); return false } catch { return true } }
    ok('a width that is not a multiple of ROOM_W throws',
        bad(['.'.repeat(30), '.P' + '.'.repeat(27) + 'E', '#'.repeat(30)]))
    ok('a doorway blocked on the walk row throws',
        bad(['.'.repeat(40), '.P' + '.'.repeat(18) + '#' + '.'.repeat(18) + 'E', '#'.repeat(40)]))
    ok('a doorway with no floor under it throws',
        bad(['.'.repeat(40), '.P' + '.'.repeat(37) + 'E', '#'.repeat(20) + '.' + '#'.repeat(19)]))
    {
        const l = parse({ name: 'TWO', rows: ['.'.repeat(40), '.P' + '.'.repeat(37) + 'E', '#'.repeat(40)] })
        ok('a clean two-room definition parses to nRooms 2', l.W === 40 && l.nRooms === 2)
    }

    // the crossing, staged: the prince's centre column over the room line is
    // the flip — one event per crossing, in both directions, counted on the
    // accumulating event list
    {
        const g = makeGame(0)
        const gate = ROOM_W * T // 960 — the doorway column's origin
        g.p.x = gate - 12       // col 19.75: room 0, a stride from the line
        g.p.y = (g.H - 1) * T
        g.p.onGround = true
        g.p.state = 'idle'
        clearEv(g)
        const rooms = () => g.events.filter((e) => e.type === 'room')
        // 40/60/60 ticks: measured against RUN_ACCEL 0.16 / RUN_MAX 3.6 and
        // the SKID reversal, the prince ends each run between the doorway and
        // the shaft at cols 23-24 (x 1104) — the crossings, not the footing,
        // are what this pin is about
        run(g, 40, { right: true })
        ok('crossing right flips the room once',
            rooms().length === 1 && rooms()[0].room === 1 && rooms()[0].from === 0 && g.room === 1,
            `n=${rooms().length} x=${g.p.x}`)
        run(g, 60, { left: true })
        ok('crossing back flips it once more',
            rooms().length === 2 && rooms()[1].room === 0 && rooms()[1].from === 1 && g.room === 0,
            `n=${rooms().length} x=${g.p.x}`)
        run(g, 60, { right: true })
        ok('a third crossing counts again', rooms().length === 3 && g.room === 1, `n=${rooms().length} x=${g.p.x}`)
    }

    // the brain's own crossing: the demo route carries the prince through the
    // doorway exactly once, flasks on both sides ride through the flip, and
    // the court is cleared in the last room
    {
        const g = makeGame(0)
        pilot(g)
        const rooms = g.events.filter((e) => e.type === 'room')
        ok('the brain crosses the doorway exactly once',
            rooms.length === 1 && rooms[0].room === 1 && rooms[0].from === 0, `n=${rooms.length}`)
        ok('the flasks ride through the flip', g.pots[0].taken && g.pots[1].taken &&
            g.pots[0].type === 'r' && g.pots[1].type === '+')
        ok('the clear happens in the last room', g.room === 1)
    }

    // death restarts in room 0, and the advance hands the next court over in
    // its own room 0 — the chain never strands the prince mid-court
    {
        const g = makeGame(0)
        g.p.x = 21 * T + T / 2 // col 21.5: room 1, clear of the shaft at 23-24
        g.p.y = (g.H - 1) * T
        g.p.onGround = true
        g.p.state = 'idle'
        let t = 0
        while (g.status === 'play' && t++ < 120) step(g, { right: true })
        ok('the room-1 shaft kills', g.status === 'dying' && g.p.deathReason === 'void')
        while (g.status !== 'play' && t++ < CFG.DYING_TICKS + 60) step(g, {})
        ok('death returns the prince to room 0', g.room === 0 && g.p.x < ROOM_W * T,
            `room=${g.room} x=${g.p.x}`)
    }
    {
        const g = makeGame(0)
        pilot(g)
        let t = 0
        while (g.status !== 'play' && t++ < 300) step(g, {})
        ok('the advance starts the next court in its own room 0',
            g.levelIndex === 1 && g.room === 0 && g.nRooms === 2, `room=${g.room}`)
    }

    // the guard owns his room: the patrol clamp keeps him inside it, the
    // doorway is no man's sight, and the chase backstop holds the room line
    // even when the prince flees through it
    {
        const g = makeGame(2)
        // the relay: three guards, but only the post guard owns room 1 —
        // the gallery pair stays penned to the far court (cols 4 and 9, west
        // of the ledge), so the two posts' etiquettes stay independent
        const posts = g.guards.filter((q) => q.room === 1)
        ok('the post guard owns room 1', g.guards.length === 3 && posts.length === 1)
        const g2 = makeGame(2)
        const post = g2.guards.find((q) => q.room === 1)
        // the prince waits at the doorway of room 0 — past the pair's penned
        // beat (the ledge walls them west of col 10) and out of every sight:
        // no guard in either room may raise the alert
        g2.p.x = 19.5 * T
        g2.p.y = (g2.H - 1) * T
        g2.p.onGround = true
        g2.p.state = 'idle'
        clearEv(g2)
        let minX = Infinity, maxX = -Infinity
        for (let i = 0; i < 900; i++) {
            step(g2, {})
            minX = Math.min(minX, post.x)
            maxX = Math.max(maxX, post.x)
        }
        ok('the patrol never leaves the room',
            minX >= ROOM_W * T && maxX < 2 * ROOM_W * T, `min=${minX} max=${maxX}`)
        ok("the doorway is no man's sight", !hasEv(g2, 'guardAlert'))
    }
    {
        const g = makeGame(2)
        // the prince stands just inside room 1, near the doorway — within the
        // post guard's sight once the patrol walks him close (the guard starts
        // facing the doorway, dir -1)
        const post = g.guards.find((q) => q.room === 1)
        g.p.x = ROOM_W * T + 80 // 1040: col 21.7
        g.p.y = (g.H - 1) * T
        g.p.onGround = true
        g.p.state = 'idle'
        g.p.facing = 1
        clearEv(g)
        let alerted = -1
        for (let i = 0; i < 400 && alerted < 0; i++) { step(g, {}); if (hasEv(g, 'guardAlert')) alerted = i }
        ok('sight works inside the room', alerted >= 0, `alerted=${alerted}`)
        // now he flees through the doorway: the reverse flip fires, and the
        // chase must stop at the room line — the backstop under the clamp
        let t = 0
        while (t++ < 400) { step(g, { left: true }); if (g.room === 0) break }
        ok('the prince can flee through the doorway', g.room === 0 &&
            hasEv(g, 'room', (e) => e.room === 0 && e.from === 1))
        for (let i = 0; i < 300; i++) step(g, {})
        ok('the chase stops at the room line', post.x >= ROOM_W * T, `x=${post.x}`)
    }

    // the knockback asks the room too: a reeling guard at the room's edge,
    // struck from the open side, does not move through the doorway
    {
        const g = makeGame(2)
        const gd = g.guards.find((q) => q.room === 1)   // the post guard — the one that owns this edge
        gd.x = ROOM_W * T + 10 // hard against the doorway-side edge
        gd.state = 'stunned'   // a reeling guard neither walks nor swings
        gd.stunT = 60
        gd.facing = 1          // faces the prince, so the reel backs him
                               // toward the doorway — where the room holds
        g.p.x = gd.x + 26      // within STRIKE_REACH, on the open side
        g.p.y = gd.y
        g.p.onGround = true
        g.p.state = 'idle'
        g.p.facing = -1
        clearEv(g)
        let hit = false
        for (let i = 0; i < 60 && !hit; i++) { step(g, { strike: true }); if (hasEv(g, 'guardHit')) hit = true }
        ok('the swing lands on the reeling guard', hit)
        ok('the knockback stops at the doorway', hit && gd.x === ROOM_W * T + 10, `x=${gd.x}`)
    }
}

// ---- 8e. the magic mirror: stage 3 slice 3 of #7243 --------------------------------
{
    // the parse laws: the pair matches by row-major glyph order (first m ↔
    // first M), both glyphs stand on the floor below (the same law as P, E
    // and G — spikes fail it, the cell must be stone), and the counts must
    // match. Every failure is loud, at module load.
    {
        const glass = LEVELS[3]
        ok('the hall of glass pairs its mirror', glass.mirrors.length === 1 &&
            glass.mirrors[0].c === 15 && glass.mirrors[0].r === 8 &&
            glass.mirrors[0].to.c === 25 && glass.mirrors[0].to.r === 8)
        // the pillar seals room 0: column 18 is stone from the top of the
        // grid to the floor — the corridor is barred to anything that walks
        let pillar = true
        for (let r = 0; r <= 9; r++) pillar = pillar && glass.solid[r * glass.W + 18] === 1
        ok('the pillar seals the corridor', pillar)
    }
    // every mirror law throws before the width law can (these maps are smaller
    // than ROOM_W) — the floor laws first, in glyph order: the glass, then
    // its far side, then the pair count
    let mirrorThrew = false
    try { parse({ name: 'BAD', rows: ['......', '.P.mME', '.##.##'] }) } catch { mirrorThrew = true }
    ok('a mirror with no floor under it throws', mirrorThrew)
    let farThrew = false
    try { parse({ name: 'BAD', rows: ['.......', '.P.mME.', '.#.#.##'] }) } catch { farThrew = true }
    ok('a mirror far side with no floor under it throws', farThrew)
    let pairThrew = false
    try { parse({ name: 'BAD', rows: ['.......', '.PmmME.', '.#####.'] }) } catch { pairThrew = true }
    ok('an unpaired mirror throws', pairThrew)

    // the glass carries him: walk right into it and the far side takes you —
    // the teleport, the landing and the room flip (the far side is another
    // room) all on one tick of the walk
    {
        const g = makeGame(3)
        let t = 0
        while (!g.mirrorUsed && t < 600) { step(g, { right: true }); t++ }
        ok('the walk into the glass is carried', g.mirrorUsed && g.p.x === 1224 && g.p.y === 432,
            `x=${g.p.x} y=${g.p.y} ticks=${t}`)
        ok('the far side is stood on, not flown over', g.p.onGround && g.p.state === 'idle' &&
            g.p.vx === 0 && g.p.vy === 0)
        ok('the glass fires and the room flip rides the same tick',
            hasEv(g, 'mirror') && hasEv(g, 'room', (e) => e.room === 1 && e.from === 0) && g.room === 1)
        ok('the pillar is behind him', g.p.x > 18 * T)
    }

    // spent glass: once used, the mirror is a wall of light — walking through
    // it again does nothing (the rebuild's once-per-entry rule)
    {
        const g = makeGame(3)
        g.mirrorUsed = true
        g.p.x = 744            // dead centre of the glass
        g.p.y = 432
        g.p.onGround = true
        g.p.state = 'idle'
        clearEv(g)
        run(g, 3, {})
        ok('spent glass does not fire twice', !hasEv(g, 'mirror') && g.p.x === 744 && g.room === 0)
    }

    // the row gate: the glass answers on its own floor and the floors beside
    // it — a prince two rows up (clean air) crosses the window untouched
    {
        const g = makeGame(3)
        g.p.x = 744            // inside the reach window
        g.p.y = 6 * T + 10     // two rows above the glass: |stand − r| = 2
        g.p.onGround = false
        g.p.state = 'fall'
        g.p.vy = 0
        clearEv(g)
        run(g, 3, {})
        ok('the glass ignores the row above it', !hasEv(g, 'mirror') && !g.mirrorUsed)
    }

    // the barred corridor: with the glass spent, the pillar is a wall to the
    // exit — walking and jumping at it never crosses it (the seal is the
    // pillar, and the pillar is taller than any jump EX can make)
    {
        const g = makeGame(3)
        g.mirrorUsed = true
        let crossed = false
        for (let i = 0; i < 900; i++) {
            step(g, { right: true, jump: i % 30 === 0 })
            if (g.p.x >= 18 * T) { crossed = true; break }
        }
        ok('the spent mirror leaves the corridor barred', !crossed && g.p.x < 18 * T && g.status === 'play',
            `x=${g.p.x} status=${g.status}`)
    }

    // the brain's own route carries it through the glass: the mirror ride is
    // the crossing — the hall clears with the glass spent, the prince standing
    // on the far side in the second room (stage 4 slice 1: the hall is no
    // longer the run's last court — the win pin lives in the full-chain run)
    {
        const b = makeGame(3)
        const ticks = pilot(b)
        ok('the brain rides the glass to the clear', b.status === 'clear' && b.mirrorUsed && ticks < 60 * 60,
            `status=${b.status} ticks=${ticks}`)
        ok('the ride lands on the far side, at full health', b.room === 1 && b.p.maxHP === CFG.startHP,
            `room=${b.room} maxHP=${b.p.maxHP}`)
    }
}

// ---- 8f. the spike walk: stage 4 slice 1 of #7243 -----------------------------------
{
    ok('the fifth court is the spike walk', LEVELS[4].name === 'THE SPIKE WALK')
    // the gauntlet has no guard — the lesson is footing, not steel
    ok('the spike walk stations no guard', LEVELS[4].guards.length === 0)
    // the two spike runs stand on the walk row: solid like stone, lethal on touch
    ok('the spike runs are laid at columns 11-12 and 29-30',
        LEVELS[4].solid[8 * LEVELS[4].W + 11] === 2 && LEVELS[4].solid[8 * LEVELS[4].W + 12] === 2 &&
        LEVELS[4].solid[8 * LEVELS[4].W + 29] === 2 && LEVELS[4].solid[8 * LEVELS[4].W + 30] === 2)
    // the two holes are bottomless shafts under the void rule — and the ledges
    // between them are real stone to climb
    ok('the floor row is punched at 16-17 and 33-34',
        LEVELS[4].solid[9 * LEVELS[4].W + 16] !== 1 && LEVELS[4].solid[9 * LEVELS[4].W + 17] !== 1 &&
        LEVELS[4].solid[9 * LEVELS[4].W + 33] !== 1 && LEVELS[4].solid[9 * LEVELS[4].W + 34] !== 1)
    // the doorway stands open and floored; the red flask is the court's one pot
    ok('the doorway stands open and floored',
        LEVELS[4].solid[8 * LEVELS[4].W + 20] === 0 && LEVELS[4].solid[9 * LEVELS[4].W + 20] === 1)
    ok('the red flask is the only pot in the court', LEVELS[4].pots.length === 1 &&
        LEVELS[4].pots[0].type === 'r' && LEVELS[4].pots[0].c === 19 && LEVELS[4].pots[0].r === 8)
    // the brain clears the gauntlet on its own route — jumps, not deaths
    {
        const b = makeGame(4)
        const ticks = pilot(b)
        ok('the brain clears the spike walk', b.status === 'clear', `status=${b.status} ticks=${ticks}`)
        ok('the spike walk falls inside the hour', ticks < 60 * 60, `ticks=${ticks}`)
        ok('the brain clears it at full health, never dying',
            b.p.hp === b.p.maxHP && b.p.maxHP === CFG.startHP && !hasEv(b, 'restart'),
            `hp=${b.p.hp} maxHP=${b.p.maxHP}`)
        // the red was drunk on the way through — the teaching item, taken
        ok('the brain drinks the red on the walk', b.pots[0].taken)
    }
}

// ---- 8g. the broken span: stage 4 slice 1 of #7243 ----------------------------------
{
    ok('the sixth court is the broken span', LEVELS[5].name === 'THE BROKEN SPAN')
    ok('the broken span stations no guard', LEVELS[5].guards.length === 0)
    // the mirror pair: the glass at column 23, the far side at column 31 —
    // both standing on the floor below, like P and E
    ok('the mirror pair spans the chasm', LEVELS[5].mirrors.length === 1 &&
        LEVELS[5].mirrors[0].c === 23 && LEVELS[5].mirrors[0].r === 8 &&
        LEVELS[5].mirrors[0].to.c === 31 && LEVELS[5].mirrors[0].to.r === 8)
    // the chasm: seven tiles of open floor row — wider than EX's ~3.9-tile
    // held hop — with both brink columns floored
    ok('the chasm is seven tiles wide, the brink columns floored',
        [24, 25, 26, 27, 28, 29, 30].every((c) => LEVELS[5].solid[9 * LEVELS[5].W + c] !== 1) &&
        LEVELS[5].solid[9 * LEVELS[5].W + 23] === 1 && LEVELS[5].solid[9 * LEVELS[5].W + 31] === 1)
    // white-box: the chasm is unjumpable. The prince stands at full run on the
    // near brink, outside the glass's reach, and jumps the widest jump EX can
    // make — he falls short into the void. The mirror is the only crossing.
    {
        const g = makeGame(5)
        g.p.x = 21 * T + T / 2 + 30   // column 21-22, clear of the glass (reach 24 from x=1128)
        g.p.y = 9 * T                  // feet on the floor row
        g.p.vx = CFG.RUN_MAX
        g.p.vy = 0
        g.p.onGround = true
        g.p.state = 'idle'
        clearEv(g)
        let t = 0
        while (g.status === 'play' && t < 600) { step(g, { right: true, jump: t < 30 }); t++ }
        ok('the chasm cannot be jumped — the prince falls short into the void',
            g.status === 'dying' && g.p.deathReason === 'void' && !hasEv(g, 'mirror'),
            `status=${g.status} reason=${g.p.deathReason} x=${g.p.x.toFixed(1)} ticks=${t}`)
    }
    // the brain knows the glass is the bridge: it walks in, rides the mirror,
    // and clears the span on the far side — inside the hour, at full health
    {
        const b = makeGame(5)
        const ticks = pilot(b)
        ok('the brain rides the mirror across the broken span',
            b.status === 'clear' && b.mirrorUsed && ticks < 60 * 60,
            `status=${b.status} mirror=${b.mirrorUsed} ticks=${ticks}`)
        ok('the span is crossed without dying, at full health',
            b.p.hp === b.p.maxHP && b.p.maxHP === CFG.startHP && !hasEv(b, 'restart'),
            `hp=${b.p.hp} maxHP=${b.p.maxHP}`)
    }
}

// ---- 8h. the shadow's lair: stage 4 slice 2 of #7243 -------------------------------
{
    // the court's parse laws: the lair is flagged, the shadow seeps at its
    // glyph — and the path is flat BY LAW, because the shadow can neither
    // jump nor climb: a spike, a ledge or a shaft on its walk row fails at
    // parse time (a shaft would kill the shadow mid-story and break the
    // lair's ending). "Steel passes through it" needs no pin: strikeHits
    // knows only guards, and no code path damages the shadow but its phantom
    // poison — the law is structural.
    ok("the lair is the seventh court, flagged for the merge",
        LEVEL_COUNT === 12 && LEVELS[6].name === "THE SHADOW'S LAIR" &&
        LEVELS[6].merge === true && LEVELS[6].shadowStart !== null)
    let shaftThrew = false
    try { parse({ name: 'BAD', merge: true, rows: ['.', '.S...................', '##########.#########'] }) } catch { shaftThrew = true }
    ok('a lair with a shaft in its floor row throws', shaftThrew)
    let spikeThrew = false
    try { parse({ name: 'BAD', merge: true, rows: ['.', '.S................^.', '####################'] }) } catch { spikeThrew = true }
    ok('a lair with a spike on its walk row throws', spikeThrew)
    let ledgeThrew = false
    try { parse({ name: 'BAD', merge: true, rows: ['.', '.S...............##.', '####################'] }) } catch { ledgeThrew = true }
    ok('a lair with a ledge on its walk row throws', ledgeThrew)
    let seepThrew = false
    try { parse({ name: 'BAD', merge: true, rows: ['.', '...................S', '###################.'] }) } catch { seepThrew = true }
    ok('a shadow with no floor under it throws', seepThrew)

    // the birth: the shadow seeps in at its glyph, behind the prince, and
    // every other court has no shadow at all
    const g = makeGame(6)
    ok('the shadow seeps in behind the prince',
        g.shadow !== null && g.shadow.x < g.p.x &&
        g.shadow.x === LEVELS[6].shadowStart.c * T + T / 2 &&
        g.shadow.hp === CFG.SHADOW_HP && g.shadow.maxHP === CFG.SHADOW_MAX_HP &&
        !g.merged && g.hist.length === 0)
    ok('the other six courts have no shadow', [0, 1, 2, 3, 4, 5].every((i) => makeGame(i).shadow === null))

    // the champion's own run through the lair: the re-enactment never lets
    // the shadow within merge range before the merge, it never leaves the
    // ground, the phantom flask is drunk, and the merge folds it away at the
    // exit threshold — inside the hour
    const k = makeGame(6)
    const d = makeDemo()
    let t = 0, mergedAt = -1, mergeRoom = -1, minGap = Infinity, neverJump = true, drankAt = -1
    while (k.status === 'play' && t < 6000) {
        step(k, demoInput(d, k))
        if (k.shadow && !k.shadow.dead) {
            if (!k.shadow.onGround) neverJump = false
            const gap = Math.abs(k.shadow.x - k.p.x)
            if (!k.merged && gap < minGap) minGap = gap
        }
        if (k.merged && mergedAt < 0) { mergedAt = t; mergeRoom = k.room }
        if (k.pots[0].shadowTaken && drankAt < 0) drankAt = t
        t++
    }
    ok('the brain clears the lair on the merge',
        k.status === 'clear' && k.merged && k.shadow.dead && k.shadow.dieWhy === 'merge' && hasEv(k, 'merge'),
        `status=${k.status} merged=${k.merged}`)
    ok('the merge happens at the lair\'s threshold, inside the hour',
        mergedAt > 0 && mergedAt < 60 * 60 && mergeRoom === Math.floor(LEVELS[6].exit.c / ROOM_W),
        `mergedAt=${mergedAt} room=${mergeRoom}`)
    ok('the lair is walked, not jumped — the shadow never leaves the ground', neverJump)
    ok('the re-enactment never closes before the merge', minGap >= CFG.MERGE_RANGE,
        `minGap=${Math.round(minGap)}`)
    ok('the shadow drinks the phantom flask', drankAt > 0 && k.pots[0].taken && k.pots[0].shadowTaken)

    // the lair's door answers only the merged prince — the story beat is the
    // mechanic, not decoration
    const gate = makeGame(6)
    gate.p.x = gate.level.exit.c * T + T / 2
    gate.p.y = (gate.level.exit.r + 1) * T
    run(gate, 5)
    const barred = gate.status
    gate.merged = true
    run(gate, 5)
    ok("the lair's door is barred until the merge", barred === 'play' && gate.status === 'clear',
        `barred=${barred} after=${gate.status}`)

    // the touch kills once fully awake — outside the lair (synthetic: the
    // lair's merge flag off, the shadow placed on the prince's floor, past
    // its wake) ... and is inert before it wakes
    const kill = makeGame(6)
    kill.level = { ...kill.level, merge: false }
    kill.tick = CFG.SHADOW_DELAY + 90
    kill.shadow.x = kill.p.x + 20
    step(kill, {})
    ok("the awake shadow's touch kills outside the lair",
        kill.status === 'dying' && kill.p.deathReason === 'shadow' &&
        hasEv(kill, 'die', (e) => e.why === 'shadow'),
        `status=${kill.status} why=${kill.p.deathReason}`)
    const inert = makeGame(6)
    inert.tick = 100
    inert.shadow.x = inert.p.x + 20
    step(inert, {})
    ok('an un-woken shadow is inert even standing inside the prince',
        inert.status === 'play' && !inert.merged && !inert.shadow.dead)

    // a death restarts the court with the shadow seeped in again — the merge
    // is undone, the door barred anew (the rebuild's loadLevel resets it)
    const reborn = makeGame(6)
    reborn.merged = true
    reborn.shadow.dead = true
    reborn.p.state = 'dying'
    reborn.status = 'dying'
    run(reborn, CFG.DYING_TICKS + 2)
    ok('a death re-seeps the shadow and un-merges the lair',
        reborn.status === 'play' && !reborn.merged && !reborn.shadow.dead && reborn.hist.length <= 1,
        `status=${reborn.status} merged=${reborn.merged} hist=${reborn.hist.length}`)

    // the clone carries the shadow and its own replay buffer — a prognosis
    // must not move the live game's timeline
    const cl = cloneGame(g)
    ok('the clone copies the shadow and slices the replay buffer',
        cl.shadow !== null && cl.shadow !== g.shadow && cl.hist !== g.hist && cl.hist.length === 0)
}

// ---- 9. the animation system ---------------------------------------------------------------
{
    // every clip samples finite across its whole span
    let finite = true
    for (const name of Object.keys(CLIPS)) {
        const clip = CLIPS[name]
        for (let t = 0; t <= clip.dur; t += Math.max(1, Math.floor(clip.dur / 12))) {
            const pose = sampleClip(name, t)
            for (const j of JOINTS) {
                if (!Number.isFinite(pose[j])) { finite = false; break }
            }
        }
    }
    ok('every pose table samples finite', finite)

    // the run cycle is continuous — in-betweening, not stepping
    // (hipY is a root offset in px; the rest are joint angles in radians)
    let maxAng = 0
    let maxRoot = 0
    let prev = sampleClip('run', 0)
    for (let t = 1; t <= CLIPS.run.dur * 2; t++) {
        const pose = sampleClip('run', t)
        for (const j of JOINTS) {
            const d = Math.abs(pose[j] - prev[j])
            if (j === 'hipY') maxRoot = Math.max(maxRoot, d)
            else maxAng = Math.max(maxAng, d)
        }
        prev = pose
    }
    ok('the run cycle interpolates smoothly', maxAng < 0.6 && maxRoot < 2.5, `maxAngle=${maxAng.toFixed(3)} maxRoot=${maxRoot.toFixed(3)}`)

    // the sash trails the stride (verlet inertia, deterministic wind)
    const fake = (n, x, vx) => ({
        tick: n, status: 'play',
        p: { x, y: 432, vx, vy: 0, facing: vx >= 0 ? 1 : -1, onGround: true, state: 'run', hp: 3, hurtT: 0, deathReason: null, jumpHeld: false },
    })
    const anim = makeAnim()
    for (let n = 0; n < 50; n++) stepAnim(anim, fake(n, 100 + n * 3, 3))
    const anchor = anim.sash.nodes[0]
    const tail = anim.sash.nodes[anim.sash.nodes.length - 1]
    ok('the sash trails behind the run', tail.x < anchor.x - 2, `tail=${tail.x.toFixed(1)} anchor=${anchor.x.toFixed(1)}`)
    ok('the sash hangs, not floats', tail.y > anchor.y)

    // clip changes cross-fade, never pop
    const anim2 = makeAnim()
    stepAnim(anim2, fake(0, 100, 0))
    const moving = fake(1, 100, 3)
    stepAnim(anim2, moving)
    ok('a clip change blends', anim2.blend < 1 && anim2.prevClip === 'idle')
    for (let n = 2; n < 20; n++) stepAnim(anim2, fake(n, 100 + n * 3, 3))
    ok('the blend completes', anim2.blend === 1)

    // the controller reads the sim: hang → hang clip, dying → a death clip
    const hangG = { tick: 5, status: 'play', p: { x: 754, y: 398, vx: 0, vy: 0, facing: 1, onGround: false, state: 'hang', hp: 3, hurtT: 0, deathReason: null, jumpHeld: false, hangCol: 16, hangRow: 7 } }
    const anim3 = makeAnim()
    for (let n = 0; n < 5; n++) stepAnim(anim3, hangG)
    ok('the hang gets the hang clip', anim3.clip === 'hang')
    const deadG = { ...hangG, status: 'dying', p: { ...hangG.p, state: 'dying', deathReason: 'fall' } }
    for (let n = 0; n < 5; n++) stepAnim(anim3, deadG)
    ok('a bad landing gets the fall death', anim3.clip === 'dieFall')
    const timeG = { ...deadG, p: { ...deadG.p, deathReason: 'time' } }
    for (let n = 0; n < 5; n++) stepAnim(anim3, timeG)
    ok('the sands run out gets the kneel', anim3.clip === 'dieTime')
}

// ---- 10. the determinism law: no Math.random in the spine --------------------------------------
{
    const here = dirname(fileURLToPath(import.meta.url))
    const spine = ['sim.js', 'anim.js', 'levels.js', 'planner.js', 'music.js']
    let clean = true
    for (const f of spine) {
        const src = readFileSync(join(here, '../src/games/PrinceOfPersiaEx', f), 'utf8')
        if (/Math\.random/.test(src)) { clean = false; console.log(`  Math.random found in ${f}`) }
    }
    ok('the spine never touches Math.random', clean)
}

// ---- 11. the music spine: the bed and the hour's tempo (#7573) -------------------
{
    const mk = (levelIndex, status = 'play') => ({ levelIndex, status })
    // #8431: the full score — every court wears its own bed; the night court
    // keeps the dungeon drip (the run's home voice), the middles answer their
    // own place, and the run's last court — the palace's interior, the run's
    // climax — answers the throne bed
    for (let i = 0; i < LEVEL_COUNT - 1; i++) ok(`court ${i} wants its own bed`, trackFor(mk(i)) === COURT_BEDS[i])
    ok('the last court wants the throne bed', trackFor(mk(LEVEL_COUNT - 1)) === 'popThrone')
    // the score's shape: twelve courts, twelve distinct beds — no court
    // doubled, no bed orphaned
    ok('the score seats a distinct bed per court', new Set([...COURT_BEDS, 'popThrone']).size === LEVEL_COUNT)
    // the original drops to silence when you die; the fanfare outranks the bed
    ok('death is silent', trackFor(mk(0, 'dying')) === null)
    ok('the end cards are silent', trackFor(mk(2, 'won')) === null && trackFor(mk(2, 'lost')) === null)
    ok('no game is silent', trackFor(null) === null)
    // the clear countdown runs over the bed, not under silence — the next
    // court's bed seats when the sim advances
    ok('the clear countdown keeps the bed', trackFor(mk(1, 'clear')) === 'popMoon')
    // the brother's #326-5 ladder on the same clock scale: base until five
    // minutes remain, tighter under them, fastest in the last minute
    // (boundaries inclusive)
    const base = 0.24
    ok('the hour opens at the bed\'s own tempo', stepFor(CFG.clock, base) === base)
    ok('a tick past five minutes still opens at tempo', stepFor(PRESSURE_MIN + 1, base) === base)
    ok('under five minutes the bed tightens', stepFor(PRESSURE_MIN, base) === base * PRESSURE_RISER)
    ok('the last minute runs faster still', stepFor(FINAL_MIN, base) === base * FINAL_RISER)
    ok('the last second is the fastest', stepFor(0, base) === base * FINAL_RISER)
    // the map names beds the synth engine must actually hold — a renamed bed
    // would make startMusic no-op into silence (the brother's S4, EX's cut)
    ok('the beds the map names live in the synth engine',
        [...COURT_BEDS, 'popThrone', 'popJaffar', 'popChase'].every((t) => t in MUSIC))
    ok('the throne bed runs tighter than the dungeon drip', MUSIC.popThrone.step < MUSIC.pop.step)
    // #8431: the new beds never leave the mode they were composed in — D Eb
    // F# G A Bb C# (pitch classes 2 3 6 7 9 10 1). The old beds are history
    // (popChase's B-natural shipped before this law); the score's new voices
    // are pinned to the mode from the first note.
    const HIJAZ = new Set([1, 2, 3, 6, 7, 9, 10])
    const newBeds = COURT_BEDS.filter((b) => b !== 'pop')
    ok('the new beds never leave the Hijaz mode', newBeds.length === 10 && newBeds.every((b) =>
        MUSIC[b].lead.concat(MUSIC[b].bass).every((n) => n === 0 || HIJAZ.has(n % 12))))
    // and every voice of a bed shares one length — the engine indexes lead,
    // bass and perc by the lead's step; a short voice would silently rest
    ok("every new bed's voices share one length", newBeds.every((b) =>
        MUSIC[b].lead.length === MUSIC[b].bass.length
        && MUSIC[b].lead.length === MUSIC[b].perc.length && MUSIC[b].lead.length > 0))
    // the vizier keeps the fastest pulse in the palace: no new bed outruns
    // his grind — scurry and press are quickness, not his anxiety
    ok('no new bed outruns the vizier', newBeds.every((b) => MUSIC[b].step > MUSIC.popJaffar.step))
    // #8276: the lair's chase gets a voice of its own — the merge court's bed
    // is the lair's own (#8431) while the shadow seeps, the chase bed once it
    // wakes, and the lair's bed again after the merge folds it away
    const lairAt = (tick, shadow, over = {}) => ({
        levelIndex: LEVELS.findIndex((l) => l.merge), status: 'play', tick,
        level: { merge: true }, guards: [], p: { x: 0 }, room: 0, shadow, ...over,
    })
    ok('the seep-in window keeps the lair on its bed',
        trackFor(lairAt(100, { dead: false, bornAt: 0 })) === 'popLair')
    ok('the delay tick itself is still seeped in',
        trackFor(lairAt(CFG.SHADOW_DELAY, { dead: false, bornAt: 0 })) === 'popLair')
    ok('the shadow wakes on the tick past the delay',
        trackFor(lairAt(CFG.SHADOW_DELAY + 1, { dead: false, bornAt: 0 })) === 'popChase')
    ok('the awakened shadow pulls the lair into the chase',
        trackFor(lairAt(300, { dead: false, bornAt: 0 })) === 'popChase')
    ok('the merge hands the lair back to its bed',
        trackFor(lairAt(300, { dead: true, bornAt: 0, dieWhy: 'merge' })) === 'popLair')
    ok('a lair without its shadow keeps its bed', trackFor(lairAt(300, null)) === 'popLair')
    ok("the vizier's laugh still outranks the chase", trackFor(lairAt(300, { dead: false, bornAt: 0 }, {
        guards: [{ dead: false, boss: true, room: 0, x: 100 }], p: { x: 150 },
    })) === 'popJaffar')
    ok('the end cards stay silent over the chase',
        trackFor(lairAt(300, { dead: false, bornAt: 0 }, { status: 'won' })) === null &&
        trackFor(lairAt(300, { dead: false, bornAt: 0 }, { status: 'lost' })) === null)
    ok('the chase bed runs between the throne and the vizier',
        MUSIC.popChase.step < MUSIC.popThrone.step && MUSIC.popChase.step > MUSIC.popJaffar.step)
    // the canon is the bed's identity: the bass re-enacts the lead an octave
    // down, one step late — the pin proves the design comment
    const chase = MUSIC.popChase
    let canon = chase.lead.length === chase.bass.length && chase.lead.length > 0
    for (let i = 0; canon && i < chase.lead.length; i++) {
        const prev = chase.lead[(i + chase.lead.length - 1) % chase.lead.length]
        canon = chase.bass[i] === (prev === 0 ? 0 : prev - 12)
    }
    ok('the chase bass re-enacts the lead an octave down, one step late', canon)
    // the tempo ladder is wired for real: the shell climbs the step with the hour
    const here = dirname(fileURLToPath(import.meta.url))
    const idxSrc = readFileSync(join(here, '../src/games/PrinceOfPersiaEx/index.jsx'), 'utf8')
    ok('the shell seats the bed and climbs the tempo with the hour',
        /setMusicStep\(stepFor\(/.test(idxSrc) && /startMusic\(wanted\)/.test(idxSrc) && /trackFor\(g\)/.test(idxSrc))
}

// ---- 11b. the bed ducks under the sword clash (#7595) ----------------------------
{
    // the brother's #2667 held duel duck, in EX's words: ONE layback per
    // exchange, not a per-clash pump — engaged at the first clash cue, held
    // past the last, released over the quiet
    ok('the clash lays the bed back ~4 dB — a breath, never silent',
        DUEL_DUCK > 0.5 && DUEL_DUCK < 1)
    ok("the clash vocabulary is EX's own steel — and a fall is not a duel",
        ['parry', 'guardWind', 'guardHit', 'strike'].every((c) => DUEL_CUES.includes(c))
        && !DUEL_CUES.includes('hurt') && !DUEL_CUES.includes('jump') && !DUEL_CUES.includes('room'))
    ok('duelHold engages on a cue, extends on later ones, holds between',
        duelHold(0, 100, 'guardWind') === 100 + DUEL_HELD
        && duelHold(100 + DUEL_HELD, 130, 'parry') === 130 + DUEL_HELD
        && duelHold(130 + DUEL_HELD, 160, null) === 130 + DUEL_HELD)
    ok('duelHold releases after the quiet, and a non-duel cue never re-arms it',
        duelHold(130 + DUEL_HELD, 130 + DUEL_HELD + 1, null) === 0
        && duelHold(0, 500, 'flask') === 0 && duelHold(0, 500, 'hurt') === 0)
    ok('a stale hold never survives a reset — a fresh hour starts unducked',
        duelHold(9000, 5, null) === 0 && duelHold(9000, 5, 'flask') === 0
        && duelHold(0, 5, 'parry') === 5 + DUEL_HELD)
    ok('the hold reads like a fight — between half a second and three seconds',
        DUEL_HELD >= 30 && DUEL_HELD <= 180)
    // the wiring is real: the shell engages the layback through setMusicLevel,
    // feeds the world clock every tick, and the attract never arms it
    const idxSrc = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'games', 'PrinceOfPersiaEx', 'index.jsx'), 'utf8')
    ok('the shell engages the layback through setMusicLevel (and the attract never arms it)',
        /duelHold\(duelUntil/.test(idxSrc) && /setMusicLevel\(duck \? DUEL_DUCK : 1\)/.test(idxSrc)
        && /if \(!attract\) duelUntil = duelHold/.test(idxSrc))
    // and the law holds in a real duel: the scripted riposte hand (8b's) fed
    // through the shell's exact sequence — cues per event, the clock per tick —
    // lays the bed back through the exchange and glides it back over the quiet
    {
        const g = makeGame(2)
        const gd = g.guards[0]
        g.p.x = gd.x - 30
        g.p.y = gd.y
        g.p.onGround = true
        g.p.state = 'idle'
        g.p.facing = 1
        clearEv(g)
        let duelUntil = 0
        let duckedTicks = 0
        let guardDown = false
        let strikeCD = 0
        for (let i = 0; i < 1500 && !guardDown; i++) {
            const p = g.p
            const inp = {}
            if (strikeCD > 0) strikeCD--
            const dx = gd.x - p.x
            const adx = Math.abs(dx)
            if (gd.state === 'wind') inp.up = true                                   // parry the telegraph
            else if (gd.state === 'stunned') {
                if (strikeCD === 0 && adx <= CFG.STRIKE_REACH - 4) { inp.strike = true; strikeCD = 30 }
                else if (adx > 30) inp.right = dx > 0
            } else if (adx > CFG.GUARD_REACH - 10) inp.right = dx > 0
            step(g, inp)
            for (const e of g.events) {
                duelUntil = duelHold(duelUntil, g.tick, e.type)
                if (e.type === 'guardDown') guardDown = true
            }
            duelUntil = duelHold(duelUntil, g.tick, null)
            if (duelUntil > g.tick) duckedTicks++
            g.events.length = 0
            if (g.status !== 'play') break
        }
        ok('a real duel lays the bed back through the exchange',
            guardDown && duckedTicks >= DUEL_HELD, `down=${guardDown} ducked=${duckedTicks}`)
        // the quiet after the kill: the bed glides back within the hold's window
        for (let i = 0; i < DUEL_HELD + 2; i++) { step(g, {}); duelUntil = duelHold(duelUntil, g.tick, null); g.events.length = 0 }
        ok('the bed glides back over the quiet after the last clash', duelUntil === 0)
    }
}

// ---- 9. the mouse, the raise button and the chomper: stage 4 slice 3 of #7243 ----
{
    // the rebuild's numbers, verbatim — the constants ARE the law
    ok('the slice-3 constants are the rebuild\'s, verbatim',
        CFG.MOUSE_SPEED === 1.1 && CFG.GATE_RISE === 0.12 && CFG.GATE_FALL === 0.004 && CFG.GATE_OPEN === 0.7 &&
        CFG.CHOMP_PERIOD === 150 && CFG.CHOMP_WAIT === 96 && CFG.CHOMP_DROP === 30 &&
        CFG.CHOMP_REST === 8 && CFG.CHOMP_WARN_LEAD === 20)

    // the courts' shapes: the mouse court carries its button and mouse and
    // starts shut; the chomper court carries three jaws on the rebuild's
    // phase law, (c % 3) * 22, staggered across two rooms
    ok("the princess's mouse court: button at its glyph, mouse at its glyph, gate shut",
        LEVELS[7].button !== null && LEVELS[7].button.c === 7 && LEVELS[7].button.r === 8 &&
        LEVELS[7].mouseStart !== null && LEVELS[7].mouseStart.c === 4 &&
        LEVELS[7].chomps.length === 0 && makeGame(7).gateOpen === 0 &&
        makeGame(7).mouse.onButton === false)
    ok("the chomper's walk: three jaws, phase (c % 3) * 22, no button and no mouse",
        LEVELS[8].chomps.length === 3 && LEVELS[8].button === null && LEVELS[8].mouseStart === null &&
        LEVELS[8].chomps[0].c === 9 && LEVELS[8].chomps[0].phase === 0 && LEVELS[8].chomps[0].room === 0 &&
        LEVELS[8].chomps[1].c === 13 && LEVELS[8].chomps[1].phase === 22 && LEVELS[8].chomps[1].room === 0 &&
        LEVELS[8].chomps[2].c === 26 && LEVELS[8].chomps[2].phase === 44 && LEVELS[8].chomps[2].room === 1)

    // the parse laws fail loudly: a mouse with no button holds nothing; a
    // button in another room is a court the mouse can never open; the mouse's
    // room walk row is flat BY LAW (the lair's law, per-room — the mouse can
    // neither jump nor climb); a chomper stands on the floor below it
    const flat = '........................................'
    const floor40 = '########################################'
    let threw = 0
    try { parse({ name: 'BAD', rows: [flat, flat, flat, flat, flat, flat, flat, flat, '.P.h................................E.', floor40] }) } catch { threw++ }
    try { parse({ name: 'BAD', rows: [flat, flat, flat, flat, flat, flat, flat, flat, '.P.h....................k...........E.', floor40] }) } catch { threw++ }
    try { parse({ name: 'BAD', rows: [flat, flat, flat, flat, flat, flat, flat, flat, '.P.h.k.........#....................E.', floor40] }) } catch { threw++ }
    try { parse({ name: 'BAD', rows: [flat, flat, flat, flat, flat, flat, flat, flat, '.P.......x...........................E.', '#########..###############################'.slice(0, 40)] }) } catch { threw++ }
    ok('the mouse/button/chomper parse laws throw — no button, foreign room, unflat room, floorless jaw', threw === 4)

    // the mouse runs and holds: it reaches the button on its own, squeaks once
    // (the event), and holds for the rest of the court — the rebuild's law
    {
        const g = makeGame(7)
        clearEv(g)
        run(g, 150)
        ok('the mouse runs ahead and holds the button, squeaking once',
            g.mouse.onButton && g.events.filter((e) => e.type === 'mouse').length === 1)
    }
    // the mouse reverses at its room's edges (the rebuild's stepMouse law)
    {
        const g = makeGame(7)
        g.mouse.x = 19 * T + 10          // one column short of the room's end
        step(g, {})
        const flipped = g.mouse.dir === -1
        g.mouse.x = 0
        g.mouse.dir = -1
        step(g, {})
        ok('the mouse reverses at its room\'s edges — it never crosses a doorway',
            flipped && g.mouse.dir === 1)
    }
    // the gate: climbs GATE_RISE a tick while held, falls GATE_FALL once
    // released — the rebuild's slow retreat, the law that makes the race real
    {
        const g = makeGame(7)
        g.mouse.onButton = true          // white-box the hold
        run(g, 12)                       // 12 × 0.12 caps the gate at 1.0
        const up = g.gateOpen >= CFG.GATE_OPEN
        g.mouse.onButton = false
        run(g, 10)
        ok('the gate climbs while held and falls once released — 0.12 up, 0.004 down',
            up && Math.abs(g.gateOpen - (1 - 10 * CFG.GATE_FALL)) < 0.01, `gate=${g.gateOpen.toFixed(3)}`)
    }
    // the prince holds it too — standing on the button is the same holding
    {
        const g = makeGame(7)
        g.p.x = 7.5 * T
        g.p.y = 9 * T
        g.p.onGround = true
        g.p.state = 'idle'
        run(g, 6)
        ok('the prince standing on the button raises the gate', g.gateOpen >= CFG.GATE_OPEN)
    }
    // the door answers the holding, not the step: barred below GATE_OPEN,
    // open at or above — the lair's barred-door law with a holder instead of
    // a merge. White-boxed at the door, both directions.
    {
        const g = makeGame(7)
        g.p.x = 38.5 * T
        g.p.y = 9 * T
        g.p.onGround = true
        g.p.state = 'idle'
        run(g, 5)
        const barred = g.status === 'play'
        g.mouse.onButton = true
        run(g, 10)
        ok("the mouse court's door is barred until the gate is up, and answers the hold",
            barred && g.status === 'clear' && g.gateOpen >= CFG.GATE_OPEN)
    }
    // a death gives the gate back to its sill and the mouse back to its glyph
    {
        const g = makeGame(7)
        g.mouse.onButton = true
        run(g, 10)
        g.p.y = g.H * T + 10             // the void takes him (white-boxed)
        run(g, CFG.DYING_TICKS + 2)
        ok('a death re-shuts the gate and re-seeps the mouse to its glyph',
            g.status === 'play' && g.gateOpen === 0 && !g.mouse.onButton &&
            Math.abs(g.mouse.x - 4.5 * T) < 0.01)
    }

    // the chomper's cycle: down from CHOMP_WAIT through the snap and the rest,
    // open on the up window and the rise after — chompDown, verbatim
    {
        const g = makeGame(8)
        const ch = { c: 9, r: 8, phase: 0 }
        g.tick = 95; const a = chompDown(g, ch)
        g.tick = 96; const b = chompDown(g, ch)
        g.tick = 133; const c = chompDown(g, ch)
        g.tick = 134; const d = chompDown(g, ch)
        g.tick = 150; const e = chompDown(g, ch)
        const phased = { c: 26, r: 8, phase: 44 }
        g.tick = 52; const f = chompDown(g, phased)
        ok('the jaws are down on [96, 134) of the 150-tick cycle and open elsewhere',
            !a && b && c && !d && !e && f)
    }
    // the kill: the prince's foot cell on the jaw cell while the jaws are down
    // slices; on the up window the same cell is clean air; a jump over it
    // reads a different foot row and is clean even mid-snap
    {
        const g = makeGame(8)
        g.tick = 95                       // step() ticks first: the snap lands on 96
        g.p.x = 9.5 * T
        g.p.y = 9 * T
        g.p.onGround = true
        g.p.state = 'idle'
        step(g, {})
        const sliced = g.status === 'dying' && g.p.deathReason === 'chomper'
        const g2 = makeGame(8)
        g2.p.x = 9.5 * T
        g2.p.y = 9 * T
        g2.p.onGround = true
        g2.p.state = 'idle'
        step(g2, {})
        const clean = g2.status === 'play'
        const g3 = makeGame(8)
        g3.tick = 95
        g3.p.x = 9.5 * T
        g3.p.y = 8 * T - 4               // airborne over the cell — foot row 7
        g3.p.onGround = false
        g3.p.state = 'jump'
        step(g3, {})
        ok('the cell slices on the snap, is clean air on the up window, and a jump reads a different foot row',
            sliced && clean && g3.status === 'play')
    }
    // the schedule is heard: the warn whine leads the snap by CHOMP_WARN_LEAD,
    // in the chomper's own room only (the rebuild's chompWarn gating)
    {
        const g = makeGame(8)
        g.tick = 75                       // step() ticks first: 76 = 96 - 20
        clearEv(g)
        step(g, {})
        const warned = hasEv(g, 'chompWarn', (e) => e.c === 9)
        const foreign = hasEv(g, 'chompWarn', (e) => e.c === 26)   // room 1 — suppressed
        const g2 = makeGame(8)
        g2.tick = 95                      // step() ticks first: 96 = the snap
        clearEv(g2)
        step(g2, {})
        ok('the whine leads the snap by 20 ticks, in the chomper\'s room only',
            warned && !foreign && hasEv(g2, 'chomp', (e) => e.c === 9))
    }
    // the brain clears both courts — the hold-the-button-then-race law and the
    // wait-for-the-jaws-then-cross law, measured, at full health, no restarts
    {
        const g = makeGame(7)
        const t8 = pilot(g)
        ok("the brain clears the mouse court on the hold — the door answered, the mouse still holding",
            g.status === 'clear' && t8 < 60 * 60 && !hasEv(g, 'restart') &&
            g.p.hp === g.p.maxHP && g.mouse.onButton && g.gateOpen >= CFG.GATE_OPEN, `ticks=${t8}`)
        const g2 = makeGame(8)
        const t9 = pilot(g2)
        ok("the brain clears the chomper's walk on the schedule — waiting behind the jaws, crossing on the up window",
            g2.status === 'clear' && t9 < 60 * 60 && !hasEv(g2, 'restart') &&
            g2.p.hp === g2.p.maxHP, `ticks=${t9}`)
    }
}

// ---- 12. the gallery, the trapdoor field and the drop-button: stage 4 slice 4 of #7243 ----
{
    // the slice-4 constants — the law's numbers
    ok('the slice-4 constants: the escort standoff and the plank warn',
        CFG.GUARD_ESCORT === 24 && CFG.TRAP_WARN === 36)

    // the courts' shapes: the gallery is the etiquette's field (two guards,
    // no tricks); the no-escape court carries the plank field, the drop-button
    // and the mouse that never leaves it
    ok("the guards' gallery: two guards and no field",
        LEVELS[9].guards.length === 2 && LEVELS[9].guards[0].c === 10 && LEVELS[9].guards[1].c === 15 &&
        LEVELS[9].traps.length === 0 && LEVELS[9].button === null && LEVELS[9].dropButton === null &&
        LEVELS[9].mouseStart === null)
    ok("the no-escape court: the plank field, the drop-button and the mouse",
        LEVELS[10].traps.length === 6 &&
        LEVELS[10].traps[0].c === 9 && LEVELS[10].traps[0].r === 9 &&
        LEVELS[10].traps[5].c === 18 && LEVELS[10].traps[5].r === 9 &&
        LEVELS[10].dropButton !== null && LEVELS[10].dropButton.c === 7 && LEVELS[10].dropButton.r === 8 &&
        LEVELS[10].dropButton.kind === 'd' &&
        LEVELS[10].mouseStart !== null && LEVELS[10].mouseStart.c === 4 &&
        LEVELS[10].chomps.length === 2 && LEVELS[10].guards.length === 0 &&
        makeGame(10).gateOpen === 0 && makeGame(10).traps.every((t) => !t.open && t.warnT === 0))
    ok('the planks are value 3 — the loose floor, neither stone nor spike',
        LEVELS[10].solid[9 * LEVELS[10].W + 9] === 3 && LEVELS[10].solid[9 * LEVELS[10].W + 10] === 3 &&
        LEVELS[10].solid[9 * LEVELS[10].W + 11] === 1 && LEVELS[10].solid[8 * LEVELS[10].W + 9] === 0)

    // the parse laws fail loudly: a plank off the floor row is nonsense; a
    // plank at the doorway breaks the doorway's floor law (value 3 is not 1);
    // no feature may stand on a plank; a floorless drop-button holds nothing;
    // and the mouse's widened law still bars a button in another room
    const flat10 = '........................................'
    const floor40 = '########################################'
    let threw4 = 0
    try { parse({ name: 'BAD', rows: [flat10, flat10, flat10, flat10, flat10, flat10, flat10, '.........=..............................', '.P................................E.', floor40] }) } catch { threw4++ }
    try { parse({ name: 'BAD', rows: [flat10, flat10, flat10, flat10, flat10, flat10, flat10, flat10, '.P................................E.', '####################=###################'] }) } catch { threw4++ }
    try { parse({ name: 'BAD', rows: [flat10, flat10, flat10, flat10, flat10, flat10, flat10, flat10, '.P.......E..............................', '#########=##############################'] }) } catch { threw4++ }
    try { parse({ name: 'BAD', rows: [flat10, flat10, flat10, flat10, flat10, flat10, flat10, flat10, '.P.....d..............................E.', '#######.################################'] }) } catch { threw4++ }
    try { parse({ name: 'BAD', rows: [flat10, flat10, flat10, flat10, flat10, flat10, flat10, flat10, '.P.h....................d.............E.', floor40] }) } catch { threw4++ }
    ok('the slice-4 parse laws throw — plank off the floor row, plank at the doorway, exit on a plank, floorless drop-button, mouse with a foreign drop-button', threw4 === 5)

    // the etiquette: the closest live guard duels, the others escort and wait
    // their turn — and a blade in the air is committed (the etiquette
    // arbitrates approaches, never the swing already flying)
    {
        const g = makeGame(9)
        const [a, b] = g.guards
        a.x = 10 * T; b.x = 12.5 * T            // A nearer the prince, B farther
        g.p.x = 9 * T; g.p.y = 9 * T            // dx: A=48, B=168 — both inside sight
        g.p.onGround = true; g.p.state = 'idle'
        clearEv(g)
        run(g, 5)
        ok('etiquette: duelistOf picks the closest live guard', duelistOf(g) === a)
        ok('etiquette: the duelist engages, the other escorts',
            a.state !== 'patrol' && b.state === 'escort')
        ok('etiquette: the escort entry is heard', hasEv(g, 'guardEscort'))
        // the escort never winds while it waits
        let bWound = false
        for (let i = 0; i < 60; i++) { step(g, {}); if (b.state === 'wind') bWound = true }
        ok('etiquette: the escort never winds — the standoff is its whole job', !bWound)
        // the duelist falls — the closest escort is promoted
        a.dead = true; a.state = 'dead'
        run(g, 3)
        ok('etiquette: the escort is promoted when the duelist falls',
            duelistOf(g) === b && b.state !== 'escort')
    }
    {
        // a swing in the air is committed
        const g = makeGame(9)
        const [a] = g.guards
        a.state = 'wind'; a.windT = 10; a.x = 12 * T
        g.p.x = 9 * T; g.p.y = 9 * T; g.p.onGround = true; g.p.state = 'idle'
        step(g, {})
        ok('etiquette: a wind in the air is committed — wind never re-arbitrates',
            a.state === 'wind' && a.windT === 9)
    }

    // the trapdoor field: the prince's weight starts the warn — one trapWarn —
    // and standing through it opens the plank into the shaft; stepping off
    // during the wobble resets it, the plank holds
    {
        const g = makeGame(10)
        g.p.x = 9 * T + T / 2; g.p.y = 9 * T    // the first plank (col 9, floor row)
        g.p.onGround = true; g.p.state = 'idle'
        clearEv(g)
        step(g, {})
        ok('the plank warns under a standing foot — one trapWarn, the wobble counts',
            hasEv(g, 'trapWarn', (e) => e.c === 9 && e.r === 9) && g.traps[0].warnT === 1)
        run(g, CFG.TRAP_WARN + 40)
        ok('standing through the warn — the plank opens and the void takes him',
            g.traps[0].open && hasEv(g, 'trapDrop', (e) => e.c === 9) &&
            g.status === 'dying' && g.p.deathReason === 'void')
    }
    {
        const g = makeGame(10)
        g.p.x = 9 * T + T / 2; g.p.y = 9 * T
        g.p.onGround = true; g.p.state = 'idle'
        run(g, 20)
        const warned = g.traps[0].warnT > 0
        g.p.x = 11 * T + T / 2                  // step onto the refuge (stone)
        run(g, CFG.TRAP_WARN + 30)
        ok('step off during the warn — the wobble resets, the plank holds',
            warned && !g.traps[0].open && g.status === 'play')
    }
    {
        const g = makeGame(10)
        g.traps[0].open = true
        ok('an open plank is not solid — the shaft reads; the neighbours hold',
            !isSolid(g, 9, 9) && isSolid(g, 10, 9) && isSolid(g, 11, 9))
    }

    // the slam: the drop-button's gate does NOT retreat — the moment the hold
    // leaves it, it SLAMS shut (gateOpen → 0, one gateSlam). The slice-3 'k'
    // court's slow GATE_FALL retreat is pinned above; this is the 'd' law
    {
        const g = makeGame(10)
        g.mouse.onButton = true; g.mouse.holds = 'd'
        run(g, 12)                              // 12 × 0.12 caps the gate at 1.0
        const up = g.gateOpen >= CFG.GATE_OPEN
        clearEv(g)
        g.mouse.onButton = false
        step(g, {})
        ok('the drop-button gate SLAMS on release — no retreat',
            up && g.gateOpen === 0 && hasEv(g, 'gateSlam'))
    }
    {
        // the prince's own hold is futile — step off and the slam answers
        const g = makeGame(10)
        g.p.x = 7 * T + T / 2; g.p.y = 9 * T    // the drop-button's cell
        g.p.onGround = true; g.p.state = 'idle'
        run(g, 10)
        const raised = g.gateOpen > 0
        clearEv(g)
        g.p.x = 8 * T + T / 2                   // step off
        step(g, {})
        ok("the prince's hold is futile — the slam resets the gate",
            raised && g.gateOpen === 0 && hasEv(g, 'gateSlam'))
    }
    {
        const g = makeGame(10)
        g.p.x = 38 * T + T / 2; g.p.y = 9 * T   // at the door
        g.p.onGround = true; g.p.state = 'idle'
        run(g, 5)
        const barred = g.status === 'play'
        g.mouse.onButton = true; g.mouse.holds = 'd'
        run(g, 10)
        ok("the no-escape court's door is barred until the gate is up, and answers the hold",
            barred && g.status === 'clear' && g.gateOpen >= CFG.GATE_OPEN)
    }
    {
        const g = makeGame(10)
        g.traps[0].open = true
        g.mouse.onButton = true; g.mouse.holds = 'd'
        run(g, 10)
        g.p.y = g.H * T + 10                    // the void takes him (white-boxed)
        run(g, CFG.DYING_TICKS + 2)
        ok('a death re-closes the field and re-seeps the mouse',
            g.status === 'play' && !g.traps[0].open && g.traps[0].warnT === 0 &&
            g.gateOpen === 0 && !g.mouse.onButton)
    }

    // the brain clears both courts — the gallery one cut at a time (the
    // etiquette's payoff), the no-escape court on the walk with the field
    // intact and the mouse's permanent hold
    {
        const g = makeGame(9)
        clearEv(g)
        const t9 = pilot(g)
        ok("the brain clears the guards' gallery — one cut at a time, both guards down",
            g.status === 'clear' && t9 < 60 * 60 && !hasEv(g, 'restart') &&
            g.p.hp === g.p.maxHP && g.guards.every((gd) => gd.dead))
        const g2 = makeGame(10)
        clearEv(g2)
        const t10 = pilot(g2)
        ok('the brain clears the no-escape court on the walk — the field holds, the mouse never leaves',
            g2.status === 'clear' && t10 < 60 * 60 && !hasEv(g2, 'restart') &&
            g2.p.hp === g2.p.maxHP && g2.traps.every((t) => !t.open) &&
            g2.mouse.onButton && g2.mouse.holds === 'd' && g2.gateOpen >= CFG.GATE_OPEN)
    }
}

// ---- 13. the vizier and the throne room: stage 5 slice 1 of #7243 --------
{
    const THRONE = 11
    const t = LEVELS[THRONE]

    // the court itself: twelfth, named, flagged — the boss flag is the
    // glyph's, and only the throne room's carries one
    ok('the twelfth court is the throne room',
        LEVEL_COUNT === 12 && t.name === 'THE THRONE ROOM' && t.boss === true)
    ok('the boss flag is the glyph\'s, and only the throne room\'s',
        LEVELS.every((lv) => lv.boss === lv.guards.some((g) => g.boss)) &&
        t.guards.filter((g) => g.boss).length === 1)
    ok('the throne room is two rooms, the vizier in the door\'s',
        t.W === 2 * ROOM_W && t.nRooms === 2 &&
        Math.floor(t.guards.find((g) => g.boss).c / ROOM_W) === Math.floor(t.exit.c / ROOM_W))
    ok('the red flask stands before the doorway — the court\'s slack',
        t.pots.length === 1 && t.pots[0].type === 'r' && t.pots[0].c < t.exit.c)
    ok('the throne room is dressed — three torches, two banners',
        t.torches.length === 3 && t.banners.length === 2)

    // the parse laws, each broken on purpose — the throne room's shape is
    // law (the lair's flat-floor law, grown into the boss court), and the
    // grammar fails loudly, as ever
    let threw = false
    try { parse({ name: 'TWO', rows: ['.', '.P...J' + '.'.repeat(7) + 'J' + '.'.repeat(4) + 'E.', '####################'] }) } catch { threw = true }
    ok('two viziers in one court do not parse', threw)
    threw = false
    try { parse({ name: 'STRAY', rows: ['.', '.P..J' + '.'.repeat(33) + 'E.', '########################################'] }) } catch { threw = true }
    ok('a vizier outside the door\'s room does not parse', threw)
    threw = false
    try { parse({ name: 'LEDGE', rows: ['.', '.P' + '.'.repeat(23) + '#' + '..J' + '.'.repeat(9) + 'E.', '########################################'] }) } catch { threw = true }
    ok('a ledge on the vizier\'s walk row does not parse', threw)
    threw = false
    try { parse({ name: 'SHAFT', rows: ['.', '.P' + '.'.repeat(26) + 'J' + '.'.repeat(9) + 'E.', '#'.repeat(30) + '.' + '#'.repeat(9)] }) } catch { threw = true }
    ok('a shaft in the throne room floor does not parse', threw)

    // Jaffar's numbers: the shelf rebuild's own, the hit window adapted to
    // this engine's windT guard — the window must open after the swing
    // starts and still close inside it (the rebuild's 13/19 offsets would
    // leave no window at all under `windT > 0`)
    const ja = makeGame(THRONE).guards.find((gd) => gd.boss)
    ok('Jaffar carries the vizier of the rebuild\'s health and pace',
        ja.hp === 6 && CFG.JAFFAR_HP === 6 && ja.walk === CFG.JAFFAR_WALK && CFG.JAFFAR_WALK === 1.7)
    ok('the vizier telegraphs on 13 and swings on tick 8',
        ja.windMax === CFG.JAFFAR_WIND && CFG.JAFFAR_WIND === 13 &&
        ja.hit0 === CFG.JAFFAR_HIT0 && CFG.JAFFAR_HIT0 === 8 &&
        ja.hit1 === CFG.JAFFAR_HIT1 && CFG.JAFFAR_HIT1 === 14)
    ok('Jaffar recovers on 24 — quicker than the post guards\' 44',
        ja.coolMax === CFG.JAFFAR_COOL && CFG.JAFFAR_COOL === 24 && CFG.JAFFAR_COOL < CFG.GUARD_COOL)
    ok('the vizier is typed and bossed', ja.type === 'jaffar' && ja.boss === true)
    // the window's shape: five ticks, as the guards' — windMax - hit0 down
    // to windMax - hit1, clamped by windT > 0
    const windowTicks = (w, h0, h1) => {
        let n = 0
        for (let wT = w; wT > 0; wT--) if (wT <= w - h0 && wT >= w - h1) n++
        return n
    }
    ok('the vizier\'s window is five ticks wide, like the guards\'',
        windowTicks(ja.windMax, ja.hit0, ja.hit1) === 5 &&
        windowTicks(CFG.GUARD_WIND, CFG.GUARD_HIT0, CFG.GUARD_HIT1) === 5)
    ok('the window opens inside the swing — after the first tick, before the last',
        ja.windMax - ja.hit0 > 0 && ja.windMax - ja.hit0 < ja.windMax)

    // the telegraph: sight wakes the vizier, and the blade lands
    // JAFFAR_HIT0 ticks into the wind-up — the lesson at the vizier's pace
    {
        const g = makeGame(THRONE)
        const gd = g.guards.find((q) => q.boss)
        g.p.x = gd.x - 30
        g.p.y = gd.y
        g.p.onGround = true
        g.p.state = 'idle'
        g.p.facing = 1
        clearEv(g)
        let alertAt = -1, windAt = -1, hitAt = -1, bossWind = false
        for (let i = 0; i < 200 && hitAt < 0; i++) {
            step(g, {})
            for (const e of g.events) {
                if (e.type === 'guardAlert' && alertAt < 0) alertAt = i
                if (e.type === 'guardWind') { if (windAt < 0) windAt = i; if (e.boss === true) bossWind = true }
                if (e.type === 'hurt' && hitAt < 0) hitAt = i
            }
            g.events.length = 0
            if (g.status !== 'play') break
        }
        ok('sight wakes the vizier', alertAt >= 0 && alertAt <= 2, `alertAt=${alertAt}`)
        ok('the wind telegraphs before the blade — eight ticks, the vizier\'s own',
            windAt >= 0 && hitAt - windAt >= CFG.JAFFAR_HIT0, `windAt=${windAt} hitAt=${hitAt}`)
        ok('the wind event says boss', bossWind)
        ok('the blade costs the prince a heart', g.p.hp === CFG.startHP - 1, `hp=${g.p.hp}`)
    }

    // the riposte: the same scripted duel hand — parry every wind-up,
    // riposte every stun that can hold the whole swing, close the floor
    // between openings — puts the vizier down at full health. Six hearts at
    // the vizier's pace: the lesson is longer, the grammar identical. The
    // gate is the planner's own: the swing owns the body for STRIKE_DUR ticks
    // and a guard that wakes in reach re-opens its window hit0 ticks after
    // the wake, so an opening must have STRIKE_DUR + 1 - hit0 ticks left —
    // 17 for the vizier's 8-tick window lead. The reel out-runs the
    // accelerating prince, so the first stun is often answered with Block
    // alone and the cut lands on a later opening — the brain's patient
    // grammar, pinned here by hand.
    {
        const g = makeGame(THRONE)
        const gd = g.guards.find((q) => q.boss)
        g.p.x = gd.x - 30
        g.p.y = gd.y
        g.p.onGround = true
        g.p.state = 'idle'
        g.p.facing = 1
        let strikeCD = 0
        let vizierDown = false, bossFall = false
        for (let i = 0; i < 3000 && !vizierDown; i++) {
            const p = g.p
            const inp = {}
            if (strikeCD > 0) strikeCD--
            const dx = gd.x - p.x
            const adx = Math.abs(dx)
            if (gd.state === 'wind') {
                inp.up = true                                   // parry the telegraph
            } else if (gd.state === 'stunned') {
                if (strikeCD === 0 && adx <= CFG.STRIKE_REACH - 4 &&
                    gd.stunT >= CFG.STRIKE_DUR + 1 - gd.hit0) {
                    inp.strike = true                           // riposte the stun
                    strikeCD = 30
                } else if (adx > 30) {
                    inp.right = dx > 0                           // the reel runs; close it
                }
            } else if (adx > CFG.GUARD_REACH - 10) {
                inp.right = dx > 0                               // stand just outside trigger
            }
            step(g, inp)
            for (const e of g.events) if (e.type === 'guardDown') { vizierDown = true; if (e.boss === true) bossFall = true }
            g.events.length = 0
            if (g.status !== 'play') break
        }
        ok('the vizier falls to steel alone — six cuts', vizierDown && gd.dead && gd.hp === 0,
            `dead=${gd.dead} hp=${gd.hp}`)
        ok('the fall is announced as the boss', bossFall)
        ok('the scripted duel ends at full health', g.p.hp === CFG.startHP, `hp=${g.p.hp}`)
    }

    // the boss gate: the throne door answers only the vizier's fall — the
    // lair's barred-door law, grown into the boss
    {
        const g = makeGame(THRONE)
        g.p.x = g.level.exit.c * T + T / 2
        g.p.y = (g.level.exit.r + 1) * T
        g.p.onGround = true
        step(g, {})
        ok('the throne stays shut while the vizier lives', g.status === 'play', `status=${g.status}`)
        g.guards.forEach((gd) => { gd.dead = true; gd.state = 'dead' })
        step(g, {})
        ok('the throne opens when the vizier falls', g.status === 'clear', `status=${g.status}`)
    }

    // the champion's route: the brain walks the whole court and wins the
    // duel unhit — the flask is slack, never a requirement
    {
        const g = makeGame(THRONE)
        const ticks = pilot(g)
        ok('the brain clears the throne room', g.status === 'clear', `status=${g.status} ticks=${ticks}`)
        ok('the brain wins the duel unhit', g.p.hp === CFG.startHP && !hasEv(g, 'restart'), `hp=${g.p.hp}`)
        ok('the vizier falls to the brain', hasEv(g, 'guardDown', (e) => e.boss === true) &&
            g.guards.some((gd) => gd.boss && gd.dead))
    }

    // the slack: one heart, every flask spent — the route still holds. The
    // red at col 5 is the safety net; the lesson is won without it
    {
        const g = makeGame(THRONE)
        g.p.hp = 1
        g.pots.forEach((pot) => { pot.taken = true })
        pilot(g)
        ok('the throne room is winnable at one heart', g.status === 'clear' && g.p.hp === 1,
            `status=${g.status} hp=${g.p.hp}`)
    }

    // the vizier's bed: his theme only in his room, alive, near — the
    // rebuild's law verbatim, ported into trackFor's vizier branch
    {
        const room = Math.floor(t.exit.c / ROOM_W)   // the door's room — the vizier's room too
        const mkV = (over = {}) => ({
            levelIndex: over.levelIndex ?? THRONE,
            status: over.status ?? 'play',
            room: over.room ?? room,
            guards: over.guards ?? [{ boss: true, dead: false, x: 28 * T, room }],
            p: { x: over.px ?? 28 * T },
        })
        ok('the vizier\'s theme plays in his room while he lives', trackFor(mkV()) === 'popJaffar')
        ok('the throne theme answers once he falls',
            trackFor(mkV({ guards: [{ boss: true, dead: true, x: 28 * T, room }] })) === 'popThrone')
        ok('the theme keeps the room\'s distance — eight tiles, the rebuild\'s',
            trackFor(mkV({ px: 28 * T + 7 * T })) === 'popJaffar' &&
            trackFor(mkV({ px: 28 * T + 9 * T })) === 'popThrone')
        ok('a guard is not a vizier — no boss, no theme',
            trackFor(mkV({ guards: [{ boss: false, dead: false, x: 28 * T, room }] })) === 'popThrone')
        ok('the vizier\'s bed lives in the synth engine', 'popJaffar' in MUSIC && MUSIC.popJaffar.step > 0)
    }

    // the hash sees the vizier — the harness can watch the duel
    {
        const g = makeGame(THRONE)
        const h0 = stateHash(g)
        g.guards.find((gd) => gd.boss).hp -= 1
        ok('the hash moves when the vizier takes a hit', stateHash(g) !== h0)
    }
}

// ---- 13b. the fury at three hearts: the vizier's second phase of #8189 -----
{
    const THRONE = 11

    // the trigger itself, choreographed: Jaffar stands at 4 hearts with a
    // blade in the air (windT at the top of the fuse), the prince's cut
    // lands mid-swing. strikeHits resolves before stepGuard in the same tick,
    // so the phase flip cancels the committed blade before it can rule
    // anything — the prince stands unharmed where the swing was heading.
    {
        const g = makeGame(THRONE)
        const gd = g.guards.find((q) => q.boss)
        gd.hp = 4
        gd.state = 'wind'
        gd.facing = -1                       // the prince stands to his left
        gd.windT = CFG.JAFFAR_WIND           // full fuse — the blade is in the air
        g.p.x = gd.x - 30
        g.p.y = gd.y
        g.p.onGround = true
        g.p.state = 'idle'
        g.p.facing = 1
        clearEv(g)
        let phaseAt = -1, phaseCount = 0
        for (let i = 0; i < 40 && phaseAt < 0; i++) {
            step(g, i === 0 ? { strike: true } : {})
            phaseCount += g.events.filter((e) => e.type === 'jaffarPhase2').length
            if (gd.phase2 && phaseAt < 0) phaseAt = i
            g.events.length = 0
            if (g.status !== 'play') break
        }
        ok('the third cut flips the phase — once', phaseAt >= 0 && phaseCount === 1,
            `phaseAt=${phaseAt} count=${phaseCount}`)
        ok('the flip lands at three hearts, exactly', gd.hp === CFG.JAFFAR_PHASE2_HP && CFG.JAFFAR_PHASE2_HP === 3)
        ok('the phase cancels the blade in the air', gd.state === 'rage' && gd.windT === 0,
            `state=${gd.state} windT=${gd.windT}`)
        ok('the beat is full — twenty ticks, one spent on the trigger tick',
            gd.rageT === CFG.RAGE_BEAT - 1 && CFG.RAGE_BEAT === 20, `rageT=${gd.rageT}`)
        ok('the prince is untouched by the cancelled swing', g.p.hp === CFG.startHP, `hp=${g.p.hp}`)
        ok('the numbers swap with the fury — short fuse, short cool, quick pace',
            gd.windMax === CFG.JAFFAR2_WIND && CFG.JAFFAR2_WIND === 9 &&
            gd.hit0 === CFG.JAFFAR2_HIT0 && CFG.JAFFAR2_HIT0 === 4 &&
            gd.hit1 === CFG.JAFFAR2_HIT1 && CFG.JAFFAR2_HIT1 === 9 &&
            gd.coolMax === CFG.JAFFAR2_COOL && CFG.JAFFAR2_COOL === 16 &&
            gd.walk === CFG.JAFFAR2_WALK && CFG.JAFFAR2_WALK === 2.3)
        // the window keeps its shape on the shorter fuse: five ticks, inside
        // the swing (4..9 on a 9-tick fuse — the guard's own tail, adapted)
        const windowTicks = (w, h0, h1) => {
            let n = 0
            for (let wT = w; wT > 0; wT--) if (wT <= w - h0 && wT >= w - h1) n++
            return n
        }
        ok('the fury\'s window is still five ticks — 4/9 on the short fuse',
            windowTicks(gd.windMax, gd.hit0, gd.hit1) === 5 &&
            gd.windMax - gd.hit0 > 0 && gd.windMax - gd.hit0 < gd.windMax)
        ok('the beat is harmless — the vizier stands tall, he does not swing',
            gd.state === 'rage' && gd.hurtT >= 0)
    }

    // the beat ends into the etiquette: one tick of remaining rageT wakes him
    // the way any cool's end does — sight answers 'alert'
    {
        const g = makeGame(THRONE)
        const gd = g.guards.find((q) => q.boss)
        g.p.x = gd.x - 30
        g.p.y = gd.y
        g.p.onGround = true
        g.p.facing = 1
        gd.state = 'rage'
        gd.rageT = 1
        clearEv(g)
        step(g, {})
        ok('the beat ends on etiquette — sight wakes the furious vizier',
            gd.state === 'alert', `state=${gd.state}`)
    }

    // one phase per fight: at two hearts and one, the cut lands and the duel
    // simply continues — no second flip
    {
        const g = makeGame(THRONE)
        const gd = g.guards.find((q) => q.boss)
        gd.hp = CFG.JAFFAR_PHASE2_HP         // as if the fury already fired
        gd.phase2 = true
        gd.state = 'idle'
        gd.windMax = CFG.JAFFAR2_WIND
        let strikeCD = 0, phases = 0
        for (let i = 0; i < 600 && gd.hp > 1; i++) {
            const inp = {}
            if (strikeCD > 0) strikeCD--
            const dx = gd.x - g.p.x
            if (Math.abs(dx) <= CFG.STRIKE_REACH - 4 && strikeCD === 0) { inp.strike = true; strikeCD = 30 }
            else if (Math.abs(dx) > 30) inp.right = dx > 0
            step(g, inp)
            phases += g.events.filter((e) => e.type === 'jaffarPhase2').length
            g.events.length = 0
            if (g.status !== 'play') break
        }
        ok('the fury fires once — two hearts bring no second flip', phases === 0 && gd.hp <= 2,
            `phases=${phases} hp=${gd.hp}`)
    }

    // the post guards never phase: the fury is the vizier's
    {
        const g = makeGame(2)
        const gd = g.guards.find((q) => !q.dead)
        gd.hp = 3
        g.p.x = gd.x - 30
        g.p.y = gd.y
        g.p.onGround = true
        g.p.state = 'idle'
        g.p.facing = gd.x > g.p.x ? 1 : -1
        let strikeCD = 0, phases = 0
        for (let i = 0; i < 60 && gd.hp > 2; i++) {
            const inp = {}
            if (strikeCD > 0) strikeCD--
            const dx = gd.x - g.p.x
            if (Math.abs(dx) <= CFG.STRIKE_REACH - 4 && strikeCD === 0) { inp.strike = true; strikeCD = 30 }
            else if (Math.abs(dx) > 30) inp.right = dx > 0
            step(g, inp)
            phases += g.events.filter((e) => e.type === 'jaffarPhase2').length
            g.events.length = 0
            if (g.status !== 'play') break
        }
        ok('a guard cut to two hearts never phases', gd.hp === 2 && phases === 0 && gd.phase2 === false,
            `hp=${gd.hp} phases=${phases}`)
        ok('the guard keeps the post\'s own numbers after the cut',
            gd.windMax === CFG.GUARD_WIND, `windMax=${gd.windMax}`)
    }

    // the whole duel under the fury: the scripted hand, now counted — exactly
    // one flip, at three hearts, and the duel still ends at full health
    {
        const g = makeGame(THRONE)
        const gd = g.guards.find((q) => q.boss)
        g.p.x = gd.x - 30
        g.p.y = gd.y
        g.p.onGround = true
        g.p.state = 'idle'
        g.p.facing = 1
        let strikeCD = 0
        let vizierDown = false, phases = 0, hpAtPhase = -1
        for (let i = 0; i < 3000 && !vizierDown; i++) {
            const p = g.p
            const inp = {}
            if (strikeCD > 0) strikeCD--
            const dx = gd.x - p.x
            const adx = Math.abs(dx)
            if (gd.state === 'wind') {
                inp.up = true                                   // parry the telegraph
            } else if (gd.state === 'stunned') {
                if (strikeCD === 0 && adx <= CFG.STRIKE_REACH - 4 &&
                    gd.stunT >= CFG.STRIKE_DUR + 1 - gd.hit0) {
                    inp.strike = true                           // riposte the stun
                    strikeCD = 30
                } else if (adx > 30) {
                    inp.right = dx > 0                           // the reel runs; close it
                }
            } else if (adx > CFG.GUARD_REACH - 10) {
                inp.right = dx > 0                               // stand just outside trigger
            }
            step(g, inp)
            for (const e of g.events) {
                if (e.type === 'guardDown') vizierDown = true
                if (e.type === 'jaffarPhase2') { phases++; hpAtPhase = gd.hp }
            }
            g.events.length = 0
            if (g.status !== 'play') break
        }
        ok('the full duel carries exactly one fury — at three hearts',
            vizierDown && phases === 1 && hpAtPhase === CFG.JAFFAR_PHASE2_HP,
            `down=${vizierDown} phases=${phases} hpAtPhase=${hpAtPhase}`)
        ok('the fury costs the duel nothing — it still ends at full health',
            g.p.hp === CFG.startHP && gd.dead && gd.hp === 0, `hp=${g.p.hp} gdHp=${gd.hp}`)
    }

    // the hash sees the fury — the harness can watch the phase from outside
    {
        const g = makeGame(THRONE)
        const gd = g.guards.find((q) => q.boss)
        const h0 = stateHash(g)
        gd.phase2 = true
        gd.rageT = CFG.RAGE_BEAT
        gd.state = 'rage'
        ok('the hash moves when the fury fires', stateHash(g) !== h0)
        const h1 = stateHash(g)
        gd.rageT = CFG.RAGE_BEAT - 1
        ok('the hash moves as the beat drains', stateHash(g) !== h1)
    }
}

// ---- 13c. the upside-down flask: the 1989 set's turn of #8201 ----------------
{
    const GUARD_POST = 2
    const NIGHT = 0

    // the drink: the prince stands on the violet flask's column and the turn
    // is full the tick it lands — the event fires, the flask empties, drinkT
    // rides as ever. The rebuild's law: the sim only keeps the count.
    {
        const g = makeGame(GUARD_POST)
        const pot = g.pots.find((q) => q.type === 'u')
        ok('the guard post stands the upside-down on the walk row',
            !!pot && pot.r === 8 && g.level.solid[(pot.r + 1) * g.level.W + pot.c] === 1)
        g.p.x = (pot.c + 0.5) * T
        g.p.y = (pot.r + 1) * T
        g.p.onGround = true
        clearEv(g)
        step(g, {})
        ok('the drink fills the turn — FLIP_TICKS, the rebuild\'s flipDur',
            g.p.flip === CFG.FLIP_TICKS && CFG.FLIP_TICKS === 600, `flip=${g.p.flip}`)
        ok('the event fires and the flask empties',
            pot.taken && hasEv(g, 'flask', (e) => e.kind === 'u') && g.p.drinkT === CFG.DRINK_TICKS,
            `drinkT=${g.p.drinkT}`)
    }

    // the countdown: the turn drains one tick at a time to zero while the
    // prince lives. The night court stands in for the guard post here — no
    // guard, no duel: the pin watches the count alone.
    {
        const g = makeGame(NIGHT)
        g.p.flip = CFG.FLIP_TICKS
        run(g, 300)
        ok('the turn drains — half spent at 300 ticks', g.p.flip === CFG.FLIP_TICKS - 300, `flip=${g.p.flip}`)
        run(g, 300)
        ok('the turn ends at zero and the prince lives on',
            g.p.flip === 0 && g.status === 'play' && g.p.hp === CFG.startHP, `flip=${g.p.flip}`)
    }

    // the sight-only law: two identical runs — one carrying the turn, one
    // not — the physics never know it. Position, velocity, health and state
    // stay identical for the whole walk; only the hash differs (it watches
    // the count, so the harness can see the turn from outside).
    {
        const mk = (flip) => { const g = makeGame(GUARD_POST); g.p.flip = flip; return g }
        const a = mk(CFG.FLIP_TICKS)
        const b = mk(0)
        let same = true
        for (let i = 0; i < 120; i++) {
            step(a, { right: true })
            step(b, { right: true })
            if (a.p.x !== b.p.x || a.p.y !== b.p.y || a.p.vx !== b.p.vx || a.p.vy !== b.p.vy ||
                a.p.hp !== b.p.hp || a.p.state !== b.p.state) { same = false; break }
        }
        ok('the turn is sight-only — the physics never know it', same)
        ok('the hash watches the turn', stateHash(a) !== stateHash(b))
    }

    // the resets: the rebuild regenerates the body on death and on the
    // court's advance — the turn does not ride either
    {
        const g = makeGame(NIGHT)
        g.p.flip = CFG.FLIP_TICKS
        // the shaft at col 13 takes him — the void law, as pinned in 2a
        g.p.x = 13.5 * T
        g.p.y = 9 * T
        g.p.onGround = false
        g.p.state = 'fall'
        g.p.fallFrom = g.p.y
        let died = false
        for (let i = 0; i < 200 && !died; i++) { step(g, {}); if (g.status === 'dying') died = true }
        ok('the shaft takes him mid-turn', died && g.p.deathReason === 'void', `reason=${g.p.deathReason}`)
        for (let i = 0; i < 200 && g.status !== 'play'; i++) step(g, {})
        ok('death restarts the court — the turn does not ride the restart',
            g.status === 'play' && g.p.flip === 0 && g.levelIndex === NIGHT, `flip=${g.p.flip}`)
    }

    // the court's advance regenerates the body too (the hour and the health
    // ride, the rebuild's law — the turn does not)
    {
        const g = makeGame(GUARD_POST)
        g.p.flip = CFG.FLIP_TICKS
        g.status = 'clear'
        g.statusT = 0
        for (let i = 0; i < 200 && g.levelIndex === GUARD_POST; i++) step(g, {})
        ok('the advance carries the hour and the health — but not the turn',
            g.levelIndex === GUARD_POST + 1 && g.p.flip === 0 && g.status === 'play',
            `level=${g.levelIndex} flip=${g.p.flip}`)
    }

    // the champion's own route drinks it: the grab is the walk-by radius —
    // the brain drinks what it walks over — sees the turn, and still clears
    // the court unhit. The flask is slack, never a requirement.
    {
        const g = makeGame(GUARD_POST)
        const d = makeDemo()
        let sawFlip = false, t = 0
        while (g.status === 'play' && t < 60 * 60) {
            step(g, demoInput(d, g))
            if (g.p.flip > 0) sawFlip = true
            t++
        }
        const pot = g.pots.find((q) => q.type === 'u')
        ok('the brain drinks the upside-down on its route', sawFlip && pot.taken,
            `sawFlip=${sawFlip} taken=${pot.taken} ticks=${t}`)
        ok('the brain clears the turned-over court unhit',
            g.status === 'clear' && g.p.hp === CFG.startHP, `status=${g.status} hp=${g.p.hp}`)
    }
    // ---- #7573: the banner cloth — simulated, not posed ----------------------
    {
        const ax = 100, ay = 50
        const c1 = makeCloth(ax, ay, 2.6)
        const c2 = makeCloth(ax, ay, 2.6)
        for (let t = 0; t < 300; t++) { stepCloth(c1, t); stepCloth(c2, t) }
        ok('the cloth is deterministic — same phase, same hour, same cloth',
            c1.pts.every((p, i) => p.x === c2.pts[i].x && p.y === c2.pts[i].y))
        ok('the rod holds — the top row never leaves it', topPinned(c1, ax, ay))
        const hem = []
        for (let c = 0; c < COLS; c++) hem.push(c1.pts[(ROWS - 1) * COLS + c].x)
        const swing = Math.max(...hem.map((x) => Math.abs(x - ax)))
        const spread = Math.max(...hem) - Math.min(...hem)
        ok('the hem billows — the free end moves more than a breath off the rod line',
            swing > 3, `swing=${swing.toFixed(2)}`)
        ok('the hem flutters unevenly — the columns do not sway as one',
            spread > 1, `spread=${spread.toFixed(2)}`)
        let finite = true, box = 0
        for (const p of c1.pts) {
            if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) finite = false
            if (p.y < ay - 1 || p.y > ay + ROWS * BAND_H + 30 ||
                Math.abs(p.x - ax) > 40) box = 999
        }
        ok('the cloth stays in its box — no drift, no explosion', finite && box < 999)
        let worst = 0, slack = 1
        for (let r = 0; r < ROWS; r++) {
            const w = restWidth(r) / (COLS - 1)
            for (let c = 0; c + 1 < COLS; c++) {
                const a = c1.pts[r * COLS + c], b = c1.pts[r * COLS + c + 1]
                const d = Math.hypot(b.x - a.x, b.y - a.y)
                worst = Math.max(worst, Math.max(0, d - w) / w)
                slack = Math.min(slack, d / w)
            }
        }
        ok('the weave holds — no link stretched past a fifth under 300 ticks of draft',
            worst < 0.2, `worst=${(worst * 100).toFixed(1)}%`)
        ok('the folds stay folds — the weave never collapses to a stack',
            slack > 0.35, `slack=${(slack * 100).toFixed(0)}%`)
    }
}

console.log(`\npopexcheck: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)