// MINESWEEPER — the Node audit. No browser: this imports the SAME
// minefield.js the tab mounts, which is the whole point — the fairness
// referee that certifies boards at generation time is the referee under
// audit, because when it lied (it has, three times: the filtered-set
// subset rule, the guess-path that poisoned clue counts, and the second
// solver that corroborated the first) the generator's own gate certified
// the lie. So this harness does NOT trust plantAt's verdict — it
// re-certifies every board from the outside, three ways:
//
//   witnesses   every cell the solver plans to dig carries the RULE that
//               derived it (the guess-path dug with no witness — no rule,
//               no right),
//   sequential  the board is played one derived cell at a time, as the
//               player plays it: a board the batch solve "wins" but
//               sequential play stalls on is a lying referee (that was
//               the bug of the last two sessions — batch said fair, the
//               player died),
//   slack       the SLACK gate: the board must close with CHORDING
//               forbidden — single-square + subset only, the strongest
//               supply taken away (lemcheck's slack loop, retargeted).
//
// Plus: determinism of (seed, firstClick), the first-click safety zone,
// and a plant-time budget — an honest stall replaced a poisoned fast
// path, and a 12-second board is a design failure, not a flake.
//
//   npm run sweepcheck              the audit (~5 s)
//   npm run sweepcheck -- --mutate  + the mutants that MUST die
//   npm run sweepcheck -- --seed N --diff 2   plant one board, dump it
import { readFileSync, writeFileSync } from 'node:fs'
import { realpathSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const HERE = dirname(realpathSync(fileURLToPath(import.meta.url)))
const SRC = join(HERE, '../src/games/Minesweeper/minefield.js')

const args = process.argv.slice(2)
const MUT = args.includes('--mutate')
const diffArg = args.includes('--diff') ? +args[args.indexOf('--diff') + 1] : null
const seedArg = args.includes('--seed') ? (args[args.indexOf('--seed') + 1] >>> 0) : null

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

const SRC_TEXT = readFileSync(SRC, 'utf8')

// dynamic import, optionally of a mutated copy — the battery runs
// against whatever module URL it is handed, so mutants are the SAME code
// path with one anchored swap, not a simulation of one.
async function loadMines(source) {
    if (source === undefined) return import(pathToFileURL(SRC).href)
    const tmp = join('/tmp', `ms-mut-${Math.random().toString(36).slice(2)}.mjs`)
    writeFileSync(tmp, source)
    return import(pathToFileURL(tmp).href)
}

const M0 = await loadMines()
const { DIFFS, newGame, plantAt, dig, flag, chord, solve, cloneGame, stateHash, idx } = M0

const BASE_SEED = 4242
const STRIDE = 104729
// battery seeds: the class the last two sessions died on, generalised —
// (BASE + k*STRIDE) is the seed class from WIP.md
const seeds = (n) => Array.from({ length: n }, (_, k) => (BASE_SEED + k * STRIDE) >>> 0)

// the rules a fair dig may carry: derived-safe derivations only. The
// guess path pushed cells with rule=undefined — no witness, no right.
// 'pocket-safe' is the stall-completion's derivation (#12756): a cell safe
// in every world the visible clues allow — the oracle's own fact, derived.
const LEGAL_RULES = new Set(['single-safe', 'subset-safe', 'chord', 'pocket-safe'])

function seqPlay(M, g, opts = {}) {
    // play the board exactly as the attract autopilot plays it: ask for
    // derivable cells, dig them one by one, never touch a mine, never
    // stall short of the win. Every dig's rule is a witness.
    const receipts = { digs: 0, floods: 0, badRules: [], mined: null, stuckAt: null, steps: 0 }
    while (!g.end && receipts.steps++ < 4000) {
        const plan = M.nextDigs(g)
        if (!plan.length) { receipts.stuckAt = g.opened; break }
        for (const p of plan) {
            if (g.end) break
            if (!p.rule || !LEGAL_RULES.has(p.rule)) receipts.badRules.push(`${p.x},${p.y}:${p.rule}`)
            if (M.dig(g, p.x, p.y) && g.mines[idx(g, p.x, p.y)]) { receipts.mined = `${p.x},${p.y}`; break }
            receipts.digs++
            g.events.length = 0
        }
    }
    for (const e of g.events) if (e.t === 'flood') receipts.floods++
    return receipts
}

async function battery(M, diffs = [0, 1, 2], n = 8, budgets = true) {
    const rows = []
    for (const d of diffs) {
        let threw = 0, unfair = 0, seqFail = 0, badRules = 0, det = 0, mined = 0
        let avg = 0, worst = 0, tAll = 0
        for (const seed of seeds(n)) {
            const g = M.newGame(d, seed)
            const fx = g.w >> 1, fy = g.h >> 1
            const t0 = Date.now()
            try { M.plantAt(g, fx, fy) } catch { threw++; continue }
            const ms = Date.now() - t0
            avg += ms; tAll += ms; if (ms > worst) worst = ms
            // outside re-certification — do not trust the gate's own verdict
            const c = M.cloneGame(g)
            const full = M.solve(c, { subset: true, chord: true })
            const slack = M.solve(c, { subset: true, chord: false })
            if (!full.win || full.guesses > M.GUESS_LIMIT || !slack.win || slack.guesses > M.GUESS_LIMIT) unfair++
            // determinism: same (diff, seed, firstClick) => same board
            const g2 = M.newGame(d, seed)
            M.plantAt(g2, fx, fy)
            if (String(g2.mines) !== String(g.mines) || String(g2.clue) !== String(g.clue)) det++
            // first-click safety zone: 3x3 around the dig is mine-free and open
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                const x = fx + dx, y = fy + dy
                if (x < 0 || y < 0 || x >= g.w || y >= g.h) continue
                if (g.mines[idx(g, x, y)]) mined++
            }
            const r = seqPlay(M, g)
            if (r.mined || g.end !== 'win') seqFail++
            badRules += r.badRules.length
        }
        rows.push({ d: DIFFS[d].name, threw, unfair, seqFail, badRules, det, mined, avg: Math.round(avg / n), worst })
        section(`BATTERY ${DIFFS[d].name} — ${n} seeds of the class that killed two solver eras`)
        console.log(`  plant avg ${rows.at(-1).avg}ms worst ${worst}ms · threw ${threw} unfair ${unfair} mined ${mined} dead-on-arrival ${det} witnessless ${badRules} stalled-or-lost ${seqFail}`)
        ok(threw === 0, `${DIFFS[d].name}: ${threw}/${n} boards failed to plant at all`)
        ok(unfair === 0, `${DIFFS[d].name}: ${unfair}/${n} boards that the OUTSIDE referee says are not zero-guess (slack AND full)`)
        ok(mined === 0, `${DIFFS[d].name}: ${mined} mines inside the first-click safety zone — the zone is a contract`)
        ok(det === 0, `${DIFFS[d].name}: ${det}/${n} (seed, firstClick) replays landed on a different board`)
        ok(badRules === 0, `${DIFFS[d].name}: ${badRules} witnessless digs — the solver planned a dig with no derivation`)
        ok(seqFail === 0, `${DIFFS[d].name}: ${seqFail}/${n} boards that batch-solved fair but sequential play lost or stalled on — that is the referee lying to the player`)
        if (budgets) {
            const wantAvg = [150, 500, 2000][d], wantWorst = [800, 2000, 6000][d]
            ok(avg / n < wantAvg, `${DIFFS[d].name}: plant avg ${Math.round(avg / n)}ms over the ${wantAvg}ms budget — generation got slower`)
            ok(worst < wantWorst, `${DIFFS[d].name}: worst plant ${worst}ms over the ${wantWorst}ms budget — a phone tap must not freeze`)
        }
    }
    return rows
}

// ------------------------------------------------- brute-force oracles ----
// The referee must never be its own oracle — that is the sin this repo has
// now committed three times (the gate ran the solver it trusted). These
// fixtures are the independent truth: a mine cluster is the ONLY covered
// region, so every consistent assignment of it can be ENUMERATED (2^|P|).
// A cell is ambiguous if some consistent assignment makes it a mine: any
// solver that digs it is lying, full stop — no derived verdict required.
function adjCells(s, i) {
    const x = i % s.w, y = (i / s.w) | 0
    const out = []
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue
        const nx = x + dx, ny = y + dy
        if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h) out.push(ny * s.w + nx)
    }
    return out
}

// Independent oracle (PLAYER'S-EYE, no flags): enumerate EVERY consistent
// mine assignment of the raw covered pocket — a correct board has never
// been dug into, so all mines live there. Then, per covered cell: it is
// PROVABLY SAFE if every consistent world leaves it empty, PROVABLY MINE
// if every world fills it. On a guess-free board the enumeration collapses
// to the UNIQUE true world (that is what "guess-free" means), which is even
// stronger evidence. Either way the contract is absolute: a solver that
// digs a cell NOT provably safe is digging a mine in some world the clues
// still allow — a lie no chain of rule-following excuses. The referee must
// never be its own oracle; this enumeration never consults the solver.
function bruteOracle(s) {
    const cells = s.w * s.h
    const pocket = []
    for (let i = 0; i < cells; i++) if (!s.open[i]) pocket.push(i)
    const m = pocket.length
    const k = s.totalMines
    if (m > 18 || m < 2 || k > m || k < 0) return null
    const pIndex = new Map(pocket.map((c, b) => [c, b]))
    const pre = []
    for (let i = 0; i < cells; i++) {
        if (!s.open[i] || s.clue[i] === 0) continue
        const list = []
        for (const c of adjCells(s, i)) { const b = pIndex.get(c); if (b !== undefined) list.push(b) }
        pre.push([s.clue[i], list])
    }
    let worlds = 0
    const mineCnt = new Map(pocket.map((c) => [c, 0]))
    for (let mask = 0; mask < (1 << m) && worlds < 20000; mask++) {
        let cnt = 0
        for (let x = mask; x; x &= x - 1) cnt++
        if (cnt !== k) continue
        let good = true
        for (const [need, list] of pre) {
            let n = 0
            for (const b of list) if (mask & (1 << b)) n++
            if (n !== need) { good = false; break }
        }
        if (!good) continue
        worlds++
        for (let b = 0; b < m; b++) if (mask & (1 << b)) mineCnt.set(pocket[b], mineCnt.get(pocket[b]) + 1)
    }
    if (worlds < 1) return null
    const safe = new Set(), mine = new Set()
    for (const c of pocket) {
        const v = mineCnt.get(c)
        if (v === 0) safe.add(c)
        else if (v === worlds) mine.add(c)
    }
    return { safe, mine, worlds }
}

function snap(s) {
    return {
        w: s.w, h: s.h, cell: s.cell, totalMines: s.totalMines,
        clue: Uint8Array.from(s.clue), open: Uint8Array.from(s.open),
        mines: Uint8Array.from(s.mines), flag: new Uint8Array(s.w * s.h),
    }
}

function gatherMidgame(M, n, want) {
    // Play real fair boards with the CORE rules. Snapshot after EVERY dig
    // (not just between batches): a flood fill opens a big region in one
    // batch, so between-batch views leap straight over the small pockets
    // this oracle can enumerate. After each dig, whenever the covered
    // pocket is <=18, bruteOracle enumerates every world the visible clues
    // allow. Keep it only when the oracle can name a provably-safe cell AND
    // the solver still has a dig to make — that is where a lying rule has
    // something concrete to be wrong about. The solver's whole next batch
    // must land inside the oracle's provably-safe set.
    const out = []
    for (const seed of seeds(n)) {
        const g = M.newGame(0, seed)
        M.plantAt(g, g.w >> 1, g.h >> 1)
        let steps = 0
        while (!g.end && out.length < want && steps++ < 400) {
            const plan = M.nextDigs(g)
            if (!plan.length) break
            for (const p of plan) {
                if (g.end) break
                M.dig(g, p.x, p.y)
                g.events.length = 0
                if (g.end) break
                const covered = g.w * g.h - g.opened
                if (covered < 2 || covered > 18) continue
                const ab = bruteOracle(g)
                if (!ab || !ab.safe.size) continue
                const next = M.nextDigs(g)
                if (!next.length) continue
                const s = snap(g)
                out.push({ ...s, safe: ab.safe, mine: ab.mine, worlds: ab.worlds, next })
            }
        }
    }
    return out
}

// ------------------------------------------------------------- battery ----
const rows = await battery(M0, [0, 1, 2], 12)

// #12756 (scout round 2) — HINT-PATH CLOSURE: the stall class the scout
// walked into. The gate certified boards, yet nextDigs — the step-by-step
// re-solve the WATCH seat, the attract demo and every prognose ride — lost
// derivability mid-walk on half of them and died on pockets that were safe
// in EVERY consistent world ("the gate would have rejected this board —
// file it", the game's own prognose said). The completion rule in solveOn
// now derives what every consistent world agrees on, at the fixed point.
// This pin is the class: all three difficulties, EDGE and CORNER first-
// clicks (flood shapes the center battery never sees), seeds offset off the
// battery class. Every board must close; every dig must carry a witness.
section('HINT-PATH CLOSURE — the #12756 scout stall class (edge/corner clicks, offset seeds)')
{
    let lost = 0, badRules = 0, n = 0
    for (const d of [0, 1, 2]) {
        for (const seed of seeds(6).map((x) => (x + 31337) >>> 0)) {
            const g = M0.newGame(d, seed)
            for (const [fx, fy] of [[0, 0], [g.w - 1, g.h - 1], [g.w >> 1, 0]]) {
                n++
                try { M0.plantAt(g, fx, fy) } catch { lost++; continue }
                const r = seqPlay(M0, g)
                if (r.badRules.length) badRules += r.badRules.length
                if (r.stuckAt !== null || r.mined || g.end !== 'win') lost++
            }
        }
    }
    ok(lost === 0, `#12756: ${lost}/${n} stall-class boards stalled or lost the hint path — the closure regressed`)
    ok(badRules === 0, `#12756: ${badRules} witnessless digs in the stall class`)
}

section('BRUTE-FORCE ORACLES — the honest solver must never dig a cell that is a mine in some consistent world')
const FIXTURES = gatherMidgame(M0, 14, 24)
ok(FIXTURES.length >= 10, `only ${FIXTURES.length} enumerable mid-game oracles generated — the oracle battery itself broke`)
ok(FIXTURES.some((f) => f.worlds === 1), 'no unique-world (fully forced) fixture in the battery — the enumeration never pinned a board to truth')
for (const [i, f] of FIXTURES.entries()) {
    const r = solve(f, { subset: true, chord: false })
    let lied = 0
    // every cell the solver plans to dig must be provably safe in ALL
    // worlds the visible clues allow — the brute force never asks the
    // solver anything, so a cell outside its safe set is a real lie
    for (const p of r.plan) {
        const cell = p.y * f.w + p.x
        if (!f.safe.has(cell)) lied++
        if (!p.rule || !LEGAL_RULES.has(p.rule)) lied++
    }
    // and a cell it flags as a derived mine must be a mine in EVERY world
    let misflag = 0
    for (const c of r.derivedMines) if (!f.mine.has(c)) misflag++
    ok(lied === 0, `fixture ${i} (${f.worlds} consistent world(s)): solver dug ${lied} cell(s) the brute force cannot certify safe — that was a lie`)
    ok(misflag === 0, `fixture ${i}: solver flagged ${misflag} cell(s) as derived mines the brute force says are safe in some world — the referee misread the clues`)
}


// ------------------------------------------------- rules of the board ----
section('RULES — dig/flag/chord behave like the title card and the original')
{
    const g = newGame(0, 1234)
    plantAt(g, g.w >> 1, g.h >> 1)
    ok(g.planted && g.opened > 0 && g.end === null, 'plant must leave a live opened board')
    ok(g.opened < g.w * g.h - g.totalMines, 'plant opened the whole board — no game')
    const covered = []
    for (let i = 0; i < g.w * g.h; i++) if (!g.open[i] && !g.mines[i]) covered.push(i)
    ok(covered.length > 0, 'no safe covered cells left to win')
    const cx = covered[0] % g.w, cy = (covered[0] / g.w) | 0
    ok(flag(g, cx, cy) && g.flag[idx(g, cx, cy)] === 1 && g.flags === 1, 'flag did not plant')
    ok(!dig(g, cx, cy), 'digging a flagged cell must be refused (flags are a claim)')
    ok(flag(g, cx, cy) && g.flags === 0, 'second flag did not lift the first')
    // Chord semantics are the ORIGINAL's two cases (#3009), each anchored:
    ok(true, '— case 1: correct flags are never fatal on a satisfied chord')
    {
        // Find a live clue whose adjacent mines we can all flag correctly,
        // with at least one covered safe cell to open. Flag them all, chord:
        // the original opens the safes and leaves every flag standing. The
        // pre-#3009 engine opened flagged cells too — the correct flag on the
        // clue's own mine detonated under the click (the sweepplay 71/71
        // death). Anchored here so it can never come back quietly.
        let anchored = 0
        for (const sd of [999, 4242, 7, 88888, 31337]) {
            const g4 = newGame(0, sd)
            plantAt(g4, g4.w >> 1, g4.h >> 1)
            if (g4.end) continue
            outer1: for (let i = 0; i < g4.w * g4.h; i++) {
                if (!g4.open[i] || g4.clue[i] === 0) continue
                const cx = i % g4.w, cy = (i / g4.w) | 0
                const adjMines = [], adjSafes = []
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                    if (!dx && !dy) continue
                    const nx = cx + dx, ny = cy + dy
                    if (nx < 0 || ny < 0 || nx >= g4.w || ny >= g4.h) continue
                    const j = idx(g4, nx, ny)
                    if (g4.mines[j]) adjMines.push(j)
                    else if (!g4.open[j]) adjSafes.push(j)
                }
                if (!adjSafes.length) continue
                // open cells never hold mines pre-death, so every adjacent mine
                // is covered — flag them all and the clue is honestly satisfied
                for (const j of adjMines) { if (g4.flag[j]) continue; if (!flag(g4, j % g4.w, (j / g4.w) | 0)) break outer1 }
                const beforeFlags = g4.flags, beforeOpen = g4.opened
                chord(g4, cx, cy)
                ok(g4.end !== 'dead', `seed ${sd}: chord on a correctly flagged clue at ${cx},${cy} detonated the flag — flags must shield the chord (original)`)
                ok(g4.flags === beforeFlags, `seed ${sd}: the chord cleared a flag (${beforeFlags}->${g4.flags}) — a shielded cell must stay flagged`)
                ok(g4.opened > beforeOpen, `seed ${sd}: a satisfied chord opened nothing (${cx},${cy})`)
                anchored++
                break outer1
            }
            if (anchored) break
        }
        ok(anchored > 0, 'no natural correct-flag chord fixture in five seeds — the anchor silently skipped')
    }
    ok(true, '— case 2: wrong flags stay fatal (the claim is not a shield)')
    {
        // A clue with one covered mine and a covered safe cell: flag the SAFE
        // cell (wrong), the clue reads satisfied, and the chord opens the
        // unflagged real mine — death, exactly like the original.
        let anchored = 0
        for (const sd of [999, 4242, 7, 88888, 31337]) {
            const g5 = newGame(0, sd)
            plantAt(g5, g5.w >> 1, g5.h >> 1)
            if (g5.end) continue
            outer2: for (let i = 0; i < g5.w * g5.h; i++) {
                if (!g5.open[i] || g5.clue[i] !== 1) continue
                const cx = i % g5.w, cy = (i / g5.w) | 0
                let mine = -1, safe = -1
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                    if (!dx && !dy) continue
                    const nx = cx + dx, ny = cy + dy
                    if (nx < 0 || ny < 0 || nx >= g5.w || ny >= g5.h) continue
                    const j = idx(g5, nx, ny)
                    if (g5.mines[j] && !g5.open[j]) mine = j
                    else if (!g5.mines[j] && !g5.open[j]) safe = j
                }
                if (mine < 0 || safe < 0) continue
                flag(g5, safe % g5.w, (safe / g5.w) | 0)
                chord(g5, cx, cy)
                ok(g5.end === 'dead', `seed ${sd}: a wrong flag chordeD without death — flags became a shield`)
                anchored++
                break outer2
            }
            if (anchored) break
        }
        ok(anchored > 0, 'no natural wrong-flag chord fixture in five seeds — the anchor silently skipped')
    }
    // Post-win lock: the instant the sweep closes, every verb is refused.
    // #3008 asked for the `71/71 + dead` state itself pinned here.
    {
        const g6 = newGame(0, 2026)
        plantAt(g6, g6.w >> 1, g6.h >> 1)
        for (let i = 0; i < g6.w * g6.h; i++) if (!g6.mines[i] && !g6.open[i]) dig(g6, i % g6.w, (i / g6.w) | 0)
        ok(g6.end === 'win' && g6.opened === g6.w * g6.h - g6.totalMines, `full sweep did not close as WIN (end=${g6.end}) — win must fire the instant opened hits the safe total`)
        const hAfter = stateHash(g6)
        const mineIdx = Array.prototype.findIndex.call(g6.mines, (v) => v)
        ok(dig(g6, mineIdx % g6.w, (mineIdx / g6.w) | 0) === false && g6.end === 'win', 'a dig resolved after the win — solved boards must ignore every click')
        ok(chord(g6, g6.w >> 1, g6.h >> 1) === false && flag(g6, mineIdx % g6.w, (mineIdx / g6.w) | 0) === false && stateHash(g6) === hAfter, 'chord/flag mutated a solved board')
        // #3011: refused verbs must also be SILENT — no dry-dig/nope events to
        // stack over the fanfare while the flag march owns the screen.
        g6.events.length = 0
        dig(g6, mineIdx % g6.w, (mineIdx / g6.w) | 0)
        chord(g6, g6.w >> 1, g6.h >> 1)
        flag(g6, mineIdx % g6.w, (mineIdx / g6.w) | 0)
        ok(g6.events.length === 0, `post-win verbs pushed ${g6.events.length} event(s) — the shell would play blips over the fanfare`)
    }
    // #3011: rejection teaches. A chord one flag short opens nothing and pushes
    // exactly one nope carrying the deficit (the shell paints it as pips).
    {
        let anchored = 0
        outerNo: for (const sd of seeds(6)) {
            const g7 = newGame(0, sd)
            plantAt(g7, g7.w >> 1, g7.h >> 1)
            if (g7.end) continue
            for (let i = 0; i < g7.w * g7.h; i++) {
                if (!g7.open[i] || g7.clue[i] === 0) continue
                const cx = i % g7.w, cy = (i / g7.w) | 0
                const adjMines = []
                let coveredSafe = 0
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                    if (!dx && !dy) continue
                    const nx = cx + dx, ny = cy + dy
                    if (nx < 0 || ny < 0 || nx >= g7.w || ny >= g7.h) continue
                    const j = idx(g7, nx, ny)
                    if (g7.mines[j]) adjMines.push(j)
                    else if (!g7.open[j]) coveredSafe++
                }
                if (adjMines.length < 2 || !coveredSafe) continue
                flag(g7, adjMines[0] % g7.w, (adjMines[0] / g7.w) | 0) // one short of satisfied
                g7.events.length = 0
                const beforeOpen = g7.opened
                ok(chord(g7, cx, cy) === false && g7.opened === beforeOpen,
                    `seed ${sd}: unsatisfied chord opened cells at ${cx},${cy} — a short ring must never open`)
                ok(g7.events.length === 1 && g7.events[0].t === 'nope' && g7.events[0].deficit === g7.clue[i] - 1,
                    `seed ${sd}: rejected chord at ${cx},${cy} did not say why (needed ${g7.clue[i] - 1}, got ${JSON.stringify(g7.events)})`)
                g7.events.length = 0
                anchored++
                break outerNo
            }
        }
        ok(anchored > 0, 'no natural one-flag-short chord fixture in six seeds — the anchor silently skipped')
    }
    // step is the clock
    const g3 = newGame(0, 555)
    plantAt(g3, g3.w >> 1, g3.h >> 1)
    for (let k = 0; k < 30; k++) M0.step(g3)
    ok(g3.sec === 1, `step: 30 ticks must be 1 second, got ${g3.sec}`)
    // #3021 — the counter runs negative. The original's VFD keeps counting
    // past zero when the player over-flags (−05 = five flags wrong, a
    // game-wide warning); our HUD painted Math.max(0, …) and swallowed it.
    // The value is pinned HERE, in the module the tab and the audit share,
    // so the paint can never re-hide the rule.
    {
        const g8 = newGame(0, 4242)
        plantAt(g8, g8.w >> 1, g8.h >> 1)
        ok(M0.mineCounter(g8) === g8.totalMines,
            `fresh-board counter reads ${M0.mineCounter(g8)} — must equal the full mine count`)
        // one flag past the total is the signature: exactly −1
        const g9 = newGame(0, 4242)
        plantAt(g9, g9.w >> 1, g9.h >> 1)
        let placed = 0
        for (let i = 0; i < g9.w * g9.h && placed < g9.totalMines + 1; i++) {
            if (!g9.open[i]) { flag(g9, i % g9.w, (i / g9.w) | 0); placed++ }
        }
        ok(g9.flags === g9.totalMines + 1 && M0.mineCounter(g9) === -1,
            `one flag past the total read ${M0.mineCounter(g9)} (flags=${g9.flags}) — the original says -1`)
        // flagging every covered cell drives it deep: the clamp is the display
        // floor, and above the floor the counter tracks the flag count exactly
        for (let i = 0; i < g9.w * g9.h; i++) if (!g9.open[i] && !g9.flag[i]) flag(g9, i % g9.w, (i / g9.w) | 0)
        const raw = g9.totalMines - g9.flags
        ok(M0.mineCounter(g9) === Math.max(M0.COUNTER_FLOOR, raw) && raw < 0,
            `counter ignored the flag count deep (${raw} -> ${M0.mineCounter(g9)}, floor ${M0.COUNTER_FLOOR})`)
        // pure read: no mutation, no events — the referee never sees it
        g9.events.length = 0
        const hh = stateHash(g9)
        M0.mineCounter(g9)
        ok(g9.events.length === 0 && stateHash(g9) === hh, 'mineCounter mutated the board or pushed events — it is a read')
    }
}

// ------------------------------------------------------ determinism ----
section('DETERMINISM — (seed, firstClick) is the contract the replay leans on')
{
    const a = newGame(1, 777777), b = newGame(1, 777777), c = newGame(1, 777777)
    plantAt(a, 3, 3)
    plantAt(b, 3, 3)
    plantAt(c, 4, 3)
    ok(String(a.mines) === String(b.mines), 'same (seed, firstClick) planted two different boards')
    ok(String(a.mines) !== String(c.mines), 'the first click did NOT move the fortune — (seed, firstClick) is a contract')
    const ra = cloneGame(a), rb = cloneGame(b)
    const p1 = seqPlay(M0, ra)
    const p2 = seqPlay(M0, rb)
    ok(a.end === b.end && a.opened === b.opened && stateHash(a) === stateHash(b), 'two replays of one board diverged')
    ok(p1.digs > 0 && ra.end === 'win' && stateHash(ra) === stateHash(rb), 'the deterministic replay of a COLT/SAPPER seed did not win (or the two replays diverged)')
    // a hash-blind referee check: open one extra cell must change the hash
    const d = cloneGame(a)
    for (let i = 0; i < d.w * d.h; i++) if (!d.open[i] && !d.mines[i]) { d.open[i] = 1; break }
    ok(stateHash(d) !== stateHash(a), 'stateHash ignored an opened cell — hash-blind referee')
}

// ---------------------------------------------------- hall of fame ----
// #3026 — the original kept best times per field size, forever, behind a
// 3-glyph VFD that stops at 999. The rules are pure (minefield.js, store
// injected), so the whole round-trip is auditable without a browser.
section('HALL OF FAME — best times per field size and the panel\'s 999 ceiling')
{
    ok(M0.TIME_CAP === 999, `TIME_CAP = ${M0.TIME_CAP} — the panel shows 3 glyphs; the ceiling must be 999`)
    const gt = newGame(0, 555)
    plantAt(gt, gt.w >> 1, gt.h >> 1)
    for (let k = 0; k < 30 * (999 + 60); k++) M0.step(gt)
    ok(gt.sec === 999, `clock ran ${gt.sec}s — the original's VFD pins at 999 (#3026)`)
    {
        const book = new Map()
        const get = (k) => (book.has(k) ? book.get(k) : null)
        const set = (k, v) => { book.set(k, String(v)) }
        ok(M0.readBest(get, 'COLT') === null, 'empty hall read as a record')
        const r1 = M0.recordWin(get, set, 'COLT', 22)
        ok(r1.record === true && r1.best === 22 && book.get(M0.bestKey('COLT')) === '22',
            `first COLT win (22s) not filed: ${JSON.stringify(r1)} book=${book.get(M0.bestKey('COLT'))}`)
        const r2 = M0.recordWin(get, set, 'COLT', 30)
        ok(r2.record === false && r2.best === 22 && book.get(M0.bestKey('COLT')) === '22', 'a slower win rewrote the book')
        const r3 = M0.recordWin(get, set, 'COLT', 22)
        ok(r3.record === false && r3.best === 22, 'a TIE counted as a record — the hall remembers the first to do it')
        const r4 = M0.recordWin(get, set, 'COLT', 18)
        ok(r4.record === true && r4.best === 18 && book.get(M0.bestKey('COLT')) === '18', 'a faster win did not enter the hall')
        const r5 = M0.recordWin(get, set, 'GENERAL', 15)
        ok(r5.record === true && book.get(M0.bestKey('COLT')) === '18' && M0.readBest(get, 'GENERAL') === 15,
            'field sizes shared a shelf — best times are per-difficulty')
        const r6 = M0.recordWin(get, set, 'SAPPER', 0)
        ok(r6.record === false && !book.has(M0.bestKey('SAPPER')), 'a 0-second win entered the hall — the clock starts at 1')
        book.set(M0.bestKey('SAPPER'), 'banana')
        ok(M0.readBest(get, 'SAPPER') === null, 'corrupt store value read as a best time')
        const r7 = M0.recordWin(get, set, 'SAPPER', 40)
        ok(r7.record === true && book.get(M0.bestKey('SAPPER')) === '40', 'a win did not heal the corrupt shelf')
        book.set(M0.bestKey('SAPPER'), '1000')
        ok(M0.readBest(get, 'SAPPER') === null, 'a 1000s best exists — the panel has no such glyph')
        const boom = () => { throw new Error('SecurityError') }
        ok(M0.readBest(boom, 'COLT') === null, 'a throwing store crashed the read')
        const r8 = M0.recordWin(boom, boom, 'COLT', 5)
        ok(r8.record === true && r8.best === 5, 'throwing store hid the honest verdict (the player saw the record)')
        // purity: the helpers never touch the referee's board
        const ghp = newGame(0, 555)
        plantAt(ghp, ghp.w >> 1, ghp.h >> 1)
        ghp.events.length = 0
        const hh = stateHash(ghp)
        M0.readBest(get, 'COLT'); M0.recordWin(get, set, 'COLT', 3)
        ok(ghp.events.length === 0 && stateHash(ghp) === hh, 'hall helpers moved engine state — the referee must not feel the book')
    }
    {
        // Source pins: the two shell promises Node can't replay but can read.
        const swp = readFileSync(join(HERE, '../src/games/Minesweeper/index.jsx'), 'utf8')
        ok(/const wasSeated = watchingRef\.current/.test(swp) && /if \(s\.end === 'win' && !wasSeated && s\.diff !== 'CUSTOM'\)/.test(swp),
            'index.jsx lost the #3026 seat-honesty gate — a WATCH sweep must never write the hall')
        // #10954: custom runs stay out of the shared book — one "CUSTOM"
        // name would mix a 4x4 warm-up with a 30x16 monster under one entry,
        // so BOTH hall gates (the write and the shown read) carry the exclusion.
        ok((swp.match(/s\.diff !== 'CUSTOM'/g) || []).length >= 2,
            '#10954: the custom runs left the hall-of-fame gate — the shared book must not mix board sizes')
        ok((swp.match(/setSc\('over'\)/g) || []).length === 1,
            'play→over grew a second path outside toOver — the record jingle can be bypassed')
    }
}

// ---------------------------------------------------- seed dump mode ----
if (diffArg !== null || seedArg !== null) {
    const d = diffArg ?? 0
    const sd = seedArg ?? BASE_SEED
    const g = newGame(d, sd)
    plantAt(g, g.w >> 1, g.h >> 1)
    console.log(`\n${g.diff} seed ${sd} — ${g.plantTries} layouts, ${g.plantMoves} repairs`)
    for (let y = 0; y < g.h; y++) {
        let line = ''
        for (let x = 0; x < g.w; x++) {
            const i = idx(g, x, y)
            line += g.open[i] ? (g.clue[i] || '·') : g.mines[i] ? '*' : '#'
        }
        console.log(line)
    }
}

// ------------------------------------------------------------ mutants ----
if (MUT) {
    section('MUTATIONS — each one MUST turn an honest check red')
    // anchored swaps: a miss is a FAILURE (a silently skipped mutant is a
    // green suite that tested nothing)
    const swap = (src, from, to, label) => {
        if (!src.includes(from)) throw new Error(`mutant '${label}' anchor not found — the line it tests is gone`)
        return src.replace(from, to)
    }
    const probeMutant = (Mm) => {
        // returns "why caught" or null if the mutant ran clean everywhere.
        // 1) brute-force fixtures: dig a cell the enumeration cannot
        //    certify safe (or witnessless, or throw) and the INDEPENDENT
        //    oracle convicts it — no derived verdict, just "is this cell a
        //    mine in some world the visible clues still allow".
        // 2) battery: seqPlay/witnesses/slack as usual; the guess-dig
        //    mutant dies here (the referee's own mine-safe assertion fires
        //    the moment a guessed cell poisons open[]).
        // The fixtures matter because on fair-only battery boards the guess
        // branch never runs (a zero-guess cert never stalls), so an
        // unsound-but-not-guessing rule — a bad pair, an off-by-one — is
        // invisible to the battery and only a mid-game pocket the enumeration
        // independently pins to truth can catch it.
        for (const [i, f] of FIXTURES.entries()) {
            try {
                const r = Mm.solve({ ...f }, { subset: true, chord: false })
                for (const p of r.plan) {
                    const c = p.y * f.w + p.x
                    if (!f.safe.has(c)) return `fixture ${i}: dug cell ${p.x},${p.y} that the brute force cannot certify safe — a mine in some consistent world (rule '${p.rule}')`
                    if (!p.rule) return `fixture ${i}: witnessless dig at ${p.x},${p.y}`
                }
            } catch (e) {
                return `fixture ${i}: referee threw (${e.message.slice(0, 70)})`
            }
        }
        // 3) chord probe: the flag-devour bug (#3009) is invisible to the
        //    dig-only seqPlay below — it only bites when a satisfied chord
        //    meets a correct flag. Plant, flag a live clue's mines correctly,
        //    chord: the pre-fix engine detonated the flag and cleared it.
        for (const seed of [999, 4242, 7, 88888]) {
            const g = Mm.newGame(0, seed)
            try { Mm.plantAt(g, g.w >> 1, g.h >> 1) } catch { continue }
            if (g.end) continue
            let hit = null
            outerC: for (let i = 0; i < g.w * g.h; i++) {
                if (!g.open[i] || g.clue[i] === 0) continue
                const cx = i % g.w, cy = (i / g.w) | 0
                const adjMines = []
                let adjSafeCovered = 0
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                    if (!dx && !dy) continue
                    const nx = cx + dx, ny = cy + dy
                    if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue
                    const j = Mm.idx(g, nx, ny)
                    if (g.mines[j]) adjMines.push(j)
                    else if (!g.open[j]) adjSafeCovered++
                }
                if (!adjSafeCovered) continue
                // #3011: flag all-but-one first — the short chord must open
                // nothing and push exactly one nope whose deficit says what was
                // missing. The mute-deficit mutant (a bare nope) dies right here.
                if (adjMines.length >= 2) {
                    for (const j of adjMines.slice(0, -1)) Mm.flag(g, j % g.w, (j / g.w) | 0)
                    g.events.length = 0
                    const bo = g.opened
                    Mm.chord(g, cx, cy)
                    if (g.opened !== bo) return `seed ${seed}: short chord opened cells at ${cx},${cy} — a short ring must never open`
                    const nvs = g.events.filter((ev) => ev.t === 'nope')
                    if (!(nvs.length === 1 && nvs[0].deficit === 1)) return `seed ${seed}: short chord at ${cx},${cy} went dumb — rejection must carry deficit=1 (got ${JSON.stringify(g.events)})`
                    g.events.length = 0
                }
                for (const j of adjMines) if (!g.flag[j]) Mm.flag(g, j % g.w, (j / g.w) | 0)
                const bf = g.flags
                Mm.chord(g, cx, cy)
                if (g.end === 'dead') { hit = `seed ${seed}: chord detonated a correctly flagged clue at ${cx},${cy} — flags must shield the chord (#3009)`; break outerC }
                if (g.flags !== bf) { hit = `seed ${seed}: chord cleared ${bf - g.flags} correct flag(s) — the shield was eaten (#3009)`; break outerC }
                break outerC
            }
            if (hit) return hit
        }
        // 4) #3021 counter probe: over-flagging must read NEGATIVE — the old
        //    HUD clamp (Math.max(0, …)) swallowing the original's over-flag
        //    warning is exactly what this pin guards. Synthetic state is
        //    enough: mineCounter is a pure read of two counts.
        {
            const over = Mm.mineCounter({ totalMines: 10, flags: 12 })
            if (over !== -2) return `mineCounter(10 mines, 12 flags) = ${over} — over-flag must read -2 (#3021)`
            if (Mm.mineCounter({ totalMines: 10, flags: 150 }) !== Mm.COUNTER_FLOOR) return 'mineCounter ignores the display floor (-99)'
        }
        // 4b) #12756 guess-dig probe: an AMBIGUOUS board must return a guess,
        //     never a dig. Synthetic: (0,0) open with clue 1, one mine at
        //     (1,1), every other cell covered with TRUE clues — three worlds
        //     fit (the mine at any of (0,0)'s three neighbours), so nothing
        //     is derivable and the covered set sits over the completion's
        //     cap: the honest answer is guesses=1, empty plan, stuck state.
        //     This leg exists because the completion made the OTHER legs
        //     inert against the poisoned path: every deterministic pocket
        //     now closes, so !acted is never reached there and guess-dig
        //     survives untouched. Here it fires on the first pass — an entry
        //     with no witness in the plan is the sin, full stop.
        {
            const g = Mm.newGame(0, 7)
            const at = (x, y) => Mm.idx(g, x, y)
            g.mines.fill(0); g.clue.fill(0); g.open.fill(0); g.flag.fill(0)
            g.opened = 0; g.totalMines = 1; g.end = null
            g.mines[at(1, 1)] = 1
            for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
                let n = 0
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                    const nx = x + dx, ny = y + dy
                    if (nx >= 0 && ny >= 0 && nx < g.w && ny < g.h && g.mines[Mm.idx(g, nx, ny)]) n++
                }
                g.clue[Mm.idx(g, x, y)] = n
            }
            g.open[at(0, 0)] = 1; g.opened = 1
            const r = Mm.solve(g, { subset: true, chord: false })
            if (r.win) return 'guess probe: the ambiguous board claimed a win'
            if (r.plan.length) return `guess probe: the solver dug ${r.plan.length} cell(s) on a board with 3 consistent worlds — guess-dig is back`
            if (r.guesses < 1) return 'guess probe: an ambiguous board returned zero guesses — the guess counter lies'
            if (!r.stuck.length) return 'guess probe: stuck state empty on an ambiguous board'
        }
        // 5) #3026 timer probe: the VFD pins at its panel ceiling. A stripped
        //    cap shows no other sin — boards still win, rules still hold — so
        //    this leg is the only place the mutant can die.
        {
            const g = Mm.newGame(0, 555)
            try { Mm.plantAt(g, g.w >> 1, g.h >> 1) } catch { return 'timer probe: plant threw' }
            if (g.end) return 'timer probe: board ended at plant'
            for (let k = 0; k < 30 * 1010; k++) Mm.step(g)
            if (g.sec > 999) return `timer ran past the panel (sec=${g.sec}) — a 3-glyph VFD has no thousands digit (#3026)`
            if (g.sec !== 999) return `timer stopped at ${g.sec} — must pin at 999 (#3026)`
        }
        for (let d = 0; d < 2; d++) {
            for (const seed of seeds(5)) {
                const g = Mm.newGame(d, seed)
                const fx = g.w >> 1, fy = g.h >> 1
                try { Mm.plantAt(g, fx, fy) } catch { return `battery threw on seed ${seed}` }
                const r = seqPlay(Mm, g)
                if (r.badRules.length) return `battery: ${r.badRules.length} witnessless digs`
                if (r.mined) return `battery: dug a mine at ${r.mined}`
                if (r.stuckAt !== null || g.end !== 'win') return `battery: stalled at ${r.stuckAt} open`
            }
        }
        return null
    }
    const muts = [
        {
            label: 'guess-dig returns (the poisoned path that faked two solver eras: dig a cell no rule derived)',
            src: swap(SRC_TEXT,
                'if (!acted && openCount < cells - s.totalMines) guesses++',
                `if (!acted && openCount < cells - s.totalMines) {
                guesses++
                let pick = -1
                for (let i = 0; i < cells; i++) { if (!open[i] && mineStamp[i] !== token) { pick = i; break } }
                if (pick >= 0) { open[pick] = 1; if (!s.mines[pick]) openCount++; plan.push({ x: pick % s.w, y: (pick / s.w) | 0 }); acted = true }
            }`, 'guess-dig'),
        },
        {
            label: 'subset pairing without nesting (any two clues sharing a cell become a pair)',
            src: swap(SRC_TEXT,
                'if (uaMark[c] !== uaTok) { nested = false; break }',
                'if (false) { nested = false; break }', 'no-nesting'),
        },
        {
            label: 'witnessless plan entries (dig without the rule that derived it)',
            src: swap(SRC_TEXT,
                "plan.push({ x: c % s.w, y: (c / s.w) | 0, rule: ruleOf[c] })",
                'plan.push({ x: c % s.w, y: (c / s.w) | 0 })', 'no-witness'),
        },
        {
            label: 'single-safe fires at one-off (mLeft <= 1 derives safety from one leftover mine)',
            src: swap(SRC_TEXT,
                "else if (mLeft === 0) { for (const c of cov) if (!isMine(c)) { safeStamp[c] = token; ruleOf[c] = 'single-safe'; safeSet.push(c) }; acted = true }",
                "else if (mLeft <= 1) { for (const c of cov) if (!isMine(c)) { safeStamp[c] = token; ruleOf[c] = 'single-safe'; safeSet.push(c) }; acted = true }", 'off-by-one-safe'),
        },
        {
            label: 'pocket-safe skips the world check (the completion derives safe without asking whether a world makes it a mine — a guess in a prover\'s coat)',
            src: swap(SRC_TEXT,
                'if (!sat({ j, q, v: 1 })) { safeStamp[c] = token;',
                'if (true) { safeStamp[c] = token;', 'pocket-blind'),
        },
        {
            label: 'chord devours its own flags (satisfied chord opens flagged cells — the #3009 pre-fix engine)',
            src: swap(SRC_TEXT,
                'if (!s.open[ni] && !s.flag[ni]) covered.push([nx, ny])',
                'if (!s.open[ni]) covered.push([nx, ny])', 'flag-devour'),
        },
        {
            label: 'chord rejection goes dumb (nope drops its deficit — the player hears "no" but never what was missing, #3011)',
            src: swap(SRC_TEXT,
                "s.events.push({ t: 'nope', x, y, deficit: s.clue[i] - around })",
                "s.events.push({ t: 'nope', x, y })", 'mute-deficit'),
        },
        {
            label: 'counter clamps at zero (the #3021 HUD lie put back into the rule — over-flag reads 000, not −05)',
            src: swap(SRC_TEXT,
                'export const mineCounter = (s) => Math.max(COUNTER_FLOOR, s.totalMines - s.flags)',
                'export const mineCounter = (s) => Math.max(0, s.totalMines - s.flags)', 'counter-clamp'),
        },
        {
            label: 'timer rolls past the panel (cap stripped — four digits on a three-glyph VFD, #3026)',
            src: swap(SRC_TEXT,
                "if (s.screen === 'play' && s.planted && !s.end && s.tick % 30 === 0 && s.sec < TIME_CAP) s.sec++",
                "if (s.screen === 'play' && s.planted && !s.end && s.tick % 30 === 0) s.sec++", 'timer-cap'),
        },
    ]
    for (const m of muts) {
        let why = null
        try {
            const Mm = await loadMines(m.src)
            why = probeMutant(Mm)
        } catch (e) {
            why = `referee threw: ${e.message.slice(0, 90)}`
        }
        console.log(`  mut ${m.label}: ${why ? `caught (${why})` : 'SURVIVED (BAD)'}`)
        ok(!!why, `MUTANT SURVIVED: ${m.label} — the harness stopped touching the rule it guards`)
    }
}

const total = pass + fails.length
console.log(`\nsweepcheck: ${pass}/${total} checks passed${fails.length ? `  — ${fails.length} FAILED` : '  — OK'}`)
console.log(`battery: ${JSON.stringify(rows)}`)
fails.forEach((f) => console.log(`  FAIL  ${f}`))
process.exit(fails.length ? 1 : 0)
