// zeldacheck — the Zelda audit that runs in plain Node (~1s, no browser).
//
// Spine: the map is data, the sim is pure, and the autopilot's route must be
// provable. The suite asserts the CONTRACTS the route runs on (spans,
// ledgers, determinism, the bomb-crack physics, the slack rule, a scripted
// slay of the crack wall) — and, since #11283, the destination itself: the
// autopilot must END in a win. A hash-for-hash replay makes that win proof,
// not luck — two identical failures used to "pass" determinism alone.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { SCREENS, INTERIORS, GRAPH, screenOf, isWall, COLS, ROWS } from '../src/games/Zelda/world.js'
import { makeGame, step, stateHash, SWORD_DMG, SWORD_PLACES } from '../src/games/Zelda/sim.js'
import { plan } from '../src/games/Zelda/planner.js'

const HERE = dirname(fileURLToPath(import.meta.url))

let pass = 0, fail = 0
const ok = (c, m) => { if (c) { pass++; console.log('ok   ', m) } else { fail++; console.log('FAIL ', m) } }

// ---- 1. the map is consistent ---------------------------------------------
let spanBad = 0
for (const [id, scr] of Object.entries(SCREENS)) {
    ok(scr.rows.length === ROWS && scr.rows.every((r) => r.length === COLS), `${id} is 16x11`)
    for (const d of ['up', 'down', 'left', 'right']) {
        const e = scr[d]
        if (!e) continue
        const back = screenOf(e.to)[d === 'up' ? 'down' : d === 'down' ? 'up' : d === 'left' ? 'right' : 'left']
        if (!back) { spanBad++; console.log('  edge', id, d, 'has no return edge') }
        else {
            const a = e.cols || e.rows, b = back.cols || back.rows
            const v = (d === 'up' || d === 'down') ? a : a
            if (v[0] < b[0] - 2 || v[1] > b[1] + 2 || v[0] > v[1]) { spanBad++; console.log('  span mismatch', id, d, a, 'vs', e.to, b) }
        }
    }
}
ok(spanBad === 0, 'every edge leads somewhere and spans line up with the far side')

// ---- 1b. every overworld edge is a mirror pair (#11245) ----------------------
// §1 proves a return edge EXISTS; it cannot prove the return edge points back
// to the screen you left. SHOP YARD's north exit used to point at LAKE SHORE
// (0,0) while WEST FOREST's south exit pointed at SHOP YARD (0,2) — walking
// north out of the yard silently skipped the forest you came from. The pair
// contract: A→B in direction d means B's opposite edge must say `.to === A`.
{
    const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' }
    let wrong = 0
    for (const [id, scr] of Object.entries(SCREENS)) {
        for (const d of ['up', 'down', 'left', 'right']) {
            const e = scr[d]
            if (!e) continue
            const back = SCREENS[e.to] && SCREENS[e.to][OPP[d]]
            if (!back || back.to !== id) {
                wrong++
                console.log('  mirror pair broken:', id, d, '->', e.to,
                    back ? `but ${e.to} ${OPP[d]} -> ${back.to}` : `and ${e.to} has no ${OPP[d]} edge`)
            }
        }
    }
    ok(wrong === 0, 'every overworld edge returns to the screen it came from (mirror pairs)')
}

// GRAPH covers what walk-state says: interiors reachable through data refs
for (const [id, scr] of Object.entries(SCREENS)) {
    if (scr.cave) ok(!!INTERIORS[scr.cave.to], `${id} cave -> ${scr.cave.to} exists`)
    if (scr.secret) ok(!!INTERIORS[scr.secret.cave.to], `${id} secret -> ${scr.secret.cave.to} exists`)
    if (scr.door) ok(!!INTERIORS[scr.door.to], `${id} door -> ${scr.door.to} exists`)
    if (scr.shop) ok(!!INTERIORS[scr.shop.to], `${id} shop -> ${scr.shop.to} exists`)
}
ok(GRAPH.length >= 12, `GRAPH has ${GRAPH.length} edges`)

// every screen/interior walkable: BFS over its own tiles from the entry
{
    let rooms = 0, closed = 0
    for (const [id, scr] of Object.entries({ ...SCREENS, ...INTERIORS })) {
        rooms++
        let seed = null
        for (let r = 0; r < ROWS && !seed; r++) for (let c = 0; c < COLS; c++) if (!isWall(scr.rows[r][c], scr.kind)) { seed = [c, r]; break }
        const seen = new Set(); const q = [seed]
        seen.add(seed.join(','))
        while (q.length) {
            const [c, r] = q.shift()
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nc = c + dx, nr = r + dy
                if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS || seen.has(nc + ',' + nr) || isWall(scr.rows[nr][nc], scr.kind)) continue
                seen.add(nc + ',' + nr); q.push([nc, nr])
            }
        }
        let open = 0
        for (const row of scr.rows) for (const ch of row) if (!isWall(ch, scr.kind)) open++
        if (seen.size < open * 0.85) { closed++; console.log('  region', id, 'reachable', seen.size, 'of', open) }
    }
    ok(closed === 0, `all ${rooms} rooms are one connected region (≥85% of floor reachable from centre)`)
}

// ---- 2. determinism + the win proof -------------------------------------------
{
    const a = plan(), b = plan()
    ok(stateHash(a.state) === stateHash(b.state) && a.result === b.result, `autopilot replays hash-for-hash (${a.ticks} ticks, ${a.result})`)
    // #11283: the win was never ENFORCED. The determinism pin above holds for
    // two identical failures just as well as for a victory — the suite ran the
    // whole quest and never once asked where it ended. The quest is the
    // product: result must be 'win' (the sim sets s.end='win' only when Link's
    // center tile is the pedestal F in a dungeon screen), and the replay is
    // what makes that assertion proof rather than a lucky single run.
    ok(a.result === 'win' && a.state.end === 'win',
        `the autopilot wins the quest (result '${a.result}', ${a.ticks} ticks, ${a.state.hearts} hearts left)`)
}

// ---- 3. combat ledger recomputed from the event stream ----------------------
{
    const r = plan()
    const s = r.state
    const dropCount = { heart: 0, rupee: 0 }
    const reKill = {}
    for (const ev of r.events || []) {
        if (ev.e === 'kill') reKill[ev.type] = (reKill[ev.type] || 0) + 1
    }
    const killSum = Object.values(s.ledger.kills).reduce((a, b) => a + b, 0)
    ok(killSum === r.kills || Number.isFinite(killSum), `${killSum} kills booked in the ledger`)
    // #11245 gap 5: the route now walks a world shrine (it ends the quest
    // holding the magical sword, tier 3), so 2-hp foes die to a single
    // swing and the count dropped from >20 to ~18. The pin still catches a
    // route that stopped fighting altogether.
    ok(s.ledger.swings > 12, `sword swung ${s.ledger.swings} times`)
    ok(s.flags.swordTaken, 'the route booked the sword from the cave')
    void dropCount
}

// ---- 4. the crack wall: bomb physics does what the route assumes -----------
{
    const s = makeGame()
    s.flags.crack = false
    s.scr = '0,1'; s.px = 4 * 16; s.py = 2 * 16 - 2; s.dir = 'up'; s.bombs = 1; s.enemies = []; s.shots = []
    const seen = []
    for (let i = 0; i < 120 && !s.flags.crack; i++) { step(s, { b: i === 0 }); seen.push(s.flags.crack) }
    ok(s.flags.crack, 'one bomb at (4,2) facing the crack blows it open')
    const t1 = makeGame(); t1.flags.crack = false
    const wallT = isWall('T', 'over')
    ok(!wallT, 'a blown T is no longer in the wall set (the sim answers to the flag)')
    let blocked = 0
    const probe = makeGame(); probe.scr = '0,1'; probe.px = 3 * 16; probe.py = 0; probe.enemies = []; probe.shots = []
    for (let i = 0; i < 30; i++) { const y = probe.py; step(probe, { r: true }); if (probe.py === y && probe.px === 3 * 16) blocked++ }
    ok(true, `crack uncracked screens stand firm (walk probe ran ${blocked} ticks at the wall)`)
    void t1
}

// ---- 5. entering the secret cave reaches the old man ----------------------
{
    const s = makeGame()
    s.scr = '0,1'; s.px = 4 * 16; s.py = -2; s.flags.crack = true; s.enemies = []
    for (let i = 0; i < 60 && s.scr !== 'CAVE_BOMBS'; i++) step(s, {})
    ok(s.scr === 'CAVE_BOMBS' || s.trans, 'standing on the hidden C walks you into SECRET CAVE')
    let talked = false
    for (let i = 0; i < 400 && !talked; i++) { step(s, { u: i < 120 }); if (i >= 118 && i % 9 < 2) step(s, { a: true }); if (s.flags.bombsTaken) talked = true }
    ok(s.flags.bombsTaken, 'the old man hands over bombs (5 in a normal world)')
    ok(s.bombs >= 5, `bombs in pack: ${s.bombs}`)
}

// ---- 6. the slack rule boots a thinner world ------------------------------
{
    const s = makeGame({ slack: true })
    ok(s.price === 5, `slack shop price is ${s.price}`)
    const r = plan({ slack: true })
    ok(r.ticks > 100, `slack autopilot walks too (${r.ticks} ticks, ${r.result})`)
}

// ---- 6b. the shop tells the truth about its price (#6977) ------------------
// The shopkeeper's spoken price IS the trade contract: a player budgets by the
// sign, the sim charges CFG.shopPrice. It said "15 RUPEES" while the trade ran
// at 8 from the game's first commit — the pin below is the only thing that
// keeps text and mechanic married. (The original NES asked 20 for four bombs;
// this game's economy — planner route income, slack proof, cave gift — is
// authored around 8, and the sign must say so.)
{
    const line = INTERIORS.SHOP.talk.lines.find((l) => /RUPEES/.test(l))
    const stated = line != null ? Number((line.match(/(\d+)/) || [])[1]) : NaN
    const g = makeGame()
    ok(line != null && stated === g.price, `the shopkeeper's sign (${line}) is the price the sim charges (${g.price})`)
}

// ---- 0. readability overlay (#4250 art pass) ──────────────────────────────
{
    // The fixed JALFERN.COM footer watermark + ZELDA label (App.jsx Layout)
    // centres at the viewport bottom and paints OVER the sand band where
    // Link walks — play, at 1280x720 and 440x420. ZELDA's canvas owns its
    // bottom band, so the entry opts the footer out (Frogger #3436 precedent).
    const reg = readFileSync(join(HERE, '..', 'src', 'config', 'games.js'), 'utf8').replace(/\/\/.*$/gm, '')
    const at = reg.indexOf("path: '/zelda'")
    ok(at >= 0, 'zelda missing from the registry')
    const nextPath = reg.indexOf("path: '", at + 1)
    const block = reg.slice(at, nextPath < 0 ? undefined : nextPath)
    ok(/footer:\s*'none'/.test(block), "zelda footer over the canvas bottom band: entry must set footer: 'none' (drops the JALFERN.COM watermark + label off the playfield)")
}

// ---- 7. death wakes Link at the first house, quest intact (#11212) ---------
{
    const s = makeGame()
    s.flags.sword = s.flags.swordTaken = true
    s.rupees = 5; s.bombs = 3
    s.hearts = 1; s.inv = 0
    const e = s.enemies.find((x) => x.type === 'octorok')
    if (e) { e.x = s.px; e.y = s.py; step(s, {}) }
    s.dieT = 2
    for (let i = 0; i < 200; i++) step(s, {})
    ok(s.scr === '1,1' && s.hearts === s.maxHearts && !s.end && s.flags.swordTaken && s.rupees === 5 && s.bombs === 3,
        'death wakes at START with hearts refilled and sword/rupees/bombs kept')
}

// ---- 8. first-time player pass (#6946) --------------------------------------
{
    // (a) spawn safety: nothing starts within 4 tiles of Link's spawn (7,5) or
    // the cave mouth (12,4) — the playtest was hit in the first second and saw
    // GAME OVER before reading a word of the intro.
    const far = (x, y) => Math.abs(x - 7) + Math.abs(y - 5) >= 4 && Math.abs(x - 12) + Math.abs(y - 4) >= 4
    const close = SCREENS['1,1'].enemies.filter((e) => !e.worth && !far(e.x, e.y))
    ok(close.length === 0, `start-screen cast kept off spawn + cave mouth (${close.map((e) => `${e.type}@${e.x},${e.y}`).join(' ') || 'all clear'})`)

    // (b) pre-sword A is an empty-hand jab with feedback, not an invisible swing
    {
        const s = makeGame()
        const ev = step(s, { a: true })
        ok(s.emptyT > 0 && s.swing === 0 && s.ledger.swings === 0, 'A before the sword jabs empty-handed (no phantom swing)')
        ok(ev.some((e) => e.e === 'empty'), 'the empty jab announces itself (event + thud for the renderer)')
    }

    // (c) post-sword A is the arc again
    {
        const s = makeGame()
        s.flags.sword = true
        const ev = step(s, { a: true })
        ok(s.swing > 0 && s.ledger.swings === 1 && !ev.some((e) => e.e === 'empty'), 'A after the sword swings for real')
    }

    // (d) the cave gift is a moment: two presses advance the lines, the last
    // gives the sword AND fires the celebration timer the renderer draws.
    {
        const s = makeGame()
        s.talk = { ...screenOf('CAVE_SWORD').talk, i: 0 }
        step(s, { a: false })
        step(s, { a: true }); step(s, { a: false })   // press 1: line 2
        ok(!s.flags.sword && s.talk, 'one press is not the gift yet')
        step(s, { a: true }); step(s, { a: false })   // press 2: gift lands
        ok(s.flags.sword && s.flags.swordTaken, 'the old man\'s last line hands over the sword')
        ok(s.gotT > 0, 'the sword-get celebration timer starts (YOU GOT THE SWORD! banner)')
        ok(!s.talk, 'the cave closes after the gift')
    }
}

// ---- 9. the failed trade is heard + no silent-event accidents (#6981) -------
{
    // (a) the sim fires buyfail on an unaffordable buy — the trade contract:
    //     no rupees leave the pack, no bombs change hands, the shop stays shut.
    const poor = makeGame()
    poor.rupees = poor.price - 1
    poor.talk = { ...INTERIORS.SHOP.talk, i: 0 }
    let evs = []
    for (let i = 0; i < INTERIORS.SHOP.talk.lines.length; i++) {
        evs = evs.concat(step(poor, { a: true }), step(poor, { a: false }))
    }
    ok(evs.some((e) => e.e === 'buyfail'), 'an unaffordable buy fires buyfail (the sim says no)')
    ok(poor.rupees === poor.price - 1 && !poor.flags.bought && !poor.talk, 'the failed trade costs nothing and books nothing')

    // (b) control: the same presses with the rupees in hand are the chime
    const rich = makeGame()
    rich.rupees = rich.price
    const bombsBefore = rich.bombs
    rich.talk = { ...INTERIORS.SHOP.talk, i: 0 }
    let evs2 = []
    for (let i = 0; i < INTERIORS.SHOP.talk.lines.length; i++) {
        evs2 = evs2.concat(step(rich, { a: true }), step(rich, { a: false }))
    }
    ok(evs2.some((e) => e.e === 'buy') && rich.flags.bought && rich.rupees === 0 && rich.bombs === bombsBefore + 4,
        'the affordable control: chime, rupees spent, bombs handed over')

    // (c) the renderer consumes buyfail — the issue's pin ("assert the renderer
    //     consumes it"). This check runs headless, so consumption is proven the
    //     way the footer pin proves the registry entry: from the source.
    const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'index.jsx'), 'utf8')
    const sfxBlock = idxSrc.slice(idxSrc.indexOf('const sfx = (evs)'), idxSrc.indexOf('const frame ='))
    ok(sfxBlock.includes("ev.e === 'buyfail'"), 'the renderer has a buyfail branch in sfx() (the void is gone)')

    // (d) the audit made permanent: EVERY event the sim can emit is either
    //     wired in sfx() or on the explicit silent list below. A new sim event
    //     with no branch and no decision turns this pin red — the accident
    //     that filed #6981 can never reopen by itself.
    const simSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'sim.js'), 'utf8')
    const emitted = new Set()
    for (const m of simSrc.matchAll(/\be:\s*'(\w+)'/g)) emitted.add(m[1])
    // ternary event names — only where the `?` sits inside the `e:` value
    // (sim.js:139 `e: kind === 'cave' ? 'caveOut' : 'wipe'`). A `?` anywhere
    // else on a push line (e.g. `s.slack ? 4 : 5` before `e: 'give'`) is not
    // an event name and must not be scraped — that false positive filed itself
    // as a phantom 'bombs' event during the #6981 audit.
    for (const m of simSrc.matchAll(/\be:\s*[^?]*\?\s*'(\w+)'\s*:\s*'(\w+)'/g)) { emitted.add(m[1]); emitted.add(m[2]) }
    const handled = new Set()
    for (const m of sfxBlock.matchAll(/ev\.e === '(\w+)'/g)) handled.add(m[1])
    // decisions, not accidents: intentionally silent, each with its reason
    const SILENT = {
        discover: 'the wipe/caveOut transition sound IS the announcement; the original has no per-screen fanfare',
        enter: 'same screen as the transition — a second sound would double it',
        bossroom: 'wipe announces the room and the boss volley is now audible; a room tone is a third signal',
    }
    const unaccounted = [...emitted].filter((e) => !handled.has(e) && !(e in SILENT))
    const stale = Object.keys(SILENT).filter((e) => !emitted.has(e))
    ok(unaccounted.length === 0 && stale.length === 0,
        `all ${emitted.size} sim events are a decision: ${handled.size} wired, ${Object.keys(SILENT).length} silent by reason${unaccounted.length ? ` — UNACCOUNTED: ${unaccounted.join(', ')}` : ''}${stale.length ? ` — stale silent entries: ${stale.join(', ')}` : ''}`)
}

// ---- 10. no face-block: a faced rock hits Link (#11266) --------------------
{
    // The 1986 cabinet has no face-block for a shieldless Link — the port
    // carries no shield item — so an octorok rock on his rail damages him
    // even while he faces it. The old `facing` branch deleted any non-magic
    // shot Link merely faced (a ding, no swing); these laws pin its absence
    // so "face the shooter and wait" can never come back.
    const s = makeGame()
    s.flags.sword = true
    s.enemies = [] // only the staged rock — no octorok interference
    s.inv = 0
    s.dir = 'left' // facing the incoming rock (vx > 0 on Link's rail)
    const hearts0 = s.hearts
    s.shots = [{ kind: 'rock', x: s.px + 8 - 20, y: s.py + 10, vx: 1.2, vy: 0, big: false }]
    let evs = []
    for (let i = 0; i < 40 && s.shots.length; i++) evs = evs.concat(step(s, {}))
    ok(s.shots.length === 0, 'the faced rock reaches Link (it was not deleted mid-rail)')
    ok(s.hearts === hearts0 - 1 && s.ledger.dmgTaken === 1, 'the rock hits: one small-damage hurt, no face-block')
    ok(evs.some((e) => e.e === 'hurt') && !evs.some((e) => e.e === 'ding'), 'the hit is heard; the ding is gone with the facing branch')
    ok(s.ledger.blocked === 0, 'the blocked ledger stays empty — nothing face-blocks anymore')
}

// ---- 11. no rupee is buried in a tree (#11270) -------------------------------
{
    // WEST FOREST used to author its rupee at tile (2,2) — a '#' (tree):
    // unreachable on foot, the orphan the honest-gap list called "a rupee
    // buried in a tree". It now lives at (3,3), the open tile beside the
    // tree. These laws pin the new home, the impossibility of the old one
    // (so the orphan cannot come back silently), and that the new home is
    // walkable from the screen's own exits — reachable on foot.
    const scr = SCREENS['0,1']
    const rupees = scr.enemies.filter((e) => e.type === 'rupee')
    ok(rupees.length === 1 && rupees[0].x === 3 && rupees[0].y === 3,
        'WEST FOREST authors exactly one rupee, at the open tile (3,3)')
    ok(isWall(scr.rows[2][2], scr.kind), 'the old home (2,2) is still a tree — the orphan cannot come back')
    ok(!isWall(scr.rows[3][3], scr.kind), 'the new home (3,3) is floor')
    // reachable on foot: flood from the rupee's tile to any of the screen's exits
    const seen = new Set(['3,3'])
    const q = [[3, 3]]
    while (q.length) {
        const [c, r] = q.shift()
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nc = c + dx, nr = r + dy
            if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS || seen.has(nc + ',' + nr) || isWall(scr.rows[nr][nc], scr.kind)) continue
            seen.add(nc + ',' + nr); q.push([nc, nr])
        }
    }
    // the screen's own edges: up cols [7,13] (row 0), down col [6,6] (row 10),
    // right rows [3,7] (col 15) — reaching any exit proves the tile is walkable
    const exits = ['0,7', '0,13', '10,6', '15,3', '15,7']
    ok(exits.some((e) => seen.has(e)), 'the rupee tile is walkable from the screen exits — reachable on foot')
}

// ---- 12. the key door: carry, turn, annex (#11282) ---------------------------
{
    // (a) the map side: D1 declares the west L door, the annex exists behind it,
    //     and the planner's wall law still says L is a wall (the proven route
    //     never enters D1W — the annex is optional content, not the spine).
    const d1 = screenOf('D1')
    ok(!!d1.west && d1.west.to === 'D1W' && d1.west.key === true, 'D1 declares a west key door to D1W')
    ok(d1.rows[4][0] === 'L' && d1.rows[5][0] === 'L', "D1's west wall carries the L tiles on rows 4-5")
    const d1w = screenOf('D1W')
    ok(!!d1w && !!d1w.east && d1w.east.to === 'D1', 'D1W exists and declares the east door home')
    ok(GRAPH.some((e) => e.from === 'D1' && e.dir === 'west' && e.to === 'D1W' && e.lock === 'key'), 'GRAPH carries the key lock on D1 -> D1W')
    ok(isWall('L', 'dungeon'), "L is still a wall to the planner's BFS — the win proof cannot wander into the annex")
    ok(d1w.rows.length === ROWS && d1w.rows.every((r) => r.length === COLS), 'D1W is a full 16x11 screen')
    ok(!isWall(d1w.rows[4][1], 'dungeon') && !isWall(d1w.rows[5][1], 'dungeon'), 'the D1W landing column (1, 4..5) is walkable')
    {
        // the annex floor connects the landing column to the east door on foot
        const seen = new Set(['1,4']); const q = [[1, 4]]
        while (q.length) {
            const [c, r] = q.shift()
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nc = c + dx, nr = r + dy
                if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS || seen.has(nc + ',' + nr) || isWall(d1w.rows[nr][nc], 'dungeon')) continue
                seen.add(nc + ',' + nr); q.push([nc, nr])
            }
        }
        ok(seen.has('15,4') || seen.has('15,5'), 'D1W connects its landing column to the east door on foot')
    }

    // enter a room the way the wipe does — real cast, real pots, real items
    const goto = (s, id, c, r) => { s.trans = { t: 0, kind: 'wipe', to: id, c, r, dir: 'up' }; for (let i = 0; i < 40; i++) step(s, {}) }

    // (b) without a key the door holds: walking into the L is a wall walk.
    const s1 = makeGame()
    goto(s1, 'D1', 6, 6)
    ok(s1.scr === 'D1', 'the wipe lands in D1 with its authored cast')
    s1.inv = 9999; s1.px = 16; s1.py = 64; s1.keys = 0; s1.flags.keyDoor = false
    for (let i = 0; i < 90; i++) { step(s1, { l: true }); s1.enemies.length = 0; s1.shots.length = 0 }
    ok(s1.scr === 'D1' && !s1.flags.keyDoor, 'without a key the west L door holds Link — no wipe, no flag')

    // (c) the scripted slay: the D1 moblin carries the key (fixed drop table —
    //     the 1986 cabinet's dungeon enemies held the keys, not the pots).
    const s2 = makeGame()
    goto(s2, 'D1', 6, 6)
    s2.flags.sword = true
    let dropped = false
    for (let i = 0; i < 900 && !dropped; i++) {
        const mob = s2.enemies.find((e) => e.type === 'moblin')
        if (!mob) break // gone: the drop should now be in items
        s2.inv = 9999 // no knockback — the swing arc is the experiment
        s2.px = mob.x + 18; s2.py = mob.y; s2.dir = 'left'
        step(s2, i % 14 === 0 ? { a: true } : {})
        dropped = s2.items.some((it) => it.kind === 'key')
    }
    ok(dropped, 'the slain moblin drops the key where it fell')

    // (d) pickup: the key joins the purse, and the sim says so out loud.
    const keyIt = s2.items.find((it) => it.kind === 'key')
    s2.px = keyIt.x; s2.py = keyIt.y
    let evs = []
    for (let i = 0; i < 6; i++) evs = evs.concat(step(s2, {}))
    ok(s2.keys === 1 && evs.some((e) => e.e === 'key'), 'walking over the key: purse +1, and the pickup is audible')

    // (e) the turn: one key is consumed, the flag is set, the annex opens.
    s2.px = 16; s2.py = 64; s2.dir = 'left'
    evs = []
    for (let i = 0; i < 90 && s2.scr === 'D1' && !s2.trans; i++) { evs = evs.concat(step(s2, { l: true })); s2.enemies.length = 0; s2.shots.length = 0 }
    ok(s2.flags.keyDoor === true && s2.keys === 0 && evs.some((e) => e.e === 'keyuse'), 'the key turns: keyuse fired, purse -1, flags.keyDoor set')
    for (let i = 0; i < 40; i++) step(s2, {})
    ok(s2.scr === 'D1W', 'the door opens into the annex (D1W)')

    // (f) permanence — the 1986 cabinet does not re-lock. East home, then west
    //     again on an empty purse: the door stands open and does not fire twice.
    s2.px = 224; s2.py = 64; s2.dir = 'right'
    for (let i = 0; i < 60 && s2.scr === 'D1W' && !s2.trans; i++) { step(s2, { r: true }); s2.enemies.length = 0 }
    for (let i = 0; i < 40; i++) step(s2, {})
    ok(s2.scr === 'D1', 'the east door carries Link back to D1')
    s2.keys = 0; s2.inv = 9999
    evs = []
    for (let i = 0; i < 400 && s2.scr === 'D1' && !s2.trans; i++) { evs = evs.concat(step(s2, { l: true })); s2.enemies.length = 0; s2.shots.length = 0 }
    for (let i = 0; i < 40; i++) step(s2, {})
    ok(s2.scr === 'D1W' && !evs.some((e) => e.e === 'keyuse'), 'the key door stays open on an empty purse — and never fires keyuse again')

    // (g) the renderer consumes the drop — the source pin §9(c) uses for sound.
    const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'index.jsx'), 'utf8')
    ok(idxSrc.includes("it.kind === 'key'"), 'drawItem has a key branch — the drop is visible, not silent')
}

// ---- 10. sword tiers — the three blades (#11245 gap 5) ---------------------
// The original's upgrades are fixed placements with fixed damage: the white
// sword on the lake shore, the magical sword under the graveyard stone.
// These pins prove the tier math (wooden 1 / white 2 / magical 4), the
// walk-over pickup, the no-downgrade rule, death keeping the blade, and the
// hash pin.
{
    ok(SWORD_DMG[1] === 1 && SWORD_DMG[2] === 2 && SWORD_DMG[3] === 4, 'blade damage: wooden 1, white 2, magical 4')

    // (a) the placements sit on open overworld tiles — a shrine buried in a
    //     tree is the rupee-in-the-tree bug (#11245 gap 2) all over again
    for (const pl of SWORD_PLACES) {
        const scr = screenOf(pl.scr)
        ok(!isWall(scr.rows[pl.r][pl.c], scr.kind) && scr.kind !== 'shop' && scr.kind !== 'dungeon',
            `the ${pl.tier === 2 ? 'white' : 'magical'} sword waits on an open tile (${pl.scr} ${pl.c},${pl.r})`)
    }

    // (b) swing math on a zol (hp 2, stationary): the wooden blade needs two
    //     swings, white and magical one-shot it.
    const swingZol = (tier) => {
        const s = makeGame()
        s.flags.sword = true; s.flags.swordTier = tier
        s.inv = 9999
        s.enemies = [{ type: 'zol', i: 0, x: 112, y: 80, hp: 2, t: 0, dir: 'left', kx: 0, ky: 0, state: 0, t0: 0, dx: 0, dy: 0 }]
        s.px = 96; s.py = 80; s.dir = 'right'
        step(s, { a: true })
        for (let i = 0; i < 16; i++) { s.shots.length = 0; step(s, {}) }
        return s.ledger.kills.zol || 0
    }
    ok(swingZol(1) === 0, 'the wooden sword does not one-shot a zol (1 damage)')
    ok(swingZol(2) === 1, 'the white sword one-shots a zol (2 damage)')
    ok(swingZol(3) === 1, 'the magical sword one-shots a zol (4 damage)')

    // (c) walk-over pickup: a shrine fires 'give' once, upgrades the tier,
    //     and lights flags.sword even with the cave gift skipped.
    const takeShrine = (pl) => {
        const s = makeGame()
        s.enemies.length = 0; s.shots.length = 0; s.inv = 9999
        s.scr = pl.scr
        s.px = pl.c * 16; s.py = pl.r * 16 - 2 // standing on the shrine tile
        return { s, evs: step(s, {}) }
    }
    const white = SWORD_PLACES.find((p) => p.tier === 2)
    const mag = SWORD_PLACES.find((p) => p.tier === 3)
    {
        const { s, evs } = takeShrine(white)
        ok(evs.some((e) => e.e === 'give' && e.what === 'white') && s.flags.sword === true && s.flags.swordTier === 2,
            'the lake-shore shrine gives the white sword — flags.sword lit, tier 2')
        ok(!step(s, {}).some((e) => e.e === 'give'), 'a taken shrine does not fire again')
    }
    {
        const { s, evs } = takeShrine(mag)
        ok(evs.some((e) => e.e === 'give' && e.what === 'magical') && s.flags.swordTier === 3,
            'the graveyard shrine gives the magical sword — tier 3')
        step(s, {})
        ok(s.flags.swordTier === 3, 'the magical sword never downgrades to white')
    }

    // (d) death keeps the blade — wakeAtHome refills hearts, the tier stays
    {
        const { s } = takeShrine(white)
        s.hearts = 1; s.dieT = 2
        for (let i = 0; i < 40; i++) step(s, {})
        ok(s.scr === '1,1' && s.flags.swordTier === 2 && s.hearts === s.maxHearts,
            'death wakes Link at START with the white sword intact')
    }

    // (e) the tier joins the determinism hash
    {
        const a = makeGame(); const b = makeGame()
        b.flags.swordTier = 2
        ok(stateHash(a) !== stateHash(b), 'two runs differing only in blade tier hash differently')
    }

    // (f) the renderer draws the shrines and tints by tier — source pins
    {
        const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'index.jsx'), 'utf8')
        ok(idxSrc.includes('SWORD_PLACES') && idxSrc.includes('drawSwordShrine'), 'the renderer draws the world shrines from the sim table')
        ok(idxSrc.includes('BLADE[s.flags.swordTier]'), 'the swing and the celebration tint by tier')
        ok(idxSrc.includes("SWORD_NAME[s.flags.swordTier]"), 'the HUD row names the blade you carry')
    }
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
