// TIDEBELL (#9864) — the rules, proven in Node. No browser.
//   npm run tidebellcheck            # 6 full playthroughs
//   npm run tidebellcheck -- --seeds 20
import { createSim, step, simState, saveState, loadState, enter } from '../src/games/Tidebell/sim.js'
import { newBot, drive } from '../src/games/Tidebell/bot.js'
import { getMap, MAPS, SEA, EBB, FLOOD, GREAT, WALL } from '../src/games/Tidebell/world.js'
import { objective } from '../src/games/Tidebell/data.js'

let pass = 0, fail = 0
const ok = (c, name, why = '') => { if (c) pass++; else { fail++; console.log('  FAIL ' + name + (why ? ' — ' + why : '')) } }
const arg = process.argv.indexOf('--seeds'), N = arg > 0 ? +process.argv[arg + 1] : 6
const run = (s, n, inp = {}) => { for (let i = 0; i < n; i++) step(s, typeof inp === 'function' ? inp(s, i) : inp); return s }
const at = (s, x, y) => { s.hero.x = x; s.hero.y = y; s.hero.z = getMap(s.map).ground(x, y, s.sea); return s }

// 1. the maps
for (const id of MAPS) {
    const g = getMap(id), ids = g.ents.filter((e) => e.id).map((e) => e.id)
    ok(new Set(ids).size === ids.length, id + ': every thing has its own id')
    ok(g.at(Math.floor(g.spawn[0]), Math.floor(g.spawn[1])) < WALL, id + ': you arrive on ground')
    for (const e of g.ents) {
        ok(g.in(e.x, e.y) && g.at(e.x, e.y) < WALL, id + ': ' + e.id + ' stands in the world')
        if (e.type === 'chime') ok(g.ents.some((d) => d.id === e.opens), id + ': ' + e.id + ' opens something real')
        if (e.type === 'post') ok(g.at(e.land[0], e.land[1]) < WALL, id + ': ' + e.id + ' lands you on ground')
        if (e.type === 'warp') ok(MAPS.includes(e.to), id + ': ' + e.id + ' leads somewhere')
    }
    // smooth ground has no seams: tiles that join on foot agree about the corner they share
    let seams = 0
    for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < g.w - 1; x++) { const a = g.at(x, y), b = g.at(x + 1, y); if (Math.abs(a - b) <= 1 && !g.raftAt(x, y) && !g.raftAt(x + 1, y)) for (const j of [0, 1]) if (Math.abs(g.corner(x, y, 1, j) - g.corner(x + 1, y, 0, j)) > 1e-9) seams++ }
    ok(seams === 0, id + ': no seams in walkable ground', seams + ' seams')
}

// 2. the tide
{
    const s = createSim(1); s.flags.bell = s.flags.rung = 1
    ok(s.level === FLOOD, 'the game opens at high water')
    run(s, 2, { b: true }); run(s, 260)
    ok(s.level === EBB && Math.abs(s.sea - SEA[EBB]) < 1e-6, 'one ring takes the sea out', JSON.stringify(simState(s)))
    run(s, 2, { b: true }); run(s, 260)
    ok(s.level === FLOOD && Math.abs(s.sea - SEA[FLOOD]) < 1e-6, 'another brings it back')
    run(s, 120, { b: true }); run(s, 400)
    ok(s.level !== GREAT, 'holding the bell does nothing special without the three tongues')
    Object.assign(s.flags, { keepDone: 1, kelpDone: 1, forgeDone: 1 }); run(s, 120, { b: true }); run(s, 500)
    ok(s.level === GREAT, 'with all three, holding it sends the whole sea away')
}
{
    const s = createSim(1), g = getMap('sea'), w = g.ents.find((e) => e.id === 'w-belfry')
    s.flags.bell = s.flags.rung = 1; s.items.cloak = true; at(s, w.x + 0.5, w.y + 0.5); run(s, 5)
    ok(s.map === 'sea', 'nobody swims into the last tower over the top of its door')
    s.level = GREAT; s.sea = SEA[GREAT]; at(s, w.x + 0.5, w.y + 0.5); run(s, 5)
    ok(s.map === 'belfry', 'with the sea gone, the door lets you in')
}

{
    const s = createSim(1); s.flags.bell = 1; s.dlg = { who: 'marrow', name: 'Marrow', lines: ['Go on. Ring it.'], i: 0, t: 0 }
    run(s, 30); run(s, 5, { b: true }); run(s, 260)
    ok(!s.dlg && s.level === EBB, 'told to ring the bell, pressing BELL rings it')
}

// 3. the same run twice is the same run; a save comes back whole
{
    const go = () => { const s = createSim(5), b = newBot(); run(s, 9000, (q) => drive(q, b)); return s }
    const a = go(), b = go()
    ok(JSON.stringify(simState(a)) === JSON.stringify(simState(b)), 'a run replays exactly')
    const c = loadState(JSON.parse(JSON.stringify(saveState(a))))
    ok(!!c && JSON.stringify(c.items) === JSON.stringify(a.items) && JSON.stringify(c.flags) === JSON.stringify(a.flags) && c.lvl === a.lvl && c.hero.max === a.hero.max, 'a save comes back whole')
    ok(loadState({ v: 9 }) === null && loadState(null) === null, 'a bad save is refused, not guessed at')
    const d = createSim(1); enter(d, 'keep'); ok(d.map === 'keep' && d.foes.some((f) => f.kind === 'pinch'), 'the first tower has its keeper')
}

// 4. it can be finished, and the proof can fail
const CAP = 30 * 3600
for (let seed = 1; seed <= N; seed++) {
    const s = createSim(seed), b = newBot(); let n = 0, downs = 0
    while (n++ < CAP && !s.flags.won) { step(s, drive(s, b)); for (const e of s.fx) if (e.k === 'down') downs++; s.fx.length = 0 }
    ok(!!s.flags.won, 'seed ' + seed + ' is finished', JSON.stringify(simState(s)) + ' ' + objective(s).text)
    ok(downs <= 6, 'seed ' + seed + ' is not a wall', downs + ' falls')
    if (s.flags.won) console.log('  seed ' + seed + ': won in ' + (s.tick / 3600).toFixed(1) + ' min, ' + downs + ' falls, level ' + s.lvl)
}
{
    const s = createSim(1), b = newBot(); let n = 0
    while (n++ < 12000 && !s.flags.won) { const i = drive(s, b); step(s, { ...i, b: false }); s.fx.length = 0 }
    ok(!s.flags.keepDone, 'without the bell the quest cannot even start')
}
console.log('tidebellcheck: ' + pass + ' passed, ' + fail + ' failed')
process.exit(fail ? 1 : 0)
