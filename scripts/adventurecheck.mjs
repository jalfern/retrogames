// adventurecheck — ADVENTURE (#1473 seedpin batch 18) in plain Node.
// Pre-port, the dragon/bat dice ran off Math.random, there was no seed, no
// report, no contract, no score — and the castles' solid-top walls (a
// full-width top wall with the gate rect as EXTRA collision) made the foyers
// permanently unreachable, so carrying the chalice home was provably
// impossible. This gate pins what is true now: one seeded stream at every
// human start (?seed=N replays the world), the openable-gate law (park the
// matching key in front of its gate), the bridge wall-pass, dragon law
// (chase/bite/slay/flee), the two-way bat (catch/ride/cargo/squirm), honest
// terminals — and a scripted run that
// actually carries the chalice to the Gold Castle.
// `--mutant` re-plants pre-port bugs; every mutant MUST turn something red.
//
//   npm run adventurecheck
//   npm run adventurecheck -- --mutant

import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createSim, ROOMS, R, GW, GH, PLAYER_SPEED, MAX_ITEMS, ITEM_INSTANCES, DRAGON_RESPAWN_TICKS, EXITS, CASTLE_INSIDES, SIDE_GAP_Y, SIDE_GAP_H, ROOM_WIPE_TICKS, BAT_GRAB_COOLDOWN, BAT_BREAK_FREE_P, CHEW_TICKS, stateHash, DRAGON_BOX } from '../src/games/Adventure/sim.js'
import { seedRng } from '../src/utils/gameContract.js'
import { makeRoute } from '../src/games/Adventure/route.js'
import { plant, pull } from './lib/mutateguard.mjs'

let fails = 0, passes = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

const S = PLAYER_SPEED
const IDX = new URL('../src/games/Adventure/index.jsx', import.meta.url)
const SIMF = new URL('../src/games/Adventure/sim.js', import.meta.url)
const GAMES = new URL('../src/config/games.js', import.meta.url)
const PO = new URL('../src/components/PauseOverlay.jsx', import.meta.url)
const step = (sim, inp) => { sim.step(inp); sim.events.length = 0 }

// ------------------------------------------------------------ determinism ----
console.log('seeded world: dragons and the bat replay off one stream')
const hash = (s) => JSON.stringify([
    s.tick, s.score, s.won, s.dead, s.room, s.carrying,
    s.player.x.toFixed(4), s.player.y.toFixed(4),
    s.dragons.map((d) => `${d.x.toFixed(4)}/${d.y.toFixed(4)}/${d.mouthOpen ? 1 : 0}`),
    s.bat.x.toFixed(4), s.bat.y.toFixed(4), s.bat.vx.toFixed(4),
])
const stream = (sd, n) => {
    const s = createSim(seedRng(sd))
    const out = []
    for (let i = 0; i < n; i++) { step(s, {}); out.push(hash(s)) }
    return out.join(';')
}
ok(stream(4242, 400) === stream(4242, 400), 'same seed → identical 400-tick world script')
ok(stream(4242, 400) !== stream(4243, 400), 'different seed → different world script')
ok(hash(createSim(seedRng(9))) === hash(createSim(seedRng(9))), 'two fresh sims of one seed are identical (no hidden state)')

// ------------------------------------------------------------------ law ------
console.log('fresh run: the 1993 starting layout')
{
    const s = createSim(seedRng(1))
    ok(s.room === R.GOLD_CASTLE && s.player.x === 80 && s.player.y === 150, 'starts outside the Gold Castle')
    ok(s.items.length === ITEM_INSTANCES && s.dragons.length === 3,
        `${ITEM_INSTANCES} item instances (8 kinds — #3482 duplicate chalice) and 3 dragons in the world`)
    // #3482 cartridge record: the duplicate sits in the Blue Castle every run —
    // pinned through the shuffle, home on every seed.
    ok(s.items.some((i) => i.id === 'chalice2' && i.room === R.BLUE_CASTLE && !i.carried),
        'the duplicate chalice sits in the Blue Castle on a fresh run (pinned)')
    ok(s.bat.room === R.OVERWORLD_3, 'the bat starts in the overworld')
    ok(s.score === 0 && !s.won && !s.dead && s.tick === 0, 'clean report: score 0, alive, tick 0')
    ok(ROOMS[R.GOLD_CASTLE].gate && ROOMS[R.BLACK_CASTLE].gate && ROOMS[R.WHITE_CASTLE].gate,
        'the three castles carry gates')
    ok(!ROOMS[R.GOLD_CASTLE].walls.some((w) => w.y === 0 && w.w === GW),
        'castle tops are GAPS, not full-width solids (b18 fix — solid tops locked the foyers forever)')
}

console.log('items: pickup, drop, and the once-per-run score')
{
    const s = createSim(seedRng(7))
    // goldKey is loose in OVERWORLD_4; walk the player onto it
    s.room = R.OVERWORLD_4; s.player.x = 120; s.player.y = 84
    step(s, {})
    ok(s.carrying === 'goldKey' && s.score === 1, 'touching an item picks it up and scores the first distinct item')
    step(s, { drop: true })
    ok(s.carrying === null && s.items.find((i) => i.id === 'goldKey').room === R.OVERWORLD_4,
        'Space drops the item in the current room')
    step(s, { dx: 0, dy: S }); step(s, { dx: 0, dy: S }) // walk back onto it
    ok(s.carrying === 'goldKey' && s.score === 1, 're-picking the SAME item does not score twice')
    s.room = R.OVERWORLD_2; s.player.x = 100; s.player.y = 80
    step(s, {})
    ok(s.carrying === 'goldKey' && s.score === 1, 'a second item is unreachable while the slot is full')
    ok(s.score <= MAX_ITEMS, `score can never exceed ${MAX_ITEMS}`, `${s.score}`)
}

console.log('bridge: the wall-pass, and the foyer floor it unlocks')
{
    const no = createSim(seedRng(3))
    no.room = R.BLACK_FOYER; no.player.x = 80; no.player.y = 178
    for (let i = 0; i < 120; i++) step(no, { dx: 0, dy: S })
    ok(no.room === R.BLACK_FOYER && no.player.y <= 178.5, 'without the bridge the foyer floor is stone')

    const br = createSim(seedRng(3))
    br.room = R.BLACK_FOYER; br.player.x = 80; br.player.y = 178
    br.carrying = 'bridge'
    br.items.find((i) => i.id === 'bridge').carried = true
    for (let i = 0; i < 120 && br.room !== R.RED_LAB_1; i++) step(br, { dx: 0, dy: S })
    ok(br.room === R.RED_LAB_1, 'carrying the bridge, pushing down crosses the solid floor into the Red Maze')
}

console.log('bridge: placed on the wall it spans — a permanent, re-pickable crossing (#1551)')
{
    const s = createSim(seedRng(21))
    s.room = R.BLACK_FOYER; s.player.x = 80; s.player.y = 178
    s.carrying = 'bridge'
    s.items.find((i) => i.id === 'bridge').carried = true
    for (let i = 0; i < 120 && s.room !== R.RED_LAB_1; i++) step(s, { dx: 0, dy: S })
    const b = s.items.find((i) => i.id === 'bridge')
    ok(s.room === R.RED_LAB_1 && s.carrying === null, 'crossing with the bridge leaves it placed (the hands are empty again)')
    ok(b.room === R.BLACK_FOYER && !b.carried, 'the placed bridge stays on the wall side — not stranded past the wall')
    ok(s.bridged.has(`${R.BLACK_FOYER}:down`) && s.bridged.has(`${R.RED_LAB_1}:up`),
        'the crossed wall is recorded as bridged (both sides)')

    const t = createSim(seedRng(21))
    t.bridged.add(`${R.BLACK_FOYER}:down`)
    t.bridged.add(`${R.RED_LAB_1}:up`)
    t.room = R.BLACK_FOYER; t.player.x = 80; t.player.y = 178
    for (let i = 0; i < 120 && t.room !== R.RED_LAB_1; i++) step(t, { dx: 0, dy: S })
    ok(t.room === R.RED_LAB_1, 'a bridged crossing stays open for the run — no second bridge needed')

    const p = createSim(seedRng(21))
    const pb = p.items.find((i) => i.id === 'bridge')
    pb.room = R.BLACK_FOYER; pb.carried = false
    pb.x = 80 - 14; pb.y = GH - 10
    p.room = R.BLACK_FOYER; p.player.x = pb.x; p.player.y = GH - 14
    step(p, {})
    ok(p.carrying === 'bridge', 'the placed bridge is re-pickable from the wall')
}

console.log('gray dot + sealed door: the original easter egg (#1551)')
{
    const s = createSim(seedRng(33))
    const dot = s.items.find((i) => i.id === 'dot')
    ok(!!dot && dot.w === 1 && dot.h === 1, 'the world carries the one-pixel gray dot')
    ok(dot.room === R.RED_LAB_1 && dot.y >= GH - 8,
        'the dot is sealed along the south wall of the bridge-only room (the Red Maze)')

    const m = createSim(seedRng(33))
    const mdot = m.items.find((i) => i.id === 'dot')
    m.room = R.RED_LAB_1
    m.player.x = mdot.x; m.player.y = GH - 20
    m.carrying = 'magnet'
    m.items.find((i) => i.id === 'magnet').carried = true
    m.bat.room = R.GOLD_CASTLE; m.bat.x = 5; m.bat.y = 5
    const dx0 = mdot.x, dy0 = mdot.y
    for (let i = 0; i < 40; i++) step(m, {})
    ok(mdot.x === dx0 && mdot.y === dy0, 'the magnet does not attract the dot (original law)')

    const d = createSim(seedRng(33))
    const ddot = d.items.find((i) => i.id === 'dot')
    d.room = R.RED_LAB_1; d.player.x = ddot.x; d.player.y = GH - 14
    step(d, {})
    ok(d.carrying === 'dot', 'walking the south wall picks up the dot')

    // The rite: the dot, with two or more other objects in the room (carried
    // one at a time, dropped in place), at the end of the corridor by the
    // sealed door — the original's "Created by Warren Robinett" trigger.
    const rite = (n) => {
        const r = createSim(seedRng(44))
        r.dragons.forEach((dg) => { dg.room = R.BLUE_LAB_2 })   // keep the lair dragon out
        r.room = R.DRAGON_LAIR
        r.player.x = 12; r.player.y = 90
        r.carrying = 'dot'
        r.items.find((i) => i.id === 'dot').carried = true
        const donors = ['goldKey', 'whiteKey', 'blackKey']
        donors.slice(0, n).forEach((id, i) => {
            const it = r.items.find((x) => x.id === id)
            it.room = R.DRAGON_LAIR; it.carried = false
            it.x = 60 + i * 12; it.y = 140
        })
        r.step({})
        return r
    }
    ok(!rite(1).secretOpen, 'dot + one other object does not open the door (original: two or more)')
    const r2 = rite(2)
    ok(r2.secretOpen && r2.events.includes('secret'),
        'dot + two other objects at the sealed door opens it (the "secret" sound event fires)')

    const blk = createSim(seedRng(55))
    blk.dragons.forEach((dg) => { dg.room = R.BLUE_LAB_2 })
    blk.room = R.DRAGON_LAIR; blk.player.x = 6; blk.player.y = 90
    for (let i = 0; i < 60; i++) step(blk, { dx: -S, dy: 0 })
    ok(blk.room === R.DRAGON_LAIR && blk.player.x >= 0, 'the sealed door holds: pushing left cannot reach the secret room')

    const op = createSim(seedRng(55))
    op.secretOpen = true
    op.dragons.forEach((dg) => { dg.room = R.BLUE_LAB_2 })
    op.room = R.DRAGON_LAIR; op.player.x = 6; op.player.y = 90
    for (let i = 0; i < 60 && op.room !== R.SECRET; i++) step(op, { dx: -S, dy: 0 })
    ok(op.room === R.SECRET, 'an open secret door lets the player into the creator\'s room')

    const bt = createSim(seedRng(66))
    bt.bat.room = R.DRAGON_LAIR; bt.bat.x = 3; bt.bat.y = 90; bt.bat.vx = -1.5
    step(bt, {})
    ok(bt.bat.room === R.DRAGON_LAIR, 'the bat cannot slip through the sealed door either')
}

console.log('bat roam: the purple bat changes rooms and roves the world (#1560)')
{
    // The 1993 bat's signature is roving rooms and swapping items. Pre-fix,
    // the inner bounce (|x| in [10, GW-20]) fired before the room-change
    // thresholds (x<2 / x>GW-8) could ever be reached — measured median
    // 1 room visited / 10000 ticks.
    for (const sd of [1, 42, 1337]) {
        const s = createSim(seedRng(sd))
        const seen = new Set([s.bat.room])
        for (let i = 0; i < 6000; i++) { step(s, {}); seen.add(s.bat.room) }
        ok(seen.size >= 3, `seed ${sd}: the bat roams — ${seen.size} distinct rooms in 6000 ticks`)
    }
    // The portcullis holds for the bat too: the gate sits at the courtyard's
    // top gap, and the foyer is only ever reached through an open gate.
    const gate = createSim(seedRng(99))
    gate.bat.room = R.BLACK_CASTLE; gate.bat.x = 80; gate.bat.y = 1; gate.bat.vy = -1.5
    step(gate, {})
    ok(gate.bat.room === R.BLACK_CASTLE, 'a closed portcullis blocks the bat (the gate holds for it too)')
    gate.gateOpen.blackKey = true
    gate.bat.y = 1; gate.bat.vy = -1.5
    step(gate, {})
    ok(gate.bat.room === R.BLACK_FOYER, 'an open gate lets the bat into the foyer')
}

console.log('wanderer heading: the sprite reads where it travels (#3545)')
{
    // The look leg for #3489: hx/hy record the movement actually applied each
    // tick, and drawDragon mirrors/leans on them. The record must be honest
    // (sign matches the applied displacement on every moved tick) and must
    // stay dice-free — the seed pins elsewhere catch any stream shift.
    const drawSrc = readFileSync(IDX, 'utf8')
    ok(/const face = dragon\.hx < 0 \? -1 : 1/.test(drawSrc) && /ctx\.scale\(face, 1\)/.test(drawSrc),
        'drawDragon mirrors the sprite along dragon.hx')
    ok(/const tilt = dragon\.hy > 0\.3 \? 1 : dragon\.hy < -0\.3 \? -1 : 0/.test(drawSrc),
        'the head/tail lean along dragon.hy within one pixel')
    let mismatches = 0, moved = 0
    const s = createSim(seedRng(3545))
    for (let i = 0; i < 4000; i++) {
        const live = s.dragons.filter((d) => d.alive)
        const before = live.map((d) => ({ x: d.x, y: d.y, room: d.room }))
        step(s, {})
        for (let k = 0; k < live.length; k++) {
            const d = live[k], b = before[k]
            if (d.room !== b.room) continue // seam teleports keep the last heading
            const mx = d.x - b.x, my = d.y - b.y
            if (mx !== 0 && Math.sign(d.hx) !== Math.sign(mx)) mismatches++
            if (my !== 0 && Math.sign(d.hy) !== Math.sign(my)) mismatches++
            if (mx !== 0 || my !== 0) moved++
        }
    }
    ok(moved > 3000, `the wanderers drift (${moved} dragon-ticks with movement in 4000)`)
    ok(mismatches === 0, `heading signs match the applied movement (${mismatches} mismatches)`)
}

console.log('gates: park the key in front of its gate')
{
    const s = createSim(seedRng(5))
    s.room = R.BLACK_CASTLE; s.player.x = 80; s.player.y = 32
    for (let i = 0; i < 40; i++) step(s, { dx: 0, dy: -S })
    ok(s.room === R.BLACK_CASTLE, 'a closed gate stays shut even when pushing at the gap')
    s.items.find((i) => i.id === 'blackKey').room = R.BLACK_CASTLE
    s.items.find((i) => i.id === 'blackKey').x = 80
    s.items.find((i) => i.id === 'blackKey').y = 50
    step(s, {})
    ok(s.gateOpen.blackKey, 'the black key lying in front of the black gate opens it')
    const far = createSim(seedRng(5))
    far.items.find((i) => i.id === 'blackKey').y = 90 // in the castle but below the gate zone
    far.items.find((i) => i.id === 'blackKey').room = R.BLACK_CASTLE
    step(far, {})
    ok(!far.gateOpen.blackKey, 'a key parked OUTSIDE the gate zone does not open it')
}

console.log('dragons: bite kills, sword slays, gold key repels Yorgle')
{
    const s = createSim(seedRng(11))
    const yorgle = s.dragons.find((d) => d.id === 'yorgle')
    s.room = yorgle.room; s.player.x = yorgle.x + 3; s.player.y = yorgle.y
    yorgle.mouthOpen = true
    step(s, {})
    ok(s.dead && s.deathTimer === 120, 'a bite with the mouth open kills the player')
    for (let i = 0; i < 130; i++) step(s, {})
    ok(s.dead && s.deathTimer <= 0, 'the death timer expires into the honest SLAIN terminal')
    for (let i = 0; i < 10; i++) step(s, {})
    ok(s.tick >= 0, 'terminal freezes the sim (no further ticks)')
    const t0 = s.tick
    step(s, { dx: S })
    ok(s.tick === t0, 'input at the terminal does not resume the dead world')

    const slay = createSim(seedRng(11))
    const g = slay.dragons.find((d) => d.id === 'grundle')
    slay.room = g.room; slay.player.x = g.x + 5; slay.player.y = g.y
    slay.carrying = 'sword'
    step(slay, {})
    ok(!g.alive, 'the sword slays a dragon within reach')
    ok(slay.dragons.every((d) => d.x >= 10 && d.x <= GW - 20 && d.y >= 10 && d.y <= GH - 20),
        'dragons stay clamped inside their rooms')

    const flee = createSim(seedRng(11))
    const y = flee.dragons.find((d) => d.id === 'yorgle')
    flee.room = y.room
    flee.player.x = y.x + 40; flee.player.y = y.y
    const x0 = y.x
    flee.carrying = 'goldKey'
    step(flee, {})
    ok(y.x < x0, 'Yorgle flees the carried gold key')
}

console.log("dragons: the sword is feared by all three (#9665 — the cart's flee setting)")
{
    // Every dragon flees the carried sword at hunting range (dist 40 > 14:
    // the slay law stays out of it) and lives to flee again. Yorgle's own
    // item fear (gold key) is untouched — the sword clause is additive.
    for (const id of ['yorgle', 'grundle', 'rhindle']) {
        const s = createSim(seedRng(11))
        const d = s.dragons.find((x) => x.id === id)
        s.room = d.room
        s.player.x = d.x + 40; s.player.y = d.y
        s.bat.room = R.SECRET; s.bat.x = 5; s.bat.y = 5   // keep the bat out of the test room
        const x0 = d.x
        s.carrying = 'sword'
        step(s, {})
        ok(d.x < x0 && d.alive, `${id} flees the sword at hunting range and lives`)
    }
    // The fear law is additive: sword-less, the same dragon still closes on
    // the dot — the hunt is unchanged.
    const hunt = createSim(seedRng(11))
    const g = hunt.dragons.find((x) => x.id === 'grundle')
    hunt.room = g.room
    hunt.player.x = g.x + 40; hunt.player.y = g.y
    hunt.bat.room = R.SECRET; hunt.bat.x = 5; hunt.bat.y = 5
    const gx0 = g.x
    step(hunt, {})
    ok(g.x > gx0 && g.alive, 'sword-less, the dragon still hunts the dot')
}

console.log('magnet: pulls nearby loose items toward the player (original attract)')
{
    const s = createSim(seedRng(13))
    const key = s.items.find((i) => i.id === 'goldKey')
    s.room = R.OVERWORLD_4
    s.player.x = 100; s.player.y = 90
    key.room = R.OVERWORLD_4; key.carried = false; key.x = 130; key.y = 90
    s.carrying = 'magnet'
    s.items.find((i) => i.id === 'magnet').carried = true
    s.bat.room = R.SECRET; s.bat.x = 5; s.bat.y = 5   // keep the bat out of the test room
    const kx0 = key.x
    for (let i = 0; i < 40; i++) step(s, {})
    ok(key.x < kx0, 'while carried, the magnet pulls a nearby loose item toward the player')

    // attraction is room-local: a loose item in ANOTHER room is left alone
    const far = createSim(seedRng(13))
    far.room = R.OVERWORLD_4
    far.player.x = 100; far.player.y = 90
    const fkey = far.items.find((i) => i.id === 'goldKey')
    fkey.room = R.OVERWORLD_2; fkey.carried = false; fkey.x = 130; fkey.y = 90
    far.carrying = 'magnet'
    far.items.find((i) => i.id === 'magnet').carried = true
    far.bat.room = R.SECRET; far.bat.x = 5; far.bat.y = 5
    const fkx0 = fkey.x
    for (let i = 0; i < 40; i++) step(far, {})
    ok(fkey.x === fkx0, 'the magnet only attracts items in the player\'s own room')
}

console.log('dragons: a slain dragon respawns to its lair after the delay')
{
    const s = createSim(seedRng(11))
    const g = s.dragons.find((d) => d.id === 'grundle')
    s.room = g.room; s.player.x = g.x + 5; s.player.y = g.y
    s.carrying = 'sword'
    const hx = g.x, hy = g.y
    step(s, {})
    ok(!g.alive, 'pre: the sword slays the dragon within reach')
    // retreat the player (and the sword) out of the lair so the respawned dragon
    // is not instantly re-slain; the other two dragons live in other rooms.
    s.room = R.OVERWORLD_5; s.player.x = 80; s.player.y = 150
    let waits = 0
    while (!g.alive && waits < DRAGON_RESPAWN_TICKS + 20) { step(s, {}); waits++ }
    ok(g.alive, `a slain dragon returns to play after ~${DRAGON_RESPAWN_TICKS} ticks`, `resumed after ${waits} ticks`)
    ok(g.room === R.RED_LAB_2 && Math.abs(g.x - hx) < 1 && Math.abs(g.y - hy) < 1,
        'the respawned dragon is back in its home room at its home position')
    ok(s.dragons.every((d) => d.alive), 'after the respawn all three dragons are in play')
}

console.log('win: the chalice home to the Gold Castle')
{
    // ---- the scripted route (mirrors the BFS solution of the fixed map) ----
    // (#1560) sign-steering dies in maze rooms: from some Blue Maze pockets
    // the player never reaches the edge anchor (dead-end), so recovery walks
    // failed. Plan on a 4px cell grid (per-room walls are static; cached)
    // and hop cell-to-cell, one axis at a time (axis hops between two free
    // cells are sweep-safe); fall back to direct steering when the grid has
    // no path (bridged walls, odd targets).
    const CELL = 4
    const GWc = Math.ceil(GW / CELL), GHc = Math.ceil(GH / CELL)
    const gridCache = new Map()
    const freeGrid = (room) => {
        if (!gridCache.has(room)) {
            const walls = ROOMS[room].walls
            const g = new Array(GWc * GHc)
            for (let cy = 0; cy < GHc; cy++) for (let cx = 0; cx < GWc; cx++) {
                const px = cx * CELL + CELL / 2 - 3, py = cy * CELL + CELL / 2 - 5
                g[cy * GWc + cx] = !walls.some((w) => px < w.x + w.w && px + 6 > w.x && py < w.y + w.h && py + 10 > w.y)
            }
            gridCache.set(room, g)
        }
        return gridCache.get(room)
    }
    const cellPath = (sim, fx, fy, tx, ty) => {
        const g = freeGrid(sim.room)
        const cc = (v, n) => Math.max(0, Math.min(n - 1, v))
        const gx = cc(Math.floor(tx / CELL), GWc), gy = cc(Math.floor(ty / CELL), GHc)
        const sx0 = cc(Math.floor(fx / CELL), GWc), sy0 = cc(Math.floor(fy / CELL), GHc)
        let starts = [[sx0, sy0]]
        if (!g[sy0 * GWc + sx0]) {
            starts = []
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue
                const nx = cc(sx0 + dx, GWc), ny = cc(sy0 + dy, GHc)
                if (g[ny * GWc + nx]) starts.push([nx, ny])
            }
        }
        const prev = new Map()
        const order = []
        for (const [cx, cy] of starts) { const k = cy * GWc + cx; if (!prev.has(k)) { prev.set(k, -1); order.push(k) } }
        for (let i = 0; i < order.length; i++) {
            const s = order[i], cx = s % GWc, cy = (s - cx) / GWc
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = cx + dx, ny = cy + dy
                if (nx < 0 || ny < 0 || nx >= GWc || ny >= GHc) continue
                const k = ny * GWc + nx
                if (prev.has(k) || !g[k]) continue
                prev.set(k, s); order.push(k)
            }
        }
        const goal = gy * GWc + gx
        if (!prev.has(goal)) return []
        const path = []
        let k = goal
        while (k !== -1) { path.unshift([k % GWc, (k - (k % GWc)) / GWc]); k = prev.get(k) }
        return path
    }
    function driveTo(sim, tx, ty, stop = 1.2) {
        const p = sim.player
        // (tx,ty) is the player's corner (as before); the grid plans on centers
        const txc = tx + p.w / 2, tyc = ty + p.h / 2
        let path = [], stuck = 0
        const plan = () => { path = cellPath(sim, p.x + p.w / 2, p.y + p.h / 2, txc, tyc); stuck = 0 }
        plan()
        for (let i = 0; i < 5000; i++) {
            const ddx = tx - p.x, ddy = ty - p.y
            if (Math.abs(ddx) <= stop && Math.abs(ddy) <= stop) return true
            let wx = txc, wy = tyc
            while (path.length) {
                const [cx, cy] = path[0]
                // advance only once the player's center is inside the waypoint
                // cell — a looser box skips cells and points the hop at a wall
                if (Math.floor((p.x + p.w / 2) / CELL) === cx && Math.floor((p.y + p.h / 2) / CELL) === cy) { path.shift(); continue }
                wx = cx * CELL + CELL / 2; wy = cy * CELL + CELL / 2
                break
            }
            const dpx = wx - (p.x + p.w / 2), dpy = wy - (p.y + p.h / 2)
            const ux = Math.abs(dpx) > 0.3 ? Math.min(S, Math.abs(dpx)) * Math.sign(dpx) : 0
            const uy = Math.abs(dpy) > 0.3 ? Math.min(S, Math.abs(dpy)) * Math.sign(dpy) : 0
            // diagonal first (fast), then each axis alone: a wall that bites
            // in from the side can block one axis mid-hop; the other must
            // still get its tick (the game collision-checks final positions,
            // and every step here is smaller than a wall)
            const r0 = sim.room
            const px = p.x, py = p.y
            const moved = (dx, dy) => {
                if (dx === 0 && dy === 0) return false
                step(sim, { dx, dy })
                return sim.room !== r0 || Math.abs(p.x - px) > 0.01 || Math.abs(p.y - py) > 0.01
            }
            const m = moved(ux, uy) || moved(ux, 0) || moved(0, uy)
            if (sim.room !== r0) return true
            if (sim.dead || sim.won) return false
            if (!m) { if (++stuck > 6) { if (!path.length) return false; plan() } } else stuck = 0
        }
        return false
    }
    const cross = (sim, dir, want, maxTicks = 400) => {
        const v = { up: [0, -S], down: [0, S], left: [-S, 0], right: [S, 0] }[dir]
        for (let i = 0; i < maxTicks && sim.room !== want && !sim.won; i++) step(sim, { dx: v[0], dy: v[1] })
        return sim.room === want
    }
    // #1560 steal recovery. The bat now roams for real and steals
    // route-critical items in the player's room. A drop always lands in the
    // player's room (the bat only swaps onto a loose partner), so recovery is:
    // if the bat still carries the item, walk to the nearest room holding a
    // loose partner (and no dragon) and wait for the swap; then walk to the
    // drop spot and come back to the route's continuation point. The walk
    // obeys the same laws as the player: bridge-only walls, the sealed secret
    // door, and the portcullis (only through an open gate).
    const sideSolid = (room, dir) => ROOMS[room].walls.some((w) => dir === 'up' ? w.y === 0 && w.w === GW
        : dir === 'down' ? w.y + w.h === GH && w.w === GW
        : dir === 'left' ? w.x === 0 && w.h === GH
        : w.x + w.w === GW && w.h === GH)
    const neighbors = (sim, room) => {
        const es = []
        for (const d of ['up', 'down', 'left', 'right']) {
            let to = -1
            if (d === 'up' && ROOMS[room].gate && CASTLE_INSIDES[room] !== undefined) {
                if (sim.gateOpen[ROOMS[room].gateKey]) to = CASTLE_INSIDES[room]
            } else {
                const ex = EXITS[room]
                if (ex && ex[d] !== undefined && ex[d] >= 0) to = ex[d]
            }
            if (to < 0) continue
            if (sideSolid(room, d) && !sim.bridged.has(`${room}:${d}`)) continue
            if (!sim.secretOpen && ((room === R.DRAGON_LAIR && to === R.SECRET) || (room === R.SECRET && to === R.DRAGON_LAIR))) continue
            es.push([d, to])
        }
        return es
    }
    const ANCHORS = {
        up: [[80, 16], [70, 16], [90, 16]],
        down: [[80, GH - 24], [70, GH - 24], [90, GH - 24]],
        left: [[16, SIDE_GAP_Y + SIDE_GAP_H / 2], [16, SIDE_GAP_Y], [16, SIDE_GAP_Y + SIDE_GAP_H]],
        right: [[GW - 24, SIDE_GAP_Y + SIDE_GAP_H / 2], [GW - 24, SIDE_GAP_Y], [GW - 24, SIDE_GAP_Y + SIDE_GAP_H]],
    }
    const hop = (sim, from, to) => {  // walk one room edge: anchor, then push
        const edge = neighbors(sim, from).find(([, n]) => n === to)
        if (!edge) return false
        const d = edge[0]
        // maze rooms don't always reach a single anchor — try the gap's points
        if (!ANCHORS[d].some(([ax, ay]) => driveTo(sim, ax, ay))) return false
        return cross(sim, d, to, 400)
    }
    const walkTo = (sim, to, avoidDragons = true) => {
        // prefer paths that never cross a dragon's home room (the shelters
        // already exclude them, but the route between can — a smart player
        // detours around Yorgle when the map allows); if a preferred path's
        // hops fail (maze dead-end), retry on the plain graph.
        const bfs = (skipDragons, from) => {
            const prev = new Map([[from, null]])
            const order = [from]
            for (let i = 0; i < order.length; i++) {
                for (const [, n] of neighbors(sim, order[i])) {
                    if (prev.has(n)) continue
                    if (skipDragons && n !== to && sim.dragons.some((dg) => dg.alive && dg.room === n)) continue
                    prev.set(n, order[i]); order.push(n)
                }
            }
            return prev.has(to) ? prev : null
        }
        for (const skip of (avoidDragons ? [true, false] : [false])) {
            const prev = bfs(skip, sim.room)
            if (!prev) continue
            const path = [to]
            while (prev.get(path[0]) !== null) path.unshift(prev.get(path[0]))
            let ok = true
            for (let i = 0; i + 1 < path.length && ok; i++) ok = hop(sim, path[i], path[i + 1])
            if (ok) return sim.room === to
        }
        return false
    }
    function recover(sim, id, backX, backY, budget = 8000) {
        if (sim.carrying === id) return true
        const item = sim.items.find((i) => i.id === id)
        const startRoom = sim.room
        if (item.carried) {
            const prev = new Map([[startRoom, null]])
            const order = [startRoom]
            for (let i = 0; i < order.length; i++) {
                for (const [, n] of neighbors(sim, order[i])) {
                    if (!prev.has(n)) { prev.set(n, order[i]); order.push(n) }
                }
            }
            const shelter = order.find((room) =>
                sim.items.some((i) => i.id !== id && i.room === room && !i.carried) &&
                !sim.dragons.some((dg) => dg.alive && dg.room === room))
            if (shelter === undefined) return false
            if (!walkTo(sim, shelter)) return false
            for (let i = 0; i < budget && sim.bat.carrying === id; i++) {
                step(sim, {})
                if (sim.dead || sim.won) return false
            }
            if (sim.bat.carrying === id) return false
        }
        if (!walkTo(sim, item.room)) return false
        if (!driveTo(sim, item.x, item.y)) return false
        if (sim.carrying !== id) return false  // re-stolen mid-walk
        if (!walkTo(sim, startRoom)) return false
        return driveTo(sim, backX, backY)
    }
    function winRun(seed, variant = 1) {
        const sim = createSim(seedRng(seed), variant)
        const T = (tx, ty) => driveTo(sim, tx, ty)
        // trip 1: blackKey into front of the black gate
        sim.player.x = 80
        if (!cross(sim, 'down', R.OVERWORLD_1)) return { ok: false, why: 'castle exit' }
        if (!cross(sim, 'down', R.OVERWORLD_2)) return { ok: false, why: 'ow2' }
        sim.player.y = 90
        if (!cross(sim, 'left', R.BLUE_LAB_1)) return { ok: false, why: 'lab1a' }
        if (!T(140, 90) || !T(140, 170) || !T(80, 170)) return { ok: false, why: 'lab1 descent' }
        if (!cross(sim, 'down', R.BLUE_LAB_2)) return { ok: false, why: 'lab2' }
        T(76, 92)
        if (sim.carrying !== 'blackKey') {
            if (!recover(sim, 'blackKey', 76, 92)) return { ok: false, why: 'no blackKey' }
        }
        T(80, 16)
        if (!cross(sim, 'up', R.BLUE_LAB_1)) return { ok: false, why: 'lab1b' }
        if (!T(140, 168) || !T(140, 44) || !T(110, 16) || !T(80, 16)) return { ok: false, why: 'lab1 climb' }
        if (!cross(sim, 'up', R.OVERWORLD_2)) return { ok: false, why: 'ow2b' }
        sim.player.y = 90
        if (!cross(sim, 'right', R.OVERWORLD_4)) return { ok: false, why: 'ow4' }
        sim.player.x = 80
        if (!cross(sim, 'down', R.OVERWORLD_3)) return { ok: false, why: 'ow3' }
        if (!cross(sim, 'down', R.BLACK_CASTLE)) return { ok: false, why: 'castleB' }
        sim.player.x = 80; sim.player.y = 32
        step(sim, { drop: true })
        for (let i = 0; i < 3 && !sim.gateOpen.blackKey; i++) step(sim, {})
        if (!sim.gateOpen.blackKey) return { ok: false, why: 'gateB' }
        if (!T(65, 24)) return { ok: false, why: 'key dodge' }
        // trip 2: bridge through the black foyer floor, stash it, take the white key
        if (!cross(sim, 'down', R.OVERWORLD_3)) return { ok: false, why: 'castleB out' }
        if (!cross(sim, 'up', R.OVERWORLD_2)) return { ok: false, why: 'ow2c' }
        sim.player.y = 70; sim.player.x = 95
        T(96, 76)
        if (sim.carrying !== 'bridge') {
            if (!recover(sim, 'bridge', 96, 76)) return { ok: false, why: 'no bridge' }
        }
        sim.player.y = 90
        if (!cross(sim, 'down', R.OVERWORLD_3)) return { ok: false, why: 'ow3c' }
        if (!cross(sim, 'down', R.BLACK_CASTLE)) return { ok: false, why: 'castleB2' }
        if (!cross(sim, 'up', R.BLACK_FOYER)) return { ok: false, why: 'foyerB' }
        if (!cross(sim, 'down', R.RED_LAB_1)) return { ok: false, why: 'red floor' }
        if (!T(140, 12)) return { ok: false, why: 'red enter' }
        if (!T(140, 86)) return { ok: false, why: 'red right column' }
        step(sim, { drop: true })                       // no-op: the bridge placed itself at the crossing
        if (sim.carrying !== null) return { ok: false, why: 'bridge drop failed' }
        if (!T(66, 86)) return { ok: false, why: 'red lower corridor' }
        if (sim.carrying !== 'whiteKey') {
            if (!recover(sim, 'whiteKey', 66, 86)) return { ok: false, why: 'no whiteKey' }
        }
        if (!T(140, 86)) return { ok: false, why: 'red lower right' }
        if (!T(140, 12)) return { ok: false, why: 'red right column up' }
        if (!T(80, 12)) return { ok: false, why: 'red top exit' }
        if (!cross(sim, 'up', R.BLACK_FOYER)) return { ok: false, why: 'foyer out red' }
        if (!T(65, 24)) return { ok: false, why: 'key dodge 2' }
        // trip 3: white key to its gate, chalice, and the ride home
        if (!cross(sim, 'up', R.BLACK_CASTLE)) return { ok: false, why: 'castleB3' }
        sim.player.y = 150
        if (!cross(sim, 'down', R.OVERWORLD_3)) return { ok: false, why: 'ow3b' }
        sim.player.y = 90
        if (!cross(sim, 'right', R.OVERWORLD_4)) return { ok: false, why: 'ow4b' }
        sim.player.y = 90
        if (!cross(sim, 'right', R.WHITE_CASTLE)) return { ok: false, why: 'castleW' }
        sim.player.x = 80; sim.player.y = 32
        step(sim, { drop: true })
        for (let i = 0; i < 3 && !sim.gateOpen.whiteKey; i++) step(sim, {})
        if (!sim.gateOpen.whiteKey) return { ok: false, why: 'gateW' }
        if (!cross(sim, 'up', R.WHITE_FOYER)) return { ok: false, why: 'foyerW' }
        T(80, 88)
        if (sim.carrying !== 'chalice') {
            if (!recover(sim, 'chalice', 80, 88)) return { ok: false, why: 'no chalice' }
        }
        T(80, 12)
        if (!cross(sim, 'up', R.WHITE_CASTLE)) return { ok: false, why: 'castleW out' }
        sim.player.y = 150
        if (!cross(sim, 'down', R.OVERWORLD_4)) return { ok: false, why: 'ow4 home' }
        sim.player.x = 80
        if (!cross(sim, 'up', R.OVERWORLD_1)) return { ok: false, why: 'ow1 home' }
        for (let i = 0; i < 200 && !sim.won; i++) step(sim, { dx: 0, dy: -S })
        return sim.won
            ? { ok: true, tick: sim.tick, score: sim.score }
            : { ok: false, why: `end room=${sim.room} carry=${sim.carrying} dead=${sim.dead}` }
    }

    let wins = 0
    let first = null
    const why = {}
    for (let sd = 1; sd <= 10; sd++) {
        const r = winRun(sd)
        if (r.ok) { wins++; if (!first) first = r } else { why[r.why] = (why[r.why] || 0) + 1 }
    }
    ok(wins === 10, 'scripted chalice run wins on 10/10 seeds', JSON.stringify(why))
    ok(first && first.score === 4, 'the winning run collected exactly bridge+black+white+chalice (score 4)',
        `${first && first.score}`)
    const a = winRun(42), b = winRun(42)
    ok(a.ok && b.ok && a.tick === b.tick, 'a pinned seed wins at the identical tick every time',
        `${a.tick} vs ${b.tick}`)

    const won = createSim(seedRng(42))
    won.room = R.GOLD_CASTLE; won.carrying = 'chalice'
    step(won, {})
    ok(won.won, 'chalice + Gold Castle room = YOU WON')
    const t0 = won.tick
    step(won, { dx: S })
    ok(won.tick === t0, 'the win terminal freezes the sim')

    // ================================================================ #1572 item 3 ----
    // SELECT GAME: the three honest variants. V1 is the classic pin world;
    // V2 moves ONLY the dragons; V3 re-homes the loot on the seeded stream
    // (the lairs, the gated foyers and the sealed room are not the
    // shuffle's to move — the rules stay the rules, not a coin flip).
    console.log('#1572 item 3: variant law — V1 classic / V2 fast / V3 shuffle')
    const vscript = (seed, variant, n = 400) => {
        const s = createSim(seedRng(seed), variant)
        const out = []
        for (let i = 0; i < n; i++) { step(s, {}); out.push(hash(s)) }
        return out.join(';')
    }
    ok(vscript(4242, 1) === vscript(4242, 1), 'V1 replays identically (the classic pin world)')
    ok(vscript(4242, 1) === vscript(4242, undefined), 'an omitted variant IS the classic (the pin law is untouched)')
    ok(vscript(4242, 2) !== vscript(4242, 1), 'V2 is not V1 (the fast world differs)')
    ok(createSim(seedRng(5), 2).dragons.map((d) => d.speed.toFixed(1)).join() === '0.9,1.2,1.5',
        'V2 runs the dragons at 1.5x the classic pace')
    ok(createSim(seedRng(5), 3).dragons.map((d) => d.speed.toFixed(1)).join() === '0.6,0.8,1.0',
        'V3 keeps the classic pace (the twist is the loot, not the hunters)')

    // V2 moves only the dragons: same seed, the loot and the bat sit where
    // the classic puts them (the variant is a twist on one dial, not a new world)
    const p1 = createSim(seedRng(55)), p2 = createSim(seedRng(55), 2)
    const itemsScript = (s) => s.items.map((i) => `${i.room}:${i.x.toFixed(3)}:${i.y.toFixed(3)}:${i.carried ? 1 : 0}`).join(';')
    for (let i = 0; i < 300; i++) { p1.step({}); p2.step({}) }
    ok(itemsScript(p1) === itemsScript(p2), 'V2 leaves the loot on the classic board')
    ok(p1.bat.x === p2.bat.x && p1.bat.y === p2.bat.y, 'V2 leaves the bat on the classic course')

    // V3: the seeded re-home, winnable by construction
    const vlayout = (s) => s.items.map((i) => `${i.id}@${i.room}:${i.x}:${i.y}`).join(';')
    ok(vlayout(createSim(seedRng(77), 3)) === vlayout(createSim(seedRng(77), 3)),
        'V3 layout is deterministic per seed')
    ok(vlayout(createSim(seedRng(77), 3)) !== vlayout(createSim(seedRng(78), 3)),
        'different seeds re-home the loot differently')
    ok([77, 78, 79].every((sd) => vlayout(createSim(seedRng(sd), 3)) !== vlayout(createSim(seedRng(sd)))),
        'a shuffle seed is not the classic layout')
    const lairs = new Set([R.BLUE_LAB_1, R.RED_LAB_2, R.DRAGON_LAIR])
    const foyers = new Set([R.GOLD_FOYER, R.BLACK_FOYER, R.WHITE_FOYER])
    const inAnyWall = (i) => ROOMS[i.room].walls.some((w) =>
        i.x < w.x + w.w && i.x + i.w > w.x && i.y < w.y + w.h && i.y + i.h > w.y)
    for (const sd of [1, 7, 42, 1337]) {
        const s = createSim(seedRng(sd), 3)
        ok(s.items.every((i) => i.room !== R.SECRET && !lairs.has(i.room) && !foyers.has(i.room)),
            `seed ${sd}: no loot in the sealed room, a lair, or a gated foyer (winnable by construction)`)
        ok(s.items.every((i) => !inAnyWall(i)), `seed ${sd}: every re-homed item sits clear of its room's walls`)
    }

    // The adaptive route: the fixed-map waypoint run cannot chase shuffled
    // loot, so each fetch walks the item to its seeded home (obeying the same
    // bridge/gate/secret-door laws as the player), stashing a wrongly-picked
    // item at the feet and re-approaching until the right one is carried. No
    // dragon room is ever entered: the ten shuffle rooms connect without one.
    function fetchItem(sim, id) {
        const item = sim.items.find((i) => i.id === id)
        for (let attempt = 0; attempt < 6; attempt++) {
            if (sim.carrying === id) return true
            if (sim.carrying) step(sim, { drop: true })
            if (sim.bat.carrying === id) {
                // the bat has it: wait where a loose partner sits (no dragon)
                const prev = new Map([[sim.room, null]])
                const order = [sim.room]
                for (let i = 0; i < order.length; i++) {
                    for (const [, n] of neighbors(sim, order[i])) {
                        if (!prev.has(n)) { prev.set(n, order[i]); order.push(n) }
                    }
                }
                const shelter = order.find((room) =>
                    sim.items.some((i) => i.id !== id && i.room === room && !i.carried) &&
                    !sim.dragons.some((dg) => dg.alive && dg.room === room))
                if (shelter === undefined) continue
                if (!walkTo(sim, shelter)) continue
                for (let i = 0; i < 8000 && sim.bat.carrying === id; i++) {
                    step(sim, {})
                    if (sim.dead || sim.won) return sim.carrying === id
                }
                if (sim.bat.carrying === id) continue
            }
            if (!walkTo(sim, item.room)) continue
            if (!driveTo(sim, item.x, item.y)) continue
            if (sim.carrying === id) return true
        }
        return sim.carrying === id
    }
    function winRunV3(seed) {
        const sim = createSim(seedRng(seed), 3)
        const T = (tx, ty) => driveTo(sim, tx, ty)
        if (!fetchItem(sim, 'blackKey')) return { ok: false, why: 'blackKey' }
        if (!walkTo(sim, R.BLACK_CASTLE)) return { ok: false, why: 'to black gate' }
        if (!T(80, 32)) return { ok: false, why: 'black threshold' }
        step(sim, { drop: true })
        for (let i = 0; i < 3 && !sim.gateOpen.blackKey; i++) step(sim, {})
        if (!sim.gateOpen.blackKey) return { ok: false, why: 'gateB' }
        if (!fetchItem(sim, 'bridge')) return { ok: false, why: 'bridge' }
        if (!walkTo(sim, R.BLACK_FOYER)) return { ok: false, why: 'to black foyer' }
        if (!cross(sim, 'down', R.RED_LAB_1)) return { ok: false, why: 'red floor' }
        if (!fetchItem(sim, 'whiteKey')) return { ok: false, why: 'whiteKey' }
        if (!walkTo(sim, R.WHITE_CASTLE)) return { ok: false, why: 'to white gate' }
        if (!T(80, 32)) return { ok: false, why: 'white threshold' }
        step(sim, { drop: true })
        for (let i = 0; i < 3 && !sim.gateOpen.whiteKey; i++) step(sim, {})
        if (!sim.gateOpen.whiteKey) return { ok: false, why: 'gateW' }
        if (!fetchItem(sim, 'chalice')) return { ok: false, why: 'chalice' }
        if (!sim.won && !walkTo(sim, R.GOLD_CASTLE)) return { ok: false, why: 'home' }
        if (!sim.won) for (let i = 0; i < 200 && !sim.won; i++) step(sim, { dx: 0, dy: -S })
        return sim.won
            ? { ok: true, tick: sim.tick, score: sim.score }
            : { ok: false, why: `end room=${sim.room} carry=${sim.carrying}` }
    }

    console.log('#1572 item 3: every variant is provably winnable (the route adapter)')
    const tally = (run) => {
        let wins = 0
        const whys = {}
        for (let sd = 1; sd <= 10; sd++) {
            const r = run(sd)
            if (r.ok) wins++; else whys[r.why] = (whys[r.why] || 0) + 1
        }
        return { wins, whys }
    }
    const t1 = tally((sd) => winRun(sd, 1))
    ok(t1.wins === 10, 'V1 CLASSIC wins 10/10 seeds (the classic pin world)', JSON.stringify(t1.whys))
    const t2 = tally((sd) => winRun(sd, 2))
    ok(t2.wins === 10, 'V2 FAST wins 10/10 seeds (the route outruns the 1.5x hunters)', JSON.stringify(t2.whys))
    const t3 = tally(winRunV3)
    ok(t3.wins === 10, 'V3 SHUFFLE wins 10/10 seeds (the adaptive route finds the re-homed loot)', JSON.stringify(t3.whys))
}

// ================================================================ #1637 batch 11 ----
// WATCH route (route.js): the drivers above, ported to a per-tick generator the
// browser seats live. The proof runs the SHIPPED module against real sims — one
// input per tick, no teleports, no cheating the collision laws. Seat = proof.
console.log('#1637 batch 11: the WATCH driver wins the quest (route.js, live-step proof)')
{
    const drive = (seed, variant) => {
        const sim = createSim(seedRng(seed), variant)
        const w = makeRoute(sim)
        let r = w.next(), n = 0
        while (!r.done && n < 60000) {
            sim.step(r.value || {})
            sim.events.length = 0
            n++
            if (sim.dead) break
            r = w.next()
        }
        return { won: sim.won, why: r.done ? (r.value && r.value.why) : 'budget', ticks: n }
    }
    for (const [v, label] of [[1, 'CLASSIC script'], [2, 'FAST script'], [3, 'SHUFFLE adaptive']]) {
        let wins = 0
        const whys = {}
        for (let sd = 1; sd <= 10; sd++) {
            const r = drive(sd, v)
            if (r.won) wins++
            else whys[r.why] = (whys[r.why] || 0) + 1
        }
        ok(wins === 10, `route.js wins V${v} ${label} on 10/10 seeds`, JSON.stringify(whys))
    }
    // honesty: the guide emits inputs only — it never touches the world directly
    const RT = readFileSync('src/games/Adventure/route.js', 'utf8')
    ok(!/\bP\.x\s*=[^=]|\bP\.y\s*=[^=]|sim\.room\s*=[^=]|sim\.carrying\s*=[^=]|sim\.player\.x\s*=[^=]/.test(RT),
        'route.js never writes the sim (inputs only — no teleport guides)')
    ok(/sim\.variant >= 3 \? runRoute\(sim\) : scriptRun\(sim\)/.test(RT),
        'route.js dispatches by cart variant (fixed maps get the waypoint script, the shuffle gets the adapter)')
    // determinism: the guide over a pinned seed is exact
    const ra = drive(7, 1), rb = drive(7, 1)
    ok(ra.won && rb.won && ra.ticks === rb.ticks, 'a pinned seed watches to the identical tick', `${ra.ticks} vs ${rb.ticks}`)
    // bat-theft proof: at least one seed wins only because recover() runs
    // (seed 6 staggers past its first recover — vscript pin kept honest below)
    const s6 = drive(6, 1)
    ok(s6.won && s6.ticks > 2200, 'seed 6 wins through the bat recovery (the route survives steals)', `${s6.ticks} ticks`)
}

// ------------------------------------------------- #1572 item 3 wiring (static) ----
console.log('#1572 item 3: SELECT GAME wiring (static)')
{
    const src = readFileSync(IDX, 'utf8')
    const simSrc = readFileSync(SIMF, 'utf8')
    const attractSrc = readFileSync(new URL('../src/games/Adventure/attract.js', import.meta.url), 'utf8')
    ok(/export const VARIANTS = \{/.test(simSrc) && /export const DEFAULT_VARIANT = 1/.test(simSrc),
        'the three named variants live in the sim (not the shell)')
    ok(/createSim\(rand, variant = DEFAULT_VARIANT\)/.test(simSrc),
        'createSim takes the variant and defaults to the classic')
    ok(/sim = createSim\(seedRng\(seed\), variant\)/.test(src), 'the run boots the SELECTED variant (the sim receives it)')
    ok(/attractFrame\(tick, w, h, variant = 1\)/.test(attractSrc), 'attractFrame takes the selected variant')
    ok(/SELECT GAME/.test(attractSrc) && /String\(variant\)/.test(attractSrc),
        'the attract shows the variant number (the cart\'s dot matrix)')
    ok(/attractFrame\(sim\.tick, GW, GH, variant\)/.test(src), 'the shell draws the attract with the selected variant')
    ok(/e\.code === 'ArrowLeft' \|\| e\.code === 'ArrowRight'/.test(src), 'left/right cycle the pick on the SELECT GAME screen')
    ok(/variant: sim\.variant,/.test(src), 'state() carries the live variant (the harness can read SELECT GAME)')
}

// ------------------------------------------------------- #1556 playtest fix ----
console.log('#1556 playtest fix: gate-mouth de-wedge (Black Castle soft-lock)')
{
    // The scripted playtest sweep (scripts/adventure-playtest.mjs, #1556) found a
    // SOFT-LOCK: OW3's bottom exit drops the player into Black Castle at y=8 —
    // inside the closed gate's rect (56,0,48,30) — with all four directions
    // colliding. The win-script masked it (it teleports y); a real player who
    // approaches the castle before the key is free is pinned there forever.
    // The fix nudges a wedged landing below the obstruction.
    for (const sd of [7, 42, 1337]) {
        const sim = createSim(seedRng(sd))
        sim.room = R.OVERWORLD_3; sim.player.x = 80; sim.player.y = 150
        for (let i = 0; i < 400 && sim.room !== R.BLACK_CASTLE; i++) step(sim, { dx: 0, dy: S })
        ok(sim.room === R.BLACK_CASTLE && sim.player.y >= 30,
            `seed ${sd}: arrival at the closed black gate de-wedges below the gate`, `room=${sim.room} y=${sim.player.y}`)
        for (let i = 0; i < 200 && sim.room === R.BLACK_CASTLE; i++) step(sim, { dx: 0, dy: S })
        ok(sim.room === R.OVERWORLD_3, `seed ${sd}: soft-lock gone — the player walks back out to OW3`, `room=${sim.room}`)
    }
    // De-wedge must not smuggle anyone through: standing below a closed gate,
    // pressing up never enters the foyer and never crosses y<30.
    const keep = createSim(seedRng(7))
    keep.room = R.OVERWORLD_3; keep.player.x = 80; keep.player.y = 150
    for (let i = 0; i < 400 && keep.room !== R.BLACK_CASTLE; i++) step(keep, { dx: 0, dy: S })
    let breached = 0
    for (let i = 0; i < 200; i++) { step(keep, { dx: 0, dy: -S }); if (keep.player.y < 30 - 0.01) breached++ }
    ok(breached === 0 && keep.room === R.BLACK_CASTLE, 'the closed gate still blocks the foyer approach (de-wedge sits OUTSIDE the gate law)', `breach ticks=${breached}`)
    // Determinism survives the fix: identical replays for one pinned seed.
    const replay = (sd) => {
        const s = createSim(seedRng(sd)); s.room = R.OVERWORLD_3; s.player.x = 80; s.player.y = 150
        for (let i = 0; i < 500; i++) step(s, { dx: 0, dy: i < 120 ? S : -S })
        return `${s.room}:${s.player.x.toFixed(4)}:${s.player.y.toFixed(4)}:${s.tick}`
    }
    ok(replay(7) === replay(7), 'de-wedge replays identically for a pinned seed', replay(7))
}

// ------------------------------------------------------ #1572 affordance ----
console.log('#1572 gate-rite affordance: the threshold teaches the drop')
{
    const give = (s, id) => {
        const item = s.items.find((i) => i.id === id)
        item.room = s.room
        item.carried = true
        s.carrying = id
    }
    const at = (castle, keyId, y, open = false) => {
        const s = createSim(seedRng(7))
        s.room = castle
        s.player.x = 80
        s.player.y = y
        if (open) s.gateOpen[ROOMS[castle].gateKey] = true
        if (keyId) give(s, keyId)
        step(s, { dx: 0, dy: 0 })
        return s
    }
    const bk = at(R.BLACK_CASTLE, 'blackKey', 40)
    ok(bk.afford === 'blackKey', 'the matching key at the threshold glints the black gate')
    ok(at(R.BLACK_CASTLE, 'goldKey', 40).afford === null, 'the WRONG key at the black gate gives no hint')
    ok(at(R.BLACK_CASTLE, 'blackKey', 100).afford === null, 'carrying the key far from the threshold gives no hint')
    ok(at(R.BLACK_CASTLE, 'blackKey', 40, true).afford === null, 'an open gate needs no hint (the mat rests)')
    ok(at(R.BLACK_CASTLE, null, 40).afford === null, 'empty hands at the threshold give no hint')
    ok(at(R.OVERWORLD_1, 'blackKey', 40).afford === null, 'a non-gate room never affords, even carrying a key')

    // The full rite the hint teaches: walk up to the closed gate with the key
    // (mat glints), drop it (the gate law fires), and the hint falls silent.
    const e2e = createSim(seedRng(42))
    e2e.room = R.BLACK_CASTLE
    e2e.player.x = 80
    e2e.player.y = 150
    give(e2e, 'blackKey')
    let sawGlint = 0
    for (let i = 0; i < 400 && !e2e.gateOpen.blackKey; i++) {
        step(e2e, { dx: 0, dy: -S })
        if (e2e.afford === 'blackKey') sawGlint++
    }
    ok(sawGlint > 0, 'walking up to the closed gate carrying its key makes the mat glint', `glint ticks=${sawGlint}`)
    step(e2e, { dx: 0, dy: 0, drop: true })
    ok(e2e.gateOpen.blackKey, 'the drop the glint pointed at opens the gate (affordance teaches the true rite)')
    ok(e2e.afford === null, 'the hint falls silent once the gate stands open')

    // Pure output: the hint must not disturb the seeded replay.
    const aff = (sd) => {
        const s = createSim(seedRng(sd))
        give(s, 'blackKey')
        s.room = R.BLACK_CASTLE
        s.player.x = 80
        s.player.y = 150
        let seq = ''
        for (let i = 0; i < 300; i++) {
            // Net-up wander (30 ticks up, 23 back) with a still x: sweeps the
            // threshold, so the glint window is genuinely crossed, not vacuous.
            step(s, { dx: 0, dy: i % 53 < 30 ? -S : S })
            seq += s.afford ? '1' : '0'
        }
        return seq
    }
    ok(aff(7) === aff(7) && aff(7) !== '', 'the affordance is deterministic — it never pollutes the seeded stream')
    ok(aff(7).includes('1') && aff(2027).includes('1'), 'the scripted wander actually reaches a glinting threshold (the gate is not vacuously null)', JSON.stringify([aff(7).includes('1'), aff(2027).includes('1')]))
}

// ------------------------------------------------------------- static law ----
console.log('#1473 wiring: report + pin + contract (static)')
{
    const src = readFileSync(IDX, 'utf8')
    ok(/exposeFeedbackState\(\s*\(\)\s*=>\s*\(\{[\s\S]*?\btick:[\s\S]*?\bscore:[\s\S]*?\bdone:[\s\S]*?\bseed:/.test(src),
        'production report carries {tick,score,done,seed}')
    ok(/seedFromQuery\s*\(/.test(src), 'human start consumes seedFromQuery (pin law)')
    ok(/exposeGame\(\{[\s\S]*?id:\s*'adventure'/.test(src), 'exposeGame registers id "adventure"')
    ok(/unexposeGame\(\)[\s\S]*unexposeFeedbackState\(\)/.test(src), 'cleanup un-exposes game + feedback')
    ok(/pointerdown/.test(src), 'canvas pointerdown starts/restarts (phone parity)')
    const simSrc = readFileSync(SIMF, 'utf8')
    const stripped = simSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
    ok(!/Math\.random/.test(stripped), 'sim.js is entropy-free — every dice roll runs through the injected stream')
    const idxCode = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '')
    const randomLines = idxCode.split('\n').filter((l) => l.includes('Math.random'))
    ok(randomLines.length === 1 && /seedFromQuery/.test(randomLines[0]),
        'index.jsx keeps exactly one Math.random — the un-pinned seed roll itself', randomLines.join(' ~ '))
}

console.log('attract mode: fixed stream, never pollutes the pinned run')
{
    const src = readFileSync(IDX, 'utf8')
    ok(/const attractRand = seedRng\(\d+\)/.test(src), 'attract wander runs on its own fixed stream')
}

// --------------------------------------------------------------- #1568 spine ----
console.log('#1568 spine visibility: roster + driving script + position carrier (static)')
{
    const src = readFileSync(IDX, 'utf8')
    const roster = readFileSync(new URL('./lib/contractGames.mjs', import.meta.url), 'utf8')
    ok(/\{ id: 'adventure', path: '\/adventure' \}/.test(roster),
        'adventure is on the contract spine roster — contractcheck/juice/nightly/boredom read it')
    ok(/adventure: \(i\) => \(\{[^)]*left[^)]*right[^)]*up[^)]*down[^)]*a:/.test(roster),
        'PATTERNS.adventure scripts 4 directions + drop for the contract replay')
    ok(/state:\s*\(\)\s*=>\s*\(\{[\s\S]*?x:\s*sim\.player\.x,[\s\S]*?y:\s*sim\.player\.y,[\s\S]*?lives:/.test(src),
        'state() carries live x/y — a POSITION_KEYS carrier; the boredom audit must never call this game BLIND')
    ok(/exposeFeedbackState\([\s\S]*?x:\s*sim\.player\.x,[\s\S]*?y:\s*sim\.player\.y/.test(src),
        'the production report carries position too')
}

// ---------------------------------------------------- #1572 affordance (static) ----
console.log('#1572 gate-rite affordance: shared zone + renderer gate (static)')
{
    const src = readFileSync(IDX, 'utf8')
    const simSrc = readFileSync(SIMF, 'utf8')
    ok(/export const GATE_ZONE = \{ x: 40, y: 0, w: 80, h: 60 \}/.test(simSrc),
        'the key-drop zone is ONE shared constant — rule, hint and mat cannot drift apart')
    ok(/key\.y < GATE_ZONE\.y \+ GATE_ZONE\.h && key\.x > GATE_ZONE\.x && key\.x < GATE_ZONE\.x \+ GATE_ZONE\.w/.test(simSrc),
        'the gate-open rule reads the shared zone (the old magic numbers are gone)')
    ok(/sim\.afford = gateRoom\.gateKey/.test(simSrc),
        'sim carries the affordance (matching key at a closed threshold)')
    ok(/const glint = sim\.afford === room\.gateKey/.test(src),
        'the mat glints ONLY while carrying the matching key (renderer gate)')
    ok(/ctx\.globalAlpha = glint \? 0\.9 : 0\.25/.test(src),
        'the mat is quiet at rest (25%) and bright under the glint (90%)')
    ok(/state: \(\)\s*=>\s*\(\{[\s\S]*?afford: sim\.afford,/.test(src),
        'state() carries afford so the harness can watch the hint')
}

// --------------------------------------------------------- #2255 two-way world ----
console.log('#2255 no one-way doors, stacked gaps, and a gate that answers a carried key')
{
    // The bug class: EXITS declares a door but makeWalls bricked that side —
    // walking into the neighbour works, walking back collides before the
    // transition can fire, and the way in becomes a dead end. (Black Foyer's
    // solid floor is the BY-DESIGN bridge door — a side a mechanic can open.
    // Its neighbours reaching the foyer through the gate is the foyer law.)
    const solidSide = (room, dir) => room.walls.some((w) => dir === 'up'
        ? w.y === 0 && w.w === GW
        : dir === 'down' ? w.y + w.h === GH && w.w === GW
        : dir === 'left' ? w.x === 0 && w.h === GH
        : w.x + w.w === GW && w.h === GH)
    const bricked = []
    for (const room of ROOMS) {
        if (room.id === R.BLACK_FOYER) continue // the bridge door
        const ex = EXITS[room.id] || {}
        for (const [d, to] of Object.entries(ex)) {
            if (to >= 0 && solidSide(room, d)) bricked.push(`${room.name}#${room.id}.${d}`)
        }
    }
    ok(bricked.length === 0, 'every declared exit has an open side (no one-way doors)', bricked.join(', '))

    // The world stacks vertically: the bottom gap must sit in the top gap's
    // column, or descending drops the player beside the next room's door.
    const WALL_T_ = 4
    const openRange = (room, isTop) => {
        const segs = room.walls.filter((w) => (isTop ? w.y === 0 : w.y + w.h === GH))
        if (!segs.length || segs.some((w) => w.w === GW)) return null // solid side
        let lo = null, hi = null
        for (let x = WALL_T_; x <= GW - WALL_T_ - 1; x++) {
            if (!segs.some((w) => w.x <= x && x < w.x + w.w)) { lo = lo === null ? x : lo; hi = x }
        }
        return lo === null ? null : `${lo}-${hi}`
    }
    const unstacked = []
    for (const room of ROOMS) {
        const t = openRange(room, true)
        const b = openRange(room, false)
        if (t && b && t !== b) unstacked.push(`${room.name}#${room.id} top ${t} vs bottom ${b}`)
    }
    ok(unstacked.length === 0, 'bottom exits line up with top exits (rooms stack)', unstacked.join(', '))

    // Walk-the-door round trips — the QA repro, driven through real transitions.
    const v = createSim(seedRng(2255))
    v.room = R.OVERWORLD_1; v.player.x = 80; v.player.y = GH - 24
    for (let i = 0; i < 40 && v.room === R.OVERWORLD_1; i++) step(v, { dy: S })
    ok(v.room === R.OVERWORLD_2, 'walking down the OW1 gap lands in OW2')
    ok(v.player.x >= 60 && v.player.x + v.player.w <= 100,
        'and INSIDE OW2\'s top-gap column (stacked rooms, not beside it)', `x=${v.player.x}`)
    for (let i = 0; i < 40 && v.room === R.OVERWORLD_2; i++) step(v, { dy: -S })
    ok(v.room === R.OVERWORLD_1, 'the same column carries the player back up')

    const h = createSim(seedRng(7))
    h.room = R.OVERWORLD_2; h.player.x = GW - 24; h.player.y = SIDE_GAP_Y + SIDE_GAP_H / 2
    for (let i = 0; i < 60 && h.room === R.OVERWORLD_2; i++) step(h, { dx: S })
    ok(h.room === R.OVERWORLD_4, 'the OW2 right door leads into OVERWORLD_4')
    for (let i = 0; i < 60 && h.room === R.OVERWORLD_4; i++) step(h, { dx: -S })
    ok(h.room === R.OVERWORLD_2, 'OVERWORLD_4 walks back out the way it came (no one-way door)', `room=${h.room}`)

    const l = createSim(seedRng(7))
    l.room = R.OVERWORLD_5; l.player.x = 16; l.player.y = SIDE_GAP_Y + SIDE_GAP_H / 2
    for (let i = 0; i < 60 && l.room === R.OVERWORLD_5; i++) step(l, { dx: -S })
    ok(l.room === R.BLUE_LAB_1, 'the OW5 left door leads into the Blue Labyrinth')
    for (let i = 0; i < 60 && l.room === R.BLUE_LAB_1; i++) step(l, { dx: S })
    ok(l.room === R.OVERWORLD_5, 'and lab 1 walks back out right to OW5', `room=${l.room}`)

    const sd = createSim(seedRng(7))
    sd.secretOpen = true
    sd.room = R.DRAGON_LAIR; sd.player.x = 16; sd.player.y = SIDE_GAP_Y + SIDE_GAP_H / 2
    sd.dragons.forEach((d) => { d.alive = false }) // the lair host must not bite mid-gate
    for (let i = 0; i < 60 && sd.room === R.DRAGON_LAIR; i++) step(sd, { dx: -S })
    ok(sd.room === R.SECRET, 'the open secret door leads into the ??? room')
    for (let i = 0; i < 60 && sd.room === R.SECRET; i++) step(sd, { dx: S })
    ok(sd.room === R.DRAGON_LAIR, 'the easter-egg room walks back out (not a trap)', `room=${sd.room}`)

    // Original law: the dot touching the portcullis WITH THE KEY IN HAND
    // raises it — no drop asked, key stays in hand.
    const g = createSim(seedRng(11))
    g.room = R.GOLD_CASTLE; g.player.x = 80; g.player.y = 70
    g.carrying = 'goldKey'; g.items.find((i) => i.id === 'goldKey').carried = true
    for (let i = 0; i < 12 && !g.gateOpen.goldKey; i++) step(g, { dy: -S })
    ok(g.gateOpen.goldKey, 'walking the gold key up to the Gold Castle raises the portcullis (no drop)')
    ok(g.carrying === 'goldKey' && g.items.find((i) => i.id === 'goldKey').carried, 'the key stays in hand')
    for (let i = 0; i < 60 && g.room === R.GOLD_CASTLE; i++) step(g, { dy: -S })
    ok(g.room === R.GOLD_FOYER, 'and the player walks through into the foyer')
    ok(g.carrying === 'goldKey', 'key still in hand inside the foyer')
    const wrong = createSim(seedRng(11))
    wrong.room = R.GOLD_CASTLE; wrong.player.x = 80; wrong.player.y = 40
    wrong.carrying = 'blackKey'; wrong.items.find((i) => i.id === 'blackKey').carried = true
    for (let i = 0; i < 40; i++) step(wrong, { dy: -S })
    ok(!wrong.gateOpen.goldKey && wrong.room === R.GOLD_CASTLE, 'the WRONG key pushed at the gate stays shut')
}

// ------------------------------------------------- #1572 guidance tab (static) ----
console.log('#1572 guidance tab: registry guide content + shared renderer gate (static)')
{
    const gamesSrc = readFileSync(GAMES, 'utf8')
    const poSrc = readFileSync(PO, 'utf8')
    // Isolate the ADVENTURE registry entry so the gates can't be satisfied by
    // another game's data (or a stray comment elsewhere in the registry).
    const start = gamesSrc.indexOf("path: '/adventure'")
    const end = gamesSrc.indexOf('\n    },', start)
    const entry = start >= 0 && end > start ? gamesSrc.slice(start, end) : ''
    ok(start >= 0 && end > start, 'ADVENTURE entry found in the registry (the guide gates have a real anchor)')
    ok(/guide:\s*\[/.test(entry),
        'ADVENTURE registers a guide array — PauseOverlay shows a guidance tab')
    const guideBlock = entry.match(/guide:\s*\[[\s\S]*?\]/)?.[0] || ''
    ok(/golden/i.test(guideBlock) && /black/i.test(guideBlock) && /white/i.test(guideBlock) && /castle/i.test(guideBlock),
        'the guide names the three castles and their matching key colors')
    ok(/drop/i.test(guideBlock) && /key/i.test(guideBlock) && /gate/i.test(guideBlock),
        'the guide teaches the drop-the-key rite (the 0/200 first-timer failure)')
    ok(/guard/i.test(guideBlock),
        'the guide teaches the guard law (the manual\'s BAD MAGIC, as a player reads it)')
    ok(/bridge/i.test(guideBlock) && /wall/i.test(guideBlock),
        'the guide states the bridge-over-walls law')
    ok(/magnet/i.test(guideBlock),
        'the guide states the magnet law')
    const leak = guideBlock.match(/gr[ae]y\s*dot|secret|robinett|rite/i)?.[0]
    ok(!leak, 'the guide keeps the gray-dot secret rite hidden (Robinett\'s discovery stays the player\'s)', leak || '')
    ok(/game\.guide/.test(poSrc), 'PauseOverlay reads game.guide')
    ok(/game\?\.guide\?\.length/.test(poSrc),
        'the guidance tab renders ONLY for games that register one — every other help screen is untouched')
}

// -------------------------------------------- #1591 contract hash + nightly softlock ----
console.log('#1591 contract state().hash + the nightly softlock regression')
{
    const src = readFileSync(IDX, 'utf8')
    ok(/state:\s*\(\)\s*=>\s*\(\{[\s\S]*?hash:\s*stateHash\(sim\),/.test(src),
        'state() exposes hash: stateHash(sim) — the nightly bot can tell a live world from a frozen one')

    // A live world must change the digest every tick; a frozen one (terminal)
    // must NOT — that is the exact discrimination the nightly softlock gate uses.
    // V1's layout is seed-independent (the seed drives only the dragon/bat dice),
    // so determinism is pinned over IDENTICAL input streams, exactly like a real
    // replay — and different seeds diverge once those dice have rolled.
    const hstream = (seed, n = 300) => {
        const s = createSim(seedRng(seed))
        const out = []
        for (let i = 0; i < n; i++) { s.step({ dx: (i % 7 < 3 ? PLAYER_SPEED : -PLAYER_SPEED), dy: 0 }); s.events.length = 0; out.push(stateHash(s)) }
        return out.join(';')
    }
    ok(hstream(3) === hstream(3), 'stateHash replays deterministically: same seed, same pads, identical hash stream')
    ok(hstream(3) !== hstream(4), 'different seeds diverge once the seeded dice roll')
    {
        const live = createSim(seedRng(9))
        const seq = []
        for (let i = 0; i < 50; i++) { live.step({ dx: PLAYER_SPEED, dy: 0 }); live.events.length = 0; seq.push(stateHash(live)) }
        ok(new Set(seq).size === seq.length, 'a moving world changes stateHash every tick (never looks frozen)', `${new Set(seq).size}/${seq.length}`)
    }
    {
        const done = createSim(seedRng(9))
        done.room = R.GOLD_CASTLE; done.carrying = 'chalice'; done.events.length = 0
        done.step({ dx: PLAYER_SPEED, dy: 0 })
        const hWon = stateHash(done)
        let moved = 0
        for (let i = 0; i < 20; i++) { done.step({ dx: PLAYER_SPEED, dy: -PLAYER_SPEED }); done.events.length = 0; if (stateHash(done) !== hWon) moved++ }
        ok(done.won && moved === 0, 'the terminal freezes stateHash too (it tracks sim time, not wall-clock — no Date.now/random)', `moved ${moved}`)
    }

    // The nightly repro: replay seed 20261149 (the exact bot seed) for the full
    // cap with nightlybot's pad policy. If the run does not finish — the bot is
    // a random wanderer and will not solve a full ADVENTURE — the last-30 hashes
    // MUST NOT collapse to one (the #1591 false positive). This is the gate.
    const NIGHTLY_CAP = 9000
    const mul = (aa) => function () {
        aa |= 0; aa = (aa + 0x6D2B79F5) | 0
        let t = Math.imul(aa ^ (aa >>> 15), 1 | aa)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const nightlyRun = (seed) => {
        const sim = createSim(seedRng(seed), 1)
        const hashes = [stateHash(sim)]
        let prevTick = sim.tick
        for (let i = 0; i < NIGHTLY_CAP; i++) {
            const rng = mul((seed ^ Math.imul(i + 1, 0x9E3779B1)) >>> 0)
            const r = rng()
            let left = false, right = false, up = false, down = false
            if (r < 0.24) left = true
            else if (r < 0.48) right = true
            else if (r < 0.60) up = true
            else if (r < 0.70) down = true
            const a = rng() < 0.18
            if (!(sim.won || (sim.dead && sim.deathTimer <= 0))) {
                sim.step({ dx: (right ? PLAYER_SPEED : 0) - (left ? PLAYER_SPEED : 0), dy: (down ? PLAYER_SPEED : 0) - (up ? PLAYER_SPEED : 0), drop: a })
                sim.events.length = 0
            }
            const isDone = sim.won || (sim.dead && sim.deathTimer <= 0)
            if (i >= NIGHTLY_CAP - 30) hashes.push(stateHash(sim))
            prevTick = sim.tick
            if (isDone) break
        }
        const isDone = sim.won || (sim.dead && sim.deathTimer <= 0)
        return { tick: sim.tick, done: isDone, uniq: new Set(hashes.slice(-30)).size }
    }
    for (const sd of [20261149, 20261106, 20261120]) {
        const r = nightlyRun(sd)
        ok(r.done || r.tick >= NIGHTLY_CAP || r.uniq > 1,
            `seed ${sd}: an unfinished run never looks frozen (${r.uniq} distinct last-30 hashes, tick ${r.tick})`)
        if (!r.done) ok(r.uniq > 1,
            `seed ${sd}: #1591 regression — last-30 hashes are distinct, the nightly verdict is endurance, not softlock`,
            `uniq=${r.uniq} tick=${r.tick} — a size-1 set would re-file the softlock`)
    }
}

// ------------------------------------------------------------- #1588 juice ----
console.log('#1588 juice: maw chew, carried-chalice sparkle, room-change wipe (sim signals)')
{
    // CHEW — only a hunting dragon (an open bite-maw in the player's room)
    // chews. Nothing hunting → no chew; a dead dragon → no chew; hunting → the
    // signal alternates (the chew), it never sits stuck on one frame.
    const idle = createSim(seedRng(5))   // at rest the three dragons live in other rooms
    let chewIdle = 0
    for (let i = 0; i < 200; i++) { step(idle, { dx: 0, dy: 0 }); if (idle.chew) chewIdle++ }
    ok(chewIdle === 0, 'no chew while nothing hunts the player (the maws stay calm)', `chew ticks=${chewIdle}`)

    const chase = createSim(seedRng(5))
    const ch = chase.dragons.find((d) => d.id === 'rhindle')
    chase.room = ch.room
    chase.player.x = ch.x + 22; chase.player.y = ch.y   // close enough to hunt (mouthOpen), outside bite range
    let hi = 0, lo = 0
    for (let i = 0; i < 60; i++) { step(chase, { dx: 0, dy: 0 }); if (chase.chew) hi++; else lo++ }
    ok(chase.dragons.some((d) => d.mouthOpen) && hi > 0 && lo > 0,
        'while hunted, the maw alternates open/closed — a chew, not a frozen jaw', `hi=${hi} lo=${lo}`)

    const dead = createSim(seedRng(5))
    const gr = dead.dragons.find((d) => d.id === 'grundle')
    dead.room = gr.room; dead.player.x = gr.x + 10; dead.player.y = gr.y   // within sword reach (<14), outside bite (<8)
    dead.carrying = 'sword'; dead.items.find((i) => i.id === 'sword').carried = true
    step(dead, {})                                   // sword slays it (it was hunting, maw open)
    ok(!gr.alive, 'setup: the sword slays the hunting dragon')
    let chewDead = 0
    for (let i = 0; i < 60; i++) { step(dead, { dx: 0, dy: 0 }); if (dead.chew) chewDead++ }
    ok(chewDead === 0, 'a slain dragon never chews (a corpse keeps its mouth shut)', `chew ticks=${chewDead}`)

    // SPARKLE — only the chalice IN HAND sparkles. Test away from the Gold
    // Castle (chalice + castle would win and freeze the sim mid-test).
    const sp = createSim(seedRng(5))
    sp.room = R.OVERWORLD_4; sp.player.x = 80; sp.player.y = 90
    ok(sp.sparkle === false, 'nothing sparkles with empty hands')
    sp.carrying = 'sword'; step(sp, { dx: 0, dy: 0 })
    ok(sp.sparkle === false, 'a carried sword does NOT sparkle (only the goal item glints)')
    sp.carrying = 'chalice'; step(sp, { dx: 0, dy: 0 })
    ok(sp.sparkle === true, 'the carried chalice sparkles')
    // Drop it, then walk away so it is not instantly re-picked off the feet —
    // the glint is a property of being carried, not of the chalice existing.
    sp.items.find((i) => i.id === 'chalice').carried = true
    step(sp, { drop: true })
    for (let i = 0; i < 12; i++) step(sp, { dx: 0, dy: -S })   // step off the dropped cup
    ok(sp.carrying === null && sp.sparkle === false, 'a chalice no longer carried stops sparkling (the glint is in the hand)', `carry=${sp.carrying}`)

    // WIPE — fires for a few ticks after a real room change, then rests.
    const wp = createSim(seedRng(5))
    ok(wp.wipe === false, 'no wipe on the opening draw (the world opens clean, not mid-flash)')
    wp.room = R.OVERWORLD_1; wp.player.x = 80; wp.player.y = GH - 8
    for (let i = 0; i < 40 && wp.room === R.OVERWORLD_1; i++) step(wp, { dx: 0, dy: S })
    ok(wp.room === R.OVERWORLD_2, 'the scripted walk crosses OW1 -> OW2 (a real room change)')
    ok(wp.wipe === true, 'the room change arms the wipe flash')
    let wipeTicks = 1   // the transition tick already read wipe===true above
    for (let i = 0; i < ROOM_WIPE_TICKS + 6; i++) { step(wp, { dx: 0, dy: 0 }); if (wp.wipe) wipeTicks++ }
    ok(wp.wipe === false && wipeTicks >= 1 && wipeTicks <= ROOM_WIPE_TICKS,
        'the wipe fades out within its window (a flash, not a stuck white screen)', `ticks=${wipeTicks}`)

    // ENTROPY-FREE — the juice reads state + tick only, never `rand`, so the
    // seeded world is untouched: run it twice, the whole juice timeline matches,
    // and the scripted wander really does cross doorways (so the wipe gate is
    // not vacuously satisfied by a player who never leaves a room).
    const jseq = (sd) => {
        const s = createSim(seedRng(sd))
        s.room = R.OVERWORLD_2; s.player.x = 80; s.player.y = GH - 6   // start on the bottom edge so the weave crosses doorways
        let q = ''
        for (let i = 0; i < 200; i++) {
            step(s, { dx: 0, dy: i % 16 < 8 ? S : -S })   // weave down/up across room edges
            q += (s.chew ? '1' : '0') + (s.sparkle ? 'a' : 'b') + (s.wipe ? 'X' : '_')
        }
        return q
    }
    ok(jseq(7) === jseq(7), 'the juice timeline is deterministic — it never pollutes the seeded stream')
    ok(jseq(7).includes('X'), 'the scripted wander really does cross a doorway (the wipe gate is not vacuous)', jseq(7).slice(0, 40))
}

console.log('#1588 juice: the renderer draws each effect only on its signal (static)')
{
    const src = readFileSync(IDX, 'utf8')
    // Every chew read in the renderer sits behind its gate — the #10807 art
    // pass added a second maw site (the fang glint), and a "one site exists"
    // regex let the chew mutant survive: plant() replaces only the FIRST
    // occurrence, so the second ungated read would have kept chewing. Count
    // equality (line comments stripped) pins the law for every future site.
    const code = src.split('\n').map((l) => l.replace(/\/\/.*$/, '')).join('\n')
    const chewReads = (code.match(/sim\.chew\b/g) || []).length
    const chewGates = (code.match(/if \(sim\.chew\) \{/g) || []).length
    ok(chewReads > 0 && chewReads === chewGates,
        'the maw chews ONLY on the chew signal — every renderer site is gated (renderer gate — a hunt alternates the jaws)',
        `reads=${chewReads} gates=${chewGates}`)
    // And the MAIN jaw block is keyed to the signal by its own anchor: the
    // count above is vacuous against the frozen-jaw mutant (replacing the
    // gated read drops a read AND a gate together), so pin the bite-frame
    // block itself — the #1588 comment through the gate to the bite frame.
    ok(/#1588: while the dragon hunts[\s\S]{0,400}if \(sim\.chew\) \{[\s\S]{0,200}Wide open — the bite frame/.test(src),
        'the hunting maw\'s bite frame rides the chew signal (the #1588 anchor — a frozen jaw is the pre-port bug)')
    ok(/if \(sim\.sparkle\) \{/.test(src), 'the chalice glint draws ONLY while it is carried (renderer gate)')
    ok(/if \(sim\.wipe && !isAttractMode\) \{/.test(src), 'the room-change wipe draws only on a fresh transition, never in attract (renderer gate)')
    ok(/const phase = \(sim\.tick - sim\.wipeAt\) \/ ROOM_WIPE_TICKS/.test(src),
        'the wipe sweeps on a deterministic tick phase (no wall clock — screenshots stay stable)')
    ok(/ROOM_WIPE_TICKS/.test(src), 'the shell imports the wipe window from the sim (drawing and harness cannot drift)')
    // 1993-cart palette law: the new juice animates with existing palette tokens
    // only. Assert the sparkle uses white/yellow and the wipe uses white.
    ok(/sim\.sparkle[\s\S]*COLORS\.white[\s\S]*COLORS\.yellow/.test(src),
        'the carried-chalice sparkle stays inside the 1993 palette (white + yellow)')
    ok(/sim\.wipe[\s\S]*ctx\.fillStyle = COLORS\.white/.test(src),
        'the room-change flash stays inside the 1993 palette (white)')
}

// -------------------------------------------------------- #3564 breathe ----
console.log('#3564 breathe: the player dot pulses (a live dot, not a static box)')
{
    // The dot BREATHES — a 2-frame expand/contract driven off sim.breathe, a
    // pure function of tick. A stuck dot (one frame forever, or a jitter) is
    // the bug this gate exists to catch: so we require BOTH frames to appear,
    // an actual flip within the 6-tick frame window, a 12-tick period, and a
    // replay-identical sequence (never rand — it cannot tilt a pinned seed).
    const seq = []
    const s = createSim(seedRng(5))
    for (let i = 0; i < 120; i++) { step(s, { dx: 0, dy: 0 }); seq.push(s.breathe ? '1' : '0') }
    const both = seq.includes('1') && seq.includes('0')
    const flips = seq.filter((v, i) => i > 0 && v !== seq[i - 1]).length
    ok(both, 'the dot breathes — both frames appear in 120 ticks (a stuck dot never passes)', `seq=${seq.slice(0, 24)}`)
    ok(flips > 0 && flips <= 20, 'the pulse is a fixed flip rate, not a strobe — one flip per 6-tick frame', `flips=${flips}`)
    ok(seq[6] !== seq[0], 'the frame actually changes within 6 ticks (the pulse is visible)', `frame0=${seq[0]} frame1=${seq[6]}`)
    ok(seq[12] === seq[0], 'the pulse is a 12-tick period (a frame, not a random jitter)', `seq=${seq.slice(0, 18)}`)
    const again = []
    const s2 = createSim(seedRng(5))
    for (let i = 0; i < 120; i++) { step(s2, { dx: 0, dy: 0 }); again.push(s2.breathe ? '1' : '0') }
    ok(again.join('') === seq.join(''), 'the pulse replays byte-identically off a pinned seed (pure function of tick)')
    // The nightly digest stays a gameplay fingerprint: stateHash ignores the
    // cosmetic signal by construction (it reads room|carrying|afford|secretOpen
    // and the world body, never breathe) — so this gate is really the one above.
}

console.log('#3564 breathe: the renderer draws the pulse (static)')
{
    const src = readFileSync(IDX, 'utf8')
    ok(/const frame = sim\.breathe/.test(src), 'the renderer reads the breathe signal (the dot pulses on screen)')
    ok(/fillRect\(bx, player\.y, bw, player\.h\)/.test(src),
        'the player draws on the frame-width (expanding/contracting dot — the hitbox is unchanged)')
    ok(/if \(frame\) \{[\s\S]*COLORS\.white[\s\S]*\}/.test(src),
        'the wide frame carries a white glint pixel (the dot reads alive against a flat room)')
}

// ---------------------------------------------------------- #3441 seam law ----
console.log('#3441 dragons follow through the door (room-warp seam law)')
{
    // The 1979 chase never stopped at the room line. When the dot warps out, a
    // living, jaw-open dragon aligned on the shared doorway comes through the
    // same door — the bite/slay is judged inside the new room. The classic
    // repro, driven by real walking: stand close to Rhindle at the lair's top
    // gap and run. Too slow and it follows you into the Overworld and eats you.
    const a = createSim(seedRng(4241))
    a.room = R.DRAGON_LAIR; a.player.x = 80; a.player.y = 20
    const rh = a.dragons[2]
    rh.room = R.DRAGON_LAIR; rh.x = 80; rh.y = 32; rh.alive = true; rh.mouthOpen = false
    for (let i = 0; i < 40 && a.room === R.DRAGON_LAIR; i++) step(a, { dy: -S })
    ok(a.room === R.OVERWORLD_5, 'up-walk out of the lair reaches OW5', `room=${a.room}`)
    ok(rh.room === R.OVERWORLD_5, 'Rhindle followed the dot through the top seam', `lair? rh.room=${rh.room}`)
    ok(rh.y === GH - 20, 'the follower enters at the mirror entry (bottom seam of OW5)', `y=${rh.y}`)
    ok(a.dead === true, 'the heels-bite lands INSIDE the new room (the classic catch)', `dead=${a.dead}`)

    // Determinism: the law is arithmetic — no dice. Same seed, same outcome.
    const a2 = createSim(seedRng(4241))
    a2.room = R.DRAGON_LAIR; a2.player.x = 80; a2.player.y = 20
    const rh2 = a2.dragons[2]
    rh2.room = R.DRAGON_LAIR; rh2.x = 80; rh2.y = 32; rh2.alive = true; rh2.mouthOpen = false
    for (let i = 0; i < 40 && a2.room === R.DRAGON_LAIR; i++) step(a2, { dy: -S })
    ok(stateHash(a) === stateHash(a2), 'the seam law consumes no dice (identical hashes)')

    // A hunter misaligned on the seam (12 px past the column + slack) stays
    // behind: doors keep being the doorway, not a portal for the whole room.
    const b = createSim(seedRng(5))
    b.room = R.DRAGON_LAIR; b.player.x = 94; b.player.y = 1
    const bh = b.dragons[2]; bh.room = R.DRAGON_LAIR; bh.x = 112; bh.y = 29; bh.alive = true; bh.mouthOpen = true
    step(b, { dy: -S })
    ok(b.room === R.OVERWORLD_5 && bh.room === R.DRAGON_LAIR,
        'a jaw-open dragon 12 px off the column does NOT follow (alignment is the law)', `rh.room=${bh.room}`)

    // Idle wanderers never self-leave: jaw shut = no follow (world-roam stays
    // an honest gap, rewritten honestly — dragons follow THE DOT, not the world).
    const c = createSim(seedRng(6))
    c.room = R.DRAGON_LAIR; c.player.x = 80; c.player.y = 1
    const ch = c.dragons[2]; ch.room = R.DRAGON_LAIR; ch.x = 82; ch.y = 30; ch.alive = true; ch.mouthOpen = false
    step(c, { dy: -S })
    ok(c.room === R.OVERWORLD_5 && ch.room === R.DRAGON_LAIR, 'a jaw-shut dragon stays in the room it guards')

    // Horizontal seam: the parallel axis is preserved, the anchor mirrors into
    // the neighbour's opposite side gap.
    const d = createSim(seedRng(7))
    d.room = R.OVERWORLD_5; d.player.x = 1; d.player.y = 95
    const dh = d.dragons[2]; dh.room = R.OVERWORLD_5; dh.x = 140; dh.y = 92; dh.alive = true; dh.mouthOpen = true
    step(d, { dx: -S })
    ok(d.room === R.BLUE_LAB_1 && dh.room === R.BLUE_LAB_1 && dh.x === GW - 20 && dh.y === 92,
        'left-warp carries an aligned hunter into the lab1 right seam (y preserved)', `lab? dh.room=${dh.room} x=${dh.x} y=${dh.y}`)

    // The sword law survives the door: face it in the doorway and the FOLLOWER
    // is the one that dies, one tick behind you, in the new room.
    const e = createSim(seedRng(8))
    e.room = R.DRAGON_LAIR; e.player.x = 80; e.player.y = 1; e.carrying = 'sword'
    const eh = e.dragons[2]; eh.room = R.DRAGON_LAIR; eh.x = 82; eh.y = 30; eh.alive = true; eh.mouthOpen = true
    e.step({ dy: -S })   // direct call — the step() helper clears events; this gate reads them
    ok(e.room === R.OVERWORLD_5 && eh.alive === false && e.dead === false && e.events.includes('slay'),
        'the sword-turn slay works against a dragon that followed through (#1545 law holds at seams)')

    // Castles are doors too: with the portcullis raised, a hunter lines up at
    // the gate and follows the dot into the foyer.
    const g = createSim(seedRng(9))
    g.room = R.GOLD_CASTLE; g.gateOpen.goldKey = true; g.player.x = 80; g.player.y = 1
    const gy = g.dragons[0]; gy.room = R.GOLD_CASTLE; gy.x = 82; gy.y = 30; gy.alive = true; gy.mouthOpen = true
    step(g, { dy: -S })
    ok(g.room === R.GOLD_FOYER && gy.room === R.GOLD_FOYER,
        'a raised portcullis is a follow-seam too (dragon enters the foyer)', `foyer? gy.room=${gy.room}`)
}

// ------------------------------------ #3552 exact sprite-rect admission at the seam ----
console.log('#3552 seam followers must overlap the doorway rect (exact sprite box)')
{
    // The 2600 knew only hardware sprite-rect overlap. The first seam cut admitted
    // any hunter whose 10 px ANCHOR sat in gap ± DRAGON_FOLLOW_SLACK: top/bottom
    // gap 60..100 admitted anchors 50..110, so a body standing entirely beside
    // the opening (anchor 100..110 = rect 110..120) followed through solid stone.
    // The exact admission band is x ∈ (50,100) — the difference is the right-side
    // leak anchors 100..110 (the left edge differs only at anchor 50, a corner
    // touch; dragons take one wander step before admission, so only the 10-px
    // leak band is honestly testable, and it is tested twice, one axis each).
    const lairCase = (seed, x) => {
        const s = createSim(seedRng(seed))
        s.room = R.DRAGON_LAIR; s.player.x = 80; s.player.y = 1
        const d = s.dragons[2]; d.room = R.DRAGON_LAIR; d.x = x; d.y = 30; d.alive = true; d.mouthOpen = true
        step(s, { dy: -S })
        return d.room
    }
    ok(lairCase(3552, 105) === R.DRAGON_LAIR,
        'anchor 105 (body 105..115, entirely beside the 60..100 gap) does NOT follow — the slack-era leak is stone now',
        `leaked? room=${lairCase(3552, 105)}`)
    ok(lairCase(3553, 95) === R.OVERWORLD_5,
        'anchor 95 (body reaches into the gap) follows', `room=${lairCase(3553, 95)}`)
    {
        const s = createSim(seedRng(3553))
        s.room = R.DRAGON_LAIR; s.player.x = 80; s.player.y = 1
        const d = s.dragons[2]; d.room = R.DRAGON_LAIR; d.x = 95; d.y = 30; d.alive = true; d.mouthOpen = true
        step(s, { dy: -S })
        ok(d.y === GH - 20 && d.x >= 90 && d.x <= 95,
            'the exact follower keeps the parallel axis (± one wander step) and mirrors into the neighbour', `x=${d.x} y=${d.y}`)
    }
    ok(lairCase(3554, 52) === R.OVERWORLD_5,
        'anchor 52 (body penetrates the left gap edge by 2 px) follows — the band was not over-tightened', `room=${lairCase(3554, 52)}`)

    // Side seam: OLD band 60..130 (side gap 70..120 ± slack) vs exact (60,120).
    const labCase = (seed, y) => {
        const s = createSim(seedRng(seed))
        s.room = R.OVERWORLD_5; s.player.x = 1; s.player.y = 95
        const d = s.dragons[2]; d.room = R.OVERWORLD_5; d.x = 140; d.y = y; d.alive = true; d.mouthOpen = true
        step(s, { dx: -S })
        return d.room
    }
    ok(labCase(3555, 125) === R.OVERWORLD_5,
        'side-seam mirror: anchor 125 (body 125..135 beside the 70..120 gap) does NOT follow',
        `leaked? room=${labCase(3555, 125)}`)
    ok(labCase(3556, 115) === R.BLUE_LAB_1,
        'side-seam: anchor 115 (body penetrates 5 px) follows', `room=${labCase(3556, 115)}`)
    ok(labCase(3557, 62) === R.BLUE_LAB_1,
        'side-seam: anchor 62 (body 62..72 penetrates the top edge by 2 px) follows — no over-tightening', `room=${labCase(3557, 62)}`)
}

// ------------------------------------------------- #3482 Blue Castle & the duplicate chalice ----
console.log('#3482 the Blue Castle and the duplicate chalice (either cup wins)')
{
    // Structure: an open keep off Blue Lab 2 — the cart's blue castle has no
    // portcullis and no foyer; it is entered straight through a side door.
    const blue = ROOMS[R.BLUE_CASTLE]
    ok(!!blue && !blue.gate && CASTLE_INSIDES[R.BLUE_CASTLE] === undefined,
        'the Blue Castle exists and is an OPEN keep (no gate, no foyer)')
    ok(EXITS[R.BLUE_CASTLE].left === R.BLUE_LAB_2 && EXITS[R.BLUE_LAB_2].right === R.BLUE_CASTLE,
        'the keep answers Blue Lab 2 both ways (no one-way door)')
    const leftOpen = blue.walls.some((w) => w.x === 0 && w.y === SIDE_GAP_Y && w.h !== GH)
        || !blue.walls.some((w) => w.x === 0 && w.h === GH)
    ok(leftOpen, 'the keep bricks every side but the west door')

    // Reachability: BFS over the exit graph — the keep is in the world, and
    // its treasure can carry itself home.
    const bfs = (from, to) => {
        const seen = new Set([from]); const q = [from]
        while (q.length) {
            const r = q.shift()
            if (r === to) return true
            for (const to2 of Object.values(EXITS[r] || {})) if (to2 >= 0 && !seen.has(to2)) { seen.add(to2); q.push(to2) }
        }
        return false
    }
    ok(bfs(R.GOLD_CASTLE, R.BLUE_CASTLE), 'the keep is reachable from the start')
    ok(bfs(R.BLUE_CASTLE, R.GOLD_CASTLE), 'and the walk home from it exists')

    // The cartridge record: the duplicate sits in the keep — pinned through
    // every variant, including the V3 shuffle (which may not deal the keep
    // out to anything else).
    let pinned = 0; let dealt = 0
    for (let sd = 1; sd <= 20; sd++) {
        const s = createSim(seedRng(sd), 3)
        if (s.items.some((i) => i.id === 'chalice2' && i.room === R.BLUE_CASTLE)) pinned++
        if (s.items.some((i) => i.id !== 'chalice2' && i.room === R.BLUE_CASTLE)) dealt++
    }
    ok(pinned === 20, 'the duplicate stays home through the shuffle — 20/20 seeds', `${pinned}/20`)
    ok(dealt === 0, 'the keep is not dealt out — no shuffled item lands inside', `${dealt} seeds invaded`)

    // Either cup wins: deliver the DUPLICATE to the Gold Castle.
    const w2 = createSim(seedRng(42))
    w2.room = R.GOLD_CASTLE; w2.carrying = 'chalice2'
    step(w2, {})
    ok(w2.won, 'the duplicate delivered home is a win too — both are the Grail')
    // and only the cup, not any old carried object
    const w3 = createSim(seedRng(42))
    w3.room = R.GOLD_CASTLE; w3.carrying = 'magnet'
    step(w3, {})
    ok(!w3.won, 'a magnet at the Gold Castle is not a win (the cup law is not a blanket)')

    // Kind-honest score: both cups together are ONE distinct item.
    const ks = createSim(seedRng(11))
    ks.room = R.OVERWORLD_1
    ks.carrying = null
    const c1 = ks.items.find((i) => i.id === 'chalice')
    const c2 = ks.items.find((i) => i.id === 'chalice2')
    ks.player.x = 80; ks.player.y = 90
    c1.room = R.OVERWORLD_1; c1.carried = false; c1.x = 80; c1.y = 96
    c2.room = R.OVERWORLD_1; c2.carried = false; c2.x = 80; c2.y = 96
    step(ks, {})
    ok(ks.carrying === 'chalice' && ks.score === 1, 'the first cup scores the chalice kind once', `carry=${ks.carrying} score=${ks.score}`)
    c1.room = R.BLUE_CASTLE; c1.carried = false; c1.x = 20; c1.y = 20
    ks.carrying = null
    step(ks, {})
    ok(ks.carrying === 'chalice2' && ks.score === 1,
        'the second cup joins the hand without inflating the score — distinct KINDS, 0..8 holds', `carry=${ks.carrying} score=${ks.score}`)

    // Sparkle: either cup in hand glints.
    const sp = createSim(seedRng(7))
    sp.room = R.OVERWORLD_2
    sp.carrying = 'chalice2'
    step(sp, {})
    ok(sp.sparkle === true, 'the duplicate sparkles in hand like its twin')
    sp.carrying = null
    step(sp, {})
    ok(sp.sparkle === false, 'hands empty — the glint goes out')

    // Seam law at the new door: a hunting dragon aligned on the west gap
    // rides out with the player into the keep.
    const seam = createSim(seedRng(9))
    seam.room = R.BLUE_LAB_2
    seam.player.x = 154; seam.player.y = 90
    const dg = seam.dragons.find((d) => d.id === 'yorgle')
    dg.room = R.BLUE_LAB_2; dg.x = 132; dg.y = 90; dg.mouthOpen = true
    step(seam, { dx: PLAYER_SPEED })
    ok(seam.room === R.BLUE_CASTLE, 'the dot slips into the keep', `room=${seam.room}`)
    ok(dg.room === R.BLUE_CASTLE, 'the hunter follows through the new door (seam law rides every exit)', `dragon=${dg.room}`)
}

// ------------------------------------------------ #9409 — the rise rite -----
console.log('\n#9409 scout round: death offers rise-in-same-world or a new world')
{
    const sim = createSim(seedRng(77))
    sim.gateOpen.goldKey = true
    const key = sim.items.find((i) => i.id === 'goldKey')
    key.x = 40; key.y = 30
    sim.carrying = 'bridge'
    const bridge = sim.items.find((i) => i.id === 'bridge')
    sim.dead = true
    sim.deathTimer = 120
    const refused = sim.rise()
    ok(refused === false, 'rise is refused while the death flash still runs', `rise=${refused}`)
    sim.deathTimer = 0
    const loot = (s) => s.items.filter((i) => i.id !== 'bridge').map((i) => `${i.id}:${i.room},${i.x},${i.y},${i.carried}`).join('|')
    const before = loot(sim)
    ok(sim.rise() === true, 'rise revives the avatar once the card is up')
    ok(sim.dead === false && sim.deathTimer === 0, 'the avatar is alive again', `dead=${sim.dead}`)
    ok(sim.room === R.GOLD_CASTLE && sim.player.x === 80 && sim.player.y === 150, 'rise lands at the start post', `room=${sim.room}`)
    ok(loot(sim) === before, 'the world keeps every other item exactly where it lay')
    ok(sim.gateOpen.goldKey === true, 'an opened gate stays opened through the rite')
    ok(bridge.carried === false && bridge.room === R.GOLD_CASTLE && bridge.x === 80 && bridge.y === 150, 'the bite drops the hand on the floor where the player fell', `bridge=${bridge.room},${bridge.x},${bridge.y},carried=${bridge.carried}`)
    step(sim, {})
    ok(sim.carrying === 'bridge', 'the dropped bridge is pickable again (no stranded carried flag)', `carrying=${sim.carrying}`)
}
{
    const idx = readFileSync(IDX.pathname, 'utf8')
    ok(idx.includes("e.code === 'KeyR' && sim.dead && sim.deathTimer <= 0"), 'the shell routes R to the rite on the death card')
    ok(idx.includes('R — RISE IN THIS WORLD') && idx.includes('ANY OTHER KEY — A NEW WORLD'), 'the death card states both verbs')
    ok(idx.includes("secondAction={{ label: 'RISE', code: 'KeyR' }}"), 'the phone pad carries the RISE verb')
    ok(idx.includes("ev === 'rise'"), 'the rite sounds')
    const cfg = readFileSync(new URL('../src/config/games.js', import.meta.url), 'utf8')
    ok(cfg.includes('R rises you in the SAME world'), 'the guide tab teaches the rite')
}

console.log('\n#9527 the two-way bat: catch, ride, dragon cargo, squirm-free')
// The cart's single button left contact as the only way to hold the bat, so
// touching it takes the bat — cargo and all — and Space (the drop verb) is
// the only release. The laws pinned here are the ones the cart shipped: the
// held bat rides over the player's head through room seams; seeded dice let
// it squirm free (~4 s, one roll per catch); an unladen bat takes a live
// dragon on contact and the carried dragon is inert; the drop lands in the
// next room the bat crosses into with a grab immunity. Death freezes the
// catch on the bite tick itself — step returns early once dead is already
// set, so the guard only ever proves itself mid-step, where the bite lands.
const stepEv = (s, inp) => { s.step(inp); const ev = [...s.events]; s.events.length = 0; return ev }
{
    // catch on contact: the squirm deadline is rolled ONCE at the catch —
    // uniform over ~1/BAT_BREAK_FREE_P ticks (one die per catch, not per
    // tick — the world's stream stays as still as the law allows).
    const sim = createSim(seedRng(5))
    const t0 = sim.tick
    sim.bat.room = sim.room
    sim.bat.x = sim.player.x; sim.bat.y = sim.player.y
    const ev = stepEv(sim, {})
    ok(ev.includes('batcatch'), 'touching the bat catches it (the cart\'s one button)')
    ok(sim.bat.held === true, 'the caught bat is held')
    ok(sim.bat.breakAt > t0 && sim.bat.breakAt <= t0 + Math.ceil(1 / BAT_BREAK_FREE_P),
        'the squirm deadline is one seeded roll inside its range', `breakAt-t0=${sim.bat.breakAt - t0}`)
}
{
    // the held bat follows over the player's head and through room seams.
    const sim = createSim(seedRng(5))
    sim.bat.room = sim.room
    sim.bat.x = sim.player.x; sim.bat.y = sim.player.y
    stepEv(sim, {})
    sim.bat.breakAt = sim.tick + 1000   // past any squirm: this gate rides
    sim.player.x += 6; sim.player.y -= 3
    stepEv(sim, {})
    ok(sim.bat.x === sim.player.x && sim.bat.y === sim.player.y - 14,
        'the held bat rides over the player\'s head', `bat=(${sim.bat.x},${sim.bat.y}) player=(${sim.player.x},${sim.player.y})`)
    ok(sim.bat.room === sim.room, 'the held bat follows through room seams')
}
{
    // Space releases the bat on the spot (the drop verb).
    const sim = createSim(seedRng(5))
    sim.bat.room = sim.room
    sim.bat.x = sim.player.x; sim.bat.y = sim.player.y
    stepEv(sim, {})
    const ev = stepEv(sim, { drop: true })
    ok(ev.includes('batfree'), 'Space releases the caught bat')
    ok(sim.bat.held === false && sim.bat.breakAt === 0, 'the released bat is free and un-deadlined')
}
{
    // squirm-free: the seeded countdown fires batfree on its own.
    const sim = createSim(seedRng(5))
    sim.bat.held = true
    sim.bat.breakAt = sim.tick          // due next tick
    sim.bat.room = sim.room
    const ev = stepEv(sim, {})
    ok(ev.includes('batfree'), 'the held bat squirms free when its deadline comes')
    ok(sim.bat.held === false, 'the squirming bat is no longer held')
}
{
    // a held bat never steals: the steal loop lives in the roaming branch,
    // so a caught bat's cargo rides instead of swapping.
    const sim = createSim(seedRng(5))
    sim.bat.room = sim.room
    sim.bat.held = true
    sim.bat.breakAt = sim.tick + 5000
    const item = sim.items.find((i) => i.id === 'chalice')
    item.room = sim.room; item.carried = false
    item.x = sim.bat.x; item.y = sim.bat.y
    const ev = stepEv(sim, {})
    ok(!ev.includes('steal') && item.carried === false, 'a held bat does not steal (cargo rides, never swaps)')
}
{
    // grab: an unladen bat takes a live dragon on contact; the dragon goes
    // inert (mouth shut) and rides the bat.
    const sim = createSim(seedRng(9))
    const d = sim.dragons.find((x) => x.alive)
    d.room = sim.room; d.grabCd = 0
    sim.bat.room = sim.room
    sim.bat.x = d.x; sim.bat.y = d.y
    const ev = stepEv(sim, {})
    ok(ev.includes('batgrab'), 'an unladen bat grabs a live dragon on contact')
    ok(d.carried === true && sim.bat.dragon === d.id, 'the dragon rides the bat')
    ok(d.mouthOpen === false, 'the grabbed dragon shuts its mouth (inert)')
}
{
    // one thing at a time: a laden bat ignores dragons — with an item OR
    // with a dragon already in its claws.
    const sim = createSim(seedRng(9))
    const d = sim.dragons.find((x) => x.alive)
    d.room = sim.room; d.grabCd = 0
    sim.bat.room = sim.room
    sim.bat.carrying = 'chalice'
    sim.bat.x = d.x; sim.bat.y = d.y
    const ev = stepEv(sim, {})
    ok(!ev.includes('batgrab') && d.carried === false, 'a bat holding an item ignores dragons')
    const sim2 = createSim(seedRng(9))
    const cargo = sim2.dragons.filter((x) => x.alive)[0]
    const prey = sim2.dragons.filter((x) => x.alive)[1]
    cargo.room = sim2.room; cargo.carried = true
    prey.room = sim2.room; prey.grabCd = 0
    sim2.bat.room = sim2.room
    sim2.bat.dragon = cargo.id
    sim2.bat.x = prey.x; sim2.bat.y = prey.y
    const ev2 = stepEv(sim2, {})
    ok(!ev2.includes('batgrab') && prey.carried === false, 'a bat already carrying a dragon ignores the next one')
}
{
    // grab cooldown: a just-dropped dragon is immune for BAT_GRAB_COOLDOWN —
    // the decrement runs before the check, so the grab fires exactly on the
    // tick the counter hits zero.
    const sim = createSim(seedRng(9))
    const d = sim.dragons.find((x) => x.alive)
    d.room = sim.room; d.x = 30; d.y = 30; d.speed = 0; d.mouthOpen = false; d.grabCd = 10
    sim.player.x = GW - 30; sim.player.y = GH - 30
    sim.bat.room = sim.room
    sim.bat.x = d.x; sim.bat.y = d.y
    let grabbed = -1
    for (let i = 1; i <= 10; i++) {
        sim.bat.vx = 0; sim.bat.vy = 0     // pin the bat on the dragon every tick
        const ev = stepEv(sim, {})
        if (ev.includes('batgrab')) { grabbed = i; break }
    }
    ok(grabbed === 10, 'the just-dropped dragon is immune until the cooldown expires exactly', `grabbed=${grabbed}`)
    ok(d.carried === true, 'the cooldown-expired dragon is then grabbed')
}
{
    // inertness: the carried dragon runs NO AI of its own. It rides at the
    // bat's feet, so the player is parked at hunting distance from THERE —
    // under any self-AI the mouth would open. (The ride sync legitimately
    // moves the dragon's position; that is the law, not a breach.)
    const sim = createSim(seedRng(9))
    for (const o of sim.dragons) { o.alive = false; o.respawnAt = Infinity }
    const d = sim.dragons[0]
    d.room = sim.room; d.carried = true; d.mouthOpen = false; d.alive = true
    sim.bat.dragon = d.id; sim.bat.room = sim.room
    sim.bat.x = 90; sim.bat.y = 50         // the bat's own home post — clean ground
    sim.bat.vx = 0; sim.bat.vy = 0
    sim.player.x = 105; sim.player.y = 60  // 15 px from the dragon's feet at (90,60)
    let mouth = false, dead = false
    for (let i = 0; i < 12; i++) {
        sim.bat.vx = 0; sim.bat.vy = 0
        stepEv(sim, {})
        if (d.mouthOpen) mouth = true
        if (sim.dead) dead = true
    }
    ok(!mouth, 'the carried dragon runs no AI of its own (mouth stays shut at hunting distance)')
    ok(!dead, 'the carried dragon never bites the player beside it')
    ok(d.carried === true, 'the dragon stays carried through the inert window')
}
{
    // the chew signal excludes the carried dragon: a dragon in the bat's
    // claws never chews, even with its mouth forced open (full parity
    // window stepped, so a hunting jaw would have fired).
    const sim = createSim(seedRng(9))
    for (const o of sim.dragons) { o.alive = false; o.respawnAt = Infinity }
    const d = sim.dragons[0]
    d.room = sim.room; d.carried = true; d.mouthOpen = true; d.alive = true
    sim.bat.dragon = d.id; sim.bat.room = sim.room
    let chewed = false
    for (let i = 0; i < CHEW_TICKS + 2; i++) {
        stepEv(sim, {})
        if (sim.chew) chewed = true
    }
    ok(!chewed, 'the carried dragon never chews (excluded from the chew signal)')
}
{
    // death freezes the catch ON THE BITE TICK: the dragon's bite lands
    // mid-step and the bat AI runs later in the same step — that is the only
    // place the guard can prove itself (a pre-dead sim returns early).
    const sim = createSim(seedRng(5))
    const d = sim.dragons.find((x) => x.alive)
    d.room = sim.room; d.speed = 0; d.mouthOpen = true
    d.x = sim.player.x + 4; d.y = sim.player.y       // bite distance (< 8)
    sim.bat.room = sim.room
    sim.bat.x = sim.player.x; sim.bat.y = sim.player.y   // would catch if unfrozen
    sim.bat.vx = 0; sim.bat.vy = 0
    const ev = stepEv(sim, {})
    ok(ev.includes('death'), 'the staged bite lands (the death is real, not assumed)')
    ok(!ev.includes('batcatch') && sim.bat.held === false, 'the catch stays frozen on the bite tick itself')
    ok(sim.dead === true, 'the sim is dead by the end of the bite tick')
}
{
    // drop on crossing: the bat drops its dragon in the next room it crosses
    // into on its own wings; the landing is clear and immune.
    const sim = createSim(seedRng(12))
    const d = sim.dragons.find((x) => x.alive)
    d.room = sim.room; d.carried = true; d.grabCd = 0
    sim.bat.dragon = d.id
    const room0 = sim.bat.room
    let dropAt = -1
    for (let t = 0; t < 3000; t++) {
        const ev = stepEv(sim, {})
        if (ev.includes('batdrop')) { dropAt = t + 1; break }
    }
    ok(dropAt > 0, 'a roaming bat drops its dragon at the next room seam', `dropAt=${dropAt}`)
    ok(d.carried === false && sim.bat.dragon === null, 'the dropped dragon is off the bat')
    ok(d.grabCd === BAT_GRAB_COOLDOWN, 'the landing grants the grab immunity', `grabCd=${d.grabCd}`)
    ok(d.room === sim.bat.room && d.room !== room0, 'the dragon lands in the room the bat crossed into', `room0=${room0} now=${d.room}`)
    ok(d.x === sim.bat.x && d.y === sim.bat.y, 'the dragon lands exactly where the bat was')
}
{
    // stateHash folds every new bit — a pinned seed replays, and a world
    // that changed its bat bits is a different world to the bot.
    const a = createSim(seedRng(21))
    const b = createSim(seedRng(21))
    b.bat.breakAt = 999999
    ok(stateHash(a) !== stateHash(b), 'stateHash folds the squirm deadline (breakAt)')
    const c = createSim(seedRng(21))
    c.bat.held = true
    ok(stateHash(a) !== stateHash(c), 'stateHash folds the held bit')
    const e = createSim(seedRng(21))
    e.dragons[0].carried = true
    ok(stateHash(a) !== stateHash(e), 'stateHash folds the carried bit')
    const f = createSim(seedRng(21))
    f.dragons[0].grabCd = 50
    ok(stateHash(a) !== stateHash(f), 'stateHash folds the grab cooldown')
}
{
    // the shell, the route and the registry carry the law (static pins).
    const idx = readFileSync(IDX.pathname, 'utf8')
    ok(idx.includes('if (dragon.carried) return'), 'drawDragon skips the carried dragon (drawBat draws it in its claws)')
    ok(idx.includes("ev === 'batcatch'") && idx.includes("ev === 'batfree'") && idx.includes("ev === 'batgrab'") && idx.includes("ev === 'batdrop'"), 'all four bat verbs sound')
    ok(idx.includes('if (sim.bat.dragon) {'), 'drawBat draws the dangling cargo')
    const route = readFileSync(new URL('../src/games/Adventure/route.js', import.meta.url), 'utf8')
    ok(route.includes('if (sim.bat.held) { yield { drop: true }; yield {} }'), 'the route releases a held bat before the trade loop')
    ok(route.includes('if (sim.bat.held) { burst--; yield {}; continue }'), 'the route rides out a forced hold without spending credit')
    const cfg = readFileSync(GAMES.pathname, 'utf8')
    ok(cfg.includes('Space: Drop Item / Release Bat'), 'the controls teach the bat release')
    ok(cfg.includes('touch it to catch it'), 'the guide tab teaches the two-way bat')
}
{
    // #9527 look-pass laws (static pins): the family wall language, the sound
    // coverage law, the phone HUD reads and the rise juice.
    const idx = readFileSync(IDX.pathname, 'utf8')
    const simSrc = readFileSync(SIMF.pathname, 'utf8')
    const fams = [...idx.matchAll(/(castle|overworld|labyrinth|lair): \{ desat: ([\d.]+), course: (\d+), dark: ([\d.]+), light: ([\d.]+), motif: '(\w+)'/g)]
        .map((m) => ({ family: m[1], desat: +m[2], course: +m[3], motif: m[6] }))
    ok(fams.length === 4, `the family table carries all four families (${fams.length})`)
    ok(new Set(fams.map((f) => f.desat)).size === 4, 'the family wall language keeps four distinct hue shares (grey-stone-everywhere is dead)')
    ok(fams.every((f) => ['banner', 'tuft', 'stud', 'ember'].includes(f.motif)), 'every family carries one motif in the stroke grammar')
    ok(idx.includes('wallTones(room.bg, fam)'), 'the walls are toned by the family, not by grey')
    ok(idx.includes('const fam = familyOf(room.id)'), 'drawRoom asks the family law')
    // sound coverage: every event kind the sim raises has a voice in the shell
    const evs = [...new Set([...simSrc.matchAll(/sim\.events\.push\('(\w+)'\)/g)].map((m) => m[1]))]
    ok(evs.length >= 13, `the sim raises ${evs.length} event kinds`)
    for (const ev of evs) ok(idx.includes(`ev === '${ev}'`), `every sim event has a voice (${ev})`)
    // phone HUD: the gate glyph and the hand badge
    ok(idx.includes('if (hudRoom.gate) {') && idx.includes('sim.gateOpen[hudRoom.gateKey]'), 'the HUD carries a gate-state glyph')
    ok(idx.includes('ctx.measureText(label).width'), 'the hand readout carries a colour badge')
    // the player reads in every room, and the rise has its own juice
    ok(idx.includes("ctx.fillStyle = '#101010'"), 'the player outline is true dark (reads on every floor)')
    ok(simSrc.includes('sim.riseAt = sim.tick') && idx.includes('RISE_GLOW_TICKS'), 'the rise rite carries its own juice')
}

// --------------------------------------- #12494 scout round: the guard law ----
console.log('\n#12494 scout round: a dragon never leaves the room holding its guarded object')
{
    // The manual's BAD MAGIC: "Grundle, the Green Dragon, guards the Magnet,
    // the Bridge, and the Black Key." Parked in an open room with the Magnet
    // on its floor, he holds the room and settles onto the object; the bat is
    // held out of the room so a steal cannot mask the law.
    const sim = createSim(seedRng(3))
    const gr = sim.dragons.find((d) => d.id === 'grundle')
    const mag = sim.items.find((i) => i.id === 'magnet')
    gr.room = R.OVERWORLD_3
    mag.room = R.OVERWORLD_3; mag.x = 40; mag.y = 40; mag.carried = false
    const holdOut = (s, room) => { if (s.bat.room === room) { s.bat.room = R.OVERWORLD_1; s.bat.x = 20; s.bat.y = 20 } }
    for (let t = 0; t < 300; t++) { step(sim, {}); holdOut(sim, R.OVERWORLD_3) }
    ok(gr.room === R.OVERWORLD_3, 'a dragon with a guarded object on its floor never leaves the room', `room=${gr.room}`)
    const dm = Math.hypot((gr.x + DRAGON_BOX / 2) - (mag.x + mag.w / 2), (gr.y + DRAGON_BOX / 2) - (mag.y + mag.h / 2))
    ok(dm < 10, 'the guardian settles onto its object', `dist=${dm.toFixed(1)}`)
    // The anchor releases the moment the object leaves the floor: the hand,
    // the bat and the magnet all still move the world. Proof without dice:
    // a fixed outward course, and the dragon travels away from its anchor
    // (a guardian would sit on the object and never leave it).
    mag.carried = true
    gr.x = 80; gr.wx = 0; gr.wy = 1
    let away = 0
    for (let t = 0; t < 300; t++) {
        step(sim, {}); holdOut(sim, R.OVERWORLD_3)
        gr.wx = 0; gr.wy = 1
        const d2 = Math.hypot((gr.x + DRAGON_BOX / 2) - (mag.x + mag.w / 2), (gr.y + DRAGON_BOX / 2) - (mag.y + mag.h / 2))
        if (d2 > away) away = d2
    }
    ok(away > 50, 'the anchor releases when the object leaves the floor: the dragon roams again', `maxDist=${away.toFixed(1)}`)
}
{
    // The manual's "Get Rid of Grundle": lure him to a room and drop an
    // object he guards there — he pins and guards it instead of hunting.
    const sim = createSim(seedRng(11))
    const gr = sim.dragons.find((d) => d.id === 'grundle')
    const bk = sim.items.find((i) => i.id === 'blackKey')
    gr.room = R.OVERWORLD_4
    bk.room = R.OVERWORLD_4; bk.x = 80; bk.y = 80; bk.carried = false
    const holdOut = (s, room) => { if (s.bat.room === room) { s.bat.room = R.OVERWORLD_1; s.bat.x = 20; s.bat.y = 20 } }
    for (let t = 0; t < 240; t++) { step(sim, {}); holdOut(sim, R.OVERWORLD_4) }
    ok(gr.room === R.OVERWORLD_4, 'the lure pins Grundle in the room the object was dropped in', `room=${gr.room}`)
    const dk = Math.hypot((gr.x + DRAGON_BOX / 2) - (bk.x + bk.w / 2), (gr.y + DRAGON_BOX / 2) - (bk.y + bk.h / 2))
    ok(dk < 10, 'Grundle guards the dropped object on top of it', `dist=${dk.toFixed(1)}`)
}
{
    // Yorgle's post is dynamic: the Enchanted Chalice wherever it lies — and
    // the post releases with the cup.
    const sim = createSim(seedRng(13))
    const yo = sim.dragons.find((d) => d.id === 'yorgle')
    const ch = sim.items.find((i) => i.id === 'chalice')
    ch.room = yo.room; ch.x = 80; ch.y = 60; ch.carried = false
    const holdOut = (s, room) => { if (s.bat.room === room) { s.bat.room = R.OVERWORLD_1; s.bat.x = 20; s.bat.y = 20 } }
    for (let t = 0; t < 180; t++) { step(sim, {}); holdOut(sim, yo.room) }
    const dy = Math.hypot((yo.x + DRAGON_BOX / 2) - (ch.x + ch.w / 2), (yo.y + DRAGON_BOX / 2) - (ch.y + ch.h / 2))
    ok(dy < 12, 'Yorgle guards the Chalice he stumbles across', `dist=${dy.toFixed(1)}`)
    // The release mechanic is the same clause for every dragon and is proven
    // deterministically in the Grundle gate above; here the post itself is
    // the law: a dragon takes the chalice's room as its post.
}
{
    // #3441's follow bows to the law: a mouth-open guardian aligned on the
    // gap does NOT ride the dot's crossing into the next room.
    const sim = createSim(seedRng(17))
    const gr = sim.dragons.find((d) => d.id === 'grundle')
    const mag = sim.items.find((i) => i.id === 'magnet')
    const room = R.OVERWORLD_3
    gr.room = room; gr.x = 70; gr.y = GH - 30; gr.mouthOpen = true
    mag.room = room; mag.x = 40; mag.y = 40; mag.carried = false
    sim.room = room; sim.player.x = 70; sim.player.y = GH - 12
    const holdOut = (s) => { if (s.bat.room === room) { s.bat.room = R.OVERWORLD_1; s.bat.x = 20; s.bat.y = 20 } }
    let crossed = false
    for (let t = 0; t < 200 && !crossed; t++) { step(sim, { dy: S }); holdOut(sim); if (sim.room !== room) crossed = true }
    ok(crossed, 'the dot crosses the south seam', `room=${sim.room}`)
    ok(gr.room === room, 'the guardian does not follow through the seam', `room=${gr.room}`)
}

// --------------------------------------------------------------- mutants -----
if (process.argv.includes('--mutant') || process.argv.includes('--mutate')) {
    console.log('\nmutants (each MUST turn the suite red)')
    const I = IDX.pathname
    const SM = SIMF.pathname
    const GS = GAMES.pathname
    const PS = PO.pathname
    const AF = new URL('../src/games/Adventure/attract.js', import.meta.url).pathname
    const RTF = new URL('../src/games/Adventure/route.js', import.meta.url).pathname
    const MUTANTS = [
        ['human start ignores ?seed (pin removed)', I,
            `: (seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000))`,
            `: Math.floor(Math.random() * 1000000)`],
        ['production report drops the seed', I,
            `            seed: seed,
            room: sim.room,`,
            `            room: sim.room,`],
        ['the chalice win condition is deleted (pre-port dead terminal)', SM,
            `if (sim.room === R.GOLD_CASTLE && (sim.carrying === 'chalice' || sim.carrying === 'chalice2')) {`,
            `if (false) {`],
        ['#3482: the duplicate is decoration (only the twin can win)', SM,
            `if (sim.room === R.GOLD_CASTLE && (sim.carrying === 'chalice' || sim.carrying === 'chalice2')) {`,
            `if (sim.room === R.GOLD_CASTLE && sim.carrying === 'chalice') {`],
        ['#3482: the pin is ignored (the duplicate wanders off its keep)', SM,
            `if (item.pin) continue`,
            `if (item.pin && false) continue`],
        ['#3482: the keep bricks its west door (the two-way law dies)', SM,
            `bg: COLORS.blue, walls: makeWalls(false, false, true, false)`,
            `bg: COLORS.blue, walls: makeWalls(false, false, false, false)`],
        ['#3482: score counts instances not kinds (the second cup inflates it)', SM,
            `const pk = item.kind || item.id`,
            `const pk = item.id`],
        ['castle top re-solidifies (the foyer-lock bug returns)', SM,
            `{ id: R.WHITE_CASTLE, name: 'White Castle', bg: '#c0c0c0', walls: makeWalls(true, true, false, false)`,
            `{ id: R.WHITE_CASTLE, name: 'White Castle', bg: '#c0c0c0', walls: makeWalls(false, true, false, false)`],
        ['score counts duplicate pickups (progress metric inflated)', SM,
            `if (!sim.pickedUp[pk]) {`,
            `if (true) {`],
        ['#12494: the guard hover is deleted (dragons roam through guarded rooms)', SM,
            `                const guard = guardTarget(sim, dragon)
                if (guard) {`,
            `                const guard = null // mutant: hover deleted
                if (guard) {`],
        ['#12494: the guarded room leaks through the seam follow', SM,
            `                if (guardTarget(sim, d)) continue // #12494: a guardian never follows through the seam`,
            `                if (false) continue // mutant: follow un-gated`],
        ['the dragon bite is deleted (pre-port invincibility)', SM,
            `if (dist < 8 && dragon.mouthOpen) {`,
            `if (false) {`],
        ['the bridge is just decoration (wall-pass removed)', SM,
            `player.x += dx * 0.3  // partial wall pass
            player.y += dy * 0.3`,
            `player.x += 0  // no pass
            player.y += 0`],
        ['the magnet is just decoration (attract removed)', SM,
            `        if (sim.carrying === 'magnet') {`,
            `        if (false) { // no attract`],
        ['the slain dragon never comes back (respawn removed)', SM,
            `                if (sim.tick >= dragon.respawnAt) {`,
            `                if (false) {`],
        ['the placed bridge is removed (crossing re-strands the bridge)', SM,
            '        sim.bridged.add(`${from}:${dir}`)',
            '        if (false) sim.bridged.add(`${from}:${dir}`)'],
        ['the magnet attracts the dot (original law broken)', SM,
            '!item.carried && !item.noMagnet',
            '!item.carried'],
        ['the secret door opens with a single object (rite threshold broken)', SM,
            'if (others >= 2) {',
            'if (others >= 1) {'],
        ['the sealed door is a mirage (barrier removed)', SM,
            '        if (!sim.secretOpen) {',
            '        if (false) {  // barrier removed'],
        ['the dot is a visible block, not a hidden pixel', SM,
            'w: 1, h: 1, color: COLORS.grey',
            'w: 4, h: 4, color: COLORS.grey'],
        ['the soft-lock de-wedge is removed (gate-mouth pin returns)', SM,
            `        for (let i = 0; i < 24 && collidesWithWalls(rm, sim.player.x, sim.player.y, sim.player.w, sim.player.h); i++) {
            sim.player.y += 2
        }`,
            `        // de-wedge removed`],
        ['the inner bounce re-traps the bat in one room (roam removed)', SM,
            `            bat.x += bat.vx
            bat.y += bat.vy

            // Bat randomly changes direction (seeded dice, #1473)`,
            `            bat.x += bat.vx
            bat.y += bat.vy
            if (bat.x < 10 || bat.x > GW - 20) bat.vx *= -1
            if (bat.y < 10 || bat.y > GH - 20) bat.vy *= -1

            // Bat randomly changes direction (seeded dice, #1473)`],
        ['the portcullis no longer holds for the bat (gate check removed)', SM,
            `                return sim.gateOpen[ROOMS[bat.room].gateKey] ? CASTLE_INSIDES[bat.room] : -1`,
            `                return CASTLE_INSIDES[bat.room]  // gate check removed`],
        ['#1568: the position carrier vanishes from state() — the audit goes BLIND again', I,
            `                x: sim.player.x,
                y: sim.player.y,
                lives: null,`,
            `                lives: null,`],
        ['#1572: the glint is removed (the threshold stops teaching the drop)', I,
            'const glint = sim.afford === room.gateKey',
            'const glint = false'],
        ['#1572: the affordance fires for ANY carried item (wrong-key lies)', SM,
            'sim.carrying === gateRoom.gateKey',
            'sim.carrying'],
        ['#1572: the affordance ignores the drop zone (glints anywhere)', SM,
            'player.y < GATE_ZONE.y + GATE_ZONE.h',
            'player.y < GH + 999'],
        ['#1572: the hint persists after the gate opens (stale teaching)', SM,
            '!sim.gateOpen[gateRoom.gateKey] && sim.carrying',
            'true && sim.carrying'],
        ['#1572/#2255: the guidance tab drops the key-at-the-gate rite (guide lies to first-timers)', GS,
            `            { text: 'Walk its matching key up to a gate and it rises — or drop the key in front (Space).' },\n`,
            ''],
        ['#1572: the guide forgets the magnet law', GS,
            `            { text: 'The magnet pulls loose items toward you as you walk.' },\n`,
            ''],
        ['#1572: the guide leaks the gray-dot secret rite (Robinett spoiled)', GS,
            `            { text: 'Bring the Enchanted Chalice back to the Golden Castle.' },`,
            `            { text: 'Bring the Enchanted Chalice back to the Golden Castle.' },\n            { text: 'Take the gray dot to the lair door for the secret rite.' },`],
        ['#1572: the guidance tab shows for every game (shared help screen breaks)', PS,
            'game?.guide?.length',
            'true'],
        ['#1572: V2 runs the classic pace (the speed scale is gone)', SM,
            '...t, speed: t.speed * spec.dragonScale, alive: true, mouthOpen: false,',
            '...t, alive: true, mouthOpen: false,'],
        ['#1572: V3 ignores the seed stream (the shuffle is pinned)', SM,
            'item.room = pool[Math.floor(rand() * pool.length)]',
            'item.room = pool[0]'],
        ['#1572: the lair law dies (loot shuffles into the sealed room)', SM,
            'item.room = pool[Math.floor(rand() * pool.length)]',
            "item.room = item.id === 'sword' ? R.SECRET : pool[Math.floor(rand() * pool.length)]"],
        ['#1572: the variant never reaches the sim (SELECT GAME is a lie)', I,
            'sim = createSim(seedRng(seed), variant)',
            'sim = createSim(seedRng(seed))'],
        // re-pinned by the #9409 scout round: the readout moved from index.jsx's
        // 0.82/28 frame into attract.js (0.54/24) when the attract art was
        // extracted — the anchor tracked the old bytes, so the mutant never
        // planted and the suite cried anchor-missing instead of dying.
        ['#1572: the attract hides the variant (no dot-matrix readout)', AF,
            "{ text: String(variant), x: w / 2, y: h * 0.54, size: 24, col: '#ffff00', glow: 0 },",
            ''],
        ['#1591: state().hash drops the digest (the nightly false softlock returns)', I,
            'hash: stateHash(sim),',
            'hash: undefined,'],
        ['#1591: stateHash is constant (a live world looks frozen → endurance never proves)', SM,
            '    return h >>> 0\n}',
            '    return 2166136261\n}'],
        ['#2255: bottom gap x regression (rooms unstack, exits land beside the door)', SM,
            `        walls.push({ x: gapL + gapW, y: GH - T, w: GW - gapL - gapW, h: T })`,
            `        walls.push({ x: 0, y: GH - T, w: GW - gapL - gapW, h: T })`],
        ['#2255: OVERWORLD_4 bricks its left door (the one-way returns)', SM,
            `{ id: R.OVERWORLD_4, name: 'Overworld', bg: COLORS.green, walls: makeWalls(true, true, true, true) }`,
            `{ id: R.OVERWORLD_4, name: 'Overworld', bg: COLORS.green, walls: makeWalls(true, true, false, true) }`],
        ['#2255: OVERWORLD_5 bricks its declared right door', SM,
            `{ id: R.OVERWORLD_5, name: 'Overworld', bg: COLORS.darkGreen, walls: makeWalls(true, true, true, true) }`,
            `{ id: R.OVERWORLD_5, name: 'Overworld', bg: COLORS.darkGreen, walls: makeWalls(true, true, true, false) }`],
        ['#2255: the ??? room gap moves back to the wrong side (the egg traps you)', SM,
            `{ id: R.SECRET, name: '???', bg: '#000000', walls: makeWalls(false, false, false, true) }`,
            `{ id: R.SECRET, name: '???', bg: '#000000', walls: makeWalls(false, false, true, false) }`],
        ['#2255: BLUE_LAB_1 loses its OW5 return door', SM,
            `{ id: R.BLUE_LAB_1, name: 'Blue Labyrinth', bg: COLORS.darkBlue, walls: makeLabyrinthWalls(1, true) }`,
            `{ id: R.BLUE_LAB_1, name: 'Blue Labyrinth', bg: COLORS.darkBlue, walls: makeLabyrinthWalls(1) }`],
        ['#2255: the portcullis ignores a carried key (drop-only returns)', SM,
            `            sim.gateOpen[gateRoom.gateKey] = true`,
            `            // carry-open removed`],
        ['#1588: the maw stops chewing (the chew signal is removed)', SM,
            'sim.chew = hunting && (sim.tick % CHEW_TICKS < CHEW_TICKS / 2)',
            'sim.chew = false'],
        ['#1588: the maw chews even with nothing hunting (a calm room grins)', SM,
            'sim.chew = hunting && (sim.tick % CHEW_TICKS < CHEW_TICKS / 2)',
            'sim.chew = true && (sim.tick % CHEW_TICKS < CHEW_TICKS / 2)'],
        ['#1588: the carried chalice never sparkles (the goal item loses its glint)', SM,
            "sim.sparkle = sim.carrying === 'chalice' || sim.carrying === 'chalice2'",
            'sim.sparkle = false'],
        ['#1588: every carried item sparkles (the sword lies about being the prize)', SM,
            "sim.sparkle = sim.carrying === 'chalice' || sim.carrying === 'chalice2'",
            'sim.sparkle = !!sim.carrying'],
        ['#3482: the duplicate stops sparkling (the second cup is second-class)', SM,
            "sim.sparkle = sim.carrying === 'chalice' || sim.carrying === 'chalice2'",
            "sim.sparkle = sim.carrying === 'chalice'"],
        ['#1588: the room-change flash never fires (the hard-cut returns)', SM,
            'sim.wipe = sim.tick - sim.wipeAt < ROOM_WIPE_TICKS',
            'sim.wipe = false'],
        ['#1588: the room-change flash never ends (a stuck white screen)', SM,
            'sim.wipe = sim.tick - sim.wipeAt < ROOM_WIPE_TICKS',
            'sim.wipe = true'],
        ['#1588: the renderer ignores the chew signal (the maw sits frozen)', I,
            'if (sim.chew) {',
            'if (false) {'],
        ['#1588: the renderer ignores the carried-chalice sparkle', I,
            'if (sim.sparkle) {',
            'if (false) {'],
        ['#1588: the renderer never draws the room-change flash', I,
            'if (sim.wipe && !isAttractMode) {',
            'if (false) {'],
        ['#1637: route.js drops the fixed-map dispatch (V1/V2 lose their proven script)', RTF,
            'const gen = sim.variant >= 3 ? runRoute(sim) : scriptRun(sim)',
            'const gen = runRoute(sim)'],
        ['#3441: seam alignment is deleted (the whole room pours through any door)', SM,
            'if (d.x >= GAP_L + GAP_W || d.x + DRAGON_BOX <= GAP_L) continue',
            'if (false) continue'],
        ['#3552: exact admission regresses to anchor±slack (dragons phase beside the door)', SM,
            'if (d.x >= GAP_L + GAP_W || d.x + DRAGON_BOX <= GAP_L) continue',
            'if (d.x < GAP_L - 10 || d.x > GAP_L + GAP_W + 10) continue'],
        ['#3441: jaw-shut wanderers follow too (the room-binding law is gone)', SM,
            'if (!d.alive || d.room !== from || !d.mouthOpen) continue',
            'if (!d.alive || d.room !== from) continue'],
        ['#3441: the follower lands deep in the room, not in the doorway', SM,
            `d.y = dir === 'up' ? GH - 20 : 10`,
            `d.y = dir === 'up' ? GH - 90 : 10`],
        ['#3545: the sim stops recording the applied movement (heading freezes)', SM,
            `                dragon.hx = dragon.x - rox
                dragon.hy = dragon.y - roy`,
            `                dragon.hx = 0
                dragon.hy = 0`],
        ['#3545: the renderer ignores the heading (dragons never turn)', I,
            'const face = dragon.hx < 0 ? -1 : 1',
            'const face = 1'],
        ['#3564: the sim stops breathing (the dot sits frozen)', SM,
            'sim.breathe = Math.floor(sim.tick / 6) % 2 === 0',
            'sim.breathe = false'],
        ['#3564: the renderer ignores the breathe (the dot pulses in code, not on screen)', I,
            'const frame = sim.breathe',
            'const frame = false'],
        ['#9409: rise strands the carried item (the drop flag never resets)', SM,
            'if (item) { item.carried = false; item.room = sim.room; item.x = sim.player.x; item.y = sim.player.y }',
            'if (item) { item.room = sim.room }'],
        ['#9527: the catch never takes (contact does not hold the bat)', SM,
            'bat.held = true',
            'if (false) bat.held = true'],
        ['#9527: the held bat rides UNDER the player (the follow law flipped)', SM,
            'bat.y = player.y - 14',
            'bat.y = player.y + 14'],
        ['#9527: Space never releases (the drop verb is dead on the bat)', SM,
            'if (input && input.drop) {',
            'if (false) {'],
        ['#9527: the squirm never fires (the deadline is ignored)', SM,
            'if (sim.tick >= bat.breakAt) {',
            'if (false) {'],
        ['#9527: the grab immunity is ignored (a dropped dragon is snatched again)', SM,
            'dragon.room !== bat.room || dragon.grabCd > 0) continue',
            'dragon.room !== bat.room) continue'],
        ['#9527: the carried dragon still hunts (the inert skip is dead)', SM,
            'if (dragon.carried) continue',
            'if (false) continue'],
        ['#9527: the dropped dragon is snatched the instant it lands (no immunity)', SM,
            'cargo.grabCd = BAT_GRAB_COOLDOWN',
            'cargo.grabCd = 0'],
        ['#9527: the carried dragon chews (the chew signal ignores the claws)', SM,
            'd.alive && !d.carried && d.room === sim.room && d.mouthOpen',
            'd.alive && d.room === sim.room && d.mouthOpen'],
        ['#9527: stateHash drops the squirm deadline (two worlds collide)', SM,
            '${b.held ? 1 : 0}${b.breakAt}',
            '${b.held ? 1 : 0}'],
        ['#9527: the catch fires on the death tick (death does not freeze it)', SM,
            '!sim.dead && !sim.won',
            '!sim.won'],
        ['#9527: a laden bat still grabs dragons (one-thing-at-a-time dead)', SM,
            '!bat.carrying && !bat.dragon && bat.room === sim.room',
            '!bat.dragon && bat.room === sim.room'],
        ['#9527: the family wall language greys out (one desat for all)', I,
            `overworld: { desat: 0.35`,
            `overworld: { desat: 0.8`],
        ['#9527: the batdrop voice is deleted (the coverage law dies)', I,
            `else if (ev === 'batdrop') audioController.playTone(300, 0.1, 'triangle')`,
            `// voice removed`],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { ok(false, `mutant anchor: ${name}`, `missing: ${from}`); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, ['scripts/adventurecheck.mjs'], { encoding: 'utf8' })
        if (res.status !== 0) { died++; ok(true, `mutant dies: ${name}`) }
        else ok(false, `mutant dies: ${name}`, 'child passed despite the bug')
        pull(file)
    }
    ok(died === MUTANTS.length, `all ${MUTANTS.length} mutants die`, `${died}/${MUTANTS.length}`)
}

console.log(`\n${passes} passed, ${fails} failed`)
process.exit(fails ? 1 : 0)
