// ddragoncheck.mjs — DOUBLE DRAGON (#2807): boots, the street laws hold, it
// can be won, and the check can be seen to fail.
//
//   node scripts/ddragoncheck.mjs             # sim core + browser leg
//   node scripts/ddragoncheck.mjs --mutant  # plant the depth-blind regression
//
// The sim core runs in plain Node (sim.js is DOM-free): determinism, the
// depth-band law (the belt axis is the dodge), one-hit death + respawn mercy,
// knockdown/stomp/get-up, the spin back-heel only when surrounded, the grab
// mash, the crowd law (never three at once), and the three-wave stage. The
// WINNABLE proof drives the full street with the honest-percept autopilot on
// seeds 1..12 — the same brain the attract demo shows.
// Named regressions guard the traps this genre almost always ships with: a hit
// that ignores the depth axis, which would play the game for itself (you could
// never dodge) and silently un-faithful — the S2 ghost-barrel, which would
// erase the weapons wall — the S3 pair: casters whose steel ignores the belt,
// and a Marian who can never be cut free (a run with no ending) — and the S4
// pair: a crowd that only sees Billy (co-op collapses to solo-with-a-statue)
// and a game over that fires on one drained seat (the partner's run, ended).
// #2882 adds chain scoring — takes in a row multiply the payout ×2/×3/×4 and
// the streak dies on damage or a ~3 s lapse; chain-frozen plants a window that
// never cools and the pin must name the unearned flurry bonus.
// #2857 adds the partner-personality juice read — glint on the guardian sprint,
// flash + relief on a grip break, a jab voice and wobble that split the schools,
// a KO strut — all hash-pure; glint-deaf and flair-dead name the two collapses.
// #2889 polishes that read for the phone: chevron glints, a relief-tag blink,
// a walking strut, an 8-tick KO squash, a triangle jab in the mix; glint-flat,
// strut-frozen, squash-missing, tag-deaf and mix-clash name those collapses.
// #2942 measures those tells at phone scale: the strut drift rides the clock
// (strut-pop names the pose-gated snap), chevrons stay separate at dock zoom,
// the blink/squash windows carry numbers, and the mix is FFT'd offline.
// #2891 adds the opening movie — the kidnapping of Marian as a fixed script
// that gates the street, is skip-courteous, and lifts the curtain on a stage
// bit-identical to a no-movie run (hash parity); movie-frozen/skip-deaf/
// crime-unnamed/curtain-stuck name its collapses.
// #7755 names the hideout's pill — the stage tag is a table (stageTag/
// STAGE_TAG) and all four chapters are pinned pixel-exact by decoding the
// pill zone against FONT; pill-blind puts the fourth chapter back on the
// first chapter's tag and the pin must name it.
// #9084 adds the breath — a surviving gauge hit buys a flicker (hitIFrames),
// so a surround cannot eat the meter on consecutive ticks; mercy-blind puts
// the chain back and the pin must name it.
// #9091 moves the pickup label — the hand law rides the gauge band's own pitch
// column; a name painted back into the top area brings the old interleave and
// the pin must name it.
// --mutant replants them and demands the harm is NAMED (#2142 direction).
// The browser leg drives real key events through the shell: attract -> seat ->
// walk/kick -> die -> restart, zero page errors; S4 adds the default blue
// seat and the WASD drop-in through real keystrokes.

import { readFileSync } from 'node:fs'
import { plant, pull } from './lib/mutateguard.mjs'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'
import { makeGame, step, autopilot, stateHash, W, H, DEEP_TOP, DEEP_BOT, CFG, ENEMY_DEF, WAVES, WAVES_S2, WAVES_S3, WAVES_FACTORY, enterStage2, enterStage3, enterStage4, rescueReady, dragonBrain, INTRO, ENDING, endingPages, skipEnding, TIP, TIP_TOUCH, continueRun, makeTable, WEAPON_HASH, bedFor, CLOSERS, loopSpeedMul, spawnEnemy, blocked, LADDER_X, FACADE_Y, ROOF_Z, ROOF_X0, ROOF_X1 } from '../src/games/DoubleDragon/sim.js'
import { lampSwayAt, lampNAt, castAt, castPx, setLampLight, SWARF_SPOTS, DRIP_T, dripPhase, PROPS_YARD, drawHud, drawJoinFx, JOIN_T, glintMarks, flourishDrift, strutDrift, koSquash, reliefBlink, handbackMarks, throwBeat, GREY_INK, GREY_OUT, CPU_T, stageTag, FONT, drawBilly, drawEnemy, drawGrabPrompt, WEAPON_LABEL, WEAPON_INK, FOOD_LABEL, FOOD_INK, ENDING_INK } from '../src/games/DoubleDragon/art.js'
import { p2Merge, p2Seat, isReSeat } from '../src/games/DoubleDragon/p2pad.js'
import { pressSlot, releaseSlot, slotPad, slotActive, clearAllSlots } from '../src/utils/onePad.js'
import { openGame, launch, requireDevServer, Report } from './lib/harness.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SIM = join(ROOT, 'src/games/DoubleDragon/sim.js')
const BASE = process.env.DDRAGON_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames`
const MUTANT = process.argv.includes('--mutant') || process.argv.includes('--mutate')

const r = new Report('ddragoncheck')

// helpers: hand-built enemies with the spawnEnemy shape
const mk = (kind, x, y, over = {}) => ({
    id: 900 + Math.floor(x), kind, x, y,
    face: over.face ?? (x > 40 ? -1 : 1),
    hp: over.hp ?? ({ williams: 4, amon: 6, abobo: 14, bolo: 16, linda: 5, roper: 9, mibobo: 10, zack: 10, jack: 10, jeff: 11 }[kind]),   // #7775: the roster's own cloth (#11122: BOLO's)
    state: over.state ?? 'walk', stateT: over.stateT ?? 0, anim: 0,
    hasStick: !!over.hasStick, stickDropped: false,
    hasWhip: !!over.hasWhip, atkKind: over.atkKind ?? null, lash: 0,   // #2944
    hasKnife: !!over.hasKnife, castCooldown: over.castCooldown ?? 0,
    attackCooldown: over.attackCooldown ?? 60,
    mirrorCool: over.mirrorCool ?? 0,   // #7775: the rival's pace between answers (undefined would block every mirror)
    tossCool: over.tossCool ?? 1e9,     // #11139 item 1: the giant-family toss's arms — 1e9 by default so every old fixture keeps its settled never-toss future; the toss tests opt in with 0
    fury: over.fury ?? 0,               // #7775: the survivor's fury clock (only the twins' pair-law reads it)
    inv: over.inv ?? 0, spinHit: false, ...over.rest,
})

const runBot = (seed, max = 20000) => {
    const gs = makeGame(seed)
    while (gs.tick < max) {
        step(gs, autopilot(gs))
        gs.events.length = 0
        if (gs.mode !== 'play') break
    }
    return gs
}

// #2882: fell a one-hit Williams on Billy's line and report the score delta
// (id spaced away from mk()'s 900+ range so a lingering corpse never shadows
// the pin). Kicks until the score moves — the kill tick IS the measurement.
const koPay = (gs, idBase = 4000) => {
    const before = gs.score
    gs.enemies.push(mk('williams', gs.billy.x + 14, gs.billy.y, { hp: 1, rest: { id: idBase + gs.tick } }))
    for (let i = 0; i < 60 && gs.score === before; i++) { step(gs, { b: i % 3 === 0 }); gs.events.length = 0 }
    return gs.score - before
}

// S3: the whole commission in one drive — Walnuts Street, the building site,
// the hideout, the duel, Marian freed, and the loop home. Done = cleared back
// on stage 1. Three stages need room — 90,000 ticks.
const runFull = (seed, max = 120000) => {
    const gs = makeGame(seed)
    while (gs.tick < max) {
        step(gs, autopilot(gs))
        gs.events.length = 0
        if (gs.mode === 'gameover') break
        if (gs.cleared && gs.mode === 'play' && gs.stage === 1) break
    }
    return gs
}

// #8511: the render-smoke rig — a ctx that swallows every draw call and a
// fighter in any state, so the paint can be smoke-tested headless. The #7976
// regression (prop/bat art reading the prop tables off the pose-timing local
// instead of the sim's SIMCFG) threw inside drawFighter on every hoist,
// heave, kickprop and bat frame: the sim kept stepping while the HUD and the
// fighter blanked out. Only the paint died, so every sim-level check stayed
// green — the render itself is the only witness, and now it is a check too.
const RENDER_STATES = ['idle', 'walk', 'punch', 'kick', 'jump', 'spin', 'throw', 'whip', 'bat', 'hoist', 'carry', 'heave', 'kickprop', 'grab', 'knee', 'shoulder', 'uppercut', 'elbow', 'dying', 'suplex']
const stubCtx = () => new Proxy({}, {
    get(t, k) {
        if (k === 'measureText') return () => ({ width: 10 })
        if (k === 'canvas') return { width: W, height: H }
        if (typeof k === 'string' && ['fillStyle', 'strokeStyle', 'font', 'textAlign', 'textBaseline', 'globalAlpha', 'lineWidth', 'lineCap', 'lineJoin', 'shadowBlur', 'shadowColor', 'imageSmoothingEnabled', 'globalCompositeOperation'].includes(k)) return t[k]
        return () => undefined
    },
    set(t, k, v) { t[k] = v; return true },
})
const paintFighter = (state, stateT = 3) => ({
    tag: 'billy', x: 100, y: 168, z: 0, face: 1, state, stateT, anim: 2,
    hp: 4, lives: 2, weapon: state === 'bat' ? 'bat' : null,
    hoist: ['hoist', 'carry', 'heave', 'kickprop'].includes(state) ? { id: 1, kind: 'barrel', hp: 3, x: 100, y: 168 } : null,
    holdId: null, inv: 0, kb: 0, wob: 0,
})

// ---------------------------------------------------------------- sim core ---
{
    const gs = makeGame(1)
    r.check('boots: a fresh game is playable street, not a corpse',
        gs.mode === 'play' && gs.billy.lives === 3 && gs.enemies.length === 0 && gs.tick === 0,
        `mode=${gs.mode} lives=${gs.billy.lives}`)
}

{ // determinism law: seed + pad stream => identical hashes
    const a = makeGame(7); const b = makeGame(7)
    let same = true
    for (let i = 0; i < 900; i++) {
        const pad = { right: i % 53 < 30, up: i % 41 < 6, down: i % 41 >= 20 && i % 41 < 26, b: i % 9 < 2 }
        step(a, pad); step(b, pad)
        a.events.length = 0; b.events.length = 0
        if (i % 50 === 0 && stateHash(a) !== stateHash(b)) same = false
    }
    r.check('determinism: seed + pads replay hash-for-hash', same && stateHash(a) === stateHash(b), `final ${stateHash(a)} vs ${stateHash(b)}`)
}

{ // THE depth law: the belt axis is the dodge
    const gs = makeGame(2)
    gs.billy.inv = 0
    gs.billy.x = 100; gs.billy.y = 180
    const e = mk('williams', 112, 180 - 30, { state: 'attack', stateT: 1, attackCooldown: 0 }) // same line? NO: 30 deep away
    gs.enemies.push(e)
    for (let i = 0; i < 8; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('depth: a swing on another lane flies past — stepping off the line is the dodge',
        gs.billy.lives === 3, `lives=${gs.billy.lives} (enemy lane ${e.y} vs billy ${gs.billy.y})`)
    e.y = gs.billy.y
    e.state = 'attack'; e.stateT = 1
    gs.billy.inv = 0
    gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    for (let i = 0; i < 8; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('depth: the same swing ON the line lands — the band is real, not an off switch',
        gs.billy.lives === 2, `lives=${gs.billy.lives}`)
}

{ // one-hit death + respawn mercy
    const gs = makeGame(3)
    gs.billy.inv = 0
    gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    gs.enemies.push(mk('williams', gs.billy.x + 10, gs.billy.y, { state: 'attack', stateT: 1, attackCooldown: 0 }))
    for (let i = 0; i < 8; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('arcade lethal: one clean hit costs a life', gs.billy.lives === 2, `lives=${gs.billy.lives}`)
    r.check('respawn mercy: the new life flickers (i-frames > 60)', gs.billy.inv > 60, `inv=${gs.billy.inv}`)
    gs.billy.state = 'idle'; gs.billy.stateT = 0; gs.billy.knock = 0 // #8969: remounted — the next hit is earned from the feet
    gs.billy.inv = 0
    gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    gs.enemies.push(mk('williams', gs.billy.x + 10, gs.billy.y, { state: 'attack', stateT: 1, attackCooldown: 0 }))
    for (let i = 0; i < 8; i++) { step(gs, {}); gs.events.length = 0 }
    gs.billy.state = 'idle'; gs.billy.stateT = 0; gs.billy.knock = 0 // #8969: remounted — the next hit is earned from the feet
    gs.billy.inv = 0
    gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    gs.enemies.push(mk('williams', gs.billy.x + 10, gs.billy.y, { state: 'attack', stateT: 1, attackCooldown: 0 }))
    for (let i = 0; i < 8; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('three lives and no more: the run GAME OVERs on the last one', gs.mode === 'gameover', `mode=${gs.mode} lives=${gs.billy.lives}`)
}
{ // #10252 (scout round 16, slot b): the cabinet's spawn order — P1 left, P2 right
    const gs = makeGame(1, { coop: true }) // the live default seat: the CPU partner walks beside Billy
    r.check('#10252 the cabinet\'s spawn order: Billy (P1, blue) walks left of Jimmy (P2, red)',
        gs.billy.x < gs.jimmy.x && gs.billy.x === 24 && gs.jimmy.x === 40, `billy=${gs.billy.x} jimmy=${gs.jimmy.x}`)
}
{ // #8969 the cabinet's meter: five units, slices not the bank
    const gs = makeGame(3)
    gs.billy.inv = 0
    const h0 = stateHash(gs)
    gs.enemies.push(mk('williams', gs.billy.x + 10, gs.billy.y, { state: 'attack', stateT: 1, attackCooldown: 0 }))
    for (let i = 0; i < 8; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#8969 the meter takes the slice — a melee blow costs a unit, the bank stands',
        gs.billy.hp === CFG.gaugeUnits - 1 && gs.billy.lives === CFG.lives, `hp=${gs.billy.hp} lives=${gs.billy.lives}`)
    r.check('#8969 the meter rides the hash — a slivered seat is a different future',
        stateHash(gs) !== h0, `hp=${gs.billy.hp}`)
    const gk = makeGame(11)
    gk.billy.inv = 0
    gk.projectiles.push({ id: 700, x: gk.billy.x - 6, y: gk.billy.y, vx: 4, spin: 0, side: 'goon' })
    step(gk, {})
    r.check('#8969 steel takes two units — the blade bites deeper than a fist',
        gk.billy.hp === CFG.gaugeUnits - 2 && gk.billy.lives === CFG.lives, `hp=${gk.billy.hp} lives=${gk.billy.lives}`)
    const gw = makeGame(12)
    gw.billy.inv = 0
    gw.projectiles.push({ id: 701, x: gw.billy.x - 6, y: gw.billy.y, vx: 6, spin: 0, side: 'goon', bullet: true })
    step(gw, {})
    r.check("#8969 the magazine skips the meter — Willy's round takes the bank at full health",
        gw.billy.lives === CFG.lives - 1 && gw.billy.hp === CFG.gaugeUnits, `lives=${gw.billy.lives} hp=${gw.billy.hp}`)
    gs.billy.hp = 1
    continueRun(gs)
    r.check('#8969 the continue refills the meter with the bank',
        gs.billy.hp === CFG.gaugeUnits && gs.billy.lives === CFG.lives, `hp=${gs.billy.hp} lives=${gs.billy.lives}`)
    // the strength graph rides the BOTTOM of the screen — the manual's placement:
    // lit cells in the seat's headband ink, dark cells for what the meter lost
    const ghp = makeGame(13)
    ghp.billy.hp = 3
    const rects = []
    const stub = { fillStyle: '', fillRect: (x, y, w, h) => rects.push({ x, y, fill: stub.fillStyle }) }
    drawHud(stub, ghp, true)
    const row = rects.filter((q) => q.y === H - 6)
    r.check('#8969 the graph paints at the screen\'s foot — five cells, three lit blue, two dark',
        row.filter((q) => q.fill === '#2f5fd0').length === 3 &&
        row.filter((q) => q.fill === '#262b3d').length === CFG.gaugeUnits - 3 &&
        rects.some((q) => q.y === H - 9),
        `lit=${row.filter((q) => q.fill === '#2f5fd0').length} dark=${row.filter((q) => q.fill === '#262b3d').length}`)
}

{ // #9084 the breath: a surviving gauge hit buys a flicker — the surround
  // cannot eat the meter on consecutive ticks (the scout's head-on probe)
    const gs = makeGame(3)
    gs.billy.inv = 0
    gs.billy.x = 100; gs.billy.y = 180
    gs.billy.hp = CFG.gaugeUnits
    gs.enemies.push(mk('williams', gs.billy.x + 14, gs.billy.y, { state: 'attack', stateT: 1, attackCooldown: 0 }))
    for (let i = 0; i < 8 && gs.billy.hp === CFG.gaugeUnits; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#9084 the surviving blow costs a flicker — the meter spends a unit and the seat flickers',
        gs.billy.hp === CFG.gaugeUnits - 1 && gs.billy.inv > 0, `hp=${gs.billy.hp} inv=${gs.billy.inv}`)
    // the pair's second swing flies past while the flicker holds
    const e2 = mk('williams', gs.billy.x - 14, gs.billy.y, { state: 'attack', stateT: 1, face: 1, attackCooldown: 0 })
    gs.enemies.push(e2)
    const hp1 = gs.billy.hp
    for (let i = 0; i < 6; i++) { step(gs, {}); gs.events.length = 0 }
    r.check("#9084 the next frame's swing flies past — one unit per breath, not per frame",
        gs.billy.hp === hp1, `hp=${gs.billy.hp} inv=${gs.billy.inv}`)
    // …and the beat ends: the flicker expires and the blow can land again
    for (let i = 0; i < CFG.hitIFrames + 2; i++) { step(gs, {}); gs.events.length = 0 }
    e2.state = 'attack'; e2.stateT = 1; e2.attackCooldown = 0
    e2.x = gs.billy.x - 14; e2.y = gs.billy.y
    for (let i = 0; i < 10 && gs.billy.hp === hp1; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#9084 the flicker ends and the blow lands again — the breath, not a shield',
        gs.billy.hp < hp1, `hp=${gs.billy.hp}`)
}

{ // #8994 the cabinet's stage clock: zero costs a life, the street stays
    const gs = makeGame(3)
    r.check('#8994 a fresh street opens on the full 99', gs.timeLeft === CFG.timeLimit, `timeLeft=${gs.timeLeft}`)
    step(gs, {})
    r.check('#8994 the clock rides the play path — one tick, one unit',
        gs.timeLeft === CFG.timeLimit - 1, `timeLeft=${gs.timeLeft}`)
    // the law itself: two seconds of slack (the test's, not the cabinet's),
    // a witness on another lane, and the counter crossing zero.
    gs.timeLeft = 130
    gs.billy.inv = 400 // the wait is the test's own — no stray blow may shadow the law
    const witness = mk('williams', gs.billy.x + 90, gs.billy.y - 50)
    gs.enemies.push(witness)
    for (let i = 0; i < 129; i++) { step(gs, {}); gs.events.length = 0 }
    gs.events.length = 0
    step(gs, {}) // the tick that crosses zero
    r.check('#8994 the clock\'s own voice: zero pushes time_up',
        gs.events.includes('time_up'), `events=${gs.events.join(',')}`)
    r.check('#8994 the clock\'s toll: zero costs a standing seat a life and re-arms the counter',
        gs.billy.lives === CFG.lives - 1 && gs.timeLeft === CFG.timeLimit && gs.mode === 'play',
        `lives=${gs.billy.lives} timeLeft=${gs.timeLeft} mode=${gs.mode}`)
    r.check('#8994 the toll is a life, not a sweep — the street stays as it was',
        gs.enemies.includes(witness), `enemies=${gs.enemies.length}`)
}

{ // #8994 seats already paying for a fall pay no second time (hitSeat's guard)
    const gs = makeGame(3, { coop: true })
    gs.billy.state = 'down'; gs.billy.stateT = 0; gs.billy.knock = 0 // mid-fall — the seat that is already paying
    gs.timeLeft = 3
    for (let i = 0; i < 2; i++) { step(gs, {}); gs.events.length = 0 }
    step(gs, {}) // crosses zero
    r.check('#8994 the down seat pays no second time; the standing seat does',
        gs.billy.lives === CFG.lives && gs.jimmy.lives === CFG.lives - 1,
        `billy=${gs.billy.lives} jimmy=${gs.jimmy.lives}`)
}

{ // #8994 the last life still ends the run — the clock grants no second chance
    const gs = makeGame(3)
    gs.billy.lives = 1
    gs.timeLeft = 3
    for (let i = 0; i < 2; i++) { step(gs, {}); gs.events.length = 0 }
    step(gs, {})
    r.check('#8994 the clock\'s toll on the last life ends the run',
        gs.mode === 'gameover' && gs.billy.out === true, `mode=${gs.mode} out=${gs.billy.out}`)
    r.check('#8994 a spent clock stays spent — the game over holds the zero',
        gs.timeLeft <= 0, `timeLeft=${gs.timeLeft}`)
}

{ // #8994 the clock pauses where the cabinet paused it, and fresh fields re-arm it
    const gs = makeGame(3)
    gs.mode = 'gameover'
    const tl = gs.timeLeft
    for (let i = 0; i < 10; i++) step(gs, {})
    r.check('#8994 the clock holds off the play path — it rides the play path alone',
        gs.timeLeft === tl, `timeLeft=${gs.timeLeft}`)
    const g2 = makeGame(3)
    g2.timeLeft = 42
    enterStage2(g2)
    r.check('#8994 every fresh field re-arms the cabinet\'s clock',
        g2.timeLeft === CFG.timeLimit, `timeLeft=${g2.timeLeft}`)
}

{ // #8994 gap 3: the dragons know where their own powder lands — the blast
  // takes health from ANY seat caught in it, the thrower included
    const gs = makeGame(3)
    gs.billy.inv = 0
    // the meter law: a slice is still a slice — prime the seat above the
    // blast's dmg so the pin measures the slice, not the death
    gs.billy.hp = CFG.gaugeUnits + CFG.dynamite.dmg
    const witness = mk('williams', gs.billy.x + 20, gs.billy.y, { rest: { id: 7100 } })
    gs.enemies.push(witness)
    gs.projectiles.push({ id: 7000, x: gs.billy.x, y: gs.billy.y, vx: 0, spin: 0, side: 'billy', kind: 'dynamite', fuse: 0 })
    step(gs, {})
    r.check('#8994 the thrower\'s own powder takes health from the thrower — the meter\'s law, a slice not a life',
        gs.billy.hp === CFG.gaugeUnits && gs.billy.lives === CFG.lives,
        `hp=${gs.billy.hp} lives=${gs.billy.lives}`)
    r.check('#8994 the men still fall with them — the blast pays both sides',
        witness.hp <= 0, `witness.hp=${witness.hp}`)
    r.check('#8994 the blast is still the landing — the powder\'s voice rings out',
        gs.events.includes('dynamite_blast'), `events=${gs.events.join(',')}`)
}

{ // #8994 gap 3: a direct stand is lethal — the cabinet's powder does not forgive
    const gs = makeGame(3)
    gs.billy.inv = 0
    gs.projectiles.push({ id: 7001, x: gs.billy.x, y: gs.billy.y, vx: 0, spin: 0, side: 'billy', kind: 'dynamite', fuse: 0 })
    step(gs, {})
    r.check('#8994 a full meter caught in the powder costs the seat a life — the cabinet\'s law',
        gs.billy.lives === CFG.lives - 1 && gs.mode === 'play',
        `lives=${gs.billy.lives} mode=${gs.mode}`)
}

{ // #8994 gap 2: the points buy the life — 30,000 for the first, every 60,000 after
    const gs = makeGame(3)
    r.check('#8994 a fresh street opens on the ladder\'s first rung',
        gs.nextExtra === CFG.firstExtra, `nextExtra=${gs.nextExtra}`)
    // the law itself: a take that crosses the rung buys a life and rings its voice
    gs.billy.inv = 400 // the wait is the test's own — no stray blow may shadow the law
    gs.score = gs.nextExtra - 10
    const ev = []
    const before = gs.score
    gs.enemies.push(mk('williams', gs.billy.x + 14, gs.billy.y, { hp: 1, rest: { id: 8100 + gs.tick } }))
    for (let i = 0; i < 60 && gs.score === before; i++) { step(gs, { b: i % 3 === 0 }); ev.push(...gs.events); gs.events.length = 0 }
    r.check('#8994 the take that crosses 30,000 buys a life',
        gs.billy.lives === CFG.lives + 1 && gs.nextExtra === CFG.firstExtra + CFG.extraEvery,
        `lives=${gs.billy.lives} nextExtra=${gs.nextExtra}`)
    r.check('#8994 the ladder rings its own voice — the 1UP cue rides the take',
        ev.includes('life'), `events=${[...new Set(ev)].join(',')}`)
    // no second paying on the same rung — the ladder climbs once per crossing
    const lives2 = gs.billy.lives
    const ev2 = []
    const before2 = gs.score
    gs.enemies.push(mk('williams', gs.billy.x + 14, gs.billy.y, { hp: 1, rest: { id: 8200 + gs.tick } }))
    for (let i = 0; i < 60 && gs.score === before2; i++) { step(gs, { b: i % 3 === 0 }); ev2.push(...gs.events); gs.events.length = 0 }
    r.check('#8994 the rung pays once — the next take below 90,000 buys nothing',
        gs.billy.lives === lives2 && !ev2.includes('life') && gs.nextExtra === CFG.firstExtra + CFG.extraEvery,
        `lives=${gs.billy.lives} nextExtra=${gs.nextExtra}`)
    // the catch-up: one huge payout across two rungs buys both — the while loop
    gs.score = CFG.firstExtra + 2 * CFG.extraEvery - 10   // 149,990 — under the 150,000 rung, over the 90,000 one
    const lives3 = gs.billy.lives
    const before3 = gs.score
    gs.enemies.push(mk('williams', gs.billy.x + 14, gs.billy.y, { hp: 1, rest: { id: 8300 + gs.tick } }))
    for (let i = 0; i < 60 && gs.score === before3; i++) { step(gs, { b: i % 3 === 0 }); gs.events.length = 0 }
    r.check('#8994 a payout across two rungs buys both lives — the ladder never skips',
        gs.billy.lives === lives3 + 2 && gs.nextExtra === CFG.firstExtra + 3 * CFG.extraEvery,
        `lives=${gs.billy.lives} nextExtra=${gs.nextExtra}`)
}

{ // #8994 gap 2: the ladder's rung is sim truth — it rides the hash
    const a = makeGame(9)
    const b = makeGame(9)
    b.nextExtra = a.nextExtra + CFG.extraEvery
    r.check('#8994 the ladder\'s rung rides the hash — two boards at one score differ in what comes next',
        stateHash(a) !== stateHash(b), `${stateHash(a)} vs ${stateHash(b)}`)
}

{ // #8994 gap 2: a spent seat pays no life — the second wind and the continue refill it
    const gs = makeGame(9, { coop: true })
    gs.jimmy.out = true
    gs.billy.inv = 400
    gs.score = gs.nextExtra - 10
    const before = gs.score
    gs.enemies.push(mk('williams', gs.billy.x + 14, gs.billy.y, { hp: 1, rest: { id: 8400 + gs.tick } }))
    for (let i = 0; i < 60 && gs.score === before; i++) { step(gs, { b: i % 3 === 0 }); gs.events.length = 0 }
    r.check('#8994 the award lands on the standing seat only — the out seat keeps its spent bank',
        gs.billy.lives === CFG.lives + 1 && gs.jimmy.lives === CFG.lives,
        `billy=${gs.billy.lives} jimmy=${gs.jimmy.lives}`)
}

{ // #8994 gap 3: seats already paying for a fall eat no powder — hitSeat's
  // own gates hold, and the depth law holds for seats too
    const gs = makeGame(3, { coop: true })
    gs.billy.state = 'down'; gs.billy.stateT = 0; gs.billy.knock = 0 // mid-fall — the seat that is already paying
    gs.jimmy.inv = 30 // flickering — the i-frame gate
    gs.projectiles.push({ id: 7002, x: gs.billy.x, y: gs.billy.y, vx: 0, spin: 0, side: 'billy', kind: 'dynamite', fuse: 0 })
    step(gs, {})
    r.check('#8994 the down seat and the flickering seat eat no powder — the gates hold',
        gs.billy.lives === CFG.lives && gs.jimmy.lives === CFG.lives &&
        gs.jimmy.hp === CFG.gaugeUnits,
        `billy=${gs.billy.lives} jimmy=${gs.jimmy.lives} hp=${gs.jimmy.hp}`)
    // and a seat off the blast's radius eats nothing — the depth law, for seats
    const gs2 = makeGame(3)
    gs2.billy.inv = 0
    gs2.projectiles.push({ id: 7003, x: gs2.billy.x + CFG.dynamite.blast + 20, y: gs2.billy.y, vx: 0, spin: 0, side: 'billy', kind: 'dynamite', fuse: 0 })
    step(gs2, {})
    r.check('#8994 a seat outside the radius eats no powder — the depth law holds',
        gs2.billy.hp === CFG.gaugeUnits && gs2.billy.lives === CFG.lives,
        `hp=${gs2.billy.hp} lives=${gs2.billy.lives}`)
}

{ // #7364 the cabinet's second chance: a spent CONTINUE re-opens the stage
    const gs = makeGame(5)
    gs.score = 4321
    gs.billy.inv = 0
    gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    for (let k = 0; k < 3; k++) {
        gs.enemies.push(mk('williams', gs.billy.x + 10, gs.billy.y, { state: 'attack', stateT: 1, attackCooldown: 0 }))
        for (let i = 0; i < 8; i++) { step(gs, {}); gs.events.length = 0 }
        gs.billy.state = 'idle'; gs.billy.stateT = 0; gs.billy.knock = 0 // #8969: remounted — the next hit is earned from the feet
        gs.billy.inv = 0
        gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    }
    r.check('#7364: the last life ends the run before the credit is spent', gs.mode === 'gameover', `mode=${gs.mode}`)
    continueRun(gs)
    r.check('#7364: the credit re-opens the street — bank full, score carried, field swept',
        gs.mode === 'play' && gs.billy.lives === CFG.lives && gs.score === 4321 &&
        gs.enemies.length === 0 && gs.waveIdx === 0 && gs.billy.out === false &&
        gs.billy.state === 'idle' && gs.billy.inv > 0,
        `mode=${gs.mode} lives=${gs.billy.lives} score=${gs.score} enemies=${gs.enemies.length} wave=${gs.waveIdx} out=${gs.billy.out} state=${gs.billy.state}`)
    const g2 = makeGame(6)
    enterStage4(g2)
    g2.score = 999
    g2.billy.inv = 0
    for (let k = 0; k < 3; k++) {
        g2.enemies.push(mk('williams', g2.billy.x + 10, g2.billy.y, { state: 'attack', stateT: 1, attackCooldown: 0 }))
        for (let i = 0; i < 8; i++) { step(g2, {}); g2.events.length = 0 }
        g2.billy.inv = 0
    }
    continueRun(g2)
    r.check('#7364: the yard re-opens where you fell — stage kept, Marian tied again',
        g2.mode === 'play' && g2.stage === 4 && g2.score === 999 &&
        !!g2.marian && g2.marian.freed === false && g2.bannerKind === 'stage4',
        `mode=${g2.mode} stage=${g2.stage} score=${g2.score} marian=${g2.marian ? g2.marian.freed : 'none'} banner=${g2.bannerKind}`)
    // #7365: the credit re-opens the SITE where you fell too — stage kept,
    // banner re-hung, and no Marian on the scaffolding to re-tie
    const g3 = makeGame(7)
    enterStage2(g3)
    g3.billy.lives = 0; g3.mode = 'gameover'
    continueRun(g3)
    r.check('#7364: the credit re-opens the site too — stage kept, banner re-hung, no Marian',
        g3.mode === 'play' && g3.stage === 2 && g3.billy.lives === CFG.lives &&
        g3.bannerKind === 'stage2' && !g3.marian,
        `mode=${g3.mode} stage=${g3.stage} banner=${g3.bannerKind} marian=${g3.marian ? 'present' : 'none'}`)
}

{ // kick knockdown + get-up i-frames
    const gs = makeGame(4)
    const e = mk('williams', gs.billy.x + 14, gs.billy.y)
    gs.enemies.push(e)
    step(gs, { b: true }); gs.events.length = 0
    for (let i = 0; i < 12; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('kick knocks a Williams flat (2 dmg + down)', e.hp === 2 && e.state === 'down', `hp=${e.hp} state=${e.state}`)
    for (let i = 0; i < 44; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('downed goons get up with merciful i-frames', e.state === 'getup' && e.inv > 0, `state=${e.state} inv=${e.inv}`)
}

{ // the spin back-heel: ONLY when surrounded
    const gs = makeGame(5)
    const e1 = mk('williams', gs.billy.x + 12, gs.billy.y)
    gs.enemies.push(e1)
    step(gs, { b: true }); gs.events.length = 0
    r.check('one goon, one kick — the spin does NOT trigger at a single man', gs.billy.state !== 'spin' || gs.billy.stateT < 26, `state=${gs.billy.state}`)
    const gs2 = makeGame(5)
    const a1 = mk('williams', gs2.billy.x + 12, gs2.billy.y)
    const a2 = mk('williams', gs2.billy.x - 12, gs2.billy.y)
    gs2.enemies.push(a1, a2)
    step(gs2, { b: true }); gs2.events.length = 0
    r.check('two men close, a swing asked for => the SPIN BACK-HEEL', gs2.billy.state === 'spin', `state=${gs2.billy.state}`)
    const hp0 = a1.hp + a2.hp
    for (let i = 0; i < 20; i++) { step(gs2, {}); gs2.events.length = 0 }
    r.check('the back-heel sweeps BOTH sides', a1.hp + a2.hp < hp0 && (a1.state === 'down' || a1.state === 'dying') && (a2.state === 'down' || a2.state === 'dying'), `hp ${hp0} -> ${a1.hp + a2.hp}`)
}

{ // stomp a downed man
    const gs = makeGame(6)
    const e = mk('williams', gs.billy.x + 14, gs.billy.y, { state: 'down', stateT: 10 })
    gs.enemies.push(e)
    step(gs, { b: true }); gs.events.length = 0
    for (let i = 0; i < 12; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('kick a downed goon in the ribs and he takes it (stomp)', e.hp < 4, `hp=${e.hp}`)
}

{ // grab + mash free, and the timeout knee
    const gs = makeGame(8)
    gs.billy.inv = 0
    gs.enemies.push(mk('amon', gs.billy.x + 12, gs.billy.y, { attackCooldown: 0 }))
    let grabbed = false
    for (let i = 0; i < 4 && !grabbed; i++) { step(gs, {}); gs.events.length = 0; grabbed = gs.billy.state === 'grabbed' }
    r.check('an Amon can catch you at arm\'s length (the grab is real)', grabbed, `state=${gs.billy.state}`)
    for (let i = 0; i < 24 && gs.billy.state === 'grabbed'; i++) { step(gs, { b: i % 2 === 0 }); gs.events.length = 0 }
    r.check('mash KICK three times and you break his hold', gs.billy.state !== 'grabbed' && gs.billy.lives === 3, `state=${gs.billy.state} lives=${gs.billy.lives}`)
    gs.billy.inv = 0
    gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    gs.enemies.push(mk('amon', gs.billy.x + 12, gs.billy.y, { attackCooldown: 0 }))
    for (let i = 0; i < 60; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('fail the mash and the knee lands — a life gone', gs.billy.lives === 2, `lives=${gs.billy.lives}`)
}

{ // #10070: the timeout's release law — survive the knee, the grip ends too
    const gs = makeGame(8)
    gs.billy.inv = 0
    // hp stays at its natural 4: the knee costs seatGrab (2), so the seat
    // SURVIVES — the leak's prey. The lethal variant above only ever released
    // the holder by the death path (#2851); this is the other sentence.
    gs.enemies.push(mk('amon', gs.billy.x + 12, gs.billy.y, { attackCooldown: 0 }))
    let grabbed = false
    for (let i = 0; i < 90 && !grabbed; i++) { step(gs, {}); gs.events.length = 0; grabbed = gs.billy.state === 'grabbed' }
    r.check('#10070: the hold is set for the release law (setup)', grabbed, `state=${gs.billy.state}`)
    let released = false
    for (let i = 0; i < 120 && !released; i++) { step(gs, {}); gs.events.length = 0; released = gs.billy.state !== 'grabbed' }
    // The frozen grip was a soft-lock: 'grab' has no exit of its own (the AI
    // reads 'walk'), so the leaked thug drifted with the seat forever — behind
    // a masher's face where the whiffs could never reach, the wave never
    // clearing. Survive the knee and he must reel off, fightable again.
    r.check('#10070: survive the timeout knee and the holder reels off — no frozen grip',
        released && gs.billy.lives === 3 && !gs.enemies.some((e) => e.state === 'grab'),
        `billy=${gs.billy.state} lives=${gs.billy.lives} enemies=[${gs.enemies.map((e) => e.kind + ':' + e.state).join(',')}]`)
}

{ // crowd law: never three attacking at once
    const gs = makeGame(9)
    let maxAttackers = 0
    for (let i = 0; i < 1500; i++) {
        step(gs, autopilot(gs))
        gs.events.length = 0
        maxAttackers = Math.max(maxAttackers, gs.enemies.filter((e) => e.state === 'attack' || e.state === 'windup').length)
        if (gs.mode !== 'play') break
    }
    r.check('crowd law: the goons take turns — never three mid-swing at once', maxAttackers <= 2, `max concurrent attackers=${maxAttackers}`)
}

{ // #11256: the crowd queue forms a ROW, not a pile — the back row hangs a slot behind
    const gs = makeGame(9)
    for (let i = 0; i < 5; i++) {
        const e = spawnEnemy(gs, 'williams', 'right')
        // a spread column on the dragon's own lane — the accumulated-crowd case
        // the queue law exists for (waves pile up as the dragon walks on)
        e.x = 60 + i * 30; e.y = gs.billy.y; e.state = 'walk'; e.stateT = 0
    }
    for (let i = 0; i < 240; i++) { step(gs, {}); gs.events.length = 0 }
    const xs = gs.enemies.filter((e) => e.state !== 'dying').map((e) => e.x).sort((a, b) => a - b)
    let minGap = Infinity
    for (let i = 1; i < xs.length; i++) minGap = Math.min(minGap, xs[i] - xs[i - 1])
    // the old 26px-ring law read slot 0 for every thug beyond the ring and
    // collapsed the column to a single sprite (min gap ~0); the queue law
    // spaces a five-man column ~14px a slot (measured 13.2). A pile is the red.
    r.check('#11256: the back row queues a slot at a time — no blob of overlapping thugs',
        xs.length < 2 || minGap >= 8, `living=${xs.length} min pairwise x-gap=${minGap === Infinity ? 'n/a' : minGap.toFixed(1)}`)
}

{ // waves, the locked camera, and the stage clear loop
    const gs = makeGame(10)
    let sawLock = false
    let clearedMode = ''
    while (gs.tick < 20000) {
        step(gs, autopilot(gs))
        gs.events.length = 0
        if (gs.camLock) sawLock = true
        if (gs.mode === 'clear') { clearedMode = 'clear'; break }
        if (gs.mode === 'gameover') { clearedMode = 'gameover'; break }
    }
    r.check('the street locks while a wave lives (you fight where you were caught)', sawLock, `camLock seen=${sawLock}`)
    r.check('the stage is CLEARED, banner and all', clearedMode === 'clear', `mode=${clearedMode}`)
    r.check('and the road runs on: clearing Walnuts Street opens the building site (score carried)', (() => {
        for (let i = 0; i < 200 && gs.mode !== 'play'; i++) step(gs, autopilot(gs))
        return gs.mode === 'play' && gs.stage === 2 && gs.waveIdx === 0 && gs.score > 0 && !gs.cleared
    })(), `mode=${gs.mode} stage=${gs.stage} wave=${gs.waveIdx} score=${gs.score}`)
}

{ // #7354/#11122 — the street's closer: the strongman walks in alone, announced,
    // held, lethal on his lane only, and his fall closes the street like any wave's.
    // #11139 item 3: the arcade's "flank of goons" arrives as its OWN wave body
    // just short of the duel — additive by law, never a body around the closer.
    r.check('#11139 item 3: the closer\'s flank walks as an ADDITIONAL wave just short of the duel — a pair of goons, left and right',
        WAVES.length === 5 && WAVES[3].spawns.length === 2 &&
        WAVES[3].spawns[0].kind === 'williams' && WAVES[3].spawns[1].kind === 'williams' &&
        WAVES[3].spawns[0].side === 'left' && WAVES[3].spawns[1].side === 'right' &&
        WAVES[3].triggerX < WAVES[4].triggerX,
        `waves=${WAVES.length} flank=${JSON.stringify(WAVES[3] && WAVES[3].spawns)} triggerX=${WAVES[3] && WAVES[3].triggerX}`)
    r.check('the street carries five waves and the fifth is BOLO, ALONE — no stick, the cabinet\'s Mission-1 boss',
        WAVES.length === 5 && WAVES[4].spawns.length === 1 && WAVES[4].spawns[0].kind === 'bolo' && WAVES[4].spawns[0].stick === undefined,
        `waves=${WAVES.length} last=${JSON.stringify((WAVES[4] || {}).spawns)}`)
    const gs = makeGame(7354)
    gs.waveIdx = 4; gs.waveActive = false; gs.billy.x = 740; gs.billy.y = 170
    step(gs, {}); gs.events.length = 0
    const bolo = gs.enemies.find((e) => e.kind === 'bolo')
    r.check('walking past the fifth trigger sends BOLO in, announced like any closer',
        !!bolo && gs.duelIntro > 0 && !bolo.hasStick, `bolo=${!!bolo} stick=${bolo && bolo.hasStick} intro=${gs.duelIntro}`)
    // the announcement hold: he marches IN, then holds his pose at the frame
    // edge while the banner names him — nothing else until the announce is done
    for (let i = 0; i < 300 && bolo.state === 'enter'; i++) { step(gs, {}); gs.events.length = 0 }
    const hx = bolo.x
    for (let i = 0; i < 12; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('BOLO holds his pose while the banner names him',
        Math.abs(bolo.x - hx) <= 1 && gs.duelIntro > 0, `dx=${(bolo.x - hx).toFixed(1)} intro=${gs.duelIntro}`)
    // and then the duel: his windup resolves to the fist, the giant's hand —
    // no stick on this street's closer
    let winded = null
    for (let i = 0; i < 600 && !winded; i++) { step(gs, {}); gs.events.length = 0; if (bolo.state === 'windup') winded = bolo.atkKind }
    r.check('BOLO winds up with the fist, like the strongmen of his family', winded === 'punch', `atkKind=${winded}`)
    // #11122 the find itself: "moves much like Abobo but is slightly stronger"
    // (arcadequartermaster's stage guide) — heavier than the fat man, and it
    // shows in the knockback table AND in the HP the player has to chew through
    r.check('#11122 BOLO is the strongest strongman on the shelf — heavier than the fat man, more HP, more score',
        CFG.knock.mass.bolo > CFG.knock.mass.abobo && ENEMY_DEF.bolo.hp > ENEMY_DEF.abobo.hp && ENEMY_DEF.bolo.score > ENEMY_DEF.abobo.score,
        `mass ${CFG.knock.mass.bolo} vs ${CFG.knock.mass.abobo} · hp ${ENEMY_DEF.bolo.hp} vs ${ENEMY_DEF.abobo.hp} · score ${ENEMY_DEF.bolo.score}`)
    // the giant-family laws are his: the grip is the family's tool (#7775) —
    // BOLO's hands find an empty seat exactly like the fat man's
    const gsG = makeGame(11122)
    gsG.billy.inv = 0
    gsG.enemies.push(mk('bolo', gsG.billy.x + 12, gsG.billy.y, { attackCooldown: 0 }))
    let grabbed = false
    for (let i = 0; i < 30 && !grabbed; i++) { step(gsG, {}); gsG.events.length = 0; grabbed = gsG.billy.state === 'grabbed' }
    r.check('#11122 BOLO works the grip like the rest of the giant family — the hold is his too',
        grabbed, `state=${gsG.billy.state}`)
    // the depth law still decides: a punch swung from another lane whooses past
    const gs2 = makeGame(7355)
    gs2.billy.y = 170; gs2.billy.inv = 0
    const c2 = mk('bolo', gs2.billy.x + 14, gs2.billy.y + 20, { hp: 16, state: 'windup', stateT: 2, atkKind: 'punch', attackCooldown: 9999 })
    gs2.enemies.push(c2)
    for (let i = 0; i < 16; i++) { step(gs2, {}); gs2.events.length = 0 }
    r.check('depth still decides: the fist of BOLO whooses past a lane he is not on',
        gs2.billy.lives === 3 && gs2.billy.state !== 'dying', `lives=${gs2.billy.lives} state=${gs2.billy.state}`)
    // his fall closes the street: wave five falls, the banner answers
    const gs3 = makeGame(7356)
    gs3.waveIdx = 4; gs3.waveActive = false; gs3.billy.x = 740; gs3.billy.y = 170
    step(gs3, {}); gs3.events.length = 0
    const c3 = gs3.enemies.find((e) => e.kind === 'bolo')
    c3.state = 'dying'; c3.stateT = 0
    for (let i = 0; i < 80 && gs3.mode === 'play'; i++) { step(gs3, {}); gs3.events.length = 0 }
    r.check('the fall of BOLO clears Walnuts Street to the STAGE CLEAR banner',
        gs3.mode === 'clear' && gs3.bannerKind === 'stage1' && gs3.waveIdx === 5, `mode=${gs3.mode} banner=${gs3.bannerKind} wave=${gs3.waveIdx}`)
    // the boss tell: the HUD counts a living boss's points on its third row
    const artSrc = readFileSync(new URL('../src/games/DoubleDragon/art.js', import.meta.url), 'utf8')
    r.check('the boss tell counts a living boss on the third HUD row, from his own HP',
        /label\(ctx, 'BOSS', 108, 34/.test(artSrc) && /ENEMY_DEF\[boss\.kind\]\.hp/.test(artSrc), 'tell row pinned')
}

// #11139 item 1: the giant-family rag-doll toss — abobo/bolo/mibobo throw a
// grounded man across the floor. ADDITIVE to the settled grip flow: a
// telegraphed wind-up, a release that leaves the man airborne, a long cool
// between tosses. These fixtures pin tossCool: 0 (mk()'s 1e9 default keeps
// every old fixture out of this law) and stand 20 px off — inside the toss's
// 26 px reach, outside grab's 15 px grip, so the toss is the only move that
// can answer an opening like this.
const tossRig = (kind, seed) => {
    const gs = makeGame(seed)
    gs.billy.inv = 0                      // the spawn's mercy flicker would gate the toss out
    const e = mk(kind, gs.billy.x + 20, gs.billy.y, { attackCooldown: 0, tossCool: 0 })
    gs.enemies.push(e)
    return { gs, e }
}
{ // the main scenario: one scripted toss, read tick by tick
    const { gs, e } = tossRig('abobo', 11)
    let windup = -1, tossEv = -1, release = -1, land = -1, thud = false
    const x0 = gs.billy.x
    let hp0 = gs.billy.hp, vx0 = 0, rose = false
    for (let i = 0; i < 90 && land < 0; i++) {
        step(gs, {})
        if (gs.events.includes('tosswind')) windup = i
        if (gs.events.includes('toss')) tossEv = i
        if (release >= 0 && gs.events.includes('thud_heavy')) thud = true
        gs.events.length = 0
        if (gs.billy.state === 'tossed') {
            if (release < 0) { release = i; vx0 = gs.billy.vx; hp0 = gs.billy.hp }
            if (gs.billy.z > 0.01) rose = true
        }
        if (release >= 0 && gs.billy.state !== 'tossed' && land < 0) { land = i }
    }
    r.check('toss: the giant telegraphs before it throws',
        windup === 0, `tosswind@${windup} (want 0 — the opening's very first tick)`)
    r.check('toss: the wind-up runs its full 26 ticks before the release',
        tossEv === 26 && release === 27, `toss@${tossEv} release@${release} (want 26 / 27)`)
    r.check('toss: the man leaves the ground and flies',
        rose && vx0 !== 0 && gs.billy.x < x0, `rose=${rose} vx0=${vx0} x=${gs.billy.x} vs ${x0}`)
    r.check('toss: the landing hurts and thuds — not a grab',
        land >= 0 && thud && gs.billy.hp === hp0 - 2 && gs.billy.state !== 'grabbed',
        `land@${land} thud=${thud} hp=${gs.billy.hp} state=${gs.billy.state}`)
    const tumbleStart = gs.billy.state
    r.check('toss: the floor claims the sprawl',
        tumbleStart === 'tumble', `post-land state=${tumbleStart} (want tumble)`)
    for (let i = 0; i < 40; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('toss: the tumble recovers to feet',
        gs.billy.state === 'idle', `after-40 state=${gs.billy.state}`)
    r.check('toss: a full 240-tick cool guards the next throw',
        e.tossCool > 0 && e.tossCool <= 240, `tossCool=${e.tossCool}`)
    // the cool is the ONLY thing holding the next throw: park the giant at
    // adx 24 — inside the toss's 26, past the punch's 20 and the charge's 40 —
    // with attackCooldown free. While the cool is armed, nothing comes.
    e.state = 'walk'; e.stateT = 0; e.face = -1
    e.attackCooldown = 0
    let lock = true
    for (let i = 0; i < 40; i++) {
        e.x = gs.billy.x + 24; e.y = gs.billy.y
        step(gs, {})
        if (gs.events.includes('tosswind')) lock = false
        gs.events.length = 0
    }
    r.check('toss: the cool alone holds the giant — no throw while armed',
        lock, 'tosswind fired while tossCool was still armed')
    e.tossCool = 0                            // re-opened by hand; same stance, same range
    let reToss = false
    for (let i = 0; i < 20; i++) {
        e.x = gs.billy.x + 24; e.y = gs.billy.y
        step(gs, {})
        if (gs.events.includes('tosswind')) reToss = true
        gs.events.length = 0
    }
    r.check('toss: a re-opened cool lets the giant throw again',
        reToss, 'no second toswing in 20 ticks with tossCool pinned 0')
}

{ // #11139 item 1: the toss's aborts, gates, and family coverage
    // a jump mid-windup empties the arms — the toss commits to a grounded man
    const { gs: gA, e: eA } = tossRig('abobo', 21)
    let sawWind = false, aborted = false
    for (let i = 0; i < 40; i++) {
        step(gA, {})
        if (gA.events.includes('tosswind')) { sawWind = true; gA.billy.z = 2; gA.events.length = 0; continue }
        if (sawWind) { aborted = eA.state !== 'tosswind'; break }
        gA.events.length = 0
    }
    r.check('toss: a jump mid-windup empties the arms',
        sawWind && aborted && gA.billy.state !== 'tossed' && gA.billy.hp === 5,
        `saw=${sawWind} aborted=${aborted} state=${gA.billy.state} hp=${gA.billy.hp}`)
    // stepping off the lane mid-windup does the same — the depth abort
    const { gs: gB, e: eB } = tossRig('abobo', 22)
    sawWind = false; aborted = false
    for (let i = 0; i < 40; i++) {
        step(gB, {})
        if (gB.events.includes('tosswind')) { sawWind = true; gB.billy.y += 12; gB.events.length = 0; continue }
        if (sawWind) { aborted = eB.state !== 'tosswind'; break }
        gB.events.length = 0
    }
    r.check('toss: stepping off the lane mid-windup empties the arms',
        sawWind && aborted && gB.billy.state !== 'tossed' && gB.billy.hp === 5,
        `saw=${sawWind} aborted=${aborted} state=${gB.billy.state} hp=${gB.billy.hp}`)
    // mercy i-frames gate the throw out; the flicker's end reopens it. The
    // giant is parked at adx 24 — past the punch's 20 — so the cool and the
    // i-frame are the only things that can hold him.
    const { gs: gC, e: eC } = tossRig('abobo', 23)
    gC.billy.inv = 100
    let wind = false
    for (let i = 0; i < 40; i++) {
        eC.x = gC.billy.x + 24; eC.y = gC.billy.y
        step(gC, {})
        if (gC.events.includes('tosswind')) wind = true
        gC.events.length = 0
    }
    r.check('toss: mercy i-frames gate the throw out', !wind, 'tosswind fired through inv')
    gC.billy.inv = 0
    let reopened = false
    for (let i = 0; i < 10; i++) {
        eC.x = gC.billy.x + 24; eC.y = gC.billy.y
        step(gC, {})
        if (gC.events.includes('tosswind')) reopened = true
        gC.events.length = 0
    }
    r.check('toss: the flicker ends and the giant throws', reopened, 'no toswing after inv cleared')
    // the small fry never throw — the toss is the giant family's alone
    const { gs: gD } = tossRig('williams', 24)
    wind = false
    for (let i = 0; i < 40; i++) {
        step(gD, {})
        if (gD.events.includes('tosswind')) wind = true
        gD.events.length = 0
    }
    r.check("toss: the small fry never throw — the toss is the giants' alone",
        !wind, 'a williams wound up a toss')
    // and the whole family answers: bolo and mibobo wind up on the same opening
    for (const kind of ['bolo', 'mibobo']) {
        const { gs: gF } = tossRig(kind, 25)
        let fired = false
        for (let i = 0; i < 5; i++) {
            step(gF, {})
            if (gF.events.includes('tosswind')) fired = true
            gF.events.length = 0
        }
        r.check(`toss: ${kind} winds up on the same opening`, fired, `no toswing from ${kind}`)
    }
}

{ // #11139 item 1: the cool's arithmetic and the toss's determinism
    // the back-walk sets the clocks exactly at the transition: 240 of cool,
    // 90 of attack — and nothing decrements them while the back runs
    const { gs, e } = tossRig('abobo', 31)
    let released = false, pinned = false, coolAt = -1, atkAt = -1
    for (let i = 0; i < 80; i++) {
        step(gs, {})
        if (gs.events.includes('toss')) released = true
        if (released && e.state === 'back' && !pinned) {
            pinned = true; coolAt = e.tossCool; atkAt = e.attackCooldown
        }
        gs.events.length = 0
        if (pinned) break
    }
    r.check('toss: the recovery sets the clocks exactly — 240 cool, 90 attack',
        pinned && coolAt === 240 && atkAt === 90, `cool=${coolAt} atk=${atkAt}`)
    // determinism law: two identical rigs, one pad stream, hash-for-hash
    const da = tossRig('abobo', 32)
    const db = tossRig('abobo', 32)
    let same = true
    for (let i = 0; i < 160; i++) {
        step(da.gs, {}); step(db.gs, {})
        da.gs.events.length = 0; db.gs.events.length = 0
        if (stateHash(da.gs) !== stateHash(db.gs)) same = false
    }
    r.check('toss: the rag-doll toss replays hash-for-hash',
        same && stateHash(da.gs) === stateHash(db.gs), `${stateHash(da.gs)} vs ${stateHash(db.gs)}`)
}

{ // the stick: pickup, double reach, lost on death
    const gs = makeGame(11)
    gs.pickups.push({ x: gs.billy.x + 6, y: gs.billy.y, kind: 'stick', bob: 0 })
    step(gs, {}); gs.events.length = 0
    r.check('the stick is in your hand now', gs.billy.weapon === 'stick', `weapon=${gs.billy.weapon}`)
    const e = mk('williams', gs.billy.x + 24, gs.billy.y) // beyond an empty-handed jab
    gs.enemies.push(e)
    step(gs, { b: true }); gs.events.length = 0
    for (let i = 0; i < 12; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('the stick reaches and hits hard', e.hp < 4, `hp=${e.hp} at x+24`)
    gs.billy.inv = 0
    gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    gs.enemies.push(mk('williams', gs.billy.x + 10, gs.billy.y, { state: 'attack', stateT: 1 }))
    for (let i = 0; i < 8; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('the stick dies with you', gs.billy.lives === 2 && gs.billy.weapon === null, `lives=${gs.billy.lives} weapon=${gs.billy.weapon}`)
}

{ // S2 — the knife: pickup, throw, kill, and the steel comes back (#2807)
    const gs = makeGame(20)
    gs.pickups.push({ x: gs.billy.x + 5, y: gs.billy.y, kind: 'knife', bob: 0 })
    step(gs, {}); gs.events.length = 0
    r.check('knife: the steel is in your hand', gs.billy.weapon === 'knife', `weapon=${gs.billy.weapon}`)
    const e = mk('williams', gs.billy.x + 90, gs.billy.y, { attackCooldown: 999 })
    gs.enemies.push(e)
    step(gs, { punch: true }); gs.events.length = 0
    r.check('knife: PUNCH throws it — the hand empties, the blade flies',
        gs.billy.state === 'throw' && gs.billy.weapon === null, `state=${gs.billy.state} weapon=${gs.billy.weapon}`)
    let sawBlade = false
    let killed = false
    let reborn = false
    for (let i = 0; i < 80; i++) {
        step(gs, {}); gs.events.length = 0
        if (gs.projectiles.length > 0) sawBlade = true
        if (e.state === 'dying') killed = true
        if (gs.pickups.some((p) => p.kind === 'knife')) reborn = true
    }
    r.check('knife: a thrown blade flat-kills a Williams (4 dmg)', sawBlade && killed, `flew=${sawBlade} dead=${killed}`)
    r.check('knife: reusable steel — the knife lands back on the street', reborn, `pickups=${gs.pickups.map((p) => p.kind).join(',')}`)
}

{ // #7188 item 4 — the seat-specific throw: the delivery beats are pinned to
    // the sim's throw clock and the seat (paint law — the hash never moves)
    r.check('throw beat: the cock beats back before the release tick',
        throwBeat('throw', 0, 'billy') === 'throwwind' && throwBeat('throw', 3, 'jimmy') === 'throwwind',
        `b0=${throwBeat('throw', 0, 'billy')} j3=${throwBeat('throw', 3, 'jimmy')}`)
    r.check('throw beat: the blue seat overhands it heavy',
        throwBeat('throw', 4, 'billy') === 'throw' && throwBeat('throw', 13, 'billy') === 'throw',
        `t4=${throwBeat('throw', 4, 'billy')} t13=${throwBeat('throw', 13, 'billy')}`)
    r.check('throw beat: the red seat flicks it flat',
        throwBeat('throw', 4, 'jimmy') === 'throwb' && throwBeat('throw', 13, 'jimmy') === 'throwb',
        `t4=${throwBeat('throw', 4, 'jimmy')} t13=${throwBeat('throw', 13, 'jimmy')}`)
    r.check('throw beat: nothing outside the throw state',
        throwBeat('idle', 0, 'billy') === null && throwBeat('punch', 2, 'jimmy') === null,
        `idle=${throwBeat('idle', 0, 'billy')} punch=${throwBeat('punch', 2, 'jimmy')}`)
    // and the beats ride the live sim clock — the same knife the S2 block throws
    const gs = makeGame(24)
    gs.billy.weapon = 'knife'
    gs.enemies.length = 0; gs.billy.inv = 60
    step(gs, { punch: true }); gs.events.length = 0
    r.check('throw beat: the live cock beats back — state throw, beat throwwind',
        gs.billy.state === 'throw' && throwBeat(gs.billy.state, gs.billy.stateT, gs.billy.tag) === 'throwwind',
        `state=${gs.billy.state} stateT=${gs.billy.stateT}`)
    for (let i = 0; i < 4; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('throw beat: the live release — the blue seat is mid-overhand',
        throwBeat(gs.billy.state, gs.billy.stateT, gs.billy.tag) === 'throw',
        `state=${gs.billy.state} stateT=${gs.billy.stateT}`)
}

{ // S2 — the whip: the long lash catches the whole line, and skips the downed
    const gs = makeGame(21)
    gs.billy.weapon = 'whip'
    gs.billy.face = 1
    const a = mk('williams', gs.billy.x + 28, gs.billy.y, { attackCooldown: 999 })
    const c = mk('williams', gs.billy.x + 33, gs.billy.y + 5, { attackCooldown: 999 })
    gs.enemies.push(a, c)
    step(gs, { punch: true }); gs.events.length = 0
    r.check('whip: PUNCH lashes (never throws the coil away)', gs.billy.state === 'whip' && gs.billy.weapon === 'whip', `state=${gs.billy.state} weapon=${gs.billy.weapon}`)
    for (let i = 0; i < 22; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('whip: the sweep catches EVERY standing man out to reach 34', a.hp < 4 && c.hp < 4, `hp ${a.hp}/${c.hp}`)
    const d = mk('williams', gs.billy.x + 28, gs.billy.y, { state: 'down', stateT: 5, attackCooldown: 999 })
    gs.enemies.push(d)
    const dHp = d.hp
    step(gs, { punch: true }); gs.events.length = 0
    for (let i = 0; i < 22; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('whip: a downed man escapes the lash', d.hp === dHp, `hp=${d.hp}`)
}

{ // S2 — barrels: solid, walk-aroundable, breakable, and they carry the steel
    const gs = makeGame(22)
    const bar = gs.barrels.find((q) => q.x === 430)
    gs.camLock = true; gs.camX = 280
    gs.waveIdx = 9; gs.waveActive = false
    gs.billy.x = 400; gs.billy.y = bar.y; gs.billy.face = 1
    // #9291: the wood's own denial is the law — hold the lane (y re-pinned
    // every tick) so the straight press's slip cannot rescue the read.
    for (let i = 0; i < 60; i++) { gs.billy.y = bar.y; step(gs, { right: true }); gs.events.length = 0 }
    r.check('barrel: boots stop at the wood while the lane is held — props are solid, not paint', gs.billy.x <= bar.x - 9.5, `x=${gs.billy.x.toFixed(1)} vs barrel ${bar.x}`)
    let around = false
    for (let i = 0; i < 40 && gs.billy.y > bar.y - 12; i++) { step(gs, { up: true, right: true }); gs.events.length = 0 }
    for (let i = 0; i < 120 && !around; i++) { step(gs, { right: true }); gs.events.length = 0; if (gs.billy.x > bar.x + 11) around = true }
    r.check('barrel: change lanes and the road opens again', around, `x=${gs.billy.x.toFixed(1)}`)
    const scoreBefore = gs.score
    const bar2 = gs.barrels.find((q) => q.x === 250)
    gs.camX = 106
    gs.billy.x = bar2.x - 14; gs.billy.y = bar2.y; gs.billy.face = 1
    // #7775 gap 3 moved the splinter's home: the quiet street's punch is the
    // hoist's grab and the kick the hurl, so target practice no longer feeds
    // the steel wall. The swing loop is state-agnostic — the lash proves it on
    // a quiet street, and the fight's own swing splinters too, at the press
    // (the fight-answers-first pin measures the wood's hp through the swing).
    gs.billy.weapon = 'whip'
    for (let i = 0; i < 100 && gs.barrels.includes(bar2); i++) { step(gs, { punch: i % 30 === 0 }); gs.events.length = 0 }
    r.check('barrel: the lash splinters it (+100)', !gs.barrels.includes(bar2) && gs.score >= scoreBefore + 100, `gone=${!gs.barrels.includes(bar2)} score ${scoreBefore}->${gs.score}`)
    r.check('barrel: and it spits out the steel inside', gs.pickups.some((p) => ['knife', 'whip', 'stick'].includes(p.kind)), `dropped=${gs.pickups.map((p) => p.kind).join(',') || 'nothing'}`)
    r.check('barrel: mid-lane wood never wedges a body — stuckFree keeps the street flowing', gs.billy.x > 0 && gs.barrels.length >= 1, `billy x=${gs.billy.x.toFixed(0)} barrels=${gs.barrels.length}`)
}

{ // #9291 — the straight press walks AROUND the wood: the fighters wear the
  // goons' k-slip law ("real thugs walk AROUND the barrels, they do not lean
  // on them"), and the street's gate no longer waits on a leaning dragon.
    const gs = makeGame(22)
    const bar = gs.barrels.find((q) => q.x === 430)
    gs.camLock = true; gs.camX = 280
    gs.waveIdx = 9; gs.waveActive = false
    gs.billy.x = 400; gs.billy.y = bar.y; gs.billy.face = 1
    let slipped = -1
    for (let i = 0; i < 120; i++) {
        step(gs, { right: true }); gs.events.length = 0
        if (slipped < 0 && Math.abs(gs.billy.y - bar.y) > 4) slipped = i
    }
    r.check('#9291 the held forward slips to an open lane — it never leans on the wood',
        slipped >= 0 && gs.billy.x > bar.x + 11,
        `slip@${slipped} x=${gs.billy.x.toFixed(1)} y=${gs.billy.y.toFixed(1)} vs barrel ${bar.x},${bar.y}`)
    r.check('#9291 the slip stays inside the street band', gs.billy.y >= DEEP_TOP && gs.billy.y <= DEEP_BOT,
        `y=${gs.billy.y.toFixed(1)} band ${DEEP_TOP}..${DEEP_BOT}`)
    // end to end: a held forward walks the street and opens the gate the
    // lean used to hold — the freeze's own measurement (seed 1: frozen at
    // 419 against the 560 trigger, clock deaths on the empty street).
    const g2 = makeGame(7)
    let reached = -1
    for (let i = 0; i < 3000; i++) {
        g2.enemies.length = 0
        step(g2, { right: true }); g2.events.length = 0
        if (g2.billy.x > 560) { reached = i; break }
    }
    r.check('#9291 a held forward reaches the third wave trigger — the lean no longer holds the street',
        reached >= 0, `x=${g2.billy.x.toFixed(1)} @${reached}`)
}

{ // S2 — one weapon in hand; and the stage loop re-arms the street
    const gs = makeGame(23)
    gs.billy.weapon = 'knife'
    gs.pickups.push({ x: gs.billy.x + 4, y: gs.billy.y, kind: 'whip', bob: 0 })
    step(gs, {}); gs.events.length = 0
    r.check('one in hand: walking over a second weapon changes nothing', gs.billy.weapon === 'knife' && gs.pickups.filter((p) => p.kind === 'whip').length === 1, `weapon=${gs.billy.weapon} pickups=${gs.pickups.map((p) => p.kind).join(',')}`)
    const g2 = runFull(10)
    for (let i = 0; i < 300 && !(g2.mode === 'play' && g2.stage === 1); i++) { step(g2, autopilot(g2)); g2.events.length = 0 }
    r.check('the loop re-arms Walnuts Street: barrels refill for the next pass', g2.mode === 'play' && g2.stage === 1 && g2.barrels.length === 3 && g2.barrels.every((q) => q.hp === CFG.barrelHp), `mode=${g2.mode} stage=${g2.stage} barrels=${g2.barrels.map((q) => q.hp).join('/')}`)
}

{ // #8399 scout — the continuation law: the lap counts, the feet ride it,
// the later waves walk a body fuller, and the boss stays ONE named man
    r.check('#8399 the lap table: lap zero is exactly one, each lap adds its step, capped',
        loopSpeedMul({ loop: 0 }) === 1 &&
        Math.abs(loopSpeedMul({ loop: 1 }) - (1 + CFG.loopSpeed.mul)) < 1e-9 &&
        loopSpeedMul({ loop: 99 }) === 1 + CFG.loopSpeed.mul * CFG.loopSpeed.cap,
        `mul(0)=${loopSpeedMul({ loop: 0 })} mul(1)=${loopSpeedMul({ loop: 1 })} mul(99)=${loopSpeedMul({ loop: 99 })}`)
    const f0 = makeGame(31); f0.billy.x = 120; step(f0, {}); f0.events.length = 0
    const f1 = makeGame(31); f1.loop = 1; f1.billy.x = 120; step(f1, {}); f1.events.length = 0
    const w0 = f0.enemies[0], w1 = f1.enemies[0]
    r.check('#8399 the feet are issued at the door: lap zero walks the table exactly, lap one walks the lap',
        f0.enemies.length >= 2 && !!w0 && !!w1 &&
        w0.spd === ENEMY_DEF[w0.kind].speed &&
        Math.abs(w1.spd - ENEMY_DEF[w1.kind].speed * (1 + CFG.loopSpeed.mul)) < 1e-9,
        `lap0 spd=${w0 && w0.spd} vs table ${w0 && ENEMY_DEF[w0.kind].speed} · lap1 spd=${w1 && w1.spd}`)
    const b2 = makeGame(31); b2.loop = 1; b2.waveIdx = 2; b2.billy.x = 600; step(b2, {}); b2.events.length = 0
    const b3 = makeGame(31); b3.loop = 1; b3.waveIdx = 4; b3.billy.x = 760; step(b3, {}); b3.events.length = 0
    r.check('#8399 the later waves walk a body fuller — and the boss wave stays ONE named man',
        b2.enemies.length === WAVES[2].spawns.length + 1 && b3.enemies.length === 1 && b3.enemies[0].kind === 'bolo',
        `wave3=${b2.enemies.length} (table ${WAVES[2].spawns.length}) · boss wave=${b3.enemies.length} (${b3.enemies[0] && b3.enemies[0].kind})`)
    const hA = makeGame(31); const hB = makeGame(31); hB.loop = 1
    r.check('#8399 the lap rides the hash — same pixel, different lap, different future',
        stateHash(hA) !== stateHash(hB), `${stateHash(hA)} vs ${stateHash(hB)}`)
    const lap = runFull(10)
    let finite = lap.loop === 1 && lap.mode === 'play' && lap.stage === 1
    for (let i = 0; i < 900 && finite; i++) {
        step(lap, autopilot(lap)); lap.events.length = 0
        finite = lap.enemies.every((e) => Number.isFinite(e.x) && Number.isFinite(e.y) && Number.isFinite(e.spd))
    }
    r.check('#8399 the second lap opens and walks — the rescue loops, the street re-arms under the new lap, the feet stay finite',
        finite, `loop=${lap.loop} stage=${lap.stage} mode=${lap.mode}`)
}

{ // #2819 S2 polish laws: the blade sticks before it is steel again, the whip
// flashes on the bite tick, and splintered wood clatters its cargo out
    const gs = makeGame(24)
    gs.waveIdx = 9; gs.waveActive = false
    gs.projectiles.push({ id: 900, x: 100, y: 170, vx: CFG.knifeSpeed, spin: 0, side: 'billy' })
    let stuckP = null
    for (let i = 0; i < 400 && !stuckP; i++) {
        step(gs, {}); gs.events.length = 0
        stuckP = gs.pickups.find((p) => p.kind === 'knife' && p.stick > 0) || null
    }
    r.check('polish: landed steel stands in the ground for a beat before it becomes a pickup',
        !!stuckP && stuckP.stick > 0 && stuckP.stick <= CFG.knifeStick, `stick=${stuckP ? stuckP.stick : 'never'}`)
    gs.billy.x = stuckP.x; gs.billy.y = stuckP.y
    // park the camera with him — an unlocked cam drags a man at the stage's
    // edge back onto the visible band (the seated-fixture law, edge edition)
    gs.camLock = true; gs.camX = Math.max(0, stuckP.x - 160)
    step(gs, {}); gs.events.length = 0
    r.check('polish: a blade in the ground cannot be yanked out — the stick beat holds',
        gs.billy.weapon === null && stuckP.stick > 0 && Math.abs(gs.billy.x - stuckP.x) <= 10,
        `weapon=${gs.billy.weapon} stick=${stuckP.stick} gap=${(gs.billy.x - stuckP.x).toFixed(1)}`)
    for (let i = 0; i < 30 && gs.billy.weapon === null; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('polish: when the stick beat ends the steel is yours again',
        gs.billy.weapon === 'knife', `weapon=${gs.billy.weapon} stick=${stuckP.stick}`)

    const g2 = makeGame(25)
    g2.billy.weapon = 'whip'; g2.billy.face = 1
    const w = mk('williams', g2.billy.x + 28, g2.billy.y, { attackCooldown: 999 })
    g2.enemies.push(w)
    let flashed = false
    step(g2, { punch: true }); g2.events.length = 0
    for (let i = 0; i < 28; i++) { step(g2, {}); g2.events.length = 0; if (g2.billy.lash > 0 && w.hp < 4) flashed = true }
    r.check('polish: the whip crack-flashes on the tick it bites', flashed, `lash=${g2.billy.lash} hp=${w.hp}`)

    const g3 = makeGame(26)
    g3.camLock = true; g3.waveIdx = 9; g3.waveActive = false
    const bar = g3.barrels.find((q) => q.x === 250)
    g3.camX = 106
    g3.billy.x = bar.x - 14; g3.billy.y = bar.y; g3.billy.face = 1
    // #7775 gap 3: the quiet street's kick is the hurl now — the break's tells
    // are proven under the lash (the swing loop is state-agnostic)
    g3.billy.weapon = 'whip'
    let dropped = null, clatterAt = 0, fxAt = null
    for (let i = 0; i < 140 && g3.barrels.includes(bar); i++) {
        step(g3, { punch: i % 30 === 0 }); g3.events.length = 0
        if (!fxAt && g3.fx) fxAt = { x: g3.fx.x, y: g3.fx.y }
        if (!dropped) { const d = g3.pickups.find((p) => ['knife', 'whip', 'stick'].includes(p.kind)); if (d) { dropped = d; clatterAt = d.clatter || 0 } }
    }
    r.check('polish: the break tells the shell where the wood went (shard spawn point)',
        !!fxAt && Math.abs(fxAt.x - bar.x) <= 2, `fx=${fxAt ? fxAt.x : 'never'} vs barrel ${bar.x}`)
    r.check('polish: the splintered wood spits its steel with a clatter (bounce)',
        !!dropped && clatterAt >= 10, `dropped=${dropped ? dropped.kind : 'nothing'} clatter@spawn=${clatterAt}`)
}

// ------------------------------------------------- S3 the stage doors ---
{ // the stage doors: the site opens furnished, the factory floor behind it, the hideout behind that
    const gs = runBot(10)
    const carried = gs.score
    const clearedS1 = gs.mode === 'clear' && gs.bannerKind === 'stage1'
    for (let i = 0; i < 200 && gs.mode !== 'play'; i++) { step(gs, autopilot(gs)); gs.events.length = 0 }
    r.check('S3: the site opens when Walnuts Street falls — stage 2, banner, score carried',
        clearedS1 && gs.mode === 'play' && gs.stage === 2 && gs.waveIdx === 0 && gs.score >= carried && gs.bannerKind === 'stage2',
        `s1clear=${clearedS1} mode=${gs.mode} stage=${gs.stage} banner=${gs.bannerKind}`)
    r.check('S3: the site is furnished for the pour — girders and drums solid, no Marian on the scaffolding',
        gs.barrels.length === 3 && gs.barrels.map((q) => q.kind).join(',') === 'girder,drum,girder' && gs.barrels.every((q) => q.hp === CFG.barrelHp) && !gs.marian,
        `props=${gs.barrels.map((q) => q.kind).join(',')} marian=${gs.marian ? 'present' : 'none'}`)
    const g3 = makeGame(11)
    enterStage3(g3)
    r.check('#7526: the factory door opens the floor — stage 3, presses and a drum solid, no Marian on the shift',
        g3.stage === 3 && g3.barrels.length === 3 && g3.barrels.map((q) => q.kind).join(',') === 'press,drum,press' && g3.barrels.every((q) => q.hp === CFG.barrelHp) && !g3.marian && g3.bannerKind === 'stage3',
        `props=${g3.barrels.map((q) => q.kind).join(',')} marian=${g3.marian ? 'present' : 'none'}`)
    const g4 = makeGame(12)
    enterStage4(g4)
    r.check('S3: the hideout door opens the yard — stage 4, crates solid, Marian tied at the end',
        g4.stage === 4 && g4.barrels.length === 3 && g4.barrels.every((q) => q.kind === 'crate' && q.hp === CFG.barrelHp) && !!g4.marian && !g4.marian.freed && g4.bannerKind === 'stage4',
        `props=${g4.barrels.map((q) => q.kind).join(',')} marian=${g4.marian ? (g4.marian.freed ? 'free' : 'tied') : 'none'}`)
}

{ // #7526 the factory floor: the night shift's own rotation, its own closer
    r.check('#7526: VANCE the machinist sits between the site and the street (11 hp, 1350 pts)',
        !!ENEMY_DEF.vance && ENEMY_DEF.vance.hp === 11 && ENEMY_DEF.vance.score === 1350,
        ENEMY_DEF.vance ? `hp=${ENEMY_DEF.vance.hp} score=${ENEMY_DEF.vance.score}` : 'no vance')
    r.check('#7526: the crowd law holds on the floor — two or three a wave, until the closer walks',
        WAVES_FACTORY.length === 4 && WAVES_FACTORY.slice(0, 3).every((w) => w.spawns.length >= 2 && w.spawns.length <= 3),
        `waves=${WAVES_FACTORY.map((w) => w.spawns.length).join('/')}`)
    r.check("#7526: the factory's closer walks in ALONE (#7354) — wave four is VANCE, one man",
        WAVES_FACTORY[3].spawns.length === 1 && WAVES_FACTORY[3].spawns[0].kind === 'vance',
        `last=${WAVES_FACTORY[3].spawns.map((s) => s.kind).join(',')}`)
    const gs = makeGame(71)
    enterStage3(gs)
    gs.waveIdx = 3
    gs.billy.x = 740   // past the last wave's trigger — the floor opens the shift
    gs.billy.inv = CFG.respawnIFrames
    gs.events.length = 0
    step(gs, {})
    r.check('#7526: VANCE announces himself like every stage\'s closer — the cue rides the wave, one man on the floor',
        gs.events.includes('duel') && gs.duelIntro > 0 && gs.enemies.length === 1 && gs.enemies[0].kind === 'vance',
        `cue=${gs.events.includes('duel')} intro=${gs.duelIntro} enemies=${gs.enemies.length}`)
}

{ // #7745 WILLY, THE MACHINE GUN — the arcade's ending battle on the yard
    r.check('#7745: WILLY sits as the yard\'s true closer — wave seven is one man, tougher than any before him (#7775: the yard runs seven deep now)',
        WAVES_S3.length === 7 && WAVES_S3[6].spawns.length === 1 && WAVES_S3[6].spawns[0].kind === 'willy'
        && !!ENEMY_DEF.willy && ENEMY_DEF.willy.hp === 16 && ENEMY_DEF.willy.score === 2000,
        `waves=${WAVES_S3.map((w) => w.spawns.map((s) => s.kind).join('+')).join('/')}`)
    const gs = makeGame(73)
    enterStage4(gs)
    gs.waveIdx = 6
    gs.billy.x = 780   // past the last wave's trigger — the yard opens the leader
    gs.billy.inv = CFG.respawnIFrames
    gs.events.length = 0
    step(gs, {})
    r.check('#7745: the leader announces himself like every closer (#7354) — one man on the yard',
        gs.events.includes('duel') && gs.duelIntro > 0 && gs.enemies.length === 1 && gs.enemies[0].kind === 'willy',
        `cue=${gs.events.includes('duel')} intro=${gs.duelIntro} enemies=${gs.enemies.length}`)
    // the held pose: announced, he marches IN, then holds at the frame edge
    // while the banner names him (#7354's law, the chief's own idiom)
    for (let i = 0; i < 300 && gs.enemies[0].state === 'enter'; i++) { step(gs, {}); gs.events.length = 0 }
    const hx = gs.enemies[0].x
    for (let i = 0; i < 12; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#7745: the announced leader HOLDS his pose — the banner is the read, not a walk-in',
        Math.abs(gs.enemies[0].x - hx) <= 1 && gs.duelIntro > 0,
        `dx=${(gs.enemies[0].x - hx).toFixed(1)} state=${gs.enemies[0].state} intro=${gs.duelIntro}`)

    // the magazine: cock first, then three rounds a beat apart, bullets on the lane
    const g3 = makeGame(74)
    g3.billy.inv = 0
    g3.enemies.push({ id: 971, kind: 'willy', x: g3.billy.x + 120, y: g3.billy.y, face: -1, hp: 16, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 0, attackCooldown: 99999, inv: 0, spinHit: false })
    let sawAim = false, sawBurst = false, shots = 0, maxConcurrent = 0
    for (let i = 0; i < 120; i++) {
        step(g3, {})
        const e = g3.enemies[0]
        if (e && e.state === 'aim') sawAim = true
        if (e && e.state === 'burst') sawBurst = true
        shots += g3.events.filter((ev) => ev === 'willy_shot').length
        maxConcurrent = Math.max(maxConcurrent, g3.projectiles.filter((p) => p.bullet).length)
        g3.events.length = 0
    }
    r.check('#7745: the gunner telegraphs — a cock before the magazine, like any cast',
        sawAim && sawBurst, `aim=${sawAim} burst=${sawBurst}`)
    r.check('#7745: three rounds walk the lane — the volley is three beats, never one wave',
        shots >= 3 && maxConcurrent <= 3 && g3.projectiles.every((p) => !p.bullet || Math.abs(p.vx) > CFG.goonKnife.speed),
        `shots=${shots} concurrent=${maxConcurrent}`)
    r.check('#7745: a round ON the line takes the life it finds — the depth law, bullet edition',
        g3.billy.lives === 2, `lives=${g3.billy.lives}`)
    r.check('#7745: a casing is not steel — the magazine never lands as pickable weapons',
        g3.pickups.every((p) => p.kind === 'rock'), `pickups=${g3.pickups.map((p) => p.kind).join(',') || 'none'} (the street's own rubble only)`)
    // off the lane the rounds walk past
    const g4 = makeGame(75)
    g4.billy.inv = 0
    g4.projectiles.push({ id: 998, x: g4.billy.x - 40, y: g4.billy.y - 20, vx: CFG.willyBullet.speed, spin: 0, side: 'goon', bullet: true })
    for (let i = 0; i < 150 && g4.projectiles.length; i++) { step(g4, {}); g4.events.length = 0 }
    r.check('#7745: a round ten deep whizzes past — the belt axis is the dodge',
        g4.billy.lives === 3 && g4.projectiles.length === 0, `lives=${g4.billy.lives}`)
    // the ropes wait for the leader
    const g5 = makeGame(76)
    enterStage4(g5)
    g5.waveIdx = 5   // #7775: Willy's wave is the yard's LAST now
    g5.enemies.push({ id: 972, kind: 'willy', x: g5.billy.x + 120, y: g5.billy.y, face: -1, hp: 16, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 0, attackCooldown: 99999, inv: 0, spinHit: false })
    const gated = !rescueReady(g5)
    g5.enemies.length = 0
    g5.waveIdx = WAVES_S3.length
    r.check('#7745: the ropes wait for the leader — rescueReady gates on his wave, not the duel\'s',
        gated && rescueReady(g5), `gated=${gated} after=${rescueReady(g5)}`)
    // the harness brain leaves the lane on his cock
    const g6 = makeGame(77)
    g6.enemies.push({ id: 973, kind: 'willy', x: g6.billy.x + 120, y: g6.billy.y, face: -1, hp: 16, state: 'aim', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 0, attackCooldown: 99999, inv: 0, spinHit: false })
    const pad = autopilot(g6)
    r.check('#7745: the brain reads the cock from the whole magazine range and steps off the lane',
        !!(pad.up || pad.down), `up=${!!pad.up} down=${!!pad.down}`)
}

{ // #7775 THE ROSTER — Linda, Roper, Mibobo, Zack & Jack, Jeff: the crowd stops being one pair of hands
    // The scout's six (#7294, recorded in #7755): Williams, Roper, Linda, Zack
    // and Jack Abobo, Jeff, Mibobo. This ladder has shipped ALL of them — the
    // whip woman, the heavy-thrower, the fast green giant, the Abobo twins
    // (the pair with the volley and the fury) and the rival who copies the
    // dragons' moves.
    r.check('#7775: the roster stands — Linda quicker than the grunt, Roper slower and tougher than the crowd, Mibobo the fast green giant',
        !!ENEMY_DEF.linda && ENEMY_DEF.linda.hp > ENEMY_DEF.williams.hp && ENEMY_DEF.linda.speed > ENEMY_DEF.williams.speed
        && !!ENEMY_DEF.roper && ENEMY_DEF.roper.hp > ENEMY_DEF.amon.hp
        && ENEMY_DEF.roper.speed < ENEMY_DEF.williams.speed && ENEMY_DEF.roper.speed > ENEMY_DEF.abobo.speed
        && !!ENEMY_DEF.mibobo && ENEMY_DEF.mibobo.hp < ENEMY_DEF.abobo.hp
        && ENEMY_DEF.mibobo.speed > ENEMY_DEF.abobo.speed && ENEMY_DEF.mibobo.score > ENEMY_DEF.abobo.score,
        `linda=${ENEMY_DEF.linda?.hp}hp/${ENEMY_DEF.linda?.speed} roper=${ENEMY_DEF.roper?.hp}hp/${ENEMY_DEF.roper?.speed} mibobo=${ENEMY_DEF.mibobo?.hp}hp/${ENEMY_DEF.mibobo?.speed}`)
    r.check('#7775: the twins stand — two giant-family bodies, each tougher than the heavy and a cut under the fat man, slower than the green giant, identical builds in two coats',
        !!ENEMY_DEF.zack && !!ENEMY_DEF.jack
        && ENEMY_DEF.zack.hp > ENEMY_DEF.roper.hp && ENEMY_DEF.zack.hp < ENEMY_DEF.abobo.hp
        && ENEMY_DEF.jack.hp === ENEMY_DEF.zack.hp && ENEMY_DEF.jack.speed === ENEMY_DEF.zack.speed
        && ENEMY_DEF.jack.score === ENEMY_DEF.zack.score && ENEMY_DEF.jack.tall === ENEMY_DEF.zack.tall
        && ENEMY_DEF.zack.speed < ENEMY_DEF.mibobo.speed && ENEMY_DEF.zack.score > ENEMY_DEF.roper.score && ENEMY_DEF.zack.score < ENEMY_DEF.abobo.score,
        `zack=${ENEMY_DEF.zack?.hp}hp/${ENEMY_DEF.zack?.speed}/${ENEMY_DEF.zack?.score} jack=${ENEMY_DEF.jack?.hp}hp/${ENEMY_DEF.jack?.speed}/${ENEMY_DEF.jack?.score}`)
    r.check('#7775: the hideout answers with NAMED hands — the whip woman leads, the heavy-thrower holds the lane, the green giant and the twins clear the middle, the rival walks it; no mid-wave is the generic Williams pair, and the duel + Willy keep their places',
        WAVES_S3.length === 7
        && WAVES_S3[0].spawns.some((s) => s.kind === 'linda')
        && WAVES_S3[1].spawns.some((s) => s.kind === 'roper')
        && WAVES_S3[2].spawns.some((s) => s.kind === 'mibobo')
        && WAVES_S3[3].spawns.length === 2
        && WAVES_S3[3].spawns.some((s) => s.kind === 'zack') && WAVES_S3[3].spawns.some((s) => s.kind === 'jack')
        && WAVES_S3[3].spawns.find((s) => s.kind === 'zack').side !== WAVES_S3[3].spawns.find((s) => s.kind === 'jack').side
        && WAVES_S3[4].spawns.some((s) => s.kind === 'jeff')
        && WAVES_S3[4].triggerX > WAVES_S3[3].triggerX && WAVES_S3[4].triggerX < WAVES_S3[5].triggerX
        && WAVES_S3.slice(0, 5).every((w) => !w.spawns.every((s) => s.kind === 'williams'))
        && WAVES_S3[5].spawns.some((s) => s.kind === 'duel') && WAVES_S3[6].spawns.some((s) => s.kind === 'willy'),
        `waves=${WAVES_S3.map((w) => w.spawns.map((s) => s.kind).join('+')).join('/')}`)
    r.check('#7775: the roster walks the later places — Linda debuts on the site, Roper on the factory floor, and Walnuts Street stays the learning stage',
        WAVES_S2[1].spawns.some((s) => s.kind === 'linda')
        && WAVES_FACTORY[1].spawns.some((s) => s.kind === 'roper')
        && WAVES.every((w) => w.spawns.every((s) => !['linda', 'roper', 'mibobo', 'zack', 'jack', 'jeff'].includes(s.kind))),
        `s2w2=${WAVES_S2[1].spawns.map((s) => s.kind).join('+')} facw2=${WAVES_FACTORY[1].spawns.map((s) => s.kind).join('+')}`)

    // Linda: the whip is HER OWN — the spawn path arms her without a wave flag
    {
        const gs = makeGame(81)
        enterStage2(gs)
        gs.waveIdx = 1; gs.waveActive = false; gs.billy.x = 350; gs.billy.inv = CFG.respawnIFrames
        gs.events.length = 0
        step(gs, {})
        const linda = gs.enemies.find((e) => e.kind === 'linda')
        r.check('#7775: the whip woman walks in armed — Linda\'s leather is her own, the wave table never says it twice',
            !!linda && linda.hasWhip === true, `linda=${!!linda} whip=${linda?.hasWhip}`)
    }
    // Linda's windup resolves as the whip's — the read is hers (#2944's law)
    {
        const gs = makeGame(82)
        gs.billy.inv = 0
        gs.enemies.push(mk('linda', gs.billy.x + 24, gs.billy.y, { hasWhip: true, attackCooldown: 0 }))
        let wound = false
        for (let i = 0; i < 30 && !wound; i++) { step(gs, {}); const e = gs.enemies[0]; if (e && e.state === 'windup' && e.atkKind === 'whip') wound = true; gs.events.length = 0 }
        r.check('#7775: the whip woman\'s read is the whip\'s — the loop goes up a beat longer than a jab, at her own reach',
            wound, `state=${gs.enemies[0]?.state} atk=${gs.enemies[0]?.atkKind}`)
    }
    // Mibobo: the family charge, and the giant's grab
    {
        const gs = makeGame(83)
        gs.billy.inv = 0
        gs.enemies.push(mk('mibobo', gs.billy.x + 90, gs.billy.y, { attackCooldown: 0 }))
        let charged = false
        for (let i = 0; i < 30 && !charged; i++) { step(gs, {}); const e = gs.enemies[0]; if (e && (e.state === 'chargewind' || e.state === 'charge')) charged = true; gs.events.length = 0 }
        r.check('#7775: the green giant charges like his family — the shoulder-charge telegraph runs from mid-distance',
            charged, `state=${gs.enemies[0]?.state}`)
    }
    {
        const gs = makeGame(84)
        gs.billy.inv = 0
        gs.enemies.push(mk('mibobo', gs.billy.x + 12, gs.billy.y, { attackCooldown: 0 }))
        step(gs, {})
        r.check('#7775: the giant family grabs — point-blank, the green man\'s hands are his father\'s hands',
            gs.enemies[0].state === 'grab' && gs.billy.state === 'grabbed', `e=${gs.enemies[0].state} b=${gs.billy.state}`)
    }
    // Zack & Jack: the pair's own law — the volley and the fury (#7775)
    {
        // the volley: the pair takes turns — one charge is live at a time
        const gs = makeGame(300)
        gs.waveIdx = 99
        gs.billy.inv = 99999
        gs.enemies.push(mk('zack', gs.billy.x + 90, gs.billy.y, { attackCooldown: 0 }))
        gs.enemies.push(mk('jack', gs.billy.x - 90, gs.billy.y, { attackCooldown: 0 }))
        let charged = 0, doubled = false
        for (let i = 0; i < 90; i++) {
            step(gs, {})
            const z = gs.enemies.find((e) => e.kind === 'zack'), j = gs.enemies.find((e) => e.kind === 'jack')
            const zLive = z && (z.state === 'chargewind' || z.state === 'charge')
            const jLive = j && (j.state === 'chargewind' || j.state === 'charge')
            if (zLive || jLive) charged += 1
            if (zLive && jLive) doubled = true
            gs.events.length = 0
        }
        r.check('#7775: the twins take turns — one charge is live at a time; the partner holds his run-up while a charge walks the lane',
            charged > 0 && !doubled, `charged=${charged} doubled=${doubled}`)
    }
    {
        // the fury: one falls, the other answers — and the answer cools on its clock
        const gs = makeGame(301)
        gs.waveIdx = 99
        gs.barrels.length = 0   // the street's wood owns the twins' spot — stuckFree would slide zack off the lane and the swing would splinter a barrel instead
        gs.billy.x = 238; gs.billy.y = 140; gs.billy.face = 1
        const z = mk('zack', 252, 140, { hp: 1, attackCooldown: 99999 })
        const j = mk('jack', 320, 140, { attackCooldown: 99999 })
        gs.enemies.push(z, j)
        let growled = false, hot = -1
        step(gs, { punch: true })
        for (let i = 0; i < 10; i++) {
            step(gs, {})
            if (gs.events.includes('twin_fury')) growled = true
            if (hot < 0 && z.state === 'dying') hot = j.fury   // read at the death tick's end
            gs.events.length = 0
        }
        for (let i = 0; i < CFG.twinFury.ticks + 5; i++) { step(gs, {}); gs.events.length = 0 }
        r.check('#7775: the fury — one twin falls and the other answers: the growl lands under the ko, the survivor carries the clock, and it cools to zero',
            z.state === 'dying' && hot >= CFG.twinFury.ticks - 1 && hot <= CFG.twinFury.ticks && growled && j.fury === 0,
            `z=${z.state} hot=${hot} growled=${growled} cooled=${j.fury}`)
    }
    {
        // the fury shortens the read — the survivor's run-up is a snap
        const gs = makeGame(302)
        gs.waveIdx = 99
        gs.billy.inv = 99999
        const j = mk('jack', gs.billy.x + 90, gs.billy.y, { attackCooldown: 0, fury: 240 })
        gs.enemies.push(j)
        let wind = 0, winding = false
        for (let i = 0; i < 40; i++) {
            step(gs, {})
            if (j.state === 'chargewind') { winding = true; wind += 1 }
            else if (winding) break
            gs.events.length = 0
        }
        r.check('#7775: the fury shortens the read — the survivor\'s run-up is exactly CFG.twinFury.wind ticks, not the family\'s 16',
            winding && wind === CFG.twinFury.wind, `wind=${wind}`)
    }
    {
        // the fury has legs — the survivor closes the last steps faster
        const run = (fury) => {
            const gs = makeGame(303)
            gs.waveIdx = 99
            gs.billy.inv = 99999
            const e = mk('zack', gs.billy.x + 60, gs.billy.y, { attackCooldown: 99999, fury })
            gs.enemies.push(e)
            let ticks = 0
            while (ticks < 120 && Math.abs(e.x - gs.billy.x) > 24) { step(gs, {}); ticks += 1; gs.events.length =0 }
            return ticks
        }
        const calm = run(0), hot = run(240)
        r.check('#7775: the fury has legs — the survivor of a fallen twin closes the last steps faster than his calm brother',
            hot < calm, `calm=${calm} hot=${hot}`)
    }
    {
        // the twins grab like the family — point-blank, the pair's hands are the giants' hands
        const gs = makeGame(304)
        gs.waveIdx = 99
        gs.billy.inv = 0
        gs.enemies.push(mk('jack', gs.billy.x + 12, gs.billy.y, { attackCooldown: 0 }))
        step(gs, {})
        r.check('#7775: the twins grab like the family — point-blank, the pair\'s hands are the giants\' hands',
            gs.enemies[0].state === 'grab' && gs.billy.state === 'grabbed', `e=${gs.enemies[0].state} b=${gs.billy.state}`)
    }
    {
        // the fury rides the hash — the survivor and the calm twin at the same
        // pixel differ in what comes next
        const gs = makeGame(305)
        gs.waveIdx = 99
        gs.billy.inv = 99999
        gs.enemies.push(mk('zack', gs.billy.x + 60, gs.billy.y, { attackCooldown: 99999 }))
        const calm = stateHash(gs)
        gs.enemies[0].fury = 240
        const hot = stateHash(gs)
        r.check('#7775: the fury rides the hash — the survivor and the calm twin at the same pixel differ in what comes next',
            calm !== hot, `calm=${calm} hot=${hot}`)
    }
    // Roper: the full chain — fetch, hoist, hurl; the prop spent, the drum lethal
    {
        const gs = makeGame(85)
        gs.billy.inv = 0
        gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
        gs.barrels = [{ id: 96, x: gs.billy.x + 55, y: gs.billy.y, hp: 3, shake: 0, kind: 'crate' }]
        gs.enemies.push(mk('roper', gs.billy.x + 95, gs.billy.y, { attackCooldown: 99999 }))
        let sawAim = false, threw = false
        for (let i = 0; i < 400 && gs.billy.lives === 3; i++) {
            step(gs, {})
            const e = gs.enemies[0]
            if (e && e.state === 'aim' && e.hoistTarget) sawAim = true
            if (gs.projectiles.some((p) => p.heavy && p.side === 'goon')) threw = true
            gs.events.length = 0
        }
        r.check('#7775: the heavy-thrower runs the full chain — fetch, hoist, hurl; the crate is spent and the drum takes the life it finds',
            sawAim && threw && gs.barrels.length === 0 && gs.billy.lives === 2,
            `aim=${sawAim} threw=${threw} barrels=${gs.barrels.length} lives=${gs.billy.lives}`)
    }
    // Heavy is heavy: it splinters the props it meets and leaves no steel behind
    {
        const gs = makeGame(86)
        gs.billy.inv = 9999
        gs.barrels = [
            { id: 95, x: gs.billy.x + 120, y: gs.billy.y, hp: 3, shake: 0, kind: 'crate' },
            { id: 94, x: gs.billy.x + 200, y: gs.billy.y, hp: 3, shake: 0, kind: 'crate' },
        ]
        const pickups0 = gs.pickups.length
        gs.projectiles.push({ id: 990, x: gs.billy.x + 60, y: gs.billy.y, vx: CFG.roperThrow.speed, spin: 0, side: 'goon', heavy: true, kind: 'crate' })
        let shatter = false
        for (let i = 0; i < 120 && gs.projectiles.length; i++) { step(gs, {}); if (gs.events.includes('roper_shatter')) shatter = true; gs.events.length = 0 }
        r.check('#7775: spent heavy shatters where it lands — the crate it meets eats the drum, the second crate is untouched, and no steel is left behind',
            shatter && gs.barrels.find((q) => q.id === 95).hp < CFG.barrelHp
            && gs.barrels.find((q) => q.id === 94).hp === CFG.barrelHp
            && gs.pickups.length === pickups0,
            `shatter=${shatter} crate95=${gs.barrels.find((q) => q.id === 95)?.hp} crate94=${gs.barrels.find((q) => q.id === 94)?.hp} pickups=${gs.pickups.length - pickups0}`)
    }
    // No heavy in reach, the heavy brawls — no hoist, no drum, the fists answer
    {
        const gs = makeGame(87)
        gs.billy.inv = 9999
        gs.barrels = []
        gs.enemies.push(mk('roper', gs.billy.x + 60, gs.billy.y, { attackCooldown: 0 }))
        let sawAim = false, sawFist = false, threw = false
        for (let i = 0; i < 300; i++) {
            step(gs, {})
            const e = gs.enemies[0]
            if (e && e.state === 'aim') sawAim = true
            if (e && (e.state === 'windup' || e.state === 'attack')) sawFist = true
            if (gs.projectiles.some((p) => p.heavy)) threw = true
            gs.events.length = 0
        }
        r.check('#7775: no heavy in reach, the heavy brawls — a clean yard gives the thrower no drum, and his fists still answer',
            !sawAim && !threw && sawFist, `aim=${sawAim} threw=${threw} fists=${sawFist}`)
    }
    // The committed hoist rides stateHash (#2948's law, heavy edition)
    {
        const gs = makeGame(88)
        const eR = mk('roper', 200, 170)
        gs.enemies.push(eR)
        const h0 = stateHash(gs)
        eR.hoistTarget = { id: 1, x: 240, y: 168, hp: 3, shake: 0, kind: 'crate' }
        const h1 = stateHash(gs)
        r.check('#7775: the hoist commitment rides stateHash — the thrower with a crate in hand and the empty-handed thrower differ in future',
            h0 !== h1, `h0=${h0} h1=${h1}`)
    }
    // The brain reads the hoist — the autopilot answers the drum's cock
    {
        const gs = makeGame(89)
        gs.billy.inv = 0
        gs.barrels = [{ id: 93, x: gs.billy.x + 60, y: gs.billy.y, hp: 3, shake: 0, kind: 'crate' }]
        gs.enemies.push(mk('roper', gs.billy.x + 100, gs.billy.y, { state: 'aim', stateT: 10, hoistTarget: gs.barrels[0], attackCooldown: 99999 }))
        const pad = autopilot(gs)
        r.check('#7775: the brain reads the hoist and steps off the lane — the drum\'s cock is a threat the honest autopilot answers',
            !!(pad.up || pad.down), `up=${!!pad.up} down=${!!pad.down}`)
    }

    // JEFF, the rival — the mirror law: he copies the newest bare strike (#7775)
    {
        const gs = makeGame(201)
        r.check('#7775: the rival stands — Jeff out-cloths the crowd and the giant, out-speeds the grunt, and lands between the lieutenant and the leader on the score sheet',
            !!ENEMY_DEF.jeff && ENEMY_DEF.jeff.hp === 11 && ENEMY_DEF.jeff.score === 1600
            && ENEMY_DEF.jeff.hp > ENEMY_DEF.mibobo.hp && ENEMY_DEF.jeff.speed > ENEMY_DEF.williams.speed
            && ENEMY_DEF.jeff.score > ENEMY_DEF.duel.score && ENEMY_DEF.jeff.score < ENEMY_DEF.willy.score,
            `jeff=${ENEMY_DEF.jeff?.hp}hp/${ENEMY_DEF.jeff?.speed}/${ENEMY_DEF.jeff?.score}`)
    }
    // the bare strike is the read: Billy's punch buffers itself, seat and kind
    {
        const gs = makeGame(202)
        gs.waveIdx = 99
        gs.billy.inv = 0
        step(gs, { punch: true })
        r.check('#7775: the bare strike is the read — Billy\'s punch buffers itself (seat, kind, tick) for the rival to copy',
            !!gs.lastStrike && gs.lastStrike.seat === 'billy' && gs.lastStrike.kind === 'punch' && gs.lastStrike.t === gs.tick,
            `buf=${JSON.stringify(gs.lastStrike)} tick=${gs.tick}`)
    }
    // the prop verbs never enter it: a knife in the hand answers the punch with a throw
    {
        const gs = makeGame(203)
        gs.waveIdx = 99
        gs.billy.weapon = 'knife'
        step(gs, { punch: true })
        r.check('#7775: the prop verbs never enter the buffer — the knife is thrown, not waved, and the rival reads nothing',
            gs.billy.state === 'throw' && gs.lastStrike === null, `state=${gs.billy.state} buf=${!!gs.lastStrike}`)
    }
    // the copy itself: a punch landed near Jeff, and he answers with a punch
    {
        const gs = makeGame(204)
        gs.waveIdx = 99
        gs.billy.inv = 0
        gs.enemies.push(mk('jeff', gs.billy.x + 30, gs.billy.y, { attackCooldown: 99999 }))
        gs.lastStrike = { seat: 'billy', kind: 'punch', t: gs.tick - 12 }
        step(gs, {})
        const jeff = gs.enemies.find((e) => e.kind === 'jeff')
        r.check('#7775: the rival copies — a punch landed within his read and Jeff answers with a punch of his own; the buffer is spent on the answer',
            !!jeff && jeff.state === 'windup' && jeff.atkKind === 'punch' && gs.events.includes('jeff_mirror') && gs.lastStrike === null,
            `state=${jeff?.state} atk=${jeff?.atkKind} buf=${gs.lastStrike}`)
    }
    // and the kick copies the same way — the law is the strike, not the limb
    {
        const gs = makeGame(205)
        gs.waveIdx = 99
        gs.billy.inv = 0
        gs.enemies.push(mk('jeff', gs.billy.x + 30, gs.billy.y, { attackCooldown: 99999 }))
        gs.lastStrike = { seat: 'billy', kind: 'kick', t: gs.tick - 12 }
        step(gs, {})
        const jeff = gs.enemies.find((e) => e.kind === 'jeff')
        r.check('#7775: the rival copies the kick too — the law is the strike, not the limb; the windup carries the copied kind',
            !!jeff && jeff.state === 'windup' && jeff.atkKind === 'kick' && gs.events.includes('jeff_mirror'),
            `state=${jeff?.state} atk=${jeff?.atkKind}`)
    }
    // the reaction gate: two ticks old is too fresh — the read has not landed
    {
        const gs = makeGame(206)
        gs.waveIdx = 99
        gs.billy.inv = 0
        gs.enemies.push(mk('jeff', gs.billy.x + 30, gs.billy.y, { attackCooldown: 99999 }))
        gs.lastStrike = { seat: 'billy', kind: 'punch', t: gs.tick - 2 }
        let mirrored = false
        for (let i = 0; i < 4; i++) { step(gs, {}); if (gs.events.includes('jeff_mirror')) mirrored = true; gs.events.length = 0 }
        r.check('#7775: the rival has human reaction — a strike two ticks old is too fresh to copy; he answers the fight, not the frame',
            !mirrored && gs.enemies[0].state === 'walk', `mirrored=${mirrored} state=${gs.enemies[0].state}`)
    }
    // the window gate: two hundred ticks old is stale — he fights his own fight
    {
        const gs = makeGame(207)
        gs.waveIdx = 99
        gs.billy.inv = 0
        gs.enemies.push(mk('jeff', gs.billy.x + 30, gs.billy.y, { attackCooldown: 99999 }))
        gs.lastStrike = { seat: 'billy', kind: 'punch', t: gs.tick - 200 }
        let mirrored = false
        for (let i = 0; i < 10; i++) { step(gs, {}); if (gs.events.includes('jeff_mirror')) mirrored = true; gs.events.length = 0 }
        r.check('#7775: the copy is a reaction, not a record — a stale read goes unanswered; the rival\'s own fight stands on its feet',
            !mirrored && gs.enemies[0].state === 'walk', `mirrored=${mirrored} state=${gs.enemies[0].state}`)
    }
    // the cool gate: one copy per strike, and the rival rests between answers
    {
        const gs = makeGame(208)
        gs.waveIdx = 99
        gs.billy.inv = 0
        gs.enemies.push(mk('jeff', gs.billy.x + 30, gs.billy.y, { attackCooldown: 99999, mirrorCool: 120 }))
        gs.lastStrike = { seat: 'billy', kind: 'punch', t: gs.tick - 12 }
        let mirrored = false
        for (let i = 0; i < 30; i++) { step(gs, {}); if (gs.events.includes('jeff_mirror')) mirrored = true; gs.events.length = 0 }
        r.check('#7775: one copy per strike — a read inside the window still waits while the rival\'s cool runs; the buffer holds for when it ends',
            !mirrored && gs.lastStrike !== null, `mirrored=${mirrored} buf=${!!gs.lastStrike}`)
    }
    // the clean fight: point-blank on the lane, Jeff never grabs
    {
        const gs = makeGame(209)
        gs.waveIdx = 99
        gs.billy.inv = 0
        gs.enemies.push(mk('jeff', gs.billy.x + 12, gs.billy.y, { attackCooldown: 99999 }))
        let grabbed = false
        for (let i = 0; i < 150; i++) {
            step(gs, {})
            if (gs.events.includes('grabbed')) grabbed = true
            gs.events.length = 0
        }
        r.check('#7775: the rival fights CLEAN — point-blank on the lane, Jeff never grabs; the grapple law is the thugs\' tool, and the break-free answer rides the grapple family\'s own session',
            !grabbed && gs.billy.state !== 'grabbed' && gs.enemies[0].state !== 'grab',
            `grabbed=${grabbed} b=${gs.billy.state} e=${gs.enemies[0].state}`)
    }
    // the buffer rides stateHash (#2948's law, rival edition): read, kind, age
    {
        const gs = makeGame(210)
        const h0 = stateHash(gs)
        gs.lastStrike = { seat: 'billy', kind: 'punch', t: gs.tick }
        const h1 = stateHash(gs)
        gs.lastStrike = { seat: 'billy', kind: 'kick', t: gs.tick }
        const h2 = stateHash(gs)
        gs.lastStrike = { seat: 'billy', kind: 'punch', t: gs.tick - 30 }
        const h3 = stateHash(gs)
        r.check('#7775: the rival\'s buffer rides stateHash — the strike Jeff read, its kind, and its age differ in what he answers with',
            h0 !== h1 && h1 !== h2 && h2 !== h3, `h=${h0}/${h1}/${h2}/${h3}`)
    }
}

{ // #7775 gap 3 — props as weapons: the yard's heavies enter the fight
    // The scout's law (#7755's honest gaps): heavy objects picked up and
    // thrown — barrels and rocks roll, crates bounce — and a barrel kicked
    // instead of punched runs over anyone in its path, while the punch keeps
    // splintering wood and spilling steel. The fight always answers first: a
    // man in the lane owns the press.
    // The hoist: empty hands, quiet lane, prop in the lean-in ring
    {
        const gs = makeGame(90)
        gs.waveIdx = 99
        const p = gs.billy
        p.x = 238; p.y = 140; p.face = 1
        step(gs, { punch: true })
        r.check('#7775 gap 3: the quiet street answers the punch with a grab — empty hands, no man in the lane, wood in the ring: the hoist lifts and the prop leaves the field',
            p.state === 'hoist' && !!p.hoist && gs.barrels.length === 2, `state=${p.state}`)
        for (let i = 0; i < 8; i++) step(gs, {})
        const carried = p.state === 'carry'
        step(gs, { right: true })
        r.check('#7775 gap 3: the lift commits to the carry, and the carry walks the lane under its load',
            carried && p.x > 238, `state=${p.state} x=${p.x}`)
        step(gs, { a: true })
        r.check('#7775 gap 3: no jump under a load — the carry\'s feet stay home',
            p.z === 0, `z=${p.z}`)
    }
    // The ring is a ring: wood outside the lean-in owns no grab
    {
        const gs = makeGame(100)
        gs.waveIdx = 99
        const p = gs.billy
        p.x = 230; p.y = 140; p.face = 1
        gs.barrels = [{ id: 1, x: 250, y: 140, hp: 3, shake: 0 }]   // dx 20 — outside the ring's 18
        step(gs, { punch: true })
        r.check('#7775 gap 3: the ring is a ring — wood two steps out owns no grab; the punch stays a punch',
            p.state === 'punch' && !p.hoist, `state=${p.state}`)
    }
    // The fight answers first: a man in the punch lane owns the press
    {
        const gs = makeGame(91)
        gs.waveIdx = 99
        const p = gs.billy
        p.x = 238; p.y = 140; p.face = 1
        // the wood behind the man takes the swing — the steel law's proof.
        // (A standing man cannot be pinned BETWEEN billy and the wood: his own
        // stand-off is reach−4 and the solid ring is 10+, against a 15 reach —
        // so the fight side is proven at the press and the loop at the lash.)
        gs.barrels = [{ id: 95, x: 250, y: 140, hp: 3, shake: 0, kind: 'barrel' }]
        gs.enemies.push(mk('williams', 252, 140, { attackCooldown: 99999 }))
        step(gs, { punch: true })
        const st = p.state
        for (let i = 0; i < 12; i++) step(gs, {})
        r.check('#7775 gap 3: the fight answers first — a man in the punch lane owns the press; the swing stays a swing, and the swing is what splinters',
            st === 'punch' && !p.hoist && gs.barrels[0] && gs.barrels[0].hp === 2,
            `state=${st} barHp=${gs.barrels[0] ? gs.barrels[0].hp : 'gone'}`)
    }
    // One weapon in hand keeps the press
    {
        const gs = makeGame(92)
        gs.waveIdx = 99
        const p = gs.billy
        p.x = 238; p.y = 140; p.face = 1; p.weapon = 'knife'
        step(gs, { punch: true })
        r.check('#7775 gap 3: one weapon in hand — the steel keeps the press; no hoist over a blade',
            p.state === 'throw' && !p.hoist, `state=${p.state}`)
    }
    // The heave: the roll's law — flat, fast, single-hit, spent, nobody's pickup
    {
        const gs = makeGame(93)
        gs.waveIdx = 99
        const p = gs.billy
        p.x = 238; p.y = 140; p.face = 1
        step(gs, { punch: true })
        for (let i = 0; i < 8; i++) step(gs, {})
        step(gs, { punch: true })
        for (let i = 0; i < 6; i++) step(gs, {})
        const pr = gs.projectiles.find((q) => q.heavy && q.side === 'billy')
        r.check('#7775 gap 3: the heave rides the mass law — the barrel leaves flat and fast, ONE law deep (the roll does not hop)',
            !!pr && pr.law === 'roll' && pr.dmg === 3 && !pr.multi && pr.z === 0, pr ? `law=${pr.law} vx=${pr.vx}` : 'none')
        const e = mk('williams', pr.x + 30, 140, { hp: 9, attackCooldown: 99999 })
        gs.enemies.push(e)
        let spent = false
        for (let i = 0; i < 40 && !spent; i++) { step(gs, {}); gs.events.length = 0; if (!gs.projectiles.includes(pr)) spent = true }
        r.check('#7775 gap 3: the thrown heavy shatters where the blade sticks — first man down for 3, the heavy spent, and no steel left behind',
            spent && e.hp <= 6 && gs.pickups.every((p) => p.kind === 'rock'), `hp=${e.hp} spent=${spent} pickups=${gs.pickups.map((p) => p.kind).join(',')}`)
    }
    // The kick-hurl: the multi law — a kicked barrel runs over anyone in its path
    {
        const gs = makeGame(94)
        gs.waveIdx = 99
        const p = gs.billy
        p.x = 238; p.y = 140; p.face = 1
        step(gs, { b: true })
        r.check('#7775 gap 3: the kick-hurl takes the wood — no man in the kick lane, the foot\'s press lifts the barrel for the shove',
            p.state === 'kickprop' && !!p.hoist, `state=${p.state}`)
        for (let i = 0; i < 4; i++) step(gs, {})
        const pr = gs.projectiles.find((q) => q.heavy)
        const d1 = mk('williams', p.x + 40, 140, { hp: 9, attackCooldown: 99999 })
        const d2 = mk('williams', p.x + 90, 140, { hp: 9, attackCooldown: 99999 })
        gs.enemies.push(d1, d2)
        for (let i = 0; i < 60; i++) { step(gs, {}); gs.events.length = 0 }
        r.check('#7775 gap 3: a kicked barrel RUNS OVER ANYONE IN ITS PATH — two men, one shove, both down for 2 (the multi law is the kick\'s own)',
            !!pr && pr.multi && pr.dmg === 2 && d1.hp <= 7 && d2.hp <= 7, `multi=${pr && pr.multi} d1=${d1.hp} d2=${d2.hp}`)
    }
    // The kick stays a kick in the fight
    {
        const gs = makeGame(99)
        gs.waveIdx = 99
        const p = gs.billy
        p.x = 238; p.y = 140; p.face = 1
        gs.enemies.push(mk('williams', 254, 140, { attackCooldown: 99999 }))
        step(gs, { b: true })
        r.check('#7775 gap 3: the kick stays a kick in the fight — a man in the kick lane owns the press; no shove over a swinging man',
            p.state === 'kick' && !p.hoist, `state=${p.state}`)
    }
    // The crate's law: it bounces, and the third ground contact spends it
    {
        const gs = makeGame(95)
        gs.waveIdx = 99
        gs.stage = 4
        gs.barrels = [{ id: 1, x: 240, y: 196, hp: 3, shake: 0, kind: 'crate' }]
        const p = gs.billy
        p.x = 228; p.y = 196; p.face = 1
        step(gs, { punch: true })
        for (let i = 0; i < 8; i++) step(gs, {})
        step(gs, { punch: true })
        for (let i = 0; i < 6; i++) step(gs, {})
        const pr = gs.projectiles.find((q) => q.heavy)
        r.check('#7775 gap 3: the crate BOUNCES — the throw arcs off the ground with its own climb',
            !!pr && pr.law === 'bounce' && pr.z > 0 && pr.vz > 0, pr ? `z=${pr.z} vz=${pr.vz}` : 'none')
        let hops = 0
        for (let i = 0; i < 90; i++) { step(gs, {}); if (gs.events.includes('prop_bounce')) hops++; gs.events.length = 0 }
        r.check('#7775 gap 3: the hops are spent — the crate reads its bounces and the third ground contact pays for it',
            hops >= 2 && !gs.projectiles.some((q) => q.heavy), `hops=${hops}`)
    }
    // Solidity in the air: the heavy splinters the wood it meets and is spent
    {
        const gs = makeGame(96)
        gs.waveIdx = 99
        const p = gs.billy
        p.x = 238; p.y = 140; p.face = 1
        gs.barrels.push({ id: 50, x: 350, y: 140, hp: 3, shake: 0 })
        gs.barrels.push({ id: 51, x: 550, y: 140, hp: 3, shake: 0 })
        step(gs, { punch: true })   // hoists the street barrel (dx 12); the pinned wood sits outside the ring
        for (let i = 0; i < 8; i++) step(gs, {})
        step(gs, { punch: true })
        for (let i = 0; i < 6; i++) step(gs, {})
        const wood = gs.barrels.find((b) => b.id === 50)
        const far = gs.barrels.find((b) => b.id === 51)
        for (let i = 0; i < 60; i++) { step(gs, {}); gs.events.length = 0 }
        r.check('#7775 gap 3: the solidity law holds in the air — the roll splinters the wood it meets, is spent at it, and the far crate walks away untouched',
            (!gs.barrels.includes(wood) || wood.hp < 3) && far && far.hp === 3 && !gs.projectiles.some((q) => q.heavy && q.side === 'billy'),
            `wood=${wood ? wood.hp : 'splintered'} far=${far && far.hp}`)
    }
    // The drop law: a life spent while carrying puts the heavy back
    {
        const gs = makeGame(97)
        gs.waveIdx = 99
        const p = gs.billy
        p.x = 238; p.y = 140; p.face = 1; p.inv = 0; p.hp = 1 // #8969: prime the meter — the single hit costs the life
        step(gs, { punch: true })
        for (let i = 0; i < 8; i++) step(gs, {})
        const loaded = !!p.hoist && gs.barrels.length === 2
        gs.projectiles.push({ id: 500, x: p.x - 20, y: p.y, vx: 3.0, spin: 0, side: 'goon' })
        for (let i = 0; i < 12; i++) { step(gs, {}); gs.events.length = 0 }
        r.check('#7775 gap 3: the drop law — a life spent while carrying puts the heavy back at the feet, not into the ground',
            loaded && !p.hoist && gs.barrels.length === 3, `barrels=${gs.barrels.length}`)
    }
    // The carry rides stateHash (#7775's hoistTarget law, player edition)
    {
        const gs = makeGame(98)
        const p = gs.billy
        p.x = 238; p.y = 140; p.face = 1
        const h0 = stateHash(gs)
        step(gs, { punch: true })
        const h1 = stateHash(gs)
        p.hoist = { id: 1, kind: 'crate', hp: 3 }
        const h2 = stateHash(gs)
        r.check('#7775 gap 3: the carry rides stateHash — an empty hand, a drum in hand and a crate in hand at the same pixel differ in future',
            h0 !== h1 && h1 !== h2, `${h0}/${h1}/${h2}`)
    }
}

{ // #8511: the props PAINT — every fighter state must draw without throwing
    const dead = []
    for (const st of RENDER_STATES) {
        try { drawBilly(stubCtx(), paintFighter(st), 0, []) } catch (e) { dead.push(`${st}: ${e.message}`) }
    }
    r.check('#8511: the props paint — every fighter state (hoist, carry, heave, kickprop, bat included) draws without throwing',
        dead.length === 0, dead.join(' | ') || `all ${RENDER_STATES.length} states clean`)
    // the root cause, pinned at the source: the prop/bat tables are read off
    // the sim's SIMCFG — no bare CFG.prop*/CFG.bat shadow read survives
    const artSrcPaint = readFileSync(new URL('../src/games/DoubleDragon/art.js', import.meta.url), 'utf8')
    r.check('#8511: the prop/bat tables come from the sim — no bare CFG.propHoist/propThrow/propKick/bat read off a local shadow',
        !/\bCFG\.(propHoist|propThrow|propKick|bat)\b/.test(artSrcPaint.replace(/SIMCFG\./g, '')), 'source pinned')
}

{ // #12083: the telegraph bang — the committed read states mark themselves
    // where a phone screen can see them: a white '!' dark-ringed over the
    // crown in windup/chargewind/aim/tosswind. The whip's windup keeps its
    // loop alone (#2944 — the loop IS the read), and a wounded man's bang
    // stacks above the wound bank rather than over it (#9091: a detached
    // mark over a head reads as loot). Paint only: the sim's windows and
    // the hash are untouched.
    const inkC = (arr) => {
        const c = { fillStyle: '', globalAlpha: 1 }
        c.fillRect = (x, y, w, h) => arr.push([x, y, w, h, c.fillStyle])
        // drawShadow and friends reach for beginPath/ellipse/fill — swallow
        // everything the recorder doesn't own, the #8511 stubCtx's law
        return new Proxy(c, { get(t, k) { if (k in t) return t[k]; if (k === 'canvas') return { width: W, height: H }; return () => {} } })
    }
    const bangIn = (rects, e, y0, y1) => rects.some(([x, y, , , f]) => f === '#f4f4ec' && x >= e.x - 3 && x <= e.x + 3 && y >= y0 && y <= y1)
    const e1 = mk('williams', 100, 160, { state: 'windup', atkKind: 'punch' })
    const r1 = []; drawEnemy(inkC(r1), e1, 0)
    // full hp: the bang grounds to the crown (y 160-28-7 = 125 .. 131, ring 124..132)
    r.check('#12083: the windup bang paints over the crown — a phone sees the window',
        bangIn(r1, e1, 124, 132) && r1.some(([x, y, , , f]) => f === '#0e131c' && x >= 96 && x <= 104 && y >= 124 && y <= 132),
        `bang rows present: ${bangIn(r1, e1, 124, 132)}`)
    // the whip's loop is the read: no bang over it
    const e2 = mk('williams', 100, 160, { state: 'windup', atkKind: 'whip', hasWhip: true })
    const r2 = []; drawEnemy(inkC(r2), e2, 0)
    r.check('#12083: the whip windup keeps its loop alone — no second cue over the read',
        !r2.some(([, , , , f]) => f === '#f4f4ec'), 'loop only')
    // wounded: the bang stacks above the wound bank — the seat row starts at
    // sy-31-1 = 128, and the bang's own white ink must never enter it
    const e3 = mk('williams', 100, 160, { state: 'windup', atkKind: 'punch', hp: 2 })
    const r3 = []; drawEnemy(inkC(r3), e3, 0)
    r.check('#12083: a wounded man bang stacks above the wound bank, not over it',
        bangIn(r3, e3, 118, 126) && !r3.some(([x, y, , , f]) => f === '#f4f4ec' && y >= 128), 'stacked')
    // the other committed windows mark the same way; the stroll stays silent
    const marks = ['chargewind', 'aim', 'tosswind'].every((st) => {
        const rr = []; const ee = mk('williams', 100, 160, { state: st }); drawEnemy(inkC(rr), ee, 0)
        return rr.some(([, , , , f]) => f === '#f4f4ec')
    })
    const rw = []; const ew = mk('williams', 100, 160, { state: 'walk' }); drawEnemy(inkC(rw), ew, 0)
    r.check('#12083: chargewind/aim/tosswind mark themselves and the stroll stays silent',
        marks && !rw.some(([, , , , f]) => f === '#f4f4ec'), `marks=${marks}`)
}

{ // #10673: the grab-escape lesson paints — a grabbed seat wears MASH KICK
    // over its head, an idle seat stays silent, an off-screen seat is culled,
    // and an edge seat keeps the word whole (the clamp leg: the camera rests
    // at 0 near the spawn end, so an edge grab centered the label off-screen)
    const counting = () => { const c = { fillStyle: '', n: 0, boxes: [] }; c.fillRect = (x, y, w, h) => { c.n += 1; c.boxes.push([x, w]) }; return c }
    const ctxA = counting()
    drawGrabPrompt(ctxA, { state: 'grabbed', x: 100, y: 100 }, 0)
    const drewGrabbed = ctxA.n > 0
    const ctxB = counting()
    drawGrabPrompt(ctxB, { state: 'idle', x: 100, y: 100 }, 0)
    const quietIdle = ctxB.n === 0
    const ctxC = counting()
    drawGrabPrompt(ctxC, { state: 'grabbed', x: 900, y: 100 }, 0)
    const culled = ctxC.n === 0
    const ctxD = counting()
    drawGrabPrompt(ctxD, { state: 'grabbed', x: 6, y: 100 }, 0)
    const whole = ctxD.n > 0 && ctxD.boxes.every(([x, w]) => x >= 0 && x + w <= W)
    r.check('#10673: the grab-escape lesson paints — the grabbed seat wears MASH KICK over its head, the idle seat stays silent, the off-screen seat is culled, and the edge seat keeps the word whole',
        drewGrabbed && quietIdle && culled && whole, `drew=${drewGrabbed} idleQuiet=${quietIdle} offscreenCulled=${culled} edgeWhole=${whole}`)
}

{ // #8513: the HUD reads the hand — every holdable weapon names itself
    // the kind list is derived from the SIM's own tables: makeTable's four
    // signature weapons (one per chapter) plus the street drop trio
    const kinds = [...new Set([1, 2, 3, 4].flatMap((s) => makeTable(s).map((t) => t.kind)).concat(['stick', 'knife', 'whip']))]
    const unnamed = kinds.filter((k) => !WEAPON_LABEL[k] || !WEAPON_INK[k])
    r.check('#8513: the HUD reads the hand — every holdable weapon (makeTable\'s rock, powder, carton and club included) carries its own label and ink, no STICK fallback',
        unnamed.length === 0, unnamed.join(',') || `all ${kinds.length} kinds named: ${kinds.map((k) => WEAPON_LABEL[k]).join('/')}`)
}

{ // #9091: the pickup label lands clear — the hand rides with the heart.
  // The old stamp (78, 11) interleaved the 1UP tag: seven-row glyphs bleed to
  // row 12, the tick row starts at row 19, and no seven-row glyph fits between
  // — "ROCK" painted through the red "1UP", DYNAMITE reached the score column
  // (x 124). The name rides the gauge band's own 10px pitch column instead
  // (x=66, rows H-8..H-2), right of the strength graph — the Taito manual's
  // vitals band (#8969) — drawn after the band so the strip never dims it.
  const HUD_ART = readFileSync(new URL('../src/games/DoubleDragon/art.js', import.meta.url), 'utf8')
  const hudInk = (kind) => {
      const g = makeGame(78, { coop: true })
      g.billy.weapon = kind
      g.chain = 3; g.chainT = 100 // the hot chain's tag lit too — a worst-case HUD
      const ink = []
      const ctx = { fillStyle: '', globalAlpha: 1, drawImage: () => {}, fillRect: (x, y, w, h) => ink.push([x, y, w, h, ctx.fillStyle]) }
      drawHud(ctx, g, true, true)
      return ink
  }
  const kinds91 = [...new Set([1, 2, 3, 4].flatMap((s) => makeTable(s).map((t) => t.kind)).concat(['stick', 'knife', 'whip']))]
  const outKinds = []
  for (const k of kinds91) {
      const ink = WEAPON_INK[k]
      const wpx = WEAPON_LABEL[k].length * 6 - 1
      const mine = hudInk(k).filter(([x, y, w, h, c]) => c === ink)
      const inBand = mine.every(([x, y]) => y >= H - 8 && y <= H - 2 && x >= 66 && x <= 66 + wpx - 1)
      const inTop = mine.some(([, y]) => y <= 200)
      if (!mine.length || !inBand || inTop) outKinds.push(`${k}: ${mine.length} ink, band=${inBand}, top=${inTop}`)
  }
  r.check("#9091: the hand law rides the gauge band — every weapon's name inks inside the band's own column (x 66.., rows H-8..H-2) and never above it",
      outKinds.length === 0, outKinds.join(' ') || `${kinds91.length} kinds, each in the band's column only`)
  const dyn = hudInk('dynamite')
  // the neighbourhood: the label's column plus its shadow, from one px right of
  // the last gauge cell (x 54) to the longest shadow's end (x 113), band rows only
  const neighbors = dyn.filter(([x, y, w, h]) => w < W && x < 120 && x + w > 55 && y < H && y + h > H - 10)
  const foreign = neighbors.filter(([x, y, w, h, c]) =>
      !(c === WEAPON_INK.dynamite || (c === '#000' && x >= 67 && x <= 113 && y >= H - 7 && y <= H - 1)))
  r.check("#9091: …and the band stays the band — no foreign ink shares the label's column (the gauges end ten pixels short, the strip's own paint excluded)",
      foreign.length === 0, foreign.slice(0, 4).map((q) => q.join(',')).join(' | ') || `clean: ${neighbors.length} label/shadow pixels in the column`)
  const labelIdx = HUD_ART.indexOf('label(ctx, WEAPON_LABEL[gs.billy.weapon]')
  const bandIdx = HUD_ART.indexOf('ctx.fillRect(0, H - 9, W, 9)')
  r.check('#9091: the strip is painted before the name — the dark band can never dim the hand law',
      labelIdx > 0 && bandIdx > 0 && labelIdx > bandIdx, `label@${labelIdx} band@${bandIdx}`)
}

{ // #9168 item 1: the breath between fights — the cabinet's food rides the wave gaps
    // a) a cleared wave with road left drops ONE bird: ahead of the lead dragon,
    //    short of the next trigger, inside the street band
    const gs = makeGame(11)
    gs.billy.x = 60
    gs.waveActive = true
    gs.enemies.length = 0
    step(gs, {})
    const birds = gs.pickups.filter((q) => q.kind === 'chicken')
    r.check('#9168: the wave gap breathes — a cleared wave with road left drops one roast bird ahead of the lead dragon and short of the next trigger',
        birds.length === 1 && birds[0].x > gs.billy.x && birds[0].x < WAVES[1].triggerX - 20 &&
        birds[0].y >= DEEP_TOP && birds[0].y <= DEEP_BOT,
        `birds=${birds.length} x=${birds[0] && birds[0].x} lead=${gs.billy.x} next=${WAVES[1].triggerX} y=${birds[0] && birds[0].y}`)
    // b) walk-over eat — a wounded seat buys one unit back and the bird is gone
    const gs2 = makeGame(12)
    gs2.waveActive = true; gs2.enemies.length = 0; gs2.billy.x = 60
    step(gs2, {})
    const ch = gs2.pickups.find((q) => q.kind === 'chicken')
    gs2.billy.hp = 3
    gs2.billy.x = ch.x; gs2.billy.y = ch.y
    step(gs2, {})
    r.check('#9168: walk-over eat — a wounded seat buys one unit back and the bird is gone',
        gs2.billy.hp === 4 && !gs2.pickups.some((q) => q.kind === 'chicken') && gs2.events.includes('eat'),
        `hp=${gs2.billy.hp} bird=${gs2.pickups.some((q) => q.kind === 'chicken')} ev=${gs2.events.includes('eat')}`)
    // c) the cap holds — a full gauge never eats the bird; it stands for the next wound
    const gs3 = makeGame(13)
    gs3.waveActive = true; gs3.enemies.length = 0; gs3.billy.x = 60
    step(gs3, {})
    const ch3 = gs3.pickups.find((q) => q.kind === 'chicken')
    gs3.billy.hp = CFG.gaugeUnits
    gs3.billy.x = ch3.x; gs3.billy.y = ch3.y
    step(gs3, {})
    r.check('#9168: the cap holds — a full gauge leaves the bird standing for the next wound',
        gs3.billy.hp === CFG.gaugeUnits && gs3.pickups.some((q) => q.kind === 'chicken'), `hp=${gs3.billy.hp}`)
    // d) one bird per gap — a skipped bird is not doubled by the next clear
    const gs4 = makeGame(14)
    gs4.waveActive = true; gs4.enemies.length = 0; gs4.billy.x = 60
    step(gs4, {})
    gs4.waveActive = true; gs4.enemies.length = 0; gs4.billy.x = 320
    step(gs4, {})
    r.check('#9168: one bird per gap — a skipped bird is not doubled by the next clear',
        gs4.pickups.filter((q) => q.kind === 'chicken').length === 1, `birds=${gs4.pickups.filter((q) => q.kind === 'chicken').length}`)
    // e) the gap is seeded — the same seed drops the bird at the same pixel
    const dA = makeGame(21); dA.waveActive = true; dA.enemies.length = 0; dA.billy.x = 60; step(dA, {})
    const dB = makeGame(21); dB.waveActive = true; dB.enemies.length = 0; dB.billy.x = 60; step(dB, {})
    const bA = dA.pickups.find((q) => q.kind === 'chicken'), bB = dB.pickups.find((q) => q.kind === 'chicken')
    r.check('#9168: the gap is seeded — the same seed drops the bird at the same pixel',
        !!bA && !!bB && bA.x === bB.x && bA.y === bB.y && stateHash(dA) === stateHash(dB),
        `x=${bA && bA.x}/${bB && bB.x} y=${bA && bA.y}/${bB && bB.y}`)
    // f) the eat beat rides the label law (#9091) — CHICKEN named, inked, in the band's column
    r.check('#9168: the food names itself — CHICKEN carries its own label and ink (#8513\'s law, food edition)',
        !!FOOD_LABEL.chicken && !!FOOD_INK.chicken && FOOD_LABEL.chicken !== 'STICK',
        FOOD_LABEL.chicken || 'unnamed')
    const gE = makeGame(78, { coop: true })
    gE.billy.weapon = 'knife'
    gE.eatFlash = { t: 40 }
    const inkE = []
    const ctxE = { fillStyle: '', globalAlpha: 1, drawImage: () => {}, fillRect: (x, y, w, h) => inkE.push([x, y, w, h, ctxE.fillStyle]) }
    drawHud(ctxE, gE, true, true)
    const mineE = inkE.filter(([, , , , c]) => c === FOOD_INK.chicken)
    const wpxE = FOOD_LABEL.chicken.length * 6 - 1
    const inBandE = mineE.length > 0 && mineE.every(([x, y]) => y >= H - 8 && y <= H - 2 && x >= 66 && x <= 66 + wpxE - 1)
    const inTopE = mineE.some(([, y]) => y <= 200)
    r.check('#9168: the eat beat rides the label law — CHICKEN inks the gauge band\'s own column (x 66.., rows H-8..H-2) and never the top area',
        inBandE && !inTopE, `${mineE.length} ink px, band=${inBandE}, top=${inTopE}`)
    const HUD_ART9168 = readFileSync(new URL('../src/games/DoubleDragon/art.js', import.meta.url), 'utf8')
    const bandIdx9168 = HUD_ART9168.indexOf('ctx.fillRect(0, H - 9, W, 9)')
    const eatIdx9168 = HUD_ART9168.indexOf('FOOD_LABEL.chicken')
    r.check('#9168: …and the beat answers the band — the bird\'s name is painted after the dark strip, like the hand\'s',
        bandIdx9168 > 0 && eatIdx9168 > bandIdx9168, `eat@${eatIdx9168} band@${bandIdx9168}`)
}

{ // S3 casters: telegraphed steel — aim before the blade, lethal ON the lane
    const gs = makeGame(40)
    gs.billy.inv = 0
    gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    gs.enemies.push({ id: 910, kind: 'williams', x: gs.billy.x + 80, y: gs.billy.y, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: true, castCooldown: 0, attackCooldown: 9999, inv: 0, spinHit: false })
    let sawAim = false
    let bladeAfterAim = false
    for (let i = 0; i < 120; i++) {
        step(gs, {}); gs.events.length = 0
        const e = gs.enemies[0]
        if (e && e.state === 'aim') sawAim = true
        if (gs.projectiles.length > 0) { bladeAfterAim = sawAim; break }
    }
    r.check('S3: an armed Williams telegraphs — a beat of aim before the blade flies', sawAim && bladeAfterAim, `aim=${sawAim}`)
    for (let i = 0; i < 60; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('S3: goon steel ON the line takes the life it finds', gs.billy.lives === 2, `lives=${gs.billy.lives}`)

    // depth law, thrown edition: the same cast 10px off the lane whizzes past
    // (and lands as pickable steel — reusable in both directions)
    const g2 = makeGame(41)
    g2.billy.inv = 0
    g2.billy.y = 180
    g2.projectiles.push({ id: 999, x: g2.billy.x - 40, y: 170, vx: 3, spin: 0, side: 'goon' })
    for (let i = 0; i < 150 && g2.projectiles.length; i++) { step(g2, {}); g2.events.length = 0 }
    r.check('S3: the same blade 10 deep flies past an empty lane — depth is the dodge', g2.billy.lives === 3, `lives=${g2.billy.lives}`)
    r.check('S3: steel is steel whoever throws it — the escaped blade lands as a pickup', g2.pickups.some((p) => p.kind === 'knife'), `pickups=${g2.pickups.map((p) => p.kind).join(',') || 'none'}`)
    const g3 = makeGame(41)
    g3.billy.inv = 0
    g3.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    g3.billy.y = 180
    g3.projectiles.push({ id: 998, x: g3.billy.x - 40, y: 176, vx: 3, spin: 0, side: 'goon' })
    for (let i = 0; i < 40; i++) { step(g3, {}); g3.events.length = 0 }
    r.check('S3: and 4 deep is ON the line — the band is real against thrown steel too', g3.billy.lives === 2, `lives=${g3.billy.lives}`)

    // wood stops steel: a crate between thrower and Billy eats the cast
    const g4 = makeGame(42)
    g4.billy.inv = CFG.respawnIFrames
    g4.billy.x = 120
    g4.barrels.push({ id: 98, x: 90, y: g4.billy.y, hp: CFG.barrelHp, shake: 0, kind: 'crate' })
    g4.projectiles.push({ id: 997, x: 40, y: g4.billy.y, vx: 3, spin: 0, side: 'goon' })
    for (let i = 0; i < 40; i++) { step(g4, {}); g4.events.length = 0 }
    r.check('S3: the yard cover works — crates eat thrown steel before it eats you', g4.billy.lives === 3 && g4.barrels.find((q) => q.id === 98 && q.hp < CFG.barrelHp), `lives=${g4.billy.lives} crateHp=${g4.barrels.find((q) => q.id === 98)?.hp}`)

    // KO an armed Williams and it pays out the steel
    const g6 = makeGame(43)
    g6.billy.inv = CFG.respawnIFrames
    g6.enemies.push({ id: 912, kind: 'williams', x: g6.billy.x + 14, y: g6.billy.y, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: true, castCooldown: 99999, attackCooldown: 9999, inv: 0, spinHit: false })
    for (let i = 0; i < 80; i++) { step(g6, { b: i % 20 === 0 }); g6.events.length = 0 }
    r.check('S3: armed men drop their steel when they go down', g6.enemies.every((e) => e.state === 'dying') && g6.pickups.some((p) => p.kind === 'knife'), `enemies=${g6.enemies.map((e) => e.state).join(',')} pickups=${g6.pickups.map((p) => p.kind).join(',')}`)
}

{ // S3 the duel: Williams himself — ten hit-points, and the wave ends with him
    r.check('S3: the lieutenant is cut from harder cloth (10 hp, 800 pts)', ENEMY_DEF.duel.hp === 10 && ENEMY_DEF.duel.score === 800, `hp=${ENEMY_DEF.duel.hp} score=${ENEMY_DEF.duel.score}`)
    const gs = makeGame(44)
    enterStage4(gs)
    gs.waveIdx = 5; gs.waveActive = true; gs.camLock = true   // #7775: the duel is the yard's sixth wave now
    gs.enemies.push({ id: 920, kind: 'duel', x: gs.camX + W + 44, y: 170, face: -1, hp: CFG.duelHp, state: 'enter', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: true, knifeUser: true, castCooldown: 60, attackCooldown: 40, inv: 0, spinHit: false })
    for (let i = 0; i < 5000 && gs.mode === 'play' && gs.waveIdx < WAVES_S3.length; i++) { step(gs, autopilot(gs)); gs.events.length = 0 }
    r.check('S3: the duel is won the honest way — the wave closes only when he falls', gs.waveIdx >= WAVES_S3.length && gs.mode === 'play', `wave=${gs.waveIdx} mode=${gs.mode} lives=${gs.billy.lives}`)
    r.check('S3: winning the duel does NOT clear the stage — the rescue must be earned', gs.mode === 'play' && !!gs.marian && !gs.marian.freed && rescueReady(gs), `mode=${gs.mode} ready=${rescueReady(gs)}`)
}

{ // #2825 item 4: the duel announces itself — name cue, intro clock, held pose
    const gs = makeGame(63)
    enterStage4(gs)
    gs.waveIdx = 5; gs.camX = 340; gs.billy.x = 620; gs.billy.inv = CFG.respawnIFrames   // #7775: the duel's trigger is the yard's sixth
    gs.events.length = 0
    step(gs, {})
    const sawDuel = gs.events.includes('duel') && gs.duelIntro > 0
    let frozen = false
    for (let i = 0; i < 200 && gs.duelIntro > 0; i++) {
        step(gs, {}); gs.events.length = 0
        const d = gs.enemies.find((e) => e.kind === 'duel')
        if (d && d.state === 'walk') { const x0 = d.x; step(gs, {}); gs.events.length = 0; frozen = d.x === x0; break }
    }
    r.check('S3 #2825: the boss wave announces itself — WILLIAMS cue, intro clock, held pose at the frame edge', sawDuel && frozen, `cue=${sawDuel} frozen=${frozen}`)
    for (let i = 0; i < 200 && gs.duelIntro > 0; i++) { step(gs, {}); gs.events.length = 0 }
    const d2 = gs.enemies.find((e) => e.kind === 'duel')
    r.check('S3 #2825: the lieutenant answers when the announce ends — the duel is on', !!d2 && gs.duelIntro === 0, `intro=${gs.duelIntro}`)
}

{ // #2825 item 3: throwers keep thrower's distance — back-pedal, don't brawl
    const gs = makeGame(64)
    gs.billy.inv = CFG.respawnIFrames
    gs.billy.x = 100
    gs.enemies.push({ id: 930, kind: 'duel', x: 120, y: gs.billy.y, face: -1, hp: CFG.duelHp, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: true, knifeUser: true, castCooldown: 99999, attackCooldown: 99999, inv: 0, spinHit: false })
    for (let i = 0; i < 30; i++) { step(gs, {}); gs.events.length = 0 }
    const e = gs.enemies[0]
    r.check('S3 #2825: an armed thrower at punching range back-pedals to a fresh angle instead of trading fists', e && e.x > 130 && gs.billy.lives === 3, `x 120->${e ? e.x.toFixed(0) : 'gone'} lives=${gs.billy.lives}`)
}

{ // #2825 item 7: the yard reports in pine — crates own their sounds
    const hits1 = []
    const gs = makeGame(61)
    gs.billy.inv = CFG.respawnIFrames
    // #7775 gap 3: the quiet street's punch is the hoist's — the wood's voice
    // is proven under the lash (the swing loop is state-agnostic)
    gs.billy.weapon = 'whip'; gs.billy.face = 1
    const bar = gs.barrels.find((q) => q.x === 250)
    gs.billy.x = bar.x - 12; gs.billy.y = bar.y
    for (let i = 0; i < 110 && gs.barrels.includes(bar); i++) { step(gs, { punch: i % 30 === 0 }); hits1.push(...gs.events); gs.events.length = 0 }
    r.check('the street still reports oak — barrels keep barrel_hit/break', hits1.includes('barrel_hit') && !hits1.includes('crate_hit') && !gs.barrels.includes(bar), `hits=${[...new Set(hits1)].join(',')}`)
    const hits2 = []
    const g2 = makeGame(62)
    enterStage4(g2)
    const crate = g2.barrels.find((q) => q.kind === 'crate')
    g2.billy.inv = CFG.respawnIFrames
    g2.billy.weapon = 'whip'; g2.billy.face = 1
    g2.billy.x = crate.x - 12; g2.billy.y = crate.y
    for (let i = 0; i < 100 && g2.barrels.includes(crate); i++) { step(g2, { punch: i % 30 === 0 }); hits2.push(...g2.events); g2.events.length = 0 }
    r.check('S3 #2825: crates speak their own heavier tongue — crate_hit/crate_break, never barrel_*', hits2.includes('crate_hit') && hits2.includes('crate_break') && !hits2.includes('barrel_hit') && !hits2.includes('barrel_break'), `hits=${[...new Set(hits2)].join(',')}`)
}

{ // S3 Marian: locked while the yard's closer lives; two cuts and the run goes home
    const gs = makeGame(45)
    enterStage4(gs)
    // #7745: the leader is the yard's last word — the ropes hold on HIS floor
    gs.waveIdx = 6; gs.waveActive = true; gs.camLock = true; gs.camX = 640   // #7775: Willy's wave is the yard's LAST now
    gs.enemies.push({ id: 921, kind: 'willy', x: 760, y: 150, face: -1, hp: 16, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 999999, attackCooldown: 999999, inv: 0, spinHit: false })
    gs.billy.x = 890; gs.billy.y = gs.marian.y; gs.billy.inv = CFG.respawnIFrames
    for (let i = 0; i < 40; i++) { step(gs, { punch: i % 3 === 0 }); gs.events.length = 0 }
    r.check('S3: the ropes hold while the leader still stands — no rescue on a live floor', gs.marian.cuts === 0 && !gs.marian.freed, `cuts=${gs.marian.cuts}`)
    gs.enemies.length = 0
    for (let i = 0; i < 40 && !gs.marian.freed; i++) { step(gs, { punch: i % 3 === 0 }); gs.events.length = 0 }
    r.check('S3: two punches cut her loose (+1000 and the cabinet says so)', gs.marian.freed && gs.marian.cuts >= 2 && gs.score >= CFG.rescueBonus, `cuts=${gs.marian.cuts} score=${gs.score}`)
    // #9299: the budget carries the card run — the cheer, the banner and the
    // ending's card now sit between the ropes and the reopened street (~400
    // ticks); the assertion is untouched.
    for (let i = 0; i < 600 && !(gs.mode === 'play' && gs.stage === 1); i++) { step(gs, {}); gs.events.length = 0 }
    r.check('S3: the cheer carries the run home — back on Walnuts Street, cleared earned', gs.mode === 'play' && gs.stage === 1 && gs.cleared && gs.marian === null && gs.barrels.every((q) => q.hp === CFG.barrelHp), `mode=${gs.mode} stage=${gs.stage} cleared=${gs.cleared}`)
}

{ // WINNABLE: the honest autopilot clears the street on 12 seeds
    const fails = []
    for (let seed = 1; seed <= 12; seed++) if (runBot(seed).mode !== 'clear') fails.push(seed)
    r.check('winnable: the attract autopilot clears Walnuts Street on seeds 1..12', fails.length === 0, fails.length ? `stuck seeds ${fails.join(',')}` : '12/12')
}

{ // WINNABLE (the whole commission): all four places, the foreman, the machinist, the duel, Marian freed
    const fails = []
    for (let seed = 1; seed <= 12; seed++) {
        const g = runFull(seed)
        if (!(g.cleared && g.mode === 'play' && g.stage === 1)) fails.push(seed)
    }
    r.check('winnable: the FULL run — Walnuts, the site, the factory floor, the hideout, the duel, Marian freed — seeds 1..12', fails.length === 0, fails.length ? `stuck seeds ${fails.join(',')}` : '12/12')
}

{ // #2810 item 6 — the score delta flashes on the HUD when a man goes down
    const gs = makeGame(12)
    gs.enemies.push(mk('williams', gs.billy.x + 14, gs.billy.y, { hp: 1 }))
    step(gs, { b: true }); gs.events.length = 0
    for (let i = 0; i < 12; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('KO flashes the delta: score popup carries the killed man\'s value', gs.scoreFlash && gs.scoreFlash.v === 200, `flash=${gs.scoreFlash && gs.scoreFlash.v}`)
    for (let i = 0; i < 60; i++) step(gs, {})
    r.check('the flash fades out on its own', gs.scoreFlash === null, `flash=${JSON.stringify(gs.scoreFlash)}`)
}

{ // #2882 — chain scoring: takes in a row multiply the payout, capped at ×4
    const gs = makeGame(31)
    const p1 = koPay(gs), p2 = koPay(gs), p3 = koPay(gs), p4 = koPay(gs), p5 = koPay(gs)
    r.check('#2882 a flurry pays: four straight takes climb ×1 ×2 ×3 ×4',
        p1 === 200 && p2 === 400 && p3 === 600 && p4 === 800, `pays=${p1},${p2},${p3},${p4}`)
    r.check('#2882 the escalation caps at ×4 — a fifth take pays the cap, never ×5',
        p5 === 800 && gs.chain === CFG.chainMax, `pay=${p5} chain=${gs.chain}`)
    r.check('#2882 the popup rides the tag: v carries the multiplied delta, m the multiplier',
        !!gs.scoreFlash && gs.scoreFlash.v === 800 && gs.scoreFlash.m === 4, `flash=${JSON.stringify(gs.scoreFlash)}`)
    for (let i = 0; i < CFG.chainWindow + 10; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#2882 the window lapses: ~3 s without a take cools the chain back to zero',
        gs.chain === 0 && gs.chainT === 0, `chain=${gs.chain}/${gs.chainT}`)
    const p6 = koPay(gs)
    r.check('#2882 after a lapse the next take starts fresh at ×1', p6 === 200 && gs.chain === 1, `pay=${p6} chain=${gs.chain}`)
}

{ // #2882 — damage is the full stop, whoever eats it
    const gs = makeGame(32)
    const q1 = koPay(gs)
    r.check('#2882 (setup) the take heats the chain to ×1', q1 === 200 && gs.chain === 1 && gs.chainT > 0, `chain=${gs.chain}/${gs.chainT}`)
    for (let i = 0; i < 30 && gs.billy.state !== 'idle'; i++) { step(gs, {}); gs.events.length = 0 } // let the kick fully resolve — a live swing would bowl over the test's attacker
    gs.billy.inv = 0
    gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    gs.enemies.push(mk('williams', gs.billy.x + 10, gs.billy.y, { state: 'attack', stateT: 1, attackCooldown: 0 }))
    for (let i = 0; i < 8 && gs.billy.lives === 3; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#2882 eating a blow kills a fresh chain dead — the reward is for pressing on untouched',
        gs.billy.lives === 2 && gs.chain === 0 && gs.chainT === 0, `lives=${gs.billy.lives} chain=${gs.chain}/${gs.chainT}`)
    const q2 = koPay(gs)
    r.check('#2882 the chain restarts from ×1 after the hit', q2 === 200 && gs.chain === 1, `pay=${q2} chain=${gs.chain}`)
}

{ // #2882 — the road carries the score, not the streak
    const gs = makeGame(34)
    const a = koPay(gs, 6000)
    enterStage4(gs)
    r.check('#2882 the hideout opens cold: score carried, chain cooled',
        a === 200 && gs.score >= 200 && gs.chain === 0 && gs.chainT === 0, `score=${gs.score} chain=${gs.chain}`)
    const p = koPay(gs, 6500)
    r.check('#2882 takes in the yard start fresh at ×1', p === 200 && gs.chain === 1, `pay=${p} chain=${gs.chain}`)
    // Marian's bonus is not a take — the rescue pays its posted value flat
    const b = gs.score
    gs.waveIdx = WAVES_S3.length; gs.waveActive = false; gs.enemies.length = 0
    gs.camX = 640   // the end-of-yard camera (enterStage4 left it at the gate; the clamp would drag Billy back)
    gs.billy.x = 890; gs.billy.y = gs.marian.y; gs.billy.inv = CFG.respawnIFrames
    for (let i = 0; i < 40 && !gs.marian.freed; i++) { step(gs, { punch: i % 3 === 0 }); gs.events.length = 0 }
    r.check('#2882 the rescue bonus never rides the chain — flat 1000 on a hot board',
        gs.marian.freed && gs.score - b === CFG.rescueBonus && gs.chain === 1, `delta=${gs.score - b} chain=${gs.chain}`)
    // #9299: the budget carries the card run — the cheer, the banner and the
    // ending's card now sit between the ropes and the reopened street (~400
    // ticks); the assertion is untouched.
    for (let i = 0; i < 600 && !(gs.mode === 'play' && gs.stage === 1); i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#2882 Marian goes home with a cool chain too — the loop runs back to ×1',
        gs.mode === 'play' && gs.stage === 1 && gs.chain === 0 && gs.chainT === 0, `stage=${gs.stage} chain=${gs.chain}`)
}

{ // #2882 — steel is not a take: pickups stay flat +100
    const gs = makeGame(35)
    gs.chain = 2; gs.chainT = 60   // hot chain on the board — inventory must not ride it
    gs.pickups.push({ x: gs.billy.x + 6, y: gs.billy.y, kind: 'knife', bob: 0 })
    const b = gs.score
    for (let i = 0; i < 20 && gs.score === b; i++) { step(gs, { right: true }); gs.events.length = 0 }
    r.check('#2882 a weapon pickup pays flat +100 on a hot chain',
        gs.score - b === 100 && gs.chain === 2, `delta=${gs.score - b} chain=${gs.chain}`)
}

{ // #2882 — the chain is sim truth, not juice: it rides the hash
    const gs = makeGame(36)
    const before = stateHash(gs)
    koPay(gs, 7000)
    const hot = stateHash(gs)
    gs.chain = 0
    const cooled = stateHash(gs)
    r.check('#2882 stateHash sees the streak: the same board with a dead chain hashes different',
        hot !== before && cooled !== hot, `before=${before} hot=${hot} cooled=${cooled}`)
}

{ // #2882 — the cabinet announces an escalation (shell cue for the rising blip)
    const gs = makeGame(37)
    koPay(gs, 7500)
    const ev = []
    const before = gs.score
    gs.enemies.push(mk('williams', gs.billy.x + 14, gs.billy.y, { hp: 1, rest: { id: 8000 + gs.tick } }))
    for (let i = 0; i < 60 && gs.score === before; i++) { step(gs, { b: i % 3 === 0 }); ev.push(...gs.events); gs.events.length = 0 }
    r.check('#2882 the second straight take rings a chain cue next to the KO',
        ev.includes('chain') && ev.includes('ko'), `events=${[...new Set(ev)].join(',')}`)
}

{ // #2810 item 3 — Abobo's shoulder charge: telegraph first, and depth still decides
    const gs = makeGame(13)
    gs.billy.inv = 0
    gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    gs.enemies.push(mk('abobo', gs.billy.x + 90, gs.billy.y, { attackCooldown: 0 }))
    const saw = { wind: 0, dash: 0 }
    let windBeforeDash = false
    for (let i = 0; i < 200; i++) {
        step(gs, {}); gs.events.length = 0
        const e = gs.enemies[0]
        if (!e) break
        if (e.state === 'chargewind') { saw.wind = Math.max(saw.wind, e.stateT); if (saw.dash === 0) windBeforeDash = true }
        if (e.state === 'charge') saw.dash = Math.max(saw.dash, e.stateT)
        if (gs.billy.lives < 3 || e.state === 'back') break
    }
    r.check('the giant telegraphs: a beat of running frames precedes the body-check', windBeforeDash && saw.wind >= 14 && saw.dash > 0, `wind=${saw.wind} dash=${saw.dash}`)
    r.check('the body-check on the line takes the life it finds', gs.billy.lives === 2, `lives=${gs.billy.lives}`)
    const g2 = makeGame(13)
    g2.billy.inv = 0
    g2.billy.y = 180
    g2.enemies.push(mk('abobo', g2.billy.x + 40, 168, { state: 'charge', stateT: 3, face: -1 }))
    for (let i = 0; i < 40; i++) { step(g2, {}); g2.events.length = 0 }
    r.check('depth law rides the charge: a committed dash on another lane whooses past', g2.billy.lives === 3, `lives=${g2.billy.lives}`)
    const g3 = makeGame(13)
    g3.billy.inv = 0
    g3.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    g3.billy.y = 180
    g3.enemies.push(mk('abobo', g3.billy.x + 40, 178, { state: 'charge', stateT: 3, face: -1 }))
    for (let i = 0; i < 40; i++) { step(g3, {}); g3.events.length = 0 }
    r.check('and the same dash ON the line lands — the band is real here too', g3.billy.lives === 2, `lives=${g3.billy.lives}`)
}

{ // #2810 item 5 — wave goons march in from off-screen; the enter FSM is visible
    const gs = makeGame(14)
    gs.billy.x = 90 // just past the first trigger
    step(gs, {})
    const fresh = gs.enemies.filter((e) => e.state === 'enter')
    const off = fresh.filter((e) => e.x >= gs.camX + W + 40 || e.x <= gs.camX - 40)
    r.check('a wave opens off-screen, not at the pixel edge', fresh.length > 0 && off.length === fresh.length, `${off.length}/${fresh.length} spawns fully off-screen`)
    for (let i = 0; i < 60; i++) { step(gs, {}); gs.events.length = 0 }
    const visible = gs.enemies.filter((e) => e.state !== 'enter' && e.x > gs.camX && e.x < gs.camX + W)
    r.check('then walks them into the frame before the fight starts', visible.length > 0, `${visible.length} on screen after the march-in`)
}

// ------------------------------------------------------------------ S4 co-op ---
// Issue #2807 stage 4: the second dragon. Jimmy Lee fights beside Billy by
// default (CPU seat), the crowd splits by nearest, both pools must drain for
// game over, and a fallen dragon rides the second wind at the next stage.
{
    const solo = makeGame(5)
    r.check('S4: the sim default is one dragon — S1..S3 law fixtures stay honest', !solo.jimmy && !solo.coop)
    const gs0 = makeGame(5, { coop: true })
    r.check('S4: the red seat stands ready — Jimmy, own bank of three, CPU by default',
        !!gs0.jimmy && gs0.jimmy.tag === 'jimmy' && gs0.jimmy.lives === CFG.lives && gs0.jimmy.human === false && gs0.coop)

    // nearest-dragon commitment
    const gs = makeGame(21, { coop: true })
    gs.waveIdx = 9; gs.camLock = true; gs.camX = 200
    gs.billy.x = gs.camX + 40; gs.billy.y = 140; gs.billy.inv = 999
    gs.jimmy.x = gs.camX + 240; gs.jimmy.y = 190; gs.jimmy.inv = 999
    gs.enemies.push(mk('williams', gs.camX + 260, 190))
    for (let i = 0; i < 30; i++) { step(gs, {}, {}); gs.events.length = 0 }
    r.check('S4: the crowd splits by NEAREST dragon — a thug on Jimmy\'s tail works Jimmy, not the name Billy',
        gs.enemies[0].tgt === 'jimmy' && Math.abs(gs.enemies[0].x - gs.jimmy.x) <= 40,
        // #2851: proxy moved from camX+260 to Jimmy's tail distance — the
        // red seat's jab cadence (#2851) staggers the thug off the spawn
        // edge, which the old camera proxy misread. The law is "works Jimmy",
        // not "stands where he spawned".
        `tgt=${gs.enemies[0].tgt} dx=${(gs.enemies[0].x - gs.jimmy.x).toFixed(0)}`)

    // mid-action commitment: a windup already thrown at Jimmy does not
    // teleport to Billy when Billy struts close
    const gs2 = makeGame(22, { coop: true })
    gs2.waveIdx = 9; gs2.camLock = true; gs2.camX = 200
    gs2.jimmy.x = gs2.camX + 240; gs2.jimmy.y = 190; gs2.jimmy.inv = 0; gs2.jimmy.hp = 1; gs2.jimmy.human = true
    gs2.billy.x = gs2.camX + 40; gs2.billy.y = 140; gs2.billy.inv = 999
    gs2.enemies.push(mk('williams', gs2.camX + 250, 190, { state: 'windup', stateT: 1 }))
    gs2.enemies[0].tgt = 'jimmy'
    for (let i = 0; i < 25; i++) { step(gs2, {}, {}); gs2.events.length = 0 }
    r.check('S4: the commitment holds mid-swing — a blade cocked at Jimmy lands on Jimmy even with Billy walking up',
        gs2.jimmy.lives === CFG.lives - 1 && gs2.billy.lives === CFG.lives, `jimmy ${gs2.jimmy.lives} billy ${gs2.billy.lives}`)

    // arcade lethal wears on BOTH seats, and one seat falling is not the end
    const gs3 = makeGame(23, { coop: true })
    gs3.waveIdx = 9; gs3.camLock = true; gs3.camX = 200
    gs3.jimmy.x = gs3.camX + 240; gs3.jimmy.y = 190; gs3.jimmy.inv = 0; gs3.jimmy.hp = 1; gs3.jimmy.human = true
    gs3.billy.x = gs3.camX + 40; gs3.billy.y = 140; gs3.billy.inv = 999
    gs3.enemies.push(mk('williams', gs3.camX + 248, 190, { state: 'attack', stateT: 2 }))
    gs3.enemies[0].tgt = 'jimmy'
    for (let i = 0; i < 40; i++) { step(gs3, {}, {}); gs3.events.length = 0 }
    r.check('S4: one clean hit takes the seat it finds — Jimmy pays, Billy keeps his bank, the run lives',
        gs3.jimmy.lives === CFG.lives - 1 && gs3.jimmy.inv > 0 && gs3.billy.lives === CFG.lives && gs3.mode === 'play',
        `jimmy ${gs3.jimmy.lives}/${gs3.jimmy.inv}f billy ${gs3.billy.lives} mode=${gs3.mode}`)

    // game over only when BOTH banks are empty
    const gs4 = makeGame(24, { coop: true })
    gs4.jimmy.lives = 0; gs4.jimmy.out = true; gs4.jimmy.state = 'idle'; gs4.jimmy.stateT = 0
    gs4.waveIdx = 9; gs4.camLock = true; gs4.camX = 200
    gs4.billy.x = gs4.camX + 40; gs4.billy.y = 170; gs4.billy.inv = 0; gs4.billy.hp = 1; gs4.billy.lives = 1
    gs4.enemies.push(mk('williams', gs4.camX + 48, 170, { state: 'attack', stateT: 2 }))
    for (let i = 0; i < 40; i++) { step(gs4, {}, {}); gs4.events.length = 0 }
    r.check('S4: the run ends only when both banks run dry — seat down, last Billy life out, GAME OVER',
        gs4.mode === 'gameover', `mode=${gs4.mode}`)
    const gs4b = makeGame(24, { coop: true })
    gs4b.jimmy.lives = 0; gs4b.jimmy.out = true; gs4b.jimmy.state = 'idle'; gs4b.jimmy.stateT = 0
    for (let i = 0; i < 200; i++) { step(gs4b, {}, {}); gs4b.events.length = 0 }
    r.check('S4: an empty bank is not game over — the partner carries the street alone',
        gs4b.mode === 'play', `mode=${gs4b.mode}`)

    // second wind: a drained seat returns with one life when a new stage opens
    const gs5 = makeGame(25, { coop: true })
    gs5.jimmy.lives = 0; gs5.jimmy.out = true; gs5.jimmy.state = 'dying'; gs5.jimmy.stateT = 30
    enterStage2(gs5)
    r.check('S4: second wind — the site opens with both dragons standing, the fallen one on its last life',
        !gs5.jimmy.out && gs5.jimmy.lives === 1 && gs5.stage === 2, `out=${gs5.jimmy.out} lives=${gs5.jimmy.lives}`)

    // Marian's ropes answer EITHER dragon's fists
    const gs6 = makeGame(26, { coop: true })
    enterStage4(gs6)
    gs6.waveIdx = WAVES_S3.length; gs6.enemies = []; gs6.camLock = false; gs6.camX = 640
    gs6.billy.x = 700; gs6.billy.y = 140; gs6.billy.inv = 999          // Billy stays down the yard
    gs6.jimmy.x = gs6.marian.x - 12; gs6.jimmy.y = gs6.marian.y; gs6.jimmy.human = true
    for (let i = 0; i < 60 && !gs6.marian.freed; i++) {
        step(gs6, {}, { punch: gs6.tick % 14 === 0 })
        gs6.events.length = 0
    }
    r.check('S4: Jimmy alone cuts Marian loose — the rescue is a two-man job, either seat\'s fists count',
        gs6.marian.freed && gs6.score >= CFG.rescueBonus && gs6.billy.x < gs6.marian.x - 100,
        `freed=${gs6.marian.freed} score=${gs6.score} billy@${gs6.billy.x}`)

    // thrown steel hits whichever dragon owns the lane
    const gs7 = makeGame(27, { coop: true })
    gs7.waveIdx = 9; gs7.camLock = true; gs7.camX = 200
    gs7.billy.x = gs7.camX + 100; gs7.billy.y = 140; gs7.billy.inv = 999
    gs7.jimmy.x = gs7.camX + 120; gs7.jimmy.y = 190; gs7.jimmy.inv = 0; gs7.jimmy.hp = 1; gs7.jimmy.human = true
    gs7.projectiles.push({ id: 999, x: gs7.camX + 40, y: 190, vx: 3, spin: 0, side: 'goon' })
    for (let i = 0; i < 60; i++) { step(gs7, {}, {}); gs7.events.length = 0 }
    r.check('S4: a cast blade takes the dragon on its lane — Jimmy\'s lane, Jimmy\'s life; Billy off-lane is safe',
        gs7.jimmy.lives === CFG.lives - 1 && gs7.billy.lives === CFG.lives, `jimmy ${gs7.jimmy.lives} billy ${gs7.billy.lives}`)

    // no friendly fire: dragons share a lane and swing without costing each other
    const gs8 = makeGame(28, { coop: true })
    gs8.waveIdx = 9; gs8.camLock = true; gs8.camX = 200
    gs8.billy.x = gs8.camX + 100; gs8.billy.y = 170
    gs8.jimmy.x = gs8.camX + 110; gs8.jimmy.y = 170
    for (let i = 0; i < 40; i++) { step(gs8, { b: gs8.tick % 8 === 0 }, {}); gs8.events.length = 0 }
    r.check('S4: strikes pass beside your own dragon — Billy\'s roundhouse next to Jimmy costs nobody a life',
        gs8.jimmy.lives === CFG.lives && gs8.billy.lives === CFG.lives, `jimmy ${gs8.jimmy.lives} billy ${gs8.billy.lives}`)

    // crowd law grows: three deep with two dragons, still never four; solo stays two
    const crowdProbe = (coop) => {
        const g = makeGame(31, { coop })
        g.waveIdx = 9; g.camLock = true; g.camX = 200
        g.billy.x = g.camX + 100; g.billy.y = 170; g.billy.lives = 9; g.billy.inv = 999
        if (g.jimmy) { g.jimmy.x = g.camX + 108; g.jimmy.y = 176; g.jimmy.lives = 9; g.jimmy.inv = 999 }
        for (let k = 0; k < 4; k++) g.enemies.push(mk('williams', g.camX + 114 + k, 168 + k * 4, { attackCooldown: 0 }))
        let maxAtk = 0
        for (let i = 0; i < 30; i++) {
            step(g, {}, {})
            maxAtk = Math.max(maxAtk, g.enemies.filter((e) => e.state === 'windup' || e.state === 'attack').length)
            g.events.length = 0
        }
        return maxAtk
    }
    const deep3 = crowdProbe(true), deep2 = crowdProbe(false)
    r.check('S4: the crowd law grows with the street — three attackers with two dragons, two with one, never four',
        deep3 === 3 && deep2 === 2, `coop max=${deep3} solo max=${deep2}`)

    // the co-op winnable proof: Billy's proven autopilot + Jimmy's own brain
    const runFullCoop = (seed, max = 90000) => {
        const g = makeGame(seed, { coop: true })
        while (g.tick < max) {
            step(g, autopilot(g), {})
            g.events.length = 0
            if (g.mode === 'gameover') break
            if (g.cleared && g.stage === 1 && g.mode === 'play') break
        }
        return g
    }
    let wins = 0
    for (let seed = 1; seed <= 6; seed++) {
        const g = runFullCoop(seed)
        if (g.cleared && g.stage === 1 && g.mode === 'play') wins += 1
    }
    r.check(`S4 winnable: Billy's autopilot + Jimmy's own brain clear the FULL run on seeds 1..6`, wins === 6, `${wins}/6`)

    // determinism rides the co-op path too
    const coopHash = () => { const g = makeGame(9, { coop: true }); for (let i = 0; i < 400; i++) { step(g, autopilot(g), {}); g.events.length = 0 } return stateHash(g) }
    r.check('S4: the co-op timeline is deterministic — seed + inputs replay to the same hash', coopHash() === coopHash())
}

// --------------------------------------------------- #2833 co-op feel pass ---
{ // the red seat's personality, ear, rescue manners, drop-in edges, and the
  // second-wind return stamp — every polish law the feel pass shipped.
    const gs = makeGame(31, { coop: true })
    gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    // the friend seat sounds like itself: Jimmy's swings bite with a `_b`, Billy's plain
    gs.jimmy.human = true
    gs.jimmy.inv = 999; gs.jimmy.x = 140; gs.jimmy.y = 180
    gs.billy.inv = 999; gs.billy.x = 60; gs.billy.y = 180
    gs.enemies.push(mk('williams', 152, 180, { hp: 30, attackCooldown: 999 }))
    let ev = []
    step(gs, {}, { punch: true }); ev.push(...gs.events); gs.events.length = 0
    for (let i = 0; i < 8; i++) { step(gs, {}, {}); ev.push(...gs.events); gs.events.length = 0 }
    r.check('#2833 audio: the friend seat sounds like itself — Jimmy\'s whoosh and bite carry _b',
        ev.includes('whoosh_b') && ev.includes('jab_b'), ev.join(',')) // #2857: the bare jab's bite is now its own voice
    gs.enemies.push(mk('williams', 72, 180, { hp: 30, attackCooldown: 999 }))
    ev = []
    step(gs, { punch: true }, {}); ev.push(...gs.events); gs.events.length = 0
    for (let i = 0; i < 8; i++) { step(gs, {}, {}); ev.push(...gs.events); gs.events.length = 0 }
    r.check('#2833 audio: Billy stays plain at an ear — the same swing lands unsuffixed',
        ev.includes('whoosh') && ev.includes('hit'), ev.join(','))

    // hang-back: with Billy already locked on, Jimmy circles in at his
    // shoulder instead of piling onto the same goon
    const gs2 = makeGame(32, { coop: true })
    gs2.enemies.length = 0; gs2.barrels.length = 0; gs2.pickups.length = 0
    gs2.enemies.push(mk('williams', 200, 180, { hp: 30, attackCooldown: 999 }))
    gs2.billy.x = 185; gs2.billy.y = 180; gs2.billy.inv = 999
    gs2.jimmy.x = 175; gs2.jimmy.y = 180; gs2.jimmy.inv = 999
    const pAlly = dragonBrain(gs2, gs2.jimmy, gs2.billy)
    const pSolo = dragonBrain(gs2, gs2.jimmy)
    r.check('#2833 hang-back: half a beat behind the first dragon — Jimmy holds outside a scrap Billy is already in',
        pAlly.left && !pAlly.right && pSolo.right && !pSolo.left,
        `ally L=${pAlly.left}/R=${pAlly.right} solo R=${pSolo.right}/L=${pSolo.left}`)

    // calm drift: no goons on the block — the red seat falls in beside his
    // brother instead of marching alone
    const gs3 = makeGame(33, { coop: true })
    gs3.enemies.length = 0; gs3.barrels.length = 0; gs3.pickups.length = 0
    gs3.billy.x = 100; gs3.billy.y = 150; gs3.billy.inv = 999
    gs3.jimmy.x = 90; gs3.jimmy.y = 190; gs3.jimmy.inv = 999
    const dAlly = dragonBrain(gs3, gs3.jimmy, gs3.billy)
    const dSolo = dragonBrain(gs3, gs3.jimmy)
    r.check('#2833 drift: on the quiet street Jimmy matches his brother\'s depth and holds a shoulder gap',
        dAlly.up && !dAlly.right && dSolo.right, `drift U=${dAlly.up}/R=${dAlly.right} solo R=${dSolo.right}`)

    // rescue steel: the duel's last knives outrun their throwers — a cutter
    // walking the ropes still slips the lane before it walks into steel
    const gs4 = makeGame(34, { coop: true })
    enterStage4(gs4)
    gs4.waveIdx = WAVES_S3.length
    gs4.enemies.length = 0
    gs4.billy.x = 880; gs4.billy.y = 170; gs4.billy.inv = 999
    gs4.jimmy.x = 820; gs4.jimmy.y = 170; gs4.jimmy.inv = 999
    gs4.projectiles.push({ id: 1, x: 850, y: 176, vx: -4, spin: 0, side: 'goon' })
    const rPad = dragonBrain(gs4, gs4.jimmy, gs4.billy)
    r.check('#2833 rescue steel: the cutter answers flying blades before walking the ropes (live goons can\'t gate this — rescueReady means the field is empty)',
        (rPad.up || rPad.down) && !rPad.right, `U=${rPad.up}/D=${rPad.down}/R=${rPad.right}`)

    // second wind with a visible stamp: the drained seat returns beside its
    // brother, ghosted, and backAt marks the tick the cabinet blinks it home
    const gs5 = makeGame(35, { coop: true })
    gs5.jimmy.lives = 0; gs5.jimmy.out = true; gs5.jimmy.state = 'dying'; gs5.jimmy.stateT = 0
    enterStage2(gs5)
    r.check('#2833 second wind: the drained seat lands beside its brother, ghosted and stamped (backAt)',
        gs5.jimmy.out === false && gs5.jimmy.lives === 1 && gs5.jimmy.inv > 60 &&
        Math.abs(gs5.jimmy.x - gs5.billy.x) <= 20 && gs5.jimmy.backAt === gs5.tick && gs5.billy.backAt === -9999,
        `out=${gs5.jimmy.out} lives=${gs5.jimmy.lives} inv=${gs5.jimmy.inv} dx=${(gs5.jimmy.x - gs5.billy.x).toFixed(0)} backAt=${gs5.jimmy.backAt}`)

    // drop-in edge: a falling seat takes no input — buttons must not
    // resurrect a drained dragon mid-tumble
    const gs6 = makeGame(36, { coop: true })
    gs6.jimmy.lives = 0; gs6.jimmy.out = true; gs6.jimmy.state = 'dying'; gs6.jimmy.stateT = 0; gs6.jimmy.human = true
    let ev6 = []
    for (let i = 0; i < 12; i++) { step(gs6, {}, { punch: true, b: true, jump: true, right: true, up: true }); ev6.push(...gs6.events); gs6.events.length = 0 }
    r.check('#2833 drop-in edge: no button resurrects a drained dragon mid-tumble',
        gs6.jimmy.out && gs6.jimmy.state === 'dying' && gs6.jimmy.lives === 0 && !ev6.some((e) => e.endsWith('_b')),
        `state=${gs6.jimmy.state} out=${gs6.jimmy.out} blue=${ev6.filter((e) => e.endsWith('_b')).join('|') || 'none'}`)
}

// ------------------------------------------- #2851 partner personality pass ---
{ // the blue seat stops being a mirror: the guardian law, the release law,
  // and the technician's cadence — the personality layer on the ally seat.
    const gs = makeGame(51, { coop: true })
    gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    // Billy is in a thug's grip across the block; a stray sits BEHIND Jimmy.
    const holder = mk('amon', 300, 180, { state: 'grab', attackCooldown: 9999 })
    holder.id = 1400; holder.tgt = 'billy' // mk spreads only over.rest — the grip needs its target
    gs.enemies.push(holder)
    gs.enemies.push(mk('williams', 112, 180, { hp: 30, attackCooldown: 9999 }))
    gs.billy.state = 'grabbed'; gs.billy.grabFrom = holder.id; gs.billy.stateT = 0
    gs.billy.x = 292; gs.billy.y = 180; gs.billy.inv = 999
    gs.jimmy.x = 140; gs.jimmy.y = 180; gs.jimmy.inv = 999
    const gAlly = dragonBrain(gs, gs.jimmy, gs.billy)
    const gSolo = dragonBrain(gs, gs.jimmy)
    r.check('#2851 guardian: a brother in grips outranks my nearest mark — sprint the holder, not the stray',
        gAlly.right && !gAlly.left && gSolo.left && !gSolo.right,
        `guardian L=${gAlly.left}/R=${gAlly.right} mirror L=${gSolo.left}/R=${gSolo.right}`)

    // release law: a partner's fist on the grabber frees the seat — the arcade
    // freed you when the grabber took a hit. The seat is pinned human with an
    // empty pad so mash-escape cannot fake the rescue.
    const gs3 = makeGame(53, { coop: true })
    gs3.enemies.length = 0; gs3.barrels.length = 0; gs3.pickups.length = 0; gs3.projectiles.length = 0
    const holder3 = mk('amon', 200, 180, { state: 'grab', attackCooldown: 99999 })
    holder3.id = 1503; holder3.tgt = 'jimmy' // grip identity lives on tgt, not the reused x-id
    gs3.enemies.push(holder3)
    gs3.jimmy.state = 'grabbed'; gs3.jimmy.grabFrom = holder3.id; gs3.jimmy.stateT = 0
    gs3.jimmy.x = 192; gs3.jimmy.y = 180; gs3.jimmy.inv = 999; gs3.jimmy.human = true
    gs3.billy.x = 188; gs3.billy.y = 180; gs3.billy.inv = 999
    const ev3 = []
    // #8288: the release is read AT THE MOMENT it lands. A freed seat standing
    // idle in front of the reeling holder walk-in grabs him on the very next
    // tick — the close play's own law — so the end-of-loop state is no longer
    // the release's; the release law itself is unchanged (idle, unstuck,
    // iframed, blue sweep, all true on the escape tick).
    let rel3 = null
    for (let i = 0; i < 12; i++) {
        step(gs3, { punch: true }, {}); ev3.push(...gs3.events)
        if (!rel3 && ev3.includes('escape_b')) rel3 = { state: gs3.jimmy.state, grabFrom: gs3.jimmy.grabFrom, inv: gs3.jimmy.inv }
        gs3.events.length = 0
    }
    r.check('#2851 release: the holder takes a red fist and drops his prize — idle, unstuck, iframed, blue sweep',
        !!rel3 && rel3.state === 'idle' && rel3.grabFrom === null && rel3.inv >= 24 &&
        ev3.includes('hit') && ev3.includes('escape_b'),
        `rel=${JSON.stringify(rel3)} ev=${ev3.join(',')}`)

    // cadence split: Billy's hammer is a 9-beat kick; the blue seat jabs-jabs-
    // crosses on a 13-beat (13 ⊥ 9) — at the top of the bar the dragons answer
    // different bars, the tell that the mirror is gone.
    const gs4 = makeGame(54, { coop: true })
    gs4.enemies.length = 0; gs4.barrels.length = 0; gs4.pickups.length = 0; gs4.projectiles.length = 0
    gs4.enemies.push(mk('williams', 150, 180, { hp: 30, attackCooldown: 9999 }))
    gs4.jimmy.x = 140; gs4.jimmy.y = 180; gs4.jimmy.inv = 999
    gs4.billy.x = 60; gs4.billy.y = 150; gs4.billy.inv = 999
    let allyAsks = ''; let soloAsks = ''
    for (let t = 0; t < 13; t++) {
        gs4.tick = t
        const pa = dragonBrain(gs4, gs4.jimmy, gs4.billy)
        const ps = dragonBrain(gs4, gs4.jimmy)
        allyAsks += pa.punch ? 'J' : pa.b ? 'K' : '.'
        soloAsks += ps.b ? 'K' : ps.punch ? 'J' : '.'
    }
    r.check('#2851 cadence: the blue seat jabs-jabs-crosses on 13 while the hammer kicks on 9 — the lockstep mirror is broken',
        allyAsks === 'JJ.JJ.KK.....' && soloAsks === 'KK.......KK..' &&
        allyAsks[0] === 'J' && soloAsks[0] === 'K',
        `blue=${allyAsks} red=${soloAsks}`)
}

// --------------------------------------------- #2857 partner-personality juice ---
// The guardian law reads like game-feel now: a glint while help sprints, a
// flash and relief when the grip breaks, a voice and a wobble that split the
// two schools, and a strut over the fallen. All juice — none of it may move
// stateHash, and each tell must be honest (it stamps only when it is true).
{
    // the glint rides an honest sprint: CPU Jimmy dashes the holder of his
    // brother — speed lines appear while he closes, gone when the rescue lands.
    // (He starts 40px off: the knee timer is 52 ticks, and a full-street sprint
    // would let the pin time out on the fixture, not on the law.)
    const gs = makeGame(57, { coop: true })
    gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    const holder = mk('amon', 300, 180, { state: 'grab', attackCooldown: 99999 })
    holder.id = 1700; holder.tgt = 'billy'
    gs.enemies.push(holder)
    gs.billy.state = 'grabbed'; gs.billy.grabFrom = holder.id; gs.billy.stateT = 0
    gs.billy.x = 292; gs.billy.y = 180; gs.billy.inv = 999
    gs.jimmy.x = 260; gs.jimmy.y = 180; gs.jimmy.inv = 999
    let glint = 0, broke = -1, gripAt = null, reliefSeen = 0
    for (let i = 0; i < 60 && broke < 0; i++) {
        step(gs, {}, {}); gs.events.length = 0
        if (gs.jimmy.guard > 0) glint += 1
        if (gs.billy.state !== 'grabbed' && gs.billy.lives === CFG.lives && broke < 0) broke = i
        if (gs.gripFx) { gripAt = { ...gs.gripFx }; gs.gripFx = null }
        if (gs.billy.relief > 0) reliefSeen = Math.max(reliefSeen, gs.billy.relief)
    }
    r.check('#2857 glint: the rescue wears a trail — guard stamps while the blue seat sprints the holder',
        glint > 0, `glint ticks=${glint}`)
    r.check('#2857 glint decays: the trail is a sprint, not a paint job — it fades once he stops closing',
        gs.jimmy.guard === 0 || gs.jimmy.state === 'grabbed' || gs.jimmy.guard < 8, `guard=${gs.jimmy.guard}`)
    r.check('#2857 relief: the freed seat throws his arms up — relief pose pays the freed dragon',
        broke >= 0 && reliefSeen > 0 && reliefSeen <= 9, `broke@${broke} relief=${reliefSeen}`)
    r.check('#2857 grip-break reports its spot — the shell flashes where the hold broke',
        gripAt !== null && Math.abs(gripAt.x - 300) <= 8 && Math.abs(gripAt.y - 180) <= 8, JSON.stringify(gripAt))

    // the glint is honest: a seat that ignores the grip earns no promise
    const gsH = makeGame(58, { coop: true })
    gsH.enemies.length = 0; gsH.barrels.length = 0; gsH.pickups.length = 0; gsH.projectiles.length = 0
    const holderH = mk('amon', 300, 180, { state: 'grab', attackCooldown: 99999 })
    holderH.id = 1701; holderH.tgt = 'billy'
    gsH.enemies.push(holderH)
    gsH.billy.state = 'grabbed'; gsH.billy.grabFrom = holderH.id; gsH.billy.stateT = 0
    gsH.billy.x = 292; gsH.billy.y = 180; gsH.billy.inv = 999
    gsH.jimmy.x = 140; gsH.jimmy.y = 180; gsH.jimmy.inv = 999; gsH.jimmy.human = true
    let glintIdle = 0
    for (let i = 0; i < 40; i++) { step(gsH, {}, {}); gsH.events.length = 0; if (gsH.jimmy.guard > 0) glintIdle += 1 }
    r.check('#2857 glint is honest — a seat that stands still while its brother dangles promises nothing',
        glintIdle === 0, `glint=${glintIdle}`)

    // the blue jab has its own bite; the red seat's voice is untouched
    const gsV = makeGame(59, { coop: true })
    gsV.enemies.length = 0; gsV.barrels.length = 0; gsV.pickups.length = 0; gsV.projectiles.length = 0
    gsV.jimmy.human = true
    gsV.jimmy.inv = 999; gsV.jimmy.x = 140; gsV.jimmy.y = 180
    gsV.billy.inv = 999; gsV.billy.x = 60; gsV.billy.y = 180
    gsV.enemies.push(mk('williams', 152, 180, { hp: 30, attackCooldown: 9999 }))
    let evB = []
    step(gsV, {}, { punch: true }); evB.push(...gsV.events); gsV.events.length = 0
    for (let i = 0; i < 8; i++) { step(gsV, {}, {}); evB.push(...gsV.events); gsV.events.length = 0 }
    gsV.enemies.push(mk('williams', 72, 180, { hp: 30, attackCooldown: 9999 }))
    let evR = []
    step(gsV, { punch: true }, {}); evR.push(...gsV.events); gsV.events.length = 0
    for (let i = 0; i < 8; i++) { step(gsV, {}, {}); evR.push(...gsV.events); gsV.events.length = 0 }
    r.check('#2857 cadence at an ear: the blue jab snaps as jab_b — technique split from the shared bite',
        evB.includes('jab_b') && !evB.includes('hit_b'), evB.join(','))
    r.check('#2857 cadence at an ear: Billy keeps the shared hit — the split is the blue seat\'s tell, not a renamed cabinet',
        evR.includes('hit') && !evR.includes('jab'), evR.join(','))

    // the wobble: the technician rocks a man wider than the hammer's jab does
    const wobOf = (seat) => {
        const g = makeGame(60 + (seat === 'jimmy' ? 0 : 1), { coop: true })
        g.enemies.length = 0; g.barrels.length = 0; g.pickups.length = 0; g.projectiles.length = 0
        const thug = mk('williams', 152, 180, { hp: 30, attackCooldown: 9999 })
        g.enemies.push(thug)
        if (seat === 'jimmy') { g.jimmy.human = true; g.jimmy.inv = 999; g.jimmy.x = 140; g.jimmy.y = 180; g.billy.inv = 999 }
        else { g.billy.x = 140; g.billy.y = 180; g.billy.inv = 999; g.jimmy.inv = 999 }
        step(g, seat === 'billy' ? { punch: true } : {}, seat === 'jimmy' ? { punch: true } : {})
        let hitTick = 0
        for (let i = 0; i < 14; i++) { step(g, {}, {}); g.events.length = 0; hitTick = Math.max(hitTick, g.enemies[0] ? g.enemies[0].wob || 0 : 0) }
        return { hitTick, settled: thug.wob || 0 }
    }
    const wobB = wobOf('jimmy'), wobR = wobOf('billy')
    // stamps are 7 (blue) / 4 (red); the enemy's own decay tick lands inside
    // the same step, so the observed post-hit max is one below — and the draw
    // maps >5 to the 3px sway, 1..5 to 2px. Deterministic, so pinned exactly.
    r.check('#2857 cadence at a glance: a blue jab rocks the man wider than a red one (3px vs 2)',
        wobB.hitTick === 6 && wobR.hitTick === 3 && wobB.settled === 0 && wobR.settled === 0,
        `blue=${wobB.hitTick} red=${wobR.hitTick}`)

    // post-KO flair: the seat that dropped him poses — and only for a KO
    const gsF = makeGame(62, { coop: true })
    gsF.enemies.length = 0; gsF.barrels.length = 0; gsF.pickups.length = 0; gsF.projectiles.length = 0
    const victim = mk('williams', 56, 180, { hp: 1, attackCooldown: 9999 })
    gsF.enemies.push(victim)
    gsF.billy.x = 40; gsF.billy.y = 180; gsF.billy.inv = 999; gsF.jimmy.inv = 999
    let flairEv = false
    for (let i = 0; i < 14; i++) { step(gsF, { punch: true }, {}); if (gsF.events.includes('flair')) flairEv = true; gsF.events.length = 0 }
    const flourishTop = gsF.billy.flourish
    r.check('#2857 flair: the fist that drops a man poses over him — 20 ticks and a snap, red seat red voice',
        flourishTop > 0 && flourishTop <= 20 && flairEv, `flourish=${flourishTop} flair=${flairEv}`)
    for (let i = 0; i < 25; i++) { step(gsF, {}, {}); gsF.events.length = 0 }
    r.check('#2857 flair expires — the strut is a beat, not a pose lock', gsF.billy.flourish === 0, `flourish=${gsF.billy.flourish}`)
    const gsW = makeGame(63, { coop: true })
    gsW.enemies.length = 0
    gsW.billy.x = 40; gsW.billy.y = 180; gsW.billy.inv = 999; gsW.jimmy.inv = 999
    gsW.barrels.length = 0
    gsW.barrels.push({ id: 991, x: 58, y: 180, hp: 3, shake: 0, kind: 'barrel' })
    // #7775 gap 3: the quiet street's kick is the hurl now — the break's score
    // is proven under the lash (the swing loop is state-agnostic)
    gsW.billy.weapon = 'whip'; gsW.billy.face = 1
    for (let i = 0; i < 90 && gsW.score === 0; i++) { step(gsW, { punch: i % 30 === 0 }, {}); gsW.events.length = 0 }
    r.check('#2857 flair is a KO strut, not a chore — splintered wood pays score but never the pose',
        gsW.score > 0 && gsW.billy.flourish === 0, `score=${gsW.score} flourish=${gsW.billy.flourish}`)

    // steel outranks the rescue: the guardian answers the lane BEFORE sprinting
    // the holder — the ropes-phase law, at the brain
    const gsS = makeGame(64, { coop: true })
    gsS.enemies.length = 0; gsS.barrels.length = 0; gsS.pickups.length = 0; gsS.projectiles.length = 0
    const holderS = mk('amon', 300, 180, { state: 'grab', attackCooldown: 99999 })
    holderS.id = 1702; holderS.tgt = 'billy'
    gsS.enemies.push(holderS)
    gsS.billy.state = 'grabbed'; gsS.billy.grabFrom = holderS.id; gsS.billy.stateT = 0
    gsS.billy.x = 292; gsS.billy.y = 180; gsS.billy.inv = 999
    gsS.jimmy.x = 140; gsS.jimmy.y = 180; gsS.jimmy.inv = 999
    gsS.projectiles.push({ id: 771, x: 180, y: 180, vx: -3, spin: 0, side: 'goon' })
    const pSteel = dragonBrain(gsS, gsS.jimmy, gsS.billy)
    r.check('#2857 steel outranks the sprint — a guardian that runs into a blade is no guardian',
        (pSteel.up || pSteel.down) && !pSteel.right, `L=${pSteel.left} R=${pSteel.right} U=${pSteel.up} D=${pSteel.down}`)

    // juice law: none of these tells may move the cabinet's truth
    const gA = makeGame(65, { coop: true })
    for (let i = 0; i < 300; i++) { step(gA, autopilot(gA), {}); gA.events.length = 0 }
    const pureBefore = stateHash(gA)
    gA.billy.guard = 8; gA.billy.relief = 5; gA.billy.flourish = 12
    gA.jimmy.guard = 3; gA.jimmy.relief = 2; gA.jimmy.flourish = 19
    gA.gripFx = { x: 10, y: 20 }
    if (gA.enemies[0]) gA.enemies[0].wob = 7
    r.check('#2857 juice law — glint/relief/flourish/wob/gripFx never enter stateHash',
        stateHash(gA) === pureBefore)
}

// ---------------- #2889 guardian-read polish — the tells survive the phone ---
// Five render laws, all hash-pure: chevron glints with vertical extent, a
// back-step under the KO strut, a squash beat under every knockdown, the
// relief clock tied to the HUD tag, and a jab voice that no longer beats the
// pickup chime in a phone mix.
{
    // item 1 — the trail is chevrons now. Geometry is the law: a 3-px spine
    // per chevron (the extent a dock-zoomed phone averages into NOTHING was
    // the old 3×2 dash), a deeper sweep than the old 10..18 (a clipped screen
    // edge still leaves marks), shimmer still rides the guard clock, and the
    // shoulder spark keeps its even-tick law.
    const m8 = glintMarks(8)
    const spines8 = m8.filter((q) => q.w === 1 && q.h === 3)
    r.check('#2889 glint is chevrons: both lit marks carry a 3-px vertical spine — the extent a phone cannot average away',
        spines8.length === 2 && m8.length === 11, `spines=${spines8.length} marks=${m8.length}`)
    const deep8 = Math.max(...m8.map((q) => q.x + q.w))
    r.check('#2889 glint reach: the chevron trail sweeps to 25 px behind the seat (the old dashes topped at 21) — a rescue at a screen edge keeps marks on screen',
        deep8 >= 25, `deepest=${deep8}`)
    const m7 = glintMarks(7)
    r.check('#2889 glint shimmer rides the guard clock: an odd tick lights the OTHER chevron and rests the spark (same flicker law, taller marks)',
        m7.length === 5 && m7.every((q) => !q.core), `marks=${m7.length}`)
    r.check('#2889 glint silence: a spent guard paints nothing — the promise ends when the sprint does',
        glintMarks(0).length === 0 && glintMarks(-1).length === 0)

    // item 3 — the strut walks. One step (5 px), zero at both cut ends so
    // nothing snaps when the pose finishes or a swing takes it mid-beat, and
    // the shoulder check is delivered from the new spot, not the old one.
    const dCurve = Array.from({ length: 21 }, (_, f) => flourishDrift(f, 20))
    r.check('#2889 strut drift: zero at both ends of the clock (no snap at finish or on a cut), exactly one step at the peak',
        dCurve[20] === 0 && dCurve[0] === 0 && Math.max(...dCurve) === 5 && dCurve.every((v) => v >= 0),
        dCurve.join(','))
    r.check('#2889 strut drift holds the step through the pose and eases home only in the last ticks (≤1 px on the exit tick — #2942 tail)',
        dCurve[16] === 5 && dCurve[10] === 5 && dCurve[4] === 5 && dCurve[3] <= 4 && dCurve[1] <= 1,
        dCurve.join(','))

    // item 4 — weight at impact: an 8-tick easing flatten at the knockdown
    // beat (the #2897 lesson: an impact flash must survive a slow frame).
    const sq0 = koSquash('down', 0)
    const sq7 = koSquash('down', 7)
    r.check('#2889 KO squash: a knockdown lands FLAT — the impact tick is the widest, lowest frame',
        !!sq0 && Math.abs(sq0.w - 1.18) < 0.01 && Math.abs(sq0.h - 0.7) < 0.01, JSON.stringify(sq0))
    r.check('#2889 squash eases out across the 8-tick beat, then lets go — settled down/stagger/getup/dying wear none (the pin law reads unchanged)',
        !!sq7 && sq7.w > 1 && sq7.w < sq0.w && sq7.h < 1 && sq7.h > sq0.h &&
        koSquash('down', 8) === null && koSquash('stagger', 0) === null &&
        koSquash('getup', 0) === null && koSquash('dying', 0) === null && koSquash('walk', 0) === null)

    // item 2 — the relief clock blinks the 2P tag white. The law is the clock
    // (lit on odd ticks of the 9-count, so it ends exactly with the pose) and
    // the HUD paint (the tag's own ink, nothing else in the strip).
    r.check('#2889 relief blink law: lit on the odd ticks of the 9-count and dark with the pose',
        reliefBlink(9) && reliefBlink(1) && !reliefBlink(8) && !reliefBlink(0) && !reliefBlink(-1))
    const tagInk = (relief) => {
        const gsT = makeGame(31, { coop: true })
        gsT.jimmy.relief = relief
        const ink = []
        const ctx = { fillStyle: '', globalAlpha: 1, drawImage: () => {}, fillRect: (x, y, w, h) => ink.push([x, y, w, h, ctx.fillStyle]) }
        drawHud(ctx, gsT, true)
        // #9153: the tag's cell moved — it rides (254, 19), under its own
        // bank it labels, not the corner beside the 1UP one. #5705: the cell
        // touches the street moon, so the tag rides a dark ring — the color
        // laws below read the glyph ink, the ring is chrome.
        return ink.filter(([x, y, w, h, c]) => c !== '#000' && c !== '#0e131c' && x >= 254 && x + w <= 266 && y >= 19 && y + h <= 26)
    }
    const lit9 = tagInk(9)
    r.check('#2889 the freed red seat tags his own HUD — the 2P glyph paints white on the lit beat',
        lit9.length >= 2 && lit9.every(([, , , , c]) => c === '#ffffff'), `ink=${lit9.length}`)
    const dark8 = tagInk(8)
    r.check('#2889 …and back to seat-red on the dark beat — the blink ends with the pose, the tag does not stay lit',
        dark8.length >= 2 && dark8.every(([, , , , c]) => c === '#ff5a52'), dark8.map((q) => q[4]).join(','))

    // #9153 (scout round 3) — the seat tag rides its OWN bank's column. The
    // `2P` tag used to print at (202, 6), immediately left of the 1UP head
    // bank (214, 8), so a glance at the top row read `2P ■■■` as the second
    // seat's lives; its own bank rode 40px right unlabelled and the
    // headband/gauge colour law was the only disambiguator. The tag now sits
    // under the bank it labels; the old corner cell must stay clear.
    const seatTagInk = (() => {
        const gsT = makeGame(31, { coop: true })
        const ink = []
        const ctx = { fillStyle: '', globalAlpha: 1, drawImage: () => {}, fillRect: (x, y, w, h) => ink.push([x, y, w, h, ctx.fillStyle]) }
        drawHud(ctx, gsT, true)
        return {
            tag: ink.filter(([x, y, w, h, c]) => c !== '#000' && x >= 254 && x + w <= 266 && y >= 19 && y + h <= 26),
            oldCell: ink.filter(([x, y, w, h, c]) => c !== '#000' && x >= 202 && x + w <= 214 && y >= 6 && y + h <= 13),
        }
    })()
    r.check('#9153 the seat tag rides its own bank\'s column — the 2P glyph paints on row two under the blue head bank',
        seatTagInk.tag.length >= 2, `tag ink=${seatTagInk.tag.length}`)
    r.check('#9153 …and the old corner cell stays clear — no seat label beside the red bank to misread as 2P\'s',
        seatTagInk.oldCell.length === 0, `old-cell ink=${seatTagInk.oldCell.length}`)

    // item 5 — the phone mix law, straight off the source: the blue seat's
    // bare jab keeps its F#4 identity (294 Hz) but rides a triangle, so its
    // 3rd harmonic (882 Hz — a 2 Hz beat on the pickup chime's 880 middle
    // note) sits ~9.5 dB lower than the old square left it.
    const idxSrc = readFileSync(join(ROOT, 'src/games/DoubleDragon/index.jsx'), 'utf8')
    const jline = idxSrc.match(/jab_b: \(\) => \{ audioController\.playTone\((\d+), [\d.]+, '(\w+)', ([\d.]+)\)/)
    r.check('#2889 phone mix: the jab keeps note 294 but leaves the square — F#4 on a triangle clears the 660/880/1320 chime band where the square beat it',
        !!jline && jline[1] === '294' && jline[2] === 'triangle', jline ? `${jline[1]} ${jline[2]}` : 'jab_b line not found')
}

// ---------------- #2942 QA on-device pass — the tells measured at phone scale ---
// The forge shipped five render tells; this pass puts numbers on the questions
// the harness had not asked: does the strut survive being CUT (not just end),
// do two lit chevrons stay separate at dock-zoom, how wide is the squash beat
// really, what duty does the relief blink run, and does the jab clear the
// chime band by measured dB (browser leg below), not by waveform name alone.
{
    // item 4 — the cut. #2889 proved the drift CURVE; the paint rode the pose,
    // so a seat that swung mid-strut snapped the whole step home against the
    // planted shadow in one frame (QA repro: −5 → 0 at the punch tick). The law
    // now rides the flourish clock through every state a cut can leave.
    const cutStates = ['punch', 'kick', 'spin', 'throw', 'whip', 'hurt', 'stagger', 'down', 'getup', 'jump']
    const survives = cutStates.every((st) =>
        strutDrift({ flourish: 10, state: st, face: 1 }, 140) === -5 &&
        strutDrift({ flourish: 10, state: st, face: -1 }, 140) === 5) &&
        strutDrift({ flourish: 10, state: 'grabbed', face: 1 }, 140) === 0 &&
        strutDrift({ flourish: 10, state: 'dying', face: 1 }, 140) === 0
    r.check('#2942 the strut survives its cut: a seat that clips the swagger keeps the step-back (drift rides the clock through punch/kick/hurt — only grabs and deaths take it)',
        survives, `states=${cutStates.length}`)
    let prevD = 0, maxStep = 0
    for (let f = 20; f >= 0; f--) {
        const d = strutDrift({ flourish: f, state: f > 12 ? 'punch' : 'idle', face: 1 }, 140)
        maxStep = Math.max(maxStep, Math.abs(d - prevD))
        prevD = d
    }
    r.check('#2942 …and never pops: every drift step ≤2 px and both exits ≤1 px — no 5 px snap against the planted shadow at phone brightness',
        maxStep <= 2 && prevD === 0, `maxStep=${maxStep}`)
    r.check('#2942 strut at the edge: the back-step clamps on-canvas — a KO strutted at the screen end never walks the body past the cull line',
        strutDrift({ flourish: 10, state: 'idle', face: -1 }, W + 30) === 4 &&
        strutDrift({ flourish: 10, state: 'idle', face: 1 }, -30) === -4)

    // item 2 — two lit chevrons at dock zoom: the groups must keep daylight
    // between them even after a 0.5× average (the worst phone binning).
    const cols = glintMarks(8).filter((q) => !q.core).flatMap((q) => Array.from({ length: q.w }, (_, k) => q.x + k)).sort((a, b) => a - b)
    const clusters = []
    for (const c of cols) {
        const top = clusters[clusters.length - 1]
        if (top && c <= top[1] + 1) top[1] = Math.max(top[1], c)
        else clusters.push([c, c])
    }
    const gap = clusters.length === 2 ? clusters[1][0] - clusters[0][1] - 1 : -1
    const half = [...new Set(cols.map((c) => Math.floor(c / 2)))].sort((a, b) => a - b)
    const hcl = []
    for (const c of half) {
        const top = hcl[hcl.length - 1]
        if (top && c <= top[1] + 1) top[1] = Math.max(top[1], c)
        else hcl.push([c, c])
    }
    r.check('#2942 chevrons never fuse: the two lit marks keep a 9-px daylight gap native and stay two separate clusters at 0.5× phone binning — the trail reads as motion, never a solid line',
        clusters.length === 2 && gap >= 8 && hcl.length === 2 && hcl[1][0] - hcl[0][1] - 1 >= 2,
        `gap=${gap} half-clusters=${hcl.length}`)

    // item 5 — the relief tag blink: five lit of a nine-count (~150 ms burst)
    // is one attention event — registers peripherally, too short to strobe.
    const litN = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(reliefBlink).length
    r.check('#2942 tag blink measures as one flash-event: 5 lit ticks of the 9-count (duty ≈0.55, burst ≤167 ms) — peripheral-legible, under the HUD-fault strobe window',
        litN === 5 && 5 / 9 >= 0.4 && 5 / 9 <= 0.65, `lit=${litN}/9`)

    // item 3 — the squash beat: 8 painted frames = 133 ms at 60 fps, inside
    // the classic 100–200 ms impact window AND ≥ the #2897 paint-survival
    // floor — the phone-fallback of 6 ticks is the wrong knob on every box.
    const beat = Array.from({ length: 10 }, (_, t) => koSquash('down', t) !== null)
    r.check('#2942 squash beat measured: exactly 8 painted frames (≈133 ms) — inside the 100–200 ms classic window and ≥ the #2897 floor; the 6-tick fallback is ruled out',
        beat.slice(0, 8).every(Boolean) && !beat[8] && !beat[9], beat.map((v) => (v ? '#' : '.')).join(''))
}

// ------------------------------------------------------- p2 pad seat (#2860) ---
// Two humans at one keyboard are always cramped — this seat lifts a friend's
// own pad (or linked phone) onto the blue dragon with no keyboard at all.
// The law: slot 2 merges with the keyboard's P2 keys (either drives, both
// together union); A jumps, B kicks, the third channel (`boost` — square /
// triangle / LB on a pad, Y on a phone) punches; any live input takes the
// seat for the run exactly like the WASD drop-in. And the slotcheck law:
// same stream, kb or pad, ⇒ same state hash — translation lives in p2Merge
// alone.

console.log('p2 pad seat (#2860)')
{
    const kbIdle = { l: false, r: false, u: false, d: false, j: false, k: false, p: false }

    const kbOnly = p2Merge({ l: true, r: false, u: false, d: true, j: true, k: true, p: true }, null)
    r.check('#2860 kb-only stream is byte-identical to the pre-pad shell (V jump / G kick / F punch)',
        kbOnly.left && kbOnly.down && kbOnly.a && kbOnly.b && kbOnly.punch && !kbOnly.right && !kbOnly.up,
        JSON.stringify(kbOnly))

    clearAllSlots()
    for (const f of ['right', 'up', 'a', 'boost']) pressSlot(2, f)
    const padOnly = p2Merge(kbIdle, slotPad(2, 'dpad'))
    r.check('#2860 pad-only stream drives walk + A jump + third-action punch through the slot layer',
        padOnly.right && padOnly.up && padOnly.a && padOnly.punch && !padOnly.b && !padOnly.left,
        JSON.stringify(padOnly))
    clearAllSlots()

    pressSlot(2, 'left')
    const union = p2Merge({ ...kbIdle, r: true }, slotPad(2, 'dpad'))
    clearAllSlots()
    r.check('#2860 keyboard and pad union — two friends on one machine never silence each other',
        union.left && union.right, JSON.stringify(union))

    pressSlot(2, 'b')
    const kick = p2Merge(kbIdle, slotPad(2, 'dpad'))
    clearAllSlots()
    r.check('#2860 B is the kick — the pad reaches the sim shape complete', kick.b === true, JSON.stringify(kick))

    pressSlot(2, 'boost')
    const activeBoost = slotActive(2)
    clearAllSlots()
    r.check('#2860 the punch key counts as live input — a boost-only press wakes slot 2 (seats the friend)',
        activeBoost === true)

    const gsSeat = makeGame(77, { coop: true })
    const took1 = p2Seat(gsSeat, true)
    const took2 = p2Seat(gsSeat, true)
    r.check('#2860 seat law: the first live input seats the human, the chime pays once',
        took1 === true && took2 === false && gsSeat.jimmy.human === true)
    const gsSolo = makeGame(78, { coop: false })
    const soloHit = p2Seat(gsSolo, true)
    const gsOut = makeGame(79, { coop: true })
    gsOut.jimmy.out = true
    const outHit = p2Seat(gsOut, true)
    const idleHit = p2Seat(makeGame(80, { coop: true }), false)
    r.check('#2860 seat law: solo declines, a fallen dragon is not resurrected by a wiggle, idle seats nobody',
        soloHit === false && gsSolo.jimmy === null && outHit === false && gsOut.jimmy.human === false && idleHit === false)

    // equivalence: 240 ticks of scripted directions and verbs run twice on
    // seed 91 — once through the keyboard's P2 booleans, once written into
    // slot 2 the way the bridge/phone writes them (jump→a, kick→b, punch→
    // boost). Same seat, same world, hash after hash.
    const STREAM = Array.from({ length: 240 }, (_, i) => ({
        l: i % 53 < 12, r: i % 53 >= 18 && i % 53 < 34,
        u: i % 71 < 15, d: i % 71 >= 22 && i % 71 < 30,
        j: i % 37 < 3, k: i % 23 < 2, p: i % 41 < 2,
    }))
    const runSeat = (viaSlot) => {
        const gs = makeGame(91, { coop: true })
        gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
        gs.jimmy.human = true
        clearAllSlots()
        const hashes = []
        let jumped = false, kicked = false, punched = false
        const x0 = gs.jimmy.x
        for (let i = 0; i < STREAM.length; i++) {
            const s = STREAM[i]
            if (viaSlot) {
                const map = { left: s.l, right: s.r, up: s.u, down: s.d, a: s.j, b: s.k, boost: s.p }
                for (const [f, v] of Object.entries(map)) { if (v) pressSlot(2, f); else releaseSlot(2, f) }
            }
            const merged = viaSlot ? p2Merge(kbIdle, slotPad(2, 'dpad')) : p2Merge(s, null)
            step(gs, {}, merged)
            gs.events.length = 0
            if (gs.jimmy.z > 0) jumped = true
            if (gs.jimmy.state === 'kick') kicked = true
            if (gs.jimmy.state === 'punch') punched = true
            hashes.push(stateHash(gs))
        }
        clearAllSlots()
        return { hashes, moved: gs.jimmy.x - x0, jumped, kicked, punched }
    }
    const viaKb = runSeat(false)
    const viaPad = runSeat(true)
    const same = viaKb.hashes.length === viaPad.hashes.length && viaKb.hashes.every((h, i) => h === viaPad.hashes[i])
    r.check('#2860 same stream, kb or slot 2, lands on the same world (240-tick hash equivalence)',
        same, `first divergence tick ${viaKb.hashes.findIndex((h, i) => h !== viaPad.hashes[i])}`)
    r.check('#2860 the pad stream is alive in the sim — walk, hop, kick and punch off pad fields alone',
        viaPad.jumped && viaPad.kicked && viaPad.punched && viaPad.moved > 0,
        `moved ${viaPad.moved.toFixed(0)}px jump=${viaPad.jumped} kick=${viaPad.kicked} punch=${viaPad.punched}`)
}

// ----------------------------------------- #2891 the opening: the kidnapping ---
// The movie gates the street, tells the story, and lifts the curtain on an
// UNTOUCHED stage. The laws: the cast wears negative ids and consumes no rng;
// no fight rule bites during the caption; skip lands clean; and the run that
// watched the whole movie is bit-identical to the run that never played one
// (hash parity against the plain makeGame) — a prologue, not a parallel game.
{
    const mkRun = (seed, { coop = false, skipAt = -1, cap = 5000 } = {}) => {
        const gs = makeGame(seed, { coop, intro: true })
        const ev = []
        const seen = { maxBillyX: -1, maxJimmyX: -1, grabbedAt: -1, dyingBilly: -1, downBilly: -1, dyingJimmy: -1, waveLeak: false, camMoved: false, livesLost: false }
        while (gs.intro && gs.tick < cap) {
            const pad = skipAt >= 0 && gs.intro.t === skipAt ? { punch: true } : {}
            step(gs, pad)
            ev.push(...gs.events); gs.events.length = 0
            const I = gs.intro
            if (I) {
                const t = I.t
                seen.maxBillyX = Math.max(seen.maxBillyX, gs.billy.x)
                if (gs.jimmy) seen.maxJimmyX = Math.max(seen.maxJimmyX, gs.jimmy.x)
                if (I.marian.grabbed && seen.grabbedAt < 0) seen.grabbedAt = t
                if (gs.billy.state === 'dying' && seen.dyingBilly < 0) seen.dyingBilly = t
                if (gs.billy.state === 'down' && seen.downBilly < 0) seen.downBilly = t
                if (gs.jimmy && gs.jimmy.state === 'dying' && seen.dyingJimmy < 0) seen.dyingJimmy = t
                if (gs.waveActive || gs.enemies.some((e) => e.id > 0) || gs.camX !== 0) seen.waveLeak = true
            }
            if (gs.billy.lives < 3 || (coop && gs.jimmy.lives < 3)) seen.livesLost = true
        }
        return { gs, ev, seen }
    }

    r.check('#2891 default OFF — makeGame drives law-clean runs; the movie is opt-in',
        makeGame(7).intro === null && makeGame(7, { coop: true }).intro === null, 'plain runs carry no intro')
    const armed = makeGame(7, { coop: true, intro: true })
    r.check('#2891 arms on request — the cast waits off-frame in negative ids, the victim on the street, mode untouched',
        armed.intro && armed.intro.t === 0 && armed.enemies.length === 4 &&
        armed.enemies.every((e) => e.id < 0 && e.x > W) && armed.intro.marian.x === 300 && armed.mode === 'play',
        `t=${armed.intro && armed.intro.t} ids=${armed.enemies.map((e) => e.id).join(',')}`)

    const a = mkRun(7, { coop: true })
    const ORDER = ['wave', 'scream', 'grabbed', 'ko', 'hit_hard', 'taken', 'stage']
    const idx = ORDER.map((k) => a.ev.indexOf(k))
    r.check('#2891 the story tells itself in order — gang arrives, Marian cries, the giant takes her, the dragons land two KOs, the swarm answers, the crime is named, the street opens',
        idx.every((v) => v >= 0) && idx.every((v, i) => i === 0 || v > idx[i - 1]), `order=${idx.join(',')}`)
    r.check('#2891 the gates hold — the charge crosses wave 1\'s trigger line, yet no fight rule bites: no wave, no camera, no life spent in the movie',
        a.seen.maxBillyX > 90 && !a.seen.waveLeak && !a.seen.livesLost, `maxX=${a.seen.maxBillyX.toFixed(0)} leak=${a.seen.waveLeak} lives=${a.gs.billy.lives}/${a.gs.jimmy.lives}`)
    r.check('#2891 the snatch reads — Marian is lifted exactly at grabAt and the HELP bubble goes up with her',
        a.seen.grabbedAt === INTRO.grabAt, `grabbedAt=${a.seen.grabbedAt} vs ${INTRO.grabAt}`)
    r.check('#2891 the KOs are the dragons\' own — both windup Williams eat a fighter KO during the movie',
        a.ev.filter((e) => e === 'ko').length === 2, `kos=${a.ev.filter((e) => e === 'ko').length}`)
    r.check('#2891 the swarm lands — Billy and Jimmy each eat the dying beat (a scripted beating, never a scored death)',
        a.seen.dyingBilly > 0 && a.seen.downBilly > a.seen.dyingBilly && a.seen.dyingJimmy > a.seen.dyingBilly,
        `billy ${a.seen.dyingBilly}->down ${a.seen.downBilly}, jimmy ${a.seen.dyingJimmy}`)
    const ab = makeGame(7, { coop: true, intro: true })
    while (ab.intro && ab.intro.t < INTRO.takenAt) { step(ab, {}); ab.events.length = 0 }
    const abobo = ab.intro.goons[3]
    r.check('#2891 the gang leaves east with the prize — Abobo is off the frame carrying Marian at the caption',
        abobo.x > W + 20 && ab.intro.marian.grabbed && Math.abs(ab.intro.marian.x - abobo.x) < 1 && ab.intro.takenT > 0,
        `abobo=${abobo.x.toFixed(0)} marian=${ab.intro.marian.x.toFixed(0)} takenT=${ab.intro.takenT}`)
    step(ab, {}); ab.events.length = 0
    r.check('#2891 the caption is brief — MARIAN TAKEN! stands its beat and clears before the curtain lifts',
        ab.intro.takenT === INTRO.takenShown - 2, `takenT=${ab.intro.takenT}`)

    { // #2897 polish: the caption moment — white flash, back-row hold, straggler exit
        const gs = makeGame(7, { coop: true, intro: true })
        let flashTop = -1, flashDecay = true, strag = null, goneAt = -1
        while (gs.intro) {
            step(gs, {}); gs.events.length = 0
            if (!gs.intro) break
            const t = gs.intro.t
            if (t === INTRO.takenAt) flashTop = gs.intro.flashT
            if (t > INTRO.takenAt && t <= INTRO.takenAt + INTRO.flash - 1 && gs.intro.flashT !== INTRO.takenAt + INTRO.flash - t) flashDecay = false
            if (t === INTRO.takenAt + INTRO.takenShown) strag = { x: gs.intro.goons[1].x, st: gs.intro.goons[1].state }
            if (goneAt < 0 && gs.intro.goons[1].x >= W + 50) goneAt = t
        }
        r.check('#2897 the caption punches in — the street lights white for a decaying beat when the crime is named',
            flashTop === INTRO.flash && flashDecay && INTRO.flash >= 2, `flashTop=${flashTop} decay=${flashDecay}`)
        r.check('#2897 the caption holds for the back row — two seconds on screen, still clearing well before the curtain',
            INTRO.takenShown >= 120 && INTRO.takenAt + INTRO.takenShown <= INTRO.total - 18, `hold=${INTRO.takenShown} end=${INTRO.takenAt + INTRO.takenShown}/${INTRO.total}`)
        r.check('#2897 a straggler walks it out — the last gang member is mid-exit, legs still cycling, as the caption clears',
            !!strag && strag.st === 'walk' && strag.x > W && strag.x < W + 50, `am=${strag ? `${strag.x.toFixed(0)}/${strag.st}` : 'gone'}`)
        r.check('#2897 …and off the street before the curtain — no man left mid-frame when the stage takes over',
            goneAt > 0 && goneAt <= INTRO.total - 6, `goneAt=${goneAt} total=${INTRO.total}`)
    }

    // the curtain law: after the movie the street is EXACTLY the plain stage
    r.check('#2891 curtain law — the run that watched the movie is bit-identical to the run that never played one (stateHash parity)',
        stateHash(a.gs) === stateHash(makeGame(7, { coop: true })), `hash=${stateHash(a.gs)} vs ${stateHash(makeGame(7, { coop: true }))}`)
    const fresh = makeGame(7, { coop: true })
    r.check('#2891 the movie consumes nothing from the seeded stream — rng word and id counter untouched',
        a.gs.rngState === fresh.rngState && a.gs.nextId === fresh.nextId, `rng=${a.gs.rngState}/${fresh.rngState} nextId=${a.gs.nextId}/${fresh.nextId}`)
    r.check('#2891 spawn truth after the curtain — seats at 24/40 on the walk line (the cabinet\'s order, #10252: P1 left), fresh i-frames, wave 0, stage 1, tick rewound to 0',
        a.gs.intro === null && a.gs.tick === 0 && a.gs.billy.x === 24 && a.gs.billy.y === INTRO.walkY &&
        a.gs.billy.state === 'idle' && a.gs.billy.inv === CFG.respawnIFrames && a.gs.jimmy.x === 40 &&
        a.gs.enemies.length === 0 && a.gs.waveIdx === 0 && a.gs.stage === 1 && a.gs.mode === 'play',
        `tick=${a.gs.tick} x=${a.gs.billy.x} lives=${a.gs.billy.lives}`)
    const solo = mkRun(7)
    r.check('#2891 the movie plays solo too — Billy swings the opening single-handed and the stage still opens clean',
        solo.gs.intro === null && stateHash(solo.gs) === stateHash(makeGame(7)), `hash=${stateHash(solo.gs)}`)

    // skip law
    const sk = mkRun(7, { coop: true, skipAt: 40 })
    r.check('#2891 any input after the grace beat lifts the curtain — and lands clean on spawn truth',
        sk.gs.intro === null && sk.gs.tick <= 41 && sk.gs.billy.x === 24 && sk.gs.enemies.length === 0 && sk.ev.includes('stage'),
        `tick=${sk.gs.tick} x=${sk.gs.billy.x}`)
    r.check('#2891 a skipped movie is equally residue-free — hash parity with the plain stage',
        stateHash(sk.gs) === stateHash(makeGame(7, { coop: true })), `hash=${stateHash(sk.gs)}`)
    const early = makeGame(7, { coop: true, intro: true })
    for (let i = 0; i < 10; i++) step(early, {})
    step(early, { punch: true })
    r.check('#2891 grace honored — a frantic press inside the settling beat cannot cut the story short',
        early.intro !== null && early.intro.t === 11, `t=${early.intro && early.intro.t}`)

    // after the curtain the street is simply the game
    {
        const post = mkRun(7, { coop: true })
        let n = 0
        while (!post.gs.waveActive && post.gs.mode === 'play' && n < 400) { step(post.gs, { right: true }); post.gs.events.length = 0; n += 1 }
        r.check('#2891 after the curtain the street is the game — walking right opens wave 1 exactly as before',
            post.gs.waveActive && post.gs.enemies.length > 0, `waveActive=${post.gs.waveActive} n=${n}`)
    }
}

// --------------------------------- #2874 first-timer pass: the cost READS ------
{
    // Key strip: the cabinet finally names its keys. Words are pinned, not
    // just "something drew" — a strip without the keys is decoration.
    const gt = makeGame(3, { coop: true })
    r.check('#2874 the key strip names every control — walk/punch/kick/jump with their keys',
        ['ARROWS WALK', 'Z PUNCH', 'X KICK', 'SPACE JUMP'].every((w) => TIP.includes(w)), TIP)
    r.check('#2874 the strip rides the fresh run and steps down (~5 s of play)',
        gt.tipT === CFG.tipHold, `tipT=${gt.tipT}`)
    step(gt, {}, {}); step(gt, {}, {})
    r.check('#2874 the strip counts down with the street (and freezes through the movie)',
        gt.tipT === CFG.tipHold - 2, `tipT=${gt.tipT}`)
    const gm = makeGame(3, { coop: true, intro: true })
    step(gm, {}, {})
    r.check('#2874 the movie never spends the strip — it waits for the street',
        gm.tipT === CFG.tipHold, `tipT=${gm.tipT}`)

    // #8862 scout — the touch strip names a walk surface the glass DRAWS. The
    // phone legs read the chip "PAD · D-PAD" under a "STICK WALKS" strip: the
    // stick is not among the pad types this game declares, so the old verb
    // taught a thumb to hunt a control that never appears on the glass. The
    // law is two pins: the declaration may only offer types that draw a d-pad
    // as the walk surface, and the strip's verb must name that surface.
    const gamesSrc = readFileSync(new URL('../src/config/games.js', import.meta.url), 'utf8')
    const ddBlock = gamesSrc.slice(gamesSrc.indexOf("path: '/double-dragon'"))
    const supTypes = ((ddBlock.match(/supports: \[([^\]]*)\]/) || [])[1] || '')
        .split(',').map((s) => s.trim().replace(/'/g, '')).filter(Boolean)
    // padTypes: 'dpad' draws the cross, 'full' the d-pad + stick inboard —
    // both walk on the d-pad. 'stick'/'pointer'/'tilt' walk on other surfaces;
    // a declaration that ever offers one makes the verb a lie, and this pin
    // goes red so the strip is rewritten with it.
    const DPAD_WALKERS = ['dpad', 'full']
    r.check('#8862 every pad type the game declares walks on the d-pad — the strip\'s verb stays true',
        supTypes.length > 0 && supTypes.every((t) => DPAD_WALKERS.includes(t)), `supports=${supTypes.join(',') || 'none'}`)
    r.check('#8862 the touch strip names that surface — D-PAD, not a stick the glass never draws',
        TIP_TOUCH.startsWith('D-PAD WALKS') && ['JUMP', 'KICK', 'PUNCH'].every((w) => TIP_TOUCH.includes(w)), TIP_TOUCH)

    // The knockdown beat: a life costs a VISIBLE fall, then the old remount.
    const gk = makeGame(7, { coop: true })
    gk.billy.inv = 0
    gk.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
    const hitX = gk.billy.x
    gk.enemies.push({ id: gk.nextId++, kind: 'williams', x: hitX + 8, y: gk.billy.y, face: -1, hp: 4, state: 'attack', stateT: 2, anim: 0, hasStick: false, stickDropped: false, attackCooldown: 60, inv: 0, spinHit: false })
    step(gk, {}, {})
    r.check('#2874 a lost life drops the seat flat where it fell — the beat before the remount',
        gk.billy.lives === 2 && gk.billy.state === 'down' && gk.billy.knock === CFG.respawnKnock && gk.billy.x === hitX,
        `lives=${gk.billy.lives} state=${gk.billy.state} knock=${gk.billy.knock}`)
    r.check('#2874 the loss shows in the HUD — a LIVES flash names the seat',
        gk.livesFx && gk.livesFx.tag === 'billy' && gk.livesFx.t === CFG.livesFlash,
        `livesFx=${gk.livesFx && gk.livesFx.tag}/${gk.livesFx && gk.livesFx.t}`)
    for (let i = 0; i < CFG.respawnKnock; i++) step(gk, {}, {})
    r.check('#2874 the beat ends the old way — remount at the spawn with the mercy flicker',
        gk.billy.state === 'idle' && gk.billy.knock === 0 && Math.abs(gk.billy.x - (gk.camX + 30)) < 9 && gk.billy.inv > 60,
        `state=${gk.billy.state} x=${gk.billy.x.toFixed(0)} inv=${gk.billy.inv}`)
    for (let i = 0; i < CFG.livesFlash; i++) step(gk, {}, {})
    r.check('#2874 the LIVES flash clears on its own clock (~1.5 s)', gk.livesFx === null, `livesFx=${gk.livesFx && gk.livesFx.t}`)
    const gk2 = makeGame(7)
    gk2.billy.lives = 1; gk2.billy.hp = 1; gk2.billy.inv = 0
    gk2.enemies.push({ id: gk2.nextId++, kind: 'williams', x: gk2.billy.x + 8, y: gk2.billy.y, face: -1, hp: 4, state: 'attack', stateT: 2, anim: 0, hasStick: false, stickDropped: false, attackCooldown: 60, inv: 0, spinHit: false })
    step(gk2, {}, {})
    r.check('#2874 game over still costs nothing extra — the last life keeps the dying law, and still flashes',
        gk2.mode === 'gameover' && gk2.billy.state === 'dying' && gk2.livesFx && gk2.livesFx.tag === 'billy',
        `mode=${gk2.mode} state=${gk2.billy.state} fx=${gk2.livesFx && gk2.livesFx.tag}`)
    const gs2 = makeGame(9)
    gs2.billy.knock = 20
    enterStage2(gs2)
    r.check('#2874 second wind cancels a pending beat — the new stage walks on immediately',
        gs2.billy.knock === 0 && gs2.billy.state === 'idle', `knock=${gs2.billy.knock} state=${gs2.billy.state}`)

    // Hits SHOW: landed blows flash the man white (progress before the KO).
    const gf = makeGame(11, { coop: true })
    const ef = { id: gf.nextId++, kind: 'williams', x: gf.billy.x + 12, y: gf.billy.y, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 999, attackCooldown: 999, inv: 0, spinHit: false }
    gf.enemies.push(ef)
    let flashed = -1
    for (let i = 0; i < 10; i++) {
        step(gf, i === 0 ? { punch: true } : {}, {})
        if (flashed < 0 && ef.hp < ENEMY_DEF.williams.hp) flashed = ef.flash
    }
    r.check('#2874 every landed blow lights the man — the hit flashes where it bit',
        flashed >= 4 && flashed <= 6, `hp=${ef.hp} flash@land=${flashed}`)

    // Juice purity: none of the new reads may ride the hash (#2810 flash law).
    const hp1 = stateHash(gf)
    gf.tipT += 123; gf.livesFx = { tag: 'jimmy', t: 9 }; ef.flash += 7; gf.billy.knock += 5
    r.check('#2874 all four new tells are hash-pure — juice never enters stateHash',
        stateHash(gf) === hp1, `${hp1} vs ${stateHash(gf)}`)
}

// -------------------------------------- #2935 weight-true knockback ---
{
    // One man on Billy's line, one clean strike, measure the slide. hp is set
    // so the target survives the probe — the measurement is MOVEMENT, not the
    // kill. Hands come off after the strike; the impulse finishes on its own.
    const knockRig = (seed, verb, kind = 'williams', extra = {}) => {
        const gs = makeGame(seed)
        gs.billy.inv = CFG.respawnIFrames
        gs.billy.x = 160 // mid-stage: the shove law is tested where both sides have room, not at the spawn corner (#10252 moved the seat)
        const e = mk(kind, extra.x ?? gs.billy.x + (extra.left ? -14 : 14), extra.y ?? gs.billy.y,
            { hp: 30, attackCooldown: 9999, castCooldown: 99999 })
        gs.enemies.push(e)
        if (extra.face) gs.billy.face = extra.face
        if (extra.weapon) gs.billy.weapon = extra.weapon
        const x0 = e.x, y0 = e.y
        let peak = 0
        for (let i = 0; i < 40; i++) {
            const pad = {}
            if (verb === 'punch' && i === 0) pad.punch = true
            if (verb === 'kick' && i === 0) pad.b = true
            if (verb === 'jumpkick') { if (i === 0) pad.a = true; if (i === 9) pad.b = true }
            step(gs, pad); gs.events.length = 0
            // peak displacement in the shove's direction — a man walks back
            // toward you after the stagger, and that footwork is not the hit
            const d = e.x - x0
            peak = Math.max(peak, extra.left ? -d : d)
        }
        return { d: peak, dy: e.y - y0, hp: e.hp, e }
    }

    const jab = knockRig(51, 'punch')
    const kick = knockRig(51, 'kick')
    const fly = knockRig(51, 'jumpkick')
    const big = knockRig(51, 'kick', 'abobo', { hp: 40 })
    r.check('#2935 weight ladder: a kick drives a man back farther than a jab drives him',
        jab.hp === 29 && kick.hp === 28 && kick.d > 2 && kick.d > jab.d + 1, `jab=${jab.d.toFixed(1)} kick=${kick.d.toFixed(1)}`)
    r.check('#2935 the flying knee is the biggest shove on the shelf',
        fly.hp === 27 && fly.d > kick.d + 1, `kick=${kick.d.toFixed(1)} jumpkick=${fly.d.toFixed(1)}`)
    r.check('#2935 mass is real: Abobo takes the same kick a third shallower',
        big.hp === 28 && big.d > 0.5 && big.d * 1.4 < kick.d, `williams=${kick.d.toFixed(1)} abobo=${big.d.toFixed(1)}`)
    r.check('#2935 the depth axis is never the push axis — no strike, any weight, moves a man across lanes',
        jab.dy === 0 && kick.dy === 0 && fly.dy === 0 && big.dy === 0, `dy=${jab.dy}/${kick.dy}/${fly.dy}/${big.dy}`)
    r.check('#2935 the shove runs AWAY from the striker: a man left of Billy slides left',
        knockRig(52, 'punch', 'williams', { left: true, face: -1 }).d > 2, `d=${knockRig(52, 'punch', 'williams', { left: true, face: -1 }).d.toFixed(1)}`)

    { // the spin boots both ways — and shoves both ways
        const gs = makeGame(53)
        gs.billy.inv = CFG.respawnIFrames
        gs.billy.x = 160 // mid-stage: the outward shove needs room on both sides (#10252 moved the seat to the corner)
        const L = mk('williams', gs.billy.x - 16, gs.billy.y, { hp: 30, attackCooldown: 9999, face: 1 })
        const R = mk('williams', gs.billy.x + 16, gs.billy.y, { hp: 30, attackCooldown: 9999 })
        gs.enemies.push(L, R)
        const lx0 = L.x, rx0 = R.x
        for (let i = 0; i < 40; i++) { step(gs, i === 0 ? { b: true } : {}); gs.events.length = 0 }
        r.check('#2935 the spin back-heel shoves the crowd outward — left goes left, right goes right',
            L.hp < 30 && R.hp < 30 && L.x < lx0 - 2 && R.x > rx0 + 2, `L=${(L.x - lx0).toFixed(1)} R=${(R.x - rx0).toFixed(1)}`)
    }

    { // props hold: a man punched at a barrel is pressed against the wood, never through it
        const gs = makeGame(54)
        gs.billy.inv = CFG.respawnIFrames
        const bar = gs.barrels.find((q) => q.x === 250)
        const e = mk('williams', bar.x - 14.5, bar.y, { hp: 30, attackCooldown: 9999 })
        gs.enemies.push(e)
        gs.billy.x = bar.x - 29; gs.billy.y = bar.y; gs.billy.face = 1
        const x0 = e.x
        let through = false
        for (let i = 0; i < 40; i++) { step(gs, i === 0 ? { punch: true } : {}); gs.events.length = 0; if (e.x > bar.x - 14 + 0.001) through = true }
        r.check('#2935 the street stays solid — a punched body is held by the barrel, never punched through it',
            e.hp === 29 && !through && e.x - x0 < 1.5, `d=${(e.x - x0).toFixed(1)} hp=${e.hp}`)
    }

    { // the field is a wall: a pinned man cannot be shoved past camX±16, and stays reachable
        const gs = makeGame(55)
        gs.billy.inv = CFG.respawnIFrames
        gs.billy.x = gs.camX + W - 18
        const e = mk('williams', gs.camX + W - 17, gs.billy.y, { hp: 30, attackCooldown: 9999, castCooldown: 99999 })
        gs.enemies.push(e)
        let past = false
        for (let i = 0; i < 240 && e.hp > 24; i++) {
            step(gs, i % 24 === 0 ? { b: true } : {}); gs.events.length = 0
            if (e.x > gs.camX + W - 16 + 0.001) past = true
        }
        r.check('#2935 field bounds: a thug pinned at the screen edge is driven INTO the wall — never through it, and stays hittable',
            !past && e.hp <= 24, `x=${e.x.toFixed(1)} edge=${(gs.camX + W - 16).toFixed(1)} hp=${e.hp}`)
    }

    { // the release-shove: mashing free of a grip drives the grabber off the seat
        const gs = makeGame(56)
        gs.billy.inv = CFG.respawnIFrames
        gs.billy.x = 100
        const holder = mk('amon', 112, gs.billy.y, { hp: 30, attackCooldown: 9999 })
        holder.state = 'grab'; holder.stateT = 1; holder.tgt = 'billy'
        gs.enemies.push(holder)
        gs.billy.state = 'grabbed'; gs.billy.stateT = 0; gs.billy.presses = 0; gs.billy.grabFrom = holder.id
        const x0 = holder.x
        for (let i = 0; i < 36; i++) { step(gs, gs.billy.state === 'grabbed' && i % 7 === 0 ? { b: true } : {}); gs.events.length = 0 }
        r.check('#2935 the struggle shoves: tearing free of a grip pushes the grabber off the seat',
            gs.billy.state !== 'grabbed' && holder.x - x0 > 1.5, `state=${gs.billy.state} shove=${(holder.x - x0).toFixed(1)}`)
    }

    r.check('#2935 the slide is sim truth: two men at the same pixel with different residual velocity hash differently',
        (() => {
            const a = makeGame(57); const b = makeGame(57)
            const ea = mk('williams', 120, 160); const eb = mk('williams', 120, 160)
            ea.kb = 0; eb.kb = 1.5
            a.enemies.push(ea); b.enemies.push(eb)
            return stateHash(a) !== stateHash(b)
        })())

    r.check('#2935 the weight table is authored and monotone (punch < spin < jumpkick; down-skid bites harder than air-friction)',
        CFG.knock.punch < CFG.knock.spin && CFG.knock.spin < CFG.knock.jumpkick
        && CFG.knock.kick > CFG.knock.punch && CFG.knock.whip < CFG.knock.kick
        && CFG.knock.downFriction < CFG.knock.friction && CFG.knock.stickMul > 1
        && CFG.knock.mass.abobo > CFG.knock.mass.williams)

    r.check('#2935 zero rng rides the shove — identical streams replay hash-for-hash with the physics live',
        (() => {
            const drive = () => {
                const gs = makeGame(58); const e = mk('williams', 60, gs.billy.y, { hp: 30, attackCooldown: 9999, castCooldown: 99999 })
                gs.enemies.push(e)
                for (let i = 0; i < 90; i++) { step(gs, { b: i % 11 === 0, right: i % 11 > 2 && i % 11 < 8 }); gs.events.length = 0 }
                return stateHash(gs)
            }
            return drive() === drive()
        })())
}

// ----------------------------------------- #8093 the heavy landing ---
// The giant family's knockdown owns a deeper voice: mass >= 1.45 (Abobo 1.7,
// the twins 1.55, the roper 1.5, mibobo 1.45) pushes `thud_heavy` on the way
// down — the shell's hit-stop cue. The duelists and everyone lighter (1.35 and
// below) stay silent: the mass line is the law, pinned here. The jump kick is
// the probe's hammer — it always knocks down, and hp 60 survives it.
{
    const thudRun = (seed, kind) => {
        const gs = makeGame(seed)
        gs.billy.inv = CFG.respawnIFrames
        const e = mk(kind, gs.billy.x + 14, gs.billy.y, { hp: 60, attackCooldown: 9999, castCooldown: 99999 })
        gs.enemies.push(e)
        let thuds = 0
        let sawDown = false
        for (let i = 0; i < 50; i++) {
            step(gs, i === 0 ? { a: true } : i === 9 ? { b: true } : {})
            thuds += gs.events.filter((ev) => ev === 'thud_heavy').length
            if (e.state === 'down') sawDown = true
            gs.events.length = 0
        }
        return { thuds, sawDown, hp: e.hp }
    }

    const heavy = thudRun(71, 'abobo')
    const twin = thudRun(71, 'zack')
    const light = thudRun(71, 'williams')
    r.check('#8093 the heavy line lands with its own voice — a knocked-down Abobo pushes thud_heavy, the hit-stop cue',
        heavy.sawDown && heavy.thuds >= 1 && heavy.hp > 0, `down=${heavy.sawDown} thuds=${heavy.thuds} hp=${heavy.hp}`)
    r.check('#8093 the twins weigh in too — Zack answers the same heavy thud on the way down',
        twin.sawDown && twin.thuds >= 1, `down=${twin.sawDown} thuds=${twin.thuds}`)
    r.check('#8093 the street stays light — a knocked-down Williams never pushes thud_heavy (the mass line: 1.35 and below stay silent)',
        light.sawDown && light.thuds === 0, `down=${light.sawDown} thuds=${light.thuds}`)
    r.check('#8093 the mass line is authored — the heavy family sits at or above 1.45, the carriers below it',
        CFG.knock.mass.abobo >= 1.45 && CFG.knock.mass.bolo >= 1.45 && CFG.knock.mass.zack >= 1.45 && CFG.knock.mass.jack >= 1.45
        && CFG.knock.mass.roper >= 1.45 && CFG.knock.mass.mibobo >= 1.45
        && CFG.knock.mass.duel < 1.45 && CFG.knock.mass.chief < 1.45 && CFG.knock.mass.williams < 1.45)
    r.check('#8093 the thud rides the sim truth, not the juice — identical heavy landings hash the same, event stream cleared',
        (() => {
            const drive = () => {
                const gs = makeGame(72)
                gs.billy.inv = CFG.respawnIFrames
                const e = mk('abobo', gs.billy.x + 14, gs.billy.y, { hp: 60, attackCooldown: 9999, castCooldown: 99999 })
                gs.enemies.push(e)
                for (let i = 0; i < 50; i++) { step(gs, i === 0 ? { a: true } : i === 9 ? { b: true } : {}); gs.events.length = 0 }
                return stateHash(gs)
            }
            return drive() === drive()
        })())
}

// ------------------------------------------- #2944 the carrier rotation ---
// The later arcade waves fight back with the weapons the dragons find: steel
// that reaches past a fist, a whip that owns a long line, carriers that PAY
// their weapon when they fall, and a bare-knuckled first wave. Every law here
// is the depth law in new clothes — leave the lane during the telegraph and
// the leather whooses past.
{
    // escalation: wave 1 bare, then steel, then leather; the duel carries one
    // knife and walks it back (#2948)
    r.check('#2944 escalation law: Walnuts wave 1 is bare-knuckled, wave 3 answers with the whip',
        WAVES[0].spawns.every((s) => !s.stick && !s.whip && !s.knife)
        && WAVES[2].spawns.some((s) => s.whip) && !WAVES[2].spawns.some((s) => s.knife))
    r.check('#2944 the hideout runs the fullest rotation — steel and leather, then knife AND heavy (#7775: the whip walks with its owner); the twins and the rival walk bare-handed and the duel keeps ONLY knives',
        WAVES_S3[0].spawns.some((s) => s.stick) && WAVES_S3[0].spawns.some((s) => s.kind === 'linda')
        && WAVES_S3[1].spawns.some((s) => s.knife) && WAVES_S3[1].spawns.some((s) => s.kind === 'roper')
        && WAVES_S3[3].spawns.every((s) => !s.whip && !s.stick && !s.knife)
        && WAVES_S3[4].spawns.every((s) => !s.whip && !s.stick && !s.knife)
        && WAVES_S3[5].spawns.every((s) => !s.whip && !s.stick) && WAVES_S3[5].spawns.some((s) => s.knife))
    r.check('#7365 the site runs the night shift — steel, then the whip woman (#7775), the giant, and the foreman walks in bare-handed',
        WAVES_S2[0].spawns.some((s) => s.stick)
        && WAVES_S2[1].spawns.some((s) => s.kind === 'linda') && !WAVES_S2[1].spawns.some((s) => s.knife)
        && WAVES_S2[2].spawns.every((s) => !s.stick && !s.whip && !s.knife)
        && WAVES_S2[3].spawns.length === 1 && WAVES_S2[3].spawns[0].kind === 'foreman'
        && !WAVES_S2[3].spawns[0].stick && !WAVES_S2[3].spawns[0].whip && !WAVES_S2[3].spawns[0].knife)

    // whip reach: on the line it takes a life; one lane over it misses; and it
    // owns a line no bare fist can — the same pixels decide three ways.
    const snapAt = (seed, adx, dy, kind, carry) => {
        const gs = makeGame(seed)
        gs.billy.inv = 0
        gs.billy.hp = 1 // #8969: prime the meter — the single hit costs the life
        gs.enemies.push(mk('williams', gs.billy.x + adx, gs.billy.y + dy,
            { hp: 4, state: 'attack', stateT: 2, attackCooldown: 9999, atkKind: kind, hasWhip: carry === 'whip', hasStick: carry === 'stick' }))
        for (let i = 0; i < 8; i++) { step(gs, {}); gs.events.length = 0 }
        return gs.billy.lives < 3
    }
    r.check('#2944 the whip bites at 30px ON THE LINE — the exact pixel a bare fist sails short of',
        snapAt(5, 30, 0, 'whip', 'whip') && !snapAt(5, 30, 0, 'punch', null) && !snapAt(5, 30, 0, null, null))
    r.check('#2944 depth is still the WHOLE dodge, whip edition — one lane over the snap finds asphalt',
        !snapAt(5, 30, CFG.whip.depth + 5, 'whip', 'whip') && snapAt(5, 30, CFG.whip.depth - 1, 'whip', 'whip'))
    r.check('#2944 the whip\'s line has an end: two px past reach and the man stands',
        !snapAt(5, CFG.whip.reach + 2, 0, 'whip', 'whip'))
    r.check('#2944 carried steel reaches past knuckles (+7) and no further',
        snapAt(5, ENEMY_DEF.williams.reach + 4 + CFG.enemyStick - 1, 0, 'stick', 'stick')
        && !snapAt(5, ENEMY_DEF.williams.reach + 4 + CFG.enemyStick + 2, 0, 'stick', 'stick')
        && !snapAt(5, ENEMY_DEF.williams.reach + 4 + CFG.enemyStick - 1, 0, 'punch', null))

    // telegraph law stretched: the whip\'s loop is a beat LONGER than a jab\'s
    // windup, and it is spent ON the line: a carrier never raises leather at a
    // jumped-over lane or a point-blank man (the whip folds into knuckles).
    const windKind = (seed, adx, z, over) => {
        const gs = makeGame(seed)
        gs.billy.inv = 0
        if (z) gs.billy.z = z
        const e = mk('williams', gs.billy.x + adx, gs.billy.y, { attackCooldown: 0, ...over })
        gs.enemies.push(e)
        let kind = null, dur = 0
        for (let i = 0; i < 50; i++) {
            step(gs, {})
            if (e.state === 'windup') { if (!kind) kind = e.atkKind ?? 'punch'; dur += 1 }
            gs.events.length = 0
        }
        return { kind, dur }
    }
    {
        const w = windKind(7, 28, 0, { hasWhip: true })
        r.check('#2944 a whip carrier winds up AS a whip, telegraphed a beat longer than the jab\'s 12',
            w.kind === 'whip' && w.dur >= CFG.goonWhip.windup && CFG.goonWhip.windup > 12, `kind=${w.kind} dur=${w.dur}`)
    }
    {
        const gs = makeGame(7)
        gs.billy.inv = 0
        const e = mk('williams', gs.billy.x + 28, gs.billy.y, { attackCooldown: 0, hasWhip: true })
        gs.enemies.push(e)
        let rose = false, whipWhileAirborne = false
        for (let i = 0; i < 30; i++) {
            step(gs, i === 0 ? { a: true } : {})   // a real jump, not a pin
            if (gs.billy.z > 8) rose = true
            if (gs.billy.z > 8 && e.state === 'windup' && e.atkKind === 'whip') whipWhileAirborne = true
            gs.events.length = 0
        }
        r.check('#2944 the whip never rises at an airborne lane — over the leap the carrier\'s read stays shut',
            rose && !whipWhileAirborne)
        const p = windKind(7, CFG.goonWhip.min - 4, 0, { hasWhip: true })
        r.check('#2944 point-blank, the whip folds: knuckles answer, not leather',
            p.kind === 'punch')
    }

    // the carrier pays: kill the whip man and his leather clatters to the street
    {
        const gs = makeGame(9)
        gs.enemies.push(mk('williams', gs.billy.x + 12, gs.billy.y, { hp: 1, attackCooldown: 99999, hasWhip: true }))
        for (let i = 0; i < 12; i++) { step(gs, { punch: i === 0 }); gs.events.length = 0 }
        const p = gs.pickups.find((q) => q.kind === 'whip')
        r.check('#2944 the reward loop: a dead whip carrier drops the leather (clattering, like barrel steel)',
            !!p && p.clatter > 0)
    }

    // hash honesty: the carry is sim truth, not paint
    r.check('#2944 carries and windup-kind are sim truth — the whip man at the same pixel hashes different from the bare man',
        (() => {
            const a = makeGame(57); const b = makeGame(57)
            a.enemies.push(mk('williams', 120, 160, { hasWhip: true }))
            b.enemies.push(mk('williams', 120, 160))
            const x = stateHash(a) !== stateHash(b)
            const c = makeGame(57); const d = makeGame(57)
            c.enemies.push(mk('williams', 120, 160, { hasStick: true, atkKind: 'stick', state: 'windup' }))
            d.enemies.push(mk('williams', 120, 160, { state: 'windup' }))
            return x && stateHash(c) !== stateHash(d)
        })())

    // the honest brain answers the wider telegraph — and lives
    {
        const gs = makeGame(12)
        gs.billy.inv = 0
        const e = mk('williams', gs.billy.x + 30, gs.billy.y, { attackCooldown: 0, hasWhip: true })
        gs.enemies.push(e)
        let fled = false
        for (let i = 0; i < 240; i++) {
            const pad = dragonBrain(gs, gs.billy)
            step(gs, pad)
            if (pad.up || pad.down) fled = true
            gs.events.length = 0
        }
        r.check('#2944 the autopilot reads the raised loop at whip range and leaves the lane — three lives, three screens',
            gs.billy.lives === 3 && fled, `lives=${gs.billy.lives} fled=${fled}`)
    }

    // sound cues exist so the telegraph is heard as well as seen (#2825 law)
    {
        const gs = makeGame(7)
        gs.billy.inv = 0
        gs.enemies.push(mk('williams', gs.billy.x + 28, gs.billy.y, { attackCooldown: 0, hasWhip: true }))
        const seen = []
        for (let i = 0; i < 60; i++) { step(gs, {}); seen.push(...gs.events); gs.events.length = 0 }
        const gs2 = makeGame(7)
        gs2.billy.inv = 0
        gs2.enemies.push(mk('williams', gs2.billy.x + 18, gs2.billy.y, { attackCooldown: 0, hasStick: true }))
        const seen2 = []
        for (let i = 0; i < 40; i++) { step(gs2, {}); seen2.push(...gs2.events); gs2.events.length = 0 }
        r.check('#2944 the rotation is HEARD coming — the creak, the snap and the wood-whistle all fire',
            seen.includes('goon_lashwind') && seen.includes('goon_lash') && seen2.includes('goon_steel'))
    }
}

// ------------------------------------------ #3005 idle seat hand-back (Jon) ---
// Jon's #2908/#2930 ("yes cpu takes over"): a human-held blue seat whose P2
// input falls silent for CFG.seatIdle (5 s of world time) hands Jimmy back to
// dragonBrain; any live pad2 press takes it back. Ownership stays stream-
// derived — never hashed — so a replay of the banked pad pair reproduces the
// same seat timeline (the #1712 seat2At convention, extended).
{ // the clock
    const gs = makeGame(71, { coop: true })
    gs.jimmy.human = true
    let humanAt299 = null
    for (let i = 0; i < 299; i++) { step(gs, {}, {}); humanAt299 = gs.jimmy.human }
    step(gs, {}, {})
    r.check('#3005 five seconds of silence and the computer takes the blue seat back — held at 299, released at 300',
        humanAt299 === true && gs.jimmy.human === false, `human=${gs.jimmy.human}`)
    r.check('#3005 the hand-back resets the clock — idle rides zero the tick the seat comes home',
        gs.jimmy.idle === 0, `idle=${gs.jimmy.idle}`)
    const h2 = makeGame(71, { coop: true })
    h2.jimmy.human = true
    for (let t = 0; t < 900; t++) step(h2, {}, { left: t % 240 === 120 })
    r.check('#3005 a friend who nudges every four seconds keeps the seat — the clock is for walking away, not thinking',
        h2.jimmy.human === true)
}
{ // the resume — the stream flips the seat back on a fresh press
    const gs = makeGame(71, { coop: true })
    gs.jimmy.human = true
    for (let i = 0; i < CFG.seatIdle + 10; i++) step(gs, {}, {})
    const handed = gs.jimmy.human === false
    step(gs, {}, { b: true })
    r.check('#3005 a fresh press takes the seat back — the returning friend re-drives the same tick (replay-leg of the law)',
        handed && gs.jimmy.human === true && gs.jimmy.idle === 0, `handed=${handed} human=${gs.jimmy.human} idle=${gs.jimmy.idle}`)
    const x0 = gs.jimmy.x
    for (let i = 0; i < 60; i++) step(gs, {}, { left: true })
    r.check('#3005 the re-seated driver steers — the seat answers the human, not the brain it just left',
        gs.jimmy.x < x0, `x ${x0} -> ${gs.jimmy.x}`)
}
{ // never-held seats, and the fallen-seat edge
    const cpu = makeGame(71, { coop: true })
    for (let i = 0; i < 400; i++) step(cpu, {}, {})
    r.check('#3005 a seat nobody ever touched stays the CPU\'s — silence only speaks for held seats',
        cpu.jimmy.human === false && cpu.jimmy.idle === 0)
    const down = makeGame(71, { coop: true })
    down.jimmy.human = true; down.jimmy.lives = 0; down.jimmy.out = true
    for (let i = 0; i < CFG.seatIdle + 2; i++) step(down, {}, {})
    const handed = down.jimmy.human === false
    step(down, {}, { a: true })
    r.check('#3005 a silent friend and a fallen dragon return the seat as CPU — and a wiggle while down still does not seat (the #2833 falling-seat law stands)',
        handed && down.jimmy.human === false)
}
{ // hash purity — ownership is stream truth, not state truth (#1712 convention)
    const a = makeGame(71, { coop: true })
    const b = makeGame(71, { coop: true })
    b.jimmy.human = true; b.jimmy.idle = 42
    r.check('#3005 ownership and idle never ride stateHash — same street, same hash, whoever drives it',
        stateHash(a) === stateHash(b))
    const bot = makeGame(71, { coop: true })
    for (let i = 0; i < 2000; i++) { step(bot, autopilot(bot), {}); bot.events.length = 0; if (bot.mode !== 'play') break }
    r.check('#3005 the soak stream never flips a seat — empty pad2 means the law never speaks at autopilot',
        bot.jimmy === null || bot.jimmy.human === false)
}

// ------------------------------------- #3007 QA polish — hand-back, phone-proof ---
// Jon's five questions, five answers on the record: the grey closing brackets
// get 2-px arms on dark plates (1-px ink at alpha ≤0.85 fused into the sodium
// night — grain-diff measurement: most arm pixels under the ±12 floor, corner
// sparks only); the seatBack descent moves up out of the fight's mud (the
// browser leg below puts a dB number on it); the 300-tick threshold stands —
// the near-threshold nudge here is the measured "thinking player" answer; and
// a returning driver is announced as a RETURN (P2 BACK + ascent chirp), not a
// second arrival. The READY-invite pairing (item 5) is a recorded decision:
// symmetric invites, seat history is chrome nobody reads (see the issue).
{ // item 1 — geometry that survives 0.5x binning (the chevron law, #2889)
    const m = handbackMarks(CPU_T - 15)
    const thick = m && m.arms.length === 8 && m.arms.every((a) => Math.min(a.ink[2], a.ink[3]) >= 2)
    const plated = m && m.arms.every((a) => a.out[0] <= a.ink[0] && a.out[1] <= a.ink[1] &&
        a.out[0] + a.out[2] >= a.ink[0] + a.ink[2] && a.out[1] + a.out[3] >= a.ink[1] + a.ink[3])
    const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) }
    const mEnd = handbackMarks(11)
    r.check('#3007 closing brackets are phone-proof: 8 arms, every ink stroke ≥2 px wide (the extent that survives dock zoom) riding a dark plate',
        thick && plated, `arms=${m ? m.arms.length : 0} thick=${thick} plated=${plated}`)
    r.check('#3007 the closing tail never falls under alpha 0.35 and the beat opens at ≥0.8 — brackets still read the moment they reach the seat',
        mEnd.alpha >= 0.35 && m.alpha >= 0.8, `open=${m && m.alpha.toFixed(2)} tail=${mEnd && mEnd.alpha.toFixed(2)}`)
    r.check('#3007 the ink is the brighter cool grey (lum ≥195 vs the old #9aa4ae\'s 163) on a near-black plate — contrast against asphalt AND sodium pools',
        lum(GREY_INK) >= 195 && lum(GREY_OUT) <= 30, `ink=${GREY_INK}(${lum(GREY_INK).toFixed(0)}) out=${GREY_OUT}(${lum(GREY_OUT).toFixed(0)})`)
}
{ // item 3 — the thinking driver keeps the seat: measured answer, the law stands
    const gs = makeGame(71, { coop: true })
    gs.jimmy.human = true
    for (let t = 0; t < 1200; t++) step(gs, {}, { left: t % 270 === 269 }) // a nudge every 4.5 s
    r.check('#3007 a thinking player is never robbed — nudges every 4.5 s through 20 s of street keep the seat (the 300-tick clock is for walking away; a ~3 s thought leaves ~2 s of slack)',
        gs.jimmy.human === true)
}
{ // item 4 — the shout grammar: arrival vs return
    r.check('#3007 the cabinet tells arrival from return — no seating yet is a first join; any later seating is a return (P2 BACK + ascent chirp)',
        isReSeat(-1) === false && isReSeat(0) === true && isReSeat(5000) === true)
}

// ------------------------- #7775 gap 3: the table — bat, dynamite, rock, carton ---
// The arcade's seven-deep table (knife, dynamite, bat, whip, carton, drum,
// rock): knife/whip/stick ride the drop, drum rides the prop, and the table's
// four stand in the world as their own pickups — one per chapter, themed to
// its place. Static placement is deliberate: the drop's rng flow is pinned law
// and the table does not ride it. Pinned here: placement per chapter (and the
// restock on a fresh field), one-in-hand, the bat's arc (bite + knockdown +
// the depth law + the wood law), the dynamite's blast (contact AND fuse, the
// radius, men only), the rock's roll (flat, single-hit), the carton's bounce
// (two hops), the casing law (spent table is nobody's pickup), and the table
// in hand riding stateHash.
{ // the table stands in the world — one item per chapter, and a fresh field restocks
    const t1 = makeGame(3)
    r.check('table: the street stocks its rubble', t1.pickups.some((p) => p.kind === 'rock'), `pickups=${t1.pickups.map((p) => p.kind).join(',') || 'none'}`)
    const t2 = makeGame(3); enterStage2(t2)
    r.check('table: the site stocks its powder', t2.pickups.some((p) => p.kind === 'dynamite'), `pickups=${t2.pickups.map((p) => p.kind).join(',') || 'none'}`)
    const t3 = makeGame(3); enterStage3(t3)
    r.check('table: the floor stocks its carton', t3.pickups.some((p) => p.kind === 'carton'), `pickups=${t3.pickups.map((p) => p.kind).join(',') || 'none'}`)
    const t4 = makeGame(3); enterStage4(t4)
    r.check('table: the yard stocks the gang\u2019s bat', t4.pickups.some((p) => p.kind === 'bat'), `pickups=${t4.pickups.map((p) => p.kind).join(',') || 'none'}`)
    t4.pickups.length = 0
    enterStage4(t4)
    r.check('table: a fresh field restocks the chapter\u2019s own item', t4.pickups.some((p) => p.kind === 'bat'), `pickups=${t4.pickups.map((p) => p.kind).join(',') || 'none'}`)
    r.check('table: the table is a table — makeTable stocks every chapter',
        [1, 2, 3, 4].every((s) => makeTable(s).length === 1), 'one item per chapter')
}
{ // the bat: the melee answer — pickup, swing, bite, knockdown, the depth law, the wood law
    const gs = makeGame(12)
    gs.waveIdx = 99   // no wave interference — the fight is the pin's
    gs.pickups.push({ x: gs.billy.x + 6, y: gs.billy.y, kind: 'bat', bob: 0 })
    step(gs, {}); gs.events.length = 0
    r.check('bat: the table\u2019s swing is in your hand', gs.billy.weapon === 'bat', `weapon=${gs.billy.weapon}`)
    const e = mk('williams', gs.billy.x + 20, gs.billy.y, { hp: 9, attackCooldown: 99999 })
    gs.enemies.push(e)
    step(gs, { punch: true }); gs.events.length = 0
    r.check('bat: PUNCH swings — not a throw, the hand keeps the bat',
        gs.billy.state === 'bat' && gs.billy.weapon === 'bat', `state=${gs.billy.state} weapon=${gs.billy.weapon}`)
    for (let i = 0; i < 16; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('bat: the arc bites for 4 — a 9-hp man stands at 5', e.hp === 5, `hp=${e.hp}`)
    r.check('bat: the knockdown law — a swung bat floors a standing man (44 ticks flat)',
        e.state === 'down', `state=${e.state} (downTime ${CFG.downTime})`)
    // the depth law: a man ten deep is untouched by the swing
    const g2 = makeGame(12)
    g2.waveIdx = 99
    g2.billy.weapon = 'bat'; g2.billy.face = 1; g2.billy.state = 'idle'
    const e2 = mk('williams', g2.billy.x + 20, g2.billy.y + 14, { attackCooldown: 99999 })
    g2.enemies.push(e2)
    // the enemy's walk law depth-tracks toward Billy (0.8×speed a tick) — over
    // the swing's 16-tick window it would close the 4px of slack and land.
    // Re-pin the lane after every step: each step begins at +14, one step of
    // tracking short of the swing's tol(10). The law under test is the slack.
    for (let i = 0; i < 16; i++) { step(g2, { punch: i === 0 }); e2.y = g2.billy.y + 14; g2.events.length = 0 }
    r.check('bat: the depth law holds — ten deep, the swing finds nothing', e2.hp === 4 && e2.state !== 'down', `hp=${e2.hp} state=${e2.state}`)
    // the wood law: the swing splinters the street's barrels (that is how steel comes out)
    const g3 = makeGame(12)
    g3.waveIdx = 99
    g3.billy.weapon = 'bat'; g3.billy.face = 1; g3.billy.state = 'idle'
    const bar = g3.barrels[0]
    g3.billy.x = bar.x - 18; g3.billy.y = bar.y
    for (let i = 0; i < 110 && g3.barrels.includes(bar); i++) { step(g3, { punch: i % 26 === 0 }); g3.events.length = 0 }
    r.check('bat: the swing splinters wood — the bat clears the barrel law', !g3.barrels.includes(bar), `barHp=${bar.hp}`)
}
{ // the dynamite: thrown on the knife's beat, contact OR fuse — it blows; the radius owns the lane
    const gs = makeGame(13)
    gs.waveIdx = 99
    gs.pickups.push({ x: gs.billy.x + 6, y: gs.billy.y, kind: 'dynamite', bob: 0 })
    step(gs, {}); gs.events.length = 0
    r.check('dynamite: the powder is in your hand', gs.billy.weapon === 'dynamite', `weapon=${gs.billy.weapon}`)
    const e = mk('williams', gs.billy.x + 60, gs.billy.y, { hp: 5, attackCooldown: 99999 })
    gs.enemies.push(e)
    const before = gs.pickups.length
    step(gs, { punch: true }); gs.events.length = 0
    r.check('dynamite: PUNCH throws it — the hand empties, the stick flies',
        gs.billy.state === 'throw' && gs.billy.weapon === null, `state=${gs.billy.state} weapon=${gs.billy.weapon}`)
    let blew = false
    for (let i = 0; i < 60 && !blew; i++) { step(gs, {}); if (gs.events.includes('dynamite_blast')) blew = true; gs.events.length = 0 }
    r.check('dynamite: contact with a man — it blows (the blast takes the 5-hp man)', blew && (e.state === 'dying' || e.hp <= 0), `blew=${blew} hp=${e.hp} state=${e.state}`)
    r.check('dynamite: the casing law — spent powder is nobody\u2019s pickup', gs.pickups.length === before, `pickups ${before}->${gs.pickups.length}`)
    // the fuse: a throw into a CLEAN empty lane still blows at the fuse's end
    const g2 = makeGame(13)
    g2.waveIdx = 99
    g2.enemies.length = 0
    g2.barrels.length = 0   // the fuse's own test — no wood to catch the stick first
    g2.billy.weapon = 'dynamite'; g2.billy.face = 1; g2.billy.state = 'idle'
    step(g2, { punch: true })
    let fuseBlew = false, ticks = 0
    for (let i = 0; i < CFG.dynamite.fuse + 30 && !fuseBlew; i++) { step(g2, {}); ticks++; if (g2.events.includes('dynamite_blast')) fuseBlew = true; g2.events.length = 0 }
    r.check('dynamite: the fuse speaks — a clean lane blows at the fuse\u2019s end', fuseBlew && ticks <= CFG.dynamite.fuse + 16, `blew=${fuseBlew} ticks=${ticks} fuse=${CFG.dynamite.fuse}`)
    // the radius: a man inside falls; a man beyond the blast and a man on another lane walk
    const g3 = makeGame(13)
    g3.waveIdx = 99
    g3.enemies.length = 0
    g3.billy.weapon = 'dynamite'; g3.billy.face = 1; g3.billy.state = 'idle'
    const near = mk('williams', g3.billy.x + 40, g3.billy.y, { hp: 5, attackCooldown: 99999 })
    const far = mk('williams', g3.billy.x + 95, g3.billy.y, { hp: 9, attackCooldown: 99999 })
    const deep = mk('williams', g3.billy.x + 40, g3.billy.y + 30, { hp: 9, attackCooldown: 99999 })
    g3.enemies.push(near, far, deep)
    step(g3, { punch: true })
    for (let i = 0; i < 60; i++) { step(g3, {}); g3.events.length = 0 }
    r.check('dynamite: the blast owns its radius — the near man falls, the far man and the deep lane walk',
        (near.state === 'dying' || near.hp <= 0) && far.hp === 9 && deep.hp === 9,
        `near=${near.hp}/${near.state} far=${far.hp}/${far.state} deep=${deep.hp}/${deep.state}`)
}
{ // the rock: thrown flat and fast, single-hit, spent — "barrels and rocks roll"
    const gs = makeGame(14)
    gs.waveIdx = 99
    gs.pickups.push({ x: gs.billy.x + 6, y: gs.billy.y, kind: 'rock', bob: 0 })
    step(gs, {}); gs.events.length = 0
    r.check('rock: the stone is in your hand', gs.billy.weapon === 'rock', `weapon=${gs.billy.weapon}`)
    const e = mk('williams', gs.billy.x + 70, gs.billy.y, { hp: 9, attackCooldown: 99999 })
    gs.enemies.push(e)
    const before = gs.pickups.length
    step(gs, { punch: true })
    let pr = null
    for (let i = 0; i < 6 && !pr; i++) { step(gs, {}); gs.events.length = 0; pr = gs.projectiles.find((q) => q.kind === 'rock') || null }
    r.check('rock: it leaves flat — the roll law, no arc (z stays home)', !!pr && pr.law === 'roll' && pr.z === 0, pr ? `law=${pr.law} z=${pr.z}` : 'none')
    let spent = false
    for (let i = 0; i < 60 && !spent; i++) { step(gs, {}); gs.events.length = 0; if (!gs.projectiles.includes(pr)) spent = true }
    r.check('rock: single-hit — the first man down for 3, the stone spent',
        spent && e.hp <= 6, `hp=${e.hp} spent=${spent}`)
    r.check('rock: the casing law — a spent stone is nobody\u2019s pickup', gs.pickups.length === before, `pickups ${before}->${gs.pickups.length}`)
}
{ // the carton: thrown, arcs and hops — the crate's light cousin, spent at the second contact
    const gs = makeGame(15)
    gs.waveIdx = 99
    gs.pickups.push({ x: gs.billy.x + 6, y: gs.billy.y, kind: 'carton', bob: 0 })
    step(gs, {}); gs.events.length = 0
    r.check('carton: the box is in your hand', gs.billy.weapon === 'carton', `weapon=${gs.billy.weapon}`)
    const e = mk('williams', gs.billy.x + 120, gs.billy.y, { hp: 9, attackCooldown: 99999 })
    gs.enemies.push(e)
    const before = gs.pickups.length
    step(gs, { punch: true })
    let pr = null, maxZ = 0, bounces = 0
    for (let i = 0; i < 6 && !pr; i++) { step(gs, {}); gs.events.length = 0; pr = gs.projectiles.find((q) => q.kind === 'carton') || null }
    for (let i = 0; i < 90 && gs.projectiles.includes(pr); i++) {
        step(gs, {})
        if (pr) { maxZ = Math.max(maxZ, pr.z); bounces += gs.events.filter((ev) => ev === 'prop_bounce').length }
        gs.events.length = 0
    }
    r.check('carton: it arcs — the bounce law lifts it off the lane', !!pr && maxZ > 4, `maxZ=${maxZ}`)
    r.check('carton: two hops where a crate takes three — spent at the second contact', bounces >= 1 && !gs.projectiles.includes(pr), `bounces=${bounces} spent=${!gs.projectiles.includes(pr)}`)
    r.check('carton: the casing law — a spent carton is nobody\u2019s pickup', gs.pickups.length === before, `pickups ${before}->${gs.pickups.length}`)
    r.check('carton: light — its bite is 2, the crate\u2019s heft is not', pr && pr.dmg === 2, `dmg=${pr ? pr.dmg : '?'}`)
}
{ // the table in hand rides stateHash — the carry law, table edition
    const gs = makeGame(16)
    gs.billy.weapon = null; const hEmpty = stateHash(gs)
    gs.billy.weapon = 'knife'; const hKnife = stateHash(gs)
    gs.billy.weapon = 'bat'; const hBat = stateHash(gs)
    gs.billy.weapon = 'dynamite'; const hDyn = stateHash(gs)
    r.check('hash: the table in hand is the future — knife, bat, powder and the empty hand differ',
        hEmpty !== hKnife && hKnife !== hBat && hBat !== hDyn, `${hEmpty} ${hKnife} ${hBat} ${hDyn}`)
    gs.billy.weapon = null
    gs.billy.state = 'throw'; gs.billy.throwKind = 'rock'; const hRockThrow = stateHash(gs)
    gs.billy.throwKind = 'carton'; const hCartonThrow = stateHash(gs)
    gs.billy.state = 'idle'; gs.billy.throwKind = null
    r.check('hash: the throw\u2019s own kind rides mid-delivery — a rock and a carton in the air differ',
        hRockThrow !== hCartonThrow, `${hRockThrow} vs ${hCartonThrow}`)
    r.check('hash: the table\u2019s kinds all carry their own number',
        Object.values(WEAPON_HASH).length === 7 && new Set(Object.values(WEAPON_HASH)).size === 7, Object.keys(WEAPON_HASH).join(','))
}

// ------------------------------------------------- #8288 the close play ---
{ // the hair-grab is a WALK-IN — the lean is the invite, never a button
    const gs = makeGame(41)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 0
    // a STANDING man inside the window is never grabbed — the lean is the invite
    const stand = mk('williams', 108, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5001 } })
    gs.enemies.push(stand)
    for (let i = 0; i < 4; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#8288 a standing man is never grabbed — the walk-in reads the LEAN, not the body',
        gs.billy.state !== 'grab' && stand.state !== 'held', `billy=${gs.billy.state} e=${stand.state}`)
    // the same man LEANING (staggered) in front IS the grip — on the contact tick
    stand.state = 'stagger'; stand.stateT = CFG.hitstun; stand.inv = 0
    gs.billy.state = 'idle'; gs.billy.stateT = 0; gs.billy.pressCooldown = 0; gs.billy.holdId = null
    step(gs, {})
    r.check('#8288 walking a LEANING man into the hands lands the hair-grab — held, in the grip, on the contact tick',
        gs.billy.state === 'grab' && gs.billy.holdId === 5001 && stand.state === 'held',
        `billy=${gs.billy.state} hold=${gs.billy.holdId} e=${stand.state}`)
    // the grip's lock IS the position truth: the man rides in front, kb held at zero
    r.check('#8288 the man rides the grip — locked in front on the holder\'s lane, the hold never slides',
        Math.abs(stand.x - (gs.billy.x + gs.billy.face * 9)) < 1.5 && stand.y === gs.billy.y && stand.kb === 0,
        `dx=${(stand.x - gs.billy.x).toFixed(1)} kb=${stand.kb}`)
}

{ // the grip's sequence — knees rock the hold, three and the punch IS the shoulder
    const gs = makeGame(42)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0
    const e = mk('williams', 108, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5002 } })
    gs.enemies.push(e)
    e.state = 'held'; e.stateT = 0; e.kb = 0
    gs.billy.state = 'grab'; gs.billy.stateT = 0; gs.billy.holdId = 5002; gs.billy.knees = 0; gs.billy.holdT = 0
    // PUNCH in the grip is the knee — the blow lands on the beat's tick 2, the hold HOLDS
    step(gs, { punch: true })
    r.check('#8288 PUNCH in the grip is the knee — the beat commits, the generic swing never sees it',
        gs.billy.state === 'knee' && e.state === 'held', `billy=${gs.billy.state} e=${e.state}`)
    for (let i = 0; i < 2; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#8288 the knee bites — one point, the man reels WHERE he is held, the count climbs',
        e.hp === 29 && gs.billy.knees === 1 && e.state === 'held' && e.kb === 0, `hp=${e.hp} knees=${gs.billy.knees} e=${e.state}`)
    // ride the beat out, two more knees, and the fourth press IS the shoulder
    for (let i = 0; i < 7; i++) { step(gs, {}); gs.events.length = 0 }
    step(gs, { punch: true }); for (let i = 0; i < 9; i++) { step(gs, {}); gs.events.length = 0 }
    step(gs, { punch: true }); for (let i = 0; i < 9; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#8288 three knees land — the count says three', gs.billy.knees === 3 && e.hp === 27, `knees=${gs.billy.knees} hp=${e.hp}`)
    step(gs, { punch: true })
    r.check('#8288 the fourth punch IS the shoulder — the grip commits the throw',
        gs.billy.state === 'shoulder', `state=${gs.billy.state}`)
    for (let i = 0; i < CFG.closePlay.shoulderWind; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#8288 the shoulder\'s release — the man leaves the hands FLUNG, the grip empties',
        e.state === 'flung' && gs.billy.holdId === null && e.flingBy === 'billy', `e=${e.state} hold=${gs.billy.holdId}`)
}

{ // KICK in the grip is the shoulder AT ANY TIME — no knees needed
    const gs = makeGame(43)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0
    const e = mk('williams', 108, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5003 } })
    gs.enemies.push(e)
    e.state = 'held'; e.stateT = 0; e.kb = 0
    gs.billy.state = 'grab'; gs.billy.holdId = 5003; gs.billy.knees = 0; gs.billy.holdT = 0
    step(gs, { b: true })
    r.check('#8288 KICK in the grip is the shoulder at any time — the foot never needs the count',
        gs.billy.state === 'shoulder', `state=${gs.billy.state}`)
    for (let i = 0; i < CFG.closePlay.shoulderWind; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#8288 the KICK\'s shoulder throws too — two points off the release',
        e.state === 'flung' && e.hp === 28, `e=${e.state} hp=${e.hp}`)
}

{ // the thrown body is a weapon — the flight crosses, once each, by the man's weight
    const drive = (kind, markerX) => {
        const gs = makeGame(44)
        gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
        gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0
        const t = mk(kind, 108, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5004 } })
        const m = mk('williams', markerX, 160, { hp: 30, attackCooldown: 99999, state: 'idle', rest: { id: 5005 } })
        gs.enemies.push(t, m)
        t.state = 'held'; t.stateT = 0; t.kb = 0
        gs.billy.state = 'grab'; gs.billy.holdId = 5004; gs.billy.knees = 3; gs.billy.holdT = 0
        step(gs, { b: true })
        for (let i = 0; i < CFG.closePlay.shoulderWind; i++) { step(gs, {}); gs.events.length = 0 }
        for (let i = 0; i < 80 && t.state === 'flung'; i++) { step(gs, {}); gs.events.length = 0 }
        return { gs, t, m }
    }
    const light = drive('williams', 140)
    r.check('#8288 the flight crosses the standing man — ONE knockdown blow, once each (the list says so)',
        light.m.hp === 29 && light.m.state === 'down' && light.t.flightHits.length === 1 && light.t.flightHits[0] === 5005,
        `hp=${light.m.hp} state=${light.m.state} hits=${JSON.stringify(light.t.flightHits)}`)
    r.check('#8288 the flight ends flat — the body lands DOWN where the velocity died',
        light.t.state === 'down' && light.t.x > 135, `state=${light.t.state} x=${light.t.x.toFixed(1)}`)
    const heavy = drive('abobo', 140)
    r.check('#8288 the giant flies SHORT — the weight law rides the arm (#2935\'s mass under the throw)',
        heavy.t.x < 135 && heavy.m.hp === 30, `x=${heavy.t.x.toFixed(1)} markerHp=${heavy.m.hp}`)
}

{ // the slip-free — the grip's clock frees the man, and the re-grab is earned
    const gs = makeGame(45)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 9999
    const e = mk('williams', 108, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5006 } })
    gs.enemies.push(e)
    e.state = 'held'; e.stateT = 0; e.kb = 0
    gs.billy.state = 'grab'; gs.billy.holdId = 5006; gs.billy.knees = 0; gs.billy.holdT = 0
    gs.billy.pressCooldown = 0
    for (let i = 0; i < CFG.closePlay.hold; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#8288 the grip\'s clock runs out — the man slips free into a reeling stagger',
        e.state === 'stagger' && gs.billy.state === 'idle' && gs.billy.holdId === null,
        `e=${e.state} billy=${gs.billy.state} hold=${gs.billy.holdId}`)
    r.check('#8288 the slip buys a beat — the press cooldown keeps the re-grab earned',
        gs.billy.pressCooldown === 12, `cd=${gs.billy.pressCooldown}`)
    // the earned beat: a fresh lean INSIDE the cooldown cannot be re-grabbed…
    e.x = 108; e.stateT = CFG.hitstun
    step(gs, {})
    r.check('#8288 …the cooldown holds the hand even with the lean back in reach',
        gs.billy.state !== 'grab', `billy=${gs.billy.state}`)
    // …and once the beat expires, the earned re-grab lands
    for (let i = 0; i < 11; i++) { step(gs, {}); gs.events.length = 0; e.x = 108 }
    r.check('#8288 the beat expires — the earned re-grab lands on the leaning man',
        gs.billy.state === 'grab' && e.state === 'held', `billy=${gs.billy.state} e=${e.state}`)
}

{ // the grip's drop law — a life spent (or any other road) puts the man back on his feet
    const gs = makeGame(46)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 9999
    const held = mk('williams', 109, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5007 } })
    held.state = 'held'; held.kb = 0
    const killer = mk('williams', 104, 160, { hp: 4, attackCooldown: 0, state: 'attack', stateT: 2, rest: { id: 5008 } })
    gs.enemies.push(held, killer)
    gs.billy.state = 'grab'; gs.billy.holdId = 5007; gs.billy.lives = 1; gs.billy.hp = 1; gs.billy.inv = 0
    step(gs, {})
    r.check('#8288 a life spent mid-grip puts the man back on his feet — even on the last life\'s early return',
        held.state === 'stagger' && gs.billy.holdId === null && gs.mode === 'gameover',
        `held=${held.state} hold=${gs.billy.holdId} mode=${gs.mode}`)
    // the safety net: a seat that leaves the grip by ANY other road
    const gs2 = makeGame(47)
    gs2.waveIdx = 99; gs2.enemies.length = 0; gs2.barrels.length = 0; gs2.pickups.length = 0; gs2.projectiles.length = 0
    gs2.billy.x = 100; gs2.billy.y = 160; gs2.billy.face = 1; gs2.billy.inv = 0; gs2.billy.pressCooldown = 9999
    const h2 = mk('williams', 109, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5009 } })
    h2.state = 'held'; h2.kb = 0
    gs2.enemies.push(h2)
    gs2.billy.state = 'grab'; gs2.billy.holdId = 5009
    gs2.billy.state = 'down'   // a state flip — the net's road
    step(gs2, {})
    r.check('#8288 the safety net catches every other road — a state flip puts the man back on his feet',
        h2.state === 'stagger' && gs2.billy.holdId === null && h2.kb === 0, `held=${h2.state} hold=${gs2.billy.holdId}`)
    // the enemy's grab law never touches a seat already busy with a man of its own
    const gs3 = makeGame(48)
    gs3.waveIdx = 99; gs3.enemies.length = 0; gs3.barrels.length = 0; gs3.pickups.length = 0; gs3.projectiles.length = 0
    gs3.billy.x = 100; gs3.billy.y = 160; gs3.billy.face = 1; gs3.billy.inv = 0; gs3.billy.pressCooldown = 9999
    const h3 = mk('williams', 109, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5010 } })
    h3.state = 'held'; h3.kb = 0
    const grabber = mk('amon', 106, 160, { hp: 30, attackCooldown: 0, rest: { id: 5011 } })
    gs3.enemies.push(h3, grabber)
    gs3.billy.state = 'grab'; gs3.billy.holdId = 5010
    for (let i = 0; i < 10; i++) { step(gs3, {}); gs3.events.length = 0 }
    r.check('#8288 the thug\'s hands find an empty seat — a dragon busy with a man of its own is never re-grabbed',
        grabber.state !== 'grab' && gs3.billy.state === 'grab', `grabber=${grabber.state} billy=${gs3.billy.state}`)
}

{ // the uppercut — the chain's finisher
    const gs = makeGame(49)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0
    // the grip's walk-in is fenced off for this pin — the chain law is tested alone
    gs.billy.pressCooldown = 9999
    const e = mk('williams', 112, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5012 } })
    gs.enemies.push(e)
    for (let k = 0; k < 3; k++) {
        for (let i = 0; i < 60 && gs.billy.chain < k + 1; i++) {
            step(gs, { punch: gs.billy.state === 'idle' || gs.billy.state === 'walk' }); gs.events.length = 0
        }
    }
    r.check('#8288 three landed bare punches build the chain — the window rides with it',
        gs.billy.chain === 3 && gs.billy.chainT > 0, `chain=${gs.billy.chain} window=${gs.billy.chainT}`)
    for (let i = 0; i < 60 && gs.billy.state !== 'uppercut'; i++) {
        step(gs, { punch: gs.billy.state === 'idle' || gs.billy.state === 'walk' }); gs.events.length = 0
    }
    r.check('#8288 the chain\'s next press is the uppercut — the finisher commits, the chain SPENTS on the commit',
        gs.billy.state === 'uppercut' && gs.billy.chain === 0, `state=${gs.billy.state} chain=${gs.billy.chain}`)
    for (let i = 0; i < 30 && e.state !== 'down'; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#8288 the uppercut KNOCKS DOWN — the finisher\'s payoff: two points and the man on his back',
        e.state === 'down' && e.hp === 25, `state=${e.state} hp=${e.hp}`)
    // the window cools: a chain left untended lapses
    gs.billy.chain = 2; gs.billy.chainT = 3
    for (let i = 0; i < 5; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#8288 the window lapses — a chain left untended cools back to nothing',
        gs.billy.chain === 0 && gs.billy.chainT === 0, `chain=${gs.billy.chain} window=${gs.billy.chainT}`)
    // the spin's surround answered FIRST — the back-heel's guarantee stands
    const gs2 = makeGame(50)
    gs2.waveIdx = 99; gs2.enemies.length = 0; gs2.barrels.length = 0; gs2.pickups.length = 0; gs2.projectiles.length = 0
    gs2.billy.x = 100; gs2.billy.y = 160; gs2.billy.face = 1; gs2.billy.inv = 0; gs2.billy.pressCooldown = 9999
    gs2.billy.chain = 3
    gs2.enemies.push(mk('williams', 106, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5013 } }))
    gs2.enemies.push(mk('williams', 114, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5014 } }))
    step(gs2, { punch: true })
    r.check('#8288 the surround still answers first — two men close, the press is the back-heel, never the finisher',
        gs2.billy.state === 'spin', `state=${gs2.billy.state}`)
}

{ // the elbow — jump + PUNCH, the sweep that strikes BEHIND
    const gs = makeGame(51)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 9999
    const behind = mk('williams', 92, 160, { hp: 30, attackCooldown: 99999, state: 'idle', rest: { id: 5015 } })
    gs.enemies.push(behind)
    step(gs, { a: true })
    for (let i = 0; i < 6; i++) { step(gs, {}); gs.events.length = 0 }
    step(gs, { punch: true })
    r.check('#8288 jump + PUNCH is the elbow — the air punch leaves the boot\'s law',
        gs.billy.state === 'elbow' && gs.billy.z > 0, `state=${gs.billy.state} z=${gs.billy.z.toFixed(1)}`)
    for (let i = 0; i < 20; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#8288 the elbow strikes BEHIND — the close radial reads front AND back',
        behind.hp === 28, `hp=${behind.hp}`)
    r.check('#8288 the elbow rocks, never drops — no knockdown on the sweep (the finisher and the boot do that)',
        behind.state !== 'down', `state=${behind.state}`)
    // #8314: the tail took the boot — the air KICK press is the spinning jump
    // kick now (the elbow's own pattern one button over); #8288's "untouched"
    // note was about what IT did not take, and this is what takes it.
    const gs2 = makeGame(52)
    gs2.waveIdx = 99; gs2.enemies.length = 0; gs2.barrels.length = 0; gs2.pickups.length = 0; gs2.projectiles.length = 0
    gs2.billy.x = 100; gs2.billy.y = 160; gs2.billy.face = 1; gs2.billy.inv = 0; gs2.billy.pressCooldown = 9999
    step(gs2, { a: true })
    for (let i = 0; i < 6; i++) { step(gs2, {}); gs2.events.length = 0 }
    step(gs2, { b: true })
    r.check('#8314 the air KICK press is the spinning jump kick — the flat boot\'s law retired with the tail',
        gs2.billy.state === 'spinkick', `state=${gs2.billy.state}`)
}

{ // the hash carries the grip — same pixel, different future
    const gs = makeGame(53)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1
    const e = mk('williams', 108, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5016 } })
    gs.enemies.push(e)
    const h0 = stateHash(gs)
    e.state = 'held'; e.stateT = 0; e.kb = 0
    gs.billy.state = 'grab'; gs.billy.holdId = 5016; gs.billy.knees = 0; gs.billy.holdT = 0
    const h1 = stateHash(gs)
    r.check('#8288 the hash carries the grip — a hold at the same pixel differs in future', h1 !== h0, `${h0} -> ${h1}`)
    gs.billy.knees = 3
    const h2 = stateHash(gs)
    r.check('#8288 the hash carries the knee count — three knees in the hold differ from none', h2 !== h1, `${h1} -> ${h2}`)
    gs.billy.state = 'idle'; gs.billy.holdId = null; e.state = 'walk'
    const h3 = stateHash(gs)
    gs.billy.chain = 2; gs.billy.chainT = 30
    const h4 = stateHash(gs)
    r.check('#8288 the hash carries the hot chain — a chain at the same pixel differs in future', h4 !== h3, `${h3} -> ${h4}`)
}

{ // determinism: the close play replays identically — no rng rides the grip
    const drive = () => {
        const gs = makeGame(54)
        gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
        gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 0
        const e = mk('williams', 108, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5017 } })
        e.state = 'stagger'; e.stateT = CFG.hitstun
        gs.enemies.push(e)
        for (let i = 0; i < 120; i++) {
            const pad = {}
            if (gs.billy.state === 'grab' && gs.tick % 6 < 2) pad.punch = true
            step(gs, pad)
            gs.events.length = 0
        }
        return stateHash(gs)
    }
    const a = drive(), b = drive()
    r.check('#8288 determinism: the whole close play replays to the same hash — grab, knees, throw, flight and all',
        a === b, `${a} vs ${b}`)
}

// ------------------------------------------------- #9355 the suplex (#7775 gap 4) ---
{ // the lift — A inside the grip is the suplex; the beats are the commitment
    const gs = makeGame(71)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 0
    const e = mk('williams', 108, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5021 } })
    gs.enemies.push(e)
    e.state = 'held'; e.stateT = 0; e.kb = 0
    gs.billy.state = 'grab'; gs.billy.stateT = 0; gs.billy.holdId = 5021; gs.billy.knees = 0; gs.billy.holdT = 0
    const ev = []
    step(gs, { a: true }); ev.push(...gs.events); gs.events.length = 0
    r.check('#9355 A inside the grip IS the suplex — the lift commits, the render clock starts at zero',
        gs.billy.state === 'suplex' && e.state === 'held' && e.suplex === 0 && gs.billy.pressCooldown === 6,
        `billy=${gs.billy.state} e=${e.state} clock=${e.suplex} cd=${gs.billy.pressCooldown}`)
    r.check('#9355 the suplex\'s lock rides close — the man is held OVER the crown (offset 3, not the grab\'s 9)',
        Math.abs(e.x - (gs.billy.x + 3)) < 1.5 && e.y === gs.billy.y && e.kb === 0,
        `dx=${(e.x - gs.billy.x).toFixed(1)} kb=${e.kb}`)
    // the lift climbs — the render clock rides the beat (the art's poses read it)
    for (let i = 0; i < 3; i++) { step(gs, {}); ev.push(...gs.events); gs.events.length = 0 }
    r.check('#9355 the lift climbs — the man\'s render clock tracks the beat tick for tick',
        gs.billy.state === 'suplex' && e.state === 'held' && e.suplex === gs.billy.stateT && e.suplex === 3,
        `state=${gs.billy.state} clock=${e.suplex} stateT=${gs.billy.stateT}`)
    // no jump out — the commitment owns the seat whole
    step(gs, { jump: true }); ev.push(...gs.events); gs.events.length = 0
    r.check('#9355 no jump out of the lift — the commitment owns the seat whole',
        gs.billy.state === 'suplex' && e.state === 'held', `billy=${gs.billy.state} e=${e.state}`)
    // ride the hang to the slam's tick: stateT 14 is the release (lift 6 + arch 8)
    for (let i = 0; i < 9; i++) { step(gs, {}); ev.push(...gs.events); gs.events.length = 0 }
    r.check('#9355 the hang holds — the man rides the clock, locked and helpless, to the slam\'s tick',
        gs.billy.state === 'suplex' && e.state === 'held' && e.suplex === 13,
        `state=${gs.billy.state} clock=${e.suplex}`)
    step(gs, {}); ev.push(...gs.events); gs.events.length = 0
    r.check('#9355 the SLAM on the hang\'s end — the man leaves the hands FLUNG, the grip empties, the clock dies',
        e.state === 'flung' && gs.billy.holdId === null && e.flingBy === 'billy' && e.suplex === null && e.hp === 25,
        `e=${e.state} hold=${gs.billy.holdId} clock=${e.suplex} hp=${e.hp}`)
    r.check('#9355 the slam rides the release\'s voice — the suplex event fires on the fling',
        ev.includes('suplex'), `events=${JSON.stringify(ev.filter((x) => typeof x === 'string'))}`)
    // the pose holds a beat past the release — idle by 26 (the landing's read)
    for (let i = 0; i < 12; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#9355 the pose holds past the release — the seat is free again on the landing\'s read',
        gs.billy.state === 'idle' && gs.billy.holdId === null, `state=${gs.billy.state}`)
}

{ // the direction law — the suplex hurls BEHIND, the way the dragon's back points
    const gs = makeGame(72)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 0
    const e = mk('williams', 108, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5022 } })
    const marker = mk('williams', 84, 160, { hp: 30, attackCooldown: 99999, state: 'idle', rest: { id: 5023 } })
    gs.enemies.push(e, marker)
    e.state = 'held'; e.stateT = 0; e.kb = 0
    gs.billy.state = 'grab'; gs.billy.stateT = 0; gs.billy.holdId = 5022; gs.billy.knees = 0; gs.billy.holdT = 0
    step(gs, { a: true })
    for (let i = 0; i < 13; i++) { step(gs, {}); gs.events.length = 0 }
    step(gs, {}); gs.events.length = 0   // the slam tick (stateT 14)
    r.check('#9355 the hurl\'s direction is BEHIND — the release points the way the dragon\'s back points',
        e.flingDir === -1 && e.face === -1, `flingDir=${e.flingDir} face=${e.face}`)
    for (let i = 0; i < 80 && e.state === 'flung'; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#9355 the man lands on his head BEHIND the dragon — the suplex\'s own read, the shoulder\'s mirror',
        e.x < gs.billy.x && e.state === 'down', `x=${e.x.toFixed(1)} billyX=${gs.billy.x} state=${e.state}`)
    r.check('#9355 the flight crosses the street behind — the standing man takes ONE knockdown blow, once each',
        marker.hp === 29 && marker.state === 'down' && e.flightHits.length === 1 && e.flightHits[0] === 5023,
        `hp=${marker.hp} state=${marker.state} hits=${JSON.stringify(e.flightHits)}`)
}

{ // the mass law — the weight rides the arm (the shoulder's own #2935 law)
    const drive = (kind, idBase) => {
        const gs = makeGame(73)
        gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
        gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 0
        const t = mk(kind, 108, 160, { hp: 30, attackCooldown: 99999, rest: { id: idBase } })
        gs.enemies.push(t)
        t.state = 'held'; t.stateT = 0; t.kb = 0
        gs.billy.state = 'grab'; gs.billy.stateT = 0; gs.billy.holdId = idBase; gs.billy.knees = 0; gs.billy.holdT = 0
        step(gs, { a: true })
        for (let i = 0; i < 14; i++) { step(gs, {}); gs.events.length = 0 }
        for (let i = 0; i < 80 && t.state === 'flung'; i++) { step(gs, {}); gs.events.length = 0 }
        return { gs, t }
    }
    const light = drive('williams', 5024)
    const heavy = drive('abobo', 5025)
    r.check('#9355 the giant flies SHORT — the mass law divides the hurl like the shoulder\'s own',
        light.t.x < heavy.t.x && light.t.state === 'down' && heavy.t.state === 'down',
        `lightX=${light.t.x.toFixed(1)} heavyX=${heavy.t.x.toFixed(1)}`)
}

{ // the KO law — dmg 5: the light carriers die on the slab, the heavy fly on a thread
    const gs = makeGame(74)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 0
    const light = mk('williams', 108, 160, { attackCooldown: 99999, rest: { id: 5026 } })   // roster cloth: hp 4
    gs.enemies.push(light)
    light.state = 'held'; light.stateT = 0; light.kb = 0
    gs.billy.state = 'grab'; gs.billy.stateT = 0; gs.billy.holdId = 5026; gs.billy.knees = 0; gs.billy.holdT = 0
    const score0 = gs.score
    const ev = []
    step(gs, { a: true }); ev.push(...gs.events); gs.events.length = 0
    for (let i = 0; i < 13; i++) { step(gs, {}); ev.push(...gs.events); gs.events.length = 0 }
    step(gs, {}); ev.push(...gs.events); gs.events.length = 0   // the slam tick
    r.check('#9355 the slam one-shots the light carrier — Williams (hp 4) dies on the slab, the kill rides the release',
        light.state === 'dying' && gs.score > score0 && ev.includes('ko'),
        `state=${light.state} score=+${gs.score - score0}`)
    r.check('#9355 the own-hand KO poses — the seat that dropped him struts over the body',
        gs.billy.flourish > 0, `flourish=${gs.billy.flourish}`)
    // the heavy lives: Amon (hp 6) takes the five and flies at one
    const gs2 = makeGame(75)
    gs2.waveIdx = 99; gs2.enemies.length = 0; gs2.barrels.length = 0; gs2.pickups.length = 0; gs2.projectiles.length = 0
    gs2.billy.x = 100; gs2.billy.y = 160; gs2.billy.face = 1; gs2.billy.inv = 0; gs2.billy.pressCooldown = 0
    const heavy = mk('amon', 108, 160, { attackCooldown: 99999, rest: { id: 5027 } })       // roster cloth: hp 6
    gs2.enemies.push(heavy)
    heavy.state = 'held'; heavy.stateT = 0; heavy.kb = 0
    gs2.billy.state = 'grab'; gs2.billy.stateT = 0; gs2.billy.holdId = 5027; gs2.billy.knees = 0; gs2.billy.holdT = 0
    step(gs2, { a: true })
    for (let i = 0; i < 14; i++) { step(gs2, {}); gs2.events.length = 0 }
    r.check('#9355 the heavy flies on a thread — Amon (hp 6) takes the five and lives at one, flung',
        heavy.state === 'flung' && heavy.hp === 1, `state=${heavy.state} hp=${heavy.hp}`)
}

{ // the drop law — a hit mid-suplex puts the man back on his feet (total damage, total exposure)
    const gs = makeGame(76)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 9999
    const e = mk('williams', 103, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5028 } })
    gs.enemies.push(e)
    e.state = 'held'; e.stateT = 0; e.kb = 0
    gs.billy.state = 'suplex'; gs.billy.stateT = 5; gs.billy.holdId = 5028; gs.billy.knees = 0; gs.billy.holdT = 5
    gs.billy.state = 'down'   // the hit's road — a state flip mid-lift
    step(gs, {})
    r.check('#9355 the drop law catches the interrupted lift — the man is back on his feet, the grip empty',
        e.state === 'stagger' && gs.billy.holdId === null && e.kb === 0,
        `e=${e.state} hold=${gs.billy.holdId} kb=${e.kb}`)
}

{ // the thug's hands — a dragon mid-suplex is not free stock either
    const gs = makeGame(77)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 9999
    const held = mk('williams', 103, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5029 } })
    held.state = 'held'; held.kb = 0
    const grabber = mk('amon', 106, 160, { hp: 30, attackCooldown: 0, rest: { id: 5030 } })
    gs.enemies.push(held, grabber)
    gs.billy.state = 'suplex'; gs.billy.stateT = 5; gs.billy.holdId = 5029; gs.billy.knees = 0; gs.billy.holdT = 5
    for (let i = 0; i < 8; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#9355 the thug\'s hands find no seat on a suplexing dragon — the lift is not free stock',
        grabber.state !== 'grab' && gs.billy.state === 'suplex', `grabber=${grabber.state} billy=${gs.billy.state}`)
}

{ // the hash carries the suplex — same pixel, different future
    const gs = makeGame(78)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1
    const e = mk('williams', 103, 160, { hp: 30, attackCooldown: 99999, rest: { id: 5031 } })
    gs.enemies.push(e)
    e.state = 'held'; e.stateT = 0; e.kb = 0
    gs.billy.state = 'grab'; gs.billy.holdId = 5031; gs.billy.knees = 0; gs.billy.holdT = 0
    const h1 = stateHash(gs)
    gs.billy.state = 'suplex'; gs.billy.stateT = 3; e.suplex = 3
    const h2 = stateHash(gs)
    r.check('#9355 the hash carries the suplex — a lift at the same pixel differs from the grip',
        h2 !== h1, `${h1} -> ${h2}`)
    const h3 = stateHash(gs)
    e.suplex = 7   // the render clock moves; the hash must NOT
    const h4 = stateHash(gs)
    e.suplex = 3
    r.check('#9355 the render clock never rides the hash — the juice law holds on the lift',
        h3 === h4, `${h3} -> ${h4}`)
}

{ // #9355: the suplex PAINTS — the three fighter beats and the inverted man draw clean
    const dead = []
    for (const t of [3, 7, 15]) {   // lift, hang, slam-follow-through
        try { drawBilly(stubCtx(), paintFighter('suplex', t), 0, []) } catch (e) { dead.push(`suplex@${t}: ${e.message}`) }
    }
    try { drawEnemy(stubCtx(), { ...mk('williams', 100, 160), state: 'held', suplex: 3, face: -1 }, 0) } catch (e) { dead.push(`suplexed: ${e.message}`) }
    r.check('#9355: the suplex paints — the lift, the hang, the slam and the inverted man all draw without throwing',
        dead.length === 0, dead.join(' | ') || 'all four beats clean')
}

{ // #8314: the tail — the spin kick as a press (jump + KICK) and the head-butt (double-tap)
    // The air KICK press commits the spin: the heel's radial law in the air.
    const gs = makeGame(55)
    gs.waveIdx = 99; gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
    gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 9999
    const front = mk('williams', 116, 160, { hp: 30, attackCooldown: 99999, state: 'idle', rest: { id: 5018 } })
    const back = mk('williams', 84, 160, { hp: 30, attackCooldown: 99999, state: 'idle', rest: { id: 5019 } })
    gs.enemies.push(front, back)
    step(gs, { a: true })
    for (let i = 0; i < 4; i++) { step(gs, {}); gs.events.length = 0 }
    step(gs, { b: true })
    r.check('#8314 jump + KICK is the spinning jump kick — the air kick press takes the spin',
        gs.billy.state === 'spinkick' && gs.billy.z > 0, `state=${gs.billy.state} z=${gs.billy.z.toFixed(1)}`)
    r.check('#8314 the spin carries the landing flip — spinFlip rides the commit',
        gs.billy.spinFlip === true, `spinFlip=${gs.billy.spinFlip}`)
    for (let i = 0; i < 12; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#8314 the spin kick sweeps BOTH ways — the heel\'s own radial law: front and back each take one bite',
        front.hp === 27 && back.hp === 27, `front=${front.hp} back=${back.hp}`)
    r.check('#8314 the spin kick DROPS — knockdown is the bite\'s law (the elbow rocks; the spin kicks down)',
        front.state === 'down' && back.state === 'down', `front=${front.state} back=${back.state}`)
    for (let i = 0; i < 60 && gs.billy.z > 0; i++) { step(gs, {}); gs.events.length = 0 }
    for (let i = 0; i < 4; i++) { step(gs, {}); gs.events.length = 0 }
    r.check('#8314 the landing flips the face — consumed on the ground, whatever state the special left',
        gs.billy.face === -1, `face=${gs.billy.face}`)

    // The head-butt — double-tap a direction; the trigger spends the memory.
    const gs2 = makeGame(56)
    gs2.waveIdx = 99; gs2.enemies.length = 0; gs2.barrels.length = 0; gs2.pickups.length = 0; gs2.projectiles.length = 0
    gs2.billy.x = 100; gs2.billy.y = 160; gs2.billy.face = 1; gs2.billy.inv = 0; gs2.billy.pressCooldown = 0
    const mark = mk('williams', 112, 160, { hp: 30, attackCooldown: 99999, state: 'idle', rest: { id: 5020 } })
    gs2.enemies.push(mark)
    step(gs2, { right: true })
    step(gs2, {})
    for (let i = 0; i < 4; i++) { step(gs2, {}); gs2.events.length = 0 }
    step(gs2, { right: true })
    r.check('#8314 double-tap is the head-butt — the trigger spends the memory',
        gs2.billy.state === 'headbutt', `state=${gs2.billy.state}`)
    for (let i = 0; i < 6; i++) { step(gs2, {}); gs2.events.length = 0 }
    r.check('#8314 the crown leads the FORWARD window — the man in front takes the bite',
        mark.hp === 28, `hp=${mark.hp}`)
    r.check('#8314 the butt DROPS — knockdown is the bite\'s law', mark.state === 'down', `state=${mark.state}`)

    // The heel's guarantee stands by construction: grounded + surrounded, the
    // kick press is the back-heel — never the spin kick (that is air-only).
    const gs3 = makeGame(57)
    gs3.waveIdx = 99; gs3.enemies.length = 0; gs3.barrels.length = 0; gs3.pickups.length = 0; gs3.projectiles.length = 0
    gs3.billy.x = 100; gs3.billy.y = 160; gs3.billy.face = 1; gs3.billy.inv = 0; gs3.billy.pressCooldown = 9999
    gs3.enemies.push(mk('williams', 92, 160, { hp: 30, attackCooldown: 99999, state: 'idle', rest: { id: 5021 } }),
        mk('williams', 110, 160, { hp: 30, attackCooldown: 99999, state: 'idle', rest: { id: 5022 } }))
    step(gs3, { b: true })
    r.check('#8314 the back-heel\'s guarantee stands — grounded and surrounded, the kick press is still the spin heel',
        gs3.billy.state === 'spin', `state=${gs3.billy.state}`)

    // The hash carries the tail — both states are eight characters, so the
    // length mix alone collides; each rides its own bit.
    const gs4 = makeGame(58)
    gs4.waveIdx = 99; gs4.enemies.length = 0; gs4.barrels.length = 0; gs4.pickups.length = 0; gs4.projectiles.length = 0
    gs4.billy.x = 100; gs4.billy.y = 160; gs4.billy.face = 1
    const h0 = stateHash(gs4)
    gs4.billy.state = 'spinkick'
    const h1 = stateHash(gs4)
    gs4.billy.state = 'headbutt'
    const h2 = stateHash(gs4)
    r.check('#8314 the hash carries the tail — spinkick and headbutt at the same pixel differ in future',
        h1 !== h0 && h2 !== h1 && h2 !== h0, `${h0} -> ${h1} -> ${h2}`)

    // Source pins — the laws' own text, pinned where they live.
    const src = readFileSync(SIM, 'utf8')
    r.check('#8314 source pin: the air KICK press commits the spin kick with the flip flag',
        src.includes("p.state = 'spinkick'; p.stateT = 0; p.spinFlip = true"), 'air branch')
    // #12691: "grounded" is now the fighter's own plane — baseZ(p), the roof's
    // z is ROOF_Z — so the back-heel's grounded-only guarantee rides baseZ.
    r.check('#8314 source pin: the back-heel stays grounded-only — the guarantee by construction',
        src.includes('if (p.z === baseZ(p) && near.length >= 2) {'), 'heel law')
    r.check('#8314 source pin: the butt trigger spends the tap memory inside the window',
        src.includes('gs.tick - p.lastTapT <= CFG.closePlay.tapWindow'), 'tap window')
    r.check('#8314 source pin: the hash carries both tail states',
        src.includes("mix(p.state === 'spinkick' ? 1 : 0)") && src.includes("mix(p.state === 'headbutt' ? 1 : 0)"), 'hash bits')
}

// --------------------------------------------- #8324 the music under the fight ---
// The cabinet's music law: five ORIGINAL beds in AudioController's MUSIC
// table ("WALNUTS STREET", "THE CLOSER", "THE RESCUE", "THE PRESS ROOM",
// "THE HIDEOUT"), the pure bedFor law
// in sim.js, and the shell director that only notices the change. The ears
// are ears — the browser leg below proves the ENGINE plays what the law
// names. Node pins what can be pinned without ears: the table, the originals
// promise, every branch of the law, the closer set against the wave tables'
// own, and the seam the hash law protects (the bed is shell state — it never
// enters gs, so stateHash stays byte-stable).
{
    const { MUSIC } = await import('../src/utils/AudioController.js')
    const beds = ['ddStreet', 'ddBoss', 'ddEnd', 'ddFactory', 'ddHideout']
    const tableOk = beds.every((k) => {
        const t = MUSIC[k]
        return t && t.step > 0 && t.lead.length === 32 && t.bass.length === 32 && t.perc.length === 32 &&
            t.lead.every((n) => Number.isInteger(n) && n >= 0 && n <= 108) &&
            t.bass.every((n) => Number.isInteger(n) && n >= 0 && n <= 108) &&
            t.perc.every((n) => n === 0 || n === 1 || n === 2)
    })
    r.check('#8324 the bed table is sound — five 32-step tracks, MIDI-clean lanes, live steps',
        tableOk,
        beds.map((k) => `${k}:${MUSIC[k] ? `${MUSIC[k].lead.length}/${MUSIC[k].bass.length}/${MUSIC[k].perc.length}@${MUSIC[k].step}` : 'MISSING'}`).join(' '))
    // header law: no transcribed cabinet themes — the mechanical half of the
    // promise is that these melodies are NEW work, not the shelf's own tracks
    // re-labeled (the joust/marble/contra/rtype precedent). The ears can check
    // the idiom; this leg proves the copy didn't happen.
    const others = Object.entries(MUSIC).filter(([k]) => !beds.includes(k)).map(([, t]) => JSON.stringify(t))
    const fresh = beds.every((k) => !others.includes(JSON.stringify(MUSIC[k])))
    r.check('#8324 the beds are originals — no melody is a copy of any bed already on the shelf',
        fresh, `shelfTracks=${others.length}`)
    // the closer set IS the wave tables' own (#7354's law made checkable):
    // every table closes with ONE named man, and every named man walks a table.
    const tables = [WAVES, WAVES_S2, WAVES_FACTORY, WAVES_S3]
    const closes = tables.map((t) => t[t.length - 1].spawns.map((s) => s.kind))
    const tableKinds = tables.flatMap((t) => t.flatMap((w) => w.spawns.map((s) => s.kind)))
    r.check('#8324 the closer set is the wave tables\' own — every table closes with one named man, and every named man walks a table',
        closes.every((m) => m.length === 1 && CLOSERS.includes(m[0])) && CLOSERS.every((k) => tableKinds.includes(k)),
        `closes=${closes.map((m) => m[0]).join(',')} set=${CLOSERS.join(',')}`)
    // the law itself, every branch, from the sim's own state shapes:
    const street = makeGame(41)
    r.check('#8324 bedFor — the plain fight rides the street theme',
        bedFor(street) === 'ddStreet', `bed=${bedFor(street)}`)
    const movie = makeGame(42, { intro: true })
    r.check('#8324 bedFor — the opening movie runs on its own voices: silence under the curtain',
        bedFor(movie) === null, `bed=${bedFor(movie)}`)
    const boss = makeGame(43)
    boss.enemies.push({ kind: 'bolo', state: 'walk' })
    const bossBed = bedFor(boss)
    boss.enemies[0].state = 'dying'
    r.check('#8324 bedFor — the named closer shifts the bed, and his fall holds it until the field is clean',
        bossBed === 'ddBoss' && bedFor(boss) === 'ddBoss', `walk=${bossBed} dying=${bedFor(boss)}`)
    const allClosers = CLOSERS.every((kind) => {
        const gs = makeGame(44)
        gs.enemies.push({ kind, state: 'walk' })
        return bedFor(gs) === 'ddBoss'
    })
    r.check('#8324 bedFor — every named man in the set shifts the bed, not just the champion',
        allClosers, CLOSERS.join(','))
    const end = makeGame(45)
    end.stage = 4
    end.marian = { x: 912, y: 170, freed: false, cuts: 0, cutT: 0, cheer: 0 }
    end.waveIdx = WAVES_S3.length
    end.enemies.length = 0
    const ropes = bedFor(end)
    end.marian.freed = true
    r.check('#8324 bedFor — the ropes lift the ending bed, and the cheer keeps it until the banner',
        ropes === 'ddEnd' && bedFor(end) === 'ddEnd', `ropes=${ropes} cheer=${bedFor(end)}`)
    const cleared = makeGame(46)
    cleared.mode = 'clear'
    r.check('#8324 bedFor — the clear banner hands the beat to the clear jingle: silence',
        bedFor(cleared) === null, `bed=${bedFor(cleared)}`)
    // #9177: the fight changes rooms — the place beds, every branch.
    const factory = makeGame(71)
    factory.stage = 3
    r.check('#9177 bedFor — the factory floor rides the press room, not the street',
        bedFor(factory) === 'ddFactory', `bed=${bedFor(factory)}`)
    const hideout = makeGame(72)
    hideout.stage = 4
    r.check('#9177 bedFor — the hideout rides its cold room until the ropes lift it',
        bedFor(hideout) === 'ddHideout', `bed=${bedFor(hideout)}`)
    const site = makeGame(73)
    site.stage = 2
    r.check('#9177 bedFor — the building site is still the street\'s fight',
        bedFor(site) === 'ddStreet', `bed=${bedFor(site)}`)
    const factoryBoss = makeGame(74)
    factoryBoss.stage = 3
    factoryBoss.enemies.push({ kind: 'foreman', state: 'walk' })
    r.check('#9177 bedFor — the named man still outranks the place: the factory walk-in shifts to the closer bed',
        bedFor(factoryBoss) === 'ddBoss', `bed=${bedFor(factoryBoss)}`)
    const hideoutRopes = makeGame(75)
    hideoutRopes.stage = 4
    hideoutRopes.marian = { x: 912, y: 170, freed: false, cuts: 0, cutT: 0, cheer: 0 }
    hideoutRopes.waveIdx = WAVES_S3.length
    hideoutRopes.enemies.length = 0
    r.check('#9177 bedFor — the ropes still outrank the room: the hideout lifts to the ending bed',
        bedFor(hideoutRopes) === 'ddEnd', `bed=${bedFor(hideoutRopes)}`)
    r.check('#8324 every bed the law names resolves in the engine (cross-file contract)',
        beds.every((k) => !!MUSIC[k]), beds.join(','))
    // the hash law: the bed is presentation OUTSIDE the sim — gs never holds
    // it, so a run hashes byte-identical with or without the music (the
    // #3047 referee law's shape, pinned where it lives).
    const simSrc = readFileSync(SIM, 'utf8')
    const idxSrc = readFileSync(join(ROOT, 'src/games/DoubleDragon/index.jsx'), 'utf8')
    r.check('#8324 the bed never enters the sim — gs stays clean and the director keeps bedNow as shell state (#2863\'s law)',
        !simSrc.includes('gs.bed') && idxSrc.includes('let bedNow = null') && !idxSrc.includes('gs.bed'),
        'no gs.bed in sim or shell; bedNow lives in the director')
}

{ // scout round 43 (#12029): the death-voice contract. S1 shipped the blue
  // seat's cry under a stale key (`die`) while the sim pushed `billy_die`
  // from day one — every Billy death was a rumble with no sound while S4's
  // `jimmy_die` spoke. Three pins: the sim's side of the contract, the
  // shell's side, and the generic net that would have caught the orphan.
    const simSrc43 = readFileSync(SIM, 'utf8')
    const idxSrc43 = readFileSync(join(ROOT, 'src/games/DoubleDragon/index.jsx'), 'utf8')

    // the sim's side: a lethal blow on the blue seat pushes billy_die, and
    // the seat-down that follows while the run lives on the red seat.
    {
        const gs = makeGame(11, { coop: true })
        gs.billy.lives = 1; gs.billy.inv = 0; gs.billy.hp = 1
        gs.enemies.push(mk('williams', gs.billy.x + 8, gs.billy.y, { state: 'attack', stateT: 2, attackCooldown: 0 }))
        const seen = []
        for (let i = 0; i < 600 && gs.billy.lives === 1; i++) { step(gs, {}); if (gs.events.length) { seen.push(...gs.events); gs.events.length = 0 } }
        r.check('#12029 the sim\'s death-voice contract: a lethal blow on the blue seat pushes billy_die',
            seen.includes('billy_die'), `events=${seen.join(',')}`)
        r.check('#12029 and the seat-down that follows — the run lives on the red seat',
            seen.includes('seat_down'), `events=${seen.join(',')}`)
    }

    // the shell's side: the sfx table names billy_die, and its body is a voice.
    const sfxBlock = idxSrc43.slice(idxSrc43.indexOf('const sfx = {'), idxSrc43.indexOf('// #2863: one join ritual'))
    const sfxKeys = new Set([...sfxBlock.matchAll(/^\s+([A-Za-z_][\w]*):\s*\(\)\s*=>/gm)].map((m) => m[1]))
    r.check('#12029 the shell answers the cry — billy_die is an sfx key with a play* voice',
        sfxKeys.has('billy_die') && /billy_die:\s*\(\)\s*=>\s*\{[^}]*(playSweep|playTone|playNoise|playFilteredNoise)/.test(sfxBlock),
        `keys=${sfxKeys.size}`)

    // the regression net: every event the sim statically pushes has a key.
    // Comparison-side literals ('crate', 'billy', 'kick') are not events;
    // a blue()-tagged push carries its red-seat _b twin too. 'jab' is the
    // one unreachable literal: its ternary guard is `seat === 'jimmy'`,
    // and blue() renames every red-seat event to '_b' — the bare name can
    // never leave the sim (Billy's punch keeps the shared hit/hit_hard,
    // #2857's own comment). Everything pushable must have a voice.
    const pushed = new Set()
    for (const m of simSrc43.matchAll(/events\.push\(([^)]*)\)/g)) {
        const arg = m[1]
        const isBlue = arg.includes('blue(')
        for (const lit of arg.matchAll(/'([^']+)'/g)) {
            const before = arg.slice(0, lit.index).trimEnd()
            const after = arg.slice(lit.index + lit[0].length).trimStart()
            if (before.endsWith('===') || before.endsWith('==') || before.endsWith('!==') || before.endsWith('!=')) continue
            if (after.startsWith('?')) continue
            pushed.add(lit[1])
            if (isBlue) pushed.add(lit[1] + '_b')
        }
    }
    const UNREACHABLE = new Set(['jab'])
    const silent = [...pushed].filter((e) => !sfxKeys.has(e) && !UNREACHABLE.has(e))
    r.check('#12029 no silent events — every event the sim statically pushes has an sfx voice',
        silent.length === 0, silent.length ? `silent=${silent.join(',')}` : `${pushed.size} pushed events, all voiced (jab unreachable)`)
}

{ // #12691: the billboard — the wood, the roof plane, and the two-level fight
    // The footprint is solid street ground; the roof is a plane you earn with
    // the wood; the bat Williams is the only climber on the street, and it
    // answers a seat that climbs. These pins hold every law of that shape —
    // the climb is a commitment, and the roof is not an escape.

    // the wood's own numbers
    r.check('#12691 the wood stands at its own numbers — the ladder at 566, the facade at 158, the lift at 44, the footprint 560..760',
        LADDER_X === 566 && FACADE_Y === 158 && ROOF_Z === 44 && ROOF_X0 === 560 && ROOF_X1 === 760,
        `LADDER_X=${LADDER_X} FACADE_Y=${FACADE_Y} ROOF_Z=${ROOF_Z} ROOF_X0=${ROOF_X0} ROOF_X1=${ROOF_X1}`)

    // leg A: the climb is a commitment — grab, ride, step off at the top;
    // the roof carries the body; the wood takes it back down.
    {
        const gs = makeGame(3)
        gs.waveIdx = 99; gs.camLock = true; gs.camX = 387
        gs.enemies.length = 0; gs.barrels.length = 0
        const p = gs.billy
        p.x = LADDER_X; p.y = 164; p.z = 0; p.lvl = 0; p.onLadder = false
        p.state = 'idle'; p.stateT = 0; p.face = 1; p.inv = 0
        const ev = {}
        const tally = () => { for (const name of gs.events) ev[name] = (ev[name] || 0) + 1; gs.events.length = 0 }
        // the grab: ArrowUp at the wood's foot takes the seat onto the wood
        step(gs, { up: true }); tally()
        r.check('#12691 the grab takes — ArrowUp at the wood\'s foot locks the seat onto the wood',
            p.onLadder && p.state === 'climb' && (ev.climb_grab || 0) === 1 && p.x === LADDER_X && p.y === FACADE_Y,
            `onLadder=${p.onLadder} state=${p.state} x=${p.x} y=${p.y}`)
        // the ride up: 40 ticks of climb carry the seat to the roof
        for (let i = 0; i < 60 && !ev.climb_off; i++) { step(gs, { up: true }); tally() }
        r.check('#12691 the ride lands on the roof — the top steps off at lift 44, the plane\'s own depth',
            p.lvl === 1 && p.z === ROOF_Z && p.y === 152 && !p.onLadder && p.state === 'idle' && (ev.climb_off || 0) === 1,
            `lvl=${p.lvl} z=${p.z} y=${p.y} onLadder=${p.onLadder}`)
        // the roof carries the walk — the plane\'s band holds the body
        for (let i = 0; i < 200; i++) { step(gs, { right: true }); tally() }
        r.check('#12691 the roof carries the walk — the seat crosses the plane and the camera\'s clamp holds it',
            p.x > 600 && p.x <= gs.camX + W - 8 && p.lvl === 1 && p.z === ROOF_Z,
            `x=${Math.round(p.x)} lvl=${p.lvl} z=${p.z}`)
        // walk back to the wood, take it down
        for (let i = 0; i < 300 && Math.abs(p.x - LADDER_X) > 5; i++) { step(gs, { left: true }); tally() }
        for (let i = 0; i < 60 && (ev.climb_off || 0) < 2; i++) { step(gs, { down: true }); tally() }
        r.check('#12691 the wood takes it back down — the bottom steps off at street level, the climb spent',
            p.lvl === 0 && p.z === 0 && p.y === 164 && !p.onLadder && (ev.climb_grab || 0) === 2 && (ev.climb_off || 0) === 2,
            `lvl=${p.lvl} z=${p.z} y=${p.y} grabs=${ev.climb_grab} offs=${ev.climb_off}`)
    }

    // leg B: the roof fight bites at the seat\'s own level — and a swing
    // never crosses the planes.
    {
        const gs = makeGame(3)
        gs.waveIdx = 99; gs.camLock = true; gs.camX = 387
        gs.enemies.length = 0; gs.barrels.length = 0
        const p = gs.billy
        p.x = 600; p.y = 140; p.z = ROOF_Z; p.lvl = 1; p.onLadder = false
        p.state = 'idle'; p.stateT = 0; p.face = 1; p.inv = 0
        const e = mk('williams', 612, 140, { attackCooldown: 99999, rest: { hasBat: false, lvl: 1, onLadder: false, climb: 1, climbDest: 1, z: ROOF_Z } })
        gs.enemies.push(e)
        const hp0 = e.hp
        step(gs, { punch: true })
        for (let i = 0; i < 20; i++) { step(gs, {}); gs.events.length = 0 }
        r.check('#12691 the roof fight bites — the punch at the seat\'s own level lands, and the man stays on the roof',
            e.hp === hp0 - 1 && e.lvl === 1 && e.z === ROOF_Z && !e.onLadder,
            `hp=${e.hp}/${hp0} lvl=${e.lvl} z=${e.z} onLadder=${e.onLadder}`)
    }
    {
        const gs = makeGame(3)
        gs.waveIdx = 99; gs.camLock = true; gs.camX = 387
        gs.enemies.length = 0; gs.barrels.length = 0
        const p = gs.billy
        p.x = 600; p.y = 154; p.z = ROOF_Z; p.lvl = 1; p.onLadder = false
        p.state = 'idle'; p.stateT = 0; p.face = 1; p.inv = 0
        const e = mk('williams', 612, 158, { attackCooldown: 99999, rest: { hasBat: false, lvl: 0, onLadder: false, climb: 0, climbDest: 0, z: 0 } })
        gs.enemies.push(e)
        const hp0 = e.hp
        step(gs, { punch: true })
        for (let i = 0; i < 20; i++) { step(gs, {}); gs.events.length = 0 }
        r.check('#12691 a swing never crosses the planes — the roof punch whooses past the street man below',
            e.hp === hp0 && e.lvl === 0 && e.z === 0,
            `hp=${e.hp}/${hp0} lvl=${e.lvl} z=${e.z}`)
    }

    // leg C: the bat answers the climb — the roof is not an escape.
    {
        const gs = makeGame(3)
        gs.waveIdx = 99; gs.camLock = true; gs.camX = 387
        gs.enemies.length = 0; gs.barrels.length = 0
        const p = gs.billy
        p.x = 620; p.y = 140; p.z = ROOF_Z; p.lvl = 1; p.onLadder = false
        p.state = 'idle'; p.stateT = 0; p.face = 1; p.inv = 0
        const bat = mk('williams', 700, 170, { attackCooldown: 0, rest: { hasBat: true, lvl: 0, onLadder: false, climb: 0, climbDest: 0, z: 0 } })
        gs.enemies.push(bat)
        let reached = false
        for (let i = 0; i < 900 && !reached; i++) {
            step(gs, {})
            gs.events.length = 0
            if (bat.lvl === 1 && !bat.onLadder) reached = true
        }
        r.check('#12691 the bat answers the climb — the seat on the roof is answered: the bat takes the wood and lands on the plane',
            reached && bat.lvl === 1 && !bat.onLadder && bat.z === ROOF_Z,
            `reached=${reached} lvl=${bat.lvl} onLadder=${bat.onLadder} z=${bat.z}`)
    }
    {
        // the twin without the bat never takes the wood — the climb is the
        // bat-holder\'s answer alone.
        const gs = makeGame(3)
        gs.waveIdx = 99; gs.camLock = true; gs.camX = 387
        gs.enemies.length = 0; gs.barrels.length = 0
        const p = gs.billy
        p.x = 620; p.y = 140; p.z = ROOF_Z; p.lvl = 1; p.onLadder = false
        p.state = 'idle'; p.stateT = 0; p.face = 1; p.inv = 0
        const twin = mk('williams', 700, 170, { attackCooldown: 0, rest: { hasBat: false, lvl: 0, onLadder: false, climb: 0, climbDest: 0, z: 0 } })
        gs.enemies.push(twin)
        let everClimbed = false
        for (let i = 0; i < 900; i++) {
            step(gs, {})
            gs.events.length = 0
            if (twin.onLadder || twin.lvl === 1) everClimbed = true
        }
        r.check('#12691 only the bat climbs — the twin on the same street never takes the wood',
            !everClimbed && twin.lvl === 0 && !twin.onLadder && twin.z === 0,
            `everClimbed=${everClimbed} lvl=${twin.lvl} onLadder=${twin.onLadder}`)
    }

    // leg D: a blow on the wood drops the man — the snap IS the fall.
    {
        const gs = makeGame(3)
        gs.waveIdx = 99; gs.camLock = true; gs.camX = 387
        gs.enemies.length = 0; gs.barrels.length = 0
        const p = gs.billy
        p.x = 576; p.y = 164; p.z = 0; p.lvl = 0; p.onLadder = false
        p.state = 'idle'; p.stateT = 0; p.face = -1; p.inv = 0
        const rider = mk('williams', LADDER_X, FACADE_Y, { state: 'climb', attackCooldown: 99999, rest: { hasBat: true, lvl: 0, onLadder: true, climb: 0.5, climbDest: 1, z: 22 } })
        gs.enemies.push(rider)
        const hp0 = rider.hp
        step(gs, { punch: true })
        for (let i = 0; i < 20; i++) { step(gs, {}); gs.events.length = 0 }
        r.check('#12691 a blow on the wood drops the man — the rider snaps to the street before the damage claims the state',
            rider.hp === hp0 - 1 && !rider.onLadder && rider.lvl === 0 && rider.z === 0 && rider.y === 164,
            `hp=${rider.hp}/${hp0} onLadder=${rider.onLadder} lvl=${rider.lvl} z=${rider.z} y=${rider.y}`)
    }

    // leg E: the building law — the footprint is solid street ground, the
    // roof plane is its own world.
    {
        const gs = makeGame(3)
        gs.waveIdx = 99; gs.camLock = true; gs.camX = 387
        gs.enemies.length = 0; gs.barrels.length = 0
        r.check('#12691 the footprint is solid street ground — the facade never opens to the street',
            blocked(gs, 660, 140, 0, 0) === true && blocked(gs, 660, 164, 0, 0) === false,
            `inside=${blocked(gs, 660, 140, 0, 0)} sidewalk=${blocked(gs, 660, 164, 0, 0)}`)
        r.check('#12691 the roof plane is its own world — open inside the band, solid off it',
            blocked(gs, 660, 140, 0, 1) === false && blocked(gs, 500, 140, 0, 1) === true && blocked(gs, 660, 160, 0, 1) === true,
            `plane=${blocked(gs, 660, 140, 0, 1)} offx=${blocked(gs, 500, 140, 0, 1)} offy=${blocked(gs, 660, 160, 0, 1)}`)
        const p = gs.billy
        p.x = 660; p.y = 164; p.z = 0; p.lvl = 0; p.state = 'idle'; p.face = 1; p.inv = 0
        let inside = false
        for (let i = 0; i < 300; i++) {
            step(gs, { right: true, up: true })
            gs.events.length = 0
            if (p.x >= ROOF_X0 && p.x <= ROOF_X1 && p.y < FACADE_Y) inside = true
        }
        r.check('#12691 the facade holds — walking the street never ends a body inside the footprint',
            !inside && p.y >= FACADE_Y && p.x >= 690,
            `inside=${inside} x=${Math.round(p.x)} y=${p.y.toFixed(1)}`)
    }

    // leg F: the honest autopilot never climbs — wave 3 stocks the bat, the
    // bat stays a street fight, and the stage still clears.
    {
        const gs = makeGame(4)
        let batSeen = false
        let batClimbed = false
        while (gs.tick < 20000) {
            step(gs, autopilot(gs))
            gs.events.length = 0
            for (const e of gs.enemies) {
                if (e.hasBat && e.state !== 'dying') {
                    batSeen = true
                    if (e.onLadder || (e.lvl || 0) === 1) batClimbed = true
                }
            }
            if (gs.mode !== 'play') break
        }
        r.check('#12691 the autopilot street fight — wave 3 stocks the bat, the bat never climbs, and the stage clears',
            batSeen && !batClimbed && gs.mode === 'clear' && gs.bannerKind === 'stage1',
            `batSeen=${batSeen} batClimbed=${batClimbed} mode=${gs.mode} banner=${gs.bannerKind} tick=${gs.tick}`)
    }

    // leg G: the source pins — the wave table, the spawn law, the art, the shell.
    {
        const simSrc = readFileSync(SIM, 'utf8')
        const artSrc = readFileSync(new URL('../src/games/DoubleDragon/art.js', import.meta.url), 'utf8')
        const jsxSrc = readFileSync(new URL('../src/games/DoubleDragon/index.jsx', import.meta.url), 'utf8')
        const batCount = (simSrc.match(/bat: true/g) || []).length
        r.check('#12691 the wave table stocks the bat — stage 1 wave 3 is the billboard wave, and no other chapter carries a bat',
            batCount === 1
            && /triggerX: 560, spawns: \[\{ kind: 'abobo', side: 'right' \}, \{ kind: 'williams', side: 'left', bat: true \}, \{ kind: 'williams', side: 'right', whip: true \}\]/.test(simSrc),
            `bat:true count=${batCount}`)
        r.check('#12691 the spawn law carries the two-level truth — the fields, and the footprint clamp that walks a body out of the solid ground',
            simSrc.includes('hasBat: false, lvl: 0, onLadder: false, climb: 0, climbDest: 0, z: 0,')
            && simSrc.includes('if (gs.stage === 1 && e.x >= ROOF_X0 && e.x <= ROOF_X1 && e.y < FACADE_Y) e.y = FACADE_Y + 8'),
            'spawn fields + clamp')
        r.check('#12691 the level law is baseZ — every grounded gate reads the seat\'s own plane, never a bare zero',
            simSrc.includes('const baseZ = (p) => ((p.lvl || 0) === 1 ? ROOF_Z : 0)'),
            'baseZ')
        r.check('#12691 the art stands the billboard — the building is drawn, the climb pose exists, the man\'s floor rides his lift',
            artSrc.includes('function billboardBuilding') && artSrc.includes('billboardBuilding(ctx, camX)')
            && artSrc.includes("if (pose === 'climb')") && artSrc.includes('let esy = sy - Math.round(e.z || 0)'),
            'billboard + climb pose + esy')
        r.check('#12691 the shell reports the climb — probe and state carry the level read, the menu seats the billboard',
            jsxSrc.includes('billyLvl:') && jsxSrc.includes('billyClimb:') && jsxSrc.includes('climbers:') && jsxSrc.includes('batGoon:')
            && jsxSrc.includes('window.__ddTest.setup({ billboard: true })') && jsxSrc.includes('opts.billboard'),
            'hooks + fixture + menu')
    }
}

// ------------------------------------------------------------- the mutants ---
if (MUTANT) {
    const src = readFileSync(SIM, 'utf8')
    const plants = [
        {
            // #8314: the tail never joined — the air kick press stays the flat
            // boot and the spinning jump kick is unreachable.
            name: 'tail-blind',
            anchor: "        p.state = 'spinkick'; p.stateT = 0; p.spinFlip = true; p.attackHit = new Set()",
            plant: "        p.state = 'kick'; p.stateT = 0; p.attackHit = new Set() /* MUTANT(tail-blind): the air kick press stays the flat boot */",
            harm: async (mod) => {
                const gs = mod.makeGame(14)
                gs.waveIdx = 99
                gs.enemies.length = 0
                gs.barrels.length = 0
                gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 9999
                mod.step(gs, { a: true })
                for (let i = 0; i < 4; i++) { mod.step(gs, {}); gs.events.length = 0 }
                mod.step(gs, { b: true })
                return gs.billy.state !== 'spinkick'
                    ? 'HARM NAMED: the air kick press stays the flat boot — the spinning jump kick is unreachable as a move, the spin never answers the press, and the gap\'s tail stays open in the shipped game: the dragons keep #8288\'s half of the close play and lose the second half'
                    : null
            },
        },
        {
            // #7775 gap 3: the table never stands in the world — the chapters
            // stay bare and the seven-deep armory stays three-deep forever.
            name: 'table-blind',
            anchor: 'export function makeTable(stage = 1) {\n    const mid = ((DEEP_TOP + DEEP_BOT) / 2) | 0',
            plant: 'export function makeTable(stage = 1) {\n    if (stage) return [] /* MUTANT(table-blind): the table never enters the world */\n    const mid = ((DEEP_TOP + DEEP_BOT) / 2) | 0',
            harm: async (mod) => {
                const stocked = [1, 2, 3, 4].every((s) => mod.makeTable(s).length > 0)
                const gs = mod.makeGame(1)
                return !stocked && gs.pickups.length === 0
                    ? 'HARM NAMED: every chapter stands bare — the street, site, floor and yard stock nothing, and the arcade\u2019s seven-deep weapon table stays three-deep: the bat, powder, stone and carton never enter the fight, and the gap this commission close stays open in the shipped game'
                    : null
            },
        },
        {
            // #7775 gap 3: the powder walks the lane and never blows — the
            // fuse's read was a lie and the table's biggest weapon is a dud.
            name: 'dynamite-dud',
            anchor: 'if (!done && (pr.x < 8 || pr.x > STAGE_W - 8 || pr.fuse <= 0)) done = true',
            plant: 'if (!done && (pr.x < 8 || pr.x > STAGE_W - 8 || false)) done = true /* MUTANT(dynamite-dud): the fuse never speaks */',
            harm: async (mod) => {
                const gs = mod.makeGame(13)
                gs.waveIdx = 99
                gs.enemies.length = 0
                gs.barrels.length = 0
                gs.billy.weapon = 'dynamite'; gs.billy.face = 1; gs.billy.state = 'idle'
                mod.step(gs, { punch: true })
                let blew = false
                for (let i = 0; i < mod.CFG.dynamite.fuse + 30 && !blew; i++) { mod.step(gs, {}); gs.events.length = 0; if (gs.events.includes('dynamite_blast')) blew = true }
                return !blew
                    ? 'HARM NAMED: the stick walks the clean lane and never blows — the fuse is a read with no consequence, the blast never arrives, and the dynamite is a dud the player learns to fear for nothing: the arcade\u2019s powder barrel becomes a thrown stick'
                    : null
            },
        },
        {
            // #7775 gap 3: the bat bites but never drops the man — the
            // table's swing loses its knockdown authority.
            name: 'bat-soft',
            anchor: "const down = p.state === 'kick' || stick || p.state === 'whip' || p.state === 'bat' || p.state === 'uppercut'",
            plant: "const down = p.state === 'kick' || stick || p.state === 'whip' || p.state === 'uppercut' /* MUTANT(bat-soft): the bat's swing never floors a man */",
            harm: async (mod) => {
                const gs = mod.makeGame(12)
                gs.waveIdx = 99
                gs.billy.weapon = 'bat'; gs.billy.face = 1; gs.billy.state = 'idle'
                const e = { id: 900, kind: 'williams', x: gs.billy.x + 20, y: gs.billy.y, face: -1, hp: 9, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: false, castCooldown: 0, attackCooldown: 99999, inv: 0, spinHit: false }
                gs.enemies.push(e)
                mod.step(gs, { punch: true })
                for (let i = 0; i < 16; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return e.hp === 5 && e.state !== 'down'
                    ? 'HARM NAMED: the arc bites (9 -> 5) but the man stays on his feet — the bat swings like a wet noodle, the knockdown law forgets the table, and a swung bat becomes a slower, weaker jab: the melee answer loses its authority'
                    : null
            },
        },
        {
            // #12691: the bat never answers the climb — the roof becomes a
            // free escape and the two-level fight turns decorative.
            name: 'climb-blind',
            anchor: "        if (e.hasBat && !e.onLadder && b.state !== 'dying' && e.attackCooldown <= 0\n            && attackerCount(gs) < attackerCap(gs)) {",
            plant: "        if (false) { /* MUTANT(climb-blind): the bat never answers the climb */",
            harm: async (mod) => {
                const gs = mod.makeGame(4)
                gs.waveIdx = 99; gs.camLock = true; gs.camX = 387
                gs.enemies.length = 0; gs.barrels.length = 0
                const p = gs.billy
                p.x = 620; p.y = 140; p.z = 44; p.lvl = 1; p.onLadder = false
                p.state = 'idle'; p.stateT = 0; p.face = 1; p.inv = 0
                const bat = { id: 901, kind: 'williams', x: 700, y: 170, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasWhip: false, atkKind: null, lash: 0, hasKnife: false, castCooldown: 0, attackCooldown: 0, mirrorCool: 0, tossCool: 1e9, fury: 0, inv: 0, spinHit: false, hasBat: true, lvl: 0, onLadder: false, climb: 0, climbDest: 0, z: 0 }
                gs.enemies.push(bat)
                for (let i = 0; i < 900; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return !bat.onLadder && bat.lvl !== 1
                    ? 'HARM NAMED: the bat never takes the wood — a seat that climbs out of the street fight is an escape, the two-level fight is decorative, and the billboard wave loses its only law: the climb is a commitment, and the bat-holder answers it'
                    : null
            },
        },
        {
            // #8288: the lean never lands the grip — the hair-grab's walk-in
            // trigger goes dark and the signature close play stays a phantom.
            name: 'grip-blind',
            anchor: "        if (mark) {\n            mark.state = 'held'; mark.stateT = 0; mark.kb = 0; mark.wob = 0",
            plant: "        if (mark && false) {\n            mark.state = 'held'; mark.stateT = 0; mark.kb = 0; mark.wob = 0 /* MUTANT(grip-blind): the lean never lands the grip */",
            harm: async (mod) => {
                const gs = mod.makeGame(61)
                gs.waveIdx = 99
                gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
                gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 0; gs.billy.state = 'idle'
                gs.enemies.push({ id: 6001, kind: 'williams', x: 108, y: 160, face: -1, hp: 4, state: 'stagger', stateT: 14, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: false, atkKind: null, lash: 0, castCooldown: 0, attackCooldown: 99999, mirrorCool: 0, fury: 0, inv: 0, spinHit: false })
                mod.step(gs, {})
                return gs.billy.state !== 'grab' && gs.enemies[0].state !== 'held'
                    ? 'HARM NAMED: the lean never lands the grip — a staggered man walked into by a grounded dragon is never grabbed, the hair-grab stays a phantom, and the arcade\u2019s signature close play never enters the fight: the grapple game is absent'
                    : null
            },
        },
        {
            // #9355 (#7775 gap 4): A inside the grip never commits the lift —
            // the suplex stays a phantom and the grip's third road stays shut.
            name: 'suplex-blind',
            anchor: '                if ((pad.a || pad.jump) && p.pressCooldown <= 0) {',
            plant: '                if (false && (pad.a || pad.jump) && p.pressCooldown <= 0) { /* MUTANT(suplex-blind): A inside the grip never commits the lift */',
            harm: async (mod) => {
                const gs = mod.makeGame(81)
                gs.waveIdx = 99
                gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
                gs.billy.x = 100; gs.billy.y = 160; gs.billy.face = 1; gs.billy.inv = 0; gs.billy.pressCooldown = 0
                gs.billy.state = 'grab'; gs.billy.stateT = 0; gs.billy.knees = 0; gs.billy.holdT = 0
                const e = { id: 6002, kind: 'williams', x: 103, y: 160, face: -1, hp: 30, state: 'held', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: false, atkKind: null, lash: 0, castCooldown: 0, attackCooldown: 99999, mirrorCool: 0, fury: 0, inv: 0, spinHit: false, kb: 0 }
                gs.enemies.push(e)
                gs.billy.holdId = 6002
                mod.step(gs, { a: true })
                for (let i = 0; i < 20; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return gs.billy.state !== 'suplex'
                    ? 'HARM NAMED: A inside the grip never commits the lift — the dragon holds the man and nothing ever leaves the hands, the suplex stays a phantom, and the arcade\u2019s signature throw can never be reached: the grip has two roads where it should have three'
                    : null
            },
        },
        {
            // #7775 gap 3: the carton slides flat like a stone — the crate's
            // light cousin loses its arc and the bounce law reads as a bug.
            name: 'carton-stone',
            anchor: 'z: 12, vz: CFG.carton.vz, hops: 0, hopsMax: CFG.carton.hops,',
            plant: 'z: 0, vz: 0, hops: 0, hopsMax: CFG.carton.hops, /* MUTANT(carton-stone): the carton never leaves the ground */',
            harm: async (mod) => {
                const gs = mod.makeGame(15)
                gs.waveIdx = 99
                gs.billy.weapon = 'carton'; gs.billy.face = 1; gs.billy.state = 'idle'
                mod.step(gs, { punch: true })
                let pr = null
                for (let i = 0; i < 6 && !pr; i++) { mod.step(gs, {}); gs.events.length = 0; pr = gs.projectiles.find((q) => q.kind === 'carton') || null }
                let maxZ = 0
                for (let i = 0; i < 90 && gs.projectiles.includes(pr); i++) { mod.step(gs, {}); gs.events.length = 0; if (pr) maxZ = Math.max(maxZ, pr.z) }
                return maxZ < 1
                    ? 'HARM NAMED: the carton never leaves the lane — no arc, no hop, the bounce law slides it flat like a stone: the crate\u2019s light cousin loses the one read that tells it apart from the rock, and "crates bounce" stops being true of the table'
                    : null
            },
        },
        {
            // #7775 gap 3: the spent stone comes back as steel — the casing
            // law breaks and the yard becomes an armoury.
            name: 'casing-blind',
            anchor: "gs.events.push('rock_spent')   // #7775 gap 3: the stone does not splinter — it lands with a thud",
            plant: "gs.events.push('rock_spent'); gs.pickups.push({ x: clamp(pr.x, 8, STAGE_W - 8), y: pr.y, kind: 'rock', bob: 0 }) /* MUTANT(casing-blind): the spent rock lands as a pickup */",
            harm: async (mod) => {
                const gs = mod.makeGame(14)
                gs.waveIdx = 99
                gs.enemies.length = 0
                gs.billy.weapon = 'rock'; gs.billy.face = 1; gs.billy.state = 'idle'
                const before = gs.pickups.length
                mod.step(gs, { punch: true })
                // the heave winds up ~3 ticks and the stone ROLLS to the
                // wall — it spends at ~tick 84; an 80-tick window never sees
                // the spent line and the mutant survives on a technicality.
                for (let i = 0; i < 130; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return gs.pickups.length > before
                    ? 'HARM NAMED: the spent stone lands back on the street as pickable steel — the casing law (#7745, "a spent heavy is nobody\u2019s pickup") breaks for the table, one thrown rock becomes an infinite rock, and the yard fills with free ammunition: the economy the whole weapon system rides collapses'
                    : null
            },
        },
        {
            // #7775 gap 3: the table in hand goes invisible to the hash — a
            // dynamite and a knife at the same pixel share a future.
            name: 'hash-blind',
            anchor: 'mix(p.weapon ? (WEAPON_HASH[p.weapon] || 0) : 0)',
            plant: 'mix(0) /* MUTANT(hash-blind): the weapon kind stops riding the hash */',
            harm: async (mod) => {
                const gs = mod.makeGame(16)
                gs.billy.weapon = 'knife'; const hKnife = mod.stateHash(gs)
                gs.billy.weapon = 'dynamite'; const hDyn = mod.stateHash(gs)
                gs.billy.weapon = 'rock'; const hRock = mod.stateHash(gs)
                return hKnife === hDyn && hDyn === hRock
                    ? 'HARM NAMED: a knife, a dynamite and a rock at the same pixel hash to one future — the table in hand is invisible to the replay\u2019s eye, the carry law (#7775\u2019s own "a drum in the hand and an empty hand differ") is broken for the whole table, and a seed that looks won can be won by a different game than the one played'
                    : null
            },
        },
        {
            name: 'retrieval-dead',
            anchor: 'e.knifeUser && !e.hasKnife && adx > def.reach + 6',
            plant: 'false && e.knifeUser && !e.hasKnife && adx > def.reach + 6 /* MUTANT(retrieval-dead): throwers forget where they dropped their steel */',
            harm: async (mod) => {
                const gs = mod.makeGame(49)
                gs.billy.inv = 0
                gs.enemies.push({ id: 945, kind: 'duel', x: gs.billy.x + 70, y: gs.billy.y + 11, face: -1, hp: 10, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: true, knifeUser: true, castCooldown: 0, attackCooldown: 999999, inv: 0, spinHit: false })
                const e = gs.enemies[0]
                let threw = false
                for (let i = 0; i < 1200; i++) {
                    mod.step(gs, {}, {})
                    if (gs.events.includes('goon_throw')) threw = true
                    gs.events.length = 0
                    if (e.state === 'dying') break
                }
                return threw && !e.hasKnife
                    ? 'HARM NAMED: the lieutenant threw his knife and never went back for it — with no fetch the duel is one cast deep, then a fist fight at the boss\'s own disadvantage: the arcade\'s fight over the asphalt simply vanishes'
                    : null
            },
        },
        {
            name: 'willy-deaf',
            anchor: 'if (e.stateT === 3 || e.stateT === 12 || e.stateT === 21) {',
            plant: 'if (false) { /* MUTANT(willy-deaf): the magazine never fires */',
            harm: async (mod) => {
                const gs = mod.makeGame(78)
                gs.billy.inv = 0
                gs.enemies.push({ id: 974, kind: 'willy', x: gs.billy.x + 120, y: gs.billy.y, face: -1, hp: 16, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 0, attackCooldown: 99999, inv: 0, spinHit: false })
                let fired = false
                for (let i = 0; i < 240; i++) {
                    mod.step(gs, {})
                    if (gs.projectiles.some((p) => p.bullet)) fired = true
                    gs.events.length = 0
                }
                return !fired
                    ? 'HARM NAMED: the leader cocks the gun and the magazine never speaks — the arcade\'s ending battle becomes another fist fight, and the run\'s only bullet-dodge beat vanishes'
                    : null
            },
        },
        {
            name: 'knock-frozen',
            anchor: 'if (p.knock === 0) {',
            plant: 'if (p.knock === -1) { /* MUTANT(knock-frozen): the beat never ends */',
            harm: async (mod) => {
                const gs = mod.makeGame(7)
                gs.billy.inv = 0
                gs.billy.hp = 1 // #8969: the meter rides the probe — the hit that lands must spend the bank the harm names
                gs.enemies.push({ id: 903, kind: 'williams', x: gs.billy.x + 8, y: gs.billy.y, face: -1, hp: 4, state: 'attack', stateT: 2, anim: 0, hasStick: false, stickDropped: false, attackCooldown: 60, inv: 0, spinHit: false })
                for (let i = 0; i < 120; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return gs.billy.lives === 2 && gs.billy.state === 'down'
                    ? `HARM NAMED: the seat dropped and never came back up (still flat ${120} ticks after the hit) — a knockdown without a remount is a softlock: one hit ends the fight even while the bank says lives remain`
                    : null
            },
        },
        {
            name: 'flash-deaf',
            anchor: 'e.flash = 6',
            plant: 'e.flash = 0 /* MUTANT(flash-deaf): landed blows stop lighting up */',
            harm: async (mod) => {
                const gs = mod.makeGame(11)
                const e = { id: gs.nextId++, kind: 'williams', x: gs.billy.x + 12, y: gs.billy.y, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, attackCooldown: 999, inv: 0, spinHit: false }
                gs.enemies.push(e)
                let hitSeen = false, litSeen = false
                for (let i = 0; i < 10; i++) { mod.step(gs, i === 0 ? { punch: true } : {}, {}); gs.events.length = 0; if (e.hp < 4) hitSeen = true; if (e.flash > 0) litSeen = true }
                return hitSeen && !litSeen
                    ? `HARM NAMED: a blow landed (hp 4 -> ${e.hp}) but the man never lit — hits with no flash and no bar leave a newcomer convinced their fists do nothing, which is exactly the #2874 complaint`
                    : null
            },
        },
        {
            name: 'tip-dead',
            anchor: 'tipT: CFG.tipHold,',
            plant: 'tipT: 0, /* MUTANT(tip-dead): the cabinet never says which keys */',
            harm: async (mod) => {
                const gs = mod.makeGame(3)
                return gs.tipT === 0
                    ? 'HARM NAMED: a fresh run shows no key strip at all — PRESS ANY KEY and hope is how a first-timer dies confused (#2874 item 3)'
                    : null
            },
        },
        {
            name: 'tip-blind',
            anchor: "export const TIP_TOUCH = 'D-PAD WALKS  JUMP  KICK  PUNCH'",
            plant: "export const TIP_TOUCH = 'STICK WALKS  JUMP  KICK  PUNCH' /* MUTANT(tip-blind): the strip names a stick the glass never draws */",
            harm: async (mod) => (mod.TIP_TOUCH.startsWith('D-PAD WALKS')
                ? null
                : 'HARM NAMED: the first-timer strip teaches STICK WALKS while every pad this game declares walks on the d-pad — a thumb hunts a stick that never appears on the glass (#8862)'),
        },
        {
            name: 'depth-blind',
            anchor: 'zRel && Math.abs(e.x - b.x) <= def.reach + 4 && Math.abs(e.y - b.y) <= 8 && b.state !== \'grabbed\'',
            plant: 'zRel && Math.abs(e.x - b.x) <= def.reach + 4 && Math.abs(e.y - b.y) <= 400 /* MUTANT(depth-blind): the belt axis stops mattering */',
            harm: async (mod) => {
                const gs = mod.makeGame(2)
                gs.billy.inv = 0
                gs.billy.x = 100; gs.billy.y = 180
                gs.billy.hp = 1 // #8969: the meter rides the probe — the wrongly-landed swing must spend the bank the harm names
                gs.enemies.push({ id: 901, kind: 'williams', x: 112, y: 150, face: 1, hp: 4, state: 'attack', stateT: 1, anim: 0, hasStick: false, stickDropped: false, attackCooldown: 0, inv: 0, spinHit: false })
                for (let i = 0; i < 8; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return gs.billy.lives < 3
                    ? `HARM NAMED: a swing on a lane 30 deep reached Billy anyway (lives ${3} -> ${gs.billy.lives}) — depth is the dodge in a belt-scroller; without it you can never avoid a fight, and the genre is dead`
                    : null
            },
        },
        {
            name: 'charge-blind',
            anchor: 'b.z <= baseZ(b) + 6 && (b.lvl || 0) === (e.lvl || 0) && Math.abs(e.x - b.x) <= 16 && Math.abs(e.y - b.y) <= 8',
            plant: 'b.z <= baseZ(b) + 6 && (b.lvl || 0) === (e.lvl || 0) && Math.abs(e.x - b.x) <= 16 && Math.abs(e.y - b.y) <= 400 /* MUTANT(charge-blind): the body-check ignores the belt */',
            harm: async (mod) => {
                const gs = mod.makeGame(13)
                gs.billy.inv = 0
                gs.billy.y = 180
                gs.billy.hp = 1 // #8969: the meter rides the probe — the charge that crosses the lane must spend the bank the harm names
                gs.enemies.push({ id: 902, kind: 'abobo', x: gs.billy.x + 40, y: 168, face: -1, hp: 14, state: 'charge', stateT: 3, anim: 0, hasStick: false, stickDropped: false, attackCooldown: 0, inv: 0, spinHit: false })
                for (let i = 0; i < 40; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return gs.billy.lives < 3
                    ? `HARM NAMED: Abobo's charge crossed 12 pixels of open lane and took a life anyway (lives 3 -> ${gs.billy.lives}) — the telegraph becomes worthless if you cannot sidestep it on the depth axis`
                    : null
            },
        },
        {
            name: 'barrel-ghost',
            anchor: 'return gs.barrels.some((bar) => Math.abs(bar.x - x) <= 10 + radius && Math.abs(bar.y - y) <= 11 + radius)',
            plant: 'return false /* MUTANT(barrel-ghost): the props stop being solid */',
            harm: async (mod) => {
                const gs = mod.makeGame(22)
                gs.camLock = true; gs.camX = 280          // same seat as the pin: no camera warp
                gs.waveIdx = 9; gs.waveActive = false      // no wave mid-fixture
                const bar = gs.barrels.find((q) => q.x === 430)
                gs.billy.x = 400; gs.billy.y = bar.y; gs.billy.face = 1
                for (let i = 0; i < 60; i++) { mod.step(gs, { right: true }); gs.events.length = 0 }
                return gs.billy.x > bar.x + 11
                    ? `HARM NAMED: Billy strolled straight through mid-lane wood (x ${gs.billy.x.toFixed(0)} past barrel ${bar.x}) — solid props are the weapons wall; ghosts erase the cover, the hop and the lane-play the S2 street is built on`
                    : null
            },
        },
        {
            name: 'blade-blind',
            anchor: 'if (p.inv <= 0 && p.z <= 6 && (pr.lvl || 0) === (p.lvl || 0) && Math.abs(pr.x - p.x) <= 10 && Math.abs(pr.y - p.y) <= 7)',
            plant: 'if (p.inv <= 0 && p.z <= 6 && (pr.lvl || 0) === (p.lvl || 0) && Math.abs(pr.x - p.x) <= 10 && Math.abs(pr.y - p.y) <= 400 /* MUTANT(blade-blind): thrown steel ignores the belt */)',
            harm: async (mod) => {
                const gs = mod.makeGame(41)
                gs.billy.inv = 0
                gs.billy.y = 180
                gs.billy.hp = 1 // #8969: the meter rides the probe — the steel that crosses the lane must spend the bank the harm names
                gs.projectiles.push({ id: 999, x: gs.billy.x - 40, y: 170, vx: 3, spin: 0, side: 'goon' })
                for (let i = 0; i < 60; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return gs.billy.lives < 3
                    ? `HARM NAMED: a cast blade crossed ten pixels of open lane and took a life anyway (lives 3 -> ${gs.billy.lives}) — if thrown steel ignores the depth axis, the casters cannot be dodged and the weapons wall is a coin-flip`
                    : null
            },
        },
        {
            name: 'rescue-blind',
            anchor: 'if (!m.freed && rescueReady(gs)) {',
            plant: 'if (false && !m.freed && rescueReady(gs)) { /* MUTANT(rescue-blind): the ropes ignore every cut */',
            harm: async (mod) => {
                const gs = mod.makeGame(2)
                const max = 120000
                while (gs.tick < max) {
                    mod.step(gs, mod.autopilot(gs))
                    gs.events.length = 0
                    if (gs.mode === 'gameover') break
                    if (gs.cleared && gs.mode === 'play' && gs.stage === 1) break
                }
                return !(gs.cleared && gs.stage === 1)
                    ? `HARM NAMED: the honest autopilot ran 120,000 ticks and never brought Marian home (stage ${gs.stage}, freed ${gs.marian ? gs.marian.freed : 'n/a'}) — if the ropes ignore the cut, the commission has no ending and the loop can never be won`
                    : null
            },
        },
        {
            name: 'ally-blind',
            anchor: '    const cands = activeFighters(gs)\n    if (cands.length === 0) return gs.billy',
            plant: '    return gs.billy /* MUTANT(ally-blind): the crowd only ever sees Billy */',
            harm: async (mod) => {
                const gs = mod.makeGame(21, { coop: true })
                gs.waveIdx = 9; gs.camLock = true; gs.camX = 200
                gs.billy.x = gs.camX + 40; gs.billy.y = 140; gs.billy.inv = 999
                gs.jimmy.x = gs.camX + 240; gs.jimmy.y = 190; gs.jimmy.inv = 999
                gs.jimmy.human = true   // seated idle — the test is what the CROWD does
                gs.enemies.push({ id: 911, kind: 'williams', x: gs.camX + 260, y: 190, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, attackCooldown: 0, inv: 0, spinHit: false })
                let minX = Infinity
                let sawBillyTgt = false
                for (let i = 0; i < 150; i++) {
                    mod.step(gs, {}, {})
                    const q = gs.enemies[0]
                    if (q) { minX = Math.min(minX, q.x); if (q.tgt === 'billy') sawBillyTgt = true }
                    gs.events.length = 0
                }
                return (sawBillyTgt || minX < gs.camX + 200)
                    ? `HARM NAMED: a thug 20px off Jimmy's shoulder marched over 60 pixels across the screen to work Billy instead (closest x=${minX.toFixed(0)}, tgt=${sawBillyTgt ? 'billy' : 'never set'}) — if the crowd only sees the first dragon, co-op collapses into solo-with-a-statue and the second player is scenery`
                    : null
            },
        },
        {
            name: 'seat-blind',
            anchor: "        if (activeFighters(gs).length === 0) { gs.mode = 'gameover'; return }",
            plant: "        if (true) { gs.mode = 'gameover'; return } /* MUTANT(seat-blind): one drained seat ends the run */",
            harm: async (mod) => {
                const gs = mod.makeGame(23, { coop: true })
                gs.waveIdx = 9; gs.camLock = true; gs.camX = 200
                gs.jimmy.x = gs.camX + 240; gs.jimmy.y = 190; gs.jimmy.inv = 0; gs.jimmy.lives = 1; gs.jimmy.hp = 1; gs.jimmy.human = true // #8969: the meter rides the probe — Jimmy's last life must fall for the seat-blind harm to name
                gs.billy.x = gs.camX + 40; gs.billy.y = 140; gs.billy.inv = 999
                gs.enemies.push({ id: 912, kind: 'williams', x: gs.camX + 248, y: 190, face: -1, hp: 4, state: 'attack', stateT: 2, anim: 0, hasStick: false, stickDropped: false, attackCooldown: 0, inv: 0, spinHit: false, tgt: 'jimmy' })
                for (let i = 0; i < 40; i++) { mod.step(gs, {}, {}); gs.events.length = 0 }
                return gs.mode === 'gameover' && gs.billy.lives === CFG.lives
                    ? `HARM NAMED: Jimmy's last life fell and the whole run ended while Billy stood there with all 3 lives (mode=${gs.mode}, billy=${gs.billy.lives}) — the arcade co-op promise is that the partner carries you; one bank empty is a seat down, not a game over`
                    : null
            },
        },
        {
            name: 'one-voice',
            anchor: "const blue = (seat, ev) => (seat === 'jimmy' ? ev + '_b' : ev)",
            plant: 'const blue = (seat, ev) => ev /* MUTANT(one-voice): both dragons share one voice */',
            harm: async (mod) => {
                const gs = mod.makeGame(31, { coop: true })
                gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0
                gs.jimmy.human = true
                gs.jimmy.inv = 999; gs.jimmy.x = 140; gs.jimmy.y = 180
                gs.billy.inv = 999
                gs.enemies.push({ id: 913, kind: 'williams', x: 152, y: 180, face: -1, hp: 30, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, attackCooldown: 999, inv: 0, spinHit: false })
                const ev = []
                mod.step(gs, {}, { punch: true }); ev.push(...gs.events); gs.events.length = 0
                for (let i = 0; i < 8; i++) { mod.step(gs, {}, {}); ev.push(...gs.events); gs.events.length = 0 }
                return !ev.some((e) => e.endsWith('_b'))
                    ? `HARM NAMED: the blue seat swung and nothing carried a _b tag (${ev.join('|') || 'silence'}) — one shared voice for two dragons means the ear cannot tell who is fighting; the seats blur`
                    : null
            },
        },
        {
            name: 'guardian-deaf',
            anchor: '        if (holder) target = holder',
            plant: '        if (false && holder) target = holder /* MUTANT(guardian-deaf): the seat stops seeing its brother in grips */',
            harm: async (mod) => {
                const gs = mod.makeGame(51, { coop: true })
                gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
                const holder = mk('amon', 300, 180, { state: 'grab', attackCooldown: 9999 })
                holder.id = 1400; holder.tgt = 'billy'
                gs.enemies.push(holder)
                gs.enemies.push(mk('williams', 112, 180, { hp: 30, attackCooldown: 9999 }))
                gs.billy.state = 'grabbed'; gs.billy.grabFrom = holder.id; gs.billy.stateT = 0
                gs.billy.x = 292; gs.billy.y = 180; gs.billy.inv = 999
                gs.jimmy.x = 140; gs.jimmy.y = 180; gs.jimmy.inv = 999
                const gAlly = mod.dragonBrain(gs, gs.jimmy, gs.billy)
                return gAlly.left && !gAlly.right
                    ? 'HARM NAMED: Billy dangles in a grip across the block and the blue seat strolls after its own nearest stray — a partner that cannot see you caught is furniture, and the phone seat loses the one rescue the co-op was promised'
                    : null
            },
        },
        {
            name: 'grip-permanent',
            anchor: '        if (!holder) {',
            plant: '        if (false && !holder) { /* MUTANT(grip-permanent): staggered holders stop dropping their prize */',
            harm: async (mod) => {
                const gs = mod.makeGame(53, { coop: true })
                gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
                const holder = mk('amon', 200, 180, { state: 'grab', attackCooldown: 99999 })
                holder.id = 1503; holder.tgt = 'jimmy'
                gs.enemies.push(holder)
                gs.jimmy.state = 'grabbed'; gs.jimmy.grabFrom = holder.id; gs.jimmy.stateT = 0
                gs.jimmy.x = 192; gs.jimmy.y = 180; gs.jimmy.inv = 999; gs.jimmy.human = true
                gs.billy.x = 188; gs.billy.y = 180; gs.billy.inv = 999
                for (let i = 0; i < 12; i++) { mod.step(gs, { punch: true }, {}); gs.events.length = 0 }
                return gs.jimmy.state === 'grabbed'
                    ? 'HARM NAMED: the holder went down and the seat stayed in his arms — a grip that survives its owner is a rubber band, and every caught run still pays the knee'
                    : null
            },
        },
        {
            name: 'cadence-mirror',
            anchor: '        if (!surrounded && ally) {',
            plant: '        if (false && !surrounded && ally) { /* MUTANT(cadence-mirror): the blue seat snaps back onto the red hammer beat */',
            harm: async (mod) => {
                const gs = mod.makeGame(54, { coop: true })
                gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
                gs.enemies.push(mk('williams', 150, 180, { hp: 30, attackCooldown: 9999 }))
                gs.jimmy.x = 140; gs.jimmy.y = 180; gs.jimmy.inv = 999
                gs.billy.x = 60; gs.billy.y = 150; gs.billy.inv = 999
                let allyAsks = ''
                for (let t = 0; t < 13; t++) {
                    gs.tick = t
                    const pa = mod.dragonBrain(gs, gs.jimmy, gs.billy)
                    allyAsks += pa.punch ? 'J' : pa.b ? 'K' : '.'
                }
                return allyAsks === 'KK.......KK..'
                    ? 'HARM NAMED: the two dragons swing the same bar again (blue=' + allyAsks + ') — a mirror in a second sprite is one player wearing a costume; the duo read as one until the seats answer different beats'
                    : null
            },
        },
        {
            name: 'chain-frozen',
            anchor: 'if (gs.chainT > 0 && --gs.chainT <= 0) gs.chain = 0   // #2882: the window lapses, the chain cools',
            plant: 'if (false && gs.chainT > 0 && --gs.chainT <= 0) gs.chain = 0 /* MUTANT(chain-frozen): the window never lapses */',
            harm: async (mod) => {
                const gs = mod.makeGame(31)
                const pay = (idBase) => {
                    const before = gs.score
                    gs.enemies.push(mk('williams', gs.billy.x + 14, gs.billy.y, { hp: 1, rest: { id: idBase + gs.tick } }))
                    for (let i = 0; i < 60 && gs.score === before; i++) { mod.step(gs, { b: i % 3 === 0 }); gs.events.length = 0 }
                    return gs.score - before
                }
                pay(4000)
                for (let i = 0; i < mod.CFG.chainWindow + 40; i++) { mod.step(gs, {}); gs.events.length = 0 }
                const later = pay(4500)
                return later !== 200
                    ? `HARM NAMED: a take ${mod.CFG.chainWindow + 40} ticks after the last one still paid ${later} — the window never lapses, so dawdling earns the flurry bonus; chain scoring stops meaning "consecutive" and every score from the second KO onward is unearned`
                    : null
            },
        },
        {
            name: 'glint-deaf',
            anchor: 'if (holder && (holder.x - px0) * mx + (holder.y - py0) * my > 0) p.guard = CFG.guardTicks',
            plant: 'if (false && holder && (holder.x - px0) * mx + (holder.y - py0) * my > 0) p.guard = CFG.guardTicks /* MUTANT(glint-deaf): help sprints in, invisible */',
            harm: async (mod) => {
                const gs = mod.makeGame(57, { coop: true })
                gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
                const holder = mk('amon', 300, 180, { state: 'grab', attackCooldown: 99999 })
                holder.id = 1700; holder.tgt = 'billy'
                gs.enemies.push(holder)
                gs.billy.state = 'grabbed'; gs.billy.grabFrom = holder.id; gs.billy.stateT = 0
                gs.billy.x = 292; gs.billy.y = 180; gs.billy.inv = 999
                gs.jimmy.x = 140; gs.jimmy.y = 180; gs.jimmy.inv = 999
                let glint = 0
                for (let i = 0; i < 200 && gs.billy.state === 'grabbed'; i++) { mod.step(gs, {}, {}); gs.events.length = 0; if (gs.jimmy.guard > 0) glint += 1 }
                return glint === 0
                    ? 'HARM NAMED: the blue seat sprinted the holder and never wore the tell — a rescue that arrives unseen reads as a partner who ignored you; the guardian law stops being readable and phone players never learn to bait the grab'
                    : null
            },
        },
        {
            name: 'flair-dead',
            anchor: "if (hero) { hero.flourish = CFG.flourishTicks; gs.events.push(blue(seat, 'flair')) }",
            plant: 'if (hero) { /* MUTANT(flair-dead): nobody ever poses over the fall */ }',
            harm: async (mod) => {
                const gs = mod.makeGame(62, { coop: true })
                gs.enemies.length = 0; gs.barrels.length = 0; gs.pickups.length = 0; gs.projectiles.length = 0
                gs.enemies.push(mk('williams', 56, 180, { hp: 1, attackCooldown: 9999 }))
                gs.billy.x = 40; gs.billy.y = 180; gs.billy.inv = 999; gs.jimmy.inv = 999
                for (let i = 0; i < 14 && !gs.enemies.some((e) => e.state === 'dying'); i++) { mod.step(gs, { punch: true }, {}); gs.events.length = 0 }
                return gs.billy.flourish === 0
                    ? 'HARM NAMED: a man fell and the seat that dropped him kept standing like furniture — without the KO strut the cabinet never celebrates a take, and the arcade duo loses the swagger that sells every hit'
                    : null
            },
        },
        {
            name: 'movie-frozen',
            anchor: 'if (gs.intro) return stepIntro(gs, pad, pad2)',
            plant: 'if (false && gs.intro) return stepIntro(gs, pad, pad2) /* MUTANT(movie-frozen): the gate is cut — live rules own the movie\'s stage */',
            harm: async (mod) => {
                const gs = mod.makeGame(7, { coop: true, intro: true })
                for (let i = 0; i < 120; i++) { mod.step(gs, {}, {}); gs.events.length = 0 }
                return gs.intro && gs.intro.t === 0 && gs.intro.marian.x === 300
                    ? 'HARM NAMED: the curtain hangs on a frozen tableau — the cast never moves, Marian is never taken, and the live fight rules run under a scene that stopped acting; the opening becomes a screenshot the game argues with'
                    : null
            },
        },
        {
            name: 'skip-deaf',
            anchor: 'if (I.t > INTRO.grace && anyInput(pad, pad2)) { endIntro(gs); return gs }',
            plant: 'if (false && I.t > INTRO.grace && anyInput(pad, pad2)) { endIntro(gs); return gs } /* MUTANT(skip-deaf): the player cannot leave the cinema */',
            harm: async (mod) => {
                const gs = mod.makeGame(7, { coop: true, intro: true })
                let n = 0
                while (gs.intro && n < 2000) { mod.step(gs, n === 40 ? { punch: true } : {}, {}); gs.events.length = 0; n += 1 }
                return n > 400
                    ? `HARM NAMED: a fist raised at the first second still sat through ${n} ticks of movie — when no input lifts the curtain, "PRESS ANY KEY" is a lie and the player is hostage to a cartoon before they ever touch the street`
                    : null
            },
        },
        {
            name: 'crime-unnamed',
            anchor: "if (at(INTRO.takenAt)) { I.takenT = INTRO.takenShown; I.flashT = INTRO.flash; gs.events.push('taken') }",
            plant: "if (false && at(INTRO.takenAt)) { I.takenT = INTRO.takenShown; I.flashT = INTRO.flash; gs.events.push('taken') } /* MUTANT(crime-unnamed): the caption, its sting and the white beat never fire */",
            harm: async (mod) => {
                const gs = mod.makeGame(7, { coop: true, intro: true })
                const ev = []
                while (gs.intro && gs.tick < 2000) { mod.step(gs, {}, {}); ev.push(...gs.events); gs.events.length = 0 }
                return !ev.includes('taken')
                    ? 'HARM NAMED: the gang walked off with the prize and the cabinet said nothing — without MARIAN TAKEN! the prologue never states the crime, and the rescue two stages later plays as a random errand'
                    : null
            },
        },
        {
            name: 'curtain-stuck',
            anchor: 'if (t >= INTRO.total) endIntro(gs)',
            plant: 'if (false && t >= INTRO.total) endIntro(gs) /* MUTANT(curtain-stuck): the movie never lifts */',
            harm: async (mod) => {
                const gs = mod.makeGame(7, { coop: true, intro: true })
                for (let i = 0; i < 2000; i++) { mod.step(gs, {}, {}); gs.events.length = 0 }
                return gs.intro !== null
                    ? 'HARM NAMED: 2000 ticks in and the street is still borrowed scenery — a movie that never ends is not an opening, it is a screensaver; the waves, the camera and the win condition were never handed to the player'
                    : null
            },
        },
        {
            name: 'straggle-gone',
            anchor: 'am.x = 195 + 175 * seg(300, INTRO.total - 6)',
            plant: 'am.x = 195 + 400 * seg(300, INTRO.total - 130) /* MUTANT(straggle-gone): the tail exits early — a dead empty street under the caption */',
            harm: async (mod) => {
                const gs = mod.makeGame(7, { coop: true, intro: true })
                while (gs.intro && gs.intro.t < mod.INTRO.takenAt + mod.INTRO.takenShown) { mod.step(gs, {}, {}); gs.events.length = 0 }
                const am = gs.intro ? gs.intro.goons[1] : null
                return am && am.x > mod.W + 50
                    ? 'HARM NAMED: the whole gang was gone a full second before the caption cleared — the street stood empty and frozen under MARIAN TAKEN!, and the arcade\'s shrinking frame (last thug mid-stride at the rim) sold the empting instead'
                    : null
            },
        },
        {
            name: 'knock-flat',
            anchor: 'e.kb = dir * base * (steel ? K.stickMul : 1) * (knockdown ? K.downMul : 1) / mass',
            plant: 'e.kb = 0 /* MUTANT(knock-flat): blows stop moving bodies */',
            harm: async (mod) => {
                const gs = mod.makeGame(51)
                gs.billy.inv = mod.CFG.respawnIFrames
                const e = { id: 921, kind: 'williams', x: gs.billy.x + 14, y: gs.billy.y, face: -1, hp: 30, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 99999, attackCooldown: 9999, inv: 0, spinHit: false, wob: 0, kb: 0 }
                gs.enemies.push(e)
                const x0 = e.x
                for (let i = 0; i < 40; i++) { mod.step(gs, i === 0 ? { b: true } : {}); gs.events.length = 0 }
                return e.hp === 28 && Math.abs(e.x - x0) < 1
                    ? 'HARM NAMED: a clean kick took 2 hp and the man never shifted an eye-width (' + (e.x - x0).toFixed(1) + 'px) — hits that move no body read as punching a ghost; weight is half of what a fist means'
                    : null
            },
        },
        {
            name: 'bounds-off',
            anchor: 'e.x = clamp(e.x, gs.camX + 16, gs.camX + W - 16)',
            plant: '/* MUTANT(bounds-off): the screen stops being a wall */',
            harm: async (mod) => {
                const gs = mod.makeGame(55)
                gs.billy.inv = mod.CFG.respawnIFrames
                gs.billy.x = gs.camX + mod.W - 18
                const e = { id: 922, kind: 'williams', x: gs.camX + mod.W - 17, y: gs.billy.y, face: -1, hp: 30, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 99999, attackCooldown: 9999, inv: 0, spinHit: false, wob: 0, kb: 0 }
                gs.enemies.push(e)
                let worst = e.x
                for (let i = 0; i < 40; i++) { mod.step(gs, i === 0 ? { b: true } : {}); gs.events.length = 0; worst = Math.max(worst, e.x) }
                const edge = gs.camX + mod.W - 16
                return e.hp < 30 && worst > edge + 0.5
                    ? `HARM NAMED: a kicked man slid to x=${worst.toFixed(1)} — past the arena edge (${edge.toFixed(1)}), onto ground outside the screen: the screen IS the belt-scroller's world (the same margin the thrower-retreat law enforces), and a thug pressed through the wall fights from off-camera, unreachable by the very camera that framed the fight`
                    : null
            },
        },
        {
            name: 'leather-short',
            anchor: '? zRel && Math.abs(e.x - b.x) <= CFG.whip.reach && Math.abs(e.y - b.y) <= CFG.whip.depth && b.state !== \'grabbed\'',
            plant: '? false /* MUTANT(leather-short): the whip\'s line goes dark */',
            harm: async (mod) => {
                const gs = mod.makeGame(5)
                gs.billy.inv = 0
                gs.enemies.push({ id: 971, kind: 'williams', x: gs.billy.x + 30, y: gs.billy.y, face: -1, hp: 4, state: 'attack', stateT: 2, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: true, atkKind: 'whip', attackCooldown: 9999, inv: 0, spinHit: false, lash: 0 })
                for (let i = 0; i < 8; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return gs.billy.lives === 3
                    ? 'HARM NAMED: a whip snapped 30px along the dragon\'s own lane and the man stood there breathing — the arcade\'s long-leather stand-off collapsed to fist range: the carrier becomes furniture and the depth law loses its widest exam'
                    : null
            },
        },
        {
            name: 'carrier-thrift',
            anchor: "gs.pickups.push({ x: e.x, y: e.y, kind: 'whip', bob: 0, clatter: CFG.clatterTicks })",
            plant: 'void 0 /* MUTANT(carrier-thrift): the leather never pays */',
            harm: async (mod) => {
                const gs = mod.makeGame(9)
                const e = { id: 972, kind: 'williams', x: gs.billy.x + 12, y: gs.billy.y, face: -1, hp: 1, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: true, atkKind: null, attackCooldown: 99999, inv: 0, spinHit: false, lash: 0 }
                gs.enemies.push(e)
                for (let i = 0; i < 12; i++) { mod.step(gs, { punch: i === 0 }); gs.events.length = 0 }
                return e.state === 'dying' && !gs.pickups.some((q) => q.kind === 'whip')
                    ? 'HARM NAMED: the whip man fell and took his leather into the grave — the arcade\'s reward loop died: killing the armed man was never the way to get armed, and the weapon wall stops teaching'
                    : null
            },
        },
        {
            name: 'escalation-flat',
            anchor: "{ triggerX: 90, spawns: [{ kind: 'williams', side: 'left' }, { kind: 'williams', side: 'right' }] },\n    { triggerX: 340,",
            plant: "{ triggerX: 90, spawns: [{ kind: 'williams', side: 'left', whip: true }, { kind: 'williams', side: 'right' }] },\n    { triggerX: 340, /* MUTANT(escalation-flat): wave 1 arrives armed */",
            harm: async (mod) => {
                return mod.WAVES[0].spawns.some((s) => s.whip)
                    ? 'HARM NAMED: the FIRST wave of Walnuts Street walked in holding the whip — escalation is how a belt-scroller teaches: bare fists, then steel, then leather; hand a newcomer the hardest line on minute one and the curve is a cliff'
                    : null
            },
        },
        {
            name: 'loop-cheap',
            anchor: 'const wind = e.atkKind === \'whip\' ? CFG.goonWhip.windup : 12',
            plant: 'const wind = 12 /* MUTANT(loop-cheap): the raised loop loses its beat */',
            harm: async (mod) => {
                const gs = mod.makeGame(7)
                gs.billy.inv = 0
                const e = { id: 973, kind: 'williams', x: gs.billy.x + 28, y: gs.billy.y, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: true, atkKind: null, attackCooldown: 0, inv: 0, spinHit: false, lash: 0 }
                gs.enemies.push(e)
                let dur = 0
                for (let i = 0; i < 50; i++) { mod.step(gs, {}); if (e.state === 'windup' && e.atkKind === 'whip') dur += 1; gs.events.length = 0 }
                return dur > 0 && dur < 14
                    ? `HARM NAMED: the whip telegraphed for only ${dur} ticks — a jab\'s window on a strike that reaches twice as far: the leather\'s extra beat IS the wider threat\'s fair notice, cheap it and deaths stop being read`
                    : null
            },
        },
        {
            name: 'linda-plain',
            anchor: "hasWhip: kind === 'linda', atkKind: null,",
            plant: 'hasWhip: false, atkKind: null, /* MUTANT(linda-plain): the whip woman walks in bare-handed */',
            harm: async (mod) => {
                const gs = mod.makeGame(81)
                mod.enterStage2(gs)
                gs.waveIdx = 1; gs.waveActive = false; gs.billy.x = 350; gs.billy.inv = mod.CFG.respawnIFrames
                gs.events.length = 0
                mod.step(gs, {})
                const linda = gs.enemies.find((e) => e.kind === 'linda')
                return linda && !linda.hasWhip
                    ? 'HARM NAMED: the whip woman walked into the site empty-handed — the wave table never arms her twice because the SPAWN is her own law; strip it and the hideout\'s first named woman is a faster grunt in a ponytail, and the leather stand-off she teaches never happens'
                    : null
            },
        },
        {
            name: 'roper-coward',
            anchor: 'const bar = nearestProp(gs, e, CFG.roperFetch)',
            plant: 'const bar = null /* MUTANT(roper-coward): the heavy never leans for a prop */',
            harm: async (mod) => {
                const gs = mod.makeGame(85)
                gs.billy.inv = 0
                gs.barrels = [{ id: 96, x: gs.billy.x + 55, y: gs.billy.y, hp: 3, shake: 0, kind: 'crate' }]
                gs.enemies.push(mk('roper', gs.billy.x + 95, gs.billy.y, { attackCooldown: 99999 }))
                let sawAim = false, threw = false
                for (let i = 0; i < 400 && gs.billy.lives === 3; i++) {
                    mod.step(gs, {})
                    const e = gs.enemies[0]
                    if (e && e.state === 'aim' && e.hoistTarget) sawAim = true
                    if (gs.projectiles.some((p) => p.heavy && p.side === 'goon')) threw = true
                    gs.events.length = 0
                }
                return !sawAim && !threw
                    ? 'HARM NAMED: a drum sat ten steps from the heavy-thrower and he threw nothing but fists — the factory\'s signature is the WHOLE chain (fetch, hoist, hurl); a thrower who never leans for ammunition deletes the arcade\'s prop war, and the drum\'s cock stops being a threat the brain must read'
                    : null
            },
        },
        {
            name: 'mibobo-flat',
            anchor: "if ((e.kind === 'abobo' || e.kind === 'bolo' || e.kind === 'mibobo' || isTwin(e.kind)) && adx >= 40 && adx <= 150 && Math.abs(dy) <= 14",
            plant: "if ((e.kind === 'abobo' || e.kind === 'bolo' || isTwin(e.kind)) && adx >= 40 && adx <= 150 && Math.abs(dy) <= 14 /* MUTANT(mibobo-flat): the green giant forgets the family charge */",
            harm: async (mod) => {
                const gs = mod.makeGame(83)
                gs.billy.inv = 0
                gs.enemies.push(mk('mibobo', gs.billy.x + 90, gs.billy.y, { attackCooldown: 0 }))
                let charged = false
                for (let i = 0; i < 30 && !charged; i++) { mod.step(gs, {}); const e = gs.enemies[0]; if (e && (e.state === 'chargewind' || e.state === 'charge')) charged = true; gs.events.length = 0 }
                return !charged
                    ? 'HARM NAMED: the fast green giant stood at mid-distance and never ran his family\'s shoulder charge — Mibobo\'s whole read is ABobo\'s run-up at a faster heartbeat; take the charge and he is a quicker grunt, the giant family\'s signature belongs to the father alone, and the lane\'s fastest body-check never arrives'
                    : null
            },
        },
        {
            name: 'idle-deaf',
            anchor: 'if (gs.jimmy.idle >= CFG.seatIdle) { gs.jimmy.human = false; gs.jimmy.idle = 0 }',
            plant: 'if (false && gs.jimmy.idle >= CFG.seatIdle) { gs.jimmy.human = false; gs.jimmy.idle = 0 } /* MUTANT(idle-deaf): an abandoned seat is never handed back */',
            harm: async (mod) => {
                const gs = mod.makeGame(71, { coop: true })
                gs.jimmy.human = true
                for (let i = 0; i < mod.CFG.seatIdle + 10; i++) { mod.step(gs, {}, {}); gs.events.length = 0 }
                return gs.jimmy.human === true
                    ? 'HARM NAMED: the friend walked away thirty seconds ago and the blue dragon still stands parked mid-street while goons close in — a seat no one drives and no one drives FOR is a co-op partner shape with a hole in it (Jon\'s #2908/#2930: yes cpu takes over)'
                    : null
            },
        },
        {
            name: 'no-resume',
            anchor: '} else if (!gs.jimmy.out && live2) { gs.jimmy.human = true; gs.jimmy.idle = 0 }',
            plant: '} else if (false && !gs.jimmy.out && live2) { gs.jimmy.human = true; gs.jimmy.idle = 0 } /* MUTANT(no-resume): a returning driver cannot take the seat back from the stream */',
            harm: async (mod) => {
                const gs = mod.makeGame(71, { coop: true })
                gs.jimmy.human = true
                for (let i = 0; i < mod.CFG.seatIdle + 5; i++) { mod.step(gs, {}, {}); gs.events.length = 0 }
                const handed = gs.jimmy.human === false
                mod.step(gs, {}, { b: true })
                return handed && gs.jimmy.human === false
                    ? 'HARM NAMED: the seat was handed to the CPU by the idle clock and the friend came back to a dead keyboard — drop-in without drop-back-and-re-take strands the returning player out of the game they were just playing'
                    : null
            },
        },
        {
            // #7775: the heavy-thrower's whole identity is the fetch — dead,
            // he is just a slow puncher and the props stay cover.
            name: 'roper-dead',
            anchor: "if (e.kind === 'roper' && b.z === 0 && b.inv <= 0 && b.state !== 'dying'",
            plant: "if (false && e.kind === 'roper' && b.z === 0 && b.inv <= 0 && b.state !== 'dying' /* MUTANT(roper-dead): the heavy forgets his ammunition */",
            harm: async (mod) => {
                const gs = mod.makeGame(31)
                gs.billy.inv = 0
                gs.barrels.push({ id: 951, x: gs.billy.x + 50, y: gs.billy.y, hp: 3, shake: 0 })
                gs.enemies.push({ id: 952, kind: 'roper', x: gs.billy.x + 90, y: gs.billy.y, face: -1, hp: 9, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, castCooldown: 0, attackCooldown: 40, inv: 0, spinHit: false })
                let aimed = false
                for (let i = 0; i < 400 && gs.mode === 'play'; i++) {
                    mod.step(gs, {})
                    if (gs.enemies.some((e) => e.kind === 'roper' && e.state === 'aim')) aimed = true
                    gs.events.length = 0
                }
                return !aimed
                    ? 'HARM NAMED: the heavy walks past his own ammunition — with the fetch dead Roper never hoists and never heaves, the factory floor loses the drum economy its wave was built around, and the yard\'s only heavy-thrower becomes just another slow puncher'
                    : null
            },
        },
        {
            // #7775: the whip woman's leather is her spawn-day identity —
            // dead, the loop never winds up and #2944's rotation loses its
            // third weapon at the same time.
            name: 'whip-dead',
            anchor: "if (e.hasWhip && b.z === 0 && b.inv <= 0 && b.state !== 'dying' && b.state !== 'grabbed'",
            plant: "if (false && e.hasWhip && b.z === 0 && b.inv <= 0 && b.state !== 'dying' && b.state !== 'grabbed' /* MUTANT(whip-dead): the leather never winds up */",
            harm: async (mod) => {
                const gs = mod.makeGame(83)
                gs.billy.inv = 0
                gs.enemies.push({ id: 981, kind: 'linda', x: gs.billy.x + 28, y: gs.billy.y, face: -1, hp: 5, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: true, castCooldown: 0, attackCooldown: 0, inv: 0, spinHit: false })
                let wound = false
                for (let i = 0; i < 200 && gs.mode === 'play'; i++) {
                    mod.step(gs, {})
                    if (gs.enemies.some((e) => e.state === 'windup' && e.atkKind === 'whip')) wound = true
                    gs.events.length = 0
                }
                return !wound
                    ? 'HARM NAMED: the whip woman\'s leather goes dead — the loop never winds up, the snap never punishes the lazy lane-share, and a depth law with no long weapon left to test it stops being a law at all'
                    : null
            },
        },
        {
            // #7775 gap 3: the fight's first answer — a man in the lane owns the
            // press. Blind the priority and the hoist eats the swing.
            name: 'lane-blind',
            anchor: "    if (kind === 'punch' && p.z === baseZ(p) && !p.weapon && !enemyInLane(gs, p, CFG.punch.reach, CFG.punch.depth + 2)) {",
            plant: "    if (kind === 'punch' && p.z === baseZ(p) && !p.weapon /* MUTANT(lane-blind): the hoist steals the punch from the fight — no man ever owns the press */) {",
            harm: async (mod) => {
                const gs = mod.makeGame(101)
                gs.waveIdx = 99
                const p = gs.billy
                p.x = 238; p.y = 140; p.face = 1
                gs.barrels = [{ id: 1, x: 250, y: 140, hp: 3, shake: 0 }]
                gs.enemies.push({ id: 901, kind: 'williams', x: 252, y: 140, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: false, atkKind: null, castCooldown: 0, attackCooldown: 99999, inv: 0, spinHit: false, lash: 0, wob: 0, kb: 0 })
                mod.step(gs, { punch: true })
                return p.state === 'hoist'
                    ? 'HARM NAMED: the hoist steals the punch from the fight — a dragon punching at a Williams\'s face lifts the barrel overhead instead of swinging, the steel law (the punch splinters, the wood spills steel) dies at point-blank, and the fight\'s first answer becomes the yard\'s furniture'
                    : null
            },
        },
        {
            // #7775 gap 3: the kick's own law — the shove runs over ANYONE in
            // its path. Spend it at the first man and the crowd law dies.
            name: 'roll-one-hit',
            anchor: "        multi: mode === 'kick', hits: [], traveled: 0,",
            plant: "        multi: false, /* MUTANT(roll-one-hit): the kicked barrel stops dead at its first man */ hits: [], traveled: 0,",
            harm: async (mod) => {
                const gs = mod.makeGame(102)
                gs.waveIdx = 99
                const p = gs.billy
                p.x = 238; p.y = 140; p.face = 1
                mod.step(gs, { b: true })
                for (let i = 0; i < 4; i++) mod.step(gs, {})
                const mkGoon = (id, x) => ({ id, kind: 'williams', x, y: 140, face: -1, hp: 9, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: false, atkKind: null, castCooldown: 0, attackCooldown: 99999, inv: 0, spinHit: false, lash: 0, wob: 0, kb: 0 })
                const d1 = mkGoon(902, 278), d2 = mkGoon(903, 328)
                gs.enemies.push(d1, d2)
                for (let i = 0; i < 60; i++) { mod.step(gs, {}); gs.events.length = 0 }
                return d1.hp <= 7 && d2.hp === 9
                    ? 'HARM NAMED: the kicked barrel stops dead at its first man — "runs over anyone in its path" becomes "runs into one man": the crowd\'s answer to a hurled barrel dies, and the yard\'s furniture is worth a single thug instead of a lane'
                    : null
            },
        },
        {
            // #7775: the twins' volley — the pair takes turns. Spend it and
            // two shoulders arrive in the same beat.
            name: 'twin-volley-blind',
            anchor: ' && !twinVolleys(gs, e)) {',
            plant: ') { /* MUTANT(twin-volley-blind): both twins charge at once — the pair\'s volley dies */',
            harm: async (mod) => {
                const gs = mod.makeGame(306)
                gs.waveIdx = 99
                gs.billy.inv = 99999
                gs.enemies.push(mk('zack', gs.billy.x + 90, gs.billy.y, { attackCooldown: 0 }))
                gs.enemies.push(mk('jack', gs.billy.x - 90, gs.billy.y, { attackCooldown: 0 }))
                let doubled = false
                for (let i = 0; i < 60; i++) {
                    mod.step(gs, {})
                    const z = gs.enemies.find((e) => e.kind === 'zack'), j = gs.enemies.find((e) => e.kind === 'jack')
                    if (z && j && (z.state === 'chargewind' || z.state === 'charge') && (j.state === 'chargewind' || j.state === 'charge')) doubled = true
                    gs.events.length = 0
                }
                return doubled
                    ? 'HARM NAMED: both twins charge at once — the pair\'s volley dies and two shoulders arrive in the same beat: the alternation IS the pair\'s pressure (one holds his run-up while the other\'s charge walks the lane), and without it the twins are just two Mibobos flanking — the pressure doubles where it should take turns, and the dodge law (one lane, one answer) stops being enough'
                    : null
            },
        },
        {
            // #7775: the fury — one twin falls, the other answers. Kill it and
            // the second twin is just another body at the same pace as the first.
            name: 'twin-fury-dead',
            anchor: 'p.fury = CFG.twinFury.ticks',
            plant: 'p.fury = 0 /* MUTANT(twin-fury-dead): the fallen twin\'s partner never answers */',
            harm: async (mod) => {
                const gs = mod.makeGame(307)
                gs.waveIdx = 99
                gs.barrels.length = 0   // same lane law as the pin: the wood would steal the swing
                gs.billy.x = 238; gs.billy.y = 140; gs.billy.face = 1
                const z = mk('zack', 252, 140, { hp: 1, attackCooldown: 99999 })
                const j = mk('jack', 320, 140, { attackCooldown: 99999 })
                gs.enemies.push(z, j)
                mod.step(gs, { punch: true })
                for (let i = 0; i < 8; i++) mod.step(gs, {})
                return z.state === 'dying' && j.fury === 0
                    ? 'HARM NAMED: one twin falls and the other stands calm — the pair\'s answer has no legs: the fury (faster on the feet, a shorter read, a shorter rest) is the twins\' whole reason to walk as a pair, and without it the second twin is mown down at the same pace as the first, and the yard never hears the growl under the ko'
                    : null
            },
        },
        {
            // #8324: the bed law goes deaf — the state never names a bed, so
            // no bed ever starts and the cabinet ships silent under the fight.
            name: 'bed-deaf',
            anchor: "export function bedFor(gs) {\n    if (!gs || gs.mode !== 'play') return null",
            plant: "export function bedFor(gs) {\n    if (true) return null /* MUTANT(bed-deaf): the state never names a bed — the fight ships silent */\n    if (!gs || gs.mode !== 'play') return null",
            harm: async (mod) => {
                const gs = mod.makeGame(47)
                const bed = mod.bedFor(gs)
                return bed === null
                    ? 'HARM NAMED: bedFor answers silence for the plain street fight — no bed ever starts, the closer walk-in never shifts, the ending never lifts: #8324\'s music ships dead and the cabinet runs mute under the fight'
                    : null
            },
        },
        {
            // #9177: the rooms never change the music — the place law goes
            // flat, factory and hideout both keep the street bed.
            name: 'bed-flat',
            anchor: "    if (gs.stage === 3) return 'ddFactory'\n    if (gs.stage === 4) return 'ddHideout'\n    return 'ddStreet'\n}",
            plant: "    return 'ddStreet' /* MUTANT(bed-flat): the rooms never change the music — every fight keeps the street bed */\n}",
            harm: async (mod) => {
                const gs = mod.makeGame(76)
                gs.stage = 3
                const bed = mod.bedFor(gs)
                return bed === 'ddStreet'
                    ? 'HARM NAMED: bedFor ignores the room — the factory floor rides the street bed and so does the hideout: #9177\'s place beds never play and the cabinet keeps one theme under every fight'
                    : null
            },
        },
        {
            // #8969: the meter never slices — every blow is the lethal lie again
            name: 'gauge-blind',
            anchor: 'function hitSeat(gs, p, dmg) {\n    if (gs.mode !== \'play\' || p.inv > 0 || p.state === \'dying\' || p.state === \'down\') return false\n    // #12691: a blow on the wood drops the man — detach and snap to the\n    // street BEFORE the wear (the fall IS the hit\'s cost; the seat lands on\n    // the asphalt with the inv flicker, never mid-air over the plane).\n    if (p.onLadder) {\n        p.onLadder = false; p.climb = 0\n        p.lvl = 0; p.z = 0; p.zv = 0\n        p.x = LADDER_X; p.y = 164\n        p.state = \'idle\'; p.stateT = 0\n    }\n    p.hp -= dmg\n    // #2882 rides the meter: a slice is still a blow eaten — the shared board\n    // cools its chain and the seat\'s own punch chain cools with it, exactly\n    // as the full stop did before the gauge.\n    gs.chain = 0; gs.chainT = 0\n    p.chain = 0; p.chainT = 0\n    if (p.hp > 0) {\n        // #9084: the breath — a surviving blow buys a flicker, the cabinet\'s\n        // one-at-a-time cadence made flesh. Without it a surround ate the\n        // meter on consecutive ticks (two goons, two units, inv never leaving\n        // zero — the scout\'s head-on probe); with it the pair\'s second swing\n        // flies past and the seat gets a beat to answer. The respawn flicker\n        // (#2874) is the same language, a shorter sentence.\n        p.inv = Math.max(p.inv, CFG.hitIFrames)\n        return true\n    }\n    p.hp = 0\n    playerDies(gs, p)\n    return true\n}',
            plant: 'function hitSeat(gs, p, dmg) { if (gs.mode !== \'play\' || p.inv > 0 || p.state === \'dying\' || p.state === \'down\') return false; p.hp = 0; playerDies(gs, p); return true /* MUTANT(gauge-blind): the meter never slices — one blade and the bank pays */ }',
            harm: async (mod) => {
                const gs = mod.makeGame(3)
                gs.billy.inv = 0
                gs.projectiles.push({ id: 900, x: gs.billy.x - 6, y: gs.billy.y, vx: 4, spin: 0, side: 'goon' })
                mod.step(gs, {})
                return gs.billy.lives === mod.CFG.lives - 1 && gs.billy.hp === mod.CFG.gaugeUnits
                    ? 'HARM NAMED: a single blade slice empties the bank — the meter never slices; the lethal lie is back in force'
                    : null
            },
        },
        {
            // #8399: the lap never lifts the feet — every lap replays the
            // first pass at the first pass's pace, forever.
            name: 'loop-flat',
            anchor: "export const loopSpeedMul = (gs) => 1 + CFG.loopSpeed.mul * Math.min(gs && gs.loop ? gs.loop : 0, CFG.loopSpeed.cap)",
            plant: "export const loopSpeedMul = (gs) => 1 /* MUTANT(loop-flat): the continuation never gets harder — every lap walks the first lap's pace */",
            harm: async (mod) => {
                const gs = mod.makeGame(31)
                gs.loop = 1
                gs.billy.x = 120
                mod.step(gs, {})
                const e = gs.enemies[0]
                return e && e.spd === mod.ENEMY_DEF[e.kind].speed
                    ? 'HARM NAMED: lap two\'s feet walk lap one\'s pace — the continuation never gets harder, the loop replays the first pass forever and the run has no rising curve'
                    : null
            },
        },
        {
            // #8994: the clock never counts — a player may stand still forever
            // and never pay, the hole every source of the cabinet's rules
            // names as the missing stage limit.
            name: 'clock-blind',
            anchor: "    gs.timeLeft = (gs.timeLeft ?? CFG.timeLimit) - 1",
            plant: "    /* MUTANT(clock-blind): the cabinet's clock never counts down — the stage never taxes a standstill */",
            harm: async (mod) => {
                const gs = mod.makeGame(3)
                for (let i = 0; i < 30; i++) mod.step(gs, {})
                return gs.timeLeft === mod.CFG.timeLimit
                    ? 'HARM NAMED: the clock never counts — stand still forever and never pay; the cabinet\'s stage limit is gone'
                    : null
            },
        },
        {
            // #9168 item 1: the breath between fights — a bird under a wounded
            // dragon's boots that never feeds puts the gauge back to drain-only
            // and the single recovery stays the 30,000-point life buy (#8994).
            name: 'food-blind',
            anchor: "            if (p.hp < CFG.gaugeUnits) {",
            plant: "            if (false) {",
            harm: async (mod) => {
                const gs = mod.makeGame(11)
                gs.waveActive = true; gs.enemies.length = 0; gs.billy.x = 60
                mod.step(gs, {})
                const ch = gs.pickups.find((q) => q.kind === 'chicken')
                if (!ch) return 'HARM NAMED: the gap never drops a bird at all — the run never breathes between fights'
                gs.billy.hp = 3; gs.billy.x = ch.x; gs.billy.y = ch.y
                mod.step(gs, {})
                return gs.billy.hp === 3
                    ? "HARM NAMED: the breath never breathes — a bird under a wounded dragon's boots is never eaten; the gauge only ever drains and the single recovery stays the 30,000-point life buy (#8994)"
                    : null
            },
        },
        {
            // #11122: the street never closes on the cabinet's Mission-1 boss —
            // the stronger Abobo-type never walks Walnuts Street and the
            // closer stays the light stickman the scout ruled out.
            name: 'closer-light',
            anchor: "    { triggerX: 720, spawns: [{ kind: 'bolo', side: 'right' }] },",
            plant: "    { triggerX: 720, spawns: [{ kind: 'chief', side: 'right', stick: true }] }, /* MUTANT(closer-light): the street closes on a light stickman */",
            harm: async (mod) => {
                // read the table's own closer, not CLOSERS membership: the plant
                // swaps the man, and the harm is the WEIGHT CLASS that walks.
                // #11139 item 3: the street carries five waves — the closer is
                // the LAST line of the table, never a fixed index.
                const kind = mod.WAVES[mod.WAVES.length - 1].spawns[0].kind
                const heavy = (mod.CFG.knock.mass[kind] || 0) >= 1.45 && mod.ENEMY_DEF[kind].hp >= 14
                return heavy ? null
                    : `HARM NAMED: Walnuts Street closes on ${kind} — a light ${mod.ENEMY_DEF[kind].hp}-HP fighter where the cabinet closes its Mission-1 on BOLO, the strongest strongman on the shelf; the arcade's first mission boss never walks the street and #11122's find stays open in the shipped game`
            },
        },
    ]
    for (const p of plants) {
        if (!src.includes(p.anchor)) { console.error(`MUTANT anchor (${p.name}) missing — sim moved; the plant must be re-anchored`); process.exit(2) }
        plant(SIM, src.replace(p.anchor, p.plant))
        let bad
        try {
            bad = 'dynamic-import'
            bad = await p.harm(await import(`../src/games/DoubleDragon/sim.js?mutant=${p.name}${Date.now()}`))
        } finally {
            pull(SIM)
        }
        r.check(`mutant(${p.name}) goes RED: harm named`, bad !== null, bad || 'harm NOT named — mutant survived')
    }
    {
        // the seat's own translator: swap A onto B and the friend's jump goes
        // dead under the thumb; the p2Merge pins must name it.
        const PP = join(ROOT, 'src/games/DoubleDragon/p2pad.js')
        const psrc = readFileSync(PP, 'utf8')
        const panchor = 'a: !!kb.j || !!p.a,           // jump'
        const pplant = 'a: !!kb.j || !!p.b,           // MUTANT(seat-swap): the friend\'s jump migrates onto B'
        if (!psrc.includes(panchor)) { console.error('MUTANT anchor (seat-swap) missing — p2pad moved; the plant must be re-anchored'); process.exit(2) }
        plant(PP, psrc.replace(panchor, pplant))
        let bad
        try {
            bad = 'dynamic-import'
            bad = await (async () => {
                const mod = await import(`../src/games/DoubleDragon/p2pad.js?mutant=seat-swap${Date.now()}`)
                const m = mod.p2Merge({ l: false, r: false, u: false, d: false, j: false, k: false, p: false }, { left: false, right: false, up: false, down: false, a: true, b: false, boost: false })
                return !m.a && !m.b
                    ? 'HARM NAMED: the friend pressed A — the button every cabinet puts jump on — and the dragon answered nothing; the seat\'s translation is the friend\'s only contract with the game, and a broken one teaches them to drop the pad'
                    : null
            })()
        } finally {
            pull(PP)
        }
        r.check('mutant(seat-swap) goes RED: harm named', bad !== null, bad || 'harm NOT named — mutant survived')
    }
    {
        // #3007 item 4: forget that anyone ever left — every seating takes the
        // first-timer shout, and a friend who stepped away for five seconds is
        // announced as a brand-new player entering the cabinet.
        const PP2 = join(ROOT, 'src/games/DoubleDragon/p2pad.js')
        const p2src = readFileSync(PP2, 'utf8')
        const p2anchor = 'export const isReSeat = (seat2At) => seat2At >= 0'
        const p2plant = 'export const isReSeat = () => false /* MUTANT(reseat-blind): every seating looks like the first */'
        if (!p2src.includes(p2anchor)) { console.error('MUTANT anchor (reseat-blind) missing — p2pad moved; the plant must be re-anchored'); process.exit(2) }
        plant(PP2, p2src.replace(p2anchor, p2plant))
        let bad
        try {
            bad = 'dynamic-import'
            bad = await (async () => {
                const mod = await import(`../src/games/DoubleDragon/p2pad.js?mutant=reseat-blind${Date.now()}`)
                return mod.isReSeat(500) === false
                    ? 'HARM NAMED: the returning friend gets shouted PLAYER 2 — the banner the cabinet reserves for a NEW second player. Every re-entry after a hand-back claims a fresh human sat down; the seat next door cannot tell whether the game changed drivers or reset, and the walked-away-and-back rhythm Jon named in #2908 loses its voice'
                    : null
            })()
        } finally {
            pull(PP2)
        }
        r.check('mutant(reseat-blind) goes RED: harm named', bad !== null, bad || 'harm NOT named — mutant survived')
    }
    {
        // #2877 — the yard art mutants: light law flipped, street gate broken,
        // seeded floor turned to shuffle. Each must be seen to do its harm.
        const ART = join(ROOT, 'src/games/DoubleDragon/art.js')
        const artPlants = [
            {
                name: 'shadow-cfg',
                anchor: 'SIMCFG.propHoist.lift',
                plant: 'CFG.propHoist.lift /* MUTANT(shadow-cfg): the prop table read off the pose-timing local again */',
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=shadow-cfg${Date.now()}`)
                    try { m.drawBilly(stubCtx(), paintFighter('hoist'), 0, []); return null }
                    catch {
                        return 'HARM NAMED: the prop table is read off the pose-timing local again — the hoist art throws on every carry frame, and the HUD and the fighter blank out mid-heave while the sim keeps stepping under the dead paint'
                    }
                },
            },
            {
                // #8513: the HUD misreads the hand again — the four signature
                // weapons lose their names and fall back to STICK. The check
                // derives the kind list from the sim's own makeTable, so the
                // plant is a plain data removal on the label table.
                name: 'label-drop',
                anchor: "    bat: 'BAT', rock: 'ROCK', dynamite: 'DYNAMITE', carton: 'CARTON',",
                plant: '    // MUTANT(label-drop): the signature weapons unnamed',
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=label-drop${Date.now()}`)
                    const kinds = [...new Set([1, 2, 3, 4].flatMap((s) => makeTable(s).map((t) => t.kind)).concat(['stick', 'knife', 'whip']))]
                    const unnamed = kinds.filter((k) => !m.WEAPON_LABEL[k] || !m.WEAPON_INK[k])
                    return unnamed.length > 0
                        ? `HARM NAMED: the HUD reads the hand wrong on ${unnamed.join(', ')} — the club announces itself as STICK in the stick's wood-gold, inverting #2819's at-a-glance law on the four weapons the later chapters are built around`
                        : null
                },
            },
            {
                name: 'same-phase',
                anchor: 'export const castAt = (wx, tick, camX) => -lampSwayAt(lampNAt(wx, camX), tick)',
                plant: 'export const castAt = (wx, tick, camX) => lampSwayAt(lampNAt(wx, camX), tick) /* MUTANT(same-phase): shadows ride WITH the lamp */',
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=same-phase${Date.now()}`)
                    const sw = m.lampSwayAt(3, 100)
                    return sw !== 0 && m.castAt(740, 100, 640) === sw
                        ? 'HARM NAMED: the shadow hangs on the LAMP side of the body — light leans west, shadow leans east, and every grounded sprite reads as floating toward the light; the yard\'s depth (the belt\'s whole language) collapses'
                        : null
                },
            },
            {
                name: 'street-on',
                anchor: 'export const castPx = (wx) => (castOn ? castAt(wx, castTick, castCam) : 0)',
                plant: 'export const castPx = (wx) => (castOn ? 0 : castAt(wx, castTick, castCam)) /* MUTANT(street-on): the gate flips */',
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=street-on${Date.now()}`)
                    m.setLampLight(100, 640, false)
                    return m.castPx(740) !== 0
                        ? 'HARM NAMED: Walnuts Street shadows drift under sodium fittings that stand dead still — the floor betrays its own light source, and the two stages read as two different games wearing one skin'
                        : null
                },
            },
            {
                name: 'shimmer',
                anchor: 'wx: 150 * i + 70 + Math.round((R(i * 91 + c * 17) - 0.5) * 52),',
                plant: 'wx: 150 * i + 70 + Math.round((Math.random() - 0.5) * 52), /* MUTANT(shimmer): unseeded floor */',
                harm: async () => {
                    const a = await import(`../src/games/DoubleDragon/art.js?mutant=shimmerA${Date.now()}`)
                    const b = await import(`../src/games/DoubleDragon/art.js?mutant=shimmerB${Date.now() + 1}`)
                    return JSON.stringify(a.SWARF_SPOTS) === JSON.stringify(b.SWARF_SPOTS)
                        ? null
                        : 'HARM NAMED: the swarf re-rolls every mount — the ground shimmers under still air, fight-reads relative to the floor jitter, and the concrete stops being the same yard twice in a row'
                },
            },
            {
                name: 'corner-crowded',
                anchor: 'ctx.fillRect(254 + i * 10, 8, 8, 3)',
                plant: 'ctx.fillRect(274 + i * 12, 8, 8, 3) /* MUTANT(corner-crowded): the blue bank walks back into the chrome corner */',
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=corner-crowded${Date.now()}`)
                    const s = await import(`../src/games/DoubleDragon/sim.js?mutant=corner-crowded${Date.now()}`)
                    const gs = s.makeGame(7, { coop: true })
                    gs.billy.lives = 4
                    gs.jimmy.lives = 4
                    const ink = []
                    const ctx = { fillStyle: '', fillRect: (x, y, w, h) => { if (ctx.fillStyle !== 'rgba(4,6,14,0.72)') ink.push([x, y, w, h]) } }
                    m.drawHud(ctx, gs, true)
                    const hit = ink.filter(([x, y, w, h]) => x + w > 294 && y <= 13)
                    return hit.length
                        ? 'HARM NAMED: the 2P life bank stands under the PAUSE button again — on a mid-size window the seat\'s remaining lives are simply gone, hidden by app chrome, and a player can bleed out without ever seeing the cost'
                        : null
                },
            },
            {
                // #2889 item 1: flatten the chevrons back to thin dashes and
                // the phone eats the guardian's promise again.
                name: 'glint-flat',
                anchor: 'm.push({ x: d, y: ay - 1, w: 1, h: 3 })              // apex spine',
                plant: 'm.push({ x: d, y: ay - 1, w: 3, h: 2 }) /* MUTANT(glint-flat): the trail is thin dashes again */',
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=glint-flat${Date.now()}`)
                    const spines = m.glintMarks(8).filter((q) => q.w === 1 && q.h >= 3)
                    return spines.length === 0
                        ? 'HARM NAMED: the glint lost its vertical extent — 2-px-tall dashes downscale to grey at dock zoom, and the rescue that was already crossing the whole yard arrives invisible: the guardian law stops being readable exactly on the phones that need it'
                        : null
                },
            },
            {
                // #2889 item 3: nail the strut to the floor.
                name: 'strut-frozen',
                anchor: '    const pr = 1 - f / ticks',
                plant: '    return 0 /* MUTANT(strut-frozen): the swagger is nailed to the floor */; const pr = 1 - f / ticks',
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=strut-frozen${Date.now()}`)
                    return m.flourishDrift(10, 20) === 0
                        ? 'HARM NAMED: the KO pose stands in the shoes — the arcade strut walked its step back while the crowd came home, and a frozen pose over the fall reads as furniture, not swagger; the blue seat\'s personality was the whole point of the read'
                        : null
                },
            },
            {
                // #2942 item 4: gate the drift on the pose again — the exact
                // bug the on-device pass measured (5 px snap when a swing clips
                // the strut). The curve survives; the paint dies with the pose.
                name: 'strut-pop',
                anchor: "    if (b.flourish <= 0 || b.state === 'grabbed' || b.state === 'dying') return 0",
                plant: "    if (!(b.state === 'idle' || b.state === 'walk')) return 0 /* MUTANT(strut-pop): the drift dies with the pose */",
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=strut-pop${Date.now()}`)
                    let prev = 0, maxStep = 0
                    for (let f = 20; f >= 0; f--) {
                        const d = m.strutDrift({ flourish: f, state: f > 12 ? 'punch' : 'idle', face: 1 }, 140)
                        maxStep = Math.max(maxStep, Math.abs(d - prev))
                        prev = d
                    }
                    return maxStep >= 5
                        ? `HARM NAMED: the step-back rides the pose instead of the clock — the instant a swing clips the strut the body snaps ${maxStep} px home against its planted shadow, the one slip #2942's edge-leg was filed to catch; at phone brightness a 5 px pop in a 30 px fighter is the whole read`
                        : null
                },
            },
            {
                // #2889 item 4: take the weight out of the landing.
                name: 'squash-missing',
                // #11260 added the fall-stagger clause (stateT < 0 = the body
                // has not hit the ground yet); the anchor rides the current guard.
                anchor: "    if (state !== 'down' || stateT < 0 || stateT > 7) return null",
                plant: "    if (state !== 'down' || stateT < 0 || stateT > 7) return null\n    return null /* MUTANT(squash-missing): bodies land on the street like paper */",
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=squash-missing${Date.now()}`)
                    return m.koSquash('down', 0) === null
                        ? 'HARM NAMED: a knocked-down man takes no impact beat — #2935 moved the bodies by weight but the landing stayed weightless; hits stop feeling like hits and the pin beat loses the thud the stomp is timed against'
                        : null
                },
            },
            {
                // #2889 item 2: cut the HUD tie on the relief.
                name: 'tag-deaf',
                anchor: "wind(gs.jimmy) || reliefBlink(gs.jimmy.relief) ? '#ffffff' : '#ff5a52'",
                plant: "wind(gs.jimmy) ? '#ffffff' /* MUTANT(tag-deaf): the corner stops sharing the seat's relief */ : '#ff5a52'",
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=tag-deaf${Date.now()}`)
                    const gsT = makeGame(31, { coop: true })
                    gsT.jimmy.relief = 9
                    const ink = []
                    const ctx = { fillStyle: '', globalAlpha: 1, drawImage: () => {}, fillRect: (x, y, w, h) => ink.push([x, y, w, h, ctx.fillStyle]) }
                    m.drawHud(ctx, gsT, true)
                    const white = ink.filter(([x, y, w, h, c]) => c === '#ffffff' && x >= 254 && x + w <= 266 && y >= 19 && y + h <= 26)
                    return white.length === 0
                        ? 'HARM NAMED: the freed seat throws his arms up and the cabinet says nothing in the corner — the relief pose and the 2P tag were ONE tell (arms up, tag lit); split them and small-screen players watching the HUD miss the rescue beat entirely'
                        : null
                },
            },
            {
                // #9153 (scout round 3): put the seat tag back in the corner
                // beside the 1UP bank and the top row reads `2P ■■■` as the
                // second seat's lives again — the misread the round found.
                name: 'tag-home-blind',
                anchor: "labelOut(ctx, '2P', 254, 19, wind(gs.jimmy) || reliefBlink(gs.jimmy.relief) ? '#ffffff' : '#ff5a52', 1)",
                plant: "labelOut(ctx, '2P', 202, 6, wind(gs.jimmy) || reliefBlink(gs.jimmy.relief) ? '#ffffff' : '#ff5a52', 1) /* MUTANT(tag-home-blind): the tag sits beside the wrong bank again */",
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=tag-home-blind${Date.now()}`)
                    const gsT = makeGame(31, { coop: true })
                    const ink = []
                    const ctx = { fillStyle: '', globalAlpha: 1, drawImage: () => {}, fillRect: (x, y, w, h) => ink.push([x, y, w, h, ctx.fillStyle]) }
                    m.drawHud(ctx, gsT, true)
                    const tag = ink.filter(([x, y, w, h, c]) => c !== '#000' && x >= 254 && x + w <= 266 && y >= 19 && y + h <= 26)
                    const oldCell = ink.filter(([x, y, w, h, c]) => c !== '#000' && x >= 202 && x + w <= 214 && y >= 6 && y + h <= 13)
                    return tag.length < 2 || oldCell.length > 0
                        ? 'HARM NAMED: the only seat label sits left of the RED 1UP head bank again — a glance at the top row reads `2P ■■■` as the second seat\'s lives while the blue bank rides unlabelled; small-screen players lose whose lives they are watching'
                        : null
                },
            },
            {
                // #3007 item 1: thin the handback arms back to 1 px and the
                // sodium night swallows the closing brackets again.
                name: 'grey-thin',
                anchor: 'ink: [mx < 0 ? X : X - 4, my < 0 ? Y : Y - 1, 5, 2] },',
                plant: 'ink: [mx < 0 ? X : X - 4, my < 0 ? Y : Y - 1, 4, 1] }, /* MUTANT(grey-thin): the arm is 1 px again */',
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=grey-thin${Date.now()}`)
                    const thin = m.handbackMarks(m.CPU_T - 15).arms.filter((a) => Math.min(a.ink[2], a.ink[3]) < 2)
                    // the plant thins the four horizontal arms (replace() hits the
                    // first occurrence); four thin strokes are already the fuse.
                    return thin.length >= 4
                        ? 'HARM NAMED: the handback brackets are 1-px strokes again — measured, most of those pixels sit under the asphalt-grain noise floor (Δ<12) and only corner sparks survive; at phone dock zoom the computer visibly takes the seat while the game says it silently, and the walk-away/come-back law stops reading on the phones it exists for'
                        : null
                },
            },
            {
                // #7755 — the hideout's pill back to the first chapter's tag: the
                // map silently regresses to the old fall-through. The pin must
                // see the fourth chapter wear the street's tag and color.
                name: 'pill-blind',
                anchor: "4: { tag: '4-1', color: '#ffd98a' },",
                plant: "4: { tag: '1-1', color: '#8fd0ff' }, /* MUTANT(pill-blind): the hideout reads 1-1 again */",
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=pill-blind${Date.now()}`)
                    const gs = makeGame(5)
                    gs.stage = 4
                    const ink = []
                    const ctx = { fillStyle: '', fillRect: (x, y) => { if (x >= 124 && x < 141 && y >= 19 && y < 26) ink.push(ctx.fillStyle) } }
                    m.drawHud(ctx, gs)
                    // #8091 Finding 2: the harm signature is exactly 25 px of
                    // the planted street blue, and nothing else may inflate
                    // the count. The zone is not empty: the hideout runs six
                    // waves (#7775 gap-2), so the tick row starts at x 96 with
                    // a 6px pitch and tick six (x 126) lands inside it — the
                    // old "everything but the shadow" count read that one tick
                    // pixel as tag ink (fg=26 vs the demanded 25) and
                    // pill-blind survived the plant silently. Count only
                    // '#8fd0ff': the drop shadow ('#000'), idle ticks
                    // ('#3a3f52'), the blink ('#8a7333') and a live tick
                    // ('#ffd98a') all fall away. Green on main as-is, and
                    // still green once #8092 shifts the tick row clear.
                    const fg = ink.filter((c) => c === '#8fd0ff')
                    return fg.length === 25
                        ? 'HARM NAMED: the hideout\'s pill reads 1-1 in street blue again — the fourth chapter wears the first chapter\'s tag, and a player who just punched through the factory cannot see where they are: the stage pill lies about the run'
                        : null
                },
            },
            {
                // #10673: the grab-escape lesson. Cut the prompt and the
                // escape verb dies again: the TIP strip teaches PUNCH only,
                // punch-mashing while grabbed fails silently, and the 52-tick
                // timeout knee lands before the player learns the real verb.
                name: 'grabprompt-blind',
                anchor: "export function drawGrabPrompt(ctx, p, camX) {\n    if (!p || p.state !== 'grabbed') return",
                plant: "export function drawGrabPrompt(ctx, p, camX) {\n    if (true) return /* MUTANT(grabprompt-blind): the street goes silent under the grip */",
                harm: async () => {
                    const m = await import(`../src/games/DoubleDragon/art.js?mutant=grabprompt-blind${Date.now()}`)
                    const c = { fillStyle: '', n: 0 }
                    c.fillRect = () => { c.n += 1 }
                    m.drawGrabPrompt(c, { state: 'grabbed', x: 100, y: 100 }, 0)
                    return c.n === 0
                        ? 'HARM NAMED: the grabbed seat says nothing — the player keeps mashing the PUNCH the TIP strip teaches (it does nothing against the grip), the timeout knee lands, and the escape verb is never learned'
                        : null
                },
            },
        ]
        for (const p of artPlants) {
            const asrc = readFileSync(ART, 'utf8')
            if (!asrc.includes(p.anchor)) { console.error(`MUTANT anchor (${p.name}) missing — art.js moved; the plant must be re-anchored`); process.exit(2) }
            plant(ART, asrc.replace(p.anchor, p.plant))
            let bad
            try {
                bad = 'dynamic-import'
                bad = await p.harm()
            } finally {
                pull(ART)
            }
            r.check(`mutant(${p.name}) goes RED: harm named`, bad !== null, bad || 'harm NOT named — mutant survived')
        }
        {
            // #2889 item 5: the mix law lives in the shell's sfx table. Put
            // the square back under the blue jab and its third harmonic (882 Hz)
            // beats the pickup chime's 880 middle note again — on a phone
            // speaker, hit and reward become the same buzz.
            const IDX = join(ROOT, 'src/games/DoubleDragon/index.jsx')
            const isrc = readFileSync(IDX, 'utf8')
            const ianchor = "jab_b: () => { audioController.playTone(294, 0.05, 'triangle', 0.12); audioController.playNoise(0.03, 0.05) },"
            const iplant = "jab_b: () => { audioController.playTone(294, 0.05, 'square', 0.10); audioController.playNoise(0.03, 0.05) }, /* MUTANT(mix-clash): 882 Hz beats the pickup chime again */"
            if (!isrc.includes(ianchor)) { console.error('MUTANT anchor (mix-clash) missing — index.jsx moved; the plant must be re-anchored'); process.exit(2) }
            plant(IDX, isrc.replace(ianchor, iplant))
            let bad
            try {
                bad = 'read-back'
                const j = readFileSync(IDX, 'utf8').match(/jab_b: \(\) => \{ audioController\.playTone\((\d+), [\d.]+, '(\w+)', ([\d.]+)\)/)
                bad = j && j[2] === 'square'
                    ? 'HARM NAMED: the jab is a square again — its third harmonic lands a 2 Hz beat under the pickup chime\'s middle note, and on a phone\'s thin midrange the blue seat\'s punches and the steel reward smear into one buzz: you cannot hear what you just did'
                    : null
            } finally {
                pull(IDX)
            }
            r.check('mutant(mix-clash) goes RED: harm named', bad !== null, bad || 'harm NOT named — mutant survived')
        }
        {
            // #3007 item 2: sink the handback descent back into the fight's
            // mud (880→440 at 0.04, under the whoosh-LP + the hits' 699 Hz
            // third) and the news dies at phone-speaker level mid-burst.
            const IX2 = join(ROOT, 'src/games/DoubleDragon/index.jsx')
            const i2src = readFileSync(IX2, 'utf8')
            const i2anchor = "seatBack: () => { audioController.playSweep(1175, 587, 0.12, 'square', 0.075); audioController.playTone(440, 0.1, 'square', 0.05, 0.1) },"
            const i2plant = "seatBack: () => { audioController.playSweep(880, 440, 0.12, 'square', 0.04); audioController.playTone(330, 0.1, 'square', 0.035, 0.1) }, /* MUTANT(seat-deaf): the handback news sinks into the burst */"
            if (!i2src.includes(i2anchor)) { console.error('MUTANT anchor (seat-deaf) missing — index.jsx moved; the plant must be re-anchored'); process.exit(2) }
            plant(IX2, i2src.replace(i2anchor, i2plant))
            let bad
            try {
                bad = 'read-back'
                const s = readFileSync(IX2, 'utf8').match(/seatBack: \(\) => \{ audioController\.playSweep\((\d+), \d+, [\d.]+, '\w+', ([\d.]+)\)/)
                bad = s && (+s[1] < 1100 || +s[2] < 0.06)
                    ? 'HARM NAMED: the descent is back at 880 Hz / 0.04 — the machine-gun burst owns that band (the whoosh LP700 bed plus the hits\' square thirds at ~699 Hz), so the handback news measures buried inside the volley: the friend walks away, the computer takes the seat, and nobody at the phone hears a word of it'
                    : null
            } finally {
                pull(IX2)
            }
            r.check('mutant(seat-deaf) goes RED: harm named', bad !== null, bad || 'harm NOT named — mutant survived')
        }
    }
    console.log('\nmutant run: expected red on the planted line.')
    r.exit()
}

// ---------------- #2948 the duel walks to its steel — retrieval, not cooldown ---
// Steel RUNS. A cast blade is spent — for the lieutenant too — and the thrower
// must walk it back off the asphalt before the next aim (the arcade's duel was
// a fight OVER the ground). Laws: the cast spends the blade; retrieval walks
// with the honest gait (blocked()/k-slip, #2819's stuck-beat honoured); a fist
// in range outranks the fetch; whoever reaches the steel first owns it — the
// dragon can DENY the duel its cast; an unarmed thrower never re-aims; and the
// fetch history rides the hash.
{ // the cast spends the blade — even the lieutenant's
    const gs = makeGame(48)
    gs.billy.inv = 0
    gs.enemies.push({ id: 940, kind: 'duel', x: gs.billy.x + 70, y: gs.billy.y + 11, face: -1, hp: CFG.duelHp, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: true, knifeUser: true, castCooldown: 0, attackCooldown: 999999, inv: 0, spinHit: false })
    const e = gs.enemies[0]
    let threw = false
    for (let i = 0; i < 80 && !threw; i++) { step(gs, {}, {}); threw = gs.events.includes('goon_throw'); gs.events.length = 0 }
    r.check("#2948: the duel's cast SPENDS the steel — the belt is one knife, the arcade's duel was fought over the ground",
        threw && !e.hasKnife, `threw=${threw} knife=${e.hasKnife}`)
}

{ // the fetch: walk it back, short cock, aim again
    const gs = makeGame(49)
    gs.billy.inv = 0
    // #8969: the blade is spent on the WOOD — a crate stands between the
    // lieutenant and the dragon, so the steel lands in the dirt past the
    // dragon's feet (where the deny law would hand it to the dragon) and the
    // fetch law gets its honest run: empty hands, steel on the asphalt, the
    // walk back. A blade that STRIKES its dragon now lands at the dragon's
    // feet and the living dragon owns it — the retrieval gate stops the
    // thrower 23px short, so steel at the dragon's feet is the dragon's by
    // geometry, not by luck (the old leg only worked because death knocked
    // the seat away from the landing spot).
    gs.barrels.push({ id: 96, x: gs.billy.x + 45, y: gs.billy.y, hp: 3, shake: 0, kind: 'crate' })
    gs.enemies.push({ id: 941, kind: 'duel', x: gs.billy.x + 70, y: gs.billy.y + 11, face: -1, hp: CFG.duelHp, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: true, knifeUser: true, castCooldown: 0, attackCooldown: 999999, inv: 0, spinHit: false })   // dy 11: the aim is legal; the crate takes the blade for the street
    const e = gs.enemies[0]
    let rearedAt = -1, landed = false
    for (let i = 0; i < 600; i++) {
        step(gs, {}, {})
        // the street stocks its own rubble (#7775 gap 3) — "landed" is the
        // cast's blade, not the table's: a knife in the dirt or a blade in flight
        if (gs.projectiles.length > 0 || gs.pickups.some((p) => p.kind === 'knife')) landed = true
        if (gs.events.includes('goon_rearm')) { rearedAt = i; break }
        gs.events.length = 0
    }
    r.check('#2948: the lieutenant walks his steel back — the landed blade is fetched and the hand re-cocks',
        landed && rearedAt >= 0 && e.hasKnife, `landed=${landed} rearm@${rearedAt} knife=${e.hasKnife}`)
}

{ // denial: the dragon reaches first — deny the duel its cast
    const gs = makeGame(50)
    gs.billy.inv = 999999
    gs.enemies.push({ id: 942, kind: 'duel', x: 240, y: 170, face: -1, hp: CFG.duelHp, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, knifeUser: true, castCooldown: 0, attackCooldown: 999999, inv: 0, spinHit: false })
    gs.pickups.push({ x: 214, y: 170, kind: 'knife', bob: 0 })
    gs.billy.x = 205; gs.billy.y = 170
    const e = gs.enemies[0]
    for (let i = 0; i < 60; i++) { step(gs, {}, {}); gs.events.length = 0 }
    r.check('#2948: whoever reaches first owns it — Billy takes the asphalt steel off the lieutenant\'s fetch',
        gs.billy.weapon === 'knife' && !e.hasKnife && !gs.pickups.some((p) => p.kind === 'knife'),
        `billy=${gs.billy.weapon} duel=${e.hasKnife} left=${gs.pickups.map((p) => p.kind).join(',') || 'none'}`)
}

{ // denied steel, no cast: without its blade the duelist never re-aims
    const gs = makeGame(51)
    gs.billy.inv = 0
    gs.enemies.push({ id: 943, kind: 'duel', x: gs.billy.x + 70, y: gs.billy.y + 11, face: -1, hp: CFG.duelHp, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: true, knifeUser: true, castCooldown: 0, attackCooldown: 999999, inv: 0, spinHit: false })
    const e = gs.enemies[0]
    let threw = false, aimsAfter = 0
    for (let i = 0; i < 700; i++) {
        step(gs, {}, {})
        if (gs.events.includes('goon_throw')) threw = true
        gs.pickups.length = 0   // the dragon owns the yard's steel — total denial
        if (threw && e.state === 'aim') aimsAfter += 1
        gs.events.length = 0
    }
    r.check('#2948: steel denied is casting denied — with every blade off the ground the unarmed duel never re-aims',
        threw && aimsAfter === 0, `threw=${threw} aimsAfter=${aimsAfter}`)
}

{ // #2819 carries through for fetchers too: a blade still quivering in the
    // asphalt belongs to nobody — the duelist waits out the stuck beat
    const gs = makeGame(52)
    gs.billy.inv = 999999
    gs.enemies.push({ id: 944, kind: 'duel', x: 212, y: 170, face: -1, hp: CFG.duelHp, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, knifeUser: true, castCooldown: 0, attackCooldown: 999999, inv: 0, spinHit: false })
    gs.pickups.push({ x: 205, y: 170, kind: 'knife', bob: 0, stick: 12 })
    const e = gs.enemies[0]
    let early = e.hasKnife, waited = 0
    for (let i = 0; i < 5; i++) { step(gs, {}, {}); gs.events.length = 0 }
    for (let i = 0; i < 80 && !e.hasKnife; i++) { step(gs, {}, {}); gs.events.length = 0; waited += 1 }
    r.check('#2948: the stuck-beat law holds for fetchers — a blade in the dirt is not grabbable steel, duelist included',
        !early && e.hasKnife && waited >= 6, `early=${early} waited=${waited}`)
}

{ // the fetch history is sim truth: same pixels, different future, different hash
    const side = (ku) => {
        const gs = makeGame(9)
        gs.enemies.push({ id: 978, kind: 'williams', x: 140, y: 170, face: -1, hp: 4, state: 'walk', stateT: 0, anim: 0, hasStick: false, stickDropped: false, hasKnife: false, hasWhip: false, knifeUser: ku, castCooldown: 999, attackCooldown: 999, inv: 0, spinHit: false, wob: 0, kb: 0 })
        return stateHash(gs)
    }
    r.check('#2948: knifeUser rides stateHash — an empty hand that remembers steel and an empty hand that never held it must not share a future',
        side(true) !== side(false), `${side(true)} vs ${side(false)}`)
}

{ // cue law: the fetch rings its own gripper note in the shell
    const idx = readFileSync(join(ROOT, 'src/games/DoubleDragon/index.jsx'), 'utf8')
    r.check('#2948 cue law: the shell owns a voice for the retrieval ring',
        idx.includes('goon_rearm:'), 'missing goon_rearm cue')
}

// ------------------------------------------- #2877: the yard art laws ---
// cast law: the swaying chain-lamps are the yard's key light — the pools ride
// them and every grounded shadow leans AGAINST the lamp overhead; the street's
// dead sodium fittings cast nothing. Plus the seeded floor: swarf that never
// shimmers, and one drum that keeps the drip's beat.
{
    const SEEDS = [0, 7, 34, 60, 100, 170, 213, 999]
    const CAMS = [0, 55, 137, 420, 640, 900]
    let identOk = true, maxAbs = 0
    for (const t of SEEDS) for (const cam of CAMS) for (let n = -2; n <= 8; n++) {
        const wx = n * 176 + 60 + cam * 0.15          // the floor point under lamp n
        if (lampNAt(wx, cam) !== n || castAt(wx, t, cam) !== -lampSwayAt(n, t)) identOk = false
        maxAbs = Math.max(maxAbs, Math.abs(castAt(wx, t, cam)))
    }
    r.check('#2877 cast law: every floor point reads its nearest lamp; the cast is anti-phase with its sway (the pools ride the same formula)',
        identOk && maxAbs <= 2, `max|cast|=${maxAbs}`)
    const seen = new Set()
    for (let t = 0; t < 214; t++) seen.add(castAt(740, t, 640))
    r.check('#2877: the yard breathes — one lamp cycle drives the cast through every lean',
        seen.size >= 3, `values=${[...seen].sort((a, b) => a - b).join(',')}`)
    setLampLight(100, 640, false)
    let streetStill = true
    for (let t = 0; t < 214; t++) if (castPx(740) !== 0) streetStill = false
    r.check('#2877: the street stands still — the cast law gates off outside the yard (sodium lamps are dead fittings)',
        streetStill, 'street cast off')
    let yardDrift = false
    for (let t = 0; t < 214; t++) { setLampLight(t, 640, true); if (castPx(740) !== 0) yardDrift = true }
    r.check('#2877: inside the yard the cast actually moves', yardDrift, 'drift present')
    setLampLight(0, 0, false)
}
{
    const seeps = [70, 220, 370, 520]                     // the yard's four oil pools
    const intsOk = SWARF_SPOTS.length === 28 && SWARF_SPOTS.every((s) => Number.isInteger(s.wx) && Number.isInteger(s.wy) && [0, 1, 2].includes(s.kind))
    r.check('#2877 swarf: 28 integer spots cut three ways (bolt head / swarf curl / steel chip)',
        intsOk, `n=${SWARF_SPOTS.length}`)
    const nearOil = SWARF_SPOTS.every((s) => seeps.some((c) => Math.abs(s.wx - c) <= 26))
    r.check('#2877 swarf: the pickings lie by the oil seeps — the floor lives between the pours, not at random',
        nearOil, 'all within 26px of a seep')
    const bandOk = SWARF_SPOTS.every((s) => s.wy >= DEEP_TOP + 8 && s.wy <= H - 6)
    const frozen = Object.isFrozen(SWARF_SPOTS) && SWARF_SPOTS.every(Object.isFrozen)
    r.check('#2877 swarf: spots sit on the floor band and freeze once built — the ground never shimmers',
        bandOk && frozen, `band=${bandOk} frozen=${frozen}`)
}
{
    let cycleOk = true, splashes = 0, prev = false
    for (let t = 0; t < 144; t++) {
        const d = dripPhase(t)
        if (d.ph < 40 && !(d.fall >= 0 && d.fall <= 8)) cycleOk = false
        if (d.ph >= 40 && d.fall !== -1) cycleOk = false
        if (d.splash && !prev) splashes += 1
        prev = d.splash
        const e = dripPhase(t + DRIP_T)
        if (e.fall !== d.fall || e.splash !== d.splash) cycleOk = false
    }
    r.check('#2877 drip: one 72-tick beat — speck falls 0..8, hides, and the wet spot pulses exactly once per cycle',
        cycleOk && splashes === 2 && DRIP_T === 72, `splashes=${splashes}`)
    const leaks = PROPS_YARD.filter((p) => p.leak)
    r.check('#2877: exactly one drum leaks — one beat in the yard, not a chorus',
        leaks.length === 1 && leaks[0].kind === 'drum', `leaks=${leaks.length}`)
}

// ------------------------------------------------- #2899 chrome-corner law ---
// The app chrome pins PAUSE at the viewport's top-right corner (#437), and at
// mid-size windows (1280x800 down to ~900x650) the letterboxed canvas reaches
// that corner — the button then wears the canvas's rightmost ~26 px of its top
// 13 rows. The cabinet's half of the deal: no HUD ink inside that box. The
// banks ride 10px pitch columns capped at four bands (art.js drawHud).
{
    const inBox = ([x, y, w, h]) => x + w > 294 && y <= 13
    const inkOf = (gs) => {
        const ink = []
        const ctx = { fillStyle: '', fillRect: (x, y, w, h) => { if (ctx.fillStyle !== 'rgba(4,6,14,0.72)') ink.push([x, y, w, h]) } }
        drawHud(ctx, gs, true)
        return ink.filter(inBox)
    }
    const gsC = makeGame(7, { coop: true })
    gsC.billy.lives = 4
    gsC.jimmy.lives = 4
    gsC.chain = 4
    gsC.chainT = 50
    const full = inkOf(gsC)
    r.check('#2899 corner law — both banks full: HUD ink stays out of the chrome box (canvas x>=294, rows<=13)',
        full.length === 0, full.map((a) => a.join(',')).join(' ') || 'clean')
    gsC.billy.lives = 9
    const over = inkOf(gsC)
    r.check('#2899 corner law — a swollen 1P bank caps at four bands and still clears the box',
        over.length === 0, over.map((a) => a.join(',')).join(' ') || 'clean')
    gsC.jimmy.out = true
    const outLeg = inkOf(gsC)
    r.check('#2899 corner law — the out-seat slot and the READY blink stay clear of the chrome box',
        outLeg.length === 0, outLeg.map((a) => a.join(',')).join(' ') || 'clean')
}

// ------------------------------------------------------- #7755 stage pill ---
// The cabinet numbers its chapters; the hideout's pill used to fall through
// to '1-1' (the inline map stopped at stage 3). The tag is a table now
// (STAGE_TAG/stageTag) and every chapter is pinned twice: the table itself
// (four tags, four colors, an unknown stage falls back to the street), and
// the pixels — drawHud is rendered per stage on a recording ctx and the pill
// zone (x 124..140, rows 19..25) is decoded back into a 7x17 grid that must
// match FONT glyph for glyph. The zone carries other ink — the hideout runs
// six waves (#7775 gap-2), so its tick row starts at x 96 with a 6px pitch
// and the sixth tick (x 126) lands inside it — but never in a tag color:
// the scenario parks waveIdx at -1, so every tick draws idle slate
// (#3a3f52), the shadow rides '#000', the boss bar sits on row 34, and the
// score/lives flashes start at row 26. (#8091 Finding 3.)
{
    const tags = [1, 2, 3, 4].map((s) => stageTag(s).tag)
    r.check('#7755 stage pill — the table names all four chapters (1-1..4-1)',
        tags.join(',') === '1-1,2-1,3-1,4-1', tags.join(' '))
    const colors = [1, 2, 3, 4].map((s) => stageTag(s).color)
    r.check('#7755 stage pill — every chapter wears its own color',
        new Set(colors).size === 4, colors.join(' '))
    r.check('#7755 stage pill — an unknown stage falls back to the street tag, never an empty pill',
        stageTag(0).tag === '1-1' && stageTag(99).tag === '1-1', `0->${stageTag(0).tag} 99->${stageTag(99).tag}`)
    // pixel pins: decode the zone and compare against FONT digit by digit
    const INK = { '1': 10, '2': 14, '3': 15, '4': 14, '-': 5 }
    for (const s of [1, 2, 3, 4]) {
        const st = stageTag(s)
        const gs = makeGame(5)
        gs.stage = s
        // #8091 Finding 3: park the wave ticks — a LIVE tick wears #ffd98a,
        // the hideout's own tag color, so a mid-wave decode would read tick
        // gold as tag ink. waveIdx -1 draws every tick idle slate, which no
        // chapter's tag color matches.
        gs.waveIdx = -1
        const ink = []
        const ctx = { fillStyle: '', fillRect: (x, y) => { if (ctx.fillStyle === st.color && x >= 124 && x < 141 && y >= 19 && y < 26) ink.push([x - 124, y - 19]) } }
        drawHud(ctx, gs)
        const grid = Array.from({ length: 7 }, () => Array(17).fill('.'))
        for (const [gx, gy] of ink) grid[gy][gx] = '#'
        const want = []
        for (let row = 0; row < 7; row++) want.push(FONT[st.tag[0]][row] + '.' + FONT[st.tag[1]][row] + '.' + FONT[st.tag[2]][row])
        const got = grid.map((row) => row.join(''))
        const wantCount = [...st.tag].reduce((n, ch) => n + INK[ch], 0)
        const bad = got.map((row, i) => (row === want[i] ? null : `row${i}: ${row} != ${want[i]}`)).filter(Boolean)
        r.check(`#7755 stage pill — stage ${s} draws '${st.tag}' pixel-exact in ${st.color} (zone x 124..140, rows 19..25)`,
            got.join('|') === want.join('|') && ink.length === wantCount,
            `ink ${ink.length}/${wantCount}${bad.length ? '; ' + bad.join('; ') : ''}`)
    }
}

// ------------------------------------------------ #2863 greet + join juice ---
// The cabinet greets a waking slot 2 (READY blinking under the 2P tag while
// the seat is still the CPU's) and shouts a human into the game (flare on the
// seat + PLAYER 2 banner). Both are pure art.js so the law is pinnable here —
// the greeting zone sits under the tag (rows 14..22; the tag's shadow ends at
// row 13, the bank columns sit outside x 196..244).
{
    const inkIn = (fn, x0, y0, x1, y1) => {
        const ink = []
        const ctx = {
            fillStyle: '', globalAlpha: 1, drawImage: () => {},
            fillRect: (x, y, w, h) => { if (x >= x0 && x + w <= x1 && y >= y0 && y + h <= y1) ink.push([x, y, w, h]) },
        }
        fn(ctx)
        return ink
    }
    const gsG = makeGame(11, { coop: true })
    gsG.tick = 40 // 40 % 40 = 0 — blink-on phase of the greeting
    // #9153: the greeting rides the tag's new column — READY beside the seat
    // tag at (270, 19), not the old corner cell beside the red bank. The zone
    // is READY's alone: the tag (254..266) stays left of it, and the out-seat's
    // own invitation (254, 14, rows 14..20 plus its shadow to row 21) stays
    // above it — the zone opens at y=22 so a downed seat's greet stays silent
    // while the wake ink (rows 22..26 of (270, 19)) still reads.
    const zone = [268, 22, 302, 26]
    const wakeInk = inkIn((c) => drawHud(c, gsG, true, true), ...zone)
    r.check('#2863 greet: a waking slot 2 blinks READY under the 2P tag (CPU seat, blink-on tick)',
        wakeInk.length > 0, `ink=${wakeInk.length}`)
    const asleepInk = inkIn((c) => drawHud(c, gsG, true, false), ...zone)
    r.check('#2863 greet: no READY while slot 2 sleeps — a sleeping pad must not be greeted',
        asleepInk.length === 0, `ink=${asleepInk.length}`)
    gsG.tick = 70 // 70 % 40 = 30 — the dark phase of the 40-tick blink
    const offInk = inkIn((c) => drawHud(c, gsG, true, true), ...zone)
    r.check('#2863 greet: the READY blink rests — dark phase of the blink cycle',
        offInk.length === 0, `ink=${offInk.length}`)
    gsG.tick = 40
    gsG.jimmy.human = true
    const humanInk = inkIn((c) => drawHud(c, gsG, true, true), ...zone)
    r.check('#2863 greet: a human-held seat is never greeted — the friend is already in',
        humanInk.length === 0, `ink=${humanInk.length}`)
    gsG.jimmy.human = false
    gsG.jimmy.out = true
    const outInk = inkIn((c) => drawHud(c, gsG, true, true), ...zone)
    r.check('#2863 greet: a downed seat keeps its own invitation — the wake-greet stays silent',
        outInk.length === 0, `ink=${outInk.length}`)
    gsG.jimmy.out = false
    // join juice: flare on the seat, PLAYER 2 banner, nothing once it decays
    const sx = 120
    const sy = 170
    const flareInk = inkIn((c) => drawJoinFx(c, JOIN_T, sx, sy), sx - 30, sy - 36, sx + 30, sy + 12)
    r.check('#2863 join: the flare core lands on the seat — the bright beat at t=JOIN_T',
        flareInk.length >= 2, `ink=${flareInk.length}`)
    const bracketInk = inkIn((c) => drawJoinFx(c, 20, sx, sy), sx - 30, sy - 36, sx + 30, sy + 12)
    r.check('#2863 join: the brackets spring outward off the seat — the mid-flare phase',
        bracketInk.length >= 8, `ink=${bracketInk.length}`)
    const bx = Math.round((W - ('PLAYER 2'.length * 12 - 2)) / 2)
    const bannerInk = inkIn((c) => drawJoinFx(c, JOIN_T, sx, sy), bx - 4, 76, bx + 98, 96)
    r.check('#2863 join: PLAYER 2 rides the banner row under the HUD',
        bannerInk.length >= 20, `ink=${bannerInk.length}`)
    const deadInk = inkIn((c) => drawJoinFx(c, 0, sx, sy), 0, 0, W, 224)
    r.check('#2863 join: t=0 is silence — the juice never leaks into a resting frame',
        deadInk.length === 0, `ink=${deadInk.length}`)
}

// ------------------------------------------- #9299 the ending: the run earns its card ---
// The arcade closed the run with a card between the cheer and the loop; ours
// closed on the 2.5 s banner and silently reopened Walnuts Street faster
// (#8399's speed-up arrived unannounced — gs.loop was sim truth the screen
// never showed). The card run opens in the banner's place (mode stays
// 'clear', the field stays frozen), the pages come from endingPages (the
// twist is the two human seats'), a hand skips it whole after the grace beat,
// the last card yields to loopRun, and the loop tell rides the pill once a
// lap has run. Draw-only: the hash never hears the card. #11139 item 2: the
// human seats also read a drawn duel between the twist and the close — the
// scene stages the squabble, and holds a longer beat of its own.
{
    // The fixture: the hideout at the ropes — the yard's waves answered, the
    // floor clean, Marian tied and waiting (the S3 pin's own setup).
    const atRopes = (seed, coop = false) => {
        const gs = makeGame(seed, coop ? { coop: true } : undefined)
        enterStage4(gs)
        gs.waveIdx = WAVES_S3.length; gs.waveActive = false; gs.camLock = false
        gs.enemies.length = 0
        gs.camX = 640
        gs.billy.x = 894; gs.billy.y = gs.marian.y
        gs.billy.inv = CFG.respawnIFrames
        return gs
    }
    const toCheer = (gs) => {
        for (let i = 0; i < 60 && !gs.marian.freed; i++) { step(gs, { punch: i % 3 === 0 }); gs.events.length = 0 }
        return gs.marian.freed
    }
    const toBanner = (gs) => {
        for (let i = 0; i < 260 && !(gs.mode === 'clear' && gs.bannerKind === 'rescue'); i++) { step(gs, {}); gs.events.length = 0 }
        return gs.mode === 'clear' && gs.bannerKind === 'rescue'
    }
    const toCard = (gs) => {
        for (let i = 0; i < 200 && !gs.ending; i++) { step(gs, {}); gs.events.length = 0 }
        return !!gs.ending
    }

    // 1) solo: the cheer banner still owns its beat, then the card opens where
    //    the banner used to loop — and the solo run reads the closing card alone.
    const g1 = atRopes(45)
    r.check('#9299 the fixture reaches the cheer — two punches cut the ropes', toCheer(g1) && g1.score >= CFG.rescueBonus, `freed=${g1.marian.freed} score=${g1.score}`)
    r.check('#9299 the cheer banner still owns its beat first — the card waits behind it', toBanner(g1) && !g1.ending, `mode=${g1.mode} kind=${g1.bannerKind} ending=${!!g1.ending}`)
    r.check('#9299 the card run opens where the banner used to loop — mode stays clear, the run is not cleared yet',
        toCard(g1) && g1.ending.page === 0 && g1.mode === 'clear' && !g1.cleared && g1.stage === 4 && g1.loop === 0,
        `ending=${JSON.stringify(g1.ending)} mode=${g1.mode} cleared=${g1.cleared} stage=${g1.stage} loop=${g1.loop}`)
    r.check('#9299 a solo run reads the closing card alone — the twist is the two human seats',
        endingPages(g1).join(',') === 'closing', endingPages(g1).join(','))
    const hCard = stateHash(g1)
    const hSilent = stateHash({ ...g1, ending: null })
    r.check('#9299 the hash is silent about the card — draw-only, never scored state', hCard === hSilent, `${hCard} vs ${hSilent}`)

    // 2) the last card yields to loopRun — the street reopens, the lap counts.
    for (let i = 0; i < 200 && g1.ending; i++) { step(g1, {}); g1.events.length = 0 }
    r.check('#9299 the closing card yields to the loop — Walnuts again, cleared earned, the lap counts',
        !g1.ending && g1.mode === 'play' && g1.stage === 1 && g1.cleared && g1.loop === 1 && g1.marian === null,
        `ending=${!!g1.ending} mode=${g1.mode} stage=${g1.stage} loop=${g1.loop} cleared=${g1.cleared} marian=${g1.marian}`)

    // 3) two human seats read the twist FIRST — the message is for the players,
    //    and #11139 item 2 stages it: the drawn duel between message and close.
    const g2 = atRopes(46, true)
    g2.jimmy.human = true   // the drop-in law's own flag (#2860/#3005)
    r.check('#9299 two human seats read the twist first — the message is for the players',
        endingPages(g2).join(',') === 'twist,duel,closing', endingPages(g2).join(','))
    toCheer(g2); toBanner(g2); toCard(g2)
    for (let i = 0; i < 160 && g2.ending && g2.ending.page === 0; i++) { step(g2, {}); g2.events.length = 0 }
    const twistHeld = !!g2.ending && g2.ending.page === 1
    // #11139 item 2: the scene holds its own, longer beat — one tick short of
    // ENDING.duel it still plays, the last beat yields the closing card.
    for (let i = 0; i < ENDING.duel - 1 && g2.ending && g2.ending.page === 1; i++) { step(g2, {}); g2.events.length = 0 }
    const duelHeld = !!g2.ending && g2.ending.page === 1
    step(g2, {}); g2.events.length = 0
    const duelYields = !!g2.ending && g2.ending.page === 2
    for (let i = 0; i < 200 && g2.ending; i++) { step(g2, {}); g2.events.length = 0 }
    r.check('#9299 the twist holds its beat, the duel scene holds its longer beat, the closing card follows, the loop reopens',
        twistHeld && duelHeld && duelYields && !g2.ending && g2.mode === 'play' && g2.stage === 1 && g2.loop === 1,
        `twistHeld=${twistHeld} duelHeld=${duelHeld} duelYields=${duelYields} ending=${!!g2.ending} loop=${g2.loop}`)
    // a CPU seat never reads the message — the machine's own hands don't count
    const g2b = atRopes(47, true)
    r.check('#9299 a CPU seat never reads the twist — the message is for the players, not the machine',
        endingPages(g2b).join(',') === 'closing', endingPages(g2b).join(','))

    // 4) the grace beat holds, then a hand skips the card whole (the movie's law).
    const g3 = atRopes(48)
    toCheer(g3); toBanner(g3); toCard(g3)
    for (let i = 0; i < ENDING.grace && g3.ending; i++) { step(g3, { punch: i % 2 === 0 }); g3.events.length = 0 }
    const graceHeld = !!g3.ending
    step(g3, { punch: true }); g3.events.length = 0
    r.check('#9299 the grace beat holds the card, then a punch skips it whole — the street reopens at once',
        graceHeld && !g3.ending && g3.mode === 'play' && g3.stage === 1 && g3.loop === 1,
        `graceHeld=${graceHeld} ending=${!!g3.ending} mode=${g3.mode} loop=${g3.loop}`)
    r.check("#9299 skipEnding is the shell's door — a second skip on a spent card is a no-op",
        skipEnding(g3) === false && g3.mode === 'play', `mode=${g3.mode}`)

    // 5) the loop tell — gold under the pill once a lap has run, nothing before.
    //    Geometry law: the tell rides row 27 inside the pill zone (the tag's
    //    wall is x=141, #8994), clear of the tag's rows (19..25), the score
    //    popup's centre column (x>=145 at W=320) and the boss bar (row 34).
    const tellInk = (loop) => {
        const gs = makeGame(49)
        gs.loop = loop
        gs.waveIdx = -1   // idle slate ticks — the #7755 pin's own parking
        const ink = []
        const ctx = { fillStyle: '', globalAlpha: 1, fillRect: (x, y, w, h) => { if (ctx.fillStyle === '#ffd98a' && y >= 26 && y < 34) ink.push([x, y, w, h]) } }
        drawHud(ctx, gs)
        return ink
    }
    const ink0 = tellInk(0)
    const ink1 = tellInk(1)
    const ink9 = tellInk(9)
    r.check('#9299 the loop tell is silence before a lap — the first street wears no tell',
        ink0.length === 0, `ink=${ink0.length}`)
    r.check('#9299 the loop tell paints gold under the pill once the street has looped',
        ink1.length >= 20 && ink1.every(([x, , w]) => x >= 96 && x + w <= 142), `ink=${ink1.length} xs=${ink1.map((q) => q[0]).join(',')}`)
    r.check('#9299 the tell stays inside the pill zone at any lap — the wall is x=141, #8994',
        ink9.length >= 20 && ink9.every(([x, , w]) => x >= 96 && x + w <= 142), `ink=${ink9.length}`)
    // the card's own ink: every line fits the street and rides inside the veil
    const inkBad = []
    for (const [kind, lines] of Object.entries(ENDING_INK)) {
        for (const ln of lines) {
            const w = ln.s.length * 6 * ln.scale - ln.scale
            if (w > W - 16 || ln.y < 17 || ln.y + 7 * ln.scale > H - 9) inkBad.push(`${kind}:${ln.s}`)
        }
    }
    r.check('#9299 the ending cards fit the street and ride inside the veil — HUD band and gauge band stay readable',
        inkBad.length === 0, inkBad.join(' ') || 'fits')
}

// ------------------------------------------------------------- browser leg ---
await requireDevServer(`${BASE}/double-dragon`)
const browser = await launch()
// The S2 consent gate swallows scripted starts until answered, mounts async,
// and an anonymous decline re-asks on the next page — so every keyboard leg
// answers it the honest way (a real NO THANKS click), polling for the mount
// and early-exiting when the cabinet already took the seat.
const defuseConsent = async (page) => {
    for (let i = 0; i < 40; i++) {
        const st = await page.evaluate(() => {
            const gate = document.querySelector('[data-auto-record-gate]')
            if (gate) {
                const btn = [...gate.querySelectorAll('button')].find((el) => /NO THANKS/i.test(el.textContent || ''))
                if (btn) { btn.click(); return 'clicked' }
                return 'gate'
            }
            return window.__ddTest && window.__ddTest.probe().screen === 'play' ? 'started' : 'waiting'
        })
        if (st === 'clicked' || st === 'started') return st
        await page.waitForTimeout(50)
    }
    return 'timeout'
}
// --------------------- #7775 browser legs: the roster, seen on the cabinet ---
// One page — the curtain plus three legs, BEFORE the main block: #7776 kills
// the shell target between the late legs, so anything the roster owes the real
// cabinet is spent while the context is still young. Every wait is bounded and
// reports a failure instead of throwing, so a bad leg cannot take the rest of
// the section.
//
// ?solo=1 is the leg's quiet street. The shell seats the blue seat by DEFAULT
// (coopOn() reads ?solo — a bare URL runs co-op), and the CPU dragon walks
// east on his own brain: past triggerX 90 he opens wave 1 mid-leg, and a thug
// works the NEAREST dragon — the roper punched the CPU seat 58px from Billy
// and never fetched, while the wave beat the idle Billy down. Solo is the lab
// the node pins run in; the legs join it. Two gates the legs must clear:
// the spawn invincibility (billy is inv ~100 ticks after start(), and the
// roper's fetch and the whip's loop both read b.inv <= 0 — inside the
// i-frames the roper walks into punch range and never fetches), and the
// giant's runway (his 40-tick setup cooldown outlasts the bare spawn's walk
// into the charge window). The legs zero inv on the spot and give the
// runway by hand.
{
    const page = await openGame(browser, { url: `${BASE}/double-dragon?solo=1`, hook: '__ddTest', wait: 600 })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.stack || e.message))
    await page.keyboard.press('Space')
    await defuseConsent(page)
    // setup() is a no-op off the street (`screen !== 'play'` returns false):
    // the intro movie owns the screen for its grace beat, so the legs start()
    // first — the #2891 idiom, straight to the street, no movie. Without this
    // the roper leg reads three honest timeouts off a cabinet still watching
    // marion walk, and the giant's leg only works by accident (the movie
    // lapses during the roper leg's waits).
    await page.evaluate(() => window.__ddTest.start())
    await page.waitForTimeout(300)
    const waitOr = async (fn, ms) => {
        try { await page.waitForFunction(fn, null, { timeout: ms }); return true } catch { return false }
    }

    // #2891 first: the cabinet opens with the movie — billy is scripted (walk,
    // the grab, the fall) and the crowd is FROZEN until the curtain falls. A
    // leg that reads bodies before that reads statues: the wait is bounded and
    // reports, so a stuck curtain fails the leg instead of hanging the suite.
    const curtain = await waitOr(() => window.__ddTest.probe().intro === -1, 30000)
    r.check('#7775 browser: the curtain falls — the movie ends before the roster reads',
        curtain, curtain ? 'intro over' : 'timeout — the movie never ended')
    await page.waitForTimeout(400) // billy rises off the movie's last beat

    // Leg A — the heavy's chain: clean street first (barrelAt lands BEFORE
    // clearBarrels in setup, so one call would eat the prop), then the drum.
    // inv: 0 zeroes the spawn i-frames — the fetch gate reads b.inv <= 0, so
    // inside them the roper closes into punch range and the chain never starts.
    // hp: 1 — #8969: the meter rides the leg, so the drum's single hit spends
    // the life the way the cabinet's did.
    await page.evaluate(() => window.__ddTest.setup({ clearEnemies: true, clearBarrels: true, inv: 0, lives: 3, hp: 1 }))
    const p1 = await page.evaluate(() => window.__ddTest.probe())
    await page.evaluate(([x, y]) => window.__ddTest.setup({ barrelAt: [x + 50, y], roper: true }), [p1.x, p1.y])
    const aimed = await waitOr(() => window.__ddTest.probe().enemyKinds.includes('roper:aim'), 8000)
    r.check('#7775 browser: the heavy hoists — Roper cocks the prop overhead through the real shell',
        aimed, aimed ? 'roper:aim seen' : 'timeout — the hoist never read')
    const flew = aimed && await waitOr(() => window.__ddTest.probe().projectiles >= 1, 5000)
    r.check('#7775 browser: the drum flies — a heavy projectile leaves his hand',
        flew, flew ? 'projectile live' : 'timeout — no heave')
    const bit = flew && await waitOr(() => window.__ddTest.probe().lives <= 2, 8000)
    r.check('#7775 browser: the heave bites — the drum costs a life through the real key path',
        bit, bit ? 'lives paid' : 'timeout — the drum never landed')

    // #10252: leg A's drum left the seat on the boards — the #2874 knockdown
    // beat drops him where he fell for 36 ticks, then the remount law sets him
    // back at camX+30. B1's runway below is only real on a STANDING seat: read
    // pb mid-knock and the giant spawns over a corpse, the remount overwrites
    // the 32px shift, and the pair lapses the cooldown at adx 30 — under the
    // charge window's 40 floor, and the read never comes. The wait is bounded
    // and reports, the same contract as the curtain above.
    const stood = await waitOr(() => { const p = window.__ddTest.probe(); return p.billyState === 'idle' && p.knock === 0 }, 6000)
    r.check('#7775 browser: the seat stands before the giant\'s runway — the knockdown remount (#2874) lands first',
        stood, stood ? 'billy idle on his feet' : 'timeout — the seat never stood')

    // Leg B1 — the green giant's shoulder, his own clean street. The charge
    // is a short window (two telegraph beats, then the run ends on contact),
    // so a sticky sampler watches for it; exact state match — a substring test
    // would read chargewind's telegraph as the charge itself. The runway is
    // the law made visible: his setup attackCooldown is 40 ticks, and the bare
    // +80 spawn lets him walk into grab range before the cooldown expires —
    // the charge window [40,150] closes behind him and the read never comes.
    // Billy 32px WEST of where he stands leaves the pair opening at adx 102
    // (giant at billy.x+80=110, Billy clamped to 8); the giant's walk leaves
    // them mid-window (~adx 58) when the cooldown lapses: margin to spare.
    // lives:3 — leg A's drum legitimately spent a life (and the roper's fist
    // followed), and in solo Billy is the only body that eats the hits: a
    // game-over mid-window freezes the crowd before the charge ever reads.
    await page.evaluate(() => window.__ddTest.setup({ clearEnemies: true, clearBarrels: true, inv: 0, lives: 3 }))
    const pb = await page.evaluate(() => window.__ddTest.probe())
    await page.evaluate(() => window.__ddTest.setup({ mibobo: true }))
    // scalar arg — passing [pb.x - 32] would set billy.x to an ARRAY: the sim's
    // camera clamp heals it to a scalar on the next tick, but the probe reads
    // .toFixed first and the page-error leg catches the TypeError (ddcheck-7).
    await page.evaluate((x) => window.__ddTest.setup({ x }), pb.x - 32)
    await page.evaluate(() => {
        clearInterval(window.__legTimer)
        window.__legSeen = { charge: false }
        window.__legTimer = setInterval(() => {
            if (window.__ddTest.probe().enemyKinds.split(',').includes('mibobo:charge')) window.__legSeen.charge = true
        }, 16)
    })
    await waitOr(() => window.__legSeen.charge, 12000)
    const giant = await page.evaluate(() => { clearInterval(window.__legTimer); return window.__legSeen })
    r.check('#7775 browser: the green giant clears the lane — the charge reads like the fathers before him',
        giant.charge, giant.charge ? 'mibobo:charge seen' : 'timeout — no charge')

    // Leg B2 — the whip woman's loop, her own clean street: the pair leg let
    // the giant's knockdown bleed into her windup, and the loop is the same
    // short read. Her bare spawn (adx 60) walks her into the whip's own range
    // and the windup answers; the 12s window waits out any respawn beat the
    // giant's charge left on the blue seat (inv re-arms for ~100 ticks).
    await page.evaluate(() => window.__ddTest.setup({ clearEnemies: true, clearBarrels: true, inv: 0, lives: 3 }))
    await page.evaluate(() => window.__ddTest.setup({ linda: true }))
    await page.evaluate(() => {
        clearInterval(window.__legTimer)
        window.__legSeen = { windup: false }
        window.__legTimer = setInterval(() => {
            if (window.__ddTest.probe().enemyKinds.split(',').includes('linda:windup')) window.__legSeen.windup = true
        }, 16)
    })
    await waitOr(() => window.__legSeen.windup, 12000)
    const whip = await page.evaluate(() => { clearInterval(window.__legTimer); return window.__legSeen })
    r.check('#7775 browser: the whip woman leads — the leather loop winds up through the real shell',
        whip.windup, whip.windup ? 'linda:windup seen' : 'timeout — no windup')
    r.check('#7775 browser: the roster legs ran with zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
    await page.close().catch(() => { /* #7776: the shell may already be gone — the verdicts are in */ })
}
{
    const page = await openGame(browser, { url: `${BASE}/double-dragon`, hook: '__ddTest', wait: 600 })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.stack || e.message))

    // #1712: DD now asks the S2 consent question before seed-birth (autoRecord
    // gate, fixed inset-0 z-9990 — it swallows scripted starts until clicked).
    // Answer it the way gauntletplay/touchselectcheck do: its own NO THANKS
    // button — a real decline, never a grant (#2091). Where the store is
    // silent the gate never rises and this is a no-op. (defuseConsent above.)

    const attract1 = await page.evaluate(() => window.__ddTest.probe())
    await page.waitForTimeout(700)
    const attract2 = await page.evaluate(() => window.__ddTest.probe())
    r.check('attract: the demo runs itself before any key', attract1.screen === 'attract' && attract2.tick > attract1.tick, `tick ${attract1.tick} -> ${attract2.tick}`)

    await page.keyboard.press('Space')
    await defuseConsent(page)
    await page.waitForTimeout(300)
    const started = await page.evaluate(() => window.__ddTest.probe())
    r.check('any key takes the seat (attract -> play)', started.screen === 'play', `screen=${started.screen}`)

    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(500)
    await page.keyboard.up('ArrowRight')
    const walked = await page.evaluate(() => window.__ddTest.probe())
    r.check('ArrowRight puts boots on the asphalt (x advances)', walked.x > started.x, `x ${started.x} -> ${walked.x}`)

    await page.keyboard.down('ArrowUp')
    await page.waitForTimeout(300)
    await page.keyboard.up('ArrowUp')
    const deeper = await page.evaluate(() => window.__ddTest.probe())
    r.check('ArrowUp walks DEPTH (the belt axis moves y, not just pixels)', deeper.y < walked.y, `y ${walked.y} -> ${deeper.y}`)

    await page.keyboard.press('KeyX')
    await page.waitForTimeout(200)
    const kicked = await page.evaluate(() => window.__ddTest.probe())
    r.check('KICK reaches the sim through the shell', ['kick', 'idle', 'walk', 'spin'].includes(kicked.billyState), `billyState=${kicked.billyState}`)

    await page.evaluate(() => window.__ddTest.setup({ spawnStick: true }))
    await page.waitForTimeout(400)
    const armed = await page.evaluate(() => window.__ddTest.probe())
    r.check('a stick on the street gets picked up (weapon live in state)', armed.weapon === 'stick', `weapon=${armed.weapon}`)

    // S2 leg: knife through the real key path — Z is the contextual verb
    await page.evaluate(() => window.__ddTest.setup({ spawnWeapon: 'knife' }))
    await page.waitForTimeout(300)
    const armedKnife = await page.evaluate(() => window.__ddTest.probe())
    r.check('S2: a knife on the street gets picked up too', armedKnife.weapon === 'knife', `weapon=${armedKnife.weapon}`)
    await page.keyboard.press('KeyZ')
    await page.waitForTimeout(120)
    const thrown = await page.evaluate(() => window.__ddTest.probe())
    r.check('S2: Z with a knife THROWS it through the shell (hand empties, blade in flight)', thrown.weapon === null && (thrown.projectiles === 1 || thrown.billyState === 'throw' || thrown.pickups.includes('knife')), `weapon=${thrown.weapon} state=${thrown.billyState} projectiles=${thrown.projectiles}`)

    // S3 leg: warp to the yard's end and cut the ropes through the real key path
    await page.evaluate(() => window.__ddTest.setup({ warp: 'marian' }))
    await page.waitForTimeout(300)
    const tied = await page.evaluate(() => window.__ddTest.probe())
    await page.keyboard.press('KeyZ')
    await page.waitForTimeout(220)
    await page.keyboard.press('KeyZ')
    await page.waitForTimeout(300)
    const freed = await page.evaluate(() => window.__ddTest.probe())
    r.check('S3: Z cuts Marian loose through the shell — tied to free on real keystrokes', tied.stage === 4 && tied.marian === 'tied:0' && freed.marian === 'free', `stage=${tied.stage} before=${tied.marian} after=${freed.marian}`)

    // drawn-vs-logical: the frame is something, and it changed across inputs
    const frameA = await page.evaluate(() => window.__game && window.__game.frame())
    r.check('the canvas paints (contract frame is not black-static)', typeof frameA === 'string' && frameA.length > 5000, `frame ${frameA ? frameA.length : 'null'} bytes`)

    // S4 leg: the blue dragon is on the street by default (Jon's rule), and a
    // real WASD press takes the seat drop-in — the Contra S4 law, browser-proved.
    // #7780: the contract owns the loop from reset on — these legs drive the
    // SHELL's real keys and pads, so the clock goes back to the game's own
    // loop (the house handback, cometdrifthdcheck's idiom).
    await page.evaluate(() => { window.__game.reset(17); window.__game.release() })
    await page.waitForTimeout(120)
    const seat0 = await page.evaluate(() => window.__ddTest.probe())
    r.check('S4: co-op is the default seat — Jimmy fights beside Billy on a fresh cabinet',
        seat0.coop === 1 && /CPU/.test(seat0.jimmy) && seat0.jimmy.split(':')[2] === '3', `jimmy=${seat0.jimmy}`)
    const jimmyBefore = Number(String(seat0.jimmy).split(':')[0])
    await page.keyboard.down('KeyW')
    await page.waitForTimeout(300)
    await page.keyboard.up('KeyW')
    await page.keyboard.down('KeyD')
    await page.waitForTimeout(300)
    await page.keyboard.up('KeyD')
    const seated = await page.evaluate(() => window.__ddTest.probe())
    const jimmyAfter = Number(String(seated.jimmy).split(':')[0])
    r.check('S4: a real W press seats the human and WASD drives the blue dragon (depth + walk)',
        /HUMAN/.test(seated.jimmy) && jimmyAfter > jimmyBefore, `jimmy ${seat0.jimmy} -> ${seated.jimmy}`)

    // #2860: the friend's own pad. navigator.getGamepads is stubbed — pad 1
    // idle, pad 2 live — and GamepadBridge's rAF poll, onePad slot 2, the
    // p2Merge seat and the sim run for real off the fake. No keyboard key is
    // pressed in this leg; the WASD seat above proves the keyboard path.
    await page.evaluate(() => { window.__game.reset(31); window.__game.release() })   // #7780 handback
    await page.waitForTimeout(150)
    await page.evaluate(() => {
        const mkButtons = () => Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false }))
        const mkPad = (id) => ({ connected: true, id, index: 0, mapping: 'standard', buttons: mkButtons(), axes: [0, 0, 0, 0], timestamp: 0 })
        window.__fakePads = [mkPad('fake-one'), mkPad('fake-two')]
        Object.defineProperty(navigator, 'getGamepads', { value: () => window.__fakePads, configurable: true })
    })
    const pad0 = await page.evaluate(() => ({ ...window.__ddTest.probe(), s: window.__game.state() }))
    r.check('#2860 a fresh cabinet hands Jimmy to the CPU — the seat is open, not pre-taken',
        /CPU/.test(pad0.jimmy) && pad0.s.jimmyHuman === 0, `jimmy=${pad0.jimmy}`)

    const held = (pad, btn, v) => page.evaluate(({ pad, btn, v }) => { window.__fakePads[pad].buttons[btn].pressed = v }, { pad, btn, v })
    await held(1, 15, true) // d-pad right on the friend's pad
    let padErr = null
    try {
        await page.waitForFunction(() => window.__game.state().jimmyHuman === 1, { timeout: 4000 })
    } catch { padErr = 'seat never taken' }
    await page.waitForTimeout(950) // keep the thumb on d-pad right and let the walk accrue — #8314: the seat-take tap + the held right is a legitimate double-tap, so the 24-tick head-butt commitment can eat the first ~450ms; the longer window lets the walk finish after it
    const padWalk = await page.evaluate(() => ({ ...window.__ddTest.probe(), s: window.__game.state() }))
    r.check('#2860 a live second pad seats the human through the real bridge — no keyboard touched',
        padErr === null && padWalk.s.jimmyHuman === 1, padErr || `jimmy=${padWalk.jimmy}`)
    r.check('#2860 d-pad right walks the blue dragon and Billy stays planted (slot 2 does not leak to P1)',
        padWalk.s.jimmyX > pad0.s.jimmyX + 8 && Math.abs(padWalk.x - pad0.x) < 2, `jimmyX ${pad0.s.jimmyX} -> ${padWalk.s.jimmyX}, billy x ${pad0.x} -> ${padWalk.x}`)

    await held(1, 15, false)
    await held(1, 0, true) // A — the hop
    let jumpSeen = false
    try { await page.waitForFunction(() => window.__ddTest.probe().jimmyZ > 0 || /:jump/.test(window.__ddTest.probe().jimmy), { timeout: 3000 }); jumpSeen = true } catch {}
    await held(1, 0, false)
    await held(1, 1, true) // B — the kick
    let kickSeen = false
    try { await page.waitForFunction(() => /:kick/.test(window.__ddTest.probe().jimmy), { timeout: 3000 }); kickSeen = true } catch {}
    await held(1, 1, false)
    await held(1, 2, true) // square — the third action (slot boost)
    let punchSeen = false
    try { await page.waitForFunction(() => /:punch/.test(window.__ddTest.probe().jimmy), { timeout: 3000 }); punchSeen = true } catch {}
    r.check('#2860 A hops, B kicks, square punches — all three verbs answer the friend\'s pad through the bridge',
        jumpSeen && kickSeen && punchSeen, `jump=${jumpSeen} kick=${kickSeen} punch=${punchSeen}`)

    await held(1, 2, false)
    await page.waitForTimeout(300)
    const seatKept = await page.evaluate(() => window.__game.state())
    r.check('#3005/#2860 releasing the pad for a moment keeps the seat — the seat is held while driven; only five seconds of silence hand it back',
        seatKept.jimmyHuman === 1, `jimmyHuman=${seatKept.jimmyHuman}`)

    // S4: one seat falling is NOT the end — the partner carries on. Game over
    // is both banks drained; the browser leg kills both dragons through the
    // real key path and proves the cabinet still finds its game over.
    // #2857 honesty note: the seat is pinned HUMAN-idle here — an awake CPU
    // dodges the executioner (the threat branch), and a dodging partner is not
    // a drained bank. The leg is about both pools emptying, not about dodging.
    await page.evaluate(() => window.__ddTest.setup({ killBilly: true, lives: 1, killAlly: true, allyLives: 1, allyHuman: true }))
    // #3007 calibration: wait for the event, not the clock — a saturated box
    // (other lanes' inference at 97 % CPU, seen mid-suite Nov 22) starves rAF
    // and the death→gameover cascade lands past a fixed 700 ms window.
    try { await page.waitForFunction(() => { const p = window.__ddTest.probe(); return p.screen === 'continue' || p.screen === 'over' || p.mode === 'gameover' }, { timeout: 8000 }) } catch {}
    const dead = await page.evaluate(() => window.__ddTest.probe())
    r.check('dying is real: both banks drained ends the run', dead.screen === 'over' || dead.mode === 'gameover', `screen=${dead.screen} mode=${dead.mode}`)
    // #7364: the cabinet asks before it ends — the drained bank meets the
    // CONTINUE countdown, and a key inside the window spends the credit.
    const asked = await page.evaluate(() => window.__ddTest.probe())
    r.check('#7364: the drained bank meets CONTINUE, not GAME OVER', asked.screen === 'continue', `screen=${asked.screen}`)
    await page.keyboard.press('Space')
    try { await page.waitForFunction(() => window.__ddTest.probe().screen === 'play', { timeout: 3000 }) } catch {}
    const spent = await page.evaluate(() => window.__ddTest.probe())
    r.check('#7364: the credit re-opens the street — the bank is full again', spent.screen === 'play' && spent.lives === 3, `screen=${spent.screen} lives=${spent.lives}`)
    // …and an unspent count still runs out into GAME OVER, as it always did.
    await page.evaluate(() => window.__ddTest.setup({ killBilly: true, lives: 1, killAlly: true, allyLives: 1, allyHuman: true }))
    try { await page.waitForFunction(() => window.__ddTest.probe().screen === 'continue', { timeout: 8000 }) } catch {}
    try { await page.waitForFunction(() => window.__ddTest.probe().screen === 'over', { timeout: 20000 }) } catch {}
    const expired = await page.evaluate(() => window.__ddTest.probe())
    r.check('#7364: an unspent count runs out — GAME OVER as it always was', expired.screen === 'over', `screen=${expired.screen}`)
    await page.waitForTimeout(1100)
    await page.keyboard.press('Space')
    try { await page.waitForFunction(() => window.__ddTest.probe().screen === 'attract', { timeout: 3000 }) } catch {}
    const backHome = await page.evaluate(() => window.__ddTest.probe())
    r.check('game over returns to attract on any key', backHome.screen === 'attract', `screen=${backHome.screen}`)

    // #2857 guardian telegraph on the live cabinet: a thug takes Billy, and the
    // CPU seat that sprints to the rescue wears the glint the phone player reads.
    await page.evaluate(() => { window.__game.reset(29); window.__game.release() })   // #7780 handback
    await page.waitForTimeout(150)
    await page.evaluate(() => window.__ddTest.setup({ clearEnemies: true, allyGrip: [300, 180], allyX: 140, allyY: 180, allyInv: 999 }))
    let glintLive = false
    try { await page.waitForFunction(() => window.__ddTest.probe().jimmyGuard > 0, { timeout: 5000 }); glintLive = true } catch {}
    r.check('#2857 guardian on the live cabinet — help is visibly on the way (glint while the CPU sprints the holder)',
        glintLive, `glint=${glintLive}`)

    // #2857 item 5: the ropes phase with steel still in the air. The CPU guardian
    // must answer the blade before it walks to its brother's rescue — driven here
    // on real keystrokes: Billy walks the last stretch and cuts while Jimmy lives.
    await page.evaluate(() => { window.__game.reset(37); window.__game.release() })   // #7780 handback
    await page.waitForTimeout(150)
    await page.evaluate(() => window.__ddTest.setup({ warp: 'marian', clearEnemies: true, allyX: 830, allyY: 160, allyInv: 0 }))
    await page.evaluate(() => window.__ddTest.setup({ flyKnife: true }))
    const steelLeg0 = await page.evaluate(() => window.__ddTest.probe())
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(700)
    await page.keyboard.up('ArrowRight')
    await page.keyboard.press('KeyZ')
    await page.waitForTimeout(250)
    await page.keyboard.press('KeyZ')
    let ropeCut = false
    try { await page.waitForFunction(() => window.__ddTest.probe().marian === 'free', { timeout: 6000 }); ropeCut = true } catch {}
    const steelLeg1 = await page.evaluate(() => window.__ddTest.probe())
    r.check('#2857 ropes-phase guardian — steel in the air, seat intact, ropes cut on real keystrokes',
        steelLeg0.projectiles >= 1 && ropeCut && Number(steelLeg1.jimmy.split(':')[2]) === 3,
        `knives=${steelLeg0.projectiles} cut=${ropeCut} jimmy=${steelLeg1.jimmy}`)

    // #2877 pixel legs: in the yard the ground shadow exists AND it MOVES.
    // Fresh cabinet, warp to the end; park the dragon at x 850 — inside the
    // camera's clamp (it stays 640 there) and clear of crates, drums, seeps
    // and Marian herself.
    await page.evaluate(() => { window.__game.reset(23); window.__game.release() })   // #7780 handback
    await page.waitForTimeout(150)
    await page.evaluate(() => { window.__ddTest.setup({ warp: 'marian', clearEnemies: true }); window.__ddTest.setup({ x: 850 }) })
    await page.waitForTimeout(600)
    const yardP = await page.evaluate(() => window.__ddTest.probe())
    r.check('#2877 setup: the yard stands with the end camera locked (cast law live)',
        yardP.stage === 4 && Math.abs(yardP.cam - 640) < 1 && Math.abs(yardP.x - 850) < 1, `stage=${yardP.stage} cam=${yardP.cam} x=${yardP.x}`)
    const shadowAt = () => page.evaluate(() => {
        const p = window.__ddTest.probe()
        const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
        if (!cv) return { tick: p.tick, off: 0, delta: -1, white: 99 }
        const g = cv.getContext('2d')
        const sx = Math.round(p.x - p.cam)
        const sy = p.y + 1                       // the shadow ellipse's centre row
        const d = g.getImageData(sx - 14, sy, 29, 1).data
        const lum = (i) => 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]
        let dark = 0, dl = Infinity, white = 0
        const refs = []
        for (let i = 0; i < 29; i++) {
            const l = lum(i)
            if (l > 180) white += 1              // banner glyphs — the road sign has passed when this is 0
            if (i >= 5 && i <= 23 && l < dl) { dl = l; dark = i - 14 }
            if (i < 5 || i > 23) refs.push(l)
        }
        return { tick: p.tick, off: dark, delta: refs.reduce((a, b) => a + b, 0) / refs.length - dl, white }
    })
    // the stage-entry banner rides the yard for a couple of seconds — its dark
    // board lies about the floor, so the probe waits for the sign to clear.
    let firstShadow = await shadowAt()
    for (let i = 0; i < 45 && (firstShadow.white > 0 || firstShadow.delta < 10); i++) {
        await page.waitForTimeout(100)
        firstShadow = await shadowAt()
    }
    r.check('#2877: the dragon casts a shadow in the yard — the floor row under his feet darkens (banner cleared first)',
        firstShadow.delta >= 10 && firstShadow.white === 0, `floor−dark=${firstShadow.delta.toFixed(1)} white=${firstShadow.white}`)
    const cols = new Set()
    const tSh = firstShadow.tick
    for (let i = 0; i < 70; i++) {
        const s = await shadowAt()
        cols.add(s.off)
        if (s.tick - tSh >= 220) break
        await page.waitForTimeout(40)
    }
    r.check('#2877: the shadow MOVES — one lamp cycle slides the darkest column across the concrete',
        cols.size >= 2, `columns=${[...cols].sort((a, b) => a - b).join(',')}`)

    r.check('zero page errors across the whole leg', errs.length === 0, errs.join(' | ') || 'clean')
}
// ------------------------------- #2891 browser legs: the opening movie ---
// A fresh cabinet plays the crime for real: the curtain rises under a human
// start, the snatch animates, MARIAN TAKEN! stands, and the street reopens
// under live arrows. And the courtesy legs: a key past the grace lifts the
// curtain instantly, and `?nointro=1` declines the movie at the cabinet.
{
    const page = await openGame(browser, { url: `${BASE}/double-dragon`, hook: '__ddTest', wait: 600 })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.stack || e.message))
    await page.keyboard.press('Space')
    await defuseConsent(page)
    await page.waitForTimeout(500)
    const p0 = await page.evaluate(() => window.__ddTest.probe())
    r.check('#2891 browser: the human start gets the movie — the curtain rises over Walnuts Street',
        p0.screen === 'play' && p0.intro > 0 && p0.introMarian === 'walking', `screen=${p0.screen} intro=${p0.intro} marian=${p0.introMarian}`)
    let heldSeen = false
    try { await page.waitForFunction(() => window.__ddTest.probe().introLift >= 15, { timeout: 8000 }); heldSeen = true } catch {}
    const p1 = await page.evaluate(() => window.__ddTest.probe())
    r.check('#2891 browser: the giant lifts Marian at the frame — the story animates for real (she rides high)',
        heldSeen && p1.introMarian === 'held' && p1.introLift >= 15, `held=${heldSeen} marian=${p1.introMarian} lift=${p1.introLift}`)
    let captionSeen = false
    try { await page.waitForFunction(() => window.__ddTest.probe().introTaken >= 1, { timeout: 8000 }); captionSeen = true } catch {}
    let lifted = false
    try { await page.waitForFunction(() => window.__ddTest.probe().intro === -1, { timeout: 8000 }); lifted = true } catch {}
    const p2 = await page.evaluate(() => window.__ddTest.probe())
    r.check('#2891 browser: the crime is named, the curtain lifts on a clean stage — cast gone, seat home, mode play',
        captionSeen && lifted && p2.enemies === 0 && p2.x === 24 && p2.mode === 'play',
        `caption=${captionSeen} lifted=${lifted} enemies=${p2.enemies} x=${p2.x}`)
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(500)
    await page.keyboard.up('ArrowRight')
    const p3 = await page.evaluate(() => window.__ddTest.probe())
    r.check('#2891 browser: after the movie the street is the game — real arrows drive Billy down the asphalt',
        p3.x > p2.x + 10, `x ${p2.x} -> ${p3.x}`)
    r.check('#2891 browser: the movie ran with zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
    await page.close()
}
{
    const page = await openGame(browser, { url: `${BASE}/double-dragon`, hook: '__ddTest', wait: 600 })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.stack || e.message))
    await page.keyboard.press('Space')
    await defuseConsent(page)
    await page.waitForTimeout(550)   // past the grace beat, mid-scene
    const mid = await page.evaluate(() => window.__ddTest.probe())
    await page.keyboard.press('ArrowRight')
    const cut = await page.evaluate(() => window.__ddTest.probe())
    r.check('#2891 browser: any key past the grace lifts the curtain instantly — the movie respects the player',
        mid.intro > INTRO.grace && mid.introMarian === 'walking' && cut.intro === -1 && cut.enemies === 0,
        `mid=${mid.intro}/${mid.introMarian} after=${cut.intro}`)
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(500)
    await page.keyboard.up('ArrowRight')
    const walk = await page.evaluate(() => window.__ddTest.probe())
    r.check('#2891 browser: a skipped movie lands on the live street — arrows drive, nothing left on it',
        walk.x > 45 && walk.enemies === 0 && walk.mode === 'play', `x=${walk.x} enemies=${walk.enemies}`)
    await page.close()

    const page2 = await openGame(browser, { url: `${BASE}/double-dragon?nointro=1`, hook: '__ddTest', wait: 600 })
    await page2.keyboard.press('Space')
    await defuseConsent(page2)
    await page2.waitForTimeout(400)
    const np = await page2.evaluate(() => window.__ddTest.probe())
    r.check('#2891 browser: ?nointro=1 declines the movie at the cabinet — straight to the street',
        np.screen === 'play' && np.intro === -1 && np.x === 24, `screen=${np.screen} intro=${np.intro} x=${np.x}`)
    await page2.close()
    r.check('#2891 browser: skip/cancel legs ran with zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
}

// ---------------- #2897 browser leg: the polish seen on the cabinet -------
// One human-start run, sampled at rAF pace: the caption's white beat lifts
// the whole frame's luminance; a dead Williams must show a long FLAT green
// bar (the settled sprawl — a held rotation cannot cut a 14-px horizontal
// run through its own body at the pivot row); Marian's panicked run tucks
// her feet higher off the asphalt than the stroll does; and the HELP! box
// shows its dark outline ring above the cream face while it jitters 2 px.
{
    const page = await openGame(browser, { url: `${BASE}/double-dragon`, hook: '__ddTest', wait: 600 })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.stack || e.message))
    // The white beat is 6 ticks — wide, but a software-rendered CI frame can
    // still batch over it between paints. Count the overlay at the canvas API
    // so the pin proves the PAINT wiring, not just the poll's luck.
    // NOTE: install BEFORE the start press — the game canvas is created at the
    // play transition; the prototype patch must predate the context.
    await page.evaluate(() => {
        window.__flashHits = 0
        const proto = CanvasRenderingContext2D.prototype
        const orig = proto.fillRect
        proto.fillRect = function (x, y, w, h) {
            if (x === 0 && y === 0 && w === 320 && h === 224 && this.globalAlpha > 0.4 && String(this.fillStyle).toLowerCase() === '#ffffff') window.__flashHits++
            return orig.apply(this, arguments)
        }
    })
    await page.keyboard.press('Space')
    await defuseConsent(page)
    let flashBase = -1, flashLum = -1, trunMax = -1, walkMin = 99, fleeMin = 99
    let creamMax = 0, ringMax = 0, flashPainted = false
    const creamCols = []
    for (let i = 0; i < 480; i++) {
        const s = await page.evaluate(() => {
            const p = window.__ddTest.probe()
            const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
            if (!cv || p.intro < 0) return { intro: -1, flashHits: window.__flashHits || 0 }
            const g = cv.getContext('2d')
            const out = { intro: p.intro, flash: p.introFlash, marian: p.introMarian, mx: p.introMarianX, my: p.introMarianY, bubble: p.introBubble, flashHits: window.__flashHits || 0 }
            const strip = g.getImageData(0, 40, 320, 120).data
            let ls = 0
            for (let k = 0; k < strip.length; k += 16) ls += 0.299 * strip[k] + 0.587 * strip[k + 1] + 0.114 * strip[k + 2]   // row-step sampling
            out.lum = ls / (strip.length / 16)
            const g0 = (p.introGoons || '').split(',')[0].split(':')
            out.trun = -1
            if (g0[0] === 'dying' && Number(g0[3]) >= 16 && Number(g0[3]) <= 22) {
                // The settle proof: the row through the sprawl shows ONE bright
                // bar >=12px wide in the left window (head-to-body, spans fixed by
                // #2897). The broken layout put the head >=8px away from the torso
                // at face === -1 — the widest bright run stayed short of 12. Only
                // the left 32 cols are read: the walking Amon overlaps the body's
                // right half at these ticks.
                const sx = Number(g0[1]), sy = Number(g0[2])
                const row = g.getImageData(Math.max(0, sx - 24), sy - 3, 32, 1).data
                const lum = (k) => 0.299 * row[k * 4] + 0.587 * row[k * 4 + 1] + 0.114 * row[k * 4 + 2]
                const ref = (lum(0) + lum(1) + lum(2)) / 3
                let best = 0, cur = 0
                for (let k = 3; k < 32; k++) {
                    if (lum(k) >= ref + 14) { cur += 1; if (cur > best) best = cur } else cur = 0
                }
                out.trun = best
            }
            out.srow = -1
            if (p.introMarian === 'walking' || p.introMarian === 'fleeing') {
                const reg = g.getImageData(Math.max(0, p.introMarianX - 9), p.introMarianY - 9, 19, 10).data
                let minR = 99
                for (let y = 0; y < 10 && minR > 0; y++) for (let x = 0; x < 19; x++) {
                    const k = (y * 19 + x) * 4
                    if (Math.abs(reg[k] - 216) <= 8 && Math.abs(reg[k + 1] - 160) <= 8 && Math.abs(reg[k + 2] - 106) <= 8) { if (y < minR) minR = y; break }
                }
                out.srow = minR
            }
            out.cream = 0; out.creamMin = -1; out.ring = 0
            if (p.introBubble > 0 && p.introBubble % 10 < 7 && p.introMarianX >= 150 && p.introMarianX <= 280) {
                const bx = p.introMarianX, by = p.introMarianY - 47
                const reg = g.getImageData(bx - 26, Math.max(0, by - 4), 52, 20).data
                let cream = 0, top = 99, minx = 99
                for (let y = 0; y < 20; y++) for (let x = 0; x < 52; x++) {
                    const k = (y * 52 + x) * 4
                    if (reg[k] > 230 && reg[k + 1] > 225 && reg[k + 2] > 210) { cream += 1; if (y < top) top = y; if (x < minx) minx = x }
                }
                out.cream = cream
                if (top >= 1 && top < 99) {
                    const rr = g.getImageData(bx - 26, Math.max(0, by - 4 + top - 1), 52, 1).data
                    let ring = 0
                    for (let x = 6; x < 46; x++) {
                        const r = rr[x * 4], gg = rr[x * 4 + 1], b = rr[x * 4 + 2]
                        if (r >= b + 4 && Math.abs(r - 36) <= 12 && Math.abs(gg - 28) <= 12 && Math.abs(b - 20) <= 12) ring += 1
                    }
                    out.ring = ring
                    out.creamMin = minx
                }
            }
            return out
        })
        if (s.intro === -1) break
        if (s.flash === 0 && s.intro >= 200 && s.intro < INTRO.takenAt) flashBase = s.lum
        if (s.flash >= 1) flashLum = Math.max(flashLum, s.lum)
        if (s.flashHits > 0) flashPainted = true
        if (s.trun >= 0) trunMax = Math.max(trunMax, s.trun)
        if (s.srow >= 0 && s.srow < 90) { if (s.marian === 'walking') walkMin = Math.min(walkMin, s.srow); if (s.marian === 'fleeing') fleeMin = Math.min(fleeMin, s.srow) }
        if (s.cream > 150) {
            creamMax = Math.max(creamMax, s.cream); ringMax = Math.max(ringMax, s.ring)
            if (s.creamMin >= 0 && !creamCols.includes(s.creamMin)) creamCols.push(s.creamMin)
        }
        await page.waitForTimeout(18)
    }
    r.check('#2897 browser: the caption punches in for real — the white beat paints the whole street when the crime is named',
        flashPainted || (flashBase > 0 && flashLum >= flashBase + 45), `painted=${flashPainted} base=${flashBase.toFixed(0)} flash=${flashLum.toFixed(0)}`)
    r.check('#2897 browser: the KO settles flat — a dead Williams cuts a long horizontal bar, not a fuzzed held rotation',
        trunMax >= 14, `longest green run=${trunMax}`)
    r.check('#2897 browser: Marian\'s panicked stride reads panicked — the sprint tucks its feet higher off the asphalt than the stroll',
        walkMin < 99 && fleeMin < 99 && fleeMin <= walkMin - 2, `walkMin=${walkMin} fleeMin=${fleeMin}`)
    r.check('#2897 browser: the HELP! box wears its outline — a dark ring sits above the cream face at phone-legible size',
        creamMax >= 150 && ringMax >= 14, `cream=${creamMax} ring=${ringMax}`)
    r.check('#2897 browser: the talk box jitters 2 frames like the cabinet\'s — the box face steps ±1px while it talks',
        creamCols.length >= 2 && Math.max(...creamCols) - Math.min(...creamCols) === 2, `columns=${creamCols.join(',')}`)
    r.check('#2897 browser: the polish leg ran with zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
    await page.close()
}

// --------------- #2889 browser legs: the guardian-read seen on the cabinet ---
// Leg 1 — a real CPU rescue, watched through patched canvas calls: while the
// blue seat sprints the holder of his brother, tall seat-tinted chevron spines
// (1x3 px) must reach the display. Leg 2 — the tells that ride clocks: the
// relief blink lights the 2P tag white, a fresh knockdown lands with the
// squash transform, and the strut paints its body a step behind the seat's
// logical x. Spy installed BEFORE the start press — the game canvas is created
// at the play transition and the prototype patch must predate the context.
{
    const page = await openGame(browser, { url: `${BASE}/double-dragon`, hook: '__ddTest', wait: 600 })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.stack || e.message))
    await page.evaluate(() => {
        window.__chev = 0
        const proto = CanvasRenderingContext2D.prototype
        const orig = proto.fillRect
        proto.fillRect = function (x, y, w, h) {
            if (w === 1 && h === 3 && y > 40 && String(this.fillStyle) === '#c8302f') window.__chev++
            return orig.apply(this, arguments)
        }
    })
    await page.keyboard.press('Space')
    await defuseConsent(page)
    await page.waitForTimeout(300)
    // straight to the street — the movie curtain parks the sim, and the
    // guardian law lives inside the sim (#2891 harness path).
    await page.evaluate(() => window.__ddTest.start())
    await page.waitForTimeout(150)
    await page.evaluate(() => window.__ddTest.setup({ clearEnemies: true, allyGrip: [300, 180], allyX: 140, allyY: 180, allyInv: 999 }))
    let glintPainted = false
    try {
        await page.waitForFunction(() => window.__chev >= 2 && window.__ddTest.probe().jimmyGuard > 0, { timeout: 6000 })
        glintPainted = true
    } catch {}
    const pg = await page.evaluate(() => ({ chev: window.__chev, guard: window.__ddTest.probe().jimmyGuard }))
    r.check('#2889 browser: the rescue wears chevrons — tall seat-tinted spines paint while the CPU guardian sprints the holder',
        glintPainted && pg.chev >= 2, `spines=${pg.chev} guard=${pg.guard}`)
    r.check('#2889 browser: the guardian leg ran with zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
    await page.close()
}
{
    const page = await openGame(browser, { url: `${BASE}/double-dragon`, hook: '__ddTest', wait: 600 })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.stack || e.message))
    await page.evaluate(() => {
        window.__tagWhite = 0; window.__squash = 0; window.__headMin = 999; window.__headSx = -1
        const proto = CanvasRenderingContext2D.prototype
        const ofill = proto.fillRect
        proto.fillRect = function (x, y, w, h) {
            const cs = String(this.fillStyle)
            if (cs === '#ffffff' && y >= 19 && y + h <= 26 && x >= 254 && x + w <= 266) window.__tagWhite++
            if (cs === '#d8a06a' && w === 8 && h === 8 && y > 40 && window.__seatX !== undefined && x >= window.__seatX - 14 && x <= window.__seatX + 2) window.__headMin = Math.min(window.__headMin, x)
            return ofill.apply(this, arguments)
        }
        const oscale = proto.scale
        proto.scale = function (a, b) {
            if (a > 1.01 && a < 1.3 && b > 0.6 && b < 0.995) window.__squash++
            return oscale.apply(this, arguments)
        }
    })
    await page.keyboard.press('Space')
    await defuseConsent(page)
    await page.waitForTimeout(300)
    await page.evaluate(() => window.__ddTest.start())   // no movie — the tells ride the live sim
    await page.waitForTimeout(150)
    // item 2 on the live HUD: nine ticks of relief = five lit frames (~83 ms)
    // — comfortably inside a poll window, and only the tag lives in that zone.
    await page.evaluate(() => window.__ddTest.setup({ clearEnemies: true, allyRelief: 9 }))
    // #3007 calibration: ride the relief clock, and re-stamp the fixture until
    // paint SEES it — under severe catch-up (other lanes saturating this box,
    // Nov 22) all nine relief ticks can burn inside one rAF chain between two
    // paints, so a single stamp races the sampling. Re-stamping keeps the pose
    // alive across frames; the white ink still comes from the real drawHud
    // relief path — the assertion itself is untouched.
    let pt = { white: 0 }
    for (let k = 0; k < 25; k++) {
        await page.evaluate(() => window.__ddTest.setup({ clearEnemies: true, allyRelief: 9 }))
        await page.waitForTimeout(80)
        pt = await page.evaluate(() => ({ white: window.__tagWhite }))
        if (pt.white >= 2) break
    }
    r.check('#2889 browser: the freed blue seat lights his own tag — white ink paints in the 2P zone while relief rides',
        pt.white >= 2, `white=${pt.white}`)
    // item 4: a knocked-down man lands with the squash beat — an 8-tick
    // easing flatten (#2897's frame-survivable width), so a slow CI frame
    // cannot step over it.
    await page.evaluate(() => window.__ddTest.setup({ downThug: [140, 170] }))
    await page.waitForTimeout(200)
    const ps = await page.evaluate(() => window.__squash)
    r.check('#2889 browser: a knockdown lands FLAT on the cabinet — the wider-and-lower transform paints at the impact beat',
        ps >= 1, `squash=${ps}`)
    // item 3: the strut walks — while flourish rides, the head rect (8x8 of
    // gi white) must paint at least 2 px behind the seat's logical edge.
    // #10252: the sampler window rides the seat's screen x, not a hardcoded
    // band — the spawn moved to 24, and a fixed [28,48] window read the
    // partner's idle head instead of Billy's strutting one.
    await page.evaluate(() => {
        window.__headMin = 999
        const p = window.__ddTest.probe()
        window.__seatX = Math.round(p.x - p.cam)
        return window.__ddTest.setup({ billyFlourish: 20 })
    })
    await page.waitForTimeout(450)
    const pd = await page.evaluate(() => {
        const p = window.__ddTest.probe()
        return { headMin: window.__headMin, sx: Math.round(p.x - p.cam), fl: p.flourish }
    })
    r.check('#2889 browser: the strut walks — the posed seat paints a step behind its logical x (drift is on the display, x truth intact)',
        pd.headMin <= pd.sx - 7, `headMin=${pd.headMin} sx=${pd.sx}`)
    r.check('#2889 browser: the tells leg ran with zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
    await page.close()
}

// ---------------- #2942 browser leg: the phone mix heard, not just named ------
// Fresh ears, approximated honestly: play `jab_b` and the pickup chime through
// the SAME synthesis path the shell uses (band-limited Web Audio oscillators,
// the same exponential envelopes) in an OfflineAudioContext, and put a dB
// number on the separation. The #2889 law says the triangle dropped the 882 Hz
// third (a 2 Hz beat on the chime's 880 middle note) out of the chime's
// shadow; this leg proves it with the shipped numbers, and compares against
// the old square to show the fix direction is what's holding.
{
    const mixSrc = readFileSync(join(ROOT, 'src/games/DoubleDragon/index.jsx'), 'utf8')
    const jbM = mixSrc.match(/jab_b: \(\) => \{ audioController\.playTone\((\d+), ([\d.]+), '(\w+)', ([\d.]+)\); audioController\.playNoise\(([\d.]+), ([\d.]+)\)/)
    const pkM = mixSrc.match(/pickup: \(\) => \{ audioController\.playTone\((\d+), ([\d.]+), '(\w+)', ([\d.]+)\); audioController\.playTone\((\d+), ([\d.]+), '(\w+)', ([\d.]+), ([\d.]+)\); audioController\.playTone\((\d+), ([\d.]+), '(\w+)', ([\d.]+), ([\d.]+)\)/)
    let sepDB = -999, sqGain = 0
    if (jbM && pkM) {
        const cfg = {
            jab: { freq: +jbM[1], dur: +jbM[2], type: jbM[3], vol: +jbM[4], ndur: +jbM[5], nvol: +jbM[6] },
            // group bases: tone 1 has no delay arg (groups 1..4), tones 2/3 do
            chime: [0, 1, 2].map((k) => {
                const base = [1, 5, 10][k]
                return { freq: +pkM[base], dur: +pkM[base + 1], type: pkM[base + 2], vol: +pkM[base + 3], delay: k === 0 ? 0 : +pkM[base + 4] }
            }),
        }
        const page = await openGame(browser, { url: `${BASE}/double-dragon`, hook: '__ddTest', wait: 600 })
        const res = await page.evaluate(async (cfgIn) => {
            const SR = 44100
            const render = async (ops) => {
                const ctx = new OfflineAudioContext(1, Math.ceil(0.32 * SR), SR)
                for (const o of ops) {
                    const g = ctx.createGain()
                    g.gain.setValueAtTime(o.vol, o.at)
                    g.gain.exponentialRampToValueAtTime(0.01, o.at + o.dur)
                    g.connect(ctx.destination)
                    if (o.noise) {
                        const n = Math.ceil(o.dur * SR)
                        const buf = ctx.createBuffer(1, n, SR)
                        const d = buf.getChannelData(0)
                        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
                        const src = ctx.createBufferSource(); src.buffer = buf
                        src.connect(g); src.start(o.at)
                    } else {
                        const osc = ctx.createOscillator()
                        osc.type = o.type
                        osc.frequency.setValueAtTime(o.freq, o.at)
                        osc.connect(g); osc.start(o.at); osc.stop(o.at + o.dur)
                    }
                }
                return (await ctx.startRendering()).getChannelData(0)
            }
            const energy = (x, f0, f1) => {
                let best = 0
                for (let f = f0; f <= f1; f += 1) {
                    const w = 2 * Math.PI * f / SR
                    const c = 2 * Math.cos(w)
                    let s1 = 0, s2 = 0
                    for (let i = 0; i < x.length; i++) { const s0 = x[i] + c * s1 - s2; s2 = s1; s1 = s0 }
                    best = Math.max(best, s2 * s2 + s1 * s1 - c * s1 * s2)
                }
                return best
            }
            const j = cfgIn.jab
            const triOps = [{ at: 0, freq: j.freq, dur: j.dur, type: j.type, vol: j.vol }, { at: 0, dur: j.ndur, vol: j.nvol, noise: true }]
            const sqOps = [{ at: 0, freq: j.freq, dur: j.dur, type: 'square', vol: j.vol }, { at: 0, dur: j.ndur, vol: j.nvol, noise: true }]
            const chimeOps = cfgIn.chime.map((q) => ({ at: q.delay, freq: q.freq, dur: q.dur, type: q.type, vol: q.vol }))
            const tri = await render(triOps)
            const sq = await render(sqOps)
            const chime = await render(chimeOps)
            const mix = await render([...triOps, ...chimeOps])
            const db = (a, b) => 10 * Math.log10(b > 0 ? a / b : 1e12)
            const triFund = energy(tri, j.freq - 4, j.freq + 4)
            const thirdBin = j.freq * 3
            const triThird = energy(tri, thirdBin - 4, thirdBin + 4)
            const chimeMid = energy(chime, 880 - 4, 880 + 4)
            return {
                sepDB: db(triFund, triThird),
                sqDelta: db(triThird, energy(sq, thirdBin - 4, thirdBin + 4)),
                mixMid: db(chimeMid, energy(tri, 880 - 4, 880 + 4)),
                mixFund: db(chimeMid, energy(mix, j.freq - 4, j.freq + 4)) > -24,
            }
        }, cfg)
        sepDB = res.sepDB; sqGain = -res.sqDelta
        await page.close()
    }
    r.check('#2942 mix heard at the chime band: the jab\'s third (882 Hz, a 2 Hz beat on the chime middle note) sits ≥12 dB under its own fundamental in the shipped triangle — the punch and the pickup read as two sounds on a phone',
        sepDB >= 12, `sep=${sepDB.toFixed(1)} dB`)
    r.check('#2942 the fix direction holds: the triangle is ≥4 dB quieter at the chime middle than the old square at the same envelope — mix-clash can\'t creep back unnoticed',
        sqGain >= 4, `triangle − square at 882 ≈ ${sqGain.toFixed(1)} dB`)
}

// ------------------------- #2899 browser leg: the chrome corner geometry ---
// At the reported 1280x800 the letterboxed canvas reaches the viewport's top
// edge and the PAUSE button leans into it; the reserve law says what it covers
// must stay inside the empty corner box (<=26 canvas px deep, <=13 rows). Plus
// the sheet law: the pause backdrop buries drawn ink (alpha >= 0.9), so the
// RESUME card never argues with the title underneath it.
{
    const page = await openGame(browser, { url: `${BASE}/double-dragon?nointro=1`, viewport: { width: 1280, height: 800 }, hook: '__ddTest', wait: 600 })
    await defuseConsent(page)
    const geo = await page.evaluate(() => {
        const btn = document.querySelector('[data-nav="pause"]')
        const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
        if (!btn || !cv) return { ok: false }
        const b = btn.getBoundingClientRect(), c = cv.getBoundingClientRect()
        const ox = Math.min(b.right, c.right) - Math.max(b.left, c.left)
        const oy = Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top)
        if (ox <= 0 || oy <= 0) return { ok: true, depth: 0, rows: 0 }
        const sc = c.width / 320
        return { ok: true, depth: ox / sc, rows: (Math.min(b.bottom, c.bottom) - c.top) / sc }
    })
    r.check('#2899 browser: at 1280x800 PAUSE covers the canvas only inside the reserve (<=26px deep, <=13 rows)',
        geo.ok && geo.depth <= 26 && geo.rows <= 13, JSON.stringify(geo))
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: '?', code: 'Slash', shiftKey: true })))
    await page.waitForTimeout(350)
    const sheet = await page.evaluate(() => {
        const el = document.querySelector('[data-help-fit]')
        return el ? getComputedStyle(el).backgroundColor : null
    })
    const alpha = sheet ? Number((sheet.match(/([\d.]+)\)$/) || [, '0'])[1]) : 0
    r.check('#2899 browser: the pause sheet dims near-opaque (alpha>=0.9) — drawn titles under it cannot collide with the card copy',
        sheet !== null && alpha >= 0.9, `sheet=${sheet}`)
    await page.close()
}

// ---------------- #3005 browser leg: the walked-away friend, for real -------
// Real keys only: seat the friend with a WASD press, stop touching the
// keyboard, and the sim's idle clock hands Jimmy to dragonBrain within ~5 s
// of world time; a fresh press takes the seat back. The grey handback grey
// (#c8d2dc — #3007 brighter handback ink; the close-bracket and label ink)
// must paint in between.
{
    const page = await openGame(browser, { url: `${BASE}/double-dragon?nointro=1&seed=31`, hook: '__ddTest', wait: 600 })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.stack || e.message))
    await page.evaluate(() => {
        window.__grey = 0
        const proto = CanvasRenderingContext2D.prototype
        const ofill = proto.fillRect
        proto.fillRect = function (x, y, w, h) {
            if (String(this.fillStyle) === '#c8d2dc') window.__grey++
            return ofill.apply(this, arguments)
        }
    })
    await page.keyboard.press('Space')
    await defuseConsent(page)
    await page.waitForTimeout(300)
    await page.evaluate(() => window.__ddTest.start())
    await page.waitForTimeout(150)
    await page.keyboard.press('KeyD')
    let seated = false
    try { await page.waitForFunction(() => window.__game.state().jimmyHuman === 1, { timeout: 3000 }); seated = true } catch {}
    let handedBack = false
    try { await page.waitForFunction(() => window.__game.state().jimmyHuman === 0, { timeout: 9000 }); handedBack = true } catch {}
    const grey = await page.evaluate(() => window.__grey)
    r.check('#3005 browser: five silent seconds and the keys let go — the computer takes the blue seat back on a live cabinet',
        seated && handedBack, `seated=${seated} handedBack=${handedBack}`)
    r.check('#3005 browser: the handback is seen — grey closing brackets paint when the seat comes home',
        grey >= 1, `grey=${grey}`)
    await page.keyboard.press('KeyD')
    let reseated = false
    try { await page.waitForFunction(() => window.__game.state().jimmyHuman === 1, { timeout: 3000 }); reseated = true } catch {}
    r.check('#3005 browser: the friend returns — one fresh key and the seat is the human\'s again',
        reseated, `reseated=${reseated}`)
    r.check('#3005 browser: the idle-seat leg ran with zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
    await page.close()
}

// ------------- #3007 browser legs: grey at phone scale, mix in the fire, ------
// and the shout a returning driver actually hears. Each mirrors the probe that
// first filed the number, run as law: the marks must beat the same grain-diff
// that measured the fuse, the descent must rise over the same machine-gun
// burst, and the banner must say P2 BACK — not PLAYER 2 — to a friend who
// never really left.
{ // item 1 — pixel proof on a live cabinet (frozen street, grey ink detector)
    const page = await openGame(browser, { url: `${BASE}/double-dragon?nointro=1&seed=31`, hook: '__ddTest', wait: 600 })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.stack || e.message))
    await page.keyboard.press('Space')
    await defuseConsent(page)
    await page.waitForTimeout(300)
    await page.evaluate(() => { window.__ddTest.start(); window.__ddTest.setup({ clearEnemies: true }) })
    await page.waitForTimeout(150)
    await page.keyboard.press('KeyD')
    let seated = false
    try { await page.waitForFunction(() => window.__game.state().jimmyHuman === 1, { timeout: 3000 }); seated = true } catch {}
    await page.waitForTimeout(700)
    const snap = () => page.evaluate(() => {
        const cv = [...document.querySelectorAll('canvas')].find((c) => c.width === 320)
        const ctx = cv.getContext('2d')
        const s = window.__ddTest.probe()
        const [jx, jy] = String(s.jimmy || '').split(':').map(Number)
        return { img: [...ctx.getImageData(0, 0, cv.width, cv.height).data], w: cv.width, h: cv.height, jx, jy, cam: s.camX }
    })
    const base = await snap()
    try { await page.waitForFunction(() => window.__game.state().jimmyHuman === 0, { timeout: 9000 }) } catch {}
    const grey = (r, g, b) => r >= 110 && r <= 210 && g >= 120 && b >= r + 6 && b >= g + 2 && b - r <= 45
    const lum = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
    const best = { seatMax: 0, seatBinMax: 0, bannerMax: 0, bannerBinMax: 0, marks: 0, handed: seated }
    for (let i = 0; i < 26; i++) {
        const f = await snap()
        if (Math.abs(f.jx - base.jx) > 1 || f.cam !== base.cam) continue // only frozen-scene frames
        let smax = 0, sbmax = 0, nm = 0
        const sx = f.jx - f.cam, sy = f.jy
        for (let y = Math.round(sy - 46); y <= sy + 15; y++) {
            for (let x = Math.round(sx - 26); x <= sx + 26; x++) {
                if (Math.abs(x - sx) < 9 || Math.abs(y - (sy - 15)) > 30) continue
                const i0 = (y * f.w + x) * 4
                if (!grey(f.img[i0], f.img[i0 + 1], f.img[i0 + 2])) continue
                const dl = lum(f.img, i0) - lum(base.img, i0)
                if (dl > smax) smax = dl
                if (dl > 12) nm++
                let ink = 0, bg = 0
                for (const [oy, ox] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { ink += lum(f.img, ((y + oy) * f.w + x + ox) * 4); bg += lum(base.img, ((y + oy) * f.w + x + ox) * 4) }
                if ((ink - bg) / 4 > sbmax) sbmax = (ink - bg) / 4
            }
        }
        best.seatMax = Math.max(best.seatMax, smax)
        best.seatBinMax = Math.max(best.seatBinMax, sbmax)
        best.marks = Math.max(best.marks, nm)
        let bmax = 0, bbmax = 0
        for (let y = 74; y <= 92; y++) {
            for (let x = 100; x <= 220; x++) {
                const i0 = (y * f.w + x) * 4
                if (!grey(f.img[i0], f.img[i0 + 1], f.img[i0 + 2])) continue
                const dl = lum(f.img, i0) - lum(base.img, i0)
                if (dl > bmax) bmax = dl
                let ink = 0, bg = 0
                for (const [oy, ox] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { ink += lum(f.img, ((y + oy) * f.w + x + ox) * 4); bg += lum(base.img, ((y + oy) * f.w + x + ox) * 4) }
                if ((ink - bg) / 4 > bbmax) bbmax = (ink - bg) / 4
            }
        }
        best.bannerMax = Math.max(best.bannerMax, bmax)
        best.bannerBinMax = Math.max(best.bannerBinMax, bbmax)
        await page.waitForTimeout(40)
    }
    r.check('#3007 phone proof, seen: the handback marks beat the asphalt grain on a live cabinet — seat brackets reach Δ≥90 native AND after 0.5x binning (the fuse measured Δ85 native/Δ50 binned, silence elsewhere), ≥12 lit arm pixels',
        best.seatMax >= 90 && best.seatBinMax >= 90 && best.marks >= 12,
        `seat=${best.seatMax.toFixed(0)}/${best.seatBinMax.toFixed(0)} marks=${best.marks}`)
    r.check('#3007 the CPU line reads on the phone too — banner ink clears Δ≥130 after binning against the live night',
        best.bannerMax >= 150 && best.bannerBinMax >= 130 && best.handed,
        `banner=${best.bannerMax.toFixed(0)}/${best.bannerBinMax.toFixed(0)} handedBack=${best.handed}`)
    r.check('#3007 grey leg clean: zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
    await page.close()
}
{ // item 2 — the phone mix heard: seatBack (sourced from index.jsx) under a
  // machine-gun burst, rendered offline through the shipped DSP shapes.
    const mixSrc = readFileSync(join(ROOT, 'src/games/DoubleDragon/index.jsx'), 'utf8')
    const sbM = mixSrc.match(/seatBack: \(\) => \{ audioController\.playSweep\((\d+), (\d+), ([\d.]+), '(\w+)', ([\d.]+)\); audioController\.playTone\((\d+), ([\d.]+), '(\w+)', ([\d.]+), ([\d.]+)\)/)
    let res = { gapRise: -99, riseHigh: -99, backPeak: 9, hitPeak: 1, gapNotDead: false }
    if (sbM) {
        const sb = { f0: +sbM[1], f1: +sbM[2], dur: +sbM[3], type: sbM[4], vol: +sbM[5], nFreq: +sbM[6], nDur: +sbM[7], nType: sbM[8], nVol: +sbM[9], nDelay: +sbM[10] }
        const page = await openGame(browser, { url: `${BASE}/double-dragon?nointro=1`, hook: '__ddTest', wait: 400 })
        res = await page.evaluate(async (sbIn) => {
            const SR = 44100
            const render = async (ops) => {
                const ctx = new OfflineAudioContext(1, Math.ceil(1.6 * SR), SR)
                for (const o of ops) {
                    const g = ctx.createGain()
                    g.gain.setValueAtTime(o.vol, o.at)
                    if (o.lin) g.gain.linearRampToValueAtTime(0.01, o.at + o.dur)
                    else g.gain.exponentialRampToValueAtTime(0.01, o.at + o.dur)
                    g.connect(ctx.destination)
                    if (o.noise) {
                        const n = Math.ceil(o.dur * SR)
                        const buf = ctx.createBuffer(1, n, SR)
                        const d = buf.getChannelData(0)
                        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
                        const src = ctx.createBufferSource(); src.buffer = buf
                        if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; src.connect(f); f.connect(g) }
                        else src.connect(g)
                        src.start(o.at)
                    } else {
                        const osc = ctx.createOscillator()
                        osc.type = o.type
                        osc.frequency.setValueAtTime(o.freq, o.at)
                        if (o.to) osc.frequency.linearRampToValueAtTime(o.to, o.at + o.dur)
                        osc.connect(g); osc.start(o.at); osc.stop(o.at + o.dur)
                    }
                }
                return (await ctx.startRendering()).getChannelData(0)
            }
            const energy = (x, f0, f1, t0, t1) => {
                let best = 0
                const i0 = Math.floor(t0 * SR), i1 = Math.min(x.length, Math.ceil(t1 * SR))
                for (let f = f0; f <= f1; f += 4) {
                    const w = 2 * Math.PI * f / SR
                    const c = 2 * Math.cos(w)
                    let s1 = 0, s2 = 0
                    for (let i = i0; i < i1; i++) { const s0 = x[i] + c * s1 - s2; s2 = s1; s1 = s0 }
                    best = Math.max(best, s2 * s2 + s1 * s1 - c * s1 * s2)
                }
                return best
            }
            const burst = []
            for (let k = 0; k < 8; k++) {
                const at = k * 0.15
                burst.push({ at, dur: 0.05, vol: 0.08, noise: true, lp: 700 })        // whoosh_b
                burst.push({ at, freq: 294, dur: 0.05, type: 'triangle', vol: 0.12 }) // jab_b
                burst.push({ at, dur: 0.03, vol: 0.05, noise: true })                  // jab snap
                burst.push({ at: at + 0.02, freq: 233, dur: 0.08, type: 'square', vol: 0.12 }) // hit_b
            }
            const back = [
                { at: 0.83, freq: sbIn.f0, to: sbIn.f1, dur: sbIn.dur, type: sbIn.type, vol: sbIn.vol, lin: true },
                { at: 0.83 + sbIn.nDelay, freq: sbIn.nFreq, dur: sbIn.nDur, type: sbIn.nType, vol: sbIn.nVol },
            ]
            const bOnly = await render(burst)
            const mAll = await render([...burst, ...back])
            const bSolo = await render(back)
            const win = [0.83, 0.9]
            const rms = (x, t0, t1) => { let s = 0; const i0 = Math.floor(t0 * SR), i1 = Math.min(x.length, Math.ceil(t1 * SR)); for (let i = i0; i < i1; i++) s += x[i] * x[i]; return Math.sqrt(s / (i1 - i0)) }
            const peak = (x, t0, t1) => { let m = 0; for (let i = Math.floor(t0 * SR); i < Math.ceil(t1 * SR) && i < x.length; i++) m = Math.max(m, Math.abs(x[i])); return m }
            const db = (a, b) => 20 * Math.log10(b / (a || 1e-9))
            const riseE = (a, b) => 10 * Math.log10(b / (a || 1e-18))
            // sanity: the measured gap is not dead air — burst alone sits at
            // the same level there as at the previous hit's tail
            const gapNotDead = Math.abs(db(rms(bOnly, 0.68, 0.75), rms(bOnly, ...win))) < 6
            return {
                gapRise: db(rms(bOnly, ...win), rms(mAll, ...win)),
                riseHigh: riseE(energy(bOnly, 900, 1400, ...win), energy(mAll, 900, 1400, ...win)),
                backPeak: peak(bSolo, 0.83, 1.03),
                hitPeak: peak(bOnly, 0.2, 0.32),
                gapNotDead,
            }
        }, sb)
        await page.close()
    }
    r.check('#3007 mix heard: the handback descent rises ≥15 dB over the machine-gun burst where it lands (and ≥18 dB in the 900–1400 window phone speakers play best) — news the fight cannot swallow',
        res.gapRise >= 15 && res.riseHigh >= 18 && res.gapNotDead,
        `gap=${res.gapRise.toFixed(1)} dB high=${res.riseHigh.toFixed(1)} dB`)
    r.check('#3007 …and it stays under the fight — the descent peaks ≤0.6× a single hit\'s amplitude (hits are still the loudest voice on the street)',
        res.backPeak <= 0.6 * res.hitPeak, `back=${res.backPeak.toFixed(3)} hit=${res.hitPeak.toFixed(3)}`)
}
{ // item 4 — the shout heard on a re-seat: P2 BACK (bright red), not PLAYER 2
    const page = await openGame(browser, { url: `${BASE}/double-dragon?nointro=1&seed=31`, hook: '__ddTest', wait: 600 })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.stack || e.message))
    await page.evaluate(() => {
        window.__ph = 'off'
        window.__b = { join: 0, back: 0, joinAgain: 0 }
        const proto = CanvasRenderingContext2D.prototype
        const ofill = proto.fillRect
        proto.fillRect = function (x, y, w, h) {
            if (y >= 70 && y <= 92 && h <= 16) {
                const c = String(this.fillStyle)
                if (c === '#ff5a52' && window.__ph === 'join') window.__b.join++
                if (c === '#ff8a82' && window.__ph === 'back') window.__b.back++
                if (c === '#ff5a52' && window.__ph === 'back') window.__b.joinAgain++
            }
            return ofill.apply(this, arguments)
        }
    })
    await page.keyboard.press('Space')
    await defuseConsent(page)
    await page.waitForTimeout(300)
    await page.evaluate(() => window.__ddTest.start())
    await page.waitForTimeout(150)
    await page.evaluate(() => { window.__ph = 'join' })
    await page.keyboard.press('KeyD')
    let seated = false
    try { await page.waitForFunction(() => window.__game.state().jimmyHuman === 1, { timeout: 3000 }); seated = true } catch {}
    await page.waitForTimeout(900)
    await page.evaluate(() => { window.__ph = 'off' })
    let handed = false
    try { await page.waitForFunction(() => window.__game.state().jimmyHuman === 0, { timeout: 9000 }); handed = true } catch {}
    await page.evaluate(() => { window.__ph = 'back' })
    await page.keyboard.press('KeyD')
    let reseated = false
    try { await page.waitForFunction(() => window.__game.state().jimmyHuman === 1, { timeout: 3000 }); reseated = true } catch {}
    await page.waitForTimeout(900)
    await page.evaluate(() => { window.__ph = 'off' })
    const b = await page.evaluate(() => window.__b)
    r.check('#3007 the cabinet shouts the right word: first seating paints PLAYER 2 (deep red) and the return paints P2 BACK (flare red) — never the arrival word a second time',
        seated && handed && reseated && b.join >= 1 && b.back >= 1 && b.joinAgain === 0,
        `join=${b.join} back=${b.back} joinAgain=${b.joinAgain}`)
    r.check('#3007 shout-grammar leg clean: zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
    await page.close()
}

// ------------------------- #8324 browser leg: the bed rides under the fight ---
// The director names the bed (probe().bed) and the ENGINE plays it
// (probe().music — #7730's law: the bed is observable). One page, four
// shifts: the street theme with the seat, the champion's walk-in, the
// hideout's Willy, and the ropes — each read off the live cabinet, with the
// engine's own truth (playing + track) beside the director's name.
{
    const page = await openGame(browser, { url: `${BASE}/double-dragon?solo=1`, hook: '__ddTest', wait: 600 })
    const errs = []
    page.on('pageerror', (e) => errs.push(e.stack || e.message))
    await page.keyboard.press('Space')
    await defuseConsent(page)
    // start() takes the #2891 idiom straight to the street — no movie, so the
    // theme drops on the first play frame and the bed is the fight's breath.
    await page.evaluate(() => window.__ddTest.start())
    const waitOr = async (fn, ms) => {
        try { await page.waitForFunction(fn, null, { timeout: ms }); return true } catch { return false }
    }
    const streetBed = await waitOr(() => {
        const p = window.__ddTest.probe()
        return p.bed === 'ddStreet' && p.music.playing && p.music.track === 'ddStreet'
    }, 8000)
    r.check('#8324 browser: the street bed rides under the fight — ddStreet named AND playing in the engine',
        streetBed, streetBed ? 'ddStreet playing' : 'timeout — no street bed')
    // the closer's walk-in: BOLO announces himself and the bed shifts
    // on the spawn frame (#7354's law gets its shift, #11122's man).
    await page.evaluate(() => window.__ddTest.setup({ bolo: true }))
    const bossBed = await waitOr(() => {
        const p = window.__ddTest.probe()
        return p.bed === 'ddBoss' && p.music.track === 'ddBoss'
    }, 8000)
    r.check('#8324 browser: the closer shifts the bed — the strongman\'s walk-in revokes to ddBoss',
        bossBed, bossBed ? 'ddBoss playing' : 'timeout — no shift')
    // the hideout's true closer: Willy, the magazine — same shift, fourth chapter.
    await page.evaluate(() => window.__ddTest.setup({ willy: true }))
    const willyBed = await waitOr(() => {
        const p = window.__ddTest.probe()
        return p.bed === 'ddBoss' && p.music.track === 'ddBoss'
    }, 8000)
    r.check('#8324 browser: the hideout closer holds the boss bed — Willy walks in on ddBoss',
        willyBed, willyBed ? 'ddBoss playing' : 'timeout — no shift')
    // the ropes: clear the yard's last wave and the ending bed lifts — the
    // wave clears, rescueReady reads the table's length, the cheer runs under
    // ddEnd until the banner hands the beat to the clear jingle.
    await page.evaluate(() => window.__ddTest.setup({ clearEnemies: true }))
    const endBed = await waitOr(() => {
        const p = window.__ddTest.probe()
        return p.bed === 'ddEnd' && p.music.track === 'ddEnd'
    }, 8000)
    r.check('#8324 browser: the ropes lift the ending bed — the cleared yard runs under ddEnd',
        endBed, endBed ? 'ddEnd playing' : 'timeout — no lift')
    r.check('#8324 music leg clean: zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
    await page.close()
}

// ------------------------- #9218/#10073 browser leg: the band law on the phone ----
// PORTRAIT (#9218): the thumb row owns the bottom band (--vcpad-h, published
// by VirtualControls #8920) and the wrapper reserves it, so the street the
// dragons walk on never sits under the thumbs. Measured pre-fix: portrait
// stranded the field 286 px down-glass with 73 px of dead gap to the thumbs;
// post-fix the field rides the band — its bottom pinned onto the band's top.
// LANDSCAPE (#10073): the side layout releases the band. The clusters pin to
// the margins and the dead centre between them is the playfield's, so the
// publisher publishes 0px and the wrapper reserves nothing — measured pre-fix
// the 188 px band stranded the field at the 320x224 postage stamp while the
// pad-less attract showed 557x390 (3.03x of playfield area lost to a reserve
// the side pad never sits under). The field reclaims the glass; the clusters
// ride its edges as chrome, and the pad-hide path (#290) takes the reservation
// with the unmounted bar, as on desktop.
{
    const readBand = (page) => page.evaluate(() => {
        const cv = document.querySelector('canvas')
        const r = cv.getBoundingClientRect()
        const root = getComputedStyle(document.documentElement)
        const vcpad = parseFloat(root.getPropertyValue('--vcpad-h')) || 0
        return {
            vw: window.innerWidth, vh: window.innerHeight,
            top: r.top, bottom: r.bottom, w: r.width, h: r.height,
            vcpad, wrapPad: parseFloat(getComputedStyle(cv.parentElement).paddingBottom) || 0,
            published: root.getPropertyValue('--vcpad-h'),
        }
    })
    const tap = async (page, x, y) => {
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 9 }] })
        await page.waitForTimeout(80)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    for (const [tag, vp] of [['portrait', { width: 390, height: 844 }], ['landscape', { width: 844, height: 390 }]]) {
        const page = await openGame(browser, { url: `${BASE}/double-dragon`, hook: '__ddTest', viewport: vp, touch: true, wait: 600 })
        const errs = []
        page.on('pageerror', (e) => errs.push(e.stack || e.message))
        await tap(page, vp.width / 2, vp.height / 2) // trusted tap seats AND raises the pad
        await page.waitForFunction(() => window.__ddTest.probe().screen === 'play', { timeout: 8000 })
        await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--vcpad-h') !== '', { timeout: 5000 })
        await page.waitForTimeout(400) // the pad's rAF publish + the ResizeObserver re-fit
        const m = await readBand(page)
        if (tag === 'portrait') {
            const sc = m.h / H
            const streetBottom = m.top + DEEP_BOT * sc
            const padTop = m.vh - m.vcpad
            const strip = Math.max(0, m.h - (m.vh - m.wrapPad)) // the field's own overflow past the band
            r.check(`#9218 ${tag}: the wrapper reserves the pad band`, m.vcpad > 0 && Math.abs(m.wrapPad - m.vcpad) < 1,
                `--vcpad-h ${m.vcpad}px, wrapper padding ${m.wrapPad}px`)
            r.check(`#9218 ${tag}: the street clears the thumb row`, streetBottom <= padTop + strip + 1,
                `street bottom ${Math.round(streetBottom)} vs pad top ${Math.round(padTop)} + ${Math.round(strip)}px strip`)
        } else {
            // #10073 — the side layout releases the band: 0px published, nothing
            // reserved, and the playfield reclaims the glass (>= 2.5x the
            // pre-fix 320x224 stamp; measured post-fix 557x390 = 3.03x).
            r.check(`#10073 ${tag}: the side layout releases the band — the wrapper reserves nothing`,
                m.published === '0px' && m.vcpad === 0 && m.wrapPad === 0,
                `--vcpad-h "${m.published}", wrapper padding ${m.wrapPad}px`)
            r.check(`#10073 ${tag}: the playfield reclaims the released area`,
                m.w * m.h >= 2.5 * (320 * 224),
                `field ${Math.round(m.w)}x${Math.round(m.h)} = ${(m.w * m.h / (320 * 224)).toFixed(2)}x the pre-fix stamp`)
            // #290 — the pad-hide path rides the same reservation: a trusted
            // keydown unmounts the bar and the property leaves with it.
            await page.keyboard.press('ArrowRight')
            await page.waitForTimeout(300)
            const hid = await readBand(page)
            r.check(`#10073 ${tag}: the pad-hide path takes the reservation with it (#290)`,
                hid.published === '' && hid.wrapPad === 0,
                `after keydown --vcpad-h "${hid.published}", wrapper padding ${hid.wrapPad}px`)
        }
        r.check(`#9218 ${tag} leg clean: zero page errors`, errs.length === 0, errs.join(' | ') || 'clean')
        await page.close()
    }
    // desktop keeps its byte-identical fit: no band published, nothing reserved
    {
        const page = await openGame(browser, { url: `${BASE}/double-dragon`, hook: '__ddTest', wait: 600 })
        await page.keyboard.press('Space')
        await page.waitForFunction(() => window.__ddTest.probe().screen === 'play', { timeout: 8000 })
        await page.waitForTimeout(300)
        const m = await readBand(page)
        r.check('#9218 desktop: the band stays unreserved — desktop fit byte-identical',
            m.published === '' && m.vcpad === 0 && m.wrapPad === 0, `--vcpad-h "${m.published}", wrapper padding ${m.wrapPad}px`)
        await page.close()
    }
}

// ------------------------- #13518 browser leg: the mark yields to the canvas HUD ----
// Scout r51 measured the collision on the phone: at 844x390 the pad-band
// footer (#885/#11499 moves it to the TOP band) printed both of its lines at
// y 6-52 over the canvas's own y 0-46 HUD row — grey "DOUBLE DRAGON" glyphs
// through "1-1 TIME 99". The registry now declares the band (#4715, the
// Mario/#6264 precedent): footerYields fades the mark on pad-band phones, and
// the desktop bottom band keeps its ghost. Both ends pinned here.
{
    const footOpacity = (page) => page.evaluate(() => {
        const el = document.querySelector('[data-footer="1"]')
        return el ? parseFloat(getComputedStyle(el).opacity) : -1
    })
    {
        const page = await openGame(browser, { url: `${BASE}/double-dragon`, hook: '__ddTest', viewport: { width: 844, height: 390 }, touch: true, wait: 600 })
        const errs = []
        page.on('pageerror', (e) => errs.push(e.stack || e.message))
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 422, y: 195, id: 9 }] })
        await page.waitForTimeout(80)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await page.waitForFunction(() => window.__ddTest.probe().screen === 'play', { timeout: 8000 })
        await page.waitForTimeout(800) // the footer's own 500ms fade
        const o = await footOpacity(page)
        r.check('#13518 landscape: the JALFERN.COM mark yields to the canvas HUD band', o === 0, `footer opacity ${o}`)
        r.check('#13518 landscape leg clean: zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
        await page.close()
    }
    {
        const page = await openGame(browser, { url: `${BASE}/double-dragon`, hook: '__ddTest', viewport: { width: 1280, height: 720 }, wait: 600 })
        const errs = []
        page.on('pageerror', (e) => errs.push(e.stack || e.message))
        await page.keyboard.press('Space')
        await page.waitForFunction(() => window.__ddTest.probe().screen === 'play', { timeout: 8000 })
        await page.waitForTimeout(800)
        const o = await footOpacity(page)
        r.check('#13518 desktop: the bottom band keeps its ghost — byte-identical fit', Math.abs(o - 0.4) < 0.01, `footer opacity ${o}`)
        r.check('#13518 desktop leg clean: zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
        await page.close()
    }
}

// ------------------------- #9299 browser legs: the ending, seen on the cabinet ---
// The card run on the real cabinet: the cheer pays, the card opens, a hand
// skips it whole and the street reopens with the lap on the pill — solo on
// the keys, two-human on the keys (the twist reads first), and the phone tap
// on the trusted touch path (the canvas tap never reaches the pad — the
// shell's own door lands the skip, the movie's law).
{
    const leg = async (tag, url, seatP2) => {
        const page = await openGame(browser, { url, hook: '__ddTest', wait: 600 })
        const errs = []
        page.on('pageerror', (e) => errs.push(e.stack || e.message))
        await page.keyboard.press('Space')
        await defuseConsent(page)
        // the #2891 idiom: start() straight to the street, no movie — the
        // setup() warp needs the screen off the curtain.
        await page.evaluate(() => window.__ddTest.start())
        await page.waitForTimeout(300)
        if (seatP2) {
            // the drop-in law: a P2 key takes the blue seat out of the CPU's hands
            await page.keyboard.press('KeyF')
            await page.waitForTimeout(120)
        }
        await page.evaluate(() => window.__ddTest.setup({ warp: 'marian', marianFree: true }))
        // world-tick honest: the card must be past its grace beat before the hand lands
        await page.waitForFunction(() => { const p = window.__ddTest.probe(); return p.ending >= 0 && p.endingT > 30 }, { timeout: 20000 })
        const p1 = await page.evaluate(() => window.__ddTest.probe())
        const wantPages = seatP2 ? 'twist,duel,closing' : 'closing'
        r.check(`#9299 ${tag}: the card opens after the cheer — the run is not cleared while it reads`,
            p1.ending === 0 && p1.loop === 0 && p1.marian === 'free' && p1.mode === 'clear' && p1.pages === wantPages,
            `ending=${p1.ending} loop=${p1.loop} marian=${p1.marian} mode=${p1.mode} pages=${p1.pages}`)
        if (seatP2) {
            // #11139 item 2: the duel scene paints on the cabinet — let the
            // twist's beat yield, give the tableau a second of frames (the
            // step-in and the face-off), then carry on to the skip. A throw
            // in drawDuelScene lands in the leg's error list below.
            await page.waitForFunction(() => window.__ddTest.probe().ending === 1, { timeout: 15000 })
            await page.waitForTimeout(800)
            const pd = await page.evaluate(() => window.__ddTest.probe())
            r.check(`#9299 ${tag}: the duel scene holds the middle of the run — the twist yields to it, the field stays frozen`,
                pd.ending === 1 && pd.mode === 'clear', `ending=${pd.ending} mode=${pd.mode}`)
        }
        await page.keyboard.press('ArrowRight')
        await page.waitForFunction(() => window.__ddTest.probe().ending === -1, { timeout: 8000 })
        const p2 = await page.evaluate(() => window.__ddTest.probe())
        r.check(`#9299 ${tag}: a hand skips the card whole — Walnuts reopens, the pill counts the lap`,
            p2.ending === -1 && p2.loop === 1 && p2.stage === 1 && p2.mode === 'play',
            `ending=${p2.ending} loop=${p2.loop} stage=${p2.stage} mode=${p2.mode}`)
        r.check(`#9299 ${tag} leg clean: zero page errors`, errs.length === 0, errs.join(' | ') || 'clean')
        await page.close()
    }
    await leg('solo', `${BASE}/double-dragon?solo=1`, false)
    await leg('two-human', `${BASE}/double-dragon`, true)
    // the phone tap: 390x844, the trusted touch path, the canvas tap skips
    {
        const vp = { width: 390, height: 844 }
        // the #9218 idiom: a trusted CDP touch — the pad's own door
        const tap = async (page, x, y) => {
            const cdp = await page.context().newCDPSession(page)
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 9 }] })
            await page.waitForTimeout(80)
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        }
        const page = await openGame(browser, { url: `${BASE}/double-dragon?solo=1`, hook: '__ddTest', viewport: vp, touch: true, wait: 600 })
        const errs = []
        page.on('pageerror', (e) => errs.push(e.stack || e.message))
        await tap(page, vp.width / 2, vp.height / 2) // trusted tap seats AND raises the pad
        await page.waitForFunction(() => window.__ddTest.probe().screen === 'play', { timeout: 8000 })
        await page.evaluate(() => window.__ddTest.start())
        await page.waitForTimeout(300)
        await page.evaluate(() => window.__ddTest.setup({ warp: 'marian', marianFree: true }))
        await page.waitForFunction(() => { const p = window.__ddTest.probe(); return p.ending >= 0 && p.endingT > 30 }, { timeout: 20000 })
        const p1 = await page.evaluate(() => window.__ddTest.probe())
        r.check('#9299 phone: the card reads on the 390x844 street', p1.ending === 0 && p1.pages === 'closing', `ending=${p1.ending} pages=${p1.pages}`)
        await tap(page, vp.width / 2, vp.height / 2) // the canvas tap skips the card whole
        await page.waitForFunction(() => window.__ddTest.probe().ending === -1, { timeout: 8000 })
        const p2 = await page.evaluate(() => window.__ddTest.probe())
        r.check('#9299 phone: a tap skips the card — the street reopens with the lap on the pill',
            p2.ending === -1 && p2.loop === 1 && p2.stage === 1, `ending=${p2.ending} loop=${p2.loop} stage=${p2.stage}`)
        r.check('#9299 phone leg clean: zero page errors', errs.length === 0, errs.join(' | ') || 'clean')
        await page.close()
    }
}

await browser.close()

r.exit()
