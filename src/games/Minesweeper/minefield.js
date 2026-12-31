// MINESWEEPER — the board, pure and Node-importable. No DOM, no canvas, no
// Math.random: every board falls out of (diff, seed, firstClick), so the
// harness that proves fairness is auditing the SAME code the tab plays with.
//
// The promise this module exists to keep is not "winnable by a perfect
// solver" — it is GUESS-FREE for the rules a human actually has:
//
//   single-square  a clue covering exactly N unknown neighbours has mines
//                  under all of them; a clue already ringed by that many
//                  mines (flagged or derived) is safe everywhere else;
//   subset-pair    two clues whose unknown sets nest: the difference of
//                  their mine counts lives in the difference of the sets;
//   chording       a clue ringed by exactly its count of FLAGS opens the
//                  rest — a shortcut, not a necessity.
//
// The generator therefore REJECTS its own boards: random mine layout, check
// the zero-guess solvers, reshuffle until both pass. The gate is the full
// rule set with a guess count of zero; the SLACK rule (one fewer supply,
// the strongest one) is that every board must also close with CHORDING
// FORBIDDEN — single-square + subset alone, no shortcuts. A board that
// forces a guess, or that only closes under a chord, never ships.

export const FIXED_DT = 1 / 30

export const DIFFS = [
    { name: 'COLT', w: 9, h: 9, mines: 10, cell: 20, par: 70 },
    { name: 'SAPPER', w: 16, h: 12, mines: 18, cell: 14, par: 150 },
    { name: 'GENERAL', w: 22, h: 13, mines: 26, cell: 11, par: 220 },
]

export const GUESS_LIMIT = 0

// mulberry32 — the whole game's fortune comes from this one integer, so a
// board is reproducible from (seed, firstClick) in Node and in the tab.
function rng32(state) {
    let a = state >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

export const idx = (s, x, y) => y * s.w + x

// #3021 — the mine counter, signed. The original's 3-digit VFD counts DOWN
// as you flag and KEEPS COUNTING into the negatives when you over-flag
// (−05 = five flags wrong somewhere): a game-wide warning the player earns
// and reads. The HUD used to paint Math.max(0, …), so ours stuck at 000 and
// that warning silently vanished — the shell clamping what the engine
// honestly counted. The value lives HERE, next to the counts it derives
// from, so the Node audit pins the sign instead of trusting the paint.
// Floor −99: the display is three glyphs (sign + two digits); the original's
// hardware-style readout bottoms out at its leftmost representable value too.
// Pure read: no mutation, no events — the referee never sees it.
export const COUNTER_FLOOR = -99
export const mineCounter = (s) => Math.max(COUNTER_FLOOR, s.totalMines - s.flags)

// #3026 — the VFD timer ceiling. The original's readout is THREE glyphs, so
// 999 is the largest time the panel can show: the clock stops there. The cap
// lives in the engine (not in a paint clamp) for the same reason #3021 moved
// the counter sign here — the value the score math uses and the value the
// digits paint must be the same value; a clamp at the paint would leave the
// engine computing a score against a time nobody ever saw.
export const TIME_CAP = 999

// #3026 — the hall of fame: the original kept a best time per field size,
// forever. The logic lives HERE behind an injected get/set pair so Node can
// audit the round-trip without a browser (the same law as the tab audit: the
// rules sit in the pure module, the tab supplies the hardware — localStorage
// is the browser's 3-glyph EEPROM). Pure except for `set`; no engine state
// touched, stateHash never sees any of it.
export const bestKey = (diff) => `minesweeper.best.${diff}`

export function readBest(get, diff) {
    let raw = null
    try { raw = get(bestKey(diff)) } catch { return null } // private mode: no hall, no crash
    if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) return null // corrupt garbage reads as "no record yet" — and the next win heals it
    const v = parseInt(raw.trim(), 10)
    return v >= 1 && v <= TIME_CAP ? v : null // the floor is 1s (the clock's first tick), the ceiling is the panel's
}

// Judge a finished win against the stored best. `sec < 1` is not a time
// (a forceWin'd zero-second close must not enter the hall). Ties are NOT
// records — the hall remembers the first to do it, like the original's
// top-ten board. A failing store still reports the record honestly for this
// session (the player saw it) — only persistence is lost, never truth.
export function recordWin(get, set, diff, sec) {
    const prev = readBest(get, diff)
    if (!(sec >= 1) || (prev != null && sec >= prev)) return { best: prev, record: false }
    try { set(bestKey(diff), String(sec)) } catch { /* quota/private mode — the run still counts as seen */ }
    return { best: sec, record: true }
}

export function neighbors(s, x, y, cb) {
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue
            const nx = x + dx, ny = y + dy
            if (nx >= 0 && ny >= 0 && nx < s.w && ny < s.h) cb(nx, ny)
        }
    }
}

export function newGame(diffIdx = 0, seed = 20261012) {
    const d = DIFFS[((diffIdx % DIFFS.length) + DIFFS.length) % DIFFS.length]
    const n = d.w * d.h
    return {
        diff: d.name, diffIdx: ((diffIdx % DIFFS.length) + DIFFS.length) % DIFFS.length,
        w: d.w, h: d.h, cell: d.cell, par: d.par,
        totalMines: d.mines, seed: seed >>> 0, rngState: seed >>> 0,
        mines: new Uint8Array(n), clue: new Uint8Array(n),
        open: new Uint8Array(n), flag: new Uint8Array(n),
        opened: 0, flags: 0, planted: false, plantTries: 0, plantMoves: 0,
        cursor: { x: d.w >> 1, y: d.h >> 1 },
        screen: 'idle', end: null, why: '',
        tick: 0, sec: 0, score: 0,
        events: [],
    }
}

// ------------------------------------------------- custom density (#10954) ----
// The original's menu carries Custom: arbitrary width, height and mine count.
// The DIFFS presets stay the spec for the three cabinet difficulties; a
// custom spec carries the same shape with cell/par derived from the area,
// and plantAt remains the honest gate — a density the slack solver cannot
// prove throws, and the shell returns the player to the setup surface with
// the reason. The bounds are MEASURED against the generator, never guessed
// (probe, #10954 checkpoint): every board ≤ 286 cells plants 8/8 seeds in
// ≤ 1.8 s at the presets' 9–12% band, while 30×16 (480 cells) proves only
// 7/8 seeds at 11.3% — worst 25.7 s — and 1/8 at 15%, 0/8 above. So the
// custom envelope stays inside the proven one: a bigger field than any
// preset in one dimension, never a board the gate cannot pay for. A true
// 30×16 monster needs a faster plantAt budget — engine work of its own.
export const CUSTOM_BOUNDS = { w: [4, 24], h: [4, 13], densityCap: 0.1 }

export function customMaxMines(w, h) {
    return Math.max(1, Math.floor((w * h - 9) * CUSTOM_BOUNDS.densityCap))
}

export function customSpec(w, h, mines) {
    const cw = Math.max(CUSTOM_BOUNDS.w[0], Math.min(CUSTOM_BOUNDS.w[1], Math.round(w) || CUSTOM_BOUNDS.w[0]))
    const ch = Math.max(CUSTOM_BOUNDS.h[0], Math.min(CUSTOM_BOUNDS.h[1], Math.round(h) || CUSTOM_BOUNDS.h[0]))
    const cm = Math.max(1, Math.min(customMaxMines(cw, ch), Math.round(mines) || 1))
    // Pixel sizes in the DIFFS family: the field paints chunky on small
    // boards and fine on big ones, with a floor the clue digits stay
    // legible at (GENERAL's 11 is the proven floor; 10 keeps the worst
    // case one step under it).
    const cell = Math.max(10, Math.min(24, Math.floor(220 / cw), Math.floor(200 / ch)))
    const par = Math.round(cw * ch * 0.8)
    return { name: 'CUSTOM', w: cw, h: ch, mines: cm, cell, par }
}

export function newCustomGame(spec, seed = 20261012) {
    const d = customSpec(spec.w, spec.h, spec.mines)
    const n = d.w * d.h
    return {
        diff: d.name, diffIdx: 3, spec: { w: d.w, h: d.h, mines: d.mines },
        w: d.w, h: d.h, cell: d.cell, par: d.par,
        totalMines: d.mines, seed: seed >>> 0, rngState: seed >>> 0,
        mines: new Uint8Array(n), clue: new Uint8Array(n),
        open: new Uint8Array(n), flag: new Uint8Array(n),
        opened: 0, flags: 0, planted: false, plantTries: 0, plantMoves: 0,
        cursor: { x: d.w >> 1, y: d.h >> 1 },
        screen: 'idle', end: null, why: '',
        tick: 0, sec: 0, score: 0,
        events: [],
    }
}

function computeClues(s) {
    s.clue.fill(0)
    for (let y = 0; y < s.h; y++) {
        for (let x = 0; x < s.w; x++) {
            if (s.mines[idx(s, x, y)]) continue
            let n = 0
            neighbors(s, x, y, (nx, ny) => { if (s.mines[idx(s, nx, ny)]) n++ })
            s.clue[idx(s, x, y)] = n
        }
    }
}

function clearMineZone(s, fx, fy) {
    const kill = new Set([idx(s, fx, fy)])
    neighbors(s, fx, fy, (nx, ny) => kill.add(idx(s, nx, ny)))
    return kill
}

// Verify the layout the way the gate does: dig the first click, run the
// SLACK solver (chord forbidden — the hard constraint). The full-rule pass
// was deleted deliberately: the solver's chord rule fires only when a
// clue's FLAG count equals its clue, the gate never sets a flag, so
// "full" and "slack" certify exactly the same board here — the second
// solve was pure duplicated work (and GENERAL generation felt it: seconds).
// Returns the ambiguous pocket the failure got stuck on: the safe cells
// the rule set could not crack. Repair pulls mines out of THAT pocket, so
// the hill-climb faces one problem at a time instead of reshuffling the
// whole field (which rejected ~1 board in 500 at real densities and took
// seconds per fair board).
function verifyLayout(s, fx, fy) {
    const g = cloneGame(s)
    g.open.fill(0); g.flag.fill(0); g.opened = 0; g.flags = 0; g.end = null; g.why = ''
    openCell(g, fx, fy)
    const slack = solveOn(g, { subset: true, chord: false })
    if (!slack.win || slack.guesses > GUESS_LIMIT) return { ok: false, stuck: slack.stuck }
    return { ok: true, stuck: [] }
}

// The fairness gate. plantAt() lays a random board and hands it to the
// zero-guess solvers; boards that force a guess — or that only close by
// chording (the slack rule: take away the strongest rule and the win must
// survive) — are not thrown away wholesale, they are REPAIRED: a greedy
// hill-climb that pulls mines out of the ambiguous pocket and re-verifies,
// KEEPING a move only if the stuck pocket strictly shrinks and reverting
// everything else. Random-walk repair oscillated at SAPPER density (89
// moves, mostly regressions); a hill-climb cannot wander. All inside one
// deterministic rng stream: same (seed, firstClick) replays the same
// board, so the harness audits exactly what the player gets.
export function plantAt(s, fx, fy) {
    const rng = rng32(s.rngState)
    const cells = s.w * s.h
    if (s.totalMines > cells - 9) throw new Error(`${s.diff}: ${s.totalMines} mines leave no safe first click`)
    const forbidden = clearMineZone(s, fx, fy)
    let moves = 0
    for (let fresh = 0; fresh < 30; fresh++) {
        s.mines.fill(0)
        const spots = []
        for (let i = 0; i < cells; i++) if (!forbidden.has(i)) spots.push(i)
        for (let i = spots.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1))
            const t = spots[i]; spots[i] = spots[j]; spots[j] = t
        }
        for (let i = 0; i < s.totalMines; i++) s.mines[spots[i]] = 1
        computeClues(s)
        let verdict = verifyLayout(s, fx, fy)
        let lastStuck = -1
        let stall = 0
        for (let iter = 0; iter < 120 && !verdict.ok; iter++) {
            const stuck = verdict.stuck
            // plateau escape: 5 moves with no improvement and the layout is
            // a lost cause — take a fresh random layout rather than burn the
            // budget polishing an ambiguous corpse. (Was 24, then 12: with
            // the honest stall report, a pocket that has not shrunk in a
            // handful of moves almost never shrinks at all — the worst seed
            // spent ~5 s on 16 layouts' worth of useless moves.)
            if (stuck.length === lastStuck) { if (++stall > 5) break } else stall = 0
            lastStuck = stuck.length
            const stuckSet = new Set(stuck)
            const adj = adjOf(s.w, s.h)
            const sources = []
            for (const c of stuck) {
                if (s.mines[c]) sources.push(c)
                else for (const n of adj[c]) if (s.mines[n]) sources.push(n)
            }
            const dests = []
            for (let i = 0; i < cells; i++) {
                if (s.mines[i] || forbidden.has(i) || stuckSet.has(i)) continue
                dests.push(i)
            }
            if (!sources.length || !dests.length) break
            const before = s.mines.slice()
            const a = sources[Math.floor(rng() * sources.length)]
            const b = dests[Math.floor(rng() * dests.length)]
            s.mines[a] = 0
            s.mines[b] = 1
            computeClues(s)
            const v2 = verifyLayout(s, fx, fy)
            if (v2.ok || v2.stuck.length < stuck.length) {
                verdict = v2
                moves++
            } else {
                s.mines.set(before)
                computeClues(s)
            }
        }
        if (verdict.ok) {
            s.rngState = (s.rngState + 0x9e3779b9) >>> 0
            s.planted = true
            s.plantTries = fresh + 1
            s.plantMoves = moves
            openCell(s, fx, fy)
            s.screen = 'play'
            s.events.push({ t: 'plant', x: fx, y: fy, tries: s.plantTries, moves })
            return
        }
    }
    throw new Error(`${s.diff}: no fair board in 30 layouts × 120 repairs — density is a design failure, not a seed problem`)
}

// -------------------------------------------------------------- moves ----
function openCell(s, x, y) {
    const i = idx(s, x, y)
    if (s.open[i]) return false
    s.open[i] = 1
    s.opened++
    if (s.flag[i]) { s.flag[i] = 0; s.flags-- }
    if (s.mines[i]) {
        s.end = 'dead'
        s.why = `a mine at ${x},${y}`
        s.events.push({ t: 'boom', x, y })
        return true
    }
    if (s.clue[i] === 0) {
        let dug = 0
        const stack = [[x, y]]
        const seen = new Set([i])
        while (stack.length) {
            const [cx, cy] = stack.pop()
            neighbors(s, cx, cy, (nx, ny) => {
                const ni = idx(s, nx, ny)
                if (seen.has(ni) || s.open[ni] || s.mines[ni]) return
                seen.add(ni)
                if (!s.open[ni]) { s.open[ni] = 1; s.opened++; dug++ }
                if (s.clue[ni] === 0) stack.push([nx, ny])
            })
        }
        if (dug) s.events.push({ t: 'flood', x, y, dug })
    }
    if (s.opened === s.w * s.h - s.totalMines) {
        s.end = 'win'
        s.score = s.totalMines * 100 + Math.max(0, s.par - s.sec) * 10
        s.why = `${s.totalMines} mines swept in ${s.sec}s — score ${s.score}`
        s.events.push({ t: 'win' })
    }
    return true
}

export function dig(s, x, y) {
    // The first click PLANTS, and a fresh board sits in 'idle' until
    // plantAt promotes it to 'play'. Guarding `!== 'play'` here rejected
    // the very dig meant to make it play — so the browser game could never
    // plant its first click (the Node battery never saw it because it
    // calls plantAt directly). A dig may therefore open a 'play' board or
    // plant an 'idle' one; a finished board is still refused.
    if (s.end || (s.screen !== 'play' && s.screen !== 'idle')) return false
    if (x < 0 || y < 0 || x >= s.w || y >= s.h) return false
    const i = idx(s, x, y)
    if (!s.planted) return plantAt(s, x, y)
    if (s.open[i]) { s.events.push({ t: 'dry', x, y }); return false }
    if (s.flag[i]) { s.events.push({ t: 'nope', x, y }); return false }
    return openCell(s, x, y)
}

export function flag(s, x, y) {
    if (s.end || s.screen !== 'play' || !s.planted) return false
    if (x < 0 || y < 0 || x >= s.w || y >= s.h) return false
    const i = idx(s, x, y)
    if (s.open[i]) return false
    s.flag[i] ^= 1
    s.flags += s.flag[i] ? 1 : -1
    s.events.push({ t: s.flag[i] ? 'flag' : 'unflag', x, y })
    return true
}

export function chord(s, x, y) {
    if (s.end || s.screen !== 'play') return false
    if (x < 0 || y < 0 || x >= s.w || y >= s.h) return false
    const i = idx(s, x, y)
    if (!s.open[i] || s.clue[i] === 0) return false
    let around = 0, covered = []
    neighbors(s, x, y, (nx, ny) => {
        const ni = idx(s, nx, ny)
        if (s.flag[ni]) around++
        // The satisfied chord opens covered UNFLAGGED cells only (#3009): the
        // original's chord click never touches a flagged cell — the flag is
        // what the click reads as "mine accounted for". Wrong flags stay fatal
        // the original's way: they satisfy the clue while the REAL mine stays
        // unflagged, so the chord opens it and the claim costs the seat. What
        // the old line did — detonating a CORRECTLY flagged mine — contradicted
        // both the original and this module's own solver (whose chord rule
        // reads `!s.flag[c]`), and it is how sweepplay ended `dead` with
        // every flag right and the board swept (71/71, #3008).
        if (!s.open[ni] && !s.flag[ni]) covered.push([nx, ny])
    })
    // #3011: rejection says WHY. `deficit` is how many flags the clue still
    // wants, so the shell can show the player what the chord was missing
    // instead of a bare no. (A negative deficit = over-flagged; the paint
    // clamps it. Presentation reads the field, the rules never change.)
    if (around !== s.clue[i]) { s.events.push({ t: 'nope', x, y, deficit: s.clue[i] - around }); return false }
    let acted = false
    for (const [cx, cy] of covered) {
        if (openCell(s, cx, cy)) acted = true
        if (s.end) break
    }
    if (acted) s.events.push({ t: 'chord', x, y })
    return acted
}

export function step(s) {
    s.tick++
    // #3026: the clock pins at the panel's ceiling (TIME_CAP) — the original's
    // 3-glyph VFD has no thousands digit, so 999 is the end of its number line.
    if (s.screen === 'play' && s.planted && !s.end && s.tick % 30 === 0 && s.sec < TIME_CAP) s.sec++
}

// ---------------------------------------------------------------- solver ----
// The referee. Works on plain arrays so it can audit a live half-played
// board (PROGNOSIS) or a freshly planted one (the fairness gate) with the
// same code. `opts.chord:false` is the SLACK world — no shortcut allowed.
// Every dig it cannot derive is counted as a guess: fairness is exactly
// `guesses === 0 && win`.
// adjacency cache per board shape — the solver runs thousands of times
// during generation, and recomputing neighbor lists every pass is pure waste.
const ADJ = new Map()
function adjOf(w, h) {
    const key = `${w}x${h}`
    let adj = ADJ.get(key)
    if (!adj) {
        adj = new Array(w * h)
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const out = []
                for (let dy = -1; dy <= 1; dy++) {
                    for (let dx = -1; dx <= 1; dx++) {
                        if (!dx && !dy) continue
                        const nx = x + dx, ny = y + dy
                        if (nx >= 0 && ny >= 0 && nx < w && ny < h) out.push(ny * w + nx)
                    }
                }
                adj[y * w + x] = out
            }
        }
        ADJ.set(key, adj)
    }
    return adj
}

// The referee. Works on a clone the caller hands in (open=1 open, mine=1
// mine). `opts.chord:false` is the SLACK world — no shortcut allowed. Every
// dig it cannot DERIVE is a guess, and fairness is exactly `guesses === 0`.
// The completion's scopes (#12756): the pocket DFS is exponential in the
// worst case, so it runs behind hard caps and FAILS OPEN — an aborted or
// out-of-scope completion derives nothing and the old rule set's behavior is
// byte-for-byte unchanged. COVER_CAP bounds the whole covered set (a stall
// past this is not a pocket the completion was built for — the scout's whole
// stall class sat at 11..34 covered); COMP_CAP bounds ONE component — masks
// are int32 and 1 << pos wraps past 30; NODE_CAP bounds the DFS; ASSIGN_CAP
// bounds the valid-assignment list.
const COVER_CAP = 40
const COMP_CAP = 30
const NODE_CAP = 60000
const ASSIGN_CAP = 20000

function solveOn(s, opts = {}) {
    const useSubset = opts.subset !== false
    const useChord = opts.chord !== false
    const adj = adjOf(s.w, s.h)
    const cells = s.w * s.h
    const open = Uint8Array.from(s.open)
    let openCount = 0
    for (let i = 0; i < cells; i++) if (open[i]) openCount++
    const plan = []
    let guesses = 0, passes = 0
    let acted = true
    // Stamps instead of fresh Uint8Arrays per pass: a derivation is live
    // for the pass that made it (stamp === token). The referee runs
    // thousands of full solves during generation, and the profile said so.
    const mineStamp = new Int32Array(cells)
    const safeStamp = new Int32Array(cells)
    const uaMark = new Int32Array(cells)
    const ubMark = new Int32Array(cells)
    let token = 0, uaTok = 0, ubTok = 0
    while (acted && openCount < cells - s.totalMines && passes < cells * 4) {
        acted = false
        passes++
        token++
        const safeSet = []
        const ruleOf = new Array(cells)
        const mineSet = []
        const isMine = (c) => mineStamp[c] === token
        const isSafe = (c) => safeStamp[c] === token
        // coverage only changes when cells open (end of pass), so cache
        // it per pass; clues likewise.
        const clues = []
        const covCache = new Map()
        for (let i = 0; i < cells; i++) {
            if (!open[i] || s.clue[i] === 0) continue
            clues.push(i)
            const out = []
            for (const c of adj[i]) if (!open[c]) out.push(c)
            covCache.set(i, out)
        }
        const covC = (i) => covCache.get(i)
        if (globalThis.PASSDUMP) globalThis.PASSDUMP(passes, open, s, mineStamp, token, safeStamp, guesses)
        // single-square: N unknowns under an N-clue are all mines; a clue
        // whose mines are all accounted for is safe everywhere else.
        for (const i of clues) {
            const cov = covC(i)
            if (!cov.length) continue
            let mLeft = s.clue[i], uLen = 0
            for (const c of cov) if (isMine(c)) mLeft--; else uLen++
            if (!uLen) continue
            if (mLeft === uLen) { for (const c of cov) if (!isMine(c)) { mineStamp[c] = token; ruleOf[c] = 'single-mines'; mineSet.push(c) }; acted = true }
            else if (mLeft === 0) { for (const c of cov) if (!isMine(c)) { safeStamp[c] = token; ruleOf[c] = 'single-safe'; safeSet.push(c) }; acted = true }
        }
        // subset-pair: nested unknown sets, the difference of the counts
        // lives in the difference of the sets. Counts are reduced by the
        // derived mines ADJACENT to each clue — never by the filtered set
        // itself. The first version subtracted `ac.filter(isMine)` from a
        // set that had ALREADY filtered mines out, so dm was the raw clue
        // delta and "0 = all safe" fired on every second board: the
        // referee was certifying mines as safe, and because the fairness
        // gate runs this same referee, the illusion confirmed itself.
        // Pairing is restricted to clues that SHARE a covered cell (built
        // off a cell→clues incidence list): clues with no shared unknown
        // can never nest, so the candidate cut changes no verdict — it
        // only stops the pass from being O(clues²) on a stuck GENERAL.
        // Membership is stamps, not Sets: same verdict, no allocation.
        if (useSubset) {
            const byCell = new Map()
            for (const i of clues) {
                for (const c of covC(i)) {
                    let l = byCell.get(c)
                    if (!l) byCell.set(c, l = [])
                    l.push(i)
                }
            }
            const ua = []
            for (const ai of clues) {
                // ua is REBUILT per ai — reusing one array across the loop
                // let stale cells keep a freshly-set uaMark: a pair could
                // nest against cells its own clue never covers and file a
                // true mine into the diff. The brute-force oracle caught
                // the stale reuse deriving (0,6) as a mine with dm=1 vs a
                // two-cell diff. Stale reuse is why a scratch array wants
                // one owner per iteration.
                ua.length = 0
                const covA = covC(ai)
                let kA = s.clue[ai]
                for (const c of covA) {
                    if (isMine(c)) kA--
                    else if (!isSafe(c)) ua.push(c)
                }
                if (kA < 0 || !ua.length) continue
                const uaLen = ua.length
                uaTok++
                for (let j = 0; j < uaLen; j++) uaMark[ua[j]] = uaTok
                const cands = []
                for (const c of covA) {
                    if (isSafe(c)) continue
                    for (const b of byCell.get(c)) if (b !== ai) cands.push(b)
                }
                for (const bi of cands) {
                    const covB = covC(bi)
                    let kB = s.clue[bi]
                    for (const c of covB) if (isMine(c)) kB--
                    if (kB < 0 || kB > kA) continue
                    // ubTok is PER CANDIDATE: a stale mark from the
                    // previous pair must never read as "in this ub".
                    ubTok++
                    let ubLen = 0
                    let nested = true
                    for (const c of covB) {
                        if (isMine(c) || isSafe(c)) continue
                        if (uaMark[c] !== uaTok) { nested = false; break }
                        ubMark[c] = ubTok
                        ubLen++
                    }
                    if (!nested || !ubLen) continue
                    let diffLen = 0
                    for (let j = 0; j < uaLen; j++) {
                        const c = ua[j]
                        if (ubMark[c] !== ubTok && safeStamp[c] !== token) diffLen++
                    }
                    if (!diffLen) continue
                    const dm = kA - kB
                    if (dm === diffLen) { for (let j = 0; j < uaLen; j++) { const c = ua[j]; if (ubMark[c] !== ubTok && safeStamp[c] !== token) { mineStamp[c] = token; ruleOf[c] = 'subset-mines'; mineSet.push(c) } }; acted = true }
                    else if (dm === 0) { for (let j = 0; j < uaLen; j++) { const c = ua[j]; if (ubMark[c] !== ubTok && safeStamp[c] !== token) { safeStamp[c] = token; ruleOf[c] = 'subset-safe'; safeSet.push(c) } }; acted = true }
                }
            }
        }
        if (useChord) {
            for (const i of clues) {
                const cov = covC(i)
                let flagged = 0, restLen = 0
                for (const c of cov) if (s.flag[c]) flagged++; else if (!isMine(c) && !isSafe(c)) restLen++
                if (restLen && flagged === s.clue[i]) {
                    for (const c of cov) if (!s.flag[c] && !isMine(c) && !isSafe(c)) { safeStamp[c] = token; ruleOf[c] = 'chord'; safeSet.push(c) }
                    acted = true
                }
            }
        }
        // COMPLETION (#12756, scout round 2): single-square + subset can run
        // out while the covered set is still DETERMINED. The browser scout
        // proved it the hard way: a board the gate certified closes under its
        // own certified plan 12/12, yet the step-by-step re-solve path (the
        // one nextDigs, the WATCH seat and the attract demo all ride) stalled
        // on HALF of them — with cells left that are safe in every consistent
        // world. The game's own PROGNOSIS said it aloud: "NEEDS A GUESS from
        // here (the gate would have rejected this board — file it)". So at the
        // fixed point — no rule derived a safe cell, nothing opened, the next
        // pass would be identical — enumerate the worlds the visible clues
        // allow (the sweepcheck oracle's technique, turned inward) and derive
        // what every world agrees on: a cell safe in every world is safe, a
        // mine in every world is a mine. Logical consequence is monotone in
        // information — more opened cells only ever remove worlds — so a board
        // certified under THIS closure stays closable under any order of safe
        // play: the marquee's promise stops being one plan's promise.
        //
        // The enumeration splits the covered set into CONSTRAINT COMPONENTS
        // (cells linked by an opened clue that covers both). Each component
        // is DFS'd on its own: cells take 0/1, partial clue sums prune
        // (sum > need, or need still out of reach with the cells left), so a
        // leaf is exactly a locally-valid assignment. Interior covered cells
        // (no opened clue touches them) are free variables — one pseudo-
        // component whose per-cell verdicts are {mine:1}/{safe:0}. A mine-
        // budget DP stitches the components: a cell is forced when NO
        // combination of the other components' achievable mine counts plus
        // the forced cell reaches the board's total. Every stage is capped
        // (COVER_CAP/NODE_CAP/ASSIGN_CAP) and any abort FAILS OPEN: the
        // completion derives nothing, acted stands, and the old rule set's
        // behavior is unchanged. Pocket-safe opens cells (acted); pocket-mine
        // only feeds the ledger — mines never open, so they cannot unstick a
        // pass and must not hold acted true or the loop spins to the cap.
        if (safeSet.length === 0 && openCount < cells - s.totalMines) {
            const covered = []
            for (let i = 0; i < cells; i++) if (!open[i]) covered.push(i)
            if (covered.length >= 2 && covered.length <= COVER_CAP) {
                // frontier: covered cells an opened clue still covers
                const byCell = new Map()
                const F = new Set()
                for (const i of clues) {
                    for (const c of covC(i)) {
                        F.add(c)
                        let l = byCell.get(c)
                        if (!l) byCell.set(c, l = [])
                        l.push(i)
                    }
                }
                // components by BFS over clue incidence
                const comps = []
                const compOf = new Map()
                for (const start of F) {
                    if (compOf.has(start)) continue
                    const id = comps.length
                    const cellsL = [], clueSet = new Set(), queue = [start]
                    compOf.set(start, id)
                    while (queue.length) {
                        const c = queue.pop()
                        cellsL.push(c)
                        for (const i of byCell.get(c)) {
                            if (clueSet.has(i)) continue
                            clueSet.add(i)
                            for (const d of covC(i)) if (!compOf.has(d)) { compOf.set(d, id); queue.push(d) }
                        }
                    }
                    comps.push({ cells: cellsL, clues: [...clueSet] })
                }
                // interior pseudo-component: free variables, one each
                const interior = covered.filter((c) => !F.has(c))
                if (interior.length) comps.push({ cells: interior, clues: [], free: true })
                const k = s.totalMines
                // per component: the set of achievable mine counts, and per
                // cell the counts achievable with that cell forced mine/safe
                const compCounts = []
                const fMine = [], fSafe = []
                let aborted = false
                for (const comp of comps) {
                    const n = comp.cells.length
                    if (!comp.free && n > COMP_CAP) { aborted = true; break }
                    if (comp.free) {
                        const all = new Uint8Array(k + 1)
                        for (let c = 0; c <= Math.min(k, n); c++) all[c] = 1
                        compCounts.push(all)
                        // forcing ONE interior cell still leaves the other
                        // interior cells free: the forced component's
                        // achievable counts are {1..n} (mine) / {0..n-1} (safe)
                        fMine.push(comp.cells.map(() => { const a = new Uint8Array(k + 1); for (let c = 1; c <= Math.min(k, n); c++) a[c] = 1; return a }))
                        fSafe.push(comp.cells.map(() => { const a = new Uint8Array(k + 1); for (let c = 0; c <= Math.min(k, n - 1); c++) a[c] = 1; return a }))
                        continue
                    }
                    const loc = new Map()
                    comp.cells.forEach((c, q) => loc.set(c, q))
                    const localClues = comp.clues.map((i) => ({ need: s.clue[i], cells: covC(i).map((c) => loc.get(c)) }))
                    const ofCell = Array.from({ length: n }, () => [])
                    localClues.forEach((lc, l) => { for (const q of lc.cells) ofCell[q].push(l) })
                    const need = Int32Array.from(localClues, (lc) => lc.need)
                    const L = localClues.length
                    const sum = new Int32Array(L), left = new Int32Array(L)
                    localClues.forEach((lc, l) => { left[l] = lc.cells.length })
                    const out = []
                    const dfs = (pos, mask, count) => {
                        if (++nodes > NODE_CAP) { aborted = true; return }
                        if (pos === n) { out.push({ mask, count }); if (out.length > ASSIGN_CAP) aborted = true; return }
                        for (let v = 1; v >= 0; v--) {
                            // a component can never contribute more mines than
                            // the whole board has — prune the mine branch over budget
                            if (v === 1 && count + 1 > k) continue
                            let ok = true, applied = 0
                            for (const l of ofCell[pos]) {
                                sum[l] += v; left[l]--; applied++
                                if (sum[l] > need[l] || sum[l] + left[l] < need[l]) { ok = false; break }
                            }
                            if (ok) dfs(pos + 1, mask | (v << pos), count + v)
                            for (let t = 0; t < applied; t++) { const l = ofCell[pos][t]; sum[l] -= v; left[l]++ }
                            if (aborted) return
                        }
                    }
                    let nodes = 0
                    dfs(0, 0, 0)
                    if (aborted) break
                    // count sets: component-wide, and per-cell forced
                    const cc = new Uint8Array(k + 1)
                    const fm = comp.cells.map(() => new Uint8Array(k + 1))
                    const fs = comp.cells.map(() => new Uint8Array(k + 1))
                    for (const a of out) {
                        if (a.count <= k) cc[a.count] = 1
                        for (let q = 0; q < n; q++) {
                            if (a.count > k) continue
                            if (a.mask & (1 << q)) fm[q][a.count] = 1
                            else fs[q][a.count] = 1
                        }
                    }
                    compCounts.push(cc)
                    fMine.push(fm)
                    fSafe.push(fs)
                }
                if (!aborted) {
                    // sat(forced): does ANY consistent world put `forced` the
                    // way it says and total exactly k mines? The true board is
                    // one such world, so a false here is a modeling bug — fail
                    // open rather than derive on a broken premise.
                    const sat = (forced) => {
                        let acc = new Uint8Array(k + 1)
                        acc[0] = 1
                        for (let j = 0; j < comps.length; j++) {
                            const sets = forced && forced.j === j
                                ? (forced.v ? fMine[j][forced.q] : fSafe[j][forced.q])
                                : compCounts[j]
                            const next = new Uint8Array(k + 1)
                            let any = 0
                            for (let a = 0; a <= k; a++) {
                                if (!acc[a]) continue
                                for (let b = 0; b <= k - a; b++) if (sets[b]) { next[a + b] = 1; any = 1 }
                            }
                            if (!any) return false
                            acc = next
                        }
                        return acc[k] === 1
                    }
                    if (sat(null)) {
                        let derivedSafe = 0
                        for (let j = 0; j < comps.length; j++) {
                            for (let q = 0; q < comps[j].cells.length; q++) {
                                const c = comps[j].cells[q]
                                if (isMine(c) || isSafe(c)) continue
                                if (!sat({ j, q, v: 1 })) { safeStamp[c] = token; ruleOf[c] = 'pocket-safe'; safeSet.push(c); acted = true; derivedSafe++ }
                                else if (!sat({ j, q, v: 0 })) { mineStamp[c] = token; ruleOf[c] = 'pocket-mine'; mineSet.push(c) }
                            }
                        }
                        // Closure exhausted with nothing derivable: the state
                        // is a true fixed point (the subset-mines re-derivations
                        // that held acted true change no state — mines never
                        // open, the solver never flags). Say so: one guess.
                        if (!derivedSafe) acted = false
                    }
                }
            }
        }
        for (const c of mineSet) {
            if (!s.mines[c]) {
                throw new Error(`fairness solver derived a SAFE cell as MINE at ${c % s.w},${(c / s.w) | 0} (rule: ${ruleOf[c]}) — the referee is broken, every verdict from this rule set is suspect`)
            }
        }
        for (const c of safeSet) {
            if (open[c]) continue
            if (s.mines[c]) {
                throw new Error(`fairness solver derived a MINE as SAFE at ${c % s.w},${(c / s.w) | 0} (rule: ${ruleOf[c]}) — the referee is broken, every verdict from this rule set is suspect`)
            }
            open[c] = 1
            openCount++
            plan.push({ x: c % s.w, y: (c / s.w) | 0, rule: ruleOf[c] })
            acted = true
        }
        // Stalled: derivation stopped with cells left. A solver that DIGS
        // un-derived cells poisons its own state — opening a possible mine
        // drops it from every later coveredOf() while clue[] keeps counting
        // it, and the phantom mine then "proves" safe cells to be mines
        // (that was the single-mines lie at 12,4, thrown from inside the
        // generator's own gate). Guesses are forbidden by definition: the
        // solver returns the stuck state, counts the guess, and STOPS.
        if (!acted && openCount < cells - s.totalMines) guesses++
    }
        // Stamped facts that SURVIVED the whole solve: any cell ever
        // stamped mine (and never opened) or ever stamped safe. Tokens
        // change per pass, so the ledger scans for a NON-ZERO stamp, not
        // the final token — a first version that keyed on the final token
        // silently dropped every earlier pass's derivations, and one that
        // keyed on the final mineSet dropped earlier passes too. The
        // oracle enumerates worlds consistent with the FULL derivation
        // ledger, so a partial ledger fabricates worlds the rules already
        // excluded. The generator owns the mine map here (the player
        // never may); unfairness is only ever the player's.
        const ledgerMines = [], ledgerSafe = []
        for (let i = 0; i < cells; i++) {
            if (mineStamp[i] !== 0 && !open[i]) ledgerMines.push(i)
            else if (safeStamp[i] !== 0) ledgerSafe.push(i)
        }
        const stuck = []
        for (let i = 0; i < cells; i++) if (!open[i] && !s.mines[i]) stuck.push(i)
        return { win: openCount >= cells - s.totalMines, guesses, plan, passes, stuck, derivedMines: ledgerMines, derivedSafe: ledgerSafe }
}

// Solve a copy of the live board — the player's real flags are part of the
// evidence for chording; PROGNOSIS clones first and reports on it.
export function solve(s, opts = {}) {
    return solveOn(cloneGame(s), opts)
}

// The attract autopilot: the CORE rule set only — single-square and subset,
// no chord, no flag bookkeeping — the exact rules the fairness gate proved
// this board closes with. The demo can never show a shortcut the gate did
// not certify, and the player sees a run of pure logic start to finish.
export function nextDigs(s) {
    const r = solve(s, { subset: true, chord: false })
    return r.plan.filter((p) => !s.open[idx(s, p.x, p.y)])
}

// ------------------------------------------------------------- plumbing ----
export function cloneGame(s) {
    return {
        ...s,
        mines: Uint8Array.from(s.mines),
        clue: Uint8Array.from(s.clue),
        open: Uint8Array.from(s.open),
        flag: Uint8Array.from(s.flag),
        cursor: { ...s.cursor },
        events: [],
    }
}

export function stateHash(s) {
    let h = 0x811c9dc5 >>> 0
    const mix = (n) => { h = Math.imul(h ^ (n | 0), 0x01000193) >>> 0 }
    mix(s.w); mix(s.h); mix(s.totalMines); mix(s.opened); mix(s.flags)
    mix(s.open ? Array.prototype.reduce.call(s.open, (a, v) => (a + v * 7) | 0, 0) : 0)
    mix(Array.prototype.reduce.call(s.flag, (a, v) => (a + v * 13) | 0, 0))
    mix(Array.prototype.reduce.call(s.mines, (a, v) => (a + v * 31) | 0, 0))
    mix(s.sec); mix(s.score)
    if (s.end) { mix(s.end === 'win' ? 11 : 12) }
    return h >>> 0
}
