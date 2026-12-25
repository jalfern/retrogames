// SPY HUNTER — the pure machine. step(state, input) mutates state; nothing
// here reads the clock, the DOM or Math.random. The renderer, the autopilot
// (planner.js) and scripts/huntercheck.mjs all drive THIS code — which is
// how a Node harness can audit the road the player is about to drive on,
// and how the attract demo is an honest replay instead of theatre.
//
// Geometry: a 256x224 screen, the G-6155 parked at y=182, the road scrolling
// under it at SCROLL px/tick. Screen-space is the only frame: every entity
// carries its own screen velocity (an oil slick rides the road at SCROLL,
// a slow laker creeps down at SCROLL minus its engine, oncoming traffic
// hurtles at SCROLL plus theirs). Kills, damage and misses are booked as
// events with the arithmetic attached so the harness can recompute the
// score ledger from scratch — the tendeepcheck lesson.

import { STAGES, stageEvents } from './script.js'

export const W = 256
export const H = 224
export const ROAD_L = 26
export const ROAD_R = 198
export const RIVER_X = 224
export const PY = 182                      // player's fixed screen y

export const CFG = {
    scroll: 3.2,
    steer: 2.2,
    life: 3,
    gunCd: 12, gunCdUp: 6,
    heatMax: 24, heatPer: 1, heatCool: 0.22, lockTicks: 80,
    bulletV: 8.5,
    missileV: 6.2,
    spin: 55,
    offMax: 110,                           // off-road ticks before the car is spent
    respawn: 95, invuln: 80,
    bonusTicks: 260, bannerTicks: 150,
    // the full loop (#7242 stage 4): the mission is a cycle, not a line. The
    // last stage's clear books the MISSION COMPLETE beat, then the mission
    // loops — score and lives carry (one credit, one run), and every road/
    // river threat's SPAWN SPEED scales by the loop factor, capped. The guns
    // do not speed up, the tracking laws do not change, and the factory
    // conveyor stays untouched (the breather law holds across loops).
    // #7343: later loops also bring a DENSER road — the roster overlay in
    // script.js (LOOP_ROSTER) merges into the stage table on loop >= 1, so
    // the placement laws (oil never seals all three lanes, nothing off-road,
    // every car reaches the driving row) are re-audited on the MERGED data
    // at loops 1-2, and the proven autopilot re-wins the deepened road.
    missionTicks: 300,                     // the beat: ~5 s of MISSION COMPLETE
    loopRamp: 0.1,                        // +10% threat speed per loop…
    loopRampMax: 1.5,                     // …capped at +50% (loop 5+): the ramped road stays winnable
    rosterDeepen: 1,                      // #7343: later loops fire denser roads (LOOP_ROSTER, saturating at loop 2); 0 = the mutant's world — the ramp stays speed-only
    boatFire: 105,
    // the rack (stage 1 of #7242): each weapon carries its own ammo/limits
    smokeStart: 2, oilStart: 2,
    smokeLife: 200, smokeR: 24,            // the cloud hovers in screen space
    enemySpin: 46,                         // ticks your oil steals an enemy's control
    pitPush: 0.8,                          // px/tick the interceptor pits you toward the verge
    rackCd: 36,                            // the rack fires on an interval — a held trigger is not a magazine dump
    // the weapons factory (#7242 stage 2): the intermission's assembly line.
    // The line is a conveyor across the top of the screen; weapons enter as
    // raw parts at facSpawnX and are SHIPPED to the enemy at facShipX. The
    // factory is the breather between road sections: nothing in it can kill.
    facLineY: 64,                          // the conveyor's row
    facLineV: 0.55,                        // px/tick the line feeds the chute
    facSpawnX: -18,                        // weapons enter off-screen left, as parts
    facShipX: 234,                         // past this the line has shipped them
    // the river run (#7242 stage 3): rubble falls at its own rate (a mutant
    // that stops it must turn the audit red), and the patrol boats keep their
    // own rhythm — the river fights back, unlike the factory floor. The
    // patrol closes at 4.4 px/tick, so its window (y 10..152) is ~32 ticks:
    // the interval must fit inside one pass or the boat sails past silent.
    rubbleV: 3.2,
    patrolFire: 24,
    points: {
        laker: 350, rambler: 400, sweeper: 600, killer: 750,
        traffic: 50, heli: 800, boat: 1000, bonus: 2000, crate: 250, stage: 1000,
        // the factory roster: the enemy's own hardware, built against you
        rocket: 400, tank: 600, chopper: 800, speedboat: 700,
        // the river roster: what the water carries against you
        mine: 300, patrol: 900,
    },
    distPer: 160, distPts: 5,
}

let uid = 0
// the rack order: vulcan cannon, missiles, smoke screen, oil layer
export const RACKS = ['gun', 'missile', 'smoke', 'oil']

// The factory roster: what the line builds. hp is the armor contract (the
// vulcan chews through it), pts the ledger's. Data, like everything else —
// script.js fires these off the stage clock.
export const FAC_TYPES = {
    rocket: { hp: 1, pts: 400 },
    tank: { hp: 3, pts: 600 },
    chopper: { hp: 2, pts: 800 },
    speedboat: { hp: 2, pts: 700 },
}

// The river roster (#7242 stage 3): what the water carries. SOLID things are
// the river itself — the gun answers to threats, not to the water: you dodge
// logs and rocks (and the bridge's own rubble), you shoot mines and patrol
// boats. hp/pts are the ledger's, like FAC_TYPES.
export const RIVER_TYPES = {
    log: { solid: true },
    rock: { solid: true },
    rubble: { solid: true },
    mine: { hp: 1, pts: 300 },
    patrol: { hp: 2, pts: 900 },
}
export const isSolidType = (t) => RIVER_TYPES[t] != null && RIVER_TYPES[t].solid === true

// the intermission tests — one place says what each intermission is
export const isFactory = (g) => STAGES[g.stage] != null && STAGES[g.stage].kind === 'factory'
export const isRiver = (g) => STAGES[g.stage] != null && STAGES[g.stage].kind === 'river'

// the loop ramp (#7242 stage 4): threat speed scales per loop, capped. Speed
// only — spawn data, fire cadence, tracking and the factory line are law.
export const loopRamp = (loop) => Math.min(1 + CFG.loopRamp * loop, CFG.loopRampMax)

// the stage's event table for a given loop (#7343): the merged script when
// the deepening is on, the base table when it is off (the mutant's world) —
// one resolver, so makeGame, every transition AND the DEV hook's stage jump
// agree on what spawnIdx walks.
export const scriptFor = (stage, loop) => (CFG.rosterDeepen ? stageEvents(stage, loop) : STAGES[stage].events)
// intermission two's two acts: the bridge (the road's last crossing, under
// demolition) and the river run (the car becomes a boat), split at bridgeTicks
export const inBridge = (g) => isRiver(g) && g.stageT < STAGES[g.stage].bridgeTicks
export const inRiver = (g) => isRiver(g) && g.stageT >= STAGES[g.stage].bridgeTicks

const E = (g, type, x, y, vy, extra = {}) => {
    const e = { id: `${type}-${uid++}`, type, x, y, vy, t: 0, hp: 1, state: 'run', ...extra }
    g.ents.push(e)
    return e
}

export function makeGame(stage = 0, loop = 0) {
    uid = 0
    // the gunboat stays in its river for either intermission — `gone` for the
    // whole factory floor and the whole bridge/river run, so nothing targets
    // or fires it there (the river run has its own patrol boats, as data)
    const inter = STAGES[stage] != null &&
        (STAGES[stage].kind === 'factory' || STAGES[stage].kind === 'river')
    return {
        tick: 0, stage, stageT: 0, spawnIdx: 0, d: 0, distMark: 0, loop,
        score: 0, lives: CFG.life, missiles: 0, gunUp: false,
        rack: 0, smoke: CFG.smokeStart, oilAmmo: CFG.oilStart,
        phase: 'drive',                    // drive | bonus | banner | mission | done
        bonusT: 0, bannerT: 0, missionT: 0,
        player: { x: 112, spin: 0, spinDrift: 0, offT: 0, dead: 0, invuln: 60, heat: 0, lock: 0, cd: 0, rcd: 0, dryCd: { missile: 0, smoke: 0, oil: 0 } },
        shots: [], eshots: [], missilesFly: [], oils: [], smokes: [], crates: [], parts: 0,
        ents: [],
        // the factory's assembly line (#7242 stage 2): weapons in build, and
        // the booked count of the ones the line shipped to the enemy
        line: [], shipped: 0,
        boat: { type: 'boat', state: inter ? 'gone' : 'run', y: -20, t: 0, vy: 0.9, respawnAt: 0 },
        events: [],
        // the stage's spawn table for THIS loop (#7343): loop 0 is the base
        // data; loop >= 1 merges the LOOP_ROSTER overlay (roads only). Resolved
        // here and re-resolved at every stage/loop transition — spawnIdx walks
        // it, and the sim never re-merges mid-stage.
        script: scriptFor(stage, loop),
        end: null,
    }
}

const onRoad = (x) => x > ROAD_L + 4 && x < ROAD_R - 4

function damage(g, why) {
    const p = g.player
    if (p.dead || p.invuln > 0 || g.end || g.phase !== 'drive') return
    p.dead = CFG.respawn
    g.lives--
    g.events.push({ type: 'death', why, x: p.x, y: PY })
    if (g.lives <= 0) { g.end = 'over'; g.phase = 'done' }
}

function killCredit(g, e) {
    e.state = 'dead'
    const pts = CFG.points[e.type] || 0
    g.score += pts
    g.events.push({ type: 'kill', kind: e.type, pts, x: Math.round(e.x), y: Math.round(e.y) })
}

function spawnScripted(g) {
    // the loop ramp scales THREAT speed at spawn — the Supporter is friendly
    // resupply and stays at its rhythm (the crate economy, and the slack
    // rule's proof, do not ramp); fire cadence and tracking are behavior,
    // not speed, and stay law on every loop. The table walked is the game's
    // resolved script for its loop (#7343): base on loop 0, deepened after.
    const ramp = loopRamp(g.loop)
    const evs = g.script
    while (g.spawnIdx < evs.length && evs[g.spawnIdx].t <= g.stageT) {
        const ev = evs[g.spawnIdx++]
        if (ev.type === 'laker') E(g, 'laker', ev.x, -20, 0.9 * ramp)
        else if (ev.type === 'rambler') E(g, 'rambler', ev.x, -20, 1.15 * ramp)
        else if (ev.type === 'sweeper') E(g, 'sweeper', ev.x, -20, 1.0 * ramp, { push: ev.push })
        else if (ev.type === 'killer') E(g, 'killer', ev.x, -20, 0.3 * ramp, { fire: 40 })
        else if (ev.type === 'traffic') E(g, 'traffic', ev.x, -24, 5.8 * ramp)
        else if (ev.type === 'heli') E(g, 'heli', ev.x, -18, 1.35 * ramp, { vx: ev.vx != null ? ev.vx * ramp : undefined, bombs: ev.bombs, fire: 18 })
        else if (ev.type === 'supporter') E(g, 'supporter', ev.x, H + 20, -1.5, { crate: ev.crate })
        // intermission two (#7242 stage 3): the bridge's demolition and the
        // river's own traffic. One spawn path, one clock — the acts are just
        // t values: bridge events fire below bridgeTicks, river events above.
        else if (ev.type === 'collapse') spawnCollapse(g, ev.x)
        else if (ev.type === 'log') E(g, 'log', ev.x, -20, (CFG.scroll + 0.4) * ramp, { vx: (ev.vx || 0.4) * ramp })
        else if (ev.type === 'rock') E(g, 'rock', ev.x, -20, CFG.scroll * ramp)
        else if (ev.type === 'mine') E(g, 'mine', ev.x, -20, CFG.scroll * ramp)
        else if (ev.type === 'patrol') E(g, 'patrol', ev.x, -20, 4.4 * ramp, { fire: CFG.patrolFire })
    }
}

// The demolition: a span falls AHEAD of the car and lands as rubble — solid,
// lane-blocking, scrolling at CFG.rubbleV. Data, never dice: the audit
// projects that the rubble may never seal all three lanes (the oil law,
// generalized to the bridge).
function spawnCollapse(g, x) {
    E(g, 'rubble', x, -30, CFG.rubbleV * loopRamp(g.loop), { hp: 1e9 })
    g.events.push({ type: 'collapse', x: Math.round(x) })
}

// The factory's line, fired off the intermission clock: every scripted weapon
// enters as raw parts at the left end and travels toward the chute. Same
// contract as the road — the table is the arcade's hand, the sim never rolls.
function spawnFactory(g) {
    const evs = g.script
    while (g.spawnIdx < evs.length && evs[g.spawnIdx].t <= g.stageT) {
        const ev = evs[g.spawnIdx++]
        const spec = FAC_TYPES[ev.type] || FAC_TYPES.rocket
        g.line.push({
            id: `fac-${ev.type}-${uid++}`, type: ev.type,
            x: CFG.facSpawnX, y: CFG.facLineY,
            hp: spec.hp, maxHp: spec.hp, build: 0,
            state: 'run', t: 0,
        })
        g.events.push({ type: 'facspawn', kind: ev.type })
    }
}

// The conveyor: weapons travel right, completing as they go. One that reaches
// the chute is SHIPPED to the enemy — a booked event, a missed opportunity,
// never a death (the factory is the breather between road sections).
function stepFactory(g) {
    const span = CFG.facShipX - CFG.facSpawnX
    for (const it of g.line) {
        if (it.state !== 'run') continue
        it.t++
        it.x += CFG.facLineV
        it.build = Math.max(0, Math.min(1, (it.x - CFG.facSpawnX) / span))
        if (it.x >= CFG.facShipX) {
            it.state = 'shipped'
            g.shipped++
            g.events.push({ type: 'ship', kind: it.type, x: CFG.facShipX, y: CFG.facLineY })
        }
    }
    g.line = g.line.filter((it) => it.state === 'run')
}

function fireGun(g, p) {
    if (p.cd > 0 || p.lock > 0 || p.spin > 0 || p.dead) return
    p.cd = g.gunUp ? CFG.gunCdUp : CFG.gunCd
    p.heat += CFG.heatPer
    if (p.heat >= CFG.heatMax) { p.lock = CFG.lockTicks; g.events.push({ type: 'overheat' }) }
    g.shots.push({ x: p.x, y: PY - 18 })
    g.events.push({ type: 'fire' })
}

function fireMissile(g, p) {
    if (g.missiles <= 0 || p.spin > 0 || p.dead) return false
    g.missiles--
    g.missilesFly.push({ x: p.x, y: PY - 14, vx: 0, vy: -CFG.missileV })
    g.events.push({ type: 'missile', left: g.missiles })
    return true
}

// A refusal the player should hear about (#11023 scout round 1): the rack
// names it once per interval instead of the trigger dying in silence. Each
// weapon keeps its OWN throttle — switching racks must not mute the next
// weapon's refusal — and the throttle is `p.dryCd`, never `p.rcd`: a dry
// press must not touch the firing cadence the proven campaign and the slack
// rule are proved against.
const rackDry = (g, kind, p) => {
    if ((p.dryCd[kind] || 0) > 0) return
    p.dryCd[kind] = CFG.rackCd
    g.events.push({ type: 'rackdry', kind })
}

// The weapons a scene refuses outright: the factory floor has no enemy fire
// for smoke and no wheels for oil, and the river washes a slick away. The
// chip wears this state before the trigger ever finds out.
export const rackInert = (g, rack) =>
    (rack === 2 && isFactory(g)) || (rack === 3 && (isFactory(g) || inRiver(g)))

// The rack fires what it is pointed at. The legacy `m` input bypasses the
// rack entirely (direct missile) — that is the proven campaign's path, and
// it stays byte-identical so the attract replay and the slack rule still mean
// what they meant. The vulcan keeps its own cooldown and buffered trigger;
// the other weapons fire on the rack interval (p.rcd) — a held trigger is a
// rhythm, not a magazine dump (the browser probe caught exactly that).
function fireRack(g, p) {
    if (p.spin > 0 || p.dead) return
    if (g.rack === 0) { fireGun(g, p); return }
    if (p.rcd > 0) return
    if (g.rack === 1) { if (fireMissile(g, p)) p.rcd = CFG.rackCd; else if (g.missiles <= 0) rackDry(g, 'missile', p) }
    else if (g.rack === 2) { if (fireSmoke(g, p)) p.rcd = CFG.rackCd }
    else if (g.rack === 3) { if (fireOil(g, p)) p.rcd = CFG.rackCd }
}

// Smoke screen: a cloud that hovers in screen space over the drop point.
// Enemy shots crossing it are annihilated — a defensive answer with a price,
// never a kill. Your own shots fly through (the cloud is not a wall for you).
// A road weapon: the factory floor has no enemy fire to answer, so it does
// not fire there — and spends nothing.
function fireSmoke(g, p) {
    if (isFactory(g)) { rackDry(g, 'smoke', p); return false }
    if (g.smoke <= 0) { rackDry(g, 'smoke', p); return false }
    g.smoke--
    g.smokes.push({ x: p.x, y: PY + 4, r: CFG.smokeR, t: 0 })
    g.events.push({ type: 'smoke', left: g.smoke })
    return true
}

// Oil layer: a slick behind the car. Wheeled enemies that touch it spin once
// per slick — the player's own oil contract, mirrored onto the road. A road
// weapon like smoke: no wheeled enemies on the factory floor, so no firing —
// and the river washes it away: a slick on moving water is not a trap, so it
// refuses to fire there and spends nothing.
function fireOil(g, p) {
    if (isFactory(g) || inRiver(g)) { rackDry(g, 'oil', p); return false }
    if (g.oilAmmo <= 0) { rackDry(g, 'oil', p); return false }
    g.oilAmmo--
    g.oils.push({ x: p.x, y: PY + 18, w: 38, vy: CFG.scroll, hit: false, mine: true })
    g.events.push({ type: 'oilpop', left: g.oilAmmo })
    return true
}

// The guncar boat is the one enemy the road cannon can never reach — it
// sits in the river, off the asphalt, and bullets only fly up the road.
function updateBoat(g) {
    const b = g.boat
    b.t++
    b.y += b.vy
    if (b.y > H + 20) { b.y = -20 }
    const p = g.player
    if (b.t % CFG.boatFire === 0 && b.y > 10 && b.y < 150 && !p.dead && g.phase === 'drive') {
        const dx = Math.max(-1.8, Math.min(1.8, (p.x - b.x) / 45))
        g.eshots.push({ x: b.x - 6, y: b.y + 6, vx: dx, vy: 2.5 })
        g.events.push({ type: 'boatfire', x: Math.round(b.x), y: Math.round(b.y) })
    }
}

function tickPlayer(g, inp) {
    const p = g.player
    if (p.cd > 0) p.cd--
    if (p.rcd > 0) p.rcd--
    for (const k in p.dryCd) if (p.dryCd[k] > 0) p.dryCd[k]--
    if (p.lock > 0) p.lock--
    if (p.cd <= 0 && p.lock <= 0) p.heat = Math.max(0, p.heat - CFG.heatCool)
    if (p.invuln > 0) p.invuln--
    if (p.dead > 0) {
        p.dead--
        if (p.dead === 0 && !g.end) {
            p.x = 112; p.spin = 0; p.offT = 0; p.heat = 0; p.lock = 0; p.rcd = 0; p.dryCd = { missile: 0, smoke: 0, oil: 0 }
            p.invuln = CFG.invuln
            g.events.push({ type: 'respawn', x: p.x })
        }
        return
    }
    if (p.spin > 0) {
        p.spin--
        p.x += p.spinDrift + Math.sin(g.tick * 0.5) * 1.1
    } else if (g.phase === 'drive') {
        if (inp.l) p.x -= CFG.steer
        if (inp.r) p.x += CFG.steer
    }
    p.x = Math.max(12, Math.min(210, p.x))
    // the factory floor is safe: the walls and the verge are road hazards,
    // and the intermission is the breather between road sections. The river
    // run is not safe — but its banks CLAMP the hull: no wall deaths there,
    // the water's contents are the danger. The bridge is the road's last
    // crossing: road rules (the wall is the water under the railing).
    if (isFactory(g)) {
        // nothing to do — the floor is the breather
    } else if (inRiver(g)) {
        p.x = Math.max(30, Math.min(194, p.x))
    } else {
        if (p.x < 16 || p.x > 204) damage(g, 'wall')
        if (onRoad(p.x)) p.offT = 0
        else {
            p.offT++
            if (p.offT % 20 === 0) g.events.push({ type: 'rumble' })
            if (p.offT >= CFG.offMax) damage(g, 'offroad')
        }
    }
}

function oilVsPlayer(g) {
    const p = g.player
    if (p.dead || p.spin > 0 || p.invuln > 0 || g.phase !== 'drive') return
    for (const o of g.oils) {
        if (o.hit || o.mine) continue     // your own rack oil is not a trap for yourself
        if (Math.abs(o.y - PY) < 12 && Math.abs(o.x - p.x) < o.w / 2 + 6) {
            o.hit = true
            p.spin = CFG.spin
            p.spinDrift = o.x < p.x ? 0.9 : -0.9
            g.events.push({ type: 'spin', x: Math.round(o.x), y: Math.round(o.y) })
        }
    }
}

function entsVsPlayer(g) {
    const p = g.player
    if (p.dead) return
    for (const e of g.ents) {
        if (e.state !== 'run') continue
        if (!(Math.abs(e.y - PY) < 16 && Math.abs(e.x - p.x) < 15)) continue
        if (e.type === 'sweeper') {
            const dir = e.push || (p.x >= e.x ? 1 : -1)
            p.x += dir * 1.6
            g.events.push({ type: 'push', dir, x: Math.round(p.x) })
        } else if (e.type === 'supporter') {
            // driving through the Supporter does nothing — shoot it
        } else if (p.invuln <= 0) {
            // the enemy survives the crash; only YOU die. No kill is booked
            // for the car that ran you over — the score ledger in
            // huntercheck would notice a kill credited to the victim.
            g.events.push({ type: 'crash', kind: e.type })
            damage(g, e.type)
        }
    }
}

function stepEnts(g) {
    const p = g.player
    for (const e of g.ents) {
        if (e.state === 'dead') continue
        e.t++
        e.y += e.vy
        if (e.vx) e.x += e.vx
        // the log rides the current, and the current hugs the banks
        if (e.type === 'log' && (e.x < ROAD_L + 13 || e.x > ROAD_R - 13)) {
            e.x = Math.max(ROAD_L + 13, Math.min(ROAD_R - 13, e.x))
            e.vx = -e.vx
        }
        if (e.type === 'supporter' && e.crate === null && e.y < -20) e.state = 'dead'
        if (e.y > H + 30 || e.y < -40) { e.state = 'gone'; continue }
        // your oil stole its control: it wobbles, tracks nothing, fires
        // nothing, pits nobody — the spin DURATION is the stolen control
        if (e.spin > 0) {
            e.spin--
            e.x += Math.sin(e.t * 0.6) * 1.3
            // the tanker keeps leaking while it spins — oil is its identity
            if (e.type === 'laker' && e.t % 22 === 0 && e.y > -8 && e.y < H - 10) {
                g.oils.push({ x: e.x, y: e.y + 10, w: 38, vy: CFG.scroll, hit: false })
                g.events.push({ type: 'oil', x: Math.round(e.x), y: Math.round(e.y) })
            }
            continue
        }
        if (e.type === 'laker' && e.t % 22 === 0 && e.y > -8 && e.y < H - 10) {
            g.oils.push({ x: e.x, y: e.y + 10, w: 38, vy: CFG.scroll, hit: false })
            g.events.push({ type: 'oil', x: Math.round(e.x), y: Math.round(e.y) })
        }
        if (e.type === 'rambler' && e.y > PY - 140 && e.y < PY - 20 && !p.dead) {
            const d = Math.sign(p.x - e.x)
            e.x += d * 0.9
        }
        // the black interceptor's PIT: alongside you, it shoves toward the
        // nearest verge — control theft, not a kill (the crash rule is the
        // crash rule). Oil stole its control? It cannot pit.
        if (e.type === 'rambler' && !p.dead && p.spin <= 0 && e.y >= PY - 20 && e.y <= PY + 18) {
            const edge = p.x < (ROAD_L + ROAD_R) / 2 ? -1 : 1
            p.x += edge * CFG.pitPush
            if (g.tick % 18 === 0) g.events.push({ type: 'pit', dir: edge })
        }
        // the killer and the river's patrol boat both fire back — the river
        // run is "dodge, SHOOT, reach the end", and the boats shoot first
        if ((e.type === 'killer' || e.type === 'patrol') && g.phase === 'drive') {
            e.fire--
            if (e.fire <= 0 && e.y > 10 && e.y < PY - 30 && !p.dead) {
                e.fire = e.type === 'patrol' ? CFG.patrolFire : 55
                g.eshots.push({ x: e.x, y: e.y + 14, vx: 0, vy: 3.1 })
                g.events.push({ type: e.type === 'patrol' ? 'patrolfire' : 'killerfire', x: Math.round(e.x), y: Math.round(e.y) })
            }
        }
        if (e.type === 'heli') {
            e.fire--
            if (e.fire <= 0 && e.bombs > 0 && e.y > 8 && e.y < 140 && !p.dead) {
                e.fire = 46
                e.bombs--
                g.eshots.push({ x: e.x, y: e.y + 8, vx: 0, vy: 4.3 })
                g.events.push({ type: 'bomb', x: Math.round(e.x) })
            }
        }
    }
    g.ents = g.ents.filter((e) => e.state !== 'gone')
}

// Your oil vs the road: one grab per slick (`hit`), control stolen for
// enemySpin ticks. The heli flies over it and the boat is not on the ents
// list — water and sky are answers to the slick.
function oilsVsEnts(g) {
    for (const e of g.ents) {
        if (e.state !== 'run' || e.type === 'heli' || e.spin > 0) continue
        for (const o of g.oils) {
            if (o.hit || !o.mine) continue
            if (Math.abs(o.y - e.y) < 12 && Math.abs(o.x - e.x) < o.w / 2 + 6) {
                o.hit = true
                e.spin = CFG.enemySpin
                g.events.push({ type: 'ospin', kind: e.type, x: Math.round(e.x), y: Math.round(e.y) })
            }
        }
    }
}

function stepShots(g) {
    for (const s of g.shots) s.y -= CFG.bulletV
    g.shots = g.shots.filter((s) => s.y > -12)
    for (const s of g.eshots) { s.x += s.vx; s.y += s.vy }
    g.eshots = g.eshots.filter((s) => s.y < H + 12 && s.x > -12 && s.x < W + 12)
    // the smoke screen annihilates incoming fire: an enemy shot crossing a
    // cloud is spent before it can reach the car. YOUR shots never check
    // against clouds — the smoke is not a wall for the one who laid it.
    for (const s of g.eshots) {
        for (const sm of g.smokes) {
            if (Math.hypot(s.x - sm.x, s.y - sm.y) < sm.r) {
                g.events.push({ type: 'smoked', x: Math.round(s.x), y: Math.round(s.y) })
                s.y = H + 99
                break
            }
        }
    }
    const p = g.player
    if (!p.dead && p.invuln <= 0 && g.phase === 'drive') {
        for (const s of g.eshots) {
            if (Math.abs(s.y - PY) < 12 && Math.abs(s.x - p.x) < 10) {
                s.y = H + 99
                damage(g, 'shot')
            }
        }
    }
    // gun bullets only answer to things on the road — the boat lives in the
    // river and never once has been hit by a road cannon (that is what the
    // missiles are for, and huntercheck pins this). On the river run the gun
    // answers to THREATS, not to the water: solids (log, rock, rubble) are
    // dodged, not shot.
    for (const s of g.shots) {
        for (const e of g.ents) {
            if (e.state !== 'run' || e.type === 'supporter' || isSolidType(e.type)) continue
            if (Math.abs(s.y - e.y) < 14 && Math.abs(s.x - e.x) < 11) {
                s.y = -99
                e.hp--
                if (e.hp <= 0) killCredit(g, e)
                else g.events.push({ type: 'hit', kind: e.type })
                break
            }
        }
        for (const e of g.ents) {
            if (e.state === 'run' && e.type === 'supporter' && e.crate) {
                if (Math.abs(s.y - e.y) < 18 && Math.abs(s.x - e.x) < 14) {
                    s.y = -99
                    g.crates.push({ kind: e.crate, x: e.x, y: e.y, vy: CFG.scroll })
                    e.crate = null
                    g.events.push({ type: 'cratedrop', kind: 'supporter' })
                }
            }
        }
        if (g.bonusT > 0 && g.bonusAlive && Math.abs(s.y - 96) < 12 && Math.abs(s.x - g.bonusX) < 16) {
            s.y = -99
            g.bonusAlive = false
            g.score += CFG.points.bonus
            g.events.push({ type: 'kill', kind: 'bonus', pts: CFG.points.bonus, x: Math.round(g.bonusX), y: 96 })
        }
        // the vulcan reaches the factory line: a shot that crosses a weapon
        // in build chips its armor, and the last chip books the kill
        for (const it of g.line) {
            if (it.state !== 'run') continue
            if (Math.abs(s.y - it.y) < 12 && Math.abs(s.x - it.x) < 11) {
                s.y = -99
                it.hp--
                if (it.hp <= 0) killCredit(g, it)
                else g.events.push({ type: 'hit', kind: it.type })
                break
            }
        }
    }
    // missiles home on any vehicle the gun cannot reach — cars, heli, boat —
    // on the factory's line when the intermission is up, and on the river's
    // threats; the water itself (solids) is not a target
    for (const m of g.missilesFly) {
        let best = null, bd = 1e9
        for (const e of g.ents) {
            if (e.state !== 'run' || e.type === 'supporter' || isSolidType(e.type)) continue
            const dd = Math.hypot(e.x - m.x, e.y - m.y)
            if (dd < bd) { bd = dd; best = e }
        }
        for (const it of g.line) {
            if (it.state !== 'run') continue
            const dd = Math.hypot(it.x - m.x, it.y - m.y)
            if (dd < bd) { bd = dd; best = it }
        }
        if (g.boat && g.boat.state === 'run') {
            const dd = Math.hypot(RIVER_X - m.x, g.boat.y - m.y)
            if (dd < bd) { bd = dd; best = { boat: true, x: RIVER_X, y: g.boat.y } }
        }
        if (g.bonusT > 0 && g.bonusX !== undefined) {
            const dd = Math.hypot(g.bonusX - m.x, 96 - m.y)
            if (dd < bd) { bd = dd; best = { bonus: true, x: g.bonusX, y: 96 } }
        }
        if (best) {
            const want = Math.atan2(best.y - m.y, best.x - m.x)
            let cur = Math.atan2(m.vy, m.vx)
            let diff = want - cur
            while (diff > Math.PI) diff -= Math.PI * 2
            while (diff < -Math.PI) diff += Math.PI * 2
            cur += Math.max(-0.16, Math.min(0.16, diff))
            const sp = Math.hypot(m.vx, m.vy)
            m.vx = Math.cos(cur) * sp
            m.vy = Math.sin(cur) * sp
        }
        m.x += m.vx; m.y += m.vy
    }
    g.missilesFly = g.missilesFly.filter((m) => m.y > -20 && m.y < H + 20 && m.x > -20 && m.x < W + 20)
    for (const m of g.missilesFly) {
        for (const e of g.ents) {
            if (e.state !== 'run' || isSolidType(e.type)) continue
            if (Math.abs(m.y - e.y) < 14 && Math.abs(m.x - e.x) < 12) {
                m.y = 1e9
                e.hp = 0
                killCredit(g, e)
            }
        }
        // the factory line answers to the missile too — one warhead, one weapon
        for (const it of g.line) {
            if (it.state !== 'run') continue
            if (Math.abs(m.y - it.y) < 14 && Math.abs(m.x - it.x) < 12) {
                m.y = 1e9
                it.hp = 0
                killCredit(g, it)
            }
        }
        if (g.boat && g.boat.state === 'run' && Math.abs(m.y - g.boat.y) < 14 && Math.abs(m.x - RIVER_X) < 16) {
            m.y = 1e9
            killCredit(g, g.boat)
            g.boat.state = 'dead'
            g.boat.respawnAt = g.stageT + 300
        }
        if (g.bonusT > 0 && g.bonusX !== undefined && g.bonusAlive && Math.abs(m.y - 96) < 14 && Math.abs(m.x - g.bonusX) < 16) {
            m.y = 1e9
            g.bonusAlive = false
            g.score += CFG.points.bonus
            g.events.push({ type: 'kill', kind: 'bonus', pts: CFG.points.bonus, x: Math.round(g.bonusX), y: 96 })
        }
    }
    // boat respawn while the stage keeps running
    if (g.boat.state === 'dead' && g.stageT >= g.boat.respawnAt) {
        g.boat.state = 'run'; g.boat.y = -20; g.boat.t = 0
        g.events.push({ type: 'boatback' })
    }
}

function stepOils(g) {
    for (const o of g.oils) o.y += o.vy
    g.oils = g.oils.filter((o) => o.y < H + 16)
}

function stepSmokes(g) {
    for (const sm of g.smokes) sm.t++
    g.smokes = g.smokes.filter((sm) => sm.t < CFG.smokeLife)
}

function stepCrates(g) {
    const p = g.player
    for (const c of g.crates) c.y += c.vy
    g.crates = g.crates.filter((c) => {
        if (!p.dead && Math.abs(c.y - PY) < 15 && Math.abs(c.x - p.x) < 15) {
            // g.missileTax is the slack rule's lever: the harness re-runs
            // the proven campaign with the Supporter's crate carrying fewer
            // missiles and requires the SAME script to still win.
            if (c.kind === 'missile') g.missiles += Math.max(0, 3 - (g.missileTax || 0))
            else if (c.kind === 'gun') g.gunUp = true
            else if (c.kind === 'smoke') g.smoke += 2
            else if (c.kind === 'oil') g.oilAmmo += 2
            g.score += CFG.points.crate
            g.events.push({ type: 'crate', kind: c.kind, pts: CFG.points.crate, x: Math.round(c.x) })
            if (c.kind === 'repair') { p.offT = 0; p.spin = 0 }
            return false
        }
        return c.y < H + 14
    })
}

// the last stage's clear books the MISSION COMPLETE beat instead of ending
// the run (#7242 stage 4): the world ends with it — nothing on the field can
// kill during the beat (the factory breather law, generalized) — and the
// loop begins after (phase 'mission', below)
function bookMissionComplete(g) {
    g.ents.length = 0
    g.eshots.length = 0
    g.shots.length = 0
    g.missilesFly.length = 0
    g.oils.length = 0
    g.smokes.length = 0
    g.crates.length = 0
    g.line.length = 0
    g.phase = 'mission'
    g.missionT = 0
    g.events.push({ type: 'missioncomplete', stage: g.stage, score: g.score })
}

function stepStage(g) {
    const p = g.player
    if (g.phase === 'drive') {
        // the factory floor does not scroll: no road, no distance points
        if (!isFactory(g)) {
            g.d += CFG.scroll
            const mark = Math.floor(g.d / CFG.distPer)
            if (mark > g.distMark) {
                g.score += CFG.distPts * (mark - g.distMark)
                g.events.push({ type: 'dist', pts: CFG.distPts * (mark - g.distMark) })
                g.distMark = mark
            }
        }
        g.stageT++
        if (isRiver(g) && g.stageT === STAGES[g.stage].bridgeTicks) {
            // the launch: the bridge ends, the car becomes a boat — the scene
            // swap is booked, never silent, and the bridge's world ends with
            // it (the river's own traffic starts firing from its own t values)
            g.ents.length = 0
            g.eshots.length = 0
            g.events.push({ type: 'launch' })
        }
        if (isFactory(g)) spawnFactory(g)
        else spawnScripted(g)
        if (g.stageT >= STAGES[g.stage].ticks) {
            if (isFactory(g) || isRiver(g)) {
                // the clock runs out: the intermission is over, back to the
                // road. No bonus crossing here — that one belongs to the
                // road. On the last stage the intermission books the MISSION
                // COMPLETE beat — the mission is complete, and it loops.
                g.score += CFG.points.stage
                g.events.push({ type: 'stageclear', pts: CFG.points.stage, stage: g.stage })
                if (g.stage >= STAGES.length - 1) bookMissionComplete(g)
                else { g.phase = 'banner'; g.bannerT = 0 }
            } else {
                g.phase = 'bonus'
                g.bonusT = 0
                g.bonusX = undefined
                g.bonusAlive = false
                g.events.push({ type: 'bonusstart', stage: g.stage })
            }
        }
    } else if (g.phase === 'bonus') {
        g.d += CFG.scroll * 0.4
        g.bonusT++
        if (g.bonusT === 40) {
            g.bonusX = -24
            g.bonusAlive = true
            g.events.push({ type: 'bonuscar', pts: CFG.points.bonus })
        }
        if (g.bonusAlive) g.bonusX += 2.6
        if (g.bonusAlive && g.bonusX > W + 24) g.bonusAlive = false
        if (g.bonusT >= CFG.bonusTicks) {
            g.score += CFG.points.stage
            g.events.push({ type: 'stageclear', pts: CFG.points.stage, stage: g.stage })
            if (g.stage >= STAGES.length - 1) bookMissionComplete(g)
            else {
                g.phase = 'banner'
                g.bannerT = 0
            }
        }
    } else if (g.phase === 'banner') {
        g.d += CFG.scroll * 0.2
        g.bannerT++
        if (g.bannerT >= CFG.bannerTicks) {
            g.stage++
            g.stageT = 0
            g.spawnIdx = 0
            g.script = scriptFor(g.stage, g.loop)   // the next stage's table for THIS loop (#7343)
            g.player.offT = 0
            g.player.heat = 0
            g.player.lock = 0
            g.boat = { type: 'boat', state: 'run', y: -20, t: 0, vy: 0.9, respawnAt: 0 }
            g.line.length = 0            // the line belongs to the intermission it fed
            // entering an intermission: the gunboat stays in its river
            if (isFactory(g) || isRiver(g)) { g.boat.state = 'gone' }
            if (isFactory(g)) g.shipped = 0
            g.smokes.length = 0           // the cloud belongs to the road it was laid on
            g.phase = 'drive'
            g.events.push({ type: 'stage', stage: g.stage, loop: g.loop })
        }
    } else if (g.phase === 'mission') {
        // the beat (#7242 stage 4): MISSION COMPLETE on the world clock — a
        // slow drift, the field cleared when it booked, nothing can kill.
        // Then the loop: the mission begins again inside the SAME credit —
        // score and lives carry, the world is rebuilt from data, and the
        // ramp wakes up (loopRamp reads g.loop). The car keeps its place and
        // gets the spawn immunity a fresh game gets.
        g.d += CFG.scroll * 0.2
        g.missionT++
        if (g.missionT >= CFG.missionTicks) {
            g.loop++
            g.stage = 0
            g.stageT = 0
            g.spawnIdx = 0
            g.script = scriptFor(g.stage, g.loop)   // the loop wakes: the deepened road (#7343)
            g.ents.length = 0
            g.eshots.length = 0
            g.shots.length = 0
            g.missilesFly.length = 0
            g.oils.length = 0
            g.smokes.length = 0
            g.crates.length = 0
            g.line.length = 0
            g.shipped = 0
            g.boat = { type: 'boat', state: 'run', y: -20, t: 0, vy: 0.9, respawnAt: 0 }
            const p2 = g.player
            p2.dead = 0
            p2.spin = 0
            p2.spinDrift = 0
            p2.offT = 0
            p2.heat = 0
            p2.lock = 0
            p2.invuln = 60
            g.phase = 'drive'
            g.events.push({ type: 'stage', stage: 0, loop: g.loop })
        }
    }
    void p
}

export function step(g, inp) {
    g.tick++
    if (g.end) return
    const p = g.player
    // the rack: w is an edge (±1 cycle), rk is an absolute select (HUD tap)
    if (inp && typeof inp.rk === 'number' && inp.rk >= 0 && inp.rk < RACKS.length && inp.rk !== g.rack) {
        g.rack = Math.floor(inp.rk)
        g.events.push({ type: 'rack', rack: g.rack })
    }
    if (inp && inp.w) {
        g.rack = (g.rack + (inp.w > 0 ? 1 : RACKS.length - 1)) % RACKS.length
        g.events.push({ type: 'rack', rack: g.rack })
    }
    if (p.cd > 0 && inp && inp.f && p.cd > 1) p.cd = 1      // buffered trigger
    if (inp && inp.f) fireRack(g, p)
    if (inp && inp.m) fireMissile(g, p)
    tickPlayer(g, inp || {})
    if (g.phase !== 'done') {
        if (g.boat && g.boat.state === 'run') updateBoat(g)
        stepEnts(g)
        if (isFactory(g) && g.phase === 'drive') stepFactory(g)
        stepShots(g)
        stepOils(g)
        stepSmokes(g)
        stepCrates(g)
        oilsVsEnts(g)
        oilVsPlayer(g)
        entsVsPlayer(g)
        stepStage(g)
    }
    g.events.splice(0, Math.max(0, g.events.length - 400))
}

export function stateHash(g) {
    let h = 2166136261
    const mix = (n) => {
        h ^= Math.round(n * 1000) & 0xffffffff
        h = Math.imul(h, 16777619)
    }
    mix(g.tick); mix(g.score); mix(g.lives); mix(g.missiles); mix(g.d); mix(g.player.x); mix(g.loop)
    mix(g.gunUp ? 1 : 0); mix(g.missilesFly.length); mix(g.shots.length); mix(g.oils.length)
    mix(g.rack); mix(g.smoke); mix(g.oilAmmo); mix(g.smokes.length)
    mix(g.ents.length); mix(g.boat ? g.boat.y : 0)
    mix(g.line.length); mix(g.shipped)
    for (const e of g.ents) { mix(e.y * 0.01 + e.x * 7) }
    for (const it of g.line) { mix(it.x * 3 + it.hp) }
    return (h >>> 0).toString(16)
}
