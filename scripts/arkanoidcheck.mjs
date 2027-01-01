// arkanoidcheck — ARKANOID in plain Node, no browser.
//   geometry : row widths, capsule uniqueness, flood-fill (no sealed pockets,
//              ceiling drains reachable from the floor in every round)
//   rules    : paddle offset -> exit angle, silver takes exactly 3 hits,
//              gold never breaks and never counts toward a clear
//   ledger   : final score recomputed independently from the event stream
//   boss     : 15 eye-kills across 3 phases (3+5+7), then win
//   pilot    : planner clears every seed to `win` with zero deaths, and wins
//              again with one forced death injected (lives-1 slack)
//   determinism : same seed twice -> identical final state hash
// `-- --mutate` re-plants the fixed bugs below; each MUST be caught.

import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const SIM = 'src/games/Arkanoid/sim.js'
let fails = 0, passes = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

const { ROUNDS, COLS } = await import('../src/games/Arkanoid/rounds.js')
const simPath = new URL('../src/games/Arkanoid/sim.js', import.meta.url).pathname

async function freshSim() {
    const m = await import(`../src/games/Arkanoid/sim.js?c=${Date.now()}`)
    const p = await import(`../src/games/Arkanoid/planner.js?c=${Date.now()}`)
    return { ...m, plan: p.plan, decide: p.decide }
}

// ---------------------------------------------------------------- geometry ----
console.log('geometry')
for (const [ri, R] of ROUNDS.entries()) {
    ok(R.rows.every((r) => r.length === COLS), `R${ri + 1} rows are ${COLS} wide`)
    if (R.boss) continue
    const nr = R.rows.length
    const blocked = (r, c) => c < 0 || c >= COLS || r < -1 || r > nr || (r >= 0 && r < nr && R.rows[r][c] === 'g')
    const seen = new Set()
    const q = [[nr, 0]]
    while (q.length) {
        const [r, c] = q.pop()
        const k = `${r},${c}`
        if (seen.has(k) || blocked(r, c)) continue
        seen.add(k)
        q.push([r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1])
    }
    let sealed = 0
    for (let r = 0; r < nr; r++) for (let c = 0; c < COLS; c++) {
        const ch = R.rows[r][c]
        if (ch !== '.' && ch !== 'g' && !seen.has(`${r},${c}`)) sealed++
    }
    ok(sealed === 0, `R${ri + 1} has no sealed pockets`, `${sealed} unreachable destroyables`)
}
const caps = {}
for (const R of ROUNDS) for (const row of R.rows) for (const c of row) if ('LSDCB+E'.includes(c)) caps[c] = (caps[c] || 0) + 1
ok('LSDCB+E'.split('').every((c) => caps[c] === 1), 'each capsule ships exactly once', JSON.stringify(caps))

const destructibleLeft = (g) => g.bricks.filter((x) => x.alive && x.kind !== 'gold').length

// ------------------------------------------------------------------- rules ----
console.log('rules')
{
    const { CFG, makeGame, step } = await freshSim()
    const build = (g, n) => {
        g.round = n
        g.bricks = []
        const R = ROUNDS[n]
        let id = 0
        for (let r = 0; r < R.rows.length; r++) for (let c = 0; c < R.rows[r].length; c++) {
            const ch = R.rows[r][c]
            if (ch === '.') continue
            g.bricks.push({ id: id++, col: c, row: r, x: CFG.wallX + c * CFG.colW, y: CFG.ceilY + r * CFG.rowH, kind: ch === 'g' ? 'gold' : ch === 's' ? 'silver' : 'normal', hp: ch === 's' ? 3 : 1, alive: true, capsule: 'LSDCB+E'.includes(ch) ? ch : null })
        }
    }
    const gs = makeGame(0)
    const b = gs.balls[0]
    b.stuck = false
    b.x = 128; b.y = CFG.paddleY - CFG.ballR + 3; b.vx = 0; b.vy = 2
    gs.paddle.x = 128
    step(gs, {})
    ok(b.vy < 0 && Math.abs(b.vx) < 0.2 * CFG.baseSpeed, 'dead-centre paddle hit goes near-vertical', `vx=${b.vx}`)
    b.y = CFG.paddleY - CFG.ballR + 3
    b.vy = 2
    gs.paddle.x = 128
    b.x = 120
    step(gs, {})
    ok(Math.abs(b.vx) > 0.3 * CFG.baseSpeed, 'edge paddle hit throws a wide angle', `vx=${b.vx}`)

    const gs2 = makeGame(0)
    build(gs2, 1)
    const silver = gs2.bricks.find((x) => x.kind === 'silver')
    const silverScore0 = gs2.score
    let hits = 0
    for (let i = 0; i < 4000 && silver.alive && hits < 3; i++) {
        gs2.balls[0].stuck = false
        gs2.balls[0].x = silver.x + 8; gs2.balls[0].y = silver.y + CFG.rowH + 1; gs2.balls[0].vx = 0; gs2.balls[0].vy = -2
        step(gs2, {})
        if (gs2.events.some((e) => e.type === 'silverHit' && e.x === Math.round(silver.x))) hits++
        gs2.events.splice(0)
    }
    ok(hits === 2 && !silver.alive, 'silver takes exactly 3 contacts (2 clanks + kill)', `hits=${hits}`)
    // #12086 — the cabinet's silver law: the kill pays 50 × the stage number
    // (round 1 here), and only the kill pays — the two clanks stay silent.
    ok(gs2.score - silverScore0 === CFG.silverBase * 2, 'the silver kill pays 50 × the stage and nothing before it', `paid=${gs2.score - silverScore0}`)

    const gs3 = makeGame(0)
    build(gs3, 2)
    const gold = gs3.bricks.find((x) => x.kind === 'gold')
    let goldHits = 0
    for (let i = 0; i < 4000; i++) {
        gs3.balls[0].stuck = false
        gs3.balls[0].x = gold.x + 8; gs3.balls[0].y = gold.y + CFG.rowH + 1; gs3.balls[0].vx = 0; gs3.balls[0].vy = -2
        step(gs3, {})
        // #6992 — the gold wall answers every contact: goldHit rides the brick's
        // own coordinates (the silverHit convention one line below it in sim.js).
        goldHits += gs3.events.filter((e) => e.type === 'goldHit' && e.x === gold.x && e.y === gold.y).length
        gs3.events.splice(0)
    }
    ok(goldHits > 0, 'every gold contact emits goldHit at the brick', `hits=${goldHits}`)
    ok(gold.alive && gold.hp === 1, 'gold never breaks', `alive=${gold.alive}`)
    ok(destructibleLeft(gs3) > 0 && gs3.clearAt === 0, 'gold does not count toward a clear')
}

// ------------------------------------------- ledger + boss + pilot + determinism ----
console.log('pilot / ledger / boss')
const S = 8
let allWin = true, allZeroDeaths = true, allDeterministic = true
let ledgerOk = true
for (let seed = 0; seed < S; seed++) {
    const { makeGame, step, stateHash, plan, ROUNDS: RS } = await freshSim()
    const a = plan(seed)
    const b2 = plan(seed)
    if (!a.ok) allWin = false
    if (a.receipts.deaths !== 0) allZeroDeaths = false
    if (a.hash !== b2.hash || JSON.stringify(a.receipts) !== JSON.stringify(b2.receipts)) allDeterministic = false
    if (a.receipts.bossEyes !== 15 || a.receipts.phases !== 3) { ledgerOk = false; console.log(`  seed ${seed}: eyes=${a.receipts.bossEyes} phases=${a.receipts.phases}`) }
    if (a.receipts.capsules < 1) ledgerOk = false
    void makeGame; void step; void stateHash; void RS
}
ok(allWin, `pilot WINS on ${S}/${S} seeds`)
ok(allZeroDeaths, 'pilot wins with ZERO deaths on every seed')
ok(ledgerOk, 'boss ledger is exactly 15 eyes across 3 phases')
ok(allDeterministic, 'same seed twice -> identical hash + receipts')

// ------------------------------------------------- laser bites the wall ----
// #12042 scout round 2: the cabinet's L destroys every brick but gold. A
// hand-placed board of one normal, one silver, one gold and one carrier lets
// the whole law be read off four bolts: kill, chip, clank, drop.
console.log('laser vs bricks (#12042 scout round 2)')
{
    const { makeGame, step, CFG } = await freshSim()
    const gs = makeGame(0)
    gs.balls = []
    gs.bricks = [
        { id: 0, col: 0, row: 0, x: 40, y: 100, kind: 'normal', hp: 1, alive: true, capsule: null },
        { id: 1, col: 1, row: 0, x: 56, y: 100, kind: 'silver', hp: 3, alive: true, capsule: null },
        { id: 2, col: 2, row: 0, x: 72, y: 100, kind: 'gold', hp: 1, alive: true, capsule: null },
        { id: 3, col: 3, row: 0, x: 88, y: 100, kind: 'normal', hp: 1, alive: true, capsule: 'L' },
    ]
    gs.power.laser = 1
    gs.laserCd = 0
    gs.lasers = [48, 64, 80, 96].map((x) => ({ x, y: 150 }))
    const score0 = gs.score
    for (let i = 0; i < 14 && gs.lasers.length; i++) step(gs, { l: false, r: false, fire: false })
    ok(gs.bricks[0].alive === false, 'a bolt kills a normal brick in one contact', `alive=${gs.bricks[0].alive}`)
    ok(gs.score === score0 + 2 * CFG.brickScores[0], 'the two row-0 kills pay the colour ladder (red 100 each)', `score=${gs.score - score0}`)
    ok(gs.bricks[1].hp === 2 && gs.bricks[1].alive, 'a bolt chips silver on the ball ledger (3 -> 2)', `hp=${gs.bricks[1].hp}`)
    ok(gs.bricks[2].alive === true, 'gold stops the bolt unharmed', `alive=${gs.bricks[2].alive}`)
    ok(gs.bricks[3].alive === false && gs.capsules.some((c) => c.kind === 'L'), 'a laser-killed carrier still drops its capsule', JSON.stringify(gs.capsules.map((c) => c.kind)))
    ok(gs.lasers.length === 0, 'every bolt dies on its first contact', `left=${gs.lasers.length}`)
    ok(gs.events.some((e) => e.type === 'goldHit') && gs.events.some((e) => e.type === 'silverHit'), 'the clank and the chip both answer in events')
}

// --------------------------------------------- score economy (#12086) ----
// The cabinet's ledger, read off two contacts: a caught pill pays 1,000 and a
// hit on DOH's hull pays 1,000. (The colour law is pinned by the laser test
// above; the silver law by the rules block; the eye/phase/win rates by the
// boss ledger below.)
console.log('score economy (#12086)')
{
    const { CFG, makeGame, step } = await freshSim()
    const gsc = makeGame(0)
    gsc.capsules = [{ x: gsc.paddle.x, y: CFG.paddleY, kind: 'S' }]
    const c0 = gsc.score
    step(gsc, {})
    ok(gsc.score === c0 + CFG.capsuleScore && gsc.capsules.length === 0, 'a caught capsule pays 1,000', `paid=${gsc.score - c0}`)

    const gsb = makeGame(0)
    gsb.round = 6
    gsb.bricks = []
    gsb.balls = [{ x: 164, y: 24, vx: 0, vy: -2, stuck: false, held: 0, caught: 0 }]
    gsb.boss = { swayT: 0, x: 128, y: CFG.bossY, phase: 0, eyes: CFG.bossPhases[0].map((dx) => ({ dx, alive: true })), shootT: 1e9, spawnT: 1e9 }
    const b0 = gsb.score
    step(gsb, {})
    ok(gsb.score === b0 + CFG.bossHitScore && gsb.events.some((e) => e.type === 'bossThud'), 'a hit on the DOH hull pays 1,000', `paid=${gsb.score - b0}`)
}

// --------------------------------------------- the grip tightens (#12161) ----
// The cabinet's ball ramps as the wall is chewed and the back wall is kissed,
// stages start at authored tempos, and the speed never runs away. Black-box:
// the velocity lock makes |v| answer speedOf() every tick, so the ball's own
// speed is the probe — chew bricks, watch tiers step; kiss the back wall,
// watch a bump; push the ledgers past the caps, watch them hold.
console.log('ball-speed ramp (#12161)')
{
    const { makeGame, step, CFG, H } = await freshSim()
    const RS = ROUNDS // static round data — the top-level import, not the sim's
    const mag = (b) => Math.sqrt(b.vx * b.vx + b.vy * b.vy)
    const board = (gs) => {
        gs.bricks = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ id: i, col: i, row: 0, x: 60 + i * 16, y: 100, kind: 'normal', hp: 1, alive: true, capsule: null }))
    }
    const chewOne = (gs, b) => {
        const br = gs.bricks.find((x) => x.alive)
        b.stuck = false
        b.x = br.x + 8; b.y = br.y + CFG.rowH + 1; b.vx = 0; b.vy = -2
        step(gs, {})
    }
    const freeTick = (gs, b) => { b.stuck = false; b.x = 128; b.y = 150; b.vx = 0; b.vy = -2; step(gs, {}) }

    // the opening stage is the baseline tempo
    const gs = makeGame(0)
    board(gs)
    const b = gs.balls[0]
    freeTick(gs, b)
    const sp0 = mag(b)
    ok(Math.abs(sp0 - CFG.baseSpeed) < 1e-6, 'round 1 runs at the base speed — the opening stage is the baseline', `sp=${sp0}`)

    // four bricks chewed -> one tier up, and the cue fires
    gs.events.length = 0
    for (let i = 0; i < 4; i++) chewOne(gs, b)
    ok(gs.bricks.slice(0, 4).every((x) => !x.alive), 'the chew probe really chewed four bricks')
    ok(gs.events.some((e) => e.type === 'ramp' && e.kind === 'chew'), 'the tier step answers with a chew ramp event', JSON.stringify(gs.events.filter((e) => e.type === 'ramp')))
    freeTick(gs, b)
    ok(Math.abs(mag(b) - (sp0 + CFG.chewStep)) < 1e-6, 'four bricks chewed step the speed exactly one tier', `sp=${mag(b)} want ${sp0 + CFG.chewStep}`)

    // four more -> a second tier: the ramp is monotonic
    for (let i = 0; i < 4; i++) chewOne(gs, b)
    freeTick(gs, b)
    ok(Math.abs(mag(b) - (sp0 + 2 * CFG.chewStep)) < 1e-6, 'eight bricks chewed step two tiers — the ramp is monotonic', `sp=${mag(b)}`)

    // the back wall answers a kiss with a bump
    const gs2 = makeGame(0)
    const b2 = gs2.balls[0]
    b2.stuck = false; b2.x = 128; b2.y = CFG.ceilY + CFG.ballR + 1; b2.vx = 0; b2.vy = -2
    step(gs2, {})
    ok(gs2.events.some((e) => e.type === 'ramp' && e.kind === 'wall'), 'the back-wall kiss answers with a wall ramp event')
    freeTick(gs2, b2)
    ok(Math.abs(mag(b2) - (CFG.baseSpeed + CFG.bumpStep)) < 1e-6, 'one kiss steps the speed one bump', `sp=${mag(b2)}`)

    // a death inside the round keeps the ramp — the wall stays as carved
    const gs4 = makeGame(0)
    gs4.chewed = 8; gs4.bumps = 2
    gs4.lives = 2
    gs4.balls = [{ x: 20, y: H + 20, vx: 0, vy: 2, stuck: false, held: 0 }]
    step(gs4, { l: false, r: false, fire: false })
    ok(gs4.lives === 1 && gs4.chewed === 8 && gs4.bumps === 2 && gs4.balls.length === 1 && gs4.balls[0].stuck,
        'a death inside the round keeps the ramp — the wall stays as carved, the grip with it', `lives=${gs4.lives} chewed=${gs4.chewed} bumps=${gs4.bumps}`)

    // the caps hold — the grip never runs away, and a capped step is silent
    const gs3 = makeGame(0)
    gs3.chewed = 400; gs3.bumps = 99
    const b3 = gs3.balls[0]
    freeTick(gs3, b3)
    const want = Math.min(CFG.baseSpeed + CFG.maxRamp, CFG.maxSpeed)
    ok(Math.abs(mag(b3) - want) < 1e-6, 'past both caps the speed holds exactly at the ramp ceiling', `sp=${mag(b3)} want ${want}`)
    gs3.events.length = 0
    board(gs3)
    chewOne(gs3, b3)
    ok(!gs3.events.some((e) => e.type === 'ramp'), 'a chew past the cap is silent — the cue never lies', JSON.stringify(gs3.events.filter((e) => e.type === 'ramp')))

    // stages do not all start at the same tempo — the authored bias rides the round
    const biases = RS.map((R) => R.speedBias || 0)
    ok(new Set(biases).size > 1 && biases.some((x) => x > 0) && biases.some((x) => x < 0), 'the stage table authors faster AND slower starts', JSON.stringify(biases))
    const launchSp = (round) => {
        const g = makeGame(0)
        g.round = round
        g.paddle.x = 128
        step(g, { fire: true })
        return mag(g.balls[0])
    }
    const hot = RS.findIndex((R) => (R.speedBias || 0) > 0)
    ok(Math.abs(launchSp(0) - CFG.baseSpeed) < 1e-6 && Math.abs(launchSp(hot) - (CFG.baseSpeed + CFG.speedStep * hot + RS[hot].speedBias)) < 1e-6,
        'a hot stage launches at its authored tempo — the bias rides speedOf', `r0=${launchSp(0)} r${hot}=${launchSp(hot)}`)
}

// --------------------------------------------------------------- 1UP promise ----
console.log('1UP promise (#7741)')
{
    const { makeGame, addScore, stateHash, step, CFG, H } = await freshSim()
    const gs = makeGame(0)
    ok(gs.oneUpAt === CFG.oneUpStep && gs.lives === 3,
        'the run opens at 3 lives with the 10,000 ledger armed', `oneUpAt=${gs.oneUpAt}`)
    addScore(gs, { type: 'test', value: CFG.oneUpStep - 1 })
    ok(gs.lives === 3 && gs.oneUpAt === CFG.oneUpStep,
        'one point under the threshold pays nothing', `lives=${gs.lives}`)
    addScore(gs, { type: 'test', value: 1 })
    ok(gs.lives === 4 && gs.oneUpAt === 2 * CFG.oneUpStep,
        'crossing 10,000 pays exactly one life and re-arms at 20,000', `lives=${gs.lives} oneUpAt=${gs.oneUpAt}`)
    ok(gs.events.filter((e) => e.type === 'oneUp').length === 1 && gs.events.some((e) => e.type === 'oneUp' && e.lives === 4),
        'the crossing emits one oneUp event carrying the new life count')
    addScore(gs, { type: 'test', value: 2 * CFG.oneUpStep })
    ok(gs.lives === 5 && gs.oneUpAt === 4 * CFG.oneUpStep,
        'a fat jump crosses two ledgers: one pays, the cap holds at 5', `lives=${gs.lives} oneUpAt=${gs.oneUpAt}`)
    addScore(gs, { type: 'test', value: CFG.oneUpStep })
    ok(gs.lives === 5 && gs.oneUpAt === 5 * CFG.oneUpStep,
        'past the cap the ledger advances but no life is minted (a capped crossing is spent)', `lives=${gs.lives} oneUpAt=${gs.oneUpAt}`)
    void stateHash
    // a death strips powers but never the ledger
    const g2 = makeGame(0)
    g2.lives = 4
    g2.oneUpAt = 2 * CFG.oneUpStep
    g2.score = CFG.oneUpStep + 5000
    g2.power.laser = 1
    g2.balls = [{ x: 20, y: H + 20, vx: 0, vy: 2, stuck: false, held: 0 }]
    step(g2, { l: false, r: false, fire: false })
    ok(g2.lives === 3 && g2.oneUpAt === 2 * CFG.oneUpStep && g2.power.laser === 0,
        'a death strips powers but never the 1UP ledger', `lives=${g2.lives} oneUpAt=${g2.oneUpAt} laser=${g2.power.laser}`)
    // run-level: the promise is reachable in a real winning run
    const { plan: pl, decide: dc } = await freshSim()
    void pl
    let minted = 0
    const rs = makeGame(0)
    for (let i = 0; i < 120000 && !rs.end; i++) {
        step(rs, dc(rs))
        minted += rs.events.filter((e) => e.type === 'oneUp').length
        rs.events.length = 0
    }
    ok(rs.end === 'win' && minted >= 1 && rs.lives <= CFG.maxLives,
        'a real winning run mints the promised lives, cap holds', `end=${rs.end} oneUps=${minted} lives=${rs.lives} score=${rs.score}`)
}

// ---------------------------------------- two-player alternating (#7877) ----
// The cabinet seated two pilots: per-player lives and score, the handoff on
// the first pilot's last life (P2 inherits the board as P1 left it), and the
// reckoning after. The 1P path must stay byte-identical — mode 1 never reads
// the new fields, and the mode-1 hash never grows them.
console.log('two-player alternating (#7877)')
{
    const { makeGame, step, addScore, stateHash, CFG, H } = await freshSim()
    const solo = makeGame(0)
    ok(solo.mode === 1 && solo.seat === 0 && solo.bench === null,
        'mode 1 opens seated with the pre-#7877 shape', JSON.stringify({ mode: solo.mode, seat: solo.seat, bench: solo.bench }))
    ok(solo.lives === 3 && CFG.startLives === 3, 'the opening life count is unchanged')
    const gs = makeGame(0, 2)
    ok(gs.mode === 2 && gs.seat === 0 && gs.lives === 3 && gs.score === 0 && gs.bench === null,
        'mode 2 opens with P1 seated, three lives, an empty bench')
    // the handoff never fires in mode 1 — the last life still ends the game
    const g1 = makeGame(0)
    g1.lives = 1
    g1.balls = [{ x: 20, y: H + 20, vx: 0, vy: 2, stuck: false, held: 0 }]
    step(g1, { l: false, r: false, fire: false })
    ok(g1.end === 'over' && g1.seat === 0 && g1.bench === null,
        'mode 1: the last life still ends the game (no handoff)', `end=${g1.end} seat=${g1.seat}`)
    // the handoff: P1's last life passes the Vaus, the board survives
    const bricksBefore = gs.bricks.filter((b) => b.alive).length
    gs.score = 4321
    gs.lives = 1
    gs.balls = [{ x: 20, y: H + 20, vx: 0, vy: 2, stuck: false, held: 0 }]
    step(gs, { l: false, r: false, fire: false })
    const hand = gs.events.filter((e) => e.type === 'handoff')
    ok(hand.length === 1 && hand[0].to === 1, "P1's last life emits exactly one handoff to seat 1", JSON.stringify(hand))
    ok(gs.seat === 1 && gs.end === null, 'the seat passes and the game goes on')
    ok(gs.lives === CFG.startLives && gs.score === 0 && gs.oneUpAt === CFG.oneUpStep,
        'P2 takes fresh lives, a fresh 1UP ledger and score from zero', `lives=${gs.lives} score=${gs.score} oneUpAt=${gs.oneUpAt}`)
    ok(gs.bench && gs.bench.score === 4321 && gs.bench.lives === 0,
        "P1's final ledger is banked whole", JSON.stringify(gs.bench))
    ok(gs.bricks.filter((b) => b.alive).length === bricksBefore && gs.round === 0,
        'P2 inherits the board as P1 left it — same round, wall as carved')
    ok(gs.balls.length === 1 && gs.balls[0].stuck, 'P2 opens with a stuck ball on the Vaus')
    ok(gs.events.some((e) => e.type === 'death' && e.lives === 0), 'the handoff still reads as a death first')
    // the ledgers never mix: the seated score moves, the bench does not
    addScore(gs, { type: 'test', value: 500 })
    ok(gs.score === 500 && gs.bench.score === 4321, 'the seated ledger and the bench never mix')
    // P2's last life IS game over
    gs.lives = 1
    gs.balls = [{ x: 20, y: H + 20, vx: 0, vy: 2, stuck: false, held: 0 }]
    step(gs, { l: false, r: false, fire: false })
    ok(gs.end === 'over' && gs.seat === 1, 'P2 losing the last life ends the game', `end=${gs.end}`)
    // the hash carries the 2P ledgers — and only in mode 2
    const hA = stateHash(makeGame(0, 2))
    const gB = makeGame(0, 2)
    gB.bench = { score: 777, lives: 0 }
    ok(stateHash(gB) !== hA, 'the mode-2 hash covers the bench ledger')
    const h1 = stateHash(makeGame(0))
    const g2 = makeGame(0)
    g2.seat = 1; g2.bench = { score: 777, lives: 0 } // pretend — mode 1 must not read it
    ok(stateHash(g2) === h1, 'the mode-1 hash is byte-for-byte the pre-#7877 one')
}

{
    const { makeGame, step, plan, decide } = await freshSim()
    void plan
    const gs = makeGame(0)
    let injected = false, dead = false
    const run = plan0(gs, decide)
    ok(run === 'win', 'slack: pilot still wins with one death injected (lives-1)', `ended ${run}${injected ? '' : ' (no injection!)'}`)
    ok(injected && !dead, 'the injection really cost a life')
    function plan0(g, dec) {
        for (let i = 0; i < 120000 && !g.end; i++) {
            if (!injected && g.tick > 5000 && g.round >= 1) { g.lives = Math.max(g.lives - 1, 1); injected = true }
            step(g, dec(g))
            g.events.splice(0)
        }
        dead = g.end === 'over'
        return g.end || 'timeout'
    }
}

// ------------------------------------------------------------- attract rule 6 ----
// ART.md rule 6 (#365): the attract screen shows one message at a time, cycling,
// and never a line down in the paddle keep-out band. attract.js is the layout the
// shell actually draws, so this audit cannot rot away from the pixels.
console.log('attract (rule 6)')
{
    const { attractFrame, INFO_MSGS, HOLD, PADDLE_TOP } = await import('../src/games/Arkanoid/attract.js')
    const span = HOLD * INFO_MSGS.length + 5
    const TITLE_Y = 76
    const PRESS_Y = 132
    const infoBand = (t) => attractFrame(t, 0).filter((l) => l.y > TITLE_Y && l.y < PRESS_Y).map((l) => l.text)
    let stacked = 0
    for (let t = 0; t < span; t++) if (infoBand(t).length > 1) stacked++
    ok(stacked === 0, 'attract shows one informational message at a time', `${stacked} stacked frames`)
    let overPaddle = 0
    for (let t = 0; t < span; t++) for (const l of attractFrame(t, 123456)) if (l.y >= PADDLE_TOP - 4) overPaddle++
    ok(overPaddle === 0, 'no attract line sits over the paddle keep-out', `${overPaddle} lines in band`)
    const seen = new Set()
    for (let t = 0; t < HOLD * INFO_MSGS.length; t++) infoBand(t).forEach((m) => seen.add(m))
    ok(seen.size === INFO_MSGS.length, 'attract cycles through every message', `${seen.size}/${INFO_MSGS.length}`)
}

// ------------------------------------------------------------- paddle art ----
// ART.md bars 1-3: the Vaus is a ship, not a bar — plated hull, an animated
// cockpit pulse and a thruster flicker that answers motion. Render-only audit of
// drawPaddle in index.jsx, so the law cannot rot away from the pixels.
console.log('paddle art')
{
    const src = readFileSync(new URL('../src/games/Arkanoid/index.jsx', import.meta.url).pathname, 'utf8')
    const start = src.indexOf('const drawPaddle =')
    const end = src.indexOf('const drawCapsule')
    ok(start !== -1 && end > start, 'drawPaddle is present in the renderer')
    const body = src.slice(start, end)
    const tones = new Set([...body.matchAll(/fillStyle = ([^\n]+)/g)].map((m) => m[1].trim()))
    ok(tones.size >= 6, 'paddle hull carries at least 6 distinct tones', `${tones.size}: ${[...tones].join(' ')}`)
    ok(/Math\.floor\(gs\.tick \/ 20\) % 2 === 0 \? '#e9f7ff' : '#ffffff'/.test(body), 'cockpit canopy pulses on a two-frame tick cycle')
    ok(/lastPaddleX/.test(body) && body.includes('rgba(93,200,255,0.5)') && body.includes('rgba(93,200,255,0.25)'), 'thruster flicker answers paddle motion')
    ok(/gs\.tick/.test(body), 'paddle animation is keyed to the sim tick (freezes with pause)')
}

// ------------------------------------------------------- gold wall feedback ----
// #6992: gold is the most common collision surface in the mid game and was the
// only one with zero feedback — silent bounce, plus a silent dry>=60 re-aim.
// Render-only audit of the goldHit arm in handleEvents: the clank must exist,
// and the sparks must carry the brick's own gold (#f8dd8c, the #12905 specular
// tone of the #f0b400 drawBrick plate)
// so the cue reads as gold, not as silver's hiss or the paddle's blip.
console.log('gold wall feedback')
{
    const src = readFileSync(new URL('../src/games/Arkanoid/index.jsx', import.meta.url).pathname, 'utf8')
    const arm = src.match(/e\.type === 'goldHit'[^\n]*/)?.[0] ?? ''
    ok(arm !== '', 'the renderer answers gold contacts — handleEvents has a goldHit arm')
    ok(/playTone/.test(arm), 'the goldHit arm clanks (a tone, distinct from silver\'s noise)', arm.slice(0, 90))
    ok(/burst\(/.test(arm) && /#f8dd8c/.test(arm), 'the goldHit arm sparks in the brick\'s own gold', arm.slice(0, 90))
}

// ------------------------------------------- silent player-facing moment ----
// #7009: nine sim events reach handleEvents with no arm — the launch, the catch,
// the capsule drop, the ball loss, the enemy spawn, the touch-the-paddle enemy,
// the round salvage, the round-clear bonus and the win banner — so the sim pushes
// moments the player never hears. Renderer-only audit: each event must carry a
// sound arm in handleEvents.
console.log('silent player-facing moments')
{
    const src = readFileSync(new URL('../src/games/Arkanoid/index.jsx', import.meta.url).pathname, 'utf8')
    const arms = {
        launch: /e\.type === 'launch'[^\n]*audioController\.playSweep/,
        caught: /e\.type === 'caught'[^\n]*audioController\.playTone/,
        capsuleDrop: /e\.type === 'capsuleDrop'[^\n]*audioController\.playTone/,
        ballLost: /e\.type === 'ballLost'[^\n]*audioController\.playSweep/,
        enemySpawn: /e\.type === 'enemySpawn'[^\n]*audioController\.playSweep/,
        enemyTouch: /e\.type === 'enemyTouch'[^\n]*audioController\.playNoise/,
        salvage: /e\.type === 'salvage'[^\n]*audioController\.playTone/,
        clear: /e\.type === 'clear'[^\n]*audioController\.playSweep/,
        win: /e\.type === 'win'[^\n]*audioController\.playFanfare/,
        ramp: /e\.type === 'ramp'[^\n]*audioController\.playSweep/, // #12161 — the grip tightening is heard
    }
    for (const [type, re] of Object.entries(arms)) {
        ok(re.test(src), `the renderer answers ${type} — handleEvents has an arm`)
    }
}

// --------------------------------------------- capsule supply rains (#12175) ----
// Arkanoid#2 (never-dry rung, #12175): the cabinet rained repeatable capsules
// — one at a time — through the stages; here every type shipped exactly once
// as a carved carrier and the powers never returned after round 3. The fix is
// a schedule: every CFG.capsEvery sim ticks, with the lane clear, the round
// alive (not DOH, not the clear grace) and multiball down, a capsule drops —
// kind cycling the table, column walking it with a coprime stride. Pure sim
// clock: zero new state, so the replay hash is byte-for-byte what it was
// (#7877's law) and the schedule is provable from tick arithmetic alone.
console.log('capsule supply schedule (#12175)')
{
    const { makeGame, step, stateHash, CFG: CF } = await freshSim()
    const none = { l: false, r: false, fire: false }
    // 1. the rain is real and rides the sim clock: no input at all, the lane
    //    stays clear, one scheduled capsule drops per capsEvery boundary
    const g = makeGame(0, 1)
    const drops = []
    for (let i = 0; i < CF.capsEvery * 3 + 10; i++) {
        step(g, none)
        for (const e of g.events.splice(0)) if (e.type === 'capsuleDrop' && e.scheduled) drops.push({ tick: g.tick, kind: e.kind })
    }
    ok(drops.length === 3 && drops.every((d, i) => d.tick === (i + 1) * CF.capsEvery),
        'the schedule rains on the sim clock — three drops in three periods, each on its capsEvery boundary, zero new state',
        JSON.stringify(drops))
    const table = 'LSDCB+E'.split('')
    ok(drops.length === 3 && drops.every((d) => d.kind === table[Math.floor(d.tick / CF.capsEvery) % table.length]),
        'the kind cycles the capsule table by boundary — the supply never runs dry',
        JSON.stringify(drops.map((d) => d.kind)))
    // 2. one at a time: a capsule in flight holds the lane — the boundary
    //    passes silent, the next one rains once the lane clears
    const g2 = makeGame(0, 1)
    for (let i = 0; i < CF.capsEvery - 1; i++) step(g2, none) // tick 239 — one tick before the boundary
    g2.capsules.push({ x: 128, y: 100, kind: 'L' }) // a capsule in flight holds the lane
    let laneDrop = false
    for (let i = 0; i < 3; i++) { step(g2, none); laneDrop ||= g2.events.some((e) => e.type === 'capsuleDrop' && e.scheduled); g2.events.length = 0 }
    ok(!laneDrop, 'a capsule in flight holds the lane — the boundary passes silent (one at a time)')
    g2.capsules.length = 0 // the lane clears
    let nextDrop = false
    for (let i = 0; i < CF.capsEvery + 2; i++) { step(g2, none); nextDrop ||= g2.events.some((e) => e.type === 'capsuleDrop' && e.scheduled); g2.events.length = 0 }
    ok(nextDrop, 'once the lane clears the next boundary rains again')
    // 3. the original's D law: while multiball is up the rain is suppressed
    const g3 = makeGame(0, 1)
    g3.balls.push({ x: 60, y: 120, vx: 0, vy: 0, stuck: false, held: 0 }) // multiball up (D's effect)
    for (let i = 0; i < CF.capsEvery + 2; i++) step(g3, none) // through tick 242 — past one boundary
    ok(!g3.events.some((e) => e.type === 'capsuleDrop' && e.scheduled),
        'multiball suppresses the rain — the original\'s D law')
    g3.balls.splice(1, 1) // multiball down
    g3.events.length = 0
    let resumed = false
    for (let i = 0; i < CF.capsEvery + 2; i++) { step(g3, none); resumed ||= g3.events.some((e) => e.type === 'capsuleDrop' && e.scheduled); g3.events.length = 0 }
    ok(resumed, 'the rain resumes once multiball is down')
    // 4. DOH's fight carries no rain — the cabinet's boss stage has no capsules
    const g4 = makeGame(0, 1)
    g4.round = 6 // the boss gate reads the round table; no built board needed to prove the silence
    for (let i = 0; i < CF.capsEvery * 2 + 2; i++) step(g4, none)
    ok(!g4.events.some((e) => e.type === 'capsuleDrop' && e.scheduled),
        'DOH carries no rain — the boss stage stays the boss stage')
    // 5. the gap's core: round 4 authors ZERO carriers — yet the rain continues
    ok(ROUNDS[3].rows.join('').split('').every((ch) => !'LSDCB+E'.includes(ch)),
        'round 4 authors zero carriers — the premise of the dry spell')
    const g6 = makeGame(0, 1)
    g6.round = 3 // past the dry point; the schedule reads no round term but DOH's
    let r4Drop = null
    for (let i = 0; i < CF.capsEvery + 2; i++) {
        step(g6, none)
        const e = g6.events.find((ev) => ev.type === 'capsuleDrop' && ev.scheduled)
        if (e) { r4Drop = { tick: g6.tick, kind: e.kind }; break }
        g6.events.length = 0
    }
    ok(!!r4Drop && r4Drop.tick === CF.capsEvery,
        'the supply does not run dry — round 4 rains at its first boundary with no carrier in the wall',
        JSON.stringify(r4Drop))
    // 6. determinism: the schedule rides the sim clock and no hidden counter —
    //    two identical runs hash equal every step, capsules in flight included
    const dA = makeGame(3, 1)
    const dB = makeGame(3, 1)
    let same = true
    for (let i = 0; i < CF.capsEvery * 2 + 2; i++) {
        step(dA, none)
        step(dB, none)
        if (stateHash(dA) !== stateHash(dB)) same = false
    }
    ok(same, 'same inputs twice -> identical hash — the schedule rides no hidden counter')
}

// ------------------------------------------- the diver is interference (#12190) ----
// Arkanoid#2 (never-dry rung, #12190): the 1986 cabinet's wall-stage enemies
// are harmless interference the Vaus crashes through. The build's diver arm
// carried a death that never fired (killBall is a no-op while a ball is in
// play) but vanished the enemy on contact and skipped the tick. The fix:
// crash-through — the enemy persists and cycles, contact is a one-shot clip
// tell per dive, and nothing about the ball or the lives ever moves.
console.log('the diver is interference (#12190)')
{
    const { makeGame, step, CFG: CF, H } = await freshSim()
    const none = { l: false, r: false, fire: false }
    // a ball in play, well clear of the wall and the bricks
    const inPlay = (g) => { g.balls[0] = { x: 128, y: 160, vx: 0, vy: -1.5, stuck: false, held: 0 } }
    // a diver sitting exactly on the Vaus, mid-dive
    const diver = (g) => g.enemies.push({
        x: g.paddle.x, y: CF.paddleY + 3, vx: 0, vy: 1.7, state: 'dive',
        kind: 'sphere', patrolY: 100, diveAt: 0, dir: 1, clipped: false,
    })

    // 1. the touch ends nothing — the cabinet's interference is harmless
    const g = makeGame(0, 1)
    inPlay(g)
    diver(g)
    step(g, none)
    ok(g.lives === 3 && g.balls.length === 1
        && !g.events.some((e) => e.type === 'death' || e.type === 'ballLost'),
        'a diver that touches the Vaus ends nothing — lives and ball intact, no death',
        JSON.stringify({ lives: g.lives, balls: g.balls.length, events: g.events.map((e) => e.type) }))

    // 2. the Vaus crashes through — the enemy persists and keeps diving
    ok(g.enemies.length === 1 && g.enemies[0].state === 'dive',
        'the enemy crashes through instead of vanishing on contact — it keeps diving',
        JSON.stringify(g.enemies.map((e) => e.state)))

    // 3. one clip tell per dive — the edge trigger holds while the enemy is
    //    still inside the clip band (a pass-through is ~14 ticks wide)
    ok(g.events.filter((e) => e.type === 'enemyTouch').length === 1,
        'the clip tell fires exactly once on first contact')
    g.events.length = 0
    step(g, none)
    ok(g.events.filter((e) => e.type === 'enemyTouch').length === 0,
        'the clip tell is edge-triggered — a second overlapping tick is silent')

    // 4. the exit re-arms the tell: the diver leaves the floor, re-enters,
    //    and the next dive of the cycle clips once more
    const g2 = makeGame(0, 1)
    inPlay(g2)
    diver(g2)
    step(g2, none) // first clip
    g2.enemies[0].y = H + 5 // past the floor
    step(g2, none) // the exit path: state 'enter', the tell re-armed
    ok(g2.enemies[0].state === 'enter' && g2.enemies[0].clipped === false,
        'the exit re-arms the clip tell — the interference keeps cycling')
    g2.events.length = 0
    g2.enemies[0].state = 'dive' // the next dive, on the Vaus again
    g2.enemies[0].x = g2.paddle.x
    g2.enemies[0].y = CF.paddleY + 3
    step(g2, none)
    ok(g2.events.filter((e) => e.type === 'enemyTouch').length === 1,
        'the next dive clips again — one tell per dive, for the whole cycle')
}

// ---------------------------------------- the capsule table answers (#12231) ----
// Scout round 2's three small capsule rules, read black-box off the sim's own
// clocks: a caught ball lets go at exactly catchHold (a round-start stick
// never does, and fire still launches early); S accumulates from the window's
// end — never shortening it — capped at slowMaxTicks, fresh after expiry; and
// L cancels the other powers it displaces: slow and expand go out, the paddle
// shrinks, and the velocity lock snaps a slow ball back to full speed
// mid-flight. Hermetic: the rain (capsEvery) and the sky are noise for these
// clocks — both silenced, the schedule restored for the sections that pin it.
console.log('the capsule table answers (#12231)')
{
    const { makeGame, step, CFG, speedOf } = await freshSim()
    const none = { l: false, r: false, fire: false }
    const capsEvery0 = CFG.capsEvery
    CFG.capsEvery = 1e9
    const run = (gs, n) => { for (let i = 0; i < n; i++) { step(gs, none); gs.enemies.length = 0; gs.bullets.length = 0 } }
    const catchCapsule = (gs, kind) => {
        gs.capsules.push({ x: gs.paddle.x, y: CFG.paddleY - 3, kind })
        step(gs, none)
    }

    // Law 1 — C lets go after the cabinet's moment.
    const g1 = makeGame(0)
    g1.power.catch = 1
    g1.balls = [{ x: g1.paddle.x, y: CFG.paddleY - CFG.ballR - 1, vx: 0, vy: 1, stuck: false, held: 0, caught: 0 }]
    for (let i = 0; i < 10 && !g1.events.some((e) => e.type === 'caught'); i++) run(g1, 1)
    ok(g1.events.some((e) => e.type === 'caught'), 'the C capsule catches the falling ball', JSON.stringify(g1.events.map((e) => e.type)))
    g1.events.length = 0
    run(g1, CFG.catchHold - 1)
    ok(g1.balls[0].stuck === true && g1.balls[0].held === CFG.catchHold - 1,
        'the caught ball holds for catchHold - 1 ticks without letting go', `held=${g1.balls[0].held} stuck=${g1.balls[0].stuck}`)
    run(g1, 1)
    ok(g1.balls[0].stuck === false && g1.balls[0].vy < 0 && g1.balls[0].caught === 0,
        'at exactly catchHold the cabinet lets go — the ball leaves upward', `stuck=${g1.balls[0].stuck} vy=${g1.balls[0].vy.toFixed(2)}`)
    ok(g1.events.some((e) => e.type === 'catchRelease') && g1.events.some((e) => e.type === 'launch'),
        'the release answers in its own event and rides the launch mechanism')
    // A round-start stick is the player's to launch — it never lets go.
    const g1b = makeGame(0)
    ok(g1b.balls[0].stuck === true && g1b.balls[0].caught === 0, 'the round opens with the ball stuck on the Vaus')
    run(g1b, CFG.catchHold * 2)
    ok(g1b.balls[0].stuck === true, 'a round-start stick waits for the player — it never lets go', `stuck=${g1b.balls[0].stuck}`)
    // Fire still launches a caught ball early (the existing edge).
    const g1c = makeGame(0)
    g1c.power.catch = 1
    g1c.balls = [{ x: g1c.paddle.x, y: CFG.paddleY - CFG.ballR - 1, vx: 0, vy: 1, stuck: false, held: 0, caught: 0 }]
    for (let i = 0; i < 10 && !g1c.events.some((e) => e.type === 'caught'); i++) run(g1c, 1)
    step(g1c, { l: false, r: false, fire: true })
    ok(g1c.balls[0].stuck === false, 'fire still launches a caught ball early')

    // Law 2 — S accumulates: a re-catch extends from the window's end.
    const g2 = makeGame(0)
    catchCapsule(g2, 'S')
    ok(g2.power.slowAt === g2.tick + CFG.powerTicks, 'the first S pays the full window', `slowAt=${g2.power.slowAt} tick=${g2.tick}`)
    run(g2, 100) // 500 of the window remains
    const prevEnd = g2.power.slowAt
    catchCapsule(g2, 'S')
    ok(g2.power.slowAt === prevEnd + CFG.powerTicks,
        'the re-catch extends from the window end — it accumulates, the old reset would not', `slowAt=${g2.power.slowAt} prevEnd=${prevEnd}`)
    ok(g2.power.slowAt >= prevEnd, 'a re-catch never shortens the window')
    run(g2, 10) // remaining is past 600 — the cap is live
    catchCapsule(g2, 'S')
    ok(g2.power.slowAt === g2.tick + CFG.slowMaxTicks,
        'past the cap a re-catch is spent, not extended — slow never becomes permanent', `slowAt=${g2.power.slowAt} cap=${g2.tick + CFG.slowMaxTicks}`)
    run(g2, 1300) // the window expires
    catchCapsule(g2, 'S')
    ok(g2.power.slowAt === g2.tick + CFG.powerTicks,
        'after expiry a fresh window pays — the dead end is not accumulated from', `slowAt=${g2.power.slowAt} tick=${g2.tick}`)

    // Law 3 — L cancels the other powers it displaces.
    const g3 = makeGame(0)
    const spFull = speedOf(g3) // no powers yet — the base tempo
    g3.balls = [{ x: 128, y: 150, vx: 0, vy: -1, stuck: false, held: 0, caught: 0 }]
    g3.power.slowAt = g3.tick + CFG.powerTicks
    g3.power.expandAt = g3.tick + CFG.powerTicks
    g3.power.catch = 1
    g3.paddle.w = CFG.paddleWExp
    run(g3, 1)
    const slowSpeed = Math.hypot(g3.balls[0].vx, g3.balls[0].vy)
    ok(slowSpeed < spFull * 0.8, 'the ball flies at the slow tempo while S is up', `${slowSpeed.toFixed(2)} vs ${spFull.toFixed(2)}`)
    catchCapsule(g3, 'L')
    ok(g3.power.laser === 1 && g3.power.catch === 0 && g3.power.slowAt === 0 && g3.power.expandAt === 0,
        'L cancels the other powers it displaces', JSON.stringify(g3.power))
    ok(g3.paddle.w === CFG.paddleW, 'the paddle shrinks with the cancel', `w=${g3.paddle.w}`)
    run(g3, 1) // the velocity lock answers the cancel on the next tick
    const fastSpeed = Math.hypot(g3.balls[0].vx, g3.balls[0].vy)
    ok(Math.abs(fastSpeed - spFull) < 0.01,
        'the lock snaps the ball to full speed — the cancel is real mid-flight', `${fastSpeed.toFixed(2)} vs ${spFull.toFixed(2)}`)

    CFG.capsEvery = capsEvery0
}

// --------------------------------------------- the Break door (#12317) ----
// Scout round 2's gap: B ended the round instead of opening a door. The
// cabinet's law, read black-box off the sim: the catch cuts an opening in
// the right wall at the round's own height, a ball steered through it ends
// the stage with the 10,000 bonus on top of the salvage, the wall is still
// the wall everywhere else, a death keeps the door, any ball ends the
// stage, and the band rides the hash. Hermetic: the rain is silenced so
// these tests read no scheduled capsule.
console.log('the Break door (#12317)')
{
    const { CFG, W, H, makeGame, step, stateHash } = await freshSim()
    const none = { l: false, r: false, fire: false }
    const capsEvery0 = CFG.capsEvery
    CFG.capsEvery = 1e9 // the rain is noise for these tests
    const catchB = (gs) => { gs.capsules.push({ x: gs.paddle.x, y: CFG.paddleY - 3, kind: 'B' }); step(gs, none) }
    const oneBrick = (gs) => { gs.bricks = [{ id: 0, col: 0, row: 0, x: 60, y: 100, kind: 'normal', hp: 1, alive: true, capsule: null }] }
    const atWall = (gs, y, vx = 2.5) => { gs.balls = [{ x: W - CFG.wallX - CFG.ballR - 1, y, vx, vy: 0, stuck: false, held: 0, caught: 0 }] }

    // 1. the catch opens the door — the round does NOT end on the catch
    const g1 = makeGame(0)
    g1.round = 1
    catchB(g1)
    ok(!!g1.door && g1.door.y1 - g1.door.y0 === CFG.doorH, 'catching B cuts the break door in the right wall', JSON.stringify(g1.door))
    ok(g1.door && g1.door.y0 >= 72 && g1.door.y1 <= 183, 'the band hangs clear of the ceiling, the floor lip and the Vaus', JSON.stringify(g1.door))
    ok(g1.round === 1 && !g1.events.some((e) => e.type === 'round'), 'the door opens — the round does not end on the catch', `round=${g1.round}`)
    ok(g1.events.some((e) => e.type === 'doorOpen'), 'the opening answers with a doorOpen event')

    // 2. a second B while the door is up: the 1,000 pays, the door stays put
    const y0a = g1.door.y0
    const s1 = g1.score
    catchB(g1)
    ok(g1.door.y0 === y0a && g1.score === s1 + CFG.capsuleScore, 'a re-catch pays its 1,000 and leaves the door where it is', `paid=${g1.score - s1}`)

    // 3. the ball steered through the door ends the stage with the bonus
    const g2 = makeGame(0)
    g2.round = 1
    catchB(g2)
    oneBrick(g2) // salvage has something to pay
    atWall(g2, (g2.door.y0 + g2.door.y1) / 2)
    const s2 = g2.score
    let exited = false
    for (let i = 0; i < 40 && !exited; i++) { step(g2, none); exited = g2.round === 2 }
    ok(exited, 'a ball steered through the door advances the stage', `round=${g2.round}`)
    ok(g2.events.some((e) => e.type === 'doorExit'), 'the exit answers with a doorExit event')
    ok(g2.score >= s2 + CFG.doorBonus, 'the stage ends with the cabinet\'s 10,000 bonus', `paid=${g2.score - s2}`)
    ok(g2.events.some((e) => e.type === 'salvage'), 'salvage pays what remains — the early end keeps #12086\'s law')
    ok(g2.door === null, 'the next wall seals behind it — the door is spent')
    ok(g2.balls.length === 1 && g2.balls[0].stuck, 'the new stage opens with the ball on the Vaus')

    // 4. outside the band the wall is still the wall
    const g3 = makeGame(0)
    g3.round = 1
    catchB(g3)
    atWall(g3, g3.door.y0 - 12)
    for (let i = 0; i < 6; i++) step(g3, none)
    ok(g3.balls[0] && g3.balls[0].vx < 0 && !g3.balls[0].thruDoor && g3.round === 1,
        'outside the band the ball bounces — the door is an opening, not a leak',
        JSON.stringify(g3.balls[0] && { vx: g3.balls[0].vx, thru: !!g3.balls[0].thruDoor }))

    // 5. a death inside the round keeps the door — the stage stays as carved
    const g4 = makeGame(0)
    catchB(g4)
    const y04 = g4.door.y0
    g4.balls = [{ x: 128, y: H + 10, vx: 0, vy: 2, stuck: false, held: 0, caught: 0 }]
    step(g4, none)
    ok(g4.lives === 2 && g4.door && g4.door.y0 === y04,
        'a death keeps the door open — the stage stays as the player left it',
        `lives=${g4.lives} door=${JSON.stringify(g4.door)}`)

    // 6. multiball: any ball through the exit ends the STAGE
    const g5 = makeGame(0)
    g5.round = 1
    catchB(g5)
    oneBrick(g5)
    g5.balls = [
        { x: W - CFG.wallX - CFG.ballR - 1, y: (g5.door.y0 + g5.door.y1) / 2, vx: 2.5, vy: 0, stuck: false, held: 0, caught: 0 },
        { x: 60, y: 160, vx: 0, vy: -1.5, stuck: false, held: 0, caught: 0 },
    ]
    for (let i = 0; i < 40 && g5.round === 1; i++) step(g5, none)
    ok(g5.round === 2 && g5.balls.length === 1 && g5.balls[0].stuck,
        'the second ball does not hold the stage — the exit ends the round for all',
        `round=${g5.round} balls=${g5.balls.length}`)

    // 7. #13001 — the channel is the law: a committed ball with a climb rides
    // the top jamb, a dive rides the bottom jamb, and vx carries it past the
    // edge either way. The old law answered the committed ball with the wall
    // once its climb left the band — the bounce flipped vx and the ball
    // climbed off-world past the ceiling it was committed to skip: a round
    // that could never end. Hermetic: no rain, one ball each, forced states.
    for (const [name, vy] of [['climbing', -1.2], ['diving', 1.2]]) {
        const g8 = makeGame(0)
        g8.round = 1
        catchB(g8)
        oneBrick(g8) // salvage has something to pay
        g8.balls = [
            { x: W - CFG.wallX - CFG.ballR, y: (g8.door.y0 + g8.door.y1) / 2, vx: 0.08, vy, stuck: false, held: 0, caught: 0 },
        ]
        let offBand = false, vxFlip = false
        for (let i = 0; i < 500 && g8.round === 1; i++) {
            step(g8, none)
            const b = g8.balls[0]
            if (b && b.thruDoor) {
                if (b.y < g8.door.y0 || b.y > g8.door.y1) offBand = true
                if (b.vx <= 0) vxFlip = true
            }
        }
        ok(g8.round === 2 && g8.events.some((e) => e.type === 'doorExit'),
            `the ${name} committed ball leaves the channel — the round ends`, `round=${g8.round}`)
        ok(!offBand && !vxFlip, `the commit stays committed (${name}): the ball never leaves the band and vx never flips`,
            `offBand=${offBand} vxFlip=${vxFlip}`)
    }

    // 8. the channel holds at speed too — the jambs answer a fast climb the
    // same way, and the exit still ends the stage
    const g9 = makeGame(0)
    g9.round = 1
    catchB(g9)
    oneBrick(g9)
    g9.balls = [
        { x: W - CFG.wallX - CFG.ballR, y: (g9.door.y0 + g9.door.y1) / 2, vx: 2.5, vy: -4, stuck: false, held: 0, caught: 0 },
    ]
    let off9 = false, flip9 = false
    for (let i = 0; i < 60 && g9.round === 1; i++) {
        step(g9, none)
        const b = g9.balls[0]
        if (b && b.thruDoor) {
            if (b.y < g9.door.y0 || b.y > g9.door.y1) off9 = true
            if (b.vx <= 0) flip9 = true
        }
    }
    ok(g9.round === 2 && !off9 && !flip9, 'a fast climb rides the jamb out — the channel holds at speed',
        `round=${g9.round} offBand=${off9} vxFlip=${flip9}`)

    // 9. the door rides the hash — a replay that ignores it can diverge
    const g6 = makeGame(0)
    const g7 = makeGame(0)
    catchB(g6)
    ok(stateHash(g6) !== stateHash(g7), 'the open door rides the state hash')
    const dA = makeGame(5), dB = makeGame(5)
    catchB(dA); catchB(dB)
    dA.balls = [{ x: 128, y: 150, vx: 1, vy: -2, stuck: false, held: 0, caught: 0 }]
    dB.balls = [{ x: 128, y: 150, vx: 1, vy: -2, stuck: false, held: 0, caught: 0 }]
    let same = true
    for (let i = 0; i < 30; i++) { step(dA, none); step(dB, none); if (stateHash(dA) !== stateHash(dB)) same = false }
    ok(same, 'same inputs twice with the door up -> identical hash')

    CFG.capsEvery = capsEvery0
}

// ------------------------------------------------------------------ mutants ----
if (process.argv.includes('--mutate')) {
    const attractPath = new URL('../src/games/Arkanoid/attract.js', import.meta.url).pathname
    const originalAttract = readFileSync(attractPath, 'utf8')
    const attractMutants = [
        ['attract stacks a second message', [{ from: "glow: 0 },", to: "glow: 0 }, { text: 'ARROWS MOVE', x: 128, y: 122, size: 8, col: '#ffffff', glow: 0 }," }]],
        ['an attract line sinks onto the paddle', [{ from: 'y: 110,', to: 'y: 205,' }]],
        ['attract message never cycles', [{ from: 'cycleAttract(tick, INFO_MSGS, HOLD)', to: 'INFO_MSGS[0]' }]],
    ]
    for (const [name, swaps] of attractMutants) {
        let src = originalAttract
        let missing = null
        for (const m of swaps) {
            if (!src.includes(m.from)) { missing = m.from; break }
            src = src.replace(m.from, m.to)
        }
        if (missing) { ok(false, `attract mutant anchor: ${name}`, `anchor missing: ${missing}`); continue }
        plant(attractPath, src)
        try {
            const r = spawnSync(process.execPath, [new URL(import.meta.url).pathname], { encoding: 'utf8' })
            ok(r.status !== 0, `attract mutant dies: ${name}`, r.status === 0 ? 'child passed despite the bug' : (r.stdout.match(/FAIL .*/) || [''])[0])
        } finally {
            pull(attractPath)
        }
    }
    pull(attractPath)
}

if (process.argv.includes('--mutate')) {
    console.log('mutants (each MUST die)')
    const original = readFileSync(simPath, 'utf8')
    const mutants = [
        ['gold breaks like normal', [{ from: "if (br.kind === 'gold') { gs.dry++", to: "if (false && br.kind === 'gold') { gs.dry++" }]],
        ['silver dies on the first hit', [{ from: 'br.hp--', to: 'br.hp -= 3' }]],
        ['paddle always bounces vertical', [{ from: 'const rel = clamp((b.x - gs.paddle.x) / (gs.paddle.w / 2), -1, 1)', to: 'const rel = 0 * clamp((b.x - gs.paddle.x) / (gs.paddle.w / 2), -1, 1)' }]],
        ['DOH never leaves phase 1', [{ from: 'bo.phase++', to: 'bo.phase += 0' }]],
        ['capsules never drop', [{ from: 'gs.capsules.push({', to: 'if (false) gs.capsules.push({' }, { from: 'gs.capsules.push({ x: CFG.gridX0 + ((drop * 7) % COLS) * CFG.colW + CFG.colW / 2, y: CFG.ceilY + 4, kind })', to: 'if (false) gs.capsules.push({ x: CFG.gridX0 + ((drop * 7) % COLS) * CFG.colW + CFG.colW / 2, y: CFG.ceilY + 4, kind })' }, { from: "gs.events.push({ type: 'capsuleDrop', kind, scheduled: true })", to: "if (false) gs.events.push({ type: 'capsuleDrop', kind, scheduled: true })" }]],
        ['oneUp never pays', [{ from: 'if (gs.lives < CFG.maxLives) gs.lives++', to: 'if (false && gs.lives < CFG.maxLives) gs.lives++' }]],
        ['the handoff ends the game instead of seating P2 (#7877)', [{ from: 'if (gs.mode === 2 && gs.seat === 0) {', to: 'if (false) {' }]],
        ['lasers ignore the wall (#12042)', [{ from: 'if (!hitRect(l.x, l.y, 1.5, br.x, br.y, CFG.colW, CFG.rowH)) continue', to: 'if (true) continue' }]],
        ['laser bolts pass through silver (#12042)', [{ from: "if (br.hp > 0) { gs.events.push({ type: 'silverHit', x: br.x, y: br.y }); l.y = -99; break }", to: "if (br.hp > 0) { gs.events.push({ type: 'silverHit', x: br.x, y: br.y }); break }" }]],
        ['the ball never ramps (#12161)', [{ from: 'const ramp = Math.min(tiers * CFG.chewStep + Math.min(gs.bumps || 0, CFG.maxBumps) * CFG.bumpStep, CFG.maxRamp)', to: 'const ramp = 0' }]],
        ['the back wall never bumps (#12161)', [{ from: 'function bumpSpeed(gs) {\n    const before = speedOf(gs)', to: 'function bumpSpeed(gs) {\n    return; const before = speedOf(gs)' }]],
        ['the supply never rains (#12175)', [{ from: 'gs.capsules.push({ x: CFG.gridX0 + ((drop * 7) % COLS) * CFG.colW + CFG.colW / 2, y: CFG.ceilY + 4, kind })', to: 'if (false) gs.capsules.push({ x: CFG.gridX0 + ((drop * 7) % COLS) * CFG.colW + CFG.colW / 2, y: CFG.ceilY + 4, kind })' }, { from: "gs.events.push({ type: 'capsuleDrop', kind, scheduled: true })", to: "if (false) gs.events.push({ type: 'capsuleDrop', kind, scheduled: true })" }]],
        ['the schedule ignores multiball (#12175)', [{ from: 'gs.balls.length <= 1\n        && gs.capsules.length === 0', to: 'gs.capsules.length === 0' }]],
        ['the schedule rains during DOH (#12175)', [{ from: '!ROUNDS[gs.round].boss && gs.clearAt === 0 && gs.balls.length <= 1', to: 'gs.clearAt === 0 && gs.balls.length <= 1' }]],
        ['the catch never lets go (#12231)', [{ from: 'if (b.caught && b.held >= CFG.catchHold) {', to: 'if (false && b.caught && b.held >= CFG.catchHold) {' }]],
        ['S never accumulates (#12231)', [{ from: 'const end = Math.max(gs.power.slowAt, gs.tick)\n        gs.power.slowAt = Math.min(end + CFG.powerTicks, gs.tick + CFG.slowMaxTicks)', to: 'gs.power.slowAt = gs.tick + CFG.powerTicks' }]],
        ['L never cancels the other powers (#12231)', [{ from: 'gs.power.laser = 1\n        gs.power.catch = 0\n        gs.power.slowAt = 0\n        gs.power.expandAt = 0\n        gs.paddle.w = CFG.paddleW', to: 'gs.power.laser = 1' }]],
        ['the Break door never opens (#12317)', [{ from: 'function openDoor(gs) {\n    if (gs.door) return', to: 'function openDoor(gs) {\n    return; if (gs.door) return' }]],
        ['the ball bounces off the open door (#12317)', [{ from: 'if (gs.door && b.vx > 0 && b.y >= gs.door.y0 && b.y <= gs.door.y1) {', to: 'if (false) {' }]],
        ['the door exit pays nothing (#12317)', [{ from: "addScore(gs, { type: 'door', value: CFG.doorBonus })", to: "addScore(gs, { type: 'door', value: 0 })" }]],
        ['the channel does not hold the climb (#13001)', [{ from: 'if (b.thruDoor && gs.door) {\n            b.y = clamp(b.y, gs.door.y0 + CFG.ballR, gs.door.y1 - CFG.ballR)', to: 'if (false) {\n            b.y = clamp(b.y, gs.door.y0 + CFG.ballR, gs.door.y1 - CFG.ballR)' }]],
    ]
    for (const [name, swaps] of mutants) {
        let src = original
        let missing = null
        for (const m of swaps) {
            if (!src.includes(m.from)) { missing = m.from; break }
            src = src.replace(m.from, m.to)
        }
        if (missing) { ok(false, `mutant anchor: ${name}`, `anchor missing: ${missing}`); continue }
        plant(simPath, src)
        try {
            const r = spawnSync(process.execPath, [new URL(import.meta.url).pathname], { encoding: 'utf8' })
            ok(r.status !== 0, `mutant dies: ${name}`, r.status === 0 ? 'child passed despite the bug' : (r.stdout.match(/FAIL .*/) || [''])[0])
        } finally {
            pull(simPath)
        }
    }
    pull(simPath)
}

console.log(`\n${fails === 0 ? 'PASS' : 'FAIL'} — ${passes} passed, ${fails} failed`)
process.exit(fails === 0 ? 0 : 1)
