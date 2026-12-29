// pongcheck — PONG (#365 rule 6 attract + #1473 batch-16 seeded terminal).
// The old attract stacked "ATTRACT MODE" over a 40px "PRESS ARROW KEYS TO
// START" that overflowed the 600px canvas. attract.js is the layout the shell
// actually draws, so this audit cannot rot away from the pixels.
// Batch 16 (#1473): the pre-port dice ran naked off Math.random and the game
// had no terminal and no restart. This now also proves the serve-script replays
// from one seed, the seeded draws stay in range, the quit terminal is honest,
// and every human start re-pins ?seed=N.
// Batch 24 (#1637): the whole tick-rule set lives in sim.js (tickPong), and
// §driver proves the seat's route — predictive intercept (watchStep) vs the
// shipped tracker — deterministic, sweeping 40 seeds, reporting the measured
// floor. #3532 then restored the cabinet: the post-point paddle scatter and
// the random hit-spin are gone (strike-position deflection, dice only at
// serve), seed 25's forced loss fell off with them, and the sweep floor is
// re-pinned at the measured 40/40. §deflection owns the new law (edge hits
// steepen, |dy| floor, paddles hold across points, the wall-flip direction
// guard that stops the deterministic ceiling-park).
// #3502 — the cabinet AUTO/RANGE switches: §tiers pins the EASY/NORMAL/HARD
// CPU tiers (measured sweeps 40/40/38) + the human 2P seat, and proves the
// default pick replays the tier-era physics bit-identical — the trace is
// re-baselined at the #3532 head (NORMAL itself changed shape there).
// `--mutate` re-plants the broken behaviours in attract.js; the child MUST die.
// `--mutant` re-plants pre-port seedpin regressions + driver guttings in
// sim/index; same rule.

import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { attractFrame, INFO_MSGS, HOLD, PRESS, DIM, estWidth } from '../src/games/Pong/attract.js'
import { serveBall, strikeSpin, SPIN_K, DY_MIN, stepBall, predictLand, tickPong, cpuTier, DIFFS, RANGES, BASE_SPEED, PADDLE_HEIGHT, PADDLE_WIDTH, PADDLE_OFFSET, BALL_SIZE } from '../src/games/Pong/sim.js'
import { rallyVoice, serveEcho, wallVoice, scoreThud, detentVoice } from '../src/games/Pong/voice.js'
import { digitSegments, digitRects, titleRects, titleFit, drawBlockScore, scorePairCx, scoreWidth } from '../src/games/Pong/numerals.js'
import { seedRng, seedFromQuery } from '../src/utils/gameContract.js'
import { pushTrail, TRAIL_MAX, TRAIL_STEP, TRAIL_HELD, TRAIL_TELEPORT } from '../src/games/Pong/trail.js'
import { plant, pull } from './lib/mutateguard.mjs'

let fails = 0, passes = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

// ------------------------------------------------------------- attract rule 6 ----
console.log('attract (rule 6)')
{
    const WIDTHS = [280, 320, 600] // 280 = narrow-phone cabinet: keeps the clip mutant honest even when the prompt text is trimmed
    const HEIGHTS = [426, 800]
    const span = HOLD * INFO_MSGS.length + 5
    for (const w of WIDTHS) for (const h of HEIGHTS) {
        let stacked = 0
        let clipped = 0
        const seen = new Set()
        for (let t = 0; t < span; t++) {
            const lines = attractFrame(t, w, h)
            const info = lines.filter((l) => l.text !== 'PONG' && l.text !== PRESS)
            if (info.length > 1) stacked++
            info.forEach((l) => seen.add(l.text))
            for (const l of lines) if (estWidth(l) > w || l.y + l.size > h || l.y - l.size < 0) clipped++
        }
        ok(stacked === 0, `one informational message at a time (${w}x${h})`, `${stacked} stacked frames`)
        ok(clipped === 0, `no attract line clips the frame edge (${w}x${h})`, `${clipped} clipped lines`)
        ok(seen.size === INFO_MSGS.length, `attract cycles every message (${w}x${h})`, `${seen.size}/${INFO_MSGS.length}`)
    }
    let on = 0
    let off = 0
    for (let t = 0; t < 48; t++) (attractFrame(t, 600, 480).some((l) => l.text === PRESS) ? on++ : off++)
    ok(on > 0 && off > 0, 'the press prompt blinks', `on ${on} off ${off}`)
    ok(parseFloat(DIM.match(/([\d.]+)\)$/)?.[1]) >= 0.3, 'the demo dims behind the attract text', DIM)
}

// ------------------------------------------------------- #1473 batch 16 law ----
console.log('seedpin: one stream, honest terminal')
{
    const script = (sd, n) => {
        const rand = seedRng(sd)
        const out = []
        for (let i = 0; i < n; i++) {
            const b = serveBall(rand, 600, 800)
            out.push(`${b.dx}|${b.dy.toFixed(6)}`)
        }
        return out.join(';')
    }
    ok(script(4242, 200) === script(4242, 200), 'same seed → identical 200-serve match script')
    ok(script(4242, 200) !== script(4243, 200), 'different seed → different serve script')
    let bad = 0
    for (let s = 1; s <= 12; s++) {
        const rand = seedRng(s * 7919)
        for (let i = 0; i < 200; i++) {
            const b = serveBall(rand, 600, 800)
            if (Math.abs(b.dx) !== BASE_SPEED) bad++
            if (Math.abs(b.dy) >= BASE_SPEED) bad++
        }
    }
    ok(bad === 0, 'seeded serve draws in range: speed + angle (12 seeds × 200)', `${bad}`)
    // #3532 — the cabinet has exactly two dice: serve direction and angle.
    // Everything else (deflection) is state, not chance. Counting rand() in
    // sim.js pins it: the scatter/spin dice may not come back.
    const simDice = readFileSync('src/games/Pong/sim.js', 'utf8')
    const streamRolls = (simDice.match(/\brand\(\)/g) || []).length
    ok(streamRolls === 2, 'sim.js rolls exactly two dice — both in serveBall (#3532)', `${streamRolls}/2`)
    ok(seedFromQuery('?seed=777') === 777, '?seed=N parses for the pin')

    const src = readFileSync('src/games/Pong/index.jsx', 'utf8')
    const dice = src.match(/Math\.random\(\)/g) || []
    const seedDraws = src.match(/Math\.random\(\) \* 1000000/g) || []
    ok(dice.length === 2 && seedDraws.length === 2,
        'no die leaves the stream (only the two seed generations)', `${dice.length}/${seedDraws.length}`)
    ok(/seed = seedFromQuery\(window\.location\.search\) \?\? Math\.floor\(Math\.random\(\) \* 1000000\)/.test(src) &&
        /rand = seedRng\(seed\)/.test(src), 'startRun regenerates the seed and honors ?seed=N')
    ok(/done: state\.over, seed: seed/.test(src), 'production report carries the seed + honest terminal')
    ok(/tick: tickN, score: state\.left\.score/.test(src), 'report carries tick and the player score')
    const simSrc = readFileSync('src/games/Pong/sim.js', 'utf8')
    // #9014 re-pin: TWO acceleration sites became FOUR — the discrete path per
    // paddle AND the swept fallback per paddle (the fallback re-tests the
    // band-skip tick shape at |dx| > band; the law is unchanged: every return
    // accelerates 1.05×, on every path).
    const speedups = (simSrc.match(/b\.dx \*= -1\.05/g) || []).length
    ok(speedups === 4, 'the rally accelerates the ball on BOTH paddle returns (1.05×/hit) — discrete path + #9014 swept fallback, 2+2', `${speedups}/4`)
    const sr = src.match(/const startRun = \(\) => \{[\s\S]*?\n        \}/)
    ok(!!sr && /state\.left\.score = 0/.test(sr[0]) && /state\.right\.score = 0/.test(sr[0]),
        'startRun resets BOTH scores (pre-port the comment literally asked "Reset score? Maybe")')
    ok(/e\.code === 'KeyQ' \|\| e\.code === 'Escape'/.test(src) && /state\.over = true/.test(src),
        'play-to-quit terminal: q/Escape ends the match (no fake win on a capped machine)')
    ok(/if \(state\.over\) \{ startRun\(\); return \}/.test(src), 'any key after quit starts a fresh match')
    ok(/handleCanvasTap/.test(src), 'phones can tap the table to start/restart')
    ok(/exposeGame\(\{[\s\S]*?id: 'pong'/.test(src), 'QA contract exposeGame wired')
}

// --------------------------------------------------------------- deflection ----
// #3532 — the cabinet law: returns steer by WHERE the ball struck the paddle
// (edge steepens, center flattens, ±SPIN_K envelope — what the spin dice used
// to roll, now from state), an |dy| floor ends the converging flat rallies
// that deadlocked the capped EASY table, scoring never touches the paddles,
// and the wall-flip is direction-guarded (penetration stays — the ball simply
// can't park in the ceiling band anymore).
console.log('deflection: strike-position law (#3532)')
{
    ok(strikeSpin(36, 0) === 0, 'a center hit returns flat', `${strikeSpin(36, 0)}`)
    ok(strikeSpin(4, 0) < 0, 'a hit above center kicks UP', `${strikeSpin(4, 0)}`)
    ok(strikeSpin(68, 0) > 0, 'a hit below center kicks DOWN', `${strikeSpin(68, 0)}`)
    ok(strikeSpin(-40, 0) === -SPIN_K && strikeSpin(120, 0) === SPIN_K,
        'edge kicks clamp at ±SPIN_K — the ±2 envelope the spin die had', `${strikeSpin(-40, 0)}/${strikeSpin(120, 0)}`)
    const mkHit = (ballY, dy) => ({
        ball: { x: 30, y: ballY, dx: -4, dy },
        left: { y: 300, score: 0 }, right: { y: 300, score: 0 },
        width: 600, height: 800, over: false, watching: false, rand: seedRng(5),
    })
    const gTop = mkHit(310, 1)
    const dyTop0 = gTop.ball.dy
    tickPong(gTop, null)
    ok(gTop.ball.dy < dyTop0 - 1, 'end-to-end: an upper-half return steepens UP through tickPong', `${dyTop0} -> ${gTop.ball.dy}`)
    const gBot = mkHit(370, -1)
    const dyBot0 = gBot.ball.dy
    tickPong(gBot, null)
    ok(gBot.ball.dy > dyBot0 + 1, 'end-to-end: a lower-half return steepens DOWN', `${dyBot0} -> ${gBot.ball.dy}`)
    const gFlat = mkHit(336, 0.2)
    tickPong(gFlat, null)
    ok(Math.abs(gFlat.ball.dy) >= DY_MIN, `a near-flat return keeps the anti-loop floor |dy| ≥ ${DY_MIN}`, `${gFlat.ball.dy}`)
    const gHold = mkHit(300, 1)
    gHold.ball = { x: 2, y: 500, dx: -6, dy: 1 }
    gHold.right.y = 460 // tracker parked inside its dead zone — nothing moves it this tick
    const holdEv = tickPong(gHold, null)
    ok(holdEv.scored === 1 && gHold.left.y === 300 && gHold.right.y === 460,
        'scoring NEVER moves a paddle (the cabinet held them; the port scattered)', `L${gHold.left.y} R${gHold.right.y}`)
    const gCeil = { x: 300, y: -2, dx: 4, dy: 1 } // just bounced off the ceiling, still in the penetration band
    const ceilBounced = stepBall(gCeil, 800)
    ok(!ceilBounced && gCeil.dy === 1, 'the wall-flip guards direction: a penetrating ball keeps climbing (no ceiling-park)', `dy ${gCeil.dy}, bounced ${ceilBounced}`)
}

// ------------------------------------------------------------------ driver ----
// #1637 batch 24 — the seat's route, proven through the shipped physics.
// watchStep (predictive intercept + #3532 edge-aim, human paddle speed) vs
// cpuStep (the same tracker the player faces). The sweep is the number a
// seat rests on, so it reports its floor honestly: at the #3532 cabinet head
// the driver wins ALL 40 seeds (15 points conceded) — the old seed-25 forced
// loss was a scatter artifact and died with it.
console.log('driver: the proven route (seat of the WATCH key)')
{
    const playSeed = (sd, target = 5, cap = 60 * 600) => {
        const rand = seedRng(sd)
        const gs = {
            ball: { x: 0, y: 0, dx: BASE_SPEED, dy: BASE_SPEED },
            left: { y: 0, score: 0 }, right: { y: 0, score: 0 },
            width: 600, height: 800, over: false, watching: true, rand,
        }
        gs.ball = serveBall(rand, 600, 800)
        gs.left.y = (800 - PADDLE_HEIGHT) / 2 // #3532: match start centers (cabinet power-on)
        gs.right.y = (800 - PADDLE_HEIGHT) / 2
        let t = 0
        while (gs.left.score < target && gs.right.score < target && t < cap) { tickPong(gs, null); t++ }
        return { l: gs.left.score, r: gs.right.score, t }
    }
    const SEEDS = 40
    let wins = 0, con = 0, worstT = 0
    const losses = []
    for (let s = 1; s <= SEEDS; s++) {
        const r = playSeed(s * 7919 + 13)
        if (r.l > r.r) wins++
        else losses.push(`${s}:${r.l}-${r.r}`)
        con += r.r
        if (r.t > worstT) worstT = r.t
    }
    ok(wins === 40, 'the driver beats the machine on ALL 40 seeds (floor pinned at the cabinet head)',
        `wins ${wins}, losses ${losses.join(' ')}`)
    ok(losses.length === 0, 'no forced losses remain — seed 25 fell off with the scatter (#3532)', losses.join(' '))
    // #9014 re-pin: the conceded count fell 15 -> 7 because eight of the old
    // concessions were points the driver's aligned paddle phased through
    // (the band-skip wound); with the swept fallback those returns happen.
    // The win floor (40/40) never moved — the wound only ever cost points.
    ok(con === 7, 'the driver concedes exactly the measured 7 points across the sweep (#9014 re-pin — the tunnel gifts are gone)', `${con} points conceded`)
    ok(worstT < 60 * 600, 'no rally runs out the hour cap (no ping-pong deadlock)', `${worstT}t`)
    const d1 = [], d2 = []
    for (let i = 0; i < 15; i++) { d1.push(JSON.stringify(playSeed(424242 + i))); d2.push(JSON.stringify(playSeed(424242 + i))) }
    ok(d1.join('|') === d2.join('|'), 'same seed → identical match, driver side included')
    // #3532 — the seat must actually AIM now: with strike deflection, a dead-
    // center return is a flat gift. Count how the driver strikes across the
    // sweep; the majority of returns must land outside the middle band.
    let steepL = 0, totalL = 0
    for (let s = 1; s <= SEEDS; s++) {
        const rand = seedRng(s * 7919 + 13)
        const gs = { ball: { x: 0, y: 0, dx: BASE_SPEED, dy: BASE_SPEED }, left: { y: (800 - PADDLE_HEIGHT) / 2, score: 0 }, right: { y: (800 - PADDLE_HEIGHT) / 2, score: 0 }, width: 600, height: 800, over: false, watching: true, rand }
        gs.ball = serveBall(rand, 600, 800)
        for (let t = 0; t < 60 * 600 && gs.left.score < 5 && gs.right.score < 5; t++) {
            if (tickPong(gs, null).hitL) {
                totalL++
                if (Math.abs((gs.ball.y + BALL_SIZE / 2) - (gs.left.y + PADDLE_HEIGHT / 2)) >= 0.4 * (PADDLE_HEIGHT / 2)) steepL++
            }
        }
    }
    ok(steepL * 2 > totalL, 'the seat aims edge strikes — over half its returns hit off-center (#3532)', `${steepL}/${totalL}`)
    // the driver's edge is prediction: aim must match the TRUE folded path
    // (triangle-wave mirror at both walls — an independent arithmetic, not a
    // replay of sim.js, so a predictor that forgets the walls disagrees here).
    const appr = { x: 580, y: 30, dx: -4, dy: -3 }
    const land = predictLand(appr, 800)
    const n = Math.ceil((appr.x - (PADDLE_OFFSET + PADDLE_WIDTH)) / 4)
    const unfolded = appr.y + appr.dy * n
    const span = 800 - BALL_SIZE // the ball top's fold span: [0, height - BALL_SIZE]
    const fold = (() => {
        const m = ((unfolded % (2 * span)) + 2 * span) % (2 * span)
        return (m <= span ? m : 2 * span - m) + BALL_SIZE / 2
    })()
    ok(land === fold, 'predictLand replays the wall mirrors exactly (folded-path cross-check)',
        `land ${land} vs folded ${fold}`)
    // #3532 — the ideal fold only proves the clean-crossing case. The other
    // half of the law: the predictor matches the SHIPPED step physics tick
    // for tick, including a flight that starts inside the penetration band
    // (the guarded-flip path). Without this, an unguarded predictor could
    // survive every check while disagreeing with the table mid-rally.
    const truthLand = (b0, h) => {
        const b = { ...b0 }
        let guard = 0
        while (b.x > PADDLE_OFFSET + PADDLE_WIDTH && guard++ < 10000) stepBall(b, h)
        return b.y + BALL_SIZE / 2
    }
    ok(predictLand(appr, 800) === truthLand(appr, 800),
        'predictLand matches stepBall tick-for-tick on a clean flight', `${predictLand(appr, 800)} vs ${truthLand(appr, 800)}`)
    const pen = { x: 580, y: -2, dx: -4, dy: 1 } // rising, already through the ceiling line
    ok(predictLand(pen, 800) === truthLand(pen, 800),
        'and through the penetration band (the guarded flip is shared, not just claimed)',
        `${predictLand(pen, 800)} vs ${truthLand(pen, 800)}`)
    ok(predictLand({ x: 300, y: 100, dx: 5, dy: -7 }, 800) === null,
        'predictLand is honest about a ball heading away (the opponent strike offset is unknowable)')
    // seat + chrome source pins: the seat wired in index, advertised in the registry
    const src = readFileSync('src/games/Pong/index.jsx', 'utf8')
    ok(/isWatchKey\(e\)/.test(src) && /if \(state\.watching && isTakeoverKey\(e\)\) release\(\)/.test(src),
        'Y seats the driver, any ordinary key takes over')
    ok(/watching && screen !== 'attract' && <WatchToast/.test(src), 'the WATCHING toast is mounted')
    ok(/<WatchButton on=\{watching\}/.test(src), 'the WATCH pill is mounted')
    ok(/<AttractWatchButton/.test(src), 'the attract one-tap start-and-watch button is mounted')
    ok(/WATCH_ATTRACT_HINT/.test(src), 'the attract screen advertises the route')
    ok(/__pongTest/.test(src), 'DEV probes exposed for the pilot')
    const reg = readFileSync('src/config/games.js', 'utf8')
    ok(/path: '\/pong'[\s\S]{0,700}WATCH_HELP/.test(reg), 'the registry advertises WATCH for PONG')
}

// ------------------------------------------------------------------ tunnel ----
// #9014 — the swept-fallback law. The 1.05× acceleration is uncapped on
// NORMAL/HARD/TWO, so after ~19 returns |dx| exceeds the 10px collision band
// and the ball can jump the WHOLE band in one tick: the discrete check never
// sees the paddle, and an aligned paddle concedes the point to a ball that
// phased through it. The scout measured the wound at the pre-fix head: 12 of
// 220 organic driver points (9 of 24 seeds) were such phases, at BOTH seats.
// The fallback re-tests the one tick shape the discrete check cannot see —
// prev right of the band, new left of it — at the exact crossing point (the
// within-tick motion is linear, the wall flip changes velocity only after the
// move, so the interpolation is exact, not an estimate). For |dx| <= band the
// shape is unreachable (prevX > 30 forces newX > 20), the fallback never
// fires, and every pinned trace replays bit-identical; only the wound changed.
console.log('tunnel: the swept fallback (#9014)')
{
    const W = 600, H = 800
    const mk = (dx, phase, aligned = true) => ({
        ball: { x: PADDLE_OFFSET + PADDLE_WIDTH + phase, y: H / 2, dx, dy: 0 },
        left: { y: aligned ? H / 2 - PADDLE_HEIGHT / 2 : -400, score: 0 },
        right: { y: H / 2 - PADDLE_HEIGHT / 2, score: 0 },
        width: W, height: H, over: false, watching: false, rand: seedRng(5),
    })
    // the mechanism: dx beyond the band, phase inside the skip window, paddle
    // aligned — the ball must come BACK, not through
    const g1 = mk(-12, 0.5)
    const ev1 = tickPong(g1, null)
    ok(ev1.hitL === true && g1.ball.dx > 0 && g1.right.score === 0 && g1.ball.x === PADDLE_OFFSET + PADDLE_WIDTH + 1,
        'an aligned paddle returns the ball that jumps the band (dx=-12, phase 0.5)',
        `hitL ${ev1.hitL}, dx ${g1.ball.dx}, score ${g1.right.score}, x ${g1.ball.x}`)
    // the whole skip window: every phase of dx=-12 with an aligned paddle hits
    let phases = 0, missed = 0
    for (let phase = 0.25; phase < 12; phase += 0.25) {
        const g = mk(-12, phase)
        if (!tickPong(g, null).hitL) missed++
        phases++
    }
    ok(missed === 0, `every phase of the dx=-12 skip window returns off an aligned paddle (${phases} phases)`, `${missed} missed`)
    // the honest miss stays a miss: paddle NOT there, the point still lands —
    // the fallback is not a shield
    const g2 = mk(-12, 0.5, false)
    let t2 = 0
    while (g2.right.score === 0 && t2++ < 400) tickPong(g2, null)
    ok(g2.right.score === 1, 'a paddle that was NOT there still concedes the point (the fallback is not a shield)', `score ${g2.right.score}`)
    // |dx| <= band: the discrete check remains the whole law — from just
    // outside the band, dx=-10 lands INSIDE it and hits on the discrete path
    // (same push-out); the fallback shape is unreachable there
    const g3 = mk(-10, 0.5)
    const ev3 = tickPong(g3, null)
    ok(ev3.hitL === true && g3.ball.x === PADDLE_OFFSET + PADDLE_WIDTH + 1,
        'dx=-10 (band width) hits on the discrete path exactly as before — the fallback never fires there',
        `hitL ${ev3.hitL}, x ${g3.ball.x}`)
    // the machine seat's mirror: the CPU's paddle returns the jump too
    const g4 = {
        ball: { x: W - PADDLE_OFFSET - PADDLE_WIDTH - BALL_SIZE - 0.5, y: H / 2, dx: 12, dy: 0 },
        left: { y: H / 2 - PADDLE_HEIGHT / 2, score: 0 },
        right: { y: H / 2 - PADDLE_HEIGHT / 2, score: 0 },
        width: W, height: H, over: false, watching: false, rand: seedRng(5),
    }
    const ev4 = tickPong(g4, null)
    ok(ev4.hitR === true && g4.ball.dx < 0,
        'the machine paddle returns the jump too (the mirror fallback)',
        `hitR ${ev4.hitR}, dx ${g4.ball.dx}`)
    // the organic law: across a real driver sweep, not one point may be
    // decided by a ball that jumped an aligned paddle's band (the scout's
    // 12-of-220 wound). The jump flag is set on the skip tick and read at the
    // score tick a few ticks later; a return clears it (the ball cannot hit
    // again after passing the plane).
    let organicPoints = 0, organicTunnels = 0
    for (let s = 1; s <= 12; s++) {
        const rand = seedRng(s * 7919 + 13)
        const gs = { ball: { x: 0, y: 0, dx: BASE_SPEED, dy: BASE_SPEED }, left: { y: (H - PADDLE_HEIGHT) / 2, score: 0 }, right: { y: (H - PADDLE_HEIGHT) / 2, score: 0 }, width: W, height: H, over: false, watching: true, rand }
        gs.ball = serveBall(rand, W, H)
        let prevX = gs.ball.x, prevY = gs.ball.y, jumpL = false, jumpR = false, ticks = 0
        while (!gs.over && ticks++ < 60 * 600 && gs.left.score < 5 && gs.right.score < 5) {
            prevX = gs.ball.x; prevY = gs.ball.y
            const ev = tickPong(gs, null)
            const newX = gs.ball.x, newY = gs.ball.y
            if (ev.hitL) jumpL = false
            if (ev.hitR) jumpR = false
            if (!ev.hitL && prevX > PADDLE_OFFSET + PADDLE_WIDTH && newX < PADDLE_OFFSET) {
                const t = Math.max(0, Math.min(1, (prevX - (PADDLE_OFFSET + PADDLE_WIDTH)) / (prevX - newX)))
                const yC = prevY + (newY - prevY) * t
                if (yC + BALL_SIZE >= gs.left.y && yC <= gs.left.y + PADDLE_HEIGHT) jumpL = true
            }
            if (!ev.hitR && prevX + BALL_SIZE < W - PADDLE_OFFSET - PADDLE_WIDTH && newX + BALL_SIZE > W - PADDLE_OFFSET) {
                const plane = W - PADDLE_OFFSET - PADDLE_WIDTH
                const t = Math.max(0, Math.min(1, (plane - (prevX + BALL_SIZE)) / (newX + BALL_SIZE - (prevX + BALL_SIZE))))
                const yC = prevY + (newY - prevY) * t
                if (yC + BALL_SIZE >= gs.right.y && yC <= gs.right.y + PADDLE_HEIGHT) jumpR = true
            }
            if (ev.scored) {
                organicPoints++
                if ((ev.scored === 1 && jumpL) || (ev.scored === 2 && jumpR)) organicTunnels++
                jumpL = false; jumpR = false
            }
        }
    }
    ok(organicTunnels === 0,
        `no organic point is decided by a ball phasing through an aligned paddle (${organicPoints} points across 12 seeds)`,
        `${organicTunnels} tunnel points`)
}

// ------------------------------------------------------------------- tiers ----
// #3502 — the cabinet AUTO/RANGE switches: EASY / NORMAL / HARD / 2P.
// NORMAL is the default pick and falls back for every diff-less replay;
// EASY is the Easy RANGE (slower, sloppier tracker + a 5.5 horizontal
// ceiling), HARD the Difficult table. #3502's promise was "diff-less ≡ the
// shipped physics, bit-identical"; #3532 corrected that physics (cabinet
// serve), so this trace is RE-BASELINED at the new head — it still proves
// the tier default touches nothing, now against the corrected table.
// Every number below is MEASURED, then pinned; ordering law: the driver's
// wins fall monotonically EASY ≥ NORMAL ≥ HARD.
console.log('tiers: the cabinet switches (#3502)')
{
    const E = cpuTier('EASY'), N = cpuTier('NORMAL'), H = cpuTier('HARD')
    ok(DIFFS.join(',') === 'EASY,NORMAL,HARD,TWO', 'the pick list is EASY · NORMAL · HARD · 2P')
    ok(E.speed === 2.2 && E.zone === 16 && E.cap === 5.5, 'EASY: 2.2 px/tick, ±16 dead zone, 5.5 ceiling', JSON.stringify(E))
    ok(N.speed === 3.5 && N.zone === 10 && N.cap === Infinity, 'NORMAL: the shipped table verbatim (3.5, ±10, uncapped)', JSON.stringify(N))
    ok(H.speed === 4.5 && H.zone === 5 && H.cap === Infinity, 'HARD: 4.5 px/tick, ±5 dead zone, uncapped', JSON.stringify(H))
    ok(cpuTier(undefined) === N && cpuTier('TWO') === N && cpuTier('nonsense') === N, 'unknown/undefined diff falls to NORMAL (every pre-#3502 replay)')

    const playSeed = (sd, diff, target = 5, cap = 60 * 600) => {
        const rand = seedRng(sd)
        const gs = {
            ball: { x: 0, y: 0, dx: BASE_SPEED, dy: BASE_SPEED },
            left: { y: 0, score: 0 }, right: { y: 0, score: 0 },
            width: 600, height: 800, over: false, watching: true, rand, diff,
        }
        gs.ball = serveBall(rand, 600, 800)
        gs.left.y = (800 - PADDLE_HEIGHT) / 2 // #3532 centers (cabinet power-on)
        gs.right.y = (800 - PADDLE_HEIGHT) / 2
        let t = 0
        let maxDx = 0
        while (gs.left.score < target && gs.right.score < target && t < cap) {
            tickPong(gs, null); t++
            if (Math.abs(gs.ball.dx) > maxDx) maxDx = Math.abs(gs.ball.dx)
        }
        return { l: gs.left.score, r: gs.right.score, t, maxDx }
    }
    const sweep = (diff) => {
        let wins = 0, con = 0, maxDx = 0
        const losses = []
        for (let s = 1; s <= 40; s++) {
            const r = playSeed(s * 7919 + 13, diff)
            if (r.l > r.r) wins++
            else losses.push(`${s}:${r.l}-${r.r}`)
            con += r.r
            if (r.maxDx > maxDx) maxDx = r.maxDx
        }
        return { wins, con, losses, maxDx }
    }
    const easy = sweep('EASY'), normalM = sweep(undefined), hard = sweep('HARD')
    ok(easy.wins === 40, 'the driver beats the EASY table on all 40 seeds (measured floor pinned)',
        `wins ${easy.wins}, losses ${easy.losses.join(' ') || '-'}`)
    ok(easy.con === 0, 'EASY concedes exactly the measured 0 points (#3532 re-pin)', `${easy.con}`)
    ok(normalM.wins === 40, 'NORMAL — the default pick — sweeps clean at the cabinet head', `wins ${normalM.wins}`)
    // #9014 re-pin: HARD moved 38/40 -> 36/40. The old floor was measured
    // WITH the band-skip wound live (some HARD "wins" were points the CPU's
    // aligned paddle phased through, some "losses" the other way); the swept
    // fallback makes every point earned. Seeds 8, 14, 20, 21 fall at 2-5/4-5/
    // 1-5/2-5 — the honest HARD floor is 36/40.
    ok(hard.wins === 36 && hard.losses.length === 4 && hard.losses[0].startsWith('8:') && hard.losses[1].startsWith('14:') && hard.losses[2].startsWith('20:') && hard.losses[3].startsWith('21:'),
        'the driver beats HARD on 36 of 40 — seeds 8, 14, 20, 21 fall (#9014 re-pin; the wound inflated the old 38/40)',
        `wins ${hard.wins}, losses ${hard.losses.join(' ')}`)
    ok(easy.wins >= normalM.wins && normalM.wins >= hard.wins, 'ordering law: the driver wins at least as much on EASY as NORMAL as HARD',
        `${easy.wins}/${normalM.wins}/${hard.wins}`)
    ok(easy.maxDx <= 5.5 + 1e-9, 'the Easy RANGE ceiling holds every tick of the 40-seed sweep', `${easy.maxDx.toFixed(4)}`)
    ok(Math.abs(easy.maxDx - 5.5) < 1e-9, 'and it actually engages (max |dx| lands on the ceiling)', `${easy.maxDx}`)
    ok(normalM.maxDx > 9, 'NORMAL/HARD stay uncapped (the ceiling is EASY-only)', `${normalM.maxDx.toFixed(4)}`)
    const trace = (diff) => {
        const rand = seedRng(90210)
        const gs = { ball: { x: 0, y: 0, dx: BASE_SPEED, dy: BASE_SPEED }, left: { y: 0, score: 0 }, right: { y: 0, score: 0 }, width: 600, height: 800, over: false, watching: true, rand, diff }
        gs.ball = serveBall(rand, 600, 800)
        gs.left.y = (800 - PADDLE_HEIGHT) / 2 // #3532 centers (cabinet power-on)
        gs.right.y = (800 - PADDLE_HEIGHT) / 2
        const out = []
        for (let t = 0; t < 3000; t++) {
            tickPong(gs, null)
            out.push(`${gs.ball.x.toFixed(9)}|${gs.ball.y.toFixed(9)}|${gs.ball.dx.toFixed(9)}|${gs.right.y.toFixed(9)}`)
        }
        return out.join(';')
    }
    ok(trace(undefined) === trace('NORMAL'), 'diff-less replays and NORMAL are bit-identical (3000-tick trace, seed 90210)')
    ok(JSON.stringify(sweep('HARD')) === JSON.stringify(sweep('HARD')) &&
        JSON.stringify(easy) === JSON.stringify(sweep('EASY')), 'tier sweeps are deterministic (seeded, twice identical)')

    // 2P — AUTO off: no input, the right paddle never moves; W/S drive it.
    const mkTwo = () => ({
        ball: { x: 300, y: 400, dx: BASE_SPEED, dy: 1 },
        left: { y: 0, score: 0 }, right: { y: 400, score: 0 },
        width: 600, height: 800, over: false, watching: false, rand: seedRng(777), diff: 'TWO',
    })
    const gs2 = mkTwo()
    for (let t = 0; t < 120; t++) tickPong(gs2, null)
    ok(gs2.right.y === 400, '2P: the right paddle is inert with no player (the AUTO switch is off)', `${gs2.right.y}`)
    const gs3 = mkTwo()
    tickPong(gs3, { up2: true })
    const afterUp = gs3.right.y
    ok(afterUp === 400 - 6, '2P: W drives the right paddle at PAD_SPEED', `${afterUp}`)
    tickPong(gs3, { down2: true })
    ok(gs3.right.y === afterUp + 6, '2P: S drives it back', `${gs3.right.y}`)

    // shell wiring pins
    const src = readFileSync('src/games/Pong/index.jsx', 'utf8')
    ok(/ArrowLeft' \|\| e\.code === 'ArrowRight/.test(src) && /cyclePick\(/.test(src),
        'attract LEFT/RIGHT cycles the pick (and is the only attract key that does not start)')
    ok(/className="pong-pick-zone"/.test(src) && /cyclePickRef\.current/.test(src),
        'the pick label is tappable on attract (the band rides the same dial)')
    ok(!/MATCH OVER  YOU WIN/.test(src) && /PLAYER ONE WINS/.test(src) && /PLAYER TWO WINS/.test(src)
        && /MATCH TIED/.test(src) && /YOU LOSE/.test(src),
        'the quit card reports the TRUE result (2P winners, solo YOU WIN/LOSE/TIED)')
    ok(/get\('diff'\)/.test(src) && /diff = d - 1/.test(src), '?diff=N pins the pick for QA')
    ok(/up2: keys\.KeyW, down2: keys\.KeyS/.test(src), 'W/S reach the sim as player two')
    ok(/SELECT GAME/.test(src) && /DIFFS\[diff\]/.test(src), 'the attract screen shows the pick (drawn in the shell, rule-6 audit untouched)')
    ok(/diff: DIFFS\[diff\]/.test(src), 'the report carries the pick')
    const reg = readFileSync('src/config/games.js', 'utf8')
    ok(/Left\/Right on attract: pick EASY \/ NORMAL \/ HARD \/ 2P/.test(reg), 'the registry teaches the selector')
}

// ------------------------------------------------- #3536 serve (voice + flash) ----
console.log('serve: the first return of a point (#3536)')
{
    const mk = () => ({
        ball: { x: 300, y: 400, dx: BASE_SPEED, dy: 1 },
        left: { y: 360, score: 0 }, right: { y: 360, score: 0 },
        width: 600, height: 800, over: false, watching: false,
        rand: seedRng(7), diff: 'NORMAL', servePending: true,
    })
    const atLeft = (gs) => { gs.ball = { x: PADDLE_OFFSET + PADDLE_WIDTH, y: 200, dx: -BASE_SPEED, dy: 1 }; gs.left.y = 196 }
    const g1 = mk()
    atLeft(g1)
    const e1 = tickPong(g1, {})
    ok(e1.hitL && e1.serve, 'the first return after a serve is marked', `hitL=${e1.hitL} serve=${e1.serve}`)
    atLeft(g1)
    const e2 = tickPong(g1, {})
    ok(e2.hitL && !e2.serve, 'the serve mark does not repeat mid-rally', `serve=${e2.serve}`)
    g1.ball = { x: 2, y: 400, dx: -BASE_SPEED, dy: 0 }
    const e3 = tickPong(g1, {})
    ok(e3.scored === 1, 'a conceded point scores (setup)', `scored=${e3.scored}`)
    ok(g1.servePending === true, 'the new ball re-arms the serve', String(g1.servePending))
    atLeft(g1)
    const e4 = tickPong(g1, {})
    ok(e4.hitL && e4.serve, 'the next point’s first return is marked again', `serve=${e4.serve}`)
    // observation, not physics: same seed, servePending removed → identical trace
    const trace = (withFlag) => {
        const g = mk()
        if (!withFlag) delete g.servePending
        let out = ''
        for (let i = 0; i < 600; i++) { tickPong(g, {}); out += `${g.ball.x.toFixed(3)},${g.ball.y.toFixed(3)},${g.left.y},${g.right.y};` }
        return out
    }
    ok(trace(true) === trace(false), 'servePending moves nothing but the flag')
    const idx = readFileSync('src/games/Pong/index.jsx', 'utf8')
    ok(/servePending = true/.test(idx) && /serveFlash/.test(idx), 'the shell arms the serve at match start and flashes the ball')
    ok(/visible=\{screen === 'play' && !paused\}/.test(idx), 'the pad + chip rail live only in play (menu/death stay chip-free)')
    ok(/drawBlockLine\(ctx, state\.width \/ 2, state\.height \* 0\.62 - 11, WATCH_ATTRACT_HINT/.test(idx), 'the attract WATCH hint sits clear of the pill (0.62h)')
}

// --------------------------------------------------------------- #3536 voice ----
console.log('voice: the widened cabinet sound law (#3536)')
{
    const tiers = DIFFS
    const dys = [0, 0.5, 1, 2, 3, 4, 5, -0.5, -2, -5]
    const dxs = [4, 5, 6, 8, 10, 12, 14]
    const all = []
    for (const t of tiers) for (const dy of dys) for (const dx of dxs) all.push({ t, v: rallyVoice(dy, dx, t) })
    ok(all.every(({ v }) => [v.freq, v.dur, v.vol].every(Number.isFinite) && v.freq > 0 && v.dur > 0 && v.vol > 0 && v.vol <= 0.2),
        'every rally voice is a finite, audible, in-budget pulse', `${all.length} voices`)
    ok(all.every(({ v }) => ['square', 'triangle', 'sawtooth'].includes(v.type)), 'the voice stays in the oscillator family')
    let mono = true
    for (const t of tiers) for (const dx of dxs) {
        const f = (dy) => rallyVoice(dy, dx, t).freq
        if (!(f(0.5) > f(0) && f(2) > f(1) && f(4) > f(3) && f(5) === f(5))) mono = false
        if (Math.abs(f(-2) - f(2)) > 1e-9) mono = false // the law rides |dy|, not sign
    }
    ok(mono, 'pitch rides the strike angle (steeper return = higher ping, sign-free)')
    let bright = true
    for (const t of tiers) for (const dy of dys) {
        if (!(rallyVoice(dy, 8, t).freq > rallyVoice(dy, 4, t).freq)) bright = false
    }
    ok(bright, 'faster rally = brighter ping')
    ok(rallyVoice(2, 6, 'EASY').type === 'triangle' && rallyVoice(2, 6, 'EASY').vol < rallyVoice(2, 6, 'NORMAL').vol
        && rallyVoice(2, 6, 'EASY').freq < rallyVoice(2, 6, 'NORMAL').freq,
    'EASY sounds softer (triangle, lower, quieter)')
    ok(rallyVoice(2, 6, 'HARD').freq > rallyVoice(2, 6, 'NORMAL').freq && rallyVoice(2, 6, 'HARD').vol > rallyVoice(2, 6, 'NORMAL').vol
        && rallyVoice(2, 6, 'HARD').dur < rallyVoice(2, 6, 'NORMAL').dur,
    'HARD sounds edgier (brighter, louder, shorter)')
    ok(Math.abs(rallyVoice(2, 6, 'TWO').freq - rallyVoice(2, 6, 'NORMAL').freq) < 1e-9, '2P keeps the NORMAL voice')
    const w = wallVoice(), th = scoreThud()
    const minRally = Math.min(...all.map(({ v }) => v.freq))
    ok(w.freq < minRally && w.dur <= 0.05, 'the wall tick sits below every rally ping', `wall ${w.freq} vs min ${minRally.toFixed(1)}`)
    ok(th.freq < w.freq && th.type === 'sawtooth' && th.dur > w.dur * 4 && th.noise,
        'the score is a low thud with a noise body — distinct from every ping')
    const echo = serveEcho(rallyVoice(2, 6, 'NORMAL'))
    ok(echo.freq > rallyVoice(2, 6, 'NORMAL').freq && echo.delay > 0 && echo.vol <= rallyVoice(2, 6, 'NORMAL').vol
        && echo.dur <= 0.05, 'the serve answers the first return with a higher quick echo')
    const idx = readFileSync('src/games/Pong/index.jsx', 'utf8')
    ok(/rallyVoice\(/.test(idx) && /serveEcho\(/.test(idx) && /wallVoice\(/.test(idx) && /scoreThud\(/.test(idx),
        'the shell plays the widened vocabulary (not the old fixed tones)')
    // #3576 — the RANGE knob answers its turn with one quiet pip.
    const d = detentVoice()
    ok(d.freq > 0 && d.dur > 0 && d.vol > 0 && d.type === 'square'
        && d.dur <= 0.01 && d.vol < w.vol && d.freq > w.freq,
        'the dial detent is one ~5 ms square pip — quieter than the wall, not a rally', `detent ${d.freq}/${d.dur}/${d.vol}`)
    ok(/sfx\('detent'/.test(idx) && /detentVoice\(/.test(idx),
        'the shell pips the RANGE knob on every dial turn (keyboard and thumb)')
    ok(!/playTone\(400, 0\.1, 'square'\)/.test(idx), 'the old one-tone-per-hit ping is gone')
}

// ------------------------------------------------------------- #3536 numerals ----
console.log('numerals: block video digits (#3536)')
{
    const SEGS = [6, 2, 5, 5, 4, 5, 6, 3, 7, 6] // bars per digit 0..9
    ok(digitSegments(1) === 'bc' && SEGS.every((n, d) => digitSegments(d).length === n),
        'the segment map lights like a seven-segment display')
    const sizes = [24, 32, 44, 56]
    let boxed = true, gapped = true, sized = true
    for (const h of sizes) for (let d = 0; d <= 9; d++) {
        const { w, rects } = digitRects(d, h)
        if (rects.length !== SEGS[d]) sized = false
        for (const [x, y, rw, rh] of rects) if (x < 0 || y < 0 || x + rw > w || y + rh > h || rw <= 0 || rh <= 0) boxed = false
        for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
            const [ax, ay, aw, ah] = rects[i], [bx, by, bw, bh] = rects[j]
            if (ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah) gapped = false
        }
    }
    ok(sized, 'every digit carries its proper bar count')
    ok(boxed, 'no bar leaves the digit box')
    ok(gapped, 'no two bars touch — the notches are the look')
    const one = digitRects(1, 44)
    ok(one.rects.length === 2 && one.rects.every(([x]) => x === one.w - Math.max(2, Math.round(44 / 8))),
        'a "1" is the two right-hand bars')
    const t = titleRects('PONG', 70)
    ok(t.cells.length >= 60 && t.h === 70 && t.w > 0 && t.cells.every(([, gy]) => gy >= 0 && gy < 7),
        'the P·O·N·G word-mark draws on a 7-row grid', `${t.cells.length} cells`)
    ok(titleRects('P', 70).cells.length === 15, 'P lights 15 blocks (map sanity)')
    // #3536 measurement: at iPhone-SE landscape the table is ~242px wide — the
    // mark must shrink to fit (the first cut clipped the P and the G).
    let fits = true
    for (const [w, h] of [[242, 343], [480, 640], [600, 800]]) {
        const th = titleFit(w, h)
        if (titleRects('PONG', th).w > w * 0.92 + 1 || th < 20) fits = false
    }
    ok(fits, 'the word-mark fits the phone-width cabinet (242px measured)')
    const idx = readFileSync('src/games/Pong/index.jsx', 'utf8')
    ok(/drawBlockScore\(/.test(idx), 'the live score is drawn as block numerals')
    // #3576 — the honest wrap: the video counter cycles 00–99 (the 1972
    // counter could not lie either). 123 draws "23", not a clamped 99.
    const drawRects = (n, h) => {
        const calls = []
        const stub = { fillStyle: '', fillRect: (x, y, w, hh) => calls.push([x, y, w, hh]) }
        drawBlockScore(stub, 100, 10, n, h, 'x')
        return calls
    }
    ok(JSON.stringify(drawRects(123, 40)) === JSON.stringify(drawRects(23, 40))
        && JSON.stringify(drawRects(147, 40)) === JSON.stringify(drawRects(47, 40)),
        'honest wrap: 123 draws 23 and 147 draws 47 (the 00–99 cycle)')
    ok(JSON.stringify(drawRects(123, 40)) !== JSON.stringify(drawRects(99, 40)),
        'and 123 is not mis-clamped to 99')
    // A single-digit score and a two-digit score both center (layout never shifts)
    ok(drawRects(0, 40).length > 0 && drawRects(9, 40).length > 0, '0 and 9 draw')
    // #7326 — the machine's scoreboard band: the 1972 circuit drew ONE
    // centered pair of faces at the top of the tube. The pair must center on
    // the table, keep the fixed band air, stay in the middle (the first cut's
    // quarters were two corner footnotes), and scoreWidth must equal what
    // drawBlockScore actually fills.
    const BW = [512, 600, 242] // desktop cabinet, wide cabinet, phone-width table
    for (const w of BW) for (const h of [83, 40]) for (const [nL, nR] of [[1, 3], [0, 0], [12, 9]]) {
        const band = scorePairCx(nL, nR, h, w)
        const wl = scoreWidth(nL, h), wr = scoreWidth(nR, h)
        // The PAIR's extent centers (face centers alone are asymmetric when
        // the two scores have different digit counts).
        const centered = Math.abs((band.left - wl / 2 + band.right + wr / 2) / 2 - w / 2) <= 1
        const ordered = band.right - band.left >= (wl + wr) / 2 // faces never overlap
        ok(centered && ordered,
            `the score band is one centered pair (${w}x${h}, ${nL}-${nR})`,
            `left ${band.left} right ${band.right} of ${w}`)
    }
    // Non-vacuity against the first cut's quarters: a single-digit face must
    // sit mid-table, not at w/4 and 3w/4. (A two-digit score on the 242px
    // phone table legitimately spans most of the width — centered+ordered
    // above is the law there, not the quarter split.)
    for (const w of BW) {
        const band = scorePairCx(1, 3, 83, w)
        ok(band.left > w * 0.3 && band.right < w * 0.7,
            `single-digit faces sit mid-table, not in the quarters (${w})`,
            `left ${band.left} right ${band.right} of ${w}`)
    }
    const layout = (n, h) => {
        const s = String(((Math.round(n) % 100) + 100) % 100)
        const gap = Math.round(h * 0.18)
        return [...s].reduce((a, d) => a + digitRects(Number(d), h).w, 0) + gap * (s.length - 1)
    }
    ok(layout(12, 44) === scoreWidth(12, 44) && layout(3, 83) === scoreWidth(3, 83)
        && layout(0, 40) === scoreWidth(0, 40),
        'scoreWidth equals the digit layout arithmetic (draw never drifts from the face width)')
    ok(/scorePairCx\(/.test(idx), 'the live score draws as the centered band (#7326)')
    ok(/drawBlockTitle\(/.test(idx) && /titleFit\(/.test(idx), 'the attract title is a fitted block word-mark')
}

// ------------------------------------------------------------------- range ----
// #3565 — the selectable max-score knob (a FEATURE, not a restoration: the
// 1972 RANGE switch was the Easy/Difficult speed control, already restored
// by #3502's tiers; the b16 play-to-quit ruling stands as the FREE default).
// Proves: FREE never caps (the b16 default replays uncapped), a chosen target
// binds in the SHIPPED physics — sweeps end at EXACTLY N with the honest
// winner — and the terminal point never re-serves (no dead ball, no dice
// burned on it). Plus the classic ladder and the shell wiring: ↑/↓ cycle the
// dial, the ?range= pin, the FIRST TO line on the card, the win sting.
console.log('range: the selectable max-score knob (#3565)')
{
    const mk = (sd, range) => {
        const rand = seedRng(sd)
        const gs = {
            ball: { x: 0, y: 0, dx: BASE_SPEED, dy: BASE_SPEED },
            left: { y: 0, score: 0 }, right: { y: 0, score: 0 },
            width: 600, height: 800, over: false, watching: true, rand, range,
        }
        gs.ball = serveBall(rand, 600, 800)
        gs.left.y = gs.right.y = (800 - PADDLE_HEIGHT) / 2
        return gs
    }
    const sweep = (target, seeds) => {
        let badEnd = 0, con = 0, deadServe = 0, worstT = 0
        for (let s = 1; s <= seeds; s++) {
            const gs = mk(s * 7919 + 13, target)
            let t = 0, ev = null
            while (!gs.over && t < 60 * 600) { ev = tickPong(gs, null); t++ }
            if (t >= 60 * 600) { badEnd++; continue }
            if (!(gs.left.score === target && gs.right.score < target && ev?.winner === 1)) badEnd++
            if (gs.ball.x > 0 && gs.ball.x < gs.width) deadServe++ // the win point must not re-serve
            con += gs.right.score
            if (t > worstT) worstT = t
        }
        return { wins: seeds - badEnd, con, deadServe, worstT }
    }
    ok(RANGES.join(',') === 'FREE,1,3,5,7,9', 'the ladder is FREE · 1 · 3 · 5 · 7 · 9 (the classic dial steps)', RANGES.join(','))
    const r3 = sweep(3, 40)
    ok(r3.wins === 40 && r3.deadServe === 0, 'range 3: the driver wins ALL 40 seeds, every match ending at exactly 3, never a dead serve', `wins ${r3.wins}, dead ${r3.deadServe}`)
    ok(r3.con === 3, 'the range-3 sweep concedes exactly the measured 3 points (#9014 re-pin — was 5 with the tunnel wound live)', `${r3.con}`)
    ok(r3.worstT < 60 * 600, 'no range-3 match runs out the hour cap', `${r3.worstT}t`)
    const r1 = sweep(1, 20)
    ok(r1.wins === 20 && r1.deadServe === 0, 'range 1: the very first point ends the match honestly (20 seeds)', `wins ${r1.wins}, dead ${r1.deadServe}`)
    const r5 = sweep(5, 12)
    ok(r5.wins === 12 && r5.deadServe === 0, 'range 5 terminates honestly too (the driver still owns the table)', `wins ${r5.wins}/12`)
    ok(r5.con === 3, 'the range-5 sweep concedes exactly the measured 3 points (#9014 re-pin — was 5 with the tunnel wound live)', `${r5.con}`)
    const r7 = sweep(7, 60)
    ok(r7.wins === 60 && r7.deadServe === 0, 'range 7: the driver wins ALL 60 seeds, every match ending at exactly 7', `wins ${r7.wins}, dead ${r7.deadServe}`)
    ok(r7.con === 24, 'the range-7 sweep concedes exactly the measured 24 points (#9014 re-pin — was 31 with the tunnel wound live)', `${r7.con}`)
    ok(r7.worstT < 60 * 600, 'no range-7 match runs out the hour cap', `${r7.worstT}t`)
    const r9 = sweep(9, 60)
    ok(r9.wins === 60 && r9.deadServe === 0, 'range 9: the driver wins ALL 60 seeds, every match ending at exactly 9', `wins ${r9.wins}, dead ${r9.deadServe}`)
    ok(r9.con === 36, 'the range-9 sweep concedes exactly the measured 36 points (#9014 re-pin — was 44 with the tunnel wound live)', `${r9.con}`)
    ok(r9.worstT < 60 * 600, 'no range-9 match runs out the hour cap', `${r9.worstT}t`)
    const one = (sd, r) => { const gs = mk(sd, r); let t = 0; while (!gs.over && t < 60 * 600) { tickPong(gs, null); t++ } return `${gs.left.score}-${gs.right.score}@${t}` }
    ok(one(888888, 3) === one(888888, 3), 'seed + range replay bit-identical')
    {
        const gs = mk(17, null)
        let t = 0
        while (t < 4000) { tickPong(gs, null); t++ }
        ok(!gs.over && gs.left.score >= 3, 'FREE is no cap: 4000 ticks uncapped, the match rolls on (b16 default untouched)', `${gs.left.score}-${gs.right.score}`)
    }
    {
        const a = mk(17, undefined), b = mk(17, undefined)
        let t = 0
        while (t < 1500) { tickPong(a, null); tickPong(b, null); t++ }
        ok(!a.over && a.left.score === b.left.score && a.right.score === b.right.score,
            'a gs without range behaves exactly like the pre-#3565 table')
    }
    {
        const idx = readFileSync('src/games/Pong/index.jsx', 'utf8')
        ok(/e\.code === 'ArrowUp' \|\| e\.code === 'ArrowDown'/.test(idx) && /cycleRange\(e\.code === 'ArrowUp' \? 1 : -1\)/.test(idx),
            'attract: UP/DOWN turn the RANGE dial')
        ok(/get\('range'\)/.test(idx), 'the ?range= pin reaches the dial')
        ok(/RANGES\[rangeIdx\]/.test(idx), 'the attract dial shows the pick in force')
        ok(/FIRST TO \$\{state\.range\}/.test(idx), 'the over card names the contract it played (FIRST TO N)')
        ok(/sfx\('win'/.test(idx), 'the cap win rings its own sting (distinct from the quit saw)')
        ok(/className="pong-range-zone"/.test(idx) && /cycleRangeRef\.current\(1\)/.test(idx),
            'the RANGE dial answers a thumb, not just the keyboard')
        ok(/range: String\(RANGES\[rangeIdx\]\)/.test(idx), 'the QA report and probes carry the range (string-stable)')
        // #3584 — the dial bands are columns under their labels; the field
        // centre (x=50%) must reach the canvas so any tap starts (#430 law).
        // Half-width zones meeting at 50% swallowed the centre tap and the
        // nightly tapstartcheck went red.
        const zoneEdges = (cls) => {
            const m = idx.match(new RegExp(`className="${cls}"[\\s\\S]{0,1400}?style=\\{\\{([^}]+)\\}\\}`))
            if (!m) return null
            const g = (k) => { const mm = m[1].match(new RegExp(`${k}: '(\\d+(?:\\.\\d+)?)%'`)); return mm ? parseFloat(mm[1]) : null }
            const l = g('left'), w = g('width')
            return l === null || w === null ? null : { l, r: l + w }
        }
        const pz = zoneEdges('pong-pick-zone'), rz = zoneEdges('pong-range-zone')
        ok(pz && rz && pz.r <= 48 && rz.l >= 52,
            '#3584: both dial zones leave the centre column open (pick right edge ≤48%, range left edge ≥52%)',
            JSON.stringify({ pz, rz }))
        ok(pz && rz && pz.l <= 20 && pz.r >= 36 && rz.l <= 64 && rz.r >= 80,
            '#3584: the zones still cover their dial columns (labels at 28%/72% stay tappable)',
            JSON.stringify({ pz, rz }))
        // #3576 polish pins — the chip, the flash beat, and the detent pip
        // must not be gutted in the shell.
        ok(/flashTicks/.test(idx) && /flashSide/.test(idx),
            'the cap beat is wired (flashTicks countdown + conceded-side flashSide)')
        ok(/FIRST TO \$\{state\.range\}/.test(idx) && /drawBlockScore\(ctx, state\.width \/ 2, 12 \+ scoreH \+ 18, state\.range, 22, '#ffd23f'\)/.test(idx),
            'the target chip renders during play (block-face N under the band)')
        ok(/sfx\('detent', detentVoice\(\)\)/.test(idx),
            'the RANGE dial answers a turn with a detent pip')
    }
}

// -------------------------------------------------- the comet law (#12378) ----
console.log('trail (the phosphor comet)')
{
    const gap = (t) => {
        let m = 0
        for (let i = 1; i < t.length; i++) m = Math.max(m, Math.hypot(t[i].x - t[i - 1].x, t[i].y - t[i - 1].y))
        return m
    }
    // The measured fastest phases of the longest rallies (12 seeds per tier,
    // watch-step left vs the tier tracker): HARD |dx| 41.6, TWO+driver 39.6,
    // NORMAL tops out at 18.1. The comet must stay CONNECTED at all of them —
    // the wound was a 30 px step dropping the whole trail mid-rally.
    for (const [step, label] of [[41.6, 'HARD measured max'], [39.6, 'TWO measured max'], [45, 'defensive ceiling']]) {
        const t = []
        pushTrail(t, 100, 100)
        pushTrail(t, 100 + step, 100 + step * 0.05)
        ok(gap(t) <= TRAIL_STEP + 1e-9 && t[t.length - 1].x === 100 + step && t[t.length - 1].y === 100 + step * 0.05,
            `a ${step} px step keeps the comet connected and head-exact (${label})`, `maxGap ${gap(t).toFixed(2)}`)
    }
    {
        // a slow step is the motion itself — resampling it would thicken the comet
        const t = []
        pushTrail(t, 100, 100)
        pushTrail(t, 105, 100)
        pushTrail(t, 110, 100)
        ok(t.length === 3 && gap(t) === 5, 'a 5 px step is not subdivided (spacing is the motion)')
    }
    {
        const t = []
        pushTrail(t, 100, 100)
        pushTrail(t, 100.4, 100.2)
        ok(t.length === 1, `a held ball drops the trail (#11622 fusion law, <${TRAIL_HELD})`)
    }
    {
        const t = []
        pushTrail(t, 100, 100)
        pushTrail(t, 400, 400)
        ok(t.length === 1 && TRAIL_TELEPORT < 500, `a teleport drops the trail (serve/reset never smear, >${TRAIL_TELEPORT})`)
    }
    {
        const t = []
        for (let i = 0; i < 30; i++) pushTrail(t, 100 + i * 5, 100)
        ok(t.length === TRAIL_MAX, `the comet caps at ${TRAIL_MAX} samples`)
    }
    {
        const idx = readFileSync('src/games/Pong/index.jsx', 'utf8')
        ok(/pushTrail\(ballTrail, bx, by\)/.test(idx), 'the draw rides the trail law (pushTrail, not an inline threshold)')
        ok(/ballTrail = \[\] \/\/ #12378 — the re-place is a teleport/.test(idx) && /ballTrail = \[\] \/\/ #12378 — the sim re-served/.test(idx),
            'the two teleport sites drop the comet explicitly (resetBall, the scored re-serve)')
    }
}

// ------------------------------------------------ the resize law (#12378) ----
console.log('resize (the table re-stages with the window)')
{
    const idx = readFileSync('src/games/Pong/index.jsx', 'utf8')
    // Pre-fix the resize kept ball/paddles in OLD-table coordinates: a shrink
    // under a right-bound ball scored on the next tick (measured: x=282 of a
    // 516-wide table, narrowed to 276 -> the point moved before the ball did;
    // pongdrive leg 11 rides the real window). The re-stage must be
    // proportional — relative position is the match's own — and the comet
    // (old-coordinate points) must drop.
    ok(/state\.ball\.x \*= fx/.test(idx) && /state\.ball\.y \*= fy/.test(idx),
        'the resize re-stages the ball proportionally (never old-table coordinates)')
    ok(/state\.left\.y = Math\.max\(0, Math\.min\(height - PADDLE_HEIGHT, state\.left\.y \* fy\)\)/.test(idx)
        && /state\.right\.y = Math\.max\(0, Math\.min\(height - PADDLE_HEIGHT, state\.right\.y \* fy\)\)/.test(idx),
        'the resize clamps both paddles into the new table')
    ok(/const oldW = state\.width/.test(idx) && /const oldH = state\.height/.test(idx)
        && /const fx = width \/ oldW/.test(idx) && /const fy = height \/ oldH/.test(idx),
        'the re-stage scales by the table\u2019s own ratio (fx, fy)')
}

// ------------------------------------------------------------------ mutants ----
if (process.argv.includes('--mutant')) {
    console.log('mutants (each MUST die)')
    const I = 'src/games/Pong/index.jsx'
    const S = 'src/games/Pong/sim.js'
    const V = 'src/games/Pong/voice.js'
    const N = 'src/games/Pong/numerals.js'
    const T = 'src/games/Pong/trail.js'
    const MUTANTS = [
        ['comet subdivision gutted (fast steps drop the trail again, #12378)', T,
            'if (moved > TRAIL_STEP) {',
            'if (moved > TRAIL_STEP * 1e6) {'],
        ['teleport drop gutted (a serve smears the table, #12378)', T,
            'if (moved < TRAIL_HELD || moved > TRAIL_TELEPORT) {',
            'if (moved < TRAIL_HELD) {'],
        ['human start ignores ?seed (pin removed)', I,
            `seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)`,
            `seed = Math.floor(Math.random() * 1000000)`],
        ['production report drops the seed', I,
            `tick: tickN, score: state.left.score, done: state.over, seed: seed, opp: state.right.score,`,
            `tick: tickN, score: state.left.score, done: state.over, opp: state.right.score,`],
        ['serve direction leaves the stream', S,
            `dx: (rand() > 0.5 ? 1 : -1) * BASE_SPEED`,
            `dx: (Math.random() > 0.5 ? 1 : -1) * BASE_SPEED`],
        ['restart forgets the scores', I,
            `            state.left.score = 0
            state.right.score = 0
            state.over = false`,
            `            state.over = false`],
        ['the rally stops accelerating (flat 1.00× return)', S,
            `b.dx *= -1.05 // Slight speed up`,
            `b.dx *= -1 // Slight speed up`],
        // b24 driver guttings — each must drop the sweep below its pinned floor
        ['the seat poses: watchStep is never consulted', S,
            `        const act = watchStep(gs)`,
            `        const act = null`],
        ['prediction forgets the walls (straight-line lie)', S,
            `        y += dy
        if ((y <= 0 && dy < 0) || (y + BALL_SIZE >= height && dy > 0)) dy *= -1 // the same guarded flip — replay it exactly or the answer lies
    }`,
            `        y += dy
    }`],
        ['the driver steers to the wrong side of its target', S,
            `        if (act?.down) gs.left.y += PAD_SPEED`,
            `        if (act?.down) gs.left.y -= PAD_SPEED`],
        ['a steer no longer takes the wheel back', I,
            `            if (state.watching && isTakeoverKey(e)) release()`,
            `            if (false && state.watching && isTakeoverKey(e)) release()`],
        // #5471-art strike answer — the light must fade, or every face stays hot.
        ['the strike answer never decays (face stays lit forever)', I,
            `            if (strikeL > 0) strikeL--`,
            `            if (strikeL > 0) strikeL = 0`],
        // #3532 cabinet-law anchors — where the scatter/spin dice used to be.
        // The regressions they guard (re-planted dice, flat/steer-blind returns,
        // ceiling-park, deadlocks) must die with the law pinned.
        ['paddles scatter again after a point', S,
            `        ev.scored = 1 // left conceded`,
            `        ev.scored = 1 // left conceded
        gs.left.y = gs.rand() * (gs.height - PADDLE_HEIGHT)
        gs.right.y = gs.rand() * (gs.height - PADDLE_HEIGHT)`],
        ['deflection ignores strike position (flat returns)', S,
            `    ball.dy += strikeSpin(ball.y, paddleY)`,
            `    ball.dy += 0`],
        ['strike deflection sign-flipped (edges steer the wrong way)', S,
            `    ball.dy += strikeSpin(ball.y, paddleY)`,
            `    ball.dy += -strikeSpin(ball.y, paddleY)`],
        ['the anti-loop floor is gone (deadlock reborn)', S,
            `    if (Math.abs(ball.dy) < DY_MIN) ball.dy = (ball.dy < 0 ? -1 : 1) * DY_MIN`,
            `    // floor removed`],
        ['the wall-flip guard is gone (ceiling-park reborn)', S,
            `    if ((ball.y <= 0 && ball.dy < 0) || (ball.y + BALL_SIZE >= height && ball.dy > 0)) {`,
            `    if (ball.y <= 0 || ball.y + BALL_SIZE >= height) {`],
        ['prediction re-flips inside the wall (unguarded vs physics)', S,
            `        if ((y <= 0 && dy < 0) || (y + BALL_SIZE >= height && dy > 0)) dy *= -1 // the same guarded flip — replay it exactly or the answer lies`,
            `        if (y <= 0 || y + BALL_SIZE >= height) dy *= -1`],
        ['the seat stops aiming (dead-center flat gifts)', S,
            `const AIM_RATIO = 0.75 // fraction of paddle half-height aimed (edge strike)`,
            `const AIM_RATIO = 0 // fraction of paddle half-height aimed (edge strike)`],
        // #3502 tier guttings — each must break a pinned tiers gate.
        ['tier select is dead: every pick runs the NORMAL table', S,
            `export const cpuTier = (diff) => CPU_TIERS[diff] || CPU_TIERS.NORMAL`,
            `export const cpuTier = () => CPU_TIERS.NORMAL`],
        ['the Easy RANGE ceiling never clamps', S,
            `        b.dx *= -1.05 // Slight speed up
        if (Math.abs(b.dx) > tier.cap) b.dx = Math.sign(b.dx) * tier.cap // Easy RANGE ceiling (#3502)`,
            `        b.dx *= -1.05 // Slight speed up
        if (Math.abs(b.dx) > Infinity) b.dx = Math.sign(b.dx) * tier.cap // Easy RANGE ceiling (#3502)`],
        ['the AUTO switch ignores HUMAN: 2P still runs the machine', S,
            `    if (gs.diff === 'TWO') {`,
            `    if (false && gs.diff === 'TWO') {`],
        ["player two's W key is unplugged", S,
            `        if (input?.up2) gs.right.y -= PAD_SPEED`,
            `        if (input?.up2) gs.right.y -= 0`],
        // #3536 voice/numerals/serve anchors — the widened vocabulary and the
        // block face must die when their law is gutted.
        ['rally pitch ignores the strike (flat ping)', V,
            `    const angle = Math.min(Math.abs(dy), 5)`,
            `    const angle = 0`],
        ['the wall tick outranks the rally ping', V,
            `    return { freq: 170, dur: 0.045, type: 'square', vol: 0.07 }`,
            `    return { freq: 700, dur: 0.045, type: 'square', vol: 0.07 }`],
        ['EASY loses its soft character', V,
            `        type: easy ? 'triangle' : 'square',`,
            `        type: 'square',`],
        ['the score thud is just another ping', V,
            `    return { freq: 98, dur: 0.3, type: 'sawtooth', vol: 0.16, noise: { dur: 0.09, vol: 0.12 } }`,
            `    return { freq: 400, dur: 0.05, type: 'square', vol: 0.1, noise: { dur: 0.09, vol: 0.12 } }`],
        ['the serve flag double-fires (never cleared)', S,
            `        ev.serve = gs.servePending === true
        gs.servePending = false`,
            `        ev.serve = gs.servePending === true`],
        ['the serve never re-arms after a point', S,
            `        gs.servePending = true // new ball in play — its first return is the serve (#3536)
        ev.scored = 1`,
            `        ev.scored = 1`],
        ['the seven-segment map miswires the 1', N,
            `0: 'abcdef', 1: 'bc',`,
            `0: 'abcdef', 1: 'ab',`],
        ['the segment gaps collapse (bars merge)', N,
            `    const half = Math.max(2, mid - t - 2 * g)`,
            `    const half = Math.max(2, mid - g)`],
        // #3565 range anchors — the target must bind EXACTLY, and FREE must
        // stay free: each of these breaks a §range pin.
        ['the RANGE cap never fires (targets ignored)', S,
            `const capHit = (gs, score) => typeof gs.range === 'number' && score >= gs.range`,
            `const capHit = () => false`],
        ['the cap fires one point late (N+1)', S,
            `&& score >= gs.range`,
            `&& score > gs.range`],
        ['FREE is misread as a cap (every point ends it)', S,
            `typeof gs.range === 'number'`,
            `gs.range !== undefined`],
        // #3576 honest-wrap anchor — the clamp-to-99 lie must die here.
        // The anchor carries drawBlockScore's signature line on purpose: the
        // wrap expression lives in TWO functions and replace() hits the FIRST
        // (scoreWidth, line ~46), where a clamp is unobservable — wrap and
        // clamp always agree on the digit count, so the width formula never
        // moves. The drawing function is the only place the lie can show, and
        // the old bare-line anchor pinned the harmless copy (the mutant
        // survived every run since #3576; found by the #9014 scout round's
        // mutant tally, 34/35).
        ['the honest wrap clamps to 99 (score 123 lies)', N,
            `export function drawBlockScore(ctx, cx, y, n, h, color) {
    const s = String(((Math.round(n) % 100) + 100) % 100)`,
            `export function drawBlockScore(ctx, cx, y, n, h, color) {
    const s = String(Math.min(99, Math.max(0, Math.round(n))))`],
        // #9014 tunnel law — gutting either swept fallback brings the
        // band-skip wound back; the tunnel section must redden.
        ['the left swept fallback is removed (aligned paddles phase the return again)', S,
            `if (!ev.hitL && prevX > PADDLE_OFFSET + PADDLE_WIDTH && b.x < PADDLE_OFFSET) {`,
            `if (false && !ev.hitL && prevX > PADDLE_OFFSET + PADDLE_WIDTH && b.x < PADDLE_OFFSET) {`],
        ['the right swept fallback is removed (the mirror skip wound returns)', S,
            `if (!ev.hitR && prevX + BALL_SIZE < gs.width - PADDLE_OFFSET - PADDLE_WIDTH &&`,
            `if (false && !ev.hitR && prevX + BALL_SIZE < gs.width - PADDLE_OFFSET - PADDLE_WIDTH &&`],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { ok(false, `mutant anchor: ${name}`, `missing: ${from}`); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, ['scripts/pongcheck.mjs'], { encoding: 'utf8' })
        if (res.status !== 0) { died++; ok(true, `mutant dies: ${name}`) }
        else { ok(false, `mutant dies: ${name}`, 'child passed despite the bug') }
        pull(file)
    }
    ok(died === MUTANTS.length, `all ${MUTANTS.length} seedpin mutants die`, `${died}/${MUTANTS.length}`)
}

// ------------------------------------------------------------------ mutants ----
if (process.argv.includes('--mutate')) {
    console.log('mutants (each MUST die)')
    const F = 'src/games/Pong/attract.js'
    const MUTANTS = [
        ['attract stacks a second message',
            `        { text: msg, x: w / 2, y: h * 0.42, size: fitSize(msg, w, 15), col: '#9aa4b2', glow: 0 },`,
            `        { text: msg, x: w / 2, y: h * 0.42, size: fitSize(msg, w, 15), col: '#9aa4b2', glow: 0 },
        { text: 'ARROWS MOVE', x: w / 2, y: h * 0.46, size: 12, col: '#9aa4b2', glow: 0 },`],
        ['attract message never cycles',
            `cycleAttract(tick, INFO_MSGS, HOLD)`,
            `INFO_MSGS[0]`],
        ['a line clips the frame edge',
            `size: fitSize(PRESS, w, 18),`,
            `size: 24,`],
        ['the press prompt never blinks',
            `!l.blink || Math.floor(tick / 24) % 2 === 0`,
            `true`],
        ['no dim behind the attract text',
            `export const DIM = 'rgba(0,0,0,0.55)'`,
            `export const DIM = 'rgba(0,0,0,0)'`],
    ]
    let died = 0
    for (const [name, from, to] of MUTANTS) {
        const orig = readFileSync(F, 'utf8')
        if (!orig.includes(from)) { ok(false, `mutant anchor: ${name}`, `missing: ${from}`); continue }
        plant(F, orig.replace(from, to))
        const res = spawnSync(process.execPath, ['scripts/pongcheck.mjs'], { encoding: 'utf8' })
        if (res.status !== 0) { died++; ok(true, `mutant dies: ${name}`) }
        else { ok(false, `mutant dies: ${name}`, 'child passed despite the bug') }
        pull(F)
    }
    ok(died === MUTANTS.length, `all ${MUTANTS.length} attract mutants die`, `${died}/${MUTANTS.length}`)
}

// ------------------------------------------------- #5471-art strike answer ----
// The rally needs an impact the eye can see: the face that takes the ball
// lights white-hot for 10 ticks with a halo, and throws six two-pixel sparks
// off the contact edge. Source-pinned (this check is Node-only): the paddle
// geometry, the physics and the strike law must NOT move — only the answer.
console.log('strike: the impact answer (#5471)')
{
    const src = readFileSync('src/games/Pong/index.jsx', 'utf8')
    ok(/if \(ev\.hitL\) \{ strikeL = 10; spawnSparks\(state\.ball\.x \+ 8, state\.ball\.y \+ 4, 1\) \}/.test(src) &&
        /if \(ev\.hitR\) \{ strikeR = 10; spawnSparks\(state\.ball\.x, state\.ball\.y \+ 4, -1\) \}/.test(src),
        'both faces answer a hit: a 10-tick light plus sparks at the contact point')
    ok(/if \(strikeL > 0\) strikeL--/.test(src) && /if \(strikeR > 0\) strikeR--/.test(src),
        'the strike windows decay on their own clock in update()')
    ok(/strikeL = 0\s*\n\s*strikeR = 0\s*\n\s*sparks = \[\]/.test(src),
        'startRun clears the strike state')
    ok(/const spawnSparks = \(x, y, dir\) => \{[\s\S]{0,400}?hashRnd\(i\)/.test(src) &&
        !/spawnSparks[\s\S]{0,400}?Math\.random/.test(src),
        'the sparks roll off the tick-seeded hash — the two serve dice stay the only dice')
    ok(/sparks\.length > 48/.test(src) && /s\.vy \+= 0\.06/.test(src),
        'the spark burst is capped and falls under a whisper of gravity')
    ok(/createLinearGradient\(x, 0, x \+ 10, 0\)/.test(src),
        'the paddle face carries a horizontal bevel across its 10 px column')
    ok(/drawPaddle\(20, state\.left\.y, strikeL, true\)/.test(src) &&
        /drawPaddle\(state\.width - 30, state\.right\.y, strikeR, false\)/.test(src),
        'the bevel replaced the flat bars WITHOUT moving a pixel of geometry (x=20 / width-30)')
    ok(!/ctx\.fillRect\(20, state\.left\.y, 10, PADDLE_HEIGHT\)/.test(src),
        'the flat white bar is gone')
    ok(/strike: \(\) => \(\{ l: strikeL, r: strikeR, sparks: sparks\.length \}\)/.test(src),
        'the DEV probe exposes the strike answer')
}

console.log(`\n${passes} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)
