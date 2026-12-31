// THE SIM — Galaga in pure, deterministic ticks. No Math.random, no Date,
// no DOM: the same tick sequence in and out of a browser, which is what
// lets galactcheck audit the BEHAVIOUR (every path every tick) and lets
// the attract demo be the autopilot's own proven run.
//
// The behavior tree `decide(gs, e)` is the title's second muscle: a strict
// rule ladder, first match wins, every leaf naming a path from ./paths.js
// (an unknown name THROWS there, never falls through). Rule order is
// pinned by the harness: captives dive before anyone else; the tractor
// beam fires once per stage, never while a captive is already aboard.

import { resolvePath } from './paths.js'
import { W, H, MAX_STEP } from './paths.js'
import { buildStage, buildChallenge, rowY, colX, WAVES } from './waves.js'

export { W, H }

export const CFG = {
    life: 3,
    banner: 70,
    pSpeed: 2.3,
    pTop: 204,
    pBottom: 274,
    pStartX: 112,
    pStartY: 268,
    bulletV: 4.6,
    enemyBulletV: 1.65,
    fireCool: 6,
    maxShots: 2,
    doubleShots: 4,
    // THE PAIR (Namco 1981): the rescued fighter docks one hull beside the
    // live one — the pair is twice as wide (the arcade's risk/reward), its
    // volley leaves one shot per hull side by side, and a hit on it costs
    // ONE SHIP, not a life: the rescued hull was never a reserve.
    pairOff: 9,
    invuln: 100,
    deadT: 90,
    swayAmp: 6,
    swayPeriod: 150,
    diveBase: 120,
    divePerKill: 2,
    divePerWave: 8,
    diveMin: 42,
    // THE HIVE GROWS (Namco 1981: "the number of attackers coming at you at
    // any one time ... is gradually increased"): the simultaneous-diver cap
    // climbs with the climbing convoy counter — capBase through the first
    // rungs, one more every capEvery stages, never past capMax (gap
    // Galaga#0, #10889). periodFor tightens the turns; this widens the sky.
    capBase: 2,
    capEvery: 4,
    capMax: 4,
    escortPeriod: 64,
    beamPeriod: 700,
    beamOff: false,
    rescueDouble: true,
    maxCaptive: 6,
    // BONUS SHIP (Namco 1981): an extra fighter at 20,000 points, then one
    // every 60,000–80,000 more (dip-switch dependent). We take 70,000 — the
    // middle of the documented range — and cap at the same five fighters the
    // rescue pod caps at (#10761).
    bonusFirst: 20000,
    bonusEvery: 70000,
    r: { bee: 7, butterfly: 8, boss: 9, flag: 10, captive: 7, player: 5, scorpion: 8, stingray: 9, galaxian: 10 },
    hp: { bee: 1, butterfly: 1, boss: 2, flag: 4, captive: 1, scorpion: 1, stingray: 1, galaxian: 2 },
    // Captured fighter (Namco 1981, #10768): shooting YOUR captive is the
    // loss — a flat 500 in hold, 1,000 in its dive. The rescue pod comes
    // only from the Boss Galaga that holds it, shot down mid-dive.
    // SCORE TABLE (Namco 1981, #10768 item 3): the arcade's table reads as
    // TOTALS per rung, and the house convention is additive — a diving kill
    // pays score + scoreDive. The dive bonuses below are chosen so the
    // totals are the arcade's: bee 50/100, Butterfly (Ulysses) 80/160,
    // mid-tier boss 150/400 — and 800/1,600 while the boss holds a captive
    // (the ESCORT LADDER below, which pays its rungs as totals). The
    // Flagship rung stays ours (400/800) until a scout supplies the
    // arcade's number — fidelity beats invention.
    score: { bee: 50, butterfly: 80, boss: 150, flag: 400, captive: 500, captiveDive: 1000, rescue: 2000, scorpion: 1000, stingray: 2000, galaxian: 3000 },
    scoreDive: { bee: 50, butterfly: 80, boss: 250, flag: 800 },
    // ESCORT LADDER (Namco 1981, #10768): a Boss Galaga still holding a
    // LIVE captive is worth more — 800 in hold, 1,600 in its dive (the
    // original's 150/400/800/1600 ladder). Free or lose the captive and
    // the boss drops back to the plain 150/400.
    scoreEscort: { boss: 800 },
    scoreEscortDive: { boss: 1600 },
    // THE TRANSFORM (Namco 1981, #10768 item 2): from stage 4 the hive pulses
    // its front-line bees out of formation into the three-ship bonus set. The
    // set pays its flat rungs — scorpion 1,000 / stingray 2,000 / galaxian
    // 3,000 — and carries NO dive rung: the issue gives one number per ship,
    // so the house's additive dive bonus does not apply to the bonus set.
    transformAt: 300,
}

const sway = (gs) => Math.sin(gs.pt / CFG.swayPeriod * Math.PI * 2) * CFG.swayAmp
const alive = (e) => e.state !== 'dead' && e.state !== 'gone'

// The bonus set's rungs, left to right across the pulsed trio (#10768 item 2).
const TRANSFORM_SET = ['scorpion', 'stingray', 'galaxian']

export function makeGame(wave = 0) {
    const gs = {
        // `stage` is the RUN's convoy counter (Namco 1981: the set of stage
        // scripts repeats forever and the number keeps climbing — death is the
        // only ending). `wave` is the script index and cycles; stage never does.
        tick: 0, pt: 0, wave, stage: wave + 1, score: 0, lives: CFG.life,
        double: false, end: null, phase: 'banner', phaseT: CFG.banner,
        pending: null, events: [], shots: [], enemyShots: [], fallers: [],
        enemies: [], beamOwner: null, beamUsed: false, cap: null, escorts: [], kills: 0,
        nextDiveAt: 24, nextCol: 0, nextBonus: CFG.bonusFirst,
        player: { x: CFG.pStartX, y: CFG.pStartY, state: 'alive', deadT: 0, cool: 0, invuln: 60, carryX: 0 },
    }
    startStage(gs, wave)
    return gs
}

function startStage(gs, w) {
    gs.epoch = (gs.epoch || 0) + 1
    // CHALLENGING STAGE (Namco 1981): stage 3, then every fourth (7, 11,
    // 15...). 40 bees fly through in five groups of eight — they never
    // attack and never hold formation; the stage ends when the sky is clear.
    gs.challenge = gs.stage % 4 === 3
    const stage = gs.challenge ? buildChallenge() : buildStage(w, gs.escorts)
    gs.enemies = stage.map((e) => {
        const d = e.dir || 1
        const p = resolvePath(e.entry, gs.challenge
            ? { x: d > 0 ? -12 : W + 12, y: e.y, px: CFG.pStartX, py: CFG.pStartY, dir: d }
            : { x: colX(e.col), y: e.y, px: CFG.pStartX, py: CFG.pStartY, dir: 1 })
        return {
            ...e,
            seq: `${gs.epoch}:${e.id}`,
            hp: CFG.hp[e.kind],
            state: 'wait',
            x: p.fn(0)[0], y: p.fn(0)[1],
            path: p, uT: 0, base: null, fired: false, bandX: 0,
        }
    })
    gs.phase = 'banner'
    gs.phaseT = CFG.banner
    gs.pt = 0
    gs.timeLeft = gs.challenge ? 900 : WAVES[w].time
    gs.beamOwner = null
    gs.beamUsed = false
    gs.transformed = false
    gs.nextDiveAt = 24
    gs.nextCol = 0
    gs.enemyShots = []
    gs.fallers = []
    gs.shots = []
}

// ---------------------------------------------------------- the behavior tree ----
// One ladder, first rule that fires wins. decide() may ONLY look at gs —
// it is a pure function of the world snapshot, so the harness can lift it
// out of the running game and interrogate the exact moment of a decision.
export function decide(gs, e) {
    if (e.state !== 'hold' || gs.phase !== 'play' || gs.cap) return null
    const t = gs.pt

    // RULE 1 — the captive dives first. A captured fighter wants the
    // player dead worse than the hive does (and dives first so the
    // rescue window actually opens).
    if (e.kind === 'captive') {
        if (t % CFG.escortPeriod === (e.col * 9) % CFG.escortPeriod) {
            return { type: 'dive', path: 'zig', dir: e.col % 2 ? -1 : 1 }
        }
        return null
    }

    // RULE 2 — the Flagship's tractor beam: once per stage, never with a
    // captive already aboard, never while another beam owns the sky.
    if (e.kind === 'flag') {
        if (!CFG.beamOff && !gs.beamUsed && !gs.beamOwner && !hasCaptive(gs) && t >= CFG.beamPeriod && t % 30 === 0) {
            return { type: 'beam' }
        }
        // RULE 2b — with the stage collapsing, a Flagship goes down swinging.
        if (foesLeft(gs) <= 3) return { type: 'dive', path: 'swoop', dir: e.col % 2 ? -1 : 1 }
        return null
    }

    // RULE 3 — the dive roster: the tree hands out turns via gs.nextDiveAt
    // (per-enemy modulo was a swarm flood no pilot could read), never while
    // a captive leads the formation (that is the rescue window Rule 1
    // opens), and never more than capFor(gs) divers in the sky at once.
    if (e.kind === 'flag' || e.kind === 'captive') return null
    if (hasCaptive(gs)) return null
    if (t >= gs.nextDiveAt) {
        // THE HIVE GROWS (Namco 1981: "the number of attackers coming at
        // you at any one time ... is gradually increased"): the cap climbs
        // with the climbing convoy counter — 2 through the first loop, 3
        // from stage 5, 4 from stage 9. Commits stay spaced by periodFor,
        // so a higher cap is never a flood: the turns keep their distance
        // and the pincer keeps its readable answer — the sky just holds
        // more of it.
        if (gs.enemies.filter((en) => en.state === 'dive').length >= capFor(gs)) return null
        const cands = gs.enemies.filter((en) => en.state === 'hold' && en.kind !== 'flag' && en.kind !== 'captive')
        const rot = cands.filter((en) => en.col >= gs.nextCol)
        const pick = (rot.length ? rot : cands)[0]
        if (pick && pick.id === e.id) {
            // at the TOP RUNG the circling pattern leaves the boss tier:
            // even-column Butterflies fly the loop too — the original's
            // "circling up from behind" (crossfire comes from the column
            // rotation; corner traps stay out by the wall-column rule).
            // Scoped to the Butterfly tier: the Bee's swoop is the Bee's
            // run at every stage.
            const circling = e.kind === 'butterfly' && capFor(gs) >= CFG.capMax
            const path = e.kind === 'boss' ? (e.col % 2 ? 'zig' : 'loop')
                : e.col % 2 ? 'zig'
                    : circling ? 'loop' : 'swoop'
            return { type: 'dive', path, dir: colX(e.col) < W / 2 ? 1 : -1 }
        }
    }
    return null
}

export const hasCaptive = (gs) => gs.enemies.some((e) => e.kind === 'captive' && alive(e))
export const foesLeft = (gs) => gs.enemies.filter((e) => alive(e) && e.kind !== 'flag').length

function commit(gs, e, act) {
    const sx = colX(e.col) + sway(gs)
    const ctx = { x: sx, y: e.y, px: gs.player.x, py: gs.player.y, dir: act.dir || 1, slot: { x: sx, y: e.y } }
    if (act.type === 'beam') {
        e.state = 'beam'
        e.path = resolvePath('beam', ctx)
        gs.beamOwner = e.id
        gs.beamUsed = true
        gs.events.push({ type: 'beam', id: e.id })
    } else {
        e.state = 'dive'
        e.path = resolvePath(act.path, ctx)
        e.fired = false
        gs.nextDiveAt = gs.pt + periodFor(gs)
        gs.nextCol = e.col + 1
        gs.events.push({ type: 'dive', id: e.id, kind: e.kind, path: act.path })
    }
    e.uT = 0
    e.base = { x: sx, y: e.y }
    // THE CAPTOR PAIR dives together (Namco 1981): the captive's dive pulls
    // its Boss Galaga down with it — that pair IS the rescue window. Forced
    // on the APPLY side: decide()'s tree never commits a second diver while
    // a captive holds the stage (Rule 3), so the tree's pins stay intact and
    // the exception lives in the hands, not in the mind.
    if (act.type === 'dive' && e.kind === 'captive' && e.captor) {
        const boss = gs.enemies.find((en) => en.id === e.captor)
        if (boss && alive(boss) && boss.state === 'hold') {
            commit(gs, boss, { type: 'dive', path: boss.col % 2 ? 'zig' : 'loop', dir: colX(boss.col) < W / 2 ? 1 : -1 })
        }
    }
}

// the dive clock ramps on the CLIMBING convoy counter, so the pressure keeps
// building past the first loop (stage 1 ramps exactly as wave 0 always did)
const periodFor = (gs) => Math.max(CFG.diveMin, CFG.diveBase - gs.kills * CFG.divePerKill - (gs.stage - 1) * CFG.divePerWave)

// THE HIVE GROWS (gap Galaga#0, #10889): the other half of the ramp —
// periodFor tightens the turns, capFor widens the sky. The cap is the
// arcade's "attackers ... gradually increased": 2 through the first loop,
// +1 every capEvery stages, capped at capMax. Pure function of gs.stage,
// so the harness can interrogate the ladder without flying a run.
export const capFor = (gs) => Math.min(CFG.capMax, CFG.capBase + Math.floor((gs.stage - 1) / CFG.capEvery))

function killEnemy(gs, e) {
    const diving = e.state === 'dive' || e.state === 'beam'
    e.state = 'dead'
    gs.kills++
    let pts
    if (gs.challenge) {
        // CHALLENGING STAGE scoring (Namco 1981): 100 per bee; clearing a
        // group of eight pays a bonus that grows with the challenge number
        // (challenge #n is stage 4n-1, so n = (stage+1)/4); all 40 is PERFECT.
        pts = 100
        const group = gs.enemies.filter((o) => o.group === e.group)
        if (group.every((o) => o.state === 'dead')) {
            const n = (gs.stage + 1) / 4
            const tier = n <= 2 ? 1000 : n <= 4 ? 1500 : n <= 6 ? 2000 : 3000
            pts += tier
            gs.events.push({ type: 'bonus', n, pts: tier })
        }
        if (gs.enemies.every((o) => o.state === 'dead')) {
            pts += 10000
            gs.events.push({ type: 'perfect' })
        }
    } else if (e.kind === 'captive') {
        // THE LOSS (Namco 1981): your own captive pays a flat 500 in hold,
        // 1,000 in its dive — and drops NOTHING. The pod belongs to the
        // boss-rescue branch below, never to the captive's own death.
        pts = diving ? CFG.score.captiveDive : CFG.score.captive
    } else if (e.kind === 'boss' && e.holds && e.holds.some((id) => {
        const c = gs.enemies.find((o) => o.id === id)
        return c && alive(c)
    })) {
        // ESCORT LADDER (Namco 1981, #10768): the boss still holding a LIVE
        // captive pays the escort rung — 800 in hold, 1,600 in its dive.
        // A freed ('gone') or shot-down captive returns it to 150/400.
        pts = diving ? CFG.scoreEscortDive[e.kind] : CFG.scoreEscort[e.kind]
    } else {
        pts = CFG.score[e.kind] + (diving ? CFG.scoreDive[e.kind] || 0 : 0)
    }
    gs.score += pts
    gs.events.push({ type: 'kill', id: e.id, kind: e.kind, x: e.x, y: e.y, pts })
    awardShips(gs)
    if (gs.beamOwner === e.id) gs.beamOwner = null
    if (e.kind === 'boss' && diving && e.holds && e.holds.length) {
        // RESCUE (Namco 1981, #10768): the Boss Galaga holding your fighter
        // is shot down WHILE DIVING WITH IT — every captive it holds is
        // freed and falls as a catchable fighter (the catch pays +2,000, a
        // life and the DOUBLE). Shot outside its dive window: no rescue —
        // the captive stays aboard. Freed captives are 'gone', not dead:
        // they were released, not shot down, so they pay nothing.
        for (const cid of e.holds) {
            const cap = gs.enemies.find((en) => en.id === cid)
            if (cap && alive(cap)) {
                cap.state = 'gone'
                gs.fallers.push({ x: e.x, y: e.y, vy: 1.3 })
                gs.events.push({ type: 'fighterloose', x: e.x, y: e.y })
            }
        }
    }
}

// BONUS SHIP (Namco 1981, #10761): every time the score crosses a threshold
// — the first at 20,000, then one every 70,000 more (the middle of the
// arcade's documented 60k–80k dip-switch range) — the player earns a spare
// fighter, capped at the same five the rescue pod caps at. Called after
// every score change so no payout path can dodge the rule.
function awardShips(gs) {
    while (gs.score >= gs.nextBonus) {
        gs.lives = Math.min(5, gs.lives + 1)
        gs.nextBonus += CFG.bonusEvery
        gs.events.push({ type: 'bonusShip', score: gs.score, lives: gs.lives })
    }
}

// The player's hull centres: one when single, two when the pair is docked.
const playerHulls = (gs) => (gs.double ? [gs.player.x - CFG.pairOff, gs.player.x + CFG.pairOff] : [gs.player.x])

function hurtPlayer(gs, cause, hullX = null) {
    const p = gs.player
    if (p.state !== 'alive' || p.invuln > 0) return
    // THE PAIR'S LAW (Namco 1981): a hit on the dual fighter costs ONE SHIP,
    // not a life — the rescued hull was never a reserve. The struck hull
    // blows; the other carries on as the single fighter from where it stands,
    // and the sky's shots clear with the same mercy a death gets.
    if (gs.double) {
        const lost = hullX === null ? p.x - CFG.pairOff : hullX
        p.x = lost === p.x - CFG.pairOff ? p.x + CFG.pairOff : p.x - CFG.pairOff
        p.x = Math.max(10, Math.min(W - 10, p.x))       // the single fighter's clamp
        p.invuln = Math.max(p.invuln, 40)               // a breath of grace: one
                                                        // dive must not eat both hulls
        gs.double = false
        gs.enemyShots = []
        gs.events.push({ type: 'pairlost', cause, x: lost, y: p.y })
        return
    }
    p.state = 'dead'
    p.deadT = CFG.deadT
    gs.lives--
    gs.enemyShots = []
    gs.events.push({ type: 'death', cause, x: p.x, y: p.y })
}

function endStage(gs, reason) {
    gs.pending = { reason, t: 50 }
    gs.phase = 'banner'
}

// ------------------------------------------------------------------ the tick ----
export function step(gs, input = {}) {
    gs.tick++

    if (gs.pending) {
        if (--gs.pending.t > 0) return harvest(gs)
        const { reason } = gs.pending
        gs.pending = null
        if (reason === 'dead' || gs.lives <= 0) { gs.end = 'dead'; return harvest(gs) }
        if (reason === 'clear') {
            // THE CONVOY LOOP NEVER ENDS: the stage scripts cycle and the
            // convoy counter climbs forever (the arcade's rule — a win screen
            // after three stages was ours, never the original's).
            gs.wave = (gs.wave + 1) % WAVES.length
            gs.stage++
            startStage(gs, gs.wave)
            gs.events.push({ type: 'stage', wave: gs.wave, stage: gs.stage, challenge: gs.challenge })
            return harvest(gs)
        }
        if (reason === 'capture') {
            if (gs.escorts.length < CFG.maxCaptive) {
                gs.escorts.push({ aboard: true })
                gs.events.push({ type: 'takerest', n: gs.escorts.length })
            }
            startStage(gs, gs.wave)
            const p = gs.player
            p.state = 'alive'; p.x = CFG.pStartX; p.y = CFG.pStartY; p.invuln = CFG.invuln
            return harvest(gs)
        }
        return harvest(gs)
    }

    if (gs.phase === 'banner') {
        if (--gs.phaseT > 0) return harvest(gs)
        gs.phase = 'play'
        gs.events.push({ type: 'go' })
    }
    gs.pt++
    gs.timeLeft--

    // ---- player ----
    const p = gs.player
    if (p.invuln > 0) p.invuln--
    if (p.cool > 0) p.cool--
    if (p.state === 'alive') {
        const s = CFG.pSpeed
        if (input.l) p.x -= s
        if (input.r) p.x += s
        if (input.u) p.y -= s
        if (input.d) p.y += s
        // the pair's outer hulls stay on screen: the clamp widens with the
        // dock (a hull is 7 px half-wide at the wing band)
        const edge = gs.double ? CFG.pairOff + 7 : 10
        p.x = Math.max(edge, Math.min(W - edge, p.x))
        p.y = Math.max(CFG.pTop, Math.min(CFG.pBottom, p.y))
        const max = gs.double ? CFG.doubleShots : CFG.maxShots
        const want = gs.double ? 2 : 1
        if (input.f && p.cool <= 0 && gs.shots.length + want <= max) {
            // TWO SHOTS SIDE BY SIDE (Namco 1981): one per hull, never stacked
            // in one column — the pair doubles the formation's hits, visibly
            gs.shots.push({ x: p.x - (gs.double ? CFG.pairOff : 0), y: p.y - 10 })
            if (gs.double) gs.shots.push({ x: p.x + CFG.pairOff, y: p.y - 10 })
            p.cool = CFG.fireCool
            gs.events.push({ type: 'fire', x: p.x, y: p.y })
        }
    } else if (p.state === 'dead') {
        if (--p.deadT <= 0) {
            if (gs.lives <= 0) { endStage(gs, 'dead'); return harvest(gs) }
            p.state = 'alive'; p.x = CFG.pStartX; p.y = CFG.pStartY; p.invuln = CFG.invuln
        }
    } else if (p.state === 'carried') {
        p.y -= 2.4
    }

    // ---- enemies: every state of every enemy, every tick ----
    for (const e of gs.enemies) {
        if (!alive(e)) continue
        const d = decide(gs, e)
        if (d) commit(gs, e, d)

        if (e.state === 'wait') {
            if (gs.pt >= e.startTick) e.state = 'entry'
            continue
        }
        if (e.state === 'entry') {
            e.uT++
            const u = e.uT / e.path.ticks
            if (u >= 1) {
                // a fly-through (Challenging Stage) leaves the screen and is
                // retired; everything else snaps to its formation slot
                if (e.path.end === 'side') e.state = 'gone'
                else { e.state = 'hold'; e.x = colX(e.col) + sway(gs); e.y = e.y0 || rowY(e.row) }
            }
            else { const q = e.path.fn(u); e.x = q[0]; e.y = q[1] }
            continue
        }
        if (e.state === 'hold') {
            const tx = colX(e.col) + sway(gs), ty = rowY(e.row)
            const d = Math.hypot(tx - e.x, ty - e.y)
            // eased formation entry: a bee that looped home lands where its
            // commit-time sway was, the slot drifts — ease in at <= 3/t
            // instead of snapping 9 px in one tick
            if (d > 3.2) { const k = 3 / d; e.x += (tx - e.x) * k; e.y += (ty - e.y) * k }
            else { e.x = tx; e.y = ty }
            continue
        }
        if (e.state === 'return') {
            e.uT++
            const u = e.uT / e.path.ticks
            if (u >= 1) { e.state = 'hold'; e.x = colX(e.col) + sway(gs); e.y = rowY(e.row) }
            else { const q = e.path.fn(u); e.x = q[0]; e.y = q[1] }
            continue
        }

        // dive / beam / carry: advance the scripted path
        e.uT++
        const u = e.uT / e.path.ticks
        const inBand = e.path.band && u >= e.path.band[0] && u <= e.path.band[1]
        if (e.state === 'beam' && inBand) {
            const q = e.path.fn(u)
            e.bandX = q[0]
            // the band is a trapezoid: narrow at the hull, wide at the skirt
            const depth = (p.y - q[1] - 8) / 46
            const half = 6 + 11 * Math.max(0, Math.min(1, depth))
            // the beam takes whichever hull stands in it (Namco 1981: a beam
            // aimed at the middle of the pair takes one ship) — and the
            // capture breaks the pair
            const hull = p.state === 'alive' && p.y >= q[1] + 8 && p.y <= q[1] + 54
                ? playerHulls(gs).find((hx) => Math.abs(hx - q[0]) < half) : undefined
            if (hull !== undefined) {
                p.state = 'carried'; p.carryX = q[0]
                gs.lives--
                gs.double = false
                gs.cap = { id: e.id, t: 0 }
                gs.events.push({ type: 'captured', x: hull, y: p.y })
            }
        }
        if (p.state === 'carried') { if (p.carryX) p.x = p.carryX; p.y -= 2.4 }
        if (u >= 1) {
            if (e.path.end === 'anchor') {
                e.state = 'hold'
            } else if (e.state === 'carry') {
                if (gs.cap) {
                    gs.cap = null
                    endStage(gs, gs.lives > 0 ? 'capture' : 'dead')
                }
                e.state = 'dead'
            } else {
                e.state = 'return'
                e.path = resolvePath('rejoin', { x: e.x, y: e.y, slot: { x: colX(e.col), y: rowY(e.row) }, dir: 1 })
                e.uT = 0
            }
            continue
        }
        const q = e.path.fn(u)
        e.x = q[0]; e.y = q[1]
        if (e.transformTo && e.state === 'dive' && u >= 0.5) {
            // the pulse's midpoint: the ship becomes its set rung — hp and
            // radius re-read from CFG at the swap. A bee dies to one hit at
            // full hp, so nothing heals here; the galaxian tier simply
            // arrives armored (hp 2).
            e.kind = e.transformTo
            e.hp = CFG.hp[e.kind]
            e.transformTo = null
            gs.events.push({ type: 'transform', id: e.id, kind: e.kind, x: e.x, y: e.y })
        }
        if (e.state === 'beam' && inBand && p.state === 'carried') { e.bandX = q[0]; p.carryX = q[0] }
        // divers lead the player — but never at point-blank range: the
        // bullet is dodgeable or it is not a game
        if ((e.state === 'dive' || (e.state === 'beam' && !inBand)) && !e.fired && u > 0.42 && u < 0.62 && e.y < p.y - 44 && e.kind !== 'flag') {
            e.fired = true
            // diver fire drops NEARLY straight — it threatens a lane, it
            // does not hunt. A tracking bullet plus a diving shooter is a
            // pincer no dodge window survives.
            const vx = Math.max(-0.55, Math.min(0.55, (p.x - e.x) * 0.01))
            const vy = Math.sqrt(Math.max(0.25, CFG.enemyBulletV * CFG.enemyBulletV - vx * vx))
            gs.enemyShots.push({ x: e.x, y: e.y + 6, vx, vy })
        }
        if (e.state === 'beam' && gs.cap && gs.cap.id === e.id && u > 0.91) {
            e.state = 'carry'
            e.path = resolvePath('carry', { x: e.x, y: e.y, dir: 1 })
            e.uT = 0
        }
    }

    // THE TRANSFORM (Namco 1981, #10768 item 2): from stage 4 the hive pulses
    // its front line out of formation into the three-ship bonus set. Once per
    // stage, at the first tick past CFG.transformAt where the trio is all
    // HOLDING: the three row-0 bees nearest the field centre (the tightened
    // grid ties cols 3/4 at 9px and cols 2/5 at 27px from centre; ties go to
    // the higher column, so the trio is 3, 4, 5 — SWARM's front line is
    // columns 2–5) commit to the pulse path, each transformed at the path's
    // midpoint into
    // its set rung, left to right scorpion / stingray / galaxian. Apply-side
    // (the captor-pair idiom): decide()'s tree is untouched — the exception
    // lives in the hands, not the mind, and the TREE PINS survive by
    // construction. A Challenging Stage carries no formation and the boss
    // scripts carry no bees — neither pulses.
    if (!gs.transformed && gs.phase === 'play' && !gs.challenge && gs.stage >= 4 && gs.pt >= CFG.transformAt) {
        const front = gs.enemies.filter((e) => e.kind === 'bee' && e.row === 0 && alive(e))
        front.sort((a, b) => Math.abs(colX(a.col) - W / 2) - Math.abs(colX(b.col) - W / 2) || b.col - a.col)
        const trio = front.slice(0, 3)
        if (trio.length === 3 && trio.every((e) => e.state === 'hold')) {
            gs.transformed = true
            trio.sort((a, b) => a.col - b.col)
            trio.forEach((e, i) => {
                e.transformTo = TRANSFORM_SET[i]
                commit(gs, e, { type: 'dive', path: 'pulse', dir: colX(e.col) < W / 2 ? -1 : 1 })
            })
            gs.events.push({ type: 'transformpulse', stage: gs.stage })
        }
    }

    // ---- fighter falling after its escort died ----
    for (const f of gs.fallers) {
        f.y += f.vy
        if (p.state === 'alive' && playerHulls(gs).some((hx) => Math.hypot(hx - f.x, p.y - f.y) < CFG.r.player + 7)) {
            f.got = true
            gs.score += CFG.score.rescue
            gs.lives = Math.min(5, gs.lives + 1)
            if (CFG.rescueDouble) gs.double = true
            gs.events.push({ type: 'rescued', x: f.x, y: f.y })
            awardShips(gs)
        }
    }
    gs.fallers = gs.fallers.filter((f) => !f.got && f.y < H + 12)

    // ---- bullets ----
    for (const b of gs.shots) b.y -= CFG.bulletV
    gs.shots = gs.shots.filter((b) => b.y > -12)
    for (const b of gs.enemyShots) { b.x += b.vx; b.y += b.vy }
    gs.enemyShots = gs.enemyShots.filter((b) => b.y < H + 12 && b.y > -12 && b.x > -12 && b.x < W + 12)

    for (const b of gs.shots) {
        for (const f of gs.fallers) {
            if (Math.hypot(b.x - f.x, b.y - f.y) < 8) {
                b.hit = true; f.got = true
                gs.events.push({ type: 'lostfighter', x: f.x, y: f.y })
            }
        }
        for (const e of gs.enemies) {
            if (!alive(e) || e.state === 'wait') continue
            if (Math.hypot(b.x - e.x, b.y - e.y) < CFG.r[e.kind] + 2) {
                b.hit = true
                e.hp--
                if (e.hp <= 0) killEnemy(gs, e)
                else gs.events.push({ type: 'hit', id: e.id, x: b.x, y: b.y })
                break
            }
        }
    }
    gs.shots = gs.shots.filter((b) => !b.hit)

    // ---- player: enemy bodies and shots ----
    if (p.state === 'alive' && p.invuln <= 0) {
        for (const b of gs.enemyShots) {
            // the pair has TWO hitboxes (Namco 1981): a shot between the
            // hulls can miss both — the width is the trade, not a tax
            const hull = playerHulls(gs).find((hx) => Math.hypot(hx - b.x, p.y - b.y) < CFG.r.player + 2)
            if (hull !== undefined) { b.hit = true; hurtPlayer(gs, 'shot', hull); break }
        }
        gs.enemyShots = gs.enemyShots.filter((b) => !b.hit)
        if (p.state === 'alive') {
            for (const e of gs.enemies) {
                // the bonus round never collides — its bees are targets, not
                // threats (Namco's framing: a stage made purely for scoring)
                if (gs.challenge || !alive(e) || e.state === 'wait' || e.state === 'hold' || e.state === 'carry') continue
                const hull = playerHulls(gs).find((hx) => Math.hypot(hx - e.x, p.y - e.y) < CFG.r.player + CFG.r[e.kind])
                if (hull !== undefined) { hurtPlayer(gs, e.kind, hull); break }
            }
        }
    }
    // ---- stage clear ----
    if (!gs.pending && gs.phase === 'play' && !gs.enemies.some(alive) && !gs.cap) {
        gs.events.push({ type: 'clear', wave: gs.wave })
        endStage(gs, 'clear')
    }
    if (!gs.pending && gs.timeLeft <= 0 && gs.phase === 'play' && !gs.cap) {
        // the stage clock ends the STAGE, not the player (classic Galaga):
        // the survivors self-destruct, 25 each, and the next wave begins
        for (const e of gs.enemies) {
            if (!alive(e)) continue
            if (gs.challenge) { e.state = 'gone'; continue } // survivors just leave; no self-destruct payout
            e.state = 'dead'
            gs.kills++
            gs.score += 25
            gs.events.push({ type: 'kill', id: e.id, kind: e.kind, x: e.x, y: e.y, pts: 25, timeout: true })
        }
        awardShips(gs)
        gs.events.push({ type: 'timeout' })
        endStage(gs, 'clear')
    }
    return harvest(gs)
}

const harvest = (gs) => { if (gs.events.length > 300) gs.events.splice(0, gs.events.length - 300); return gs }

const STATE_IDX = { wait: 0, entry: 1, hold: 2, dive: 3, beam: 4, return: 5, carry: 6, dead: 7, gone: 8 }
const PSTATE = { alive: 0, dead: 1, carried: 2 }

export function stateHash(gs) {
    const nums = [gs.tick, gs.pt, gs.wave, gs.stage, gs.score, gs.lives, gs.double ? 1 : 0, gs.phase === 'play' ? 1 : 0, gs.player.x, gs.player.y, PSTATE[gs.player.state]]
    for (const e of gs.enemies) nums.push(STATE_IDX[e.state], Math.round(e.x * 8), Math.round(e.y * 8), e.hp)
    for (const b of gs.shots) nums.push(Math.round(b.x * 8), Math.round(b.y * 8))
    for (const b of gs.enemyShots) nums.push(Math.round(b.x * 8), Math.round(b.y * 8))
    let h = 2166136261
    for (const n of nums) {
        const v = typeof n === 'string' ? n.length : Math.round(n * 1000)
        h ^= v
        h = Math.imul(h, 16777619)
    }
    return h >>> 0
}
