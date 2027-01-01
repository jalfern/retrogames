// ARKANOID — pure simulation. (state, input) -> state, zero Math.random():
// every carrier capsule sits on a brick the round author placed, the supply
// rain (#12175) and every enemy dive pick their moments from tick arithmetic,
// so a run replays hash-for-hash and scripts/arkanoidcheck.mjs can audit the
// whole game in Node.
//
// The load-bearing rules (the ones the harness pins):
//   - paddle bounce is POSITIONAL: where the ball lands on the Vaus sets the
//     angle; edges ~52 deg, dead center straight up. |vx| <= 0.78*speed
//     everywhere so a reflection can never seal a horizontal forever-ball.
//   - '#' dies in 1 hit, 's' (silver) in 3, 'g' (gold) NEVER but reflects.
//   - every capsule type ships exactly once as a carved carrier (rounds.js),
//     and the schedule rains the whole table past the carriers (#12175).
//   - BREAK opens the door (#12317): the B capsule cuts a break-out exit in
//     the right wall; a ball steered through it ends the round with the
//     cabinet's 10,000 bonus and the salvage every early end pays.
//   - DOH answers only to its eyes: 3 + 5 + 7 hits, head reflects unharmed.
//   - lasers bite the wall (#12042): a bolt kills any brick but gold, chips
//     silver on the ball's own hp ledger and dies on gold — the fortresses
//     stay fortresses, the capsule finally has a reason to exist.

import { ROUNDS, COLS } from './rounds.js'

export const W = 256
export const H = 224

export const CFG = {
    wallX: 8,          // side walls: x < 8 or x > W-8
    ceilY: 8,
    paddleY: 200,      // paddle top
    paddleH: 8,
    paddleW: 32,
    paddleWExp: 50,
    paddleSpeed: 4,
    ballR: 3,
    baseSpeed: 2.15,
    speedStep: 0.12,
    // #12161 — the cabinet's grip tightens inside a round: every
    // chewTierEvery bricks destroyed and every back-wall kiss steps the ball
    // up, both capped (maxRamp over the round's base, maxSpeed absolute), and
    // each round's authored speedBias (rounds.js) sets where the stage starts.
    chewTierEvery: 4,
    chewStep: 0.055,
    bumpStep: 0.05,
    maxBumps: 6,
    maxRamp: 0.62,
    maxSpeed: 3.6,
    slowFactor: 0.62,
    maxVxFrac: 0.78,   // reflection angle cap (~52 deg from vertical)
    minVyFrac: 0.55,   // no horizontal forever-balls
    capsuleSpeed: 1.1,
    capsEvery: 240,   // #12175 — the supply rains: one capsule per 4 s, lane clear
    powerTicks: 600,   // EXPAND / SLOW duration
    slowMaxTicks: 1200, // #12231 — S accumulates to 2× powerTicks, no further
    catchHold: 120,    // #12231 — a caught ball lets go after 2 s (the cabinet's moment)
    laserCool: 9,
    gridX0: 8,
    gridY0: 48,
    colW: 16,
    rowH: 8,
    // #12086 — the cabinet's colour ladder: a brick pays by its row's hue, the
    // six values the original arcade pays, indexed to match ROWCOL in index.jsx
    // (red 100, orange 60, yellow 50, green 90, cyan 70, violet 120). Silver
    // pays 50 × the stage number, a DOH body hit 1,000, a caught capsule 1,000.
    brickScores: [100, 60, 50, 90, 70, 120],
    silverBase: 50,
    bossHitScore: 1000,
    capsuleScore: 1000,
    clearBonus: 300,
    // #12317 — the cabinet's Break law: B opens a break-out door in the right
    // wall; the ball steered through it ends the round with the 10,000 bonus
    // on top of the salvage. The opening is doorH tall and hangs at the
    // round's own height (doorBand below) — pure arithmetic, zero random.
    doorBonus: 10000,
    doorH: 24,
    bossEyeR: 6,
    bossHalfW: 40,
    bossH: 40,
    bossY: 14,
    bossSway: 44,
    bossSwaySpeed: 47,
    bossShoot: 200,
    bossSpawn: 460,
    bossPhases: [[-24, 0, 24], [-32, -16, 0, 16, 32], [-36, -24, -12, 0, 12, 24, 36]],
    clearGrace: 90,
    maxLives: 5,
    startLives: 3,    // #7877: lives at the opening — and at every seat handoff
    oneUpStep: 10000, // #7741: the shipped controls promise "1UP every 10,000"
}

const CAPS = 'LSDCB+E'
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

// #7877: mode 2 seats two pilots alternately, the way the cabinet did. The
// seated pilot's live ledger is ALWAYS gs.lives / gs.score / gs.oneUpAt (so
// every scoring rule below is seat-blind); gs.bench banks the benched pilot's
// final {score, lives} at the handoff. Mode 1 keeps the pre-#7877 shape and
// the pre-#7877 stateHash byte-for-byte — the new fields ride the hash only
// in mode 2.
export function makeGame(seed = 0, mode = 1) {
    const gs = {
        seed,
        mode,
        seat: 0,
        bench: null,
        tick: 0,
        round: 0,
        lives: CFG.startLives,
        score: 0,
        oneUpAt: CFG.oneUpStep, // #7741: the controls promise — 1UP every 10,000
        paddle: { x: W / 2, w: CFG.paddleW },
        pvel: 0,
        balls: [],
        bricks: [],
        capsules: [],
        door: null,  // #12317 — the Break exit: {y0, y1} in the right wall, or null
        lasers: [],
        bullets: [],
        enemies: [],
        boss: null,
        power: { laser: 0, catch: 0, expandAt: 0, slowAt: 0 },
        laserCd: 0,
        enemySeq: 0,
        spawnT: 0,
        dry: 0,
        chewed: 0,   // #12161 — bricks destroyed this round: the chew ramp's ledger
        bumps: 0,    // #12161 — back-wall kisses this round: the bump ramp's ledger
        clearAt: 0,
        end: null,
        events: [],
    }
    buildRound(gs)
    return gs
}

// #12161 — the speed the ball answers to right now. The cabinet's grip
// tightens inside a round: every chewTierEvery bricks destroyed steps it up,
// every back-wall kiss steps it up, both capped (maxRamp over the round's
// base); maxSpeed is the absolute ceiling; the round's authored speedBias
// (rounds.js) sets where the stage starts. The SLOW window scales whatever
// the current speed is. Exported: the QA state hook and the check read it.
export function speedOf(gs) {
    const R = ROUNDS[gs.round]
    const base = CFG.baseSpeed + CFG.speedStep * gs.round + (R.speedBias || 0)
    const tiers = Math.floor((gs.chewed || 0) / CFG.chewTierEvery)
    const ramp = Math.min(tiers * CFG.chewStep + Math.min(gs.bumps || 0, CFG.maxBumps) * CFG.bumpStep, CFG.maxRamp)
    const sp = Math.min(base + ramp, CFG.maxSpeed)
    return gs.power.slowAt > gs.tick ? sp * CFG.slowFactor : sp
}

// #12161 — the ramp steps a ledger and answers with an event ONLY when the
// step actually tightened the grip: a capped step is silent, so the cue never
// lies. chewed rides every brick the ball or a laser kills; bumps every kiss
// of the back wall.
function chewSpeed(gs) {
    const before = speedOf(gs)
    gs.chewed = (gs.chewed || 0) + 1
    const after = speedOf(gs)
    if (after > before) gs.events.push({ type: 'ramp', kind: 'chew', sp: after })
}

function bumpSpeed(gs) {
    const before = speedOf(gs)
    gs.bumps = (gs.bumps || 0) + 1
    const after = speedOf(gs)
    if (after > before) gs.events.push({ type: 'ramp', kind: 'wall', sp: after })
}

function buildRound(gs) {
    const R = ROUNDS[gs.round]
    gs.bricks = []
    R.rows.forEach((row, r) => {
        for (let c = 0; c < COLS; c++) {
            const ch = row[c]
            if (ch === '.') continue
            const b = {
                col: c, row: r,
                x: CFG.gridX0 + c * CFG.colW,
                y: CFG.gridY0 + r * CFG.rowH,
                kind: ch === 'g' ? 'gold' : ch === 's' ? 'silver' : 'norm',
                hp: ch === 's' ? 3 : 1,
                capsule: CAPS.includes(ch) ? ch : null,
                alive: true,
            }
            gs.bricks.push(b)
        }
    })
    gs.capsules = []
    gs.lasers = []
    gs.bullets = []
    gs.enemies = []
    gs.door = null   // #12317 — a fresh wall seals: the exit belongs to the round that earned it
    gs.spawnT = Math.floor(R.enemyPeriod / 2)
    gs.clearAt = 0
    gs.pvel = 0
    gs.chewed = 0 // #12161 — a fresh wall, a fresh grip (a death inside the
    gs.bumps = 0  // round keeps both: the wall stays as carved, the ramp with it)
    gs.power.expandAt = 0
    gs.power.slowAt = 0
    gs.paddle.w = CFG.paddleW
    gs.boss = R.boss
        ? {
            swayT: 0,
            x: W / 2,
            y: CFG.bossY,
            phase: 0,
            eyes: CFG.bossPhases[0].map((dx) => ({ dx, alive: true })),
            shootT: CFG.bossShoot,
            spawnT: CFG.bossSpawn,
        }
        : null
    stickNewBall(gs)
}

function stickNewBall(gs) {
    gs.balls = [{ x: gs.paddle.x, y: CFG.paddleY - CFG.ballR, vx: 0, vy: 0, stuck: true, held: 0, caught: 0 }]
}

function destructibles(gs) {
    return gs.bricks.filter((b) => b.alive && b.kind !== 'gold').length
}

// #12086 — one law for every brick kill: silver pays 50 × the stage number
// (the cabinet's stage-scaled silver), everything else pays its row's colour.
function brickValue(gs, br) {
    return br.kind === 'silver' ? CFG.silverBase * (gs.round + 1) : CFG.brickScores[br.row % CFG.brickScores.length]
}

function launchBall(gs, b) {
    const sp = speedOf(gs)
    const rel = clamp(gs.pvel * 0.35 / sp, -CFG.maxVxFrac, CFG.maxVxFrac)
    b.vx = rel * sp
    b.vy = -Math.sqrt(Math.max(sp * sp - b.vx * b.vx, sp * sp * CFG.minVyFrac * CFG.minVyFrac))
    b.stuck = false
    gs.events.push({ type: 'launch', x: Math.round(b.x), y: Math.round(b.y) })
}

export function addScore(gs, ev) {
    gs.events.push(ev)
    gs.score += ev.value
    // #7741: the promise the controls list makes — every 10,000 crossed pays
    // one extra life, capped at maxLives like the + capsule. The ledger
    // advances past the cap (a capped crossing is spent, never refunded when
    // a death later drops lives), and a death strips powers, never this.
    while (gs.score >= gs.oneUpAt) {
        if (gs.lives < CFG.maxLives) gs.lives++
        gs.oneUpAt += CFG.oneUpStep
        gs.events.push({ type: 'oneUp', lives: gs.lives })
    }
}

function killBall(gs) {
    gs.balls = gs.balls.filter((b) => !(b.y - CFG.ballR > H))
    if (gs.balls.length) return
    gs.lives--
    gs.events.push({ type: 'death', lives: gs.lives })
    gs.power.laser = 0
    gs.power.catch = 0
    gs.power.expandAt = 0
    gs.power.slowAt = 0
    gs.paddle.w = CFG.paddleW
    gs.capsules = []
    gs.lasers = []
    gs.bullets = []
    if (gs.lives <= 0) {
        // #7877 seat handoff: in two-player mode the FIRST pilot's last life
        // passes the Vaus instead of ending the game — P2 inherits the board
        // as P1 left it (same round, the wall stays as carved; the power
        // clearing above is the same clearing any life loss gets), with fresh
        // lives, a fresh 1UP ledger and score from zero. P2's last life IS
        // game over. Fidelity interpretation (#237, recorded on #7877): the
        // cabinet's exact handoff record was not reachable from this repo —
        // the board-as-left reading is the one shipped and pinned below.
        if (gs.mode === 2 && gs.seat === 0) {
            gs.bench = { score: gs.score, lives: 0 }
            gs.seat = 1
            gs.score = 0
            gs.lives = CFG.startLives
            gs.oneUpAt = CFG.oneUpStep
            gs.events.push({ type: 'handoff', to: 1 })
            stickNewBall(gs)
            return
        }
        gs.end = 'over'; return
    }
    stickNewBall(gs)
}

function applyCapsule(gs, kind) {
    // #12086 — the cabinet pays 1,000 for a caught pill; at 20 the capsule was
    // worth less than half a brick and the L/S/B/F powers were free options.
    addScore(gs, { type: 'capsule', kind, value: CFG.capsuleScore })
    if (kind === 'L') {
        // #12231 — the cabinet's laser cancels the other powers it displaces:
        // slow and expand go out (the death-reset idiom — expandAt alone would
        // leave the wide paddle, the width check needs a truthy deadline), and
        // catch stops governing FUTURE catches; a ball already held stays held
        // (law 1's clock still releases it). The velocity lock snaps the ball
        // back to full speed the next tick, so the cancel is real mid-flight.
        gs.power.laser = 1
        gs.power.catch = 0
        gs.power.slowAt = 0
        gs.power.expandAt = 0
        gs.paddle.w = CFG.paddleW
    }
    else if (kind === 'C') gs.power.catch = 1
    else if (kind === 'E') gs.power.expandAt = gs.tick + CFG.powerTicks
    else if (kind === 'S') {
        // #12231 — the original accumulates slow: a re-catch extends the window
        // from its current end (the old `tick + powerTicks` could SHORTEN a long
        // window), capped at slowMaxTicks so slow never becomes permanent.
        const end = Math.max(gs.power.slowAt, gs.tick)
        gs.power.slowAt = Math.min(end + CFG.powerTicks, gs.tick + CFG.slowMaxTicks)
    }
    else if (kind === 'D') {
        const lead = gs.balls.find((b) => !b.stuck) || gs.balls[0]
        const sp = speedOf(gs)
        while (gs.balls.length < 3 && lead) {
            const a = Math.atan2(lead.vy || -1, lead.vx || 0) + (gs.balls.length === 1 ? 0.5 : -0.5)
            gs.balls.push({ x: lead.x, y: lead.y, vx: Math.cos(a) * sp, vy: -Math.abs(Math.sin(a) * sp), stuck: false, held: 0, caught: 0 })
        }
    } else if (kind === '+') gs.lives = Math.min(CFG.maxLives, gs.lives + 1)
    else if (kind === 'B') openDoor(gs)
}

// #12317 — the cabinet's Break law: B does not end the round, it opens the
// exit. The door hangs at the round's own height — pure arithmetic, the
// sim's zero-random law — and stays until a ball leaves through it or the
// round ends (a death inside the round keeps it: the stage stays as the
// player left it, like the carved wall and its ledgers). A second B while
// the door is up pays its 1,000 (above) and leaves the door where it is.
// The band [y0, y0+doorH] lives inside [72, 183] — clear of the ceiling,
// the floor lip and the Vaus, so the opening is always a shot the paddle
// can set up and never a hole at the paddle's own plane.
function openDoor(gs) {
    if (gs.door) return
    const y0 = 72 + ((gs.round * 41) % 88)
    gs.door = { y0, y1: y0 + CFG.doorH }
    gs.events.push({ type: 'doorOpen', y0: gs.door.y0, y1: gs.door.y1 })
}

function salvage(gs) {
    // #12086 — salvage pays each remaining brick its own colour value, never a
    // flat round rate (the cabinet's economy has no flat rate either).
    const v = ROUNDS[gs.round].boss ? 0 : gs.bricks.reduce((sum, b) => sum + (b.alive && b.kind !== 'gold' ? brickValue(gs, b) : 0), 0)
    if (v > 0) addScore(gs, { type: 'salvage', value: v, n: destructibles(gs) })
}

function advanceRound(gs, by) {
    salvage(gs)
    if (by === 'clear') addScore(gs, { type: 'clear', value: CFG.clearBonus })
    gs.round++
    if (gs.round >= ROUNDS.length) { gs.end = 'win'; return }
    gs.events.push({ type: 'round', to: gs.round, by })
    buildRound(gs)
}

function spawnEnemy(gs) {
    const R = ROUNDS[gs.round]
    const gate = R.gates[gs.enemySeq % R.gates.length]
    const patrolY = 100 + ((gs.enemySeq % 3) * 14)
    gs.enemies.push({
        x: gate,
        // #12977 — the entry seat clears the ceiling rail + cap + shadow band
        // (y 0..10) with the whole sprite: the sphere's top is y-6, the crab's
        // y-5. At ceilY+4 the enemy materialised half-buried in the ceiling
        // edge, a half-enemy against the machine's own rail.
        y: CFG.ceilY + 12,
        // render-only: which silhouette draws (crab scuttler / sphere diver).
        // Deterministic from the spawn counter; physics and stateHash ignore it.
        kind: gs.enemySeq % 2 ? 'sphere' : 'crab',
        vx: gs.enemySeq % 2 ? 1.1 : -1.1,
        vy: 1.2,
        state: 'enter',
        patrolY,
        diveAt: gs.tick + 130 + (gs.enemySeq % 4) * 45,
        dir: gs.enemySeq % 2 ? 1 : -1,
        // feedback-only: the one-shot clip tell per dive (#12190). The
        // physics and the stateHash ignore it, like `kind` above.
        clipped: false,
    })
    gs.enemySeq++
    gs.events.push({ type: 'enemySpawn', x: gate })
}

function killEnemy(gs, e) {
    e.state = 'dead'
    addScore(gs, { type: 'enemy', value: 50 * (gs.round + 1), x: Math.round(e.x), y: Math.round(e.y) })
}

// circle vs axis-aligned rect; returns axis of least penetration or null
function hitRect(bx, by, r, x, y, w, h) {
    const nx = clamp(bx, x, x + w)
    const ny = clamp(by, y, y + h)
    const dx = bx - nx
    const dy = by - ny
    if (dx * dx + dy * dy > r * r) return null
    const overX = w / 2 + r - Math.abs(bx - (x + w / 2))
    const overY = h / 2 + r - Math.abs(by - (y + h / 2))
    return overX < overY ? 'x' : 'y'
}

// velocity hygiene after any reflection: |vx| capped so no horizontal
// forever-ball, |vy| floored, total speed normalised back to sp
function clampSpeed(b, sp) {
    b.vx = clamp(b.vx, -CFG.maxVxFrac * sp, CFG.maxVxFrac * sp)
    const vyMin = CFG.minVyFrac * sp
    if (Math.abs(b.vy) < vyMin) b.vy = Math.sign(b.vy || -1) * vyMin
    const s = Math.sqrt(b.vx * b.vx + b.vy * b.vy) || sp
    if (s > sp) { b.vx *= sp / s; b.vy *= sp / s }
}

function stepBoss(gs, sp) {
    const bo = gs.boss
    bo.swayT++
    bo.x = W / 2 + Math.sin(bo.swayT / CFG.bossSwaySpeed) * CFG.bossSway
    bo.shootT--
    if (bo.shootT <= 0) {
        bo.shootT = CFG.bossShoot - gs.round * 4
        gs.bullets.push({
            x: bo.x, y: bo.y + CFG.bossH,
            vx: clamp((gs.paddle.x - bo.x) / 90, -0.8, 0.8),
            vy: 2.0,
        })
        gs.events.push({ type: 'bossShoot' })
    }
    bo.spawnT--
    if (bo.spawnT <= 0 && gs.enemies.length < ROUNDS[gs.round].enemyCap) {
        bo.spawnT = CFG.bossSpawn
        spawnEnemy(gs)
    }
    for (const b of gs.balls) {
        if (b.stuck) continue
        const ax = hitRect(b.x, b.y, CFG.ballR, bo.x - CFG.bossHalfW, bo.y, CFG.bossHalfW * 2, CFG.bossH)
        if (ax) {
            let hitEye = null
            if (b.y >= bo.y + CFG.bossH / 2) {
                for (const e of bo.eyes) {
                    if (!e.alive) continue
                    if (Math.abs(b.x - (bo.x + e.dx)) <= CFG.bossEyeR + CFG.ballR) { hitEye = e; break }
                }
            }
            if (ax === 'x') {
                b.vx = b.x < bo.x ? -Math.abs(b.vx) : Math.abs(b.vx)
                b.x = b.x < bo.x ? bo.x - CFG.bossHalfW - CFG.ballR : bo.x + CFG.bossHalfW + CFG.ballR
            } else {
                b.vy = b.y < bo.y + CFG.bossH / 2 ? -Math.abs(b.vy) : Math.abs(b.vy)
                b.y = b.y < bo.y + CFG.bossH / 2 ? bo.y - CFG.ballR : bo.y + CFG.bossH + CFG.ballR
            }
            clampSpeed(b, sp)
            if (hitEye) {
                hitEye.alive = false
                addScore(gs, { type: 'bossEye', value: 100, phase: bo.phase, left: bo.eyes.filter((e) => e.alive).length })
                if (bo.eyes.every((e) => !e.alive)) {
                    addScore(gs, { type: 'bossPhase', value: 500, phase: bo.phase })
                    bo.phase++
                    if (bo.phase > 2) {
                        gs.boss = null
                        gs.events.push({ type: 'bossDead' })
                        addScore(gs, { type: 'win', value: 2000 })
                        gs.end = 'win'
                        return
                    }
                    bo.eyes = CFG.bossPhases[bo.phase].map((dx) => ({ dx, alive: true }))
                }
            } else {
                gs.dry++
                gs.events.push({ type: 'bossThud' })
                // #12086 — the cabinet pays 1,000 for a hit on DOH itself; the
                // eyes keep their own 100 and the phase clear its 500.
                addScore(gs, { type: 'bossHit', value: CFG.bossHitScore })
            }
        }
    }
}

export function step(gs, inp) {
    if (gs.end) return gs
    gs.tick++
    const sp = speedOf(gs)

    // ---- paddle
    const prevX = gs.paddle.x
    if (gs.power.expandAt > gs.tick) gs.paddle.w = CFG.paddleWExp
    else if (gs.power.expandAt && gs.power.expandAt <= gs.tick) gs.paddle.w = CFG.paddleW
    if (inp.l) gs.paddle.x -= CFG.paddleSpeed
    if (inp.r) gs.paddle.x += CFG.paddleSpeed
    gs.paddle.x = clamp(gs.paddle.x, CFG.wallX + gs.paddle.w / 2, W - CFG.wallX - gs.paddle.w / 2)
    gs.pvel = gs.paddle.x - prevX

    // ---- fire edge
    if (inp.fire) {
        const stuck = gs.balls.find((b) => b.stuck)
        if (stuck) launchBall(gs, stuck)
        else if (gs.power.laser && gs.laserCd <= 0) {
            gs.laserCd = CFG.laserCool
            gs.lasers.push({ x: gs.paddle.x - 8, y: CFG.paddleY }, { x: gs.paddle.x + 8, y: CFG.paddleY })
            gs.events.push({ type: 'laser' })
        }
    }
    if (gs.laserCd > 0) gs.laserCd--

    // ---- stuck balls ride the paddle
    for (const b of gs.balls) {
        if (b.stuck) {
            b.x = gs.paddle.x
            b.y = CFG.paddleY - CFG.ballR
            b.held++
            // #12231 — the cabinet lets go after a moment: a CAUGHT ball
            // auto-launches when the hold runs out (round-start sticks carry
            // caught: 0 — the Vaus waits for those). Fire still launches early.
            if (b.caught && b.held >= CFG.catchHold) {
                launchBall(gs, b)
                b.caught = 0
                gs.events.push({ type: 'catchRelease', x: Math.round(b.x), y: Math.round(b.y) })
            }
        }
    }

    // ---- balls
    for (const b of gs.balls) {
        if (b.stuck) continue
        b.x += b.vx
        b.y += b.vy
        // walls
        if (b.x - CFG.ballR < CFG.wallX) {
            b.x = CFG.wallX + CFG.ballR
            b.vx = Math.abs(b.vx)
            if (gs.dry >= 10) b.vx = (0.30 + (gs.dry % 5) * 0.1) * sp
            clampSpeed(b, sp)
        }
        if (!b.thruDoor && b.x + CFG.ballR > W - CFG.wallX) {
            // #12317 — the Break door: a ball arriving at the wall INSIDE the
            // open band commits to the exit and flies through the channel;
            // everywhere else the wall is the wall.
            if (gs.door && b.vx > 0 && b.y >= gs.door.y0 && b.y <= gs.door.y1) {
                b.thruDoor = true
            } else {
                b.x = W - CFG.wallX - CFG.ballR
                b.vx = -Math.abs(b.vx)
                if (gs.dry >= 10) b.vx = -(0.30 + (gs.dry % 5) * 0.1) * sp
                clampSpeed(b, sp)
            }
        }
        // #13001 — the channel is the law: a committed ball is never answered
        // by a wall again (the block above is the last one to touch it), and
        // it rides the door's jambs until vx carries it past the edge. The
        // climb that used to flip vx at the band's edge — the bounce sent the
        // ball back into the field while thruDoor skipped the ceiling, and it
        // climbed off-world past an exit it could never reach again — cannot
        // exist: the commit stays committed in both vertical directions.
        if (b.thruDoor && gs.door) {
            b.y = clamp(b.y, gs.door.y0 + CFG.ballR, gs.door.y1 - CFG.ballR)
        }
        // inside the doorway — nothing else touches the ball this tick: it is
        // leaving, and the exit is processed once it is fully past the edge.
        if (b.thruDoor) continue
        if (b.y - CFG.ballR < CFG.ceilY) {
            b.y = CFG.ceilY + CFG.ballR
            b.vy = Math.abs(b.vy)
            if (gs.dry >= 10) b.vx = (gs.dry % 2 ? 1 : -1) * (0.30 + (gs.dry % 5) * 0.1) * sp
            else if (Math.abs(b.vx) < 0.08 * sp) b.vx = (gs.tick % 2 ? 1 : -1) * 0.12 * sp
            gs.events.push({ type: 'ceiling' })
            bumpSpeed(gs) // #12161 — the back wall answers a kiss with a tighter grip
        }

        // paddle
        if (b.vy > 0 && b.y + CFG.ballR >= CFG.paddleY && b.y + CFG.ballR <= CFG.paddleY + CFG.paddleH + 2
            && Math.abs(b.x - gs.paddle.x) <= gs.paddle.w / 2 + CFG.ballR * 0.8) {
            if (gs.power.catch) {
                b.stuck = true
                b.held = 0
                b.caught = 1 // #12231 — the hold clock: the cabinet lets go after a moment
                b.vx = 0
                b.vy = 0
                b.y = CFG.paddleY - CFG.ballR
                gs.events.push({ type: 'caught' })
            } else {
                const rel = clamp((b.x - gs.paddle.x) / (gs.paddle.w / 2), -1, 1)
                b.vx = rel * CFG.maxVxFrac * sp
                if (Math.abs(b.vx) < 0.08 * sp) b.vx = (gs.tick % 2 ? 1 : -1) * 0.12 * sp
                gs.dry++
                if (gs.dry >= 60 && Math.abs(b.vx) < 0.2 * sp) b.vx = (gs.dry % 2 ? 1 : -1) * (0.30 + (gs.dry % 5) * 0.1) * sp
                b.vy = -Math.sqrt(Math.max(sp * sp - b.vx * b.vx, 0))
                if (Math.abs(b.vy) < CFG.minVyFrac * sp) b.vy = -CFG.minVyFrac * sp
                b.y = CFG.paddleY - CFG.ballR
                gs.events.push({ type: 'paddle' })
            }
        }

        // bricks (first hit per tick; one reflection is all a tick can honour)
        for (const br of gs.bricks) {
            if (!br.alive) continue
            const ax = hitRect(b.x, b.y, CFG.ballR, br.x, br.y, CFG.colW, CFG.rowH)
            if (!ax) continue
            if (ax === 'x') { b.vx = b.x < br.x + CFG.colW / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); b.x = b.x < br.x + CFG.colW / 2 ? br.x - CFG.ballR : br.x + CFG.colW + CFG.ballR }
            else { b.vy = b.y < br.y + CFG.rowH / 2 ? -Math.abs(b.vy) : Math.abs(b.vy); b.y = b.y < br.y + CFG.rowH / 2 ? br.y - CFG.ballR : br.y + CFG.rowH + CFG.ballR }
            clampSpeed(b, sp)
            if (br.kind === 'gold') { gs.dry++; gs.events.push({ type: 'goldHit', x: br.x, y: br.y }); break }
            br.hp--
            if (br.hp > 0) { gs.dry = 0; gs.events.push({ type: 'silverHit', x: br.x, y: br.y }); break }
            br.alive = false
            gs.dry = 0
            addScore(gs, { type: 'brick', value: brickValue(gs, br), kind: br.kind, x: br.x + CFG.colW / 2, y: br.y + CFG.rowH / 2 })
            chewSpeed(gs) // #12161 — the wall being chewed tightens the grip
            if (br.capsule) {
                gs.capsules.push({ x: br.x + CFG.colW / 2, y: br.y + CFG.rowH, kind: br.capsule })
                gs.events.push({ type: 'capsuleDrop', kind: br.capsule })
            }
            break
        }

        // #12161 — the speed lock: |v| answers speedOf() every tick, so the
        // chew/back-wall ramp is real mid-flight and the SLOW window ends on
        // time. clampSpeed() only ever shrank — a ramped speed used to reach
        // the ball at its next reflection, and a slow expiry lingered until a
        // paddle hit. The cabinet's grip tightens both ways.
        {
            const s = Math.sqrt(b.vx * b.vx + b.vy * b.vy)
            if (s > 1e-9) { const k = sp / s; b.vx *= k; b.vy *= k }
        }

        // enemies (the ball eats them and never slows)
        for (const e of gs.enemies) {
            if (e.state === 'dead') continue
            if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 <= (CFG.ballR + 7) ** 2) killEnemy(gs, e)
        }

        if (gs.boss) stepBoss(gs, sp)
        if (gs.end === 'win') return gs
    }

    // ---- the Break door (#12317): a ball that left through the exit ends
    // the round — the cabinet's 10,000 bonus on top of the salvage every
    // early end pays for what remains (#12086's law). Any ball does it: the
    // exit ends the STAGE, multiball included. buildRound seals the next
    // wall behind it.
    const exitBall = gs.balls.find((b) => b.thruDoor && b.x - CFG.ballR > W)
    if (exitBall) {
        gs.events.push({ type: 'doorExit', y: Math.round(exitBall.y) })
        addScore(gs, { type: 'door', value: CFG.doorBonus })
        advanceRound(gs, 'door')
        return gs
    }

    // ---- balls that fell past the floor
    const before = gs.balls.length
    gs.balls = gs.balls.filter((b) => b.y - CFG.ballR <= H)
    if (gs.balls.length < before) {
        gs.events.push({ type: 'ballLost' })
        if (!gs.balls.length) killBall(gs)
        if (gs.end) return gs
    }

    // ---- lasers
    for (const l of gs.lasers) l.y -= 5
    gs.lasers = gs.lasers.filter((l) => l.y > CFG.ceilY)
    for (const e of gs.enemies) {
        if (e.state === 'dead') continue
        for (const l of gs.lasers) {
            if ((l.x - e.x) ** 2 + (l.y - e.y) ** 2 <= 8 * 8) { killEnemy(gs, e); l.y = -99; break }
        }
    }
    // ---- lasers bite the wall (#12042 scout round 2): the cabinet's L arms
    // twins that destroy every brick but gold — a bolt dies on its first
    // contact, silver chips on the ball's own ledger (hp, then the brick
    // event), gold clanks and stops the bolt so the fortresses stay fortresses
    for (const l of gs.lasers) {
        if (l.y <= -50) continue
        for (const br of gs.bricks) {
            if (!br.alive) continue
            if (!hitRect(l.x, l.y, 1.5, br.x, br.y, CFG.colW, CFG.rowH)) continue
            if (br.kind === 'gold') {
                gs.events.push({ type: 'goldHit', x: br.x, y: br.y })
                l.y = -99
                break
            }
            br.hp--
            if (br.hp > 0) { gs.events.push({ type: 'silverHit', x: br.x, y: br.y }); l.y = -99; break }
            br.alive = false
            addScore(gs, { type: 'brick', value: brickValue(gs, br), kind: br.kind, x: br.x + CFG.colW / 2, y: br.y + CFG.rowH / 2 })
            chewSpeed(gs) // #12161 — a laser-killed brick chews the wall too
            if (br.capsule) {
                gs.capsules.push({ x: br.x + CFG.colW / 2, y: br.y + CFG.rowH, kind: br.capsule })
                gs.events.push({ type: 'capsuleDrop', kind: br.capsule })
            }
            l.y = -99
            break
        }
    }
    gs.lasers = gs.lasers.filter((l) => l.y > -50)

    // ---- capsules
    for (const c of gs.capsules) c.y += CFG.capsuleSpeed
    gs.capsules = gs.capsules.filter((c) => {
        if (c.y > H) return false
        if (Math.abs(c.x - gs.paddle.x) <= gs.paddle.w / 2 + 5 && c.y > CFG.paddleY - 4 && c.y < CFG.paddleY + CFG.paddleH) {
            applyCapsule(gs, c.kind)
            return false
        }
        return true
    })

    // ---- enemy bullets
    for (const u of gs.bullets) { u.x += u.vx; u.y += u.vy }
    gs.bullets = gs.bullets.filter((u) => u.y < H)
    if (gs.bullets.some((u) => Math.abs(u.x - gs.paddle.x) <= gs.paddle.w / 2 + 2 && u.y > CFG.paddleY - 2 && u.y < CFG.paddleY + CFG.paddleH)) {
        gs.bullets = []
        killBall(gs)
        return gs
    }

    // ---- enemies
    for (const e of gs.enemies) {
        if (e.state === 'dead') continue
        if (e.state === 'enter') {
            e.y += e.vy
            if (e.y >= e.patrolY) { e.state = 'patrol'; e.vy = 0 }
        } else if (e.state === 'patrol') {
            e.x += e.vx
            if (e.x < CFG.wallX + 8) { e.x = CFG.wallX + 8; e.vx = Math.abs(e.vx) }
            if (e.x > W - CFG.wallX - 8) { e.x = W - CFG.wallX - 8; e.vx = -Math.abs(e.vx) }
            if (gs.tick >= e.diveAt) {
                e.state = 'dive'
                e.vx = clamp((gs.paddle.x - e.x) / 60, -1.4, 1.4)
                e.vy = 1.7
            }
        } else if (e.state === 'dive') {
            e.x += e.vx
            e.y += e.vy
            if (e.y > H) {
                e.state = 'enter'
                e.y = CFG.ceilY + 12 // #12977 — re-enters on the same seat spawnEnemy gives it
                e.x = ROUNDS[gs.round].gates[gs.enemySeq % ROUNDS[gs.round].gates.length]
                e.vy = 1.2
                e.diveAt = gs.tick + 140 + (gs.enemySeq % 4) * 40
                e.clipped = false // the exit re-arms the clip tell — every dive of the cycle clips once (#12190)
                gs.enemySeq++
            }
        }
        // Wall-stage enemies are harmless interference — the Vaus crashes
        // through them; nothing about the ball or the lives ever moves (the
        // 1986 cabinet's law, Arkanoid#2 / #12190). Contact is a one-shot
        // clip tell per dive — the enemy keeps diving, exits the floor and
        // re-enters from its gate. (The old "touching the Vaus is death"
        // arm called killBall, which is a no-op while a ball is in play: the
        // death never fired — it only vanished the enemy and skipped the
        // tick. The crash-through is the fix.)
        if (!e.clipped
            && Math.abs(e.x - gs.paddle.x) <= gs.paddle.w / 2 + 6
            && Math.abs(e.y - (CFG.paddleY + 3)) <= CFG.paddleH + 4) {
            e.clipped = true
            gs.events.push({ type: 'enemyTouch' })
        }
    }
    gs.enemies = gs.enemies.filter((e) => e.state !== 'dead')

    // ---- spawning
    if (!ROUNDS[gs.round].boss && gs.clearAt === 0) {
        gs.spawnT--
        if (gs.spawnT <= 0 && gs.enemies.length < ROUNDS[gs.round].enemyCap) {
            gs.spawnT = ROUNDS[gs.round].enemyPeriod
            spawnEnemy(gs)
        }
    }

    // ---- capsule supply (#12175 / Arkanoid#2): the cabinet rained repeatable
    // capsules through the stages — one at a time — where this build shipped
    // every type exactly once as a carved carrier and the powers died after
    // round 3. The rain is a pure function of the sim clock: every capsEvery
    // ticks, when the lane is clear (no capsule in flight — the cabinet's
    // one-at-a-time law), the round is alive (not DOH — the boss stage carries
    // no capsules — and not the clear grace) and multiball is down (the
    // original's D suppression), a capsule drops: kind cycling the table,
    // column walking it with a coprime stride (7 against 15 columns) so the
    // kind/column pairs never repeat early. Zero new state — the replay hash
    // is byte-for-byte what it was (#7877's law) — and tick arithmetic alone
    // proves the whole schedule.
    if (!ROUNDS[gs.round].boss && gs.clearAt === 0 && gs.balls.length <= 1
        && gs.capsules.length === 0 && gs.tick % CFG.capsEvery === 0) {
        const drop = Math.floor(gs.tick / CFG.capsEvery)
        const kind = CAPS[drop % CAPS.length]
        gs.capsules.push({ x: CFG.gridX0 + ((drop * 7) % COLS) * CFG.colW + CFG.colW / 2, y: CFG.ceilY + 4, kind })
        gs.events.push({ type: 'capsuleDrop', kind, scheduled: true })
    }

    // ---- round clear
    if (!ROUNDS[gs.round].boss) {
        if (destructibles(gs) === 0) {
            if (gs.clearAt === 0) gs.clearAt = gs.tick
            else if (gs.tick - gs.clearAt >= CFG.clearGrace) advanceRound(gs, 'clear')
        }
    }
    return gs
}

// ------------------------------------------------------------------ hash ----
function fnv(str) {
    let h = 0x811c9dc5
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
    return h.toString(16)
}

export function stateHash(gs) {
    const parts = [
        gs.tick, gs.round, gs.lives, gs.score, gs.oneUpAt,
        Math.round(gs.paddle.x * 100), gs.paddle.w,
        gs.balls.length,
        ...gs.balls.map((b) => `${b.x.toFixed(2)},${b.y.toFixed(2)},${b.vx.toFixed(4)},${b.vy.toFixed(4)},${b.stuck ? 1 : 0}${b.thruDoor ? 'T' : ''}`),
        gs.bricks.filter((b) => b.alive).length, gs.bricks.reduce((s, b) => s + (b.alive ? b.hp : 0), 0),
        ...gs.capsules.map((c) => `${c.kind}${c.y.toFixed(2)}`),
        ...gs.enemies.map((e) => `${e.state}${e.x.toFixed(2)},${e.y.toFixed(2)}`),
        ...gs.bullets.map((u) => `${u.x.toFixed(2)},${u.y.toFixed(2)}`),
        gs.boss ? `p${gs.boss.phase}:${gs.boss.eyes.filter((e) => e.alive).length}@${gs.boss.x.toFixed(2)}` : '-',
        gs.power.laser, gs.power.catch, gs.power.expandAt, gs.power.slowAt,
        gs.door ? `d${gs.door.y0}` : '-', // #12317 — the exit is state: a replay that does not hash it can diverge
        (gs.chewed || 0), (gs.bumps || 0), // #12161 — the ramp is state: a replay that does not hash it can diverge
        gs.end || '-',
    ]
    // #7877: the two ledgers ride the hash only in mode 2 — a 1P run hashes
    // byte-for-byte what it hashed before two players existed.
    if (gs.mode === 2) parts.push(`m2:seat${gs.seat}:${gs.bench ? gs.bench.score : '-'}`)
    return fnv(parts.join('|'))
}
