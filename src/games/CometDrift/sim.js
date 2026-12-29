// COMET DRIFT GP — the pure machine. step(g, inp) mutates state; nothing
// here reads the clock, the DOM or Math.random: every die is mulberry32 off
// the seed, so the Node harness, the attract demo and a phone replay all run
// the identical race. No items — this kart's whole economy is the DRIFT:
// hold it mid-corner and the charge pays a mini-turbo on release. The same
// drive() runs the player and every rival; brains differ only in skill and
// in who computes the input (keys, the seeded rival mistakes, or decide()).

import { TRACK, CHECKPOINTS, surfaceAt, TX, TY, TEX, TEX_S, COURSE, courseIndex, wallLatAt } from './track.js'

export const LAPS = 4

export const CFG = {
    top: 8.6, acc: 0.075, brake: 0.24, coast: 0.014,
    kerbTop: 7.2, sandTop: 3.4,
    steer: 0.052, driftMul: 1.6, slide: 0.12, gripV: 2.2,
    // #440 drift steer authority: a held drift + steer used to rotate >150°
    // in ~550 ms on a straight (carve became a spin into the sand). Yaw now
    // decays with driftT and is rate-capped, so a held drift flicks in, carves
    // a fixed radius, then straightens — corners still bite, straights don't
    // spin. Charge/driftT is untouched, so the ladder still pays gold.
    driftYawCap: 0.03, driftDecayT: 90, driftAuthFloor: 0.12,
    spinT: 45, bumpV: 0.42, bumpCd: 12,
    wallLimit: 132, kartR: 34,
    boostAcc: 0.16,
    // #518: gravity along the slope — v -= slopeK · grade (grade = dh/ds,
    // + uphill). Downhill pays it back, uphill taxes it. Slope only: no
    // jumps, no airtime.
    slopeK: 0.42,
    // #530: the banked grip bonus. Through the bowl's sweeps the road rolls
    // toward the inside (p.bank, track.js) and the slope itself pushes the
    // kart toward the centre — lateral grip grows with the roll. It scales
    // the steer authority (this point model's grip proxy); road only. The
    // drift yaw cap binds first, so a held drift carves the same radius it
    // always did.
    bankGrip: 1.5,
    count: 180,
    // apex grace (#471): crossing zero steering mid-drift (heading aligned
    // with the target for a tick) is not a drift release — while drift and
    // speed are held, the slide survives that long of steering-zero. Without
    // it, the ideal line (or a human's apex correction) dumps the charge at
    // every apex and the ladder never pays in a real race.
    driftGrace: 9,
    // #478: charge is earned in BENDS, not on the clock. Accrual per drift
    // tick scales with the road curvature under the kart (|k|/this, capped
    // at 1), so a held drift through a real corner still pays the same
    // ladder as before (the horizon is the same 1/3300 the drift-smart
    // brain already uses to call a bend), while tiny steer taps down a
    // near-straight (|k| ≲ 1e-4) accrue almost nothing and cannot farm a
    // turbo. Radius at full accrual = 3300px; nothing accrues at k=0.
    driftBendK: 1 / 3300,
    // #1857 keyboard tap notch: a digital (keyboard/pad-arrow) steer tap held
    // ≤ tapTicks deflects at tapLevel, a sustained hold still reaches full
    // ±1 lock — the precision middle #431 gave the stick (dead zone + curve +
    // gain) and left out of the keyboard path, where every correction was
    // full lock. Ladder charge accrues from bend weight, not steer, so the
    // ladder stays a zigzag game (#517: tier 1 stays unreachable one-way);
    // analog `inp.steer` (stick pipeline, harness pins) bypasses; the notch
    // is `isPlayer`-gated, so the CPU brains' digital lines are untouched.
    tapTicks: 5, tapLevel: 0.55,
    // #8751: the stall law — off-road, under walking speed, throttle held for
    // stuckTicks fires the once-per-race stuckHint lesson (the zigHint law's
    // moment-of-need twin for the pin-to-the-wall dead end).
    // #11164 (scout round 19): the sand's crawl oscillates v around the old
    // walking-speed line (measured 0.7-2.0 over 24 s of held throttle), so a
    // hard `v < stuckV` reset made the lesson — and the touch door behind it —
    // unreachable in exactly the state a missed corner leaves. The counter now
    // hystereses: it accumulates under stuckVIn and only clears above
    // stuckVOut, so the crawl qualifies; and rescueTicks of the same held
    // stall after the lesson's moment re-seats the kart on the road — the
    // cabinet's law: a racer puts a stranded kart back, it does not let the
    // run die in the sand with the clock running.
    stuckVIn: 2.5, stuckVOut: 3.5, stuckTicks: 90, rescueTicks: 240, rescueCd: 900,
    // #10102: the wrong-way law — heading against the course tangent while
    // really moving. wrongOn sustained backwards ticks light the band;
    // forward ticks decay wrongT and the band clears under wrongOff, so a
    // hairpin flick across 90° never strobes it. wrongV is the stall law's
    // walking speed: below it the kart is not going anywhere.
    wrongV: 1.5, wrongOn: 36, wrongOff: 10,
}

// the drift charge ladder: hold 50 ticks for the blue spark and a small
// turbo, 105 for violet, 165 for the gold comet. Releasing early banks the
// highest tier reached — a half-held drift is a half boost, never nothing.
export const TIERS = [
    { t: 50, dur: 42, over: 1.6 },
    { t: 105, dur: 66, over: 2.6 },
    { t: 165, dur: 90, over: 3.6 },
]

// #1690 MK-style LINK combo: releasing a PAID drift while your boost is still
// LIVE links it. The chain runs x1..x3 and every link
//  - EXTENDS the boost: dur = max(remaining, newBase) + ext*newBase*n,
//  - LIFTS the cap: +overAdd of extra top-speed per link on top of the
//    tier's own over,
//  - SEEDS carry: a drift STARTED while boosting begins at carry * the last
//    banked tier's charge, so blue-violet-gold is drivable through one corner
//    sequence instead of three races.
// The chain breaks honestly: it resets when the boost drains, on a spin, and
// when a no-pay dump lands during a live boost (the remaining boost burns,
// the chain does not). Pure + rng-free so cometcheck can gate the law itself.
export const LINK = { ext: 0.34, max: 3, carry: 0.5, overAdd: 0.55 }

// #1696 the sand REMEMBERS THE RACE: live terrain deformation. Every kart with
// its centre on sand leaves gouges where the rear tyres run (not the centre —
// the body hovers), a heaped lip beside each rut, and radial craters where it
// lands a spin or a cliff bump. Deformation lives on the ground BAKE (the
// Uint32 texture the Mode 7 renderer already samples per pixel); the physics
// machine never reads it back — grip, speed, ladder and outcome are the exact
// same race. rng-free + tick-driven, deterministic like MagicCarpet's crumble
// queue (#1695): same seed + same drive carves byte-identical sand, `stateHash`
// stays what it is, and a fresh race (makeGame) starts on smooth sand.
// Depth law (hottest pass wins, never adds): a cell's step is the MAXIMUM of
// everything that ever touched it — one roll leaves 1, one hot drift 2, a
// crater core 3, a shoveled lip -1. Repeated passes cannot churn the same
// texel deeper, so a slow roll never saturates the desert.
export const SAND = {
    roll: 1, hot: 2, crater: 3, ring: 1, lip: -1,
    // #1718 cliff chips: coal-dark decals painted ON the strata at a fast bump.
    // Fractional depths (>= crack) are decal range — the renderer blends them
    // toward coal instead of tinting, and the #1702 flow (d-1 per pulse) decays
    // a chip into a crack, a crack into a dents, and on to pristine. Integer
    // depths stay exactly the #1696 sand steps; the deepest-wins law is shared.
    chip: 4.5, crack: 3.5,
    chipV: 3.5, // above CFG.sandTop (3.4): sand alone can never carry an impact this fast — only a bump that arrives with asphalt/boost speed left scars the rock
    wheelBase: 14, trackW: 8, lipOff: 20, // world px: rear axle, half track, lip shelf
    craterR: 18, craterLipR: 30,
    minV: 1, // a crawling kart kicks nothing
    healT: 180, sweep: 30, // #1702: a cell ages one depth step every ~healT ticks
}

// #5776 (#5769 item 1): the ROAD remembers the drift ladder. RUBBER is the
// inverse channel of SAND: markCell rejects every road texel, markRubberCell
// accepts ONLY road texels — the two can never share a cell, judged at the
// texel's own centre against the global nearest line (the #1696 law by
// construction). What lays it is the SLIDE, not the roll: every kart runs on
// the road all lap, so rolling rubber would grey the whole course uniformly
// and destroy the signature — a held drift lays rubber one step deeper per
// ladder tier (runt 1, blue 2, violet 3, gold 4), a spin drags one scuff, and
// hottest-pass-wins (max, never adds) means a blue pass can never churn over
// a gold line's memory. Rubber does NOT heal (#1702's flow is the dune's
// law); a fresh game starts on smooth asphalt. Presentation-derived like
// SAND: rng-free, tick-driven, no physics number reads it back, and
// `stateHash` never mixes it — the seed pins keep their meaning.
export const RUBBER = {
    scuff: 1, // a spin on asphalt drags one body-width scuff
    k: 0.16, // renderer: mean darkening per depth step (rutTexel keeps the mean exact)
    minV: 1, // a crawling kart paints nothing
    wheelBase: 14, trackW: 8, // world px: the same rear-wheel contacts SAND uses
}

// #1702 in-race self-heal: dune sand flows. A 4-lap race must not still carry
// lap one's ruts at full strength, and a fresh line has to read brighter than
// the established racing line. Every SAND.sweep ticks, each cell whose LAST
// carve is older than SAND.healT loses one depth step (a lip goes straight
// back to pristine, a crater core takes three pulses) and re-arms — so the
// oldest pass always fades first. Age lives in a side Map: marks keep their
// plain depth values (depth law untouched), physics never reads either, and
// the fade rides the same markDelta queue the carve uses — zero renderer
// edits, rng-free, tick-driven, deterministic like #1695/#1696.
function healSweep(g) {
    if (!(g.marks instanceof Map) || !g.marks.size) return
    if (!(g.markAge instanceof Map)) g.markAge = new Map()
    if (!Array.isArray(g.markDelta)) g.markDelta = []
    for (const [key, d] of g.marks) {
        // a harness restore() may hand back JSON-poor state (#391): unknown
        // age counts as freshly carved, so restored sand never spurts
        const age = g.markAge.get(key)
        if (age !== undefined && g.tick - age < SAND.healT) continue
        const nd = d > 0 ? d - 1 : 0
        if (nd <= 0) { g.marks.delete(key); g.markAge.delete(key) }
        else { g.marks.set(key, nd); g.markAge.set(key, g.tick) }
        g.markDelta.push([key, nd])
    }
}

function markCell(g, wx, wy, d) {
    const tx = Math.round(wx * TEX_S); const ty = Math.round(wy * TEX_S)
    if (tx < 0 || ty < 0 || tx >= TEX || ty >= TEX) return
    // asphalt never churns — a wheel that is still on the road while the
    // centre sits in the sand cuts nothing (the ruts stop at the edge line).
    // Judged at the TEXEL'S OWN centre with the global nearest centreline:
    // the same rule an auditor (cometcheck) applies, so the law holds by
    // construction — no half-cell boundary flips at the pinch legs.
    const wx0 = (tx + 0.5) / TEX_S; const wy0 = (ty + 0.5) / TEX_S
    if (surfaceAt(wx0, wy0, -1).surf === 'road') return
    const key = ty * TEX + tx
    // a harness restore() may hand back a JSON-poor plain object (#391) —
    // adopt a fresh Map rather than die on a missing .get
    if (!(g.marks instanceof Map)) g.marks = new Map()
    if (!Array.isArray(g.markDelta)) g.markDelta = []
    const prev = g.marks.get(key)
    // #1702: any wheel touch re-arms the flow clock — even at unchanged
    // depth. A cell driven every lap stays dark while the racing line lives;
    // a single fresh line fades. (No delta pushed when depth is unchanged.)
    if (!(g.markAge instanceof Map)) g.markAge = new Map()
    g.markAge.set(key, g.tick)
    // hottest pass wins for darkening, deepest lip wins for lightening
    const best = d > 0 ? Math.max(prev ?? 0, d) : Math.min(prev ?? 0, d)
    if (best === prev) return
    g.marks.set(key, best)
    g.markDelta.push([key, best])
}

// the two rear-wheel contacts + shoveled lips, at the kart's CURRENT pose
function carveWheels(g, k, hot) {
    const ca = Math.cos(k.a); const sa = Math.sin(k.a)
    const bx = k.x - ca * SAND.wheelBase; const by = k.y - sa * SAND.wheelBase
    const px = -sa; const py = ca
    const d = hot ? SAND.hot : SAND.roll
    for (const s of [-1, 1]) {
        markCell(g, bx + px * s * SAND.trackW, by + py * s * SAND.trackW, d)
        markCell(g, bx + px * s * SAND.lipOff, by + py * s * SAND.lipOff, SAND.lip)
    }
}

// #5776: the road-only twin of markCell — the sand guard's exact inverse.
// A JSON-poor restore (#391) adopts a fresh Map rather than die on a missing
// .get, like the sand channel. Exported so cometcheck can gate the hottest-
// pass-wins law at the unit level (the same pose twice is the only way to
// guarantee the re-pass lands on the same texel).
export function markRubberCell(g, wx, wy, d) {
    const tx = Math.round(wx * TEX_S); const ty = Math.round(wy * TEX_S)
    if (tx < 0 || ty < 0 || tx >= TEX || ty >= TEX) return
    // rubber never churns the sand: a texel takes rubber only if its OWN
    // centre sits on the road (the kerb and the apron stay clean).
    const wx0 = (tx + 0.5) / TEX_S; const wy0 = (ty + 0.5) / TEX_S
    if (surfaceAt(wx0, wy0, -1).surf !== 'road') return
    const key = ty * TEX + tx
    if (!(g.rubber instanceof Map)) g.rubber = new Map()
    if (!Array.isArray(g.rubberDelta)) g.rubberDelta = []
    const prev = g.rubber.get(key)
    // hottest pass wins — rubber only ever darkens, never lightens
    const best = Math.max(prev ?? 0, d)
    if (best === prev) return
    g.rubber.set(key, best)
    g.rubberDelta.push([key, best])
}

// the two rear-wheel contacts of a held drift, at the kart's CURRENT pose —
// one depth step deeper per ladder tier (runt 1, blue 2, violet 3, gold 4)
function carveRubber(g, k) {
    const ca = Math.cos(k.a); const sa = Math.sin(k.a)
    const bx = k.x - ca * RUBBER.wheelBase; const by = k.y - sa * RUBBER.wheelBase
    const px = -sa; const py = ca
    const d = Math.max(1, tierFor(k.charge) + 2)
    for (const s of [-1, 1]) {
        markRubberCell(g, bx + px * s * RUBBER.trackW, by + py * s * RUBBER.trackW, d)
    }
}

// radial scar: core, 8-cell ring, 8-cell lip at the crater's foot
function craterAt(g, k) {
    markCell(g, k.x, k.y, SAND.crater)
    for (let i = 0; i < 8; i++) {
        const ang = k.a + (i * Math.PI) / 4
        const c = Math.cos(ang); const s = Math.sin(ang)
        markCell(g, k.x + c * SAND.craterR, k.y + s * SAND.craterR, SAND.ring)
        markCell(g, k.x + c * SAND.craterLipR, k.y + s * SAND.craterLipR, SAND.lip)
    }
}

// #1718 cliff chips: a bump AT SPEED scars the rock face too — a coal-dark
// chip decal at the contact plus short crack dashes radiating into the strata
// along the wall normal, all stamped into the same texel queue the sand carve
// uses (the renderer blends the decal depth range toward coal instead of
// tinting). rng-free: the jitter hashes the contact pose + tick, so the same
// seed and drive scar byte-identical rock. Only a FRESH, fast impact chips:
// wpress===1 means the kart just arrived at the cliff (a pinned grind climbs
// to speed along the face but never scars it), and SAND.chipV carries the
// speed law. Slow scuffs leave the sand dent alone — the strata stay pristine.
// #2388 scatters the debris INWARD (negative outward): the strata now stand
// as geometry at the rim loop, so chips that fell into the rock would stand
// behind the wall and never be seen — knocked loose, they pile at the foot
// on the sand the wall shades, which is where debris actually lands anyway.
function chipAt(g, k, nx, ny) {
    if (k.wpress !== 1 || k.v < SAND.chipV) return
    markCell(g, k.x - nx * 3, k.y - ny * 3, SAND.chip)
    let h = (Math.floor(k.x * 13) ^ Math.floor(k.y * 7) ^ (g.tick * 29)) >>> 0
    const tx0 = -ny; const ty0 = nx // wall tangent for the dash scatter
    for (let i = 0; i < 4; i++) {
        h = (Math.imul(h, 1103515245) + 12345) >>> 0
        const out = -(5 + i * 3 + (h >>> 27)) // inward px at the wall foot (−5..−21)
        h >>>= 3
        const tan = ((h >>> 24) % 13) - 6 // tangential px
        markCell(g, k.x + nx * out + tx0 * tan, k.y + ny * out + ty0 * tan, SAND.crack)
    }
}

// #2395 item 6: a GRIND is not one impact. A kart pinned to the cliff at
// racing speed sheds stone the whole time it's on the rock, so grit must
// PILE at the wall foot between the bounces — the chip law above fires once
// per fresh contact, then the grind was silent and the debris looked freshly
// scattered every hit. While wpress climbs (pinned contact ticks) above the
// grit speed, two crack-depth cells drop at the foot every GRIT.every ticks,
// hash-jittered along the face. GRIT.v sits just above SAND.chipV: the same
// "only asphalt/boost speed touches the rock" law — a sand-speed crawl
// (plain-throttle hovers 3.19..3.40) throws nothing, so the #1718 slow-bump
// law stays pristine. rng-free (pose + tick hash), banked replays stay
// byte-identical; the #1702 flow heals the pile like every other decal.
export const GRIT = { v: 3.6, every: 4 }
function grindGrit(g, k, nx, ny) {
    if ((k.wpress || 0) < 2 || k.v < GRIT.v || g.tick % GRIT.every !== 0) return
    let h = (Math.floor(k.x * 13) ^ Math.floor(k.y * 7) ^ (g.tick * 37)) >>> 0
    const tx0 = -ny; const ty0 = nx
    for (let i = 0; i < 2; i++) {
        h = (Math.imul(h, 1103515245) + 12345) >>> 0
        const out = -(4 + (h % 9)) // inward px at the wall foot (−4..−12)
        h >>>= 5
        const tan = (h % 15) - 7 // tangential px
        markCell(g, k.x + nx * out + tx0 * tan, k.y + ny * out + ty0 * tan, SAND.crack)
    }
}

// #1687 deliberate drift-economy for the field (used by brain(), rivals only):
// a skill-scaled tier target — the front markers chase gold, the back markers
// bank blue early — a hard hold cap (steer authority bottoms at
// CFG.driftDecayT; the slack past it lets a front runner finish a gold while
// still on-road, then it banks), and a corner-chain horizon that keeps a
// hungry drift alive across a short straight link instead of paying a runt
// tier onto it. kBend is the bend threshold shared with the start rule.
// Pure + rng-free so cometcheck can gate the plan itself, not just outcomes.
export const DRIFT_PLAN = {
    chain: 2.4,
    hold: 170,
    kBend: 1 / 2200,
    // #5789 exit discipline: the !hungry branch of the drift ladder banks
    // onto the exit straight — the next exitWin track points all straighter
    // than kBend — instead of holding through the brake window's next bend.
    // On wide-straight tracks (gulch) the brake window already empties on the
    // exit and this changes little; on bend-dense drylake the corners chain
    // corner-to-corner (17 straight runs, median 19 pts, p10 1), so `bend`
    // never empties there and an over-charged drift over-held past its tier,
    // off the ladder. The hungry branch keeps the chain horizon: a climb is
    // never cut. Pure + rng-free, like the rest of the plan.
    exitWin: 11,
    // #5758 chain ambition: the skill floor of a rival that HUNTS the LINK
    // chain while its boost is live (BLAZE 0.86, DUSTY 0.845 — the front
    // markers), and the tier cap such a rival aims for mid-window: violet —
    // the highest tier a re-seat can actually pay inside one boost life
    // (gold needs ~112 charge-ticks; a violet link lives ~88–111). The
    // charge below TIERS[0].t is never dumped: the rival bridges it to the
    // next corner with the #517 tap-tap and pays there instead (brain()'s
    // never-dump clause). Gold stays the not-chaining corner ambition, so
    // the #1687 gold gradient rides the back markers and the open-window
    // front alike.
    chainSkill: 0.84,
    chainTarget: 1,
    skillIdx: (skill) => (skill >= 0.84 ? 2 : skill >= 0.81 ? 1 : 0),
    // #1690 corner-reactive ambition: the brake-horizon curvature decides what
    // is drivable HERE — a bend (r < 2600) feeds one tier ABOVE the kart's
    // skill base, a braking corner (r < 1500) feeds the full raise; a
    // sweeper/straight pays the base. Skill sets the ceiling, the corner
    // decides how much of it is reachable in THIS sequence (back markers
    // still never chase gold — the #1687 gradient law rides that).
    reachIdx: (kAhead) => (kAhead > 1 / 1500 ? 2 : kAhead > 1 / 2600 ? 1 : 0),
    targetIdx: (skill, kAhead) => Math.min(2, DRIFT_PLAN.skillIdx(skill) + (DRIFT_PLAN.reachIdx(kAhead) >= 1 ? 1 : 0)),
    // #5769 item 3: the gradient INSIDE the raise. targetIdx caps the TIER
    // (the #1687 skill law and the #5758 chain cap ride it, untouched);
    // chargeTarget spends the raise on the CLIMB from the skill base to that
    // tier: a sweeper (reachIdx 1) buys half the climb — the economy's own
    // words, "a half-held drift is a half boost, never nothing" — a hairpin
    // (reachIdx 2) buys the full climb, a flat horizon pays the base. The
    // corner's severity now scales how much ambition the raise carries, so a
    // rival no longer either steps up or doesn't: it steps up as far as the
    // brake horizon earns. capIdx is the tier ceiling in charge space (the
    // brain passes its tIdx, chaining-capped); the law never exceeds it.
    reachFrac: (kAhead) => (DRIFT_PLAN.reachIdx(kAhead) >= 2 ? 1 : 0.5),
    chargeTarget: (skill, kAhead, capIdx) => {
        const base = DRIFT_PLAN.target(skill)
        const cap = TIERS[capIdx].t
        if (DRIFT_PLAN.reachIdx(kAhead) === 0) return Math.min(base, cap)
        const top = TIERS[DRIFT_PLAN.targetIdx(skill, kAhead)].t
        return Math.min(base + (top - base) * DRIFT_PLAN.reachFrac(kAhead), cap)
    },
    target: (skill) => TIERS[DRIFT_PLAN.skillIdx(skill)].t,
}

// #440 item 5: a rival's gold release is a distant sweep, not the player's.
// Pure so cometcheck can gate it: quieter than the player's own boost at the
// same tier, fades linearly with distance, silent past `mute`.
export const RIVAL_BOOST = { near: 140, mute: 700, maxVol: 0.07 }
export function rivalBoostFx(dist, tier) {
    const prox = Math.max(0, 1 - dist / RIVAL_BOOST.mute)
    return {
        vol: RIVAL_BOOST.maxVol * (0.45 + tier * 0.275) * prox,
        lo: 240 + tier * 150,
        hi: 900 + tier * 240,
        dur: 0.3 + tier * 0.12,
        far: dist > RIVAL_BOOST.near,
    }
}

// #8572: the field's other voices ride the same law. A rival's bump, link and
// lap are the player's own sounds attenuated by the same proximity curve —
// capped at maxVol (the field never stacks into a wall of noise), linear
// fade to silence at `mute`, `far` past `near` for the triangle timbre.
// Pure so cometdrifthdcheck can gate it.
export function rivalVoiceFx(dist, vol) {
    const prox = Math.max(0, 1 - dist / RIVAL_BOOST.mute)
    return { vol: Math.min(vol, RIVAL_BOOST.maxVol) * prox, far: dist > RIVAL_BOOST.near }
}

// the Gulch's seven-car field — original drivers, skill in top-speed units.
export const RIVALS = [
    { name: 'BLAZE', color: 'blaze', skill: 0.86 },
    { name: 'DUSTY', color: 'dusty', skill: 0.845 },
    { name: 'NOVA', color: 'nova', skill: 0.83 },
    { name: 'REX', color: 'rex', skill: 0.815 },
    { name: 'ZEPPA', color: 'zeppa', skill: 0.8 },
    { name: 'GRIZZ', color: 'grizz', skill: 0.785 },
]
export const PLAYER = { name: 'COMET', color: 'comet', isPlayer: true }

const T = TRACK
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }

// mulberry32 as a stateless step over a number — the seed rides INSIDE the
// state object, so snapshots stay JSON and two runs of one seed are equal
// by construction.
function rngStep(s) {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return [s, (((t ^ (t >>> 14)) >>> 0) / 4294967296)]
}
const rnd = (g) => { const [s, v] = rngStep(g.rngState); g.rngState = s; return v }

function mkKart(def, row) {
    const back = 60 + row * 92
    const i = Math.round((T.N - back / (T.len / T.N))) % T.N
    const p = T.pts[(i + T.N) % T.N]
    const side = row % 2 ? 1 : -1
    const lat = side * 54    // #782: two-wide grid now fits the widened asphalt
    return {
        ...def, row,
        x: p.x + Math.cos(p.a + Math.PI / 2) * lat,
        y: p.y + Math.sin(p.a + Math.PI / 2) * lat,
        a: p.a, v: 0, idx: i, hint: i, sUnwrap: p.s, odo: p.s,
        boostT: 0, boostTier: -1, spinT: 0, driftT: 0, charge: -1, steerVis: 0, driftG: 0,
        link: 0, linkCarry: 0,
        grade: 0, braking: 0, lat: 0, bank: 0,
        cp: 0, lap: 0, lapStart: 0, lapTimes: [], place: row + 1,
        finished: false, finishT: 0,
        offroad: false, bumpCd: 0, anim: 0, goT: 0,
        mist: 0, mistWide: false, wpress: 0,
        tapD: 0, tapT: 0, // #1857: digital-steer hold length for the tap notch
        wrongT: 0, wrongWay: false, // #10102: the wrong-way law's counters (presentation state — stateHash never mixes them)
    }
}

export function makeGame(seed = 0) {
    const g = {
        tick: 0, phase: 'count', count: CFG.count, seed: seed >>> 0, raceStart: 0,
        course: COURSE.id,
        rngState: (seed >>> 0) | 1,
        // the player starts LAST (row 6): the whole race is the overtake
        karts: [mkKart(PLAYER, 6), ...RIVALS.map((d, i) => mkKart(d, i))],
        events: [], end: null,
        zigHint: 0, zigHintT: 0,
        stuckHint: 0, stuckHintT: 0,
        rescueCd: 0,
        // #1696 sand deformation: baked-texel steps (-1 lip … 3 crater core)
        // + the cells that changed this tick. Presentation-derived state only:
        // no physics number reads it, and stateHash never mixes it.
        marks: new Map(), markDelta: [], markAge: new Map(),
        // #5776 rubber: the road-only twin (held drifts + spin scuffs). It
        // never heals and never shares a texel with `marks`.
        rubber: new Map(), rubberDelta: [],
    }
    for (const k of g.karts) k.goT = Math.floor(rnd(g) * 7)
    return g
}

function progress(k) {
    return k.lap * T.len + (k.finished ? T.len : T.pts[k.idx].s)
}

// #8087: rank on the monotonic odometer (k.odo), never the wrapped
// nearest-point s. The old metric read T.pts[k.idx].s + lap*len: the grid
// sits just BEHIND the start/finish seam, so a rival crossed the line
// seconds in — no lap banked yet (gates empty) — s snapped to ~0 and the
// plate crowned the idle grid kart 1st. odo only grows, so the field is
// ranked by ground really covered from tick one (row breaks exact ties).
// One ordering law for the whole sim: rank() seats the POS plate, gapsOf()
// (#10102) reads place±1 off the SAME order — the two can never disagree.
const rankScore = (k) => (k.finished ? 1e12 - k.finishT : k.odo)
function rankOrder(g) {
    return [...g.karts].sort((a, b) => (rankScore(b) - rankScore(a)) || (a.row - b.row))
}

function rank(g) {
    const order = rankOrder(g)
    order.forEach((k, i) => { k.place = i + 1 })
}

// #10102 gap 2: one kart length in sim units, for the HD gap readout.
// Derived from scene.js's BUGGY_FOOT.l / S (3.44 m x 0.48 x 60 ~= 99);
// the sim cannot import the HD scene (dependency runs the other way), so
// the check cross-pins the two numbers instead of trusting the comment.
export const KART_LEN = 99

export function gapsOf(g, P) {
    // Live gap to the kart ahead and behind P, in kart lengths — place±1 on
    // the POS plate's own ranking. LENGTHS, not seconds: d-odo/KART_LEN is
    // speed-stable (a stalled pair would diverge without bound in seconds),
    // and the unit reads off the car the player is sitting in. null on the
    // side with no kart (P leads or trails the field).
    // #11406 (scout round 20): a FINISHED kart freezes its odo at the line, so
    // the place±1 delta to one is a number that climbs forever and reads as
    // nonsense to a last-place player (the scout's run: AHEAD 598L with the
    // field already home). The flag names that state on the side; the delta
    // stays the true odo figure and the plate law is untouched — the same
    // adjacent kart, the same order.
    const order = rankOrder(g)
    const i = order.indexOf(P)
    if (i < 0) return null
    const up = i > 0 ? order[i - 1] : null
    const dn = i < order.length - 1 ? order[i + 1] : null
    return {
        ahead: up ? (up.odo - P.odo) / KART_LEN : null,
        behind: dn ? (P.odo - dn.odo) / KART_LEN : null,
        aheadDone: !!up && up.finished,
        behindDone: !!dn && dn.finished,
    }
}

// #9866: exported so a deterministic harness can fire the sim's OWN spin on
// a seated kart (spinT + the spin event on the sim's channel) — the run-off
// frame repro rides the real path, not forceSpin's silent spinT.
export function spin(k, g, why, by) {
    if (k.spinT > 0 || k.finished) return
        k.spinT = CFG.spinT
    k.boostT = 0; k.boostTier = -1; k.driftT = 0; k.charge = -1; k.driftG = 0
    k.link = 0; k.linkCarry = 0
    if (k.offroad) craterAt(g, k)
    g.events.push({ e: 'spin', who: k.name, why, by })
}

function tierFor(charge) {
    let t = -1
    for (let i = 0; i < TIERS.length; i++) if (charge >= TIERS[i].t) t = i
    return t
}

// One kart, one tick. Player and CPU run THIS function; only the input
// source differs. The drift is the machine's heartbeat: charge while held,
// pay the ladder on release.
function drive(g, k, inp) {
    if (k.finished) {
        k.v *= 0.97
        k.braking = 0
        k.x += Math.cos(k.a) * k.v; k.y += Math.sin(k.a) * k.v
        return
    }
    if (k.spinT > 0) {
        k.spinT--
        k.braking = 0
        k.a += 0.34
        k.v *= 0.975
    } else {
        const surf = surfaceAt(k.x, k.y, k.hint)
        k.hint = surf.i; k.idx = surf.i
        k.offroad = surf.surf !== 'road'
        k.surf = surf.surf
        if (surf.surf !== 'wall') k.wpress = 0
        const top = surf.surf === 'sand' ? CFG.sandTop : surf.surf === 'kerb' ? CFG.kerbTop : CFG.top
        const boost = k.boostT > 0
        // #1690: a chained boost rides overAdd u per link above the tier cap
        const cap = top + (boost ? TIERS[k.boostTier].over + k.link * LINK.overAdd : 0)
        if (boost) { k.boostT--; if (k.v < cap) k.v += CFG.boostAcc; if (k.boostT === 0) { k.boostTier = -1; k.link = 0; k.linkCarry = 0 } }
        const rawDir = (inp.l ? -1 : 0) + (inp.r ? 1 : 0)
        let steer = rawDir
        if (typeof inp.steer === 'number') {
            // #431 analog stick / harness pin: shaped upstream — never notched.
            steer = inp.steer
            k.tapD = 0; k.tapT = 0
        } else if (k.isPlayer) {
            // #1857 keyboard tap notch (see CFG.tapTicks): a tap held ≤ tapTicks
            // deflects at tapLevel; a sustained hold reaches full ±1 from the
            // next tick, so the zigzag ladder technique (#517) is unchanged —
            // only the twitch of short line-correction flicks gets softer.
            if (rawDir !== 0 && rawDir === k.tapD) k.tapT++
            else if (rawDir !== 0) { k.tapD = rawDir; k.tapT = 1 }
            else { k.tapD = 0; k.tapT = 0 }
            if (rawDir !== 0 && k.tapT <= CFG.tapTicks) steer = rawDir * CFG.tapLevel
        }
        const thr = typeof inp.thr === 'number' ? inp.thr : (inp.u ? 1 : 0)
        const brk = typeof inp.brk === 'number' ? inp.brk : (inp.d ? 1 : 0)
        k.braking = brk > 0 ? 1 : 0
        if (thr > 0 && k.v < (boost ? cap : top)) k.v += CFG.acc * thr
        else if (thr <= 0 && k.v > top && !boost) k.v -= CFG.coast * 6
        if (brk > 0) k.v -= CFG.brake * brk
        if (thr <= 0 && brk <= 0 && k.v <= top && !boost) k.v -= CFG.coast
        if (surf.surf === 'sand' && k.v > top) k.v -= 0.22
        if (k.v > cap) k.v -= 0.2
        // #518: gravity along the slope. The kart feels the grade of the road
        // under it, weighted by how squarely it follows the centerline (a kart
        // side-slipping down the banking feels only part of it). Uphill costs,
        // downhill pays — the hill changes the lap, not the line.
        const gp = T.pts[surf.i]
        k.grade = gp.grade * Math.cos(k.a - gp.a)
        k.h = gp.h
        k.v -= CFG.slopeK * k.grade
        // #530: the bank — road only (kerb and sand run flat). Exposed on the
        // kart (k.bank + k.lat) so the HD mesh can ride the rolled surface;
        // the roll's grip bonus scales the steer authority below.
        k.bank = surf.surf === 'road' ? gp.bank : 0
        k.lat = surf.lat
        const bankA = 1 + CFG.bankGrip * Math.abs(k.bank)
        // slipstream: a kart in the narrow window dead ahead leaves a vacuum
        // the chaser rides — pack racing closes on straights and overtakes
        // happen in the open. Pure position math, no dice: deterministic for
        // every seed, and the same law applies to the leader chasing traffic.
        for (const o of g.karts) {
            if (o === k || o.spinT > 0) continue
            const dx = o.x - k.x; const dy = o.y - k.y
            const f = dx * Math.cos(k.a) + dy * Math.sin(k.a)
            const l = dx * -Math.sin(k.a) + dy * Math.cos(k.a)
            if (f > 55 && f < 190 && Math.abs(l) < 46) { k.v += 0.02; break }
        }
        k.steerVis = steer
        const grip = Math.min(1, k.v / CFG.gripV)
        const dr = inp.drift && k.v > 4.5 && (Math.abs(steer) > 0 || k.driftG > 0)
        if (dr) {
            k.driftG = Math.abs(steer) > 0 ? CFG.driftGrace : k.driftG - 1
            k.driftT++
            const prevTier = tierFor(k.charge)
            // #478: charge accrues where the road bends — see CFG.driftBendK.
            const bendW = Math.min(1, Math.abs(T.pts[surf.i].k) / CFG.driftBendK)
            // #1690: a drift started while a boost is live inherits the chain's
            // carry — the next tier is reachable inside this corner sequence.
            k.charge = k.charge < 0 ? bendW + (k.boostT > 0 ? k.linkCarry : 0) : k.charge + bendW
            const tierNow = tierFor(k.charge)
            if (tierNow > prevTier) g.events.push({ e: 'tier', who: k.name, tier: tierNow })
            // #440: drift steer authority decays with how long the drift has
            // been held and the yaw rate is capped, so a held drift carves a
            // fixed radius instead of winding up into a spin on the straights.
            const auth = Math.max(CFG.driftAuthFloor, 1 - k.driftT / CFG.driftDecayT)
            let yaw = steer * CFG.steer * grip * CFG.driftMul * auth * bankA
            yaw = Math.max(-CFG.driftYawCap, Math.min(CFG.driftYawCap, yaw))
            k.a += yaw
            k.x += Math.cos(k.a + steer * Math.PI * 0.35) * k.v * CFG.slide
            k.y += Math.sin(k.a + steer * Math.PI * 0.35) * k.v * CFG.slide
        } else {
            if (k.driftT > 0 && k.charge >= 0) {
                const t = tierFor(k.charge)
                if (t >= 0) {
                    // the Comet engine breathes deeper than the field's kits
                    const base = Math.round(TIERS[t].dur * (k.isPlayer ? 1.45 : 1))
                    if (k.boostT > 0) {
                        // #1690: re-seat while a boost is live — LINK. The chain
                        // extends the boost by ext*base per link and keeps the
                        // higher tier as its cap.
                        k.link = Math.min(k.link + 1, LINK.max)
                        k.boostT = Math.max(base, k.boostT) + Math.round(base * LINK.ext * k.link)
                        k.boostTier = Math.max(k.boostTier, t)
                        g.events.push({ e: 'link', who: k.name, tier: t, n: k.link })
                    } else {
                        k.boostT = base; k.boostTier = t
                    }
                    k.linkCarry = TIERS[t].t * LINK.carry
                    g.events.push({ e: 'boost', who: k.name, tier: t })
                } else if (k.boostT > 0) {
                    // #1690: a no-pay dump during a live boost breaks the chain
                    // (the remaining boost burns untouched — no ext, no carry)
                    k.link = 0; k.linkCarry = 0
                }
            }
            // #517 (Jon's call: teach the zig-zag): a keyboard drift held one
            // way carves tighter than any corner and walks off the asphalt,
            // dumping the charge before tier 1 — the tap-tap steer that keeps
            // a drift alive through the 9-tick grace is invisible to new
            // players. Surface it once per race, at the first off-road dump
            // that pays nothing.
            if (k.isPlayer && !g.zigHint && k.driftT > 0 && k.offroad && k.charge < TIERS[0].t) {
                g.zigHint = 1
                g.zigHintT = 240
                g.events.push({ e: 'zigHint', who: k.name })
            }
            k.driftT = 0; k.charge = -1; k.driftG = 0
            k.a += steer * CFG.steer * grip * bankA
        }
        if (surf.surf === 'wall') {
            // clamp EVERY tick: a one-shot clamp lets speed sneak past the
            // cliff between cooldowns. #1498: the wall is the per-side escape
            // law (track.js wallLatAt) — the same 220-300px run-off the
            // renderers draw, with the #542 evolute cap on the inside of
            // bends kept inside it, so a clamped kart stays on a real circle
            // it can slide along and escape.
            const p = T.pts[surf.i]
            const side = Math.sign(surf.lat)
            const lim = wallLatAt(surf.i, side) - Math.min(24, (k.wpress || 0) * 0.8)
            k.x = p.x + Math.cos(p.a + Math.PI / 2) * side * lim
            k.y = p.y + Math.sin(p.a + Math.PI / 2) * side * lim
            k.wpress = (k.wpress || 0) + 1
            // #542: banked slide — a nose-in kart ground against the cliff
            // forever (the clamp held position while the steering oscillated).
            // Drag the heading toward the wall tangent so speed carries it
            // along the face until the track curves back and it escapes.
            let daT = p.a - k.a
            while (daT > Math.PI) daT -= Math.PI * 2
            while (daT < -Math.PI) daT += Math.PI * 2
            k.a += daT * 0.12
            const nx = Math.cos(p.a + Math.PI / 2) * side
            const ny = Math.sin(p.a + Math.PI / 2) * side
            grindGrit(g, k, nx, ny)
            if (k.bumpCd === 0) {
                // #1718: chip the rock at the raw impact speed, before the
                // bump damping — the cliff feels the hit the kart arrived with.
                chipAt(g, k, nx, ny)
                k.v *= CFG.bumpV
                k.bumpCd = CFG.bumpCd
                craterAt(g, k)
                g.events.push({ e: 'bump', who: k.name })
            }
        }
        // #8751: the stall teaches itself — the zigHint law (#517/#7927) covers
        // the off-road drift dump; a kart pinned off-road at walking speed with
        // the throttle held gets silence and a frozen speedo. Once per race,
        // stuckTicks of that state fires the lesson: event + countdown; the
        // renderers draw the sky band with the zig band's blink law.
        // #11164: the hysteresis band + the rescue (see CFG above).
        const stallIn = k.isPlayer && k.offroad && thr > 0 && k.spinT === 0 && k.v < CFG.stuckVIn
        const stallOut = !k.offroad || thr <= 0 || k.spinT > 0 || k.v > CFG.stuckVOut
        if (stallIn && !stallOut) {
            k.stuckT = (k.stuckT || 0) + 1
            if (k.stuckT >= CFG.stuckTicks && !g.stuckHint) {
                g.stuckHint = 1
                g.stuckHintT = 240
                g.events.push({ e: 'stuckHint', who: k.name })
            }
            // #11164: the rescue — after the lesson's own moment, the same held
            // stall puts the kart back on the road. Once per cooldown; the band
            // clock clears with it (the lesson's job is done).
            k.rescueT = (k.rescueT || 0) + 1
            if (k.rescueT >= CFG.rescueTicks && g.rescueCd <= 0) {
                let bi = 0, bd = Infinity
                for (let i = 0; i < T.N; i++) {
                    const p = T.pts[i]
                    const d = (p.x - k.x) * (p.x - k.x) + (p.y - k.y) * (p.y - k.y)
                    if (d < bd) { bd = d; bi = i }
                }
                const rp = T.pts[bi]
                k.x = rp.x; k.y = rp.y; k.a = rp.a; k.v = 0
                k.idx = bi; k.hint = bi; k.sUnwrap = rp.s; k.odo = rp.s
                k.stuckT = 0; k.rescueT = 0
                g.stuckHintT = 0
                g.rescueCd = CFG.rescueCd
                g.events.push({ e: 'sandRescue', who: k.name })
            }
        } else if (stallOut) {
            k.stuckT = 0
            k.rescueT = 0
            // #12337 scout round 29: the escape clears the band like the
            // rescue does. The lesson is advice for a stuck kart; one back
            // on the road above the crawl band no longer needs "BACKS OFF"
            // (a leg caught it blinking at 164 km/h on course). A throttle
            // lift or a spin off-road keeps the band: still stuck, still the
            // right advice.
            if (k.isPlayer && (!k.offroad || k.v > CFG.stuckVOut)) g.stuckHintT = 0
        }
    }
    if (k.bumpCd > 0) k.bumpCd--
    k.v = Math.max(0, k.v)
    k.x += Math.cos(k.a) * k.v
    k.y += Math.sin(k.a) * k.v
    k.x = Math.max(30, Math.min(TX - 30, k.x))
    k.y = Math.max(30, Math.min(TY - 30, k.y))
    // #10102: the wrong-way law — heading against the course tangent while
    // really moving. A spin (spinT) leaves the heading free; a player who
    // floors the throttle out of a spin runs the loop backwards with the lap
    // clock ticking and nothing on the HUD saying so. The counters ride the
    // kart (wrongT ticks, wrongWay the lit state) so both renderers read one
    // number; the lap law (checkpoints) is untouched — this only speaks.
    // Dual threshold with decay: wrongOn sustained backwards ticks light it,
    // forward ticks walk it down under wrongOff, so a hairpin flick across
    // 90° never strobes the band. The spin itself is silent (spinT gate) —
    // the donut is not a direction; the band answers for what comes after.
    const tang = T.pts[k.idx].a
    const backwards = Math.abs(wrap(k.a - tang)) > Math.PI / 2 && k.v > CFG.wrongV && k.spinT === 0
    if (backwards) k.wrongT = (k.wrongT || 0) + 1
    else if (k.wrongT > 0) k.wrongT--
    k.wrongWay = k.wrongWay ? k.wrongT > CFG.wrongOff : k.wrongT >= CFG.wrongOn
    // #1696: the sand remembers — tyres carve where they RUN, not where the
    // body points. A spinning body drags a single drag-mark; a steered slide
    // cuts twin ruts with heaped lips.
    if (k.v > SAND.minV && k.offroad && k.surf === 'sand') {
        if (k.spinT > 0) markCell(g, k.x, k.y, SAND.roll)
        else carveWheels(g, k, k.driftT > 0)
    } else if (k.v > RUBBER.minV && k.surf === 'road') {
        // #5776: the road remembers the drift ladder — a held slide lays
        // rubber one step deeper per tier, a spin drags one scuff. Rolling
        // tyres lay nothing (the whole field runs on the road all lap; roll
        // rubber would grey it uniformly and erase the signature).
        if (k.spinT > 0) markRubberCell(g, k.x, k.y, RUBBER.scuff)
        else if (k.driftT > 0) carveRubber(g, k)
    }
    k.anim++
}

function checkpoints(g, k, prevS) {
    if (k.finished || prevS === undefined) return
    const s = T.pts[k.idx].s
    // #542: unwrapped odometer. The two legs flanking start/finish sit close
    // together, so a nearest-point hop across the lap seam used to fake a
    // crossing (and re-fill the gates). Per-tick motion unwrapped to (-len/2,
    // len/2] makes the hop and its return cancel out: the odometer only
    // advances when the kart really drives forward. Gates fill only on sane
    // forward ticks; the lap banks when the odometer crosses the line.
    let ds = s - prevS
    const H = T.len * 0.5
    while (ds > H) ds -= T.len
    while (ds < -H) ds += T.len
    let unw = (k.sUnwrap === undefined ? prevS : k.sUnwrap) + ds
    if (Math.abs(unw - s) > H) unw = s
    k.sUnwrap = unw
    // #8087: the RANKING odometer. sUnwrap re-anchors to the wrapped s at the
    // seam (and progress() reads that wrapped s), so a rival crossing
    // start/finish — the grid sits just BEHIND the line, so this happens
    // seconds into the race, long before any lap banks — collapsed below an
    // idle kart and the POS plate crowned the stationary player 1st. odo only
    // ever grows, by the real per-tick stride (clamped so a teleport can't
    // fake ground), and never re-anchors: honest from tick one, lap after lap.
    k.odo += Math.max(0, Math.min(ds, 400))
    if (ds >= 0 && ds < 200) {
        for (let ci = 0; ci < CHECKPOINTS.length; ci++) {
            const c = CHECKPOINTS[ci]
            if (prevS < c && s >= c && (ci === 0 || k.cp & (1 << (ci - 1)))) k.cp |= 1 << ci
        }
    }
    const crossed = Math.floor(unw / T.len) > Math.floor((unw - ds) / T.len)
    if (crossed && k.cp === (1 << CHECKPOINTS.length) - 1) {
        k.lap++
        k.lapTimes.push(g.tick - k.lapStart)
        k.lapStart = g.tick
        k.cp = 0
        g.events.push({ e: 'lap', who: k.name, lap: k.lap, t: k.lapTimes[k.lapTimes.length - 1] })
        if (k.lap >= LAPS) {
            k.finished = true
            k.finishT = g.tick
            g.events.push({ e: 'finish', who: k.name, place: k.place, t: k.finishT })
        }
    }
}

// the shared driver brain: apex line, curvature brake, drift with release
// timing, traffic avoidance, and (for the rivals) the seeded mistakes and
// the defensive shuffle. Skill scales nerve and top speed.
function brain(g, k, skill, driftSmart) {
    const inp = { u: true, d: false, l: false, r: false, drift: false }
    if (g.phase !== 'race' || k.finished) { if (g.phase !== 'race') inp.u = false; return inp }
    if (g.tick - k.lapStart < k.goT) inp.u = false
    // #542: look-ahead and the brake window are DISTANCES — at 19.2 px per
    // unit of v, the px the old 7.4px-spaced machine scanned per tick of
    // speed. Counting samples instead would brake ~780px out on the grown
    // world and crawl the whole lap.
    const arcPx = T.len / T.N
    const look = Math.max(4, Math.round(k.v * 19.2 / arcPx))
    const t = T.pts[(k.idx + look) % T.N]
    // #542: the brake window opens AT the kart, not at the look point — with
    // the world grown x3, corners within the look distance (≈500px at boost
    // speed) were invisible to kmax and the boosted kart ran straight into
    // the wall they could no longer hold.
    const kmax = T.aheadK(k.idx, look + 8)
    const arc = look * (T.len / T.N)
    let lat = -Math.sign(t.k) * Math.min(52, Math.abs(t.k) * 3.6e4)
    lat = Math.max(-arc * 0.3, Math.min(arc * 0.3, lat))
    // traffic: a kart in the cone ahead nudges the line to the open side
    for (const o of g.karts) {
        if (o === k || o.finished) continue
        const dx = o.x - k.x; const dy = o.y - k.y
        const f = dx * Math.cos(k.a) + dy * Math.sin(k.a)
        const l = dx * -Math.sin(k.a) + dy * Math.cos(k.a)
        if (f > 20 && f < 340 && Math.abs(l) < 60) lat += (l > 0 ? -1 : 1) * 38
    }
    lat = Math.max(-58, Math.min(58, lat))
    // defend: a chaser within two lengths behind pulls the line to centre
    for (const o of g.karts) {
        if (o === k || o.finished) continue
        const gap = progress(k) - progress(o)
        if (gap > 60 && gap < 460) lat *= 0.6
    }
    // seeded mistakes: only the human rivals roll — the autopilot is the
    // certified line and never errs (the harness's win proof rides that).
    // #542: curvature thresholds are world-relative — radii grew x3, so a
    // corner the old machine flinched at is now a sweeper.
    if (!driftSmart && k.mist === 0 && k.spinT === 0 && kmax > 0.0008 && rnd(g) < 0.0016 + (1 - skill) * 0.004) {
        k.mist = 26
        k.mistWide = rnd(g) < 0.72
        if (!k.mistWide && skill < 0.93) { spin(k, g, 'overdriven', 'itself'); return inp }
    }
    if (k.mist > 0) {
        k.mist--
        if (k.mistWide) lat *= 1.9
        if (kmax > 0.0008) { inp.d = false; inp.u = true }
    }
    const tx = t.x + Math.cos(t.a + Math.PI / 2) * lat
    const ty = t.y + Math.sin(t.a + Math.PI / 2) * lat
    const want = Math.atan2(ty - k.y, tx - k.x)
    const da = wrap(want - k.a)
    if (da < -0.02) inp.l = true
    if (da > 0.02) inp.r = true
    const fear = skill * 0.05
    const vmax = Math.min(CFG.top * skill, fear / Math.max(kmax, 9e-4))
    if (k.v > vmax + 0.4) { inp.d = true; inp.u = false }
    // drift is driven by the CORNER, not the current misalignment: hold it
    // through the bend, and the straight after it pays the turbo. #542: the
    // horizon rides kmax like the pre-#542 machine (a corner anywhere in the
    // brake window keeps the charge alive between the short grown-world
    // kinks), threshold scaled x1/3 with the grown radii.
    const bend = kmax > 1 / (driftSmart ? 3300 : 2200)
    // #1687 deliberate drift-economy for the field (the certified decide()
    // line keeps its old hold-until-window rule). Before: any bend in the look
    // window held the drift and the release banked whatever the corner fed it —
    // golds happened, but only because the over-held drift walked the kart off
    // the asphalt (the sandbank field spun ~25× a race). Now a rival drives the
    // ladder like a player: start on a bend it can hold, chase its skill's tier
    // target across a corner-chain while the tyres are down and the drift is
    // still steerable, bank onto the exit straight when the target is met, and
    // re-seat at the next bend.
    if (driftSmart) {
        if (k.v > 5 && bend) inp.drift = true
    } else {
        const onRoad = !k.offroad && k.wpress === 0
        if (k.driftT === 0) {
            inp.drift = k.v > 5 && bend && onRoad
        } else {
            // #1690: the target reads the corner actually in the brake
            // window — hairpins invite gold, sweepers pay blue onto the exit.
            // #5758 chain ambition: while a boost is live, front-of-pack skill
            // hunts the LINK chain — the tier target caps at violet (the top
            // tier a re-seat can pay inside the boost life), and a charge too
            // small to bank yet is HELD on-road instead of dumped. The human
            // could already chain; the field never aimed.
            const chaining = k.boostT > 0 && skill >= DRIFT_PLAN.chainSkill
            const tIdx = chaining
                ? Math.min(DRIFT_PLAN.targetIdx(skill, kmax), DRIFT_PLAN.chainTarget)
                : DRIFT_PLAN.targetIdx(skill, kmax)
            // #5769 item 3: the ambition is a CHARGE target with the raise's
            // gradient inside it (sweeper half-climb, hairpin full climb),
            // capped by tIdx exactly as the flat TIERS[tIdx].t comparison was.
            const hungry = k.charge < DRIFT_PLAN.chargeTarget(skill, kmax, tIdx)
            const chain = T.aheadK(k.idx, Math.round((look + 8) * DRIFT_PLAN.chain)) > DRIFT_PLAN.kBend
            const exit = T.aheadK(k.idx, DRIFT_PLAN.exitWin) <= DRIFT_PLAN.kBend
            inp.drift = onRoad && k.driftT < DRIFT_PLAN.hold && (hungry ? chain : (bend && !exit))
            // #5758: never dump a small charge while chaining — hold the runt
            // drift across the straight to the next corner (the charge only
            // grows, it never resets). A drift with zero steering dies in the
            // 9-tick grace, so the bridge taps the steer the #517 way — the
            // zigzag a player uses to keep a drift alive down a straight. The
            // phase rides driftT so the field doesn't wiggle in unison.
            if (!inp.drift && chaining && onRoad && k.driftT < DRIFT_PLAN.hold && k.charge < TIERS[0].t) {
                inp.drift = true
                if (!inp.l && !inp.r) {
                    const tap = (k.driftT >> 2) & 1
                    inp.l = tap === 1
                    inp.r = tap === 0
                }
            }
        }
    }
    return inp
}

const cpuInput = (g, k) => brain(g, k, k.skill, false)
// the autopilot that drives the attract demo AND the harness win-proof:
// same brain, top skill, smarter drift release.
export function decide(g) {
    const inp = brain(g, g.karts[0], 1.0, true)
    // #1857: the certified line is not a twitching human — the tap notch is
    // for keyboard input only. Stamp the autopilot's digital intents as a
    // numeric steer so the attract demo and the harness win-proof ride the
    // exact pre-#1857 line (#1687 precedent: decide() keeps its own rule).
    inp.autopilot = true
    return inp
}

function kartBump(g) {
    for (let i = 0; i < g.karts.length; i++) {
        for (let j = i + 1; j < g.karts.length; j++) {
            const a = g.karts[i]; const b = g.karts[j]
            const dx = b.x - a.x; const dy = b.y - a.y
            const d = Math.hypot(dx, dy)
            if (d > 0 && d < CFG.kartR * 2) {
                const push = (CFG.kartR * 2 - d) / 2
                const nx = dx / d; const ny = dy / d
                a.x -= nx * push; a.y -= ny * push
                b.x += nx * push; b.y += ny * push
                const dv = Math.abs(a.v - b.v)
                if (a.v > b.v) a.v -= dv * 0.04; else b.v -= dv * 0.04
            }
        }
    }
}

export function step(g, inp) {
    g.tick++
    g.markDelta.length = 0
    if (g.rubberDelta) g.rubberDelta.length = 0 // #5776: drains on the same beat; a JSON-poor restore (#391) may lack it
    if (g.zigHintT > 0) g.zigHintT--
    if (g.stuckHintT > 0) g.stuckHintT--
    if (g.rescueCd > 0) g.rescueCd--
    if (g.end) return
    if (g.tick % SAND.sweep === 0) healSweep(g) // #1702: the sand flows during the race
    const P = g.karts[0]
    if (g.phase === 'count') {
        const prev = Math.ceil(g.count / 60)
        g.count--
        const now = Math.ceil(g.count / 60)
        if (now !== prev && now > 0) g.events.push({ e: 'count', n: now })
        if (g.count <= 0) {
            g.phase = 'race'
            g.events.push({ e: 'go' })
            // #11002: the race clock's anchor — the tick GO fired on, the same
            // tick every kart's lapStart re-arms to. A displayed total built
            // from raw g.tick counted the countdown the laps exclude.
            g.raceStart = g.tick
            for (const k of g.karts) k.lapStart = g.tick
        }
    }
    const locked = g.phase !== 'race'
    const pin = locked ? {} : inp || {}
    const pd = { u: !!pin.u, d: !!pin.d, l: !!pin.l, r: !!pin.r, drift: !!(pin.drift || pin.a || pin.b) }
    if (typeof pin.steer === 'number') pd.steer = pin.steer
    if (typeof pin.thr === 'number') pd.thr = pin.thr
    if (typeof pin.brk === 'number') pd.brk = pin.brk
    // #1857: autopilot intents (attract + harness win-proof) arrive digital;
    // pin them as numeric steer so the tap notch never bends the certified line.
    if (pin.autopilot && typeof pd.steer !== 'number') pd.steer = (pd.l ? -1 : 0) + (pd.r ? 1 : 0)
    drive(g, P, pd)
    for (let i = 1; i < g.karts.length; i++) drive(g, g.karts[i], cpuInput(g, g.karts[i]))
    for (const k of g.karts) {
        checkpoints(g, k, k.lastS)
        k.lastS = T.pts[k.idx].s
    }
    kartBump(g)
    rank(g)
    if (P.finished && !g.end) {
        g.end = P.place === 1 ? 'win' : 'lose'
        g.events.push({ e: 'end', place: P.place, t: P.finishT })
    }
    g.events.splice(0, Math.max(0, g.events.length - 300))
}

export function stateHash(g) {
    let h = 2166136261
    const mix = (n) => { h ^= Math.round(n * 100) & 0xffffffff; h = Math.imul(h, 16777619) }
    mix(g.tick); mix(g.phase === 'race' ? 1 : 0); mix(g.rngState)
    for (const k of g.karts) { mix(k.x); mix(k.y); mix(k.a); mix(k.v); mix(k.lap); mix(k.place); mix(k.boostT); mix(k.driftT) }
    mix(courseIndex(g.course) + 1)
    return (h >>> 0).toString(16)
}

// #11002: the race clock, in ticks — any displayed total goes through here.
// The LAP plate, SPLITS and BEST are all lapStart-relative, and lap 1's
// lapStart re-arms at GO, so the countdown belongs to none of them; a total
// read from raw g.tick (the old end-table TIME) counted it and could never
// sum to the splits printed under it. finishT stays raw for ranking — the
// gaps are differences, and the countdown cancels in every pair.
export const raceClock = (g, t) => Math.max(0, (t || 0) - (g.raceStart || 0))

export function fmtTime(ticks) {
    const s = ticks / 60
    const m = Math.floor(s / 60)
    const r = s - m * 60
    return `${m}:${r.toFixed(2).padStart(5, '0')}`
}
