// smashcheck — SMASH TV in plain Node, no browser.
//   geometry  : exits sit on free border cells; start, spawns and crates are
//               off-wall and reachable from the start; bonus rooms carry civs.
//   rules     : exits sealed until the room dies, open after and walk-through
//               advances; ONE HIT KILLS (bullet, contact, grenade) and lives run
//               out into game over; spawn-invulnerability is the only mercy;
//               crates shatter in 2 hits and drop their gun; touching it swaps;
//               LASER burns POWER and refuses when broke; FIREBOMB costs 34,
//               kills every non-boss enemy and pays them; the bonus timer opens
//               the exits; killing THE ANNOUNCER wins.
//   ledger    : final score == sum of scored events, pilot replay included.
//   pilot     : all 9 seeds 0-8 win the nine-room show UNshielded since #2491
//               (the arcade gives no spawn invulnerability) — the wide boards,
//               the DIRECTED stall-break and the #2491 doctrine (lane-sound
//               duel, spawn-lean parking, open-door landing, dry-tank reload)
//               carry every seed. Deathless on seeds 7 and 8, pinned below.
//   slack     : seeds 0-2 still win with one fewer crate per room and zero
//               energy cells.
//   varisize (#1973, #2007, #2024): every room of the show — THE ANNOUNCER's
//               finale included — boards 24 cells (wider than the screen) with
//               mirrored architecture and a middle-column spawn; the host opens
//               centre-stage and is ALWAYS on camera: his screen position never
//               breaks the frame at any tick; the right door rides the far
//               border; the hero and his shots cross the old screen line and
//               the far door takes the show onward; the renderer carries the
//               camera.
//   determinism : same seed twice -> identical digest.
//   pose (#1945): the over-the-shoulder carriage — mounts behind the body plane
//               on the shoulder line, muzzles past centre in all eight aims,
//               per-weapon silhouette, recoil that snaps, decays and never
//               phantom-kicks; chrome pauldrons in every seat palette; #1950
//               gun language at phone scale — shell shake on the heavies, hot
//               barrel on report, mount glint on swap, a 2px diagonal spread
//               floor off the head column, pauldrons riding the gait.
//   co-op (#496): two seats one arena — per-seat banks (kills pay the
//               shooter), ONE shared POWER meter, either hero opens the exit,
//               game over only when both seats burn their last life, the co-op
//               autopilot (partner pads only) clears the show, and the whole 2P
//               run replays from seed + per-player pad streams hash-for-hash;
//               the aim stick rides THE one pad (ax/ay + digital fold).
//   specials (#2032): HEAT-SEEKER and FLAMER complete the ladder — the table,
//               bonus-room-only drops, bounded-turn missile guidance with blast
//               and fizzle, the flamer's three-pellet fan and ~45 px reach cap,
//               and the seat-law that keeps the autopilot out of the fire.
//   polish (#1978): the uniform pan (≤1 px/frame, snap past CAM_SNAP), the
//               cross-screen door confirm distance and voice, off-screen marker
//               side-mapping in the game's own colours, and the combo pop's
//               clear band below the border door row.
//   walk-home (#2011): the cleared-room stroll to a far door is never dead air —
//               the murmur bed swells toward the exit with distance (silent
//               inside FAR_EXIT_PX where the clank confirm owns it) and the
//               camera settles ≤CAM_LEAD px toward the open door; the pilot
//               replay is untouched (no rng, no state).
// `-- --mutate` re-plants fixed bugs in child processes; each MUST die.

import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

let fails = 0, passes = 0
const ok = (cond, name, detail = '') => {
    if (cond) { passes++; console.log(`  ok   ${name}`) }
    else { fails++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`) }
}

const { GW, GW_BIG, BIG_ROOMS, GH, CW, CELL, HUD_H, CH, EXITS, exitsOf, TOTAL_ROOMS, genRoom, START, startColOf, roomGw, isBonus, ENEMIES, TRAIN_GAP, TRAIN_ROOMS, SNAKE_SURFACE, SNAKE_UNDER_MAX, SNAKE_RISE_R, SNAKE_TELEGRAPH, SNAKE_ROOMS, TANK_ROOMS, WEAPONS, PRIZE_PTS, PRIZE_MIX, POWER_PTS, POWER_MIX, FAST_FEET_TICKS, SHIELD_TICKS, BLADE_N, BLADE_HITS, BLADE_R, BLADE_CUT_R, BLADE_SPIN } = await import('../src/games/SmashTV/levels.js')
const { wallCell, NEON_TOP, CHROME, borderRivet } = await import('../src/games/SmashTV/walls.js')
const { playerFrame, GUN, LAYERS, PLAYER_FRAMES, CARRIAGE, POSE, STOCK, SPREAD_FLOOR, gunPose } = await import('../src/games/SmashTV/sprite.js')
const { ENEMY_FRAMES, TELEGRAPH, CHARGERS, CHARGE, OUTLINE, enemyFrame, bossMouth, BOSS_MOUTH_FLAP, ADD_TELEGRAPH, BOSS_DEATH_T } = await import('../src/games/SmashTV/enemies.js')
const { muzzleFlash, casingCol, killShake, KILL_SHAKE, SHUTTER_TICKS, shutterPhase, roomScore, recoilKick, RECOIL_TICKS, RECOIL_PX, SHELL_KICK, shellKick, barrelHot, HOT_FLOOR, GLINT_TICKS, glintPhase, goreSet, GORE_TICKS, GORE_GRAV, STAIN_TICKS, stainRadius, shardSet, SHARD_TICKS, SHARD_GRAV, LENS_COL, GORE_COLS, SHARD_COLS, scorchSet, SCORCH_TICKS, scorchSize, camPan, CAM_PAN, CAM_SNAP, FAR_EXIT_PX, farExitPx, SHUTTER_CONFIRM, MARK, markSide, edgeMarks, MARK_CAP, CAM_LEAD, walkHype, camLead, SPAWN_CUE, edgeRow, LAND_FLASH_TICKS, landFlashPhase, THREAT_MARK_TICKS, threatMarkPhase, entryRingPhase, entryRingR, entryScale, ZOOM_HOLD, ZOOM_SETTLE, ENTRY_ZOOM } = await import('../src/games/SmashTV/juice.js')
const { PLAYER_PAL, PAULDRON_BOB, CHAS, KEY } = await import('../src/games/SmashTV/art.js')
const { FIRE, fireTimbre, BONUS_JINGLE, MURMUR, MURMUR_SWELL, MURMUR_HYPE_FREQ, MURMUR_TICKS, WHOOSH, ALERT, ALERT_RADIUS, ALERT_CD, POWER_PING } = await import('../src/games/SmashTV/audio.js')
const { BAR, PIP, POWER_LABEL, labelClearsBar, pipFits, bombReady, RACK_FLASH, hiRoll, respawnState, RESPAWN_BLINK_SHIFT, powerLow, LOW_SHIFT, LOW_LABEL_SHIFT } = await import('../src/games/SmashTV/hud.js')
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) }

async function fresh() {
    const sim = await import(`../src/games/SmashTV/sim.js?c=${Date.now()}`)
    const planner = await import(`../src/games/SmashTV/planner.js?c=${Date.now()}`)
    return { ...sim, plan: planner.plan, planCoop: planner.planCoop, padToInp: planner.padToInp, inpToPad: planner.inpToPad, decidePad: planner.decidePad, decide: planner.decide }
}
const S = await fresh()
const { makeGame, step, stateHash, CFG, comboColor, flickerPhase, COMBO_COLORS, MISSILE_TURN, MISSILE_LIFE, MISSILE_BLAST, FLAME_LIFE, FLAME_FAN, FLAME_SLOW, respawnBeat, trainSegs } = S
const cx = (c) => c * 16 + 8
const cy = (r) => 24 + r * 16 + 8

// ---------------------------------------------------------------- geometry ----
console.log('geometry')
for (let idx = 0; idx < TOTAL_ROOMS; idx++) {
    const room = genRoom(0, idx)
    const gw = room.gw
    const bad = room.walls.filter(([c, r]) => c < 1 || r < 1 || c >= gw - 1 || r >= GH - 1)
    ok(bad.length === 0, `room ${idx + 1}: patterns stay off the border`)
    const blocked = new Set(room.walls.map(([c, r]) => `${c},${r}`))
    const exits = exitsOf(gw)
    for (const e of exits) ok(!blocked.has(`${e.c},${e.r}`), `room ${idx + 1}: exit ${e.side} is free`)
    const seen = new Set()
    const q = [[START.r, startColOf(gw)]]
    while (q.length) {
        const [r, c] = q.pop()
        const k = `${c},${r}`
        if (seen.has(k) || blocked.has(k) || c < 0 || r < 0 || c >= gw || r >= GH) continue
        seen.add(k)
        q.push([r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1])
    }
    for (const s of room.spawns) ok(seen.has(`${s.c},${s.r}`), `room ${idx + 1}: ${s.kind} reachable`)
    for (const k of room.crates) ok(seen.has(`${k.c},${k.r}`), `room ${idx + 1}: crate reachable`)
    for (const e of exits) ok(seen.has(`${e.c},${e.r}`), `room ${idx + 1}: exit ${e.side} walkable`)
    if (isBonus(idx)) ok(room.civilians > 0 && room.bonusTime > 0, `room ${idx + 1}: bonus room has contestants and a clock`)
}

// ------------------------------------------------------------------- walls ----
console.log('walls')
{
    const a = wallCell(0, 0, NEON_TOP[0])
    const b = wallCell(1, 0, NEON_TOP[0])
    ok(a.base !== b.base, 'interior cells are two-tone (neighbours differ)', `${a.base} vs ${b.base}`)
    ok(wallCell(0, 0, NEON_TOP[0]).base !== wallCell(0, 1, NEON_TOP[0]).base, 'the checkerboard alternates both ways')
    ok(a.neon === NEON_TOP[0], 'each cell carries its room neon top edge')
    ok(lum(a.mortar) < lum(a.base) && lum(a.mortar) < lum(b.base), 'mortar seams sit darker than both chrome tones', `mortar ${a.mortar}`)
    ok(lum(NEON_TOP[0]) > lum(CHROME.baseA), 'the neon top edge reads brighter than the chrome', NEON_TOP[0])
    ok(NEON_TOP.length === TOTAL_ROOMS, 'one neon top edge per arena', `${NEON_TOP.length} vs ${TOTAL_ROOMS}`)
    ok(new Set(NEON_TOP).size >= 5, 'the arenas are tinted differently', `${new Set(NEON_TOP).size} distinct`)
    ok(lum(borderRivet.hi) > lum(borderRivet.body), 'border rivets catch a highlight', `${borderRivet.body} -> ${borderRivet.hi}`)
    ok(lum(a.rivetHi) > lum(a.rivet), 'cell rivets catch a highlight')
}

// ----------------------------------------------------------------- player ----
console.log('player')
{
    const frames = [0, 6, 12, 18].map((w) => playerFrame(w, true))
    ok(new Set(frames).size === PLAYER_FRAMES && PLAYER_FRAMES === 4, 'the run cycle runs four distinct frames', frames.join(','))
    ok(playerFrame(24, true) === playerFrame(0, true), 'the cycle wraps, not stairs')
    ok(playerFrame(999, false) === 0, 'a resting contestant holds the neutral frame')
    ok(GUN.twin.off.length === 2 && GUN.twin.off[0] < 0 && GUN.twin.off[0] === -GUN.twin.off[1], 'twin is two barrels flanking the aim line', JSON.stringify(GUN.twin.off))
    ok(['gun', 'spread', 'laser'].every((w) => GUN[w].off.length === 1), 'the other weapons carry a single barrel')
    const sig = Object.values(GUN).map((g) => `${g.off.length}|${g.len}|${g.w}`)
    ok(new Set(sig).size === Object.keys(GUN).length && Object.keys(GUN).length === 6, 'every weapon reads as its own silhouette', sig.join(' '))
    ok(Object.values(GUN).every((g) => g.flash > g.len), 'the muzzle flash blooms beyond the muzzle')
    ok(new Set(Object.values(GUN).map((g) => g.tip)).size === 6, 'each weapon has its own muzzle colour')
    ok(LAYERS.indexOf('feet') < LAYERS.indexOf('gun') && LAYERS.indexOf('body') < LAYERS.indexOf('gun'), 'feet and body render under the gun layer', LAYERS.join('>'))
}

// ------------------------------------------------------------------- pose ----
// the over-the-shoulder carriage (#1945): every gun mounts behind the body
// plane on the shoulder line, projects its muzzle past centre, keeps its own
// silhouette in all eight aims, and recoils with a kick that dies out cleanly.
console.log('pose')
{
    const AIM = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]]
        .map(([x, y]) => { const L = Math.hypot(x, y); return [x / L, y / L] })
    ok(CARRIAGE.back >= POSE.mountBack && CARRIAGE.rise >= 2, 'the carriage mounts behind the plane, on the shoulder line', JSON.stringify(CARRIAGE))
    for (const w of Object.keys(GUN)) {
        for (const [ax, ay] of AIM) {
            const bars = gunPose(w, [ax, ay], 0, 100, 100)
            // the shoulder anchor: where the cabinet camera plants the carriage.
            // the rise is the height cue; behind-ness and reach measure against it.
            const anch = { x: 100, y: 100 - CARRIAGE.rise }
            const along = (pt) => (pt.x - anch.x) * ax + (pt.y - anch.y) * ay
            ok(bars.length === GUN[w].off.length, `${w} carries ${GUN[w].off.length} barrel(s) aimed ${ax},${ay}`)
            for (const b of bars) {
                ok(along(b.base) <= -POSE.mountBack + 1e-9, `${w}: mount sits behind the shoulder plane (${along(b.base).toFixed(1)})`)
                ok(along(b.muz) >= POSE.muzzlePast, `${w}: muzzle projects past the shoulder (${along(b.muz).toFixed(1)})`)
                ok(along(b.stock) < along(b.base), `${w}: stock trails the mount`)
                ok(along(b.flash) > along(b.muz), `${w}: flash blooms past the muzzle`)
            }
        }
        const sig = GUN[w]
        ok(sig.flash > sig.len, `${w}: flash spec is past the muzzle`)
        ok(sig.stock > 0, `${w}: carriage has a stock`)
    }
    {
        const bars = gunPose('twin', [0, -1])
        const perp = (pt) => -pt.x * -1 + pt.y * 0
        ok(bars.length === 2 && Math.abs(perp(bars[0].base) - perp(bars[1].base) - (GUN.twin.off[0] - GUN.twin.off[1])) < 1e-9, 'twin keeps its shoulder spread — one gun over each shoulder')
        ok(gunPose('gun', [1, 0])[0].perp > 0, 'the machine gun rides the right shoulder')
    }
    ok(recoilKick(0) === RECOIL_PX && recoilKick(RECOIL_TICKS) === 0, 'recoil snaps on report and dies out', `${recoilKick(0)}->${recoilKick(RECOIL_TICKS)}`)
    ok(Array.from({ length: RECOIL_TICKS }, (_, s) => recoilKick(s) >= recoilKick(s + 1)).every(Boolean), 'recoil decays monotonically')
    ok(RECOIL_TICKS <= Math.min(...Object.values(WEAPONS).map((w) => w.interval)), 'the kick is gone before the tightest fire interval')
    ok(recoilKick(Math.min(...Object.values(WEAPONS).map((w) => w.interval))) === 0, 'an armed but un-fired gun never phantom-kicks')
    for (const w of Object.keys(GUN)) {
        const a = [0, -1]
        const still = gunPose(w, a, 0, 100, 100)[0]
        const kicked = gunPose(w, a, RECOIL_PX, 100, 100)[0]
        const walk = (p, q) => (q.x - p.x) * a[0] + (q.y - p.y) * a[1]
        ok(Math.abs(walk(still.base, kicked.base) + RECOIL_PX) < 1e-9 && Math.abs(walk(still.muz, kicked.muz) + RECOIL_PX) < 1e-9, `${w}: recoil walks the whole carriage back ${RECOIL_PX}px`)
    }
    ok(PLAYER_PAL.every((p) => p.pauld && p.shine && p.pauld !== p.jersey), 'every seat palette caps its shoulders in chrome pauldrons')
    ok(STOCK.col !== GUN.twin.col, 'the stock reads apart from the barrels')

    // #1950 — the gun language at phone scale: shell shake, hot barrel, swap
    // glint, diagonal spread floor, pauldron bob
    ok(shellKick('gun') > 0 && shellKick('laser') > 0, 'the heavy iron shakes the shell where the carriage kick vanishes', JSON.stringify(SHELL_KICK))
    ok(shellKick('twin') === 0, 'the twin is too light and too fast to rattle the cabinet')
    ok(shellKick('spread') > 0 && shellKick('spread') < shellKick('gun'), 'the spread twitches, lighter than the MG')
    ok(Object.values(SHELL_KICK).every((v) => v <= KILL_SHAKE.kill), 'a shell kick never out-jolts an ordinary kill')
    ok(barrelHot(RECOIL_PX) && !barrelHot(HOT_FLOOR - 0.1) && !barrelHot(0), 'the barrel reports hot and cools within the recoil decay')
    ok(!barrelHot(recoilKick(RECOIL_TICKS - 1)), 'the barrel is cold again before the kick is over')
    ok(GLINT_TICKS >= 6 && glintPhase(GLINT_TICKS) === 1 && glintPhase(0) === 0 && glintPhase(-4) === 0 && glintPhase(GLINT_TICKS + 4) === 1, 'the mount glint flashes on swap and fades to nothing')
    {
        ok(SPREAD_FLOOR === 2, 'the diagonal spread floor is pinned at 2px')
        const d = Math.SQRT1_2
        for (const [ax, ay] of [[d, -d], [-d, -d], [d, d], [-d, d]]) {
            const bars = gunPose('twin', [ax, ay], 0, 100, 100)
            const h = bars.map((b) => b.base.x - 100)
            ok(Math.min(Math.abs(h[0]), Math.abs(h[1])) >= 2 - 1e-9 && Math.sign(h[0]) !== Math.sign(h[1]),
                'diagonal aim keeps both barrels >=2px off the head column', h.map((v) => v.toFixed(2)).join('/'))
        }
        const up = gunPose('twin', [0, -1], 0, 100, 100).map((b) => b.base.x - 100)
        ok(Math.abs(up[0] - GUN.twin.off[0]) < 1e-9 && Math.abs(up[1] - GUN.twin.off[1]) < 1e-9, 'cardinal geometry is byte-identical — the floor only bites at diagonals', up.join('/'))
        const flat = gunPose('twin', [1, 0], 0, 100, 100)
        ok(Math.abs(flat[0].base.x - flat[1].base.x) < 1e-9 && Math.abs(flat[0].base.y - flat[1].base.y - (GUN.twin.off[0] - GUN.twin.off[1])) < 1e-9, 'flat aims keep their vertical stack — the floor ignores them')
    }
    ok(PAULDRON_BOB.length === PLAYER_FRAMES && PAULDRON_BOB[0] === 0 && PAULDRON_BOB[2] === 0 && PAULDRON_BOB[1] === -1 && PAULDRON_BOB[3] === -1,
        'pauldrons ride the gait — lifted on the plant, seated on push-off, still at rest', JSON.stringify(PAULDRON_BOB))
}

// --------------------------------------------------------------- enemies ----
console.log('enemies')
{
    for (const kind of ['walkcam', 'runner', 'snake', 'tank']) {
        const frames = [0, 6, 12, 18].map((w) => enemyFrame({ kind, walk: w, moving: true }, 0))
        ok(new Set(frames).size === ENEMY_FRAMES && ENEMY_FRAMES === 4, `${kind} runs four distinct frames`, frames.join(','))
        ok(enemyFrame({ kind, walk: 24, moving: true }, 0) === 0, `${kind} cycle wraps, not stairs`)
        ok(enemyFrame({ kind, walk: 0, moving: false }, 0) === 0, `a resting ${kind} holds the neutral frame`)
    }
    ok(CHARGERS.turret && CHARGERS.heavy && Object.keys(CHARGERS).length === 2, 'turrets and heavies are the kinds that must charge')
    ok(TELEGRAPH === 20, 'the charge runs 20 ticks — the cabinet telegraphs everything', `${TELEGRAPH}`)
    const rims = Object.values(OUTLINE)
    ok(new Set(rims).size === 9, 'every enemy kind wears its own outline', rims.join(' '))
    ok(rims.every((c) => lum(c) > lum('#15151f')), 'outlines read brighter than the studio floor')
    ok(Object.keys(CHARGE).every((k) => CHARGE[k].len > 0 && lum(CHARGE[k].glow) > lum('#15151f')), 'the charge barrel glows brighter than the floor')
    // #8576 — the squad's value language: the chassis ramp sits below the lit
    // floor pool (rgba(255,236,190,0.40) over the room tint reads ~#736b5e at
    // the pool centre), and the tungsten key light reads warm and bright above it
    const POOL = '#736b5e'
    ok(Object.values(CHAS).every((c) => lum(c) < lum(POOL)), 'the squad chassis ramp reads darker than the lit studio floor pool', Object.values(CHAS).join(' '))
    ok(lum(KEY) > lum(POOL), 'the tungsten key light reads brighter than the floor pool', KEY)
    const kn = parseInt(KEY.slice(1), 16)
    ok(((kn >> 16) & 255) > (kn & 255), 'the key light is warm — the studio pool\'s own lamp colour', KEY)
}
// the telegraph: charge, track the player, then commit along the tracked aim
{
    const mk = (kind, x, y) => ({ id: 9100, kind, x, y, hp: ENEMIES[kind].hp, cd: TELEGRAPH + 1, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1, walk: 0, moving: false, chg: 0, aim: [0, 0] })
    for (const kind of ['turret', 'heavy']) {
        const gs = makeGame(0)
        gs.enemies = []
        gs.roomData.spawns = []
        gs.spawnT = 0
        gs.enemies.push(mk(kind, 40, 60))
        gs.player.x = 140; gs.player.y = 60
        gs.player.invuln = 99999
        let sawCharge = false, gap = 0
        for (let i = 0; i < 50; i++) {
            gs.events.length = 0
            step(gs, {})
            if (gs.events.some((ev) => ev.type === 'charge')) { sawCharge = true; gap = 0 }
            else if (sawCharge) gap++
            if (gs.events.some((ev) => ev.type === 'eshoot' || ev.type === 'throw')) break
            gs.player.x += 2
        }
        ok(sawCharge, `${kind} announces the charge before firing`)
        ok(gap === TELEGRAPH, `${kind} waits exactly ${TELEGRAPH} ticks between charge and shot`, `gap ${gap}`)
        ok(gs.ebullets.length > 0 && gs.ebullets.every((b) => b.dx > 0.5 && Math.abs(b.dy) < 0.6), `${kind} commits along the tracked aim, not the spawn aim`)
    }
    // a started charge commits even if the player breaks line of sight
    {
        const gs = makeGame(0)
        gs.enemies = []
        gs.roomData.spawns = []
        gs.spawnT = 0
        gs.enemies.push(mk('turret', 40, 60))
        gs.player.x = 140; gs.player.y = 60
        gs.player.invuln = 99999
        let charged = false
        for (let i = 0; i < 50; i++) {
            gs.events.length = 0
            step(gs, {})
            if (gs.events.some((ev) => ev.type === 'charge')) { charged = true; gs.player.x = 120; gs.player.y = 128; break }
        }
        let fired = false
        for (let i = 0; i < 40; i++) {
            gs.events.length = 0
            step(gs, {})
            if (gs.events.some((ev) => ev.type === 'eshoot')) { fired = true; break }
        }
        ok(charged && fired, 'a started charge commits even if the player hides (the cameras see through)')
    }
}

// ------------------------------------------------------------------ rules ----
console.log('rules')
// exits sealed until the room falls, then walk-through advances
{
    const gs = makeGame(0)
    for (let i = 0; i < 120; i++) { step(gs, {}); gs.events.length = 0 }
    ok(!gs.cleared, 'exits stay sealed while the room has life')
    gs.enemies = []
    gs.roomData.spawns = []
    gs.spawnT = 0
    step(gs, {})
    const evC = gs.events.find((e) => e.type === 'clear')
    ok(gs.cleared && evC, 'the room falls when the last enemy dies (+bonus event)', evC ? `+${evC.pts}` : '')
    const ex = exitsOf(gs.roomData.gw)[0]
    gs.player.x = cx(ex.c); gs.player.y = cy(ex.r)
    step(gs, {})
    ok(gs.room === 1, 'walking an open exit advances the room')
    ok(gs.energy === CFG.maxEnergy, 'POWER refills on the new room')
}
// one hit kills, lives run out into game over
{
    const gs = makeGame(0)
    gs.player.invuln = 0
    gs.ebullets.push({ id: 8001, x: gs.player.x + 2, y: gs.player.y, dx: 1, dy: 0, dmg: 1, kind: 'shot' })
    step(gs, {})
    ok(gs.events.some((e) => e.type === 'death') && gs.lives === CFG.lives - 1, 'ONE bullet ends a life')
    gs.player.deadT = 0
    gs.player.invuln = 0
    gs.ebullets.push({ id: 8002, x: gs.player.x + 2, y: gs.player.y, dx: 1, dy: 0, dmg: 1, kind: 'shot' })
    step(gs, {})
    gs.player.deadT = 0; gs.player.invuln = 0
    gs.ebullets.push({ id: 8003, x: gs.player.x + 2, y: gs.player.y, dx: 1, dy: 0, dmg: 1, kind: 'shot' })
    step(gs, {})
    ok(gs.lives === 0 || gs.end === 'over', 'three bodies spend the run', `lives ${gs.lives} end ${gs.end}`)
}
// #13305 gap 2 — the coin-op's second chance: zero lives does NOT end the run
// instantly. The show asks CONTINUE? and the countdown runs while the room you
// died in stays on screen (frozen). YES (fire) drops you back into that room
// with fresh lives, the bank intact, landing unshielded (#2491); NO (bomb) or
// the clock running out ends it for good. Mutants: the ask vanishes, the clock
// never expires.
{
    const spend = (g) => {
        g.player.invuln = 0
        g.ebullets.push({ id: 9000 + g.tick, x: g.player.x + 2, y: g.player.y, dx: 1, dy: 0, dmg: 1, kind: 'shot' })
        step(g, {})
        for (let i = 0; i < 80 && g.player.deadT > 0; i++) { step(g, {}); g.events.length = 0 }
    }
    const gs = makeGame(0)
    spend(gs); spend(gs)
    ok(gs.lives === 1 && gs.end === null && gs.cont === null, 'two bodies in, the show still runs', `lives=${gs.lives}`)
    gs.score = 4321 // a bank the show earned — the second chance must not touch it
    const roomAtDeath = gs.room
    const scoreAtDeath = gs.score
    spend(gs)
    ok(gs.lives === 0 && gs.end === null && gs.cont !== null, 'the third body asks — it does NOT end the run', `end=${gs.end} cont=${gs.cont ? 'up' : 'down'}`)
    ok(gs.cont.room === roomAtDeath && gs.cont.t === CFG.contTicks, 'the ask holds the room you died in, countdown full', `room ${gs.cont.room}/${roomAtDeath} t=${gs.cont.t}`)
    // the world is frozen while the ask is up — the room stays on screen
    gs.enemies.push({ id: 9101, kind: 'walkcam', x: 100, y: 100, hp: 1, cd: 9999, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1 })
    const ex = gs.enemies.map((e) => `${e.x},${e.y}`).join(';')
    for (let i = 0; i < 60; i++) { step(gs, {}); gs.events.length = 0 }
    ok(gs.cont !== null && gs.cont.t === CFG.contTicks - 60, 'the countdown ticks while the room waits', `t=${gs.cont ? gs.cont.t : 'gone'}`)
    ok(gs.enemies.map((e) => `${e.x},${e.y}`).join(';') === ex, 'the room you died in stays on screen — frozen', 'an enemy moved under the ask')
    // YES: fresh lives, same room, bank intact, unshielded landing (#2491)
    step(gs, { fire: true })
    ok(gs.cont === null && gs.end === null, 'YES answers the ask — the run goes on', `cont=${gs.cont ? 'up' : 'down'} end=${gs.end}`)
    ok(gs.lives === CFG.lives && gs.room === roomAtDeath, 'YES drops you back into that room with fresh lives', `lives=${gs.lives} room=${gs.room}`)
    ok(gs.score === scoreAtDeath && gs.player.invuln === 0 && gs.energy === CFG.maxEnergy, 'the bank rides on; the landing is unshielded and the POWER refills', `score ${gs.score}/${scoreAtDeath} invuln=${gs.player.invuln} energy=${gs.energy}`)
    // NO ends it for good
    spend(gs); spend(gs); spend(gs)
    ok(gs.cont !== null, 'the show asks again', `cont=${gs.cont ? 'up' : 'down'}`)
    step(gs, { bomb: true })
    ok(gs.end === 'over' && gs.cont === null, 'NO ends the run', `end=${gs.end}`)
    // the clock running out ends it for good — on a FRESH ask. (The old form
    // spent bodies AFTER the NO that ended the run: step() early-returns once
    // gs.end is set, so those spends did nothing, the countdown loop ran zero
    // times and the check passed vacuously — the expiry went untested from the
    // day the continue shipped, and the #13305 never-expires mutant walked.
    // The cabinet's own law gets its own game: ask up, clock runs, run ends.)
    const ge = makeGame(0)
    spend(ge); spend(ge); spend(ge)
    for (let i = 0; i < CFG.contTicks + 5 && ge.cont; i++) { step(ge, {}); ge.events.length = 0 }
    ok(ge.end === 'over' && ge.cont === null, 'the clock running out ends the run', `end=${ge.end}`)
    // co-op: both seats down, the show still asks — and YES revives BOTH
    const gc = makeGame(0, { players: 2 })
    for (const q of gc.players) { q.invuln = 0; q.lives = 0; q.deadT = 1 }
    for (let i = 0; i < 5 && !gc.cont; i++) { step(gc, {}); gc.events.length = 0 }
    ok(gc.cont !== null && gc.end === null, 'co-op: both seats down, the show still asks', `cont=${gc.cont ? 'up' : 'down'}`)
    step(gc, { fire: true })
    ok(gc.cont === null && gc.players.every((q) => q.lives === CFG.lives && !q.out), 'co-op YES revives both seats', `lives=${gc.players.map((q) => q.lives).join(',')}`)
    // the hash guard: the ask enters the digest only while it is up (#13238
    // precedent — every pre-continue hash stays byte-identical)
    const gh = makeGame(0)
    const hPlain = stateHash(gh)
    gh.cont = { t: 300, room: 2 }
    const hUp = stateHash(gh)
    gh.cont = null
    ok(hUp !== hPlain && stateHash(gh) === hPlain, 'the ask enters the digest only while it is up', `plain ${hPlain} up ${hUp}`)
}
// #2491 — the arcade's law: NO mercy. Room entries and respawns land exposed;
// the only shield left in the game is the telegraph (#1978). These pins die
// the moment a shield creeps back (mutant: mercyBack).
{
    const gs = makeGame(0)
    ok(gs.player.invuln === 0, 'contestants spawn unshielded — zero mercy')
    gs.ebullets.push({ id: 8101, x: gs.player.x + 2, y: gs.player.y, dx: 1, dy: 0, dmg: 1, kind: 'shot' })
    step(gs, {})
    ok(gs.lives === CFG.lives - 1 && gs.player.deadT > 0, 'a round that reaches the spawn still kills', `lives=${gs.lives} deadT=${gs.player.deadT}`)
    // the respawn lands exposed too: burn the life, run out the freeze
    for (let i = 0; i < 70 && gs.player.deadT > 0; i++) { step(gs, {}); gs.events.length = 0 }
    ok(gs.player.deadT === 0 && gs.player.invuln === 0, 'the solo respawn lands unshielded', `deadT=${gs.player.deadT} invuln=${gs.player.invuln}`)
    gs.ebullets.push({ id: 8102, x: gs.player.x + 2, y: gs.player.y, dx: 1, dy: 0, dmg: 1, kind: 'shot' })
    step(gs, {})
    ok(gs.lives === CFG.lives - 2, 'and dies to the very next round — no grace period', `lives=${gs.lives}`)
    // co-op seats obey the same law
    const gc = makeGame(0, { players: 2 })
    gc.players[1].deadT = 70
    for (let i = 0; i < 70 && gc.players[1].deadT > 0; i++) { step(gc, {}); gc.events.length = 0 }
    ok(gc.players[1].deadT === 0 && gc.players[1].invuln === 0, 'the co-op seat respawns unshielded too', `invuln=${gc.players[1].invuln}`)
}
// #2491 open-door landing — no shield means the body-physics must never seat
// a respawn inside a body: the world freezes while a seat dies, so a chaser
// can park ON the spawn cell (slack seed 1 spent three lives that way). The
// seat lands at the nearest clear cell along the spawn row.
{
    const gs = makeGame(0)
    gs.enemies.push({ id: 8301, kind: 'walkcam', x: gs.player.x, y: gs.player.y, hp: 1, cd: 9999, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1 })
    gs.player.deadT = 70
    for (let i = 0; i < 70 && gs.player.deadT > 0; i++) { step(gs, {}); gs.events.length = 0 }
    const gap = gs.enemies.length ? Math.hypot(gs.enemies[0].x - gs.player.x, gs.enemies[0].y - gs.player.y) : 1e9
    ok(gs.player.deadT === 0 && gap >= CFG.contactR, 'a body parked on the spawn cell never inherits the respawn', `gap=${gap.toFixed(1)}`)
}
// #2507 item 2 — the open-door landing BEAT: the dodge gets a telegraph. When
// landX must step the seat off the door cell, the respawn event carries
// shift=true plus the position of the body that OWNS the old cell; a clean
// door stays silent. All presentation — the hash never reads it.
// Mutants: strip the beat spread at a respawn site → its seat pin dies; have
// respawnBeat name the nearest live enemy anywhere instead of the cell's
// occupant → the stealer gate dies.
{
    const gs = makeGame(0)
    const ex = gs.player.x, ey = gs.player.y // the door cell itself
    gs.enemies.push({ id: 8400, kind: 'walkcam', x: ex - 26, y: ey, hp: 1, cd: 9999, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1 }) // decoy: alive, 10px off the free cell (nearer the landing than the true owner), never inside the door cell
    gs.enemies.push({ id: 8401, kind: 'walkcam', x: ex, y: ey, hp: 1, cd: 9999, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1 }) // the cell-stealer
    gs.player.deadT = 70
    let beat = null
    for (let i = 0; i < 70 && gs.player.deadT > 0; i++) {
        step(gs, {})
        const b = gs.events.find((e) => e.type === 'respawn')
        if (b) beat = b
        gs.events.length = 0
    }
    ok(beat && beat.shift === true, 'a dodged landing reports the shift on the respawn event')
    ok(beat && beat.tx != null && Math.hypot(beat.tx - ex, beat.ty - ey) < 0.01, 'the beat names the body that owns the old cell — not merely a live one', `tx=${beat && beat.tx} ty=${beat && beat.ty}`)
    ok(gs.player.deadT === 0 && gs.player.x !== ex, 'and the seat really landed off the door cell', `x=${gs.player.x}`)
    const h1 = stateHash(gs)
    gs.events.push({ type: 'respawn', shift: true, tx: 1, ty: 2 })
    ok(stateHash(gs) === h1, 'the beat is presentation — the hash never reads it')
}
{
    const gs = makeGame(0)
    gs.enemies.length = 0 // a truly clean door
    gs.player.deadT = 70
    let beat = null
    for (let i = 0; i < 70 && gs.player.deadT > 0; i++) {
        step(gs, {})
        const b = gs.events.find((e) => e.type === 'respawn')
        if (b) beat = b
        gs.events.length = 0
    }
    ok(beat && beat.shift === false && beat.tx === null && beat.ty === null, 'a clean door lands on the cell and calls nobody — no false alarm')
    ok(LAND_FLASH_TICKS === 14 && THREAT_MARK_TICKS === 36 && THREAT_MARK_TICKS > LAND_FLASH_TICKS, 'the beat outlives its own flash — the bracket keeps pointing after the ring is gone')
    ok(landFlashPhase(0) === 1 && landFlashPhase(LAND_FLASH_TICKS) === 0 && threatMarkPhase(0) === 1 && threatMarkPhase(THREAT_MARK_TICKS) === 0, 'both decays start whole and end at zero')
    ok(landFlashPhase(4) > landFlashPhase(9) && threatMarkPhase(8) > threatMarkPhase(20), 'both decays are monotone (a beat that re-brightens reads as a second landing)')
}
{
    const SSRC0 = readFileSync('src/games/SmashTV/sim.js', 'utf8')
    ok((SSRC0.match(/\.\.\.respawnBeat\(gs, /g) || []).length === 2, 'both respawn seats spread the beat (solo + co-op)')
    const ISRC0 = readFileSync('src/games/SmashTV/index.jsx', 'utf8')
    ok(/e\.shift/.test(ISRC0) && /landFx\.push/.test(ISRC0) && /threatFx\.push/.test(ISRC0), 'the shell routes the beat: flash the landing, bracket the cell-stealer')
    ok(/landFlashPhase/.test(ISRC0) && /threatMarkPhase/.test(ISRC0), 'the draw reads the juice phases — no homegrown timings in the shell')
}

// #2507 item 1 — opening-volley readability. Measured across the nine seeds,
// room 1 carries no guns at all: the first blood is walkcam CONTACT, and the
// fastest walkcam dropped 16 ticks after a silent pop-in beside the seat
// (seed 2). In-frame materializations had no arrival cue — the ring was the
// host's add-only decoration and the edge chip only speaks past the camera.
// Now EVERY spawn event wears the add-ring geometry in spawn-yellow for
// ADD_TELEGRAPH ticks. Presentation only: the sim and every seed hash hold.
// Mutants: the fade law goes flat → the decay pin dies; the ring stops
// opening → the geometry pin dies; the hook re-gates to boss adds → the
// source pin dies.
{
    let hookBad = '', minLead = 1e9, minLeadSeed = -1, deaths = 0
    for (let seed = 0; seed < 9; seed++) {
        const g = makeGame(seed)
        const roster = g.roomData.spawns.length
        let spawned = 0, spawnOf = {}
        for (let t = 0; t < 300 && !(g.players[0].deadT > 0); t++) {
            step(g, {})
            for (const ev of g.events) {
                if (ev.type !== 'spawn') continue
                spawned++
                if (!Number.isFinite(ev.x) || !Number.isFinite(ev.y)) hookBad = `seed ${seed}: spawn event without coordinates`
                const last = g.enemies[g.enemies.length - 1]
                if (last) spawnOf[last.id] = t
            }
            g.events.length = 0
        }
        if (spawned !== roster && !hookBad) hookBad = `seed ${seed}: ${spawned}/${roster} entries announced`
        if (g.players[0].deadT > 0) {
            deaths++
            const q = g.players[0]
            let bd = 1e9, bite = null
            for (const e of g.enemies) { const d = Math.hypot(e.x - q.x, e.y - q.y); if (d < bd) { bd = d; bite = e } }
            if (bite && spawnOf[bite.id] != null && t0lead(spawnOf[bite.id], g.tick) < minLead) { minLead = t0lead(spawnOf[bite.id], g.tick); minLeadSeed = seed }
        }
    }
    ok(hookBad === '', 'every room-1 entry emits a spawn event with coordinates (the ring rides it, all 9 seeds)', hookBad)
    ok(deaths === 7, 'no input: the opening volley kills exactly the 7 exposed seeds (3 and 8 sit behind walls)', `${deaths}/9`)
    ok(minLead === 16, 'measured floor: the fastest first blood is 16 ticks after its spawn (seed 2)', `${minLead}@seed ${minLeadSeed}`)
    ok(minLead < ADD_TELEGRAPH, 'the entry ring is still on screen when the fastest contact lands — the where-it-came-from marker outlives first blood', `ring ${ADD_TELEGRAPH} vs lead ${minLead}`)
    ok(entryRingPhase(0) === 1 && entryRingPhase(ADD_TELEGRAPH - 1) > 0 && entryRingPhase(ADD_TELEGRAPH) === 0 && entryRingPhase(6) > entryRingPhase(12), 'the entry ring fades whole over exactly ADD_TELEGRAPH ticks (the add-ring window)')
    ok(entryRingR(0) === 4 && entryRingR(ADD_TELEGRAPH) === 15 && entryRingR(11) > entryRingR(5), 'the entry ring opens 4→15 px — the add-ring geometry, one law for every arrival')
    const ISRC1 = readFileSync('src/games/SmashTV/index.jsx', 'utf8')
    ok(/SPAWN_CUE \}\)\n(\s*\/\/[^\n]*\n)+\s*bornFx\.push\(\{ x: e\.x, y: e\.y, t: 0 \}\)/.test(ISRC1), 'the ring hook is unconditional — every spawn event, not just boss adds')
    ok(/entryRingPhase\(b\.t\)/.test(ISRC1) && /entryRingR\(b\.t\)/.test(ISRC1) && /ctx\.strokeStyle = MARK\.spawn/.test(ISRC1), 'the shell draws the ring in spawn-yellow from the juice laws — no homegrown timings')
}
function t0lead(spawnTick, hitTick) { return hitTick - spawnTick }

// contact and grenades also kill
{
    const gs = makeGame(0)
    gs.player.invuln = 0
    gs.enemies.push({ id: 8201, kind: 'walkcam', x: gs.player.x + 3, y: gs.player.y, hp: 1, cd: 9999, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1 })
    step(gs, {})
    ok(gs.player.deadT > 0 || gs.end, 'a touch also ends it')
}
// crates: two hits, gun drops, touch swaps
{
    const gs = makeGame(0)
    const k = gs.crates[0]
    ok(!!k, 'room 1 hides a weapon crate')
    for (let i = 0; i < 40; i++) { gs.bullets.push({ id: 9000 + i, x: k.x, y: k.y, dx: 0, dy: 0, pierce: 0, dmg: 1, kind: 'twin' }); step(gs, {}); gs.events.length = 0; if (k.hp <= 0) break }
    ok(k.hp <= 0, 'a crate shatters under two hits')
    const drop = gs.items.find((it) => it.t === 'weapon')
    ok(!!drop && drop.w === k.weapon, 'the crate reveals its gun')
    gs.player.x = drop.x; gs.player.y = drop.y
    step(gs, {})
    ok(gs.weapon === k.weapon, `touching it swaps the gun (${gs.weapon})`)
}
// prize floor: the cabinet's cash/gold/present scatter — 5010 a pick-up
{
    const r0 = genRoom(0, 0), r3 = genRoom(0, 3)
    ok(r0.prizes.length === 3 && r3.prizes.length === 5, 'combat floors scatter three prizes, bonus floors five', `${r0.prizes.length}/${r3.prizes.length}`)
    ok(r0.prizes.every((pz) => PRIZE_MIX.includes(pz.v)) && r3.prizes.every((pz) => PRIZE_MIX.includes(pz.v)), 'the mix is bills, bars and boxes')
    const gs = makeGame(0)
    const prizes = gs.items.filter((it) => it.t === 'prize')
    ok(prizes.length === 3, 'room 1 wears its prizes on the floor', `${prizes.length}`)
    const before = gs.players[0].score
    const p0 = prizes[0]
    const sig = (g) => g.items.filter((it) => it.t === 'prize').map((it) => `${it.v}@${it.x},${it.y}`).join('|')
    const sig0 = sig(gs)
    gs.player.x = p0.x; gs.player.y = p0.y
    step(gs, {})
    ok(gs.players[0].score === before + PRIZE_PTS, "a prize pays the manual's 5010", `${before} -> ${gs.players[0].score}`)
    ok(gs.events.some((e) => e.type === 'pickup' && e.t === 'prize' && e.v), 'the grab speaks as a prize pickup event')
    ok(!gs.items.some((it) => it.id === p0.id), 'the taken prize leaves the floor')
    const gs2 = makeGame(0)
    ok(sig(gs2) === sig0, 'the prize floor is deterministic per seed', sig0)
}
// power floor: the manual's other three pick-ups (#11680) — quick steps, the
// dome, the heart; one lies on every board and the table prices it at 5010
{
    for (let idx = 0; idx < TOTAL_ROOMS; idx++) {
        const r = genRoom(0, idx)
        ok(r.powers.length === 1, `room ${idx} wears one power-up`, `${r.powers.length}`)
        ok(r.powers[0].v === POWER_MIX[idx % POWER_MIX.length], `room ${idx} rotates the mix fast/shield/life`, r.powers[0].v)
    }
    const gs = makeGame(0)
    const pw = gs.items.find((it) => it.t === 'power')
    ok(!!pw, 'room 1 hides its power-up on the floor')
    const sig = (g) => g.items.filter((it) => it.t === 'power').map((it) => `${it.v}@${it.x},${it.y}`).join('|')
    const sig0 = sig(gs)
    const before = gs.players[0].score
    gs.player.x = pw.x; gs.player.y = pw.y
    step(gs, {})
    ok(gs.players[0].score === before + POWER_PTS, "a power-up pays the manual's 5010 too", `${before} -> ${gs.players[0].score}`)
    ok(gs.events.some((e) => e.type === 'pickup' && e.t === 'power' && e.v), 'the grab speaks as a power pickup event')
    ok(!gs.items.some((it) => it.id === pw.id), 'the taken power-up leaves the floor')
    const gs2 = makeGame(0)
    ok(sig(gs2) === sig0, 'the power floor is deterministic per seed', sig0)
}
// fast feet: the burst multiplies the walk and fades on its timer
{
    // the walk lane is DOWN from START (up runs into the board's own chrome
    // after two ticks — measured, not assumed); ten held ticks, same seed
    const walk = (fast) => {
        const g = makeGame(0)
        if (fast) g.player.fastT = FAST_FEET_TICKS
        const y0 = g.player.y
        for (let i = 0; i < 10; i++) { step(g, { my: 1 }); g.events.length = 0 }
        return g.player.y - y0
    }
    const dNormal = walk(false), dFast = walk(true)
    ok(dFast > dNormal * 1.2, 'quick steps outrun the normal walk', `${dNormal} vs ${dFast}`)
    const gs = makeGame(0)
    gs.player.fastT = 2
    step(gs, {}); step(gs, {})
    ok(gs.player.fastT === 0, 'the burst fades on its timer')
}
// shield: the dome arms the seat's invulnerability, saves one hit, fades
{
    const gs = makeGame(0)
    const p = gs.player
    gs.items.push({ id: 9501, t: 'power', v: 'shield', x: p.x, y: p.y })
    step(gs, {})
    ok(p.invuln === SHIELD_TICKS, 'the dome arms the seat', `invuln ${p.invuln}`)
    const lives = p.lives
    gs.ebullets.push({ id: 9502, x: p.x + 2, y: p.y, dx: 0, dy: 0, dmg: 1, kind: 'shot' })
    step(gs, {})
    ok(p.lives === lives && p.deadT === 0, 'the shielded seat walks through a shot')
    const gs2 = makeGame(0)
    gs2.player.invuln = 2
    step(gs2, {}); step(gs2, {})
    ok(gs2.player.invuln === 0, 'the dome fades on its timer')
}
// extra life: the heart pays a life and the 1UP chime rides the grab
{
    const gs = makeGame(0)
    const p = gs.player
    const lives = p.lives
    gs.items.push({ id: 9503, t: 'power', v: 'life', x: p.x, y: p.y })
    step(gs, {})
    ok(p.lives === lives + 1, 'the heart pays a life', `${lives} -> ${p.lives}`)
    ok(gs.events.some((e) => e.type === '1up'), 'the 1UP chime rides the grab')
}
// death strips the burst (#11680 rides #2491's death law)
{
    const gs = makeGame(0)
    const p = gs.player
    p.fastT = 100
    gs.ebullets.push({ id: 9504, x: p.x + 2, y: p.y, dx: 0, dy: 0, dmg: 1, kind: 'shot' })
    step(gs, {})
    ok(p.deadT > 0, 'the shot lands — no dome, no mercy')
    let guard = 0
    while (p.deadT > 0 && guard++ < 500) { step(gs, {}); gs.events.length = 0 }
    ok(p.fastT === 0, 'respawn lands without the quick-steps burst')
}
// LASER burns POWER and refuses when broke
{
    const gs = makeGame(0)
    gs.weapon = 'laser'; gs.energy = 100
    for (let i = 0; i < 3; i++) { for (let j = 0; j < 16; j++) { step(gs, { fire: true }); gs.events.length = 0 } }
    ok(gs.energy === 94, 'LASER costs 2 POWER a shot', `energy ${gs.energy}`)
    gs.energy = 1
    step(gs, { fire: true })
    ok(!gs.events.some((e) => e.type === 'shoot') && gs.energy === 1, 'a broke LASER refuses to fire')
}
// #2507 dry-tank alarm: the sim barks ONCE at the reload edge (#2491 zone),
// refuelling re-arms it, and free-lead guns never bark. The HUD's red pulse
// and the planner's refuel both read CFG.dryLimit — pinned below with the hud.
{
    const gs = makeGame(0)
    gs.weapon = 'laser'
    gs.energy = CFG.dryLimit; step(gs); gs.events.length = 0
    ok(!gs.events.some((e) => e.type === 'powerLow'), 'the alarm trips strictly inside the zone, not at the line')
    gs.energy = CFG.dryLimit - 1
    step(gs)
    ok(gs.events.some((e) => e.type === 'powerLow'), 'the LASER barks once as it enters the dry zone')
    gs.events.length = 0
    gs.energy = 20; step(gs); gs.events.length = 0
    gs.energy = 2; step(gs)
    ok(!gs.events.some((e) => e.type === 'powerLow'), 'dryer does not mean deader — no spam while sinking', `barks ${gs.events.filter((e) => e.type === 'powerLow').length}`)
    gs.events.length = 0
    gs.energy = CFG.maxEnergy; step(gs); gs.events.length = 0
    gs.energy = CFG.dryLimit - 1
    step(gs)
    ok(gs.events.some((e) => e.type === 'powerLow'), 'refuel then a second crossing barks again (the flag re-armed)')
    const g2 = makeGame(0)
    g2.weapon = 'laser'; g2.energy = 20
    step(g2)
    ok(g2.events.some((e) => e.type === 'powerLow'), 'equipping dry barks on the next tick — no silent silence')
    const g3 = makeGame(0)
    g3.weapon = 'spread'; g3.energy = 5
    step(g3)
    ok(!g3.events.some((e) => e.type === 'powerLow'), 'free-lead guns never run dry on the meter')
}
// FIREBOMB: costs 34, clears the room (not the boss), pays the kills
{
    const gs = makeGame(0)
    gs.enemies = [
        { id: 8301, kind: 'walkcam', x: 40, y: 60, hp: 1, cd: 999, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1 },
        { id: 8302, kind: 'turret', x: 200, y: 60, hp: 2, cd: 999, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1 },
    ]
    gs.ebullets.push({ id: 8303, x: 100, y: 100, dx: 1, dy: 0, dmg: 1, kind: 'shot' })
    const s0 = gs.score
    step(gs, { bomb: true })
    ok(gs.energy === CFG.maxEnergy - CFG.firebombCost, 'the firebomb takes 34 POWER')
    ok(gs.enemies.length === 0 && gs.ebullets.length === 0, 'the firebomb sweeps the studio')
    ok(gs.score - s0 === 50 + 150, 'firebomb kills still pay', `+${gs.score - s0}`)
    const bk = gs.events.filter((e) => e.type === 'kill')
    ok(bk.length === 2 && bk.every((k) => Number.isFinite(k.pts)), 'firebomb kills carry their pts for the popup', bk.map((k) => k.pts).join(' '))
    gs.energy = 10
    step(gs, { bomb: true })
    ok(gs.events.some((e) => e.type === 'bombFail') && gs.energy === 10, 'not enough POWER, not enough boom')
}
// bonus: timer runs the clock even if you hold your fire; exits then open
{
    const r = S.plan(0)
    const gs = makeGame(0)
    let inBonus = false
    for (const inp of r.script) {
        step(gs, inp); gs.events.length = 0
        if (gs.room === 3 && gs.roomData.bonus) { inBonus = true; break }
    }
    ok(inBonus, 'room 4 is the blood bonus')
    ok(gs.civilians.length > 0, 'contestants fill the bonus floor')
    let t = 0
    while (!gs.cleared && t++ < 700) { step(gs, {}); gs.events.length = 0 }
    ok(gs.cleared && gs.bonusT <= 0, 'the bonus clock opening the exits is mercy enough')
}
// combo pays more as it climbs
{
    const r = S.plan(0)
    const gs = makeGame(0)
    const civKills = []
    for (const inp of r.script) {
        step(gs, inp)
        for (const e of gs.events) if (e.type === 'civKill') civKills.push(e)
        gs.events.length = 0
    }
    const best = civKills.reduce((m, e) => Math.max(m, e.combo), 0)
    ok(civKills.length >= 2 && best >= 2, 'the bonus chains a combo', `${civKills.length} hits, best x${best}`)
    const pay = civKills.find((e) => e.combo >= 2)
    ok(!pay || pay.pts >= 150, 'combo kills pay the escalation', pay && `${pay.pts}`)
}
// THE ANNOUNCER: killing him ends the show
{
    const r = S.plan(0)
    const gs = makeGame(0)
    for (const inp of r.script) { step(gs, inp); gs.events.length = 0; if (gs.end) break }
    ok(gs.end === 'win' && gs.room === TOTAL_ROOMS - 1, 'the pilot beats the ANNOUNCER in room 9')
}

// --------------------------------------------------------- bonus theatre ----
console.log('bonus theatre')
{
    // the combo board climbs the warm end of the spectrum as the streak grows
    const seq = [1, 2, 3, 4, 5, 6].map(comboColor)
    ok(seq[0] === COMBO_COLORS[0] && new Set(seq.slice(0, 4)).size >= 3, 'the BONUS combo escalates colour with the streak', seq.join(' '))
    ok(comboColor(99) === COMBO_COLORS[COMBO_COLORS.length - 1], 'the combo colour holds at the hottest tier', comboColor(99))
    // the house lights hold for nine of the ten seconds, then hunt for a blackout
    ok(flickerPhase(600, 600) < 0.1, 'the studio lights hold steady at the start of the bonus', `${flickerPhase(600, 600)}`)
    ok(flickerPhase(90, 600) > flickerPhase(600, 600), 'the flicker sharpens as the clock runs low', `${flickerPhase(90, 600)}`)
    let inRange = true, drama = false
    for (let t = 0; t <= 600; t++) { const ph = flickerPhase(t, 600); if (ph < 0 || ph > 1) inRange = false; if (t <= 180 && ph > 0.3) drama = true }
    ok(inRange, 'the flicker phase stays within 0..1')
    ok(drama, 'the lights dip in the final three seconds')
}
// civilians break into random sprints (with a scream) with no player threat near
{
    const r = S.plan(0)
    const gs = makeGame(0)
    let inBonus = false, screams = 0, sawSprint = false
    for (const inp of r.script) {
        step(gs, inp)
        for (const e of gs.events) if (e.type === 'scream') screams++
        if (gs.room === 3 && gs.roomData.bonus) inBonus = true
        for (const v of gs.civilians) if (v.sprintT > 0) sawSprint = true
        gs.events.length = 0
    }
    ok(inBonus, 'the pilot reaches a bonus room')
    ok(sawSprint, 'a contestant breaks into a random sprint')
    ok(screams > 0, 'the sprints carry a scream', `screams=${screams}`)
}

// ------------------------------------------------------------ announcer ----
console.log('announcer')
// the mouth flaps for BOSS_MOUTH_FLAP ticks straight after each shot (rides the
// fire cadence: a shot resets the reload clock cd to maxCd)
{
    const max = ENEMIES.boss.cd
    ok(BOSS_MOUTH_FLAP === 12, 'the mouth flap window is pinned', `${BOSS_MOUTH_FLAP}`)
    ok(bossMouth(max, max), 'the mouth is open the tick the announcer fires')
    ok(bossMouth(max - BOSS_MOUTH_FLAP + 1, max), 'the mouth holds open through the flap window')
    ok(!bossMouth(max - BOSS_MOUTH_FLAP, max), 'the mouth snaps shut once the flap runs out')
    ok(!bossMouth(Math.floor(max / 2), max), 'the mouth is shut mid-reload')
}
// his adds materialize under a ring: each one the boss throws out carries a born tick
{
    const r = S.plan(0)
    const gs = makeGame(0)
    for (const inp of r.script) { step(gs, inp); gs.events.length = 0; if (gs.enemies.some((e) => e.kind === 'boss')) break }
    const boss = gs.enemies.find((e) => e.kind === 'boss')
    ok(!!boss, 'the pilot reaches THE ANNOUNCER')
    gs.enemies = [boss]; gs.roomData.spawns = []; gs.spawnT = 0
    boss.spawnT = 1; gs.player.invuln = 99999
    const before = gs.enemies.length
    step(gs, {}); gs.events.length = 0
    const add = gs.enemies.find((e) => e.kind !== 'boss' && e.born !== undefined)
    ok(ADD_TELEGRAPH > 0, 'the add materialization ring has a window', `${ADD_TELEGRAPH}`)
    ok(!!add && add.born === gs.tick, 'the announcer tags each add with a born tick', add ? `born=${add.born} tick=${gs.tick}` : 'no add')
    ok(gs.enemies.length === before + 1, 'the tagged add is the one the boss threw out', `${before} -> ${gs.enemies.length}`)
}
// #2024 host law — THE ANNOUNCER is always on camera. His studio now boards
// wide with the whole show, but the finale reads BETTER: he opens centre-stage
// and paces the middle of the live camera window (the same cast midpoint the
// renderer pans to), so his 40px crown never breaks the frame — proven across
// a sliding shot that walks the camera to both clamp edges.
{
    const camOf = (g) => {
        const bw = g.roomData.gw * CELL
        const live = g.players.filter((q) => q.deadT === 0 && !q.out)
        const mid = live.length ? live.reduce((s, q) => s + q.x, 0) / live.length : bw / 2
        return Math.max(0, Math.min(Math.round(mid - CW / 2), bw - CW))
    }
    const r = S.plan(0)
    const gs = makeGame(0)
    // climb the room ladder into the finale (fall each room, take the up door)
    for (let target = 1; target <= TOTAL_ROOMS - 1; target++) {
        gs.enemies = []; gs.roomData.spawns = []; gs.spawnT = 0; gs.bonusT = 0
        step(gs, {}); gs.events.length = 0
        gs.player.x = cx(Math.floor(gs.roomData.gw / 2)); gs.player.y = 24 + 8
        step(gs, {}); gs.events.length = 0
        if (gs.room !== target) break
    }
    ok(gs.room === TOTAL_ROOMS - 1 && gs.roomData.gw === GW_BIG, 'the finale boards wide (#2024)', `room ${gs.room + 1} gw ${gs.roomData.gw}`)
    const hostCell = genRoom(0, TOTAL_ROOMS - 1).spawns[0]
    ok(hostCell.kind === 'boss' && hostCell.c === GW_BIG / 2 && hostCell.r === 2, 'the host opens centre-stage', JSON.stringify(hostCell))
    gs.player.invuln = 1e9
    let bossSeen = 0, framed = true, bad = null, camMax = 0
    for (let i = 0; i < 1200; i++) {
        gs.player.invuln = 1e9
        step(gs, i < 600 ? { mx: 1, my: 0 } : { mx: -1, my: 0 })
        gs.events.length = 0
        const boss = gs.enemies.find((e) => e.kind === 'boss')
        if (!boss) continue
        bossSeen++
        camMax = Math.max(camMax, camOf(gs))
        const sx = boss.x - camOf(gs)
        if (sx < 28 || sx > CW - 28) { framed = false; bad = `sx=${sx.toFixed(0)} cam=${camOf(gs)} x=${boss.x.toFixed(0)} @${i}`; break }
    }
    ok(bossSeen > 400, 'the host paced for hundreds of ticks', `${bossSeen}`)
    ok(camMax >= 100, 'the shot really slid while he paced', `camX up to ${camMax}`)
    ok(framed, 'the host is on camera every tick — the crown never breaks the frame', bad || 'all framed')
}
// he dies to a multi-explosion while the arena holds: the WIN banner waits out the sequence
{
    const r = S.plan(0)
    const gs = makeGame(0)
    for (const inp of r.script) { step(gs, inp); gs.events.length = 0; if (gs.enemies.some((e) => e.kind === 'boss')) break }
    const boss = gs.enemies.find((e) => e.kind === 'boss')
    gs.enemies = [boss]; gs.roomData.spawns = []; gs.spawnT = 0
    boss.spawnT = 9999; boss.hp = 1; gs.player.invuln = 99999
    gs.bullets.push({ id: 9900, x: boss.x, y: boss.y, dx: 0, dy: 0, pierce: 0, dmg: 1, kind: 'twin' })
    for (let i = 0; i < 5; i++) { gs.events.length = 0; step(gs, {}); if (gs.events.some((ev) => ev.type === 'bossKill')) break }
    gs.enemies = []
    ok(BOSS_DEATH_T > 0, 'the death sequence has a length', `${BOSS_DEATH_T}`)
    ok(gs.end !== 'win' && gs.bossDeath && gs.bossDeath.t > 0, 'the WIN banner waits out the death sequence', `end=${gs.end} t=${gs.bossDeath && gs.bossDeath.t}`)
    let done = 0
    while (gs.end !== 'win' && done++ < BOSS_DEATH_T + 10) step(gs, {})
    ok(gs.end === 'win', 'the show ends once the sequence runs out', `ticks=${done}`)
}

// ------------------------------------------------------------------ juice ----
console.log('juice')
{
    // per-weapon muzzle flash: each gun flashes its own tip colour, never one shared bloom
    const flashCols = Object.keys(GUN).map((w) => muzzleFlash(w).col)
    ok(new Set(flashCols).size === 6, 'every weapon flashes its own muzzle colour', flashCols.join(' '))
    ok(Object.keys(GUN).every((w) => muzzleFlash(w).col === GUN[w].tip), 'the flash rides the gun tip, not a shared white')
    ok(Object.keys(GUN).every((w) => casingCol(w) === GUN[w].tip), 'the spent casing sparks carry the gun colour')
    // kill shake: an ordinary kill jolts, a boss add hits harder, the boss rattles the cabinet
    ok(killShake('walkcam', false) === 2, 'an ordinary kill jolts the floor +2', `${killShake('walkcam', false)}`)
    ok(killShake('walkcam', true) === 6, 'a boss add lands harder +6', `${killShake('walkcam', true)}`)
    ok(killShake('boss', false) === 12, 'killing THE ANNOUNCER rattles the cabinet +12', `${killShake('boss', false)}`)
    ok(KILL_SHAKE.bossAdd > KILL_SHAKE.kill && KILL_SHAKE.boss > KILL_SHAKE.bossAdd, 'the shake escalates with the kill')
    // the exit shutter rolls open over SHUTTER_TICKS after the room falls
    ok(shutterPhase(0) === 0, 'a sealed exit starts shut', `${shutterPhase(0)}`)
    ok(shutterPhase(SHUTTER_TICKS) === 1, 'the shutter is fully open after the window', `${shutterPhase(SHUTTER_TICKS)}`)
    let mono = true
    for (let t = 0; t < SHUTTER_TICKS + 6; t++) if (shutterPhase(t + 1) < shutterPhase(t)) mono = false
    ok(mono, 'the shutter opens monotonically, never re-closing')
    ok(shutterPhase(-5) === 0 && shutterPhase(9999) === 1, 'the shutter clamps at both ends')
    // the per-room running total: score events since the last room change
    const rs = roomScore([
        { type: 'room', room: 0 }, { type: 'score', pts: 50 }, { type: 'score', pts: 150 },
        { type: 'room', room: 1 }, { type: 'score', pts: 300 },
        { type: 'kill', kind: 'runner', pts: 100 }, // a kill without a score event pays nothing
    ])
    ok(rs.room === 1 && rs.total === 300, 'the running total resets on the room change', `${rs.room}:${rs.total}`)
}
// on the real pilot run the room total at the win is the final room only, not the whole show
{
    const r = S.plan(0)
    const gs = makeGame(0)
    const all = []
    for (const inp of r.script) { step(gs, inp); for (const e of gs.events) all.push({ ...e }); gs.events.length = 0 }
    const rs = roomScore(all)
    let lastRoom = 0
    for (let i = all.length - 1; i >= 0; i--) { if (all[i].type === 'score') lastRoom += all[i].pts; else if (all[i].type === 'room') break }
    ok(rs.room === TOTAL_ROOMS - 1, 'the run ends in the final room', `${rs.room}`)
    ok(lastRoom > 0 && rs.total === lastRoom, 'the room total is the final room only, not the whole run', `${rs.total} vs ${lastRoom}`)
}

// ------------------------------------------------------------------ audio ----
console.log('audio')
{
    // per-weapon fire timbre: each gun gets its own voice
    ok(Object.keys(FIRE).length === Object.keys(WEAPONS).length && Object.keys(WEAPONS).every((w) => FIRE[w]) && new Set(Object.keys(WEAPONS).map((w) => JSON.stringify(FIRE[w]))).size === Object.keys(WEAPONS).length, 'every weapon fires its own timbre', Object.keys(FIRE).join(','))
    ok(FIRE.twin.notes.length === 1 && FIRE.twin.notes[0][2] < 0.06, 'the twin is a short blip', JSON.stringify(FIRE.twin.notes))
    ok(FIRE.gun.notes.length === 2, 'the gun is a staccato double click')
    ok(FIRE.spread.notes.length === 3, 'the spread is a low chord')
    ok(FIRE.laser.sweep && FIRE.laser.sweep.f0 > FIRE.laser.sweep.f1, 'the laser is a descending zap', JSON.stringify(FIRE.laser.sweep))
    ok(fireTimbre('nope') === FIRE.twin, 'an unknown weapon falls back to the twin blip')
    ok(BONUS_JINGLE.length === 4 && BONUS_JINGLE.every((n, i) => i === 0 || n[0] > BONUS_JINGLE[i - 1][0]), 'the bonus-entry jingle rises', BONUS_JINGLE.map((n) => n[0]).join('>'))
    ok(WHOOSH.freq > MURMUR.freq && MURMUR.vol < 0.05 && MURMUR_TICKS > 0, 'the whoosh is bright, the murmur a soft spaced bed', `${WHOOSH.freq}/${MURMUR.freq} v${MURMUR.vol}`)
}
// the murmur bed exists only while a bonus room is on; the close-alert stings once per cooldown
{
    const r = S.plan(0)
    const gs = makeGame(0)
    let inBonus = 0, strayPreClear = 0, flatWalk = 0, sawBonus = false
    for (const inp of r.script) {
        const bonusNow = gs.roomData.bonus
        step(gs, inp)
        for (const e of gs.events) if (e.type === 'murmur') {
            if (bonusNow) inBonus++
            else if (gs.cleared) { if (!(e.hype > 0)) flatWalk++ } // #2011 walk-home — carries hype
            else strayPreClear++
        }
        if (bonusNow) sawBonus = true
        gs.events.length = 0
        if (gs.end) break
    }
    ok(sawBonus, 'the pilot reaches a bonus room')
    ok(inBonus > 0, 'the crowd murmurs while the bonus room is on', `${inBonus} bursts`)
    ok(strayPreClear === 0, 'no murmur while a room still fights — the bed is bonus-clock or cleared-walk only', `${strayPreClear} stray`)
    ok(flatWalk === 0, 'every pilot walk-home murmur carries its hype', `${flatWalk} flat`)
    // controlled alert: one walkcam pinned at 30 px (inside the ring, outside the kill range)
    const g2 = makeGame(0)
    g2.enemies = []; g2.roomData.spawns = []; g2.spawnT = 0
    g2.player.invuln = 99999
    g2.enemies.push({ id: 9200, kind: 'walkcam', x: g2.player.x + 30, y: g2.player.y, hp: ENEMIES.walkcam.hp, cd: TELEGRAPH + 1, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1, walk: 0, moving: false, chg: 0, aim: [0, 0] })
    ok(ALERT_RADIUS > CFG.contactR, 'the alert ring sits outside the kill range', `${ALERT_RADIUS} vs ${CFG.contactR}`)
    let alerts = 0
    for (let i = 0; i < ALERT_CD + 1; i++) {
        g2.enemies[0].x = g2.player.x + 30; g2.enemies[0].y = g2.player.y
        step(g2, {})
        for (const e of g2.events) if (e.type === 'alert') alerts++
        g2.events.length = 0
    }
    ok(alerts === 2, 'a closing gun stings once per alert cooldown', `${alerts} alerts in ${ALERT_CD + 1} ticks`)
}

// ------------------------------------------------------------------- hud ----
console.log('hud')
{
    ok(labelClearsBar(), 'the POWER label clears the energy bar at 256 px', `label top ${POWER_LABEL.y - POWER_LABEL.size * 0.8} vs bar bottom ${BAR.y + BAR.h}`)
    ok(pipFits(), 'the BOMB-ready pip sits in the strip beside the bar', JSON.stringify(PIP))
    ok(bombReady(34, 34) && !bombReady(33, 34), 'the pip lights exactly at the firebomb cost')
    ok(bombReady(CFG.maxEnergy, CFG.firebombCost) && !bombReady(0, CFG.firebombCost), 'the pip tracks the energy, not a fixed pose')
    // #2507 dry-tank readability: HUD and autopilot read ONE threshold, and
    // the pulse constants exist for the renderer to obey.
    ok(CFG.dryLimit === 30, 'the dry-tank threshold is 30 POWER — the #2491 doctrine value')
    ok(powerLow('laser', CFG.dryLimit - 1, CFG.dryLimit) && !powerLow('laser', CFG.dryLimit, CFG.dryLimit), 'powerLow trips strictly below the reload threshold')
    ok(!powerLow('twin', 0, CFG.dryLimit) && !powerLow('spread', 1, CFG.dryLimit) && !powerLow('flame', 2, CFG.dryLimit), 'powerLow is LASER-only — free lead never warns')
    {
        const PSRC = readFileSync('src/games/SmashTV/planner.js', 'utf8')
        ok(/gs\.energy < CFG\.dryLimit/.test(PSRC) && !/gs\.energy < 30/.test(PSRC), 'the autopilot refuels at CFG.dryLimit — no second hardcoded 30 to drift')
        const ISRC = readFileSync('src/games/SmashTV/index.jsx', 'utf8')
        ok(/powerLow\(gs\.weapon, gs\.energy, CFG\.dryLimit\)/.test(ISRC), 'the HUD pulse reads the same CFG.dryLimit the planner refuels at')
        ok((ISRC.match(/powerLow\(gs\.weapon, gs\.energy, CFG\.dryLimit\)/g) || []).length === 2, 'both call sites (bar + ping) read the shared threshold', `${(ISRC.match(/powerLow\(gs\.weapon, gs\.energy, CFG\.dryLimit\)/g) || []).length} sites`)
        ok(/const dryTank = powerLow\(gs\.weapon, gs\.energy, CFG\.dryLimit\)/.test(ISRC), 'the BAR computes dry from the shared threshold — named so a mutation at this site is visible')
        ok(/powerLow\(gs\.weapon, gs\.energy, CFG\.dryLimit\) && gs\.tick % POWER_PING\.every/.test(ISRC), 'the PING rings on the same threshold — named so a mutation at its site is visible')
    }
    ok(LOW_SHIFT === 3 && LOW_LABEL_SHIFT === 4 && POWER_PING.every === 30, 'the dry alarm cadence: fast bar pulse, readable label blink, half-second ping', `${LOW_SHIFT}/${LOW_LABEL_SHIFT}/${POWER_PING.every}`)
    ok(RACK_FLASH === 60, 'the rack name flashes for one second after a pickup', `${RACK_FLASH}`)
    let v = 0, frames = 0
    const seq = []
    while (v < 123456 && frames++ < 400) { v = hiRoll(v, 123456); seq.push(v) }
    ok(v === 123456, 'the HI readout lands exactly on the new high', `${v}`)
    ok(seq.length > 4, 'the HI rolls up over several frames, not an instant jump', `${seq.length} frames`)
    ok(seq.every((x, i) => i === 0 || x > seq[i - 1]), 'the HI roll is monotonic')
    ok(hiRoll(5, 5) === 5 && hiRoll(10, 5) === 5, 'the roll never moves at or past the target')
    ok(hiRoll(0, 16) === 1, 'the roll always advances at least one digit tick')
    // #508: a DOWN seat's slot blinks a respawn countdown (readable in the shake)
    ok(!respawnState(0, 0).down, 'a live seat shows no respawn countdown')
    ok(respawnState(CFG.deadFreeze, 0).down && respawnState(1, 0).down, 'a dying seat is down until the freeze runs out')
    ok(respawnState(CFG.deadFreeze, 0).secs > respawnState(1, 0).secs, 'the countdown counts down as the freeze runs out', `${respawnState(CFG.deadFreeze, 0).secs} -> ${respawnState(1, 0).secs}`)
    ok(respawnState(1, 0).secs >= 1, 'the countdown never reads 0 while the seat is still down')
    const on = [0, 1, 2, 3].map((t) => respawnState(35, t).on)
    const off = [4, 5, 6, 7].map((t) => respawnState(35, t).on)
    ok(on.every(Boolean) && off.every((v) => !v), `the down slot blinks on a ${1 << RESPAWN_BLINK_SHIFT}-tick cadence`)
}

// ---------------------------------------------------------------- co-op ----
// #496 two-player co-op: two seats in one arena, per-seat banks, one shared
// POWER meter, either hero opens the exit, the show ends only when both seats
// burn their last life, and the whole 2P run replays from seed + pads.
console.log('co-op')
{
    const g = makeGame(0, { players: 2 })
    ok(g.players.length === 2, 'two seats share one arena')
    ok(g.player === g.players[0], 'seat 1 keeps the legacy handle')
    ok(Math.hypot(g.players[1].x - g.players[0].x, g.players[1].y - g.players[0].y) > 0, 'partners spawn side by side, not stacked')
    ok(g.players[1].aim[0] === 0 && g.players[1].aim[1] === -1, 'both heroes face the studio at the buzzer')
}
// kills pay the shooter's own bank
{
    const g = makeGame(0, { players: 2 })
    g.enemies = []
    g.roomData.spawns = []
    g.spawnT = 0
    const p2 = g.players[1]
    g.enemies.push({ id: 7001, kind: 'walkcam', x: p2.x + 14, y: p2.y, hp: 1, cd: 9999, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1, walk: 0, moving: false, chg: 0, aim: [0, 0] })
    g.enemies.push({ id: 7002, kind: 'turret', x: 40, y: 60, hp: 2, cd: 9999, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1, walk: 0, moving: false, chg: 0, aim: [0, 0] })
    g.bullets.push({ id: 7003, by: 1, x: p2.x + 14, y: p2.y, dx: 0, dy: 0, pierce: 0, dmg: 1, kind: 'twin' })
    step(g, {}, {})
    ok(g.players[1].score === 50 && g.players[0].score === 0, 'the shot that kills pays the shooter', `1UP ${g.players[0].score} 2UP ${g.players[1].score}`)
    const ev = g.events.find((e) => e.type === 'kill')
    ok(!!ev && ev.pi === 1, 'the kill event carries its seat', ev ? `pi ${ev.pi}` : 'no kill')
}
// POWER is the studio's single meter, not one per hero
{
    const g = makeGame(0, { players: 2 })
    g.enemies = []
    g.roomData.spawns = []
    g.spawnT = 0
    g.players[0].weapon = 'laser'
    g.players[1].weapon = 'laser'
    g.players[0].invuln = 9999; g.players[1].invuln = 9999
    for (let i = 0; i < 16; i++) { step(g, { fire: true }, {}); g.events.length = 0 }
    const after1 = g.energy
    ok(after1 === CFG.maxEnergy - 2, 'seat 1 LASER burns the shared meter', `${after1}`)
    for (let i = 0; i < 16; i++) { step(g, {}, { fire: true }); g.events.length = 0 }
    ok(g.energy === after1 - 2, 'seat 2 LASER burns the SAME meter', `${g.energy}`)
    // a FIREBOMB paid from the shared meter drains what the partner was saving
    const before = g.energy
    step(g, {}, { bomb: true })
    ok(before - g.energy === CFG.firebombCost, 'the partner can spend the shared POWER on a bomb too', `-${before - g.energy}`)
}
// one hero down is not the end of the show
{
    const g = makeGame(2, { players: 2 })
    for (const q of g.players) q.invuln = 0
    g.ebullets.push({ id: 8801, x: g.players[0].x + 2, y: g.players[0].y, dx: 1, dy: 0, dmg: 1, kind: 'shot' })
    step(g, {}, { my: -1 })
    ok(g.events.some((e) => e.type === 'death' && e.pi === 0) && !g.end, 'seat 1 goes down and the show plays on')
    const y0 = g.players[1].y
    step(g, {}, { my: -1 })
    ok(g.players[1].y < y0, 'the partner keeps playing while seat 1 is down')
    ok(g.end === null, 'no game over while a hero is still standing')
}
// the show only asks when BOTH seats burn their last life (#13305 gap 2:
// then the countdown runs while the room waits — it does not end instantly)
{
    const g = makeGame(2, { players: 2 })
    for (const q of g.players) { q.lives = 1; q.invuln = 0 }
    g.enemies = []
    g.roomData.spawns = []
    g.spawnT = 0
    g.ebullets.push({ id: 8811, x: g.players[0].x + 2, y: g.players[0].y, dx: 0, dy: 0, dmg: 1, kind: 'shot' })
    g.ebullets.push({ id: 8812, x: g.players[1].x + 2, y: g.players[1].y, dx: 0, dy: 0, dmg: 1, kind: 'shot' })
    step(g, {}, {})
    ok(g.players.every((q) => q.deadT > 0), 'both seats drop on the same tick')
    let n = 0
    while (!g.cont && n++ < CFG.deadFreeze + 4) step(g, {}, {})
    ok(g.cont !== null && g.end === null, 'both seats spend their last life — the show asks, it does not end', `n=${n} cont=${g.cont ? 'up' : 'down'} end=${g.end}`)
    ok(g.players.every((q) => q.out), 'both seats are out', g.players.map((q) => q.lives).join('/'))
}
// either hero walking an open door takes the whole cast onward
{
    const g = makeGame(0, { players: 2 })
    g.enemies = []
    g.roomData.spawns = []
    g.spawnT = 0
    step(g, {}, {})
    ok(g.cleared, 'the co-op room falls')
    const ex = exitsOf(g.roomData.gw)[1]
    g.players[1].x = cx(ex.c); g.players[1].y = cy(ex.r)
    step(g, {}, {})
    ok(g.room === 1, 'seat 2 alone walks the exit and the whole arena advances')
    ok(g.players[0].deadT === 0 && !g.players[0].out, 'the idle hero travels to the next room too')
}
// seats never overlap at spawn
{
    const g = makeGame(1, { players: 2 })
    ok(g.players[0].x !== g.players[1].x, 'partners spawn on different tiles', `${g.players[0].x},${g.players[1].x}`)
}
// the co-op autopilot: a partner that speaks ONLY pads still clears the show
{
    const seeds = [0, 1, 2, 3, 4, 5, 6, 7, 8]
    const wins = []
    let badPartner = 0
    for (const seed of seeds) {
        const c = S.planCoop(seed)
        if (c.won) { wins.push(seed); if (c.score2 < 1000) badPartner++ }
    }
    ok(wins.length >= 9, `the co-op autopilot clears the show on ${wins.length}/9 seeds (all nine is the bar)`, `won ${wins.join(',')}`)
    ok(badPartner === 0, 'the partner carries its weight on every win (2UP bank > 0)', `weak partner on ${badPartner} seeds`)
}
// determinism of the co-op replay
{
    const a = S.planCoop(0), b = S.planCoop(0)
    ok(a.won && a.hash === b.hash, 'co-op is deterministic', `${a.hash} vs ${b.hash}`)
    ok(a.hash !== S.plan(0).hash, 'the co-op run differs from the solo pilot (the partner actually moves the show)')
}
// #496 done-when: the run replays from seed + per-player PAD streams
{
    const r = S.planCoop(0)
    ok(r.won, 'the proven co-op run wins')
    const g = makeGame(0, { players: 2 })
    for (const [i1, pad2] of r.script) {
        // seat 1's decision is folded through a pad too — the harness replays
        // nothing but seed + two pad streams per tick
        step(g, S.padToInp(S.inpToPad(i1)), S.padToInp(pad2))
        g.events.length = 0
    }
    ok(stateHash(g) === r.hash, 'seed + per-player pad streams replay hash-for-hash', `${stateHash(g)} vs ${r.hash}`)
    ok(g.end === 'win', 'the pad-stream replay ends where the autopilot ended', `${g.end}`)
}
// #496 the aim stick on THE one pad: analog and digital folds agree
{
    const one = await import(`../src/utils/onePad.js?c=${Date.now()}`)
    const p = one.blankPad()
    ok('ax' in p && 'ay' in p, 'the one pad carries an analog aim vector')
    ok(one.PAD_FIELDS.includes('aimUp') && one.PAD_FIELDS.includes('ax'), 'the pad meta lists the aim fields')
    const a = one.normalizePad({ ax: 1, ay: 0 })
    ok(a.aimRight && !a.aimLeft && !a.aimUp && !a.aimDown, 'ax=1 quantizes to aim-right')
    const d = one.normalizePad({ aimDown: true })
    ok(d.aimDown && d.ay === 0, 'a digital aim press reads without an analog vector')
    ok(one.blankPad().aimUp === false && one.blankPad().aimRight === false, 'the aim stick rests neutral')
    // slot 2's aim is independent of slot 1's
    one.pressSlot(2, 'aimLeft')
    const s2 = one.slotPad(2)
    ok(s2.aimLeft, 'slot 2 carries its own digital aim')
    one.releaseSlot(2, 'aimLeft')
}

// --------------------------------------------------------------- specials ----
// #2032: HEAT-SEEKER and FLAMER — the two guns the original's power-up ladder
// had and this arena didn't. Table, drops, guidance, reach and the seat-law
// that keeps the autopilot out of the fire.
console.log('specials')
{
    ok(WEAPONS.homing && WEAPONS.flame, 'both specials are in the table', Object.keys(WEAPONS).join(','))
    ok(Object.keys(WEAPONS).length === 6 && new Set(Object.values(WEAPONS).map((w) => `${w.interval}|${w.speed}|${w.dmg}|${w.pierce}`)).size === 6, 'each gun is a distinct stat-line', Object.keys(WEAPONS).join(','))
    ok(WEAPONS.homing.name === 'HEAT-SEEKER' && WEAPONS.flame.name === 'FLAMER', 'the HUD names them', `${WEAPONS.homing.name}/${WEAPONS.flame.name}`)
}
// the specials hide in the bonus rounds — HEAT-SEEKER in room 4, FLAMER in
// room 7 — and nowhere else on any board.
{
    let clean = true, detail = ''
    for (const seed of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
        for (let idx = 0; idx < TOTAL_ROOMS; idx++) {
            const got = genRoom(seed, idx).crates.map((k) => k.weapon).filter((w) => w === 'homing' || w === 'flame')
            const want = idx === 3 ? 'homing' : idx === 6 ? 'flame' : null
            if (got.length !== (want ? 1 : 0) || (want && got[0] !== want)) { clean = false; detail = `seed ${seed + 1} room ${idx + 1}: ${got.join(',')}` }
        }
    }
    ok(clean, 'every seed: HEAT-SEEKER only in room 4, FLAMER only in room 7', detail)
}
// missile guidance — locked on the nearest heat at launch, curving at a BOUNDED
// turn rate (guidance, not a tractor beam), constant speed, and a warhead that
// splashes everything near the impact.
{
    const mk = (id, x, y) => ({ id, kind: 'turret', x, y, hp: 9, cd: 9999, wanderT: 0, wdx: 0, wdy: 0, hitT: 0, dir: 1, walk: 0, moving: false, chg: 0, aim: [0, 0] })
    const rig = () => {
        const g = makeGame(7)
        g.enemies = []; g.civilians = []; g.ebullets = []; g.grenades = []; g.crates = []; g.items = []
        g.roomData = { ...g.roomData, spawns: [] }; g.spawnT = 0; g.walls = new Set()
        g.player.invuln = 99999; g.player.weapon = 'homing'
        return g
    }
    const g = rig()
    g.player.x = 200; g.player.y = 140
    g.enemies = [mk(901, 200, 60), mk(902, 170, 140)] // far ahead, closer off the barrel line
    step(g, { fx: 0, fy: -1, fire: true })
    const m = g.bullets.find((b) => b.kind === 'homing')
    ok(!!m, 'the heat-seeker fires a missile', `${g.bullets.length} bullets`)
    ok(g.bullets.filter((b) => b.kind === 'homing').length === 1, 'one missile per shot — the cabinet fired them singly')
    ok(m && m.lock === 902, 'the seeker locks on the nearest heat at launch, not the one in front', `lock=${m && m.lock}`)
    let prevA = Math.atan2(m.dy, m.dx), turned = 0, bounded = true, speedHeld = true, flight = 0
    const seen = []
    while (!m.done && flight < 400) {
        step(g, {}); flight++
        const a = Math.atan2(m.dy, m.dx)
        let d = a - prevA
        while (d > Math.PI) d -= Math.PI * 2
        while (d < -Math.PI) d += Math.PI * 2
        turned = Math.max(turned, Math.abs(d))
        if (Math.abs(d) > MISSILE_TURN + 1e-9) bounded = false
        if (Math.abs(Math.hypot(m.dx, m.dy) - WEAPONS.homing.speed) > 1e-9) speedHeld = false
        prevA = a
        for (const e of g.enemies) if (Math.hypot(e.x - m.x, e.y - m.y) < 7) seen.push(e.id)
        gs_clear(g)
    }
    ok(bounded, `the missile never turns more than ${MISSILE_TURN} rad/tick`, `max ${turned.toFixed(3)}`)
    ok(turned > 0.05, 'the missile really curves onto its lock', `max turn ${turned.toFixed(3)}`)
    ok(speedHeld, 'guidance bends the heading, never the speed')
    ok(seen.includes(902), 'the missile catches the off-line target its lock picked', seen.join(','))
    ok(g.enemies.find((e) => e.id === 902).hp === 7, 'the missile lands its two points of damage', `hp=${g.enemies.find((e) => e.id === 902).hp}`)
    ok(g.enemies.find((e) => e.id === 901).hp === 9, 'a far target feels nothing — the blast is bounded')
    // splash: a second hostile beside the impact takes a point
    const g2 = rig()
    g2.player.x = 200; g2.player.y = 140
    g2.enemies = [mk(911, 200, 90), mk(912, 210, 94)]
    step(g2, { fx: 0, fy: -1, fire: true })
    let f2 = 0
    while (g2.bullets.some((b) => b.kind === 'homing') && f2 < 400) { step(g2, {}); f2++; gs_clear(g2) }
    const pair = g2.enemies.map((e) => e.hp).sort().join(',')
    ok(pair === '7,8', `the warhead splashes: direct hit takes two, a neighbour inside ${MISSILE_BLAST} px takes one`, `hp ${pair}`)
    // fizzle: with no heat to chase the hunt still ends — a missile is ammunition, not a cruise missile
    const g3 = rig()
    g3.roomData = { ...g3.roomData, gw: 40 }
    g3.player.x = 40; g3.player.y = 140 // clear of the exit cell, long east runway
    step(g3, { fx: 1, fy: 0, fire: true })
    let fz = false, f3 = 0
    while (!g3.end && f3 < MISSILE_LIFE + 40 && !fz) {
        step(g3, {})
        if (g3.events.some((e) => e.type === 'missileFizzle')) fz = true
        gs_clear(g3); f3++
    }
    ok(fz, `an unguided hunt dies at MISSILE_LIFE=${MISSILE_LIFE} ticks`, `ticks ${f3}`)
}
function gs_clear(g) { g.events.length = 0 }
// the flamer: a three-pellet puff, eased fans, and a hard reach cap — plus the
// seat-law that keeps the autopilot out of it (it cannot win the lane duels).
{
    const rigF = () => {
        const g = makeGame(7)
        g.enemies = []; g.civilians = []; g.ebullets = []; g.grenades = []; g.crates = []; g.items = []
        g.roomData = { ...g.roomData, spawns: [], gw: 40 }; g.spawnT = 0; g.walls = new Set()
        g.player.invuln = 99999; g.player.weapon = 'flame'
        return g
    }
    const g = rigF()
    g.player.x = 100; g.player.y = 140
    step(g, { fx: 1, fy: 0, fire: true })
    const puffs = g.bullets.filter((b) => b.kind === 'flame')
    ok(puffs.length === 3, 'the flamer breathes three pellets at once', `${puffs.length}`)
    const angs = puffs.map((b) => Math.atan2(b.dy, b.dx)).sort((a, b) => a - b).map((a) => a.toFixed(3))
    ok(Math.abs(parseFloat(angs[0]) + FLAME_FAN) < 1e-9 && angs[1] === '0.000' && Math.abs(parseFloat(angs[2]) - FLAME_FAN) < 1e-9, `the fan is +-${FLAME_FAN} rad`, angs.join(' '))
    const mags = puffs.map((b) => Math.hypot(b.dx, b.dy)).sort((a, b) => a - b).map((v) => v.toFixed(4))
    const wantMags = [WEAPONS.flame.speed * FLAME_SLOW, WEAPONS.flame.speed * FLAME_SLOW, WEAPONS.flame.speed].sort((a, b) => a - b).map((v) => v.toFixed(4))
    ok(mags.join(',') === wantMags.join(','), 'the outer pellets fly eased by FLAME_SLOW, the centre full speed', mags.join(','))
    let t = 0
    while (g.bullets.some((b) => b.kind === 'flame') && t < 100) { step(g, {}); t++; g.events.length = 0 }
    ok(t <= FLAME_LIFE, `fire dies inside FLAME_LIFE=${FLAME_LIFE} ticks`, `${t}`)
    ok(WEAPONS.flame.speed * FLAME_LIFE <= 45.1, 'the reach stays inside ~45 px — short-range by design', `${(WEAPONS.flame.speed * FLAME_LIFE).toFixed(1)} px`)
    const g2 = rigF()
    g2.player.x = 100; g2.player.y = 140
    g2.enemies = [{ id: 921, kind: 'turret', x: 130, y: 140, hp: 9, cd: 9999, wanderT: 0, wdx: 0, wdy: 0, hitT: 0, dir: 1, walk: 0, moving: false, chg: 0, aim: [0, 0] }]
    step(g2, { fx: 1, fy: 0, fire: true })
    let t2 = 0
    while (t2 < 20 && g2.enemies[0].hp === 9) { step(g2, {}); t2++; g2.events.length = 0 }
    ok(g2.enemies[0].hp === 8, 'the flame burns through a body for one point', `hp=${g2.enemies[0].hp}`)
    ok(g2.bullets.some((b) => b.kind === 'flame'), 'and keeps flying — the fire pierces')
}
// the seat-law (#2032): the autopilot never equips the FLAMER — not even when
// stray fire breaks the crate and the dropped barrel lies in its lane. A 45 px
// stream cannot fight the doctrine's lane duels; it stays the human's gun.
{
    let touched = ''
    for (const seed of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
        const r = S.plan(seed)
        const g = makeGame(seed)
        let prev = g.player.weapon
        for (const inp of r.script) {
            step(g, inp); g.events.length = 0
            if (g.player.weapon === 'flame') { touched = touched || `seed ${seed + 1}` }
            if (g.player.weapon !== prev) prev = g.player.weapon
        }
    }
    ok(touched === '', 'no autopilot seat ever equips the FLAMER across the 9-seed sweep', touched)
    const rc = S.planCoop(0)
    const gc = makeGame(0, { players: 2 })
    let cooped = false
    for (const [i1, pad] of rc.script) { step(gc, i1, S.padToInp(pad)); gc.events.length = 0; if (gc.players.some((q) => q.weapon === 'flame')) cooped = true }
    ok(!cooped, 'neither co-op seat equips the FLAMER either')
    // #2491 strengthened: sweep-pinning the seat-law rides route luck — the
    // no-mercy reroute moved the bonus walks so no seed happened to walk the
    // barrel any more, and the old proximity mutant survived a green suite.
    // Probe the law directly: a dropped barrel 12 px east of the seat must
    // send the legs WEST out of the ring; without the wrap, the upgrade run
    // toward the crate walks straight onto it.
    {
        const gsb = makeGame(0)
        const pb = gsb.player
        gsb.items.push({ id: 9101, t: 'weapon', w: 'flame', x: pb.x + 12, y: pb.y })
        const inp = S.decide(gsb)
        ok((inp.mx || 0) === -1, 'the seat steps out of the dropped-barrel ring the moment it is inside', `mx=${inp.mx ?? 0}`)
    }
}

// ----------------------------------------------------------------- pilot ----
console.log('pilot')
{
    // #2007 honest floor: the whole show runs wide boards now, and the
    // DIRECTED stall-break (slide until the goal vector opens, sweep growing
    // while it doesn't) ended every pinned stall. #2491 then took the shields
    // out and the sweep re-measured honestly on the law: all nine seeds win
    // UNshielded, and the deathless matinee moved from {1,5,7} to {7,8} —
    // with zero mercy the opening volley costs first blood on seven boards.
    // #2530's router fix (pathOn re-keyed the BFS prev-map properly, so routes
    // finally walk cell-by-cell instead of straight into chrome) re-laid the
    // lines: matinee is now {1,2,3,5,7} — seed 8 pays first blood twice and
    // seed 1 is back clean. The snake wiring (#13305 gap 1) widened it to
    // {1,5,6,7} (2027-01-02, mini): the pin keeps 1 and 7 as the proof seeds.
    // The tank wiring (#13305 gap 1) narrowed it to {3,7,8} (2027-01-02,
    // mini): the tank's push in rooms 5/7 takes first blood on seeds 1, 5
    // and 6 — the pin keeps 7 and 8 as the proof seeds (7 has survived every
    // re-lay era). If a future change loses one again, update this
    // pin AND the README together, Pong's seed 25 style.
    const wins = [], deathless = []
    const scores = []
    for (const seed of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
        const r = S.plan(seed)
        if (r.won) { wins.push(seed); if (r.deaths === 0) deathless.push(seed) }
        scores[seed] = r.score
        console.log(`  seed ${seed}: ${r.won ? 'WON' : 'lost'} deaths=${r.deaths} score=${r.score}`)
    }
    ok(wins.length === 9, 'pilot clears all 9 seeds unshielded — zero mercy, zero losses', `won ${wins.join(',')}`)
    ok(deathless.includes(7) && deathless.includes(8), 'seeds 7 and 8 prove the deathless matinee under zero mercy', `deathless ${deathless.join(',')}`)
    // #2491 lane-sound duel pays on seed 2's line (#2542): since #2540's router
    // re-key the deaf-duel mutant no longer LOSES seed 4 (the route re-walks
    // itself), so the fatal seed-4 witness went stale and the mutant survived.
    // The doctrine still earns its keep: switching the branch off forfeits 700
    // pts on seed 2. Pin the payment so the mutant dies again; update this pin
    // AND the README together, Pong's seed 25 style. Prize floor (#scout-r1)
    // re-based the line: the same route now walks over prizes, 27900 -> 62970
    // (+7x5010), deaf still 62270 (measured 2026-12-26). The train wiring
    // (#13305 stage 3) re-based the line again: the re-laid route climbs
    // 62970 -> 63295 (+325) under the wired rooms — the deaf variant still
    // forfeits (its line cannot pay this pin, and the tick-1775 shape pin goes
    // red on it too), measured 2027-01-02, mini. The snake wiring (#13305 gap
    // 1) re-based it once more: 63295 -> 63495 (+200) under the wired rooms,
    // measured 2027-01-02, mini — and the matinee widened to {1,5,6,7} with
    // the snakes in rooms 2/4 (seeds 5 and 6 joined the deathless set; 1 and
    // 7 still prove it). The tank wiring (#13305 gap 1) re-based it once
    // more: 63495 -> 58835 (-4660) — the tank's push in rooms 5/7 re-lays
    // the late-show combat (the pilot's duel payment sits in the early rooms
    // and is untouched — the tick-2310 duel pin still passes as written),
    // measured 2027-01-02, mini.
    ok(scores[2] === 58835, 'seed 2 pays the lane-sound duel (the deaf variant forfeits 700)', `score=${scores[2]}`)
    // #2530 roll-seed regression gate: the audit (scripts/qa-smash-seeds.mjs)
    // found 25 seeds where the autopilot froze forever on random-roll games.
    // These are the seeds the fixes un-wedged — none may stall again:
    // score/room/lives/weapon must not freeze >12k ticks before the game ends.
    // 84 is the issue's own seam-wedge case; 20 joined with the goal-progress
    // stall detector (ping-pong roam: the 24-tick displacement window never
    // armed the router because the body travelled big chords toward nothing);
    // 53 joined with the cleared-room barrel ring (the exit walk and the #2032
    // flame-barrel avoid law fought over the barrel's own cell forever).
    {
        const FIXED = [17, 18, 19, 20, 23, 28, 30, 32, 34, 41, 43, 44, 47, 48, 53, 54, 55, 57, 60, 62, 65, 66, 73, 84, 86, 92, 95]
        const wedged = []
        for (const seed of FIXED) {
            const gs = S.makeGame(seed)
            let sig = '', frozen = 0
            while (!gs.end && gs.tick < 45000) {
                const inp = S.decide(gs)
                S.step(gs, inp)
                gs.events.length = 0
                const s = `${gs.score}|${gs.room}|${gs.lives}|${gs.weapon}`
                if (s !== sig) { sig = s; frozen = 0 } else frozen++
                if (frozen > 12000) break
            }
            if (!gs.end && frozen > 12000) wedged.push(seed)
        }
        ok(!wedged.length, 'roll seeds #2530: the un-wedged autopilot seeds never stall (27 seeds, 45k cap)', `wedged ${wedged.join(',')}`)
    }
    // #2491 lane-sound duel — replay pin. The sweep used to catch a deaf-duel
    // mutant by luck of route: seed 4 walked onto the (12,10) chrome corner and
    // stood there under the turret's throw. #2540 re-laid the routes, seed 4
    // stopped walking there, and the mutant survived the sweep (63/64, 2026-11-17).
    // The law is not dead — it still drives the seat where the new lines bring it
    // to a walled row — so pin two live ticks where the branch is load-bearing
    // (measured at tip 24869f7: seed 1 heavy#853, seed 2 heavy#305). Shape is
    // re-derived from the live state, never from text. If routes re-lay again,
    // move these ticks with the matinee pins, README and all. #2530 roam fix
    // (dry-crate shoot + paid commit release) re-laid seed 1's approach ~400
    // ticks early: the duel now drives ticks 3401-3486, pin at 3420 (measured
    // studio 2026-11-17; seed 2's line is byte-identical). The prize floor
    // (#scout-r1) shifted the item-id stream (prizes take ids at loadRoom),
    // so the pinned threat ids moved with it — ticks and answers are unchanged
    // (re-measured 2026-12-26: seed 1 heavy#881, seed 2 heavy#325). The power
    // floor (#11680) adds one item per room to the loadRoom stream, so the
    // ids moved again with the rooms entered — seed 1 in room 7: +8, seed 2 in
    // room 5: +6 (re-measured 2026-12-27: seed 1 heavy#889, seed 2 heavy#331;
    // ticks and answers unchanged — the route is byte-identical, seed 2's line
    // still pays exactly 62970). The blades crate (#13238 scout r2) adds one
    // crate to each bonus board: seed 2's line only shifts ids again (+1:
    // heavy#332, tick 1775 still inside its window), but seed 1's approach
    // re-laid — the duel now drives ~3445-3460 and the window is short, so the
    // pin sits mid-verified-run at 3450 on heavy#892 (re-measured through the
    // gate's own path 2027-01-01, slot c scout r2: 3445/3450/3460 drive,
    // 3370 and 3500 do not). The train wiring (#13305 stage 3) re-laid seed
    // 1's line once more — the duel now drives a short window at ~3295-3296
    // on heavy#859 and the pin sits at 3296 (re-measured through the gate's
    // own path 2027-01-02, mini: one pass over the whole 5159-tick line —
    // 3295/3296 are the only shape+drive pair it holds; seed 2's 1775/#332
    // is untouched, its duel sits in the early rooms the wiring never
    // reaches). The snake wiring (#13305 gap 1) re-laid seed 1's line once
    // more and the witness went stale: one pass over the whole line finds NO
    // shape+drive pair left on it — the snakes in rooms 2/4 route the seat
    // away from the walled row the duel drove. The payment seed carries the
    // pin: seed 2's duel re-laid to heavy#424 driving ticks 2301-2319 (a
    // 19-tick window, the widest the line has held) and the pin sits mid-run
    // at 2310 (re-measured through the gate's own path 2027-01-02, mini: one
    // pass over the whole line; the deaf variant's line diverges before the
    // window and cannot pay it).
    {
        const { q8: q8d, los: losd } = await import('../src/games/SmashTV/sim.js')
        for (const [seed, T, tid] of [[2, 2310, 424]]) {
            const gs = S.makeGame(seed)
            while (!gs.end && gs.tick < T) { S.step(gs, S.decide(gs)); gs.events.length = 0 }
            const p = gs.player
            const t = gs.enemies.find((e) => e.id === tid && !e.dead)
            let drives = false
            if (t) {
                const dx = t.x - p.x, dy = t.y - p.y
                const [qx, qy] = q8d(dx, dy)
                const shape = Math.abs(qx) > Math.abs(qy) && !losd(gs, p.x, t.y, t.x, t.y) && losd(gs, t.x, p.y, t.x, t.y)
                const inp = S.decide(gs)
                drives = shape && (inp.mx || 0) === Math.sign(dx) && (inp.my || 0) === 0
            }
            ok(drives, `#2491: the lane-sound duel still drives the seat at seed ${seed} tick ${T} (shape live, answer takes the open column)`)
        }
    }
}

// ------------------------------------------------------------- varisize ----
// #1973: big rooms are bigger than the screen — and the sim really lets you
// use the extra floor. #2007: the WHOLE show is big now. #2024: that includes
// THE ANNOUNCER — and his framing got stronger, not looser: see the host law
// below. (The camera itself is renderer; its pins read the file.)
console.log('varisize')
{
    for (let idx = 0; idx < TOTAL_ROOMS; idx++) {
        const want = BIG_ROOMS.has(idx) ? GW_BIG : GW
        ok(genRoom(0, idx).gw === want, `room ${idx + 1} boards ${want} cols`)
    }
    // #2024: the WHOLE show boards wide — the finale included.
    ok(BIG_ROOMS.size === TOTAL_ROOMS && [...BIG_ROOMS].every((i) => i >= 0 && i < TOTAL_ROOMS),
        'the whole show runs the wide board — finale included', [...BIG_ROOMS].sort((a, b) => a - b).join(','))
    ok(roomGw(TOTAL_ROOMS - 1) === GW_BIG, 'THE ANNOUNCER boards wide with the show (#2024)')
    ok(startColOf(GW) === START.c && startColOf(GW_BIG) === GW_BIG / 2, 'each board spawns at its own lower middle')
    ok(makeGame(0).player.x === cx(startColOf(GW_BIG)), 'the show opens on the middle of a wide board', `${makeGame(0).player.x}`)
    const big = genRoom(0, 4)
    const wallSet = new Set(big.walls.map(([c, r]) => `${c},${r}`))
    ok(big.walls.every(([c, r]) => wallSet.has(`${big.gw - 1 - c},${r}`)), 'the big-room pattern mirrors across the wider board')
    ok(exitsOf(GW_BIG).find((e) => e.side === 'right').c === GW_BIG - 1, 'the big room opens its right door on its far border')
    ok(exitsOf(GW).find((e) => e.side === 'right').c === GW - 1, 'standard rooms keep the screen-edge door')

    // walk the room ladder into room 5 (each hop: fall the room, take the up door)
    const gs = makeGame(0)
    for (let target = 1; target <= 4; target++) {
        gs.enemies = []; gs.roomData.spawns = []; gs.spawnT = 0; gs.bonusT = 0
        step(gs, {}); gs.events.length = 0
        const up = exitsOf(gs.roomData.gw).find((e) => e.side === 'up')
        gs.player.x = cx(up.c); gs.player.y = cy(up.r)
        step(gs, {})
        ok(gs.room === target, `ladder hop into room ${target + 1}`)
        gs.events.length = 0
    }
    ok(gs.roomData.gw === GW_BIG, 'room 5 really runs 24 columns', `${gs.roomData.gw}`)

    // the hero crosses the old screen line and the far border holds
    gs.enemies = []; gs.roomData.spawns = []; gs.spawnT = 1e9
    gs.player.invuln = 1e9
    let maxX = gs.player.x
    for (let i = 0; i < 900; i++) { step(gs, { mx: 1, my: 0 }); maxX = Math.max(maxX, gs.player.x); gs.events.length = 0 }
    ok(maxX > CW, 'the hero walks past the old screen edge inside the big room', `x ${maxX.toFixed(0)}`)
    ok(maxX <= GW_BIG * CELL - CFG.playerR - 4, 'the far border still holds the board', `x ${maxX.toFixed(0)}`)
    gs.events.length = 0

    // a twin shot crosses the screen line too and only dies at the far wall
    const gs2 = gs
    gs2.bullets.push({ id: 7777, x: 250, y: cy(1), dx: 3, dy: 0, pierce: 0, dmg: 1, kind: 'twin', by: 0 })
    let pastScreen = false, survived = false
    for (let i = 0; i < 80 && gs2.bullets.length; i++) {
        step(gs2, {})
        const b = gs2.bullets.find((x) => x.id === 7777)
        if (b) { if (b.x > 256) { pastScreen = true; survived = true } }
        gs2.events.length = 0
    }
    ok(pastScreen && survived, 'shots fly past the screen line on the wider board')

    // the far door really takes the show onward
    gs2.cleared = true
    gs2.player.x = cx(GW_BIG - 1); gs2.player.y = cy(6)
    step(gs2, {})
    ok(gs2.room === 5, 'walking the FAR door of a big room advances the show', `room ${gs2.room}`)

    // the renderer carries the camera (source pins — the pan lives in index.jsx;
    // #1978 moved the re-rounding out: the cast mid sets a float target, camPan
    // steps it uniformly, and the rounded value is all the arena sees)
    const IDX = readFileSync('src/games/SmashTV/index.jsx', 'utf8')
    ok(IDX.includes('ctx.translate(-camX, 0)'), 'the arena renders through a camera pan')
    ok(/const want0 = Math\.max\(0, Math\.min\(mid - CW \/ 2, camBoard - CW\)\)/.test(IDX) && /want = Math\.max\(0, Math\.min\(mid \+ camLead\(leadDx, bd\) - CW \/ 2, camBoard - CW\)\)/.test(IDX), 'camX centres the live cast and clamps at the board edges', '')
    ok(IDX.includes('camPan(camF, want)'), 'the pan obeys the uniform-step law')
    ok(IDX.includes('camX = Math.round(camF)'), 'the pan lands on whole pixels')
}

// ----------------------------------------------------------------- slack ----
console.log('slack')
{
    const r = S.plan(1, { slack: true })
    ok(r.won, 'the show is still won with one fewer crate per room and zero energy cells', `deaths=${r.deaths}`)
    // #2491: the slack floor spans the whole documented slack band (seeds
    // 0-2, README) — and the dry-tank reload doctrine is slack-proven here:
    // with zero energy cells, a laser pilot that never goes back for fuel
    // strands at the finale.
    for (const s of [0, 2]) {
        const rs = S.plan(s, { slack: true })
        ok(rs.won, `slack seed ${s} still wins on the stripped boards`, `deaths=${rs.deaths}`)
    }
}

// ---------------------------------------------------------------- ledger ----
console.log('ledger')
{
    const r = S.plan(0)
    const gs = makeGame(0)
    let ledger = 0
    for (const inp of r.script) {
        step(gs, inp)
        for (const e of gs.events) if (e.type === 'score') ledger += e.pts
        gs.events.length = 0
    }
    ok(ledger === r.gs.score, 'final score equals the sum of scored events', `${ledger} vs ${r.gs.score}`)
}

// ---------------------------------------------------------- determinism ----
console.log('determinism')
{
    const a = S.plan(0), b = S.plan(0)
    ok(a.hash === b.hash, 'same seed replays identically', `${a.hash} vs ${b.hash}`)
}

// ------------------------------------------------------------- gore (#2044) ----
console.log('gore')
{
    // #2044: the bonus-round splatter spec. The cabinet's crowd-kills SPLAT:
    // multi-pixel red chunks with a bone chip, a heavier arc than sparks, a
    // lifetime long enough to read the flight, and a floor stain that dries.
    const mkRng = (seed) => { let v = seed; return () => { v = (Math.imul(v, 1103515245) + 12345) & 0x7fffffff; return v / 0x7fffffff } }
    const gibs = goreSet(mkRng(42))
    ok(gibs.length === 7, 'a bonus kill comes apart into seven gibs', `${gibs.length}`)
    ok(gibs.every((p) => p.w * p.h >= 2), 'every gib is MULTI-pixel — never a burst spark', gibs.map((p) => `${p.w}x${p.h}`).join(' '))
    const cols = new Set(gibs.map((p) => p.col))
    ok([...cols].filter((c) => c === '#c81f2f' || c === '#e8464a' || c === '#a01824').length >= 2, 'the gore runs a two-tone red palette', [...cols].join(' '))
    ok(cols.has('#f0e6d8'), 'one bone chip reads against the red')
    ok(gibs.every((p) => p.grav === GORE_GRAV && GORE_GRAV > 0.18), 'gibs fall heavier than the casing sparks', `g=${GORE_GRAV}`)
    ok(gibs.every((p) => Math.abs(p.vx) <= 2.6 && p.vy >= -3.2 && p.vy <= 2.0), 'the launch speeds stay bounded', gibs.map((p) => `${p.vx.toFixed(1)},${p.vy.toFixed(1)}`).join(' '))
    ok(JSON.stringify(goreSet(mkRng(7))) === JSON.stringify(goreSet(mkRng(7))), 'the splatter set is deterministic by rng')
    ok(GORE_TICKS > 20, 'gibs live longer than a spark so the arc reads', `${GORE_TICKS}`)
    ok(stainRadius(0) === 3 && stainRadius(3) === 6 && stainRadius(99) === 6, 'the floor stain grows with the combo and caps', `${stainRadius(0)}..${stainRadius(3)}`)
    ok(STAIN_TICKS >= 60, 'stains dry slowly — the round keeps its litter', `${STAIN_TICKS}`)
    // presentation-only wiring, pinned at source: the civKill handler splats,
    // the old blue spark is gone, and a room change scrubs the floor.
    const SRC = readFileSync('src/games/SmashTV/index.jsx', 'utf8')
    ok(/'civKill'[\s\S]{0,700}goreSet\(\)/.test(SRC), 'the civKill event spawns the gibs')
    ok(/'civKill'[\s\S]{0,700}stains\.push/.test(SRC), 'the civKill event leaves a stain')
    ok(!/'civKill'[\s\S]{0,700}burst\(e\.x, e\.y, 6, '#8fb0ff'\)/.test(SRC), 'the blue spark is retired — gore replaced it')
    ok(/'advance'[\s\S]{0,160}stains\.length = 0/.test(SRC), 'the next room opens on a clean floor')
}

// ------------------------------------------------------ scorch (#4722) ----
console.log('scorch')
{
    // #4722: a droid wreck burns the studio floor. The gore family (#2044) paints
    // organic crowd-kills; every MACHINE kill used to leave the floor bare once the
    // 20-tick spark burst faded — a walkcam's kill site read as an unpainted grey
    // tile. A scorch is the machine branch: charred core + cinders, kind-scaled,
    // cooled over SCORCH_TICKS. Pure + deterministic (like goreSet) so it pins here.
    const mkRng = (seed) => { let v = seed; return () => { v = (Math.imul(v, 1103515245) + 12345) & 0x7fffffff; return v / 0x7fffffff } }
    const sc = scorchSet(mkRng(11))
    ok(sc.length >= 8, 'a wreck scorches with a core and a cinder sprinkle', `${sc.length} marks`)
    ok(sc.every((m) => m.w >= 1 && m.h >= 1), 'every scorch mark is on the pixel grid', sc.map((m) => `${m.w}x${m.h}`).join(' '))
    ok(sc[0].w >= 3 && sc[0].h >= 3, 'the charred core is a chunk, not a spark', `${sc[0].w}x${sc[0].h}`)
    ok(JSON.stringify(scorchSet(mkRng(7))) === JSON.stringify(scorchSet(mkRng(7))), 'the scorch set is deterministic by rng')
    ok(scorchSet(mkRng(3)).slice(5).length >= 3, 'the cinder count stays in the 3–5 sprinkle')
    // the char palette reads cold-to-warm: a black core with spent emitters.
    const sCols = new Set(sc.map((m) => m.col))
    ok(sCols.has('#0c0910'), 'the burn carries a charred-black core')
    ok([...sCols].some((c) => c === '#9a4418' || c === '#7a3312'), 'spent emitters glow on the char edge')
    // kind weight: heavier droids scorch wider, walkcam/runner stays a smudge.
    ok(scorchSize('walkcam', false) === 1 && scorchSize('runner', false) === 1, 'a light droid leaves a smudge')
    ok(scorchSize('turret', false) === 2 && scorchSize('heavy', false) === 3, 'the heavies burn a wider dish', `${scorchSize('turret', false)}→${scorchSize('heavy', false)}`)
    ok(scorchSize('walkcam', true) === 2 && scorchSize('boss', false) === 3, 'a boss add scorches wider than a solo runner')
    ok(SCORCH_TICKS >= 60, 'the burn cools slowly — the room keeps its scars', `${SCORCH_TICKS}`)
    // presentation-only wiring, pinned at source: the kill event stamps the scorch,
    // it draws at floor level (under the wreck), and a room change scrubs it.
    const SRC4722 = readFileSync('src/games/SmashTV/index.jsx', 'utf8')
    ok(/'kill'[\s\S]{0,900}scorchSet\(\)/.test(SRC4722), 'the kill event stamps a scorch set')
    ok(/'kill'[\s\S]{0,900}scorches\.push/.test(SRC4722), 'the kill event parks the scorch on the draw layer')
    ok(/drawScorches\(\)/.test(SRC4722), 'the floor draws the scorch marks')
    ok(/drawStains\(\)[\s\S]{0,120}drawScorches\(\)/.test(SRC4722), 'the scorch draws at floor level, under everything')
    ok(/'advance'[\s\S]{0,200}scorches\.length = 0/.test(SRC4722), 'the next room opens on a clean floor (scorches too)')
    // the walkcam — the exact corpse the issue named — must be covered by a stamp.
    ok(scorchSize('walkcam', false) >= 1, 'the walkcam wreck (the #4722 corpse) gets its scorch')
}

// --------------------------------------------------- death-gib (#4725) ----
console.log('death-gib')
{
    // #4725: the cabinet's gore was systemic — every kill blew the contestant
    // apart — but #2044 dressed only the bonus crowd. Two families now close the
    // language: hardware sprays steel (walkcam loses its lens too), the seats and
    // the crowd bleed red, and the palettes never mix.
    const mkRng = (seed) => { let v = seed; return () => { v = (Math.imul(v, 1103515245) + 12345) & 0x7fffffff; return v / 0x7fffffff } }
    const shards = shardSet(mkRng(5))
    ok(shards.length === 7, 'a droid comes apart into seven parts', `${shards.length}`)
    ok(shards.every((p) => p.w * p.h >= 2), 'every shard is MULTI-pixel — never a burst spark', shards.map((p) => `${p.w}x${p.h}`).join(' '))
    const scols = new Set(shards.map((p) => p.col))
    ok(scols.size >= 4, 'steel reads in more than one tone', [...scols].join(' '))
    ok([...scols].every((c) => SHARD_COLS.includes(c)), 'the shard set derives its palette from SHARD_COLS', [...scols].join(' '))
    ok(goreSet(mkRng(5)).every((p) => GORE_COLS.includes(p.col)), 'the gore set derives its palette from GORE_COLS')
    ok(!SHARD_COLS.some((c) => GORE_COLS.includes(c)), 'hardware does not bleed — the two families are disjoint', `${SHARD_COLS.length} steel vs ${GORE_COLS.length} red`)
    ok(!shards.some((p) => p.col === LENS_COL), 'no lens chip unless a lens died')
    const withLens = shardSet(mkRng(5), true)
    ok(withLens.length === 8 && withLens[7].col === LENS_COL, 'the walkcam skews exactly one glass lens chip', `${withLens.length}`)
    ok(withLens[7].w * withLens[7].h >= 2, 'the lens chip is multi-pixel too')
    ok(shards.every((p) => p.grav === SHARD_GRAV && SHARD_GRAV > 0.18 && SHARD_GRAV < GORE_GRAV), 'shards fall between sparks and gore', `g=${SHARD_GRAV}`)
    ok(shards.every((p) => Math.abs(p.vx) <= 3 && p.vy >= -4 && p.vy <= 2.4), 'the fling stays bounded', shards.map((p) => `${p.vx.toFixed(1)},${p.vy.toFixed(1)}`).join(' '))
    ok(JSON.stringify(shardSet(mkRng(9), true)) === JSON.stringify(shardSet(mkRng(9), true)), 'the break-up set is deterministic by rng')
    ok(SHARD_TICKS >= 20 && SHARD_TICKS < GORE_TICKS, 'plates skitter and settle sooner than meat lands', `${SHARD_TICKS} < ${GORE_TICKS}`)
    // presentation-only wiring, pinned at source. The region lesson from #4718:
    // extract each handler and judge INSIDE it — a whole-file check rides another
    // handler's identical line (the kill region would pass on civKill's goreSet).
    const SRC = readFileSync('src/games/SmashTV/index.jsx', 'utf8')
    const killR = SRC.match(/e\.type === 'kill'\) \{([\s\S]*?)\n\s*\} else if \(e\.type === 'civKill'/)
    ok(!!killR, 'the kill handler reads as a region')
    if (killR) {
        const R = killR[1]
        ok(R.includes('shardSet('), 'every droid kill sprays the steel set')
        ok(/shardSet\(\s*[^)]*walkcam/.test(R), 'the lens rides the shardSet call itself, not just the audio')
        ok(!R.includes('goreSet('), 'the kill handler never calls the crowd family')
        ok(!GORE_COLS.some((c) => R.includes(c)), 'no blood colour appears in a droid death', GORE_COLS.join(' '))
        ok(R.includes("'boss' ?") || R.includes("kind === 'boss'"), "the host keeps his own explosion branch")
    }
    const deathR = SRC.match(/e\.type === 'death'\) \{([\s\S]*?)\n\s*\}/)
    ok(!!deathR, 'the death handler reads as a region')
    if (deathR) {
        ok(deathR[1].includes('goreSet()'), "the seat's own death bursts the red set")
        ok(deathR[1].includes('stains.push'), "the fallen contestant leaves a stain")
        ok(/gs\.players\[e\.pi/.test(deathR[1]), 'the burst rides the DEAD seat, not whoever holds the gun')
    }
    const civR = SRC.match(/e\.type === 'civKill'\) \{([\s\S]*?)\n\s*\} else if/)
    ok(!!civR, 'the civKill handler reads as a region')
    if (civR) {
        ok(civR[1].includes('goreSet()'), 'the crowd still splats red')
        ok(!civR[1].includes('shardSet('), 'steel never appears in a crowd splat')
        ok(!SHARD_COLS.some((c) => civR[1].includes(c)), 'no steel colour joins the bonus-round family', SHARD_COLS.join(' '))
    }
    ok(/goreFx: \(\) => \(\{[^]{0,400}metal/.test(SRC) && /goreFx: \(\) => \(\{[^]{0,400}red:/.test(SRC), 'the DEV hook reports both families for the live gates')
}

// ---------------------------------------------------------- polish (#1978) ----
console.log('polish')
{
    // 1) uniform pan (#1978). Measured on the old camera: a 1.2 px/tick walk
    // stepped the world 1,1,2 px and the hero screen-stuttered backwards a
    // pixel every fifth tick. Walk the law at hero speed: the world may never
    // hop more than 1 px in a frame, never step against the walk, and still
    // cross the whole extra board.
    let f = 72, prev = 72, hops = 0, back = 0, moved = 0
    for (let t = 0; t <= 160; t++) {
        f = camPan(f, Math.min(128, 72 + t * 1.2)) // CFG.playerSpeed, clamped board
        const x = Math.round(f)
        if (x - prev > 1) hops++
        if (x < prev) back++
        moved += x - prev
        prev = x
    }
    ok(hops === 0, 'a hero-speed walk never hops the world more than 1 px/frame', `hops=${hops}`)
    ok(back === 0, 'the pan is monotone with the walk — no backwards stutter')
    ok(moved >= 56, 'the pan still travels the whole extra board', `${moved}px`)
    ok(camPan(0, 40) === 40 && CAM_SNAP === 24, 'a board-sized jump snaps through — rooms and respawns do not pan')
    ok(camPan(100, 100.6) === 100.6, 'sub-pixel catch-up lands exactly (no oscillation)')
    ok(camPan(100, 130) === 130 && camPan(100, 120) === 101, 'snap past CAM_SNAP, one px step inside it', `${camPan(100, 120)}`)
    ok(CAM_PAN === 1, 'the pan cap is one pixel', `${CAM_PAN}`)

    // 2) cross-screen door confirm: on a wide board every door can be a walk
    // away when the room falls; the near-door blip alone read the same as the
    // cabinet's. The far case answers with the two-tone clank over noise.
    ok(FAR_EXIT_PX >= 64 && FAR_EXIT_PX <= 128, 'the confirm distance is a real walk, not the whole board', `${FAR_EXIT_PX}`)
    const doors = exitsOf(GW_BIG).map((d) => ({ x: d.c * 16 + 8, y: 24 + d.r * 16 + 8 }))
    ok(farExitPx(264, 176, doors) > FAR_EXIT_PX, 'mid-board on a wide room, every door is a walk away', farExitPx(264, 176, doors).toFixed(0))
    ok(farExitPx(200, 192, doors) <= FAR_EXIT_PX, 'at the spawn the near door keeps the light blip', farExitPx(200, 192, doors).toFixed(0))
    ok(SHUTTER_CONFIRM.notes.length === 2 && SHUTTER_CONFIRM.noise > 0, 'the confirm is a two-tone clank over noise, not one blip')
    const SRC2 = readFileSync('src/games/SmashTV/index.jsx', 'utf8')
    ok(/'clear'[\s\S]{0,900}farExitPx\(q\.x, q\.y, doors\) > FAR_EXIT_PX/.test(SRC2), 'the room-clear handler carries the far-door confirm')

    // 3) off-screen markers: spawns, threats and the bonus crowd past the edge
    // borrow the game's own colours so the chip reads without a tutorial.
    ok(markSide(10, 72, 256) === -1 && markSide(330, 72, 256) === 1 && markSide(200, 72, 256) === 0, 'markSide maps board x to the frame edge', `${markSide(10, 72, 256)},${markSide(330, 72, 256)},${markSide(200, 72, 256)}`)
    ok(MARK.spawn === '#ffd23f' && MARK.enemy === '#ff5d5d' && MARK.civ === '#8fff9f', 'the markers reuse the telegraph, kill and exit colours')
    ok(SRC2.includes('edgeMarks(marks, camX - zOver, CW / zs)'), 'the renderer stamps the edge chips through the budget filter')
    ok(SRC2.includes("en.kind !== 'boss'"), 'the host is exempt — the host law already keeps him framed')

    // 3a′) #2089 — the edge budget spends itself on the UNSEEN. The old code
    // capped the raw mark list at six before filtering by side, so a mark
    // already in frame ate a slot and printed nothing while an off-screen
    // threat could be truncated with no chip. Across nine seeds that wasted
    // 70% of the budget and dropped 2,584 far-half threat-ticks. The law
    // (edgeMarks) filters to the off-screen set first, then ranks live
    // threats ahead of the bonus crowd ahead of the spawn cells.
    ok(MARK_CAP >= 6, 'the edge keeps room for a crowd', `${MARK_CAP}`)
    // a mark already inside the frame never earns a chip and must not spend one
    ok(edgeMarks([{ x: 200, y: 100, kind: 'enemy' }], 72, 256).length === 0, 'an in-frame mark spends no edge slot')
    ok(edgeMarks([{ x: 10, y: 100, kind: 'enemy' }], 72, 256)[0]?.side === -1, 'a left threat stamps the left edge')
    ok(edgeMarks([{ x: 330, y: 100, kind: 'enemy' }], 72, 256)[0]?.side === 1, 'a right threat stamps the right edge')
    // THE regression: visible marks used to fill the six-cap and starve the one
    // off-screen threat. Filter-first keeps it, whatever the visible count.
    {
        const crowd = []
        for (let i = 0; i < 10; i++) crowd.push({ x: 80 + i, y: 60 + i, kind: 'spawn' }) // all inside [72,328]
        crowd.push({ x: 340, y: 100, kind: 'enemy' }) // far-right threat
        const kept = edgeMarks(crowd, 72, 256)
        ok(kept.length === 1 && kept[0].kind === 'enemy' && kept[0].side === 1, 'a lone far-half threat survives a frame full of visible marks', `${kept.length}:${kept[0] && kept[0].kind}`)
    }
    // when the crowd is bigger than the cap, live threats claim the edge first,
    // then the bonus targets, then the anticipatory spawn cells.
    {
        const many = []
        for (let i = 0; i < MARK_CAP + 2; i++) many.push({ x: 400 + i, y: 60 + i, kind: 'spawn' })
        many.push({ x: 420, y: 120, kind: 'enemy' }, { x: 421, y: 140, kind: 'civ' })
        const kept = edgeMarks(many, 72, 256)
        ok(kept.length === MARK_CAP, 'the budget caps the crowd at MARK_CAP', `${kept.length}`)
        ok(kept[0].kind === 'enemy' && kept[1].kind === 'civ', 'threats outrank the bonus crowd and spawn cells', kept.map((k) => k.kind).join(','))
        ok(kept.every((k) => markSide(k.x, 72, 256)), 'every chip spent marks something actually off-screen')
    }
    // live proof across the nine seeds: replay the pilot, replicate the camera,
    // and confirm no off-screen threat-tick is dropped from the edge budget —
    // the far-half readability the audit measured at 2,584 lost ticks before.
    {
        const camOf = (g) => {
            const bw = g.roomData.gw * CELL
            const live = g.players.filter((q) => q.deadT === 0 && !q.out)
            const seats = live.length ? live : g.players
            const mid = seats.reduce((s, q) => s + q.x, 0) / seats.length
            return Math.max(0, Math.min(Math.round(mid - CW / 2), bw - CW))
        }
        let dropped = 0, marked = 0
        for (let seed = 0; seed < 9; seed++) {
            const r = S.plan(seed)
            const gs = makeGame(seed)
            for (const inp of r.script) {
                step(gs, inp); gs.events.length = 0
                if (gs.roomData.gw * CELL <= CW) continue
                const cam = camOf(gs)
                const marks = []
                for (const s of gs.roomData.spawns) marks.push({ x: s.c * CELL + 8, y: HUD_H + s.r * CELL + 8, kind: 'spawn' })
                for (const en of gs.enemies) if (en.kind !== 'boss') marks.push({ x: en.x, y: en.y, kind: 'enemy' })
                if (gs.roomData.bonus) for (const v of gs.civilians) marks.push({ x: v.x, y: v.y, kind: 'civ' })
                const kept = new Set(edgeMarks(marks, cam, CW).map((m) => `${Math.round(m.x)},${Math.round(m.y)}`))
                for (const m of marks) {
                    if (!markSide(m.x, cam, CW)) continue
                    if (kept.has(`${Math.round(m.x)},${Math.round(m.y)}`)) marked++
                    else if (m.kind === 'enemy') dropped++
                }
            }
        }
        ok(dropped === 0 && marked > 20000, `no far-half threat is dropped from the edge budget (${marked} chips, ${dropped} dropped across 9 seeds)`, JSON.stringify({ marked, dropped }))
    }

    // 3b) #2028 the add-entry cue: the host throws adds anywhere on the wide
    // studio, so with the camera clamped they can materialize OFF frame — the
    // spawn ring pulses on empty unseen floor. A thrown add past the edge gets
    // its own taller spawn-yellow flare, and the sim really does throw them
    // past the frame (the cue is needed, not decorative).
    ok(SPAWN_CUE > 0, 'the add-entry flare has a window', `${SPAWN_CUE}`)
    ok(edgeRow(HUD_H - 40, HUD_H, CH) === HUD_H + 8 && edgeRow(CH + 40, HUD_H, CH) === CH - 8 && edgeRow(HUD_H + 30, HUD_H, CH) === HUD_H + 30, 'edgeRow clamps a cue into the HUD-safe band')
    ok(SRC2.includes('spawnCues.push') && SRC2.includes('SPAWN_CUE'), 'the renderer arms the add-entry flare')
    ok(SRC2.includes('markSide(cu.x, camX - zOver, CW / zs)'), 'the flare re-reads its edge each frame — panning onto the add kills it')
    {
        // drive the finale with the hero pinned at the far edge; the host law
        // keeps HIM framed, but the adds spawn across the whole board. Count
        // how many materialize outside the camera window — the audit claim.
        const camOf = (g) => {
            const bw = g.roomData.gw * CELL
            const live = g.players.filter((q) => q.deadT === 0 && !q.out)
            const mid = live.length ? live.reduce((s, q) => s + q.x, 0) / live.length : bw / 2
            return Math.max(0, Math.min(Math.round(mid - CW / 2), bw - CW))
        }
        let offCam = 0, onCam = 0
        for (let seed = 0; seed < 4; seed++) {
            const gs = makeGame(seed)
            for (let t = 1; t <= TOTAL_ROOMS - 1; t++) {
                gs.enemies = []; gs.roomData.spawns = []; gs.spawnT = 0; gs.bonusT = 0
                step(gs, {}); gs.events.length = 0
                gs.player.x = cx(Math.floor(gs.roomData.gw / 2)); gs.player.y = 24 + 8
                step(gs, {}); gs.events.length = 0
            }
            gs.player.invuln = 1e9
            for (let i = 0; i < 1500; i++) {
                gs.player.invuln = 1e9
                step(gs, { mx: 1, my: 0 })
                const cam = camOf(gs)
                for (const ev of gs.events) {
                    if (ev.type !== 'spawn' || !ev.bossAdd) continue
                    if (markSide(ev.x, cam, CW)) offCam++
                    else onCam++
                }
                gs.events.length = 0
                gs.enemies = gs.enemies.filter((e) => e.kind === 'boss') // keep the mat open
            }
        }
        ok(offCam > 0, `the host really throws adds past the frame (${offCam} off / ${onCam} on across 4 seeds)`, JSON.stringify({ offCam, onCam }))
    }

    // 4) combo pop vs shutter: the pop hangs at screen centre and the up-door
    // sits at board centre — at mid-board framing the old pop row collided
    // with the sealed/shuttering door. The pop now hangs below the border row,
    // and nothing may ever be built in its band.
    ok(SRC2.includes('ctx.translate(CW / 2 + camX, HUD_H + 48)'), 'the combo pop hangs below the border door row')
    for (let idx = 0; idx < TOTAL_ROOMS; idx++) {
        const low = genRoom(0, idx).walls.filter(([, r]) => r <= 2)
        ok(low.length === 0, `room ${idx + 1}: nothing built in the pop's band (rows 0–2)`)
    }
    // #4712 (QA art pass): the announcer bark must clear the bottom drive-rail.
    // It docks at CH - CELL - 10 (glyph box ~213..224 incl. descenders): the
    // rail top sits at CH - CELL = 232, and the two rows between (r11–r12) are
    // the bark's reserved corridor — no generator chrome may build into it at
    // any seed, or the line lands on a wall bar just like the rail did.
    const TOAST_M = SRC2.match(/text\(toastMsg, CW \/ 2, CH - CELL - (\d+)/)
    ok(!!TOAST_M, 'the bark docks relative to the bottom border cell (CH - CELL - N)')
    ok(TOAST_M && +TOAST_M[1] >= 10, `the bark clears the rail + glow (offset ${TOAST_M && TOAST_M[1]} >= 10 below CH - CELL)`)
    for (let seed = 0; seed < 6; seed++) for (let idx = 0; idx < TOTAL_ROOMS; idx++) {
        const inBand = genRoom(seed, idx).walls.filter(([, r]) => r >= 11 && r <= 12)
        ok(inBand.length === 0, `seed ${seed} room ${idx + 1}: bark corridor (rows 11–12) stays empty`)
    }
}

// --------------------------------------------------------- walk-home (#2011) ----
console.log('walk-home')
{
    // 1) the pure law. The murmur bed swells toward the exit and the camera
    // leans toward the open door — both dead inside FAR_EXIT_PX, where the
    // shutter's clank confirm (#1978) already owns the moment.
    ok(walkHype(FAR_EXIT_PX, GW_BIG * 16) === 0, 'the swell is silent inside the confirm distance')
    ok(walkHype(FAR_EXIT_PX + 8, GW_BIG * 16) > 0, 'a door past the confirm distance stirs the crowd')
    ok(walkHype(300, GW_BIG * 16) > walkHype(150, GW_BIG * 16), 'the murmur swells the farther the door')
    ok(walkHype(9999, GW_BIG * 16) === 1, 'the swell tops out at a full board')
    ok(MURMUR.vol + MURMUR_SWELL < 0.05 && MURMUR_SWELL > 0, 'the swelled bed is still a bed, never a lead vocal', `v${(MURMUR.vol + MURMUR_SWELL).toFixed(3)}`)
    ok(MURMUR_HYPE_FREQ > 0 && MURMUR.freq + MURMUR_HYPE_FREQ < WHOOSH.freq, 'the swell rides brighter but stays under the whoosh')
    ok(CAM_LEAD > CAM_PAN && CAM_LEAD <= 12, 'the settle leans — more than a pan step, never a sweep', `${CAM_LEAD}`)
    ok(camLead(200, 300) === CAM_LEAD && camLead(-200, 300) === -CAM_LEAD, 'the settle leans toward the door, capped at CAM_LEAD')
    ok(camLead(50, 50) === 0, 'no settle for a door already in reach')
    ok(camLead(0, 400) === 0, 'a door dead ahead of the mid adds no sideways lean')

    // 2) live sim: room 1, hero standing mid-board with the doors open — the
    // crowd keeps murmuring while the walk is on, goes quiet at the door, and
    // says nothing at all before the room falls.
    const gs = makeGame(0)
    ok(!gs.roomData.bonus, 'the walk-home sim stage runs on a non-bonus room')
    const doorsPx = exitsOf(gs.roomData.gw).map((d) => ({ x: cx(d.c), y: cy(d.r) }))
    const p = gs.player
    gs.enemies.length = 0
    gs.cleared = true
    p.x = cx(4); p.y = cy(2) // a corner genuinely far from all three doors
    const dFar = farExitPx(p.x, p.y, doorsPx)
    ok(dFar > FAR_EXIT_PX, `setup: the cleared hero stands a walk from every door`, `${dFar.toFixed(0)}px`)
    let hype = 0, hush = 0
    for (let t = 0; t < 2 * MURMUR_TICKS + 2; t++) {
        step(gs, {})
        for (const e of gs.events) if (e.type === 'murmur') { if (e.hype > 0) hype++; else hush++ }
        gs.events.length = 0
    }
    ok(hype >= 2, 'a cleared room still a walk from the door keeps the crowd breathing', `${hype} swelled murmurs`)
    ok(hush === 0, 'every walk-home murmur carries its hype', `flat=${hush}`)
    const nearest = doorsPx.reduce((a, b) => (Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a))
    p.x = nearest.x; p.y = nearest.y - 10
    let near = 0
    for (let t = 0; t < 2 * MURMUR_TICKS + 2; t++) {
        step(gs, {})
        near += gs.events.filter((e) => e.type === 'murmur').length
        gs.events.length = 0
    }
    ok(near === 0, 'at the door the bed yields to the clank confirm — no murmur', `${near}`)
    gs.cleared = false
    let early = 0
    for (let t = 0; t < 2 * MURMUR_TICKS + 2; t++) {
        step(gs, {})
        early += gs.events.filter((e) => e.type === 'murmur').length
        gs.events.length = 0
    }
    ok(early === 0, 'while the room still fights, the walk-home bed stays silent', `${early}`)

    // 3) the renderer carries both beats.
    const SRC3 = readFileSync('src/games/SmashTV/index.jsx', 'utf8')
    ok(/MURMUR\.vol \+ MURMUR_SWELL \* \(e\.hype \|\| 0\)/.test(SRC3), 'the component mixes the hype into the bed')
    ok(/MURMUR\.freq \+ MURMUR_HYPE_FREQ \* \(e\.hype \|\| 0\)/.test(SRC3), 'the bed rides brighter at full hype')
    ok(/if \(gs\.cleared\) \{[\s\S]{0,700}camLead\(leadDx, bd\)/.test(SRC3), 'the camera settles toward the open door only once the room is cleared')
    ok(/want = Math\.max\(0, Math\.min\(mid \+ camLead\(leadDx, bd\) - CW \/ 2, camBoard - CW\)\)/.test(SRC3), 'the settle keeps the pan clamped to the board edges')
}

// ---------------------------------------------------- entry-zoom (#2521) ----
console.log('entry-zoom')
{
    // The opening pull-back: every room hangs wide for its first beat (83% of
    // the board visible against the old 67%), reads the opening volley the
    // #2507 rings announce, then eases to play scale. Presentation-only —
    // sim.js runs no zoom, the #1978 pan law carries the reveal, and the
    // #2024 host law survives because the zoomed window is always a superset
    // of the nominal camera window the host is confined to.
    const IDXZ = readFileSync('src/games/SmashTV/index.jsx', 'utf8')
    const SIMZ = readFileSync('src/games/SmashTV/sim.js', 'utf8')
    const BOARD = 24 * CELL

    ok(ENTRY_ZOOM < 1 && ENTRY_ZOOM >= 0.5 && CW / ENTRY_ZOOM >= 0.8 * BOARD,
        'the opening frame reveals at least 80% of the wide board',
        `${(100 * CW / ENTRY_ZOOM / BOARD).toFixed(0)}% vs the old ${(100 * CW / BOARD).toFixed(0)}%`)

    ok(entryScale(0) === ENTRY_ZOOM && entryScale(ZOOM_HOLD) === ENTRY_ZOOM && entryScale(ZOOM_SETTLE) === 1,
        'the curve opens wide, holds a beat, and lands exactly at play scale')

    let mono = true, ranged = true, flow = 0
    for (let t = 0; t <= 150; t++) {
        const s = entryScale(t)
        if (s < ENTRY_ZOOM - 1e-9 || s > 1 + 1e-9) ranged = false
        if (t && s < entryScale(t - 1) - 1e-9) mono = false
        if (t) flow = Math.max(flow, CW * Math.abs(s - entryScale(t - 1)))
    }
    ok(mono, 'the push-in never lurches back out mid-reveal')
    ok(ranged, 'the scale stays inside [ENTRY_ZOOM, 1] — no crop past the board, no infinite wide', `flow ${flow.toFixed(2)} px`)
    ok(flow <= CAM_PAN, 'the push-in edge flow stays inside the #1978 pan budget', `${flow.toFixed(2)} px/frame`)

    // superset law: the wide window shares the nominal window's centre and is
    // wider, so host-law containment (pinned in the finale section) rides the
    // pull-back with margin ≥ 48·scale to spare.
    const win = (mid, s) => { const l = Math.max(0, Math.min(mid - CW / 2, BOARD - CW)); const c = l + CW / 2; const vw = Math.min(CW / s, BOARD); return [c - vw / 2, c + vw / 2] }
    let superset = true, margin = Infinity
    for (let mid = 0; mid <= BOARD; mid += 4) {
        const nom = win(mid, 1)
        for (let t = 0; t <= ZOOM_SETTLE; t += 5) {
            const s = entryScale(t), z = win(mid, s)
            if (z[0] > nom[0] + 1e-9 || z[1] < nom[1] - 1e-9) superset = false
            margin = Math.min(margin, (nom[0] + 48 - z[0]) * s)
        }
    }
    ok(superset, 'the wide frame always contains the nominal camera window', `min host margin ${margin.toFixed(1)} px`)
    ok(margin >= 32, 'THE ANNOUNCER stays framed through the reveal — containment moves with the zoom', `min ${margin.toFixed(1)} px ≥ 32`)

    // the reveal slides NO pan target: want stays the nominal formula at every
    // reveal scale (that decoupling is why the live camera never lags into a
    // snap — the failure mode the first centred-window prototype shipped).
    let camFz = -1e9, hop = 0, prev = null
    for (let t = 0; t <= ZOOM_SETTLE; t++) {
        camFz = camPan(camFz, Math.max(0, Math.min(BOARD / 2 - CW / 2, BOARD - CW)))
        if (prev !== null && Math.abs(camFz - prev) <= CAM_SNAP) hop = Math.max(hop, Math.abs(camFz - prev))
        prev = camFz
    }
    ok(hop <= CAM_PAN, 'the reveal leaves the pan target untouched — the uniform-pan law is byte-intact', `max step ${hop}`)

    // renderer wiring pins
    ok(IDXZ.includes('entryScale(zt)') && /zt = Math\.min\(zt \+ 1, ZOOM_SETTLE\)/.test(IDXZ),
        'the renderer advances the reveal clock from the juice law')
    ok((IDXZ.match(/zt = 0/g) || []).length === 4, 'every room entry arms the reveal (advance, start, start2P, reset)',
        `${(IDXZ.match(/zt = 0/g) || []).length}/4`)
    ok(/ctx\.scale\(zs, zs\)/.test(IDXZ) && /ctx\.translate\(CW \/ 2, \(HUD_H \+ CH\) \/ 2\)/.test(IDXZ) && /ctx\.translate\(-CW \/ 2, -\(HUD_H \+ CH\) \/ 2\)/.test(IDXZ),
        'the arena renders through the window-centre zoom transform')
    ok(IDXZ.includes('scale: zs'), 'the probe reports the live view scale for the harness')
    ok(!/\bzs\b|entryScale/.test(SIMZ), 'the zoom never touches the sim — every seed hash holds')
}

// ------------------------------------------------------------- mutants ----
// ---- #13238 scout r2: the manual's NINJA BLADES ----------------------------
// The manual's pick-up table carried an orbiting cutter ring and the port's
// floor never modelled it. These gates pin the ring: where it lives, what it
// pays, what it cuts, how it wears, and that death strips it with the rest.
{
    // 1. both bonus boards carry exactly one blades crate, deterministic per
    //    seed — and combat boards never carry it (#2032's law: the specials
    //    live on the loot floors, where a stray shot cannot equip a route)
    let bad = 0, det = true, combatClean = true
    for (const seed of [0, 1, 2, 3]) {
        for (const idx of [3, 6]) {
            const a = genRoom(seed, idx).crates.filter((c) => c.weapon === 'blades').length
            const b = genRoom(seed, idx).crates.filter((c) => c.weapon === 'blades').length
            if (a !== 1 || b !== 1) bad++
            if (a !== b) det = false
        }
        for (const idx of [0, 1, 2, 4, 5, 7, 8]) {
            if (genRoom(seed, idx).crates.some((c) => c.weapon === 'blades')) combatClean = false
        }
    }
    ok(bad === 0 && det, 'the bonus boards carry the blades crate, once, deterministic', `bad=${bad} det=${det}`)
    ok(combatClean, 'combat boards never carry the blades crate')

    // 2. the grab: five cutters, the table's 5010, and the gun untouched
    let sim = await fresh()
    let gs = sim.makeGame(2)
    const q = gs.players[0]
    const w0 = q.weapon, s0 = gs.score
    gs.items.push({ id: 9001, t: 'weapon', w: 'blades', x: q.x, y: q.y })
    sim.step(gs, { mx: 0, my: 0, fire: false, bomb: false })
    ok(!!q.blades && q.blades.n === BLADE_N && q.blades.hits.every((h) => h === BLADE_HITS),
        'the grab rings five cutters', JSON.stringify(q.blades))
    ok(q.weapon === w0 && gs.score === s0 + POWER_PTS, 'the ring rides on top of the gun and pays 5010', `weapon ${w0} score ${s0}->${gs.score}`)

    // 3. the ring cuts: a droid parked on the orbit loses a hp to the blade
    //    that reaches it, and that blade wears one cut per touch
    sim = await fresh()
    gs = sim.makeGame(2)
    const q2 = gs.players[0]
    q2.blades = { n: BLADE_N, hits: Array(BLADE_N).fill(BLADE_HITS), ang: 0 }
    gs.enemies.length = 0
    gs.roomData.spawns = []
    const e0 = { id: 9002, kind: 'heavy', x: q2.x + BLADE_R, y: q2.y, hp: 5, chg: 0, dx: 0, dy: 0, cd: 1e9 }
    gs.enemies.push(e0)
    const hp0 = e0.hp
    sim.step(gs, { mx: 0, my: 0, fire: false, bomb: false })
    ok(e0.hp === hp0 - 1, 'a blade parked on the orbit cuts the droid', `hp ${hp0}->${e0.hp}`)
    ok(q2.blades.hits.some((h) => h === BLADE_HITS - 1), 'the cutting blade wears one cut')
    for (let i = 0; i < 4 && e0.hp > 0; i++) sim.step(gs, { mx: 0, my: 0, fire: false, bomb: false })
    ok(q2.blades.hits.filter((h) => h > 0).length < BLADE_N, 'worn blades leave the ring', `live=${q2.blades.hits.filter((h) => h > 0).length}`)

    // 4. death strips the ring (#11680's law rides along)
    sim = await fresh()
    gs = sim.makeGame(2)
    const q3 = gs.players[0]
    q3.blades = { n: BLADE_N, hits: Array(BLADE_N).fill(BLADE_HITS), ang: 0 }
    q3.deadT = 1
    sim.step(gs, { mx: 0, my: 0, fire: false, bomb: false })
    ok(q3.blades === null, 'death strips the cutter ring')

    // 5. the ring is pure sim: same seed twice, same digest
    const runBlades = () => {
        const g = sim.makeGame(5)
        g.players[0].blades = { n: BLADE_N, hits: Array(BLADE_N).fill(BLADE_HITS), ang: 0 }
        for (let i = 0; i < 60; i++) sim.step(g, { mx: 1, my: 0, fire: i % 12 === 0, bomb: false })
        return sim.stateHash(g)
    }
    ok(runBlades() === runBlades(), 'the ring is deterministic — same seed, same digest')
}

// ---- roster: the orb-train family (#13305 gap 1) ----
// The cabinet's chain enemy: the head weaves toward the seat, the body IS the
// head's trail sampled back at TRAIN_GAP spacing, every segment is as lethal
// as the head, and one hit to the head shatters the whole train. Stage 3
// wires the family into the late rooms (TRAIN_ROOMS, below) — the law and its
// pin landed first so the family was provable before it was staged.
console.log('roster — orb-train')
{
    const mkTrain = (x, y) => ({ id: 9201, kind: 'train', x, y, hp: ENEMIES.train.hp, cd: 9999, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1, walk: 0, moving: false, chg: 0, aim: [0, 0], trail: [] })
    const open = () => {
        const g = makeGame(0)
        g.enemies = []
        g.roomData.spawns = []
        g.spawnT = 0
        g.player.x = 200; g.player.y = 120
        g.player.invuln = 99999
        return g
    }

    // 1. the head snakes toward the seat and lays a trail every tick
    const gs = open()
    const tr = mkTrain(60, 120)
    gs.enemies.push(tr)
    const d0 = Math.hypot(tr.x - 200, tr.y - 120)
    for (let i = 0; i < 40; i++) step(gs, {})
    const d1 = Math.hypot(tr.x - 200, tr.y - 120)
    ok(d1 < d0, 'the head snakes toward the nearest seat', `d ${d0.toFixed(1)} -> ${d1.toFixed(1)}`)
    ok(tr.trail.length >= 78, 'the head lays its trail every tick', `len=${tr.trail.length}`)

    // 2. the body IS the trail: full chain, and every segment rides the head's
    //    actual path at (i+1) × TRAIN_GAP ticks back — walls and all. The
    //    fourth segment needs 82 trail entries, so the run goes to 50 ticks.
    for (let i = 0; i < 10; i++) step(gs, {})
    const segs = trainSegs(tr, ENEMIES.train)
    ok(segs.length === ENEMIES.train.segs, 'the chain materializes at full length once the trail is long enough', `segs=${segs.length}`)
    let onPath = true
    segs.forEach(([sx, sy], i) => {
        const j = (i + 1) * TRAIN_GAP * 2
        if (tr.trail[j] !== sx || tr.trail[j + 1] !== sy) onPath = false
    })
    ok(onPath, 'every segment rides the head\'s actual path — segment-follow, not a rigid tail')

    // 3. a segment is as lethal as the head: seat dropped on segment 3 dies
    //    while the head is provably out of contact range (the guard below —
    //    the kill can only be the body's)
    const gs3 = open()
    const tr3 = mkTrain(60, 120)
    gs3.enemies.push(tr3)
    for (let i = 0; i < 40; i++) step(gs3, {})
    const [s3x, s3y] = trainSegs(tr3, ENEMIES.train)[2]
    const headD = Math.hypot(tr3.x - s3x, tr3.y - s3y)
    gs3.player.x = s3x; gs3.player.y = s3y; gs3.player.invuln = 0
    gs3.events.length = 0
    step(gs3, {})
    ok(headD > CFG.contactR && gs3.players[0].deadT > 0,
        'the body kills — a seat on segment 3 burns with the head out of range',
        `headD=${headD.toFixed(1)} vs contactR=${CFG.contactR}, deadT=${gs3.players[0].deadT}`)

    // 4. one hit to the head shatters the whole train — the body is the trail,
    //    and a trail has no second end
    const gs4 = open()
    const tr4 = mkTrain(60, 120)
    gs4.enemies.push(tr4)
    for (let i = 0; i < 30; i++) step(gs4, {})
    const bx = tr4.x + 6, by = tr4.y
    const bl = Math.hypot(tr4.x - bx, tr4.y - by) || 1
    gs4.bullets.push({ id: 9301, by: 0, x: bx, y: by, dx: (tr4.x - bx) / bl * 4, dy: (tr4.y - by) / bl * 4, pierce: 0, dmg: 1, kind: 'gun' })
    let sawKill = false
    for (let i = 0; i < 4 && gs4.enemies.some((e) => e.kind === 'train'); i++) {
        gs4.events.length = 0
        step(gs4, {})
        if (gs4.events.some((ev) => ev.type === 'kill' && ev.kind === 'train')) sawKill = true
    }
    ok(sawKill && !gs4.enemies.some((e) => e.kind === 'train'), 'one hit to the head shatters the whole train', `kill=${sawKill} left=${gs4.enemies.filter((e) => e.kind === 'train').length}`)

    // 5. the chain is deterministic — same seed, same digest (the trail rides
    //    in the state like every other body)
    const runTrain = () => {
        const g = open()
        g.enemies.push(mkTrain(60, 120))
        for (let i = 0; i < 50; i++) step(g, {})
        return stateHash(g)
    }
    ok(runTrain() === runTrain(), 'the orb-train is deterministic — same seed, same digest')
}

// ---- roster: the snake family (#13305 gap 1) ----
// The cabinet's burrower: it slithers at the nearest seat, dives, crosses
// under the floor at SNAKE_UNDER_SPEED (walls are dirt to it), and rises with
// a SNAKE_TELEGRAPH-tick mound. In the dirt it wears no silhouette and is not
// lethal; risen, the ambush is live. Stage 3 wires it into the mid-show rooms
// (SNAKE_ROOMS, below) — the law and its pin land first, as the train's did.
console.log('roster — snake')
{
    const mkSnake = (x, y) => ({ id: 9202, kind: 'snake', x, y, hp: ENEMIES.snake.hp, cd: 9999, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1, walk: 0, moving: false, chg: 0, aim: [0, 0], phase: 0, t: SNAKE_SURFACE })
    const open = () => {
        const g = makeGame(0)
        g.enemies = []
        g.roomData.spawns = []
        g.spawnT = 0
        g.player.x = 200; g.player.y = 120
        g.player.invuln = 99999
        return g
    }

    // 1. on the floor it slithers at the nearest seat, inside its surface clock
    const gs = open()
    const sn = mkSnake(60, 120)
    gs.enemies.push(sn)
    const d0 = Math.hypot(sn.x - 200, sn.y - 120)
    for (let i = 0; i < 40; i++) step(gs, {})
    const d1 = Math.hypot(sn.x - 200, sn.y - 120)
    ok(d1 < d0, 'the snake slithers toward the nearest seat', `d ${d0.toFixed(1)} -> ${d1.toFixed(1)}`)
    ok(sn.phase === 0, 'it is still on the floor inside the surface clock', `phase=${sn.phase} t=${sn.t}`)

    // 2. the surface clock runs out and it dives: phase 1 + a burrow event
    while (sn.phase === 0) step(gs, {})
    ok(sn.phase === 1 && gs.events.some((ev) => ev.type === 'burrow'), 'the surface clock runs out and the snake dives', `phase=${sn.phase}`)

    // 3. under the floor it runs at SNAKE_UNDER_SPEED — faster than its
    //    surface gait — straight at the seat
    const u0 = Math.hypot(sn.x - 200, sn.y - 120)
    for (let i = 0; i < 10; i++) step(gs, {})
    const u1 = Math.hypot(sn.x - 200, sn.y - 120)
    ok((u0 - u1) / 10 > ENEMIES.snake.speed, 'under the floor it runs faster than its surface gait', `${((u0 - u1) / 10).toFixed(2)} px/tick`)

    // 4. in the dirt it is not lethal: a seat parked on the buried snake
    //    survives the tick — the burrow and the mound are the read
    const gs4 = open()
    const sn4 = mkSnake(60, 120)
    sn4.phase = 1; sn4.t = SNAKE_UNDER_MAX
    gs4.enemies.push(sn4)
    gs4.player.x = sn4.x; gs4.player.y = sn4.y; gs4.player.invuln = 0
    gs4.events.length = 0
    step(gs4, {})
    ok(gs4.players[0].deadT === 0, 'the buried snake is not lethal — a seat on top of it survives', `deadT=${gs4.players[0].deadT}`)

    // 5. the rise trigger: within SNAKE_RISE_R of a seat the snake makes its
    //    mound — and the under clock running out forces the rise too
    const gs5 = open()
    const sn5 = mkSnake(60, 120)
    sn5.phase = 1; sn5.t = SNAKE_UNDER_MAX
    gs5.enemies.push(sn5)
    gs5.player.x = sn5.x + 20; gs5.player.y = sn5.y // inside SNAKE_RISE_R
    gs5.events.length = 0
    step(gs5, {})
    ok(sn5.phase === 2 && gs5.events.some((ev) => ev.type === 'mound'), 'within SNAKE_RISE_R the snake makes its mound', `phase=${sn5.phase}`)
    const gs5b = open()
    const sn5b = mkSnake(60, 120)
    sn5b.phase = 1; sn5b.t = 1
    gs5b.enemies.push(sn5b)
    gs5b.events.length = 0
    step(gs5b, {})
    ok(sn5b.phase === 2, 'the under clock running out also forces the rise', `phase=${sn5b.phase}`)

    // 6. the mound runs its full telegraph, then the snake emerges — and the
    //    risen snake is lethal: a seat on top of it burns
    let moundTicks = 0
    while (sn5.phase === 2 && moundTicks < SNAKE_TELEGRAPH + 5) { step(gs5, {}); moundTicks++ }
    ok(sn5.phase === 0 && gs5.events.some((ev) => ev.type === 'emerge'), 'the mound runs its telegraph and the snake emerges', `ticks=${moundTicks}`)
    ok(moundTicks === SNAKE_TELEGRAPH, 'the telegraph is exactly SNAKE_TELEGRAPH ticks', `ticks=${moundTicks}`)
    const gs6 = open()
    const sn6 = mkSnake(60, 120)
    gs6.enemies.push(sn6)
    gs6.player.x = sn6.x; gs6.player.y = sn6.y; gs6.player.invuln = 0
    gs6.events.length = 0
    step(gs6, {})
    ok(gs6.players[0].deadT > 0, 'risen, the snake is lethal — a seat on top of it burns', `deadT=${gs6.players[0].deadT}`)

    // 7. the wake can be shot: a buried snake takes damage — the dirt is a
    //    read, not armour
    const gs7 = open()
    const sn7 = mkSnake(60, 120)
    sn7.phase = 1; sn7.t = SNAKE_UNDER_MAX
    gs7.enemies.push(sn7)
    gs7.bullets.push({ id: 9302, by: 0, x: sn7.x, y: sn7.y, dx: 0, dy: 0, pierce: 0, dmg: 1, kind: 'gun' })
    step(gs7, {})
    ok(sn7.hp === ENEMIES.snake.hp - 1 && gs7.enemies.includes(sn7), 'the buried snake takes damage — the wake is a read, not armour', `hp=${sn7.hp}`)

    // 8. the burrow is deterministic — same seed, same digest (the whole
    //    cycle rides in the state: phase, clock, position, wake)
    const runSnake = () => {
        const g = open()
        g.enemies.push(mkSnake(60, 120))
        for (let i = 0; i < 320; i++) step(g, {})
        return stateHash(g)
    }
    ok(runSnake() === runSnake(), 'the snake is deterministic — same seed, same digest')
}

// ---- roster: the tank family (#13305 gap 1) ----
// The cabinet's armoured push: no weave, no shot, no stop — a crawl straight
// at the nearest seat that grinds along walls, and four hits to bring down.
// The law and its pin land first, as the train's and the snake's did; the
// wiring (TANK_ROOMS, below) stages it into the late rooms.
console.log('roster — tank')
{
    const mkTank = (x, y) => ({ id: 9203, kind: 'tank', x, y, hp: ENEMIES.tank.hp, cd: 0, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1, walk: 0, moving: false, chg: 0, aim: [0, 0] })
    const open = () => {
        const g = makeGame(0)
        g.enemies = []
        g.roomData.spawns = []
        g.spawnT = 0
        g.walls = new Set() // the room's own pattern out: the geometry is ours
        g.player.x = 200; g.player.y = 120
        g.player.invuln = 99999
        return g
    }

    // 1. the push: the tank closes on the nearest seat, straight and slow —
    //    the crawl IS its law (def.speed on the open floor, room 0, no weave)
    const gs = open()
    const tk = mkTank(60, 120)
    gs.enemies.push(tk)
    const d0 = Math.hypot(tk.x - 200, tk.y - 120)
    for (let i = 0; i < 30; i++) step(gs, {})
    const d1 = Math.hypot(tk.x - 200, tk.y - 120)
    ok(d1 < d0, 'the tank pushes toward the nearest seat', `d ${d0.toFixed(1)} -> ${d1.toFixed(1)}`)
    const rate = (d0 - d1) / 30
    ok(Math.abs(rate - ENEMIES.tank.speed) < 0.02, 'it crawls at its own law speed — no weave, no burst', `${rate.toFixed(3)} px/tick vs ${ENEMIES.tank.speed}`)

    // 2. the armour: three hits leave it standing, the fourth brings it down
    const gs2 = open()
    const tk2 = mkTank(60, 120)
    gs2.enemies.push(tk2)
    for (let h = 0; h < 3; h++) {
        gs2.bullets.push({ id: 9303 + h, by: 0, x: tk2.x, y: tk2.y, dx: 0, dy: 0, pierce: 0, dmg: 1, kind: 'gun' })
        step(gs2, {})
    }
    ok(tk2.hp === ENEMIES.tank.hp - 3 && gs2.enemies.includes(tk2), 'three hits do not bring the tank down — the armour holds', `hp=${tk2.hp}`)
    gs2.bullets.push({ id: 9306, by: 0, x: tk2.x, y: tk2.y, dx: 0, dy: 0, pierce: 0, dmg: 1, kind: 'gun' })
    gs2.events.length = 0
    step(gs2, {})
    ok(!gs2.enemies.includes(tk2) && gs2.events.some((ev) => ev.type === 'kill' && ev.kind === 'tank'), 'the fourth hit brings it down', `hp=${tk2.hp}`)

    // 3. no shot: the tank never fires — the push is its whole argument
    const gs3 = open()
    const tk3 = mkTank(185, 118) // close to the seat, in the open
    gs3.enemies.push(tk3)
    gs3.ebullets.length = 0
    for (let i = 0; i < 200; i++) step(gs3, {})
    ok(gs3.ebullets.length === 0, 'the tank never fires — no shot, no charge, no spread', `${gs3.ebullets.length} shots`)

    // 4. the wall grind: head-on blocked, the push slides along the wall
    //    face instead of stopping — and grinds AROUND it when the face has
    //    an end. A column stands between the tank and the seat (which sits
    //    north-east of it); the tank reaches the face, slides up it, clears
    //    the top and crosses over. The pin: it passes the column and closes
    //    past half the original gap — a push that dies at a wall fails this.
    const gs4 = open()
    const col = Math.floor(100 / CELL) // the column's cell column (x 96..111)
    for (let rr = 2; rr <= 8; rr++) gs4.walls.add(`${col},${rr}`)
    const tk4 = mkTank(60, 120)
    gs4.enemies.push(tk4)
    gs4.player.x = 200; gs4.player.y = 40 // north-east of the tank
    const d04 = Math.hypot(tk4.x - 200, tk4.y - 40)
    let maxX = tk4.x
    for (let i = 0; i < 3000; i++) { step(gs4, {}); if (tk4.x > maxX) maxX = tk4.x }
    const d14 = Math.hypot(tk4.x - 200, tk4.y - 40)
    ok(maxX > (col + 1) * CELL, 'the tank grinds around the column — it passes the wall face', `maxX=${maxX.toFixed(1)} vs face ${(col + 1) * CELL}`)
    ok(d14 < d04 * 0.5, 'the grind closes past half the original gap', `d ${d04.toFixed(1)} -> ${d14.toFixed(1)}`)

    // 5. the push is lethal: a seat on top of it burns
    const gs5 = open()
    const tk5 = mkTank(60, 120)
    gs5.enemies.push(tk5)
    gs5.player.x = tk5.x; gs5.player.y = tk5.y; gs5.player.invuln = 0
    gs5.events.length = 0
    step(gs5, {})
    ok(gs5.players[0].deadT > 0, 'the tank is lethal — a seat on top of it burns', `deadT=${gs5.players[0].deadT}`)

    // 6. the outrun law (#2530's wedge lesson): the tank is the slowest mover
    //    on the board, and room-scaled it still never outruns the seat's
    //    diagonal walk — a push slower than the escape can never kite
    ok(ENEMIES.tank.speed < ENEMIES.heavy.speed && ENEMIES.tank.speed < ENEMIES.walkcam.speed && ENEMIES.tank.speed < ENEMIES.train.speed,
        'the tank is the slowest mover on the board', `${ENEMIES.tank.speed} vs heavy ${ENEMIES.heavy.speed}`)
    ok(ENEMIES.tank.speed * (1 + 8 * 0.03) < CFG.playerSpeed * Math.SQRT1_2,
        "room-scaled, the push still never outruns the seat's diagonal walk — no kite", `${(ENEMIES.tank.speed * 1.24).toFixed(3)} vs ${(CFG.playerSpeed * Math.SQRT1_2).toFixed(3)}`)

    // 7. the push is deterministic — same seed, same digest (the whole run
    //    rides in the state: position, walk, hp)
    const runTank = () => {
        const g = open()
        g.enemies.push(mkTank(60, 120))
        for (let i = 0; i < 320; i++) step(g, {})
        return stateHash(g)
    }
    ok(runTank() === runTank(), 'the tank is deterministic — same seed, same digest')
}

// ---- wiring: the late rooms carry the train (#13305 gap 1, stage 3) ----
// The cabinet's later rooms carry the chain: room 5 one train, the last
// combat board two, each snaking in LAST as the room escalates. The wiring
// rides a deterministic top-band cell and touches no LCG pick — #2032's law
// keeps the combat boards' loot ladder byte-identical, so the wiring itself
// never re-routes the pilot's label-sensitive crate-find.
console.log('roster — train wiring')
{
    for (let seed = 0; seed < 9; seed++) {
        for (let idx = 0; idx < TOTAL_ROOMS; idx++) {
            const trains = genRoom(seed, idx).spawns.filter((s) => s.kind === 'train').length
            const want = TRAIN_ROOMS[idx] || 0
            ok(trains === want, `seed ${seed} room ${idx}: the wiring seats ${want} train(s)`, `got ${trains}`)
        }
    }
    for (const idx of [5, 7]) {
        const sp = genRoom(1, idx).spawns
        // #13305 gap 1 — the tank landed after this leg was written: the
        // families now close the queue together — the trains first, the
        // armour last (TANK_ROOMS puts one tank on each of these boards).
        const nTrain = TRAIN_ROOMS[idx], nTank = TANK_ROOMS[idx] || 0
        const tail = sp.slice(-(nTrain + nTank)).map((s) => s.kind)
        ok(tail.length === nTrain + nTank && tail.every((k, i) => k === (i < nTrain ? 'train' : 'tank')),
            `room ${idx}: the families close the spawn queue — the chain escalates, then the armour arrives`, tail.join(','))
    }
    for (const idx of [5, 7]) {
        const room = genRoom(1, idx)
        const wallSet = new Set(room.walls.map(([c, r]) => `${c},${r}`))
        const lootSet = new Set([...room.crates, ...room.prizes, ...room.powers].map((i) => `${i.c},${i.r}`))
        const seen = new Set()
        for (const s of room.spawns.filter((e) => e.kind === 'train')) {
            ok(!wallSet.has(`${s.c},${s.r}`), `room ${idx}: the train at (${s.c},${s.r}) sits on free floor`)
            ok(s.r < 6, `room ${idx}: the train at (${s.c},${s.r}) rides the top band — the seat starts low`)
            ok(!lootSet.has(`${s.c},${s.r}`), `room ${idx}: the train at (${s.c},${s.r}) does not sit on loot`)
            ok(!seen.has(`${s.c},${s.r}`), `room ${idx}: the trains take distinct cells`)
            seen.add(`${s.c},${s.r}`)
        }
    }
    // #2032's law, pinned: the wired rooms' loot ladder is byte-identical to
    // the shipped show — the wiring consumes no LCG pick (cells measured
    // through the gate's own import path before the wiring landed).
    const r5 = genRoom(1, 5)
    const r7 = genRoom(1, 7)
    ok(JSON.stringify(r5.crates) === JSON.stringify([{ c: 2, r: 8, weapon: 'spread' }]), 'room 5 keeps its byte-identical crate ladder (#2032)', JSON.stringify(r5.crates))
    ok(JSON.stringify(r5.prizes.map((p) => [p.c, p.r])) === '[[14,9],[11,6],[7,7]]', 'room 5 keeps its byte-identical prizes (#2032)', JSON.stringify(r5.prizes.map((p) => [p.c, p.r])))
    ok(JSON.stringify(r5.powers.map((p) => [p.c, p.r])) === '[[1,9]]', 'room 5 keeps its byte-identical power-up (#2032)', JSON.stringify(r5.powers.map((p) => [p.c, p.r])))
    ok(JSON.stringify(r7.crates) === JSON.stringify([{ c: 13, r: 1, weapon: 'laser' }, { c: 15, r: 1, weapon: 'spread' }]), 'room 7 keeps its byte-identical crate ladder (#2032)', JSON.stringify(r7.crates))
    ok(JSON.stringify(r7.prizes.map((p) => [p.c, p.r])) === '[[19,7],[7,7],[14,6]]', 'room 7 keeps its byte-identical prizes (#2032)', JSON.stringify(r7.prizes.map((p) => [p.c, p.r])))
    ok(JSON.stringify(r7.powers.map((p) => [p.c, p.r])) === '[[17,3]]', 'room 7 keeps its byte-identical power-up (#2032)', JSON.stringify(r7.powers.map((p) => [p.c, p.r])))
    ok(JSON.stringify(genRoom(1, 5)) === JSON.stringify(genRoom(1, 5)), 'the wiring is deterministic per (seed, room)')
}

// ---- wiring: the mid-show rooms carry the snake (#13305 gap 1) ----
// The family enters mid-show: room 2 one snake, room 4 one, each rising LAST
// in the spawn queue on a top-band cell — the same #2032-safe splice as the
// train (no LCG pick consumed, the cell spliced out of the free list only
// after every loot pick). The multiplier differs from the train's so the two
// families never share a cell.
console.log('roster — snake wiring')
{
    for (let seed = 0; seed < 9; seed++) {
        for (let idx = 0; idx < TOTAL_ROOMS; idx++) {
            const snakes = genRoom(seed, idx).spawns.filter((s) => s.kind === 'snake').length
            const want = SNAKE_ROOMS[idx] || 0
            ok(snakes === want, `seed ${seed} room ${idx}: the wiring seats ${want} snake(s)`, `got ${snakes}`)
        }
    }
    for (const idx of [2, 4]) {
        const sp = genRoom(1, idx).spawns
        ok(sp.length > 0 && sp[sp.length - 1].kind === 'snake', `room ${idx}: the snake closes the spawn queue — the ambush arrives as the room escalates`)
        const room = genRoom(1, idx)
        const wallSet = new Set(room.walls.map(([c, r]) => `${c},${r}`))
        const lootSet = new Set([...room.crates, ...room.prizes, ...room.powers].map((i) => `${i.c},${i.r}`))
        const s = room.spawns.filter((e) => e.kind === 'snake')[0]
        ok(!wallSet.has(`${s.c},${s.r}`), `room ${idx}: the snake at (${s.c},${s.r}) sits on free floor`)
        ok(s.r < 6, `room ${idx}: the snake at (${s.c},${s.r}) rides the top band — the seat starts low`)
        ok(!lootSet.has(`${s.c},${s.r}`), `room ${idx}: the snake at (${s.c},${s.r}) does not sit on loot`)
    }
    // #2032's law, pinned: the wired rooms' loot ladder is byte-identical to
    // the shipped show — the wiring consumes no LCG pick (cells measured
    // through the gate's own import path before the wiring landed).
    const r2 = genRoom(1, 2)
    const r4 = genRoom(1, 4)
    ok(JSON.stringify(r2.crates) === JSON.stringify([{ c: 1, r: 3, weapon: 'gun' }]), 'room 2 keeps its byte-identical crate ladder (#2032)', JSON.stringify(r2.crates))
    ok(JSON.stringify(r2.prizes.map((p) => [p.c, p.r])) === '[[17,1],[5,7],[22,9]]', 'room 2 keeps its byte-identical prizes (#2032)', JSON.stringify(r2.prizes.map((p) => [p.c, p.r])))
    ok(JSON.stringify(r2.powers.map((p) => [p.c, p.r])) === '[[4,8]]', 'room 2 keeps its byte-identical power-up (#2032)', JSON.stringify(r2.powers.map((p) => [p.c, p.r])))
    ok(JSON.stringify(r4.crates) === JSON.stringify([{ c: 12, r: 9, weapon: 'gun' }, { c: 11, r: 2, weapon: 'spread' }]), 'room 4 keeps its byte-identical crate ladder (#2032)', JSON.stringify(r4.crates))
    ok(JSON.stringify(r4.prizes.map((p) => [p.c, p.r])) === '[[22,7],[18,9],[13,4]]', 'room 4 keeps its byte-identical prizes (#2032)', JSON.stringify(r4.prizes.map((p) => [p.c, p.r])))
    ok(JSON.stringify(r4.powers.map((p) => [p.c, p.r])) === '[[10,10]]', 'room 4 keeps its byte-identical power-up (#2032)', JSON.stringify(r4.powers.map((p) => [p.c, p.r])))
    ok(JSON.stringify(genRoom(1, 2)) === JSON.stringify(genRoom(1, 2)), 'the wiring is deterministic per (seed, room)')
}

// ---- wiring: the late rooms carry the tank (#13305 gap 1) ----
// The family enters the late show: room 5 one tank, the last combat board
// one — each closing the spawn queue AFTER the trains, the same #2032-safe
// splice as both families before it (no LCG pick consumed, the cell spliced
// out of the free list only after every loot pick and the trains' splice).
console.log('roster — tank wiring')
{
    for (let seed = 0; seed < 9; seed++) {
        for (let idx = 0; idx < TOTAL_ROOMS; idx++) {
            const tanks = genRoom(seed, idx).spawns.filter((s) => s.kind === 'tank').length
            const want = TANK_ROOMS[idx] || 0
            ok(tanks === want, `seed ${seed} room ${idx}: the wiring seats ${want} tank(s)`, `got ${tanks}`)
        }
    }
    for (const idx of [5, 7]) {
        const room = genRoom(1, idx)
        const wallSet = new Set(room.walls.map(([c, r]) => `${c},${r}`))
        const lootSet = new Set([...room.crates, ...room.prizes, ...room.powers].map((i) => `${i.c},${i.r}`))
        const s = room.spawns.filter((e) => e.kind === 'tank')[0]
        ok(!wallSet.has(`${s.c},${s.r}`), `room ${idx}: the tank at (${s.c},${s.r}) sits on free floor`)
        ok(s.r < 6, `room ${idx}: the tank at (${s.c},${s.r}) rides the top band — the seat starts low`)
        ok(!lootSet.has(`${s.c},${s.r}`), `room ${idx}: the tank at (${s.c},${s.r}) does not sit on loot`)
        // the families never share a cell on a board that carries them
        const others = room.spawns.filter((e) => e.kind !== 'tank').map((e) => `${e.c},${e.r}`)
        ok(!others.includes(`${s.c},${s.r}`), `room ${idx}: the tank never shares a cell with the trains`)
    }
    // #2032's law, pinned: the wired rooms' loot ladder is byte-identical to
    // the shipped show — the tank wiring consumes no LCG pick and runs after
    // the trains' splice. The train-wiring legs above pin rooms 5/7's full
    // ladder; the crate legs re-pinned here so the tank's own splice is
    // covered by name (the crates are the label-sensitive find).
    const r5 = genRoom(1, 5)
    const r7 = genRoom(1, 7)
    ok(JSON.stringify(r5.crates) === JSON.stringify([{ c: 2, r: 8, weapon: 'spread' }]), 'room 5 keeps its byte-identical crate ladder (#2032)', JSON.stringify(r5.crates))
    ok(JSON.stringify(r7.crates) === JSON.stringify([{ c: 13, r: 1, weapon: 'laser' }, { c: 15, r: 1, weapon: 'spread' }]), 'room 7 keeps its byte-identical crate ladder (#2032)', JSON.stringify(r7.crates))
    ok(JSON.stringify(genRoom(1, 5)) === JSON.stringify(genRoom(1, 5)), 'the wiring is deterministic per (seed, room)')
}

// ---- doctrine: the pilot reads the chain (#13305 gap 1, stage 3) ----
// The #2491 contact guard sees the WHOLE snake: a segment inside the touch
// band — head parked a corridor away — still backs the seat off it. This is
// the doctrine that keeps the wired rooms winnable: the run pins win because
// the pilot dodges the weave by reading the trail behind the head.
console.log('roster — chain doctrine')
{
    const g = makeGame(0)
    g.enemies = []
    g.roomData.spawns = []
    g.spawnT = 0
    const p = g.player
    const sx = p.x + 8, sy = p.y // one step inside the touch band (contactR + 5 = 14)
    const trail = []
    for (let i = 0; i < 90; i++) trail.push(40, 60) // the head parks far away
    trail[20] = sx; trail[21] = sy // segment 0 samples TRAIN_GAP * 2 = 20 back
    g.enemies.push({ id: 9301, kind: 'train', x: 40, y: 60, hp: ENEMIES.train.hp, cd: 9999, wanderT: 999, wdx: 0, wdy: 0, hitT: 0, dir: 1, walk: 0, moving: false, chg: 0, aim: [0, 0], trail })
    const inp = S.decide(g)
    const away = (p.x - sx) * (inp.mx || 0) + (p.y - sy) * (inp.my || 0)
    ok(away > 0, 'the pilot reads the chain: a segment in the touch band backs the seat off it — head far, trail hot', `mx ${inp.mx} my ${inp.my} away ${away.toFixed(0)}`)
}

if (process.argv.includes('--mutate')) {
    console.log('mutants (must die)')
    const SIM = 'src/games/SmashTV/sim.js'
    const MUTANTS = [
        ['exits unlock while enemies live', 'gs.spawnT <= 0 && !room.spawns.length && gs.enemies.length === 0', 'gs.enemies.length >= 0'],
        ['one-hit lethality removed', 'if (p.deadT > 0 || p.out || gs.end || p.invuln > 0) return', 'if (p.deadT > 0 || p.out || gs.end || p.invuln >= 0) return'],
        ['crates keep their gun inside', 'gs.items.push({ id: gs._nextId++, t: \'weapon\', w: k.weapon, x: k.x, y: k.y })', 'void k'],
        ['firebomb goes free', 'gs.energy -= CFG.firebombCost\n    let killed = 0', 'gs.energy -= 0\n    let killed = 0'],
        ['the bonus clock never runs out', 'if (gs.bonusT <= 0) {', 'if (gs.bonusT <= -1e9) {'],
        ['the telegraph vanishes (guns fire blind)', 'e.chg = TELEGRAPH\n    trackAim(gs, e)\n    gs.events.push({ type: \'charge\', kind: e.kind })', 'void e'],
        ['the crowd never murmurs', 'gs.events.push({ type: \'murmur\' })', 'void 0'],
        ['the close alert never sounds', 'gs.events.push({ type: \'alert\', x: bx, y: by })', 'void 0'],
        ['the partner\'s kills pay seat 1 instead of the shooter', 'addScore(gs, ENEMIES[e.kind].pts, { kind: e.kind }, pi)\n        gs.events.push({ type: \'kill\', id: e.id, kind: e.kind, x: e.x, y: e.y, pts: ENEMIES[e.kind].pts, bossAdd: e.born !== undefined, pi })', 'addScore(gs, ENEMIES[e.kind].pts, { kind: e.kind }, 0)\n        gs.events.push({ type: \'kill\', id: e.id, kind: e.kind, x: e.x, y: e.y, pts: ENEMIES[e.kind].pts, bossAdd: e.born !== undefined, pi })'],
        ['both seats out never ends the co-op show', 'if (seats.every((q) => q.out)) { gs.cont', 'if (seats.every((q) => q.out && false)) { gs.cont'],
        ['#13305: the second chance vanishes — the third body ends the run instantly', 'if (p.lives <= 0) { gs.cont = { t: CFG.contTicks, room: gs.room }; gs.events.push({ type: \'cont-start\' }); return gs }', 'if (p.lives <= 0) { gs.end = \'over\'; gs.events.push({ type: \'over\' }); return gs }'],
        ['#13305: the ask never expires — the countdown runs forever', 'c.t--\n        if (c.t <= 0) {', 'c.t--\n        if (false) {'],
        ['#1973: the board silently shrinks back to the screen', 'export const boardW = (gs) => gwOf(gs) * CELL', 'export const boardW = () => CW'],
        ['#1973: the far door forgets it moved with the border', 'const exits = exitsOf(gwOf(gs))', 'const exits = EXITS'],
        ['#2024: the host law off — THE ANNOUNCER paces fixed bounds', 'const lo = cam + 48\n            const hi = cam + CW - 48', 'const lo = 60\n            const hi = bw - 60'],
        ['#2011: the crowd dies at the clear — no walk-home murmur', "gs.events.push({ type: 'murmur', hype: walkHype(d, gwOf(gs) * CELL) })", 'void 0'],
        ['#2032: the missile flies straight (the lock is ignored)', 'const a = cur + Math.max(-MISSILE_TURN, Math.min(MISSILE_TURN, diff))', 'const a = cur'],
        ['#2032: the missile never expires', '} else if (b.age > MISSILE_LIFE) {', '} else if (b.age > 1e9) {'],
        ['#2032: the warhead is inert', 'if (dist(b.x, b.y, q.x, q.y) < MISSILE_BLAST + (q.kind === \'boss\' ? 14 : 7)) damageEnemy(gs, q, 1, \'blast\', owner)', 'if (false) damageEnemy(gs, q, 1, \'blast\', owner)'],
        ['#2032: the fire never dies out', 'if (b.age > FLAME_LIFE) { b.done = true; continue }', 'if (b.age > 1e9) { b.done = true; continue }'],
        ['#2032: the flamer coughs a single pellet', 'for (const [d, sp] of [[-FLAME_FAN, FLAME_SLOW], [0, 1], [FLAME_FAN, FLAME_SLOW]]) {', 'for (const [d, sp] of [[0, 1]]) {'],
        ['#2491 mercyBack: the entry shield creeps back onto the spawn', 'const inv = 0 // #2491: the arcade gives no spawn invulnerability — land exposed', 'const inv = 70 // mercyBack'],
        ['#2491 mercyBack: the solo respawn shield returns', 'p.invuln = 0 // #2491: respawn lands unshielded — the arcade gives none', 'p.invuln = 150 // mercyBack'],
        ['#2491 mercyBack: the co-op respawn shield returns', 'q.invuln = 0 // #2491: respawn lands unshielded — the arcade gives none', 'q.invuln = 150 // mercyBack'],
        ['#2491: the open-door landing forgets parked bodies', 'if (gs.enemies.some((e) => e.hp > 0 && Math.hypot(e.x - nx, e.y - y) < CFG.contactR)) continue', 'if (false) continue'],
        ['#2507: the dry tank goes silent (no bark at the reload edge)', "if (dryNow && !gs._dryWarn) gs.events.push({ type: 'powerLow' })", 'void 0'],
        ['#2507: the bark never re-arms after a refuel', 'gs._dryWarn = dryNow', ''],
        ['#2507: the alarm forgets which gun runs dry — free lead barks too', "const dryNow = p.weapon === 'laser' && gs.energy < CFG.dryLimit", 'const dryNow = gs.energy < CFG.dryLimit'],
        ['#11680: quick steps never multiply the walk', 'const k = CFG.playerSpeed * (q.fastT > 0 ? FAST_FEET_MULT : 1) * (mx && my ? 0.7071 : 1)', 'const k = CFG.playerSpeed * (mx && my ? 0.7071 : 1)'],
        ['#11680: the burst never fades', 'if (q.fastT > 0) q.fastT--', ''],
        ['#11680: the dome never arms (the floor\'s mercy is a lie)', "else if (it.v === 'shield') q.invuln = Math.max(q.invuln, SHIELD_TICKS)", "else if (it.v === 'shield') q.invuln = Math.max(q.invuln, 0)"],
        ['#11680: the heart pays no life', "else { q.lives++; gs.events.push({ type: '1up', pi: i }) }", 'else { void 0 }'],
    ]
    const LEVELS = 'src/games/SmashTV/levels.js'
    const LEVELS_MUTANTS = [
        ['#1973: the show collapses back to screen width', 'export const BIG_ROOMS = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8])', 'export const BIG_ROOMS = new Set()'],
        ['#2024: the finale drops off the pan board again', 'export const BIG_ROOMS = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8])', 'export const BIG_ROOMS = new Set([0, 1, 2, 3, 4, 5, 6, 7])'],
        ['#2007: spawns forget the wide board\'s middle', 'export const startColOf = (gw) => (gw > GW ? Math.floor(gw / 2) : START.c)', 'export const startColOf = () => START.c'],
        ['#1973: the wide-board mirror is never drawn', 'if (!seen.has(k)) { seen.add(k); walls.push([mc, r]) }', 'if (!seen.has(k)) { seen.add(k); void mc }'],
        ['#2032: the specials leave the bonus rounds', 'room.crates.push({ c: bc, r: br, weapon: idx === 3 ? \'homing\' : \'flame\' })', 'room.crates.push({ c: bc, r: br, weapon: idx === 3 ? \'laser\' : \'gun\' })'],
    ]
    const SPRITE = 'src/games/SmashTV/sprite.js'
    const SPRITE_MUTANTS = [
        ['guns drop to the waist (pose law: shoulder carriage)', 'export const CARRIAGE = { back: 1, rise: 2.5 }', 'export const CARRIAGE = { back: 0, rise: 0 }'],
    ]
    const PLANNER = 'src/games/SmashTV/planner.js'
    const PLANNER_MUTANTS = [
        ['#2032: the seat walks onto the dropped flamer', 'if (d > 16) return inp', 'if (d > -1e9) return inp'],
        ['#2491: the lane-sound duel is deaf again (seed 2 forfeits the duel\'s 700 — #2542 re-pinned after #2540 un-wedged seed 4)', 'if (staticDuel && Math.abs(qx) > Math.abs(qy) && !hOpen && vOpen) {', 'if (false) {'],
        ['#2491: the pilot loiters under queued spawns again', 'if (hot && hd < 40) {', 'if (hot && hd < -40) {'],
        ['#2491: the dry-tank reload never fires', "const dry = p.weapon === 'laser' && gs.energy < CFG.dryLimit", 'const dry = false'],
        ['#2507: the autopilot re-hardcodes its own threshold and drifts off the HUD', 'gs.energy < CFG.dryLimit', 'gs.energy < 44'],
    ]
    const JUICE = 'src/games/SmashTV/juice.js'
    const JUICE_MUTANTS = [
        ['#2044: gibs shrink to burst sparks', "[3, 4, '#c81f2f'], // torso chunk (the big one)", "[1, 1, '#c81f2f'], // torso chunk (the big one)"],
        ['#2044: the bone chip drowns in the red', "[1, 3, '#f0e6d8'], // bone chip", "[1, 3, '#c81f2f'], // bone chip"],
        ['#2044: gore vanishes before the arc reads', 'export const GORE_TICKS = 34', 'export const GORE_TICKS = 8'],
        ['#2044: gibs float — no weight on the splatter', 'export const GORE_GRAV = 0.22', 'export const GORE_GRAV = 0'],
        ['#2044: the floor dries instantly', 'export const STAIN_TICKS = 120', 'export const STAIN_TICKS = 4'],
        ['#4722: every droid scorches the same size — the heavies lose their dish', 'export const scorchSize = (kind, bossAdd) => bossAdd ? 2 : kind === \'boss\' ? 3 : kind === \'heavy\' ? 3 : kind === \'turret\' || kind === \'thrower\' ? 2 : 1', 'export const scorchSize = () => 1'],
        ['#4722: the burn cools instantly — the room forgets its scars', 'export const SCORCH_TICKS = 96', 'export const SCORCH_TICKS = 4'],
        ['#1978: the pan regrows its 2 px hops', 'export const CAM_PAN = 1', 'export const CAM_PAN = 2'],
        ['#1978: respawns drift across the board instead of snapping', 'export const CAM_SNAP = 24', 'export const CAM_SNAP = 1e9'],
        ['#1978: the far-door confirm is switched off', 'export const FAR_EXIT_PX = 96', 'export const FAR_EXIT_PX = 1e9'],
        ['#2011: the walk-home swell never stirs', 'dPx > FAR_EXIT_PX ? Math.min(1, dPx / boardPx) : 0', '0'],
        ['#2011: the settle leans away from the door', 'Math.sign(doorDx) * Math.min(Math.abs(doorDx), CAM_LEAD)', '-Math.sign(doorDx) * Math.min(Math.abs(doorDx), CAM_LEAD)'],
        ['#2011: the camera stops settling toward the exit', 'export const CAM_LEAD = 8', 'export const CAM_LEAD = 0'],
        ['#2089: the edge budget re-spends itself on marks already in frame', 'if (side) off.push({ ...m, side })', 'off.push({ ...m, side })'],
        ['#2089: the edge budget shrinks and drops far-half threats', 'export const MARK_CAP = 8', 'export const MARK_CAP = 2'],
        ['#2507: the entry ring fades to nothing', 'export const entryRingPhase = (age) => (age < ADD_TELEGRAPH ? 1 - age / ADD_TELEGRAPH : 0)', 'export const entryRingPhase = () => 0'],
        ['#2507: the entry ring never opens', 'export const entryRingR = (age) => 4 + 11 * Math.min(Math.max(age, 0), ADD_TELEGRAPH) / ADD_TELEGRAPH', 'export const entryRingR = () => 4'],
        ['#2521: the reveal never opens wide', 'if (t <= ZOOM_HOLD) return ENTRY_ZOOM', 'if (t <= ZOOM_HOLD) return 1'],
        ['#2521: the push-in overshoots past play scale', 'return ENTRY_ZOOM + (1 - ENTRY_ZOOM) * u * u * (3 - 2 * u)', 'return Math.min(1.2, ENTRY_ZOOM + (1 - ENTRY_ZOOM) * u * u * (3 - 2 * u) + 0.08)'],
        ['#4725: shards shrink to burst sparks', "[2, 3, '#8d99b5'], // chassis plate, tall", "[1, 1, '#8d99b5'], // chassis plate, tall"],
        ['#4725: machines bleed — a gore red joins the steel', "[2, 2, '#ffb04f'], // hot core glint", "[2, 2, '#c81f2f'], // hot core glint"],
        ['#4725: shards float — the plates have no weight', 'export const SHARD_GRAV = 0.19', 'export const SHARD_GRAV = 0'],
        ['#4725: plates outlive the gore', 'export const SHARD_TICKS = 30', 'export const SHARD_TICKS = 44'],
        ['#4725: the walkcam keeps its eye', 'col: LENS_COL', "col: '#b8c6dc'"],
    ]
    const IDX = 'src/games/SmashTV/index.jsx'
    const IDX_MUTANTS = [
        ['#4712: the bark rides the bottom rail again', 'text(toastMsg, CW / 2, CH - CELL - 10,', 'text(toastMsg, CW / 2, CH - 18,'],
        ['#4722: the kill stops stamping a scorch — the wreck sits on bare floor', 'scorches.push({ x: e.x, y: e.y + 2, r: scorchSize(e.kind, e.bossAdd), set: scorchSet(), t: 0 })', 'void 0'],
        ['#4722: the scorch goes undrawn — the stamp never reaches the floor', 'drawScorches() // #4722: the droid burns cool into the same floor, under everything', 'void 0 // #4722: the droid burns cool into the same floor, under everything'],
        ['#1978: the far-door confirm goes blind', 'if (farExitPx(q.x, q.y, doors) > FAR_EXIT_PX) {', 'if (false) {'],
        ['#1978: the combo pop slides back onto the door row', 'ctx.translate(CW / 2 + camX, HUD_H + 48)', 'ctx.translate(CW / 2 + camX, HUD_H + 30)'],
        ['#2011: the swell drops out of the bed', 'MURMUR.vol + MURMUR_SWELL * (e.hype || 0)', 'MURMUR.vol'],
        ['#2011: the camera never settles toward the exit', 'camLead(leadDx, bd)', '0'],
        ['#2507: the dry meter goes numb (bar holds slate)', 'const dryTank = powerLow(gs.weapon, gs.energy, CFG.dryLimit)', 'const dryTank = false'],
        ['#2507: the dry ping goes mute at the reload edge', 'powerLow(gs.weapon, gs.energy, CFG.dryLimit) && gs.tick % POWER_PING.every', 'false && gs.tick % POWER_PING.every'],
        ['#2507: room spawns lose their ring — the hook re-gates to boss adds', 'bornFx.push({ x: e.x, y: e.y, t: 0 })', 'if (e.bossAdd) bornFx.push({ x: e.x, y: e.y, t: 0 })'],
        ['#2521: the zoom transform dies — the reveal never widens the frame', 'ctx.scale(zs, zs)', 'ctx.scale(1, zs)'],
        ['#2521: edge chips go blind through the pull-back', 'edgeMarks(marks, camX - zOver, CW / zs)', 'edgeMarks(marks, camX - zOver, CW)'],
        ['#2521: room entry forgets to arm the reveal', 'roomTotal = 0; roomBump = 0; clearedAt = -1; zt = 0', 'roomTotal = 0; roomBump = 0; clearedAt = -1'],
        ['#4725: droid kills stop spraying steel', 'for (const g of shardSet(undefined, e.kind === \'walkcam\')) gibs.push({ x: e.x, y: e.y, ...g, t: 0, fam: \'metal\', life: SHARD_TICKS })', 'void 0'],
        ['#4725: the walkcam lens never drops', "shardSet(undefined, e.kind === 'walkcam')", 'shardSet(undefined, false)'],
        ['#4725: the contestant dies clean — no gore at the seat', "for (const g of goreSet()) gibs.push({ x: seat.x, y: seat.y, ...g, t: 0, fam: 'red', life: GORE_TICKS })", 'void 0'],
        ['#4725: the burst rides whoever holds the gun', 'const seat = gs.players[e.pi || 0] || gs.player', 'const seat = gs.player'],
        ['#4725: the crowd gets hardware instead of gore', "for (const g of goreSet()) gibs.push({ x: e.x, y: e.y, ...g, t: 0, fam: 'red', life: GORE_TICKS })", "for (const g of shardSet()) gibs.push({ x: e.x, y: e.y, ...g, t: 0, fam: 'red', life: GORE_TICKS })"],
        ['#4725: the hook stops reporting the steel family', "metal: gibs.filter((p) => p.fam === 'metal').length, ", ''],
    ]
    const targets = [[SIM, MUTANTS], [SPRITE, SPRITE_MUTANTS], [LEVELS, LEVELS_MUTANTS], [PLANNER, PLANNER_MUTANTS], [JUICE, JUICE_MUTANTS], [IDX, IDX_MUTANTS]]
    let died = 0, total = 0
    for (const [file, muts] of targets) {
        const orig = readFileSync(file, 'utf8')
        for (const [name, from, to] of muts) {
            total++
            if (!orig.includes(from)) { ok(false, `mutant ${name}: anchor missing`); continue }
            plant(file, orig.replace(from, to))
            const res = spawnSync('node', ['scripts/smashcheck.mjs'], { encoding: 'utf8' })
            if (res.status !== 0) { died++; ok(true, `mutant ${name} caught`) }
            else ok(false, `mutant ${name} SURVIVED`)
        }
        pull(file)
    }
    ok(died === total, 'all mutants die', `${died}/${total}`)
}

console.log(fails ? `FAIL ${fails} (pass ${passes})` : `PASS ${passes}`)
process.exit(fails ? 1 : 0)
