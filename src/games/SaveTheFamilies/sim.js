// SAVE THE FAMILIES — pure simulation. step(gs, inp) mutates gs deterministically;
// zero Math.random(): every pick (shambler turns, spawns, the kin's wander) comes
// from the seeded LCG in gs.rng, so the same seed + pad stream replays
// hash-for-hash — the determinism law (GAME-SHELL). Node-importable: the harness
// (scripts/savefamiliescheck.mjs) and the attract autopilot (bot.js) drive this
// module with no browser in sight.
//
// The room: one living room (the arena), a door in the right wall. The MARLOW
// family hides here; the GLOOM shuffles in. Touch a family member to rescue them
// (+100 × multiplier); a GLOOM shambler that reaches them — or YOUR bolt — loses
// them (the room's flash, the multiplier reset, another slips in through the
// door, the horde grows by one). A shambler that reaches YOU costs a life.
// Rescue to clear the room: the next round brings one more shambler and a
// faster shuffle (capped). Three lives; zero is game over.
//
// Slice 2 — THE BLOCKER GLOOM: from round 2 the garrison carries one plated
// GLOOM per two (garrisonPlan, capped). Its facing IS its drift axis, and a
// bolt that hits the facing hemisphere is EATEN (the eat event: no score, no
// death) — only a bolt from the side or behind kills it. The hemisphere test is
// the bolt's DIRECTION against the facing (dot < 0 = coming at the plate),
// never proximity: the law the harness pins. Round 1 stays a pure-drifter room,
// byte-identical to slice 1 (the hash carries a blocker's kind and nothing
// else's).
//
// Slice 3 — THE CARAPACE GLOOM: from round 3 the garrison carries carapaces
// too (garrisonPlan, capped) — the issue's third named law, "one is
// invulnerable until hit", read as ARMORED UNTIL ITS FIRST HIT. The shell is
// omnidirectional (never a plate): ANY bolt CRACKS it — consumed, no score, no
// death, the seal breaks (the crack event) — and the NEXT bolt kills. The
// cracked state is sim state and rides the hash (`,C0`/`,C1`): whether the
// next bolt pays is the run's truth, not sight. Rounds 1-2 stay exactly as
// slice 2 left them.

export const VIEW_W = 320
export const VIEW_H = 240

// The arena: walls at these bounds; entity centers stay radius inside.
export const AX0 = 8, AY0 = 18, AX1 = 312, AY1 = 226
// The door — where family members slip in (right wall, mid-height).
export const DOOR = { x: AX1, y: (AY0 + AY1) / 2, half: 12 }

export const CFG = {
    lives: 3,
    playerR: 5, kinR: 4, hordeR: 5, bulletR: 2,
    playerSpeed: 2.1,
    kinWander: 0.55, kinFlee: 1.2, kinFleeR: 52,
    hordeBase: 0.85, hordeStep: 0.06, hordeSpeedCap: 1.25,
    bulletSpeed: 6.5, fireEvery: 9, bulletLife: 200,
    invuln: 90,
    clearBanner: 80,
    kinReentry: 60,
    spawnEvery: 30,
    multCap: 9,
    rescuePts: 100, killPts: 25,
    roundHorde: (round) => Math.min(1 + round, 6), // round 1 → 2 … cap 6
    lostHordeCap: 7,                                // a lost rescue feeds the horde
    blockerCap: 3,                                  // slice 2: the plated ones cap at three
    carapaceCap: 2,                                 // slice 3: the sealed ones cap at two
}

// The garrison law (#7419 slices 2-3): round 1 is the pure-drifter room; from
// round 2 the horde carries one BLOCKER per two GLOOM (capped); from round 3
// it carries CARAPACES too — one per four, rounded up, capped (the debut at
// round 3, a pair from round 4). The plan is the law — makeGame/nextRound
// spawn it, the harness pins it.
export function garrisonPlan(round) {
    const total = CFG.roundHorde(round)
    const blockers = round >= 2 ? Math.min(Math.floor(total / 2), CFG.blockerCap) : 0
    const carapaces = round >= 3 ? Math.min(Math.ceil(total / 4), CFG.carapaceCap) : 0
    return { total, blockers, carapaces }
}

// The family — our own cast (the issue: invent it). The roster rotates per
// rescue; each member carries a palette and a line for the rescue popup.
export const FAMILY = [
    { name: 'MOM', col: '#f2a7c3', line: 'MOM IS SAFE' },
    { name: 'POP', col: '#7fd8c4', line: 'POP IS SAFE' },
    { name: 'KID', col: '#f5d76e', line: 'THE KID MADE IT' },
    { name: 'GRAN', col: '#c9a7f0', line: 'GRAN IS SAFE' },
    { name: 'UNCLE RAY', col: '#f0a35e', line: 'UNCLE RAY IS SAFE' },
]

// The seeded LCG — the one randomness the sim consumes (SmashTV's shape).
function lcg(r) {
    r.v = (Math.imul(r.v, 1103515245) + 12345) & 0x7fffffff
    return r.v / 0x7fffffff
}

const DIRS8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]

function snap8(x, y) {
    if (x === 0 && y === 0) return null
    let bx = 0, by = 0
    if (x > 0.4) bx = 1; else if (x < -0.4) bx = -1
    if (y > 0.4) by = 1; else if (y < -0.4) by = -1
    if (bx === 0 && by === 0) return x > 0 || (x === 0 && y >= 0) ? [1, 0] : [0, 1]
    return [bx, by]
}

function clampArena(e, r) {
    if (e.x < AX0 + r) { e.x = AX0 + r; if (e.dx !== undefined) e.dx = Math.abs(e.dx) }
    if (e.x > AX1 - r) { e.x = AX1 - r; if (e.dx !== undefined) e.dx = -Math.abs(e.dx) }
    if (e.y < AY0 + r) { e.y = AY0 + r; if (e.dy !== undefined) e.dy = Math.abs(e.dy) }
    if (e.y > AY1 - r) { e.y = AY1 - r; if (e.dy !== undefined) e.dy = -Math.abs(e.dy) }
}

// Spawn a point at least minP from the player and minK from the kin, on a
// seeded border-leaning spot inside the arena.
function spawnPoint(gs, minP, minK) {
    for (let tries = 0; tries < 40; tries++) {
        const x = AX0 + 14 + lcg(gs.rng) * (AX1 - AX0 - 28)
        const y = AY0 + 14 + lcg(gs.rng) * (AY1 - AY0 - 28)
        if (Math.hypot(x - gs.player.x, y - gs.player.y) >= minP
            && (!gs.kin || !gs.kin.alive || Math.hypot(x - gs.kin.x, y - gs.kin.y) >= minK)) {
            return { x, y }
        }
    }
    return { x: AX0 + 20, y: AY0 + 20 }
}

function spawnKin(gs) {
    // They slip in through the door — the door is where the room answers.
    const off = (lcg(gs.rng) * 2 - 1) * (DOOR.half - 4)
    gs.kin = {
        who: gs.rescued % FAMILY.length,
        x: AX1 - 12, y: DOOR.y + off,
        dx: -1, dy: 0,
        turnT: 70 + Math.floor(lcg(gs.rng) * 60),
        alive: true, panic: 0,
    }
    gs.events.push({ k: 'reenter', x: gs.kin.x, y: gs.kin.y, who: gs.kin.who })
}

function spawnHorde(gs, kind) {
    const p = spawnPoint(gs, 70, 50)
    const d = DIRS8[Math.floor(lcg(gs.rng) * 8)]
    const e = {
        x: p.x, y: p.y, dx: d[0], dy: d[1],
        turnT: 60 + Math.floor(lcg(gs.rng) * 80),
        walk: lcg(gs.rng) * 6,
    }
    // the BLOCKER's kind rides the entity; drifters carry no field (slice 1's
    // shape, and the hash's). The CARAPACE (slice 3) rides kind + cracked —
    // the seal's state is sim state, the hash watches it.
    if (kind === 'blocker') e.kind = 'blocker'
    if (kind === 'carapace') { e.kind = 'carapace'; e.cracked = false }
    gs.horde.push(e)
    gs.events.push({ k: 'spawn', x: p.x, y: p.y })
}

export function hordeSpeed(gs) {
    return Math.min(CFG.hordeBase + CFG.hordeStep * (gs.round - 1), CFG.hordeSpeedCap)
}

export function makeGame(seed = 0) {
    const gs = {
        seed: seed | 0,
        rng: { v: (((seed * 97 + 13) | 0) || 12345) >>> 0 },
        tick: 0,
        phase: 'play',        // play | clear | over
        phaseT: 0,
        score: 0, lives: CFG.lives,
        round: 1, mult: 1,
        rescued: 0, lost: 0,
        hordeMax: CFG.roundHorde(1),
        spawnT: CFG.spawnEvery, reentryT: 0,
        player: { x: (AX0 + AX1) / 2, y: (AY0 + AY1) / 2, face: { dx: 1, dy: 0 }, cool: 0, invuln: 0 },
        kin: null,
        horde: [],
        bullets: [],
        events: [],
        end: false,
    }
    spawnKin(gs)
    const plan = garrisonPlan(gs.round)
    for (let i = 0; i < plan.total; i++) spawnHorde(gs)
    return gs
}

export function nextRound(gs) {
    gs.round += 1
    gs.horde.length = 0
    gs.bullets.length = 0
    gs.hordeMax = CFG.roundHorde(gs.round)
    gs.spawnT = CFG.spawnEvery
    gs.phase = 'play'
    spawnKin(gs)
    // drifters first, the plated ones after — the garrison's shape is the plan
    const plan = garrisonPlan(gs.round)
    for (let i = 0; i < plan.total - plan.blockers - plan.carapaces; i++) spawnHorde(gs)
    for (let i = 0; i < plan.blockers; i++) spawnHorde(gs, 'blocker')
    for (let i = 0; i < plan.carapaces; i++) spawnHorde(gs, 'carapace')
    gs.events.push({ k: 'round', round: gs.round })
}

function loseKin(gs, x, y, by) {
    gs.kin.alive = false
    gs.mult = 1
    gs.lost += 1
    gs.hordeMax = Math.min(gs.hordeMax + 1, CFG.lostHordeCap)
    gs.reentryT = CFG.kinReentry
    gs.events.push({ k: 'kinLost', x, y, by })
}

// THE one step. inp: { mx, my, fx, fy, fire } — mx/my the move vector (-1..1,
// any length, normalized here), fx/fy the fire vector (analog 360° from a stick,
// digital 8-way from keys; 0,0 = fire the way you face), fire a boolean.
export function step(gs, inp = {}) {
    gs.tick += 1
    gs.events.length = 0
    if (gs.phase === 'over') return gs

    const p = gs.player
    // --- move ---------------------------------------------------------------
    let mx = inp.mx || 0, my = inp.my || 0
    const ml = Math.hypot(mx, my)
    if (ml > 1) { mx /= ml; my /= ml }
    p.x += mx * CFG.playerSpeed
    p.y += my * CFG.playerSpeed
    clampArena(p, CFG.playerR)
    // facing: the fire vector wins; else the move vector (8-way snap for the sprite)
    const aim = snap8(inp.fx || 0, inp.fy || 0)
    if (aim) { p.face.dx = aim[0]; p.face.dy = aim[1] }
    else if (ml > 0.01) { const m = snap8(mx, my); if (m) { p.face.dx = m[0]; p.face.dy = m[1] } }

    if (p.cool > 0) p.cool -= 1
    if (p.invuln > 0) p.invuln -= 1

    if (gs.phase === 'clear') {
        // the room is saved: the GLOOM recedes, the banner counts down
        gs.phaseT -= 1
        if (gs.phaseT <= 0) nextRound(gs)
        return gs
    }

    // --- fire ----------------------------------------------------------------
    if (inp.fire && p.cool <= 0) {
        let dx = inp.fx || 0, dy = inp.fy || 0
        if (dx === 0 && dy === 0) { dx = p.face.dx; dy = p.face.dy }
        const l = Math.hypot(dx, dy) || 1
        dx /= l; dy /= l
        gs.bullets.push({ x: p.x + dx * 7, y: p.y + dy * 7, dx, dy, t: 0 })
        p.cool = CFG.fireEvery
        gs.events.push({ k: 'shoot', x: p.x + dx * 7, y: p.y + dy * 7 })
    }

    // --- the horde keeps spawning up to its max ------------------------------
    if (gs.horde.length < gs.hordeMax) {
        gs.spawnT -= 1
        if (gs.spawnT <= 0) { spawnHorde(gs); gs.spawnT = CFG.spawnEvery }
    }

    // --- GLOOM law: constant-velocity drift, wall bounces, seeded turns -------
    const hs = hordeSpeed(gs)
    for (const e of gs.horde) {
        e.turnT -= 1
        if (e.turnT <= 0) {
            const d = DIRS8[Math.floor(lcg(gs.rng) * 8)]
            e.dx = d[0]; e.dy = d[1]
            e.turnT = 60 + Math.floor(lcg(gs.rng) * 80)
        }
        e.x += e.dx * hs
        e.y += e.dy * hs
        e.walk += hs
        // bounce: reflect the axis that hit a wall (the law the harness pins)
        if (e.x < AX0 + CFG.hordeR) { e.x = AX0 + CFG.hordeR; e.dx = Math.abs(e.dx) }
        if (e.x > AX1 - CFG.hordeR) { e.x = AX1 - CFG.hordeR; e.dx = -Math.abs(e.dx) }
        if (e.y < AY0 + CFG.hordeR) { e.y = AY0 + CFG.hordeR; e.dy = Math.abs(e.dy) }
        if (e.y > AY1 - CFG.hordeR) { e.y = AY1 - CFG.hordeR; e.dy = -Math.abs(e.dy) }
    }

    // --- the family: wander, and FLEE the GLOOM ------------------------------
    const kin = gs.kin
    if (kin && kin.alive) {
        // nearest shambler decides flee-vs-wander
        let near = null, nd = CFG.kinFleeR
        for (const e of gs.horde) {
            const d = Math.hypot(e.x - kin.x, e.y - kin.y)
            if (d < nd) { nd = d; near = e }
        }
        if (near) {
            kin.panic = 12
            const ax = kin.x - near.x, ay = kin.y - near.y
            const al = Math.hypot(ax, ay) || 1
            kin.dx = ax / al; kin.dy = ay / al
            kin.x += kin.dx * CFG.kinFlee
            kin.y += kin.dy * CFG.kinFlee
        } else {
            if (kin.panic > 0) kin.panic -= 1
            kin.turnT -= 1
            if (kin.turnT <= 0) {
                const d = DIRS8[Math.floor(lcg(gs.rng) * 8)]
                kin.dx = d[0]; kin.dy = d[1]
                kin.turnT = 70 + Math.floor(lcg(gs.rng) * 60)
            }
            kin.x += kin.dx * CFG.kinWander
            kin.y += kin.dy * CFG.kinWander
        }
        if (kin.x < AX0 + CFG.kinR) { kin.x = AX0 + CFG.kinR; kin.dx = Math.abs(kin.dx) }
        if (kin.x > AX1 - CFG.kinR) { kin.x = AX1 - CFG.kinR; kin.dx = -Math.abs(kin.dx) }
        if (kin.y < AY0 + CFG.kinR) { kin.y = AY0 + CFG.kinR; kin.dy = Math.abs(kin.dy) }
        if (kin.y > AY1 - CFG.kinR) { kin.y = AY1 - CFG.kinR; kin.dy = -Math.abs(kin.dy) }
    } else if (kin && !kin.alive) {
        gs.reentryT -= 1
        if (gs.reentryT <= 0) spawnKin(gs)
    }

    // --- bullets ---------------------------------------------------------------
    for (let i = gs.bullets.length - 1; i >= 0; i--) {
        const b = gs.bullets[i]
        b.x += b.dx * CFG.bulletSpeed
        b.y += b.dy * CFG.bulletSpeed
        b.t += 1
        if (b.x < AX0 || b.x > AX1 || b.y < AY0 || b.y > AY1 || b.t > CFG.bulletLife) {
            gs.events.push({ k: 'clink', x: b.x, y: b.y })
            gs.bullets.splice(i, 1)
        }
    }

    // --- collisions (rescue mercy first: the touch that saves beats the one that costs) ---
    if (kin && kin.alive) {
        // player × kin — RESCUED
        if (Math.hypot(p.x - kin.x, p.y - kin.y) < CFG.playerR + CFG.kinR) {
            gs.score += CFG.rescuePts * gs.mult
            gs.events.push({ k: 'rescue', x: kin.x, y: kin.y, mult: gs.mult, who: kin.who })
            gs.mult = Math.min(gs.mult + 1, CFG.multCap)
            gs.rescued += 1
            kin.alive = false
            gs.phase = 'clear'
            gs.phaseT = CFG.clearBanner
            return gs
        }
        // bullet × horde — a GLOOM falls; the BLOCKER's plate EATS front bolts
        for (let i = gs.bullets.length - 1; i >= 0; i--) {
            const b = gs.bullets[i]
            for (let j = gs.horde.length - 1; j >= 0; j--) {
                const e = gs.horde[j]
                if (Math.hypot(b.x - e.x, b.y - e.y) < CFG.bulletR + CFG.hordeR) {
                    // the hemisphere test is the bolt's DIRECTION against the
                    // facing — dot < 0 means it came at the plate. Eaten: the
                    // bolt is consumed, the blocker stands, nothing scores.
                    if (e.kind === 'blocker' && b.dx * e.dx + b.dy * e.dy < 0) {
                        gs.bullets.splice(i, 1)
                        gs.events.push({ k: 'eat', x: b.x, y: b.y })
                        break
                    }
                    // the CARAPACE's shell (slice 3): ANY bolt from ANY
                    // direction cracks it — consumed, no score, no death, the
                    // seal breaks; the next bolt kills. Omnidirectional, never
                    // a plate: the hemisphere test is the blocker's alone.
                    if (e.kind === 'carapace' && !e.cracked) {
                        e.cracked = true
                        gs.bullets.splice(i, 1)
                        gs.events.push({ k: 'crack', x: b.x, y: b.y })
                        break
                    }
                    gs.horde.splice(j, 1)
                    gs.bullets.splice(i, 1)
                    gs.score += CFG.killPts
                    gs.events.push({ k: 'kill', x: e.x, y: e.y })
                    break
                }
            }
        }
        // bullet × kin — YOUR AMMO kills the rescuers (the issue's tension)
        for (let i = gs.bullets.length - 1; i >= 0; i--) {
            const b = gs.bullets[i]
            if (Math.hypot(b.x - kin.x, b.y - kin.y) < CFG.bulletR + CFG.kinR) {
                gs.bullets.splice(i, 1)
                loseKin(gs, kin.x, kin.y, 'bullet')
                break
            }
        }
        // horde × kin — the GLOOM reaches them
        if (gs.kin.alive) {
            for (const e of gs.horde) {
                if (Math.hypot(e.x - kin.x, e.y - kin.y) < CFG.hordeR + CFG.kinR) {
                    loseKin(gs, kin.x, kin.y, 'horde')
                    break
                }
            }
        }
    }
    // horde × player — a life
    if (p.invuln <= 0) {
        for (const e of gs.horde) {
            if (Math.hypot(e.x - p.x, e.y - p.y) < CFG.hordeR + CFG.playerR) {
                gs.lives -= 1
                gs.mult = 1
                gs.events.push({ k: 'death', x: p.x, y: p.y })
                if (gs.lives <= 0) {
                    gs.phase = 'over'
                    gs.end = true
                } else {
                    p.invuln = CFG.invuln
                    p.x = (AX0 + AX1) / 2
                    p.y = (AY0 + AY1) / 2
                }
                break
            }
        }
    }
    return gs
}

// The run's digest — every field the sim owns, exact floats. Two runs of one
// seed + pad stream agree here or they are not the same run.
export function stateHash(gs) {
    let h = 0x811c9dc5
    const put = (s) => {
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
    }
    put(`${gs.tick}|${gs.score}|${gs.lives}|${gs.round}|${gs.mult}|${gs.lost}|${gs.phase}|${gs.phaseT}|${gs.rescued}|${gs.rng.v}|${gs.hordeMax}|${gs.spawnT}|${gs.reentryT}|${gs.end ? 1 : 0}`)
    put(`p${gs.player.x},${gs.player.y},${gs.player.face.dx},${gs.player.face.dy},${gs.player.cool},${gs.player.invuln}`)
    if (gs.kin) put(`k${gs.kin.alive ? 1 : 0},${gs.kin.x},${gs.kin.y},${gs.kin.dx},${gs.kin.dy},${gs.kin.turnT},${gs.kin.who},${gs.kin.panic}`)
    for (const e of gs.horde) put(`h${e.x},${e.y},${e.dx},${e.dy},${e.turnT},${e.walk}${e.kind === 'blocker' ? ',B' : e.kind === 'carapace' ? (e.cracked ? ',C1' : ',C0') : ''}`)
    for (const b of gs.bullets) put(`b${b.x},${b.y},${b.dx},${b.dy},${b.t}`)
    return h >>> 0
}