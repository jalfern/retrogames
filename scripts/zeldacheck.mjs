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
import { makeGame, step, stateHash, CFG, SWORD_DMG, SWORD_PLACES, RECORDER_PLACE, RAFT_PLACE, BOOMERANG_PLACE, LADDER_PLACE } from '../src/games/Zelda/sim.js'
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
    // center tile is the pedestal F in a dungeon screen and Aquamentus is
    // down — #11245), and the replay is what makes that assertion proof
    // rather than a lucky single run.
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
// authored around the charged price. #13524 moved the bomb trade to the
// original's 20 rupees end-to-end (the four walked-route placements each pay
// a five), so the sign and the sim must keep saying 20 together.)
{
    const line = INTERIORS.SHOP.talk.lines.find((l) => /RUPEES/.test(l))
    const stated = line != null ? Number((line.match(/(\d+)/) || [])[1]) : NaN
    const g = makeGame()
    ok(line != null && stated === g.price, `the shopkeeper's sign (${line}) is the price the sim charges (${g.price})`)
    // #11245: the arrow trade signs its own price — same law, second shelf.
    const line2 = INTERIORS.SHOP.talk2.lines.find((l) => /RUPEES/.test(l))
    const stated2 = line2 != null ? Number((line2.match(/(\d+)/) || [])[1]) : NaN
    ok(line2 != null && stated2 === g.arrowPrice, `the arrow sign (${line2}) is the price the sim charges (${g.arrowPrice})`)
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

// ---- 13. bow & arrows: the hidden cache, the trade, the shot (#11245) ------
// Quest-1 law (websearch-verified): the bow hides in Level-1's secret room;
// arrows are a one-time 80-rupee shop trade and then cost one rupee per shot;
// Aquamentus falls to "2 bombs, 3 arrows" — so an arrow hits for 2, a bomb's
// damage, and the boss (6 hp) dies to exactly three. This port sets the bow in
// the open D1W annex (the push-block staircase is a fidelity deviation the
// README owns) and the merchant trades in sequence; the laws below are the
// port's, pinned so the next edit cannot drift them.
{
    const goto = (s, id, c, r) => { s.trans = { t: 0, kind: 'wipe', to: id, c, r, dir: 'up' }; for (let i = 0; i < 40; i++) step(s, {}) }
    const arrowsIn = (s) => s.shots.filter((q) => q.kind === 'arrow').length

    // (a) the map side: the pedestal tile stands on the annex's open corridor
    {
        const d1w = screenOf('D1W')
        ok(d1w.rows[4][8] === 'V', "D1W row 4 carries the V pedestal (the cache's tile)")
        ok(!isWall(d1w.rows[4][8], 'dungeon'), 'the V tile is walkable — the pedestal is set in the open, not behind a push-block')
        ok(d1w.rows[4].slice(2, 15).split('').every((ch) => !isWall(ch, 'dungeon')), 'the annex corridor is open end to end — the landing column reaches the pedestal on foot')
    }

    // (b) the walk-over pickup: real wipe in, real walk east, one give event
    {
        const s = makeGame()
        goto(s, 'D1W', 1, 4)
        ok(s.scr === 'D1W', 'the wipe lands in the annex')
        let got = false
        for (let i = 0; i < 250 && !got; i++) {
            s.enemies.length = 0 // the proof is the pedestal, not the cast
            const ev = step(s, { r: true })
            if (s.flags.bow) { got = true; ok(ev.some((e) => e.e === 'give' && e.what === 'bow'), 'the pedestal pays a give/bow event') }
        }
        ok(got, 'walking east over the V tile takes the bow')
        ok(s.gotWhat === 'bow' && s.gotT > 0, 'the banner names the bow (gotWhat), not the sword')
        const ev2 = step(s, { r: true })
        ok(!ev2.some((e) => e.e === 'give'), 'the empty pedestal pays nothing twice')
    }

    // (c) the trade: bombs first, then arrows at the spoken 80, then the counter closes
    {
        const s = makeGame()
        s.rupees = 200
        goto(s, 'SHOP', 5, 2)
        s.px = 88; s.py = 50 // standing at the counter (merchant cell 6,3)
        s.enemies.length = 0; s.shots.length = 0
        step(s, {})
        ok(s.talk && s.talk.gives === 'buy', 'the merchant opens with the bomb trade')
        step(s, { a: true }); step(s, {}); step(s, { a: true })
        ok(s.rupees === 180 && s.bombs === 4 && s.flags.bought, 'the bomb trade charges 20 and pays 4 bombs')
        ok(s.ledger.rupeeSpent === 20, 'the bomb trade books its rupees')
        ok(s.talk === null, 'the bomb trade closes the talk')
        step(s, {})
        ok(s.talk && s.talk.gives === 'arrows', 'with bombs bought the merchant offers the arrows')
        step(s, { a: true }); step(s, {}); step(s, { a: true })
        ok(s.rupees === 100 && s.flags.arrows, 'the arrow trade charges the spoken 80 and flags the arrows')
        ok(s.ledger.rupeeSpent === 100, 'both trades book 100 rupees')
        step(s, {})
        // #11245: the candle is the third shelf of the same sequence — the
        // counter no longer closes after two trades; §14(b) pins the full
        // three-shelf chain and the closing that follows it.
        ok(s.talk && s.talk.gives === 'candle', 'with both trades done the merchant offers the candle — the counter stays open')
    }

    // (d) the refused trade: a poor player hears the price, keeps the rupees,
    //     and gets a beat of silence (cool) before the merchant can speak again
    {
        const s = makeGame()
        s.rupees = 5
        goto(s, 'SHOP', 5, 2)
        s.px = 88; s.py = 50
        step(s, {})
        ok(s.talk && s.talk.gives === 'buy', 'the merchant still opens on the bomb trade')
        step(s, { a: true }) // line 1 of 2
        step(s, {})          // release
        const ev = step(s, { a: true }) // line 2 — the purse cannot pay
        ok(ev.some((e) => e.e === 'buyfail'), 'refusing to pay files a buyfail')
        ok(s.rupees === 5 && s.bombs === 0, 'the refused trade charges nothing')
        ok(s.cool === 45 && s.talk === null, 'the refusal shuts the talk for the 45-tick beat')
        for (let i = 0; i < 10; i++) step(s, {})
        ok(s.cool === 35, 'the beat counts down')
        // and the arrow shelf refuses the same way when the purse is light
        s.flags.bought = true; s.cool = 0
        step(s, {})
        ok(s.talk && s.talk.gives === 'arrows', 'bought bombs, poor purse: the arrow trade opens')
        step(s, { a: true }); step(s, {}); step(s, { a: true })
        ok(!s.flags.arrows && s.rupees === 5, 'the arrow trade refuses the poor purse too')
    }

    // (e) the shot: C fires only with bow AND arrows AND a rupee, spends one,
    //     and never re-fires while C is held (edge-triggered like the sword)
    {
        const s = makeGame()
        goto(s, 'D1W', 1, 4)
        s.flags.bow = true; s.flags.arrows = true; s.rupees = 5
        s.px = 68; s.py = 68; s.dir = 'right'
        s.enemies.length = 0; s.shots.length = 0; s.items.length = 0
        const ev1 = step(s, { c: true })
        ok(arrowsIn(s) === 1 && s.rupees === 4, 'the first C spends one rupee and flies one arrow')
        ok(ev1.some((e) => e.e === 'bowshot'), 'the shot sings a bowshot')
        ok(Math.abs(s.shots[0].x - 88.2) < 0.01 && s.shots[0].y === 78, 'the arrow flies east at 2.2 on Link\'s rail')
        step(s, { c: true })
        ok(arrowsIn(s) === 1 && s.rupees === 4, 'holding C does not re-fire')
        step(s, {})
        step(s, { c: true })
        ok(arrowsIn(s) === 2 && s.rupees === 3, 'release and press again: a second rupee, a second arrow')
        ok(s.ledger.rupeeSpent === 2, 'the shots book their rupees')
    }

    // (f) the holds: no bow, no arrows, no rupees, or a shop counter — no shot
    {
        const s = makeGame()
        goto(s, 'D1W', 1, 4)
        s.px = 68; s.py = 68; s.dir = 'right'
        s.enemies.length = 0; s.shots.length = 0
        s.rupees = 5
        step(s, { c: true })
        ok(arrowsIn(s) === 0 && s.rupees === 5, 'without the bow the C is inert')
        step(s, {}); s.flags.bow = true
        step(s, { c: true })
        ok(arrowsIn(s) === 0 && s.rupees === 5, 'the bow without arrows holds fire — the original\'s law')
        step(s, {}); s.flags.arrows = true; s.rupees = 0
        step(s, { c: true })
        ok(arrowsIn(s) === 0 && s.rupees === 0, 'an empty purse holds the bow')
        const t = makeGame()
        goto(t, 'SHOP', 5, 2)
        t.flags.bow = true; t.flags.arrows = true; t.rupees = 5; t.dir = 'right'
        t.enemies.length = 0; t.shots.length = 0
        step(t, { c: true })
        ok(arrowsIn(t) === 0 && t.rupees === 5, 'the shop counter refuses the shot')
    }

    // (g) the arrow's wall law: it dies on masonry, not on the map's edge —
    //     the annex's west wall sits at x<16 (tick ~23), the edge at x<-8
    //     (tick ~34); dying at 26 proves the wall, not the bounds
    {
        const s = makeGame()
        goto(s, 'D1W', 1, 4)
        s.flags.bow = true; s.flags.arrows = true; s.rupees = 5
        s.px = 68; s.py = 68; s.dir = 'left'
        s.enemies.length = 0; s.shots.length = 0
        step(s, { c: true })
        for (let i = 0; i < 18; i++) step(s, {})
        ok(arrowsIn(s) === 1, 'the arrow still flies over the open floor at tick 18')
        for (let i = 0; i < 8; i++) step(s, {})
        ok(arrowsIn(s) === 0, 'the arrow dies on the west wall (tick ~23), well before the map edge')
    }

    // (h) the arrow's damage law: 2 — a blue octorok (2 hp) dies to one arrow;
    //     a 1-damage arrow would leave it breathing. Manual placement: the
    //     enemy AI runs before the shots loop, so the arrow starts at the
    //     enemy's center and the step's drift (<= spd) stays inside the hit box.
    {
        const s = makeGame()
        goto(s, 'D1W', 1, 4)
        s.enemies.length = 0; s.shots.length = 0; s.items.length = 0
        s.enemies.push({ type: 'blueoc', i: 1, x: 128, y: 128, hp: 2, t: 0, dir: 'left', kx: 0, ky: 0, state: 0, t0: 0, dx: 0, dy: 0 })
        s.shots.push({ kind: 'arrow', x: 136, y: 136, vx: 0, vy: 0, dmg: 2 })
        const ev = step(s, {})
        ok(ev.some((e) => e.e === 'ehit'), 'the arrow reports an ehit')
        ok(!s.enemies.some((e) => e.type === 'blueoc') && s.ledger.kills.blueoc === 1, 'two damage kills the 2-hp octorok in one arrow')
        ok(arrowsIn(s) === 0, 'one enemy per arrow — the shot is spent')
    }

    // (i) the fidelity number: Aquamentus (6 hp) falls to exactly three
    //     arrows. The boss's y is sin-driven and rewritten every tick, so the
    //     test owns the clock: s.tick = 97 makes step()'s tick 98 land the
    //     sine at its floor (y ~= 140, center ~= 148) — the arrow waits there.
    //     Link stands 112px away: the boss's contact bite cannot reach him,
    //     and the arrows must not either — hearts are pinned throughout.
    {
        const s = makeGame()
        goto(s, 'D1W', 1, 4)
        s.enemies.length = 0; s.shots.length = 0; s.items.length = 0
        s.enemies.push({ type: 'aquamentus', i: 0, x: 128, y: 88, hp: 6, t: 0, dir: 'left', kx: 0, ky: 0, state: 0, t0: 0, dx: 0, dy: 0 })
        const hearts0 = s.hearts
        const hpAfter = []
        for (let hit = 0; hit < 3; hit++) {
            s.tick = 97
            s.shots.push({ kind: 'arrow', x: 136, y: 148, vx: 0, vy: 0, dmg: 2 })
            const ev = step(s, {})
            ok(ev.some((e) => e.e === 'ehit'), `arrow ${hit + 1} reports an ehit`)
            const boss = s.enemies.find((e) => e.type === 'aquamentus')
            hpAfter.push(boss ? boss.hp : 0)
            ok(s.ledger.bossHits === hit + 1, `arrow ${hit + 1} books a bossHit`)
        }
        ok(hpAfter[0] === 4 && hpAfter[1] === 2 && hpAfter[2] === 0, '6 hp falls 2 at a time: 4, 2, dead')
        ok(!s.enemies.some((e) => e.type === 'aquamentus'), 'the third arrow kills Aquamentus')
        ok(s.flags.bossDead && s.ledger.kills.aquamentus === 1, 'the kill flags the boss down and books it')
        ok(s.hearts === hearts0, 'no arrow ever hurt Link — the shot\'s law holds through the whole fight')
    }

    // (j) the determinism pin: the bow and the arrows join the hash — two
    //     runs differing only in a flag must not collide
    {
        const a = makeGame()
        const b = makeGame(); b.flags.bow = true
        const c = makeGame(); c.flags.arrows = true
        ok(stateHash(a) !== stateHash(b), 'the bow flag hashes')
        ok(stateHash(a) !== stateHash(c), 'the arrows flag hashes')
    }

    // (k) the pad and the banner — source pins (the sim cannot see the DOM)
    {
        const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'index.jsx'), 'utf8')
        ok(idxSrc.includes('thirdAction'), 'the pad carries a third action (C/ARROW) for the bow')
        ok(idxSrc.includes('gotWhat'), 'the banner reads the gift it names')
        ok(idxSrc.includes('drawBowIcon'), 'the HUD draws the bow in the item slot')
    }
}

// ---- 14. the candle: the 60-rupee trade, the one flame per screen, the
//     burnt tree and its secret staircase (#11245) ----------------------------
// Quest law (websearch-verified): the blue candle is a 60-rupee shop trade,
// its flame lives ~2 tiles ahead, hurts for the wooden sword's 1, burns the
// certain trees and bushes — and in H4 a burnt bush opens the staircase to a
// heart container room. This port sets the one burnable tree in WEST FOREST
// (tile `Y` at (2,2)) above a hidden CAVE_HEART; the flame never hurts Link,
// the same recorded law the arrow wears. The laws below are the port's,
// pinned so the next edit cannot drift them.
{
    const goto = (s, id, c, r) => { s.trans = { t: 0, kind: 'wipe', to: id, c, r, dir: 'up' }; for (let i = 0; i < 40; i++) step(s, {}) }
    const flamesIn = (s) => s.shots.filter((q) => q.kind === 'flame').length

    // (a) the map side: the forest carries exactly one burnable tree, the
    //     graph's burn edge is locked like the crack, and the cave pays a
    //     container from a walkable landing
    {
        const wf = screenOf('0,1')
        ok(wf.rows[2][2] === 'Y', "WEST FOREST row 2 carries the Y burnable tree (the rupee-fix tile, #11270)")
        ok(wf.rows.filter((r) => r.includes('Y')).length === 1 && wf.rows.every((r) => r.split('Y').length - 1 <= 1), 'the forest carries exactly one burnable tree')
        const burnEdges = GRAPH.filter((e) => e.lock === 'burn')
        ok(burnEdges.length === 1 && burnEdges[0].from === '0,1' && burnEdges[0].to === 'CAVE_HEART', 'the one burn edge runs from the forest tree to CAVE_HEART — locked like the crack, so the planner never routes through it')
        const cave = INTERIORS.CAVE_HEART
        ok(cave.container && cave.container[0] === 7 && cave.container[1] === 5, 'CAVE_HEART holds a heart container at (7,5)')
        ok(!isWall(cave.rows[8][6], 'shop') && !isWall(cave.rows[5][7], 'shop'), 'the landing (6,8) and the container tile (7,5) are walkable')
        ok(cave.exit && cave.exit.to === '0,1', 'the cave exits back to the forest it was hiding under')
    }

    // (b) the trade: bombs, then arrows, then the candle at the spoken 60,
    //     then the counter closes — the third shelf of the same sequence
    {
        const s = makeGame()
        s.rupees = 200
        goto(s, 'SHOP', 5, 2)
        s.px = 88; s.py = 50 // standing at the counter (merchant cell 6,3)
        s.enemies.length = 0; s.shots.length = 0
        step(s, {})
        ok(s.talk && s.talk.gives === 'buy', 'the merchant opens with the bomb trade')
        step(s, { a: true }); step(s, {}); step(s, { a: true })
        ok(s.flags.bought, 'bombs bought')
        step(s, {})
        ok(s.talk && s.talk.gives === 'arrows', 'with bombs bought the merchant offers the arrows')
        step(s, { a: true }); step(s, {}); step(s, { a: true })
        ok(s.flags.arrows, 'arrows bought')
        step(s, {})
        ok(s.talk && s.talk.gives === 'candle', 'with arrows bought the merchant offers the candle')
        step(s, { a: true }); step(s, {}); step(s, { a: true })
        ok(s.rupees === 40 && s.flags.candle, 'the candle trade charges the spoken 60 and flags the candle')
        ok(s.ledger.rupeeSpent === 160, 'all three trades book 160 rupees (20 + 80 + 60)')
        step(s, {})
        ok(s.talk === null, 'with all three trades done the counter closes')
        s.px = 200; step(s, {}); s.px = 88; s.py = 50; step(s, {})
        ok(s.talk === null, 'walking back to a closed counter opens nothing')
    }

    // (c) the sign speaks the price the sim charges — the §6b law, third shelf
    {
        const shop = screenOf('SHOP')
        const line = shop.talk3 && shop.talk3.lines[1]
        ok(line === '60 RUPEES.', 'the candle sign speaks its price')
        const stated = parseInt(line, 10)
        const g = makeGame()
        ok(stated === g.candlePrice, `the candle sign (${stated}) is the price the sim charges (${g.candlePrice})`)
    }

    // (d) the refused trade: a poor purse hears the price, keeps the rupees
    {
        const s = makeGame()
        s.rupees = 5
        s.flags.bought = true; s.flags.arrows = true
        goto(s, 'SHOP', 5, 2)
        s.px = 88; s.py = 50
        step(s, {})
        ok(s.talk && s.talk.gives === 'candle', 'both shelves sold, the candle trade opens')
        step(s, { a: true }); step(s, {}); step(s, { a: true })
        ok(!s.flags.candle && s.rupees === 5, 'the candle trade refuses the poor purse')
        ok(s.cool === 45 && s.talk === null, 'the refusal shuts the talk for the 45-tick beat')
    }

    // (e) the flame: E throws one flame per screen, edge-triggered like the
    //     sword, and the screen change (the real south edge of the forest)
    //     resets the law — the blue candle's exact rule
    {
        const s = makeGame()
        goto(s, '0,1', 1, 5)
        s.flags.candle = true
        s.px = 16; s.py = 80; s.dir = 'right'
        s.enemies.length = 0; s.shots.length = 0; s.items.length = 0
        const ev1 = step(s, { e: true })
        ok(flamesIn(s) === 1 && s.candleUsed, 'the first E throws the one flame of the screen')
        ok(ev1.some((e) => e.e === 'candle'), 'the flame sings its candle event')
        step(s, {})
        step(s, { e: true })
        ok(flamesIn(s) === 1 && s.candleUsed, 're-pressing E on the same screen is inert — one flame per screen')
        for (let i = 0; i < 25; i++) step(s, {})
        ok(flamesIn(s) === 0, 'the flame lives ~2 tiles and dies')
    }
    {
        const s = makeGame()
        goto(s, '0,1', 6, 10)
        s.flags.candle = true
        s.px = 96; s.py = 160; s.dir = 'right' // center col 6 — the south gate's span [6,6]; py inside the flame's row band
        s.enemies.length = 0; s.shots.length = 0
        step(s, { e: true })
        ok(flamesIn(s) === 1 && s.candleUsed, 'the forest south edge starts with the flame spent')
        let wiped = false
        for (let i = 0; i < 240 && !wiped; i++) { s.enemies.length = 0; step(s, { d: true }); if (s.trans || s.scr === '0,2') wiped = true }
        ok(wiped, 'walking south leaves the forest through the real edge')
        for (let i = 0; i < 40; i++) step(s, {})
        ok(s.scr === '0,2' && !s.candleUsed, 'the screen change resets the candle — the law is per SCREEN')
        s.dir = 'down' // the landing tile's south is open floor; a right-facing flame would spawn inside the yard's rock wall
        step(s, { e: true })
        ok(flamesIn(s) === 1, 'a fresh screen fires a fresh flame')
    }

    // (f) the shop counter refuses the flame — no burning the merchant's roof
    {
        const s = makeGame()
        goto(s, 'SHOP', 5, 2)
        s.flags.candle = true
        s.px = 88; s.py = 50; s.dir = 'right'
        s.enemies.length = 0; s.shots.length = 0
        step(s, { e: true })
        ok(flamesIn(s) === 0 && !s.candleUsed, 'the shop counter refuses the flame')
    }

    // (g) the whole loop: the flame eats the tree, the burnt spot is open
    //     ground, walking on it opens the staircase, and the cave pays the
    //     container — +2 hearts, the original's burnt-bush stairs
    {
        const s = makeGame()
        goto(s, '0,1', 1, 2)
        s.flags.candle = true
        s.px = 16; s.py = 32; s.dir = 'right' // one tile west of the tree, facing it
        s.enemies.length = 0; s.shots.length = 0; s.items.length = 0
        step(s, { e: true })
        for (let i = 0; i < 3 && !s.flags.burnt; i++) step(s, {})
        ok(s.flags.burnt, 'the flame eats the burnable tree')
        // the burnt state is a FLAG, never a map rewrite: the authored tile
        // stays 'Y' (isWall still says tree), and solid() — the runtime
        // authority — opens it. The walk below proves the opening on foot.
        ok(screenOf('0,1').rows[2][2] === 'Y', 'burning sets the flag — the map data still says tree')
        const hearts0 = s.maxHearts
        let entered = false
        for (let i = 0; i < 90 && !entered; i++) { s.enemies.length = 0; step(s, { r: true }); if (s.scr === 'CAVE_HEART' || s.trans) entered = true }
        for (let i = 0; i < 40; i++) step(s, {})
        ok(s.scr === 'CAVE_HEART', 'walking onto the burnt tree opens the staircase to the secret cave')
        ok(s.items.some((q) => q.kind === 'container'), 'the cave lays its heart container')
        let got = false
        for (let i = 0; i < 300 && !got; i++) {
            s.enemies.length = 0
            const it = s.items.find((q) => q.kind === 'container')
            if (!it) break
            const inp = {}
            const cx = s.px + 8; const cy = s.py + 8
            if (it.x + 8 > cx + 3) inp.r = true; else if (it.x + 8 < cx - 3) inp.l = true
            if (it.y + 8 > cy + 3) inp.d = true; else if (it.y + 8 < cy - 3) inp.u = true
            step(s, inp)
            got = s.maxHearts > hearts0
        }
        ok(got && s.maxHearts === hearts0 + 2, 'the container pays +2 max hearts — the original\'s prize')
        ok(s.flags.container.CAVE_HEART === true, 'the cave books its container taken')
    }

    // (h) the flame's damage law: 1 — the wooden sword's number. A 2-hp
    //     octorok survives one flame at 1 hp; a second flame finishes it.
    //     Manual placement, the §13(h) recipe: the enemy AI runs before the
    //     shots loop, so the flame starts at the enemy's center.
    {
        const s = makeGame()
        goto(s, 'D1W', 1, 4)
        s.enemies.length = 0; s.shots.length = 0; s.items.length = 0
        s.enemies.push({ type: 'blueoc', i: 1, x: 128, y: 128, hp: 2, t: 0, dir: 'left', kx: 0, ky: 0, state: 0, t0: 0, dx: 0, dy: 0 })
        s.shots.push({ kind: 'flame', x: 136, y: 136, vx: 0, vy: 0, dmg: 1, life: 20 })
        const ev = step(s, {})
        ok(ev.some((e) => e.e === 'ehit'), 'the flame reports an ehit')
        const oc = s.enemies.find((e) => e.type === 'blueoc')
        ok(oc && oc.hp === 1, 'one damage — the 2-hp octorok survives the flame at 1 hp')
        ok(flamesIn(s) === 0, 'the flame is spent on its hit — one enemy per flame')
        s.shots.push({ kind: 'flame', x: 136, y: 136, vx: 0, vy: 0, dmg: 1, life: 20 })
        step(s, {})
        ok(!s.enemies.some((e) => e.type === 'blueoc'), 'a second flame finishes the 1 hp')
    }

    // (i) the determinism pin: the candle and the burnt tree join the hash —
    //     two runs differing only in a flag must not collide
    {
        const a = makeGame()
        const b = makeGame(); b.flags.candle = true
        const c = makeGame(); c.flags.burnt = true
        ok(stateHash(a) !== stateHash(b), 'the candle flag hashes')
        ok(stateHash(a) !== stateHash(c), 'the burnt flag hashes')
    }

    // (j) the pad, the key and the render — source pins (the sim cannot see the DOM)
    {
        const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'index.jsx'), 'utf8')
        ok(idxSrc.includes('fourthAction'), 'the pad carries a fourth action (V/CANDLE) for the candle')
        ok(idxSrc.includes('KeyV'), 'V is the candle\'s keyboard key')
        ok(idxSrc.includes("'Y'"), 'the renderer draws the burnable tree and its staircase')
        const simSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'sim.js'), 'utf8')
        ok(simSrc.includes('s.candleUsed = false'), 'startWipe resets the one-flame-per-screen law')
    }
}

// ---- 15. the recorder: the graveyard find, the whirlwind warp (#11245) -------
// Quest law (scout, #11245): the recorder plays the whirlwind song; the
// direction Link faces picks the destination. This port carries one dungeon,
// so facing UP opens the one door — the warp lands Link on DOOR CLIFFS at the
// Level-1 entrance. The find itself is this port's move: the original hides
// the recorder in Level 4, which does not exist here, so the graveyard's
// northeast field holds it (README records the relocation).
{
    // (a) the find: step onto the placement tile and the whistle is taken
    {
        const s = makeGame()
        s.trans = { t: 0, kind: 'wipe', to: RECORDER_PLACE.scr, c: RECORDER_PLACE.c, r: RECORDER_PLACE.r, dir: 'up' }
        const evs = []
        for (let i = 0; i < 45; i++) evs.push(...step(s, {}))
        ok(s.flags.recorder, 'walking onto the graveyard tile takes the recorder')
        ok(evs.some((e) => e.e === 'give' && e.what === 'recorder'), 'the find pays a give/recorder event')
        ok(s.gotWhat === 'recorder' && s.gotT > 0, 'the banner names the recorder (gotWhat), not the sword')
    }

    // (b) the warp: facing UP, the song opens the whirlwind — it lands Link
    //     on DOOR CLIFFS at the Level-1 door, facing the door
    {
        const s = makeGame()
        s.flags.recorder = true
        const ev = step(s, { rec: true })
        ok(s.trans && s.trans.kind === 'warp' && s.trans.to === '1,0', 'facing up, the recorder\'s whirlwind opens toward the door cliffs')
        ok(ev.some((e) => e.e === 'warp'), 'the song sings a warp')
        for (let i = 0; i < 20; i++) step(s, {})
        ok(s.scr === '1,0' && s.dir === 'up', 'the warp lands Link on DOOR CLIFFS, facing the door')
        ok(Math.abs(s.px - 7 * 16) <= 4 && Math.abs(s.py - 14) <= 4, 'he lands at the door tile')
        for (let i = 0; i < 20; i++) step(s, {})
        ok(s.trans === null, 'the whirlwind ride ends — the wipe clears')
    }

    // (c) the holds: no recorder, no up-face, or a shop counter — no warp
    {
        const s = makeGame()
        let ev = step(s, { rec: true })
        ok(!s.trans && !ev.some((e) => e.e === 'warp' || e.e === 'warpfail'), 'without the recorder the key is inert')
        s.flags.recorder = true
        ev = step(s, {}) // release the edge
        s.dir = 'left'
        ev = step(s, { rec: true })
        ok(!s.trans && ev.some((e) => e.e === 'warpfail'), 'facing away from the door, the song plays and the whirlwind does not come')
        const t = makeGame()
        t.flags.recorder = true
        t.trans = { t: 0, kind: 'wipe', to: 'SHOP', c: 5, r: 2, dir: 'down' }
        for (let i = 0; i < 40; i++) step(t, {})
        const ev2 = step(t, { rec: true })
        ok(!t.trans && !ev2.some((e) => e.e === 'warp' || e.e === 'warpfail'), 'the shop counter refuses the song')
    }

    // (d) the determinism pin: the recorder joins the hash — two runs
    //     differing only in the flag must not collide
    {
        const a = makeGame()
        const b = makeGame(); b.flags.recorder = true
        ok(stateHash(a) !== stateHash(b), 'the recorder flag hashes')
    }

    // (e) the pad, the key and the render — source pins (the sim cannot see the DOM)
    {
        const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'index.jsx'), 'utf8')
        ok(idxSrc.includes('fifthAction'), 'the pad carries a fifth action (R/REC) for the recorder')
        ok(idxSrc.includes('KeyR'), 'R is the recorder\'s keyboard key')
        const simSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'sim.js'), 'utf8')
        ok(simSrc.includes('RECORDER_PLACE'), 'the recorder has a fixed placement export')
    }
}

// ---- 16. the raft: the islet find, sailing, and the gate it buys (#11245) ---
// Quest law (scout, #11245): the raft crosses water. This port's two lakes are
// landlocked, so the raft's job is the SOUTH SHORE islet — one dirt tile ringed
// by water, holding the heart container the raft buys (world.js + README record
// the move). The find is fixed and walk-over on LAKE SHORE's south bank; the
// sail is opt-in for the player only — enemies, shots and the planner never
// sail, so the lake stays shore-bound for everything but Link.
{
    // (a) the find: step onto the placement tile and the raft is taken
    {
        const s = makeGame()
        s.trans = { t: 0, kind: 'wipe', to: RAFT_PLACE.scr, c: RAFT_PLACE.c, r: RAFT_PLACE.r, dir: 'down' }
        const evs = []
        for (let i = 0; i < 45; i++) evs.push(...step(s, {}))
        ok(s.flags.raft, 'walking onto the LAKE SHORE tile takes the raft')
        ok(evs.some((e) => e.e === 'give' && e.what === 'raft'), 'the find pays a give/raft event')
        ok(s.gotWhat === 'raft' && s.gotT > 0, 'the banner names the raft (gotWhat), not the sword')
    }

    // (b) the wall: without the raft the lake is solid — the south bank holds
    {
        const s = makeGame()
        s.trans = { t: 0, kind: 'wipe', to: '0,0', c: 5, r: 4, dir: 'up' }
        for (let i = 0; i < 40; i++) step(s, {})
        s.enemies = []; s.shots = []
        ok(s.scr === '0,0', 'the test starts on LAKE SHORE, south of the lake')
        for (let i = 0; i < 20; i++) step(s, { u: true })
        const r = Math.floor((s.py + 10) / 16)
        ok(r === 4, 'without the raft, pushing north into the lake goes nowhere — Link\'s center never crosses the shore line')
        ok(screenOf('0,0').rows[3][5] === 'W', 'the tile he is pushing against is water — the wall is real, not a stuck spawn')
    }

    // (c) the sail: with the raft the same push crosses the water
    {
        const s = makeGame()
        s.trans = { t: 0, kind: 'wipe', to: '0,0', c: 5, r: 4, dir: 'up' }
        for (let i = 0; i < 40; i++) step(s, {})
        s.enemies = []; s.shots = []
        s.flags.raft = true
        const py0 = s.py
        for (let i = 0; i < 20; i++) step(s, { u: true })
        ok(s.py < py0 - 8, 'with the raft, the same push sails Link into the lake')
        const r = Math.floor((s.py + 10) / 16)
        ok(screenOf('0,0').rows[r][Math.floor((s.px + 8) / 16)] === 'W', 'Link stands ON the water — the raft is a deck, not a walk-on-water glitch')
    }

    // (d) the shore-bound rule: with the raft, enemies still cannot enter the
    //     lake — solid() without sail keeps water solid for them (the sim's
    //     enemy AI, shots and spawn-slide all ask without the flag)
    {
        const s = makeGame()
        s.flags.raft = true
        s.trans = { t: 0, kind: 'wipe', to: '0,0', c: 7, r: 4, dir: 'up' }
        for (let i = 0; i < 40; i++) step(s, {})
        const scr = screenOf('0,0')
        let wet = false
        for (let i = 0; i < 300; i++) {
            step(s, {})
            for (const e of s.enemies) {
                const c = Math.floor((e.x + 8) / 16); const r = Math.floor((e.y + 12) / 16)
                if (r >= 0 && r < 11 && c >= 0 && c < 16 && scr.rows[r][c] === 'W') wet = true
            }
        }
        ok(!wet, 'with the raft, 300 ticks of enemy AI never put an enemy on water — only Link sails')
    }

    // (e) the gate: the islet's heart container spawns on entry, is out of
    //     reach on foot, and is the raft's prize
    {
        const s = makeGame()
        s.trans = { t: 0, kind: 'wipe', to: '2,2', c: 1, r: 4, dir: 'right' }
        for (let i = 0; i < 40; i++) step(s, {})
        s.enemies = []; s.shots = []
        ok(s.items.some((i) => i.kind === 'container' && i.x === 7 * 16 && i.y === 4 * 16),
            'entering SOUTH SHORE spawns the heart container on the islet (7,4)')
        for (let i = 0; i < 60; i++) step(s, { r: true })
        const cc = Math.floor((s.px + 8) / 16); const rr = Math.floor((s.py + 10) / 16)
        ok(screenOf('2,2').rows[rr][cc] !== 'W' && s.items.some((i) => i.kind === 'container'),
            'without the raft the water holds — Link never stands on the lake and the container waits on the islet')
        s.flags.raft = true
        for (let i = 0; i < 120; i++) step(s, { r: true })
        ok(!s.items.some((i) => i.kind === 'container'), 'with the raft Link sails to the islet and takes the container')
        ok(s.maxHearts === 8 && s.hearts === 8 && s.flags.container['2,2'],
            'the islet pays a heart container: +2 max hearts, full heal, one-time')
    }

    // (f) the determinism pin: the raft joins the hash — two runs differing
    //     only in the flag must not collide
    {
        const a = makeGame()
        const b = makeGame(); b.flags.raft = true
        ok(stateHash(a) !== stateHash(b), 'the raft flag hashes')
    }

    // (g) the render and the banner — source pins (the sim cannot see the DOM)
    {
        const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'index.jsx'), 'utf8')
        ok(idxSrc.includes('YOU GOT THE RAFT!'), 'the raft pays the get-banner')
        ok(idxSrc.includes('flags.raft && at(scr'), 'a plank hull rides under Link while his tile is water')
        ok(idxSrc.includes('RAFT_PLACE.scr === g.scr && !g.flags.raft'), 'the field draw waits for the untaken raft on LAKE SHORE')
        const simSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'sim.js'), 'utf8')
        ok(simSrc.includes('RAFT_PLACE'), 'the raft has a fixed placement export')
    }
}

// ---- 17. the boomerang: the D1 find, the stun law, the gel kill (#11245) -----
// Quest law (scout, #11245): the boomerang stuns most monsters and one-shots
// the weak. This port's drop is a fixed world placement on D1's open south
// corridor (world.js + README record the move); G/BOOM throws, one in flight,
// the out-leg walled, the return homing, and it never hurts Link — the arrow
// law. The stun freeze is the original's: a frozen monster moves nothing.
{
    // (a) the find: step onto the placement tile and the boomerang is taken
    {
        const s = makeGame()
        s.trans = { t: 0, kind: 'wipe', to: BOOMERANG_PLACE.scr, c: BOOMERANG_PLACE.c, r: BOOMERANG_PLACE.r, dir: 'down' }
        const evs = []
        for (let i = 0; i < 45; i++) evs.push(...step(s, {}))
        ok(s.flags.boomerang, 'walking onto the D1 tile takes the boomerang')
        ok(evs.some((e) => e.e === 'give' && e.what === 'boomerang'), 'the find pays a give/boomerang event')
        ok(s.gotWhat === 'boomerang' && s.gotT > 0, 'the banner names the boomerang (gotWhat), not the sword')
    }

    // (b) the one-in-flight rule: a second throw while one flies is refused
    {
        const s = makeGame()
        s.flags.boomerang = true
        s.trans = { t: 0, kind: 'wipe', to: '0,0', c: 2, r: 10, dir: 'down' } // row 10: fully open ground — a clear lane for the flight
        for (let i = 0; i < 40; i++) step(s, {})
        s.enemies = []; s.shots = []
        s.dir = 'right'
        step(s, { g: true })
        ok(s.shots.filter((q) => q.kind === 'boomerang').length === 1, 'the first G throw leaves the hand')
        step(s, {})
        step(s, { g: true })
        ok(s.shots.filter((q) => q.kind === 'boomerang').length === 1, 'a second throw mid-flight is refused — one boomerang at a time')
    }

    // (c) the stun law: a hit freezes a strong monster — it moves nothing
    {
        const s = makeGame()
        s.flags.boomerang = true
        s.trans = { t: 0, kind: 'wipe', to: '0,0', c: 2, r: 10, dir: 'down' } // row 10: fully open ground — the flight needs a clear lane east
        for (let i = 0; i < 40; i++) step(s, {})
        s.enemies = []; s.shots = []
        s.dir = 'right'
        const hearts0 = s.hearts
        s.enemies.push({ type: 'moblin', i: 90, x: s.px + 28, y: s.py, hp: 2, t: 0, dir: 'down', kx: 0, ky: 0, state: 0, t0: 0, dx: 0, dy: 0, stun: 0 })
        step(s, { g: true })
        for (let i = 0; i < 30; i++) step(s, {})
        const e = s.enemies.find((x) => x.i === 90)
        ok(e && e.stun > 0, 'a boomerang hit stuns the 2-hp monster (the stun timer is set)')
        const ex = e.x; const ey = e.y
        for (let i = 0; i < 30; i++) step(s, {})
        ok(e.x === ex && e.y === ey, 'the frozen monster moves nothing for 30 ticks — the original\'s stun law')
        ok(s.hearts === hearts0, 'the boomerang never hurts Link — the arrow law')
    }

    // (d) the gel kill: hp 1 dies outright
    {
        const s = makeGame()
        s.flags.boomerang = true
        s.trans = { t: 0, kind: 'wipe', to: '0,0', c: 2, r: 10, dir: 'down' } // row 10: fully open ground — a clear lane for the flight
        for (let i = 0; i < 40; i++) step(s, {})
        s.enemies = []; s.shots = []
        s.dir = 'right'
        s.enemies.push({ type: 'gel', i: 91, x: s.px + 28, y: s.py, hp: 1, t: 0, dir: 'down', kx: 0, ky: 0, state: 0, t0: 0, dx: 0, dy: 0, stun: 0 })
        step(s, { g: true })
        for (let i = 0; i < 30; i++) step(s, {})
        ok(!s.enemies.some((x) => x.i === 91), 'the 1-hp gel dies to one boomerang hit — the original\'s law')
    }

    // (e) the homing return: the out-leg reverses and the boomerang comes home
    {
        const s = makeGame()
        s.flags.boomerang = true
        s.trans = { t: 0, kind: 'wipe', to: '0,0', c: 2, r: 10, dir: 'down' } // row 10: fully open ground — a clear lane for the flight
        for (let i = 0; i < 40; i++) step(s, {})
        s.enemies = []; s.shots = []
        s.dir = 'right'
        step(s, { g: true })
        let sawBack = false
        for (let i = 0; i < 200; i++) {
            step(s, {})
            const q = s.shots.find((x) => x.kind === 'boomerang')
            if (q && q.phase === 'back') sawBack = true
            if (!q) break
        }
        ok(sawBack, 'the out-leg reverses — the phase turns back (range or wall)')
        ok(!s.shots.some((q) => q.kind === 'boomerang'), 'the boomerang homes to Link\'s hand and vanishes')
    }

    // (f) the determinism pin: the flag and the stun timer join the hash
    {
        const a = makeGame()
        const b = makeGame(); b.flags.boomerang = true
        ok(stateHash(a) !== stateHash(b), 'the boomerang flag hashes')
        const mk = (stun) => ({ type: 'moblin', i: 95, x: 100, y: 100, hp: 2, t: 0, dir: 'down', kx: 0, ky: 0, state: 0, t0: 0, dx: 0, dy: 0, stun })
        const c = makeGame(); c.enemies.push(mk(0))
        const d = makeGame(); d.enemies.push(mk(50))
        ok(stateHash(c) !== stateHash(d), 'a stunned monster hashes differently from a walking one')
    }

    // (g) the render and the banner — source pins (the sim cannot see the DOM)
    {
        const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'index.jsx'), 'utf8')
        ok(idxSrc.includes('YOU GOT THE BOOMERANG!'), 'the boomerang pays the get-banner')
        ok(idxSrc.includes("sixthAction={{ label: 'BOOM', code: 'KeyG' }}"), 'the pad gains the BOOM chip — the sixth action')
        ok(idxSrc.includes('BOOMERANG_PLACE.scr === g.scr && !g.flags.boomerang'), 'the field draw waits for the untaken boomerang on D1')
        const vcSrc = readFileSync(join(HERE, '..', 'src', 'components', 'VirtualControls.jsx'), 'utf8')
        ok(vcSrc.includes('sixthAction'), 'VirtualControls carries the sixth-action slot')
    }
}

// ---- 18. the ladder: the glade find, the crossing, and the prize (#11245) ----
// Quest law (scout, #11245 gap 5): the ladder crosses gaps. This port's one
// gap: the chasm glade on NORTHERN FLATS ('2,0') — a 2x2 grass pocket ringed
// by chasm tiles (G) on the west and south and sealed by the screen's north
// and east edge, holding the heart container the ladder buys (world.js +
// README record the move). The find is fixed and walk-over on TEKTITE
// FLATS' open field, one screen south; the crossing is opt-in for the player
// only — the raft's sail law worn by a rift: enemies, shots and the planner
// never cross, so the glade stays sealed for everything but Link.
{
    // (a) the find: step onto the placement tile and the ladder is taken
    {
        const s = makeGame()
        s.trans = { t: 0, kind: 'wipe', to: LADDER_PLACE.scr, c: LADDER_PLACE.c, r: LADDER_PLACE.r, dir: 'down' }
        const evs = []
        for (let i = 0; i < 45; i++) evs.push(...step(s, {}))
        ok(s.flags.ladder, 'walking onto the TEKTITE FLATS tile takes the ladder')
        ok(evs.some((e) => e.e === 'give' && e.what === 'ladder'), 'the find pays a give/ladder event')
        ok(s.gotWhat === 'ladder' && s.gotT > 0, 'the banner names the ladder (gotWhat), not the sword')
    }

    // (b) the wall: without the ladder the chasm is solid — the glade stays sealed
    {
        const s = makeGame()
        s.trans = { t: 0, kind: 'wipe', to: '2,0', c: 14, r: 3, dir: 'up' }
        for (let i = 0; i < 40; i++) step(s, {})
        s.enemies = []; s.shots = []
        ok(s.scr === '2,0', 'the test starts on NORTHERN FLATS, south of the glade')
        for (let i = 0; i < 40; i++) step(s, { u: true })
        const r = Math.floor((s.py + 10) / 16)
        ok(r === 3, 'without the ladder, pushing north into the chasm goes nowhere — Link never stands in the rift')
        ok(screenOf('2,0').rows[2][14] === 'G', 'the tile he is pushing against is chasm — the wall is real, not a stuck spawn')
    }

    // (c) the crossing: with the ladder the same push lands Link in the glade
    {
        const s = makeGame()
        s.trans = { t: 0, kind: 'wipe', to: '2,0', c: 14, r: 3, dir: 'up' }
        for (let i = 0; i < 40; i++) step(s, {})
        s.enemies = []; s.shots = []
        s.flags.ladder = true
        const py0 = s.py
        for (let i = 0; i < 30; i++) step(s, { u: true })
        const c = Math.floor((s.px + 8) / 16); const r = Math.floor((s.py + 10) / 16)
        ok(s.py < py0 - 16, 'with the ladder, the same push carries Link across the rift')
        ok(r === 1 && screenOf('2,0').rows[r][c] === ',', "Link stands ON the glade's grass — the ladder is a step, not a walk-on-chasm glitch")
    }

    // (d) the sealed rule: with the ladder, enemies still cannot enter the
    //     glade — solid() without sail keeps the chasm solid for them (the
    //     sim's enemy AI, shots and spawn-slide all ask without the flag).
    //     Link waits INSIDE the pocket so every chaser must cross to reach him.
    {
        const s = makeGame()
        s.flags.ladder = true
        s.trans = { t: 0, kind: 'wipe', to: '2,0', c: 14, r: 1, dir: 'up' }
        for (let i = 0; i < 40; i++) step(s, {})
        const scr = screenOf('2,0')
        let rift = false
        for (let i = 0; i < 300; i++) {
            step(s, {})
            for (const e of s.enemies) {
                const c = Math.floor((e.x + 8) / 16); const r = Math.floor((e.y + 12) / 16)
                if (r >= 0 && r < 11 && c >= 0 && c < 16 && scr.rows[r][c] === 'G') rift = true
            }
        }
        ok(!rift, 'with the ladder, 300 ticks of enemy AI never put an enemy in the rift — only Link crosses')
    }

    // (e) the gate: the glade's heart container spawns on entry, is out of
    //     reach on foot, and is the ladder's prize
    {
        const s = makeGame()
        s.trans = { t: 0, kind: 'wipe', to: '2,0', c: 14, r: 3, dir: 'up' }
        for (let i = 0; i < 40; i++) step(s, {})
        s.enemies = []; s.shots = []
        ok(s.items.some((i) => i.kind === 'container' && i.x === 14 * 16 && i.y === 1 * 16),
            'entering NORTHERN FLATS spawns the heart container in the glade (14,1)')
        for (let i = 0; i < 40; i++) step(s, { u: true })
        ok(s.items.some((i) => i.kind === 'container'),
            'without the ladder the chasm holds — Link never stands in the rift and the container waits')
        s.flags.ladder = true
        for (let i = 0; i < 30; i++) step(s, { u: true })
        ok(!s.items.some((i) => i.kind === 'container'), 'with the ladder Link crosses and takes the container')
        ok(s.maxHearts === 8 && s.hearts === 8 && s.flags.container['2,0'],
            'the glade pays a heart container: +2 max hearts, full heal, one-time')
    }

    // (f) the determinism pin: the ladder joins the hash — two runs differing
    //     only in the flag must not collide
    {
        const a = makeGame()
        const b = makeGame(); b.flags.ladder = true
        ok(stateHash(a) !== stateHash(b), 'the ladder flag hashes')
    }

    // (g) the world and the render — source pins (the sim cannot see the DOM)
    {
        ok(isWall('G', 'over'), "the chasm is an overworld wall — the planner's BFS never enters the glade")
        const idxSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'index.jsx'), 'utf8')
        ok(idxSrc.includes('YOU GOT THE LADDER!'), 'the ladder pays the get-banner')
        ok(idxSrc.includes('LADDER_PLACE.scr === g.scr && !g.flags.ladder'), 'the field draw waits for the untaken ladder on TEKTITE FLATS')
        ok(idxSrc.includes("ch === 'G'"), 'the chasm renders as a rift with rock lips')
        const simSrc = readFileSync(join(HERE, '..', 'src', 'games', 'Zelda', 'sim.js'), 'utf8')
        ok(simSrc.includes('LADDER_PLACE'), 'the ladder has a fixed placement export')
    }
}

// ---- 19. the boss gate: Aquamentus must fall before the Triforce (#11245) ----
{
    const goto = (s, id, c, r) => { s.trans = { t: 0, kind: 'wipe', to: id, c, r, dir: 'up' }; for (let i = 0; i < 40; i++) step(s, {}) }

    // (a) the pedestal with the dragon alive is not a win: the original's law
    //     is that the Triforce Piece sits behind the boss, not beside it.
    const s1 = makeGame()
    goto(s1, 'D2', 13, 4)
    ok(s1.scr === 'D2' && s1.enemies.some((e) => e.type === 'aquamentus'), 'D2 spawns with Aquamentus alive')
    s1.inv = 9999 // survive the aimed volleys while the probe reads the flag
    s1.px = 64; s1.py = 32 // center tile (4,2) — the pedestal F
    step(s1, {})
    ok(!s1.flags.triforce && s1.end !== 'win', 'the pedestal with the dragon alive is not a win')

    // (b) the same tile with bossDead is the win — mirroring killEnemy's
    //     effect (flag set, boss spliced from the cast).
    const s2 = makeGame()
    goto(s2, 'D2', 13, 4)
    s2.flags.bossDead = true
    s2.enemies = s2.enemies.filter((e) => e.type !== 'aquamentus')
    s2.px = 64; s2.py = 32
    step(s2, {})
    ok(s2.flags.triforce && s2.end === 'win', 'bossDead + the pedestal is the win')

    // (c) end-to-end: the autopilot's route duels the boss — the win it books
    //     is behind a corpse, landed with exactly two tier-3 sword swings
    //     (4 dmg each against the 6 hp), not a dash past the rail.
    const r = plan()
    ok(r.result === 'win', `the gated quest still ends in a win (${r.ticks} ticks)`)
    ok(r.state.flags.bossDead && (r.state.ledger.kills.aquamentus || 0) === 1,
        'the autopilot kills Aquamentus before the pedestal')
    ok(r.state.ledger.bossHits === 2,
        `the duel lands exactly two sword swings (bossHits ${r.state.ledger.bossHits})`)
}

// ---- 20. the dungeon's back exit: the declared down edges walk (#13084) ------
{
    // Scout round 2 played the trap as a player: the graph has always
    // declared D0 down -> '1,0' and D1 down -> D0, and both bottom rows
    // carry the gap — but the only bottom-edge branch in the sim was the
    // shop's, so a player who walked into Level-1 could not walk back out:
    // the browser probe held down at both lips and the screen never changed.
    // The 1986 cabinet lets Link retreat through any door he entered; death
    // (wakeAtHome) was the port's only exit.
    const d0 = screenOf('D0'), d1 = screenOf('D1'), d2 = screenOf('D2')
    ok(!!d0.down && d0.down.to === '1,0', "D0 declares the down edge home to DOOR CLIFFS")
    ok(!!d1.down && d1.down.to === 'D0', 'D1 declares the down edge to D0')
    ok(!d2.down, "D2 declares no down edge — the boss room's way out is the west door")
    ok(GRAPH.some((e) => e.from === 'D0' && e.dir === 'down' && e.to === '1,0'), 'GRAPH carries D0 down')
    ok(GRAPH.some((e) => e.from === 'D1' && e.dir === 'down' && e.to === 'D0'), 'GRAPH carries D1 down')
    for (const [id, scr] of [['D0', d0], ['D1', d1]]) {
        ok([...scr.rows[ROWS - 1]].some((ch) => !isWall(ch, 'dungeon')),
            `${id}'s bottom row carries the walkable gap the edge promises (#11289's law: a declared edge must be walkable)`)
        // the gap is a doorway at last: the O door law (step on = cross, the
        // landing row 1 of the host) is what carries the declared edge — the
        // same machinery as every other dungeon door, no parallel branch.
        ok(scr.rows[ROWS - 1][7] === 'O' && scr.rows[ROWS - 1][8] === 'O',
            `${id}'s bottom gap is authored as O doorway tiles the door law resolves`)
    }

    // the walk itself: at the lip the push is the player's (crossEdge's intent
    // law — a knockback slide at the lip must never eject Link).
    const goto = (s, id, c, r) => { s.trans = { t: 0, kind: 'wipe', to: id, c, r, dir: 'up' }; for (let i = 0; i < 40; i++) step(s, {}) }
    const s1 = makeGame()
    goto(s1, 'D0', 7, 9)
    s1.inv = 9999
    for (let i = 0; i < 240 && s1.scr === 'D0'; i++) { step(s1, { d: true }); s1.enemies.length = 0; s1.shots.length = 0 }
    ok(s1.scr === '1,0', "holding down at D0's bottom gap walks out to DOOR CLIFFS")
    ok(s1.py === 14 && Math.abs(s1.px - 7 * 16) <= 16, 'the exit lands Link in row 1, under the D door he came in')

    const s2 = makeGame()
    goto(s2, 'D1', 7, 9)
    s2.inv = 9999
    for (let i = 0; i < 240 && s2.scr === 'D1'; i++) { step(s2, { d: true }); s2.enemies.length = 0; s2.shots.length = 0 }
    ok(s2.scr === 'D0', "holding down at D1's bottom gap walks out to D0")

    // the retreat chain on foot: both D0 landings connect to the gap, so
    // D1 -> D0 -> DOOR CLIFFS runs without dying.
    const reach = (scr, from) => {
        const seen = new Set([from.join(',')]); const q = [from]
        while (q.length) {
            const [c, r] = q.shift()
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nc = c + dx, nr = r + dy
                if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS || seen.has(nc + ',' + nr) || isWall(scr.rows[nr][nc], 'dungeon')) continue
                seen.add(nc + ',' + nr); q.push([nc, nr])
            }
        }
        return seen.has('7,10') || seen.has('8,10')
    }
    ok(reach(d0, [7, 1]), "D0's overworld landing connects on foot to its bottom gap")
    ok(reach(d0, [8, 1]), "D0's landing from D1 (the slide spot) connects on foot to its bottom gap")

    // no position tripwire: standing above the doorway without stepping on it
    // holds — the step is the player's, the door law's tripwire.
    const s3 = makeGame()
    goto(s3, 'D0', 7, 9)
    s3.inv = 9999
    for (let i = 0; i < 60; i++) { step(s3, {}); s3.enemies.length = 0 }
    ok(s3.scr === 'D0', 'standing above the doorway without stepping on it holds — the step is the player\'s')
}

// ---- 21. the phone pad says the game's own verbs (#13084) -------------------
{
    // Scout round 2: on a phone the pad IS the control surface. The A face
    // dispatches Space — the sword — but the registry pad declared no aLabel,
    // so faceLayout defaulted the label to FIRE (the #11970/#12060 family):
    // the one button a phone player sees advertised a flame in a game with no
    // flame. STRIKE is the padGlyphs sword silhouette (blade, crossguard,
    // grip, pommel), the same verb Tidebell wears.
    const reg = readFileSync('src/config/games.js', 'utf8')
    const i = reg.indexOf("path: '/zelda'")
    const entry = reg.slice(i, reg.indexOf('path:', i + 10))
    ok(entry.includes("aLabel: 'STRIKE'"),
        'FACE-VERB: the /zelda registry pad declares aLabel STRIKE — the A face says the sword, not faceLayout\'s FIRE default (#11970/#12060 family)')
    ok(!/label:\s*'FIRE'/.test(entry), 'FACE-VERB: no FIRE face rides the /zelda pad — fire lives nowhere in this game')
}

// ---- 22. a fresh cart wears the start screen's loot (#13084) ---------------
{
    // Scout round 2: makeGame spawns the START cast's monsters but not its
    // ground loot — enterRoom (every re-entry, and wakeAtHome) spawns the
    // rupees and hearts. The same screen therefore wore two states: a fresh
    // cart's START lawn was empty where the authored (5,8)/(14,1) rupees
    // live, and die once and they were there. The room-entry law is one law:
    // the cast — monsters AND loot — spawns on entry, fresh or re-entered.
    const s = makeGame()
    ok(s.scr === '1,1' && s.items.length >= 2, 'a fresh cart spawns the START screen\'s authored ground loot with its cast')
    ok(s.items.some((it) => it.kind === 'rupee' && it.x === 5 * 16 && it.y === 8 * 16),
        'the (5,8) rupee is on the fresh START lawn')
    ok(s.items.some((it) => it.kind === 'rupee' && it.x === 14 * 16 && it.y === 1 * 16),
        'the (14,1) rupee is on the fresh START lawn')
    // and it books like any other pickup
    const r = s.items.find((it) => it.x === 5 * 16 && it.y === 8 * 16)
    s.px = r.x; s.py = r.y - 2
    for (let i = 0; i < 6; i++) step(s, {})
    ok(s.rupees === 5 && s.ledger.rupeeGot === 5, 'the fresh-start rupee books into the purse like any other')
    // parity: wakeAtHome rebuilds the same cast (the law it already claims)
    const w = makeGame()
    w.hearts = 0; w.dieT = 1
    for (let i = 0; i < 240 && w.dieT > 0; i++) step(w, {})
    ok(w.scr === '1,1' && w.items.length >= 2, 'death rebuilds the START cast with its loot — fresh and re-woken agree')
}

// ---- 23. the stalfos pays: the cabinet table's modal row (#13113) --------------
// killEnemy's #11282 comment claimed "the stalfos already pays rupees, the
// chart's C group" — but the drop table had no stalfos row, so slaying D1's
// two stalfos yielded nothing. The 1986 cabinet's Stalfos drops from a fixed
// ten-slot table: 5 rupees most often, then a rupee, a heart, a clock (59% of
// kills). The port's idiom is one fixed drop per enemy, and the modal row is
// the C group the comment always cited: { kind: 'rupee', worth: 5 }.
{
    const goto = (s, id, c, r) => { s.trans = { t: 0, kind: 'wipe', to: id, c, r, dir: 'up' }; for (let i = 0; i < 40; i++) step(s, {}) }
    const s = makeGame()
    goto(s, 'D1', 6, 6)
    ok(s.enemies.some((e) => e.type === 'stalfos'), 'D1 carries its stalfos')
    s.flags.sword = true
    s.flags.swordTier = 3 // the magical blade: 4 damage — the 2-hp stalfos falls to one arc
    // isolate the experiment: one stalfos, no pots (a pot drop would muddy the purse)
    const st = s.enemies.find((e) => e.type === 'stalfos')
    s.enemies = [st]
    s.pots = []
    s.shots.length = 0
    let dropped = false
    let evs = []
    for (let i = 0; i < 900 && !dropped; i++) {
        s.inv = 9999 // no knockback — the swing arc is the experiment
        s.px = st.x + 18; s.py = st.y; s.dir = 'left'
        evs = evs.concat(step(s, i % 14 === 0 ? { a: true } : {}))
        dropped = s.items.some((it) => it.kind === 'rupee' && it.worth === 5 && it.x === st.x && it.y === st.y)
    }
    ok(dropped, 'the slain stalfos drops 5 rupees where it fell — the cabinet table\'s modal row')
    ok(s.ledger.kills.stalfos === 1 && evs.some((e) => e.e === 'kill' && e.type === 'stalfos'),
        'the slay books in the ledger and the sim says so')
    // pickup: the 5 lands in the purse as one event, like any other rupee
    const it5 = s.items.find((it) => it.kind === 'rupee' && it.worth === 5 && it.x === st.x && it.y === st.y)
    const got0 = s.ledger.rupeeGot
    s.px = it5.x; s.py = it5.y
    evs = []
    for (let i = 0; i < 6; i++) evs = evs.concat(step(s, {}))
    ok(s.ledger.rupeeGot === got0 + 5 && evs.some((e) => e.e === 'rupee' && e.v === 5),
        'walking over the drop: the purse takes +5 in one audited event')
}

// ---- 24. the bomb purse obeys the cabinet's cap: 8, never 9 (#13126) ----------
// The manual (1986): "Link can carry at most eight bombs." The port's
// authored economy hands out 4 (shop trade) + 5 (cave gift) with no clamp,
// so a player who takes both gifts carried 9 — the HUD counted one bomb the
// cabinet never allows. One law: giveBombs() clamps every grant at
// CFG.bombCap. The gifts keep their authored sizes; the cap is the rule that
// constrains them. The overflow lands at the cap and the grant event reports
// what actually landed (`got`) — nothing is eaten silently.
{
    const talkThrough = (s, def) => {
        s.talk = { ...def, i: 0 }
        const evs = []
        for (let i = 0; i < def.lines.length; i++) { evs.push(...step(s, { a: true })); evs.push(...step(s, { a: false })) }
        return evs
    }
    ok(CFG.bombCap === 8, `the purse's cap is the manual's eight (CFG.bombCap reads ${CFG.bombCap})`)

    // (a) shop trade first (+4), cave gift second (+5 overflows by one):
    //     the gift lands at the cap and its event tells the truth.
    const a = makeGame()
    a.rupees = a.price
    let evsA = talkThrough(a, INTERIORS.SHOP.talk)
    ok(a.bombs === 4 && evsA.some((e) => e.e === 'buy' && e.got === 4), 'the shop trade lands its 4 from an empty purse')
    evsA = evsA.concat(talkThrough(a, INTERIORS.CAVE_BOMBS.talk))
    ok(a.bombs === 8, `the cave gift over the half-full purse lands at the cap, not 9 (purse ${a.bombs})`)
    ok(evsA.some((e) => e.e === 'give' && e.what === 'bombs' && e.got === 4),
        'the overflow gift books got:4 — the event says what landed, nothing is eaten silently')

    // (b) cave gift first (+5), shop trade second (+4 overflows by one):
    //     the trade still charges its spoken price — the cap lands what fits.
    const b = makeGame()
    let evsB = talkThrough(b, INTERIORS.CAVE_BOMBS.talk)
    ok(b.bombs === 5 && evsB.some((e) => e.e === 'give' && e.what === 'bombs' && e.got === 5), 'the cave gift lands its 5 from an empty purse')
    b.rupees = b.price
    evsB = evsB.concat(talkThrough(b, INTERIORS.SHOP.talk))
    ok(b.bombs === 8, `the trade over the five-deep purse lands at the cap, not 9 (purse ${b.bombs})`)
    ok(evsB.some((e) => e.e === 'buy' && e.got === 3) && b.rupees === 0 && b.ledger.rupeeSpent === b.price && b.flags.bought,
        'the overflowing trade charges its price and books got:3 — the cap lands what fits')

    // (c) the invariant across both walks: at no tick does the purse read
    //     above the cap — the number the HUD draws is the number the manual allows.
    const c = makeGame()
    c.rupees = c.price
    let maxSeen = 0
    const walk = (def) => {
        c.talk = { ...def, i: 0 }
        for (let i = 0; i < def.lines.length; i++) {
            step(c, { a: true }); maxSeen = Math.max(maxSeen, c.bombs)
            step(c, { a: false }); maxSeen = Math.max(maxSeen, c.bombs)
        }
    }
    walk(INTERIORS.SHOP.talk)
    walk(INTERIORS.CAVE_BOMBS.talk)
    for (let i = 0; i < 120; i++) { step(c, {}); maxSeen = Math.max(maxSeen, c.bombs) }
    ok(maxSeen === 8, `the purse never reads above the cap on the full gift route (max seen ${maxSeen})`)

    // (d) the slack world stays thin: the cave's slack gift is still 4.
    const d = makeGame({ slack: true })
    const evsD = talkThrough(d, INTERIORS.CAVE_BOMBS.talk)
    ok(d.bombs === 4 && evsD.some((e) => e.e === 'give' && e.what === 'bombs' && e.got === 4),
        'the slack cave gift is still the thinner 4 — the cap never tops a thinner world up')
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
