// IRONKEEP self-verifying check.
//
// Two halves:
//
//  1. GEOMETRY (node, no browser). Every level is carved from solid rock, which
//     makes leaks impossible — but it does not make a level *completable*. This
//     audit walks each map with a key-gated fixed-point BFS and asserts the exit
//     and every prop are reachable given only the doors whose keys are themselves
//     reachable. That is the one class of bug a screenshot cannot show: a gold key
//     sealed behind the gold door it opens, or a guard standing inside a wall.
//
//  2. GAMEPLAY (system Chrome via window.__keepTest). Attract/pause/touch
//     regressions, collision, the hitscan, pickups, locked doors, enemy pathing
//     without line of sight, the level-clear path, the death/lives loop, and a
//     frame-time budget for a 320x200 software renderer.
//
// Simulation is driven with __keepTest.step(n) after freeze(true), so movement
// and AI assertions are exact instead of frame-rate lottery.
//
// Usage:
//   npm run fpscheck
//   node scripts/fpscheck.mjs [--url <url>] [--max-ms 20]
//
// Prereqs: `npm install`, a running `npm run dev`.

import { opt, requireDevServer, launch, openGame, Report, KEEP_URL_DEFAULT } from './lib/harness.mjs'

const args = process.argv.slice(2)
const url = opt(args, '--url', KEEP_URL_DEFAULT)
const maxMs = +opt(args, '--max-ms', 20)

const { LEVELS, KINDS, hardenStats } = await import('../src/games/IronKeep/levels.js')
const { SPRITE_META } = await import('../src/games/IronKeep/art.js')

// --------------------------------------------------------------- geometry
// A tile is walkable if it is floor, an unlocked door, or a locked door whose
// key the walker already holds. 'X' (exit) is solid: reaching a *neighbour*
// of the exit is a win, because the player triggers it by walking into it.
// `useSecrets` opens the bump-open seams (#10782): a player finds them by
// walking into walls, so the audit must count them — and must also prove, with
// them shut, that the pocket loot is gated BY the seam and that no seam ever
// shortcuts a key-locked door.
function reachable(L, have, useSecrets = true) {
    const start = [L.start.x | 0, L.start.y | 0]
    const seen = new Set([start[1] * L.w + start[0]])
    const q = [start]
    const sec = useSecrets ? new Set((L.secrets || []).map(([x, y]) => y * L.w + x)) : null
    const open = (c, i) => c === '.' || c === 'D' || (sec && sec.has(i))
        || (c === 'L' && have.has('I')) || (c === 'G' && have.has('G'))
    while (q.length) {
        const [x, y] = q.shift()
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy
            if (nx < 0 || ny < 0 || nx >= L.w || ny >= L.h) continue
            const i = ny * L.w + nx
            if (seen.has(i) || !open(L.rows[ny][nx], i)) continue
            seen.add(i)
            q.push([nx, ny])
        }
    }
    return seen
}

function auditLevel(L) {
    const bad = []
    if (L.rows.length !== L.h) bad.push(`height ${L.rows.length} != ${L.h}`)
    for (let y = 0; y < L.h; y++) {
        if (L.rows[y].length !== L.w) bad.push(`row ${y} is ${L.rows[y].length} wide, expected ${L.w}`)
    }
    // The carved map must be sealed: no floor on the outer ring, or the raycaster
    // would cast into the void and the player could step out of the world.
    for (let x = 0; x < L.w; x++) {
        if (L.rows[0][x] === '.' || L.rows[L.h - 1][x] === '.') bad.push(`leaky floor on the top/bottom ring at x=${x}`)
    }
    for (let y = 0; y < L.h; y++) {
        if (L.rows[y][0] === '.' || L.rows[y][L.w - 1] === '.') bad.push(`leaky floor on the left/right ring at y=${y}`)
    }
    const sx = L.start.x | 0, sy = L.start.y | 0
    if (L.rows[sy][sx] !== '.') bad.push('player start is not on floor')

    const [ex, ey] = L.exit
    if (L.rows[ey][ex] !== 'X') bad.push('exit tile is not an X')
    const exitOpen = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .some(([dx, dy]) => L.rows[ey + dy]?.[ex + dx] === '.')
    if (!exitOpen) bad.push('exit has no floor neighbour')

    for (const p of L.props) {
        if (L.rows[p.y | 0]?.[p.x | 0] !== '.') bad.push(`${p.t} at ${p.x},${p.y} is not on floor`)
    }

    for (const d of L.doors) {
        const c = L.rows[d.y][d.x]
        if (c !== 'D' && c !== 'L' && c !== 'G') bad.push(`door at ${d.x},${d.y} is '${c}' in the grid`)
    }

    // Secret seams (#10782): every hall hides at least one. A seam must WEAR A
    // WALL in the grid (it is found by walking into it, not by reading the map),
    // its pockets must be floor, and the pocket loot must be gated BY the seam:
    // unreachable with the seams shut, reachable with them open — and with them
    // open and no keys in hand the exit must still be sealed, so no seam can
    // ever shortcut a key-gated door.
    const secList = L.secrets || []
    if (secList.length === 0) bad.push('level has no secret seam')
    for (const [x, y] of secList) {
        const c = L.rows[y]?.[x]
        if (c !== '#' && c !== '=' && c !== '%' && c !== '*' && c !== '|') bad.push(`secret at ${x},${y} is '${c}', not a wall`)
    }
    for (const [x, y] of L.pockets || []) {
        if (L.rows[y]?.[x] !== '.') bad.push(`pocket at ${x},${y} is not floor`)
    }
    const pocketTiles = new Set((L.pockets || []).map(([x, y]) => y * L.w + x))
    const pocketProps = L.props.filter(p => pocketTiles.has((p.y | 0) * L.w + (p.x | 0))
        && !['grunt', 'hound', 'mage', 'boss'].includes(p.t))
    const secOpenSeen = reachable(L, new Set(), true)
    const secShutSeen = reachable(L, new Set(), false)
    for (const p of pocketProps) {
        const i = (p.y | 0) * L.w + (p.x | 0)
        if (!secOpenSeen.has(i)) bad.push(`pocket prop ${p.t} at ${p.x},${p.y} unreachable even with the seam open`)
        if (secShutSeen.has(i)) bad.push(`pocket prop ${p.t} at ${p.x},${p.y} reachable without bumping the seam`)
    }
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => secOpenSeen.has((ey + dy) * L.w + (ex + dx)))) {
        bad.push('a secret shortcuts a key gate: the exit is reachable with no keys')
    }

    // Key-gated fixed point: keep re-walking until the key set stops growing, so
    // "key behind its own door" is caught instead of silently assumed reachable.
    const have = new Set()
    let seen = reachable(L, have)
    for (let pass = 0; pass < 6; pass++) {
        let grew = false
        for (const p of L.props) {
            const k = p.t === 'keyGold' ? 'G' : p.t === 'keyIron' ? 'I' : null
            if (k && !have.has(k) && seen.has((p.y | 0) * L.w + (p.x | 0))) { have.add(k); grew = true }
        }
        if (!grew) break
        seen = reachable(L, have)
    }
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has((ey + dy) * L.w + (ex + dx)))) {
        bad.push(`exit at ${ex},${ey} is unreachable with keys {${[...have].join('') || 'none'}}`)
    }
    for (const p of L.props) {
        if (!seen.has((p.y | 0) * L.w + (p.x | 0))) bad.push(`${p.t} at ${p.x},${p.y} is unreachable`)
    }
    if (!L.props.some(p => ['grunt', 'hound', 'mage', 'boss'].includes(p.t))) bad.push('no enemies in the level')

    return { bad, have, floor: seen.size }
}

// ------------------------------------------------------------------- runner
await requireDevServer(url)
const browser = await launch()
const r = new Report('fpscheck')

console.log('\n--- level geometry ---')
for (let i = 0; i < LEVELS.length; i++) {
    const L = LEVELS[i]
    const { bad, have, floor } = auditLevel(L)
    r.check(`${L.name}: completable`, bad.length === 0,
        bad.length ? bad.join('; ') : `${floor} tiles, keys {${[...have].join('') || 'none'}}`)
}

// --- convoy harden (#10862): the roster escalates as you descend. Wolf3D's
// convoy grew guards → officers → SS; here each hall adds a shape (Hall I is
// bolts-and-teeth only, the occultist first joins the field in Hall II, Hall
// III keeps the full trio plus the Warden) and hardens what it fields: more
// bolts, faster shots back, more score per kill. The audit reads the level
// defs and the engine's own hardenStats — no copied numbers.
console.log('\n--- convoy harden ---')
{
    const shapes = i => new Set(LEVELS[i].props.filter(p => KINDS[p.t]).map(p => p.t))
    const [s1, s2, s3] = [shapes(0), shapes(1), shapes(2)]
    const count = (i, k) => LEVELS[i].props.filter(p => p.t === k).length
    r.check('Hall I fields no occultist', count(0, 'mage') === 0, `mage count=${count(0, 'mage')}`)
    r.check('Hall I fields only grunt + hound', [...s1].every(t => t === 'grunt' || t === 'hound'), `shapes={${[...s1]}}`)
    r.check('the occultist first joins the field in Hall II', count(1, 'mage') >= 1, `mage count=${count(1, 'mage')}`)
    r.check('Hall III keeps the full trio plus the Warden',
        count(2, 'grunt') > 0 && count(2, 'hound') > 0 && count(2, 'mage') > 0 && count(2, 'boss') === 1,
        `grunt=${count(2, 'grunt')} hound=${count(2, 'hound')} mage=${count(2, 'mage')} boss=${count(2, 'boss')}`)
    r.check('each descent adds a shape, never subtracts one',
        [...s1].every(t => s2.has(t)) && [...s2].every(t => s3.has(t)),
        `I={${[...s1]}} II={${[...s2]}} III={${[...s3]}}`)
    const [h1, h2, h3] = LEVELS.map(L => L.harden)
    r.check('Hall I is the baseline (no harden)', !h1, `harden=${JSON.stringify(h1)}`)
    r.check("harden is exactly the spec'd sets",
        !!h2 && h2.hp === 1.3 && h2.cool === 0.85 && h2.score === 1.5
        && !!h3 && h3.hp === 1.6 && h3.cool === 0.75 && h3.score === 2,
        `II=${JSON.stringify(h2)} III=${JSON.stringify(h3)}`)
    r.check('harden strictly ordered across halls (hp up, cool down, score up)',
        !!h2 && !!h3 && h2.hp < h3.hp && h2.cool > h3.cool && h2.score < h3.score,
        `II hp${h2?.hp} cool${h2?.cool} score${h2?.score} vs III hp${h3?.hp} cool${h3?.cool} score${h3?.score}`)
    r.check('the hp ladder is 14→18→22 (grunt) and 22→29→35 (mage)',
        hardenStats(KINDS.grunt, 'grunt', h2).hp === 18 && hardenStats(KINDS.grunt, 'grunt', h3).hp === 22
        && hardenStats(KINDS.mage, 'mage', h2).hp === 29 && hardenStats(KINDS.mage, 'mage', h3).hp === 35,
        `grunt ${KINDS.grunt.hp}→${hardenStats(KINDS.grunt, 'grunt', h2).hp}→${hardenStats(KINDS.grunt, 'grunt', h3).hp}, `
        + `mage ${KINDS.mage.hp}→${hardenStats(KINDS.mage, 'mage', h2).hp}→${hardenStats(KINDS.mage, 'mage', h3).hp}`)
    const w2 = hardenStats(KINDS.boss, 'boss', h2), w3 = hardenStats(KINDS.boss, 'boss', h3)
    r.check('the Warden never scales',
        w2.hp === 220 && w3.hp === 220 && w2.score === 3000 && w3.score === 3000
        && w2.coolBase === KINDS.boss.cool && w3.coolBase === KINDS.boss.cool,
        `boss hp ${w2.hp}/${w3.hp} score ${w2.score}/${w3.score} coolBase ${w2.coolBase}/${w3.coolBase}`)
    r.check('deeper kills pay more (the visible signal)',
        hardenStats(KINDS.grunt, 'grunt', h2).score === 150 && hardenStats(KINDS.grunt, 'grunt', h3).score === 200
        && hardenStats(KINDS.mage, 'mage', h3).score === 440,
        `grunt 100→150→200, mage H3 ${hardenStats(KINDS.mage, 'mage', h3).score}`)
}

// --- enemy locomotion frames (ART.md bar 2, #5531): a closing enemy used to
// slide in stand pose — the hound's single 'run' never cycled either. Every
// enemy kind must declare alternating run frames in SPRITE_META.
console.log('\n--- enemy walk cycle ---')
for (const k of ['grunt', 'hound', 'mage', 'boss']) {
    const f = SPRITE_META[k]?.frames || []
    r.check(`${k} declares a run cycle`, f.includes('run0') && f.includes('run1'), `frames=${JSON.stringify(f)}`)
}

const page = await openGame(browser, { url, hook: '__keepTest' })
const errors = []
page.on('pageerror', e => errors.push(e.message))
const fresh = async () => {
    await page.goto(url, { waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__keepTest, null, { timeout: 15000 })
    await page.waitForTimeout(250)
}
await fresh()

const st = () => page.evaluate(() => window.__keepTest.state())
const call = (fn, ...a) => page.evaluate(([f, args]) => window.__keepTest[f](...args), [fn, a])

// 1. Attract mode, and the lone-modifier rule the Mario check guards too.
await r.check('boots into attract mode', (await st()).mode === 'attract', `mode=${(await st()).mode}`)
await page.keyboard.press('Shift')
await page.waitForTimeout(150)
await r.check('lone Shift does not start the game', (await st()).mode === 'attract')
const padAttract = await page.locator('span:text-is("A")').count()
await r.check('gamepad hidden on the title screen', padAttract === 0, `found ${padAttract}`)

// 1b. The attract diorama lives (ART.md bar 6, #10799): the title runs the
// real sim against a ghost parked at the level start — enemies move, attack,
// die, and the keep gives its dead back after a rest. Driven by step() like
// §4 (exact, not a frame-rate lottery), then unfrozen for the sections after.
await call('freeze', true)
const demo = await page.evaluate(() => {
    const T = window.__keepTest
    const s0 = T.state()
    const out = { moved: false, attacked: false, died: false, rose: false, pans: false, kills0: s0.kills }
    let prev = T.list()
    const deadIds = new Set()
    let sawDead = false
    for (let i = 0; i < 1440; i++) {           // 24 s of title at 60 Hz
        T.step(1)
        if (i % 6) continue
        const cur = T.list()
        if (cur.some((e, j) => prev[j] && (Math.abs(e.x - prev[j].x) > 0.02 || Math.abs(e.y - prev[j].y) > 0.02))) out.moved = true
        if (cur.some(e => e.state === 'attack')) out.attacked = true
        for (const e of cur) if (e.state === 'dead') { sawDead = true; deadIds.add(e.id) }
        if (sawDead && cur.some(e => deadIds.has(e.id) && e.state !== 'dead')) out.rose = true
        prev = cur
    }
    const s = T.state()
    out.pans = Math.abs(s.ang - s0.ang) > 0.5
    out.died = sawDead || s.kills > s0.kills
    out.kills = s.kills
    out.mode = s.mode
    return out
})
await r.check('attract enemies move', demo.moved, JSON.stringify(demo))
await r.check('attract enemies attack', demo.attacked, JSON.stringify(demo))
await r.check('attract enemies die', demo.died, JSON.stringify(demo))
await r.check('the keep gives its dead back', demo.rose, JSON.stringify(demo))
await r.check('the title camera still pans', demo.pans, JSON.stringify(demo))
await r.check('the demo never leaves the title', demo.mode === 'attract', `mode=${demo.mode}`)
await call('freeze', false)

// 2. '?' opens the shared pause overlay (and the gamepad must stay hidden).
await page.keyboard.press('?')
await page.waitForTimeout(250)
// #4964.5 dropped the heading role from the CONTROLS header — the section is
// tagged instead. The mirror copy carries the same tags but lives OUTSIDE
// [data-help-body] (the body's previousElementSibling, aria-hidden), so
// '[data-help-body] [data-ctl="head"]' matches exactly one element: the
// visible header. Same reader shape as textfitcheck's #4964.5 gate (#10881).
const ctlHead = page.locator('[data-help-body] [data-ctl="head"]')
const overlayOpen = await ctlHead.isVisible().catch(() => false)
await r.check("'?' opens the pause overlay", overlayOpen)
await page.keyboard.press('?')
await page.waitForTimeout(200)
// Non-vacuous (#10881): the old heading locator matched nothing, so this row
// passed no matter what. Gate on overlayOpen — if the open row is red, the
// resumes row is red too, instead of passing on an absent overlay.
await r.check("'?' resumes", overlayOpen && !(await ctlHead.isVisible().catch(() => false)))

// 3. Start: real keypress leaves attract, music starts. (The gamepad law is
//    NOT testable on this page — see the phone probe below.)
await page.keyboard.press('ArrowRight')
await page.waitForTimeout(500)
let s = await st()
await r.check('a key starts the first hall', s.mode === 'play' && s.level === 0, `mode=${s.mode} level=${s.level}`)
await r.check('the demo left no residue in the run', s.score === 0 && s.ammo === 20 && s.health === 100 && s.kills === 0,
    `score=${s.score} ammo=${s.ammo} hp=${s.health} kills=${s.kills}`)
await r.check('dungeon music is playing', !!s.music?.playing && s.music.track === 'keep', JSON.stringify(s.music))
// The #290 pad law makes "gamepad shown during play" a PHONE test by
// construction: this page's own trusted keydowns (the '?' above, the
// ArrowRight that started the run) hide the pad — that hiding IS the design,
// so counting the pad on a keyboard-driven page can only ever see 0 (#10881's
// red row; the section-1 twin passes for the same reason, via visible=false on
// attract). The law's other half lives on a touch device: openGame's phone
// driver (hasTouch + isMobile) starts on a bare touchscreen tap — no keyboard
// is ever used on that page — so the pad must be on screen from the first
// frame of play. [data-vc="a"] is the sanctioned A-button tag (bdteachpad and
// cooptakes read it too).
const ppage = await openGame(browser, { url, hook: '__keepTest', touch: true, start: false, viewport: { width: 390, height: 844 } })
const cvBox = await ppage.locator('canvas').boundingBox()
await ppage.touchscreen.tap(cvBox.x + cvBox.width / 2, cvBox.y + cvBox.height / 2)
await ppage.waitForTimeout(500)
const pmode = await ppage.evaluate(() => window.__keepTest.state().mode)
await r.check('a bare tap starts the phone run', pmode === 'play', `mode=${pmode}`)
const padPhone = await ppage.locator('[data-vc="a"]').count()
await r.check('gamepad shown during play', padPhone > 0, `A buttons on the phone page: ${padPhone}`)
// #12456 face-verb law: the registry pad's two buttons read their verbs (RUN,
// MAP), never the letter they replace — the #11970/#11974 family, Frogger HOP
// precedent. The old pad declared label 'B' over ShiftLeft = run.
const bFace = (await ppage.locator('[data-vc="b"]').allTextContents()).map(t => t.trim())
const cFace = (await ppage.locator('[data-vc="c"]').allTextContents()).map(t => t.trim())
await r.check('the phone pad faces read their verbs, not letters',
    bFace.includes('RUN') && cFace.includes('MAP') && !bFace.includes('B'),
    `B={${bFace.join(',')}} MAP={${cFace.join(',')}}`)
await ppage.context().close()

// Audio: same spirit as audcheck — the analyser tap must show signal. Sampled as a
// max because a chiptune peak is discrete-note sampling luck, not a stable level.
let peak = 0
for (let i = 0; i < 14; i++) { peak = Math.max(peak, await call('peak')); await page.waitForTimeout(60) }
await r.check('audio engine outputs signal', peak > 0, `analyser peak ${peak}`)

const art = await call('art')
await r.check('art generated at runtime', art.sprites >= 20 && art.textures >= 10 && art.weapons === 3,
    `${art.sprites} sprites / ${art.textures} textures / ${art.weapons} guns`)
await r.check('run frames actually alternate pixels', Object.values(art.runCycle).every(n => n > 5),
    `run0-vs-run1 diff: ${JSON.stringify(art.runCycle)} (hound/mage stride only moves a few pixels — a decorative edit goes to 0)`)

// 3b. Tap-fire regression (found by keyboard playtest): a keydown+keyup that both
// land between two 60Hz samples used to be swallowed, so a quick tap did nothing.
{
    const pre = (await st()).ammo
    for (let i = 0; i < 3; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(500) }
    const post = (await st()).ammo
    await r.check('a quick tap still fires', post < pre, `bolts ${pre} -> ${post}`)
}

// 4. Deterministic simulation: freeze the loop, seed the RNG, drive update() by hand.
await call('freeze', true)
await call('seed', 20260117)
await call('setHealth', 9999)      // immortal while the geometry tests run

// 4a. Walls are walls. Facing east from the courtyard, the body radius stops you
// flush against the tile at x=10 — short of it, never through it.
await call('warp', 8.5, 19.5, 0)
await call('input', 'fwd', 1); await call('step', 150); await call('input', 'fwd', 0)
s = await st()
await r.check('cannot walk through a wall', s.x > 9.4 && s.x < 9.85, `x=${s.x.toFixed(2)} (limit 9.72)`)

// 4b. Walking north: through the courtyard door (which must slide open on push).
await call('warp', 5.5, 19.5, -Math.PI / 2)
await call('input', 'fwd', 1); await call('step', 200); await call('input', 'fwd', 0)
s = await st()
const door = s.doors.find(d => d.x === 5 && d.y === 11)
await r.check('forward movement works', s.y < 13, `y=${s.y.toFixed(2)}`)
await r.check('pushing a door opens it', !!door && door.open > 0.5, JSON.stringify(door))

// 4c. Locked doors refuse you, and name the key you are missing.
await call('warp', 17.5, 13.5, -Math.PI / 2)
await call('input', 'fwd', 1); await call('step', 90); await call('input', 'fwd', 0)
s = await st()
const gold = s.doors.find(d => d.x === 17 && d.y === 12)
await r.check('gold door stays shut without the key', !!gold && gold.open === 0, JSON.stringify(gold))
await r.check('and says so', /GOLD KEY/.test(s.msg), `msg="${s.msg}"`)

await call('give')
await call('input', 'fwd', 1); await call('step', 120); await call('input', 'fwd', 0)
s = await st()
const gold2 = s.doors.find(d => d.x === 17 && d.y === 12)
await r.check('gold door opens with the key', !!gold2 && gold2.open > 0.5, JSON.stringify(gold2))

// 4d. Mid-door frame (issue #106): while a door is between closed and open, the gap
// above the sinking panel must show the room beyond or opaque black — never the player's
// own near-side floor. The single DDA stops at the door, so without the recede those
// pixels keep the near floor the floor/ceiling pass drew. Stand in the courtyard facing
// the gatehouse door, whose far wall (14.5 tiles) is PAST FOG (13) — so a healthy gap is
// the recede's opaque black (lum ~0), while the bug leaves the bright near floor (~14).
// pixels() renders first, because fpscheck freezes the rAF loop and step() never draws.
{
    await call('warp', 8.5, 17.5, 0)                 // courtyard, facing door[0] at (11,17)
    await call('clearEnemies')                        // a billboard in the gap would read as non-floor
    const RW = 320, RH = 200
    const dist = 11 - 8.5                             // door near edge at x=11, player at x=8.5
    const lineH = RH / dist
    const y0 = RH / 2 - lineH / 2 + lineH * 0.9       // panel top of the 90%-open door
    const lum = v => 0.2126 * (v & 255) + 0.7152 * ((v >>> 8) & 255) + 0.0722 * ((v >>> 16) & 255)
    await call('setDoor', 0, 0.9)                     // pin mid-slide; pixels() renders the frozen state
    const b = await call('pixels')
    let t = 0, n = 0
    for (let y = RH / 2 + 1; y < y0; y++) for (let cx = 158; cx <= 162; cx++) { t += lum(b[y * RW + cx]); n++ }
    const gapLum = t / n
    await r.check('mid-door gap shows the room beyond, not near-side floor', gapLum < 6,
        `gap mean lum=${gapLum.toFixed(1)} (the bug leaves the near floor, ≈14, in view; the recede paints the far room or opaque black, so a healthy gap reads ~0)`)
}

// 4e. Ceiling is stone, not void (#3305 art pass): the vault bake must read as
// textured masonry near-field — the old #14151c flat fill gave the whole top of the
// frame ~19 mean lum with no relief, dissolving the wall-top edge (ART.md bar 3).
// Sample the near-ceiling band (rows 2–30 are ceiling at any column in the open
// courtyard; fog is irrelevant — these rows look almost straight up). Bright AND
// varied (ribs/seams), or a future re-bake back to flat soot goes red.
{
    await call('warp', 8.5, 17.5, 0)
    await call('clearEnemies')
    const RW = 320
    const lum = v => 0.2126 * (v & 255) + 0.7152 * ((v >>> 8) & 255) + 0.0722 * ((v >>> 16) & 255)
    const b = await call('pixels')
    const lums = []
    for (let y = 2; y < 30; y++) for (let x = 40; x <= 280; x++) lums.push(lum(b[y * RW + x]))
    const mean = lums.reduce((a, v) => a + v, 0) / lums.length
    const sd = Math.sqrt(lums.reduce((a, v) => a + (v - mean) ** 2, 0) / lums.length)
    await r.check('ceiling reads as stone vault, not void', mean >= 25 && sd >= 4,
        `near-ceiling mean lum=${mean.toFixed(1)} sd=${sd.toFixed(1)} (flat soot gives ~19 mean; the vault bake is ~50 with rib/seam relief)`)
}

// 4f. Smashed gates leave a scorched-arch trace: a dark charred lip hanging in the
// opening with an ember line along its lower edge — the scar of the batter. The
// raycaster passes through a broken gate (non-solid) and hits the wall behind it,
// so the framebuffer holds that far wall; the lip band sits on top of it. Break the
// courtyard door (door[0] at (11,17)) from 2.5 tiles while facing it and read the
// raw framebuffer: the lip and ember palette colors must be present in the band.
// The enemy/particle layers are cleared first so nothing else paints those colors.
{
    const RW = 320, RH = 200
    const { hex } = await import('../src/games/IronKeep/art.js')
    await call('warp', 8.5, 17.5, 0)            // courtyard, facing door[0] at (11,17)
    await call('clearEnemies')
    await call('breakDoor', 0)                   // the real play path — not a render stub
    await call('clearParts')                     // splinter billboards would paint over the lip
    const b = await call('pixels')              // pixels() renders the frozen state
    const lip = hex('#150c06'), ember = hex('#c97a2e')
    let lipN = 0, emberN = 0
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
        if (b[y * RW + x] === lip) lipN++
        else if (b[y * RW + x] === ember) emberN++
    }
    await r.check('a smashed gate leaves a scorched lip', lipN > 300 && emberN > 30,
        `lip=${lipN} ember=${emberN} — empty opening or a missing lip band goes red`)
}

// 5. Hitscan: three bolts into a legionary at close range must put him down.
await call('warp', 5.5, 19.0, -Math.PI / 2)
const gid = await call('spawn', 'grunt', 5.5, 16.0)
const byId = async (id) => (await call('list')).find(e => e.id === id)
const before = await byId(gid)
const scoreBefore = (await st()).score
for (let i = 0; i < 6; i++) { await call('shoot'); await call('step', 30) }
const after = await byId(gid)
s = await st()
await r.check('bolts wound and kill', before.state !== 'dead' && after.state === 'dead',
    `hp ${before.hp} -> ${after.hp} state=${after.state}`)
await r.check('a kill scores', s.score >= scoreBefore + 100, `score=${s.score}`)

// 6. Pickups.
const bolts = (await call('props')).find(p => p.kind === 'bolts' && !p.gone)
const ammoBefore = (await st()).ammo
await call('warp', bolts.x, bolts.y, 0)
await call('step', 4)
s = await st()
await r.check('walking over bolts resupplies', s.ammo > ammoBefore, `${ammoBefore} -> ${s.ammo}`)

// 7. Pathing without line of sight: a hound around a corner, woken by gunfire,
// must find the corridor door and come through it. Greedy steering fails here.
await call('setHealth', 9999)               // the keep is lethal; stay out of the tally
await call('warp', 3.5, 20.5, 0)
const hid = await call('spawn', 'hound', 13.5, 20.5)
const d0 = Math.hypot(13.5 - 3.5, 20.5 - 20.5)
await call('shoot')                       // noise wakes him; he still cannot see you
await call('step', 480)
const hd = await byId(hid)
const still = await st()
await r.check('still alive and in the same hall', still.mode === 'play' && still.level === 0, `mode=${still.mode}`)
const d1 = hd ? Math.hypot(hd.x - 3.5, hd.y - 20.5) : -1
await r.check('hound paths to you through a door with no LOS', hd && d1 < 3,
    `${d0.toFixed(1)} -> ${d1.toFixed(1)} tiles, awake=${hd?.awake}`)

// 7b. The Warden breaks down locked doors (#4067), and nothing else does.
// Reload Hall I first: 4c gave the player keys and opened the (17,12) gate, and
// doors stay open — this law needs the great hall genuinely sealed. Player parks
// inside; the gate at (10,6) is the barred one with corridor floor on both sides
// ((9,6) west, (11,6) east).
await call('gotoLevel', 0)
await call('setHealth', 9999)
await call('warp', 13.5, 6.5, Math.PI)
const gateOpen = async () => {
    const dd = (await st()).doors.find(d => d.x === 10 && d.y === 6)
    return dd || null
}

// Law: the horde is still locked out — a grunt outside the gold gate never
// opens it, and the horde field still treats the gate as a wall.
const qid = await call('spawn', 'grunt', 9.5, 6.5)
await r.check('the horde field still stops at the gold gate', (await call('fieldAt', 9, 6)) >= 32767,
    `field=${await call('fieldAt', 9, 6)}`)
await call('wake')
await call('step', 600)
let gd = await gateOpen()
await r.check('the horde never breaks a locked door', !!gd && gd.open === 0 && !gd.broken, JSON.stringify(gd))
const q = await byId(qid)
await r.check('…and never reaches the hall', q && Math.hypot(q.x - 13.5, q.y - 6.5) > 2, `d=${q?.x.toFixed(1)},${q?.y.toFixed(1)}`)

// The Warden reads the smash route: the same tile is reachable through the gate.
await r.check('the smash route crosses where the horde field stops',
    (await call('smashAt', 9, 6)) < 32767 && (await call('fieldAt', 9, 6)) >= 32767,
    `smash=${await call('smashAt', 9, 6)} field=${await call('fieldAt', 9, 6)}`)
const wid = await call('spawn', 'boss', 9.5, 6.5)
await call('wake')

// Wind-up is telegraphed, then the gate is gone.
let sawWindup = false, broke = false, windMsg = ''
for (let i = 0; i < 40 && !sawWindup; i++) {
    await call('step', 4)
    const w = await byId(wid)
    if (w && w.state === 'smash') { sawWindup = true; windMsg = (await st()).msg }
}
await r.check('the Warden winds up before the blow', sawWindup, `msg="${windMsg}"`)
await r.check('the battering is announced', /BATTERS THE GATE/.test(windMsg), `msg="${windMsg}"`)
for (let i = 0; i < 40 && !broke; i++) {
    await call('step', 6)
    gd = await gateOpen()
    broke = !!gd && gd.broken
}
await r.check('the gate splinters open', broke && gd.open >= 1 && gd.lock === null, JSON.stringify(gd))
await r.check('a broken gate is walkable', !(await call('solidAt', 10, 6)))

// …and the chase resumes through the gap.
for (let i = 0; i < 30; i++) {
    await call('step', 10)
    const w = await byId(wid)
    if (w && Math.hypot(w.x - 13.5, w.y - 6.5) < 3) break
}
const wEnd = await byId(wid)
await r.check('the Warden comes through after all', wEnd && wEnd.state !== 'dead'
    && Math.hypot(wEnd.x - 13.5, wEnd.y - 6.5) < 3, `d=${wEnd ? Math.hypot(wEnd.x - 13.5, wEnd.y - 6.5).toFixed(1) : 'gone'}`)

// Law: a Warden that can reach you on the horde route never touches a door —
// the *other* gold gate (17,12) was opened honestly by the key earlier, and
// no other door shows a breach.
const others = (await st()).doors.filter(d => d.broken)
await r.check('only the barred gate was broken', others.length === 1 && others[0].x === 10 && others[0].y === 6,
    JSON.stringify(others.map(d => [d.x, d.y])))

// 7c. (#4073) The batter stage: Hall III opens barred. Both gates of the black hall
// are iron-locked at level start, so the horde field dead-ends at the Warden and the
// smash route ends at the main gate — the batter beat fires in normal play. The iron
// key in the west vault keeps the quiet route honest: an open door is never battered.
await call('gotoLevel', 2)
await call('setHealth', 9999)
await call('seed', 4073)
const gateH3 = async (x, y) => (await st()).doors.find(d => d.x === x && d.y === y) || null

const cMain0 = await gateH3(12, 17), cShrine0 = await gateH3(16, 11)
await r.check('the black hall opens barred at both gates',
    !!cMain0 && cMain0.lock === 'L' && cMain0.open === 0 && !!cShrine0 && cShrine0.lock === 'L' && cShrine0.open === 0,
    JSON.stringify([cMain0, cShrine0]))
await r.check('the iron key waits in the west vault',
    (await call('props')).some(p => p.kind === 'keyIron' && p.x < 9 && p.y < 11 && !p.gone),
    JSON.stringify((await call('props')).filter(p => p.kind === 'keyIron').map(p => [p.x, p.y])))

// Park at the barred main gate: the field cannot reach the Warden, the smash route can.
await call('warp', 10.5, 17.5, 0)
await call('step', 10)
await r.check('the sealed hall dead-ends the horde field at the Warden',
    (await call('fieldAt', 15, 16)) >= 32767, `field=${await call('fieldAt', 15, 16)}`)
await r.check('the smash route reaches through the barred gate',
    (await call('smashAt', 15, 16)) < 32767 && (await call('fieldAt', 12, 17)) >= 32767,
    `smash=${await call('smashAt', 15, 16)} field(gate)=${await call('fieldAt', 12, 17)}`)
const cid = (await call('list')).find(e => e.kind === 'boss').id
const cB0 = await byId(cid)
await r.check('the Warden sentinels the barred main gate',
    !!cB0 && Math.hypot(cB0.x - 15.5, cB0.y - 16.5) < 1 && !cB0.awake,
    cB0 ? `at ${cB0.x},${cB0.y} awake=${cB0.awake}` : 'missing')

await call('wake')
let cWind = false, cBreak = false, cMsg = ''
for (let i = 0; i < 80 && !cWind; i++) {
    await call('step', 4)
    const w = await byId(cid)
    if (w && w.state === 'smash') { cWind = true; cMsg = (await st()).msg }
}
await r.check('blocked and woken, the Warden batters the main gate', cWind && /BATTERS THE GATE/.test(cMsg), `msg="${cMsg}"`)
for (let i = 0; i < 40 && !cBreak; i++) {
    await call('step', 6)
    const g = await gateH3(12, 17)
    cBreak = !!g && !!g.broken
}
const cMain1 = await gateH3(12, 17)
await r.check('the barred main gate splinters', !!cMain1 && !!cMain1.broken && cMain1.open >= 1 && cMain1.lock === null, JSON.stringify(cMain1))
await r.check('the breach is walkable', !(await call('solidAt', 12, 17)))
let cRe = false
for (let i = 0; i < 30 && !cRe; i++) {
    await call('step', 10)
    const w = await byId(cid)
    cRe = !!w && Math.hypot(w.x - 10.5, w.y - 17.5) < 3
}
await r.check('the Warden pours through the breach', cRe, 'warden never reached the gate mouth')
const cShrine1 = await gateH3(16, 11)
await r.check('the shrine gate stays barred (the breach already feeds the chase)',
    !!cShrine1 && !cShrine1.broken && cShrine1.lock === 'L', JSON.stringify(cShrine1))

// The quiet route is honoured: doors standing open are never battered — the Warden
// walks the opened gate instead (the key route is a choice, not a missed feature).
await call('gotoLevel', 2)
await call('setHealth', 9999)
await call('seed', 4073)
await call('openAll')
await call('wake')
const qid2 = (await call('list')).find(e => e.kind === 'boss').id
let cWind2 = false, cQuiet = false
for (let i = 0; i < 120 && !cQuiet && !cWind2; i++) {
    await call('step', 4)
    const w = await byId(qid2)
    if (w && w.state === 'smash') cWind2 = true
    cQuiet = !!w && Math.hypot(w.x - 3.5, w.y - 18.5) < 6
}
await r.check('an open gate is never battered — the quiet route walks it', !cWind2 && cQuiet,
    `windup=${cWind2} reached=${cQuiet}`)
await r.check('the quiet hall keeps every lock on its gates',
    (await st()).doors.every(d => !d.broken), JSON.stringify((await st()).doors.filter(d => d.broken).map(d => [d.x, d.y])))

// 7d. Secret seams (#10782): Wolf3D's bump-the-wall economy. The seam in the
// courtyard at (3,13) wears the courtyard's brick until a blocked move opens
// it; the pocket behind pays bolts. The geometry half proves the same seam is
// shut-to-the-eye and gate-safe on the map; this proves the BODY opens it.
await call('gotoLevel', 0)
await call('setHealth', 9999)
await call('warp', 3.5, 14.6, -Math.PI / 2)
await call('step', 4)
await r.check('the seam reads as wall until bumped', (await call('solidAt', 3, 13)) === true,
    `solidAt(3,13)=${await call('solidAt', 3, 13)}`)
await call('setAmmo', 100)
let sSeamOpen = false, sSeamMsg = ''
for (let i = 0; i < 40 && !sSeamOpen; i++) {
    await call('input', 'fwd', 1)
    await call('step', 3)
    const ss = await st()
    if (ss.secretsOpen === 1) { sSeamOpen = true; sSeamMsg = ss.msg }
}
await call('input', 'fwd', 0)
await r.check('bumping the seam opens a hidden passage',
    sSeamOpen && !(await call('solidAt', 3, 13)), `open=${sSeamOpen} solidAt=${await call('solidAt', 3, 13)}`)
await r.check('the passage is announced', /HIDDEN PASSAGE/.test(sSeamMsg), `msg="${sSeamMsg}"`)
await call('input', 'fwd', 1)
await call('step', 40)
await call('input', 'fwd', 0)
const sPkt = await st()
await r.check('the pocket pays out', sPkt.ammo >= 114 && sPkt.y < 13.5,
    `ammo=${sPkt.ammo} (100+14 bolts) y=${sPkt.y.toFixed(1)}`)

// §8 below assumes Hall I (its exit warp and next-hall check) — restore it.
await call('gotoLevel', 0)

// 8. The exit ends the hall and loads the next one.
await call('setHealth', 9999)
await call('warp', 26.5, 7.5, 0)
await call('input', 'fwd', 1); await call('step', 60); await call('input', 'fwd', 0)
s = await st()
await r.check('touching the exit clears the hall', s.mode === 'clear', `mode=${s.mode}`)
await call('step', 200)
s = await st()
await r.check('next hall loads', s.level === 1 && s.mode === 'play', `level=${s.level} mode=${s.mode}`)

// 9. Death costs a life and restarts the hall; the last one is game over.
const livesBefore = (await st()).lives
await call('setHealth', 5); await call('hurt', 50)
await r.check('damage to zero starts the death', (await st()).mode === 'dying')
await call('step', 120)
s = await st()
await r.check('a life is spent and the hall restarts',
    s.mode === 'play' && s.lives === livesBefore - 1 && s.health === 100,
    `mode=${s.mode} lives=${livesBefore}->${s.lives} hp=${s.health}`)
for (let i = 0; i < 5 && (await st()).mode !== 'dead'; i++) {
    await call('setHealth', 1); await call('hurt', 50); await call('step', 150)
}
await r.check('out of lives is game over', (await st()).mode === 'dead')
await page.keyboard.press('Space')
await page.waitForTimeout(200)
await r.check('game over returns to the title', (await st()).mode === 'attract')

// 10. The finale: the Warden must wake when it sees you, be killable by the
// lancer, and the last exit must end the game rather than hang on the fanfare.
// (#4073: the Warden now sentinels just inside the barred main gate, so the
// finale parks east of it and faces west — bolt direction follows the view.)
await call('freeze', true)
await call('gotoLevel', 2)
await call('setHealth', 9999)
await call('give')
await call('seed', 5150)
const boss = (await call('list')).find(e => e.kind === 'boss')
await r.check('the black hall has a warden', !!boss, boss ? `hp=${boss.hp}` : 'missing')
await call('warp', 18.5, 16.5, Math.PI)
await call('step', 40)
const bwake = (await byId(boss.id))
await r.check('the warden wakes when it sees you', !!bwake && bwake.awake, `awake=${bwake?.awake}`)
await call('setWeapon', 2)
let bstate = bwake
for (let i = 0; i < 16 && bstate.state !== 'dead'; i++) {
    await call('shoot'); await call('step', 70)
    bstate = await byId(boss.id)
}
await r.check('the warden dies to the lancer', bstate.state === 'dead', `hp=${bstate.hp}`)
s = await st()
await r.check('slaying it scores like a finale', s.score >= 3000, `score=${s.score}`)
await call('warp', 30.5, 6.5, 0)
await call('input', 'fwd', 1); await call('step', 60); await call('input', 'fwd', 0)
await r.check('the last door opens the way out', (await st()).mode === 'clear')
await call('step', 220)
s = await st()
await r.check('the game ends (no hang on the fanfare)', s.mode === 'win', `mode=${s.mode}`)

// 11. Frame budget for the software renderer (320x200, unwarmed).
await page.keyboard.press('Space')      // win screen -> title
await call('start')
await call('freeze', false)
await page.waitForTimeout(1500)
const perf = await call('perf')
await r.check(`renders under ${maxMs}ms/frame`, perf.avg < maxMs, `avg=${perf.avg}ms max=${perf.max}ms over ${perf.n} frames`)

// 11b. Convoy harden runtime (#10862): a fresh Hall III fields every shape
// above its gatehouse baseline — and the Warden at exactly his signature 220.
// The DEV spawn hook hardens like its hall, so the harness sees the same world
// the player does. Pure load-time reads: no sim step needed, hp is set at spawn.
await call('freeze', true)
await call('gotoLevel', 2)
const hall3 = await call('list')
const baseline = { grunt: KINDS.grunt.hp, hound: KINDS.hound.hp, mage: KINDS.mage.hp }
const fielded = hall3.filter(e => e.kind in baseline)
const hardened = fielded.filter(e => e.hp > baseline[e.kind])
const warden3 = hall3.find(e => e.kind === 'boss')
await r.check('every live Hall III shape is above its gatehouse baseline',
    fielded.length >= 9 && hardened.length === fielded.length,
    `${hardened.length}/${fielded.length} above baseline; hp seen: ${[...new Set(fielded.map(e => e.hp))].sort((a, b) => a - b).join(',')}`)
await r.check('the Warden keeps his signature 220', !!warden3 && warden3.hp === KINDS.boss.hp, `hp=${warden3?.hp}`)
const sid = await call('spawn', 'grunt', 8.5, 18.5)
const sHard = await byId(sid)
const wantHp = hardenStats(KINDS.grunt, 'grunt', LEVELS[2].harden).hp
await r.check('the DEV spawn hardens like its hall', sHard && sHard.hp === wantHp,
    `spawned hp=${sHard?.hp} (Hall III grunt baseline ${KINDS.grunt.hp}, hardened ${wantHp})`)
await call('gotoLevel', 0)

// 12. The tap that starts a phone run must not fire (#10880, honest gap
// IronKeep#0): onTouchStart flips attract to play, and the same tap's
// touchend used to read as a fire tap — every phone run began at 19/20
// bolts with one shot already spent into the courtyard wall. The keyboard
// start never had the leak (onKeyDown returns before applyKey, so the
// starting key maps to no action); touch now carries the same law. Fresh
// page, real CDP touch, both halves proven: the starting tap leaves a full
// 20/20, and the next tap fires.
await fresh()
{
    const box = await page.locator('canvas').boundingBox()
    const cdp = await page.context().newCDPSession(page)
    const tap = async () => {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 9 }] })
        await page.waitForTimeout(60)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    await tap()
    await page.waitForTimeout(300)
    let ts = await st()
    await r.check('a tap starts the first hall', ts.mode === 'play' && ts.level === 0, `mode=${ts.mode} level=${ts.level}`)
    await r.check('the starting tap does not fire a bolt', ts.ammo === 20, `ammo=${ts.ammo}`)
    // let the crossbow's 0.42 s cooldown lapse, so the second tap's shot is never
    // eaten by cool — a cooldown-eaten shot passes `ammo === 19` for the wrong reason
    await page.waitForTimeout(250)
    await tap()
    await page.waitForTimeout(300)
    ts = await st()
    await r.check('the next tap fires', ts.ammo === 19, `ammo=${ts.ammo}`)
}

// 13. The automap (#12456): Wolf3D's recall surface for a key-gated maze.
//     Closed and blank on a fresh run; M and Tab toggle it (edge-latched, so a
//     held key cannot flap it); walking reveals floor AND wall faces through
//     the per-step LOS disc; the open map holds the frame budget; and a
//     sleeper that sees the player cries its alert (the wake-cry counter).
console.log('\n--- automap ---')
{
    // Static half first (Frogger #12436 precedent): the shell floors the stick
    // well, and the registry pad says the game's own verbs.
    const { readFileSync } = await import('node:fs')
    const shell = readFileSync(new URL('../src/games/IronKeep/index.jsx', import.meta.url), 'utf8')
    r.check('STICK-WELL: the shell floors the invisible stick zone on the iron board',
        /<VirtualControls[^>]*stickWell/.test(shell), '#12456, #11129/#11301/#12436 family')
    const reg = readFileSync(new URL('../src/config/games.js', import.meta.url), 'utf8')
    const ri = reg.indexOf("path: '/ironkeep'")
    const entry = reg.slice(ri, reg.indexOf('path:', ri + 10))
    r.check('FACE-VERB: the /ironkeep pad reads RUN and never the letter B; MAP rides the game-side face',
        entry.includes("label: 'RUN'") && !/label:\s*'B'/.test(entry)
        && /thirdAction=\{\{ label: 'MAP', code: 'KeyM' \}\}/.test(shell),
        '#12456, #11970/#11974 family (the stick layout renders only pad.buttons[0] as B)')
    // #12498: the map frame is a wide-viewport law — the growth rule is
    // gated, so the 844px landscape (#12483) and 390px portrait (#12456)
    // stages keep their measured reserves.
    r.check('MAP-FRAME: the stage growth is gated to wide viewports — phones keep the reserve',
        /@media \(min-width: 900px\)\s*\{\s*\.ik-stage\.ik-mapframe/.test(shell),
        'the map owns the frame on desktop only; phones stay as shipped')
    await fresh()
    let ms = await st()
    await r.check('the map starts closed and blank', ms.mode === 'attract' && ms.mapOpen === false && ms.explored === 0,
        `mode=${ms.mode} mapOpen=${ms.mapOpen} explored=${ms.explored}`)
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(400)
    await page.keyboard.press('KeyM')
    await page.waitForTimeout(150)
    let mop = await st()
    await r.check('M opens the map', mop.mapOpen === true)
    // #12492: the fine-pointer half — a desktop with M and Tab keeps the
    // keyboard hint; the phone half below proves the coarse-pointer twin.
    await r.check('the desktop header keeps the keyboard hint', mop.mapHint === 'M / TAB: CLOSE',
        `hint=${mop.mapHint}`)
    await page.keyboard.press('Tab')
    await page.waitForTimeout(150)
    await r.check('Tab closes it again', (await st()).mapOpen === false)
    await page.keyboard.down('ArrowUp')
    await page.waitForTimeout(900)
    await page.keyboard.up('ArrowUp')
    await page.waitForTimeout(250)
    ms = await st()
    await r.check('walking reveals the keep — floor and wall faces', ms.explored > 20 && ms.exploredWalls > 0,
        `explored=${ms.explored} walls=${ms.exploredWalls}`)
    await page.keyboard.press('KeyM')
    await page.waitForTimeout(500)
    ms = await st()
    await r.check('the open map holds the frame budget', ms.mapOpen && ms.frameMs < 12,
        `mapOpen=${ms.mapOpen} frameMs=${ms.frameMs}`)
    // #12498: the desktop map owns the frame — the open map grows the stage
    // toward the frame (Wolf3D's map fills the screen), and closing it hands
    // the stage back. Measured on the real page, not guessed.
    const openBox = await page.locator('canvas').boundingBox()
    await r.check('the desktop map grows the stage toward the frame',
        openBox !== null && openBox.width >= 720,
        openBox ? `${Math.round(openBox.width)}x${Math.round(openBox.height)}` : 'no box')
    await page.keyboard.press('KeyM')
    await page.waitForTimeout(150)
    const closedBox = await page.locator('canvas').boundingBox()
    await r.check('…and the closed map hands the stage back',
        closedBox !== null && closedBox.width < openBox.width - 60,
        closedBox ? `${Math.round(closedBox.width)}x${Math.round(closedBox.height)}` : 'no box')
    // wake-cry, controlled scene: one sleeper, one clear line of sight.
    await call('freeze', true)
    await call('clearEnemies')
    const s0 = await st()
    let spot = null
    for (const [dx, dy, a] of [[3, 0, 0], [-3, 0, Math.PI], [0, 3, Math.PI / 2], [0, -3, -Math.PI / 2]]) {
        const x = s0.x + dx, y = s0.y + dy
        if (await call('solidAt', x, y)) continue
        if (!(await call('los', s0.x, s0.y, x, y))) continue
        spot = [x, y, a]
        break
    }
    const c0 = (await st()).cries
    if (spot) {
        await call('warp', s0.x, s0.y, spot[2])
        await call('spawn', 'grunt', spot[0], spot[1])
    }
    await call('step', 20)
    const c1 = (await st()).cries
    await r.check('a sleeper that sees the player cries its alert', spot !== null && c1 === c0 + 1,
        `spot=${spot ? 'yes' : 'no'} cries ${c0} -> ${c1}`)
    await call('freeze', false)
    // #12492: the phone half. A coarse-pointer device has no M and no Tab —
    // the pad's MAP face is the only verb that closes the map, so the header
    // must name it. Fresh touch page (no keyboard ever): bare tap starts the
    // run, the MAP face opens it, and the line the player reads is MAP: CLOSE.
    const hpage = await openGame(browser, { url, hook: '__keepTest', touch: true, start: false, viewport: { width: 390, height: 844 } })
    const hBox = await hpage.locator('canvas').boundingBox()
    await hpage.touchscreen.tap(hBox.x + hBox.width / 2, hBox.y + hBox.height / 2)
    await hpage.waitForTimeout(500)
    // The floating stick well (z-40, left half) covers the face diamond's left
    // edge at 390x844 — a real thumb lands on the exposed right side, so the
    // tap goes there by coordinate, not at the element centre.
    const mapFace = await hpage.locator('[data-vc="c"]').first().boundingBox()
    await hpage.touchscreen.tap(mapFace.x + mapFace.width - 12, mapFace.y + mapFace.height / 2)
    await hpage.waitForTimeout(250)
    const hs = await hpage.evaluate(() => window.__keepTest.state())
    await r.check('the phone map header reads the pad verb, not M / TAB',
        hs.mode === 'play' && hs.mapOpen === true && hs.mapHint === 'MAP: CLOSE',
        `mode=${hs.mode} mapOpen=${hs.mapOpen} hint=${hs.mapHint}`)
    // #12498: the phone stage does NOT grow with the map — the map frame is
    // a wide-viewport law; the 390px portrait keeps the 15rem reserve, so
    // the pad band stays honest across the toggle.
    const hOpenBox = await hpage.locator('canvas').boundingBox()
    await r.check('the phone map does not grow the stage — the reserve stays',
        hBox !== null && hOpenBox !== null
        && Math.abs(hOpenBox.width - hBox.width) <= 2 && Math.abs(hOpenBox.height - hBox.height) <= 2,
        hBox && hOpenBox ? `${Math.round(hBox.width)}→${Math.round(hOpenBox.width)} CSS px` : 'no box')
    await hpage.context().close()
}

// 14. The landscape stage (#12483 round 3): the 15rem chrome reserve was tuned
//     for the portrait pad stack, so a phone-landscape shell letterboxed the
//     keep into a 197x150 stamp — status bar unreadable, dead margin either
//     side, the shell title sitting on its frame. The stage must own the shell
//     it sits in: reserve drops to the measured landscape pad band (~10.5rem)
//     under a 540px-tall landscape shell, and the chrome dodge keeps the shell
//     header off the frame. Portrait and desktop keep the 15rem line.
console.log('\n--- landscape stage ---')
{
    const lpage = await openGame(browser, { url, hook: '__keepTest', viewport: { width: 844, height: 390 } })
    await lpage.waitForTimeout(400)
    const box = await lpage.locator('canvas').boundingBox()
    r.check('the landscape stage fills the shell, not a stamp',
        box !== null && box.width >= 280 && box.height >= 200,
        box ? `${Math.round(box.width)}x${Math.round(box.height)}` : 'no box')
    r.check('the landscape stage dodges the shell header', box !== null && box.y >= 50,
        box ? `y=${Math.round(box.y)}` : 'no box')
    await lpage.close()
}

await r.check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await page.screenshot({ path: 'scripts/.shots/keep-play.png' })

await r.exit(browser)
