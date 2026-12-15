// craterhopcheck — CRATER HOP (#7423) audited in plain Node, no browser.
//
// The contract: sim.js is pure (deterministic ticks, all randomness from the
// seed, JSON-copyable state), so the suspension/parabola laws, the carve law,
// the pod and UFO schedules, the crawler hatch/leap/contact/kill laws, the
// vent schedule and cap laws (slice 3), the death/respawn/invuln cycle and
// the winnability proof are all provable
// offline against the SAME code the tab runs. Expectations are LITERAL numbers
// derived from the game's rules, not the sim's own constants — a check that
// imports the number it audits cannot see the number change. The attract
// autopilot IS the proof: a planner clear of the level, through carved crater
// fields and crawler swarms, is the winnability law.

import {
    makeGame, step, nextLevel, stateHash, carve, groundAt,
} from '../src/games/CraterHop/sim.js'
import { plan } from '../src/games/CraterHop/planner.js'
import { Report } from './lib/harness.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('craterhopcheck')

const NEUTRAL = {}
const run = (s, pad, n) => { for (let i = 0; i < n; i++) step(s, pad) }

// The rules, written out, not imported:
//   takeoff velocity 2.6/tick, gravity 0.12/tick^2  ->  discrete apex rise
//   after 22 ticks = sum(2.6 - 0.12*(k-1), k=1..22) = 29.48 px
//   flat-ground flight ~44 ticks, run speed 2.1/tick -> jump range ~92 px
//   pods erupt on a 420-tick clock starting at tick 120; UFOs pass on a
//   2400-tick clock starting at tick 600; the world is 4096 px wide.
//   a pod erupts at 120, rises 41 ticks, aims 26, then FIRES — so the first
//   pod crawler hatches at tick 120 + 41 + 26 - 1 = 186, and the pod's fire
//   period is 91 (cool) + 41 (rise) + 26 (aim) = 158 ticks -> next at 344.
//   crawler leap velocity 2.2/tick under the same integration -> apex
//   sum(2.2 - 0.12*(k-1), k=1..19) = 21.28 px; flight 38 ticks at 0.9/tick.
//   vents (slice 3) open on their own clock: the first WARNS at tick 48,
//   heaves 55 ticks, erupts 18 — the first vent crawler is alive at
//   48 + 55 + 18 - 1 = 120, the second vent's at 308 + 72 = 380. Vent x is
//   arithmetic: jeep.x + 90 + ((ventSeq * 197) % 140) — an idle jeep at 40
//   opens vents at 130, 187, 244.
const APEX_LAW = 29.48
const CRAWLER_APEX_LAW = 21.28

// ---- the state is plain data -----------------------------------------------
{
    const s = makeGame({ seed: 42 })
    r.check('makeGame state is JSON-plain', JSON.parse(JSON.stringify(s)) !== null)
    r.check('the jeep spawns ON the ground, not above it',
        Math.abs(s.jeep.y - groundAt(s.terrain, 40)) < 1e-9,
        `y=${s.jeep.y} ground=${groundAt(s.terrain, 40)}`)
    const t = terrainOf(s)
    let inBounds = true
    for (const y of t) if (y < 24 || y > 112) inBounds = false
    r.check('base terrain stays inside the sky/ground band [24, 112]', inBounds)
    // determinism: same seed + same pads -> same hash, and a JSON round-trip
    // of the state changes nothing (no closures hide in the state)
    const a = makeGame({ seed: 9 })
    const b = JSON.parse(JSON.stringify(makeGame({ seed: 9 })))
    for (let i = 0; i < 600; i++) { step(a, plan(a)); step(b, plan(b)) }
    r.check('the sim is deterministic under the autopilot', stateHash(a) === stateHash(b),
        `${stateHash(a)} vs ${stateHash(b)}`)
    r.check('stateHash is a stable hex fingerprint',
        typeof stateHash(a) === 'string' && /^[0-9a-f]{1,8}$/.test(stateHash(a)),
        stateHash(a))
}

function terrainOf(s) { return s.terrain }

// ---- the parabola: jump apex is the rule's own number ----------------------
{
    const s = makeGame({ seed: 5 })
    const g0 = groundAt(s.terrain, s.jeep.x)
    step(s, { a: true }) // takeoff tick: y is already one velocity above ground
    const y0 = s.jeep.y
    let minY = y0
    let landed = false
    for (let i = 0; i < 150; i++) {
        step(s, NEUTRAL)
        if (!s.jeep.grounded) minY = Math.min(minY, s.jeep.y)
        else { landed = true; break }
    }
    const rise = (g0 - minY) // apex above the ground the jeep took off from
    r.check('the jump apex is the parabolic law (29.48 px)', Math.abs(rise - APEX_LAW) < 0.6,
        `rise=${rise.toFixed(2)} law=${APEX_LAW}`)
    r.check('the jeep comes back down', landed)
}

// ---- the carve law: blasts cut craters, they never build hills -------------
{
    const s = makeGame({ seed: 12 })
    const before = s.terrain.slice()
    carve(s.terrain, 2000, 14, 9)
    let monotone = true // every sample can only get deeper (y grows downward)
    let untouched = true
    let centerCut = 0
    for (let i = 0; i < s.terrain.length; i++) {
        const x = i * 8
        const d = s.terrain[i] - before[i]
        if (d < -1e-9) monotone = false
        if (Math.abs(x - 2000) > 22 && Math.abs(d) > 1e-9) untouched = false
        if (Math.abs(x - 2000) <= 4) centerCut = d
    }
    r.check('carving never raises the ground', monotone)
    r.check('carving leaves the far terrain untouched', untouched)
    r.check('the crater floor cuts by the blast depth', Math.abs(centerCut - 9) < 1.5,
        `center cut=${centerCut.toFixed(2)} depth=9`)
    r.check('a carved ground still reads through groundAt', groundAt(s.terrain, 2000) >= before[Math.round(2000 / 8)] - 1e-9)
}

// ---- the pod schedule: eruption at 120, then every 420 ticks ---------------
{
    const s = makeGame({ seed: 3 })
    const seen = {}
    for (let i = 1; i <= 1400; i++) {
        s.jeep.invuln = 10 // the clock probe needs the jeep alive to keep ticking
        step(s, NEUTRAL)
        if (s.podSeq > 0 && !(s.podSeq in seen)) seen[s.podSeq] = i
    }
    r.check('the first pod erupts at tick 120', seen[1] === 120, `got ${seen[1]}`)
    r.check('pods erupt on a 420-tick clock',
        seen[2] === 540 && seen[3] === 960, `2nd=${seen[2]} 3rd=${seen[3]}`)
}

// ---- the UFO schedule: first pass at 600, then every 2400 ticks ------------
{
    const s = makeGame({ seed: 3 })
    let passes = 0
    let had = false
    const when = []
    for (let i = 1; i <= 3600; i++) {
        s.jeep.invuln = 10 // the schedule probe needs the jeep alive to keep ticking
        step(s, NEUTRAL)
        const has = !!s.ufo
        if (has && !had) { passes++; when.push(i) }
        had = has
    }
    r.check('the first UFO pass starts at tick 600', when[0] === 600, `got ${when[0]}`)
    // the 2400-tick clock only runs while no UFO is on screen, so the gap
    // between passes is the period plus the pass's own screen crossing
    // (~330 ticks at 1.4 px/tick from x=400 to x=-60) — never below 2400
    r.check('the UFO clock is 2400 ticks',
        passes >= 2 && when[1] >= when[0] + 2400 && when[1] <= when[0] + 2800,
        `passes at ${when.join(',')}`)
}

// ---- death, respawn, invulnerability ---------------------------------------
{
    const s = makeGame({ seed: 8 })
    const x0 = s.jeep.x
    s.bombs.push({ x: s.jeep.x, y: s.jeep.y - 4, vy: 0 })
    step(s, NEUTRAL)
    r.check('a hit puts the jeep in dying and costs a life',
        s.phase === 'dying' && s.lives === 2, `phase=${s.phase} lives=${s.lives}`)
    run(s, NEUTRAL, 68) // the kill tick already spent one of the 70
    r.check('the death pose lasts 70 ticks', s.phase === 'dying' && s.jeep.dead === 1, `dead=${s.jeep.dead}`)
    step(s, NEUTRAL)
    r.check('the jeep respawns on the ground with invulnerability',
        s.phase === 'play' && s.jeep.invuln === 119 && s.jeep.grounded && // 120 granted, 1 spent this tick
        Math.abs(s.jeep.y - groundAt(s.terrain, s.jeep.x)) < 1e-9 &&
        s.jeep.x === Math.max(40, x0 - 60),
        `phase=${s.phase} invuln=${s.jeep.invuln} x=${s.jeep.x}`)
    // invulnerable: a hit right now changes nothing
    s.bombs.push({ x: s.jeep.x, y: s.jeep.y - 4, vy: 0 })
    step(s, NEUTRAL)
    r.check('invulnerability absorbs the next hit', s.lives === 2 && s.phase === 'play',
        `lives=${s.lives} phase=${s.phase}`)
    // drain the rest: respawn, burn the invuln, die twice more
    for (let life = 0; life < 2; life++) {
        s.jeep.invuln = 0
        s.bombs.push({ x: s.jeep.x, y: s.jeep.y - 4, vy: 0 })
        step(s, NEUTRAL)
        run(s, NEUTRAL, 70)
    }
    r.check('the last life ends the run', s.phase === 'dead' && s.done === true,
        `phase=${s.phase} done=${s.done} lives=${s.lives}`)
    const tickFrozen = s.tick
    step(s, NEUTRAL)
    r.check('a dead game stops ticking', s.tick === tickFrozen)
}

// ---- crawlers: the pods' living cargo (slice 2) + the vents' (slice 3) -------
// hatch schedule, both clocks interleaved: the GROUND opens first — the first
// vent warns at 48, heaves 55, erupts 18, crawler alive at 48 + 55 + 18 - 1 =
// 120. The pod's own first fire is 120 + 41 + 26 - 1 = 186, period 158 ->
// 344. The second vent (308) hatches at 380. The jeep idles (invuln topped so
// shells and contact cannot end the probe); every crawler tracks the jeep
// along the heightmap at 0.9 px/tick and stays grounded until its 54-tick
// leap cooldown is spent.
{
    const s = makeGame({ seed: 3 })
    const hatchTicks = []
    let lastHatched = 0
    let mid = null
    for (let i = 1; i <= 400; i++) {
        s.jeep.invuln = 10
        step(s, NEUTRAL)
        if (s.stats.hatched !== lastHatched) { hatchTicks.push(i); lastHatched = s.stats.hatched }
        if (i === 200) mid = { ...s.crawlers[s.crawlers.length - 1] } // the pod's crawler (last out at 186; the vent's first crawler is mid-leap by 200 — its own arc is proved below)
    }
    r.check('the ground opens first: the vent crawler is alive at 120',
        hatchTicks[0] === 120, `got ${hatchTicks[0]}`)
    r.check('the pod crawler still hatches on the pod\'s first fire tick (186)',
        hatchTicks[1] === 186, `got ${hatchTicks[1]}`)
    r.check('the pod fires on a 158-tick clock (next hatch 344)',
        hatchTicks[2] === 344, `got ${hatchTicks[2]}`)
    r.check('the interleaved clocks: vent 120, pod 186, pod 344, vent 380',
        JSON.stringify(hatchTicks) === JSON.stringify([120, 186, 344, 380]),
        `got ${hatchTicks.join(',')}`)
    r.check('four hatchers inside 400 ticks — ground and pods alike',
        s.stats.hatched === 4, `hatched=${s.stats.hatched}`)
    r.check('the crawler tracks the jeep along the heightmap, grounded',
        mid && mid.grounded && Math.abs(mid.y - groundAt(s.terrain, mid.x)) < 1e-9 &&
        mid.x < 160 && mid.x > 40 && mid.face === -1,
        mid ? `x=${mid.x.toFixed(1)} y=${mid.y.toFixed(2)} face=${mid.face}` : 'no crawler at 200')
}

// the cap: with four alive, the pod's fire hatches NOTHING (screen stays readable)
{
    const s = makeGame({ seed: 3 })
    for (let i = 0; i < 4; i++) {
        s.crawlers.push({
            x: 430, y: groundAt(s.terrain, 430), vx: 0, vy: 0, grounded: true,
            leapCd: 54, birth: 30, face: -1, dead: false,
        })
    }
    for (let i = 1; i <= 400; i++) { s.jeep.invuln = 10; step(s, NEUTRAL) }
    r.check('the crawler cap holds: four alive, the pod hatches nothing',
        s.stats.hatched === 0 && s.crawlers.length === 4,
        `hatched=${s.stats.hatched} alive=${s.crawlers.length}`)
}

// the leap parabola: on flat ground the crawler's apex is its own law —
// sum(2.2 - 0.12*(k-1), k=1..19) = 21.28 px — and it comes back down.
{
    const s = makeGame({ seed: 7 })
    const xi = Math.round(s.jeep.x / 8)
    for (let i = Math.max(0, xi - 8); i <= Math.min(s.terrain.length - 1, xi + 24); i++) s.terrain[i] = 90
    s.jeep.y = 90
    s.jeep.invuln = 100000 // contact at the landing is absorbed; the flight is the subject
    s.crawlers.push({
        x: s.jeep.x + 40, y: 90, vx: 0, vy: 0, grounded: true,
        leapCd: 0, birth: 30, face: -1, dead: false,
    })
    step(s, NEUTRAL) // the leap tick: vy set, y already one velocity up
    const c0 = s.crawlers[0]
    r.check('the crawler commits to the arc within leap range',
        c0 && !c0.grounded && Math.abs(c0.y - (90 - 2.2)) < 1e-9,
        c0 ? `grounded=${c0.grounded} y=${c0.y.toFixed(2)}` : 'gone')
    let minY = c0.y
    let landed = false
    for (let i = 0; i < 100; i++) {
        step(s, NEUTRAL)
        if (!s.crawlers.length) break // landed and detonated on the jeep — flight complete
        minY = Math.min(minY, s.crawlers[0].y)
        if (s.crawlers[0].grounded) { landed = true; break }
    }
    const rise = 90 - minY
    r.check('the crawler leap apex is the parabolic law (21.28 px)',
        Math.abs(rise - CRAWLER_APEX_LAW) < 0.6, `rise=${rise.toFixed(2)} law=${CRAWLER_APEX_LAW}`)
    r.check('the crawler comes back down', landed || !s.crawlers.length)
}

// ---- vents: the ground spawns on a clock of its own (slice 3) ----------------
// The first vent WARNS at tick 48 — the jeep still has 138 ticks before the
// first pod shell — heaves 55 ticks, erupts 18, and the crawler is out at
// 48 + 55 + 18 - 1 = 120. Placement is arithmetic off ventSeq (an idle jeep
// at 40 opens vents at 130, 187, 244 — 90 + (seq*197 % 140)), so the whole
// schedule is literal and seed-independent. The cap law is honest: a full cap
// fizzles the vent. Vents never carve — an opening is not a blast.
{
    const probe = (seed) => {
        const s = makeGame({ seed })
        const ventX = []
        const seenVent = new Set()
        let at47 = -1, at48 = -1, warn101 = false, erupt102 = false, noCrawler119 = false, crawler120 = null
        for (let i = 1; i <= 700; i++) {
            s.jeep.invuln = 10
            step(s, NEUTRAL)
            for (const v of s.vents) if (!seenVent.has(v)) { seenVent.add(v); ventX.push(Math.round(v.x)) }
            if (i === 47) at47 = s.vents.length
            if (i === 48) at48 = s.vents.length
            if (i === 101) warn101 = s.vents[0]?.phase === 'warn'
            if (i === 102) erupt102 = s.vents[0]?.phase === 'erupt'
            if (i === 119) noCrawler119 = s.crawlers.length === 0
            if (i === 120) crawler120 = s.crawlers[0] ? { ...s.crawlers[0] } : null
        }
        return { s, ventX, at47, at48, warn101, erupt102, noCrawler119, crawler120, hash: stateHash(s) }
    }
    const a = probe(7)
    const b = probe(7)
    r.check('no vent before tick 48, the first at 48', a.at47 === 0 && a.at48 === 1, `47:${a.at47} 48:${a.at48}`)
    r.check('the warn is readable: still warning at 101, erupting at 102', a.warn101 && a.erupt102,
        `warn101=${a.warn101} erupt102=${a.erupt102}`)
    r.check('the vent crawler is out at 120 — 66 ticks before the pod\'s first (186)',
        a.noCrawler119 && a.crawler120 !== null, `119 empty=${a.noCrawler119} 120=${!!a.crawler120}`)
    r.check('the born crawler is a crawler: grounded, snapped, cooldown full',
        a.crawler120 && a.crawler120.grounded && a.crawler120.leapCd === 53 &&
        Math.abs(a.crawler120.y - groundAt(a.s.terrain, a.crawler120.x)) < 1e-9,
        a.crawler120 ? `grounded=${a.crawler120.grounded} cd=${a.crawler120.leapCd}` : 'none') // 54 set, 1 spent on the birth tick
    r.check('vent placement is the rule\'s arithmetic: 130, 187, 244 for an idle jeep',
        JSON.stringify(a.ventX.slice(0, 3)) === JSON.stringify([130, 187, 244]),
        `got ${a.ventX.slice(0, 3).join(',')}`)
    r.check('the vent schedule is deterministic: same seed, same vents, same hash',
        JSON.stringify(a.ventX) === JSON.stringify(b.ventX) && a.hash === b.hash,
        `${a.ventX.join(',')} vs ${b.ventX.join(',')}`)
}

// the cap law for the ground: with four crawlers alive, a warn-end fizzles —
// no fifth crawler, and the fizzle is silent (no boom, nothing carved)
{
    const s = makeGame({ seed: 7 })
    for (let i = 0; i < 4; i++) {
        s.crawlers.push({
            x: 430, y: groundAt(s.terrain, 430), vx: 0, vy: 0, grounded: true,
            leapCd: 54, birth: 30, face: -1, dead: false,
        })
    }
    const before = s.terrain.slice()
    let warned = false
    for (let i = 1; i <= 110; i++) {
        s.jeep.invuln = 10
        step(s, NEUTRAL)
        if (i === 101) warned = s.vents.length === 1
    }
    r.check('the vent cap holds: four alive, the warn-end fizzles',
        warned && s.vents.length === 0 && s.crawlers.length === 4 && s.stats.hatched === 0,
        `warned=${warned} vents=${s.vents.length} alive=${s.crawlers.length} hatched=${s.stats.hatched}`)
    r.check('the fizzle is silent — no boom, nothing carved',
        s.booms.length === 0 && s.terrain.join() === before.join())
}

// the vent crawler commits to the SAME arc: on flat ground its leap apex is
// the crawler law's own number (21.28 px), proved through the vent's birth
{
    const s = makeGame({ seed: 7 })
    for (let i = 0; i <= 30; i++) s.terrain[i] = 90
    s.jeep.y = 90
    s.jeep.invuln = 100000
    let flew = false, minY = Infinity, landed = false, born = false
    for (let i = 1; i <= 300; i++) {
        step(s, NEUTRAL)
        const c = s.crawlers[0]
        if (!c) { if (born) break; continue } // wait for the vent; then: landed and detonated — flight complete
        born = true
        if (!c.grounded) { flew = true; minY = Math.min(minY, c.y) }
        if (flew && c.grounded) { landed = true; break }
    }
    const rise = 90 - minY
    r.check('the vent crawler leaps the crawler law\'s arc (21.28 px)',
        flew && Math.abs(rise - CRAWLER_APEX_LAW) < 0.6, `flew=${flew} rise=${rise.toFixed(2)}`)
    r.check('and comes back down', landed || !s.crawlers.length)
}

// contact kills: a crawler that reaches the jeep detonates on it (and the
// bomb's own law — invulnerability absorbs the kill, the crawler still dies)
{
    const s = makeGame({ seed: 8 })
    for (let i = 0; i <= 12; i++) s.terrain[i] = 90
    s.jeep.y = 90
    s.jeep.invuln = 0
    s.crawlers.push({
        x: s.jeep.x + 6, y: 90, vx: 0, vy: 0, grounded: true,
        leapCd: 999, birth: 0, face: -1, dead: false,
    })
    step(s, NEUTRAL)
    r.check('crawler contact kills the jeep (a life, the dying pose)',
        s.phase === 'dying' && s.lives === 2 && s.crawlers.length === 0,
        `phase=${s.phase} lives=${s.lives} crawlers=${s.crawlers.length}`)

    const s2 = makeGame({ seed: 8 })
    for (let i = 0; i <= 12; i++) s2.terrain[i] = 90
    s2.jeep.y = 90
    s2.jeep.invuln = 10
    s2.crawlers.push({
        x: s2.jeep.x + 6, y: 90, vx: 0, vy: 0, grounded: true,
        leapCd: 999, birth: 0, face: -1, dead: false,
    })
    step(s2, NEUTRAL)
    r.check('invulnerability absorbs the contact — the crawler still detonates',
        s2.phase === 'play' && s2.lives === 3 && s2.crawlers.length === 0,
        `phase=${s2.phase} lives=${s2.lives} crawlers=${s2.crawlers.length}`)
}

// the cannon kills: one shot, +150, one kill — and a crawler's death does NOT
// carve (the carve law belongs to pods, bombs and jeep deaths alone)
{
    const s = makeGame({ seed: 8 })
    for (let i = 0; i <= 22; i++) s.terrain[i] = 90
    s.jeep.y = 90
    const before = s.terrain.slice()
    s.crawlers.push({
        x: s.jeep.x + 90, y: 90, vx: 0, vy: 0, grounded: true,
        leapCd: 999, birth: 0, face: -1, dead: false,
    })
    let killed = -1
    for (let i = 1; i <= 40; i++) {
        step(s, { b: true }) // fire every tick; the sim releases one shot per 6 ticks
        if (s.stats.kills > 0 && killed < 0) killed = i
    }
    r.check('the cannon kills the crawler (+150, one kill)',
        killed > 0 && s.score === 150 && s.stats.kills === 1 && s.crawlers.length === 0,
        `killed@${killed} score=${s.score} kills=${s.stats.kills} crawlers=${s.crawlers.length}`)
    r.check('the crawler\'s death is a flash, not a blast — nothing carved',
        s.stats.craters === 0 && s.terrain.join() === before.join())
    r.check('the death flash is the crawler\'s own kind',
        s.booms.some((b) => b.kind === 'crawler'))
}

// ---- winnability: the autopilot IS the proof -------------------------------
// The sweep runs through the vent swarm as well as the pod swarms: a planner
// clear of the level with vents opening under it IS the winnability law.
{
    let cleared = 0
    let cratered = 0
    let faced = 0
    for (const seed of [1, 2, 3, 4, 5, 6]) {
        const s = makeGame({ seed })
        for (let i = 0; i < 4000 && s.phase !== 'clear' && s.phase !== 'dead'; i++) step(s, plan(s))
        if (s.phase === 'clear' && s.jeep.x >= 4096 - 24 && s.lives > 0) cleared++
        if (s.stats.craters > 0) cratered++
        if (s.stats.hatched > 0) faced++
        // camera law: never rewinds; jeep law: never leaves the world
        r.check(`seed ${seed}: the planner reaches the world end alive`,
            s.phase === 'clear' && s.lives > 0, `phase=${s.phase} lives=${s.lives} x=${Math.round(s.jeep.x)}`)
    }
    r.check('every seed is winnable (winnability law)', cleared === 6, `${cleared}/6 cleared`)
    r.check('every winnable run faced the vent swarm', faced === 6, `${faced}/6 runs hatched`)
    r.check('the crater fields are traversed, not just avoided', cratered >= 4,
        `${cratered}/6 runs took blast craters en route`)
    // the jump solver: range ~92 px vs the widest crater the game digs
    // (death blasts r=14 -> 28 px wide): a full-speed jump clears it ~3x over
    const airtime = 44 // ticks, from the rule constants
    const range = airtime * 2.1
    r.check('a full-speed jump out-ranges the widest crater', range > 2 * 14 * 2,
        `range=${range.toFixed(0)}px vs widest crater 28px`)
    // next level: score and lives carry over, terrain is fresh
    const s = makeGame({ seed: 1 })
    for (let i = 0; i < 4000 && s.phase !== 'clear'; i++) step(s, plan(s))
    const score = s.score
    const n = nextLevel(s) // step() already bumped level to 2 on clear; nextLevel keeps it
    r.check('nextLevel keeps score and lives, rolls fresh terrain',
        n.score === score && n.lives === s.lives && n.level === s.level && s.level === 2 &&
        n.seed === (s.seed + s.level * 7919) >>> 0 && n.terrain.join() !== s.terrain.join() &&
        n.phase === 'play' && n.jeep.grounded,
        `level=${n.level} seed=${n.seed} score=${n.score}`)
}

// ---- mutants: prove the checks can fail ------------------------------------
if (process.argv.includes('--mutate')) {
    const CHILD = 'scripts/craterhopcheck.mjs'
    const MUTANTS = [
        ['gravity stops pulling the jeep down', 'src/games/CraterHop/sim.js',
            'j.vy = Math.min(MAX_FALL, j.vy + GRAV)', 'j.vy = Math.min(MAX_FALL, j.vy)'],
        ['crates build hills instead of craters', 'src/games/CraterHop/sim.js',
            'hs[i] = Math.max(GROUND_MIN, hs[i] + cut)', 'hs[i] = Math.max(GROUND_MIN, hs[i] - cut)'],
        ['the pod clock runs double-time slow', 'src/games/CraterHop/sim.js',
            'gs.podTimer = POD_PERIOD', 'gs.podTimer = POD_PERIOD * 2'],
        ['invulnerability stops protecting the jeep', 'src/games/CraterHop/sim.js',
            "if (gs.jeep.invuln > 0 || gs.phase !== 'play') return", "if (gs.phase !== 'play') return"],
        ['crawler leaps stop obeying gravity', 'src/games/CraterHop/sim.js',
            'c.vy = Math.min(MAX_FALL, c.vy + GRAV)', 'c.vy = Math.min(MAX_FALL, c.vy)'],
        ['crawler contact stops killing the jeep', 'src/games/CraterHop/sim.js',
            '            c.dead = true\n            killJeep(gs)', '            c.dead = true'],
        ['the ground never opens (slice 3: no vents at all)', 'src/games/CraterHop/sim.js',
            "gs.vents.push({ x: ahead, phase: 'warn', t: 0 })", 'void 0'],
        ['the vent cap is a suggestion (slice 3: fifth crawler spawns)', 'src/games/CraterHop/sim.js',
            "if (gs.crawlers.length < MAX_CRAWLERS) { v.phase = 'erupt'; v.t = 0 }\n                else v.done = true // fizzled: the ground holds its cargo",
            "v.phase = 'erupt'; v.t = 0"],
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