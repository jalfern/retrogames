// THE SIM — Joust (Williams, 1982) in pure, deterministic ticks. No
// Math.random, no Date, no DOM: the same tick sequence in and out of a
// browser, which is what lets scripts/joustcheck.mjs audit the joust rule,
// the egg chain, the terrain and the wave ledger offline — and lets the
// attract demo be the autopilot's own proven run.
//
// The two load-bearing rules of the title:
//   JOUST — on rider contact the LOWER rider loses; dead-even height is a
//   DRAW (#13317): "If the mounts are at the same level, the joust is a
//   draw" (7800 manual) — both mounts bump apart and turn, nobody dies.
//   There are no enemy projectiles: death is always a joust, a hand
//   or the lava.
//   EGG CHAIN — a defeated rider drops an egg; touch collects it (the wave's
//   chain pays 250→500→750→1000 and caps, +500 caught before it touches
//   ground; a death or a new wave resets the chain). A left egg hatches into
//   a HARMLESS HATCHLING (#10951): a riderless buzzard descends to carry it
//   off into the next-stronger rider — or the player can touch-kill the
//   hatchling, which pays through the same chain (no catch bonus; that is
//   egg-only, the cabinet's rule).
//   STALL PUNISHER (#10982) — a wave that drags on draws the cabinet's
//   pterodactyl: a riderless flyer, up to three per wave, worth 1000 to the
//   lance. It jousts like any rider (the LOWER one loses), never lands,
//   drops no egg, and does not block the wave clear — once the riders and
//   eggs are done the wave ends and the creature leaves with it.

import { WAVES, LAVA_TOP, GROUND_Y } from './waves.js'

export { WAVES, LAVA_TOP, GROUND_Y }
export const W = 256, H = 224
export const FIXED_DT = 1000 / 60

export const CFG = {
    life: 3,
    gravity: 0.045,
    thrust: 0.112,
    thrustX: 0.85,
    dragX: 0.994,
    maxVX: 2.3,
    maxFall: 2.0,
    maxRise: -2.6,
    upright: 0.018,
    rotFast: 0.052,
    rotSlow: 0.026,
    tiltIdle: 0.87,
    flapCd: 15, // ticks between wing-beat sounds (#11056): the look-ahead pilot
    // toggles f every ~2 ticks while hovering — without a cooldown the flap
    // event (and its whoosh in watch mode) would read as a 20 Hz buzz
    safeTilt: 0.52,
    joustTol: 3,
    // #13317: the cabinet's DRAW — a dead-even clash is a survivable
    // bump-and-turn ("knock you both backwards a little and turn you both
    // around", the arcade walkthrough). joustBump is the knockback speed
    // each mount gets away from the other; joustGrace is the ticks of joust
    // immunity after it, so one collision is one bump, not a per-tick shove.
    joustBump: 1.2,
    joustGrace: 24,
    foot: 10,
    rx: 11,
    ry: 13,
    deadT: 90,
    invuln: 120,
    // #13317 item 3: the materialize beat — the cabinet's riders appear on the
    // gray spawn pads and are protected from attack until fully materialized
    // (7800 manual: "materialize for the first time in the gray spaces on top
    // of the ledges"); 45 ticks (~0.75 s) is the port's pacing.
    mate: 45,
    banner: 100,
    eggV: 1.8,
    // #10915/Joust#0 — the cabinet's egg BOUNCES off a ledge (Mastering
    // Joust: "an egg bounces when it hits a ledge"). eggBounce is the
    // restitution (the fraction of the impact speed returned upward); an
    // impact under eggBounceMin settles instead, so a point-blank drop does
    // not jitter and every landing damps to a stop in a couple of hops.
    eggBounce: 0.55,
    eggBounceMin: 0.85,
    eggHatch: 240,
    hatchWait: 120, // ticks a hatchling fidgets before the buzzard comes (#10951)
    buzzV: 2.4, // px/tick the riderless buzzard descends
    handRise: 70,
    handHold: 50,
    handDown: 70,
    // #13198 scout round 4 — the troll's grip: hang below the tip, struggle
    // free, or burn. gripPress flap presses break a player's grip (the arcade
    // walkthrough: "escape the troll's grip by repeatedly pressing the Flap
    // button"); the foes' budgets are deterministic per kind (the sim's law:
    // zero Math.random anywhere).
    gripHang: 16,
    gripPress: 4,
    gripStruggle: { bounder: 36, hunter: 54, shadow: 72 },
    gripRelease: -1.5,
    gripDrop: 1.2,
    crumbleT: 100,
    eggVal: 250,
    eggValMax: 1000,
    eggCatch: 500,
    // the seat-vs-seat unseat prices (#10914): the manual rates unseating
    // another PLAYER at 2000, and 3000 in a Gladiator wave (AtariAge manual,
    // label 253 — the G waves are WAVES[3] and WAVES[8])
    // #13317 item 2: the cabinet's enemy score table — every documented table
    // reads 500 / 750 / 1500 for Bounder / Hunter / Shadow Lord (Atari 7800
    // manual scoring; StrategyWiki). The port's old 200/400/800 disagreed
    // with the cabinet by a factor of 2-2.5; the ptero/terrain/death/unseat
    // prices are the port's own and stay.
    score: { bounder: 500, hunter: 750, shadow: 1500, ptero: 1000, terrain: 50, death: 50, unseat: 2000, unseatGladiator: 3000 },
    // the stall punisher (#10982): the cabinet fields its pterodactyl after a
    // predetermined time on any wave — 20 s of play, then one more every 10 s,
    // at most three in one wave (TV Tropes / the arcade FAQs agree on the cap)
    pteroStall: 1200,
    pteroMore: 600,
    pteroMax: 3,
    // the wave's OWN pterodactyls (#10911, the cabinet's P wave): the first
    // slides in 8 s into the wave, each further one 15 s after the last —
    // they share the field cap with the stall punisher and never block the
    // clear (AtariAge: you do not have to kill the ptero to finish the wave)
    pteroWaveFirst: 480,
    pteroWaveEvery: 900,
    perfectBonus: 1000,
    waveBonus: 500,
    oneUpEvery: 10000,
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

export function makeGame(opts = {}) {
    const players = opts.players === 2 ? 2 : 1
    const gs = {
        tick: 0, wave: 0, end: null, phase: 'banner', phaseT: CFG.banner,
        pending: null, events: [], total: 0, nextLife: CFG.oneUpEvery,
        players: [], riders: [], eggs: [], hatchlings: [], buzzards: [], hands: [],
        eggDrops: 0, eggsGot: 0, eggChain: 0, deaths: 0, killsThisWave: 0,
        waveTick: 0, pteroN: 0,
        players2: players,
    }
    for (let i = 0; i < players; i++) {
        gs.players.push({
            id: i, score: 0, lives: CFG.life, out: false,
            rider: null, respawn: null,
        })
    }
    startWave(gs, 0)
    return gs
}

function startWave(gs, w) {
    // #10911: the cabinet never ends — w is the ever-increasing wave counter
    // and the schedule cycles (its WAVTBL runs 80 unique waves, then loops
    // 81–90 for ever; this port cycles its ten wave types the same way).
    const def = WAVES[w % WAVES.length]
    gs.wave = w
    gs.segs = def.segs.map((s) => ({ ...s, rideT: 0, gone: false }))
    gs.hands = def.hands.map((h) => ({ ...h, y: LAVA_TOP + 6, out: false }))
    gs.riders = []
    gs.eggs = []
    gs.hatchlings = []
    gs.buzzards = []
    gs.eggDrops = 0
    gs.eggsGot = 0
    gs.eggChain = 0
    gs.deaths = 0
    gs.killsThisWave = 0
    gs.waveTick = 0
    gs.pteroN = 0
    // #10911: the wave's own pterodactyls (the cabinet's P wave) — counted
    // down in the play block below; the stall punisher's pteroN stays the
    // field cap's currency.
    gs.pteroLeft = def.ptero || 0
    gs.pteroDue = CFG.pteroWaveFirst
    // #13317 item 3: the cabinet's gray spawn pads — "enemy knights appear at
    // one of four gray 'spawn points' … noted by the gray platforms" (the
    // arcade walkthrough). The pads are DERIVED from the wave's own terrain:
    // ground slabs first, then floating ledges, up to four, centred on each
    // slab's top. Roster riders materialize on them in order (cycling) instead
    // of descending from off-screen top — the 'enter' sky-fall stays only for
    // recorded fixtures and the hatch mount path.
    gs.pads = padsOf(def)
    def.roster.forEach((r, i) => {
        const pad = gs.pads[i % gs.pads.length] || [r.x, GROUND_Y]
        gs.riders.push(spawn(gs, r.kind, pad[0], pad[1] - 12, 0, false, r.delay))
    })
    // #10982: the cabinet's egg wave — the fifth wave fields no roster, just
    // pre-placed eggs (waves.js). They sit resting on the ledge they are
    // placed on (y = surface - 6, a dropped egg's rest pose) and ride the
    // same two-stage hatch a dropped egg does (#10951). Placement is SILENT:
    // no event, no score, no popup — the cabinet does not announce the eggs
    // either; the between-rounds letter is the only tell.
    if (def.eggs) {
        for (const e of def.eggs) {
            gs.eggs.push({ kind: e.kind, x: e.x, y: e.y, fall: 0, rest: true, touched: true, bounces: 0, timer: e.hatch || CFG.eggHatch, got: false })
        }
    }
    gs.players.forEach((p, i) => {
        const [sx, sy] = def.spawns[i] || def.spawns[0]
        p.respawn = [sx, sy]
        if (!p.out) p.rider = makeRider(gs, sx, sy, true)
    })
    gs.phase = 'banner'
    gs.phaseT = CFG.banner
    gs.events.push({ t: 'wave', wave: w, name: 'WAVE ' + (w + 1), letter: def.letter || 'S' })
}

function makeRider(gs, x, y, isPlayer) {
    return {
        x, y, vx: 0, vy: 0, a: 0, onGround: false,
        state: isPlayer ? 'alive' : 'enter',
        deadT: 0, invuln: isPlayer ? CFG.invuln : 0,
        flapT: 0, flapCd: 0, kind: null, sitT: 0, delay: 0, entryVY: 0, mateT: 0,
        gripT: 0, gripPress: 0, gripHand: -1, prevF: false, joustGrace: 0,
    }
}

function spawn(gs, kind, x, y, vy, hunting, delay) {
    const r = makeRider(gs, x, y, false)
    r.kind = kind
    r.entryVY = vy
    r.state = delay > 0 ? 'wait' : 'enter'
    r.delay = delay || 0
    if (hunting) r.state = 'hunt'
    return r
}

// #13317 item 3: the gray spawn pads of a wave definition — up to four, ground
// slabs first then floating ledges, each centred on its slab's top surface.
// Deterministic in the wave data, so the audit reads the same pads the painter
// draws and the spawner uses.
export function padsOf(def) {
    const order = def.segs.slice().sort((a, b) => (a.y === GROUND_Y ? 0 : 1) - (b.y === GROUND_Y ? 0 : 1))
    const pads = []
    for (const s of order) {
        if (pads.length >= 4) break
        pads.push([Math.round((s.x0 + s.x1) / 2), s.y])
    }
    return pads
}

// The stall punisher (#10982): a riderless pterodactyl that slides in from the
// screen edge at the player's altitude, already hunting. Deterministic side
// choice (the half the player is NOT on, so it crosses the player's flight
// path), no entry descent — it is in the air the moment it appears.
export function spawnPtero(gs) {
    const p = targetOf(gs)
    const px = p ? p.x : W / 2
    const py = p ? clamp(p.y, 40, H - 40) : 80
    const fromLeft = px < W / 2 // spawn on the far side, fly inward
    const x = fromLeft ? W - 8 : 8
    const r = makeRider(gs, x, py, false)
    r.kind = 'ptero'
    r.state = 'hunt'
    r.vx = fromLeft ? -1.2 : 1.2
    r.vy = 0
    gs.riders.push(r)
    gs.pteroN++
    gs.events.push({ t: 'ptero', x, y: py })
    return r
}

export function groundTopAt(gs, x) {
    const xi = clamp(x, 0, W - 1)
    let best = null
    for (const s of gs.segs) {
        if (s.gone) continue
        if (xi >= s.x0 && xi < s.x1) {
            if (best === null || s.y < best.y) best = s
        }
    }
    return best
}

const inPit = (gs, x) => groundTopAt(gs, x) === null

export function handYAt(h) {
    return h.y
}

// one hand cycle: rise / hold / sink / rest
function advanceHand(gs, h) {
    const p = (gs.tick + h.phase) % h.period
    if (p < CFG.handRise) {
        h.out = true
        const u = p / CFG.handRise
        h.y = LAVA_TOP + 6 - (LAVA_TOP + 6 - h.outY) * u
    } else if (p < CFG.handRise + CFG.handHold) {
        h.out = true
        h.y = h.outY
    } else if (p < CFG.handRise + CFG.handHold + CFG.handDown) {
        h.out = true
        const u = (p - CFG.handRise - CFG.handHold) / CFG.handDown
        h.y = h.outY + (LAVA_TOP + 6 - h.outY) * u
    } else {
        h.out = false
        h.y = LAVA_TOP + 6
    }
}

// ---------------------------------------------------- the troll's grip ----
// #13198 scout round 4: the cabinet's hand does not kill on contact — it
// catches the mount and draws it toward the lava, and the grip breaks by
// flapping ("If the Troll captures you, you may be able to escape by flying
// away fast and breaking his grip" — Joust manual, Atari 7800 CO24857; the
// arcade walkthrough: "Players can escape the troll's grip by repeatedly
// pressing the 'Flap' button"). A gripped rider hangs under the tip while the
// hand keeps its cycle; over a pit the drag ends in the lava. Players break
// by flap presses (CFG.gripPress); foes by a deterministic struggle budget
// per kind. The hand that retracts empty-handed throws the rider down.
function gripRider(gs, rd, h) {
    rd.state = 'grip'
    rd.gripT = 0
    rd.gripPress = 0
    rd.gripHand = gs.hands.indexOf(h)
    rd.vx = 0
    rd.vy = 0
    rd.onGround = false
    gs.events.push({ t: 'grip', x: rd.x, y: rd.y })
}

function gripStep(gs, rd, pl) {
    rd.gripT++
    const h = rd.gripHand >= 0 ? gs.hands[rd.gripHand] : null
    if (h) { rd.x = h.x; rd.y = h.y + CFG.gripHang; rd.a = 0; rd.vx = 0; rd.vy = 0 }
    if (rd.y + CFG.foot >= LAVA_TOP && inPit(gs, rd.x)) {
        // dragged into the well — the cabinet's grip ends in the lava
        if (rd.kind) killRider(gs, rd, 'terrain')
        else hurtPlayer(gs, pl, 'hand')
        return
    }
    if (!h || !h.out) { gripFree(gs, rd, CFG.gripDrop); return } // retracted: thrown down
    const got = rd.kind ? rd.gripT : rd.gripPress
    const budget = rd.kind ? CFG.gripStruggle[rd.kind] : CFG.gripPress
    if (got >= budget) gripFree(gs, rd, CFG.gripRelease)
}

function gripFree(gs, rd, vy) {
    rd.state = 'alive'
    rd.vy = vy
    rd.onGround = false
    rd.invuln = Math.max(rd.invuln, 90) // the same hand may not re-grip at once
    rd.gripHand = -1
    rd.gripT = 0
    rd.gripPress = 0
    rd.prevF = false
    gs.events.push({ t: 'gripbreak', x: rd.x, y: rd.y })
}

// ------------------------------------------------------ the behavior rules ----
// Pure function of the world snapshot: the harness interrogates the exact
// moment of a decision, and the attract demo trusts it tick for tick.
export function decide(gs, e) {
    if (e.kind === 'bounder') {
        if (e.sitT > 0) return { mode: 'sit' }
        const p = targetOf(gs)
        if (!p) return { mode: 'drift', ax: 0 }
        const dx = wrapDelta(p.x - e.x)
        return { mode: 'fly', ax: clamp(dx * 0.0022, -0.012, 0.012), ay: 0.016, maxVX: 0.9, maxVY: 1.1 }
    }
    if (e.kind === 'hunter') {
        const p = targetOf(gs)
        if (!p) return { mode: 'hover' }
        const ax = clamp(wrapDelta(p.x - e.x) * 0.003, -0.03, 0.03)
        const ay = clamp((p.y - e.y) * 0.003, -0.03, 0.03)
        return { mode: 'seek', ax, ay, maxV: 1.7 }
    }
    if (e.kind === 'shadow') {
        const p = targetOf(gs)
        if (!p) return { mode: 'hover' }
        const tx = p.x + p.vx * 12
        const ty = p.y + p.vy * 12
        const ax = clamp(wrapDelta(tx - e.x) * 0.005, -0.05, 0.05)
        const ay = clamp((ty - e.y) * 0.005, -0.05, 0.05)
        return { mode: 'seek', ax, ay, maxV: 2.7 }
    }
    if (e.kind === 'ptero') {
        const p = targetOf(gs)
        if (!p) return { mode: 'hover' }
        // the stall punisher tracks the player's BODY, not their wake — and it
        // flies a shade slower than the player (maxVX 2.3), so altitude is the
        // escape: climb and it passes under, where the jouster's lance wins.
        const ax = clamp(wrapDelta(p.x - e.x) * 0.004, -0.04, 0.04)
        const ay = clamp((p.y - e.y) * 0.004, -0.04, 0.04)
        return { mode: 'seek', ax, ay, maxV: 2.1 }
    }
    return { mode: 'hover' }
}

export function wrapDelta(d) {
    if (d > W / 2) d -= W
    if (d < -W / 2) d += W
    return d
}

function targetOf(gs) {
    for (const p of gs.players) {
        if (p.rider && p.rider.state === 'alive') return p.rider
    }
    return null
}

export const nextEggKind = (kind) => (kind === 'bounder' ? 'hunter' : kind === 'hunter' ? 'shadow' : null)

// ---------------------------------------------------------------- the tick ----
export function step(gs, input = {}) {
    gs.tick++

    for (const h of gs.hands) advanceHand(gs, h)

    if (gs.pending) {
        if (--gs.pending.t > 0) return harvest(gs)
        const { reason } = gs.pending
        gs.pending = null
        if (reason === 'dead') { gs.end = 'dead'; gs.events.push({ t: 'over' }); return harvest(gs) }
        if (reason === 'wave') {
            // #10911: no victory state — the cabinet's run ends only when the
            // player's lives do, so the schedule simply rolls into the next
            // wave (and past wave 10, back around).
            startWave(gs, gs.wave + 1)
            return harvest(gs)
        }
        return harvest(gs)
    }

    if (gs.phase === 'banner') {
        if (--gs.phaseT > 0) return harvest(gs)
        gs.phase = 'play'
        gs.events.push({ t: 'go' })
    }

    // ---- the stall punisher (#10982) ----
    // a wave that drags on draws the cabinet's pterodactyl: the clock runs only
    // while play is live, and the field cap (3) is per wave.
    if (gs.phase === 'play' && !gs.end) {
        gs.waveTick++
        if (gs.pteroN < CFG.pteroMax) {
            const due = gs.pteroN === 0 ? CFG.pteroStall : CFG.pteroStall + (gs.pteroN) * CFG.pteroMore
            const live = gs.riders.some((e) => e.kind === 'ptero' && e.state !== 'dead')
            if (gs.waveTick >= due && !live) spawnPtero(gs)
        }
        // ---- the wave's own pterodactyls (#10911) ----
        // the cabinet's P wave fields them up front: first one 8 s in, each
        // further one 15 s after the last. They share the field cap with the
        // stall punisher and never block the clear — kill them for the 1000
        // points or dodge them and finish the wave anyway.
        if (gs.pteroLeft > 0 && gs.waveTick >= gs.pteroDue && gs.pteroN < CFG.pteroMax) {
            spawnPtero(gs)
            gs.pteroLeft--
            gs.pteroDue += CFG.pteroWaveEvery
        }
    }

    // ---- players ----
    const PIN = [
        { l: input.l, r: input.r, f: input.f },
        { l: input.l2, r: input.r2, f: input.f2 },
    ]
    for (const p of gs.players) {
        const rd = p.rider
        if (!rd) continue
        if (rd.state === 'dead') {
            if (--rd.deadT <= 0) {
                if (p.lives <= 0) { p.out = true; p.rider = null; checkAllOut(gs) }
                else {
                    const [sx, sy] = p.respawn
                    p.rider = makeRider(gs, sx, sy, true)
                }
            }
            continue
        }
        flyPlayer(gs, p, rd, PIN[p.id])
    }

    // ---- enemy riders ----
    for (const e of gs.riders) {
        if (e.state === 'dead') continue
        if (e.joustGrace > 0) e.joustGrace--
        if (e.state === 'wait') {
            // #13317 item 3: the delay expires ON the pad — the cabinet's
            // knights materialize in the gray spaces on top of the ledges,
            // they do not rain from the sky.
            if (--e.delay <= 0) { e.state = 'mate'; e.mateT = CFG.mate }
            continue
        }
        if (e.state === 'mate') {
            // protected from attack until fully materialized (7800 manual):
            // the joust path skips 'mate' riders, and the timer is the whole
            // of the protection — no separate invuln field to drift.
            if (--e.mateT <= 0) e.state = 'hunt'
            continue
        }
        if (e.state === 'enter') {
            e.y += e.entryVY
            if (e.y >= 40) e.state = 'hunt'
            e.x = wrapX(e.x)
            continue
        }
        // #13198: the cabinet's hand catches enemy knights too — "if any player
        // or enemy knight flies too close to the lava, the troll's hand will
        // emerge" (the arcade walkthrough; the Pterodactyl Hunters exploit
        // lives on a foe caught in the grip). A gripped foe struggles for its
        // kind's budget, then flies free. The pterodactyl never lands, and is
        // never caught.
        if (e.state === 'grip') { gripStep(gs, e, null); continue }
        if (e.kind !== 'ptero') {
            for (const h of gs.hands) {
                if (!h.out || Math.abs(wrapDelta(e.x - h.x)) >= 9) continue
                if (e.y > h.y || (e.vy > 0 && e.y + CFG.foot > h.y)) { gripRider(gs, e, h); break }
            }
            if (e.state === 'grip') continue
        }
        const d = decide(gs, e)
        if (d.mode === 'sit') {
            e.vx = 0
            if (--e.sitT <= 0) {
                const p = targetOf(gs)
                e.vy = -1.5
                e.vx = p ? clamp(wrapDelta(p.x - e.x) * 0.05, -0.7, 0.7) : 0
                e.onGround = false
            }
        } else if (d.mode === 'fly') {
            e.vx = clamp((e.vx + d.ax) * CFG.dragX, -d.maxVX, d.maxVX)
            e.vy = clamp(e.vy + d.ay, CFG.maxRise, d.maxVY)
        } else if (d.mode === 'seek') {
            e.vx = clamp((e.vx + d.ax) * CFG.dragX, -d.maxV, d.maxV)
            e.vy = clamp((e.vy + d.ay) * CFG.dragX, -d.maxV, d.maxV)
            // never dive into the floor when the player stands on it
            const g = groundTopAt(gs, e.x)
            if (g && e.vy > 0 && e.y + CFG.ry > g.y - 4) e.vy = Math.min(e.vy, 0.1)
        }
        e.x = wrapX(e.x + e.vx)
        e.y += e.vy

        if (e.kind === 'bounder' && !e.onGround && e.vy >= 0) {
            const g = groundTopAt(gs, e.x)
            if (g && e.y + CFG.ry >= g.y && e.y + CFG.ry - e.vy < g.y + 1) {
                e.y = g.y - CFG.ry
                e.vy = 0
                e.onGround = true
                e.sitT = 40
                if (g.crumble) { /* bounders trust the crumble too — see README ledger */ }
            }
        } else if (e.onGround) {
            const g = groundTopAt(gs, e.x)
            if (!g || e.y + CFG.ry < g.y - 1) e.onGround = false
        }

        // lava and vanished ledges claim enemy riders too
        if ((inPit(gs, e.x) && e.y + CFG.foot >= LAVA_TOP) || e.y > H + 16) {
            killRider(gs, e, 'terrain')
        }
    }

    // ---- eggs ----
    for (const egg of gs.eggs) {
        if (egg.rest) {
            // #11098 — a resting egg SITS STILL on its surface. The old law
            // let the fall speed keep cycling under `rest` (gravity added
            // every tick; the terminal-velocity snap only put the egg back
            // on its surface once per cycle), so a resting egg sank up to
            // ~31 px into the rock — below the lava line — and popped back:
            // it read as an egg buried in the ledge. Now the surface is
            // re-checked every tick of the rest: the egg stays resting while
            // its bottom (egg.y + 6) still meets its surface — the half
            // pixel of slack is float noise, terrain spacing is never that
            // tight — and a surface that leaves under it (a rider-triggered
            // crumble, a wrap across a pit edge) stops holding it, so the
            // egg drops to fall like any other. Same law the hatchling
            // follows (#10951). The hatch clock, the bounce (#10915) and
            // the egg-wave placement laws stay.
            const g = groundTopAt(gs, egg.x)
            if (g && egg.y + 6 >= g.y - 0.5) {
                egg.fall = 0 // still resting: no gravity, no sink — y unchanged
            } else {
                egg.rest = false
                egg.fall = 0
            }
        }
        if (!egg.rest) {
            egg.fall = Math.min(egg.fall + 0.05, CFG.eggV)
            egg.y += egg.fall
            // #10915/Joust#0 — the cabinet's egg BOUNCES off a ledge
            // (Mastering Joust: "an egg bounces when it hits a ledge").
            // Contact is checked every tick of the fall (the old
            // terminal-velocity-only gate let a short drop tunnel through
            // the surface and pop back); the first touch sets `touched` —
            // the +500 catch bonus is a before-it-touches-ground law — and
            // a touch fast enough returns upward with damped restitution:
            // the egg rises, falls back, and settles when the bounce drops
            // under eggBounceMin.
            const g = groundTopAt(gs, egg.x)
            if (g && egg.y + 6 >= g.y) {
                const impact = egg.fall
                egg.y = g.y - 6
                egg.touched = true
                if (impact >= CFG.eggBounceMin) {
                    egg.fall = -impact * CFG.eggBounce
                    egg.bounces++
                } else {
                    egg.fall = 0
                    egg.rest = true
                }
            }
        }
        egg.x = wrapX(egg.x)
        if (egg.rest) {
            egg.timer--
            if (egg.timer <= 0) {
                egg.got = true
                // The cabinet's two-stage hatch (#10951): a left egg does NOT
                // become a rider — it cracks into a harmless hatchling, and a
                // riderless buzzard comes for it below. The {t:'hatch'} event
                // keeps its old meaning (the egg is gone, something worse is
                // coming) and fires on the same tick the rider used to.
                const nk = nextEggKind(egg.kind)
                if (nk) {
                    // With the rest pinned (#11098) the egg's y at hatch
                    // time IS its rest pose on the surface — the hatchling
                    // spawns ON the surface the egg rests on, or falls with
                    // a crumbled ledge like the egg did.
                    const g = groundTopAt(gs, egg.x)
                    const hy = g ? g.y - 6 : egg.y
                    gs.hatchlings.push({ kind: nk, x: egg.x, y: hy, vy: 0, onGround: true, fidgetT: 30 + (gs.tick % 2) * 17, mountT: CFG.hatchWait, got: false })
                    gs.events.push({ t: 'hatch', kind: nk, x: egg.x, y: hy })
                }
            }
        }
        if (egg.y > H + 12) egg.got = true
        if (!egg.got) {
            for (const pl of gs.players) {
                const p = pl.rider
                if (!p || p.state !== 'alive') continue
                if (Math.abs(wrapDelta(p.x - egg.x)) < 12 && Math.abs(p.y - egg.y) < 14) {
                    egg.got = true
                    gs.eggsGot++
                    // the cabinet's egg table (Mastering Joust / Coin Slot
                    // #V8N4): the wave's chain climbs 250→500→750→1000 and
                    // caps; an egg caught before it touches ground pays a
                    // +500 catch bonus on top. A death or a new wave resets
                    // the chain (#10816 round 3).
                    gs.eggChain++
                    // The +500 is a before-it-touches-ground law (#10915):
                    // an egg that has bounced once has touched the ledge,
                    // so `touched` — not `rest` — is the mid-air gate.
                    const midair = !egg.touched
                    const pts = Math.min(gs.eggChain * CFG.eggVal, CFG.eggValMax)
                    const bonus = midair ? CFG.eggCatch : 0
                    pl.score += pts + bonus
                    bumpLife(gs, pl)
                    // pts is what the score actually gained (the #4206 rule);
                    // bonus splits it for the display (index.jsx draws the
                    // green catch popup from it)
                    gs.events.push({ t: 'eggget', x: egg.x, y: egg.y, by: pl.id, pts: pts + bonus, bonus, midair })
                    break
                }
            }
        }
    }
    gs.eggs = gs.eggs.filter((e) => !e.got)

    // ---- hatchlings: harmless, fidgeting, waiting for their ride (#10951) ----
    // Deliberately OUTSIDE gs.riders: the joust loop only ever sees riders, so
    // a hatchling can neither joust nor be jousted — harmless by construction,
    // the cabinet's rule ("this hatchling is harmless and may also be destroyed
    // by touch before the knight mounts a new buzzard").
    for (const hl of gs.hatchlings) {
        if (hl.got) continue
        // deterministic fidget: a small hop every fidgetT ticks, the period
        // seeded from the tick (the sim's law: zero Math.random anywhere)
        if (--hl.fidgetT <= 0) {
            hl.fidgetT = 26 + ((gs.tick + hl.kind.length) % 3) * 13
            if (hl.onGround) { hl.vy = -0.9; hl.onGround = false }
        }
        hl.vy = Math.min(hl.vy + 0.06, 1.6)
        hl.y += hl.vy
        hl.x = wrapX(hl.x)
        // The established landing rule (flyPlayer): scan every segment under
        // the chick and land on the highest surface the FEET crossed this tick
        // within the catch window — not groundTopAt's bare "highest column",
        // which would snap the chick up through a platform from below and
        // never let it land under one.
        if (hl.vy >= 0) {
            const feet = hl.y + 6
            let land = null
            for (const s of gs.segs) {
                if (s.gone) continue
                const xi = clamp(hl.x, 0, W - 1)
                if (xi < s.x0 || xi >= s.x1) continue
                if (feet < s.y || feet - s.y > 12) continue
                if (land === null || s.y < land.y) land = s
            }
            if (land) {
                hl.y = land.y - 6
                hl.vy = 0
                hl.onGround = true
            } else if (hl.onGround) {
                hl.onGround = false // the ledge crumbled or hopped off the edge
            }
        }
        // lava and vanished ledges claim a hatchling too — no score: the chain
        // is for touched kills only
        if ((inPit(gs, hl.x) && hl.y + 6 >= LAVA_TOP) || hl.y > H + 12) hl.got = true
        // the wait expires: a riderless buzzard descends toward the spot the
        // hatchling holds (captured coordinates — no object references, so the
        // trace flattener stays happy)
        if (hl.mountT > 0 && --hl.mountT === 0) {
            gs.buzzards.push({ kind: hl.kind, x: hl.x, y: -8, vy: CFG.buzzV, tx: hl.x, ty: hl.y, got: false })
        }
        // touch-kill: the player's rider overlapping the hatchling destroys it
        // and pays through the wave's egg-chain ladder (250→500→750→1000, cap)
        // — NO catch bonus, that +500 is egg-only (the cabinet's rule). The
        // chain resets on death (hurtPlayer) and on a new wave (startWave) for
        // free, exactly as the cabinet resets it.
        if (!hl.got) {
            for (const pl of gs.players) {
                const p = pl.rider
                if (!p || p.state !== 'alive') continue
                if (Math.abs(wrapDelta(p.x - hl.x)) < 12 && Math.abs(p.y - hl.y) < 14) {
                    hl.got = true
                    gs.eggChain++
                    const pts = Math.min(gs.eggChain * CFG.eggVal, CFG.eggValMax)
                    pl.score += pts
                    bumpLife(gs, pl)
                    gs.events.push({ t: 'hatchkill', x: hl.x, y: hl.y, by: pl.id, pts })
                    break
                }
            }
        }
    }

    // ---- riderless buzzards: descend to a mount, or fly off empty ----
    for (const b of gs.buzzards) {
        if (b.got) continue
        b.y += b.vy
        b.x = wrapX(b.x + clamp(wrapDelta(b.tx - b.x), -1.2, 1.2))
        // the hatchling it came for may already be gone (touch, lava): the
        // buzzard finds nothing and leaves — no rider, no event
        const hl = gs.hatchlings.find((h) => !h.got && Math.abs(wrapDelta(h.x - b.tx)) < 16 && Math.abs(h.y - b.ty) < 16)
        if (!hl) { b.got = true; continue }
        if (b.y >= b.ty - 2) {
            b.got = true
            hl.got = true
            // the mount happens exactly where the old one-tick hatch spawned
            // its rider — same spawn call, same event shape plus the mount
            const r = spawn(gs, b.kind, hl.x, hl.y - 18, 0.55, true, 0)
            gs.riders.push(r)
            gs.events.push({ t: 'mount', kind: b.kind, x: hl.x, y: hl.y - 18 })
        }
    }
    gs.buzzards = gs.buzzards.filter((b) => !b.got)
    // hatchlings are filtered AFTER the buzzard loop: a mount marks its
    // hatchling got inside this loop, and the list must be clean on the
    // mount's own tick (the pin and the painter both read it right after)
    gs.hatchlings = gs.hatchlings.filter((h) => !h.got)

    // ---- joust rule: rider vs rider, the LOWER one loses ----
    for (const p of gs.players) {
        const rd = p.rider
        if (!rd || rd.state !== 'alive') continue
        for (const e of gs.riders) {
            if (e.state === 'dead' || e.state === 'wait' || e.state === 'enter' || e.state === 'mate') continue // #13317 item 3: a materializing knight cannot be joust-ed
            if (Math.abs(wrapDelta(rd.x - e.x)) > CFG.rx + CFG.rx) continue
            if (Math.abs(rd.y - e.y) > CFG.ry + CFG.ry) continue
            const diff = rd.y - e.y
            if (rd.invuln > 0) continue
            if (rd.joustGrace > 0 || e.joustGrace > 0) continue
            if (diff < -CFG.joustTol) {
                killRider(gs, e, 'joust', p)
                rd.vy = Math.min(rd.vy, -0.9)
                rd.onGround = false
                gs.events.push({ t: 'joustwin', x: e.x, y: e.y, kind: e.kind, by: p.id })
            } else if (diff > CFG.joustTol) {
                hurtPlayer(gs, p, e.kind)
            } else {
                // dead-even inside the tolerance: the cabinet's DRAW
                // (#13317) — a survivable bump-and-turn; nobody dies,
                // nobody scores.
                joustDraw(gs, rd, e)
            }
        }
    }

    // ---- seat vs seat: the two players joust each other (#10914) ----
    // The cabinet treats a player's mount exactly like a foe's: the lower
    // lance loses, dead-even is a DRAW (#13317 — a bump-and-turn, nobody
    // dies), and unseating another PLAYER is worth 2000 — 3000 in a
    // Gladiator wave (AtariAge manual, label 253).
    // Player riders live in p.rider and never enter gs.riders, so the rule
    // above is blind to them; this pair pass is what makes seat 2 a rival.
    if (gs.players.length === 2) {
        const [pa, pb] = gs.players
        const ra = pa.rider
        const rb = pb.rider
        if (ra && rb && ra.state === 'alive' && rb.state === 'alive'
            && ra.invuln <= 0 && rb.invuln <= 0
            && ra.joustGrace <= 0 && rb.joustGrace <= 0
            && Math.abs(wrapDelta(ra.x - rb.x)) <= CFG.rx + CFG.rx
            && Math.abs(ra.y - rb.y) <= CFG.ry + CFG.ry) {
            const diff = ra.y - rb.y
            const pts = WAVES[gs.wave % WAVES.length].letter === 'G' ? CFG.score.unseatGladiator : CFG.score.unseat
            if (diff < -CFG.joustTol) {
                hurtPlayer(gs, pb, 'joust')
                ra.vy = Math.min(ra.vy, -0.9)
                ra.onGround = false
                pa.score += pts
                bumpLife(gs, pa)
                gs.events.push({ t: 'unseat', x: rb.x, y: rb.y, by: pa.id, pts })
            } else if (diff > CFG.joustTol) {
                hurtPlayer(gs, pa, 'joust')
                rb.vy = Math.min(rb.vy, -0.9)
                rb.onGround = false
                pb.score += pts
                bumpLife(gs, pb)
                gs.events.push({ t: 'unseat', x: ra.x, y: ra.y, by: pb.id, pts })
            } else {
                // dead-even inside the tolerance: the DRAW (#13317) — both
                // seats survive the bump-and-turn and nobody banks the 2000.
                joustDraw(gs, ra, rb)
            }
        }
    }

    // ---- hands and lava claim the players ----
    for (const p of gs.players) {
        const rd = p.rider
        if (!rd) continue
        if (rd.state === 'grip') {
            // #13198: the struggle — every flap PRESS edge counts toward
            // breaking the grip, and the beating wings are heard (the flap
            // whoosh on each press), while the hand keeps its cycle and drags
            // them toward the lava.
            const f = !!input.f
            if (f && !rd.prevF) {
                rd.gripPress++
                gs.events.push({ t: 'flap', x: rd.x, y: rd.y })
            }
            rd.prevF = f
            gripStep(gs, rd, p)
            continue
        }
        if (rd.state !== 'alive' || rd.invuln > 0) continue
        for (const h of gs.hands) {
            if (!h.out || Math.abs(wrapDelta(rd.x - h.x)) >= 9) continue
            // #4206: the cabinet's hand catches the feet — a rider sinking with
            // feet past the tip is grabbed even while their centre floats above
            // it (the old tip-only centre rule let you hover legs-in-hand).
            // Riders crossing the column while rising stay untouched.
            // #13198: the catch is the GRIP, not the kill — the cabinet draws
            // the mount toward the lava and lets the rider fight free.
            if (rd.y > h.y || (rd.vy > 0 && rd.y + CFG.foot > h.y)) { gripRider(gs, rd, h); break }
        }
        if (rd.state === 'alive' && rd.y + CFG.foot >= LAVA_TOP && inPit(gs, rd.x)) hurtPlayer(gs, p, 'lava')
    }

    // ---- wave end ----
    if (!gs.pending && gs.phase === 'play') {
        // the pterodactyl never blocks the clear (#10982): once the riders and
        // eggs are done the wave ends and the creature leaves with it — the
        // cabinet's "flies offscreen when the wave is cleared", approximated by
        // the wave transition wiping gs.riders.
        const foes = gs.riders.some((e) => e.state !== 'dead' && e.kind !== 'ptero')
        // a live hatchling or a buzzard in flight blocks the clear: the hatchling
        // will become a foe or be killed, and the wave is not over while the
        // cabinet still has something to send at the player (#10951)
        const pendingEgg = gs.eggs.some((e) => e.rest) || gs.hatchlings.length > 0 || gs.buzzards.length > 0
        if (!foes && !pendingEgg) {
            let bonus = CFG.waveBonus * (gs.wave + 1)
            const perfect = gs.eggsGot === gs.eggDrops && gs.deaths === 0 && gs.eggDrops > 0
            if (perfect) bonus += CFG.perfectBonus
            const lead = gs.players.reduce((a, b) => (b.score > a.score ? b : a), gs.players[0])
            lead.score += bonus
            gs.events.push({ t: 'clear', wave: gs.wave, bonus, perfect })
            gs.pending = { reason: 'wave', t: 80 }
        }
    }

    recalcTotal(gs)
    return harvest(gs)
}

function flyPlayer(gs, p, rd, inp = {}) {
    if (rd.invuln > 0) rd.invuln--
    if (rd.joustGrace > 0) rd.joustGrace--
    if (rd.flapCd > 0) rd.flapCd--
    const flap = !!inp.f
    const rate = flap ? CFG.rotFast : CFG.rotSlow
    if (inp.l) rd.a -= rate
    else if (inp.r) rd.a += rate
    else if (Math.abs(rd.a) <= CFG.upright) rd.a = 0
    else rd.a -= Math.sign(rd.a) * CFG.upright
    if (!flap) rd.a = clamp(rd.a, -CFG.tiltIdle, CFG.tiltIdle)
    if (rd.a > Math.PI) rd.a -= Math.PI * 2
    if (rd.a < -Math.PI) rd.a += Math.PI * 2

    if (flap && rd.onGround) {
        rd.onGround = false
        rd.vy = -0.6
    }
    let ax = 0
    let ay = CFG.gravity
    if (flap) {
        // the cabinet's wing-beat (#11056 rule 4): a soft whoosh on the flap
        // PRESS edge — flapT counts the hold, so 0 here means a fresh press —
        // rate-limited by CFG.flapCd. The look-ahead pilot toggles f every ~2
        // ticks while hovering (measured: median gap 2); an uncooled edge
        // would read as a 20 Hz buzz in watch mode. `!(rd.flapCd > 0)` also
        // treats the AMBUSH-frozen rider (no flapCd field) as ready.
        if (rd.flapT === 0 && !(rd.flapCd > 0)) {
            gs.events.push({ t: 'flap', x: rd.x, y: rd.y })
            rd.flapCd = CFG.flapCd
        }
        ax += Math.sin(rd.a) * CFG.thrust * CFG.thrustX
        ay -= Math.cos(rd.a) * CFG.thrust
        rd.flapT++
    } else {
        // a leaning mount still slides down its tilt: gliding keeps some
        // lateral authority without the flap (otherwise steering during a
        // dive is imaginary, which is how the autopilot missed eggs)
        ax += Math.sin(rd.a) * CFG.gravity * 0.75
        rd.flapT = 0
    }
    rd.vx = clamp((rd.vx + ax) * CFG.dragX, -CFG.maxVX, CFG.maxVX)
    rd.vy = clamp(rd.vy + ay, CFG.maxRise, CFG.maxFall)
    rd.x = wrapX(rd.x + rd.vx)
    rd.y += rd.vy

    // ceiling
    if (rd.y < 12) { rd.y = 12; rd.vy = Math.max(rd.vy, 0) }

    // terrain: the foot may cross a surface at most maxFall px per tick, so
    // any solid top within 24 px ABOVE the feet that the rider's body is
    // not buried under is catchable — this also rescues the pit-edge crossing
    // where the previous-frame gate used to tunnel riders through the lip.
    if (rd.vy >= 0) {
        const feet = rd.y + CFG.foot
        let land = null
        for (const s of gs.segs) {
            if (s.gone) continue
            const xi = clamp(rd.x, 0, W - 1)
            if (xi < s.x0 || xi >= s.x1) continue
            if (feet < s.y || feet - s.y > 24) continue
            if (rd.y > s.y + CFG.ry) continue
            if (land === null || s.y < land.y) land = s
        }
        if (land) {
            if (Math.abs(rd.a) > CFG.safeTilt) {
                hurtPlayer(gs, p, 'crash')
            } else {
                rd.y = land.y - CFG.foot
                rd.vy = 0
                rd.onGround = true
                rd.a = 0
                if (land.crumble) {
                    land.rideT++
                    if (land.rideT >= CFG.crumbleT) {
                        land.gone = true
                        rd.onGround = false
                        gs.events.push({ t: 'crumble', x: (land.x0 + land.x1) / 2, y: land.y, seg: gs.segs.indexOf(land) })
                    }
                }
            }
        } else if (rd.onGround) {
            rd.onGround = false
        }
    }
    if (rd.y + CFG.foot >= LAVA_TOP && inPit(gs, rd.x)) hurtPlayer(gs, p, 'lava')
}

// #13317: the cabinet's DRAW. "If the mounts are at the same level, the
// joust is a draw" (Atari 7800 manual CO24857); the arcade walkthrough has
// a same-level collision "knock you both backwards a little and turn you
// both around" — nobody dies. Both mounts keep their lives and the clash
// pays nobody: each vx is set away from the other (index.jsx mirrors the
// sprite on travel, so both visibly turn), a small pop lifts them clear of
// the contact, and the grace makes one collision one bump rather than a
// per-tick shove.
function joustDraw(gs, ra, rb) {
    const dir = wrapDelta(ra.x - rb.x) >= 0 ? 1 : -1
    ra.vx = dir * CFG.joustBump
    rb.vx = -dir * CFG.joustBump
    ra.vy = Math.min(ra.vy, -0.5)
    rb.vy = Math.min(rb.vy, -0.5)
    ra.onGround = false
    rb.onGround = false
    ra.joustGrace = CFG.joustGrace
    rb.joustGrace = CFG.joustGrace
    gs.events.push({ t: 'joustdraw', x: ra.x, y: ra.y })
}

function killRider(gs, e, cause, owner) {
    if (e.state === 'dead') return
    e.state = 'dead'
    const pts = cause === 'terrain' ? CFG.score.terrain : CFG.score[e.kind] || 0
    const cred = cause === 'terrain'
        ? gs.players.find((pl) => pl.rider === targetOf(gs))
        : owner
    if (cred) {
        cred.score += pts
        bumpLife(gs, cred)
    }
    gs.killsThisWave++
    // #4206: the event carries what was actually CREDITED, not what the kill
    // was nominally worth — a bounder walking into lava while the rider is
    // dead/respawning credits nobody, and the popup must not promise +50
    // the score never gains (the wave-ledger audit was counting it too).
    gs.events.push({ t: 'kill', kind: e.kind, x: e.x, y: e.y, cause, pts: cred ? pts : 0 })
    const nk = nextEggKind(e.kind)
    if (nk && cause !== 'terrain') {
        gs.eggDrops++
        gs.eggs.push({ kind: e.kind, x: e.x, y: e.y + 6, fall: 0.6, rest: false, touched: false, bounces: 0, timer: CFG.eggHatch, got: false })
        gs.events.push({ t: 'eggdrop', x: e.x, y: e.y + 6, kind: e.kind })
    }
}

function hurtPlayer(gs, p, cause) {
    const rd = p.rider
    // #13198: a GRIPPED rider can die too — the well takes the drag — so the
    // guard accepts the grip as well as the alive state.
    if (!rd || (rd.state !== 'alive' && rd.state !== 'grip')) return
    rd.state = 'dead'
    rd.deadT = CFG.deadT
    p.lives--
    gs.deaths++
    gs.eggChain = 0 // the cabinet resets the wave's egg chain on a death
    // #10913: the cabinet pays 50 for the player's own death — the mercy
    // points (GameFAQs / TV Tropes). The death event carries the credited
    // amount so the popup and the wave ledger stay honest (#4206 rule).
    const pts = CFG.score.death
    p.score += pts
    recalcTotal(gs)
    bumpLife(gs, p) // a death that crosses a 1UP threshold still earns it
    gs.events.push({ t: 'death', cause, x: rd.x, y: rd.y, by: p.id, pts })
    if (p.lives <= 0) checkAllOut(gs)
}

function checkAllOut(gs) {
    if (gs.pending) return
    if (gs.players.every((p) => p.out)) gs.pending = { reason: 'dead', t: 60 }
}

function bumpLife(gs, p) {
    while (gs.total >= gs.nextLife) {
        gs.nextLife += CFG.oneUpEvery
        p.lives = Math.min(5, p.lives + 1)
        gs.events.push({ t: '1up', by: p.id })
    }
}

function recalcTotal(gs) {
    gs.total = gs.players.reduce((a, p) => a + p.score, 0)
}

const wrapX = (x) => {
    if (x < 0) return x + W
    if (x >= W) return x - W
    return x
}

const harvest = (gs) => { if (gs.events.length > 300) gs.events.splice(0, gs.events.length - 300); return gs }

const RSTATE = { wait: 0, enter: 1, hunt: 2, dead: 3, grip: 4, mate: 5 }

export function stateHash(gs) {
    const nums = [gs.tick, gs.wave, gs.total, gs.phase === 'play' ? 1 : 0, gs.end ? 1 : 0, gs.pending ? gs.pending.t : 0, gs.eggs.length, gs.hatchlings.length, gs.buzzards.length, gs.waveTick, gs.pteroN]
    for (const p of gs.players) nums.push(p.score, p.lives, p.out ? 1 : 0, p.rider ? Math.round(p.rider.x * 8) : -1, p.rider ? Math.round(p.rider.y * 8) : -1, RSTATE[p.rider ? p.rider.state : 'dead'] || 0, p.rider ? Math.round(p.rider.a * 100) : 0, p.rider ? p.rider.invuln : 0)
    for (const e of gs.riders) nums.push(RSTATE[e.state], Math.round(e.x * 8), Math.round(e.y * 8))
    for (const egg of gs.eggs) nums.push(Math.round(egg.x * 8), Math.round(egg.y * 8), egg.rest ? egg.timer : -1)
    for (const hl of gs.hatchlings) nums.push(Math.round(hl.x * 8), Math.round(hl.y * 8), hl.mountT)
    for (const b of gs.buzzards) nums.push(Math.round(b.x * 8), Math.round(b.y * 8))
    for (const h of gs.hands) nums.push(Math.round(h.y * 8), h.out ? 1 : 0)
    for (const s of gs.segs) nums.push(s.gone ? 1 : 0, s.rideT)
    let h = 2166136261
    for (const n of nums) {
        const v = Math.round(n * 1000)
        h ^= v
        h = Math.imul(h, 16777619)
    }
    return h >>> 0
}
