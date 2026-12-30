// pacmancheck — PAC-MAN's arcade movement in plain Node, no browser (#472).
//   input : a held diagonal keeps the heading and pre-turns the OTHER axis —
//           all four headings; a 180 is instant anywhere in the tile; taps are
//           buffered until taken; a newer tap replaces the older; holding both
//           sides of an axis cannot oscillate the player.
//   turn  : the buffered turn is taken at the FIRST opening, never before one;
//           cornering starts it up to CORNER px before the tile centre, and a
//           press inside that window is still taken.
//   maze  : tunnel-row wrap; the ghost-house door is solid for the player;
//           dots and power are eaten on entry (score, pellet, timer).
//   spawn : makePacman honours the tile+progress invariant (no half-cell hitch).
// `--mutate` re-plants the pre-#472 behaviours in the real file, child run MUST die.

import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { MAP, COLS, ROWS, CORNER_PX, makePacman, stepPlayer, tileOpen, validMoves, bfsDir, safeMove, stepGhost, cloneMap, scaredSkin, SCARED_FLASH_AT, SCARED_BLINK, POWER_TICKS, makeFruitTracker, stepFruit, FRUIT_TICKS, FRUIT_AT, FRUIT_POS, FRUIT_BLINK, SPEED_STAGES, speedStage, watchHorizon, pacSpeedForScore, ghostSlowsAt, FRUIT_TABLE, fruitForRound, energizerTicks, TUNNEL_ROW, mazeCleared, briefForRound, CLEAR_FREEZE, BRIEF_TICKS, intermissionFrame, intermissionVariant, fruitEatTones, makeTunnelRumble, stepTunnelRumble, RUMBLE_PULSE, makeSiren, stepSiren, sirenMode, sirenEaten, sirenPulseEvery, sirenFreq, TOTAL_PELLETS, frighten, makeGhostChain, ghostChainEat, ghostChainReset, GHOST_CHAIN, WAVE_TABLE, makeWaveTimer, stepWave, resetWave, waveMode, SCATTER_CORNERS, GHOST_EAT_TONES, ghostEatTone, DARE_EVERY, DARE_TICKS, makeAttractDriver, resetAttractDriver, attractStep, EXTRA_LIFE_SCORE, EXTRA_LIFE_TONES, makeExtraLife, stepExtraLife, resetExtraLife, makeAlternate, alternateJoin, resetAlternate, alternateDeath, ALTERNATE_LIVES, ELROY_ROUND1_DOTS, ELROY_FLOOR_DOTS, ELROY_FACTOR, elroyThreshold, elroyActive, chaseTarget, CLYDE_NERVE_TILES, PEN_DOT_GATES, PEN_STALL_TICKS } from '../src/games/Pacman/move.js'
import { seedRng, seedFromQuery } from '../src/utils/gameContract.js'
import { plant, pull } from './lib/mutateguard.mjs'

let fails = 0, passes = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

const V = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }

// '#' wall, '.' dot, 'P' power, 'D' door, ' ' path
const grid = (rows) => rows.map(r => [...r].map(ch => ch === '#' ? 1 : ch === '.' ? 2 : ch === 'P' ? 3 : ch === 'D' ? 4 : 0))

const CROSS = grid(['#.#', '...', '#.#'])
const CORRIDOR = grid(['#######', '.######', '.......', '.######', '#######'])
const TUNNEL_MAP = cloneMap()

// one fixed tick at a time; inp(tick, P) -> direction names held this tick
function run(map, x, y, dir, inp, maxTicks = 80, p0 = 0) {
    const gs = {
        map,
        pacman: { x, y, dir: { ...dir }, nextDir: { ...dir }, progress: p0, speed: 0.15, poweredUp: false, powerTimer: 0 },
        score: 0
    }
    const trace = []
    for (let i = 0; i < maxTicks; i++) {
        const before = { x: gs.pacman.x, y: gs.pacman.y, p: gs.pacman.progress, dir: { ...gs.pacman.dir } }
        const held = (inp(i, gs.pacman) || []).map(n => ({ ...V[n] }))
        const eaten = stepPlayer(gs, held)
        trace.push({ tick: i, before, eaten, pos: { ...gs.pacman }, x: gs.pacman.x, y: gs.pacman.y, p: gs.pacman.progress, dir: { ...gs.pacman.dir } })
        if (gs.pacman.dir.x === 0 && gs.pacman.dir.y === 0 && i > 2) break
    }
    return { gs, trace }
}

const turned = (trace, d) => trace.find(t => t.dir.x === d.x && t.dir.y === d.y && !(t.before.dir.x === d.x && t.before.dir.y === d.y))

// ------------------------------------------------------------- diagonal input ----
console.log('diagonal input (keep heading, pre-turn the other axis)')
// heading WEST into the junction, up+left held: keep west to (1,1), turn up there
{
    const { trace } = run(CROSS, 2, 1, V.left, () => ['up', 'left'])
    const t = turned(trace, V.up)
    ok(!!t && t.x === 1 && t.y === 1, 'west heading + up/left: turn taken AT the junction', t ? `at ${t.x},${t.y}` : 'never turned')
    ok(trace.slice(0, (t?.tick ?? 99) + 1).every(e => e.y === 1), 'west heading: stayed on the corridor row until the turn')
    ok(trace.some(e => e.x === 1 && e.y === 0 && e.dir.y === -1), 'west heading: then ran up the north arm')
}
// heading NORTH, up+left held — the pre-#472 case: the left pre-turn was LOST
{
    const { trace } = run(CROSS, 1, 2, V.up, () => ['up', 'left'])
    const t = turned(trace, V.left)
    ok(!!t && t.x === 1 && t.y === 1, 'north heading + up/left: keeps north, turns left at the junction', t ? `at ${t.x},${t.y}` : 'never turned (the #472 loss)')
    ok(trace.slice(0, (t?.tick ?? 99) + 1).every(e => e.x === 1), 'north heading: stayed on column 1 until the turn')
    ok(trace.some(e => e.x === 0 && e.y === 1 && e.dir.x === -1), 'north heading: then ran west down the west arm')
}
// heading EAST, down+right held
{
    const { trace } = run(CROSS, 0, 1, V.right, () => ['down', 'right'])
    const t = turned(trace, V.down)
    ok(!!t && t.x === 1 && t.y === 1, 'east heading + down/right: turn at the junction', t ? `at ${t.x},${t.y}` : 'never turned')
    ok(trace.some(e => e.x === 1 && e.y === 2 && e.dir.y === 1), 'east heading: then ran south')
}
// heading SOUTH, down+right held (along axis = the heading)
{
    const { trace } = run(CROSS, 1, 0, V.down, () => ['down', 'right'])
    const t = turned(trace, V.right)
    ok(!!t && t.x === 1 && t.y === 1, 'south heading + down/right: keeps south, turns right at the junction', t ? `at ${t.x},${t.y}` : 'never turned')
    ok(trace.some(e => e.x === 2 && e.y === 1 && e.dir.x === 1), 'south heading: then ran east')
}
// heading SOUTH with up+right held: the opposite axis (up) is a 180 request; the
// other axis (right) is buffered and taken at the first opening on the REVERSED
// (north) heading. BRGRID: a vertical corridor (col 1) with a right branch at row 1.
{
    const BRGRID = grid(['# #', '#  ', '# #', '# #'])
    const r = run(BRGRID, 1, 2, V.down, () => ['up', 'right'], 15, 0.4)
    const t0 = r.trace[0]
    const keptPos = Math.abs((t0.y + t0.dir.y * t0.p) - (t0.before.y + t0.before.dir.y * t0.before.p)) < 1e-9
    ok(t0.dir.y === -1 && keptPos, 'up held against a down heading: the 180 wins instantly, position kept', `dir=(${t0.dir.x},${t0.dir.y})`)
    const tr = turned(r.trace, V.right)
    ok(!!tr, 'up+right diagonal: the right axis is buffered and taken on the new heading', tr ? `at ${tr.x},${tr.y}` : 'pre-turn lost')
}

// ------------------------------------------------------------------ instant 180 ----
console.log('instant 180')
{
    const r = run(CROSS, 1, 1, V.left, (i) => i === 0 ? ['right'] : [], 4, 0.4)
    const t = r.trace[0]
    ok(t.dir.x === 1 && t.dir.y === 0, 'mid-tile press of the opposite: reverses on the SAME tick')
    ok(t.x === 0 && Math.abs(t.p - 0.6) < 1e-9, 'reversal keeps the position (tile ref + mirrored progress)', `x=${t.x} p=${t.p}`)
}
{
    const r = run(CROSS, 1, 1, V.left, (i) => i < 3 ? ['right', 'up'] : [], 4, 0.4)
    const t = r.trace[0]
    ok(t.dir.x === 1, 'diagonal containing the opposite: the 180 still wins instantly')
    const tu = turned(r.trace, V.up)
    ok(!!tu, 'diagonal 180: the other axis is buffered and taken at the first opening', tu ? `tick ${tu.tick}` : 'pre-turn lost')
}

// -------------------------------------------------------- buffering + cornering ----
console.log('turns: first opening, cornering window')
// buffered tap taken at the first opening of a long corridor (and no earlier)
{
    const { trace } = run(CORRIDOR, 5, 2, V.left, (i) => i === 0 ? ['up'] : [])
    const t = turned(trace, V.up)
    ok(!!t && t.x === 0 && t.y === 2, 'tap buffered across 5 tiles, taken at the first opening', t ? `at ${t.x},${t.y}` : 'never turned')
    ok(!trace.slice(0, t?.tick ?? 0).some(e => e.dir.y === -1), 'no turn before the opening')
}
// a newer tap replaces the older one
{
    const { trace } = run(CORRIDOR, 5, 2, V.left, (i) => (i === 0 ? ['up'] : i === 1 ? ['down'] : []))
    const tv = trace.find(e => e.dir.x === 0 && e.dir.y !== 0)
    ok(!!tv && tv.dir.y === 1, 'a second tap replaces the first (turns down, not up)', tv ? `dir=(${tv.dir.x},${tv.dir.y})` : 'never turned')
}
// cornering: the turn starts up to CORNER px BEFORE the tile centre
{
    const { trace } = run(CORRIDOR, 1, 2, V.left, () => ['up'], 6, 0.9)
    const t = trace[0]
    ok(t.dir.y === -1 && t.x === 0 && t.y === 2, 'press inside the corner window: turn taken this tick', `dir=(${t.dir.x},${t.dir.y}) x=${t.x}`)
    ok(t.before.x === 1 && t.before.p >= 1 - CORNER_PX / 16 - 1e-9, 'cornering: it started before the centre (in the window)', `before p=${t.before.p}`)
}
// a press OUTSIDE the window waits for the window (no early turn, no dropped turn)
{
    const r = run(CORRIDOR, 1, 2, V.left, (i) => i === 0 ? ['up'] : [], 8, 0.3)
    ok(r.trace[0].x === 1 && r.trace[1].x === 1 && r.trace[2].x === 1, 'no turn while outside the corner window')
    const t = turned(r.trace, V.up)
    ok(!!t && t.x === 0, 'the buffered press is still taken once the window opens', t ? `tick ${t.tick}` : 'dropped')
}
// holding a pre-turn down a corridor never cuts a corner at a closed tile
{
    const { trace } = run(CORRIDOR, 5, 2, V.left, () => ['up'])
    ok(!trace.some(e => e.dir.y === -1 && e.x !== 0), 'no corner cut where there is no opening')
    ok(trace.some(e => e.dir.y === -1 && e.x === 0 && e.y === 2), 'turns at the real opening')
}

// --------------------------------------------------------------------- the maze ----
console.log('maze: tunnel, door, dots')
{
    const r = run(TUNNEL_MAP, 0, 14, V.left, () => ['left'], 3, 0.9)
    ok(r.trace[0].x === COLS - 1 && r.trace[0].y === 14, 'tunnel row wraps (x 0 -> COLS-1)', `x=${r.trace[0].x}`)
}
{
    const r = run(TUNNEL_MAP, 11, 12, V.right, () => ['right'], 12, 0.9)
    ok(!r.trace.some(e => e.x === 13 && e.y === 12), 'the ghost-house door is solid (never enters it)')
    const last = r.trace[r.trace.length - 1]
    ok(last.dir.x === 0 && last.dir.y === 0 && last.x === 12 && last.y === 12, 'stops in front of the door', `at ${last.x},${last.y} dir=(${last.dir.x},${last.dir.y})`)
    ok(TUNNEL_MAP[12][13] === 4, 'the door tile is untouched')
}
{
    const r = run(TUNNEL_MAP, 12, 23, V.left, () => ['left'], 10)
    const t = r.trace.find(e => e.eaten === 'dot')
    ok(!!t && t.x === 11 && r.gs.score === 10 && TUNNEL_MAP[23][11] === 0, 'dot eaten on entry: +10, tile cleared', t ? `tick ${t.tick} x=${t.x} score=${r.gs.score}` : 'no dot')
}
{
    const r = run(TUNNEL_MAP, 2, 23, V.left, () => ['left'], 10)
    const t = r.trace.find(e => e.eaten === 'power')
    ok(!!t && t.x === 1 && r.gs.score === 50 && t.pos.poweredUp && t.pos.powerTimer === 600, 'power pellet: +50, poweredUp, 600-tick timer', t ? `x=${t.x}` : 'no power')
    ok(TUNNEL_MAP[23][1] === 0, 'power tile cleared')
}

// ----------------------------------------------------------------------- the spawn ----
console.log('spawn invariant')
{
    const p = makePacman()
    ok(Number.isInteger(p.x) && Number.isInteger(p.y), 'spawn sits on a tile centre (no half-cell hitch)')
    const r = run(TUNNEL_MAP, p.x, p.y, p.dir, () => ['left'], 30)
    ok(r.trace.every(e => e.before.x === Math.round(e.before.x) && e.before.y === Math.round(e.before.y)), 'tile+progress invariant holds every tick')
    const firstDot = r.trace.find(e => e.eaten === 'dot')
    ok(!!firstDot && firstDot.x === 12, 'from the spawn heading left, the first dot is at x=12', firstDot ? `x=${firstDot.x}` : 'none')
}

// ------------------------------------------------------------- attract rule 6 ----
// ART.md rule 6 (#365): the attract screen shows one message at a time, cycling,
// and never ghost art through the glyphs — the maze dims behind the lines and the
// old "ATTRACT MODE" + prompt pair collapses into one cycling slot. attract.js is
// the layout the shell actually draws, so this audit cannot rot away from the pixels.
console.log('attract (rule 6)')
{
    const { attractFrame, INFO_MSGS, HOLD, DIM, W, H, DOCK, pressMsg, estWidth } =
        await import('../src/games/Pacman/attract.js')
    const pressTexts = [pressMsg(false), pressMsg(true)]
    const span = HOLD * INFO_MSGS.length + 5
    let stacked = 0
    let overMaze = 0
    const seen = new Set()
    for (let t = 0; t < span; t++) for (const touch of [false, true]) {
        const lines = attractFrame(t, touch)
        const info = lines.filter((l) => !pressTexts.includes(l.text))
        if (info.length > 1) stacked++
        info.forEach((l) => seen.add(l.text))
        for (const l of lines) if (estWidth(l) > W || l.y + l.size > H + DOCK) overMaze++
    }
    // #4580: at a normal viewport the card docks below the outer wall — it may
    // never sit over the corridors, where ghosts roam (bar 6: attract shows the
    // game off; ghost art stays unobstructed).
    let overBoard = 0
    for (let t = 0; t < span; t++) for (const touch of [false, true])
        for (const l of attractFrame(t, touch)) if (l.y < H) overBoard++
    ok(overBoard === 0, 'the attract card docks below the maze, never over the corridors (#4580)', `${overBoard} lines over the board`)
    ok(stacked === 0, 'attract shows one informational message at a time', `${stacked} stacked frames`)
    ok(overMaze === 0, 'no attract line overflows the maze', `${overMaze} lines outside`)
    ok(seen.size === INFO_MSGS.length, 'attract cycles every message', `${seen.size}/${INFO_MSGS.length}`)
    let on = 0
    let off = 0
    for (let t = 0; t < 48; t++) (attractFrame(t, false).some((l) => l.text === pressMsg(false)) ? on++ : off++)
    ok(on > 0 && off > 0, 'the press prompt blinks', `on ${on} off ${off}`)
    ok(parseFloat(DIM.match(/([\d.]+)\)$/)?.[1]) >= 0.3, 'the maze dims behind the attract text', DIM)
    ok(pressMsg(true) === 'TAP TO START' && pressMsg(false).includes('ARROW'), 'touch phones get TAP, keyboards get ARROW (#420)')
    ok(pressMsg(false).includes('2P'), 'the press line coins the second seat (#9546)', pressMsg(false))
}

// ------------------------------------- two-player alternate (#9546 r4) ----
// The cabinet's second coin slot: P1 rides the run; on P1's last death the
// seat passes to P2 with a fresh set of lives on the SAME maze (score and
// dots carry); the ride ends on P2's last death. One player: the last life
// ends the ride, exactly as before the alternate existed.
console.log('two-player alternate (#9546 round 4)')
{
    const alt = makeAlternate()
    ok(!alt.on && alt.turn === 1, 'the machine defaults to one player', JSON.stringify(alt))
    ok(ALTERNATE_LIVES === 3, "the cabinet's default set is three lives a seat", String(ALTERNATE_LIVES))
    ok(alternateDeath(alt) === 'over', 'single player: the last life ends the ride')
    alternateJoin(alt)
    ok(alt.on && alt.turn === 1, 'the second coin seats player 1 first')
    ok(alternateDeath(alt) === 'p2' && alt.turn === 2, "P1's last death passes the seat to P2")
    ok(alternateDeath(alt) === 'over', "P2's last death ends the ride")
    resetAlternate(alt)
    ok(!alt.on && alt.turn === 1, 'the terminal re-arms single player')
    const fresh = makeAlternate()
    alternateJoin(fresh)
    ok(fresh.turn === 1, 'a fresh alternate always starts on seat 1')
}

// ------------------------------------------------------- seed pin (#1473 b15) ----
console.log('seed pin: the ghost world replays from its seed')
{
    const initGhosts = () => [
        { id: 1, x: 13, y: 11, color: '#ff0000', path: [], progress: 0, speed: 0.08, state: 'chase', type: 'blinky', penTimer: 0 },
        { id: 2, x: 13, y: 14, color: '#ffb8ff', path: [], progress: 0, speed: 0.075, state: 'pen', type: 'pinky', penTimer: 120 },
        { id: 3, x: 12, y: 14, color: '#00ffff', path: [], progress: 0, speed: 0.07, state: 'pen', type: 'inky', penTimer: 360 },
        { id: 4, x: 15, y: 14, color: '#ffb852', path: [], progress: 0, speed: 0.06, state: 'pen', type: 'clyde', penTimer: 600 },
    ]
    // pinned pacman: the ghosts' whole world is the seeded stream, so two runs
    // with one seed must be byte-identical, and different seeds must diverge.
    const ghostRun = (seed, ticks) => {
        const rand = seedRng(seed)
        const map = cloneMap()
        const pacman = { ...makePacman(), x: 1, y: 4, progress: 0, dir: { x: 1, y: 0 }, nextDir: { x: 1, y: 0 } }
        const ghosts = initGhosts()
        const trace = []
        for (let t = 0; t < ticks; t++) {
            ghosts.forEach(g => stepGhost(g, { map, pacman }, rand, {}))
            trace.push(ghosts.map(g => `${g.x},${g.y},${g.progress.toFixed(6)},${g.state},${g.nextDir ? g.nextDir.x + ',' + g.nextDir.y : '-'}`).join('|'))
        }
        return trace
    }
    const a = ghostRun(4242, 900).join('|')
    const b = ghostRun(4242, 900).join('|')
    ok(a === b, 'same seed → byte-identical 900-tick ghost world', a === b ? '' : 'traces diverge')
    const c = ghostRun(4243, 900).join('|')
    ok(a !== c, 'different seed → different ghost world')
    let inWall = 0, outCols = 0
    for (let s = 1; s <= 12; s++) {
        const rand = seedRng(s * 7919)
        const map = cloneMap()
        const pacman = { ...makePacman(), x: 6, y: 11, progress: 0, dir: { x: 0, y: -1 }, nextDir: { x: 0, y: -1 } }
        const ghosts = initGhosts()
        for (let t = 0; t < 600; t++) {
            ghosts.forEach(g => {
                stepGhost(g, { map, pacman }, rand, {})
                if (g.x >= 0 && g.x < COLS && map[Math.round(g.y)][Math.round(g.x)] === 1) inWall++
                if (g.x < 0 || g.x >= COLS) outCols++
            })
        }
    }
    ok(inWall === 0, 'ghosts never stand in a wall (12 seeds × 600 ticks)', `${inWall}`)
    ok(outCols === 0, 'ghosts never leave the board (tunnel wraps)', `${outCols}`)
    ok(seedFromQuery('?seed=777') === 777, '?seed=N parses for the pin')
    const src = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/seed = seedFromQuery\(window\.location\.search\) \?\? Math\.floor\(Math\.random\(\) \* 1000000\)/.test(src) &&
        /rand = seedRng\(seed\)/.test(src), 'human start regenerates the seed and honors ?seed=N')
    ok(/seed: seed/.test(src), 'production report carries the seed')
}

// ------------------------------------------------------- scared flash (#1508) ----
// ART.md fidelity + the fixed-timestep rule: the arcade flashes the frightened
// ghosts white only in the final seconds (two-stage), driven by the world timer,
// not wall-clock. scaredSkin() is the pure decision the renderer uses.
console.log('scared flash: two-stage tell on the world timer')
{
    let midBlue = 0
    for (let t = SCARED_FLASH_AT + 1; t <= POWER_TICKS; t++) if (scaredSkin(t) === 'blue') midBlue++
    ok(midBlue === POWER_TICKS - SCARED_FLASH_AT, 'solid blue through the bulk of the power-up', `${midBlue}/${POWER_TICKS - SCARED_FLASH_AT}`)

    const late = new Set()
    for (let t = 0; t <= SCARED_FLASH_AT; t++) late.add(scaredSkin(t))
    ok(late.has('blue') && late.has('white'), 'two-stage white/blue flash near expiry', [...late].join(','))

    ok(scaredSkin(47) === scaredSkin(47), 'the flash is a pure function of the world timer')
    let flips = 0
    for (let t = 1; t <= SCARED_FLASH_AT; t++) if (scaredSkin(t) !== scaredSkin(t - 1)) flips++
    ok(flips === Math.floor(SCARED_FLASH_AT / SCARED_BLINK), 'the flash alternates on the SCARED_BLINK tick grid', `${flips} flips`)

    const src = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/scaredSkin\(\s*powerTimer\s*\)/.test(src), 'drawGhost colours the scared ghost from the timer')
    ok(!/Date\.now\(\) % 400 < 200\) \? '#2121ff'/.test(src), 'the scared flash left the wall clock')
    // #4193 (ART.md bar #2): the skirt flap must ride the WORLD tick — the same
    // law as the fruit blink (#1517) — so pause freezes mid-step and replays match.
    ok(/Math\.floor\(tickN \/ 12\) % 2 \? \[6, 4, 6, 4, 6\] : \[4, 6, 4, 6, 4\]/.test(src),
        'the ghost skirt flaps 2-frame on the world timer, 2px teeth (#4193, #6716)')
    ok(/if \(state !== 'scared'\) \{[\s\S]{0,600}ctx\.fillStyle = ghostShade\(color, 0\.62\)/.test(src),
        'the two-tone lower band sits in the hue dark shade, scared face spared (#6716)')
    ok(/if \(state !== 'scared'\) \{[\s\S]{0,700}ctx\.strokeStyle = ghostShade\(color, 0\.45\)/.test(src),
        'the 1px silhouette outline rides the same shade (#6716)')
}

// ---------------------------------------------------- CRT-lit walls (#5996) ----
// ART.md bar #3 / fidelity: the maze reads as lit phosphor, not flat ink — two
// soft bloom passes sit under the crisp stroke and the double-line cutout still
// punches the gap. Draw-side law: the bloom must not eat the era's line identity.
console.log('lit walls: phosphor bloom under the crisp double line')
{
    const src = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/ctx\.globalAlpha = 0\.13\s*\n\s*ctx\.lineWidth = 9/.test(src) &&
        /ctx\.globalAlpha = 0\.2\s*\n\s*ctx\.lineWidth = 5/.test(src), 'two bloom passes sit under the wall stroke')
    ok(/globalCompositeOperation = 'destination-out'[\s\S]{0,80}ctx\.lineWidth = 1\s*\n\s*traceContours\(\)/.test(src),
        'the double-line cutout still punches the black gap')
}

// ------------------------------------------------------- fruit (#1517) ----
// The arcade drops bonus fruit twice a stage at the 70th and 170th pellet, it
// sits below the ghost house for ~10 s of WORLD ticks, is worth 100, then goes.
// stepFruit is the pure machine the component runs every tick.
console.log('fruit: thresholds, lifetime, eating, placement (#1517)')
{
    ok(MAP[FRUIT_POS.y][FRUIT_POS.x] === 0, 'the fruit tile is open floor below the ghost house', `${FRUIT_POS.x},${FRUIT_POS.y}=${MAP[FRUIT_POS.y][FRUIT_POS.x]}`)
    ok(tileOpen(MAP, FRUIT_POS.x, FRUIT_POS.y, V.left) || tileOpen(MAP, FRUIT_POS.x, FRUIT_POS.y, V.right),
        'the fruit tile sits on a reachable corridor (opens left or right)')

    // first drop exactly at the 70th pellet
    const tr = makeFruitTracker()
    let spawnAt = -1
    for (let i = 1; i <= 75 && spawnAt < 0; i++) {
        stepFruit(tr, true, { x: 1, y: 1 })
        if (tr.fruit) spawnAt = i
    }
    ok(spawnAt === FRUIT_AT[0], `first fruit drops at pellet ${FRUIT_AT[0]}`, spawnAt === -1 ? 'never dropped' : `dropped at ${spawnAt}`)
    ok(tr.fruit === null || (tr.fruit.x === FRUIT_POS.x && tr.fruit.y === FRUIT_POS.y), 'fruit lands on the mapped spot')

    // lifetime: ~10 s of fixed ticks, then gone even if Pac-Man never arrives
    let ticks = 0
    while (tr.fruit && ticks < FRUIT_TICKS + 10) { stepFruit(tr, false, { x: 0, y: 0 }); ticks++ }
    ok(tr.fruit === null, 'fruit vanishes at the end of its timer', `after ${ticks} ticks`)
    ok(Math.abs(ticks - (FRUIT_TICKS - 1)) <= 1, 'the timer is FRUIT_TICKS of world ticks', `${ticks}`)

    // second drop at 170; never a third. Pellets arrive every ~10 ticks here,
    // so the first fruit lives out its timer long before the second threshold —
    // as in a real stage (the fruit is gone for ages by the 170th pellet).
    const tr2 = makeFruitTracker()
    let drops = 0
    for (let i = 1; i <= 3000; i++) {
        stepFruit(tr2, i % 10 === 0, { x: 0, y: 0 })
        if (tr2.fruit && tr2.fruit.timer === FRUIT_TICKS) drops++
    }
    ok(drops === FRUIT_AT.length && tr2.dropped === FRUIT_AT.length, 'drops exactly twice per stage', `${tr2.dropped}`)

    // eating pays the arcade value (literal 100, pinned — not FRUIT_POINTS, or
    // a mutant that zeroes it moves the goalposts) and clears it
    const tr3 = makeFruitTracker()
    for (let i = 1; i <= 70 && !tr3.fruit; i++) stepFruit(tr3, true, { x: 0, y: 0 })
    let eatHook = false
    const scored = stepFruit(tr3, false, { x: FRUIT_POS.x, y: FRUIT_POS.y }, { eat: () => { eatHook = true } })
    ok(scored === 100 && tr3.fruit === null && eatHook, 'eating the fruit pays 100, fires the hook and clears it', `got ${scored}`)
    ok(stepFruit(tr3, false, { x: FRUIT_POS.x, y: FRUIT_POS.y }) === 0, 'a gone fruit scores nothing after')

    // blink phase exists on the world timer (renderer reads timer, see src check below)
    ok(FRUIT_BLINK < FRUIT_TICKS, 'the blink phase covers only the tail of the timer')
    const src = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/fruitTr\.fruit\.timer > FRUIT_BLINK \|\| Math\.floor\(fruitTr\.fruit\.timer \/ 10\) % 2 === 0/.test(src), 'the fruit blink reads the world timer, not Date.now()')
    ok(/stepFruit\(fruitTr, eaten === 'dot' \|\| eaten === 'power'/.test(src), 'the live loop feeds the fruit the pellet events')
}

// ------------------------------------------------- dead-ghost eyes (#1517) ----
console.log('dead ghosts: eyes race home and re-enter the pen (#1517)')
{
    const mk = (x, y) => ({ id: 1, x, y, color: '#ff0000', path: [], progress: 0, speed: 0.08, state: 'dead', type: 'blinky', penTimer: 0, nextDir: null })
    const pac = { x: 1, y: 20, dir: { x: 1, y: 0 }, progress: 0 }
    for (const [sx, sy] of [[1, 1], [26, 29], [13, 11], [1, 29]]) {
        const g = mk(sx, sy)
        const rand = seedRng(1517)
        let t = 0
        while (g.state === 'dead' && t < 400) { stepGhost(g, { map: cloneMap(), pacman: pac }, rand, {}); t++ }
        ok(g.state !== 'dead', `eyes from ${sx},${sy} reach home within 400 ticks`, `state=${g.state} t=${t}`)
    }
    // and they travel FAST: 3x — from (1,1) home is ~25 tiles; at 1x that needs
    // >300 ticks, so a timeout under 200 proves the speed boost is on
    const g = mk(1, 1)
    const rand = seedRng(1517)
    let t = 0
    while (g.state === 'dead' && t < 400) { stepGhost(g, { map: cloneMap(), pacman: pac }, rand, {}); t++ }
    ok(t < 200, 'the dead ghost moves at the boosted 3x home speed', `${t} ticks`)
    const src = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/if \(state === 'dead'\) \{[\s\S]{0,400}?dir\?\.x[\s\S]{0,800}?return/.test(src), 'dead eyes look along their heading (direction cue in the renderer)')
}

// ------------------------------------------------- progression (#3661) ----
// The arcade escalates: score stages lift both pac and ghost speeds, ghosts
// crawl at the tunnel mouths, the fruit kind/value follows the round, and the
// energizer decays until round 14 where the pellet scores without frightening.
// Laws sourced (Wikipedia, Pac-Man gameplay); exact rates THIS REPO's pinned
// spec — dice-free, and round 1 below 700 outside the tunnels is identical to
// the pre-#3661 game (the identity checks below pin that floor).
console.log('progression: score stages, tunnel crawl, round-keyed fruit, energizer decay (#3661)')
{
    // stage selection on the pinned thresholds
    const stageAt = [0, 699, 700, 1999, 2000, 4999, 5000, 99999].map(speedStage)
    ok(stageAt.join(',') === '0,0,1,1,2,2,3,3', 'speed stages switch at 0 / 700 / 2000 / 5000', stageAt.join(','))
    const pacs = SPEED_STAGES.map(s => s.pac)
    const ghosts = SPEED_STAGES.map(s => s.ghost)
    ok(pacs.every((v, i) => i === 0 || v > pacs[i - 1]), 'pac speed climbs monotonically with the stage', pacs.join(','))
    ok(ghosts.every((v, i) => i === 0 || v > ghosts[i - 1]), 'ghost lift climbs monotonically', ghosts.join(','))

    // the round-1 / stage-0 identity floor: today's game for a fresh run
    ok(pacSpeedForScore(0) === 0.15 && SPEED_STAGES[0].ghost === 1, 'stage 1 keeps the pre-#3661 baseline speeds', `${pacSpeedForScore(0)}/${SPEED_STAGES[0].ghost}`)
    ok(energizerTicks(1) === POWER_TICKS, 'round 1 energizer equals the old POWER_TICKS', `${energizerTicks(1)}`)
    ok(fruitForRound(1).kind === 'cherry' && fruitForRound(1).points === 100, 'round 1 drops the old 100-point cherry')

    // the ladder bites for real: same corridor, same input, high score travels
    // further (0.178 / 0.15 ≈ 1.19 tiles at stage 4 vs stage 1)
    const runCorridor = (score) => {
        const gs = { map: CORRIDOR.map(r => [...r]), pacman: { x: 6, y: 2, dir: { ...V.left }, nextDir: { ...V.left }, progress: 0, speed: 0.15, poweredUp: false, powerTimer: 0 }, score }
        for (let i = 0; i < 30; i++) stepPlayer(gs, [])
        return gs.pacman.x
    }
    const xSlow = runCorridor(0), xFast = runCorridor(6000)
    ok(xFast < xSlow, 'a stage-4 Pac-Man clears more corridor than a stage-1 one', `x ${xSlow} vs ${xFast}`)

    // ghosts genuinely run faster at stage 4 (same start, same seeded choices,
    // open ground away from the tunnels — the lift is the only difference)
    const ghostRun = (score) => {
        const g = { id: 1, x: 13, y: 8, color: '#ff0000', path: [], progress: 0, speed: 0.08, state: 'chase', type: 'blinky', penTimer: 0, nextDir: null }
        const gs = { map: cloneMap(), pacman: { x: 1, y: 20, dir: { x: 1, y: 0 }, progress: 0 }, score }
        const rand = seedRng(3661)
        for (let i = 0; i < 120; i++) stepGhost(g, gs, rand, {})
        return Math.abs(g.x - 13) + Math.abs(g.y - 8)
    }
    ok(ghostRun(6000) > ghostRun(0), 'a stage-4 ghost covers more ground than stage 1', `${ghostRun(6000)} vs ${ghostRun(0)}`)

    // Cruise Elroy (#9546): the Dossier's red surge — Blinky alone outpaces
    // the pack while hunting once the board's dots fall under the round's
    // threshold. Same one-step-from-rest pattern as the tunnel legs below:
    // with nextDir preset on open ground (13,8 — the #3661 test's spot),
    // progress IS the per-tick rate, so the legs read the multipliers off.
    const elroyRun = (type, dotsLeft, score = 0, state = 'chase') => {
        const g = { id: 1, x: 13, y: 8, color: '#ff0000', path: [], progress: 0, speed: type === 'blinky' ? 0.08 : 0.075, state, type, penTimer: 0, nextDir: { x: 1, y: 0 } }
        const gs = { map: cloneMap(), pacman: { x: 1, y: 20, dir: { x: 1, y: 0 }, progress: 0 }, score, dotsLeft, round: 1 }
        stepGhost(g, gs, seedRng(9546), {})
        return g.progress
    }
    ok(elroyThreshold(1) === ELROY_ROUND1_DOTS && elroyThreshold(2) === ELROY_ROUND1_DOTS - 1 &&
        elroyThreshold(17) === ELROY_FLOOR_DOTS && elroyThreshold(30) === ELROY_FLOOR_DOTS &&
        elroyThreshold(undefined) === ELROY_ROUND1_DOTS && elroyThreshold(0) === ELROY_ROUND1_DOTS,
        'the elroy threshold tightens one dot per round to a floor (#9546)',
        `${elroyThreshold(1)} ${elroyThreshold(2)} ${elroyThreshold(17)} ${elroyThreshold(30)}`)
    ok(elroyActive({ type: 'blinky', state: 'chase' }, { dotsLeft: 24, round: 1 }) &&
        !elroyActive({ type: 'blinky', state: 'chase' }, { dotsLeft: 25, round: 1 }) &&
        !elroyActive({ type: 'blinky', state: 'chase' }, { dotsLeft: 0, round: 1 }) &&
        !elroyActive({ type: 'pinky', state: 'chase' }, { dotsLeft: 24, round: 1 }) &&
        !elroyActive({ type: 'blinky', state: 'scared' }, { dotsLeft: 24, round: 1 }) &&
        !elroyActive({ type: 'blinky', state: 'dead' }, { dotsLeft: 24, round: 1 }) &&
        !elroyActive({ type: 'blinky', state: 'chase' }, { round: 1 }),
        'elroyActive is a hunt law: the red ghost only, under the threshold, never scared/dead/cleared/fieldless (#9546)')
    ok(elroyActive({ type: 'blinky', state: 'chase' }, { dotsLeft: 20, round: 5 }) &&
        !elroyActive({ type: 'blinky', state: 'chase' }, { dotsLeft: 21, round: 5 }),
        'the threshold follows the round (round 5 surges at 20 dots left)')
    ok(Math.abs(elroyRun('blinky', 24) - 0.08 * ELROY_FACTOR) < 1e-9,
        'Blinky surges once the board is under the threshold', `${elroyRun('blinky', 24)}`)
    ok(Math.abs(elroyRun('blinky', 25) - 0.08) < 1e-9,
        'Blinky keeps the base rate one dot above the threshold', `${elroyRun('blinky', 25)}`)
    ok(Math.abs(elroyRun('pinky', 24) - 0.075) < 1e-9,
        'the pack does NOT surge — the lift is the red ghost alone', `${elroyRun('pinky', 24)}`)
    ok(Math.abs(elroyRun('blinky', 24, 6000) - 0.08 * 1.2 * ELROY_FACTOR) < 1e-9,
        'the surge stacks AFTER the #3661 ladder (stage 4: 0.08 × 1.2 × 1.25)', `${elroyRun('blinky', 24, 6000)}`)
    ok(Math.abs(elroyRun('blinky', 24, 0, 'scared') - 0.08 * 0.6) < 1e-9,
        'a scared Blinky never surges — fright beats the hunt law', `${elroyRun('blinky', 24, 0, 'scared')}`)
    ok(ELROY_ROUND1_DOTS < TOTAL_PELLETS - 70,
        'the surge can never fire below the 700-point identity floor', `${ELROY_ROUND1_DOTS} < ${TOTAL_PELLETS - 70}`)
}

// -------------------------------------------------- the four hunts (#12380) ----
// Scout round 2: the cabinet's chase branch is four laws, not one coin. Blinky
// paths at Pac's tile; Pinky four ahead of the heading; INKY ambushes by the
// vector rule — Blinky's tile mirrored through the tile two ahead of Pac, the
// cut-across a veteran reads as his personality; CLYDE has nerve only at range
// (chase beyond the radius, his own corner inside). Pure target legs, the
// wiring leg, and the dice-free leg (the coin draw left the seed stream).
console.log('chase laws: the four hunt targets (#12380 scout round 2)')
{
    const pac = (x, y, dir = V.right) => ({ x, y, dir: { ...dir }, progress: 0 })
    const t = (type, pacman, ghosts, gx = 5, gy = 5) =>
        chaseTarget({ id: 1, x: gx, y: gy, type, penTimer: 0 }, { map: cloneMap(), pacman, ghosts })
    ok(CLYDE_NERVE_TILES === 8, "clyde's nerve radius is the pinned 8 tiles", `${CLYDE_NERVE_TILES}`)
    const bl = t('blinky', pac(10, 10))
    ok(bl.x === 10 && bl.y === 10, "blinky paths at Pac's tile", `${bl.x},${bl.y}`)
    const pk = t('pinky', pac(10, 10))
    ok(pk.x === 14 && pk.y === 10, 'pinky paths four tiles ahead of the heading', `${pk.x},${pk.y}`)
    ok(t('pinky', pac(26, 10)).x === COLS - 1, "pinky's lead clamps at the wall", `${t('pinky', pac(26, 10)).x}`)
    const ik = t('inky', pac(10, 10), [{ type: 'blinky', x: 10, y: 12 }])
    ok(ik.x === 14 && ik.y === 8, 'inky ambushes: Blinky mirrored through the tile two ahead', `${ik.x},${ik.y}`)
    const ik2 = t('inky', pac(10, 10), [{ type: 'blinky', x: 14, y: 10 }])
    ok(ik2.x === 10 && ik2.y === 10, 'the mirror moves with Blinky (red on pac: the target folds onto pac)', `${ik2.x},${ik2.y}`)
    const ik3 = t('inky', pac(10, 10))
    ok(ik3.x === 10 && ik3.y === 10, "a hand-built gs without ghosts falls back to Pac's tile (replay traces stay pure)", `${ik3.x},${ik3.y}`)
    const cf = t('clyde', pac(6, 2), undefined, 20, 20)
    ok(cf.x === 6 && cf.y === 2, 'clyde hunts at range — beyond the nerve radius he paths at Pac', `${cf.x},${cf.y}`)
    const cn = t('clyde', pac(6, 2), undefined, 7, 3)
    ok(cn.x === SCATTER_CORNERS.clyde.x && cn.y === SCATTER_CORNERS.clyde.y, 'clyde loses nerve inside the radius and falls to his own corner', `${cn.x},${cn.y}`)
    const cb = t('clyde', pac(6, 2), undefined, 14, 2)
    ok(cb.x === SCATTER_CORNERS.clyde.x && cb.y === SCATTER_CORNERS.clyde.y, 'exactly the radius is NOT far (the law is > 8)', `${cb.x},${cb.y}`)
    // wiring: the chase branch routes through chaseTarget — inky from rest on
    // open ground takes the BFS first step to the pure target
    const map = cloneMap()
    const gs = { map, pacman: { x: 10, y: 23, dir: { x: -1, y: 0 }, progress: 0 }, ghosts: [{ type: 'blinky', x: 10, y: 20 }] }
    const g = { id: 3, x: 12, y: 23, color: '#00ffff', path: [], progress: 0, speed: 0.07, state: 'chase', type: 'inky', penTimer: 0, nextDir: null }
    stepGhost(g, gs, seedRng(12380), {})
    const expect = bfsDir(map, 12, 23, 'pos', chaseTarget(g, gs), { x: 10, y: 23 })
    ok(!!g.nextDir && !!expect && g.nextDir.x === expect.x && g.nextDir.y === expect.y,
        "stepGhost routes inky's chase through chaseTarget", `next=(${g.nextDir?.x},${g.nextDir?.y}) expect=(${expect?.x},${expect?.y})`)
    // dice-free: the coin draw left the stream — a chase decision draws nothing
    let draws = 0
    const g2 = { id: 3, x: 12, y: 23, color: '#00ffff', path: [], progress: 0, speed: 0.07, state: 'chase', type: 'inky', penTimer: 0, nextDir: null }
    stepGhost(g2, gs, () => { draws++; return 0.9 }, {})
    ok(draws === 0, 'the chase decision draws no dice — the coin left the seed stream', `${draws}`)
    // the component feeds the vector its Blinky (the waveTr precedent)
    const ixc = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/gs\.ghosts = ghosts/.test(ixc), 'the component sets gs.ghosts for inky\'s vector (#12380)')

    // tunnel crawl: the mouths (row 14 x ≤ 9 / x ≥ 18) halve the base speed;
    // the ghost-house span of the same row does NOT
    const mk = (x, y) => ({ id: 1, x, y, color: '#ff0000', path: [], progress: 0, speed: 0.08, state: 'chase', type: 'blinky', penTimer: 0, nextDir: { x: 1, y: 0 } })
    const gs1 = { map: cloneMap(), pacman: { x: 1, y: 20, dir: { x: 1, y: 0 }, progress: 0 }, score: 0 }
    const rand = seedRng(9)
    const gMouth = mk(3, TUNNEL_ROW), gHouse = mk(13, TUNNEL_ROW), gOpen = mk(3, 12)
    stepGhost(gMouth, gs1, rand, {}); stepGhost(gHouse, gs1, rand, {}); stepGhost(gOpen, gs1, rand, {})
    ok(Math.abs(gMouth.progress - gOpen.progress * 0.5) < 1e-9, 'ghosts crawl at half speed on the tunnel mouth', `${gMouth.progress} vs ${gOpen.progress}`)
    ok(Math.abs(gHouse.progress - gOpen.progress) < 1e-9, 'the ghost-house span of row 14 is NOT a tunnel', `${gHouse.progress} vs ${gOpen.progress}`)
    ok(ghostSlowsAt(3, TUNNEL_ROW) && ghostSlowsAt(24, TUNNEL_ROW) && !ghostSlowsAt(13, TUNNEL_ROW) && !ghostSlowsAt(3, 12),
        'ghostSlowsAt spans both mouths only')
    // half speed must never trap a ghost mid-tunnel: a crawling ghost still wraps
    {
        // pre-progressed so the nextDir sticks (decisions run at tile centres):
        // one crawl step off x=0 must land the ghost on the far side.
        const g = { id: 1, x: 0, y: TUNNEL_ROW, color: '#ff0000', path: [], progress: 0.99, speed: 0.08, state: 'chase', type: 'blinky', penTimer: 0, nextDir: { x: -1, y: 0 } }
        const pacFar = { map: cloneMap(), pacman: { x: 25, y: 25, dir: { x: -1, y: 0 }, progress: 0 }, score: 0 }
        stepGhost(g, pacFar, seedRng(4), {})
        ok(g.x === COLS - 1, 'a crawling ghost still wraps the tunnel edge', `x=${g.x}`)
    }

    // round-keyed fruit: kinds, values, the r11+ bell/key cycle, and payment
    const kinds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(r => fruitForRound(r).kind)
    ok(kinds.join(',') === 'cherry,strawberry,peach,peach,galaxian,galaxian,bell,bell,key,key,bell,bell,key,key',
        'fruit kind follows the round table (bell/key cycle from r11)', kinds.join(','))
    const pts = [1, 3, 5, 7, 9].map(r => fruitForRound(r).points)
    ok(pts.join(',') === '100,500,1000,2000,5000', 'fruit values rise with the round', pts.join(','))
    ok(fruitForRound(0).kind === 'cherry' && fruitForRound(null).kind === 'cherry', 'a missing round falls back to cherry (pre-#3661 callers)')
    const dropAt = (round) => {
        const tr = makeFruitTracker()
        for (let i = 1; i <= 70 && !tr.fruit; i++) stepFruit(tr, true, { x: 0, y: 0 }, {}, round)
        return tr
    }
    const trP = dropAt(3)
    ok(trP.fruit && trP.fruit.kind === 'peach', 'a round-3 drop carries the peach', trP.fruit?.kind)
    ok(stepFruit(trP, false, { x: FRUIT_POS.x, y: FRUIT_POS.y }) === 500, 'eating the peach pays 500')
    const trK = dropAt(9)
    ok(trK.fruit.kind === 'key' && stepFruit(trK, false, { x: FRUIT_POS.x, y: FRUIT_POS.y }) === 5000, 'the round-9 key pays 5000')
    const trC = dropAt(1)
    ok(trC.fruit.kind === 'cherry' && stepFruit(trC, false, { x: FRUIT_POS.x, y: FRUIT_POS.y }) === 100, 'the round-1 cherry still pays 100')
    ok(stepFruit(dropAt(11), false, { x: 0, y: 0 }) === 0 && dropAt(11).fruit.points === 2000,
        'late rounds cycle back to the 2000-point bell')

    // energizer decay: monotone, reaches zero, and round 14 really cannot frighten
    const e = Array.from({ length: 20 }, (_, i) => energizerTicks(i + 1))
    ok(e.every((v, i) => i === 0 || v <= e[i - 1]), 'the energizer window never grows', e.join(','))
    ok(e[13] === 0 && e[19] === 0, 'the fright is gone entirely from round 14', `r14=${e[13]} r20=${e[19]}`)
    const eatPower = (round) => {
        const map = cloneMap()
        map[23][13] = 3
        const gs = { map, pacman: { x: 14, y: 23, dir: { ...V.left }, nextDir: { ...V.left }, progress: 0, speed: 0.15, poweredUp: false, powerTimer: 0 }, score: 0, round }
        let ate = null
        for (let i = 0; i < 20 && !ate; i++) ate = stepPlayer(gs, [])
        return { ate, ...gs.pacman, score: gs.score }
    }
    const p1 = eatPower(1), p14 = eatPower(14)
    ok(p1.ate === 'power' && p1.poweredUp && p1.powerTimer === POWER_TICKS, 'round 1 still lights the whole town blue')
    ok(p14.ate === 'power' && p14.score === 50 && !p14.poweredUp, 'round 14: the pellet scores 50 and frightens nobody', `score ${p14.score} up ${p14.poweredUp}`)
    const p5 = eatPower(5)
    ok(p5.poweredUp && p5.powerTimer === energizerTicks(5) && p5.powerTimer < POWER_TICKS, 'a mid round gets the shorter window', `${p5.powerTimer}`)

    // component wiring: the live loop must actually ride these laws
    const src = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/stepFruit\(fruitTr,[\s\S]{0,400}, round\)/.test(src), 'the live fruit step carries the round')
    ok(/stepGhost\(g, gs, rand/.test(src), 'ghosts step on the live gs (score stage reaches them)')
    ok(/phase === 'brief' && phaseT >= BRIEF_TICKS[\s\S]{0,80}?round\+\+/.test(src) && /round = 1/.test(src),
        'the round advances when the brief ends (the ladder climbs) and resets at human start')
    ok(/round: round/.test(src), 'the production report carries the round')
    ok(/speedStage\(gs\.score\)/.test(src), 'the report/debug read the live score stage')
    // #9546 — HIGH SCORE + the terminal that returns to attract: the house
    // slot, banked at the terminal, never touched by the sim or the demo.
    ok(/let topScore = 0[\s\S]{0,220}?localStorage\.getItem\('arcade\.pacman\.top'\)/.test(src) &&
        /catch \{ \/\* private mode \*\/ \}/.test(src),
        'high score loads from the house slot at mount (private-mode safe)')
    ok(/if \(!isAttractMode && gs\.score > topScore\)[\s\S]{0,240}?localStorage\.setItem\('arcade\.pacman\.top'/.test(src),
        'the terminal banks the high score; attract never writes, the compare guards the repeat')
    ok(/overT >= OVER_HOLD[\s\S]{0,40}?returnToAttract\(\)/.test(src) && !/rand\(\) < 0\.05/.test(src),
        'game over holds then returns to attract — the random self-restart dead end is gone')
    ok(/HIGH SCORE: \$\{topScore\}/.test(src) && /HIGH SCORE \$\{topScore\}/.test(src) && /NEW RECORD!/.test(src),
        'the HUD, the attract card and the terminal screens all carry the chase')
}

// --------------------------------------------- the pen's dot gates (#12396) ----
// The cabinet's level-1 law: the house's first three are released by dots
// eaten (Pinky 0, Inky 30, Clyde 60), with a stall budget behind each gate —
// the budgets reuse the pre-#12396 per-ghost house timers, so total silence
// paces exactly as the old absolute clock did. Eaten-ghost re-entry stays
// ungated. Pure: the gate law draws no dice, the seed stream is intact.
console.log("pen gates: dots eaten release the house, the stall budget behind (#12396)")
{
    ok(PEN_DOT_GATES.pinky === 0 && PEN_DOT_GATES.inky === 30 && PEN_DOT_GATES.clyde === 60,
        'the published level-1 gates: Pinky 0, Inky 30, Clyde 60', JSON.stringify(PEN_DOT_GATES))
    ok(PEN_STALL_TICKS.pinky === 120 && PEN_STALL_TICKS.inky === 360 && PEN_STALL_TICKS.clyde === 600,
        "the stall budgets reuse the repo's per-ghost house timers", JSON.stringify(PEN_STALL_TICKS))
    const mkPen = (type, x) => ({
        id: 2, x, y: 14, color: '#fff', path: [], progress: 0, speed: 0.075,
        state: 'pen', type, penTimer: 9999, penGate: true, nextDir: null
    })
    const gsOf = (dots) => ({ map: cloneMap(), pacman: { ...makePacman(), x: 1, y: 4 }, ghosts: [], dotsEaten: dots })
    let draws = 0
    const quietRand = () => { draws++; return 0.5 }

    // the gate law: Pinky's gate is 0 — the house opens with the round; Inky
    // holds at zero dots and leaves at 30; Clyde holds at 30 and leaves at 60
    draws = 0
    const gPinky = mkPen('pinky', 13)
    const gInky = mkPen('inky', 12)
    const gClyde = mkPen('clyde', 15)
    const gs0 = gsOf(0)
    stepGhost(gPinky, gs0, quietRand, {})
    ok(gPinky.state === 'exiting' && gPinky.penGate === false, "Pinky's gate is 0 — released on the round's first tick", gPinky.state)
    stepGhost(gInky, gs0, quietRand, {})
    ok(gInky.state === 'pen', 'Inky stays home at zero dots (an absolute clock would have been ticking)', gInky.state)
    gs0.dotsEaten = 30
    stepGhost(gInky, gs0, quietRand, {})
    ok(gInky.state === 'exiting' && gInky.penGate === false, '30 dots eaten releases Inky — the gate, not the timer', gInky.state)
    stepGhost(gClyde, gs0, quietRand, {})
    ok(gClyde.state === 'pen', 'Clyde stays home at 30 dots — his gate is 60', gClyde.state)
    gs0.dotsEaten = 60
    stepGhost(gClyde, gs0, quietRand, {})
    ok(gClyde.state === 'exiting', '60 dots eaten releases Clyde', gClyde.state)
    ok(draws === 0, 'the gate law draws no dice — the seed stream is intact', `${draws}`)

    // the stall backstop: a passive player still empties the house — total
    // silence releases Inky on exactly the old 360-tick pacing
    const gSilent = mkPen('inky', 12)
    const gsSilent = gsOf(0)
    let silentAt = -1
    for (let t = 1; t <= 400 && gSilent.state === 'pen'; t++) {
        stepGhost(gSilent, gsSilent, quietRand, {})
        if (gSilent.state !== 'pen') silentAt = t
    }
    ok(silentAt === 360, 'total silence releases Inky on its 360-tick stall budget — the old absolute pacing', `${silentAt}`)

    // the stall timer is a BACKSTOP, not an absolute clock: eating restarts it
    const gNibble = mkPen('inky', 12)
    const gsNibble = gsOf(0)
    for (let t = 0; t < 300; t++) stepGhost(gNibble, gsNibble, quietRand, {})
    gsNibble.dotsEaten = 5 // the player eats one dot
    stepGhost(gNibble, gsNibble, quietRand, {})
    ok(gNibble.state === 'pen' && gNibble.penStall === 0, 'a dot eaten mid-stall restarts the budget (gate not met — stays home)', `stall=${gNibble.penStall}`)
    for (let t = 0; t < 300; t++) stepGhost(gNibble, gsNibble, quietRand, {})
    ok(gNibble.state === 'pen', 'the budget restarted — 300+300 mixed ticks do NOT release (an absolute clock would have)', gNibble.state)

    // eaten-ghost re-entry is NOT gated — the cabinet regenerates eyes on the
    // fixed timer (the pre-#12396 path, byte-identical)
    const gEyes = { id: 1, x: 13, y: 14, color: '#ff0000', path: [], progress: 0, speed: 0.08, state: 'pen', type: 'clyde', penTimer: 5, nextDir: null }
    const gsNone = gsOf(0) // zero dots — a gated Clyde would hold forever
    for (let t = 0; t < 5; t++) stepGhost(gEyes, gsNone, quietRand, {})
    ok(gEyes.state !== 'pen', 're-entered eyes leave on the fixed timer, ungated', gEyes.state)

    // the fallback: a hand-built gs without dotsEaten reads zero dots — the
    // gates hold and the stall budgets still empty the house, so seed-pinned
    // replays keep their pacing (the gs.ghosts precedent of #12380)
    const gBare = mkPen('clyde', 15)
    const gsBare = { map: cloneMap(), pacman: { ...makePacman() }, ghosts: [] }
    let bareAt = -1
    for (let t = 1; t <= 650 && gBare.state === 'pen'; t++) {
        stepGhost(gBare, gsBare, quietRand, {})
        if (gBare.state !== 'pen') bareAt = t
    }
    ok(bareAt === 600, "no dotsEaten on gs reads as zero — Clyde's 600-tick budget still empties the house", `${bareAt}`)

    // wiring: the component feeds the counter every tick, and BOTH the factory
    // and the respawn arm the gates (the gs.ghosts precedent of #12380)
    const pxc = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/gs\.dotsEaten = fruitTr\.pellets/.test(pxc), 'the component feeds gs.dotsEaten from fruitTr.pellets (#12396)')
    ok((pxc.match(/penGate: true/g) || []).length === 3, "the factory arms the house's three gates")
    ok((pxc.match(/penGate = true/g) || []).length === 3, 'the respawn re-arms the three gates')
}

// ------------------------------------------------------- watch (#3679) ----
// The attract autopilot's panic horizon must track the #3661 ladder: a fixed
// 8 tiles reacts too late to the ×1.2 late-stage ghosts (pacwatchdrive measured
// 10.3 captures/min at stage 4 pre-fix). Horizon = 8 + 2·stage; stage 0 keeps
// the classic 8 exactly. Survival is judged on matched dice — same seed, same
// ghost stream, horizon the only difference — swept over twelve boards.
console.log('watch: panic horizon scales with the ladder (#3679)')
{
    const hz = [0, 1, 2, 3].map(watchHorizon)
    ok(hz.join(',') === '8,10,12,14', 'the panic horizon widens 2 tiles per stage from the old 8', hz.join(','))
    ok(watchHorizon(null) === 8 && watchHorizon(undefined) === 8, 'stage-less callers keep the old horizon 8')

    const ghostsAt = () => ([
        { id: 1, x: 13, y: 11, color: '#ff0000', path: [], progress: 0, speed: 0.08, state: 'chase', type: 'blinky', penTimer: 0 },
        { id: 2, x: 13, y: 14, color: '#ffb8ff', path: [], progress: 0, speed: 0.075, state: 'pen', type: 'pinky', penTimer: 120 },
        { id: 3, x: 12, y: 14, color: '#00ffff', path: [], progress: 0, speed: 0.07, state: 'pen', type: 'inky', penTimer: 360 },
        { id: 4, x: 15, y: 14, color: '#ffb852', path: [], progress: 0, speed: 0.06, state: 'pen', type: 'clyde', penTimer: 600 },
    ])
    const resetPos = (pac, ghosts) => {
        Object.assign(pac, makePacman())
        const fresh = ghostsAt()
        ghosts.forEach((g, i) => Object.assign(g, { x: fresh[i].x, y: fresh[i].y, state: fresh[i].state, progress: 0, penTimer: fresh[i].penTimer }))
    }
    // the attract decision, mirroring index.jsx: panic inside the horizon, else
    // nearest energizer, else nearest dot, else a random legal move
    const attractDir = (map, pac, ghosts, hzn, rand) => {
        const mapX = Math.round(pac.x), mapY = Math.round(pac.y)
        const chase = ghosts.find(g => g.state === 'chase' && Math.sqrt(Math.pow(g.x - mapX, 2) + Math.pow(g.y - mapY, 2)) < hzn)
        if (chase) return safeMove(map, pac, ghosts, mapX, mapY)
        const pw = bfsDir(map, mapX, mapY, 'power')
        if (pw && !pac.poweredUp) return pw
        const dot = bfsDir(map, mapX, mapY, 'dot')
        if (dot) return dot
        const moves = validMoves(map, mapX, mapY)
        return moves.length ? moves[Math.floor(rand() * moves.length)] : { x: 0, y: 0 }
    }
    // 120 s of attract on a stage-4 board (score pinned at 5000): returns captures
    const attractRide = (seed, ticks, hznOf, board) => {
        const map = board()
        const pacman = makePacman()
        const gs = { map, pacman, score: 5000 }
        const ghosts = ghostsAt()
        const rand = seedRng(seed)
        let hits = 0
        for (let i = 0; i < ticks; i++) {
            if (pacman.poweredUp && --pacman.powerTimer <= 0) {
                pacman.poweredUp = false
                ghosts.forEach(g => { if (g.state === 'scared') g.state = 'chase' })
            }
            if (pacman.progress === 0) {
                pacman.nextDir = attractDir(map, pacman, ghosts, hznOf(speedStage(gs.score)), rand)
                pacman.dir = pacman.nextDir || pacman.dir
            }
            const eaten = stepPlayer(gs, [])
            // #5087: the mirror rides the shipping pellet branch — instant
            // reversal + colour, not just a recolour.
            if (eaten === 'power' && pacman.poweredUp) frighten(ghosts)
            if (mazeCleared(map)) {
                for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) map[r][c] = MAP[r][c]
                resetPos(pacman, ghosts)
                continue
            }
            gs.ghosts = ghosts // #12380: the component feeds inky's vector every tick — mirror it
            ghosts.forEach(g => stepGhost(g, gs, rand, { eat: () => {}, hit: () => { hits++; resetPos(pacman, ghosts) } }))
        }
        return hits
    }
    const seeds = [3679, 12, 77, 505, 101, 202, 303, 404, 5050, 616, 727, 7]
    // #5087 RECALIBRATION (harness-only): the energizer cascade — instant
    // reversal plus the house re-opening blue — gives a good driver practical
    // immunity on full boards. Measured 2026-12-06: on these twelve seeds BOTH
    // horizon arms now ride 120 s with zero captures (pre-#5087 the same ride
    // died 5–13 per board), so the horizon differential cannot be measured
    // where the cascade rules. The sweep therefore runs on CLEAN boards — the
    // lab map only, energizers swept out; the game's own MAP is untouched,
    // stepGhost still rides #5087's blue re-emerge, and frighten simply never
    // fires because no pellet sits on the board. Measured: tuned 44 vs
    // fixed-8 124 (margin 80, was >= 3 pre-#5087).
    const stripPower = () => {
        const m = cloneMap()
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (m[r][c] === 3) m[r][c] = 0
        return m
    }
    let tunedHits = 0, fixedHits = 0
    for (const s of seeds) {
        tunedHits += attractRide(s, 7200, (st) => watchHorizon(st), stripPower)
        fixedHits += attractRide(s, 7200, () => 8, stripPower)
    }
    ok(tunedHits <= fixedHits - 20, 'matched dice: the wider horizon saves lives on the twelve-board sweep', `tuned ${tunedHits} vs fixed-8 ${fixedHits}`)
    ok(tunedHits >= 1 && tunedHits <= 60, 'the autopilot still gets caught, and rarely (a coward horizon is not the fix)', `${tunedHits}/12 boards × 120 s`)
}

// --------------------------------------------- tunnel-crawl rumble (#3677) ----
console.log('tunnel-crawl rumble: rising edge, pulse cadence, house silence (#3677)')
{
    const mk = (x, y, state = 'chase') => ({ id: 1, x, y, color: '#ff0000', path: [], progress: 0, speed: 0.08, state, type: 'blinky', penTimer: 0 })
    // rising edge: the tick a ghost enters the crawl zone is the first voice
    const tr1 = makeTunnelRumble()
    ok(stepTunnelRumble(tr1, [mk(3, TUNNEL_ROW)]) === true, 'a ghost on the mouth fires the rumble at once')
    ok(stepTunnelRumble(tr1, [mk(3, TUNNEL_ROW)]) === false, 'the second tick stays quiet (entering is the event, not hovering)')
    // sustained crawl: with a 30-tick pulse the 0.5 s bursts never gap — 60
    // ticks inside must give exactly the two scheduled pulses, no spam
    const tr2 = makeTunnelRumble()
    const fires = []
    for (let t = 0; t < 60; t++) if (stepTunnelRumble(tr2, [mk(4, TUNNEL_ROW)])) fires.push(t)
    ok(RUMBLE_PULSE === 30, 'the pulse period matches the rumble burst length', `PULSE=${RUMBLE_PULSE}`)
    ok(fires.join(',') === '0,30', 'a ghost riding the mouth pulses once per 0.5 s', `fires at ${fires.join(',') || 'never'}`)
    // silence conditions: no ghosts, house interior, other rows
    const tr3 = makeTunnelRumble()
    ok(stepTunnelRumble(tr3, []) === false, 'empty world stays silent')
    ok(stepTunnelRumble(tr3, [mk(13, TUNNEL_ROW)]) === false, 'the ghost-house span of row 14 never rumbles')
    ok(stepTunnelRumble(tr3, [mk(3, 12)]) === false, 'a ghost off the tunnel row never rumbles')
    // exit and re-entry is a NEW edge — the law re-voices
    const tr4 = makeTunnelRumble()
    stepTunnelRumble(tr4, [mk(3, TUNNEL_ROW)])          // enter (fires)
    for (let t = 0; t < 40; t++) stepTunnelRumble(tr4, [mk(3, TUNNEL_ROW)]) // crawl (quiet, then pulse)
    for (let t = 0; t < 10; t++) ok(stepTunnelRumble(tr4, [mk(3, 12)]) === false, `off-tunnel tick ${t} stays silent`)
    ok(stepTunnelRumble(tr4, [mk(24, TUNNEL_ROW)]) === true, 're-entering the mouth fires a fresh edge')
    // the crawl law is state-uniform, so is its voice: dead eyes crossing
    // the tunnel still count (they DO crawl — 0.5 stacks on the 3× boost)
    ok(stepTunnelRumble(makeTunnelRumble(), [mk(3, TUNNEL_ROW, 'dead')]) === true, 'a dead ghost in the tunnel voices too')
    // purity: the tracker reads ghosts, never writes them (sim identity)
    const g5 = mk(3, TUNNEL_ROW)
    const snap = JSON.stringify(g5)
    stepTunnelRumble(makeTunnelRumble(), [g5])
    ok(JSON.stringify(g5) === snap, 'the tracker never mutates ghost state (round-1 identity safe)')
    // component wiring: the live loop rides the tracker and the rumble exists
    const src = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/stepTunnelRumble\(rumbleTr, ghosts\)/.test(src), 'the live loop drives the rumble tracker every tick')
    ok(/playFilteredNoise\(/.test(src), 'the rumble is synthesized (AudioController filtered noise)')
}

// ---------------------------------------------------------- the siren (#9377) ----
console.log('the siren: eaten-fraction climb, fright band, eyes silence (#9377)')
{
    // the mode law: silence once every ghost is eyes; fright while the
    // energizer burns; the climb warble in between
    ok(sirenMode(TOTAL_PELLETS, 0, true) === 'normal', 'a live board with hunters warbles')
    ok(sirenMode(TOTAL_PELLETS, 300, true) === 'fright', 'the fright band rides the energizer window')
    ok(sirenMode(0, 0, false) === 'silent', 'an all-eyes board falls silent')
    ok(sirenMode(0, 300, false) === 'silent', 'silence wins over fright — no hunter left to chase')
    // the eaten fraction: 0 on a full board, 1 on an empty one, clamped
    ok(sirenEaten(TOTAL_PELLETS, TOTAL_PELLETS) === 0, 'a full board has eaten nothing')
    ok(sirenEaten(0, TOTAL_PELLETS) === 1, 'an empty board has eaten everything')
    ok(sirenEaten(-5, TOTAL_PELLETS) === 1 && sirenEaten(9999, TOTAL_PELLETS) === 0, 'the fraction clamps')
    // the tempo law: fewer dots, faster warble; the fright band is faster still
    ok(sirenPulseEvery(TOTAL_PELLETS, TOTAL_PELLETS, 'normal') > sirenPulseEvery(0, TOTAL_PELLETS, 'normal'),
        'the warble quickens as the dots run out')
    ok(sirenPulseEvery(120, TOTAL_PELLETS, 'fright') < sirenPulseEvery(120, TOTAL_PELLETS, 'normal'),
        'the fright band pulses faster than the climb warble')
    // the pitch law: fewer dots, higher warble; the fright band sits above it
    ok(sirenFreq(0, TOTAL_PELLETS, 'normal', 1) > sirenFreq(TOTAL_PELLETS, TOTAL_PELLETS, 'normal', 1),
        'the warble climbs in pitch as the dots run out')
    ok(sirenFreq(120, TOTAL_PELLETS, 'fright', 1) > sirenFreq(TOTAL_PELLETS, TOTAL_PELLETS, 'normal', 1),
        'the fright band sits above the climb warble')
    ok(sirenFreq(120, TOTAL_PELLETS, 'normal', 3) > sirenFreq(120, TOTAL_PELLETS, 'normal', 1),
        'later rounds lift the base (the arcade per-level siren)')
    // the pulse machine: fires at once, then on the cadence; `up` alternates
    const tr = makeSiren()
    const st = (dotsLeft, power = 0) => ({ dotsLeft, dotsTotal: TOTAL_PELLETS, power, hunting: true, round: 1 })
    const fires = []
    for (let t = 0; t < 120; t++) { const f = stepSiren(tr, st(TOTAL_PELLETS)); if (f) fires.push({ t, up: f.up, freq: f.freq, every: f.every }) }
    ok(fires[0]?.t === 0, 'the warble voices the tick play begins')
    ok(fires.length >= 3 && fires.every((f, i) => i === 0 || f.t - fires[i - 1].t === f.every),
        'the warble holds its cadence', `fires=${fires.length}`)
    ok(fires[0].up !== fires[1].up, 'the two tones alternate (the oh-oh)')
    ok(fires[0].freq === sirenFreq(TOTAL_PELLETS, TOTAL_PELLETS, 'normal', 1), 'the full board sings the low band')
    // silence: no fires, and the cadence resets so play resumes at once
    const tr2 = makeSiren()
    stepSiren(tr2, st(TOTAL_PELLETS))
    ok(stepSiren(tr2, { ...st(0), hunting: false }) === null && tr2.mode === 'silent', 'all-eyes silence the bed')
    ok(stepSiren(tr2, st(TOTAL_PELLETS)) !== null, 'the bed resumes at once when a hunter returns')
    // purity: two trackers over one input sequence sing identically; the
    // state object is read, never written (sim identity, seed stream safe)
    const a = makeSiren(), b = makeSiren()
    const seqA = [], seqB = []
    for (let t = 0; t < 200; t++) {
        const s = { dotsLeft: TOTAL_PELLETS - Math.floor(t / 4), dotsTotal: TOTAL_PELLETS, power: t > 150 ? 200 : 0, hunting: t < 190, round: 1 }
        const fa = stepSiren(a, s), fb = stepSiren(b, s)
        seqA.push(fa ? `${fa.mode}${fa.up}${fa.freq}` : '-')
        seqB.push(fb ? `${fb.mode}${fb.up}${fb.freq}` : '-')
    }
    ok(seqA.join('|') === seqB.join('|'), 'the siren is deterministic — two rides sing identically')
    const s3 = { dotsLeft: 100, dotsTotal: TOTAL_PELLETS, power: 0, hunting: true, round: 2 }
    const snap = JSON.stringify(s3)
    stepSiren(makeSiren(), s3)
    ok(JSON.stringify(s3) === snap, 'stepSiren never writes its state (round-1 identity safe)')
    ok(TOTAL_PELLETS > 200, 'the board carries a full pellet count', `TOTAL_PELLETS=${TOTAL_PELLETS}`)
    // component wiring: the live loop rides the tracker and the bed is synthesized
    const src = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/stepSiren\(sirenTr, \{/.test(src), 'the live loop drives the siren every tick')
    ok(/phase === '' && !deathTr && !gameOver/.test(src), 'the bed rests through the collapse, READY! and the round-lift')
    ok(/siren: sirenTr\.mode/.test(src) && /playSweep\(f,/.test(src), 'the fires are synthesized as warble sweeps and read by QA')
}

// ------------------------------------- clear, briefs, cues & tell (#3667) ----
console.log('round clear, intermission briefs, fruit cues & stage tell (#3667)')
{
    // mazeCleared: dots AND energizers must go
    ok(!mazeCleared(cloneMap()), 'a fresh maze is not cleared')
    const bare = cloneMap()
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (bare[r][c] === 2) bare[r][c] = 0
    ok(!mazeCleared(bare), 'one forgotten energizer holds the round open')
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (bare[r][c] === 3) bare[r][c] = 0
    ok(mazeCleared(bare), 'dots and energizers all gone — the maze is cleared')

    // the arcade plays the two comic shorts after rounds 1 and 2 — only those
    ok(briefForRound(1) && briefForRound(2), 'rounds 1 and 2 earn the intermission brief')
    ok(briefForRound(3) && briefForRound(14), 'every round earns the short — the arcade ran a story screen after every level (#12400)')

    // scene machine — deterministic, monotone, clamped
    const f0 = intermissionFrame(0)
    const fEnd = intermissionFrame(BRIEF_TICKS)
    ok(f0.phase === 'chase' && f0.hop === 0 && f0.blinkyTilt === 0, 'the short opens on the chase')
    ok(f0.pacX < f0.blinkyX, 'Blinky outruns Pac at the flag')
    let mono = true, prevX = -1
    for (let t = 0; t <= BRIEF_TICKS + 60; t++) {
        const fr = intermissionFrame(t)
        if (fr.pacX < prevX - 1e-9) mono = false
        prevX = fr.pacX
    }
    ok(mono, 'Pac never runs backwards across the scene')
    ok(fEnd.pacX > fEnd.blinkyX, 'Pac finishes ahead of the tripped ghost')
    ok(JSON.stringify(fEnd) === JSON.stringify(intermissionFrame(BRIEF_TICKS + 777)),
        'u clamps — the frame past the end equals the end frame')
    ok(JSON.stringify(intermissionFrame(200)) === JSON.stringify(intermissionFrame(200)),
        'the scene is dice-free: same tick, same frame')
    let hopPeak = 0
    for (let t = 0; t <= BRIEF_TICKS; t++) hopPeak = Math.max(hopPeak, intermissionFrame(t).hop)
    ok(hopPeak > 0.95, 'Pac is airborne over Blinky — the hop arcs to full', `peak ${hopPeak.toFixed(2)}`)
    ok(intermissionFrame(Math.round(BRIEF_TICKS * 0.55)).blinkyTilt === 1, 'Blinky is flat on his side mid-leap')
    ok(intermissionFrame(Math.round(BRIEF_TICKS * 0.8)).blinkyTilt === 0, 'Blinky is up and chasing again by the end')

    // #12429: the panel cycle — pure frame sets rotating by the round,
    // the classic hop kept as round 1's identity and the default argument.
    // #12434 gap 1: the cycle carries four — the text story screen rides
    // fourth ((round-1)%4).
    ok(intermissionVariant(1) === 0 && intermissionVariant(2) === 1 && intermissionVariant(3) === 2 &&
        intermissionVariant(4) === 3 && intermissionVariant(5) === 0 && intermissionVariant(10) === 1,
        'the panel keys off the round ((round-1)%4): round 1 keeps the classic hop, the story screen rides fourth')
    ok(JSON.stringify(intermissionFrame(200)) === JSON.stringify(intermissionFrame(200, 0)),
        'no variant argument IS the classic hop — byte-identical (identity floor)')
    for (const v of [0, 1, 2]) {
        ok(JSON.stringify(intermissionFrame(137, v)) === JSON.stringify(intermissionFrame(137, v)),
            `panel ${v} is deterministic at one tick`)
        ok(JSON.stringify(intermissionFrame(BRIEF_TICKS + 99, v)) === JSON.stringify(intermissionFrame(BRIEF_TICKS, v)),
            `panel ${v} clamps at the tail`)
        ok(JSON.stringify(intermissionFrame(-77, v)) === JSON.stringify(intermissionFrame(0, v)),
            `panel ${v} clamps at the head`)
        const seen = new Set()
        let peak = 0
        let inside = true
        for (let t = 0; t <= BRIEF_TICKS; t += 5) seen.add(intermissionFrame(t, v).phase)
        for (let t = 0; t <= BRIEF_TICKS; t += 3) peak = Math.max(peak, intermissionFrame(t, v).hop)
        for (let t = 0; t <= BRIEF_TICKS; t += 11) {
            const fr = intermissionFrame(t, v)
            if (!(fr.pacX >= 0 && fr.pacX <= 1 && fr.blinkyX >= 0 && fr.blinkyX <= 1 && fr.hop >= 0 && fr.hop <= 1)) inside = false
        }
        ok(seen.size === 3, `panel ${v} visits all three beats`, [...seen].join('/'))
        ok(peak > 0.9, `panel ${v} carries a real leap`, peak.toFixed(2))
        ok(inside, `panel ${v} keeps every actor inside the draw box`)
    }
    // #12434 gap 1: the text story screen — pure, clamped, in-box, and the
    // lines reveal in order. It carries no leap: the type IS the panel.
    ok(JSON.stringify(intermissionFrame(137, 3)) === JSON.stringify(intermissionFrame(137, 3)),
        'panel 3 is deterministic at one tick')
    ok(JSON.stringify(intermissionFrame(BRIEF_TICKS + 99, 3)) === JSON.stringify(intermissionFrame(BRIEF_TICKS, 3)),
        'panel 3 clamps at the tail')
    ok(JSON.stringify(intermissionFrame(-77, 3)) === JSON.stringify(intermissionFrame(0, 3)),
        'panel 3 clamps at the head')
    let storyMono = true, prevStory = 0, storyInside = true, storyPeak = 0
    for (let t = 0; t <= BRIEF_TICKS; t += 7) {
        const fr = intermissionFrame(t, 3)
        if (fr.story < prevStory) storyMono = false
        prevStory = fr.story
        storyPeak = Math.max(storyPeak, fr.hop)
        if (!(fr.pacX >= 0 && fr.pacX <= 1 && fr.blinkyX >= 0 && fr.blinkyX <= 1)) storyInside = false
    }
    ok(storyMono && prevStory === 4, 'the story screen reveals its four lines in order, never backwards')
    ok(storyInside && storyPeak === 0, 'panel 3 keeps every actor inside the draw box — and carries no leap')
    ok(intermissionFrame(100, 3).story >= 1 && intermissionFrame(100, 0).story === undefined &&
        intermissionFrame(100, 1).story === undefined && intermissionFrame(100, 2).story === undefined,
        'only the story screen carries the story lines')
    const mid = [0, 1, 2, 3].map(v => JSON.stringify(intermissionFrame(180, v)))
    ok(mid[0] !== mid[1] && mid[1] !== mid[2] && mid[0] !== mid[2] && mid[2] !== mid[3] && mid[0] !== mid[3] && mid[1] !== mid[3],
        'the four panels never read the same at mid-short — the run never repeats a panel')
    ok(intermissionFrame(100, 1).night === 1 && intermissionFrame(100, 0).night === undefined &&
        intermissionFrame(100, 2).night === undefined, 'only the night panel wears the night sky')
    ok(intermissionFrame(100, 2).pellet === 1 && intermissionFrame(300, 2).pellet === 0 &&
        intermissionFrame(100, 0).pellet === undefined, 'the energizer waits, then Blinky eats it at mid-short')
    ok(intermissionFrame(300, 2).scared === 1 && intermissionFrame(100, 2).scared === 0 &&
        intermissionFrame(300, 0).scared === undefined, 'the eaten ghost turns and panics (panel 2 only)')
    ok(intermissionFrame(100, 2).ghostDir === -1 && intermissionFrame(300, 2).ghostDir === 1,
        'the charger faces left, the panic faces right')

    // fruit cues: cherry keeps the EXACT old two-tone; value only grows the cue
    ok(fruitEatTones('cherry').join(',') === '1200,1600', 'the round-1 cherry keeps the classic two-tone (identity)')
    const ladderKinds = ['cherry', 'strawberry', 'peach', 'galaxian', 'bell', 'key']
    const counts = ladderKinds.map(k => fruitEatTones(k).length)
    const tops = ladderKinds.map(k => Math.max(...fruitEatTones(k)))
    ok(counts.every((v, i) => i === 0 || v >= counts[i - 1]), 'cue length never shrinks as the fruit climbs', counts.join(','))
    ok(tops.every((v, i) => i === 0 || v > tops[i - 1]), 'the top pitch climbs with the value', tops.join(','))
    ok(fruitEatTones(undefined).join(',') === fruitEatTones('cherry').join(','), 'an unknown kind falls back to cherry')

    // stepFruit hands the eat hook the KIND (the component drives the arpeggio from it)
    const trK = makeFruitTracker()
    for (let i = 1; i <= 70; i++) stepFruit(trK, true, { x: 0, y: 0 }, {}, 9)
    let kindSeen = null
    const paidK = stepFruit(trK, false, { x: FRUIT_POS.x, y: FRUIT_POS.y }, { eat: k => { kindSeen = k } }, 9)
    ok(paidK === 5000 && kindSeen === 'key', 'eating the round-9 key pays 5000 and hands the cue the kind', `${paidK}/${kindSeen}`)

    // component wiring: the live loop runs the phase machine and the cues
    const src2 = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/if \(mazeCleared\(map\)\) \{/.test(src2), 'the live loop notices a clear the tick it happens')
    ok(/phase = 'freeze'/.test(src2) && /briefForRound\(round\)/.test(src2), 'a clear lifts through freeze, and every round routes to the brief (#12400)')
    ok(/phase === 'brief' && phaseT >= BRIEF_TICKS/.test(src2) && /intermissionFrame\(phaseT, intermissionVariant\(round\)\)/.test(src2),
        'the brief runs on world ticks and paints the round-keyed panel (#12429)')
    ok(/if \(phase\) \{[\s\S]{0,700}?return\s*\n\s*\}/.test(src2), 'the world does not step while a phase runs')
    ok(/eat: \(kind\) => \{[\s\S]{0,240}fruitEatTones\(kind\)/.test(src2), 'the live fruit cue is driven by the eaten kind')
    ok(/if \(stNow > lastStage\) \{\s*\n\s*stageFlash = 30/.test(src2), 'a stage climb pulses the HUD (a tell, not just audio)')
    // #12667: the tell rides where the eye is — the SCORE row and the maze
    // edge — not only the bottom ROUND row the player is not watching.
    ok(/stageFlash > 0 \? '#ffe14a' : '#ffffff'/.test(src2) && /hudY - 6 - \(stageFlash > 0 \? 2 : 0\)/.test(src2),
        'the SCORE row carries the stage-lift tell where the eye is (#12667)')
    ok(/if \(stageFlash > 0 && !isAttractMode\) \{/.test(src2) && /rgba\(255, 225, 74, \$\{\(0\.85 \* stageFlash\) \/ 30\}\)/.test(src2),
        'the maze edge frames the stage lift, decaying over the flash, never on attract (#12667)')
    ok(/if \(!isAttractMode\) \{[\s\S]{0,900}?SCORE: \$\{gs\.score\}/.test(src2), 'attract never paints the live HUD (#4190)')
    ok(/lastStage = 0; stageFlash = 0/.test(src2), 'a human start clears the tell state')
}

// #4194: period-peach pellets, not cold UI white — food against blue walls.
console.log('pellets: period peach, not cold white')
{
    const src = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    // #6000: window widened 250 -> 2000 — the energizer's breath halo and its
    // law comment sit between the tile test and the crisp fill now; the law
    // (peach family, crisp fill present) is unchanged, and a cold-white mutant
    // still dies.
    ok(/ctx\.fillStyle = '#ffb8ae'[\s\S]{0,600}?map\[r\]\[c\] === 3[\s\S]{0,2000}?fillStyle = '#ffd2b0'/.test(src),
        'dots and energizer drawn in the period peach family (#4194)')
    ok(!/Dots[\s\S]{0,60}?fillStyle = '#ffffff'/.test(src), 'pellets are not cold white (#4194)')
    // #5678 law, pinned at source: the blink gate rides tickN, untouched by #6000.
    ok(/map\[r\]\[c\] === 3[\s\S]{0,600}?Math\.floor\(tickN \/ 12\) % 2 === 0/.test(src),
        'the energizer blink still rides the world clock (#5678)')
    // #6000: the breath halo exists, is world-clock driven and peach-family.
    ok(/const breath = 0\.5 \+ 0\.5 \* Math\.sin\(tickN \/ 4\)[\s\S]{0,900}?rgba\(255, 205, 170/.test(src),
        'the energizer breath halo is peach-family and rides tickN (#6000)')
}

// #5063 (art pass, gap 1): the wedge gets its face — ONE bead helper across
// the whole stroke language, so the hero can never regress to a bare wedge.
console.log('the hero has a face (#5063)')
{
    const src = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/const drawPacEye = \(ctx, px, py, angle, r\)/.test(src), 'the bead helper exists (one stroke language)')
    ok((src.match(/drawPacEye\(ctx,/g) || []).length === 3,
        'play wedge, brief glyph and life icons all wear the bead', `${(src.match(/drawPacEye\(ctx,/g) || []).length} calls`)
    ok(/drawPacEye\(ctx, px, py, angle, pacRadius\)/.test(src), 'the play wedge wears its bead at the drawn radius')
    ok(/const ea = angle === Math\.PI \? angle \+ 0\.62 : angle - 0\.62/.test(src),
        'the bead rotates with the heading and mirrors on the left face')
}

// --------------------------------------------------- the energizer bites (#5087) ----
// The arcade turns the tables INSTANTLY: eating an energizer flips every
// out-of-pen ghost (the player's #472 180 law mirrored), catches escalate
// 200/400/800/1600 across one frighten window, and the house re-opens BLUE
// while the power is live — the arcade's 3000-point combination. Laws
// sourced (Wikipedia "Pac-Man" §Gameplay/§Scoring) like #3661; the values
// are this repo's pinned spec.
console.log('the energizer bites: instant reversal, 200→1600 chain, blue re-emerge (#5087)')
{
    const mkG = (x, y, dir, p, state) => ({
        id: 1, x, y, color: '#ff0000', path: [], progress: p, speed: 0.08,
        state, type: 'blinky', penTimer: 0, nextDir: dir ? { ...dir } : null,
    })
    // mid-tile flip mirrors the player's instant-180 position law
    const g = mkG(13, 5, V.right, 0.4, 'chase')
    const posBefore = g.x + g.nextDir.x * g.progress
    frighten([g])
    ok(g.state === 'scared', 'frighten colours a chasing ghost')
    ok(g.nextDir.x === -1 && g.nextDir.y === 0, 'an out-of-pen ghost reverses ON THE SPOT')
    ok(Math.abs(g.progress - 0.6) < 1e-9 && Math.abs((g.x + g.nextDir.x * g.progress) - posBefore) < 1e-9,
        'mid-tile reversal preserves position (tile ref advances, progress mirrors)', `x=${g.x} p=${g.progress}`)
    // at the tile centre the flip is a pure direction swap
    const g2 = mkG(13, 5, V.down, 0, 'chase')
    frighten([g2])
    ok(g2.x === 13 && g2.y === 5 && g2.progress === 0 && g2.nextDir.y === -1,
        'at the tile centre the flip keeps tile and progress')
    // tunnel law: a crawling ghost holds its heading (but still turns scared)
    const g3 = mkG(4, TUNNEL_ROW, V.left, 0.3, 'chase')
    frighten([g3])
    ok(g3.state === 'scared' && g3.nextDir.x === -1 && g3.x === 4 && Math.abs(g3.progress - 0.3) < 1e-9,
        'a ghost in the warp tunnel is direction-locked — it holds its heading')
    // state discipline: pen, funnel and dead ghosts are untouched
    const gPen = mkG(13, 14, V.up, 0, 'pen')
    const gExit = mkG(13, 12, V.up, 0, 'exiting')
    const gDead = mkG(8, 8, V.right, 0.5, 'dead')
    frighten([gPen, gExit, gDead])
    ok(gPen.state === 'pen' && gPen.nextDir.x === 0 && gPen.nextDir.y === -1,
        'a penned ghost holds its state AND its bounce heading')
    ok(gExit.state === 'exiting', 'a ghost in the door funnel holds')
    ok(gDead.state === 'dead' && gDead.nextDir.x === 1, 'dead eyes keep racing home, unfazed')
    // a ghost not yet committed to a heading still turns blue, unharmed
    const g4 = mkG(13, 5, null, 0, 'chase')
    frighten([g4])
    ok(g4.state === 'scared' && g4.nextDir === null && g4.x === 13,
        'a ghost with no heading yet just takes the colour, not a flip')
    // dice-free law: the reversal rolls nothing and reads no clock
    const mvSrc = readFileSync('src/games/Pacman/move.js', 'utf8')
    const fnText = mvSrc.slice(mvSrc.indexOf('export function frighten'), mvSrc.indexOf('export const GHOST_CHAIN'))
    ok(!/\brand\(/.test(fnText) && !/Date\.now/.test(fnText),
        'frighten is dice-free and clock-free — the seed stream rides through')
    // the escalating chain, pure arithmetic
    ok(GHOST_CHAIN.join(',') === '200,400,800,1600', 'the pinned ladder is 200/400/800/1600')
    const tr = makeGhostChain()
    ok(ghostChainEat(tr) === 200 && ghostChainEat(tr) === 400 && ghostChainEat(tr) === 800 && ghostChainEat(tr) === 1600,
        'one frighten window pays 200, 400, 800, 1600')
    ok(ghostChainEat(tr) === 1600, 'the chain caps on the top rung')
    ghostChainReset(tr)
    ok(ghostChainEat(tr) === 200, 'a reset (fresh pellet, death) restarts the chain at 200')
    const tr2 = makeGhostChain()
    ok(ghostChainEat(tr2) + ghostChainEat(tr2) + ghostChainEat(tr2) + ghostChainEat(tr2) === 3000,
        'one energizer tops out at the arcade 3000')
    // the house opens BLUE: an exiting ghost re-emits scared while the power
    // is live — and byte-identical 'chase' when it is not (identity)
    const mkE = () => mkG(13, 12, null, 0, 'exiting')
    const pacOn = { x: 1, y: 5, dir: { x: 1, y: 0 }, progress: 0, poweredUp: true }
    const pacOff = { x: 1, y: 5, dir: { x: 1, y: 0 }, progress: 0, poweredUp: false }
    let ge = mkE(); let t = 0
    while (ge.state === 'exiting' && t < 200) { stepGhost(ge, { map: cloneMap(), pacman: pacOn }, seedRng(5087), {}); t++ }
    ok(ge.state === 'scared', 'a ghost walking out of the door mid-fright re-emits scared (edible)', `state=${ge.state} t=${t}`)
    ge = mkE(); t = 0
    while (ge.state === 'exiting' && t < 200) { stepGhost(ge, { map: cloneMap(), pacman: pacOff }, seedRng(5087), {}); t++ }
    ok(ge.state === 'chase', 'with no power live the door still re-emits chase (identity floor)', `state=${ge.state} t=${t}`)
    // component wiring: the pellet branch runs the law; catches pay the chain;
    // resets ride the pellet and respawn
    const ix = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/frighten\(ghosts\)/.test(ix), 'the pellet branch runs the reversal law')
    ok(/const paid = ghostChainEat\(ghostChain\)/.test(ix) && /gs\.score \+= paid/.test(ix) &&
        !/gs\.score \+= 200\b/.test(ix),
        'catches pay the escalating chain — the flat 200 is gone')
    ok(/popups\.push\(/.test(ix) && /POPUP_TICKS/.test(ix) && /__pacTest/.test(ix),
        'the catch and the fruit post their value cards (#9546)')
    ok((ix.match(/ghostChainReset\(ghostChain\)/g) || []).length === 2,
        'the chain resets on a fresh pellet AND in resetPositions (death/restart)',
        `${(ix.match(/ghostChainReset\(ghostChain\)/g) || []).length} resets`)
}

console.log('scatter waves: the arcade alternation, per-ghost corners (#5095)')
{
    // the pinned table alternates scatter and chase, opening with the
    // arcade's 7-second scatter (level-1 pattern; durations = repo spec)
    const modes = WAVE_TABLE.map(w => w.mode)
    ok(modes.join(',') === 'scatter,chase,scatter,chase,scatter,chase,scatter',
        'the wave table alternates scatter and chase', modes.join(','))
    const ticks = WAVE_TABLE.map(w => w.ticks)
    ok(ticks.join(',') === '420,1200,420,1200,300,1200,300',
        'the pinned durations are the 7s/20s openings', ticks.join(','))

    // the clock is dice-free and flips on exact boundaries
    const w1 = makeWaveTimer(), w2 = makeWaveTimer()
    let flips = 0, prev = waveMode(w1)
    for (let t = 0; t < 5200; t++) { // the table totals 5040 ticks
        stepWave(w1); stepWave(w2)
        const m = waveMode(w1)
        if (m !== prev) { flips++; prev = m }
    }
    ok(waveMode(w2) === prev, 'two wave clocks stay byte-identical (no dice)')
    ok(flips === 7, 'the table flips seven times — the last into the endless chase', `${flips}`)
    ok(w1.i === WAVE_TABLE.length && waveMode(w1) === 'chase', 'after the table the chase never ends', `i=${w1.i}`)
    const w3 = makeWaveTimer()
    for (let t = 0; t < 419; t++) stepWave(w3)
    ok(waveMode(w3) === 'scatter', 'tick 419 is still the opening scatter', waveMode(w3))
    stepWave(w3)
    ok(waveMode(w3) === 'chase', 'tick 420 flips to chase', waveMode(w3))
    resetWave(w3)
    ok(w3.i === 0 && w3.t === 0 && waveMode(w3) === 'scatter', 'resetWave restarts from the opening scatter (the death law)')

    // the four corners: the arcade's assignment, on open, reachable ground
    ok(SCATTER_CORNERS.blinky.x === COLS - 2 && SCATTER_CORNERS.blinky.y === 1 &&
        SCATTER_CORNERS.pinky.x === 1 && SCATTER_CORNERS.pinky.y === 1 &&
        SCATTER_CORNERS.inky.x === COLS - 2 && SCATTER_CORNERS.inky.y === ROWS - 2 &&
        SCATTER_CORNERS.clyde.x === 1 && SCATTER_CORNERS.clyde.y === ROWS - 2,
        'Blinky TR, Pinky TL, Inky BR, Clyde BL — the arcade corners')
    const cmap = cloneMap()
    let open = 0, reachable = 0
    for (const c of Object.values(SCATTER_CORNERS)) {
        if (cmap[c.y][c.x] !== 1) open++
        if (bfsDir(cmap, 13, 11, 'pos', c)) reachable++
    }
    ok(open === 4, 'every corner tile is open ground', `${open}/4`)
    ok(reachable === 4, 'every corner is BFS-reachable from the house door', `${reachable}/4`)

    // scatter behaviour: a chase-state ghost closes on its OWN corner
    // (600t = 48 tiles at the stage-1 base — enough for the far corners)
    const cornerRun = (type, wave) => {
        const g = { id: 1, x: 13, y: 8, color: '#ff0000', path: [], progress: 0, speed: 0.08, state: 'chase', type, penTimer: 0, nextDir: null }
        const gs = { map: cloneMap(), pacman: { x: 1, y: 20, dir: { x: 1, y: 0 }, progress: 0 }, score: 0, waveTr: wave }
        const rand = seedRng(5095)
        for (let t = 0; t < 600; t++) stepGhost(g, gs, rand, {})
        return Math.abs(g.x - SCATTER_CORNERS[type].x) + Math.abs(g.y - SCATTER_CORNERS[type].y)
    }
    const scatterWave = makeWaveTimer() // phase 0 = scatter, and the clock is not stepped here
    let closed = 0
    for (const type of ['blinky', 'pinky', 'inky', 'clyde']) if (cornerRun(type, scatterWave) < 2) closed++
    ok(closed === 4, 'every scatter-wave ghost reaches its corner (600t each)', `${closed}/4`)

    // inside chase waves the brain is byte-identical to the pre-#5095 one
    const trace = (wave) => {
        const g = { id: 1, x: 13, y: 8, color: '#ff0000', path: [], progress: 0, speed: 0.08, state: 'chase', type: 'blinky', penTimer: 0, nextDir: null }
        const gs = { map: cloneMap(), pacman: { x: 1, y: 20, dir: { x: 1, y: 0 }, progress: 0 }, score: 0, waveTr: wave }
        const rand = seedRng(77)
        const out = []
        for (let t = 0; t < 200; t++) { stepGhost(g, gs, rand, {}); out.push(`${g.x},${g.y},${g.progress.toFixed(6)}`) }
        return out.join('|')
    }
    ok(trace({ i: 1, t: 0 }) === trace(undefined), 'in chase waves the ghost brain is byte-identical to pre-#5095')
    // the fright wander ignores the wave clock entirely
    const scaredTrace = (wave) => {
        const g = { id: 1, x: 13, y: 8, color: '#00ffff', path: [], progress: 0, speed: 0.08, state: 'scared', type: 'inky', penTimer: 0, nextDir: null }
        const gs = { map: cloneMap(), pacman: { x: 1, y: 20, dir: { x: 1, y: 0 }, progress: 0 }, score: 0, waveTr: wave }
        const rand = seedRng(78)
        const out = []
        for (let t = 0; t < 120; t++) { stepGhost(g, gs, rand, {}); out.push(`${g.x},${g.y},${g.progress.toFixed(6)}`) }
        return out.join('|')
    }
    ok(scaredTrace(makeWaveTimer()) === scaredTrace(undefined), 'the fright wander ignores the wave clock')
    // component wiring: the clock advances once per tick, capture resets it
    const ixw = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/stepWave\(waveTr\)/.test(ixw), 'the component advances the wave clock once per world tick')
    ok(/resetWave\(waveTr\)/.test(ixw), 'a capture restarts the wave pattern (resetPositions)')
}

console.log('the kill tone climbs with the chain (#5095)')
{
    ok(GHOST_EAT_TONES.length === GHOST_CHAIN.length, 'every chain rung has its own pitch', `${GHOST_EAT_TONES.length} tones / ${GHOST_CHAIN.length} rungs`)
    ok(GHOST_EAT_TONES.every((v, i) => i === 0 || v > GHOST_EAT_TONES[i - 1]), 'the rung tones rise monotonically', GHOST_EAT_TONES.join(','))
    ok(ghostEatTone(0) === 800, 'the first bite keeps the classic 800 Hz', `${ghostEatTone(0)}`)
    ok(ghostEatTone(99) === GHOST_EAT_TONES[GHOST_EAT_TONES.length - 1] && ghostEatTone(-3) === GHOST_EAT_TONES[0],
        'the capped rung holds the top tone; nothing sounds below the first')
    const ix = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/ghostEatTone\(ghostChain\.n - 1\)/.test(ix), 'the catch hook asks for the live rung tone')
    ok(!/playTone\(800, 0\.1, 'square'/.test(ix), 'the flat 800 Hz catch tone is gone')
}

console.log('the attract demo still gets caught: the dare-window handicap (#5095)')
{
    // The shipped loop, mirrored exactly: attractStep drives pac, stepPlayer
    // eats, stepWave advances the clock once per tick, stepGhost runs the
    // brain, and a capture resets the ride (positions + wave + driver) like
    // resetPositions in index.jsx. Score rides the chain so the stage lifts
    // like the component's.
    const initGhosts = () => [
        { id: 1, x: 13, y: 11, color: '#ff0000', path: [], progress: 0, speed: 0.08, state: 'chase', type: 'blinky', penTimer: 0 },
        { id: 2, x: 13, y: 14, color: '#ffb8ff', path: [], progress: 0, speed: 0.075, state: 'pen', type: 'pinky', penTimer: 120 },
        { id: 3, x: 12, y: 14, color: '#00ffff', path: [], progress: 0, speed: 0.07, state: 'pen', type: 'inky', penTimer: 360 },
        { id: 4, x: 15, y: 14, color: '#ffb852', path: [], progress: 0, speed: 0.06, state: 'pen', type: 'clyde', penTimer: 600 },
    ]
    const attractRun = (seed, ticks, dare = true) => {
        const rand = seedRng(seed)
        const map = cloneMap()
        const pacman = makePacman()
        const waveTr = makeWaveTimer()
        const driver = makeAttractDriver()
        const chain = makeGhostChain()
        const gs = { map, pacman, score: 0, waveTr }
        const ghosts = initGhosts()
        let deaths = 0
        for (let t = 0; t < ticks; t++) {
            if (pacman.poweredUp) {
                pacman.powerTimer--
                if (pacman.powerTimer <= 0) {
                    pacman.poweredUp = false
                    ghosts.forEach(g => { if (g.state === 'scared') g.state = 'chase' })
                }
            }
            if (pacman.progress === 0) {
                const dir = attractStep(gs, ghosts, driver, rand)
                if (dir) pacman.nextDir = dir
                pacman.dir = pacman.nextDir || pacman.dir
            }
            const eaten = stepPlayer(gs, [])
            if (eaten === 'dot') { if (dare) driver.dots++ }
            else if (eaten === 'power' && pacman.poweredUp) { frighten(ghosts); ghostChainReset(chain) }
            stepWave(waveTr)
            ghosts.forEach(g => stepGhost(g, gs, rand, {
                eat: () => { gs.score += ghostChainEat(chain) },
                hit: () => {
                    deaths++
                    Object.assign(pacman, makePacman())
                    ghosts[0].x = 13; ghosts[0].y = 11; ghosts[0].state = 'chase'; ghosts[0].progress = 0; ghosts[0].penTimer = 0;
                    ghosts[1].x = 13; ghosts[1].y = 14; ghosts[1].state = 'pen'; ghosts[1].progress = 0; ghosts[1].penTimer = 120;
                    ghosts[2].x = 12; ghosts[2].y = 14; ghosts[2].state = 'pen'; ghosts[2].progress = 0; ghosts[2].penTimer = 360;
                    ghosts[3].x = 15; ghosts[3].y = 14; ghosts[3].state = 'pen'; ghosts[3].progress = 0; ghosts[3].penTimer = 600;
                    ghostChainReset(chain); resetWave(waveTr); resetAttractDriver(driver)
                },
            }))
            if (mazeCleared(map)) break
        }
        return deaths
    }
    const RUNG = 1200 // 20 s per seed — the issue measured 120 s windows
    const perSeed = []
    for (let s = 1; s <= 8; s++) perSeed.push(attractRun(s * 104729, RUNG))
    const total = perSeed.reduce((a, b) => a + b, 0)
    ok(total >= 8, 'the handicapped attract gets caught across seeds (pre-#5095: 0 across 24 × 120 s)', perSeed.join(','))
    ok(perSeed.every(d => d >= 1), 'every seed\'s ride shows the capture + respawn beat', perSeed.join(','))
    ok(attractRun(4242, RUNG) === attractRun(4242, RUNG), 'the attract world replays from its seed (no new dice)')
    // the dare is what bites: the same loop with dot-counting off (the driver
    // never arms) must stay near the pre-#5095 immortal baseline
    const noDare = []
    for (let s = 1; s <= 8; s++) noDare.push(attractRun(s * 104729, RUNG, false))
    const noDareTotal = noDare.reduce((a, b) => a + b, 0)
    ok(noDareTotal < total, 'the dare window is what produces the captures', `dare ${total} vs no-dare ${noDareTotal}`)
    // driver purity: the decision never writes ghost state — sim untouched
    const gsP = { map: cloneMap(), pacman: makePacman(), score: 0, waveTr: makeWaveTimer() }
    const ghostsP = initGhosts()
    const snapP = JSON.stringify(ghostsP)
    attractStep(gsP, ghostsP, makeAttractDriver(), seedRng(5))
    ok(JSON.stringify(ghostsP) === snapP, 'attractStep never writes ghost state (the handicap is driver-side only)')
    ok(DARE_EVERY > 0 && DARE_TICKS > 0, 'the dare constants are real windows', `${DARE_EVERY} dots / ${DARE_TICKS} ticks`)
    const ixd = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/attractStep\(gs, ghosts, attractTr, rand\)/.test(ixd), 'the component drives the demo through the pure attractStep')
    ok(/if \(isAttractMode\) attractTr\.dots\+\+/.test(ixd), 'the ride\'s dot count feeds the dare arming')
    ok(/resetAttractDriver\(attractTr\)/.test(ixd), 'a capture re-arms the driver (resetPositions)')
}

// ------------------------------------------------------------- the 1UP (#9628) ----
console.log('the 1UP: one extra life at 7,000 points, once per game (#9628)')
{
    ok(EXTRA_LIFE_SCORE === 7000, 'the threshold is the arcade default dip-switch (7,000)')
    const tr = makeExtraLife()
    ok(tr.awarded === false, 'a fresh tracker has paid nothing')
    ok(stepExtraLife(tr, 0) === false, 'an empty score pays nothing')
    ok(stepExtraLife(tr, 6990) === false && tr.awarded === false, 'one point short pays nothing')
    ok(stepExtraLife(tr, 7000) === true && tr.awarded === true, 'the threshold itself pays the wedge')
    ok(stepExtraLife(tr, 7001) === false && stepExtraLife(tr, 99999) === false,
        'the award never repeats for the rest of the game')
    // the crossing carries any jump over the line (a big chain, a debug jump)
    ok(stepExtraLife(makeExtraLife(), 8000) === true, 'a jump over the line still pays')
    // the human-start door re-arms: a fresh run pays again
    resetExtraLife(tr)
    ok(stepExtraLife(tr, 7500) === true, 'the re-armed tracker pays the fresh run')
    // the chime: a crisp rising two-tone chirp (pinned spec; the exact arcade
    // pitches stay UNVERIFIED in-repo, the same stance as GHOST_EAT_TONES)
    ok(EXTRA_LIFE_TONES.length === 2 && EXTRA_LIFE_TONES[1] > EXTRA_LIFE_TONES[0],
        'the chime is a rising two-tone chirp')
    // component wiring: the door pays lives + chime in one block, attract
    // never pays (#4190), the human-start door re-arms, QA can see the flag
    const ixl = readFileSync('src/games/Pacman/index.jsx', 'utf8')
    ok(/if \(!isAttractMode && stepExtraLife\(extraLifeTr, gs\.score\)\) \{\s*lives\+\+\s*EXTRA_LIFE_TONES\.forEach/.test(ixl),
        'the live door pays the wedge and the chime — never the demo ride')
    ok(/resetExtraLife\(extraLifeTr\)/.test(ixl), 'the human-start door re-arms the 1UP')
    ok(/extraLife: extraLifeTr\.awarded \? 1 : 0/.test(ixl), 'the probe shows the paid flag to QA')
}

console.log(`\n${passes} passed, ${fails} failed`)

// ----------------------------------------------------------------------- mutants ----
if (process.argv.includes('--mutate')) {
    console.log('mutants (must die)')
    const F = 'src/games/Pacman/move.js'
    const MUTANTS = [
        ['human start ignores ?seed (pin removed)', 'src/games/Pacman/index.jsx',
            `seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)`,
            `seed = Math.floor(Math.random() * 1000000)`],
        ['production report drops the seed', 'src/games/Pacman/index.jsx',
            `done: gameOver, seed: seed, lives: lives,`,
            `done: gameOver, lives: lives,`],
        ['fixed-priority decode (pre-#472: the diagonal keeps ONE axis)', F,
            `        } else if (held.length > 1) {
            // diagonal: keep the heading, pre-turn the other axis
            const along = held.find(d => same(d, P.dir))
            P.nextDir = along ? held.find(d => !same(d, along)) : held[0]`,
            `        } else if (held.length > 1) {
            P.nextDir = held[0]`],
        ['turns start only on the tile centre (no cornering)', F,
            `            } else if (P.progress >= 1 - CORNER) {`,
            `            } else if (false) {`],
        ['a 180 waits for the next centre (no instant reversal)', F,
            `        if (rev) {`,
            `        if (false) {`],
        ['the ghost-house door is walkable', F,
            `return nx >= 0 && nx < cols && ny >= 0 && ny < rows && map[ny][nx] !== 1 && map[ny][nx] !== 4`,
            `return nx >= 0 && nx < cols && ny >= 0 && ny < rows && map[ny][nx] !== 1`],
        ['attract stacks a second message', 'src/games/Pacman/attract.js',
            `size: 10, col: '#ffd23f', glow: 0 },`,
            `size: 10, col: '#ffd23f', glow: 0 },
        { text: 'GHOSTS KILL ON TOUCH', x: W / 2, y: H / 2 + 40, size: 10, col: '#9aa4b2', glow: 0 },`],
        ['attract message never cycles', 'src/games/Pacman/attract.js',
            `cycleAttract(tick, INFO_MSGS, HOLD)`,
            `INFO_MSGS[0]`],
        ['an attract line overflows the maze', 'src/games/Pacman/attract.js',
            `y: below ? H + 36 : H / 2 + 8,`,
            `y: H + DOCK + 2,`],
        ['the press prompt never blinks', 'src/games/Pacman/attract.js',
            `!l.blink || Math.floor(tick / 24) % 2 === 0`,
            `true`],
        ['no dim behind the attract text', 'src/games/Pacman/attract.js',
            `export const DIM = 'rgba(0,0,0,0.62)'`,
            `export const DIM = 'rgba(0,0,0,0)'`],
        ['keyboards are told to TAP (#420 regression)', 'src/games/Pacman/attract.js',
            `touch ? 'TAP TO START' : 'PRESS ARROWS · PRESS 2 FOR 2P'`,
            `'PRESS ARROWS · PRESS 2 FOR 2P'`],
        ['scared flash never leaves blue (loses the two-stage tell)', F,
            `    return Math.floor(powerTimer / SCARED_BLINK) % 2 === 0 ? 'blue' : 'white'`,
            `    return 'blue'`],
        ['scared flash strobes the whole power-up', F,
            `    if (powerTimer > SCARED_FLASH_AT) return 'blue'`,
            `    if (false) return 'blue'`],
        ['scared flash back on the wall clock (#1508 regression)', 'src/games/Pacman/index.jsx',
            `                ctx.fillStyle = skin === 'white' ? 'white' : '#2121ff'`,
            `                ctx.fillStyle = (Date.now() % 400 < 200) ? '#2121ff' : 'white'`],
        ['attract paints the live HUD again (#4190)', 'src/games/Pacman/index.jsx',
            `            if (!isAttractMode) {
                const hudY = (viewHeight - mapHeight * scale) / 2`,
            `            if (true) {
                const hudY = (viewHeight - mapHeight * scale) / 2`],
        ['fruit drops on the first pellet instead of the 70th (#1517)', F,
            `tr.dropped < FRUIT_AT.length && tr.pellets >= FRUIT_AT[tr.dropped]`,
            `tr.dropped < FRUIT_AT.length`],
        ['fruit never expires (hangs on the board)', F,
            `    if (tr.fruit.timer <= 0) tr.fruit = null`,
            `    if (false) tr.fruit = null`],
        ['a third fruit drops', F,
            `tr.dropped < FRUIT_AT.length && tr.pellets >= FRUIT_AT[tr.dropped]`,
            `tr.pellets >= FRUIT_AT[Math.min(tr.dropped, FRUIT_AT.length - 1)]`],
        ['fruit pays nothing', F,
            `{ at: 1, kind: 'cherry', points: 100 }`,
            `{ at: 1, kind: 'cherry', points: 0 }`],
        ['dead ghosts crawl home (3x boost lost) (#1517)', F,
            `        if (g.state === 'dead') currentSpeed *= 3.0`,
            ``],
        ['dead eyes stare blank (no heading cue) (#1517)', 'src/games/Pacman/index.jsx',
            `                const ex = dir?.x * 1.2 || 0
                const ey = dir?.y * 1.2 || 0`,
            `                const ex = 0
                const ey = 0`],
        // #3661 progression mutants
        ['stage ladder frozen at stage 1 (#3661)', F,
            `currentSpeed *= SPEED_STAGES[speedStage(gs.score)].ghost`,
            `currentSpeed *= SPEED_STAGES[0].ghost`],
        ['ghost stage lift removed (#3661)', F,
            `currentSpeed *= SPEED_STAGES[speedStage(gs.score)].ghost`,
            ``],
        ['pac never speeds up with the score (#3661)', F,
            `    P.speed = pacSpeedForScore(gs.score)`,
            `    P.speed = 0.15`],
        ['the tunnel never slows ghosts (#3661)', F,
            `if (ghostSlowsAt(Math.round(g.x), Math.round(g.y))) currentSpeed *= 0.5`,
            `if (false) currentSpeed *= 0.5`],
        ['the whole tunnel row slows ghosts — house included (#3661)', F,
            `return y === TUNNEL_ROW && (x <= TUNNEL_X_MAX || x >= TUNNEL_X_MIN)`,
            `return y === TUNNEL_ROW`],
        ['the energizer never decays (#3661)', F,
            `    return Math.max(120, POWER_TICKS - (r - 1) * 100) // 600, 500, 400, 320…`,
            `    return POWER_TICKS`],
        ['round 14 still frightens (#3661)', F,
            `                        if (ticks > 0) {`,
            `                        if (true) {`],
        ['the fruit kind is ignored on eat (#3661)', F,
            `        const paid = tr.fruit.points`,
            `        const paid = 100`],
        ['late rounds stay on the r9-10 key (#3661)', F,
            `    if (r >= 11) {
        return Math.floor((r - 11) / 2) % 2 === 0
            ? { kind: 'bell', points: 2000 }
            : { kind: 'key', points: 5000 }
    }`,
            ``],
        // Re-pinned after #9546 (bd18b5f) removed the old single round++ site:
        // the clear now lifts through the #3667 freeze/brief machine, which
        // advances the round at TWO places — hold both or the mutant overclaims.
        ['the round never advances on a cleared maze (#3661)', 'src/games/Pacman/index.jsx',
            `                    else { round++; resetLevel(); phase = ''; phaseT = 0 }
                } else if (phase === 'brief' && phaseT >= BRIEF_TICKS) {
                    round++ // the short ends — the ladder climbs`,
            `                    else { resetLevel(); phase = ''; phaseT = 0 }
                } else if (phase === 'brief' && phaseT >= BRIEF_TICKS) {
                    // round held (mutant)`],
        ['#3667: maze clear ignores energizers', 'src/games/Pacman/move.js',
            `if (map[r][c] === 2 || map[r][c] === 3) return false`,
            `if (map[r][c] === 2) return false`],
        ['#12400: the shorts stop after round 2 again', 'src/games/Pacman/move.js',
            `return round >= 1`,
            `return round <= 2`],
        ['#3667: the hop is flattened — Pac never clears Blinky', 'src/games/Pacman/move.js',
            `if (u >= 0.5 && u < 0.68) hop = Math.sin(((u - 0.5) / 0.18) * Math.PI)`,
            `if (u >= 0.5 && u < 0.68) hop = 0`],
        ['#3667: the stage tell fires on any stage move', 'src/games/Pacman/index.jsx',
            `if (stNow > lastStage) {`,
            `if (stNow !== lastStage) {`],
        ['#3667: the fruit cue ignores the kind', 'src/games/Pacman/index.jsx',
            `fruitEatTones(kind).forEach((f, i) =>`,
            `fruitEatTones('cherry').forEach((f, i) =>`],
        ['#3677: the rumble fires every tick (edge/cadence lost)', 'src/games/Pacman/move.js',
            `if (now && (!tr.crawling || tr.cd <= 0)) {`,
            `if (now) {`],
        ['#3677: the rumble never fires', 'src/games/Pacman/move.js',
            `if (now && (!tr.crawling || tr.cd <= 0)) {`,
            `if (false) {`],
        ['pellets back to cold white (#4194)', 'src/games/Pacman/index.jsx',
            `ctx.fillStyle = '#ffb8ae'`,
            `ctx.fillStyle = '#ffffff'`],
        ['#3679: the panic horizon stays at 8 while ghosts climb', 'src/games/Pacman/move.js',
            `return 8 + 2 * (stage || 0)`,
            `return 8`],
        ['the hero loses its face again (#5063)', 'src/games/Pacman/index.jsx',
            `drawPacEye(ctx, px, py, angle, pacRadius)`,
            ``],
        // #5087 — the energizer laws
        ['the pellet colours but never flips (#5087 reversal)', F,
            `g.nextDir = { x: -d.x, y: -d.y }`,
            `g.nextDir = { x: d.x, y: d.y }`],
        ['the chain pays flat 200 again (#5087)', F,
            `const pts = GHOST_CHAIN[Math.min(tr.n, GHOST_CHAIN.length - 1)]`,
            `const pts = GHOST_CHAIN[0]`],
        ['the house re-opens chasing mid-fright (#5087)', F,
            `if (gy <= 11) g.state = pacman.poweredUp ? 'scared' : 'chase'`,
            `if (gy <= 11) g.state = 'chase'`],
        ['a tunnel ghost breaks the lock and flips (#5087)', F,
            `        if (ghostSlowsAt(Math.round(g.x), Math.round(g.y))) continue // locked in the tunnel`,
            ``],
        ['pen ghosts flip too (#5087)', F,
            `        if (g.state === 'pen' || g.state === 'exiting' || g.state === 'dead') continue`,
            `        if (g.state === 'dead') continue`],
        // #5095 — the wave alternation, the corner law, the tone ladder, the dare
        ['the waves stop alternating — scatter forever (#5095)', F,
            `return tr.i >= WAVE_TABLE.length ? 'chase' : WAVE_TABLE[tr.i].mode`,
            `return 'scatter'`],
        ['scatter ghosts chase the pellet instead (#5095)', F,
            `move = bfsDir(map, rx, ry, 'pos', SCATTER_CORNERS[g.type], pacPos)`,
            `move = bfsDir(map, rx, ry, 'pacman', null, pacPos)`],
        ['the kill tone goes flat 800 again (#5095)', F,
            `return GHOST_EAT_TONES[Math.max(0, Math.min(rung, GHOST_EAT_TONES.length - 1))]`,
            `return 800`],
        ['the attract driver never dares again (#5095)', F,
            `if (armedAt > driver.armed) { driver.armed = armedAt; driver.dare = DARE_TICKS }`,
            ``],
        ['the 1UP pays at 6,000 (#9628)', F,
            `export const EXTRA_LIFE_SCORE = 7000`,
            `export const EXTRA_LIFE_SCORE = 6000`],
        ['the 1UP pays twice (#9628)', F,
            `if (tr.awarded || (score || 0) < EXTRA_LIFE_SCORE) return false`,
            `if ((score || 0) < EXTRA_LIFE_SCORE) return false`],
        ['cruise elroy never fires (#9546)', F,
            `if (elroyActive(g, gs)) currentSpeed *= ELROY_FACTOR`,
            `if (false) currentSpeed *= ELROY_FACTOR`],
        ['the elroy threshold never tightens (#9546)', F,
            `return Math.max(ELROY_FLOOR_DOTS, ELROY_ROUND1_DOTS - (r - 1))`,
            `return ELROY_ROUND1_DOTS`],
        // #12380 — the four hunts
        ["inky's mirror flips sign (#12380)", F,
            `return { x: clamp(2 * ax - bx, 0, COLS - 1), y: clamp(2 * ay - by, 0, ROWS - 1) }`,
            `return { x: clamp(2 * ax + bx, 0, COLS - 1), y: clamp(2 * ay + by, 0, ROWS - 1) }`],
        ['clyde never loses nerve (#12380)', F,
            `const far = Math.hypot(g.x - pacman.x, g.y - pacman.y) > CLYDE_NERVE_TILES`,
            `const far = true`],
        // #12396 — the pen's dot gates
        ['the pen gates never open on dots (#12396)', F,
            `released = dots >= gate || g.penStall >= (PEN_STALL_TICKS[g.type] || 0)`,
            `released = g.penStall >= (PEN_STALL_TICKS[g.type] || 0)`],
        ['the stall budget never restarts on a dot (#12396)', F,
            `if (dots > (g.penSawDots || 0)) g.penStall = 0`,
            `if (false) g.penStall = 0`],
        ['the stall backstop is gone (#12396)', F,
            `released = dots >= gate || g.penStall >= (PEN_STALL_TICKS[g.type] || 0)`,
            `released = dots >= gate`],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { ok(false, `mutant ${name}: anchor missing`); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync('node', ['scripts/pacmancheck.mjs'], { encoding: 'utf8' })
        if (res.status !== 0) { died++; ok(true, `mutant ${name} caught`) }
        else { ok(false, `mutant ${name} caught`, 'check stayed green') }
        pull(file)
    }
    ok(died === MUTANTS.length, `all ${MUTANTS.length} mutants die`, `${died}/${MUTANTS.length}`)
}

process.exit(fails ? 1 : 0)
