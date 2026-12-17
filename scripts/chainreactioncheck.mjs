// chainreactioncheck — CHAIN REACTION (the falling-pair puzzler, the first
// chain, and the stones that rise for them) audited in plain Node, no browser.
//
// The contract: sim.js is pure (deterministic ticks, no DOM), so the four-pop
// law, the gravity re-settle, the pinned chain table, the pinned garbage
// table, the nuisance law (stone never pops on its own; it pops when a color
// pop touches it), the live send-and-rise of a cleared chain, the demo board's
// six-chain waterfall (scored by the literal ledger, garbage-free), the
// soft-drop law, the blocked-spawn top-out — stone included — the hold law
// (one slot, once per pair) and the two-ahead queue, the CPU's
// per-seed determinism, and a winnable match are all provable offline against
// the SAME code the tab runs. Expectations are LITERAL numbers, not the sim's
// own constants. The --mutate leg plants eight sim mutants and proves this
// check can fail.

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import {
    makeGame, makeDemo, step, stateHash, findGroups, settle, evalLanding, cpuPad,
    CHAIN_TABLE, GARBAGE_TABLE, NUISANCE, DEMO_ROWS, POP_AT, ROWS, COLS, emptyGrid,
} from '../src/games/ChainReaction/sim.js'
import { MESSAGES, PRESS } from '../src/games/ChainReaction/attract.js'
import { SFX, SFX_IDS } from '../src/games/ChainReaction/sounds.js'
import { plant, pull } from './lib/mutateguard.mjs'

let pass = 0
const fails = []
const check = (name, ok, detail = '') => {
    if (ok) pass++
    else fails.push(`${name}${detail ? ` — ${detail}` : ''}`)
}

// ---- the chain table is pure pinned data ------------------------------------
check('the chain table is the literal faithful ladder',
    JSON.stringify(CHAIN_TABLE) === JSON.stringify([0, 1, 2, 4, 8, 16, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448, 480, 512]),
    JSON.stringify(CHAIN_TABLE.slice(0, 8)))
check('the pop law is 4', POP_AT === 4, `POP_AT=${POP_AT}`)
check('the garbage table is the literal pinned ladder',
    JSON.stringify(GARBAGE_TABLE) === JSON.stringify([0, 1, 2, 4, 8, 16, 32, 48, 64]),
    JSON.stringify(GARBAGE_TABLE))
check('the nuisance is stone 5, outside the jelly palette', NUISANCE === 5 && NUISANCE > 4, `NUISANCE=${NUISANCE}`)

// ---- the nuisance law: stone never pops on its own ----------------------------
{
    const g = emptyGrid()
    g[11][0] = NUISANCE; g[11][1] = NUISANCE; g[11][2] = NUISANCE; g[11][3] = NUISANCE
    check('four stones in a row never pop', findGroups(g).length === 0)
    const h = emptyGrid()
    h[11][0] = 1; h[11][1] = 1; h[11][2] = 1; h[10][0] = 1; h[11][3] = NUISANCE
    const groups = findGroups(h)
    check('a stone beside a color four is not part of it',
        groups.length === 1 && groups[0].cells.length === 4 && groups[0].cells.every(([r, c]) => h[r][c] !== NUISANCE),
        `groups=${groups.length}`)
}

// ---- the four-pop law: 3 never, 4 always ------------------------------------
{
    const g = emptyGrid()
    g[11][0] = 1; g[11][1] = 1; g[11][2] = 1
    check('three of a kind never pop', findGroups(g).length === 0)
    g[10][0] = 1
    const groups = findGroups(g)
    check('four of a kind pop', groups.length === 1 && groups[0].cells.length === 4 && groups[0].col === 1)
    // and an L of 4 pops too (4-directional connectivity)
    const h = emptyGrid()
    h[11][0] = 2; h[11][1] = 2; h[10][1] = 2; h[10][2] = 2
    check('an L-shaped four pops', findGroups(h).length === 1)
}

// ---- gravity re-settle -------------------------------------------------------
{
    const g = emptyGrid()
    g[5][3] = 3
    const falls = settle(g)
    check('a lone blob falls to the well floor', g[11][3] === 3 && g[5][3] === 0 && falls.length === 1 && falls[0].r === 11 && falls[0].from === 5)
    const h = emptyGrid()
    h[9][0] = 1; h[11][0] = 2
    settle(h)
    check('columns stack in order', h[10][0] === 1 && h[11][0] === 2)
}

// ---- the demo board: no pre-placed group, and the six-chain waterfall --------
{
    const grid = DEMO_ROWS.map((row) => row.split('').map((ch) => (ch === '.' ? 0 : Number(ch))))
    check('the demo well holds no pre-placed group of four', findGroups(grid).length === 0)
    check('the demo well is six columns of triples plus the trigger row',
        grid.slice(9).every((row) => row.join('') === '324132') && grid[8].join('') === '041324')

    const demo = makeDemo()
    const chains = []
    let score = 0
    for (let t = 0; t < 500 && !demo.end; t++) {
        step(demo)
        while (demo.events.length) {
            const e = demo.events.shift()
            if (e.t === 'pop' && e.side === 'p') chains.push(e.chain)
        }
        score = demo.p.score
    }
    check('the scripted drop chains 1→6, no gap', JSON.stringify(chains) === JSON.stringify([1, 2, 3, 4, 5, 6]), `chains=${chains}`)
    // the literal ledger: 10 × 4 popped × table[n], n = 1..6 → 40 × 63 = 2520
    check('the demo ledger is exactly 2520', score === 2520, `score=${score}`)
    check('the waterfall ends the demo well', demo.end === 'demo', `end=${demo.end}`)
}

// ---- the stone law, live part 1: a color four pops the stones touching it,
// and the ended chain banks stone under the opponent's floor ------------------
{
    const s = makeGame(11)
    const checker = (r, c) => ((r + c) % 2) + 1
    // The CPU well wears a one-high checkerboard skirt (cols 0–4) and keeps
    // its spawn rows open: a well filled to the spawn tops that side out on
    // the spot (the teeth test below owns that path), which would end the
    // match before the player's chain ever resolves.
    for (let c = 0; c < 5; c++) s.c.grid[ROWS - 1][c] = checker(ROWS - 1, c)
    // p's well: a red three on the floor with two stones riding above it
    s.p.grid[11][0] = 1; s.p.grid[11][1] = 1; s.p.grid[11][2] = 1
    s.p.grid[10][0] = NUISANCE; s.p.grid[10][1] = NUISANCE
    // p's pair: red beside red, soft-dropped — it completes the four
    s.p.pair = { r: 9, c: 2, rot: 1, cols: [1, 1] }
    s.p.phase = 'fall'; s.p.fallT = 0
    let sent = null
    for (let t = 0; t < 200 && !s.end && !sent; t++) {
        step(s, { down: true })
        for (const e of s.events) {
            if (e.t === 'garbage' && e.side === 'p' && !sent) {
                sent = e
                let pStones = 0
                for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (s.p.grid[r][c] === NUISANCE) pStones++
                check('the touched stones pop with the color four', pStones === 0, `${pStones} stones left`)
                check('the chain banks GARBAGE_TABLE[1] stone under the CPU floor',
                    e.count === 1 && s.c.incoming === 1, `count=${e.count} incoming=${s.c.incoming}`)
            }
        }
        s.events.length = 0
    }
    check('a cleared chain sends garbage to the opponent', sent !== null && sent.count === 1, sent ? `count=${sent.count}` : 'never sent')
}

// ---- the stone law, live part 2: banked stone rises through the floor — the
// lowest column takes it, between pairs. Audited DIRECTLY (incoming banked by
// hand, the CPU's pair pinned) because the CPU's seeded play would steer,
// build and chain for hundreds of ticks before its first nextPair — by then
// its own jelly could hold col 5 and the audit would prove nothing. The send
// wiring above is what feeds incoming in a real match. -----------------------
{
    const s = makeGame(11)
    const checker = (r, c) => ((r + c) % 2) + 1
    for (let c = 0; c < 5; c++) s.c.grid[ROWS - 1][c] = checker(ROWS - 1, c)
    s.c.incoming = 1
    // Pin the CPU's pair: straight down col 2 (plan matches the pair, so
    // cpuPad never steers) onto the skirt — its first nextPair comes fast,
    // with col 5 still the unique open column.
    s.c.pair = { r: 9, c: 2, rot: 0, cols: [1, 2] }
    s.c.plan = { col: 2, rot: 0, score: 0 }
    s.c.phase = 'fall'; s.c.fallT = 0
    // The player coasts (no input): its pairs fall at normal speed and land
    // long after the CPU's rise — nothing else touches either floor in time.
    let risen = null
    for (let t = 0; t < 300 && !s.end && !risen; t++) {
        step(s, {})
        for (const e of s.events) {
            if (e.t === 'rise' && e.side === 'c' && !risen) risen = e
        }
        s.events.length = 0
    }
    check('the banked stone lands on the CPU floor', risen !== null)
    check('the stone rises through the lowest open column',
        risen !== null && s.c.grid[ROWS - 1][5] === NUISANCE && s.c.incoming === 0,
        risen ? `floor=${s.c.grid[ROWS - 1][5]} incoming=${s.c.incoming}` : 'never rose')
}

// ---- the attract demo stays a proof: no garbage rides the waterfall ----------
{
    const demo = makeDemo()
    let junk = 0
    for (let t = 0; t < 500 && !demo.end; t++) {
        step(demo)
        for (const e of demo.events) if (e.t === 'garbage' || e.t === 'rise') junk++
        demo.events.length = 0
    }
    check('the demo sends no garbage — the proof stays a proof',
        junk === 0 && demo.p.incoming === 0 && demo.c.incoming === 0 && demo.p.sent === 0, `junk=${junk}`)
}

// ---- the teeth are real: stone on a near-full well tops that side out --------
{
    const s = makeGame(13)
    const checker = (r, c) => ((r + c) % 2) + 1
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < 5; c++) s.c.grid[r][c] = checker(r, c)
    s.c.incoming = 6
    s.c.pair = { r: 9, c: 5, rot: 0, cols: [1, 2] }
    s.c.phase = 'fall'; s.c.fallT = 0
    for (let t = 0; t < 400 && !s.end; t++) step(s, {})
    check('stone landing on a near-full well tops that side out',
        s.end === 'topout' && s.winner === 'p', `end=${s.end} winner=${s.winner}`)
}

// ---- the soft-drop law --------------------------------------------------------
{
    const countToLand = (pad) => {
        const s = makeGame(7)
        for (let t = 0; t < 600; t++) {
            step(s, pad)
            if (s.events.some((e) => e.t === 'land' && e.side === 'p')) return t
            s.events.length = 0
        }
        return -1
    }
    const soft = countToLand({ down: true })
    const normal = countToLand({})
    check('soft drop lands faster than the fall', soft > 0 && normal > 0 && soft < normal, `soft=${soft} normal=${normal}`)
}

// ---- the top-out law ------------------------------------------------------------
{
    const s = makeGame(3)
    s.p.grid[1][2] = 1 // block the head of the well
    for (let t = 0; t < 60 && !s.end; t++) step(s, {})
    check('a blocked spawn tops that side out and ends the match', s.end === 'topout' && s.winner === 'c', `end=${s.end} winner=${s.winner}`)
}

// ---- slice 3: the hold law + the two-ahead queue ---------------------------------
{
    const s = makeGame(11)
    const p = s.p
    check('the queue is two ahead at spawn', p.next.length === 2 && p.next2.length === 2,
        `next=${p.next} next2=${p.next2}`)
    const first = [...p.pair.cols]
    const q1 = [...p.next]
    const q2 = [...p.next2]
    for (let t = 0; t < 8 && p.phase !== 'fall'; t++) { step(s, {}); s.events.length = 0 }
    check('the pair reaches the fall phase', p.phase === 'fall', `phase=${p.phase}`)
    step(s, { b: true })
    check('the hold is spoken', s.events.some((e) => e.t === 'hold' && e.side === 'p'))
    s.events.length = 0
    check('holding an empty slot banks the live pair', JSON.stringify(p.hold) === JSON.stringify(first), `hold=${p.hold}`)
    check('the queue head drops in as the live pair', JSON.stringify(p.pair.cols) === JSON.stringify(q1), `pair=${p.pair.cols}`)
    check('the queue advanced: the second became the next', JSON.stringify(p.next) === JSON.stringify(q2), `next=${p.next}`)
    check('the held pair re-spawns at the well head', p.phase === 'spawn' && p.pair.r === 1 && p.pair.rot === 0, `phase=${p.phase} r=${p.pair.r} rot=${p.pair.rot}`)
    // the law: once per pair — release, press again, nothing moves
    step(s, { b: false }); s.events.length = 0
    step(s, { b: true }); s.events.length = 0
    check('a second hold within the same pair does nothing',
        p.holdUsed === true && JSON.stringify(p.hold) === JSON.stringify(first) && JSON.stringify(p.pair.cols) === JSON.stringify(q1),
        `hold=${p.hold} pair=${p.pair.cols}`)
    // the slot re-arms with the next pair: soft-drop the live pair until it locks
    let rearmed = false
    for (let t = 0; t < 900 && !s.end; t++) {
        step(s, { down: true })
        s.events.length = 0
        if (!s.end && p.phase === 'spawn' && p.holdUsed === false && p.pair) { rearmed = true; break }
    }
    check('the slot re-arms with the next pair', rearmed && JSON.stringify(p.hold) === JSON.stringify(first), `hold=${p.hold} end=${s.end}`)
    // now stocked: the swap puts the banked pair back on the floor. The live
    // pair at this moment is q2 (q1 already landed), so q2 rides into the slot.
    step(s, { b: false }); s.events.length = 0
    step(s, { b: true }); s.events.length = 0
    check('a stocked slot swaps: the banked pair takes the floor',
        JSON.stringify(p.pair.cols) === JSON.stringify(first) && JSON.stringify(p.hold) === JSON.stringify(q2),
        `pair=${p.pair.cols} hold=${p.hold}`)
    // and the law again: the swapped pair may not be re-held
    step(s, { b: false }); s.events.length = 0
    step(s, { b: true }); s.events.length = 0
    check('the swapped pair cannot be re-held in the same turn',
        JSON.stringify(p.hold) === JSON.stringify(q2), `hold=${p.hold}`)
    // a hold while the well resolves is ignored
    const s2 = makeGame(5)
    s2.p.phase = 'settle'; s2.p.phaseT = 5
    step(s2, { b: true }); s2.events.length = 0
    check('a hold while the well resolves does nothing', s2.p.hold === null && s2.p.holdUsed === false, `hold=${s2.p.hold}`)
    // the attract demo pins its queue — the state stays total
    const d = makeDemo()
    check('the demo pins its two-ahead queue', d.p.next2.length === 2 && d.c.next2.length === 2)
}

// ---- the CPU is deterministic per seed ------------------------------------------
{
    const run = (seed) => {
        const s = makeGame(seed)
        const hashes = []
        for (let t = 0; t < 900; t++) { step(s, {}); hashes.push(stateHash(s)) }
        return { s, hashes }
    }
    const a = run(42), b = run(42), c = run(43)
    check('the same seed hashes the same match, tick for tick', a.hashes.every((h, i) => h === b.hashes[i]))
    check('a different seed diverges', a.hashes.some((h, i) => h !== c.hashes[i]))
}

// ---- a winnable match: a careful bot (built here on evalLanding) vs the
// simple CPU. Since slice 2 the stones fly both ways, so the well is under
// pressure from two directions — the law is unchanged: every match either ends
// with a top-out, or keeps PROGRESSING (score climbing, stack below the danger
// rows). Nothing may stall. ----
{
    const strongMove = (side) => {
        let best = null
        for (let rot = 0; rot < 4; rot++) for (let col = 0; col < COLS; col++) {
            const res = evalLanding(side.grid, side.pair.cols, col, rot)
            if (!res) continue
            const score = res.popped * 10 + res.chains * 30 - res.danger * 8
            if (!best || score > best.score) best = { col, rot, score }
        }
        return best || { col: side.pair.c, rot: side.pair.rot, score: 0 }
    }
    let ended = 0, pWins = 0, chain2 = 0, stalled = 0
    for (let seed = 1; seed <= 24; seed++) {
        const s = makeGame(seed)
        let score4000 = -1
        for (let t = 0; t < 6000 && !s.end; t++) {
            if (!s.p.plan) s.p.plan = strongMove(s.p)
            step(s, cpuPad(s, s.p))
            if (t === 3999) score4000 = s.p.score
        }
        if (s.end === 'topout') ended++
        if (s.winner === 'p') pWins++
        if (s.p.bestChain >= 2 || s.c.bestChain >= 2) chain2++
        if (!s.end) {
            // a match that survives must still be PROGRESSING: score climbing
            // over the last 2000 ticks, or a stack below the danger rows.
            let maxH = 0
            for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (s.p.grid[r][c]) { maxH = Math.max(maxH, ROWS - r); break }
            if (s.p.score <= score4000 && maxH > 8) stalled++
        }
    }
    check('matches end with a top-out or keep progressing — none stall', stalled === 0, `${stalled} stalled seeds`)
    check('the careful seat beats the simple CPU at least once in 24 seeds', pWins >= 1, `${pWins} wins, ${ended} ended`)
    check('real play produces a chain (×2 or better) — the slice\'s named chain', chain2 >= 1, `${chain2}/24 seeds`)
}

// ---- evalLanding reads the well honestly ------------------------------------------
{
    const g = emptyGrid()
    g[9][0] = 1; g[10][0] = 1; g[11][0] = 1
    const res = evalLanding(g, [1, 2], 0, 0) // a red pivot onto the red triple
    check('evalLanding sees the four-pop and the chain it starts', res && res.popped === 4 && res.chains === 1, res ? `popped=${res.popped} chains=${res.chains}` : 'null')
    const full = Array.from({ length: ROWS }, () => Array(COLS).fill(1))
    check('evalLanding refuses an occupied well', evalLanding(full, [1, 2], 0, 0) === null)
}

// ---- every action has a voice, and the pop climbs -----------------------------------
{
    check('every action has a synthesized voice', SFX_IDS.length >= 10 && SFX_IDS.every((id) =>
        Array.isArray(SFX[id]) && SFX[id].length > 0 &&
        SFX[id].every((v) => ['tone', 'sweep', 'noise', 'fanfare'].includes(v.k))), `${SFX_IDS.length} sfx`)
    const freqs = [1, 2, 3, 4, 5, 6].map((n) => SFX[`pop${n}`] && SFX[`pop${n}`][0].f)
    check('the pop pitch climbs one step per chain', freqs.every((f, i) => f > 0 && (i === 0 || f > freqs[i - 1])), freqs.join('<'))
    check('the attract copy cycles real lines', typeof PRESS === 'string' && PRESS.length > 0 && MESSAGES.length >= 6 && MESSAGES.every((m) => typeof m === 'string' && m.length > 0), `${MESSAGES.length} messages`)
}

// ---- #8232: the state is pure JSON — a restored game continues byte-exact ---------
// The contract's snapshot is JSON.parse(JSON.stringify(gs)): the day a function
// re-enters the state, the restored game dies on the first pair draw (that was
// the bug — side.rng/side.pairCols dropped, nextPair threw). This pin restores
// mid-game and runs it tick-for-tick against an identical twin; the in-browser
// contractcheck round-trip (snapshot → step → restore) is the second half.
{
    const a = makeGame(4242)
    for (let i = 0; i < 300; i++) step(a, { down: i % 7 === 0 })
    const b = JSON.parse(JSON.stringify(a)) // the contract's snapshot
    const c = JSON.parse(JSON.stringify(a)) // an identical twin
    let diverged = -1
    for (let i = 0; i < 300; i++) {
        const pad = { down: i % 7 === 0 }
        step(b, pad); step(c, pad)
        if (diverged < 0 && (stateHash(b) !== stateHash(c) || b.end !== c.end)) diverged = i
    }
    check('the JSON snapshot continues byte-exact (#8232)',
        diverged === -1 && typeof a.rngState === 'number' && JSON.stringify(JSON.parse(JSON.stringify(a))) === JSON.stringify(a),
        diverged === -1 ? `rngState ${a.rngState}` : `diverged at tick ${diverged}`)
    const g1 = makeGame(77), g2 = makeGame(77)
    check('the seeded stream is deterministic (#8232)',
        g1.p.next.join() === g2.p.next.join() && g1.p.next2.join() === g2.p.next2.join() && g1.rngState === g2.rngState)
}

// ---- mutants: prove the checks can fail ---------------------------------------------
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/chainreactioncheck.mjs'
    const MUTANTS = [
        ['the four-pop law becomes five', 'src/games/ChainReaction/sim.js', 'export const POP_AT = 4', 'export const POP_AT = 5'],
        ['the chain table flattens to ones', 'src/games/ChainReaction/sim.js', 'export const CHAIN_TABLE = [0, 1, 2, 4, 8, 16, 32, 64,', 'export const CHAIN_TABLE = [0, 1, 1, 1, 1, 1, 1, 1,'],
        ['the soft drop becomes the fall', 'src/games/ChainReaction/sim.js', 'export const SOFT_EVERY = 3', 'export const SOFT_EVERY = 26'],
        ['the blocked spawn never tops out', 'src/games/ChainReaction/sim.js', "s.end = 'topout'", "s.end = 'topoutX'"],
        ['gravity never re-settles', 'src/games/ChainReaction/sim.js', 'grid[write][c] = col', 'grid[r][c] = col'],
        ['the stones pop on their own', 'src/games/ChainReaction/sim.js', 'if (!col || col === NUISANCE || seen[r][c]) continue', 'if (!col || seen[r][c]) continue'],
        ['a single clear sends nothing', 'src/games/ChainReaction/sim.js', 'export const GARBAGE_TABLE = [0, 1, 2,', 'export const GARBAGE_TABLE = [0, 0, 0,'],
        ['the hold never locks out', 'src/games/ChainReaction/sim.js', 'if (side.holdUsed || !side.pair) return', 'if (!side.pair) return'],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { check(`mutant anchor: ${name}`, false, file); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, [CHILD], { encoding: 'utf8' })
        if (res.status !== 0) { died++; check(`mutant dies: ${name}`, true) }
        else check(`mutant dies: ${name}`, false, 'child passed despite the bug')
        pull(file)
    }
    check(`all ${MUTANTS.length} mutants die`, died === MUTANTS.length, `${died}/${MUTANTS.length}`)
}

if (fails.length) {
    console.error(`chainreactioncheck: ${fails.length} FAIL`)
    for (const f of fails) console.error(`  ✗ ${f}`)
    process.exit(1)
}
console.log(`chainreactioncheck: ${pass} audits pass`)
