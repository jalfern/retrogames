// sim.js — the whole world, play tick and WATCH driver of DONKEY KONG
// (#1637 batch 27).
//
// Pre-lift the whole game lived inside index.jsx's useEffect: the level, the
// physics, the barrels, the dice and the attract AI were all closure locals,
// so nothing could be proven without a browser. This module lifts the rule set
// verbatim (b24/b25/b26 template): makeRun(seed) is the entire world,
// tickDonkeyKong(gs, input) is what update() used to be, and kongcheck proves
// the SHIPPED physics in plain Node — ladders, barrel rolls and ladder dives,
// crush deaths, jump-over points, the top-platform win, the terminal.
// index.jsx keeps only shell: canvas, sound, chrome.
//
// The dice (barrel spacing, the arcade's random ladder dive) ride one
// mulberry32 stream INSIDE gs (#1473 seed-param, b16 law), identical steps to
// seedRng(seed), so ?seed=N replays the exact barrel pattern and a rollout can
// fork the dice by cloning the state.

export const GW = 224
export const GH = 256

export const GRAVITY = 0.25
export const JUMP_FORCE = -4.5
export const SPEED = 1.5
export const LADDER_SPEED = 1.2
export const BARREL_SPEED = 1.2
export const START_LIVES = 3
export const BONUS_LIFE_SCORE = 7000 // #9384 — the cabinet's one sourced scoring fact: a bonus life at 7,000
// #3786 — the score bonus timer (Wikipedia, Donkey Kong §Gameplay: points for
// "completing each stage according to a steadily decreasing bonus counter";
// "a life is lost when ... the bonus counter reaches zero"). The arcade fuse:
// 5000 at the stage's start, stepping down in hundreds. Ours steps in real
// seconds — one hundred per second, a 50-second run at first light. The old
// flat WIN_SCORE is gone: saving her banks what the counter still holds.
export const BONUS_START = 5000
export const BONUS_DROP = 100
export const BONUS_TICK = 60
export const CAPTURE_TICKS = 90 // the grab animation before the life is spent
// #9519 — the GAME OVER card is not a dead end: after this many over-ticks
// (4 s at 60 fps) the cabinet loops itself back to the attract demo, so the
// card's blinking PRESS cue is always true — any key takes the fresh run.
export const OVER_RETURN_TICKS = 240
// #3761 — obstacle-bonus popups (#50/+100, see §obstacle-bonus). Render-only
// law: the popups ride the books, they never drive them.
export const POPUP_LIFE = 48
export const BARREL_DIVE_CHANCE = 0.35 // the original's random ladder take

// #3641 — the barrel-voice law. The arcade voiced every barrel↔ladder event;
// these are pure descriptors (no audio here, no gameplay): a tick when a
// barrel boards a span (brighter mid-air), click ticks while it rides that
// climb toward the foot, and a lighter clatter when a dangling foot lets go
// into the gap. The sim stamps them on ev.barrelVoices; the shell plays them.
// Nothing here touches gs or the dice stream — seeded floors stay byte-identical.
export const BARREL_CLICK_EVERY = 4 // click every N ticks while riding a ladder
export const BARREL_CLICK_RANGE = 60 // px from the foot where the click starts climbing

// #3651 — the corner-police law, visual-only: physics never reads any of this,
// nothing writes into gs and no dice are consumed, so seeded floors stay
// byte-identical (kongcheck §corner polish pins the law + the shell wiring).
// BRACE: the brace that hangs the barrel-only outside ladder (R2) off girder
// 1's corner was a 1.5px wire pair — on a phone it read as nothing and the
// ladder seemed glued to air. Arcade girders are bolted steel (the rivets and
// brick joints already tell that story in our frame), so the brace now carries
// the same idiom: rails as thick as the ladder's own, a bolted gusset plate at
// the girder anchor and a foot pad where the rails meet the ladder head.
export const BRACE_WIDTH = 2 // was 1.5 — reads at phone scale
export const BRACE_PLATE = { w: 7, h: 4 } // gusset under the girder at the anchor
export const BRACE_PAD = { w: 5, h: 2 } // pad at the ladder head
// RIDE: a descending barrel keeps its plain roll sprite today — the descent
// reads as a slide. Grip marks swap sides on the SAME 4-tick cadence as the
// descent clicks (BARREL_CLICK_EVERY), so the seen motion and the heard
// clatter are one grammar, and the body sways ±0.5px across the rungs.
export function barrelRideFrame(tickN) {
    const phase = Math.floor(tickN / BARREL_CLICK_EVERY) % 2
    return { grip: phase === 0 ? -1 : 1, wobble: phase === 0 ? -0.5 : 0.5 }
}

export function barrelBoardVoice(midAir) {
    return { kind: 'board', freq: midAir ? 740 : 560, dur: 0.035, wave: 'square', vol: 0.16 }
}
export function barrelDangleVoice() {
    return { kind: 'dangle', freq: 300, to: 110, dur: 0.12, wave: 'sawtooth', noise: 0.10, vol: 0.13 }
}
export function barrelRollClick(gs, b) {
    if (!b.onLadder || gs.tickN % BARREL_CLICK_EVERY !== 0) return null
    const near = Math.max(0, BARREL_CLICK_RANGE - Math.max(0, (b.ladderBot || 0) - b.y))
    return { kind: 'roll', freq: 220 + Math.round(near * 2), dur: 0.02, wave: 'square', vol: 0.09 }
}
export const HAMMER_SWINGS = 5    // hits per mallet before it shatters (arcade lore)
export const HAMMER_SWING_TICKS = 12 // one swing animation (the hit window)

// #3796 — THE FIRE OIL. Wikipedia, Donkey Kong §Gameplay: stage one is barrels
// AND oil drums, "a life is lost when Mario touches Donkey Kong or any enemy
// object", and "fireballs speed up" as the levels escalate. The drum's flame
// becomes an emitter: a fireball lights at the drum, walks the tower UP the
// sound ladders and kills on contact through the existing freeze/terminal laws.
// Every fireball movement is dice-free — fixed spawn clock, fixed columns, fixed
// climb — so the seeded barrel floors stay byte-identical (§patrol law in
// kongcheck). What the ROM actually does (patrol patterns, homing, hop arcs)
// is unverifiable in-repo, so the patrol SHAPE stays house law and an honest
// gap; the kill, the hammer-smash (§Gameplay: "destroying objects with a
// hammer power-up") and the lap speed-up are the sourced laws.
export const FIRE_SPAWN_FIRST = 420 // first flame ~7 s into a live board
export const FIRE_SPAWN_EVERY = 1200 // one new flame every 20 s while the board runs
export const FIRE_MAX = 2 // the arcade's pair
export const FIRE_SPEED = 0.9 // slower than a barrel — a runner outwalks the flame
export const FIRE_LAP_SPEEDUP = 0.1 // "fireballs speed up" — +0.1 per banked lap
export const FIRE_SPEED_MAX = 1.3
export const FIRE_ESCALATE_MIN = 1 // the arcade's escalation starts after a full lap

// #3796 — the capture grab becomes a scripted scene (issue item 2): the ape's
// arm REACHes, the grab drags her along a path that rides ABOVE the ladder
// tops (the old straight slide crossed the x=100 rung column mid-flight), then
// he carries her down at the girders' left end. A heart pops at the grab and
// shatters (§Plot: "a heart appears ... Donkey Kong grabs her ... the heart
// breaks"). Pure function of captureTimer — no state, no dice — so the shell
// draws it and kongcheck pins the same timeline.
export const CAPTURE_REACH_END = 30 // arm out, she is still on her perch
export const CAPTURE_GRAB_END = 60 // dragged along the girder, off the rungs
export function captureScene(captureTimer) {
    if (captureTimer <= 0 || captureTimer > CAPTURE_TICKS) return null
    const t = CAPTURE_TICKS - captureTimer // ticks elapsed in the grab
    let phase, px, py, arm
    if (t < CAPTURE_REACH_END) {
        phase = 'reach'; arm = (t + 1) / CAPTURE_REACH_END
        px = 108; py = 28
    } else if (t < CAPTURE_GRAB_END) {
        phase = 'grab'; arm = 1
        const u = (t - CAPTURE_REACH_END) / (CAPTURE_GRAB_END - CAPTURE_REACH_END)
        px = 108 + (76 - 108) * u; py = 28
    } else {
        phase = 'carry'; arm = 1
        const u = (t - CAPTURE_GRAB_END) / (CAPTURE_TICKS - CAPTURE_GRAB_END)
        px = 76; py = 28 + (56 - 28) * u
    }
    const heart = t < CAPTURE_REACH_END ? null : (t < CAPTURE_GRAB_END ? 'pop' : 'break')
    const heartU = t < CAPTURE_GRAB_END ? 0 : (t - CAPTURE_GRAB_END) / (CAPTURE_TICKS - CAPTURE_GRAB_END)
    return { phase, px, py, arm, heart, heartU }
}

export const DK_PLAT = 5   // the girder the ape stands on
export const TOP_PLAT = 6   // the girder she stands on

// #3598 — the rivet finale. Four rivets ride her girder at its joints; walk
// onto one and the pull takes PULL_TICKS (the arcade's crouch-and-yank beat).
// The last rivet out starts the collapse: both top girders lose their grip,
// DK topples off the tower, and COLLAPSE_TICKS later the lap banks.
export const RIVET_SCORE = 100
export const PULL_TICKS = 30
export const COLLAPSE_TICKS = 150
export const RIVET_X = [76, 88, 136, 148] // on girder 6 (x 72..152), clear of both ladder mouths
export const DK_FALL_STOP = 160           // px the ape drops from his perch onto the barrels

// One mulberry32 state carried INSIDE gs — identical steps to seedRng(seed).
export function rnd(gs) {
    gs.rngState = (gs.rngState + 0x6D2B79F5) | 0
    let t = Math.imul(gs.rngState ^ (gs.rngState >>> 15), 1 | gs.rngState)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export const getPlatformY = (plat, px) => plat.y + plat.slope * (px - plat.x)

// Find what platform an entity is standing on (verbatim from the shell).
export function findPlatform(platforms, ex, ey, eh) {
    const footY = ey + eh
    for (const p of platforms) {
        if (ex >= p.x - 2 && ex <= p.x + p.w + 2) {
            const surfaceY = getPlatformY(p, ex)
            if (footY >= surfaceY - 2 && footY <= surfaceY + 6) {
                return p
            }
        }
    }
    return null
}

// Which of the seven girders supports the feet (index, or null mid-air).
export function platformIndex(gs, ex, ey, eh) {
    const footY = ey + eh
    for (let i = 0; i < gs.platforms.length; i++) {
        const p = gs.platforms[i]
        if (ex >= p.x - 2 && ex <= p.x + p.w + 2) {
            const surfaceY = getPlatformY(p, ex)
            if (footY >= surfaceY - 2 && footY <= surfaceY + 6) return i
        }
    }
    return null
}

// Level data — sloped girders like the original. Each platform:
// { x, y, w, slope } (slope = py change per px, positive = slopes right-down);
// ladders: { x, yTop, yBot, broken, breakY }. Since #3618 a broken ladder is
// a HALF-ladder: rungs survive from its base up to breakY, the span above is
// gone. breakY on a sound ladder equals yTop (whole ladder — the climb rule is
// uniform). The fracs ride level order, deterministic, dice untouched.
export const BREAK_FRACS = [0.5, 0.35, 0.45, 0.3] // per broken ladder, level order

export function buildLevel() {
    const platforms = []
    const ladders = []

    const SL = 0.035 // slope magnitude

    // Bottom girder (flat) — ground floor, player starts here
    platforms.push({ x: 0, y: 232, w: GW, slope: 0 })
    // 2nd girder — barrels roll right (slopes down-right), gap on right.
    // #3657 item 2 — left-corner parity: the arcade's corner fallers land on
    // the girder below (its end overlaps the join). Measured trace
    // (scripts/trace-left-corner.mjs): a barrel leaving girder 2's LEFT end
    // at cx≈14.4 drifts −1.2/tick through the slope-crowned ~31px drop and
    // meets girder 1's line at cx≈−3.2 — a 3.2px miss that used to carry the
    // barrel into the void (off the bottom of the world). Extending the catch
    // girder 4px past screen-left lands it on the clipped tip, and the slope
    // rolls it back into view. Right ends needed no change: their tips already
    // reach GW, and #3622's end-of-girder pair rides the right corner.
    platforms.push({ x: -4, y: 192, w: GW - 12, slope: SL })
    // 3rd girder — barrels roll left (slopes down-left), gap on left
    platforms.push({ x: 16, y: 160, w: GW - 16, slope: -SL })
    // 4th girder — rolls right, gap on right. #3657 item 2 — same join for
    // girder 4's left-end fallers (measured crossing cx≈−1.6, shorter drop,
    // shorter drift — 4px of tip catches those too).
    platforms.push({ x: -4, y: 128, w: GW - 12, slope: SL })
    // 5th girder — rolls left, gap on left
    platforms.push({ x: 16, y: 96, w: GW - 16, slope: -SL })
    // 6th girder (DK's platform) — barrels start here, rolls right
    platforms.push({ x: 0, y: 72, w: GW, slope: SL * 0.5 })
    // Top platform (Pauline)
    platforms.push({ x: 72, y: 48, w: 80, slope: 0 })

    const addLadder = (x, topPlatIdx, botPlatIdx, broken) => {
        const tp = platforms[topPlatIdx]
        const bp = platforms[botPlatIdx]
        const yTop = getPlatformY(tp, x) + 8  // below top platform surface
        const yBot = getPlatformY(bp, x)      // at bottom platform surface
        // #3618 half-rungs: the break line sits at BREAK_FRACS of the span,
        // counted in ladder-build order — no dice, byte-stable like the rest
        // of the level.
        const bk = ladders.filter(l => l.broken).length
        const breakY = broken ? yTop + (yBot - yTop) * BREAK_FRACS[bk] : yTop
        ladders.push({ x, yTop, yBot, broken, breakY })
    }

    // Floor 0 (ground) ↔ Floor 1
    addLadder(180, 1, 0, false)
    addLadder(120, 1, 0, true)
    // Floor 1 ↔ Floor 2
    addLadder(40, 2, 1, false)
    addLadder(110, 2, 1, true)
    // Floor 2 ↔ Floor 3
    addLadder(180, 3, 2, false)
    addLadder(140, 3, 2, true)
    // Floor 3 ↔ Floor 4
    addLadder(40, 4, 3, false)
    addLadder(90, 4, 3, true)
    // Floor 4 ↔ Floor 5 (DK's level)
    addLadder(180, 5, 4, false)
    // Floor 5 ↔ Top
    addLadder(100, 6, 5, false)
    addLadder(124, 6, 5, false)

    // #3622 — the arcade's end-of-girder pair, mounted at the RIGHT fall-gap
    // corner. Measured fall column (trace): barrels leaving girder 3's end at
    // cx≈210.5 drift +1.2/tick through the ~18px drop and reach girder 2 at
    // cx≈222-224 — the girder TIP (a first pick at x=218 sat left of the
    // landing spot and mounted nothing: zero rides). So the pair stands at
    // x=222, two px inside girder 2's end, where arcade ladders hooked a
    // girder's last metre. R1 (girder 2 → girder 1) has its foot DANGLING
    // into girder 1's end-gap (nothing under x=222 at the computed foot);
    // R2 (girder 1 → ground) is the catch below it. A barrel that misses the
    // x=180 dive rolls off the corner, lands on the tip and boards R1; a
    // barrel rolling off R1's dangling foot meets R2's span mid-air. P1
    // corner-miss fallers cross R2's span mid-air directly. takenBits in
    // updateBarrel keeps each retake once-per-barrel-per-ladder.
    addLadder(222, 2, 1, false)
    ladders[ladders.length - 1].dangles = true // foot hangs over girder 1's gap
    addLadder(222, 1, 0, false)
    // R2 is a barrel-only outside ladder: its mouth hangs past girder 1's end,
    // so the runner can meet it with falling barrels but never stands on it.
    // The attract demo and the runner's mount scan skip it; barrels don't.
    ladders[ladders.length - 1].barrelOnly = true
    // Purely visual: the brace that hangs R2 off girder 1's corner (drawn by
    // the shell; physics never reads it).
    ladders[ladders.length - 1].braceFrom = { x: 208, y: getPlatformY(platforms[1], 208) }

    // Hammers (#2018) — two mallets ride the girders like the arcade's pair.
    // Placed at the RIGHT-hand ends of the ground floor and DK's girder: the
    // WATCH route (ROUTE in watchStep) never walks its centre past x≈185, so
    // the seated driver never grabs one — the mallet is the human's
    // risk/reward, exactly like the original where picking one up mid-climb
    // strands you (no ladder, no jump while carried).
    const hammerAt = (platIdx, x) => {
        const p = platforms[platIdx]
        return { x, y: getPlatformY(p, x) - 8, plat: platIdx, taken: false }
    }
    const hammers = [hammerAt(0, 205), hammerAt(5, 205)]

    return { platforms, ladders, hammers }
}

// ---------------------------------------------------------------------------
// The world. makeRun(seed) is the whole game state: level, player, barrels and
// every die on the run's stream, so ?seed=N replays the exact barrel pattern.
// ---------------------------------------------------------------------------
export function makeRun(seed, opts = {}) {
    const { platforms, ladders, hammers } = buildLevel()
    return {
        seed: seed >>> 0,
        rngState: seed | 0,
        tickN: 0,
        score: 0,
        lives: START_LIVES,
        // #9676 — the cabinet's alternating mode (Jon's multiplayer law: the
        // CPU holds seat 2 by default, a human at the keyboard joins; the
        // books are the score table).
        twoP: opts.twoPlayer === true,
        turn: 1,
        book1: 0,
        book2: 0,
        p2cpu: true,
        bonusLife: false, // #9384 — the cabinet's 7,000 pays once per run; a fresh run clears it
        over: false,
        overTimer: 0, // #9519 — the GAME OVER card's countdown to the attract loop
        attract: !!opts.attract,
        watching: false, // #1637 b27 — the WATCH seat
        deathTimer: 0,
        winTimer: 0,
        barrelTimer: 180,
        // #3786 — the arcade fuse: the counter runs the whole lap, banks what
        // is left when she is saved, and at zero the ape takes her and the
        // runner pays a life.
        bonus: BONUS_START,
        bonusTick: 0,
        captured: false,
        captureTimer: 0,
        dkThrowing: false,
        dkThrowTimer: 0,
        // #3598 — the rivet finale state
        rivets: RIVET_X.map((x) => ({ x, pulled: false })),
        pullTimer: 0,   // ticks remaining in the current pull animation
        pullIdx: -1,    // rivet being pulled (index into rivets)
        rivetPhase: false, // she has been reached — the finale is armed
        collapse: 0,    // 0 = standing; 1..COLLAPSE_TICKS = the crash plays out
        dkFall: 0,      // px DK has fallen during the collapse
        hammer: 0, // swings left on the carried mallet (0 = empty-handed)
        swing: 0, // ticks remaining in the current swing animation
        swingSeq: 0, // total swings this life — %3 picks the angle, arcade order
        platforms,
        ladders,
        hammers,
        // #3796 — the fire oil: flames light at the drum and walk the tower up.
        fireballs: [],
        fireTimer: FIRE_SPAWN_FIRST,
        lap: 0, // banked laps — the arcade's "fireballs speed up" escalator
        player: {
            x: 24, y: 216, w: 11, h: 16,
            vx: 0, vy: 0,
            grounded: false, climbing: false,
            climbLadder: null, // #3618 the ladder being climbed (half-rung clamp)
            hanging: false,    // #3618 stopped at a broken ladder's break line
            dir: 1, frame: 0, walkFrame: 0, climbFrame: 0,
            jumpedBarrels: new Set(),
            passedBarrels: new Set(),   // #3754 walk-past-50 witness (mirrors jumped)
        },
        barrels: [],
        popups: [], // #3761 — transient +100/+50 bonus labels (FX, not books)
    }
}

function resetPlayer(gs) {
    const p = gs.player
    p.x = 24
    p.y = 216
    p.vx = 0
    p.vy = 0
    p.grounded = false
    p.climbing = false
    p.climbLadder = null // #3618
    p.hanging = false    // #3618
    p.dir = 1
    p.frame = 0
    p.jumpedBarrels = new Set()
    p.passedBarrels = new Set()   // #3754 — witnesses reset with the life
    gs.popups.length = 0          // #3761 — transient popups die with the life too
    gs.barrels = []
    gs.barrelTimer = 180
    gs.deathTimer = 0
    gs.winTimer = 0
    // #3786 — every attempt at the board carries a fresh fuse (the arcade's
    // counter restarts with the screen; whether a death respawn reloaded it is
    // unverifiable against ROMs in-repo, and our respawn already rebuilds the
    // screen, so the fuse rides the same law).
    gs.bonus = BONUS_START
    gs.bonusTick = 0
    gs.captured = false
    gs.captureTimer = 0
    // The screen resets like the arcade's: mallets back on their girders.
    gs.hammer = 0
    gs.swing = 0
    gs.swingSeq = 0
    gs.hammers.forEach(h => { h.taken = false })
    // #3796 — and the flames back off with the screen: the drum re-fills, the
    // clock re-lights. (lap survives: escalation counts banked laps, not boards.)
    gs.fireballs = []
    gs.fireTimer = FIRE_SPAWN_FIRST
    // #3598 — screen reset rebuilds the finale too: fresh rivets, girders
    // back level, the ape back on his perch (both respawn and lap ride this).
    gs.rivets.forEach(r => { r.pulled = false })
    gs.pullTimer = 0
    gs.pullIdx = -1
    gs.rivetPhase = false
    gs.collapse = 0
    gs.dkFall = 0
}

function killPlayer(gs, ev) {
    if (gs.deathTimer > 0) return
    gs.deathTimer = 90
    ev.died = true
}

// #9676 — the alternating cabinet's turn door. P1's terminal banks book1 and
// hands the climb to seat 2: fresh lives, fresh fuse, fresh finale, and the
// deck rewound to the run's seed — both players face the same barrel pattern
// (the fair cabinet; ?seed=N replays both turns byte-equal). P2's terminal
// banks book2; a solo terminal takes the over door untouched (#9519).
function endTurn(gs, ev) {
    if (gs.twoP && gs.turn === 1) {
        gs.book1 = gs.score
        gs.turn = 2
        gs.score = 0
        gs.lives = START_LIVES
        gs.bonusLife = false // the cabinet's 7,000 pays once per player
        gs.lap = 0           // escalation is per player — both face stage one fresh
        gs.rngState = gs.seed | 0 // the same deck for both seats
        gs.p2cpu = true      // Jon's law: the CPU holds seat 2 until a human joins
        resetPlayer(gs)
        ev.p2turn = true
        return
    }
    if (gs.twoP) gs.book2 = gs.score // P2's terminal banks the second book
    gs.over = true
    gs.overTimer = OVER_RETURN_TICKS // #9519 — the card's beat starts here
    ev.over = true
}

function spawnBarrel(gs, ev) {
    gs.dkThrowing = true
    gs.dkThrowTimer = 30
    ev.barrel = true
    // Spawn near DK, on the 6th platform
    const dkPlat = gs.platforms[DK_PLAT]
    const spawnX = 48
    const spawnY = dkPlat ? getPlatformY(dkPlat, spawnX) - 10 : 60
    gs.barrels.push({
        x: spawnX, y: spawnY,
        w: 10, h: 10,
        vx: BARREL_SPEED, vy: 0,
        rot: 0,
        onLadder: false,
        falling: false,
        takenBits: 0, // #3622 — one dive roll per barrel per ladder (bit = index)
        ladderIdx: -1, // #3657 — which span a rider occupies (span body law)
    })
}

// #3657 — span body law: two barrels may SHARE one ladder span (the arcade's
// double-board), but riders never pass through each other. A new boarder that
// arrives ABOVE the span's topmost rider joins it — settling onto that head
// when bodies would overlap, then riding at equal speed; one arriving
// at/below the top rider's top is REFUSED — the dice
// are already spent (same roll, same order — the stream never shifts) and the
// barrel keeps falling, which at the corner means the gap carries it toward the
// next ladder down. Returns the y to board at, or false to refuse.
export function spanBoardY(gs, b, li) {
    let top = null
    for (const o of gs.barrels) {
        if (o === b || !o.onLadder || o.ladderIdx !== li) continue
        if (top === null || o.y < top.y) top = o
    }
    if (!top) return b.y
    if (b.y >= top.y) return false
    return Math.min(b.y, top.y - b.h) // rest on the head when bodies would overlap
}

// #3796 — the flame lights at the drum (the barrel of oil the arcade's ape
// kicks). Fair spawn: the runner standing at the drum never catches fire —
// the light defers a second and tries again.
export function spawnFireball(gs) {
    const ground = gs.platforms[0]
    const surf = ground ? getPlatformY(ground, 12) : 232
    gs.fireballs.push({
        x: 10, y: surf - 9, w: 9, h: 9,
        vx: FIRE_SPEED, vy: 0, dir: 1,
        onLadder: false, falling: false,
        ladderIdx: -1,
    })
}

// The fireball law — a deterministic climb. It rolls the deck it stands on,
// takes EVERY sound ladder whose foot it passes, up (broken baits and the
// barrel-only outside rung stay refused: the flame respects the same geometry
// the route does), and steps off the tower's right ends to burn out below.
// No rnd() anywhere in here: the seeded barrel floors are untouched.
export function updateFireball(gs, f) {
    const sp = fireSpeed(gs)
    if (f.onLadder) {
        const l = gs.ladders[f.ladderIdx]
        f.y -= sp
        f.dir = 0
        if (f.y + f.h <= l.yTop) { // head clears the mouth: onto the girder above
            f.onLadder = false
            f.ladderIdx = -1
            const surf = l.yTop - 8
            f.y = surf - f.h
            f.vy = 0
            const cx = f.x + f.w / 2
            let dir = 1
            for (const p of gs.platforms) {
                if (cx >= p.x && cx <= p.x + p.w && Math.abs(getPlatformY(p, cx) - surf) < 2) {
                    dir = p.slope < 0 ? -1 : 1
                    break
                }
            }
            f.dir = dir
            f.vx = dir * sp
        }
        return
    }

    f.vy += GRAVITY
    f.y += f.vy
    f.x += f.vx
    if (f.vx > 0) f.dir = 1
    else if (f.vx < 0) f.dir = -1

    let landed = false
    for (const p of gs.platforms) {
        const cx = f.x + f.w / 2
        if (cx >= p.x && cx <= p.x + p.w) {
            const surfaceY = getPlatformY(p, cx)
            if (f.y + f.h >= surfaceY && f.y + f.h < surfaceY + 10 && f.vy >= 0) {
                f.y = surfaceY - f.h
                f.vy = 0
                f.falling = false
                landed = true
                const dir = p.slope < 0 ? -1 : p.slope > 0 ? 1 : (f.dir === -1 ? -1 : 1)
                f.dir = dir
                f.vx = dir * sp
                break
            }
        }
    }

    // Take the foot of every sound ladder rolled over — upward.
    if (landed) {
        for (let li = 0; li < gs.ladders.length; li++) {
            const l = gs.ladders[li]
            if (l.broken || l.barrelOnly) continue
            const cx = f.x + f.w / 2
            if (Math.abs(cx - l.x) < 2.5 && Math.abs((f.y + f.h) - l.yBot) < 6) {
                f.onLadder = true
                f.ladderIdx = li
                f.x = l.x - f.w / 2
                f.vx = 0
                f.vy = 0
                break
            }
        }
    }

    if (!f.onLadder) {
        const onPlat = findPlatform(gs.platforms, f.x + f.w / 2, f.y, f.h)
        if (!onPlat && f.vy >= 0) f.falling = true
    }
}

export function fireSpeed(gs) {
    const sp = FIRE_SPEED + (gs.lap >= FIRE_ESCALATE_MIN ? FIRE_LAP_SPEEDUP * gs.lap : 0)
    return Math.min(FIRE_SPEED_MAX, Math.round(sp * 100) / 100)
}

function updateBarrel(gs, b, ev) {
    if (b.onLadder) {
        // Rolling down a ladder
        b.y += 1.5
        b.rot += 0.1
        // #3641 — the arcade's climbing click trail; the descent is never silent.
        const rc = barrelRollClick(gs, b)
        if (rc) ev.barrelVoices.push(rc)

        // Check if reached bottom of ladder
        if (b.y + b.h >= (b.ladderBot || 999)) {
            b.onLadder = false
            b.falling = false
            // Find the platform at the bottom
            const onPlat = findPlatform(gs.platforms, b.x + b.w / 2, b.y, b.h)
            if (onPlat) {
                const surfaceY = getPlatformY(onPlat, b.x + b.w / 2)
                b.y = surfaceY - b.h
                b.vy = 0
                if (onPlat.slope < 0) b.vx = -BARREL_SPEED
                else if (onPlat.slope > 0) b.vx = BARREL_SPEED
                else b.vx = BARREL_SPEED
            } else {
                // #3622 — rolled off a DANGLING foot (the girder-end ladder's
                // foot hangs over the gap below): the barrel is airborne again,
                // and `falling` must say so or the mid-air take never arms.
                // #3641 — and the arcade clatters when that foot lets go.
                ev.barrelVoices.push(barrelDangleVoice())
                b.vy = 0
                b.vx = BARREL_SPEED
                b.falling = true
            }
        }
        return
    }

    // Apply gravity
    b.vy += GRAVITY
    b.y += b.vy
    b.x += b.vx
    b.rot += b.vx * 0.15

    // Platform collision
    let landed = false
    for (const p of gs.platforms) {
        const cx = b.x + b.w / 2
        if (cx >= p.x && cx <= p.x + p.w) {
            const surfaceY = getPlatformY(p, cx)
            if (b.y + b.h >= surfaceY && b.y + b.h < surfaceY + 10 && b.vy >= 0) {
                b.y = surfaceY - b.h
                b.vy = 0
                b.falling = false
                landed = true

                // Roll in direction of slope
                if (p.slope < 0) b.vx = -BARREL_SPEED
                else if (p.slope > 0) b.vx = BARREL_SPEED
                break
            }
        }
    }

    // Check if barrel should take a ladder down
    if (landed && !b.falling) {
        for (let li = 0; li < gs.ladders.length; li++) {
            const l = gs.ladders[li]
            if (l.broken) continue
            const cx = b.x + b.w / 2
            // Barrel feet should be near the top of this ladder
            if (Math.abs(cx - l.x) < 6 && Math.abs((b.y + b.h) - (l.yTop - 8)) < 6) {
                // Random chance to take ladder (like the original)
                if (rnd(gs) < BARREL_DIVE_CHANCE) {
                    const restY = spanBoardY(gs, b, li) // #3657 — occupied mouth: rest or refuse
                    if (restY === false) continue
                    ev.barrelVoices.push(barrelBoardVoice(false)) // #3641 the board tick
                    b.onLadder = true
                    b.x = l.x - b.w / 2
                    b.y = restY
                    b.vx = 0
                    b.vy = 0
                    b.ladderBot = l.yBot
                    b.ladderIdx = li
                    break
                }
            }
        }
    }

    // #3622 — mid-air ladder take: a falling barrel that meets a ladder's span
    // rolls down it, the arcade's barrels catching the end-of-girder ladders
    // at the fall-gap corners. ONE dive roll per barrel per ladder — takenBits
    // is spent even on a miss, so a barrel sinking through the span never
    // re-rolls per tick, and a barrel dropping off a dangling foot can retake
    // the NEXT ladder down but never the same one twice (the loop the issue
    // names). Dice stream shifts: every seed floor rebuilds with it.
    if (!landed && b.falling && b.vy > 0) {
        const cx = b.x + b.w / 2
        const fy = b.y + b.h
        for (let li = 0; li < gs.ladders.length; li++) {
            const l = gs.ladders[li]
            if (l.broken || (b.takenBits & (1 << li))) continue
            if (Math.abs(cx - l.x) < 5 && fy >= l.yTop - 8 && fy <= l.yBot) {
                b.takenBits |= (1 << li)
                if (rnd(gs) < BARREL_DIVE_CHANCE) {
                    const restY = spanBoardY(gs, b, li) // #3657 — crowded span: the gap keeps it
                    if (restY === false) continue
                    ev.barrelVoices.push(barrelBoardVoice(true)) // #3641 the mid-air take rings brighter
                    b.onLadder = true
                    b.falling = false
                    b.x = l.x - b.w / 2
                    b.y = restY
                    b.vx = 0
                    b.vy = 0
                    b.ladderBot = l.yBot
                    b.ladderIdx = li
                    break
                }
            }
        }
    }

    // Edge of platform — fall off. (The vy===0 test once made this unreachable:
    // gravity already has vy>0 on the tick support is lost, so a barrel leaving
    // a girder end ran with falling=false — no mid-air state existed at all,
    // which is why #3618 measured zero airborne crossings. Any unsupported,
    // non-rising barrel IS falling.)
    if (!b.onLadder) {
        const onPlat = findPlatform(gs.platforms, b.x + b.w / 2, b.y, b.h)
        if (!onPlat && b.vy >= 0) {
            b.falling = true
        }
    }
}

// The attract demo (pre-lift, verbatim): run toward the nearest climbable
// ladder base, climb, jump anything near on the same band.
function attractPlan(gs) {
    const p = gs.player
    let moveDir = 0
    let wantJump = false
    let wantClimbUp = false

    if (p.climbing) {
        wantClimbUp = true
    } else if (gs.rivetPhase && gs.collapse === 0 && platformIndex(gs, p.x + p.w / 2, p.y, p.h) === TOP_PLAT) {
        // #3598 — the demo finishes the job: at her girder, walk the rivets out.
        const r = gs.rivets.find(rr => !rr.pulled)
        if (r) {
            const cx = p.x + p.w / 2
            moveDir = Math.abs(cx - r.x) <= 5 ? 0 : (r.x > cx ? 1 : -1)
            return { moveDir, wantJump: false, wantClimbUp: false, wantClimbDown: false }
        }
    } else {
        let bestLadder = null
        let bestDist = Infinity
        for (const l of gs.ladders) {
            if (l.broken || l.barrelOnly) continue
            const footY = p.y + p.h
            if (Math.abs(l.yBot - footY) < 6) {
                const dist = Math.abs(p.x - l.x)
                if (dist < bestDist) { bestDist = dist; bestLadder = l }
            }
        }

        if (bestLadder && bestDist < 6) {
            wantClimbUp = true
        } else if (bestLadder) {
            moveDir = bestLadder.x > p.x ? 1 : -1
        } else {
            moveDir = p.dir
            if (p.x < 20) moveDir = 1
            if (p.x > GW - 20) moveDir = -1
        }

        for (const b of gs.barrels) {
            if (Math.abs(b.y - p.y) < 16 && Math.abs(b.x - p.x) < 30 && p.grounded) {
                wantJump = true
            }
        }
    }
    return { moveDir, wantJump, wantClimbUp, wantClimbDown: false }
}

// ---------------------------------------------------------------------------
// One full play tick, lifted verbatim from index.jsx update() (#1637 b27) so
// kongcheck proves the SHIPPED physics: gravity and girders, ladder mount and
// dismount with the foot-snap, the sloped barrel roll with its random dives,
// crush death, jump-over points, the top-platform win, lives and the terminal.
// Mutates gs; returns the events index.jsx turns into sound. `input`
// ({left,right,up,down,jump}) is the held-key view; while watching with no
// human input, watchStep drives instead.
// ---------------------------------------------------------------------------
export function tickDonkeyKong(gs, input = null) {
    const ev = { jump: false, jumpedBarrel: 0, passedBarrel: 0, died: false, respawn: false, captured: false, won: false, over: false, p2turn: false, attract: false, barrel: false, hammerUp: false, swing: false, hammered: 0, hammerDown: false, climbed: false, hang: false, noClimb: false, reached: false, pull: false, rivet: false, collapse: false, fire: 0, fireOut: false, extraLife: false, help: false, barrelVoices: [] }
    const p = gs.player
    gs.tickN++
    // #3761 — popups age at the top of the tick, so the tick that pays a
    // bonus still shows its popup at age 0. Render-only; the books are untouched.
    for (let i = gs.popups.length - 1; i >= 0; i--) {
        gs.popups[i].age++
        if (gs.popups[i].age >= POPUP_LIFE) gs.popups.splice(i, 1)
    }
    if (gs.swing > 0) gs.swing--
    // #9519 — the over card counts down its beat, then the cabinet loops to
    // attract. Past the beat the event is re-stamped EVERY tick (overTimer
    // rests at zero): a batched-tick rig can never swallow the one-shot, and
    // the shell swaps worlds on the first one it sees.
    if (gs.over) {
        ev.over = true
        if (gs.overTimer > 0) {
            gs.overTimer--
            if (gs.overTimer === 0) ev.attract = true
        } else {
            ev.attract = true
        }
        return ev
    }

    // Death animation
    if (gs.deathTimer > 0) {
        gs.deathTimer--
        if (gs.deathTimer <= 0) {
            gs.lives--
            if (gs.lives <= 0) {
                endTurn(gs, ev) // #9676 — solo takes the over door; 2P alternates
            } else {
                resetPlayer(gs)
                ev.respawn = true
            }
        }
        return ev
    }

    // #3786 — THE CAPTURE. The counter reached zero: while the board is live
    // the fuse has already set captured/captureTimer, and here the ape takes
    // her off the girder — a life spent, then resetPlayer rebuilds the screen
    // with a fresh fuse (or the run ends at the terminal, like any death).
    if (gs.captureTimer > 0) {
        gs.captureTimer--
        if (gs.captureTimer <= 0) {
            gs.lives--
            if (gs.lives <= 0) {
                endTurn(gs, ev) // #9676 — capture at 0 lives takes the same door
            } else {
                resetPlayer(gs)
                ev.respawn = true
            }
        }
        return ev
    }

    // Win animation
    if (gs.winTimer > 0) {
        gs.winTimer--
        if (gs.winTimer <= 0) {
            // #3786 — the arcade pays the counter, not a flat lap fee: saving
            // her banks whatever the fuse still holds (always >= 100 — zero is
            // the capture, never a payout). The banked amount pops at her perch
            // so a muted phone still sees the price of the rescue; the popup is
            // pushed AFTER resetPlayer (which wipes the FX buffer) so it rides
            // the transition onto the fresh board, arcade tally-screen style.
            const paid = gs.bonus
            gs.score += paid
            gs.lap++ // #3796 — "fireballs speed up" as the levels escalate: the
                     // banked lap rides the flames' clock (capped, see FIRE_*)
            resetPlayer(gs) // #3598 — rebuilds the board too: fresh rivets, level girders, ape back on his perch
            gs.popups.push({ x: 112, y: 34, text: `+${paid}`, age: 0 })
        }
        return ev
    }

    // #3598 — THE COLLAPSE. The girders have lost their grip: the ape drops
    // off the tower onto the barrel pile, and the runner is helpless on the
    // falling boards — gravity only, stepping down through the girders that
    // still hold. When the dust settles, the lap banks.
    if (gs.collapse > 0) {
        if (gs.collapse === 1) {
            ev.collapse = true
            gs.barrels = []           // the crash shakes the deck clean
            if (gs.fireballs.length) { gs.fireballs = []; ev.fireOut = true } // #3796 — and drowns the flames
            p.climbing = false        // no hanging on a ladder that just fell
            p.climbLadder = null      // #3618 half-rung state goes with it
            p.hanging = false
        }
        gs.collapse++
        gs.dkFall = Math.min(DK_FALL_STOP, gs.dkFall + 0.5 + gs.collapse * 0.05)
        if (!p.climbing) {
            p.vx = 0
            p.vy += GRAVITY
            p.y += p.vy
        }
        p.grounded = false
        if (p.vy >= 0) {
            for (let i = 0; i < gs.platforms.length; i++) {
                if (i === DK_PLAT || i === TOP_PLAT) continue // these two are down
                const pl = gs.platforms[i]
                const cx = p.x + p.w / 2
                if (cx >= pl.x && cx <= pl.x + pl.w) {
                    const surfaceY = getPlatformY(pl, cx)
                    if (p.y + p.h >= surfaceY && p.y + p.h < surfaceY + 8) {
                        p.y = surfaceY - p.h
                        p.vy = 0
                        p.grounded = true
                        break
                    }
                }
            }
        }
        if (gs.collapse >= COLLAPSE_TICKS) {
            gs.winTimer = 90
            ev.won = true
        }
        return ev
    }

    // #11776 — the HELP! call is heard, not just seen: drawPauline waves and
    // prints HELP! on a 60-tick window (tickN % 60 < 40) for the whole live run,
    // and the collapse and the capture scene return above — the call already
    // stops with them. The window's onset stamps ev.help and the shell voices it
    // with the intro's own two rising tones, so the live call and the movie's
    // call are one family. Pure tickN law — no new gs state, no stateHash or
    // cloneWorld ripple. The call is hers; the barrel grammar keeps the tower.
    if (gs.tickN % 60 === 0) ev.help = true

    // #3786 — THE FUSE. While the board is live the bonus counter steps down
    // every BONUS_TICK ticks; the death, win and collapse animations above
    // return early, so the clock freezes with them. At zero the law fires:
    // captured, the grab animates, a life pays at its end. The attract demo
    // owns the wheel but not the stake — the arcade's own demo never burned a
    // life on the counter, and ours must never strand the title screen on a
    // game-over fuse.
    if (!gs.attract) {
        gs.bonusTick++
        if (gs.bonusTick >= BONUS_TICK) {
            gs.bonusTick = 0
            gs.bonus -= BONUS_DROP
            if (gs.bonus <= 0) {
                gs.bonus = 0
                gs.captured = true
                gs.captureTimer = CAPTURE_TICKS
                ev.captured = true
                return ev
            }
        }
    }

    // DK throwing animation
    if (gs.dkThrowing) {
        gs.dkThrowTimer--
        if (gs.dkThrowTimer <= 0) gs.dkThrowing = false
    }

    // ---- CONTROLS ----
    let plan
    if (gs.attract) {
        plan = attractPlan(gs)
    } else {
        // #9676 — Jon's multiplayer law: the CPU holds seat 2 by default; the
        // proven route drives P2's turn until a human joins (the shell clears
        // p2cpu on the first climb key).
        const cpuSeat = gs.twoP && gs.turn === 2 && gs.p2cpu
        const act = input || (gs.watching ? watchStep(gs) : cpuSeat ? (watchStep(gs) || {}) : {})
        plan = {
            moveDir: (act.right ? 1 : 0) - (act.left ? 1 : 0),
            wantJump: !!act.jump && p.grounded && !p.climbing,
            wantClimbUp: !!act.up,
            wantClimbDown: !!act.down,
        }
    }
    let { moveDir, wantJump, wantClimbUp, wantClimbDown } = plan
    // #3598 — the pull freeze: hands are on the rivet. No walk, no jump,
    // no climb until the yank completes.
    if (gs.pullTimer > 0) {
        moveDir = 0
        wantJump = false
        wantClimbUp = false
        wantClimbDown = false
    }
    // #3147: the player asked to climb; the shell voices the deny when the run
    // cannot climb (no ladder in reach, or the mallet trade forces climbs off).
    const wantClimb = !!(wantClimbUp || wantClimbDown)

    // ---- HAMMER (#2018) ----
    // Walk over a mallet grounded, empty-handed, and you carry it (one at a
    // time). The arcade's trade while carried: Space SWINGS instead of jumping
    // (up / flat / down, the original's sequence), and the ladders are out —
    // the mallet is power and a trap at once. It shatters after HAMMER_SWINGS
    // hits, so a bad pickup costs swings, never the run.
    if (!gs.hammer) {
        for (const h of gs.hammers) {
            if (h.taken) continue
            if (p.grounded && !p.climbing &&
                Math.abs((p.x + p.w / 2) - h.x) < 9 && Math.abs((p.y + p.h) - (h.y + 8)) < 12) {
                h.taken = true
                gs.hammer = HAMMER_SWINGS
                gs.swingSeq = 0
                ev.hammerUp = true
                break
            }
        }
    }
    if (gs.hammer > 0) {
        if (wantClimb) ev.noClimb = true // the mallet trade: climbs are out
        wantClimbUp = false
        wantClimbDown = false
        if (wantJump && p.grounded) {
            gs.hammer--
            gs.swing = HAMMER_SWING_TICKS
            gs.swingSeq++
            ev.swing = true
            if (gs.hammer <= 0) {
                gs.hammer = 0
                gs.swing = 0
                ev.hammerDown = true
            }
        }
        wantJump = false // no jumping the tower with a mallet in hand
    }

    // ---- LADDER LOGIC (#3618 — broken ladders are half-ladders) ----
    // A broken ladder keeps the rungs from its base up to breakY: a runner who
    // reaches it with direct hands climbs to the break line and HANGS there —
    // never past it, and down only as far as he came. The attract demo and the
    // WATCH seat never trust a broken rung: only input tagged `human` (the
    // shell's key path) may mount one — rollout candidates and greedy arrive
    // untagged, so every seeded seat rollout rides byte-identical dice through
    // the same refusals it always had. If the seat takes the wheel while a
    // runner hangs on a broken ladder, doctrine says step off: he drops to the
    // girder below, never clings to rungs the route cannot prove.
    const human = !!(input && input.human)
    const nearLadder = gs.ladders.find(l => {
        if (l.barrelOnly) return false // #3622 — the outside rung is the barrels'
        const cx = p.x + p.w / 2
        if (Math.abs(cx - l.x) >= 8) return false
        return l.broken
            ? p.y + p.h >= l.breakY - 0.5 && p.y + p.h <= l.yBot + 4
            : p.y + p.h > l.yTop && p.y + p.h <= l.yBot + 4
    })
    const holdable = !!nearLadder &&
        (!nearLadder.broken || (human && wantClimbUp))

    if (!p.climbing && wantClimb && !holdable) ev.noClimb = true

    if (p.climbing && p.climbLadder && p.climbLadder.broken && !human) {
        p.climbing = false
        p.climbLadder = null
        p.hanging = false
        p.vy = 0
    }

    if (p.climbing) {
        if (wantClimbUp) {
            p.y -= LADDER_SPEED
            p.climbFrame++
        } else if (wantClimbDown) {
            p.y += LADDER_SPEED
            p.climbFrame++
        }
        p.vx = 0
        p.vy = 0

        // #3618 half-rungs: the last rung is the break line. Hold, don't pass.
        const cl = p.climbLadder
        if (cl && cl.broken && p.y + p.h < cl.breakY) {
            p.y = cl.breakY - p.h
            if (!p.hanging) ev.hang = true
            p.hanging = true
        } else if (p.hanging) {
            p.hanging = false
        }

        // Check if reached top or bottom of ladder
        if (!nearLadder) {
            p.climbing = false
            p.climbLadder = null
            p.hanging = false
            // Snap to nearest platform
            const plat = findPlatform(gs.platforms, p.x + p.w / 2, p.y, p.h)
            if (plat) {
                p.y = getPlatformY(plat, p.x + p.w / 2) - p.h
                p.grounded = true
            }
        }
    } else {
        // Try to mount ladder
        if (nearLadder && (wantClimbUp || wantClimbDown) && holdable) {
            p.x = nearLadder.x - p.w / 2
            p.climbing = true
            p.climbLadder = nearLadder
            p.vy = 0
            p.vx = 0
            ev.climbed = true
        }

        if (!p.climbing) {
            p.vx = moveDir * SPEED
            if (moveDir !== 0) p.dir = moveDir

            if (wantJump && p.grounded) {
                p.vy = JUMP_FORCE
                p.grounded = false
                ev.jump = true
            }
        }
    }

    // ---- PHYSICS ----
    if (!p.climbing) {
        p.vy += GRAVITY
        p.y += p.vy
        p.x += p.vx
    }

    // Walking animation
    if (Math.abs(p.vx) > 0.1 && p.grounded) p.walkFrame++
    p.frame++

    // Platform collision
    p.grounded = false
    if (!p.climbing && p.vy >= 0) {
        for (const pl of gs.platforms) {
            const cx = p.x + p.w / 2
            if (cx >= pl.x && cx <= pl.x + pl.w) {
                const surfaceY = getPlatformY(pl, cx)
                if (p.y + p.h >= surfaceY && p.y + p.h < surfaceY + 8) {
                    p.y = surfaceY - p.h
                    p.vy = 0
                    p.grounded = true
                    break
                }
            }
        }
    }

    // Wall constraints
    if (p.x < 0) p.x = 0
    if (p.x > GW - p.w) p.x = GW - p.w

    // Fall death
    if (p.y > GH + 10) killPlayer(gs, ev)

    // ---- RIVET PULLS (#3598) ----
    // Walk onto a rivet on her girder grounded: hands close, PULL_TICKS of
    // yank, then the rivet comes out for our 100 (house price — #3761 could
    // not verify the arcade's number from reachable sources) and the hole stays
    // dark in the girder. Four holes — the last one out starts the collapse.
    if (gs.rivetPhase) {
        if (gs.pullTimer > 0) {
            gs.pullTimer--
            if (gs.pullTimer <= 0) {
                const r = gs.rivets[gs.pullIdx]
                if (r && !r.pulled) {
                    r.pulled = true
                    gs.score += RIVET_SCORE
                    ev.rivet = true
                }
                gs.pullIdx = -1
                if (gs.rivets.every(rr => rr.pulled)) gs.collapse = 1
            }
        } else if (p.grounded && !p.climbing) {
            const cx = p.x + p.w / 2
            const ri = gs.rivets.findIndex(r => !r.pulled && Math.abs(cx - r.x) <= 5 && p.y + p.h >= 44 && p.y + p.h <= 58)
            if (ri >= 0) {
                gs.pullIdx = ri
                gs.pullTimer = PULL_TICKS
                ev.pull = true
            }
        }
    }

    // ---- BARRELS ----
    // #3598 — the ape has stopped throwing once you've reached her: the finale
    // is his last stand, not a crossfire.
    if (!gs.rivetPhase) {
        gs.barrelTimer--
        if (gs.barrelTimer <= 0) {
            spawnBarrel(gs, ev)
            gs.barrelTimer = 150 + Math.floor(rnd(gs) * 100)
        }
    }

    // #3796 — THE FIRE CLOCK. The flame lights at the drum while the board
    // runs, and stops with the finale (the ape's last stand is not a
    // crossfire). The title demo never spawns an enemy that could gamble a
    // life (#3786's law, same as the fuse). A runner standing at the drum
    // defers the light one second rather than catching fire for free.
    if (!gs.rivetPhase && !gs.attract) {
        gs.fireTimer--
        if (gs.fireTimer <= 0) {
            if (Math.abs((p.x + p.w / 2) - 12) >= 34 && gs.fireballs.length < FIRE_MAX) {
                spawnFireball(gs)
                ev.fire++
                gs.fireTimer = FIRE_SPAWN_EVERY
            } else {
                gs.fireTimer = 60
            }
        }
    }

    for (let i = gs.barrels.length - 1; i >= 0; i--) {
        const b = gs.barrels[i]
        updateBarrel(gs, b, ev)

        // Remove if off screen
        if (b.y > GH + 20) {
            gs.barrels.splice(i, 1)
            continue
        }

        // Mallet smash (#2018): a live swing deletes barrels in its arc ahead
        // of the runner — up / flat / down by swing phase, the original's
        // order. The kill box below stays exactly as pinned: the hammer only
        // extends what you can reach, it never makes contact safe.
        if (gs.swing > 0 && gs.deathTimer <= 0 && gs.winTimer <= 0 && !p.climbing) {
            const dx = (b.x + b.w / 2 - (p.x + p.w / 2)) * p.dir
            const dy = b.y + b.h / 2 - (p.y + p.h / 2)
            const phase = (gs.swingSeq - 1) % 3
            const inLane = dx > 0 && dx < 17
            const inBand = phase === 0 ? dy >= -16 && dy <= -2
                : phase === 1 ? dy > -8 && dy <= 8
                    : dy >= 2 && dy <= 16
            if (inLane && inBand) {
                gs.barrels.splice(i, 1)
                gs.score += 100
                ev.hammered++
                continue
            }
        }

        // Collision with player
        if (gs.deathTimer <= 0 && gs.winTimer <= 0) {
            const dx = (p.x + p.w / 2) - (b.x + b.w / 2)
            const dy = (p.y + p.h / 2) - (b.y + b.h / 2)
            if (Math.abs(dx) < 8 && Math.abs(dy) < 10) {
                killPlayer(gs, ev)
            }

            // Score for jumping over barrels
            if (p.vy < 0 || !p.grounded) {
                if (Math.abs(dx) < 16 && dy < 0 && dy > -24 && !p.jumpedBarrels.has(b)) {
                    p.jumpedBarrels.add(b)
                    gs.score += 100
                    ev.jumpedBarrel++
                    gs.popups.push({ x: b.x + b.w / 2, y: b.y, text: '+100', age: 0 }) // #3761
                }
            }
            // #3754 — our obstacle bonus pays BOTH halves: jump-over 100 and
            // WALK-PAST 50. #3761 honesty note: the arcade's exact prices could
            // NOT be verified from sources this lane reaches (Wikipedia lists
            // the scoring CATEGORIES, not values; fandom/manual unreachable),
            // so these are OUR scoreboard law, pinned by kongcheck — never
            // sold as "the arcade's".
            // A barrel crossing Mario's column BELOW his feet while grounded
            // and alive pays +50, once per barrel. Canvas y grows downward, so
            // "below" is negative dy: the band −48..−10 sits clear of the
            // |dy|<10 kill box and spans the real geometry — girder spacings
            // put a lower-track barrel at dy≈−35 (32 px rows, −43 under the
            // 40 px floor gap), a top-pair row at ≈−27 — and it starts below
            // the jump law's −24..0 window only because grounded excludes
            // airborne anyway; a grounded barrel at −24..−10 is mid-fall past
            // the feet, which our law counts as walked past too. Jumped
            // barrels never double-dip; the dead pay nothing.
            else if (p.grounded && !p.climbing && gs.deathTimer <= 0) {
                if (Math.abs(dx) < 16 && dy <= -10 && dy > -48 && !p.passedBarrels.has(b) && !p.jumpedBarrels.has(b)) {
                    p.passedBarrels.add(b)
                    gs.score += 50
                    ev.passedBarrel++
                    gs.popups.push({ x: b.x + b.w / 2, y: b.y, text: '+50', age: 0 }) // #3761
                }
            }
        }
    }

    // ---- FIREBALLS (#3796) ----
    // Same freeze/terminal laws the barrels live under: the death, win,
    // capture and collapse branches returned before this loop, so a flame
    // never kills twice and never kills mid-animation. Contact is death
    // ("any enemy object"); the hammer smashes it for our house 100
    // (§Gameplay destroying-objects); jumping or walking past pays the same
    // house obstacle bonus as a barrel — witness sets key on object identity,
    // so barrels and flames never double-dip each other's marks.
    for (let i = gs.fireballs.length - 1; i >= 0; i--) {
        const f = gs.fireballs[i]
        updateFireball(gs, f)

        if (f.y > GH + 20) {
            gs.fireballs.splice(i, 1)
            continue
        }

        if (gs.swing > 0 && gs.deathTimer <= 0 && gs.winTimer <= 0 && !p.climbing) {
            const dx = (f.x + f.w / 2 - (p.x + p.w / 2)) * p.dir
            const dy = f.y + f.h / 2 - (p.y + p.h / 2)
            const phase = (gs.swingSeq - 1) % 3
            const inLane = dx > 0 && dx < 17
            const inBand = phase === 0 ? dy >= -16 && dy <= -2
                : phase === 1 ? dy > -8 && dy <= 8
                    : dy >= 2 && dy <= 16
            if (inLane && inBand) {
                gs.fireballs.splice(i, 1)
                gs.score += 100
                ev.hammered++
                continue
            }
        }

        if (gs.deathTimer <= 0 && gs.winTimer <= 0) {
            const dx = (p.x + p.w / 2) - (f.x + f.w / 2)
            const dy = (p.y + p.h / 2) - (f.y + f.h / 2)
            if (Math.abs(dx) < 8 && Math.abs(dy) < 10) {
                killPlayer(gs, ev)
            }

            if (p.vy < 0 || !p.grounded) {
                if (Math.abs(dx) < 16 && dy < 0 && dy > -24 && !p.jumpedBarrels.has(f)) {
                    p.jumpedBarrels.add(f)
                    gs.score += 100
                    ev.jumpedBarrel++
                    gs.popups.push({ x: f.x + f.w / 2, y: f.y, text: '+100', age: 0 })
                }
            }
            else if (p.grounded && !p.climbing && gs.deathTimer <= 0) {
                if (Math.abs(dx) < 16 && dy <= -10 && dy > -48 && !p.passedBarrels.has(f) && !p.jumpedBarrels.has(f)) {
                    p.passedBarrels.add(f)
                    gs.score += 50
                    ev.passedBarrel++
                    gs.popups.push({ x: f.x + f.w / 2, y: f.y, text: '+50', age: 0 })
                }
            }
        }
    }

    // ---- WIN CONDITION → THE RIVET FINALE (#3598) ----
    // Reaching her girder no longer rings the lap — the arrival ARMS the
    // finale. Pull the rivets out from under the tower and the crash banks it.
    if (p.y + p.h < 56 && p.x > 72 && p.x < 152 && !gs.rivetPhase) {
        gs.rivetPhase = true
        ev.reached = true
        // #3796 — the finale is the ape's last stand, not a crossfire: the
        // flames back off the tower the moment he is reached (spawn already
        // stopped; these are the ones already climbing).
        if (gs.fireballs.length) { gs.fireballs = []; ev.fireOut = true }
    }

    // ---- BONUS LIFE (#9384 scout round — the cabinet's 7,000) ----
    // Wikipedia carries exactly one scoring fact for the 1981 cabinet: a bonus
    // life at 7,000 points. Once per run, score-driven and dice-free, so every
    // seeded barrel floor stays byte-identical; the flag rides cloneWorld and
    // the state hash like every other book, and a board rebuild (the lap) keeps
    // it because the score lives.
    if (!gs.bonusLife && gs.score >= BONUS_LIFE_SCORE) {
        gs.bonusLife = true
        gs.lives += 1
        gs.popups.push({ x: p.x + p.w / 2, y: p.y - 8, text: '1UP', age: 0 })
        ev.extraLife = true
    }
    return ev
}

// ---------------------------------------------------------------------------
// WATCH driver (#1637 batch 27). Reactive against live state every tick (Rogue
// law): seats anywhere, steers back, re-seats from exactly there. No rand in
// the policy — rollouts clone the world and fork the dice from the state, so
// every candidate is judged under identical future weather and the Node sweep
// and the seat drive ONE identical policy.
// ---------------------------------------------------------------------------

// The proven route: from the start corner, the six usable ladders zigzag to
// her girder. Each entry is the ladder x to climb FROM that girder. The two
// open ladders at the top (x 100 / 124) both land inside the win zone.
const ROUTE = [
    { plat: 0, x: 180 },
    { plat: 1, x: 40 },
    { plat: 2, x: 180 },
    { plat: 3, x: 40 },
    { plat: 4, x: 180 },
    { plat: 5, x: 100 },
]

const WATCH_HORIZON = 90  // ~1.5 s — a segment (walk + climb) fits inside
const HOLD = 8

// Clone only what the tick mutates. The level is read-only: shared refs.
function cloneWorld(gs) {
    const barrels = gs.barrels.map(b => ({ ...b }))
    const fireballs = gs.fireballs.map(f => ({ ...f })) // #3796 — rollouts see the flames
    const ref = new Map()
    gs.barrels.forEach((b, i) => ref.set(b, barrels[i]))
    gs.fireballs.forEach((f, i) => ref.set(f, fireballs[i]))
    return {
        seed: gs.seed,
        rngState: gs.rngState,
        tickN: gs.tickN,
        score: gs.score,
        lives: gs.lives,
        over: false,
        overTimer: 0, // #9519 — rollouts never see the terminal; the clone is a fresh board
        attract: false,
        watching: false,
        deathTimer: gs.deathTimer,
        winTimer: gs.winTimer,
        barrelTimer: gs.barrelTimer,
        bonus: gs.bonus,
        bonusTick: gs.bonusTick,
        captured: gs.captured,
        captureTimer: gs.captureTimer,
        dkThrowing: false,
        dkThrowTimer: 0,
        rivets: gs.rivets.map(r => ({ ...r })), // #3598 — rollouts judge the finale
        pullTimer: gs.pullTimer,
        pullIdx: gs.pullIdx,
        rivetPhase: gs.rivetPhase,
        collapse: gs.collapse,
        popups: gs.popups.map(q => ({ ...q })), // #3761 — rollouts carry the FX buffer
        dkFall: gs.dkFall,
        hammer: gs.hammer,
        swing: gs.swing,
        swingSeq: gs.swingSeq,
        fireballs, // #3796
        fireTimer: gs.fireTimer,
        lap: gs.lap,
        bonusLife: gs.bonusLife, // #9384 — the 1UP book rides the rollout clone
        // #9676 — the alternating cabinet's books ride the clone too: a rollout
        // is the same world the seat plays in.
        twoP: gs.twoP,
        turn: gs.turn,
        book1: gs.book1,
        book2: gs.book2,
        p2cpu: gs.p2cpu,
        platforms: gs.platforms,
        ladders: gs.ladders,
        hammers: gs.hammers.map(h => ({ ...h })),
        player: {
            ...gs.player,
            jumpedBarrels: new Set([...gs.player.jumpedBarrels].map(b => ref.get(b)).filter(Boolean)),
            passedBarrels: new Set([...gs.player.passedBarrels].map(b => ref.get(b)).filter(Boolean)),
        },
        barrels,
    }
}

// How far up the proven route the runner is: metres of height (feet above the
// ground girder, monotone through climbs, exits and falls) plus a slim bonus
// for standing near the route's next ladder. Height-based on purpose: a
// target+fraction scale lets mid-ladder credit OUTRANK a finished exit, which
// teaches the rollout to hang on ladders instead of climbing out.
function progress(c) {
    const p = c.player
    const footY = p.y + p.h
    const h = Math.max(0, 232 - footY) // px of height above the ground girder
    let base = h * 10
    if (p.climbing) base += 8 // on a ladder = fully committed to the route
    else {
        const pi = platformIndex(c, p.x + p.w / 2, p.y, p.h)
        if (pi !== null) {
            const wp = ROUTE.find(r => r.plat === pi)
            if (wp) base += Math.max(0, 8 - Math.abs(wp.x - (p.x + p.w / 2)) * 0.1)
        }
    }
    // #3598 — reaching her arms the finale, and each rivet out is the highest
    // thing a run can do: the bonus dominates girder heights so the seat
    // walks the rivets instead of milling on her girder.
    if (c.rivetPhase) {
        const pulls = c.rivets.reduce((n, r) => n + (r.pulled ? 1 : 0), 0)
        return base + 100000 + pulls * 50000
    }
    return base
}

// The obvious play: climb the route's ladder when nothing is riding it, wait
// when something is, jump a barrel that reaches you on your girder.
function greedy(c) {
    const p = c.player

    if (p.climbing) {
        // Ride up — unless a barrel is coming down THIS ladder just above us.
        // Retreat DOWN while there is room left (the arcade's footwork); the
        // bottom exit snaps onto the girder, where the dive passes harmlessly.
        let gapUp = Infinity
        for (const b of c.barrels) {
            if (b.onLadder && Math.abs(b.x + b.w / 2 - (p.x + p.w / 2)) < 8 && b.y < p.y) {
                gapUp = Math.min(gapUp, p.y - (b.y + b.h))
            }
        }
        // #3796 — the flame climbs THIS ladder too. A flame above comes at us
        // (it only moves up, straight into us): down is wrong, UP outruns it
        // (climb 1.2 > flame <=1.3 rarely, and it just exited if it's close
        // to the mouth). A flame below: never step down into it — climb.
        let flameAbove = false
        let flameBelow = false
        for (const f of c.fireballs) {
            if (f.onLadder && Math.abs(f.x + f.w / 2 - (p.x + p.w / 2)) < 8) {
                if (f.y < p.y) flameAbove = true
                else flameBelow = true
            }
        }
        if (flameAbove) return { left: false, right: false, up: true, down: false, jump: false }
        if (flameBelow) return { left: false, right: false, up: true, down: false, jump: false }
        if (gapUp < 16) return { left: false, right: false, up: false, down: true, jump: false }
        return { left: false, right: false, up: true, down: false, jump: false }
    }

    // #3598 — the finale: once her girder is reached, the job is walking the
    // rivets out. Nearest unpulled rivet, hands on it; the sim's freeze owns
    // the yank. Greedy must own this too — rollout hands the wheel back to
    // greedy after HOLD, and a mute girder-6 policy strands the seat mid-row.
    if (c.rivetPhase && c.collapse === 0 && platformIndex(c, p.x + p.w / 2, p.y, p.h) === TOP_PLAT) {
        const r = c.rivets.find(rr => !rr.pulled)
        if (r) {
            const cx = p.x + p.w / 2
            const d = r.x - cx
            if (Math.abs(d) <= 5) return { left: false, right: false, up: false, down: false, jump: false }
            return { left: d < -1, right: d > 1, up: false, down: false, jump: false }
        }
    }

    const pi = platformIndex(c, p.x + p.w / 2, p.y, p.h)
    if (pi === null) return { left: false, right: false, up: false, down: false, jump: false }
    const wp = ROUTE.find(r => r.plat === pi)
    if (!wp) return { left: false, right: false, up: false, down: false, jump: false }

    const cx = p.x + p.w / 2
    const dx = wp.x - cx
    const dir = dx > 0 ? 1 : -1

    // Barrel threats on THIS girder (feet within one band, moving or not).
    // #3796 — rolling flames join the same list (arcable like barrels), and a
    // flame about to spill out of a ladder mouth onto THIS girder is a column
    // to stand off, not to jump into: the exit lands at foot level, under the
    // arc. The runner backs 22 px off the mouth column, like the ladder law.
    const footY = p.y + p.h
    const near = [...c.barrels, ...c.fireballs.filter(f => !f.onLadder)]
        .filter(b => !b.onLadder && Math.abs((b.y + b.h) - footY) < 12 && Math.abs(b.x - cx) < 30)
        .sort((a, b) => Math.abs(a.x - cx) - Math.abs(b.x - cx))[0]

    const mouthColumn = () => {
        for (const f of c.fireballs) {
            if (!f.onLadder) continue
            const l = c.ladders[f.ladderIdx]
            if (!l) continue
            if ((f.y + f.h - l.yTop) / Math.max(0.1, fireSpeed(c)) > 45) continue // still climbing far below
            const ep = c.platforms.findIndex(pl => Math.abs(getPlatformY(pl, l.x) - (l.yTop - 8)) < 2)
            if (ep === pi && Math.abs(l.x - cx) < 30) return l.x
        }
        return null
    }

    // Is the route ladder safe to board? A barrel riding it, or rolling onto
    // its top on the girder above, drops onto the runner mid-climb.
    const ladderSafe = () => {
        for (const b of c.barrels) {
            const bx = b.x + b.w / 2
            if (b.onLadder && Math.abs(bx - wp.x) < 6) {
                const l = c.ladders.find(la => !la.broken && Math.abs(la.x - wp.x) < 2)
                if (l && b.ladderBot === l.yBot && b.y + b.h > l.yTop - 2) return false
            }
            const lTop = c.platforms.findIndex(pl => getPlatformY(pl, wp.x) + 8 === (c.ladders.find(la => !la.broken && Math.abs(la.x - wp.x) < 2) || {}).yTop)
            if (lTop >= 0) {
                const surf = getPlatformY(c.platforms[lTop], wp.x)
                const onTop = Math.abs((b.y + b.h) - surf) < 12 && Math.abs(bx - wp.x) < 26
                if (onTop && Math.sign(bx - wp.x) === Math.sign(-b.vx || -1)) return false // rolling in
            }
        }
        // #3796 — a flame riding OUR route ladder is only safe once its body
        // has cleared the foot: board behind a flame that just mounted and you
        // meet it in the mouth. Higher up it is climbing away from us.
        for (const f of c.fireballs) {
            if (!f.onLadder) continue
            const l = c.ladders[f.ladderIdx]
            if (!l || Math.abs(l.x - wp.x) >= 2) continue
            if (f.y + f.h > l.yBot - 12) return false
        }
        return true
    }

    const atLadder = Math.abs(dx) <= 1.5

    // Jump a barrel that actually reaches us: same band, ahead of us in our
    // walking direction or overtaking from behind, inside an arc's runway.
    const jumpNear = (walkDir) => {
        if (!near || !p.grounded) return false
        const bx = near.x + near.w / 2
        const gap = bx - cx
        const closing = Math.abs(near.vx) > 0 && Math.sign(gap) * Math.sign(near.vx) < 0 // rolling at us
        const ahead = Math.sign(gap) === walkDir && gap > 2
        const behind = Math.sign(gap) === -walkDir && Math.abs(gap) < 14
        return (ahead || behind || closing) && Math.abs(gap) < 24
    }

    if (atLadder && ladderSafe()) return { left: false, right: false, up: true, down: false, jump: false }

    // A flame about to exit a mouth near us holds us off the column (#3796):
    // the exit lands at foot level, under the arc, so standing off beats both
    // walking into it and jumping blind at it.
    const mX = mouthColumn()
    if (mX !== null && Math.abs(mX - cx) <= 22) {
        const away = mX >= cx ? -1 : 1
        return {
            left: away === -1, right: away === 1, up: false, down: false,
            jump: jumpNear(away),
        }
    }

    // Blocked at the mouth: stand OFF it, back the way we came, at a fixed
    // standoff — a dancer twitching at the foot of the ladder gets speared by
    // whatever comes down it. Retreat to 22 px, hold there, walk in when clear.
    const STANDOFF = 22
    if (!ladderSafe()) {
        if (atLadder) {
            return {
                left: dir === 1, right: dir === -1, up: false, down: false,
                jump: jumpNear(-dir),
            }
        }
        if (Math.abs(dx) < STANDOFF) {
            const away = -dir
            return {
                left: away === -1, right: away === 1, up: false, down: false,
                jump: jumpNear(away),
            }
        }
        return { left: false, right: false, up: false, down: false, jump: jumpNear(dir) }
    }

    return {
        left: dir === -1,
        right: dir === 1,
        up: false,
        down: false,
        jump: jumpNear(dir),
    }
}

function rollout(gs, cand) {
    const c = cloneWorld(gs)
    const p0 = progress(c)
    let maxP = p0
    let minBarrelGap = Infinity
    let jumped = 0
    for (let t = 0; t < WATCH_HORIZON; t++) {
        const ev = tickDonkeyKong(c, t < HOLD ? cand : greedy(c))
        if (ev.died) return t * 10 // dying at any tick is the bottom of the class
        if (ev.won) return WATCH_HORIZON * 100000 + (WATCH_HORIZON - t) * 1000
        // #3598 — the collapse IS the win: the last rivet out banks the lap
        // 150 ticks later unconditionally. Score it above every shaping term
        // (progress carries pull bonuses of 100k+ that reach ~300k, and the
        // shaping multiplies by 900 — the finish must out-rank them all), and
        // sooner is better; otherwise the shaping sees the falling height
        // mid-crash and punishes the candidate that finished the job.
        if (ev.collapse) return 100000000000 + (WATCH_HORIZON - t) * 1000
        jumped += ev.jumpedBarrel
        maxP = Math.max(maxP, progress(c))
        let gap = Infinity
        for (const b of [...c.barrels, ...c.fireballs]) gap = Math.min(gap, Math.hypot(b.x - c.player.x, b.y - c.player.y)) // #3796 — flames are danger too
        if (gap < minBarrelGap) minBarrelGap = gap
    }
    const p1 = progress(c)
    // Danger dominates shaping: any point in the rollout spent 24 px from a
    // barrel pays per px of closeness. The horizon cannot see the 3-px kill at
    // its far edge, and neither can a player who plans past it — a candidate
    // that ends the horizon clinging to a barrel is not "safe so far".
    const danger = Math.max(0, 24 - Math.min(minBarrelGap, 24)) * 14
    const shaping =
        maxP * 900 +                    // highest girder reached dominates
        Math.max(0, p1 - p0) * 400 +  // net ground made
        // Ground made then partly lost still counts: credit the best margin
        // over the start even if the runner slipped back (walking off an edge
        // costs less than standing still, and the ladder is still worth
        // approaching) — capped so a doomed walk can't outvalue the climb.
        Math.max(0, maxP - p0) * 120 +
        jumped * 150 -                // the arcade pays for barrel arcs — so does the driver
        danger
    return WATCH_HORIZON * 1000 + shaping
}

// On this girder, is anything close enough that an arc might be the right
// answer? Jump candidates only compete when a barrel is near (see below).
// #3796 — rolling flames count too: the arc answers them the same way.
function barrelThreat(gs) {
    const p = gs.player
    const footY = p.y + p.h
    return [...gs.barrels, ...gs.fireballs].some(b => !b.onLadder && Math.abs((b.y + b.h) - footY) < 14 && Math.abs(b.x - p.x) < 34)
}

// Candidate order IS the tie-break: climb first (the route is the win), then
// walk the girder, dodge, and only then stand — the arcade player's instinct.
const WALK_CANDS = [
    { up: true },
    { right: true },
    { left: true },
    { down: true },
    {},
]
const JUMP_CANDS = [
    { right: true, jump: true },
    { left: true, jump: true },
    { jump: true },
]

// Null = nothing steerable yet (game over, attract, the death/win animation —
// the honest wait; the shell releases the watcher at the terminal anyway).
// The arcade doctrine that keeps this a ROUTE and not a exploit: the girder
// gap is 34 px and the jump arc is 40 — a kangaroo could hop the whole tower.
// The original never did: jumps are for barrels, ladders are for climbing. So
// jump candidates only compete when a barrel is actually near, and progress
// credit flows through the route's ladders.
export function watchStep(gs) {
    if (gs.over || gs.attract) return null
    if (gs.deathTimer > 0 || gs.winTimer > 0 || gs.collapse > 0 || gs.captureTimer > 0) return null // #3598 — the crash is an honest wait; #3786 — so is the grab
    const cands = barrelThreat(gs) ? [...WALK_CANDS, ...JUMP_CANDS] : WALK_CANDS
    let best = null
    let bestV = -Infinity
    // The immediate greedy play competes as candidate zero: when the horizon
    // genuinely cannot separate actions, the route instinct keeps the wheel.
    for (const cand of [greedy(gs), ...cands.map(c => ({ left: !!c.left, right: !!c.right, up: !!c.up, down: !!c.down, jump: !!c.jump }))]) {
        const v = rollout(gs, cand)
        if (v > bestV) { bestV = v; best = cand }
    }
    return best || { left: false, right: false, up: false, down: false, jump: false }
}

// FNV-1a over everything the physics carries — the sweep's byte-equal replay
// witness and the contract state hash. Decorative poses (DK chest-beat, walk
// frames) are deliberately out: they can never differ under equal inputs.
export function stateHash(gs) {
    const r4 = (n) => Math.round(n * 1e4)
    const p = gs.player
    let s = `K${gs.tickN}|${gs.score}|${gs.lives}|${gs.over ? 1 : 0}|${gs.overTimer}|${gs.deathTimer}|${gs.winTimer}|${gs.barrelTimer}|${gs.bonus}|${gs.captured ? 1 : 0}${gs.captureTimer}|${gs.rngState}|`
    s += `H${gs.hammer}|${gs.swingSeq}|${gs.hammers.map(h => (h.taken ? 1 : 0)).join('')}|`
    s += `R${gs.rivetPhase ? 1 : 0}${gs.rivets.map(r => (r.pulled ? 1 : 0)).join('')}|${gs.pullTimer}|${gs.collapse}|${Math.round(gs.dkFall * 1e4)}|`
    s += `F${gs.lap}|${gs.fireTimer}|${gs.bonusLife ? 1 : 0}|` // #3796 — the fire clock and the escalation ride the witness; #9384 — the 1UP book too
    if (gs.twoP) s += `T${gs.turn}|${gs.book1}|${gs.book2}|${gs.p2cpu ? 1 : 0}|` // #9676 — the alternating mode rides the witness; a solo hash stays byte-identical
    s += `${r4(p.x)},${r4(p.y)},${r4(p.vx)},${r4(p.vy)},${p.grounded ? 1 : 0},${p.climbing ? 1 : 0},${p.dir},${p.jumpedBarrels.size}|${p.passedBarrels.size}|`
    s += gs.barrels.map(b => `${r4(b.x)},${r4(b.y)},${r4(b.vx)},${r4(b.vy)},${b.onLadder ? 1 : 0},${b.falling ? 1 : 0},${b.ladderBot || 0},${b.takenBits || 0},${b.ladderIdx ?? -1}`).join(';')
    s += `|f${gs.fireballs.map(f => `${r4(f.x)},${r4(f.y)},${r4(f.vx)},${r4(f.vy)},${f.onLadder ? 1 : 0},${f.ladderIdx ?? -1}`).join(';')}`
    let h = 0x811c9dc5
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i)
        h = Math.imul(h, 0x01000193)
    }
    return (h >>> 0).toString(36)
}
