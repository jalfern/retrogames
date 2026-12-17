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
//
// Slice 4 — THE TELEPORTER GLOOM: from round 4 the garrison carries one
// blinking GLOOM (garrisonPlan, capped at ONE — the bomb never multiplies) —
// the issue's fourth named law, "one teleports and explodes". It rides slice
// 1's drift law, then on a seeded cadence it BLINKS: it repositions beside the
// family (the hero, when nobody is at the door) — never on top of them, or the
// telegraph would be skippable — and lights its fuse: it STANDS STILL for
// telegraphTicks (the outrun window: the hero covers ~138px, the ring is 30),
// then DETONATES — kin or hero inside the ring is lost (the boom event; the
// teleporter SURVIVES its own ring and starts the cadence over). One bolt kills
// it at any time: a mid-fuse kill is the DEFUSE. The fuse rides the hash
// (`,T0,<blinkT>` / `,T1,<tg>`): whether the ring is coming is the run's
// truth, not sight. Rounds 1-3 stay exactly as slice 3 left them.
//
// Slice 5 — THE CROWD (README gap 1, MULTI-KIN HERDING): the room seats a
// CROWD of family, not one. kinSeat(round) = min(1+round, 4) MARLOWs slip
// in through the door — the first at round start, the rest one per
// kinReentry breather while the room seats below the crowd AND the round
// still needs saving (kinQuota(round) = kinSeat(round): rescue the whole
// seated crowd and the room clears). Slice 1's wander+flee law rides EVERY
// kin; touch = rescue (+100 × mult, the streak climbs); GLOOM, bolt or ring
// takes THAT kin (the streak dies, the horde grows, the door sends a
// replacement after the breather). The teleporter blinks beside the NEAREST
// kin (the hero when none is in the room). The crowd is the herding play's
// fuel: stand between a GLOOM and a kin and the fleeing kin runs to your
// arms; mass the GLOOM and mow while the crowd scatters. The garrison laws
// (slices 2-4) are untouched — round 1 reseats, that is the slice.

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
    kinSeat: (round) => Math.min(1 + round, 4),   // slice 5: the crowd the room seats
    kinQuota: (round) => Math.min(1 + round, 4),  // rescues that clear the room — the whole seated crowd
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
    teleporterCap: 1,                               // slice 4: the blinking one never multiplies — one bomb per room
    blinkBase: 110,                                 // + a seeded [0,70) jitter between blinks — the bomb arms inside a round
    telegraphTicks: 66,                             // the wind-up: the outrun window (hero covers ~138px)
    blastR: 30,                                     // the ring: kin or hero inside at detonation is lost
    blinkDist: 18,                                  // how close it blinks — BESIDE the target, never on top
}

// The garrison law (#7419 slices 2-4): round 1 is the pure-drifter room; from
// round 2 the horde carries one BLOCKER per two GLOOM (capped); from round 3
// it carries CARAPACES too — one per four, rounded up, capped (the debut at
// round 3, a pair from round 4); from round 4 it carries one TELEPORTER — the
// blinking caste never multiplies (cap ONE: one bomb per room is the law). The
// plan is the law — makeGame/nextRound spawn it, the harness pins it.
export function garrisonPlan(round) {
    const total = CFG.roundHorde(round)
    const blockers = round >= 2 ? Math.min(Math.floor(total / 2), CFG.blockerCap) : 0
    const carapaces = round >= 3 ? Math.min(Math.ceil(total / 4), CFG.carapaceCap) : 0
    const teleporters = round >= 4 ? CFG.teleporterCap : 0
    return { total, blockers, carapaces, teleporters }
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

// Spawn a point at least minP from the player and minK from EVERY kin (the
// crowd shares the law), on a seeded border-leaning spot inside the arena.
function spawnPoint(gs, minP, minK) {
    for (let tries = 0; tries < 40; tries++) {
        const x = AX0 + 14 + lcg(gs.rng) * (AX1 - AX0 - 28)
        const y = AY0 + 14 + lcg(gs.rng) * (AY1 - AY0 - 28)
        if (Math.hypot(x - gs.player.x, y - gs.player.y) >= minP
            && gs.kinList.every((kin) => Math.hypot(x - kin.x, y - kin.y) >= minK)) {
            return { x, y }
        }
    }
    return { x: AX0 + 20, y: AY0 + 20 }
}

// The crowd slips in through the door — the door is where the room answers.
// Membership IS aliveness: a kin leaves the list the moment it is rescued or
// lost (the re-entry timer seats the replacement). Each slip-in takes the
// next roster slot (kinSerial), so a crowd reads as distinct family.
function spawnKin(gs) {
    const off = (lcg(gs.rng) * 2 - 1) * (DOOR.half - 4)
    const kin = {
        who: gs.kinSerial++ % FAMILY.length,
        x: AX1 - 12, y: DOOR.y + off,
        dx: -1, dy: 0,
        turnT: 70 + Math.floor(lcg(gs.rng) * 60),
        panic: 0,
    }
    gs.kinList.push(kin)
    gs.events.push({ k: 'reenter', x: kin.x, y: kin.y, who: kin.who })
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
    // the seal's state is sim state, the hash watches it. The TELEPORTER
    // (slice 4) rides kind + the fuse: blinkT is the cadence to the next
    // blink, tg the wind-up countdown (0 = still drifting).
    if (kind === 'blocker') e.kind = 'blocker'
    if (kind === 'carapace') { e.kind = 'carapace'; e.cracked = false }
    if (kind === 'teleporter') { e.kind = 'teleporter'; e.tg = 0; e.blinkT = CFG.blinkBase + Math.floor(lcg(gs.rng) * 70) }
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
        kinList: [],
        rescuedRound: 0,
        kinSerial: 0,
        horde: [],
        bullets: [],
        events: [],
        end: false,
    }
    // the crowd's first seat is already in — the rest slip in on the breather
    spawnKin(gs)
    gs.reentryT = CFG.kinReentry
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
    // the new round reseats the crowd: the quota resets, the first MARLOW is
    // already in, the door starts the breather cadence for the rest
    gs.kinList.length = 0
    gs.rescuedRound = 0
    spawnKin(gs)
    gs.reentryT = CFG.kinReentry
    // drifters first, the plated ones after, the blinkers last — the garrison's
    // shape is the plan. From round 4 the castes eat the whole slate (drifters
    // can hit zero); a lost rescue still feeds plain drifters back in through
    // the respawns (hordeMax grows with every loss).
    const plan = garrisonPlan(gs.round)
    const drifters = Math.max(0, plan.total - plan.blockers - plan.carapaces - plan.teleporters)
    for (let i = 0; i < drifters; i++) spawnHorde(gs)
    for (let i = 0; i < plan.blockers; i++) spawnHorde(gs, 'blocker')
    for (let i = 0; i < plan.carapaces; i++) spawnHorde(gs, 'carapace')
    for (let i = 0; i < plan.teleporters; i++) spawnHorde(gs, 'teleporter')
    gs.events.push({ k: 'round', round: gs.round })
}

// A kin leaves the crowd — the slot empties and the door schedules the
// replacement (the breather). The ledger is the same for every cause: the
// streak dies, the lost count climbs, the horde grows by one (capped).
function loseKin(gs, kin, by) {
    const i = gs.kinList.indexOf(kin)
    if (i >= 0) gs.kinList.splice(i, 1)
    gs.mult = 1
    gs.lost += 1
    gs.hordeMax = Math.min(gs.hordeMax + 1, CFG.lostHordeCap)
    gs.reentryT = CFG.kinReentry
    gs.events.push({ k: 'kinLost', x: kin.x, y: kin.y, by })
}

// THE BLINK (slice 4): the teleporter repositions BESIDE its target — the
// NEAREST kin of the crowd (slice 5) when the family is in the room, the hero
// when nobody is — and lights its fuse. The landing is never on top of the
// target (contact would skip the telegraph: the law is the RING, not the
// touch). Seeded angles first; a cornered target falls back to the
// room-center direction, which is always inside the arena and always at
// blinkDist — the guarantee holds unconditionally.
function blinkTo(gs, e) {
    const fromX = e.x, fromY = e.y
    let t = null, td = Infinity
    for (const kin of gs.kinList) {
        const d = Math.hypot(kin.x - e.x, kin.y - e.y)
        if (d < td) { td = d; t = kin }
    }
    const isKin = !!t
    if (!t) t = gs.player
    const minD = CFG.hordeR + (isKin ? CFG.kinR : CFG.playerR) + 2
    let bx = 0, by = 0, found = false
    for (let i = 0; i < 8 && !found; i++) {
        const a = lcg(gs.rng) * Math.PI * 2
        const x = t.x + Math.cos(a) * CFG.blinkDist
        const y = t.y + Math.sin(a) * CFG.blinkDist
        if (x >= AX0 + CFG.hordeR && x <= AX1 - CFG.hordeR
            && y >= AY0 + CFG.hordeR && y <= AY1 - CFG.hordeR
            && Math.hypot(x - t.x, y - t.y) >= minD) { bx = x; by = y; found = true }
    }
    if (!found) {
        // the cornered-target fallback: blinkDist toward the room's heart
        const cx = (AX0 + AX1) / 2, cy = (AY0 + AY1) / 2
        const dx = cx - t.x, dy = cy - t.y
        const l = Math.hypot(dx, dy) || 1
        bx = t.x + (dx / l) * CFG.blinkDist
        by = t.y + (dy / l) * CFG.blinkDist
    }
    e.x = bx; e.y = by
    e.tg = CFG.telegraphTicks
    gs.events.push({ k: 'blink', x: fromX, y: fromY, toX: bx, toY: by })
    gs.events.push({ k: 'fuse', x: bx, y: by })
}

// THE RING (slice 4): the fuse runs out. EVERY kin inside the crowd's ring is
// lost — by 'blast', the same ledger as any loss, one after another; the hero
// inside it (unprotected) pays a life through the death path. Other GLOOM
// stand: the blast is the GLOOM's against the family and YOU, never a horde
// weapon. The teleporter SURVIVES its own ring and starts the cadence over —
// the bomb is a persistent hazard, and one bolt is still the answer.
function detonate(gs, e) {
    gs.events.push({ k: 'boom', x: e.x, y: e.y, r: CFG.blastR })
    for (let j = gs.kinList.length - 1; j >= 0; j--) {
        const kin = gs.kinList[j]
        if (Math.hypot(kin.x - e.x, kin.y - e.y) < CFG.blastR) {
            loseKin(gs, kin, 'blast')
        }
    }
    const p = gs.player
    if (p.invuln <= 0 && Math.hypot(p.x - e.x, p.y - e.y) < CFG.blastR) {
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
    }
    e.tg = 0
    e.blinkT = CFG.blinkBase + Math.floor(lcg(gs.rng) * 70)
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

    // --- the door: the crowd keeps seating while the room needs saving -------
    // (slice 5) Below the seat AND under the quota, the breather counts down
    // and the next MARLOW slips in; a departure resets the breather, so the
    // replacement always lands after kinReentry ticks — the same law the lone
    // kin had, now the crowd's.
    if (gs.kinList.length < CFG.kinSeat(gs.round) && gs.rescuedRound < CFG.kinQuota(gs.round)) {
        gs.reentryT -= 1
        if (gs.reentryT <= 0) { spawnKin(gs); gs.reentryT = CFG.kinReentry }
    }

    // --- GLOOM law: constant-velocity drift, wall bounces, seeded turns -------
    // The TELEPORTER (slice 4) rides this law while it drifts — the blink
    // changes how it REPOSITIONS, never how it shuffles. Fused (tg > 0) it
    // stands still: the wind-up is the read, and the standstill is the law
    // (it cannot drift into the family mid-fuse).
    const hs = hordeSpeed(gs)
    for (const e of gs.horde) {
        if (e.kind === 'teleporter') {
            if (e.tg > 0) {
                e.tg -= 1
                if (e.tg === 0) detonate(gs, e)
                continue
            }
            e.blinkT -= 1
            if (e.blinkT <= 0) { blinkTo(gs, e); continue }
        }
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

    // --- the family: wander, and FLEE the GLOOM — the law rides EVERY kin -----
    for (const kin of gs.kinList) {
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
    if (gs.kinList.length) {
        // player × kin — RESCUED (slice 5: the first touch of the tick; the
        // crowd waits its turn, and the QUOTA decides — rescue the whole
        // seated crowd and the room clears)
        for (let i = 0; i < gs.kinList.length; i++) {
            const kin = gs.kinList[i]
            if (Math.hypot(p.x - kin.x, p.y - kin.y) < CFG.playerR + CFG.kinR) {
                gs.score += CFG.rescuePts * gs.mult
                gs.events.push({ k: 'rescue', x: kin.x, y: kin.y, mult: gs.mult, who: kin.who })
                gs.mult = Math.min(gs.mult + 1, CFG.multCap)
                gs.rescued += 1
                gs.rescuedRound += 1
                gs.kinList.splice(i, 1)
                gs.reentryT = CFG.kinReentry
                if (gs.rescuedRound >= CFG.kinQuota(gs.round)) {
                    gs.phase = 'clear'
                    gs.phaseT = CFG.clearBanner
                }
                return gs
            }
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
        // bullet × kin — YOUR AMMO kills the rescuers (the issue's tension;
        // the crowd scales it: every MARLOW is a line you must not draw)
        for (let i = gs.bullets.length - 1; i >= 0; i--) {
            const b = gs.bullets[i]
            for (let j = 0; j < gs.kinList.length; j++) {
                const kin = gs.kinList[j]
                if (Math.hypot(b.x - kin.x, b.y - kin.y) < CFG.bulletR + CFG.kinR) {
                    gs.bullets.splice(i, 1)
                    loseKin(gs, kin, 'bullet')
                    break
                }
            }
        }
        // horde × kin — the GLOOM reaches them (one kin per shambler per tick)
        for (const e of gs.horde) {
            for (let j = 0; j < gs.kinList.length; j++) {
                const kin = gs.kinList[j]
                if (Math.hypot(e.x - kin.x, e.y - kin.y) < CFG.hordeR + CFG.kinR) {
                    loseKin(gs, kin, 'horde')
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
    put(`${gs.tick}|${gs.score}|${gs.lives}|${gs.round}|${gs.mult}|${gs.lost}|${gs.phase}|${gs.phaseT}|${gs.rescued}|${gs.rescuedRound}|${gs.rng.v}|${gs.hordeMax}|${gs.spawnT}|${gs.reentryT}|${gs.end ? 1 : 0}`)
    put(`p${gs.player.x},${gs.player.y},${gs.player.face.dx},${gs.player.face.dy},${gs.player.cool},${gs.player.invuln}`)
    for (const kin of gs.kinList) put(`k${kin.x},${kin.y},${kin.dx},${kin.dy},${kin.turnT},${kin.who},${kin.panic}`)
    for (const e of gs.horde) put(`h${e.x},${e.y},${e.dx},${e.dy},${e.turnT},${e.walk}${e.kind === 'blocker' ? ',B' : e.kind === 'carapace' ? (e.cracked ? ',C1' : ',C0') : e.kind === 'teleporter' ? (e.tg > 0 ? `,T1,${e.tg}` : `,T0,${e.blinkT}`) : ''}`)
    for (const b of gs.bullets) put(`b${b.x},${b.y},${b.dx},${b.dy},${b.t}`)
    return h >>> 0
}