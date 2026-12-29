// asteroidscheck — ASTEROIDS (#1473 seedpin batch 16) in plain Node.
// The Feb port had no score, no lives, no terminal (the ship could not die)
// and dice off Math.random. This gate pins what is true now: every shape and
// velocity comes from ONE seeded stream (?seed=N replays the field), the
// arcade scoring table 20/50/100 with the 520-point big-rock total holds,
// the run reaches an honest terminal at 0 lives, and every human start
// rebuilds the board honoring ?seed=N. `--mutant` re-plants pre-port bugs;
// every mutant MUST turn something red.
//
//   npm run asteroidscheck
//   npm run asteroidscheck -- --mutant

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { makeAsteroid, spawnWave, scoreForSize, livesForScore, START_LIVES, makeRun, tickAsteroids, watchStep, stateHash, SAUCER_SCORE, SAUCER_ROCK_BONUS, SAUCER_RADIUS, SAUCER_BULLET_SPEED, SAUCER_AIM, SAUCER_SCORE_GATE, saucerSmallChance, saucerAimWidth, saucerTell, SAUCER_TELL_PITCH, SHIP_SIZE, SHIP_HULL, RESPAWN_DELAY, INVULN_TICKS, HYPER_COOLDOWN, HYPER_FAIL_AT, HYPER_EDGE, HYPER_SAFE, HYPER_BLINK, HULL_DANCE_TTC } from '../src/games/Asteroids/sim.js'
import { seedRng, seedFromQuery } from '../src/utils/gameContract.js'
import { STROKE_GLYPHS } from '../src/games/Asteroids/strokefont.js'
import { plant, pull } from './lib/mutateguard.mjs'
// #12452 — the attract glyph-coverage pin reads the font and the attract list
// directly (namespace import: #12451 imports STROKE_GLYPHS by name beside it).
import * as strokefont from '../src/games/Asteroids/strokefont.js'
import { INFO_MSGS, PRESS } from '../src/games/Asteroids/attract.js'

const SIM = readFileSync('src/games/Asteroids/sim.js', 'utf8')

let fails = 0, passes = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

// ------------------------------------------------------------ determinism ----
console.log('seeded field: shape, velocity, position replay')
{
    const field = (sd, n) => {
        const rand = seedRng(sd)
        const out = []
        for (let i = 0; i < n; i++) {
            const a = makeAsteroid(rand, null, null, 40, 600, 800)
            out.push(`${a.x.toFixed(6)}|${a.y.toFixed(6)}|${a.vx.toFixed(6)}|${a.vy.toFixed(6)}|${a.vertices.length}|${a.vertices[0].x.toFixed(6)}`)
        }
        return out.join(';')
    }
    ok(field(4242, 150) === field(4242, 150), 'same seed → identical 150-rock field script')
    ok(field(4242, 150) !== field(4243, 150), 'different seed → different field script')
    let bad = 0
    for (let s = 1; s <= 12; s++) {
        const rand = seedRng(s * 7919)
        for (let i = 0; i < 200; i++) {
            const a = makeAsteroid(rand, null, null, 40, 600, 800)
            if (!(a.x >= 0 && a.x < 600)) bad++
            if (!(a.y >= 0 && a.y < 800)) bad++
            if (!(Math.abs(a.vx) <= 1 && Math.abs(a.vy) <= 1)) bad++
            if (!(a.vertices.length >= 8 && a.vertices.length <= 11)) bad++
        }
    }
    ok(bad === 0, 'seeded rocks land in range with 8-11 silhouette points (12 seeds × 200)', `${bad}`)
    const w = spawnWave(seedRng(99), 1, 600, 800)
    ok(w.length === 4, 'wave 1 opens with the cabinet baseline of 4 rocks (#12350)', `${w.length}`)
    // #12350: the ramp is the machine's +2 per wave, and the cap bites one
    // wave earlier than the old port law — 4, 6, 8, 10, 11 (cap), 11 …
    ok(spawnWave(seedRng(99), 2, 600, 800).length === 6, 'the ramp is +2 per wave — wave 2 holds 6 rocks (#12350)')
    ok(spawnWave(seedRng(99), 4, 600, 800).length === 10, 'wave 4 still climbs — 10 rocks (#12350)')
    ok(spawnWave(seedRng(99), 5, 600, 800).length === 11, 'the cap bites at wave 5 — 11 rocks (#12350)')
    ok(spawnWave(seedRng(99), 10, 600, 800).length === 11, 'late waves cap at 11 rocks')
    ok(seedFromQuery('?seed=777') === 777, '?seed=N parses for the pin')
}

// --------------------------------------------------------- arcade scoring ----
console.log('1979 scoring law')
{
    ok(scoreForSize(40) === 20 && scoreForSize(20) === 50 && scoreForSize(10) === 100,
        'rock table: large 20 / medium 50 / small 100')
    // Destroying one large rock fully: 20 + 2×50 + 4×100 = 520 (the arcade total).
    const total = scoreForSize(40) + 2 * scoreForSize(20) + 4 * scoreForSize(10)
    ok(total === 520, 'one big-rock chain scores the known arcade total 520', `${total}`)
    ok(livesForScore(0) === 0 && livesForScore(9999) === 0 && livesForScore(10000) === 1 && livesForScore(25000) === 2,
        'bonus life every 10,000 points')
    ok(START_LIVES === 3, 'the machine starts you with 3 lives')
}

// --------------------------------------------------------------- ram law ----
console.log('ram law (#9383): the machine\'s collision broke the rock too')
{
    // One rock parked on the ship, hull meets rock: the ship pays the life
    // AND the rock takes the shot's hit — split chain, table, bloom. The
    // port had half the law (life only); the cabinet paid for the rock too.
    const ram = (size) => {
        const gs = makeRun(5, { width: 600, height: 800 })
        gs.attract = false
        gs.invulnUntil = 0
        gs.saucers = []
        // a spectator rock far away: an empty field would roll the next wave
        // and the refill would mask the split law this gate is proving
        gs.asteroids = [
            { x: gs.ship.x, y: gs.ship.y, vx: 0, vy: 0, size, vertices: [] },
            { x: 60, y: 60, vx: 0, vy: 0, size: 40, vertices: [] },
        ]
        const ev = tickAsteroids(gs, { left: false, right: false, thrust: false, fire: false })
        return { gs, ev }
    }
    const big = ram(40)
    ok(big.ev.died === true && big.gs.lives === START_LIVES - 1, 'a ram costs the life', `lives=${big.gs.lives}`)
    ok(big.gs.score === scoreForSize(40), 'the rammed rock pays its table', `score=${big.gs.score}`)
    ok(big.gs.asteroids.length === 3 && big.gs.asteroids.filter(a => a.size === 20).length === 2,
        'the rammed rock splits like a shot (large → two mediums)', `rocks=${big.gs.asteroids.length}`)
    ok(big.ev.smashed >= 1 && big.ev.flash.length >= 1, 'the ram blooms and sounds like a kill')
    const small = ram(10)
    ok(small.gs.score === scoreForSize(10) && small.gs.asteroids.length === 1,
        'a rammed small rock is fully destroyed (the chain stops)', `rocks=${small.gs.asteroids.length}`)
    // The respawn grace covers the ram: an invulnerable hull passes through.
    const grace = makeRun(5, { width: 600, height: 800 })
    grace.attract = false
    grace.invulnUntil = grace.tickN + INVULN_TICKS
    grace.saucers = []
    grace.asteroids = [{ x: grace.ship.x, y: grace.ship.y, vx: 0, vy: 0, size: 40, vertices: [] }]
    const gev = tickAsteroids(grace, { left: false, right: false, thrust: false, fire: false })
    ok(gev.died === false && grace.asteroids.length === 1 && grace.score === 0,
        'the grace window covers the ram (no death, rock untouched)', `died=${gev.died} rocks=${grace.asteroids.length}`)
}

// ------------------------------------------------------- component wiring ----
console.log('component wiring: pin, terminal, restart, HUD')
{
    const src = readFileSync('src/games/Asteroids/index.jsx', 'utf8')
    const dice = src.match(/Math\.random\(\)/g) || []
    const seedDraws = src.match(/Math\.random\(\) \* 1000000/g) || []
    ok(dice.length === 2 && seedDraws.length === 2,
        'no die leaves the stream (only the two seed generations)', `${dice.length}/${seedDraws.length}`)
    ok(/seed = seedFromQuery\(window\.location\.search\) \?\? Math\.floor\(Math\.random\(\) \* 1000000\)/.test(src) &&
        /gs = makeRun\(seed, \{ width: gs\.width, height: gs\.height \}\)/.test(src), 'startRun regenerates the seed and honors ?seed=N')
    ok(/exposeFeedbackState\(\(\) => \(\{[\s\S]{0,160}?done: gs\.over, seed: gs\.seed, lives: gs\.lives, wave: gs\.wave/.test(src),
        'production report carries seed + terminal + lives + wave')
    ok(/state: \(\) => \(\{[\s\S]{0,200}?tick: gs\.tickN, score: gs\.score, done: gs\.over, seed: gs\.seed/.test(src),
        'QA contract state carries seed + terminal + lives + wave too')
    ok(/hash: stateHash\(gs\)/.test(src), 'QA contract state carries the physics hash')
    ok(/b\.hostile \? SAUCER_ROCK_BONUS\[b\.owner\]\[sizeTier\(a\.size\)\] : scoreForSize\(a\.size\)/.test(SIM),
        'bullet kills score through the arcade table (saucer fire through the bonus)')
    ok(/gs\.lives--/.test(SIM) && /gs\.lives <= 0[\s\S]*?gs\.over = true/.test(SIM), 'ship death decrements lives; zero ends the run')
    ok(/if \(shipAlive\(gs\) && gs\.tickN >= gs\.invulnUntil && !gs\.attract\)/.test(SIM),
        'rock-vs-ship collision honors the respawn grace')
    ok(/if \(!shipAlive\(gs\) && gs\.tickN >= gs\.respawnAt\)/.test(SIM), 'dark respawn returns the ship after the delay')
    ok(/gs\.asteroids\.length === 0[\s\S]{0,120}gs\.wave\+\+/.test(SIM), 'a cleared field rolls the next wave')
    ok(/score: 0,[\s\S]*?lives: START_LIVES,[\s\S]*?wave: 1,/.test(SIM),
        'makeRun opens every run at zero score, full lives, wave one (startRun + reset share it)')
    ok(/if \(overStarts\(\)\) \{ startRun\(\); return \}/.test(src), 'any key starts/restarts the run')
    ok(/handleCanvasTap/.test(src), 'phones can tap the field to start/restart')
    ok(/exposeGame\(\{[\s\S]*?id: 'asteroids'/.test(src), 'QA contract exposeGame wired')
    ok(/GAME OVER/.test(src) && /FINAL SCORE/.test(src), 'the terminal says GAME OVER and keeps the score visible')
    // #9496 — HIGH SCORE: the cabinet's chase on the house slot, banked at the
    // terminal, never touching the sim or the dice stream.
    ok(/let topScore = 0[\s\S]{0,200}?localStorage\.getItem\('arcade\.asteroids\.top'\)/.test(src) &&
        /catch \{ \/\* private mode \*\/ \}/.test(src),
        'high score loads from the house slot at mount (private-mode safe)')
    ok(/if \(ev\.over && !gs\.attract && gs\.score > topScore\)[\s\S]{0,240}?localStorage\.setItem\('arcade\.asteroids\.top'/.test(src),
        'the terminal banks the high score; attract never writes, the compare guards the repeat')
    ok(/TOP \$\{topScore\}/.test(src) && /HIGH SCORE \$\{topScore\}/.test(src),
        'the HUD panel and the terminal screens both carry the chase')
    // #1637 b26 — the seat: shared chrome, blips, takeover, never-linger.
    ok(/if \(isWatchKey\(e\)\)/.test(src) && /isTakeoverKey\(e\)/.test(src), 'Y toggles; driving keys take over')
    ok(src.includes('playWatchStart') && src.includes('playWatchStop') && src.includes('watchSfx: watchSfxLog'),
        'seat blips logged through the shared watch chrome')
    ok(/gs\.watching = false \/\/ watch never lingers/.test(src), 'contract reset releases the seat')
    const RUN0 = src.match(/const startRun = \(\) => \{[\s\S]*?\n        \}/)
    ok(!!RUN0 && /watching = false/.test(RUN0[0]), 'watch never lingers into a fresh human run')
    ok(/if \(ev\.over && !gs\.attract && gs\.watching\) release\(false\)/.test(src),
        'the terminal releases the watcher (silent, racer rule)')
    ok(/<AttractWatchButton/.test(src) && src.includes('WATCH_ATTRACT_HINT'), 'attract carries the shared WATCH hint')
    ok(/const input = gs\.attract \|\| gs\.watching \? null : heldInput\(\)/.test(src),
        'the watcher owns the wheel — held keys never mute the driver')
}

// --------------------------------------------------- WATCH driver sweep ----
// #1637 b26 — the seat is this sweep: watchStep replayed over the game's OWN
// lifted physics, 40 seeds × 120 s. The floors below are what the hunter
// actually does; if a change drops one, the driver got worse and this is red.
// (40/40 seeds replay byte-equal — samples cover the dice, split chain and
// every bullet in flight.)
console.log('WATCH driver sweep: 40 seeds x 120 s of seated play on the shipped physics')
{
    // ASTEROID_SWEEP=fast trims the fleet for the --mutant child runs (same
    // law, same floors scaled — the plain run stays at the full 40 × 120 s).
    const FAST = process.env.ASTEROID_SWEEP === 'fast'
    const SEEDS = FAST ? 12 : 40
    const TICKS = FAST ? 3600 : 7200
    const run = (seed) => {
        const gs = makeRun(seed, { width: 600, height: 800 })
        gs.attract = false
        gs.watching = true
        const samples = []
        let deaths = 0, jumps = 0, fails = 0
        for (let i = 0; i < TICKS; i++) {
            const ev = tickAsteroids(gs, null)
            if (ev.died) deaths++
            if (ev.hyper) jumps++
            if (ev.hyperFail) fails++
            if (i % 1200 === 0) samples.push(stateHash(gs))
            if (gs.over) break
        }
        return { gs, samples, deaths, jumps, fails }
    }
    let det = 0, zeroDeath = 0, wavesBanked = 0
    let minScore = Infinity, total = 0, hyperJumps = 0, hyperFails = 0
    const red = []
    for (let s = 1; s <= SEEDS; s++) {
        const seed = s * 7919 + 13
        const a = run(seed)
        const b = run(seed)
        if (JSON.stringify(a.samples) === JSON.stringify(b.samples)) det++
        if (a.deaths === 0) zeroDeath++
        if (a.gs.wave >= 2) wavesBanked++
        if (a.gs.score < minScore) minScore = a.gs.score
        total += a.gs.score
        hyperJumps += a.jumps
        hyperFails += a.fails
        if (a.gs.score < (FAST ? 2500 : 6000) || a.gs.over) red.push(`${seed}:${a.gs.score}${a.gs.over ? 'OVER' : ''}`)
    }
    ok(det === SEEDS, `${SEEDS}/${SEEDS} seeds replay byte-equal (hash sampled every 1200 ticks)`, red.join(' '))
    // #12331 — the gamble changed the sweep's mortality law. The machine's
    // cornered ace died on the bad rolls, and so does this hunter: a seed can
    // now game over when the field closes and the jump dice kill (or the
    // driver refuses a doomed jump and steers into the rock). What the sweep
    // still proves is that the mortality is the FIELD's, not a dead eye's:
    // every seed banks its wave, the worst seed still scores, and the dice
    // really bite — a failed jump is a real death in the seated world.
    // #12350 re-measured under the cabinet's wave law: the thinner opening
    // (4 rocks, +2 per wave) thins the crowds the gamble grows with — the
    // fleet's failed jumps measured 17 (the port law's measured 30), and the
    // floor follows the law, not the memory.
    ok(hyperFails >= (FAST ? 2 : 10), 'the machine\'s dice bite in the seated world — failed jumps are real deaths (#12331)', `${hyperFails}`)
    // #2001 pt4 floor, re-measured under the gamble: the reserve is spent and
    // survives when the dice allow; the floor sits two under the measured
    // fleet so a driver that lost the reserve (or never rolls it) still dies
    // here. Pre-gamble the fleet was 38/40 — the machine's law is crueler.
    // #12350 re-measured: zero-death 20/40 (fast 7/12) under the cabinet's
    // thinner opening — the floors sit two under the measured fleets.
    ok(zeroDeath >= (FAST ? 5 : 18), `zero-death runs on ${FAST ? 5 : 18}+ seeds under the gamble`, `${zeroDeath}/${SEEDS}`)
    // #3553 re-measure: the rookie-spread law (small UFOs open wide) eased
    // early-watch pressure, and two b26 driver mutants ("rollout dodges too
    // late", "the driver's eye forgets the wrap") stopped being mortal —
    // measured fast-scale: clean 12/12 waves banked / minScore 4620; mutant 1
    // 11/12 / 3350; mutant 2 11/12 / 4420. The fast wave floor rises to the
    // full sweep's own law (SEEDS/SEEDS, already required at 40): a banked
    // wave IS the driver's quality signal, and seeded luck that hides a dead
    // eye is exactly what this sweep exists to refuse.
    // #12350: the cabinet's thinner opening weakened this proxy AGAIN — the
    // wrap-blind eye survived the fast fleet (measured 41/42: the room let a
    // dead eye coast to a full wave set). The fold rule now carries a direct
    // pin as well (§seam fold below); these floors stay, as backup — not as
    // the whole defence.
    ok(wavesBanked >= SEEDS, 'every seed banks at least one full wave', `${wavesBanked}/${SEEDS}`)
    ok(minScore >= (FAST ? 2500 : 6000), `worst seed still scores ${FAST ? 2500 : 6000}+ under the watch`, `${minScore}`)
    ok(total >= (FAST ? SEEDS * 2500 : 300000), 'the fleet banks its combined floor (score is real progress, not coasting)', `${total}`)
    // The reserve is SPENT when cornered and STAYS scarce otherwise:
    // #12350 measured 2 jumps fast / 44 full — the thinner opening corners
    // the ace less often (~1 jump per seed; the port law's 128-full long
    // tail was the denser field). A never-panics driver prints 0; transport
    // abuse prints ~60/seed (720/4800).
    ok(hyperJumps >= (FAST ? 1 : 10), 'the doomed ship actually panics — the reserve gets spent', `${hyperJumps}`)
    ok(hyperJumps <= (FAST ? 24 : 160), 'hyperspace stays a panic, not transport — the reserve stays scarce', `${hyperJumps}`)
    // The measured fleet, printed for the README's honest re-measure law:
    // zeroDeath/SEEDS, taken jumps, failed jumps, worst seed, fleet total.
    console.log(`  ..   measured: zeroDeath=${zeroDeath}/${SEEDS} jumps=${hyperJumps} fails=${hyperFails} minScore=${minScore} total=${total}`)
}

// ------------------------------------------------------------ seat rules ----
console.log('seat semantics: driver in, driver out, honest waits')
{
    // Seated: no human input lands, yet the hunter plays.
    const gs = makeRun(31337, { width: 600, height: 800 })
    gs.attract = false
    gs.watching = true
    let shots = 0
    for (let i = 0; i < 900; i++) if (tickAsteroids(gs, null).shot) shots++
    ok(shots > 0 && gs.tickN === 900, 'seated: null input still fires the driver (reactive, not scripted)', `shots=${shots}`)

    // Unseated: null input is the human coasting — the driver must stay silent.
    const coast = makeRun(31337, { width: 600, height: 800 })
    coast.attract = false
    coast.watching = false
    let coastShots = 0
    for (let i = 0; i < 900; i++) if (tickAsteroids(coast, null).shot) coastShots++
    ok(coastShots === 0, 'unseated: null input is nobody driving — zero shots')

    // Honest waits: watchStep declines on attract, terminal, and the dark gap.
    const att = makeRun(5, { attract: true })
    ok(watchStep(att) === null, 'watchStep waits on the attract demo')
    att.attract = false
    att.over = true
    ok(watchStep(att) === null, 'watchStep waits at the terminal')
    att.over = false
    att.respawnAt = att.tickN + 40
    ok(watchStep(att) === null, 'watchStep waits through the dark respawn gap')

    // The driver draws no dice — the engine rolls only the seeded stream.
    ok(!/\bMath\.random\b/.test(SIM), 'the planner draws no dice (b25 law)', '')
    ok(/export function tickAsteroids\(gs, input = null\)/.test(SIM), 'the whole tick-rule set lives in the sim (tickAsteroids)')
    ok(/gs\.watching \? watchStep\(gs\) : null/.test(SIM), 'the seat drives the sim through watchStep, not a bench script')
}

// ------------------------------------------------------------ saucers ----
// #2001 — the flying saucers. The machine's tables, its fire discipline, the
// bonus law (a saucer's own bullet smashing a rock pays MORE than the
// player's), the respawn mercy across all three ways the alien kills, and the
// seeded arrival of every alarm.
console.log('flying saucers (#2001): tables, fire discipline, bonus law')
{
    const srcIndex = readFileSync('src/games/Asteroids/index.jsx', 'utf8')
    ok(SAUCER_SCORE.big === 200 && SAUCER_SCORE.small === 1000,
        'saucer table: large 200 / small 1000')
    ok(SAUCER_ROCK_BONUS.big.small === 50 && SAUCER_ROCK_BONUS.big.medium === 100 && SAUCER_ROCK_BONUS.big.big === 200 &&
        SAUCER_ROCK_BONUS.small.small === 200 && SAUCER_ROCK_BONUS.small.medium === 1000 && SAUCER_ROCK_BONUS.small.big === 5000,
        'saucer-bullet rock bonus: large UFO 50/100/200, small UFO 200/1000/5000')
    ok(SAUCER_BULLET_SPEED < 6, 'saucer fire is slower than the player bullet (outrunnable)')

    // Arrival is seeded: same seed → same alarms at the same ticks, sizes and entry sides.
    const arrivals = (sd) => {
        const gs = makeRun(sd, { width: 600, height: 800 })
        gs.attract = false
        gs.invulnUntil = 1e9 // watch the schedule, not the opening collision
        const log = []
        for (let i = 0; i < 4000; i++) {
            // #12366: the field answers back now — a spawn can insta-crash into
            // an edge rock and leave within the tick. Find the new hull by
            // identity; tombstone the entry when the field already took it.
            // The schedule (tick, size) fired either way.
            const before = new Set(gs.saucers)
            const ev = tickAsteroids(gs, null)
            const s = gs.saucers.find(sv => !before.has(sv))
            if (ev.saucerSpawn) log.push(`${gs.tickN}:${ev.saucerSpawn === 'big' ? 'B' : 's'}:${s ? Math.round(s.x) : 'x'}:${s ? Math.round(s.y) : 'x'}`)
            if (gs.over) break
        }
        return log.join(';')
    }
    ok(arrivals(777) === arrivals(777), 'same seed → identical alarm schedule (tick, size, entry)')
    ok(arrivals(777) !== arrivals(778), 'different seed → different alarm schedule')
    ok(arrivals(777).length > 0, 'alarms actually arrive on a long run', arrivals(777))

    // No rocks, no alarm (the machine only sent saucers over a live field).
    {
        const gs = makeRun(4242, { width: 600, height: 800 })
        gs.attract = false
        gs.asteroids = []
        gs.nextSaucerAt = gs.tickN
        tickAsteroids(gs, null)
        ok(gs.saucers.length === 0, 'an empty field earns no alarm')
    }

    // Attract: the sight, never the fire.
    {
        const gs = makeRun(91, { width: 600, height: 800, attract: true })
        let saw = 0, hostile = 0
        for (let i = 0; i < 3000; i++) {
            const ev = tickAsteroids(gs, null)
            if (ev.saucerSpawn) saw++
            if (gs.bullets.some(b => b.hostile)) hostile++
            if (ev.died) hostile += 1000 // attract never dies to an alarm
        }
        ok(saw > 0 && hostile === 0, 'attract mode shows saucers but never fires or dies', `saw=${saw} hostile=${hostile}`)
    }

    // #3553 — the LEARNING CURVE (below the #12372 score gate). A fresh small
    // saucer sprays (the rookie width); the same saucer after its learn horizon
    // flies the shipped ±0.15 floor, and in between the error eases monotonically.
    {
        const gs = makeRun(1234, { width: 600, height: 800 })
        gs.attract = false
        // #12366 isolation: a size-1 spectator rock far from the hull keeps the
        // field alive (no wave refill) without crashing the subject or taking a
        // stray shot; the alarm timer is pinned — the hull is the only subject.
        gs.asteroids = [{ x: 60, y: 60, vx: 0, vy: 0, size: 1, vertices: [] }]
        gs.nextSaucerAt = 100000
        gs.saucers.push({ big: false, x: 300, y: 200, vx: 2.7, vy: 0, phase: 0, amp: 1.2, cooldown: 1, life: 900 })
        let worst = 0, shots = 0
        for (let i = 0; i < 400 && shots < 6; i++) {
            gs.saucers[0].x = 300; gs.saucers[0].y = 200
            const ev = tickAsteroids(gs, null)
            if (ev.saucerShot) {
                const b = gs.bullets.find(bb => bb.hostile)
                const trueBear = Math.atan2(gs.ship.y - 200, gs.ship.x - 300)
                let d = Math.atan2(b.vy, b.vx) - trueBear
                while (d > Math.PI) d -= Math.PI * 2
                while (d < -Math.PI) d += Math.PI * 2
                worst = Math.max(worst, Math.abs(d))
                shots++
            }
        }
        ok(shots >= 4 && worst > 0.15 + 1e-9, 'a rookie small UFO sprays wider than the old ±0.15 (6 shots, worst)', `shots=${shots} worst=${worst}`)
        ok(worst <= SAUCER_AIM.start / 2 + 1e-9, 'the rookie spray stays inside the ±0.55 rookie width', `${worst}`)
    }

    // Mature = the shipped law verbatim: after AIM.learn ticks the same
    // saucer lands dead-on exactly as the ±0.15 UFO did pre-#3553.
    {
        const gs = makeRun(1234, { width: 600, height: 800 })
        gs.attract = false
        // #12366 isolation: spectator rock + pinned timer (see the rookie gate).
        gs.asteroids = [{ x: 60, y: 60, vx: 0, vy: 0, size: 1, vertices: [] }]
        gs.nextSaucerAt = 100000
        gs.saucers.push({ big: false, x: 300, y: 200, vx: 2.7, vy: 0, phase: 0, amp: 1.2, cooldown: 1, life: 900 - SAUCER_AIM.learn })
        let worst = 0, shots = 0
        for (let i = 0; i < 400 && shots < 4; i++) {
            gs.saucers[0].x = 300; gs.saucers[0].y = 200
            const ev = tickAsteroids(gs, null)
            if (ev.saucerShot) {
                const b = gs.bullets.find(bb => bb.hostile)
                const trueBear = Math.atan2(gs.ship.y - 200, gs.ship.x - 300)
                let d = Math.atan2(b.vy, b.vx) - trueBear
                while (d > Math.PI) d -= Math.PI * 2
                while (d < -Math.PI) d += Math.PI * 2
                worst = Math.max(worst, Math.abs(d))
                shots++
            }
        }
        ok(shots >= 4 && worst <= SAUCER_AIM.floor / 2 + 1e-9, 'after the learn horizon the small UFO lands within ±0.15 again', `shots=${shots} worst=${worst}`)
    }

    // The ease is monotone and reaches the floor — the exported law itself
    // (no dice, pure age, below the gate): width(start)=start, width(learn)=
    // floor, never a step up in between.
    {
        let prev = saucerAimWidth({ big: false, life: 900 }, 0)
        ok(prev === SAUCER_AIM.start, 'a brand-new small UFO carries the full rookie width', `${prev}`)
        let mono = true
        for (let life = 899; life >= 900 - SAUCER_AIM.learn; life--) {
            const w = saucerAimWidth({ big: false, life }, 0)
            if (w > prev + 1e-12) mono = false
            prev = w
        }
        ok(mono, 'the spread only ever tightens — the ease is monotone')
        ok(saucerAimWidth({ big: false, life: 900 - SAUCER_AIM.learn }, 0) === SAUCER_AIM.floor, 'the ease lands exactly on the shipped ±0.15 floor')
        ok(saucerAimWidth({ big: false, life: 0 }, 0) === SAUCER_AIM.floor, 'the floor holds for the rest of its life')
        // #12372 — the SCORE gate. Past it the small saucer is born at the
        // accurate floor (no learn-up — the machine's endgame law); one point
        // under it the rookie ease still applies. And the small saucer's share
        // of arrivals climbs 25% → 50% → 75% with the score, off one die.
        ok(saucerAimWidth({ big: false, life: 900 }, SAUCER_SCORE_GATE) === SAUCER_AIM.accurate,
            'past 35,000 a brand-new small UFO is born at the accurate floor', `${saucerAimWidth({ big: false, life: 900 }, SAUCER_SCORE_GATE)}`)
        ok(saucerAimWidth({ big: false, life: 900 }, SAUCER_SCORE_GATE - 1) === SAUCER_AIM.start,
            'one point under the gate it is still a rookie')
        ok(saucerSmallChance(0) === 0.25 && saucerSmallChance(9999) === 0.25 &&
            saucerSmallChance(10000) === 0.5 && saucerSmallChance(34999) === 0.5 &&
            saucerSmallChance(35000) === 0.75,
            'the small saucer’s share of alarms climbs 25% → 50% → 75% with the score')
        ok(/const big = rnd\(gs\) >= saucerSmallChance\(gs\.score\)/.test(SIM),
            'the arrival size draws one die off the score curve (stream-honest)')
    }

    // #3568 — the TELL. The ease above must be SEEABLE and HEARABLE: maturity
    // warms 0 (rookie, sprays wide) → 1 (shots land on the ±0.15 floor), the
    // large saucer never matures, and every shot event carries its maturity so
    // the shell's pitch and the hull's glow can only ever follow the curve.
    // #12372: past the score gate the sniper reads hot from frame one.
    {
        ok(saucerTell({ big: false, life: 900 }, 0) === 0, 'a brand-new small UFO reads rookie (tell 0)')
        ok(saucerTell({ big: false, life: 900 - SAUCER_AIM.learn }, 0) === 1 && saucerTell({ big: false, life: 0 }, 0) === 1,
            'after the learn horizon the tell reads veteran (1)')
        let prevT = saucerTell({ big: false, life: 900 }, 0), monoT = true
        for (let life = 899; life >= 0; life--) {
            const t = saucerTell({ big: false, life }, 0)
            if (t < prevT - 1e-12 || t > 1 + 1e-12) monoT = false
            prevT = t
        }
        ok(monoT, 'the tell only ever warms, and never past veteran')
        ok(saucerTell({ big: true, life: 900 }, 0) === 0 && saucerTell({ big: true, life: 1 }, 0) === 0,
            'the large saucer never matures — no tell on the big one')
        ok(saucerTell({ big: false, life: 900 }, SAUCER_SCORE_GATE) === 1 && saucerTell({ big: false, life: 0 }, SAUCER_SCORE_GATE) === 1,
            'past the gate the sniper reads veteran at any age (#12372)')
        const shotM = (life0, score = 0) => {
            const g = makeRun(1234, { width: 600, height: 800 })
            g.attract = false
            g.score = score
            // #12366 isolation: spectator rock + pinned timer (rookie gate).
            g.asteroids = [{ x: 60, y: 60, vx: 0, vy: 0, size: 1, vertices: [] }]
            g.nextSaucerAt = 100000
            g.saucers.push({ big: false, x: 300, y: 200, vx: 2.7, vy: 0, phase: 0, amp: 1.2, cooldown: 1, life: life0 })
            for (let i = 0; i < 50; i++) {
                g.saucers[0].x = 300; g.saucers[0].y = 200
                const ev = tickAsteroids(g, null)
                if (ev.saucerShot) return ev.saucerShot.m
            }
            return null
        }
        const mRookie = shotM(900), mVet = shotM(900 - SAUCER_AIM.learn)
        ok(mRookie !== null && mRookie < 0.02, 'a rookie shot event carries tell≈0', `${mRookie}`)
        ok(mVet === 1, 'a veteran shot event carries tell=1 — the pitch maxes as the aim bottoms out', `${mVet}`)
        ok(shotM(900, 40000) === 1, 'a gated sniper’s first shot event carries tell=1 — the sfx maxes from the first alarm', `${shotM(900, 40000)}`)
        ok(SAUCER_TELL_PITCH.base === 300 && SAUCER_TELL_PITCH.base + SAUCER_TELL_PITCH.climb === 560,
            'the shot ladder spans 300→560 Hz (the rookie note up to the veteran’s)')
        ok(/ev\.saucerShot\) audioController\.playTone\(SAUCER_TELL_PITCH\.base \+ ev\.saucerShot\.m \* SAUCER_TELL_PITCH\.climb/.test(srcIndex),
            'the shell pitches the shot sfx by the event’s maturity')
        ok(/const m = saucerTell\(s, gs\.score\)/.test(srcIndex) && /pass === 1 \? m \* 0\.55 : m \* 0\.45/.test(srcIndex),
            'the shell overplots the hull by maturity (the veteran glows hotter, the rookie never dims)')
    }

    // #12372 — the large saucer fires RANDOMLY (the machine's law): 24 shots
    // from a pinned hull, the mean resultant of (shot − true bearing) collapses
    // to ~0 for a random spray — an aimed gun would sit at ~1. The large saucer
    // is the nuisance and the score target, never the aimed killer.
    {
        const gs = makeRun(2024, { width: 600, height: 800 })
        gs.attract = false
        gs.invulnUntil = 1e9
        // #12366 isolation: spectator rock + pinned timer (rookie gate) — the
        // random spray must never take the field down and re-seed rocks under
        // the pinned hull mid-measurement.
        gs.asteroids = [{ x: 60, y: 60, vx: 0, vy: 0, size: 1, vertices: [] }]
        gs.nextSaucerAt = 100000
        gs.saucers.push({ big: true, x: 300, y: 200, vx: 0, vy: 0, phase: 0, amp: 0, cooldown: 1, life: 900 })
        let sx = 0, sy = 0, shots = 0
        for (let i = 0; i < 3200 && shots < 24; i++) {
            gs.saucers[0].x = 300; gs.saucers[0].y = 200; gs.saucers[0].life = 900
            const ev = tickAsteroids(gs, null)
            if (ev.saucerShot) {
                const b = gs.bullets.filter(bb => bb.hostile).at(-1)
                if (!b) continue
                const trueBear = Math.atan2(gs.ship.y - b.y, gs.ship.x - b.x)
                let d = Math.atan2(b.vy, b.vx) - trueBear
                while (d > Math.PI) d -= Math.PI * 2
                while (d < -Math.PI) d += Math.PI * 2
                sx += Math.cos(d); sy += Math.sin(d)
                shots++
            }
        }
        const resultant = Math.sqrt(sx * sx + sy * sy) / shots
        ok(shots >= 20 && resultant < 0.5, 'the large saucer fires randomly — its shots do not cluster on the ship', `shots=${shots} resultant=${resultant.toFixed(3)}`)
    }

    // #12372 — past the gate the small saucer is born accurate: a fresh alarm
    // at 40,000 lands inside ±accurate/2 from its very first shot (bearing
    // measured off the bullet's own muzzle, so the pin offset cannot flatter).
    {
        const gs = makeRun(1234, { width: 600, height: 800 })
        gs.attract = false
        gs.invulnUntil = 1e9
        gs.score = 40000
        // #12366 isolation: spectator rock + pinned timer (rookie gate).
        gs.asteroids = [{ x: 60, y: 60, vx: 0, vy: 0, size: 1, vertices: [] }]
        gs.nextSaucerAt = 100000
        gs.saucers.push({ big: false, x: 300, y: 200, vx: 2.7, vy: 0, phase: 0, amp: 1.2, cooldown: 1, life: 900 })
        let worst = 0, shots = 0
        for (let i = 0; i < 400 && shots < 4; i++) {
            gs.saucers[0].x = 300; gs.saucers[0].y = 200
            const ev = tickAsteroids(gs, null)
            if (ev.saucerShot) {
                const b = gs.bullets.filter(bb => bb.hostile).at(-1)
                if (!b) continue
                const trueBear = Math.atan2(gs.ship.y - b.y, gs.ship.x - b.x)
                let d = Math.atan2(b.vy, b.vx) - trueBear
                while (d > Math.PI) d -= Math.PI * 2
                while (d < -Math.PI) d += Math.PI * 2
                worst = Math.max(worst, Math.abs(d))
                shots++
            }
        }
        ok(shots >= 4 && worst <= SAUCER_AIM.accurate / 2 + 1e-9, 'past 35,000 a fresh small UFO is accurate from frame one', `shots=${shots} worst=${worst}`)
    }

    // Bonus law: a saucer bullet splitting a large rock pays 5000 (small UFO)
    // — the alien's stray fire is bonus fire — and splits it like any hit.
    {
        const gs = makeRun(555, { width: 600, height: 800 })
        gs.attract = false
        gs.invulnUntil = 1e9 // the gate is about the alien's gun, not the hull on the rock
        gs.asteroids = [{ x: 300, y: 400, vx: 0, vy: 0, size: 40, vertices: [] }]
        gs.bullets.push({ x: 300, y: 430, vx: 0, vy: -1, life: 50, hostile: true, owner: 'small' })
        const ev = tickAsteroids(gs, null)
        ok(ev.smashed === 1 && gs.score === 5000,
            'saucer bullet smashes a large rock for the 5000 bonus', `smashed=${ev.smashed} score=${gs.score}`)
        ok(gs.asteroids.length === 2 && gs.asteroids.every(a => a.size === 20),
            'saucer fire splits the rock on the same chain')
    }

    // Player bullet vs saucer: kill pays the table, spends the bullet, and a
    // kill that crosses 10,000 buys the bonus life like any other score.
    {
        const gs = makeRun(77, { width: 600, height: 800 })
        gs.attract = false
        gs.asteroids = [] // isolate: only the saucer can score this tick
        gs.saucers.push({ big: false, x: 300, y: 400, vx: 2.7, vy: 0, phase: 0, amp: 0, cooldown: 999, life: 900 })
        gs.bullets.push({ x: 300, y: 400, vx: 3, vy: 0, life: 50 })
        gs.invulnUntil = 1e9 // isolate: the alien is on our left for this shot
        const ev = tickAsteroids(gs, null)
        ok(ev.saucerKilled === 'small' && gs.score === 1000 && gs.saucers.length === 0,
            'player bullet drops the small saucer for 1000', `killed=${ev.saucerKilled} score=${gs.score}`)
        const gs2 = makeRun(78, { width: 600, height: 800 })
        gs2.attract = false
        gs2.asteroids = [] // isolate: only the UFO can score across 10,000
        gs2.score = 9950
        gs2.saucers.push({ big: true, x: 300, y: 400, vx: 2.0, vy: 0, phase: 0, amp: 0, cooldown: 999, life: 900 })
        gs2.bullets.push({ x: 300, y: 400, vx: 3, vy: 0, life: 50 })
        gs2.invulnUntil = 1e9
        tickAsteroids(gs2, null)
        ok(gs2.score === 10150 && gs2.lives === START_LIVES + 1 && gs2.bonusLives === 1,
            'a 200-point UFO kill across 10,000 buys the extra life', `score=${gs2.score} lives=${gs2.lives}`)
    }

    // #12366 — the shared-field law: a saucer that meets a rock dies on it.
    // The machine's field could clear an alarm for free and a crowded field
    // was cover (#12331 scout, rev 4 record). The bounty stays the gun's and
    // the rock is untouched — the record names the saucer's death, nothing else.
    {
        const crashWorld = (seed, big) => {
            const gs = makeRun(seed, { width: 600, height: 800 })
            gs.attract = false
            gs.invulnUntil = 1e9 // isolate: the hull laws are not under test here
            gs.asteroids = [{ x: 300, y: 400, vx: 0, vy: 0, size: 40, vertices: [] }]
            gs.saucers = [{
                big, x: 180, y: 400, vx: big ? 2.0 : 2.7, vy: 0, phase: 0,
                amp: 0, cooldown: 999, life: 900, // gun cold: one law under test
            }]
            gs.nextSaucerAt = 100000 // one alarm pinned: the premise is this hull
            return gs
        }
        {
            const gs = crashWorld(91, false)
            let crashed = null, crashEv = null, ticks = -1
            for (let t = 0; t < 120 && gs.saucers.length > 0; t++) {
                const ev = tickAsteroids(gs, null)
                if (ev.saucerCrashed) { crashed = ev.saucerCrashed; crashEv = ev; ticks = t }
            }
            ok(crashed === 'small', 'a small saucer crossing a rock dies on it (the shared-field law)', `crashed=${crashed} ticks=${ticks}`)
            ok(gs.saucers.length === 0, 'the crashed saucer leaves the field')
            ok(gs.asteroids.length === 1 && gs.asteroids[0].size === 40,
                "the rock is untouched — the record names the saucer's death and nothing else",
                `rocks=${gs.asteroids.length}`)
            ok(gs.score === 0, "a crashed saucer pays nobody — the bounty is the gun's", `score=${gs.score}`)
            ok(crashEv && crashEv.flash.length === 1 && crashEv.flash[0].kind === 'saucer' &&
                crashEv.flash[0].r === SAUCER_RADIUS.small * 1.8,
                'the crash blooms like a shot-down saucer (the same sized flash)')
        }
        {
            const gs = crashWorld(92, true)
            let crashed = null
            for (let t = 0; t < 120 && gs.saucers.length > 0; t++) {
                const ev = tickAsteroids(gs, null)
                if (ev.saucerCrashed) crashed = ev.saucerCrashed
            }
            ok(crashed === 'big', 'the large saucer dies on the rock too — circle-to-circle on its own radius', `crashed=${crashed}`)
            ok(gs.asteroids.length === 1 && gs.score === 0, 'and pays nobody, breaking nothing')
        }
        {
            // Alive meets alive: the gun's kill stands alone — a saucer downed
            // on the tick it overlaps a rock does not also crash into it.
            const gs = makeRun(93, { width: 600, height: 800 })
            gs.attract = false
            gs.invulnUntil = 1e9
            gs.asteroids = [{ x: 300, y: 400, vx: 0, vy: 0, size: 40, vertices: [] }]
            gs.saucers = [{ big: false, x: 300, y: 400, vx: 2.7, vy: 0, phase: 0, amp: 0, cooldown: 999, life: 900 }]
            gs.nextSaucerAt = 100000
            gs.bullets.push({ x: 295, y: 400, vx: 3, vy: 0, life: 50 })
            const ev = tickAsteroids(gs, null)
            ok(ev.saucerKilled === 'small' && !ev.saucerCrashed && gs.saucers.length === 0,
                "the gun's kill stands alone — a downed saucer does not also crash",
                `killed=${ev.saucerKilled} crashed=${ev.saucerCrashed}`)
        }
    }

    // The alien kills, grace covers it: hostile bullet through the invulnerability
    // window is mercy; after the grace it takes the ship.
    {
        const gs = makeRun(918, { width: 600, height: 800 })
        gs.attract = false
        gs.invulnUntil = gs.tickN + 60
        gs.bullets.push({ x: gs.ship.x, y: gs.ship.y, vx: 0.1, vy: 0, life: 50, hostile: true, owner: 'small' })
        let ev = tickAsteroids(gs, null)
        ok(!ev.died, 'saucer fire respects the respawn grace')
        gs.invulnUntil = 0
        gs.bullets.push({ x: gs.ship.x, y: gs.ship.y, vx: 0.1, vy: 0, life: 50, hostile: true, owner: 'small' })
        ev = tickAsteroids(gs, null)
        ok(ev.died && gs.lives === START_LIVES - 1, 'after the grace a saucer bullet takes the ship', `died=${ev.died} lives=${gs.lives}`)
        // Body contact kills too.
        const gs3 = makeRun(919, { width: 600, height: 800 })
        gs3.attract = false
        // #12366 isolation: the hull-on-hull law is the test — a spectator rock
        // far from both hulls keeps an organic rock from crashing the saucer
        // (or ramming the ship) out from under the gate.
        gs3.asteroids = [{ x: 60, y: 60, vx: 0, vy: 0, size: 1, vertices: [] }]
        gs3.saucers.push({ big: true, x: gs3.ship.x, y: gs3.ship.y, vx: 2, vy: 0, phase: 0, amp: 0, cooldown: 999, life: 900 })
        ok(tickAsteroids(gs3, null).died, 'a saucer hull on the ship is a hit')
    }

    // Saucers never gate the wave — the machine cleared on rocks.
    {
        const gs = makeRun(31, { width: 600, height: 800 })
        gs.attract = false
        gs.asteroids = []
        gs.saucers.push({ big: true, x: 10, y: 10, vx: 2, vy: 0, phase: 0, amp: 0, cooldown: 999, life: 900 })
        const ev = tickAsteroids(gs, null)
        ok(ev.wave === 2, 'the wave rolls while an alarm still flies', `wave=${gs.wave}`)
    }

    // The hash sees the saucers (else byte-equal replays would be blind).
    {
        const a = makeRun(501, { width: 600, height: 800 })
        const b = makeRun(501, { width: 600, height: 800 })
        b.saucers.push({ big: false, x: 111, y: 222, vx: 2.7, vy: 0, phase: 0, amp: 0, cooldown: 40, life: 900 })
        ok(stateHash(a) !== stateHash(b), 'stateHash covers saucers on the field')
    }

    // Shell wiring: all four alarm events make sound (spawn, shot, kill, and
    // the field's crash #12366), the heartbeat ladder
    // and the per-size throb are wired, the hulls draw as wire-frame ellipses, and
    // the QA state reports the alarm count.
    ok(/ev\.saucerSpawn\) audioController\./.test(srcIndex) && /ev\.saucerShot\) audioController\./.test(srcIndex) &&
        /ev\.saucerKilled \|\| ev\.saucerCrashed\) \{/.test(srcIndex), 'all saucer events make sound — spawn, shot, kill, and the field\'s crash (#12366)')
    ok(/const beat = Math\.max\(22, 14 \+ gs\.asteroids\.length \* 14\)/.test(srcIndex),
        'heartbeat tempo is the rock-count ladder (fewer rocks = faster pulse)')
    ok(/throbAt\.get\(s\)/.test(srcIndex) && /throbAt\.set\(s, t\)/.test(srcIndex),
        'the hover throb is keyed per saucer (#9496 — two alarms throb independently)')
    ok(/s\.big \? \(t\.hi \? 392 : 330\) : \(t\.hi \? 659 : 554\)/.test(srcIndex) &&
        /t\.next = gs\.tickN \+ \(s\.big \? 12 : 6\)/.test(srcIndex),
        'the throb tells sizes apart — slow and low for the big, fast and high for the small (#9496)')
    ok(/ctx\.ellipse\(0, 0, r, r \* 0\.42/.test(srcIndex), 'saucers draw as wire-frame hulls (ART: lines only)')
    ok(/rocks: gs\.asteroids\.length, saucers: gs\.saucers\.length/.test(srcIndex), 'QA contract state reports saucers')
}

// ------------------------------------------------------------ hyperspace ----
// #2001, #12331 — the machine's GAMBLE, restored over #2001's arrival mercy.
// The jump rides the run's seeded stream (same seed, same panic → same fate):
// a 0-31 roll where 24-31 destroys the ship, and that same value reduced to
// 0-7, doubled and increased by 4 (4-18) fails too when it is below the
// on-screen rock count — the gamble grows with the crowd. A jump that survives
// both dice lands on a rock-free point away from the edges, zeroes the
// throttle, blinks while rematerialising and gets NO grace: the 1979 cabinet
// had none (6502 disassembly, rev 4). The fate scan below picks one seed of
// each kind off the stream, so both laws are pinned, never averaged away.
console.log('hyperspace (#12331): the gamble, the safe spawn, the cooldown, no grace')
{
    const srcIndex = readFileSync('src/games/Asteroids/index.jsx', 'utf8')
    const jump = (sd, at, input = { thrust: true }) => {
        const gs = makeRun(sd, { width: 600, height: 800 })
        gs.attract = false
        gs.invulnUntil = 1e9 // park the opening grace — watch the jump only
        for (let i = 0; i < at; i++) tickAsteroids(gs, input)
        const before = { x: gs.ship.x, y: gs.ship.y }
        const ev = tickAsteroids(gs, { hyper: true })
        return { gs, ev, before }
    }
    // Deterministic fate scan: the first seed whose jump survives both dice
    // and the first whose roll kills. Both fates must live on the stream. The
    // bad fate warms up with no thrust so its ship sits still: a failed jump
    // must not move it, and drift would blur that pin.
    let sdGood = -1
    let sdBad = -1
    for (let sd = 1; sd <= 96 && (sdGood < 0 || sdBad < 0); sd++) {
        if (sdGood < 0 && jump(sd, 200).ev.hyper === true) sdGood = sd
        if (sdBad < 0 && jump(sd, 200, {}).ev.hyperFail === true) sdBad = sd
    }
    ok(sdGood > 0 && sdBad > 0, 'both fates live on the seeded stream (a jump survives, a roll kills)', `good=${sdGood} bad=${sdBad}`)
    const a = jump(sdGood, 200)
    ok(a.ev.hyper === true && a.ev.hyperFail === false, 'the surviving jump fires (hyper event)')
    ok(a.gs.hyperUntil > a.gs.tickN - 1, 'the surviving jump arms the rematerialise blink')
    ok(a.gs.invulnUntil === 1e9, 'the jump arms NO arrival grace — the machine had none', `inv=${a.gs.invulnUntil - a.gs.tickN}`)
    ok(Math.hypot(a.gs.ship.x - a.before.x, a.gs.ship.y - a.before.y) > 1,
        'the jump really relocates the ship')
    ok(a.gs.ship.vx === 0 && a.gs.ship.vy === 0, 'throttle zeroes on the jump')
    ok(a.gs.ship.x >= HYPER_EDGE && a.gs.ship.x <= 600 - HYPER_EDGE &&
        a.gs.ship.y >= HYPER_EDGE && a.gs.ship.y <= 800 - HYPER_EDGE,
        'the spawn point stays away from the edges (the machine never spawned there)')
    {
        let clear = true
        for (const rock of a.gs.asteroids) {
            if (Math.hypot(rock.x - a.gs.ship.x, rock.y - a.gs.ship.y) < HYPER_SAFE) clear = false
        }
        ok(clear, `no rock within HYPER_SAFE of the landing point (seed ${sdGood})`)
    }

    // The failure fate: the roll kills where the ship stood — no teleport.
    const f = jump(sdBad, 200, {})
    ok(f.ev.hyperFail === true && f.ev.hyper === false, 'the failed jump reports its failure (hyperFail, no hyper)')
    ok(f.gs.lives === START_LIVES - 1 && f.gs.respawnAt > 0,
        'the failed jump destroys the ship (a life, then the dark pause)')
    ok(Math.hypot(f.gs.ship.x - f.before.x, f.gs.ship.y - f.before.y) === 0,
        'the failed jump does not relocate the ship')

    // The gamble scales with the crowd: the same dice, a crowded field fails more.
    {
        const ring = (n) => Array.from({ length: n }, (_, i) => ({ x: 60 + i * 40, y: 60, vx: 0, vy: 0, size: 40, vertices: [] }))
        const fails = (sd, rocks) => {
            const gs = makeRun(sd, { width: 600, height: 800 })
            gs.attract = false
            gs.invulnUntil = 1e9
            gs.asteroids = rocks
            return tickAsteroids(gs, { hyper: true }).hyperFail === true
        }
        let empty = 0
        let crowded = 0
        for (let sd = 1; sd <= 200; sd++) {
            if (fails(sd, [])) empty++
            if (fails(sd, ring(12))) crowded++
        }
        ok(empty >= 40 && empty <= 65, 'the base die fails about a quarter of the jumps on an empty field', `${empty}/200`)
        ok(crowded > empty + 40, 'a crowded field fails the jump far more often (the crowd term bites)', `empty=${empty} crowded=${crowded}`)
    }

    // No grace, honestly: a rock parked on the landing point kills at once —
    // the safe spawn is the law, not a mercy window.
    {
        const { gs } = jump(sdGood, 200)
        gs.invulnUntil = 0
        gs.asteroids.push({ x: gs.ship.x, y: gs.ship.y, vx: 0, vy: 0, size: 40, vertices: [] })
        const ev = tickAsteroids(gs, null)
        ok(ev.died === true && gs.lives === START_LIVES - 1,
            'a rock on the landing point kills — the safe spawn, not a grace, is the law')
    }

    // Held button cannot spam: the cooldown is its own law.
    const ev2 = tickAsteroids(a.gs, { hyper: true })
    ok(ev2.hyper === false && ev2.hyperFail === false, 'no re-jump inside the cooldown')

    // Same seed + same jump tick → identical fate (the gamble rides the stream).
    const b = jump(sdGood, 200)
    ok(a.gs.ship.x === b.gs.ship.x && a.gs.ship.y === b.gs.ship.y,
        'same seed + same jump tick → identical destination (the jump rides the stream)')
    const c = jump(sdGood, 201)
    ok((c.ev.hyper === true && (c.gs.ship.x !== a.gs.ship.x || c.gs.ship.y !== a.gs.ship.y)) || c.ev.hyperFail === true,
        'a jump one tick later draws fresh dice (another destination, or a failed roll)')

    // The attract demo never panics.
    {
        const gs = makeRun(91, { width: 600, height: 800, attract: true })
        let hyper = 0
        for (let i = 0; i < 3000; i++) {
            const e = tickAsteroids(gs, null)
            if (e.hyper || e.hyperFail) hyper++
        }
        ok(hyper === 0, 'the attract demo never hyperspaces')
    }

    // Hash coverage: both hyper fields ride the pin.
    {
        const gs = jump(sdGood, 200).gs
        const h0 = stateHash(gs)
        gs.hyperReadyAt += 1
        const h1 = stateHash(gs)
        gs.hyperUntil += 1
        ok(h0 !== h1 && stateHash(gs) !== h1, 'stateHash covers the hyper cooldown + blink')
    }

    // Shell wiring: button, edge latch, sound, hidden draw.
    ok(/hyper: keys\.ShiftLeft/.test(srcIndex), 'held keys carry the panic button')
    ok(/hyperLatch = true/.test(srcIndex), 'a sub-frame Shift press is latched (taps cannot be lost)')
    ok(/secondAction=\{\{ label: 'HYPERSPACE', code: 'ShiftLeft' \}\}/.test(srcIndex),
        'the pad ships a HYPERSPACE second button (phone panic)')
    ok(/if \(ev\.hyper\)/.test(srcIndex), 'the jump has its voice (vanish/rematerialise sweeps)')
    ok(/gs\.tickN >= gs\.hyperUntil/.test(srcIndex), 'the ship stays hidden while rematerialising')
}

// ------------------------------------------------------- panic reserve (driver) ----
// #2001 part 4 — the WATCH driver keeps hyperspace like the arcade ace did:
// for the desperate moment ONLY. Cornered with no escape it must take the jump;
// inside the cooldown it must stay and fight; a calm field must never spend it.
console.log('panic reserve (#2001 pt4): doomed ships jump, safe ones keep the wheel')
{
    const trap = (sd, ready) => {
        const gs = makeRun(sd, { width: 600, height: 800 })
        gs.attract = false
        gs.watching = true
        gs.invulnUntil = 0
        gs.saucers = []
        gs.asteroids = [
            { x: gs.ship.x + 60, y: gs.ship.y, vx: -3, vy: 0, size: 40, vertices: [] },
            { x: gs.ship.x - 60, y: gs.ship.y, vx: 3, vy: 0, size: 40, vertices: [] },
            { x: gs.ship.x, y: gs.ship.y + 60, vx: 0, vy: -3, size: 40, vertices: [] },
            { x: gs.ship.x, y: gs.ship.y - 60, vx: 0, vy: 3, size: 40, vertices: [] },
        ]
        gs.hyperReadyAt = ready ? 0 : gs.tickN + 30
        return gs
    }
    // #12331 — the gamble is part of the driver's horizon now; #12350
    // corrected the mechanism: the panic rollout replays the machine's dice
    // law on the clone's DERIVED stream (cloneWorld), so a cornered ship
    // takes the jump only when the clone's roll shows it living — but the
    // seat's own roll is an independent draw of the same dice. A taken jump
    // is a real gamble: it lands one of the machine's two fates and the
    // accounting must match the fate (the fate scan pins each fate's
    // behaviour). Where the clone's roll kills, the driver keeps the wheel
    // (steering into a doomed death is the honest read — the machine's
    // cornered ace died on the bad rolls too).
    let taken = 0
    for (const sd of [5, 4242, 31337, 99, 1234]) {
        const gs = trap(sd, true)
        const jumped = watchStep(gs)
        if (jumped && jumped.hyper === true) {
            taken++
            const ev = tickAsteroids(gs, jumped)
            if (ev.hyperFail === true) {
                ok(gs.lives === START_LIVES - 1,
                    `cornered on seed ${sd}: the killing roll costs exactly one life — the gamble is real`, `lives=${gs.lives}`)
            } else {
                ok(ev.hyper === true && gs.lives === START_LIVES,
                    `cornered on seed ${sd}: the living roll keeps the crew whole`, `lives=${gs.lives} hyper=${ev.hyper}`)
            }
        } else {
            console.log(`  ..   cornered on seed ${sd}: the dice kill this jump — the driver keeps the wheel (the gamble is honest)`)
        }
        const cooled = trap(sd, false)
        const c = watchStep(cooled)
        ok(c && c.hyper !== true, `cornered inside the cooldown on seed ${sd}: no phantom jump`, JSON.stringify(c))
    }
    ok(taken >= 1, 'the panic reserve is alive — cornered ships jump when the dice allow', `${taken}/5 taken`)
    // Reserve discipline: the first minute of three seeds is calm field —
    // zero jumps. (A driver that panics at anything ships jumps here.)
    let earlyJumps = 0
    for (const s of [1, 2, 3]) {
        const gs = makeRun(s * 7919 + 13, { width: 600, height: 800 })
        gs.attract = false
        gs.watching = true
        for (let i = 0; i < 600; i++) if (tickAsteroids(gs, null).hyper) earlyJumps++
    }
    ok(earlyJumps === 0, 'the reserve is never spent early — calm fields keep the wheel', `${earlyJumps}`)
}

// ------------------------------------------------------------- seam fold ----
// #12350 — the eye folds the seam. The sweep's mortality floors are proxies
// for driver quality, and the cabinet's thinner opening weakened one of them:
// the wrap-blind eye ("phantom distances at the seam") now banks a full wave
// set on the fast fleet — measured 41/42, that leg survived the sweep. The
// law gets a direct pin instead: the whole field wraps — so does the eye. A
// rock 40 px across the wrap is 40 px AHEAD to the fold, and the gun meets
// it on the first tick; the phantom fold (span*4 thresholds) reads 560 px
// BEHIND, never fires, and the rock lives. Both legs pinned across five
// seats; kill window 240 (measured 68–109 on these seats, 185 worst of 24).
const seamWorld = (sd) => {
    const gs = makeRun(sd, { width: 600, height: 800 })
    gs.attract = false
    gs.watching = true
    gs.invulnUntil = 0
    gs.saucers = []
    gs.nextSaucerAt = 100000 // pinned: no second hull inside the window
    gs.ship.x = 590
    gs.ship.y = 400
    gs.asteroids = [
        { x: 60, y: 60, vx: 0, vy: 0, size: 40, vertices: [] },  // spectator, far away
        { x: 30, y: 400, vx: 0, vy: 0, size: 40, vertices: [] }, // 40 px across the seam
    ]
    return gs
}
let seamMet = 0
let seamKilled = 0
for (const sd of [11, 44, 55, 7, 2026]) {
    const gs = seamWorld(sd)
    const first = watchStep(gs)
    if (first && first.fire === true) seamMet++
    for (let t = 0; t < 240 && !gs.over; t++) {
        tickAsteroids(gs, watchStep(gs) || { left: false, right: false, thrust: false, fire: false })
        if (gs.score > 0) break // the first kill ends the witness
    }
    // score > 0 = a rock died by fire (only the gun kills rocks here); 3 =
    // it was the seam rock — large, split to 2 mediums + the spectator.
    if (gs.score > 0 && gs.asteroids.length === 3) seamKilled++
}
ok(seamMet === 5, 'the eye folds the seam — a rock 40 px across the wrap is met with the gun on the first tick', `${seamMet}/5 seats fire`)
ok(seamKilled === 5, 'the gun MEETS it — the seam rock dies by fire across the wrap; the phantom eye never fires', `${seamKilled}/5 seats kill`)

// ---------------------------------------------------------- kiting dance ----
// #3706 — the machine pays 200/1000 for the saucers, and the arcade's answer
// to that money is the dance: draw the hull, beat its fire, bank the bounty.
// The driver never saw the money (rollout paid rocks only) and its eye fled a
// hull at ttc<75 while honest bullets were the real gun. Now: hull threat
// reuses the rock-law margin (45), the rollout ledger pays SAUCER_SCORE, and
// greedy — no longer fleeing a crossing hull — keeps the crosshair on the
// bounty and fires on the window. Dice-free; the survival floor unchanged, so
// no candidate is ever bought into a death.
console.log('kiting dance (#3706): hull past the margin is bounty, the bank pays, the gun still flees')
{
    ok(HULL_DANCE_TTC === 45, 'the hull margin is the rock-law reuse (45 ticks), not a new law', `${HULL_DANCE_TTC}`)
    ok(/ttc < HULL_DANCE_TTC && ttc < tThreat/.test(SIM),
        'scan gates the hull threat at the dance margin — the gun is tracked as bullets')
    // #12366 re-pin — the rock law's own horizon, pinned at its source. The
    // sweep's mortality floors were this law's proxy, and the shared-field law
    // flattened them: saucers now crash into rocks, the seated field is safer,
    // and the late-dodge eye ("threat window collapsed to two ticks") coasts
    // through the fast fleet again — measured under the mutant: zeroDeath
    // 6/12 over the floor of 5, wavesBanked 12/12, minScore 4780. No threshold
    // separates clean from buggy anymore, so the law gets the direct pin #12350
    // pioneered for the wrap-blind eye: the floors stay, as backup — not as
    // the whole defence.
    ok(/if \(ttc < 45 && ttc < tThreat\) \{ tThreat = ttc; threat = a \}/.test(SIM),
        'the rock law\'s horizon is the literal 45 — the eye sees a field rock a dodge away (#12366 re-pin)')
    ok(/if \(ev\.saucerKilled\) bounty \+= SAUCER_SCORE\[ev\.saucerKilled\] \* 1\.2/.test(SIM),
        'the rollout ledger pays the machine table (200/1000 × 1.2 onto the rocks\' ledger)')

    const kiteWorld = (sd, opts = {}) => {
        const gs = makeRun(sd, { width: 600, height: 800 })
        gs.attract = false
        gs.watching = true
        gs.invulnUntil = 0
        // A spectator rock far away: an empty field rolls the next wave, and
        // the wave law IS a stream law — the refill draws rocks, resets the
        // saucer timer and hands the rollout's clone a different field per
        // seat (#12350: the cabinet's thinner opening re-rolled every fixed
        // seed of this gate). The ram-law gate parks the same spectator for
        // the same reason: the refill must not mask the law under test. The
        // saucer timer is pinned past the window so one hull crosses and one
        // bounty is the premise, on every seat.
        gs.asteroids = [{ x: 60, y: 60, vx: 0, vy: 0, size: 40, vertices: [] }]
        gs.bullets = opts.bullet ? [{
            x: gs.ship.x + 90, y: gs.ship.y, vx: -4, vy: 0,
            life: 140, hostile: true, owner: 'small',
        }] : []
        gs.saucers = [{
            big: false,
            x: gs.ship.x + (opts.closing ? 60 : 220), y: gs.ship.y - 30,
            vx: opts.closing ? -2.7 : 2.7, vy: 0, phase: 0, amp: 1.2,
            cooldown: 400, life: 900,
        }]
        gs.nextSaucerAt = 100000
        return gs
    }
    // The dance itself: a crossing hull, gun still cold — the pilot answers
    // with the crosshair, not its back, and banks the 1000 deterministically.
    for (const sd of [11, 44, 55]) {
        const gs = kiteWorld(sd)
        const first = watchStep(gs)
        ok(first && first.fire === true && first.hyper !== true,
            `seed ${sd}: the crossing hull is met with the gun, not a flee`, JSON.stringify(first))
        let killed = 0
        for (let t = 0; t < 240 && !gs.over; t++) {
            const ev = tickAsteroids(gs, watchStep(gs) || { left: false, right: false, thrust: false, fire: false })
            if (ev.saucerKilled) killed++
        }
        ok(killed === 1, `seed ${sd}: the dance banks the bounty (saucer killed inside 240 ticks)`, `${killed}`)
    }
    // The bank is real progress: ten seeds of seated play take the arcade's
    // 200/1000 money down repeatedly — measured 14 (the pre-dance law banked
    // 5 on the same seeds) — and the dance is never a suicide.
    let banked = 0, danceDeaths = 0
    for (const s of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
        const gs = makeRun(s * 7919 + 13, { width: 600, height: 800 })
        gs.attract = false
        gs.watching = true
        for (let t = 0; t < 2400 && !gs.over; t++) {
            const ev = tickAsteroids(gs, watchStep(gs) || { left: false, right: false, thrust: false, fire: false })
            if (ev.saucerKilled) banked++
            if (ev.died) danceDeaths++
        }
    }
    ok(banked >= 10, 'the seated fleet banks 10+ saucer bounties across ten seeds', `${banked}`)
    // #12350 re-measured: the cabinet's law reaches the dense ramp sooner
    // (the cap bites at wave 5, not 6), so field closure now takes a couple
    // of the banking seeds inside the window — measured 2 of ten. The dance
    // is dice-free and its survival floor is unchanged, so no candidate is
    // ever bought into a death; these are the FIELD's deaths, and the bound
    // sits two over the measured fleet. A dance that lost its floor prints
    // an order of magnitude more.
    ok(danceDeaths <= 4, 'the dance is not suicide — deaths across the banking seeds stay at field level (#12350 measured 2)', `${danceDeaths}`)
    console.log(`  ..   measured: banked=${banked} danceDeaths=${danceDeaths} (ten seeds x 2400 ticks)`)
    // The margin keeps its teeth: a hull that actually reaches you point-blank
    // with no steering out spends the panic reserve (verbatim #2001 pt4) —
    // the per-seat fate is the machine's dice (the clone's derived stream vs
    // the seat's own, #12350), so the law is pinned across seats: at least
    // one cornered seat buys the jump. The dance is not muzzle-buzzing.
    let bought = 0
    for (const sd of [11, 44, 55, 7, 2026, 4242, 31337, 99, 1234]) {
        const c = watchStep(kiteWorld(sd, { closing: true }))
        if (c && c.hyper === true) bought++
    }
    ok(bought >= 1, 'point-blank hull with no way out still buys the jump — the dance is not muzzle-buzzing', `${bought}/9 seats bought`)
    const rockTrap = makeRun(11, { width: 600, height: 800 })
    rockTrap.attract = false
    rockTrap.watching = true
    rockTrap.invulnUntil = 0
    rockTrap.saucers = []
    rockTrap.asteroids = [
        { x: rockTrap.ship.x + 60, y: rockTrap.ship.y, vx: -3, vy: 0, size: 40, vertices: [] },
        { x: rockTrap.ship.x - 60, y: rockTrap.ship.y, vx: 3, vy: 0, size: 40, vertices: [] },
        { x: rockTrap.ship.x, y: rockTrap.ship.y + 60, vx: 0, vy: -3, size: 40, vertices: [] },
        { x: rockTrap.ship.x, y: rockTrap.ship.y - 60, vx: 0, vy: 3, size: 40, vertices: [] },
    ]
    rockTrap.hyperReadyAt = rockTrap.tickN + 30 // cooled: no jump — watch the flee itself
    const rockFlee = watchStep(rockTrap)
    ok(rockFlee && rockFlee.fire === false, 'the rock-law flee is untouched — threats without a bounty never fire', JSON.stringify(rockFlee))
    // Incoming fire with the shooter alive: the pilot may answer on the dodge
    // (that IS kiting) but must survive the shot it drew.
    {
        const gs = kiteWorld(11, { bullet: true })
        let died = false
        for (let t = 0; t < 240 && !gs.over; t++) if (tickAsteroids(gs, watchStep(gs) || { left: false, right: false, thrust: false, fire: false }).died) died = true
        ok(!died, 'the shot it draws, the pilot outruns — incoming fire never banks a suicide', `over=${gs.over}`)
    }
}

// --------------------------------------------------------------- look polish ----
// #2001 part 3 — the machine's rocks JAG (docs/ART.md bar 1 + bar 5 "juice").
// Silhouette dice swing ±0.25 / ±0.2 / ±0.15 of nominal by size tier (bigger
// rock, coarser jag); every kill stamps a flash whose radius scales with what
// died; the hull is the arcade's notched wedge, drawn from a pinned table so
// the look and the pin cannot drift apart. The dark/blink gate is the sim half
// of the sprite↔state law the drawn ship honors.
console.log('look polish (#2001): jagged silhouettes, kill blooms, notched hull, dark window')
{
    const srcIndex = readFileSync('src/games/Asteroids/index.jsx', 'utf8')
    const tiers = [[40, 0.25], [20, 0.2], [10, 0.15]]
    for (const [size, jag] of tiers) {
        let minR = Infinity, maxR = -Infinity, thin = 0, n = 0
        for (let s = 1; s <= 8; s++) {
            const rand = seedRng(s * 104729 + size)
            for (let i = 0; i < 50; i++) {
                const a = makeAsteroid(rand, 10, 10, size, 600, 800)
                let vmin = Infinity, vmax = -Infinity
                for (const v of a.vertices) {
                    const rr = Math.hypot(v.x, v.y) / size
                    if (rr < vmin) vmin = rr
                    if (rr > vmax) vmax = rr
                }
                if (vmax - vmin < jag * 0.8) thin++ // expected per-rock span of 8-11 dice is ≈ jag×1.4+
                if (vmin < minR) minR = vmin
                if (vmax > maxR) maxR = vmax
                n++
            }
        }
        ok(maxR >= 1 + jag * 0.7 && minR <= 1 - jag * 0.7 && thin / n < 0.03,
            `rock silhouettes jag at size ${size} (±${jag} radius die, ${n} rocks)`,
            `min ${minR.toFixed(3)} max ${maxR.toFixed(3)} thin ${thin}/${n}`)
    }

    // Kill blooms: rock / saucer / ship each stamp one flash, sized by the kill.
    {
        const gs = makeRun(5, { width: 600, height: 800 })
        gs.attract = false
        gs.invulnUntil = 1e9
        gs.asteroids = [{ x: 300, y: 300, vx: 0, vy: 0, size: 40, vertices: [] }]
        gs.bullets = [{ x: 300, y: 300, vx: 0, vy: 0, life: 60 }]
        const ev = tickAsteroids(gs, null)
        ok(ev.smashed === 1 && ev.flash.length === 1 && ev.flash[0].r === 40 * 1.5,
            'a smashed rock blooms a flash sized by the rock', JSON.stringify(ev.flash))
    }
    {
        const gs = makeRun(5, { width: 600, height: 800 })
        gs.attract = false
        gs.invulnUntil = 1e9
        gs.asteroids = []
        gs.saucers = [{ big: true, x: 200, y: 200, vx: 0, vy: 0, phase: 0, amp: 0, cooldown: 999, life: 900 }]
        gs.bullets = [{ x: 200, y: 200, vx: 0, vy: 0, life: 60 }]
        const ev = tickAsteroids(gs, null)
        ok(ev.saucerKilled === 'big' && ev.flash.length === 1 && ev.flash[0].r === SAUCER_RADIUS.big * 1.8 && ev.flash[0].kind === 'saucer',
            'a downed saucer blooms wider than a rock, and the shell can find it by kind', JSON.stringify(ev.flash))
    }
    {
        const gs = makeRun(11, { width: 600, height: 800 })
        gs.attract = false
        gs.invulnUntil = 0
        gs.asteroids = [{ x: gs.ship.x, y: gs.ship.y, vx: 0, vy: 0, size: 40, vertices: [] }]
        const ev = tickAsteroids(gs, null)
        ok(ev.died && ev.flash.some(f => f.r === SHIP_SIZE * 2),
            'the ship death blooms its own flash', JSON.stringify(ev.flash))
    }

    // The notched wedge: nose forward, twin aft fins, notch cut into the back.
    {
        const fins = SHIP_HULL.filter(p => p[1] !== 0 && p[0] < 0)
        const notch = SHIP_HULL.filter(p => p[1] === 0 && p[0] < 0)
        ok(SHIP_HULL.length >= 4 && SHIP_HULL[0][0] > 0 &&
            fins.length === 2 && fins[0][0] === fins[1][0] && fins[0][1] === -fins[1][1] &&
            notch.length === 1 && notch[0][0] > fins[0][0],
            'the hull is the arcade wedge: nose, twin fins, thruster notch — not a triangle',
            JSON.stringify(SHIP_HULL))
        ok(/SHIP_HULL\.forEach/.test(srcIndex), 'the ship draws from the pinned hull table')
        ok(/f\.life \* 0\.45/.test(srcIndex) && /ctx\.arc\(f\.x, f\.y, f\.r/.test(srcIndex),
            'the shell paints the blooms as expanding fading rings')
    }

    // Dark-window law (sprite↔state, #2001 backlog item): death hides the ship
    // for exactly RESPAWN_DELAY ticks, then the blink grace follows — the drawn
    // ship's visibility gate honors all three hides in one expression.
    {
        const gs = makeRun(11, { width: 600, height: 800 })
        gs.attract = false
        gs.invulnUntil = 0
        gs.asteroids = [{ x: gs.ship.x, y: gs.ship.y, vx: 0, vy: 0, size: 40, vertices: [] }]
        const ev = tickAsteroids(gs, null)
        ok(ev.died && gs.respawnAt === gs.tickN + RESPAWN_DELAY,
            'death arms the dark window', `respawnAt=${gs.respawnAt} tick=${gs.tickN}`)
        let back = 0
        for (let i = 0; i < RESPAWN_DELAY + 5 && !back; i++) if (tickAsteroids(gs, null).respawn) back = i + 1
        ok(back === RESPAWN_DELAY, 'the dark window is exactly RESPAWN_DELAY ticks', `${back}`)
        ok(gs.invulnUntil === gs.tickN + INVULN_TICKS, 'the blink grace follows for exactly INVULN_TICKS',
            `inv=${gs.invulnUntil - gs.tickN}`)
        ok(/gs\.respawnAt < 0 && gs\.tickN >= gs\.hyperUntil && !invulnBlink/.test(srcIndex),
            'the drawn ship honors dark + blink + hyper-hide in one gate')
    }
}

// --------------------------------------- bounty popup & who-is-flying tell ----
// #3730 — a saucer kill banks the arcade's biggest money: 200/1000 — and the
// board shows nothing. A brief digit popup at the kill point, sized by the
// bounty, plus a ping layered on the boom at the saucer's own warble pitch.
// And nothing says whether the pilot or the machine is flying: an ON AUTO /
// MANUAL tell in the corner.
console.log('bounty digits + who-is-flying tell (#3730): the bounty pays visibly')
{
    const srcIndex = readFileSync('src/games/Asteroids/index.jsx', 'utf8')
    ok(/SAUCER_SCORE/.test(srcIndex), 'the shell reads the bounty table')
    ok(/const bloom = ev\.flash\.find\(f => f\.kind === 'saucer'\)/.test(srcIndex),
        'the popup finds the saucer bloom by kind, not by radius')
    ok(/bounties\.push\(\{ x: bloom\.x, y: bloom\.y - 6, text: `\+\$\{bounty\}`, life: 1, size: bounty >= 1000 \? 17 : 13 \}\)/.test(srcIndex),
        'the bounty digits pop at the kill point, sized by bounty')
    ok(/if \(ev\.saucerKilled\) \{[\s\S]*?audioController\.playTone\(size === 'small' \? 560 : 470/.test(srcIndex),
        'the kill layered a ping at the saucer\'s own warble pitch — inside the kill-only pay block (#12366: the crash never pings)')
    ok(/ctx\.arc\(21, py \+ 12, 3\.5/.test(srcIndex),
        'the who-is-flying pill has its own dot')
    ok(/const label = auto \? 'ON AUTO' : 'MANUAL'/.test(srcIndex),
        'the pill tells you who is flying')
    ok(/drawStrokeText\(ctx, b\.text, b\.x, b\.y/.test(srcIndex),
        'the digits actually draw')
}

// #12452 — the attract taglines strike whole: the stroke font is a partial
// grid (#7617) and five of its characters were never cut — "BIG SAUCERS FIRE
// BACK" struck as "IG SAUCERS FIRE ACK", "10,000" lost its X and comma,
// "SHIFT: HYPERSPACE JUMP" lost its colon and J. Every string the field
// strikes must spell itself; the attract list is the biggest block of letters
// on the field, so it leads the coverage pin.
console.log('the attract taglines strike whole (#12452)')
{
    const G = strokefont.STROKE_GLYPHS
    const drawn = [...INFO_MSGS, PRESS,
        'GAME OVER', 'FINAL SCORE 0', 'HIGH SCORE 0', 'PRESS ANY KEY TO PLAY AGAIN',
        'SCORE 0', 'TOP 0', 'WAVE 0', 'ON AUTO', 'MANUAL', '+0123456789']
    const missing = [...new Set(drawn.join('').toUpperCase())]
        .filter((ch) => ch !== ' ' && !G[ch])
    ok(missing.length === 0,
        'every struck string spells itself — no blank in the taglines, HUD or terminal', missing.join(''))
    for (const ch of ['B', 'X', 'J', ',', ':']) {
        ok(Array.isArray(G[ch]) && G[ch].length > 0,
            `the '${ch}' glyph is cut on the beam grid`)
    }
    // Draw-time only — the font must never ride the sim (no hash, no dice).
    ok(!/strokefont|STROKE_GLYPHS/.test(SIM),
        'the stroke font stays out of the sim — draw-time only, no hash')
}

// #12425 — vector shrapnel: every explosion throws spinning line fragments;
// four reads by what died, the ship's two-ring breakup the signature.
console.log('vector shrapnel: the four death reads')
{
    const srcIndex = readFileSync('src/games/Asteroids/index.jsx', 'utf8')
    const srcSim = readFileSync('src/games/Asteroids/sim.js', 'utf8')
    ok(/kind: 'ship'/.test(srcSim),
        'the ship death flash is tagged so the shell can tell the breakup from a rock bloom')
    ok(/for \(const f of ev\.flash\) \{\s*\n\s*if \(f\.kind === 'ship'\)[\s\S]{0,900}?ring < 2/.test(srcIndex),
        "the ship breakup is two rings of hull fragments — the machine's signature death read")
    ok(/f\.r >= 45 \? 2 : f\.r >= 22 \? 1 : 0/.test(srcIndex) && /\[4, 6, 9\]\[tier\]/.test(srcIndex),
        'rock shrapnel scales with the rock: small confetti, large starburst')
    ok(/f\.kind === 'saucer'[\s\S]{0,1400}?spin: spinDir \*/.test(srcIndex),
        "the saucer rim burst spins the disc's way, not at random")
    ok(/for \(const d of debris\) \{\s*\n\s*ctx\.save\(\)[\s\S]{0,400}?lineTo\(d\.len \/ 2, 0\)/.test(srcIndex),
        'the fragments draw as spinning line segments — shrapnel, not a puff')
}

// #12448 — the GAME OVER card reads on any field: the terminal block lays one
// dark plate behind the beams, sized to the widest terminal line, BEFORE the
// first beam is struck. The scout's live frame had "HIGH SCORE" half-hidden
// behind rock outlines; the plate is the backing that was missing.
console.log('the game-over card has a backing (#12448)')
{
    const srcIndex = readFileSync('src/games/Asteroids/index.jsx', 'utf8')
    const overBlock = (srcIndex.match(/if \(gs\.over\) \{[\s\S]*?\n            \}/) || [''])[0]
    ok(overBlock.length > 0, 'the terminal block is findable')
    ok(/ctx\.fillStyle = DIM/.test(overBlock),
        'the card backs itself with the field\'s own dim — one tint, not a new paint')
    ok(/Math\.max\(\.\.\.overLines\.map\(\(\[t, s\]\) => measureStrokeText\(t, s\)\)\)/.test(overBlock),
        'the plate spans the widest terminal line, plus pad')
    ok(/ctx\.fillRect\(gs\.width \/ 2 - plateW \/ 2, gs\.height \/ 2 - 42, plateW, 110\)/.test(overBlock),
        'the plate is centred on the card box — stable while the prompt blinks')
    ok(/fillRect[\s\S]{0,120}?beamText\('GAME OVER'/.test(overBlock),
        'the plate lands BEFORE the first beam — backing under the letters')
    // And the lines must SPELL themselves: the stroke font is a partial grid
    // (#7617) and "HIGH SCORE" shipped with its H missing — the line struck as
    // a blank before IG on every field, backing or not. Every character of the
    // four terminal strings must have a glyph.
    const terminal = ['GAME OVER', 'FINAL SCORE 0', 'HIGH SCORE 0', 'PRESS ANY KEY TO PLAY AGAIN']
    const missing = [...new Set(terminal.join('').toUpperCase())].filter((ch) => !STROKE_GLYPHS[ch])
    ok(missing.length === 0, 'the terminal lines can spell themselves — every character has a stroke glyph', missing.join(''))
}

// ------------------------------------------------------------------ mutants ----
if (process.argv.includes('--mutant') || process.argv.includes('--mutate')) {
    console.log('mutants (each MUST die)')
    const I = 'src/games/Asteroids/index.jsx'
    const S = 'src/games/Asteroids/sim.js'
    const F = 'src/games/Asteroids/strokefont.js'
    const MUTANTS = [
        ['human start ignores ?seed (pin removed)', I,
            `seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)`,
            `seed = Math.floor(Math.random() * 1000000)`],
        // #12452 — the B glyph deleted: the taglines strike with blanks again
        // and the coverage pin must die. The font path is inlined — #12451
        // binds it as F beside this array; no shared const to collide on.
        ['#12452 the B glyph is deleted (the taglines blank out)', 'src/games/Asteroids/strokefont.js',
            `    B: [[[0, 6], [0, 0], [2.8, 0], [4, 1.2], [4, 2.2], [2.9, 3.2], [0, 3.2]], [[0, 3.2], [3.1, 3.2], [4, 4.1], [4, 5.1], [3, 6], [0, 6]]],
`,
            ``],
        ['production report drops the seed', I,
            `exposeFeedbackState(() => ({
            tick: gs.tickN, score: gs.score, done: gs.over, seed: gs.seed, lives: gs.lives, wave: gs.wave,`,
            `exposeFeedbackState(() => ({
            tick: gs.tickN, score: gs.score, done: gs.over, lives: gs.lives, wave: gs.wave,`],
        ['rock shapes leave the stream', S,
            `const r = size * (1 - jag + rand() * jag * 2)`,
            `const r = size * (1 - jag + Math.random() * jag * 2)`],
        ['medium rocks score like large (table corrupted)', S,
            `size >= 30 ? 20 : size >= 20 ? 50 : 100`,
            `size >= 30 ? 20 : size >= 20 ? 20 : 100`],
        ['the ship cannot die (pre-port terminal theft)', S,
            `if (shipAlive(gs) && gs.tickN >= gs.invulnUntil && !gs.attract) {`,
            `if (false && shipAlive(gs) && gs.tickN >= gs.invulnUntil && !gs.attract) {`],
        ['the rammed rock survives (1979 collision law halved again)', S,
            `            rammed.hit = true
            addScore(gs, scoreForSize(rammed.size))`,
            `            rammed.hit = false`],
        ['restart keeps the score', S,
            `        tickN: 0,
        score: 0,`,
            `        tickN: 0,
        score: seed % 97,`],
        // #9496 gap 3 — the throb must tell sizes apart; the uniform warble is
        // the pre-fix bug, so re-planting it has to turn the pins red.
        ['the throb forgets sizes (one uniform warble for every saucer)', I,
            `audioController.playTone(s.big ? (t.hi ? 392 : 330) : (t.hi ? 659 : 554), 0.045, 'square', 0.05)`,
            `audioController.playTone(560, 0.045, 'square', 0.05)`],
        // b26 driver mutants — the seat itself.
        ['the driver is muted (watch coasts forever)', S,
            `input || (gs.watching ? watchStep(gs) : null)`,
            `input || null`],
        ['watch lingers into a fresh run (startRun keeps the seat)', I,
            `            setAttractUi(false)
            gs.watching = false // watch never lingers — a new run starts in your hands`,
            `            setAttractUi(false)`],
        ['held keys mute the driver (seat flag dropped from the gate)', I,
            `const input = gs.attract || gs.watching ? null : heldInput()`,
            `const input = gs.attract ? null : heldInput()`],
        ['terminal releases the watcher with a blip (racer rule broken)', I,
            `if (ev.over && !gs.attract && gs.watching) release(false)`,
            `if (ev.over && !gs.attract && gs.watching) release(true)`],
        ['rollout dodges too late (threat window collapsed to two ticks)', S,
            `if (ttc < 45 && ttc < tThreat)`,
            `if (ttc < 2 && ttc < tThreat)`],
        ['the driver\'s eye forgets the wrap (phantom distances at the seam)', S,
            `    while (d > span / 2) d -= span
    while (d < -span / 2) d += span`,
            `    while (d > span * 4) d -= span
    while (d < -span * 4) d += span`],
        ['the hold collapses to one tick (ties never turn the ship)', S,
            `const HOLD = 10`,
            `const HOLD = 1`],
        // #2001 saucer mutants — the alien's law.
        ['saucer bullets pay the base rock table (bonus law deleted)', S,
            `b.hostile ? SAUCER_ROCK_BONUS[b.owner][sizeTier(a.size)] : scoreForSize(a.size)`,
            `scoreForSize(a.size)`],
        ['the small saucer scores like the large (table corrupted)', S,
            `export const SAUCER_SCORE = { big: 200, small: 1000 }`,
            `export const SAUCER_SCORE = { big: 200, small: 200 }`],
        ['attract alarms open fire (spectators get killed)', S,
            `if (s.cooldown <= 0 && !gs.attract && shipAlive(gs)) {`,
            `if (s.cooldown <= 0 && shipAlive(gs)) {`],
        ['saucer fire passes through rocks (shared field deleted)', S,
            `            const dist = Math.sqrt(dx * dx + dy * dy)
            if (dist < a.size) {`,
            `            const dist = Math.sqrt(dx * dx + dy * dy)
            if (dist < a.size && !b.hostile) {`],
        ['the saucer hull can be flown through (no body kill)', S,
            `if (Math.sqrt(dx * dx + dy * dy) < SAUCER_RADIUS[s.big ? 'big' : 'small'] + SHIP_SIZE * 0.4) {
                killShip(gs, ev)`,
            `if (Math.sqrt(dx * dx + dy * dy) < -1) {
                killShip(gs, ev)`],
        ['heartbeat frozen (ladder flattened to one tempo)', I,
            `const beat = Math.max(22, 14 + gs.asteroids.length * 14)`,
            `const beat = Math.max(22, 14 + gs.asteroids.length * 0)`],
        // #2001 / #12331 hyperspace mutants — the panic button's law.
        ['the jump dice leave the stream (hyperspace unseeded)', S,
            `                        x = HYPER_EDGE + rnd(gs) * (gs.width - HYPER_EDGE * 2)
                        y = HYPER_EDGE + rnd(gs) * (gs.height - HYPER_EDGE * 2)`,
            `                        x = HYPER_EDGE + Math.random() * (gs.width - HYPER_EDGE * 2)
                        y = HYPER_EDGE + Math.random() * (gs.height - HYPER_EDGE * 2)`],
        ['arrival mercy returns (grace re-armed over the machine law)', S,
            `                    gs.hyperUntil = gs.tickN + HYPER_BLINK`,
            `                    gs.hyperUntil = gs.tickN + HYPER_BLINK
                    gs.invulnUntil = gs.tickN + 45`],
        ['the gamble never fails (the fail dice deleted)', S,
            `                if (roll >= HYPER_FAIL_AT || crowd < gs.asteroids.length) {`,
            `                if (false) {`],
        ['the crowd term is gone (a busy field jumps as safe as an empty one)', S,
            `                if (roll >= HYPER_FAIL_AT || crowd < gs.asteroids.length) {`,
            `                if (roll >= HYPER_FAIL_AT) {`],
        ['the panic button has no cooldown (spam teleport)', S,
            `if (act.hyper && gs.tickN >= gs.hyperReadyAt) {`,
            `if (act.hyper) {`],
        // #2001 look-polish mutants — the jag and the juice.
        ['rocks smooth back to circles (jag deleted)', S,
            `const r = size * (1 - jag + rand() * jag * 2)`,
            `const r = size * (0.98 + rand() * 0.04)`],
        ['the kill bloom never stamps (flash deleted)', S,
            `ev.flash.push({ x: a.x, y: a.y, r: a.size * 1.5 }) // #2001 — flash scales with the rock`,
            `// flash deleted`],
        ['the hull loses its notch (plain triangle again)', S,
            `    [-SHIP_SIZE * 0.15, 0],`,
            `    [-SHIP_SIZE * 0.45, 0],`],
        // #2001 pt4 panic-reserve mutants — the ace's discipline.
        ['the driver never panics (reserve welded shut — doomed ships steer into death)', S,
            `    if (bestV < WATCH_HORIZON * 10000 - 5000 &&
        gs.tickN >= gs.hyperReadyAt && gs.tickN >= gs.hyperUntil) {`,
            `    if (false &&
        gs.tickN >= gs.hyperReadyAt && gs.tickN >= gs.hyperUntil) {`],
        ['hyperspace on cooldown expiry (transport abuse — discipline deleted)', S,
            `    if (bestV < WATCH_HORIZON * 10000 - 5000 &&
        gs.tickN >= gs.hyperReadyAt && gs.tickN >= gs.hyperUntil) {
        const panic = { left: false, right: false, thrust: false, fire: false, hyper: true }
        const v = rollout(gs, panic)
        if (v > bestV) { bestV = v; best = panic }
    }`,
            `    if (gs.tickN >= gs.hyperReadyAt && gs.tickN >= gs.hyperUntil) {
        best = { left: false, right: false, thrust: false, fire: false, hyper: true }
    }`],
        ['#3553 learning deleted — small UFO locks back to the ±0.15 floor', S,
            `ang += (rnd(gs) - 0.5) * saucerAimWidth(s, gs.score) // #3553: eases wide→dead-on with age; #12372: born accurate past the score gate`,
            `ang += (rnd(gs) - 0.5) * SAUCER_AIM.floor`],
        ['#3553 ease never reaches the floor', S,
            `const k = age >= SAUCER_AIM.learn ? 0 : 1 - age / SAUCER_AIM.learn`,
            `const k = 1 - age / (SAUCER_AIM.learn * 2)`],
        // #3706 kiting-dance mutants — the bounty and the margin must both pay.
        ['#3706 bounty docked again — the rollout stops paying saucer kills', S,
            `if (ev.saucerKilled) bounty += SAUCER_SCORE[ev.saucerKilled] * 1.2`,
            `if (ev.saucerKilled) bounty += 0`],
        ['#3706 hull flees at the old 75 — the dance margin is gone', S,
            `if (ttc < HULL_DANCE_TTC && ttc < tThreat)`,
            `if (ttc < 75 && ttc < tThreat)`],
        ['the bounty pays invisibly (popup never pushed)', I,
            `bounties.push({ x: bloom.x, y: bloom.y - 6, text: \`+\${bounty}\`, life: 1, size: bounty >= 1000 ? 17 : 13 })`,
            `// popup deleted`],
        ['the who-is-flying tell is gone (pill dropped)', I,
            `const label = auto ? 'ON AUTO' : 'MANUAL'`,
            `const label = auto ? 'FLYING' : 'STUCK'`],
        // #3568 tell mutants — the curve must stay visible and audible.
        ['the tell never warms (the curve goes invisible again)', S,
            `export function saucerTell(s, score) {
    if (s.big) return 0
    if (score >= SAUCER_SCORE_GATE) return 1
    return Math.min(1, (SAUCER_LIFE - s.life) / SAUCER_AIM.learn)
}`,
            `export function saucerTell(s, score) {
    return 0
}`],
        ['the tell lies (every saucer arrives veteran)', S,
            `export function saucerTell(s, score) {
    if (s.big) return 0
    if (score >= SAUCER_SCORE_GATE) return 1
    return Math.min(1, (SAUCER_LIFE - s.life) / SAUCER_AIM.learn)
}`,
            `export function saucerTell(s, score) {
    return 1
}`],
        // #12372 score-gated threat-curve mutants — all legs must stay: the
        // accuracy gate, the sniper's frame-one tell, the large saucer's random
        // fire, and the score curve on the arrival size.
        ['#12372 the score gate deleted — the small saucer never turns accurate', S,
            `if (score >= SAUCER_SCORE_GATE) return SAUCER_AIM.accurate`,
            `if (score >= SAUCER_SCORE_GATE * 2) return SAUCER_AIM.accurate`],
        ['#12372 the sniper’s tell goes cold (the frame-one heat deleted)', S,
            `if (score >= SAUCER_SCORE_GATE) return 1`,
            `if (score >= SAUCER_SCORE_GATE) return 0`],
        ['#12372 the large saucer keeps its aim (random fire deleted)', S,
            `ang = rnd(gs) * Math.PI * 2 // #12372: the large saucer fires RANDOMLY — the machine's law, never aimed`,
            `ang = Math.atan2(gs.ship.y - s.y, gs.ship.x - s.x)`],
        ['#12372 the size mix goes flat again (the score curve deleted)', S,
            `const big = rnd(gs) >= saucerSmallChance(gs.score) // #12372: the small saucer's share of alarms grows with the score`,
            `const big = rnd(gs) < 0.5`],
        ['the shot pitch ignores maturity (the audible tell is deleted)', I,
            `SAUCER_TELL_PITCH.base + ev.saucerShot.m * SAUCER_TELL_PITCH.climb`,
            `SAUCER_TELL_PITCH.base`],
        // #12350 wave-law mutants — the cabinet's opening AND its ramp must
        // both stay: one reverts the whole law, one keeps the 4-rock opening
        // and halves the ramp only, so each pin is proved to have teeth.
        ['the wave law reverts to the port baseline (6 rocks, +1 per wave)', S,
            `const count = Math.min(2 + 2 * wave, 11)`,
            `const count = Math.min(5 + wave, 11)`],
        ['the wave ramp halves to +1 (the 4-rock opening intact)', S,
            `const count = Math.min(2 + 2 * wave, 11)`,
            `const count = Math.min(3 + wave, 11)`],
        // #12366 shared-field mutants — the field's law must stay: the hull
        // dies on the rock, the rock survives, and the bounty stays the gun's.
        ['#12366 the saucer flies through rocks (shared field deleted)', S,
            `            if (Math.sqrt(dx * dx + dy * dy) < r + a.size) {`,
            `            if (Math.sqrt(dx * dx + dy * dy) < -1) {`],
        ['#12366 the crash pays the bounty (the field collects what the gun earned)', S,
            `                ev.saucerCrashed = s.big ? 'big' : 'small'`,
            `                ev.saucerCrashed = s.big ? 'big' : 'small'
                addScore(gs, SAUCER_SCORE[s.big ? 'big' : 'small'])`],
        ['#12366 the crash breaks the rock too (the record over-read)', S,
            `            if (Math.sqrt(dx * dx + dy * dy) < r + a.size) {
                s.dead = true`,
            `            if (Math.sqrt(dx * dx + dy * dy) < r + a.size) {
                s.dead = true
                a.hit = true`],
        ['#12366 the field pays the bounty visibly (the crash pops the digits)', I,
            `                if (ev.saucerKilled) {`,
            `                if (true) {`],
        // #12425 vector-shrapnel mutants — the four death reads must stay.
        ['#12425 the ship flash loses its tag (breakup indistinguishable from a rock bloom)', S,
            `r: SHIP_SIZE * 2, kind: 'ship' })`,
            `r: SHIP_SIZE * 2 })`],
        ['#12425 the shrapnel never flies (loop deleted)', I,
            `            for (const f of ev.flash) {
                if (f.kind === 'ship') {`,
            `            if (false) {
                if (f.kind === 'ship') {`],
        ['#12425 the ship breakup collapses to one ring (the signature lost)', I,
            `for (let ring = 0; ring < 2; ring++) {`,
            `for (let ring = 0; ring < 1; ring++) {`],
        ['#12425 rock shrapnel stops scaling (one burst for every rock)', I,
            `const n = [4, 6, 9][tier]`,
            `const n = [6, 6, 6][tier]`],
        ['#12425 the saucer rim spins at random (the disc read lost)', I,
            `spin: spinDir * (0.2 + jr() * 0.22),`,
            `spin: (jr() - 0.5) * 0.38,`],
        ['#12425 the fragments draw as dots (the shrapnel renderer puffed)', I,
            `ctx.lineTo(d.len / 2, 0)`,
            `ctx.arc(0, 0, 1, 0, Math.PI * 2)`],
        // #12448 — the card's backing: strip the plate and the terminal lines go
        // back to competing with the drifting field (the #12448 pins must die).
        ['#12448 the game-over card loses its backing (the plate deleted)', I,
            `ctx.fillStyle = DIM
                ctx.fillRect(gs.width / 2 - plateW / 2, gs.height / 2 - 42, plateW, 110)`,
            `ctx.fillStyle = DIM`],
        // #12448 — the font must keep the H: without it "HIGH SCORE" strikes as
        // a blank before IG on every field, backing or not.
        ['#12448 the stroke font forgets the H (HIGH SCORE reads as a blank)', F,
            `    H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],`,
            ``],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { ok(false, `mutant anchor: ${name}`, `missing: ${from}`); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, ['scripts/asteroidscheck.mjs'], { encoding: 'utf8', env: { ...process.env, ASTEROID_SWEEP: 'fast' } })
        if (res.status !== 0) { died++; ok(true, `mutant dies: ${name}`) }
        else { ok(false, `mutant dies: ${name}`, 'child passed despite the bug') }
        pull(file)
    }
    ok(died === MUTANTS.length, `all ${MUTANTS.length} mutants die`, `${died}/${MUTANTS.length}`)
}

console.log(`\n${passes} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)
