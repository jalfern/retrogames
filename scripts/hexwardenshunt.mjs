// HEXWARDENS rung-14 probe — the grudge-pair lifecycle, plus the rung-16
// last-stand lens.
//
// The gap rung 13 left open (#6167): "the 2.1% of gated pairs the sim never
// resolves." This probe measures that residual directly. It runs self-play
// batches (CPU-vs-CPU, the squad perspective the gate uses) and follows every
// grudge pair — side S holding a memory of killer K — from the stamp to the
// end of the game, then classifies its fate from the event log:
//
//   · revenge   — a unit of side S killed K (the memory was settled by the blade)
//   · faded     — the grudge cooled (grudgeWeight → 0) before the game ended
//   · hot-end   — the grudge was STILL BURNING when the game ended
//
// Rung 16 adds the last-stand lens: at the bell the floor is always off (the
// wiped side is gone, the winner has no enemy), so every pair is also
// labelled by its HOLDER'S STATE AT THE LAST CONTEST MOMENT — the last turn
// boundary with living units on both sides, the last time the floor could
// bite. Cornered holders are "law-lit" (the floor held their grief burning
// through the endgame); open holders are the rung-14 clock's domain. The
// probe reports how often a side is cornered at all, the fates of law-lit vs
// open pairs (did the cornered side settle its feuds by the blade more?),
// and the residual split: law-lit grief vs clock victims.
//
// The residual that "never resolves" is the hot-end set with no revenge: a
// side still holding a lit grudge against a killer it never caught, with no
// turns left to cool it. The probe reports the game-length clock (turns/game
// vs GRUDGE_FADE), the stamp age of every residual, and the hunt landscape
// (how stale/far the trails are when a hunt is available) so the residual can
// be read against the texture that produced it. Run on the wide batch the
// answer is: the residual is a GAME-LENGTH artifact — the median game (5
// turns) is shorter than the fade window (6), 86% of residual pairs were
// stamped in the last two turns, and the hunts on offer are fresh (staleness
// 0) and close (median ~2 tiles). Nothing was chased and lost; the clock ran
// out. See the rung-14 section of the game README for the full reading.
//
// Headless: sim.js is importable in Node (the contract hexwardenscheck runs
// under), and gs.events carries every attack with {att, def, killed, counter}
// — exact kill attribution, no sim.js edit needed. Units only die in combat
// (sim.js lines 386/391), so the event log is a complete kill record.
//
// Usage: node scripts/hexwardenshunt.mjs [loSeed] [hiSeed]   (default 1000 1299)
import { makeGame, autoStep, grudgeWeight, grudgeHunt, lastStand } from '../src/games/Hexwardens/sim.js'

const LO = Number(process.argv[2] ?? 1000)
const HI = Number(process.argv[3] ?? 1299)

const pct = (n, d) => (d ? (100 * n / d).toFixed(1) + '%' : 'n/a')

let games = 0, wins = 0, losses = 0, stalls = 0, totalSteps = 0
const turnCounts = []
// pair tallies
let pairs = 0, revenge = 0, faded = 0, hotEnd = 0, hotEndNoRevenge = 0
let hotEndKillerAlive = 0, hotEndKillerDead = 0
// when was each hot-end-no-revenge pair stamped, relative to game end?
const stampAgeHist = {}
// stamp age (turn - lastStampTurn) for ALL pairs, to see the distribution
const allAgeHist = {}
// hunt landscape: availability + trail staleness/distance at turn boundaries
let huntAvail = 0, turnScans = 0
const huntStaleHist = {}, huntDistHist = {}
// per-mission
const byMission = {}
// rung 16: the last stand
let everCornered0 = 0, everCornered1 = 0   // games where a side was cornered at some point
let corneredTurns = 0                      // side-turns spent cornered across the batch
let corneredAtBell = 0                     // games whose last contest moment had a side cornered
// pair fates split by the holder's state at the last contest moment
const fateLit = { pairs: 0, revenge: 0, faded: 0, hotEnd: 0, residual: 0 }   // cornered — law-lit
const fateOpen = { pairs: 0, revenge: 0, faded: 0, hotEnd: 0, residual: 0 }  // open — the clock's

for (let seed = LO; seed <= HI; seed++) {
    const gs = makeGame(seed)
    let n = 0
    // rung 16: sample the last stand at every turn boundary; remember the
    // LAST CONTEST MOMENT — the last boundary with living units on both
    // sides, the last time the floor could bite.
    let ever0 = false, ever1 = false, myCorneredTurns = 0
    let moment = null
    while (!gs.end && n < 20000) {
        autoStep(gs); n++
        const c0 = lastStand(gs, 0), c1 = lastStand(gs, 1)
        if (c0) { ever0 = true; myCorneredTurns++ }
        if (c1) { ever1 = true; myCorneredTurns++ }
        let a0 = 0, a1 = 0
        for (const u of gs.units) { if (u.alive) { if (u.side === 0) a0++; else a1++ } }
        if (a0 > 0 && a1 > 0) moment = { c0, c1 }
    }
    if (ever0) everCornered0++
    if (ever1) everCornered1++
    corneredTurns += myCorneredTurns
    if (moment && (moment.c0 || moment.c1)) corneredAtBell++
    totalSteps += n
    turnCounts.push(gs.turn)
    games++
    const end = gs.end
    if (end === 'win') wins++
    else if (end === 'loss') losses++
    else stalls++

    const mid = gs.mission.id
    const M = byMission[mid] || (byMission[mid] = { games: 0, wins: 0, pairs: 0, revenge: 0, hotEnd: 0, residual: 0 })
    M.games++
    if (end === 'win') M.wins++

    // --- reconstruct every kill from the event log (exact attribution) ---
    // killerId -> Set(victimId). Direct kill: {att, def, killed:true}.
    // Counter-kill: {att, def, counter>0} where att ended dead (def countered).
    const sideOf = new Map(gs.units.map((u) => [u.id, u.side]))
    const killedBy = new Map() // victimId -> killerId (last writer; a unit dies once)
    for (const e of gs.events) {
        if (e.type !== 'attack') continue
        if (e.killed) killedBy.set(e.def, e.att)
        else if (e.counter > 0) {
            const A = gs.units.find((u) => u.id === e.att)
            if (A && !A.alive) killedBy.set(e.att, e.def)
        }
    }
    const aliveAt = (id) => { const u = gs.units.find((x) => x.id === id); return !!u && u.alive }
    // did side S ever kill victim K?
    const sideKilled = (S, K) => {
        const killer = killedBy.get(K)
        return killer !== undefined && sideOf.get(killer) === S
    }

    // --- walk the grudge maps: every pair side S ever stamped ---
    for (const S of [0, 1]) {
        for (const [K, stamp] of gs.grudge[S]) {
            pairs++
            M.pairs++
            const rev = sideKilled(S, K)
            const w = grudgeWeight(gs, S, K)
            const hot = w > 0
            const age = gs.turn - stamp.t
            allAgeHist[age] = (allAgeHist[age] || 0) + 1
            if (rev) { revenge++; M.revenge++ }
            if (!hot) faded++
            if (hot) {
                hotEnd++
                M.hotEnd++
                if (aliveAt(K)) hotEndKillerAlive++
                else hotEndKillerDead++
                if (!rev) {
                    hotEndNoRevenge++
                    M.residual++
                    stampAgeHist[age] = (stampAgeHist[age] || 0) + 1
                }
            }
            // rung 16: the same fate, split by the holder's state at the
            // last contest moment — cornered holders are law-lit (the floor
            // held their grief burning), open holders are the clock's.
            const lit = moment ? (S === 0 ? moment.c0 : moment.c1) : false
            const F = lit ? fateLit : fateOpen
            F.pairs++
            if (rev) F.revenge++
            if (!hot) F.faded++
            if (hot) { F.hotEnd++; if (!rev) F.residual++ }
        }
    }

    // --- hunt landscape: at the final board, what hunts are available? ---
    // (a turn-boundary snapshot of opportunity, not of cpuActUnit's pick)
    for (const u of gs.units) {
        if (!u.alive) continue
        const h = grudgeHunt(gs, u)
        if (!h) continue
        huntAvail++
        const m = gs.lastSeen[u.side] && gs.lastSeen[u.side][h.id]
        const stale = m ? gs.turn - m.turn : -1
        huntStaleHist[stale] = (huntStaleHist[stale] || 0) + 1
        huntDistHist[h.d] = (huntDistHist[h.d] || 0) + 1
    }
    turnScans++
}

const GRUDGE_FADE_TURNS = 6 // sim.js GRUDGE_FADE — the probe reads the constant, not imports it
const sortedTurns = [...turnCounts].sort((a, b) => a - b)
const tAt = (p) => sortedTurns[Math.floor(p * (sortedTurns.length - 1))]
const meanTurns = (turnCounts.reduce((a, b) => a + b, 0) / games).toFixed(1)
const shortGames = turnCounts.filter((t) => t < GRUDGE_FADE_TURNS).length

console.log('=== rung-14/16 grudge-pair lifecycle probe — seeds ' + LO + '..' + HI + ' ===')
console.log('games', games, 'wins', wins, 'losses', losses, 'stalls', stalls, 'avg steps/game', (totalSteps / games).toFixed(1))
console.log('')
console.log('--- game length (the clock the feuds have to run on) ---')
console.log('  turns/game:  min ' + sortedTurns[0] + '  p25 ' + tAt(0.25) + '  median ' + tAt(0.5) + '  p75 ' + tAt(0.75) + '  p90 ' + tAt(0.9) + '  max ' + sortedTurns[sortedTurns.length - 1] + '  mean ' + meanTurns)
console.log('  GRUDGE_FADE = ' + GRUDGE_FADE_TURNS + ' turns; games SHORTER than the fade window: ' + shortGames + '/' + games + ' (' + pct(shortGames, games) + ') — in these a grudge cannot cool before the bell')
console.log('')
console.log('--- grudge pairs (side S grudged killer K), every stamp across the batch ---')
console.log('  total pairs:        ', pairs, '(' + (pairs / games).toFixed(2) + '/game)')
console.log('  revenge (S killed K):', revenge, '(' + pct(revenge, pairs) + ')  ← the memory settled by the blade')
console.log('  faded (cooled):     ', faded, '(' + pct(faded, pairs) + ')')
console.log('  hot at end:         ', hotEnd, '(' + pct(hotEnd, pairs) + ')')
console.log('')
console.log('--- the hot-at-end set, split by the killer\'s fate ---')
console.log('  killer still alive (no revenge possible — S never caught K):', hotEndKillerAlive)
console.log('  killer dead (revenge landed, or K fell to another hand):   ', hotEndKillerDead)
console.log('')
console.log('--- the residual: hot at end AND never revenged (a feud the clock cut short) ---')
console.log('  residual pairs:     ', hotEndNoRevenge, '(' + pct(hotEndNoRevenge, pairs) + ' of pairs;', (hotEndNoRevenge / games).toFixed(2) + '/game)')
console.log('  stamp age at end (turn - lastStampTurn), ALL pairs:')
for (const k of Object.keys(allAgeHist).sort((a, b) => a - b)) console.log('    age ' + k + ': ' + allAgeHist[k] + (k >= GRUDGE_FADE_TURNS ? '  (faded)' : ''))
console.log('  stamp age at end for the residual (all < ' + GRUDGE_FADE_TURNS + ' — stamped too recently to cool):')
for (const k of Object.keys(stampAgeHist).sort((a, b) => a - b)) console.log('    age ' + k + ': ' + stampAgeHist[k])
console.log('')
console.log('--- hunt landscape (final-board snapshot: hunts AVAILABLE, not necessarily taken) ---')
console.log('  available hunts:    ', huntAvail, '(' + (huntAvail / games).toFixed(2) + '/game across ' + turnScans + ' final boards)')
console.log('  trail staleness:')
for (const k of Object.keys(huntStaleHist).sort((a, b) => a - b)) console.log('    staleness ' + k + ': ' + huntStaleHist[k])
console.log('  trail distance:')
for (const k of Object.keys(huntDistHist).sort((a, b) => a - b)) console.log('    dist ' + k + ': ' + huntDistHist[k])
console.log('')
console.log('--- by mission ---')
for (const m of Object.keys(byMission)) {
    const b = byMission[m]
    console.log('  ' + m + ': games ' + b.games + ' wins ' + b.wins + ' (' + pct(b.wins, b.games) + ') pairs ' + b.pairs + ' (' + (b.pairs / b.games).toFixed(2) + '/game) revenge ' + b.revenge + ' hotEnd ' + b.hotEnd + ' residual ' + b.residual)
}
console.log('')
console.log('--- rung 16: the last stand (the floor\'s texture) ---')
console.log('  games where side 0 was cornered at some point: ' + everCornered0 + ' (' + pct(everCornered0, games) + ')   side 1: ' + everCornered1 + ' (' + pct(everCornered1, games) + ')')
console.log('  side-turns spent cornered: ' + corneredTurns + ' (' + (corneredTurns / games).toFixed(2) + '/game)')
console.log('  games whose LAST CONTEST MOMENT had a side cornered (the last stand at the bell): ' + corneredAtBell + ' (' + pct(corneredAtBell, games) + ')')
console.log('')
console.log('--- pair fates by the holder at the last contest moment ---')
const fateLine = (name, F) => '  ' + name + ': pairs ' + F.pairs + ' — revenge ' + F.revenge + ' (' + pct(F.revenge, F.pairs) + ') — faded ' + F.faded + ' (' + pct(F.faded, F.pairs) + ') — hot at bell ' + F.hotEnd + ' (' + pct(F.hotEnd, F.pairs) + ')'
console.log(fateLine('cornered (law-lit)', fateLit))
console.log(fateLine('open (the clock\'s) ', fateOpen))
console.log('')
console.log('--- the residual split (hot at end, never revenged) ---')
console.log('  law-lit (holder cornered at the last contest moment): ' + fateLit.residual + ' (' + pct(fateLit.residual, hotEndNoRevenge) + ')')
console.log('  clock victims (open holder — the rung-14 artifact):    ' + fateOpen.residual + ' (' + pct(fateOpen.residual, hotEndNoRevenge) + ')')