// BIG LOOP — the pure simulation. No canvas, no React: a fixed-timestep rail
// flight you can run headless from Node (scripts/bigloopcheck.mjs) or drive
// from the attract planner. Deterministic by construction: every attack is a
// function of a tick counter and the player's position — no RNG anywhere, so
// the same seed + same inputs replay to the same hash, bit for bit.
//
// World frame: the rail runs along +z ("d" is distance along it). x is the
// lateral axis (±X_LIMIT), y is height above the rail path. The camera is
// carried forward automatically — the player only strafes, climbs/drops and
// shoots. Loops live on the rail as (start, len) spans; while the camera is
// inside one, the roll angle sweeps a full turn and speed eases at the top.

export const VIEW_W = 320
export const VIEW_H = 224
export const HORIZON_Y = 92       // where depth → infinity lands on screen
export const FOCAL = 190          // perspective constant: scale = FOCAL/depth
export const CAM_HEIGHT = 5.5     // camera hovers this far above the rail path

export const X_LIMIT = 12         // strafe bounds
export const Y_MIN = 1.2, Y_MAX = 9
export const FLY_SPEED = 16       // base forward speed (units/s)
export const FIRE_EVERY = 8       // ticks between shots while holding fire
export const MAX_BULLETS = 14
export const CONTINUES = 2        // arcade continues owed per run (#7670)
export const CONT_WINDOW = 300    // ticks the window stays open after the last life
export const INVULN_TICKS = 96
export const SPREAD_TICKS = 720   // the orb's gift: 12 s at 60 ticks/s
export const SPREAD_VX = 2.2      // wing-shot lateral speed (units/s)
export const BURST_TICKS = 36       // a kill burst's whole life, in ticks (#12351)
export const BURST_SHAKE_DECAY = 12 // ticks for the kill shake to reach zero (#12351)

// Steering model — one source of truth: the sim integrates it, the planner
// forward-simulates it. Steady-state speed = ax/60/(1-damp) ≈ 1.0 u/tick
// lateral, ≈ 0.74 vertical: a full-field sweep in ~0.4 s (arcade-snappy,
// but committed fire stays dodgeable with early movement).
export const STEER = { ax: 11, ay: 8, damp: 0.82 }

// The three rings of the Big Loop. Slice 1 builds the rail, the loop and the
// boss per the issue; zones 2–3 already share the engine (their events come
// from zoneEvents) but the slice-1 ship targets RING ONE end to end.
// Loop spans are in rail units: ~36–44 units at speed 16–20 is a 2–2.5 s
// full-turn beat (with the apex ease), not a long detour.
export const ZONES = [
    { name: 'RING ONE',    len: 2400, speed: 16, loops: [[900, 36]],  boss: 'THE LONG' },
    { name: 'RING TWO',    len: 2800, speed: 18, loops: [[700, 40], [1900, 40]], boss: 'THE LONG' },
    { name: 'RING THREE',  len: 3200, speed: 20, loops: [[600, 44], [1500, 44], [2400, 44]], boss: 'THE LONG' },
]

// Each ring's THE LONG flies its own path and keeps its own attack cadence
// (#7599 gap 2): pure tables keyed by zone, so the schedule stays a function
// of (tick, zone) — deterministic by proof, and the three fights are no
// longer one Lissajous with a bigger health bar. RING ONE is the slice-1
// original, pinned event for event.
const BOSS_STYLE = [
    // RING ONE: the wandering Lissajous — a 5-shot aimed fan, a 12-shot ring burst
    { path: (t) => ({ x: Math.sin(t * 0.021) * 7, y: 4 + Math.sin(t * 0.033 + 1.3) * 2.5 }),
      fan: { offs: [-2, -1, 0, 1, 2], spread: 2.2, spd: 24, every: 150 },
      burst: { every: 260, shots: 12 } },
    // RING TWO: a wide, flat sweep — the fan turns thin (3 shots) but comes faster
    { path: (t) => ({ x: Math.sin(t * 0.032) * 8.5, y: 3 + Math.sin(t * 0.009) * 1.4 }),
      fan: { offs: [-1, 0, 1], spread: 2.6, spd: 26, every: 110 },
      burst: { every: 240, shots: 10 } },
    // RING THREE: the diving serpent — slow lateral drift over a deep y-dive,
    // a heavy 2-shot pincer fan, and the widest ring burst (16 shots)
    { path: (t) => ({ x: Math.sin(t * 0.012) * 5, y: 2.2 + (1 + Math.cos(t * 0.026)) * 2.75 }),
      fan: { offs: [-1, 1], spread: 3.4, spd: 22, every: 190 },
      burst: { every: 240, shots: 16 } },
]

// The head path of a ring's serpent at its own tick — pure of (t, zoneIdx).
export function bossPath(t, zoneIdx = 0) {
    return (BOSS_STYLE[zoneIdx] ?? BOSS_STYLE[0]).path(t)
}

// Deterministic hash — stands in for RNG where a spawn needs variety.
export function hash01(n) {
    const s = Math.sin(n * 12.9898) * 43758.5453
    return s - Math.floor(s)
}

// The event table for a zone: what sits on the rail and where. Enemies are
// (d, kind); rings are SKYRINGS to fly through. Pure function of zone + seed —
// the SEED salts the layout (so reset(seed) + the same pads replay exactly,
// and a different seed flies a different rail), but every attack in flight
// stays a pure function of tick and position: no runtime randomness at all.
const SEED_SALT = 7919
export function zoneEvents(zoneIdx, seed = 0) {
    const z = ZONES[zoneIdx]
    const salt = (seed >>> 0) * SEED_SALT
    const h = (n) => hash01(n + salt)
    const ev = []
    let i = 0
    for (let d = 160; d < z.len - 140; d += 95 + Math.floor(h(zoneIdx * 97 + i) * 70)) {
        const r = h(zoneIdx * 311 + i * 7)
        // Zone-specific cast (#7593): RING ONE keeps its slice-1 table BYTE
        // FOR BYTE — the replay pins (the damage law's spur at d=160, the orb
        // economy's d=418) read it, and it never moves when the later rings
        // change. Each ring past ONE fields its own foe in place of part of
        // the shared tail (Space Harrier's area-diverse cast, not a palette
        // swap): RING TWO trades its hulk/orb tail for WISPs, RING THREE for
        // ANVILs. The bands are pure functions of zone + seed, like the rest.
        if (zoneIdx === 0) {
            if (r < 0.42) {
                ev.push({ d, kind: 'spur', x0: (h(i * 13 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.8 })
            } else if (r < 0.66) {
                ev.push({ d, kind: 'hulk', x0: (h(i * 29 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.7, phase: h(i * 41) * 6.28 })
            } else if (r < 0.77) {
                ev.push({ d, kind: 'pillar', x0: (h(i * 53 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.85 })
            } else if (r < 0.85) {
                // the spread orb rides the rail like a ring — fly through for the gift
                ev.push({ d, kind: 'orb', x0: (h(i * 59 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.7, y0: 2 + h(i * 73) * 4, phase: h(i * 79) * 6.28 })
            } else {
                ev.push({ d, kind: 'ring', x0: (h(i * 67 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.6, y0: 2 + h(i * 71) * 4 })
            }
        } else if (zoneIdx === 1) {
            // spur 36 / hulk 22 / pillar 10 / wisp 13 / orb 7 / ring 12
            if (r < 0.36) {
                ev.push({ d, kind: 'spur', x0: (h(i * 13 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.8 })
            } else if (r < 0.58) {
                ev.push({ d, kind: 'hulk', x0: (h(i * 29 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.7, phase: h(i * 41) * 6.28 })
            } else if (r < 0.68) {
                ev.push({ d, kind: 'pillar', x0: (h(i * 53 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.85 })
            } else if (r < 0.81) {
                ev.push({ d, kind: 'wisp', x0: (h(i * 83 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.7, y0: 4.2 + h(i * 89) * 2.6, phase: h(i * 101) * 6.28 })
            } else if (r < 0.88) {
                ev.push({ d, kind: 'orb', x0: (h(i * 59 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.7, y0: 2 + h(i * 73) * 4, phase: h(i * 79) * 6.28 })
            } else {
                ev.push({ d, kind: 'ring', x0: (h(i * 67 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.6, y0: 2 + h(i * 71) * 4 })
            }
        } else {
            // spur 34 / hulk 22 / pillar 10 / anvil 12 / orb 8 / ring 14
            if (r < 0.34) {
                ev.push({ d, kind: 'spur', x0: (h(i * 13 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.8 })
            } else if (r < 0.56) {
                ev.push({ d, kind: 'hulk', x0: (h(i * 29 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.7, phase: h(i * 41) * 6.28 })
            } else if (r < 0.66) {
                ev.push({ d, kind: 'pillar', x0: (h(i * 53 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.85 })
            } else if (r < 0.78) {
                ev.push({ d, kind: 'anvil', x0: (h(i * 103 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.6, y0: 6.5 + h(i * 107) * 1.5 })
            } else if (r < 0.86) {
                ev.push({ d, kind: 'orb', x0: (h(i * 59 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.7, y0: 2 + h(i * 73) * 4, phase: h(i * 79) * 6.28 })
            } else {
                ev.push({ d, kind: 'ring', x0: (h(i * 67 + zoneIdx) - 0.5) * 2 * X_LIMIT * 0.6, y0: 2 + h(i * 71) * 4 })
            }
        }
        i++
    }

    // Set pieces (#7599 gap 1): each ring past ONE carries two landmark
    // formations at its middle — scenes, not scatter. Built only from the
    // ring's own cast (no new kinds, no new physics, no art): RING TWO opens
    // THE GATE (a spur wall across the strafe field with one two-slot lane
    // gap) and flies the WISP CHEVRON (a V of wisps cradling the lane, tips
    // low at the heart, arms rising to the rails); RING THREE fields the IRON
    // WALL (a spur wall with one anvil anchored over its gap as overwatch)
    // and the ANVIL ESCORT (two anvils flanking a SKYRING prize). Shared-cast
    // events within ±25 of a formation are suppressed so the scene reads
    // clean, and the table is re-sorted by d — spawnAhead consumes in list
    // order. The gap side salts with the seed (a different seed opens the
    // wall in a different lane); everything else is fixed geometry, pure of
    // (zone, seed). RING ONE's slice-1 table never moves — no formations.
    if (zoneIdx > 0) {
        const SETS = zoneIdx === 1
            ? [{ d: 1064, build: 'gate', salt: 5001 }, { d: 1736, build: 'chevron', salt: 5002 }]
            : [{ d: 1120, build: 'wall', salt: 5003 }, { d: 2240, build: 'escort', salt: 5004 }]
        const SLOTS = [-9.6, -6.4, -3.2, 0, 3.2, 6.4, 9.6] // ram reach is ±1.6
        for (const s of SETS) {
            for (let k = ev.length - 1; k >= 0; k--) {
                if (Math.abs(ev[k].d - s.d) <= 25) ev.splice(k, 1)
            }
            if (s.build === 'gate' || s.build === 'wall') {
                // one two-slot gap: the neighbours sit 6.4 apart, so the safe
                // lane through the wall is 6.4 wide (|x - gapX| < 3.2)
                const gapAt = Math.floor(h(s.salt) * (SLOTS.length - 1))
                const gapX = (SLOTS[gapAt] + SLOTS[gapAt + 1]) / 2
                for (let j = 0; j < SLOTS.length; j++) {
                    if (j === gapAt || j === gapAt + 1) continue
                    ev.push({ d: s.d, kind: 'spur', x0: SLOTS[j] })
                }
                if (s.build === 'wall') {
                    // the overwatch: an anvil anchored above the gap rains slow
                    // shells on anyone threading it — the wall's own toll
                    ev.push({ d: s.d, kind: 'anvil', x0: gapX, y0: 7.5 })
                }
            } else if (s.build === 'chevron') {
                for (let j = -2; j <= 2; j++) {
                    ev.push({ d: s.d, kind: 'wisp', x0: j * 5, y0: 3.2 + Math.abs(j) * 1.8, phase: h(s.salt + j * 7) * 6.28 })
                }
            } else {
                // the escort: anvils high on the flanks, the prize low between
                ev.push({ d: s.d, kind: 'anvil', x0: -6, y0: 7 })
                ev.push({ d: s.d, kind: 'ring', x0: 0, y0: 3 })
                ev.push({ d: s.d, kind: 'anvil', x0: 6, y0: 7 })
            }
        }
        ev.sort((a, b) => a.d - b.d) // stable: formation members keep push order
    }
    return ev
}

export function makeRun(zoneIdx = 0, seed = 0) {
    return {
        zoneIdx,
        seed: seed >>> 0,
        phase: 'title',           // title | rail | boss | clear | dead | gameover | won
        t: 0,                     // global tick counter (drives everything)
        d: 0,                     // distance along the rail
        speed: ZONES[zoneIdx].speed,
        x: 0, y: 3,               // player position on the rail cross-section
        vx: 0, vy: 0,
        lives: 3, score: 0,
        invuln: 0, fireCd: 0, bossSpawned: false,
        flash: 0,                 // white-flash ticks on a hit
        bullets: [],              // {d, x, y} player shots, running away in +d
        ebullets: [],             // enemy/boss shots, running toward the camera
        enemies: [],              // spawned from zoneEvents as the rail nears them
        evCursor: 0,
        events: zoneEvents(zoneIdx, seed >>> 0),
        roll: 0,                  // current loop roll angle (radians)
        loopT: -1,                // -1 = not in a loop; else 0..1 progress
        boss: null,               // {hp, max, t, x, y} when phase === 'boss'
        clearT: 0,
        deadT: 0,
        hurtSfx: 0, ringSfx: 0, killSfx: 0, orbSfx: 0, wispSfx: 0, anvilSfx: 0,
        enrageSfx: 0,              // THE LONG's enrage announce edge (#7711)
        enrageFlash: 0,            // frame window for the enrage halo burst
        spread: 0,                 // ticks of 3-way fire left (orb pickup)
        contLeft: CONTINUES,       // continues owed this run (#7670)
        contT: 0,                  // ticks left in the open continue window
        msg: '',                  // transient banner ("SKYRING +500", "THE LONG!")
        msgT: 0,
        kills: [],                // kill bursts — art-state only, never hashed (#12351)
    }
}

// Roll profile for the loop: a full turn of camera rotation, eased at the top
// (weightless) and re-spun at the exit. s = progress 0..1 through the loop.
export function rollAt(s) {
    // smooth ease-in/out around the apex so the top feels floaty
    const ease = s < 0.5 ? 2 * s * s : 1 - 2 * (1 - s) * (1 - s)
    return ease * Math.PI * 2
}

// Camera height above ground while on a loop (world y offset added to y).
export function loopYAt(s) {
    return 1 - Math.cos(s * Math.PI * 2) // 0 → 2 → 0 across the loop (R = 1 unit scale)
}

function spawnAhead(st) {
    const z = ZONES[st.zoneIdx]
    while (st.evCursor < st.events.length && st.events[st.evCursor].d < st.d + 130) {
        const e = st.events[st.evCursor]
        st.enemies.push({
            kind: e.kind, d: e.d, x0: e.x0, y0: e.y0 ?? 2.2, phase: e.phase ?? 0,
            x: e.x0, y: e.y0 ?? 2.2, hp: e.kind === 'anvil' ? 6 : e.kind === 'pillar' ? 3 : e.kind === 'hulk' ? 4 : 2,
            fire: 40 + Math.floor(hash01(st.evCursor * 3 + st.seed * SEED_SALT) * 40),
            dead: false,
        })
        st.evCursor++
    }
    void z
}

function inLoopAt(d, zoneIdx) {
    const z = ZONES[zoneIdx]
    for (const [start, len] of z.loops) {
        if (d >= start && d < start + len) return (d - start) / len
    }
    return -1
}

// Where an entity sits in loop-space: entities past a loop keep their rail y,
// the camera's own y/roll are what spin (art.js handles the visual).
function playerY(st) {
    const s = st.loopT
    return st.y + (s >= 0 ? loopYAt(s) * 9 : 0)
}

export function tickBigLoop(st, input) {
    st.t++
    const z = ZONES[st.zoneIdx]

    // ---- banners / sfx timers -------------------------------------------
    if (st.msgT > 0) st.msgT--
    if (st.flash > 0) st.flash--
    if (st.hurtSfx > 0) st.hurtSfx--
    if (st.ringSfx > 0) st.ringSfx--
    if (st.killSfx > 0) st.killSfx--
    if (st.orbSfx > 0) st.orbSfx--
    if (st.wispSfx > 0) st.wispSfx--
    if (st.anvilSfx > 0) st.anvilSfx--
    if (st.enrageSfx > 0) st.enrageSfx--
    if (st.enrageFlash > 0) st.enrageFlash--
    if (st.kills.length) {
        for (const k of st.kills) k.age++
        st.kills = st.kills.filter(k => k.age < BURST_TICKS)
    }
    if (st.spread > 0) st.spread--
    if (st.invuln > 0) st.invuln--

    if (st.phase === 'title' || st.phase === 'gameover' || st.phase === 'won') {
        // the continue window (#7670): the arcade books your fall — FIRE inside
        // the window rides the ring you fell on again, score and all; outside it
        // (or with the continues spent) the run ends exactly as it always did
        if (st.phase === 'gameover' && st.contT > 0) {
            st.contT = Math.max(0, st.contT - 1)
            if (input.shoot && st.contLeft > 0) {
                st.contLeft--
                const keep = { score: st.score, t: st.t, spread: st.spread, contLeft: st.contLeft }
                Object.assign(st, makeRun(st.zoneIdx, st.seed), keep)
                st.phase = 'rail'
                st.invuln = INVULN_TICKS
                st.msg = 'CONTINUE'
                st.msgT = 90
            }
            return st
        }
        // attract keeps the rail alive behind the title: ghost flight
        st.d = (st.d + 6 / 60) % z.len
        st.loopT = inLoopAt(st.d, st.zoneIdx)
        st.roll = st.loopT >= 0 ? rollAt(st.loopT) : 0
        return st
    }

    if (st.phase === 'dead') {
        st.deadT--
        if (st.deadT <= 0) {
            if (st.lives <= 0) { st.phase = 'gameover'; st.contT = CONT_WINDOW; return st }
            // respawn where we died: a boss kill keeps the arena, not the rail
            st.phase = st.bossSpawned ? 'boss' : 'rail'
            st.x = 0; st.y = 3; st.invuln = INVULN_TICKS
            st.bullets.length = 0; st.ebullets.length = 0
        }
        return st
    }

    if (st.phase === 'clear') {
        st.clearT--
        st.d += 4 / 60
        st.roll *= 0.9
        if (st.clearT <= 0) {
            if (st.zoneIdx >= ZONES.length - 1) { st.phase = 'won'; return st }
            // next ring: fresh rail, fresh world, keep score, lives, the
            // global tick (t drives the weave phases — it must never reset)
            // and any spread still burning
            const keep = { score: st.score, lives: st.lives, t: st.t, spread: st.spread, contLeft: st.contLeft }
            Object.assign(st, makeRun(st.zoneIdx + 1, st.seed), keep)
            st.phase = 'rail'
            st.msg = ZONES[st.zoneIdx].name; st.msgT = 120
        }
        return st
    }

    // ---- forward motion ---------------------------------------------------
    let sp = z.speed
    const s = inLoopAt(st.d, st.zoneIdx)
    st.loopT = s
    if (s >= 0) {
        // ease at the apex of the loop — the weightless beat
        const top = 1 - Math.abs(s - 0.5) * 2 // 0 at entry/exit, 1 at apex
        sp *= 1 - 0.3 * top
    }
    st.roll = s >= 0 ? rollAt(s) : 0
    st.d += (st.speed = sp) / 60

    // ---- steering ----------------------------------------------------------
    // Tuned so a full-field sweep from rest takes ~0.5 s (29 ticks): fast
    // enough to feel arcade, slow enough that committed fire is dodgeable
    // with early movement. The planner forward-simulates these exact
    // constants (STEER).
    const ax = (input.x || 0) * STEER.ax
    const ay = (input.y || 0) * STEER.ay
    st.vx = st.vx * STEER.damp + ax / 60
    st.vy = st.vy * STEER.damp + ay / 60
    st.x = Math.max(-X_LIMIT, Math.min(X_LIMIT, st.x + st.vx))
    st.y = Math.max(Y_MIN, Math.min(Y_MAX, st.y + st.vy))

    // ---- firing ------------------------------------------------------------
    st.fireCd = (st.fireCd || 0) - 1
    if (input.shoot && st.fireCd <= 0 && st.bullets.length < MAX_BULLETS) {
        st.fireCd = FIRE_EVERY
        // shoot where you face: lateral/vertical intent tilts the shot
        const vx0 = (input.x || 0) * 5
        const vy0 = (input.y || 0) * 3
        // the orb's gift: a 3-way volley — centre shot plus two diverging wings
        const volley = st.spread > 0 ? [-SPREAD_VX, 0, SPREAD_VX] : [0]
        for (const wing of volley) {
            if (st.bullets.length >= MAX_BULLETS) break
            st.bullets.push({ d: st.d + 2, x: st.x + (input.x || 0) * 0.6, y: playerY(st) + 0.6, vx: wing + vx0, vy: vy0 })
        }
    }
    for (const b of st.bullets) { b.d += 70 / 60; b.x += b.vx / 60; b.y += b.vy / 60 }
    st.bullets = st.bullets.filter(b => b.d - st.d < 140)

    // ---- world --------------------------------------------------------------
    if (st.phase === 'rail') {
        spawnAhead(st)

        // boss trigger: the rail closes into the arena
        if (st.d >= z.len - 90 && !st.bossSpawned) {
            st.phase = 'boss'
            st.bossSpawned = true
            st.boss = { hp: 60 + st.zoneIdx * 30, max: 60 + st.zoneIdx * 30, t: 0, x: 0, y: 4, enraged: false }
            st.msg = z.boss; st.msgT = 120
            st.enemies.length = 0
        }
    }

    for (const e of st.enemies) {
        if (e.dead) continue
        const rel = e.d - st.d
        if (rel > 130 || rel < -6) continue
        // movement: spurs home laterally, hulks weave, pillars/rings hold
        if (e.kind === 'spur') {
            e.x += Math.max(-1, Math.min(1, st.x - e.x)) * 3.2 / 60
            if (--e.fire <= 0 && rel < 90 && rel > 8) {
                e.fire = 110
                fireAimed(st, e, st.x, playerY(st), 26)
            }
        } else if (e.kind === 'hulk') {
            e.x = e.x0 + Math.sin(st.t * 0.045 + e.phase) * 5
            if (--e.fire <= 0 && rel < 100 && rel > 10) {
                e.fire = 160
                for (const off of [-6, 0, 6]) fireAimed(st, e, st.x, playerY(st), 22, off)
            }
        } else if (e.kind === 'wisp') {
            // RING TWO's light (#7593): holds its lane, bobs vertically on
            // the global tick — pure, and the bob IS the dodge: the rider
            // tracks y and shoots where it faces. One fast aimed shot.
            e.y = e.y0 + Math.sin(st.t * 0.06 + e.phase) * 2.6
            if (--e.fire <= 0 && rel < 85 && rel > 10) {
                e.fire = 120
                fireAimed(st, e, st.x, playerY(st), 25)
                st.wispSfx = 10
            }
        } else if (e.kind === 'anvil') {
            // RING THREE's bombardment platform (#7593): anchored high, drops
            // heavy shells SLOW (spd 15 — a readable flight, a weave puzzle
            // against the twitch-dodge the faster cast demands), alternating
            // a ±2.2 pincer pair and a single centre shot by global-tick
            // parity. Every shell is committed at launch like any other.
            if (--e.fire <= 0 && rel < 100 && rel > 12) {
                e.fire = 90
                if (Math.floor(st.t / 90) % 2 === 0) {
                    fireAimed(st, e, st.x - 2.2, playerY(st), 15)
                    fireAimed(st, e, st.x + 2.2, playerY(st), 15)
                } else {
                    fireAimed(st, e, st.x, playerY(st), 15)
                }
                st.anvilSfx = 12
            }
        }
        // enemy body ram: close range, near lateral
        if (rel < 3 && rel > -2 && st.invuln <= 0 &&
            Math.abs(e.x - st.x) < 1.6 && Math.abs(e.y - playerY(st)) < 2 &&
            (e.kind === 'spur' || e.kind === 'hulk' || e.kind === 'pillar' ||
             e.kind === 'wisp' || e.kind === 'anvil')) {
            hurt(st)
        }
        // skyring: fly through for bonus
        if (e.kind === 'ring' && !e.taken && rel < 1 && rel > -3 &&
            Math.abs(e.x - st.x) < 2.2 && Math.abs(e.y0 - st.y) < 2.2) {
            e.taken = true
            st.score += 500
            st.msg = 'SKYRING +500'; st.msgT = 60; st.ringSfx = 12
        }
        // spread orb: fly through for the 3-way volley gift (no score — the gun is the prize)
        if (e.kind === 'orb' && !e.taken && rel < 1 && rel > -3 &&
            Math.abs(e.x - st.x) < 2.2 && Math.abs(e.y0 - st.y) < 2.2) {
            e.taken = true
            st.spread = SPREAD_TICKS
            st.msg = 'SPREAD'; st.msgT = 60; st.orbSfx = 12
        }
    }
    st.enemies = st.enemies.filter(e => !e.dead && e.d - st.d > -8)

    // ---- player bullets vs the world ---------------------------------------
    for (const b of st.bullets) {
        for (const e of st.enemies) {
            if (e.dead || e.kind === 'ring' || e.kind === 'orb') continue
            if (Math.abs(b.d - e.d) < 3 && Math.abs(b.x - e.x) < 1.7 && Math.abs(b.y - e.y) < 2.4) {
                b.dead = true
                e.hp--
                if (e.hp <= 0) {
                    e.dead = true
                    st.score += e.kind === 'anvil' ? 400 : e.kind === 'hulk' ? 250 : e.kind === 'wisp' ? 150 : 100
                    st.killSfx = 8
                    // the burst (#12351): art-state only — the hash never sees it
                    st.kills.push({ kind: e.kind, x: e.x, y: e.y, z: e.d - st.d, age: 0 })
                    if (st.kills.length > 16) st.kills.splice(0, st.kills.length - 16)
                }
                break
            }
        }
        // boss head: depth oscillates around 34; hit window is generous
        if (st.boss && st.phase === 'boss') {
            const bz = bossHead(st)
            if (Math.abs(b.d - st.d - bz.z) < 5 && Math.abs(b.x - bz.x) < 3.4 && Math.abs(b.y - bz.y) < 3) {
                b.dead = true
                st.boss.hp--
                st.killSfx = 6
            }
        }
    }
    st.bullets = st.bullets.filter(b => !b.dead)

    // ---- enemy fire ----------------------------------------------------------
    for (const eb of st.ebullets) {
        eb.d -= eb.spd / 60
        // every shot flies the straight line it was committed to at launch
        eb.x += eb.vx
        eb.y += eb.vy
        if (st.invuln <= 0 && eb.d - st.d < 2.2 && eb.d - st.d > -2 &&
            Math.abs(eb.x - st.x) < 1.5 && Math.abs(eb.y - playerY(st)) < 2) {
            eb.dead = true
            hurt(st)
        }
    }
    st.ebullets = st.ebullets.filter(eb => !eb.dead && eb.d - st.d > -6 && eb.d - st.d < 150)

    // ---- boss ---------------------------------------------------------------
    if (st.phase === 'boss' && st.boss) {
        const B = st.boss
        B.t++
        // head: the ring's own serpent path — a pure function of (B.t, zone),
        // so the attack schedule below stays deterministic by proof.
        const style = BOSS_STYLE[st.zoneIdx] ?? BOSS_STYLE[0]
        const p = style.path(B.t)
        B.x = p.x
        B.y = p.y
        // The enrage latch (#7711): the crossing below 40% hp announces itself —
        // a banner, a flash window and a voice edge the shell can hear. hp only
        // descends, so the latch fires on exactly the tick the old derived
        // threshold first crossed and never again: the cadence math below is
        // bit-identical to the derived boolean it replaces, and a boss respawn
        // mid-fight does not re-announce.
        if (!B.enraged && B.hp > 0 && B.hp < B.max * 0.4) {
            B.enraged = true
            st.msg = 'THE LONG ENRAGES'; st.msgT = 90
            st.enrageSfx = 14
            st.enrageFlash = 18
        }
        const enraged = B.enraged
        const rate = enraged ? 0.62 : 1
        // fan: aimed, every style.fan.every ticks (scaled by phase)
        if (B.t % Math.round(style.fan.every * rate) === 0) {
            for (const off of style.fan.offs) {
                fireAimed(st, { d: st.d + 34, x: B.x + off * 0.8, y: B.y }, st.x, playerY(st), style.fan.spd, off * style.fan.spread)
            }
        }
        // ring burst: radial, no aim — pure geometry on its unit circle
        if (B.t % Math.round(style.burst.every * rate) === 0) {
            for (let i = 0; i < style.burst.shots; i++) {
                const a = (i / style.burst.shots) * Math.PI * 2
                st.ebullets.push({ d: st.d + 34, x: B.x, y: B.y, vx: Math.cos(a) * 0.22, vy: Math.sin(a) * 0.16, spd: 26, radial: true })
            }
        }
        if (B.hp <= 0) {
            st.score += 5000
            st.phase = 'clear'
            st.clearT = 150
            st.msg = 'RING CLEARED'; st.msgT = 150
            st.ebullets.length = 0
        }
    }

    return st
}

// Straight-line aimed fire: the shot is committed at launch to the point the
// player occupied — no homing, so continued movement always dodges. This is
// the genre-honest bullet (Space Harrier's fire flies straight; you move).
function fireAimed(st, from, targetX, targetY, spd, spreadX = 0) {
    const rel = Math.max(4, from.d - st.d)
    const T = rel / ((spd + st.speed) / 60) // ticks until it reaches the camera's d
    st.ebullets.push({
        d: from.d, x: from.x, y: from.y,
        vx: (targetX + spreadX - from.x) / T,
        vy: (targetY - from.y) / T,
        spd,
    })
}

function hurt(st) {
    st.lives--
    st.spread = 0                  // death strips the orb's gift
    st.invuln = INVULN_TICKS
    st.flash = 10
    st.hurtSfx = 14
    st.phase = 'dead'
    st.deadT = 90
}

// Boss head position in (lateral, height, depth-ahead-of-camera) — pure of B.t.
export function bossHead(st) {
    const B = st.boss
    return { x: B.x, y: B.y, z: 34 + Math.sin(B.t * 0.017) * 8 }
}

// Where boss body segment i hangs: the head at an earlier tick. Because the
// head path is pure in t, the whole serpent is a pure function — no history.
export function bossSegment(st, i) {
    const B = st.boss
    const tt = B.t - i * 7
    if (tt < 0) return null
    const p = bossPath(tt, st.zoneIdx)
    return { x: p.x, y: p.y, z: 34 + i * 6 + Math.sin(tt * 0.017) * 8 }
}

// Round-robin hash of the run — the determinism proof in bigloopcheck.
export function stateHash(st) {
    const parts = [st.t, Math.round(st.d * 1e4), Math.round(st.x * 1e4), Math.round(st.y * 1e4),
        st.score, st.lives, st.phase, st.zoneIdx, st.enemies.length, st.bullets.length,
        st.boss ? st.boss.hp : -1, st.roll ? Math.round(st.roll * 1e3) : 0, st.seed | 0, st.spread | 0,
        st.contLeft | 0, st.contT | 0]
    let h = 2166136261
    for (const p of parts) {
        h ^= Math.round(p) & 0xffffffff
        h = Math.imul(h, 16777619)
    }
    return (h >>> 0).toString(16)
}