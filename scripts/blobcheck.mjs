// blobcheck — BLOB BATTLE harness (#840). Node-only: boots the sim, audits the
// chain/garbage/counter rules tick-for-tick, proves determinism (seed + pad
// streams => identical hashes, the slotcheck law), pairs two full online boxes
// over an in-memory pipe (the lockstep law of #531 on the room layer's pad
// wire), and proves a match can be WON. Proven to fail by mutant (see README).

import {
    newGame, step, stateHash, findGroups, idx, pairCells, COLS, ROWS, GARBAGE, ROUNDS_TO_WIN, POP_FRAMES, winPresentation,
} from '../src/games/BlobBattle/sim.js'
import { makeCpu, choosePlacement, TIERS, TIER_ORDER, cycleTier } from '../src/games/BlobBattle/planner.js'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createLockStep } from '../src/utils/lockstep.js'
import { SEATS, PAD_DELAY, HASH_EVERY, toWire, assemblePads, randomCode, boardFor } from '../src/games/BlobBattle/net.js'

let pass = 0, fail = 0
const ok = (cond, name) => { if (cond) { pass++; console.log(`  ok  ${name}`) } else { fail++; console.log(`  FAIL ${name}`) } }

console.log('boot')
{
    const s = newGame(1, 2)
    ok(s.tick === 0 && !s.over, 'fresh match at tick 0')
    ok(!!s.wells[0].cur && !!s.wells[1].cur, 'both wells spawn a pair')
    ok(s.wells[0].cur.x === 2 && s.wells[0].cur.y === 1 && s.wells[0].cur.rot === 3, 'pair spawns VERTICAL top-center (col 2, the 1991 posture)')
    for (let t = 0; t < 120; t++) step(s, [{}, {}])
    ok(s.tick === 120 && !s.over, 'idle ticks advance without error')
}

console.log('spawn posture round (#13108) — the 1991 vertical spawn')
{
    // The original's I-block "starts vertically rotate around the lower one"
    // and the death square is "the first row, third column" (code198x via
    // #13108 item 1). The sim rotates about the FIRST orb, so the pivot (c1)
    // is the LOWER orb: the pair stands in column 2 at rows 1 + 0.
    const s = newGame(1, 1)
    const w = s.wells[0]
    const [lo, hi] = pairCells(w.cur.x, w.cur.y, w.cur.rot)
    ok(lo[0] === 1 && lo[1] === 2 && hi[0] === 0 && hi[1] === 2, 'the pair stands vertical in column 2, the pivot (c1) the LOWER orb')
    // CW from the vertical spawn swings the child RIGHT along the spawn row;
    // the pivot never moves — "rotate around the lower one" made observable.
    const s2 = newGame(1, 1)
    step(s2, [{ rot: true }])
    ok(s2.wells[0].cur.rot === 0, 'CW from the vertical spawn: rot 3 -> 0')
    const cw = pairCells(s2.wells[0].cur.x, s2.wells[0].cur.y, s2.wells[0].cur.rot)
    ok(cw[0][0] === 1 && cw[0][1] === 2 && cw[1][0] === 1 && cw[1][1] === 3, 'CW keeps the pivot at (1,2) and swings the child right')
    // CCW swings the child left — both ways, the pivot holds.
    const s3 = newGame(1, 1)
    step(s3, [{ ccw: true }])
    ok(s3.wells[0].cur.rot === 2, 'CCW from the vertical spawn: rot 3 -> 2')
    const ccw = pairCells(s3.wells[0].cur.x, s3.wells[0].cur.y, s3.wells[0].cur.rot)
    ok(ccw[0][0] === 1 && ccw[0][1] === 2 && ccw[1][0] === 1 && ccw[1][1] === 1, 'CCW keeps the pivot at (1,2) and swings the child left')
}
{
    // The death square — "the first row, third column" — is (0,2), the upper
    // orb's cell: occupied at spawn, the well tops out. And the LAW CHANGE:
    // the death zone is ONE column wide now — the old horizontal spawn made
    // columns 2-3 both fatal, a col-3 stack at row 0 must no longer kill.
    const s = newGame(2, 1)
    const w = s.wells[0]
    w.board[idx(0, 2)] = 1
    w.phase = 'drop'; w.phaseT = 0 // force the respawn this tick
    step(s, [{}])
    ok(w.over && w.phase === 'over', 'the death square (row 0, col 2) occupied: the spawn tops the well out')
    const s2 = newGame(2, 1)
    const w2 = s2.wells[0]
    w2.board.fill(0)
    for (let r = 0; r < ROWS; r++) w2.board[idx(r, 3)] = 1 // col 3 stacked to the ceiling
    w2.phase = 'drop'; w2.phaseT = 0
    step(s2, [{}])
    ok(!w2.over && !!w2.cur, 'a col-3 stack no longer tops out — the death zone is the spawn column alone')
}

console.log('rules — groups, chains, attacks, counter, garbage')
{
    // 3 connected never pops, 4 does
    const s = newGame(5, 1)
    const w = s.wells[0]
    w.board.fill(0)
    w.board[idx(11, 0)] = 1; w.board[idx(11, 1)] = 1; w.board[idx(11, 2)] = 1
    ok(findGroups(w.board).length === 0, 'three in a row does not pop')
    w.board[idx(10, 2)] = 1
    ok(findGroups(w.board).length === 1, 'an L of four pops')
    const g = findGroups(w.board)[0]
    ok(g.cells.length === 4 && g.color === 1, 'group carries its color and size')
    w.board[idx(10, 1)] = 2
    ok(findGroups(w.board).find((x) => x.color === 2) === undefined, 'a lone other color is not a group')
}
{
    // genuine 2-chain: pop 6, collapse aligns 4 more -> chain 2 -> send 1 row
    const s = newGame(99, 1)
    const w = s.wells[0], rival = s.wells[1]
    w.board.fill(0)
    for (let c = 0; c < 3; c++) w.board[idx(11, c)] = 1
    w.board[idx(10, 0)] = 1
    w.board[idx(9, 2)] = 2; w.board[idx(9, 3)] = 2
    w.board[idx(10, 4)] = 2; w.board[idx(10, 5)] = 2
    w.cur = { x: 0, y: 0, rot: 1, c1: 1, c2: 1 }
    const chains = [], sends = []
    for (let t = 0; t < 300; t++) {
        step(s, [{ down: true }])
        while (s.events.length) {
            const e = s.events.shift()
            if (e.t === 'pop' && e.seat === 0) chains.push(e.chain)
            if (e.t === 'send' && e.seat === 0) sends.push(e.rows)
        }
    }
    ok(chains[0] === 1 && chains[1] === 2, 'the collapse re-pops: chain reaches 2')
    ok(sends.length === 1 && sends[0] === 1, 'a 2-chain sends exactly 1 row')
    ok(rival.pending === 1 && rival.holes.length === 1 && rival.holes[0] >= 0 && rival.holes[0] < COLS, 'the row queues against the rival with a legal hole')
}
{
    // big group extra: an eight-pop on chain 1 sends 1 (8/4-1)
    const s = newGame(7, 1)
    const w = s.wells[0], rival = s.wells[1]
    w.board.fill(0)
    for (let c = 0; c < COLS; c++) { w.board[idx(11, c)] = 3 }
    w.board[idx(10, 0)] = 3; w.board[idx(10, 1)] = 3
    w.cur = null
    const sends = []
    step(s, [{}] )
    // lock nothing: seed via the pop path directly — drop a pair into place instead:
    w.cur = { x: 2, y: 0, rot: 0, c1: 3, c2: 3 }
    for (let t = 0; t < 200; t++) {
        step(s, [{ drop: t === 10, down: false }])
        while (s.events.length) { const e = s.events.shift(); if (e.t === 'send' && e.seat === 0) sends.push(e.rows) }
    }
    ok(sends.length >= 1 && sends[0] === 1, 'an eight-orb pop on chain 1 sends one extra row')
    void rival
}
{
    // the offset law (#11553) — garbage offsets garbage: a cascade's attack
    // cancels queued rows one-for-one, the surplus rains, the remainder lands.
    // Setup: 3 rows queued; a ten-orb single pop earns attack 1 (chain 1 +
    // one size extra) -> exactly 1 row countered, the other 2 land.
    const s = newGame(11, 1)
    const w = s.wells[0]
    w.board.fill(0)
    for (let c = 0; c < COLS; c++) { w.board[idx(11, c)] = GARBAGE; w.board[idx(10, c)] = 2 }
    w.board[idx(9, 2)] = 2; w.board[idx(9, 3)] = 2
    w.pending = 3
    w.holes = [0, 1, 2]
    w.cur = { x: 2, y: 0, rot: 0, c1: 2, c2: 2 }
    const ev = []
    for (let t = 0; t < 200; t++) {
        step(s, [{ drop: t === 8 }])
        while (s.events.length) { const e = s.events.shift(); if (e.seat === 0 || e.t === 'counter' || e.t === 'garbage') ev.push(e.t + (e.rows !== undefined ? e.rows : '')) }
    }
    ok(ev.some((x) => x === 'counter1'), 'the offset prices the defence: a 1-row attack counters exactly 1 of the 3 queued rows')
    ok(ev.some((x) => x === 'garbage2'), 'the queue remainder lands — the headline mechanic is real in play')
    ok(w.pending === 0, 'the landed queue empties')
    ok(w.board[idx(11, 0)] === 0 && w.board[idx(11, 1)] === GARBAGE, 'the earliest-sent row lands at the bottom with its hole punched')
    ok(w.board[idx(10, 1)] === 0 && w.board[idx(10, 0)] === GARBAGE, 'the second row keeps its own hole (holes stay paired to their rows)')
}
{
    // full offset + surplus: a twelve-orb single pop earns attack 2 against
    // 1 queued row — the row is countered whole and the surplus still rains.
    const s = newGame(12, 1)
    const w = s.wells[0], rival = s.wells[1]
    w.board.fill(0)
    for (let c = 0; c < COLS; c++) w.board[idx(11, c)] = 1
    for (let c = 0; c < 4; c++) w.board[idx(10, c)] = 1
    w.pending = 1
    w.holes = [2]
    w.cur = { x: 4, y: 0, rot: 0, c1: 1, c2: 1 }
    const ev = []
    for (let t = 0; t < 200; t++) {
        step(s, [{ drop: t === 8 }])
        while (s.events.length) { const e = s.events.shift(); if (e.seat === 0 || e.t === 'counter' || e.t === 'garbage' || e.t === 'send') ev.push(e.t + (e.rows !== undefined ? e.rows : '')) }
    }
    ok(ev.some((x) => x === 'counter1'), 'the bigger attack counters the queued row whole')
    ok(rival.pending === 1 && rival.holes.length === 1, 'the surplus attack still rains: 1 row queues against the rival')
    ok(!ev.some((x) => x.startsWith('garbage')), 'a fully offset queue never lands')
}
{
    // a chain-1 single (attack 0) cancels nothing — the whole queue lands.
    // The old all-or-nothing counter wiped it for free; the offset law prices
    // the defence at exactly the attack earned.
    const s = newGame(13, 1)
    const w = s.wells[0]
    w.board.fill(0)
    for (let c = 0; c < 3; c++) w.board[idx(11, c)] = 1
    w.pending = 2
    w.holes = [3, 4]
    w.cur = { x: 3, y: 0, rot: 0, c1: 1, c2: 1 }
    const ev = []
    for (let t = 0; t < 200; t++) {
        step(s, [{ drop: t === 8 }])
        while (s.events.length) { const e = s.events.shift(); if (e.seat === 0 || e.t === 'counter' || e.t === 'garbage') ev.push(e.t + (e.rows !== undefined ? e.rows : '')) }
    }
    ok(!ev.some((x) => x.startsWith('counter')), 'a single pop sends no attack and counters nothing')
    ok(ev.some((x) => x === 'garbage2'), 'the whole queue lands after the warning beat')
    ok(w.board[idx(11, 3)] === 0 && w.board[idx(10, 4)] === 0, 'the landed rows keep their punched holes')
    ok(w.board[idx(11, 0)] === GARBAGE && w.board[idx(10, 0)] === GARBAGE, 'the landed rows are grey')
}
{
    // garbage lands when nothing is cleared: stack rises, bottom rows are grey
    const s = newGame(13, 1)
    const w = s.wells[0]
    w.board.fill(0)
    w.board[idx(11, 3)] = 4
    w.pending = 2
    w.holes = [5, 4]
    w.cur = { x: 0, y: 0, rot: 0, c1: 1, c2: 4 }
    let landed = 0
    for (let t = 0; t < 200; t++) {
        step(s, [{ drop: t === 8 }, {}])
        while (s.events.length) { const e = s.events.shift(); if (e.t === 'garbage' && e.seat === 0) landed = e.rows }
        if (landed) break
    }
    ok(landed === 2, 'queued garbage lands after its warning beat')
    ok(w.board[idx(11, 3)] === GARBAGE || w.board[idx(11, 5)] === 0, 'landed rows are grey with a punched hole')
    ok(w.board[idx(11, 3)] === GARBAGE && w.board[idx(9, 3)] === 4, 'the stack rode up on top of the garbage')
}
{
    // the landing must not SMEAR (#11553): a varied stack rides up whole.
    // The old bottom-up walk overwrote each source row before it was read —
    // every landing copied the old bottom row over the whole well and topped
    // it out a few ticks later. The offset law made landings common enough
    // to surface it; this block is load-bearing against the old walk.
    const s = newGame(14, 1)
    const w = s.wells[0]
    w.board.fill(0)
    w.board[idx(11, 0)] = 1; w.board[idx(11, 1)] = 2
    w.board[idx(10, 2)] = 3
    w.board[idx(9, 4)] = 4
    w.pending = 2
    w.holes = [5, 4]
    w.cur = null
    w.phase = 'land'
    w.phaseT = 2
    for (let t = 0; t < 6; t++) step(s, [{}, {}])
    ok(w.board[idx(9, 0)] === 1 && w.board[idx(9, 1)] === 2, 'the bottom row rides up two rows, cell for cell')
    ok(w.board[idx(8, 2)] === 3 && w.board[idx(7, 4)] === 4, 'the floating orbs ride up too — no smear')
    ok(w.board[idx(0, 0)] === 0 && w.board[idx(6, 3)] === 0, 'the well above the stack stays empty')
    ok(w.board[idx(11, 5)] === 0 && w.board[idx(10, 4)] === 0, 'the two landed rows keep their punched holes')
    ok(w.board[idx(11, 0)] === GARBAGE && w.board[idx(10, 2)] === GARBAGE, 'the landed rows are grey')
}

console.log('match — rounds and a winner')
{
    // seat 0 idles, CPU seat 1 stacks garbage rows into seat 0 until it tops out
    const s = newGame(3, 2)
    const cpu2 = makeCpu(3)
    for (let t = 0; t < 12000 && !s.over; t++) step(s, [{}, cpu2(s.wells[1])])
    ok(s.over && s.winner === 1 && s.wells[1].rounds >= ROUNDS_TO_WIN, 'the CPU wins the match against an idle seat')
}

console.log('determinism — seed + pads => identical hashes')
{
    function run(seed, scriptCpu) {
        const s = newGame(seed, 2)
        const p1 = makeCpu(seed), p2 = scriptCpu
        const hashes = []
        for (let t = 0; t < 2500 && !s.over; t++) {
            step(s, [p1(s.wells[0]), p2(s.wells[1])])
            hashes.push(stateHash(s))
        }
        return { hashes, s }
    }
    const a = run(777, makeCpu(4242))
    const b = run(777, makeCpu(4242))
    ok(a.hashes.length === b.hashes.length && a.hashes.every((h, i) => h === b.hashes[i]), `two identical runs hash-equal for ${a.hashes.length} ticks`)
    const c = run(778, makeCpu(4242))
    ok(!(c.hashes.length === a.hashes.length && c.hashes.every((h, i) => h === a.hashes[i])), 'a different seed diverges')
    // recorded stream replay (slotcheck law)
    const rec = []
    const s = newGame(777, 2)
    const p1 = makeCpu(777)
    const p2rec = makeCpu(4242)
    for (let t = 0; t < a.hashes.length; t++) { const p = p2rec(s.wells[1]); rec.push(toWire(p)); step(s, [p1(s.wells[0]), p]) }
    const hashes2 = []
    const s2 = newGame(777, 2)
    const p1b = makeCpu(777)
    for (let t = 0; t < rec.length; t++) { const p = rec[t]; step(s2, [p1b(s2.wells[0]), { left: p.l, right: p.r, down: p.d, rot: p.a, drop: p.s }]); hashes2.push(stateHash(s2)) }
    ok(hashes2.every((h, i) => h === a.hashes[i]), 'replaying the recorded pad stream reproduces every hash')
}

console.log('theater (#863) — next-pair preview and collapse slide')
{
    const s = newGame(21, 1)
    const w = s.wells[0]
    ok(Array.isArray(w.next) && w.next.length === 2 && w.next.every((c) => c >= 1 && c <= 4), 'the NEXT preview is drawn at game start')
    const pre = [...w.next]
    for (let t = 0; t < 300 && w.phase !== 'fall'; t++) step(s, [{ drop: t === 8 }])
    ok(w.phase === 'fall' && w.cur && w.cur.c1 === pre[0] && w.cur.c2 === pre[1], 'the previewed pair is the pair that spawns')
    ok(Array.isArray(w.next) && w.next.every((c) => c >= 1 && c <= 4), 'a fresh pair is drawn for the preview after the swap')
    const sig = (seed) => {
        const s2 = newGame(seed, 1)
        const out = []
        for (let t = 0; t < 600; t++) { step(s2, [{}]); out.push(s2.wells[0].next[0] * 8 + s2.wells[0].next[1], s2.wells[0].cur ? s2.wells[0].cur.c1 * 8 + s2.wells[0].cur.c2 : 0) }
        return out.join(',')
    }
    ok(sig(555) === sig(555) && sig(555) !== sig(556), 'the preview stream is deterministic per seed')
}
{
    const s = newGame(31, 1)
    const w = s.wells[0]
    w.board.fill(0)
    for (let c = 0; c < 3; c++) w.board[idx(11, c)] = 1
    w.board[idx(10, 2)] = 1
    w.board[idx(7, 5)] = 2
    w.cur = { x: 0, y: 0, rot: 0, c1: 1, c2: 1 }
    for (let t = 0; t < 300; t++) {
        step(s, [{ drop: t === 8 }])
        while (s.events.length) s.events.shift()
        if (w.phase === 'drop' && w.slide.length) break
    }
    ok(w.phase === 'drop' && w.slide.length === 1, 'the collapse records how far each orb fell')
    const e = w.slide[0]
    ok(e && e.c === 5 && e.r === 11 && e.dy === -4, 'the survivor at (11,5) fell exactly four rows')
    while (w.phase !== 'fall') { step(s, [{}]); while (s.events.length) s.events.shift() }
    ok(w.slide.length === 0, 'slide data clears when the next pair spawns')
}

console.log('DAS (#863) — repeat-on-hold tuned for thumbs')
{
    // The slide's repeat-on-hold, tick-for-tick. A tap is the press step (one
    // cell); holding then auto-repeats after the tuned delay. The timing IS the
    // gate: a keyboard-tight DAS_DELAY of 12 lands the first repeat on frame 13
    // (a thumb waits 200 ms, sluggish in a fast-falling battler) and reddens the
    // frame-9 assertion; the tuned 8 lands it on frame 9. Kept global on purpose
    // — it is the one DAS both online boxes apply to the same held pad stream.
    const s = newGame(41, 1)
    const w = s.wells[0]
    w.board.fill(0)
    w.cur = { x: COLS - 2, y: 0, rot: 0, c1: 1, c2: 2 }
    w.dasDir = 0; w.dasF = 0
    step(s, [{ left: true }, {}])
    ok(w.cur.x === COLS - 3, 'a tap slides the pair exactly one cell (the press step)')

    w.cur.x = COLS - 2; w.dasDir = 0; w.dasF = 0
    const moves = []
    let prev = COLS - 2
    for (let f = 1; f <= 24; f++) {
        step(s, [{ left: true }, {}])
        if (w.cur.x !== prev) { moves.push(f); prev = w.cur.x }
    }
    ok(moves[0] === 1, 'the press step moves on frame 1')
    ok(moves[1] === 9, `the first auto-repeat is at frame 9 — the tuned 8-frame thumb delay (a keyboard-tight 12 would land at 13)`)
    ok(moves[2] - moves[1] === 4 && moves[3] - moves[2] === 4, 'then it repeats every 4 frames')
    ok(prev === 0 && moves.length === 4, `a held slide crosses the well (col ${COLS - 2} -> 0) in ${moves.length} moves by frame ${moves[moves.length - 1]}`)
}

console.log('both ways round (#13098 scout r2) — the cabinet turns anticlockwise too')
{
    // Puyo Nexus "Basic rules": "You can also rotate the group clockwise OR
    // anticlockwise by pressing an action button" — the arcade's own description
    // says "rotated in either direction". CCW is rot - 1 about the same pivot,
    // blocked by the same fits() wall (the original's wedge rule falls out too).
    const s = newGame(77, 1)
    const w = s.wells[0]
    w.board.fill(0)
    // mid-well with room on every side: every turn lands
    w.cur = { x: 2, y: 5, rot: 0, c1: 1, c2: 2 }
    step(s, [{ ccw: true }, {}])
    ok(w.cur.rot === 3, 'a CCW pad edge turns the pair anticlockwise (rot 0 -> 3)')
    ok(s.events.some((e) => e.t === 'rotccw' && e.seat === 0), "the turn rides a rotccw event (the renderer's lower note)")

    // edge, not level: holding turns once — the rot law
    const r0 = w.cur.rot
    step(s, [{ ccw: true }, {}])
    ok(w.cur.rot === r0, 'a HELD ccw does not repeat — one turn per press')

    // both edges on one frame (two fingers): fixed order, net zero when both fit
    w.cur.rot = 0; w.prevRot = false; w.prevCcw = false
    step(s, [{ rot: true, ccw: true }, {}])
    ok(w.cur.rot === 0, 'both edges on one frame: CW fires first, CCW answers — net zero')

    // the top row's ceiling (the spawn is vertical since #13108, so this is
    // the garbage-shove shape, not the spawn): CCW from rot 0 at row 0 needs
    // the child ABOVE — row -1: blocked by the ceiling.
    w.cur = { x: 2, y: 0, rot: 0, c1: 1, c2: 2 }
    w.prevRot = false; w.prevCcw = false
    step(s, [{ ccw: true }, {}])
    ok(w.cur.rot === 0, 'CCW at the top row is blocked by the ceiling (child above row -1)')
    step(s, [{ rot: true }, {}])
    ok(w.cur.rot === 1, 'CW at the top row still works (child below)')

    // the wall: CCW would push the child out of the board
    w.cur = { x: 0, y: 5, rot: 3, c1: 1, c2: 2 }
    w.prevRot = false; w.prevCcw = false
    step(s, [{ ccw: true }, {}])
    ok(w.cur.rot === 3, 'CCW at the left wall is blocked — the child would leave the board')

    // the wire's reserved sixth bit carries the turn, both ways
    const m0 = new Map([[3, toWire({ left: true, ccw: true })]])
    const [p0] = assemblePads(m0, new Map(), 3)
    ok(p0.ccw === true && p0.left === true, 'the u bit rides the wire and decodes back into ccw')
    const [q0] = assemblePads(new Map([[3, { l: true, r: false, u: false, d: false, a: false, s: false }]]), new Map(), 3)
    ok(q0.ccw === false, 'a legacy six-bit pad (u false) decodes to no turn — old wires keep stepping')

    // the determinism law, extended: a ccw-bearing pad stream replays hash-equal
    const script = (k) => ({ left: k % 17 === 0, right: k % 23 === 0, rot: k % 31 === 15, ccw: k % 31 === 22, drop: k % 97 === 96 })
    const run = () => { const g = newGame(0xc0ffee, 1); for (let k = 0; k < 400 && !g.over; k++) step(g, [script(k), {}]); return stateHash(g) }
    ok(run() === run(), 'a ccw-bearing pad stream replays hash-equal (the determinism law)')
}

console.log('online — two boxes over an in-memory pipe')
{
    function box(seat) {
        const pads = [new Map(), new Map()]
        const b = {
            seat, pads, gs: null, local: null, desync: false, ls: null,
            receive(m) {
                if (m.t === 'pad') { b.ls.gotPad(m.k | 0, m.p); pads[m.s | 0].set(m.k | 0, m.p) }
                else if (m.t === 'hs') { const r = b.ls.gotHash(m.k | 0, m.h >>> 0); if (r && r.desync !== undefined) b.desync = true }
            },
        }
        return b
    }
    const seed = 0xf00d
    const A = box(0), B = box(1)
    A.ls = createLockStep({ delay: PAD_DELAY, hashEvery: HASH_EVERY, send: (m) => { if (m.t === 'pad') A.pads[0].set(m.k, m.p); B.receive(Object.assign({ s: 0 }, m)) } })
    B.ls = createLockStep({ delay: PAD_DELAY, hashEvery: HASH_EVERY, send: (m) => { if (m.t === 'pad') B.pads[1].set(m.k, m.p); A.receive(Object.assign({ s: 1 }, m)) } })
    A.gs = newGame(seed, 2); B.gs = newGame(seed, 2)
    A.local = makeCpu(seed ^ 1); B.local = makeCpu(seed ^ 2)
    let mismatch = -1, checked = 0
    for (let k = 0; k < 2000 && !A.gs.over; k++) {
        for (const b of [A, B]) {
            const keys = b.local(b.gs.wells[b.seat])
            b.ls.pumpTo(k + PAD_DELAY, () => toWire(keys))
        }
        if (!A.ls.ready(k) || !B.ls.ready(k)) continue
        step(A.gs, assemblePads(A.pads[0], A.pads[1], k))
        step(B.gs, assemblePads(B.pads[0], B.pads[1], k))
        if (k % HASH_EVERY === 0) {
            const ha = A.ls.hash(k, stateHash(A.gs))
            const hb = B.ls.hash(k, stateHash(B.gs))
            checked++
            if ((ha && ha.desync !== undefined) || (hb && hb.desync !== undefined)) mismatch = k
            A.ls.prune(k); B.ls.prune(k)
        }
    }
    ok(A.gs.tick === B.gs.tick && A.gs.tick > 500, `both boxes advanced ${A.gs.tick} ticks in lockstep`)
    ok(checked > 15 && mismatch === -1, `${checked} hash checkpoints, zero desyncs`)
    ok(stateHash(A.gs) === stateHash(B.gs), 'the two boxes finish on the same state hash')
    ok(!A.desync && !B.desync, 'neither box flagged a desync')
    ok(boardFor(0) === 0 && boardFor(1) === 1, 'seat->board mapping is canonical')
    const codes = new Set()
    for (let i = 0; i < 200; i++) codes.add(randomCode())
    ok([...codes].every((c) => /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/.test(c)) && codes.size > 100, 'room codes avoid I/O/0/1 (the SSX lesson)')
}

console.log('online — re-join resyncs after a desync (#863)')
{
    // the re-join law: a frozen match is restarted clean on a FRESH seed with a
    // reset lockstep and emptied pad mirrors — the host re-kicks 'go' and both
    // boxes ride the same start path, so a desync no longer means "refresh".
    const mkBox = (seat) => {
        const pads = [new Map(), new Map()]
        const b = {
            seat, pads, gs: null, local: null, desync: false, ls: null,
            receive(m) {
                if (m.t === 'pad') { b.ls.gotPad(m.k | 0, m.p); pads[m.s | 0].set(m.k | 0, m.p) }
                else if (m.t === 'hs') { const r = b.ls.gotHash(m.k | 0, m.h >>> 0); if (r && r.desync !== undefined) b.desync = true }
            },
        }
        return b
    }
    const A = mkBox(0), B = mkBox(1)
    const wire = () => {
        A.ls = createLockStep({ delay: PAD_DELAY, hashEvery: HASH_EVERY, send: (m) => { if (m.t === 'pad') A.pads[0].set(m.k, m.p); B.receive(Object.assign({ s: 0 }, m)) } })
        B.ls = createLockStep({ delay: PAD_DELAY, hashEvery: HASH_EVERY, send: (m) => { if (m.t === 'pad') B.pads[1].set(m.k, m.p); A.receive(Object.assign({ s: 1 }, m)) } })
    }
    const mkGs = (s) => { A.gs = newGame(s, 2); B.gs = newGame(s, 2); A.local = makeCpu(s ^ 1); B.local = makeCpu(s ^ 2); A.desync = false; B.desync = false }
    // advance the locked pair from its current tick to `to`; freeze on the first
    // desync (the on-screen law). returns { desyncAt, checked, ticks }.
    const advance = (to) => {
        let desyncAt = -1, checked = 0
        for (let k = A.gs.tick; k < to && !A.gs.over; k++) {
            for (const b of [A, B]) b.ls.pumpTo(k + PAD_DELAY, () => toWire(b.local(b.gs.wells[b.seat])))
            if (!A.ls.ready(k) || !B.ls.ready(k)) continue
            step(A.gs, assemblePads(A.pads[0], A.pads[1], k))
            step(B.gs, assemblePads(B.pads[0], B.pads[1], k))
            if (k % HASH_EVERY === 0) {
                const ha = A.ls.hash(k, stateHash(A.gs))
                const hb = B.ls.hash(k, stateHash(B.gs))
                checked++
                if ((ha && ha.desync !== undefined) || (hb && hb.desync !== undefined)) { desyncAt = k; break }
                A.ls.prune(k); B.ls.prune(k)
            }
        }
        return { desyncAt, checked, ticks: A.gs.tick }
    }
    const rejoin = (seed) => { wire(); A.pads[0].clear(); A.pads[1].clear(); B.pads[0].clear(); B.pads[1].clear(); mkGs(seed) }

    wire(); mkGs(0xa11ce)
    let r = advance(180)
    ok(r.desyncAt === -1 && stateHash(A.gs) === stateHash(B.gs), `the pair runs clean to tick ${r.ticks} (${r.checked} checkpoints, no desync)`)
    // Diverge box B by ONE score point — the hash covers the score and nothing
    // can erase an offset (score only accumulates; both boxes earn equally, B
    // stays +1 ahead, so every checkpoint disagrees). A BOARD cell used to be
    // the injection — but a cell's value is trajectory-dependent: under the
    // #13108 vertical spawn the cell already holds the same color in BOTH
    // boxes at the flip tick, so the write is a no-op and the divergence never
    // exists (measured: (11,0) = 3 in both boxes at tick 180). The law tested
    // is unchanged: the lockstep catches ANY divergence at the next hash
    // checkpoint and freezes both boxes on the same tick.
    B.gs.wells[1].score += 1 // box B's score offsets -> the two sims diverge
    r = advance(240)
    ok(r.desyncAt !== -1, `a diverged box is caught at the next hash checkpoint (tick ${r.desyncAt})`)
    ok(A.gs.tick === B.gs.tick, 'both boxes froze on the same tick at the desync')
    rejoin(0x5eed) // fresh seed + reset lockstep + emptied pad mirrors
    ok(stateHash(A.gs) === stateHash(B.gs), 'the re-joined pair starts on an identical fresh state')
    r = advance(1200)
    ok(r.desyncAt === -1 && r.ticks > 300 && stateHash(A.gs) === stateHash(B.gs), `after re-join the pair resyncs, advances and holds (${r.ticks} ticks, ${r.checked} checkpoints, zero desyncs)`)
}

console.log('planner competence — the autopilot chains')
{
    const s = newGame(0xbeef, 2)
    const c1 = makeCpu(0xbeef), c2 = makeCpu(0xd00d)
    let pops = 0, maxChain = 0, sends = 0
    for (let t = 0; t < 8000 && !s.over; t++) {
        step(s, [c1(s.wells[0]), c2(s.wells[1])])
        while (s.events.length) {
            const e = s.events.shift()
            if (e.t === 'pop') { pops++; if (e.chain > maxChain) maxChain = e.chain }
            if (e.t === 'send') sends++
        }
    }
    ok(pops > 20, `the CPU pops organically (${pops} pops)`)
    ok(maxChain >= 2, `the CPU chains (max ${maxChain})`)
    ok(sends > 0 && maxChain >= 2, `the CPU attacks over a long run (${sends} sends, chains to ${maxChain})`)
    const p = choosePlacement(s.wells[0])
    ok(p === null || Number.isFinite(p.score), 'choosePlacement answers a scored plan')
}

console.log('CPU tiers (#863) — the arcade ladder')
{
    // determinism per rung: same seed + same tier => identical hash stream
    const stream = (seed, tier, ticks) => {
        const s = newGame(seed, 2)
        const c0 = makeCpu(seed ^ 0x1, tier), c1 = makeCpu(seed ^ 0x2, tier)
        const h = []
        for (let t = 0; t < ticks && !s.over; t++) { step(s, [c0(s.wells[0]), c1(s.wells[1])]); h.push(stateHash(s)) }
        return h
    }
    for (const tier of ['easy', 'normal', 'hard']) {
        const a = stream(0xc0de, tier, 1500), b = stream(0xc0de, tier, 1500)
        ok(a.every((x, i) => x === b[i]), `${tier} tier is deterministic per seed (${a.length} ticks)`)
    }
    const hh = stream(0xc0de, 'hard', 1500), ee = stream(0xc0de, 'easy', 1500)
    ok(hh.some((x, i) => x !== ee[i]) || hh.length !== ee.length, 'the ladder rungs differ (expert stream != beginner stream)')

    // the expert plans deeper chains and out-chains the beginner (aggregate over
    // fixed seeds — a beginner that stops missing or an expert that stops planning
    // deeper reddens this)
    const SEEDS = [0xbeef, 0xabcd, 0x1357, 0x2468, 0xdead]
    let csH = 0, csE = 0
    for (const sd of SEEDS) {
        const s = newGame(sd, 2)
        const c0 = makeCpu(sd ^ 0x1, 'hard'), c1 = makeCpu(sd ^ 0x2, 'easy')
        for (let t = 0; t < 6000 && !s.over; t++) {
            step(s, [c0(s.wells[0]), c1(s.wells[1])])
            while (s.events.length) { const e = s.events.shift(); if (e.t === 'pop') { if (e.seat === 0) csH += e.chain; else csE += e.chain } }
        }
    }
    ok(csH > csE, `the expert out-chains the beginner (${csH} vs ${csE} chain steps)`)

    // the beginner is sluggish: vs an idle seat, over a fixed window it locks
    // fewer pairs than the expert (its drops carry more human jitter)
    const lockCount = (seed, tier, ticks) => {
        const s = newGame(seed, 2); const c = makeCpu(seed ^ 0x7, tier); let locks = 0
        for (let t = 0; t < ticks; t++) { step(s, [c(s.wells[0]), {}]); while (s.events.length) { const e = s.events.shift(); if (e.t === 'lock' && e.seat === 0) locks++ } }
        return locks
    }
    let hardL = 0, easyL = 0
    for (const sd of SEEDS) { hardL += lockCount(sd, 'hard', 900); easyL += lockCount(sd, 'easy', 900) }
    ok(hardL > easyL, `the expert drops faster (${hardL} vs ${easyL} locks vs an idle seat)`)
}

console.log('win screen (#863) — the result podium script')
{
    // a finished match: seat 1 (the CPU) took it 2-0 against an idle seat 0.
    // winPresentation is the single source the renderer uses for the podium, so
    // a winner/loser swap or a wrong youWin/title reddens these in plain Node.
    const s = newGame(5, 2)
    s.wells[0].rounds = 0; s.wells[1].rounds = 2
    s.wells[0].score = 240; s.wells[1].score = 980
    s.over = true; s.winner = 1
    const p = winPresentation(s, 'cpu')
    ok(p.winner === 1 && p.loser === 0, 'the winner is crowned, the loser is on the spill side')
    ok(p.youWin === false && p.title === 'YOU LOSE', 'solo: losing to the CPU reads YOU LOSE')
    ok(p.rounds[0] === 0 && p.rounds[1] === 2 && p.scores[0] === 240 && p.scores[1] === 980, 'the podium carries the real rounds and points')
    ok(winPresentation(s, 'online', 1).youWin === true && winPresentation(s, 'online', 1).title === 'YOU WIN', 'online: the winning seat reads YOU WIN')
    ok(winPresentation(s, 'online', 0).youWin === false && winPresentation(s, 'online', 0).title === 'YOU LOSE', 'online: the losing seat reads YOU LOSE')
    ok(winPresentation(s, 'local').title === 'P2 WINS', 'local 2P: the headline names the seat, not YOU')

    // the gravity speed-up tick: a round that is NOT the last one tightens
    // gravity (a tick) and continues; the final round does not tick (fanfare).
    const g = newGame(17, 2)
    g.wells[0].over = true // seat 0 tops out -> seat 1 wins a round
    const b1 = g.events.length
    step(g, [{}, {}])
    const grav = g.events.slice(b1).filter((e) => e.t === 'gravity')
    ok(g.wells[1].rounds === 1 && grav.length === 1 && !g.over, 'a round win tightens gravity (one speed-up tick) and continues')
    g.wells[0].over = true // the next top-out is the match point
    const b2 = g.events.length
    step(g, [{}, {}])
    ok(g.over && g.events.slice(b2).every((e) => e.t !== 'gravity'), 'the final round does not tick — the fanfare plays instead')
}

console.log('tier picker (#4971) — thumb-reachable ladder select')
{
    ok(JSON.stringify(TIER_ORDER) === JSON.stringify(Object.keys(TIERS)), 'the picker order IS the ladder (TIER_ORDER == TIERS keys)')
    ok(cycleTier('easy', 1) === 'normal' && cycleTier('normal', 1) === 'hard' && cycleTier('hard', 1) === 'easy', '→ walks up the ladder and wraps past HARD')
    ok(cycleTier('easy', -1) === 'hard' && cycleTier('hard', -1) === 'normal' && cycleTier('normal', -1) === 'easy', '← walks back and wraps under EASY')
    ok(cycleTier('bogus', 1) === 'normal' && cycleTier(undefined, -1) === 'normal', 'an unknown rung lands on the default, never off the ladder')
    // every rung the picker can STOP on must actually play: a selection that
    // can't produce a working opponent is a broken actuator, not a menu.
    for (const t of TIER_ORDER) {
        const s = newGame(7, 2); const c = makeCpu(9, t); let locks = 0
        for (let i = 0; i < 900; i++) { step(s, [c(s.wells[0]), {}]); while (s.events.length) { const e = s.events.shift(); if (e.t === 'lock' && e.seat === 0) locks++ } }
        ok(locks > 0, `${t}: every landable rung drives a real CPU (${locks} locks in 900f)`)
    }
    // wiring gates (the index.jsx-renders-THE-pose shape): the attract screen
    // must route the arrows through nudgeTier, the chip must swallow its own
    // tap (picking never starts), and the start path must ride the SELECTION
    // (a reverted tierRef.current re-locks phone players onto normal).
    const src = readFileSync(fileURLToPath(new URL('../src/games/BlobBattle/index.jsx', import.meta.url)), 'utf8')
    ok(/ArrowLeft'\) \{ nudgeTier\(-1\)/.test(src) && /ArrowRight'\) \{ nudgeTier\(1\)/.test(src),
        'attract: ← / → nudge the rung instead of free-fire starting')
    ok(/stopPropagation\(\); nudgeTier\(1\)/.test(src),
        'the chip swallows its own tap — a pick is never a start')
    ok(/startPlay\('cpu', undefined, code === 'Digit1' \? 'easy' : code === 'Digit3' \? 'hard' : tierRef\.current\)/.test(src),
        'any other key starts at the picked rung; 1/3 quick-pick unchanged')
    ok(/makeCpu\(gs\.seed \^ 0xbeef, tierRef\.current\)/.test(src) && /if \(tierName\)/.test(src),
        'the rung rides into every start — rematches keep the phone pick')
}

console.log('tier-chip juice (#4979) — tick, memory, rung tag, keyboard parity')
{
    const src = readFileSync(fileURLToPath(new URL('../src/games/BlobBattle/index.jsx', import.meta.url)), 'utf8')
    // 1. the cycle tick climbs with the rung (selection is never silent)
    ok(/TIER_TICK_HZ\s*=\s*\{\s*easy:\s*392,\s*normal:\s*523,\s*hard:\s*659/.test(src),
        'the cycle tick maps EASY/NORMAL/HARD to a climbing G4/C5/E5')
    ok(/playTone\(TIER_TICK_HZ\[tierRef\.current\]/.test(src),
        'cycling the rung fires the climb tick on the landed rung')
    // 2. the pick is remembered across reloads (arcade cabinets remember)
    ok(/TIER_KEY\s*=\s*'blobbattle\.tier'/.test(src), 'the rung persists under blobbattle.tier')
    ok(/localStorage\.getItem\(TIER_KEY\)/.test(src) && /localStorage\.setItem\(TIER_KEY/.test(src),
        'the remembered rung is read on load and written on every pick')
    ok(/TIER_ORDER\.includes\(v\)/.test(src), 'a corrupt/foreign stored rung is rejected, never trusted')
    // 3. the in-match rung tag: centre column, cpu + play only, never over wells
    ok(/const tag = 'CPU ' \+ \(tierRef\.current/.test(src),
        'the picked rung is confirmed in-match near ROUND')
    ok(/mode === 'cpu' && screenRef\.current === 'play'/.test(src),
        'the rung tag rides cpu mode on the play screen only (attract stays clean)')
    // 4. keyboard parity on the focused chip + the start-gesture guard
    ok(/tabIndex=\{0\}/.test(src) && /data-tier-chip/.test(src),
        'the chip is focusable and tagged for the start-gesture guard')
    ok(/onKeyDown/.test(src) && /e\.code === 'NumpadEnter' \|\| e\.code === 'Space'/.test(src),
        'a focused chip cycles on Enter/Space (keyboard parity)')
    ok(/e\.target\.closest\('\[data-tier-chip\]'\)/.test(src),
        'the global start gesture yields Enter/Space to the focused chip (no double-start)')
    // the press pop — the tap feels physical
    ok(/scale-110/.test(src) && /setPressed\(true\)/.test(src), 'a cycle pops the chip (press feedback)')
}

console.log('first-timer readability (#4965) — NEXT inside the play area, a round beat, clean attract, tinted ghost')
{
    const src = readFileSync(fileURLToPath(new URL('../src/games/BlobBattle/index.jsx', import.meta.url)), 'utf8')
    // 1. the NEXT preview is inside the play area — the side gutter is covered chrome
    ok(!/const px = seat === 0 \? x - 20 : x \+ COLS \* CELL \+ 4/.test(src),
        'NEXT no longer rides the side gutter the cabinet panels cover')
    ok(/const px = i === 0 \? SPINE_X \+ 2 : SPINE_X \+ SPINE_W - 2 - pw/.test(src),
        "each seat's NEXT rides its own edge of the centre column, above VS")
    ok(/orbsSmall\[w\.next\[0\]\], px \+ 9, py \+ 15/.test(src),
        'the 8px pair under each label is that wells own next pair')
    // 2. the round end has a visual beat that names the winner
    ok(/roundFx = \{ winner: e\.winner, t: 130 \}/.test(src),
        'the round event arms the winner banner (the sim already reports who took it)')
    ok(/const msg = winner === 'YOU' \? 'YOU WIN' : winner \+ ' WINS'/.test(src),
        'the banner reads as words a newcomer parses: YOU WIN / CPU WINS / P1 WINS')
    ok(/roundFx\.t--/.test(src) && /roundFx = null \/\/ #4965/.test(src),
        'the banner beats out on its own and never survives into a fresh match')
    // 3. the attract board stays clean under the DOM prompt
    ok(/if \(screenRef\.current !== 'attract'\) \{\n\s+text\(ctx, 'ROUND '/.test(src),
        'the ROUND counter hides on attract so the DOM prompt cannot smear it')
    // 4. the landing ghost cannot be mistaken for garbage
    // #5684 — the ghost rides the pair's own sprite + a rim tinted from the
    // same per-cell colour lookup; the square-stroke version is gone.
    ok(/const col = i === 0 \? w\.cur\.c1 : w\.cur\.c2/.test(src)
        && /ORB_COLORS\[col\]\.mid/.test(src)
        && !/strokeRect\(x \+ c \* CELL/.test(src),
        "the landing ghost is tinted with the falling pair's own colours, not garbage grey")
}

console.log('#9223 — the centre spine owns a surface: one riveted cabinet face between the wells')
{
    const src = readFileSync(fileURLToPath(new URL('../src/games/BlobBattle/index.jsx', import.meta.url)), 'utf8')
    const art = readFileSync(fileURLToPath(new URL('../src/games/BlobBattle/art.js', import.meta.url)), 'utf8')
    // the panel shares the wells' chrome language — one extracted slab recipe
    ok(/function chromeSlab\(ctx, x, y, w, h\)/.test(art)
        && /export function centerPanel/.test(art)
        && !/ctx\.strokeRect/.test(art),
        'the spine panel is built from the same riveted slab as the well frames')
    // the slab goes down before any glyph: HUD rides enamel, not bare stage.
    // #11560 — paintCenter forks on orientation: the portrait branch bands the
    // HUD into strips and returns (a stacked board has no spine column), so the
    // pin anchors on the landscape spine entry rather than the function head.
    ok(/const cx = W \/ 2\n[\s\S]{0,400}?centerPanel\(ctx, SPINE_X, WELL_Y, SPINE_W, ROWS \* CELL\)\n\s+text\(ctx, 'BLOB BATTLE'/.test(src),
        'the landscape spine slab is the first thing paintCenter draws, under every glyph')
    // the panel fills the void exactly: interior = void inset by the 5px chrome
    ok(/const SPINE_X = WELL_X0 \+ COLS \* CELL \+ 10/.test(src)
        && /const SPINE_W = WELL_X1 - WELL_X0 - COLS \* CELL - 20/.test(src),
        'the panel inset is derived from the well layout, so the seam never drifts')
    // the pending counters ride their own wells — the left one used to hang in
    // the spine column the panel now owns
    ok(/const lbl = '<' \+ w\.pending\n\s+text\(ctx, lbl, x \+ COLS \* CELL - 3 - textWidth\(lbl, 2\)/.test(src)
        && !/x \+ COLS \* CELL \+ 3, WELL_Y/.test(src),
        "each pending counter right-aligns inside its own well, out of the spine")
}

console.log('#11166 — round 2: the NEXT previews ride lit plates, the well floor has depth')
{
    const src = readFileSync(fileURLToPath(new URL('../src/games/BlobBattle/index.jsx', import.meta.url)), 'utf8')
    const art = readFileSync(fileURLToPath(new URL('../src/games/BlobBattle/art.js', import.meta.url)), 'utf8')
    // item 1 — the dimmest information left in play got the #11154 treatment:
    // a seat-hue plate per seat inside the spine edge, label at scale 2
    ok(/seatPlate\(ctx, px, py, pw, 26, hue\)/.test(src)
        && /text\(ctx, 'NEXT', px \+ 3, py \+ 3, hue, 2\)/.test(src),
        'the NEXT previews ride lit seat plates, label at scale 2 (#11154 language)')
    // item 2 — the floor is not a flat indigo expanse: the arena pool's dark
    // twin pools at the bottom rows in the stage's own Bayer dither language
    ok(/const vx = w \/ 2, vy = h \+ 6/.test(art)
        && /rgba\(2,3,12/.test(art),
        'the well floor pools dark in the stage dither language (#11166 item 2)')
}

console.log('the chip rule (#11522 scout round 1) — the 1991 cabinet\'s ojama: garbage adjacent to a pop comes off')
{
    // Scenario A — two garbage rows on the floor (one hole), a floating 5-group
    // of color 1 directly above them; a hard drop locks the pair into the group.
    // The original's rule: grey orthogonally adjacent to the popping group chips
    // away with it, the rest of the row stands. Chips score nothing and send
    // nothing — the defender's answer, never an offensive.
    const s = newGame(1234, 1)
    const w = s.wells[0]
    for (let r = 10; r < 12; r++) for (let c = 0; c < COLS; c++) w.board[idx(r, c)] = GARBAGE
    w.board[idx(11, 5)] = 0
    for (let c = 0; c < 4; c++) w.board[idx(9, c)] = 1
    w.cur = { x: 4, y: 9, rot: 0, c1: 1, c2: 2 }
    w.next = [1, 1]
    const gBefore = Array.from(w.board).filter((v) => v === GARBAGE).length
    let chipEv = null
    for (let i = 0; i < 80; i++) {
        step(s, [{ drop: i === 0 }, {}])
        for (const e of s.events.splice(0)) if (e.t === 'chip') chipEv = e
    }
    const gAfter = Array.from(w.board).filter((v) => v === GARBAGE).length
    ok(gBefore === 11 && gAfter === 6, `the five grey cells under the pop chip off, the rest stand (${gBefore} -> ${gAfter})`)
    ok(!!chipEv && chipEv.n === 5 && chipEv.seat === 0, 'the chip beat reports its five cells on the digging seat')
    ok(w.score === 90, `chips score nothing (score ${w.score} = the color pop alone)`)
    ok(w._toSend === 0 && s.wells[1].pending === 0, 'chips add no attack (a size-10 miscount would send a row)')

    // Scenario B — the chip opens a slot and the stack falls into a new group:
    // the chain must run THROUGH the dig, the way the original's chains do.
    const s2 = newGame(77, 1)
    const w2 = s2.wells[0]
    w2.board.fill(0)
    w2.board[idx(11, 0)] = GARBAGE
    w2.board[idx(10, 0)] = 1; w2.board[idx(9, 0)] = 1; w2.board[idx(10, 1)] = 1; w2.board[idx(9, 1)] = 1
    w2.board[idx(8, 0)] = 3; w2.board[idx(8, 1)] = 3; w2.board[idx(8, 2)] = 3
    w2.board[idx(6, 0)] = 3
    w2.board[idx(11, 3)] = 3
    w2.cur = { x: 4, y: 9, rot: 0, c1: 2, c2: 2 }
    w2.next = [1, 1]
    const chains = []
    let chipB = null
    for (let i = 0; i < 120; i++) {
        step(s2, [{ drop: i === 0 }, {}])
        for (const e of s2.events.splice(0)) {
            if (e.t === 'pop') chains.push(e.chain)
            if (e.t === 'chip') chipB = e
        }
    }
    ok(chains.length === 2 && chains[0] === 1 && chains[1] === 2, `the chain runs through the dig (steps ${chains.join('->')})`)
    ok(!!chipB && chipB.n === 1, 'the dig took exactly the one grey cell under the pop')
    ok(Array.from(w2.board).filter((v) => v === GARBAGE).length === 0, 'the well is clear of grey after the cascade')
}

console.log(`\nblobcheck: ${pass} pass, ${fail} fail`)
process.exit(fail ? 1 : 0)
