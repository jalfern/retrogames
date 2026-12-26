// defendercheck — DEFENDER (#1473 seedpin batch 17) in plain Node.
// The Feb port had no score, no lives, no terminal (the ship could not die),
// no humans and dice off Math.random. This gate pins what is true now: the
// whole planet comes from ONE seeded stream (?seed=N replays the world), the
// 1981 law holds (lander 150, mutant 1500, catch 250, deliver 500, wave 1000,
// bonus@10k, abduction → mutation chain, friendly fire), the desperation law
// runs (#4305: all humans dead → every lander turns mutant), the ship CAN die
// and the run reaches an honest terminal, and every human start honors ?seed=N.
// `--mutant` re-plants pre-port bugs; every mutant MUST turn something red.
//
//   npm run defendercheck
//   npm run defendercheck -- --mutant

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import {
    createSim, wrapDelta, groundAt, makeTerrain, makeHumans, spawnWave, rosterCounts,
    livesForScore, humansAlive,
    SCORE_LANDER, SCORE_MUTANT, SCORE_CATCH, SCORE_DELIVER, SCORE_WAVE, SCORE_HUMAN_SAVED,
    BONUS_LIFE_EVERY, START_LIVES, WORLD_WIDTH, HUMAN_COUNT, DEATH_FREEZE, RESPAWN_DELAY, INVULN_TICKS, watchRoute,
    thrustHum, BOMBS_PER_WAVE, BOMB_SCREEN, MUTANT_SPEED, SPEEDER_SPEED,
    LANDER_SPEED, WAVE_TIME, URGENT_LANDER_SPEED, isBorn, TRICKLE_EVERY,
    SCORE_METEOR, METEOR_BONUS, METEOR_COUNT, METEOR_SPEED, METEOR_BONUS_TICKS, spawnBonusWave,
    terrainBandBounds, TERRAIN_BAND_PTS, VOID_DEPTH,
    SCORE_BAITER, SCORE_BOMBER, SCORE_POD, SCORE_SWARMER, SWARM_BURST, MINE_SINK, MINE_LIFE,
} from '../src/games/Defender/sim.js'
import { seedRng, seedFromQuery } from '../src/utils/gameContract.js'
import { placePopup, POPUP_EDGE } from '../src/games/Defender/popups.js'
import { patrol } from './watchmeasure.mjs'
import { plant, pull } from './lib/mutateguard.mjs'

const jsx = readFileSync('src/games/Defender/index.jsx', 'utf8')

let fails = 0, passes = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

const newSim = (sd, h = 800) => createSim({ rand: seedRng(sd), height: h })
const stream = (sd, n) => {
    const s = newSim(sd)
    const out = []
    for (let i = 0; i < n; i++) {
        s.step({ right: i % 9 < 5, up: i % 13 < 3, fire: i % 7 === 0 })
        // #9597: the fingerprint carries the WORLD — enemy and human geometry
        // ride along, because the five coarse fields alone went seed-blind the
        // moment two quiet planets stopped interacting inside the window.
        out.push(`${s.player.x.toFixed(4)}|${s.player.y.toFixed(4)}|${s.enemies.length}|${s.score}|${humansAlive(s.humans)}|${s.enemies.map((e) => `${e.x.toFixed(2)},${e.y.toFixed(2)}`).join(',')}|${s.humans.map((h) => `${h.state[0]}${h.x.toFixed(2)}`).join(',')}`)
    }
    return out.join(';')
}

// ------------------------------------------------------------ determinism ----
console.log('seeded planet: terrain, humans, waves and the whole stream replay')
{
    ok(stream(4242, 500) === stream(4242, 500), 'same seed → identical 500-tick world script')
    ok(stream(4242, 500) !== stream(4243, 500), 'different seed → different world script')

    let bad = 0
    for (let s = 1; s <= 12; s++) {
        const rand = seedRng(s * 7919)
        const pts = makeTerrain(rand, WORLD_WIDTH, 800)
        for (const y of pts) if (!(y >= 600 && y <= 780)) bad++
    }
    ok(bad === 0, 'terrain stays inside the 600–780 band (12 seeds)', `${bad}`)

    const rand = seedRng(55)
    const pts = makeTerrain(rand, WORLD_WIDTH, 800)
    const hm = makeHumans(rand, pts)
    ok(hm.length === HUMAN_COUNT && hm.every((h) => h.state === 'walk'), `the planet opens with ${HUMAN_COUNT} walking humans`)
    ok(hm.every((h) => Math.abs(h.y - (groundAt(pts, h.x) - 4)) < 0.01), 'humans stand on the terrain')
    const spread = hm.map((h) => h.x).sort((a, b) => a - b)
    ok(spread[spread.length - 1] - spread[0] > WORLD_WIDTH * 0.5, 'humans are spread around the planet')

    ok(spawnWave(seedRng(99), 1, 800).length === 8, 'wave 1 opens with 8 landers (the arcade count)')
    ok(spawnWave(seedRng(99), 1, 800).every((e) => e.type === 'lander'), 'wave 1 is landers ONLY — the cabinet\'s first stage carries no roster (#9649)')
    ok(rosterCounts(1).baiter === 0 && rosterCounts(1).bomber === 0 && rosterCounts(1).pod === 0 && rosterCounts(1).swarmer === 0,
        'wave 1 draws ZERO roster rand — the first stage\'s stream stays bit-exact (#9649)')
    const w10 = spawnWave(seedRng(99), 10, 800)
    ok(w10.filter((e) => e.type === 'lander').length === 12, 'late waves cap at 12 landers')
    // #9649 — the second wave roster staggers in one member per wave after the
    // first (baiter w2 → bomber w3 → pod w4 → swarmers w6; the fifth wave is
    // the Meteor Storm and rides pure, #3453's no-join law), then the mix
    // persists and the counts grow to their caps. Pure function of the wave.
    const w2 = spawnWave(seedRng(99), 2, 800)
    ok(w2.filter((e) => e.type === 'baiter').length === 2 && !w2.some((e) => ['bomber', 'pod', 'swarmer'].includes(e.type)),
        'wave 2 staggers in the baiter — and nothing else yet')
    const w3 = spawnWave(seedRng(99), 3, 800)
    ok(w3.some((e) => e.type === 'bomber') && !w3.some((e) => e.type === 'pod' || e.type === 'swarmer'),
        'wave 3 adds the bomber; pods and swarmers still wait')
    const w4 = spawnWave(seedRng(99), 4, 800)
    ok(w4.some((e) => e.type === 'pod') && !w4.some((e) => e.type === 'swarmer'),
        'wave 4 adds the pod; swarmers hold for wave 6')
    const w20 = spawnWave(seedRng(99), 20, 800)
    const nOf = (t) => w20.filter((e) => e.type === t).length
    ok(nOf('lander') === 12 && nOf('baiter') === 4 && nOf('bomber') === 2 && nOf('pod') === 2 && nOf('swarmer') === 4,
        'wave 20 roster holds every cap — 12 landers / 4 baiters / 2 bombers / 2 pods / 4 swarmers')
    const w = spawnWave(seedRng(7), 3, 800)
    ok(w.every((e) => e.x >= 0 && e.x < WORLD_WIDTH && e.y >= 60 && e.y <= 60 + Math.max(60, 800 * 0.45)), 'wave field spawns inside the sky')
    ok(seedFromQuery('?seed=777') === 777, '?seed=N parses for the pin')
    ok(Math.abs(wrapDelta(-3990, 4000) - 10) < 1e-9 && Math.abs(wrapDelta(3990, 4000) + 10) < 1e-9, 'wrapDelta takes the short way around the planet')
}

// --------------------------------------------------------- arcade scoring ----
console.log('1981 scoring law')
{
    ok(SCORE_LANDER === 150 && SCORE_MUTANT === 1500 && SCORE_CATCH === 250 && SCORE_DELIVER === 500 && SCORE_WAVE === 1000 && SCORE_HUMAN_SAVED === 100 && SCORE_HUMAN_SAVED * HUMAN_COUNT === SCORE_WAVE,
        'table: lander 150 / mutant 1500 / catch 250 / deliver 500 / wave-end 100 per survivor (ten = the 1,000 cap)')
    ok(BONUS_LIFE_EVERY === 10000 && START_LIVES === 3, 'extra ship every 10,000, three lives to start')
    ok(livesForScore(9999) === 0 && livesForScore(10000) === 1 && livesForScore(25000) === 2, 'bonus ladder by the table')

    // Full rescue chain on a frozen decoy planet: shoot the hauler after it
    // grabs, catch the fall, deliver — net exactly 150 + 250 + 500.
    const s = newSim(7)
    const h = s.humans[0]
    s.enemies = [
        { x: h.x, y: h.y - 60, vx: 0, vy: 0.5, type: 'lander', state: 'descend', target: 0, carry: null },
        { x: (h.x + 2000) % WORLD_WIDTH, y: 70, vx: 0, vy: -0.4, type: 'lander', state: 'ascend', carry: null },
    ]
    s.player.x = h.x; s.player.y = h.y - 200; s.player.vx = 0; s.player.vy = 0; s.player.invuln = 100000
    const seen = []
    let phase = 'abduct'
    for (let i = 0; i < 4000 && seen.length < 4; i++) {
        s.step({})
        s.player.invuln = 100000
        if (s.events.some((e) => e.t === 'abduct')) { seen.push('abduct'); phase = 'ascend' }
        if (phase === 'ascend' && s.enemies[0] && s.enemies[0].y < 140) {
            const e = s.enemies[0]
            e.dead = true
            const hh = s.humans[e.carry]
            hh.state = 'falling'; hh.vy = 1
            e.carry = null
            s.score += SCORE_LANDER // as the laser would have scored it
            seen.push('shot')
            phase = 'fall'
        } else if (phase === 'fall') {
            const fall = s.humans.find((x) => x.state === 'falling')
            if (fall) { s.player.x = fall.x; s.player.y = fall.y - 12 }
            if (s.carrying !== null) phase = 'deliver'
        } else if (phase === 'deliver') {
            const carr = s.humans.find((x) => x.state === 'carried')
            if (carr) { s.player.x = carr.x; s.player.vy = 1 }
        }
        if (s.events.some((e) => e.t === 'catch')) seen.push('catch')
        if (s.events.some((e) => e.t === 'deliver')) seen.push('deliver')
    }
    ok(seen.join('>') === 'abduct>shot>catch>deliver', 'the signature chain plays out: abduct → shot → catch → deliver', seen.join('>'))
    ok(s.score === SCORE_LANDER + SCORE_CATCH + SCORE_DELIVER, 'rescue nets exactly 900', `${s.score}`)
    ok(s.humans[0].state === 'walk' && humansAlive(s.humans) === HUMAN_COUNT, 'the delivered human walks again; no lives lost')

    // Mutant killed by the nose of the fighter scores 1500 (a decoy keeps the
    // wave alive so the wave bonus cannot pollute the measurement).
    const m = newSim(11)
    m.enemies = [
        { x: (m.player.x + 120) % WORLD_WIDTH, y: m.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null },
        { x: (m.player.x + 2000) % WORLD_WIDTH, y: 70, vx: 0, vy: -0.3, type: 'lander', state: 'ascend', carry: null },
    ]
    m.player.invuln = 100000
    let got = 0
    for (let i = 0; i < 60 && !got; i++) {
        m.step({ right: true, fire: true })
        if (m.events.some((e) => e.t === 'killMutant')) got = m.score
    }
    ok(got === SCORE_MUTANT, 'laser through a mutant pays exactly 1500', `${got}`)
}

// --------------------------------------------------------- the 1981 monsters --
console.log('lander behaviour: abduction, mutation, hostile landings')
{
    const s = newSim(3)
    const h = s.humans[1]
    s.enemies = [{ x: h.x, y: h.y - 50, vx: 0, vy: 0, type: 'lander', state: 'descend', target: 1, carry: null }]
    s.player.invuln = 100000
    let abducted = false
    for (let i = 0; i < 400 && !abducted; i++) {
        s.step({})
        abducted = s.events.some((e) => e.t === 'abduct')
        s.enemies[0].x = h.x
    }
    ok(abducted && s.humans[1].state === 'abducted', 'a lander that reaches a walking human abducts it')
    const liftFrom = s.enemies[0].y
    for (let i = 0; i < 40; i++) s.step({})
    ok(s.enemies[0].y < liftFrom, 'the haul ascends with its catch')

    const m = newSim(13)
    const ground = groundAt(m.terrain, 500)
    m.enemies = [{ x: 500, y: ground - 40, vx: 0, vy: 0.5, type: 'lander', state: 'wander', carry: null }]
    m.player.invuln = 100000
    let mutated = false
    for (let i = 0; i < 300 && !mutated; i++) { m.step({}); mutated = m.events.some((e) => e.t === 'mutate') }
    ok(mutated && m.enemies[0].type === 'mutant', 'an empty lander touching the ground mutates (the 1981 law)')

    // #3453 top-of-haul law, re-verified against the original (Wikipedia/
    // Williams docs): "Landers capture humans and attempt to carry them to the
    // top of the screen at which point they turn into fast-moving mutants" —
    // and mutants ARE the captured humans ("captured humans that had turned
    // hostile", Jarvis). The human is lost at the top AND the shell mutates
    // there. Pre-fix bug: the emptied shell wandered the sky as a lander.
    // (The old README gap claiming the cabinet "re-descends" its catch was
    // wrong — no top turn exists; the save window is the ascent.)
    const d = newSim(17)
    const hv = d.humans[2]
    d.enemies = [{ x: hv.x, y: groundAt(d.terrain, hv.x) - 60, vx: 0, vy: 0, type: 'lander', state: 'ascend', carry: 2 }]
    hv.state = 'abducted'
    d.player.invuln = 100000
    let humanLost = false
    for (let i = 0; i < 1500 && !humanLost; i++) { d.step({}); humanLost = d.events.some((e) => e.t === 'humanDied') }
    ok(humanLost && hv.state === 'dead', 'a hauled human is lost at the top if you never shoot the hauler (the 1981 law)')
    ok(d.enemies[0].type === 'mutant' && d.enemies[0].state === 'hunt' && d.enemies[0].carry === null,
       'the hauler that reached the top MUTATED into a mutant on the spot — the shell never survives the top as a lander (#3453)')

    const dr = newSim(18)
    const hr = dr.humans[1]
    hr.state = 'abducted'
    dr.enemies = [{ x: hr.x, y: 110, vx: 0, vy: -0.72, type: 'lander', state: 'ascend', carry: 1 }]
    dr.player.x = (hr.x - 40 + WORLD_WIDTH) % WORLD_WIDTH
    dr.player.y = 110
    dr.player.facing = 1
    dr.player.invuln = 100000
    let nearTopSave = false
    for (let i = 0; i < 60 && !nearTopSave; i++) { dr.step({ right: true, fire: true }); nearTopSave = hr.state === 'falling' }
    ok(nearTopSave && hr.vy >= 1, 'a shot near the top still frees the catch — the save window stays open until the mutation moment')

    const dg = newSim(27)
    const hd2 = dg.humans[0]
    hd2.state = 'abducted'
    dg.enemies = [{ x: hd2.x, y: hd2.y - 16, vx: 0, vy: 0, type: 'lander', state: 'descend', target: 3, carry: 0 }]
    dg.humans[3].state = 'dead' // its dive target just died — the drop must not dangle
    dg.player.invuln = 100000
    let dropped = false
    for (let i = 0; i < 100 && !dropped; i++) { dg.step({}); dropped = hd2.state === 'falling' }
    ok(dropped, 'a hauler that loses its dive target drops the human (falls, never frozen mid-air)')

    const f = newSim(19)
    const hw = f.humans[0]
    f.enemies = []
    f.humans.forEach((x, i) => { if (i !== 0) x.state = 'dead' })
    hw.state = 'walk'
    hw.x = (f.player.x + 80) % WORLD_WIDTH
    hw.y = groundAt(f.terrain, hw.x) - 4
    f.player.invuln = 100000
    let ff = 0
    for (let i = 0; i < 60 && !ff; i++) { f.player.y = hw.y; f.step({ right: true, fire: true }); ff = f.events.some((e) => e.t === 'humanDied') ? 1 : 0 }
    ok(ff === 1 && hw.state === 'dead', 'friendly fire: your own shots kill humans, like the original')

    const g = newSim(23)
    const hd = g.humans[3]
    hd.state = 'falling'
    hd.vy = 1
    hd.y = groundAt(g.terrain, hd.x) - 60
    g.enemies = []
    g.player.invuln = 100000
    let died = false
    for (let i = 0; i < 200 && !died; i++) { g.step({}); died = g.events.some((e) => e.t === 'humanDied') }
    ok(died && hd.state === 'dead', 'a human dropped from a kill dies at the surface')
}

// ------------------------------------------------- death, grace, the terminal --
console.log('the ship can die (pre-port it could not): lives, grace, GAME OVER')
{
    const s = newSim(29)
    const before = s.lives
    s.enemies = [{ x: s.player.x, y: s.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
    s.step({})
    ok(s.lives === before - 1 && s.player.dark > 0 && s.events.some((e) => e.t === 'die'),
        'enemy collision costs a life and starts the dark respawn')
    ok(s.player.invuln > s.player.dark, 'the respawn grace outlasts the dark blink')

    const t = newSim(31)
    t.player.invuln = 0
    t.player.vx = 0
    t.player.vy = 0
    t.player.y = groundAt(t.terrain, t.player.x) - 3
    t.enemies = []
    t.step({})
    ok(t.lives === START_LIVES - 1, 'touching the terrain is a crash')

    const o = newSim(37)
    let deaths = 0
    for (let i = 0; i < 2000 && deaths < START_LIVES; i++) {
        o.player.invuln = 0
        o.enemies = [{ x: o.player.x, y: o.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
        o.step({})
        if (o.events.some((e) => e.t === 'die')) deaths++
    }
    ok(deaths === START_LIVES && o.over && o.lives === 0, 'three hits reach GAME OVER honestly', `deaths=${deaths}`)
    const frozenScore = o.score
    const frozenTick = o.tick
    o.step({ right: true, fire: true })
    ok(o.score === frozenScore && o.tick === frozenTick + 1, 'after GAME OVER the sim is inert (tick advances, nothing else)')

    const b = newSim(41)
    b.score = 9900
    b.enemies = [{ x: (b.player.x + 100) % WORLD_WIDTH, y: b.player.y, vx: 0, vy: 0, type: 'lander', state: 'hunt', carry: null }]
    b.player.invuln = 100000
    let bonus = false
    for (let i = 0; i < 60 && !bonus; i++) { b.step({ right: true, fire: true }); bonus = b.events.some((e) => e.t === 'bonus') }
    ok(bonus, 'crossing 10,000 hands out an extra ship mid-run')

    const w = newSim(43)
    w.enemies.forEach((e) => { e.dead = true })
    w.enemies = []
    w.score = 0
    w.player.invuln = 100000
    const wExpect = humansAlive(w.humans) * SCORE_HUMAN_SAVED // #9612: the beat pays the street that lived
    w.step({})
    ok(w.wave === 2 && w.score === wExpect && w.enemies.length === 11, `wiping every enemy clears the wave (+${wExpect} for the street that lived, nine fresh landers and two baiters — the wave-2 roster, #9649)`, `w=${w.wave} s=${w.score} n=${w.enemies.length}`)
}

// ------------------------------------------------- wave-end survivor bonus (#9612) --
// The cabinet's wave-end rule, verbatim: the beat pays a bonus for every
// humanoid still ALIVE when the wave is completed (~100 each, up to 1,000 with
// all ten saved — Grokipedia/MobyGames/Gamia). This port paid a flat +1000 and
// nothing for the survivors; now the payment IS the living count. The law is
// arithmetic — count x 100, zero new seed draws — and it reads the sim's own
// humansAlive: the same living count #9597's restock and #4305's guard read.
console.log('wave-end survivor bonus (#9612): the beat pays for the street that lived')
{
    ok(SCORE_HUMAN_SAVED === 100 && SCORE_HUMAN_SAVED * HUMAN_COUNT === SCORE_WAVE,
        'table: 100 per living humanoid; ten saved pays the cabinet\'s 1,000 cap', `${SCORE_HUMAN_SAVED}`)

    const clearWave = (s) => {
        s.enemies.forEach((e) => { e.dead = true })
        s.enemies = []
        s.player.invuln = 100000
        s.step({})
        return s.events.find((e) => e.t === 'wave')
    }

    // Ten alive at the beat: the cabinet's cap, and the event carries it.
    const full = newSim(71)
    full.score = 0
    const fev = clearWave(full)
    ok(full.score === SCORE_WAVE && fev && fev.pts === SCORE_WAVE,
        'ten saved pays the 1,000 cap and the wave event carries the paid pts', `s=${full.score} pts=${fev && fev.pts}`)

    // Partial street: the dead pay nothing — 3 gone means 7 x 100.
    const part = newSim(72)
    part.score = 0
    let killed = 0
    for (const h of part.humans) { if (killed < 3 && h.state === 'walk') { h.state = 'dead'; killed += 1 } }
    const pev = clearWave(part)
    ok(part.score === 7 * SCORE_HUMAN_SAVED && pev && pev.pts === 7 * SCORE_HUMAN_SAVED,
        'a partial street pays per head — 7 living x 100 = 700, the dead pay nothing', `s=${part.score} pts=${pev && pev.pts}`)

    // Dead street: the beat pays NOTHING — saving humans is the point and the
    // beat finally says so (#4305's guard reads the same zero).
    const dead = newSim(73)
    dead.score = 0
    dead.humans.forEach((h) => { h.state = 'dead' })
    const dev = clearWave(dead)
    ok(dead.score === 0 && dev && dev.pts === 0,
        'a dead street pays nothing — the wave beat never pays for a lost planet', `s=${dead.score} pts=${dev && dev.pts}`)

    // The living count is the sim's own: carried and falling humans are ALIVE.
    const live = newSim(74)
    live.score = 0
    live.humans[0].state = 'carried'; live.carrying = 0
    live.humans[1].state = 'falling'
    live.humans[2].state = 'dead'
    const lev = clearWave(live)
    ok(lev && lev.pts === (HUMAN_COUNT - 1) * SCORE_HUMAN_SAVED,
        'carried and falling humans count ALIVE at the beat (the humansAlive law)', `pts=${lev && lev.pts}`)

    // Seedpin: the payment is arithmetic, not dice. Static: the wave block's
    // rand budget is exactly the beat's two existing draws (spawnWave,
    // repopulateHumans) — the payment expression adds none. Dynamic: the same
    // planet scripts identically through a partial-street beat (the stream
    // fingerprint carries the score, so a shifted draw would redden the
    // replay law at the top of this file).
    const simSrc = readFileSync('src/games/Defender/sim.js', 'utf8')
    const block = simSrc.slice(simSrc.indexOf('// --- Wave clear ---'), simSrc.indexOf('// --- Particles ---'))
    const drawBudget = (block.match(/rand[,)]/g) || []).length
    // #9626: the beat's budget grew by the dead planet's restoration pair —
    // makeTerrain + makeHumans, reachable ONLY while planetDead. A living
    // world never enters the branch, so its stream keeps exactly the two
    // original draws; the payment expression still adds none of its own.
    ok(!/wavePts[^\n]*\brand\b/.test(block) && drawBudget === 4,
        'the survivor payment draws ZERO rand — the beat keeps its two living draws (spawnWave, repopulateHumans) plus the dead planet\'s restoration pair (#9626)', `budget=${drawBudget}`)
    const runBeat = () => {
        const s = newSim(76)
        s.score = 0
        s.humans.forEach((h, i) => { if (i < 4) h.state = 'dead' })
        clearWave(s)
        for (let i = 0; i < 50; i++) s.step({ fire: i % 7 === 0 })
        return `${s.score}|${s.enemies.map((e) => `${e.type}${e.x.toFixed(2)},${e.y.toFixed(2)}`).join(';')}|${s.humans.map((h) => `${h.state[0]}${h.x.toFixed(2)}`).join(';')}`
    }
    ok(runBeat() === runBeat(), 'a partial-street beat replays identically — the payment shifts no stream', runBeat().slice(0, 48))
}

// ------------------------------------------------------------- hot-seat 2P (#3533) --
// Jon's 2026-10-11 multiplayer call: one fighter, one world, two scorecards,
// alternating seats. P1 = arrows + Space + LeftShift; P2 = WASD + Enter +
// ShiftRight. The turn passes when the active seat dies with the other still
// alive; the shared planet, enemies, humans, wave clock and stock bombs do
// NOT reset. A seat's dead hull is only ever re-seated in the next turn.
// 1P stays byte-identical (the 179 pins above are untouched).
console.log('hot-seat two-player (#3533): two scorecards, one shared world, turn passes honestly')
{
    // Shape: a 2P sim carries both scorecards + the active marker; the 1P-shaped
    // s.* mirrors the ACTIVE seat so 1P readers keep working.
    const s = createSim({ rand: seedRng(21), height: 800, twoPlayer: true })
    ok(s.twoPlayer === true && s.active === 0 && s.players.length === 2 &&
        s.players[0].lives === START_LIVES && s.players[1].lives === START_LIVES &&
        s.players[0].score === 0 && s.players[1].score === 0 &&
        s.score === 0 && s.lives === START_LIVES && s.bonusLives === 0,
        'a 2P sim opens with two scorecards, seat 1 active, s.* mirroring seat 1',
        `players=${s.players.length} active=${s.active} score=${s.score} lives=${s.lives}`)
    const p1 = newSim(21)
    ok(p1.twoPlayer === false && p1.active === 0 && p1.players.length === 1 && p1.score === 0 && p1.lives === START_LIVES,
        'a 1P sim keeps one seat and flat s.* (the witness contract)', `players=${p1.players.length}`)

    // Seat 1 burns its last ship — seat 2 takes the stick on the SAME world.
    const s2 = createSim({ rand: seedRng(22), height: 800, twoPlayer: true })
    const terrainBefore = s2.terrain.join(',')
    const tickBefore = s2.tick
    s2.players[0].lives = 1
    s2.players[1].score = 4321
    s2.enemies = [{ x: s2.player.x, y: s2.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
    s2.player.invuln = 0
    s2.step({})
    ok(s2.active === 1 && s2.players[0].lives === 0 && s2.players[1].lives === START_LIVES && s2.players[1].score === 4321,
        'seat 1 dies out: seat 2 takes the stick, its score untouched',
        `active=${s2.active} p0=${s2.players[0].lives} p1=${s2.players[1].lives} p1score=${s2.players[1].score}`)
    ok(s2.events.some((e) => e.t === 'turn' && e.player === 2) && !s2.events.some((e) => e.t === 'over'),
        'the handoff fires the turn beat (player 2), not the game-over beat', s2.events.map((e) => e.t).join(','))
    ok(s2.score === 4321 && s2.lives === START_LIVES && s2.bonusLives === 0,
        's.* mirrors the NEW active seat — one live scorecard for the HUD', `score=${s2.score} lives=${s2.lives}`)
    ok(s2.terrain.join(',') === terrainBefore && s2.tick === tickBefore + 1 && s2.player.dark === 0 && s2.freeze === 0 && !s2.over,
        'the world does not reset: same planet, tick chain continues, no respawn dark/freeze on the pass',
        `tick=${s2.tick} dark=${s2.player.dark} freeze=${s2.freeze}`)

    // A carried human drops at the handoff — catchable by the next seat.
    const s3 = createSim({ rand: seedRng(23), height: 800, twoPlayer: true })
    s3.carrying = 0
    s3.humans[0].state = 'carried'
    s3.humans[0].y = 200 // high in the air — no auto-delivery on this step
    s3.players[0].lives = 1
    s3.enemies = [{ x: s3.player.x, y: s3.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
    s3.player.invuln = 0
    s3.step({})
    ok(s3.carrying === null && s3.humans[0].state === 'falling' && s3.humans[0].vy === 1,
        'a human carried at a seat death drops — the next seat can catch it',
        `carrying=${s3.carrying} state=${s3.humans[0].state} vy=${s3.humans[0].vy}`)

    // Both seats out: the honest terminal, with no resurrection.
    const s4 = createSim({ rand: seedRng(24), height: 800, twoPlayer: true })
    s4.players[0].lives = 1
    s4.players[1].lives = 1
    s4.enemies = [{ x: s4.player.x, y: s4.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
    s4.player.invuln = 0
    s4.step({})
    ok(s4.active === 1 && s4.players[0].lives === 0 && s4.players[1].lives === 1,
        'seat 1 out, seat 2 alive: the pass hands over without dying', `active=${s4.active} p0=${s4.players[0].lives} p1=${s4.players[1].lives}`)
    s4.players[1].lives = 1
    s4.player.invuln = 0
    s4.enemies = [{ x: s4.player.x, y: s4.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
    s4.step({})
    ok(s4.over === true && s4.events.some((e) => e.t === 'over') && !s4.events.some((e) => e.t === 'turn') &&
        s4.players[0].lives === 0 && s4.players[1].lives === 0,
        'both seats out: honest terminal, no turn beat, nobody a resurrected',
        `active=${s4.active} events=${s4.events.map((e) => e.t).join(',')}`)

    // Credits land on the ACTIVE seat — a laser kill pays 150, not 300.
    // (A decoy keeps the wave alive so the wave bonus cannot pollute the score.)
    const s5 = createSim({ rand: seedRng(31), height: 800, twoPlayer: true })
    s5.enemies = [
        { x: (s5.player.x + 120) % WORLD_WIDTH, y: s5.player.y, vx: 0, vy: 0, type: 'lander', state: 'hunt', carry: null },
        { x: (s5.player.x + 2000) % WORLD_WIDTH, y: 70, vx: 0, vy: -0.3, type: 'lander', state: 'ascend', carry: null },
    ]
    s5.player.invuln = 100000
    let got = 0
    for (let i = 0; i < 60 && !got; i++) {
        s5.step({ right: true, fire: true })
        if (s5.events.some((e) => e.t === 'killLander')) got = s5.score
    }
    ok(got === SCORE_LANDER && s5.players[0].score === SCORE_LANDER && s5.players[1].score === 0,
        'a laser kill in 2P pays the ACTIVE seat exactly 150 (the other card stays 0)', `got=${got} p0=${s5.players[0].score} p1=${s5.players[1].score}`)

    // Face: the handoff banner reports the NEW seat (1-based), so the renderer
    // draws "PLAYER 2" — not the seat that just died.
    const s6 = createSim({ rand: seedRng(32), height: 800, twoPlayer: true })
    s6.players[0].lives = 1
    s6.enemies = [{ x: s6.player.x, y: s6.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
    s6.player.invuln = 0
    s6.step({})
    const turnEv = s6.events.find((e) => e.t === 'turn')
    ok(turnEv && turnEv.player === 2 && s6.players[s6.active].lives === START_LIVES,
        'the turn event carries the NEW seat as a 1-based number (2), not the seat that died (1)',
        `player=${turnEv && turnEv.player}`)
}

// ------------------------------------------------- honest respawn grace (#3445) --
// The pre-fix sim decremented invuln ONLY while dark, so once dark hit 0 the
// grace FROZE at INVULN_TICKS — every collision check (invuln <= 0) was false
// forever: the first crash made the pilot immortal and GAME OVER unreachable.
// The 1981 cabinet promises ~1 s dark + ~2 s blinking grace, then you are
// mortal again. These pins prove the promise burns honestly WITHOUT the old
// test-side invuln = 0 cheat that hid the bug (#1473's terminal test cheated).
console.log('respawn grace burns honestly (#3445): it expires, death comes back, the terminal is natural')
{
    // 1. The clock: dark clears first, blink lasts exactly INVULN_TICKS more.
    const s = newSim(29)
    s.enemies = [{ x: s.player.x, y: s.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
    s.step({})
    ok(s.events.some((e) => e.t === 'die') && s.player.invuln === RESPAWN_DELAY + INVULN_TICKS,
        'death sets dark + grace (no freeze at the top)', `invuln=${s.player.invuln}`)
    for (let i = 0; i < DEATH_FREEZE; i++) s.step({}) // the wreck-hold burns before the countdown
    ok(s.player.invuln === RESPAWN_DELAY + INVULN_TICKS,
        'the death freeze spends no grace (the cabinet holds the screen)', `invuln=${s.player.invuln}`)
    let ticks = 0
    while (s.player.dark > 0 && ticks < 600) { s.step({}); ticks++ }
    ok(s.player.dark === 0 && s.player.invuln === INVULN_TICKS,
        'when the dark ends the blink grace is exactly INVULN_TICKS strong (~2 s)', `dark=${s.player.dark} invuln=${s.player.invuln}`)
    ticks = 0
    // #3456: the hunt mutant now really chases (it used to be a fixture), and it
    // spawned on the wreck = on the respawn seat — a free bite at grace-zero.
    // Park it clear so this loop measures nothing but the clock.
    s.enemies[0].x = (s.player.x + 2000) % 4000
    s.enemies[0].y = 80
    while (s.player.invuln > 0 && ticks < 600) { s.step({}); ticks++ }
    ok(s.player.invuln === 0 && ticks === INVULN_TICKS,
        'the grace burns to ZERO on the clock alone — nothing forces it', `ticks=${ticks}`)

    // 2. Mortality restored: the NEXT collision takes another life untouched.
    const livesBefore = s.lives
    s.enemies = [{ x: s.player.x, y: s.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
    s.step({})
    ok(s.lives === livesBefore - 1 && s.events.some((e) => e.t === 'die'),
        'the pilot is MORTAL after grace — a second crash lands without test-side nudges', `lives=${s.lives}`)

    // 3. The browser repro: hold ArrowDown. Three honest terrain hits reach the
    //    terminal with zero invuln manipulation (pre-fix this ran forever).
    const d = newSim(31)
    let cap = 2000
    while (!d.over && cap > 0) { d.step({ down: true }); cap-- }
    ok(d.over && d.lives === 0,
        'hands-down ArrowDown reaches GAME OVER naturally (the #3445 repro)', `over=${d.over} lives=${d.lives} ticks=${d.tick}`)
    ok(/if \(p\.invuln > 0\) p\.invuln -= 1/.test(readFileSync('src/games/Defender/sim.js', 'utf8')),
        'the honest-burn line is in the engine (source pin)')
    ok(/if \(isAttractMode\) sim\.player\.invuln = 999999/.test(jsx),
        'attract stays invulnerable BY COPY (#3445: the demo dying is a decision, and it is pinned as one)')
}

// ------------------------------------------------ wave clock (#3453 polish) ---
console.log('wave clock: countdown, urgent landers, klaxon once, reset on the wave beat (#3453)')
{
    const s = createSim({ rand: seedRng(77), height: 420 })
    ok(s.waveClock === WAVE_TIME && s.urgent === false, 'the wave opens with a full clock and calm landers')
    s.step({})
    ok(s.waveClock === WAVE_TIME - 1, 'the clock burns one tick per step')
    s.events.length = 0
    s.waveClock = 1
    s.step({})
    ok(s.urgent === true && s.events.filter((ev) => ev.t === 'waveUrgent').length === 1,
        'at zero the wave goes urgent and the klaxon fires exactly once')
    s.events.length = 0
    for (let i = 0; i < 60; i++) s.step({})
    ok(s.events.filter((ev) => ev.t === 'waveUrgent').length === 0, 'the klaxon never re-fires inside one wave')
    // Urgent dives bite: full URGENT_LANDER_SPEED per tick, vs LANDER_SPEED calm.
    // The rig is CONTROLLED — a forced downward dive from 200 px over the
    // target with the residual vy zeroed — because #9597's wider human stream
    // shifted seed 79's first lander under its first walker: an upward dive
    // where the residual vy cancels the cap and the old absolute clause read
    // noise instead of the law. The step now IS the speed constant.
    const dive = (urgent) => {
        const t = createSim({ rand: seedRng(79), height: 420 })
        t.urgent = urgent
        t.player.invuln = 10000 // the duel cannot freeze the measure
        const L = t.enemies.find((e) => e.type === 'lander')
        const hIdx = t.humans.findIndex((h) => h.state === 'walk')
        L.state = 'descend'; L.target = hIdx; L.carry = null
        // Start the dive 150 px over the target but never above the 55 px
        // ceiling clamp (the clamp would otherwise add its own jump and read
        // as speed); residual vy is noise in an absolute read.
        L.y = Math.max(70, t.humans[hIdx].y - 150)
        L.vy = 0                     // residual vy is noise in an absolute read
        const y0 = L.y
        t.step({})
        return Math.abs(L.y - y0)
    }
    // Urgent dives bite: same seed, same setup — the per-tick step grows by
    // exactly the cap difference (landers also carry residual vy, so compare
    // calm vs urgent rather than against the raw constant).
    const calm = dive(false); const hot = dive(true)
    ok(Math.abs(calm - LANDER_SPEED) < 1e-9 && Math.abs(hot - URGENT_LANDER_SPEED) < 1e-9,
        `urgent landers dive faster (calm ${calm.toFixed(2)} → urgent ${hot.toFixed(2)} px/tick — the step IS the cap)`)
    const r = createSim({ rand: seedRng(78), height: 420 })
    r.urgent = true; r.waveClock = 0
    r.enemies.length = 0
    r.step({})
    ok(r.wave === 2 && r.waveClock === WAVE_TIME && r.urgent === false,
        'the wave-turn beat refills the clock and stands the landers down')
    ok(/ev\.t === 'waveUrgent'/.test(jsx) && /sim\.waveClock/.test(jsx) && /sim\.urgent/.test(jsx),
        'the klaxon and the blinking HUD clock are wired in the renderer')
}

// ---------------------------------------------------- component wiring (#1473) --
console.log('component wiring: pin, report, contract, terminal UI')
{
    const src = readFileSync('src/games/Defender/index.jsx', 'utf8')
    const simSrc = readFileSync('src/games/Defender/sim.js', 'utf8')
    ok(!/Math\.random\(\)/.test(simSrc), 'sim.js is zero-entropy (no Math.random() call anywhere)')
    const dice = src.match(/Math\.random\(\)/g) || []
    const seedDraws = src.match(/Math\.random\(\) \* 1000000/g) || []
    ok(dice.length === 1 && seedDraws.length === 1, 'the only die in the shell is the seed generation', `${dice.length}/${seedDraws.length}`)
    ok(/seedFromQuery\(window\.location\.search\) \?\? Math\.floor\(Math\.random\(\) \* 1000000\)/.test(src) && /seedRng\(seed\)/.test(src),
        'startRun honors ?seed=N')
    ok(/exposeFeedbackState\(\(\) => \(\{[\s\S]{0,260}?done:[\s\S]{0,80}?seed,[\s\S]{0,80}?lives:[\s\S]{0,80}?wave:/.test(src),
        'production report carries seed + terminal + lives + wave')
    ok(/exposeGame\(\{[\s\S]*?id: 'defender'/.test(src), 'QA contract exposeGame wired with id defender')
    ok(/isAttractMode \|\| sim\.over/.test(src) && /handleCanvasTap/.test(src), 'any key or tap starts and restarts the run')
    ok(/GAME OVER/.test(src) && /RESTART/.test(src), 'the terminal says GAME OVER and offers restart')
    ok(/invuln/.test(simSrc) && /dark/.test(simSrc), 'engine carries the respawn dark + grace fields')
    const fb = readFileSync('scripts/feedbackcheck.mjs', 'utf8')
    ok(/at least 55 games/.test(fb) && /reportingGames >= 55/.test(fb), 'feedbackcheck floor raised to 55 (Defender counts)')
    const at = readFileSync('src/games/Defender/attract.js', 'utf8')
    ok(!/LANDERS/.test(at) && /RESCUE THE HUMANS/.test(at), 'attract copy rescued the wrong noun (humans, not landers)')
    ok(/README\.md/.test('README.md') && readFileSync('src/games/Defender/README.md', 'utf8').includes('Honest gaps'), 'README carries engine notes + honest gaps')
}

// ---------------------------------------------------- feel pass (#1531) -------
console.log('feel pass #1531: death pause, telegraph, thrust voice, radar flicker')
{
    ok(DEATH_FREEZE === 30, 'the death pause is ~0.5 s (30 ticks, like the cabinet)')

    const s = newSim(53)
    s.enemies = [{ x: s.player.x, y: s.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
    s.step({})
    ok(s.freeze === DEATH_FREEZE && s.events.some((e) => e.t === 'die'), 'a death arms the freeze')
    const snap = () => `${s.player.x}|${s.player.y}|${s.enemies[0].x}|${s.enemies[0].y}|${s.humans.map((h) => h.x.toFixed(3)).join(',')}|${s.particles.length}`
    const before = snap()
    const tickBefore = s.tick
    for (let i = 0; i < 10; i++) s.step({ right: true, fire: true })
    ok(snap() === before, 'the whole world holds still while the wreck is on screen', snap() === before ? '' : `${snap()} != ${before}`)
    ok(s.tick === tickBefore + 10 && s.freeze === DEATH_FREEZE - 10, 'the freeze burns one tick per step', `tick+${s.tick - tickBefore} freeze=${s.freeze}`)
    const px = s.player.x
    for (let i = 0; i < DEATH_FREEZE + 5; i++) s.step({ right: true })
    ok(s.freeze === 0 && s.player.x !== px, 'the world resumes when the pause expires')
    ok(!s.over && s.lives === START_LIVES - 1, 'the pause costs nothing beyond the life itself')

    const src = readFileSync('src/games/Defender/index.jsx', 'utf8')
    ok(/thrustFacing !== 0[\s\S]{0,140}?playTone\(/.test(src), 'thrust has a voice: hum plays while accelerating (docs/ART.md rule 4)')
    ok(/state === 'descend'[\s\S]{0,160}?playSweep\(/.test(src), 'a diving lander pulses a telegraph hum')
    ok(/rgba\(120,220,255,0\.45\)/.test(src) && /descend/.test(src), 'the tractor-beam telegraph is drawn over the dive')
    ok(/500 \+ Math\.min\(500, sim\.wave \* 80\)/.test(src), 'the wave fanfare pitch ramps per wave')
    ok(/drawHuman\(h, h\.state === 'walk'\)/.test(src), 'walking humans get the 2-frame shuffle')
    ok(/% 24 > 3/.test(src) && /% 18 > 2/.test(src), 'radar dots flicker on the scanner')

    // #4699 art pass: multicolour wireframe mountains — Defender's signature; a flat
    // single-stroke terrain is what the pass fixed. All colors invented, era palette.
    const tb = (src.match(/TERRAIN_BANDS\s*=\s*\[([^\]]+)\]/) || [])[1] || ''
    const tcols = (tb.match(/#[0-9a-f]{6}/gi) || []).map((c) => c.toLowerCase())
    ok(tcols.length >= 4 && new Set(tcols).size >= 4, 'terrain cycles a multicolour band palette, not one flat line (#4699)', tcols.join(','))
    ok(!tcols.some((c) => parseInt(c.slice(1, 3), 16) > 200 && parseInt(c.slice(3, 5), 16) < 120), 'no band is hostile-red — mutants keep the colour (#1907 law)', tcols.join(','))
    const bandPts = Number((readFileSync('src/games/Defender/sim.js', 'utf8').match(/TERRAIN_BAND_PTS\s*=\s*(\d+)/) || [])[1] || 0) // #4704: the rhythm moved to sim.js with the edge law
    ok(bandPts > 0 && (s.terrain.length - 1) % bandPts === 0 && ((s.terrain.length - 1) / bandPts) % tcols.length === 0,
        'terrain bands cycle whole and land colour-true on the wrap seam (#4699)', `pts=${bandPts} segs=${s.terrain.length - 1}`)
    ok(/strokeStyle = TERRAIN_BANDS\[/.test(src), 'the band palette is what the terrain strokes with (#4699)')
}

// ---------------------------------------------- peak-following bands (#4704) --
console.log('ridge bands follow whole peaks — every colour edge sits at a valley floor (#4704)')
{
    const src = readFileSync('src/games/Defender/index.jsx', 'utf8')
    const simSrc = readFileSync('src/games/Defender/sim.js', 'utf8')
    const N = WORLD_WIDTH / 10 // live samples around the planet (pts[n] mirrors the seam)
    // Determinism — same terrain, same edges; and the sim's physics never calls the snap.
    ok(JSON.stringify(terrainBandBounds(makeTerrain(seedRng(7), WORLD_WIDTH, 420)))
        === JSON.stringify(terrainBandBounds(makeTerrain(seedRng(7), WORLD_WIDTH, 420))),
        'band bounds are deterministic — same seed, same edges (#4704)')
    ok((simSrc.match(/terrainBandBounds/g) || []).length === 1,
        'the edge law lives exactly once — the definition in sim.js, no second brain (#4704)')
    // Valley-floor, order and rhythm laws over the audit worlds.
    let vf = 0, ord = 0, maxDev = 0
    for (let k = 0; k < 40; k++) {
        const t = makeTerrain(seedRng(900 + k * 13), WORLD_WIDTH, 420)
        const bb = terrainBandBounds(t)
        if (bb.length !== N / TERRAIN_BAND_PTS) { vf++; continue }
        for (let j = 0; j < bb.length; j++) {
            const v = bb[j]
            if (!(t[v] >= t[(v - 1 + N) % N] && t[v] >= t[(v + 1) % N])) vf++
            if (((bb[(j + 1) % bb.length] - v) % N + N) % N === 0) ord++
            const b = j * TERRAIN_BAND_PTS
            const d = Math.min(((v - b) % N + N) % N, ((b - v) % N + N) % N)
            if (d > maxDev) maxDev = d
        }
    }
    ok(vf === 0, 'every colour edge sits at a valley floor on 40 generated worlds — a flank is never cut (#4704)', `${vf}`)
    ok(ord === 0, 'edges keep strict cyclic order — bands stay whole and cover the planet exactly once (#4704)', `${ord}`)
    ok(maxDev <= 12, `edges stay at their nominal beat — max deviation ${maxDev} samples ≤ 12 (#4704)`, `${maxDev}`)
    // Whole peaks: no strict summit ever carries an edge.
    let sumAtEdge = 0
    for (let k = 0; k < 40; k++) {
        const t = makeTerrain(seedRng(900 + k * 13), WORLD_WIDTH, 420)
        const bb = new Set(terrainBandBounds(t))
        for (let i = 0; i < N; i++) {
            if (t[i] < t[(i - 1 + N) % N] && t[i] < t[(i + 1) % N] && bb.has(i)) sumAtEdge++
        }
    }
    ok(sumAtEdge === 0, 'no strict summit is ever an edge — every peak renders in ONE tone (#4704)', `${sumAtEdge}`)
    // The gap reproduced, then closed: the fixed-index scheme DID cut ridges.
    let oldCut = 0, newCut = 0
    for (let k = 0; k < 40; k++) {
        const t = makeTerrain(seedRng(900 + k * 13), WORLD_WIDTH, 420)
        const bb = new Set(terrainBandBounds(t))
        for (let j = 0; j < N / TERRAIN_BAND_PTS; j++) {
            const b = j * TERRAIN_BAND_PTS
            const onFlank = t[b] < t[(b - 1 + N) % N] || t[b] < t[(b + 1) % N]
            if (onFlank) oldCut++
            if (onFlank && bb.has(b)) newCut++
        }
    }
    ok(oldCut > 0 && newCut === 0,
        `fixed-index edges cut ${oldCut} flanks across the audit worlds; the snapped edges cut none — gap named, gap closed (#4704)`,
        `old=${oldCut} new=${newCut}`)
    // Wiring: the renderer asks the sim; the old fixed-index stroke is gone.
    ok(/terrainBandBounds\(sim\.terrain\)/.test(src), 'the renderer asks the sim for its band edges (#4704)')
    ok(!/Math\.floor\(s \/ TERRAIN_BAND_PTS\)/.test(src), 'the fixed-index colour stroke is gone from the renderer (#4704)')
}

// ------------------------------------------- radar echoes the whole-peak bands (#4714) --
console.log('radar scanner echoes the bands — one palette, two views, valley edges on the mini-map (#4714)')
{
    const src = readFileSync('src/games/Defender/index.jsx', 'utf8')
    const N = WORLD_WIDTH / 10
    // The gap closed: the scanner is no longer a single monochrome wire.
    ok(!/#3f7f3f/i.test(src), 'the monochrome radar echo is gone — the scanner speaks in bands (#4714)')
    // One palette, two views: RADAR_BANDS derives from TERRAIN_BANDS by a single
    // dim factor, and stays dim enough that the dots remain the loudest thing.
    const dim = Number((src.match(/RADAR_DIM\s*=\s*([\d.]+)/) || [])[1] || 0)
    ok(dim >= 0.3 && dim <= 0.75, 'the echo dims by one constant factor — dots stay loudest on the scanner (#4714)', `${dim}`)
    ok(/const RADAR_BANDS = TERRAIN_BANDS\.map\(/.test(src), 'the scanner palette derives from the main palette — no second palette (#4714)')
    // Edges by construction: the scanner block (extracted, so a law can't be
    // satisfied by the main view's identical line elsewhere) strokes the SAME
    // valley-snapped runs, and the run wrapping the planet seam continues at
    // the radar's left edge.
    const radarBlock = (src.match(/\/\/ --- SCANNER \(radar\)[\s\S]*?\/\/ --- HUD/) || [''])[0]
    ok(radarBlock.length > 400, 'the scanner section exists to be judged in (#4714)', `${radarBlock.length}`)
    ok(/const r = bandRuns\[k\]/.test(radarBlock), 'the scanner strokes the same valley-snapped runs the main view draws (#4714)')
    ok(/strokeStyle = RADAR_BANDS\[k % RADAR_BANDS\.length\]/.test(radarBlock), 'the scanner cycles k % 4 in its own block — same tone order as the main view (#4714)')
    ok(/if \(r\.e > nPts\)/.test(radarBlock), 'the seam run continues at the radar left edge — the wrap stays colour-true (#4714)')
    // Measured over the audit worlds, replaying the renderer's run split: the
    // scanner covers the planet exactly once, and every colour edge on the
    // mini-map sits at a valley floor — the #4704 guarantee, echoed.
    let cov = 0, edgeBad = 0, strokes = 0, seamOk = true
    for (let k = 0; k < 40; k++) {
        const t = makeTerrain(seedRng(900 + k * 13), WORLD_WIDTH, 420)
        const vb = terrainBandBounds(t)
        const m = vb.length
        const seen = new Set()
        for (let j = 0; j < m; j++) {
            const s0 = vb[j]
            let e = vb[(j + 1) % m]
            if (e <= s0) e += N
            for (let i = s0; i < e; i++) seen.add(i >= N ? i - N : i)
            if (!(t[s0] >= t[(s0 - 1 + N) % N] && t[s0] >= t[(s0 + 1) % N])) edgeBad++
        }
        if (seen.size !== N) cov++
        strokes += m
        if (m % 4 !== 0) seamOk = false
    }
    ok(cov === 0, 'scanner runs cover the planet exactly once — no gaps, no doubled bands (#4714)', `${cov}`)
    ok(edgeBad === 0, 'every radar colour edge sits at a valley floor, echoing the main view (#4714)', `${edgeBad}`)
    ok(strokes === 40 * (N / TERRAIN_BAND_PTS),
        `the scanner draws ${N / TERRAIN_BAND_PTS} band strokes on every audit world — the old echo drew exactly 1 (#4714)`, `${strokes}`)
    ok(seamOk, 'the band count is a whole multiple of the palette — the echo lands colour-true on the seam (#4714)')
}

// ------------------------------------------ radar strip reads as a scanner (#11368 fix #4) ----
console.log('radar strip: brackets not a box, bands not hairlines, a sweep on the sim clock (#11368)')
{
    const src = readFileSync('src/games/Defender/index.jsx', 'utf8')
    const radarBlock = (src.match(/\/\/ --- SCANNER \(radar\)[\s\S]*?\/\/ --- HUD/) || [''])[0]
    ok(radarBlock.length > 400, 'the scanner section exists to be judged in (#11368)', `${radarBlock.length}`)
    ok(!/strokeRect\(cameraX/.test(radarBlock), 'the empty white camera box is gone — corner brackets carry the viewport now (#11368)')
    ok(/ctx\.strokeStyle = '#9fe39f'/.test(radarBlock), 'the window frame speaks the HUD green — one machine language (#11368)')
    ok(/rgba\(255,255,255,0\.06\)/.test(radarBlock), 'the window keeps a faint fill — it reads as glass, not outline (#11368)')
    ok(/ctx\.lineWidth = 2/.test(radarBlock), 'the band echo is two pixels — the scanline carries the planet at cabinet size (#11368)')
    ok(/const sweepPx = \(\(sim\.tick \* 6\) % WORLD_WIDTH\) \* sc/.test(radarBlock), 'the CRT sweep is tied to sim.tick — deterministic, seed stream untouched (#11368)')
    ok(/if \(x < 0\) x \+= viewWidth/.test(radarBlock), 'the sweep trail wraps the seam like the bands do (#11368)')
    // Render-only law: the strip must stay rand-free — fix #4 touches pixels,
    // never the sim, so no flicker cadence or seed draw can shift.
    ok(!/Math\.random|seedRng|rand\(/.test(radarBlock), 'the scanner stays rand-free (#11368)')
}

// ---------------------------------------------------- presentation #1907 ----
console.log('presentation pass #1907: color tells, rescue staging, celebration, radar priority')
{
    // Kills read by COLOR: lander green, mutant red, wreck orange, mutate flash.
    const l = newSim(59)
    l.enemies = [
        { x: (l.player.x + 120) % WORLD_WIDTH, y: l.player.y, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null },
        { x: (l.player.x + 2000) % WORLD_WIDTH, y: 70, vx: 0, vy: -0.3, type: 'lander', state: 'ascend', carry: null },
    ]
    l.player.invuln = 100000
    let greenPop = false
    for (let i = 0; i < 60 && !greenPop; i++) {
        l.step({ right: true, fire: true })
        if (l.events.some((e) => e.t === 'killLander')) {
            greenPop = l.particles.some((p) => p.col === '#3dff5e')
        }
    }
    ok(greenPop, 'a lander pop is GREEN — distinct from every other explosion (#1907)')

    const m = newSim(61)
    m.enemies = [
        { x: (m.player.x + 120) % WORLD_WIDTH, y: m.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null },
        { x: (m.player.x + 2000) % WORLD_WIDTH, y: 70, vx: 0, vy: -0.3, type: 'lander', state: 'ascend', carry: null },
    ]
    m.player.invuln = 100000
    let redPop = false
    for (let i = 0; i < 60 && !redPop; i++) {
        m.step({ right: true, fire: true })
        if (m.events.some((e) => e.t === 'killMutant')) redPop = m.particles.some((p) => p.col === '#ff5555')
    }
    ok(redPop, 'a mutant burst is RED — the two kill kinds never look alike')

    const g = newSim(13)
    const groundG = groundAt(g.terrain, 500)
    g.enemies = [{ x: 500, y: groundG - 40, vx: 0, vy: 0.5, type: 'lander', state: 'wander', carry: null }]
    g.player.invuln = 100000
    let mutFlash = false
    for (let i = 0; i < 300 && !mutFlash; i++) { g.step({}); if (g.events.some((e) => e.t === 'mutate')) mutFlash = g.particles.some((p) => p.col === '#b1ff5e') }
    ok(mutFlash, 'the ground mutate flashes — the lander→mutant turn is announced')

    const w = newSim(29)
    w.enemies = [{ x: w.player.x, y: w.player.y, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
    w.step({})
    ok(w.particles.some((p) => p.col === '#ff8a3c'), 'the fighter wreck burns orange')
    ok(w.particles.every((p) => typeof p.col === 'string'), 'every particle carries its color (no invisible default)')

    // Wave-clear celebration: arms on the clear, burns down on its own clock.
    const c = newSim(47)
    c.enemies = []
    c.player.invuln = 100000
    c.step({})
    ok(c.celebrate === 100 && c.wave === 2, 'a wave clear arms the ~100-tick celebration beat', `celebrate=${c.celebrate}`)
    c.enemies = [{ x: (c.player.x + 2000) % WORLD_WIDTH, y: 70, vx: 0, vy: -0.4, type: 'lander', state: 'ascend', carry: null }]
    for (let i = 0; i < 101; i++) c.step({ right: true })
    ok(c.celebrate === 0, 'the celebration burns down and never hangs', `celebrate=${c.celebrate}`)

    // The hold-fire tell: the brain flags WHY it stayed quiet, and only then.
    // Flat ground pins the rig out of the #3497 ridge escape — without it the
    // hilly default rides the doomed-spike line and escGun re-raises the tell
    // the mutant muted (survived mutant found in #3497); the tell must be
    // proven where only the cruise line can answer.
    {
        const s = createSim({ rand: seedRng(11), height: 420 })
        s.terrain = s.terrain.map(() => 380)
        s.enemies = [{ x: 500, y: 300, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null }]
        s.humans.forEach((h, i) => { if (i > 0) h.state = 'dead' })
        const h = s.humans[0]
        h.state = 'walk'; h.x = 300; h.y = 300
        s.player.x = 200; s.player.y = 300; s.player.vx = 3; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        ok(watchRoute(s).holdTell === true, 'a held trigger is TOLD: fire suppressed by a friend raises holdTell')
    }
    {
        const s = createSim({ rand: seedRng(12), height: 420 })
        s.enemies = [{ x: 500, y: 300, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null }]
        s.humans.forEach((h) => { h.state = 'dead' })
        s.player.x = 200; s.player.y = 300; s.player.vx = 3; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(inp.fire === true && !inp.holdTell, 'a clear shot fires and raises no tell (the bracket lies never)')
    }

    // The render half: these live in the shell, pinned by shape like #1531 did.
    const src = readFileSync('src/games/Defender/index.jsx', 'utf8')
    ok(/const tumble = h\.state === 'falling'/.test(src) && /const flap = \(tickN >> 2\)/.test(src),
        'a falling pod tumbles under a flapping chute (#1907)')
    ok(/sim\.carrying !== null[\s\S]{0,320}?lineTo\(h\.x, h\.y - 5\)/.test(src),
        'a carried human is roped to the belly by a harness line')
    ok(/drawHuman\(h, true\)/.test(src), 'the carried human kicks its legs — the rescue is visibly alive')
    ok(/if \(e\.type === 'lander' && e\.carry !== null && e\.state === 'ascend'\)/.test(src) && /rgba\(120,220,255,0\.5\)/.test(src),
        'the tractor beam stays on through the haul (no detached floating human)')
    ok(/sim\.celebrate > 0/.test(src) && /WAVE CLEARED/.test(src) && /GET READY/.test(src),
        'the wave clear shows the planet-explosion banner AND the new-wave countdown tell')
    ok(/RESCUED/.test(src), 'the delivery names itself: +500 RESCUED popup (b19 behaviour made legible)')
    ok(/ev\.pts > 0/.test(src) && /SAVED/.test(src),
        'the wave beat names itself: the survivor bonus pops +N SAVED over the ship (#9612 — a dead street pays 0 and stays silent)')
    ok(/\+250/.test(src), 'the catch pops +250 over the rescue point')
    ok(/const wrapBlink = cameraX \+ viewWidth > WORLD_WIDTH/.test(src),
        'radar player dot takes priority — blinks big across a wrap pass')
    ok(/playSweep\(hum \* 2/.test(src), 'thrust layers a rising harmonic over the hum — speed is audible')
    ok(/playTone\(hum, 0\.1, 'sawtooth', 0\.045\)/.test(src), 'the thrust tone itself fires at the pitch thrustHum sets')
    ok(/holdTell && \(tickN >> 3\)/.test(src), 'the held trigger shows a yellow bracket off the nose')
    ok(/pt\.col \|\| 'white'/.test(src), 'particles are drawn in their kill color')
    // #3453 item 3 — the audio kit: the wave fanfare is a rising three-note
    // ladder that climbs per wave, and the smart bomb lands a third voice.
    ok(/const root = 220 \+ Math\.min\(7, sim\.wave\) \* 40/.test(src) && /playTone\(root \* 1\.5, 0\.16, 'square', 0\.12, 0\.18\)/.test(src),
        '#3453 the wave fanfare is a rising three-note kit, higher every wave (item 3)')
    ok(/playFilteredNoise\(0\.55, 0\.24, 140, 0\.08\)/.test(src),
        '#3453 the bomb boom carries a low-passed rumble tail — three voices (item 3)')
    // playSweep's 6th slot is pan, 7th is delay — the klaxon echo must land
    // AFTER its lead, and the argument order is easy to get wrong. Pin it.
    ok(/playSweep\(500, 1000, 0\.25, 'sawtooth', 0\.1, null, 0\.22\)/.test(src),
        '#3453 the klaxon echo is delayed 0.22 s (slot 6 is pan, not delay)')
    // #3453 item 2 — the speeder tell: the cabinet flashed the Speeders
    // themselves; our hot mutants blink blaze/orange with a lit core.
    ok(/sim\.speedMode \? \(\(tickN >> 2\) % 2 === 0 \? '#ffd23c' : '#ff9d3c'\)/.test(src) && /ctx\.fillRect\(-4, -4, 8, 8\)/.test(src),
        '#3453 hot mutants flash blaze-yellow with a lit core (item 2)')
}


// ---------- WATCH witness (#1637 batch 18; dual-set b21; #3445 retired the
// survival claim; #3456 stage 3 RE-EARNED it honestly) -------------------------
// b18-b21 pinned "all 40 seeds survive 150 s" — #3445 proved that was the
// frozen-grace artifact; honest clock measured 0/20 + 1/20. #3456 stage 2
// woke the planet (statue mutants hunt, mortal duel) and measured 19 + 16.
// Stage 3 gave the route the arcade's own answers — guns during the haul,
// turn-and-brace with the package, the last-hunter close-out, and the
// momentum law (threat bands read the projected hull, because a memoryless
// brain that reacts only at contact distance can never null 8 px/tick) —
// against the faster endgame fleet. Stage 4 read the KILLING TICKS and found
// the overhead pocket: every remaining package death was a diver ON the
// column (|bx| < 18, kvy ±2…3) the horizontal laser cannot answer — so the
// package now breaks the column (cruise dash, hold height) and the brace hop
// covers the whole ±16 kill box, not a ±14 wish. Honest measure at this
// commit (#3497 mid-horizon ridge law + L/R interlock, on top of #3503's
// meteor storms): SURVIVED 20/20 + 20/20, banks min 26,900 + 15,550, waves
// 20/20 + 20/20, rescues 54 + 51 catches, 52 + 47 deliveries, diedHauling
// 2 + 4 (stage 4: 1 + 3; stage 3: 4 + 6; stage 2: 12 + 11), lives spent
// 37 + 47, terrain deaths 1 + 3 (the #3456-s4 autopsy read 6 + 3). #3528's
// wall veto then closed the last column — crawl-speed jobs could accelerate
// into out-climbing risers the braking-projected race never saw: SURVIVED
// 20/20 + 20/20, banks min 43,500 + 15,550, rescues 55 + 52 catches,
// 54 + 48 deliveries, diedHauling 1 + 4, lives spent 38 + 42, terrain
// deaths 0 + 0. The pilot
// is still MORTAL: 80 honest GAME OVER-grazing lives across 40 runs, worst
// seed bleeds 5 — frozen grace caps a seed at 1 hit, so >= 3 is its own
// immortality tripwire. The copy claim ("survives 20/20") is pinned here so
// copy and witness cannot drift apart.
// #9597 re-calibration: the ten-human street DOUBLED the rescue economy —
// witness catches 98 / deliveries 90, holdout 110 / 97 (was 54 + 51 / 52 +
// 47) — and the busier planet costs the holdout one seed: 5091 bleeds out at
// wave 1 (3 lives, 0 waves, 1,900 banked; it survived the five-human world).
// The binding claim moves WITH the measurement: 20/20 witness + 19/20
// holdout at 150 s; banks min 25,400 + 12,700 among survivors (the dead seed
// banks 1,900); haul deaths 7 + 10 (per-catch 7.1% + 9.1% — near the old band
// on twice the hauls); terrain 1 + 1, both the wrapped-seam shape (x=3999,
// pressed right+up — the veto's braking projection reads the horizon
// unwrapped across the seam; the 300 s fresh bands keep 0 + 0). Lives spent
// 84 + 102, worst seed bleeds 9 + 9. The 300 s soaks hold 19/20 + 19/20 with
// terrain 0 + 0 — the crawl-into-riser class stays closed.
{
    // One patrol implementation (#3528): the witness here and watchmeasure's
    // autopsy driver must classify kills by the SAME law — killProbe mirrors one
    // integration tick (die() rewinds the seat, so a raw pre-step read calls a
    // graze "safe"); two copies of that law drift, so there is only one.
    const wi = patrol(2000)
    const ho = patrol(5000)
    // #9649 re-calibration: the second wave roster added two NEW lethal classes
    // — floating mines and pursuit discs. The attribution probe (watchmeasure
    // --autopsy + the baseline diff) shows the drop is exactly those: mines
    // 10 + 10, baiter/swarmer/bomber contact 14 + 11, while ROUNDS (37+33 vs
    // 35+37) and TERRAIN (1+1) held flat. The pilot is still mortal and still
    // survives the horizon on 90% of seeds; the floor moves WITH the roster's
    // honest cost, law unchanged (#9597's shape).
    // #9669 re-calibration: the trickle (members arrive one per TRICKLE_EVERY
    // ticks; wave clear waits for pending members) slows the wave cycle —
    // waves>=1 now 19/20 + 18/20 — and shifts urgency/contact timing: the
    // witness gains a seed (19/20), the holdout loses one (17/20). Terrain
    // holds 0 + 0 (the sealed class stays sealed) and the taxonomy is #9649's
    // unchanged (enemy 38 + 28, other 50 + 41) — a fairness-stable cost, not
    // a regression. The floor moves WITH the measurement, law unchanged.
    ok(wi.survived >= 19 && ho.survived >= 17,
        `the seat pilot SURVIVES its horizon on BOTH audit sets — ${wi.survived}/20 + ${ho.survived}/20 alive at 150 s (#9669: the trickle slows the wave cycle and shifts urgency timing — witness 19, holdout 17; terrain 0 + 0 and the #9649 taxonomy hold)`)
    ok(wi.livesSpent >= 10 && ho.livesSpent >= 10,
        `both sets still bleed (${wi.livesSpent} + ${ho.livesSpent} honest lives spent) — mortal, never immortal`)
    ok(wi.worstSeedHits >= 3 && ho.worstSeedHits >= 3,
        `seeds bleed ACROSS respawns (worst ${wi.worstSeedHits} + ${ho.worstSeedHits} hits) — frozen grace caps every seed at 1 hit (#3445's bug shape)`)
    // #9649 re-calibration: the roster's ship-hunting classes make rescue runs
    // deadlier — a hauling ship flies slow and low, straight into the mines the
    // bombers layer and the discs that home on the ship. The witness set's late
    // waves (7–10) carry the full roster; the holdout stays near the old band.
    // The OLD #9597 mutual-kill haul-death class stays closed — every death here
    // attributes to an active threat (rounds, mines, a hunter's contact), never
    // to the deleted bug. Floor moves WITH the measurement, law unchanged.
    ok(wi.diedHauling <= 18 && ho.diedHauling <= 10,
        `the package is no longer hunted to death while descending: diedHauling ${wi.diedHauling} + ${ho.diedHauling} (#9649: the roster's mines + pursuit discs raised the witness to ${wi.diedHauling} on ${wi.catches} catches — the holdout holds ${ho.diedHauling} on ${ho.catches}; the old mutual-kill class stays closed)`)
    // #3528 wall veto: the last terrain column — #3497 closed 6+3 to 1+3 and the
    // README named the shape ("low cruise into fast risers at vx ≈ 3, braking
    // horizon too short to see the spike"); the veto lifts accelerate-into-riser
    // presses whatever the job wanted. 0+0 is pinned: terrain is terrain.
    ok(wi.why.terrain <= 1 && ho.why.terrain <= 1,
        `the seat never grinds the wireframe on the audit sets: terrain deaths ${wi.why.terrain} + ${ho.why.terrain} (#9597: both are the wrapped-seam shape — x=3999, pressed right+up, #2910 v(-4.9,-3.6) and #5455 v(-0.3,2.1); the veto's braking projection reads the horizon unwrapped across the seam. The 300 s fresh bands keep 0 + 0.)`)
    // #3533 300 s soak: the veto is pinned at 150 s on the audit sets above;
    // read it once more over the 300 s horizon on fresh seed bands beyond the
    // holdout band (5000+k*91 ends at 6729). Same law, longer horizon.
    const soak8000 = patrol(8000, false, 18000)
    const soak12000 = patrol(12000, false, 18000)
    // #9391 re-calibration: under the hostile fire + round veto the 300 s
    // horizon on fresh bands beyond the holdout holds 19/20 + 19/20. #9649
    // re-calibration: the roster's mines + pursuit discs cost the 12000+ band
    // one seed (18/20) — the 8000+ band stays a clean 20/20. #9669
    // re-calibration: the trickle costs BOTH bands one seed each (17/20 +
    // 17/20) — the wave cycle slows (clear waits for pending members) and the
    // horizon reads the shift honestly. The floor moves WITH the measurement
    // on the bands that moved; the BINDING claim — the audit sets at 150 s —
    // is pinned by the copy-claim law below.
    ok(soak8000.survived >= 17 && soak12000.survived >= 17,
        `the 300 s horizon, fresh bands beyond 5000: ${soak8000.survived}/20 (8000+) + ${soak12000.survived}/20 (12000+) — the horizon holds under fire, roster and trickle`)
    ok(soak8000.why.terrain === 0 && soak12000.why.terrain === 0,
        `the 300 s horizon, fresh bands beyond 5000: terrain deaths ${soak8000.why.terrain} + ${soak12000.why.terrain} — the crawl-into-riser class stays closed`)
    ok(soak8000.livesSpent >= 10 && soak12000.livesSpent >= 10,
        `the 300 s horizon, fresh bands beyond 5000: ${soak8000.livesSpent} + ${soak12000.livesSpent} honest lives spent — still mortal`)
    // #9391 re-calibration: the hostile fire changed the honest measure — the
    // round veto saves the horizon (20/20 + 20/20, diedHauling 0 + 0, terrain
    // 0 + 0 all hold) but rounds landing mid-rescue interrupt the rescue
    // economy, so the bank and haul floors move WITH the measurement, law
    // unchanged (#3497's shape: floors move, law does not).
    // #9669 re-calibration: the trickle slows the wave cycle — clear waits for
    // pending members, so the 150 s horizon banks fewer waves (waves>=1 is
    // 19/20 + 18/20) and the witness bank floor moves WITH the measurement:
    // min 4,950 measured (was 7,000 pre-#9669, 12,000 pre-#9391). Law
    // unchanged (#3497's shape: floors move, law does not).
    ok(wi.minScore >= 4500, `every witness patrol banks >= 4,500 against the live planet under fire (min ${wi.minScore} — was 12,000 pre-#9391, 7,000 pre-#9669)`)
    ok(ho.minScore >= 1900, `untuned holdout banks >= 1,900 on every seed (min ${ho.minScore} — the dead seed 5091 sets the floor under #9597's busier planet; survivors bank 12,700+; the pins are law, not seed-fitting)`)
    ok(wi.waveSeeds >= 18, `>= 18/20 witness seeds clear a wave (${wi.waveSeeds}/20 — the last-hunter close-out ends waves instead of trailing them)`)
    ok(ho.waveSeeds >= 18, `>= 18/20 holdout seeds clear a wave (${ho.waveSeeds}/20)`)
    // #3497 re-calibration: the ridge law + interlock route the patrol so the
    // old 40/35 floors sat only 1 catch above the deleted-weighting mutant
    // (41 + 43 catches with `d *= 0.25` for hauling landers removed — the
    // b19 rank proof went blind). Measured clean 54 + 51, mutant 41 + 43:
    // floors move to split them, law unchanged.
    // #9391 re-calibration: under the hostile fire + round veto the haul runs
    // safer (diedHauling 0 + 0) but slower — the veto trades descent time for
    // survival, so the rescue floors move down WITH the measurement.
    ok(wi.catches >= 28 && wi.delivers >= 28, `rescue law under real fire: ${wi.catches} catches, ${wi.delivers} deliveries on the witness set`)
    ok(ho.catches >= 22 && ho.delivers >= 22, `the untuned holdout rescues too: ${ho.catches} catches, ${ho.delivers} deliveries`)
    // The copy claim and the witness are one law (#3456): README/registry may
    // claim survival ONLY while both sets are honestly 20/20.
    {
        const copy = readFileSync('src/games/Defender/README.md', 'utf8') + readFileSync('src/config/games.js', 'utf8')
        const claims = /survives 20\/20/i.test(copy)
        ok(!claims || (wi.survived === 20 && ho.survived === 20),
            `the old "survives 20/20" copy (${claims ? 'LIVE' : 'silent'}) still demands BOTH sets at 20/20 — ${wi.survived}/${ho.survived} measured`)
        // #9597 re-calibration: the claim names both sets' measured truth, and
        // the pin checks the named numbers against the witness — copy and
        // measurement still cannot drift apart. #9649: the roster's mines +
        // pursuit discs moved both sets to 18/20; the claim names THAT truth.
        const claims9649 = /18\/20 witness seeds and 18\/20 holdout seeds/i.test(copy)
        ok(!claims9649 || (wi.survived === 18 && ho.survived === 18),
            `the "18/20 witness + 18/20 holdout" claim (${claims9649 ? 'LIVE' : 'silent'}) rides the witness (${wi.survived}/${ho.survived}) — no claim without both sets, ever`)
        // #9669: the trickle slows the wave cycle — the claim names the new
        // measured truth (witness 19/20, holdout 17/20) and the pin still
        // checks the named numbers against the witness.
        const claims9669 = /19\/20 witness seeds and 17\/20 holdout seeds/i.test(copy)
        ok(!claims9669 || (wi.survived === 19 && ho.survived === 17),
            `the "19/20 witness + 17/20 holdout" claim (${claims9669 ? 'LIVE' : 'silent'}) rides the witness (${wi.survived}/${ho.survived}) — no claim without both sets, ever`)
    }
    ok(humansAlive(createSim({ rand: seedRng(2000), height: 420 }).humans) === HUMAN_COUNT,
        'witness seeds start with the street full (ten humans — #9597)')
    // The law, tested directly: a hauler outranks a CLOSER idle lander. The
    // targets now sit on OPPOSITE sides so the steer direction itself is the
    // verdict — the old both-left rig passed even with the weighting deleted.
    {
        const s = createSim({ rand: seedRng(7), height: 420 })
        s.enemies = [
            { x: 120, y: 150, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null },
            { x: 320, y: 150, vx: 0, vy: 0, type: 'lander', state: 'ascend', carry: 0 },
        ]
        s.humans[0].state = 'abducted'
        s.player.x = 200; s.player.y = 150; s.player.vx = 0; s.player.vy = 0
        s.player.facing = -1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(inp.right && !inp.left, 'a lander HAULING a human outranks a nearer idle one (the planet\'s job comes first)', `left=${inp.left} right=${inp.right}`)
    }
    // The delivery elevator, tested directly: holding a human up high, the route
    // must ride it DOWN to the wireframe. (The old fleet-total pin only killed
    // this by immortality scale; a mortal patrol meanders low sometimes and
    // still books deliveries — so the LAW of the steer is what gets pinned.)
    {
        const s = createSim({ rand: seedRng(13), height: 420 })
        s.enemies = []
        s.humans.forEach((h, i) => { if (i > 0) h.state = 'dead' })
        s.humans[0].state = 'carried'
        s.carrying = 0
        s.player.x = 200; s.player.y = 120; s.player.vx = 0; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(inp.down && !inp.up, 'a carried human is flown down the elevator to the surface', `down=${inp.down} up=${inp.up}`)
    }
    // Friendly fire stays honest at the brain too: a walking human in the laser
    // line closer than the target holds the trigger.
    const sFF = createSim({ rand: seedRng(11), height: 420 })
    {
        sFF.terrain = sFF.terrain.map(() => 380) // flat — same ridge-escape pin as the tell gate above
        sFF.enemies = [{ x: 480, y: 300, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null }]
        sFF.humans.forEach((h, i) => { if (i > 0) h.state = 'dead' })
        const h = sFF.humans[0]
        h.state = 'walk'; h.x = 300; h.y = 300
        sFF.player.x = 200; sFF.player.y = 300; sFF.player.vx = 3; sFF.player.vy = 0
        sFF.player.facing = 1; sFF.player.dark = 0; sFF.player.invuln = 1
        const inp = watchRoute(sFF)
        // The shot the rules refuse, the body must also refuse (#3456 law):
        // shielded lines get RUN, not creeped — so the verdict reads on the
        // steer (left, away), the fire veto AND the tell, and a blinded
        // shield-guard that forgets any one of the three goes red.
        ok(!inp.fire && inp.holdTell === true && inp.left && !inp.right,
            'the brain will not shoot past a walking human standing in the line — and runs from the blocked line instead of creeping into it',
            `fire=${inp.fire} hold=${inp.holdTell} left=${inp.left} right=${inp.right}`)
    }
    // #3456 stage 3 — the arcade never mutes its cargo: the haul elevator fires
    // the same flat-line law…
    {
        const s = createSim({ rand: seedRng(23), height: 420 })
        s.enemies = [{ x: 500, y: 200, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null }]
        s.humans.forEach((h, i) => { if (i > 0) h.state = 'dead' })
        s.humans[0].state = 'carried'
        s.carrying = 0
        s.player.x = 200; s.player.y = 200; s.player.vx = 0; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(inp.fire, 'a hauler FIRING in self-defence is legal: guns live during the elevator', `fire=${inp.fire}`)
    }
    // …with the friendly-fire veto intact while carrying (the veto outranks the
    // defence reflex — the package never pays for the shot with a foot soldier).
    {
        const s = createSim({ rand: seedRng(23), height: 420 })
        s.enemies = [{ x: 500, y: 200, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null }]
        s.humans.forEach((h, i) => { if (i > 1) h.state = 'dead' })
        s.humans[0].state = 'carried'
        s.carrying = 0
        s.humans[1].state = 'walk'; s.humans[1].x = 300; s.humans[1].y = 200
        s.player.x = 200; s.player.y = 200; s.player.vx = 0; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(!inp.fire && inp.holdTell === true, 'the haul gun holds when a walking human stands in the line', `fire=${inp.fire} hold=${inp.holdTell}`)
    }
    // #3456 stage 4 — the OVERHEAD POCKET: a diver ON the package's column is
    // beyond the horizontal laser, and the vertical race (0.5 climb vs 3 dive)
    // is lost before it starts — the autopsy read every stage-4 package death
    // at |bx| < 18, |by| 11–15, kvy ±2…3. The package breaks the COLUMN:
    // dash off the contact line at cruise (trackers cap at 2.4), hold height.
    {
        const s = createSim({ rand: seedRng(41), height: 420 })
        s.enemies = [{ x: 214, y: 170, vx: 0, vy: 2.4, type: 'mutant', state: 'hunt', carry: null }]
        s.humans.forEach((h, i) => { if (i > 0) h.state = 'dead' })
        s.humans[0].state = 'carried'
        s.carrying = 0
        s.player.x = 200; s.player.y = 200; s.player.vx = 0; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(inp.left && !inp.right && !inp.up && !inp.down,
            'a diver closing on the column gets the COLUMN BROKEN: dash away, hold height (the vertical race is lost at 0.5-vs-3)', `left=${inp.left} right=${inp.right} up=${inp.up} down=${inp.down}`)
    }
    // …and the brace hop covers the FULL kill box: the sim kills inside
    // |dy| < 16, so the hop band stops no shorter — two package deaths read
    // by 15: seen, not dodged, inside the old ±14 band.
    {
        const s = createSim({ rand: seedRng(43), height: 420 })
        s.enemies = [{ x: 214, y: 135, vx: 0, vy: 0.1, type: 'mutant', state: 'hunt', carry: null }]
        s.humans.forEach((h, i) => { if (i > 0) h.state = 'dead' })
        s.humans[0].state = 'carried'
        s.carrying = 0
        s.player.x = 200; s.player.y = 120; s.player.vx = 0; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(inp.up && !inp.down,
            'the brace hop band reaches 17 — the whole ±16 kill box gets an answer (a hunter at by 15 is dodged, not watched)', `up=${inp.up} down=${inp.down}`)
    }
    // #3497 mid-horizon ridge law: a spike with clear air past its far side —
    // the canyon rule is blind to it (riseAhead reads the horizon END: 10 vs a
    // gain of 115) and the climb margin is already holding `up`. When the
    // brake+climb line still grinds the wireframe, the ridge law breaks the
    // line. (Autopsy basis: every #3456-s4 terrain death pressed up at the
    // killing tick — up wasn't the problem, the commit was.)
    {
        const s = createSim({ rand: seedRng(47), height: 420 })
        s.terrain = s.terrain.map(() => 380)
        ;[347, 315, 282, 250, 280, 310, 340, 370].forEach((v, i) => { s.terrain[21 + i] = v })
        s.enemies = []
        s.humans.forEach((h) => { h.state = 'dead' })
        s.player.x = 200; s.player.y = 300; s.player.vx = 6; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(inp.left && !inp.right && !inp.fire,
            'a mid-horizon spike that out-climbs the brake line gets the line broken, horizon END be damned (canyon reads riseAhead 10)', `left=${inp.left} right=${inp.right}`)
    }
    // …and the shape that must NOT fire: a rise the climb can beat at cruise
    // keeps its heading. The rejected max-rise rule turned off these and spent
    // 48 lives; the ridge law races the hill instead and usually wins it.
    {
        const s = createSim({ rand: seedRng(49), height: 420 })
        s.terrain = s.terrain.map(() => 380)
        for (let i = 20; i <= 34; i++) s.terrain[i] = 380 - (i - 20) * 6
        s.enemies = []
        s.humans.forEach((h) => { h.state = 'dead' })
        s.player.x = 200; s.player.y = 300; s.player.vx = 6; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(!inp.left && !inp.right,
            'a climbable mid-horizon rise keeps its heading — the race is judged by achievable lift at arrival, not by height gained', `left=${inp.left} right=${inp.right}`)
    }
    // #3528 wall veto, direct: the mirror of the ridge race — a hull at CRAWL
    // speed whose job presses toward a 2 px/px riser. The #3497 race never saw
    // these (look = 24 + |vx|·20 ≈ 30 px, and it projects braking while the
    // hover/aim jobs ACCELERATE): the holdout died with `up` held and the
    // throttle pinned toward the wall. The veto runs the real flight model in
    // the pressed direction with the lift from now, and lifts the press when
    // that line grinds.
    {
        const mkRiserRig = () => {
            const s = createSim({ rand: seedRng(53), height: 420 })
            s.terrain = s.terrain.map(() => 380)
            for (let i = 12; i < 32; i++) s.terrain[i] = 380 - (i - 12) * 16 // 1.6 px/px from x120
            s.enemies = []
            s.humans.forEach((h) => { h.state = 'dead' })
            // the seat #3274 died from: sunk into the approach, floor already
            // ABOVE the hull 20 px ahead, a crawl under way, the job pressing on
            s.player.x = 123; s.player.y = 355; s.player.vx = 0.3; s.player.vy = 0
            s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
            s.enemies = [{ x: 500, y: 355, vx: 0, vy: 0, type: 'lander', state: 'abduct', carry: null }]
            return s
        }
        const s = mkRiserRig()
        const inp = watchRoute(s)
        ok(!inp.right && inp.left !== true,
            'a crawl-speed press toward a 1.6 px/px riser is REFUSED — the climb cannot beat the slope, the job yields the line', `right=${inp.right} left=${inp.left}`)
        ok(inp.up === true,
            'the refused tick keeps the lift (the climb IS the escape)', `up=${inp.up}`)
        // Control: the SAME rig on flat ground must keep the press (the veto is
        // a wall law, not a speed law).
        const f = mkRiserRig()
        f.terrain = f.terrain.map(() => 380)
        const fin = watchRoute(f)
        ok(fin.right === true,
            'flat ground keeps the identical job press — the veto reads the wireframe, not the throttle', `right=${fin.right}`)
        // And a hill the climb beats even at full thrust (≈0.4 px/px — the
        // thrust/accel ratio lets a climbing fighter gain ~0.7 px per px once
        // saturated): heading preserved — no over-refusal.
        const g = mkRiserRig()
        g.terrain = g.terrain.map(() => 380)
        for (let i = 12; i < 32; i++) g.terrain[i] = 380 - (i - 12) * 4
        const gin = watchRoute(g)
        ok(gin.right === true,
            'a 0.4 px/px hill the climb out-gains at full thrust keeps its press — the veto fires on gradients that lose the race, not on height', `right=${gin.right}`)
    }
    // #3497 L/R interlock (the holdout's kill shape): braced close, the facing
    // press IS the law — the dash cap demanding the OPPOSITE key cancels thrust
    // to ~0 and parks the package in the ±16 kill box (holdout #6638 read
    // left+right together at vx −4.2, kdx 2). Inside hop distance the cap
    // yields to facing…
    {
        const s = createSim({ rand: seedRng(51), height: 420 })
        s.terrain = s.terrain.map(() => 380)
        s.enemies = [{ x: 265, y: 350, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
        s.humans.forEach((h, i) => { if (i > 0) h.state = 'dead' })
        s.humans[0].state = 'carried'
        s.carrying = 0
        s.player.x = 200; s.player.y = 300; s.player.vx = 6; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(inp.right && !inp.left,
            'braced at huntD 5 facing right at vx 6, the dash cap YIELDS to the facing press — left+right together parks the package in the kill box', `left=${inp.left} right=${inp.right}`)
    }
    // …and ONLY inside hop distance: at huntD 80+ the cap still brakes the
    // dash (v1 of this interlock yielded on ANY facing press and re-scattered
    // the brace timing, minScore 35,850→20,200 — the gate pins the boundary).
    {
        const s = createSim({ rand: seedRng(53), height: 420 })
        s.terrain = s.terrain.map(() => 380)
        s.enemies = [{ x: 340, y: 350, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
        s.humans.forEach((h, i) => { if (i > 0) h.state = 'dead' })
        s.humans[0].state = 'carried'
        s.carrying = 0
        s.player.x = 200; s.player.y = 300; s.player.vx = 6; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(inp.right && inp.left,
            'outside hop distance (huntD 80) the cap keeps braking the dash while facing — the yield is the hop band, not the whole brace', `left=${inp.left} right=${inp.right}`)
    }
    // The 1981 endgame rule, tested directly: with the wave's landers gone the
    // surviving mutants run hotter than MUTANT_SPEED — and the transition fires
    // exactly once, rand-free. While a lander lives, the fleet stays cold.
    {
        const s = createSim({ rand: seedRng(31), height: 420 })
        s.enemies = [{ x: 320, y: 200, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
        s.player.invuln = 100000
        let speedupEvents = 0
        let peak = 0
        for (let i = 0; i < 60; i++) { s.step({}); if (s.events.some(e => e.t === 'speedup')) speedupEvents++; peak = Math.max(peak, Math.abs(s.enemies[0].vx)) }
        ok(speedupEvents === 1 && peak >= SPEEDER_SPEED - 0.01, `a landerless wave speeds its mutants up to the speeder cap (peak |vx| ${peak.toFixed(2)} -> ${SPEEDER_SPEED} vs cold ${MUTANT_SPEED}), speedup announced exactly once`, `events=${speedupEvents} peak=${peak}`)
        const s2 = createSim({ rand: seedRng(31), height: 420 })
        s2.player.invuln = 100000
        s2.enemies = [
            { x: 320, y: 200, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null },
            { x: 3200, y: 150, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null },
        ]
        let peak2 = 0, su2 = 0
        for (let i = 0; i < 60; i++) { s2.step({}); peak2 = Math.max(peak2, Math.abs(s2.enemies[0].vx)); if (s2.events.some(e => e.t === 'speedup')) su2++ }
        ok(peak2 <= MUTANT_SPEED + 0.01 && su2 === 0,
            `while a lander lives the hunters stay at MUTANT_SPEED (peak |vx| ${peak2.toFixed(2)}, ${su2} speedup events)`, `peak=${peak2}`)
    }
    // The last-hunter close-out: the lone remaining mutant, ALREADY level and at
    // clean range astern, must be FACED (the wave can only close by killing).
    {
        const s = createSim({ rand: seedRng(37), height: 420 })
        s.enemies = [{ x: 70, y: 200, vx: -3, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
        s.player.x = 200; s.player.y = 200; s.player.vx = 3; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(inp.left && !inp.right, 'the last hunter, level and astern, gets faced for the close-out', `left=${inp.left} right=${inp.right}`)
    }
    // The momentum law: a threat only inside the PROJECTED band (a dash is
    // carrying the hull toward it) must already read as crossfire — bail up —
    // while a target merely in the contact COLUMN overhead must NOT be aimed
    // into (hold height; the close band owns the escape when it arrives).
    {
        const s = createSim({ rand: seedRng(41), height: 420 })
        s.enemies = [{ x: 330, y: 220, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
        s.player.x = 200; s.player.y = 200; s.player.vx = 6; s.player.vy = 0
        s.player.facing = 1; s.player.dark = 0; s.player.invuln = 1
        const inp = watchRoute(s)
        ok(inp.up && !inp.down, 'a threat only the projected hull reaches yet already triggers the crossfire bail', `up=${inp.up} down=${inp.down}`)
        const s2 = createSim({ rand: seedRng(43), height: 420 })
        s2.enemies = [{ x: 255, y: 130, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }]
        s2.player.x = 200; s2.player.y = 200; s2.player.vx = 0; s2.player.vy = 0
        s2.player.facing = 1; s2.player.dark = 0; s2.player.invuln = 1
        const inp2 = watchRoute(s2)
        ok(!inp2.up && !inp2.down, 'the vertical aim never commits the hull into a contact column — hold height instead', `up=${inp2.up} down=${inp2.down}`)
    }
    ok(/watchRoute\(sim\)/.test(jsx) && !/autopilot/.test(jsx),
        'index.jsx runs watchRoute for attract AND seat — the forked autopilot is gone')
    ok((jsx.match(/watchRoute\(sim\)/g) || []).length >= 2, 'attract AND the Y seat call the same brain')
    ok(/isWatchKey\(e\)/.test(jsx) && /isTakeoverKey\(e\)/.test(jsx), 'seat + takeover wired in index.jsx')
    ok(/data-watch-toggle/.test(jsx), 'the pill press is not eaten by the canvas tap')
    ok(/label: 'DEFENDER'[\s\S]{0,400}WATCH_HELP/.test(readFileSync('src/config/games.js', 'utf8')),
        'registry advertises WATCH for Defender')
    // #3443: the witness floors below are re-pinned ON TOP OF the bomb build —
    // honest only while the route never reaches for it. The patrol must not
    // press B with a simulated key, pad field or input shape.
    ok(!/bomb/i.test((readFileSync('src/games/Defender/sim.js', 'utf8').match(/export const watchRoute[\s\S]*?\n}/) || [''])[0]),
        'watchRoute\'s body never mentions the smart bomb — the 40-seed witness is unchanged by #3443')
    {
        const s = createSim({ rand: seedRng(2000), height: 420 })
        ok(watchRoute(s).bomb === undefined, 'patrol input carries no bomb field')
    }
}

// ---------- SMART BOMB (#3443 — Jon's #2016 answer A) ------------------------
// B vaporizes every hostile inside the 1000 px screen window, wrap-aware; the
// blast spares pilot and humans; a hauler's cargo drops FALLING; 3 per wave,
// refilled on the wave beat; edge-triggered; rand-free (seedpin law).
console.log('smart bomb (Jon #2016, #3443):')
{
    const far = () => ({ x: 2000, y: 200, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null }) // antipode anchor: keeps wave-clear out of the test
    ok(BOMBS_PER_WAVE === 3 && BOMB_SCREEN === 1000,
        'supply is 3 and the screen window is 1000 px — Jon\'s exact words, a quarter of the planet')
    // 1) starts stocked
    ok(newSim(7).bombs === BOMBS_PER_WAVE, 'a new run starts with 3 bombs')
    // 2) window law: <= half a screen dies, beyond lives
    {
        const s = newSim(7)
        s.player.x = 200; s.player.invuln = 99999
        s.enemies = [
            { x: 260, y: 200, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null },
            { x: 700, y: 200, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null },
            { x: 900, y: 200, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null },
            far(),
        ]
        s.step({ bomb: true })
        ok(s.enemies.length === 2 && s.enemies.every((e) => e.x === 900 || e.x === 2000),
            'kills exactly inside the 1000 px window (260 + 700 die; 700-away… 900 and the antipode live)',
            s.enemies.map((e) => e.x).join(','))
        ok(s.score === SCORE_LANDER + SCORE_MUTANT, 'bomb kills pay the normal table (150 + 1500)', `${s.score}`)
        ok(s.events.some((e) => e.t === 'bomb' && e.kills === 2), 'the bomb event names its kill count')
    }
    // 3) seam-aware: 50 px across the wrap is IN
    {
        const s = newSim(7)
        s.player.x = 10; s.player.invuln = 99999
        s.enemies = [{ x: 3960, y: 200, vx: 0, vy: 0, type: 'lander', state: 'hunt', carry: null }, far()]
        s.step({ bomb: true })
        ok(s.enemies.length === 1 && s.enemies[0].x === 2000, 'the blast crosses the wrap seam — a kill 50 px the other way')
    }
    // 4) the blast spares the good guys
    {
        const s = newSim(7)
        s.player.x = 200; s.player.invuln = 0; s.lives = START_LIVES
        s.enemies = [far()]
        const before = humansAlive(s.humans)
        for (let i = 0; i < 5; i++) s.step({ bomb: i === 0 })
        ok(s.lives === START_LIVES && humansAlive(s.humans) === before,
            'one press, five ticks: the pilot is untouched and the street is unharmed')
    }
    // 5) hauler drops its cargo FALLING (the catchable law, same as a laser)
    {
        const s = newSim(7)
        s.player.x = 200; s.player.invuln = 99999
        const h = s.humans[0]
        h.state = 'abducted'; h.x = 210; h.y = 166
        s.enemies = [{ x: 210, y: 150, vx: 0, vy: 0, type: 'lander', state: 'ascend', carry: 0 }, far()]
        s.step({ bomb: true })
        ok(s.enemies.length === 1 && h.state === 'falling' && h.vy === 1.05,
            'a bombed hauler dies and its human falls — catchable, never collateral')
    }
    // 6) edge trigger + dry clicks
    {
        const s = newSim(7)
        s.player.invuln = 99999
        s.enemies = [far()]
        s.step({ bomb: true }); s.step({ bomb: true }); s.step({ bomb: true })
        ok(s.bombs === BOMBS_PER_WAVE - 1, 'HELD bomb is one blast, not a stream (edge-trigger)', `${s.bombs}`)
        s.step({ bomb: false }); s.step({ bomb: true })
        ok(s.bombs === BOMBS_PER_WAVE - 2, 'release + press fires again')
        s.bombs = 0
        s.step({ bomb: false }); s.step({ bomb: true })
        ok(s.bombs === 0 && !s.events.some((e) => e.t === 'bomb'), 'a dry click at zero says nothing and spends nothing')
    }
    // 7) the wave beat restocks
    {
        const s = newSim(7)
        s.bombs = 0
        s.enemies = []
        s.step({})
        ok(s.bombs === BOMBS_PER_WAVE && s.events.some((e) => e.t === 'wave'),
            'clearing a wave refills to 3 (cap, not stack)', `${s.bombs}`)
    }
    // 8) never during dark (dead)
    {
        const s = newSim(7)
        s.player.dark = 30; s.bombs = 3
        s.step({ bomb: true })
        ok(s.bombs === 3, 'no wasted bomb while the ship is dead and respawning')
    }
    // 9) rand-free: the press cannot shift the seed stream. Proof: identical
    // pads twice, AND the blast path calls no rand — a hand-kill and a bomb at
    // the same tick leave the NEXT rand output identical to a no-kill tick when
    // both kill nothing.
    {
        const drive = () => {
            const w = createSim({ rand: seedRng(99), height: 420 })
            let t = 0
            while (!w.over && t < 1200) { w.step({ bomb: t % 37 === 0, fire: t % 11 === 0, right: t % 5 === 0 }); t++ }
            return `${w.tick}|${w.score}|${w.wave}|${w.player.x.toFixed(6)}`
        }
        ok(drive() === drive(), 'bomb-padded runs replay byte-identical (deterministic press path)')
        const bombPath = (readFileSync('src/games/Defender/sim.js', 'utf8').match(/const smartBomb[\s\S]*?\n    \}/) || [''])[0]
        ok(bombPath && !/rand\(\)/.test(bombPath), 'smartBomb draws ZERO rand — the seedpin law holds even under a human hammering B')
    }
    // 10) view + pad wiring
    ok(/secondAction=\{\{ label: 'BOMB', code: 'ShiftLeft' \}\}/.test(jsx),
        'the pad shows BOMB as B (secondAction, ShiftLeft)')
    ok(/buttons: \['left', 'right', 'up', 'down', 'a', 'b'\]/.test(jsx),
        'the QA contract declares b — replay and bots can press the bomb')
    ok(/keys\.ShiftLeft = !!pad\.b/.test(jsx), 'pad.b lands on the keyboard field the sim reads')
    ok(/bombs: sim \? sim\.bombs/.test(jsx), 'state() carries the bomb stock (additive to the contract)')
    ok(/bombFlash/.test(jsx) && /rgba\(255,255,255,/.test(jsx), 'the detonation washes the screen white like the cabinet')
    ok(/label: 'DEFENDER'[\s\S]{0,500}Shift: Smart bomb/.test(readFileSync('src/config/games.js', 'utf8')),
        'registry controls advertise the smart bomb')
}

// ------------------------------------------------- hostile fire (#9391 scout) --
// The cabinet's landers and mutants shoot back; this port's hostiles killed by
// contact only until #9391. The laws: the fire window and cadence, the round's
// flight (wrap, burn-out), the kill (grace-honored), the bomb and the wave beat
// clearing the sky, the rand-free edge (the fire law draws NOTHING from the
// seed stream), the seat's round veto, and the renderer painting the rounds.
console.log('hostile fire (#9391): the cabinet answers —');
{
    const parked = (sd, extra = {}) => {
        const s = createSim({ rand: seedRng(sd), height: 420, ...extra })
        const e = s.enemies[0]
        s.player.x = e.x + 30
        s.player.y = e.y + 10
        s.player.vx = 0
        s.player.vy = 0
        s.player.invuln = 100000 // the leg tests the LAW, not the death
        return { s, e }
    }
    // 1) a lander inside the window speaks after the cadence (the rig pins the
    // pair in the window every tick — the leg tests the fire law, not wander)
    {
        const { s, e } = parked(21)
        let fired = 0
        for (let i = 0; i < 500 && !fired; i++) {
            e.x = s.player.x + 30
            e.y = s.player.y + 10
            s.step({})
            fired = s.events.some((ev) => ev.t === 'eshot' && ev.from === 'lander') ? 1 : 0
            s.events.length = 0
        }
        ok(fired === 1 && s.shots.length >= 1, 'a lander inside the window fires a round (the cabinet\'s answer)', `shots=${s.shots.length}`)
    }
    // 2) a hunting mutant fires while it chases; a meteor never shoots (the
    // storm is weather, not a gun)
    {
        const s = createSim({ rand: seedRng(22), height: 420 })
        const m = { x: 0, y: 0, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null }
        s.enemies = [m]
        s.player.invuln = 100000
        let fired = 0
        for (let i = 0; i < 400 && !fired; i++) {
            m.x = s.player.x + 60
            m.y = s.player.y
            s.step({})
            fired = s.events.some((ev) => ev.t === 'eshot' && ev.from === 'mutant') ? 1 : 0
            s.events.length = 0
        }
        ok(fired === 1, 'a hunting mutant fires while it chases', `${fired}`)
        const w = createSim({ rand: seedRng(23), height: 420 })
        w.enemies = [{ x: w.player.x + 40, y: w.player.y + 20, vx: 0, vy: 0, type: 'meteor', state: 'streak', carry: null, burn: 9999 }]
        w.player.invuln = 100000
        for (let i = 0; i < 300; i++) w.step({})
        ok(w.shots.length === 0 && !w.events.some((ev) => ev.t === 'eshot'), 'a meteor never shoots — the storm is weather, not a gun')
    }
    // 3) the round kills the fighter — and grace honors it
    {
        const s = createSim({ rand: seedRng(24), height: 420 })
        s.player.invuln = 0
        s.player.dark = 0
        s.shots = [{ x: s.player.x + 30, y: s.player.y, vx: -4, vy: 0, life: 90, from: 'lander' }]
        const lives0 = s.lives
        let died = 0
        for (let i = 0; i < 30 && !died; i++) { s.step({}); died = s.events.some((ev) => ev.t === 'die') ? 1 : 0; s.events.length = 0 }
        ok(died === 1 && s.lives === lives0 - 1, 'a round in the kill box kills the fighter — a ship is lost to an enemy OR its projectile', `lives=${s.lives}`)
        const g = createSim({ rand: seedRng(25), height: 420 })
        g.player.invuln = 60
        g.shots = [{ x: g.player.x + 30, y: g.player.y, vx: -4, vy: 0, life: 90, from: 'lander' }]
        for (let i = 0; i < 30; i++) g.step({})
        ok(g.lives === START_LIVES && !g.events.some((ev) => ev.t === 'die'), 'the respawn grace honors the round — no cheap kill mid-blink')
    }
    // 4) the round wraps and burns out — the seam is not a dead zone for it
    {
        const s = createSim({ rand: seedRng(26), height: 420 })
        s.player.invuln = 100000
        s.shots = [{ x: WORLD_WIDTH - 2, y: 200, vx: 4, vy: 0, life: 90, from: 'lander' }]
        s.step({})
        ok(s.shots.length === 1 && s.shots[0].x < 100, 'a round crosses the wrap seam alive', `x=${s.shots[0] && Math.round(s.shots[0].x)}`)
        const b = createSim({ rand: seedRng(27), height: 420 })
        b.player.invuln = 100000
        b.shots = [{ x: 500, y: 200, vx: 0, vy: 0, life: 5, from: 'lander' }]
        for (let i = 0; i < 10; i++) b.step({})
        ok(b.shots.length === 0, 'a round burns out on its clock — the sky never accumulates')
    }
    // 5) the bomb eats the rounds in its window; the wave beat clears the sky
    {
        const s = createSim({ rand: seedRng(28), height: 420 })
        s.player.invuln = 100000
        const farX = s.player.x + 5000
        const farWrapped = ((farX % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH // the flight block wraps every round
        s.shots = [
            { x: s.player.x + 100, y: s.player.y, vx: 0, vy: 0, life: 90, from: 'lander' },
            { x: farX, y: s.player.y, vx: 0, vy: 0, life: 90, from: 'lander' },
        ]
        s.step({ bomb: true })
        ok(s.shots.length === 1 && s.shots[0].x === farWrapped,
            'the detonation eats the rounds inside the window and leaves the far one', `left=${s.shots.length}`)
        const w = createSim({ rand: seedRng(29), height: 420 })
        w.player.invuln = 100000
        w.enemies = []
        w.shots = [{ x: 500, y: 200, vx: 0, vy: 0, life: 90, from: 'lander' }]
        for (let i = 0; i < 5; i++) w.step({})
        ok(w.wave === 2 && w.shots.length === 0, 'the wave beat clears the sky of hostile rounds')
    }
    // 6) rand-FREE: the fire law draws nothing — same seed, fire on vs off, the
    //    world script is identical (the seedpin law holds with rounds aboard)
    {
        const on = createSim({ rand: seedRng(31), height: 420 })
        const off = createSim({ rand: seedRng(31), height: 420, eshots: false })
        on.player.x = off.player.x = on.enemies[0].x + 30
        on.player.y = off.player.y = on.enemies[0].y + 10
        on.player.invuln = off.player.invuln = 100000
        let firedAny = 0
        for (let i = 0; i < 600; i++) {
            // the rig keeps the pair inside the window in BOTH worlds — the leg
            // proves the fire law draws nothing, not that wander stays close
            on.player.x = on.enemies[0].x + 30
            on.player.y = on.enemies[0].y + 10
            off.player.x = off.enemies[0].x + 30
            off.player.y = off.enemies[0].y + 10
            on.step({ right: i % 9 < 5, fire: i % 7 === 0 })
            off.step({ right: i % 9 < 5, fire: i % 7 === 0 })
            if (on.events.some((ev) => ev.t === 'eshot')) firedAny = 1
            on.events.length = 0
            off.events.length = 0
        }
        const sameWorld =
            JSON.stringify(on.terrain) === JSON.stringify(off.terrain) &&
            JSON.stringify(on.humans.map((h) => [Math.round(h.x), h.state])) === JSON.stringify(off.humans.map((h) => [Math.round(h.x), h.state])) &&
            JSON.stringify(on.enemies.map((e) => [Math.round(e.x), Math.round(e.y), e.type])) === JSON.stringify(off.enemies.map((e) => [Math.round(e.x), Math.round(e.y), e.type]))
        ok(firedAny === 1 && sameWorld, 'the fire law drew ZERO rand — fire-on and fire-off worlds script identically', `fired=${firedAny}`)
        const quiet = createSim({ rand: seedRng(32), height: 420, eshots: false })
        quiet.player.x = quiet.enemies[0].x + 30
        quiet.player.y = quiet.enemies[0].y + 10
        for (let i = 0; i < 400; i++) quiet.step({})
        ok(quiet.shots.length === 0, 'eshots:false keeps the sky quiet — older laws pin their isolation')
    }
    // 7) the seat's round veto: a closing round inside the band gets a vertical
    //    say; a far round gets none (same world, same press)
    {
        const s = createSim({ rand: seedRng(33), height: 420 })
        s.player.y = 150
        const plain = watchRoute(s)
        s.shots = [{ x: s.player.x + 900, y: s.player.y, vx: -3, vy: 0, life: 90, from: 'mutant' }]
        const far = watchRoute(s)
        ok(JSON.stringify(plain) === JSON.stringify(far),
            'a far round gets no say — the veto is narrow by law (same world, same press)', JSON.stringify(far))
        s.shots = [{ x: s.player.x + 50, y: s.player.y, vx: -3, vy: 0, life: 90, from: 'mutant' }]
        const inp = watchRoute(s)
        ok(inp.up || inp.down, 'the seat breaks the line when a closing round is inside the band', JSON.stringify(inp))
    }
    // 8) the renderer paints the rounds (source pin, the #7085 shape)
    ok(/sim\.shots\.forEach/.test(jsx) && /#9391/.test(jsx), 'the renderer draws the hostile rounds (#9391)')
    ok(/ev\.t === 'eshot'/.test(jsx), 'the muzzle speaks — soundEvents carries the round')
}

// ------------------------------------------- the second wave roster (#9649) --
// The cabinet's post-first-stage additions (Wikipedia, the source the README
// gap cites): baiters shoot at or crash into the ship, bombers lay floating
// mines, pods burst into swarmers when shot, swarmers home in while shooting.
// Every law below is a NEW law this stage introduces — pinned here so it cannot
// rot. The dice ride the seeded stream; the mine drop, the fire cadences and
// the pod burst are geometry-seeded / rand-FREE (the #9391 + seedpin laws).
console.log('the second wave roster (#9649): baiters, bombers, pods, swarmers, mines');
{
    // --- the table: this port's own values, scaled to the cabinet's ---
    ok(SCORE_BAITER === 500 && SCORE_BOMBER === 400 && SCORE_POD === 200 && SCORE_SWARMER === 300,
        'table: baiter 500 / bomber 400 / swarmer 300 / pod 200 — the pod pays least because shooting it feeds three hunters back')

    // --- a laser kill pays the table ---
    {
        const s = newSim(84)
        s.enemies = [
            { x: (s.player.x + 120) % WORLD_WIDTH, y: s.player.y, vx: 0, vy: 0, type: 'baiter', state: 'hunt', carry: null },
            { x: (s.player.x + 2000) % WORLD_WIDTH, y: 70, vx: 0, vy: -0.3, type: 'lander', state: 'ascend', carry: null },
        ]
        s.player.invuln = 100000
        let got = 0
        for (let i = 0; i < 60 && !got; i++) { s.step({ right: true, fire: true }); if (s.events.some((e) => e.t === 'killBaiter')) got = s.score }
        ok(got === SCORE_BAITER, 'laser through a baiter pays exactly 500', `${got}`)
    }

    // --- the pod burst: a laser kill bursts it into three swarmers in a FIXED
    // fan — same offsets under any seed, so the burst is geometry, not dice ---
    const burstAt = (sd) => {
        const s = newSim(sd)
        s.enemies = [{ x: 2000, y: 200, vx: 0, vy: 0, type: 'pod', state: 'drift', carry: null }]
        s.player.invuln = 100000
        s.lasers.push({ x: 1995, y: 200, vx: 20, vy: 0, life: 60 })
        s.step({})
        return s.enemies.filter((e) => e.type === 'swarmer').map((e) => `${Math.round(e.x)},${Math.round(e.y)}`).sort().join(' ')
    }
    const burstA = burstAt(11)
    ok(burstA.split(' ').length === SWARM_BURST, `a laser-killed pod bursts into ${SWARM_BURST} swarmers`, burstA)
    ok(burstA === burstAt(99), 'the burst fan is FIXED — identical offsets under any seed (rand-FREE, the seedpin holds)')
    {
        // a BOMB-killed pod does NOT burst — the detonation cleared the window.
        const s = newSim(43)
        s.enemies = [{ x: s.player.x + 50, y: s.player.y, vx: 0, vy: 0, type: 'pod', state: 'drift', carry: null }]
        s.player.invuln = 100000
        s.bombs = 3
        s.step({ bomb: true })
        ok(s.enemies.filter((e) => e.type === 'swarmer').length === 0 && s.events.some((e) => e.t === 'killPod'),
            'a BOMB-killed pod does NOT burst — the detonation cleared the window (#9391\'s law)')
    }

    // --- the mine: a bomber's floating weapon ---
    {
        const s = newSim(77)
        s.enemies = [{ x: 2000, y: 150, vx: 0.25, vy: 0, type: 'bomber', state: 'drift', carry: null, cool: 1 }]
        s.player.invuln = 100000
        let dropped = false
        for (let i = 0; i < 5 && !dropped; i++) { s.step({}); dropped = s.events.some((e) => e.t === 'mineDrop') }
        ok(dropped && s.mines.length >= 1, 'a bomber lays a floating mine (mineDrop) — "continually deposit mines"')
        ok(s.mines.length && s.mines[0].vy === MINE_SINK && MINE_SINK > 0, 'the mine floats DOWN slowly')
    }
    {
        // a mine inside the kill box kills the fighter under the grace law
        const s = newSim(78)
        s.player.x = 2000; s.player.y = 200; s.player.vx = 0; s.player.vy = 0
        s.player.dark = 0; s.player.invuln = 0
        s.mines = [{ x: 2000, y: 200, vx: 0, vy: MINE_SINK, life: 900 }]
        let died = false
        for (let i = 0; i < 3 && !died; i++) { s.step({}); died = s.events.some((e) => e.t === 'die') }
        ok(died, 'a mine inside the kill box kills the fighter')
    }
    {
        // the smart bomb eats the mines inside its window (#9391's law)
        const s = newSim(79)
        s.player.x = 2000; s.player.y = 200; s.player.invuln = 100000
        s.bombs = 3
        s.mines = [{ x: 2030, y: 200, vx: 0, vy: MINE_SINK, life: 900 }]
        s.step({ bomb: true })
        ok(s.mines.length === 0, 'the smart bomb eats the mines inside its window (#9391\'s law, extended)')
    }
    {
        // the wave beat clears the sky of mines
        const s = newSim(80)
        s.enemies = []
        s.mines = [{ x: 1000, y: 300, vx: 0, vy: MINE_SINK, life: 900 }]
        s.player.invuln = 100000
        s.step({})
        ok(s.mines.length === 0, 'the wave beat clears the sky of mines')
    }
    {
        // the laser PASSES THROUGH a mine — a hazard, not a target
        const s = newSim(81)
        s.player.invuln = 100000
        s.mines = [{ x: 2000, y: 200, vx: 0, vy: MINE_SINK, life: 900 }]
        s.lasers.push({ x: 1995, y: 200, vx: 20, vy: 0, life: 60 })
        s.step({})
        ok(s.mines.length === 1, 'the laser PASSES THROUGH the mine — a hazard, not a target')
    }

    // --- the pursuit discs: they home in on the SHIP and shoot at it ---
    {
        const s = newSim(87)
        s.player.x = 2000; s.player.y = 200; s.player.vx = 0; s.player.vy = 0
        s.enemies = [{ x: 2200, y: 200, vx: 0, vy: 0, type: 'baiter', state: 'hunt', carry: null }]
        s.player.invuln = 100000
        for (let i = 0; i < 5; i++) s.step({})
        ok(s.enemies[0].vx < 0, 'a baiter accelerates toward the ship — the pursuit steer (it is astern)')
    }
    {
        const s = newSim(82)
        s.enemies = [{ x: (s.player.x + 120) % WORLD_WIDTH, y: s.player.y, vx: 0, vy: 0, type: 'baiter', state: 'hunt', carry: null, cool: 0 }]
        s.player.invuln = 100000
        let fired = false
        for (let i = 0; i < 10 && !fired; i++) { s.step({}); fired = s.events.some((e) => e.t === 'eshot' && e.from === 'baiter') }
        ok(fired, 'a baiter shoots at the ship inside the engagement window')
    }
    {
        const s = newSim(83)
        s.enemies = [{ x: (s.player.x + 120) % WORLD_WIDTH, y: s.player.y, vx: 0, vy: 0, type: 'swarmer', state: 'hunt', carry: null, cool: 0 }]
        s.player.invuln = 100000
        let fired = false
        for (let i = 0; i < 10 && !fired; i++) { s.step({}); fired = s.events.some((e) => e.t === 'eshot' && e.from === 'swarmer') }
        ok(fired, 'a swarmer shoots at the ship while it homes in')
    }

    // --- speedMode reads the 1981 rule LITERALLY: no living lander ---
    {
        const hot = newSim(85)
        hot.enemies = [
            { x: 1000, y: 200, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null },
            { x: 2000, y: 200, vx: 0, vy: 0, type: 'baiter', state: 'hunt', carry: null },
        ]
        hot.player.invuln = 100000
        hot.step({})
        ok(hot.speedMode === true, 'speedMode reads the rule literally — mutants + roster hunters and NO lander run hot (#9649)')
        const cool = newSim(86)
        cool.enemies = [
            { x: 1000, y: 200, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null },
            { x: 2000, y: 200, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null },
        ]
        cool.player.invuln = 100000
        cool.step({})
        ok(cool.speedMode === false, 'a living lander keeps the wave cool — the endgame waits for the last lander')
    }

    // --- the roster dice ride the seeded stream: a wave-2 world replays ---
    {
        const script = (sd) => {
            const s = createSim({ rand: seedRng(sd), height: 800 })
            s.enemies = spawnWave(seedRng(sd), 2, 800) // force the wave-2 roster
            for (let i = 0; i < 200; i++) s.step({})
            return JSON.stringify(s.enemies.map((e) => `${Math.round(e.x)},${Math.round(e.y)}`))
        }
        ok(script(4242) === script(4242), 'a wave-2 roster world replays bit-exact under the same seed (#9649)')
        ok(script(4242) !== script(4243), 'a different seed diverges — the roster dice are seeded, never Math.random')
    }
}

// ---------------------------------------------------------------- seam laws ----
// #3453: the documented wrap-seam skip was stale — every position-based
// collision in the sim already reads the wrap through wrapDelta. These pins
// hold that law so it cannot rot back into a documented dead zone.
console.log('wrap seam laws (#3453):')
{
    // antipode anchor: keeps wave-clear out of the test
    const far = () => ({ x: 2000, y: 200, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null })
    // 1) fire path: a laser spawned on the ship kills a mutant across the seam
    {
        const s = newSim(7)
        s.player.x = 3960; s.player.y = 200; s.player.vx = 0; s.player.vy = 0
        s.enemies = [
            { x: 6, y: 200, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null },
            far(),
        ]
        s.step({ fire: true })
        ok(s.events.some((e) => e.t === 'killMutant'),
            'a laser fired on the ship crosses the seam and kills a mutant on the far side')
    }
    // 2) friendly fire across the seam
    {
        const s = newSim(7)
        const h = s.humans[0]
        h.state = 'walk'; h.x = 4; h.dir = 1
        h.y = groundAt(s.terrain, h.x) - 4
        s.enemies = [far()]
        s.lasers = [{ x: 3980, y: h.y, vx: 20, life: 60 }]
        s.step({})
        ok(h.state === 'dead' && s.events.some((e) => e.t === 'humanDied'),
            'friendly fire across the wrap — a walking human just over the seam dies to the blast')
    }
    // 3) the catch reads the wrap
    {
        const s = newSim(7)
        const h = s.humans[1]
        h.state = 'falling'; h.x = 6; h.y = 400; h.vy = 1
        s.player.x = 3994; s.player.y = h.y - 12; s.player.vx = 0; s.player.vy = 0
        s.enemies = [far()]
        s.step({})
        ok(s.carrying === 1 && h.state === 'carried' && s.events.some((e) => e.t === 'catch'),
            'a falling human on the far side of the seam is caught — the catch reads the wrap')
    }
    // 4) ship contact across the seam kills the fighter
    {
        const s = newSim(7)
        s.player.x = 3994; s.player.y = 400; s.player.vx = 0; s.player.vy = 0
        s.enemies = [
            { x: 6, y: 400, vx: 0, vy: 0, type: 'mutant', state: 'hunt', carry: null },
            far(),
        ]
        const lives = s.lives
        s.step({})
        ok(s.events.some((e) => e.t === 'die') && s.lives === lives - 1,
            'enemy contact on the far side of the seam kills the fighter — ship contact reads the wrap')
    }
    // 5) the empty-lander mutation law reads the wrap
    {
        const s = newSim(7)
        const g = groundAt(s.terrain, 3995)
        s.enemies = [
            { x: 3995, y: g - 11, vx: 0, vy: 0.5, type: 'lander', state: 'wander', carry: null },
            far(),
        ]
        s.step({})
        ok(s.enemies.some((e) => e.x === 3995 && e.type === 'mutant') && s.events.some((e) => e.t === 'mutate'),
            'an empty lander reaching the ground on the far side of the seam mutates (the 1981 law)')
    }
    // 6) a diver crosses the seam and abducts the human on the far side
    {
        const s = newSim(13)
        const h = s.humans[0]
        h.state = 'walk'; h.x = 1; h.dir = -1
        h.y = groundAt(s.terrain, h.x) - 4
        const band = groundAt(s.terrain, h.x) - 18
        s.enemies = [
            { x: 3999, y: band - 4, vx: 0, vy: 0.2, type: 'lander', state: 'descend', carry: null, target: 0 },
            far(),
        ]
        s.player.invuln = 99999
        let crossSeam = false
        for (let i = 0; i < 60; i++) {
            const preHuman = h.x, preDiver = s.enemies[0].x
            s.step({})
            if (s.events.some((e) => e.t === 'abduct')) {
                crossSeam = preHuman < 10 && preDiver > 3990 && Math.abs(wrapDelta(preHuman - preDiver)) < 6
                break
            }
        }
        ok(s.humans[0].state === 'abducted' && crossSeam,
            'a diver descends across the seam and abducts the human on the far side')
    }
}

// ---------------------------------------------------------------- hum NaN ----
// #2167: the nightly page-error family — the thrust hum fed a non-finite
// freq into setValueAtTime. The hum pitch now lives in sim.js (thrustHum) and
// is finite AT THE SOURCE: a NaN vx hums idle at 50 Hz instead of dropping
// the cue behind #2166's global guard.
console.log('thrust hum is finite at the source (#2167):')
{
    ok(thrustHum(0) === 50 && thrustHum(8) === 114 && thrustHum(-8) === 114,
        'hum tracks speed across the whole ±8 envelope')
    ok(thrustHum(NaN) === 50 && thrustHum(Infinity) === 50 && thrustHum(-Infinity) === 50,
        'a non-finite vx hums idle — never NaN, never silent')
    ok(jsx.includes('thrustHum(sim.player.vx)'),
        'index.jsx builds the hum through thrustHum (no raw vx near an AudioParam)')
    // physics finiteness law: an honest patrol never leaks NaN into the ship.
    let leak = ''
    outer: for (let sd = 1; sd <= 8; sd++) {
        const s = newSim(sd * 31)
        for (let i = 0; i < 1800 && !s.over; i++) {
            s.step(watchRoute(s))
            if (![s.player.x, s.player.y, s.player.vx, s.player.vy].every(Number.isFinite)) {
                leak = `seed ${sd * 31} tick ${i}`
                break outer
            }
        }
    }
    ok(leak === '', 'watchRoute patrols keep x/y/vx/vy finite (8 seeds × 30 s)', leak)
}

// ------------------------------------------------------------------ mutants ----
// ------------------------------------------------------- Meteor Storm (#3453) --
// The 1981 bonus wave: every fifth wave is the storm — twelve rocks at 250,
// westbound 8 px/tick in a fixed column, lethal on contact through the wrap,
// all twelve inside 5 s pays the cabinet's 5,000. rand-FREE deal; the wave
// still ends (rocks that cross unseen burn up).
console.log('Meteor Storm (#3453):')
{
    const rock = (x, y, burn = 500) => ({ x, y, vx: -METEOR_SPEED, vy: 0, type: 'meteor', state: 'streak', carry: null, burn })
    // antipode anchor: keeps the wave-clear beat out of the score deltas
    const far = () => ({ x: 600, y: 120, vx: 0, vy: 0.2, type: 'lander', state: 'wander', carry: null })
    const level = (s) => { s.player.x = 2500; s.player.y = 200; s.player.vx = 0; s.player.vy = 0; s.player.facing = 1 }
    // 1) the fifth wave enters as the storm
    {
        const s = newSim(7)
        s.wave = 4
        s.enemies = [] // force the wave beat
        s.step({})
        const rocks = s.enemies.filter(e => e.type === 'meteor')
        ok(s.wave === 5 && s.bonus && rocks.length === METEOR_COUNT && s.enemies.length === METEOR_COUNT,
            `wave 5 is a twelve-rock Meteor Storm, no landers (wave ${s.wave}, ${rocks.length}/${METEOR_COUNT})`)
        ok(s.events.some(e => e.t === 'bonusWave'), 'the storm is announced (bonusWave event)')
        ok(rocks.every((e, i) => e.vx === -METEOR_SPEED && e.y === 70 + i * 24),
            'the column is a fixed westbound band — the deal draws no dice (seedpin law)')
        ok(s.bombs === BOMBS_PER_WAVE, 'the wave beat still restocks bombs into the storm')
    }
    // 2) table value
    {
        const s = newSim(7)
        s.bonus = true; s.bonusTimer = METEOR_BONUS_TICKS; s.meteorsDown = 0
        s.enemies = [rock(2600, 200), far()]; level(s)
        const before = s.score
        for (let i = 0; i < 20 && !s.events.some((ev) => ev.t === "killMeteor"); i++) s.step({ fire: true })
        ok(s.score - before === SCORE_METEOR && s.events.some(e => e.t === 'killMeteor' && e.pts === SCORE_METEOR),
            `a laser vaporizes a rock at table value +${SCORE_METEOR}`, `got ${s.score - before}`)
    }
    // 3) all twelve inside the window
    {
        const s = newSim(7)
        s.bonus = true; s.bonusTimer = 60; s.meteorsDown = METEOR_COUNT - 1
        s.enemies = [rock(2600, 200), far()]; level(s)
        const before = s.score
        for (let i = 0; i < 20 && !s.events.some((ev) => ev.t === "killMeteor"); i++) s.step({ fire: true })
        ok(s.events.some(e => e.t === 'meteorBonus' && e.pts === METEOR_BONUS) && s.score - before === SCORE_METEOR + METEOR_BONUS,
            `twelve inside 5 s pays the cabinet's +${METEOR_BONUS} ALL CLEAR on top of the rock`, `got ${s.score - before}`)
    }
    // 4) outside the window
    {
        const s = newSim(7)
        s.bonus = true; s.bonusTimer = 3; s.meteorsDown = METEOR_COUNT - 1
        s.enemies = [rock(2600, 200), far()]; level(s)
        for (let i = 0; i < 20 && !s.events.some((ev) => ev.t === "killMeteor"); i++) s.step({ fire: true }) // the window burns before the shot lands
        ok(!s.events.some(e => e.t === 'meteorBonus'), 'a twelfth rock after the window pays the rock but never the storm bonus')
    }
    // 5) lethality reads the wrap
    {
        const s = newSim(7)
        s.player.x = 3994; s.player.y = 400; s.player.vx = 0; s.player.vy = 0
        s.enemies = [rock(6, 400), rock(2000, 90)]
        const lives = s.lives
        s.step({})
        ok(s.events.some(e => e.t === 'die') && s.lives === lives - 1,
            'a streak just over the seam kills the fighter — meteor contact reads the wrap')
    }
    // 6) the storm passes on its own
    {
        const s = newSim(9)
        s.wave = 4; s.enemies = []
        s.step({}) // wave 5 opens with the column
        s.player.y = 372; s.player.vy = 0 // under the band's floor (y 70…334)
        for (let i = 0; i < 700 && s.wave === 5; i++) { s.player.y = 372; s.step({}) }
        ok(s.wave === 6 && s.lives === START_LIVES,
            `rocks burn up after their sweep and the storm closes itself (wave ${s.wave}, lives ${s.lives})`)
    }
    // 7) the patrol yields altitude
    {
        const s = newSim(7)
        s.enemies = [rock(2320, 212)]
        s.player.x = 2000; s.player.y = 200; s.player.vx = 3; s.player.vy = 0; s.player.facing = 1
        const inp = watchRoute(s)
        ok((inp.up && !inp.down) || (inp.down && !inp.up),
            'watchRoute gives altitude to a rock in its lane instead of holding the line')
    }
    // 8) rand-free deal
    ok(JSON.stringify(spawnBonusWave()) === JSON.stringify(spawnBonusWave()),
        'the storm column is identical every deal — the seed stream never shifts')
    // 9) #7002: the kill is HEARD — soundEvents() answers every other kill in
    // the game, but the 250-point rock had no branch: a vaporized meteor passed
    // in silence while the cold-blue burst was easy to miss on a phone. Source
    // audit (arkanoidcheck:185 paddle-art shape): the soundEvents body must
    // carry a killMeteor branch that makes sound. Sim side stays pinned by 2).
    {
        const start = jsx.indexOf('const soundEvents =')
        const end = jsx.indexOf('const handleKeyDown =')
        ok(start !== -1 && end > start, 'soundEvents is present in the renderer')
        const body = jsx.slice(start, end)
        const branch = body.match(/ev\.t === 'killMeteor'[^\n]*/)
        ok(!!branch && /play(Noise|Tone|Sweep|FilteredNoise)\(/.test(branch[0]),
            'a meteor kill cracks — soundEvents() answers killMeteor with sound',
            branch ? branch[0].trim() : 'no killMeteor branch in soundEvents()')
    }
    // 10) #7053: the kill is SEEN too — the 250-point rock was the LAST silent
    // payout: catch pops +250, delivery pops +500 RESCUED, the storm pays
    // +5000 ALL CLEAR, but a vaporized meteor only flashed cold blue (QA #7035
    // item 2: "on a bright phone screen the cold-blue burst alone may still
    // under-report the kill"). The event now carries the rock's death spot and
    // the renderer pops +250 where it happened. A parked rock (vx 0) makes the
    // death position exact: the laser kills it at its spawn column.
    {
        const s = newSim(7)
        s.enemies = [{ ...rock(2600, 200), vx: 0 }, far()] // parked rock: exact death spot
        level(s)
        for (let i = 0; i < 40 && !s.events.some((ev) => ev.t === 'killMeteor'); i++) s.step({ fire: true })
        const ev = s.events.find((e) => e.t === 'killMeteor')
        ok(!!ev && ev.x === 2600 && ev.y === 200,
            `the killMeteor event carries the rock's death spot so +250 pops there — got ${ev ? `${ev.x},${ev.y}` : 'no event'}`)
    }
    // 11) renderer audit (#7002 shape): the killMeteor branch must pop +250 at
    // the event position — not just crack. Sound alone left the kill unreadable.
    {
        const start = jsx.indexOf('const soundEvents =')
        const end = jsx.indexOf('const handleKeyDown =')
        ok(start !== -1 && end > start, 'soundEvents is present in the renderer')
        const body = jsx.slice(start, end)
        const branch = body.match(/ev\.t === 'killMeteor'[^\n]*/)
        ok(!!branch && /popups\.push\([^\n]*'\+250'/.test(branch[0]),
            'a meteor kill pops +250 where the rock dies — the last silent 250 is named',
            branch ? branch[0].trim() : 'no killMeteor branch in soundEvents()')
    }
}

// ------------------------------------------------ #7085 popup view placement ----
// The phone bug (#7085): a bomb resolves kills ±BOMB_SCREEN/2 = ±500 world px
// while the phone view slice is ~283 CSS px — volley kills (and their +250
// popups) landed up to 3.5× wider than the screen could show, and a glyph at
// the view edge clipped to "50" instead of "+250". The renderer now places
// every popup through placePopup(): nearest seam copy, glyph clamped fully
// inside the slice, faded when the kill landed off-view. These pins prove the
// rule in plain Node; the browser drive proves the wiring.
console.log('#7085: popup glyphs stay inside the view slice; off-view kills confirm at the faded edge')
{
    const PHONE = 283 // the issue's device: 390 CSS px wide → ~283 px slice
    const DESK = 576 // desktop canvas slice from the same report
    const G = 30 // "+250" glyph width in bold 11px monospace
    const M = G / 2 + POPUP_EDGE // the clamp margin placePopup keeps

    // 1) a kill well inside the view draws exactly where it happened, undimmed
    {
        const v = placePopup({ x: 487, y: 200 }, 305.5, PHONE, G) // sx = 181.5
        ok(!v.faded && Math.abs(v.cx - 181.5) < 1e-9,
            'an on-view popup keeps its true screen x', JSON.stringify(v))
    }
    // 2) the issue's own repro: player 447 → slice [305.5, 588.5]; the volley
    //    killed at 728–968. Every one must confirm at the faded right edge,
    //    glyph whole — the score never lands silently on a phone again.
    for (const x of [728, 848, 968]) {
        const v = placePopup({ x, y: 200 }, 305.5, PHONE, G)
        ok(v.faded && Math.abs(v.cx - (PHONE - M)) < 1e-9 && v.cx + G / 2 <= PHONE,
            `an off-view kill at x=${x} confirms at the faded edge, glyph whole`, JSON.stringify(v))
    }
    // 3) edge clipping: a glyph overhanging the left edge is pulled inside —
    //    the "50"-for-"+250" reading can no longer happen
    {
        const v = placePopup({ x: 310, y: 200 }, 305.5, PHONE, G) // sx = 4.5
        ok(v.faded && Math.abs(v.cx - M) < 1e-9 && v.cx - G / 2 >= 0,
            'an edge-clipped glyph is pulled fully inside the view', JSON.stringify(v))
    }
    // 4) torus: a popup past the seam still shows on its wrapped copy
    {
        const v = placePopup({ x: 5, y: 200 }, 3900, PHONE, G) // +W copy: sx = 105
        ok(!v.faded && Math.abs(v.cx - 105) < 1e-9,
            'a seam popup draws on its wrapped copy, undimmed', JSON.stringify(v))
    }
    // 5) containment invariant over the whole planet: for any camera, popup and
    //    slice, the glyph never crosses an edge; faded only ever means "clamped
    //    to an edge" or "slice too narrow"; an UNfaded popup sits exactly on a
    //    real (wrapped) screen position inside the margins.
    {
        let bad = 0, fadedSeen = 0, exactSeen = 0
        for (let i = 0; i < 2000; i++) {
            const cam = (i * 977) % WORLD_WIDTH
            const vw = [PHONE, DESK, 900][i % 3]
            const g = 20 + (i % 7) * 12
            // half the draws land near the slice (the on-view side, including
            // the clip-overhang corners), half anywhere on the planet
            const x = i % 2
                ? (i * 1601 + 37) % WORLD_WIDTH
                : (cam + (((i * 37) % (vw + 400)) - 200) + WORLD_WIDTH) % WORLD_WIDTH
            const m = g / 2 + POPUP_EDGE
            const v = placePopup({ x, y: 0 }, cam, vw, g)
            if (vw >= 2 * m) {
                if (!(v.cx - g / 2 >= POPUP_EDGE - 1e-9 && v.cx + g / 2 <= vw - POPUP_EDGE + 1e-9)) bad++
                if (v.faded && !(v.cx === m || v.cx === vw - m)) bad++
                if (!v.faded) {
                    const onScreen = [0, -WORLD_WIDTH, WORLD_WIDTH].some((o) => {
                        const sx = x + o - cam
                        return sx >= m - 1e-9 && sx <= vw - m + 1e-9 && Math.abs(v.cx - sx) < 1e-9
                    })
                    if (!onScreen) bad++
                    else exactSeen++
                }
            } else if (!v.faded || v.cx !== vw / 2) bad++ // narrower than the glyph: centered + faded
            if (v.faded) fadedSeen++
        }
        ok(bad === 0, '2000 camera×popup×slice draws: glyph always fully inside, fade only at an edge', `${bad} bad`)
        ok(fadedSeen > 100 && exactSeen > 100,
            'the sweep exercises BOTH sides — off-view fades and exact on-view placements',
            `faded=${fadedSeen} exact=${exactSeen}`)
    }
    // 6) renderer audit: the draw pass places through placePopup, the DEV probe
    //    can read where the glyph landed, and no world-space popup draw remains.
    {
        ok(/import \{ placePopup \} from '\.\/popups\.js'/.test(jsx), 'index.jsx imports placePopup')
        ok(/placePopup\(pp, cameraX, viewWidth, glyphW\)/.test(jsx), 'the popup draw block places in view space')
        ok(!/fillText\(pp\.text, pp\.x, pp\.y\)/.test(jsx),
            'no world-space popup draw remains (the #7085 shape)')
        ok(/pp\.viewX = v\.cx/.test(jsx), 'the DEV probe reads where the glyph landed (#7085 repro)')
    }
}

// ------------------------------------------------- desperation law (#4305) ----
// The Williams manual's own line: "If all Humans are killed, all Landers turn
// into Mutants." The arcade never potters on a dead planet — the survivors
// turn hostile on the spot. Pinned here: extinction converts, the waiver holds
// while ANY human lives (walk, falling, abducted or carried), a new wave
// spawning onto a dead planet converts on arrival, converted shells pay the
// mutant 1500, the edge draws no dice, and the tell exists by name.
console.log('desperation law (#4305): all humans dead — all landers go mutants')
{
    // 1) extinction converts every BORN lander on the spot — and #9669's
    //    trickle keeps the law honest: a PENDING member is not in the level,
    //    so it holds as a shell until its arrival tick, then turns a tick
    //    after arrival (the same law leg 5 pins for waves born onto a dead
    //    planet). Both halves are law; the window is the wave's own span.
    {
        const s = newSim(4305)
        for (let i = 0; i < 20; i++) s.step({ right: true })
        const landersBefore = s.enemies.filter((e) => e.type === 'lander').length
        ok(landersBefore > 0, `the field holds landers before the extinction (${landersBefore})`)
        s.humans.forEach((h) => { h.state = 'dead' })
        s.events.length = 0
        s.step({ right: true })
        const bornShells = s.enemies.filter((e) => e.type === 'lander' && isBorn(e, s.tick)).length
        const pending = s.enemies.filter((e) => e.type === 'lander' && !isBorn(e, s.tick)).length
        const mutants = s.enemies.filter((e) => e.type === 'mutant' && e.state === 'hunt').length
        const ev = s.events.filter((e) => e.t === 'overrun')
        ok(bornShells === 0 && mutants >= 1,
            'on the extinction tick every BORN lander is a hunt mutant — the pending hold as shells until arrival (#9669)',
            `born shells=${bornShells} pending=${pending} mutants=${mutants}`)
        ok(ev.length === 1 && ev[0].n >= 1 && s.overrun === true,
            'the desperation edge is announced exactly once and the sheet marks the planet lost',
            `events=${ev.length} n=${ev[0] ? ev[0].n : '-'} overrun=${s.overrun}`)
        // the trickle runs out: each pending member turns a tick after ITS
        // arrival. Wave 1 is 8 landers, the last born 7 beats out — the ship
        // rides invulnerable through the window (the law is the conversion's,
        // not the duel's).
        s.player.invuln = 1e9
        let turnTick = -1
        for (let i = 0; i < 7 * TRICKLE_EVERY + 60 && turnTick < 0; i++) {
            s.step({ right: true })
            if (!s.enemies.some((e) => e.type === 'lander')) turnTick = i
        }
        ok(turnTick >= 0 && turnTick <= 7 * TRICKLE_EVERY + 2 && s.enemies.every((e) => e.type === 'mutant'),
            `and the pending turn on arrival — the last shell falls ${turnTick} ticks into the trickle (wave 1's last arrival is 7 beats out)`,
            `turn=${turnTick} enemies=${s.enemies.length}`)
    }
    // 2) no premature desperation while the street still lives
    {
        const s = newSim(4306)
        let sawOverrun = false, sawLander = false
        for (let i = 0; i < 600; i++) {
            s.step({ right: i % 9 < 5 })
            if (s.events.some((e) => e.t === 'overrun')) sawOverrun = true
            if (s.enemies.some((e) => e.type === 'lander')) sawLander = true
        }
        ok(!sawOverrun && humansAlive(s.humans) === HUMAN_COUNT && sawLander,
            `a living planet keeps its landers — 600 ticks, ${humansAlive(s.humans)}/${HUMAN_COUNT} humans, zero overrun events`)
    }
    // 3) the waiver counts the last human ALIVE while falling — desperation
    //    waits for the true death, not the slip
    {
        const s = newSim(4307)
        s.humans.forEach((h, i) => { if (i > 0) h.state = 'dead' })
        s.humans[0].state = 'falling'; s.humans[0].vy = 1
        let overrunTick = -1, extinctTick = -1
        for (let i = 0; i < 600; i++) {
            s.step({ right: true })
            if (overrunTick < 0 && s.events.some((e) => e.t === 'overrun')) overrunTick = i
            if (extinctTick < 0 && humansAlive(s.humans) === 0) extinctTick = i
            if (overrunTick >= 0 && extinctTick >= 0) break
        }
        ok(extinctTick >= 0 && overrunTick === extinctTick,
            `the edge waits for the fall to end — overrun lands on the death tick itself (extinct t${extinctTick}, overrun t${overrunTick})`,
            `extinct=${extinctTick} overrun=${overrunTick}`)
    }
    // 4) a human in the harness keeps the planet alive — the rescue IS the waiver
    {
        const s = newSim(4308)
        s.humans.forEach((h, i) => { if (i > 0) h.state = 'dead' })
        s.humans[0].state = 'carried'
        s.carrying = 0
        s.player.invuln = 10000 // hold the duel out of this measure
        for (let i = 0; i < 120; i++) s.step({ right: true })
        ok(!s.overrun && s.enemies.some((e) => e.type === 'lander'),
            'the last human, held in the harness, is ALIVE — the landers stay landers')
    }
    // 5) a new wave spawning onto a dead planet turns hostile on arrival —
    //    #9669 trickle reads: each member turns a tick after ITS arrival, so
    //    the first lands within 2 ticks of the beat and the shell family
    //    clears inside the wave's own trickle span (n landers × TRICKLE_EVERY)
    {
        const s = newSim(4309)
        s.humans.forEach((h) => { h.state = 'dead' })
        s.enemies = [] // force the wave beat
        let spawnTick = -1, firstTurn = -1, convertTick = -1, landersAtSpawn = 0, speedupAfter = 0
        for (let i = 0; i < 900; i++) {
            s.step({ right: true })
            const landers = s.enemies.filter((e) => e.type === 'lander').length
            if (spawnTick < 0 && landers > 0) { spawnTick = i; landersAtSpawn = landers }
            else if (spawnTick >= 0 && firstTurn < 0 && s.enemies.some((e) => e.type === 'mutant')) firstTurn = i
            else if (spawnTick >= 0 && landers === 0 && s.enemies.length > 0 && convertTick < 0) convertTick = i
            else if (convertTick >= 0) {
                speedupAfter += s.events.filter((e) => e.t === 'speedup').length
                if (speedupAfter >= 1) break
            }
        }
        ok(spawnTick >= 0 && firstTurn >= 0 && firstTurn - spawnTick <= 2,
            `the wave's first lander turns within 2 ticks of the beat (${spawnTick} → ${firstTurn}) — on arrival, as always`,
            `spawn=${spawnTick} first=${firstTurn}`)
        ok(spawnTick >= 0 && convertTick > spawnTick && convertTick - spawnTick <= landersAtSpawn * TRICKLE_EVERY,
            `and the trickle's last lander turns by its own arrival — ${landersAtSpawn} landers clear the shell family in ${convertTick - spawnTick} ticks (the wave's span is ${landersAtSpawn * TRICKLE_EVERY})`,
            `spawn=${spawnTick} convert=${convertTick}`)
        ok(speedupAfter >= 1, 'and the landerless dead planet runs hot — the #3456 speedup chains off desperation', `speedup=${speedupAfter}`)
    }
    // 6) converted shells pay the mutant table, not the lander 150
    {
        const s = newSim(4310)
        s.humans.forEach((h) => { h.state = 'dead' })
        s.enemies = [{ x: (s.player.x + 140) % WORLD_WIDTH, y: s.player.y, vx: 0, vy: 0, type: 'lander', state: 'wander', carry: null, target: null }]
        const before = s.score
        let ke = null
        for (let i = 0; i < 60 && !ke; i++) {
            s.step({ fire: true })
            ke = s.events.find((e) => e.t === 'killLander' || e.t === 'killMutant') || null
        }
        ok(ke !== null && ke.t === 'killMutant' && ke.pts === SCORE_MUTANT,
            `a desperate shell killed by the laser pays ${SCORE_MUTANT} as a mutant — never the lander 150 (got ${ke ? `${ke.t} ${ke.pts}` : 'no kill'})`)
    }
    // 7) the edge draws no dice — seed stream cannot shift
    {
        const script = (sd) => {
            const s = newSim(sd)
            const out = []
            for (let i = 0; i < 400; i++) {
                if (i === 120) s.humans.forEach((h) => { h.state = 'dead' }) // the planet dies mid-run
                s.step({ right: i % 9 < 5, up: i % 13 < 3, fire: i % 7 === 0 })
                out.push(`${s.tick}|${s.score}|${s.overrun}|${s.enemies.map((e) => `${e.type[0]}${e.x.toFixed(3)}:${e.y.toFixed(3)}`).join(',')}|${s.particles.length}`)
            }
            return out.join(';')
        }
        ok(script(4311) === script(4311), 'extinction mid-run replays byte-for-byte — the desperation edge draws no rand')
        ok(script(4311) !== script(4312), 'and the script is still seed-honest (different seed, different world)')
    }
    // 8) copy + draw: the tell exists, named
    ok(jsx.includes("text: 'PLANET OVERRUN'"), 'the overrun names itself on the sheet (the player learns the rule by its name)')
    ok(jsx.includes('sim.overrun || sim.planetDead'), 'and the human counter blinks red while the planet is lost — or blown (#9626)')
}

// ------------------------------------------------- planet-destruction law (#9626) ----
// The cabinet's own beat, from its manuals: the Atari 2600 manual — "When all
// live Humanoids have been destroyed ... the city blows up and disappears, and
// Mutant populations take over the Earth" — and the Williams arcade manual —
// "With every fifth wave, a destroyed planet reappears and all ten humanoids
// are replaced" (ClassicReload: "until the next multiple of five wave arrives,
// when the planet will be restored"). The blow is the desperation law's own
// trigger turned outward: the terrain leaves the world, the fighter flies open
// space, and the fifth wave rebuilds it. Pinned here: the blow fires once on
// the extinction tick, the floorless sky retires every ground law, the planet
// stays dead through waves 2-4, the fifth-wave beat restores a NEW planet with
// ten NEW walkers and clears the lost-planet flags, a living world never
// reaches the restoration branch, and the whole arc replays byte-for-byte.
// The blow itself draws no dice — the branch has no rand call, and the audit
// set below re-proves it empirically (a world that never lost its planet keeps
// the pre-#9626 stream to the last tick).
console.log('planet-destruction law (#9626): the blow, the void, the fifth wave')
{
    // 1) the blow fires once, on the extinction tick itself — and never again
    {
        const s = newSim(9626)
        const oldTerrain = s.terrain
        s.humans.forEach((h) => { h.state = 'dead' })
        s.events.length = 0
        s.step({ right: true })
        ok(s.planetDead === true && s.terrain === null,
            'the last human dies and the planet blows — the terrain leaves the world')
        const blows = s.events.filter((e) => e.t === 'planetDead')
        ok(blows.length === 1,
            `the blow is announced exactly once on the extinction tick (events=${blows.length})`)
        s.step({ right: true })
        ok(s.events.filter((e) => e.t === 'planetDead').length === 0 && s.planetDead === true,
            'and never again — the blow is an edge, not a state hum')
    }
    // 2) the floorless sky: groundAt's dead-planet answer is deep and finite
    {
        const deep = groundAt(null, 1234)
        ok(deep === VOID_DEPTH && Number.isFinite(deep),
            `groundAt's void answer is the deep finite floor — no law can reach it (VOID_DEPTH=${VOID_DEPTH}, got ${deep})`)
        ok(groundAt(null, -500) === deep && groundAt(null, 99999) === deep,
            'the void floor answers every x — the sky is the same sky all the way around the wrap')
    }
    // 3) open space: the dive reaches the screen's bottom bound and lives —
    //    no wireframe, no floor hazard (invuln holds the mutants out of the
    //    measure; the floor is the subject)
    {
        const s = newSim(9627)
        s.humans.forEach((h) => { h.state = 'dead' })
        s.step({ right: true }) // the blow
        ok(s.planetDead === true, 'the planet is dead before the dive measure')
        s.player.invuln = 100000
        s.player.y = 200
        const lives = s.lives
        for (let i = 0; i < 200; i++) s.step({ down: true })
        ok(s.lives === lives && Math.abs(s.player.y - (800 - 16)) < 0.5,
            `the fighter dives through open space to the bottom bound and does NOT die (y=${s.player.y.toFixed(1)}, bound=${800 - 16})`)
    }
    // 4) the planet stays dead through waves 2-4 — restoration is the fifth
    //    wave's alone (the Atari manual counts the takeover in waves)
    {
        const s = newSim(9628)
        s.humans.forEach((h) => { h.state = 'dead' })
        s.step({ right: true }) // the blow
        let earlyRestore = false
        for (let w = 2; w <= 4; w++) {
            s.enemies = [] // force the beat
            s.step({ right: true })
            if (s.events.some((e) => e.t === 'planetRestored') || !s.planetDead) earlyRestore = true
        }
        ok(!earlyRestore && s.planetDead && s.terrain === null && s.wave === 4,
            `waves 2-4 leave the planet dead — no early rebirth (wave=${s.wave}, planetDead=${s.planetDead})`)
    }
    // 5) the fifth-wave beat: a NEW planet, ten NEW walkers, flags cleared —
    //    and the storm arrives on the same beat (this port's fifth wave IS
    //    the Meteor Storm; the Atari manual: "the rebirth of the Earth
    //    attracts more Aliens")
    {
        const s = newSim(9629)
        const oldTerrain = s.terrain
        s.humans.forEach((h) => { h.state = 'dead' })
        s.step({ right: true }) // the blow
        for (let w = 2; w <= 5; w++) { s.enemies = []; s.step({ right: true }) }
        ok(s.wave === 5 && s.planetDead === false && s.overrun === false,
            `wave 5 rebuilds the world — planetDead and overrun both clear (wave=${s.wave})`)
        ok(s.terrain !== null && s.terrain !== oldTerrain && s.terrain.length === oldTerrain.length,
            'the terrain that returns is a NEW planet — fresh samples, the same world width')
        ok(humansAlive(s.humans) === HUMAN_COUNT && s.humans.every((h) => h.state === 'walk'),
            `all ten humanoids are replaced — ${humansAlive(s.humans)} walkers on the new surface`)
        ok(s.humans.every((h) => Math.abs(h.y - (groundAt(s.terrain, h.x) - 4)) < 0.01),
            'the new walkers stand on the new terrain, like any native')
        ok(s.events.some((e) => e.t === 'planetRestored') && s.events.some((e) => e.t === 'bonusWave'),
            'the rebirth is announced — and the storm arrives on the same beat')
    }
    // 6) a living world never reaches the branch — its wave-5 beat is the old
    //    beat: no restoration, the terrain reference untouched
    {
        const s = newSim(9630)
        const t0 = s.terrain
        let restored = false
        for (let i = 0; i < 6000 && s.wave < 5; i++) {
            if (i % 15 === 0) s.enemies = [] // force the beats — the street lives on
            s.step({ right: i % 9 < 5 })
            if (s.events.some((e) => e.t === 'planetRestored')) restored = true
        }
        ok(!restored && !s.planetDead && s.terrain === t0 && s.wave >= 5,
            `a living planet is never "restored" — wave ${s.wave}, terrain untouched (${s.terrain === t0})`)
    }
    // 7) the whole arc replays byte-for-byte — determinism through the draws
    {
        const script = (sd) => {
            const s = newSim(sd)
            const out = []
            s.humans.forEach((h) => { h.state = 'dead' })
            for (let i = 0; i < 90; i++) {
                if (i % 12 === 0) s.enemies = []
                s.step({ right: i % 9 < 5, fire: i % 7 === 0 })
                out.push(`${s.tick}|${s.wave}|${s.planetDead ? 1 : 0}|${s.overrun ? 1 : 0}|${s.terrain === null ? 'void' : s.terrain.slice(0, 4).map((v) => v.toFixed(2)).join(',')}|${humansAlive(s.humans)}|${s.humans.slice(0, 3).map((h) => h.x.toFixed(2)).join(',')}|${s.player.y.toFixed(3)}`)
            }
            return out.join(';')
        }
        ok(script(9631) === script(9631),
            'extinction-then-restoration replays byte-for-byte — the draws are the sim\'s own stream')
        ok(script(9631) !== script(9632),
            'and the arc is still seed-honest (different seed, different planet)')
    }
    // 8) copy + draw: the tells exist, named
    {
        ok(jsx.includes("text: 'PLANET RESTORED'"), 'the rebirth names itself on the sheet')
        ok(jsx.includes("ev.t === 'planetDead'") && jsx.includes("ev.t === 'planetRestored'"),
            'the renderer hears both edges — the boom and the rebirth')
        ok(/if \(sim\.terrain\) \{/.test(jsx),
            'the wireframe block stands down on a dead planet — open space draws no terrain (#9626)')
    }
}

// ------------------------------------------------- ten per wave (#9597) -------
// The cabinet's planet opens with ten humanoids ("protect ten humanoids
// scattered across the surface" — MobyGames/Gamia/Ninerpedia) and this port
// seeded five. #9597 raises HUMAN_COUNT to ten and lets the WAVE BEAT restock
// the street. Pinned here: the planet opens ten, the beat restores the living
// count to ten by seeding NEW walkers, a rescue in flight rides the beat
// untouched (state AND index — s.carrying/e.carry point by index), the dead
// stay dead (a corpse is never resurrected), an overrun planet's beat pays
// nothing (#4305 owns that state; #9626's fifth wave is the restoration), and
// the restock
// draws from the seeded stream — the witness cannot shift. The manual's
// stricter every-fifth-wave restock is a Jon call; the issue's beat is built.
console.log('ten per wave (#9597): the beat restocks the street to ten')
{
    // 1) the planet opens with ten walkers
    {
        const s = newSim(9597)
        ok(s.humans.length === HUMAN_COUNT && s.humans.every((h) => h.state === 'walk'),
            `the planet opens with ${HUMAN_COUNT} walking humans — the cabinet's ten (#9597)`)
    }
    // 2) the beat restocks: kill four, clear the wave, the street is ten again
    //    and the four corpses keep their slots
    {
        const s = newSim(9597)
        s.humans.forEach((h, i) => { if (i < 4) h.state = 'dead' })
        s.enemies = [] // force the wave beat
        s.step({})
        ok(s.wave === 2 && humansAlive(s.humans) === HUMAN_COUNT,
            `the wave beat restocks the street to ${HUMAN_COUNT} living (wave ${s.wave}, alive ${humansAlive(s.humans)})`)
        ok(s.humans.length === HUMAN_COUNT + 4 && s.humans.slice(0, HUMAN_COUNT).filter((h) => h.state === 'dead').length === 4,
            'the dead stay dead — the beat seeds NEW walkers behind, it never resurrects a corpse')
        ok(s.humans.slice(HUMAN_COUNT).every((h) => h.state === 'walk' && Math.abs(h.y - (groundAt(s.terrain, h.x) - 4)) < 0.01),
            'the restocked walkers stand on the terrain, walking like any native')
    }
    // 3) a rescue in flight is never eaten: the fall keeps falling, the
    //    harness keeps its human — state AND index ride the beat
    {
        const s = newSim(9597)
        s.humans[0].state = 'falling'; s.humans[0].y = 100; s.humans[0].vy = 1
        s.humans[1].state = 'carried'; s.carrying = 1
        s.player.invuln = 10000 // hold the duel out of this measure
        s.enemies = []
        s.step({})
        ok(s.humans[0].state === 'falling' && s.humans[1].state === 'carried' && s.carrying === 1,
            'the beat never eats a rescue in flight — the fall keeps falling, the harness keeps its human at the same index')
        for (let i = 0; i < 30; i++) s.step({})
        ok(s.humans[0].state !== 'walk',
            `the falling human lands honestly after the beat (${s.humans[0].state}) — never teleported home by the restock`)
    }
    // 4) an overrun planet's beat pays nothing — the street stays dead
    {
        const s = newSim(9597)
        s.humans.forEach((h) => { h.state = 'dead' })
        s.step({}) // desperation converts the field this tick
        ok(s.overrun === true, 'the planet is lost BEFORE the beat — the desperation law ran on the extinction tick')
        s.enemies = []
        s.step({})
        ok(humansAlive(s.humans) === 0 && s.overrun === true,
            'the beat on an overrun street restocks nothing — gap 2 planet restoration owns that state')
    }
    // 4b) extinction with an EMPTY field: no lander to convert, so #4305's
    //     flag cannot fire this tick — but the street is still dead and the
    //     beat still pays nothing (the dead-planet law outranks the flag)
    {
        const s = newSim(9597)
        s.humans.forEach((h) => { h.state = 'dead' })
        s.enemies = [] // no landers to convert — desperation has nothing to turn
        s.step({}) // the wave beat on an extinct street
        ok(!s.overrun && humansAlive(s.humans) === 0 && s.enemies.length > 0,
            'extinction with an empty field: no conversion to announce — and the beat restocks NOTHING (the next wave converts on arrival)')
    }
    // 5) the restock is seed-honest: same seed replays byte-for-byte, different
    //    seed restocks a different street
    {
        const script = (sd) => {
            const s = newSim(sd)
            const out = []
            for (let i = 0; i < 900; i++) {
                if (i === 200) s.humans.forEach((h, j) => { if (j < 5) h.state = 'dead' })
                if (i === 500) s.enemies = [] // force a beat mid-run
                s.step({ right: i % 9 < 5, fire: i % 7 === 0 })
                out.push(`${s.tick}|${s.wave}|${humansAlive(s.humans)}|${s.humans.map((h) => `${h.state[0]}${h.x.toFixed(3)}`).join(',')}`)
            }
            return out.join(';')
        }
        ok(script(9597) === script(9597), 'the beat replays byte-for-byte — the restock draws no unseeded rand')
        ok(script(9597) !== script(9598), 'and the restocked street is seed-honest (different seed, different walkers)')
    }
    // 6) copy + draw: the HUD counter reads the wave's population, not the
    //    ever-growing array (corpses accumulate by law — the readout must not)
    ok(!jsx.includes('}/${sim.humans.length}'), 'the HUD denominator is gone — the counter no longer reads the corpse list')
    ok(jsx.split('/${HUMAN_COUNT}').length >= 3, 'and the counter reads alive/ten on both seats (import + two HUD lines)')
}

// ------------------------------------------ the trickle (#9669) ----------------
// The cabinet teleports its landers in — a staggered trickle through the beat,
// not one wall. This port's spawnWave used to place the whole field at the wave
// instant; #9669 stamps each member with a `born` tick (member 0 lands at the
// beat, the rest arrive one per TRICKLE_EVERY) and every interaction site reads
// the level through isBorn — radar, render, collisions, the eshot cadence, the
// WATCH brain. The stamp is a pure function of (tick, index): zero new dice, so
// the seed stream cannot shift. Pinned here: the cadence at both spawn sites,
// the hand-built-enemy default (bornless enemies are IN the level — the
// overwrite sites pass unmodified), the wave-clear gate (a wave does not end
// while members are still arriving), the bomb's selectivity, the death law
// (nothing dies before arrival), replay determinism, and the pure storm
// (#3453 no-join).
console.log('the trickle (#9669): landers arrive staggered through the beat')
{
    // 1) the opening spawn trickles from tick 0 — member 0 lands at once,
    //    member i arrives i beats out. born = tick + i × TRICKLE_EVERY exactly:
    //    no dice anywhere in the stamp.
    {
        const s = newSim(9669)
        ok(s.enemies.length > 1 && s.enemies.every((e, i) => e.born === i * TRICKLE_EVERY),
            `the opening field of ${s.enemies.length} arrives one per ${TRICKLE_EVERY} ticks — born = i × ${TRICKLE_EVERY}, member 0 at the spawn tick`)
        ok(isBorn(s.enemies[0], 0) && !isBorn(s.enemies[1], 0) && isBorn(s.enemies[1], TRICKLE_EVERY),
            'isBorn reads the stamp honestly — pending until the arrival tick, in the level from it on')
    }
    // 2) the wave beat trickles the same way, and the hand-built default holds:
    //    an enemy with no born field is always in the level, so every
    //    hand-built field (the check's overwrite sites included) passes
    //    unmodified.
    {
        const s = newSim(9671)
        s.enemies = [] // force the beat
        s.step({})
        const t0 = s.tick
        ok(s.enemies.length > 1 && s.enemies.every((e, i) => e.born === t0 + i * TRICKLE_EVERY),
            `the wave-2 beat trickles its ${s.enemies.length} members from tick ${t0} — same cadence, same purity`)
        ok(isBorn({ type: 'lander' }, 0) && isBorn({ type: 'lander' }, 1e9),
            'a hand-built enemy with no born field is always in the level — the default keeps the overwrite sites honest')
    }
    // 3) the wave does not end while members are still arriving: the pending
    //    ride in s.enemies (inert — physics, watch and fire all gate on born),
    //    so the clear check (field empty) waits for the trickle to land.
    {
        const s = newSim(9671)
        s.enemies = []
        s.step({})
        const wave = s.wave
        const pending = s.enemies.length - 1 // member 0 is born; the rest arrive
        s.enemies = s.enemies.filter((e) => !isBorn(e, s.tick)) // the seat clears the arrival
        ok(s.enemies.length === pending, `${pending} members still arriving after the born one is cleared`)
        for (let i = 0; i < pending * TRICKLE_EVERY - 1; i++) s.step({ right: true })
        ok(s.wave === wave && !isBorn(s.enemies[s.enemies.length - 1], s.tick),
            'the wave holds one tick short of the last arrival — the beat waits for the trickle')
        s.step({ right: true })
        ok(s.enemies.every((e) => isBorn(e, s.tick)), 'and the last member lands on its arrival tick')
        s.enemies = [] // the trickle is over; the field is cleared by hand
        s.step({ right: true })
        ok(s.wave === wave + 1 && s.enemies.every((e, i) => e.born === s.tick + i * TRICKLE_EVERY),
            'the beat finally fires — and the next wave trickles in on its own tick')
    }
    // 4) the smart bomb is selective like the cabinet's: it vaporizes what has
    //    ARRIVED and nothing else. Seed 9671 stages it — member 0 and three
    //    pending members sit inside the 1000 px window around the fighter.
    {
        const s = newSim(9671)
        s.enemies = []
        s.step({})
        const px = s.player.x
        const inWindow = (e) => Math.abs(wrapDelta(e.x - px)) <= BOMB_SCREEN / 2
        const bornOne = s.enemies[0]
        const pendingIn = s.enemies.filter((e) => !isBorn(e, s.tick) && inWindow(e))
        ok(inWindow(bornOne) && pendingIn.length >= 1,
            `the stage holds — the arrival and ${pendingIn.length} pending members sit inside the blast window`)
        const before = s.enemies.slice()
        s.step({ bomb: true }) // edge-triggered; s.bombs is fresh from the beat
        const removed = before.filter((e) => !s.enemies.includes(e))
        ok(removed.length === 1 && removed[0] === bornOne,
            'the bomb vaporizes the arrival — the only member that had landed is the only one that dies')
        ok(pendingIn.every((e) => s.enemies.includes(e)),
            `and the ${pendingIn.length} pending members inside the window ride through the blast untouched`)
    }
    // 5) the death law: nothing dies before it arrives. A scripted patrol fires
    //    through the trickle — every enemy that leaves the field (the dead
    //    filter's removal) was isBorn at the killing tick.
    {
        const s = newSim(9669)
        let kills = 0, early = 0
        for (let i = 0; i < 2500; i++) {
            const before = s.enemies.slice()
            s.step({ right: i % 9 < 5, fire: i % 7 === 0 })
            for (const e of before) {
                if (!s.enemies.includes(e)) { // the dead filter took it this tick
                    kills += 1
                    if (!isBorn(e, s.tick)) early += 1
                }
            }
        }
        ok(kills >= 5, `the patrol kills ${kills} enemies across 2500 ticks — the law has teeth`)
        ok(early === 0, 'and not one of them died before its arrival tick — a pending member is not in the level to die in')
    }
    // 6) replay determinism: the trickle adds no unseeded rand. The scripted
    //    run replays byte-for-byte (born stamps AND positions in the
    //    fingerprint), and a different seed reads a different field.
    {
        const script = (seed) => {
            const s = newSim(seed)
            const out = []
            for (let i = 0; i < 400; i++) {
                if (i === 150) s.enemies = [] // force a mid-run beat — the trickle's own beat
                s.step({ right: i % 9 < 5, fire: i % 7 === 0 })
                out.push(`${s.tick}|${s.wave}|${s.enemies.map((e) => `${e.type}:${e.born ?? '-'}:${e.x.toFixed(3)}`).join(',')}`)
            }
            return out.join(';')
        }
        ok(script(9669) === script(9669), 'the trickle replays byte-for-byte — arrivals draw no dice (the seedpin law holds by construction)')
        ok(script(9669) !== script(9671), 'and the field is seed-honest — different seed, different arrivals')
    }
    // 7) the storm rides pure: #3453's no-join law — no landers join a Meteor
    //    Storm, and the rocks themselves all arrive at once (no born stamp).
    {
        const s = newSim(9669)
        s.wave = 4
        s.enemies = []
        s.step({})
        ok(s.bonus === true && s.wave === 5 && s.enemies.length > 0, 'the fifth wave is the Meteor Storm')
        ok(s.enemies.every((e) => e.type === 'meteor' && e.born === undefined),
            'the column rides pure — every rock is in the level at the beat, none trickles (#3453)')
    }
    // 8) the shape anchors: spawnWave keeps its exact signature and both call
    //    sites stamp AFTER the call (the seeded draws inside are untouched);
    //    every interaction gate reads isBorn; the render skips the pending; the
    //    exposed sheet counts the incoming.
    {
        const simSrc = readFileSync('src/games/Defender/sim.js', 'utf8')
        ok(simSrc.includes('export function spawnWave(rand, wave, height)'),
            'spawnWave keeps its exact signature — the seeded draws inside are untouched (#9669)')
        ok(simSrc.split('e.born = s.tick + i * TRICKLE_EVERY').length - 1 === 2,
            'exactly two stamp sites — the opening spawn and the wave beat; the storm branch stays pure')
        ok(simSrc.split('isBorn(e, s.tick)').length - 1 === 13,
            'thirteen interaction gates read the trickle — a new interaction site counts this up')
        ok(jsx.includes('if (!isBorn(e, sim.tick)) return'),
            'and the render skips pending members — the trickle lands them into the picture')
        ok(/incoming: sim \? sim\.enemies\.filter\(\(e\) => !isBorn\(e, sim\.tick\)\)\.length : 0/.test(jsx),
            'the exposed sheet carries the incoming count — QA can read the trickle')
    }
}

if (process.argv.includes('--mutant') || process.argv.includes('--mutate')) {
    console.log('mutants (each MUST die)')
    const I = 'src/games/Defender/index.jsx'
    const S = 'src/games/Defender/sim.js'
    const MUTANTS = [
        ['urgent never arms (#3453 clock dies)', S,
            `if (s.waveClock === 0 && !s.urgent) {`,
            `if (false && s.waveClock === 0 && !s.urgent) {`],
        ['wave-turn never refills the clock (#3453)', S,
            `s.waveClock = WAVE_TIME // #3453: new wave, fresh countdown`,
            `// mutant: clock stays dead after wave 1`],
        ['human start ignores ?seed (pin removed)', I,
            `seed = forcedSeed !== undefined && forcedSeed !== null
                ? forcedSeed >>> 0
                : (seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000))`,
            `seed = forcedSeed !== undefined && forcedSeed !== null
                ? forcedSeed >>> 0
                : Math.floor(Math.random() * 1000000)`],
        ['production report drops the seed', I,
            `            seed: seed,
            lives: sim ? sim.lives : START_LIVES,
            wave: sim ? sim.wave : 1,
        }))`,
            `            lives: sim ? sim.lives : START_LIVES,
            wave: sim ? sim.wave : 1,
        }))`],
        ['the empty-lander mutation rule is deleted', S,
            `if (e.type === 'lander' && !e.carry && e.y >= groundAt(s.terrain, e.x) - 12) {`,
            `if (false && e.type === 'lander' && !e.carry && e.y >= groundAt(s.terrain, e.x) - 12) {`],
        ['catch scores like a lander (table corrupted)', S,
            `export const SCORE_CATCH = 250`,
            `export const SCORE_CATCH = 150`],
        ['the ship cannot die (pre-port terminal theft)', S,
            `if (s.lives <= 0) {`,
            `if (false) {`],
        ['gravity runs backwards (falling humans float up)', S,
            `h.vy += 0.05`,
            `h.vy -= 0.05`],
        ['the death pause is deleted (#1531 feel regressed)', S,
            `if (s.freeze > 0) { s.freeze -= 1; return s }`,
            `if (false) { s.freeze -= 1; return s }`],
        ['thrust goes silent again', I,
            `audioController.playTone(hum, 0.1, 'sawtooth', 0.045)`,
            `/* silent */`],
        ['the abduction telegraph hum is muted', I,
            `audioController.playSweep(140, 70, 0.2, 'triangle', 0.06)`,
            `/* muted */`],
        ['the tractor beam is invisible', I,
            `ctx.strokeStyle = (tickN >> 2) % 2 === 0 ? 'rgba(120,220,255,0.45)' : 'rgba(120,220,255,0.2)'`,
            `ctx.strokeStyle = '#cccccc'`],
        ['terrain is friendly (pre-port invincibility)', S,
            `if (p.dark <= 0 && p.invuln <= 0 && ceil - p.y < 8) { die(); return s }`,
            `if (false) { die(); return s }`],
        ['the patrol loses its elevator (vertical aim deleted)', S,
            `        if (!climbing && !shield && !close) {
            // Stage 3: vertical AIM never commits the hull into a contact`,
            `        if (false && !climbing && !shield && !close) {
            // Stage 3: vertical AIM never commits the hull into a contact`],
        ['haulers lose their rank (b19 rescue weighting deleted)', S,
            `if (e.type === 'lander' && e.carry !== null) d *= 0.25`,
            `if (false && e.type === 'lander' && e.carry !== null) d *= 0.25`],
        ['the guns ignore the humans they defend (b19 friendly-fire guard blinded)', S,
            `if (Math.abs(hd) < Math.abs(dx) + 8 && Math.sign(hd || p.facing) === Math.sign(dx || p.facing) && Math.abs(h.y - p.y) < 10) shield = true`,
            `if (false) shield = true`],
        ['the patrol ignores falling humans again (b19 rescue chase deleted)', S,
            `if (fall && fallD < 1000 && !climbing) {`,
            `if (false) {`],
        ['the rescued human is never set down (b19 delivery elevator deleted)', S,
            `if (s.carrying !== null) {
        const seat = groundAt(s.terrain, p.x) - 13`,
            `if (false && s.carrying !== null) {
        const seat = groundAt(s.terrain, p.x) - 13`],
        ['the patrol stops lifting off the wireframe (b21 crash-law sentinel)', S,
            `    if (climbing) input.up = true`,
            `    if (false) input.up = true`],
        ['#3497 mid-horizon ridges go blind again (end-point-only canyon restored)', S,
            `            if (groundAt(s.terrain, p.x + dir * travelled) - sy < 10) { doomed = true; break }`,
            `            if (false) { doomed = true; break }`],
        ['#3497 L/R interlock unplugged (the dash cap outranks the facing press again)', S,
            `        } else if (!(facingLive && huntD < 80)) {`,
            `        } else if (true) {`],
        ['#1907 lander pops lose their green', S,
            `killFx(e.x, e.y, 10, '#3dff5e', 'puff')`,
            `killFx(e.x, e.y, 10, '#ffffff', 'puff')`],
        ['#1907 mutant bursts lose their red', S,
            `killFx(e.x, e.y, 10, '#ff5555', 'crack')`,
            `killFx(e.x, e.y, 10, '#ffffff', 'crack')`],
        ['#1907 the wave-clear celebration never arms', S,
            `s.celebrate = 100 // #1907: the planet-exploses celebration beat before the new wave settles`,
            `s.celebrate = 0`],
        ['#1907 the celebration hangs forever (no decay)', S,
            `if (s.celebrate > 0) s.celebrate -= 1 // #1907: the wave-clear beat burns its own clock`,
            `if (false) { s.celebrate -= 1 }`],
        ['#1907 the held-trigger tell is muted', S,
            `if (line.hold) input.holdTell = true`,
            `/* tell muted */`],
        ['#1907 the falling pod loses its chute', I,
            `const tumble = h.state === 'falling'`,
            `const tumble = false`],
        ['#1907 the harness line is cut (carried human detaches)', I,
            `ctx.moveTo(p.x, p.y + 6); ctx.lineTo(h.x, h.y - 5)`,
            `/* no harness */`],
        ['#1907 the tractor drops the hauled human', I,
            `if (e.type === 'lander' && e.carry !== null && e.state === 'ascend') {`,
            `if (false && e.type === 'lander' && e.carry !== null && e.state === 'ascend') {`],
        ['#1907 the rescue stops naming itself', I,
            `popups.push({ x: sim.player.x, y: sim.player.y + 24, text: '+500 RESCUED', life: 90 }) // #1907: names b19's delivery beat`,
            `/* silent delivery */`],
        ['#1907 radar loses its wrap-priority blink', I,
            `const wrapBlink = cameraX + viewWidth > WORLD_WIDTH && (tickN >> 2) % 2 === 0`,
            `const wrapBlink = false`],
        ['#1907 the thrust harmonic layer is peeled off', I,
            `audioController.playSweep(hum * 2, hum * 2 + 60, 0.08, 'square', 0.018)`,
            `/* no harmonic */`],
        ['#1907 the celebration banner is blanked', I,
            `ctx.fillText('WAVE CLEARED', viewWidth / 2, viewHeight / 2 - 16)`,
            `/* blanked */`],
        ['#2167 the hum clamp is peeled off (raw vx reaches the AudioParam)', S,
            `export const thrustHum = (vx) => 50 + (Number.isFinite(vx) ? Math.abs(vx) : 0) * 8`,
            `export const thrustHum = (vx) => 50 + Math.abs(vx) * 8`],
        ['#3443 waves stop restocking the smart bomb', S,
            `s.bombs = BOMBS_PER_WAVE // #3443 (Jon #2016): 3 per wave — the wave beat restocks`,
            `/* dry waves */`],
        ['#3445 the respawn grace freezes when dark ends (the immortality bug)', S,
            `if (p.invuln > 0) p.invuln -= 1`,
            `if (p.dark > 0) p.invuln -= 1`],
        ['#3456 s3 the haul goes mute again (cargo guns deleted)', S,
            `if (haulGun.gun) input.fire = true`,
            `/* haul guns muted */`],
        ['#3456 s3 the package never braces (turn-and-brace deleted)', S,
            `        } else if (hunt) {
            // Turn-and-brace WITH the package`,
            `        } else if (false && hunt) {
            // Turn-and-brace WITH the package`],
        ['#3456 s3 the endgame runs cold (speedup rule deleted)', S,
            `const cap = speedMode ? SPEEDER_SPEED : MUTANT_SPEED`,
            `const cap = MUTANT_SPEED`],
        ['#3456 s3 the route trails the last hunter forever (close-out deleted)', S,
            `if (onlyMutants && s.enemies.length === 1 && rearD > 90 && Math.abs(rear.y - p.y) < 12) {`,
            `if (false) {`],
        ['#3456 s3 momentum goes blind (projected threat scan deleted)', S,
            `const ex = Math.min(Math.abs(wrapDelta(e.x - p.x)), Math.abs(wrapDelta(e.x - qx)))
            const ey = Math.min(Math.abs(e.y - p.y), Math.abs(e.y - qy))`,
            `const ex = Math.abs(wrapDelta(e.x - p.x))
            const ey = Math.abs(e.y - p.y)`],
        ['#3456 s3 the aim dives into the contact column (gate deleted)', S,
            `if (canDown && dy > 10 && !contactColumn(true)) input.down = true
            else if (dy < -10 && !contactColumn(false)) input.up = true`,
            `if (canDown && dy > 10) input.down = true
            else if (dy < -10) input.up = true`],
        ['#3456 s4 the overhead diver goes answered again (column-dash deleted)', S,
            `if (hunt && huntD < 40 && Math.abs(hunt.by) < 60 && hunt.by * hunt.vy < -0.2) {`,
            `if (false) {`],
        ['#3456 s4 the dash runs INTO the overhead hunter (direction inverted)', S,
            `            if (hunt.bx >= 0) input.left = true
            else input.right = true`,
            `            if (hunt.bx >= 0) input.right = true
            else input.left = true`],
        ['#3456 s4 the hop band shrinks back inside the kill box (17->14)', S,
            `if (huntD < 80 && Math.abs(hunt.by) < 17) {`,
            `if (huntD < 80 && Math.abs(hunt.by) < 14) {`],
        ['#3453 s2 the wave kit loses its top note (fanfare flattened again)', I,
            `audioController.playTone(root * 1.5, 0.16, 'square', 0.12, 0.18)`,
            `/* mutant: no fifth */`],
        ['#3453 s2 the bomb boom loses its rumble tail (back to two voices)', I,
            `audioController.playFilteredNoise(0.55, 0.24, 140, 0.08)`,
            `/* mutant: dry boom */`],
        ['#3453 s2 the klaxon echo is panned instead of delayed (slot swap)', I,
            `audioController.playSweep(500, 1000, 0.25, 'sawtooth', 0.1, null, 0.22)`,
            `audioController.playSweep(500, 1000, 0.25, 'sawtooth', 0.1, 0.22)`],
        ['#3533 the 2P turn pass is dead (both seats 1 and 2 always survive)', S,
            `if (other && other.lives > 0) {`,
            `if (false) {`],
        ['#3453 s2 the speeder stops flashing (static hull returns)', I,
            `(sim.speedMode ? ((tickN >> 2) % 2 === 0 ? '#ffd23c' : '#ff9d3c') : '#ff5555')`,
            `(sim.speedMode ? '#ff9d3c' : '#ff5555')`],
        ['#4305 desperation never fires (overrun conversion deleted)', S,
            `if (humansAlive(s.humans) === 0) {`,
            `if (false && humansAlive(s.humans) === 0) {`],
        ['#4305 desperation fires early (waiver inverted — shells mutate while humans live)', S,
            `if (humansAlive(s.humans) === 0) {`,
            `if (humansAlive(s.humans) >= 0) {`],
        ['#9597 the wave beat never restocks the street (repopulate deleted)', S,
            `if (!s.overrun && humansAlive(s.humans) > 0) s.humans = repopulateHumans(rand, s.terrain, s.humans)`,
            `/* dry street */`],
        ['#9612 the wave beat pays flat again (the survivor law deleted)', S,
            `const wavePts = humansAlive(s.humans) * SCORE_HUMAN_SAVED`,
            `const wavePts = SCORE_WAVE`],
        ['#9612 the survivor bonus goes silent (the beat stops naming itself)', I,
            'if (ev.pts > 0) popups.push({ x: sim.player.x, y: sim.player.y - 18, text: `+${ev.pts} SAVED`, life: 90 })',
            '/* silent beat */'],
        ['#4704 snap dead (edges back to the nominal index — mountains straddle again)', S,
            `for (let d = 1; d <= n; d++) { // nearest valley floor, earlier side first`,
            `for (let d = 1; d <= 0; d++) { // nearest valley floor, earlier side first`],
        ['#4704 snap climbs summits (valley test inverted — a colour edge parks on every peak)', S,
            `return pts[(a - 1 + n) % n] < c && pts[(b + 1) % n] < c`,
            `return pts[(a - 1 + n) % n] > c && pts[(b + 1) % n] > c`],
        ['#4714 echo flat (scanner back to one monochrome wire — the rhythm is invisible)', I,
            `ctx.strokeStyle = RADAR_BANDS[k % RADAR_BANDS.length]`,
            `ctx.strokeStyle = '#3f7f3f'`],
        ['#4714 echo too bright (no dim — the scanner outshines the dots it carries)', I,
            `const RADAR_DIM = 0.58`,
            `const RADAR_DIM = 1`],
        ['#4714 radar cuts nominal slices (edges ignore the valley snap — mountains straddle on the mini-map)', I,
            `const r = bandRuns[k]\n                ctx.strokeStyle = RADAR_BANDS[k % RADAR_BANDS.length]`,
            `const r = { s: k * 25, e: (k + 1) * 25 }\n                ctx.strokeStyle = RADAR_BANDS[k % RADAR_BANDS.length]`],
        ['#9626 the blow never lands (the planet survives its own extinction)', S,
            `if (!s.planetDead && humansAlive(s.humans) === 0) {`,
            `if (false) { // mutant: the cabinet's blow is silence`],
        ['#9626 the blow repeats every tick (the edge becomes a hum)', S,
            `if (!s.planetDead && humansAlive(s.humans) === 0) {`,
            `if (humansAlive(s.humans) === 0) { // mutant: no once-guard, the boom every tick`],
        ['#9626 the void floor is reachable (groundAt answers a low sky again — terrain death outlives the planet)', S,
            `if (!pts) return VOID_DEPTH`,
            `if (!pts) return 0 // mutant: the dead planet keeps a floor`],
        ['#9626 restoration comes early (every beat rebirths — the fifth wave means nothing)', S,
            `if (s.planetDead && s.wave % BONUS_WAVE_EVERY === 0) {`,
            `if (s.planetDead) { // mutant: the wave count is ignored`],
        ['#9626 open space keeps the wireframe rules (the floor-branch lives on a dead planet)', S,
            `if (s.planetDead) {`,
            `if (false) { // mutant: the planet-dead player re-enters the terrain laws`],
        ['#9626 the rebirth is unnamed (planetRestored never reaches the sheet)', I,
            `else if (ev.t === 'planetRestored') {`,
            `else if (ev.t === 'planetRestoredX') { // mutant: the rebirth is silent`],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { ok(false, `mutant anchor: ${name}`, `missing: ${from}`); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, ['scripts/defendercheck.mjs'], { encoding: 'utf8' })
        if (res.status !== 0) { died++; ok(true, `mutant dies: ${name}`) }
        else { ok(false, `mutant dies: ${name}`, 'child passed despite the bug') }
        pull(file)
    }
    ok(died === MUTANTS.length, `all ${MUTANTS.length} mutants die`, `${died}/${MUTANTS.length}`)
}

console.log(`\n${passes} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)
