// PAPERBOY — the simulation. No DOM, no React, no canvas, and no Math.random
// anywhere: the route is a pure function of (stage, input script). That is what
// lets `scripts/papercheck.mjs` import this file in plain Node and prove a
// stage deliverable BEFORE a browser is ever opened — and what makes the
// planner's solved script (planner.js) an exact witness, tick for tick.
//
// The world is a tick-timeline in FORWARD distance s (the route unrolls toward
// the camera) and lateral x in [-64, 64] (the road; sidewalks beyond |x|>52):
//
// - THE ROUTE IS SCRIPTED, NOT RANDOM. Every crate, dog and cross-cart in a
//   stage is named in levels.js at an exact `s`. Cross-carts launch on a fixed
//   period, dogs lunge when your `s` enters their range, crates are static.
//   Given your speed the whole world is a pure function of the tick — which is
//   exactly what the planner exploits (an interval DP over x per tick).
// - THE DOOR WINDOW IS THE ONE CONSUMABLE. A paper thrown toward a house is
//   judged where it crosses the door: |throwS - houseS| <= CFG.wwin, and you
//   must be LEANED that way (x past LEAN on that side). A miss wastes the
//   paper and the streak. papercheck re-solves every stage with the window
//   2 px tighter per side, at full throttle and at a crawl (the slack rule).
// - A CROSS-CART SWEEPS: the road behind its front is closed, because the cart
//   (3 px/t) is faster than the handlebars (2.4 px/t) — you never beat a cart
//   you are behind of; you enter ahead of it or wait it out. The planner's
//   blocked-set models the sweep exactly, so "dodgeable" is proven, not vibes.
// - A CRASH COSTS A LIFE: a crate, a dog, or a cart takes a life, drops the
//   streak, and stuns you for 45 ticks of frozen scroll. Three lives across
//   all three stages; the solved route crashes ZERO times.
// - THROWS: SPACE hurls a paper toward the side you are leaning (it must cross
//   that door to count). F hurls one down the lane — the only answer to a dog
//   that has already lunged into your path.

import { STAGES, COURSE, WEEK } from './levels.js'

export const W = 256
export const H = 224
export const XMAX = 64
export const G = 0.8                       // planner grid step; STEER = 3G
export const ROAD = 52                     // |x| > ROAD is sidewalk (and its props)
export const LEAN = 6                      // how far you must lean to throw that way
export const PAPERSPD = 6                  // paper lateral px/tick
export const PEDAL = [1.2, 2.0, 2.8]       // lo / mid / hi  (mid = 2.5G: s(t) lands on the grid)

export const CFG = {
    steer: 2.4,                              // lateral px per tick, bang-bang
    wwin: 16,                              // door window, +/- px of s (THE consumable)
    // #12827 gap 2 — the MAILBOX layer: an earlier, narrower target on the
    // want houses only, worth more than the door ("delivering to a mailbox is
    // worth more than landing a paper on the porch" — MobyGames). It EXTENDS
    // the window law, never replaces it: the mailbox window sits strictly
    // before the door window (mbOff - mbWin > wwin is pinned in papercheck),
    // and the planner never aims at a mailbox — the mailbox is the gamble:
    // lean early for the box and the door is still there later.
    mbOff: 32,                            // mailbox centre sits this far before the door
    mbWin: 12,                            // mailbox half-window (narrower than wwin)
    mbPts: 100,                           // a mailbox throw pays more than a door throw
    dogR: 30,                              // the lunge starts this close — late AND mean:
                                           // the crossing lands INSIDE the dog's s-band,
                                           // threatening the lane PAST centre. Hug the
                                           // dog's own kerb after it launches.
    dogSpd: 2.4, dogTicks: 50,             // the lunge crosses the road in 120 px
    dogHit: 9,                             // |dogX - x| hitbox
    // #12827 gap 1 — the SKATEBOARDER: the original's third street hazard.
    // A kid rolls off the kerb when your s gets close and sweeps across the
    // road at riderSpd, gone once past the far kerb (unlike the dog, which
    // parks at the kerb). Dodge-only: papers don't scare him. The s-anchor
    // (like the dog's) keeps the planner exact — it knows v, so it knows the
    // tick the roll starts and where the kid will be at every s you can be.
    riderLead: 40,                         // the roll starts this far before r.s
    riderSpd: 3.6,                         // px/tick across the road
    riderHit: 9,                           // |riderX - x| hitbox
    // #12827 — the ROLLING TIRE: the one hazard on the original's roster that
    // comes AT you along the street (the dog and rider cross, the cart sweeps
    // across, the crate stands). It commits when your s enters `tireLead`
    // before its anchor, enters the world `tireAhead` px PAST the anchor, and
    // rolls back down the street toward you at `tireSpd` — the low descending
    // rumble ('tire' event) is the close-range tell. Gone once it has rolled
    // `tireTail` px past the anchor. Same s-anchor law as the dog and rider:
    // the planner knows v, so it knows the commit tick and the tire's s at
    // every tick you can be.
    tireLead: 90,                          // the roll starts this far before the anchor
    tireAhead: 240,                        // the tire enters the world this far past the anchor
    tireSpd: 2.2,                          // px/tick down the street (s decreases)
    tireS: 8,                              // |tireS - s| hit window along the street
    tireHit: 10,                           // |tireX - x| hitbox across the street
    tireTail: 120,                         // gone once it rolls this far past the anchor
    // #12827 hazard roster family five — the oncoming CAR: the fastest thing
    // on the roster, coming straight at the boy down his own lane. Same
    // s-anchor law as the tire (levels.js `cars`): the horn commits the drive
    // autoLead px BEFORE the anchor, the car spawns autoAhead px past it and
    // drives back down the street at autoSpd. autoS/autoHit are the hit
    // window along/across the street, autoTail how far past the anchor it is
    // gone. The horn is TWO-STAGE — the close-range horn fires once the car
    // is within 90px. The keys are `auto*` because carSpd/carAhead already
    // belong to the cart family — never reuse those.
    autoLead: 150,                         // the horn commits this far before the anchor
    autoAhead: 330,                        // the car enters the world this far past the anchor
    autoSpd: 3.4,                          // px/tick down the street (s decreases)
    autoS: 9,                              // |car s - boy s| hit window along the street
    autoHit: 12,                           // |car x - boy x| hitbox across the street
    autoTail: 120,                         // gone once it drives this far past the anchor
    // #12827 hazard roster family four — the LAWN MOWER: the machine that mows
    // whether or not the boy is there. One per street, anchoring a lateral band
    // [x0, x1] (levels.js `mowers`): the machine ping-pongs across the band at
    // mowerSpd as a pure function of the absolute tick (mowerX below) — no
    // s-trigger, no commit, the only hazard class that never waits. mowerS is
    // the |anchor - s| hit window along the street, mowerHit the machine's
    // half-width across it.
    mowerSpd: 1.1,                         // px/tick across the band
    mowerS: 8,                             // |m.s - s| hit window along the street
    mowerHit: 9,                           // |mowerX - x| hitbox across the street
    // #12827 hazard roster family six — the DRUNKARD: the pedestrian with the
    // stagger. One per street, kerbing on a side (levels.js `drunks`:
    // `{ s, from }`, from = the kerb side he starts on). The s-trigger commits
    // him drunkLead BEFORE the anchor (the tell — a slurred mumble), and from
    // then he stagger-walks across the street: drunkWalk ticks at drunkSpd,
    // stop drunkPause, repeat, until he is past the far kerb (dir * x >= 60)
    // and gone. drunkS is the |anchor - s| hit window along the street,
    // drunkHit his half-width across it. The stagger is the law and the
    // witnessable rule — drunkX below is its closed form, and the planner
    // rides the form, so the tick loop and the form must agree exactly.
    drunkWander: true,                     // master switch — off, he is inert scenery
    drunkLead: 90,                         // commit this far BEFORE the anchor
    drunkSpd: 0.7,                         // px/tick across the street while walking
    drunkWalk: 26,                         // walk this many ticks per stride
    drunkPause: 22,                        // ... then stop this many ticks
    drunkS: 26,                            // |d.s - s| hit window along the street
    drunkHit: 14,                          // |d.x - x| hitbox across the street
    carW: 14, carBand: 12, carSpd: 3, carAhead: 26,   // the sweeper
    crateW: 12, crateS: 11,
    stun: 45, iframes: 120, lives: 3, sparePapers: 6,
    // The week (#12798): the original's seven levels, Monday through Sunday.
    // CFG.weekDays is the law the sim, the planner and the JSX all read — the
    // six-day-week mutant turns a probe red through this key. levels.js's WEEK
    // carries the schedule; papercheck pins WEEK.length === CFG.weekDays.
    weekDays: 7,
    // Sunday's heavier papers (the original's Sunday rule, Wikipedia): the
    // door-throw flies at half PAPERSPD — feel only. The hit law is the
    // throw's s0 window judged at the crossing, and it does not move.
    paperSpdSun: 3,
    // The breakage layer (#12718 scout, round 2): the 1989 original pays a
    // Breakage Bonus for papers thrown at NON-subscriber houses — windows,
    // lamps, statues (arcade-history.com; dinogame.gg history). A want-house
    // takes a delivery; every other house takes a smash. The paper is spent
    // either way; a smash pays flat, builds no streak, and the house stays
    // broken (a second throw at it misses SMASHED, the way a delivered door
    // misses DONE).
    breakPts: 75,
    // Engine switches. All normal in play; they exist ONLY so
    // `papercheck --mutate` can prove each rule load-bearing.
    leanGate: true,                        // you must LEAN to throw that way
    dogLunge: true,                        // dogs actually leave the kerb
    riderRoll: true,                       // skateboarders actually roll off the kerb (#12827 gap 1)
    tireRoll: true,                        // tires actually roll down the street (#12827)
    mowerMow: true,                        // mowers actually patrol their band (#12827 family four)
    autoDrive: true,                       // cars actually drive down the street (#12827 family five)
    carSweep: true,                        // the road behind a cart's front is closed
    crashReset: true,                      // a crash resets the streak
    subEcon: true,                        // want-houses convert to subscribers and throw money
    subBonus: 100,                        // extra points for converting a want-house
    payMult: true,                        // the street choice (#12774) multiplies every payment — the mutant kills it
    tipR: 16,                             // catch radius: |billX - x| and |billS - s| to scoop a bill
    // The route's paper resupply (#12763, the original's mid-route bundles):
    // stacks of papers standing on the public walk between doorways. Riding
    // over one resets the stack to the stage's full deal — a catch, never a
    // crash, and papers only ever move TOWARD full (a throw spends them; a
    // bundle refills), so stateHash carries the collection through `papers`
    // and needs no bundle term: the proven line never touches one, and the
    // witness hash stays byte-identical.
    bundleX: 58,                            // the walk band (road ends 54, kerb 56, houses 70)
    bundleGrabX: 9, bundleGrabS: 12,       // scoop bands — the bills' tipR is the precedent
    billDelay: 10, billFly: 16,           // the throw: a beat of anticipation, then the arc —
                                          // it must land inside ~30 ticks or a hi-pedal boy
                                          // rides past the landing before the money exists
    // --- the training course (#12724). Additive: the route never reads these.
    grav: 0.5,                              // course gravity px/tick^2 — hang ~2*power ticks
    wallS: 8,                               // barrier depth band, +/- s
    targetS: 6,                             // a paper strikes a target within +/- s of it
    targetPts: 250,                         // the issue's contract number per target
    timeBonus: 100,                         // points per second left at the finish (the original)
}

export const dStep = (s, i) => s.houseBase + i * s.houseStep
export const houseList = (stage) => {
    const out = []
    for (let i = 0; i < stage.houses.length; i++) {
        const c = stage.houses[i]
        if (c === ' ') continue
        out.push({ i, s: dStep(stage, i), side: c === 'L' ? -1 : 1, want: (stage.wants?.[i] ?? '.') === 'w' })
    }
    return out
}

const hash = (str) => {
    let h = 0x811c9dc5
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) }
    return (h >>> 0).toString(16)
}

// Everything the future can depend on. Two identical scripts must produce
// identical hashes at every tick; a dropped input must not.
// #12774: g.mult is deliberately NOT here — the street is a run constant
// picked before tick 0, never a scripted input. Score/money IS hashed, so a
// ×3 street legitimately diverges from ×1 the moment a point is paid; every
// harness pin rides the default ×1, which is bit-identical to the pre-street
// build (mult 1 is the identity on every payment site).
export function stateHash(g) {
    let s = `${g.tick}|${g.si}|${g.day}|${g.s}|${g.x}|${g.pedal}|${g.lives}|${g.score}|${g.streak}|${g.papers}|${g.delivered}|${g.missed}|${g.leaned}|${g.scared}|${g.stun}|${g.inv}|${g.end}|${g.broken}|${g.breakage}|${g.type}|${g.y}|${g.vy}|${g.timeLeft}`
    for (const d of g.dogs) s += `|d${d.s0},${d.side},${d.tL ?? -1},${d.x.toFixed(2)},${d.gone ? 1 : 0},${d.vx}`
    for (const r of g.riders) s += `|r${r.s},${r.side},${r.tC ?? -1},${r.x.toFixed(2)},${r.gone ? 1 : 0}`
    // the tire's s MOVES (it rolls toward the boy), so it is hashed with the
    // same toFixed(2) discipline as the flights and bills
    for (const t of g.tires) s += `|T${t.s0},${t.x},${t.tC ?? -1},${t.s.toFixed(2)},${t.gone ? 1 : 0}`
    // the car's s MOVES (it drives toward the boy), so it is hashed with the
    // same toFixed(2) discipline as the tire's
    for (const c of g.cars) s += `|C${c.s0},${c.x},${c.tC ?? -1},${c.s.toFixed(2)},${c.gone ? 1 : 0}`
    // the drunkard's x MOVES on his stagger (walk / pause / walk), so it is
    // hashed with the same toFixed(2) discipline as the tire's and car's
    for (const d of g.drunks) s += `|D${d.s},${d.from},${d.tC ?? -1},${d.x.toFixed(2)},${d.gone ? 1 : 0}`
    // the mower's x MOVES on its own clock (it mows whether or not the boy is
    // there), so it is hashed with the same toFixed(2) discipline — the band's
    // own endpoints ride along so the machine's identity is in the hash too
    for (const m of g.mowers) s += `|M${m.s},${m.x0},${m.x1},${mowerX(m, g.tick).toFixed(2)}`
    for (const f of g.flights) s += `|f${f.x.toFixed(2)},${f.s.toFixed(2)},${f.side},${f.fwd ? 1 : 0},${f.s0.toFixed(2)}`
    for (const b of g.bills) s += `|b${b.x.toFixed(2)},${b.s.toFixed(2)},${b.t0},${b.amt}`
    for (const h of g.houses) s += h.sub ? 'S' : h.broken ? 'B' : h.done ? 'D' : '.'
    for (const c of g.crossings) s += `|c${c.launched.length},${c.nextL}`
    for (const t of g.targets) s += t.hit ? 'T' : '.'
    for (const r of g.ramps) s += r.used ? 'R' : '.'
    return hash(s)
}

function loadStage(g, i) {
    const st = STAGES[i]
    g.si = i
    g.s = 0
    g.x = 0
    g.pedal = 1
    g.stun = 0
    g.inv = 150                               // a breath of grace at every stage start
    g.papers = st.houseCount + CFG.sparePapers
    g.houses = houseList(st).map((h) => ({ ...h, done: false, sub: false, broken: false }))
    g.crates = st.crates.map((c) => ({ ...c }))
    g.dogs = st.dogs.map((d) => ({ ...d, tL: null, x: d.side * 60, gone: false, vx: 0 }))
    g.riders = (st.riders ?? []).map((r) => ({ ...r, tC: null, x: r.side * 60, gone: false }))
    // the tire wakes at its anchor-relative spawn (tireAhead past the anchor)
    // and only ROLLS once committed — dormant, it is not on the road at all
    g.tires = (st.tires ?? []).map((t) => ({ s0: t.s, x: t.x, s: t.s + CFG.tireAhead, tC: null, gone: false }))
    // #12827 family five: the car spawns autoAhead past its anchor and only
    // DRIVES once the horn commits — dormant, it is not on the road at all
    g.cars = (st.cars ?? []).map((c) => ({ s0: c.s, x: c.x, s: c.s + CFG.autoAhead, tC: null, horned: false, gone: false }))
    // #12827 family six: the drunkard starts on his kerb (from * 60) and only
    // STAGGERs once the s-trigger commits — dormant, he stands on the kerb
    g.drunks = (st.drunks ?? []).map((d) => ({ ...d, tC: null, x: d.from * 60, wc: 0, pause: 0, gone: false }))
    // #12827 family four: the mowers patrol from tick 0 — no spawn, no
    // trigger, the machine is mid-band wherever the week's clock has it
    g.mowers = (st.mowers ?? []).map((m) => ({ ...m }))
    g.crossings = st.crossings.map((c) => ({ ...c, launched: [], nextL: c.ph }))
    g.bundles = (st.bundles || []).map((b) => ({ s: b.s, x: b.side * CFG.bundleX, got: false }))
    g.flights = []
    g.bills = []
}

export function makeGame(stageIdx = 0, mult = 1, day = stageIdx) {
    const g = {
        tick: 0,
        si: -1,
        day,                               // #12798: the week's day, 0=MON..6=SUN — defaults to the stage index, which IS the day across the week's first cycle (WEEK[d] = d % 3); a later-cycle jump passes it explicitly
        s: 0, x: 0, pedal: 1,
        lives: CFG.lives,
        score: 0, streak: 0, best: 0,
        mult,                            // #12774: the street's pay multiplier — chosen before tick 0, never scripted
        papers: 0, delivered: 0, missed: 0, leaned: 0, scared: 0,
        subs: 0, tips: 0,
        broken: 0, breakage: 0,
        totalHouses: STAGES.reduce((n, st) => n + st.houseCount, 0),
        stun: 0, inv: 0,
        type: 'route', y: 0, vy: 0, timeLeft: 0,
        end: null, win: false,
        houses: [], crates: [], dogs: [], riders: [], tires: [], mowers: [], cars: [], drunks: [], crossings: [], flights: [], bills: [],
        bundles: [],
        targets: [], ramps: [], barriers: [],
        cmds: [], events: [],
    }
    loadStage(g, stageIdx)
    return g
}

// The cross-cart sweep, shared by the sim AND the planner so the planner's
// "blocked" is exactly what the boy would have felt. A cart launched from
// side `from` enters the road at |x| = 84; the road it has SWEPT — from its
// rear edge to `carAhead` px past its front — is closed, because a cart
// (carSpd) is faster than handlebars (STEER): you never beat a cart that is
// already beside your lane.
// A cart enters the road at |x| = 84 on side `from` and drives TOWARD the far
// side; it lives while |x| <= 84 — one full sweep of the street.
export const cartAt = (c, t, t0) => c.from * (84 - (t - t0) * CFG.carSpd)
export function sweepBlock(xc, from) {
    const mv = from < 0                                  // moving right
    const back = mv ? xc - CFG.carW - 4 : xc + CFG.carW + 4
    const head = mv ? xc + CFG.carW + 4 + CFG.carAhead : xc - CFG.carW - 4 - CFG.carAhead
    return mv ? [back, head] : [head, back]
}

// #12827 family four — the LAWN MOWER: the hazard with no trigger. Every
// family before it waits on the boy (the dog's lunge, the rider's commit, the
// tire's roll); the mower mows whether or not he is there. Its x at ANY tick
// is a pure function — a ping-pong across the band [x0, x1] at mowerSpd — so
// the sim, the planner and the witness all read the SAME closed form and the
// DP needs no commit-union: there is no commit. The phase is the absolute
// tick (g.tick never resets across the week), so the machine is mid-band at
// every stage start — the street is never empty of it.
export function mowerX(m, tick) {
    const span = m.x1 - m.x0
    if (span <= 0) return m.x0
    const period = 2 * span
    const k = ((tick * CFG.mowerSpd) % period + period) % period
    return m.x0 + (k < span ? k : period - k)
}
// which way the machine is walking at a tick — +1 toward x1, -1 toward x0.
// The direction FLIP is the band reversal: the 'engine' event's whole reason.
export function mowerDir(m, tick) {
    const span = m.x1 - m.x0
    if (span <= 0) return 1
    const period = 2 * span
    const k = ((tick * CFG.mowerSpd) % period + period) % period
    return k < span ? 1 : -1
}

// The drunkard's stagger, closed form (#12827 family six). k counts stagger
// slots since the commit, the COMMIT TICK ITSELF BEING SLOT 1 — the commit
// loop runs before the movement loop in the same step, so the commit tick is
// one walk tick. The schedule: walk CFG.drunkWalk slots at CFG.drunkSpd, stop
// CFG.drunkPause slots, repeat. `from` is the kerb side he starts on (+1 right,
// -1 left): he walks from `from * 60` toward the far kerb. This is the same
// law the tick loop in step() walks, slot for slot — papercheck's witness 6f
// pins the agreement, and the planner rides this form.
export function drunkX(d, k) {
    const cycle = CFG.drunkWalk + CFG.drunkPause
    const walked = Math.floor(k / cycle) * CFG.drunkWalk + Math.min(k % cycle, CFG.drunkWalk)
    return d.from * (60 - CFG.drunkSpd * walked)
}

export function push(g, e) { if (!g.search) g.events.push(e) }

// #12774 — the original opens with a choice of street: Easy Street pays face
// value, Middle Road doubles and Hard Way triples — "the latter two options
// double or triple all point values" (the 1989 manual's opening rule). The
// choice rides on g.mult, picked before tick 0 and never scripted, so the
// witness and every pin stay at ×1. pay() is the ONE place the multiplier
// touches money — every payment site (delivery, smash, tip, stage clear,
// course target, time bonus, dog scare) routes through it. payMult exists
// ONLY so `papercheck --mutate` can prove the rule is load-bearing (the
// engine-switch law above).
const pay = (g, v) => v * (CFG.payMult ? (g.mult || 1) : 1)

function crash(g, what) {
    if (g.inv > 0 || g.stun > 0 || g.end) return
    g.lives--
    if (CFG.crashReset) g.streak = 0
    g.stun = CFG.stun
    g.inv = CFG.iframes
    g.s += 16                    // spill PAST the thing that took the life
    g.x = Math.max(-40, Math.min(40, g.x))
    push(g, { type: 'crash', what, s: g.s, lives: g.lives })
    if (g.lives <= 0) { g.end = 'dead'; push(g, { type: 'dead' }) }
}

// One tick. inp = { steer: -1|0|1, pedal: 0|1|2, throw: null|-1|1|2 }
export function step(g, inp = {}) {
    if (g.end) return
    if (g.type === 'course') return stepCourse(g, inp)
    g.tick++
    g.cmds.push({ t: g.tick, i: inp })
    if (g.inv > 0) g.inv--

    g.pedal = inp.pedal === 0 || inp.pedal === 2 ? inp.pedal : 1
    if (g.stun > 0) { g.stun-- } else { g.s += PEDAL[g.pedal] }

    // cross-cart launches (pure function of the tick — periodic traffic)
    for (const c of g.crossings) {
        while (c.nextL < g.tick + 400) {           // launch a hair early: it walks in from off-road
            if (c.nextL >= g.tick) c.launched.push(c.nextL)
            c.nextL += c.P
            if (c.launched.length > 8) c.launched.shift()
        }
        // NOTE: nextL is advanced into the future for planning convenience;
        // only launches <= tick may actually exist on the road (checked below).
    }

    // dogs: the lunge is triggered by YOUR forward position
    for (const d of g.dogs) {
        if (d.gone) { d.x += d.vx; continue }
        if (d.tL === null) {
            if (CFG.dogLunge && g.s >= d.s0 - CFG.dogR && g.s < d.s0 + 30) {
                d.tL = g.tick
                push(g, { type: 'lunge', s: d.s0, side: d.side })
            }
        } else {
            const k = Math.min(g.tick - d.tL, CFG.dogTicks)
            d.x = d.side * (60 - CFG.dogSpd * k)
        }
    }

    // riders (#12827 gap 1): the skateboarder commits when your s enters
    // riderLead before r.s, sweeps across at riderSpd, and is GONE once past
    // the far kerb — it does not park there like a dog. Dodge-only: the
    // scare branch above is the dogs', a forward paper does not stop a kid.
    for (const r of g.riders) {
        if (r.gone) continue
        if (r.tC === null) {
            if (CFG.riderRoll && g.s >= r.s - CFG.riderLead && g.s < r.s + 30) {
                r.tC = g.tick
                push(g, { type: 'roll', s: r.s, side: r.side })
            }
        } else {
            const k = g.tick - r.tC
            r.x = r.side * (60 - CFG.riderSpd * k)
            if (Math.abs(r.x) > 60) r.gone = true
        }
    }

    // the rolling tire (#12827): the one hazard that moves ALONG the street,
    // toward the boy. It commits when your s enters tireLead before the anchor,
    // enters the world tireAhead px past it, and rolls back down the street at
    // tireSpd — the 'tire' event (a low descending rumble) is the close-range
    // tell. With tireRoll off it never enters the world at all: inert scenery,
    // nothing to render, nothing to hit (the collision guards on tC).
    for (const t of g.tires) {
        if (t.gone) continue
        if (t.tC === null) {
            if (CFG.tireRoll && g.s >= t.s0 - CFG.tireLead && g.s < t.s0 + 30) {
                t.tC = g.tick
                push(g, { type: 'tire', s: t.s0, x: t.x })
            }
        } else {
            t.s -= CFG.tireSpd
            if (t.s < t.s0 - CFG.tireTail) t.gone = true
        }
    }

    // #12827 family five — the oncoming car: the fastest hazard on the roster.
    // Same s-trigger law as the tire: the commit horn fires autoLead before the
    // anchor, the car enters the world autoAhead px past it and drives back
    // down the street at autoSpd. The horn is TWO-STAGE — the commit horn
    // (soft) at the trigger, the close-range horn (loud and lower) once the
    // car is within 90px, latched by `horned`. With autoDrive off it never
    // enters the world at all: inert scenery, nothing to render, nothing to
    // hit (the collision guards on tC).
    for (const c of g.cars) {
        if (c.gone) continue
        if (c.tC === null) {
            if (CFG.autoDrive && g.s >= c.s0 - CFG.autoLead && g.s < c.s0 + 30) {
                c.tC = g.tick
                push(g, { type: 'carhorn', s: c.s0, x: c.x, close: false })
            }
        } else {
            c.s -= CFG.autoSpd
            if (!c.horned && c.s - g.s < 90) {
                c.horned = true
                push(g, { type: 'carhorn', s: c.s0, x: c.x, close: true })
            }
            if (c.s < c.s0 - CFG.autoTail) c.gone = true
        }
    }

    // #12827 family six — the drunkard: the pedestrian with the stagger. Same
    // s-trigger law as the tire and the car: the commit tell fires drunkLead
    // BEFORE the anchor, and from then on he stagger-walks across the street —
    // drunkWalk ticks at drunkSpd, stop drunkPause, repeat — until he is past
    // the far kerb (dir * x >= 60) and gone. TWO loops on purpose: the commit
    // loop runs BEFORE the movement loop in this same step, so the commit tick
    // itself is ONE walk tick (k=1 in drunkX's closed form — witness 6f pins
    // the agreement). With drunkWander off he never commits: inert scenery on
    // his kerb, nothing to render, nothing to hit (the collision guards tC).
    for (const d of g.drunks) {
        if (d.gone || d.tC !== null) continue
        if (CFG.drunkWander && g.s >= d.s - CFG.drunkLead && g.s < d.s + 30) {
            d.tC = g.tick
            push(g, { type: 'drunk', s: d.s })
        }
    }
    for (const d of g.drunks) {
        if (d.gone || d.tC === null) continue
        if (d.pause > 0) { d.pause--; continue }
        d.x += -d.from * CFG.drunkSpd
        d.wc++
        if (d.wc >= CFG.drunkWalk) { d.wc = 0; d.pause = CFG.drunkPause }
        if (-d.from * d.x >= 60) d.gone = true
    }

    // #12827 family four — the lawn mower: NO trigger, NO commit. Its x at
    // this tick is mowerX's closed form (the machine mows whether or not the
    // boy is there — the only hazard class that never waits), and the ONE
    // event it makes is the band reversal: the machine has turned at the kerb
    // end of its band. The 'engine' tell fires street-wide (no trigger means
    // no distance guarantee), so index.jsx distance-filters it, unlike the
    // commit tells. With mowerMow off the band is inert scenery: no events,
    // no collision, nothing to render.
    if (CFG.mowerMow) {
        for (const m of g.mowers) {
            if (mowerDir(m, g.tick) !== mowerDir(m, g.tick - 1)) {
                push(g, { type: 'engine', s: m.s, x: mowerX(m, g.tick) })
            }
        }
    }

    // the handlebars: bang-bang, exactly STEER per tick
    if (g.stun <= 0) g.x = Math.max(-XMAX, Math.min(XMAX, g.x + (inp.steer || 0) * CFG.steer))

    // throws
    if (inp.throw === -1 || inp.throw === 1 || inp.throw === 2) {
        if (g.papers <= 0) {
            push(g, { type: 'empty', t: g.tick })
        } else {
            g.papers--
            if (inp.throw === 2) {
                g.flights.push({ x: g.x, s: g.s + 10, s0: g.s + 10, side: 0, fwd: true })
            } else if (CFG.leanGate && (inp.throw < 0 ? g.x > -LEAN : g.x < LEAN)) {
                g.leaned++
                g.streak = 0
                push(g, { type: 'lean', x: g.x, side: inp.throw })
            } else {
                g.flights.push({ x: g.x, s: g.s, s0: g.s, side: inp.throw, fwd: false })
                push(g, { type: 'throw', side: inp.throw, x: g.x })
            }
        }
    }

    // papers in flight: sideways across a door, or straight down the lane
    for (let i = g.flights.length - 1; i >= 0; i--) {
        const f = g.flights[i]
        if (f.fwd) {
            f.s += 8
            for (const d of g.dogs) {
                if (d.gone) continue
                if (Math.abs(d.x - f.x) < 20 && Math.abs(d.s0 - f.s) < 10) {
                    d.gone = true
                    d.vx = (d.x >= 0 ? 1 : -1) * 3
                    g.scared++
                    g.score += pay(g, 100)
                    push(g, { type: 'scare', s: d.s0, x: d.x })
                    g.flights.splice(i, 1)
                    break
                }
            }
            if (g.flights[i] && f.s > g.s + 170) g.flights.splice(i, 1)
            continue
        }
        // Sunday's heavier papers (#12798, the original's Sunday rule): the
        // door-throw flies at half speed on the week's last day — feel only,
        // the hit law (the throw's s0 window, judged at the crossing) does
        // not move, so the planner and the slack rule never see it. The
        // course keeps the normal flight: it is practice, not the round.
        f.x += f.side * (g.day === CFG.weekDays - 1 ? CFG.paperSpdSun : PAPERSPD)
        const crossed = f.side < 0 ? f.x <= -60 : f.x >= 60
        if (!crossed) continue
        g.flights.splice(i, 1)
        // #12827 gap 2 — the mailbox find runs FIRST: an earlier, narrower
        // target on the want houses only (the mailbox window is strictly
        // before the door window, pinned in papercheck). It extends the
        // window law, never replaces it: the door find below is untouched,
        // and the planner never aims at a mailbox — the mailbox is the
        // gamble (lean early for the box; the door is still there later).
        const mbHit = g.houses.find((h) => h.side === f.side && h.want && !h.done && !h.broken
            && Math.abs(h.s - CFG.mbOff - f.s0) <= CFG.mbWin)
        const hit = mbHit || g.houses.find((h) => h.side === f.side && !h.done && !h.broken && Math.abs(h.s - f.s0) <= CFG.wwin)
        if (hit) {
            if (hit.want) {
                hit.done = true
                g.delivered++
                g.streak++
                if (g.streak > g.best) g.best = g.streak
                // the mailbox pays more than the door — the original's rule
                // ("delivering to a mailbox is worth more than landing a
                // paper on the porch" — MobyGames); the streak ladder rides
                // on top of either base
                let pts = (mbHit ? CFG.mbPts : 50) + 25 * Math.min(g.streak - 1, 4)
                // the want layer: a house that signed for the paper becomes a
                // subscriber — bonus points now, and a bill thrown onto the road
                // to catch on the way past. Everything is derived from the slot
                // index, so the same script always throws the same money.
                const isSub = CFG.subEcon && hit.want && !hit.sub
                if (isSub) {
                    hit.sub = true
                    g.subs++
                    pts += CFG.subBonus
                    g.bills.push({
                        x0: hit.side * 58, s0: hit.s,
                        x: hit.side * (30 + (hit.i * 13) % 18),
                        s: hit.s + 70 + (hit.i * 29) % 50,
                        t0: g.tick + CFG.billDelay, amt: [25, 50, 75][hit.i % 3],
                    })
                }
                const paid = pay(g, pts) // #12774: the street prices the paper — the event carries the paid value, so the float says what the score actually gained
                g.score += paid
                // the event carries the DOOR's s (not the mailbox's) so the
                // #10841 coach beat (e.s === coachDoor.s) stays intact;
                // mb:true tells the render layer to say MAILBOX
                push(g, { type: 'deliver', side: f.side, s: hit.s, pts: paid, streak: g.streak, sub: isSub, mb: !!mbHit })
            } else {
                // the breakage layer (#12718): a house that never ordered the
                // paper is not a delivery — it is a target. The smash pays flat
                // (the original's Breakage Bonus), builds no streak, and the
                // window stays broken for the rest of the route.
                hit.broken = true
                g.broken++
                const bp = pay(g, CFG.breakPts) // #12774: the Breakage Bonus rides the street too — the ledger and the score move together
                g.breakage += bp
                g.score += bp
                push(g, { type: 'break', side: f.side, s: hit.s, pts: bp, broken: g.broken })
            }
        } else {
            g.missed++
            g.streak = 0
            // #10841: why this paper missed — the door geometry at the moment
            // of the throw. The lean gate means every side throw starts leaned,
            // so the cause is always geometric: the nearest door on that side
            // was still ahead (early), already passed (late), or in-window but
            // already had its paper (done). The fields ride on the event for
            // the render layer to say out loud; the rule, the slack proof and
            // the proven run do not move.
            let near = null
            for (const h of g.houses) {
                if (h.side !== f.side) continue
                if (!near || Math.abs(h.s - f.s0) < Math.abs(near.s - f.s0)) near = h
            }
            const cause = !near ? 'none'
                : near.s - f.s0 > CFG.wwin ? 'early'
                : f.s0 - near.s > CFG.wwin ? 'late'
                : near.broken ? 'smashed'
                : 'done'
            push(g, { type: 'miss', side: f.side, s: f.s0, cause, doorS: near ? near.s : null })
        }
    }

    // subscriber money: the bill arcs from the doorstep onto the road and the
    // boy scoops it by riding over it — a catch, never a crash, and a miss
    // costs nothing but the money itself
    for (let i = g.bills.length - 1; i >= 0; i--) {
        const b = g.bills[i]
        if (g.tick < b.t0 + CFG.billFly) continue            // still in the air
        if (Math.abs(g.s - b.s) < CFG.tipR && Math.abs(g.x - b.x) < CFG.tipR) {
            const amt = pay(g, b.amt) // #12774: subscriber money rides the street — tips ledger and score move together
            g.score += amt
            g.tips += amt
            push(g, { type: 'tip', amt, s: b.s, x: b.x })
            g.bills.splice(i, 1)
        } else if (g.s > b.s + CFG.tipR) {
            g.bills.splice(i, 1)                             // ridden past — the money is gone
        }
    }

    // the route's paper resupply (#12763): the original's bundles on the walk.
    // A stack stands between doorways; riding over it resets the stack to the
    // stage's full deal — a catch, never a crash, and a miss costs nothing but
    // the reset. One chance per stack (the route runs one way), and the reset
    // can only ever RAISE `papers` (a throw spends them), so the proven line
    // is untouched by them and stateHash needs no bundle term.
    for (const b of g.bundles) {
        if (b.got) continue
        if (Math.abs(g.s - b.s) < CFG.bundleGrabS && Math.abs(g.x - b.x) < CFG.bundleGrabX) {
            b.got = true
            g.papers = STAGES[g.si].houseCount + CFG.sparePapers
            push(g, { type: 'bundle', s: b.s, x: b.x, t: g.tick })
        }
    }

    // the sweeper: a live cart closes its swept span while it is on the road
    let hurt = false
    for (const c of g.crossings) {
        for (let k = c.launched.length - 1; k >= 0; k--) {
            const t0 = c.launched[k]
            if (t0 > g.tick) continue
            const xc = cartAt(c, g.tick, t0)
            if (Math.abs(xc) > 84) { c.launched.splice(k, 1); continue }
            if (Math.abs(c.s - g.s) < CFG.carBand) {
                // with carSweep off the cart is just a moving body; with it on,
                // the road behind the nose is closed too (you cannot out-steer it)
                const [lo, hi] = CFG.carSweep
                    ? sweepBlock(xc, c.from)
                    : [xc - CFG.carW - 4, xc + CFG.carW + 4]
                if (g.x >= lo && g.x <= hi) hurt = true
            }
        }
    }
    if (hurt) crash(g, 'cart')

    // static wreckage
    for (const c of g.crates) {
        if (Math.abs(c.s - g.s) < CFG.crateS && Math.abs(c.x - g.x) < (c.w ?? CFG.crateW) + 5) { crash(g, 'crate'); break }
    }
    // dogs on the road
    for (const d of g.dogs) {
        if (d.gone) continue
        if (Math.abs(d.s0 - g.s) < 10 && Math.abs(d.x - g.x) < CFG.dogHit) { crash(g, 'dog'); break }
    }
    // skateboarders mid-sweep (#12827 gap 1) — gone riders are off the road
    for (const r of g.riders) {
        if (r.gone) continue
        if (Math.abs(r.s - g.s) < 10 && Math.abs(r.x - g.x) < CFG.riderHit) { crash(g, 'rider'); break }
    }
    // the rolling tire (#12827) — only a COMMITTED tire is on the road; a
    // dormant one (tireRoll off, or not yet triggered) is not in the world
    for (const t of g.tires) {
        if (t.gone || t.tC === null) continue
        if (Math.abs(t.s - g.s) < CFG.tireS && Math.abs(t.x - g.x) < CFG.tireHit) { crash(g, 'tire'); break }
    }
    // the oncoming car (#12827 family five) — only a COMMITTED car is on the
    // road; a dormant one (autoDrive off, or not yet triggered) is not in the world
    for (const c of g.cars) {
        if (c.gone || c.tC === null) continue
        if (Math.abs(c.s - g.s) < CFG.autoS && Math.abs(c.x - g.x) < CFG.autoHit) { crash(g, 'car'); break }
    }
    // the drunkards (#12827 family six) — only a COMMITTED drunkard is on the
    // road; a dormant one (drunkWander off, or not yet triggered) is not in the
    // world
    for (const d of g.drunks) {
        if (d.gone || d.tC === null) continue
        if (Math.abs(d.s - g.s) < CFG.drunkS && Math.abs(d.x - g.x) < CFG.drunkHit) { crash(g, 'drunk'); break }
    }
    // the lawn mowers (#12827 family four) — pure timeline: the machine is
    // where mowerX says it is, in its band, whether or not the boy is near.
    // The hit window is the anchor's s ± mowerS and the machine's mowerHit.
    if (CFG.mowerMow) {
        for (const m of g.mowers) {
            if (Math.abs(m.s - g.s) >= CFG.mowerS) continue
            if (Math.abs(mowerX(m, g.tick) - g.x) < CFG.mowerHit) { crash(g, 'mower'); break }
        }
    }

    // the end of the route
    if (g.s >= STAGES[g.si].len) {
        // the original's perfect day is ALL SUBSCRIBERS served (#12718): the
        // route's want-houses, not every door — the non-want doors were never
        // deliveries to begin with.
        const wantN = g.houses.filter((h) => h.want).length
        const perfect = g.delivered === wantN
        const bonus = pay(g, g.papers * 25 + g.lives * 100 + (perfect ? 1000 : 0)) // #12774: the clear bonus rides the street
        g.score += bonus
        push(g, { type: 'stageclear', si: g.si, day: g.day, bonus, perfect, subs: g.subs, tips: g.tips })
        // #12798: the week turns — the clear advances MON→SUN and loads that
        // day's street (WEEK[d] = d % 3); Sunday's clear wins the week. The
        // original: "seven levels, each corresponding to a different day from
        // Monday through Sunday", and the game ends on the Sunday close.
        if (g.day + 1 < CFG.weekDays) {
            g.day++
            loadStage(g, WEEK[g.day])
        } else {
            g.end = 'win'; g.win = true
            push(g, { type: 'win' })
        }
    }
}

// --------------------------------------------------------------------------
// THE TRAINING COURSE (#12724) — a sibling stage type, not a route: its own
// state, its own endings, and NO life economy. A crash or the clock ends the
// day (the original: it "ends the day, but does not result in the loss of a
// life") — crash() is never called here, so g.lives cannot move. Papers are
// unlimited on the course (the original's "almost infinite amount"): the
// throw never touches `papers`, and never Infinity — JSON snapshot/restore
// cannot copy that. The route's step() branches to here on g.type and the
// render layer keeps one call site.

function endCourse(g, end, why) {
    g.end = end
    g.win = end === 'course-clear'
    push(g, { type: 'end', end, why, s: g.s, timeLeft: g.timeLeft })
}

export function makeCourse(mult = 1) {
    const g = {
        tick: 0,
        si: -1,
        day: 0,                             // #12798: inert on the course (practice is not the round) — the field exists so the hash stays uniform
        s: 0, x: 0, pedal: 1,
        type: 'course',
        lives: CFG.lives,
        score: 0, streak: 0, best: 0,
        mult,                            // #12774: the course pays at the street the route chose — it carries the multiplier in and folds the earned points back out
        papers: 0, delivered: 0, missed: 0, leaned: 0, scared: 0,
        subs: 0, tips: 0,
        totalHouses: 0,
        stun: 0, inv: 0,
        y: 0, vy: 0, timeLeft: COURSE.time,
        end: null, win: false,
        houses: [], crates: [], dogs: [], riders: [], tires: [], mowers: [], cars: [], drunks: [], crossings: [], flights: [], bills: [],
        bundles: [],
        targets: COURSE.targets.map((t) => ({ ...t, hit: false })),
        ramps: COURSE.ramps.map((r) => ({ ...r, used: false })),
        barriers: COURSE.barriers.map((b) => ({ ...b })),
        cmds: [], events: [],
    }
    return g
}

export function stepCourse(g, inp = {}) {
    if (g.end) return
    g.tick++
    g.cmds.push({ t: g.tick, i: inp })

    g.pedal = inp.pedal === 0 || inp.pedal === 2 ? inp.pedal : 1
    g.s += PEDAL[g.pedal]

    // the handlebars: bang-bang, exactly STEER per tick, air or ground
    g.x = Math.max(-XMAX, Math.min(XMAX, g.x + (inp.steer || 0) * CFG.steer))

    // ramps: grounded contact inside the band launches — once per ramp.
    // Airborne contact does nothing: the launch law, pinned in papercheck.
    if (g.y === 0 && g.vy === 0) {
        for (const r of g.ramps) {
            if (r.used) continue
            if (Math.abs(g.s - r.s) <= 6 && Math.abs(g.x - r.x) <= r.w / 2) {
                r.used = true
                g.vy = r.power
                push(g, { type: 'launch', s: r.s, x: r.x, power: r.power })
            }
        }
    }

    // vertical: one gravity step per tick; landing resets. This runs the
    // same tick as a launch, so the first airborne tick is already off the
    // deck. Fixed-step and deterministic — Math.random stays banned.
    if (g.y > 0 || g.vy !== 0) {
        g.vy -= CFG.grav
        g.y += g.vy
        if (g.y <= 0) { g.y = 0; g.vy = 0 }
    }

    // throws: the lean gate is uniform — side throws still need the lean.
    if (inp.throw === -1 || inp.throw === 1 || inp.throw === 2) {
        if (inp.throw === 2) {
            g.flights.push({ x: g.x, s: g.s + 10, s0: g.s + 10, side: 0, fwd: true })
        } else if (CFG.leanGate && (inp.throw < 0 ? g.x > -LEAN : g.x < LEAN)) {
            g.leaned++
            g.streak = 0
            push(g, { type: 'lean', x: g.x, side: inp.throw })
        } else {
            g.flights.push({ x: g.x, s: g.s, s0: g.s, side: inp.throw, fwd: false })
            push(g, { type: 'throw', side: inp.throw, x: g.x })
        }
    }

    // papers in flight: the route's law — sideways at PAPERSPD until the
    // kerb, or straight down the lane. A target is struck when the paper is
    // inside its band; a paper released IN THE AIR strikes exactly like one
    // released on the ground (flights carry no y — the original's air rule
    // falls out of the geometry, and papercheck pins it).
    for (let i = g.flights.length - 1; i >= 0; i--) {
        const f = g.flights[i]
        if (f.fwd) f.s += 8
        else f.x += f.side * PAPERSPD
        let struck = false
        for (const t of g.targets) {
            if (t.hit) continue
            if (Math.abs(f.x - t.x) <= t.w / 2 && Math.abs(f.s - t.s) <= CFG.targetS) {
                t.hit = true
                struck = true
                const tp = pay(g, CFG.targetPts) // #12774: the course pays at the street the route chose
                g.score += tp
                g.delivered++
                g.streak++
                if (g.streak > g.best) g.best = g.streak
                push(g, { type: 'target', s: t.s, x: t.x, pts: tp })
                g.flights.splice(i, 1)
                break
            }
        }
        if (struck) continue
        if (f.fwd ? f.s > g.s + 170 : (f.side < 0 ? f.x <= -60 : f.x >= 60)) g.flights.splice(i, 1)
    }

    // barriers: grounded contact inside the band ends the day — no life is
    // spent. Ride over one (y >= h) and it is scenery.
    for (const b of g.barriers) {
        if (Math.abs(g.s - b.s) < CFG.wallS && g.y < b.h && Math.abs(g.x - b.x) < b.w / 2 + 5) {
            endCourse(g, 'course-over', 'crash')
            return
        }
    }

    // the clock, then the finish line — a tick that is both counts as a
    // finish (the original's generosity)
    if (g.s >= COURSE.len) {
        const bonus = pay(g, CFG.timeBonus * Math.floor(g.timeLeft / 60)) // #12774: the clock's change rides the street too
        g.score += bonus
        push(g, { type: 'clear', bonus, timeLeft: g.timeLeft })
        endCourse(g, 'course-clear', 'finish')
        return
    }
    if (--g.timeLeft <= 0) {
        g.timeLeft = 0
        endCourse(g, 'course-over', 'time')
    }
}
