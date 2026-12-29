// froggercheck — FROGGER's attract screen layout in plain Node, no browser
// (#365 rule 6). The old attract stacked "GET ACROSS. DON'T GET FLATTENED."
// over "HOP ON LOGS - AVOID THE TURTLES' NAPS" at once — a wall of rules text
// on the demo. attract.js is the layout the shell actually draws, so this audit
// cannot rot away from the pixels. `--mutate` re-plants the broken behaviours;
// the child MUST die.

import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { attractFrame, INFO_MSGS, HOLD, PRESS, FOOTER, DIM, HUD, estWidth } from '../src/games/Frogger/attract.js'
import { makeLane, DIVE_CYCLE, deathStyle, bankEdgeX, SPLAT_BANK_PAD, makeRun, tickFrogger, watchStep,
    ROW_FREEZE, timeBonus, TIME_LIMIT, START_ROW, ROAD_BOT, CELL, W,
    addScore, die, ONE_UP_AT, LADY_BONUS, RIVER_CFG, RIVER_TOP, RIVER_BOT, HOUSE_COLS, spansOf, speedMult,
    hop as simHop, jawOpen, gatorMouthAt, GATOR_CYCLE, GATOR_OPEN, GATOR_MOUTH, MEDIAN_ROW, supportAt,
    snakeActiveAt, snakeXAt, otterOutAt, snakeZoneAt, otterZoneAt,
    SNAKE_CYCLE, SNAKE_ACTIVE, SNAKE_LEN, SNAKE_SPEED, OTTER_X, OTTER_R } from '../src/games/Frogger/sim.js'
import { HOME_ROW, demoStep, houseAt, homeGatorOut, homeGatorOutAt, HOME_GATOR_CYCLE, HOME_GATOR_OPEN } from '../src/games/Frogger/sim.js'
import { OPENING_VERSE, ONE_UP_STING, GAME_OVER_STING, freqOf } from '../src/games/Frogger/tunes.js'
import { seedRng, seedFromQuery } from '../src/utils/gameContract.js'
import { plant, pull } from './lib/mutateguard.mjs'

let fails = 0, passes = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

// ------------------------------------------------------------- attract rule 6 ----
console.log('attract (rule 6)')
{
    // The canvas is fixed 260x266, but audit a couple of wider viewports too so
    // the size-to-fit and the kept-clear-of-HUD rules stay honest if the shell scales.
    const SIZES = [[260, 266], [400, 410]]
    const span = HOLD * INFO_MSGS.length + 5
    for (const [w, h] of SIZES) {
        let stacked = 0
        let clipped = 0
        let overHud = 0
        let overPill = 0
        const seen = new Set()
        for (let t = 0; t < span; t++) {
            const lines = attractFrame(t, w, h, HUD)
            // #3703: the static footer is a control hint like the blinking PRESS prompt
            // (#365) — pinned separately below, never counted as an informational message.
            const info = lines.filter((l) => l.text !== 'FROGGER' && l.text !== PRESS && l.text !== FOOTER)
            if (info.length > 1) stacked++
            info.forEach((l) => seen.add(l.text))
            for (const l of lines) {
                if (estWidth(l) > w || l.y + l.size > h) clipped++
                if (l.y - l.size < HUD) overHud++
                // #3436: the WATCH hint + pill overlay sits at bottom:'24%' of the
                // frame (watchphonecheck law) and grows upward ~10% more — canvas
                // attract text must stay out of that band (bottom 34%).
                if (l.y + l.size > h * 0.66) overPill++
            }
        }
        ok(stacked === 0, `one informational message at a time (${w}x${h})`, `${stacked} stacked frames`)
        ok(clipped === 0, `no attract line clips the frame edge (${w}x${h})`, `${clipped} clipped lines`)
        ok(overHud === 0, `attract text stays below the HUD (${w}x${h})`, `${overHud} lines over the HUD`)
        ok(overPill === 0, `attract text stays clear of the WATCH-pill band (${w}x${h})`, `${overPill} lines in the pill band`)
        ok(seen.size === INFO_MSGS.length, `attract cycles every message (${w}x${h})`, `${seen.size}/${INFO_MSGS.length}`)
    }
    let on = 0
    let off = 0
    for (let t = 0; t < 48; t++) (attractFrame(t, 260, 266, HUD).some((l) => l.text === PRESS) ? on++ : off++)
    ok(on > 0 && off > 0, 'the press prompt blinks', `on ${on} off ${off}`)
    // #3703: the static footer is a control hint like the blinking PRESS prompt —
    // present every frame, never blinking, never counted as an informational message.
    let footerEveryFrame = true
    let footerBlinked = false
    for (let t = 0; t < span; t++) {
        const f = attractFrame(t, 260, 266, HUD).find((l) => l.text === FOOTER)
        if (!f) footerEveryFrame = false
        else if (f.blink) footerBlinked = true
    }
    ok(footerEveryFrame, 'the static footer is present every frame')
    ok(!footerBlinked, 'the footer never blinks')
    ok(/2/.test(FOOTER), 'the footer hints the duel entry (2)', FOOTER)
    ok(parseFloat(DIM.match(/([\d.]+)\)$/)?.[1]) >= 0.3, 'the demo dims behind the attract text', DIM)
}

// ------------------------------------------------------------------ mutants ----
// ------------------------------------------------------- seed pin (#1473 b15) ----
console.log('seed pin: the seeded traffic replays')
{
    // The engine's lane configs (index.jsx RIVER_CFG) — makeLane is generic,
    // the shapes are what a seeded replay has to reproduce.
    const CFG = [
        { dir: 1, speed: 0.6, kind: 'log', widths: [3], gap: 2.4 },
        { dir: -1, speed: 0.75, kind: 'turtle', widths: [2, 2], gap: 2.6, dive: true },
        { dir: 1, speed: 1.0, kind: 'log', widths: [2, 2], gap: 2.4 },
        { dir: -1, speed: 1.1, kind: 'log', widths: [1], gap: 2.7 },
    ]
    const world = seed => {
        const r = seedRng(seed)
        const lanes = CFG.map(c => makeLane(c, r))
        const flyIdx = Math.floor(r() * 5)
        return { lanes, flyIdx }
    }
    const a = JSON.stringify(world(4242))
    ok(a === JSON.stringify(world(4242)), 'same seed → identical traffic (river lanes + bonus fly)')
    ok(a !== JSON.stringify(world(4243)), 'different seed → different dive offsets')
    let bad = 0
    for (let s = 1; s <= 12; s++) {
        const w = world(s * 7919)
        for (const l of w.lanes) {
            if (!(l.t >= 0 && l.t < DIVE_CYCLE)) bad++
            if (l.items.length === 0 || l.cycle <= 0) bad++
        }
        if (!(w.flyIdx >= 0 && w.flyIdx < 5)) bad++
    }
    ok(bad === 0, 'dive offsets and fly house stay in range over 12 seeds', `${bad}`)
    ok(seedFromQuery('?seed=777') === 777, '?seed=N parses for the pin')
    const src = readFileSync('src/games/Frogger/index.jsx', 'utf8')
    ok(/seed = seedFromQuery\(window\.location\.search\) \?\? Math\.floor\(Math\.random\(\) \* 1000000\)/.test(src) &&
        /makeRun\(seed\)/.test(src), 'human start regenerates the seed and honors ?seed=N')
    ok(/seed: seed/.test(src), 'production report carries the seed')
    ok(!/Math\.random\(\) \* houses\.length/.test(src), 'the bonus fly house is drawn from the seeded stream')
    const simSrc = readFileSync('src/games/Frogger/sim.js', 'utf8')
    ok(/rand: seedRng\(seed\)/.test(simSrc) &&
        !/Math\.random\(\) \* gs\.houses\.length/.test(simSrc), 'b25: the lifted world still draws every die from the seeded stream')
}

// ------------------------------------------ the phone pad says the game's verbs (#12436) ----
// Scout round 2: on a phone the pad IS the control surface, and this board is
// a near-black night. The A face dispatched Space — every verb in this game is
// a hop — but the registry pad declared no aLabel, so faceLayout defaulted the
// label to FIRE (the #11970/#11974/#12060 family): the one button a phone
// player sees advertised an attack in a game with no attack. And the floating
// stick's zone draws nothing at rest, invisible on this palette until a thumb
// lands (#11129/#11301 family) — the shell now floors it with stickWell.
console.log('the phone pad says the game\'s own verbs and shows its stick')
{
    const reg = readFileSync('src/config/games.js', 'utf8')
    const i = reg.indexOf("path: '/frogger'")
    const entry = reg.slice(i, reg.indexOf('path:', i + 10))
    ok(entry.includes("aLabel: 'HOP'"),
        'FACE-VERB: the /frogger registry pad declares aLabel HOP — the A face says the game\'s own verb, not faceLayout\'s FIRE default (#12436)')
    ok(!/label:\s*'FIRE'/.test(entry),
        'FACE-VERB: no FIRE face rides the /frogger pad — fire lives nowhere in this game (#12436)')
    const shell = readFileSync('src/games/Frogger/index.jsx', 'utf8')
    ok(/<VirtualControls[^>]*stickWell/.test(shell),
        'STICK-WELL: the shell floors the invisible stick zone on the night board (#12436, #11129/#11301 family)')
}

// ------------------------------------------ off-board death is distinct (#1508) ----
// ART.md feel: going OFF the board must not read as a water splash. deathStyle()
// is the pure decision the renderer + audio branch on, so this is provable in
// plain Node without a browser.
console.log('off-board death is distinct from a water splash')
{
    const off = deathStyle('off')
    const water = deathStyle('water')
    ok(off.kind !== water.kind, 'off-board death does not reuse the water ripple', `${off.kind} vs ${water.kind}`)
    ok(off.color !== water.color, 'off-board death carries its own colour', `${off.color} vs ${water.color}`)
    ok(deathStyle('car').kind === 'squash' && deathStyle('water').kind === 'ripple',
        'car squashes and water rings (regression anchors)')
    const src = readFileSync('src/games/Frogger/index.jsx', 'utf8')
    ok(/deathStyle\(\s*frog\.cause\s*\)/.test(src), 'the death animation consults deathStyle(cause)')
    ok(!/cause === 'time' \? '#ffe14d' : 'rgba\(160,210,255/.test(src), 'no hard-coded blue ring for every death')
}

// ------------------------------------- home-gap death is not water (#9506) ----
// The gap between homes is the grass band: its death must carry its own mark,
// never the water ripple ringing over land (#1508's distinct-death law again).
console.log('home-gap death is distinct from a water splash')
{
    const hg = deathStyle('homegap')
    const water = deathStyle('water')
    ok(hg.kind !== water.kind, 'home-gap death does not reuse the water ripple', `${hg.kind} vs ${water.kind}`)
    ok(hg.color !== water.color, 'home-gap death carries its own colour', `${hg.color} vs ${water.color}`)
    ok(hg.kind !== deathStyle('car').kind && hg.kind !== deathStyle('off').kind
        && hg.kind !== deathStyle('gator').kind, 'home-gap keeps its own kind among all marks', hg.kind)
    const src3 = readFileSync('src/games/Frogger/index.jsx', 'utf8')
    ok(!/rgba\(8,32,56,0\.55\)/.test(src3), 'the invisible smudge shell does not come back (#9506)')
}

// ---------------- the alligator row (#9402 scout, Wikipedia §Gameplay) -------
// "The upper half consists of a river with logs, alligators, and turtles… By
// jumping on swiftly moving logs and the backs of alligators and turtles, the
// player can guide the frog to safety. The player must avoid snakes, otters,
// and the open mouths of alligators." The backs ride like logs; the mouth at
// the head end kills while the jaws are open. Every law below is the shipped
// rule, pinned so it cannot rot into a decorative gator.
console.log('the alligator row (#9402)')
{
    // §Gameplay: the river carries alligators — row 3 of four river lanes.
    ok(RIVER_CFG.length === 4, 'the river keeps four lanes', `${RIVER_CFG.length}`)
    ok(RIVER_CFG[2].kind === 'gator', 'the gator lane sits in the river (row 3)', RIVER_CFG[2].kind)
    ok(RIVER_CFG.filter(l => l.kind === 'gator').length === 1, 'exactly one gator lane')

    // The jaw cycle: open for the LAST GATOR_OPEN ticks of every GATOR_CYCLE,
    // on the lane's own phase — the dt projection matches the lane.t state.
    const gl = makeLane({ ...RIVER_CFG[2], phase: 0 }, seedRng(7))
    let openTicks = 0
    for (let t = 0; t < GATOR_CYCLE; t++) if (jawOpen({ ...gl, t })) openTicks++
    ok(openTicks === GATOR_OPEN, 'the jaws are open exactly GATOR_OPEN ticks per cycle',
        `${openTicks}/${GATOR_CYCLE}`)
    ok(!jawOpen({ ...gl, t: 0 }) && jawOpen({ ...gl, t: GATOR_CYCLE - 1 }),
        'the cycle opens at its end and shuts at its start')
    // The dt projection sees the opening one tick ahead.
    ok(jawOpen({ ...gl, t: GATOR_CYCLE - GATOR_OPEN - 1 }, 1) && !jawOpen({ ...gl, t: GATOR_CYCLE - GATOR_OPEN - 1 }, 0),
        'the dt projection sees the opening one tick ahead')
    ok(!jawOpen({ kind: 'log', t: GATOR_CYCLE - 1 }), 'a log lane never opens jaws')

    // A world with a known gator geometry: first fully-on-board span, jaws set.
    const GATOR_IDX = RIVER_CFG.findIndex(l => l.kind === 'gator')
    const gatorWorld = (open) => {
        const gs = makeRun(31)
        const lane = gs.riverLanes[GATOR_IDX]
        lane.t = open ? GATOR_CYCLE - 10 : 100 // open: mod 230 ≥ 192 · closed: 100 < 192
        const s = spansOf(lane).find(sp => sp.x >= 0 && sp.x + sp.w <= W)
        const m0 = lane.dir > 0 ? s.x + s.w - GATOR_MOUTH : s.x
        return { gs, lane, s, zoneX: m0 + GATOR_MOUTH / 2 }
    }

    // Landing in the OPEN mouth is the jaws' death — not a splash, not a squash.
    {
        const { gs, zoneX } = gatorWorld(true)
        gs.frog.row = RIVER_TOP + GATOR_IDX + 1 // the lane beneath the gators
        gs.frog.x = zoneX
        const r = simHop(gs, 0, -1)
        ok(r && r.kind === 'died' && r.cause === 'gator', 'landing in an open mouth is a gator death',
            r ? `${r.kind}/${r.cause}` : 'null')
        ok(gs.frog.state === 'dying' && gs.frog.cause === 'gator', 'the frog dies on the tick')
    }
    // The CLOSED mouth rides like the rest of the back (§Gameplay: "the backs
    // of alligators" carry the frog).
    {
        const { gs, zoneX } = gatorWorld(false)
        gs.frog.row = RIVER_TOP + GATOR_IDX + 1
        gs.frog.x = zoneX
        const r = simHop(gs, 0, -1)
        ok(r && r.kind === 'hopped' && gs.frog.state === 'alive' && gs.frog.riding === GATOR_IDX,
            'a closed mouth carries the frog (it rides)', r ? r.kind : 'null')
    }
    // The rider the jaws catch: standing IN the zone when the cycle opens kills
    // exactly like landing in it — on the shipped tick, with the lane marching.
    {
        const { gs, lane, zoneX } = gatorWorld(false)
        lane.t = GATOR_CYCLE - GATOR_OPEN - 2 // two ticks from opening
        gs.frog.row = RIVER_TOP + GATOR_IDX
        gs.frog.x = zoneX
        gs.frog.riding = GATOR_IDX
        gs.frog.state = 'alive'
        let died = null
        for (let t = 0; t < 4 && !died; t++) died = tickFrogger(gs).died
        ok(died === 'gator', 'the jaws catch a rider the moment they open', `${died}`)
    }
    // gatorMouthAt is jaw-gated: the same px is water-safe with the jaws shut.
    {
        const { gs, zoneX } = gatorWorld(true)
        ok(gatorMouthAt(gs, RIVER_TOP + GATOR_IDX, zoneX), 'the open mouth covers its zone')
        gs.riverLanes[GATOR_IDX].t = 100
        ok(!gatorMouthAt(gs, RIVER_TOP + GATOR_IDX, zoneX), 'the closed mouth is not the mouth')
        ok(!gatorMouthAt(gs, RIVER_TOP + GATOR_IDX + 2, zoneX), 'the mouth check is row-scoped')
    }

    // #1508's distinct-death law: the jaws' snap is its own mark and sound.
    const snap = deathStyle('gator')
    ok(snap.kind === 'snap', 'the gator death is a snap', snap.kind)
    ok(['squash', 'ripple', 'splat'].every(k => k !== snap.kind),
        'the snap reuses no other death mark')
    const src = readFileSync('src/games/Frogger/index.jsx', 'utf8')
    ok(/st\.kind === 'snap'/.test(src), 'the shell draws the snap')
    ok(/cause === 'gator'/.test(src), 'the shell sounds the gator death')
    ok(/jawOpen/.test(src), 'the shell draws the jaws open/closed from jawOpen')
}

// ---------------- the river's last two names: snakes and otters (#12443) ----
// Wikipedia §Gameplay's river is "logs, turtles, and alligators" — and the
// original's death list adds the snake and the otter. #9402's four-lane law:
// the river stays four lanes, so both hazards HOST on existing lanes (the
// snake sweeps the fast log lane, the otter surfaces on the slow log lane)
// and every seeded phase draw keeps its place in the stream — no fifth lane,
// no disturbed dice order, both host lanes keep their logs so every river row
// stays crossable between hazards.
console.log('snakes and otters in the river (#12443)')
{
    // The four-lane law, held: hazards are host-on-lane, never lane kinds.
    ok(RIVER_CFG.length === 4, 'the river is still four lanes', `${RIVER_CFG.length}`)
    ok(RIVER_CFG.every(c => ['log', 'turtle', 'gator'].includes(c.kind)),
        'no river lane became a hazard kind', RIVER_CFG.map(c => c.kind).join(' '))

    const gs = makeRun(31)
    const snakeLane = RIVER_BOT - RIVER_TOP
    // Snake: a periodic sweep on the fast lane — exactly SNAKE_ACTIVE of every
    // SNAKE_CYCLE ticks, the same peek rhythm the home gator peeks on.
    let strikes = 0
    for (let t = 0; t < SNAKE_CYCLE; t++) {
        gs.riverLanes[snakeLane].t = t
        if (snakeActiveAt(gs)) strikes++
    }
    ok(strikes === SNAKE_ACTIVE, 'the snake strikes exactly one window per cycle',
        `${strikes}/${SNAKE_CYCLE}`)
    // Otter: surfaces on the slow lane on the home gator's peek rhythm.
    let peeks = 0
    for (let t = 0; t < HOME_GATOR_CYCLE; t++) {
        gs.riverLanes[0].t = t
        if (otterOutAt(gs)) peeks++
    }
    ok(peeks === HOME_GATOR_OPEN, 'the otter surfaces exactly one peek per cycle',
        `${peeks}/${HOME_GATOR_CYCLE}`)

    // Sweep geometry: enters at the board edge, clears it by the window's end,
    // SNAKE_SPEED px per tick — the phase derives from the seeded lane.t, so
    // this holds per seed without a single new dice roll.
    gs.riverLanes[snakeLane].t = 0
    ok(snakeXAt(gs) === W, 'the sweep enters at the board edge')
    ok(snakeXAt(gs, SNAKE_ACTIVE) === -SNAKE_LEN, 'the sweep clears the board by the window end')
    ok(Math.abs(snakeXAt(gs) - snakeXAt(gs, 1)) === SNAKE_SPEED, 'the sweep runs SNAKE_SPEED px/tick')

    // Row scope, hazards live (a gated "false" would pass vacuously): the
    // snake only lives on the fast lane, the otter only on the slow one.
    gs.riverLanes[snakeLane].t = 40  // sweep at x=60, body [60,100]
    gs.riverLanes[0].t = 10          // otter out, spot at 130
    ok([RIVER_TOP, RIVER_TOP + 1, RIVER_TOP + 2, MEDIAN_ROW].every(
        r => !snakeZoneAt(gs, r, OTTER_X, 0, 50)), 'the snake zone is row-scoped to the fast lane')
    ok([RIVER_BOT, RIVER_BOT - 1, MEDIAN_ROW, START_ROW].every(
        r => !otterZoneAt(gs, r, OTTER_X, 0, 50)), 'the otter zone is row-scoped to the slow lane')

    // Gating: idle hazard, safe ground — the exit tick is already safe.
    gs.riverLanes[snakeLane].t = SNAKE_ACTIVE
    ok(!snakeZoneAt(gs, RIVER_BOT, 0, 0, 50), 'the snake exit tick is already safe')
    gs.riverLanes[0].t = HOME_GATOR_OPEN
    ok(!otterZoneAt(gs, RIVER_TOP, OTTER_X, 0, 50), 'the hidden otter spot is safe ground')

    // Two margins, one convention (the gator mouth's): lethal at ±2 — a human
    // may still take the risk and ride the edge — seat support refuses the
    // wider ±5, so the planner never aims at an edge it can't take.
    gs.riverLanes[snakeLane].t = 40  // sweep at x=60, body [60,100], lethal [58,102]
    ok(!snakeZoneAt(gs, RIVER_BOT, 56, 0, 2), 'the lethal sweep spares the edge rider')
    ok(!supportAt(gs, RIVER_BOT, 56), 'the seat refuses the sweep edge at the wider margin')
    ok(snakeZoneAt(gs, RIVER_BOT, 64, 0, 2) && !supportAt(gs, RIVER_BOT, 64),
        'the sweep core kills and refuses alike')
    gs.riverLanes[0].t = 10          // otter out, spot 130, lethal (108,152)
    ok(!otterZoneAt(gs, RIVER_TOP, OTTER_X + OTTER_R + 3, 0, 2), 'the lethal spot spares the edge rider')
    ok(!supportAt(gs, RIVER_TOP, OTTER_X + OTTER_R + 3), 'the seat refuses the otter edge at the wider margin')

    // Landings die to the hazard, not the water behind the gap (#3676 honesty).
    gs.riverLanes[snakeLane].t = 40
    gs.frog.row = MEDIAN_ROW; gs.frog.x = 64; gs.frog.state = 'alive'
    let r = simHop(gs, 0, -1)
    ok(r && r.kind === 'died' && r.cause === 'snake', 'hopping into the sweep is the snake', r && r.cause)
    gs.riverLanes[0].t = 10
    gs.frog.row = RIVER_TOP + 1; gs.frog.x = OTTER_X; gs.frog.state = 'alive'
    r = simHop(gs, 0, -1)
    ok(r && r.kind === 'died' && r.cause === 'otter', 'hopping onto the otter is the otter', r && r.cause)

    // The ride drifts the rider in, same as the gator mouth (#9402): the tick
    // event stays honest — the sweep and the spot each name their own death.
    // lane.t is set one tick behind: tickFrogger advances the lanes BEFORE the
    // rider check, so the phase the check sees is setup + 1.
    const g2 = makeRun(31)
    g2.attract = false; g2.freeze = 0
    g2.frog.row = RIVER_BOT; g2.frog.x = 64; g2.frog.riding = snakeLane
    g2.frog.animT = 0; g2.riverLanes[snakeLane].t = 39 // tick 1 → phase 40: sweep [58,102]
    let ev = tickFrogger(g2)
    ok(ev.died === 'snake', 'the drift carries the rider into the sweep — honest snake event', ev.died)
    const g3 = makeRun(31)
    g3.attract = false; g3.freeze = 0
    g3.frog.row = RIVER_TOP; g3.frog.x = 78; g3.frog.riding = 0
    g3.frog.animT = 0; g3.riverLanes[0].t = 186 // the peek lands as the rightward drift arrives
    let cause = null
    for (let i = 0; i < 120 && !cause; i++) {
        const e = tickFrogger(g3)
        if (e.died) cause = e.died
    }
    ok(cause === 'otter', 'the drift carries the rider onto the otter — honest otter event', cause)

    // #1508's distinct-death law: the coil and the chomp wear no other mark.
    const coil = deathStyle('snake')
    const chomp = deathStyle('otter')
    ok(coil.kind === 'coil' && chomp.kind === 'chomp', 'the snake coils, the otter chomps',
        `${coil.kind}/${chomp.kind}`)
    const others = ['car', 'time', 'off', 'gator', 'homegator', 'homegap'].map(deathStyle)
    ok(others.every(s => s.kind !== coil.kind && s.kind !== chomp.kind),
        'the coil and chomp reuse no other death mark')
    ok(!others.some(s => s.color === coil.color) && !others.some(s => s.color === chomp.color),
        'the coil and chomp wear colors no mark has worn')

    // The shell draws both and sounds both — the pixels can't rot away.
    const src = readFileSync('src/games/Frogger/index.jsx', 'utf8')
    ok(/st\.kind === 'coil'/.test(src), 'the shell draws the coil')
    ok(/st\.kind === 'chomp'/.test(src), 'the shell draws the chomp')
    ok(/cause === 'snake'/.test(src), 'the shell sounds the snake death')
    ok(/cause === 'otter'/.test(src), 'the shell sounds the otter death')
    ok(/snakeActiveAt\(gs\)/.test(src) && /otterOutAt\(gs\)/.test(src),
        'the shell draws the hazards from the sim predicates')
}

// ---------------- difficulty eases after level 5 (#3854, Wikipedia §Gameplay) ----
// "the game progresses to the next level with increased difficulty. After five
// levels, the difficulty briefly eases and yet again progressively increases
// after each level." Pre-#3854 the ramp climbed monotonically to 1.8× and
// stayed there — level 6+ never breathed.
console.log('difficulty eases after level 5 (#3854)')
{
    const near = (a, b) => Math.abs(a - b) < 1e-9
    const shipped = [1, 2, 3, 4, 5].map(l => 1 + (l - 1) * 0.12)
    ok(shipped.every((v, i) => near(speedMult(i + 1), v)),
        'levels 1–5 keep the shipped +12% ramp byte-equal',
        [1, 2, 3, 4, 5].map(l => speedMult(l).toFixed(2)).join(' '))
    ok(speedMult(6) < speedMult(5), 'level 6 eases BELOW level 5 (the §Gameplay breath)',
        `${speedMult(5).toFixed(2)} → ${speedMult(6).toFixed(2)}`)
    ok(near(speedMult(6), 1.36), 'the ease is exactly one notch below (1.36)', `${speedMult(6)}`)
    ok([7, 8, 9].every(l => near(speedMult(l), speedMult(l - 1) + 0.12)),
        'the ramp re-climbs +12%/level after the ease')
    ok(near(speedMult(10), 1.8) && near(speedMult(11), 1.8) && near(speedMult(40), 1.8),
        'the 1.8× cap lands after the re-climb (level 10) and holds')
    ok(Array.from({ length: 60 }, (_, i) => 1 + i).every(l => speedMult(l) <= 1.8 + 1e-9),
        'no level escapes the cap')

    // The rule bites the shipped tick, not just the constant: two identical
    // seeded worlds differing only in level — level 6 traffic marches measurably
    // slower than level 5 traffic. min(|d|, cycle-|d|) so mod-wrap can't fake it.
    const march = level => {
        const gs = makeRun(99)
        gs.level = level
        gs.frog.state = 'alive'
        const before = gs.riverLanes.map(l => l.items.map(it => it.x))
        tickFrogger(gs)
        return gs.riverLanes.reduce((s, l, i) => s + l.items.reduce((t, it, j) => {
            const d = Math.abs(it.x - before[i][j])
            return t + Math.min(d, l.cycle - d)
        }, 0), 0)
    }
    ok(march(6) < march(5), 'tick proof: level-6 lanes displace slower than level-5',
        `L5 ${march(5).toFixed(2)} px/tick vs L6 ${march(6).toFixed(2)} px/tick`)
    ok(march(8) > march(6), 'tick proof: the re-climb is real on the tick',
        `L6 ${march(6).toFixed(2)} px/tick vs L8 ${march(8).toFixed(2)} px/tick`)
}

// ------------- 1981 tunes + the carry-off splat (#3703) --------------------
// The opening verse, one-up sting and game-over sting are ORIGINAL note tables
// (never a recording of the cabinet); the harness pins their shape and the
// shell wiring so a silent one-shot can't regress. The carry-off splat is the
// off-board death's own mark — clamped to the bank edge (its x is off-canvas).
console.log('1981 tunes (#3703)')
{
    const TABLES = [
        ['OPENING_VERSE', OPENING_VERSE],
        ['ONE_UP_STING', ONE_UP_STING],
        ['GAME_OVER_STING', GAME_OVER_STING],
    ]
    for (const [name, table] of TABLES) {
        ok(table.length >= 4, `${name}: at least four notes`, `${table.length}`)
        ok(table.every(e => isFinite(freqOf(e.midi)) && e.midi >= 36 && e.midi <= 96 && e.dur > 0 && e.at >= 0 && e.vol > 0 && e.vol <= 0.2),
            `${name}: every note is valid and within the cabinet's loud band`)
        ok(table.every((e, i) => i === 0 || e.at > table[i - 1].at),
            `${name}: notes are ascending in time`)
    }
    ok(OPENING_VERSE.every((e, i) => i === 0 || e.midi > OPENING_VERSE[i - 1].midi),
        'the opening verse climbs')
    ok(ONE_UP_STING.every((e, i) => i === 0 || e.midi > ONE_UP_STING[i - 1].midi),
        'the one-up sting climbs')
    ok(ONE_UP_STING.slice(0, 4).every(e => e.dur <= 0.06),
        'the one-up sting is fast (four notes <= 60 ms)')
    ok(GAME_OVER_STING.every((e, i) => i === 0 || e.midi < GAME_OVER_STING[i - 1].midi),
        'the game-over sting descends')
    ok(JSON.stringify(OPENING_VERSE) !== JSON.stringify(ONE_UP_STING) &&
        JSON.stringify(OPENING_VERSE) !== JSON.stringify(GAME_OVER_STING) &&
        JSON.stringify(ONE_UP_STING) !== JSON.stringify(GAME_OVER_STING),
        'the three tunes are three distinct figures')

    // Shell wiring: the verse plays at game start, the defeat sting on game
    // over, once per run, and the one-up sting from the same table.
    const srcT = readFileSync('src/games/Frogger/index.jsx', 'utf8')
    ok(/const playOpeningVerse \= \(\) => playTune\(OPENING_VERSE\)/.test(srcT) &&
        /playOpeningVerse\(\)/.test(srcT), 'the shell plays the opening verse')
    ok(/const playGameOver \= \(\) => playTune\(GAME_OVER_STING\)/.test(srcT) &&
        /playGameOver\(\)/.test(srcT), 'the shell plays the game-over sting')
    ok(/const playOneUp \= \(\) => playTune\(ONE_UP_STING\)/.test(srcT),
        'the shell plays the one-up sting from the 1981 table')
    ok(/if \(!gameOverShown\) \{ gameOverShown = true; playGameOver\(\) \}/.test(srcT),
        'the defeat sting fires once per run')

    // The carry-off splat: a pure clamp so the splat lands at the shoreline.
    ok(bankEdgeX(-100) === SPLAT_BANK_PAD, 'an off-left splat is clamped to the left bank pad', `${bankEdgeX(-100)}`)
    ok(bankEdgeX(W + 100) === W - SPLAT_BANK_PAD, 'an off-right splat is clamped to the right bank pad', `${bankEdgeX(W + 100)}`)
    ok(bankEdgeX(120) === 120, 'an on-board splat stays where the frog was', `${bankEdgeX(120)}`)
    ok(isFinite(SPLAT_BANK_PAD) && SPLAT_BANK_PAD > 0 && SPLAT_BANK_PAD < CELL && CELL > 0,
        'the bank pad is a small shoreline inset')
    ok(/bankEdgeX\(frog\.x\)/.test(srcT), 'the carry-off splat draws clamped to the bank edge')
}

// -------------------------- the home gator (#12285 scout, Wikipedia §Gameplay) ----
// The five homes "sometimes contain bonus insects or deadly alligators", and the
// death list counts "jumping into a home already occupied by a frog or
// alligator". One home per level hosts a gator that peeks out on a seeded cycle
// — the same jaw machinery as the river row (#9402): while it is out the home
// is deadly AND reads as deadly; retracted, the door is open. A flat-deadly
// home would make the level unclearable (§Gameplay: "at least one is always
// open"), so the peek window is the faithful reading. Pinned so the rule cannot
// rot into decoration or into a door the seat cannot use.
console.log('the home gator (#12285)')
{
    // Exactly one gator home per level, never sharing the fly's house, phase
    // seeded inside the cycle, dice drawn from the seeded stream.
    for (const seed of [1776, 42, 7, 4242]) {
        const gs = makeRun(seed)
        const gi = gs.houses.findIndex(h => h.gator)
        const fi = gs.houses.findIndex(h => h.fly)
        ok(gs.houses.filter(h => h.gator).length === 1, `seed ${seed}: exactly one gator home`,
            `${gs.houses.filter(h => h.gator).length}`)
        ok(gi >= 0 && gi !== fi, `seed ${seed}: the gator never shares the fly's home`, `gator ${gi} fly ${fi}`)
        ok(gs.houses[gi].gatorT >= 0 && gs.houses[gi].gatorT < HOME_GATOR_CYCLE,
            `seed ${seed}: the peek phase is seeded inside the cycle`, `${gs.houses[gi].gatorT}`)
    }
    const simSrc = readFileSync('src/games/Frogger/sim.js', 'utf8')
    ok(/const gatorIdx = \(flyIdx \+ 1 \+ Math\.floor\(gs\.rand\(\)/.test(simSrc),
        "the gator's dice draw from the seeded stream (the b25 law)")

    // The cycle is analytic in (tick + phase), like the river row's jaws (#9402):
    // out for the first HOME_GATOR_OPEN ticks of every HOME_GATOR_CYCLE. The
    // window starts at (-phase) mod CYCLE — homeGatorOutAt adds the phase
    // itself, so the test projects the window in absolute-tick space.
    const gs = makeRun(1776)
    const gi = gs.houses.findIndex(h => h.gator)
    const ph = gs.houses[gi].gatorT
    const t0 = ((-ph % HOME_GATOR_CYCLE) + HOME_GATOR_CYCLE) % HOME_GATOR_CYCLE
    ok(homeGatorOutAt(gs, gi, t0) && homeGatorOutAt(gs, gi, t0 + HOME_GATOR_OPEN - 1),
        'the gator is out through its whole window')
    ok(!homeGatorOutAt(gs, gi, t0 + HOME_GATOR_OPEN) && !homeGatorOutAt(gs, gi, t0 + HOME_GATOR_CYCLE - 1),
        'retracted from the window edge to the next cycle')
    ok(homeGatorOutAt(gs, gi, t0 + HOME_GATOR_CYCLE), 'the window repeats every cycle')
    ok(!gs.houses.some((_, i) => i !== gi && homeGatorOutAt(gs, i, 1234)),
        'the other four homes never show a gator')
    ok(homeGatorOut(gs, gi) === homeGatorOutAt(gs, gi, gs.tickN), 'homeGatorOut reads the live tick')

    // Landing on the peeking gator is its OWN death — not the filled-home bonk
    // ('wall'), not the river jaws' snap, never 'home' (#1508's law).
    {
        const g = makeRun(4242)
        g.houses.forEach(h => { h.gator = false })
        g.houses[2].gator = true; g.houses[2].gatorT = 0 // out for ticks 0..47
        g.frog.row = 1; g.frog.x = 6 * CELL + CELL / 2; g.frog.bestRow = 1
        const r = simHop(g, 0, -1)
        ok(r && r.kind === 'died' && r.cause === 'homegator', 'landing on the peeking gator is its own death',
            r ? `${r.kind}/${r.cause}` : 'null')
        ok(g.frog.state === 'dying' && g.frog.cause === 'homegator', 'the frog dies on the tick')
    }
    // Retracted, the SAME door is open: the hop lands home like any other.
    {
        const g = makeRun(4242)
        g.houses.forEach(h => { h.gator = false })
        g.houses[2].gator = true; g.houses[2].gatorT = HOME_GATOR_OPEN // retracted at tick 0+
        g.frog.row = 1; g.frog.x = 6 * CELL + CELL / 2; g.frog.bestRow = 1
        const r = simHop(g, 0, -1)
        ok(r && r.kind === 'home', 'the retracted door is enterable', r ? r.kind : 'null')
        ok(g.houses[2].filled, 'the delivered home fills')
    }

    // #1508's distinct-death law: the lunge is its own mark and sound.
    const lg = deathStyle('homegator')
    ok(lg.kind === 'lunge', 'the home gator death is a lunge', lg.kind)
    ok(['squash', 'ripple', 'splat', 'snap', 'hole'].every(k => k !== lg.kind),
        'the lunge reuses no other death mark')
    const src = readFileSync('src/games/Frogger/index.jsx', 'utf8')
    ok(/st\.kind === 'lunge'/.test(src), 'the shell draws the lunge')
    ok(/homeGatorOut\(gs, i\)/.test(src), 'the shell draws the peeking gator over its door')
    ok(/cause === 'homegator'/.test(src), 'the shell sounds the home gator death')
    ok(/&& !homeGatorOut\(gs, houseAt\(frog\.x\)\)/.test(simSrc),
        'the attract demo honors the gator rule (the fwd clause)')
    ok(/!homeGatorOutAt\(gs, hi, gs\.tickN \+ dt\)/.test(simSrc),
        'the seat rollout denies the peeking gator (the continuation clause)')

    // The seat never lands where the lunge waits: with the gator out over the
    // door in reach, the rollout must deny the home hop — the 1e6+horizon
    // earliness would otherwise take it every time (the certified sweep's law).
    {
        const g = makeRun(4242)
        g.houses.forEach(h => { h.gator = false })
        g.houses[2].gator = true; g.houses[2].gatorT = 0 // out for ticks 0..47
        g.frog.row = 1; g.frog.x = 6 * CELL + CELL / 2; g.frog.bestRow = 1
        const mv = watchStep(g)
        ok(!(mv && mv.dx === 0 && mv.dy === -1), "the seat denies the peeking gator's door",
            mv ? `${mv.dx},${mv.dy}` : 'null')
        const ev = tickFrogger(g, mv)
        ok(ev.died !== 'homegator', 'the seated tick never lands the lunge', `${ev.died}`)
    }
    // The attract demo keeps the seat's law too (seed 1776: the gator's column
    // has a float under it at tick 0, so the up-hop is otherwise live).
    {
        const g = makeRun(1776)
        const gIdx = g.houses.findIndex(h => h.gator)
        const cx = HOUSE_COLS[gIdx] * CELL + CELL / 2
        g.frog.row = 1; g.frog.x = cx; g.frog.bestRow = 1
        g.houses[gIdx].gatorT = 0 // out
        demoStep(g)
        ok(!(g.frog.row === HOME_ROW && houseAt(g.frog.x) === gIdx),
            "the demo never hops into the peeking gator's door", `row ${g.frog.row} x ${g.frog.x}`)
        // Control: retracted, the same setup hops up — the test is live.
        const g2 = makeRun(1776)
        g2.frog.row = 1; g2.frog.x = cx; g2.frog.bestRow = 1
        g2.houses[gIdx].gatorT = HOME_GATOR_OPEN // retracted
        demoStep(g2)
        ok(g2.frog.row === HOME_ROW, 'control: the retracted door takes the demo hop', `row ${g2.frog.row}`)
    }
}

// --------------------------------- watch driver: crossings on the shipped tick ----
// #1637 batch 25: the seat's brain (sim.js watchStep) proven against the SAME
// tick the browser runs. Reactive, rand-free, and honest at the edges.
console.log('watch driver: crossings proven on the shipped tick (#1637 b25)')
{
    const SEEDS = [...Array(40)].map((_, k) => 1000 + k * 97)
    const runSeed = seed => {
        const gs = makeRun(seed)
        gs.watching = true
        let h = 0, d = 0, c = 0
        for (let t = 0; t < 7200; t++) {
            const ev = tickFrogger(gs)
            h += ev.home
            if (ev.died) d++
            if (ev.level) c++
        }
        return { h, d, c, score: gs.score, lives: gs.lives, level: gs.level }
    }
    let homes = 0, clean = 0, clears = 0, det = 0, minH = Infinity
    for (const s of SEEDS) {
        const a = runSeed(s), b = runSeed(s)
        if (JSON.stringify(a) === JSON.stringify(b)) det++
        homes += a.h
        clean += a.d === 0 ? 1 : 0
        if (a.c > 0) clears++
        minH = Math.min(minH, a.h)
    }
    ok(det === 40, 'driver: 40/40 seeds replay byte-equal (watchStep draws no rand)')
    ok(clears === 40, 'driver: every seed banks at least one full level in 120 s', `${clears}/40`)
    ok(clean >= 38, 'driver: zero-death runs on ≥38 seeds (#2869 measured 40/40 since the away-lane generalization; was 36 — 2 lives of margin)', `${clean}/40`)
    ok(minH >= 20, 'driver: ≥20 homes landed on every seed', `min ${minH}`)
    ok(homes >= 1800, 'driver: ≥1800 homes across the 40-seed sweep', `${homes}`)
    const gsA = makeRun(4242, { attract: true })
    ok(watchStep(gsA) === null, 'driver: silent while attract holds the pad')
    const gsO = makeRun(4242)
    gsO.over = true
    ok(watchStep(gsO) === null, 'driver: silent at game over (watch never lingers)')
}

// #2869: every pin above is an OUTCOME over 120 s — clears, homes, deaths — and a
// ~2000-tick zigzag/park stall still cleared the bars (that is how seeds 103/3910
// hid until a nightly rolled one). Pin the metric directly: across the certified
// family plus every known stall seed (pre-fix 2940/3134/3910; loop-break-era
// 1970/3328/3425; cross-repo 103/1679/4492), NO home-to-home gap may reach
// 1800 ticks (the 30 s watchcheck leg budget). Pure sim, deterministic, no browser.
{
    const STALL = 1800
    const SEEDS = [...new Set([...[...Array(40)].map((_, k) => 1000 + k * 97),
        103, 3910, 1679, 1970, 3328, 3425, 2940, 3134, 4492])]
    let maxGap = 0, worst = -1, done = false, homes = 0, deaths = 0
    for (const seed of SEEDS) {
        const gs = makeRun(seed)
        gs.watching = true
        let gap = 0
        for (let t = 0; t < 7200 && !gs.over && !done; t++) {
            const ev = tickFrogger(gs)
            gap = ev.home ? 0 : gap + 1
            homes += ev.home
            if (ev.died) deaths++
            if (gap >= STALL) { maxGap = gap; worst = seed; done = true; break }
            if (gap > maxGap) { maxGap = gap; worst = seed }
        }
    }
    ok(!done, `gapsweep: no stalled 30 s window across ${SEEDS.length} seeds`, `seed ${worst} gap ${maxGap}`)
    ok(homes >= 2750, 'gapsweep: ≥2750 homes on the sweep (#2869 measured 2926; #12285 remeasured 2796 — the home gator keeps one house out of rotation while it peeks)', `${homes}`)
    ok(deaths === 0, 'gapsweep: zero deaths across the sweep (#2869 measured)', `${deaths}`)
}

// #601 main-fix (nightly 44914600702): watchcheck's frogger pilot rides a PINNED
// seed (?seed=1776) because ~1 in 60 roll seeds lose a life and then zigzag the
// middle river lanes without banking a home inside the leg's 30 s lily-pad window
// (#2869 owns the planner zigzag). This pin replays the leg ITSELF against the
// shipped tick — seat at Space+400 ms, the 8 s advance probe, the 30 s home wait
// (with margin), handback, re-seat, the 8 s resume — so a sim tweak that drifts
// the pinned route goes red HERE, deterministically, before the nightly lottery
// re-opens. Also pins the pin: the pilot URL must carry the seed.
{
    const wcSrc = readFileSync('scripts/watchcheck.mjs', 'utf8')
    ok(/id: 'frogger', url: `\$\{BASE\}\/frogger\?seed=1776`/.test(wcSrc),
        'watchcheck frogger pilot carries the certified seed pin')
    const HOME_WAIT = 1800 // 30 s world ticks, the leg's browser wait
    const gs = makeRun(1776)
    let t = 0, died = 0, homeTick = -1
    for (; t < 24; t++) tickFrogger(gs) // Space, 400 ms, then Y seats
    gs.watching = true
    for (; t < 504; t++) { const e = tickFrogger(gs); if (e.died) died++ }
    ok(gs.score > 0 || gs.houses.some(h => h.filled), 'pin: advance probe sees progress at +8 s', `score ${gs.score}`)
    for (; t < 504 + HOME_WAIT; t++) {
        const e = tickFrogger(gs); if (e.died) died++
        if (gs.frog.state === 'home') { homeTick = t - 504; break }
    }
    ok(homeTick >= 0 && homeTick < HOME_WAIT / 2, 'pin: first home banks inside half the browser window', `tick ${homeTick}/${HOME_WAIT}`)
    gs.watching = false // ArrowUp takeover
    tickFrogger(gs)
    gs.watching = true // KeyY re-seat
    const cScore = gs.score
    for (let k = 0; k < 480 && !gs.over; k++) { const e = tickFrogger(gs); if (e.died) died++ }
    ok(!gs.over && (gs.score > cScore || gs.houses.some(h => h.filled)), 'pin: resume climbs after re-seat', `score ${cScore} -> ${gs.score}`)
    ok(died === 0 && gs.lives === 3, 'pin: leg is zero-death (no life lottery in the browser leg)', `deaths ${died}`)
}

// --------------- #3676 gap 0: alternating 2P + row-entry tell + time bonus ----
// Wikipedia §Gameplay: "two players alternating turns"; §Scoring: "Ten points
// are awarded per each unused ½ second of time." All three laws are pure sim
// and provable in Node against the shipped tick — like the rest of this file,
// no browser needed.
console.log('duel & tell (#3676): alternating 2P, row-entry pause, time bonus')
{
    const kill = gs => { gs.frog.state = 'dying'; gs.frog.cause = 'car'; gs.frog.deadT = 1; return tickFrogger(gs) }

    const g1 = makeRun(4242)
    ok(g1.players === 1 && g1.player === 1 && g1.winner === 0 && g1.freeze === 0,
        '1P run: duel fields inert')

    ok(timeBonus({ timeLeft: TIME_LIMIT }) === 600 && timeBonus({ timeLeft: 900 }) === 300 &&
        timeBonus({ timeLeft: 29 }) === 0,
        'time bonus = ten points per unused ½ second', `${timeBonus({ timeLeft: 900 })}`)

    // Home pays the bonus from the clock AT ARRIVAL, then resets it. Sit the
    // frog right above the centre house — deterministic, no traffic involved.
    const g2 = makeRun(4242)
    g2.frog.row = 1; g2.frog.x = 6 * CELL + CELL / 2; g2.frog.bestRow = 1
    g2.timeLeft = 900
    const flyWas = g2.houses[2].fly
    const s2 = g2.score
    const ev2 = tickFrogger(g2, { dx: 0, dy: -1 })
    ok(ev2.home === 1 && ev2.bonus === 300, 'home pays 300 bonus with 15 s left', `bonus ${ev2.bonus}`)
    ok(g2.score - s2 === 360 + (flyWas ? 200 : 0),
        'home totals 10 forward + 50 home + 300 bonus (+200 when the fly was there)', `delta ${g2.score - s2}`)
    ok(g2.timeLeft === TIME_LIMIT, 'the clock resets after the home entry')

    // Row-entry tell — a surviving hop onto road row 10 stops the field, the
    // clock holds with it, and the hold lasts ROW_FREEZE ticks. Road rows score
    // on clearance, so scan the seeded lane for an honest standing spot; the
    // whole probe stays deterministic (fixed seed, no rand in the scan).
    const probe = cx => {
        const t = makeRun(4242)
        t.frog.row = START_ROW; t.frog.x = cx; t.frog.prevX = cx; t.frog.bestRow = START_ROW
        const e1 = tickFrogger(t, { dx: 0, dy: -1 })
        if (e1.enter !== ROAD_BOT || t.freeze <= 0 || t.frog.state !== 'alive') return null
        const lanesBefore = JSON.stringify(Object.values(t.roadLanes).map(l => l.items.map(i => i.x)))
        const timeBefore = t.timeLeft
        const eF = tickFrogger(t)
        const heldLanes = eF.frozen && JSON.stringify(Object.values(t.roadLanes).map(l => l.items.map(i => i.x))) === lanesBefore
        const heldClock = t.timeLeft === timeBefore
        let hold = 1
        while (t.freeze > 0 && hold < 60) { tickFrogger(t); hold++ }
        tickFrogger(t, { dx: 0, dy: 1 }) // back down to the start strip
        const e2 = tickFrogger(t, { dx: 0, dy: -1 }) // re-enter the SAME row
        return { e1, heldLanes, heldClock, hold, reEnter: !!e2.enter, alive: t.frog.state === 'alive' }
    }
    let T = null
    for (let cx = CELL; cx <= 260 - CELL && !T; cx++) {
        const p = probe(cx)
        if (p && p.heldLanes && p.heldClock && p.hold === ROW_FREEZE && !p.reEnter && p.alive) T = p
    }
    ok(T !== null, 'row-entry tell: new row pauses field+clock for ROW_FREEZE ticks; re-entry is silent',
        T ? '' : 'no standing spot held the whole tell')
    ok(T && T.e1.enter === ROAD_BOT, 'the tell event carries the entered row', `row ${T && T.e1.enter}`)

    // Alternating 2P: P1 until out, P2 takes the SAME board with fresh frogs.
    const g4 = makeRun(4242, { players: 2 })
    g4.houses[0].filled = true
    const handoffs = []
    for (let i = 0; i < 3; i++) handoffs.push(kill(g4).handoff)
    ok(handoffs.join() === '0,0,2', 'P1 is out at the third death — the handoff event is only there', handoffs.join())
    ok(g4.player === 2 && g4.lives === 3 && g4.timeLeft === TIME_LIMIT && g4.banner > 0,
        'P2 takes the seat: three frogs, full clock, PLAYER 2 banner')
    ok(g4.houses[0].filled && g4.frog.row === START_ROW && g4.frog.state === 'alive',
        'the board persists across the handoff — filled homes stay filled')
    g4.scores[0] = 500
    let verdict = null
    for (let i = 0; i < 3 && !verdict; i++) { const e = kill(g4); if (e.over) verdict = e }
    ok(verdict && verdict.winner === 1, 'when P2 is also out the duel ends — higher score wins', `winner ${verdict && verdict.winner}`)

    const g5 = makeRun(4242, { players: 2 }); g5.scores = [40, 90]; g5.player = 2; g5.lives = 1
    ok(kill(g5).winner === 2, 'the second seat can win it too')
    const g6 = makeRun(4242, { players: 2 }); g6.scores = [77, 77]; g6.player = 2; g6.lives = 1
    ok(kill(g6).winner === 0, 'tied scores draw')
    const g7 = makeRun(4242)
    let over7 = false
    for (let i = 0; i < 3; i++) over7 = kill(g7).over || over7
    ok(over7 && g7.player === 1, '1P never hands off — the third death is simply GAME OVER')

    // Event honesty: a filled nest is a WALL — it must not fire the home jingle.
    const g8 = makeRun(4242)
    g8.houses[2].filled = true
    g8.frog.row = 1; g8.frog.x = 6 * CELL + CELL / 2; g8.frog.bestRow = 1
    const ev8 = tickFrogger(g8, { dx: 0, dy: -1 })
    ok(ev8.died === 'wall' && ev8.home === 0, 'a filled nest reports died, not home', `died ${ev8.died} home ${ev8.home}`)

    // #9506 — a gap between homes is not water: the hop event must say homegap.
    const g8b = makeRun(4242)
    g8b.frog.row = 1; g8b.frog.x = 3 * CELL + CELL / 2; g8b.frog.bestRow = 1
    const ev8b = tickFrogger(g8b, { dx: 0, dy: -1 })
    ok(ev8b.died === 'homegap' && ev8b.home === 0, 'a home-row gap reports homegap, not water', `died ${ev8b.died}`)

    // The tell is a human-seat law: the watch planner's dt arithmetic stays
    // exact (certified pins #2869/#1776 cannot desync), and the attract demo
    // still shows the pause to whoever walks up.
    const g9 = makeRun(1776)
    g9.watching = true
    let sawFrozen = 0, sawEnter = 0
    for (let t = 0; t < 1200; t++) { const e = tickFrogger(g9); if (e.frozen) sawFrozen++; if (e.enter) sawEnter++ }
    ok(sawFrozen === 0 && sawEnter === 0 && g9.tickN === 1200,
        'the seated watch never pauses mid-crossing (the b25 dt law stays exact)', `frozen ${sawFrozen}`)
    const g10 = makeRun(1776, { attract: true })
    let attractTell = false
    for (let t = 0; t < 3000 && !attractTell; t++) attractTell = tickFrogger(g10).frozen
    ok(attractTell, 'the attract demo shows the row-entry pause')

    // Shell pins: the entry key, the sounds, the verdict text, QA visibility.
    const src2 = readFileSync('src/games/Frogger/index.jsx', 'utf8')
    ok(/startGame\(e\.code === 'Digit2' \? 2 : 1\)/.test(src2), '`2` opens the duel at attract and game over')
    ok(/ev\.handoff/.test(src2) && /ev\.enter/.test(src2) && /ev\.bonus/.test(src2),
        'the shell sounds the handoff, the entry bleep and the bonus triad')
    ok(/PLAYER \$\{gs\.player\}/.test(src2) && /WINS/.test(src2),
        'the banner names the seat and the verdict names the winner')
    ok(/players: gs\.players/.test(src2), 'the QA state carries the duel fields')
}

// ---------------------------------------- lady frog + bonus frog (#3692) ----
// §Scoring: "A single bonus frog is given at 20,000 points"; 99,990 is the
// cabinet ceiling — passing it "rolls over", only the last five digits are
// kept. §Gameplay: the lady frog is "sometimes on a log"; delivering her home
// scores 200. Her dice are seeded and rolled AFTER the fly's, so a seed's
// pre-#3692 traffic (lane phases + fly house) stays byte-identical.
console.log('lady frog + bonus frog + rollover (#3692)')
{
    const g = makeRun(99)
    addScore(g, ONE_UP_AT)
    ok(g.lives === 4 && g.oneUp, 'bonus frog at 20,000 (§Scoring)', `lives ${g.lives}`)
    addScore(g, ONE_UP_AT)
    ok(g.lives === 4, 'a SINGLE bonus frog — no second life at 40,000', `lives ${g.lives}`)
    g.scores[0] = 99990
    addScore(g, 50)
    ok(g.score === 40, 'rollover keeps the last five digits (§Scoring)', `${g.score}`)

    // "Sometimes": seeded sweep shows her on some worlds, not all — always on
    // a log, never on the diving turtles.
    let ladies = 0, badLane = 0
    for (let s = 1; s <= 40; s++) {
        const w = makeRun(s * 77)
        if (w.lady) { ladies++; if (RIVER_CFG[w.lady.lane].kind !== 'log') badLane++ }
    }
    ok(ladies > 0 && ladies < 40, 'the lady frog appears on some worlds and not others (§Gameplay)', `${ladies}/40`)
    ok(badLane === 0, 'she rides logs only', `${badLane} on turtles`)
    const simSrc = readFileSync('src/games/Frogger/sim.js', 'utf8')
    ok(simSrc.indexOf('gs.lady = { lane') > simSrc.indexOf('const flyIdx'),
        'the lady dice roll after the fly roll — per-seed traffic stays byte-stable')

    // Ride her home: pickup standing on her log, +200 at the nest, and she
    // leaves the river.
    const g2 = makeRun(5150)
    const spans0 = spansOf(g2.riverLanes[0])
    const vi = spans0.findIndex(s => s.x + s.w / 2 > 2 * CELL && s.x + s.w / 2 < (CELL * 13) - 2 * CELL)
    g2.lady = { lane: 0, idx: vi }
    g2.frog.row = RIVER_TOP
    g2.frog.x = spans0[vi].x + spans0[vi].w / 2
    g2.frog.riding = 0
    let picked = false
    for (let t = 0; t < 4 && !picked; t++) picked = tickFrogger(g2).ladyPick
    ok(picked && g2.frog.lady, 'standing on her log takes her along (pickup event)', `carry ${g2.frog.lady}`)
    const before = g2.score
    const hi = g2.houses.findIndex(h => !h.filled)
    g2.frog.row = RIVER_TOP
    g2.frog.x = HOUSE_COLS[hi] * CELL + CELL / 2
    const evD = tickFrogger(g2, { dx: 0, dy: -1 })
    ok(evD.home === 1 && evD.lady, 'delivering her home fires its own event', JSON.stringify({ home: evD.home, lady: evD.lady }))
    ok(g2.score - before >= LADY_BONUS + 50, 'the nest pays +200 for the lady (§Scoring)', `+${g2.score - before}`)
    ok(g2.lady === null, 'delivered — she leaves the river for the rest of the level')

    // A drowned carrier loses her; she herself waits on her log.
    const g3 = makeRun(5150)
    g3.lady = { lane: 0, idx: vi }
    g3.frog.row = RIVER_TOP
    g3.frog.x = spansOf(g3.riverLanes[0])[vi].x + spansOf(g3.riverLanes[0])[vi].w / 2
    g3.frog.riding = 0
    for (let t = 0; t < 4 && !g3.frog.lady; t++) tickFrogger(g3)
    die(g3, 'water')
    for (let t = 0; t < 60; t++) tickFrogger(g3)
    ok(g3.frog.state === 'alive' && !g3.frog.lady && !!g3.lady,
        'a drowned carrier loses her; she waits on her log', JSON.stringify({ carry: g3.frog.lady, lady: !!g3.lady }))

    // Shell pins: the sounds and the five-digit HUD exist in the shell.
    const src3 = readFileSync('src/games/Frogger/index.jsx', 'utf8')
    ok(/ev\.ladyPick/.test(src3) && /playOneUp\(\)/.test(src3),
        'the shell sounds the pickup chirp and the one-up jingle')
    ok(/SCORE_WRAP/.test(src3) && /padStart\(5, '0'\)/.test(src3),
        'the HUD pads the score to five digits (the rollover is visible)')

    // #3703 — duel seat identity: each seat row carries its own color and a
    // mini-frog icon, the incoming seat blinks with the banner cadence, and
    // the banner band carries both totals. Source-text pins (the pixels are
    // eyeballed in the shot leg ~above). The 1P HUD stays byte-identical.
    ok(/SEAT_COL = \['#ffe14d', '#4fc3f7'\]/.test(src3)
        && /SEAT_SHADE = \['#a67c1a', '#2b7ca6'\]/.test(src3)
        && /drawFrog\(11, icY, 0\.55, SEAT_COL/.test(src3),
        'the duel rows draw seat-colored mini-frogs, one per seat')
    ok(/const blinkOn = gs\.banner > 0 && Math\.floor\(gs\.banner \/ 20\) % 2 === 0/.test(src3)
        && /const bright = active && \(gs\.banner === 0 || blinkOn\)/.test(src3),
        'the incoming seat row blinks with the banner cadence')
    ok(/rgba\(0,0,0,0\.75\)/.test(src3)
        && /P1 \$\{pad5\(gs\.scores\[0\]\)\}\s+P2 \$\{pad5\(gs\.scores\[1\]\)\}/.test(src3)
        && /fillRect\(0, bannerY - 21, W, 2\)/.test(src3),
        'the banner band carries both totals, with amber rails')
}

if (process.argv.includes('--mutate')) {
    console.log('mutants (each MUST die)')
    const F = 'src/games/Frogger/attract.js'
    const MUTANTS = [
        ['human start ignores ?seed (pin removed)',
            `seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)`,
            `seed = Math.floor(Math.random() * 1000000)`,
            'src/games/Frogger/index.jsx'],
        ['the bonus fly house leaves the seeded stream',
            `const flyIdx = Math.floor(gs.rand() * gs.houses.length)`,
            `const flyIdx = Math.floor(Math.random() * gs.houses.length)`,
            'src/games/Frogger/sim.js'],
        // #6564 re-derived the four attract anchors onto the line() API — the
        // glyph-font pass replaced the fillText object literals, and each plant
        // below trips exactly the audit its name pins (stacked / clipped /
        // overHud / overPill at both 260x266 and 400x410).
        ['attract stacks a second message',
            `        line(msg, 0.4, 2, '#ffffff'),`,
            `        line(msg, 0.4, 2, '#ffffff'),
        line('HOP ON LOGS', 0.48, 2, '#8f8f8f'),`],
        ['attract message never cycles',
            `cycleAttract(tick, INFO_MSGS, HOLD)`,
            `INFO_MSGS[0]`],
        ['a line clips the frame edge',
            `export const estWidth = (l) => (l.text.length * CHAR_W - 1) * l.scale`,
            `export const estWidth = (l) => (l.text.length * CHAR_W - 1) * l.scale * 4`],
        ['text creeps up over the HUD',
            `        line('FROGGER', 0.16, 4, '#5adb5a'),`,
            `        line('FROGGER', -0.2, 4, '#5adb5a'),`],
        ['the prompt drops into the WATCH-pill band (#3436)',
            `        line(PRESS, 0.52, 2, '#ffe14d', true),`,
            `        line(PRESS, 0.70, 2, '#ffe14d', true),`],
        ['the press prompt never blinks',
            `!l.blink || Math.floor(tick / 24) % 2 === 0`,
            `true`],
        ['no dim behind the attract text',
            `export const DIM = 'rgba(0,0,0,0.55)'`,
            `export const DIM = 'rgba(0,0,0,0)'`],
        ['off-board death collapses to the water ripple (#1508 regression)',
            `    if (cause === 'off') return { kind: 'splat', color: '#ff7a5c' }`,
            `    if (cause === 'off') return { kind: 'ripple', color: 'rgba(160,210,255,0.9)' }`,
            'src/games/Frogger/sim.js'],
        ['the death animation ignores deathStyle',
            `const st = deathStyle(frog.cause)`,
            `const st = { kind: 'ripple', color: 'rgba(160,210,255,0.9)' }`,
            'src/games/Frogger/index.jsx'],
        // b25 driver mutants — each breaks a swept floor, none can hide.
        ['the watch driver is muted (hold forever)',
            `    let best = null
    let bestV = -Infinity
    for (const [dx, dy] of CANDIDATES) {`,
            `    let best = null
    let bestV = -Infinity
    for (const [dx, dy] of []) {`,
            'src/games/Frogger/sim.js'],
        ['home lands without the earliness bonus (procrastination bug #b25)',
            `        if (hi >= 0 && !gs.houses[hi].filled && !homeGatorOut(gs, hi)) return { ok: true, value: 1e6 + WATCH_HORIZON }`,
            `        if (hi >= 0 && !gs.houses[hi].filled && !homeGatorOut(gs, hi)) return { ok: true, value: 1e6 }`,
            'src/games/Frogger/sim.js'],
        ['row 1 never shuffles back for houses behind',
            `            const houseBehind = ridesAway(gs, row, x) // #2869: was row-1/columns-left only`,
            `            const houseBehind = false`,
            'src/games/Frogger/sim.js'],
        // #2869 — the two stall cures, each pinned by the gap-ceiling block above.
        ['the position-loop break is blind (zigzag stall returns, #2869)',
            `        for (const b of noGo) if (b.row === r && Math.abs(xx - b.x) <= LOOP_TOL) return true`,
            `        for (const b of noGo) if (false && b.row === r && Math.abs(xx - b.x) <= LOOP_TOL) return true`,
            'src/games/Frogger/sim.js'],
        ['away-lane descent trigger narrowed back to row 1/columns-left (park-loop stall returns, #2869)',
            `            const houseBehind = ridesAway(gs, row, x) // #2869: was row-1/columns-left only`,
            `            const houseBehind = row === RIVER_TOP && openSide(gs, x) === -1`,
            'src/games/Frogger/sim.js'],
        // #3703 — tunes + carry-off splat mutants, each pinned by the block above.
        ['the opening verse never plays',
            `            playOpeningVerse() // the run begins — the opening verse, not a blip`,
            `            // (verse removed)`,
            'src/games/Frogger/index.jsx'],
        ['the defeat sting replays every frame',
            `                if (!gameOverShown) { gameOverShown = true; playGameOver() }`,
            `                gameOverShown = true; playGameOver()`,
            'src/games/Frogger/index.jsx'],
        ['the one-up sting stops climbing',
            `    { midi: 67, dur: 0.05, at: 0.10, vol: 0.10 },`,
            `    { midi: 62, dur: 0.05, at: 0.10, vol: 0.10 },`,
            'src/games/Frogger/tunes.js'],
        ['the carry-off splat draws off-canvas',
            `                    const sx = bankEdgeX(frog.x)`,
            `                    const sx = frog.x`,
            'src/games/Frogger/index.jsx'],
        // #3676 — duel + tell mutants, each pinned by the §duel block above.
        ['the handoff gate is closed (P1 never passes the seat, #3676)',
            `    if (gs.players === 2 && gs.player === 1) {`,
            `    if (false) {`,
            'src/games/Frogger/sim.js'],
        ['the time bonus counts whole seconds, not halves (#3676)',
            `export const timeBonus = gs => Math.floor(gs.timeLeft / 30) * 10`,
            `export const timeBonus = gs => Math.floor(gs.timeLeft / 60) * 10`,
            'src/games/Frogger/sim.js'],
        ['the row-entry hold never fires (#3676)',
            `    if (newBest && !gs.watching) gs.freeze = ROW_FREEZE`,
            `    if (newBest && !gs.watching) gs.freeze = 0`,
            'src/games/Frogger/sim.js'],
        ['the seat exemption is dropped (watch desyncs mid-crossing, #3676)',
            `    if (newBest && !gs.watching) gs.freeze = ROW_FREEZE`,
            `    if (newBest) gs.freeze = ROW_FREEZE`,
            'src/games/Frogger/sim.js'],
        ['the duel verdict always picks the first seat (#3676)',
            `gs.winner = gs.scores[0] === gs.scores[1] ? 0 : (gs.scores[0] > gs.scores[1] ? 1 : 2)`,
            `gs.winner = gs.scores[0] === gs.scores[1] ? 0 : 1`,
            'src/games/Frogger/sim.js'],
        ['a filled home is reported as home, jingle over the splat (#3676)',
            `            if (!res) return { kind: 'died', cause: 'wall', row }`,
            `            if (!res) return { kind: 'home', row, fly: false, bonus: 0 }`,
            'src/games/Frogger/sim.js'],
        // #3854 — the §Gameplay breath at the level-5 boundary.
        ['the level-6 ease is removed (difficulty never breathes, #3854)',
            `    const step = level > 5 ? level - 3 : level - 1`,
            `    const step = level - 1`,
            'src/games/Frogger/sim.js'],
        // #12285 — the home gator.
        ["the home gator's lunge is removed (a peeking door stays enterable, #12285)",
            `            if (homeGatorOut(gs, hi)) { die(gs, 'homegator'); return { kind: 'died', cause: 'homegator', row } }`,
            `            if (false) { die(gs, 'homegator'); return { kind: 'died', cause: 'homegator', row } }`,
            'src/games/Frogger/sim.js'],
        ["the gator can share the fly's home (#12285)",
            `    const gatorIdx = (flyIdx + 1 + Math.floor(gs.rand() * (gs.houses.length - 1))) % gs.houses.length`,
            `    const gatorIdx = flyIdx`,
            'src/games/Frogger/sim.js'],
        ['the peek window never closes (the gator is always out, #12285)',
            `    return mod(t + h.gatorT, HOME_GATOR_CYCLE) < HOME_GATOR_OPEN`,
            `    return h.gator`,
            'src/games/Frogger/sim.js'],
        ['the seat rollout ignores the peeking gator (#12285)',
            `                if (hi >= 0 && !gs.houses[hi].filled && !homeGatorOutAt(gs, hi, gs.tickN + dt)) return { died: 0, home: dt }`,
            `                if (hi >= 0 && !gs.houses[hi].filled) return { died: 0, home: dt }`,
            'src/games/Frogger/sim.js'],
        ['the attract demo hops into the peeking gator (#12285)',
            `            || (r - 1 === HOME_ROW && houseAt(frog.x) >= 0 && !gs.houses[houseAt(frog.x)].filled
                && !homeGatorOut(gs, houseAt(frog.x)))`,
            `            || (r - 1 === HOME_ROW && houseAt(frog.x) >= 0 && !gs.houses[houseAt(frog.x)].filled)`,
            'src/games/Frogger/sim.js'],
    ]
    // --mutant-only <substr>: re-verify a slice (by name) without re-running
    // the whole ~50-minute board — same plants, same children, same verdicts.
    const only = process.argv.find((_, i, a) => a[i - 1] === '--mutant-only')
    const RUN = only ? MUTANTS.filter(([n]) => n.includes(only)) : MUTANTS
    if (only && RUN.length === 0) { console.log(`no mutants match --mutant-only "${only}"`); process.exit(1) }
    let died = 0
    for (const [name, from, to, file = F] of RUN) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { ok(false, `mutant anchor: ${name}`, `missing: ${from}`); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, ['scripts/froggercheck.mjs'], { encoding: 'utf8' })
        if (res.status !== 0) { died++; ok(true, `mutant dies: ${name}`) }
        else { ok(false, `mutant dies: ${name}`, 'child passed despite the bug') }
        pull(file)
    }
    ok(died === RUN.length, `all ${RUN.length} mutants die`, `${died}/${RUN.length}`)
}

console.log(`\n${passes} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)
