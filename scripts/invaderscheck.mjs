// invaderscheck — proves SPACE INVADERS boots, its rules hold, its forts
// work, it can be won, and ?seed=N replays exactly, without a browser
// (#1473 batch 13; bunkers #1495; wave laws — 55, growth table, thinning
// speed law, fast missile — #3517).
// Prove-it-can-fail (run once by hand, watch RED, restore):
//   1. sim.js ROW_SCORE squid 30 → 0          (score law RED)
//   2. index.jsx strip the seed: key from the feedback report (contract RED)
//   3. sim.js drop the lives-- in loseLife    (terminal RED)
//   4. sim.js buildFormation calls newBunkers() (wave REBUILDS the forts → RED)
//   5. sim.js shotVsBunkers return true without clearing a bit (no chew → RED)
//   6. sim.js waveRows always 5               (growth table RED)
//   7. sim.js marchSpeed return flat waveSpeed (flat march: 55 lands too soon → WITNESS RED)
//   8. sim.js march step width 2 → 2.5 (off-grid positions + drift → §13 RED)  #3573
//   9. sim.js marchAcc carry dropped (average speed slides off the law → §13 RED)
//  10. sim.js flush clamp deleted (fast fleet overshoots the margin → §13 RED)

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { seedRng } from '../src/utils/gameContract.js'
import { plant, pull } from './lib/mutateguard.mjs'
import { parseGaps } from './lib/idle.mjs'
import {
    GW, GH, PLAYER_Y, PLAYER_W, ROW_SCORE, RESPAWN_TICKS, UFO_Y,
    BUNKER_W, BUNKER_ROWS, bunkerBricks, ufoBounty, COLS, waveRows, marchSpeed,
    makeWorld, step, loseLife, hash, done, activeCount, waveSpeed, watchRoute,
    INVADER_W, MARCH_STEP, fortBlocks,
} from '../src/games/SpaceInvaders/sim.js'

const here = dirname(fileURLToPath(import.meta.url))
const jsx = readFileSync(join(here, '../src/games/SpaceInvaders/index.jsx'), 'utf8')
const simSrc = readFileSync(join(here, '../src/games/SpaceInvaders/sim.js'), 'utf8')
const stripComments = (s) => s.replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '')

let fails = 0
const ok = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); if (!cond) fails++ }

// ---------- 1. boots ----------
{
    const r = seedRng(11)
    let s = makeWorld(r)
    ok(s.bunkers.length === 4 && bunkerBricks(s) === 312,
        'boots: four intact forts, 312 bricks (original: 4x 22x16 of 2x2 brick, dome crown + bottom arch — #5268)')
    ok(s.invaders.every((i) => i.x >= 4 && i.x + 12 <= GW - 4), 'boots: the 55-wall sits inside the 224px field')
    for (let t = 0; t < 300; t++) s = step(s, {}, r)
    ok(s.tick === 300, `boots: 300 idle ticks (tick=${s.tick})`)
    ok(s.invaders.length === 55 && activeCount(s) === 55, 'boots: arcade base formation 11x5 = 55 alive at start (#3517)')
    ok(bunkerBricks(s) <= 312, 'boots: forts only lose bricks (the fleet\'s fire eats them)')
    ok(!done(s), 'boots: still playing when idle')
}

// ---------- 2. score law: row bands 30/20/20/10/10 (#3517 — the machine's table) ----------
{
    const r = seedRng(3)
    const s = makeWorld(r)
    // snipe one invader per row from directly beneath
    for (let row = 0; row < 5; row++) {
        const inv = s.invaders.find((i) => i.row === row && i.alive)
        s.playerX = inv.x + 6 - PLAYER_W / 2
        s.playerBullet = { x: inv.x + 6, y: inv.y + 4 }
        step(s, {}, r)
    }
    ok(ROW_SCORE.join() === '30,20,20,10,10', `row bands are the literal ${ROW_SCORE.join('/')} (squid 30 / crab 20 / octopus 10 — the original's five bands)`)
    ok(s.score === 90,
        `score one per row = 30+20+20+10+10 = 90 (got ${s.score})`)
    ok(activeCount(s) === 50, `kills credit the fleet count (${activeCount(s)} left of 55)`)
}

// ---------- 3. single-shot rule ----------
{
    const r = seedRng(5)
    const s = makeWorld(r)
    step(s, { fire: true }, r)
    ok(!!s.playerBullet, 'fire launches exactly one shot')
    const shotY = s.playerBullet.y
    step(s, { fire: true }, r)
    ok(s.playerBullet.y === shotY - 8, 'second fire ignored while the shot lives (original one-shot rule)')
}

// ---------- 4. lives, respawn, terminal ----------
{
    const r = seedRng(5)
    const s = makeWorld(r)
    s.playerBullet = null
    s.enemyBullets = [{ x: s.playerX + 6, y: PLAYER_Y - 1 }]
    step(s, {}, r)
    ok(s.lives === 2 && s.phase === 'dying', 'player hit -> life lost, dying phase')
    ok(s.enemyBullets.length === 0, 'death clears the screen of enemy shots')
    for (let t = 0; t < RESPAWN_TICKS; t++) step(s, {}, r)
    ok(s.phase === 'play', 'respawn returns to play after the grace')
    loseLife(s); loseLife(s)
    ok(s.lives === 0 && done(s), 'third death -> game over terminal (done=true)')
}

// ---------- 5. landing ends the game ----------
const INVADER_BOTTOM_PROBE = 20 // sits above the landing check until one edge-drop
{
    const r = seedRng(9)
    const s = makeWorld(r)
    s.invaders.forEach((i) => { i.y = PLAYER_Y - INVADER_BOTTOM_PROBE })
    s.dir = 1
    // march until an edge step drops them onto the player line
    let guard = 0
    while (!done(s) && guard++ < 2000) step(s, {}, r)
    ok(done(s), 'invaders reaching the player line ends the game (no silent re-init)')
}

// ---------- 6. wave clear: the growth table + rebuild faster (#3517) ----------
{
    const r = seedRng(9)
    const s = makeWorld(r)
    s.invaders.forEach((i) => { i.alive = false })
    step(s, {}, r)
    ok(s.wave === 2 && activeCount(s) === 44, `fleet wiped -> wave 2 with 44 invaders, the arcade growth table (got ${activeCount(s)}; waveRows(2)=${waveRows(2)})`)
    ok(s.invaders.every((i) => i.row <= 3), 'wave 2 loses the BOTTOM octopus row (rows 0-3 remain, squid still scores 30)')
    s.invaders.forEach((i) => { i.alive = false }); step(s, {}, r)
    ok(s.wave === 3 && activeCount(s) === 33, `wave 3 returns the top three rows (got ${activeCount(s)})`)
    s.invaders.forEach((i) => { i.alive = false }); step(s, {}, r)
    ok(s.wave === 4 && activeCount(s) === 33, `wave 4 still the three-row wall (got ${activeCount(s)})`)
    s.invaders.forEach((i) => { i.alive = false }); step(s, {}, r)
    ok(s.wave === 5 && activeCount(s) === 33, 'from wave 3 the three-row wall holds while speed keeps climbing (wave 5)')
    ok(waveSpeed(2) > waveSpeed(1), `wave 2 marches faster (${waveSpeed(1)} -> ${waveSpeed(2)})`)
    ok(waveRows(1) * 11 === 55 && waveRows(2) * 11 === 44 && waveRows(3) * 11 === 33,
        'growth table literals: 55 -> 44 -> 33, 11 columns deep every wave')
    // #3517 speed law: the march crawls at full strength and spirals at the end
    const sp = seedRng(12)
    const f = makeWorld(sp)
    const full = marchSpeed(f)
    f.invaders.forEach((i, k) => { if (k > 0) i.alive = false })
    const last = marchSpeed(f)
    ok(Math.abs(full - waveSpeed(1) * 0.3) < 1e-9, `full 55-fleet crawls at 0.3x base (${full.toFixed(3)} px/t) — the cabinet's lumbering opening`)
    const sprint = waveSpeed(1) * 0.3 * Math.sqrt(55) // sqrt-thinning peaks at sqrt(55) on wave 1
    ok(Math.abs(last - sprint) < 1e-9, `the last invader sprints at ${last.toFixed(2)} px/t (sqrt-law peak ${sprint.toFixed(2)}, cap 3x never below) — the death spiral`)
    ok(last / full >= 7, `thin/full speed ratio ${Math.round((last / full) * 10) / 10}x (>= sqrt(55)~7.4): the machine's acceleration is felt, not folklore`)
}

// ---------- 7. mystery UFO ----------
{
    const r = seedRng(4)
    const s = makeWorld(r)
    ok(s.ufoNext >= 900 && s.ufoNext <= 1500, `saucer arrival is seeded in [900,1500] ticks (got ${s.ufoNext})`)
    // #3517 note: the idle world now lands ~tick 2400 — wait it honestly by
    // pulling the first arrival early (same code path, seed-pinned window below)
    s.ufoNext = Math.min(s.ufoNext, 400)
    let guard = 0
    while (!s.ufo && guard++ < 1000) step(s, {}, r)
    ok(!!s.ufo, `UFO arrives during play (tick ${s.tick})`)
    if (s.ufo) {
        const pts = ufoBounty(s.ufo.shots)
        // place the shot so it lands inside the saucer AFTER this tick's advance (5px/frame)
        s.playerBullet = { x: Math.round(s.ufo.x) + 8, y: UFO_Y + 8 }
        step(s, {}, r)
        ok(s.score === pts && !s.ufo, `shooting the UFO banks the table bounty for its shot count (${pts})`)
    }
}

// ---------- 8. determinism: seed pins the world ----------
{
    const drive = (seed) => {
        const r = seedRng(seed)
        let s = makeWorld(r)
        const marks = []
        for (let t = 0; t < 1200; t++) {
            s = step(s, { left: t % 140 < 50, right: t % 140 >= 70 && t % 140 < 110, fire: t % 25 === 0 }, r)
            if (t === 100 || t === 500 || t === 1199) marks.push(hash(s))
        }
        return { marks, firstFire: s.enemyBullets.length }
    }
    const a = drive(42)
    const b = drive(42)
    const c = drive(43)
    ok(a.marks.join() === b.marks.join(), 'same seed + same inputs -> identical state hashes at 100/500/1200')
    ok(a.marks.join() !== c.marks.join(), 'a different seed diverges (the seed actually steers the sim)')
}

// ---------- 9. the forts: one brick per shot, the fleet grinds, waves don't rebuild ----------
{
    // (a) a player shot rising into the fort base eats exactly one brick and is lost
    const r = seedRng(21)
    const s = makeWorld(r)
    const a0 = bunkerBricks(s)
    s.playerBullet = { x: 34, y: 226 } // cell column of fort 0, rising from just below —
    // dead centre of the arch (#5268): the shot passes through the archway
    // mouth and eats the brick above it, one brick, consumed.
    step(s, {}, r)
    ok(!s.playerBullet && bunkerBricks(s) === a0 - 1,
        `player shot eats one brick and is consumed (${a0} -> ${bunkerBricks(s)})`)

    // (b) a falling invader shot eats one brick too — the forts shield the player
    s.playerBullet = null
    const b0 = bunkerBricks(s)
    s.enemyBullets = [{ x: 31, y: 202 }] // dropping onto fort 0's dome
    step(s, {}, r)
    ok(s.enemyBullets.length === 0 && bunkerBricks(s) === b0 - 1,
        `invader shot eats one brick and is consumed (${b0} -> ${bunkerBricks(s)})`)

    // (c) a fort with no bricks left lets the shot through (no absorption)
    s.playerBullet = null
    s.bunkers[0].cells = s.bunkers[0].cells.map(() => 0)
    s.playerBullet = { x: 34, y: 226 }
    step(s, {}, r)
    ok(!!s.playerBullet, 'a chewed-through fort lets the shot pass (hollow path, no brick)')

    // (d) a descended invader grinds the bricks it walks over
    const r2 = seedRng(77)
    const s2 = makeWorld(r2)
    s2.invaders.forEach((i) => { if (i.row !== 3) i.alive = false })
    const low = s2.invaders.find((i) => i.row === 3)
    low.x = 23; low.y = 214
    const c0 = bunkerBricks(s2)
    step(s2, {}, r2)
    ok(c0 - bunkerBricks(s2) >= 10,
        `a descended invader grinds the fort it walks over (${c0} -> ${bunkerBricks(s2)})`)

    // (e) a cleared wave does NOT rebuild the forts (original: only a new game does)
    const r3 = seedRng(8)
    const s3 = makeWorld(r3)
    s3.bunkers.forEach((b) => { b.cells = b.cells.map(() => 0) })
    s3.invaders.forEach((i) => { i.alive = false })
    step(s3, {}, r3)
    ok(s3.wave === 2 && bunkerBricks(s3) === 0,
        'a cleared wave does NOT rebuild the forts (only a new game restores them)')
}

// ---------- 10. winnable: scripted flight clears wave 1 and reaches the terminal ----------
{
    // filled bricks between a pixel column and the player line (0 = open lane)
    const laneCells = (s, px, ty) => {
        let n = 0
        for (const b of s.bunkers) {
            if (px + 1 <= b.x || px >= b.x + BUNKER_W) continue
            const c0 = Math.floor((px - b.x) / 2)
            const r0 = Math.max(0, Math.floor((Math.max(ty, b.y) - b.y) / 2))
            const r1 = Math.min(BUNKER_ROWS - 1, Math.floor((PLAYER_Y - b.y - 0.001) / 2))
            for (let rr = r0; rr <= r1; rr++) for (const c of [c0, c0 + 1]) {
                if (c >= 0 && c < 11 && (b.cells[rr] >> c) & 1) n++
            }
        }
        return n
    }
    const smartRun = (seed) => {
        const r = seedRng(seed)
        let s = makeWorld(r)
        let clearedWave1 = false
        let t = 0
        for (; t < 60000 && !done(s); t++) {
            const act = s.invaders.filter((i) => i.alive)
            const input = {}
            if (act.length) {
                const cx = s.playerX + PLAYER_W / 2
                const danger = s.enemyBullets
                    .filter((b) => b.y > PLAYER_Y - 90 && Math.abs(b.x - cx) < 12)
                    .sort((x, y) => y.y - x.y)[0]
                if (danger) { if (danger.x > cx) input.left = true; else input.right = true }
                else {
                    // play the forts like a 1978 player: lowest invader first, an
                    // open lane is free, a walled one costs its bricks (chew it)
                    const w = (i) => {
                        const px = Math.floor(i.x + 6)
                        const cells = laneCells(s, px, i.y)
                        return -i.y * 100 + Math.abs(i.x + 6 - cx) + cells * 8
                    }
                    const tgt = act.reduce((m, i) => w(i) < w(m) ? i : m, act[0])
                    const sp = marchSpeed(s)
                    const travel = (PLAYER_Y - tgt.y) / 8
                    let lead = s.dir * sp * travel
                    const front = s.dir === 1 ? Math.max(...act.map((i) => i.x + 12)) : Math.min(...act.map((i) => i.x))
                    const toEdge = s.dir === 1 ? (GW - 4) - front : front - 4
                    if (toEdge < sp * travel) lead = -s.dir * sp * (travel - toEdge / sp)
                    const d = tgt.x + 6 + lead - cx
                    if (Math.abs(d) <= 4) input.fire = true
                    else if (d > 0) input.right = true
                    else input.left = true
                }
            }
            s = step(s, input, r)
            if (s.wave >= 2) clearedWave1 = true
        }
        return { clearedWave1, over: done(s), score: s.score, wave: s.wave }
    }
    const runs = [1, 7, 42].map(smartRun)
    ok(runs.every((r) => r.clearedWave1), 'scripted flight chews the forts and clears wave 1 on seeds 1/7/42')
    ok(runs.every((r) => r.over && r.score >= 320),
        `scripted flight ends in the terminal with a wave-1 score (got ${runs.map((r) => r.score).join('/')})`)
}

// ---------- 11. seed-param + report contract (static, index.jsx) ----------
{
    ok(/seedFromQuery\(window\.location\.search\)/.test(jsx), 'index.jsx honors ?seed=N at the human-start site')
    ok(/exposeFeedbackState\([\s\S]*?\bseed:/.test(jsx), 'production feedback report carries the seed')
    ok(/exposeFeedbackState\([\s\S]*?\bdone:/.test(jsx), 'production feedback report carries done')
    ok(/unexposeFeedbackState\(\)/.test(jsx), 'feedback report unmounted in cleanup')
    ok(/id:\s*'invaders'/.test(jsx), 'harness contract exposes id invaders')
    ok(/bunkerBricks:/.test(jsx), 'harness state reports the forts\' brick count')
    ok(/reset:/.test(jsx) && /tick:/.test(jsx) && /state:/.test(jsx) && /canvas:/.test(jsx),
        'harness contract ships reset/tick/state/canvas')
    ok(/unexposeGame\(\)/.test(jsx), 'harness contract unmounted in cleanup')
    ok(/imageSmoothingEnabled\s*=\s*false/.test(jsx), 'pixel title renders with smoothing off')
    ok(/mountDbg\(/.test(jsx), 'DebugKit mounted (DEV-only F1 panel)')
    ok(/VirtualControls visible=/.test(jsx), 'pad visibility wired (hidden at death/pause)')
    ok(!/Math\.random/.test(stripComments(simSrc)), 'sim.js is entropy-free — every roll comes from the injected stream')
    ok(!/Math\.random/.test(stripComments(jsx).replace(/Math\.floor\(Math\.random\(\) \* 1000000\)/g, '')),
        'index.jsx entropy is only the unseeded default seed draw (the audited pattern)')
    ok(/attractFrame/.test(jsx), 'attract screen intact')
}


// ---------- 11. WATCH witness (#1637 batch 18; hardened batch 19): the seat brain flies it ----------
{
    let clean = 0, deaths = 0, slowest = 0, slowestGap = 0, bricksAtClear = 0
    for (let k = 0; k < 20; k++) {
        const rand = seedRng(1000 + k * 77)
        let w = makeWorld(rand)
        let dw = 0
        let cap = 9000
        let dead0 = 0, lastKill = 0
        while (w.wave === 1 && w.phase !== 'over' && cap--) {
            const before = w.lives
            w = step(w, watchRoute(w), rand)
            if (w.lives < before) dw++
            const dead = w.invaders.filter((i) => !i.alive).length
            if (dead > dead0) { dead0 = dead; lastKill = w.tick }
            slowestGap = Math.max(slowestGap, w.tick - lastKill)
        }
        deaths += dw
        if (w.wave >= 2 && dw === 0) { clean++; slowest = Math.max(slowest, w.tick); bricksAtClear += bunkerBricks(w) }
    }
    ok(clean >= 20, `WATCH route clears wave 1 untouched on ${clean}/20 seeds (>=20 — #3517: 55 targets, the thinning speed law gives the route its runway; deleting the #3540 HOLD fallback lands seed 1308, deleting the time-aware crossing lands seed 1770)`)
    ok(deaths === 0, `the route never banks a life across 20 seeded flights (${deaths})`)
    ok(slowest <= 1560, `slowest clean clear tick ${slowest} <= 1560 (#3573: whole-step release delays each target's arrival by <1 step — the law's average speed is exact, only phase quantizes; #3540: time-aware crossing + hold cut 1506 -> 1443, stepped march lands ~+90; deleting the crossing runs 1732, the HOLD fallback 1651, the b20 fold 2007)`)
    ok(slowestGap <= 190, `no seed stalls longer than 190 ticks between kills (slowest ${slowestGap}; #5268 arch recount: the bottom-centre arch shifts which brick eats the route's shots, worst 181 on seed 1924, was <=155 under the crown-slot fort; #3573 step phase adds <1 step of arrival lag; #3540 cut 197 -> 128; b18's fort stall ran 511)`)
    ok(bricksAtClear >= 5400, `the route wastes few bricks on shots that cannot reach (forts still stand ${bricksAtClear}/6240 at clear — #9021 annihilation recount: a shot-cancel delays the route's kill (the shot dies with the bomb), so the fleet marches that much longer and stomps that much more brick; honest chewing is ~800/6240 across 20 seeds, was ~740 with no cancels; measured 5440 standing, pin 5400 — #5268 arch recount: honest chewing is ~670/6240, was ~1060/6560 under the crown-slot fort)`)
    ok(/watchRoute\(world\)/.test(jsx) && !/attractInput/.test(jsx),
        'index.jsx runs watchRoute from sim.js — attract and seat share one brain')
    ok((jsx.match(/watchRoute\(world\)/g) || []).length >= 2, 'attract AND the Y seat call the same brain')
    ok(/bestBlocked \|\| !fortBlocks\(s, pc\)/.test(simSrc),
        '#1637 b19: the fire gate only crosses a fort when the target itself hides behind one')
    ok(/if \(!s\.playerBullet && freeAt\(pc\)\) \{[\s\S]*?Math\.abs\(leadOf\(i\) - pc\) <= 2\.5[\s\S]*?input\.fire = true; return input/.test(simSrc),
        '#1637 b20: the route takes an aligned shot NOW instead of marching to the lowest target\s column')
    ok(/let edgeDist = Infinity[\s\S]*?Math\.min\(flight, tEdge\)/.test(simSrc),
        '#1637 b20: the meeting point folds the edge bounce into the shot\s flight prediction')
    ok(/return \(PLAYER_Y \+ PLAYER_H - b\.y\) \/ 2\.5 > \(Math\.abs\(lx - pc\) \+ 8\) \/ 3 \+ 2/.test(simSrc),
        '#3540: pathOpen times the crossing against the bullet\s kill clock (hull-deep), not the static column')
    ok(/if \(goal === null\) \{[\s\S]*?if \(freeAt\(pc\)\) goal = pc/.test(simSrc),
        '#3540: an unreachable aim makes the route HOLD a free column, not flee to the far wall')
    ok(/isWatchKey\(e\)/.test(jsx) && /isTakeoverKey\(e\)/.test(jsx), 'seat + takeover wired in index.jsx')
    ok(/label: 'SPACE INVADERS'[\s\S]{0,400}WATCH_HELP/.test(readFileSync('src/config/games.js', 'utf8')),
        'registry advertises WATCH for Space Invaders')
}

// ---------- 12. #1906 polish: shot-count UFO table, march flutter, popups, warble, watch tell, attract loss ----------
{
    ok(ufoBounty(0) === 50 && ufoBounty(4) === 50 && ufoBounty(5) === 100 && ufoBounty(9) === 100 &&
        ufoBounty(10) === 150 && ufoBounty(14) === 150 && ufoBounty(15) === 300 && ufoBounty(99) === 300,
        'UFO bounty is the shot-count table (>=15 ->300, >=10 ->150, >=5 ->100, else 50) — not a dice roll')
    // shots fired while the saucer is on screen feed its counter, and the hit
    // pays the table for that count (quiet rand: no enemy fire, no timing dice;
    // the one-shot rule paces spawns at the bullet's ~28-tick flight, not the
    // 10-tick cooldown — mirror the spawn events, and floor the count honestly.
    // #3517: the cannon is parked right so its 8px/t shots miss the crossing
    // saucer's band — the count is what's under test, not an early splat.)
    const rr = () => 0.99
    const s = makeWorld(rr)
    s.playerX = GW - PLAYER_W - 4
    s.ufo = { x: -16, shots: 0 } // full ~256-tick crossing window
    let spawned = 0
    for (let t = 0; t < 200; t++) {
        const ufoUp = !!s.ufo
        const had = !!s.playerBullet
        step(s, { fire: true }, rr)
        if (ufoUp && !had && s.playerBullet) spawned++
    }
    ok(s.ufo && s.ufo.shots === spawned && spawned >= 4,
        `every shot fired under the saucer counts (spawned ${spawned} in 200 ticks, table counted ${s.ufo ? s.ufo.shots : 'saucer gone'})`)
    if (s.ufo) {
        const counted = s.ufo.shots
        const before = s.score
        s.playerBullet = { x: Math.round(s.ufo.x) + 9, y: UFO_Y + 8 } // column inside the saucer, lands next advance
        step(s, {}, rr)
        ok(!s.ufo && s.score - before === ufoBounty(counted) && s.score - before >= 100,
            `a saucer hit pays the table for its counted shots (${counted} shots -> ${s.score - before})`)
    }
    ok(!/points/.test(simSrc), 'the dice-bounty field is gone from the sim — zero entropy at the saucer')

    // presentation-layer juice (index.jsx, decor stays out of the pure sim)
    ok(/Math\.max\(3, Math\.round\(2 \+ n \* 0\.95\)/.test(jsx),
        '#1906 march rate tracks the REMAINING fleet — the last pair flutters at 3-tick steps')
    ok(/if \(world\.ufo\) \{[\s\S]*?warbleAt[\s\S]*?\} else \{[\s\S]*?MARCH_TONES/.test(jsx),
        '#1906 a saucer overhead warbles INSTEAD of the march (arcade law)')
    ok(/popup\(world\.invaders\[k\]\.x \+ 6, world\.invaders\[k\]\.y, ROW_SCORE\[world\.invaders\[k\]\.row\]\)/.test(jsx),
        '#1906 kill popups flash the invader row value at the death spot (original 10/20/30)')
    ok(/const ufoPts = world\.score - prevScore - invaderPts/.test(jsx),
        '#1906 the saucer payout pops at the score delta (whatever the table paid)')
    ok(/watchTell/.test(jsx),
        '#1906 WATCH re-aim tell: a target tick blinks over the cannon between kills')
    ok(/attractOver > 150/.test(jsx),
        '#1906 attract holds its GAME OVER beat ~2.5 s (ART.md attract law: show losing too)')
    ok(/if \(!isAttractMode\) \{[\s\S]{0,240}SCORE \$\{String\(world\.score\)\.padStart\(4, '0'\)\}/.test(jsx),
        '#4186 attract suppresses the red SCORE/HI header — no ghost digits under the title (ART.md rule 6)')
}

// ---------- 13. #3573 machine-step granularity: the wall ticks, never slides ----------
{
    // quiet stream (no enemy fire, no saucer inside the window): pure march law
    const rr = () => 0.99
    const s = makeWorld(rr)
    let even = true           // every x on the machine's 2px grid
    let pastMargin = false    // never a pixel past the flush walls
    let firstStepTick = 0     // cadence at full strength (the crawl)
    let maxGap = 0            // ticks between steps at wave 1
    const flipFlush = []      // did every drop/reverse land square on a margin?
    let cont = 0
    let prevDir = s.dir
    let prevEv = 0
    let prevStepT = 0
    for (let t = 1; t <= 600 && s.phase === 'play'; t++) {
        cont += marchSpeed(s)
        step(s, {}, rr)
        if (!firstStepTick && s.marchEvents > 0) firstStepTick = t
        if (s.marchEvents > prevEv) {
            if (prevEv > 0) maxGap = Math.max(maxGap, t - prevStepT)
            prevStepT = t
            prevEv = s.marchEvents
        }
        if (s.dir !== prevDir) {
            prevDir = s.dir
            const xs = s.invaders.filter((i) => i.alive).map((i) => i.x)
            flipFlush.push(Math.min(...xs) === 4 || Math.max(...xs) + INVADER_W === GW - 4)
        }
        for (const i of s.invaders) {
            if (i.x % 2 !== 0) even = false
            if (i.x < 4 || i.x + INVADER_W > GW - 4) pastMargin = true
        }
    }
    ok(even, 'every invader x is an integer multiple of 2 — the cabinet\'s grid, not a smooth slide (#3573)')
    ok(!pastMargin, 'the wall never crosses a pixel past its flush margin (#3573)')
    ok(flipFlush.length >= 3 && flipFlush.every(Boolean),
        `the column lands flush on the wall before every drop-and-reverse (${flipFlush.length} flips, all square — the cabinet's jerk, #3573)`)
    ok(firstStepTick >= 6 && firstStepTick <= 8,
        `first machine step lands on tick ${firstStepTick} at 55 strong (2px / 0.3125px-per-tick = 6.4 — the law owns the cadence, #3573)`)
    ok(maxGap <= 8, `no stretch of silence: at wave 1 a step fires within ${maxGap} ticks, <= ceil(2/0.3)+1 (crawl never stalls, #3573)`)
    ok(Math.abs(cont - s.marchEvents * MARCH_STEP) <= MARCH_STEP * 4,
        `whole-step release keeps the average exact: ${s.marchEvents * MARCH_STEP}px stepped vs ${cont.toFixed(1)}px the continuous law over ${s.tick} ticks (drift ${(cont - s.marchEvents * MARCH_STEP).toFixed(2)}px <= one step x flips, #3573)`)

    // the sprint side: one invader left releases >1 step per tick at late waves
    const s2 = makeWorld(rr)
    s2.wave = 9
    s2.invaders.forEach((i, k) => { i.alive = k === 0 })
    for (let t = 0; t < 20; t++) step(s2, {}, rr)
    ok(s2.marchEvents >= 20,
        `thin fleet at wave 9 fires ${s2.marchEvents} steps in 20 ticks (${(s2.marchEvents / 20).toFixed(2)}/tick >= 1 — the death spiral sprints past one-step-per-frame, #3573)`)

    // flush clamp AT speed: a fast thin fleet must stop square, not overshoot
    const s3 = makeWorld(rr)
    s3.wave = 9
    s3.invaders.forEach((i, k) => { i.alive = k === 0 || k === 5 })
    s3.invaders[0].x = 200; s3.invaders[5].x = 6
    let fastPast = false
    let fastFlush = []
    let pd = s3.dir
    for (let t = 0; t < 200 && s3.phase === 'play'; t++) {
        step(s3, {}, rr)
        const xs = s3.invaders.filter((i) => i.alive).map((i) => i.x)
        if (xs.some((x) => x < 4 || x + INVADER_W > GW - 4)) fastPast = true
        if (s3.dir !== pd) { pd = s3.dir; fastFlush.push(Math.min(...xs) === 4 || Math.max(...xs) + INVADER_W === GW - 4) }
    }
    ok(!fastPast && fastFlush.length >= 5 && fastFlush.every(Boolean),
        `at ${marchSpeed(s3).toFixed(1)}px/tick the whole-step batch still lands flush (${fastFlush.length} fast flips, none past margin — the flush clamp earns its keep at speed, #3573)`)

    // presentation: the descending four shares the march clock
    ok(/world\.marchEvents > prevMarchEvents/.test(jsx) && /prevMarchEvents = world\.marchEvents/.test(jsx),
        '#3573: the march notes fire on sim step events (one shared clock), refreshed every tick — no parallel metronome')
}

// ---------- 14. #3582 polish: death boom sprite + honest README ----------
{
    // the cabinet flashed a scrambled glyph where an invader fell (ART.md die
    // law: a death animation). Two original frames, blinked at the kill spot.
    ok(/boomA: \[/.test(jsx) && /boomB: \[/.test(jsx),
        '#3582: the boom glyph ships two frames (ART.md 2-4 frame die law)')
    ok(/SPR\.boomA : SPR\.boomB/.test(jsx),
        '#3582: the boom blinks its frames at the kill spot (life/2, cabinet cadence)')
    ok(/boom\(world\.invaders\[k\]\.x \+ \(INVADER_W - 11\) \/ 2, world\.invaders\[k\]\.y, ROW_COL\[world\.invaders\[k\]\.row\]\)/.test(jsx),
        '#3582: every invader death blooms a boom in its own row colour')
    ok(/for \(const b of booms\) b\.life--/.test(jsx),
        '#3582: booms expire on the tick loop (decor joins the parts/updateParts cadence)')

    // README honesty (#3582 items 1+2): parseGaps must come back empty — every
    // remaining shortfall is a shipped (CLOSED), hardware-decided (DISCLAIMER)
    // or original-material-blocked (BLOCKED) line, never a phantom kick (#961).
    const gaps = parseGaps(readFileSync(join(here, '../src/games/SpaceInvaders/README.md'), 'utf8'))
    ok(gaps.length === 0,
        `#3582: Honest gaps parses to zero phantom lines (${gaps.length}: ${gaps.map((g) => g.slice(0, 42)).join(' | ')})`)
}

// ---------- 15. #5262 art: enemy bombs are animated squiggles, not ticks ----------
{
    // The cabinet's bombs were chunky wiggling squiggles, never the player's
    // clean line. Art law (ART.md 1-2): the fall reads as a bomb at a glance,
    // drawn around the untouched 1x4 sim box (the #4450 render-only law).
    const squigBlock = (jsx.match(/squig: \[([\s\S]*?)\n    \]/) || [])[1] || ''
    ok(/'010', '100', '010', '001', '010'/.test(squigBlock) && /'010', '001', '010', '100', '010'/.test(squigBlock),
        '#5262: the bomb sprite ships two distinct squiggle frames (ART.md 2-4 frame law)')
    ok(/SPR\.squig\[bombFrame\]/.test(jsx),
        '#5262: enemy bombs draw the squiggle sprite, wiggling on the tick clock')
    ok(!/for \(const b of world\.enemyBullets\) ctx\.fillRect/.test(jsx),
        '#5262: the plain 1x4 bomb tick is gone (a bomb must never read as a player shot)')
}

// ---------- 16. #9021 mutual annihilation: a shot that meets a bomb dies with it ----------
{
    // The cabinet's defensive skill: shoot the bomb out of the air. Witness
    // shape: march a seeded world to a bomb hanging in open sky BELOW the
    // formation in a fort-free column, stand under it, fire; the shot and the
    // bomb must die on the SAME tick and the player must never eat that bomb.
    // Deleting the cancel block (the mutant) flies the shot on past the bomb
    // and lets the bomb land — RED.
    let cancelled = 0, trials = 0, eaten = 0
    for (let seed = 5; seed <= 60 && cancelled < 6; seed++) {
        const rand = seedRng(seed * 101 + 3)
        let s = makeWorld(rand)
        let bomb = null
        let guard = 0
        while (guard++ < 2500 && s.phase === 'play') {
            step(s, {}, rand)
            bomb = s.enemyBullets.find((b) => b.y > 100 && b.y < 160 && !fortBlocks(s, b.x))
            if (bomb) break
        }
        if (!bomb || s.phase !== 'play') continue
        trials++
        s.playerX = Math.max(4, Math.min(GW - PLAYER_W - 4, bomb.x - PLAYER_W / 2))
        const lives0 = s.lives
        let died = false
        for (let t = 0; t < 60 && s.phase === 'play' && !died; t++) {
            const hadShot = !!s.playerBullet
            step(s, { left: false, right: false, fire: t === 0 }, rand)
            const shotGone = hadShot && !s.playerBullet
            const bombGone = bomb.y >= GH // the consumed marker; the filter drops it next tick
            if (shotGone) {
                died = true
                if (bombGone) cancelled++
            }
        }
        if (s.lives < lives0) eaten++
    }
    ok(trials >= 6, `the witness found open-sky bombs in fort-free columns to shoot at (${trials} trials)`)
    ok(cancelled === trials, `every shot that met a bomb died WITH it (#9021 mutual annihilation: ${cancelled}/${trials})`)
    ok(eaten === 0, `the defended column never eats the bomb it shot out of the air (${eaten})`)
    ok(/Math\.abs\(b\.x - eb\.x\) <= 1 && b\.y <= eb\.y \+ BULLET_H && pb0 \+ BULLET_H >= eb0\[k\]/.test(simSrc),
        '#9021: the cancel is SWEPT on pb0/eb0 — the 8+2.5 px/t closing speed tunnels a per-tick point check on ~1 approach in 4')
    ok(/if \(b\.y >= GH \+ 50\) continue/.test(simSrc),
        '#9021: a spent bomb (fort hit or cancel marker) is skipped by the fort loop — the GH+99 marker never re-sweeps a fort')
}

// prove-it-can-fail: planted bugs the witness MUST die on
if (process.argv.includes('--mutant') || process.argv.includes('--mutate')) {
    const S = 'src/games/SpaceInvaders/sim.js'
    const J = 'src/games/SpaceInvaders/index.jsx'
    const MUTANTS = [
        [S, 'the march ignores the fleet size (flat speed, #3517 law deleted)',
            'return waveSpeed(s.wave) * Math.min(3, Math.max(0.3, 0.3 * thin))',
            'return waveSpeed(s.wave)'],
        [S, 'the growth table freezes at five rows (#3517)',
            'export const waveRows = (wave) => (wave <= 1 ? 5 : wave === 2 ? 4 : 3)',
            'export const waveRows = () => 5'],
        [S, 'the route can stand in a falling column',
            'const freeAt = (x) => lanes.every((b) => Math.abs(b.x - x) >= 12)',
            'const freeAt = (x) => lanes.every((b) => Math.abs(b.x - x) >= 6)'],
        [S, 'lanes block statically again (#3540 time-aware crossing deleted)',
            'return (PLAYER_Y + PLAYER_H - b.y) / 2.5 > (Math.abs(lx - pc) + 8) / 3 + 2',
            'return false'],
        [S, 'a blocked aim route flees to the far wall again (#3540 HOLD deleted)',
            'if (goal === null) {\n        // #3540 HOLD, DON\'T FLEE:',
            'goal = lanes.some((b) => b.x >= pc) ? minX : maxX\n    if (false && goal === null) {\n        // #3540 HOLD, DON\'T FLEE:'],
        [S, 'shots cross forts again (b19 fire gate deleted)',
            'if (Math.abs(aimX - pc) <= 2.5 && !s.playerBullet && freeAt(pc) && (bestBlocked || !fortBlocks(s, pc))) input.fire = true',
            'if (Math.abs(aimX - pc) <= 2.5 && !s.playerBullet && freeAt(pc)) input.fire = true'],
        [S, 'the aim ignores the fort under its lead point (b19 tiebreak deleted)',
            'const aimBlocked = fortBlocks(s, leadOf(i))',
            'const aimBlocked = false'],
        [S, 'the route ignores aligned targets (b20 re-aim pass deleted)',
            'if (!s.playerBullet && freeAt(pc)) {',
            'if (false && !s.playerBullet && freeAt(pc)) {'],
        [S, 'the lead ignores the edge bounce (b20 fold deleted)',
            'let edgeDist = Infinity',
            'let edgeDist = flight * waveSpeed(s.wave)'],
        [S, 'the saucer pays a flat score, ignoring the shot table (#1906)',
            's.score += ufoBounty(s.ufo.shots)',
            's.score += 50'],
        [S, 'shots under the saucer stop counting (#1906 table starved)',
            'if (s.ufo) s.ufo.shots++',
            ''],
        [S, 'step width drifts off the machine\'s 2px grid (#3573 granularity)',
            'const nSteps = Math.floor(s.marchAcc / MARCH_STEP)',
            'const nSteps = Math.floor(s.marchAcc / 2.5)'],
        [S, 'the substep carry is dropped (average speed slides off the law, #3573)',
            's.marchAcc -= nSteps * MARCH_STEP',
            's.marchAcc = 0'],
        [S, 'the fast batch overshoots the flush margin (clamp deleted, #3573 jerk)',
            'const move = Math.min(want, room)',
            'const move = want'],
        [J, 'the march notes return to a parallel metronome (#3573 shared clock deleted)',
            'const stepped = world.marchEvents > prevMarchEvents',
            'const stepped = true'],
        [J, 'the march rate ignores the fleet size (#1906 flutter deleted)',
            'const interval = Math.max(3, Math.round(2 + n * 0.95))',
            'const interval = 16'],
        [J, 'the saucer no longer silences the march (#1906 warble deleted)',
            'if (world.ufo) {\n                    if (world.tick - warbleAt >= 4)',
            'if (false && world.ufo) {\n                    if (world.tick - warbleAt >= 4)'],
        [J, 'kill popups removed (#1906)',
            'popup(world.invaders[k].x + 6, world.invaders[k].y, ROW_SCORE[world.invaders[k].row])',
            'void 0'],
        [J, 'the attract loop loses instantly again (#1906 hold deleted)',
            'attractOver > 150',
            'attractOver > 0'],
        [J, 'the death boom never blooms (#3582 decor deleted)',
            'boom(world.invaders[k].x + (INVADER_W - 11) / 2, world.invaders[k].y, ROW_COL[world.invaders[k].row])',
            'void 0'],
        [J, 'the boom freezes on one frame (#3582 blink deleted, ART.md die law)',
            'SPR.boomA : SPR.boomB',
            'SPR.boomA : SPR.boomA'],
        [J, 'the attract loses its clean band — SCORE/HI ghost under the title again (#4186 guard inverted; anchor re-pointed onto the #6549 pixel-text guard — the old fillStyle anchor died with that refactor)',
            'if (!isAttractMode) {\n                // #6549',
            'if (isAttractMode) {\n                // #6549'],
        ['src/games/SpaceInvaders/README.md', 'the bonus-life CLOSED marker is stripped (#3582 phantom gap returns)',
            '**CLOSED by #3530**:',
            '**Bonus life (#3530):**'],
        ['src/games/SpaceInvaders/README.md', 'the drop BLOCKED marker is stripped (#3582 phantom gap returns)',
            '**BLOCKED**: the cabinet\'s drop',
            'The cabinet\'s drop'],
        [S, 'shots phase through bombs again (#9021 mutual annihilation deleted)',
            'if (Math.abs(b.x - eb.x) <= 1 && b.y <= eb.y + BULLET_H && pb0 + BULLET_H >= eb0[k]) {',
            'if (false && Math.abs(b.x - eb.x) <= 1 && b.y <= eb.y + BULLET_H && pb0 + BULLET_H >= eb0[k]) {'],
        // NOTE: no mutant for the GH+50 spent-bomb guard — a cancel over a fort
        // column requires a fully chewed column (the shot dies at any standing
        // brick first), so the re-scan the guard blocks is a no-op anyway; a
        // mutant that cannot die is a harness lie. The guard stays as defense.
    ]
    for (const [F, what, from, to] of MUTANTS) {
        const orig = readFileSync(F, 'utf8')
        if (!orig.includes(from)) { ok(false, `mutant anchor missing: ${what}`, from) }
        else {
            plant(F, orig.replace(from, to))
            const res = spawnSync(process.execPath, ['scripts/invaderscheck.mjs'], { encoding: 'utf8' })
            ok(res.status !== 0, `mutant dies: ${what}`, res.status === 0 ? 'child passed despite the bug' : '')
            pull(F)
        }
    }
}

console.log(fails ? `FAILURES: ${fails}` : 'INVADERS OK')
process.exit(fails ? 1 : 0)
