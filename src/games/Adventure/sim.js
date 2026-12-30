// sim.js — the seeded engine of ADVENTURE (#1473 batch 18).
//
// Pre-port, the Feb shell's gameplay dice — dragon wander and the bat's
// course-change — rolled off the raw unseeded Math.random, and the title
// carried no seed, no report and no QA contract. This module extracts the
// whole simulation into one pure, seeded engine so Node audits can replay a
// world and the key/gate/dragon/win laws without a browser, and so `?seed=N`
// replays the exact world (mulberry32 via seedRng, #1473).
//
// Fidelity (Atari 2600 cartridge, Warren Robinett, 1993): an 18-room world —
// three color-coded castles with portcullis gates (touching a gate while
// carrying the matching key raises it, #2255; parking the key in front of it
// works too), blue and red labyrinths, walk-transitions;
// sword, bridge (partial wall-pass), magnet, the chalice; three dragons that
// wander their rooms, chase on sight, bite at close range and are slain by
// the sword within reach; the purple bat roams rooms and swaps items; win by
// carrying the chalice to the Gold Castle.
//
//
// HONESTY (score): the original cart has NO score counter and nothing here
// changes on-screen. `score` is a report-only progress metric — distinct
// items picked up this run (0..8) — so a filed report can pinpoint a run
// (Britannia's moons-visited precedent, #1473 batch 12). Restored in the
// #1545 polish pass: the magnet attracts nearby loose items (MAGNET_RANGE /
// MAGNET_PULL) and a slain dragon respawns to its lair (DRAGON_RESPAWN_TICKS).
// Restored in the #1551 polish pass: the bridge is PLACED on the wall it
// spans (a permanent, re-pickable crossing — the original bridge law, so the
// single bridge can no longer strand itself), and the gray dot + sealed-door
// rite opens the creator's room (see README "Honest gaps"). Restored in the
// #3441 never-dry stage: a hunting dragon aligned on the doorway follows the dot
// through a room warp (seam law) — the bite/slay is judged inside the new room.
// #3489 roam law closed the wanderer half (idle dragons cross seams on their own);
// #3552 tightened the follow box to exact sprite-rect overlap of the opening.

export const GW = 160  // Atari 2600 resolution (approx)
export const GH = 192
export const PLAYER_SPEED = 1.8
export const MAX_ITEMS = 8   // distinct item KINDS for score: sword, goldKey, blackKey, whiteKey, chalice, bridge, magnet, gray dot
// #3482: the sim carries 9 item INSTANCES — the duplicate chalice shares the
// 'chalice' kind, so the score ceiling stays 8 while the world holds 9 objects.
export const ITEM_INSTANCES = 9
// #3489 roam law: the cart's dragons wandered the whole world; rooms caged
// only the dot. An idle dragon keeps a steady heading and takes new course
// dice at the bat's rhythm (#1560 course-change law) — one roaming voice for
// the cart's two animals. DRAGON_BOX is its collision box (the seam law's
// admission box — #3552 admits a follower only when this rect overlaps the
// doorway rect — and the clamp bound [10, GW−20] the Feb shell already used).
export const WANDER_REROLL = 0.02  // per-tick chance an idle dragon picks a new course
export const DRAGON_BOX = 10
// The cart's classic variants crawl at speed 1: a wandering dragon drifts at
// half its hunt pace (the dot always outruns a wanderer; the hunt is the
// threat). Keeps the roam honest — every seam reachable — without turning
// every corridor into an unavoidable pass-by.
export const ROAM_SCALE = 0.5
// At an open doorway an idle dragon still has to decide to use it: one die
// per tick at the seam (the cart's dragons loitered in their keeps and
// wandered out on their own time). Rare but never zero — every room stays
// reachable, and the world never falls silent.
export const SEAM_CHANCE = 0.005

// Wall geometry shared by makeWalls() and the secret-door barrier rect.
export const WALL_T = 4      // wall thickness
export const SIDE_GAP_Y = 70 // side gap position
export const SIDE_GAP_H = 50 // side gap height

// Original-fidelity constants, restored in the #1545 polish pass. The magnet
// pulls nearby loose items toward the player while it is carried (in the 1993
// cart it is active loot-magnetism, not decoration), and a slain dragon returns
// to its lair after a delay (the original keeps the dragons in play rather than
// removing them for the whole run).
export const MAGNET_RANGE = 40          // attract radius (world units)
export const MAGNET_PULL = 1.5          // pull distance per tick
export const DRAGON_RESPAWN_TICKS = 300 // slain → back in play (~5 s at 60 fps)

// The two-way bat (#9527): the cart's bat could be CAUGHT — contact with the
// player takes it (the single button left collision as the only way), it keeps
// whatever it holds, and seeded dice let it break free (the squirm deadline is
// one roll at the catch, uniform in [0, 1/BAT_BREAK_FREE_P) — mean ~250 ticks,
// ~4 s of riding). Space releases it on the spot.
// And the bat could carry DRAGONS off: an unladen bat takes a live dragon on
// contact and drops it in the next room it crosses into on its own wings.
export const BAT_BREAK_FREE_P = 0.004
export const BAT_GRAB_COOLDOWN = 120 // a dropped dragon is immune for ~2 s (no instant re-grab)

// Gate-rite drop zone (#1572): the threshold in front of every portcullis
// where dropping the matching key opens the gate (key y < 60, x 40..120).
// Single source of truth for the rule, the affordance hint and the mat draw.
export const GATE_ZONE = { x: 40, y: 0, w: 80, h: 60 }

// #1588 juice windows. The 1993 cart redraws each room with a hard flash, its
// dragons snap their jaws while hunting, and the Enchanted Chalice is the one
// object worth a glint. These two constants are the ONE source of truth for
// both the sim's cosmetic signals and the shell's drawing, so the animation and
// the harness can never drift apart. Purely cosmetic — they feed no rule, no
// dice and never consume `rand`, so a pinned seed replays byte-identical.
export const CHEW_TICKS = 10       // a hunting maw alternates open/closed across this window
export const ROOM_WIPE_TICKS = 7  // length of the room-change flash (the cart's redraw)

// #1572 item 3 — the variant selector. The original cart boots to SELECT
// GAME with 30+ variants; the minimum honest slice is three:
//   V1 CLASSIC — the 1993 default: the tuned dragon pace, the fixed layout.
//   V2 FAST    — the same world, dragons at 1.5x pace (the hard cart).
//   V3 SHUFFLE — the classic world with the eight items re-homed by the
//     seeded stream. The lair law holds: a sentinel keeps its room, the
//     gated foyers keep their treasure, the sealed ??? room keeps its
//     secret — the open world is the shuffle pool, so every seed is
//     winnable by construction (proven by the adaptive route in
//     adventurecheck).
// V1 is the default: createSim(rand) is the classic world bit for bit, so
// the pin law (?seed=N) replays exactly what it always replayed.
export const VARIANTS = {
    1: { name: 'CLASSIC', dragonScale: 1, shuffle: false },
    2: { name: 'FAST', dragonScale: 1.5, shuffle: false },
    3: { name: 'SHUFFLE', dragonScale: 1, shuffle: true },
}
export const DEFAULT_VARIANT = 1

// Room IDs
export const R = {
    GOLD_CASTLE: 0,
    GOLD_FOYER: 1,
    OVERWORLD_1: 2,
    OVERWORLD_2: 3,
    OVERWORLD_3: 4,
    OVERWORLD_4: 5,
    OVERWORLD_5: 6,
    BLUE_LAB_1: 7,
    BLUE_LAB_2: 8,
    BLUE_LAB_3: 9,
    BLACK_CASTLE: 10,
    BLACK_FOYER: 11,
    RED_LAB_1: 12,
    RED_LAB_2: 13,
    WHITE_CASTLE: 14,
    WHITE_FOYER: 15,
    DRAGON_LAIR: 16,
    SECRET: 17,
    // #3482: the Blue Castle — the open keep off the blue labyrinth whose
    // treasure is the original's DUPLICATE chalice. No gate: the cart's blue
    // keep stands open, and either cup delivered to the Gold Castle wins.
    BLUE_CASTLE: 18,
}

// =============================================
// WALLS / ROOM DEFINITIONS
// =============================================
const GAP_L = 60   // top/bottom gap column — shared by makeWalls and the seam law (#3441)
const GAP_W = 40

const makeWalls = (openTop, openBot, openLeft, openRight) => {
    const walls = []
    const T = WALL_T
    const gapL = GAP_L
    const gapW = GAP_W
    const sideGapY = SIDE_GAP_Y
    const sideGapH = SIDE_GAP_H

    // Top wall
    if (!openTop) {
        walls.push({ x: 0, y: 0, w: GW, h: T })
    } else {
        walls.push({ x: 0, y: 0, w: gapL, h: T })
        walls.push({ x: gapL + gapW, y: 0, w: GW - gapL - gapW, h: T })
    }
    // Bottom wall (#2255: the second segment used to be pushed at x:0, so it
    // covered 0–100 twice and the bottom opening was x 60–160 while the top
    // gap sat at 60–100 — rooms never stacked and descending landed players
    // beside the next room's top gap instead of inside it.)
    if (!openBot) {
        walls.push({ x: 0, y: GH - T, w: GW, h: T })
    } else {
        walls.push({ x: 0, y: GH - T, w: gapL, h: T })
        walls.push({ x: gapL + gapW, y: GH - T, w: GW - gapL - gapW, h: T })
    }
    // Left wall
    if (!openLeft) {
        walls.push({ x: 0, y: 0, w: T, h: GH })
    } else {
        walls.push({ x: 0, y: 0, w: T, h: sideGapY })
        walls.push({ x: 0, y: sideGapY + sideGapH, w: T, h: GH - sideGapY - sideGapH })
    }
    // Right wall
    if (!openRight) {
        walls.push({ x: GW - T, y: 0, w: T, h: GH })
    } else {
        walls.push({ x: GW - T, y: 0, w: T, h: sideGapY })
        walls.push({ x: GW - T, y: sideGapY + sideGapH, w: T, h: GH - sideGapY - sideGapH })
    }
    return walls
}

const makeLabyrinthWalls = (variant, openRight = false) => {
    const base = makeWalls(true, true, false, openRight)
    // Add internal maze walls
    if (variant === 1) {
        base.push({ x: 30, y: 30, w: 4, h: 80 })
        base.push({ x: 30, y: 30, w: 60, h: 4 })
        base.push({ x: 90, y: 30, w: 4, h: 50 })
        base.push({ x: 60, y: 80, w: 70, h: 4 })
        base.push({ x: 126, y: 30, w: 4, h: 54 })
        base.push({ x: 30, y: 130, w: 100, h: 4 })
        base.push({ x: 60, y: 110, w: 4, h: 20 })
        base.push({ x: 90, y: 100, w: 4, h: 30 })
        base.push({ x: 30, y: 155, w: 40, h: 4 })
        base.push({ x: 100, y: 150, w: 30, h: 4 })
    } else if (variant === 2) {
        base.push({ x: 20, y: 40, w: 4, h: 110 })
        base.push({ x: 20, y: 40, w: 50, h: 4 })
        base.push({ x: 70, y: 40, w: 4, h: 40 })
        base.push({ x: 40, y: 80, w: 30, h: 4 })
        base.push({ x: 40, y: 80, w: 4, h: 50 })
        base.push({ x: 90, y: 30, w: 4, h: 130 })
        base.push({ x: 90, y: 60, w: 50, h: 4 })
        base.push({ x: 110, y: 90, w: 4, h: 60 })
        base.push({ x: 110, y: 90, w: 30, h: 4 })
        base.push({ x: 60, y: 130, w: 30, h: 4 })
        base.push({ x: 120, y: 140, w: 4, h: 40 })
    } else {
        base.push({ x: 30, y: 50, w: 100, h: 4 })
        base.push({ x: 30, y: 50, w: 4, h: 60 })
        base.push({ x: 126, y: 50, w: 4, h: 60 })
        base.push({ x: 50, y: 80, w: 60, h: 4 })
        base.push({ x: 50, y: 80, w: 4, h: 40 })
        base.push({ x: 106, y: 80, w: 4, h: 40 })
        base.push({ x: 70, y: 100, w: 20, h: 4 })
        base.push({ x: 30, y: 130, w: 100, h: 4 })
        base.push({ x: 60, y: 150, w: 4, h: 30 })
        base.push({ x: 96, y: 150, w: 4, h: 30 })
    }
    return base
}

// Colors (Atari 2600 palette) — shared with the shell's drawing.
export const COLORS = {
    black: '#000000',
    yellow: '#ffff00',    // gold castle / chalice
    gold: '#c8a000',
    tan: '#e8a060',
    green: '#00a800',
    darkGreen: '#005800',
    red: '#d03030',
    darkRed: '#881818',
    blue: '#3030d0',
    darkBlue: '#181888',
    purple: '#a848a8',
    orange: '#e87000',
    grey: '#888888',
    white: '#ffffff',
    cyan: '#00e8e8',
}

export const ROOMS = [
    // 0: Gold Castle (exterior/gate). Gate rooms get a top GAP that the
    // gate rect (56,0,48,30) blocks while closed (#1473 b18 fix: a full-width
    // solid top made every foyer permanently unreachable — the single bridge
    // cannot be in two places, so the chalice could never come home).
    { id: R.GOLD_CASTLE, name: 'Gold Castle', bg: COLORS.gold, walls: makeWalls(true, true, false, false), gate: true, gateColor: COLORS.yellow, gateKey: 'goldKey' },
    // 1: Gold Foyer (inside gold castle)
    { id: R.GOLD_FOYER, name: 'Gold Foyer', bg: '#484800', walls: makeWalls(true, false, false, false) },
    // 2-6: Overworld rooms (open areas)
    { id: R.OVERWORLD_1, name: 'Overworld', bg: COLORS.darkGreen, walls: makeWalls(true, true, true, true) },
    { id: R.OVERWORLD_2, name: 'Overworld', bg: COLORS.green, walls: makeWalls(true, true, true, true) },
    { id: R.OVERWORLD_3, name: 'Overworld', bg: COLORS.darkGreen, walls: makeWalls(true, true, true, true) },
    // #2255: OW4's left and OW5's right were SOLID walls on sides that EXITS
    // declares — walking in from the neighbour worked, walking back was
    // blocked by the wall before the transition could fire (one-way doors).
    { id: R.OVERWORLD_4, name: 'Overworld', bg: COLORS.green, walls: makeWalls(true, true, true, true) },
    { id: R.OVERWORLD_5, name: 'Overworld', bg: COLORS.darkGreen, walls: makeWalls(true, true, true, true) },
    // 7-9: Blue Labyrinth
    // (#2255) BLUE_LAB_1 opens right: EXITS[OVERWORLD_5].left leads INTO it,
    // so the return side must exist or OW5's left door is one-way.
    { id: R.BLUE_LAB_1, name: 'Blue Labyrinth', bg: COLORS.darkBlue, walls: makeLabyrinthWalls(1, true) },
    // #3482: LAB_2 opens east into the Blue Castle — the original's open keep
    // sits right beside the blue catacombs. The east pocket (rows y64–90 past
    // the x90 pillar, down the x141–156 column) keeps the side-gap lane
    // y70–120 walkable from inside the maze, and the castle answers with an
    // open left wall, so the door is two-way (#2255 law).
    { id: R.BLUE_LAB_2, name: 'Blue Labyrinth', bg: '#101060', walls: makeLabyrinthWalls(2, true) },
    { id: R.BLUE_LAB_3, name: 'Blue Labyrinth', bg: COLORS.darkBlue, walls: makeLabyrinthWalls(3) },
    // 10: Black Castle
    { id: R.BLACK_CASTLE, name: 'Black Castle', bg: '#282828', walls: makeWalls(true, true, false, false), gate: true, gateColor: '#555555', gateKey: 'blackKey' },
    // 11: Black Foyer — the solid floor with the declared down exit is the
    // BRIDGE DOOR by design (#1551): the floor is stone until you push the
    // bridge through it. (A declared exit on a solid side is a one-way bug
    // only when no mechanic can open that side — this one can.)
    { id: R.BLACK_FOYER, name: 'Black Foyer', bg: '#181818', walls: makeWalls(true, false, false, false) },
    // 12-13: Red Labyrinth (inside black castle area)
    { id: R.RED_LAB_1, name: 'Red Maze', bg: COLORS.darkRed, walls: makeLabyrinthWalls(1) },
    { id: R.RED_LAB_2, name: 'Red Maze', bg: '#601010', walls: makeLabyrinthWalls(2) },
    // 14: White Castle
    { id: R.WHITE_CASTLE, name: 'White Castle', bg: '#c0c0c0', walls: makeWalls(true, true, false, false), gate: true, gateColor: '#ffffff', gateKey: 'whiteKey' },
    // 15: White Foyer
    { id: R.WHITE_FOYER, name: 'White Foyer', bg: '#a0a0a0', walls: makeWalls(true, false, false, false) },
    // 16: Dragon Lair
    { id: R.DRAGON_LAIR, name: 'Dragon Lair', bg: '#300030', walls: makeWalls(true, false, true, false) },
    // 17: Secret room — the creator's room behind the sealed door
    // (the original easter egg; the door opens via the dot rite)
    // (#2255) the gap is on the RIGHT — it faces the Dragon Lair, where the
    // sealed-door barrier lives. It used to be carved on the left while
    // EXITS declared right, so the easter-egg room was a one-way trap.
    { id: R.SECRET, name: '???', bg: '#000000', walls: makeWalls(false, false, false, true) },
    // #3482: the Blue Castle — open keep (no gate, no foyer: the cart's blue
    // keep has nothing to lock). Its left wall carries the side-gap door into
    // Blue Labyrinth 2; the treasure is the duplicate chalice (see
    // ITEM_TEMPLATES), pinned here exactly as the cartridge record sits it.
    { id: R.BLUE_CASTLE, name: 'Blue Castle', bg: COLORS.blue, walls: makeWalls(false, false, true, false) },
]

// Room connectivity: exits[roomId] = { up, down, left, right }
export const EXITS = {}
EXITS[R.GOLD_CASTLE] =  { up: -1, down: R.OVERWORLD_1, left: -1, right: -1 }
EXITS[R.GOLD_FOYER] =   { up: -1, down: -1, left: -1, right: -1 }  // only accessible through gate
EXITS[R.OVERWORLD_1] =  { up: R.GOLD_CASTLE, down: R.OVERWORLD_2, left: R.OVERWORLD_5, right: R.OVERWORLD_4 }
EXITS[R.OVERWORLD_2] =  { up: R.OVERWORLD_1, down: R.OVERWORLD_3, left: R.BLUE_LAB_1, right: R.OVERWORLD_4 }
EXITS[R.OVERWORLD_3] =  { up: R.OVERWORLD_2, down: R.BLACK_CASTLE, left: R.BLUE_LAB_3, right: R.OVERWORLD_4 }
EXITS[R.OVERWORLD_4] =  { up: R.OVERWORLD_1, down: R.OVERWORLD_3, left: R.OVERWORLD_2, right: R.WHITE_CASTLE }
EXITS[R.OVERWORLD_5] =  { up: R.OVERWORLD_1, down: R.DRAGON_LAIR, left: R.BLUE_LAB_1, right: R.OVERWORLD_1 }
EXITS[R.BLUE_LAB_1] =   { up: R.OVERWORLD_2, down: R.BLUE_LAB_2, left: -1, right: R.OVERWORLD_5 }
// #3482: Blue Lab 2 opens east into the Blue Castle; the castle answers west.
EXITS[R.BLUE_LAB_2] =   { up: R.BLUE_LAB_1, down: R.BLUE_LAB_3, left: -1, right: R.BLUE_CASTLE }
EXITS[R.BLUE_CASTLE] =  { up: -1, down: -1, left: R.BLUE_LAB_2, right: -1 }
EXITS[R.BLUE_LAB_3] =   { up: R.BLUE_LAB_2, down: R.OVERWORLD_3, left: -1, right: -1 }
EXITS[R.BLACK_CASTLE] = { up: -1, down: R.OVERWORLD_3, left: -1, right: -1 }
EXITS[R.BLACK_FOYER] =  { up: -1, down: R.RED_LAB_1, left: -1, right: -1 }
EXITS[R.RED_LAB_1] =    { up: R.BLACK_FOYER, down: R.RED_LAB_2, left: -1, right: -1 }
EXITS[R.RED_LAB_2] =    { up: R.RED_LAB_1, down: R.BLACK_FOYER, left: -1, right: -1 }
EXITS[R.WHITE_CASTLE] = { up: -1, down: R.OVERWORLD_4, left: -1, right: -1 }
EXITS[R.WHITE_FOYER] =  { up: R.WHITE_CASTLE, down: -1, left: -1, right: -1 }
EXITS[R.DRAGON_LAIR] =  { up: R.OVERWORLD_5, down: -1, left: R.SECRET, right: -1 }
EXITS[R.SECRET] =       { up: -1, down: -1, left: -1, right: R.DRAGON_LAIR }

// Castle inside connections (through gate)
export const CASTLE_INSIDES = {
    [R.GOLD_CASTLE]: R.GOLD_FOYER,
    [R.BLACK_CASTLE]: R.BLACK_FOYER,
    [R.WHITE_CASTLE]: R.WHITE_FOYER,
}
// Foyer connectivity (declared inline above for readability):
EXITS[R.GOLD_FOYER].up = R.GOLD_CASTLE
EXITS[R.BLACK_FOYER].up = R.BLACK_CASTLE
EXITS[R.BLACK_FOYER].down = R.RED_LAB_1
EXITS[R.WHITE_FOYER].up = R.WHITE_CASTLE

// Fresh per-run entity tables (the run never mutates these templates).
const ITEM_TEMPLATES = [
    { id: 'sword', name: 'Sword', room: R.GOLD_FOYER, x: 80, y: 100, w: 6, h: 20, color: COLORS.yellow },
    { id: 'goldKey', name: 'Gold Key', room: R.OVERWORLD_4, x: 120, y: 90, w: 8, h: 14, color: COLORS.yellow },
    { id: 'blackKey', name: 'Black Key', room: R.BLUE_LAB_2, x: 70, y: 100, w: 8, h: 14, color: '#555555' },
    { id: 'whiteKey', name: 'White Key', room: R.RED_LAB_1, x: 60, y: 80, w: 8, h: 14, color: COLORS.white },
    { id: 'chalice', name: 'Chalice', kind: 'chalice', room: R.WHITE_FOYER, x: 80, y: 100, w: 10, h: 16, color: COLORS.gold },
    // #3482: the duplicate chalice — the cart keeps a second Enchanted Grail
    // in the Blue Castle. Same item, same laws (magnet, bat, sparkle, and it
    // wins at the Gold Castle too); `pin` keeps it at home: the cartridge
    // record sits it in the blue keep, so the V3 shuffle must not re-home it,
    // and scoring counts the KIND once — the distinct-items honesty stays 0..8.
    { id: 'chalice2', name: 'Chalice', kind: 'chalice', room: R.BLUE_CASTLE, x: 80, y: 100, w: 10, h: 16, color: COLORS.gold, pin: true },
    { id: 'bridge', name: 'Bridge', room: R.OVERWORLD_2, x: 100, y: 80, w: 28, h: 6, color: COLORS.purple },
    { id: 'magnet', name: 'Magnet', room: R.BLACK_FOYER, x: 80, y: 90, w: 10, h: 12, color: COLORS.white },
    // The gray dot (original easter egg): a one-pixel object sealed along the
    // south wall of the bridge-only room — in the original, the Black
    // Castle's sealed catacombs chamber. It is not attracted by the magnet,
    // unlike all other inanimate objects (noMagnet).
    { id: 'dot', name: 'Gray Dot', room: R.RED_LAB_1, x: 30, y: GH - 5, w: 1, h: 1, color: COLORS.grey, noMagnet: true },
]

const DRAGON_TEMPLATES = [
    // #12494: the manual's BAD MAGIC posts — "Grundle, the Green Dragon,
    // guards the Magnet, the Bridge, and the Black Key. Rhindle, the Red
    // Dragon, guards the White Key." And Yorgle guards the Enchanted Chalice
    // "when not guarding" him he roams: his post is the chalice, dynamic.
    { id: 'yorgle', name: 'Yorgle', room: R.BLUE_LAB_1, x: 80, y: 60, color: COLORS.yellow, speed: 0.6, fleesFrom: 'goldKey', guards: ['chalice'] },
    { id: 'grundle', name: 'Grundle', room: R.RED_LAB_2, x: 80, y: 90, color: COLORS.green, speed: 0.8, fleesFrom: null, guards: ['magnet', 'bridge', 'blackKey'] },
    { id: 'rhindle', name: 'Rhindle', room: R.DRAGON_LAIR, x: 80, y: 80, color: COLORS.red, speed: 1.0, fleesFrom: null, guards: ['whiteKey', 'chalice'] },
]

// The guard law (manual): "The term *guard* means that the dragon never
// leaves a room containing that object" — and the cart's movement routine
// stops an entity on its target's coordinates, so a guardian sits on top of
// its object (#12494). Floor only: an object in the hand, in the bat's claws
// or riding a caught bat is not in the room, so the bat, the magnet and the
// hand all still move the world and release the anchor.
const guardTarget = (sim, dragon) => {
    if (!dragon.guards) return null
    let best = null
    let bd = Infinity
    for (const it of sim.items) {
        if (it.carried || it.room !== dragon.room) continue
        if (!dragon.guards.includes(it.kind || it.id)) continue
        const dx = it.x - dragon.x
        const dy = it.y - dragon.y
        const dd = dx * dx + dy * dy
        if (dd < bd) { bd = dd; best = it }
    }
    return best
}

const rectsOverlap = (ax, ay, aw, ah, bx, by, bw, bh) => {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by
}

// rand is a () => [0,1) stream; the shell injects seedRng(seed) at the human
// start site (#1473). This module stays import-free so Node audits can load it
// directly (Rogue/Defender sim precedent) — pass seedRng from gameContract.
// =============================================

// V3: re-home the eight items on the seeded stream. The pool is the open
// world — never the sealed ??? room (nothing can get in until the rite),
// a sentinel's lair (the lair law: the dragon guards its room), or a gated
// foyer (the gate rite, not the shuffle, must unlock the treasure). A
// template point that sits clear in the new room is kept; otherwise the
// first clear spot on a fixed scan (no extra dice — determinism holds).
const homeItems = (items, rand) => {
    const foyers = new Set(Object.values(CASTLE_INSIDES))
    const lairs = new Set(DRAGON_TEMPLATES.map((d) => d.room))
    // #3524: the Red Maze lies behind the black gate AND the bridge gap — it
    // is not open country either, so nothing may be dealt there. The rule the
    // shuffle must honour is that every item stays reachable: seeds 21/22 dealt
    // the BRIDGE itself into Red Maze 1, a room no law can then enter — no
    // walk, no bat trade (the swap needs the player in the room). The pool is
    // rooms the player can always reach; locked cells are out exactly like the
    // foyers, the lairs and the seal. White Castle's foyer is already covered
    // by `foyers`, and Red Maze 2 is a dragon lair.
    const redMaze = new Set([R.RED_LAB_1, R.RED_LAB_2])
    // #3482: the Blue Castle is dealt out like a foyer is not — it is the
    // duplicate chalice's home, and pinned items take no dice (the V3 stream
    // for everything else is untouched: same seeds, same placements as before).
    const pool = ROOMS.map((rm) => rm.id).filter((id) => id !== R.SECRET && id !== R.BLUE_CASTLE && !foyers.has(id) && !lairs.has(id) && !redMaze.has(id))
    const inWall = (room, x, y, w, h) => room.walls.some((wl) =>
        x < wl.x + wl.w && x + w > wl.x && y < wl.y + wl.h && y + h > wl.y)
    for (const item of items) {
        if (item.pin) continue // #3482: pinned treasure stays at home — and consumes no dice
        item.room = pool[Math.floor(rand() * pool.length)]
        if (inWall(ROOMS[item.room], item.x, item.y, item.w, item.h)) {
            for (let y = 120; y <= 160; y += 10) {
                let placed = false
                for (let x = 40; x <= 120 && !placed; x += 10) {
                    if (!inWall(ROOMS[item.room], x, y, item.w, item.h)) { item.x = x; item.y = y; placed = true }
                }
                if (placed) break
            }
        }
    }
}

export function createSim(rand, variant = DEFAULT_VARIANT) {
    if (typeof rand !== 'function') throw new Error('createSim needs a [0,1) rand stream')
    const spec = VARIANTS[variant]
    if (!spec) throw new Error(`unknown variant ${variant}`)
    const items = ITEM_TEMPLATES.map((t) => ({ ...t, carried: false }))
    if (spec.shuffle) homeItems(items, rand)

    const sim = {
        tick: 0,
        variant,
        score: 0,               // distinct items picked up this run (0..7), report-only
        won: false,
        dead: false,
        deathTimer: 0,
        room: R.GOLD_CASTLE,
        carrying: null,
        player: { x: 80, y: 150, w: 6, h: 10 },
        gateOpen: { goldKey: false, blackKey: false, whiteKey: false },
        items,
        dragons: DRAGON_TEMPLATES.map((t, i) => ({
            ...t, speed: t.speed * spec.dragonScale, alive: true, mouthOpen: false,
            carried: false, grabCd: 0,
            homeRoom: t.room, homeX: t.x, homeY: t.y, respawnAt: Infinity,
            // #3489: the first wander course — golden-angle spread, deterministic,
            // zero dice (the course dice below own the randomness).
            wx: Math.cos(i * 2.39996), wy: Math.sin(i * 2.39996),
            // #3545: last tick's APPLIED movement, the sprite's heading read.
            // Pure bookkeeping: no rule reads it, it consumes no dice.
            hx: 0, hy: 0,
        })),
        bat: { room: R.OVERWORLD_3, x: 90, y: 50, vx: 1.5, vy: 0.8, carrying: null, swapTimer: 0, held: false, dragon: null, breakAt: 0 },
        pickedUp: {},
        events: [],            // one-tick sound events, drained by the shell
        // Placed-bridge crossings ("roomId:side"), permanent for the run:
        // the original bridge stays on the wall it spans and keeps the
        // crossing open (re-pickable, never stranded — #1551).
        bridged: new Set(),
        // The secret door (Dragon Lair <-> ???) is sealed until the dot rite.
        secretOpen: false,
        // #1572 gate-rite affordance: the id of the key whose gate the player
        // can open right now by dropping it (standing at the threshold of the
        // matching closed gate carrying it). Pure output — it feeds neither
        // the rules nor the dice; the renderer glints the mat from it.
        afford: null,
        // #1588 juice signals — cosmetic, pure output derived from state + tick.
        // None of these feed a rule or consume `rand`, so a pinned seed replays
        // byte-identical, and stateHash (which ignores them) still tracks only
        // the gameplay. The shell animates the maw, the carried-chalice glint
        // and the room-change flash from these; adventurecheck proves each one
        // fires ONLY in its own state (and a mutant that strips it turns red).
        chew: false,       // a live dragon hunts with an open maw in the player's room, on a chew frame
        sparkle: false,    // the Enchanted Chalice is being carried (worth a glint in hand)
        wipe: false,       // a room-change flash is sweeping this tick
        wipeAt: -999,      // tick of the last room change (wipe covers wipeAt..wipeAt+ROOM_WIPE_TICKS)
        breathe: false,    // the player dot breathes (2-frame cosmetic pulse — hitbox unchanged)
        prevRoom: R.GOLD_CASTLE, // room last tick, so no wipe fires on the opening draw
    }

    // Which side of the room a wall rect belongs to (null for interior maze
    // walls). A side is passable for the whole run once a bridge is placed
    // there (the coarse port spans the full side, like its wall-pass).
    const wallSide = (wall) => (wall.y === 0 ? 'up'
        : wall.y + wall.h === GH ? 'down'
        : wall.x === 0 ? 'left'
        : wall.x + wall.w === GW ? 'right' : null)

    const collidesWithWalls = (room, x, y, w, h) => {
        for (const wall of room.walls) {
            if (sim.bridged.has(`${room.id}:${wallSide(wall)}`)) continue
            if (rectsOverlap(x, y, w, h, wall.x, wall.y, wall.w, wall.h)) {
                return true
            }
        }
        // Check gate
        if (room.gate && !sim.gateOpen[room.gateKey]) {
            // Gate blocks the top opening
            if (rectsOverlap(x, y, w, h, 56, 0, 48, 30)) {
                return true
            }
        }
        // The secret door: the sealed barrier the original easter egg
        // requires — it holds until the dot rite opens it.
        if (!sim.secretOpen) {
            if (room.id === R.DRAGON_LAIR && rectsOverlap(x, y, w, h, 0, SIDE_GAP_Y, WALL_T, SIDE_GAP_H)) {
                return true
            }
            if (room.id === R.SECRET && rectsOverlap(x, y, w, h, GW - WALL_T, SIDE_GAP_Y, WALL_T, SIDE_GAP_H)) {
                return true
            }
        }
        return false
    }

    const REV = { up: 'down', down: 'up', left: 'right', right: 'left' }
    const sideIsSolid = (room, dir) => room.walls.some((wl) => dir === 'up'
        ? wl.y === 0 && wl.w === GW
        : dir === 'down' ? wl.y + wl.h === GH && wl.w === GW
        : dir === 'left' ? wl.x === 0 && wl.h === GH
        : wl.x + wl.w === GW && wl.h === GH)

    // The original bridge law (cartridge record): the bridge stays on the
    // wall it is pushed into and the crossing stays open for the rest of the
    // run. Without this, the single bridge strands itself past the wall it
    // just crossed (#1551). Called BEFORE the room changes, so `sim.room` is
    // still the wall's own room.
    const placeBridgeAt = (dir, toRoom) => {
        if (sim.carrying !== 'bridge' || !sideIsSolid(ROOMS[sim.room], dir)) return
        const from = sim.room
        const item = sim.items.find((i) => i.id === 'bridge')
        item.carried = false
        sim.carrying = null
        item.room = from
        if (dir === 'up') { item.x = sim.player.x - 14; item.y = WALL_T }
        else if (dir === 'down') { item.x = sim.player.x - 14; item.y = GH - WALL_T - 6 }
        else if (dir === 'left') { item.x = WALL_T; item.y = sim.player.y - 14 }
        else { item.x = GW - WALL_T - 6; item.y = sim.player.y - 14 }
        sim.bridged.add(`${from}:${dir}`)
        if (toRoom >= 0) sim.bridged.add(`${toRoom}:${REV[dir]}`)
        sim.events.push('bridge')
    }

    // #1556 soft-lock fix: room warps land without collision checks, and the
    // Black Castle approach from OW3 drops the player at y=8 — inside the
    // closed gate's rect (56,0,48,30), where every direction collides and the
    // run is pinned forever (repro: OW3 x=80 walk down, blackKey still in the
    // lab). The original never traps the dot: nudge a wedged landing down
    // until it is clear of the obstruction, so the player can walk back out.
    const dewedge = () => {
        const rm = ROOMS[sim.room]
        for (let i = 0; i < 24 && collidesWithWalls(rm, sim.player.x, sim.player.y, sim.player.w, sim.player.h); i++) {
            sim.player.y += 2
        }
    }

    const tryTransition = () => {
        const room = ROOMS[sim.room]
        const ex = EXITS[sim.room]
        if (!ex) return
        const from = sim.room

        // #3441 — DRAGONS FOLLOW THROUGH THE DOOR (seam law). Rooms cage the dot,
        // not the dragons: 1979 chase did not stop at the room line, and a dragon
        // at your heels when you slipped through a doorway came through with you,
        // bite landing inside the new room. When the dot warps A→B through a seam,
        // every living dragon left in A that is (a) actively hunting (jaw open —
        // the port's own <30 px sight law, so idle wanderers never self-leave a
        // room) and (b) ON the doorway enters B through that same doorway at the
        // mirror entry point. (b) is #3552's exact sprite-rect law: the 2600 knew
        // only hardware sprite-rect overlap, so a follower is admitted when its
        // DRAGON_BOX body rect genuinely overlaps the door opening (gap span
        // GAP_L..GAP_L+GAP_W / SIDE_GAP_Y..+H) — the anchor may sit outside the
        // span as long as the body reaches into it, but a body that merely touches
        // or stands beside the opening stays behind: walls stay walls. (The first
        // cut used gap ± DRAGON_FOLLOW_SLACK, an anchor box that let dragons up to
        // 10 px clear of the doorway phase through the stone beside it.)
        // No barrier re-check: a seam the dot just crossed is passable for the run
        // by every law this port owns (portcullis, sealed door and stone floor all
        // open run-wide). Arithmetic only — no dice.
        const seamFollow = (to, dir) => {
            for (const d of sim.dragons) {
                if (!d.alive || d.room !== from || !d.mouthOpen) continue
                if (guardTarget(sim, d)) continue // #12494: a guardian never follows through the seam
                if (dir === 'up' || dir === 'down') {
                    if (d.x >= GAP_L + GAP_W || d.x + DRAGON_BOX <= GAP_L) continue
                    d.room = to
                    d.y = dir === 'up' ? GH - 20 : 10
                } else {
                    if (d.y >= SIDE_GAP_Y + SIDE_GAP_H || d.y + DRAGON_BOX <= SIDE_GAP_Y) continue
                    d.room = to
                    d.x = dir === 'left' ? GW - 20 : 10
                }
                d.x = Math.max(10, Math.min(GW - 20, d.x))
                d.y = Math.max(10, Math.min(GH - 20, d.y))
            }
        }

        // Top exit
        if (sim.player.y < 0) {
            // Castle: going up through gate enters foyer
            if (room.gate && sim.gateOpen[room.gateKey] && CASTLE_INSIDES[sim.room] !== undefined) {
                placeBridgeAt('up', CASTLE_INSIDES[sim.room])
                sim.room = CASTLE_INSIDES[sim.room]
                sim.player.y = GH - sim.player.h - 8
                dewedge()
                seamFollow(sim.room, 'up')
                return
            }
            if (ex.up >= 0) {
                placeBridgeAt('up', ex.up)
                sim.room = ex.up
                sim.player.y = GH - sim.player.h - 8
                dewedge()
                seamFollow(sim.room, 'up')
            } else {
                sim.player.y = 0
            }
        }
        // Bottom exit
        if (sim.player.y + sim.player.h > GH) {
            if (ex.down >= 0) {
                placeBridgeAt('down', ex.down)
                sim.room = ex.down
                sim.player.y = 8
                dewedge()
                seamFollow(sim.room, 'down')
            } else {
                sim.player.y = GH - sim.player.h
            }
        }
        // Left exit
        if (sim.player.x < 0) {
            if (ex.left >= 0) {
                placeBridgeAt('left', ex.left)
                sim.room = ex.left
                sim.player.x = GW - sim.player.w - 8
                dewedge()
                seamFollow(sim.room, 'left')
            } else {
                sim.player.x = 0
            }
        }
        // Right exit
        if (sim.player.x + sim.player.w > GW) {
            if (ex.right >= 0) {
                placeBridgeAt('right', ex.right)
                sim.room = ex.right
                sim.player.x = 8
                dewedge()
                seamFollow(sim.room, 'right')
            } else {
                sim.player.x = GW - sim.player.w
            }
        }
    }

    // Advance exactly one tick. input = { dx, dy, drop } — dx/dy are the
    // analog velocity request (keys give ±PLAYER_SPEED; the attract AI gives
    // slower floats), drop is the Space edge.
    sim.step = (input) => {
        const dx = input && input.dx ? input.dx : 0
        const dy = input && input.dy ? input.dy : 0
        if (sim.won || (sim.dead && sim.deathTimer <= 0)) return
        sim.tick++

        if (sim.dead) {
            sim.deathTimer--
            sim.afford = null
            return
        }

        const { player } = sim

        // ---- PLAYER MOVEMENT ----
        const room = ROOMS[sim.room]

        // Try X movement
        const newX = player.x + dx
        if (!collidesWithWalls(room, newX, player.y, player.w, player.h)) {
            player.x = newX
        }
        // Try Y movement
        const newY = player.y + dy
        if (!collidesWithWalls(room, player.x, newY, player.w, player.h)) {
            player.y = newY
        }

        // Bridge: allows passing through walls
        if (sim.carrying === 'bridge') {
            player.x += dx * 0.3  // partial wall pass
            player.y += dy * 0.3
        }

        // Room transitions
        tryTransition()

        // ---- ITEM DROP (Space) ----
        if (input && input.drop && sim.carrying) {
            const item = sim.items.find((i) => i.id === sim.carrying)
            if (item) {
                item.carried = false
                item.room = sim.room
                item.x = player.x
                item.y = player.y + player.h + 2
            }
            sim.carrying = null
        }

        // Carried item follows player
        if (sim.carrying) {
            const item = sim.items.find((i) => i.id === sim.carrying)
            if (item) {
                item.room = sim.room
                item.x = player.x
                item.y = player.y + player.h
            }
        }

        // ---- MAGNET ATTRACT (original: pulls nearby loose items to the player) ----
        // The magnet is carried like any item, but while it is held every loose
        // item in the same room within range drifts toward the player (the slot
        // is full, so nothing is auto-picked up until the magnet is dropped).
        if (sim.carrying === 'magnet') {
            for (const item of sim.items) {
                // The original: the dot is not attracted to the magnet,
                // unlike all other inanimate objects.
                if (item.room === sim.room && !item.carried && !item.noMagnet) {
                    const adx = player.x - item.x
                    const ady = player.y - item.y
                    const adist = Math.sqrt(adx * adx + ady * ady)
                    if (adist > 0.5 && adist < MAGNET_RANGE) {
                        item.x += (adx / adist) * MAGNET_PULL
                        item.y += (ady / adist) * MAGNET_PULL
                    }
                }
            }
        }

        // ---- ITEM PICKUP ----
        if (!sim.carrying) {
            for (const item of sim.items) {
                if (item.room === sim.room && !item.carried) {
                    if (rectsOverlap(player.x, player.y, player.w, player.h,
                        item.x, item.y, item.w, item.h)) {
                        sim.carrying = item.id
                        item.carried = true
                        sim.events.push('pickup')
                        // #3482: score counts distinct ITEMS, not instances —
                        // both chalices are the same kind, the second cup's
                        // pickup adds no point (the 0..8 honesty is unchanged).
                        const pk = item.kind || item.id
                        if (!sim.pickedUp[pk]) {
                            sim.pickedUp[pk] = 1
                            sim.score++
                        }
                        break
                    }
                }
            }
        }

        // ---- GATE LOGIC ----
        for (const rm of ROOMS) {
            if (rm.gate) {
                const key = sim.items.find((i) => i.id === rm.gateKey)
                if (key && key.room === rm.id && !key.carried && !sim.gateOpen[rm.gateKey]) {
                    // Key is in the castle room — check if near gate area
                    if (key.y < GATE_ZONE.y + GATE_ZONE.h && key.x > GATE_ZONE.x && key.x < GATE_ZONE.x + GATE_ZONE.w) {
                        sim.gateOpen[rm.gateKey] = true
                        sim.events.push('gate')
                    }
                }
            }
        }

        // ---- GATE-RITE AFFORDANCE (#1572) ----
        // Teach the verb without a manual: while carrying a castle's matching
        // key and standing at its threshold (the drop zone, below the closed
        // portcullis), the mat glints — the drop that opens the gate is one
        // Space away. Dropped/open/wrong-key/outside gives no hint.
        sim.afford = null
        const gateRoom = ROOMS[sim.room]
        if (gateRoom.gate && !sim.gateOpen[gateRoom.gateKey] && sim.carrying === gateRoom.gateKey
            && player.y < GATE_ZONE.y + GATE_ZONE.h
            && player.x + player.w > GATE_ZONE.x && player.x < GATE_ZONE.x + GATE_ZONE.w) {
            sim.afford = gateRoom.gateKey
            // #2255 fidelity: the 1993 cart raises the portcullis the moment
            // the dot touches it WITH THE KEY IN HAND — no drop asked. The
            // drop rite above stays valid (parking the key still opens it, the
            // glint still teaches it), but a newcomer who walks the key up to
            // the gate now walks THROUGH it, key still in hand. Computed after
            // the affordance so the mat gets its last glint on this tick.
            sim.gateOpen[gateRoom.gateKey] = true
            sim.events.push('gate')
        }

        // ---- SECRET DOOR RITE (original easter egg) ----
        // The original: bring the gray dot — with two or more other objects
        // in the room (carried one at a time, dropped in place) — to the end
        // of the corridor by the sealed door; the barrier blinks and the
        // player pushes through to the creator's room. Here the sealed door
        // is the Dragon Lair's left wall; the door stays open for the run.
        if (!sim.secretOpen && sim.room === R.DRAGON_LAIR && sim.carrying === 'dot' && player.x < 24) {
            const others = sim.items.filter((i) => i.id !== 'dot' && i.room === sim.room && !i.carried).length
            if (others >= 2) {
                sim.secretOpen = true
                sim.events.push('secret')
            }
        }

        // ---- DRAGON AI ----
        for (const dragon of sim.dragons) {
            if (dragon.grabCd > 0) dragon.grabCd--
            // In the bat's claws (#9527): inert — no chase, no bite, no flee,
            // it simply rides the bat to wherever the bat is going.
            if (dragon.carried) continue
            if (!dragon.alive) {
                // Original: a slain dragon returns to its lair after a delay.
                if (sim.tick >= dragon.respawnAt) {
                    dragon.alive = true
                    dragon.room = dragon.homeRoom
                    dragon.x = dragon.homeX
                    dragon.y = dragon.homeY
                    dragon.mouthOpen = false
                } else continue
            }

            if (dragon.room === sim.room) {
                // Chase player
                const ddx = player.x - dragon.x
                const ddy = player.y - dragon.y
                const dist = Math.sqrt(ddx * ddx + ddy * ddy)

                // Check if player has sword
                if (sim.carrying === 'sword' && dist < 14) {
                    // Slay the dragon! (it respawns to its lair after the delay)
                    dragon.alive = false
                    dragon.respawnAt = sim.tick + DRAGON_RESPAWN_TICKS
                    sim.events.push('slay')
                    continue
                }

                // Flee from feared items — #9665: the sword is feared by
                // ALL dragons. The cart's difficulty switch had a setting
                // under which the dragons fled a sword-bearing player; this
                // port folded the switch axis away (VARIANTS carry pace,
                // layout and shuffle only — #1572), so the fear law ships
                // as default dragon behavior. The slay law above fires
                // first (blade range 14; PLAYER_SPEED 1.8 outruns every
                // dragon — 0.6/0.8/1.0, ×1.5 on V2 FAST), so a cornered
                // dragon still dies and the sword keeps its purpose. The
                // item-specific fear (Yorgle ← the gold key) is untouched,
                // and the flee branch consumes no dice: the seeded stream
                // is intact and every ?seed=N world still replays.
                const hox = dragon.x, hoy = dragon.y
                const feared = sim.carrying === 'sword'
                    || (dragon.fleesFrom && sim.carrying === dragon.fleesFrom)
                if (feared) {
                    dragon.x -= (ddx / (dist || 1)) * dragon.speed
                    dragon.y -= (ddy / (dist || 1)) * dragon.speed
                } else if (dist > 8) {
                    dragon.x += (ddx / (dist || 1)) * dragon.speed
                    dragon.y += (ddy / (dist || 1)) * dragon.speed

                    // Open mouth when close
                    dragon.mouthOpen = dist < 30
                }
                // #3545: same applied-movement record as the roam branch — a
                // hunter turns to face its chase, a fleeing dragon faces off.
                dragon.hx = dragon.x - hox
                dragon.hy = dragon.y - hoy

                // Bite! — kill player
                if (dist < 8 && dragon.mouthOpen) {
                    sim.dead = true
                    sim.deathTimer = 120
                    sim.events.push('death')
                }
            } else {
                // #3489 — DRAGONS ROAM. Rooms are the dot's cage, not the
                // dragons' (the law #3441 stated; this closes its remaining
                // half). An idle dragon keeps a steady heading at its own
                // speed, takes course dice on the bat's rhythm, and obeys the
                // SAME walls the dot obeys — collidesWithWalls carries the
                // maze, the placed-bridge law, the closed portcullis and the
                // sealed secret door — so it slides along stone to an open
                // doorway and steps through it, arriving at the seam law's
                // mirror entry (#3441 geometry: up→GH−20, down→10, left→GW−20,
                // right→10, parallel axis preserved). No alignment slack is
                // needed: the carved gap *is* the alignment, and a bricked
                // side has no gap to slide through. Hunting, bite, sword-turn
                // and the #3441 follow are untouched — the roam branch is only
                // what an idle dragon does while the dot is elsewhere.
                if (rand() < WANDER_REROLL) {
                    const course = rand() * Math.PI * 2
                    dragon.wx = Math.cos(course)
                    dragon.wy = Math.sin(course)
                }
                const dRoom = ROOMS[dragon.room]
                const wSpeed = dragon.speed * ROAM_SCALE
                const nx = dragon.x + dragon.wx * wSpeed
                const ny = dragon.y + dragon.wy * wSpeed
                const rox = dragon.x, roy = dragon.y
                // #12494 — the guard law: a dragon with one of its guarded
                // objects lying on the floor of its room never leaves that
                // room, and the cart's movement routine parks the guardian on
                // top of its object. The course dice above are still rolled
                // every tick (the seeded stream stays where it was); the
                // heading is simply the object's, and the seam code below
                // never runs while the object lies.
                const guard = guardTarget(sim, dragon)
                if (guard) {
                    const gx = guard.x + guard.w / 2 - DRAGON_BOX / 2
                    const gy = guard.y + guard.h / 2 - DRAGON_BOX / 2
                    const gdx = gx - dragon.x
                    const gdy = gy - dragon.y
                    const gd = Math.sqrt(gdx * gdx + gdy * gdy)
                    if (gd > 3) {
                        const gnx = dragon.x + (gdx / gd) * wSpeed
                        const gny = dragon.y + (gdy / gd) * wSpeed
                        if (!collidesWithWalls(dRoom, gnx, dragon.y, DRAGON_BOX, DRAGON_BOX)) dragon.x = gnx
                        if (!collidesWithWalls(dRoom, dragon.x, gny, DRAGON_BOX, DRAGON_BOX)) dragon.y = gny
                    }
                    dragon.mouthOpen = false
                    dragon.hx = dragon.x - rox
                    dragon.hy = dragon.y - roy
                    continue // the guard law keeps the dragon in its room
                }
                if (!collidesWithWalls(dRoom, nx, dragon.y, DRAGON_BOX, DRAGON_BOX)) dragon.x = nx
                if (!collidesWithWalls(dRoom, dragon.x, ny, DRAGON_BOX, DRAGON_BOX)) dragon.y = ny
                dragon.mouthOpen = false

                const dex = EXITS[dragon.room]
                if (dragon.y < 0 || dragon.y + DRAGON_BOX > GH) {
                    const dir = dragon.y < 0 ? 'up' : 'down'
                    // Gate rooms: the courtyard's up seam is its foyer, through
                    // the portcullis (the closed gate already blocked the walk).
                    const to = (dir === 'up' && dRoom.gate && sim.gateOpen[dRoom.gateKey]
                        && CASTLE_INSIDES[dragon.room] !== undefined)
                        ? CASTLE_INSIDES[dragon.room] : dex[dir]
                    if (to >= 0 && rand() < SEAM_CHANCE) { dragon.room = to; dragon.y = dir === 'up' ? GH - 20 : 10 } else dragon.y = dir === 'up' ? 10 : GH - 20
                } else if (dragon.x < 0 || dragon.x + DRAGON_BOX > GW) {
                    const dir = dragon.x < 0 ? 'left' : 'right'
                    const to = dex[dir]
                    if (to >= 0 && rand() < SEAM_CHANCE) { dragon.room = to; dragon.x = dir === 'left' ? GW - 20 : 10 } else dragon.x = dir === 'left' ? 10 : GW - 20
                }
                // #3545: heading = the movement actually applied, seam bounces
                // included — a dragon scraping stone reads as sliding parallel
                // to it, because that is exactly what it does. Dice-free record.
                dragon.hx = dragon.x - rox
                dragon.hy = dragon.y - roy
                continue  // roam positioned itself; the in-room clamp is the hunt branch's
            }

            // Clamp dragons to room bounds (hunt branch — chase stays on-screen)
            dragon.x = Math.max(10, Math.min(GW - 20, dragon.x))
            dragon.y = Math.max(10, Math.min(GH - 20, dragon.y))
        }

        // ---- BAT AI ----
        const { bat } = sim
        const batRoomBefore = bat.room

        if (bat.held) {
            // The caught bat rides over the player's head (#9527): it follows
            // the player through room seams, Space releases it on the spot,
            // and seeded dice let it break free — the cart's "sometimes it
            // gets away". Its cargo (item or dragon) rides with it either way.
            // The squirm deadline is rolled ONCE at the catch (uniform over
            // ~500 ticks ≈ the geometric mean of BAT_BREAK_FREE_P): one die
            // per catch, not one per tick — the world's stream stays as still
            // as the law allows.
            if (input && input.drop) {
                bat.held = false
                bat.breakAt = 0
                bat.vx = (rand() - 0.5) * 3
                bat.vy = (rand() - 0.5) * 3
                sim.events.push('batfree')
            } else {
                bat.x = player.x
                bat.y = player.y - 14
                bat.room = sim.room
                if (sim.tick >= bat.breakAt) {
                    bat.held = false
                    bat.breakAt = 0
                    bat.vx = (rand() - 0.5) * 3
                    bat.vy = (rand() - 0.5) * 3
                    sim.events.push('batfree')
                }
            }
        } else {
            bat.x += bat.vx
            bat.y += bat.vy

            // Bat randomly changes direction (seeded dice, #1473)
            if (rand() < 0.02) {
                bat.vx = (rand() - 0.5) * 3
                bat.vy = (rand() - 0.5) * 3
            }

            // The bat roams between rooms (#1560): the edge blocks own the walls
            // (flip when the wall has no opening — the inner bounce used to fire
            // first and made the room-change thresholds unreachable, trapping the
            // bat in one room for the whole run). The bat obeys the same barriers
            // as the player: the sealed secret door AND the closed portcullis
            // (the gate sits at the courtyard's top gap; the foyer is only ever
            // reached through an open gate, so the foyer side passes freely).
            const doorSealed = (from, to) => !sim.secretOpen
                && ((from === R.DRAGON_LAIR && to === R.SECRET) || (from === R.SECRET && to === R.DRAGON_LAIR))
            const batPass = (dir) => {
                if (dir === 'up' && ROOMS[bat.room].gate && CASTLE_INSIDES[bat.room] !== undefined) {
                    return sim.gateOpen[ROOMS[bat.room].gateKey] ? CASTLE_INSIDES[bat.room] : -1
                }
                const ex = EXITS[bat.room]
                if (!ex) return -1
                const to = ex[dir]
                if (to === undefined || to < 0) return -1
                if (doorSealed(bat.room, to)) return -1
                return to
            }
            if (bat.x < 2) { const to = batPass('left'); if (to >= 0) { bat.room = to; bat.x = GW - 20 } else bat.vx *= -1 }
            if (bat.x > GW - 8) { const to = batPass('right'); if (to >= 0) { bat.room = to; bat.x = 10 } else bat.vx *= -1 }
            if (bat.y < 2) { const to = batPass('up'); if (to >= 0) { bat.room = to; bat.y = GH - 20 } else bat.vy *= -1 }
            if (bat.y > GH - 8) { const to = batPass('down'); if (to >= 0) { bat.room = to; bat.y = 10 } else bat.vy *= -1 }

            // The bat drops its dragon in the next room it crosses into on its own
            // wings (#9527) — a HELD bat's cargo rides with the player instead;
            // the drop lands the dragon clear and immune for BAT_GRAB_COOLDOWN.
            if (bat.room !== batRoomBefore && bat.dragon) {
                const cargo = sim.dragons.find((d) => d.id === bat.dragon)
                if (cargo) {
                    cargo.room = bat.room
                    cargo.carried = false
                    cargo.grabCd = BAT_GRAB_COOLDOWN
                    cargo.x = bat.x
                    cargo.y = bat.y
                    bat.dragon = null
                    sim.events.push('batdrop')
                }
            }

            bat.swapTimer--

            // Bat steals/swaps items
            if (bat.room === sim.room && bat.swapTimer <= 0) {
                for (const item of sim.items) {
                    if (item.room === sim.room && !item.carried && item.id !== bat.carrying) {
                        if (rectsOverlap(bat.x, bat.y, 10, 10, item.x, item.y, item.w, item.h)) {
                            // Drop what bat is carrying
                            if (bat.carrying) {
                                const dropped = sim.items.find((i) => i.id === bat.carrying)
                                if (dropped) {
                                    dropped.room = sim.room
                                    dropped.x = item.x
                                    dropped.y = item.y
                                    dropped.carried = false
                                }
                            }
                            bat.carrying = item.id
                            item.carried = true
                            bat.swapTimer = 180
                            sim.events.push('steal')
                            break
                        }
                    }
                }
            }

            // The cart's two-way bat (#9527): an unladen bat takes a live dragon
            // on contact and carries it off. One thing at a time — a laden bat
            // ignores dragons, and a just-dropped one is immune (grabCd).
            if (!bat.carrying && !bat.dragon && bat.room === sim.room) {
                for (const dragon of sim.dragons) {
                    if (!dragon.alive || dragon.carried || dragon.room !== bat.room || dragon.grabCd > 0) continue
                    if (rectsOverlap(bat.x, bat.y, 10, 10, dragon.x, dragon.y, DRAGON_BOX, DRAGON_BOX)) {
                        bat.dragon = dragon.id
                        dragon.carried = true
                        dragon.mouthOpen = false
                        sim.events.push('batgrab')
                        break
                    }
                }
            }

            // Catch: contact takes the bat, cargo and all — the cart's single
            // button left collision as the only way to hold it (#9527). A dead or
            // won run never catches; the held branch takes over next tick.
            if (bat.room === sim.room && !sim.dead && !sim.won
                && rectsOverlap(player.x, player.y, player.w, player.h, bat.x, bat.y, 10, 10)) {
                bat.held = true
                // The squirm deadline: one seeded roll at the catch — a uniform
                // tick count in [0, 1/BAT_BREAK_FREE_P) whose mean matches the
                // per-tick geometric escape (~250 ticks ≈ 4 s of riding).
                bat.breakAt = sim.tick + Math.floor(rand() / BAT_BREAK_FREE_P)
                sim.events.push('batcatch')
            }
        }

        // Bat carries its item
        if (bat.carrying) {
            const item = sim.items.find((i) => i.id === bat.carrying)
            if (item) {
                item.room = bat.room
                item.x = bat.x
                item.y = bat.y + 10
            }
        }

        // The carried dragon rides the bat (#9527) — drawn in its claws by
        // the shell; inert (the dragon AI skips carried dragons entirely).
        if (bat.dragon) {
            const dragon = sim.dragons.find((d) => d.id === bat.dragon)
            if (dragon) {
                dragon.room = bat.room
                dragon.x = bat.x
                dragon.y = bat.y + 10
            } else bat.dragon = null
        }

        // ---- WIN CONDITION ----
        // Bring the chalice to the Gold Castle — #3482: the original keeps a
        // DUPLICATE Enchanted Grail in the Blue Castle, and either cup is the
        // goal item; delivering one home wins exactly the same.
        if (sim.room === R.GOLD_CASTLE && (sim.carrying === 'chalice' || sim.carrying === 'chalice2')) {
            sim.won = true
            sim.events.push('win')
        }

        // ---- #1588 JUICE SIGNALS ----
        // Pure output, computed last so room/carrying/dragon maws are final for
        // this tick. Reads state + tick only — never `rand` — so it cannot tilt
        // a replay, and stateHash ignores these keys so the nightly digest stays
        // a gameplay fingerprint. The shell (index.jsx) draws from them.
        //   chew: a live dragon in the player's room has its bite-maw open
        //         (i.e. is hunting close), and the frame parity says "jaws apart"
        //         — that alternation IS the chew. A calm/deep/distant dragon and
        //         a slain one never chew.
        const hunting = sim.dragons.some((d) => d.alive && !d.carried && d.room === sim.room && d.mouthOpen)
        sim.chew = hunting && (sim.tick % CHEW_TICKS < CHEW_TICKS / 2)
        //   sparkle: the chalice is literally in hand (the goal item glints)
        //   — #3482: either cup is the goal item.
        sim.sparkle = sim.carrying === 'chalice' || sim.carrying === 'chalice2'
        //   wipe: arm a short flash the instant the room actually changes.
        if (sim.room !== sim.prevRoom) { sim.prevRoom = sim.room; sim.wipeAt = sim.tick }
        sim.wipe = sim.tick - sim.wipeAt < ROOM_WIPE_TICKS
        //   breathe: the player dot breathes — a 2-frame expand/contract at
        //   a fixed refresh rate, the 2600's pulse on a living dot, drawn as a
        //   cosmetic only (the hitbox is unchanged). Pure function of tick:
        //   never `rand`, never a rule, so a pinned seed replays byte-identically.
        sim.breathe = Math.floor(sim.tick / 6) % 2 === 0
    }

    // The manual's post-death rite (#9409 scout round): being eaten offers the
    // player a CHOICE — rise in the SAME world (the cart keeps item positions,
    // gates and dragons across the death; the avatar revives at the start post)
    // or take the last resort, reincarnation, a wholly new world. The port had
    // only the last resort: every key on the death card re-dealt the run. Rise
    // touches nothing but the avatar and the dead flag — the world the dragon
    // left behind is exactly the world the player walks back into.
    sim.rise = () => {
        if (!sim.dead || sim.deathTimer > 0 || sim.won) return false
        sim.dead = false
        sim.deathTimer = 0
        // The bite drops whatever was in hand on the floor where the player
        // fell (the drop law's flag reset) — rising empty-handed, not with a
        // stranded `carried` flag no room can ever pick up again.
        if (sim.carrying) {
            const item = sim.items.find((i) => i.id === sim.carrying)
            if (item) { item.carried = false; item.room = sim.room; item.x = sim.player.x; item.y = sim.player.y }
        }
        sim.carrying = null
        sim.room = R.GOLD_CASTLE
        sim.prevRoom = R.GOLD_CASTLE
        sim.player.x = 80
        sim.player.y = 150
        sim.carrying = null
        // #9527 — the rise ring's start tick (the shell draws the juice);
        // presentation-only, never folded into the world hash.
        sim.riseAt = sim.tick
        sim.events.push('rise')
        return true
    }

    return sim
}

// #1591 — the contract state hash. Every other contract title exposes a
// state().hash so the nightly bot can tell a FROZEN world (the same hash over
// the last 30 steps at the tick cap = a softlock) from one that is simply not
// finished yet (a moving hash = endurance, a warning). ADVENTURE shipped its
// contract without one, so the bot saw an always-`undefined` hash — a set of
// size 1 — and called every unfinished run a softlock (#1591's seed 20261149).
// This is the fix: a pure digest over everything that moves in a run, so the
// same seed + the same pads replay byte-identical, and a live world changes it
// every tick. It folds the RULE-relevant mutable state only — the seeded dice
// live inside the dragons/bat/items, which are folded by their positions.
const fnv = (h, s) => { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0 } return h }

export function stateHash(sim) {
    let h = 2166136261
    h = fnv(h, `${sim.tick}|${sim.variant}|${sim.score}|${sim.won ? 1 : 0}|${sim.dead ? 1 : 0}|${sim.deathTimer}` +
        `|${sim.room}|${sim.carrying ?? ''}|${sim.afford ?? ''}|${sim.secretOpen ? 1 : 0}`)
    h = fnv(h, `p${Math.round(sim.player.x)},${Math.round(sim.player.y)}`)
    h = fnv(h, `g${sim.gateOpen.goldKey ? 1 : 0}${sim.gateOpen.blackKey ? 1 : 0}${sim.gateOpen.whiteKey ? 1 : 0}`)
    for (const it of sim.items) h = fnv(h, `${it.id}:${it.room},${Math.round(it.x)},${Math.round(it.y)},${it.carried ? 1 : 0}`)
    for (const d of sim.dragons) h = fnv(h, `${d.id}:${d.room},${Math.round(d.x)},${Math.round(d.y)},${d.alive ? 1 : 0},${d.mouthOpen ? 1 : 0},${d.respawnAt === Infinity ? 'I' : Math.round(d.respawnAt)},${d.carried ? 1 : 0},${d.grabCd}`)
    const b = sim.bat
    h = fnv(h, `b:${b.room},${Math.round(b.x)},${Math.round(b.y)},${b.carrying ?? ''},${b.swapTimer},${b.held ? 1 : 0}${b.breakAt},${b.dragon ?? ''}`)
    h = fnv(h, `br:${[...sim.bridged].sort().join(',')}`)
    h = fnv(h, `pk:${Object.keys(sim.pickedUp).sort().join(',')}`)
    return h >>> 0
}
