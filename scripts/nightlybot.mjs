// nightlybot.mjs — #1040: every contract game plays a full run each night.
//
// The forge ships games; nothing played them END TO END unattended. A level
// that boots its contract in 600 scripted ticks (contractcheck) can still
// softlock on tick 4000, and nobody is awake to see it. This runner sits at
// the same window.__game contract, but instead of proving the plumbing it
// PLAYS: seeded, stepped, headless, every registered contract game, until the
// run is done — then judges the run by invariants, not by score.
//
// Per game:
//   boot (hook exists, zero page errors) · reset(seed) at tick 0 ·
//   seeded pad policy until state.done or the tick cap ·
//   INVARIANTS: tick advances every step (except the terminal step) · the run
//   finishes, or the sim froze (hash invariant at the cap = softlock; still
//   moving at the cap = endurance, a warning) · zero page errors.
//   Warnings, never verdicts: seed echo (engines fold seeds), score drops.
//
// Reproducibility: the policy is a pure mulberry32 chain of the seed, so a
// failure line carries the seed and the exact repro command:
//   NIGHTLY_ONLY=<id> NIGHTLY_SEED=<seed> node scripts/nightlybot.mjs
//
// Outputs:
//   /tmp/forge/nightly.json          always (local artifact)
//   NIGHTLY_PUSH=1                   -> jalfern/forge-telemetry nightly.json
//                                      (same anonymous CDN pipe as board.json)
//   NIGHTLY_FILE=1                  -> file one QA issue per NEW hard failure
//                                      (deduped against open `QA — <id>: nightly`
//                                      issues; only the launchd job sets this)
//   --selftest                      -> pure core vs fixtures, no browser
//
// The nightly launchd job (scripts/com.jalfern.nightly-bot.plist) starts its
// OWN dev server on :5199 (lane dev servers on 5173 must not collide), runs
// this, pushes, files, and leaves the arcade untouched.
//
// Fail it once by hand: `NIGHTLY_MUTATE=stuck node scripts/nightlybot.mjs` swallows the
// softlock gate — any frozen run flips red→green, proving the gate is load-bearing.
// `NIGHTLY_MUTATE=squatter` does the same for the :5199 ownership proof (#1355): the bot
// plays against whatever squats its port again, which is exactly how #1312 filed 37
// bogus issues in 48 seconds against an orphan vite.

import { spawn } from 'node:child_process'
import { writeFileSync, readFileSync, unlinkSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { launch, relayNoise } from './lib/harness.mjs'
import { scrub } from './lib/scrub.mjs'
import { rosterSyncProblems } from './lib/rostersync.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = 'repos/jalfern/forge-telemetry'
const CDN = 'https://raw.githubusercontent.com/jalfern/forge-telemetry/main/nightly.json'

// The contract roster. scripts/lib/rostersync.mjs pins this set AND order
// against contractcheck's roster (scripts/lib/contractGames.mjs) — at PR time
// (the `static` job) as well as nightly — so the two cannot drift silently (#2806).
// cap = world ticks a run gets before it is called unfinished. Defaults are
// generous (150 s of world time); games listed here override when a full
// credit-free run legitimately needs longer.
export const GAMES = [
    { id: 'lunar-lander', path: '/lunar-lander' },
    { id: 'tempest', path: '/tempest' },
    { id: 'arkanoid', path: '/arkanoid' },
    { id: 'galaga', path: '/galaga' },
    { id: 'dig-dug', path: '/dig-dug' },
    { id: 'missile-battle', path: '/missile-battle' },
    { id: 'spy-hunter', path: '/spy-hunter' },
    { id: 'paperboy', path: '/paperboy' },
    { id: 'blob-battle', path: '/blob-battle' },
    { id: 'tetris', path: '/tetris' },
    { id: 'boulder-dash', path: '/boulder-dash' },
    { id: 'bubble-bobble', path: '/bubble-bobble' },
    { id: 'ice-climber', path: '/ice-climber' },
    { id: 'joust', path: '/joust' },
    { id: 'karateka', path: '/karateka' },
    { id: 'qbert', path: '/qbert' },
    { id: 'comet-drift', path: '/comet-drift' },
    { id: 'comet-drift-hd', path: '/comet-drift-hd' },
    { id: 'lemmings', path: '/lemmings' },
    { id: 'sonar', path: '/sonar' },
    { id: 'polarity', path: '/polarity' },
    { id: 'outpost', path: '/outpost' },
    { id: 'dogfight', path: '/dogfight' },
    { id: 'smash-tv', path: '/smash-tv' },
    { id: 'beezee', path: '/beezee' },
    { id: 'metroid', path: '/metroid' },
    { id: 'momentum', path: '/momentum' },
    { id: 'magic-carpet', path: '/magic-carpet' },
    { id: 'gauntlet', path: '/gauntlet' },
    { id: 'emberwood', path: '/emberwood' },
    { id: 'tidebell', path: '/tidebell' }, // #9864
    { id: 'garden-guard', path: '/garden-guard' },
    { id: 'homebody', path: '/homebody' },
    { id: 'frogger', path: '/frogger' }, // #1986 b25 grew contractGames; the soak roster missed it
    { id: 'asteroids', path: '/asteroids' }, // #2000 b26 missed it too — nightly roster check reddened main
    { id: 'donkeykong', path: '/donkeykong' }, // #1637 b27 joins with its contractGames entry — never grow one list without the other (#1525)
    { id: 'iron-ring', path: '/iron-ring' },
    { id: 'viper-pit', path: '/viper-pit' },
    { id: 'britannia', path: '/britannia' },
    { id: 'pick-rush', path: '/pick-rush' },
    { id: 'stomptown', path: '/stomptown' }, // #3105-era shelf; contractGames grew, soak roster missed it (#1525)
    { id: 'tidy-bot', path: '/tidy-bot' },
    { id: 'robot-lab', path: '/robot-lab' },
    { id: 'floor-boss', path: '/floor-boss' },
    { id: 'short-order-shout', path: '/short-order-shout' },
    { id: 'rally-co-driver', path: '/rally-co-driver' },
    { id: 'gravel-yard', path: '/gravel-yard' },
    { id: 'talk-me-down', path: '/talk-me-down' },
    { id: 'fire-crew', path: '/fire-crew' },
    { id: 'invaders', path: '/invaders' }, // SEEDPIN b13 (#1494) grew contractGames; the soak roster missed it (#1525)
    { id: 'adventure', path: '/adventure' }, // #1568: append at the same position as contractGames — boredomcheck compares ORDERS
    { id: 'bomb-defuse', path: '/bomb-defuse' }, // #1800: same index as contractGames
    { id: 'contra', path: '/contra' }, // #2796 grew contractGames; the soak roster missed it — nightly run 44762398189 reddened main (#1525 law: never grow one list without the other)
    { id: 'double-dragon', path: '/double-dragon' }, // #2807: join BOTH lists at once (#1525)
    { id: 'r-type', path: '/r-type' }, // #2808: join BOTH lists at once (#1525)
    { id: 'pinball', path: '/pinball' }, // #3103 grew contractGames; the soak roster missed it — nightly run 45450160001 reddened main (#1525 law: never grow one list without the other)
    { id: 'tidal-rush', path: '/tidal-rush' }, // #3104 — same miss (#1525)
    { id: 'grind-city', path: '/grind-city' }, // #3106 — same miss (#1525)
    { id: 'skyward', path: '/skyward' }, // #3105 — same miss (#1525)
    { id: 'marble-rush', path: '/marble-rush' }, // #3107 grew contractGames; same miss, same law (#1525)
    { id: 'skyhook-salvage', path: '/skyhook-salvage' }, // #6184 grew contractGames; the soak roster missed it — nightly run 48896822232 reddened main (#1525 law: never grow one list without the other)
    { id: 'pitfall', path: '/pitfall' }, // #4894 grew contractGames; the soak roster missed it — nightly run 47536631036 reddened main (#1525 law: never grow one list without the other)
    { id: 'hexwardens', path: '/hexwardens' }, // #6206 grew contractGames; same miss, same law (#1525)
    { id: 'prince-of-persia-ex', path: '/prince-of-persia-ex' }, // #7243: the EX fork joins the soak at the same seat (#1568)
    { id: 'weakness-wheel', path: '/weakness-wheel' }, // #7414: slice 1 joins the soak at the same seat (#1568, #2806)
    { id: 'capsule-chain', path: '/capsule-chain' }, // #7418: slice 1 joins the soak at the same seat (#1568, #2806)
    { id: 'whip-candle', path: '/whip-candle' }, // #7415: slice 1 joins the soak at the same seat (#1568, #2806)
    { id: 'blue-blur', path: '/blue-blur' }, // #7416: same seat as contractGames (#1568)
    { id: 'era-hop', path: '/era-hop' }, // #7422: slice 1 joins the soak at the same seat (#1568, #2806)
    { id: 'smiley-wall', path: '/smiley-wall' }, // #7420: same seat as contractGames (#1568)
    { id: 'big-loop', path: '/big-loop' }, // #7421: same seat as contractGames (#1568)
    { id: 'save-the-families', path: '/save-the-families' }, // #7419: twin-stick horde, slice 1 — one room, two verbs
    { id: 'lean-machine', path: '/lean-machine' }, // #7424: same seat as contractGames (#1568)
    { id: 'armor-optional', path: '/armor-optional' }, // #7417: slice 1 joins the soak at the same seat (#1568, #2806)
    { id: 'crater-hop', path: '/crater-hop' }, // #7423: same seat as contractGames (#1568)
    { id: 'sandstorm-sortie', path: '/sandstorm-sortie' }, // #7428: slice 1 joins the soak at the same seat (#1568, #2806)
    { id: 'toybox-gp', path: '/toybox-gp' }, // #7425: slice 1 joins the soak at the same seat (#1568)
    { id: 'chain-reaction', path: '/chain-reaction' }, // #7426: same seat as contractGames (#1568)
    { id: 'autobattle', path: '/autobattle' }, // #7427: same seat as contractGames (#1568)
    { id: 'inklet', path: '/inklet' }, // #9714: same seat as contractGames (#1568, #2806)
    { id: 'four-halls', path: '/four-halls' }, // #9784: same seat as contractGames (#1568, #2806)
]
const CAP = 9000
// #7336: the boot wait per attempt. One attempt times out -> reload and wait
// again before a boot is a defect; see play().
const BOOT_MS = 20000

export function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

export const nightlySeed = (dateStr) => dateStr.replace(/-/g, '') * 1

// One pad per tick, pure in (seed, i). Movement most of the time, fire in
// bursts, rare idle ticks; pointer titles sweep the canvas.
export function padFor(seed, i, { buttons = [], pointer = false }) {
    const rng = mulberry32((seed ^ Math.imul(i + 1, 0x9E3779B1)) >>> 0)
    const r = rng()
    if (pointer) {
        const nr = rng()
        return {
            pointer: {
                x: 0.08 + 0.84 * rng(),
                y: 0.10 + 0.8 * rng(),
                down: nr < 0.25,
            },
            a: buttons.includes('a') && nr > 0.8,
        }
    }
    const pad = {}
    if (r < 0.24) pad.left = true
    else if (r < 0.48) pad.right = true
    else if (r < 0.60) pad.up = true
    else if (r < 0.70) pad.down = true
    if (buttons.includes('a') && rng() < 0.18) pad.a = true
    if (buttons.includes('b') && rng() < 0.10) pad.b = true
    return pad
}

// Verdict for one finished run. A cap-reached run is only a SOFTLOCK when the
// sim has also frozen (tail hash invariant); a cap-reached run that is still
// moving is endurance — the bot just never failed, which is not a defect.
// Seed echo is a warning: engines legitimately consume seeds (Lemmings picks
// levels by seed, Gauntlet folds seeds into a 97-slot rng space); the
// determinism contract (same seed → same run) is what contractcheck pins.
export function verdict(run, cap) {
    const flags = []
    const warnings = []
    if (run.bootError) flags.push(`boot: ${run.bootError}`)
    if (run.bootRetryMs) warnings.push(`boot: first attempt stalled past ${BOOT_MS / 1000}s; the retry booted (${run.bootRetryMs}ms total) — load stall, not a defect (#7336)`)
    if (run.pageErrors > 0) flags.push(`${run.pageErrors} page error(s): ${run.errorDetail || ''}`)
    if (run.zeroTick !== 0) flags.push(`reset(seed) started at tick ${run.zeroTick}, expected 0`)
    if (run.seedOut !== run.seed) warnings.push(`state.seed=${run.seedOut} != requested seed ${run.seed} (seed folded by the engine?)`)
    if (run.ticksStalled) flags.push(`tick did not advance on step ${run.ticksStalled}`)
    if (!run.done && run.ticks >= cap) {
        if (run.stuck) flags.push(`softlock: frozen at tick ${run.ticks} (hash invariant over last ${run.stuckSpan} steps), score ${run.score}`)
        else warnings.push(`endurance: no done within ${cap} ticks but the sim kept moving (score ${run.score})`)
    }
    if (run.scoreDrops > 0) warnings.push(`score dropped ${run.scoreDrops}x (min ${run.scoreMin})`)
    return { pass: flags.length === 0, flags, warnings }
}

// Failures to file: one issue per game per reason-shape (digits masked, so the
// same defect at different ticks/scores is one issue), deduped against the
// titles of already-open QA-nightly issues for that game. The shape is what
// goes INTO the title (same truncation both sides), so dedup is stable across
// nights — truncating the raw reason would make "tick 9000" and "tick 9100"
// differ after the cut and re-file every night.
export function failureShape(reason) {
    return reason.replace(/\d+/g, '#').slice(0, 72)
}
export function planFilings(results, openTitles) {
    const out = []
    for (const g of results) {
        if (g.pass) continue
        const reason = g.flags[0] || 'failed'
        const shape = failureShape(reason)
        if (openTitles.some(t => t.startsWith(`QA \u2014 ${g.id}: nightly ${shape}`))) continue
        out.push({ id: g.id, seed: g.seed, reason, shape })
    }
    return out
}

// ---------- port ownership (#1355) ----------
//
// The bot owns :5199 — but owning a port number is not the same as knowing the
// server answering it is yours. #1312: an orphan vite squatted :5199, strictPort
// killed our spawn, waitDev happily got 200s from the stranger, and 37 per-game
// issues filed in 48 s. Two proofs, one pure classifier:
//   pre  — anything already LISTENing before we spawn is a squatter by definition
//          (our strictPort bind would die silently while the stranger answers).
//   post — after waitDev, lsof names the answering PID; walking its ancestors must
//          reach the detached `npm run dev` leader we spawned (vite is its
//          grandchild, so ancestry, not equality). A chain that cannot is foreign.
// `prePid` is the PID heard before spawn (null = port free); `chain` is the
// answering PID followed by its ancestors (empty = nothing listening); `childPid`
// is the PID we spawned. `mutate === 'squatter'` swallows the verdict — the
// standing mutant that proves the gate is load-bearing.
export function classifyPort(prePid, chain, childPid, mutate) {
    if (mutate === 'squatter') return { state: 'port-ok', pid: null }
    if (prePid != null) return { state: 'squatted', pid: prePid }
    if (!chain || chain.length === 0) return { state: 'foreign-pid', pid: null }
    if (chain.includes(childPid)) return { state: 'port-ok', pid: chain[0] }
    return { state: 'foreign-pid', pid: chain[0] }
}

// #1799 — but a crashed run leaks OUR OWN server onto our own port: the bot is
// SIGKILLed (watchdog) or the waitDev path once killed only the npm leader and
// orphaned the vite grandchild; the next night aborts on its own wreckage. A
// `detached` spawn puts every process it ever made in one group whose pgid is
// the leader pid, and a pgid cannot be recycled while any member lives — so a
// LISTENing socket whose pgid equals the pidfile's leader PROVES the squatter
// is our leak, and the run reclaims the port instead of aborting. No pidfile,
// or a foreign pgid, is still a squatter: the #1312 gate stays load-bearing.
export function classifyStale(prePid, chain, pgid, rec, mutate) {
    if (mutate === 'squatter') return { state: 'port-ok', pid: null }
    if (prePid == null) return { state: 'port-free', pid: null }
    if (rec && Number.isFinite(rec.leader) &&
        (pgid === rec.leader || (chain || []).includes(rec.leader))) {
        return { state: 'reclaim', pid: prePid, leader: rec.leader }
    }
    return { state: 'squatted', pid: prePid }
}

// #2344 — the pidfile proves OURS; a dead group leader plus our own launch
// signature proves ABANDONED WRECKAGE from our own ecosystem, and on OUR port
// that is reclaimable without a pidfile. All three must hold at once:
//   1. it answers on OUR port (startDev only ever consults this on PORT),
//   2. the listener's own argv is our launch signature — `node <repo>/node_modules/
//      .bin/vite --port <PORT> --strictPort`, emitted only by this bot's spawn path
//      (lanes live on 5173/5178/…, never 5199),
//   3. whoever launched it is GONE, so no live session owns it. There are two ways
//      that shows up: the group leader is DEAD (#2344), or — #5117 — the leader is
//      ALIVE but reparented to init (ppid 1). A `detached` spawn makes the npm
//      wrapper its own group leader; while the launching nightly lives, that leader's
//      parent is the bot's pid (never 1), and on a clean stop its group-kill frees
//      the port. When the bot instead exits without its group-kill landing (watchdog
//      SIGKILL, or a stop that removed the pidfile before the reap completed), the
//      leader survives but is reparented to launchd — a live process, but abandoned:
//      no session owns it. Both shapes are our own wreckage on OUR port under OUR
//      signature; reclaim them. A leader still hosted by a live session (ppid ≠ 1)
//      is a stranger a running session owns — it stays a squatter and the run aborts
//      and pings a human, exactly as before.
// A wrong reap still cannot file bogus per-game issues: the #1355 stage-2 ancestry
// proof must pass before any game is played, and a reap whose rebind fails aborts
// like any squatter night.
export function classifyOrphan(prePid, listenerArgv, pgid, leaderAlive, leaderOrphaned, port, mutate) {
    if (mutate === 'squatter') return { state: 'port-ok', pid: null }
    if (pgid == null) return { state: 'squatted', pid: prePid }
    // alive under a live session → stranger; dead OR reparented-to-init → abandoned.
    if (leaderAlive && !leaderOrphaned) return { state: 'squatted', pid: prePid }
    const sig = new RegExp(`^node [^ ]*node_modules/\\.bin/vite --port ${port} --strictPort\\b`)
    if (!sig.test(listenerArgv || '')) return { state: 'squatted', pid: prePid }
    return { state: 'reclaim-orphan', pid: prePid, pgid }
}

// One infra issue per squatter condition, never per-game. Digits are masked on
// both sides (same shape math as failureShape), so pid churn night-to-night — or
// a re-spawned squatter with a new pid — does not re-file.
export const squatterTitle = (port, pid) => `nightly-bot: :${port} is squatted by pid ${pid}`
export function planInfraFiling(squatter, openTitles) {
    const shape = failureShape(squatterTitle(squatter.port, squatter.pid))
    if (openTitles.some(t => failureShape(t) === shape)) return null
    return { title: squatterTitle(squatter.port, squatter.pid), shape }
}

// #2344 — a squat alarm expires with the squat: any completed (non-aborted,
// non-mutated) run bound OUR port and passed the #1355 stage-2 proof, which
// disproves every still-open `:port is squatted` issue. Without this the alarm
// outlives its own root cause and the board reads a healed port as haunted.
export function planSquatterCloses(openIssues) {
    return (openIssues || [])
        .filter(i => /^nightly-bot: :\d+ is squatted by pid \d+$/.test(i.title || ''))
        .map(i => i.number)
}

// Consecutive fully-green runs. #1040's Done line is "3 nights unattended":
// the third green night closes the issue itself (see soakClose), so no human
// has to remember the soak ended.
export function nextGreenStreak(prev, allPassed) {
    return allPassed ? (prev?.greenStreak || 0) + 1 : 0
}

// Streaks: previous nightly.json's streak map + today's outcomes.
export function updateStreaks(prev, results) {
    const out = {}
    for (const g of results) {
        const was = prev?.games?.find?.(p => p.id === g.id)?.failStreak || 0
        out[g.id] = g.pass ? 0 : was + 1
    }
    return out
}

// ---------- selftest ----------

async function selftest() {
    let pass = 0, fail = 0
    const ok = (cond, msg) => {
        if (cond) { pass++; console.log(`ok   ${msg}`) }
        else { fail++; console.log(`FAIL ${msg}`) }
    }
    const a = mulberry32(7), b = mulberry32(7)
    ok(a() === b() && a() === b(), 'mulberry32 is deterministic per seed')
    ok(mulberry32(7)() !== mulberry32(8)(), 'different seeds diverge')
    ok(nightlySeed('2026-10-25') === 20261025, 'nightly seed derives from the date')
    const padA = padFor(5, 100, { buttons: ['a', 'b'] })
    const padB = padFor(5, 100, { buttons: ['a', 'b'] })
    ok(JSON.stringify(padA) === JSON.stringify(padB), 'padFor is pure in (seed, i)')
    ok(Array.from({ length: 300 }, (_, i) => padFor(5, i, { buttons: [] })).every(p => !('a' in p) && !('b' in p)),
        'a title whose meta has no buttons never receives a/b pads')
    const pp = padFor(5, 3, { pointer: true })
    ok(pp.pointer && pp.pointer.x >= 0 && pp.pointer.x <= 1 && pp.pointer.y >= 0 && pp.pointer.y <= 1,
        'pointer pads sweep inside the canvas')
    const good = { seed: 7, seedOut: 7, zeroTick: 0, ticks: 500, done: true, pageErrors: 0, ticksStalled: 0, score: 100, scoreDrops: 0, scoreMin: 0, stuck: false, stuckSpan: 30 }
    ok(verdict(good, CAP).pass, 'a finished clean run passes')
    ok(verdict({ ...good, done: false, ticks: CAP, stuck: true }, CAP).flags.some(f => /softlock/.test(f)), 'a frozen cap-reached run is a softlock')
    ok(verdict({ ...good, done: false, ticks: CAP, stuck: false }, CAP).pass &&
        verdict({ ...good, done: false, ticks: CAP, stuck: false }, CAP).warnings.some(w => /endurance/.test(w)),
        'a cap-reached run that kept moving is endurance, not a verdict')
    ok(verdict({ ...good, pageErrors: 2 }, CAP).pass === false, 'page errors fail the run')
    ok(verdict({ ...good, ticksStalled: 42 }, CAP).flags.some(f => /tick did not advance/.test(f)), 'a stalled tick is caught')
    ok(verdict({ ...good, seedOut: 9 }, CAP).pass && verdict({ ...good, seedOut: 9 }, CAP).warnings.some(w => /state\.seed/.test(w)),
        'a folded seed warns but never verdict (engines legitimately consume seeds)')
    ok(verdict({ ...good, scoreDrops: 2 }, CAP).pass && verdict({ ...good, scoreDrops: 2 }, CAP).warnings.length === 1,
        'score drops warn but never verdict')
    ok(verdict({ ...good, bootRetryMs: 21500 }, CAP).pass && verdict({ ...good, bootRetryMs: 21500 }, CAP).warnings.some(w => /load stall/.test(w)),
        'a boot that needed the #7336 retry warns but never verdicts')
    ok(verdict({ ...good, bootError: 'boot: page.waitForFunction: Timeout' }, CAP).pass === false,
        'a boot that fails the retry too still verdicts (#7336)')
    const F = [{ id: 'tetris', pass: false, flags: ['softlock: frozen at tick 9000 (hash invariant over last 30 steps), score 0'], seed: 20261025 }]
    ok(planFilings(F, []).length === 1, 'a fresh failure files')
    ok(planFilings(F, ['QA — tetris: nightly ' + failureShape(F[0].flags[0])]).length === 0,
        'the same failure shape does not file twice')
    // #2776 — the seed printed into a filed repro must round-trip: the replay
    // re-adds the game index (gameSeed), so the printed base has to strip it.
    // britannia sits deep in the roster (index > 0), making this non-vacuous;
    // the numbers are the real #2769 pair (run 20261155 ← base 20261119).
    {
        const gb = GAMES.find(g => g.id === 'britannia')
        ok(GAMES.indexOf(gb) > 0 && reproSeed('britannia', gameSeed(20261119, gb)) === 20261119,
            'filed repro replays the failing seed: printed base + index round-trips the run seed (#2776)')
    }
    ok(planFilings([{ ...F[0], flags: ['3 page error(s): boom'] }], ['QA — tetris: nightly softlock']).length === 1,
        'a different failure shape for the same game still files')
    ok(planFilings([{ ...F[0], flags: ['softlock: frozen at tick 9123 (hash invariant over last 30 steps), score 7'] }],
        ['QA — tetris: nightly ' + failureShape(F[0].flags[0])]).length === 0,
        'same defect at different ticks/scores dedupes (digits masked)')
    ok(planFilings(F, ['QA — galaga: nightly softlock']).length === 1, 'another game open does not dedupe this one')
    // #1355 — port ownership, pure: the three states the live shells feed it.
    ok(classifyPort(null, [500, 499, 400], 400).state === 'port-ok', 'a listener descended from our spawned child is ours')
    ok(classifyPort(4242, [], 400).state === 'squatted' && classifyPort(4242, [], 400).pid === 4242,
        'a listener before spawn is a squatter and its pid is reported')
    ok(classifyPort(null, [777, 776, 1], 400).state === 'foreign-pid' && classifyPort(null, [777, 776, 1], 400).pid === 777,
        'a post-spawn listener we cannot trace to our child is foreign-pid')
    ok(classifyPort(null, [], 400).state === 'foreign-pid', 'nothing answering lsof after waitDev cannot be proven ours')
    ok(classifyPort(null, [777, 776], 400, 'squatter').state === 'port-ok',
        'mutant squatter plays against a stranger — the ownership gate is load-bearing')
    // #1799 — self-reclaim verdicts, pure: our own wreckage vs a stranger.
    ok(classifyStale(null, [], null, null).state === 'port-free',
        'stale-check: nothing listening is a free port')
    ok(classifyStale(4242, [4242, 1], 777, null).state === 'squatted',
        'stale-check: a listener with no pidfile is still a squatter (#1312 untouched)')
    ok(classifyStale(4242, [4242, 1], 900, { leader: 900 }).state === 'reclaim' &&
        classifyStale(4242, [4242, 1], 900, { leader: 900 }).leader === 900,
        'stale-check: listener whose pgid is our recorded group leader is our own leak')
    ok(classifyStale(4242, [4242, 900, 1], 900, { leader: 900 }).state === 'reclaim',
        'stale-check: a listener descended from our recorded leader is our own leak too')
    ok(classifyStale(4242, [4242, 1], 777, { leader: 900, listener: 4241 }).state === 'squatted',
        'stale-check: foreign pgid with a stale pidfile is still a squatter — the gate stays load-bearing')
    ok(classifyStale(4242, [4242, 1], 900, { leader: 900 }, 'squatter').state === 'port-ok',
        'mutant squatter swallows the reclaim verdict too — the bot would play against its own leak')
    // #2344 — orphan reclaim verdicts, pure: our signature with a dead launcher.
    ok(classifyOrphan(4242, 'node /repo/retrogames/node_modules/.bin/vite --port 5199 --strictPort', 4200, false, false, 5199).state === 'reclaim-orphan',
        'orphan-check: our launch signature on our port with a dead group leader is abandoned wreckage')
    ok(classifyOrphan(4242, 'node /repo/retrogames/node_modules/.bin/vite --port 5199 --strictPort', 4200, true, false, 5199).state === 'squatted',
        'orphan-check: the same server under a LIVE group leader belongs to a live session — still a squatter')
    ok(classifyOrphan(4242, 'node /somewhere/else/server.js --port 5199 --strictPort', 4200, false, false, 5199).state === 'squatted',
        'orphan-check: dead leader but foreign argv stays a squatter (#1312 untouched)')
    ok(classifyOrphan(4242, 'node /repo/node_modules/.bin/vite --port 8080 --strictPort', 4200, false, false, 5199).state === 'squatted',
        'orphan-check: our vite on a different port is someone else still working')
    ok(classifyOrphan(4242, 'node /repo/node_modules/.bin/vite --port 5199', 4200, false, false, 5199).state === 'squatted',
        'orphan-check: argv without strictPort is not our launch signature')
    ok(classifyOrphan(4242, null, null, false, false, 5199).state === 'squatted',
        'orphan-check: no argv, no pgid — no proof, stay a squatter')
    ok(classifyOrphan(4242, 'node /repo/node_modules/.bin/vite --port 5199 --strictPort', 4242, true, false, 5199).state === 'squatted',
        'orphan-check: a listener that IS its group leader is alive by definition — the stranger case')
    ok(classifyOrphan(4242, 'node /repo/node_modules/.bin/vite --port 5199 --strictPort', 4200, false, false, 5199, 'squatter').state === 'port-ok',
        'mutant squatter swallows the orphan verdict too — the gate is load-bearing')
    // #5117 — the leader is alive but reparented to init (ppid 1): the nightly that
    // spawned it exited without its group-kill landing, leaving an abandoned detached
    // group on our port. That is our own wreckage, not a live session's server.
    ok(classifyOrphan(4242, 'node /repo/node_modules/.bin/vite --port 5199 --strictPort', 4200, true, true, 5199).state === 'reclaim-orphan',
        'orphan-check #5117: our signature on our port whose live leader was reparented to init is abandoned wreckage — reclaim')
    ok(classifyOrphan(4242, 'node /somewhere/else/server.js --port 5199 --strictPort', 4200, true, true, 5199).state === 'squatted',
        'orphan-check #5117: an orphaned group with foreign argv stays a squatter — the signature gate is load-bearing')
    ok(classifyOrphan(4242, 'node /repo/node_modules/.bin/vite --port 5199 --strictPort', 4242, true, true, 5199).state === 'reclaim-orphan',
        'orphan-check #5117: a reparented leader that is its own group head still counts as abandoned on our port')
    ok(planSquatterCloses([{ number: 2344, title: 'nightly-bot: :5199 is squatted by pid 91316' }]).join() === '2344',
        'heal-check: a port we just proved ours closes its stale squat alarm')
    ok(planSquatterCloses([{ number: 1040, title: 'SOAK: nightly bot end-to-end' },
        { number: 7, title: 'QA — tetris: nightly softlock' }]).length === 0,
        'heal-check: unrelated open issues untouched')
    ok(planInfraFiling({ port: 5199, pid: 4242 }, []).title === 'nightly-bot: :5199 is squatted by pid 4242',
        'a fresh squatter files one infra issue naming the pid')
    ok(planInfraFiling({ port: 5199, pid: 9021 }, ['nightly-bot: :5199 is squatted by pid 4242']) === null,
        'the same squatter shape with a new pid does not re-file')
    ok(planInfraFiling({ port: 5199, pid: 4242 }, ['QA — tetris: nightly softlock']).title !== null,
        'unrelated open issues do not dedupe the infra alarm')
    const streaks = updateStreaks({ games: [{ id: 'tetris', failStreak: 2 }] }, F)
    ok(streaks.tetris === 3, 'fail streak increments')
    ok(updateStreaks({ games: [{ id: 'tetris', failStreak: 3 }] }, [{ id: 'tetris', pass: true }]).tetris === 0,
        'a green night resets the streak')
    ok(nextGreenStreak(null, true) === 1, 'first green night is streak 1')
    ok(nextGreenStreak({ greenStreak: 2 }, true) === 3, 'green nights accumulate')
    ok(nextGreenStreak({ greenStreak: 2 }, false) === 0, 'one red night resets the soak')
    // Parity is owned by scripts/lib/rostersync.mjs (#2806): set AND order,
    // the same lib the PR-time `static` gate runs. The old set-only check
    // here missed #6472's order drift; seats must match contractGames 1:1 (#1568).
    const drift = await rosterSyncProblems()
    ok(drift.length === 0,
        `roster matches contractcheck (${GAMES.length} games)${drift.length ? ` — ${drift.join('; ')}` : ''}`)
    const selfSrc = readFileSync(fileURLToPath(import.meta.url), 'utf8')
    const declAt = selfSrc.search(/const failed = results\.filter/)
    const useAt = selfSrc.search(/failed\.length/)
    ok(declAt >= 0 && declAt < useAt,
        'live shell declares `failed` before greenStreak reads it (TDZ #1145: selftest never reaches main())')
    ok(!/\bchild\.kill\(/.test(selfSrc) && (selfSrc.match(/process\.kill\(-child\.pid/g) || []).length >= 3,
        'every failed path kills the whole detached group (>=3 sites), never just the npm leader (#1799: leader-only kills orphaned the vite on :5199)')
    console.log(`\n${fail ? 'FAILED' : 'PASSED'} ${pass}/${pass + fail}`)
    process.exit(fail ? 1 : 0)
}

// ---------- live shell ----------

const args = process.argv.slice(2)
const ONLY = process.env.NIGHTLY_ONLY
const SEED = process.env.NIGHTLY_SEED ? +process.env.NIGHTLY_SEED : nightlySeed(new Date().toISOString().slice(0, 10))
// #2776 — one home for the per-game seed law. A run drives SEED + indexOf;
// the seed PRINTED into a filed issue must be the base NIGHTLY_SEED takes, so
// replaying the printed line lands on the SAME seed that failed — an as-is
// seed replayed re-adds the index and drives a different run (#2769 printed
// britannia 20261155 but replayed at 20261191).
function gameSeed(base, game) { return base + GAMES.indexOf(game) }
function reproSeed(id, runSeed) {
    const i = GAMES.findIndex(g => g.id === id)
    return i < 0 ? runSeed : runSeed - i
}
const PORT = process.env.NIGHTLY_PORT || 5199
const MUTATE = process.env.NIGHTLY_MUTATE

async function waitDev(base) {
    for (let i = 0; i < 90; i++) {
        try { if ((await fetch(base, { signal: AbortSignal.timeout(1500) })).ok) return } catch { /* not yet */ }
        await new Promise(r => setTimeout(r, 1000))
    }
    throw new Error(`dev server never came up on :${PORT}`)
}

// Thin shells over lsof/ps — the DECISION is classifyPort (pure, selftested).
// lsof exits 1 with empty output when nothing listens; that is port-free, not an error.
function portListenerPid(port) {
    try {
        const out = execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], { encoding: 'utf8' })
        const pid = parseInt(out.split('\n')[0], 10)
        return Number.isFinite(pid) ? pid : null
    } catch { return null }
}

// [pid, parent, grandparent, ...] up to launchd; bounded in case a pid vanishes mid-walk.
function ancestorChain(pid) {
    const chain = []
    let p = pid
    for (let i = 0; i < 12 && Number.isFinite(p) && p > 0; i++) {
        chain.push(p)
        try { p = parseInt(execFileSync('ps', ['-o', 'ppid=', '-p', String(p)], { encoding: 'utf8' }).trim(), 10) } catch { break }
    }
    return chain
}

function squatterError(port, pid, state, chain) {
    const e = new Error(`:${port} answered but is not ours (${state}${pid != null ? `, pid ${pid}` : ''}) — aborting before playing; see #1355`)
    e.squatter = { port, pid, state, listenerChain: chain }
    return e
}

// #1799 pidfile: records the leader of our detached dev-server group the moment
// we spawn it (and the proven listener once it answers), so a future run can
// tell its own wreckage from a stranger. Written before the spawn can fail; the
// directory is the bot's usual artifact dir.
const PIDFILE = `/tmp/forge/nightly-${PORT}.pid`
function readPidfile() {
    try { return JSON.parse(readFileSync(PIDFILE, 'utf8')) } catch { return null }
}
function writePidfile(rec) {
    try { mkdirSync('/tmp/forge', { recursive: true }); writeFileSync(PIDFILE, JSON.stringify(rec)) } catch { /* best effort: a missing pidfile only costs a re-abort */ }
}
function removePidfile() {
    try { unlinkSync(PIDFILE) } catch { /* never ours or already gone */ }
}

function portPgid(pid) {
    if (pid == null) return null
    try { return parseInt(execFileSync('ps', ['-o', 'pgid=', '-p', String(pid)], { encoding: 'utf8' }).trim(), 10) || null } catch { return null }
}

// #2344 facts for classifyOrphan: the listener's full argv, and whether the
// group leader still exists (ps exit status — launchd reaps quickly, so a dead
// leader here means the launcher is really gone, not a zombie awaiting a wait).
function procArgv(pid) {
    if (pid == null) return ''
    try { return execFileSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' }).trim() } catch { return '' }
}
function pidAlive(pid) {
    if (pid == null) return false
    try { execFileSync('ps', ['-p', String(pid)]); return true } catch { return false }
}
// #5117 — a detached group leader reparented to init (ppid 1) has lost the session
// that launched it; that, not just a dead leader, marks abandoned own-signature
// wreckage. launchd is pid 1 on macOS; init is pid 1 on the CI runners.
function procPpid(pid) {
    if (pid == null) return null
    try { return parseInt(execFileSync('ps', ['-o', 'ppid=', '-p', String(pid)], { encoding: 'utf8' }).trim(), 10) || null } catch { return null }
}

async function waitPortFree(port, tries) {
    for (let i = 0; i < tries; i++) {
        if (portListenerPid(port) == null) return true
        await new Promise(r => setTimeout(r, 500))
    }
    return portListenerPid(port) == null
}

async function startDev(mutate) {
    // Stage 1 (#1355): never spawn onto a squatted port — strictPort would kill
    // our child while waitDev played against the stranger. #1799: unless the
    // pidfile proves it is OUR leaked server from a crashed run — then reclaim.
    let pre = portListenerPid(PORT)
    const early = classifyStale(pre, pre == null ? [] : ancestorChain(pre), portPgid(pre), readPidfile(), mutate)
    if (early.state === 'squatted') {
        // No pidfile proof — but if it is OUR launch signature on OUR port and the
        // launching session is gone (leader DEAD, or #5117 alive-but-reparented to
        // init), it is abandoned wreckage from a vanished run and we heal instead of
        // wedging nightly until a human shows up (#2344, #5117).
        const pgid = portPgid(pre)
        const orph = classifyOrphan(pre, procArgv(pre), pgid, pidAlive(pgid), procPpid(pgid) === 1, PORT, mutate)
        if (orph.state !== 'reclaim-orphan') throw squatterError(PORT, early.pid, early.state, [])
        try { process.kill(-pgid, 'SIGKILL') } catch { /* group already gone */ }
        if (!(await waitPortFree(PORT, 20))) throw squatterError(PORT, early.pid, 'reclaim-orphan-stuck', [])
        console.log(`nightlybot: reclaimed orphaned own-signature server on :${PORT} (pid ${pre}, pgid ${pgid})`)
        pre = null
    }
    if (early.state === 'reclaim') {
        try { process.kill(-early.leader, 'SIGKILL') } catch { /* group already gone */ }
        if (!(await waitPortFree(PORT, 20))) throw squatterError(PORT, early.pid, 'reclaim-stuck', [])
        console.log(`nightlybot: reclaimed leaked server on :${PORT} (pgid ${early.leader})`)
        pre = null
    }
    const child = spawn('npm', ['run', 'dev', '--', '--port', String(PORT), '--strictPort'],
        { cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe'], detached: true })
    writePidfile({ leader: child.pid, port: PORT })
    let log = ''
    child.stderr.on('data', d => { log += d })
    try {
        await waitDev(`http://localhost:${PORT}/retrogames/`)
    } catch (e) {
        try { process.kill(-child.pid, 'SIGKILL') } catch { /* gone */ } // whole group, not just the npm leader (#1799: leader-only kills orphaned the vite)
        removePidfile()
        throw new Error(`${e.message}\n${log.slice(-1500)}`)
    }
    // Stage 2: something answers — prove it descends from the process we spawned.
    const listener = portListenerPid(PORT)
    const chain = listener == null ? [] : ancestorChain(listener)
    const cls = classifyPort(pre, chain, child.pid, mutate)
    if (cls.state !== 'port-ok') {
        try { process.kill(-child.pid, 'SIGKILL') } catch { /* gone / never bound */ }
        removePidfile()
        throw squatterError(PORT, cls.pid, cls.state, chain)
    }
    writePidfile({ leader: child.pid, port: PORT, listener })
    return () => { try { process.kill(-child.pid, 'SIGKILL') } catch { /* gone */ } removePidfile() }
}

const DRIVE = ({ seed, cap, buttons, pointer }) => {
    const mul = (aa) => function () {
        aa |= 0; aa = (aa + 0x6D2B79F5) | 0
        let t = Math.imul(aa ^ (aa >>> 15), 1 | aa)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const g = window.__game
    const zero = g.reset(seed)
    let s = zero, score = zero.score ?? 0, scoreDrops = 0, scoreMin = score, stalled = 0
    let prevTick = zero.tick
    const hashes = [zero.hash]
    for (let i = 0; i < cap; i++) {
        const rng = mul((seed ^ Math.imul(i + 1, 0x9E3779B1)) >>> 0)
        const r = rng()
        const pad = {}
        if (pointer) {
            const nr = rng()
            pad.pointer = { x: 0.08 + 0.84 * rng(), y: 0.10 + 0.8 * rng(), down: nr < 0.25 }
            if (buttons.includes('a') && nr > 0.8) pad.a = true
        } else {
            if (r < 0.24) pad.left = true
            else if (r < 0.48) pad.right = true
            else if (r < 0.60) pad.up = true
            else if (r < 0.70) pad.down = true
            if (buttons.includes('a') && rng() < 0.18) pad.a = true
            if (buttons.includes('b') && rng() < 0.10) pad.b = true
        }
        s = g.step(pad, 1)
        if (!s.done && s.tick !== prevTick + 1 && !stalled) stalled = i + 1
        prevTick = s.tick
        if (typeof s.score === 'number') {
            if (s.score < score) scoreDrops++
            scoreMin = Math.min(scoreMin, s.score)
            score = s.score
        }
        if (i >= cap - 30) hashes.push(s.hash)
        if (s.done) break
    }
    g.release()
    const uniq = new Set(hashes.slice(-30))
    return {
        seed, seedOut: s.seed, zeroTick: zero.tick, ticks: s.tick, done: !!s.done,
        score, scoreDrops, scoreMin, ticksStalled: stalled, hash: s.hash,
        stuck: !s.done && uniq.size <= 1, stuckSpan: Math.min(30, hashes.length),
    }
}

async function play(browser, base, game, seed, mutate) {
    const page = await browser.newPage({ viewport: { width: 900, height: 760 } })
    page.setDefaultTimeout(120000)
    let pageErrors = 0
    const errDetail = []
    page.on('pageerror', (e) => { if (!relayNoise(e.message)) { pageErrors++; errDetail.push(e.message.split('\n')[0].slice(0, 90)) } })
    const run = { id: game.id, seed }
    try {
        await page.goto(`${base}${game.path}`, { waitUntil: 'load' })
        const t0 = Date.now()
        try {
            await page.waitForFunction(() => !!window.__game, null, { timeout: BOOT_MS })
        } catch {
            // #7336: one boot stall is not a game defect. The 2026-12-14 nightly
            // saw pitfall (roster seat 62/64, warm module cache, ZERO page errors)
            // miss __game inside BOOT_MS on a studio box running four builder
            // lanes; a rerun of the exact seed booted and passed. A real boot
            // regression fails the retry too and still files; a load stall
            // becomes a warning instead of an issue. Same retry/backoff lesson
            // as harness.mjs's vite wait (#4807).
            await page.reload({ waitUntil: 'load' })
            await page.waitForFunction(() => !!window.__game, null, { timeout: BOOT_MS })
            run.bootRetryMs = Date.now() - t0
        }
        const meta = await page.evaluate(() => window.__game.meta)
        const res = await page.evaluate(DRIVE, { seed, cap: game.cap || CAP, buttons: meta?.buttons || ['a'], pointer: meta?.method === 'pointer' })
        Object.assign(run, res, { pageErrors, errorDetail: errDetail.join(' | ') })
    } catch (e) {
        Object.assign(run, { bootError: e.message.split('\n')[0].slice(0, 120), pageErrors, errorDetail: errDetail.join(' | ') })
    } finally {
        await page.close().catch(() => {})
    }
    const v = verdict(run, game.cap || CAP)
    if (mutate === 'stuck') v.flags = v.flags.filter(f => !/softlock/.test(f)) // mutant: swallow the softlock gate
    v.pass = v.flags.length === 0
    return { ...run, pass: v.pass, flags: v.flags, warnings: v.warnings }
}

async function fetchPrev() {
    try {
        const r = await fetch(`${CDN}?t=${Date.now()}`, { signal: AbortSignal.timeout(5000) })
        return r.ok ? await r.json() : null
    } catch { return null }
}

// A squatter night aborts BEFORE the play loop: zero per-game verdicts, zero
// per-game issues (#1312's 37-in-48s is structurally impossible now). ONE infra
// issue, shape-deduped night-to-night; the CDN push is skipped so the board and
// sleepwatch keep the last known-good picture instead of a fake all-red night.
async function abortSquatter(sq) {
    const doc = {
        generated: new Date().toISOString(),
        seed: SEED,
        squatter: sq,
        aborted: `:${sq.port} is not ours (${sq.state}${sq.pid != null ? `, pid ${sq.pid}` : ''})`,
        greenStreak: 0,
        games: [],
    }
    writeFileSync('/tmp/forge/nightly.json', JSON.stringify(doc, null, 1))
    console.error(`nightlybot: ABORT — :${sq.port} is ${sq.state}` +
        (sq.pid != null ? ` (pid ${sq.pid}${sq.listenerChain.length ? `, chain ${sq.listenerChain.join(' < ')}` : ''})` : '') +
        ' — no games played, no per-game issues filed')
    if (process.env.NIGHTLY_FILE) {
        const open = JSON.parse(execFileSync('gh', ['issue', 'list', '--repo', 'jalfern/retrogames', '--state', 'open',
            '--label', 'feedback', '--json', 'title'], { encoding: 'utf8' })).map(i => i.title)
        const plan = planInfraFiling(sq, open)
        if (plan) {
            const body = `Found by the nightly bot run (${doc.generated}).\n\n` +
                `**what happened:** the bot's port :${sq.port} was answered by a server it did not spawn ` +
                `(state \`${sq.state}\`, pid ${sq.pid}, ancestor chain \`${sq.listenerChain.join(' < ') || 'unknown'}\`). ` +
                `The run aborted before playing — the bot cannot judge games against a server it does not own.\n` +
                `**why:** #1312 — a squatter once answered :5199 and 37 bogus per-game issues filed in 48 s. ` +
                `This abort and the single-issue rule are the fix (verdict math: \`classifyPort\` in nightlybot.mjs).\n` +
                `**repro:** \`lsof -nP -iTCP:${sq.port} -sTCP:LISTEN\`, then \`node scripts/nightlybot.mjs\` ` +
                `(must abort with ":${sq.port} is not ours", never per-game failures)\n` +
                `_Filed automatically by scripts/nightlybot.mjs (#1355)._`
            execFileSync('gh', ['issue', 'create', '--repo', 'jalfern/retrogames', '--label', 'feedback', '--label', 'lane:qa',
                '--title', plan.title, '--body', body])
            console.log(`filed infra issue: ${plan.title}`)
        } else {
            console.log('squatter already has an open infra issue — not re-filing')
        }
    }
    process.exit(1)
}

async function main() {
    const base = `http://localhost:${PORT}/retrogames`
    const games = ONLY ? GAMES.filter(g => g.id === ONLY) : GAMES
    if (ONLY && games.length === 0) { console.error(`NIGHTLY_ONLY="${ONLY}" matched no game`); process.exit(2) } // check BEFORE spawning: exiting here must not leak a server (#1799)
    let stopDev
    try {
        stopDev = await startDev(MUTATE)
    } catch (e) {
        if (!e.squatter) throw e
        await abortSquatter(e.squatter) // never returns
    }
    const results = []
    try {
        const browser = await launch()
        for (const game of games) {
            const seed = gameSeed(SEED, game)
            console.log(`[${game.id}] seed=${seed}`)
            const res = await play(browser, base, game, seed, MUTATE)
            results.push(res)
            console.log(`  ${res.pass ? 'PASS' : 'FAIL'} ${res.done ? `done @${res.ticks}` : `tick ${res.ticks} not done`} score=${res.score}` +
                (res.flags.length ? ` — ${res.flags.join('; ')}` : '') +
                (res.warnings.length ? ` [warn: ${res.warnings.join('; ')}]` : ''))
        }
        await browser.close()
    } finally {
        stopDev() // a throw mid-run must not leave the server (and the pidfile) behind (#1799)
    }

    const prev = await fetchPrev()
    const streaks = updateStreaks(prev, results)
    for (const g of results) g.failStreak = streaks[g.id]
    const failed = results.filter(g => !g.pass)
    const doc = {
        generated: new Date().toISOString(),
        seed: SEED,
        mutated: MUTATE || null,
        greenStreak: nextGreenStreak(prev, !MUTATE && failed.length === 0),
        games: results.map(g => ({ id: g.id, pass: g.pass, done: !!g.done, ticks: g.ticks, score: g.score, seed: g.seed, failStreak: g.failStreak, flags: g.flags, warnings: g.warnings })),
    }
    writeFileSync('/tmp/forge/nightly.json', JSON.stringify(doc, null, 1))
    console.log(`\nnightlybot: ${results.length - failed.length}/${results.length} games passed` +
        (failed.length ? ` — ${failed.map(f => f.id).join(', ')} RED` : ' — OK'))

    // #2344 — reaching here means :PORT was bound and proven ours (stage 2),
    // so any open squatter alarm describes a condition this run disproved.
    // Never under a mutant: the mutant skipped the very proof being claimed.
    if (process.env.NIGHTLY_FILE && !MUTATE) {
        const openIssues = JSON.parse(execFileSync('gh', ['issue', 'list', '--repo', 'jalfern/retrogames', '--state', 'open',
            '--label', 'feedback', '--json', 'number,title'], { encoding: 'utf8' }))
        for (const n of planSquatterCloses(openIssues)) {
            try {
                execFileSync('gh', ['issue', 'close', String(n), '--repo', 'jalfern/retrogames', '--reason', 'completed',
                    '--comment', `HEAL: nightly ${doc.generated} bound :${PORT} and passed the #1355 stage-2 ownership proof — ` +
                    `the squat this issue filed is gone; the bot now reclaims such orphans itself (classifyOrphan).`])
                console.log(`healed — closed stale squatter issue #${n}`)
            } catch (e) { console.log(`squatter heal skipped #${n}: ${e.message.split('\n')[0]}`) }
        }
    }

    if (failed.length && process.env.NIGHTLY_FILE) {
        const open = JSON.parse(execFileSync('gh', ['issue', 'list', '--repo', 'jalfern/retrogames', '--state', 'open',
            '--label', 'feedback', '--json', 'title'], { encoding: 'utf8' })).map(i => i.title)
        for (const f of planFilings(failed, open)) {
            const body = `Found by the nightly bot run (${doc.generated}, seed ${f.seed}).\n\n` +
                `**what happened:** ${f.reason}\n**seed:** ${f.seed}\n**repro:** \`NIGHTLY_ONLY=${f.id} NIGHTLY_SEED=${reproSeed(f.id, f.seed)} node scripts/nightlybot.mjs\` (starts its own dev server on :5199)\n` +
                `_Filed automatically by scripts/nightlybot.mjs (#1040)._`
            execFileSync('gh', ['issue', 'create', '--repo', 'jalfern/retrogames', '--label', 'feedback', '--label', 'lane:qa',
                '--title', `QA — ${f.id}: nightly ${f.shape}`, '--body', body])
            console.log(`filed QA issue for ${f.id}`)
        }
    }

    if (process.env.NIGHTLY_PUSH && !MUTATE) {
        // #1536 — scrub at the publish gate: page-error details and flags
        // are lane text, and the destination repo is public.
        const data = Buffer.from(scrub(JSON.stringify(doc))).toString('base64')
        const body = { message: 'nightly', content: data, branch: 'main' }
        let sha = ''
        try { sha = execFileSync('gh', ['api', `${OUT}/contents/nightly.json?ref=main`, '--jq', '.sha'], { encoding: 'utf8' }).trim() } catch { /* first write */ }
        if (/^[0-9a-f]{40}$/.test(sha)) body.sha = sha
        execFileSync('gh', ['api', '-X', 'PUT', `${OUT}/contents/nightly.json`, '--input', '-'], { input: JSON.stringify(body) })
        console.log('nightly.json pushed')
        if (doc.greenStreak >= 3) {
            try {
                execFileSync('gh', ['issue', 'comment', '1040', '--repo', 'jalfern/retrogames', '--body',
                    `SOAK: ${doc.greenStreak} consecutive fully-green nights (this run ${doc.generated}, seed ${doc.seed}, ${results.length} games). Done-line met — closing.`])
                execFileSync('gh', ['issue', 'close', '1040', '--repo', 'jalfern/retrogames', '--reason', 'completed'])
                console.log('soak complete — #1040 closed')
            } catch (e) { console.log(`soak close skipped: ${e.message.split('\n')[0]}`) }
        }
    }
    process.exit(failed.length ? 1 : 0)
}

if (args.includes('--selftest')) await selftest()
else await main()
