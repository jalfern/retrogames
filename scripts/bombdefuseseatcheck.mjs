// bombdefuseseatcheck.mjs — the BOMB DEFUSE model-seat witness (#13145).
// Node-first, pure-engine: the SHIPPED policy.js is the file that was graded,
// the deployed seat (createModelPolicy) reproduces that grade deterministically,
// and the seat's brain is a pure function of the sensors — no state of its own
// to steal a hand with. The seat LAWS (take-back, the #1656 online no-op, the
// run-end release) live in the shared upstream WATCH gates in index.jsx; this
// script proves the brain half — what the seat does while it is seated.
//
// npm run bombdefuseseatcheck
import { createGame, step, hash } from '../src/games/BombDefuse/engine.js'
import { POLICY } from '../src/games/BombDefuse/policy.js'
import { createModelPolicy, N_FEAT, N_ACT } from '../src/games/BombDefuse/model.js'

let pass = 0, fail = 0
const ok = (cond, name, info = '') => {
    if (cond) { pass++; console.log(`  ok   ${name}`) }
    else { fail++; console.log(`  FAIL ${name}${info ? ` — ${info}` : ''}`) }
}
const CAP = 12000 // same tick cap the trainer grades with
const padKeys = ['left', 'right', 'up', 'down', 'a', 'b']
const isLegalPad = (p) => p && padKeys.every((k) => typeof p[k] === 'boolean')
    && Object.keys(p).length === padKeys.length

console.log('\n— shipped weights —')
{
    ok(Array.isArray(POLICY.arch) && POLICY.arch.join() === [N_FEAT, 16, 16, N_ACT].join(),
        `arch is ${N_FEAT}→16→16→${N_ACT} (input = exactly the featurize vector — one sensor path)`,
        `got ${POLICY.arch && POLICY.arch.join('→')}`)
    const wCount = POLICY.arch[0] * POLICY.arch[1] + POLICY.arch[1] * POLICY.arch[2] + POLICY.arch[2] * POLICY.arch[3]
    const bCount = POLICY.arch[1] + POLICY.arch[2] + POLICY.arch[3]
    ok(POLICY.w.length === wCount && POLICY.b.length === bCount,
        `flat arrays sized to the arch (${wCount} w, ${bCount} b)`,
        `got ${POLICY.w.length} w, ${POLICY.b.length} b`)
    const allQ = [...POLICY.w, ...POLICY.b].every((x) => typeof x === 'number' && Number.isFinite(x)
        && Math.abs(x * 10000 - Math.round(x * 10000)) < 1e-9)
    ok(allQ, 'every weight quantized to 4 decimals — the shipped file is exactly what was scored')
    const meta = POLICY.meta
    ok(meta && meta.heldout && Number.isInteger(meta.heldout.wins) && meta.heldout.of >= 1,
        'meta.heldout grade present', JSON.stringify(meta && meta.heldout))
    ok(meta && meta.sources && /100/.test(meta.sources.heldout || ''),
        'heldout seeds are 100.. — the range the trainer never trained on')
}

console.log('\n— seat: legal pads, purity, reset —')
{
    const gs = createGame(7, 1)
    const seat = createModelPolicy()
    let legal = true, pure = true
    for (let t = 0; t < 600 && !gs.done; t++) {
        const hBefore = hash(gs)
        const p0 = seat.decide(gs, 0)
        const p1 = seat.decide(gs, 1)
        if (!isLegalPad(p0) || !isLegalPad(p1)) legal = false
        if (hash(gs) !== hBefore) pure = false // the brain holds NO game state — nothing to steal a hand with
        gs.events.length = 0
        step(gs, [p0, p1])
    }
    ok(legal, 'every emitted pad is exactly the dpad-six booleans (left,right,up,down,a,b) — THE one pad out')
    ok(pure, 'decide() never mutates the game (hash invariant across 600 ticks) — pure function of the sensors')
    ok(isLegalPad(seat.decide({ done: true }, 0)) && Object.values(seat.decide({ done: true }, 0)).every((v) => !v),
        'a finished game gets an all-false pad — the seat cannot act on a dead run')
    // reset() = fresh intent for a fresh seat (the WATCH re-seat calls it)
    const gs2 = createGame(7, 1)
    for (let t = 0; t < 50; t++) { const p = seat.decide(gs2, 0); gs2.events.length = 0; step(gs2, [p, {}]) }
    const before = JSON.stringify(seat.decide(gs2, 0))
    seat.reset()
    const fresh = createModelPolicy()
    const after = JSON.stringify(seat.decide(gs2, 0))
    ok(after === JSON.stringify(fresh.decide(gs2, 0)) && after !== undefined,
        'reset() clears the intent lane — the seat after reset decides exactly like a freshly seated one')
    void before
}

console.log('\n— determinism —')
{
    const runOnce = () => {
        const gs = createGame(100, 1)
        const seat = createModelPolicy()
        const trail = []
        let t = 0
        while (!gs.done && t < CAP) {
            const p0 = seat.decide(gs, 0)
            const p1 = seat.decide(gs, 1)
            trail.push(hash(gs))
            gs.events.length = 0
            step(gs, [p0, p1])
            t++
        }
        return { won: gs.won, strikes: gs.strikes, trail: trail.join('|'), ticks: t }
    }
    const a = runOnce()
    const b = runOnce()
    ok(a.trail === b.trail && a.won === b.won,
        'same seed twice → identical hash trail — the seat is a deterministic function of the sim')
    ok(a.won && a.strikes === 0,
        `held-out seed 100 under the deployed seat: won, zero strikes (${a.ticks} ticks)`)
}

console.log('\n— the shipped grade, reproduced on the deployed seat —')
{
    const seeds = Array.from({ length: POLICY.meta.heldout.of }, (_, i) => 100 + i)
    let wins = 0, strikes = 0
    for (const seed of seeds) {
        const gs = createGame(seed, 1)
        const seat = createModelPolicy()
        let t = 0
        while (!gs.done && t < CAP) {
            const p0 = seat.decide(gs, 0)
            const p1 = seat.decide(gs, 1)
            gs.events.length = 0
            step(gs, [p0, p1])
            t++
        }
        if (gs.won) wins++
        strikes += gs.strikes
    }
    const h = POLICY.meta.heldout
    ok(wins === h.wins, `held-out wins reproduce meta (${wins}/${seeds.length}, meta says ${h.wins}/${h.of})`)
    ok(strikes === h.strikes, `held-out strikes reproduce meta (${strikes}, meta says ${h.strikes})`)
}

console.log('\n— mutant plumbing sanity —')
{
    // the harness injects mutants through createModelPolicy(policy): a zero-weight
    // net must answer 0.5 everywhere → sigmoid(0) is not > 0.5 → never presses.
    // If this ever changes, the injection point is broken.
    const zero = { arch: POLICY.arch, w: new Array(POLICY.w.length).fill(0), b: new Array(POLICY.b.length).fill(0) }
    const seat = createModelPolicy(zero)
    const gs = createGame(7, 1)
    const p = seat.decide(gs, 0)
    ok(Object.values(p).every((v) => !v), 'a zero-weight injected policy never presses — the injection point holds')
}

console.log(`\n${pass} ok, ${fail} fail`)
process.exit(fail ? 1 : 0)