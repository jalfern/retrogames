// sim.js — R-TYPE S4 "the second pilot" — the pure side-scroll engine.
// DOM-free: Node (rtypecheck) and the browser shell share THIS truth.
// Determinism law: every sim random derives from the seed (mulberry32
// riding IN gs); Math.random() may only feed juice in the shell.
//
// The spec (issue #2808, the original: Irem M-72 arcade 1987):
//  - side-scroll, right-only camera; the left edge grinds you flat
//  - one hit kills; three lives; respawn mercy-flicker; death reverts the arm
//  - armament: VULCAN stream — and the cabinet's default shot charges too
//    (#7372; #9087 gave the charge its price: the press answers with one
//    volley, the hold drinks IN SILENCE — the stream is suppressed while
//    the charge climbs — and the release looses the gold round) — + LASER
//    (hold-charge lance, pierces) + WAVE
//    CANNON (hold-charge crescent, pierces a lane); capsules cycle
//    VULCAN -> LASER -> WAVE -> VULCAN
//  - THE FORCE (S2): a blue force capsule seeds the S.E.E.D. pod — attach it
//    to the nose and it plugs enemy fire and crushes soft Bydo on contact;
//    B deploys it to the screen edge (still plugging), B again recalls it;
//    armour shrugs it off and the left wall grinds a parked pod
//  - BITS (S3): a green Bit Capsule chains a drone to the hull (newest at
//    the nose, the older shoved to tail/flanks); four bits swing into a
//    rotating SHIELD that wipes rounds, hunters and soft bodies — armour
//    still refuses it. A chained hull draws extra streams from every bit
//  - the dread doubles (S3): break Phase-1 and the convoy presses on —
//    LEG 2 ends at the PHASE-2 fortress, twin cores stacked, each venting on
//    its own clock; a lost core enrages the survivor; BOTH hearts stop before
//    STAGE CLEAR
//  - Bydo dread: sine larvae divers, armour hull-segments with leading
//    turrets, a missile pod loosing slow turning hunters, and the PHASE-1
//    bio-ship: camera locks, the maw-core only takes damage while it gapes
//  - the gate that walks (#2911): the fortress's wreck opens LEG 3, the
//    bridgehead — the run ends at the DOBKERATOPS, a four-legged tank that
//    stomps in, plants, and spits ricochet fireballs; flesh-armour takes
//    fire anywhere on slab or legs; only its fall ends the stage
//  - clear all three gates: STAGE CLEAR, score carries, the stage loops
//  - THE WING (S4): a second R-7 flies by default — CPU pilot out of the box,
//    a human seat via WASD+F+G (V drops out). Independent lives, arm, pod and
//    bits: one hit kills one hull, the partner keeps flying, GAME OVER only
//    when BOTH pools burn. Capsules go to seat one on a tie; Bydo guns take
//    the nearer hull, so the wing reads as bait when it crowds you.
//    gs.wing === null by default — every S1–S3 stream stays byte-identical.

export const W = 320
export const H = 224
export const FIELD_TOP = 26
export const FIELD_BOT = 214
export const SCROLL = 0.45
export const STAGE_END = 900 // camX where the Phase-1 hull locks the screen
// #2901 desperation phase: once the camera has held on a living Phase-1 core
// for this many ticks, the maw panics — its cycle runs at double tick-rate
// until the heart stops (the S3 enrage shape, `vent()`, applied to the dread).
export const HEAT_AT = 1000
export const STAGE_END2 = 520 // camX where the Phase-2 fortress locks (LEG 2)
export const CORE_Y = [92, 148]  // the twin cores' lanes on the Phase-2 face
// #2911 LEG 3 — the arcade's Stage 2: the convoy's last stretch ends at the
// gate that walks. STAGE_END3 is short on purpose: the dread IS the run.
export const STAGE_END3 = 340 // camX where the Dobkeratops locks the screen
export const STAGE_END4 = 800 // #9596 camX where the second road's own clear lands
// #8493 the fork at the leg-1 gate: the cabinet's disc hole. It opens the
// tick the Phase-1 heart stops and stays open through the death cascade —
// dive into it and the next leg runs as the hidden road; miss it and the
// straight road runs exactly as pinned (the portal is inert decor otherwise).
export const PORTAL = { r: 26, x: W - 36, y: 48 }
export const DOBK = {
    hp: 26,           // whole-hull armour pool — the tank has no vent, only flesh
    bodyTop: 46,      // slab the guns bite into (below it, the leg alley is flyable)
    bodyBot: 150,
    mouthY: 96,       // the maw rides high in the head, like the original
    firstVolley: 150, // ticks locked at station before the throat first gapes
    station: 188,     // screen-x of the hull face when it planters itself
    // Round 17 (#10195): the tail bites. The cabinet's Dobkeratops whips the
    // field with its tail — the strategy book's law: "move forward to avoid the
    // tail whip." The cycle runs on its own clock, beside the maw's: rear (the
    // chain cocks taut and high — the telegraph), crack (the slash to the
    // impact column), set (the draping recovery), rest (tick-arithmetic drift,
    // no rng, like the maw's shut). The spray rides the bullet grammar — every
    // vx negative, so the lane field reads it, bombs erase it, the Force plugs
    // it, the bits turn it. It flies LEFT only, so the pocket between the
    // impact column and the hull face is the whip's blind side: hover forward
    // and the tail cannot reach you — the guide's law made geometry.
    whipRear: 42,
    whipCrack: 20,
    whipSet: 26,
    whipRest: 280,    // + (tick * 13) % 90 of drift between cracks
    whipReachX: -40,  // impact column: a hand's width left of the hull face
    whipY: 150,       // impact height — mid-low field, below the maw's line
}
// Round 18 (#10225): the tenant in the throat. The cabinet's Dobkeratops does
// not fire from an empty maw — the strategy book's law: "move out of the way
// of the snake which fires out of its mouth." When the maw gapes, a serpent
// slides out of the throat: head first, body waving on the march clock, root
// pinned in the mouth. It is a BODY — the same grammar the hull slab and the
// crawler obey (contact kills, both seats) — and it is armour-flesh too: no
// vent, no pool of its own, the gate's 26-hits-of-appetite law untouched. The
// reach is authored so the ground left of the head stays safe (#10195's whip
// law, mirrored): hover back and the tenant cannot reach you. The mass beyond
// the gate has no tenant and never does — its mouth is a verb wheel, not a
// throat. No rng anywhere: the stretch is tick arithmetic on the maw's clock.
export const DOBK_SNAKE = {
    reach: 96,      // px the head rides left of the maw's lip at full stretch
    segs: 10,       // body plates behind the head (the root stays in the mouth) —
                    // ten over the reach: plates nearly touch, the chain reads as
                    // ONE serpent, not blocks adrift (the first pass floatered)
    headR: 5,       // contact radii — the head a touch heavier than the body
    segR: 4,
    peek: 0.3,      // stretch held during 'opening' — the head bares first (telegraph)
    outSpeed: 0.02, // stretch per tick while the maw gapes (70 ticks: full by 35)
    inSpeed: 0.05,  // retraction per tick — the throat swallows it home (20 of 30)
    wiggle: 8,      // px of sine the body waves through, head-heavy, root pinned
}

// Round 18: the tenant's geometry — ONE source of truth. The collision law and
// the draw layer both read this, so what kills is what is drawn. World coords,
// head first, root last. Empty when the throat is sealed, the wreck is
// falling, or the mass is beyond the gate (its mouth is no throat).
export function snakeParts(dk) {
    const ext = dk.snakeExt || 0
    if (ext <= 0.02 || dk.beyond || dk.dyingT > 0) return []
    const mx = dk.x + 6, my = DOBK.mouthY
    const parts = []
    for (let i = 0; i <= DOBK_SNAKE.segs; i++) {
        const t = i / DOBK_SNAKE.segs // 0 = head (furthest out), 1 = root (in the mouth)
        const px = mx - ext * DOBK_SNAKE.reach * (1 - t)
        // the wave travels head-to-root and dies at the pin: amplitude scales
        // with (1 - t), so the root never leaves the throat
        const py = my + Math.sin(dk.walkT * 0.09 - t * 2.6) * DOBK_SNAKE.wiggle * (1 - t) * ext
        parts.push({ x: px, y: py, r: i === 0 ? DOBK_SNAKE.headR : DOBK_SNAKE.segR })
    }
    return parts
}

// Round 18: does the tenant bite this point? The pilot hitbox is the same tiny
// core every body law in this file uses (±4/±3 around the centre).
function snakeBites(dk, x, y) {
    for (const p of snakeParts(dk)) {
        if (Math.abs(p.x - x) < p.r + 4 && Math.abs(p.y - y) < p.r + 3) return true
    }
    return false
}

// #11116 stage 1 of the eight-boss roster: THE CYST — the cave-wall fight,
// the hidden road's leg-2 gate. Four shafts in a rock face; a snake sorties
// from them in rotation; a blue eye waits between shafts two and three; the
// cabinet's clock pays a bonus if you run it out. Zero rng anywhere: the
// sortie order, the lid cycle, the orbit and the fire gaps are all tick
// arithmetic on the cyst's own clocks. Offsets are screen px from the face
// plane (cyst.x = camX + CYST.face at the lock); world coords come from
// cystParts — the one source of truth the collision law and the draw layer
// both read, Round 18's discipline.
export const CYST = {
    face: 224,               // screen x of the wall face at the lock (rock mass 224..320)
    shafts: [16, 40, 64, 88], // the four shaft openings, offsets from the face (screen 240/264/288/312)
    shaftY: 112,             // the shafts' row — and the eye's row
    shaftR: 8,               // the openings' radius
    eyeOff: 52,              // the eye socket's offset (screen 276 — between shafts two and three)
    eyeOut: -10,             // the bulb's centre when open (screen 214 — ten px proud of the face)
    eyeR: 9,                 // the bulb's hitbox radius
    hp: 6,                   // the eye's hearts (hpMul scales them — the loop rides it)
    timeout: 3600,           // the cabinet's clock, in world ticks — the pause is mercy, it never runs while frozen
    score: 2500,             // the kill's purse (the gate's own number)
    timeoutScore: 10000,     // the timeout's bonus — the strategy book's law
    lid: { closed: 90, opening: 30, open: 150, closing: 30 }, // the lid's cycle: 300 ticks, the opening the telegraph
}
export const CYST_SNAKE = {
    segs: 8,                 // body plates behind the head
    headR: 5,                // contact radii — the same tiny core every body law uses
    segR: 4,
    hide: 60,                // ticks sealed in the shaft between sorties
    emerge: 36,              // the slide out — the telegraph itself
    circle: 260,             // one full orbit of the sky's ellipse
    ret: 36,                 // the slide home
    cx: -74,                 // the orbit's centre, offset from the face (screen 150 — open sky)
    rx: 60,                  // the orbit's radii
    ry: 55,
    gap: 0.13,               // rad between body plates along the orbit
    trail: 7,                // px between plates on the straight slides
    segSpeed: 1.5,           // the red segments' speed
    fireGap: 46,             // ticks between aimed segments (fireMul scales it)
}

// #11116 the Warship — the loop's leg-2 gate on BOTH roads. The arcade's
// air-route fortress (shmups.wiki R-Type/Strategy, Stage 2): a huge hull
// pressing low over the low road, engines breathing intermittent blue fire,
// face guns on fixed cadences, and a purple eye in a spout that spouts blue
// droplets. The eye is vulnerable ONLY while the spout runs — the
// vulnerability rides the emission, never a free-running clock (the Cyst's
// lid had one; the Warship does not). The whole fight is tick arithmetic on
// the Warship's own clocks: zero rng in the step block, fire gaps scaled by
// fireMul like every other gun on the board. Offsets are screen px from the
// face plane (warship.x = camX + WARSHIP.face at the lock); the engine and
// turret mounts ride the spawn as plain counters.
export const WARSHIP = {
    face: 224,               // screen x of the hull face at the lock (hull mass 224..320)
    belly: 176,              // the hull's belly — the low road (the pocket) rides beneath it
    eyeY: 104,               // the spout's row — and the eye's row
    eyeOut: -14,             // the bulb's centre when open (screen 210 — fourteen px proud of the face)
    eyeR: 9,                 // the bulb's hitbox radius
    hp: 6,                   // the eye's hearts (hpMul scales them — the loop rides it)
    timeout: 3600,           // the cabinet's clock, in world ticks — the pause is mercy, it never runs while frozen
    score: 2500,             // the kill's purse (the gate's own number — the Cyst's precedent)
    timeoutScore: 10000,     // the timeout's bonus — the strategy book's law, the Cyst's precedent
    spout: { shut: 150, heating: 30, open: 120 }, // the spout's cycle: the heating is the telegraph, the open IS the only door
    dropGap: 30,             // ticks between droplets while the spout runs
    dropG: 0.045,            // the droplets' gravity — they arc up off the spout, stall, and fall into the low road
    engine: { gap: 96, fire: 46, jet: 92, band: 9, phase: 43, rows: [104, 150] }, // the flame jets: while one runs, its row is shielded — shots die in the fire. Rows: the eye's (the bulb hides behind its own curtain) and the pocket's neighbour
    turret: { gap: 70, bump: 23, phase: 37, rows: [70, 92, 114, 136] },  // the face guns: cd fireGap(gap + i*bump), phase i*phase — fixed cadences, no rng; the rows bracket the spout
}

// #11116 the Compiler — the hidden road's leg-3 gate past loop 0 (the issue's
// stage-3 boss, shmups.wiki R-Type/Strategy Stage 4): "three parts start
// closed, each with a weak point inside… get close to the bottom section and
// unload everything… the last weak point faces left and is destroyed by a
// charged shot from the front." A vertical hull stack at the face plane, three
// segments with their own hearts, two doors on their own cycles, a belly that
// only bleeds at close range, and a final core that answers to charged shots
// alone. Zero rng in the whole fight: every clock is tick arithmetic on the
// spawn's own counters, gaps scaled by fireMul. The leg-3 curtain law pins
// Dobkeratops as route 0's gate at every loop (#7372 item 4), so the Compiler
// takes the road's gate slot where the loop escalates it — loop 0 keeps each
// road's own fight, the Warship's precedent.
export const COMPILER = {
    face: 224,               // screen x of the hull face at the lock (mass 224..320)
    timeout: 3600,           // the cabinet's clock, in world ticks — the pause is mercy, it never runs while frozen
    timeoutScore: 10000,     // the timeout's bonus — the strategy book's law, the Cyst's and Warship's precedent
    segScore: 1500,          // each segment's purse
    coreScore: 2500,         // the final core's purse — the gate's own number
    top: {
        y0: 34, y1: 92,      // the segment's rows
        coreY: 63, coreOut: -10, coreR: 9, // the core disc's row, its centre when proud of the face, its hitbox radius
        hp: 5,               // hearts (hpMul scales them — the loop rides it)
        lid: { closed: 100, opening: 26, open: 140, closing: 26 }, // the lid's cycle: the opening is the telegraph, the open IS the only door
    },
    mid: {
        y0: 98, y1: 154,
        coreY: 126, coreOut: -10, coreR: 9,
        hp: 5,
        vent: { closed: 130, opening: 26, open: 120, closing: 26 }, // phase-offset from the lid by the cycle lengths — the two doors never hand a free window
        turret: { gap: 74, bump: 21, phase: 31, rows: [108, 144] }, // the side cannons: Warship's turret grammar, the rows bracket the vent
    },
    bottom: {
        y0: 160, y1: 210,
        gunY: 185,           // the belly's gun row — the autopilot's lane while it lives
        hp: 6,
        close: 130,          // the close-range law: the plating only bleeds within this many px of the face
        closeWorn: 180,      // #8117: tail-worn the shell's sweep covers the belly's blind spot — the window widens
        turret: { gap: 64, bump: 29, phase: 37, rows: [172, 198] }, // the belly's guns: fixed cadences, the rows bracket the gun row
    },
    core: {
        y: 126, out: -8, r: 10, // the last weak point: the mid vent's row, proud of the face, facing left
        hp: 4,
        gap: 80,             // ticks between its slow aimed answers (fireMul scales it)
        speed: 1.1,
    },
    discGap: 52,             // ticks between the open disc's aimed rounds
    discSpeed: 1.3,
}

// #11116 the Compiler's lane — the brain's one line of boss grammar: the open
// door's row first (the stream rides into the exposed disc), else the belly's
// gun row (the close-range part), else the core's row. Exported so the law rig
// reads the same line the autopilot flies.
export function compilerY(cp) {
    if (cp.coreAt) return COMPILER.core.y
    if (cp.top.hp > 0 && cp.top.lid === 'open') return COMPILER.top.coreY
    if (cp.mid.hp > 0 && cp.mid.vent === 'open') return COMPILER.mid.coreY
    if (cp.bottom.hp > 0) return COMPILER.bottom.gunY
    return 120
}

// #11116 stage 4: BELLMITE — the heart's guard on the finale approach (the
// issue's stage-4 boss, shmups.wiki R-Type/Strategy): "the erratic core with
// fast bouncing orbs, the #1 run killer." At the cap loop the leg-3 approach
// spawns Bellmite instead of the road's gate; its fall opens the road's chain
// (route 0: the heart plants — #7372 item 4 intact; route 1: the escalator
// runs). The core is a BODY that roams the locked field — no face plane, no
// door: the erratic roam IS the difficulty and the hide bleeds anywhere it is
// struck (DOBK's flesh law). Zero rng: the roam is composed sines plus a
// modular stair on the spawn's own clock, the phases are tick arithmetic, the
// gaps ride fireMul. The orbs ride the ricochet grammar (bounce: true — DOBK's
// fan precedent): the lane field folds them, bombs erase them, the Force plugs
// them, the bits turn them — only faster (the "fast" law).
export const BELLMITE = {
    homeX: 200,               // the roam's anchor, screen px from the lock — the mass owns the right two thirds
    homeY: 120,               // the roam's centre row — mid-field
    rx: 88,                   // the roam's x radii (the mass stays clear of the grinder and the sky's edge)
    ry: 58,                   // the roam's y radii
    r: 13,                    // the core's hitbox radius — a generous target for a moving mass
    hp: 8,                    // the core's hearts (hpMul scales them — the cap rides it); the run's last word
    timeout: 3600,            // the cabinet's clock, in world ticks — the pause is mercy, it never runs while frozen
    score: 2500,              // the kill's purse (the gate's own number — the Cyst/Warship precedent)
    timeoutScore: 10000,      // the timeout's bonus — the strategy book's law
    drift: 220,               // ticks the drift phase runs (the roam + the sparse aimed rounds)
    driftGap: 64,             // ticks between the drift's aimed rounds (fireMul scales it)
    driftSpeed: 1.3,          // the drift rounds' speed — plain lines, the dodgeable half
    coil: 46,                 // the telegraph: the mass freezes and compresses, the nucleus flares — the tell AND the punish window (the roam's clock holds)
    burst: 90,                // the burst's length — the orb fan looses on its own cadence
    burstGap: 18,             // ticks between the burst's fans (fireMul scales it)
    orbSpeed: 1.75,           // the orbs' speed — faster than the tank's fan (1.35): the "fast" law
    orbN: 5,                  // the burst's fan width
    orbSpread: 0.16,          // rad between the fan's rounds
    rageAt: 0.5,              // past half the pool the core races (the BEYOND precedent) — the #1 run killer's law
    rageCoil: 30,             // the raced coil
    rageBurstGap: 12,         // the raced orb cadence
    rageDriftGap: 44,         // the raced drift cadence
    rageFreq: 1.35,           // the raced path's frequencies — jerkier, same authored shape
}

// #11116 stage 5: DOPS RUSH — the loop's leg-1 gate (shmups.wiki
// R-Type/Strategy, "Boss: Dops Rush": the hulking cubes dropping down the
// play area, "ten or so dead dops" ending the fight, each dop destroyed with
// one charged shot). The gate is not one mass but a WAVE: ten cubes on
// authored drop columns, each on the strategy book's three-beat clock — the
// DROP (the entrance IS the drop), the DANCE (the cubes "dance around the
// play area" — the kill window), and the TURN (a dop left alive "moves past
// you and becomes a threat": the telegraphed flare, then the hunt). Zero rng
// by construction: the columns, the rows and every clock are tick arithmetic
// on the spawn's own counters — a hand-laid rhythm the player learns (the
// source's own basic strategy: "learn the patterns").
export const DOPS = {
    homeX: 185,               // the drop columns' anchor, screen px from the lock — the cubes own the right two thirds (Bellmite's grammar)
    wave: 10,                 // the wave's size — "ten or so dead dops later, and this boss fight is over"
    hp: 2,                    // a cube's hearts at loop 1 — one charged shot (hpMul scales them: 3 at the cap, the original's own loop law — "enemies take more hits")
    timeout: 3600,            // the cabinet's clock, in world ticks — the roster's clock
    score: 400,               // a cube's purse — a step above the pod's money; the gate's bodies
    clearScore: 2500,         // the wave-clear purse (the gate's own number — the Cyst/Warship precedent)
    timeoutScore: 10000,      // the timeout's bonus — the strategy book's law
    first: 60,                // ticks from the lock to the first cube's drop
    gap: 96,                  // ticks between drops (fireMul scales it — the #11105 grammar)
    dropSpeed: 1.6,           // the drop's rate — the hulking half of the cube's speed
    dance: 300,               // ticks the dance window runs — the kill window after the drop
    huntSpeed: 0.85,          // the hunter's drift — slow, but it walks into the hull's column
    huntFlare: 26,            // the telegraph: the flare before the turn (DOBK's law — the tell AND the last kill window)
    r: 14,                    // the cube's hitbox half-size — a hulking target
    // the authored columns and dance rows — a hand-laid rhythm, one entry per
    // cube index, never a roll. Columns span the right two thirds of the
    // locked field; rows spread the dance band mid-field.
    cols: [-56, -16, 24, 64, 8, -32, 48, -8, 88, 72],
    rows: [64, 104, 144, 84, 124, 64, 104, 144, 84, 124],
}

// #11116 stage 6: BRONCO — the second road's clear (shmups.wiki
// R-Type/Strategy, "Boss: Bronco": the yellow trash chutes, "most of the
// trash that falls will be destroyed by the bit", "the large green boxes" —
// "the one exception" you "have to be prepared to dodge", the fight that
// "speeds up the longer the fight goes", and the boss that "appears" at a row
// the pilot lines up with). The road's destination: leg 4's end is no longer
// a bare clear — the camera locks, the chutes come down, and the mass's fall
// (or the clock running out — "the boss gives up") IS the road's clear. Zero
// rng by construction: the chute columns, the box schedule and every clock are
// tick arithmetic on the fight's own counters — "learn the patterns".
export const BRONCO = {
    homeX: 185,               // the mass's station, screen px from the lock — the roster's grammar (Dops' columns, Bellmite's band)
    openY: 118,               // the authored open row — "know what your vertical position needs to be to hit the boss when he appears"
    hp: 10,                   // the mass's hearts at loop 1 — the road's destination (hpMul thickens: ~14 at the cap)
    timeout: 3600,            // the roster's clock — run it out and the boss gives up (the safe spot's own payoff)
    score: 100,               // a shred of trash's purse — chaff's money
    clearScore: 3000,         // the mass's fall — the road's destination purse
    first: 90,                // ticks from the lock to the first flare
    hide: 150,                // ticks the shutter holds shut between windows
    flare: 30,                // the telegraph — the tell AND the fan's beat (DOBK's law)
    open: 150,                // the kill window's length
    fanSpread: 0.16,          // rad between the flare's rounds (Bellmite's fan grammar)
    fanSpeed: 1.5,            // the flare's rounds' rate — they cross the field to the hulls
    trashGap: 84,             // ticks between trash drops at the fight's start
    trashMinGap: 30,          // the ramp's floor — the rain never stops
    trashRamp: 0.02,          // gap shrink per elapsed tick — "the falling of the trash speeds up"
    trashSpeed: 1.8,          // the fall's rate
    boxFirst: 240,            // ticks to the first green box
    boxGap: 300,              // ticks between boxes at the start
    boxMinGap: 120,           // the heavy ramp's floor
    boxRamp: 0.06,            // "hope none of them fall directly from above you later in the fight"
    boxSpeed: 2.6,            // the heavy fall — faster than the trash
    trashR: 8,                // the trash's hitbox half-size
    boxR: 12,                 // the green box's half-size
    r: 16,                    // the mass's hitbox half-size — a hulking target
    // the authored chute mouths, screen px across the locked field — the rain
    // falls their columns between the hulls' station and the mass, so the
    // stream and the bits chew the curtain ("the bit earns its keep") and the
    // station holds the strategy book's safe-spot country. The two leftmost
    // (112, 150) are the pair the book names.
    cols: [112, 150, 188, 226, 264],
    // the authored box columns — the heavy exception rides a wider net that
    // INCLUDES the station's own column (70): "hope none of them fall directly
    // from above you" — the brain's X-dodge is the answer, never a shield.
    boxCols: [70, 128, 194, 100, 160, 232],
}

// #11116 the core's roam — ONE source of truth (Round 18's discipline): the
// collision law, the autopilot's lane and the draw layer all read this, so what
// kills is what is drawn. World coords. The path is composed sines plus a
// modular stair — erratic, never repeated in the fight's length, zero rng. The
// coil holds the clock: the mass freezes mid-roam while it compresses (the
// tell), so bm.roam only advances while the mass drifts or bursts.
export function bellmitePos(bm) {
    const t = bm.roam
    const k = bm.raged ? BELLMITE.rageFreq : 1
    const x = bm.x + Math.sin(t * 0.031 * k) * BELLMITE.rx * 0.62 + Math.sin(t * 0.011 * k + 1.7) * BELLMITE.rx * 0.38 + (((t * 7) % 13) - 6)
    let y = BELLMITE.homeY + Math.sin(t * 0.023 * k + 0.9) * BELLMITE.ry + Math.sin(t * 0.047 * k) * BELLMITE.ry * 0.42 + (((t * 11) % 9) - 4)
    y = clamp(y, FIELD_TOP + 14, FIELD_BOT - 10)
    return { x, y }
}

// #11116 does the mass bite this point? The pilot hitbox is the same tiny core
// every body law in this file uses (±4/±3 around the centre).
function bellmiteBites(bm, x, y) {
    const p = bellmitePos(bm)
    return Math.abs(p.x - x) < BELLMITE.r + 4 && Math.abs(p.y - y) < BELLMITE.r + 3
}

// #11116 the brain's one line of boss grammar: the core's current row — the
// hide bleeds anywhere, so the stream rides into the mass whenever its row
// crosses the lane. Exported so the law rig reads the same line the autopilot
// flies.
export function bellmiteY(bm) {
    return bellmitePos(bm).y
}

// #11116 stage 5 the cubes' rows — the brain's one line of boss grammar
// (Bellmite's discipline): the oldest standing cube in the KILL WINDOW (drop
// or dance) rides first — the stream lands in its column; a hunter's row only
// when no kill-window cube stands, and then head-on (the hunter walks into
// the ship's own column, so the stream cuts it down as it comes). Exported so
// the law rig reads the same line the autopilot flies.
export function dopsRow(dops) {
    for (const c of dops.cubes) {
        if (c.hp > 0 && c.phase !== 'hunt') return c.y
    }
    for (const c of dops.cubes) {
        if (c.hp > 0) return c.y
    }
    return 120
}

// #11116 does a cube bite this point? The pilot hitbox is the same tiny core
// every body law in this file uses (±4/±3 around the centre).
function dopsBites(dops, x, y) {
    for (const c of dops.cubes) {
        if (c.hp > 0 && Math.abs(c.x - x) < DOPS.r + 4 && Math.abs(c.y - y) < DOPS.r + 3) return true
    }
    return false
}

// #11116 stage 6 the mass's row — the brain's one line of boss grammar
// (Bellmite's discipline): the authored open row, always. The shutter runs
// hide/flare/open on the fight's clock, but the row never moves — the stream
// rides it and pre-aims the next window ("lining yourself up with something in
// the background helps"). Exported so the law rig reads the same line the
// autopilot flies.
export function broncoRow(_bm) {
    return BRONCO.openY
}

// #11116 does the rain bite this point? The trash and the green boxes ride the
// same bite law as every body in this file (±4/±3 around the centre); the mass
// itself is read by the collision site (its row is the authored one).
function broncoBites(bn, x, y) {
    for (const tr of bn.trash) {
        if (Math.abs(tr.x - x) < BRONCO.trashR + 4 && Math.abs(tr.y - y) < BRONCO.trashR + 3) return true
    }
    for (const bx of bn.boxes) {
        if (Math.abs(bx.x - x) < BRONCO.boxR + 4 && Math.abs(bx.y - y) < BRONCO.boxR + 3) return true
    }
    return false
}

// The tenant's geometry — ONE source of truth (Round 18's law, mirrored): the
// collision law and the draw layer both read this, so what kills is what is
// drawn. World coords, head first, root last. Empty while sealed, while the
// wreck falls, and between sorties. The sortie's shaft is sortie % 4 — the
// rotation is the counter, never a roll.
export function cystParts(cyst) {
    const sn = cyst.snake
    if (!sn || cyst.dyingT > 0 || sn.state === 'hide') return []
    const fx = cyst.x
    const shaftX = fx + CYST.shafts[cyst.sortie % 4]
    const cx = fx + CYST_SNAKE.cx, cy = CYST.shaftY
    const edge = cx + CYST_SNAKE.rx // the orbit's right edge — the mouth of the slides
    const parts = []
    const add = (x, y, i) => parts.push({ x, y, r: i === 0 ? CYST_SNAKE.headR : CYST_SNAKE.segR })
    if (sn.state === 'emerge') {
        const t = sn.pathT / CYST_SNAKE.emerge
        const hx = shaftX + (edge - shaftX) * t
        for (let i = 0; i <= CYST_SNAKE.segs; i++) add(hx + i * CYST_SNAKE.trail, CYST.shaftY, i) // the trail hides in the shaft
    } else if (sn.state === 'circle') {
        const a = (sn.pathT / CYST_SNAKE.circle) * Math.PI * 2
        for (let i = 0; i <= CYST_SNAKE.segs; i++) {
            const ai = a - i * CYST_SNAKE.gap // the body rides the angle trail behind the head
            add(cx + Math.cos(ai) * CYST_SNAKE.rx, cy + Math.sin(ai) * CYST_SNAKE.ry, i)
        }
    } else { // return — the trail converges as the shaft swallows it home
        const t = sn.pathT / CYST_SNAKE.ret
        const hx = edge + (shaftX - edge) * t
        const tr = CYST_SNAKE.trail * (1 - t * 0.85)
        for (let i = 0; i <= CYST_SNAKE.segs; i++) add(hx - i * tr, CYST.shaftY, i)
    }
    return parts
}

// Does the tenant bite this point? The pilot hitbox is the same tiny core
// every body law in this file uses (±4/±3 around the centre). Plates deeper
// than the sortie shaft's mouth stay in the rock — they bite nothing.
// The rock boundary — ONE source of truth (the draw layer reads it too, so
// what is drawn is what bites): a plate deeper than the boundary is stone,
// hidden and harmless. The boundary only exists on the slides; on the orbit
// every plate is in open sky and Infinity skips nothing. (The -1e9 sentinel
// that stood here skipped EVERYTHING on the orbit: the snake could neither
// bite nor be seen — #11116 smoke.)
export function cystRockEdge(cyst) {
    const sn = cyst.snake
    return sn.state === 'emerge' || sn.state === 'return'
        ? cyst.x + CYST.shafts[cyst.sortie % 4] + CYST.shaftR
        : Infinity
}

function cystBites(cyst, x, y) {
    const inRock = cystRockEdge(cyst)
    for (const p of cystParts(cyst)) {
        if (p.x > inRock) continue
        if (Math.abs(p.x - x) < p.r + 4 && Math.abs(p.y - y) < p.r + 3) return true
    }
    return false
}
// #8508 the road's own gate: the hidden road's bridgehead ends at its own
// walker — the same grammar (#2911: enters, plants, stomps, the telegraphed
// maw), its own flesh. The fan is the difference: five straight rounds at 1.5
// in a wider spread — no ricochet. The straight road's gate teaches "keep
// moving" (its fan bounces); the road's gate teaches "read the fan and hold
// your lane" (plain aimed lines, both brains' own lane grammar reads them).
export const DOBK_ALT = {
    hp: 30,           // four more hits of appetite — the gamble ends hotter
    fan: [-0.32, -0.16, 0, 0.16, 0.32],
    fanSpeed: 1.5,
    // #9191: the road's gate paces — the straight gate plants and batteries
    // (#2911's law), but a bridgehead on the taken road is a place under
    // threat, so its guardian walks a beat instead: between the station and a
    // hand's width left of it. The retreat half of the beat carries the snap —
    // two aimed rounds, faster than the fan, no ricochet. The maw's fan keeps
    // its own telegraphed clock; the pace is a new verb, not a stat delta.
    paceSpeed: 0.55,
    paceLo: 64,       // pixels left of the station the patrol reaches
    snapSpeed: 2.1,
    snapEvery: 150,   // ticks between snaps, counted only while retreating
}

// #9199 THE WOUND BEYOND THE ROAD'S GATE: the hidden road's fork used to end
// at the same walker's beat (#8508's gate, #9191's pace) — a pacing place,
// not a different fight. The cabinet's fork forked into WHOLE places; now the
// road's gate fall wakes what grows behind it: a pinned mass of the wound's
// own flesh, sealed from sky to floor until its fissure gapes, answering in
// an authored rotation — spore ring, gap wave, aimed lance. Zero rng: the
// rotation is authored, the wave's gap drifts on tick arithmetic, the lances
// aim at live positions. The straight road is untouched — its gate still ends
// the stage, byte for byte (#2911's law stands).
export const DOBK_BEYOND = {
    hp: 36,           // a deeper appetite than the gate's — the gamble ends hotter
    top: FIELD_TOP + 2,   // the mass seals the road from sky to floor: no alley
    bot: FIELD_BOT - 2,   // under it, no sliver over its head — the wound IS the place
    station: 226,      // screen-x of the mass's face — deeper than the gate's station
    firstRest: 120,    // ticks the mass sleeps before the first heart-beat
    openT: 46,         // the gape window, phase one — the only door the fire knows
    openTFast: 34,     // …and phase two holds it open a breath less
    restT: 132,        // the sleep between beats
    restTFast: 92,     // …and phase two's sleep is shorter
    ringSpeed: 1.05,
    waveSpeed: 1.15,
    gapHalf: 26,       // the wave's authored gap — a hand's width each side
    lanceSpeed: 2.5,
    lanceSpeedFast: 2.9,
}
const BEYOND_ROT = ['ring', 'wave', 'lance'] // the heart-beat's authored rotation

// #8024 item 2 — THE COLONY (leg 1's identity): the cabinet's first area is
// the inside of a Bydo colony — walls above and below, turrets mounted on
// them, the flight threading a breathing corridor. "Inside the wound", not
// "outer space". The heightmap is pure arithmetic on world x — two
// incommensurate sines per wall, ZERO rng draws, so the tuned streams stay
// theirs and every replay breathes the same wound. The walls ride the
// hullseg machinery for free: solid to the hull, eat shots with a clank,
// refuse the Force shell, shove duelists, and score as walls in both
// brains' lane risks. Legs 2-3 keep their open skies — the colony is the
// first area's own read, and the Phase-1 lock clears it like every plate.
export const COLONY = {
    chunk: 32,      // wall chunk width — the bands' pixel language
    maxDepth: 16,   // a face may reach at most this far into the field —
    minGap: 112,    // …and the corridor never closes under this — threadable
    lead: 96,       // chunks and guns are kept this far ahead of the camera
    tail: 40,       // and live this far behind it
    turretF: 272,   // floor-gun spacing in world px — sparse: the wound
    turretC: 352,   // speaks, it does not chatter (measured against the
    cdF: 200,       // teach-curve pilot's bank)

    gunIn: 6,       // the guns ride EMBEDDED in the band (face ∓ 6): the band
                    // kills the hull at face+4, so an embedded gun is never
                    // reachable — a fixture of the wound, not a body in the
                    // lane (measured: a protruding gun is a collision the
                    // flip-sweep cannot un-see once it has flown past).
}
export function colDepthC(x) {
    const d = 9 + 10 * Math.sin(x * 0.019) + 7 * Math.sin(x * 0.0077 + 2.1) + 3 * Math.sin(x * 0.043 + 0.7)
    return Math.max(0, Math.min(COLONY.maxDepth, Math.round(d)))
}
export function colDepthF(x) {
    const d = 9 + 10 * Math.sin(x * 0.0165 + 1.3) + 7 * Math.sin(x * 0.0091 + 4.2) + 3 * Math.sin(x * 0.047 + 2.9)
    return Math.max(0, Math.min(COLONY.maxDepth, Math.round(d)))
}
export const colCeilY = (x) => FIELD_TOP + colDepthC(x)
export const colFloorY = (x) => FIELD_BOT - colDepthF(x)

export const CFG = {
    shipSpeed: 2.1,
    vulcanCd: 6,
    vulcanSpeed: 4.6,
    vulcanMin: 10,      // #7372: ticks of hold before a VULCAN release looses a charged round
    waveMin: 10,       // ticks of hold before a release looses anything
    waveMax: 70,
    waveSpeed: 2.7,
    waveTiers: [9, 14, 20],   // half-heights at charge <25 / <50 / max
    lives: 3,
    respawnIFrames: 110,
    dying: 70,         // ticks of wreck before respawn / game over
    clearHold: 150,    // STAGE CLEAR banner ticks, then the loop re-runs
    oneUpEvery: 20000,
    crushX: 4,         // this close to the left edge and the world kills you
    missileWarn: 30,   // pre-launch chirp ticks (the shell sounds it)
    speedStep: 0.65,   // #2915 Speed Up: px/tick added per speed level
    speedMax: 2,       // arcade: two speeds up, spares after that pay points
    // #8957 the cabinet's fourth item — the MISSILE upgrade. A homing pair
    // rides every main shot: they hunt the nearest threat for mslHome ticks
    // (the hunter's own budget, mirrored for the pilot) and then straighten
    // and sail past. Six in flight is the cap, so the stream never floods
    // the lane; a spare M pod pays points like every spare in the house.
    mslSpeed: 3.4,     // a hair under the vulcan stream — its own voice
    mslHome: 240,      // ticks of hunt before the straighten (4 s)
    mslTurn: 0.02,     // rad/tick — a gentle arc (radius ~170 px), not a loop
    mslCap: 6,         // live missiles in flight
    // #8854 the cabinet's second button — the BOMB. A limited purse of
    // expanding blasts: they erase enemy fire inside the ring, one-shot soft
    // bodies, and chip armour and the first dreads a flat bite. The panic
    // answer, not a shield: the hull still dies to contact.
    bombs: 3,          // the purse per run — CONTINUE refills it, death does not
    bombT: 24,         // ticks for the ring to reach full radius
    bombR: 72,         // full radius (world px)
    bombChip: 5,       // the flat bite on armour and boss hearts (soft bodies die outright)
    bombFade: 6,       // ticks the ring holds at full radius before it fades
}

// #9855 bullet 2: the FORCE CRYSTAL LADDER. Each collected force capsule
// climbs the pod's own state one rung (level 1 = shield-only, #7372's law —
// levels 2+ fire the collected crystal's bolt from the docked shell; level 3
// is the ladder's top, and the spare law takes every force cap after it:
// BIT first, then points). Colors: red = the fastest bolt, blue = a rebounding
// wave that rides the field's walls, yellow = the heavy ground-breaker (the
// structures take its weight — hull segments keep the clank armor law, walls
// do not open for anyone). Cadence is the bolt's own; damage is the shot's.
export const CRYSTAL = {
    cd: { r: 18, b: 24, y: 28 },     // ticks between attached-shell shots
    spd: { r: 5.0, b: 4.2, y: 3.6 }, // bolt speed per world px/tick
}
export const CRYSTAL_COLORS = ['r', 'b', 'y']

// the S.E.E.D. force pod (S2) + the laser arm. The pod is the issue's "bite":
// it plugs fire and rams soft Bydo, but armour pushes back and the left wall
// grinds it like everything else.
export const POD = {
    noseX: 14,          // attached: pod centre rides this far off the nose
    tailX: 14,          // #8117: worn at the TAIL the shell rides this far off the stern
    launch: 3.6,        // deploy speed forward
    bounce: 2.8,        // #11410 (round 33): the rebound — a shell meets a hull
                        // plate and is refused (strategy: "fire your pod at a
                        // wall to shorten the distance it travels"); it bounces
                        // back at its own speed, slower than the launch — the
                        // plate wins the exchange
    recall: 3.2,        // retrieve speed back to the nose
    rad: 6,             // shell radius for plugging/ramming reads
    dock: 13,           // this close and the pod snaps home
    dockGrace: 10,      // #2823: ticks of air after leaving the nose — a nudge
                        // must not snap a freshly deployed shell straight back
    parkPad: 14,        // parked at camX + W - parkPad (never leaves the screen)
    fireCd: 9,          // #7372: the deployed shell's own gun — a hair slower
                        // than the vulcan stream (6) so it reads as its own
                        // voice, not a second barrel of the same gun
    fanVy: 1.8,         // #10963: the deployed V's half-fan — the pair opens
                        // ~21° off the lane (vulcanSpeed 4.6)
    vertVy: 3.0,        // #10963: the K's columns climb and sink at this rate,
                        // holding the shell's world column as it drifts
    laserMin: 8,        // laser: ticks of hold before a release looses anything
    laserSpeed: 6.2,
    laserTiers: [24, 42, 62],   // lance lengths at charge <25 / <50 / max
}
export const CYCLE = ['vulcan', 'laser', 'wave']

// #8117 where the WORN end puts the attached shell's centre: the nose by
// default, the tail once the Force has turned around. Every re-attach site
// (respawn, the finale's ride home, the dock snaps) reads this one truth, so
// the shell always comes home to the end it was worn on.
export const podHomeX = (s, pd) => s.x + (pd && pd.mount === 'tail' ? -POD.tailX : POD.noseX)
// #2915 fidelity note: the arcade's standard capsules cycle V→L→W only;
// Double and Speed Up are FIXED-SPOT pods (dcap/scap in the schedule), never
// cycle steps. Double sits on the full arcade list between Vulcan and Laser —
// so a standard capsule taken while holding D hands over to the lance.

// #2922 Half-Capsule (the arcade's H pod, capsule-list Part 3): a fixed-spot
// pod that steps the ARM DOWN one level of the lineage — wave falls back to
// the lance, the lance to the vulcan, and D to the vulcan (it sits between
// Vulcan and the lance, so its half is the floor arm). At the floor there is
// nothing to halve: it pays points like every spare in the house. Fidelity
// note (#237): in the cabinet H is a WEAPON pod — the options orbs are
// shield-guns, not a weapon level, so H never casts them off; only the wreck
// does that (the power-armour law stands untouched).
export const HALF = { wave: 'laser', laser: 'vulcan', double: 'vulcan' }

// the wing (S4): seat two's station relative to seat one. The wing holds
// BEHIND and on the OPPOSITE lane — two lanes of coverage, never a blocker.
export const WING = {
    backX: 20,        // this far behind seat one's nose
    laneGap: 44,      // requested vertical separation from seat one
    stationX: 46,     // hold here when seat one is down
    crushSafe: 24,    // panic-thrust line from the left wall
}

// the bit chain (S3): attach slots newest-first — nose, tail, top, bottom,
// as the original shoves older drones down the line when a new one docks.
// With all four aboard they stop riding the hull and ORBIT: the shield.
export const BIT = {
    slots: [[16, 0], [-16, 0], [0, -14], [0, 14]],
    rad: 8,            // deflect reach of an orbiting bit (rounds, hunters)
    crushR: 11,        // the rotating fist grinds soft bodies this close
    shieldR: 15,       // orbit radius once the chain is complete
    spin: 0.09,        // rad/tick of the orbit
}

// #2919 options (capsule-list Part 2, the arcade's O pod): two golden orbs
// sweep in from off-screen and lock onto diagonal mounts behind the hull,
// then mirror the vulcan lineage — the cabinet's shield-guns. They never die
// alone; the hull's wreck strips them (the house power-armour law).
export const OPT = {
    back: 14,        // mount: this far behind the hull centre
    gap: 11,         // …and this far off the hull line, one orb per side
    flySpd: 2.4,     // the homing run in from the screen edge
    snap: 1.5,       // this close and the orb is home on its mount
    launch: 4.0,     // #2925 Options-launch: the throw — faster than the pod's deploy
    orbR: 6,         // #2925 the orb's reach for ram/refuse reads (the pod's shell radius)
}

// #2934 THE DUELIST — the shelf's first reactive enemy, in the spirit of the
// pursuers Williams defined in Defender (1981): it ignores lanes, hunts the
// nearer hull across the field, holds a stand-off and guns you, and when its
// duel-clock runs out it crouches and throws ONE committed pass. Zero rng —
// the entry is authored, the tracking is arithmetic on live positions — so
// every seed's tuned stream stays exactly itself.
export const DUEL = {
    close: 0.9,      // px/tick it drives toward its stand-off…
    back: 0.7,       // …and eases back when the pilot shoves into it
    range: 110,      // the stand-off it holds: never a body-check while hunting
    track: 1.15,     // vertical tracking speed — hungrier than a drifting larva, slower than your stick
    fireCd: 110,     // ticks between aimed rounds
    warn: 24,        // the eye cools to the shot over this window (art reads it)
    hp: 2,           // soft, but two vulcan pays — it is a fighter, not chaff
    score: 300,      // pod money: the duel is worth a pod's worth of lead
    commitAt: 260,   // ticks of pursuit before it commits — the duel always ends
    windup: 40,      // the crouch: a full second of "here it comes"
    dash: 1.75,      // the pass — larva-dive punch from a much closer start
    grind: 1.1,      // #2938 refuse-and-shove: the plate wins the square, the hunter backs off
    flash: 8,        // #2938 the release flash — the commit announces itself at the nose
    graze: 16,       // #2952 the defender-era near-miss band: a pass that whistled within this of a hull, and died off-screen untouched, was DODGED
    grazeScore: 150, // #2952 the dodge pays — less than the kill: you spared the fighter, you just beat the pass
    cover: 140,      // #2952 how near seat one a committed hunter must be before seat two lays a hot lane at it
}

// #2937 THE STING — the carrier's answer. The arcade's bit ferry is no sitting
// duck: lead put into its hull is answered with a launcher, not just a payout.
// A live hit spits one interceptor, aimed at the nearest hull at the instant of
// launch and committed from then on — no tracking, no lanes; not being there is
// the dodge (the same discipline the duel's pass teaches). Zero rng: the aim is
// arithmetic on live positions and the cooldown is tick-arithmetic, so the
// autopilot's vulcan answering the leg-2 carriers in the tuned stream raises
// the same stings on every seed.
export const STING = {
    speed: 2.05,     // px/tick down the committed line — pod-shot punch from a standstill
    cd: 80,          // ticks between answers: fire answers with one, not a swarm
    hp: 1,           // light airframe — one vulcan pays
    score: 200,      // turret money: the answer costs less than the ferry
}

// #8117 THE CRAWLER — the cabinet's stage-4 mob: it crawls in from off the
// LEFT edge (behind the convoy, where the nose-worn Force cannot answer it),
// holds a stand-off behind the hull's column, tracks the nearer hull's band
// and spits flat chase rounds, then charges through the yard and exits right.
// Authored y/n, ZERO rng: the cadence is arithmetic on (id, shots) — the
// #2818 stagger law. Contact hurts, the shell rams it, fire kills it. The
// tail-worn shell plugs its rounds and crushes its charge; that contrast IS
// the lesson.
export const CRAWL = {
    hp: 2,           // light carapace — the ram's 3 pays in one bite, two vulcans
    score: 150,      // larva money, a step under the turret
    enter: 0.55,     // screen crawl-in speed (world vx = the scroll push + this)
    holdT: 80,       // ticks of crawl-in before the guns speak — it arrives at ~screen 30,
                     // a stand-off BEHIND the hull's column: the chase round then flies flat
                     // (the lane fold reads it exactly), and the tail-worn shell's plug box
                     // and ram box both sit on its flight path
    fireSpd: 1.3,    // the chase round's speed — the turret's own
    shots: 2,        // rounds per visit — each round and the charge that
                     // follows it fly ONE collinear line, and the keep-out
                     // answers the most imminent line on the field
    gap: 26,         // ticks between them, plus the (id) stagger — no rng draws
    leave: 1.15,     // the charge-through screen speed
}

// #7981 Gondran — the cabinet's Stage-1 mid-setpiece: a circle of orbs rotating
// round a master core, each orb answering with a round on a staggered clock.
// The ring blocks the passage the way the colony corridor does; the orbs are
// soft (the vulcan stream pops them one by one) and the core behind them is
// armoured to the vulcan — the cabinet's answer is the charge arm — until the
// ring falls and the core stands open. Zero rng by construction: the rotation
// is tick arithmetic (e.ang), the fire order walks the live orbs in index
// order, every hit is a circle test on live positions.
export const GOND = {
    n: 6,             // orbs on the circle
    r: 34,            // orbit radius
    spin: 0.05,       // rad/tick of the rotation
    orbR: 6,          // orb body radius (hit + contact)
    coreR: 9,         // master core radius (hit + contact)
    orbHp: 1,         // soft: the stream pops them one by one
    coreHp: 4,        // the heart behind the ring
    fireCd: 48,       // staggered clock: one orb answers per this many ticks
    die: 46,          // the cascade before the ring leaves the field
    score: 2000,      // the mid-setpiece pays like a heart, not like a larva
}

// The live circle, in index order — draw, collision, contact and both brains
// all read the same positions, the discipline the bits set (#2919's px/py).
export function gondOrbList(e) {
    const out = []
    for (let i = 0; i < e.orbs.length; i++) {
        const a = e.ang + (i * Math.PI * 2) / e.orbs.length
        out.push({ o: e.orbs[i], x: e.x + Math.cos(a) * GOND.r, y: e.y + Math.sin(a) * GOND.r })
    }
    return out
}

export function spawnGondran(gs, y) {
    gs.enemies.push({
        id: gs.nextId++, kind: 'gond',
        x: gs.camX + W + 26, y,
        ang: 0, t: 0, fireT: fireGap(gs, GOND.fireCd), fireIdx: 0, // #11105 the first gap answers the loop too
        hp: GOND.coreHp, dyingT: 0,
        orbs: Array.from({ length: GOND.n }, () => ({ hp: GOND.orbHp, flash: 0 })),
    })
    gs.events.push('gondwarn')
}

// stage script: camX triggers -> delayed spawns (queue keeps spacing seeded-free:
// the schedule is authored, only enemy jitter draws rng).
export const WAVES = [
    { at: 60,  caps: 0, spawn: [
        { kind: 'larva', d: 0, y: 92 }, { kind: 'larva', d: 26, y: 134 },
        { kind: 'larva', d: 52, y: 60 }, { kind: 'larva', d: 78, y: 176 },
        { kind: 'larva', d: 104, y: 112 } ] },
    { at: 150, fcap: 1 },
    { at: 170, caps: 1 },
    { at: 210, spawn: [
        { kind: 'larva', d: 0, y: 70, dive: 1 }, { kind: 'larva', d: 18, y: 150 },
        { kind: 'larva', d: 36, y: 104, dive: 1 }, { kind: 'larva', d: 54, y: 186 },
        { kind: 'larva', d: 72, y: 44 }, { kind: 'larva', d: 90, y: 128, dive: 1 } ] },
    { at: 250, bcap: 1 },
    // #8024 the first slab rides the FLOOR, clear under the pilot's flip-band.
    // As a ceiling slab its gun dangled at the band (muzzle y99 inside the
    // 84..114 flip) and the aimed round landed on the basic run — one life
    // left at leg 2. Floor-mounted at y0 130 the gun spawns 13px under the
    // band (muzzle y127) and the aimed rounds stop landing: the gentler
    // Stage 1 #8024 item 3 asks for arrives — measured, the teach-curve run
    // keeps the cabinet's spare, two lives at leg 2. Authored y only — len
    // and the turret's x draw stand, so the tuned rng streams are untouched.
    { at: 300, seg: { y0: 130, y1: FIELD_BOT, len: 130, turret: 130 } },
    // #2915 fixed-spot special pods (arcade: D and S hide at authored places,
    // not in the capsule cycle). Authored y — zero rng, streams untouched.
    { at: 340, dcap: { y: 110 } },
    // #2934 the first duel: authored y — the convoy answers your firepower
    // with something that answers back. #7982 moved it here from @270, past
    // the slab-turret encounter: at @270 the duel and the first slab turret
    // stacked their aimed fire on the pilot and the basic run died in the
    // pocket (measured: game over before leg 2 on the ring main). Riding
    // later thins the pocket to one source at a time; the duel's law, its
    // count and its y stand untouched (#2934/#2938 pins green).
    { at: 350, dlc: { y: 76 } },
    { at: 380, caps: 1 },
    { at: 430, pod: { y: 64, missiles: 3 } },
    // #7981 the ring rides mid-leg, after the first special pod and before the
    // second slab: the cabinet's Stage-1 mid-setpiece. Authored y, zero rng.
    { at: 460, gond: { y: 112 } },
    // #2919 the O pod rides the slab lip at 92 — the pilot has to skirt the
    // armour to claim the shield-guns (authored y, zero rng)
    { at: 500, seg: { y0: 118, y1: FIELD_BOT, len: 150, turret: 118 }, ocap: { y: 92 } },
    { at: 520, fcap: 1 },
    { at: 560, spawn: [
        { kind: 'larva', d: 0, y: 80, dive: 1 }, { kind: 'larva', d: 20, y: 160 },
        { kind: 'larva', d: 40, y: 52, dive: 1 }, { kind: 'larva', d: 60, y: 196 },
        { kind: 'larva', d: 80, y: 120, dive: 1 }, { kind: 'larva', d: 100, y: 96 } ] },
    { at: 610, bcap: 1 },
    // #2922 the H pod rides the upper lane after the bit field — the arcade
    // hides the downgrade where a climbing pilot drifts (fixed spot, and the
    // trap is the point). Authored y — zero rng, streams untouched.
    { at: 620, hcap: { y: 44 } },
    { at: 640, pod: { y: 168, missiles: 4 } },
    { at: 660, scap: { y: 152 } },
    // #8957 the M pod rides the mid lane after the S pod — the arcade's fourth
    // item, fixed spot and authored y like its siblings (zero rng).
    // #9855 the spot moved 940 -> 850: the entry rode PAST the Phase-1 lock
    // (STAGE_END 900), and the schedule stops firing at the lock — the pod
    // was a ghost, zero visits, not one. At 850 the capsule spawns just off
    // the right edge and drifts in (0.85/t, camera-independent), so the pilot
    // can still claim it through the dread fight; camX 850 lands at tick
    // ~1888, past the #8493 pin window, so the pinned stream never moves.
    // #9855 the ladder's own offer in leg 1: the third force capsule rides the
    // send-off below the mcap (blue — the wave covers the field through the
    // dread fight), authored y, zero rng, and 830 < STAGE_END so it fires
    // before the Phase-1 lock. The two legacy fcaps above stay the rng-drawn
    // stream — #8493's pin window never moves.
    { at: 830, fcap: { y: 100, color: 'b' } },
    { at: 850, mcap: { y: 120 } },
    { at: 700, seg: { y0: FIELD_TOP, y1: 82, len: 170, turret: 82 } },
    // #2934 the second duel rides low under the last slab — the pilot has the
    // high ground, the duelist takes the low lane and hunts anyway.
    { at: 720, dlc: { y: 158 } },
    { at: 770, spawn: [
        { kind: 'larva', d: 0, y: 140, dive: 1 }, { kind: 'larva', d: 22, y: 74 },
        { kind: 'larva', d: 44, y: 180, dive: 1 }, { kind: 'larva', d: 66, y: 108 } ] },
]

// LEG 2 (S3): the convoy resumes after Phase-1 falls — thinner field, two
// more bit capsules, and the run ends at the PHASE-2 fortress (STAGE_END2).
// #2835: the original's stage-2 signature CARRIERS — airborne bitpods ferry
// two-three bits; kill the hull and the cargo breaks loose as capsules.
// y/n ride the script (no rng draws: the tuned stream stays byte-identical).
export const WAVES2 = [
    { at: 40, spawn: [
        { kind: 'larva', d: 0, y: 100 }, { kind: 'larva', d: 24, y: 150, dive: 1 },
        { kind: 'larva', d: 48, y: 70 }, { kind: 'larva', d: 72, y: 182, dive: 1 } ] },
    { at: 120, bcap: 1 },
    { at: 150, bpod: { y: 74, n: 3 } },
    { at: 180, seg: { y0: FIELD_TOP, y1: 92, len: 140, turret: 92 } },
    // #8117 the first mob from behind: the cabinet teaches rear defense after
    // the opening — the crawler crawls in off the left edge under the first
    // slab's wake. Authored y, zero rng.
    { at: 235, rear: { y: 120 } },
    { at: 260, pod: { y: 152, missiles: 3 } },
    // #2934 leg 2 gets its own duel — mid-field, dead centre, no terrain to
    // hide a pass behind (authored y, zero rng).
    { at: 300, dlc: { y: 122 } },
    { at: 330, spawn: [
        { kind: 'larva', d: 0, y: 84, dive: 1 }, { kind: 'larva', d: 26, y: 160 },
        { kind: 'larva', d: 52, y: 120, dive: 1 } ] },
    { at: 380, bpod: { y: 162, n: 2 } },
    { at: 400, bcap: 1 },
    // #8117 the second visit rides late — between the bit capsule and the last
    // slab, so the pilot answers the rear while the field still asks the front.
    { at: 430, rear: { y: 150 } },
    { at: 450, seg: { y0: 126, y1: FIELD_BOT, len: 130, turret: 126 } },
    // #9855 the fourth item rides the last slab's wake — the cabinet offers the
    // Missile upgrade across the run, not once. Authored y (96: the slab's top
    // is 126, the bob's low is 112 — clear), zero rng, and 480 < STAGE_END2 so
    // the entry fires before the fortress locks the screen.
    // #9855 the convoy's crystal offer: yellow rides the last slab's wake just
    // ahead of the M capsule — the heavy bolt is the fortress answer, and its
    // cores take the weight. Authored y (96 clear of the slab's 126 top like
    // its sibling), zero rng, 460 < STAGE_END2.
    { at: 460, fcap: { y: 96, color: 'y' } },
    { at: 480, mcap: { y: 96 } },
]

// LEG 3 (#2911): the bridgehead run toward the walking gate. Authored y/n —
// no new stream math; the dread itself spends no rng either (aimed volleys,
// tick-arithmetic reseal), so every seed's tuned stream stays exactly itself.
export const WAVES3 = [
    { at: 50, spawn: [
        { kind: 'larva', d: 0, y: 88, dive: 1 }, { kind: 'larva', d: 22, y: 150 },
        { kind: 'larva', d: 44, y: 112, dive: 1 }, { kind: 'larva', d: 66, y: 178 } ] },
    // #8117 the bridgehead carries the rear lesson too — the guides say to
    // wear the shell at the back before the gate. Authored y, zero rng.
    { at: 110, rear: { y: 130 } },
    { at: 130, bcap: 1 },
    { at: 170, seg: { y0: FIELD_TOP, y1: 88, len: 130, turret: 88 } },
    // #2938 the duel bookends the stage: one hunter mid-field under the slab
    // lip, so the bridgehead is not just the tank — the stage opens with the
    // duel (#2934 leg 1) and closes with it. Authored y, zero rng.
    { at: 200, dlc: { y: 100 } },
    { at: 230, spawn: [
        { kind: 'larva', d: 0, y: 140, dive: 1 }, { kind: 'larva', d: 24, y: 72, dive: 1 },
        { kind: 'larva', d: 48, y: 118 } ] },
    { at: 255, rear: { y: 100 } }, // #8117 the last visit under the gate's shadow
    { at: 280, pod: { y: 160, missiles: 3 } },
    // #9855 the bridgehead's crystal: red rides the open lane after the pod
    // dock offer (280) and before the M capsule — the fastest bolt for the
    // walk to the gate. Authored y 96 (clear of the ceiling slab's 88 floor),
    // zero rng, 295 < STAGE_END3.
    { at: 295, fcap: { y: 96, color: 'r' } },
    // #9855 the bridgehead's own offer: the M pod rides the open lane after the
    // ceiling slab ends (300) and before the gate locks (STAGE_END3 340) —
    // authored y 120, zero rng, reachable like its siblings on the other legs.
    { at: 310, mcap: { y: 120 } },
]

// #7360 THE LOOP ESCALATES: the cabinet's campaign climbs — six areas, each
// denser and hotter than the last, ending on a final heart. This rebuild runs
// one stage on a loop, so the climb lives in the loop: loop 0 IS the base
// table (the same arrays, the same mapping — every loop-0 stream stays
// byte-identical and the winnability waters stay the waters the forge
// calibrated); loop >= 1 merges an authored extra tier into the leg's
// schedule, quickens the scroll and fattens the hearts. Saturates at
// RAMP.cap: an endless loop is a hard loop, not an unwinnable one.
// #11105 the cabinet's loop-2 package, per the named source (shmups.wiki
// R-Type/Strategy, Basic Strategy): "The second time round, enemies take more
// hits and fire more rapidly." #7360 closed the hearts half (hp) and the
// world's push (scroll); `fire` closes the firepower half — every mob fire
// gap shrinks by this per loop. The authored boss fans stand as pinned
// fights; the stage's mobs carry the loop's pressure, where a player spends
// their ticks. Saturates with the rest at RAMP.cap.
export const RAMP = { scroll: 0.04, hp: 0.12, fire: 0.08, cap: 3 }

// #7372 item 4 — the campaign's curtain: the cap's heart is the last one the
// cabinet asks for. When its cascade stops, the stage-clear banner expires
// into the finale instead of the loop. Beats on one clock (gs.finale.t):
// the sky clears (hold), the convoy rides home (flight), the card owns the
// frame — then a short hold before the shell returns to attract. Pure tick
// arithmetic, zero rng: the same law the gate's walk lives by.
export const FINALE = { clear: 180, home: 360, card: 360, hold: 90 }
FINALE.total = FINALE.clear + FINALE.home + FINALE.card

// The closing ranks, authored per leg — same grammar as the base tables
// (camX triggers, delayed spawns), zero rng. Entries sit BETWEEN the base
// waves so the field thickens without moving a single base trigger.
export const LOOP_EXTRA = [
    // leg 1: a larva pair early, a missile pod mid-slab and a wave before the
    // O pod's lip — the field thickens between the base triggers, and the
    // closing ranks stop there: the autopilot's gate-1 fall is measured, not
    // assumed (5 of 6 seeds at loop 1; loop 0 stays 6 of 6).
    [
        { at: 100, spawn: [
            { kind: 'larva', d: 0, y: 150, dive: 1 }, { kind: 'larva', d: 18, y: 76, dive: 1 },
            { kind: 'larva', d: 36, y: 120 } ] },
        { at: 240, pod: { y: 130, missiles: 2 } },
        { at: 410, spawn: [
            { kind: 'larva', d: 0, y: 60, dive: 1 }, { kind: 'larva', d: 20, y: 140 },
            { kind: 'larva', d: 40, y: 100, dive: 1 } ] },
    ],
    // leg 2: the carriers get company — a wave opening, a second ferry under
    // the first slab, a wave mid-field and a duel over the tail.
    [
        { at: 80, spawn: [
            { kind: 'larva', d: 0, y: 120 }, { kind: 'larva', d: 20, y: 60, dive: 1 },
            { kind: 'larva', d: 40, y: 170 } ] },
        { at: 220, bpod: { y: 110, n: 2 } },
        { at: 360, spawn: [
            { kind: 'larva', d: 0, y: 140, dive: 1 }, { kind: 'larva', d: 22, y: 90 } ] },
        { at: 425, dlc: { y: 70 } },
    ],
    // leg 3: the bridgehead thickens on the short run to the gate.
    [
        { at: 90, spawn: [
            { kind: 'larva', d: 0, y: 70 }, { kind: 'larva', d: 20, y: 150, dive: 1 } ] },
        { at: 210, pod: { y: 120, missiles: 2 } },
    ],
]

const LEG_BASE = [WAVES, WAVES2, WAVES3]
const LEG_IDX_OFF = [0, 50, 70]

// The leg's schedule for a loop: loop 0 maps the base table exactly as the
// stage always has; loop >= 1 merges the leg's closing ranks, sorted by camX
// (sort is stable, so every base trigger keeps its authored order).
export function scheduleFor(leg, loop) {
    if (leg === 4) return scheduleForSecond(loop) // #9596 the second road's own table
    const base = LEG_BASE[leg - 1]
    const off = LEG_IDX_OFF[leg - 1]
    if (Math.min(loop, RAMP.cap) < 1) return base.map((w, i) => ({ ...w, idx: off + i, fired: false }))
    const merged = [...base, ...(LOOP_EXTRA[leg - 1] || [])].sort((a, b) => a.at - b.at)
    return merged.map((w, i) => ({ ...w, idx: off + i, fired: false }))
}

// #7360 the ramp itself: scroll, hearts and schedule from the loop count,
// saturating at RAMP.cap. Idempotent — loopStage and the leg handoffs both
// call it, and loop 0 resolves to the base truth exactly.
export function escalate(gs) {
    const L = Math.min(gs.loop, RAMP.cap)
    gs.scroll = SCROLL * (1 + RAMP.scroll * L)
    gs.hpMul = 1 + RAMP.hp * L
    gs.fireMul = 1 + RAMP.fire * L
    gs.schedule = scheduleFor(gs.leg, gs.loop)
}

// #11105 the loop's fire gap: a mob's base cooldown shrunk by the loop's
// fire multiplier, floored at one tick. Loop 0 resolves fireMul 1, so the
// base table stays byte-identical (the #7360 law). Exported so the check
// suite can pin the arithmetic beside the behavior it produces.
export const fireGap = (gs, base) => Math.max(1, Math.round(base / gs.fireMul))

// mulberry32 as a state-carried step (snapshot/restore stays byte-exact).
export function rng(gs) {
    gs.rngState = (gs.rngState + 0x6D2B79F5) | 0
    let t = Math.imul(gs.rngState ^ (gs.rngState >>> 15), 1 | gs.rngState)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

function makeShip() {
    return {
        x: 60, y: 120, dead: false, out: false,
        inv: CFG.respawnIFrames,
        weapon: 'vulcan',   // vulcan | laser | wave | double (#2915 D pod)
        spd: 0,             // #2915 Speed Up level 0..speedMax; resets with the hull
        opts: null,         // #2919 options orbs [{id,side,px,py,docked}]; power armour
        missiles: false,    // #8957 the M pod's arm; the wreck strips it (power armour)
        charge: 0,
        cd: 0,
        anim: 0,
    }
}

// seat two (S4): a full pilot — own lives, arm, pod and bit chain. Lives and
// the seat flag ride the object; `out` means the ticket burned (dark seat).
function makeWing(gs) {
    const s = gs.ship
    const anchor = s.dead || s.out ? gs.camX + W - 30 : s.x
    return {
        ...makeShip(),
        x: clamp(anchor - WING.backX, gs.camX + 26, gs.camX + W - 40),
        y: clamp((s.dead || s.out ? 120 : s.y) < 120 ? 164 : 76, FIELD_TOP + 8, FIELD_BOT - 8),
        lives: CFG.lives,
        dyingT: 0,
        human: false,
        pod: null,
        bits: [],
        bHeld: false,
        lHeld: false, // #2925 edge-detector for the throw verb
        wearHeld: false, // #8148 edge-detector for seat two's WEAR verb (mount flip)
        aHeld: false, // #9087 edge-detector for seat two's FIRE verb (S4 symmetry)
    }
}

// The shell opts co-op in at the seat (and in the attract); the S1–S3 sim,
// hash and winnability floor stay untouched while gs.wing is null.
export function enableCoop(gs) {
    if (!gs.wing) { gs.wing = makeWing(gs); gs.wingAt = gs.tick }
    return gs.wing
}

export function makeGame(seed = 1) {
    return {
        seed: seed >>> 0, rngState: seed >>> 0, nextId: 1,
        tick: 0, mode: 'play',       // play | clear | gameover
        score: 0, hi: 0, cleared: false,
        camX: 0, camLock: false,
        ship: makeShip(),
        lives: CFG.lives, dyingT: 0,
        weaponName: 'vulcan',           // mirror of ship.weapon for HUD/state
        pod: null,                     // S2 force pod: {id,state,x,y} attached|fly|park|return
        bHeld: false,                  // edge-detector for the POD button
        lHeld: false,                  // #2925 edge-detector for the throw verb (Options-launch)
        wearHeld: false,               // #8117 edge-detector for the WEAR verb (mount flip)
        aHeld: false,                  // #9087 edge-detector for the FIRE verb (the stream arms answer the press)
        bombs: CFG.bombs,              // #8854 the cabinet's second button: the purse (CONTINUE refills, death does not)
        bombHeld: false,               // #8854 edge-detector for the BOMB verb
        blasts: [],                    // #8854 live bursts: {x,y,age,r,hit:[],p1,dk}
        bits: [],                      // S3 bit chain: [{id,px,py}] newest-first; 4 => shield
        optAnn: 0,                     // #2919 juice: HUD "OPTIONS" voice countdown at summon (never hashed)
        grazeAnn: 0,                   // #2952 juice: the near-miss bonus winks at the hull for ~1 s (never hashed)
        seatAnn: 0,                    // #2980 juice: the return wink after a dark seat is carried home (never hashed)
        seatIn: 0,                     // #2980 which seat came back (1 | 2) while seatAnn rides
        leg: 1,                        // S3: 1 until Phase-1 falls, then 2 (the twin-core leg); #2911: 3 is the bridgehead to the walking gate
        legAt: 0,                      // tick LEG 2 opened (banner timing)
        loop: 0,                       // #7360 the loop count: 0 is the base stage, >=1 escalates (saturating at RAMP.cap)
        scroll: SCROLL,                // #7360 the camera's push this loop (escalate() resolves it)
        hpMul: 1,                      // #7360 the hearts' multiplier this loop (escalate() resolves it)
        fireMul: 1,                    // #11105 the mob-fire multiplier this loop (escalate() resolves it)
        loopAt: 0,                     // #7360 juice (never hashed): the tick LOOP n opened, for the clear banner
        p2: null,                      // S3 Phase-2 fortress: {x,cores:[{hp,mouth,mouthT,enraged}],dyingT,at}
        dobk: null,                    // #2911 Dobkeratops: {x,hp,mouth,mouthT,walkT,dyingT,at,flashT}
        cyst: null,                    // #11116 the Cyst: {x,hp,t,lid,lidT,sortie,snake,dyingT,at,flashT}
        warship: null,                 // #11116 the Warship: {x,hp,t,spout,spoutT,engines,turrets,dyingT,flashT}
        compiler: null,                // #11116 the Compiler: {x,t,top,mid,bottom,coreAt,coreHp,dyingT,flashT}
        bellmite: null,                // #11116 stage 4 Bellmite: {x,t,roam,phase,phaseT,hp,max,raged,dyingT,flashT,at} — the heart's guard on the finale approach
        dops: null,                    // #11116 stage 5 Dops Rush: {x,t,cubes:[{i,colX,x,y,row,phase,phaseT,hp,max,dance,flashT}],killed,dyingT,flashT,at} — the loop's leg-1 gate
        bronco: null,                  // #11116 stage 6 Bronco: {x,t,elapsed,hp,max,phase,phaseT,trash:[{x,y,vy}],boxes:[{x,y,vy}],trashT,boxT,trashN,boxN,flashT,dyingT,at} — the second road's clear
        finale: null,                  // #7372 item 4: {t,done} — the curtain's clock; null until the final heart stops
        wing: null,                    // S4 seat two: null until enableCoop — full pilot object when live
        wingAt: 0,                     // tick the wing joined (banner timing)
        shots: [],                   // player: {id,x,y,kind,size,hit[]}
        bullets: [],               // enemy: {id,x,y,vx,vy}
        missiles: [],              // {id,x,y,a,spd,t}
        enemies: [],               // larva | turret | pod | hullseg
        caps: [],                  // {id,x,y,baseY,bob}
        pending: [],               // {t,run} — run is authored, not serialized: keep ids
        schedule: WAVES.map((w, i) => ({ ...w, idx: i, fired: false })),
        waveIdx: 0,
        colony: null,                  // #8024 leg 1's wall state {cNext,fNext,tF,tC} — null until the colony opens
        portal: null,                  // #8493 the fork at the leg-1 gate: {t,x,y} while the disc turns
        route: 0,                      // #8493 0 the straight road, 1 the hidden road (once taken, the run's road)
        routeSky: 0,                   // #8493 the hidden road paints leg 2 its own sky
        banner: 0,
        p1: null,                  // Phase-1 hull
        next1up: CFG.oneUpEvery,
        events: [],
    }
}

// ---- spawning ------------------------------------------------------------

function spawnLarva(gs, y, dive) {
    gs.enemies.push({
        id: gs.nextId++, kind: 'larva',
        x: gs.camX + W + 18, y,
        baseY: y, sine: rng(gs) * Math.PI * 2,
        dive: !!dive, state: dive ? 'enter' : 'sine', stateT: dive ? 70 + Math.floor(rng(gs) * 40) : 0,
        vx: -1.15, vy: 0, hp: 1, anim: Math.floor(rng(gs) * 4), inv: 0,
    })
}

function spawnCaps(gs) {
    const y = 60 + Math.floor(rng(gs) * 120)
    gs.caps.push({ id: gs.nextId++, x: gs.camX + W + 14, y, baseY: y, bob: rng(gs) * 6, type: 'weapon' })
}

function spawnForceCap(gs) {
    const y = 70 + Math.floor(rng(gs) * 100)
    gs.caps.push({ id: gs.nextId++, x: gs.camX + W + 14, y, baseY: y, bob: rng(gs) * 6, type: 'force' })
}

// #9855 bullet 2: the authored force capsule — y and color come from the
// schedule, and the bob derives from the id like the bit carrier: zero rng,
// so every seeded stream stays byte-identical (#8493's law). Color picks
// which crystal the ladder climbs to; absent it the capsule is red.
function spawnForceCapAt(gs, y, color) {
    gs.caps.push({ id: gs.nextId++, x: gs.camX + W + 14, y, baseY: y,
        bob: ((gs.nextId * 37) % 100) / 25, type: 'force', color: color ?? 'r' })
}

function spawnBitCap(gs) {
    const y = 60 + Math.floor(rng(gs) * 120)
    gs.caps.push({ id: gs.nextId++, x: gs.camX + W + 14, y, baseY: y, bob: rng(gs) * 6, type: 'bit' })
}

// #2915 special pods (Double / Speed Up): authored y, and the bob derives from
// the id like the bit carrier — zero rng, so every seed's tuned stream stays
// byte-identical. Type 'double' arms the twin vulcan; 'speed' lifts the hull.
function spawnSpecialCap(gs, y, type) {
    gs.caps.push({ id: gs.nextId++, x: gs.camX + W + 14, y, baseY: y,
        bob: ((gs.nextId * 37) % 100) / 25, type })
}

// #8957 the M pod's answer: a homing pair leaves the hull with every main
// shot. They launch in a V, hunt the nearest threat for CFG.mslHome ticks
// (the hunter's budget, mirrored — #2934's law that a missile never loops the
// screen), then straighten and sail past. The cap keeps the lane readable.
function nearestEnemy(gs, x, y) {
    let best = null, bd = Infinity
    for (const e of gs.enemies) {
        if (e.hp <= 0) continue
        const ey = e.y ?? ((e.y0 ?? y) + (e.y1 ?? y)) / 2
        const d = (e.x - x) ** 2 + (ey - y) ** 2
        if (d < bd) { bd = d; best = e }
    }
    return best
}
function launchMissiles(gs, s) {
    let live = 0
    for (const q of gs.shots) if (q.kind === 'm') live += 1
    if (live >= CFG.mslCap) return 0
    for (const side of [-1, 1]) {
        gs.shots.push({ id: gs.nextId++, x: s.x + 10, y: s.y + side * 5, kind: 'm', size: 0, pierce: false, hit: [], a: side * 0.45, t: CFG.mslHome })
    }
    gs.events.push('msl')
    s.mslLast = gs.tick // #9847: any launch schedules the next hold launch's rhythm
    return 2
}

// #9847 (scout round 11): the pair was never the charge's price. The arcade's
// M pod "keeps launching while the Wave Beam charges" — the hold suppresses
// the STREAM (#9087's law, untouched) but the pair keeps loosing on the press's
// own rhythm and the live cap. Before this the hold went fully silent: with the
// M pod aboard, drinking the charge muted the lane the pod exists to cover.
// One clock (s.mslLast) so a press-tick launch and a hold-tick launch share the
// same cadence: the next launch is vulcanCd ticks after the last one, and a
// capped lane retries on the same clock.
function holdMissiles(gs, s) {
    if (gs.tick - (s.mslLast ?? -999) < CFG.vulcanCd) return
    if (launchMissiles(gs, s) === 0) s.mslLast = gs.tick
}

// #2919 the O pod summons the options: two orbs sweep in from off-screen
// right at authored entry heights and home onto diagonal mounts behind the
// hull. Zero rng — the fly-in is pure tick arithmetic, every seed's tuned
// stream stays itself.
function summonOptions(gs, ent) {
    ent.opts = [-1, 1].map((side, i) => ({
        id: gs.nextId++, side,
        px: gs.camX + W + 18 + i * 8,
        py: clamp(ent.y + side * 40, FIELD_TOP + 4, FIELD_BOT - 4),
        docked: false,
    }))
}

// px/py are written by the sim once per tick (the bits' discipline: draw and
// fire never disagree). Docked orbs ride the mounts; a wreck never keeps orbs
// (killShip strips them), so no dead-hull branch is needed beyond frozen.
// #2925 a thrown orb (fly) is a drone: it flies on forward, never homes —
// the throw is disposable (optDrones spends it).
function refreshOptsOn(gs, ent, frozen) {
    if (!ent || !ent.opts) return
    for (const o of ent.opts) {
        if (o.fly) { o.px += OPT.launch; continue }
        const mx = ent.x - OPT.back
        const my = ent.y + o.side * OPT.gap
        if (o.docked) { o.px = mx; o.py = my; continue }
        if (frozen) continue
        const dx = mx - o.px, dy = my - o.py
        if (Math.abs(dx) <= OPT.snap && Math.abs(dy) <= OPT.snap) {
            o.docked = true; o.px = mx; o.py = my
            gs.events.push(ent === gs.ship ? 'optdock' : 'woptdock')
        } else {
            o.px += clamp(dx, -OPT.flySpd, OPT.flySpd)
            o.py += clamp(dy, -OPT.flySpd, OPT.flySpd)
        }
    }
}

// #2919 the special-pod laws, per hull (S4 symmetry): Double arms once — the
// twin vulcan replaces the stream — and a spare pays points like every other
// spare in the house; Speed Up stacks to two levels and resets with the pilot
// (makeShip zeroes it), spares pay points.
function takeSpecial(gs, ent, c) {
    if (c.type === 'double') {
        if (ent.weapon !== 'double') { ent.weapon = 'double'; ent.charge = 0; addScore(gs, 500); gs.events.push('dcap') }
        else { addScore(gs, 1000); gs.events.push('capsule') }
        return true
    }
    if (c.type === 'speed') {
        if ((ent.spd || 0) < CFG.speedMax) { ent.spd = (ent.spd || 0) + 1; addScore(gs, 500); gs.events.push('scap') }
        else { addScore(gs, 1000); gs.events.push('capsule') }
        return true
    }
    // #2919 Options: one pair per hull — the orbs arm once; a spare O pays
    // points like every other spare in the house.
    if (c.type === 'options') {
        if (!ent.opts) {
            summonOptions(gs, ent); ent.charge = 0
            addScore(gs, 500); gs.events.push('ocap'); gs.optAnn = 60
        } else { addScore(gs, 1000); gs.events.push('capsule') }
        return true
    }
    // #2922 Half-Capsule: the arm falls one step of the lineage (HALF law) and
    // the lance charge dies with the lance; at the floor there is nothing to
    // halve, so like every spare in the house it pays points. The orbs ride
    // through untouched — H is a weapon pod (fidelity note at HALF).
    if (c.type === 'half') {
        const down = HALF[ent.weapon]
        if (down) {
            ent.weapon = down; ent.charge = 0
            if (ent === gs.ship) gs.weaponName = down
            addScore(gs, 500); gs.events.push('hcap')
        } else { addScore(gs, 1000); gs.events.push('capsule') }
        return true
    }
    // #8957 the M pod: the pair arms once per hull and rides every main shot
    // after; a spare M pays points like every other spare in the house.
    if (c.type === 'missile') {
        if (!ent.missiles) { ent.missiles = true; addScore(gs, 500); gs.events.push('mcap') }
        else { addScore(gs, 1000); gs.events.push('capsule') }
        return true
    }
    return false
}

// The bit carrier (#2835): an armoured hull ferrying n bits. It eases into a
// station like the missile pod (no rng — bob derives from id), bobs, and the
// camera grinds it if the pilot never cuts it down. Its cargo law lives in
// releaseBits: the bits only ever reach the pilot through the WRECK, so the
// set-piece is "shoot the pod, chain the bits" — the original's stage-2 beat.
function spawnBitPod(gs, y, n) {
    gs.enemies.push({
        id: gs.nextId++, kind: 'bitpod', x: gs.camX + W + 18, y,
        baseY: y, bob: ((gs.nextId * 37) % 100) / 25, hp: 7, n,
        vx: -0.7, inv: 0, anim: 0, holdT: 0,
        stingCd: 0, // #2937: the bay that launches interceptors has a cycle time
        anchorX: gs.camX + 238, state: 'enter',
    })
}

// #2937 the carrier answers fire: a committed dart at the nearest hull, aimed
// at launch and never retargeted (launchSting's law — the dodge is movement,
// not luck). Eased out of the bay's mouth, so the muzzle never spawns inside
// the pilot's box.
function launchSting(gs, e) {
    const tp = nearestPilot(gs, e.x, e.y)
    const dx = tp.x - (e.x - 8), dy = tp.y - e.y
    const m = Math.max(1e-6, Math.hypot(dx, dy))
    gs.enemies.push({
        id: gs.nextId++, kind: 'sting',
        x: e.x - 8, y: e.y,
        vx: (dx / m) * STING.speed, vy: (dy / m) * STING.speed,
        hp: STING.hp, t: 0, inv: 0, anim: 0,
    })
    gs.events.push('sting')
}

// cargo spills as bit capsules — held in a tight, collectable cluster
// (capsules bob ±16; a wider fan would shake the far bits out of reach)
function releaseBits(gs, e) {
    for (let i = 0; i < e.n; i++) {
        const y = clamp(e.y + (i - (e.n - 1) / 2) * 10, FIELD_TOP + 6, FIELD_BOT - 6)
        gs.caps.push({ id: gs.nextId++, x: e.x - 4 - i * 7, y, baseY: y, bob: ((e.id + i * 13) % 100) / 25, type: 'bit' })
    }
    gs.events.push('bitfree')
}

// #11466 scout round 35: the cabinet's mobile armour pays its cargo. The
// crawler is the leg's armoured mob (armour-flesh, contact kills, guns answer
// from behind) and the arcade releases an item from the armour you break —
// round 32 recorded the gap: the port's capsules rode the authored schedule
// alone, so a run could break every crawler on the field and the gear row
// never moved. The spill is ONE standard capsule at the kill point, bob
// authored from the id like the carrier's (#9855's zero-rng law — the seeded
// stream stays byte-identical), and the drift law (±16 bob, the colony clamp
// on leg 1, the left-edge loss) carries it like every other capsule: a
// mid-screen kill spills into the pilot's lane, a left-edge kill sails off
// per the law every capsule obeys. The wing
// capsule chase (#2841) reaches it the moment it spills: spillage is the
// nearer pilot's.
function releaseCrawl(gs, e) {
    const y = clamp(e.y, FIELD_TOP + 6, FIELD_BOT - 6)
    // #11466 the spill is ADDITIVE: it must not draw gs.nextId. The guns'
    // cadence is arithmetic on (id, shots) — #2818's stagger law, #11105's
    // fireGap terms ((e.id * 53) % 70 on the colony's guns, (e.id * 17 +
    // e.shots * 41) % 36 on the larva's) — so one extra id drawn at the kill
    // re-phases every spawn after it: the fortress volley lands on different
    // ticks and the floors' margins die (measured: the road's seed-4 win,
    // vulcan the whole run, died at the twin-core gate the moment the spill
    // drew an id). The cargo rides the armour's OWN name instead: the dead
    // crawler's id — nextId is monotonic, so it is unique among every id ever
    // issued, zero rng, deterministic, and the stream never shifts.
    gs.caps.push({ id: e.id, x: e.x - 4, y, baseY: y, bob: ((e.id * 37) % 100) / 25, type: 'weapon' })
}

// #2934 the duelist: authored entry (zero rng — it rides the schedule's y like
// the carriers), then pure reactive pursuit. See DUEL for the law numbers.
function spawnDuelist(gs, y) {
    gs.enemies.push({
        id: gs.nextId++, kind: 'duelist',
        x: gs.camX + W + 18, y, baseY: y,
        hp: DUEL.hp, t: 0, cd: 60,          // the first crack is early — the arrival is the warning
        vx: 0, vy: 0, state: 'enter', stateT: 0,
        inv: 0, anim: 0,
    })
    gs.events.push('duelarrive')
}

// #8117 the crawler: it enters just off the LEFT edge — behind the convoy,
// where the cabinet's stage 4 sends its mobs. The world vx rides the camera
// push plus its own legs, so it climbs into the yard from behind on screen
// coords. Authored y only, zero rng draws — the tuned streams stay theirs.
export function spawnCrawler(gs, cfg = {}) {
    const y = clamp(cfg.y ?? 120, FIELD_TOP + 10, FIELD_BOT - 8)
    gs.enemies.push({
        id: gs.nextId++, kind: 'crawler',
        x: gs.camX - 14, y, baseY: y,
        hp: CRAWL.hp, state: 'enter', stateT: 0,
        shots: CRAWL.shots, cd: 0,
        vx: 0, vy: 0, inv: 0, anim: 0,
    })
    gs.events.push('crawlarrive')
}

// Where bit i rides THIS tick: chained at its slot, or swinging the shield
// orbit when the chain is complete. The sim writes px/py once per tick, so
// the draw layer and every collision read the same truth. Seat-parameterised
// (S4): seat one's chain rides gs.ship/gs.bits; the wing carries its own.
export function bitPosAt(ship, bits, tick, i) {
    if (bits.length === 4) {
        const a = tick * BIT.spin + (i * Math.PI) / 2
        return { x: ship.x + Math.cos(a) * BIT.shieldR, y: ship.y + Math.sin(a) * BIT.shieldR }
    }
    const sl = BIT.slots[i]
    return { x: ship.x + sl[0], y: ship.y + sl[1] }
}
export function bitPos(gs, i) { return bitPosAt(gs.ship, gs.bits, gs.tick, i) }
export const shieldOn = (gs) => gs.bits.length === 4
export const shieldOnAt = (host) => host.bits.length === 4

// #2911: the Dobkeratops' fireballs ricochet between the rails — a brain
// that reads incoming lanes must fold its prediction through the same bounce,
// or it will call a ricochet lane safe while riding it.
const foldY = (y) => {
    const lo = FIELD_TOP + 2, hi = FIELD_BOT - 2, span = hi - lo
    let r = (y - lo) % (2 * span)
    if (r < 0) r += 2 * span
    return r <= span ? lo + r : hi - (r - span)
}
// #11116: the Warship's droplets ride gravity (b.g) — a brain that reads
// incoming lanes must fold the fall through the same arithmetic, or it will
// call a falling lane safe while riding it. The sim applies gravity AFTER the
// move, so the fold is the discrete sum g * t(t-1)/2, never the continuous
// g * t^2 / 2 the eye would guess.
const bulletLaneY = (b, t) => (b.bounce ? foldY(b.y + b.vy * t) : b.g ? b.y + b.vy * t + 0.5 * b.g * t * (t - 1) : b.y + b.vy * t)

// px/py are written once per tick so drawing and collision never disagree.
// flash (#2831) is a juice countdown the draw layer reads — never hashed, so
// contract replays are untouched by the feedback pass.
function refreshBits(gs) { refreshBitsOn(gs.ship, gs.bits, gs.tick) }
function refreshBitsOn(ship, bits, tick) {
    for (let i = 0; i < bits.length; i++) {
        const p = bitPosAt(ship, bits, tick, i)
        bits[i].px = p.x; bits[i].py = p.y
        if (bits[i].flash > 0) bits[i].flash -= 1
    }
}

// Chain a bit to the hull — newest at the nose, the rest shoved down the
// line (the original's attach order). The fourth completes the shield.
function addBit(gs) { return addBitOn(gs, gs.ship, gs.bits, false) }
function addBitOn(gs, ship, bits, isWing) {
    if (bits.length >= 4) return false
    bits.unshift({ id: gs.nextId++ })
    refreshBitsOn(ship, bits, gs.tick)
    addScore(gs, 500)
    gs.events.push(bits.length === 4 ? (isWing ? 'wshield' : 'shield') : (isWing ? 'wbit' : 'bit'))
    return true
}

// #8024 the colony gives way where a slab rides: the slab IS the wall's
// buttress there — a wall piece would hang a second lip under the pilot's
// slab-skip and anchor it into the plate. Tested at chunk-spawn time and
// again from spawnSeg (a chunk may exist before its slab fires).
const slabOverlaps = (gs, x0, x1, top) => gs.enemies.some((e) =>
    e.kind === 'hullseg' && !e.wall && x0 < e.x + e.len && x1 > e.x &&
    (top ? e.y1 < (FIELD_TOP + FIELD_BOT) / 2 : e.y0 > (FIELD_TOP + FIELD_BOT) / 2))

// #8024 keep the colony ahead of the camera: wall chunks + the guns mounted
// on them. Pure world-x arithmetic — zero rng draws, ever (the stream law);
// the guns' cadences are tick arithmetic like the carriers' (#2818). Chunks
// are flat 32px bands (the slab's own language); the face breathes between
// chunks. Both faces are kept, minus the spans a slab owns.
export function spawnColony(gs) {
    if (gs.leg !== 1 || gs.camLock) return
    if (!gs.colony) {
        const start = gs.camX - COLONY.tail
        gs.colony = {
            cNext: Math.floor(start / COLONY.chunk) * COLONY.chunk,
            fNext: Math.floor(start / COLONY.chunk) * COLONY.chunk,
            tF: 88 + COLONY.turretF * Math.max(0, Math.ceil((start - 88) / COLONY.turretF)),
            tC: 176 + COLONY.turretC * Math.max(0, Math.ceil((start - 176) / COLONY.turretC)),
        }
    }
    const col = gs.colony
    const horizon = gs.camX + W + COLONY.lead
    while (col.cNext < horizon) {
        const x = col.cNext
        col.cNext += COLONY.chunk
        if (slabOverlaps(gs, x, x + COLONY.chunk, true)) continue // the ceiling slab owns this span
        gs.enemies.push({
            id: gs.nextId++, kind: 'hullseg', wall: 1,
            x, y0: -8, y1: colCeilY(x + COLONY.chunk / 2), len: COLONY.chunk,
            vx: 0, hp: Infinity, inv: Infinity,
        })
    }
    while (col.fNext < horizon) {
        const x = col.fNext
        col.fNext += COLONY.chunk
        if (slabOverlaps(gs, x, x + COLONY.chunk, false)) continue // the floor slab owns this span
        gs.enemies.push({
            id: gs.nextId++, kind: 'hullseg', wall: 1,
            x, y0: colFloorY(x + COLONY.chunk / 2), y1: H + 8, len: COLONY.chunk,
            vx: 0, hp: Infinity, inv: Infinity,
        })
    }
    // the guns: floor face and ceiling face, staggered, EMBEDDED in the band
    // (face ∓ gunIn) — fixtures of the wound; the muzzle clears the face by 3
    // px, the same standoff a slab turret's round gets
    while (col.tF < horizon) {
        const x = col.tF
        col.tF += COLONY.turretF
        if (slabOverlaps(gs, x - 8, x + 8, false)) continue
        const id = gs.nextId++
        gs.enemies.push({
            id, kind: 'turret', wall: 1, x, y: colFloorY(x) + COLONY.gunIn,
            face: -1, hp: 3, cd: 130 + ((id * 53) % 70), anim: 0, inv: 0, edgeUp: false,
        })
    }
    while (col.tC < horizon) {
        const x = col.tC
        col.tC += COLONY.turretC
        if (slabOverlaps(gs, x - 8, x + 8, true)) continue
        const id = gs.nextId++
        gs.enemies.push({
            id, kind: 'turret', wall: 1, x, y: colCeilY(x) - COLONY.gunIn,
            face: -1, hp: 3, cd: 130 + ((id * 53) % 70), anim: 0, inv: 0, edgeUp: true,
        })
    }
}

function spawnSeg(gs, cfg) {
    const id = gs.nextId++
    gs.enemies.push({
        id, kind: 'hullseg', x: gs.camX + W + 20, y0: cfg.y0, y1: cfg.y1, len: cfg.len,
        vx: 0, hp: Infinity, inv: Infinity,
    })
    const topSeg = cfg.y1 < (FIELD_TOP + FIELD_BOT) / 2   // slab hangs from the top?
    gs.enemies.push({
        id: gs.nextId++, kind: 'turret', on: id,
        x: gs.camX + W + 20 + 30 + Math.floor(rng(gs) * (cfg.len - 60)),
        y: topSeg ? cfg.y1 + 9 : cfg.y0 - 9,               // gun protrudes toward the open lane
        face: -1, hp: 3, cd: 60 + Math.floor(rng(gs) * 60), anim: 0, inv: 0,
        edgeUp: topSeg,
    })
    // #8024 the colony gives way where this slab rides — the slab IS the
    // wall's buttress there; a wall piece hanging a second lip under the
    // pilot's slab-skip would anchor it into the plate (the lip fight).
    const sx = gs.camX + W + 20
    gs.enemies = gs.enemies.filter((e) => {
        if (!e.wall) return true
        const e1 = e.kind === 'hullseg' ? e.x + e.len : e.x + 6
        return !(e.x < sx + cfg.len + 8 && e1 > sx - 8)
    })
}

function spawnPod(gs, y, missiles) {
    gs.enemies.push({
        id: gs.nextId++, kind: 'pod', x: gs.camX + W + 16, y,
        baseY: y, bob: rng(gs) * 4, hp: 6, cd: 90, shots: missiles,
        state: 'enter', vx: -0.9, inv: 0, anim: 0, anchorX: gs.camX + 252, hover: 0,
    })
}

// #2906 hot guns: while the Phase-1 core panics, its own onboard guns reload
// a quarter faster — the WHOLE ship reads urgent, not just the maw. Tempo
// only (reload gaps, never round speeds — the Contra fairness law); scoped to
// guns riding p1, so the fortress and rebuilt hulls keep their own clocks.
// The rng draw per turret shot is unchanged, so the tuned stream is untouched.
function hotGuns(gs, e) {
    return !!(gs.p1 && gs.p1.hot && e.on === 'p1')
}

// #10609 (scout round 28) — the arrival law. Every dreadnought spawns off the
// right edge (+150/+170) and slides in at 0.9 px/tick, and each of their fight
// clocks used to count from spawn: Phase-1's first maw gape opened at tick 140
// while the hull was still a silhouette off-screen (the gape window closed at
// ~320, the hull arrived at ~333 — the signature fight could be WON, or lost to
// the hull's guns, before the player ever saw it), Phase-2's first vent gaped
// at 130 against a ~267-tick arrival, and the tank's first volley at 180
// against ~233. Each clock below now counts only once the hull's face is in
// frame — the hull arrives, THEN it fights. The walk/stomp clocks keep running
// always (the approach is the drama); only the windows wait.
const p1Awake = (gs) => !!gs.p1 && gs.p1.dyingT <= 0 && gs.p1.x - gs.camX <= W - 40
const p2Awake = (gs) => !!gs.p2 && gs.p2.dyingT <= 0 && gs.p2.x - gs.camX <= W - 70
const dkAwake = (gs) => !!gs.dobk && gs.dobk.dyingT <= 0 && gs.dobk.x - gs.camX <= W - 60

function startPhase1(gs) {
    gs.camLock = true
    // the dreadnought's arrival clears the field: stray hull-plates and their
    // guns fall away (leaving them would freeze the station on a slab the lock ends)
    gs.enemies = gs.enemies.filter((e) => e.kind !== 'hullseg' && typeof e.on !== 'number' && !e.wall)
    gs.bullets.length = 0
    gs.missiles.length = 0
    const hx = gs.camX + 170   // hull face anchors mid-right of screen
    gs.p1 = {
        x: gs.camX + W + 150, targetX: hx, vx: -0.9,
        coreHp: Math.round(12 * gs.hpMul), coreMax: Math.round(12 * gs.hpMul),
        mouth: 'closed', mouthT: 140,          // first gape after 140 ticks
        dyingT: 0,
        hot: false, lockAt: gs.tick,          // #2901: desperation timer runs from the lock
        // #2906 juice (never hashed): hotAnn is the HUD ember voice's countdown
        // at ignition; spasm is the pre-panic hull twitch the telegraph writes.
        hotAnn: 0, spasm: 0,
    }
    // onboard guns ride the hull (on: 'p1')
    gs.enemies.push({ id: gs.nextId++, kind: 'turret', on: 'p1', ox: 50, oy: 52,
        x: gs.p1.x + 50, y: 52, face: -1, hp: 3, cd: 80, anim: 0, inv: 0, edgeUp: true })
    gs.enemies.push({ id: gs.nextId++, kind: 'turret', on: 'p1', ox: 95, oy: 196,
        x: gs.p1.x + 95, y: 196, face: -1, hp: 3, cd: 130, anim: 0, inv: 0, edgeUp: false })
    gs.enemies.push({ id: gs.nextId++, kind: 'pod', on: 'p1', ox: 44, oy: 172,
        x: gs.p1.x + 44, y: 172, baseY: 172, bob: 2, hp: 6, cd: 200, shots: 5,
        state: 'hold', vx: 0, inv: 0, anim: 0 })
}

// The PHASE-2 fortress (S3): the original's stage-1 twin hearts. Each core
// vents on its own clock (the stagger makes the double-gape a real window);
// a flank gun pair and a hunter battery ride the plating.
function startPhase2(gs) {
    gs.camLock = true
    gs.enemies = gs.enemies.filter((e) => e.kind !== 'hullseg' && typeof e.on !== 'number' && !e.wall)
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.p2 = {
        x: gs.camX + W + 170, targetX: gs.camX + 176, vx: -0.9,
        cores: gs.route === 1
            ? [ // #8493 the hidden road's fortress arrives mid-gape: vents already cycling
                { hp: Math.round(8 * gs.hpMul), max: Math.round(8 * gs.hpMul), mouth: 'open', mouthT: 70, enraged: false },
                { hp: Math.round(8 * gs.hpMul), max: Math.round(8 * gs.hpMul), mouth: 'opening', mouthT: 120, enraged: false },
              ]
            : [
            { hp: Math.round(8 * gs.hpMul), max: Math.round(8 * gs.hpMul), mouth: 'closed', mouthT: 130, enraged: false },
            { hp: Math.round(8 * gs.hpMul), max: Math.round(8 * gs.hpMul), mouth: 'closed', mouthT: 185, enraged: false },
        ],
        dyingT: 0, at: gs.tick,
        // #2835 offense/death: the mass sways (whole face, no rng — pure tick
        // sine), ports alternate the aimed 3-shot salvo (port 0 speaks first),
        // and the wreck walks port-to-port from the heart that fell LAST.
        port: 0, swayOff: 0, lastCore: -1, cascade: 380, flashT: 0, flashCi: 0,
    }
    gs.enemies.push({ id: gs.nextId++, kind: 'turret', on: 'p2', ox: 46, oy: 46,
        x: gs.p2.x + 46, y: 46, face: -1, hp: 4, cd: 90, anim: 0, inv: 0, edgeUp: true })
    gs.enemies.push({ id: gs.nextId++, kind: 'turret', on: 'p2', ox: 92, oy: 196,
        x: gs.p2.x + 92, y: 196, face: -1, hp: 4, cd: 150, anim: 0, inv: 0, edgeUp: false })
    gs.enemies.push({ id: gs.nextId++, kind: 'pod', on: 'p2', ox: 118, oy: 176,
        x: gs.p2.x + 118, y: 176, baseY: 176, bob: 2, hp: 7, cd: 220, shots: 4,
        state: 'hold', vx: 0, inv: 0, anim: 0 })
    gs.events.push('p2arrive')
}

// one core's vent cycle; an enraged core runs its clock at double speed.
// #2835: a port that gapes on ITS turn answers with a telegraphed 3-shot —
// the horn of the opening (30 ticks) is the warning, the salvo lands as the
// throat clears. Ports alternate volleys, so a double-gape means the OFF
// port sits quiet — pick your side of the face.
function fireSalvo(gs, ci) {
    const p2 = gs.p2
    const px = p2.x + 8, py = CORE_Y[ci] + p2.swayOff
    const tp = nearestPilot(gs, px, py)
    const base = Math.atan2(tp.y - py, tp.x - px)
    // #2951: the fan carries `volley` — sim truth the brains read. The rounds
    // fly straight once loosed, so the line they were aimed at stays a death
    // line until it crosses the station; the tag is how a brain knows WHICH
    // straight rounds to pre-dodge (hash unchanged: stateHash mixes positions).
    for (const off of [-0.18, 0, 0.18]) {
        gs.bullets.push({ id: gs.nextId++, x: px, y: py, vx: Math.cos(base + off) * 1.35, vy: Math.sin(base + off) * 1.35, volley: 1 })
    }
    p2.flashT = 7; p2.flashCi = ci
    gs.events.push('p2salvo')
}

function vent(core, gs, ci) {
    // #10609 arrival law: the vents count only once the core column (the face
    // + 60) is in frame — the first gape used to open off the right edge.
    if (!p2Awake(gs)) return
    core.mouthT -= core.enraged ? 2 : 1
    if (core.mouthT <= 0) {
        if (core.mouth === 'closed') { core.mouth = 'opening'; core.mouthT = 30; gs.events.push('p2open') }
        else if (core.mouth === 'opening') {
            core.mouth = 'open'; core.mouthT = 110
            if (gs.p2.port === ci) { fireSalvo(gs, ci); gs.p2.port = 1 - ci }
        }
        else if (core.mouth === 'open') { core.mouth = 'closing'; core.mouthT = 30 }
        else { core.mouth = 'closed'; core.mouthT = 150 + ((gs.tick * 7) % 50); gs.events.push('p2shut') }
    }
}

// Phase-1's wreck hands the convoy onward: the field resets, LEG 2 scrolls
// toward the twin-core fortress.
function startLeg2(gs) {
    gs.leg = 2
    gs.camX = 0
    gs.camLock = false
    gs.enemies.length = 0
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.shots.length = 0
    gs.caps.length = 0
    gs.pending.length = 0
    gs.schedule = scheduleFor(2, gs.loop)
    gs.banner = 0
    if (gs.pod && gs.pod.state === 'park') gs.pod.x = gs.camX + W - POD.parkPad
    if (gs.wing && gs.wing.pod && gs.wing.pod.state === 'park') gs.wing.pod.x = gs.camX + W - POD.parkPad
    gs.legAt = gs.tick
    gs.events.push('leg2')
}

// #8493 the fork opens with the heart's cascade: the disc turns at the gate
// where the hull locked. Zero rng, tick arithmetic — the straight road's
// stream never sees it unless the pilot flies into it.
export function openPortal(gs) {
    if (gs.portal || gs.route) return
    gs.portal = { t: 0, x: gs.camX + PORTAL.x, y: PORTAL.y }
}

// #8493 THE HIDDEN ROAD: the leg the hole leads to. The wound follows the
// convoy — slab bands with mounted guns ride the field, the crawler hunt from
// behind the left edge (the WEAR answer, #8117), a missile pod and a duelist
// stand the lane — and the fortress arrives mid-gape: its vents already
// cycling when it locks. Authored from the shelf's own spawners: new play,
// not new plumbing.
export const WAVES_ALT2 = [
    { at: 40, spawn: [
        { kind: 'larva', d: 0, y: 96 }, { kind: 'larva', d: 22, y: 142 },
        { kind: 'larva', d: 44, y: 70 }, { kind: 'larva', d: 66, y: 170 } ] },
    { at: 80, seg: { y0: FIELD_TOP, y1: 86, len: 150 } },
    { at: 150, rear: { y: 150 } },
    { at: 200, seg: { y0: 132, y1: FIELD_BOT, len: 150 }, fcap: 1 },
    { at: 260, spawn: [
        { kind: 'larva', d: 0, y: 60, dive: 1 }, { kind: 'larva', d: 16, y: 120 },
        { kind: 'larva', d: 32, y: 180, dive: 1 }, { kind: 'larva', d: 48, y: 96 } ] },
    { at: 300, pod: { y: 84, missiles: 2 } },
    { at: 340, rear: { y: 90 } },
    { at: 380, dlc: { y: 120 } },
    { at: 420, ocap: { y: 100 } },
    { at: 460, seg: { y0: FIELD_TOP, y1: 80, len: 130 }, spawn: [
        { kind: 'larva', d: 0, y: 150 }, { kind: 'larva', d: 20, y: 100 } ] },
]

export function scheduleForAlt2(loop) {
    if (Math.min(loop, RAMP.cap) < 1) return WAVES_ALT2.map((w, i) => ({ ...w, idx: i, fired: false }))
    const merged = [...WAVES_ALT2, ...(LOOP_EXTRA[1] || [])].sort((a, b) => a.at - b.at)
    return merged.map((w, i) => ({ ...w, idx: i, fired: false }))
}

// #8508 the hidden road's own bridgehead: the wound's field on the short run
// to its own gate — slab bands with mounted guns, the rear hunt, the standing
// duel, and an O capsule before the gate so the gambler arms up for the
// road's walk. Authored from the shelf's own spawners (the same law as
// WAVES_ALT2): new play, not new plumbing. Zero rng — the tuned stream stays
// exactly itself.
export const WAVES_ALT3 = [
    { at: 40, spawn: [
        { kind: 'larva', d: 0, y: 96 }, { kind: 'larva', d: 22, y: 150, dive: 1 },
        { kind: 'larva', d: 44, y: 70 }, { kind: 'larva', d: 66, y: 176, dive: 1 } ] },
    { at: 90, seg: { y0: FIELD_TOP, y1: 86, len: 150 } },
    { at: 150, rear: { y: 140 } },
    { at: 200, seg: { y0: 132, y1: FIELD_BOT, len: 150 }, fcap: 1 },
    { at: 250, dlc: { y: 110 } },
    { at: 290, ocap: { y: 110 } },
    { at: 315, rear: { y: 90 } },
]

export function scheduleForAlt3(loop) {
    if (Math.min(loop, RAMP.cap) < 1) return WAVES_ALT3.map((w, i) => ({ ...w, idx: i, fired: false }))
    const merged = [...WAVES_ALT3, ...(LOOP_EXTRA[2] || [])].sort((a, b) => a.at - b.at)
    return merged.map((w, i) => ({ ...w, idx: i, fired: false }))
}

// #9596 the second road — the wound's own country beyond the gate's fall:
// formation-first, corridor-heavy; the field fights as gardens and walls
// instead of lone hunters. Authored y/d only — zero rng, so the tuned stream
// of every seed stays where the cabinet put it.
export const WAVES_SECOND = [
    { at: 40, spawn: [   // the country opens in two staggered rows
        { kind: 'larva', d: 0, y: 78 }, { kind: 'larva', d: 18, y: 128 },
        { kind: 'larva', d: 36, y: 168 }, { kind: 'larva', d: 62, y: 96 },
        { kind: 'larva', d: 80, y: 146 }, { kind: 'larva', d: 98, y: 60, dive: 1 } ] },
    { at: 120, seg: { y0: FIELD_TOP, y1: 92, len: 140 } },
    { at: 155, seg: { y0: 138, y1: FIELD_BOT, len: 140, turret: 140 } },
    { at: 235, rear: { y: 140 } },
    { at: 285, spawn: [
        { kind: 'larva', d: 0, y: 110, dive: 1 }, { kind: 'larva', d: 14, y: 150 },
        { kind: 'larva', d: 28, y: 70 }, { kind: 'larva', d: 42, y: 120, dive: 1 } ], fcap: 1 },
    { at: 345, dlc: { y: 118 } },
    { at: 395, pod: { y: 92, missiles: 2 } },
    { at: 450, seg: { y0: FIELD_TOP, y1: 84, len: 150 }, spawn: [
        { kind: 'larva', d: 0, y: 150 }, { kind: 'larva', d: 22, y: 108 } ] },
    { at: 530, rear: { y: 96 } },
    { at: 580, spawn: [   // the last garden — dense, diving, under cover
        { kind: 'larva', d: 0, y: 64, dive: 1 }, { kind: 'larva', d: 16, y: 118 },
        { kind: 'larva', d: 32, y: 164, dive: 1 }, { kind: 'larva', d: 48, y: 92 },
        { kind: 'larva', d: 64, y: 138, dive: 1 } ], ocap: { y: 104 } },
    { at: 660, seg: { y0: 142, y1: FIELD_BOT, len: 160, turret: 160 } },
    { at: 720, spawn: [   // the road's send-off: one deep arc, then the clear
        { kind: 'larva', d: 0, y: 120 }, { kind: 'larva', d: 26, y: 88 },
        { kind: 'larva', d: 52, y: 152 } ] },
    // #9855 the second road's crystal: blue rides the send-off ahead of the M
    // capsule — a rebounding wave is the corridor country's own answer, and it
    // keeps sailing wall to wall. Authored y 96 (the 660 slab's top is 142 —
    // clear), zero rng, 700 < STAGE_END4.
    { at: 700, fcap: { y: 96, color: 'b' } },
    // #9855 the second road's own offer — the fourth item rides the send-off
    // above the last floor slab (top 142; y 110's bob low is 126, clear),
    // authored, zero rng, and 750 < STAGE_END4 so it fires before the clear.
    { at: 750, mcap: { y: 110 } },
    // #11116 stage 6 the strategy book's law: "there is always a bit to collect
    // before the boss" — the bit capsule rides the send-off behind the M, the
    // road's last offer (authored, zero rng, 775 < STAGE_END4 so it fires
    // before the lock; it drifts like its #9855 siblings).
    { at: 775, bcap: 1 },
]

export function scheduleForSecond(loop) {
    if (Math.min(loop, RAMP.cap) < 1) return WAVES_SECOND.map((w, i) => ({ ...w, idx: i, fired: false }))
    const merged = [...WAVES_SECOND, ...(LOOP_EXTRA[3] || [])].sort((a, b) => a.at - b.at)
    return merged.map((w, i) => ({ ...w, idx: i, fired: false }))
}

// #8508 the hidden road's leg 3: its own bridgehead — the road's own table
// and the road's sky (routeSky stays taken; the wound never reverts), ending
// at the road's own gate. Field, schedule and camera reset like the straight
// road's leg 3 did — only the road changes.
export function startLeg3Alt(gs) {
    gs.leg = 3
    gs.camX = 0
    gs.camLock = false
    gs.enemies.length = 0
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.shots.length = 0
    gs.caps.length = 0
    gs.pending.length = 0
    gs.schedule = scheduleForAlt3(gs.loop)
    gs.banner = 0
    gs.routeSky = 1 // #8508 the road's sky stays taken through the bridgehead
    if (gs.pod && gs.pod.state === 'park') gs.pod.x = gs.camX + W - POD.parkPad
    if (gs.wing && gs.wing.pod && gs.wing.pod.state === 'park') gs.wing.pod.x = gs.camX + W - POD.parkPad
    gs.legAt = gs.tick
    gs.events.push('leg3alt')
}

// #8493 the hidden road's leg 2: same lock, same fortress — but the field
// behind it is the wound's own and the sky is the road's own step.
export function startLeg2Alt(gs) {
    gs.leg = 2
    gs.camX = 0
    gs.camLock = false
    gs.enemies.length = 0
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.shots.length = 0
    gs.caps.length = 0
    gs.pending.length = 0
    gs.schedule = scheduleForAlt2(gs.loop)
    gs.banner = 0
    gs.routeSky = 1
    if (gs.pod && gs.pod.state === 'park') gs.pod.x = gs.camX + W - POD.parkPad
    if (gs.wing && gs.wing.pod && gs.wing.pod.state === 'park') gs.wing.pod.x = gs.camX + W - POD.parkPad
    gs.legAt = gs.tick
    gs.events.push('leg2alt')
}

// #2911: the fortress's wreck does not end the fight — the convoy presses on
// into the bridgehead (the arcade's Stage 2), where something enormous is
// waiting to walk. Field, schedule and camera reset like LEG 2 did.
function startLeg3(gs) {
    gs.leg = 3
    gs.camX = 0
    gs.camLock = false
    gs.enemies.length = 0
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.shots.length = 0
    gs.caps.length = 0
    gs.pending.length = 0
    gs.schedule = scheduleFor(3, gs.loop)
    gs.banner = 0
    if (gs.pod && gs.pod.state === 'park') gs.pod.x = gs.camX + W - POD.parkPad
    if (gs.wing && gs.wing.pod && gs.wing.pod.state === 'park') gs.wing.pod.x = gs.camX + W - POD.parkPad
    gs.legAt = gs.tick
    gs.events.push('leg3')
}

// THE GATE THAT WALKS (#2911): the Dobkeratops enters from off-screen right,
// plants itself at its station and the camera grinds to a halt. Zero rng:
// the walk, the stomp cycle and the reseal gaps are all tick arithmetic, and
// the volleys aim at live positions — the tuned stream of every seed ends the
// run exactly where it always did, just past a bigger graveyard.
function startDobk(gs) {
    gs.camLock = true
    gs.enemies = gs.enemies.filter((e) => e.kind !== 'hullseg' && typeof e.on !== 'number' && !e.wall)
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.dobk = {
        x: gs.camX + W + 150, targetX: gs.camX + DOBK.station, vx: -0.9,
        // #8508: on the taken road the gate wears its own flesh — the straight
        // road's pool is the same number it has always been.
        hp: Math.round((gs.route === 1 ? DOBK_ALT.hp : DOBK.hp) * gs.hpMul),
        max: Math.round((gs.route === 1 ? DOBK_ALT.hp : DOBK.hp) * gs.hpMul),
        mouth: 'closed', mouthT: DOBK.firstVolley + 30, // +30 = the opening window before volley one
        walkT: 0,          // stomp clock: runs always; footfalls mark it
        // #9191: the road's gate paces its bridgehead instead of planting —
        // it opens on the advance (dir -1) so the first beat never overlaps
        // the maw's opening window; the snap clock only runs on the retreat.
        pacing: gs.route === 1, dir: -1, snapT: DOBK_ALT.snapEvery,
        // #10195: the tail's own clock — the first rear lands after the maw's
        // first volley, so the pilot learns the throat before the whip
        whip: null, whipT: 260,
        // Round 18 (#10225): the tenant starts sealed — the throat is empty
        // until the first gape bares the head
        snakeExt: 0, snakeCried: 0,
        dyingT: 0, at: gs.tick, flashT: 0,
    }
    gs.events.push('dobkarrive')
}

// #11116 stage 1: THE CYST plants on the hidden road's leg-2 gate — the same
// camera lock the fortress answers on the straight road, the road's own fight
// instead. The wall seals the field from face to sky-floor; the clock counts
// from arrival; the eye runs its lid. Zero rng: the whole fight is tick
// arithmetic on the cyst's clocks, and the volleys aim at live positions.
export function startCyst(gs) {
    gs.camLock = true
    gs.enemies = gs.enemies.filter((e) => e.kind !== 'hullseg' && typeof e.on !== 'number' && !e.wall)
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.cyst = {
        x: gs.camX + CYST.face, // the face plane, pinned where the lock ended
        hp: Math.round(CYST.hp * gs.hpMul),
        max: Math.round(CYST.hp * gs.hpMul),
        t: CYST.timeout,        // the cabinet's clock — decremented per tick, never tick-based
        lid: 'closed', lidT: CYST.lid.closed,
        sortie: 0,              // the shaft rotation: the sortie's shaft is sortie % 4
        snake: { state: 'hide', pathT: 0, shotT: 0 },
        dyingT: 0, at: gs.tick, flashT: 0,
    }
    gs.events.push('cystarrive')
}

// #11116 the loop's own gate, both roads: the air-route fortress. Same grammar
// as the Cyst — the field clears, the camera locks, the mass stands at the
// face plane — but the door is the spout, not a lid: the eye is a bulb proud
// of the face that only opens while the spout RUNS (heating is the
// telegraph), the engines answer with shielded flame, and the face guns keep
// fixed phase-offset cadences. Zero rng in the whole fight: every clock is
// tick arithmetic on the spawn's own counters, gaps scaled by fireMul.
export function startWarship(gs) {
    gs.camLock = true
    gs.enemies = gs.enemies.filter((e) => e.kind !== 'hullseg' && typeof e.on !== 'number' && !e.wall)
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.warship = {
        x: gs.camX + WARSHIP.face, // the face plane, pinned where the lock ended
        hp: Math.round(WARSHIP.hp * gs.hpMul),
        max: Math.round(WARSHIP.hp * gs.hpMul),
        t: WARSHIP.timeout,        // the cabinet's clock — decremented per tick, never tick-based
        spout: 'shut', spoutT: WARSHIP.spout.shut,
        engines: [0, 0],           // per-mount clock: fires when % gap === i * engine.phase (mounts alternate, uneven gaps)
        turrets: [0, 0, 0, 0],     // per-mount clock: same grammar, wider phase, per-mount cd bump
        dyingT: 0, flashT: 0,
    }
    gs.events.push('warshiparrive')
}

// #11116 the road's escalator: the hidden road's leg-3 gate past loop 0. Same
// grammar as the Cyst and the Warship — the field clears, the camera locks, the
// mass stands at the face plane — but this is a STACK of three parts, each with
// its own hearts: the top's lid and the mid's vent are doors on their own
// cycles (the weak points ride inside, exposed only while the door runs), the
// belly is a close-range law (the plating only bleeds when the hull is close —
// the strategy book's "get close to the bottom section and unload everything",
// and #8117's flip-pod-to-the-back made geometry: tail-worn widens the window),
// and the final core — exposed once top AND mid fall — answers to charged shots
// alone ("destroyed by a charged shot from the front"; our shots fly right into
// a left-facing core, so "from the front" is the geometry). Zero rng: every
// clock is tick arithmetic on the spawn's own counters, gaps scaled by fireMul.
// Kill the core or run the clock out — both hand the run to the wound beyond,
// exactly as the gate's fall always has (#9199).
export function startCompiler(gs) {
    gs.camLock = true
    gs.enemies = gs.enemies.filter((e) => e.kind !== 'hullseg' && typeof e.on !== 'number' && !e.wall)
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.compiler = {
        x: gs.camX + COMPILER.face, // the face plane, pinned where the lock ended
        t: COMPILER.timeout,        // the cabinet's clock — decremented per tick, never tick-based
        top: { hp: Math.round(COMPILER.top.hp * gs.hpMul), max: Math.round(COMPILER.top.hp * gs.hpMul), lid: 'closed', lidT: COMPILER.top.lid.closed, flashT: 0 },
        mid: { hp: Math.round(COMPILER.mid.hp * gs.hpMul), max: Math.round(COMPILER.mid.hp * gs.hpMul), vent: 'closed', ventT: COMPILER.mid.vent.closed, turrets: [0, 0], flashT: 0 },
        bottom: { hp: Math.round(COMPILER.bottom.hp * gs.hpMul), max: Math.round(COMPILER.bottom.hp * gs.hpMul), turrets: [0, 0], flashT: 0 },
        coreAt: 0,                  // the tick the last weak point opened (0 = still sealed behind top+mid)
        coreHp: 0, coreMax: 0,      // the core's own hearts, its maximum beside them for the art's gauge
        dyingT: 0, flashT: 0, at: gs.tick,
    }
    gs.events.push('compilerarrive')
}

// #11116 stage 4: THE BELLMITE guards the heart on the finale approach — the
// cap loop's leg-3 gate. Same grammar as the Cyst and the Warship — the field
// clears, the camera locks — but the mass does not stand at a face plane: the
// core roams the locked field on its own erratic clock (bellmitePos — the one
// source of truth), the hide bleeds anywhere it is struck (DOBK's flesh law),
// and past half its pool the core races (the BEYOND precedent — the #1 run
// killer's law). Zero rng: the roam, the phases and the fire gaps are all tick
// arithmetic on the spawn's own counters. Kill the core or run the clock out —
// both open the road's chain, exactly as the gate's fall always has.
export function startBellmite(gs) {
    gs.camLock = true
    gs.enemies = gs.enemies.filter((e) => e.kind !== 'hullseg' && typeof e.on !== 'number' && !e.wall)
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.bellmite = {
        x: gs.camX + BELLMITE.homeX, // the roam's anchor, pinned where the lock ended
        t: BELLMITE.timeout,       // the cabinet's clock — decremented per tick, never tick-based
        roam: 0,                   // the roam's clock — holds while the mass coils
        phase: 'drift', phaseT: BELLMITE.drift,
        hp: Math.round(BELLMITE.hp * gs.hpMul),
        max: Math.round(BELLMITE.hp * gs.hpMul),
        raged: 0,
        dyingT: 0, flashT: 0, at: gs.tick,
    }
    gs.events.push('bellmitearrive')
}

// #11116 stage 5: DOPS RUSH — the loop's leg-1 gate. Same grammar as the
// Warship and the Bellmite — the field clears, the camera locks — but the gate
// is a WAVE, not a mass: ten hulking cubes drop their authored columns from
// above the sky's edge, dance the drop's row (the kill window — "each dop is
// destroyed with one charged shot"), then TURN on the hull (the telegraphed
// flare, then the hunt — "every dop is destroyed before it moves past you and
// becomes a threat"). Zero rng: the columns, the rows and every clock are tick
// arithmetic on the spawn's own counters, the drop gaps scaled by fireMul (the
// #11105 grammar). Clear the wave or run the clock out — both hand the run to
// leg 2 exactly as Phase-1's fall always did, and the fork follows the gate
// (#8493: the disc turns with the cascade, the road stays un-taken).
export function startDops(gs) {
    gs.camLock = true
    gs.enemies = gs.enemies.filter((e) => e.kind !== 'hullseg' && typeof e.on !== 'number' && !e.wall)
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.dops = {
        x: gs.camX + DOPS.homeX, // the columns' anchor, pinned where the lock ended
        t: DOPS.timeout,         // the cabinet's clock — decremented per tick, never tick-based
        cubes: DOPS.cols.map((off, i) => ({
            i,
            colX: gs.camX + DOPS.homeX + off, // the authored column, world px
            x: gs.camX + DOPS.homeX + off,
            y: -20,                         // the entrance — above the canvas; the drop rides in
            row: DOPS.rows[i],                // the authored dance row
            phase: 'wait',                    // wait -> drop -> dance -> turn -> hunt
            phaseT: DOPS.first + i * fireGap(gs, DOPS.gap), // the drop's own clock
            hp: Math.round(DOPS.hp * gs.hpMul),
            max: Math.round(DOPS.hp * gs.hpMul),
            dance: 0, flashT: 0,
        })),
        killed: 0, dyingT: 0, flashT: 0, at: gs.tick,
    }
    gs.events.push('dopsarrive')
}

// #11116 stage 6: BRONCO — the second road's clear. The road's end is no
// longer a bare stageClear: the camera locks where the send-off ended, the
// chutes come down and the mass stations at the right. The field clears and
// the clock starts — the same grammar as every gate in the roster, but the
// hand-over is the road's own: the mass's fall (or the clock running out —
// "the boss gives up") IS the clear (#9596's door, now guarded). The trash
// falls the chutes' columns between the hulls' station and the mass — the
// stream and the bits chew the curtain; the green boxes ride a wider net that
// includes the station's own column, and the brain's X-dodge is the answer.
export function startBronco(gs) {
    gs.camLock = true
    gs.enemies = gs.enemies.filter((e) => e.kind !== 'hullseg' && typeof e.on !== 'number' && !e.wall)
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.bronco = {
        x: gs.camX + BRONCO.homeX, // the station, pinned where the lock ended
        t: BRONCO.timeout,         // the roster's clock — per-tick, never tick-based
        elapsed: 0,                // the speed-up's own counter
        hp: Math.round(BRONCO.hp * gs.hpMul),
        max: Math.round(BRONCO.hp * gs.hpMul),
        phase: 'hide',             // hide -> flare -> open -> hide
        phaseT: BRONCO.first,      // the first flare's clock
        trash: [],                 // the rain — {x, y, vy}, the chutes' columns
        boxes: [],                 // the heavy fall — {x, y, vy}, the wider net
        trashT: BRONCO.first,      // the first trash drop's clock
        boxT: BRONCO.boxFirst,     // the first green box's clock
        trashN: 0,                 // the spawn counters — the columns rotate on them
        boxN: 0,
        flashT: 0, dyingT: 0, at: gs.tick,
    }
    gs.events.push('broncoarrive')
}

// #9199 the wound beyond the road's gate: the gate's fall does not end the
// taken road — the mass behind it wakes. Pinned deeper than the gate's
// station, it seals the field from sky to floor and breathes on a heart-beat
// clock. The field clears and the camera stays locked: the fight IS the stage
// now. Its death is the road's clear (the shared death train hands over).
export function startBeyond(gs) {
    gs.enemies.length = 0
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.dobk = {
        beyond: 1,
        x: gs.camX + DOBK_BEYOND.station,
        bodyTop: DOBK_BEYOND.top, bodyBot: DOBK_BEYOND.bot,
        hp: Math.round(DOBK_BEYOND.hp * gs.hpMul),
        max: Math.round(DOBK_BEYOND.hp * gs.hpMul),
        mouth: 'closed', mouthT: DOBK_BEYOND.firstRest,
        walkT: 0,       // the breath clock: runs always; the mass pulses on it
        flashT: 0, dyingT: 0,
        verb: BEYOND_ROT[0], beats: 1, raged: 0, at: gs.tick,
    }
    gs.banner = 0
    gs.events.push('beyondrise')
}

// #9596 the road forks again: the wound's fall does not end the taken road —
// a second road opens beyond it, the cabinet's whole other place. Its own sky
// (routeSky 2 — the ash-and-ember country), its own field language and its own
// clear at STAGE_END4. Route 0 never sees this door: the straight road's gate
// still clears byte for byte (#2911's law stands).
export function startSecondRoad(gs) {
    gs.leg = 4
    gs.camX = 0
    gs.camLock = false
    gs.enemies.length = 0
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.shots.length = 0
    gs.caps.length = 0
    gs.pending.length = 0
    gs.schedule = scheduleForSecond(gs.loop)
    gs.banner = 0
    gs.routeSky = 2 // #9596 the second road's own sky step
    if (gs.pod && gs.pod.state === 'park') gs.pod.x = gs.camX + W - POD.parkPad
    if (gs.wing && gs.wing.pod && gs.wing.pod.state === 'park') gs.wing.pod.x = gs.camX + W - POD.parkPad
    gs.legAt = gs.tick
    gs.events.push('secondroad')
}

// the maw's answer: a telegraphed fan of three fireballs aimed at the nearer
// hull, loose at 1.35 — and unlike every other round in the convoy these
// BOUNCE off the ceiling and floor, so the safe lane keeps moving (marked
// bounce: the draw layer trails them and the autopilot folds its predictions).
function fireDobk(gs) {
    const dk = gs.dobk
    const px = dk.x + 6, py = DOBK.mouthY
    const tp = nearestPilot(gs, px, py)
    const base = Math.atan2(tp.y - py, tp.x - px)
    for (const off of [-0.2, 0, 0.2]) {
        gs.bullets.push({ id: gs.nextId++, x: px, y: py, vx: Math.cos(base + off) * 1.35, vy: Math.sin(base + off) * 1.35, bounce: true })
    }
    dk.flashT = 7
    gs.events.push('dobkfire')
}

// #11116 stage 6 the mass's answer: a telegraphed fan of three rounds aimed at
// the nearer hull, loose at the flare's beat — "all trash and bullets will
// either sail past you or die to your force pod" (the safe spot's own law: the
// plug and the shield eat them, and the lane field folds them). No bounce: the
// ricochet is Dobkeratops' law, not the road's.
function fireBroncoFan(gs) {
    const bn = gs.bronco
    const px = bn.x + 6, py = BRONCO.openY
    const tp = nearestPilot(gs, px, py)
    const base = Math.atan2(tp.y - py, tp.x - px)
    for (const off of [-BRONCO.fanSpread, 0, BRONCO.fanSpread]) {
        gs.bullets.push({ id: gs.nextId++, x: px, y: py, vx: Math.cos(base + off) * BRONCO.fanSpeed, vy: Math.sin(base + off) * BRONCO.fanSpeed })
    }
    bn.flashT = 7
    gs.events.push('broncofire')
}

// #8508 the road's answer: five straight rounds at 1.5 in a wider fan — no
// ricochet, and NO tag the lane field skips: plain aimed lines, so both brains
// read the fan the way they read any inbound lane (#2951's slip is the
// fortress's own answer and stays the fortress's). The maw still telegraphs;
// the horn is still the law — the fan is wider and hotter, not quieter.
function fireDobkAlt(gs) {
    const dk = gs.dobk
    const px = dk.x + 6, py = DOBK.mouthY
    const tp = nearestPilot(gs, px, py)
    const base = Math.atan2(tp.y - py, tp.x - px)
    for (const off of DOBK_ALT.fan) {
        gs.bullets.push({ id: gs.nextId++, x: px, y: py, vx: Math.cos(base + off) * DOBK_ALT.fanSpeed, vy: Math.sin(base + off) * DOBK_ALT.fanSpeed })
    }
    dk.flashT = 7
    gs.events.push('dobkfire')
}

// #9191 the retreat snap: two aimed rounds — faster than the fan (2.1), no
// ricochet, no tag the lane field skips — fired only while the gate walks back
// onto its station. The maw still telegraphs the fan on its own clock; the
// snap is the pace's own answer, a second verb on the retreat half of the beat.
function fireDobkSnap(gs) {
    const dk = gs.dobk
    const px = dk.x + 6, py = DOBK.mouthY
    const tp = nearestPilot(gs, px, py)
    const base = Math.atan2(tp.y - py, tp.x - px)
    for (const off of [-0.06, 0.06]) {
        gs.bullets.push({ id: gs.nextId++, x: px, y: py, vx: Math.cos(base + off) * DOBK_ALT.snapSpeed, vy: Math.sin(base + off) * DOBK_ALT.snapSpeed })
    }
    dk.flashT = 7
    gs.events.push('dobkfire')
}

// #10195 the crack's answer: eight rounds loosed at the impact column — every
// vx negative (the lane field's forward read, the same grammar the maw's fan
// rides), speeds and drifts authored so the fan covers a band a lane can still
// thread. It flies LEFT only: the pocket between the impact column and the
// hull face never sees a round, so "move forward to avoid the tail whip" is
// geometry, not a hint. No rng — the spread is an authored table.
const DOBK_WHIP_VY = [0.35, -0.3, 0.15, -0.45, 0.45, -0.1, 0.25, -0.35]
function fireDobkWhip(gs) {
    const dk = gs.dobk
    const ix = dk.x + DOBK.whipReachX, iy = DOBK.whipY
    for (let i = 0; i < 8; i++) {
        gs.bullets.push({ id: gs.nextId++, x: ix, y: iy, vx: -1.0 - i * 0.17, vy: DOBK_WHIP_VY[i] })
    }
    gs.events.push('dobkimpact')
}

// #9199 the mass's own language — three verbs on the heart-beat:
//  ring:  the heart exhales a full circle of spores; the left half is the
//         dodge, the right half the horizon eating it.
//  wave:  a wall of spore striding left with ONE authored gap in it — be in
//         the gap when it passes. The hull is four pixels tall and the wall's
//         dots are six apart, so between the dots there is no through.
//  lance: three fast lines at the nearer hull — read them or outrun them.
// The mass does not miss twice on purpose: the lances re-aim every beat.
function fireBeyond(gs, verb, hot) {
    const dk = gs.dobk
    const px = dk.x + 12, py = DOBK.mouthY
    if (verb === 'ring') {
        for (let i = 0; i < 12; i++) {
            const a = (Math.PI * 2 * i) / 12
            gs.bullets.push({ id: gs.nextId++, x: px, y: py, vx: Math.cos(a) * DOBK_BEYOND.ringSpeed, vy: Math.sin(a) * DOBK_BEYOND.ringSpeed, ring: 1 })
        }
    } else if (verb === 'wave') {
        // the gap's centre drifts on tick arithmetic — authored, not rolled
        const span = FIELD_BOT - FIELD_TOP
        const gapC = FIELD_TOP + 34 + ((Math.sin(gs.tick / 80) + 1) / 2) * (span - 68)
        for (let y = FIELD_TOP + 4; y <= FIELD_BOT - 4; y += 6) {
            if (Math.abs(y - gapC) < DOBK_BEYOND.gapHalf) continue
            gs.bullets.push({ id: gs.nextId++, x: dk.x - 4, y, vx: -DOBK_BEYOND.waveSpeed, vy: 0, wave: 1 })
        }
    } else {
        const tp = nearestPilot(gs, px, py)
        const base = Math.atan2(tp.y - py, tp.x - px)
        const sp = hot ? DOBK_BEYOND.lanceSpeedFast : DOBK_BEYOND.lanceSpeed
        for (const off of [-0.07, 0, 0.07]) {
            gs.bullets.push({ id: gs.nextId++, x: px, y: py, vx: Math.cos(base + off) * sp, vy: Math.sin(base + off) * sp, lance: 1 })
        }
    }
    dk.flashT = 7
    gs.events.push('dobkfire')
}

// #9199 the heart-beat: the mass sleeps (sealed hide), telegraphs (the
// fissure opens — the rim glints like every maw in the wound), gapes (its
// verb answers) and seals again. The rotation turns on the authored list —
// ring, wave, lance — and past half its pool the heart RACES: shorter sleep,
// shorter gape, hotter lances. The rage flag fires once, on the crossing.
function beyondBeat(gs, dk) {
    dk.walkT += 1
    if (dk.flashT > 0) dk.flashT -= 1
    const hot = dk.hp <= dk.max / 2
    if (hot && !dk.raged) { dk.raged = 1; gs.events.push('beyondrage') }
    // #10609 arrival law: the throat's volley clock waits for the walk-in —
    // the first volley used to land while the tank was still off the edge.
    if (dkAwake(gs)) {
        dk.mouthT -= 1
        if (dk.mouthT <= 0) {
            if (dk.mouth === 'closed') { dk.mouth = 'opening'; dk.mouthT = 26; gs.events.push('dobkopen') }
            else if (dk.mouth === 'opening') { dk.mouth = 'open'; dk.mouthT = hot ? DOBK_BEYOND.openTFast : DOBK_BEYOND.openT; fireBeyond(gs, dk.verb, hot) }
            else if (dk.mouth === 'open') { dk.mouth = 'closing'; dk.mouthT = 18; gs.events.push('dobkshut') }
            else {
                dk.mouth = 'closed'; dk.mouthT = hot ? DOBK_BEYOND.restTFast : DOBK_BEYOND.restT
                dk.verb = BEYOND_ROT[dk.beats % 3]; dk.beats += 1 // the rotation turns; no rng
            }
        }
    }
}

// ---- death / clear ---------------------------------------------------------

// One law per hull (S4): a hit kills, the attached shell burns, the chain
// comes off. host === gs is seat one (lives on gs.lives, timer on gs.dyingT);
// gs.wing carries its own pool, timer, pod and bits.
function killShip(gs, s, host, why) {
    if (s.dead || s.inv > 0 || gs.mode !== 'play') return false
    s.dead = true
    const wing = host !== gs
    if (wing) { s.dyingT = CFG.dying; host.lives -= 1; gs.lastWreckX = s.x; gs.lastWreckY = s.y }
    else { gs.dyingT = CFG.dying; gs.lives -= 1 }
    gs.events.push(wing ? 'wingdie' : 'die')
    gs.lastDeath = why
    // an attached shell burns with its pilot; one parked out front survives
    if (host.pod && host.pod.state === 'attached') host.pod = null
    // the bit chain is power armour — it comes off with the pilot (S3)
    if (host.bits.length) { host.bits.length = 0; gs.events.push(wing ? 'wbitslost' : 'bitslost') }
    // #2919 the options are power armour too — they burn with their pilot,
    // #2925 mid-flight drones included (a wreck never keeps the throw either)
    if (s.opts) { s.opts = null; gs.events.push(wing ? 'woptslost' : 'optslost') }
    return true
}
const killWing = (gs, s, why) => killShip(gs, s, s, why)

function respawn(gs) {
    gs.ship = makeShip()
    gs.ship.x = gs.camX + 34
    gs.ship.y = 120
}

// the wing returns under the same mercy, on the opposite side of seat one
function respawnWing(gs) {
    const w = gs.wing
    const s = gs.ship
    const fresh = makeShip()
    fresh.x = gs.camX + 26
    fresh.y = clamp((s.dead || s.out ? 120 : s.y) < 120 ? 164 : 76, FIELD_TOP + 8, FIELD_BOT - 8)
    Object.assign(w, fresh) // lives / human / out stay on the seat object
    w.wearHeld = false // #8148 the edge-detector comes home with the hull — a stale press must not eat the first WEAR
    w.aHeld = false // #9087 the FIRE detector comes home too — a stale hold must not eat seat two's first press
    gs.events.push('wingin')
}

// GAME OVER only when both tickets burn (S4): solo semantics preserved —
// gs.wing null means seat two never existed.
function seatsGone(gs) {
    const p1 = gs.ship.out || (gs.ship.dead && gs.dyingT <= 0 && gs.lives <= 0)
    if (!p1) return false
    if (!gs.wing) return true
    const w = gs.wing
    return w.out || (w.dead && w.dyingT <= 0 && w.lives <= 0)
}

// Bydo guns take the NEAREST live hull (S4) — no wing, same old target range.
function nearestPilot(gs, x, y) {
    const s = gs.ship
    if (!gs.wing) return s
    const dp = s.dead || s.out ? Infinity : Math.hypot(s.x - x, s.y - y)
    const dw = gs.wing.dead || gs.wing.out ? Infinity : Math.hypot(gs.wing.x - x, gs.wing.y - y)
    return dw < dp ? gs.wing : s
}

function addScore(gs, n) {
    gs.score += n
    if (gs.score >= gs.next1up) { gs.lives += 1; gs.next1up += CFG.oneUpEvery; gs.events.push('1up') }
    if (gs.score > gs.hi) gs.hi = gs.score
}

function stageClear(gs) {
    gs.mode = 'clear'
    gs.cleared = true
    gs.banner = CFG.clearHold
    addScore(gs, 5000)
    gs.events.push('clear')
}

function loopStage(gs) {
    gs.mode = 'play'
    gs.camX = 0
    gs.camLock = false
    gs.enemies.length = 0
    gs.colony = null // #8024 the colony re-opens with the loop's leg 1
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.shots.length = 0
    gs.caps.length = 0
    gs.pending.length = 0
    gs.p1 = null
    gs.p2 = null
    gs.dobk = null
    gs.cyst = null
    gs.warship = null // #11116 the loop's own gate resets with the loop
    gs.compiler = null // #11116 the road's escalator resets with the loop
    gs.bellmite = null // #11116 stage 4: the heart's guard resets with the loop
    gs.dops = null // #11116 stage 5: the loop's leg-1 gate resets with the loop
    gs.bronco = null // #11116 stage 6: the road's clear resets with the loop
    // #11105 the cabinet's loop law, the armament half (shmups.wiki
    // R-Type/Strategy, Basic Strategy): "Complete it the first time and you
    // restart the game at a higher difficulty level, losing your force if you
    // have it." Both seats' shells come off whatever state they held — the
    // blue capsule rides the loop's schedule (scheduleFor merges the base
    // table), so the Force is re-earned, not gone. #7360 closed the scroll +
    // hearts half; this closes the rest. Loop 0 never passes through here.
    if (gs.pod) { gs.pod = null; gs.events.push('forcelost') }
    if (gs.wing && gs.wing.pod) { gs.wing.pod = null; gs.events.push('wingforcelost') }
    gs.leg = 1
    // #7360 the fleet closes ranks: the loop count climbs, the ramp re-resolves
    // (scroll, hearts, merged schedule) and the clear banner answers with the
    // loop's voice. Loop 0 never passes through here.
    gs.loop += 1
    escalate(gs)
    gs.loopAt = gs.tick
    gs.events.push('loopin')
    gs.waveIdx = 0
    gs.banner = 0
    // #2980 — a dark seat gets a free life at the loop: the partner's carry
    // pays its fare. The pilot who stayed flying brings the other one back —
    // one ticket, naked hull, fresh mercy, human flag as it left. Both pools
    // burned pays nothing: that run ended honestly. Solo (wing null) never
    // enters either branch, so the S1–S3 streams are byte-identical.
    if (gs.wing && gs.lives <= 0 && !gs.wing.out && gs.wing.lives > 0) {
        gs.lives = 1
        gs.events.push('p1back')
        gs.seatAnn = 80; gs.seatIn = 1 // juice: the HUD names the return (never hashed)
    }
    if (gs.wing && gs.lives > 0 && (gs.wing.out || gs.wing.lives <= 0)) {
        gs.wing.lives = 1
        gs.wing.out = false // the dark flag comes off with the ticket — the hull re-seats below
        gs.events.push('wingback') // 'winglost' rang it dark; this rings it home
        gs.seatAnn = 80; gs.seatIn = 2
    }
    if (gs.lives > 0) respawn(gs) // (S4) a seat stays dark only when nobody carried it
    else gs.ship.dead = true
    gs.ship.inv = CFG.respawnIFrames
    if (gs.pod) { gs.pod.state = 'attached'; gs.pod.x = podHomeX(gs.ship, gs.pod); gs.pod.y = gs.ship.y } // #8117: it comes home to the worn end
    // seat two carries (S4): tickets carry, the hull re-seats beside the leader
    if (gs.wing && !gs.wing.out && gs.wing.lives > 0) {
        const fresh = makeShip()
        fresh.x = gs.camX + 26
        fresh.y = 76
        Object.assign(gs.wing, fresh)
        gs.wing.wearHeld = false // #8148 the loop re-seats the detector too
        gs.wing.aHeld = false // #9087 …and the FIRE detector with it
        if (gs.wing.pod) { gs.wing.pod.state = 'attached'; gs.wing.pod.x = podHomeX(fresh, gs.wing.pod); gs.wing.pod.y = fresh.y } // #8148: it comes home to the worn end
    }
    // the loop re-runs Walnuts-style: score and lives carry, the arm stays
}

// #7372 item 4 — THE FINAL HEART: the cap's tank stopped, so the clear
// banner expires into the curtain instead of the loop. The field empties —
// the fleet is broken — and the sequence owns the frame: clear, ride home,
// card. The run's economy is done: the score is final, and the hull that
// reached the curtain flies it home (mercy on a dying seat — the cabinet's
// ending never asks for lives).
function finale(gs) {
    gs.mode = 'ending'
    gs.enemies.length = 0
    gs.bullets.length = 0
    gs.missiles.length = 0
    gs.shots.length = 0
    gs.caps.length = 0
    gs.pending.length = 0
    gs.dobk = null
    gs.cyst = null
    gs.warship = null // #11116 the gate resets with every run-scene reset
    gs.compiler = null // #11116 the road's escalator resets with every run-scene reset
    gs.bellmite = null // #11116 stage 4: the guard resets with every run-scene reset
    gs.dops = null // #11116 stage 5: the cubes reset with every run-scene reset
    gs.bronco = null // #11116 stage 6: the mass resets with every run-scene reset
    gs.camLock = false
    if (gs.ship.dead) { gs.ship.dead = false; gs.ship.inv = 999 }
    if (gs.pod) { gs.pod.state = 'attached'; gs.pod.x = podHomeX(gs.ship, gs.pod); gs.pod.y = gs.ship.y } // #8117: it comes home to the worn end
    gs.finale = { t: 0, done: false }
    gs.events.push('finale')
}

// #7717 the cabinet's second chance: when both pools burn the shell opens a
// CONTINUE window before the curtain falls (#7364's shape in this engine).
// Taking it re-opens the leg the convoy fell on — the bank refills to the full
// three on both seats, the gear strips the way a wreck strips it, and the score
// carries exactly as a cabinet carries it. The run never rewinds to leg 1: the
// arcade put you back where you died. Zero rng by construction — the reset reads
// the leg and the loop, never gs.rng, so the tuned streams stay themselves.
export function continueRun(gs) {
    gs.mode = 'play'
    // the field resets to the head of the leg the run fell on
    // #8508 the taken road re-opens as the taken road — once the disc is
    // swallowed the run stays on it, CONTINUE included (#8493's own law: the
    // road stays taken for the run; the leg-2 branch closes the same hole the
    // hidden road's continue had been re-opening the straight table).
    if (gs.leg === 3) { if (gs.route === 1) startLeg3Alt(gs); else startLeg3(gs) }
    else if (gs.leg === 2) { if (gs.route === 1) startLeg2Alt(gs); else startLeg2(gs) }
    else {
        gs.camX = 0
        gs.camLock = false
        gs.enemies.length = 0
        gs.colony = null // #8024 the colony re-opens where the run fell
        gs.bullets.length = 0
        gs.missiles.length = 0
        gs.shots.length = 0
        gs.caps.length = 0
        gs.pending.length = 0
        gs.schedule = scheduleFor(1, gs.loop)
        gs.banner = 0
        gs.legAt = gs.tick
        gs.events.push('leg1')
    }
    gs.p1 = null
    gs.p2 = null
    gs.dobk = null
    gs.cyst = null
    gs.warship = null // #11116 the gate resets with the continue
    gs.compiler = null // #11116 the road's escalator resets with the continue
    gs.bellmite = null // #11116 stage 4: the guard resets with the continue
    gs.dops = null // #11116 stage 5: the cubes reset with the continue
    gs.bronco = null // #11116 stage 6: the mass resets with the continue
    // both seats return whole: the full bank, fresh mercy, stripped gear
    gs.lives = CFG.lives
    gs.bombs = CFG.bombs // #8854 the second chance pays: the purse refills (death never did)
    gs.ship = makeShip()
    gs.ship.x = gs.camX + 34
    gs.ship.y = 120
    gs.pod = null
    gs.bits.length = 0
    if (gs.wing) {
        const fresh = makeWing(gs)
        fresh.human = gs.wing.human
        Object.assign(gs.wing, fresh)
        gs.wing.x = gs.camX + 26
        gs.wing.y = 164
    }
    gs.events.push('contgo')
}

// ---- the step --------------------------------------------------------------

export function step(gs, pad, pad2) {
    gs.events.length = 0
    if (gs.mode === 'gameover') return
    gs.tick += 1

    if (gs.mode === 'clear') {
        gs.blasts.length = 0 // #8854 the banner screen never wears a frozen ring
        gs.banner -= 1
        // #7372 item 4 — below the cap the loop still runs; AT the cap the
        // banner expires into the curtain: the campaign's last heart was the
        // escalation cap's, and the cabinet ends on it.
        if (gs.banner <= 0) { if (gs.loop >= RAMP.cap) finale(gs); else loopStage(gs) }
        return
    }

    // #7372 item 4 — the curtain: three beats on one clock, zero rng. The
    // shell draws it; the sim keeps time and flies the convoy home.
    if (gs.mode === 'ending') {
        const f = gs.finale
        f.t += 1
        if (f.t === FINALE.clear) gs.events.push('finalehome')
        if (f.t > FINALE.clear && f.t <= FINALE.clear + FINALE.home) {
            gs.camX += 2.2 // the ride home: the world drifts right into the dawn
            const s = gs.ship
            s.x = gs.camX + 60
            s.y += (76 - s.y) * 0.02
            if (gs.pod) { gs.pod.state = 'attached'; gs.pod.x = podHomeX(s, gs.pod); gs.pod.y = s.y } // #8117: the worn end rides home too
            const w = gs.wing
            if (w && !w.out && !w.dead) {
                w.x = s.x + 26; w.y = s.y + 18
                if (w.pod) { w.pod.state = 'attached'; w.pod.x = w.x + POD.noseX; w.pod.y = w.y }
            }
        }
        if (f.t >= FINALE.total && !f.done) { f.done = true; gs.events.push('finaledone') }
        return
    }

    // --- dying pause: the wreck hangs, then mercy or curtain. In co-op the
    // living partner keeps working — the world only stands still when BOTH
    // cockpits hang (solo semantics byte-identical: wing null ⇒ frozen).
    if (gs.ship.dead) {
        gs.dyingT -= 1
        const wc = !!gs.wing && !gs.wing.out && gs.wing.lives > 0
        runWorld(gs, pad, !wc, pad2)
        if (gs.dyingT <= 0) {
            if (gs.lives > 0) respawn(gs)
            else if (!gs.ship.out) {
                gs.ship.out = true // dark seat: the wing carries the run
                // #8757: the burn-out names itself — every other seat transition
                // speaks (wingin/winglost/wingback/p1back), but seat one's own
                // dark ride was silent: no event, no voice, no word. Ring it —
                // once (this branch re-runs while the hull stays dead), and only
                // while there is still someone to carry (solo has nobody).
                if (gs.wing && !gs.wing.out && gs.wing.lives > 0) gs.events.push('seatdark')
            }
        }
        if (gs.mode === 'play' && seatsGone(gs)) { gs.mode = 'gameover'; gs.blasts.length = 0 } // #8854 the over card never wears a frozen ring
        return
    }

    runWorld(gs, pad, false, pad2)
    if (gs.mode === 'play' && seatsGone(gs)) { gs.mode = 'gameover'; gs.blasts.length = 0 } // #8854
}

function runWorld(gs, pad, frozen, pad2) {
    const s = gs.ship
    const sAlive = !s.dead // S4: seat one may hang while the wing works
    const bPress = !!pad.b && !gs.bHeld   // POD button is edge-triggered
    gs.bHeld = !!pad.b
    const wearPress = !!pad.wear && !gs.wearHeld // #8117 WEAR is a press-verb like POD
    gs.wearHeld = !!pad.wear
    // #9087 FIRE answers the press on the stream arms: the hold that drinks
    // charge suppresses the stream — the original's trade-off, restored
    const aPress = !!pad.a && !gs.aHeld
    gs.aHeld = !!pad.a
    // #8854 BOMB is a press-verb like POD too — the cabinet's second button.
    // One press spends one bomb and opens the burst at the hull's position;
    // an empty purse is silent (the click has no blast behind it).
    const bombPress = !!pad.bomb && !gs.bombHeld
    gs.bombHeld = !!pad.bomb
    if (!frozen && bombPress && gs.bombs > 0 && !s.dead) {
        gs.bombs -= 1
        gs.blasts.push({ x: s.x, y: s.y, age: 0, r: 0, hit: [], p1: false, dk: false })
        gs.events.push('bomb')
    }
    // #8854 the burst itself: the ring grows from the detonation, erasing
    // enemy fire inside it every tick, one-shotting soft bodies and chipping
    // armour a flat bite — the hull-segments' Infinity armour eats it like it
    // eats shots, and the gond's ring law stands (bombs are fire, and the
    // ring only ever stopped the vulcan stream). The first dread feels the
    // burst anywhere on the field — the cabinet's bombs hit the boss wherever
    // it stands — while Phase-2's vent law stays untouched: its plating eats
    // everything, bombs included. Every body is hit at most once per burst.
    for (let i = gs.blasts.length - 1; i >= 0; i--) {
        const bl = gs.blasts[i]
        bl.age += 1
        bl.r = Math.min(CFG.bombR, Math.round((bl.age * CFG.bombR) / CFG.bombT))
        if (bl.age > CFG.bombT + CFG.bombFade) { gs.blasts.splice(i, 1); continue }
        const near = (x, y) => (x - bl.x) ** 2 + (y - bl.y) ** 2 <= bl.r * bl.r
        for (let j = gs.bullets.length - 1; j >= 0; j--) {
            if (near(gs.bullets[j].x, gs.bullets[j].y)) gs.bullets.splice(j, 1)
        }
        for (let j = gs.missiles.length - 1; j >= 0; j--) {
            if (near(gs.missiles[j].x, gs.missiles[j].y)) gs.missiles.splice(j, 1)
        }
        for (let m = gs.enemies.length - 1; m >= 0; m--) {
            const e = gs.enemies[m]
            if (e.hp === undefined || !isFinite(e.hp) || bl.hit.includes(e.id)) continue
            if (!near(e.x, e.y)) continue
            bl.hit.push(e.id)
            if (e.kind === 'gond') {
                e.hp -= CFG.bombChip
                if (e.hp <= 0) { e.hp = 0; e.dyingT = GOND.die; addScore(gs, GOND.score); gs.events.push('gondkill') }
                continue
            }
            e.hp = e.hp <= 2 ? 0 : e.hp - CFG.bombChip // soft bodies die outright; armour takes the flat bite
            if (e.hp <= 0) {
                gs.enemies.splice(m, 1)
                addScore(gs, e.kind === 'larva' ? 100 : e.kind === 'turret' ? 200 : e.kind === 'bitpod' ? 400 : e.kind === 'sting' ? STING.score : e.kind === 'crawler' ? CRAWL.score : 300)
                gs.events.push('boom')
                if (e.kind === 'bitpod') releaseBits(gs, e) // #2835: the cargo breaks loose here too
                else if (e.kind === 'crawler') releaseCrawl(gs, e) // #11466: the armour pays its cargo
            }
        }
        const p1 = gs.p1
        if (p1 && p1.dyingT === 0 && !bl.p1) {
            bl.p1 = true
            p1.coreHp -= CFG.bombChip
            gs.events.push('corehit')
            if (p1.coreHp <= 0) {
                p1.dyingT = 170
                openPortal(gs) // #8493 the fork opens with the death cascade — the bomb's kill opens it too
                addScore(gs, 2000)
                gs.events.push('bigboom')
                gs.enemies = gs.enemies.filter((e) => !(e.on === 'p1'))
                gs.bullets.length = 0
                gs.missiles.length = 0
            }
        }
        const dk = gs.dobk
        if (dk && dk.dyingT === 0 && !bl.dk) {
            bl.dk = true
            dk.hp -= CFG.bombChip
            dk.flashT = 4
            gs.events.push('dobkhurt')
            if (dk.hp <= 0) {
                dk.hp = 0
                dk.dyingT = 240
                addScore(gs, 2500)
                gs.events.push(dk.beyond ? 'beyonddie' : 'dobkdie', 'bigboom') // #9199: the mass dies in its own voice
                gs.bullets.length = 0
                gs.missiles.length = 0
            }
        }
        const cy = gs.cyst
        if (cy && cy.dyingT === 0 && !bl.cy) { // #11116: the blast is a different verb — it bites the eye whatever the lid says
            bl.cy = true
            cy.hp -= CFG.bombChip
            cy.flashT = 4
            gs.events.push('cysthurt')
            if (cy.hp <= 0) {
                cy.hp = 0
                cy.dyingT = 240
                addScore(gs, CYST.score)
                gs.events.push('cystdie', 'bigboom')
                gs.bullets.length = 0
                gs.missiles.length = 0
            }
        }
        const wsv = gs.warship
        if (wsv && wsv.dyingT === 0 && !bl.ws) { // #11116: same law — the blast bites the bulb whatever the spout says
            bl.ws = true
            wsv.hp -= CFG.bombChip
            wsv.flashT = 4
            gs.events.push('warshiphurt')
            if (wsv.hp <= 0) {
                wsv.hp = 0
                wsv.dyingT = 240
                addScore(gs, WARSHIP.score)
                gs.events.push('warshipdie', 'bigboom')
                gs.bullets.length = 0
                gs.missiles.length = 0
            }
        }
        const cpv = gs.compiler
        if (cpv && cpv.dyingT === 0 && !bl.cp) { // #11116: the blast is a different verb again — it bites the stack's first standing segment whatever the door or the range says (the Cyst's precedent, extended to three parts). The core is EXEMPT: the last weak point's law is absolute — charged shots or nothing, and a bomb is not a charged shot.
            bl.cp = true
            if (cpv.top.hp > 0) {
                cpv.top.hp -= CFG.bombChip
                cpv.top.flashT = 4
                gs.events.push('compilerhurt')
                if (cpv.top.hp <= 0) { cpv.top.hp = 0; addScore(gs, COMPILER.segScore); gs.events.push('compilerseg', 'boom') }
            } else if (cpv.mid.hp > 0) {
                cpv.mid.hp -= CFG.bombChip
                cpv.mid.flashT = 4
                gs.events.push('compilerhurt')
                if (cpv.mid.hp <= 0) { cpv.mid.hp = 0; addScore(gs, COMPILER.segScore); gs.events.push('compilerseg', 'boom') }
            } else if (cpv.bottom.hp > 0) {
                cpv.bottom.hp -= CFG.bombChip
                cpv.bottom.flashT = 4
                gs.events.push('compilerhurt')
                if (cpv.bottom.hp <= 0) { cpv.bottom.hp = 0; addScore(gs, COMPILER.segScore); gs.events.push('compilerseg', 'boom') }
            }
        }
        // vs the cubes (#11116 stage 5): the ring bites the soft bodies — a
        // cube's 2 hearts fall to the bombChip 5 outright (the soft-body law),
        // every body hit at most once per burst (the grammar's own law)
        const dpv = gs.dops
        if (dpv && dpv.dyingT === 0 && !bl.dp) {
            bl.dp = true
            for (const c of dpv.cubes) {
                if (c.hp > 0 && near(c.x, c.y)) {
                    c.hp -= CFG.bombChip
                    c.flashT = 4
                    gs.events.push('dopshot')
                    if (c.hp <= 0) {
                        c.hp = 0
                        dpv.killed += 1
                        addScore(gs, DOPS.score)
                        gs.events.push('dopsdie', 'boom')
                    }
                }
            }
        }
    }
    // #2841 (S4 polish): a bare seat CALLS for the shell — pressing POD with no
    // pod of your own asks the wing to fly its spare over. Per-hull gear is still
    // the rule (no press, no hand-off); the original passed pods between pilots.
    if (!frozen && bPress && !gs.pod && gs.wing && !gs.wing.dead && !gs.wing.out && gs.wing.pod) gs.wing.pod.hand = true
    refreshBits(gs)
    refreshOptsOn(gs, gs.ship, gs.ship.dead) // #2919 orbs home onto seat one's mounts
    if (gs.optAnn > 0) gs.optAnn -= 1       // #2919 HUD voice (juice, never hashed)
    if (gs.grazeAnn > 0) gs.grazeAnn -= 1   // #2952 the dodge wink (juice, never hashed)
    if (gs.seatAnn > 0) gs.seatAnn -= 1     // #2980 the return wink (juice, never hashed)

    // --- camera: right only, ever; LEG 2 ends at the twin-core fortress,
    // LEG 3 (#2911) at the walking gate, LEG 4 (#9596) at the second road's
    // own clear
    if (!gs.camLock) {
        gs.camX += gs.scroll
        const end = gs.leg === 4 ? STAGE_END4 : gs.leg === 3 ? STAGE_END3 : gs.leg === 2 ? STAGE_END2 : STAGE_END
        if (gs.camX >= end) {
            gs.camX = end
            if (gs.leg === 4) startBronco(gs) // #11116 stage 6: the road's end is GUARDED — Bronco, the second road's clear, fights at the door; his fall (or the give-up) is the stageClear this line used to be
            else if (gs.leg === 3) { if (gs.loop >= RAMP.cap) startBellmite(gs); else if (gs.route === 1 && gs.loop >= 1) startCompiler(gs); else startDobk(gs) } // #11116: the cap's leg-3 approach is GUARDED — Bellmite, the heart's guard, falls first and opens the road's chain; below the cap the curtain law and the road's escalator stand byte for byte
            else if (gs.leg === 2) { if (gs.loop >= 1) startWarship(gs); else if (gs.route === 1) startCyst(gs); else startPhase2(gs) } // #11116: the loop's leg 2 is the Warship on both roads; loop 0 keeps each road's own gate
            else { if (gs.loop >= 1) startDops(gs); else startPhase1(gs) } // #11116 stage 5: the loop's leg 1 is the Dops Rush on both roads; loop 0 keeps the Phase-1 maw byte for byte
        }
    }
    if (s.x < gs.camX + 2) s.x = gs.camX + 2
    if (s.x > gs.camX + W - 10) s.x = gs.camX + W - 10
    // #11116: the cave wall is a barrier, not a grinder — the hull cannot
    // reach the rock. Clamped a hand's width short of the face: the open
    // bulb (screen 205..223) stays clear of the hull, and the orbit's head
    // (reaching screen 210) keeps the wall from being a safe hole. The clamp
    // holds through the wall's own fall — the rock is drawn until the road
    // hands over, so the rock is solid until the road hands over.
    if (gs.cyst && s.x > gs.cyst.x - 24) s.x = gs.cyst.x - 24
    if (gs.warship && s.x > gs.warship.x - 24) s.x = gs.warship.x - 24 // #11116: the hull stops the pilot as it stops the wing
    if (gs.compiler && gs.compiler.dyingT === 0 && s.x > gs.compiler.x - 24) s.x = gs.compiler.x - 24 // #11116: the stack stops the pilot — and the belly's close-range law is the autopilot's prize inside the clamp
    if (!frozen && sAlive && s.x - CFG.crushX <= gs.camX && killShip(gs, s, gs, 'crush')) return
    spawnColony(gs) // #8024 the colony breathes — leg 1's walls ride ahead of the camera

    // --- ship
    if (!frozen && sAlive) {
        const ms = CFG.shipSpeed + s.spd * CFG.speedStep // #2915 Speed Up: the stick answers quicker
        if (pad.left) s.x -= ms
        if (pad.right) s.x += ms
        if (pad.up) s.y -= ms
        if (pad.down) s.y += ms
        s.y = clamp(s.y, FIELD_TOP + 6, FIELD_BOT - 4)
        if (s.inv > 0) s.inv -= 1
        s.anim += 1
        gs.weaponName = s.weapon

        // fire / charge
        if (s.cd > 0) s.cd -= 1
        if (s.weapon === 'vulcan') {
            if (aPress && s.cd <= 0) {
                gs.shots.push({ id: gs.nextId++, x: s.x + 12, y: s.y - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                // a chained hull outguns the convoy: every bit draws its own
                // stream from where it rides. #2831 bit×arm matrix: the streams
                // FAN — a bit off the hull line shoots outward in proportion to
                // its offset, so the chain buys lanes, not just volume (the
                // original's spread). Orbiting bits sweep their fan as they spin.
                for (const bt of gs.bits) {
                    const by = bt.py ?? s.y
                    gs.shots.push({ id: gs.nextId++, x: (bt.px ?? s.x) + 10, y: by - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: clamp((by - s.y) * 0.045, -0.5, 0.5) })
                }
                // #2919 the docked options answer every press — one mirrored
                // round per orb, straight from where it rides
                for (const o of (s.opts || [])) {
                    if (o.docked) gs.shots.push({ id: gs.nextId++, x: o.px + 12, y: o.py - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                }
                s.cd = CFG.vulcanCd
                gs.events.push('shot')
                if (s.missiles) launchMissiles(gs, s) // #8957 the pair rides the press
            }
            // #9087 the charge has a price — the original's central trade-off:
            // the press answers with ONE stream volley and the sustained hold
            // drinks in SILENCE, the stream suppressed while the charge climbs.
            // A pilot buying a charged round pays for it in suppressed volume.
            // This overturns #7372's parallel drink ("the stream keeps flowing
            // while the hold drinks"): the release below was always the
            // original's — the hold was the interpretation, and it is gone.
            if (pad.a) { if (s.charge < CFG.waveMax) s.charge += 1; if (s.missiles) holdMissiles(gs, s) }
            else if (s.charge > 0) {
                if (s.charge >= CFG.vulcanMin) {
                    const tier = s.charge >= 50 ? 2 : s.charge >= 25 ? 1 : 0
                    gs.shots.push({ id: gs.nextId++, x: s.x + 12, y: s.y - 1, kind: 'v', size: tier, charged: true, pierce: false, hit: [], vy: 0 })
                    gs.events.push('vcharge')
                    if (s.missiles) launchMissiles(gs, s) // #8957 the release rides too
                }
                s.charge = 0
            }
        } else if (s.weapon === 'double') {
            // #2915 the twin vulcan: one press, two rounds stacked 6 px apart
            // (the arcade's paired stream). Bits still fan from where they ride.
            if (pad.a && s.cd <= 0) {
                gs.shots.push({ id: gs.nextId++, x: s.x + 12, y: s.y - 4, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                gs.shots.push({ id: gs.nextId++, x: s.x + 12, y: s.y + 2, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                for (const bt of gs.bits) {
                    const by = bt.py ?? s.y
                    gs.shots.push({ id: gs.nextId++, x: (bt.px ?? s.x) + 10, y: by - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: clamp((by - s.y) * 0.045, -0.5, 0.5) })
                }
                // #2919 double mirrors double: each docked orb looses its own
                // twin stack — the arcade's full four-round shield-gun wall
                for (const o of (s.opts || [])) {
                    if (!o.docked) continue
                    gs.shots.push({ id: gs.nextId++, x: o.px + 12, y: o.py - 4, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                    gs.shots.push({ id: gs.nextId++, x: o.px + 12, y: o.py + 2, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                }
                s.cd = CFG.vulcanCd
                gs.events.push('shot')
                if (s.missiles) launchMissiles(gs, s) // #8957
            }
        } else if (s.weapon === 'laser') {
            // charge-and-release per the issue: the lance scales with the hold
            if (pad.a) { if (s.charge < CFG.waveMax) s.charge += 1; if (s.missiles) holdMissiles(gs, s) }
            else if (s.charge > 0) {
                if (s.charge >= POD.laserMin) {
                    const tier = s.charge >= 50 ? 2 : s.charge >= 25 ? 1 : 0
                    // #2831 matrix: every bit riding the chain widens the lance
                    gs.shots.push({ id: gs.nextId++, x: s.x + 12, y: s.y - 1, kind: 'l', size: tier, pierce: true, hit: [], wy: gs.bits.length })
                    gs.events.push('laser')
                    if (s.missiles) launchMissiles(gs, s) // #8957
                }
                s.charge = 0
            }
        } else {
            if (pad.a) { if (s.charge < CFG.waveMax) s.charge += 1; if (s.missiles) holdMissiles(gs, s) }
            else if (s.charge > 0) {
                if (s.charge >= CFG.waveMin) {
                    const tier = s.charge >= 50 ? 2 : s.charge >= 25 ? 1 : 0
                    // #2831 matrix: every bit broadens the crescent's sweep
                    gs.shots.push({ id: gs.nextId++, x: s.x + 10, y: s.y, kind: 'w', size: tier, pierce: true, hit: [], hx: gs.bits.length })
                    gs.events.push('wave')
                    if (s.missiles) launchMissiles(gs, s) // #8957
                }
                s.charge = 0
            }
        }
    }

    // --- seat two (S4): full pilot — move, fire, shell, chain, own death rite
    runWing(gs, pad2, frozen)

    // --- stage schedule
    if (!gs.camLock) {
        for (const wv of gs.schedule) {
            if (wv.fired || gs.camX < wv.at) continue
            wv.fired = true
            gs.waveIdx = wv.idx + 1
            if (wv.caps) spawnCaps(gs)
            if (wv.fcap === 1) spawnForceCap(gs) // legacy: the rng-drawn stream (#8493 pins it)
            else if (wv.fcap) spawnForceCapAt(gs, wv.fcap.y, wv.fcap.color) // #9855: authored, zero rng
            if (wv.bcap) spawnBitCap(gs)
            if (wv.dcap) spawnSpecialCap(gs, wv.dcap.y, 'double')
            if (wv.scap) spawnSpecialCap(gs, wv.scap.y, 'speed')
            if (wv.ocap) spawnSpecialCap(gs, wv.ocap.y, 'options')
            if (wv.hcap) spawnSpecialCap(gs, wv.hcap.y, 'half')
            if (wv.mcap) spawnSpecialCap(gs, wv.mcap.y, 'missile') // #8957
            if (wv.seg) spawnSeg(gs, wv.seg)
            if (wv.pod) spawnPod(gs, wv.pod.y, wv.pod.missiles)
            if (wv.bpod) spawnBitPod(gs, wv.bpod.y, wv.bpod.n)
            if (wv.dlc) spawnDuelist(gs, wv.dlc.y) // #2934
            if (wv.gond) spawnGondran(gs, wv.gond.y) // #7981 the ring
            if (wv.rear) spawnCrawler(gs, wv.rear)   // #8117 the mob from the left edge
            if (wv.spawn) {
                for (const it of wv.spawn) gs.pending.push({ t: gs.tick + it.d, kind: it.kind, y: it.y, dive: it.dive })
            }
        }
    }
    for (let i = gs.pending.length - 1; i >= 0; i--) {
        const p = gs.pending[i]
        if (gs.tick >= p.t) { spawnLarva(gs, p.y, p.dive); gs.pending.splice(i, 1) }
    }

    // --- capsules
    for (let i = gs.caps.length - 1; i >= 0; i--) {
        const c = gs.caps[i]
        c.x -= 0.85; c.bob += 0.06; c.y = c.baseY + Math.sin(c.bob) * 16
        // #8024 the colony never buries a capsule: the wound's faces slide the
        // capsule along the corridor as it drifts — arithmetic on live
        // positions, zero rng (the stream law)
        if (gs.leg === 1) c.y = clamp(c.y, colCeilY(c.x) + 14, colFloorY(c.x) - 14)
        if (c.x < gs.camX - 20) { gs.caps.splice(i, 1); continue }
        let taken = false
        if (!frozen && sAlive && Math.abs(c.x - s.x) < 12 && Math.abs(c.y - s.y) < 12) {
            gs.caps.splice(i, 1)
            taken = true
            if (c.type === 'force') {
                // #9855 bullet 2: the crystal ladder. No pod → level 1 in the
                // capsule's color; a held pod below the top rung → climb one
                // and the crystal swaps; at level 3 the spare law takes over —
                // a BIT first, then points. The color rides the pod's own state.
                if (!gs.pod) {
                    const color = CRYSTAL_COLORS.includes(c.color) ? c.color : 'r'
                    gs.pod = { id: gs.nextId++, state: 'attached', x: s.x + POD.noseX, y: s.y, grace: 0, level: 1, crystal: color }
                    addScore(gs, 500)
                    gs.events.push('force')
                } else if ((gs.pod.level ?? 1) < 3) {
                    gs.pod.level = (gs.pod.level ?? 1) + 1
                    if (CRYSTAL_COLORS.includes(c.color)) gs.pod.crystal = c.color
                    gs.events.push('fclimb')
                } else if (!addBit(gs)) {
                    addScore(gs, 1000) // top rung and four bits? now it pays points
                    gs.events.push('capsule')
                }
                // NOTE (S3): past the ladder's top a spare S.E.E.D. converts to
                // a BIT, as the original converts a spare capsule into the bit
                // chain — not a second shell.
                continue
            }
            if (c.type === 'bit') {
                if (!addBit(gs)) {
                    addScore(gs, 1000) // a fifth bit is pure points
                    gs.events.push('capsule')
                }
                continue
            }
            // capsule taken: the spare-seed/spare-bit law, the standard cycle…
            if (takeSpecial(gs, s, c)) continue
            s.weapon = s.weapon === 'double'
                ? 'laser' // #2915: D sits between Vulcan and Laser on the arcade list
                : CYCLE[(CYCLE.indexOf(s.weapon) + 1) % CYCLE.length]
            s.charge = 0
            gs.weaponName = s.weapon
            addScore(gs, 500)
            gs.events.push('capsule')
        }
        // seat two takes what seat one yields (S4): tie goes to seat one
        const w = gs.wing
        if (!taken && !frozen && w && !w.out && !w.dead && Math.abs(c.x - w.x) < 12 && Math.abs(c.y - w.y) < 12) {
            gs.caps.splice(i, 1)
            if (c.type === 'force') {
                // #9855 bullet 2: the ladder per hull (S4) — same rungs, same
                // colors, wing-prefixed voice on the climb
                if (!w.pod) {
                    const color = CRYSTAL_COLORS.includes(c.color) ? c.color : 'r'
                    w.pod = { id: gs.nextId++, state: 'attached', x: w.x + POD.noseX, y: w.y, grace: 0, level: 1, crystal: color }
                    addScore(gs, 500)
                    gs.events.push('wforce')
                } else if ((w.pod.level ?? 1) < 3) {
                    w.pod.level = (w.pod.level ?? 1) + 1
                    if (CRYSTAL_COLORS.includes(c.color)) w.pod.crystal = c.color
                    gs.events.push('wclimb')
                } else if (!addBitOn(gs, w, w.bits, true)) {
                    addScore(gs, 1000)
                    gs.events.push('capsule')
                }
                continue // the spare law applies per hull, past the ladder's top
            }
            if (c.type === 'bit') {
                if (!addBitOn(gs, w, w.bits, true)) { addScore(gs, 1000); gs.events.push('capsule') }
                continue
            }
            if (takeSpecial(gs, w, c)) continue
            w.weapon = w.weapon === 'double'
                ? 'laser'
                : CYCLE[(CYCLE.indexOf(w.weapon) + 1) % CYCLE.length]
            w.charge = 0
            addScore(gs, 500)
            gs.events.push('capsule')
        }
    }

    // --- Phase-1 hull
    const p1 = gs.p1
    if (p1 && p1.dyingT === 0) {
        if (p1.x > p1.targetX) p1.x += p1.vx
        // #2901 desperation phase: a core that has traded with the R-7C for
        // HEAT_AT ticks panics — every phase of the gape runs at double
        // tick-rate until it dies. Pure tick arithmetic: no gs.rng draw, the
        // cycle still spends exactly one draw per reseal, so the tuned
        // winnability stream is untouched; windows land tighter AND closer
        // together (tempo, not bullet speed — the Contra fairness law).
        if (p1.hotAnn > 0) p1.hotAnn -= 1
        if (p1.spasm > 0) p1.spasm -= 1
        // #2906 telegraph: three short hull spasms walk the last 60 ticks of
        // the cold clock — the arcade's "it's waking up" beat, sold without a
        // UI line. Pure tick marks (lockAt is fixed, tick steps by 1, so the
        // marks land exactly); the spasm counter is juice, never hashed.
        if (!p1.hot) {
            const heat = gs.tick - p1.lockAt
            if (heat === HEAT_AT - 60 || heat === HEAT_AT - 40 || heat === HEAT_AT - 20) {
                p1.spasm = 8
                gs.events.push('p1spasm')
            }
        }
        if (!p1.hot && gs.tick - p1.lockAt >= HEAT_AT) {
            p1.hot = true
            p1.mouthT = Math.ceil(p1.mouthT / 2)
            p1.hotAnn = 60   // #2906: the HUD names the panic for ~1 s
            gs.events.push('hotspeed')
        }
        // maw cycle: closed -> opening -> open -> closing
        // (#10609 arrival law: the cycle counts only once the hull's face —
        // the maw column at +2 — is in frame; the first gape used to open
        // off-screen, so the fight could be won before it was ever seen)
        if (p1Awake(gs)) {
            p1.mouthT -= p1.hot ? 2 : 1
            if (p1.mouthT <= 0) {
                if (p1.mouth === 'closed') { p1.mouth = 'opening'; p1.mouthT = 30; gs.events.push('mawopen') }
                else if (p1.mouth === 'opening') { p1.mouth = 'open'; p1.mouthT = 110 }
                else if (p1.mouth === 'open') { p1.mouth = 'closing'; p1.mouthT = 30 }
                else { p1.mouth = 'closed'; p1.mouthT = 170 + Math.floor(rng(gs) * 60); gs.events.push('mawshut') }
            }
        }
    } else if (p1 && p1.dyingT > 0) {
        p1.dyingT -= 1
        // death cascade (#2818): the stricken hull recoils into the dark,
        // shuddering, its own armour raking apart along the whole face.
        // Positions derive from tick arithmetic (not gs.rng) so the sim's
        // random stream stays exactly where the tuned baseline left it.
        p1.x += 0.5
        if (gs.tick % 5 === 0) {
            gs.lastHitX = p1.x + 12 + ((gs.tick * 37) % 131)
            gs.lastHitY = 40 + ((gs.tick * 61) % 156)
            gs.events.push('boom')
        }
        if (p1.dyingT <= 0) { gs.p1 = null; gs.portal = null; if (gs.route === 1) startLeg2Alt(gs); else startLeg2(gs) }
    }

    // #8493 the fork: while the disc turns at the gate, fly into it and the
    // road changes. Tick arithmetic, zero rng — the straight road never
    // touches it, and once taken the road stays taken for the run.
    if (gs.portal) {
        gs.portal.t += 1
        if (sAlive && !frozen && Math.abs(s.x - gs.portal.x) < PORTAL.r && Math.abs(s.y - gs.portal.y) < PORTAL.r) {
            gs.portal = null
            gs.route = 1
            gs.events.push('portalin')
        }
    }

    // --- Phase-2 fortress (S3): twin cores, staggered vents, enraged survivor
    const p2 = gs.p2
    if (p2 && p2.dyingT === 0) {
        if (p2.x > p2.targetX) p2.x += p2.vx
        // #2835: the whole mass sways — pure tick sine, no rng; rides the
        // core hit windows, the guns and the draw. Cores stay OFF the
        // mid-line, so the wall laws hold through the sway.
        p2.swayOff = Math.sin(gs.tick * 0.013) * 6
        if (p2.flashT > 0) p2.flashT -= 1
        p2.cores.forEach((c, ci) => { if (c.hp > 0) vent(c, gs, ci) })
    } else if (p2 && p2.dyingT > 0) {
        p2.dyingT -= 1
        p2.x += 0.25 // half the old recoil: doubled cascade, same exit frame — the walk stays on screen
        // #2835 walking death: the fire starts at the port that fell LAST,
        // crosses the face to its twin, and the plating sheds in rows behind
        // it. ~2× Phase-1's roll — the dread takes its time going under.
        const k = p2.cascade - p2.dyingT
        if (gs.tick % 3 === 0) {
            const lane = k < p2.cascade / 2 ? Math.max(0, p2.lastCore) : 1 - Math.max(0, p2.lastCore)
            gs.lastHitX = p2.x + 10 + Math.floor(k * 0.3) + ((k * 41) % 9)
            gs.lastHitY = CORE_Y[lane] + ((k * 67) % 13) - 6
            gs.events.push('boom')
        }
        if (p2.dyingT <= 0) { gs.p2 = null; if (gs.route === 1) startLeg3Alt(gs); else startLeg3(gs) } // #2911: the stage is not over — the gate still walks; #8508: on the taken road it is the road's own bridgehead and the road's own gate
    }

    // --- the Dobkeratops (#2911): the walking gate. It plants, stomps, and
    // its maw answers on a telegraphed cycle; the whole hull is armour-flesh —
    // there is no vent to hunt, only 26 hits of appetite to spend.
    const dk = gs.dobk
    if (dk && dk.dyingT === 0) {
        if (dk.beyond) beyondBeat(gs, dk) // #9199: the mass beyond the gate breathes on its own clock
        else {
            if (dk.x > dk.targetX) dk.x += dk.vx
            else if (dk.pacing) {
                // #9191: the road's gate does not plant — it paces its bridgehead.
                // The beat runs between the station and the alley a hand's width
                // left of it: advancing (dir -1) toward the pilots' lanes,
                // retreating (dir +1) back onto the station. The retreat half of
                // the beat carries the snap volley; the maw keeps its own clock.
                const lo = gs.camX + DOBK.station - DOBK_ALT.paceLo
                const hi = gs.camX + DOBK.station
                dk.x += dk.dir * DOBK_ALT.paceSpeed
                if (dk.x <= lo) { dk.x = lo; dk.dir = 1 }
                else if (dk.x >= hi) { dk.x = hi; dk.dir = -1 }
                if (dk.dir > 0) {
                    dk.snapT -= 1
                    if (dk.snapT <= 0) { fireDobkSnap(gs); dk.snapT = DOBK_ALT.snapEvery }
                }
            }
            dk.walkT += 1
            if (dk.walkT % 26 === 0) gs.events.push('dobkstep') // the ground takes note
            if (dk.flashT > 0) dk.flashT -= 1
            dk.mouthT -= 1
            if (dk.mouthT <= 0) {
                if (dk.mouth === 'closed') { dk.mouth = 'opening'; dk.mouthT = 30; gs.events.push('dobkopen') }
                else if (dk.mouth === 'opening') { dk.mouth = 'open'; dk.mouthT = 70; if (gs.route === 1) fireDobkAlt(gs); else fireDobk(gs) } // #8508: the road's gate answers with its own fan
                else if (dk.mouth === 'open') { dk.mouth = 'closing'; dk.mouthT = 30 }
                else { dk.mouth = 'closed'; dk.mouthT = 150 + ((gs.tick * 7) % 60); gs.events.push('dobkshut') }
            }
            // Round 18 (#10225): the tenant rides the maw's own clock — no
            // clock of its own. The head bares on the opening (the telegraph,
            // the cry), the body runs out on the gape, the closing swallows it
            // home; sealed, the throat is empty. Tick arithmetic, no rng.
            const snakeTarget = dk.mouth === 'open' ? 1 : dk.mouth === 'opening' ? DOBK_SNAKE.peek : 0
            if (dk.snakeExt < snakeTarget) dk.snakeExt = Math.min(snakeTarget, dk.snakeExt + DOBK_SNAKE.outSpeed)
            else if (dk.snakeExt > snakeTarget) dk.snakeExt = Math.max(snakeTarget, dk.snakeExt - DOBK_SNAKE.inSpeed)
            if (dk.snakeExt >= DOBK_SNAKE.peek && !dk.snakeCried) { dk.snakeCried = 1; gs.events.push('dobksnake') }
            else if (dk.snakeExt <= 0) dk.snakeCried = 0
            // #10195 the tail's own clock, beside the maw's: rear cocks the
            // chain taut and high (the telegraph), crack slashes it to the
            // impact column, the impact looses the spray, set drapes it home.
            // The mass beyond has no tail and never whips; the wreck is still.
            // #10609 arrival law: the tail's clock waits for the walk-in too —
            // the first rear used to cock while the tank was off the edge.
            if (dkAwake(gs)) {
                dk.whipT -= 1
                if (dk.whipT <= 0) {
                    if (!dk.whip) { dk.whip = 'rear'; dk.whipT = DOBK.whipRear; gs.events.push('dobkrear') }
                    else if (dk.whip === 'rear') { dk.whip = 'crack'; dk.whipT = DOBK.whipCrack; gs.events.push('dobkcrack') }
                    else if (dk.whip === 'crack') { fireDobkWhip(gs); dk.whip = 'set'; dk.whipT = DOBK.whipSet }
                    else { dk.whip = null; dk.whipT = DOBK.whipRest + ((gs.tick * 13) % 90) }
                }
            }
        }
    } else if (dk && dk.dyingT > 0) {
        dk.dyingT -= 1
        if (!dk.beyond) dk.x += 0.4 // #9199: the wreck staggers right; the rooted mass does not
        // the wreck staggers right under its own weight: a boom train walks
        // the legs (buckling first, front to back) and then the hull seams.
        const k = 240 - dk.dyingT
        if (dk.dyingT > 120) {
            if (dk.dyingT % 12 === 0) {
                gs.lastHitX = dk.x + 8 + ((k * 37) % 110)
                gs.lastHitY = 170 + ((k * 23) % 40)
                gs.events.push('boom')
            }
        } else if (dk.dyingT % 4 === 0) {
            gs.lastHitX = dk.x + 10 + ((k * 41) % 120)
            gs.lastHitY = 52 + ((k * 53) % 94)
            gs.events.push('boom')
        }
        if (dk.dyingT <= 0) {
            gs.dobk = null
            // #9199: the road's gate fall wakes the wound beyond it — the fork
            // buys a DIFFERENT fight, the cabinet's whole second place. The
            // straight road's gate still ends the stage, byte for byte.
            // #9596: and the wound's own fall does not end the road either —
            // the fork forks again: the second road opens beyond the mass.
            if (gs.route === 1 && !dk.beyond) startBeyond(gs)
            else if (gs.route === 1) startSecondRoad(gs)
            else stageClear(gs)
        }
    }

    // --- the Cyst (#11116): the cave wall. It plants, the camera halts, and
    // the fight runs on three clocks: the lid (shut → opening → open →
    // closing), the snake's sortie (hide → emerge → circle → return, the
    // shaft rotating with the counter), and the cabinet's own timeout. Kill
    // the eye or run the clock out — both progress the run, exactly as every
    // other leg-2 ending on the taken road does. The clocks only run while
    // the world runs: the death pause is mercy, the wall waits.
    const cyst = gs.cyst
    if (cyst && !frozen) {
        if (cyst.dyingT > 0) {
            cyst.dyingT -= 1
            if (cyst.dyingT > 120) {
                if (cyst.dyingT % 12 === 0) {
                    gs.lastHitX = cyst.x + 8 + ((cyst.dyingT * 37) % 80)
                    gs.lastHitY = 60 + ((cyst.dyingT * 23) % 110)
                    gs.events.push('boom')
                }
            } else if (cyst.dyingT % 4 === 0) {
                gs.lastHitX = cyst.x - 20 + ((cyst.dyingT * 41) % 70)
                gs.lastHitY = 86 + ((cyst.dyingT * 53) % 52)
                gs.events.push('boom')
            }
            if (cyst.dyingT <= 0) {
                gs.cyst = null
                startLeg3Alt(gs) // the road's own leg 3 — the kill hands over like the gate's did
            }
        } else {
            cyst.t -= 1 // the cabinet's clock: per-tick, never tick-based — step() runs on through the pause
            if (cyst.t <= 0) {
                // the timeout law: the clock runs out, the cave pays — score and
                // a life, and the run proceeds exactly as a kill would
                addScore(gs, CYST.timeoutScore)
                gs.lives += 1
                gs.events.push('cysttimeout', '1up')
                gs.cyst = null
                startLeg3Alt(gs)
            } else {
                // the lid's cycle — the opening is the telegraph, the open is
                // the only door, and the eyeOpen state is the phase itself
                cyst.lidT -= 1
                if (cyst.lidT <= 0) {
                    if (cyst.lid === 'closed') { cyst.lid = 'opening'; cyst.lidT = CYST.lid.opening; gs.events.push('cystlid') }
                    else if (cyst.lid === 'opening') { cyst.lid = 'open'; cyst.lidT = CYST.lid.open; gs.events.push('cystopen') }
                    else if (cyst.lid === 'open') { cyst.lid = 'closing'; cyst.lidT = CYST.lid.closing }
                    else { cyst.lid = 'closed'; cyst.lidT = CYST.lid.closed }
                }
                // the sortie: one snake at a time, the shaft rotating with the
                // counter — deterministic by construction, zero rolls
                const sn = cyst.snake
                sn.pathT += 1
                if (sn.state === 'hide') {
                    if (sn.pathT >= CYST_SNAKE.hide) { sn.state = 'emerge'; sn.pathT = 0; gs.events.push('cystsnake') }
                } else if (sn.state === 'emerge') {
                    if (sn.pathT >= CYST_SNAKE.emerge) { sn.state = 'circle'; sn.pathT = 0; sn.shotT = Math.round(CYST_SNAKE.fireGap / 2) }
                } else if (sn.state === 'circle') {
                    sn.shotT -= 1
                    if (sn.shotT <= 0) {
                        sn.shotT = fireGap(gs, CYST_SNAKE.fireGap)
                        const hp = cystParts(cyst)[0] // the head, from the one source of truth
                        const dx = s.x - hp.x, dy = s.y - hp.y
                        const d = Math.hypot(dx, dy) || 1
                        gs.bullets.push({ id: gs.nextId++, x: hp.x, y: hp.y, vx: (dx / d) * CYST_SNAKE.segSpeed, vy: (dy / d) * CYST_SNAKE.segSpeed, seg: 1 })
                        gs.events.push('cystsnakefire')
                    }
                    if (sn.pathT >= CYST_SNAKE.circle) { sn.state = 'return'; sn.pathT = 0 }
                } else if (sn.state === 'return') {
                    if (sn.pathT >= CYST_SNAKE.ret) { sn.state = 'hide'; sn.pathT = 0; cyst.sortie += 1 }
                }
            }
        }
    }

    // #11116 the Warship itself — the loop's gate on both roads. Four clocks,
    // all tick arithmetic on the spawn's own counters, zero rng: the spout
    // (shut → heating → open → shut, the open IS the only door and the
    // heating is the tell), the engine flame jets (two face mounts; while one
    // burns, its band ERASES player shots — the eye's approach is shielded by
    // the ship's own fire), the face turrets (fixed phase-offset cadences,
    // fireMul scales them), and the cabinet's timeout. Kill the bulb or run
    // the clock out — both progress the run, exactly as every other gate does.
    // The clocks only run while the world runs: the death pause is mercy, the
    // hull waits.
    const ws = gs.warship
    if (ws && !frozen) {
        if (ws.dyingT > 0) {
            ws.dyingT -= 1
            if (ws.dyingT > 120) {
                if (ws.dyingT % 12 === 0) {
                    gs.lastHitX = ws.x + 8 + ((ws.dyingT * 37) % 80)
                    gs.lastHitY = FIELD_TOP + 10 + ((ws.dyingT * 23) % 120)
                    gs.events.push('boom')
                }
            } else if (ws.dyingT % 4 === 0) {
                gs.lastHitX = ws.x - 20 + ((ws.dyingT * 41) % 70)
                gs.lastHitY = 86 + ((ws.dyingT * 53) % 52)
                gs.events.push('boom')
            }
            if (ws.dyingT <= 0) {
                gs.warship = null
                if (gs.route === 1) startLeg3Alt(gs)
                else startLeg3(gs) // the kill hands over like the gate's did — both roads keep their own leg 3
            }
        } else {
            ws.t -= 1 // the cabinet's clock: per-tick, never tick-based — step() runs on through the pause
            if (ws.t <= 0) {
                // the timeout law: the clock runs out, the ship pays — score and
                // a life, and the run proceeds exactly as a kill would
                addScore(gs, WARSHIP.timeoutScore)
                gs.lives += 1
                gs.events.push('warshiptimeout', '1up')
                gs.warship = null
                if (gs.route === 1) startLeg3Alt(gs)
                else startLeg3(gs)
            } else {
                // the spout's cycle — the heating is the telegraph, the open is
                // the only door, and the spout state IS the phase itself
                ws.spoutT -= 1
                if (ws.spoutT <= 0) {
                    if (ws.spout === 'shut') { ws.spout = 'heating'; ws.spoutT = WARSHIP.spout.heating; gs.events.push('warshipspout') }
                    else if (ws.spout === 'heating') { ws.spout = 'open'; ws.spoutT = WARSHIP.spout.open; gs.events.push('warshipopen') }
                    else { ws.spout = 'shut'; ws.spoutT = WARSHIP.spout.shut }
                }
                // the droplets: while the spout runs, every dropGap ticks the
                // bulb coughs a blue bead — it arcs up off the mouth, stalls,
                // and falls into the low road. The gravity rides the bullet's
                // own b.g field, so the lane reader folds it honestly.
                if (ws.spout === 'open' && ws.t % WARSHIP.dropGap === 0) {
                    const ord = Math.floor((WARSHIP.timeout - ws.t) / WARSHIP.dropGap) % 4
                    gs.bullets.push({ id: gs.nextId++, x: ws.x + WARSHIP.eyeOut - 8, y: WARSHIP.eyeY, vx: -1.1 - ord * 0.05, vy: -0.6, g: WARSHIP.dropG })
                    gs.events.push('warshipdrop')
                }
                // the engine flame jets: each mount burns a window of its own
                // cycle — (counter + i*phase) % gap < fire — staggered so the
                // curtains alternate with a brief overlap at the handoff. The
                // shot-eating lives in the shot loop (one law, one place);
                // here the mount only speaks.
                for (let i = 0; i < 2; i++) {
                    ws.engines[i] += 1
                    if ((ws.engines[i] + i * WARSHIP.engine.phase) % WARSHIP.engine.gap === 0) gs.events.push('warshipengine')
                }
                // the face guns: four authored mounts, straight-left rounds,
                // fixed cadences — the shared turret law burns rng, so the
                // Warship keeps its own (zero rng, determinism law)
                for (let i = 0; i < 4; i++) {
                    ws.turrets[i] += 1
                    const cd = fireGap(gs, WARSHIP.turret.gap + i * WARSHIP.turret.bump)
                    if ((ws.turrets[i] + i * WARSHIP.turret.phase) % cd === 0) {
                        gs.bullets.push({ id: gs.nextId++, x: ws.x - 2, y: WARSHIP.turret.rows[i], vx: -1.3, vy: 0 })
                        gs.events.push('warshipgun')
                    }
                }
            }
        }
    }

    // #11116 the Compiler itself — the road's escalator past loop 0. Five clocks,
    // all tick arithmetic on the spawn's own counters, zero rng: the top's lid
    // and the mid's vent (doors on their own cycles, phase-offset by the cycle
    // lengths so the two never hand a free window), the mid's side cannons and
    // the belly's guns (fixed phase-offset cadences, fireMul scales them), the
    // open disc's aimed answer, the core's slow aimed answer once it opens, and
    // the cabinet's timeout. The core opens the tick top AND mid fall — order-
    // free with the belly. Kill the core or run the clock out — both hand the
    // run to the wound beyond (#9199). The clocks only run while the world
    // runs: the death pause is mercy, the stack waits.
    const cp = gs.compiler
    if (cp && !frozen) {
        if (cp.dyingT > 0) {
            cp.dyingT -= 1
            if (cp.dyingT > 120) {
                if (cp.dyingT % 12 === 0) {
                    gs.lastHitX = cp.x + 8 + ((cp.dyingT * 37) % 80)
                    gs.lastHitY = FIELD_TOP + 10 + ((cp.dyingT * 23) % 120)
                    gs.events.push('boom')
                }
            } else if (cp.dyingT % 4 === 0) {
                gs.lastHitX = cp.x - 20 + ((cp.dyingT * 41) % 70)
                gs.lastHitY = 86 + ((cp.dyingT * 53) % 52)
                gs.events.push('boom')
            }
            if (cp.dyingT <= 0) {
                gs.compiler = null
                startBeyond(gs) // the road's gate fall wakes the wound beyond — #9199's law stands
            }
        } else {
            cp.t -= 1 // the cabinet's clock: per-tick, never tick-based — step() runs on through the pause
            if (cp.t <= 0) {
                // the timeout law: the clock runs out, the stack pays — score and
                // a life, and the run proceeds exactly as a kill would
                addScore(gs, COMPILER.timeoutScore)
                gs.lives += 1
                gs.events.push('compilertimeout', '1up')
                gs.compiler = null
                startBeyond(gs)
            } else {
                // the top's lid — the opening is the telegraph, the open is the
                // only door, and the lid state IS the phase itself
                if (cp.top.hp > 0) {
                    cp.top.lidT -= 1
                    if (cp.top.lidT <= 0) {
                        if (cp.top.lid === 'closed') { cp.top.lid = 'opening'; cp.top.lidT = COMPILER.top.lid.opening; gs.events.push('compilerlid') }
                        else if (cp.top.lid === 'opening') { cp.top.lid = 'open'; cp.top.lidT = COMPILER.top.lid.open; gs.events.push('compileropen') }
                        else if (cp.top.lid === 'open') { cp.top.lid = 'closing'; cp.top.lidT = COMPILER.top.lid.closing }
                        else { cp.top.lid = 'closed'; cp.top.lidT = COMPILER.top.lid.closed }
                    }
                    // the disc's aimed answer while the door runs — straight at
                    // where the hull IS, the way every aimed gun on the board aims
                    const dg = fireGap(gs, COMPILER.discGap)
                    if (cp.top.lid === 'open' && cp.t % dg === 0) {
                        const dx = s.x - (cp.x + COMPILER.top.coreOut), dy = s.y - COMPILER.top.coreY
                        const d = Math.hypot(dx, dy) || 1
                        gs.bullets.push({ id: gs.nextId++, x: cp.x + COMPILER.top.coreOut - 4, y: COMPILER.top.coreY, vx: (dx / d) * COMPILER.discSpeed, vy: (dy / d) * COMPILER.discSpeed })
                        gs.events.push('compilerdisc')
                    }
                }
                // the mid's vent — its own cycle, phase-offset from the lid by
                // the cycle lengths (292 vs 302): the doors drift, never sync
                if (cp.mid.hp > 0) {
                    cp.mid.ventT -= 1
                    if (cp.mid.ventT <= 0) {
                        if (cp.mid.vent === 'closed') { cp.mid.vent = 'opening'; cp.mid.ventT = COMPILER.mid.vent.opening; gs.events.push('compilervent') }
                        else if (cp.mid.vent === 'opening') { cp.mid.vent = 'open'; cp.mid.ventT = COMPILER.mid.vent.open; gs.events.push('compileropen') }
                        else if (cp.mid.vent === 'open') { cp.mid.vent = 'closing'; cp.mid.ventT = COMPILER.mid.vent.closing }
                        else { cp.mid.vent = 'closed'; cp.mid.ventT = COMPILER.mid.vent.closed }
                    }
                    // the side cannons: two authored mounts, straight-left rounds,
                    // fixed cadences — the shared turret law burns rng, so the
                    // Compiler keeps its own (zero rng, determinism law)
                    for (let i = 0; i < 2; i++) {
                        cp.mid.turrets[i] += 1
                        const cd = fireGap(gs, COMPILER.mid.turret.gap + i * COMPILER.mid.turret.bump)
                        if ((cp.mid.turrets[i] + i * COMPILER.mid.turret.phase) % cd === 0) {
                            gs.bullets.push({ id: gs.nextId++, x: cp.x - 2, y: COMPILER.mid.turret.rows[i], vx: -1.3, vy: 0 })
                            gs.events.push('compilergun')
                        }
                    }
                }
                // the belly's guns: the close-range part answers with fixed
                // cadences of its own — it has no door, the plating IS the weak
                // point (the shot law reads the range, not a clock)
                if (cp.bottom.hp > 0) {
                    for (let i = 0; i < 2; i++) {
                        cp.bottom.turrets[i] += 1
                        const cd = fireGap(gs, COMPILER.bottom.turret.gap + i * COMPILER.bottom.turret.bump)
                        if ((cp.bottom.turrets[i] + i * COMPILER.bottom.turret.phase) % cd === 0) {
                            gs.bullets.push({ id: gs.nextId++, x: cp.x - 2, y: COMPILER.bottom.turret.rows[i], vx: -1.3, vy: 0 })
                            gs.events.push('compilergun')
                        }
                    }
                }
                // the last weak point: exposed the tick top AND mid fall — the
                // belly is order-free, it may still stand when the core opens
                if (!cp.coreAt && cp.top.hp <= 0 && cp.mid.hp <= 0) {
                    cp.coreAt = gs.tick
                    cp.coreHp = Math.round(COMPILER.core.hp * gs.hpMul)
                    cp.coreMax = cp.coreHp
                    gs.events.push('compilercore')
                }
                // the core's slow aimed answer once it opens
                if (cp.coreAt && cp.t % fireGap(gs, COMPILER.core.gap) === 0) {
                    const dx = s.x - (cp.x + COMPILER.core.out), dy = s.y - COMPILER.core.y
                    const d = Math.hypot(dx, dy) || 1
                    gs.bullets.push({ id: gs.nextId++, x: cp.x + COMPILER.core.out - 4, y: COMPILER.core.y, vx: (dx / d) * COMPILER.core.speed, vy: (dy / d) * COMPILER.core.speed })
                    gs.events.push('compilercorefire')
                }
            }
        }
    }

    // #11116 stage 5: THE DOPS RUSH itself — the loop's leg-1 gate. A wave of
    // ten hulking cubes, each on the strategy book's three-beat clock, zero
    // rng: the DROP (the authored column, from above the sky's edge — the
    // entrance IS the drop), the DANCE (composed sines around the column
    // point, per-cube phase from its index — the Bellmite roam's grammar; the
    // kill window), and the TURN (the telegraphed flare + compression, then
    // the HUNT: the cube walks into the nearest hull's column — the threat the
    // strategy book names). Clear the wave or run the clock out — both hand
    // the run to leg 2 exactly as Phase-1's fall always did, and the fork
    // turns with the cascade (#8493). The clocks only run while the world
    // runs: the death pause is mercy, the cubes wait.
    const dp = gs.dops
    if (dp && !frozen) {
        if (dp.dyingT > 0) {
            dp.dyingT -= 1
            // the death train: the booms rake across the field where the cubes
            // stood (tick arithmetic — the Phase-1 cascade's own grammar)
            if (dp.dyingT % 6 === 0) {
                gs.lastHitX = dp.x + ((dp.dyingT * 37) % 96) - 48
                gs.lastHitY = FIELD_TOP + 20 + ((dp.dyingT * 53) % 150)
                gs.events.push('boom')
            }
            if (dp.dyingT <= 0) {
                gs.dops = null
                // the gate's fall hands over exactly as Phase-1's did — the
                // road's own leg 2 (the fork already turned with the cascade)
                if (gs.route === 1) startLeg2Alt(gs)
                else startLeg2(gs)
            }
        } else {
            dp.t -= 1 // the cabinet's clock: per-tick, never tick-based — step() runs on through the pause
            if (dp.t <= 0) {
                // the timeout law: the clock runs out, the wave pays — score and
                // a life, and the run proceeds exactly as the clear would (the
                // Cyst/Warship/Bellmite precedent)
                addScore(gs, DOPS.timeoutScore)
                gs.lives += 1
                gs.events.push('dopstimeout', '1up')
                openPortal(gs) // the fork follows the gate — the road stays un-taken
                dp.dyingT = 170
            } else {
                let standing = 0
                for (const c of dp.cubes) {
                    if (c.hp <= 0) continue
                    standing += 1
                    c.flashT = Math.max(0, c.flashT - 1)
                    if (c.phase === 'wait') {
                        c.phaseT -= 1
                        if (c.phaseT <= 0) { c.phase = 'drop'; gs.events.push('dopsdrop') }
                    } else if (c.phase === 'drop') {
                        c.y += DOPS.dropSpeed
                        if (c.y >= c.row) { c.y = c.row; c.phase = 'dance'; c.dance = 0; gs.events.push('dopsdance') }
                    } else if (c.phase === 'dance') {
                        c.dance += 1
                        // the composed sines around the column point — per-cube
                        // phase from its index, the Bellmite roam's grammar, zero
                        // rng; the cube "dances around the play area"
                        const t = c.dance
                        c.x = c.colX + Math.sin(t * 0.021 + c.i * 0.9) * 18 + Math.sin(t * 0.043 + c.i * 1.7) * 8
                        c.y = c.row + Math.sin(t * 0.017 + c.i * 0.5) * 14 + Math.sin(t * 0.037 + c.i * 2.3) * 6
                        if (c.dance >= DOPS.dance) { c.phase = 'turn'; c.phaseT = DOPS.huntFlare; gs.events.push('dopsturn') }
                    } else if (c.phase === 'turn') {
                        c.phaseT -= 1
                        // the telegraph: the cube compresses and flares white —
                        // the tell AND the last kill window (DOBK's law)
                        if (c.phaseT <= 0) { c.phase = 'hunt'; gs.events.push('dopshint') }
                    } else {
                        // the hunt: the cube walks into the nearest hull's column
                        // — slow, but it comes (the threat the strategy book
                        // names; contact is the penalty for a missed window)
                        const tp = nearestPilot(gs, c.x, c.y)
                        const dx = tp.x - c.x, dy = tp.y - c.y
                        const d = Math.hypot(dx, dy) || 1
                        c.x += (dx / d) * DOPS.huntSpeed
                        c.y += (dy / d) * DOPS.huntSpeed
                        c.y = clamp(c.y, FIELD_TOP + 10, FIELD_BOT - 10)
                    }
                }
                if (standing === 0) {
                    // the wave is cleared — the gate's purse, the fork turns with
                    // the cascade, and the death train hands the run to leg 2
                    addScore(gs, DOPS.clearScore)
                    openPortal(gs) // #8493 the fork opens with the death cascade
                    dp.dyingT = 170
                    dp.flashT = 6
                    gs.events.push('dopsclear', 'bigboom')
                    gs.bullets.length = 0
                    gs.missiles.length = 0
                }
            }
        }
    }

    // #11116 stage 6: BRONCO itself — the second road's clear. The shutter
    // cycle, the rain and the heavy fall are all tick arithmetic on the fight's
    // own counters: the trash gap ramps with the elapsed clock ("the falling of
    // the trash speeds up the longer the fight goes"), the box columns rotate
    // on the spawn counter, and the mass takes damage only while OPEN. Clear
    // the mass or run the clock out — the boss gives up — and the death train
    // hands the run to the road's clear (#9596's door, earned). The clocks only
    // run while the world runs: the death pause is mercy, the rain waits.
    const bn = gs.bronco
    if (bn && !frozen) {
        if (bn.dyingT > 0) {
            bn.dyingT -= 1
            // the death train: the booms rake across the field where the mass
            // stood (tick arithmetic — the Phase-1 cascade's own grammar)
            if (bn.dyingT % 6 === 0) {
                gs.lastHitX = bn.x + ((bn.dyingT * 37) % 96) - 48
                gs.lastHitY = FIELD_TOP + 20 + ((bn.dyingT * 53) % 150)
                gs.events.push('boom')
            }
            if (bn.dyingT <= 0) {
                gs.bronco = null
                stageClear(gs) // the road's clear — the door #9596 opened, now earned
            }
        } else {
            bn.t -= 1
            bn.elapsed += 1
            if (bn.t <= 0) {
                // the give-up law: the clock runs out, the boss gives up (the
                // safe spot's own payoff — "you simple wait out the fight until
                // the boss gives up"). No bonus: the source names none. The road
                // clears exactly as the fall would.
                gs.events.push('broncogiveup')
                bn.dyingT = 170
            } else {
                // the shutter cycle: hide -> flare (the tell AND the fan's beat —
                // DOBK's law) -> open (the kill window at the authored row)
                bn.phaseT -= 1
                if (bn.phaseT <= 0) {
                    if (bn.phase === 'hide') {
                        bn.phase = 'flare'
                        bn.phaseT = BRONCO.flare
                        fireBroncoFan(gs) // the telegraph spits the aimed fan — "all trash and bullets"
                        gs.events.push('broncoflare')
                    } else if (bn.phase === 'flare') {
                        bn.phase = 'open'
                        bn.phaseT = BRONCO.open
                        gs.events.push('broncoopen')
                    } else {
                        bn.phase = 'hide'
                        bn.phaseT = BRONCO.hide
                        gs.events.push('broncohide')
                    }
                }
                // the rain: the gap ramps with the elapsed clock, the floor
                // holds, and the loop's fireMul thickens it (#11105's grammar)
                bn.trashT -= 1
                if (bn.trashT <= 0) {
                    const gap = Math.max(BRONCO.trashMinGap, BRONCO.trashGap - bn.elapsed * BRONCO.trashRamp)
                    bn.trashT = fireGap(gs, Math.round(gap))
                    const col = BRONCO.cols[bn.trashN % BRONCO.cols.length]
                    bn.trashN += 1
                    bn.trash.push({ x: gs.camX + col, y: FIELD_TOP + 6, vy: BRONCO.trashSpeed })
                }
                // the heavy fall: the green boxes — the one exception the bit
                // cannot earn its keep on ("you have to be prepared to dodge
                // these")
                bn.boxT -= 1
                if (bn.boxT <= 0) {
                    const gap = Math.max(BRONCO.boxMinGap, BRONCO.boxGap - bn.elapsed * BRONCO.boxRamp)
                    bn.boxT = Math.round(gap)
                    const col = BRONCO.boxCols[bn.boxN % BRONCO.boxCols.length]
                    bn.boxN += 1
                    bn.boxes.push({ x: gs.camX + col, y: FIELD_TOP + 6, vy: BRONCO.boxSpeed })
                }
                // the fall itself: every shred and every box rides its column
                // down; the floor takes them both
                for (let ti = bn.trash.length - 1; ti >= 0; ti--) {
                    const tr = bn.trash[ti]
                    tr.y += tr.vy
                    if (tr.y > FIELD_BOT + 6) bn.trash.splice(ti, 1)
                }
                for (let ti = bn.boxes.length - 1; ti >= 0; ti--) {
                    const bx = bn.boxes[ti]
                    bx.y += bx.vy
                    if (bx.y > FIELD_BOT + 8) bn.boxes.splice(ti, 1)
                }
                bn.flashT = Math.max(0, bn.flashT - 1)
            }
        }
    }

    // #11116 stage 4: THE BELLMITE itself — the heart's guard on the finale
    // approach. Three phases on the spawn's own clock, zero rng: the DRIFT (the
    // roam runs, sparse aimed rounds keep the lane honest), the COIL (the
    // telegraph — the mass freezes and compresses, the nucleus flares; the
    // roam's clock holds, so the coil is both the tell and the punish window),
    // and the BURST (the authored fan of fast bouncing orbs — the ricochet
    // grammar, the run-killer's answer). Past half its pool the core RAGES
    // (the BEYOND precedent): shorter coil, hotter cadences, jerkier path. Kill
    // the core or run the clock out — both open the road's chain. The clocks
    // only run while the world runs: the death pause is mercy, the mass waits.
    const bm = gs.bellmite
    if (bm && !frozen) {
        if (bm.dyingT > 0) {
            bm.dyingT -= 1
            const bp = bellmitePos(bm)
            if (bm.dyingT > 120) {
                if (bm.dyingT % 12 === 0) {
                    gs.lastHitX = bp.x + ((bm.dyingT * 37) % 24) - 12
                    gs.lastHitY = bp.y + ((bm.dyingT * 23) % 20) - 10
                    gs.events.push('boom')
                }
            } else if (bm.dyingT % 4 === 0) {
                gs.lastHitX = bp.x + ((bm.dyingT * 41) % 22) - 11
                gs.lastHitY = bp.y + ((bm.dyingT * 53) % 18) - 9
                gs.events.push('boom')
            }
            if (bm.dyingT <= 0) {
                gs.bellmite = null
                // the guard's fall opens the road's chain — the cap's leg-3
                // grammar one rung down: route 0's heart plants, route 1's
                // escalator runs (the loop is >= cap, so >= 1 always holds)
                if (gs.route === 1 && gs.loop >= 1) startCompiler(gs)
                else startDobk(gs)
            }
        } else {
            // the enrage: past half the pool the core races — once, on the tick
            // the half falls (the BEYOND precedent's shape)
            if (!bm.raged && bm.hp <= bm.max * BELLMITE.rageAt) { bm.raged = 1; gs.events.push('bellmiterage') }
            bm.t -= 1 // the cabinet's clock: per-tick, never tick-based — step() runs on through the pause
            if (bm.t <= 0) {
                // the timeout law: the clock runs out, the guard pays — score and
                // a life, and the run proceeds exactly as a kill would
                addScore(gs, BELLMITE.timeoutScore)
                gs.lives += 1
                gs.events.push('bellmitetimeout', '1up')
                gs.bellmite = null
                if (gs.route === 1 && gs.loop >= 1) startCompiler(gs)
                else startDobk(gs)
            } else {
                bm.roam += bm.phase === 'coil' ? 0 : 1 // the roam's clock holds while the mass coils
                bm.phaseT -= 1
                if (bm.phase === 'drift') {
                    // the sparse aimed rounds — plain lines, the dodgeable half
                    if (bm.phaseT % fireGap(gs, bm.raged ? BELLMITE.rageDriftGap : BELLMITE.driftGap) === 0) {
                        const p = bellmitePos(bm)
                        const tp = nearestPilot(gs, p.x, p.y)
                        const dx = tp.x - p.x, dy = tp.y - p.y
                        const d = Math.hypot(dx, dy) || 1
                        gs.bullets.push({ id: gs.nextId++, x: p.x, y: p.y, vx: (dx / d) * BELLMITE.driftSpeed, vy: (dy / d) * BELLMITE.driftSpeed })
                        gs.events.push('bellmitefire')
                    }
                    if (bm.phaseT <= 0) { bm.phase = 'coil'; bm.phaseT = bm.raged ? BELLMITE.rageCoil : BELLMITE.coil; gs.events.push('bellmitecoil') }
                } else if (bm.phase === 'coil') {
                    if (bm.phaseT <= 0) { bm.phase = 'burst'; bm.phaseT = BELLMITE.burst; gs.events.push('bellmiteburst') }
                } else {
                    // the burst: the authored fan of fast bouncing orbs — every
                    // burstGap ticks the mass looses a fan aimed at the nearer
                    // hull (the ricochet grammar: bounce: true, the lane field
                    // folds it, bombs erase it, the Force plugs it, the bits
                    // turn it — only faster than the tank's fan)
                    if (bm.phaseT % fireGap(gs, bm.raged ? BELLMITE.rageBurstGap : BELLMITE.burstGap) === 0) {
                        const p = bellmitePos(bm)
                        const tp = nearestPilot(gs, p.x, p.y)
                        const base = Math.atan2(tp.y - p.y, tp.x - p.x)
                        const half = (BELLMITE.orbN - 1) / 2
                        for (let i = 0; i < BELLMITE.orbN; i++) {
                            const off = (i - half) * BELLMITE.orbSpread
                            gs.bullets.push({ id: gs.nextId++, x: p.x, y: p.y, vx: Math.cos(base + off) * BELLMITE.orbSpeed, vy: Math.sin(base + off) * BELLMITE.orbSpeed, bounce: true })
                        }
                        bm.flashT = 7
                        gs.events.push('bellmitefire')
                    }
                    if (bm.phaseT <= 0) { bm.phase = 'drift'; bm.phaseT = BELLMITE.drift }
                }
                if (bm.flashT > 0) bm.flashT -= 1
            }
        }
    }

    // #2925 Options-launch (L): press while orbs ride the mounts and the pair
    // is thrown forward as one-shot drones — the arcade's throw unarms the
    // shield, so the hull runs naked until a fresh O pod re-arms it. Only
    // DOCKED orbs answer (one still homing cannot be thrown); the verb lives
    // beside POD (B/C, seat one — N/M; seat two G/H) because B is the shell.
    const lPress = !!pad.l && !gs.lHeld
    gs.lHeld = !!pad.l
    if (!frozen && sAlive && lPress && s.opts) {
        let thrown = 0
        for (const o of s.opts) if (o.docked) { o.docked = false; o.fly = true; thrown += 1 }
        if (thrown) gs.events.push('optlaunch')
    }

    // --- force pod (S2): attached rides the worn end; B deploys to the edge; B
    // again (or touching it) recalls; armour rejects it; the wall grinds it.
    // #8117: WEAR turns the Force around — the mounted shell swaps nose↔tail,
    // and recall comes home to the worn end. Deploy is untouched: the shell
    // streams forward from wherever it wore, so every #7372 pin stands, and
    // attached is still a shield at BOTH ends — the gun lives only out there.
    if (gs.pod) {
        const pd = gs.pod
        if (pd.grace > 0) pd.grace -= 1 // #2823: the deploy/recall rhythm
        if (!frozen && sAlive && wearPress && pd.state === 'attached') {
            pd.mount = pd.mount === 'tail' ? 'nose' : 'tail'
            gs.events.push('wear')
        }
        if (!frozen && sAlive && bPress) {
            if (pd.state === 'attached') { pd.state = 'fly'; pd.vx = POD.launch; pd.grace = POD.dockGrace; gs.events.push('podlaunch') }
            else if (pd.state !== 'return') pd.state = 'return'
        }
        if (pd.state === 'attached') { pd.x = podHomeX(s, pd); pd.y = s.y }
        else if (pd.state === 'fly') {
            // #11410: the shell streams on its own vector — launch carries it
            // forward, a rebound off a hull plate carries it back. The edge
            // park is a FORWARD law: only a shell still streaming out may wait
            // at the screen edge; a rebounded shell streams home and is never
            // parked (#7294's forward-vacuum law is untouched — this is the
            // shell's own vector, not the ship vacuuming its launch back)
            pd.x += pd.vx ?? POD.launch
            if ((pd.vx ?? POD.launch) > 0 && pd.x >= gs.camX + W - POD.parkPad) { pd.x = gs.camX + W - POD.parkPad; pd.state = 'park' }
        }
        // #7294 scout round 2: the proximity vacuum is a PARK law, never a FLY
        // law — the deployed shell streams forward, and a ship chasing it
        // downrange never vacuums its own launch back. The tail mount made
        // this bite: launch (3.6) outruns the ship (≤3.4), so a stern-launched
        // shell was overtaken by its own stream and sat inside the dock radius
        // the moment its grace expired — deploy was a no-op whenever the ship
        // flew right, against the #8117 law above ("deploy is untouched: the
        // shell streams forward from wherever it wore"). The edge touch-recall
        // stands (#2823): the ship flies into the shell waiting at the screen
        // edge and takes it home. #11410: a REBOUNDED shell streams back at
        // the pilot on its own vector — the same touch catches it coming home
        // (the rebound-retrieval technique); the grace gate still guards the
        // launch, so #7294's forward vacuum never bites.
        if (!frozen && sAlive && (pd.state === 'park' || (pd.state === 'fly' && (pd.vx ?? POD.launch) < 0)) &&
            !(pd.grace > 0) &&
            Math.hypot(pd.x - s.x, pd.y - s.y) <= POD.dock) { pd.state = 'attached'; gs.events.push('poddock') }
        if (pd.state === 'return') {
            const dx = podHomeX(s, pd) - pd.x, dy = s.y - pd.y
            const m = Math.max(1e-6, Math.hypot(dx, dy))
            if (m <= POD.dock) { pd.state = 'attached'; gs.events.push('poddock') }
            else { pd.x += (dx / m) * POD.recall; pd.y += (dy / m) * POD.recall }
        }
        // #7372 item 2: the Force is a forward gun — a deployed shell answers
        // on its own cadence, the cabinet's independent attacker: detach it and
        // it streams forward whether or not the throat is held. Attached or
        // flying home it stays a shield; the gun lives only out there.
        // #10963: the original scales the deployed stream with the rung —
        // L1 one way forward, L2 the V pair, L3 the cabinet's K: two ways
        // forward plus one up and one down. The vertical pair holds the
        // shell's world column (the parked shell drifts with the world and is
        // lost when the column falls behind the camera — podlost's own law,
        // extended to what the shell looses); the fan pair diverges from the
        // lane and culls at the field's walls like the bit fan's streams.
        if (!frozen && sAlive && (pd.state === 'fly' || pd.state === 'park')) {
            pd.cd = (pd.cd ?? 0) - 1
            if (pd.cd <= 0) {
                const rung = pd.level ?? 1
                if (rung >= 3) {
                    // the K: arms straddle the lane (±2), the columns rise and
                    // sink through it — the letter reads off the shell itself
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y - 3, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y + 1, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: -POD.vertVy, vert: true })
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: POD.vertVy, vert: true })
                } else if (rung >= 2) {
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: -POD.fanVy })
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: POD.fanVy })
                } else {
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                }
                pd.cd = POD.fireCd
                gs.events.push('shot')
            }
        }
        // #9855 bullet 2: the ladder's answer — from level 2 the docked shell
        // fires the collected crystal (level 1 keeps #7372's shield-only law).
        // The bolt's own cadence; the colors are red-fast / blue-rebounding /
        // yellow-heavy. Attached only: the deployed gun above is unchanged.
        if (!frozen && sAlive && pd.state === 'attached' && (pd.level ?? 1) >= 2) {
            pd.fcd = (pd.fcd ?? 0) - 1
            if (pd.fcd <= 0) {
                const cr = CRYSTAL_COLORS.includes(pd.crystal) ? pd.crystal : 'r'
                // scout r38 (#11790): the cabinet's attach law — the special
                // weapon fires WHERE THE POD IS ATTACHED. A tail-worn shell
                // looses its crystal BACKWARD (dir -1, born at the shell's tail
                // edge) so the worn end answers the mob from behind, the way
                // the 1987 cabinet lets a tail Force shoot backwards; the nose
                // keeps feeding the forward stream.
                const back = pd.mount === 'tail'
                gs.shots.push({ id: gs.nextId++, x: back ? pd.x - 8 : pd.x + 8, y: pd.y, kind: 'f', size: cr === 'y' ? 1 : 0, pierce: false, hit: [], vy: cr === 'b' ? 1.8 : 0, crystal: cr, dir: back ? -1 : 0 })
                pd.fcd = CRYSTAL.cd[cr]
                gs.events.push('fshot')
            }
        }
        if (pd.state !== 'attached') {
            // armour shrugs the shell off — the pod cannot push a dread forward.
            // #11410: the refusal is a REBOUND — a shell meets a hull plate and
            // is thrown back toward the pilot instead of parking at the edge
            // (the cabinet's technique: "fire your pod at a wall to shorten the
            // distance it travels so you can get it back onto your ship
            // quicker"); a rebounded shell meets the far face of a plate behind
            // it and is refused again. The straddle test is the same from
            // either side; the clamp picks the face the shell met, and the
            // bounce is slower than the launch — the plate wins the exchange.
            for (const e of gs.enemies) {
                if (e.kind !== 'hullseg') continue
                if (!(pd.x + POD.rad > e.x && pd.x - POD.rad < e.x + e.len)) continue
                if (pd.y <= e.y0 - 4 || pd.y >= e.y1 + 4) continue
                if (pd.state === 'fly') {
                    gs.events.push('strain') // #2823: the refusal grunts (shell throttles the cadence)
                    gs.events.push('podbounce') // #11410: the plate's answer, a duller knock
                    const hitFace = (pd.vx ?? POD.launch) >= 0 // #11436: which plate face the shell met
                    const hitSp = Math.abs(pd.vx ?? POD.launch) // #11436: impact speed — the knock scales to it
                    if (hitFace) { pd.x = e.x - POD.rad; pd.vx = -POD.bounce }
                    else { pd.x = e.x + e.len + POD.rad; pd.vx = POD.bounce }
                    gs.lastBounce = { x: hitFace ? e.x : e.x + e.len, y: pd.y, sp: hitSp } // #11436: the clamp point — the draw layer spends it for the visible knock
                } else if (pd.state === 'return') {
                    gs.events.push('strain'); pd.x = e.x - POD.rad // return: held at the plate, as before
                }
                // #11410 'park' is skipped on purpose: a parked shell is frozen
                // in world coords and a plate spawns ahead at the camera's own
                // drift — the two share a rate, so a plate can never walk into
                // a parked shell. The grind law's shell is abandoned, not
                // grounded: it drifts off the camera's left edge and pods-losts
                // (the rtypecheck grind test still holds — nothing parks forever).
            }
            if (p1 && p1.dyingT === 0 && pd.x + POD.rad > p1.x && pd.y > 34 && pd.y < 200) { gs.events.push('strain'); pd.x = p1.x - POD.rad }
            // #2911: the tank's slab refuses the shell too — the leg alley does not
            if (dk && dk.dyingT === 0 && pd.x + POD.rad > dk.x && pd.y > DOBK.bodyTop - 4 && pd.y < DOBK.bodyBot + 4) { gs.events.push('strain'); pd.x = dk.x - POD.rad }
            if (pd.x < gs.camX - 6) { gs.pod = null; gs.events.push('podlost') }
        }
    }

    // --- enemies
    for (let i = gs.enemies.length - 1; i >= 0; i--) {
        const e = gs.enemies[i]
        e.anim += 1
        if (e.inv > 0) e.inv -= 1
        if (e.on === 'p1' || e.on === 'p2') {
            const host = e.on === 'p1' ? p1 : p2
            if (host && host.dyingT === 0) { e.x = host.x + e.ox; e.y = e.oy + (host.swayOff || 0) + (e.kind === 'pod' ? Math.sin(gs.tick * 0.05) * 3 : 0) }
            else if (host) { gs.enemies.splice(i, 1); continue }
        }
        if (e.kind === 'larva') {
            if (e.state === 'dive') { e.x += e.vx; e.y += e.vy }
            else if (e.state === 'windup') {
                e.stateT -= 1
                e.x -= 0.35
                if (e.stateT <= 0) {
                    const tp = nearestPilot(gs, e.x, e.y) // S4 decoy law: divers take the nearest hull
                    const dx = tp.x - e.x, dy = tp.y - e.y
                    const m = Math.max(1e-6, Math.hypot(dx, dy))
                    e.vx = (dx / m) * 1.9; e.vy = (dy / m) * 1.9
                    e.state = 'dive'; gs.events.push('warn')
                }
            } else {
                e.x += e.vx
                e.sine += 0.08
                e.y = e.baseY + Math.sin(e.sine) * 22
                if (e.dive && e.x < gs.camX + W - 60 && !frozen) { e.state = 'windup'; e.stateT = 42 }
            }
            if (e.x < gs.camX - 24) { gs.enemies.splice(i, 1); continue }
        } else if (e.kind === 'turret') {
            const tp = nearestPilot(gs, e.x, e.y) // S4: the guns take the nearer hull
            // #8024 the wound's own guns do not AIM: a wall gun speaks down the
            // corridor — straight left at its muzzle's height. Aimed fire from a
            // face is a duel the flip-band pilot cannot win (measured: every
            // extra aimed source spent the teach bank and the win floor); a
            // horizontal round only hunts the hull that flies AT the wound.
            // The colony's guns spend NO rng — tick arithmetic keeps the tuned
            // stream theirs (the carriers' law, #2818).
            e.aim = e.wall ? Math.PI : Math.atan2(tp.y - e.y, tp.x - e.x)
            e.cd -= 1
            if (e.cd <= 0 && !frozen && e.x > gs.camX && e.x < gs.camX + W + 10) {
                if (e.wall) {
                    // the muzzle clears the face by 3 px (the slab turret's own
                    // standoff); the round rides the corridor's edge home
                    const my = e.edgeUp ? 9 : -9
                    gs.bullets.push({ id: gs.nextId++, x: e.x, y: e.y + my, vx: -1.3, vy: 0, warm: 1 })
                    e.cd = fireGap(gs, COLONY.cdF + ((e.id * 37) % 61)) // #11105
                } else {
                    const dx = tp.x - e.x, dy = tp.y - e.y
                    const m = Math.max(1e-6, Math.hypot(dx, dy))
                    gs.bullets.push({ id: gs.nextId++, x: e.x, y: e.y + (e.edgeUp ? -6 : 6), vx: (dx / m) * 1.3, vy: (dy / m) * 1.3 })
                    e.cd = fireGap(gs, 95 + Math.floor(rng(gs) * 55)) // #11105
                }
                if (hotGuns(gs, e)) e.cd = Math.floor(e.cd * 0.75)   // #2906
                e.anim = 0
                gs.events.push('tsfire')
            }
        } else if (e.kind === 'pod') {
            if (e.state === 'enter') {
                // ease into the station: the arcade pod bleeds speed as it
                // reaches its post, it does not hit a wall and stop (#2818).
                // Approach speed never exceeds the old steady 0.9 — the polish
                // must not pull the volley clock earlier than the script meant.
                e.x -= Math.max(0.22, Math.min(0.9, (e.x - e.anchorX) * 0.05))
                if (e.x <= e.anchorX) { e.state = 'hold'; e.baseY = e.y; e.bob = 0; e.hover = 0 }
            } else if (e.state === 'hold') {
                // lazy hover: the bob eases in over ~¾ s from the settle
                e.hover = (e.hover || 0) + 1
                e.y = e.baseY + Math.sin((e.bob += 0.045)) * 10 * Math.min(1, e.hover / 45)
                e.cd -= 1
                if (e.cd <= 0 && e.shots > 0 && !frozen && e.x > gs.camX + 10 && e.x < gs.camX + W + 10) {
                    gs.missiles.push({ id: gs.nextId++, x: e.x - 6, y: e.y, a: Math.PI, spd: 0.75, t: 300 })
                    e.shots -= 1
                    // staggered cadence: a fixed 170-tick volley reads metronomic
                    // (#2818). Arithmetic on (id, shots) — NOT gs.rng — so the
                    // stream stays byte-identical to the tuned baseline: the
                    // autopilot law stays an honest, stable measure.
                    e.cd = fireGap(gs, 152 + ((e.id * 17 + e.shots * 41) % 36)); gs.events.push('missile') // #11105
                    if (hotGuns(gs, e)) e.cd = Math.floor(e.cd * 0.75)   // #2906
                    if (e.shots <= 0) { e.state = 'flee'; e.vx = -1.4 }
                }
            } else { e.x += e.vx }
            if (e.x < gs.camX - 22) { gs.enemies.splice(i, 1); continue }
        } else if (e.kind === 'bitpod') {
            // carrier: eases into its station, bobs, creeps west; the camera
            // grinds it down if nobody answers the invitation
            if (e.state === 'enter') {
                e.x -= Math.max(0.2, Math.min(0.9, (e.x - e.anchorX) * 0.05))
                if (e.x <= e.anchorX) { e.state = 'hold'; e.holdT = 0 }
            } else {
                e.holdT += 1
                e.x += e.vx
            }
            e.y = e.baseY + Math.sin((e.bob += 0.04)) * 7 * Math.min(1, (e.holdT || 0) / 40)
            if (e.stingCd > 0) e.stingCd -= 1 // #2937: the launcher cycles
            if (e.x < gs.camX - 24) { gs.enemies.splice(i, 1); continue }
        } else if (e.kind === 'sting') {
            // #2937 the committed line: no lanes, no tracking, no pull-up —
            // it was aimed where the hull WAS the moment the bay answered
            e.t += 1
            e.x += e.vx; e.y += e.vy
            if (e.x < gs.camX - 24 || e.x > gs.camX + W + 30) { gs.enemies.splice(i, 1); continue }
            if (e.y < FIELD_TOP - 12 || e.y > FIELD_BOT + 12) { gs.enemies.splice(i, 1); continue }
        } else if (e.kind === 'crawler') {
            // #8117 the stage-4 mob: crawl in from BEHIND, spit, charge through.
            // The world vx rides the camera push plus its own legs, so on screen
            // it climbs in from the left edge — the one door the nose-worn Force
            // cannot answer. The guns' cadence is arithmetic on (id, shots):
            // the #2818 stagger law, zero rng draws.
            e.anim += 1 // the legs and the hover bob tick together
            if (e.state === 'enter') {
                e.x += gs.scroll + CRAWL.enter
                e.stateT += 1
                if (e.stateT >= CRAWL.holdT) { e.state = 'hold'; e.baseY = e.y; e.cd = fireGap(gs, 18) } // #11105
            } else if (e.state === 'hold') {
                e.x += gs.scroll // rides the push: holds its screen column while the guns speak
                const tp = nearestPilot(gs, e.x, e.y) // S4 law: the guns take the nearer hull
                e.baseY += Math.max(-0.8, Math.min(0.8, (tp.y - e.baseY) * 0.05)) // the guns track the hull's band
                e.y = e.baseY + Math.sin(e.anim * 0.06) * 3 // the hover bob
                e.cd -= 1
                if (e.cd <= 0 && e.shots > 0 && !frozen && e.x > gs.camX + 4) {
                    // a flat chase round at the band the hull left: the lane fold
                    // reads horizontal fire exactly, so the honest brain sees it
                    // coming and the stand-off is answered by leaving the band
                    gs.bullets.push({ id: gs.nextId++, x: e.x + 6, y: e.y, vx: CRAWL.fireSpd, vy: 0 })
                    e.shots -= 1
                    e.cd = fireGap(gs, CRAWL.gap + ((e.id * 13) % 9)) // #11105
                    gs.events.push('crawlfire')
                    if (e.shots <= 0) e.state = 'leave'
                }
            } else { // leave — the charge through the yard, out the right edge
                e.x += gs.scroll + CRAWL.leave
                if (e.x > gs.camX + W + 24) { gs.enemies.splice(i, 1); continue }
            }
        } else if (e.kind === 'gond') {
            // #7981 the ring: the circle turns on pure tick arithmetic, one orb
            // answers per staggered clock, and the cascade is the curtain. The
            // ring is world-fixed — it enters with the scroll and leaves behind
            // it like the slabs do.
            if (e.dyingT > 0) {
                e.dyingT -= 1
                if (e.dyingT === 0) gs.enemies.splice(i, 1)
                continue
            }
            e.ang += GOND.spin
            e.t += 1
            for (const o of e.orbs) if (o.flash > 0) o.flash -= 1
            if (e.x < gs.camX - 40) { gs.enemies.splice(i, 1); continue } // missed: the scroll takes it
            e.fireT -= 1
            // #7981 the guard fires at the pilot who approaches — once the ring
            // is past the hull's column it is a silent wreck the scroll carries
            // away; point-blank fire from a grinding ring is not the cabinet's law
            if (e.fireT <= 0 && !frozen && e.x > gs.camX + W * 0.5 && e.x < gs.camX + W + 10) {
                const tp = nearestPilot(gs, e.x, e.y)
                for (let k = 0; k < e.orbs.length; k++) {
                    const idx = (e.fireIdx + k) % e.orbs.length
                    if (e.orbs[idx].hp <= 0) continue
                    const a = e.ang + (idx * Math.PI * 2) / e.orbs.length
                    const ox = e.x + Math.cos(a) * GOND.r, oy = e.y + Math.sin(a) * GOND.r
                    const dx = tp.x - ox, dyy = tp.y - oy
                    const m = Math.max(1e-6, Math.hypot(dx, dyy))
                    gs.bullets.push({ id: gs.nextId++, x: ox, y: oy, vx: (dx / m) * 1.3, vy: (dyy / m) * 1.3 })
                    e.fireIdx = (idx + 1) % e.orbs.length
                    e.fireT = fireGap(gs, GOND.fireCd) // #11105
                    gs.events.push('gondfire')
                    break
                }
                if (e.fireT <= 0) e.fireT = fireGap(gs, GOND.fireCd) // no live orb left: the clock rests (#11105)
            }
        } else if (e.kind === 'duelist') {
            // #2934 — the duel. Three phases: it closes to a stand-off, hunts
            // the nearer hull across every lane (this is the reactive enemy —
            // gun first, then the body), and when its clock expires it crouches
            // and throws one committed pass. Zero rng: every decision is
            // arithmetic on live positions, so pressed streams replay
            // hash-for-hash and the autopilot's duel is the pilot's duel.
            e.t += 1
            const tp = nearestPilot(gs, e.x, e.y)
            // the stand-off rides the pilot, never off the right edge —
            // a pushed-out duel is still a duel on the screen, not a ghost
            const wantX = Math.min(tp.x + DUEL.range, gs.camX + W - 20)
            if (e.state === 'enter') {
                if (e.x > wantX) e.x -= Math.max(0.35, Math.min(1.2, (e.x - wantX) * 0.05))
                else e.state = 'hunt'
                e.y += clamp(tp.y - e.y, -DUEL.track * 0.8, DUEL.track * 0.8)
            } else if (e.state === 'hunt') {
                if (e.x > wantX) e.x -= DUEL.close
                else if (e.x < wantX) e.x += DUEL.back
                e.y += clamp(tp.y - e.y, -DUEL.track, DUEL.track) // it answers the stick — just slower
                e.cd -= 1
                if (e.cd <= 0 && !frozen && e.x > gs.camX && e.x < gs.camX + W + 10) {
                    const dx = tp.x - e.x, dyy = tp.y - e.y
                    const m = Math.max(1e-6, Math.hypot(dx, dyy))
                    gs.bullets.push({ id: gs.nextId++, x: e.x - 6, y: e.y, vx: (dx / m) * 1.3, vy: (dyy / m) * 1.3, dart: 1 }) // #2938 its own dart-round
                    e.cd = fireGap(gs, DUEL.fireCd) // #11105
                    gs.events.push('duelfire')
                }
                if (e.t >= DUEL.commitAt) { e.state = 'windup'; e.stateT = DUEL.windup; gs.events.push('duelwind') }
            } else if (e.state === 'windup') {
                e.stateT -= 1
                if (e.stateT <= 0) {
                    const t2 = nearestPilot(gs, e.x, e.y) // the crouch aims at the last instant
                    const dx = t2.x - e.x, dyy = t2.y - e.y
                    const m = Math.max(1e-6, Math.hypot(dx, dyy))
                    e.vx = (dx / m) * DUEL.dash; e.vy = (dyy / m) * DUEL.dash
                    e.flashT = DUEL.flash // #2938 the release flash — the pass announces itself
                    e.state = 'dash'; e.near = 1e9; gs.events.push('warn') // #2952 the graze ledger opens with the commitment
                }
            } else { // dash: one straight commitment — grind, edge or grave
                e.x += e.vx; e.y += e.vy
                // #2952 the graze ledger: how close did the pass come to a hull
                // that was live and naked (not flashing)? Zero rng — arithmetic on
                // live positions, so a dodged pass pays the same on every replay.
                for (const p of [gs.ship, gs.wing]) {
                    if (!p || p.dead || p.out || p.inv > 0) continue
                    if (Math.abs(e.x - p.x) < 10) e.near = Math.min(e.near, Math.abs(e.y - p.y))
                }
            }
            if (e.flashT > 0) e.flashT -= 1 // #2938 the flash burns brief
            // #2938 armour reads — the slab refuses the duel too. Prowling phases
            // are shoved clear of the lip they reach over (refuse-and-shove, the
            // shell's own law); a committed pass meets steel and BURNS on the
            // face — grind, edge, or grave, and here it is the edge. Riding a
            // slab with your wings through it read as a rendering bug; now the
            // plate is cover and the hunter reads it like the pilot must.
            let grinding = false
            let spentOnSteel = false
            for (const s of gs.enemies) {
                if (s.kind !== 'hullseg') continue
                if (!(e.x + 7 > s.x && e.x - 7 < s.x + s.len && e.y > s.y0 - 5 && e.y < s.y1 + 5)) continue
                grinding = true
                if (e.state === 'dash') {
                    gs.events.push('duelgrind')
                    gs.lastHitX = e.x; gs.lastHitY = e.y
                    spentOnSteel = true
                    break
                }
                const up = s.y0 - 5, dn = s.y1 + 5 // the two lips of the plate
                const upOK = up >= FIELD_TOP + 4, dnOK = dn <= FIELD_BOT - 4
                e.y = !upOK ? dn : !dnOK ? up : (e.y - up <= dn - e.y ? up : dn)
                e.y = clamp(e.y, FIELD_TOP + 4, FIELD_BOT - 4)
                e.x += DUEL.grind // the plate wins the square
            }
            if (spentOnSteel) { gs.enemies.splice(i, 1); continue } // the pass is spent against steel
            if (grinding && !e.grindT) gs.events.push('duelgrind') // one cry per grind, not per tick
            e.grindT = grinding ? 1 : 0
            e.y = clamp(e.y, FIELD_TOP + 4, FIELD_BOT - 4) // the duel stays between the rails
            if (e.x < gs.camX - 24 || (e.state === 'dash' && e.x > gs.camX + W + 30)) {
                // #2952 the dodge pays: a pass that came at a hull and died
                // off-screen without touching it was DODGED — defender-era
                // near-miss money, keyed to the closest approach. A pass spent
                // on steel (#2938) or on a hull stays unpaid: the spend IS the
                // pass; only the pilot who wasn't there collects.
                if (e.state === 'dash' && !e.spent && e.near <= DUEL.graze) {
                    addScore(gs, DUEL.grazeScore); gs.events.push('duelgraze'); gs.grazeAnn = 60
                }
                gs.enemies.splice(i, 1); continue
            }
        }
        // hullseg: anchored to world; scrolls out of life behind the camera
        if (e.kind === 'hullseg' && e.x + e.len < gs.camX - 8) { gs.enemies.splice(i, 1); continue }
        // #8024 the colony's guns scroll out behind the camera too — the wound
        // does not follow the convoy into the next area
        if (e.wall && e.kind !== 'hullseg' && e.x < gs.camX - 24) { gs.enemies.splice(i, 1); continue }
    }

    // --- player shots
    const lance = (q) => (q.kind === 'l' ? POD.laserTiers[q.size] : 0)
    for (let i = gs.shots.length - 1; i >= 0; i--) {
        const q = gs.shots[i]
        if (q.kind === 'm') {
            // #8957 the pilot's missiles: a V-launch, then the hunter's own
            // budget mirrored for the seat — hunt the nearest threat for
            // mslHome ticks, straighten, and sail past. The field and the
            // left edge take them; the right-edge cull below still answers.
            if (q.t > 0) {
                q.t -= 1
                const th = nearestEnemy(gs, q.x, q.y)
                if (th) {
                    const ey = th.y ?? ((th.y0 ?? q.y) + (th.y1 ?? q.y)) / 2
                    const want = Math.atan2(ey - q.y, th.x - q.x)
                    let da = want - q.a
                    while (da > Math.PI) da -= Math.PI * 2
                    while (da < -Math.PI) da += Math.PI * 2
                    q.a += clamp(da, -CFG.mslTurn, CFG.mslTurn)
                }
            }
            q.x += Math.cos(q.a) * CFG.mslSpeed
            q.y += Math.sin(q.a) * CFG.mslSpeed
            if (q.y < FIELD_TOP - 4 || q.y > FIELD_BOT + 4 || q.x < gs.camX - 14) { gs.shots.splice(i, 1); continue }
        } else {
            // #10963: the K's vertical columns hold their world column (the
            // shell drifts with the world; what it looses rides the same
            // drift) — every other stream flies forward on its own speed
            q.x += q.vert ? 0 : q.kind === 'v' ? CFG.vulcanSpeed : q.kind === 'l' ? POD.laserSpeed
                // scout r38 (#11790): a tail-worn bolt sails the other way —
                // the cabinet's backwards shot, same speed, same rebound law
                : q.kind === 'f' ? (q.dir === -1 ? -CRYSTAL.spd[q.crystal ?? 'r'] : CRYSTAL.spd[q.crystal ?? 'r']) : CFG.waveSpeed
            if (q.vy) {
                q.y += q.vy // fanned bit-streams and the pod's V/K drift outward; gone when they leave the field
                if (q.kind === 'f' && q.crystal === 'b') {
                    // #9855: the blue wave does not leave the field — it rebounds.
                    // The field's walls are its mirrors, and it keeps sailing.
                    if (q.y < FIELD_TOP) { q.y = FIELD_TOP; q.vy = Math.abs(q.vy) }
                    else if (q.y > FIELD_BOT) { q.y = FIELD_BOT; q.vy = -Math.abs(q.vy) }
                } else if (q.y < FIELD_TOP || q.y > FIELD_BOT || (q.vert && q.x < gs.camX - 6)) { gs.shots.splice(i, 1); continue }
            }
        }
        // scout r38 (#11790): the backwards shot dies behind the camera's left
        // edge the way every other stream dies past the right one. The line
        // sits BELOW the worst-case birth: a hull pinned at the left clamp
        // wears its shell off-screen (camX - 12), so its bolts are born at
        // camX - 20 and must not die in the same tick — at the wall the
        // backwards stream is the cabinet's own dead end, mid-screen it sails
        // the full width and vanishes past the edge
        if (q.x > gs.camX + W + 20 || (q.dir === -1 && q.x < gs.camX - 60)) { gs.shots.splice(i, 1); continue }
        let dead = false

        // vs missiles (any shot can down a hunter)
        for (let m = gs.missiles.length - 1; m >= 0; m--) {
            const ms = gs.missiles[m]
            if (ms.x > q.x - 8 && ms.x < q.x + lance(q) + 8 && Math.abs(ms.y - q.y) < (q.kind === 'w' ? CFG.waveTiers[q.size] + (q.hx ?? 0) : q.kind === 'l' ? 5 + (q.wy ?? 0) : 6)) {
                gs.missiles.splice(m, 1); addScore(gs, 50); gs.events.push('boom')
                if (!q.pierce) dead = true
                break
            }
        }

        // vs enemies / hull armour
        if (!dead) {
            for (let m = gs.enemies.length - 1; m >= 0; m--) {
                const e = gs.enemies[m]
                if (q.hit.includes(e.id)) continue
                let struck = false
                let gondHitOi = -1
                if (e.kind === 'hullseg') struck = q.x + lance(q) + 2 > e.x && q.x < e.x + e.len && q.y > e.y0 && q.y < e.y1
                else if (e.kind === 'larva') struck = q.kind === 'l'
                    ? e.x > q.x - 5 && e.x < q.x + lance(q) + 5 && Math.abs(e.y - q.y) < 6 + (q.wy ?? 0) * 2
                    : Math.abs(e.x - q.x) < 9 && Math.abs(e.y - q.y) < (q.kind === 'w' ? CFG.waveTiers[q.size] + 4 + (q.hx ?? 0) * 2 : 6)
                else if (e.kind === 'turret') struck = q.kind === 'l'
                    ? e.x > q.x - 5 && e.x < q.x + lance(q) + 5 && Math.abs(e.y - q.y) < 7 + (q.wy ?? 0) * 2
                    : Math.abs(e.x - q.x) < 9 && Math.abs(e.y - q.y) < (q.kind === 'w' ? CFG.waveTiers[q.size] + 4 + (q.hx ?? 0) * 2 : 7)
                else if (e.kind === 'pod') struck = q.kind === 'l'
                    ? e.x > q.x - 7 && e.x < q.x + lance(q) + 7 && Math.abs(e.y - q.y) < 8 + (q.wy ?? 0) * 2
                    : Math.abs(e.x - q.x) < 11 && Math.abs(e.y - q.y) < (q.kind === 'w' ? CFG.waveTiers[q.size] + 4 + (q.hx ?? 0) * 2 : 8)
                else if (e.kind === 'bitpod') struck = q.kind === 'l'
                    ? e.x > q.x - 9 && e.x < q.x + lance(q) + 9 && Math.abs(e.y - q.y) < 10 + (q.wy ?? 0) * 2
                    : Math.abs(e.x - q.x) < 13 && Math.abs(e.y - q.y) < (q.kind === 'w' ? CFG.waveTiers[q.size] + 5 + (q.hx ?? 0) * 2 : 10)
                else if (e.kind === 'duelist') struck = q.kind === 'l' // #2934 soft airframe, pod-sized box
                    ? e.x > q.x - 7 && e.x < q.x + lance(q) + 7 && Math.abs(e.y - q.y) < 8 + (q.wy ?? 0) * 2
                    : Math.abs(e.x - q.x) < 11 && Math.abs(e.y - q.y) < (q.kind === 'w' ? CFG.waveTiers[q.size] + 4 + (q.hx ?? 0) * 2 : 8)
                else if (e.kind === 'sting') struck = q.kind === 'l' // #2937 dart-small; the lance still catches it
                    ? e.x > q.x - 5 && e.x < q.x + lance(q) + 5 && Math.abs(e.y - q.y) < 6 + (q.wy ?? 0) * 2
                    : Math.abs(e.x - q.x) < 8 && Math.abs(e.y - q.y) < (q.kind === 'w' ? CFG.waveTiers[q.size] + 3 + (q.hx ?? 0) * 2 : 6)
                else if (e.kind === 'crawler') struck = q.kind === 'l' // #8117 soft carapace — the larva-sized box pays
                    ? e.x > q.x - 5 && e.x < q.x + lance(q) + 5 && Math.abs(e.y - q.y) < 6 + (q.wy ?? 0) * 2
                    : Math.abs(e.x - q.x) < 9 && Math.abs(e.y - q.y) < (q.kind === 'w' ? CFG.waveTiers[q.size] + 4 + (q.hx ?? 0) * 2 : 6)
                else if (e.kind === 'gond' && e.dyingT === 0) {
                    // #7981 the ring: live orbs first — soft bodies, any arm pops
                    // them — then the core between the turning circles: armoured
                    // to the vulcan, open to the charge arms, and open to
                    // everything once the circle has fallen. A cascading ring is
                    // a wreck: the stream flies through it, no re-kill, no farm.
                    const half = q.kind === 'w' ? CFG.waveTiers[q.size] + 4 : 7
                    for (let oi = 0; oi < e.orbs.length; oi++) {
                        if (e.orbs[oi].hp <= 0) continue
                        const a = e.ang + (oi * Math.PI * 2) / e.orbs.length
                        const ox = e.x + Math.cos(a) * GOND.r, oy = e.y + Math.sin(a) * GOND.r
                        if (Math.abs(ox - q.x) < GOND.orbR + 4 && Math.abs(oy - q.y) < half) { gondHitOi = oi; struck = true; break }
                    }
                    if (!struck && Math.abs(e.x - q.x) < GOND.coreR + 4 && Math.abs(e.y - q.y) < half + 1) struck = true
                }
                if (!struck) continue
                if (e.kind === 'gond') {
                    // #7981 the shot spends itself on one body of the ring: an orb
                    // pops, or the core answers — armoured to the vulcan (the clank
                    // is the law: the stream alone never opens the heart), open to
                    // the charge arms even while the circle turns, and open to
                    // everything once the ring has fallen
                    // #9855: yellow's heavy bite lands on the ring — orb or
                    // core, the structures take its weight
                    const dmg = q.kind === 'w' ? 2 : q.kind === 'l' ? q.size + 1 : q.kind === 'f' && q.crystal === 'y' ? 2 : 1
                    if (gondHitOi >= 0) {
                        const o = e.orbs[gondHitOi]
                        o.hp -= dmg
                        o.flash = 5
                        const a = e.ang + (gondHitOi * Math.PI * 2) / e.orbs.length
                        gs.lastHitX = e.x + Math.cos(a) * GOND.r
                        gs.lastHitY = e.y + Math.sin(a) * GOND.r
                        if (o.hp <= 0) { addScore(gs, 100); gs.events.push('gondpop') } else gs.events.push('hit')
                        q.hit.push(e.id)
                        if (!q.pierce) { dead = true; break } // the round spends itself on the body
                        continue
                    }
                    gs.lastHitX = e.x; gs.lastHitY = e.y
                    const ring = e.orbs.some((o) => o.hp > 0)
                    if (q.kind === 'v' && ring) { gs.events.push('gondclank'); dead = true; break }
                    e.hp -= dmg
                    if (e.hp <= 0) {
                        e.hp = 0
                        e.dyingT = GOND.die
                        addScore(gs, GOND.score)
                        gs.events.push('gondkill')
                    } else gs.events.push('gondhit')
                    q.hit.push(e.id)
                    if (!q.pierce) { dead = true; break } // the round spends itself on the heart
                    continue
                }
                if (e.kind === 'hullseg') { gs.events.push('clank'); dead = true; break } // armour eats it — the walls do not open for anyone (#9855)
                gs.lastHitX = e.x; gs.lastHitY = e.y
                // #9855: yellow's heavy bite is a ground-breaker's — turrets take
                // its weight; soft bodies take the standard chip
                e.hp -= q.kind === 'f' && q.crystal === 'y' && e.kind === 'turret' ? 2
                    : q.kind === 'w' ? 2 : q.kind === 'l' ? q.size + 1 : q.charged ? q.size + 2 : 1
                q.hit.push(e.id)
                gs.events.push('hit')
                // #2937 the carrier answers fire while the answer still flies: a
                // live hit that does NOT kill it spits an interceptor (the kill
                // shot only spills cargo — the wreck law stands untouched), and
                // the bay's cycle time means a vulcan stream gets one reply, not
                // a swarm
                if (e.kind === 'bitpod' && e.hp > 0 && !frozen && e.stingCd <= 0) {
                    launchSting(gs, e); e.stingCd = STING.cd
                }
                if (e.hp <= 0) {
                    gs.enemies.splice(m, 1)
                    addScore(gs, e.kind === 'larva' ? 100 : e.kind === 'turret' ? 200 : e.kind === 'bitpod' ? 400 : e.kind === 'sting' ? STING.score : e.kind === 'crawler' ? CRAWL.score : 300)
                    gs.events.push('boom')
                    if (e.kind === 'bitpod') releaseBits(gs, e) // #2835: the cargo breaks loose
                    else if (e.kind === 'crawler') releaseCrawl(gs, e) // #11466: the armour pays its cargo
                }
                if (!q.pierce) { dead = true }
                break
            }
        }

        // vs Phase-1: armour unless the maw gapes
        if (!dead && p1 && p1.dyingT === 0 && q.x + lance(q) >= p1.x) {
            const coreY = 120
            if (p1.mouth === 'open' && Math.abs(q.y - coreY) < 16) {
                // #9855: yellow's heavy bite opens the gape's heart faster
                p1.coreHp -= q.kind === 'f' && q.crystal === 'y' ? 2
                    : q.kind === 'w' ? 2 : q.kind === 'l' ? q.size + 1 : q.charged ? q.size + 2 : 1
                gs.events.push('corehit')
                if (p1.coreHp <= 0) {
                    p1.dyingT = 170
                    openPortal(gs) // #8493 the fork opens with the death cascade
                    addScore(gs, 2000)
                    gs.events.push('bigboom')
                    gs.enemies = gs.enemies.filter((e) => !(e.on === 'p1'))
                    gs.bullets.length = 0
                    gs.missiles.length = 0
                }
                dead = true // the blast stops at the armor — even the wave spends itself in the maw
            } else {
                gs.events.push('clank')
                dead = true
            }
        }
        // vs Phase-2: plating eats fire; the twin cores only open on their vents
        if (!dead && p2 && p2.dyingT === 0 && q.x + lance(q) >= p2.x) {
            let struckCore = -1
            for (let ci = 0; ci < 2; ci++) {
                const c = p2.cores[ci]
                if (c.hp > 0 && c.mouth === 'open' && Math.abs(q.y - (CORE_Y[ci] + p2.swayOff)) < 16) { struckCore = ci; break }
            }
            if (struckCore >= 0) {
                const c = p2.cores[struckCore]
                // #9855: yellow's heavy bite lands on the ports too
                c.hp -= q.kind === 'f' && q.crystal === 'y' ? 2
                    : q.kind === 'w' ? 2 : q.kind === 'l' ? q.size + 1 : q.charged ? q.size + 2 : 1
                gs.lastHitX = p2.x + 14; gs.lastHitY = CORE_Y[struckCore] + p2.swayOff
                gs.events.push('corehit')
                if (c.hp <= 0) {
                    c.hp = 0
                    addScore(gs, 1500)
                    gs.events.push('coredown')
                    const other = p2.cores[1 - struckCore]
                    if (other.hp > 0) {
                        if (!other.enraged) { other.enraged = true; other.mouthT = Math.ceil(other.mouthT / 2); gs.events.push('enrage') }
                        gs.p2.port = 1 - struckCore // #2835: the survivor inherits the salvo turn — a burned port never silences the face
                    } else {
                        p2.dyingT = p2.cascade // #2835: double-length cascade, it walks the ports
                        p2.lastCore = struckCore
                        addScore(gs, 2000)
                        gs.events.push('bigboom')
                        gs.enemies = gs.enemies.filter((e) => e.on !== 'p2')
                        gs.bullets.length = 0
                        gs.missiles.length = 0
                    }
                }
            } else {
                gs.events.push('clank')
            }
            dead = true // the blast dies on the plating, gape or not
        }
        // vs the Dobkeratops (#2911): flesh-armour — every hit bites the shared
        // pool. The slab takes fire from body-top to body-bottom; below it the
        // leg alley is open sky, but each strut is still the tank's own leg.
        if (!dead && dk && dk.dyingT === 0 && q.x + lance(q) >= dk.x) {
            // #9199: the mass beyond the gate is its own body — its band seals
            // the field, and until the fissure gapes the hide eats the fire
            // the way the fortress's plating did (#2835's clank law).
            const bTop = dk.beyond ? dk.bodyTop : DOBK.bodyTop
            const bBot = dk.beyond ? dk.bodyBot : DOBK.bodyBot
            let struck = q.y >= bTop && q.y <= bBot
            if (!struck && !dk.beyond && q.y > bBot) {
                for (let li = 0; li < 4; li++) {
                    const lx = dk.x + 12 + li * 34 + Math.sin(dk.walkT * 0.12 + li * Math.PI) * 6
                    if (Math.abs(q.x + lance(q) - lx) < 6) { struck = true; break }
                }
            }
            // #9199: the sealed hide eats the fire WHOLE — the shot rings and
            // dies, and it bites nothing (the gape window is the only door)
            const sealed = struck && dk.beyond && dk.mouth !== 'open'
            if (sealed) { gs.events.push('clank'); dead = true }
            if (struck && !sealed) {
                dk.hp -= q.kind === 'w' ? 2 : q.kind === 'l' ? q.size + 1 : q.charged ? q.size + 2 : 1
                gs.lastHitX = dk.x + 14; gs.lastHitY = q.y
                dk.flashT = 4
                gs.events.push('dobkhurt')
                if (dk.hp <= 0) {
                    dk.hp = 0
                    dk.dyingT = 240
                    addScore(gs, 2500)
                    gs.events.push(dk.beyond ? 'beyonddie' : 'dobkdie', 'bigboom') // #9199: the mass dies in its own voice
                    gs.bullets.length = 0
                    gs.missiles.length = 0
                }
                dead = true // the blast spends itself on the flank
            }
        }
        // vs Cyst (#11116): the rock eats everything whole; the open eye is
        // the only door. The tiers are the strategy book's — the red Helix
        // breaks it in three, the charged beam in two, pod and laser wear it
        // down; the stream and the wave spend themselves on the shell. Fresh
        // reads: the update block above may have ended the fight this very
        // tick (the timeout or the last boom), and the stale wall must eat
        // nothing — a shot that arrives after the cave is gone flies on.
        if (!dead && gs.cyst && gs.cyst.dyingT === 0) {
            const lead = q.x + lance(q)
            const ex = gs.cyst.x + CYST.eyeOut
            if (gs.cyst.lid === 'open' && Math.abs(q.y - CYST.shaftY) < CYST.eyeR + 2 && lead >= ex - CYST.eyeR) {
                const dmg = q.kind === 'f' && q.crystal === 'r' ? 3 : q.charged ? 2 : q.kind === 'f' || q.kind === 'l' ? 1 : 0
                if (dmg > 0) {
                    gs.cyst.hp -= dmg
                    gs.lastHitX = ex
                    gs.lastHitY = q.y
                    gs.cyst.flashT = 4
                    gs.events.push('cysthurt')
                    if (gs.cyst.hp <= 0) {
                        gs.cyst.hp = 0
                        gs.cyst.dyingT = 240
                        addScore(gs, CYST.score)
                        gs.events.push('cystdie', 'bigboom')
                        gs.bullets.length = 0
                        gs.missiles.length = 0
                    }
                } else {
                    gs.events.push('clank') // the shell turns the stream and the wave aside
                }
                dead = true
            } else if (lead >= gs.cyst.x) {
                gs.events.push('clank') // the rock eats the shot whole — the fortress's plating law, in stone
                dead = true
            }
        }
        // vs Warship (#11116): the hull eats everything whole; the spout's open
        // bulb is the only door — and the engines' own flame is the shield in
        // front of it. A shot that enters a burning band dies in the fire
        // before it ever reaches the plating (no clank: the curtain takes it);
        // a shot that arrives at a shut spout turns off the shutter; only the
        // open bulb bleeds. Fresh reads: the update block above may have ended
        // the fight this very tick, and the stale hull must eat nothing.
        if (!dead && gs.warship && gs.warship.dyingT === 0) {
            const ws2 = gs.warship
            let shielded = false
            for (let i = 0; i < 2; i++) {
                if ((ws2.engines[i] + i * WARSHIP.engine.phase) % WARSHIP.engine.gap < WARSHIP.engine.fire &&
                    Math.abs(q.y - WARSHIP.engine.rows[i]) <= WARSHIP.engine.band &&
                    q.x >= ws2.x - WARSHIP.engine.jet && q.x <= ws2.x) { shielded = true; break }
            }
            if (shielded) {
                dead = true // the shot burns in the curtain — the fire takes it whole
            } else {
                const lead = q.x + lance(q)
                const ex = ws2.x + WARSHIP.eyeOut
                if (ws2.spout === 'open' && Math.abs(q.y - WARSHIP.eyeY) < WARSHIP.eyeR + 2 && lead >= ex - WARSHIP.eyeR) {
                    const dmg = q.kind === 'f' && q.crystal === 'r' ? 3 : q.charged ? 2 : q.kind === 'f' || q.kind === 'l' ? 1 : 0
                    if (dmg > 0) {
                        ws2.hp -= dmg
                        gs.lastHitX = ex
                        gs.lastHitY = q.y
                        ws2.flashT = 4
                        gs.events.push('warshiphurt')
                        if (ws2.hp <= 0) {
                            ws2.hp = 0
                            ws2.dyingT = 240
                            addScore(gs, WARSHIP.score)
                            gs.events.push('warshipdie', 'bigboom')
                            gs.bullets.length = 0
                            gs.missiles.length = 0
                        }
                    } else {
                        gs.events.push('clank') // the shutter turns the stream aside — the bulb hides while the spout is shut
                    }
                    dead = true
                } else if (lead >= ws2.x) {
                    gs.events.push('clank') // the hull eats the shot whole — the fortress's plating law, in steel
                    dead = true
                }
            }
        }
        // vs Compiler (#11116): a stack of three parts at the face plane. The
        // top's lid and the mid's vent are doors — the core disc rides proud
        // only while the door runs, and the strategy-book tiers apply to it
        // (red Helix 3, charged 2, pod/laser/stream 1; the wave clanks). The
        // belly is a RANGE law, not a door: its plating only bleeds when the
        // hull is close (the strategy book's "get close and unload everything"),
        // and #8117's tail-worn shell widens the window. The final core —
        // exposed once top AND mid fall — answers to CHARGED shots alone: the
        // stream and the wave spend themselves on it ("destroyed by a charged
        // shot from the front"). Anything that reaches the plating without a
        // weak point turns off the plating (the fortress's law, in steel).
        // Fresh reads: the update block above may have ended the fight this
        // very tick, and the stale stack must eat nothing.
        if (!dead && gs.compiler && gs.compiler.dyingT === 0) {
            const cp2 = gs.compiler
            const lead = q.x + lance(q)
            const C = COMPILER
            let struck = false // did the shot find a weak point (or the plating) this tick
            // the final core: charged shots only — the last weak point's law
            if (cp2.coreAt) {
                const ex = cp2.x + C.core.out
                if (Math.abs(q.y - C.core.y) < C.core.r + 2 && lead >= ex - C.core.r) {
                    const dmg = q.kind === 'f' && q.crystal === 'r' ? 3 : q.charged ? 2 : q.kind === 'l' ? 2 : 0
                    if (dmg > 0) {
                        cp2.coreHp -= dmg
                        gs.lastHitX = ex
                        gs.lastHitY = q.y
                        cp2.flashT = 4
                        gs.events.push('compilerhurt')
                        if (cp2.coreHp <= 0) {
                            cp2.coreHp = 0
                            cp2.dyingT = 240
                            addScore(gs, C.coreScore)
                            gs.events.push('compilerdie', 'bigboom')
                            gs.bullets.length = 0
                            gs.missiles.length = 0
                        }
                    } else {
                        gs.events.push('clank') // the stream and the wave spend themselves — only the charged shot breaks it
                    }
                    struck = true
                    dead = true
                }
            }
            // the top segment: the lid's open IS the only door
            if (!struck && !dead && cp2.top.hp > 0) {
                const ex = cp2.x + C.top.coreOut
                if (cp2.top.lid === 'open' && Math.abs(q.y - C.top.coreY) < C.top.coreR + 2 && lead >= ex - C.top.coreR) {
                    const dmg = q.kind === 'f' && q.crystal === 'r' ? 3 : q.charged ? 2 : q.kind === 'f' || q.kind === 'l' ? 1 : 0
                    if (dmg > 0) {
                        cp2.top.hp -= dmg
                        gs.lastHitX = ex
                        gs.lastHitY = q.y
                        cp2.top.flashT = 4
                        gs.events.push('compilerhurt')
                        if (cp2.top.hp <= 0) {
                            cp2.top.hp = 0
                            addScore(gs, C.segScore)
                            gs.events.push('compilerseg', 'boom') // the segment falls — the fight goes on (the belly and the core still stand)
                        }
                    } else {
                        gs.events.push('clank') // the shutter turns the stream aside — the disc hides while the lid is shut
                    }
                    struck = true
                    dead = true
                }
            }
            // the mid segment: the vent's open IS the only door
            if (!struck && !dead && cp2.mid.hp > 0) {
                const ex = cp2.x + C.mid.coreOut
                if (cp2.mid.vent === 'open' && Math.abs(q.y - C.mid.coreY) < C.mid.coreR + 2 && lead >= ex - C.mid.coreR) {
                    const dmg = q.kind === 'f' && q.crystal === 'r' ? 3 : q.charged ? 2 : q.kind === 'f' || q.kind === 'l' ? 1 : 0
                    if (dmg > 0) {
                        cp2.mid.hp -= dmg
                        gs.lastHitX = ex
                        gs.lastHitY = q.y
                        cp2.mid.flashT = 4
                        gs.events.push('compilerhurt')
                        if (cp2.mid.hp <= 0) {
                            cp2.mid.hp = 0
                            addScore(gs, C.segScore)
                            gs.events.push('compilerseg', 'boom')
                        }
                    } else {
                        gs.events.push('clank')
                    }
                    struck = true
                    dead = true
                }
            }
            // the belly: the close-range law — the plating only bleeds close in,
            // and #8117's tail-worn shell widens the window (the flip-pod law,
            // made geometry: the sweep covers the belly's blind spot). The range
            // reads the NEAREST live hull: shots carry no owner, and the law is
            // about the belly being unloaded, not about which seat asks.
            if (!struck && !dead && cp2.bottom.hp > 0 && q.y >= C.bottom.y0 && q.y <= C.bottom.y1 && lead >= cp2.x - 2) {
                const worn = gs.pod && gs.pod.mount === 'tail' && gs.pod.state === 'attached'
                const near = Math.min(cp2.x - gs.ship.x, gs.wing && !gs.wing.dead && !gs.wing.out ? cp2.x - gs.wing.x : 1e9)
                if (near < (worn ? C.bottom.closeWorn : C.bottom.close)) {
                    const dmg = q.kind === 'f' && q.crystal === 'r' ? 3 : q.charged ? 2 : q.kind === 'f' || q.kind === 'l' ? 1 : 0
                    if (dmg > 0) {
                        cp2.bottom.hp -= dmg
                        gs.lastHitX = cp2.x
                        gs.lastHitY = q.y
                        cp2.bottom.flashT = 4
                        gs.events.push('compilerhurt')
                        if (cp2.bottom.hp <= 0) {
                            cp2.bottom.hp = 0
                            addScore(gs, C.segScore)
                            gs.events.push('compilerseg', 'boom')
                        }
                    } else {
                        gs.events.push('clank')
                    }
                } else {
                    gs.events.push('clank') // the hull turns it away — the belly only answers at close range
                }
                struck = true
                dead = true
            }
            // the plating: everything else that reaches the face turns off whole
            if (!struck && !dead && lead >= cp2.x) {
                gs.events.push('clank')
                dead = true
            }
        }
        // vs Bellmite (#11116 stage 4): the core is a body — the hide bleeds
        // anywhere it is struck (DOBK's flesh law, the gate's tiers): red Helix
        // 3, charged 2, pod/laser/stream 1; the wave spends itself on the hide.
        // The mass roams, so the strike reads its CURRENT position — the lead
        // rides into wherever the core is this tick. Fresh reads: the update
        // block above may have ended the fight this very tick, and the stale
        // mass must eat nothing.
        if (!dead && gs.bellmite && gs.bellmite.dyingT === 0) {
            const bm2 = gs.bellmite
            const p = bellmitePos(bm2)
            if (Math.abs(q.y - p.y) < BELLMITE.r + 2 && q.x + lance(q) >= p.x - BELLMITE.r) {
                const dmg = q.kind === 'f' && q.crystal === 'r' ? 3 : q.charged ? 2 : q.kind === 'f' || q.kind === 'l' ? 1 : 0
                if (dmg > 0) {
                    bm2.hp -= dmg
                    gs.lastHitX = p.x
                    gs.lastHitY = q.y
                    bm2.flashT = 4
                    gs.events.push('bellmitehurt')
                    if (bm2.hp <= 0) {
                        bm2.hp = 0
                        bm2.dyingT = 240
                        addScore(gs, BELLMITE.score)
                        gs.events.push('bellmitedie', 'bigboom')
                        gs.bullets.length = 0
                        gs.missiles.length = 0
                    }
                } else {
                    gs.events.push('clank') // the hide turns the wave aside
                }
                dead = true
            }
        }
        // vs the cubes (#11116 stage 5): the body bleeds anywhere it is struck
        // (DOBK's flesh law, the gate's tiers): red Helix 3, charged 2,
        // pod/laser/stream 1; the wave spends itself on the hide. One charged
        // shot is a cube's whole heart at loops 1-2 — the strategy book's law
        // ("each dop is destroyed with one charged shot"). The cubes stand in
        // the right two thirds, so the stream rides the rows into them.
        if (!dead && gs.dops && gs.dops.dyingT === 0) {
            for (const c of gs.dops.cubes) {
                if (c.hp <= 0) continue
                if (Math.abs(q.y - c.y) < DOPS.r + 2 && q.x + lance(q) >= c.x - DOPS.r) {
                    const dmg = q.kind === 'f' && q.crystal === 'r' ? 3 : q.charged ? 2 : q.kind === 'f' || q.kind === 'l' ? 1 : 0
                    if (dmg > 0) {
                        c.hp -= dmg
                        c.flashT = 4
                        gs.lastHitX = c.x
                        gs.lastHitY = c.y
                        gs.events.push('dopshot')
                        if (c.hp <= 0) {
                            c.hp = 0
                            gs.dops.killed += 1
                            addScore(gs, DOPS.score)
                            gs.events.push('dopsdie', 'boom')
                        }
                    } else {
                        gs.events.push('clank') // the hide turns the wave aside
                    }
                    dead = true
                    break
                }
            }
        }
        // vs the rain and the mass (#11116 stage 6): the trash is chaff — any
        // stream pops it ("most of the trash that falls will be destroyed by
        // the bit"); the green boxes are the one exception — shots pass through
        // them ("you have to be prepared to dodge these"); the mass takes the
        // DOBK flesh tiers only while its shutter is OPEN, and the shut hide
        // turns the stream aside (the Warship's own law).
        if (!dead && gs.bronco && gs.bronco.dyingT === 0) {
            const bn = gs.bronco
            for (let ti = bn.trash.length - 1; ti >= 0; ti--) {
                const tr = bn.trash[ti]
                if (Math.abs(q.y - tr.y) < BRONCO.trashR + 2 && q.x + lance(q) >= tr.x - BRONCO.trashR) {
                    bn.trash.splice(ti, 1)
                    addScore(gs, BRONCO.score)
                    gs.lastHitX = tr.x
                    gs.lastHitY = tr.y
                    gs.events.push('bronchit')
                    dead = true
                    break
                }
            }
            if (!dead && Math.abs(q.y - BRONCO.openY) < BRONCO.r + 2 && q.x + lance(q) >= bn.x - BRONCO.r) {
                if (bn.phase === 'open') {
                    const dmg = q.kind === 'f' && q.crystal === 'r' ? 3 : q.charged ? 2 : q.kind === 'f' || q.kind === 'l' ? 1 : 0
                    if (dmg > 0) {
                        bn.hp -= dmg
                        bn.flashT = 4
                        gs.lastHitX = bn.x
                        gs.lastHitY = BRONCO.openY
                        gs.events.push('broncohit')
                        if (bn.hp <= 0) {
                            bn.hp = 0
                            addScore(gs, BRONCO.clearScore)
                            gs.events.push('broncodie', 'bigboom')
                            bn.dyingT = 170
                            gs.bullets.length = 0
                            gs.missiles.length = 0
                        }
                    } else {
                        gs.events.push('clank') // the open flesh still turns the vulcan aside — the tiers stand
                    }
                } else {
                    gs.events.push('clank') // the shutter is shut — the stream turns aside (the Warship's law)
                }
                dead = true
            }
        }
        if (dead) gs.shots.splice(i, 1)
    }

    // --- enemy bullets
    for (let i = gs.bullets.length - 1; i >= 0; i--) {
        const b = gs.bullets[i]
        b.x += b.vx; b.y += b.vy
        if (b.g) b.vy += b.g // #11116: the Warship's droplets fall — gravity after the move, the lane fold mirrors it
        // #2911: the Dobkeratops' fireballs ricochet off the ceiling and floor
        // (clamped so they can never slip past the removal band the old way).
        if (b.bounce) {
            if (b.vy < 0 && b.y <= FIELD_TOP + 2) { b.y = FIELD_TOP + 2; b.vy = -b.vy }
            else if (b.vy > 0 && b.y >= FIELD_BOT - 2) { b.y = FIELD_BOT - 2; b.vy = -b.vy }
        }
        if (b.x < gs.camX - 8 || b.x > gs.camX + W + 8 || b.y < FIELD_TOP - 4 || b.y > FIELD_BOT + 4) { gs.bullets.splice(i, 1); continue }
        if (!frozen && gs.pod && Math.abs(b.x - gs.pod.x) < 8 && Math.abs(b.y - gs.pod.y) < 7) { gs.bullets.splice(i, 1); gs.lastHitX = b.x; gs.lastHitY = b.y; gs.events.push('plug'); continue }
        // the completed bit chain is a rotating wall: lead does not get through
        if (!frozen && shieldOn(gs)) {
            let deflected = false
            for (const bt of gs.bits) {
                if (Math.abs(b.x - bt.px) < BIT.rad && Math.abs(b.y - bt.py) < BIT.rad) {
                    bt.flash = 8 // #2831: the bit that ate the round flashes white + shudders
                    gs.bullets.splice(i, 1); gs.lastHitX = b.x; gs.lastHitY = b.y; gs.events.push('deflect'); deflected = true; break
                }
            }
            if (deflected) continue
        }
        // seat two plugs too (S4): the wing's shell and orbit eat their own lead
        if (!frozen && gs.wing && !gs.wing.out && gs.wing.pod && Math.abs(b.x - gs.wing.pod.x) < 8 && Math.abs(b.y - gs.wing.pod.y) < 7) { gs.bullets.splice(i, 1); gs.lastHitX = b.x; gs.lastHitY = b.y; gs.events.push('plug'); continue }
        if (!frozen && gs.wing && !gs.wing.out && shieldOnAt(gs.wing)) {
            let dfl = false
            for (const bt of gs.wing.bits) {
                if (Math.abs(b.x - bt.px) < BIT.rad && Math.abs(b.y - bt.py) < BIT.rad) {
                    bt.flash = 8 // #2831 feedback generalizes to seat two
                    gs.bullets.splice(i, 1); gs.lastHitX = b.x; gs.lastHitY = b.y; gs.events.push('deflect'); dfl = true; break
                }
            }
            if (dfl) continue
        }
        if (!frozen && sAlive && s.inv <= 0 && Math.abs(b.x - s.x) < 5 && Math.abs(b.y - s.y) < 4) { gs.bullets.splice(i, 1); killShip(gs, s, gs, 'bullet'); return }
        const wgB = gs.wing
        if (!frozen && wgB && !wgB.out && !wgB.dead && wgB.inv <= 0 && Math.abs(b.x - wgB.x) < 5 && Math.abs(b.y - wgB.y) < 4) { gs.bullets.splice(i, 1); killWing(gs, wgB, 'bullet') }
    }

    // --- homing missiles: strong hunt at launch, then they straighten and
    // fly PAST — a hunter that looped forever could never be left behind
    for (let i = gs.missiles.length - 1; i >= 0; i--) {
        const m = gs.missiles[i]
        m.t -= 1
        if (!frozen && m.t > 240) {
            const th = nearestPilot(gs, m.x, m.y) // S4: hunters chase the nearer hull
            const want = Math.atan2(th.y - m.y, th.x - m.x)
            let da = want - m.a
            while (da > Math.PI) da -= Math.PI * 2
            while (da < -Math.PI) da += Math.PI * 2
            m.a += clamp(da, -0.035, 0.035)
            if (m.spd < 1.35) m.spd += 0.0032
        }
        m.x += Math.cos(m.a) * m.spd
        m.y += Math.sin(m.a) * m.spd
        if (m.t <= 0 || m.x < gs.camX - 14 || m.x > gs.camX + W + 14 || m.y < FIELD_TOP - 6 || m.y > FIELD_BOT + 6) { gs.missiles.splice(i, 1); continue }
        if (!frozen && gs.pod && Math.abs(m.x - gs.pod.x) < 9 && Math.abs(m.y - gs.pod.y) < 8) { gs.missiles.splice(i, 1); gs.lastHitX = m.x; gs.lastHitY = m.y; gs.events.push('plug'); continue }
        if (!frozen && shieldOn(gs)) {
            let deflected = false
            for (const bt of gs.bits) {
                if (Math.abs(m.x - bt.px) < BIT.rad + 1 && Math.abs(m.y - bt.py) < BIT.rad) {
                    // #2831: a hunter swatted out of the sky bursts AT THE BIT —
                    // cyan ring at the point of the hit, and the bit strains white
                    bt.flash = 10
                    gs.missiles.splice(i, 1); gs.lastHitX = bt.px; gs.lastHitY = bt.py; gs.events.push('deflect'); gs.events.push('hunterring'); deflected = true; break
                }
            }
            if (deflected) continue
        }
        if (!frozen && gs.wing && !gs.wing.out && gs.wing.pod && Math.abs(m.x - gs.wing.pod.x) < 9 && Math.abs(m.y - gs.wing.pod.y) < 8) { gs.missiles.splice(i, 1); gs.lastHitX = m.x; gs.lastHitY = m.y; gs.events.push('plug'); continue }
        if (!frozen && gs.wing && !gs.wing.out && shieldOnAt(gs.wing)) {
            let dfl = false
            for (const bt of gs.wing.bits) {
                if (Math.abs(m.x - bt.px) < BIT.rad + 1 && Math.abs(m.y - bt.py) < BIT.rad) {
                    bt.flash = 10 // #2831: the ring belongs to the bit, both seats
                    gs.missiles.splice(i, 1); gs.lastHitX = bt.px; gs.lastHitY = bt.py; gs.events.push('deflect'); gs.events.push('hunterring'); dfl = true; break
                }
            }
            if (dfl) continue
        }
        if (!frozen && sAlive && s.inv <= 0 && Math.abs(m.x - s.x) < 7 && Math.abs(m.y - s.y) < 6) { gs.missiles.splice(i, 1); killShip(gs, s, gs, 'missile'); return }
        const wgM = gs.wing
        if (!frozen && wgM && !wgM.out && !wgM.dead && wgM.inv <= 0 && Math.abs(m.x - wgM.x) < 7 && Math.abs(m.y - wgM.y) < 6) { gs.missiles.splice(i, 1); killWing(gs, wgM, 'missile') }
    }

    // --- pod ram: the shell crushes soft Bydo before they reach the pilot;
    // armour was already refused the pod above and stays untouched
    if (!frozen && gs.pod) podRamInto(gs, gs.pod)
    if (!frozen && gs.wing && !gs.wing.out && !gs.wing.dead && gs.wing.pod) podRamInto(gs, gs.wing.pod)
    // #2925 thrown orbs spend themselves the same way the shell works: soft
    // Bydo die with the orb, armour burns it, the horizon takes the rest
    if (!frozen && gs.ship.opts) optDrones(gs, gs.ship)
    if (!frozen && gs.wing && !gs.wing.out && !gs.wing.dead && gs.wing.opts) optDrones(gs, gs.wing)

    // --- the shield also grinds: soft Bydo meet the rotating fist and break
    if (!frozen && shieldOn(gs)) shieldGrind(gs, gs.ship, gs.bits)
    if (!frozen && gs.wing && !gs.wing.out && !gs.wing.dead && shieldOnAt(gs.wing)) shieldGrind(gs, gs.wing, gs.wing.bits)

    // --- bodies vs the ship (tiny core hitbox, honest dread)
    if (!frozen && sAlive && s.inv <= 0) {
        for (const e of gs.enemies) {
            let hit = false
            if (e.kind === 'larva') hit = Math.abs(e.x - s.x) < 9 && Math.abs(e.y - s.y) < 7
            else if (e.kind === 'turret') hit = Math.abs(e.x - s.x) < 9 && Math.abs(e.y - s.y) < 8
            else if (e.kind === 'pod') hit = Math.abs(e.x - s.x) < 11 && Math.abs(e.y - s.y) < 9
            else if (e.kind === 'bitpod') hit = Math.abs(e.x - s.x) < 12 && Math.abs(e.y - s.y) < 10
            else if (e.kind === 'duelist') hit = Math.abs(e.x - s.x) < 10 && Math.abs(e.y - s.y) < 8 // #2934 the pass hurts
            else if (e.kind === 'sting') hit = Math.abs(e.x - s.x) < 8 && Math.abs(e.y - s.y) < 6 // #2937 the answer hurts — dart-small
            else if (e.kind === 'crawler') hit = Math.abs(e.x - s.x) < 9 && Math.abs(e.y - s.y) < 7 // #8117 the charge through the yard hurts
            else if (e.kind === 'gond' && e.dyingT === 0) {
                // #7981 the circle is a wall of bodies: a live orb or the core
                // grinds what stands in front of it, the cabinet's law
                for (const g of gondOrbList(e)) {
                    if (g.o.hp > 0 && Math.abs(g.x - s.x) < GOND.orbR + 2 && Math.abs(g.y - s.y) < GOND.orbR + 2) { hit = true; break }
                }
                if (!hit && Math.abs(e.x - s.x) < GOND.coreR && Math.abs(e.y - s.y) < GOND.coreR) hit = true
            }
            else if (e.kind === 'hullseg') hit = s.x + 5 > e.x && s.x - 5 < e.x + e.len && s.y + 4 > e.y0 && s.y - 4 < e.y1
            if (hit) { if (e.kind === 'duelist') e.spent = 1 /* #2952 a pass that touched the hull was not dodged */; if (killShip(gs, s, gs, 'body:' + e.kind)) return }
        }
        if (p1 && p1.dyingT === 0 && p1.x < gs.camX + W - 4 && s.x + 5 > p1.x + 4) {
            // the bio-ship's flank is a death wall, top to bottom
            if (killShip(gs, s, gs, 'hull')) return
        }
        if (p2 && p2.dyingT === 0 && p2.x < gs.camX + W - 4 && s.x + 5 > p2.x + 4) {
            // the fortress keeps the same law: its face is a wall
            if (killShip(gs, s, gs, 'fortress')) return
        }
        if (dk && dk.dyingT === 0 && dk.x < gs.camX + W - 4 && s.x + 5 > dk.x + 4 &&
            s.y + 4 > (dk.beyond ? dk.bodyTop : DOBK.bodyTop) && s.y - 4 < (dk.beyond ? dk.bodyBot : DOBK.bodyBot)) {
            // #2911: the hull slab is a wall — but the leg alley under the belly
            // is open sky. The tank's face grinds what stands in front of it.
            // #9199: the mass beyond the gate has no alley — its face is the
            // whole field's wall, sky to floor.
            if (killShip(gs, s, gs, 'dobk')) return
        }
        // Round 18 (#10225): the tenant is a body — the strategy book's law
        // made contact: "move out of the way of the snake which fires out of
        // its mouth." What stands in the stretched throat's path is ground.
        if (dk && dk.dyingT === 0 && snakeBites(dk, s.x, s.y)) {
            if (killShip(gs, s, gs, 'snake')) return
        }
        // #11116: the cave wall's tenant is a body — what stands in the
        // orbit's path is ground, seat one's law. The wall itself is a
        // barrier (the clamp above); the rock grinds nothing — the honest
        // gap the README names.
        if (gs.cyst && gs.cyst.dyingT === 0 && cystBites(gs.cyst, s.x, s.y)) {
            if (killShip(gs, s, gs, 'snake')) return
        }
        // #11116 stage 4: the heart's guard is a body — the erratic mass kills
        // what stands in its roam, seat one's law (the same grammar the slab
        // and the cave tenant obey)
        if (gs.bellmite && gs.bellmite.dyingT === 0 && bellmiteBites(gs.bellmite, s.x, s.y)) {
            if (killShip(gs, s, gs, 'bellmite')) return
        }
        // #11116 stage 5: the cubes are bodies — contact kills the hull (DOBK's
        // own law): a hunter that walked into the column pays the penalty for
        // the missed window
        if (gs.dops && gs.dops.dyingT === 0 && dopsBites(gs.dops, s.x, s.y)) {
            if (killShip(gs, s, gs, 'dops')) return
        }
        // #11116 stage 6: the rain is bodies too — a shred or a green box that
        // lands on the hull pays the same penalty, and the mass itself is a
        // body: the station's flesh bites as every mass in the roster does
        if (gs.bronco && gs.bronco.dyingT === 0) {
            if (broncoBites(gs.bronco, s.x, s.y)) {
                if (killShip(gs, s, gs, 'bronco')) return
            }
            if (Math.abs(gs.bronco.x - s.x) < BRONCO.r + 4 && Math.abs(BRONCO.openY - s.y) < BRONCO.r + 3) {
                if (killShip(gs, s, gs, 'bronco')) return
            }
        }
    }
    // ...and the same walls hold for seat two (S4) — its death hangs its own
    // wreck, never the run
    const wgBody = gs.wing
    if (!frozen && wgBody && !wgBody.out && !wgBody.dead && wgBody.inv <= 0) {
        for (const e of gs.enemies) {
            let hit = false
            if (e.kind === 'larva') hit = Math.abs(e.x - wgBody.x) < 9 && Math.abs(e.y - wgBody.y) < 7
            else if (e.kind === 'turret') hit = Math.abs(e.x - wgBody.x) < 9 && Math.abs(e.y - wgBody.y) < 8
            else if (e.kind === 'pod') hit = Math.abs(e.x - wgBody.x) < 11 && Math.abs(e.y - wgBody.y) < 9
            else if (e.kind === 'bitpod') hit = Math.abs(e.x - wgBody.x) < 12 && Math.abs(e.y - wgBody.y) < 10
            else if (e.kind === 'duelist') hit = Math.abs(e.x - wgBody.x) < 10 && Math.abs(e.y - wgBody.y) < 8 // #2934 the pass hurts seat two too
            else if (e.kind === 'sting') hit = Math.abs(e.x - wgBody.x) < 8 && Math.abs(e.y - wgBody.y) < 6 // #2937 the answer hunts the nearer hull — and hurts it
            else if (e.kind === 'crawler') hit = Math.abs(e.x - wgBody.x) < 9 && Math.abs(e.y - wgBody.y) < 7 // #8117 seat two meets the same mob
            else if (e.kind === 'gond' && e.dyingT === 0) {
                // #7981 seat two meets the same wall of bodies
                for (const g of gondOrbList(e)) {
                    if (g.o.hp > 0 && Math.abs(g.x - wgBody.x) < GOND.orbR + 2 && Math.abs(g.y - wgBody.y) < GOND.orbR + 2) { hit = true; break }
                }
                if (!hit && Math.abs(e.x - wgBody.x) < GOND.coreR && Math.abs(e.y - wgBody.y) < GOND.coreR) hit = true
            }
            else if (e.kind === 'hullseg') hit = wgBody.x + 5 > e.x && wgBody.x - 5 < e.x + e.len && wgBody.y + 4 > e.y0 && wgBody.y - 4 < e.y1
            if (hit) { if (e.kind === 'duelist') e.spent = 1 /* #2952 the pass spent on seat two is no dodge for seat one */; killWing(gs, wgBody, 'body:' + e.kind); break }
        }
        if (wgBody.dead) return // the wing hung — its hull reads the same walls
        if (p1 && p1.dyingT === 0 && p1.x < gs.camX + W - 4 && wgBody.x + 5 > p1.x + 4) killWing(gs, wgBody, 'hull')
        else if (p2 && p2.dyingT === 0 && p2.x < gs.camX + W - 4 && wgBody.x + 5 > p2.x + 4) killWing(gs, wgBody, 'fortress')
        else if (dk && dk.dyingT === 0 && dk.x < gs.camX + W - 4 && wgBody.x + 5 > dk.x + 4 &&
            wgBody.y + 4 > DOBK.bodyTop && wgBody.y - 4 < DOBK.bodyBot) killWing(gs, wgBody, 'dobk') // #2911
        else if (dk && dk.dyingT === 0 && snakeBites(dk, wgBody.x, wgBody.y)) killWing(gs, wgBody, 'snake') // Round 18: seat two meets the same tenant
        else if (gs.cyst && gs.cyst.dyingT === 0 && cystBites(gs.cyst, wgBody.x, wgBody.y)) killWing(gs, wgBody, 'snake') // #11116: the cave tenant — the same body law, seat two's chain
        else if (gs.bellmite && gs.bellmite.dyingT === 0 && bellmiteBites(gs.bellmite, wgBody.x, wgBody.y)) killWing(gs, wgBody, 'bellmite') // #11116 stage 4: seat two meets the same mass — the body law carries to the wing
        else if (gs.dops && gs.dops.dyingT === 0 && dopsBites(gs.dops, wgBody.x, wgBody.y)) killWing(gs, wgBody, 'dops') // #11116 stage 5: seat two meets the same cubes — the body law carries to the wing
        else if (gs.bronco && gs.bronco.dyingT === 0 && (broncoBites(gs.bronco, wgBody.x, wgBody.y) || (Math.abs(gs.bronco.x - wgBody.x) < BRONCO.r + 4 && Math.abs(BRONCO.openY - wgBody.y) < BRONCO.r + 3))) killWing(gs, wgBody, 'bronco') // #11116 stage 6: seat two meets the same rain and the same mass — the body law carries to the wing
    }
}

// ---- seat two (S4) ----------------------------------------------------------
// Reusable per-hull laws, shared by the shell and the wing so the two pilots
// obey exactly the same physics the S1–S3 pins established.

function podRamInto(gs, pd) {
    for (let i = gs.enemies.length - 1; i >= 0; i--) {
        const e = gs.enemies[i]
        if (e.kind === 'hullseg') continue
        const rx = e.kind === 'larva' ? 10 : e.kind === 'pod' ? 12 : e.kind === 'bitpod' ? 13 : 10
        const ry = e.kind === 'larva' ? 8 : e.kind === 'bitpod' ? 10 : 9
        if (Math.abs(e.x - pd.x) < rx && Math.abs(e.y - pd.y) < ry) {
            e.hp -= 3
            gs.lastHitX = e.x; gs.lastHitY = e.y; gs.events.push('ram')
            if (e.hp <= 0) {
                gs.enemies.splice(i, 1)
                addScore(gs, e.kind === 'larva' ? 100 : e.kind === 'turret' ? 200 : e.kind === 'bitpod' ? 400 : e.kind === 'sting' ? STING.score : e.kind === 'crawler' ? CRAWL.score : 300)
                gs.events.push('boom')
                if (e.kind === 'bitpod') releaseBits(gs, e) // shell-down carriers spill too
                else if (e.kind === 'crawler') releaseCrawl(gs, e) // #11466: the armour pays its cargo
            }
        }
    }
}

// #2925 Options-launch: a thrown orb is a DISPOSABLE drone. Soft Bydo eat
// one hit and the orb with them (the pod's ram damage, one bite only —
// disposable means the spend IS the hit); armour shrugs the orb off and it
// burns on the face like the shell is refused; an orb that reaches the
// horizon is gone too. When the last orb dies the armour is bare — the next
// O pod re-arms the pair (takeSpecial arms whenever ent.opts is null).
// Drones never fire: the mirrored shield-guns are a docked-only law (#2919).
function optDrones(gs, ent) {
    const os = ent.opts
    if (!os) return
    const wing = ent !== gs.ship
    for (let i = os.length - 1; i >= 0; i--) {
        const o = os[i]
        if (!o.fly) continue
        let spent = false
        for (let j = gs.enemies.length - 1; j >= 0 && !spent; j--) {
            const e = gs.enemies[j]
            if (e.kind === 'hullseg') continue
            const rx = e.kind === 'larva' ? 10 : e.kind === 'pod' ? 12 : e.kind === 'bitpod' ? 13 : 10
            const ry = e.kind === 'larva' ? 8 : e.kind === 'bitpod' ? 10 : 9
            if (Math.abs(e.x - o.px) < rx && Math.abs(e.y - o.py) < ry) {
                e.hp -= 3
                gs.lastHitX = e.x; gs.lastHitY = e.y; gs.events.push('ram')
                if (e.hp <= 0) {
                    gs.enemies.splice(j, 1)
                    addScore(gs, e.kind === 'larva' ? 100 : e.kind === 'turret' ? 200 : e.kind === 'bitpod' ? 400 : e.kind === 'sting' ? STING.score : e.kind === 'crawler' ? CRAWL.score : 300)
                    gs.events.push('boom')
                    if (e.kind === 'bitpod') releaseBits(gs, e) // carriers spill to a drone too
                    else if (e.kind === 'crawler') releaseCrawl(gs, e) // #11466: the armour pays its cargo
                }
                spent = true
            }
        }
        if (!spent) {
            // armour refuses and burns — the slab, the fortress, the dread, the tank
            for (const e of gs.enemies) {
                if (e.kind === 'hullseg' && o.px + OPT.orbR > e.x && o.py > e.y0 - 4 && o.py < e.y1 + 4) { gs.events.push('strain'); spent = true; break }
            }
            if (!spent && gs.p1 && gs.p1.dyingT === 0 && o.px + OPT.orbR > gs.p1.x && o.py > 34 && o.py < 200) { gs.events.push('strain'); spent = true }
            if (!spent && gs.p2 && gs.p2.dyingT === 0 && o.px + OPT.orbR > gs.p2.x && o.py > 34 && o.py < 200) { gs.events.push('strain'); spent = true }
            if (!spent && gs.dobk && gs.dobk.dyingT === 0 && o.px + OPT.orbR > gs.dobk.x && o.py > DOBK.bodyTop - 4 && o.py < DOBK.bodyBot + 4) { gs.events.push('strain'); spent = true }
        }
        if (!spent && o.px > gs.camX + W + OPT.orbR + 8) spent = true // the horizon takes the rest
        if (spent) {
            os.splice(i, 1)
            gs.lastHitX = o.px; gs.lastHitY = o.py
            gs.events.push(wing ? 'woptspent' : 'optspent')
        }
    }
    if (!os.length) ent.opts = null // the armour is gone; a fresh O pod can arm again
}

function shieldGrind(gs, ship, bits) {
    for (let i = gs.enemies.length - 1; i >= 0; i--) {
        const e = gs.enemies[i]
        if (e.kind !== 'larva' && e.kind !== 'duelist' && e.kind !== 'sting') continue // #2934/#2937: the fist grinds soft bodies, and the duel and the answer are soft
        for (const bt of bits) {
            if (Math.abs(e.x - bt.px) < BIT.crushR && Math.abs(e.y - bt.py) < BIT.crushR) {
                bt.flash = Math.max(bt.flash ?? 0, 5) // #2831: grinding a body, the bit visibly strains
                e.hp -= 3
                gs.lastHitX = e.x; gs.lastHitY = e.y; gs.events.push('ram')
                if (e.hp <= 0) {
                    gs.enemies.splice(i, 1)
                    addScore(gs, e.kind === 'duelist' ? DUEL.score : e.kind === 'sting' ? STING.score : 100)
                    gs.events.push('boom')
                }
                break
            }
        }
    }
}

// The wing's whole turn: its own death rite, station-keeping, fire discipline,
// shell and chain. Runs whether or not seat one is breathing — only the both-
// cockpit wipe freezes it (frozen), and even then its wreck keeps counting.
function runWing(gs, pad2, frozen) {
    const w = gs.wing
    if (!w) return
    if (w.dead && !w.out) {
        w.dyingT -= 1
        if (w.dyingT <= 0) {
            if (w.lives > 0) respawnWing(gs)
            else { w.out = true; gs.events.push('winglost'); gs.wingLostAt = gs.tick }
        }
        return
    }
    if (w.out) return
    refreshBitsOn(w, w.bits, gs.tick)
    refreshOptsOn(gs, w, frozen) // #2919 orbs home onto seat two's mounts
    if (w.x < gs.camX + 2) w.x = gs.camX + 2
    if (w.x > gs.camX + W - 10) w.x = gs.camX + W - 10
    if (gs.cyst && w.x > gs.cyst.x - 24) w.x = gs.cyst.x - 24 // #11116: the cave wall stops seat two as it stops seat one
    if (gs.warship && w.x > gs.warship.x - 24) w.x = gs.warship.x - 24 // #11116: the hull stops seat two as it stops seat one
    if (gs.compiler && gs.compiler.dyingT === 0 && w.x > gs.compiler.x - 24) w.x = gs.compiler.x - 24 // #11116: the stack stops seat two as it stops seat one
    if (!frozen && w.x - CFG.crushX <= gs.camX && killWing(gs, w, 'crush')) return

    const pad = w.human && pad2 ? pad2 : wingBrain(gs)
    const wB = !!pad.b && !w.bHeld // pod is a press-verb here too
    w.bHeld = !!pad.b
    const wL = !!pad.l && !w.lHeld // #2925 the throw is a press-verb here too
    w.lHeld = !!pad.l
    const wWear = !!pad.wear && !w.wearHeld // #8148 WEAR is a press-verb here too — seat two turns its own shell
    w.wearHeld = !!pad.wear
    const wPress = !!pad.a && !w.aHeld // #9087 FIRE answers the press here too — the hold drinks in silence, S4 symmetry
    w.aHeld = !!pad.a
    if (w.inv > 0) w.inv -= 1
    w.anim += 1
    if (w.cd > 0) w.cd -= 1

    if (!frozen) {
        const wm = CFG.shipSpeed + (w.spd || 0) * CFG.speedStep // #2915 per-hull Speed Up
        if (pad.left) w.x -= wm
        if (pad.right) w.x += wm
        if (pad.up) w.y -= wm
        if (pad.down) w.y += wm
        w.y = clamp(w.y, FIELD_TOP + 6, FIELD_BOT - 4)
        w.x = clamp(w.x, gs.camX + 2, gs.camX + W - 10)

        if (w.weapon === 'vulcan') {
            if (wPress && w.cd <= 0) {
                gs.shots.push({ id: gs.nextId++, x: w.x + 12, y: w.y - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                // the #2831 bit×arm matrix generalizes to seat two: the wing's
                // chain fans and widens its own streams
                for (const bt of w.bits) {
                    const by = bt.py ?? w.y
                    gs.shots.push({ id: gs.nextId++, x: (bt.px ?? w.x) + 10, y: by - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: clamp((by - w.y) * 0.045, -0.5, 0.5) })
                }
                // #2919 the wing's orbs mirror its press too (S4 symmetry)
                for (const o of (w.opts || [])) {
                    if (o.docked) gs.shots.push({ id: gs.nextId++, x: o.px + 12, y: o.py - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                }
                w.cd = CFG.vulcanCd
                gs.events.push('shot')
                if (w.missiles) launchMissiles(gs, w) // #8957 S4 symmetry
            }
            // #9087 S4 symmetry: seat two's hold drinks in silence too — the
            // press answers, the hold suppresses the stream, the release bites
            if (pad.a) { if (w.charge < CFG.waveMax) w.charge += 1; if (w.missiles) holdMissiles(gs, w) }
            else if (w.charge > 0) {
                if (w.charge >= CFG.vulcanMin) {
                    const tier = w.charge >= 50 ? 2 : w.charge >= 25 ? 1 : 0
                    gs.shots.push({ id: gs.nextId++, x: w.x + 12, y: w.y - 1, kind: 'v', size: tier, charged: true, pierce: false, hit: [], vy: 0 })
                    gs.events.push('vcharge')
                    if (w.missiles) launchMissiles(gs, w) // #8957 the release rides too
                }
                w.charge = 0
            }
        } else if (w.weapon === 'double') {
            // #2915 twin vulcan, per hull — seat two fires twins too
            if (pad.a && w.cd <= 0) {
                gs.shots.push({ id: gs.nextId++, x: w.x + 12, y: w.y - 4, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                gs.shots.push({ id: gs.nextId++, x: w.x + 12, y: w.y + 2, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                for (const bt of w.bits) {
                    const by = bt.py ?? w.y
                    gs.shots.push({ id: gs.nextId++, x: (bt.px ?? w.x) + 10, y: by - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: clamp((by - w.y) * 0.045, -0.5, 0.5) })
                }
                // #2919 per-hull shield-guns: the wing's orbs mirror its twins
                for (const o of (w.opts || [])) {
                    if (!o.docked) continue
                    gs.shots.push({ id: gs.nextId++, x: o.px + 12, y: o.py - 4, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                    gs.shots.push({ id: gs.nextId++, x: o.px + 12, y: o.py + 2, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                }
                w.cd = CFG.vulcanCd
                gs.events.push('shot')
                if (w.missiles) launchMissiles(gs, w) // #8957
            }
        } else if (w.weapon === 'laser') {
            if (pad.a) { if (w.charge < CFG.waveMax) w.charge += 1; if (w.missiles) holdMissiles(gs, w) }
            else if (w.charge > 0) {
                if (w.charge >= POD.laserMin) {
                    const tier = w.charge >= 50 ? 2 : w.charge >= 25 ? 1 : 0
                    gs.shots.push({ id: gs.nextId++, x: w.x + 12, y: w.y - 1, kind: 'l', size: tier, pierce: true, hit: [], wy: w.bits.length })
                    gs.events.push('laser')
                    if (w.missiles) launchMissiles(gs, w) // #8957
                }
                w.charge = 0
            }
        } else {
            if (pad.a) { if (w.charge < CFG.waveMax) w.charge += 1; if (w.missiles) holdMissiles(gs, w) }
            else if (w.charge > 0) {
                if (w.charge >= CFG.waveMin) {
                    const tier = w.charge >= 50 ? 2 : w.charge >= 25 ? 1 : 0
                    gs.shots.push({ id: gs.nextId++, x: w.x + 10, y: w.y, kind: 'w', size: tier, pierce: true, hit: [], hx: w.bits.length })
                    gs.events.push('wave')
                    if (w.missiles) launchMissiles(gs, w) // #8957
                }
                w.charge = 0
            }
        }
    }

    // #2925 the wing throws its own pair (S4 symmetry): press L and every
    // docked orb becomes a one-shot drone bound for the horizon.
    if (!frozen && wL && w.opts) {
        let thrown = 0
        for (const o of w.opts) if (o.docked) { o.docked = false; o.fly = true; thrown += 1 }
        if (thrown) gs.events.push('woptlaunch')
    }

    // its own S.E.E.D.: the same state machine as seat one — plug, deploy,
    // park, recall, armour refusal, and the wall grinding a shell left behind
    const pd = w.pod
    const s = gs.ship
    if (pd) {
        if (pd.grace > 0) pd.grace -= 1
        // #2841: a pod that's been called away launches (no grace — it was
        // commanded) and gives up the errand if the caller no longer needs it.
        if (pd.hand && (gs.pod || s.dead || s.out)) pd.hand = false
        if (!frozen && pd.hand && pd.state === 'attached') pd.state = 'return'
        // #8148: seat two turns its own Force around — the same ATTACH lesson
        // seat one got in #8117: the mounted shell swaps nose↔tail, deploy
        // streams forward from wherever it wore, and recall comes home to the
        // WORN end. The plug law reads pd.x/pd.y, so a tail-worn shell answers
        // the chase rounds at the wing's own column.
        if (!frozen && wWear && pd.state === 'attached') {
            pd.mount = pd.mount === 'tail' ? 'nose' : 'tail'
            gs.events.push('wwear')
        }
        if (!frozen && wB) {
            if (pd.state === 'attached') { pd.state = 'fly'; pd.vx = POD.launch; pd.grace = POD.dockGrace; gs.events.push('podlaunch') }
            else if (pd.state !== 'return') pd.state = 'return'
        }
        if (pd.state === 'attached') { pd.x = podHomeX(w, pd); pd.y = w.y } // #8148: it rides the worn end
        else if (pd.state === 'fly') {
            // #11410: the same vector law as seat one — launch streams forward,
            // a plate rebound streams home; only an outward shell waits at the
            // edge park (#7294's forward vacuum untouched)
            pd.x += pd.vx ?? POD.launch
            if ((pd.vx ?? POD.launch) > 0 && pd.x >= gs.camX + W - POD.parkPad) { pd.x = gs.camX + W - POD.parkPad; pd.state = 'park' }
        }
        // #7294: the same law as seat one — the proximity vacuum is a PARK
        // law, never a FLY law; the wing's chase never vacuums its own launch
        // back (and the CPU wing WEARs the tail, #8148, so this is live gear).
        // #11410: a REBOUNDED shell streams home on its own vector — the same
        // touch catches it coming home; the grace gate still guards the launch.
        if (!frozen && (pd.state === 'park' || (pd.state === 'fly' && (pd.vx ?? POD.launch) < 0)) &&
            !(pd.grace > 0) &&
            Math.hypot(pd.x - w.x, pd.y - w.y) <= POD.dock) { pd.state = 'attached'; gs.events.push('poddock') }
        if (pd.state === 'return') {
            // #2841: an asked-for shell flies to the CALLER — seat one pressed POD
            // bare, so this pod is now bound for its nose and hands itself over.
            // #8148: otherwise it homes to the WORN end — the tail stays worn.
            const tgt = pd.hand && !gs.pod && !s.dead && !s.out ? { x: s.x + POD.noseX, y: s.y } : { x: podHomeX(w, pd), y: w.y }
            const dx = tgt.x - pd.x, dy = tgt.y - pd.y
            const m = Math.max(1e-6, Math.hypot(dx, dy))
            if (pd.hand && m <= POD.dock) {
                // #9855: the hand-off carries the ladder — the shell's rungs and
                // crystal are its own state, and they ride with it to the new nose
                gs.pod = { id: pd.id, state: 'attached', x: s.x + POD.noseX, y: s.y, grace: 0, level: pd.level, crystal: pd.crystal }
                w.pod = null
                gs.events.push('poddock'); gs.events.push('force')
            }
            else if (m <= POD.dock) { pd.state = 'attached'; gs.events.push('poddock') }
            else { pd.x += (dx / m) * POD.recall; pd.y += (dy / m) * POD.recall }
        }
        // #7372 item 2: the wing's own shell is the same gun — seat two's
        // deployed S.E.E.D. streams forward on the same cadence (#2972's
        // initiative throws now carry teeth, not just a ram)
        // #10963: the same ladder — the wing's deployed shell wears the rung
        // it collected: L1 single, L2 the V, L3 the K.
        if (!frozen && (pd.state === 'fly' || pd.state === 'park')) {
            pd.cd = (pd.cd ?? 0) - 1
            if (pd.cd <= 0) {
                const rung = pd.level ?? 1
                if (rung >= 3) {
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y - 3, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y + 1, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: -POD.vertVy, vert: true })
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: POD.vertVy, vert: true })
                } else if (rung >= 2) {
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: -POD.fanVy })
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: POD.fanVy })
                } else {
                    gs.shots.push({ id: gs.nextId++, x: pd.x + 10, y: pd.y - 1, kind: 'v', size: 0, pierce: false, hit: [], vy: 0 })
                }
                pd.cd = POD.fireCd
                gs.events.push('shot')
            }
        }
        // #9855 bullet 2: the wing's ladder climbs the same rungs — seat two's
        // docked shell fires the same crystal at the same cadence
        if (!frozen && pd.state === 'attached' && (pd.level ?? 1) >= 2) {
            pd.fcd = (pd.fcd ?? 0) - 1
            if (pd.fcd <= 0) {
                const cr = CRYSTAL_COLORS.includes(pd.crystal) ? pd.crystal : 'r'
                // scout r38 (#11790): seat two's worn end answers from behind too
                const back = pd.mount === 'tail'
                gs.shots.push({ id: gs.nextId++, x: back ? pd.x - 8 : pd.x + 8, y: pd.y, kind: 'f', size: cr === 'y' ? 1 : 0, pierce: false, hit: [], vy: cr === 'b' ? 1.8 : 0, crystal: cr, dir: back ? -1 : 0 })
                pd.fcd = CRYSTAL.cd[cr]
                gs.events.push('fshot')
            }
        }
        if (pd.state !== 'attached') {
            // #11410: the wing's shell carries the same rebound law — a plate
            // throws it back toward its pilot at the slower bounce speed
            for (const e of gs.enemies) {
                if (e.kind !== 'hullseg') continue
                if (!(pd.x + POD.rad > e.x && pd.x - POD.rad < e.x + e.len)) continue
                if (pd.y <= e.y0 - 4 || pd.y >= e.y1 + 4) continue
                if (pd.state === 'fly') {
                    gs.events.push('strain'); gs.events.push('podbounce')
                    const hitFace = (pd.vx ?? POD.launch) >= 0 // #11436: which plate face the shell met
                    const hitSp = Math.abs(pd.vx ?? POD.launch) // #11436: impact speed — the knock scales to it
                    if (hitFace) { pd.x = e.x - POD.rad; pd.vx = -POD.bounce }
                    else { pd.x = e.x + e.len + POD.rad; pd.vx = POD.bounce }
                    gs.lastBounce = { x: hitFace ? e.x : e.x + e.len, y: pd.y, sp: hitSp } // #11436: the clamp point — the draw layer spends it for the visible knock
                } else if (pd.state === 'return') {
                    gs.events.push('strain'); pd.x = e.x - POD.rad // held at the plate, as before
                }
                // 'park' skipped: a frozen shell and a plate share the camera's
                // drift — a plate can never catch a parked shell (seat-1 note)
            }
            if (gs.p1 && gs.p1.dyingT === 0 && pd.x + POD.rad > gs.p1.x && pd.y > 34 && pd.y < 200) { gs.events.push('strain'); pd.x = gs.p1.x - POD.rad }
            if (gs.p2 && gs.p2.dyingT === 0 && pd.x + POD.rad > gs.p2.x && pd.y > 34 && pd.y < 200) { gs.events.push('strain'); pd.x = gs.p2.x - POD.rad }
            if (gs.dobk && gs.dobk.dyingT === 0 && pd.x + POD.rad > gs.dobk.x && pd.y > DOBK.bodyTop - 4 && pd.y < DOBK.bodyBot + 4) { gs.events.push('strain'); pd.x = gs.dobk.x - POD.rad } // #2911
            if (pd.x < gs.camX - 6) { w.pod = null; gs.events.push('podlost') }
        }
    }
}

// The default wing pilot (S4): station behind seat one, opposite lane, lanes
// scored the same potential-field way the attract brain uses — but PURE tick
// arithmetic, zero gs.rng draws: the tuned stream and every S1–S3 law stay
// byte-identical the moment a co-op run starts.
export function wingBrain(gs) {
    const pad = { left: false, right: false, up: false, down: false, a: false, b: false, wear: false } // #8148 the wear verb joins the wing's stick
    const w = gs.wing
    if (!w || w.out || w.dead || w.human || gs.mode !== 'play') return pad
    const s = gs.ship
    const p1down = s.dead || s.out
    const tx = p1down ? gs.camX + WING.stationX : s.x - WING.backX
    const sy = p1down ? 120 : s.y
    let ty0 = clamp(sy < 120 ? sy + WING.laneGap : sy - WING.laneGap, FIELD_TOP + 8, FIELD_BOT - 8)

    // #2841 vent-hunt: with a fortress vent gaped the wingman takes the lane
    // and puts its stream into the throat — mirrors the autopilot's vent lock.
    let ventY = -1
    if (gs.p2 && gs.p2.dyingT === 0) {
        const oi = gs.p2.cores.findIndex((c) => c.hp > 0 && c.mouth === 'open')
        if (oi >= 0) ventY = CORE_Y[oi] + (gs.p2.swayOff || 0)
    }
    if (ventY >= 0) ty0 = clamp(ventY, FIELD_TOP + 8, FIELD_BOT - 8)

    // #3149: with seat one down the lone wing is the only pilot standing —
    // the formation anchor is the maw (the autopilot's S1 law: one fighter,
    // maw at y=120). Pure positions, zero gs.rng draws — the tuned streams
    // stay byte-identical.
    const p1live = gs.p1 && gs.p1.dyingT === 0
    if (p1live && p1down) ty0 = 120

    const riskAt = (y) => {
        let risk = 999
        const consider = (t) => { if (t > 0 && t < risk) risk = t }
        for (const b of gs.bullets) {
            if (b.volley) continue // #2951: the fan is read by the slip below, not the lane field
            if (b.x >= w.x - 4) {
                if (b.vx >= 0) continue
                const t = (b.x - w.x) / (-b.vx + 0.45)
                if (t < 34 && Math.abs(bulletLaneY(b, t) - y) < 10) consider(t)
                continue
            }
            // #8117 the rear read: seat two dodges the chase from behind too —
            // the crawler's spit and a turret's parting shot cross the same lane
            const closure = b.vx - gs.scroll
            if (closure <= 0.1) continue
            const t = (w.x - b.x) / closure
            if (t < 34 && Math.abs(bulletLaneY(b, t) - y) < 10) consider(t)
        }
        for (const e of gs.enemies) {
            if (e.kind === 'larva') {
                if (e.state === 'dive' && e.vx < 0 && e.x > w.x - 6) {
                    const t = (e.x - w.x) / (-e.vx + 0.45)
                    if (t < 40 && Math.abs(e.y + e.vy * t - y) < 12) consider(t)
                } else if (e.x > w.x) {
                    const t = (e.x - w.x) / 1.6
                    if (t < 44 && Math.abs(e.baseY + Math.sin(e.sine + t * 0.08) * 22 - y) < 10) consider(t)
                }
            }
            if (e.kind === 'hullseg' && w.x + 6 > e.x - 16 && w.x < e.x + e.len && y > e.y0 - 12 && y < e.y1 + 12) consider(0.5)
            if ((e.kind === 'turret' || e.kind === 'pod' || e.kind === 'bitpod' || e.kind === 'crawler') && Math.abs(e.x - w.x) < 30 && Math.abs(e.y - y) < 22) consider(0.5) // #8117: the charge is a wall for seat two too
            if (e.kind === 'gond' && e.dyingT === 0) {
                // #7981 seat two reads the ring the same way: a kill zone at
                // distance (its stream pops the orbs), a wall of bodies close in
                if (e.x - w.x < 90) {
                    for (const g of gondOrbList(e)) {
                        if (g.o.hp > 0 && g.x > w.x - 6 && Math.abs(g.y - y) < 14) { consider(0.5); break }
                    }
                    if (e.x > w.x - 6 && Math.abs(e.y - y) < 16) consider(0.5)
                }
            }
            // #2937 seat two reads the carrier's answer the same way (docs/AI.md:
            // a lane a brain must dodge has to be sensed by that brain)
            if (e.kind === 'sting' && e.vx < 0 && e.x > w.x - 6) {
                const t = (e.x - w.x) / (-e.vx + gs.scroll)
                if (t < 48 && Math.abs(e.y + e.vy * t - y) < 11) consider(t)
            }
            // #2934 seat two reads the duel the same way: crouch and pass are
            // the moments off the line; the hunt is merely unwelcome.
            if (e.kind === 'duelist') {
                if (e.state === 'dash' && e.x > w.x - 6) {
                    const t = (e.x - w.x) / (-e.vx + 0.45)
                    if (t < 40 && Math.abs(e.y + e.vy * t - y) < 12) consider(t)
                } else if (e.state === 'windup' && e.x > w.x - 6) {
                    consider(Math.max(1, e.stateT + (e.x - w.x) / DUEL.dash))
                } else if (e.x > w.x && e.x - w.x < 170 && Math.abs(e.y - y) < 12) {
                    consider((e.x - w.x) / (DUEL.close + gs.scroll))
                }
            }
        }
        for (const m of gs.missiles) {
            const dx = m.x - w.x
            if (dx < -6) { consider(Math.max(1, -dx / (m.spd + 0.6))); continue }
            if (dx > 150) continue
            const t = dx / m.spd
            if (t < 40 && Math.abs(m.y - y) < 12 + t * 0.06) consider(t * 0.7)
        }
        // #11116 stage 6: the rain is a hazard for seat two too — a shred or a
        // green box close in the lane, and the mass's own flesh at its station
        // (the #2937 law: anything that moves asks what occupies the row)
        if (gs.bronco && gs.bronco.dyingT === 0) {
            for (const bx of gs.bronco.boxes) {
                if (Math.abs(bx.x - w.x) < 18 && Math.abs(bx.y - y) < 22) { consider(0.5); break }
            }
            for (const tr of gs.bronco.trash) {
                if (Math.abs(tr.x - w.x) < 14 && Math.abs(tr.y - y) < 18) { consider(0.5); break }
            }
            if (Math.abs(gs.bronco.x - w.x) < BRONCO.r + 12 && Math.abs(BRONCO.openY - y) < BRONCO.r + 8) consider(0.5)
        }
        return risk
    }

    // #2972 fire-only breath — the same field riskAt reads, minus the bodies:
    // rounds, hunters, stings and diving larvae. A turret or a prowling hunter
    // is not incoming FIRE; it is the reason the shell is thrown.
    const incomingAt = (y) => {
        let fire = 999
        const breathe = (t) => { if (t > 0 && t < fire) fire = t }
        for (const b of gs.bullets) {
            if (b.x >= w.x - 4) {
                if (b.vx >= 0) continue
                const t = (b.x - w.x) / (-b.vx + 0.45)
                if (t < 34 && Math.abs(bulletLaneY(b, t) - y) < 10) breathe(t)
                continue
            }
            // #8117 the rear read — rounds only, per the law above: the crawler's
            // body is not incoming FIRE; its spit is.
            const closure = b.vx - gs.scroll
            if (closure <= 0.1) continue
            const t = (w.x - b.x) / closure
            if (t < 34 && Math.abs(bulletLaneY(b, t) - y) < 10) breathe(t)
        }
        for (const e of gs.enemies) {
            if (e.kind === 'larva' && e.state === 'dive' && e.vx < 0 && e.x > w.x - 6) {
                const t = (e.x - w.x) / (-e.vx + 0.45)
                if (t < 40 && Math.abs(e.y + e.vy * t - y) < 12) breathe(t)
            }
            if (e.kind === 'sting' && e.vx < 0 && e.x > w.x - 6) {
                const t = (e.x - w.x) / (-e.vx + gs.scroll)
                if (t < 48 && Math.abs(e.y + e.vy * t - y) < 11) breathe(t)
            }
        }
        for (const m of gs.missiles) {
            const dx = m.x - w.x
            if (dx < -6) { breathe(Math.max(1, -dx / (m.spd + 0.6))); continue }
            if (dx > 150) continue
            const t = dx / m.spd
            if (t < 40 && Math.abs(m.y - y) < 12 + t * 0.06) breathe(t * 0.7)
        }
        return fire
    }

    // #2841 capsule chase: spillage and stray pods are the nearer pilot's to
    // fetch — seat one keeps the tie (the courtesy law), the wing never dives
    // into an hot lane for loot, and a gaped vent outranks cargo.
    if (ventY < 0) {
        let chase = null
        for (const c of gs.caps) {
            if (c.x <= gs.camX + 26 || c.x - w.x > 150) continue
            const dw = Math.hypot(c.x - w.x, c.y - w.y)
            const ds = p1down ? Infinity : Math.hypot(c.x - s.x, c.y - s.y)
            if (dw >= ds || dw > 150) continue
            if (!chase || dw < chase.dw) chase = { c, dw }
        }
        if (chase) {
            const cy = clamp(chase.c.y, FIELD_TOP + 8, FIELD_BOT - 8)
            if (riskAt(cy) >= 12) ty0 = cy
        }
    }

    // #2952 cover-fire: a hunter committed at SEAT ONE is a threat bought by
    // the partner, and seat two does not ignore one — the wing lays a hot lane
    // at it (the shot is spent on the hunter regardless of its own tempo) and
    // edges a hand's width toward the threat's line so the stream actually
    // reaches across. Suppress outranks loot (the vent still outranks both),
    // and the risk field still rules the lane: covering fire never parks the
    // wing inside the pass it is answering. Zero rng — positions and states.
    let cover = null
    if (!p1down) {
        for (const e of gs.enemies) {
            if (e.kind !== 'duelist' || (e.state !== 'windup' && e.state !== 'dash')) continue
            if (Math.abs(e.x - s.x) > DUEL.cover) continue
            if (!cover || e.x < cover.x) cover = e // the committed hunter nearest the partner
        }
        if (cover && ventY < 0) ty0 = clamp(w.y + Math.sign(cover.y - w.y) * Math.min(12, Math.abs(cover.y - w.y)), FIELD_TOP + 8, FIELD_BOT - 8)
    }

    const cands = [ty0, w.y]
    if (riskAt(ty0) < 14) {
        cands.push(clamp(w.y + (w.y < sy ? -24 : 24), FIELD_TOP + 8, FIELD_BOT - 8))
        cands.push(clamp(ty0 + (ty0 < 120 ? 34 : -34), FIELD_TOP + 8, FIELD_BOT - 8))
    }
    let bestY = ty0, bestV = -Infinity
    for (const cy of cands) {
        const v = riskAt(cy) - Math.abs(cy - ty0) * 0.15
        if (v > bestV) { bestV = v; bestY = cy }
    }
    // #3149: the throat is the fight — when seat one is down, the lone wing
    // owns the lane, but the risk field still rules: a maw line that is hot
    // (risk < 14) is dodged like any other lane, never forced.
    if (p1live && p1down && riskAt(120) >= 14) bestY = 120
    const dy = bestY - w.y
    pad.up = dy < -1.2
    pad.down = dy > 1.2

    // #2951 seat two slips the fortress fan the same way — docs/AI.md: a lane
    // a brain must dodge has to be sensed by that brain.
    const slipW = gs.p2 && gs.p2.dyingT === 0 ? fanSlip(gs, w.x, w.y) : 0
    if (slipW) { pad.up = slipW < 0; pad.down = slipW > 0 }

    // #8148 the keep-out generalises to the wing: the #8117 law verbatim, on
    // the wing's own column. A flat chase round (or the charging crawler body
    // behind it) within 24 ticks and 24px of the wing's line gets the wing
    // walking off the line; clear of it but near, hold station; well clear,
    // the lanes own the stick. The most imminent line wins — round or body,
    // one collinear pair. This is the answer to the ping-pong the rear read
    // alone could not settle: two safe lanes straddling the flat line flip
    // every tick and the wing buzzes in place. Zero rng — positions and states.
    let kt = 1e9
    let kly = 0
    for (const b of gs.bullets) {
        if (b.x >= w.x - 4) continue
        const closure = b.vx - gs.scroll
        if (closure <= 0.1) continue
        const t = (w.x - b.x) / closure
        if (t >= 24) continue
        const ly = b.y + b.vy * t
        if (Math.abs(ly - w.y) > 24) continue
        if (t < kt) { kt = t; kly = ly }
    }
    for (const e of gs.enemies) {
        if (e.kind !== 'crawler' || e.state !== 'leave' || e.x >= w.x + 8) continue
        const t = (w.x - e.x) / CRAWL.leave
        if (t >= 24 || Math.abs(e.y - w.y) > 24) continue
        if (t < kt) { kt = t; kly = e.y }
    }
    if (kt < 1e9) {
        const d = w.y - kly // the wing's offset from the line (+ = below)
        const ad = Math.abs(d)
        if (ad > 16) { pad.up = false; pad.down = false } // clear but near: hold station
        else if (d > 0) { pad.up = false; pad.down = true } // on the line: walk off it
        else { pad.up = true; pad.down = false }
    }

    // #2841 formation drift: on a quiet lane the wing eases half a body-length
    // toward its partner (the originals flew as a pair, not a spaced pair);
    // it falls back to station the moment the lane heats up.
    const txEff = !p1down && tx < s.x - 2 && riskAt(w.y) >= 30 ? tx + 8 : tx
    const dxw = w.x - txEff
    pad.right = dxw < -4
    pad.left = dxw > 4
    if (w.x - gs.camX < WING.crushSafe) { pad.right = true; pad.left = false }
    if (gs.p1 && gs.p1.dyingT === 0 && gs.p1.x - w.x < 84) pad.right = false
    if (gs.p2 && gs.p2.dyingT === 0 && gs.p2.x - w.x < 84) pad.right = false
    if (gs.dobk && gs.dobk.dyingT === 0 && gs.dobk.x - w.x < 84) pad.right = false // #2911

    // #2972 shell initiative: seat two commits its own seed at the soft work
    // in front of it — the throw the arcade's second pilots made. Zero rng:
    // every read is arithmetic on live positions, so the tuned streams stay
    // byte-identical. The launch waits for FIRE to breathe (`incoming >= 12`
    // ticks — the cargo chase's own survivability number), not for a quiet
    // world: the source is what the shell is thrown AT. Armour never enters
    // the target list — armour refuses shells by standing law, so a launch
    // into a slab face would be pure exposure. The ram law crushes whatever
    // the launch line meets; a parked shell then plugs fresh rounds at the
    // right edge while the wing fights what is already inside. Recall — the
    // same verb, the #2841 rails — restores the attached plug (the resting
    // state, per the #2818 note) once the source line clears; the keep-window
    // sits a hand's width wider than the launch-window so a bobbing body
    // cannot make the shell stutter out and home. Hand-off outranks initiative:
    // a shell seat one asked for is delivered, never re-deployed.
    const pdW = w.pod
    const softAhead = (maxX, dy) => {
        for (const e of gs.enemies) {
            if (e.kind !== 'turret' && e.kind !== 'pod' && e.kind !== 'bitpod' && e.kind !== 'duelist') continue
            const ex = e.x - w.x
            if (ex > 18 && ex <= maxX && Math.abs(e.y - w.y) <= dy) return true
        }
        return false
    }
    if (pdW && !pdW.hand && pdW.state === 'attached' && incomingAt(w.y) >= 12 && softAhead(150, 10)) pad.b = true // launch: the line has a target
    else if (pdW && (pdW.state === 'fly' || pdW.state === 'park') && !softAhead(170, 14)) pad.b = true // recall: the source line has cleared (a hand-off speeds the same rail home)

    // trigger discipline: #9087 the vulcan hold drinks in silence, and the
    // CPU wing pays the trade-off the way the cabinet's second pilot does —
    // its job is cover-fire, so it taps at the stream's flat rate and leaves
    // the bite to the human at seat two. (A/B over the 12 co-op seeds: the
    // drink cadence left suppression gaps the formation could not cover —
    // 5/12 cleared vs 6/12. The human seat keeps the full charge law.)
    // #11466 the wing's bite cycles the same way — the lane-gated hold parked
    // the battery on every open lane (seat one's copy of the law, seat two's
    // hull: the spill puts gear in the formation's hand mid-run). A hot lane
    // keeps its discipline (#2952 — no cover, no shot); the open lane pulses at
    // the armed minimum, the same rhythm seat one pays.
    if (w.weapon === 'vulcan') {
        pad.a = w.cd <= 0 && !w.aHeld
    } else if (w.weapon === 'laser' || w.weapon === 'wave') {
        pad.a = riskAt(w.y) > 18 && w.charge < (w.weapon === 'laser' ? POD.laserMin : CFG.waveMin)
    } else pad.a = riskAt(w.y) > 18
    if (cover && w.weapon !== 'vulcan') pad.a = true // #2952 cover-fire: the wing answers a commitment at its partner, lane or no lane

    // #8148 the lesson the cabinet teaches, seat two's copy: the mob from
    // behind is answered from behind. While a crawler holds the field, WEAR
    // the shell at the tail — its spit is a chase round that plugs on the
    // shield and its charge eats the ram; nose it back the moment the yard
    // clears so the offense keeps its reach. Same law as the autopilot (the
    // sim edge-detects the press, so one tick of `wear` per change is the
    // whole verb) — but the wing's OWN shell: per-hull gear, and a shell
    // seat one has called away (hand) is never re-worn. Zero rng.
    const crawlW = gs.enemies.find((e) => e.kind === 'crawler')
    if (pdW && !pdW.hand && pdW.state === 'attached') {
        if (crawlW && pdW.mount !== 'tail') pad.wear = true
        else if (!crawlW && pdW.mount === 'tail') pad.wear = true
    }
    return pad
}

// ---- autopilot: the attract pilot; harness proves against the same code ----
// Lane potential field: score the lanes three lanes wide against EVERY threat
// (leading bullets, locked divers, curving hunters, parked bodies, slabs) and
// steer to the safest — never into the lane the last dodge forgot.

// #2951 the fan slip. The fortress volley flies straight once loosed and aims
// at where the hull WAS — leave the aim line a hand's width while the fan is
// airborne and every round in it misses by more than the hit band. Returns the
// side to slip (-1 up / +1 down) or 0 when nothing crosses within 12 px of
// the hull: the rule self-limits at the 12 px clearance (the fan's outer rounds
// cross ±24 from its centre, so the midpoint clears all three) and self-heals —
// the moment the air is empty the vent lock re-boards the throat. One lane per
// round, honest arithmetic on live positions, zero rng.
function fanSlip(gs, hx, hy) {
    let dir = 0, best = 12
    for (const b of gs.bullets) {
        if (!b.volley || b.vx >= 0 || b.x - hx < -4) continue
        const t = (b.x - hx) / (-b.vx + gs.scroll)
        if (t >= 70) continue
        const d = b.y + b.vy * t - hy
        if (Math.abs(d) < best) { best = Math.abs(d); dir = d > 0 ? -1 : 1 }
    }
    return dir
}

export function autopilot(gs) {
    const pad = { left: false, right: false, up: false, down: false, a: false, b: false }
    const s = gs.ship
    if (gs.mode !== 'play' || s.dead) return pad
    const px = s.x, py = s.y
    const p1 = gs.p1
    const p2 = gs.p2
    const dk = gs.dobk // #2911: the walking gate
    const cyst = gs.cyst // #11116: the cave wall's eye
    const warship = gs.warship // #11116: the loop's gate — the bulb in the spout
    const compiler = gs.compiler // #11116: the road's escalator — the stack at the face plane
    const bellmite = gs.bellmite // #11116 stage 4: the heart's guard — the erratic mass on the finale approach
    const dops = gs.dops // #11116 stage 5: the loop's leg-1 gate — the wave of hulking cubes
    const bronco = gs.bronco // #11116 stage 6: the second road's clear — the mass at the station, the rain at the chutes' columns

    const lanes = []
    for (const off of [-30, 0, 30]) {
        const y = py + off
        if (y < FIELD_TOP + 8 || y > FIELD_BOT - 6) continue
        let risk = 999
        const consider = (t) => { if (t > 0 && t < risk) risk = t }
        for (const b of gs.bullets) {
            // #2951: volley rounds are read by the fan slip below, not by the
            // lane field — quitting the throat lane to dodge loses the kill race
            // and invites MORE volleys. The slip leaves the aim line a hand's
            // width without leaving the vent.
            if (b.volley) continue
            if (b.x >= px - 4) {
                if (b.vx >= 0) continue
                // #2951 ROOT FIX: this numerator was inverted since S1 — t came out
                // negative for every round ahead of the hull, so consider(t>0) never
                // fired and the lane field was blind to straight fire. Measured: a
                // round 50px out bought zero reaction; the pilot survived on strafe
                // and kill-races and ate what the cabinet pilot side-steps. The
                // crossing time is (b.x - px) over the closure (its dive + the push).
                const t = (b.x - px) / (-b.vx + 0.45)
                if (t < 40 && Math.abs(bulletLaneY(b, t) - y) < 10) consider(t) // #2911: folds ricochets
                continue
            }
            // #8117 the rear read: rounds that chase from behind — the crawler's
            // aimed spit, a turret's parting shot at the hull it passed — were
            // invisible to this field; the old guard skipped every b.vx >= 0.
            // Closure is the round's legs over the camera push; the same 40-tick
            // window and the same fold the forward fire gets.
            const closure = b.vx - gs.scroll
            if (closure <= 0.1) continue
            const t = (px - b.x) / closure
            if (t < 40 && Math.abs(bulletLaneY(b, t) - y) < 10) consider(t)
        }
        for (const e of gs.enemies) {
            if (e.kind === 'larva') {
                if (e.state === 'dive' && e.vx < 0 && e.x > px - 6) {
                    const t = (e.x - px) / (-e.vx + 0.45) // closure rides the camera push too
                    if (t < 48 && Math.abs(e.y + e.vy * t - y) < 12) consider(t)
                } else if (e.x > px) {
                    const t = (e.x - px) / 1.6 // closure = its drift + the camera push; the swing keeps swinging
                    if (t < 50 && Math.abs(e.baseY + Math.sin(e.sine + t * 0.08) * 22 - y) < 10) consider(t)
                }
            }
            // #8024 the wound's chunks score a wider net than a slab's: the
            // faces step between 32px chunks (the sines run ~12px per chunk at
            // their steepest), so a lane must clear a face by 16, not 12, and
            // see it 48px out — a slab keeps the tuned 12/16 window exactly.
            if (e.kind === 'hullseg') {
                const m = e.wall ? 16 : 12
                const lead = e.wall ? 48 : 16
                if (px + 6 > e.x - lead && px < e.x + e.len && y > e.y0 - m && y < e.y1 + m) consider(0.5)
            }
            if ((e.kind === 'turret' || e.kind === 'pod' || e.kind === 'bitpod' || e.kind === 'crawler') && Math.abs(e.x - px) < 34 && Math.abs(e.y - y) < 24) consider(0.5) // #8117: the crawler's charge is a wall too
            if (e.kind === 'gond' && e.dyingT === 0) {
                // #7981 ring tactics, range-aware: at distance the circle is a
                // kill zone — the stream pops its orbs on contact, so the pilot
                // holds the band and fires; close in, the same bodies are a wall
                // and the lanes they ride score as one
                if (e.x - px < 90) {
                    for (const g of gondOrbList(e)) {
                        if (g.o.hp > 0 && g.x > px - 6 && Math.abs(g.y - y) < 14) { consider(0.5); break }
                    }
                    if (e.x > px - 6 && Math.abs(e.y - y) < 16) consider(0.5)
                }
            }
            // #2937 the carrier's answer is a committed line — the same intercept
            // math the duel's dash uses: where it's going, not where it is.
            if (e.kind === 'sting' && e.vx < 0 && e.x > px - 6) {
                const t = (e.x - px) / (-e.vx + gs.scroll) // closing speed: its dive + the camera push
                if (t < 48 && Math.abs(e.y + e.vy * t - y) < 11) consider(t)
            }
            // #2934 the duel has three faces: while it hunts, its lane merely
            // scores distant (it hasn't aimed yet); the crouch and the pass
            // are the moments a pilot must leave the line.
            if (e.kind === 'duelist') {
                if (e.state === 'dash' && e.x > px - 6) {
                    const t = (e.x - px) / (-e.vx + 0.45)
                    if (t < 48 && Math.abs(e.y + e.vy * t - y) < 12) consider(t)
                } else if (e.state === 'windup' && e.x > px - 6) {
                    consider(Math.max(1, e.stateT + (e.x - px) / DUEL.dash))
                } else if (e.x > px && e.x - px < 170 && Math.abs(e.y - y) < 12) {
                    consider((e.x - px) / (DUEL.close + gs.scroll))
                }
            }
        }
        for (const m of gs.missiles) {
            const dx = m.x - px
            if (dx < -6) { consider(Math.max(1, -dx / (m.spd + 0.6))); continue }
            if (dx > 160) continue
            const t = dx / m.spd
            if (t < 42 && Math.abs(m.y - y) < 12 + t * 0.06) consider(t * 0.7)
        }
        lanes.push({ y, risk })
    }
    const safe = lanes.filter((l) => l.risk >= 20)
    // an approaching slab owns the station soon: commit to its open side early
    // (#8024: a wall chunk is NOT a slab here — the wound's bands ride the same
    // machinery, and the first hullseg in range may be one)
    const slab = gs.enemies.find((e) => e.kind === 'hullseg' && !e.wall && px < e.x + e.len + 6 && e.x - px < 56)
    let lane
    if (!safe.length) {
        lane = lanes.reduce((a, b) => (b.risk > a.risk ? b : a), lanes[0] || { y: 118, risk: 0 })
        // #8024 inside the colony the faces bracket the field and the slabs
        // ride their spans: the commit takes the slab's open side CLAMPED to
        // the corridor's worst-case faces (a FIELD extreme sits inside a band
        // where the wound runs deep — measured: body:hullseg at the ceiling
        // past a floor slab), and with no slab near it holds the corridor's
        // middle — never lanes[0], whose flip toward the near edge is a flip
        // INTO a face.
        if (slab) {
            const open = (slab.y0 + slab.y1) / 2 >= 120
            lane = {
                y: gs.colony
                    ? (open ? FIELD_TOP + COLONY.maxDepth + 14 : FIELD_BOT - COLONY.maxDepth - 14)
                    : (open ? FIELD_TOP + 10 : FIELD_BOT - 10),
                risk: lane.risk,
            }
        } else if (gs.colony && gs.leg === 1) {
            lane = { y: (colCeilY(px + 40) + colFloorY(px + 40)) / 2, risk: lane.risk }
        }
    } else {
        // the great ship: ride the maw lane — hunters curve to you there.
        // in the field: hold a live launcher's lane and cut its birds at the
        // source; chasing individual hunters leaves the gun to stream forever
        let targetY = 118
        let incMis = null
        for (const m of gs.missiles) if (m.x - px > 4 && m.x - px < 170 && (!incMis || m.x < incMis.x)) incMis = m
        let launcher = null
        for (const e of gs.enemies) if (e.kind === 'pod' && e.state !== 'flee' && e.x > px - 6 && (!launcher || e.x < launcher.x)) launcher = e
        if (p1 && p1.dyingT === 0) targetY = 120
        else if (p2 && p2.dyingT === 0) {
            // hunt the open vent; hold mid when both seals hold
            const oi = p2.cores.findIndex((c) => c.hp > 0 && c.mouth === 'open')
            targetY = oi >= 0 ? CORE_Y[oi] + (p2.swayOff || 0) : 120
        }
        else if (dk && dk.dyingT === 0) targetY = 120 // #2911: the tank has no vent — put the stream into the slab
        else if (cyst && cyst.dyingT === 0) targetY = CYST.shaftY // #11116: the eye's line — the stream rides into the socket
        else if (warship && warship.dyingT === 0) targetY = WARSHIP.eyeY // #11116: the bulb's line — aimed always; the shutter turns it aside while shut, the fire burns it while burning, it lands when the spout runs
        else if (compiler && compiler.dyingT === 0) targetY = compilerY(compiler) // #11116: the stack's own lane — the open door's row first (the stream rides into the exposed disc), else the belly's gun row (the close-range part), else the core's row; the exported line the law rig reads
        else if (bellmite && bellmite.dyingT === 0) targetY = bellmiteY(bellmite) // #11116 stage 4: the core's row — the hide bleeds anywhere, the lanes pick the safe row nearest it
        else if (dops && dops.dyingT === 0) targetY = dopsRow(dops) // #11116 stage 5: the oldest kill-window cube's row — the stream rides into its column; a hunter's row only when no kill-window cube stands
        else if (bronco && bronco.dyingT === 0) targetY = broncoRow(bronco) // #11116 stage 6: the mass's authored row — the stream rides it always and pre-aims the next window; the shut hide turns the volley aside (the Warship's law)
        else if (launcher) targetY = launcher.y
        else if (incMis) targetY = incMis.y
        else {
            let bestD = 1e9
            for (const e of gs.enemies) {
                if (e.kind === 'hullseg' || e.x <= px + 8) continue
                const d = e.x - px + Math.abs(e.y - py) * 2
                if (d < bestD) { bestD = d; targetY = e.y }
            }
        }
        const pick = [...safe].sort((a, b) => Math.abs(a.y - targetY) - Math.abs(b.y - targetY) || b.risk - a.risk)
        lane = pick[0]
    }

    const dy = lane.y - py
    pad.up = dy < -1.5
    pad.down = dy > 1.5

    // before the great ship: never stand still in the firing solution —
    // strafe the maw lane while vulcan works; dive only when a lane must go
    if (p1 && p1.dyingT === 0 && lane.risk > 20) {
        let dir = gs.tick % 84 < 42 ? -1 : 1
        if (py < FIELD_TOP + 14) dir = 1
        if (py > FIELD_BOT - 12) dir = -1
        pad.up = dir < 0
        pad.down = dir > 0
    }
    // #2911: the tank's volleys are aimed where you ARE — the same strafe
    // that slips the maw's hunters keeps the ricochet fans honest at the gate.
    if (dk && dk.dyingT === 0 && lane.risk > 20) {
        let dir = gs.tick % 84 < 42 ? -1 : 1
        if (py < FIELD_TOP + 14) dir = 1
        if (py > FIELD_BOT - 12) dir = -1
        pad.up = dir < 0
        pad.down = dir > 0
    }
    // #2934 the duel is not a lane: a hunter that tracks you turns standing
    // still into a self-aiming gift. While one holds the field, keep walking
    // — its gun aims where you ARE, and the pass is dodged before it looses.
    // BUT commitments outrank the duel: a slab side or a hunter intercept the
    // lane field already committed to must not be traded away for a jink.
    const duel = gs.enemies.find((e) => e.kind === 'duelist' && e.x > px - 12 && e.x < px + 170 && e.state !== 'dash')
    if (duel && lane.risk > 20 && !slab &&
        !gs.missiles.some((m) => m.x - px > 4 && m.x - px < 170) &&
        !gs.enemies.some((e) => e.kind === 'pod' && e.state !== 'flee' && e.x > px - 6) &&
        !(p1 && p1.dyingT === 0) && !(dk && dk.dyingT === 0)) {
        let dir = gs.tick % 84 < 42 ? -1 : 1
        if (py < FIELD_TOP + 14) dir = 1
        if (py > FIELD_BOT - 12) dir = -1
        pad.up = dir < 0
        pad.down = dir > 0
    }

    // #2951 the fan slip: a volley is straight-line and aimed where you ARE —
    // a pilot nailed to the aim line through the volley eats what the cabinet
    // pilot side-steps. Slip off the line while the fan is inbound; the slip
    // is a hand's width, so the stream stays in reach of the vent and the
    // kill-race keeps its pace.
    const slip = p2 && p2.dyingT === 0 ? fanSlip(gs, px, py) : 0
    if (slip) { pad.up = slip < 0; pad.down = slip > 0 }

    // #8117 the keep-out: the mob's answer flies flat — a chase round and the
    // charge that follows it are straight lines the fold reads exactly, and
    // the lane tie-break can ping-pong between the safe lanes straddling the
    // line, or drift the hull back onto it toward its target, so the hull
    // buzzes in place and eats it. The hull keeps the lines out instead:
    // inside the keep-out, walk off the line; clear of it but near, hold
    // station (no lane pull-back); well clear, the lanes own the stick. The
    // most imminent line wins — round or charging body, one collinear pair.
    // Tail-worn the rounds never come to this: the shield plugs them at the
    // pod's column, and the charge eats the ram instead.
    let kt = 1e9
    let kly = 0
    for (const b of gs.bullets) {
        if (b.x >= px - 4) continue
        const closure = b.vx - gs.scroll
        if (closure <= 0.1) continue
        const t = (px - b.x) / closure
        if (t >= 24) continue
        const ly = b.y + b.vy * t
        if (Math.abs(ly - py) > 24) continue
        if (t < kt) { kt = t; kly = ly }
    }
    for (const e of gs.enemies) {
        if (e.kind !== 'crawler' || e.state !== 'leave' || e.x >= px + 8) continue
        const t = (px - e.x) / CRAWL.leave
        if (t >= 24 || Math.abs(e.y - py) > 24) continue
        if (t < kt) { kt = t; kly = e.y }
    }
    if (kt < 1e9) {
        const d = py - kly // the hull's offset from the line (+ = below)
        const ad = Math.abs(d)
        if (ad > 16) { pad.up = false; pad.down = false } // clear but near: hold station
        else if (d > 0) { pad.up = false; pad.down = true } // on the line: walk off it
        else { pad.up = true; pad.down = false }
    }

    // #11116 the Compiler's row: compilerY is the brain's one line — the open
    // door's weak point first, else the belly's gun row, else the core's row.
    // While the stack stands the hull walks onto that row and holds it: a door's
    // weak point is exposed only while the door runs and the bite lands only
    // from the weak point's own row, so the lane's dodge yields to the kill.
    // Belly down and no door open returns the neutral row — the hull holds
    // mid-field, charged for the next window, and the lanes own the stick.
    if (compiler && compiler.dyingT === 0) {
        const rowY = compilerY(compiler)
        const rd = rowY - py
        if (Math.abs(rd) > 2) { pad.up = rd < 0; pad.down = rd > 0 }
        else { pad.up = false; pad.down = false }
    }

    // #11116 stage 4 the core's row: the mass roams and the hide bleeds
    // anywhere — when the lane field calls the hold safe, the brain walks onto
    // the core's CURRENT row and holds it: the stream lands whenever the mass
    // crosses the lane, and the coil's freeze is the punish window the brain
    // already lives in. Danger close, the lane field's own dodge stands — the
    // aimed fans are slipped, not eaten (#2951's law carries to the guard),
    // and the kill is never worth a hull at the cap.
    if (bellmite && bellmite.dyingT === 0 && lane.risk <= 18) {
        const rowY = bellmiteY(bellmite)
        const rd = rowY - py
        if (Math.abs(rd) > 2) { pad.up = rd < 0; pad.down = rd > 0 }
        else { pad.up = false; pad.down = false }
    }

    // #11116 stage 5 the cubes' rows: the wave drops its authored columns and
    // the hide bleeds anywhere — when the lane field calls the hold safe, the
    // brain walks onto the oldest kill-window cube's row and holds it: the
    // stream lands in the column, and the hunter that turns is cut down
    // head-on as it walks into the ship's own column. Danger close, the lane
    // field's own dodge stands — the kill is never worth a hull (#2951's law
    // carries to the wave).
    if (dops && dops.dyingT === 0 && lane.risk <= 18) {
        const rowY = dopsRow(dops)
        const rd = rowY - py
        if (Math.abs(rd) > 2) { pad.up = rd < 0; pad.down = rd > 0 }
        else { pad.up = false; pad.down = false }
    }

    // #11116 stage 6 the mass's row: the shutter runs its beat, but the row
    // never moves — when the lane field calls the hold safe, the brain walks
    // onto the authored row and holds it: the stream pre-aims the next window
    // ("lining yourself up with something in the background helps"), and the
    // shut hide turns the volley aside until the flare opens it. Danger close,
    // the lane field's own dodge stands — the kill is never worth a hull.
    if (bronco && bronco.dyingT === 0 && lane.risk <= 18) {
        const rowY = broncoRow(bronco)
        const rd = rowY - py
        if (Math.abs(rd) > 2) { pad.up = rd < 0; pad.down = rd > 0 }
        else { pad.up = false; pad.down = false }
    }

    // station: hold mid-lead, never drift into the grinder, never board the hull
    let want = gs.camX + ((p1 && p1.dyingT === 0) || (dk && dk.dyingT === 0) ? 52 : 62)
    // #11116 the belly's close-range law: the plating only bleeds close in —
    // while the belly stands the brain closes to inside the window (the clamp
    // at compiler.x - 24 is the far wall; 110 leaves the mid-lead reach).
    // Tail-worn the widened window already covers the mid-lead station, so the
    // shell flips the geometry (#8117 made literal) and the station need not
    // move. The core's duel is fought from the mid-lead station: the charged
    // shot flies right whatever the distance.
    if (compiler && compiler.dyingT === 0 && compiler.bottom.hp > 0) {
        const worn = gs.pod && gs.pod.mount === 'tail' && gs.pod.state === 'attached'
        if (!worn) want = gs.camX + 110
    }
    pad.right = px - want < -5
    pad.left = px - want > 5
    if (px - gs.camX < 26) { pad.right = true; pad.left = false }
    if (p1 && p1.dyingT === 0 && p1.x - px < 80) pad.right = false
    if (p2 && p2.dyingT === 0 && p2.x - px < 80) pad.right = false
    if (dk && dk.dyingT === 0 && dk.x - px < 80) pad.right = false // #2911
    if (warship && warship.dyingT === 0 && warship.x - px < 80) pad.right = false // #11116: never board the hull — the clamp is the law, the brain just never asks to break it
    if (compiler && compiler.dyingT === 0 && compiler.x - px < 80) pad.right = false // #11116: never board the stack — and the belly's close station (110 from the face) never asks to break it
    if (bronco && bronco.dyingT === 0 && bronco.x - px < 80) pad.right = false // #11116 stage 6: never board the mass — the station's flesh bites as every mass in the roster does

    // #11116 stage 6 the green boxes' law: "you have to be prepared to dodge
    // these" — a box falling into the hull's own column steps the hull aside
    // (the station's country is the dodge country; the 26 floor and the
    // boarding law still stand). The trash the stream and the bits chew — the
    // boxes are the one exception, and the brain's answer is its legs.
    if (bronco && bronco.dyingT === 0) {
        for (const bx of bronco.boxes) {
            if (bx.y > py + 16) continue // past the hull's whole bite band
            if (Math.abs(bx.x - px) < 22 && py - bx.y < 90) {
                if (px - gs.camX > 40) { pad.left = true; pad.right = false }
                else { pad.right = true; pad.left = false }
                break
            }
        }
    }

    // trigger discipline: #9087 the vulcan hold drinks in silence, so the brain
    // pays the trade-off the way the cabinet's pilot does — a closing threat
    // gets the stream's flat rate (tap: two hits finish a fighter), an open
    // lane banks the drink to the bite. A bank of seven or more finishes
    // before the switch; the bite lands into whatever closed the lane.
    // The charge arms fire when the lane breathes.
    // #11466 the bite cycles on the armed minimum — on the OPEN lane. Wave and
    // laser have no stream to fall back on — the lance IS the weapon — so a
    // lane-gated hold parks the battery: the fortress's fan is invisible to the
    // lane field (#2951), an open lane never turns hot, and the held lance
    // never sees its release edge (measured: 15,000 ticks at the twin-core
    // fortress on laser, zero bites, the run stalled — the floors went red with
    // the crawler spill, which put gear in the pilot's hand mid-run for the
    // first time). The hot lane keeps its discipline (#2952's grammar: a
    // closing threat answers with the banked bite, the hold stays banked); the
    // open lane pulses — hold to the minimum, loose, hold again — the same
    // pulse the vulcan's drink pays. The tiers stay the human's to price; the
    // brain pays the flat rate the way the cabinet's pilot does.
    if (s.weapon === 'wave' || s.weapon === 'laser') {
        const min = s.weapon === 'laser' ? POD.laserMin : CFG.waveMin
        pad.a = lane.risk > 18 && s.charge < min
    } else if (s.weapon === 'vulcan') {
        pad.a = s.charge >= CFG.vulcanMin - 3 && s.charge < CFG.vulcanMin
            ? true
            : lane.risk > 18 ? s.charge < CFG.vulcanMin : s.cd <= 0 && !gs.aHeld
    }
    else pad.a = true // the twin has no charge to price — the hold streams

    // #11116 the doors' bite: the lid and the vent expose their weak points only
    // while the door runs, and the charged bite lands only from the weak point's
    // own row. The brain holds the drink and looses the bite from the row while
    // the door is open — a bite loosed at a shut door or off the row spends
    // itself on the plating (the clank the shot-law pins). The hold is silent —
    // the trade-off the cabinet prices. Wave and double have no charge to price.
    if (compiler && compiler.dyingT === 0 && !compiler.coreAt && (s.weapon === 'vulcan' || s.weapon === 'laser')) {
        const rowY = compiler.top.hp > 0 && compiler.top.lid === 'open' ? COMPILER.top.coreY
            : compiler.mid.hp > 0 && compiler.mid.vent === 'open' ? COMPILER.mid.coreY
            : null
        if (rowY !== null) {
            const onRow = Math.abs(py - rowY) <= 8
            const armed = s.weapon === 'laser' ? s.charge >= POD.laserMin : s.charge >= CFG.vulcanMin
            pad.a = !(armed && onRow)
        }
    }

    // #11116 the core's duel: charged or nothing — the last weak point answers
    // to the charged shot alone, so the brain holds the drink and releases the
    // bite only from the core's own row (the release fires from where the hull
    // IS; a bite loosed off the row spends itself on the plating). The hold is
    // silent — the trade-off the original prices — and while the belly's aimed
    // rounds close in the lane field's risk and the keep-out still own the
    // vertical: the ship slips off the line, holds the drink, and returns to
    // the row to loose. Wave and double have no charge to price — they pass
    // the gate the way the cabinet always let them: the clock runs out.
    if (compiler && compiler.coreAt && compiler.coreHp > 0 && compiler.dyingT === 0 && (s.weapon === 'vulcan' || s.weapon === 'laser')) {
        const onRow = Math.abs(py - COMPILER.core.y) <= 8
        const armed = s.weapon === 'laser' ? s.charge >= POD.laserMin : s.charge >= CFG.vulcanMin
        pad.a = !(armed && onRow)
    }

    // #8117 the lesson the cabinet teaches: the mob from behind is answered from
    // behind. While a crawler holds the field, WEAR the shell at the tail — its
    // spit is a chase round that plugs on the shield and its charge eats the
    // ram; nose it back the moment the yard is clear so the offense keeps its
    // reach. The sim edge-detects the press, so one tick of `wear` per change
    // is the whole verb — and the mount only flips while the pod rides the hull.
    const pd = gs.pod
    const crawl = gs.enemies.find((e) => e.kind === 'crawler')
    if (pd && pd.state === 'attached') {
        if (crawl && pd.mount !== 'tail') pad.wear = true
        else if (!crawl && pd.mount === 'tail') pad.wear = true
    }
    return pad
}

// #9810 scout round 10: the attract demo dives through the gate. The fork
// only lives while the stricken hull burns (170 ticks) and the disc waits at
// the locked camera's gate — a pilot that merely dodges never flies into it,
// and the demo then plays the straight road forever: no fork, no hidden road,
// no second road, no loops, no finale. So while the disc waits, the demo pad
// stops dodging and steers into it — the fork the player gets on the map,
// shown on the attract screen too. The honest autopilot is untouched: every
// winnable floor (route 0 and the hidden road) is still measured without this
// wrapper, and the field is already cleared when the cascade starts, so the
// dive costs nothing the pilot would have been paying.
export function demoPad(gs) {
    const pad = autopilot(gs)
    if (gs.mode !== 'play' || gs.leg !== 1 || !gs.camLock || !gs.portal) return pad
    const s = gs.ship
    const dx = gs.portal.x - s.x
    const dy = gs.portal.y - s.y
    pad.left = dx < -1
    pad.right = dx > 1
    pad.up = dy < -1
    pad.down = dy > 1
    return pad
}

// ---- hash -------------------------------------------------------------------

export function stateHash(gs) {
    let h = 2166136261
    const mix = (v) => { h ^= Math.round(v * 1000) & 0xffffffff; h = Math.imul(h, 16777619) }
    mix(gs.tick); mix(gs.score)
    mix(gs.mode === 'play' ? 1 : gs.mode === 'clear' ? 2 : 3)
    mix(gs.camX); mix(gs.waveIdx)
    const s = gs.ship
    mix(s.x); mix(s.y); mix(gs.lives)
    mix({ vulcan: 0, laser: 1, wave: 2, double: 3 }[s.weapon] ?? 4); mix(s.charge); mix(s.inv); mix(s.dead ? 1 : 0)
    mix(s.spd || 0) // #2915 Speed Up is sim truth — the panic hash covered hot the same way
    mix(s.missiles ? 1 : 0) // #8957 the M pod's arm is sim truth — the hash hears the purse
    mix(s.opts ? s.opts.length : 0) // #2919 the shield-guns are sim truth too…
    if (s.opts) for (const o of s.opts) { mix(o.px); mix(o.py); mix(o.docked ? 1 : 0); mix(o.fly ? 1 : 0) } // #2925 the thrown state is sim truth too
    const pd = gs.pod
    mix(pd ? 1 : 0)
    if (pd) { mix(pd.x); mix(pd.y); mix(pd.state.length); mix(pd.state.charCodeAt(0)); mix(pd.mount === 'tail' ? 1 : 0) } // #8117 the worn end is sim truth
    mix(gs.bits.length)
    for (const bt of gs.bits) { mix(bt.px ?? 0); mix(bt.py ?? 0) }
    mix(gs.bombs) // #8854 the purse is sim truth — the hash hears the count
    mix(gs.blasts.length)
    for (const bl of gs.blasts) { mix(bl.x); mix(bl.y); mix(bl.r) }
    mix(gs.leg)
    mix(gs.loop) // #7360 the loop count is sim truth — the ramp rides the hash
    mix(gs.shots.length)
    for (const q of gs.shots) { mix(q.x); mix(q.y); mix(q.kind === 'w' ? q.size + 1 : q.kind === 'l' ? q.size + 4 : 0) }
    mix(gs.bullets.length)
    for (const b of gs.bullets) { mix(b.x); mix(b.y) }
    mix(gs.missiles.length)
    for (const m of gs.missiles) { mix(m.x); mix(m.y); mix(m.a) }
    mix(gs.enemies.length)
    for (const e of gs.enemies) { mix(e.id); mix(e.x); mix(e.y); mix(e.hp === Infinity ? -1 : e.hp); mix(e.state ? e.state.length : 0) }
    for (const e of gs.enemies) {
        // #7981 the ring's truth rides the hash: the heart, the cascade and
        // every orb still standing (the rotation is tick arithmetic, not state)
        if (e.kind === 'gond') { mix(e.dyingT); mix(Math.round(e.ang * 100)); for (const o of e.orbs) mix(o.hp) }
    }
    mix(gs.caps.length)
    for (const c of gs.caps) { mix(c.x); mix(c.y) }
    mix(gs.p1 ? 1 : 0)
    if (gs.p1) { mix(gs.p1.x); mix(gs.p1.coreHp); mix(gs.p1.mouth.length); mix(gs.p1.hot ? 1 : 0) }
    mix(gs.p2 ? 1 : 0)
    if (gs.p2) {
        mix(gs.p2.x)
        mix(gs.p2.swayOff); mix(gs.p2.port) // #2835: offense is state — the hash covers it
        for (const c of gs.p2.cores) { mix(c.hp); mix(c.mouth.length); mix(c.enraged ? 1 : 0) }
    }
    mix(gs.dobk ? 1 : 0) // #2911: the gate is sim truth
    if (gs.dobk) { mix(gs.dobk.x); mix(gs.dobk.hp); mix(gs.dobk.mouth.length); mix(gs.dobk.walkT); if (gs.dobk.beyond) mix(gs.dobk.beats); mix(gs.dobk.whip ? gs.dobk.whip.length : 0); mix(gs.dobk.whipT ?? 0) } // #9199: the rotation's turn rides the hash; #10195: so does the tail's clock (the mass beyond has no tail — ?? 0 keeps its hash whole)
    mix(gs.cyst ? 1 : 0) // #11116: the cave wall is sim truth
    if (gs.cyst) {
        const cy = gs.cyst
        mix(cy.hp); mix(cy.t); mix(cy.lidT)
        mix(['closed', 'opening', 'open', 'closing'].indexOf(cy.lid)) // the phase itself rides the hash — lengths collide
        mix(['hide', 'emerge', 'circle', 'return'].indexOf(cy.snake.state))
        mix(cy.snake.pathT); mix(cy.snake.shotT)
        mix(cy.sortie); mix(cy.dyingT)
    }
    mix(gs.warship ? 1 : 0) // #11116: the loop's gate is sim truth
    if (gs.warship) {
        const wsv = gs.warship
        mix(wsv.hp); mix(wsv.t); mix(wsv.spoutT)
        mix(['shut', 'heating', 'open'].indexOf(wsv.spout)) // the phase itself rides the hash — lengths collide
        for (let i = 0; i < 2; i++) mix(wsv.engines[i]) // the flame curtains ride the hash — their windows are the shield's truth
        for (let i = 0; i < 4; i++) mix(wsv.turrets[i])
        mix(wsv.dyingT)
    }
    mix(gs.compiler ? 1 : 0) // #11116: the road's escalator is sim truth
    if (gs.compiler) {
        const cp = gs.compiler
        mix(cp.t); mix(cp.top.hp); mix(cp.top.lidT)
        mix(['closed', 'opening', 'open', 'closing'].indexOf(cp.top.lid)) // the phase itself rides the hash — lengths collide
        mix(cp.mid.hp); mix(cp.mid.ventT)
        mix(['closed', 'opening', 'open', 'closing'].indexOf(cp.mid.vent))
        for (let i = 0; i < 2; i++) mix(cp.mid.turrets[i])
        mix(cp.bottom.hp)
        for (let i = 0; i < 2; i++) mix(cp.bottom.turrets[i])
        mix(cp.coreAt); mix(cp.coreHp) // the last weak point's own clock rides the hash
        mix(cp.dyingT)
    }
    mix(gs.bellmite ? 1 : 0) // #11116 stage 4: the heart's guard is sim truth
    if (gs.bellmite) {
        const bmv = gs.bellmite
        mix(bmv.t); mix(bmv.roam) // the roam's clock IS the position's truth (bellmitePos derives from it)
        mix(bmv.hp); mix(bmv.phaseT)
        mix(['drift', 'coil', 'burst'].indexOf(bmv.phase)) // the phase itself rides the hash — lengths collide
        mix(bmv.raged); mix(bmv.dyingT)
    }
    mix(gs.dops ? 1 : 0) // #11116 stage 5: the loop's leg-1 gate is sim truth
    if (gs.dops) {
        const dpv = gs.dops
        mix(dpv.t); mix(dpv.killed) // the cabinet's clock and the purse's count
        for (const c of dpv.cubes) {
            mix(c.x); mix(c.y) // the hunt integrates position — it rides the hash whole
            mix(c.hp)
            mix(['wait', 'drop', 'dance', 'turn', 'hunt'].indexOf(c.phase)) // the beat itself rides the hash
            mix(c.dance); mix(c.phaseT)
        }
        mix(dpv.dyingT)
    }
    mix(gs.bronco ? 1 : 0) // #11116 stage 6: the road's clear is sim truth
    if (gs.bronco) {
        const bnv = gs.bronco
        mix(bnv.t); mix(bnv.elapsed) // the roster's clock and the speed-up's counter
        mix(bnv.hp); mix(bnv.phaseT)
        mix(['hide', 'flare', 'open'].indexOf(bnv.phase)) // the shutter's beat rides the hash
        mix(bnv.trashN); mix(bnv.boxN) // the spawn counters — every column derives from them
        for (const tr of bnv.trash) mix(tr.y) // the fall integrates position — it rides the hash whole
        for (const bx of bnv.boxes) mix(bx.y)
        mix(bnv.dyingT)
    }
    const wg = gs.wing // S4 seat two (null => solo: one mix, old-era shape)
    mix(wg ? 1 : 0)
    if (wg) {
        mix(wg.x); mix(wg.y); mix(wg.lives); mix(wg.dead ? 1 : 0); mix(wg.out ? 1 : 0); mix(wg.human ? 1 : 0)
        mix({ vulcan: 0, laser: 1, wave: 2, double: 3 }[wg.weapon] ?? 4); mix(wg.inv)
        mix(wg.spd || 0) // #2915 per-hull speed rides the hash too
        mix(wg.missiles ? 1 : 0) // #8957 per-hull M pod as well
        mix(wg.opts ? wg.opts.length : 0) // #2919 per-hull options as well
        if (wg.opts) for (const o of wg.opts) { mix(o.px); mix(o.py); mix(o.docked ? 1 : 0); mix(o.fly ? 1 : 0) } // #2925 thrown state rides the hash, both hulls
        mix(wg.bits.length)
        for (const bt of wg.bits) { mix(bt.px ?? 0); mix(bt.py ?? 0) }
        mix(wg.pod ? 1 : 0)
        if (wg.pod) { mix(wg.pod.x); mix(wg.pod.y); mix(wg.pod.state.length); mix(wg.pod.mount === 'tail' ? 1 : 0) } // #8148 the worn end is sim truth here too
    }
    return h >>> 0
}
