// sim.js — the seeded field and arcade scoring of CENTIPEDE (#1473 batch 16).
//
// Pre-port the mushroom field scattered off Math.random, `state.score` was
// dead (never incremented), one touch of the centipede hard-reset the whole
// game, and a cut body never grew a new head. This module holds the pure half
// so centipedechek can replay a field from a seed and pin the arcade point
// table in plain Node: body 10, head 100, mushroom 1 (atari 1981).

export const CELL_SIZE = 16

// #12222 gap 1 — THE CABINET'S LOGICAL RESOLUTION. The arcade Centipede is a
// vertical cabinet: a 224 px playfield — 14 cells of 16, the low end of the
// issue's 14-16 band and the shelf's Atari family (GALAGA 224x288, SPACE
// INVADERS 224x256) — over an 18-row (288 px) garden. Before this law the sim
// ran in the container's CSS pixels (~37 cells across at desktop), so every
// sprite read at half the cabinet's proportional size beside the shelf's
// integer-scaled pixel titles. The frame is fixed now: index.jsx draws it at
// 1x into an offscreen canvas and integer-scales the blit — the pixel-title
// pattern — and the field bands, spawn bands and pace constants below are
// proportioned to this frame, never to the container.
export const LOGICAL_W = 224
export const LOGICAL_H = 288

export const START_LIVES = 3
export const INVULN_TICKS = 90   // ~1.5 s blinking grace after a respawn

// Arcade point table: head shot 100, body 10, destroyed mushroom 1.
export const scoreForSegment = (isHead) => (isHead ? 100 : 10)
export const MUSHROOM_POINTS = 1

// #9554 — THE FOUR-SHOT MUSHROOM. Wikipedia (verbatim): "each takes four
// shots to destroy". Pre-law the garden spawned health-3 caps, so the
// arcade's four-shot chew was really a three-shot chew. Dice-free: a constant.
export const MUSHROOM_HEALTH = 4

// The arcade's shooter law (Atari, Inc. 1981 manual, "The Firing Mechanism"):
// the player's gun holds ONE shot in flight — "It is very important that you
// understand the difference between repeat fire and rapid-fire… the CENTIPEDE
// Shooter" does not machine-gun; the next dart waits for the last to land,
// hit or miss. The old < 3 cap let three darts ride the screen at once.
export const MAX_BULLETS = 1

// #9554 — THE EXTRA LIFE. Wikipedia (verbatim): "An extra life is awarded
// every 12,000 points." A pure threshold law: the run tracks the next
// threshold, every crossing banks one life, and the next one rolls forward
// (12,000 / 24,000 / …). Dice-free.
export const EXTRA_LIFE_EVERY = 12000

// The award law, pure: how many lives a payment of `score` against the
// current threshold banks, and where the next threshold lands. A single fat
// payment can cross more than one threshold at once. Dice-free — the run
// state stays in index.jsx; the arithmetic lives here where the gate can
// pin it.
export const extraLifeAward = (score, nextExtraAt) => {
    let lives = 0
    while (score >= nextExtraAt) { lives++; nextExtraAt += EXTRA_LIFE_EVERY }
    return { lives, nextExtraAt }
}

// --- The menagerie (#3604): the garden's three wandering threats ----------
// 1981 point table, continued: spider pays proximity bands — the closer the
// kill, the braver the shot. 900/600/300 are the arcade's published values;
// the exact pixel bands are UNVERIFIED in-repo, so the distances we ship are
// the pinned spec here (never the arcade's, claimed).
export const SPIDER_POINTS = (distance) => (distance < 100 ? 900 : distance < 200 ? 600 : 300)
export const SCORPION_POINTS = 1000
export const FLEA_POINTS = 200

// Cadence lives (ticks): each menace crosses the garden on the run's stream,
// one at a time, with a gap between visits. Arcade cadence is UNVERIFIED —
// these numbers are the honest shipped spec.
export const SPIDER_EVERY = 420
export const SCORPION_EVERY = 560
export const FLEA_COOLDOWN = 240

// The munch law (#3632): the swarm is never silent. Its column clacks as it
// moves, and the arcade tightens the screw as it descends — the click rises
// in pitch and shortens its interval the nearer the column's front comes to
// the zapper. All arithmetic, no dice, no wall clock: a distance in px maps
// to { freq Hz, every ticks }. The dread horizon is the cabinet garden's
// depth (#12222 gap 1): 192 px — twelve rows, top cap row to pad. The old
// 240 was tuned to the container-pixel field (~37 cells across); at
// 224x288 the clack would never leave the floor. Past the horizon it idles
// at the floor, at contact it screams at the ceiling.
export const MUNCH_HORIZON = 192
export const MUNCH_MIN_EVERY = 3    // ~20 clicks/s at the muzzle
export const MUNCH_MAX_EVERY = 9    // ~6.7 clicks/s across the garden
export const MUNCH_FLOOR = 220
export const MUNCH_CEIL = 1500
export const munchCue = (distance) => {
    const t = 1 - Math.min(1, Math.max(0, distance) / MUNCH_HORIZON) // 0 far → 1 contact
    return {
        freq: Math.round(MUNCH_FLOOR + t * (MUNCH_CEIL - MUNCH_FLOOR)),
        every: Math.round(MUNCH_MAX_EVERY - t * (MUNCH_MAX_EVERY - MUNCH_MIN_EVERY)),
    }
}

// The scorpion poisons the mushroom it stands on — unless it is already
// chewing apart under shots. Poison survives every fate except a full
// rebuild (startRun): the garden remembers.
export const poisonMushroom = (m) => {
    if (m.poison || m.health < MUSHROOM_HEALTH) return false
    m.poison = true
    return true
}

// #3664 — mushroom revival, the arcade's own words (Wikipedia, Gameplay):
// "The Bug Blaster is destroyed when hit by any enemy, after which any
// poisonous or partially damaged mushrooms revert to normal. 5 points are
// awarded for each regenerated mushroom." The sentence names exactly those
// two states — poison and partial damage — so caps already shot away stay
// gone. Dice-free: the rule reads and heals, it never rolls, so `?seed=N`
// replays keep bit-exact while the garden still accumulates across waves.
export const REVIVE_POINTS = 5
export function reviveGarden(field) {
    let revived = 0
    for (const m of field) {
        if (m.poison || m.health < MUSHROOM_HEALTH) {
            m.poison = false
            m.health = MUSHROOM_HEALTH
            revived++
        }
    }
    return revived
}

// The top-band fairness for the zapper's summons: a bullet that flies clear
// out of the field has crossed everything the garden can offer.
export const bulletEscapes = (y) => y < 0

// #3726 — bug-vs-bug: the menagerie no longer ghosts through the column.
// The arcade's exact collision frames are unwitnessed (README honest gap);
// these two laws are this repo's pinned spec — the direction is legible
// ecology, the reaches are pinned by centipedechek's §bite gates. Dice-free:
// pure functions of positions already on the stream, so `?seed=N` replays
// stay bit-exact.
export const SPIDER_BITE = 12 // the eater's reach — same 12 px as a bullet's
export const STING_REACH = 10 // the quicksilver's reach — same 10 px as its venom

// The spider devours segments: eaten ≠ shot — the lunch is gone (no mushroom
// left behind) and the arcade pays only the shooter, so bug-kills pay 0.
// The chain still splits by the existing cut law (#3631).
export const spiderDevours = (spider, seg) => (
    Math.abs(spider.x - seg.x) < SPIDER_BITE && Math.abs(spider.y - seg.y) < SPIDER_BITE
)

// #3733 — bite & sting tells. The ecology must READ at a glance: a devoured
// cell flashes white and the spider clamps its jaws; a stung segment spits a
// warm venom spark (cap-venom has no flash of its own, so column-venom reads
// distinct). Render-only fx — no dice, no physics, replays stay bit-exact.
export const BITE_FLASH = 6 // frames the fall site stays white
export const STING_FLASH = 8 // frames the venom spark glows
export const CHOMP_FRAMES = 6 // jaw-clamp frames on the devouring spider
export const biteFlash = (x, y) => ({ x: x + 8, y: y + 8, vx: 0, vy: 0, life: BITE_FLASH, max: BITE_FLASH, flash: true, color: '#ffffff' })
export const stingFlash = (x, y) => ({ x: x + 8, y: y + 8, vx: 0, vy: 0, life: STING_FLASH, max: STING_FLASH, flash: true, color: '#ffe27a' })
// The scorpion stings the column: segments it touches take the same venom
// law the caps obey — the red mark, and the armed dive (#9554).
export const scorpionStings = (scorpion, seg) => (
    Math.abs(scorpion.x - seg.x) < STING_REACH && Math.abs(scorpion.y - seg.y) < STING_REACH
)

// The opening mushroom field: the port's baseline of 40, kept off the top
// band where the centipede spawns AND off the bottom strip the zapper owns —
// the arcade never plants the field in the player zone, and a walled-in
// start is no start at all.
//
// #3620: the arcade lays its garden in shapes, not confetti — the classic
// clover (a 2x2 block) and the hedge (a level run of five) anchor the wave,
// and the remainder scatters on the run's stream. Formations draw from the
// same seeded rand, so ?seed=N still replays the whole field; a shape the
// band can't seat (tiny test canvases, crowded waves) falls through to the
// scatter, which keeps the count honest at exactly 40.
const FIELD_TOTAL = 40
const CLOVERS = 3                       // 2x2 blocks — the arcade's clover
const HEDGES = 2                        // level runs — the arcade's hedge
const HEDGE_LEN = 5

// The field bands at the cabinet resolution (#12222 gap 1, #1524's law
// re-proportioned): row 3 clears the marquee (32 px) and the spawn lane the
// column enters through; the bottom clears the zapper's pad strip — the
// player zone (safeZone height-64, crawl floor height-48) the field never
// plants in. The old 50/150 px bands were tuned to the container-pixel
// field; at 224x288 they swallowed the garden whole. The same 40 caps now
// seat in a 14x11 garden (~26% coverage): the arcade's crowding, not
// confetti — density followed the resolution, the count did not.
export const fieldTop = () => Math.ceil(48 / CELL_SIZE)
export const fieldBottom = (height) => Math.floor((height - 64) / CELL_SIZE)

export function mushroomField(rand, width, height) {
    const cols = Math.floor(width / CELL_SIZE)
    const top = fieldTop()
    const bottom = fieldBottom(height)
    const span = Math.max(1, bottom - top)
    const field = []
    const taken = new Set()
    const seats = (cells) => cells.every(([cx, cy]) =>
        cx >= 0 && cx < cols && cy >= top && cy < bottom && !taken.has(cx + ',' + cy))
    const shape = (kind, cx, cy) => kind === 'clover'
        ? [[cx, cy], [cx + 1, cy], [cx, cy + 1], [cx + 1, cy + 1]]
        : Array.from({ length: HEDGE_LEN }, (_, k) => [cx + k, cy])
    for (let i = 0; i < CLOVERS + HEDGES; i++) {
        const kind = i < CLOVERS ? 'clover' : 'hedge'
        let seated = false
        for (let tries = 0; tries < 60 && !seated; tries++) {
            const cx = Math.floor(rand() * cols)
            const cy = top + Math.floor(rand() * span)
            const cells = shape(kind, cx, cy)
            if (!seats(cells)) continue
            for (const [cx2, cy2] of cells) {
                taken.add(cx2 + ',' + cy2)
                field.push({ x: cx2 * CELL_SIZE, y: cy2 * CELL_SIZE, health: MUSHROOM_HEALTH })
            }
            seated = true
        }
        // An unseated shape leaves its caps to the scatter below.
    }
    for (let i = field.length; i < FIELD_TOTAL; i++) {
        field.push({
            x: Math.floor(rand() * cols) * CELL_SIZE,
            y: (top + Math.floor(rand() * span)) * CELL_SIZE,
            health: MUSHROOM_HEALTH,
        })
    }
    return field
}

// #3631 — wave speed ladder (the arcade law: each cleared wave spawns faster,
// and the rear half behind every cut escapes at a higher pace). The exact
// rates are this repo's pinned spec, not claims about the machine; the
// direction (monotone ramp, compounding split boost) is the arcade law.
// Dice-free: pure functions of wave/spd, so seeded rollouts replay whole.
export const WAVE_RAMP = 0.08
export const SPLIT_BOOST = 1.25
export const SPEED_CAP = 2
export const waveSpeed = (wave) => Math.min(1 + (wave - 1) * WAVE_RAMP, SPEED_CAP)
export const splitSpd = (spd) => Math.min((spd || 1) * SPLIT_BOOST, SPEED_CAP)

// #9554 — WAVE-LADDER SHAPE, the arcade's difficulty curve. Wikipedia
// (verbatim): "The initial centipede is 10 or 12 segments long, including the
// head; each successive centipede is one segment shorter and accompanied by one
// detached, faster-moving head. This pattern continues until all segments are
// separate heads, after which it repeats with a single full-length centipede."
// Before this law every wave spawned the same fixed 10-segment column with only
// the speed ramp above (#3631). Now each wave the column is one segment shorter
// and one more detached fast head joins it — until the column is a lone head
// (all segments separate) and the ladder repeats full-length. The TOTAL segment
// count stays LADDER_BASE: the ladder redistributes the swarm, it never grows
// it, so a late wave is not a bigger wave — it is the same hundred points
// scattered into faster, harder-to-track heads. Dice-free: pure functions of
// the wave, so ?seed=N replays the whole ladder.
export const LADDER_BASE = 10         // the opening column — the arcade's 10
export const LADDER_RUNG = 10         // one shortening cycle: 10→1, then repeat
export const DETACHED_SPEED_UP = 1.5  // detached heads race this far over the column

// The column sheds one segment per wave and snaps back to full length after
// LADDER_RUNG waves: wave 1 seats the whole 10, wave 10 seats a lone head.
export const waveColumnLength = (wave) => LADDER_BASE - ((wave - 1) % LADDER_RUNG)
// #12945 — the column seat law: the wave opens as ONE column. The head leads
// and the chain trails CELL_SIZE behind it, so the seat centres the whole
// chain on the field and clamps it inside the wall law (the segment body is
// 16 wide: x may not pass width-16). The ragged opening this replaces seated
// the head at width/2 with the body trailing off-screen — the tail started
// past x=0 and tripped the bounce law on tick one: a row down and heading
// back out before the wave began. Dice-free: pure function of the column.
export const columnSeat = (colLen, width, dir = 1) => {
    const span = (colLen - 1) * CELL_SIZE
    const right = Math.min(width - 16 - 4, Math.max(span + 4, width / 2 + span / 2))
    if (dir >= 0) return right
    // #13051 — a left-going column takes the LEFT edge of the centred span:
    // the mirror of the seat about the field centre, so the body trailing
    // right still sits inside the wall law (#12945 stage 1's invariant).
    return Math.max(4, Math.min(width - 16 - span - 4, width / 2 - span / 2))
}

// #13051 — THE ENTRY. Wikipedia (verbatim): "The centipede starts at the top
// of the screen, traveling either left or right." One roll on the run's stream
// at spawn only — dice-at-spawn, so ?seed=N replays stay bit-exact. The
// side-heads and detached heads already rolled their own direction; the
// column never did, and every wave opened the same way.
export const entryDir = (rand) => (rand() < 0.5 ? 1 : -1)
// One detached head joins per wave, in lockstep with the shortening — wave 1
// none, wave 10 nine. Column + detached always sums to LADDER_BASE.
export const waveDetachedHeads = (wave) => (wave - 1) % LADDER_RUNG
// The detached head's pace: the wave speed × DETACHED_SPEED_UP (the "faster"
// of the Wikipedia sentence), capped at SPEED_CAP — the shipped speed ceiling
// (#3631) is the ceiling for everything, so a column cut's split-boost is a
// no-op on a detached head rather than a slow-down (splitSpd would otherwise
// pull a >cap pace back down to the cap on every hit below it). From wave 6 up
// the detached heads simply ride the cap while the column is still climbing —
// faster or equal, never slower, and never decelerating. Dice-free.
export const detachedSpd = (wave) => Math.min(waveSpeed(wave) * DETACHED_SPEED_UP, SPEED_CAP)

// #9387 — THE BOTTOM LAW. Wikipedia (verbatim): "Once the centipede reaches
// the bottom of the screen, it stays within the player area and one-segment
// 'head' centipedes will periodically appear from the side. This continues
// until the player has eliminated both the original centipede and all heads."
// Before this law the movement block had no bottom handling at all: every
// wall/cap bounce dropped the segment +CELL_SIZE with no floor, y was
// monotone, and the whole column sank past the canvas within ~7,000-9,500
// ticks — bullets fly upward only, the spider's band ends at height-16, the
// wave ends only at length === 0, so an uncontested wave could end only via
// player death (the soft-lock). The floor row must be SHOOTABLE or the fix
// would just relocate the lock: bullets are first tested one BULLET_SPEED (8)
// step above the muzzle, and the segment hit window is 12 px around each
// centre, so from the resting pad (height-30, resetPlayer) the first tested
// step covers c.y ∈ (height-58, height-34) and from the floor clamp
// (height-16) the second step does — height-48 sits inside both.
export const crawlFloor = (height) => height - 48

// The clamp: a segment that reaches (or drops past) the floor is pinned to
// it and flagged as crawling — from then on bounces flip it without the
// drop (the wiring in index.jsx reads c.crawl). A crawler whose floor has
// moved away under it (resize) resumes the descent instead of stranding.
// Dice-free — zero rand() per tick — so ?seed=N replays stay bit-exact.
export const crawlClamp = (c, height) => {
    const floor = crawlFloor(height)
    if (c.y >= floor) {
        c.y = floor
        c.crawl = true
    } else if (c.crawl) {
        c.crawl = false
    }
    return c.crawl
}

// #9554 — THE POISON DIVE. Wikipedia (verbatim): "A centipede touching a
// poison mushroom will attack straight down toward the bottom, then return
// to normal behavior upon reaching it." Before this law venom was a flat
// double-speed rule (`c.fast ? 2 : 1`) — red meant "faster", never "angrier".
// Now the venom law has teeth: touching a poisoned cap (or taking a scorpion
// sting) arms a straight-down attack at POISON_DIVE_SPEED. The dive skips
// the turn/drop/cap-bounce laws entirely — nothing redirects it — until the
// crawl floor pins it (#9387), at which point normal behavior resumes.
// c.fast stays the red mark (the #3726 QA contract and the segment renderer
// read it); c.dive is the attack state. Dice-free: a pure function of
// position, so ?seed=N replays stay bit-exact.
export const POISON_DIVE_SPEED = CELL_SIZE / 4 // 4 px/tick — a committed lunge

export const poisonSegment = (c, height) => {
    c.fast = true // the red mark: renderer, QA contract, the sting guard
    // Arm the attack only from above the floor: a segment already crawling
    // IS at the bottom — there is no "straight down toward the bottom" left.
    if (!c.crawl && c.y < crawlFloor(height)) c.dive = true
    return c.dive === true
}

// #9567 — SIDE-HEADS, the second half of the bottom law. Same Wikipedia
// sentence the crawl law quotes: "…one-segment 'head' centipedes will
// periodically appear from the side. This continues until the player has
// eliminated both the original centipede and all heads." Before this law the
// floor held the column but the garden went quiet — bottoming out was the
// end of the threat instead of its climax. Now, once the column's front
// touches the floor, one-segment heads emerge from the screen edges and
// patrol the player band until the wave is cleared. They ride the column's
// own array, so every law they meet (contact kill, bullet hit, venom, the
// spider's appetite) is the shipped law, and `length === 0` stays the only
// wave gate: the field rebuilds when the column AND all heads are gone —
// the Wikipedia sentence, exactly.
// Dice at spawn only (side, row, cadence jitter ride the run's stream —
// the menagerie's own pattern), so ?seed=N replays stay bit-exact.

export const SIDE_HEAD_CAP = 4     // heads alive at once — screen fairness
export const SIDE_HEAD_ROWS = 3    // emergence rows on/above the crawl floor
export const SIDE_HEAD_JITTER = 60 // ticks of randomness under each gap

// The emergence cadence (ticks): ~4 s at wave 1, tightening 20 per wave to a
// 2 s floor. Arcade cadence is UNVERIFIED — this is the honest shipped spec,
// the same spirit as the menagerie's cadences.
export const sideHeadEvery = (wave) => Math.max(120, 240 - (wave - 1) * 20)

// The emergence spec: one head, one edge, one row. Rows sit ON or ABOVE the
// crawl floor — the band the zapper can actually shoot from the pad (#9387's
// window math); a row below it would be an untouchable pad-killer, a tax
// instead of a threat. vx points inward, so the shared turn/drop law never
// flips a freshly-arrived head back off the screen; the wall bounces walk it
// down a row at a time until the floor pins it (the crawl law, untouched).
export const sideHeadSpec = (rand, wave, width, height) => {
    const fromLeft = rand() < 0.5
    const row = Math.floor(rand() * SIDE_HEAD_ROWS)
    return {
        x: fromLeft ? 0 : width - 16,
        y: crawlFloor(height) - row * CELL_SIZE,
        vx: fromLeft ? 2 : -2,
        vy: 0,
        head: true,
        side: true,
        spd: waveSpeed(wave),
    }
}

// #12945 — THE TWO-PLAYER LAW (the original cabinet's alternating-turn rule,
// Jon's multiplayer reading): seat 1 plays until out of lives, then seat 2
// takes the same garden; when seat 2 is out the match ends and the higher
// banked score wins. A dead tie is a draw — the cabinet crowns nobody.
// Pure so centipedechek can pin it without a canvas.
export const matchWinner = (s1, s2) => (s1 === s2 ? 0 : s1 > s2 ? 1 : 2)
