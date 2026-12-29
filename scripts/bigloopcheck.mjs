// bigloopcheck — THE BIG LOOP (#7421, slice 1: RING ONE "THE RUSH") audited in
// plain Node, no browser.
//
// The contract: sim.js is pure (deterministic ticks, the layout salts from the
// seed, every attack a pure function of tick + position, no DOM), so the rail
// laws, the loop turn, the ring economy, the damage/respawn law and the
// winnability proof are all provable offline against the SAME code the tab
// runs. Expectations are LITERAL numbers or first-principles derivations — a
// check that imports the number it audits cannot see the number change. The
// planner is the proof of winnability: it flies the whole game headless, three
// seeds, and must take every ring and kill THE LONG three times. Enemy fire is
// committed straight lines, so a bullet's velocity is watched tick after tick:
// it may never change, and the boss's radial burst must sit on its unit circle.

import {
    makeRun, tickBigLoop, stateHash, zoneEvents, rollAt, loopYAt,
    bossHead, bossSegment, bossPath, ZONES, STEER,
    VIEW_W, VIEW_H, X_LIMIT, Y_MIN, Y_MAX, FLY_SPEED, FIRE_EVERY, MAX_BULLETS, INVULN_TICKS,
    SPREAD_TICKS, SPREAD_VX, CONTINUES, CONT_WINDOW, HORIZON_Y, BURST_TICKS, BURST_SHAKE_DECAY,
    CAM_HEIGHT,
} from '../src/games/BigLoop/sim.js'
import { plan } from '../src/games/BigLoop/planner.js'
import { MESSAGES, PRESS } from '../src/games/BigLoop/attract.js'
import { RING_SHAPES, drawSky, PALETTES, drawKillBursts, killShake, RIBBON_HW, CAM_X_FOLLOW, RIDER_PX } from '../src/games/BigLoop/art.js'
import * as SFX from '../src/games/BigLoop/sounds.js'
import { bedFor, BEDS } from '../src/games/BigLoop/music.js'
import { MUSIC } from '../src/utils/AudioController.js'
import { Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('bigloopcheck')

// ---- literal constants (the rules, not the constants) ---------------------
r.check('the frame is 320x224', VIEW_W === 320 && VIEW_H === 224, `${VIEW_W}x${VIEW_H}`)
r.check('steering is ax 11, ay 8, damp 0.82', STEER.ax === 11 && STEER.ay === 8 && STEER.damp === 0.82, JSON.stringify(STEER))
r.check('base flight is 16 u/s, fire every 8 ticks, 14 shots in the air', FLY_SPEED === 16 && FIRE_EVERY === 8 && MAX_BULLETS === 14, `${FLY_SPEED}/${FIRE_EVERY}/${MAX_BULLETS}`)
r.check('respawn invulnerability is 96 ticks', INVULN_TICKS === 96, String(INVULN_TICKS))
r.check('the orb\'s gift is 12 s (720 ticks) of 3-way fire, wings at ±2.2 u/s', SPREAD_TICKS === 720 && SPREAD_VX === 2.2, `${SPREAD_TICKS}/${SPREAD_VX}`)
r.check('the strafe field is x±12, y 1.2..9', X_LIMIT === 12 && Y_MIN === 1.2 && Y_MAX === 9, `${X_LIMIT} ${Y_MIN}..${Y_MAX}`)

// ---- the zone table: three rings, one serpent each -------------------------
{
    const names = ZONES.map((z) => z.name).join(',')
    r.check('there are three rings, named RING ONE/TWO/THREE', ZONES.length === 3 && names === 'RING ONE,RING TWO,RING THREE', names)
    r.check('rings run 2400/2800/3200 at speeds 16/18/20',
        ZONES.map((z) => z.len).join() === '2400,2800,3200' && ZONES.map((z) => z.speed).join() === '16,18,20',
        ZONES.map((z) => `${z.len}@${z.speed}`).join(' '))
    r.check('every ring ends with THE LONG', ZONES.every((z) => z.boss === 'THE LONG'), ZONES.map((z) => z.boss).join())
    r.check('loop spans: 1 in ring one, 2 in ring two, 3 in ring three',
        ZONES[0].loops.length === 1 && ZONES[1].loops.length === 2 && ZONES[2].loops.length === 3,
        ZONES.map((z) => z.loops.length).join('/'))
}

// ---- the loop beats are real turns, not detours ----------------------------
{
    // First principles: a span of L units at speed v takes L/v seconds; the
    // apex ease bleeds at most 30% of speed, so the beat cannot exceed
    // L/(0.7v) with slack. Every span must land in that band — a "loop" that
    // takes 10s is a detour, not a beat.
    let allIn = true
    const out = []
    for (const z of ZONES) {
        for (const [, span] of z.loops) {
            const base = span / z.speed
            const cap = span / (0.7 * z.speed) * 1.08
            if (base < 1.8 || cap > 3.6) { allIn = false; out.push(`${z.name}:${span}`) }
        }
    }
    r.check('every loop span is a 2–3 second beat', allIn, out.join(' ') || 'all in band')
}
{
    // The roll profile: a FULL turn, eased at the apex, zero at both ends.
    r.check('roll is 0 at entry and 2π at exit', Math.abs(rollAt(0)) < 1e-12 && Math.abs(rollAt(1) - Math.PI * 2) < 1e-12, `${rollAt(0)} ${rollAt(1)}`)
    r.check('the apex hangs at π (halfway round)', Math.abs(rollAt(0.5) - Math.PI) < 1e-12, String(rollAt(0.5)))
    let mono = true
    let prev = -1
    for (let i = 0; i <= 200; i++) {
        const v = rollAt(i / 200)
        if (v <= prev) mono = false
        prev = v
    }
    r.check('the roll turns monotonically — no back-spin', mono)
    r.check('the loop lifts the camera 0 → 2 → 0', loopYAt(0) === 0 && Math.abs(loopYAt(0.5) - 2) < 1e-12 && loopYAt(1) === 0, `${loopYAt(0)} ${loopYAt(0.5)} ${loopYAt(1)}`)
}

// ---- the steering law: a full-field sweep in half a second ------------------
{
    // Derived from the PINNED constants (11, 0.82), not from the import:
    // steady state v∞ = ax/60/(1-damp) = 11/(60*0.18) ≈ 1.0185 u/tick.
    const vInf = 11 / (60 * (1 - 0.82))
    r.check('lateral steady state is ~1.02 u/tick', Math.abs(vInf - 1.0185) < 0.001, vInf.toFixed(4))
    // Simulate the REAL dynamics from rest at x=-12: how long to cross?
    let x = -X_LIMIT, v = 0, ticks = 0
    while (x < X_LIMIT && ticks < 200) {
        v = v * STEER.damp + STEER.ax / 60
        x += v
        ticks++
    }
    r.check('a full-field sweep (24 units) takes under 35 ticks', x >= X_LIMIT && ticks <= 35, `${ticks} ticks`)
}

// ---- winnability: the planner takes the whole game, three seeds -------------
function flyWholeGame(seed) {
    const st = makeRun(0, seed)
    st.phase = 'rail'
    let maxRoll = 0, bossFights = 0, bossKills = 0, prevPhase = 'rail'
    const bulletV = new Map()
    let radialSeen = 0, radialOK = true, straightViolations = 0
    for (let i = 0; i < 60 * 900; i++) {
        tickBigLoop(st, plan(st))
        if (st.roll > maxRoll) maxRoll = st.roll
        if (st.phase === 'boss' && prevPhase !== 'boss') bossFights++
        if (prevPhase === 'boss' && st.phase !== 'boss' && st.boss && st.boss.hp <= 0) bossKills++
        for (const eb of st.ebullets) {
            const seen = bulletV.get(eb)
            if (!seen) bulletV.set(eb, { vx: eb.vx, vy: eb.vy })
            else if (seen.vx !== eb.vx || seen.vy !== eb.vy) straightViolations++
            if (eb.radial) {
                radialSeen++
                const u = (eb.vx / 0.22) ** 2 + (eb.vy / 0.16) ** 2
                if (Math.abs(u - 1) > 1e-9) radialOK = false
            }
        }
        prevPhase = st.phase
        if (st.phase === 'won' || st.phase === 'gameover') break
    }
    return { st, maxRoll, bossFights, bossKills, radialSeen, radialOK, straightViolations }
}

let radialTotal = 0, radialAllOK = true, straightTotal = 0
for (const seed of [0, 7, 9]) {
    const f = flyWholeGame(seed)
    r.check(`seed ${seed}: the planner wins the whole game`, f.st.phase === 'won', `${f.st.phase} t=${f.st.t} lives=${f.st.lives} score=${f.st.score}`)
    r.check(`seed ${seed}: every loop is turned a FULL 2π`, f.maxRoll > 6.28 && f.maxRoll <= Math.PI * 2 + 1e-9, f.maxRoll.toFixed(4))
    r.check(`seed ${seed}: THE LONG is fought exactly 3 times and dies 3 times`, f.bossFights === 3 && f.bossKills === 3, `fights=${f.bossFights} kills=${f.bossKills}`)
    r.check(`seed ${seed}: the rider survives (lives > 0 at the win)`, f.st.lives > 0, `lives=${f.st.lives}`)
    radialTotal += f.radialSeen
    radialAllOK = radialAllOK && f.radialOK
    straightTotal += f.straightViolations
}
r.check('the boss radial burst fires and sits on its unit circle', radialTotal > 0 && radialAllOK, `${radialTotal} radial bullets`)
r.check('enemy fire is committed straight lines — no velocity ever changes', straightTotal === 0, `${straightTotal} violations`)

// ---- determinism: same seed, same world, hash for hash ----------------------
{
    const runTo = (seed, until) => {
        const st = makeRun(0, seed)
        st.phase = 'rail'
        for (let i = 0; i < until; i++) {
            tickBigLoop(st, plan(st))
            if (st.phase === 'won' || st.phase === 'gameover') break
        }
        return stateHash(st)
    }
    r.check('seed 7 hashes identically at tick 5000 across runs', runTo(7, 5000) === runTo(7, 5000))
    r.check('seed 7 hashes identically at the end across runs', runTo(7, 60 * 900) === runTo(7, 60 * 900))
}

// ---- the layout salts from the seed; the attacks never do --------------------
{
    const a = JSON.stringify(zoneEvents(0, 0))
    const b = JSON.stringify(zoneEvents(0, 9))
    const c = JSON.stringify(zoneEvents(0, 7))
    r.check('a different seed flies a different rail', a !== b && a !== c)
    r.check('the same seed flies the same rail twice', a === JSON.stringify(zoneEvents(0, 0)))
    r.check('stateHash carries the seed', stateHash(makeRun(0, 1)) !== stateHash(makeRun(0, 2)))
    // The seed (and score, lives, global tick) survive the zone hop.
    const st = makeRun(0, 42)
    Object.assign(st, { phase: 'clear', clearT: 1, score: 1234, lives: 2, t: 777 })
    tickBigLoop(st, { x: 0, y: 0, shoot: false })
    r.check('the zone hop keeps seed, score, lives and the global tick',
        st.seed === 42 && st.score === 1234 && st.lives === 2 && st.t > 700 && st.zoneIdx === 1 && st.phase === 'rail',
        `seed=${st.seed} score=${st.score} lives=${st.lives} t=${st.t} zone=${st.zoneIdx}`)
}
{
    // Purity by source scan: no wall-clock, no wall-random anywhere in the sim
    // or the brain — every attack is a function of (tick, position).
    const simSrc = readFileSync(new URL('../src/games/BigLoop/sim.js', import.meta.url), 'utf8')
    const planSrc = readFileSync(new URL('../src/games/BigLoop/planner.js', import.meta.url), 'utf8')
    r.check('sim.js and planner.js contain no Math.random / Date.now / performance.now',
        !/Math\.random|Date\.now|performance\.now/.test(simSrc) && !/Math\.random|Date\.now|performance\.now/.test(planSrc))
}

// ---- the serpent is a pure function of its own tick --------------------------
{
    const st = makeRun(0, 0)
    st.phase = 'boss'
    // The head's x/y ARE the Lissajous at its own tick (set by tickBigLoop);
    // plant them so segment 0 — the same formula at the same tick — can be
    // compared against a settled head.
    const B = { hp: 30, max: 60, t: 50, x: Math.sin(50 * 0.021) * 7, y: 4 + Math.sin(50 * 0.033 + 1.3) * 2.5 }
    st.boss = B
    const h1 = bossHead(st)
    const h2 = bossHead(st)
    r.check('the head is pure: same tick, same place', h1.x === h2.x && h1.y === h2.y && h1.z === h2.z)
    r.check('the head breathes between z 26 and 42', h1.z >= 26 && h1.z <= 42, String(h1.z.toFixed(2)))
    const s0 = bossSegment(st, 0)
    r.check('segment 0 IS the head', Math.abs(s0.x - h1.x) < 1e-12 && Math.abs(s0.y - h1.y) < 1e-12 && Math.abs(s0.z - h1.z) < 1e-12)
    const s1 = bossSegment(st, 1)
    r.check('the body always trails the head in depth', s1.z > h1.z, `seg=${s1.z.toFixed(1)} head=${h1.z.toFixed(1)}`)
    r.check('a young serpent has no tail yet', bossSegment({ boss: { t: 3 } }, 5) === null)
}
{
    // #7599 gap 2: each ring's THE LONG flies its own path. Sampled as pure
    // functions of (tick, zone): RING ONE must still be the slice-1 Lissajous
    // (the block above plants it literally), and no two rings may share a
    // flight position at the same tick — the fights are not palette swaps.
    r.check('RING ONE keeps the slice-1 Lissajous path',
        [13, 97, 400].every((t) => {
            const p = bossPath(t, 0)
            return Math.abs(p.x - Math.sin(t * 0.021) * 7) < 1e-12 &&
                Math.abs(p.y - (4 + Math.sin(t * 0.033 + 1.3) * 2.5)) < 1e-12
        }))
    let distinct = true
    for (const t of [0, 37, 97, 260, 511]) {
        const keys = [0, 1, 2].map((zi) => { const p = bossPath(t, zi); return `${p.x},${p.y}` })
        if (new Set(keys).size !== 3) distinct = false
    }
    r.check('the three serpents fly different paths — no ring is a palette swap', distinct)
    let bounded = true
    for (let t = 0; t < 600; t++) {
        for (const zi of [0, 1, 2]) {
            const p = bossPath(t, zi)
            if (Math.abs(p.x) > X_LIMIT || p.y < Y_MIN || p.y > Y_MAX) bounded = false
        }
    }
    r.check('every serpent path stays on the field (|x| ≤ 12, y in 1.2..9)', bounded)
}
{
    // The cadences, behaviorally: an isolated boss fight per zone, 600 ticks,
    // counting the volleys the schedule drops. First principles — B.t starts
    // at 1 after the first tick and reaches 600 on the last, so a fan "every
    // N" lands floor(600/N)+[600%N==0] times: ONE 150/260 → 4 fans × 5 +
    // 2 bursts × 12; TWO 110/240 → 5 × 3 + 2 × 10; THREE 190/240 → 3 × 2 + 2 × 16.
    const flyBoss = (zoneIdx) => {
        const st = makeRun(0, 0)
        st.phase = 'boss'
        st.zoneIdx = zoneIdx
        st.boss = { hp: 999, max: 999, t: 0, x: 0, y: 0 }
        st.invuln = 99999
        const seen = new Set()
        let fanShots = 0, fanVolleys = 0, radial = 0
        for (let i = 0; i < 600; i++) {
            tickBigLoop(st, { x: 0, y: 0, shoot: false })
            let newFan = 0
            for (const eb of st.ebullets) {
                if (seen.has(eb)) continue
                seen.add(eb)
                if (eb.radial) radial++
                else { fanShots++; newFan++ }
            }
            if (newFan > 0) fanVolleys++
        }
        return { fanShots, fanVolleys, radial }
    }
    const b0 = flyBoss(0), b1 = flyBoss(1), b2 = flyBoss(2)
    r.check('RING ONE drops 4 five-shot fans (150) and 2 twelve-shot bursts (260) in 600 ticks',
        b0.fanVolleys === 4 && b0.fanShots === 20 && b0.radial === 24, JSON.stringify(b0))
    r.check('RING TWO fans faster and thinner: 5 three-shot fans (110), 2 ten-shot bursts (240)',
        b1.fanVolleys === 5 && b1.fanShots === 15 && b1.radial === 20, JSON.stringify(b1))
    r.check('RING THREE fans slow and heavy: 3 two-shot pincers (190), 2 sixteen-shot bursts (240)',
        b2.fanVolleys === 3 && b2.fanShots === 6 && b2.radial === 32, JSON.stringify(b2))
}

// ---- the enrage announce (#7711): the crossing below 40% hp is spoken --------
// THE LONG's cadence tightens ×0.62 under 40% hp; before this the player learned
// it only by dying differently. The latch must fire exactly on the crossing
// tick, exactly once, and the cadence pin above (hp 999) must be untouched by
// it — the announce is render/audio + a latched flag, nothing else.
{
    const fight = (hp) => {
        const st = makeRun(0, 0)
        st.phase = 'boss'
        st.boss = { hp, max: 60, t: 0, x: 0, y: 4, enraged: false }
        st.invuln = 99999
        return st
    }
    const tick = (st) => tickBigLoop(st, { x: 0, y: 0, shoot: false })

    // above the threshold: silence
    const warm = fight(25) // 25 ≥ 60×0.4 = 24
    tick(warm)
    r.check('above 40% hp the serpent is quiet — no latch, no announce',
        warm.boss.enraged === false && warm.enrageSfx === 0 && warm.enrageFlash === 0 && warm.msg !== 'THE LONG ENRAGES',
        `enraged=${warm.boss.enraged} sfx=${warm.enrageSfx}`)

    // the crossing tick: banner + voice edge + flash window, all at once
    const cross = fight(23) // 23 < 24
    tick(cross)
    r.check('the crossing below 40% hp announces — banner, voice edge, flash window (#7711)',
        cross.boss.enraged === true && cross.msg === 'THE LONG ENRAGES' && cross.msgT === 90 &&
        cross.enrageSfx === 14 && cross.enrageFlash === 18,
        `enraged=${cross.boss.enraged} msg=${cross.msg} sfx=${cross.enrageSfx} flash=${cross.enrageFlash}`)

    // one-shot: the timers decay and never re-arm, the flag stays latched
    for (let i = 0; i < 30; i++) tick(cross)
    r.check('the enrage announce is one-shot — timers decay, the flag stays latched (#7711)',
        cross.enrageSfx === 0 && cross.enrageFlash === 0 && cross.boss.enraged === true,
        `sfx=${cross.enrageSfx} flash=${cross.enrageFlash} enraged=${cross.boss.enraged}`)

    // the killing blow is not an enrage: hp 0 skips the latch and clears the ring
    const slay = fight(0)
    tick(slay)
    r.check('the killing blow skips the announce — a dead serpent does not enrage (#7711)',
        slay.boss.enraged === false && slay.enrageSfx === 0 && slay.phase === 'clear',
        `enraged=${slay.boss.enraged} phase=${slay.phase}`)

    // the cadence really tightens: RING ONE at ×0.62 over the same 600 ticks —
    // fan every round(150×0.62)=93 → 6 volleys × 5; burst every round(260×0.62)=161 → 3 × 12
    const st = makeRun(0, 0)
    st.phase = 'boss'
    st.boss = { hp: 300, max: 999, t: 0, x: 0, y: 4, enraged: false } // 300 < 399.6: enraged from tick 1
    st.invuln = 99999
    const seen = new Set()
    let fanShots = 0, fanVolleys = 0, radial = 0
    for (let i = 0; i < 600; i++) {
        tickBigLoop(st, { x: 0, y: 0, shoot: false })
        let newFan = 0
        for (const eb of st.ebullets) {
            if (seen.has(eb)) continue
            seen.add(eb)
            if (eb.radial) radial++
            else { fanShots++; newFan++ }
        }
        if (newFan > 0) fanVolleys++
    }
    r.check('the enraged cadence tightens ×0.62: 6 five-shot fans (93), 3 twelve-shot bursts (161) in 600 ticks',
        fanVolleys === 6 && fanShots === 30 && radial === 36, JSON.stringify({ fanVolleys, fanShots, radial }))
    r.check('the enraged flight latches once and stays quiet after (#7711)',
        st.boss.enraged === true && st.enrageSfx === 0, `sfx=${st.enrageSfx}`)
}

// ---- the damage law: a static rider dies; respawn is clean --------------------
{
    // Seed 0's first event is a spur (hash01(0) = 0 → r < 0.42) at d=160,
    // x0=-9.6: it homes and fires committed aimed shots. A rider who neither
    // weaves nor fires MUST die — that is what makes the weave the dodge.
    const st = makeRun(0, 0)
    st.phase = 'rail'
    let hitTick = -1
    for (let i = 0; i < 600; i++) {
        tickBigLoop(st, { x: 0, y: 0, shoot: false })
        if (st.lives === 2) { hitTick = i; break }
    }
    r.check('a static rider is killed by committed fire within 600 ticks', hitTick >= 200 && hitTick <= 600, `tick=${hitTick}`)
    r.check('the hit costs a life, drops to dead, and grants 96 ticks', st.lives === 2 && st.phase === 'dead' && st.invuln === INVULN_TICKS, `lives=${st.lives} phase=${st.phase} invuln=${st.invuln}`)
    for (let i = 0; i < 200 && st.phase === 'dead'; i++) tickBigLoop(st, { x: 0, y: 0, shoot: false })
    r.check('respawn: back on the rail at the origin, invulnerable, world cleared',
        st.phase === 'rail' && st.x === 0 && st.y === 3 && st.invuln === INVULN_TICKS && st.ebullets.length === 0,
        `phase=${st.phase} x=${st.x} y=${st.y} invuln=${st.invuln}`)
}

// ---- the continue rule (#7670): the arcade books your fall ---------------------
{
    // the fall: last life, dead beat, window opens
    const fall = (st) => { st.lives = 0; st.phase = 'dead'; st.deadT = 1; tickBigLoop(st, { x: 0, y: 0, shoot: false }) }
    const st = makeRun(0, 0)
    st.phase = 'rail'
    st.score = 4321
    st.t = 5000
    st.spread = 300
    fall(st)
    r.check('the last life falling opens the continue window',
        st.phase === 'gameover' && st.contT === CONT_WINDOW && st.contLeft === CONTINUES,
        `phase=${st.phase} contT=${st.contT} contLeft=${st.contLeft}`)
    tickBigLoop(st, { x: 0, y: 0, shoot: true })
    r.check('FIRE inside the window rides the fallen ring again, score/tick/spread kept',
        st.phase === 'rail' && st.zoneIdx === 0 && st.score === 4321 && st.t >= 5000 &&
        st.spread >= 290 && st.spread <= 300 &&
        st.lives === 3 && st.contLeft === CONTINUES - 1 && st.invuln === INVULN_TICKS && st.d === 0,
        `phase=${st.phase} score=${st.score} t=${st.t} lives=${st.lives} contLeft=${st.contLeft} d=${st.d}`)
    // outside the window the run ends exactly as it always did
    const w = makeRun(0, 0)
    w.phase = 'rail'
    fall(w)
    for (let i = 0; i < CONT_WINDOW + 5; i++) tickBigLoop(w, { x: 0, y: 0, shoot: false })
    r.check('outside the window the run ends exactly as before',
        w.phase === 'gameover' && w.contT === 0 && w.contLeft === CONTINUES,
        `phase=${w.phase} contT=${w.contT} contLeft=${w.contLeft}`)
    // continues are bounded: spend the owed rides, the next fall is final
    const b = makeRun(0, 0)
    b.phase = 'rail'
    for (let k = 0; k < CONTINUES; k++) { fall(b); tickBigLoop(b, { x: 0, y: 0, shoot: true }) }
    r.check('the owed rides spend the continues', b.contLeft === 0 && b.phase === 'rail', `contLeft=${b.contLeft} phase=${b.phase}`)
    fall(b)
    tickBigLoop(b, { x: 0, y: 0, shoot: true })
    r.check('with the continues spent the window buys nothing', b.phase === 'gameover' && b.contLeft === 0, `phase=${b.phase} contLeft=${b.contLeft}`)
    for (let i = 0; i < CONT_WINDOW + 5; i++) tickBigLoop(b, { x: 0, y: 0, shoot: false })
    r.check('a spent run still ends', b.phase === 'gameover' && b.contT === 0, `contT=${b.contT}`)
    r.check('the arcade books two continues in a five-second window', CONTINUES === 2 && CONT_WINDOW === 300, `${CONTINUES}/${CONT_WINDOW}`)
}

// ---- the ring economy: fly through a SKYRING, bank +500 -----------------------
{
    const st = makeRun(0, 0)
    st.phase = 'rail'
    st.invuln = 99999 // isolate the economy from the traffic
    const ring = st.events.find((e) => e.kind === 'ring')
    r.check('the rail carries SKYRINGS', !!ring && ring.kind === 'ring')
    st.d = ring.d - 3
    st.x = ring.x0
    st.y = ring.y0
    let scored = false
    for (let i = 0; i < 60; i++) {
        tickBigLoop(st, { x: 0, y: 0, shoot: false })
        if (st.score >= 500) { scored = true; break }
    }
    r.check('flying through a SKYRING banks exactly +500 with the banner', scored && st.score === 500 && st.msg === 'SKYRING +500', `score=${st.score} msg=${st.msg}`)
}

// ---- the spread orb: the gun opens up for 12 seconds -------------------------
{
    // Seed 0 carries exactly one orb (r ∈ [0.77, 0.85) band): d=418. The orb
    // is a gift, not a target — bullets pass through it, the planner ignores it.
    const ev = zoneEvents(0, 0)
    const orb = ev.find((e) => e.kind === 'orb')
    r.check('the rail carries exactly one spread orb on seed 0', !!orb && ev.filter((e) => e.kind === 'orb').length === 1, orb ? `d=${orb.d}` : 'none')

    // Pickup: fly through the orb's band — spread lands, no score, banner up.
    const st = makeRun(0, 0)
    st.phase = 'rail'
    st.invuln = 99999 // isolate the gift from the traffic
    st.d = orb.d - 0.5
    st.x = orb.x0
    st.y = orb.y0
    tickBigLoop(st, { x: 0, y: 0, shoot: false })
    r.check('flying through the orb grants 720 ticks of spread, the banner, and NO score',
        st.spread === 720 && st.msg === 'SPREAD' && st.orbSfx === 12 && st.score === 0,
        `spread=${st.spread} msg=${st.msg} score=${st.score}`)

    // The volley: three shots, the wings diverging at exactly ±SPREAD_VX.
    tickBigLoop(st, { x: 0, y: 0, shoot: true })
    const vxs = st.bullets.map((b) => b.vx).sort((a, b) => a - b)
    r.check('the spread volley is 3 shots with wings at ±2.2 u/s',
        st.bullets.length === 3 && vxs.join() === '-2.2,0,2.2',
        `n=${st.bullets.length} vx=[${vxs.join()}]`)
    // Same origin: every shot moved by exactly its own velocity this tick, so
    // the pairwise x gap must equal the pairwise vx gap / 60 — the signature
    // of shots born at one point (y and d carry no velocity, so they match).
    const b0 = st.bullets[0]
    const sameOrigin = st.bullets.every((b) => b.y === b0.y && b.d === b0.d &&
        Math.abs((b.x - b0.x) - (b.vx - b0.vx) / 60) < 1e-9)
    r.check('all three volley shots leave from the same point', sameOrigin, '')

    // The cap holds: 13 in the air, one trigger pull adds exactly one shot.
    st.bullets = Array.from({ length: 13 }, () => ({ d: st.d + 100, x: 0, y: 3, vx: 0, vy: 0 }))
    st.fireCd = 0
    tickBigLoop(st, { x: 0, y: 0, shoot: true })
    r.check('the spread volley still respects the 14-shot cap', st.bullets.length === MAX_BULLETS, String(st.bullets.length))

    // Expiry: the gift burns down and the gun closes back to a single shot.
    const st2 = makeRun(0, 0)
    st2.phase = 'rail'
    st2.invuln = 99999
    st2.spread = 1
    tickBigLoop(st2, { x: 0, y: 0, shoot: false })
    r.check('the spread burns down to zero', st2.spread === 0, String(st2.spread))
    st2.fireCd = 0
    tickBigLoop(st2, { x: 0, y: 0, shoot: true })
    r.check('after expiry the gun is a single shot again', st2.bullets.length === 1 && st2.bullets[0].vx === 0, `n=${st2.bullets.length}`)

    // Death strips the gift: the static rider dies (proven law) carrying spread.
    const st3 = makeRun(0, 0)
    st3.phase = 'rail'
    st3.spread = 500
    let died = false
    for (let i = 0; i < 600; i++) {
        tickBigLoop(st3, { x: 0, y: 0, shoot: false })
        if (st3.lives === 2) { died = true; break }
    }
    r.check('death strips the spread with the life', died && st3.spread === 0, `died=${died} spread=${st3.spread}`)

    // The orb is not a target: a bullet parked on it passes straight through.
    const st4 = makeRun(0, 0)
    st4.phase = 'rail'
    st4.invuln = 99999
    st4.d = orb.d - 20
    st4.bullets.push({ d: orb.d - 0.5, x: orb.x0, y: orb.y0, vx: 0, vy: 0 })
    tickBigLoop(st4, { x: 0, y: 0, shoot: false })
    const o4 = st4.events.find((e) => e.kind === 'orb')
    r.check('bullets pass through the orb — it is a gift, not a target',
        st4.bullets.length === 1 && !st4.bullets[0].dead && !o4.taken && !o4.dead,
        `bullets=${st4.bullets.length} taken=${o4.taken}`)

    // The zone hop keeps any spread still burning.
    const st5 = makeRun(0, 42)
    Object.assign(st5, { phase: 'clear', clearT: 1, spread: 300 })
    tickBigLoop(st5, { x: 0, y: 0, shoot: false })
    r.check('the zone hop carries the spread across (300 − 1 tick = 299)', st5.zoneIdx === 1 && st5.spread === 299, `zone=${st5.zoneIdx} spread=${st5.spread}`)

    // stateHash sees the gift: two identical runs differ only in spread.
    const a = makeRun(0, 0)
    const b = makeRun(0, 0)
    b.spread = 100
    r.check('stateHash is sensitive to the spread counter', stateHash(a) !== stateHash(b))
}

// ---- the kill burst (#12351): every kill throws its fragments -----------------
// ART.md rule 5 on the game's most frequent impact. The burst is art-state:
// the sim owns st.kills, the stateHash never sees it (the #7711 enrage-latch
// precedent), so the three-seed win replay above is untouched by construction —
// these pins prove the juice exists and the law holds.
{
    r.check('the burst lifetime is 36 ticks and the shake decays in 12',
        BURST_TICKS === 36 && BURST_SHAKE_DECAY === 12, `${BURST_TICKS}/${BURST_SHAKE_DECAY}`)

    // A kill spawns burst state tagged with the foe's kind — the damage law's
    // own first foe (spur@160, seed 0) killed by a parked shot, score intact.
    const st = makeRun(0, 0)
    st.phase = 'rail'
    st.invuln = 99999
    st.d = 157
    tickBigLoop(st, { x: 0, y: 0, shoot: false }) // spawnAhead brings spur@160 in
    const foe = st.enemies.find((e) => e.kind === 'spur')
    foe.hp = 1                                     // one shot left in it
    st.bullets.push({ d: foe.d - 0.5, x: foe.x, y: foe.y, vx: 0, vy: 0 })
    const score0 = st.score
    tickBigLoop(st, { x: 0, y: 0, shoot: false })
    r.check('a kill spawns a burst tagged with the foe kind, score intact',
        st.kills.length === 1 && st.kills[0].kind === 'spur' && st.kills[0].age === 0 && st.score === score0 + 100,
        `kills=${st.kills.length} kind=${st.kills[0] ? st.kills[0].kind : '-'} score=${st.score}`)

    // The burst lives exactly BURST_TICKS ticks, then the world is clean again.
    for (let i = 0; i < BURST_TICKS - 1; i++) tickBigLoop(st, { x: 0, y: 0, shoot: false })
    const alive = st.kills.length === 1
    tickBigLoop(st, { x: 0, y: 0, shoot: false })
    r.check(`the burst lives exactly ${BURST_TICKS} ticks`, alive && st.kills.length === 0, `alive=${alive} left=${st.kills.length}`)

    // The burst is art-state: the hash never sees it.
    const ha = makeRun(0, 7)
    const hb = makeRun(0, 7)
    hb.kills.push({ kind: 'hulk', x: 2, y: 3, z: 30, age: 4 })
    r.check('the kill burst never touches the stateHash', stateHash(ha) === stateHash(hb), `${stateHash(ha)} vs ${stateHash(hb)}`)

    // Every kind throws its fragments in its own palette; the white flash core
    // fires on the kill tick and is gone five ticks later — the job drawSpur's
    // dead `flash` parameter always promised, now one shared path, all kinds.
    const rec = (kills) => {
        const fills = []
        const ctx = {
            globalAlpha: 1, fillStyle: '',
            save() {}, restore() {}, beginPath() {}, closePath() {},
            moveTo() {}, lineTo() {}, rect() {}, arc() {},
            fill() { fills.push(this.fillStyle) },
            fillRect() { fills.push(this.fillStyle) },
        }
        drawKillBursts(ctx, { kills }, { x: 0, y: 6 })
        return fills
    }
    const palettes = [['spur', '#ff4d6d'], ['hulk', '#7161ef'], ['wisp', '#54ff9f'], ['anvil', '#5a3421'], ['pillar', '#6b5a9e']]
    for (const [kind, color] of palettes) {
        const shards = rec([{ kind, x: 1, y: 2.2, z: 20, age: 10 }]) // past the core, shards live
        r.check(`the ${kind} burst throws ${color} fragments`, shards.includes(color), shards.join(',') || 'nothing')
    }
    const fresh = rec([{ kind: 'spur', x: 1, y: 2.2, z: 20, age: 0 }])
    const aged = rec([{ kind: 'spur', x: 1, y: 2.2, z: 20, age: 6 }])
    r.check('the kill tick flashes white, the core is gone by tick 6',
        fresh.includes('#fff') && !aged.includes('#fff'), `fresh=${fresh.includes('#fff')} aged=${aged.includes('#fff')}`)

    // The cabinet shake: a fresh kill rattles the world layer, and it is
    // exactly zero once the decay window passes — the rail never leaves frame.
    r.check('the cabinet shake decays to zero within its window',
        killShake({ kills: [{ age: 0 }] }) > 0 &&
        killShake({ kills: [{ age: BURST_SHAKE_DECAY }] }) === 0 &&
        killShake({ kills: [] }) === 0,
        `fresh=${killShake({ kills: [{ age: 0 }] })} old=${killShake({ kills: [{ age: BURST_SHAKE_DECAY }] })}`)
}

// ---- zone-specific foes (#7593): each ring past ONE fields its own -----------
{
    // RING ONE's table is slice-1 history: its opening six events are pinned
    // literally (the damage law's spur at d=160 and the orb economy's d=418
    // read this table) and must not move when the later rings change.
    const open0 = zoneEvents(0, 0).slice(0, 6).map((e) => `${e.kind}@${e.d}`).join(' ')
    r.check('RING ONE keeps its slice-1 opening, event for event',
        open0 === 'spur@160 spur@319 orb@418 hulk@552 spur@673 hulk@799', open0)
}
{
    // Kind presence per zone across seeds: RING ONE fields neither new foe,
    // RING TWO fields WISPs and no ANVILs, RING THREE the reverse — the
    // later rings are no longer a palette swap of the first.
    let z0clean = true, wispOK = true, anvilOK = true
    for (const seed of [0, 7, 9, 42]) {
        const e0 = zoneEvents(0, seed), e1 = zoneEvents(1, seed), e2 = zoneEvents(2, seed)
        if (e0.some((e) => e.kind === 'wisp' || e.kind === 'anvil')) z0clean = false
        if (!e1.some((e) => e.kind === 'wisp') || e1.some((e) => e.kind === 'anvil')) wispOK = false
        if (!e2.some((e) => e.kind === 'anvil') || e2.some((e) => e.kind === 'wisp')) anvilOK = false
    }
    r.check('RING ONE fields neither zone foe', z0clean)
    r.check('RING TWO fields WISPs and no ANVILs (seeds 0/7/9/42)', wispOK)
    r.check('RING THREE fields ANVILs and no WISPs (seeds 0/7/9/42)', anvilOK)
}
{
    // The wisp's bob is a pure function of the global tick, bounded ±2.6 —
    // the literal formula, sampled off a live wisp; and it holds its lane.
    const w = zoneEvents(1, 0).find((e) => e.kind === 'wisp')
    const st = makeRun(1, 0)
    st.phase = 'rail'; st.invuln = 99999
    st.d = w.d - 60
    tickBigLoop(st, { x: 0, y: 0, shoot: false })
    const we = st.enemies.find((e) => e.kind === 'wisp')
    st.enemies = [we] // isolate: only the wisp is on the rail for these pins
    const expect = we.y0 + Math.sin(st.t * 0.06 + we.phase) * 2.6
    r.check('the wisp bobs on the global tick — y = y0 + sin(t·0.06 + phase)·2.6',
        !!we && Math.abs(we.y - expect) < 1e-12 && Math.abs(we.y - we.y0) <= 2.6 + 1e-9,
        we ? `y=${we.y.toFixed(3)} expect=${expect.toFixed(3)}` : 'no wisp')
    const x0 = we.x0
    for (let i = 0; i < 30; i++) tickBigLoop(st, { x: 0, y: 0, shoot: false })
    r.check('the wisp holds its lane — x stays at x0 while y bobs', we.x === x0, `x=${we.x} x0=${x0}`)
    // #7599 gap 4: the wisp's let-off carries its own voice — the sim counts
    // (wispSfx = 10 on the shot), the shell speaks.
    we.fire = 1
    tickBigLoop(st, { x: 0, y: 0, shoot: false })
    r.check("the wisp's fire carries a glass ping — wispSfx lands at 10",
        st.wispSfx === 10 && we.fire === 120 && st.ebullets.some((b) => b.spd === 25),
        `wispSfx=${st.wispSfx} fire=${we.fire}`)
}
{
    // The anvil is anchored and armored; its shells are SLOW (spd 15 — the
    // weave puzzle), committed straight lines, and the volley alternates a
    // pincer pair and a single centre shot.
    const a = zoneEvents(2, 0).find((e) => e.kind === 'anvil')
    const st = makeRun(2, 0)
    st.phase = 'rail'; st.invuln = 99999
    st.d = a.d - 40
    tickBigLoop(st, { x: 0, y: 0, shoot: false })
    const ae = st.enemies.find((e) => e.kind === 'anvil')
    st.enemies = [ae] // isolate: only the anvil fires through these pins
    r.check('the anvil is anchored high and armored — hp 6, y0 above 6',
        !!ae && ae.hp === 6 && ae.y0 > 6, ae ? `hp=${ae.hp} y0=${ae.y0.toFixed(2)}` : 'no anvil')
    ae.fire = 1
    const before = st.ebullets.length
    tickBigLoop(st, { x: 0, y: 0, shoot: false })
    const dropped = st.ebullets.slice(before)
    r.check('the anvil drops slow shells at spd 15',
        dropped.length >= 1 && dropped.every((b) => b.spd === 15),
        `n=${dropped.length} spd=[${dropped.map((b) => b.spd).join(',')}]`)
    r.check('the volley is a pincer pair or a single centre shot', dropped.length === 1 || dropped.length === 2, `n=${dropped.length}`)
    // #7599 gap 4: the volley carries the iron thud — anvilSfx lands at 12.
    r.check("the anvil's volley carries an iron thud — anvilSfx lands at 12", st.anvilSfx === 12, `anvilSfx=${st.anvilSfx}`)
    const v0 = dropped.map((b) => [b.vx, b.vy])
    tickBigLoop(st, { x: 0, y: 0, shoot: false })
    r.check("the anvil's shells are committed straight lines",
        dropped.every((b, i) => b.vx === v0[i][0] && b.vy === v0[i][1]))
}

// ---- #7599 gap 1: set pieces — landmark formations at the zone middles -------
{
    // THE LITERALS: RING TWO's GATE at d=1064 and CHEVRON at d=1736, RING
    // THREE's WALL at d=1120 and ESCORT at d=2240. The wall slots are 3.2
    // apart from -9.6 to 9.6 (the ram reach is ±1.6, so two adjacent missing
    // slots leave a 6.4-wide safe lane); the chevron is a V of five wisps,
    // tips low at the heart of the lane; the escort is anvil-ring-anvil with
    // the prize at the lane's centre between the flanks.
    const SLOTS = [-9.6, -6.4, -3.2, 0, 3.2, 6.4, 9.6]
    const missingPair = (xs) => {
        const miss = SLOTS.filter((s) => !xs.some((x) => Math.abs(x - s) < 1e-9))
        if (miss.length !== 2) return null
        const i = SLOTS.indexOf(miss[0])
        return SLOTS.indexOf(miss[1]) === i + 1 ? (SLOTS[i] + SLOTS[i + 1]) / 2 : null
    }
    // wall geometry, per seed: exactly the slot spurs, one adjacent pair gone
    const wallOK = (ev, d, extraOK) => {
        const at = ev.filter((e) => e.d === d)
        const spurs = at.filter((e) => e.kind === 'spur')
        if (spurs.length !== 5 || at.length !== spurs.length + (extraOK ? 1 : 0)) return false
        if (!spurs.every((e) => SLOTS.some((s) => Math.abs(e.x0 - s) < 1e-9))) return false
        return missingPair(spurs.map((e) => e.x0)) !== null
    }
    for (const seed of [0, 7, 9, 42]) {
        const e1 = zoneEvents(1, seed), e2 = zoneEvents(2, seed)
        r.check(`seed ${seed}: RING TWO's GATE is a five-spur wall with one two-slot gap`,
            wallOK(e1, 1064, false), zoneEvents(1, seed).filter((e) => e.d === 1064).map((e) => `${e.kind}@${e.x0}`).join(' '))
        const chev = e1.filter((e) => e.d === 1736)
        const CHEV_Y = [6.8, 5, 3.2, 5, 6.8] // tips low at the heart, arms rising
        r.check(`seed ${seed}: the WISP CHEVRON is five wisps at x -10..10, tips low, arms rising`,
            chev.length === 5 && chev.every((e) => e.kind === 'wisp') &&
            chev.map((e) => e.x0).join() === '-10,-5,0,5,10' &&
            chev.every((e, i) => Math.abs(e.y0 - CHEV_Y[i]) < 1e-9),
            chev.map((e) => `${e.x0},${e.y0.toFixed(2)}`).join(' '))
        r.check(`seed ${seed}: RING THREE's WALL is a spur wall with one anvil over the gap`,
            wallOK(e2, 1120, true) &&
            e2.filter((e) => e.d === 1120 && e.kind === 'anvil').length === 1 &&
            e2.filter((e) => e.d === 1120 && e.kind === 'anvil')[0].y0 === 7.5 &&
            Math.abs(e2.filter((e) => e.d === 1120 && e.kind === 'anvil')[0].x0 -
                missingPair(e2.filter((e) => e.d === 1120 && e.kind === 'spur').map((e) => e.x0))) < 1e-9,
            e2.filter((e) => e.d === 1120).map((e) => `${e.kind}@${e.x0}`).join(' '))
        const esc = e2.filter((e) => e.d === 2240)
        r.check(`seed ${seed}: the ANVIL ESCORT is anvil-ring-anvil, the prize at the lane's heart`,
            esc.length === 3 &&
            esc[0].kind === 'anvil' && esc[0].x0 === -6 && esc[0].y0 === 7 &&
            esc[1].kind === 'ring' && esc[1].x0 === 0 && esc[1].y0 === 3 &&
            esc[2].kind === 'anvil' && esc[2].x0 === 6 && esc[2].y0 === 7,
            esc.map((e) => `${e.kind}@${e.x0},${e.y0}`).join(' '))
    }
    // suppression + placement: the scene reads clean (no shared cast within
    // ±25 of a formation, swept over sixteen seeds so the sweep cannot pass
    // by luck), and no formation sits in a loop span or past the cast's end
    let foreign = 0
    for (let seed = 0; seed < 16; seed++) {
        for (const [z, ds] of [[1, [1064, 1736]], [2, [1120, 2240]]]) {
            const ev = zoneEvents(z, seed)
            for (const d of ds) {
                foreign += ev.filter((e) => e.d !== d && Math.abs(e.d - d) <= 25).length
            }
        }
    }
    r.check('set-piece scenes read clean — no shared cast within ±25 (seeds 0..15)', foreign === 0, `${foreign} foreign`)
    const LOOP_SAFE = (z, d) => {
        const len = ZONES[z].len
        if (d + 25 >= len - 140) return false // past the cast's end, into the boss gate
        return !ZONES[z].loops.some(([s, l]) => d + 25 > s && d - 25 < s + l)
    }
    r.check('no set piece sits in a loop span or crowds the boss gate',
        LOOP_SAFE(1, 1064) && LOOP_SAFE(1, 1736) && LOOP_SAFE(2, 1120) && LOOP_SAFE(2, 2240))
    // the wall's gap salts with the seed — a different seed opens it elsewhere
    const gapOf = (z, d, seed) => missingPair(zoneEvents(z, seed).filter((e) => e.d === d && e.kind === 'spur').map((e) => e.x0))
    const gaps = new Set([gapOf(1, 1064, 0), gapOf(1, 1064, 7), gapOf(1, 1064, 9), gapOf(2, 1120, 0), gapOf(2, 1120, 7), gapOf(2, 1120, 42)])
    r.check("the walls' gaps salt with the seed", gaps.size >= 2, [...gaps].join(','))
    // RING ONE carries no formations: its cast spacing keeps every d unique —
    // a formation would double a d, so uniqueness proves the slice-1 table whole
    let dupFree = true
    for (const seed of [0, 7, 9, 42]) {
        const ev = zoneEvents(0, seed)
        if (ev.some((e, i) => i > 0 && ev[i - 1].d === e.d)) dupFree = false
    }
    r.check('RING ONE carries no set pieces — every d on its rail is unique', dupFree)
}

// ---- the registered contract pattern survives 600 ticks ----------------------
{
    // Mirrors PATTERNS['big-loop'] in scripts/lib/contractGames.mjs and the
    // pad→input mapping in index.jsx: a weaving, firing rider lives.
    const pat = (i) => ({ a: i % 9 < 7, right: i % 151 < 45, left: i % 151 >= 100 && i % 151 < 145, up: i % 97 < 30, down: i % 97 >= 65 && i % 97 < 95 })
    const st = makeRun(0, 0)
    st.phase = 'rail'
    let threw = false
    try {
        for (let i = 0; i < 600; i++) {
            const p = pat(i)
            tickBigLoop(st, { x: (p.right ? 1 : 0) - (p.left ? 1 : 0), y: (p.up ? 1 : 0) - (p.down ? 1 : 0), shoot: !!p.a })
        }
    } catch { threw = true }
    r.check('the contract pattern runs 600 ticks without throwing', !threw)
    r.check('the contract rider survives its opening ring with all 3 lives', st.phase === 'rail' && st.lives === 3 && st.d > 100, `phase=${st.phase} lives=${st.lives} d=${st.d.toFixed(0)}`)
}

// ---- the state is JSON-safe (snapshot/restore contract) -----------------------
{
    const st = makeRun(0, 3)
    st.phase = 'rail'
    for (let i = 0; i < 300; i++) tickBigLoop(st, plan(st))
    let roundTrip = true
    try {
        const copy = JSON.parse(JSON.stringify(st))
        roundTrip = copy.seed === st.seed && copy.score === st.score && copy.events.length === st.events.length
    } catch { roundTrip = false }
    r.check('the run state survives a JSON round-trip (snapshot/restore)', roundTrip)
}

// ---- the attract surface ------------------------------------------------------
{
    r.check('the attract has messages and a press prompt', Array.isArray(MESSAGES) && MESSAGES.length > 0 && MESSAGES.every((m) => typeof m === 'string') && typeof PRESS === 'string' && PRESS.includes('PRESS'), `${MESSAGES.length} messages`)
    // #7599 gap 5: the attract copy predates the zone foes — the demo's RING
    // TWO/THREE cast (WISPs, ANVILS) must be spoken before the player starts,
    // so the announcer lines name both, with their ring.
    const speaks = (re) => MESSAGES.some((m) => re.test(m))
    r.check('the attract names the zone foes — WISPs of RING TWO, ANVILS of RING THREE (#7599 gap 5)',
        speaks(/WISP/i) && speaks(/ANVIL/i) && speaks(/RING TWO/i) && speaks(/RING THREE/i),
        MESSAGES.filter((m) => /wisp|anvil/i.test(m)).length + ' foe lines')
    const fns = ['sfxShoot', 'sfxKill', 'sfxHurt', 'sfxRing', 'sfxPower', 'sfxLoop', 'sfxBoss', 'sfxClear', 'sfxGameover', 'sfxWisp', 'sfxAnvil', 'sfxEnrage']
    r.check('all twelve sfx voices exist as functions', fns.every((f) => typeof SFX[f] === 'function'), fns.filter((f) => typeof SFX[f] !== 'function').join(',') || 'all present')
}

// ---- the ring shapes: three rings build THE RING three ways (#7599 gap 3) ----
// Shape is pure art data — the loop's mouth is backdrop — so the three ways
// are pinned here, away from the pixels. RING ONE must stay a plain circle at
// scale 1: that is what keeps the slice-1 truss ring's pixels byte-identical.
{
    const ids = RING_SHAPES.map((s) => s.id)
    r.check('three ring shapes — truss, lumen, iron, all distinct', RING_SHAPES.length === 3 && ids.join(',') === 'truss,lumen,iron' && new Set(ids).size === 3, ids.join(','))
    const [truss, lumen, iron] = RING_SHAPES
    r.check('RING ONE is a plain circle at scale 1 (slice-1 pixels stay byte-identical)', truss.r === 1 && truss.rx === undefined && truss.ry === undefined && truss.sides === undefined, JSON.stringify(truss))
    r.check('RING TWO is a wide, shallow ellipse', lumen.rx > 1 && lumen.ry < 1 && lumen.rx !== lumen.ry, JSON.stringify(lumen))
    r.check('RING THREE is a hexagon wider than RING ONE', iron.sides === 6 && iron.r > truss.r, JSON.stringify(iron))
}

// ---- the sky's bands tile the visible sky (#7682 gap 1) ---------------------
// drawSky used to size bands by (HORIZON_Y + 40)/6 but place them at
// y = -H + i*bh - 20: with H=224 every band landed at y ≈ -244…-112, entirely
// above the visible 0..224 frame, so Ring One's sky rendered as bare black
// canvas with stray haze streaks. The contract: the darkest band covers the
// top edge — and past it, the loop roll rotates the frame — the brightest
// lands on HORIZON_Y, and no dead zone is left between them. Stub ctx records
// fillRects; sky bands are the full-width ones (haze streaks ≤150px, stars 1-2px).
{
    const rects = []
    const ctx = {
        fillStyle: '', globalAlpha: 1,
        fillRect(x, y, w, h) { rects.push({ top: y, bot: y + h, color: this.fillStyle, w }) },
    }
    drawSky(ctx, PALETTES[0], { zoneIdx: 0, x: 0 }, 0)
    const sky = PALETTES[0].sky
    const bands = rects.filter((b) => b.w >= VIEW_W * 2)
    const top = bands.length ? Math.min(...bands.map((b) => b.top)) : Infinity
    const bottom = bands.length ? Math.max(...bands.map((b) => b.bot)) : -Infinity
    r.check('sky bands tile the visible sky — zenith past the top edge, horizon band on HORIZON_Y (#7682 gap 1)',
        bands.length >= sky.length && top <= 0 && bottom >= HORIZON_Y - 2,
        `${bands.length} bands, y ${top.toFixed(0)}..${bottom.toFixed(0)}, horizon ${HORIZON_Y}`)
    const at = (y) => { let c = null; for (const b of bands) if (y >= b.top && y < b.bot) c = b.color; return c }
    r.check('the zenith color is at the top of the screen, the horizon color at the horizon (#7682 gap 1)',
        at(1) === sky[0] && at(HORIZON_Y - 3) === sky[sky.length - 1],
        `y=1 is ${at(1)}, y=${HORIZON_Y - 3} is ${at(HORIZON_Y - 3)}; want ${sky[0]} / ${sky[sky.length - 1]}`)
}

// ---- the ribbon carries the rider (#12363) ------------------------------------
// DART is drawn in SCREEN space — RIDER_PX per world unit over the frame
// centre — while the ribbon is projected in world space with the camera
// following CAM_X_FOLLOW of the strafe. At a committed strafe the two diverge:
// the ribbon's edge slides away from the rider's offset, and a ribbon only as
// wide as the field would leave the bike over the void beside the track (the
// scout's #12340 gap 3, reproduced at x=12: the track swung off one side of
// the frame and DART flew the void). The law: the ribbon is drawn wider than
// the field, so at EVERY (x, y) of the strafe field the rider's screen x sits
// between the ribbon's projected edges at the rider's screen row. First
// principles from the sim's own constants: a screen row's scale is
// (ry - HORIZON_Y) / cam.y (FOCAL cancels), and in flight cam.y = CAM_HEIGHT
// + (y - 3) * 0.3. The check never imports its own conclusion.
{
    const camY = (y) => CAM_HEIGHT + (y - 3) * 0.3
    const riderRow = (y) => VIEW_H - RIDER_PX.base - (y - 3) * RIDER_PX.y
    let worst = Infinity, worstAt = '', carries = true
    for (let x = -X_LIMIT; x <= X_LIMIT + 1e-9; x += 0.5) {
        for (let y = Y_MIN; y <= Y_MAX + 1e-9; y += 0.2) {
            const s = (riderRow(y) - HORIZON_Y) / camY(y)
            const rx = VIEW_W / 2 + x * RIDER_PX.x
            const edgeR = VIEW_W / 2 + (RIBBON_HW - CAM_X_FOLLOW * x) * s
            const edgeL = VIEW_W / 2 + (-RIBBON_HW - CAM_X_FOLLOW * x) * s
            const margin = Math.min(rx - edgeL, edgeR - rx)
            if (margin < worst) { worst = margin; worstAt = `x=${x.toFixed(1)} y=${y.toFixed(1)}` }
            if (margin < 0) carries = false
        }
    }
    r.check('the ribbon carries the rider at every (x, y) of the strafe field (#12363)',
        carries && worst > 0,
        `worst margin ${worst.toFixed(1)} px at ${worstAt}; half-width ${RIBBON_HW}, field ±${X_LIMIT}`)
    r.check('the ribbon is wider than the strafe field — its edge lights sit beyond the x limit (#12363)',
        RIBBON_HW > X_LIMIT, `${RIBBON_HW} vs X_LIMIT ${X_LIMIT}`)
}

// ---- the music law: which bed the moment deserves (#12340 gap 1) -------------
// bedFor is pure (music.js) and the beds live in AudioController's MUSIC table
// — both provable in plain Node, the same way audiocheck imports the controller.
// The laws: the ring re-voices per zone, THE LONG gets the boss bed, silence
// is a beat (dead / continue / over drop the bed), and the clear flash keeps
// the ring bed — one breath into the next ring.
{
    const attract = bedFor({ screen: 'attract', phase: 'rail', zone: 0 })
    r.check('the attract rides the title bed', attract === 'loopTitle', String(attract))
    const ringBeds = [0, 1, 2].map((zone) => bedFor({ screen: 'play', phase: 'rail', zone }))
    r.check('each ring has its own bed — RING THREE does not sound like RING ONE',
        ringBeds.join(',') === 'loopRing1,loopRing2,loopRing3' && new Set(ringBeds).size === 3,
        ringBeds.join(','))
    r.check('the zone clamps — no bed outside the table',
        bedFor({ screen: 'play', phase: 'rail', zone: 7 }) === 'loopRing3' && bedFor({ screen: 'play', phase: 'rail', zone: -3 }) === 'loopRing1',
        `${bedFor({ screen: 'play', phase: 'rail', zone: 7 })}/${bedFor({ screen: 'play', phase: 'rail', zone: -3 })}`)
    r.check('THE LONG gets the boss bed', bedFor({ screen: 'play', phase: 'boss', zone: 2 }) === 'loopLong',
        String(bedFor({ screen: 'play', phase: 'boss', zone: 2 })))
    const quiet = ['dead', 'gameover', 'won'].map((phase) => bedFor({ screen: 'play', phase, zone: 1 }))
    r.check('silence is a beat — the fall, the ask and the over screen drop the bed',
        quiet.every((b) => b === null), quiet.join(','))
    r.check('the over screen is silent whatever the phase', bedFor({ screen: 'over', phase: 'rail', zone: 0 }) === null,
        String(bedFor({ screen: 'over', phase: 'rail', zone: 0 })))
    r.check('the clear flash keeps the ring bed — one breath into the next ring',
        bedFor({ screen: 'play', phase: 'clear', zone: 0 }) === 'loopRing1',
        String(bedFor({ screen: 'play', phase: 'clear', zone: 0 })))

    // the beds themselves: every declared bed exists, is well-formed, and the
    // grid is the shelf's — equal-length voices, finite positive steps, MIDI
    // notes, perc only kick/hat. A bed that schedules NaN is an audiocheck bug;
    // a bed that is missing is a silent cabinet.
    const declared = [BEDS.title, ...BEDS.rings, BEDS.boss]
    const missing = declared.filter((t) => !MUSIC[t])
    r.check('all six declared beds exist in the MUSIC table', missing.length === 0, missing.join(',') || 'all present')
    const bad = []
    for (const name of declared) {
        const P = MUSIC[name]
        if (!P) continue
        const okStep = Number.isFinite(P.step) && P.step > 0.05 && P.step < 0.3
        const len = Array.isArray(P.lead) ? P.lead.length : 0
        const sameLen = Array.isArray(P.bass) && P.bass.length === len && (!P.perc || P.perc.length === len)
        const notes = [...P.lead, ...(P.bass || []), ...(P.mid || [])]
            .every((n) => n === 0 || (Number.isInteger(n) && n >= 24 && n <= 96))
        const percOk = !P.perc || P.perc.every((v) => v === 0 || v === 1 || v === 2)
        if (!(okStep && len >= 16 && sameLen && notes && percOk)) bad.push(`${name}(step=${P.step},len=${len})`)
    }
    r.check('every bed is well-formed — step, equal-length voices, MIDI notes, kick/hat only',
        bad.length === 0, bad.join(' ') || 'all clean')
    // the three ring beds must not be the same melody at different speeds
    const ringSrc = BEDS.rings.map((t) => MUSIC[t] && MUSIC[t].lead.join(','))
    r.check('the ring beds are distinct melodies, not one at three tempos',
        new Set(ringSrc).size === 3, `${new Set(ringSrc).size}/3 distinct`)
}

// ---- mutants: prove the checks can fail --------------------------------------
// NOTE: plant() refuses a dirty tree (#2047/#2049) — run --mutate only from a
// committed state.
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/bigloopcheck.mjs'
    const MUTANTS = [
        ['the rail never loops', 'src/games/BigLoop/sim.js', 'loops: [[900, 36]]', 'loops: []'],
        ['THE LONG cannot die', 'src/games/BigLoop/sim.js', 'st.boss.hp--', 'st.boss.hp -= 0'],
        ['steering is dead', 'src/games/BigLoop/sim.js', 'export const STEER = { ax: 11, ay: 8, damp: 0.82 }', 'export const STEER = { ax: 0, ay: 0, damp: 0.82 }'],
        ['the seed salt is ignored', 'src/games/BigLoop/sim.js', 'const SEED_SALT = 7919', 'const SEED_SALT = 0'],
        ['respawn skips invulnerability', 'src/games/BigLoop/sim.js', 'st.x = 0; st.y = 3; st.invuln = INVULN_TICKS', 'st.x = 0; st.y = 3; st.invuln = 0'],
        ['the orb\'s gift never lands', 'src/games/BigLoop/sim.js', 'st.spread = SPREAD_TICKS', 'st.spread = 0'],
        ['the wisp holds still', 'src/games/BigLoop/sim.js', 'e.y = e.y0 + Math.sin(st.t * 0.06 + e.phase) * 2.6', 'e.y = e.y0'],
        ["the anvil's shells run hot", 'src/games/BigLoop/sim.js', 'st.x - 2.2, playerY(st), 15', 'st.x - 2.2, playerY(st), 40'],
        ['the gate has no gap', 'src/games/BigLoop/sim.js', 'if (j === gapAt || j === gapAt + 1) continue', 'if (j === -99) continue'],
        ['set pieces salt RING ONE too', 'src/games/BigLoop/sim.js', 'if (zoneIdx > 0) {', 'if (zoneIdx >= 0) {'],
        ['the chevron forgets its V', 'src/games/BigLoop/sim.js', 'y0: 3.2 + Math.abs(j) * 1.8', 'y0: 6.8'],
        ["the wall's gap is fixed", 'src/games/BigLoop/sim.js', 'const gapAt = Math.floor(h(s.salt) * (SLOTS.length - 1))', 'const gapAt = 2'],
        ['the continue forgets the score', 'src/games/BigLoop/sim.js', 'const keep = { score: st.score, t: st.t, spread: st.spread, contLeft: st.contLeft }', 'const keep = { score: 0, t: st.t, spread: st.spread, contLeft: st.contLeft }'],
        ['the continue window never expires', 'src/games/BigLoop/sim.js', 'st.contT = Math.max(0, st.contT - 1)', 'st.contT = st.contT'],
        ['the continue is unbounded', 'src/games/BigLoop/sim.js', 'st.contLeft--', 'st.contLeft += 0'],
        ['the enrage re-announces every tick', 'src/games/BigLoop/sim.js', 'if (!B.enraged && B.hp > 0 && B.hp < B.max * 0.4)', 'if (B.hp > 0 && B.hp < B.max * 0.4)'],
        ['the killing blow announces enrage', 'src/games/BigLoop/sim.js', 'if (!B.enraged && B.hp > 0 && B.hp < B.max * 0.4)', 'if (!B.enraged && B.hp < B.max * 0.4)'],
        ['the roar is silenced', 'src/games/BigLoop/sounds.js', 'export function sfxEnrage() {', 'export function sfxEnrageOff() {'],
        ['suppression forgets the scene', 'src/games/BigLoop/sim.js', 'if (Math.abs(ev[k].d - s.d) <= 25) ev.splice(k, 1)', 'if (false) ev.splice(k, 1)'],
        ['RING TWO masquerades as the truss', 'src/games/BigLoop/art.js', "{ id: 'lumen', r: 1.06", "{ id: 'truss', r: 1.06"],
        ['RING TWO forgets its ellipse', 'src/games/BigLoop/art.js', 'rx: 1.22, ry: 0.88', 'rx: 1, ry: 0.88'],
        ['RING THREE forgets its hexagon', 'src/games/BigLoop/art.js', 'sides: 6', 'sides: 4'],
        ['RING ONE rescales the namesake', 'src/games/BigLoop/art.js', "{ id: 'truss', r: 1.00 }", "{ id: 'truss', r: 1.10 }"],
        ['the boss bed never fires', 'src/games/BigLoop/music.js', "if (phase === 'boss') return BEDS.boss", "if (false) return BEDS.boss"],
        ['every ring sounds like RING ONE', 'src/games/BigLoop/music.js', "rings: ['loopRing1', 'loopRing2', 'loopRing3']", "rings: ['loopRing1', 'loopRing1', 'loopRing1']"],
        ['the fall is never silent', 'src/games/BigLoop/music.js', "if (phase === 'dead' || phase === 'gameover' || phase === 'won') return null", "if (false) return null"],
        ['the ribbon narrows back under the field', 'src/games/BigLoop/art.js', 'export const RIBBON_HW = 14.5', 'export const RIBBON_HW = 2.4'],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { r.check(`mutant anchor: ${name}`, false, file); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, [CHILD], { encoding: 'utf8' })
        if (res.status !== 0) { died++; r.check(`mutant dies: ${name}`, true) }
        else r.check(`mutant dies: ${name}`, false, 'child passed despite the bug')
        pull(file)
    }
    r.check(`all ${MUTANTS.length} mutants die`, died === MUTANTS.length, `${died}/${MUTANTS.length}`)
}

r.exit()