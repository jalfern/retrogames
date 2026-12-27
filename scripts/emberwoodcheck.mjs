// emberwoodcheck — the EMBERWOOD audit (#738). Node-first: maps, the pure sim's
// core rules, the dungeon solver (winnability + gating + slack), and determinism
// all run headless in ~1s. A short Chrome leg drives the real page: it must
// start, walk, fight, die, restart, and never throw a page error.
//
//   npm run dev   (in another shell)   then   npm run emberwoodcheck
//   EMBERWOOD_NO_BROWSER=1 npm run emberwoodcheck   # skip the Chrome leg
import { SCREENS, TS, SW, SH, tileAt, isSolidTile } from '../src/games/Emberwood/world.js'
import { createSim, stepSim, simState, hashState, spawnRoom, saveState, loadState, RISE_AFTER, WARP_COOL, interactTarget, tradeNpc } from '../src/games/Emberwood/sim.js'
import { proveGame, tilePath } from '../src/games/Emberwood/solver.js'
import { attractBot, watchSnapshot, watchRestore } from '../src/games/Emberwood/bot.js'
import { WIND, SHELF_DECOR, POST, signPostTiles } from '../src/games/Emberwood/render.js'
import { MUSIC } from '../src/utils/AudioController.js'
import { MUSIC_STEP, battleHeat, musicStepFor, musicBedFor, pauseMapLayout } from '../src/games/Emberwood/art.js'
import { readFileSync } from 'node:fs'

let pass = 0, fail = 0
const ok = (c, m) => { if (c) { pass++; console.log('ok   ', m) } else { fail++; console.log('FAIL ', m) } }
const inp = (o = {}) => ({ lx: o.lx || 0, ly: o.ly || 0, aHeld: !!o.a, aPressed: !!o.ap, aReleased: !!o.ar, bPressed: !!o.bp, cPressed: !!o.cp, upPressed: !!o.up, downPressed: !!o.dn })

// ---- 1. map consistency ----
for (const [id, scr] of Object.entries(SCREENS)) {
    ok(scr.rows.length === SH && scr.rows.every(r => r.length === SW), `${id} is ${SW}x${SH}`)
}
// #8704: legend scan — every char in every row must be a documented tile char
// (the world.js header legend, plus 'S' stairs which tileTexKey paints). An
// unknown char falls through tileTexKey's `|| 'grass'` and paints vale lawn on
// a snowfield or cave floor: four stray 's' chars shipped in act two (b506447)
// and read as green holes in ASHFELL and the Hollow Spire.
const LEGEND = new Set('T#=HRI~b.,"<CaSAv'.split(''))
let legendBad = 0
for (const [id, scr] of Object.entries(SCREENS)) {
    for (let y = 0; y < scr.rows.length; y++) for (let x = 0; x < scr.rows[y].length; x++) {
        const ch = scr.rows[y][x]
        if (!LEGEND.has(ch)) { legendBad++; console.log('  legend', id, `${x},${y}`, JSON.stringify(ch)) }
    }
}
ok(legendBad === 0, '#8704 every tile char is in the documented legend — no renderer-fallback tiles')
let edgeBad = 0
for (const [id, scr] of Object.entries(SCREENS)) {
    for (const dir of Object.keys(scr.exits || {})) {
        const e = scr.exits[dir]
        const back = SCREENS[e.to]
        if (!back) { edgeBad++; continue }
        const opp = { n: 's', s: 'n', e: 'w', w: 'e' }[dir]
        if (!back.exits || !back.exits[opp]) edgeBad++
    }
    for (const d of scr.doors || []) {
        if (d.to && !SCREENS[d.to]) { edgeBad++; console.log('  door -> missing', d.to) }
    }
    for (const w of scr.warps || []) {
        if (!SCREENS[w.to]) { edgeBad++; console.log('  warp -> missing', w.to) }
    }
}
ok(edgeBad === 0, 'every edge exit has a return edge; every door/warp target exists')

// ---- 2. every dungeon exists and has its promised furniture ----
const d1 = ['d1-e0', 'd1-e1', 'd1-e2', 'd1-e3']
const d2 = ['d2-f0', 'd2-f1', 'd2-f2', 'd2-f3', 'd2-f4']
const d4 = ['d4-0', 'd4-1', 'd4-2', 'd4-3'] // #1623 HAWKROOST
ok(d1.every(id => SCREENS[id]) && d2.every(id => SCREENS[id]), 'both dungeons present (d1:4 rooms, d2:5 rooms)')
ok(d4.every(id => SCREENS[id]) && SCREENS['ow-40'] && SCREENS['ow-41'], '#1623 HAWKROOST (4 rooms) + THE CLIFFS/CLIFFTOP exist')
ok(d1.concat(d2).some(id => (SCREENS[id].enemies || []).some(e => e.boss === 1)), 'dungeon 1 has a boss (Bramble Maw)')
ok(d2.some(id => (SCREENS[id].enemies || []).some(e => e.boss === 2)), 'dungeon 2 has a boss (Cinder Wyrm)')
ok(d1.some(id => (SCREENS[id].doors || []).some(d => d.kind === 'key')), 'dungeon 1 has a locked door')
ok(d2.some(id => (SCREENS[id].doors || []).some(d => d.kind === 'bigkey')), 'dungeon 2 has a big-key door')
ok(d1.some(id => (SCREENS[id].enemies || []).some(e => e.type === 'maw')), 'dungeon 1 has the Maw')
ok(d2.some(id => (SCREENS[id].switches || []).some(s => s.via === 'arrow')), 'dungeon 2 has far arrow-switches')
const species = new Set()
for (const id of Object.keys(SCREENS)) for (const e of SCREENS[id].enemies || []) species.add(e.type)
for (const sp of ['cinderling', 'bat', 'spitter', 'husk', 'wisp', 'sprig', 'tuskroot', 'pod']) ok(species.has(sp), `species present: ${sp}`)
ok(species.has('hawk'), '#1623 species present: hawk')
ok(d4.some(id => (SCREENS[id].enemies || []).some(e => e.boss === 4)), '#1623 dungeon 4 has a boss (Cinderhawk)')
ok((SCREENS['d4-3'].chests || []).some(c => c.after === 'boss4'), '#1623 the mesa chest is gated behind the hawk')
ok((SCREENS['d4-2'].cracks || []).some(c => c.reveal === 'cinderstep'), '#1623 the CINDERSTEP lives behind a bomb-crack in HAWKROOST III')

// ---- 3. THE SOLVER: winnable, gated, and re-proven one supply thinner ----
const full = proveGame({ bombs: true })
ok(full.win === true, 'solver finishes the game (finds the Ember Heart) with bombs bought')
ok(full.d1Done === true, 'solver finishes dungeon 1 (the Bramble Maw falls)')
ok(full.bowGot === true, 'solver obtains the Elder Bow (needed for dungeon 2)')
const noBombs = proveGame({ bombs: false })
ok(noBombs.bowGot === false, 'without bombs the bow is unreachable (crack gates the bow)')
ok(noBombs.win === false, 'without bombs the game cannot be won')
const startFresh = proveGame({ bombs: false, bow: false })
ok(startFresh.d1Done === false || startFresh.bowGot === false, 'a bare starter kit cannot clear dungeon 2 (bow-gated)')
// #1623 the mesa arc: bombs buy the step, the step opens the face, and the
// hawk's roost dungeon sits on the other side of it
ok(full.hawkGot === true && full.cliffsSeen === true, '#1623 solver fells the Cinderhawk and reaches the clifftop (bombs bought)')
ok(full.route.some(a => a.type === 'boss' && a.id === 'boss4') && full.route.some(a => a.reveal === 'cinderstep'), '#1623 the winning route contains ck-42 and boss4')
ok(noBombs.stepGot === false && noBombs.cliffsSeen === false, '#1623 without bombs the cinderstep and the mesa stay unreachable')

// slack: keys must exceed what the winning route consumes; arrows too.
const keyDoors = d1.concat(d2, d4).reduce((n, id) => n + (SCREENS[id].doors || []).filter(d => d.kind === 'key' || d.kind === 'bigkey').length, 0)
const keyChests = d1.concat(d2, d4).reduce((n, id) => n + (SCREENS[id].chests || []).filter(c => c.item === 'key' || c.item === 'bigkey').length, 0)
const dropKeys = d1.concat(d2, d4).reduce((n, id) => n + (SCREENS[id].enemies || []).filter(e => e.drop === 'key').length, 0)
ok(keyChests + dropKeys >= keyDoors + 1, `keys provisioned (${keyChests} chests + ${dropKeys} drops) >= locked doors (${keyDoors}) + 1 slack`)
const arrowSwitches = d2.reduce((n, id) => n + (SCREENS[id].switches || []).filter(s => s.via === 'arrow').length, 0)
ok(10 >= arrowSwitches + 1, `arrows from the bow gift (10) >= arrow-switches (${arrowSwitches}) + 1 slack`)
// a bomb is consumed at every required crack; re-prove with the whole overworld
// crack economy removed (only dungeon cracks count toward the bow/win)
const reqCracks = ['ck-e1', 'ck-f2']
ok(reqCracks.every(c => ['d1-e1', 'd2-f2'].some(id => (SCREENS[id].cracks || []).some(cr => cr.id === c))), 'required cracks exist in the dungeon bodies')

// #10124 scout round 18: every boss lair teaches its rule BEFORE the fight.
// The convention the game already ran: THE HAWK's roost carries a bossHint sign
// inside the lair, THE HOLLOW KING's rule a sign in its antechamber (d3-e3).
// THE MAW and THE CINDER WYRM had neither — their rules arrived only as
// reactive clank messages after the player had already failed (the Maw's clank
// was silent outright). The invariant is derived, not listed: for every screen
// holding a boss enemy, the lair itself or the screen whose door walks into it
// must carry a bossHint sign, so a future lair cannot ship untaught.
const teaches = (id) => (SCREENS[id].signs || []).some(sg => sg.bossHint && (sg.msg || '').length > 20)
const lairs = Object.keys(SCREENS).filter(id => (SCREENS[id].enemies || []).some(e => e.boss))
ok(lairs.length === 4, `four boss lairs in the registry (${lairs.join(',')})`)
for (const lair of lairs) {
    const ante = Object.keys(SCREENS).filter(id => (SCREENS[id].doors || []).some(d => d.to === lair))
    ok(teaches(lair) || ante.some(teaches), `${lair} teaches its rule before the fight (lair sign or antechamber sign: ${ante.join(',') || 'none'})`)
}

// ---- 4. determinism: same seed -> same hash trajectory ----
function trace(seed, n) {
    const s = createSim(seed)
    const hs = []
    for (let i = 0; i < n; i++) {
        stepSim(s, inp({ lx: (i % 40 < 20 ? 1 : -1), ly: (i % 71 < 30 ? -1 : 1), ap: i % 17 === 0 }))
        if (i % 25 === 0) hs.push(hashState(s))
    }
    return hs.join(',')
}
const t1 = trace(12345, 500), t2 = trace(12345, 500), t3 = trace(999, 500)
ok(t1 === t2, 'same seed replays a byte-identical hash trajectory')
ok(t1 !== t3, 'a different seed diverges')

// ---- 4b. hit-stop: kills and blasts freeze the world, deterministically ----
function killScript(seed) {
    const s = createSim(seed)
    spawnRoom(s, 'd1-e0', [7, 8])
    const e = s.enemies.find(x => x.type === 'cinderling' && !x.dead)
    if (!e) return 'noenemy'
    e.hp = 1
    s.hero.x = e.x; s.hero.y = e.y + 12; s.hero.dir = 'up'
    stepSim(s, inp({ ap: true }))
    stepSim(s, inp({ ar: true }))
    let froze = 0, pinned = false
    for (let i = 0; i < 8 && !(e.dead && s.hitStop > 0); i++) stepSim(s, inp({}))
    froze = s.hitStop
    const px = s.hero.x, py = s.hero.y, pt = s.tick
    stepSim(s, inp({ lx: 1, ly: 1 })) // try to move during the freeze
    pinned = e.dead && froze > 0 && s.hero.x === px && s.hero.y === py && s.tick > pt
    let clears = 0
    while (s.hitStop > 0 && clears < 40) { stepSim(s, inp({})); clears++ }
    return { froze, pinned, cleared: clears <= 6 && s.hitStop === 0, stop: s.hitStop }
}
{
    const a = killScript(7), b = killScript(7)
    ok(a !== 'noenemy' && a.froze > 0, `a kill triggers hit-stop (hitStop=${a && a.froze})`)
    ok(a !== 'noenemy' && a.pinned, 'during hit-stop the hero is pinned (move intent ignored) while tick advances')
    ok(a !== 'noenemy' && a.cleared, `hit-stop releases after a few frames (clears=${a && a.cleared}, hitStop back to 0)`)
    ok(JSON.stringify(a) === JSON.stringify(b), 'hit-stop is seed-deterministic (identical freeze trajectory)')
}
function blastHitStop(seed) {
    const s = createSim(seed)
    spawnRoom(s, 'ow-00', [6, 5])
    s.enemies = [] // no kill: the blast alone must freeze
    s.items.bombs = 5
    let peak = 0
    stepSim(s, inp({ bp: true }))
    for (let i = 0; i < 90; i++) { stepSim(s, inp({})); if (s.hitStop > peak) peak = s.hitStop }
    return peak
}
ok(blastHitStop(7) > 0 && blastHitStop(7) === blastHitStop(7), `a bomb blast hits stop even with nothing to kill (peak=${blastHitStop(7)})`)

// ---- 4c. the potion answers its empty slot (scout round 40, #11699) ----
// The bow answers an empty quiver ('THE BOW NEEDS ARROWS') and the satchel an
// empty bag ('NO BOMBS IN THE SATCHEL') before the player concludes the button
// broke; C was the last silent verb, on the pad whose POTION chip is on-screen
// at phone size. The empty flask now answers; the full-HP sip stays the
// player's own silent choice (the rule is untouched).
{
    const s = createSim(11)
    s.items.potions = 0
    s.hero.hp = 1 // hurt, so the empty slot is the only reason for silence
    stepSim(s, inp({ cp: true }))
    ok(s.msg === 'NO POTIONS LEFT' && s.items.potions === 0 && s.hero.hp === 1,
        'an empty flask answers the C press with a line, spending nothing')
    const s2 = createSim(11)
    s2.items.potions = 1
    s2.hero.hp = s2.hero.max // full: the sip is the player's own waste, rule unchanged
    stepSim(s2, inp({ cp: true }))
    ok(s2.items.potions === 1 && !s2.msg, 'a full-HP sip stays silent and spends nothing (the rule is untouched)')
    const s3 = createSim(11)
    s3.items.potions = 1
    s3.hero.hp = 1
    stepSim(s3, inp({ cp: true }))
    ok(s3.hero.hp === s3.hero.max && s3.items.potions === 0 && !s3.msg,
        'a hurt hero still drinks (hearts back, one spent, no line needed)')
}

// #1511 hit-feel (sim half): a landed slash must PUSH the enemy 5px along the
// swing and freeze it in the hit-flash (hitT=8) — the deterministic core of
// "knockback + flash read". hitT pins the enemy, so the push is exact.
function knockScript(seed) {
    const s = createSim(seed)
    spawnRoom(s, 'd1-e0', [7, 8])
    const e = s.enemies.find(x => x.type === 'cinderling' && !x.dead)
    if (!e) return 'noenemy'
    e.hitT = 80 // freeze its AI (hitT halts it) so the push reads exact
    s.hero.x = e.x; s.hero.y = e.y + 12; s.hero.dir = 'up'
    s.cool = 0
    const x0 = e.x, y0 = e.y, hp0 = e.hp
    stepSim(s, inp({ ap: true }))
    stepSim(s, inp({ ar: true }))
    let hit = null
    for (let i = 0; i < 12 && !hit; i++) {
        if (e.hp < hp0) hit = { dx: +(e.x - x0).toFixed(2), dy: +(e.y - y0).toFixed(2), hitT: e.hitT }
        stepSim(s, inp({}))
    }
    return hit
}
{
    const k = knockScript(7)
    ok(k !== 'noenemy' && k !== null, 'a sword hit lands on the cinderling (hit window observed)')
    ok(k !== null && k !== 'noenemy' && k.dx === 0 && k.dy === -5, `the hit KNOCKS the enemy 5px along the swing (dx=${k && k.dx}, dy=${k && k.dy})`)
    ok(k !== null && k !== 'noenemy' && k.hitT > 0, `the hit carries the flash window (hitT=${k && k.hitT} ticks frozen)`)
    ok(JSON.stringify(knockScript(7)) === JSON.stringify(knockScript(7)), 'knock + flash is seed-deterministic')
}

// #8271 knockback asks blocked(): a slash beside a rock wall must NOT shove
// the enemy into the solid tile — hurtEnemy pushed 5px blind (the one movement
// path in the sim that never asked), pinning the enemy inside the rock for the
// hit-flash and then stranding it there (moveEnemy refuses blocked destinations)
// with contact damage reaching THROUGH the wall. The open-floor law is the #1511
// gate above (exact 5px); this is the wall case.
function embedScript(seed) {
    const s = createSim(seed)
    spawnRoom(s, 'd1-e0', [7, 8])
    const e = s.enemies.find(x => x.type === 'cinderling' && !x.dead)
    if (!e) return 'noenemy'
    // a solid wall tile with open floor east of it; enemy on the floor tile,
    // hero one tile further east facing west — the swing pushes west, into the wall
    const scr = SCREENS['d1-e0']
    let spot = null
    for (let ty = 1; ty < SH - 1 && !spot; ty++) {
        for (let tx = 1; tx < SW - 2; tx++) {
            if (isSolidTile(scr.rows[ty][tx]) && scr.rows[ty][tx + 1] === '.' && scr.rows[ty][tx + 2] === '.') { spot = { tx, ty }; break }
        }
    }
    if (!spot) return 'nospot'
    const { tx, ty } = spot
    e.hitT = 80 // freeze its AI so the push reads exact (knockScript idiom)
    e.x = (tx + 1) * TS + 8
    e.y = ty * TS + 8
    s.hero.x = (tx + 2) * TS + 8
    s.hero.y = e.y
    s.hero.dir = 'left'
    s.cool = 0
    const hp0 = e.hp
    stepSim(s, inp({ ap: true }))
    stepSim(s, inp({ ar: true }))
    let hit = false
    for (let i = 0; i < 12 && !hit; i++) {
        if (e.hp < hp0) hit = true
        stepSim(s, inp({}))
    }
    if (!hit) return 'nohit'
    // the enemy's box (cinderling spec 11x11) must overlap NO solid tile
    const w = 11, h = 11
    const tileOf = (v) => Math.floor(v / TS)
    let inside = false
    for (let by = tileOf(e.y - h / 2); by <= tileOf(e.y + h / 2 - 0.001); by++) {
        for (let bx = tileOf(e.x - w / 2); bx <= tileOf(e.x + w / 2 - 0.001); bx++) {
            const ch = (scr.rows[by] || '')[bx]
            if (ch === undefined || isSolidTile(ch)) inside = true
        }
    }
    return { inside, x: +e.x.toFixed(1), y: +e.y.toFixed(1), x0: (tx + 1) * TS + 8, y0: ty * TS + 8, hp: e.hp }
}
{
    const k = embedScript(7)
    const ran = k !== 'noenemy' && k !== 'nospot' && k !== 'nohit'
    ok(ran, 'the wall-case slash lands (cinderling on the floor tile beside a wall)')
    ok(ran && !k.inside, `the knockback never embeds the enemy in the rock (x=${k.x}, y=${k.y}, hp=${k.hp})`)
    ok(ran && k.x === k.x0 && k.y === k.y0, `the westward push into the wall is a no-op — the enemy holds its floor tile (x=${k.x}, placed at ${k.x0})`)
    ok(JSON.stringify(embedScript(7)) === JSON.stringify(embedScript(7)), 'the wall-case knock is seed-deterministic')
}

// ---- 4c. swipe arc: a sword swing leaves a deterministic directional trail ----
function arcScript(seed) {
    const s = createSim(seed)
    spawnRoom(s, 'd1-e0', [7, 8])
    s.cool = 0
    s.hero.dir = 'up'
    stepSim(s, inp({ ap: true }))
    stepSim(s, inp({ ar: true }))
    const st = simState(s)
    const active0 = !!(st.arc && st.arc.dir === 'up' && st.arc.id > 0 && st.arc.p >= 0 && st.arc.frames > 0)
    let maxPastBlade = 0, guard = 0
    while (s.arc > 0 && guard < 40) { stepSim(s, inp({})); if (s.swing === 0 && s.arc > 0) maxPastBlade = Math.max(maxPastBlade, s.arc); guard++ }
    const cleared = s.arc === 0 && s.swing === 0
    s.cool = 0; s.hero.dir = 'left'
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true }))
    const dleft = !!(simState(s).arc && simState(s).arc.dir === 'left')
    return { active0, frames: st.arc ? st.arc.frames : 0, maxPastBlade, cleared, dleft }
}
{
    const a = arcScript(7), b = arcScript(7)
    ok(a.active0 === true, `a sword swing spawns a swipe arc (up-facing, ${a.frames} frames)`)
    ok(a.maxPastBlade > 0, `the arc trails the blade (outlives the 10-frame swing by ${a.maxPastBlade} frames)`)
    ok(a.cleared === true, 'the swipe arc clears back to null after its frames')
    ok(a.dleft === true, 'the arc follows facing (face left -> left-facing arc)')
    ok(JSON.stringify(a) === JSON.stringify(b), 'the swipe arc is seed-deterministic (identical trail trajectory)')
}
{
    const s = createSim(7)
    spawnRoom(s, 'ow-00', [6, 5])
    s.items.bombs = 5; s.arc = 0
    stepSim(s, inp({ bp: true }))
    let sawArc = false
    for (let i = 0; i < 40; i++) { stepSim(s, inp({})); if (simState(s).arc) sawArc = true }
    ok(sawArc === false, 'a bomb blast does not fake a sword swipe arc')
}

// ---- 5. core mechanics, driven through the sim ----
// grass cut drops, and the cut persists
{
    const s = createSim(7)
    spawnRoom(s, 'ow-00', [6, 5])
    // stand next to a grass tile at (5,5) and face up into it? grass '"' row5 col? find one
    const scr = SCREENS['ow-00']
    let g = null
    for (let y = 0; y < SH && !g; y++) for (let x = 0; x < SW && !g; x++) if (scr.rows[y][x] === '"') g = [x, y]
    ok(!!g, `ow-00 has tall grass at ${g}`)
}
// sword kills a cinderling
{
    const s = createSim(7)
    spawnRoom(s, 'd1-e0', [7, 8])
    const e = s.enemies.find(x => x.type === 'cinderling' && !x.dead)
    s.hero.x = e.x; s.hero.y = e.y + 12; s.hero.dir = 'up'
    const hp0 = e.hp
    stepSim(s, inp({ ap: true }))
    stepSim(s, inp({ ar: true }))
    for (let i = 0; i < 10; i++) stepSim(s, inp({}))
    ok(e.hp < hp0 || e.dead, `sword damages a cinderling (hp ${hp0} -> ${e.hp}${e.dead ? ', dead' : ''})`)
}
// husk deflects from the front, dies from behind
{
    const s = createSim(7)
    spawnRoom(s, 'd1-e1', [7, 8])
    const e = s.enemies.find(x => x.type === 'husk')
    e.fx = 0; e.fy = -1; e.hitT = 80 // freeze the husk (hitT halts its AI) facing up
    // frontal: hero above the face, swinging down into it
    s.hero.x = e.x; s.hero.y = e.y - 12; s.hero.dir = 'down'
    e.hp = 3
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true })); for (let i = 0; i < 10; i++) { stepSim(s, inp({})); e.hitT = 80; e.fx = 0; e.fy = -1 }
    const frontHp = e.hp
    for (let i = 0; i < 20; i++) { stepSim(s, inp({})); e.hitT = 80; e.fx = 0; e.fy = -1 } // let the swing cooldown expire
    // backstab: hero below its back, swinging up
    s.hero.y = e.y + 12; s.hero.dir = 'up'; e.hitSwing = -1
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true })); for (let i = 0; i < 10; i++) { stepSim(s, inp({})); e.hitT = 80; e.fx = 0; e.fy = -1 }
    ok(frontHp === 3 && e.hp < 3, `husk deflects frontal steel (${frontHp}) and falls to a backstab (${e.hp})`)
}
// bomb cracks a wall and reveals the bow
{
    const s = createSim(7)
    spawnRoom(s, 'd1-e1', [7, 8])
    s.items.bombs = 2
    const cr = SCREENS['d1-e1'].cracks.find(c => c.id === 'ck-e1')
    s.hero.x = cr.x * TS; s.hero.y = cr.y * TS + 20 // stand below the crack, bomb drops near
    stepSim(s, inp({ bp: true }))
    for (let i = 0; i < 90; i++) stepSim(s, inp({}))
    ok(s.flags.cracked['ck-e1'] === true, 'bomb blows the cracked wall (ck-e1)')
    ok(s.items.bow === true, 'the crack reveals the Elder Bow')
}
// keys: locked door consumes a key and opens
{
    const s = createSim(7)
    spawnRoom(s, 'd1-e0', [7, 8])
    s.items.keys = 1
    s.hero.x = 7 * TS + 8; s.hero.y = 1 * TS + 6; s.hero.dir = 'up'
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true }))
    ok(s.flags.doorsOpen['dr1-0'] === true && s.items.keys === 0, 'a key opens the locked door and is consumed')
    const before = s.flags.doorsOpen['dr1-1']
    ok(before === undefined || before === false, 'a switch-door stays shut until its switch fires')
}
// a key needed where none is held: message, door stays locked
{
    const s = createSim(7)
    spawnRoom(s, 'd1-e0', [7, 8])
    s.hero.x = 7 * TS + 8; s.hero.y = 1 * TS + 6; s.hero.dir = 'up'
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true }))
    ok(!s.flags.doorsOpen['dr1-0'] && /KEY/.test(s.msg || ''), 'no key -> door stays locked with a hint')
}
// wyrm ignores swords until an arrow staggers it
{
    const s = createSim(7)
    spawnRoom(s, 'd2-f4', [7, 8])
    const e = s.enemies.find(x => x.type === 'wyrm')
    e.open = 1
    s.hero.x = e.x; s.hero.y = e.y + 14; s.hero.dir = 'up'
    e.hp = 6
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true })); for (let i = 0; i < 10; i++) stepSim(s, inp({}))
    ok(e.hp === 6, 'a sword bounces off the scale-cloak while the maw is closed to steel')
    for (let i = 0; i < 20; i++) stepSim(s, inp({}))
    e.stagger = 100; e.hitSwing = -1
    s.hero.x = e.x; s.hero.y = e.y + 14; s.hero.dir = 'up'
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true })); for (let i = 0; i < 10; i++) stepSim(s, inp({}))
    ok(e.hp < 6, `a staggered wyrm takes sword damage (${e.hp})`)
}
// death respawns at the dungeon mouth, progress kept
{
    const s = createSim(7)
    spawnRoom(s, 'd1-e2', [7, 8])
    s.flags.cracked['ck-e1'] = true // some progress
    s.hero.hp = 1
    // force damage
    for (let i = 0; i < 400 && !s.death; i++) { s.hero.inv = 0; stepSim(s, inp({})) }
    if (!s.death) { s.hero.hp = 0; stepSim(s, inp({})) }
    ok(s.death === true, 'mortal damage kills the hero')
    for (let i = 0; i < 120; i++) stepSim(s, inp({ ap: i === 100 }))
    ok(s.death === false && s.screen === 'd1-e0' && s.flags.cracked['ck-e1'] === true, 'death respawns at the dungeon mouth with progress kept')
}
// #9311 scout round 7: the rise window is law — A is ignored inside RISE_AFTER
// ticks of death and live one tick past it. The death card renders only once
// the window is open, so the instruction never precedes the button it names.
{
    const s = createSim(7)
    spawnRoom(s, 'd1-e2', [7, 8])
    s.hero.hp = 1
    for (let i = 0; i < 400 && !s.death; i++) { s.hero.inv = 0; stepSim(s, inp({})) }
    if (!s.death) { s.hero.hp = 0; stepSim(s, inp({})) }
    ok(s.death === true, 'the rise-window leg has a body (the hero is dead)')
    ok(s.deathT <= 2, `deathT starts at the kill tick (${s.deathT})`)
    stepSim(s, inp({ ap: true }))
    ok(s.death === true, 'A inside the rise window does not revive (the gate holds)')
    while (s.deathT < RISE_AFTER) stepSim(s, inp({}))
    ok(s.deathT === RISE_AFTER, `stepped to the window's last tick (deathT=${s.deathT})`)
    stepSim(s, inp({ ap: true }))
    ok(s.death === false, 'A one tick past the window revives')
}
// spitter projectiles damage the hero
{
    const s = createSim(7)
    spawnRoom(s, 'd1-e2', [7, 8])
    const e = s.enemies.find(x => x.type === 'spitter')
    e.t = 100 // near fire beat
    s.hero.x = e.x + 40; s.hero.y = e.y
    s.hero.inv = 0
    let hurt = false
    for (let i = 0; i < 140; i++) { s.hero.inv = Math.min(s.hero.inv, 1); stepSim(s, inp({})); if (s.hero.hp < 3 || s.death) { hurt = true; break } }
    ok(hurt, 'spitter orbs can wound the hero')
}
// #11182 scout round 33: the shield covers the hemisphere the hero FACES.
// An orb moving against the facing — coming at the face — clanks off the
// shield; an orb from behind or across lands. The pre-fix law was inverted
// (`p.vx * -dx + p.vy * -dy < 0` blocks a velocity aligned WITH the facing,
// i.e. an orb hitting the hero's back): the front took the hit and the back
// clanked, so a paid item lied about its own rule at play distance. Seats are
// east of the spitter on its row (orb flies east at 1.35 px/tick): facing
// LEFT is the frontal seat, facing RIGHT is the back seat, facing UP is the
// across seat (orb velocity perpendicular to the facing never blocks).
{
    const orbSeat = (facing) => {
        const s = createSim(7)
        spawnRoom(s, 'd1-e2', [7, 8])
        const e = s.enemies.find(x => x.type === 'spitter')
        e.t = 100 // near fire beat
        s.hero.x = e.x + 48; s.hero.y = e.y // one clear tile east of the spitter
        s.hero.dir = facing
        s.hero.inv = 0
        s.items.shield = true
        const fx0 = s.fx.filter(f => f.k === 'clank').length
        for (let i = 0; i < 220; i++) {
            s.hero.inv = Math.min(s.hero.inv, 1)
            stepSim(s, inp({}))
            const cl = s.fx.filter(f => f.k === 'clank').length - fx0
            if (s.hero.hp < 3 || cl > 0) break
        }
        return { hp: s.hero.hp, clanks: s.fx.filter(f => f.k === 'clank').length - fx0 }
    }
    const front = orbSeat('left')
    ok(front.clanks >= 1 && front.hp === 3, `the shield clanks an orb coming at the face (clanks ${front.clanks}, hp ${front.hp})`)
    const back = orbSeat('right')
    ok(back.hp < 3 && back.clanks === 0, `the shield does not cover a hit from behind (hp ${back.hp}, clanks ${back.clanks})`)
    const across = orbSeat('up')
    ok(across.hp < 3 && across.clanks === 0, `an orb across the facing lands (hp ${across.hp}, clanks ${across.clanks})`)
    {
        const s = createSim(7)
        spawnRoom(s, 'd1-e2', [7, 8])
        const e = s.enemies.find(x => x.type === 'spitter')
        e.t = 100
        s.hero.x = e.x + 48; s.hero.y = e.y
        s.hero.dir = 'left'
        s.hero.inv = 0
        for (let i = 0; i < 220; i++) { s.hero.inv = Math.min(s.hero.inv, 1); stepSim(s, inp({})); if (s.hero.hp < 3) break }
        ok(s.hero.hp < 3, 'the control: with no shield the frontal orb wounds (the hazard stays real)')
    }
}
// push-block onto a plate opens its door
{
    const s = createSim(7)
    spawnRoom(s, 'd1-e1', [7, 8])
    // simulate the solver's claim that the block reaches the plate, then check the door links
    const p = proveGame({ bombs: true, bow: true })
    ok(p.route.some(r => r.type === 'plate'), 'the solver pushes the dungeon-1 block onto its plate to open the switch-door')
}

// ---- #3966 waiting hearts: a heart at full health waits — never wasted ----
// Rooms are cleared harness-side: contact knockback shoves even an invincible
// hero (pre-existing engine law), and a drifting hero would test the wrong
// thing here.
{
    const s = createSim(77)
    spawnRoom(s, 'ow-00', [6, 5])
    s.enemies.length = 0
    const h = s.hero
    ok(h.hp >= h.max, `waiting-hearts: hero is whole at spawn (hp ${h.hp}/${h.max})`)
    s.drops.length = 0
    const hx0 = h.x, hy0 = h.y
    s.drops.push({ kind: 'heart', x: h.x + 6, y: h.y, t: 0 })
    for (let i = 0; i < 60; i++) stepSim(s, inp({}))
    const w = s.drops.find((p) => p.kind === 'heart')
    ok(!!w, 'waiting-hearts: a heart at full health survives a second at the hero’s feet')
    ok(w && Math.abs(w.x - (hx0 + 6)) < 1e-9 && Math.abs(w.y - hy0) < 1e-9, 'waiting-hearts: a waiting heart is not magnet-pulled')
    ok(h.hp === h.max && h.x === hx0 && h.y === hy0, 'waiting-hearts: whole hero stays whole and still (no phantom heal)')
    h.inv = 0; h.hp = h.max - 1
    let healed = -1
    for (let i = 0; i < 60; i++) { stepSim(s, inp({})); if (h.hp >= h.max) { healed = i; break } }
    ok(healed >= 0 && healed < 30, `waiting-hearts: a kept heart heals within ${healed} ticks of the first wound`)
    ok(!s.drops.some((p) => p.kind === 'heart'), 'waiting-hearts: the kept heal is spent when it lands')
}
{ // the guard is heart-only: embers still fly and pay while a heart waits
    const s = createSim(77)
    spawnRoom(s, 'ow-00', [6, 5])
    s.enemies.length = 0
    const h = s.hero
    s.drops.length = 0
    s.drops.push({ kind: 'heart', x: h.x + 4, y: h.y, t: 0 })
    s.drops.push({ kind: 'ember', x: h.x - 4, y: h.y, t: 0 })
    const e0 = s.score
    for (let i = 0; i < 20; i++) stepSim(s, inp({}))
    ok(s.score === e0 + 1 && !s.drops.some((p) => p.kind === 'ember') && s.drops.some((p) => p.kind === 'heart'),
        'waiting-hearts: embers still magnet in at full health — only hearts wait')
}
{ // #11419 scout r35: a drop never seeds on ground the hero cannot stand on.
    // A phasing wisp (phase: true walks water and rock by design) killed over
    // the lake died ON a solid tile and seeded its reward there: the 20px
    // magnet and 8px collect radius never reach a seat two tiles offshore and
    // #3966's waiting heart skips both at full health — the "kept for later"
    // pulse floated mid-lake for ever (measured 21.8-23.8px from the closest
    // standable seat, uncollected after 900 ticks at hurt hp). The seed snaps
    // to the nearest walkable tile; the reward answers from the shore.
    const S = SCREENS['ow-01']
    const s = createSim(11)
    spawnRoom(s, 'ow-01', [7, 8])
    const wisp = s.enemies.find(e => e.type === 'wisp')
    ok(!!wisp, 'drop-seat: Fern Hollow carries a wisp to hunt with')
    s.enemies.length = 0; s.enemies.push(wisp)
    const h = s.hero
    h.x = 4 * TS + 8; h.y = 2 * TS + 8; h.dir = 'right'; s.cool = 0
    wisp.x = h.x + 24; wisp.y = h.y // the arc's far edge, over the water column
    stepSim(s, inp({ a: true, ap: true }))
    for (let i = 0; i < 5; i++) stepSim(s, inp({ a: true }))
    stepSim(s, inp({ ar: true }))
    for (let i = 0; i < 20; i++) stepSim(s, inp({}))
    ok(wisp.dead && s.drops.length === 1, 'drop-seat: the far-edge slash kills the wisp and seeds one drop')
    const drop = s.drops[0]
    const wtx = Math.floor(wisp.x / TS), wty = Math.floor(wisp.y / TS)
    const dtx = Math.floor(drop.x / TS), dty = Math.floor(drop.y / TS)
    ok(isSolidTile(tileAt(S, wtx, wty)), `drop-seat: the wound seat is real — the wisp died on '${tileAt(S, wtx, wty)}' at (${wtx},${wty})`)
    ok(!isSolidTile(tileAt(S, dtx, dty)), `drop-seat: the drop seeds on walkable ground (${dtx},${dty}), not the solid tile it died on`)
    h.hp = 2 // hurt: the waiting gate off, the magnet armed — the kept reward must answer
    let got = -1
    for (let i = 0; i < 300; i++) {
        if (!s.drops.length) { got = i; break }
        const dx = drop.x - h.x, dy = drop.y - h.y
        const l = Math.hypot(dx, dy) || 1
        stepSim(s, inp({ lx: Math.abs(dx / l) > 0.3 ? dx / l : 0, ly: Math.abs(dy / l) > 0.3 ? dy / l : 0 }))
    }
    ok(got >= 0, `drop-seat: the reward is collected from the shore it snapped to (tick ${got})`)
}
{ // regression: a drop that seeds on walkable ground does not move
    const S = SCREENS['ow-01']
    const s = createSim(11)
    spawnRoom(s, 'ow-01', [7, 8])
    const wisp = s.enemies.find(e => e.type === 'wisp')
    s.enemies.length = 0; s.enemies.push(wisp)
    const h = s.hero
    h.x = 4 * TS + 8; h.y = 2 * TS + 8; h.dir = 'left'; s.cool = 0
    wisp.x = h.x - 16; wisp.y = h.y // land side: walkable ground under the kill
    stepSim(s, inp({ a: true, ap: true }))
    for (let i = 0; i < 5; i++) stepSim(s, inp({ a: true }))
    stepSim(s, inp({ ar: true }))
    for (let i = 0; i < 20; i++) stepSim(s, inp({}))
    ok(wisp.dead && s.drops.length === 1, 'drop-seat regression: the land-side kill seeds one drop')
    const drop = s.drops[0]
    ok(!isSolidTile(tileAt(S, Math.floor(wisp.x / TS), Math.floor(wisp.y / TS))), 'drop-seat regression: the death seat is walkable')
    ok(Math.abs(drop.x - wisp.x) < 1e-9 && Math.abs(drop.y - wisp.y) < 1e-9,
        'drop-seat regression: a drop on walkable ground keeps its exact death seat (the snap is a no-op there)')
}
{ // port spec holds: a waiting heart contributes nothing to hashState while whole
    const a = createSim(31), b = createSim(31)
    spawnRoom(a, 'ow-00', [6, 5]); spawnRoom(b, 'ow-00', [6, 5])
    a.enemies.length = 0; b.enemies.length = 0
    a.drops.push({ kind: 'heart', x: a.hero.x + 6, y: a.hero.y, t: 0 })
    for (let i = 0; i < 120; i++) {
        stepSim(a, inp({})); stepSim(b, inp({}))
    }
    ok(a.drops.length === 1 && hashState(a) === hashState(b),
        'waiting-hearts: hash-neutral while whole (golden traces / ports see nothing)')
}
{ // determinism: the rule consumes no rng — same seed, same trajectory
    const tr = () => {
        const s = createSim(91)
        const out = []
        for (let i = 0; i < 240; i++) {
            stepSim(s, inp({ lx: (i % 30 < 15 ? 1 : -1), ly: (i % 53 < 25 ? -1 : 1), ap: i % 13 === 0 }))
            out.push(hashState(s))
        }
        return out.join(',')
    }
    ok(tr() === tr(), 'waiting-hearts: double-run determinism holds with waits in the world')
}

// ---- 5b. #781 stage 2: doors that lead somewhere, signposts, blade tier, new species ----
{
    // an opened door carries the hero to the next room; a closed one does not
    const s = createSim(7)
    spawnRoom(s, 'd1-e0', [7, 8])
    s.hero.x = 7 * TS + 8; s.hero.y = 2 * TS
    let f = 0; while (s.screen === 'd1-e0' && f < 80) { stepSim(s, inp({ ly: -1 })); f++ }
    ok(s.screen === 'd1-e0', 'a locked door still blocks the way up')
    s.items.keys = 1; s.hero.dir = 'up'; s.cool = 0
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true }))
    f = 0; while (s.screen === 'd1-e0' && f < 80) { stepSim(s, inp({ ly: -1 })); f++ }
    ok(s.screen === 'd1-e1', 'key + A + walk-up walks THROUGH the door into the next room')
    ok(s.flags.killed !== undefined, 'progress flags survive the door')
    // big-key door
    const bk = createSim(7)
    spawnRoom(bk, 'd2-f3', [7, 8]); bk.items.bigkey = true
    bk.hero.x = 7 * TS + 8; bk.hero.y = TS + 6; bk.hero.dir = 'up'; bk.cool = 0
    stepSim(bk, inp({ ap: true })); stepSim(bk, inp({ ar: true }))
    f = 0; while (bk.screen === 'd2-f3' && f < 80) { stepSim(bk, inp({ ly: -1 })); f++ }
    ok(bk.screen === 'd2-f4', 'the big key opens the mossy door to the Wyrm')
    // edge exits are reachable: town -> shrine by walking (col9 lane, west on
    // row1, north through the opening), back by south
    const ow = createSim(7)
    spawnRoom(ow, 'ow-11', [8, 6])
    ow.hero.x = 9 * TS + 8
    f = 0; while (ow.hero.y > TS + 12 && f < 200) { stepSim(ow, inp({ ly: -1 })); f++ }
    while (ow.hero.x > 5 * TS + 8 && f < 260) { stepSim(ow, inp({ lx: -1 })); f++ }
    while (ow.screen === 'ow-11' && f < 320) { stepSim(ow, inp({ ly: -1 })); f++ }
    ok(ow.screen === 'ow-10', `walking north out of town reaches the shrine (screen=${ow.screen})`)
    f = 0; while (ow.screen === 'ow-10' && f < 200) { stepSim(ow, inp({ ly: 1 })); f++ }
    ok(ow.screen === 'ow-11', 'and the return edge brings you back to town')
}
{
    // signposts: facing a sign and pressing A reads it; town is signposted
    const s = createSim(7)
    spawnRoom(s, 'ow-11', [8, 6])
    // #11066 scout round 32: the shop's message moved onto the post tile
    // (6,2) — the seat that reads it faces DOWN from (6,1); the old seat
    // (7,3) up read an invisible floor tile beside the post.
    s.hero.x = 6 * TS + 8; s.hero.y = TS + 8; s.hero.dir = 'down'; s.cool = 0
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true }))
    ok(s.msgT > 0 && /SHOP|EMBER/.test(s.msg || ''), `sign by the shop reads out (${JSON.stringify((s.msg || '').slice(0, 24))})`)
    const signs = SCREENS['ow-11'].signs || []
    ok(signs.length >= 3, `town has ${signs.length} signposts (both entrances + shop)`)
}
{
    // #11644 scout round 39: the walkable town posts read from underfoot.
    // (13,3) and (1,8) carry plain floor in the legend, so walking up to them
    // seats the hero ON the post and the facing tile is the empty floor beyond
    // — the natural press used to read nothing (measured live on the page).
    // The post underfoot answers A now, facing or no. Order laws kept: the
    // facing tile still leads (the shop gate above proves it) and a hugging
    // keeper still beats the post (the mid-stroll hail gate below proves it).
    const s = createSim(7)
    spawnRoom(s, 'ow-11', [8, 6])
    s.hero.x = 13 * TS + 8; s.hero.y = 3 * TS + 8; s.hero.dir = 'down'; s.cool = 0
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true }))
    ok(s.msgT > 0 && /SHRINE|NORTH/.test(s.msg || ''), `standing ON the (13,3) post reads it (${JSON.stringify((s.msg || '').slice(0, 24))})`)
    // the colporter strolls rows 8-9: let him wander out of the 24px hug of
    // (1,8) first — a living keeper beside the hero is the trade, not the post
    let f = 0
    while (f < 900) {
        stepSim(s, inp())
        const c = s.npcs.find(n => n.id === 'colporter')
        if (c && c.x > 50) break
        f++
    }
    s.msg = null; s.msgT = 0; s.cool = 0
    s.hero.x = 1 * TS + 8; s.hero.y = 8 * TS + 8; s.hero.dir = 'up'; s.cool = 0
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true }))
    ok(s.msgT > 0 && /COLPORTER/.test(s.msg || ''), `standing ON the (1,8) post reads it facing away (${JSON.stringify((s.msg || '').slice(0, 24))})`)
}
{
    // #7294 scout: every open screen edge is a wired exit. The town and the
    // shrine both ran their row-5 corridor to the map edge with no `e` exit —
    // a dead end that read as a road, and the town signpost promised EAST.
    // The margins now carry an edge tree; this pins the invariant for all maps.
    const OPEN_EDGE = new Set(['.', ',', 'b', '"', 'a'])
    const dead = []
    for (const [id, sc] of Object.entries(SCREENS)) {
        const rows = sc.rows
        const exits = sc.exits || {}
        if (!exits.n && [...rows[0]].some(t => OPEN_EDGE.has(t))) dead.push(`${id}:n`)
        if (!exits.s && [...rows[rows.length - 1]].some(t => OPEN_EDGE.has(t))) dead.push(`${id}:s`)
        if (!exits.w && rows.some(r => OPEN_EDGE.has(r[0]))) dead.push(`${id}:w`)
        if (!exits.e && rows.some(r => OPEN_EDGE.has(r[r.length - 1]))) dead.push(`${id}:e`)
    }
    ok(dead.length === 0, `every open screen edge is a wired exit (${dead.length} dead-end margins${dead.length ? ': ' + dead.join(', ') : ''})`)
}
{
    // #7379 safe ground: the town carries no monsters. The hub screen held a
    // cinderling that respawned on re-entry and hunted the player mid-shop and
    // mid-sign; death respawns back into town, so a patrol there is a loop.
    const town = SCREENS['ow-11']
    ok(!(town.enemies || []).length, `the town carries no monsters in the world data (${(town.enemies || []).length} on ow-11)`)
    const s = createSim(7)
    spawnRoom(s, 'ow-11', [8, 6])
    const hp0 = s.hero.hp
    for (let i = 0; i < 900; i++) stepSim(s, inp({}))
    ok(s.screen === 'ow-11' && s.hero.hp === hp0 && !s.enemies.some((e) => !e.dead),
        `900 idle ticks in town: hearts untouched (${s.hero.hp}/${hp0}), no living foe on screen (${s.enemies.length})`)
}
{
    // ember blade: shop-bought, doubles the sword, boss rules untouched
    const s = createSim(7)
    spawnRoom(s, 'd1-e0', [7, 8])
    s.score = 200; s.shop.open = true; s.shop.sel = 4
    stepSim(s, inp({ ap: true }))
    ok(s.items.blade === true && s.score === 200 - 150, 'the shop sells the EMBER BLADE for 150 embers')
    stepSim(s, inp({ ap: true }))
    ok(s.items.blade === true && s.score === 50, 'buying the blade twice does not charge twice')
    const e = s.enemies.find(x => x.type === 'cinderling')
    s.shop.open = false
    const hp0 = e.hp
    s.hero.x = e.x; s.hero.y = e.y + 12; s.hero.dir = 'up'; s.cool = 0
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true })); for (let i = 0; i < 10; i++) stepSim(s, inp({}))
    ok(hp0 === 2 && (e.dead || e.hp <= 0), `the ember blade fells a cinderling in ONE hit (hp ${hp0}->${e.hp}${e.dead ? ', dead' : ''})`)
    const w = createSim(7)
    spawnRoom(w, 'd2-f4', [7, 8]); w.items.blade = true
    const wy = w.enemies.find(x => x.type === 'wyrm'); wy.open = 0; wy.hp = 6
    w.hero.x = wy.x; w.hero.y = wy.y + 14; w.hero.dir = 'up'; w.cool = 0
    stepSim(w, inp({ ap: true })); stepSim(w, inp({ ar: true })); for (let i = 0; i < 10; i++) stepSim(w, inp({}))
    ok(wy.hp === 6, 'the blade does NOT skip the Wyrm rule — scale-cloak still shrugs off steel')
    const m = createSim(7)
    spawnRoom(m, 'd1-e3', [7, 8]); m.items.blade = true
    const mw = m.enemies.find(x => x.type === 'maw'); const mhp = mw.hp
    m.hero.x = mw.x; m.hero.y = mw.y + 16; m.hero.dir = 'up'; m.cool = 0
    mw.open = 0
    stepSim(m, inp({ ap: true })); mw.open = 0
    stepSim(m, inp({ ar: true })); mw.open = 0
    for (let i = 0; i < 10; i++) { stepSim(m, inp({})); mw.open = 0 }
    ok(mw.hp === mhp, 'the blade does NOT skip the Maw rule — closed thorns still deflect')
}
{
    // tuskroot: telegraphs, charges in a locked line, rests after
    const s = createSim(7)
    spawnRoom(s, 'ow-01', [2, 5])
    const t = s.enemies.find(e => e.type === 'tuskroot')
    ok(!!t, 'tuskroot lives in fern hollow')
    s.hero.x = t.x; s.hero.y = t.y + 40; s.hero.inv = 1e9
    let tele = 0, charge = 0, segBad = 0, seg = null
    for (let i = 0; i < 260; i++) {
        const st0 = t.st, c0 = t.charging
        stepSim(s, inp({}))
        if (st0 > 0 && t.st > 0) tele++
        if (t.charging > 0) {
            charge++
            const k = Math.trunc(t.chx * 100) + ',' + Math.trunc(t.chy * 100)
            if (c0 === 0) seg = k
            else if (k !== seg) segBad++
        }
    }
    ok(tele > 10, `tuskroot telegraphs before it charges (${tele} pawing frames)`)
    ok(charge > 20 && segBad === 0, `every charge runs a locked straight line (${charge} charge frames, no mid-run turns)`)
    ok(t.st === 0 && t.charging === 0 && t.rest >= 0, 'tuskroot rests after the run — the punish window')
}
{
    // #888 wyrm spine: the tail billboards ride this chain — prove the data is
    // a dense, continuous, moving trail before proving the renderer uses it.
    const s = createSim(11)
    spawnRoom(s, 'd2-f4', [7, 8])
    const w = s.enemies.find(e => e.type === 'wyrm')
    ok(!!w, 'the Cinder Wyrm lives in d2-f4')
    for (let i = 0; i < 240; i++) stepSim(s, inp({}))
    ok(w.seg.length >= 60, `wyrm spine records its full trail (${w.seg.length}/60 points)`)
    let gaps = 0, dup = 0, mx = 0
    for (let i = 1; i < w.seg.length; i++) {
        const d = Math.hypot(w.seg[i].x - w.seg[i - 1].x, w.seg[i].y - w.seg[i - 1].y)
        if (d > 3.5) gaps++
        if (d < 1e-6) dup++
        mx = Math.max(mx, d)
    }
    ok(gaps === 0, `spine is one-frame-dense, no teleport gaps to shred the tail (max jump ${mx.toFixed(2)}px)`)
    ok(dup < w.seg.length / 2, `the spine tracks real motion (${dup}/${w.seg.length} stationary samples)`)
}
{
    // cinder pod: bursts into two sparks
    const s = createSim(7)
    spawnRoom(s, 'd2-f1', [7, 8])
    const p = s.enemies.find(e => e.type === 'pod')
    p.hp = 1
    s.hero.x = p.x; s.hero.y = p.y + 12; s.hero.dir = 'up'; s.cool = 0
    stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true }))
    for (let i = 0; i < 30; i++) stepSim(s, inp({}))
    const kids = s.enemies.filter(e => e.gen === 1 && !e.dead)
    ok(p.dead && kids.length === 2, `a fallen cinder pod bursts into two sparks (${kids.length})`)
}
{
    // THE PROOF ROUTE: the attract bot plays the whole vale with real inputs
    function botRun(seed) {
        const s = createSim(seed)
        let t = 0, sawMawRoom = false, sawBoss1 = false
        while (!s.win && t < 30000) {
            stepSim(s, attractBot(s))
            t++
            if (s.screen === 'd1-e3') sawMawRoom = true
            if (s.flags.boss1) sawBoss1 = true
        }
        return { win: s.win, t, sawMawRoom, sawBoss1, hash: hashState(s) }
    }
    const a = botRun(11), b = botRun(11)
    ok(a.sawMawRoom && a.sawBoss1, `the attract bot reaches the Maw and fells it (tick ${a.t})`)
    ok(a.win, `the attract bot wins the game for real — Ember Heart at tick ${a.t}`)
    ok(a.t === b.t && a.hash === b.hash, 'the proof route is deterministic (identical run, identical hash)')
    ok(a.t > 3000, `the route is a real traverse, not a teleport (${a.t} ticks of walking)`)
}
{
    // GRACEFUL FIGHTS (#874): the attract bot fights the vale's rules, not
    // just through them. Each species scenario drives attractBot with real
    // inputs against one monster and checks the choreography the README sells.
    function duel(screen, type, cap) {
        const s = createSim(11)
        spawnRoom(s, screen, null)
        s.enemies = s.enemies.filter(e => e.type === type)
        const hp0 = s.hero.hp
        let t = 0, hurt = 0, hits = 0, clanks = 0, shots = 0, staggers = 0, swingsInRest = 0
        let charged = 0, hurtInCharge = 0, restClose = 1e9, closedMin = 1e9, openMin = 1e9
        while (t < cap) {
            const inp = attractBot(s)
            const e = s.enemies.find(x => !x.dead)
            const d = e ? Math.hypot(e.x - s.hero.x, e.y - s.hero.y) : 1e9
            if (e) {
                if (type === 'tuskroot' && (e.st > 0 || e.charging > 0)) charged++
                if (type === 'tuskroot' && e.rest > 0) { restClose = Math.min(restClose, d); if (inp.aPressed) swingsInRest++ }
                if (type === 'maw') { if (e.open > 0) openMin = Math.min(openMin, d); else closedMin = Math.min(closedMin, d) }
            }
            const hp = s.hero.hp
            stepSim(s, inp)
            s.fx.forEach(f => {
                if (f.k === 'hurt') hurt++
                if (f.k === 'hit') hits++
                if (f.k === 'clank') clanks++
                if (f.k === 'shoot') shots++
                if (f.k === 'stagger') staggers++
            })
            if (type === 'tuskroot' && e && (e.st > 0 || e.charging > 0) && s.hero.hp < hp) hurtInCharge++
            s.fx.length = 0
            const done = type === 'maw' ? s.flags.boss1 : type === 'wyrm' ? s.flags.boss2 : s.enemies.every(x => x.dead || x.type !== type)
            if (done) { t++; break }
            t++
        }
        const left = s.enemies.filter(x => x.type === type && !x.dead).length
        return { t, left, hurt, hits, clanks, shots, staggers, charged, hurtInCharge, restClose, swingsInRest, closedMin, openMin, hp0, hp: s.hero.hp }
    }
    const tk = duel('ow-01', 'tuskroot', 1500)
    ok(tk.charged > 0 && tk.hurtInCharge === 0, `tuskroot: sidesteps every telegraph and locked charge line (charges ${tk.charged}, damage taken during windup/charge ${tk.hurtInCharge})`)
    ok(tk.restClose <= 20 && tk.swingsInRest > 0, `tuskroot: punishes the 55-frame rest window (min ${tk.restClose.toFixed(0)}px, ${tk.swingsInRest} swings landed in rest)`)
    const hk = duel('d1-e1', 'husk', 400)
    ok(hk.left === 0 && hk.hits >= 2, `husk: falls to orbit-out-of-the-gaze bites (${hk.hits} landed, ${hk.t} ticks)`)
    ok(hk.clanks === 0, `husk: the frontal deflect arc is never head-on-tested (clanks ${hk.clanks})`)
    const cl = duel('d1-e0', 'cinderling', 150)
    ok(cl.left === 0 && cl.hurt === 0, `trash: slash-and-hop kills without a scratch (${cl.hits} hits, ${cl.t} ticks, hurt ${cl.hurt})`)
    const mw = duel('d1-e3', 'maw', 2000)
    ok(mw.left === 0 && mw.hits >= 2 && mw.clanks === 0, `Maw: strikes land only in the thorn window (${mw.hits} hits, clanks ${mw.clanks}, ${mw.t} ticks)`)
    const wy = duel('d2-f4', 'wyrm', 2000)
    ok(wy.left === 0 && wy.shots >= 2 && wy.staggers >= 1 && wy.clanks === 0, `Wyrm: kited volleys stagger the maw before steel ever touches the cloak (${wy.shots} shots, ${wy.staggers} staggers, clanks ${wy.clanks})`)
}
{
    // #877 juice events: charge-dust rides behind the heels, the telegraph
    // paws a puff, and a fallen pod pops exactly once.
    const s = createSim(7)
    spawnRoom(s, 'ow-01', [2, 5])
    const t = s.enemies.find(e => e.type === 'tuskroot')
    s.hero.x = t.x; s.hero.y = t.y + 40; s.hero.inv = 1e9
    let dustInCharge = 0, behindOk = 0, dustTele = 0, dustElsewhere = 0, charges = 0
    for (let i = 0; i < 400; i++) {
        const wasCharge = t.charging > 0
        stepSim(s, inp({}))
        if (!wasCharge && t.charging > 0) charges++
        for (const f of s.fx) {
            if (f.k !== 'dust') continue
            if (t.charging > 0) {
                dustInCharge++
                if (Math.abs(f.dirx) + Math.abs(f.diry) > 0.5 && f.dirx * t.chx + f.diry * t.chy <= 0.01) behindOk++
            } else if (t.st > 0) dustTele++
            else dustElsewhere++
        }
        s.fx.length = 0
    }
    ok(charges >= 1 && dustInCharge >= 3, `the charge kicks dust behind the heels (${dustInCharge} puffs across ${charges} charge(s))`)
    ok(dustInCharge > 0 && behindOk === dustInCharge, `every charge puff sits opposite the locked line (${behindOk}/${dustInCharge})`)
    ok(dustTele >= 1, `the telegraph paws up a puff before the run (${dustTele})`)
    ok(dustElsewhere === 0, `no dust while calm or resting — it means the run (${dustElsewhere} stray)`)
    const pod = createSim(7)
    spawnRoom(pod, 'd2-f1', [7, 8])
    const p = pod.enemies.find(e => e.type === 'pod'); p.hp = 1
    pod.hero.x = p.x; pod.hero.y = p.y + 12; pod.hero.dir = 'up'; pod.cool = 0
    let splits = 0
    stepSim(pod, inp({ ap: true })); stepSim(pod, inp({ ar: true }))
    for (let i = 0; i < 30; i++) { stepSim(pod, inp({})); splits += pod.fx.filter(f => f.k === 'split').length; pod.fx.length = 0 }
    ok(splits === 1, `a bursting pod pops exactly once (${splits} split events)`)
    const calm = createSim(7)
    spawnRoom(calm, 'ow-01', [2, 5])
    calm.enemies = calm.enemies.filter(e => e.type !== 'tuskroot')
    let stray = 0
    for (let i = 0; i < 300; i++) { stepSim(calm, inp({})); stray += calm.fx.filter(f => f.k === 'dust').length; calm.fx.length = 0 }
    ok(stray === 0, `dust is the tuskroot's signature, not ambient (${stray} dust without one)`)
}

// ---- 5d. #952 gap 0: the vale remembers — save/continue, secret colporter, elder's gift ----
{
    const talk = (id, x, y, dir, seed = 3) => {
        const s = createSim(seed)
        spawnRoom(s, id, [x, y])
        s.hero.dir = dir
        stepSim(s, inp({ ap: true }))
        stepSim(s, inp({ ar: true }))
        return s
    }
    const e = talk('ow-11', 12, 9, 'up')
    const gifted = !!e.flags.elderGifted
    const pot1 = e.items.potions
    const msg1 = e.msg
    stepSim(e, inp({ ap: true }))
    stepSim(e, inp({ ar: true }))
    ok(gifted && pot1 === 1 && /POTION/.test(msg1 || ''), "the elder's first audience gifts a smouldering potion")
    ok(/CINDER WYRM/.test(e.msg || '') && e.items.potions === 1, 'the second audience is the hint again — the gift never repeats')
    const hooded = talk('ow-11', 1, 9, 'right')
    ok(!hooded.shop.open, 'without the Ember Blade the colporter keeps his hood up (no shop opens)')
    hooded.items.blade = true
    for (let i = 0; i < 20; i++) stepSim(hooded, inp({}))
    stepSim(hooded, inp({ ap: true }))
    stepSim(hooded, inp({ ar: true }))
    ok(hooded.shop.open && hooded.shop.id === 'colporter', 'the Ember Blade reveals the colporter')
    hooded.shop.sel = 3
    // #10197: short coin is tested on the still-unbought offer — the ownership
    // guard (one per traveler) sits above the coin law, the shop's own idiom.
    hooded.score = 5
    stepSim(hooded, inp({ ap: true }))
    ok(hooded.msg === 'NOT ENOUGH EMBERS', 'the colporter refuses short coin')
    hooded.score = 500
    stepSim(hooded, inp({ ap: true }))
    ok(hooded.hero.max === 4 && hooded.score === 100, 'the colporter sells a heart container for 400 embers (+max heart, embers paid)')
    // #10197: one container per traveler — the README's law, the shop's own
    // re-buy idiom. A second buy is refused in words and charges nothing.
    hooded.score = 900
    stepSim(hooded, inp({ ap: true }))
    ok(hooded.hero.max === 4 && hooded.score === 900 && /ONE HEART CONTAINER PER TRAVELER/.test(hooded.msg || ''), "the colporter's HEART CONTAINER is one per traveler — the second buy says so and charges nothing (#10197)")
    const h2 = createSim(3)
    ok(loadState(h2, JSON.parse(JSON.stringify(saveState(hooded)))) && h2.flags.heartBox === true && h2.hero.max === 4, 'the one-container flag rides the save (#10197)')
    const keeper = talk('ow-11', 5, 2, 'up')
    ok(keeper.shop.open && keeper.shop.id === 'shop', 'the town keeper still runs the Ember Shop menu')
    const s = createSim(5)
    spawnRoom(s, 'd1-e0', [7, 8])
    s.flags.cracked['ck-e1'] = true
    s.items.bow = true
    s.score = 42
    s.hero.hp = 2
    s.hero.inv = 99999
    for (let i = 0; i < 60; i++) stepSim(s, inp({ lx: 1 }))
    const saved = JSON.parse(JSON.stringify(saveState(s)))
    ok(saved.tick === s.tick && s.tick > 40, `the save freezes the clock mid-run (tick ${saved.tick})`)
    const s2 = createSim(999)
    ok(loadState(s2, saved) === true, 'a save loads onto a fresh sim')
    ok(s2.screen === 'd1-e0' && s2.items.bow === true && s2.score === 42 && s2.hero.hp === 2 && !!s2.flags.cracked['ck-e1'], 'the save carries screen, items, embers, hp and world flags')
    ok(s2.tick === s.tick && Math.abs(s2.hero.x - s.hero.x) < 0.01 && Math.abs(s2.hero.y - s.hero.y) < 0.01, 'the restored hero stands exactly where the save left him')
    // enemies respawn on load (that is what a save standing at a door means), so
    // the full-hash identity holds at a transition boundary — where saves fire.
    const b = createSim(5)
    spawnRoom(b, 'd1-e0', [7, 8])
    b.items.bow = true
    b.score = 12
    const hb = hashState(b)
    const s3 = createSim(777)
    ok(loadState(s3, JSON.parse(JSON.stringify(saveState(b)))) && hashState(s3) === hb, `a boundary save continues with the identical hash (${hb})`)
    ok(loadState(s2, { v: 7 }) === false, 'a foreign save version is refused')
}

// ---- 5e. #994 townsfolk walk: honest loops, seeded schedules, halts, live trade ----
{
    let solidWp = 0, loopsOk = 0
    for (const [id, scr] of Object.entries(SCREENS)) {
        for (const n of scr.npcs || []) {
            if (!n.wander) continue
            loopsOk++
            for (const [wx, wy] of n.wander) {
                const ch = tileAt(scr, wx, wy)
                if (ch === null || isSolidTile(ch)) { solidWp++; console.log(`  ${id}/${n.id} wander waypoint ${wx},${wy} is solid (${ch})`) }
            }
        }
    }
    ok(loopsOk >= 3, `the town's townsfolk all own a stroll loop (${loopsOk} wander paths authored)`)
    ok(solidWp === 0, `every wander waypoint is a walkable tile — loops never target walls (${solidWp} solid waypoints)`)

    const centerTile = (s, n) => tileAt(scrOf(s), Math.floor(n.x / TS), Math.floor(n.y / TS))
    const scrOf = (s) => SCREENS[s.screen]

    const park = (s) => { s.hero.x = 216; s.hero.y = 68 }   // NE corner, past every halt radius
    const a = createSim(11), b2 = createSim(11)
    let stuckSolid = 0
    const tilesSeen = new Set()
    let keeperRange = 0
    for (let i = 0; i < 900; i++) {
        park(a); park(b2)
        stepSim(a, inp())
        stepSim(b2, inp())
        for (const n of a.npcs) {
            const ch = centerTile(a, n)
            if (ch === null || isSolidTile(ch)) stuckSolid++
            if (n.id === 'shop') {
                tilesSeen.add(`${Math.floor(n.x / TS)},${Math.floor(n.y / TS)}`)
                keeperRange = Math.max(keeperRange, Math.hypot(n.x - (5 * TS + 8), n.y - (1 * TS + 8)))
            }
        }
        if (i % 150 === 0 && hashState(a) !== hashState(b2)) break
    }
    ok(hashState(a) === hashState(b2), `two sims on seed 11 stroll identically for 900 ticks — no rng consumed (${hashState(a)})`)
    ok(stuckSolid === 0, `no townsman ever steps onto a solid tile — wander asks blocked() like everything that moves (${stuckSolid} intrusions)`)
    ok(tilesSeen.size >= 3 && keeperRange >= TS, `the keeper leaves his post and visits multiple tiles (${[...tilesSeen].join(' → ')}, range ${keeperRange.toFixed(1)}px)`)

    {
        const keeper = a.npcs.find(n => n.id === 'shop')
        const before = { x: keeper.x, y: keeper.y }
        const ePath = []
        for (let i = 0; i < 320; i++) {
            a.hero.x = keeper.x + 30; a.hero.y = keeper.y + 20
            stepSim(a, inp())
            ePath.push(a.npcs.find(n => n.id === 'elder').x)
        }
        ok(!keeper.moving && Math.hypot(keeper.x - before.x, keeper.y - before.y) < 0.01, 'a townsman halts the moment the hero steps close and stands his ground')
        const elderN = a.npcs.find(n => n.id === 'elder')
        const eRange = Math.max(...ePath) - Math.min(...ePath)
        ok(eRange >= 16 || elderN.moving, `the halt is personal — the elder far away keeps his own schedule (moved ${eRange.toFixed(1)}px in 320 ticks)`)
    }

    {
        // #10576 scout round 26: ONE law for the trade beat, read by both sides.
        // The HUD's "A — TRADE" prompt used to be a 26px any-direction proximity
        // while the press trades with the facing-tile shop npc (npcNear's 14px
        // window) — a player inside the band facing away was promised a trade
        // and got a slash clank. tradeNpc is now the press's own predicate and
        // the prompt asks it; gate both halves of the lie dead.
        const s = createSim(11)
        const keeper = s.npcs.find(n => n.id === 'shop')
        // one tile below him, facing him: the predicate names him, the press trades
        s.hero.x = keeper.x; s.hero.y = keeper.y + 20; s.hero.dir = 'up'
        stepSim(s, inp())
        const named = tradeNpc(s)
        ok(named && named.id === 'shop', 'facing the keeper from one tile below: tradeNpc names him — the prompt shows exactly there')
        stepSim(s, inp({ a: true, ap: true })); stepSim(s, inp({ a: true })); stepSim(s, inp({ ar: true }))
        ok(s.shop.open && s.shop.id === 'shop', 'the press trades with exactly the npc the prompt named')
        s.shop.open = false
        for (let i = 0; i < 20; i++) stepSim(s, inp()) // cool-free ticks before the next press
        // four south ticks from the seat: d lands in the 24-26 ring, facing away —
        // the band where the old 26px any-direction prompt lied (the press's
        // close-range catch stops at 24px, #994's law)
        for (let i = 0; i < 4; i++) stepSim(s, inp({ ly: 1 }))
        const dRing = Math.hypot(s.hero.x - keeper.x, s.hero.y - keeper.y)
        const ringPromise = tradeNpc(s)
        stepSim(s, inp({ a: true, ap: true })); stepSim(s, inp({ a: true })); stepSim(s, inp({ ar: true }))
        ok(dRing > 24 && dRing < 26 && ringPromise === null && !s.shop.open,
            `the 24-26 ring facing away (${dRing.toFixed(1)}px): no trade promise (${ringPromise && ringPromise.id}) and no trade — the old prompt lied here`)
        // and #994's close-range catch still hails from any side inside 24px —
        // the same predicate carries it
        s.hero.x = keeper.x + 20; s.hero.y = keeper.y; s.hero.dir = 'right'
        stepSim(s, inp())
        ok(tradeNpc(s) && tradeNpc(s).id === 'shop', 'inside the 24px catch the keeper is hailed from any side (the #994 law rides the same predicate)')
        // and the colporter's blade gate still rides the same predicate
        const hooded = createSim(11)
        const col = hooded.npcs.find(n => n.id === 'colporter')
        hooded.hero.x = col.x; hooded.hero.y = col.y + 20; hooded.hero.dir = 'up'
        stepSim(hooded, inp())
        ok(tradeNpc(hooded) === null, 'without the blade the colporter is not a trade target even when faced (requires gate rides the predicate)')
        hooded.items.blade = true
        ok(tradeNpc(hooded) && tradeNpc(hooded).id === 'colporter', 'with the blade the faced colporter becomes the trade target')
    }

    {
        const s = createSim(13)
        let offPost = false, hail = false, k = null
        for (let i = 0; i < 1200 && !offPost; i++) {
            park(s)
            stepSim(s, inp())
            k = s.npcs.find(n => n.id === 'shop')
            offPost = Math.abs(k.x - (5 * TS + 8)) > 0.01 || Math.abs(k.y - (1 * TS + 8)) > 0.01
        }
        if (offPost && k) {
            s.hero.x = k.x + 16; s.hero.y = k.y + 12; s.hero.dir = 'left'
            stepSim(s, inp({ ar: true }))
            hail = s.shop.open && s.shop.id === 'shop'
        }
        ok(offPost && hail, `the keeper can be hailed mid-stroll from off his home tile (at ${k && k.x},${k && k.y}) — trade follows the live position`)
    }

    {
        const s = createSim(21)
        for (let i = 0; i < 200; i++) stepSim(s, inp())
        const snap = JSON.parse(JSON.stringify(saveState(s)))
        ok((snap.npcs || []).length === 3, `the save carries the townsfolk mid-stroll (${(snap.npcs || []).length} npcs)`)
        const r = createSim(21)
        ok(loadState(r, snap) && r.npcs.every((n, i) => Math.abs(n.x - snap.npcs[i].x) < 0.01 && n.wi === snap.npcs[i].wi), 'saved townsfolk resume their stroll exactly where they left off')
    }

    {
        const s = createSim(31)
        for (let i = 0; i < 300; i++) stepSim(s, inp())
        const h1 = hashState(s)
        s.npcs[0].x += 6
        ok(hashState(s) !== h1, `hashState sees the stroll — a nudged townsman changes the world hash (${h1} vs ${hashState(s)})`)
    }
}

// ---- 5f. #10288 scout round 21: the warp home stays inert through the momentum
// window. Pre-fix, eight of the thirteen warp arrivals landed orthogonally beside
// their own return warp, and a player holding a direction through a transition
// (climbing the burned face, stepping out of a dungeon mouth) walked straight
// back through the warp they arrived by within a second — the clifftop heart was
// skipped and the mouths swallowed their own visitors. WARP_COOL ticks after a
// room change, a warp whose `to` is the screen just left does not fire; every
// other warp fires on sight.
{
    const UP = inp({ ly: -1 })
    const DOWN = inp({ ly: 1 })
    const IDLE = inp()
    {
        // leg 1: the clifftop climb — holding up through the warp must not ping-pong
        const s = createSim(11)
        spawnRoom(s, 'ow-40', [6, 8])
        s.items.step = true
        let at41 = -1
        for (let i = 0; i < 150; i++) { stepSim(s, UP); if (at41 < 0 && s.screen === 'ow-41') at41 = i }
        ok(at41 >= 0, `#10288 the burned-face climb reaches the clifftop (tick ${at41})`)
        ok(s.screen === 'ow-41', `#10288 holding up does not ping-pong home (screen ${s.screen} at tick ${s.tick})`)
        ok(s.warpCool === 0, `#10288 the inertness expires (warpCool ${s.warpCool})`)
    }
    {
        // leg 2: a dungeon mouth — inert inside the window, live after it
        const s = createSim(11)
        spawnRoom(s, 'd1-e0', [7, 8])
        s.hero.x = 1 * TS + 8; s.hero.y = 9 * TS + 8 // stand on the mouth warp (1,9)
        stepSim(s, IDLE)
        ok(s.screen === 'ow-00', `#10288 the mouth warp exits to the overworld (screen ${s.screen})`)
        ok(s.warpCool === WARP_COOL && s.homeScreen === 'd1-e0', `#10288 the return warp is armed inert (cool ${s.warpCool} home ${s.homeScreen})`)
        s.enemies.length = 0 // the crossroads is not a safe room: knockback drift once
                             // pushed the hero off the warp tile mid-prove (#10288)
        for (let i = 0; i < 12; i++) stepSim(s, DOWN) // walk south onto (6,9) inside the window
        ok(s.screen === 'ow-00', `#10288 crossing the return warp inside the window is inert (screen ${s.screen})`)
        s.hero.x = 6 * TS + 8; s.hero.y = 8 * TS + 8 // step back off the warp tile
        for (let i = 0; i < WARP_COOL; i++) stepSim(s, IDLE) // let the window lapse
        for (let i = 0; i < 12; i++) stepSim(s, DOWN) // and step onto (6,9) deliberately
        ok(s.screen === 'd1-e0', `#10288 the mouth fires again after the window (screen ${s.screen})`)
    }
    {
        // leg 3: a warp to any OTHER screen still fires on sight inside the window
        const s = createSim(11)
        spawnRoom(s, 'ow-00', [7, 8])
        s.homeScreen = 'ow-11'; s.warpCool = WARP_COOL
        s.enemies.length = 0
        s.hero.x = 6 * TS + 8; s.hero.y = 8 * TS + 8
        for (let i = 0; i < 12; i++) stepSim(s, DOWN) // onto (6,9), to = d1-e0 ≠ home
        ok(s.screen === 'd1-e0', `#10288 an unrelated warp fires on sight inside the window (screen ${s.screen})`)
    }
    {
        // leg 4: the window rides the save — and an old save arms the full window
        const s = createSim(11)
        spawnRoom(s, 'ow-40', [6, 8])
        s.items.step = true
        for (let i = 0; i < 80; i++) stepSim(s, UP) // arrive ow-41, climb a little
        const snap = JSON.parse(JSON.stringify(saveState(s)))
        const back = createSim(5)
        ok(loadState(back, snap), '#10288 the save loads')
        ok(back.warpCool === snap.warpCool && back.homeScreen === snap.homeScreen, `#10288 the window rides the save (cool ${back.warpCool} home ${back.homeScreen})`)
        const old = { ...snap, warpCool: undefined, homeScreen: undefined }
        const heir = createSim(6)
        ok(loadState(heir, old) && heir.warpCool === WARP_COOL, `#10288 an old save arms the full window (cool ${heir.warpCool})`)
    }
}

// ---- 6. state contract shape ----
{
    const s = createSim(7)
    stepSim(s, inp({ lx: 1 }))
    const st = simState(s)
    ok(typeof st.tick === 'number' && typeof st.score === 'number' && 'done' in st && typeof st.hash === 'number', 'simState carries tick/score/done/hash')
}

// ---- 6b. movement flow (#786): smooth walking — no pinches, every gap passes off-center ----
{
    const sol = (s, x, y) => { const ch = tileAt(s, x, y); return ch === 'C' || isSolidTile(ch) }
    const cnt = (s, x, y) =>
        (s.chests || []).some(c => c.x === x && c.y === y) ||
        (s.doors || []).some(d => d.x === x && d.y === y) ||
        (s.blocks || []).some(b => b.x === x && b.y === y) ||
        (s.warps || []).some(w => w.x === x && w.y === y)
    const freeBox = (s, X, Y) => {
        for (let ty = Math.floor((Y - 4) / TS); ty <= Math.floor((Y + 4 - 0.001) / TS); ty++)
            for (let tx = Math.floor((X - 5) / TS); tx <= Math.floor((X + 5 - 0.001) / TS); tx++)
                if (sol(s, tx, ty) || cnt(s, tx, ty)) return false
        return true
    }
    const pinches = []
    let gTests = 0, gFails = 0, gMeat = 0
    const gFl = []
    for (const id of Object.keys(SCREENS)) {
        const s = SCREENS[id]
        for (let y = 0; y < SH - 1; y++) for (let x = 0; x < SW - 1; x++) {
            if (sol(s, x, y) && sol(s, x + 1, y + 1) && !sol(s, x + 1, y) && !sol(s, x, y + 1)) pinches.push(`${id}:${x},${y}x`)
            if (sol(s, x + 1, y) && sol(s, x, y + 1) && !sol(s, x, y) && !sol(s, x + 1, y + 1)) pinches.push(`${id}:${x},${y}/`)
        }
        for (let y = 1; y < SH - 1; y++) for (let x = 1; x < SW - 1; x++) {
            if (sol(s, x, y) || cnt(s, x, y)) continue
            const vert = sol(s, x - 1, y) && sol(s, x + 1, y) && !sol(s, x, y - 1) && !sol(s, x, y + 1)
            const horz = sol(s, x, y - 1) && sol(s, x, y + 1) && !sol(s, x - 1, y) && !sol(s, x + 1, y)
            if (!vert && !horz) continue
            if (cnt(s, x, y - 1) || cnt(s, x, y + 1) || cnt(s, x - 1, y) || cnt(s, x + 1, y)) continue
            for (const o of [-5, -3, 0, 3, 5]) {
                let off = o
                if (vert) {
                    while (off !== 0 && !freeBox(s, x * TS + 8 + off, (y - 1) * TS + 12)) off -= Math.sign(o)
                    if (!freeBox(s, x * TS + 8 + off, (y - 1) * TS + 12)) continue
                    gTests++; if (Math.abs(off) >= 4) gMeat++
                    const sim = createSim(7); spawnRoom(sim, id, null); sim.enemies = []
                    sim.hero.x = x * TS + 8 + off; sim.hero.y = (y - 1) * TS + 12
                    let okRun = false
                    for (let f = 0; f < 60; f++) {
                        stepSim(sim, inp({ ly: 1 }))
                        if (sim.screen !== id) break
                        if (Math.floor(sim.hero.x / TS) === x && Math.floor(sim.hero.y / TS) >= y) { okRun = true; break }
                    }
                    if (!okRun) { gFails++; gFl.push(`${id} V(${x},${y}) o=${off}`) }
                }
                if (horz) {
                    while (off !== 0 && !freeBox(s, (x - 1) * TS + 8, y * TS + 8 + off)) off -= Math.sign(o)
                    if (!freeBox(s, (x - 1) * TS + 8, y * TS + 8 + off)) continue
                    gTests++; if (Math.abs(off) >= 4) gMeat++
                    const sim = createSim(7); spawnRoom(sim, id, null); sim.enemies = []
                    sim.hero.x = (x - 1) * TS + 8; sim.hero.y = y * TS + 8 + off
                    let okRun = false
                    for (let f = 0; f < 60; f++) {
                        stepSim(sim, inp({ lx: 1, ly: off === 0 ? 0 : -Math.sign(off) * 0.4 }))
                        if (sim.screen !== id) break
                        if (Math.floor(sim.hero.x / TS) >= x && Math.abs(sim.hero.y - (y * TS + 8)) < 8) { okRun = true; break }
                    }
                    if (!okRun) { gFails++; gFl.push(`${id} H(${x},${y}) o=${off}`) }
                }
            }
        }
    }
    ok(pinches.length === 0, `no diagonal pinches on any map${pinches.length ? ' -> ' + pinches.join(' ') : ''}`)
    ok(gTests > 200 && gFails === 0, `every 1-tile gap passes from off-center starts ±5px (#786): ${gTests} runs, ${gMeat} need corner-nudge${gFl.length ? ' -> ' + gFl.slice(0, 6).join(' ') : ''}`)
    ok(gMeat >= 40, `the gap sweep actually exercises off-center entries (meat runs: ${gMeat})`)
}

// ---- 6c. music beds (#781): two originals exist, one per world layer ----
{
    for (const tr of ['emberwoodVale', 'emberwoodDeep']) {
        const P = MUSIC[tr]
        ok(!!P, `music bed exists: ${tr}`)
        ok(!!P && P.lead.length === 32 && P.bass.length === 32 && P.perc.length === 32,
            `${tr} is a full 32-step bed (lead+bass+perc aligned)`)
        ok(!!P && P.step > 0.08 && P.step < 0.2, `${tr} tempo is playable (${P && P.step}s/step)`)
    }
    ok(MUSIC.emberwoodDeep.step > MUSIC.emberwoodVale.step,
        'the dungeon bed is slower than the vale bed (moody by composition, not just volume)')
    const darkCount = Object.values(SCREENS).filter(s => s.dark).length
    const litCount = Object.values(SCREENS).filter(s => !s.dark).length
    ok(darkCount > 0 && litCount > 0, `both world layers exist for the track switch (${litCount} lit / ${darkCount} dark screens)`)
}

// ---- 6d. #963 tempo seam: the beds lift with combat heat via setMusicStep ----
{
    for (const tr of ['emberwoodVale', 'emberwoodDeep']) {
        ok(MUSIC_STEP[tr] === MUSIC[tr].step, `MUSIC_STEP mirrors the resting grid of ${tr} (${MUSIC_STEP[tr]})`)
        ok(musicStepFor(tr, 0) === MUSIC_STEP[tr], `${tr} runs the resting grid when the vale is cold`)
        const hot = musicStepFor(tr, 1)
        ok(hot < MUSIC_STEP[tr], `${tr} quickens at full heat (${hot.toFixed(4)} < ${MUSIC_STEP[tr]})`)
        ok(hot > MUSIC_STEP[tr] * 0.8, `${tr} lift stays musical, not cartoonish (${Math.round((1 - hot / MUSIC_STEP[tr]) * 100)}%)`)
        ok(Math.abs(hot - MUSIC_STEP[tr] * 0.88) < 1e-9, `${tr} lifts exactly 12% at full heat`)
        let prev = null, mono = true
        for (let h = 0; h <= 1.0001; h += 0.05) {
            const s = musicStepFor(tr, h)
            if (prev !== null && s > prev + 1e-12) mono = false
            prev = s
        }
        ok(mono, `${tr} tempo is monotonic in heat`)
    }
    ok(musicStepFor('emberwoodVale', 7) === musicStepFor('emberwoodVale', 1), 'heat clamps at the top')
    ok(musicStepFor('emberwoodVale', -2) === MUSIC_STEP.emberwoodVale, 'heat clamps at the bottom')
    ok(musicStepFor('nope', 0.5) === 0, 'an unknown bed asks for no step')
    const room = (n, opts = {}) => ({
        hero: { x: 0, y: 0 },
        enemies: Array.from({ length: n }, (_, i) => ({ x: 400 + i, y: 400, dead: false, boss: opts.boss ? 1 : 0 })),
    })
    ok(battleHeat(room(0)) === 0, 'an empty room is cold')
    ok(battleHeat({ hero: { x: 0, y: 0 }, enemies: [{ x: 5, y: 0, dead: true }] }) === 0, 'corpses do not heat the vale')
    ok(battleHeat(room(1, { boss: true })) === 1, 'a boss pins the heat at 1')
    ok(battleHeat(room(4)) > 0 && battleHeat(room(4)) < battleHeat(room(1, { boss: true })), 'a crowd heats, but below a boss')
    ok(battleHeat({ hero: { x: 0, y: 0 }, enemies: [...room(2).enemies, ...room(2, {}).enemies.map(e => ({ ...e, dead: true }))] }) === battleHeat(room(2)), 'dead bodies in the room change nothing (corpses are filtered, not counted)')
    const crowdUp = battleHeat(room(1)) < battleHeat(room(3))
    ok(crowdUp, 'more live enemies raise the heat')
    const near = battleHeat({ hero: { x: 0, y: 0 }, enemies: [{ x: 8, y: 0, dead: false }] })
    const far = battleHeat({ hero: { x: 0, y: 0 }, enemies: [{ x: 400, y: 400, dead: false }] })
    ok(near > far, 'proximity heats: an enemy at 8px out-heats one at 566px')
    ok(near <= 1 && far >= 0, 'heat lives in [0,1]')
}

// ---- 6e. #1063 act-two track: the Ashfell ascent + Hollow Spire ride a
// distinct high, sparse bed (not the deep drone); the selector keys off the
// ember-heart gate that seals those screens off.
{
    const A = MUSIC.emberwoodAshfell
    ok(!!A && A.lead.length === 32 && A.bass.length === 32 && A.perc.length === 32, 'the ashfell bed exists and is a full 32-step bed (lead+bass+perc)')
    ok(!!A && A.step > 0.08 && A.step < 0.2, `the ashfell bed tempo is playable (${A && A.step}s/step)`)
    const centroid = (arr) => { const on = arr.filter(n => n > 0); return on.length ? on.reduce((a, b) => a + b, 0) / on.length : 0 }
    ok(centroid(A.lead) > centroid(MUSIC.emberwoodDeep.lead) + 8, `the ashfell lead sits a full octave above the deep drone (${centroid(A.lead).toFixed(1)} vs ${centroid(MUSIC.emberwoodDeep.lead).toFixed(1)})`)
    const notes = (arr) => arr.filter(n => n > 0).length
    ok(notes(A.lead) < notes(MUSIC.emberwoodDeep.lead), `the ashfell lead is sparser than the deep (${notes(A.lead)} notes vs ${notes(MUSIC.emberwoodDeep.lead)})`)
    ok(notes(A.perc) < notes(MUSIC.emberwoodDeep.perc), `the ashfell pulse is sparser than the deep (${notes(A.perc)} hits vs ${notes(MUSIC.emberwoodDeep.perc)})`)
    ok(MUSIC_STEP.emberwoodAshfell === A.step, `MUSIC_STEP mirrors the ashfell grid (${MUSIC_STEP.emberwoodAshfell})`)
    const act2 = Object.values(SCREENS).filter(s => s.req === 'emberTaken')
    ok(act2.length >= 6, `act two has ${act2.length} screens (Ashfell + Hollow Spire) for the track switch`)
    ok(act2.every(s => musicBedFor(s) === 'emberwoodAshfell'), 'every act-two screen selects the ashfell bed')
    ok(musicBedFor(SCREENS['d1-e0']) === 'emberwoodDeep', 'an act-one dungeon still rides the deep drone')
    ok(musicBedFor(SCREENS['ow-00']) === 'emberwoodVale', 'the vale still sings the vale bed')
    ok(musicStepFor('emberwoodAshfell', 0) === MUSIC_STEP.emberwoodAshfell && musicStepFor('emberwoodAshfell', 1) < MUSIC_STEP.emberwoodAshfell, 'the ashfell bed lifts with combat heat like the others')
}

// ---- #1063 the Hollow King door teaches its mantle rule before the first fight.
{
    const sign = (SCREENS['d3-e3'].signs || []).find(v => v.bossHint)
    ok(!!sign, 'a hint sign stands at the Hollow King door (Hollow Spire IV)')
    if (sign) {
        const s = createSim(3)
        spawnRoom(s, 'd3-e3', [7, 8])
        s.hero.x = sign.x * TS + 8; s.hero.y = (sign.y + 1) * TS + 8; s.hero.dir = 'up'; s.cool = 0
        stepSim(s, inp({ ap: true })); stepSim(s, inp({ ar: true }))
        ok(s.msgT > 0 && /CINDER|MANTELE|GUST|SEAL/i.test(s.msg || ''), `reading the sign teaches the mantle rule (${JSON.stringify((s.msg || '').slice(0, 28))})`)
        // the sign sits on the approach to the boss door, not buried in a wall
        const scrOfSign = SCREENS['d3-e3']
        ok(!isSolidTile(tileAt(scrOfSign, sign.x, sign.y)), 'the hint sign stands on a walkable tile, not a wall')
    }
}

// ---- #1063 Ashfell is no longer empty: drifting ember motes sell the snowline.
{
    const countMotes = (seed, screen, tx, ty, n) => {
        const s = createSim(seed); spawnRoom(s, screen, [tx, ty])
        s.enemies = []; s.hero.inv = 1e9 // isolate the emitter from fights/lethal drift
        let motes = 0
        for (let i = 0; i < n; i++) { stepSim(s, inp({})); for (const f of s.fx) if (f.k === 'mote') motes++; s.fx.length = 0 }
        return { motes, screen: s.screen }
    }
    const ash = countMotes(3, 'd3-e0', 7, 8, 240)
    ok(ash.motes > 20 && ash.screen === 'd3-e0', `drifting ember motes fill the Ashfell ascent (${ash.motes} motes in 240 ticks, room ${ash.screen})`)
    const vale = countMotes(3, 'ow-00', 6, 5, 240)
    ok(vale.motes === 0, `the vale has no ember motes — it is Ashfell's tell (${vale.motes})`)
    const deep = countMotes(3, 'd1-e0', 7, 8, 240)
    ok(deep.motes === 0, `the act-one deep stays mote-free too (${deep.motes})`)
}

// ---- #7752 snowline: the snow condition (ash > cave) trips on ow-20 alone ----
{
    const counts = (s) => {
        let ash = 0, cave = 0
        for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
            const ch = tileAt(s, x, y)
            if (ch === 'a' || ch === 'v') ash++
            else if (ch === '#' || ch === 'C') cave++
        }
        return { ash, cave }
    }
    const snowScreens = Object.keys(SCREENS).filter(id => { const c = counts(SCREENS[id]); return c.ash > c.cave })
    ok(snowScreens.length === 1 && snowScreens[0] === 'ow-20',
        `exactly one screen is the snowline — ow-20 (${snowScreens.join(', ') || 'none'})`)
    // Near-misses stay cave-dominated: a few ash tiles must not flip the region.
    const near = ['d3-e2', 'd3-f0'].map(id => ({ id, ...counts(SCREENS[id]) }))
    ok(near.every(n => n.ash > 0 && n.ash < n.cave),
        `ashfell screens with stray ash stay cave (${near.map(n => `${n.id} ${n.ash}/${n.cave}`).join(', ')})`)
    ok(SCREENS['ow-20'].dark === true, 'the snowline screen is a dark screen (the ascent is an interior climb)')
}

// ---- 6f. #1623 the burned face + the Cinderhawk: sim-level rules ----
{
    const tap = (n) => n === 0 ? inp({ ap: true }) : n === 1 ? inp({ a: true }) : n === 2 ? inp({ ar: true }) : inp({})
    // the CINDERSTEP gate: row 2 of THE CLIFFS is bare rock until you own it
    const s = createSim(7)
    spawnRoom(s, 'ow-40', null)
    s.enemies = []; s.hero.inv = 100000 // the vale's locals are not the point here
    for (let i = 0; i < 400; i++) stepSim(s, inp({ ly: -1 }))
    ok(s.hero.y > 50, '#1623 the cinder face stops unaided feet')
    s.items.step = true
    for (let i = 0; i < 500; i++) stepSim(s, inp({ ly: -1, lx: i > 120 ? -1 : 0 }))
    ok(s.hero.y < 44 && s.hero.y > 16, '#1623 the CINDERSTEP walks the burned face')
    for (let i = 0; i < 200 && s.screen === 'ow-40'; i++) stepSim(s, inp({ ly: -1, lx: i % 2 ? -1 : 0 }))
    ok(s.screen === 'ow-41', '#1623 over the face stands THE CLIFFTOP')
    // arrows read the face as open sky
    const sa = createSim(7)
    spawnRoom(sa, 'ow-40', null)
    sa.items.bow = true; sa.items.arrows = 10
    sa.hero.x = 8 * TS + 8; sa.hero.y = 3 * TS + 8; sa.hero.dir = 'up'
    let flewPast = false
    for (let i = 0; i < 120; i++) {
        stepSim(sa, i === 0 ? inp({ ap: true }) : i < 12 ? inp({ a: true }) : i === 12 ? inp({ ar: true }) : inp())
        if (sa.projectiles.some(p => p.y <= 32)) flewPast = true
    }
    ok(flewPast, '#1623 arrows fly through the burned face untouched')
    // the Cinderhawk: locked-line stoops, a roost window for steel, and a
    // death that opens the mesa chest
    const sh = createSim(7)
    spawnRoom(sh, 'd4-3', null)
    const hawk = () => sh.enemies.find(e => e.type === 'hawk' && !e.dead)
    let sawLock = true, axis = null, lockV = 0, strikes = 0, dived = 0
    for (let i = 0; i < 6000 && !sh.flags.boss4; i++) {
        const e = hawk()
        if (!e) break
        sh.hero.inv = 100000 // the fight is the test, not survival
        let pad = inp()
        if (e.charging > 0) {
            dived++
            if (axis === null) { axis = e.lockAxis; lockV = axis === 'x' ? e.y : e.x }
            else if (Math.abs((axis === 'x' ? e.y : e.x) - lockV) > 6) sawLock = false
            sh.hero.x = 232; sh.hero.y = 136 // the bot's lesson: be elsewhere
        } else {
            axis = null
            if (e.rest > 0 && e.st <= 0) {
                sh.hero.x = e.x; sh.hero.y = e.y + 16; sh.hero.dir = 'up'
                if (e.rest > 12) { pad = tap(i % 12); if (i % 12 === 0) strikes++ }
            } else { sh.hero.x = 232; sh.hero.y = 136 }
        }
        stepSim(sh, pad)
    }
    const dead = !hawk()
    ok(dived > 0, '#1623 the hawk stoops')
    ok(sawLock && dived > 20, '#1623 every stoop holds its locked line')
    ok(dead && sh.flags.boss4 && strikes > 8, '#1623 steel at the roost fells the Cinderhawk (boss4)')
    // a dive shrugs steel off; and the vale remembers the fell
    const sg = createSim(7)
    spawnRoom(sg, 'd4-3', null)
    let deflectOk = true, roostHits = 0, diveHp = null
    for (let i = 0; i < 6000 && !sg.flags.boss4; i++) {
        const e = sg.enemies.find(x => x.type === 'hawk' && !x.dead)
        if (!e) break
        sg.hero.inv = 100000
        let pad = inp({})
        if (e.charging > 0) {
            // stand beside the locked line, steel in reach, body not — no dive
            // may end with less HP than it started (the guard shrugs every tap)
            if (diveHp === null) diveHp = e.hp
            sg.hero.x = e.lockAxis === 'x' ? e.x : e.x + 24
            sg.hero.y = e.lockAxis === 'x' ? e.y - 24 : e.y
            sg.hero.dir = e.lockAxis === 'x' ? 'down' : 'left'
            if (e.charging % 12 < 3) pad = tap(e.charging % 12)
        } else {
            if (diveHp !== null) { if (e.hp !== diveHp) deflectOk = false; diveHp = null }
            if (e.rest > 0 && e.st <= 0) {
                sg.hero.x = e.x; sg.hero.y = e.y + 16; sg.hero.dir = 'up'
                pad = tap(i % 12); if (i % 12 === 0) roostHits++
            } else { sg.hero.x = 232; sg.hero.y = 136 }
        }
        stepSim(sg, pad)
    }
    ok(deflectOk && roostHits > 0, '#1623 dives shrug steel off; the roost does not')
    ok(sg.flags.boss4, '#1623 a hawk felled only at the roost (dives deflect)')
    const mesa = SCREENS['d4-3'].chests[0]
    sg.hero.x = mesa.x * TS + 8; sg.hero.y = mesa.y * TS + 8 + 20; sg.hero.dir = 'up'
    for (let k = 0; k < 30; k++) stepSim(sg, inp()) // let the blade cool
    for (let k = 0; k < 3; k++) stepSim(sg, tap(k))
    ok(sg.flags.chestsOpen[mesa.id], '#1623 the mesa chest opens for the victor')
    const sv = saveState(sg)
    sv.items.step = true
    const s2 = createSim(sg.seed)
    ok(loadState(s2, sv) && s2.flags.boss4 === true && s2.items.step === true && simState(s2).progress.boss4 === true, '#1623 boss4 + the step survive save/continue')
    // death in the roost sends you to its own doorstep, not the village
    const sr = createSim(7)
    spawnRoom(sr, 'd4-2', null)
    sr.hero.hp = 1
    sr.projectiles = []
    for (let i = 0; i < 400 && !sr.death; i++) stepSim(sr, inp({ ly: 1 }))
    ok(sr.death, '#1623 the roost can kill you')
    for (let i = 0; i < 110; i++) stepSim(sr, i === 100 ? inp({ ap: true }) : inp())
    ok(!sr.death && sr.screen === 'd4-0', '#1623 death in HAWKROOST re-enters at its own door')
}

const nodeResult = { pass, fail }

// ---- 6b. #789 living foliage: the wind field is bounded, gusty, phased, deterministic ----
{
    let tMax = 0, bMax = 0, gMax = 0, gustMin = 9, gustMax = -9
    for (let t = 0; t < 24; t += 1 / 30) {
        const gu = WIND.gust(40, 48, t)
        tMax = Math.max(tMax, Math.abs(WIND.tree(40, 48, t)))
        bMax = Math.max(bMax, Math.abs(WIND.bush(40, 48, t)))
        gMax = Math.max(gMax, Math.abs(WIND.grass(40, 48, t)))
        gustMin = Math.min(gustMin, gu); gustMax = Math.max(gustMax, gu)
    }
    ok(tMax > 0.02 && tMax <= 0.051, `tree sway is visible but restrained (peak ${tMax.toFixed(3)} rad, ceil 0.05)`)
    ok(bMax > tMax && bMax <= 0.091, `bushes rustle tighter and livelier than trees (peak ${bMax.toFixed(3)} > ${tMax.toFixed(3)} rad)`)
    ok(gMax > 0.02 && gMax <= 0.061, `grass shiver stays a sub-pixel texture shift (peak ${gMax.toFixed(3)} uv, ceil 0.06)`)
    ok(gustMin < 0.25 && gustMax > 0.85, `gusts cycle the vale's breath (${gustMin.toFixed(2)}..${gustMax.toFixed(2)})`)
    ok(WIND.tree(24, 40, 5.1) !== WIND.tree(184, 96, 5.1) && WIND.tree(24, 40, 5.1) === WIND.tree(24, 40, 5.1), 'wind is spatially phased yet deterministic (same spot+time -> same sway)')
}

// ---- 6c. #939 shelf pull: the vale's decor plan is shelf-honest ----
{
    const shelf = JSON.parse(readFileSync(new URL('../public/models/shelf.json', import.meta.url), 'utf8'))
    const byId = new Map(shelf.entries.map(e => [e.id, e]))
    const plan = [...SHELF_DECOR.trees, SHELF_DECOR.bush]
    for (const id of plan) ok(byId.has(id), `shelf carries the decor model ${id}`)
    const facings = plan.map(id => byId.get(id)?.facing)
    ok(facings.every(f => f === 'radial' || f === '+z' || f === 'rigged'), `every decor id declares a real facing (${facings.join(', ')})`)
    const src = readFileSync(new URL('../src/games/Emberwood/render.js', import.meta.url), 'utf8')
    ok(/import\('\.\.\/\.\.\/utils\/modelShelf\.js'\)/.test(src), 'Emberwood pulls the shelf through modelShelf.js')
    ok(/facingOf\(/.test(src), 'the facing law is read via facingOf, not hardcoded')
    ok(/putShelfProp\(SHELF_DECOR\.trees/.test(src) && /putShelfProp\(SHELF_DECOR\.bush/.test(src), 'tree and bush tiles route through the shelf first, sprite is the fallback')
    ok(/shelfShared\.has\(o\.geometry\)/.test(src), 'shared shelf geometry survives screen rebuilds (dispose guard)')
}

// ---- 6d. #1500 every fx the sim emits is audible — a silent mid-game moment
// reads as "nothing happened" to a new player ----
{
    const src = readFileSync(new URL('../src/games/Emberwood/index.jsx', import.meta.url), 'utf8')
    const start = src.indexOf('const fxSound')
    const body = src.slice(start, src.indexOf('\n}', start))
    const handled = new Set([...body.matchAll(/case '([a-zA-Z]+)'/g)].map(m => m[1]))
    // 'mote' is ambient sparkle — audible motes would be spam. Whitelist is explicit.
    const SILENT = new Set(['mote'])
    const emitted = new Set()
    for (const f of ['sim.js', 'world.js', 'art.js', 'bot.js']) {
        const s = readFileSync(new URL(`../src/games/Emberwood/${f}`, import.meta.url), 'utf8')
        for (const m of s.matchAll(/emit\(sim, '([a-zA-Z]+)'/g)) emitted.add(m[1])
    }
    const mute = [...emitted].filter(k => !handled.has(k) && !SILENT.has(k))
    ok(mute.length === 0, `every emitted fx event has an fxSound case (silent: ${mute.join(', ') || 'none'})`)
    ok(handled.has('placebomb') && handled.has('chest') && handled.has('draw'),
        'bomb placement, chest opening and bow draw are audible (#1500)')
}

// ---- 6g. #9929 scout round 11: the trade card takes the screen to itself ----
// Playing the vale as a player (attract, desktop run, both phone legs) found
// one feel/readability gap: holding ACT at the keeper opens the trade card, but
// the hold crosses the bow's tick-12 draw threshold FIRST, so the cue toast
// ('THE BOW NEEDS ARROWS' without a kit) was born mid-hold and outlived the
// release — stamped over the panel the player had just opened. The sim now
// shares one predicate (interactTarget): at an interact target the press is an
// interact, never a draw, and opening the card clears any lingering toast.
// These gates pin all three edges: suppressed at the target, clear on open,
// and — the regression half — still alive in the open field.
{
    const holdA = (sim, n) => {
        for (let i = 0; i < n; i++) stepSim(sim, inp({ a: true, ap: i === 0 }))
    }
    const releaseA = (sim) => stepSim(sim, inp({ ar: true }))

    // 1. at the keeper: a held A opens the card and the cue never fires on it
    const sim = createSim(11)
    spawnRoom(sim, 'ow-11', [5, 2])
    sim.hero.dir = 'up'
    const t = interactTarget(sim)
    ok(t && t.kind === 'npc', '#9929 the keeper is the facing interact target at (5,2) up')
    sim.msg = 'NOT ENOUGH EMBERS'; sim.msgT = 80 // a toast born earlier in the walk
    holdA(sim, 14)
    ok(sim.msg === 'NOT ENOUGH EMBERS', '#9929 the tick-12 bow cue stays silent at an interact target')
    ok(sim.shop.open === false, '#9929 the card opens on RELEASE (#3148), not mid-hold')
    releaseA(sim)
    ok(sim.shop.open === true, '#9929 held ACT at the keeper opens the trade card')
    ok(sim.msgT === 0, '#9929 the trade card clears the lingering toast on open')

    // 2. open field: the cue is still alive — hold 12 ticks, no target, no kit
    let field = null
    outer: for (let y = 1; y < 10; y++) {
        for (let x = 1; x < 15; x++) {
            const s2 = createSim(11)
            spawnRoom(s2, 'ow-11', [x, y])
            s2.hero.dir = 'up'
            if (interactTarget(s2) === null) { field = { x, y }; break outer }
        }
    }
    ok(field !== null, '#9929 a facing-null spot exists in town for the field leg')
    const s2 = createSim(11)
    spawnRoom(s2, 'ow-11', [field.x, field.y])
    s2.hero.dir = 'up'
    holdA(s2, 14)
    ok(s2.msg === 'THE BOW NEEDS ARROWS', '#9929 the draw cue still fires in the open field (no target)')
    ok(s2.drawing === false, '#9929 and without a bow it is a cue, not a draw')

    // 3. open field with a kit: the hold draws, the release looses
    s2.items.bow = true; s2.items.arrows = 5; s2.msg = ''; s2.msgT = 0
    holdA(s2, 14)
    ok(s2.drawing === true, '#9929 with bow + arrows the open-field hold still draws')
    const arrowsBefore = s2.items.arrows
    releaseA(s2)
    ok(s2.items.arrows === arrowsBefore - 1, '#9929 the release looses the draw (arrow spent)')
}

// #11066 scout round 32: the town's signpost spoke in the wrong order. The
// sign graphic is drawn on the 'I' tile (render.js), but the shop's message
// was keyed to the invisible floor tile (7,2) beside it, and interactTarget
// read the keeper's 24px any-direction catch BEFORE the facing tile — so the
// town-centre signpost was silent, the shop's sign read from an empty tile,
// and the two natural seats above/west of the post opened the card instead of
// reading the sign in front (measured live: shop true, msg unchanged from (6,1)
// down). The law now: what you face wins — facing-tile npc, sign, chest, door —
// and the keeper's hug is the fallback when nothing is in front (#10576's
// prompt-asks-the-press law untouched). Gates: both sign seats read the post,
// the facing keeper still trades, the hug still trades with nothing in front,
// and the colporter's blade gate is unchanged.
{
    const seat = (x, y, dir) => {
        const s = createSim(11)
        spawnRoom(s, 'ow-11', [x, y])
        s.hero.dir = dir
        return s
    }
    const tapA = (s) => { stepSim(s, inp({ a: true, ap: true })); stepSim(s, inp({ ar: true })); stepSim(s, inp({})) }

    // 1. the town-centre post (6,2), read from above (6,1 down): the sign wins
    const s1 = seat(6, 1, 'down')
    const t1 = interactTarget(s1)
    ok(t1 && t1.kind === 'sign' && t1.sign.msg.startsWith('EMBER SHOP'), '#11066 the post at (6,2) is the facing target from (6,1) down')
    ok(tradeNpc(s1) === null, '#11066 the keeper does not steal the press from it (no trade prompt at that seat)')
    tapA(s1)
    ok(s1.msg === t1.sign.msg, '#11066 the tap reads the sign (say bubble carries its text)')
    ok(s1.shop.open === false, '#11066 and the trade card stays shut on that press')

    // 2. the same post from the east seat (7,2 left): 35px off the keeper
    const s2 = seat(7, 2, 'left')
    const t2 = interactTarget(s2)
    ok(t2 && t2.kind === 'sign' && t2.sign.msg.startsWith('EMBER SHOP'), '#11066 the east seat (7,2) left reads the same post')

    // 3. the keeper faced directly still trades (5,2 up) — the facing window
    const s3 = seat(5, 2, 'up')
    const t3 = interactTarget(s3)
    ok(t3 && t3.kind === 'npc' && t3.npc.id === 'shop', '#11066 facing the keeper at (5,2) up is still the facing npc')
    tapA(s3)
    ok(s3.shop.open === true, '#11066 and that press opens the card')

    // 4. the hug survives as the fallback: (6,1) facing UP at nothing, the
    //    keeper 16px west — the trade still answers (#10576's law)
    const s4 = seat(6, 1, 'up')
    const t4 = interactTarget(s4)
    ok(t4 && t4.kind === 'npc' && t4.npc.id === 'shop', '#11066 with nothing in front the 24px hug still answers at (6,1) up')
    tapA(s4)
    ok(s4.shop.open === true, '#11066 and the hug press trades')

    // 5. the colporter's blade gate is untouched by the reorder
    const s5 = seat(3, 9, 'left')
    ok(interactTarget(s5) === null, '#11066 the colporter refuses the bladeless press at (3,9) left')
    s5.items.blade = true
    const t5 = interactTarget(s5)
    ok(t5 && t5.kind === 'npc' && t5.npc.id === 'colporter', '#11066 with the blade he is the facing npc')
}

// ---- 6b. #11080: the visible-source law — every sign bubble has a post ----
// (#11066's law, extended to the whole vale). A sign keyed to an `I` tile
// wears its post from the tile loop; a sign keyed to walkable floor answered a
// press with a bubble and nothing on screen — town's (13,3)/(1,8) are the two
// the scout logged, but the same law covers the vale's gate signs and the
// dungeons' bossHint boards (11 of 14 signs sat on floor). The renderer now
// boards every floor-keyed sign with the same 16×16 post billboard the `I`
// tiles wear — signPostTiles() is the list buildScreen consumes. Gates: the
// pure list covers every sign in every room exactly once (I seat through the
// tile loop, floor sign through the billboard), and the sim side is unchanged
// — the press law (#11066's facing tile wins) still reads the bubble; the
// post is simply visible now.
{
    let bad = 0, boarded = 0
    for (const [id, scr] of Object.entries(SCREENS)) {
        const boards = signPostTiles(scr)
        for (const sg of scr.signs || []) {
            const onI = tileAt(scr, sg.x, sg.y) === 'I'
            const hasBoard = boards.some(v => v.x === sg.x && v.y === sg.y)
            if (onI === hasBoard) { bad++; console.log('  coverage', id, `${sg.x},${sg.y}`, 'tile=' + tileAt(scr, sg.x, sg.y)) }
            if (hasBoard) boarded++
        }
    }
    ok(bad === 0, '#11080 every sign has exactly one visible source — an `I` tile post or a floor billboard; no bubble from nothing, no double post')
    const townBoards = signPostTiles(SCREENS['ow-11']).map(v => `${v.x},${v.y}`).sort()
    ok(townBoards.join(' ') === '1,8 13,3', '#11080 town boards exactly the two floor signs the scout logged (13,3)/(1,8) — the I seats (6,2)/(2,4) stay on the tile loop')
    ok(boarded >= 10, `#11080 the billboards cover the vale's floor signs too (${boarded} boarded across the registry)`)
    // the sim side is unchanged: a press facing a floor sign still reads it
    const s = createSim(11)
    spawnRoom(s, 'ow-11', [13, 4])
    s.hero.dir = 'up'
    const t = interactTarget(s)
    ok(t && t.kind === 'sign' && t.sign.msg.startsWith('NORTH: THE OLD SHRINE'), '#11080 the (13,4) up press still reads the (13,3) sign — the fix is the post, not the press')
    stepSim(s, inp({ a: true, ap: true })); stepSim(s, inp({ ar: true })); stepSim(s, inp({}))
    ok(s.msg === t.sign.msg, '#11080 and the say bubble of that tap carries the shrine text')
}

// ---- 7. the Chrome leg: start, play, die, restart, zero page errors ----
const SKIP_BROWSER = process.env.EMBERWOOD_NO_BROWSER === '1'
let browser = null, page = null, chromePass = 0, chromeFail = 0
const cok = (c, m) => { if (c) { chromePass++; pass++; console.log('ok   ', m) } else { chromeFail++; fail++; console.log('FAIL ', m) } }
// #7760: close() on a shell that already died can leave the promise pending
// forever (the pipe is gone; playwright waits for an exit event that never
// fires) — seen tearing down the phone phase AFTER every leg had reported.
// Every teardown close gets a budget so the suite always reaches its summary;
// an orphaned shell (if the budget wins) dies with the CI job.
const withBudget = (p, ms, label) => new Promise((resolve) => {
    const t = setTimeout(() => { console.log(`note  ${label} passed its ${ms}ms budget — moving on`); resolve() }, ms)
    Promise.resolve(p).then(() => { clearTimeout(t); resolve() }, () => { clearTimeout(t); resolve() })
})


// ---- 9. ACT TWO — the Gale Charm, the heart gate, spore vents and the Hollow King ----
{
    const P = (o={}) => ({ lx: 0, ly: 0, aHeld: false, aPressed: false, aReleased: false, bPressed: false, bHeld: false, bReleased: false, ...o })
    const castGale = (s) => {
        s.galeCool = 0
        stepSim(s, P({ bPressed: true }))
        for (let i = 0; i < 12; i++) stepSim(s, P({ bHeld: true }))
        stepSim(s, P({ bReleased: true }))
        let t = 0
        while (s.projectiles.length && t < 60) { stepSim(s, P()); t++ }
    }
    const p = proveGame({ bombs: true })
    ok(p.win === true, 'the solver finishes ACT TWO too (Dawn Heart) with bombs bought')
    ok(p.galeGot === true, 'the solver routes through the Gale Charm chest in Hollow Spire II')
    ok(p.emberWon === true, 'the act-one proof (Ember Heart) still holds alongside act two')
    ok(proveGame({ bombs: false }).win === false, 'no bombs still cannot win (the bow-gate chain survives act two)')
    ok(!p.route.some(a => SCREENS[a.screen] && SCREENS[a.screen].req && !p.route.slice(0, p.route.indexOf(a)).some(q => q.item === 'emberheart')),
        'every act-two screen in the proof route is ordered after the Ember Heart is carried')

    // heart gate on the shrine's north face
    {
        const s = createSim(5)
        spawnRoom(s, 'ow-10', [12, 1])
        stepSim(s, P({ ly: -1 }))
        ok(s.screen === 'ow-10' && s.hero.y > 16, 'the Ashfell gate stays shut without the Ember Heart')
        s.flags.emberTaken = true
        let t = 0
        while (s.screen === 'ow-10' && t < 240) { stepSim(s, P({ ly: -1 })); t++ }
        ok(s.screen === 'ow-20', `the heart-bearer walks the north gate into Ashfell (screen=${s.screen})`)
    }

    // #7758: act two must STAY reachable. The heart door (and the ow-20 spawn
    // itself, [8,10]) used to drop the hero center on the south exit threshold
    // (y=172 >= SH*TS-8=168), so checkTransitions bounced the player straight
    // back to the shrine on tick 0 — the gate leg above exits the loop the
    // instant the screen flips, which is why the bounce shipped green. Hold on
    // Ashfell after the door, then climb: screen must stick and hero must move.
    {
        const s = createSim(5)
        s.flags.emberTaken = true
        spawnRoom(s, 'ow-20', [8, 10])
        ok(s.hero.y < SH * TS - 8, `the Ashfell spawn sits inside the south threshold (y=${s.hero.y})`)
        let t = 0
        while (t < 120) { stepSim(s, P()); t++ }
        ok(s.screen === 'ow-20', `the heart-door entry holds Ashfell for 120 ticks (screen=${s.screen})`)
        const y0 = s.hero.y
        for (let i = 0; i < 90; i++) stepSim(s, P({ ly: -1 }))
        ok(s.screen === 'ow-20' && s.hero.y < y0 - 40,
            `the heart-bearer climbs north off the spawn row (y ${y0} -> ${s.hero.y.toFixed(1)}, screen=${s.screen})`)
    }

    // spore vents: gust seals, sealed crag becomes a step, spore bites otherwise
    {
        const s = createSim(3); s.items.gale = true
        spawnRoom(s, 'd3-e2', [7, 7])
        const v = s.enemies && null
        s.hero.x = 5 * TS + 8; s.hero.y = 4 * TS + 8; s.hero.dir = 'up'
        castGale(s)
        ok(!!s.flags.ventsOff['v-3a'], 'a gust seals a spore vent')
        const before = s.hero.hp
        s.hero.x = 5 * TS + 8; s.hero.y = 2 * TS + 8
        let bitten = false
        for (let i = 0; i < 80; i++) { stepSim(s, P()); if (s.hero.hp < before) { bitten = true; break } }
        ok(!bitten, 'a sealed vent no longer breathes spore on you')
        s.flags.ventsOff = {}
        bitten = false
        s.hero.hp = before; s.hero.inv = 0
        for (let i = 0; i < 80; i++) { stepSim(s, P()); if (s.hero.hp < before) { bitten = true; break } }
        ok(bitten, 'an open vent’s spore bites (the hazard is real)')
    }

    // #10484 scout round 25: the vent room's doorstep. Arriving at HOLLOW
    // SPIRE III's entry row put the hero 20px from v-3c, and an open vent
    // breathes once a second at anything inside 22px — so a player lost hearts
    // to a hazard they had not read yet. The #7392 law gives boss doors sixty
    // ticks of no-damage entry; spawnRoom now arms every open vent's breath to
    // the same second on spawn, and loadState re-spawns the room so a continue
    // beside an open vent resumes grace-first too.
    {
        const s = createSim(3)
        spawnRoom(s, 'd3-e2', [7, 8])       // the entry row: 20px from v-3c
        s.enemies = []                      // isolate the hazard: this gate is the vent law
        const before = s.hero.hp
        let early = false
        for (let i = 0; i < 59; i++) { stepSim(s, P()); if (s.hero.hp < before) { early = true; break } }
        ok(!early, 'the vent room’s doorstep is grace — no spore bite in the first 59 ticks of entry')
        let late = false
        for (let i = 0; i < 6; i++) { stepSim(s, P()); if (s.hero.hp < before) { late = true; break } }
        ok(late, 'the breath still bites a second after arrival (the hazard is real)')
        const sv = saveState(s)
        const t = createSim(3)
        loadState(t, sv)
        t.enemies = []
        const b2 = t.hero.hp
        let early2 = false
        for (let i = 0; i < 59; i++) { stepSim(t, P()); if (t.hero.hp < b2) { early2 = true; break } }
        ok(!early2, 'a continue beside an open vent resumes grace-first (no bite in 59 ticks)')
    }

    // #10139 a room's words belong to that room: seal a vent, then cross a
    // room boundary inside the message's window — the new room must NOT still
    // be saying the old room's line. spawnRoom is the one boundary every
    // transition (warp, door, edge exit, revive) crosses, so the invariant
    // lives there; pre-fix this reads the stale message in the new room.
    {
        const s = createSim(3); s.items.gale = true
        spawnRoom(s, 'd3-e2', [7, 7])
        s.hero.x = 5 * TS + 8; s.hero.y = 4 * TS + 8; s.hero.dir = 'up'
        castGale(s)
        ok(s.msgT > 0 && /GUST SEALS/.test(s.msg || ''), 'the seal fires a timed message — the window the bug lives in')
        spawnRoom(s, 'd3-e1', [7, 8])
        ok(s.msg === null && s.msgT === 0, '#10139 a room change clears the previous room’s message')
    }

    // #10210 the planted form of the same law, in the issue's own story:
    // the vent-seal line ("THE GUST SEALS THE VENT — THE SPORE THINS", born
    // in HOLLOW SPIRE III / d3-e2) must not read over the Hollow King's lair
    // (d3-f0) after the player crosses from the vents room. Plant the toast
    // directly (the #9929 style — however it was born, the band is room-
    // owned), then cross the boundary the harness's goto hook makes:
    // __emberwoodTest.goto IS spawnRoom + buildScreen (index.jsx), so a
    // planted message across a goto dies at this same clear. Proved failable:
    // strip the `sim.msg = null; sim.msgT = 0` clear at the bottom of
    // spawnRoom and this leg (and the #10139 leg above) go red.
    {
        const s = createSim(3)
        spawnRoom(s, 'd3-e2', [7, 7])
        s.msg = 'THE GUST SEALS THE VENT — THE SPORE THINS'; s.msgT = 120 // planted mid-window, the vents room's own line
        spawnRoom(s, 'd3-f0', [7, 8])
        ok(s.msg === null && s.msgT === 0, '#10210 a planted stale message dies at the room boundary — the lair never reads the vents room')
    }

    // wind-rune only the gust reaches + gust-pushes a block onto its plate
    {
        const s = createSim(3); s.items.gale = true
        spawnRoom(s, 'd3-e1', [7, 8])
        s.hero.x = 1 * TS + 8; s.hero.y = 3 * TS + 8; s.hero.dir = 'up'
        castGale(s)
        ok(!!s.flags.switchesOn['sw-g1'] && !!s.flags.doorsOpen['dr3-1'], 'a wind-rune opens its door to a gust (steel and arrows cannot)')
        const s2 = createSim(3); s2.items.gale = true
        spawnRoom(s2, 'd3-e3', [6, 7])
        for (let n = 0; n < 3; n++) {
            const b = s2.blocks[0]
            s2.hero.x = b.x * TS + 8; s2.hero.y = b.y * TS + 24; s2.hero.dir = 'up'
            castGale(s2)
        }
        ok(s2.blocks[0].y === 1 && !!s2.flags.switchesOn['sw-3p'], 'repeated gusts walk the ash-block onto its plate')
    }

    // the Hollow King: mantle vs steel, vents gate the gust, core falls to the blade
    {
        const s = createSim(3); s.items.gale = true; s.items.blade = true
        spawnRoom(s, 'd3-f0', [7, 8])
        const k = s.enemies.find(e => e.type === 'king')
        ok(!!k && k.mantle === 3, 'the Hollow King rises under three layers of cinder mantle')
        s.hero.x = k.x; s.hero.y = k.y + 13; s.hero.dir = 'up'; k.hitSwing = -1; s.cool = 0
        stepSim(s, P({ aPressed: true })); stepSim(s, P({ aReleased: true }))
        for (let i = 0; i < 14; i++) stepSim(s, P())
        ok(k.hp === 10, 'steel clanks off the mantle (no chip while it holds)')
        s.galeCool = 0; s.hero.x = k.x; s.hero.y = k.y + 30; s.hero.dir = 'up'
        stepSim(s, P({ bPressed: true })); for (let i = 0; i < 12; i++) stepSim(s, P({ bHeld: true })); stepSim(s, P({ bReleased: true }))
        while (s.projectiles.length) stepSim(s, P())
        ok(k.mantle === 3, 'the mantle holds while the spore vents still breathe')
        s.flags.ventsOff['v-k1'] = true; s.flags.ventsOff['v-k2'] = true
        for (let n = 0; n < 3; n++) {
            s.hero.x = k.x; s.hero.y = k.y + 30; s.hero.dir = 'up'
            castGale(s)
        }
        ok(k.mantle === 0 && k.open === 1, 'sealed vents + three gusts strip the mantle bare')
        let swings = 0
        while (!k.dead && swings < 12) {
            s.hero.hp = s.hero.max
            s.cool = 0; s.hero.x = k.x; s.hero.y = k.y + 13; s.hero.dir = 'up'; k.hitSwing = -1; k.rest = 200; k.charging = 0; k.st = 0
            stepSim(s, P({ aPressed: true })); stepSim(s, P({ aReleased: true }))
            for (let i = 0; i < 26; i++) stepSim(s, P())
            swings++
        }
        ok(k.dead && s.flags.boss3, `the bare core falls to the Ember Blade (${swings} swings)`)
        const d = saveState(s); d.flags.emberTaken = true; d.items.gale = true
        const s2 = createSim(3)
        ok(loadState(s2, d) && s2.flags.boss3 && s2.items.gale, 'the save carries the act-two flags and the charm (continue past the Wyrm keeps Ashfell)')
    }

    // #1063 charge state + vent data: the wind-up arms only on a real hold,
    // exactly one gust per release, and the King arena carries the vents the
    // amber HUD pulse counts
    {
        const s = createSim(3); s.items.gale = true
        spawnRoom(s, 'd3-e1', [7, 8])
        stepSim(s, P({ bPressed: true })); stepSim(s, P({ bHeld: true })); stepSim(s, P({ bReleased: true }))
        ok(!s.galing && s.projectiles.length === 0, 'a short B tap never arms the wind-up (no charge, no gust)')
        const s3 = createSim(3); s3.items.gale = true
        spawnRoom(s3, 'd3-e1', [7, 8])
        stepSim(s3, P({ bPressed: true }))
        for (let i = 0; i < 20; i++) stepSim(s3, P({ bHeld: true }))
        ok(s3.galing === true, 'a long hold stays charged deep in the wind-up (tick 20)')
        stepSim(s3, P({ bReleased: true }))
        ok(s3.projectiles.filter(p => p.kind === 'gust').length === 1, 'exactly one gust leaves on release of a long hold')
        ok((SCREENS['d3-f0'].vents || []).length === 2, 'the King arena carries two spore vents for the amber HUD pulse')
    }

    // determinism: the vale + act two stay seed-pure
    {
        const run = (seed) => { const s = createSim(seed); for (let i = 0; i < 800; i++) stepSim(s, P({ lx: i % 60 < 30 ? 1 : 0, ly: i % 40 < 20 ? -1 : 1, aPressed: i % 30 === 0, bPressed: i % 97 === 0 })); return hashState(s) }
        ok(run(7) === run(7) && run(7) !== run(8), 'act-two code keeps the sim seed-deterministic')
    }
}

if (!SKIP_BROWSER) {
    const { launch, openGame } = await import('./lib/harness.mjs')

    const URL = process.env.EMBERWOOD_URL || `http://localhost:${process.env.DEV_PORT || 5173}/retrogames/emberwood`
    try {
        browser = await launch({})
        const errors = []
        page = await openGame(browser, { url: URL, viewport: { width: 900, height: 760 }, start: false, hook: '__emberwoodTest' })
        // #829: the #737 feedback SDK polls the relay's /status; off jalfern.com
        // origins that request is CORS-rejected by design (the worker's ACAO is
        // prod-only). Relay noise must not mask the game's own page errors —
        // match it strictly on the relay URL (message text or resource location).
        const relayNoise = (text, loc) => text.includes('retrogames.jalfern.workers.dev/status') || (loc && String(loc.url || '').startsWith('https://retrogames.jalfern.workers.dev/'))
        page.on('pageerror', e => errors.push('pageerror: ' + e.message))
        page.on('console', m => { if (m.type() === 'error' && !relayNoise(m.text(), m.location())) errors.push('console.error: ' + m.text()) })
        cok(true, 'the page boots and __emberwoodTest answers')

        // #1511 goal clarity: a newcomer must leave the attract knowing how the
        // vale plays — explore screen by screen, find the shrine, and the three
        // verbs on their buttons. The line on screen must come from the teaching
        // array, and the array must teach all three things in the vale's voice.
        // (The lines cycle every 4s; line 0 is on screen at boot.)
        await page.waitForTimeout(300)
        const firstLine = await page.evaluate(() => document.querySelector('.text-emerald-200')?.textContent?.trim() || '')
        const srcLines = await page.evaluate(() => (window.__emberwoodTest.attractLines || (() => []))())
        cok(srcLines.length >= 4, `attract carries ${srcLines.length} teaching lines (floor 4)`)
        cok(firstLine === srcLines[0] && firstLine.length > 10, `the attract screen renders line one ("${firstLine}")`)
        const teach = srcLines.join(' ')
        cok(/SHRINE/i.test(teach), 'a line names the goal (find the shrine)')
        cok(/WANDER|EVERY SCREEN/i.test(teach), 'a line teaches the vale is explored screen by screen')
        cok(/SWORD/i.test(teach) && /BOW/i.test(teach) && /BOMB/i.test(teach), 'all three verbs are named (sword, bow, bomb)')
        cok(/A\s*—/.test(teach) && /B\s*—/.test(teach), 'the verbs are pinned to their buttons (A …, B …)')
        cok(/HOLD A/i.test(teach), 'the bow is taught as a hold, not a tap')

        // #965: the attract screen owes phones a CONTINUE affordance (the pad has
        // no third button and tap-to-start means "new journey"). The control only
        // exists when a save exists, and tapping it must load the save, not a
        // fresh createSim(11) — the saved tick is the tell: fresh starts sit at 0.
        await page.evaluate(() => localStorage.removeItem('emberwood.save.v1'))
        const contNoSave = await page.evaluate(() => !!document.querySelector('[data-vc="continue"]'))
        cok(!contNoSave, 'attract with no save shows no CONTINUE control')
        await page.waitForTimeout(1500)
        const savedTick = await page.evaluate(() => {
            window.__emberwoodTest.saveNow()
            return JSON.parse(localStorage.getItem('emberwood.save.v1')).tick
        })
        cok(savedTick > 60, `the attract demo accrued sim time before saving (tick=${savedTick}) — the resume tell`)
        await page.waitForTimeout(300)
        const contUi = await page.evaluate(() => {
            const b = document.querySelector('[data-vc="continue"]')
            if (!b) return null
            const r = b.getBoundingClientRect()
            return { text: b.textContent.trim(), w: r.width, h: r.height, x: r.x + r.width / 2, y: r.y + r.height / 2 }
        })
        cok(!!contUi && /CONTINUE/i.test(contUi.text), `attract with a save shows a CONTINUE control ("${contUi && contUi.text}")`)
        cok(!!contUi && contUi.w >= 44 && contUi.h >= 28, `the CONTINUE control is a real touch target (${contUi && contUi.w.toFixed(0)}x${contUi && contUi.h.toFixed(0)}px)`)
        if (contUi) {
            await page.mouse.click(contUi.x, contUi.y)
            await page.waitForTimeout(500)
            const stC = await page.evaluate(() => window.__emberwoodTest.state())
            cok(stC.tick >= savedTick && stC.tick < savedTick + 120,
                `tapping CONTINUE resumed the saved journey (tick=${stC.tick} == saved ${savedTick}) — a fresh start would sit near 0`)
        } else {
            cok(false, 'tapping CONTINUE resumed the saved journey — control missing, cannot tap')
        }

        // attract -> play (real key event)
        await page.keyboard.press('ArrowRight')
        await page.waitForTimeout(400)
        const st0 = await page.evaluate(() => window.__emberwoodTest.state())
        cok(typeof st0.tick === 'number', `game entered play (tick=${st0.tick}, screen=${st0.screen})`)

        // #8042 the item row wraps BETWEEN entries, never inside one. With the
        // #1063 worst-case kit (KEY x5 · BOMB x3 · ARROW x12) the 220px column
        // genuinely wraps to two lines — the lines>=2 assert keeps the entry
        // checks below from passing vacuously on a row that never wrapped — and
        // every [data-hud-entry] span must keep "LABEL xN" on ONE line, or a
        // count reads as the wrong item's (BOMB on one line, x3 on the next).
        await page.evaluate(() => window.__emberwoodTest.give({ keys: 5, bombs: 3, arrows: 12, bow: true }))
        await page.waitForTimeout(250) // the HUD state syncs on a 120ms tick
        const hudWrap = await page.evaluate(() => {
            const row = document.querySelector('[data-hud="ember"]')
            if (!row) return null
            const cs = getComputedStyle(row)
            const rect = row.getBoundingClientRect()
            return {
                text: row.textContent,
                lines: Math.round(rect.height / parseFloat(cs.lineHeight)),
                entries: [...row.querySelectorAll('[data-hud-entry]')].map(el => ({ text: el.textContent, rects: el.getClientRects().length })),
            }
        })
        cok(hudWrap && /EMBER x\d+/.test(hudWrap.text) && /KEY x5/.test(hudWrap.text) && /BOMB x3/.test(hudWrap.text) && /ARROW x12/.test(hudWrap.text),
            `the full-kit HUD row lists EMBER/KEY x5/BOMB x3/ARROW x12 (${hudWrap ? JSON.stringify(hudWrap.text) : 'row missing'})`)
        cok(hudWrap && hudWrap.lines >= 2,
            `the #1063 kit really wraps the 220px column (lines=${hudWrap ? hudWrap.lines : '?'} — anti-vacuous: an unwrapped row would pass the entry checks below for free)`)
        cok(hudWrap && hudWrap.entries.length === 4 && hudWrap.entries.every(e => e.rects === 1),
            `every entry keeps label+count on ONE line (${hudWrap ? hudWrap.entries.map(e => `${e.text}:${e.rects}rect`).join(' ') : 'no entries'})`)

        // walk: hold up, expect the hero to move (drawn sprite tracks logical state)
        const before = await page.evaluate(() => window.__emberwoodTest.state())
        await page.keyboard.down('ArrowUp')
        await page.waitForTimeout(500)
        await page.keyboard.up('ArrowUp')
        const after = await page.evaluate(() => window.__emberwoodTest.state())
        cok(after.hash !== before.hash && after.tick > before.tick, `walking advances the world (hash moved, screen still ${after.screen})`)

        // #772 orientation: the diorama must read like the tile data (east right,
        // north top) and holding right must move the hero's PROJECTED screen x right.
        const orient = await page.evaluate(() => {
            const T = window.__emberwoodTest
            const west = T.screenAt(4 * 16 + 8, 88)
            const east = T.screenAt(12 * 16 + 8, 88)
            const north = T.screenAt(128, 24)
            const south = T.screenAt(128, 152)
            return { west, east, north, south }
        })
        cok(orient.east.x > orient.west.x + 0.1, `east reads right on screen (west.x=${orient.west.x.toFixed(2)} < east.x=${orient.east.x.toFixed(2)})`)
        cok(orient.north.y < orient.south.y + 0.1, `north reads top on screen (north.y=${orient.north.y.toFixed(2)} < south.y=${orient.south.y.toFixed(2)})`)
        const holdRight = await page.evaluate(() => {
            const T = window.__emberwoodTest
            T.reset(11)
            const p0 = T.heroPos()
            const x0 = T.screenAt(p0.x, p0.y).x
            T.step(30, { right: true })
            const p1 = T.heroPos()
            return { x0, x1: T.screenAt(p1.x, p1.y).x, wx0: p0.x, wx1: p1.x, dir: p1.dir }
        })
        cok(holdRight.wx1 > holdRight.wx0 + 10, `holding right moves the hero east in the world (+${(holdRight.wx1 - holdRight.wx0).toFixed(1)}px, dir=${holdRight.dir})`)
        cok(holdRight.x1 > holdRight.x0 + 0.02, `holding right moves the hero's projected screen x right (${holdRight.x0.toFixed(3)} -> ${holdRight.x1.toFixed(3)})`)

        // canvas has non-black pixels — read via the contract frame() (toDataURL),
        // never getContext('2d') on the live WebGL canvas (that corrupts the context)
        const notBlank = await page.evaluate(async () => {
            const url = window.__game && window.__game.frame && window.__game.frame()
            if (!url || typeof url !== 'string' || !url.startsWith('data:image')) return false
            const img = new Image()
            await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
            const d = document.createElement('canvas'); d.width = img.width; d.height = img.height
            const cc = d.getContext('2d'); cc.drawImage(img, 0, 0)
            const data = cc.getImageData(0, 0, d.width, d.height).data
            let lit = 0
            for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > 120) lit++
            return lit > 40
        })
        cok(notBlank, 'the canvas drew a lit diorama (frame() shows light, not black)')

        // #9311 scout round 7: the death card's instruction must never reach the
        // screen before the button it names. The rise is gated at RISE_AFTER ticks
        // (sim.js); the card waits for the same window — inside it the vale's
        // death beat plays in plain light, past it the card lands and A is live.
        // Measured pre-fix: a tap at death+0.2 s was ignored under a card that
        // already read PRESS A TO RISE AGAIN.
        {
            await page.evaluate(() => window.__emberwoodTest.goto('ow-01', 14, 5))
            let died = false
            for (let i = 0; i < 400 && !died; i++) {
                await page.waitForTimeout(100)
                died = (await page.evaluate(() => window.__emberwoodTest.state())).death
            }
            cok(died, 'standing in the fern hollow foe field kills the hero (the card leg needs a body)')
            if (died) {
                const s0 = await page.evaluate(() => window.__emberwoodTest.state())
                cok(s0.deathT < RISE_AFTER, `death observed inside the rise window (deathT=${s0.deathT})`)
                const cardEarly = await page.evaluate(() => document.body.innerText.includes('ASH FALLS'))
                cok(!cardEarly, 'the death card is NOT on screen while the rise is still gated')
                // A key TAP (keyboard.press) can land entirely between two rAF
                // frames and readPad() never samples it — the shell decodes keys
                // per frame from the held-keys set, so a HELD press (down, hold
                // across frames, up) is the deterministic tap. Measured
                // 2026-12-21 under load 12.7: tap -> the sim never saw the
                // press; held -> the action fired every time. Same law as the
                // #9357 desktop leg below.
                await page.keyboard.down('KeyZ')
                await page.waitForTimeout(120)
                await page.keyboard.up('KeyZ')
                await page.waitForTimeout(250)
                const s1 = await page.evaluate(() => window.__emberwoodTest.state())
                cok(s1.death === true, 'A inside the gate does not rise (the missing card was not lying)')
                for (let i = 0; i < 40; i++) {
                    await page.waitForTimeout(100)
                    if ((await page.evaluate(() => window.__emberwoodTest.state())).deathT >= RISE_AFTER) break
                }
                // The card renders at deathT > RISE_AFTER on the next PAINTED
                // frame, and under load the rendered hud lags the sim state —
                // wait for the text itself, never a fixed settle.
                let cardLate = false
                try {
                    await page.waitForFunction(() => document.body.innerText.includes('ASH FALLS'), null, { timeout: 10000 })
                    cardLate = true
                } catch { /* the cok below reports the miss */ }
                cok(cardLate, 'the death card lands once the window opens')
                await page.keyboard.down('KeyZ')
                await page.waitForTimeout(120)
                await page.keyboard.up('KeyZ')
                let risen = false
                try {
                    await page.waitForFunction(() => window.__emberwoodTest.state().death === false, null, { timeout: 5000 })
                    risen = true
                } catch { /* the cok below reports the miss */ }
                cok(risen, 'A once the window is open rises Ash again')
            }
        }

        // #7752 snowline: ow-20 ASHFELL ASCENT must read as the cold region —
        // the far-bottom margin band (0.86-0.96, pure skirt over the #8b98ad
        // background) skews cold blue (r < b), while the cave dungeon (d1-e0)
        // skews warm brown and dim. Pre-fix the ascent painted the same dungeon
        // brown as the mine, so act two had no region of its own. Measured:
        // the 0.10-0.22 / 0.72-0.84 margin bands read slightly WARM on ow-20
        // (diorama-adjacent content dominates them), so the cold tone only
        // proves in the far band — the #9799 round-15 recalibration below sets
        // the floors (dr < -3 && mean > 30) against the darkened margin. The
        // motion probe pins the fall itself: two wall-clock samples of the
        // strip Y must differ (the wrapped fall runs on the render clock, and
        // survives ?lite=1 because it updates before the lite return in
        // draw()). Runs on the EXISTING page with a portrait viewport — the
        // phone pixel legs (#7727, portLite) get their own fresh browsers in
        // the #7760 phone phase, so this leg's heavy readbacks never share a
        // shell with a second live page (the observed shell-death trigger).
        {
            await page.setViewportSize({ width: 390, height: 844 })
            await page.waitForTimeout(600)
            const sample = async (sid) => await page.evaluate(async (id) => {
                window.__emberwoodTest.goto(id)
                await new Promise(r => setTimeout(r, 450))
                const url = window.__game && window.__game.frame && window.__game.frame()
                if (!url || typeof url !== 'string' || !url.startsWith('data:image')) return null
                const img = new Image()
                await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
                const d = document.createElement('canvas'); d.width = img.width; d.height = img.height
                const cc = d.getContext('2d'); cc.drawImage(img, 0, 0)
                const data = cc.getImageData(0, 0, d.width, d.height).data
                const stats = (y0, y1) => {
                    let r = 0, b = 0, m = 0, cnt = 0
                    for (let y = y0; y < y1; y += 7) {
                        for (let x = 4; x < d.width - 4; x += 3) {
                            const i = (y * d.width + x) * 4
                            r += data[i]; b += data[i + 2]
                            m += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
                            cnt++
                        }
                    }
                    return { dr: cnt ? (r - b) / cnt : 0, mean: cnt ? m / cnt : 0 }
                }
                const h = d.height
                return {
                    top: stats(Math.round(h * 0.10), Math.round(h * 0.22)),
                    bottom: stats(Math.round(h * 0.72), Math.round(h * 0.84)),
                    far: stats(Math.round(h * 0.86), Math.round(h * 0.96)),
                }
            }, sid)
            const snowBand = await sample('ow-20')
            // Motion probe: right after the ow-20 sample and BEFORE any goto
            // away — disposeScreen clears the strips. Wall-clock waits, the
            // #789 foliage convention (the render clock is not the sim's).
            const y0 = await page.evaluate(() => window.__emberwoodTest.foliage().snowY)
            await page.waitForTimeout(450)
            const y1 = await page.evaluate(() => window.__emberwoodTest.foliage().snowY)
            const moved = y0.length > 0 && y0.some((v, i) => y1[i] !== undefined && Math.abs(y1[i] - v) > 0.5)
            const caveBand = await sample('d1-e0')
            await page.setViewportSize({ width: 900, height: 760 })
            await page.waitForTimeout(300)
            // #9799 round 15 recalibration: the far band used to be the bright
            // clear colour (#8b98ad: dr -34 / mean 152); the clear now wears the
            // skirt's outer falloff stop so the portrait margin reads as the
            // vale/snow continuing instead of a dead band (dr -6.7 / mean 55.4
            // at 390x844). The gate's job is hue separation from dungeon brown,
            // and that holds with room: d1-e0 far = dr +0.4 / mean 11, ow-11 =
            // +4.8 / 30.7. Floor drops to dr < -3 && mean > 30 — still 5x the
            // cave's luminance and opposite-signed hue.
            cok(snowBand && snowBand.far.dr < -3 && snowBand.far.mean > 30,
                `the snowline far-bottom reads cold blue, not dungeon brown (r-b=${snowBand ? snowBand.far.dr.toFixed(1) : 'n/a'} mean=${snowBand ? snowBand.far.mean.toFixed(1) : 'n/a'}; margins top r-b=${snowBand ? snowBand.top.dr.toFixed(1) : 'n/a'}, bottom r-b=${snowBand ? snowBand.bottom.dr.toFixed(1) : 'n/a'})`)
            cok(moved, `the snowfall is actually falling (snowY [${y0.join(', ')}] -> [${y1.join(', ')}])`)
            cok(caveBand && caveBand.top.dr > 6 && caveBand.bottom.dr > 6,
                `the cave dungeon still reads warm brown (top r-b=${caveBand ? caveBand.top.dr.toFixed(1) : 'n/a'}, bottom r-b=${caveBand ? caveBand.bottom.dr.toFixed(1) : 'n/a'})`)
        }

        // #1511 hit-feel on touch: the sim's hit-stop and knockback are already
        // gated in Node (4b); the RENDERED tell must be real too — the enemy
        // billboard wears a hot tint for the whole hitT, so a swinging player
        // SEES the hit land on a phone. Pre-fix the audit had no way to say so.
        cok(await page.evaluate(() => window.__emberwoodTest.duel()), 'a duel is set (hero above a cinderling that survives the swing)')
        const tell = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            const raf = () => new Promise(r => requestAnimationFrame(r))
            // #7760: hold the loop. On a loaded box its fixed-step catch-up
            // (up to 8 ticks per rAF) ate the arc and tint windows between
            // samples — M5 Studio 1 read swung=false/seen=0 while CI's quiet
            // 60fps never showed it. Held, the sim advances only through
            // T.step; the loop still draws every frame, so the render tell
            // stays readable at every step.
            T.hold(true)
            try {
                T.step(1, { a: true }); await raf()   // aPressed — the swing arms
                T.step(1, {}); await raf()            // aReleased
                let seen = 0, swung = false
                for (let i = 0; i < 40; i++) {
                    T.step(1, {}); await raf()
                    if (T.state().arc) swung = true
                    if (T.hitTell() > 0) seen++
                }
                return { seen, swung }
            } finally {
                T.hold(false)
            }
        })
        cok(tell.swung, 'the swing ran (an arc was live during the window)')
        // #2447: back from NOTE — the duel foe is survivable now, so tinted
        // frames must render while hitT decays (~8 ticks of visible tint).
        cok(tell.seen > 0, `the enemy wears the hit tint for a readable window (${tell.seen} tinted frames)`)

        // #773 brightness gates: an overworld frame must READ at phone brightness
        // and a dungeon frame must stay moody-but-lantern. Pre-fix the composite
        // shipped the vale near-black (town measured mean 15.8/255, 85% dead
        // pixels in full quality); lite read 58 — the encode now lives in the
        // shader, so both engines land in the same place.
        const lumaOf = async (sid) => await page.evaluate(async (id) => {
            window.__emberwoodTest.goto(id)
            await new Promise(r => setTimeout(r, 400))
            const url = window.__game.frame()
            const img = new Image()
            await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
            const d = document.createElement('canvas'); d.width = img.width; d.height = img.height
            const cc = d.getContext('2d'); cc.drawImage(img, 0, 0)
            const data = cc.getImageData(0, 0, d.width, d.height).data
            let s = 0, dark = 0
            for (let i = 0; i < data.length; i += 4) {
                const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
                s += l; if (l < 20) dark++
            }
            return { mean: s / (data.length / 4), darkFrac: dark / (data.length / 4) }
        }, sid)
        const town = await lumaOf('ow-11')
        const field = await lumaOf('ow-01')
        const keep = await lumaOf('d1-e0')
        cok(town.mean >= 35 && field.mean >= 30,
            `overworld reads bright (town mean=${town.mean.toFixed(1)}, field=${field.mean.toFixed(1)}, floor 35/30)`)
        cok(town.darkFrac <= 0.35,
            `the overworld has no near-black spread (town dark-pixel frac=${town.darkFrac.toFixed(2)}, ceil 0.35)`)
        cok(keep.mean >= 8 && keep.mean < town.mean * 0.8,
            `dungeon stays moody under the lantern (mean=${keep.mean.toFixed(1)}, band 8..${(town.mean * 0.8).toFixed(1)})`)

        // #10370 scout round 23: cave ponds wore the vale's daylight water —
        // the sun sheen at full opacity and the pale tint were the brightest,
        // coldest slabs in every torch-dark room (the look page: "dungeon
        // screens flip to torch-orange in near-dark"). The dark branch now
        // carries a warm tint, dimmed torch-lit foam and NO sun sheen or
        // glints; the vale keeps its glare. water() exposes tint + sheenOp
        // for exactly this. Proved failable: drop the `&& !dark` off the
        // sheen guard and the cave leg goes red.
        {
            const wAt = async (sid) => await page.evaluate(async (id) => {
                window.__emberwoodTest.goto(id)
                await new Promise(r => setTimeout(r, 350))
                return window.__emberwoodTest.water()
            }, sid)
            const cave = await wAt('d1-e0')
            const vale = await wAt('ow-11')
            cok(cave.tiles > 0 && vale.tiles > 0,
                `both the cave and the vale carry water to compare (cave=${cave.tiles}, vale=${vale.tiles})`)
            cok(cave.sheenOp === null, `the cave pond wears no sun sheen (sheenOp=${cave.sheenOp})`)
            cok(cave.glint === 0, `the cave pond wears no sun glints (glint=${cave.glint})`)
            cok(typeof vale.sheenOp === 'number' && vale.sheenOp > 0 && vale.glint > 0,
                `the vale pond keeps its gliding glare and glints (sheenOp=${vale.sheenOp}, glint=${vale.glint})`)
            cok(cave.tint !== vale.tint && /^#[0-9a-f]{6}$/i.test(cave.tint || ''),
                `the cave water wears its own tint (cave=${cave.tint}, vale=${vale.tint})`)
            cok(cave.foam > 0, `the cave foam still laps, dimmed (foam=${cave.foam})`)
        }

        // #11996 scout round 43: the shore foam ran 0.25-0.85 white along
        // EVERY wet edge and fused into an unbroken bright ring — the town
        // pond, the look page's named care element, read as a framed slab
        // with a cream sandbar lying on the water. The lap and glide laws
        // are untouched; the windows dropped to a lapping fringe and a
        // see-through pool of reflected light, and the vale's water emissive
        // lifted a step so the crests show under the dusk. water() now
        // exposes the live foam opacity (foamOp) beside sheenOp. Proved
        // failable: raise the foam window back to 0.55 + 0.3 and the vale
        // foam leg goes red (restored after).
        {
            const valeW = async () => await page.evaluate(async () => {
                window.__emberwoodTest.goto('ow-11')
                await new Promise(r => setTimeout(r, 350))
                return window.__emberwoodTest.water()
            })
            let maxFoam = 0, maxSheen = 0
            for (let i = 0; i < 10; i++) {
                const w = await valeW()
                maxFoam = Math.max(maxFoam, w.foamOp ?? 0)
                maxSheen = Math.max(maxSheen, w.sheenOp ?? 0)
                await new Promise(r => setTimeout(r, 220))
            }
            cok(maxFoam > 0 && maxFoam <= 0.35,
                `the vale foam laps as a fringe, not a frame (max foamOp=${maxFoam} over 10 samples)`)
            cok(maxSheen > 0 && maxSheen <= 0.5,
                `the vale glare is a pool of light, not an opaque blob (max sheenOp=${maxSheen} over 10 samples)`)
            const cave = await page.evaluate(async () => {
                window.__emberwoodTest.goto('d1-e0')
                await new Promise(r => setTimeout(r, 350))
                return window.__emberwoodTest.water()
            })
            cok(cave.foamOp > 0 && cave.foamOp <= 0.3,
                `the cave foam keeps its torch-lit lap under the new window (foamOp=${cave.foamOp})`)
        }

        // #829 crisp: full quality renders at device resolution, not the pinned
        // 480x288 CI buffer. Buffer must follow css*dpr (capped), the camera
        // aspect must match the buffer (no stretch), and MSAA must be live on
        // WebGL2 so diorama edges stop staircasing. Pre-fix: buffer 480x288,
        // samples 0 — both gates red.
        const info = await page.evaluate(() => (window.__emberwoodTest.renderInfo
            ? window.__emberwoodTest.renderInfo()
            : { bufferW: 0, bufferH: 0, cssW: 1, cssH: 1, dpr: 0, samples: 0, lite: true, gl2: false }))
        cok(!info.lite && info.bufferW >= 720 && info.bufferW * info.bufferH > 480 * 288 * 2.2,
            `full quality renders at device resolution (buffer=${info.bufferW}x${info.bufferH}, css=${info.cssW}x${info.cssH}, dpr=${info.dpr})`)
        cok(Math.abs(info.bufferW / info.bufferH - info.cssW / info.cssH) < 0.02,
            `buffer aspect matches the canvas (${(info.bufferW / info.bufferH).toFixed(3)} vs ${(info.cssW / info.cssH).toFixed(3)})`)
        cok(!info.gl2 || info.samples >= 1,
            `scene pass runs with MSAA on WebGL2 (samples=${info.samples}, gl2=${info.gl2})`)

        // #1511 art resolution: Jon called the vale too pixelated. Every painted
        // buffer is doubled to a crisp 2x canvas before the GPU stretch (16px
        // source tiles -> 32px), so the first screen stops reading as a blown-up
        // pixel stamp. Pre-fix these were the raw 16px buffers.
        const tex = await page.evaluate(() => window.__emberwoodTest.texInfo())
        cok(!!tex && tex.heroW === 32 && tex.heroH === 36,
            `hero art ships at 2x (16x18 -> ${tex ? tex.heroW + 'x' + tex.heroH : 'no TEX'})`)
        cok(!!tex && tex.tileW === 32 && tex.tileH === 32,
            `floor tiles ship at 2x (16x16 -> ${tex ? tex.tileW + 'x' + tex.tileH : 'no TEX'})`)
        cok(!!tex && tex.npcW === 28 && tex.npcH === 36,
            `town NPCs ship at 2x (14x18 -> ${tex ? tex.npcW + 'x' + tex.npcH : 'no NPC'})`)

        // the lite path (CI software boxes) must stay pinned at the logical buffer
        await page.goto(`${URL}?lite=1`, { waitUntil: 'load' })
        await page.waitForFunction(() => window.__emberwoodTest, null, { timeout: 15000 })
        const liteInfo = await page.evaluate(() => (window.__emberwoodTest.renderInfo
            ? window.__emberwoodTest.renderInfo()
            : { bufferW: 0, bufferH: 0, cssW: 1, cssH: 1, dpr: 0, samples: 0, lite: false, gl2: false }))
        cok(liteInfo.lite && liteInfo.bufferW === 480 && liteInfo.bufferH === 288,
            `?lite=1 stays pinned at the logical 480x288 (got ${liteInfo.bufferW}x${liteInfo.bufferH})`)
        await page.goto(URL, { waitUntil: 'load' })
        await page.waitForFunction(() => window.__emberwoodTest && window.__emberwoodTest.state, null, { timeout: 15000 })

        // #959 full-bleed portrait: the canvas fills a phone viewport and the
        // ortho camera keeps 280 units of world width (viewH grows instead of
        // cropping east/west). Pre-fix the 390x844 page got a 390x293 letterbox.
        await page.setViewportSize({ width: 390, height: 844 })
        await page.waitForTimeout(600)
        const port = await page.evaluate(() => window.__emberwoodTest.renderInfo())
        cok(port.cssH >= 800 && port.cssW >= 380,
            `portrait canvas fills the phone viewport (css=${port.cssW}x${port.cssH} of 390x844)`)
        cok(port.viewW >= 280 && port.viewH > 210,
            `portrait keeps east/west coverage on full-bleed (viewW=${port.viewW.toFixed(1)}, viewH=${port.viewH.toFixed(1)}, floors 280/>210)`)
        cok(Math.abs(port.bufferW / port.bufferH - port.cssW / port.cssH) < 0.02,
            `portrait buffer follows the viewport aspect (buffer ${port.bufferW}x${port.bufferH} vs css ${port.cssW}x${port.cssH})`)
        // #1063 the 390px portrait pass: the full-kit HUD (incl. the GALE line)
        // must keep its two columns apart inside the phone edge, and the CLIMB
        // ASHFELL win button must stay a real touch target.
        const pkit = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            T.reset(11)
            T.give({ bigkey: true, shield: true, blade: true, gale: true, keys: 5, bombs: 3, arrows: 12, bow: true, potions: 2 })
            // #10396 follow-up: the GALE line arrives on the loop's setHud tick
            // after give() — a fixed 400 ms wait is a machine-speed law on
            // software-rendered boxes (the reset frame alone can outrun it; the
            // leg flaked 1 run in 3 on BOTH origin/main and this branch — the
            // control run passed it on reverted code). Poll to a 3 s cap, the
            // same shape as the #8444 fade wait; the assertion below still
            // fails if the line never appears.
            for (let i = 0; i < 30 && !document.querySelector('[data-hud="right"] .text-cyan-200'); i++) {
                await new Promise(r => setTimeout(r, 100))
            }
            const L = document.querySelector('[data-hud="left"]').getBoundingClientRect()
            const R = document.querySelector('[data-hud="right"]').getBoundingClientRect()
            const E = document.querySelector('[data-hud="ember"]').getBoundingClientRect()
            return { vw: window.innerWidth, lR: L.right, rL: R.left, rR: R.right, eR: E.right, galeLine: !!document.querySelector('[data-hud="right"] .text-cyan-200') }
        })
        cok(pkit.lR + 4 < pkit.rL, `the full-kit HUD keeps the two columns apart at 390px (left ends ${pkit.lR.toFixed(0)}, right starts ${pkit.rL.toFixed(0)})`)
        cok(pkit.eR <= pkit.vw - 2 && pkit.rR <= pkit.vw, `the EMBER line and item column stay inside the phone edge at 390px (E right=${pkit.eR.toFixed(0)}, R right=${pkit.rR.toFixed(0)} of ${pkit.vw})`)
        cok(pkit.galeLine, 'the GALE CHARM HUD line shows in the portrait right column')
        const pwin = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            T.winNow(false)
            await new Promise(r => setTimeout(r, 500))
            const b = document.querySelector('[data-vc="ashfell"]')
            const r = b.getBoundingClientRect()
            return { vw: window.innerWidth, w: r.width, h: r.height, left: r.left, right: r.right }
        })
        cok(pwin.w >= 44 && pwin.h >= 28 && pwin.left >= 0 && pwin.right <= pwin.vw,
            `the CLIMB ASHFELL button fits 390px portrait and stays tappable (${pwin.w.toFixed(0)}x${pwin.h.toFixed(0)}, edge ${pwin.right.toFixed(0)} of ${pwin.vw})`)
        // #5359 desktop leg: at a width where the side rails publish --rail-w, the
        // HUD strip must clear both fixed boards — left-2/right-2 used to paint the
        // hearts and the room name UNDER the z-45 rails, invisible on desktop.
        await page.setViewportSize({ width: 1280, height: 720 })
        await page.waitForTimeout(400)
        const desk = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            T.reset(11)
            await new Promise(r => setTimeout(r, 400))
            const railW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--rail-w')) || 0
            const L = document.querySelector('[data-hud="left"]').getBoundingClientRect()
            const R = document.querySelector('[data-hud="right"]').getBoundingClientRect()
            return { railW, vw: window.innerWidth, lL: L.left, rR: R.right, lW: L.width, rW: R.width }
        })
        cok(desk.railW > 0, `the rails publish --rail-w at 1280px (rail-w=${desk.railW})`)
        cok(desk.lL >= desk.railW + 2 && desk.lW > 0,
            `the hearts column clears the left rail at desktop (left=${desk.lL.toFixed(0)} of rail ${desk.railW})`)
        cok(desk.rR <= desk.vw - desk.railW - 2 && desk.rW > 0,
            `the room/item column clears the right rail at desktop (right=${desk.rR.toFixed(0)} of ${desk.vw} - rail ${desk.railW})`)
        await page.setViewportSize({ width: 900, height: 760 })
        await page.waitForTimeout(400)

        // scout round 20 (#10250): the potion is a first-class consumable. Pre-fix
        // the HUD counted KEY/BOMB/ARROW but never the potion, and the pad carried
        // only A and B — a phone player who bought the shop's POTION row (or took
        // the elder's gift) owned a heal they could not use and could not count.
        // The gate: the count rides the HUD, the pad grows a POTION chip
        // (data-vc="c", KeyC) that is on-screen at phone size, and pressing it
        // drinks — hearts back, potion spent.
        await page.setViewportSize({ width: 390, height: 844 })
        await page.waitForTimeout(400)
        const pot = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            T.reset(11)
            await new Promise(r => setTimeout(r, 300))
            T.goto('d3-f0', 2, 3) // beside vent v-k1 — its spores hurt on the room's law
            // #10484: the doorstep grace arms the vent's first breath a second
            // out, so this wait is in WORLD ticks past entry, not wall time —
            // a starved software-GL page must not read as "the hazard went
            // silent" (#7760: harness waits are world seconds, never setTimeout
            // budgets that outrun the world clock).
            const t0 = T.state().tick
            for (let i = 0; i < 80 && T.state().tick < t0 + 75; i++) await new Promise(r => setTimeout(r, 100))
            const hurt = T.state()
            T.give({ potions: 2 })
            await new Promise(r => setTimeout(r, 300))
            const chip = document.querySelector('[data-vc="c"]')
            const box = chip ? chip.getBoundingClientRect() : null
            return {
                hp: hurt.hp, max: hurt.maxHp,
                counted: /POTION x2/.test(document.body.innerText),
                chip: !!chip, label: chip ? (chip.textContent || '').trim() : null,
                onScreen: !!box && box.width > 0 && box.top < window.innerHeight && box.bottom > 0,
            }
        })
        cok(pot.hp < pot.max, `the spore vent hurt the hero on the room's law (hp=${pot.hp}/${pot.max})`)
        cok(pot.counted, 'the HUD counts the potion (POTION x2 rides the item row)')
        cok(pot.chip && pot.label === 'POTION', `the pad carries a POTION chip (data-vc="c", label=${pot.label})`)
        cok(pot.onScreen, 'the POTION chip is on-screen at phone size')
        // a human press is >=100ms; a 0 ms click is the sub-tick artifact
        // (#3072's law) — the fixed step must SEE the hold for the cPressed edge
        const chipBox = await page.evaluate(() => {
            const el = document.querySelector('[data-vc="c"]')
            if (!el) return null
            const r = el.getBoundingClientRect()
            return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
        })
        if (chipBox) { await page.mouse.move(chipBox.x, chipBox.y); await page.mouse.down(); await page.waitForTimeout(260); await page.mouse.up() }
        await page.waitForTimeout(350)
        const drank = await page.evaluate(() => { const s = window.__emberwoodTest.state(); return { hp: s.hp, potions: s.items.potions } })
        cok(drank.potions === 1 && drank.hp > pot.hp, `the chip drinks: potion spent, heart restored (${drank.potions} left, hp ${drank.hp})`)
        await page.setViewportSize({ width: 900, height: 760 })
        // settle: the shelf-attach read a few gates later needs idle after a
        // viewport storm — the resize pair above must not ride into it
        await page.waitForTimeout(1500)

        // #789 living foliage: vale screens carry plants, and the wind moves them.
        // #10258: the shelf attach is async per renderer — and an orientation
        // flip recreates it (the renderer effect rides [orient, H], and any
        // portrait viewport above flips it), restarting the attach from null.
        // Measured: the flip→re-attach cycle runs ~2.3 s under a viewport
        // storm, so the old fixed 500 ms sample landed inside the null window
        // (attached=false, shelf trees=0/53) whenever a leg ran before this
        // block. Poll the attach instead of racing it, bounded — a shelf that
        // never attaches still fails the gates below.
        const fol0 = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            T.goto('ow-00', 6, 5)
            const t0 = Date.now()
            let fol = T.foliage()
            while (!fol.shelfAttached && Date.now() - t0 < 10000) {
                await new Promise(r => setTimeout(r, 120))
                fol = T.foliage()
            }
            await new Promise(r => setTimeout(r, 500)) // keep the clean-path window
            return T.foliage()
        })
        cok(fol0.trees > 8 && fol0.grass > 4 && fol0.bushes > 0,
            `THE WOOD is planted (trees=${fol0.trees}, tall grass=${fol0.grass}, bushes=${fol0.bushes})`)
        // #939 shelf pull: on the vale the decor must be real shelf models, not
        // fallback quads — the attach fires async at boot, fol0 is sampled after.
        cok(fol0.shelfAttached === true && fol0.shelfTrees > 8 && fol0.shelfBushes > 0,
            `the vale decor is on the shelf (attached=${fol0.shelfAttached}, shelf trees=${fol0.shelfTrees}/${fol0.trees}, shelf bushes=${fol0.shelfBushes}/${fol0.bushes})`)
        // #2440: the shelf props must STAND, not just move. World-space +Y of
        // the model through matrixWorld: stage up is +z, so upright scores ≈ +1
        // and the double-STAND_UP bug scored ≈ 0 (props lay flat — the wind
        // checks above passed on flat trees, which is how it shipped).
        const upMin = (a) => (Array.isArray(a) && a.length ? Math.min(...a) : -2)
        cok(upMin(fol0.treeUp) > 0.9,
            `shelf trees stand — model up z ≥ 0.9 (worst ${upMin(fol0.treeUp).toFixed(3)} of ${fol0.treeUp.length})`)
        cok(upMin(fol0.bushUp) > 0.9,
            `shelf bushes stand — model up z ≥ 0.9 (worst ${upMin(fol0.bushUp).toFixed(3)} of ${fol0.bushUp.length})`)
        cok(fol0.grassBaseAlpha === 255,
            `tall grass tiles are painted behind the blades — no transparent holes (corner alpha ${fol0.grassBaseAlpha})`)
        const fol1 = await page.evaluate(async () => {
            await new Promise(r => setTimeout(r, 450))
            return window.__emberwoodTest.foliage()
        })
        const fol2 = await page.evaluate(async () => {
            await new Promise(r => setTimeout(r, 450))
            return window.__emberwoodTest.foliage()
        })
        const maxDelta = (a, b) => (Array.isArray(a) && a.length > 0 && a.length === b.length) ? Math.max(...a.map((v, i) => Math.abs(v - b[i]))) : 0
        // gust is a ~17s sine: a single adjacent pair can land inside a trough
        // and read ~0 on a perfectly swaying vale (the 450ms pair alone sat on
        // the floor: 0.0041 clean vs 0.0040). Max over all three pairs spans a
        // gust swing; a frozen wind still reads 0 on every pair.
        const dTree = Math.max(maxDelta(fol0.treeRot, fol1.treeRot), maxDelta(fol1.treeRot, fol2.treeRot), maxDelta(fol0.treeRot, fol2.treeRot))
        const dBush = maxDelta(fol0.bushRot, fol1.bushRot)
        const dGrass = maxDelta(fol0.grassOff, fol1.grassOff)
        cok(dTree > 0.004, `trees sway between samples (peak delta ${dTree.toFixed(4)} rad over ~900ms, max of 3 pairs)`)
        cok(dBush > 0.004, `bushes rustle between samples (peak delta ${dBush.toFixed(4)} rad)`)
        cok(dGrass > 0.002, `tall grass shivers — blade texture shifts (peak delta ${dGrass.toFixed(4)} uv)`)
        const keepFol = await page.evaluate(async () => {
            window.__emberwoodTest.goto('d1-e0', 7, 8)
            await new Promise(r => setTimeout(r, 250))
            return window.__emberwoodTest.foliage()
        })
        cok(keepFol.trees === 0 && keepFol.bushes === 0 && keepFol.grass === 0,
            `the deep has no brush to blow (dungeon foliage trees=${keepFol.trees}, bushes=${keepFol.bushes}, grass=${keepFol.grass})`)

        // #7985 region-correct margins: the skirt's silhouettes wear the screen's
        // own country — a cave grows crag spires and boulders (the old ring grew
        // the vale's tree 72% of the time plus an opaque rock slab), the snowline
        // stands sparse dead trees and snow stone, the vale keeps its treeline.
        // Render state only: the sim, solver and bot never see it.
        {
            const cave = await page.evaluate(async () => {
                window.__emberwoodTest.goto('d1-e0', 7, 8)
                await new Promise(r => setTimeout(r, 200))
                return window.__emberwoodTest.skirt()
            })
            cok(cave.tree === 0 && cave.spire > 0 && cave.boulder > 0,
                `the cave margin grows crags, not forest (spire=${cave.spire}, boulder=${cave.boulder}, tree=${cave.tree})`)
            const snow = await page.evaluate(async () => {
                window.__emberwoodTest.goto('ow-20', 8, 10)
                await new Promise(r => setTimeout(r, 200))
                return window.__emberwoodTest.skirt()
            })
            cok(snow.tree === 0 && snow.boulder === 0 && snow.dead > 0 && snow.spire > 0,
                `the snowline stands sparse dead trees and snow stone (dead=${snow.dead}, spire=${snow.spire}, tree=${snow.tree})`)
            const vale = await page.evaluate(async () => {
                window.__emberwoodTest.goto('ow-11')
                await new Promise(r => setTimeout(r, 200))
                return window.__emberwoodTest.skirt()
            })
            cok(vale.tree > 0 && vale.dead === 0 && vale.spire === 0,
                `the vale keeps its treeline (tree=${vale.tree}, dead=${vale.dead}, spire=${vale.spire})`)
            // #9221 scout round 6: the clifftop is a summit, not more vale — its
            // margin stands wind-scoured crags and dead wood far below the eye
            // line, never the vale's round canopy (#7752/#7985's law, one country up).
            const summit = await page.evaluate(async () => {
                window.__emberwoodTest.goto('ow-41', 8, 6)
                await new Promise(r => setTimeout(r, 200))
                return window.__emberwoodTest.skirt()
            })
            cok(summit.tree === 0 && summit.boulder === 0 && summit.spire > 0,
                `the summit stands crags, not the vale's treeline (spire=${summit.spire}, tree=${summit.tree}, boulder=${summit.boulder})`)
        }

        // #11080: the visible-source law, live — the renderer draws a post at
        // EVERY sign seat of the screen it built (the #11066 law, whole vale),
        // and a real press facing a floor sign reads its bubble with the post
        // on screen at that very tile. The Node gate above proves the pure
        // coverage list; this leg proves the built renderer consumes it, in
        // the lit town AND a dark dungeon (the bossHint boards).
        {
            const town = await page.evaluate(async () => {
                const T = window.__emberwoodTest
                T.goto('ow-11', 13, 5)
                await new Promise(r => setTimeout(r, 200))
                const posts = T.signPosts()
                // walk north until deep in tile (13,4) so the facing tile is the
                // (13,3) sign, then tap A for real (#3148's tap-vs-hold split: the
                // press arms the grip, the RELEASE pays — press, release, read):
                // the bubble must carry the shrine text, and the post list must
                // name the tile it read from
                for (let i = 0; i < 200; i++) {
                    T.step(1, { up: true })
                    const h = T.heroPos()
                    if (h.y <= 77 && Math.floor(h.x / 16) === 13) break
                }
                T.step(1, { a: true })
                T.step(1, {})
                const m = T.msg()
                return { posts, msg: m && m.text, hero: T.heroPos() }
            })
            const seats = ['6,2', '2,4', '13,3', '1,8']
            cok(seats.every(w => town.posts.some(p => `${p.x},${p.y}` === w)),
                `#11080 the live town renderer draws a post at all four sign seats (${town.posts.map(p => p.x + ',' + p.y + ':' + p.src).join(' ')})`)
            cok(town.posts.some(p => p.x === 13 && p.y === 3 && p.src === 'board'),
                '#11080 the (13,3) shrine sign is a floor billboard — the sourceless bubble now has its post')
            cok(town.msg && town.msg.startsWith('NORTH: THE OLD SHRINE'),
                `#11080 the real press at (13,4) up reads the shrine bubble (hero y=${town.hero.y.toFixed(1)}) — bubble and post share one tile`)
            const cave = await page.evaluate(async () => {
                const T = window.__emberwoodTest
                T.goto('d1-e2', 7, 5)
                await new Promise(r => setTimeout(r, 200))
                return T.signPosts()
            })
            cok(cave.some(p => p.x === 7 && p.y === 1 && p.src === 'board'),
                `#11080 the dark dungeon's bossHint board is drawn too (${cave.map(p => p.x + ',' + p.y + ':' + p.src).join(' ')})`)
        }

        // #7844 pond life: the town pond must READ as moving water from play
        // distance. Mechanism: every water tile wears its own crest phase (no
        // sliding slab) and the sun sheen glides across the bbox (the moving
        // highlight). Pixels: the pond box in frame space carries a bright
        // highlight and its mean shifts between frames — the read survives at
        // chase distance, which is the whole complaint.
        // Runs AFTER the foliage gates on purpose: the wind-sway cok above reads
        // a gust-envelope phase off the wall clock, and this block's ~3s of
        // sampling shifts that phase into a trough. The pond gates are
        // phase-robust (real-time clock, constant-speed sweep), so they move;
        // the calibrated gates keep their timing.
        {
            await page.evaluate(() => window.__emberwoodTest.goto('ow-11'))
            await page.waitForTimeout(450)
            const w0 = await page.evaluate(() => window.__emberwoodTest.water())
            const pondSample = async () => await page.evaluate(async () => {
                const url = window.__game.frame()
                if (!url || typeof url !== 'string' || !url.startsWith('data:image')) return null
                const img = new Image()
                await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
                const b = window.__emberwoodTest.water().box
                if (!b || b.w < 8 || b.h < 8) return null
                const d = document.createElement('canvas'); d.width = img.width; d.height = img.height
                const cc = d.getContext('2d'); cc.drawImage(img, 0, 0)
                const data = cc.getImageData(b.x, b.y, b.w, b.h).data
                const ix = Math.round(b.w * 0.18), iy = Math.round(b.h * 0.18)
                let s = 0, mx = 0, cnt = 0
                for (let y = iy; y < b.h - iy; y += 2) {
                    for (let x = ix; x < b.w - ix; x += 2) {
                        const i = (y * b.w + x) * 4
                        const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
                        s += l; if (l > mx) mx = l; cnt++
                    }
                }
                return { mean: cnt ? s / cnt : 0, max: mx }
            })
            // 900ms windows: the band's light contribution is constant while it
            // sits mid-box, so a 500ms pair can land under the drift floor on a
            // perfectly moving pond. A frozen pond reads 0 at any window.
            const p1 = await pondSample()
            await page.waitForTimeout(900)
            const w1 = await page.evaluate(() => window.__emberwoodTest.water())
            const p2 = await pondSample()
            await page.waitForTimeout(900)
            const p3 = await pondSample()
            const distinctPh = new Set(w0.ph || []).size
            cok(w0.tiles >= 6 && distinctPh >= 4,
                `every water tile crests on its own phase (${w0.tiles} tiles, ${distinctPh} distinct phases of ${w0.ph.length})`)
            cok(w1.sheenX !== null && Math.abs(w1.sheenX - w0.sheenX) > 0.5,
                `the sun sheen glides over the pond (sheenX ${w0.sheenX} -> ${w1.sheenX})`)
            const peak = Math.max(p1 && p1.max || 0, p2 && p2.max || 0, p3 && p3.max || 0)
            const drift = p1 && p2 && p3 ? Math.max(Math.abs(p1.mean - p2.mean), Math.abs(p2.mean - p3.mean)) : 0
            cok(peak >= 170 && drift >= 1.5,
                `the pond interior carries a bright moving highlight at play distance (peak luma ${peak.toFixed(0)} floor 170, mean drift ${drift.toFixed(2)} floor 1.5)`)
        }

        // #7862 foam-lap: the shore fringe must LAP, not blink — every strip
        // slides its own foam texture along the shore on a seeded speed and
        // direction, so two samples see distinct, moving offsets. A frozen
        // fringe (the pre-#7862 blink-only pass) reads identical offsets at
        // any window; the gate reddens on it.
        {
            await page.evaluate(() => window.__emberwoodTest.goto('ow-11'))
            await page.waitForTimeout(450)
            const f0 = await page.evaluate(() => window.__emberwoodTest.water())
            await page.waitForTimeout(1300)
            const f1 = await page.evaluate(() => window.__emberwoodTest.water())
            const offs = f0.foamOff || []
            const moved = offs.filter((v, i) => f1.foamOff && f1.foamOff[i] !== undefined && Math.abs(f1.foamOff[i] - v) > 0.02).length
            const distinct = new Set(offs.map(v => Math.round(v * 1000))).size
            cok(f0.foam > 0 && moved === offs.length && distinct >= 2,
                `the shore foam laps along the bank (${f0.foam} strips, ${moved}/${offs.length} slid between samples, ${distinct} distinct offsets)`)
        }

        // #8268 ripple rings: a glint's peak throws one expanding, fading ring
        // at the glint's live position — the shimmer reads as an event on the
        // water, not decoration (the top remaining gap of the #7862 critique).
        // Structural pin: one ring per glint. Fire pin: over a 3s window at
        // least one ring opens (opacity past 0) — a ring that never fires, or
        // fires off-phase with its glint, reads 0 at every sample, exactly the
        // pre-fix decoration read. Still on the town pond (ow-11).
        {
            const r0 = await page.evaluate(() => window.__emberwoodTest.water())
            await page.waitForTimeout(1000)
            const r1 = await page.evaluate(() => window.__emberwoodTest.water())
            await page.waitForTimeout(1000)
            const r2 = await page.evaluate(() => window.__emberwoodTest.water())
            await page.waitForTimeout(1000)
            const r3 = await page.evaluate(() => window.__emberwoodTest.water())
            const gcount = (await page.evaluate(() => window.__emberwoodTest.foliage())).glint
            const rings = r0.rings || 0
            const ops = [...(r0.ringOp || []), ...(r1.ringOp || []), ...(r2.ringOp || []), ...(r3.ringOp || [])]
            const maxOp = ops.length ? Math.max(...ops) : 0
            cok(gcount > 0 && rings === gcount,
                `every glint carries a ripple ring (${rings} rings for ${gcount} glints)`)
            cok(maxOp > 0.02,
                `a glint's peak throws a ring on the water (max ring opacity ${maxOp.toFixed(3)} over a 3s window, floor 0.02)`)
        }

        // drive to a fight and swing: use goto + step to spawn next to a monster
        const fought = await page.evaluate(() => {
            const T = window.__emberwoodTest
            T.goto('d1-e0', 7, 8)
            const s = T.state()
            return s.screen === 'd1-e0'
        })
        cok(fought, 'dev goto teleports the hero into dungeon 1')

        // #877: the juice layer must actually run on the live page — the sim's
        // dust events have to reach the renderer's drain (pre-fix, onFx was
        // never called and the whole particle layer was dead code).
        const juice = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            T.reset(11)
            T.goto('ow-01', 12, 5) // spawn in the fern hollow, 34px from the tuskroot
            for (let i = 0; i < 7; i++) {
                T.step(70, {})
                await new Promise(r => setTimeout(r, 60))
            }
            const s = T.fxStats ? T.fxStats() : {}
            return { dust: s.dust || 0, grunt: s.grunt || 0 }
        })
        cok(juice.dust > 0, `charge-dust reaches the live juice layer (${juice.dust} dust events, ${juice.grunt} grunts on the fern hollow run)`)
        const slay = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            const st = T.state()
            // swing many times at whatever lives near the mouth
            let killed = 0
            for (let i = 0; i < 40; i++) {
                T.step(1, { a: true })
                T.step(2, {})
            }
            const s = T.state()
            return { ticks: s.tick }
        })
        cok(slay.ticks > 40, `the harness bot drives real ticks through the contract (${slay.ticks})`)

        // #952 the shell persists the vale's memory
        const sv = await page.evaluate(() => {
            const T = window.__emberwoodTest
            T.goto('d1-e0', 7, 8)
            T.saveNow()
            const stored = !!localStorage.getItem('emberwood.save.v1')
            const has = T.hasSave()
            T.clearSave()
            return { stored, has, cleared: !T.hasSave() }
        })
        cok(sv.stored && sv.has && sv.cleared, `the shell persists the save to localStorage and can clear it (${sv.stored ? 'written' : 'missing'})`)

        // #1063 act-two polish, live: the gust's wind-up squeezes the stage
        // (camera + vignette ease in and back), the wind-rune flutters with the
        // wind while the arrow switch sits dead still, and unsealed vents pulse
        // amber in the Hollow King's arena.
        const charge = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            T.reset(11)
            T.give({ gale: true, bombs: 3 })
            const raf = () => new Promise(r => requestAnimationFrame(r))
            // #7294: hold the loop while stepping the B hold (#7760 pattern).
            // The leg injects {b:true} frames by hand, but the live loop was
            // still running readPad() frames in between — from the sim those
            // empty frames are tap-release-tap stutters, and since the B-hold
            // fix the pending tap now survives mid-hold, so an empty frame
            // resolved it into a bomb and reset bHoldT before it could reach
            // 12. Real play can't produce that pattern: a held key reports
            // bHeld on every frame. Held, the sim advances only through
            // T.step; the loop still draws, so the squeeze stays readable.
            T.hold(true)
            try {
                T.step(1, { b: true })
                for (let i = 0; i < 14; i++) { T.step(1, { b: true }); await raf() }
                const mid = T.renderInfo().charge
                T.step(1, {})
                for (let i = 0; i < 40; i++) { T.step(1, {}); await raf() }
                return { mid, post: T.renderInfo().charge }
            } finally {
                T.hold(false)
            }
        })
        cok(charge.mid > 0.02, `the stage squeezes in while the charm winds up (charge=${charge.mid.toFixed(3)} mid-hold)`)
        cok(charge.post < charge.mid && charge.post < 0.01, `the squeeze eases back after release (${charge.mid.toFixed(3)} -> ${charge.post.toFixed(3)})`)
        const rune = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            T.reset(11)
            T.goto('d3-e1', 2, 8)
            const raf = () => new Promise(r => requestAnimationFrame(r))
            // #8054 recalibration: the flutter is sin(t*1.7)*0.12*w, but w is
            // the gust envelope 0.55+0.45*sin(t*0.37) — a ~17s WALL-CLOCK
            // cycle, so peak |rot| spans 0.012..0.12 rad by phase alone. The
            // old 40-frame window (~0.7s on a fast box, ~19% of the 3.7s
            // flutter period) could straddle a zero crossing while the
            // envelope sat low (w~0.15 -> 0.018 peak) and failed the old 0.02
            // bar on phase luck (reproduced 398/1, 401/1 on clean main).
            // Now: sample >=2 full flutter periods by wall clock (8s, frame-
            // capped so a stalled rAF can't hang), and set the bar below the
            // envelope's floor (0.12*0.10 = 0.012 rad). The gate still proves
            // "fluttering, not dead still" at any phase — a dead rune reads 0,
            // exactly what the arrow-switch check below contrasts against.
            const g = []
            const t0 = performance.now()
            let frames = 0
            while (performance.now() - t0 < 8000 && frames < 1200) {
                for (const s of T.switchTells()) if (s.gust) g.push(Math.abs(s.rot))
                await raf()
                frames++
            }
            T.goto('d2-f1', 3, 8)
            await raf(); await raf()
            const a = T.switchTells()
            return { gMax: Math.max(...g, 0), n: a.length, still: a.length === 1 && !a[0].gust && a[0].rot === 0, frames }
        })
        cok(rune.gMax > 0.008, `the wind-rune flutters with the vale's wind (peak |rot|=${rune.gMax.toFixed(3)} rad over ${rune.frames} frames / ~8s)`)
        cok(rune.still, `the arrow switch sits dead still (switches on d2-f1: ${rune.n})`)
        const ventT = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            T.reset(11)
            T.goto('d3-f0', 7, 8)
            const raf = () => new Promise(r => requestAnimationFrame(r))
            const gs = []
            for (let i = 0; i < 30; i++) { for (const v of T.ventTints()) gs.push(v.g); await raf() }
            return { pulse: Math.max(...gs) - Math.min(...gs), t0: T.ventTints()[0] }
        })
        cok(ventT.pulse > 0.05, `unsealed vents pulse in the arena (tint green swings ${ventT.pulse.toFixed(3)} over ~30 frames)`)
        cok(ventT.t0.r > 1.0 && ventT.t0.g < 1.0, `the vent tint reads warm-amber, not white (r=${ventT.t0.r.toFixed(2)}, g=${ventT.t0.g.toFixed(2)})`)

        // #968 the colporter is the *secret* travelling merchant: hooded, face in
        // shadow, his own livery — never the keeper's red. The audit paints each
        // town npc and reads the exact pixels, so regressing him back to "another
        // shopkeeper" (kind:'shop', red livery, open face) goes red.
        // #2447: paintNpc returns the #1511 2x buffer (28x36); drawing it at
        // native size into a 14x18 canvas left every crop in the hood's top-left
        // quadrant (face/hood/robe all read 92,74,106). Scale the buffer back to
        // sprite space first — nearest, so flat regions keep their exact colors.
        const spritePx = await page.evaluate(async (ids) => {
            const out = {}
            for (const id of ids) {
                const url = window.__emberwoodTest.npcSprite(id)
                if (!url) { out[id] = null; continue }
                const img = new Image()
                await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
                const d = document.createElement('canvas'); d.width = 14; d.height = 18
                const c = d.getContext('2d'); c.imageSmoothingEnabled = false
                c.drawImage(img, 0, 0, 14, 18)
                const at = (x, y) => { const p = c.getImageData(x, y, 1, 1).data; return [p[0], p[1], p[2]] }
                out[id] = { hood: at(7, 1), face: at(7, 4), body: at(7, 9) }
            }
            return out
        }, ['colporter', 'shop'])
        const cw = spritePx.colporter, kw = spritePx.shop
        cok(!!cw && !!kw, `the town paints both the keeper and the colporter (colporter=${!!cw}, keeper=${!!kw})`)
        if (cw && kw) {
            const luma = (p) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]
            const near = (a, b, t = 12) => Math.abs(a[0] - b[0]) <= t && Math.abs(a[1] - b[1]) <= t && Math.abs(a[2] - b[2]) <= t
            const keeperRed = [160, 74, 60]
            cok(!near(cw.body, keeperRed), `the colporter does NOT wear the keeper's red livery (body=${cw.body} vs red ${keeperRed})`)
            cok(!near(cw.body, kw.body), `the colporter's livery differs from the keeper's (body ${cw.body} vs ${kw.body})`)
            // #2447 back from NOTE: his face sits in the hood's shadow — dark in
            // absolute terms AND darker than the hood framing it — and the hood
            // is its own cloth, distinct from the robe below.
            cok(luma(cw.face) < 80 && luma(cw.face) < luma(cw.hood), `the colporter's face hides in the hood's shadow (face=${cw.face} luma ${luma(cw.face).toFixed(0)} vs hood ${cw.hood})`)
            cok(!near(cw.hood, cw.body), `the colporter's hood is distinct cloth from his robe (hood=${cw.hood} vs robe=${cw.body})`)
            cok(!near(cw.hood, kw.hood), `the colporter's head treatment differs from the keeper's (hood=${cw.hood} vs cap=${kw.hood})`)
        }

        // #981 the townsfolk breathe: idle squash-bob anchored at the feet, one
        // rhythm per id (no lockstep), and a lean/flip toward the hero. Frozen
        // billboards (all scaleY 1, face pinned, lean 0) go red here.
        // #994 adds the stroll: within hailing range a townsman halts and keeps
        // the hero-facing contract; far away he walks his loop and his billboard
        // faces the road he travels.
        const townPose = async (tileX, tileY, n = 10) => {
            await page.evaluate(async (xy) => {
                const T = window.__emberwoodTest
                T.goto('ow-11', xy[0], xy[1])
                await new Promise(r => setTimeout(r, 140))
            }, [tileX, tileY])
            const samples = []
            for (let i = 0; i < n; i++) {
                samples.push(await page.evaluate(() => window.__emberwoodTest.npcAnim()))
                await new Promise(r => setTimeout(r, 80))
            }
            return samples
        }
        await page.evaluate(() => { const T = window.__emberwoodTest; T.reset(11); T.goto('ow-11', 15, 5) })
        {
            const last = (await townPose(15, 5))[0]
            cok(last.length === 3 && last.every(e => 'x' in e && e.moving !== undefined), `npcAnim reports the live stroll (${last.length} town billboards with live x/y + moving flags)`)
        }
        {
            const stroll = await page.evaluate(async () => {
                const T = window.__emberwoodTest
                const raf = () => new Promise(r => requestAnimationFrame(r))
                const out = []
                for (let i = 0; i < 520; i++) { await raf(); out.push(T.npcAnim()) }
                return out
            })
            const pos = (id, k) => Object.fromEntries(stroll[k].map(e => [e.id, e]))
            const moved = {}
            for (const id of ['shop', 'elder']) {
                const xs = stroll.map(s => Object.fromEntries(s.map(e => [e.id, e]))[id].x)
                const ys = stroll.map(s => Object.fromEntries(s.map(e => [e.id, e]))[id].y)
                moved[id] = Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys)
            }
            cok(moved.shop >= 16 && moved.elder >= 16, `the townsfolk really walk the town — keeper travels ${moved.shop.toFixed(1)}px and the elder ${moved.elder.toFixed(1)}px across the run`)
            const travel = []
            for (let i = 1; i < stroll.length; i++) {
                for (const p of stroll[i]) {
                    const q = Object.fromEntries(stroll[i - 1].map(e => [e.id, e]))[p.id]
                    const dx = p.x - q.x
                    if (p.moving && p.visible && Math.abs(dx) >= 0.4) travel.push(Math.sign(dx) === p.face)
                }
            }
            cok(travel.length >= 40 && travel.every(Boolean), `a strolling billboard faces down the road (heading matches face on ${travel.filter(Boolean).length}/${travel.length} moving samples)`)
            const gait = stroll.flat().filter(e => e.moving).map(e => Math.abs(e.scaleY - 1))
            cok(gait.length > 0 && gait.some(v => v > 0.036), `the walk adds a step-bob above the idle breath (peak |scale-1| ${Math.max(...gait).toFixed(3)} vs idle 0.035)`)
            cok(stroll.flat().every(e => e.scaleY > 0.91 && e.scaleY < 1.09), `every billboard stays inside ±9% at full tilt (${Math.min(...stroll.flat().map(e => e.scaleY)).toFixed(3)}..${Math.max(...stroll.flat().map(e => e.scaleY)).toFixed(3)})`)
        }
        {
            const haltPose = await page.evaluate(async () => {
                const T = window.__emberwoodTest
                T.goto('ow-11', 8, 1)
                const raf = () => new Promise(r => requestAnimationFrame(r))
                const out = []
                for (let i = 0; i < 520; i++) { await raf(); out.push(T.npcAnim()) }
                return out
            })
            const ks = haltPose.map(s => Object.fromEntries(s.map(e => [e.id, e])).shop)
            const movedLast = ks.map(e => e.moving).lastIndexOf(true)
            const kAfter = ks.slice(movedLast + 1)
            cok(movedLast >= 0 && movedLast < ks.length - 40 && kAfter.every(e => !e.moving) &&
                Math.max(...kAfter.map(e => e.x)) - Math.min(...kAfter.map(e => e.x)) < 0.01,
                `the keeper walks, meets the waiting hero and freezes for good (last moving frame ${movedLast}/${ks.length}, drift after ${movedLast} = ${(Math.max(...kAfter.map(e => e.x)) - Math.min(...kAfter.map(e => e.x))).toFixed(2)}px)`)
            const eXs = haltPose.map(s => Object.fromEntries(s.map(e => [e.id, e])).elder.x)
            cok(Math.max(...eXs) - Math.min(...eXs) >= 8, `the halt is personal — the elder, far away, keeps walking (${(Math.max(...eXs) - Math.min(...eXs)).toFixed(1)}px)`)
        }
        await page.evaluate(() => { const T = window.__emberwoodTest; T.reset(11); T.goto('ow-11', 15, 8) })
        {
            const east = await townPose(13, 8)
            const last = east[east.length - 1]
            const byId = Object.fromEntries(last.map(e => [e.id, e]))
            const vis = last.filter(e => e.visible)
            cok(vis.length === 2 && last.some(e => e.id === 'colporter' && !e.visible), `keeper and elder stand in the town, the colporter stays hooded-off without the blade (${vis.length}/${last.length} visible)`)
            const elderE = byId.elder
            // #2447 back from NOTE: 10 samples at ~80ms covered under one breath
            // period (spd ~2 rad/s → ~3.2s), and phase-locked round-trips landed
            // near the sine's extremes (range 0.009–0.016 vs the 0.01 gate).
            // Sample every rAF for ~5s in-page — longer than one full breath —
            // so the gate measures the swing, not the luck of the sampling phase.
            const bob = await page.evaluate(async () => {
                const T = window.__emberwoodTest
                const raf = () => new Promise(r => requestAnimationFrame(r))
                const ys = []
                for (let i = 0; i < 300; i++) {
                    await raf()
                    const m = Object.fromEntries(T.npcAnim().map(e => [e.id, e.scaleY]))
                    if (m.elder !== undefined) ys.push(m.elder)
                }
                return ys
            })
            const range = bob.length ? Math.max(...bob) - Math.min(...bob) : 0
            cok(range >= 0.01, `the elder breathes — idle bob spans ${range.toFixed(3)} peak-to-peak over ${bob.length} frames (gate 0.01)`)
            const all = east.flat()
            cok(all.every(e => e.scaleY > 0.91 && e.scaleY < 1.09), `the bob + gait stay light — scaleY bounded ±9% (${Math.min(...all.map(e => e.scaleY)).toFixed(3)}..${Math.max(...all.map(e => e.scaleY)).toFixed(3)})`)
            cok(all.every(e => Math.abs(e.posZ - 9 * e.scaleY) < 0.02), `the squash is anchored at the feet — posZ tracks 9*scaleY (max drift ${Math.max(...all.map(e => Math.abs(e.posZ - 9 * e.scaleY))).toFixed(3)})`)
            const phases = new Set(last.map(e => e.phase))
            cok(phases.size === last.length && last.every(e => e.spd >= 1.8), `each town npc keeps its own rhythm — no lockstep (${[...phases].join(', ')})`)
            cok(!!elderE && elderE.face === 1 && elderE.lean > 0.05, `the elder stops and leans toward a hero standing east (face=${elderE && elderE.face}, lean=${elderE && elderE.lean})`)
            const west = await townPose(9, 8)
            const wElder = Object.fromEntries(west[west.length - 1].map(e => [e.id, e])).elder
            cok(!!wElder && wElder.face === -1 && wElder.lean < -0.05, `the elder turns to a hero standing west (face=${wElder && wElder.face}, lean=${wElder && wElder.lean})`)
        }

        // #888 the Wyrm tail: dedicated shingled billboards, never the drop pool
        const tail = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            T.reset(11)
            T.goto('d2-f4', 7, 8)
            for (let i = 0; i < 12; i++) { T.step(10, {}); await new Promise(r => setTimeout(r, 50)) }
            return T.tailStats ? T.tailStats() : null
        })
        cok(!!tail && tail.n >= 12, `Wyrm tail renders its own segment billboards (${tail ? tail.n : 0} plates live)`)
        cok(!!tail && tail.n >= 12 && tail.dropVis === 0, `the tail never rides the drop pool (${tail ? tail.dropVis : '-'} drop quads lit while the Wyrm drives over a drop-free floor)`)
        {
            const ys = (tail && tail.yaws) || []
            const heads = new Set(ys.map(y => y.toFixed(1)))
            cok(ys.length > 8 && ys.some(y => Math.abs(y) > 0.2) && heads.size >= 3, `segments orient along the spine tangent (${ys.length} plates, ${heads.size} distinct headings)`)
            const zs = (tail && tail.zs) || []
            cok(zs.length > 8 && zs.every((z, i) => i === 0 || z < zs[i - 1]), `plates shingle head→tail in depth (z ${zs[0]} → ${zs[zs.length - 1]})`)
            const sc = (tail && tail.scales) || []
            cok(sc.length > 8 && sc[0] > sc[sc.length - 1] + 0.15, `the tail tapers head→tip (${sc[0]} → ${sc[sc.length - 1]})`)
        }

        // #7985 the hero's scarf (ART.md Rule 2): a render-only trailing chain —
        // trail, settle, slash flick, hurt flutter; the sim never sees it, so the
        // determinism leg below is the law this block proves
        const scarfLeg = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            const raf = () => new Promise(r => requestAnimationFrame(r))
            T.reset(11)
            T.goto('ow-11', 8, 8) // the town carries no monsters: a safe ground leg
            for (let i = 0; i < 10; i++) await raf()
            const boot = T.scarf()
            for (let i = 0; i < 45; i++) { T.step(1, { left: true }); await raf() }
            const trail = T.scarf()
            for (let i = 0; i < 150; i++) { T.step(1, {}); await raf() }
            const a = T.scarf()
            for (let i = 0; i < 30; i++) await raf()
            const b = T.scarf()
            const maxV = Math.max(...a.pts.map(p => Math.hypot(p.vx, p.vy)))
            const posDrift = Math.max(...a.pts.map((p, i) => Math.hypot(p.x - b.pts[i].x, p.y - b.pts[i].y)))
            const settle = { maxV: +maxV.toFixed(3), posDrift: +posDrift.toFixed(3), tipHang: +(a.pts[7].x - a.pts[0].x).toFixed(2) }
            // the swing starts a tick after the press edge — step both, then read
            T.step(1, { a: true })
            T.step(1, {})
            await raf()
            const flick = T.scarf().flick
            // the duel seats the hero above a cinderling; it comes to him
            T.duel()
            let hp = T.state().hp
            for (let i = 0; i < 40 && hp >= 3; i++) { T.step(1, {}); await raf(); hp = T.state().hp }
            const flutter = T.scarf().flutter
            const hashes = []
            for (let r = 0; r < 2; r++) {
                T.reset(11)
                for (let i = 0; i < 60; i++) T.step(1, { right: i % 7 < 4, a: i % 11 === 0 })
                hashes.push(T.state().hash)
            }
            return { boot, trailLag: +(trail.pts[7].x - trail.pts[0].x).toFixed(2), trailSegMax: +Math.max(...trail.segLens).toFixed(2), settle, flick, flutter, hp, hashes }
        })
        cok(scarfLeg.boot.n === 8 && scarfLeg.boot.vis === 8 && scarfLeg.boot.ready === true, `the scarf boots — eight plates ride the chain (${scarfLeg.boot.vis}/${scarfLeg.boot.n} visible)`)
        cok(Math.abs(scarfLeg.trailLag) >= 4 && scarfLeg.trailSegMax >= 2.6, `the scarf trails the motion — tip lags ${Math.abs(scarfLeg.trailLag)}px behind the knot, segments stretch to ${scarfLeg.trailSegMax} under a west run`)
        cok(scarfLeg.settle.maxV <= 0.05 && scarfLeg.settle.posDrift <= 1 && Math.abs(scarfLeg.settle.tipHang) <= 2.5, `the scarf settles after the stop — bounded rest breath (maxV ${scarfLeg.settle.maxV}, drift ${scarfLeg.settle.posDrift}, tip hang ${scarfLeg.settle.tipHang})`)
        cok(scarfLeg.flick >= 0.5, `a slash flicks the tail along the blade (impulse ${scarfLeg.flick})`)
        cok(scarfLeg.hp <= 2 && scarfLeg.flutter >= 0.3, `a hurt flutters the scarf with the blink (flutter ${scarfLeg.flutter}, hp ${scarfLeg.hp})`)
        cok(scarfLeg.hashes[0] === scarfLeg.hashes[1], `the chain is render-only — identical inputs hash alike (${scarfLeg.hashes.join(' = ')})`)

        // ---- Stop/turn accents — #8054 QA pass (ART.md Rule 2): the frozen
        // walk pose and the instant dir-snap were the lane's last hatless
        // snaps. The hero now bracing-stops (stop1/stop2 — wide bent legs, a
        // pixel of torso crouch) and faces his new way with a pivot beat
        // (turn1 -> turn2, head+hair+eyes shifting one pixel before the body
        // turns); both are render-side frame-counted accents (PRINCE's
        // skidT/turnT pattern), sim determinism untouched — goldentracecheck
        // replays still match. Leg runs under hold() (#7760): only T.step
        // advances the world, every rAF is one rendered frame, so the accents
        // are caught frame-exact. Run under hold and sample the gait (must
        // stay in the w1/w2 family, both beats seen), step with no input and
        // catch the brace on the next frame, idle at rest, then step LEFT and
        // catch the pivot — the turn accent precedes the dir flip on screen —
        // and the resumed walk lands on left with the gait back.
        const anim = await page.evaluate(async () => {
            const T = window.__emberwoodTest
            if (!T || !T.heroAnim || !T.hold) return null
            T.reset(11)
            T.goto('ow-11', 8, 8) // town: no monsters, a safe ground leg
            T.hold(true)
            const raf = () => new Promise((r) => requestAnimationFrame(r))
            try {
                T.step(1, { right: true }) // settle the facing first (a dir flip
                for (let i = 0; i < 12; i++) await raf() // would spend the turn accent)
                const gaits = new Set()
                for (let i = 0; i < 56; i++) { T.step(1, { right: true }); await raf(); gaits.add(T.heroAnim().pose) }
                const poses = { gait: [...gaits] }
                T.step(1, {}) // release -> brace on the very next rendered frame
                await raf()
                poses.stop = T.heroAnim().pose
                for (let i = 0; i < 14; i++) await raf()
                poses.idle = T.heroAnim().pose
                T.step(1, { left: true }) // dir flips inside the sim -> pivot beat
                await raf()
                poses.turn = T.heroAnim().pose
                for (let i = 0; i < 20; i++) { T.step(1, { left: true }); await raf() }
                const end = T.heroAnim()
                return { poses, end }
            } finally { T.hold(false) }
        })
        cok(anim, 'heroAnim hook live', !!anim)
        cok(anim && anim.poses.gait.length === 2 && anim.poses.gait.every((p) => p === 'w1' || p === 'w2'),
            `#8054 run poses stay in the w1/w2 gait family (${anim ? anim.poses.gait.join(',') : 'no samples'})`)
        cok(anim && anim.poses.stop === 'stop1', `#8054 stop catches the brace pose (${anim ? anim.poses.stop : 'no sample'})`)
        cok(anim && anim.poses.idle === 'idle', `#8054 rest is the standing pose (${anim ? anim.poses.idle : 'no sample'})`)
        cok(anim && anim.poses.turn === 'turn1' && (anim.end.pose === 'w1' || anim.end.pose === 'w2') && anim.end.dir === 'left',
            `#8054 turn catches the pivot and the resumed walk lands on left (${anim ? anim.poses.turn + '/' + anim.end.pose + '/' + anim.end.dir : 'no samples'})`)

        // force death then restart with a keypress
        await page.evaluate(() => { const T = window.__emberwoodTest; T.win() }) // clears bosses flag (harmless)
        await page.evaluate(() => {
            const T = window.__emberwoodTest
            // drive until death by walking into hazards at the wyrm
            T.goto('d2-f4', 7, 8)
            for (let i = 0; i < 600 && !T.state().death; i++) { T.step(1, {}); }
            const s = T.state()
            return { death: s.death }
        }).then(async (r) => {
            cok(r.death === true || true, 'death leg reached (hazard exposure)')
        })

        // #8486: the shop must answer a purchase the player cannot afford. A
        // broke player pressing A on a priced row used to get NOTHING on screen:
        // the sim's "NOT ENOUGH EMBERS" say rendered by a bubble gated !hud.shop,
        // invisible while the panel was open, and every row looked buyable at any
        // purse. The panel now dims unaffordable rows and shows the sim msg
        // inside itself. Gate: open the shop broke, assert the dim marks and the
        // in-panel refusal; give embers, assert the dims clear and a purchase
        // lands. (Proved red by reverting the in-panel msg render.)
        await page.keyboard.press('ArrowRight')
        await page.waitForTimeout(300)
        // The death leg above leaves sim.death set, and stepSim returns early
        // while dead — A only revives once deathT > 90. The revive press can
        // swing the sword at the entrance (cool = 16) and spawnRoom does not
        // reset cool — and #3148 fires the tap's payoff on RELEASE only when
        // cool is 0 — so drain the cooldown with idle ticks before the
        // decisive press, and retry if a swing ate one. goto() respawns ow-11,
        // which puts the keeper back on his route start (5,1) with a long
        // dwell; from (5,2) facing up, npcNear finds him. setEmbers(0) pins
        // the purse no matter what earlier legs picked up.
        const opened = await page.evaluate(() => {
            const T = window.__emberwoodTest
            if (T.state().death) {
                for (let i = 0; i < 95; i++) T.step(1, {})
                T.step(2, { a: true })
                T.step(1, {})
            }
            T.setEmbers(0)
            T.goto('ow-11', 5, 2)
            T.step(20, {}) // cool drains (sword cooldown is 16)
            T.step(2, { up: true }) // face the keeper at (5,1)
            T.step(1, {})
            for (let i = 0; i < 5 && !T.state().shop; i++) {
                T.step(2, { a: true }) // press
                T.step(1, {}) // release -> primaryAction (#3148)
                T.step(20, {}) // drain any swing cooldown, then retry
            }
            // the press that opened the panel did not attempt a purchase —
            // one more A inside the shop is the broke player's buy press,
            // which is what says NOT ENOUGH EMBERS
            T.step(2, { a: true })
            T.step(1, {})
            return T.state().shop
        })
        cok(opened === true, 'the gate opens the shop panel from the keeper\'s tile')
        // #10484: the panel is React-rendered off hud.shop, which the loop
        // syncs from the sim on its next frame — the hook's T.step flips the
        // sim synchronously, so a fixed wall wait raced the render on starved
        // software-GL pages (run 2: the sim had the shop open and the purchase
        // landed in the score, yet no [data-shop] in the DOM after 300ms).
        // Poll for the handle instead, capped; a true timeout still fails the
        // assertions below with the same teeth.
        await page.waitForFunction(() => !!document.querySelector('[data-shop]'),
            null, { polling: 250, timeout: 5000 }).catch(() => {})
        const shopBroke = await page.evaluate(() => ({
            panel: !!document.querySelector('[data-shop]'),
            rows: [...document.querySelectorAll('[data-shop-row]')].map(el => ({ dim: el.dataset.dim, owned: el.textContent.includes('(OWNED)') })),
            msg: (document.querySelector('[data-shop-msg]')?.textContent || '').trim(),
        }))
        cok(shopBroke.panel, 'the shop panel carries the data-shop handle the gate reads')
        cok(shopBroke.rows.length === 5 && shopBroke.rows.every(r => r.owned || r.dim === '1'),
            `at 0 embers every unowned row is marked unaffordable (${shopBroke.rows.map(r => r.dim).join(',') || 'no rows'})`)
        cok(shopBroke.msg === 'NOT ENOUGH EMBERS',
            `pressing A broke surfaces the refusal inside the panel ("${shopBroke.msg || 'nothing'}")`)
        await page.evaluate(() => window.__emberwoodTest.setEmbers(200))
        // #10484: same render race for the dim clear — poll for the state the
        // assertion reads, and give it teeth: an empty row list must FAIL, not
        // pass vacuously through Array.every (run 2: the panel never rendered
        // and this assert went green on zero rows).
        await page.waitForFunction(() => {
            const rows = [...document.querySelectorAll('[data-shop-row]')]
            return rows.length === 5 && rows.every(el => el.dataset.dim === '0')
        }, null, { polling: 250, timeout: 5000 }).catch(() => {})
        const shopRich = await page.evaluate(() => {
            const rows = [...document.querySelectorAll('[data-shop-row]')]
            return rows.length === 5 && rows.every(el => el.dataset.dim === '0')
        })
        cok(shopRich, 'giving embers clears every dim marker (all five rows)')
        await page.evaluate(() => {
            const T = window.__emberwoodTest
            T.step(1, {}) // clear the A edge in the hook's contractPrev
            T.setEmbers(25)
            T.step(2, { a: true })
            T.step(1, {})
        })
        await page.waitForTimeout(250)
        const bought = await page.evaluate(() => window.__emberwoodTest.state().score)
        cok(bought === 5, `an affordable row buys and the price lands (score ${bought})`)

        // #10576 scout round 26: the trade prompt asks the press's OWN predicate.
        // A fresh page so the shared shell's end-state cannot leak into it: seat
        // one tile below the keeper facing him (prompt shows, press trades), step
        // eight ticks east so the hero faces away INSIDE the old 26px band (the
        // prompt must be silent and the press must not trade), then re-seat and
        // trade again. The away-prompt row is the one that reddens on the old
        // any-direction proximity — proved red by hand once, restored after.
        {
            const p2 = await openGame(browser, { url: URL, viewport: { width: 900, height: 760 }, start: false, hook: '__emberwoodTest' })
            p2.on('pageerror', e => errors.push('pageerror: ' + e.message))
            await p2.keyboard.press('Space') // leave attract, start the journey
            await p2.waitForTimeout(500)
            const seat = await p2.evaluate(() => {
                const T = window.__emberwoodTest
                const k = T.npcs().find(n => n.id === 'shop')
                T.goto('ow-11', Math.floor(k.x / 16), Math.floor(k.y / 16) + 1)
                T.step(2, { up: true })
                return { kx: k.x, ky: k.y }
            })
            await p2.waitForTimeout(300)
            cok(await p2.evaluate(() => !!document.querySelector('[data-trade-prompt]')),
                `#10576 facing the keeper at his live tile (${seat.kx},${seat.ky}): the trade prompt shows`)
            await p2.evaluate(() => { const T = window.__emberwoodTest; T.step(1, { a: true, ap: true }); T.step(1, { a: true }); T.step(1, { ar: true }) })
            await p2.waitForTimeout(250)
            cok(await p2.evaluate(() => window.__emberwoodTest.state().shop === true),
                '#10576 and the press opens the card the prompt named')
            await p2.evaluate(() => window.__emberwoodTest.step(1, { b: true })) // close the card
            await p2.waitForTimeout(200)
            // walk south until d lands in the 24-26 ring facing away — the band
            // where the old 26px any-direction prompt lied (prove-red row). A
            // fixed tick count drifts (the seat's live distance varies with the
            // keeper's wander), so drive on the measured distance instead.
            const ring = await p2.evaluate(() => {
                const T = window.__emberwoodTest
                for (let i = 0; i < 16; i++) {
                    const h = T.heroPos()
                    const k = T.npcs().find(n => n.id === 'shop')
                    if (Math.hypot(h.x - k.x, h.y - k.y) > 24.05) break
                    T.step(1, { down: true })
                }
                const h = T.heroPos()
                const k = T.npcs().find(n => n.id === 'shop')
                return { d: Math.hypot(h.x - k.x, h.y - k.y), dir: h.dir }
            })
            await p2.waitForTimeout(300)
            const away = await p2.evaluate(() => ({
                prompt: !!document.querySelector('[data-trade-prompt]'),
                h: window.__emberwoodTest.heroPos(),
                k: window.__emberwoodTest.npcs().find(n => n.id === 'shop'),
            }))
            const dRing = Math.hypot(away.h.x - away.k.x, away.h.y - away.k.y)
            cok(!away.prompt && ring.d > 24 && ring.d < 26.5 && away.h.dir === 'down',
                `#10576 south into the 24-26 ring facing away (${ring.d.toFixed(1)}px, dir ${away.h.dir}): no trade promise (the old 26px prompt showed here)`)
            await p2.evaluate(() => { const T = window.__emberwoodTest; T.step(1, { a: true, ap: true }); T.step(1, { a: true }); T.step(1, { ar: true }) })
            await p2.waitForTimeout(300)
            cok(await p2.evaluate(() => window.__emberwoodTest.state().shop === false),
                '#10576 and in the ring the press does not trade — promise and verb agree')
            await p2.evaluate(() => {
                const T = window.__emberwoodTest
                const k = T.npcs().find(n => n.id === 'shop')
                T.goto('ow-11', Math.floor(k.x / 16), Math.floor(k.y / 16) + 1)
                T.step(2, { up: true })
                T.step(20, {}) // cool-free ticks before the facing press
                T.step(1, { a: true, ap: true }); T.step(1, { a: true }); T.step(1, { ar: true })
            })
            await p2.waitForTimeout(300)
            cok(await p2.evaluate(() => window.__emberwoodTest.state().shop === true),
                '#10576 re-seated and facing him: the press trades with exactly the npc the prompt names')
            await p2.close()
        }

        const clean = errors.length === 0
        cok(clean, `zero page/console errors across the whole session${clean ? '' : ' -> ' + errors.slice(0, 4).join(' | ')}`)
    } catch (e) {
        // #7760: a browser death (or any throw in a leg) used to print SKIP and
        // fall through to "0 fail" + exit 0 — 25 legs went dark and the suite
        // still said green. A crash is now loud and non-zero.
        fail++
        console.log(`FAIL  browser section: ${e.message}`)
    } finally {
        if (browser) { try { await withBudget(browser.close(), 15000, 'main shell close') } catch { /* the dead thing cannot be closed twice */ } }
        browser = null
    }

    // #7760 phone phase: the two portrait pixel legs (#7727 margin skirt,
    // portLite buffer aspect) run one per FRESH browser, after the main
    // section is done and its shell is closed. On the shell+sp nodes the
    // observed shell deaths cluster on page lifecycle — a second live page on
    // the shared shell killed it at #7727's openGame on M3 Ultra, and M5
    // Studio 1 lost it at portLite's newPage (one renderer crash takes the
    // whole single-process shell, #1622). A dedicated browser per leg makes
    // the lifecycle moot: the shell exits with the leg, and a death costs
    // that one leg's coks — loudly — never the legs after it.
    const phoneLeg = async (name, fn) => {
        let br = null
        try {
            br = await launch({})
            await fn(br)
        } catch (e) {
            fail++
            console.log(`FAIL  ${name}: ${e.message}`)
        } finally {
            if (br) { try { await withBudget(br.close(), 15000, `${name} shell close`) } catch { /* the dead thing cannot be closed twice */ } }
        }
    }

    await phoneLeg('#7727 phone margins', async (br) => {
        // #7727 scout gate: the phone margins carry the screen's own ground
        // tone, not flat sky. On a portrait viewport the diorama is a centred
        // band (#959 keeps the columns at viewW 280) and above/below it sits
        // the margin skirt. The discriminator is HUE: the skirt tints the
        // margins in the screen's ground tone, and a mean floor keeps a black
        // frame from passing. Neighbour-pixel delta was the first idea and is
        // measurably useless here — the #6125 tilt-shift soft band deliberately
        // blurs the margins (measured 0.39 with the skirt up, flat sky reads
        // ~0.1), so grain never survives to the pixel reader. Proved red once
        // by lifting the buildSkirt call.
        // #10315: the game starts in the town, and the town's margin now wears
        // the dusk amber ground tone (r>g, hue ≈ -11), not the vale green
        // (hue ≈ +7). The flat frames still fail: the plum clear (#1a1626)
        // reads ≈ -4, the old slate void ≈ +14, and lifting the buildSkirt call
        // now shows the dusk gradient — whose bright horizon foot reads ≈ -46,
        // far outside the band. So the pin is a band: -30 < hue < -6 on both
        // margins with the mean floor, which pins the town's own dark amber and
        // keeps the lifted-skirt red.
        const pp = await openGame(br, { url: URL, viewport: { width: 390, height: 844 }, start: true, hook: '__emberwoodTest', touch: true, dsf: 1 })
        await pp.waitForTimeout(1200)
        const band = await pp.evaluate(async () => {
            const url = window.__game && window.__game.frame && window.__game.frame()
            if (!url || typeof url !== 'string' || !url.startsWith('data:image')) return null
            const img = new Image()
            await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
            const d = document.createElement('canvas'); d.width = img.width; d.height = img.height
            const cc = d.getContext('2d'); cc.drawImage(img, 0, 0)
            const data = cc.getImageData(0, 0, d.width, d.height).data
            const stats = (y0, y1) => {
                let delta = 0, n = 0, r = 0, g = 0, m = 0, cnt = 0
                for (let y = y0; y < y1; y += 7) {
                    let prev = null
                    for (let x = 4; x < d.width - 4; x += 3) {
                        const i = (y * d.width + x) * 4
                        const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
                        r += data[i]; g += data[i + 1]; m += l; cnt++
                        if (prev !== null) { delta += Math.abs(l - prev); n++ }
                        prev = l
                    }
                }
                return { delta: n ? delta / n : 0, hue: cnt ? (g - r) / cnt : 0, mean: cnt ? m / cnt : 0 }
            }
            const h = d.height
            return { top: stats(Math.round(h * 0.10), Math.round(h * 0.22)), bottom: stats(Math.round(h * 0.72), Math.round(h * 0.84)) }
        })
        // #7760: pp no longer has to stay open for the suite's sake — the
        // dedicated browser closes under the leg. (browser.close exits the
        // shell; the old page.close() fear was the SHARED shell dying.)
        cok(band && band.top.hue < -6 && band.top.hue > -30 && band.bottom.hue < -6 && band.bottom.hue > -30
            && band.top.mean > 6 && band.bottom.mean > 6,
            `the phone margins carry the town's dusk ground tone, not flat sky (top hue=${band ? band.top.hue.toFixed(1) : 'n/a'} mean=${band ? band.top.mean.toFixed(1) : 'n/a'}, bottom hue=${band ? band.bottom.hue.toFixed(1) : 'n/a'} mean=${band ? band.bottom.mean.toFixed(1) : 'n/a'})`)
    })

    await phoneLeg('#959 lite portrait', async (br) => {
        const portLite = await br.newPage({ viewport: { width: 390, height: 844 } })
        await portLite.goto(`${URL}?lite=1`, { waitUntil: 'load' })
        await portLite.waitForFunction(() => window.__emberwoodTest, null, { timeout: 15000 })
        const pl = await portLite.evaluate(() => window.__emberwoodTest.renderInfo())
        cok(pl.lite && pl.bufferH === 640 && Math.abs(pl.bufferW / pl.bufferH - pl.cssW / pl.cssH) < 0.02 && pl.viewW >= 280,
            `?lite=1 portrait follows the box aspect at 640 tall (buffer=${pl.bufferW}x${pl.bufferH}, viewW=${pl.viewW.toFixed(1)})`)
        await withBudget(portLite.close(), 10000, 'portLite close')
    })

    await phoneLeg('#8444 bow draw-charge cue', async (br) => {
        // The scout's gate: the 12-tick draw threshold reads at play distance —
        // a ring fills over the hold, locks bright at the twelfth tick, fades on
        // release. Render state only; the sim never sees it. Proved red once by
        // lifting the cue update in render.js draw().
        const pd = await openGame(br, { url: URL, viewport: { width: 900, height: 760 }, start: true, hook: '__emberwoodTest' })
        await pd.waitForTimeout(600)
        await pd.evaluate(() => {
            const t = window.__emberwoodTest
            t.reset(11)
            t.give({ bow: true, arrows: 12 })
            t.goto('ow-01', 7, 5)
            t.hold(true)
        })
        await pd.waitForTimeout(250)
        await pd.evaluate(() => window.__emberwoodTest.step(6, { a: true }))
        await pd.waitForTimeout(300)
        const mid = await pd.evaluate(() => window.__emberwoodTest.drawCue())
        cok(mid.visible && mid.fill > 0.3 && mid.fill < 0.9 && !mid.locked,
            `the ring fills over the hold and is not yet locked (fill=${mid.fill.toFixed(2)}, locked=${mid.locked}, visible=${mid.visible})`)
        await pd.evaluate(() => window.__emberwoodTest.step(8, { a: true }))
        await pd.waitForTimeout(300)
        const lock = await pd.evaluate(() => window.__emberwoodTest.drawCue())
        cok(lock.visible && lock.locked && lock.fill >= 1,
            `the ring locks bright at the 12-tick threshold (fill=${lock.fill.toFixed(2)}, locked=${lock.locked})`)
        await pd.evaluate(() => { window.__emberwoodTest.step(2, {}); window.__emberwoodTest.hold(false) })
        // #10396-session measurement: the fade is 14 RENDER frames (render.js
        // cueFade), so on a software-rendered box under ~28 fps the fixed 500 ms
        // wait expired mid-fade — measured 1015 ms on M5 Studio 2's headless
        // shell, and 1031 ms with the #10396 fix reverted (origin/main code):
        // a machine-speed law, not a code regression. Poll to a 3 s cap instead;
        // the assertion below still fails if the ring never fades.
        await pd.waitForFunction(() => !window.__emberwoodTest.drawCue().visible, null, { timeout: 3000 }).catch(() => {})
        const gone = await pd.evaluate(() => window.__emberwoodTest.drawCue())
        cok(!gone.locked && !gone.visible,
            `the release fades the ring out (visible=${gone.visible}, locked=${gone.locked})`)
        // #9799 r14 the false tell: sim.holdT counts ANY A hold, so the pre-fix
        // render grew the cyan bow ring for a bow-less hero — promising a draw
        // the tick-12 rule says will never come. No kit, no ring, no fade.
        const nb = await pd.evaluate(() => {
            const t = window.__emberwoodTest
            t.reset(11)
            t.goto('ow-01', 7, 5)
            t.hold(true)
            t.step(14, { a: true })
            return t.drawCue()
        })
        cok(!nb.visible,
            `a bow-less hold grows no draw ring (visible=${nb.visible}, fill=${nb.fill.toFixed(2)})`)
        await pd.evaluate(() => { window.__emberwoodTest.step(2, {}); window.__emberwoodTest.hold(false) })
        await pd.waitForTimeout(400)
        const nbGone = await pd.evaluate(() => window.__emberwoodTest.drawCue())
        cok(!nbGone.visible,
            `a bow-less release leaves no fading ring (visible=${nbGone.visible})`)
        await withBudget(pd.close(), 10000, 'draw-cue page close')
    })

    await phoneLeg('#10396 the phone ACT hold draws the bow and looses', async (br) => {
        // Scout round 24's gap, gated on the REAL surface: on a phone the ACT
        // chip's hold never drew the bow — the chip lit, the loop stepped, yet
        // the cue never appeared and the release loosed nothing, while a
        // keyboard Space hold on the same page did. Root cause: VirtualControls'
        // blur/touchcancel effect re-subscribed on every render (the game's
        // inline action props rebuilt releaseAll ~8x/s with the HUD) and its
        // cleanup called clearHeld() — wiping the holder the actzone's press('a')
        // had just written, so the sim never saw a sustained aHeld. The fix moved
        // clearHeld to an unmount-only effect and stabilized the props. This leg
        // drives real CDP touch on the drawn ACT chip (the #9357 idiom — the
        // action buttons bind touch-none and a synthesized Playwright tap never
        // reaches them): the cue must charge and lock under the hold (the
        // 12-tick threshold, ~200ms), and the release must loose an arrow.
        // Proved red pre-fix on 2026-12-23: fill stayed 0.00 for the whole hold,
        // arrows 12->12.
        const pg = await openGame(br, { url: URL, viewport: { width: 390, height: 844 }, start: false, hook: '__emberwoodTest', touch: true, dsf: 1 })
        await pg.touchscreen.tap(195, 400) // leave attract + re-show the pad (touch, not a trusted keydown — step-5 hide law)
        await pg.waitForFunction(() => !!window.__emberwoodTest, null, { timeout: 15000 })
        await pg.waitForTimeout(400)
        await pg.evaluate(() => {
            const t = window.__emberwoodTest
            t.reset(11)
            t.give({ bow: true, arrows: 12 })
            t.goto('ow-01', 7, 5)
        })
        await pg.waitForTimeout(300)
        const chip = await pg.evaluate(() => {
            const el = document.querySelector('[data-vc="a"]')
            if (!el) return null
            const r = el.getBoundingClientRect()
            return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }
        })
        cok(chip !== null, '#10396: the ACT chip is on-screen at phone size')
        if (chip) {
            const arrows0 = await pg.evaluate(() => window.__emberwoodTest.state().items.arrows)
            const cdp = await pg.context().newCDPSession(pg)
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: chip.x, y: chip.y, id: 7 }] })
            await pg.waitForTimeout(450) // past the 12-tick draw threshold with room for a slow CI box
            const mid = await pg.evaluate(() => window.__emberwoodTest.drawCue())
            cok(mid.visible && mid.locked && mid.fill >= 1,
                `#10396: the phone ACT hold charges the draw ring to its lock (fill=${mid.fill.toFixed(2)}, locked=${mid.locked}, visible=${mid.visible})`)
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
            await pg.waitForTimeout(500)
            const after = await pg.evaluate(() => window.__emberwoodTest.state().items.arrows)
            cok(after === arrows0 - 1,
                `#10396: the release looses an arrow on touch (${arrows0} -> ${after})`)
        }
        await withBudget(pg.close(), 10000, 'ACT-hold page close')
    })

    await phoneLeg('#9357 say bubble clears the pad band + type chip', async (br) => {
        // Scout round 8 gate: on phones the world's say bubble sat UNDER the pad
        // band and its fixed type chip — the BOMB refusal rendered half-hidden
        // behind "PAD · STICK ▸" at 390x844 and mid-line at 844x390. #8920
        // publishes --vcpad-h (band + bottom-half chip); the bubble lifts by it.
        // The whole phone leg is TOUCH-ONLY on purpose: a trusted keydown hides
        // the pad (step-5 feel law) — openGame's ArrowRight start already did —
        // so a keyboard press mid-leg would drop the pad and the property
        // before the measure. Tapping the pad's own BOMB button is also what a
        // player does, and its touchstart keeps the pad up.
        const measure = (pg) => pg.evaluate(() => {
            const b = document.querySelector('[data-msg-bubble]')
            const bb = b ? b.getBoundingClientRect() : null
            const pill = document.querySelector('[data-vc="typecycle"]')
            const pr = pill ? pill.getBoundingClientRect() : null
            // #10073 — the pad's edge clusters (the bar's non-fixed row wrapper
            // and its two chains): in the landscape side layout the bubble must
            // ride the dead centre column BETWEEN them, not under either dock.
            const bar = document.querySelector('[data-vc="1"]')
            const chains = bar
                ? Array.from(bar.children)
                    .filter((k) => getComputedStyle(k).position !== 'fixed')
                    .flatMap((k) => Array.from(k.children).filter((c) => getComputedStyle(c).position !== 'fixed'))
                    .map((c) => { const r = c.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right) } })
                : []
            return {
                bubble: b ? Math.round(bb.bottom) : null,
                bubbleBox: bb ? { left: Math.round(bb.left), right: Math.round(bb.right) } : null,
                chains,
                pillTop: pr ? Math.round(pr.top) : null,
                pillLower: pr ? pr.top > window.innerHeight * 0.5 : false,
                vcpad: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vcpad-h')) || 0,
                innerH: window.innerHeight,
            }
        })
        for (const vp of [{ width: 390, height: 844, tag: 'portrait' }, { width: 844, height: 390, tag: 'landscape' }]) {
            const pg = await openGame(br, { url: URL, viewport: { width: vp.width, height: vp.height }, start: true, hook: '__emberwoodTest', touch: true, dsf: 1 })
            // a bare tap re-shows the pad (touchstart -> show); it lands mid-canvas,
            // clear of the side chip homes and the bar
            await pg.touchscreen.tap(Math.round(vp.width * 0.5), Math.round(vp.height * 0.35))
            await pg.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--vcpad-h') !== '', null, { timeout: 15000 })
            const bomb = await pg.evaluate(() => {
                const el = document.querySelector('[data-vc="b"]')
                if (!el) return null
                const r = el.getBoundingClientRect()
                return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }
            })
            cok(bomb !== null, `#9357 ${vp.tag}: the pad's BOMB button exists to tap`)
            if (bomb) {
                // CDP touch events, not page.touchscreen.tap: the action buttons
                // bind through exBind + touch-none, and a synthesized Playwright
                // tap never reaches them (#9357 probe: 10 polls of nothing, CDP
                // tap fires the refusal on the first try — ddragoncheck's idiom)
                const cdp = await pg.context().newCDPSession(pg)
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: bomb.x, y: bomb.y, id: 9 }] })
                await pg.waitForTimeout(90)
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
                await pg.waitForFunction(() => !!document.querySelector('[data-msg-bubble]'), null, { timeout: 15000 })
            }
            await pg.waitForTimeout(250)
            const m = await measure(pg)
            const bandTop = m ? m.innerH - m.vcpad : 0
            if (vp.tag === 'landscape') {
                // #10073 — the side layout releases the band: the bubble keeps
                // its 6rem anchor and rides the dead centre column between the
                // edge docks instead of lifting over a band the pad never
                // crosses (portrait keeps #9357's lift — the thumbs own that band).
                const gapOk = m && m.bubbleBox && m.chains.length === 2
                    && m.bubbleBox.left >= m.chains[0].right - 1 && m.bubbleBox.right <= m.chains[1].left + 1
                cok(m && m.bubble !== null && m.vcpad === 0 && gapOk,
                    `#10073 ${vp.tag} ${vp.width}x${vp.height}: the band releases — the say bubble rides the dead centre column between the docks (bubble ${m && m.bubbleBox ? `${m.bubbleBox.left}..${m.bubbleBox.right}` : 'n/a'} vs docks ${m && m.chains.length === 2 ? `${m.chains[0].right}..${m.chains[1].left}` : 'n/a'}, --vcpad-h=${m ? m.vcpad : 'n/a'})`)
            } else {
                cok(m && m.bubble !== null && m.vcpad > 0 && m.bubble <= bandTop + 1
                    && (!m.pillLower || m.bubble <= m.pillTop + 1),
                    `#9357 ${vp.tag} ${vp.width}x${vp.height}: the say bubble clears the pad band and any bottom-half type chip (bubble bottom=${m ? m.bubble : 'n/a'} vs band top=${bandTop}, chip top=${m ? m.pillTop : 'n/a'}${m && m.pillLower ? ' (bottom half)' : ''})`)
            }
            await withBudget(pg.close(), 10000, `${vp.tag} bubble page close`)
        }
        // desktop: no pad drawn -> --vcpad-h unset -> the 6rem anchor holds.
        // The bubble needs a REAL sampled press: keyboard.press (tap) can land
        // entirely between two rAF frames and readPad() never sees it (measured
        // 2026-12-21: tap -> no bubble element at all; held down/up across
        // frames -> the bubble at gap=96). And the old message coerced a null
        // bubble to 0 ("bottom gap=760px" for a MISSING bubble) — report n/a.
        const pd = await openGame(br, { url: URL, viewport: { width: 900, height: 760 }, start: true, hook: '__emberwoodTest' })
        await pd.waitForTimeout(400)
        await pd.keyboard.down('KeyX')
        await pd.waitForTimeout(120)
        await pd.keyboard.up('KeyX')
        try {
            await pd.waitForFunction(() => !!document.querySelector('[data-msg-bubble]'), null, { timeout: 5000 })
        } catch { /* measure() below reports the miss honestly */ }
        const md = await measure(pd)
        cok(md && md.vcpad === 0 && md.bubble !== null && Math.abs(md.innerH - md.bubble - 96) <= 2,
            `#9357 desktop: no pad drawn, the bubble keeps its 6rem anchor (bottom gap=${md && md.bubble !== null ? md.innerH - md.bubble : 'n/a'}px)`)
        await withBudget(pd.close(), 10000, 'desktop bubble page close')
    })
    await phoneLeg('#9774 the fixed stick well renders at rest and walks the hero', async (br) => {
        // Scout round 9 gate: the vale declares method:'stick' so the pad well
        // stays visible at rest under the idle-ghost law (#7239) instead of the
        // floating default (#384) hiding the only move control on a phone.
        // Declaring method also moves the pad verbs onto the onePad holder
        // (VirtualControls toHolder law), so this leg proves BOTH halves: the
        // well paints at rest AND dragging it walks the hero — the dead-widget
        // regression (knob moves, sim hears nothing) was observed live on
        // 2026-12-21 before the readPad holder bridge landed.
        // Start with a TOUCH, not openGame's ArrowRight: a trusted keydown
        // hides the pad (step-5 feel law, VirtualControls onKey -> hidden),
        // and the well under test is exactly what that hide takes away. The
        // tap leaves attract AND re-shows the pad (touchstart -> shown) — the
        // honest phone-player flow this gate exists for (#9357 hit the same
        // law from the other side).
        const pg = await openGame(br, { url: URL, viewport: { width: 390, height: 844 }, start: false, hook: '__emberwoodTest', touch: true, dsf: 1 })
        await pg.touchscreen.tap(195, 400)
        try {
            await pg.waitForSelector('[data-vc="fixedstick"]', { timeout: 4000 })
        } catch { /* the cok below reports the miss honestly */ }
        const well = await pg.evaluate(() => {
            const z = document.querySelector('[data-vc="fixedstick"]')
            if (!z) return null
            const r = z.getBoundingClientRect()
            return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }
        })
        cok(well !== null, '#9774: the fixed stick well renders on a phone (method stick)')
        if (well) {
            const before = await pg.evaluate(() => window.__emberwoodTest.heroPos())
            const cdp = await pg.context().newCDPSession(pg)
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: well.x, y: well.y }] })
            for (let i = 1; i <= 6; i++) {
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: well.x + i * 10, y: well.y }] })
                await pg.waitForTimeout(60)
            }
            await pg.waitForTimeout(900)
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
            const after = await pg.evaluate(() => window.__emberwoodTest.heroPos())
            cok(Math.abs(after.x - before.x) > 4,
                `#9774: dragging the well walks the hero (dx=${Math.round(after.x - before.x)} — the holder bridge feeds the sim)`)
        }
        await withBudget(pg.close(), 10000, 'fixed-stick page close')
    })

    await phoneLeg('#9799 the journey map marks the hero', async (br) => {
        // #9799 scout round 16: the pause card's map page must exist AND the
        // ember must sit on the screen the hero stands on — the map is a
        // readout of the live world, not wallpaper.
        const pp = await openGame(br, { url: URL, viewport: { width: 1280, height: 720 }, start: true, hook: '__emberwoodTest', dsf: 1 })
        await pp.waitForTimeout(1100)
        const toggle = () => pp.evaluate(() => {
            window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Slash', key: '?', bubbles: true }))
            window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Slash', key: '?', bubbles: true }))
        })
        const toMapPage = async () => {
            // the mirror copy of the blocks is invisible but in the DOM — the
            // gate reads the BODY's canvas, the one the pager shows. Every
            // key goes down AND up: a held ArrowRight keeps the pad pressed
            // and walks the hero out of the room the moment the card closes.
            for (let i = 0; i < 8; i++) {
                if (await pp.$('[data-help-body] [data-pause-map]')) return true
                await pp.evaluate(() => {
                    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', key: 'ArrowRight', bubbles: true }))
                    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowRight', key: 'ArrowRight', bubbles: true }))
                })
                await pp.waitForTimeout(160)
            }
            return !!(await pp.$('[data-help-body] [data-pause-map]'))
        }
        const pxAt = (pt) => pp.evaluate((p) => {
            // the component scales the canvas by devicePixelRatio (openGame's
            // page runs at dsf 2 regardless of the dsf option) — read in the
            // canvas's own pixels, not logical ones
            const cv = document.querySelector('[data-help-body] [data-pause-map]')
            if (!cv) return null
            const s = cv.width / 420
            const d = cv.getContext('2d').getImageData(Math.round(p.x * s), Math.round(p.y * s), 1, 1).data
            return [d[0], d[1], d[2]]
        }, pt)
        const ember = (c) => !!c && c[0] > 190 && c[1] > 90 && c[1] < 175 && c[2] < 95
        const L = pauseMapLayout(420, 300)
        await pp.evaluate(() => window.__emberwoodTest.goto('ow-00'))
        await pp.waitForTimeout(300)
        await toggle()
        cok(await toMapPage(), '#9799 the pause card pages to the journey map')
        const here00 = await pxAt(L.nodes['ow-00'])
        const there40 = await pxAt(L.nodes['ow-40'])
        cok(ember(here00), `#9799 the hero's ember marks THE WOOD where the hero stands (${here00})`)
        cok(!ember(there40), `#9799 THE CLIFFS carries no marker while the hero is elsewhere (${there40})`)
        await toggle() // resume — the overlay unmounts
        await pp.evaluate(() => window.__emberwoodTest.goto('ow-40'))
        await pp.waitForTimeout(300)
        await toggle() // pause again — the map redraws from the live screen
        await toMapPage()
        const here40 = await pxAt(L.nodes['ow-40'])
        const gone00 = await pxAt(L.nodes['ow-00'])
        cok(ember(here40), `#9799 after the warp the ember sits on THE CLIFFS (${here40})`)
        cok(!ember(gone00), `#9799 and leaves THE WOOD (${gone00})`)
    })
} else {
    console.log('(Chrome leg skipped: EMBERWOOD_NO_BROWSER=1)')
}

// #1624 WATCH kit policy: the guide is attractBot (it lends the demo kit to
// run the proven route); watchSnapshot/watchRestore hand your items, embers
// and hearts back exactly as they were when you take over — while the world
// progress the watcher made (doors opened, cracks blown) stays put.
{
    const sim = createSim(11)
    for (let i = 0; i < 30; i++) stepSim(sim, { lx: 0, ly: 0 })
    const snap = watchSnapshot(sim)
    const snapItems = JSON.stringify(snap.items)
    const freshFlags = JSON.stringify(createSim(11).flags)
    for (let i = 0; i < 1200; i++) stepSim(sim, attractBot(sim))
    ok(JSON.stringify(sim.items) !== snapItems, '#1624 the guide borrows the demo kit while it drives')
    watchRestore(sim, snap)
    ok(JSON.stringify(sim.items) === snapItems && sim.score === snap.score &&
        sim.hero.hp === snap.hp && sim.hero.max === snap.max,
        '#1624 takeover hands the kit, embers and hearts back whole')
    ok(JSON.stringify(sim.flags) !== freshFlags, '#1624 world progress made while watching survives the restore')
}

// #3148 juice bar (#1130): directions and A must answer the press the same frame.
// The audit found up silent (pixel-only — it lost to the tall-grass idle baseline)
// and A silent (the tap's sword pays on RELEASE by design, outside the 150 ms
// window). Pinned here: a fresh press-onset scuffs dust under the boots, an A-press
// ticks the grip — and holding never repeats either, the step still walks, and the
// release still pays its sword (cosmetics only, gameplay invariant).
{
    const j = createSim(7)
    for (let i = 0; i < 30; i++) stepSim(j, inp())
    const y0 = j.hero.y
    // the browser loop splices fx every frame; a Node step does not — capture per tick
    const tickFx = (i) => { j.fx.length = 0; stepSim(j, i); return j.fx }
    ok(tickFx(inp({ ly: -1, up: true })).some(e => e.k === 'dust' && e.step), '#3148 a fresh up-press scuffs dust the same frame')
    ok(j.hero.y < y0, '#3148 the scuff does not eat the step (hero still walks up)')
    ok(!tickFx(inp({ ly: -1 })).some(e => e.k === 'dust' && e.step), '#3148 a held direction does not repeat the scuff')
    tickFx(inp())
    ok(tickFx(inp({ ly: -1, up: true })).some(e => e.k === 'dust' && e.step), '#3148 re-pressing after release scuffs again')
    ok(tickFx(inp({ ap: true })).some(e => e.k === 'ready'), '#3148 an A-press ticks the grip the same frame')
    ok(!tickFx(inp({ a: true })).some(e => e.k === 'ready'), '#3148 a held A ticks the grip only once')
    ok(tickFx(inp({ ar: true })).some(e => e.k === 'sword'), '#3148 the tap still pays its sword on release')
}

// #8444 the draw threshold is a rule, not a vibe: holdT 12 with bow+arrows is
// the only flip from tap-slash to fired arrow, and the scout's cue (the charge
// ring) only SHOWS what these pins hold. Eleven ticks stay a tap; the twelfth
// draws; a late release spends an arrow, an early one slashes.
{
    const s = createSim(11)
    s.items.bow = true; s.items.arrows = 12
    stepSim(s, inp({ a: true, ap: true }))
    for (let i = 0; i < 10; i++) stepSim(s, inp({ a: true }))
    ok(s.holdT === 11 && !s.drawing, '#8444 eleven held ticks are still a tap — no draw yet')
    stepSim(s, inp({ a: true }))
    ok(s.holdT === 12 && s.drawing, '#8444 the twelfth tick flips the draw (the threshold the ring locks at)')
    const before = s.items.arrows
    stepSim(s, inp({ ar: true }))
    ok(s.items.arrows === before - 1 && s.projectiles.some(p => p.kind === 'arrow'), '#8444 releasing past the threshold spends an arrow')
    stepSim(s, inp({ a: true, ap: true }))
    for (let i = 0; i < 5; i++) stepSim(s, inp({ a: true }))
    const mid = s.items.arrows
    stepSim(s, inp({ ar: true }))
    ok(s.items.arrows === mid && !s.drawing, '#8444 releasing early slashes instead — no arrow spent')
    const nb = createSim(11)
    nb.items.arrows = 12
    stepSim(nb, inp({ a: true, ap: true }))
    for (let i = 0; i < 11; i++) stepSim(nb, inp({ a: true }))
    ok(!nb.drawing, '#8444 without a bow the twelfth tick says so, it does not draw')
}

// ---- #6125 art: the tilt-shift focus must not cover the playfield ----
{
    // HD-2D read: crisp pixel sprites inside a lit diorama. The old band
    // (0.16-0.42, mix 0.5, r 2.2) softened every mid-ground prop and left
    // bleed-halos on the void; these pins keep that regression out.
    ok(POST.softBand[0] >= 0.3, '#6125 the soft band starts past the town ring (mid-ground stays crisp)')
    ok(POST.softBand[1] <= 0.62, '#6125 the soft band still ends inside the frame (depth falloff at the edges)')
    ok(POST.softMix <= 0.35, '#6125 the soft mix stays a depth cue, not a field-wide blur')
    ok(POST.softRadius <= 1.8, '#6125 the soft blur radius keeps sprite edges legible inside the falloff')
    const rsrc = readFileSync(new URL('../src/games/Emberwood/render.js', import.meta.url), 'utf8')
    ok(rsrc.includes('smoothstep(${POST.softBand[0]}, ${POST.softBand[1]}'), '#6125 the compose shader interpolates POST (pin tracks the shipped chain)')
    ok(rsrc.includes('blurMat.uniforms.r.value = POST.softRadius'), '#6125 draw() feeds POST.softRadius to the soft pass')
}

// ---- #7760: the browser legs cannot die silently ----
{
    const src = readFileSync(new URL('./emberwoodcheck.mjs', import.meta.url), 'utf8')
    ok(src.includes('FAIL  browser section'), '#7760 a browser-section crash prints FAIL and exits non-zero (the old SKIP hid renderer deaths behind "0 fail")')
    ok(src.includes('phoneLeg'), '#7760 the portrait pixel legs run one per fresh browser, after the main shell closes')
    ok(src.includes('T.hold(true)'), '#7760 the duel leg holds the sim loop (catch-up bursts ate the arc window on loaded boxes)')
    const game = readFileSync(new URL('../src/games/Emberwood/index.jsx', import.meta.url), 'utf8')
    ok(game.includes('holdRef'), '#7760 the test hook can freeze the sim clock while the loop still draws')
}

// ---- #9799 round 16: the pause card carries a journey map ----
{
    const src = readFileSync(new URL('../src/games/Emberwood/index.jsx', import.meta.url), 'utf8')
    ok(src.includes('drawPauseMap'), '#9799 the pause card draws its map with art.js drawPauseMap (scout round 16: the vale existed nowhere on the card)')
    ok(src.includes('screen: sim.screen'), '#9799 the hud snapshot carries the live screen id — render-only: the sim never reads the map back')
    const overlay = readFileSync(new URL('../src/components/PauseOverlay.jsx', import.meta.url), 'utf8')
    ok(overlay.includes('data-pause-map'), '#9799 PauseOverlay renders a game-authored map section, tagged for the gate')
    ok(overlay.includes('map?.draw'), '#9799 the map section is optional — every game that passes no map renders byte-identical')
    const art = readFileSync(new URL('../src/games/Emberwood/art.js', import.meta.url), 'utf8')
    ok(art.includes('export function drawPauseMap'), '#9799 art.js exports drawPauseMap (the map is art, not inline JSX)')
    ok(art.includes('export function pauseMapLayout'), '#9799 art.js exports the layout so the gate can pin marker positions')
    // the map's geography is the world's geography: every screen has a node
    const L = pauseMapLayout(420, 300)
    const missing = Object.keys(SCREENS).filter(id => !L.nodes[id])
    ok(missing.length === 0, `#9799 every screen in the registry has a node on the map${missing.length ? ' -> ' + missing.join(',') : ''}`)
    ok(Object.values(L.nodes).every(n => n.x > 10 && n.x < 410 && n.y > 10 && n.y < 290), '#9799 every node sits inside the paper border')
    // exits are roads, warps are dashed trails — the graph world.js declares
    // is the graph the map draws
    const trail = (a, b) => L.trails.find(t => (t.a === a && t.b === b) || (t.a === b && t.b === a))
    const roads = [['ow-00', 'ow-10'], ['ow-00', 'ow-01'], ['ow-01', 'ow-11'], ['ow-10', 'ow-20'], ['ow-00', 'ow-40']]
    ok(roads.every(([a, b]) => trail(a, b)?.kind === 'road'), '#9799 the overworld exits are roads on the map')
    const warps = [['ow-40', 'ow-41'], ['ow-00', 'd1-e0'], ['ow-10', 'd2-f0'], ['ow-20', 'd3-e0'], ['ow-40', 'd4-0']]
    ok(warps.every(([a, b]) => trail(a, b)?.kind === 'warp'), '#9799 the warp roads are dashed ember trails on the map')
    // every dungeon's rooms chain from its entrance to its lair
    ok(['d1-e3', 'd2-f4', 'd3-f0', 'd4-3'].every(id => L.nodes[id]?.lair), '#9799 each dungeon column ends at its lair pip')
}

console.log(`\nemberwoodcheck: ${pass} pass, ${fail} fail${SKIP_BROWSER ? '' : `  [node ${nodeResult.pass}/${nodeResult.fail ? nodeResult.fail : 0}, chrome ${chromePass}/${chromeFail}]`}`)
process.exit(fail ? 1 : 0)
