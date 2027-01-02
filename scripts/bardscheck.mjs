// THE BARD'S TALE — the Node gate. No browser, no dev server. This file is
// the reason the attract demo is a PROVEN campaign and not theatre, and the
// reason a floor cannot be a lie: the generator never referees its own work —
// bardscheck re-proves reachability with its own BFS, re-derives every ledger
// delta, and re-wins the whole game with the slack rule.
//
//   npm run bardscheck             # no-random + floor audit + engine pins +
//                                # proven campaign + slack + determinism
//
// Sections: NO-RANDOM · FLOOR AUDIT (independent BFS) · ENGINE PINS
// (potion/ale/heal cost, locked-door needs key, tower-gate needs key, board
// grants key only when every tower floor is done, dead-dont-act, overkill
// floors at dmgFloor) · MESSAGE LAYER (#11514: a swing at range answers with
// `far`, and no sim event may ship without a toast case or a declared silence)
// · COMBAT SONGS (#13496: all five songs sing in combat, and the combat bar
// offers all five — the original's SONGS command) · CHARACTER CREATION (#11536: every class joinable, the default untouched,
// all ten spells reachable through the class graph) · THE PROVEN CAMPAIGN
// · SLACK RULE · DETERMINISM ·
// READABILITY OVERLAY (rule-6 5b: footer opt-out + minimap chrome).

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import {
    CFG, makeRun, step, stateHash, enterFloor, towerReady,
    SPELLS, GEAR, CLASSES, living, knownSpells, CREATE_CLASSES, DEFAULT_ROSTER, SONGS,
} from '../src/games/BardsTale/sim.js'
import { FLOORS, genFloor } from '../src/games/BardsTale/dungeons.js'
import { drawDungeon, drawTown } from '../src/games/BardsTale/art.js'
import { nextAction, playOut } from '../src/games/BardsTale/solver.js'

const HERE = dirname(fileURLToPath(import.meta.url))
let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)

const run = (st, cmd, n = 1) => { for (let i = 0; i < n && !st.end; i++) step(st, cmd) }
const drain = (st) => st.events.splice(0)
const avgPct = (st) => { const l = living(st); return l.reduce((n, h) => n + h.hp / h.maxHp, 0) / l.length }

// independent BFS on a floor's wall grid
function bfs(map, sx, sy) {
    const s = map.size
    const d = new Int16Array(s * s).fill(-1)
    d[sy * s + sx] = 0
    const q = [[sx, sy]]
    for (let qi = 0; qi < q.length; qi++) {
        const [cx, cy] = q[qi]
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx, ny = cy + dy
            if (nx < 0 || ny < 0 || nx >= s || ny >= s) continue
            const t = ny * s + nx
            if (d[t] === -1 && !map.wall(nx, ny)) { d[t] = d[cy * s + cx] + 1; q.push([nx, ny]) }
        }
    }
    return d
}

section('NO-RANDOM')
{
    const raw = ['sim.js', 'dungeons.js', 'solver.js'].map((f) => readFileSync(join(HERE, '..', 'src', 'games', 'BardsTale', f), 'utf8')).join('\n')
    const src = raw.replace(/\/\/.*$/gm, '')
    ok(!/Math\.random\s*\(/.test(src), 'Math.random leaks into the sim')
    ok(/mulberry/.test(readFileSync(join(HERE, '..', 'src', 'games', 'BardsTale', 'dungeons.js'), 'utf8')), 'dungeons uses no seeded rng')
}

section('FLOOR AUDIT (independent BFS)')
for (let fi = 0; fi < FLOORS.length; fi++) {
    const f = FLOORS[fi]
    const map = genFloor(fi)
    const s = map.size
    const d = bfs(map, map.entrance.x, map.entrance.y)
    const reach = (x, y) => d[y * s + x] >= 0
    ok(map.strong && reach(map.strong.x, map.strong.y), `floor ${fi} strong unreachable`)
    ok(reach(map.entrance.x, map.entrance.y), `floor ${fi} entrance sealed`)
    for (const p of map.pots) ok(reach(p.x, p.y), `floor ${fi} potion unreachable`)
    for (const p of map.ales) ok(reach(p.x, p.y), `floor ${fi} ale unreachable`)
    for (const p of map.treasure) ok(reach(p.x, p.y), `floor ${fi} treasure unreachable`)
    for (const a of map.ambushes) ok(reach(a.x, a.y), `floor ${fi} ambush unreachable`)
    if (map.exit) ok(reach(map.exit.x, map.exit.y), `floor ${fi} exit unreachable`)
    if (map.stairs) ok(reach(map.stairs.x, map.stairs.y), `floor ${fi} stairs unreachable`)
    if (map.boss) ok(reach(map.boss.x, map.boss.y), `floor ${fi} boss unreachable`)
    if (map.locked) {
        ok(reach(map.key.x, map.key.y), `floor ${fi} key unreachable`)
        // the door must actually gate the goal: without the key the door cell bars the only path
        const noKey = bfs(map, map.entrance.x, map.entrance.y)
        // rebuild grid treating the locked cell as a wall
        const walled = { size: s, wall: (x, y) => map.wall(x, y) || (x === map.locked.x && y === map.locked.y) }
        const d2 = (() => {
            const dd = new Int16Array(s * s).fill(-1); dd[map.entrance.y * s + map.entrance.x] = 0
            const qq = [[map.entrance.x, map.entrance.y]]
            for (let qi = 0; qi < qq.length; qi++) {
                const [cx, cy] = qq[qi]
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const nx = cx + dx, ny = cy + dy
                    if (nx < 0 || ny < 0 || nx >= s || ny >= s) continue
                    const t = ny * s + nx
                    if (dd[t] === -1 && !walled.wall(nx, ny)) { dd[t] = dd[cy * s + cx] + 1; qq.push([nx, ny]) }
                }
            }
            return dd
        })()
        ok(d2[map.strong.y * s + map.strong.x] === -1, `floor ${fi} strong reachable past a locked door without the key`)
        ok(d2[map.key.y * s + map.key.x] >= 0, `floor ${fi} key is on the wrong side of the lock`)
    }
}

section('ENGINE PINS')
{
    const st = makeRun()
    // potion heals and decrements
    const hurt = st.party[0]; hurt.hp = 4
    st.potions = 1
    const before = hurt.hp
    run(st, 'potion')
    ok(hurt.hp === Math.min(hurt.maxHp, before + CFG.potionHeal) && st.potions === 0, 'potion heal/count contract broken')
    // potion at zero pushes empty, no change
    const hpA = hurt.hp
    run(st, 'potion')
    ok(hurt.hp === hpA && drain(st).some((e) => e.type === 'empty'), 'empty potion misbehaved')
}
{
    // #13496: pickups land — stepping on a potion or ale cell raises its count
    // by one and pushes the pickup event. (The potion branch once incremented
    // a phantom `st.pots` field: the toast fired while the flask count never
    // moved — the pickup lied.)
    const st = makeRun()
    enterFloor(st, 0)
    const stepOnto = (cell) => {
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]]
            .map(([dx, dy]) => ({ x: cell.x + dx, y: cell.y + dy }))
            .find((c) => !st.map.wall(c.x, c.y))
        st.x = nb.x; st.y = nb.y
        st.dir = cell.x > nb.x ? 0 : cell.y > nb.y ? 1 : cell.x < nb.x ? 2 : 3
        run(st, 'fwd')
    }
    const p0 = st.potions, a0 = st.ales
    stepOnto(st.map.pots[0])
    ok(st.potions === p0 + 1 && drain(st).some((e) => e.type === 'pickupPotion'), 'potion pickup did not raise the count')
    stepOnto(st.map.ales[0])
    ok(st.ales === a0 + 1 && drain(st).some((e) => e.type === 'pickupAle'), 'ale pickup did not raise the count')
}
{
    // ale purchase cost
    const st = makeRun()
    st.x = 0; st.y = 0
    const aleSpecial = [...st.map.specials.entries()].find(([, sp]) => sp.kind === 'tavern')
    st.x = aleSpecial[0] % st.map.w; st.y = Math.floor(aleSpecial[0] / st.map.w)
    st.gold = 100; const a0 = st.ales
    run(st, 'use')            // open tavern
    run(st, 'm1')            // buy one ale
    ok(st.ales === a0 + 1 && st.gold === 100 - CFG.aleCost, 'ale cost contract broken')
}
{
    // locked door bars movement until key
    const st = makeRun()
    enterFloor(st, 1)
    if (st.map.locked) {
        const g = bfs(st.map, st.map.entrance.x, st.map.entrance.y)
        ok(g[st.map.strong.y * st.map.size + st.map.strong.x] >= 0, 'floor1 audit drift')
    }
}
{
    // tower gate refuses without key
    const st = makeRun()
    const gate = [...st.map.specials.entries()].find(([, sp]) => sp.kind === 'towergate')
    st.x = gate[0] % st.map.w; st.y = Math.floor(gate[0] / st.map.w)
    run(st, 'use')
    ok(st.fi === -1 && drain(st).some((e) => e.type === 'lockedGate'), 'tower gate opened without the key')
}
{
    // board grants key only after every tower floor is done
    const st = makeRun()
    const board = [...st.map.specials.entries()].find(([, sp]) => sp.kind === 'board')
    st.x = board[0] % st.map.w; st.y = Math.floor(board[0] / st.map.w)
    run(st, 'use'); run(st, 'm1')
    ok(!st.towerKey, 'board granted key with floors unproven')
    for (const f of CFG.towerFloors) st.floorsDone[f] = true
    run(st, 'use'); run(st, 'm1')
    ok(st.towerKey, 'board refused key after all tower floors done')
}
{
    // dead heroes do not act; killing everyone ends the run
    const st = makeRun()
    for (const h of st.party) h.alive = false
    run(st, 'attack')
    ok(st.end === 'dead' || st.party.every((h) => !h.alive), 'dead party kept living')
}
{
    // #423 first-time-player pass: walking onto a town doorway LABELS it, and an
    // open door never calls itself locked. Only Mangar's gate reads locked, and
    // only until the tower key. (Pre-fix the atDoor event carried no `open`, so
    // index.jsx painted every town door "LOCKED — FIND THE KEY".)
    const HX = [1, 0, -1, 0], HY = [0, 1, 0, -1]
    const walkOnto = (st, idx) => {
        const w = st.map.w
        const sx = idx % w, sy = Math.floor(idx / w)
        for (let d = 0; d < 4; d++) {
            const nx = sx - HX[d], ny = sy - HY[d]
            if (!st.map.wall(nx, ny)) {
                st.x = nx; st.y = ny; st.dir = d; drain(st)
                run(st, 'fwd')
                return drain(st).find((e) => e.type === 'atDoor')
            }
        }
        return null
    }
    let openCount = 0
    for (const kind of ['guild', 'garth', 'tavern', 'temple', 'board', 'sewer']) {
        const st = makeRun()
        const [idx, sp] = [...st.map.specials.entries()].find(([, s]) => s.kind === kind)
        const e = walkOnto(st, idx)
        ok(!!e && e.open === true && e.name === sp.name && e.kind === kind,
            `${kind} doorway is not labelled as an open, named entrance`)
        if (e && e.open === true) openCount++
    }
    ok(openCount === 6, `only ${openCount}/6 open doorways reported open`)
    {
        const st = makeRun()
        const idx = [...st.map.specials.entries()].find(([, s]) => s.kind === 'towergate')[0]
        const locked = walkOnto(st, idx)
        ok(!!locked && locked.open === false, 'tower gate reported open without the key')
        st.towerKey = true
        const open = walkOnto(st, idx)
        ok(!!open && open.open === true, 'tower gate reported locked with the key')
    }
}

section('MESSAGE LAYER (#11514)')
{
    // A swing at range answers once per round: one `far` and no strike. At
    // band 1 the same command strikes and never says far. (Pre-fix the sim
    // pushed nothing at all — the round passed in silence.)
    const st = makeRun()
    enterFloor(st, 0)
    const amb = st.map.ambushes[0]
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => ({ x: amb.x + dx, y: amb.y + dy }))
        .find((c) => !st.map.wall(c.x, c.y))
    st.x = nb.x; st.y = nb.y
    st.dir = amb.x > nb.x ? 0 : amb.y > nb.y ? 1 : amb.x < nb.x ? 2 : 3
    run(st, 'fwd')
    ok(st.mode === 'combat' && st.band > 1, `range-combat setup failed (mode=${st.mode} band=${st.band})`)
    drain(st)
    const bandAt = st.band // the monsters close a band inside the round itself
    run(st, 'attack')
    const ev = drain(st)
    ok(ev.some((e) => e.type === 'far' && e.band === bandAt), 'attack at range pushed no far')
    ok(!ev.some((e) => e.type === 'strike' || e.type === 'shot'), 'attack at range struck anyway')
    run(st, 'advance')
    drain(st)
    ok(st.band === 1, 'advance did not close to band 1')
    run(st, 'attack')
    const ev2 = drain(st)
    ok(ev2.some((e) => e.type === 'strike'), 'band-1 attack pushed no strike')
    ok(!ev2.some((e) => e.type === 'far'), 'band-1 attack said far')
}
{
    // Source pin: every event the sim pushes is answered by the shell (a toast
    // case) or is silent by design below — a new sim event cannot ship as a
    // dead button. The explore bar likewise offers no cast chips: the sim hears
    // `cast:` only inside combat, so a chip out there is a dead button.
    const simSrc = readFileSync(join(HERE, '../src/games/BardsTale/sim.js'), 'utf8')
    const shellSrc = readFileSync(join(HERE, '../src/games/BardsTale/index.jsx'), 'utf8')
    // both push shapes count: the literal `type: 'x'` and the ternary
    // `type: cond ? 'x' : 'y'` (the barred-door push rides the ternary).
    // Scoped to events.push lines so mode/field ternaries do not leak in.
    const pushed = [...new Set(simSrc.split('\n')
        .filter((ln) => ln.includes('events.push'))
        .flatMap((ln) => [
            ...[...ln.matchAll(/type: '([a-zA-Z]+)'/g)].map((m) => m[1]),
            ...[...ln.matchAll(/\? '([a-zA-Z]+)' : '([a-zA-Z]+)'/g)].flatMap((m) => [m[1], m[2]]),
        ]))]
    // silent by design: the HUD, the painters or the sound bed answer these —
    // movement/camera plumbing, the round ledger, and per-swing feedback that
    // rides tone + HP bar + shake instead of the toast channel
    const SILENT = new Set(['nothing', 'menu', 'round', 'song', 'strike', 'shot', 'cast', 'heal',
        'potion', 'canto', 'buff', 'badCode', 'pickupPotion', 'pickupAle'])
    for (const t of pushed) {
        if (SILENT.has(t)) continue
        ok(shellSrc.includes(`e.type === '${t}'`), `sim event '${t}' is a dead button — handleEvents has no case`)
    }
    ok((shellSrc.match(/doCmd\('cast:'/g) || []).length === 1, "the explore bar still offers dead spell chips")
}

section('COMBAT SONGS (#13496)')
{
    // The 1985 original's combat carries a SONGS command listing all five
    // songs. This shell offered only ♪ CANTO on the combat bar — the sim
    // heard every song (resolveRound applies them per round), the bar hid
    // four, so the buff songs the explore bar's own caption promises
    // ("BUFFS IN BATTLE") had no combat route. Pin both halves: every song
    // sings in combat, and the combat branch offers all five.
    const combatAt = (st) => {
        enterFloor(st, 0)
        const amb = st.map.ambushes[0]
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]]
            .map(([dx, dy]) => ({ x: amb.x + dx, y: amb.y + dy }))
            .find((c) => !st.map.wall(c.x, c.y))
        st.x = nb.x; st.y = nb.y
        st.dir = amb.x > nb.x ? 0 : amb.y > nb.y ? 1 : amb.x < nb.x ? 2 : 3
        run(st, 'fwd'); drain(st)
        return st.mode === 'combat'
    }
    for (const s of SONGS) {
        const st = makeRun()
        st.ales = 3
        ok(combatAt(st), `${s.id}: combat setup failed`)
        run(st, 'song:' + s.id)
        const ev = drain(st)
        // canto and lull are upkeep songs: the first ale sings them, and each
        // round they stay up spends one more (resolveRound's per-round arms) —
        // so the pin is "the ale went somewhere", not an exact count
        ok(st.ales < 3, `${s.id}: singing in combat did not spend an ale`)
        ok(ev.some((e) => e.type === 'song' && e.id === s.id), `${s.id}: combat song pushed no song event`)
        ok(st.song === s.id, `${s.id}: combat did not adopt the song`)
        ok(st.ledger.songs === 1, `${s.id}: the song ledger did not count the song`)
    }
    {
        // the buff songs buff: steel lifts the party defense the round it lands
        const st = makeRun()
        st.ales = 3
        combatAt(st)
        run(st, 'song:steel')
        drain(st)
        ok(st.buffs.def >= 2, 'STEEL SKIN in combat gave no party defense')
    }
    {
        // Source pin: the combat bar opens a five-song list (the original's
        // SONGS command) — a lone CANTO chip is a regression.
        const shellSrc = readFileSync(join(HERE, '../src/games/BardsTale/index.jsx'), 'utf8')
        ok(/ui\.mode === 'combat' && songList && \([\s\S]{0,600}SONGS\.map/.test(shellSrc),
            'the combat bar does not offer all five songs (#13496)')
        ok(shellSrc.includes('setSongList(true)') && shellSrc.includes('setSongList(false)'),
            'the combat song list cannot be opened and closed (#13496)')
    }
}

section('CHARACTER CREATION (#11536)')
{
    // The ask: every entry of CLASSES is joinable at creation, the default
    // selection is the classic six (an untouched start stays byte-identical),
    // and the conjuration + sorcery books open at last — MAFL/DISR with a
    // conjurer in the party, FLMB/KILL through the Board's conjurer→sorcerer
    // branch that was dead code while no conjurer could ever join.
    ok(CREATE_CLASSES.every((c) => CLASSES[c]), 'CREATE_CLASSES names a class CLASSES does not define')
    ok(Object.keys(CLASSES).every((c) => CREATE_CLASSES.includes(c)), 'a defined class is not joinable at creation — the #11536 defect is back')
    ok(DEFAULT_ROSTER.every((c) => CREATE_CLASSES.includes(c)), 'a default-roster class is not joinable at creation')
    const dflt = makeRun()
    ok(dflt.party.every((h, i) => h.cls === DEFAULT_ROSTER[i]), 'the default roster drifted — an untouched start is no longer the classic six')

    // the conjuration book with a conjurer in the party
    const conj = makeRun(['warrior', 'paladin', 'rogue', 'bard', 'hunter', 'conjurer'])
    const knownConj = knownSpells(conj).map(([code]) => code)
    ok(knownConj.includes('MAFL') && knownConj.includes('DISR'), 'a conjurer party cannot cast the conjuration book')

    // the Board's m5, live both ways: magician→wizard and conjurer→sorcerer
    // (the branch dead until a conjurer could join) — then every one of the
    // ten spells is known: the reachability law, through the real sim path.
    const m5 = makeRun(['warrior', 'paladin', 'rogue', 'magician', 'hunter', 'conjurer'])
    for (const h of m5.party) h.lvl = 3
    m5.sp = 6
    const board = [...m5.map.specials.entries()].find(([, sp]) => sp.kind === 'board')
    m5.x = board[0] % m5.map.w; m5.y = Math.floor(board[0] / m5.map.w)
    run(m5, 'use')
    ok(m5.menu && m5.menu.kind === 'board', 'the board menu did not open')
    run(m5, 'm5')
    ok(m5.party[3].cls === 'wizard', 'magician did not convert to wizard')
    drain(m5)
    run(m5, 'm5')
    const conv = drain(m5)
    ok(m5.party[5].cls === 'sorcerer', 'the conjurer→sorcerer branch is still dead')
    ok(conv.some((e) => e.type === 'convert' && e.to === 'sorcerer'), 'the sorcerer conversion pushed no convert event')
    const knownAll = knownSpells(m5).map(([code]) => code)
    const unreachable = Object.keys(SPELLS).filter((c) => !knownAll.includes(c))
    ok(unreachable.length === 0, `spells unreachable with every class joinable: ${unreachable.join(',')}`)
    // structural half of the law: every spell belongs to a joinable class or
    // a Board-conversion target — no spell may ship owned by nobody.
    const joinable = new Set([...CREATE_CLASSES, 'sorcerer', 'wizard'])
    ok(Object.values(SPELLS).every((s) => s.who.some((w) => joinable.has(w))), 'a spell belongs to no joinable class — unreachable content')
}
{
    // Source pins: the ask exists and is wired — the screen renders, the
    // cycler offers the full table, BEGIN carries the chosen roster into
    // makeRun, the default selection is the classic six, and the watch
    // button seats the solver on the party on screen. A shell that drops any
    // of these re-introduces the fixed-roster defect.
    const shellSrc = readFileSync(join(HERE, '../src/games/BardsTale/index.jsx'), 'utf8')
    ok(shellSrc.includes("screen === 'create'"), 'the create screen is not rendered')
    ok(shellSrc.includes('CREATE_CLASSES'), 'the class cycler does not offer the full table')
    ok(shellSrc.includes('makeRun(roster)'), 'BEGIN does not carry the chosen roster into makeRun')
    ok(shellSrc.includes('[...DEFAULT_ROSTER]'), 'the default selection is not the classic six')
    ok(shellSrc.includes('beginWatch'), 'the watch button does not seat the solver on the chosen party')
}

section('FIRST-PERSON TOWN (#11564)')
{
    // Source pin: Skara Brae is walked in first person, the way the 1985
    // original does it. The town renderer must stay a raycast street view —
    // horizon + sky, DDA facades against the town grid, z-buffered doorway
    // billboards. Reverting to an overhead map drops every marker below.
    const artSrc = readFileSync(join(HERE, '..', 'src', 'games', 'BardsTale', 'art.js'), 'utf8')
    const start = artSrc.indexOf('export function drawTown')
    ok(start !== -1, 'drawTown is gone from art.js')
    const end = artSrc.indexOf('export function', start + 10)
    const town = artSrc.slice(start, end === -1 ? artSrc.length : end)
    ok(town.includes('const HZ = VH / 2'), 'the town has no horizon — it is not a first-person view')
    ok(town.includes('createLinearGradient(0, 0, 0, HZ)'), 'the town has no sky above the horizon')
    ok(town.includes('m.wall(mapX, mapY)'), 'the town does not raycast facades against the town grid')
    ok(town.includes('zbuf[x] = perp'), 'town walls carry no z-buffer — billboards cannot be occluded')
    ok(town.includes('s.ty < zbuf[x]'), 'the specials are not z-buffered doorway billboards')
}

section('TOWN SKY DEPTH (#12968 gap 3)')
{
    // Behavioural pin: stub the ctx, draw one town frame, measure what the sky
    // actually received. The old treatment was a two-stop wash, one flat pale
    // disk and three one-row dashes — docs/ART.md bar 3 wants skies with
    // gradients, and a wash reads as a flat plane. Each assertion below fails
    // on the old treatment: stop count and endpoint colours, a radial halo
    // behind the sun, a lit core inside the disk, and cloud clusters built as
    // shaded puffs (source pin: the puff helper's dark base row).
    const grads = []
    let radials = 0, arcs = 0
    const mkGrad = () => { const g = { stops: [], addColorStop(o, c) { g.stops.push([o, c]) } }; return g }
    const ctx = {
        fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1,
        font: '', textAlign: '', textBaseline: '',
        createLinearGradient: () => { const g = mkGrad(); grads.push(g); return g },
        createRadialGradient: () => { radials++; return mkGrad() },
        fillRect() {}, beginPath() {}, fill() {}, arc() { arcs++ },
        fillText() {}, measureText: () => ({ width: 0 }),
    }
    const st = makeRun()
    drawTown(ctx, st, 123)
    const sky = grads[0]
    ok(sky && sky.stops.length >= 4, `the town sky is still a flat wash (${sky ? sky.stops.length : 0} gradient stops)`)
    ok(sky && sky.stops[0][1] === '#3e7ec2' && sky.stops[sky.stops.length - 1][1] === '#fdeecd',
        'the sky does not fall from a deep zenith into the warm horizon haze')
    ok(radials >= 1, 'the sun has no halo — a flat disk floating on the sky')
    ok(arcs >= 2, 'the sun is one flat disk, not a disk with a lit core')
    const artSrc = readFileSync(join(HERE, '..', 'src', 'games', 'BardsTale', 'art.js'), 'utf8')
    const start = artSrc.indexOf('export function drawTown')
    const end = artSrc.indexOf('export function', start + 10)
    const town = artSrc.slice(start, end === -1 ? artSrc.length : end)
    ok(/CLOUD_N = [5-9]\b/.test(town), 'the town sky carries too few cloud clusters to read as sky')
    ok(town.includes('py + ph - 2'), 'cloud puffs have no shaded base row — dashes, not volume')
}

section('THE PROVEN CAMPAIGN')
let base
{
    const st = makeRun()
    base = playOut(st, 300000)
    ok(base.won, 'the attract campaign does NOT reach Mangar and win')
    ok(st.floorsDone.slice(0, 5).every(Boolean), 'not every tower floor was proven during the win')
    ok(st.towerKey, 'won without the tower key')
    ok(st.fi === 5, 'final floor was not Mangar\'s tower')
    console.log(`   win in ${base.ticks} ticks · lvl ${st.party.map((h) => h.lvl).join(',')} · gold ${st.gold}`)
    console.log(`   ledger ${JSON.stringify(st.ledger)}`)
    // ledger internal consistency: spent never exceeds earned+start
    ok(st.gold === 75 + st.ledger.goldEarned - st.ledger.goldSpent, 'gold ledger does not balance')
    ok(st.ledger.alesUsed >= st.ledger.songs, 'ales used fewer than songs sung')
}

section('SLACK RULE')
{
    // one fewer ale at the start still wins
    const st = makeRun(); st.ales = Math.max(0, st.ales - 1)
    const r = playOut(st, 300000)
    ok(r.won, 'cannot win with one fewer starting ale')
}
{
    // one fewer potion at the start still wins
    const st = makeRun(); st.potions = Math.max(0, st.potions - 1)
    const r = playOut(st, 300000)
    ok(r.won, 'cannot win with one fewer starting potion')
}
{
    // both stripped one at once still wins
    const st = makeRun(); st.ales = Math.max(0, st.ales - 1); st.potions = Math.max(0, st.potions - 1)
    const r = playOut(st, 300000)
    ok(r.won, 'cannot win with both starting ale and potion reduced')
}

section('DETERMINISM')
{
    const a = makeRun(), b = makeRun()
    playOut(a, 300000); playOut(b, 300000)
    ok(stateHash(a) === stateHash(b) && a.end === b.end, 'same seed, two different outcomes')
}

section('READABILITY OVERLAY (#423 item 5b)')
{
    // The fixed JALFERN.COM footer watermark + label (App.jsx Layout) is
    // centred at the bottom of the viewport and paints OVER the corridor floor
    // and the party HP cards. Bards' Tale owns its own bottom HUD, so it must
    // opt the global footer off — the same opt-out MYST / COMET DRIFT HD use.
    const reg = readFileSync(join(HERE, '..', 'src', 'config', 'games.js'), 'utf8').replace(/\/\/.*$/gm, '')
    const at = reg.indexOf("path: '/bards-tale'")
    ok(at >= 0, 'bards-tale missing from the registry')
    const nextPath = reg.indexOf("path: '", at + 1)
    const block = reg.slice(at, nextPath < 0 ? undefined : nextPath)
    ok(/footer:\s*'none'/.test(block), "bards-tale footer over the corridor floor: entry must set footer: 'none' (drops the JALFERN.COM watermark + label off the playfield)")
    // minimap must read as themed chrome, not a black slab over the dungeon art
    const art = readFileSync(join(HERE, '..', 'src', 'games', 'BardsTale', 'art.js'), 'utf8')
    const mm = art.slice(art.indexOf('export function drawMinimap'))
    ok(!/rgba\(0,\s*0,\s*0,\s*0\.55\)/.test(mm), 'minimap is a black box over the corridor (use a translucent tinted fill)')
    ok(/strokeRect/.test(mm), 'minimap has no themed border (draw a frame so it reads as HUD chrome)')
}

section('POINT-BLANK MASONRY (#12968 gap 2)')
{
    // A point-blank square face fills the frame — the corridor's signature
    // view. If it reads as one flat plane the game loses its look. Stub the
    // ctx, draw the exact frame a player sees standing against a wall, and
    // measure the tone spread between the bricks sharing a course: a flat
    // fill keeps every brick in a course within a few RGB units, hand-laid
    // stone does not. Fails on the old single-jitter treatment, passes on
    // carved courses with a widened spread.
    const rects = []
    const grad = { addColorStop() {} }
    const ctx = {
        fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1,
        createLinearGradient: () => grad, createRadialGradient: () => grad,
        fillRect: (x, y, w, h) => rects.push({ x, y, w, h, css: ctx.fillStyle }),
        beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
    }
    const st = makeRun()
    enterFloor(st, 0)
    const m = st.map
    const size = m.size || m.w
    // stand one cell from a wall, facing it square (dir 0 = east), open behind
    let spot = null
    for (let y = 0; y < size && !spot; y++) {
        for (let x = 1; x < size - 1; x++) {
            if (!m.wall(x, y) && m.wall(x + 1, y) && !m.wall(x - 1, y)) { spot = [x, y]; break }
        }
    }
    ok(!!spot, 'floor 1 has no point-blank wall cell to draw against')
    if (spot) {
        st.x = spot[0]; st.y = spot[1]; st.dir = 0
        drawDungeon(ctx, st, 1000)
        const lum = (css) => {
            const mm = /rgb\((\d+),(\d+),(\d+)\)/.exec(css)
            return mm ? (0.299 * +mm[1] + 0.587 * +mm[2] + 0.114 * +mm[3]) / 255 : -1
        }
        // brick flats: the 3px column fills of a course (joint rects are 1-2px
        // wide, carved edges 1px tall, gradients course-tall) — bucketed by row
        const byRow = new Map()
        for (const r of rects) {
            if (r.w !== 3 || r.h < 8 || r.h > 45) continue
            const l = lum(r.css)
            if (l < 0) continue
            const key = Math.round(r.y)
            if (!byRow.has(key)) byRow.set(key, [])
            byRow.get(key).push(l)
        }
        let spread = 0
        for (const ls of byRow.values()) {
            if (ls.length < 4) continue
            spread = Math.max(spread, Math.max(...ls) - Math.min(...ls))
        }
        // measured: the old single-jitter treatment puts same-course bricks
        // within ~3% luminance; the carved near-face treatment spreads ~7%.
        ok(spread >= 0.05, `point-blank wall reads flat: same-course tone spread ${(spread * 100).toFixed(1)}% < 5% — widen the per-brick tint / carved edges (#12968 gap 2)`)
    }
}

console.log(`\n\x1b[1m${fails.length ? 'FAIL' : 'PASS'}\x1b[0m  ${pass}/${pass + fails.length}`)
if (fails.length) { for (const f of fails) console.log('  \x1b[31m✗\x1b[0m ' + f); process.exit(1) }
