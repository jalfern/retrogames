// TIDEBELL (#9864) — the rules, proven in Node. No browser.
//   npm run tidebellcheck            # 6 full playthroughs
//   npm run tidebellcheck -- --seeds 20
import { createSim, step, simState, saveState, loadState, enter, breathMax } from '../src/games/Tidebell/sim.js'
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
    // #12715: the door you came in by must not be one knockback away
    const door = g.ents.find((e) => e.type === 'warp' && e.id === 'out')
    if (door) ok(Math.abs(door.x - g.spawn[0]) + Math.abs(door.y - g.spawn[1]) >= 2, id + ': you spawn clear of your own exit door', 'spawn ' + g.spawn + ' door ' + door.x + ',' + door.y)
    for (const e of g.ents) {
        // floor: an npc may carry a float x on purpose (#13525 Nell) so the
        // entAt tile index never learns her — she is checked where she stands
        ok(g.in(Math.floor(e.x), Math.floor(e.y)) && g.at(Math.floor(e.x), Math.floor(e.y)) < WALL, id + ': ' + e.id + ' stands in the world')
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

// 5. #11458 — the nightly's liveness read. state().hash is how the bot tells a
// FROZEN world (same hash over the last 30 steps at the cap) from an unfinished
// one (a moving hash). A talk, a death, a menu stand the world still by design
// while the sim's own clock runs — the digest must move through them, or a live
// run reads as a softlock (seed 20261256: a talk spanned tick 9000 with the sea
// at rest). And a world where truly nothing runs must still HOLD the digest, or
// the gate has lost its teeth.
{
    // a talk over a still sea: the digest moves every tick
    const s = createSim(1)
    for (const f of s.foes) f.dead = 1
    s.dlg = { who: null, name: '', lines: ['a'.repeat(40), 'b'.repeat(40)], i: 0, t: 0 }
    const hs = []
    for (let i = 0; i < 30; i++) { step(s, {}); hs.push(simState(s).hash) }
    ok(new Set(hs).size === 30, 'a live talk moves the digest every tick (#11458)', new Set(hs).size + ' distinct of 30')

    // a world where nothing runs holds it
    const w = createSim(1)
    for (const f of w.foes) f.dead = 1
    w.hero.breath = breathMax(w)
    const ws = []
    for (let i = 0; i < 30; i++) { step(w, {}); ws.push(simState(w).hash) }
    ok(new Set(ws).size === 1, 'a still world holds the digest — the gate keeps its teeth (#11458)', new Set(ws).size + ' distinct of 30')

    // the filed run itself: seed 20261256, the nightly's own policy, 9000 ticks
    const seed = 20261256
    const t = createSim(seed); t.flags.bell = t.flags.rung = 1
    const mul = (aa) => function () {
        aa |= 0; aa = (aa + 0x6D2B79F5) | 0
        let x = Math.imul(aa ^ (aa >>> 15), 1 | aa)
        x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296
    }
    const th = []
    for (let i = 0; i < 9000; i++) {
        const rng = mul((seed ^ Math.imul(i + 1, 0x9E3779B1)) >>> 0)
        const r = rng(), pad = {}
        if (r < 0.24) pad.left = true; else if (r < 0.48) pad.right = true; else if (r < 0.60) pad.up = true; else if (r < 0.70) pad.down = true
        if (rng() < 0.18) pad.a = true
        if (rng() < 0.10) pad.b = true
        step(t, { x: (pad.right ? 1 : 0) - (pad.left ? 1 : 0), y: (pad.down ? 1 : 0) - (pad.up ? 1 : 0), a: !!pad.a, b: !!pad.b })
        t.saveReq = false; if (t.fx.length > 200) t.fx.length = 0
        if (i >= 8970) th.push(simState(t).hash)
    }
    ok(!t.flags.won && new Set(th).size > 1, 'the filed seed is endurance, not a softlock (#11458)', 'uniq ' + new Set(th).size + ' of 30')
}
// 6. #11465 — the re-talk beat: after a talk closes, the same A beside the same
// person must not re-open the identical wall of text from line one. The beat
// swallows the press (no swing either), runs one second, and is per entity: a
// different person opens at once. Both close paths (the last-line A and the
// bell) start it; the digest keeps moving through it (#11458 liveness).
{
    const s = createSim(1)
    for (const f of s.foes) f.dead = 1
    at(s, 57.5, 25.5) // Ione — dry ground above FLOOD
    run(s, 2, { a: true })
    ok(s.dlg && s.dlg.who === 'ione' && s.dlg.ent === 'ione', 'A beside Ione opens her talk, tagged with her entity')
    let guard = 0
    while (s.dlg && guard++ < 400) { step(s, { a: true }); step(s, {}) }
    ok(!s.dlg && s.talkCd.ione >= 57 && s.talkCd.ione <= 60, 'closing the talk starts a one-second beat for her', JSON.stringify(s.talkCd))
    run(s, 3, { a: true }) // the loop ended on a release; this is the next press
    ok(!s.dlg && s.hero.act === null && s.hero.combo === 0, 'the beat swallows the next press — no re-open, no swing')
    const hs = []
    for (let i = 0; i < 10; i++) { step(s, {}); hs.push(simState(s).hash) }
    ok(new Set(hs).size === 10, 'the beat keeps the digest moving (#11458)', new Set(hs).size + ' distinct of 10')
    at(s, 58.5, 65.5) // Bricket — a different person, mid-beat
    step(s, { a: true })
    ok(s.dlg && s.dlg.who === 'bricket', 'the beat is per-entity — a different person opens at once', JSON.stringify(s.talkCd))
    guard = 0
    while (s.dlg && guard++ < 400) { step(s, { a: true }); step(s, {}) }
    run(s, 60) // every beat runs out
    at(s, 57.5, 25.5)
    step(s, { a: true })
    ok(s.dlg && s.dlg.who === 'ione' && s.dlg.i === 0, 'after the beat, the same A reopens Ione from line one')
}
{
    // the bell-close path starts the beat too
    const s = createSim(1)
    for (const f of s.foes) f.dead = 1
    s.flags.bell = 1
    at(s, 57.5, 25.5)
    run(s, 2, { a: true })
    let guard = 0
    while (s.dlg && s.dlg.i < s.dlg.lines.length - 1 && guard++ < 400) { step(s, { a: true }); step(s, {}) }
    ok(s.dlg && s.dlg.i === s.dlg.lines.length - 1, 'stood on the last line')
    step(s, {})
    run(s, 2, { b: true })
    ok(!s.dlg && s.talkCd.ione >= 57 && s.talkCd.ione <= 60, 'closing with the bell also starts the beat', JSON.stringify(s.talkCd))
}
console.log('tidebellcheck: ' + pass + ' passed, ' + fail + ' failed')
process.exit(fail ? 1 : 0)
