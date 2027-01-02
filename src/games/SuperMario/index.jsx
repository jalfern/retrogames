import React, { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import WatchButton, { AttractWatchButton, WatchToast } from '../../components/WatchButton'
import { WATCH_ATTRACT_HINT, NO_GUIDE, isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog } from '../../utils/watch'
import { GAMES } from '../../config/games'
import { exposeGame, unexposeGame, exposeFeedbackState, unexposeFeedbackState, seedFromQuery, seedRng } from '../../utils/gameContract'

// #7286 gap 3: dark backing plate for the attract WATCH hint line, so the
// line sits on its own ground over the dimmed world instead of over the
// backdrop's props (ART.md bar 6). Module scope keeps the JSX line short.
const HINT_PLATE = {
    textShadow: '0 2px 8px #000, 0 0 18px #000',
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: '2px 10px',
    borderRadius: 6,
}

// =====================================================================
// SUPER MARIO BROS  -  World 1-1 & 1-2
// Original engine. Sprites drawn with canvas primitives (no ripped art).
// =====================================================================

const TILE = 16
const VIEW_W = 256
const VIEW_H = 240
const ROWS = 15

const MENU = [
    { label: 'PLAY  ·  LATEST VERSION', hint: 'the current, polished build' },
    { label: 'PLAY  ·  ORIGINAL ONE-SHOT', hint: 'pristine first-pass from local Qwen 3.8' },
    { label: 'WATCH  ·  CPU AUTOPLAY', hint: 'the machine plays it perfectly (normal speed)' },
    { label: 'WATCH  ·  CPU LEARNS', hint: 'neural AI improves each generation' },
]

// Tile ids
const EMPTY = 0
const GROUND = 1
const BRICK = 2
const QUESTION = 3
const SOLID = 4
const USED = 5
const PIPE = 6
// HIDDEN — the invisible 1-UP block (#6134). Deliberately NOT in SOLID_SET:
// it is a floor-less, wall-less phantom to every solidAt-based system (enemy
// physics, mushrooms, fall prediction), so certified autopilot lines never
// change behaviour. The one system that sees it is collideY's rising-head
// scan, via hiddenAt() — bumping it from below reveals a green 1-up mushroom.
const HIDDEN = 7
// BRIDGE — the Bowser bridge (#9943): walkable floor laid over a lava pool.
// Solid like any floor, but the ONE tile the sim can un-floor: taking the axe
// sets `bridgeDown`, solidAt() then refuses BRIDGE tiles and the span drops
// into the lava with Bowser on it. The grid itself is never mutated — level
// data is shared and mutated-in-place across loads, so the collapse lives in
// the flag and loadRoom() clears it.
const BRIDGE = 8
// SEMI — the static half-solid canopy shelf (#10091): a one-way deck you can
// stand on from above and nothing else. Deliberately NOT in SOLID_SET, the
// #6134 HIDDEN discipline: solidAt() refuses it, so enemy physics, fireballs,
// shells, items, the autopilot sensors (groundAt/simJump/predictFall) and
// levelcheck's model all stay byte-identical — a certified route never changes
// because of a shelf. The one system that sees it is collideY's falling scan:
// you land only when your feet crossed the tile top from above this frame.
// Rising from below passes through (no head bump), side entry passes through
// (collideX uses solidAt), walking off the edge drops you. No drop-through:
// the ferry has none and the 1985 lineage has no down-jump.
const SEMI = 9
const SOLID_SET = new Set([GROUND, BRICK, QUESTION, SOLID, USED, PIPE, BRIDGE])
// #9893: the airborne stomp chain — the cabinet's point table for consecutive
// kills without touching the ground. The 10th of a chain pays a 1UP instead.
const STOMP_POINTS = [100, 200, 400, 500, 800, 1000, 2000, 4000, 8000]

// #9927: the Starman — TMK's "~30 game seconds" is ~10 real seconds at the
// fixed 60 Hz step, and the bed ends with the power. Contact kills pay the
// chart's FIXED per-enemy values (goomba 100, koopa/buzzy/spiny/shell/plant 200), not the
// airborne stomp chain above: the chain is the jump table, the star its own.
const STAR_TICKS = 600
const STAR_KILL_POINTS = { goomba: 100, koopa: 200, buzzy: 200, spiny: 200, plant: 200, hammerbro: 200, bill: 200, lakitu: 200 }

// Piranha plant sprite / hitbox. The hitbox is only the part that has actually
// emerged (h shrinks to 0 when it is fully retracted), which is what makes
// standing on a pipe lip safe exactly when it should be.
const PLANT_W = 12
const PLANT_H = 26
// rise / glare / sink / hidden, in fixed-step frames (~3.2s full cycle)
const PLANT_RISE = 22, PLANT_OUT = 72, PLANT_SINK = 22, PLANT_GONE = 64

// Palette (NES-ish)
const C = {
    sky: '#5c94fc',
    // #10940: the #9378 gradient's spread (#487ce8→#619bfd over the visible
    // band) sat under the perceptual threshold at play distance — the sky read
    // as one flat tone. Same blue family, wider spread: a deeper zenith and a
    // lifted horizon glow so the depth REGISTERS at a glance. Per-scanline mix
    // stays (neighbour rows still differ <1/255 — no stripe can return).
    skyDeep: '#3a64d4',
    skyLight: '#8cb8ff',
    skyUnder: '#050a28',
    ground: '#c84c0c',
    groundDark: '#88400a',
    groundLight: '#e89058',
    brick: '#c84c0c',
    brickLine: '#6a2800',
    block: '#e8a000',
    blockDark: '#a05000',
    blockLight: '#fcd8a8',
    used: '#a04000',
    pipe: '#00a800',
    pipeDark: '#007000',
    pipeLight: '#58d854',
    coin: '#fcd800',
    coinDark: '#b07800',
    coinLight: '#fff3a6',
    goomba: '#9c5a1c',
    goombaLight: '#c98036',
    goombaDark: '#6b3a0c',
    goombaFoot: '#5c2e00',
    koopa: '#00a800',
    koopaShell: '#10a010',
    koopaShellDark: '#006000',
    koopaSkin: '#f8d878',
    // #9943 buzzy beetle — the underground hard-shell koopa variant: blue-gray
    // shell (the overworld sprites run black; 1-2 is the only home here), tan
    // head and feet like the koopa's skin, one light row for the shell's gloss.
    buzzyShell: '#6060b0',
    buzzyShellDark: '#303070',
    buzzyShellLight: '#9898d8',
    buzzySkin: '#c8a058',
    // #9943 spiny — the castle spiked shell: a dark red dome (danger, and clear of
    // the goomba's brown / koopa's green / buzzy's blue-gray) with cream spike points
    // that are the no-stomp signal, a small tan head at the front, dark feet.
    spinyShell: '#b03424',
    spinyShellDark: '#6c1c10',
    spinySpike: '#f8e0c0',
    spinySkin: '#d8a868',
    // #10007 bullet bill — the castle's flying bill: a near-black projectile (the
    // castle's ink, clear of the spiny's dark red), a cool light gloss and cream
    // eyes. Original code art, never the original's sprite.
    billBody: '#232330',
    billBodyLight: '#4a4a60',
    billFin: '#35354a',
    billEye: '#f8f8e8',
    // #9943 bowser — the world-final boss: a deep boss-green (clear of the
    // koopa's shell green and the pipe green by hue and by scale — he is twice
    // any enemy on screen), a dark green shell dome with white spike points, a
    // cream belly and feet, white eye-teeth, and a dark-red mouth that opens on
    // the breath tell. Original code art, never the original's sprite.
    bowserSkin: '#3cb028',
    bowserSkinDark: '#1c6818',
    bowserShell: '#145010',
    bowserBelly: '#e8d0a0',
    bowserSpike: '#f8f8f0',
    bowserMouth: '#781408',
    // #10001 hammer bro — the overworld helmeted koopa: a violet shell (clear of
    // the goomba's brown / koopa's green / buzzy's blue-gray / spiny's dark red)
    // under a cream helmet dome, tan face and feet. The thrown hammer: the same
    // cream head on a tan handle.
    hammerShell: '#7850c0',
    hammerShellDark: '#482880',
    hammerShellLight: '#a888e0',
    hammerHelmet: '#f0e8d0',
    hammerHelmetDark: '#b8a888',
    hammerSkin: '#d8a868',
    hammerHead: '#f0e8d0',
    hammerHeadDark: '#b8a888',
    // #10008 lakitu — the cloud rider: a white cloud (the roster's only flying
    // mount, with a cool shade row so the fluff reads), a green koopa-cousin
    // body (same family green as the koopa, never the spiny's danger red) and
    // tan face/arms. Original code art — our own cloud, never the original's.
    lakituCloud: '#ffffff',
    lakituCloudShade: '#b0c0e0',
    lakituBody: '#00a800',
    lakituBodyDark: '#006000',
    lakituSkin: '#f8d8a8',
    shroom: '#e02020',
    shroom1up: '#00a800',
    shroomSpot: '#ffffff',
    shroomStem: '#f8d8b0',
    marioRed: '#e02020',
    marioRedLight: '#f86060',
    marioRedDark: '#a01818',
    marioSkin: '#f8b888',
    marioBlue: '#3030e0',
    marioShoe: '#6a2800',
    fireTop: '#ffffff',
    fireball: '#f83800',
    fireballCore: '#fcd8a8',
    flowerPetal: '#f87800',
    flowerPetal2: '#f8e0a0',
    flowerCenter: '#f83800',
    flowerStem: '#00a800',
    starGold: '#fcd800',
    starShine: '#fff3a6',
    plant: '#00a800',
    plantDark: '#006000',
    plantLight: '#58d854',
    plantJaw: '#f8b888',
    white: '#ffffff',
    black: '#000000',
    cloud: '#ffffff',
    bush: '#00a800',
    flag: '#00a800',
}

// ---- Ground-tile grain (#6102 art pass; #10942 density lift) -------------
// Four speckle patterns of packed soil, [dx, dy, light?], so no tile ever
// reads as a bare stamp. The pattern index comes from the tile's own
// column/row, so adjacent tiles differ and the field shimmers instead of
// tiling one motif. #10942 gap 1: six specks per 16 px tile read as scattered
// noise dots at 1x/2x play distance — the frogger #10717 idiom, one notch up:
// twelve packed specks per tile (six light, six dark), every one inside the
// tile interior (dx 1-13, dy 3-13 — clear of the 2 px lip, the dark foot and
// the right seam) and still the single 1 px stroke language the rest of the
// frame speaks.
const GRAIN = [
    [[3, 6, 1], [9, 11, 1], [7, 13, 1], [1, 4, 1], [13, 9, 1], [2, 10, 1], [12, 5, 0], [10, 8, 0], [5, 12, 0], [6, 3, 0], [8, 6, 0], [12, 13, 0]],
    [[5, 8, 1], [11, 12, 1], [6, 13, 1], [1, 6, 1], [2, 13, 1], [9, 10, 1], [3, 10, 0], [8, 5, 0], [13, 9, 0], [10, 4, 0], [13, 5, 0], [5, 4, 0]],
    [[4, 5, 1], [10, 9, 1], [8, 13, 1], [1, 3, 1], [7, 7, 1], [11, 4, 1], [6, 11, 0], [12, 12, 0], [2, 8, 0], [13, 6, 0], [3, 12, 0], [5, 9, 0]],
    [[7, 6, 1], [3, 12, 1], [13, 12, 1], [2, 4, 1], [12, 8, 1], [1, 11, 1], [9, 8, 0], [5, 9, 0], [11, 5, 0], [9, 4, 0], [4, 7, 0], [10, 12, 0]],
]

// ---- Brick grain (#6495 art pass) ------------------------------------------
// The floating brick rows are the frame's one surface with no texture: the
// ground got grain (#6102), the hills got grain (#6109), the sky got bands
// (#5587), but bricks were a flat fill with mortar lines only. Same packed-
// speckle idea, but every speck is placed in the interior of a brick cell,
// kept off the mortar lines (y=7 and y=15, x=7 in the top band; x=3 and x=11
// in the bottom band) so the mortar stays crisp and the light lip stays put.
// Three patterns keyed off the tile's draw position (x >> 4), so adjacent
// tiles (and courses) differ instead of tiling one motif.
const BRICK_GRAIN = [
    [[2, 3, 1], [5, 5, 0], [10, 2, 1], [13, 4, 0], [1, 11, 0], [6, 12, 1], [9, 9, 0], [13, 12, 1]],
    [[3, 4, 0], [6, 2, 1], [10, 5, 0], [12, 2, 1], [1, 10, 1], [5, 12, 0], [9, 12, 1], [13, 9, 0]],
    [[2, 2, 0], [5, 4, 1], [9, 3, 0], [12, 5, 1], [1, 12, 1], [6, 10, 0], [9, 11, 0], [13, 12, 1]],
]

// ---- Castle grain (#6754 art pass) --------------------------------------
// The castle was the one flat surface in the world — a flat orange slab with black
// window squares and no lip, foot, seam or speckle, while every other surface
// (ground, brick, hills, bushes, flag, coins) wears the shared language. Same
// packed-speckle idea, kept in the body band (below the windows, above the door
// lintel — y+40 .. y+52) so no specks float over the windows, the door, or the
// seams. Keyed off the castle's column so each level's castle wears its own grain
// instead of one motif tiling the world.
const CASTLE_GRAIN = [
    [[4, 44, 1], [9, 41, 0], [30, 43, 1], [38, 47, 0], [56, 41, 1], [60, 49, 0], [20, 40, 1], [26, 50, 0]],
    [[5, 42, 0], [10, 47, 1], [28, 40, 0], [34, 45, 1], [54, 42, 0], [59, 48, 1], [22, 48, 0], [16, 50, 1]],
    [[6, 44, 1], [9, 47, 0], [32, 42, 1], [36, 48, 0], [55, 46, 1], [60, 41, 0], [24, 41, 0], [46, 48, 1]],
    [[4, 40, 0], [8, 45, 1], [30, 46, 0], [35, 42, 1], [52, 44, 0], [58, 48, 1], [20, 40, 0], [44, 50, 1]],
]

// ---- Hill grain (#6109 art pass; generated in drawHill since #11086) -------
// The #6109 table of isolated speckles is gone: two lifts (#7292, #10950)
// proved that adding more 1px dots never makes a mass read as texture — a lone
// speckle at 3× play scale is a floating dot. drawHill now packs the stipple
// into 2x1 leaf clumps on staggered rows inside the same sqrt dome curve the
// silhouette uses, in the mound's OWN frame so parallax never shimmers them.

// ---- Sky gradient (#5587 art pass; #7286 polish gap 1; #9378 art pass) -----
// The surface sky was three hard bands (72-88 px each) joined by 2 px checker
// seams: at play distance the bands read as stripes and the seams as
// artifacts. The fix stays inside the era AND inside ART.md bar #3: the same
// blue family mixed in code, deep zenith → base → lifted horizon. #7286
// sampled it as eight narrow 30-row steps and rejected a dithered falloff
// after a screenshot pass showed the checker speckle reading as grain at 2x
// zoom. The #9378 pass found eight steps still banded at desktop scale — a
// ~6/255 step spread over an ~88 screen-px stripe reads as a stripe, not a
// gradient. So the steps go away entirely: one mixed row per scanline (240
// rows, once, into the cached canvas). Neighbour rows differ by <1/255, so
// there is no step, no seam and no dither noise — the grain lesson of #7286
// and the gradient of bar #3 in the same move. Rendered once into an
// offscreen canvas at logical resolution and blitted per frame (smoothing is
// off). The underground/castle sky stays flat: the dark biomes have no
// horizon glow.
function mixHex(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16)
    const out = [16, 8, 0].map(s => {
        const va = (pa >> s) & 255
        return Math.round(va + (((pb >> s) & 255) - va) * t)
    })
    return '#' + out.map(v => v.toString(16).padStart(2, '0')).join('')
}
// Cloud underside shade (#13337 art pass): the sky got its per-scanline grade
// in #9378, but the clouds stayed one flat white fill — against a graded sky a
// pure-white cutout reads as paper, the one flat fill left at play scale. One
// pale step in the same blue family (white -> skyLight), the era's cloud
// shadow row, nothing else: the body keeps its single fill and silhouette.
const CLOUD_SHADE = mixHex(C.cloud, C.skyLight, 0.55)
let skyGradCache = null
function skyGradientCanvas() {
    if (!skyGradCache) {
        skyGradCache = document.createElement('canvas')
        skyGradCache.width = VIEW_W
        skyGradCache.height = VIEW_H
        const g = skyGradCache.getContext('2d')
        for (let y = 0; y < VIEW_H; y++) {
            const t = y / (VIEW_H - 1)
            g.fillStyle = t <= 0.5 ? mixHex(C.skyDeep, C.sky, t * 2) : mixHex(C.sky, C.skyLight, (t - 0.5) * 2)
            g.fillRect(0, y, VIEW_W, 1)
        }
    }
    return skyGradCache
}

// ---- Level builder ---------------------------------------------------
function buildLevel(def) {
    const cols = def.cols
    const grid = Array.from({ length: ROWS }, () => new Array(cols).fill(EMPTY))
    const api = {
        cols,
        set(c, r, t) { if (r >= 0 && r < ROWS && c >= 0 && c < cols) grid[r][c] = t },
        get(c, r) { return grid[r][c] },
        ground(c1, c2) { for (let c = c1; c <= c2; c++) { api.set(c, 13, GROUND); api.set(c, 14, GROUND) } },
        row(c1, c2, r, t) { for (let c = c1; c <= c2; c++) api.set(c, r, t) },
        pipe(c, h) { const top = 13 - h; for (let r = top; r <= 12; r++) { api.set(c, r, PIPE); api.set(c + 1, r, PIPE) } },
        stairUp(c, steps) { for (let i = 0; i < steps; i++) for (let r = 12 - i; r <= 12; r++) api.set(c + i, r, SOLID) },
        stairDown(c, steps) { for (let i = 0; i < steps; i++) for (let r = 12 - (steps - 1 - i); r <= 12; r++) api.set(c + i, r, SOLID) },
        wall(c, r1, r2) { for (let r = r1; r <= r2; r++) api.set(c, r, SOLID) },
    }
    def.build(api)
    return { cols, grid, ...def }
}

// World 1-1 (overworld)
const LEVEL_1 = buildLevel({
    id: '1-1', cols: 212, bg: 'sky', flagCol: 174, castleCol: 180, warpCol: 57, downCol: 140,
    flowerCols: [16], shroomCols: [21, 22],
    // #9927: the Starman hides in BRICKS in the original (TMK item inventory:
    // "Starman (bricks only)") — 1-1's one star brick sits at the corridor's
    // mouth: the plant pipe at 101 and the late pipe corridor (118/129/140 +
    // plant 129) are the charge it buys. One star per run = the original's rarity.
    starBricks: [[94, 9]],
    // Piranha plants ride the pipes. Deliberately NOT on the warp pipe (57) or the
    // underground pipe (140) - both must stay enterable - nor on 28/38/118, so the
    // run-in stays forgiving and the pressure lands on the late pipe corridor.
    plants: [{ c: 46, delay: 0 }, { c: 101, delay: 40 }, { c: 129, delay: 95 }],
    build(a) {
        a.ground(0, 211)
        // pits
        for (const [c1, c2] of [[69, 70], [86, 88], [153, 154]])
            for (let c = c1; c <= c2; c++) { a.set(c, 13, EMPTY); a.set(c, 14, EMPTY) }
        // first ? block
        a.set(16, 9, QUESTION)
        // two-tier block cluster
        a.set(20, 9, BRICK); a.set(21, 9, QUESTION); a.set(22, 9, BRICK); a.set(23, 9, QUESTION); a.set(24, 9, BRICK)
        a.set(20, 5, BRICK); a.set(21, 5, BRICK); a.set(22, 5, QUESTION); a.set(23, 5, BRICK); a.set(24, 5, BRICK)
        // pipes
        a.pipe(28, 2); a.pipe(38, 3); a.pipe(46, 4); a.pipe(57, 4)
        // Hidden 1-UP (#6134): the walk corridor between the warp pipe (57 — its
        // hop lands before col 57) and pit [69,70] (takeoff ~68). No goomba,
        // ?-block or pipe trigger sits under it, so no certified line jumps here.
        a.set(63, 9, HIDDEN)
        // mid section
        a.set(78, 9, QUESTION)
        a.row(80, 87, 5, BRICK)
        a.set(91, 9, QUESTION)
        a.set(94, 9, BRICK); a.set(95, 9, QUESTION); a.set(96, 9, BRICK)
        a.pipe(101, 4)
        a.row(109, 113, 5, BRICK); a.set(111, 5, QUESTION)
        a.pipe(118, 2); a.pipe(129, 3); a.pipe(140, 3)
        a.set(130, 9, BRICK); a.set(131, 9, QUESTION); a.set(132, 9, BRICK)
        a.set(168, 9, QUESTION); a.set(169, 9, BRICK)
        // final staircase
        a.stairUp(160, 8)
        // flagpole base
        a.set(174, 12, SOLID)
    },
    coinArcs: [
        { c: 20, r: 3 }, { c: 21, r: 3 }, { c: 22, r: 3 }, { c: 23, r: 3 }, { c: 24, r: 3 },
        { c: 81, r: 3 }, { c: 82, r: 3 }, { c: 83, r: 3 }, { c: 84, r: 3 }, { c: 85, r: 3 }, { c: 86, r: 3 },
        { c: 110, r: 3 }, { c: 111, r: 3 }, { c: 112, r: 3 },
    ],
    enemies: [
        { type: 'goomba', c: 19 }, { type: 'goomba', c: 26 }, { type: 'goomba', c: 41 },
        { type: 'goomba', c: 51 }, { type: 'goomba', c: 52 }, { type: 'goomba', c: 80 },
        { type: 'goomba', c: 82 }, { type: 'koopa', c: 97 }, { type: 'goomba', c: 108 },
        { type: 'goomba', c: 110 }, { type: 'goomba', c: 124 }, { type: 'goomba', c: 125 },
        { type: 'koopa', c: 134 },
        // #10001: the hammer bro pair — the original fields them in pairs near
        // the end of an overworld level (debut World 3-1). The clone's late
        // corridor west of the 153/154 pit is its answer: clear of the 140 warp
        // pipe, open ground, no bricks overhead (the hops stay clean verticals).
        { type: 'hammerbro', c: 145 }, { type: 'hammerbro', c: 149 },
    ],
    // #7292 gap 2 — overworld mid-band density (cols 20-80): the ground line had
    // a 16-col hole (24->40) with zero silhouettes and the sky held one cloud per
    // view. Bushes close the hole in the hill-bush rhythm (30/35 between the big
    // hill at 24 and the small at 40; 54/65 pair with 60/70, kept clear of the
    // warp pipe at 57-58); clouds land every 4-6 cols so the 0.4-parallax window
    // shows 2-3 at a time and the i%3 variants keep alternating. Adds only, at
    // cols >= 20, so the pinned decor indices (cloud 0 = col 8, hill 0 = col 1)
    // and every spawn-camera probe stay put. Pure decor: drawn behind the tiles.
    // #10950: the spawn view (cols 0-16) showed ONE cloud (col 8) and the 80-176
    // tail wore a cloud every ~12 cols — at 0.4 parallax that is one cloud per
    // view, so the upper frame read empty. Spawn band and tail filled to the same
    // 4-8 col rhythm as the mid-band; clouds[0] stays col 8. Pure decor data.
    decor: { clouds: [8, 11, 14, 17, 19, 24, 27, 31, 35, 44, 49, 55, 61, 67, 71, 75, 83, 89, 95, 101, 108, 114, 120, 126, 133, 139, 148, 155, 163, 171], bushes: [3, 12, 23, 30, 35, 41, 54, 60, 65, 74, 92, 110, 130, 150],
        hills: [[1, 1], [15, 0], [24, 1], [40, 0], [52, 1], [70, 0], [82, 1], [100, 0], [118, 1], [138, 0], [150, 1], [168, 0]] },
})

// World 1-2 (underground)
const LEVEL_2 = buildLevel({
    id: '1-2', cols: 176, bg: 'under', exitCol: 168, detour: true,
    shroomCols: [18, 104], flowerCols: [66],
    plants: [{ c: 35, delay: 20 }, { c: 128, delay: 70 }],   // exit pipe 168 stays clear
    build(a) {
        a.ground(0, 175)
        for (const [c1, c2] of [[30, 31], [58, 59], [90, 91], [120, 121]])
            for (let c = c1; c <= c2; c++) { a.set(c, 13, EMPTY); a.set(c, 14, EMPTY) }
        // brick ceiling
        a.row(0, 175, 2, BRICK)
        // early blocks
        a.set(16, 9, QUESTION); a.set(17, 9, BRICK); a.set(18, 9, QUESTION)
        a.set(22, 9, BRICK); a.set(23, 9, QUESTION); a.set(24, 9, BRICK)
        a.row(22, 24, 5, BRICK)
        a.pipe(35, 2)
        // maze walls
        a.wall(60, 10, 12)      // low wall, jump over
        a.wall(120, 3, 8)       // hanging wall, run under
        // coin rooms
        a.row(40, 45, 5, BRICK)
        a.set(66, 8, QUESTION); a.set(67, 8, BRICK); a.set(68, 8, QUESTION)
        a.row(70, 78, 9, BRICK)
        a.row(100, 108, 5, BRICK)
        a.set(104, 5, QUESTION)
        a.pipe(128, 3)
        a.set(134, 9, QUESTION); a.set(140, 9, BRICK); a.set(141, 9, QUESTION); a.set(142, 9, BRICK)
        // exit pipe
        a.pipe(168, 3)
    },
    coinArcs: [
        { c: 41, r: 3 }, { c: 42, r: 3 }, { c: 43, r: 3 }, { c: 44, r: 3 },
        { c: 71, r: 7 }, { c: 72, r: 7 }, { c: 73, r: 7 }, { c: 74, r: 7 }, { c: 75, r: 7 },
        { c: 101, r: 3 }, { c: 102, r: 3 }, { c: 103, r: 3 }, { c: 105, r: 3 }, { c: 106, r: 3 }, { c: 107, r: 3 },
    ],
    enemies: [
        { type: 'goomba', c: 20 }, { type: 'koopa', c: 40 }, { type: 'buzzy', c: 46 },
        { type: 'goomba', c: 52 }, { type: 'goomba', c: 53 }, { type: 'koopa', c: 66 },
        { type: 'goomba', c: 72 }, { type: 'koopa', c: 80 }, { type: 'buzzy', c: 84 },
        { type: 'goomba', c: 95 }, { type: 'goomba', c: 102 }, { type: 'buzzy', c: 108 },
        { type: 'koopa', c: 112 }, { type: 'goomba', c: 130 }, { type: 'goomba', c: 131 },
        { type: 'koopa', c: 150 },
    ],
    decor: { clouds: [], bushes: [], torches: [6, 14, 24, 34, 46, 56, 68, 78, 92, 104, 116, 128, 140, 152, 162] },
})

// Hidden coin bonus room (entered via the gold warp pipe in 1-1)
const BONUS = buildLevel({
    id: 'BONUS', cols: 28, bg: 'under', bonus: true, exitCol: 24,
    build(a) {
        a.ground(0, 27)
        a.row(0, 27, 2, BRICK)          // ceiling
        a.wall(0, 3, 12)                // left wall
        a.wall(27, 3, 12)               // right wall
        // rows of ? blocks that pay coins when punched
        for (let c = 4; c <= 18; c += 2) a.set(c, 6, QUESTION)
        for (let c = 6; c <= 16; c += 2) a.set(c, 9, QUESTION)
        a.pipe(24, 2)                   // exit pipe
    },
    coinArcs: [
        { c: 5, r: 4 }, { c: 7, r: 4 }, { c: 9, r: 4 }, { c: 11, r: 4 }, { c: 13, r: 4 }, { c: 15, r: 4 },
        { c: 20, r: 11 }, { c: 21, r: 11 },
    ],
    enemies: [],
    decor: { torches: [3, 10, 17, 22] },
})

// Hidden coin vault (entered via the marked pipe at 1-4 col 71) — #10133.
// The castle's answer to the bonus room: same safe-room law (no enemies, ? blocks
// that pay coins, a legible exit pipe), but it wears the castle palette — stone
// floor, brick ceiling, torches — so it reads as a room INSIDE the dungeon, not
// the overworld's bonus room in a dark skin. The reward is small on purpose:
// nine ?-blocks plus a coin pair by the exit, half the BONUS room's density —
// this is a breather on the way to Bowser, not a farm.
const VAULT = buildLevel({
    id: 'VAULT', cols: 26, bg: 'castle', bonus: true, exitCol: 22,
    build(a) {
        a.ground(0, 25)
        a.row(0, 25, 2, BRICK)          // ceiling
        a.wall(0, 3, 12)                // left wall
        a.wall(25, 3, 12)               // right wall
        // the vault's pay: ? blocks that pay coins when punched (BONUS's law)
        for (let c = 4; c <= 14; c += 2) a.set(c, 9, QUESTION)
        for (let c = 6; c <= 12; c += 3) a.set(c, 6, QUESTION)
        a.pipe(22, 2)                   // exit pipe
    },
    coinArcs: [
        { c: 17, r: 11 }, { c: 18, r: 11 }, { c: 19, r: 11 },
    ],
    enemies: [],
    decor: { torches: [3, 10, 17, 24] },
})

// Linear progression is just 1-1; LEVEL_2 (underground), BONUS and VAULT are
// pipe-reached detour rooms that warp you back (1-1 for the first two, 1-4 for
// the vault — see vaultCol on LEVEL_4).
// World 1-3 (athletic). The ground is the exception here rather than the rule: every
// long gap is crossed on floating platforms, so PITS and PLATFORMS must agree exactly -
// a gap with no platform over it is not a hard jump, it is an unavoidable death.
const LEVEL_3 = buildLevel({
    id: '1-3', cols: 196, bg: 'sky', flagCol: 178, castleCol: 185,
    shroomCols: [11],
    build(a) {
        a.ground(0, 195)
        const PITS = [[16, 24], [30, 40], [47, 57], [64, 70], [96, 106], [122, 130], [150, 157]]
        for (const [c1, c2] of PITS) for (let c = c1; c <= c2; c++) { a.set(c, 13, EMPTY); a.set(c, 14, EMPTY) }
        // Every pit gets a platform chain. Alternating heights give the run a rhythm
        // instead of one flat catwalk: high-low-high forces a landing, not just a hold.
        const PLATFORMS = [
            [17, 19, 9], [21, 23, 8], [24, 24, 10],
            [31, 33, 9], [38, 40, 9],
            [48, 50, 8], [52, 54, 9], [55, 57, 7],
            [65, 67, 9], [68, 70, 8],
            [97, 99, 9], [101, 103, 8], [104, 106, 9],
            [123, 125, 8], [127, 129, 9],
            [151, 153, 9], [155, 157, 8],
        ]
        for (const [c1, c2, r] of PLATFORMS) a.row(c1, c2, r, r <= 7 ? BRICK : SOLID)
        // The opening has to announce "athletic" on the FIRST screen. It didn't: the first
        // pit sits at col 16 and the viewport is exactly 16 tiles wide, so the whole opening
        // was flat empty ground under a blue sky - indistinguishable from 1-1 apart from the
        // HUD number. These overhead platforms (and the coins strung along them) put the
        // level's actual verb - jumping between floating islands - on screen at x=0. They
        // sit above the ground path rather than replacing it, so the run stays fair.
        a.row(3, 5, 8, BRICK)
        a.row(7, 9, 6, BRICK)
        a.row(12, 14, 8, SOLID)
        a.set(11, 9, QUESTION)
        a.row(78, 84, 5, BRICK); a.set(81, 5, QUESTION)
        a.row(86, 92, 9, BRICK); a.set(89, 9, QUESTION)
        a.row(110, 116, 6, BRICK); a.set(113, 6, QUESTION)
        a.row(136, 142, 9, BRICK)
        // Hidden 1-UP (#6134): capping the brick run. The pit [150,157] takeoff
        // is ~148 and the goomba-152 hop fires ~149 — both arc AWAY from 143,
        // so no certified line ever rises into it.
        a.set(143, 9, HIDDEN)
        // #10091: the canopy attics — three static half-solid shelves (SEMI, id 9),
        // the level's first one-way decks. Each sits over a ground strip, never over
        // a pit, so falling off is always safe; each is reached by jumping up through
        // from an existing island or the ground below. The certified autopilot route
        // never sees them (solidAt refuses SEMI), so the run is unchanged — they are
        // pure optional content: climb, collect, drop back down.
        a.row(72, 75, 6, SEMI)    // off island 78-84 r5 (step left) or the ground strip [71,95]
        a.row(86, 89, 5, SEMI)    // attic over island 86-92 r9 — jump up through from the island
        a.row(131, 134, 6, SEMI)  // off island 136-142 r9 (step left) or the ground strip [131,149]
        a.stairUp(164, 8)
        a.set(178, 12, SOLID)
    },
    // #9943: the mid-chain segment over pit [30,40] ([35,37,7]) is a ferry, not a
    // tile row — the athletic chain's first moving platform. The 3-tile deck's left
    // column ping-pongs cols 34..36 at row 7 (covers 34..38): hop on from [31,33,9],
    // ride, hop off at [38,40,9]. The static chain still crosses without it (col 33
    // -> col 38 is a 5-column hop, inside levelcheck's REACH 7 / MAX_GAP 6), so the
    // lift is a new verb, not a wall — and its coin rides the deck, keeping the
    // coin trail a true route hint for a moving landing.
    lifts: [
        { c1: 34, c2: 36, r: 7, w: 3, spd: 0.5, phase: 0 },
    ],
    // Coins ride the platform chains - in an athletic level the coin trail IS the route
    // hint, showing where the next landing is before you have committed to the jump.
    coinArcs: [
        { c: 3, r: 5 }, { c: 5, r: 5 }, { c: 7, r: 3 }, { c: 9, r: 3 }, { c: 12, r: 5 }, { c: 14, r: 5 },
        { c: 17, r: 6 }, { c: 19, r: 6 }, { c: 21, r: 5 }, { c: 23, r: 5 },
        { c: 31, r: 6 }, { c: 33, r: 6 }, { c: 36, r: 4, lift: 0 }, { c: 39, r: 6 },
        { c: 48, r: 5 }, { c: 50, r: 5 }, { c: 53, r: 6 }, { c: 56, r: 4 },
        { c: 65, r: 6 }, { c: 69, r: 5 },
        { c: 72, r: 5 }, { c: 74, r: 5 },   // #10091: canopy shelf A (72-75 r6)
        { c: 79, r: 3 }, { c: 80, r: 3 }, { c: 82, r: 3 }, { c: 83, r: 3 },
        { c: 87, r: 4 }, { c: 89, r: 4 },   // #10091: canopy shelf B (86-89 r5)
        { c: 97, r: 6 }, { c: 99, r: 6 }, { c: 102, r: 5 }, { c: 105, r: 6 },
        { c: 111, r: 3 }, { c: 112, r: 3 }, { c: 114, r: 3 }, { c: 115, r: 3 },
        { c: 124, r: 5 }, { c: 128, r: 6 },
        { c: 131, r: 5 }, { c: 133, r: 5 }, // #10091: canopy shelf C (131-134 r6)
        { c: 151, r: 6 }, { c: 153, r: 6 }, { c: 156, r: 5 },
    ],
    enemies: [
        // #10008: the cloud riders hover over the SOLID strips flanking the pit
        // chains — col 27 (strip [25,29] between pits 1 and 2) and col 60 (strip
        // [58,63] between pits 3 and 4) — never over a pit: a dropped spiny over
        // a pit falls into the void. Row 5 (y=80) is clear of every platform and
        // coin cell in those columns; drops land on the ground deterministically.
        { type: 'lakitu', c: 27, r: 5 }, { type: 'lakitu', c: 60, r: 5 },
        { type: 'koopa', c: 20 }, { type: 'goomba', c: 33 }, { type: 'koopa', c: 39 },
        { type: 'goomba', c: 50 }, { type: 'koopa', c: 56 }, { type: 'goomba', c: 66 },
        { type: 'goomba', c: 79 }, { type: 'koopa', c: 88 }, { type: 'goomba', c: 90 },
        { type: 'koopa', c: 99 }, { type: 'goomba', c: 105 }, { type: 'koopa', c: 112 },
        { type: 'goomba', c: 124 }, { type: 'koopa', c: 138 }, { type: 'goomba', c: 139 },
        { type: 'goomba', c: 152 },
    ],
    // #10950: 1-3 wore one cloud per view (11-12 col spacing at 0.4 parallax)
    // and 30-col holes on the ground line. Clouds filled to the 5-6 col rhythm,
    // bushes and small hills close the ground. Adds only; index 0 of each array
    // stays put (cloud 0 = col 6, hill 0 = the big hill at col 1). Pure decor.
    decor: {
        clouds: [6, 11, 17, 22, 28, 33, 39, 44, 50, 55, 61, 66, 72, 78, 84, 89, 95, 100, 106, 112, 118, 123, 129, 135, 141, 147, 152, 158, 164, 170],
        bushes: [3, 13, 23, 34, 55, 64, 74, 84, 94, 105, 118, 129, 138, 146, 157], hills: [[1, 1], [12, 0], [27, 0], [45, 1], [60, 0], [76, 0], [92, 0], [110, 1], [125, 0], [140, 0], [155, 0], [166, 1]],
    },
})

// World 1-4 (castle). Two hazards the rest of the game does not have:
//   LAVA   - gaps whose floor is lava. Still lethal on a fall, but drawn, so you can
//            see the edge instead of guessing it in the dark.
//   FIREBAR - a pivot with `len` flame balls on an arm, sweeping a full circle. It is
//            pure rotating geometry: it does not respect the tilemap, so a bar placed
//            with too little clearance sweeps through a wall. The usable band is narrow
//            here because 1-4 has a brick ceiling at row 2 (bottom y=48) and a floor at
//            row 13 (top y=208), so a pivot at y must satisfy 48 + radius < y < 208 -
//            radius, where radius = len*14 + 6. That leaves rows 6..9 for a len-3 bar and
//            only rows 7..8 for a len-4 one — a len-4 bar at row 9 reaches the floor.
//
// #10113: THE ENTRY MAZE. The original 1-4 is a maze — several small connected
// rooms before the castle — and the clone's was one straight run. Three doorway
// dividers (D1 col 18, D2 col 38, D3 col 52; solid rows 3-9 under the ceiling,
// open rows 10-12 at the ground) cut cols 0-52 into three rooms, and each of
// rooms 2 and 3 carries a real choice of path: room 2's brick climb at 24-27
// over lava 22-25 (coin line 26/28) vs the ground jump; room 3's high walkway
// (row 10, cols 43-47, coin line 41/43/45, mounted by a tap jump from the
// cols 39-41 run-up) over lava 42-46 vs the ground hop plus the wall at 50.
// Both routes rejoin before the next door. The doors are
// walk-throughs, never climbs (the slab above has no headroom), and every new
// structure keeps the firebar sweep boxes clear (col 31's cols 28-34 rows 3-9,
// col 57's cols 53-61 rows 3-11) — levelcheck proves the clearance and the
// reachable chain on the real tilemap. The hazard approach (cols 53-140) and
// the Bowser finale (141-175) are byte-identical: bowsercheck is the
// regression, and the hidden 1-UP (col 6), the four spinies and the two bills
// keep their mariocheck pins.
//
// BOWSER (#9943). The original is SUPER MARIO BROS. (NES, 1985); the world-final
// castle fight and its five signature features:
//   1. A BRIDGE over lava — the last stretch of 1-4 is a plank walkway laid across
//      the fire, not solid floor.
//   2. Bowser himself — a big fire-breathing, hopping boss that patrols the
//      bridge. Any contact with him hurts Mario, stomp included: like the spiny
//      and the bill there is no safe side, but he is the boss version of the law.
//   3. His flame — breath thrown horizontally at Mario, lethal like every other
//      fire in the cabinet (die(), not hurt()).
//   4. The AXE at the far end — the one thing that kills him. Fireballs and stomps
//      do nothing (a fireball is consumed on contact, exactly like the buzzy's
//      shell shrugs it off, but it never harms him); the star passes through too.
//   5. The collapse — touching the axe drops the bridge, and Bowser falls with it
//      into the lava. Only then is the walk to the flagpole clear.
// The bridge span is declared twice on purpose: `lava` carries [141,154] so the
// fire is drawn and the fall kills, `bridge` names the same span so the planks can
// be un-floorred when it falls. levelcheck reads the BRIDGE tile over lava as the
// intentional floor it is.
//            `npm run levelcheck` proves clearance against the real tilemap.
const LEVEL_4 = buildLevel({
    id: '1-4', cols: 176, bg: 'castle', flagCol: 160, castleCol: 167,
    // #10133: the warp zone — the marked pipe at 71-72 warps down to the VAULT
    // coin room; the detour warps back to col 75 (vaultCol + 4, the open pocket
    // east of wall 74 and west of firebar 80's sweep).
    vaultCol: 71,
    lava: [[22, 25], [42, 46], [66, 70], [90, 94], [112, 116], [134, 138], [141, 154]],
    // #9943: the Bowser bridge — BRIDGE planks laid over lava[6]. Same span in
    // both fields: `lava` draws the fire and kills the fall, `bridge` names the
    // span the axe un-floorrs.
    bridge: [141, 154],
    axeCol: 155,
    firebars: [
        { c: 31, r: 6, len: 3, spd: 0.030, phase: 0.0 },
        { c: 57, r: 7, len: 4, spd: -0.026, phase: 1.2 },
        { c: 80, r: 7, len: 3, spd: 0.034, phase: 2.4 },
        { c: 104, r: 7, len: 4, spd: -0.030, phase: 0.6 },
        { c: 128, r: 6, len: 3, spd: 0.028, phase: 1.8 },
    ],
    // #12605 (scout round 2): the podoo leap columns — the original's castle
    // jumps its lava flames out of every pool but the bridge's (the axe span is
    // Bowser's floor; the original's bridge lava is inert). One flame per pool,
    // at the declared column: the pool's center where the water is open, the
    // west lip where a climb deck covers the middle (pool 0's brick climb
    // 24-27, pool 2's high walkway 43-47) — the flame never leaps through
    // masonry the player climbs, and the open-water hop still meets it.
    podoo: [22, 42, 68, 92, 114, 136],
    build(a) {
        a.ground(0, 175)
        for (const [c1, c2] of [[22, 25], [42, 46], [66, 70], [90, 94], [112, 116], [134, 138], [141, 154]])
            for (let c = c1; c <= c2; c++) { a.set(c, 13, EMPTY); a.set(c, 14, EMPTY) }
        a.row(0, 175, 2, BRICK)                 // low brick ceiling: this is a dungeon
        // Hidden 1-UP (#6134): the opening corridor. The goomba-16 hop fires
        // ~12 and the first lava is at 22 — nothing makes a player (or the
        // autopilot) jump before col 12, so the block stays a secret.
        a.set(6, 9, HIDDEN)
        // Stalactites / hanging walls you run under, and low walls you hop. Alternating
        // them squeezes the corridor so the firebars have teeth without being unfair.
        a.wall(12, 3, 7)
        // #10113: the entry maze. Three doorway dividers (solid rows 3-9 under the brick
        // ceiling, open rows 10-12 at the ground) cut the front half into connected rooms;
        // the doors are ground-level walk-throughs, never climbs (rows 3-9 are one slab,
        // so the crown has no headroom and levelcheck's surfaces() refuses it).
        a.wall(18, 3, 9)
        a.wall(36, 3, 6); a.wall(38, 3, 9); a.wall(50, 9, 12); a.wall(52, 3, 9)
        a.wall(62, 3, 8); a.wall(74, 9, 12)
        // #10133: the warp zone. A marked (gold) pipe at 71-72 — the landing spot of
        // the certified jump over lava [66,70] — warps down to the VAULT coin room.
        // Clear of firebar 57's sweep (cols 53-61) and firebar 80's sweep (cols 77-83);
        // no enemy patrol reaches it (goomba 60 west of wall 62, koopa 84 east of
        // wall 74). The pipe top is a certified surface: solid with two clear rows.
        a.pipe(71, 2)
        a.wall(86, 3, 6); a.wall(98, 9, 12)
        a.wall(120, 3, 7)
        // Room 2's choice: the bricks at 24-27 (row 9) are the climb over lava 22-25 —
        // the coin line at 26/28 pays it, and a fall off the west end is the lava.
        a.row(24, 27, 9, BRICK)
        // Room 3's choice: the high walkway (row 10, cols 43-47) carries the coin line
        // over the lava's east half; the run-up is cols 39-41 and a running tap jump
        // mounts the deck — the ground route hops the whole pool (41 -> 47) plus the
        // wall-50 step, and a held jump flies clean over the deck to safe ground at
        // 48-49. Two laws shape it. Row 10, not 9: a tap jump rises ~67px at speed,
        // so row 9's top (144) is a 2px knife-edge over the lava while row 10's top
        // (160) catches every tap from the run-up. And the deck starts at col 43, a
        // full two columns past the last run-up column: collideX tests the body's
        // whole height, so an edge closer than ~2 tiles gets head-bumped mid-rise
        // (feet still inside row 10 at the crossing) and the mount dies on the wall.
        // BRICK, not SEMI: the high route is a certified surface, not garnish. Both
        // routes rejoin before doorway D3 (col 52).
        a.row(43, 47, 10, BRICK)
        a.row(48, 52, 6, BRICK)
        a.row(96, 99, 9, BRICK); a.set(97, 9, QUESTION)
        // #9943: the Bowser bridge. The span over lava[6] is plank floor (row 13,
        // flush with the ground) with open lava under it; the old tail clutter
        // (wall 144, brick row 146-150, stair 148) is gone — the bridge IS the
        // last stretch. The axe stands on solid ground just past the far end.
        a.row(141, 154, 13, BRIDGE)
        a.set(160, 12, SOLID)
    },
    coinArcs: [
        { c: 26, r: 6 }, { c: 28, r: 6 }, { c: 41, r: 7 }, { c: 43, r: 7 }, { c: 45, r: 7 },
        { c: 49, r: 3 }, { c: 51, r: 3 },
        { c: 96, r: 6 }, { c: 98, r: 6 },
    ],
    enemies: [
        // #10113: room 3 runs bare — its solid spans (39-41, 47-49) are one to
        // three tiles wide between lava and walls, and enemyCollide has no ledge
        // logic: a goomba here either walks off into the lava or loiters through
        // the open doorways into the other rooms. The lava hop itself is the
        // room's teeth; the spiny at 58 guards the rejoin.
        { type: 'goomba', c: 16 }, { type: 'koopa', c: 34 },
        { type: 'koopa', c: 55 }, { type: 'goomba', c: 60 }, { type: 'goomba', c: 79 },
        { type: 'koopa', c: 84 }, { type: 'goomba', c: 101 }, { type: 'koopa', c: 108 },
        // #9943: the goomba that guarded the tail (col 142) moved to 119 — the
        // bridge span 141-154 is Bowser's floor now, and the ground between the
        // last two lava pools is too narrow for a patrol of its own.
        { type: 'goomba', c: 119 }, { type: 'goomba', c: 122 }, { type: 'koopa', c: 132 },
        // #9943: the spiny joins the castle roster — one per ground span between the
        // lava pits (the original's spinies are castle/fortress enemies), so the
        // no-stomp hazard escalates through the world-final dungeon instead of
        // arriving all at once. Columns sit clear of the lava and the hanging walls.
        { type: 'spiny', c: 30 }, { type: 'spiny', c: 58 },
        { type: 'spiny', c: 104 }, { type: 'spiny', c: 126 },
        // #10007: the Bullet Bill joins the castle roster — the original's flying
        // bill. Two posts: a mid-castle bill (col 110) and the long bill (col 129),
        // a 31-tile flight over the 112-116 lava pit. Both ride the low flight band,
        // fly left and die on the first wall (the 98 low wall) or off camera —
        // columns sit clear of the spiny's test lane and every pin column.
        { type: 'bill', c: 110 }, { type: 'bill', c: 129 },
        // #9943: Bowser guards the bridge — the world-final boss. He patrols the
        // plank span over lava[6], hops, and breathes fire at Mario. The axe at
        // col 155 is the only thing that kills him (see the LEVEL_4 design note).
        { type: 'bowser', c: 148 },
    ],
    decor: {
        clouds: [], bushes: [],
        torches: [4, 14, 20, 28, 40, 46, 54, 68, 82, 96, 110, 124, 138, 152, 164],
    },
})

// The main progression. 1-2 and the bonus room are NOT here on purpose - they are pipe
// detours that warp back (see warpCol/downCol on LEVEL_1), which is how the original
// handles them too. Clearing 1-4 is the game: advanceLevel() falls through to state='win'.
const LEVELS = [LEVEL_1, LEVEL_3, LEVEL_4]

const SuperMarioGame = () => {
    const canvasRef = useRef(null)
    const containerRef = useRef(null)
    const [paused, setPaused] = React.useState(false)
    const pausedRef = useRef(false)
    const navigate = useNavigate()
    const navigateRef = useRef(navigate)
    navigateRef.current = navigate
    const apiRef = useRef(null)
    const [ui, setUi] = React.useState({ screen: 'attract', sel: 0 })

    // WATCH (#1637 b31): React mirror of the seat flip — while watching, the
    // engine's own deterministic autopilot (menu option 3's driver, which
    // autopilotcheck certifies clears 1-1 perfectly, all lives, no deaths)
    // holds the overalls (mode === 'autopilot').
    const [watching, setWatching] = React.useState(false)
    const watchingRef = useRef(false)
    const [noGuide, setNoGuide] = React.useState(false)
    const noGuideTimer = useRef(0)

    const handleResume = () => {
        setPaused(false)
        pausedRef.current = false
        canvasRef.current?.focus()
    }

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        let animationFrameId

        let viewWidth = 0, viewHeight = 0

        // ---- physics constants ----
        const GRAVITY = 0.5
        const GRAVITY_HOLD = 0.27
        const MAX_FALL = 9
        const WALK_ACCEL = 0.09
        const RUN_ACCEL = 0.14
        const WALK_MAX = 1.9
        const RUN_MAX = 3.3
        const FRICTION = 0.86
        const JUMP_VEL = -7.7

        // ---- input ----
        const keys = { left: false, right: false, run: false, down: false, jump: false }
        let jumpLatch = false
        let fireLatch = false
        let firePressed = false
        let fireCooldown = 0

        // ---- game state ----
        let state = 'attract' // attract | menu | play | dying | levelclear | gameover | win | intro | flag | warp
        let menuSel = 0       // highlighted options-menu row
        let mode = 'play'     // play | autopilot | evolve
        let levelIndex = 0
        let level = LEVELS[0]
        let score = 0, coins = 0, lives = 3
        let timer = 400, timerAcc = 0
        let tick = 0
        let transitionTimer = 0
        let cameraX = 0
        let introTimer = 0
        let flagPhase = ''
        let flagT = 0
        let stompChain = 0   // #9893: consecutive airborne stomps; dies on landing
        let hurried = false  // #9893: hurry-up tempo already fired for this room
        let flagGrabY = 0    // #9893: where the pole was actually grabbed
        let warpT = 0
        let warpDir = 'in'   // 'in' descending into pipe | 'out' returning
        let warpDest = null        // room to load after descending
        let warpReturnDef = null   // room to return to after the detour
        let warpReturnCol = 0

        let mario = null
        let seed, rand = seedRng(1)
        let enemies = []
        let coinsArr = []
        let shrooms = []
        let bars = []          // firebars (castle): rotating flame arms, see LEVEL_4
        let podoo = []         // #12605: podoo (castle): lava flames that jump, see LEVEL_4
        let lifts = []         // #9943: lifts (1-3): one-way ferry decks, see LEVEL_3
        let fireballs = []
        let hammers = []       // #10001: the hammer bros' thrown hammers — projectiles, not enemies
        // #9943: Bowser's breath — his own projectile lane, separate from Mario's
        // fireballs so the immunity rules never cross. The collapse flag: set by
        // the axe, refused by solidAt() for BRIDGE tiles, cleared by loadRoom().
        let bowserFires = []
        let bridgeDown = false
        let axeTaken = false
        let particles = []
        let popups = []

        const spawnMario = (power) => {
            const big = power && power !== 'small'
            return {
                x: 40, y: (13 * TILE) - (big ? 28 : 16), w: 12, h: big ? 28 : 16,
                vx: 0, vy: 0, onGround: false, big, power: power || 'small',
                facing: 1, invuln: 0, star: 0, anim: 0, jumpPressed: false,
            }
        }

        const loadRoom = (def, keepPower, startX, opts) => {
            opts = opts || {}
            if (opts.setIndex !== undefined) levelIndex = opts.setIndex
            level = def
            const power = keepPower && mario ? mario.power : 'small'
            mario = spawnMario(power)
            if (startX !== undefined) mario.x = startX
            cameraX = 0
            timer = 400; timerAcc = 0; hurried = false; stompChain = 0; flagGrabY = 0
            // Buzzy beetle is koopa-sized (the original's sprite is the same
            // 16x24 koopa body in a dark shell) — hard-shell variant, not a
            // goomba-height bug. The hammer bro (#10001) is koopa-sized too:
            // the upright helmeted koopa of the original.
            const tallEnemy = (t) => t === 'koopa' || t === 'buzzy' || t === 'hammerbro'
            // #10007: the Bullet Bill is airborne — it rides the castle's low flight
            // band (6px above the ground: inside the fireball's arc and a sliding
            // shell's reach, clear of a jump), flies left at a constant speed and
            // never touches the ground.
            const isBill = (t) => t === 'bill'
            // #10008 lakitu: the one enemy that does not stand on the floor. It
            // hovers at its spawn row (`r`, default 5) on its cloud — koopa-sized
            // hitbox, no walk vx — and carries the hover/drop fields lakituTick
            // reads. Ground enemies keep the floor-snap spawn below, untouched.
            const skyEnemy = (t) => t === 'lakitu'
            enemies = (def.enemies || []).map(e => {
                // #9943: Bowser is 24x24 (the boss is twice a goomba), walks slower
                // than a koopa, and patrols the bridge span his spawn column sits
                // in — the bounds come from the declared lava pool so moving the
                // bridge moves his leash with it.
                const bowser = e.type === 'bowser'
                const pool = bowser ? (def.lava || []).find(([a, b]) => e.c >= a && e.c <= b) : null
                const h = bowser ? 24 : skyEnemy(e.type) ? 24 : (isBill(e.type) ? 14 : (tallEnemy(e.type) ? 24 : 16))
                // #12577: the platform-aware spawn lift. 1-3 fields its pit-chain
                // enemies ON the chain's columns — but the ground line under those
                // columns is the pit, and a ground-level spawn falls through it the
                // moment the camera wakes it: the player watches an enemy appear at
                // the screen edge and drop into a hole it never touched. A walking
                // ground enemy whose spawn column has no surface at the ground line
                // stands on the chain's lowest deck instead. Ground-solid columns
                // spawn exactly as before — the certified routes never see the lift —
                // and the airborne types, plants, bowser and shells keep their own
                // spawn laws. solidAt refuses SEMI/HIDDEN (#6134 discipline), so a
                // deck the enemy physics cannot see is never a lift target.
                let y = bowser ? (13 * TILE) - 24 : skyEnemy(e.type) ? (e.r ?? 5) * TILE : (isBill(e.type) ? (13 * TILE) - 20 : (13 * TILE) - h)
                if (!bowser && !skyEnemy(e.type) && !isBill(e.type) && !solidAt(e.c, 13)) {
                    for (let r = 12; r >= 3; r--) if (solidAt(e.c, r)) { y = r * TILE - h; break }
                }
                return {
                    type: e.type,
                    x: e.c * TILE,
                    y,
                    w: bowser ? 24 : isBill(e.type) ? 16 : 14,
                    h,
                    vx: bowser ? -0.4 : skyEnemy(e.type) ? 0 : (isBill(e.type) ? -1.2 : -0.6),
                    vy: 0, alive: true, shell: false, still: false, anim: 0, squash: 0, flip: false, grace: 0,
                    baseY: skyEnemy(e.type) ? (e.r ?? 5) * TILE : 0, t: 0, dropT: 132,
                    ...(bowser ? {
                        jumpT: 150, fireT: 90, dying: false, splashed: false, mouth: 0,
                        minX: pool ? pool[0] * TILE : e.c * TILE - 64,
                        maxX: pool ? (pool[1] + 1) * TILE - 24 : e.c * TILE + 64,
                    } : {}),
                }
            })
            // Piranha plants live in pipes: find the pipe top under each spawn column
            // rather than hard-coding a height, so moving a pipe cannot desync them.
            const pipeTopRow = (c) => {
                for (let r = 0; r < 13; r++) if (def.grid[r] && def.grid[r][c] === PIPE) return r
                return 13
            }
            for (const p of def.plants || []) {
                const top = pipeTopRow(p.c) * TILE
                enemies.push({
                    // centre the 12px plant in the 16px pipe mouth (was `TILE - PLANT_W/2`,
                    // which hung it 6px off the pipe's right shoulder)
                    type: 'plant', x: p.c * TILE + (TILE - PLANT_W) / 2, y: top, w: PLANT_W, h: 0,
                    vx: 0, vy: 0, alive: true, anim: 0, squash: 0, flip: false, grace: 0,
                    pipeTop: top, pipeCol: p.c, delay: p.delay || 0, t: 0, out: 0,
                })
            }
            // #9943: lifts — the 1-3 ferries. Pure geometry like the firebars: a deck
            // (x, row, width in tiles) whose left column ping-pongs between c1 and c2.
            // Built before the coins so a coinArc can ride one (lift index + offset).
            lifts = (def.lifts || []).map(l => ({
                x: l.c1 * TILE, r: l.r, w: (l.w || 3) * TILE,
                c1: l.c1, c2: l.c2, spd: l.spd || 0.5,
                dir: 1, dx: 0, span: (l.c2 - l.c1) * TILE,
            }))
            coinsArr = (def.coinArcs || []).map(cc => ({
                x: cc.c * TILE + 4, y: cc.r * TILE + 4, w: 8, h: 8, taken: false, anim: rand() * 6,
                lift: cc.lift != null ? lifts[cc.lift] || null : null, liftOff: 0,
            }))
            for (const co of coinsArr) if (co.lift) co.liftOff = co.x - co.lift.x
            shrooms = []
            // Firebars are pure geometry: a pivot, an angle, and `len` flame balls strung
            // out along the arm. No gravity, no collision with the level - they sweep
            // through whatever is there, exactly as they do in the original castle.
            bars = (def.firebars || []).map(f => ({
                x: f.c * TILE + TILE / 2, y: f.r * TILE + TILE / 2,
                len: f.len || 3, ang: f.phase || 0, spd: f.spd || 0.03, c: f.c, r: f.r,
            }))
            // #12605: podoo — the castle's jumping lava flame (the original's
            // castle hazard, NES 1985). Pure geometry like the firebars: one
            // flame per declared pool, at its declared leap column, launched
            // from the lava surface (13*TILE, the same line the lava is drawn
            // on), gravity
            // arcs it back under, the pool rests, then it jumps again. The
            // pools are staggered by index so the castle never pulses in sync.
            // Off-camera pools freeze mid-cycle (the house off-camera law, the
            // bills' own). The flame is not an enemy: it lives in its own array
            // like the hammers and the breath, so fireballs, shells and stomps
            // never meet it — only Mario's body does, and only when the star
            // is not carrying him through.
            podoo = (def.podoo || []).map((c, i) => ({
                x: c * TILE + TILE / 2, ph: i,
                y: 13 * TILE, vy: 0, up: false, anim: i * 1.7,
                wait: 40 + i * 37,
            }))
            fireballs = []
            hammers = []
            // #9943: every fresh room re-hangs the bridge and re-claims the axe —
            // the grid is shared and never mutated, so the collapse lives only in
            // these flags, and a death (which reloads the room) rebuilds the fight.
            bowserFires = []
            bridgeDown = false
            axeTaken = false
            particles = []
            popups = []
            fireCooldown = 0
            state = opts.state || 'intro'
            introTimer = 110
        }

        const loadLevel = (idx, keepPower) => loadRoom(LEVELS[idx], keepPower, undefined, { setIndex: idx })

        // ---- warp pipes <-> detour rooms (bonus room, underground) ----
        const warpDown = (dest, returnDef, returnCol) => {
            state = 'warp'; warpDir = 'in'; warpT = 0
            mario.vx = 0
            warpDest = dest; warpReturnDef = returnDef; warpReturnCol = returnCol
            audioController.stopMusic()
            audioController.playSweep(600, 120, 0.5, 'square', 0.16)  // descend
        }
        const warpUp = () => {
            const idx = LEVELS.indexOf(warpReturnDef)
            loadRoom(warpReturnDef, true, warpReturnCol * TILE, { state: 'warp', setIndex: idx >= 0 ? idx : levelIndex })
            mario.y = VIEW_H + 20
            warpDir = 'out'; warpT = 0
            audioController.stopMusic()
            audioController.playSweep(120, 600, 0.5, 'square', 0.16)  // rise
        }
        const enterBonus = () => warpDown(BONUS, LEVEL_1, (level.warpCol + 3))
        const enterUnder = () => warpDown(LEVEL_2, LEVEL_1, 158)
        // #10133: the castle's warp zone — down the marked pipe at vaultCol, back
        // to the open pocket at vaultCol + 4 (wall 74 blocks vaultCol + 3).
        const enterVault = () => warpDown(VAULT, LEVEL_4, (level.vaultCol + 4))
        const completeLevel = () => {
            if (level.bonus || level.detour) warpUp()
            else levelClear()
        }

        const resetGame = () => {
            seed = seedFromQuery(window.location.search) ?? Math.floor(Math.random() * 1000000)
            rand = seedRng(seed)
            tick = 0
            score = 0; coins = 0; lives = 3
            mario = spawnMario('small')
            loadLevel(0)
        }

        // ---- resize ----
        const resize = () => {
            if (!canvas || !containerRef.current) return
            const { width, height } = containerRef.current.getBoundingClientRect()
            const dpr = window.devicePixelRatio || 1
            canvas.width = width * dpr
            canvas.height = height * dpr
            canvas.style.width = `${width}px`
            canvas.style.height = `${height}px`
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            viewWidth = width
            viewHeight = height
            ctx.imageSmoothingEnabled = false
        }
        window.addEventListener('resize', resize)
        resize()

        // ---- input handlers ----
        // ---- options menu ----
        const startPlay = (m) => { mode = m; audioController.init(); resetGame() }
        const startAutopilot = () => { apHold = 0; mode = 'autopilot'; audioController.init(); resetGame() }

        // ---- WATCH (#1637 b31) ----
        // The proven route is this engine's OWN rule-based autopilot — the same
        // driver autopilotcheck races to the flagpole with zero deaths on every
        // pass. The seat flips the mode, never installs a second brain, so every
        // decision stays reactive against live sim state (Rogue law): seat and
        // hand-back mid-run are honest. The seat lives on 1-1 — that is the
        // sector the harness certifies; elsewhere Y declines with the shared
        // no-guide copy (ROBOTLAB law).
        const seat = () => {
            mode = 'autopilot'
            apHold = 0
            watchingRef.current = true
            setWatching(true)
            playWatchStart()
        }
        const release = (blip = true) => {
            mode = 'play'
            watchingRef.current = false
            setWatching(false)
            // Hand back with clean hands: the autopilot writes `keys` every
            // tick, and a player taking over must not inherit a held run button.
            keys.left = false; keys.right = false; keys.run = false; keys.down = false
            keys.jump = false; jumpLatch = false
            if (blip) playWatchStop()
        }
        const declineWatch = () => {
            setNoGuide(true)
            clearTimeout(noGuideTimer.current)
            noGuideTimer.current = setTimeout(() => setNoGuide(false), 1500)
        }
        const canWatch = () => (state === 'play' || state === 'intro') && mode === 'play' && levelIndex <= 1 && !pausedRef.current
        const chooseOption = (i) => {
            menuSel = i
            if (i === 0) startPlay('play')
            else if (i === 1) navigateRef.current('/mario-classic')
            else if (i === 2) startAutopilot()
            else if (i === 3) startEvolve()
        }

        const handleKeyDown = (e) => {
            const c = e.code
            // Options menu navigation
            if (state === 'menu') {
                if (c === 'Digit1' || c === 'Numpad1') { chooseOption(0); return }
                if (c === 'Digit2' || c === 'Numpad2') { chooseOption(1); return }
                if (c === 'Digit3' || c === 'Numpad3') { chooseOption(2); return }
                if (c === 'Digit4' || c === 'Numpad4') { chooseOption(3); return }
                if (c === 'ArrowUp') { menuSel = (menuSel + MENU.length - 1) % MENU.length; return }
                if (c === 'ArrowDown') { menuSel = (menuSel + 1) % MENU.length; return }
                if (c === 'Space' || c === 'Enter' || c === 'KeyZ') { chooseOption(menuSel); return }
                if (c === 'Escape' || c === 'Backspace') { state = 'attract'; return }
                return
            }
            // '?' at the title opens the Options menu; in-game it pauses.
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                if (state === 'attract') { state = 'menu'; audioController.init(); return }
                const s = !pausedRef.current
                pausedRef.current = s; setPaused(s)
                return
            }
            if (pausedRef.current) return

            // WATCH (#1637 b31): Y toggles the certified autopilot. On attract
            // or an ended run it starts a fresh run AND seats — the proven
            // route runs from tick 0 (b24 law). Anywhere else (menu, the
            // uncertified sectors) it declines honestly instead of faking a guide.
            if (isWatchKey(e)) {
                e.preventDefault()
                if (watchingRef.current) { release(); return }
                if (state === 'attract' || state === 'gameover' || state === 'win') {
                    apHold = 0
                    resetGame()
                    audioController.init()
                    seat()
                    return
                }
                if (canWatch()) seat()
                else declineWatch()
                return
            }

            if (state === 'attract' || state === 'gameover' || state === 'win') {
                // don't let a lone modifier (e.g. Shift on the way to '?') start the game
                if (['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(c)) return
                mode = 'play'; apHold = 0
                watchingRef.current = false; setWatching(false) // #1637 watch never lingers — a fresh run starts in your hands
                resetGame()
                audioController.init()
                e.preventDefault()
                return
            }

            // #1637 any driving key takes the overalls back (chrome keys exempt);
            // the key itself still applies below — the player continues from here.
            if (watchingRef.current && isTakeoverKey(e)) release()

            if (c === 'ArrowLeft' || c === 'KeyA') keys.left = true
            else if (c === 'ArrowRight' || c === 'KeyD') keys.right = true
            else if (c === 'ArrowUp' || c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyX') keys.run = true
            else if (c === 'ArrowDown' || c === 'KeyS') keys.down = true
            else if (c === 'Space' || c === 'KeyZ' || c === 'ArrowUp') { keys.jump = true; if (!jumpLatch) { jumpLatch = true; mario && (mario.jumpPressed = true) } }
            else if (c === 'KeyF' || c === 'KeyB' || c === 'ControlLeft' || c === 'ControlRight') { if (!fireLatch) { fireLatch = true; firePressed = true } }

            if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(c)) e.preventDefault()
        }
        const handleKeyUp = (e) => {
            const c = e.code
            if (c === 'ArrowLeft' || c === 'KeyA') keys.left = false
            else if (c === 'ArrowRight' || c === 'KeyD') keys.right = false
            else if (c === 'ArrowUp' || c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyX') keys.run = false
            else if (c === 'ArrowDown' || c === 'KeyS') keys.down = false
            else if (c === 'Space' || c === 'KeyZ' || c === 'ArrowUp') { keys.jump = false; jumpLatch = false }
            else if (c === 'KeyF' || c === 'KeyB' || c === 'ControlLeft' || c === 'ControlRight') { fireLatch = false }
        }
        window.addEventListener('keydown', handleKeyDown)
        window.addEventListener('keyup', handleKeyUp)

        const handleCanvasTap = () => {
            if (state === 'attract') { mode = 'play'; apHold = 0; resetGame(); audioController.init() }
            else if (state === 'gameover' || state === 'win') { mode = 'play'; apHold = 0; resetGame(); audioController.init() }
            else if (watchingRef.current) release() // #1637 a tap on the field hands the seat back
        }
        canvas.addEventListener('pointerdown', handleCanvasTap)

        // ---- helpers ----
        const solidAt = (c, r) => {
            if (r < 0 || r >= ROWS || c < 0 || c >= level.cols) return false
            const t = level.grid[r][c]
            // #9943: the axe drops the bridge — once bridgeDown is set, BRIDGE
            // tiles are lava-topped air to every solidAt-based system (Mario,
            // Bowser, fireballs, shells). The grid keeps the planks; only the
            // flag changes, so a room reload hangs the bridge again.
            if (t === BRIDGE && bridgeDown) return false
            return SOLID_SET.has(t)
        }
        // The hidden 1-UP block is invisible to solidAt on purpose (#6134); only
        // the head-bump scan asks for it, so nothing else in the sim changes.
        const hiddenAt = (c, r) => {
            if (r < 0 || r >= ROWS || c < 0 || c >= level.cols) return false
            return level.grid[r][c] === HIDDEN
        }
        const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

        // #9893: the airborne stomp chain. Consecutive kills without landing climb
        // the cabinet's table (100 .. 8000); the 10th of a chain pays a 1UP.
        // Landing resets it (see the enemy loop); rooms reset it in loadRoom.
        const chainScore = (e) => {
            const pts = STOMP_POINTS[Math.min(stompChain, STOMP_POINTS.length - 1)]
            stompChain++
            addScore(pts, e.x, e.y - 8, String(pts)); if (mode === 'evolve') evoBonus += 40
            if (stompChain % 10 === 0) extraLife()
        }

        // #9927: star contact kills — the chart's fixed values (TMK: goomba 100,
        // koopa/shell/plant 200). No chain coupling: the chain is the airborne
        // jump table (#9893); the star pays its own per-enemy table. A plant is
        // removed for good — the pipe keeps it, but the charge took the plant.
        const starKill = (e) => {
            const pts = STAR_KILL_POINTS[e.type] || 200
            if (e.type === 'plant') e.alive = false
            else { e.flip = true; e.vy = -6 }
            spark(e.x + e.w / 2, e.y + e.h / 2, ['#fff0a0', '#fcd800', '#ffffff'], 9, 2.2)
            addScore(pts, e.x, e.y - 8, String(pts)); if (mode === 'evolve') evoBonus += 40
            audioController.playNoise(0.1, 0.18)
        }

        const addScore = (n, x, y, label) => {
            score += n
            if (label) popups.push({ x, y, life: 40, text: label })
        }

        const breakBrick = (c, r) => {
            level.grid[r][c] = EMPTY
            for (let i = 0; i < 4; i++) {
                particles.push({
                    x: c * TILE + 4 + (i % 2) * 6, y: r * TILE + 4 + Math.floor(i / 2) * 6,
                    vx: (i % 2 ? 1.5 : -1.5), vy: -3 - rand() * 2, life: 40, color: C.brick,
                })
            }
            audioController.playNoise(0.12, 0.25)
        }

        const spark = (x, y, colors, n, spread) => {
            for (let i = 0; i < n; i++) {
                const a = (Math.PI * 2 * i) / n + rand() * 0.6
                const s = (spread || 2) + rand() * 1.6
                particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 18 + rand() * 12, max: 30, color: colors[i % colors.length], spark: true, g: 0.12 })
            }
        }

        // ---- autopilot: rule-based perfect-ish runner (drives `keys`) ----
        const groundAt = (c) => solidAt(c, 13) || solidAt(c, 14)
        let apHold = 0
        let apBack = 0   // #2111: >0 = reversing to find a take-off the trajectory sim likes
        let apBackDist = 0 // #2111: px reversed this episode; release only after real runway
        let apWait = 0   // #12582: >0 = parked short of a threatened lip, waiting for the deck to clear
        let apWaitX = 0  // #12582: the lip's first firing x the wait re-checks its arcs from
        let apAirBrake = 0 // #12582: >0 = holding the air brake to touchdown on a deck-pit lip fall
        // DEV-only per-tick autopilot trace (#2111): a 40ms poll cannot see what happens
        // inside a fall, and the col-35 pit-2 death needs the brake verdicts frame by
        // frame. Rows: [tick, levelId, x, y, vx, vy, onGround, wantJump, braking,
        // jumpPressed, pfNoBrake, pfBrake]. Capped; DEV builds only.
        const apTrace = []
        const autopilot = () => {
            const m = mario
            keys.left = false; keys.right = true; keys.run = true; keys.down = false
            const frontCol = Math.floor((m.x + m.w + 1) / TILE)
            const feetRow = Math.floor((m.y + m.h) / TILE)
            let wantJump = false
            let jumpHold = 16   // frames of held jump; short taps land sooner

            // pits / gaps: jump at the edge — armed with a trajectory sim (#2111).
            // simJump mirrors update()'s jump math EXACTLY — hold-gravity frames, air
            // acceleration, collideX, ceiling bumps AND the one-row floor scan — and
            // returns {r,c} of the tile it lands on, or null when the arc dies. The
            // ceiling part is what the flat predictFall below missed: 1-3's r9 platform
            // at col 31 leaves only 48px of headroom over the pit-2 lip, so every jump
            // started from that lip bumps its underside, loses the arc, and drops Mario
            // into the pit. Landing on a ground lip that butts against another pit with
            // overhanging steps (trapAt) is a delayed death — the lip of pit 2 was
            // exactly that — so it does not count as a safe landing either. When no
            // jump from here survives, back up until there is runway and let the
            // early-take-off rule below commit over the lip instead.
            const simJump = (hold, x0) => {
                let x = x0 === undefined ? m.x : x0, y = m.y, vx = m.vx
                let vy = JUMP_VEL - Math.abs(vx) * 0.18
                if (vy >= 0) return null
                for (let t = 0; t < 140; t++) {
                    vy = Math.min(vy + (t <= hold ? GRAVITY_HOLD : GRAVITY), MAX_FALL)
                    vx = Math.min(vx + RUN_ACCEL, RUN_MAX)
                    x += vx
                    {
                        const top = Math.floor(y / TILE), bot = Math.floor((y + m.h - 1) / TILE)
                        const c = Math.floor((x + m.w) / TILE)
                        for (let r = top; r <= bot; r++) if (solidAt(c, r)) { x = c * TILE - m.w; vx = 0; break }
                    }
                    y += vy
                    const l = Math.floor(x / TILE), rt = Math.floor((x + m.w - 1) / TILE)
                    if (vy > 0) {
                        const r = Math.floor((y + m.h) / TILE)
                        for (let c = l; c <= rt; c++) if (solidAt(c, r)) return { r, c }
                    } else {
                        const r = Math.floor(y / TILE)
                        for (let c = l; c <= rt; c++) if (solidAt(c, r)) { y = (r + 1) * TILE; vy = 0; break }
                    }
                    if (y > VIEW_H + 40) return null
                }
                return null
            }
            const trapAt = (land) => {
                if (!land) return true                      // the sim died — worst possible "landing"
                if (land.r < 13) return false               // platform landings hop on by themselves
                if (groundAt(land.c + 1) && groundAt(land.c + 2)) return false
                for (let c = land.c + 1; c <= land.c + 6; c++) {
                    if (groundAt(c)) break
                    for (let r = 6; r <= 11; r++) if (solidAt(c, r)) return true   // floating steps over the next pit
                }
                return false
            }
            // #12582: deck-threat rule. Enemies are consulted ONLY when the terrain
            // verdict already says "land on a platform" (land.r < 13) — the same shape
            // as #2111's air brake: a safe verdict is never doubted, and no enemy law
            // changes. arcVerdict replays simJump's exact math tick by tick while
            // advancing the deck's walking foes by their own laws (enemyCollide:
            // gravity, floor snap, wall bounce, the camera activation gate), and
            // reports whether Mario's box intersects one anywhere along the arc —
            // the pit-[64,70] death was a RISING side collision, so the landing
            // frame alone is not enough. Ground landings return hit=false
            // unconditionally: the certified 1-1 legs stay byte-identical.
            const arcVerdict = (hold, x0) => {
                const sx = x0 === undefined ? m.x : x0
                const land = simJump(hold, x0)
                if (!land || land.r >= 13) return { land, hit: false }
                // snapshot the deck walkers: alive, not flipped/squashed, goomba or
                // koopa — the two types that field 1-3's pit chains. Foes the camera
                // has not woken yet stay frozen, exactly as the update() loop's gate
                // skips them, until the arc's own camera reaches them.
                const foes = enemies
                    .filter(e => e.alive && !e.flip && !e.squash && (e.type === 'goomba' || e.type === 'koopa'))
                    .map(e => ({
                        x: e.x, y: e.y, w: e.w, h: e.h, vx: e.vx, vy: e.vy,
                        act: e.x <= Math.max(0, sx - VIEW_W * 0.42) + VIEW_W + 16,
                    }))
                if (!foes.length) return { land, hit: false }
                let x = sx, y = m.y, vx = m.vx, vy = JUMP_VEL - Math.abs(vx) * 0.18
                if (vy >= 0) return { land, hit: false }
                for (let t = 0; t < 140; t++) {
                    vy = Math.min(vy + (t <= hold ? GRAVITY_HOLD : GRAVITY), MAX_FALL)
                    vx = Math.min(vx + RUN_ACCEL, RUN_MAX)
                    x += vx
                    {
                        const top = Math.floor(y / TILE), bot = Math.floor((y + m.h - 1) / TILE)
                        const c = Math.floor((x + m.w) / TILE)
                        for (let r = top; r <= bot; r++) if (solidAt(c, r)) { x = c * TILE - m.w; vx = 0; break }
                    }
                    y += vy
                    const l = Math.floor(x / TILE), rt = Math.floor((x + m.w - 1) / TILE)
                    let landed = false
                    if (vy > 0) {
                        const r = Math.floor((y + m.h) / TILE)
                        for (let c = l; c <= rt; c++) if (solidAt(c, r)) { y = r * TILE - m.h; landed = true; break }
                    } else {
                        const r = Math.floor(y / TILE)
                        for (let c = l; c <= rt; c++) if (solidAt(c, r)) { y = (r + 1) * TILE; vy = 0; break }
                    }
                    // foes advance by enemyCollide's laws; Mario's box is tested
                    // against them in the same order the update() loop does
                    // (mario moves, foes tick, overlap).
                    const camX = Math.max(0, x - VIEW_W * 0.42)
                    for (const e of foes) {
                        if (!e.act) { if (e.x <= camX + VIEW_W + 16) e.act = true; else continue }
                        e.vy = Math.min(e.vy + GRAVITY, MAX_FALL)
                        e.y += e.vy
                        const er = Math.floor((e.y + e.h) / TILE)
                        const el = Math.floor(e.x / TILE), eR = Math.floor((e.x + e.w - 1) / TILE)
                        for (let c = el; c <= eR; c++) if (solidAt(c, er)) { e.y = er * TILE - e.h; e.vy = 0; break }
                        e.x += e.vx
                        const mid = Math.floor((e.y + e.h / 2) / TILE)
                        if (e.vx > 0) { const c = Math.floor((e.x + e.w) / TILE); if (solidAt(c, mid)) { e.x = c * TILE - e.w; e.vx *= -1 } }
                        else if (e.vx < 0) { const c = Math.floor(e.x / TILE); if (solidAt(c, mid)) { e.x = (c + 1) * TILE; e.vx *= -1 } }
                        if (overlap({ x, y, w: m.w, h: m.h }, e)) return { land, hit: true }
                    }
                    if (landed || y > VIEW_H + 40) return { land, hit: false }
                }
                return { land, hit: false }
            }
            // #12582: is every arc from x0 threatened — terrain trap OR a deck walker's
            // box on the line? The lip peek and the wait's re-check share this verdict.
            const lipThreatened = (x0) => {
                for (const hold of [16, 4, 0]) {
                    const v = arcVerdict(hold, x0)
                    if (!trapAt(v.land) && !v.hit) return false
                }
                return true
            }
            // #12582: deck wait — the lip peek. A threatened landing cannot be handled AT
            // the lip: braking from run speed coasts ~20px (FRICTION 0.86 from 3.3) and the
            // lip leaves ~16px of runway, so any stop-and-wait there coasts Mario off into
            // the pit (the apBack retreat shares the flaw — latent, because no certified lip
            // ever needed it). So peek 2-3 cols AHEAD of the lip: if every arc from the
            // lip's first firing x lands on a platform an enemy occupies, coast to a stop
            // with runway in hand and wait — the deck walker walks off the deck into the pit
            // on its own law (#12577's lift put it there; no enemy law changes), and the
            // re-approach jumps the cleared deck. The engage guard keeps the coast inside
            // the runway; a clear arc (pit 2's and 3's geometries pass beside their foes)
            // never engages, so certified crossings keep their timing.
            if (m.onGround && !apBack && !apWait && apHold <= 0) {
                let pitC = 0
                for (let k = 2; k <= 3; k++) if (!groundAt(frontCol + k)) { pitC = frontCol + k; break }
                if (pitC && groundAt(frontCol + 1)) {
                    const lipX = (pitC - 1) * TILE - m.w - 1   // first x the edge rule fires at
                    const stopX = pitC * TILE - m.w - 1        // last x whose feet still scan solid
                    const coast = Math.max(0, m.vx) * FRICTION / (1 - FRICTION) + 2
                    if (m.x + coast <= stopX && lipThreatened(lipX)) {
                        // #12582 v4: a deck walker aboard the chain makes every arc
                        // FROM THE LIP hit it (a rising side collision — measured at
                        // pit 5, all of hold 16/4/0 clip the koopa aboard deck 1). But
                        // the walker is only a wall while it is aboard the deck's right
                        // half; an arc started a few px BEHIND the lip rises over it and
                        // lands on the chain. Take that EARLY take-off at speed instead
                        // of parking: the park bleeds the very speed the chain crossing
                        // needs (FRICTION coasts 3.3->0 in ~20px), and the parked
                        // re-approach is the #12582 livelock. The early arc is judged by
                        // the same enemy-aware arcVerdict, and only a PLATFORM landing
                        // (land.r<13, clear of every foe) counts — a ground landing here
                        // is the pit, so it never satisfies the test and the wait below
                        // still catches a chain with no early arc. 1-1 never reaches this
                        // branch: its lips have no platform landing with a deck walker on
                        // it, so lipThreatened stays false there and the certified legs
                        // are untouched.
                        let took = false
                        for (const hold of [16, 4, 0]) {
                            const v = arcVerdict(hold, m.x)
                            if (v.land && v.land.r < 13 && !trapAt(v.land) && !v.hit) { wantJump = true; jumpHold = hold; took = true; break }
                        }
                        if (!took) {
                            apWait = 90; apWaitX = lipX
                            keys.right = false; keys.left = false; keys.run = false
                        }
                    }
                }
            }
            if (apWait > 0) {
                apWait--
                // keys off: FRICTION coasts Mario to a stop, then he holds position
                keys.right = false; keys.left = false; keys.run = false
                if (m.onGround) {
                    // re-check the lip's arcs every tick; release the moment one is clear
                    const rx = Math.max(m.x, apWaitX)
                    if (!lipThreatened(rx)) apWait = 0
                } else {
                    apWait = 0                   // airborne — nothing to wait from
                }
            } else if (apBack > 0) {
                apBack--
                apBackDist += Math.max(0, -m.vx)
                // #2111: reverse until there is real runway BEHIND (>=24px moved back), then
                // coast to a stop and release only when the ground ahead is solid for four
                // cols and Mario is genuinely stopped. The old `m.vx <= 0.2` was true while
                // still moving left (vx<0), so the retreat released at the lip on the next
                // tick and Mario oscillated forward-back into the pit.
                if (apBackDist < 24) { keys.right = false; keys.left = true; keys.run = true }
                else { keys.right = false; keys.left = false; keys.run = false }
                if (apBackDist >= 24 && Math.abs(m.vx) <= 0.2) { apBack = 0; apBackDist = 0 }
            } else if (m.onGround && !groundAt(frontCol + 1)) {
                // #12582: a platform landing counts as safe only when no deck walker's
                // box intersects the arc (arcVerdict). Pit [64,70]'s three arcs all land
                // on deck [65,67,9], where #12577's lift parks the col-66 goomba. The
                // lip peek above parks Mario short of the lip while the foe is aboard —
                // it walks off the deck into the pit on its own law — so this else is the
                // defensive fallback (threat appeared after the peek window closed); no
                // enemy law changes (fidelity beats provability).
                const v16 = arcVerdict(16)
                if (!trapAt(v16.land) && !v16.hit) wantJump = true
                else {
                    const v4 = arcVerdict(4)
                    if (!trapAt(v4.land) && !v4.hit) { wantJump = true; jumpHold = 4 }
                    else {
                        const v0 = arcVerdict(0)
                        if (!trapAt(v0.land) && !v0.hit) { wantJump = true; jumpHold = 0 }
                        else { apBack = 90; apBackDist = 0 }
                    }
                }
            }
            // pipes / walls directly ahead
            if (!apBack && !apWait && (solidAt(frontCol + 1, feetRow - 1) || solidAt(frontCol + 1, feetRow - 2))) wantJump = true
            // Early take-off (#2111): pit ahead under floating steps, jumping from HERE
            // survives, but from the lip it would not — commit before the lip, where the
            // arc can rise past the steps' underside instead of into it.
            if (m.onGround && apHold <= 0 && !wantJump && !apBack && !apWait) {
                let gapAhead = 0, gapCol = 0
                for (let k = 1; k <= 3; k++) if (!groundAt(frontCol + k)) { gapAhead = k; gapCol = frontCol + k; break }
                if (gapAhead) {
                    let tier = false
                    for (let c = gapCol; c <= gapCol + 5 && !tier; c++) {
                        if (groundAt(c)) break
                        for (let r = feetRow - 7; r <= feetRow - 2; r++) if (r >= 0 && solidAt(c, r)) { tier = true; break }
                    }
                    if (tier) {
                        const xLip = gapCol * TILE - m.w
                        if (m.x < xLip - 4 && !trapAt(simJump(16)) && trapAt(simJump(16, xLip))) wantJump = true
                    }
                }
            }

            // Piranha plants: do NOT stall. Standing still in 1-1 is a death sentence -
            // a goomba bounces off an upstream pipe and walks into a parked Mario.
            //
            // The commit distance is solved from the jump arc rather than tuned per Mario
            // size, because a fixed 46px worked while small and jammed Fire Mario face-first
            // into the pipe wall (his front hit the lip at feet=158, 14px below it, and he
            // spent the rest of the rise scraping the pipe straight into the plant). Solve
            // "how long to climb above the plant's head" with the real constants -
            // v0 = JUMP_VEL + |vx|*0.18, gravity GRAVITY_HOLD while rising - then take off
            // that many frames early. Taller pipes need a longer run-up, which no single
            // constant could cover: the 4-tile pipes need ~12 frames, the 2-tile ones ~8.
            // Burn it when we can, but note a fireball bounces ~1 tile (vy=-3.6, g=0.4) and
            // dies on the pipe wall, so a plant on a tall pipe is physically NOT burnable
            // from the ground - the jump is the only answer there.
            let plant = null
            let plantNear = false
            for (const e of enemies) {
                if (!e.alive || e.type !== 'plant' || e.flip) continue
                const dx = (e.x + e.w / 2) - (m.x + m.w / 2)
                if (dx > -12 && dx < 160 && (!plant || dx < plant.dx)) plant = { dx, e }
            }
            if (plant) {
                const e = plant.e
                if (m.power === 'fire' && plant.dx > 20 && plant.dx < 220) firePressed = true
                const near = e.pipeCol * TILE
                const head = e.pipeTop - PLANT_H * 0.9          // assume it is nearly up
                // rise needed to get the FEET 10px ABOVE that head. Note the sign: writing
                // `- 8` here asks the arc to stop 8px below the head, which clipped a plant
                // by 2px at col 101 while still clearing the shorter ones by luck.
                const climb = Math.max(18, (m.y + m.h) - head + 10)
                const v0 = 7.7 + Math.abs(m.vx) * 0.18
                const disc = v0 * v0 - 2 * 0.27 * climb
                const frames = disc > 0 ? (v0 - Math.sqrt(disc)) / 0.27 : 26
                const lead = frames * Math.max(2.2, Math.abs(m.vx)) + 2
                const dist = near - (m.x + m.w)
                if (dist < 150) plantNear = true
                // NOTE: walking the last stretch instead of running was tried and reverted.
                // It does fix col 46 (the 97px climb eats ~32px of runway at walk speed vs
                // ~54px at run speed, giving +10px clearance) but slowing every approach
                // re-times the entire level and Mario then dies at col 94 in both passes.
                // Height-per-pixel is the right lever; applying it globally is not.
                if (dist > 4 && dist < lead && m.onGround) { wantJump = true; jumpHold = 16 }
            }

            // Back up into a released power-up. Bumping a ? block while running right at
            // ~3.3px/frame means outrunning the thing you just released: the flower spends
            // ~30 frames emerging and then crawls right at 0.8, so it was still at col 18
            // on the ground when Mario reached col 26. Stopping is not enough either - a
            // goomba sits at col 18. Walking LEFT closes on the flower (it drifts right at
            // 0.8) AND retreats from the goomba (it only walks at 0.6), so it is strictly
            // safer than standing still. Never do this with a pit ahead.
            let backing = false
            const pitAhead = !groundAt(frontCol + 1) || !groundAt(frontCol + 2) || !groundAt(frontCol + 3)
            if (!pitAhead) {
                for (const s of shrooms) {
                    if (s.taken) continue
                    const dx = (s.x + s.w / 2) - (m.x + m.w / 2)
                    if (dx > -72 && dx < 26) { backing = true; keys.right = false; if (dx < -4) keys.left = true; break }
                }
            }
            if (backing) keys.run = false

            // Air brake (#2111). The 1-3 pit chains can hand Mario too much height — a
            // koopa bounce at col 20 sends fire Mario over pit 1 with apex y=5 — and when
            // he crosses the next platform's level a tile early, collideY cannot save him:
            // it scans the ONE row under the feet, and he spans that platform's columns
            // only after his feet are already below its tile. The corner locks the death
            // several frames before the ground would, and the edge rule at the top of this
            // function can never fire — it requires `onGround`, and there is none left.
            // There is no second jump mid-air, but the engine accelerates horizontally
            // regardless of ground, so it gives a player a real air brake. Predict the
            // landing by mirroring collideY's scan exactly (same row selection, same span,
            // same gravity); brake ONLY when the current line lands on nothing AND a
            // braked line lands on something. When the prediction is already safe the
            // whole block is a no-op, which is what keeps the certified 1-1 line
            // byte-identical — every 1-1 pit lands solid today.
            // predictFall mirrors collideY's scan exactly (same row selection, same
            // span, same gravity) and now reports WHERE the line touches down — the
            // { c, r } cell or null for the void — so the caller can judge the landing,
            // not merely its existence (#12582).
            const predictFall = (brake) => {
                let x = m.x, y = m.y, vx = m.vx, vy = m.vy
                for (let t = 0; t < 120; t++) {
                    vy = Math.min(vy + GRAVITY, MAX_FALL)
                    if (brake) { if (vx > 0) vx = Math.max(0, vx - RUN_ACCEL) }
                    else vx = Math.min(vx + RUN_ACCEL, RUN_MAX)
                    x += vx; y += vy
                    const r = Math.floor((y + m.h) / TILE)
                    const c0 = Math.floor(x / TILE)
                    const c1 = Math.floor((x + m.w - 1) / TILE)
                    for (let c = c0; c <= c1; c++) if (solidAt(c, r)) return { c, r }
                    if (y > VIEW_H + 40) return null       // same kill plane as the sim
                }
                return null
            }
            // #12582: is the landing the LIP of a deck pit — ground-level solid whose front
            // edge is over a hole carrying a platform chain (rows 7-10)? A lip touch-down at
            // run speed is a slide-in death, not a landing: measured at pit 6, a fall off
            // island [110,116] touches the lip at col 121 with frontCol 122, and the apBack
            // retreat cannot reverse 3.3px/tick in the ~11px of lip left, so he slides into
            // the pit. Deck-aware guard: only a hole with a platform chain counts, so a plain
            // 1-1 gap — whose only overhead structure is the row-5 brick run over pit [86,88],
            // outside the scanned band — never matches and the certified 1-1 legs stay
            // byte-identical.
            const isDeckLip = (land) => {
                if (!land || land.r < 13) return false     // void, or touched a deck: not a lip
                if (groundAt(land.c + 1)) return false     // solid ahead: a real landing
                for (let k = 1; k <= 12; k++) {            // front over a hole — deck pit?
                    const cc = land.c + k
                    if (groundAt(cc)) break                // past the hole
                    for (let r = 7; r <= 10; r++) if (solidAt(cc, r)) return true
                }
                return false                               // a plain gap: not the deck pattern
            }
            // A fall is FATAL when it is not a landing at all: the void, or a deck-pit lip.
            const fatalLanding = (land) => !land || isDeckLip(land)
            let pfNoBrake = 1, pfBrake = 1
            if (!m.onGround && m.vy > 0 && !backing) {
                const landNB = predictFall(false)
                pfNoBrake = fatalLanding(landNB) ? 0 : 1
                pfBrake = pfNoBrake ? 1 : (fatalLanding(predictFall(true)) ? 0 : 1)
                // #12582: HOLD a deck-lip brake to touchdown. Re-deciding per tick releases it
                // the moment the slowed line looks safe (a lower vx lands a col earlier), and
                // the default run then rebuilds speed before touchdown — measured at pit 6 the
                // brake ran six ticks, released at vx 2.46, and Mario re-accelerated to 3.30
                // onto the lip anyway. The hold is scoped to the deck-lip case, so the #2111
                // air brake (void falls) keeps its per-tick verdict.
                if (pfNoBrake === 0 && pfBrake === 1 && isDeckLip(landNB)) apAirBrake = 1
            }
            const braking = pfNoBrake === 0 && pfBrake === 1
            if (braking || apAirBrake > 0) {
                keys.right = false; keys.left = true
            }
            if (m.onGround) apAirBrake = 0                 // touched down: the ground lip logic owns it now

            if (m.power !== 'fire') {
                // seek power-ups: bump the ? block DIRECTLY OVERHEAD. Not the one a tile
                // ahead - measured, the old `frontCol + 1` rule jumped at x=227, and the
                // head crossed the block's row at x=244 while the block's column starts at
                // x=256. Twelve pixels short, every single run, so the autopilot was never
                // Fire Mario and the "burn enemies" branch below never once executed.
                const q0 = Math.floor(m.x / TILE)
                const q1 = Math.floor((m.x + m.w - 1) / TILE)
                for (let c = q0; c <= q1; c++) {
                    if (level.grid[9] && level.grid[9][c] === QUESTION && m.onGround) { wantJump = true; break }
                }
                // grab a nearby power-up sitting above us
                for (const s of shrooms) {
                    if (s.taken) continue
                    const dx = s.x - m.x, dy = (s.y + s.h) - (m.y + m.h)
                    if (dx > -12 && dx < 40 && dy < -6 && m.onGround) { wantJump = true; break }
                }
                // hop over enemies while still small (best effort). Two constraints that
                // the original `dx > 4 && dx < 64` lacked, and together they are the whole
                // reason the autopilot was never Fire Mario: the col-18 goomba (x=288)
                // satisfied dx < 64 as soon as Mario hit x=224, so he took off four tiles
                // early and sailed over the ? block at col 16 (x 256..272) at the top of a
                // jump he never needed to take yet.
                //   - skip enemies that have not woken up: a goomba offscreen right is
                //     frozen, so there is no reason to burn a jump on it yet
                //   - 44px, not 64: still a comfortable stomp, but it now fires at x~249,
                //     which is exactly where the ? block rule wants to be
                for (const e of enemies) {
                    if (!e.alive || e.flip) continue
                    if (e.x > cameraX + VIEW_W) continue
                    const dx = e.x - m.x
                    if (dx > 4 && dx < 44 && Math.abs((e.y + e.h) - (m.y + m.h)) < 20 && m.onGround) {
                        wantJump = true
                        // A full hop travels ~110px. Hopping the goomba at col 41 that way
                        // landed Mario at x=687 when the col-46 plant pipe needs its take-off
                        // by x=672 - the hop ate the runway for the pipe jump, and big Mario's
                        // torso then clipped the plant 15px into the arc. A 4-frame TAP keeps
                        // the hop low so the landing moves upstream and the pipe keeps its
                        // run-up. (Taking the hop earlier instead was worse: dx<58 made him
                        // land on top of the goomba and die at col 45.)
                        if (plantNear) jumpHold = 1
                        break
                    }
                }
            } else {
                // Fire Mario: burn enemies ahead so nothing can touch us
                for (const e of enemies) {
                    if (!e.alive || e.flip) continue
                    const dx = e.x - m.x
                    if (dx > 22 && dx < 220 && Math.abs((e.y + e.h) - (m.y + m.h)) < 26) { firePressed = true; break }
                    if (dx > 0 && dx < 28 && m.onGround && Math.abs((e.y + e.h) - (m.y + m.h)) < 20) { wantJump = true }
                }
            }

            if (wantJump && m.onGround && apHold <= 0 && !apBack && !apWait) { m.jumpPressed = true; keys.jump = true; apHold = jumpHold }
            else if (apHold > 0) { keys.jump = true; apHold-- }
            else keys.jump = false

            if (import.meta.env.DEV && apTrace.length < 30000) {
                // #12582: columns 12-18 (appended, indices 0-11 frozen for the #2111
                // readers) carry the lip state machine — wait/back countdowns, the jump
                // hold, the key flags and the front column — so a probe can see WHY a
                // verdict fired tick by tick, not just the Mario/enemy geometry.
                apTrace.push([tick, level.id, +m.x.toFixed(1), +m.y.toFixed(1), +m.vx.toFixed(2), +m.vy.toFixed(2),
                    m.onGround ? 1 : 0, wantJump ? 1 : 0, braking ? 1 : 0, keys.jump ? 1 : 0, pfNoBrake, pfBrake,
                    apWait, apBack, apHold, jumpHold,
                    keys.right ? 1 : 0, keys.left ? 1 : 0, frontCol])
            }
        }

        // ---- neuroevolution (option 4): recurrent MLP controller + GA + turbo showcase ----
        const NI = 24, NH = 10, NO = 5           // inputs, recurrent hidden, outputs [left,right,run,jump,fire]
        const WLEN = NI * NH + NH * NH + NH + NH * NO + NO
        const POP = 24
        const EP_CAP = 1500
        const TURBO = 12                          // headless steps/frame while training (fast montage)
        const SHOWCASE_FROM_GEN = 6               // warm up headlessly, then slow down to show records
        const EVO_KEY = 'mario-evo-v3'
        let pop = [], fitArr = new Array(POP).fill(0)
        let genome = null, gen = 1, epIndex = 0, maxCol = 0, epSteps = 0, evoJumpHold = 0
        let bestEverFit = 0, bestEverWeights = null, bestCol = 0, evoBanner = 0, lastBestAtGen = 0
        let evoBonus = 0, evoH = new Float64Array(NH), evoShowcase = false, evoMuted = false
        const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
        const randWeights = () => { const w = new Float64Array(WLEN); for (let i = 0; i < WLEN; i++) w[i] = (rand() * 2 - 1) * 0.6; return w }
        const crossover = (a, b) => { const c = new Float64Array(WLEN); for (let i = 0; i < WLEN; i++) c[i] = rand() < 0.5 ? a[i] : b[i]; return c }
        const mutate = (w, sigma) => { for (let i = 0; i < WLEN; i++) if (rand() < 0.15) w[i] += (rand() * 2 - 1) * sigma; return w }
        const evoSigma = (g) => clamp(0.7 * Math.pow(0.985, g), 0.12, 0.7)
        const evoFitness = (won) => {
            let f = maxCol + coins * 10 + evoBonus + (won ? 6000 : 0)
            if (maxCol >= 145) f += 250        // past the col-140 pipe gauntlet
            if (maxCol >= 160) f += 500        // reached the staircase
            if (maxCol >= 170) f += 1000       // at the flag
            return f
        }
        const forwardNN = (w, inp, prevH) => {
            const bi = NI * NH, bh = bi + NH * NH, bo = bh + NH, ob = bo + NH * NO
            const hid = new Float64Array(NH)
            for (let k = 0; k < NH; k++) {
                let s = w[bh + k]
                for (let i = 0; i < NI; i++) s += w[k * NI + i] * inp[i]
                for (let j = 0; j < NH; j++) s += w[bi + k * NH + j] * prevH[j]
                hid[k] = Math.tanh(s)
            }
            const out = new Float64Array(NO)
            for (let o = 0; o < NO; o++) {
                let s = w[ob + o]
                for (let k = 0; k < NH; k++) s += w[bo + o * NH + k] * hid[k]
                out[o] = Math.tanh(s)
            }
            return { out, hid }
        }
        const evoSense = () => {
            const m = mario, inA = new Float64Array(NI)
            const fc = Math.floor((m.x + m.w) / TILE), fr = Math.floor((m.y + m.h) / TILE)
            const flagX = (level.flagCol || level.cols) * TILE
            inA[0] = m.onGround ? 1 : 0
            inA[1] = clamp(m.vy / MAX_FALL, -1, 1)
            inA[2] = clamp(m.vx / RUN_MAX, -1, 1)
            inA[3] = m.power === 'fire' ? 1 : m.power === 'big' ? 0.5 : 0
            inA[4] = groundAt(fc + 2) ? 1 : 0
            inA[5] = groundAt(fc + 4) ? 1 : 0
            inA[6] = groundAt(fc + 6) ? 1 : 0
            inA[7] = groundAt(fc + 8) ? 1 : 0
            let pit = 0; for (let d = 2; d <= 6; d++) if (!groundAt(fc + d)) { pit = 1; break }
            inA[8] = pit
            inA[9] = (solidAt(fc + 1, fr - 1) || solidAt(fc + 1, fr - 2)) ? 1 : 0
            inA[10] = (solidAt(fc + 2, fr - 1) || solidAt(fc + 2, fr - 2)) ? 1 : 0
            inA[11] = (solidAt(fc + 4, fr - 1) || solidAt(fc + 4, fr - 2)) ? 1 : 0
            let wh = 0; for (let r = fr - 1; r >= fr - 5 && solidAt(fc + 1, r); r--) wh++
            inA[12] = clamp(wh / 4, 0, 1)
            let ex = 1e9, ey = 0, evx = 0, ef = 0, above = 0
            for (const e of enemies) {
                if (!e.alive || e.flip) continue
                const dx = e.x - m.x
                if (dx > -10 && dx < ex) { ex = dx; ey = (e.y + e.h) - (m.y + m.h); evx = e.vx; ef = 1 }
                if (Math.abs(dx) < 12 && (e.y + e.h) <= m.y + 4) above = 1
            }
            inA[13] = ef
            inA[14] = ef ? clamp(1 - ex / 200, 0, 1) : 0
            inA[15] = ef ? clamp(ey / 80, -1, 1) : 0
            inA[16] = ef ? (evx < 0 ? 1 : -1) : 0
            inA[17] = above
            let cd = 1e9
            for (const cc of coinsArr) { if (cc.taken) continue; const dx = cc.x - m.x; if (dx > 0 && dx < cd) cd = dx }
            for (const s of shrooms) { if (s.taken) continue; const dx = s.x - m.x; if (dx > 0 && dx < cd) cd = dx }
            inA[18] = cd < 1e9 ? clamp(1 - cd / 200, 0, 1) : 0
            inA[19] = clamp(m.x / flagX, 0, 1)
            inA[20] = (ef && ex > 0 && ex < 44 && ey > -20 && ey < 24) ? 1 : 0
            // piranha plants. Three signals, because the useful one is a *window*, not a
            // distance: a running jump has to peak over the plant's head, so "a plant
            // exists somewhere within 10 tiles" is nearly useless to a net (it fires far
            // too early and the agent bounces into the pipe). LEAP peaks at the range
            // where the autopilot commits, which is hand-buildable AND evolvable.
            let pdx = 1e9, pout = 0
            for (const e of enemies) {
                if (!e.alive || e.type !== 'plant' || e.flip) continue
                const dx = e.x - m.x
                if (dx > -14 && dx < pdx) { pdx = dx; pout = e.out }
            }
            inA[21] = pdx < 1e9 ? clamp(1 - pdx / 160, 0, 1) : 0                       // presence
            inA[22] = pout                                                              // how far out of its pipe
            inA[23] = pdx < 1e9 ? Math.max(0, 1 - Math.abs(pdx - 44) / 40) : 0          // LEAP NOW (~2.75 tiles)
            return inA
        }
        const evolveDrive = () => {
            const m = mario
            const inp = evoSense()
            const r = forwardNN(genome, inp, evoH)
            evoH = r.hid
            const out = r.out
            keys.left = out[0] > 0.3
            keys.right = out[1] > 0.3 || !keys.left
            keys.run = out[2] > 0
            keys.down = false
            if (out[3] > 0 && m.onGround) {
                m.jumpPressed = true; keys.jump = true; evoJumpHold = 12
                // discourage pointless jumping (air-locking): only free to jump near a pit/wall/enemy/plant
                if (inp[8] === 0 && inp[9] === 0 && inp[20] === 0 && inp[17] === 0 && inp[22] < 0.3 && inp[23] === 0) evoBonus -= 0.3
            }
            else if (evoJumpHold > 0) { keys.jump = true; evoJumpHold-- }
            else keys.jump = false
            if (out[4] > 0 && m.power === 'fire') firePressed = true
            maxCol = Math.max(maxCol, Math.round(m.x / TILE))
            epSteps++
        }
        const startEpisode = (i) => {
            genome = pop[i]; maxCol = 0; epSteps = 0; evoJumpHold = 0; evoBonus = 0
            evoH = new Float64Array(NH); evoShowcase = false
            resetGame(); state = 'play'
        }
        const tournament = () => {
            let best = Math.floor(rand() * POP)
            for (let k = 0; k < 2; k++) { const c = Math.floor(rand() * POP); if (fitArr[c] > fitArr[best]) best = c }
            return best
        }
        const saveEvo = () => { try { localStorage.setItem(EVO_KEY, JSON.stringify({ gen, best: Array.from(bestEverWeights || pop[0]), fit: bestEverFit, col: bestCol })) } catch { /* ignore */ } }
        const evolveGen = () => {
            const order = [...Array(POP).keys()].sort((a, b) => fitArr[b] - fitArr[a])
            const next = [pop[order[0]].slice(), pop[order[1]].slice(), pop[order[2]].slice()]
            const stagn = gen - lastBestAtGen
            const sig = clamp(evoSigma(gen) + (stagn > 6 ? 0.3 : 0), 0.12, 0.9)
            const immigrants = stagn > 10 ? 4 : 0
            for (let k = 0; k < immigrants; k++) next.push(randWeights())
            while (next.length < POP) next.push(mutate(crossover(pop[tournament()], pop[tournament()]), sig))
            pop = next; gen++; epIndex = 0; evoBanner = 100
        }
        const endEpisode = () => {
            const won = state === 'win'
            const fit = evoFitness(won)
            fitArr[epIndex] = fit
            if (maxCol > bestCol) bestCol = maxCol
            const record = fit > bestEverFit
            if (record) { bestEverFit = fit; bestEverWeights = Array.from(genome); evoBanner = 120; lastBestAtGen = gen }
            // on a new record (once warm), replay it slowly at normal speed as a showcase
            if (record && !evoShowcase && gen >= SHOWCASE_FROM_GEN) {
                startEpisode(epIndex); evoShowcase = true; saveEvo(); return
            }
            evoShowcase = false
            epIndex++
            if (epIndex >= POP) evolveGen()
            startEpisode(epIndex)
            saveEvo()
        }
        // hand-designed "run right + jump when a pit/wall/enemy is directly ahead" seed,
        // so a fresh population already plays deep into the level before evolution refines it
        const seedGenome = (runW, jumpW, wallW, plantW) => {
            const w = new Float64Array(WLEN)
            const bh = NI * NH + NH * NH, bo = bh + NH, ob = bo + NH * NO
            w[8] = 3; w[9] = wallW; w[10] = wallW * 0.66; w[17] = 2.5; w[20] = 2.5   // pit, wall, enemy
            w[11] = wallW * 0.8                                                       // wall ~4 tiles: commit early
            w[22] = plantW; w[23] = plantW                                            // piranha out + leap window
            w[bh] = -1.5
            w[bo + 3 * NH] = jumpW; w[ob + 3] = -1                                    // jump <- danger
            w[ob + 1] = 2; w[ob + 0] = -2; w[ob + 2] = runW                           // right / no-left / run
            return w
        }
        const seedGenomes = () => [seedGenome(1.5, 3, 3, 3), seedGenome(2, 3.5, 3, 3.5), seedGenome(1.2, 2.5, 4, 2.5)]
        const startEvolve = () => {
            mode = 'evolve'; audioController.init(); audioController.startMusic('overworld')
            let saved = null
            try { saved = JSON.parse(localStorage.getItem(EVO_KEY) || 'null') } catch { /* ignore */ }
            if (saved && Array.isArray(saved.best) && saved.best.length === WLEN) {
                gen = saved.gen || 1; bestEverFit = saved.fit || 0; bestCol = saved.col || 0; bestEverWeights = saved.best.slice()
                pop = [Float64Array.from(saved.best)]
                while (pop.length < POP) pop.push(mutate(Float64Array.from(saved.best), 0.5))
            } else {
                gen = 1; bestEverFit = 0; bestCol = 0; bestEverWeights = null
                pop = seedGenomes()
                while (pop.length < POP) pop.push(randWeights())
            }
            fitArr = new Array(POP).fill(0); epIndex = 0; evoShowcase = false
            startEpisode(0)
        }
        const resetEvolve = () => { try { localStorage.removeItem(EVO_KEY) } catch { /* ignore */ }; startEvolve() }
        // fast, non-rendered training used only by the DEV hook to verify learning.
        // Episodes must go through startEpisode (the live path), not loadRoom: loadRoom
        // does not reset coins/score/lives, so a bare loadRoom let coins accumulate
        // across all 1440 episodes — fitness then measured cumulative coins (and the
        // coins % 100 1-up fired mid-training), and within a generation each genome's
        // fitness included every earlier genome's coins, so the GA selected by slot
        // instead of merit. That corrupted signal was the plateau's enabler: evocheck
        // "learning" passed on coin accumulation while bestCol sat at ~110.
        const evoTrain = (gens) => {
            const hist = []
            for (let g = 0; g < gens; g++) {
                for (let i = 0; i < POP; i++) {
                    startEpisode(i)
                    while (epSteps < EP_CAP && state === 'play') { evolveDrive(); update() }
                    const fit = evoFitness(state === 'win')
                    fitArr[i] = fit
                    if (maxCol > bestCol) bestCol = maxCol
                    if (fit > bestEverFit) { bestEverFit = fit; bestEverWeights = Array.from(genome) }
                }
                hist.push(Math.round(bestEverFit))
                evolveGen()
            }
            return hist
        }

        const spawnPower = (c, r, kind) => {
            // #9927: the star item "bounces around quickly when released" (IGN) —
            // it slides faster than the mushroom's 0.8.
            shrooms.push({ x: c * TILE + 2, y: r * TILE, w: 12, h: 14, vx: kind === 'star' ? 1.2 : 0.8, vy: 0, emerging: 14, kind })
            audioController.playSweep(300, 900, 0.4, 'square', 0.12)
        }

        const bumpBlock = (c, r) => {
            const t = level.grid[r][c]
            if (t === QUESTION) {
                const isFlower = level.flowerCols && level.flowerCols.includes(c)
                const isShroom = level.shroomCols && level.shroomCols.includes(c)
                level.grid[r][c] = USED
                if (isFlower) spawnPower(c, r, 'flower')
                else if (isShroom) spawnPower(c, r, 'mushroom')
                else {
                    coins++; addScore(200, c * TILE, r * TILE - 8, '200')
                    audioController.playTone(988, 0.06, 'square', 0.12)
                    setTimeout(() => audioController.playTone(1319, 0.12, 'square', 0.12), 70)
                    if (coins % 100 === 0) extraLife()   // the 100-coin rule covers ?-block coins too (#6134)
                }
            } else if (t === BRICK) {
                // #9927: an item brick works like a ? block — it pays out and
                // empties, it never breaks, big or small (TMK: the Starman hides
                // in bricks only; a brick holding one is not breakable).
                if (level.starBricks && level.starBricks.some((sb) => sb[0] === c && sb[1] === r)) {
                    level.grid[r][c] = USED
                    spawnPower(c, r, 'star')
                } else if (mario.big) breakBrick(c, r)
                else audioController.playTone(180, 0.05, 'square', 0.1)
            } else if (t === HIDDEN) {
                // Invisible 1-UP block: reveals a green mushroom, no score (#6134).
                // Big Mario cannot break it — it is not a BRICK.
                level.grid[r][c] = USED
                spawnPower(c, r, 'oneup')
            } else {
                audioController.playTone(140, 0.04, 'square', 0.08)
            }
        }

        const grow = () => {
            if (mario.power !== 'small') return
            mario.power = 'big'; mario.big = true; mario.h = 28; mario.y -= 12; mario.invuln = 0
            spark(mario.x + mario.w / 2, mario.y + mario.h / 2, ['#ffffff', '#fff0a0', '#ffd000'], 12, 1.6)
            audioController.playSweep(400, 1000, 0.5, 'square', 0.14)
            addScore(1000, mario.x, mario.y - 10, ''); if (mode === 'evolve') evoBonus += 250
        }

        const fireUp = () => {
            if (mario.power === 'small') { mario.y -= 12; mario.h = 28; mario.big = true }
            mario.power = 'fire'; mario.invuln = 0
            spark(mario.x + mario.w / 2, mario.y + mario.h / 2, ['#ffffff', '#ffe888', '#ff8000', '#ff4000'], 14, 2)
            audioController.playSweep(500, 1200, 0.5, 'square', 0.14)
            addScore(1000, mario.x, mario.y - 10, ''); if (mode === 'evolve') evoBonus += 250
        }

        // #9927 Starman (TMK): 1000 points on touch, ~10 real seconds of
        // invincibility with its own bed. Power state stays orthogonal — a small
        // Mario grabs the star and stays small, and power-ups still work under it.
        const starUp = () => {
            mario.star = STAR_TICKS
            spark(mario.x + mario.w / 2, mario.y + mario.h / 2, ['#ffffff', '#fff3a6', '#fcd800'], 14, 2)
            addScore(1000, mario.x, mario.y - 10, ''); if (mode === 'evolve') evoBonus += 250
            audioController.startMusic('star')
        }

        // The 1-UP jingle: a rising arpeggio, deliberately distinct from the coin
        // chirp (988->1319) so an audible 1-UP never masquerades as a coin (#6134).
        const oneUpJingle = () => {
            const notes = [523, 659, 784, 1047, 1319]
            notes.forEach((f, i) => setTimeout(
                () => audioController.playTone(f, i === notes.length - 1 ? 0.14 : 0.055, 'square', 0.12),
                i * 55))
        }
        // Every path that grants a life goes through here: jingle always, the
        // increment capped at 9 like the original (#6134).
        const extraLife = () => {
            oneUpJingle()
            if (lives < 9) lives++
        }

        const hurt = () => {
            if (mario.invuln > 0) return
            if (mario.power !== 'small') {
                mario.power = 'small'; mario.big = false; mario.h = 16; mario.y += 12; mario.invuln = 90
                spark(mario.x + mario.w / 2, mario.y + mario.h / 2, ['#ffffff', '#a0c0ff'], 10, 1.6)
                audioController.playSweep(600, 200, 0.4, 'sawtooth', 0.16)
            } else {
                die()
            }
        }

        const die = () => {
            if (state === 'dying') return
            state = 'dying'
            transitionTimer = 120
            mario.vy = -7; mario.vx = 0
            audioController.playDeath()
        }

        const levelClear = () => {
            if (state !== 'play') return
            state = 'levelclear'
            transitionTimer = 150
            addScore(Math.floor(timer) * 10, mario.x, mario.y - 10, '')
            audioController.playFanfare()
        }

        const advanceLevel = () => {
            addScore(Math.floor(timer) * 10, mario.x, mario.y - 10, '')
            audioController.playFanfare()
            if (levelIndex < LEVELS.length - 1) loadLevel(levelIndex + 1, true)
            else state = 'win'
        }

        // Iconic flagpole finish: slide down the pole, then walk into the castle.
        const startFlag = (grabY) => {
            if (state !== 'play') return
            if (watchingRef.current) release(false) // #1637 the watcher's job is the certified sector — the flagpole completes it; 1-3 starts in your hands, clean keys and all
            state = 'flag'; flagPhase = 'slide'; flagT = 0
            audioController.stopMusic()
            mario.vx = 0; mario.vy = 0; mario.facing = -1
            mario.x = level.flagCol * TILE - 2
            // #9893: slide from the real grab height. A grab with no recorded touch
            // (the DEV hook) keeps the old high grab so the slide stays visible.
            mario.y = grabY != null ? grabY : 5 * TILE
            audioController.playSweep(660, 1046, 0.5, 'square', 0.16)
        }

        // ---- collision vs grid ----
        const collideX = () => {
            const top = Math.floor(mario.y / TILE)
            const bot = Math.floor((mario.y + mario.h - 1) / TILE)
            if (mario.vx > 0) {
                const c = Math.floor((mario.x + mario.w) / TILE)
                for (let r = top; r <= bot; r++) if (solidAt(c, r)) { mario.x = c * TILE - mario.w; mario.vx = 0; break }
            } else if (mario.vx < 0) {
                const c = Math.floor(mario.x / TILE)
                for (let r = top; r <= bot; r++) if (solidAt(c, r)) { mario.x = (c + 1) * TILE; mario.vx = 0; break }
            }
            if (mario.x < 0) { mario.x = 0; mario.vx = 0 }
        }
        const collideY = () => {
            const left = Math.floor(mario.x / TILE)
            const right = Math.floor((mario.x + mario.w - 1) / TILE)
            if (mario.vy > 0) {
                const r = Math.floor((mario.y + mario.h) / TILE)
                for (let c = left; c <= right; c++) if (solidAt(c, r)) { mario.y = r * TILE - mario.h; mario.vy = 0; mario.onGround = true; break }
                // #10091: SEMI — the static half-solid canopy shelf, a one-way deck.
                // Land only when the feet crossed the tile top from above this frame:
                // prevFeet is derived here, inside the closure, so the law is
                // self-contained (the tick-scope prevFeet at the integrate site is the
                // same number — collideX only moves x — but the shelf must not lean on
                // call order). Standing re-lands every tick (prevFeet == top, the ferry's
                // glue); a jump that rises through passes and re-lands on the way down;
                // side entry (feet already below the top) passes; the rising-head scan
                // never sees SEMI, so there is no head bump. The ferry (#9943) is the
                // same law on a moving deck.
                if (!mario.onGround) {
                    const prevFeet = mario.y + mario.h - mario.vy
                    const row = level.grid[r]
                    if (row) {
                        for (let c = left; c <= right; c++) {
                            if (row[c] !== SEMI) continue
                            const top = r * TILE
                            if (prevFeet <= top + 0.6) { mario.y = top - mario.h; mario.vy = 0; mario.onGround = true; break }
                        }
                    }
                }
            } else if (mario.vy < 0) {
                const r = Math.floor(mario.y / TILE)
                for (let c = left; c <= right; c++) if (solidAt(c, r) || hiddenAt(c, r)) {
                    mario.y = (r + 1) * TILE; mario.vy = 0; bumpBlock(c, r); break
                }
            }
        }

        // ---- enemy tile collision ----
        // #10007: the Bullet Bill — the original's flying bill: a straight
        // constant-speed line, no gravity and no ledge sense (it is airborne), and
        // it dies on the first masonry it meets — a projectile against a wall, as
        // the clone's fireballs do — or despawns off the camera's left edge like a
        // spent fireball. It never walks and never becomes a shell.
        const billTick = (e) => {
            e.x += e.vx
            const midR = Math.floor((e.y + e.h / 2) / TILE)
            const c = Math.floor((e.x + e.w / 2) / TILE)
            if (solidAt(c, midR)) {
                e.alive = false
                spark(e.x + e.w / 2, e.y + e.h / 2, ['#fff0a0', '#ff8000', '#ff2000'], 8, 2)
                return
            }
            if (e.x < cameraX - 24) e.alive = false
        }

        const enemyCollide = (e) => {
            // gravity
            e.vy = Math.min(e.vy + GRAVITY, MAX_FALL)
            e.y += e.vy
            let r = Math.floor((e.y + e.h) / TILE)
            let cl = Math.floor(e.x / TILE), cr = Math.floor((e.x + e.w - 1) / TILE)
            for (let c = cl; c <= cr; c++) if (solidAt(c, r)) { e.y = r * TILE - e.h; e.vy = 0; break }
            // horizontal
            e.x += e.vx
            const mid = Math.floor((e.y + e.h / 2) / TILE)
            if (e.vx > 0) { const c = Math.floor((e.x + e.w) / TILE); if (solidAt(c, mid)) { e.x = c * TILE - e.w; e.vx *= -1 } }
            else if (e.vx < 0) { const c = Math.floor(e.x / TILE); if (solidAt(c, mid)) { e.x = (c + 1) * TILE; e.vx *= -1 } }
            if (e.x < 0) { e.x = 0; e.vx *= -1 }
        }

        // ---- Bowser (#9943) ----
        // The world-final boss: patrols the bridge span, hops as he walks, and
        // breathes fire at Mario. The immunity laws live at the callers (a
        // fireball is consumed, a stomp hurts Mario, the star passes through) —
        // the axe is the only kill, and it arrives as `bridgeDown`: his patrol
        // floor becomes air, enemyCollide's own laws do the rest, and one splash
        // at the lava surface ends him. No score, as in the original: the fall is
        // the payoff.
        const bowserTick = (e) => {
            if (bridgeDown) {
                e.dying = true
                e.vy = Math.min(e.vy + GRAVITY, MAX_FALL)
                e.y += e.vy
                if (!e.splashed && e.y + e.h >= 13 * TILE + 6) {
                    e.splashed = true
                    spark(e.x + e.w / 2, 13 * TILE + 4, ['#ff5000', '#ffb000', '#8a1800'], 14, 2.6)
                    audioController.playNoise(0.22, 0.2)
                    e.alive = false
                }
                return
            }
            if (e.mouth > 0) e.mouth--
            enemyCollide(e)
            // Leash: the bridge edges turn him around — he never steps off the
            // planks onto the ground beyond, either end.
            if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx) }
            else if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx) }
            // Hop: periodic, while grounded — the original's Bowser leaps as he
            // advances; the walk carries on mid-air.
            if (e.vy === 0 && --e.jumpT <= 0) { e.vy = -7.2; e.jumpT = 130 + (Math.round(e.minX / TILE) % 37) }
            // Breath: a flame thrown at Mario's side of the screen, mouth held
            // open for the tell.
            if (--e.fireT <= 0) {
                const dir = (mario.x + mario.w / 2) < (e.x + e.w / 2) ? -1 : 1
                bowserFires.push({
                    x: e.x + (dir > 0 ? e.w - 2 : -8), y: e.y + 8, w: 10, h: 8,
                    vx: dir * 2.2, life: 130, anim: 0,
                })
                e.mouth = 26
                e.fireT = 110
                audioController.playSweep(500, 120, 0.22, 'sawtooth', 0.14)
            }
        }

        // ---- piranha plant motion ----
        // No gravity, no walking: it rides its pipe. `out` is 0..1 and drives both the
        // drawn sprite (clipped at the pipe lip) and the hitbox height, so a fully
        // retracted plant has h=0 and cannot touch anything standing on the pipe.
        const plantTick = (e) => {
            e.t++
            const CYCLE = PLANT_RISE + PLANT_OUT + PLANT_SINK + PLANT_GONE
            const cyc = (e.t + e.delay) % CYCLE
            let f = 0
            if (cyc < PLANT_RISE) f = cyc / PLANT_RISE
            else if (cyc < PLANT_RISE + PLANT_OUT) f = 1
            else if (cyc < PLANT_RISE + PLANT_OUT + PLANT_SINK) f = 1 - (cyc - PLANT_RISE - PLANT_OUT) / PLANT_SINK
            else f = 0
            e.out = f
            e.h = Math.round(PLANT_H * f)
            e.y = e.pipeTop - e.h
        }

        // ---- hammer bro motion (#10001) ----
        // The original's helmeted koopa (SMB, NES 1985 — debut World 3-1, usually
        // in pairs): it paces its post, hops, and throws hammers in an arc at
        // Mario. Three laws keep it on its post, all of them the original's:
        // it "will usually remain in one area" (the home bound turns it), it
        // never walks into a pit (the ledge sense — the koopa's ledge-drop is
        // the koopa's law, not the bro's), and its hop is a clean vertical (a
        // drifting hop could carry it past the bound into Mario). The hammer is
        // aimed at Mario's center at throw time and arcs under its own gravity;
        // see the Hammers section in update() for the projectile's laws.
        const HAMMER_WALK = 0.55
        const HAMMER_HOP_VY = -7.0
        const hammerTick = (e) => {
            if (e.homeX === undefined) {
                e.homeX = e.x
                const phase = Math.round(e.homeX / TILE) % 31
                e.hopT = 74 + phase
                e.throwT = 52 + ((phase * 7) % 29)
                e.hopVx = -HAMMER_WALK
                e.vx = -HAMMER_WALK
            }
            const grounded = e.vy === 0
            if (grounded) {
                // pace the post: turn at the home bound or at a ledge ahead
                const aheadC = Math.floor((e.vx > 0 ? e.x + e.w + 2 : e.x - 2) / TILE)
                const footR = Math.floor((e.y + e.h + 2) / TILE)
                const ledge = !solidAt(aheadC, footR)
                const pastW = e.x <= e.homeX - 28
                const pastE = e.x >= e.homeX + 28
                if ((e.vx > 0 && (ledge || pastE)) || (e.vx < 0 && (ledge || pastW))) { e.vx = -e.vx; e.hopVx = e.vx }
            }
            // hop: periodic, vertical — zero the pace mid-air so the hop can
            // never carry the bro off its post; restore it on landing
            if (e.hopT > 0) e.hopT--
            else if (grounded) { e.vy = HAMMER_HOP_VY; e.hopVx = e.vx; e.vx = 0; e.hopT = 88 + (Math.round(e.homeX / TILE) % 23) }
            // move: gravity, floor snap, wall bounce, walk — enemyCollide's laws
            enemyCollide(e)
            if (e.vy === 0 && e.vx === 0) e.vx = e.hopVx
            // throw: periodic, aimed at Mario's center at throw time
            if (--e.throwT <= 0) {
                const dir = (mario.x + mario.w / 2) < (e.x + e.w / 2) ? -1 : 1
                const dx = Math.abs(mario.x + mario.w / 2 - (e.x + e.w / 2))
                hammers.push({
                    x: e.x + (dir > 0 ? e.w - 2 : -6), y: e.y + 2, w: 8, h: 8,
                    vx: dir * Math.min(2.6, Math.max(1.0, dx / 33)), vy: -2.0, life: 300, anim: 0,
                })
                audioController.playSweep(660, 330, 0.09, 'square', 0.07)
                e.throwT = 64 + ((Math.round(e.homeX / TILE) * 3) % 27)
            }
        }

        // ---- #10008 lakitu motion ----
        // The cloud rider never walks and never falls: it hovers at its spawn
        // row with a slow bob (the original's cloud float) and drops a spiny on
        // a fixed cadence while Mario is on screen. The activation gate above
        // (off-screen enemies skip their tick) IS the on-screen gate, so the
        // drop timer only runs when the rider can see its target — a Lakitu
        // scrolled away from never empties its cloud. The dropped spiny is a
        // plain #9943 spiny from the frame after the drop: it falls under
        // enemyCollide's gravity and, once landed, walks at Mario (the dispatch
        // below flips `falling` off and gives it a pace). Placement law: the
        // rider hovers over SOLID ground, never a pit — a spiny dropped over a
        // pit falls into the void, which is a wasted spiny and a dead end for
        // the player's only counterplay.
        const lakituTick = (e) => {
            e.t++
            e.y = e.baseY + Math.sin(e.t * 0.06) * 3
            if (--e.dropT <= 0) {
                e.dropT = 132
                enemies.push({
                    type: 'spiny', x: e.x, y: e.y + e.h + 2, w: 14, h: 16,
                    vx: 0, vy: 0, alive: true, shell: false, still: false, anim: 0, squash: 0, flip: false, grace: 0,
                    falling: true,
                })
                audioController.playSweep(700, 180, 0.14, 'square', 0.1)
            }
        }

        // ---- ATTRACT (idle ambient motion) ----
        // The title scene is not a static poster: Mario strolls the level, hops
        // over live enemies and pit edges, plants rise and fall on their pipe
        // cycle, coins spin and enemies patrol their home tiles. This is purely
        // visual — no score, no deaths, no level changes, no menu logic — and it
        // self-resets so the loop can never drift into play space. Direction
        // mirrors the real physics (gravity + ground snap, never collideX/Y, so
        // no bumpBlock can fire and coins/score are never touched).
        let attractStall = 0
        const resetAttract = () => loadRoom(LEVELS[0], false, undefined, { setIndex: 0, state: 'attract' })
        const attractTick = () => {
            const SPEED = 1.9
            const HOP_VY = -8.8
            // hop guards: a live enemy just ahead, a pit edge within ~20px, or a
            // pipe/wall in the row Mario occupies.
            const front = mario.x + mario.w
            const feetRow = Math.floor((mario.y + mario.h) / TILE)
            const enemyAhead = enemies.some(e => e.alive && !e.flip && e.x + e.w > front && e.x < front + 28)
            let pitAhead = false
            for (let c = Math.floor(front / TILE); c < level.cols; c++) {
                if (!groundAt(c)) { pitAhead = (c * TILE - front) <= 20; break }
            }
            const aheadCol = Math.floor((front + 1) / TILE)
            const topRow = Math.floor(mario.y / TILE), botRow = Math.floor((mario.y + mario.h - 1) / TILE)
            let wallAhead = false
            for (let r = topRow; r <= botRow; r++) if (solidAt(aheadCol, r)) { wallAhead = true; break }
            // Ground-only hops: the stroll stays on the tilemap floor (rows 13-14).
            // Landing on a floating brick and re-hopping from it reads as a bug,
            // not a hop — so bricks are obstacles visually, never landing pads.
            if (mario.onGround && feetRow >= 13 && (enemyAhead || pitAhead || wallAhead)) {
                mario.vy = HOP_VY
                mario.onGround = false
            }
            // horizontal
            mario.vx = SPEED
            mario.facing = 1
            mario.x += mario.vx
            const aheadCol2 = Math.floor((mario.x + mario.w) / TILE)
            const topRow2 = Math.floor(mario.y / TILE), botRow2 = Math.floor((mario.y + mario.h - 1) / TILE)
            let blocked = false
            for (let r = topRow2; r <= botRow2; r++) if (solidAt(aheadCol2, r)) { mario.x = aheadCol2 * TILE - mario.w; mario.vx = 0; blocked = true; break }
            if (mario.x < 0) mario.x = 0
            // gravity + ground snap (never collideX/Y: no bumpBlock side effects)
            mario.vy = Math.min(mario.vy + GRAVITY, MAX_FALL)
            mario.y += mario.vy
            mario.onGround = false
            if (mario.vy >= 0) {
                const r = Math.floor((mario.y + mario.h) / TILE)
                if (r >= 0 && r < ROWS) {
                    const left = Math.floor(mario.x / TILE), right = Math.floor((mario.x + mario.w - 1) / TILE)
                    for (let c = left; c <= right; c++) if (solidAt(c, r)) { mario.y = r * TILE - mario.h; mario.vy = 0; mario.onGround = true; break }
                }
            }
            if (mario.onGround && Math.abs(mario.vx) > 0.3) mario.anim += Math.abs(mario.vx)
            mario.skid = false
            // camera follows the stroller (same clamp as the play loop)
            cameraX = Math.max(0, Math.min(mario.x - VIEW_W * 0.42, level.cols * TILE - VIEW_W))
            // ambient motion: coins spin, enemies patrol their home tiles, plants cycle
            for (const co of coinsArr) if (!co.taken) co.anim += 0.2
            for (const e of enemies) {
                if (!e.alive) continue
                e.anim++
                if (e.type === 'plant') { plantTick(e); continue }
                if (e.homeX === undefined) e.homeX = e.x
                e.vy = Math.min(e.vy + GRAVITY, MAX_FALL)
                e.y += e.vy
                const r = Math.floor((e.y + e.h) / TILE)
                const cl = Math.floor(e.x / TILE), cr = Math.floor((e.x + e.w - 1) / TILE)
                for (let c = cl; c <= cr; c++) if (solidAt(c, r)) { e.y = r * TILE - e.h; e.vy = 0; break }
                e.x += e.vx
                // bounded patrol ±56px (~3.5 tiles) around the spawn tile
                if (e.x < e.homeX - 56) { e.x = e.homeX - 56; e.vx = Math.abs(e.vx) }
                else if (e.x > e.homeX + 56) { e.x = e.homeX + 56; e.vx = -Math.abs(e.vx) }
                const mid = Math.floor((e.y + e.h / 2) / TILE)
                if (e.vx > 0) { const c = Math.floor((e.x + e.w) / TILE); if (solidAt(c, mid)) { e.x = c * TILE - e.w; e.vx *= -1 } }
                else if (e.vx < 0) { const c = Math.floor(e.x / TILE); if (solidAt(c, mid)) { e.x = (c + 1) * TILE; e.vx *= -1 } }
                if (e.x < 0) { e.x = 0; e.vx *= -1 }
                if (e.y > VIEW_H + 30) e.alive = false
            }
            // self-reset: a pit fall, a wall that cannot be hopped (stalled), or the end of the run.
            if (blocked) attractStall++
            else attractStall = 0
            if (mario.y > VIEW_H + 40 || attractStall > 45 || mario.x >= 66 * TILE) {
                resetAttract()
                attractStall = 0
            }
        }

        // ---- UPDATE ----
        const update = () => {
            tick++
            if (state === 'attract' || state === 'menu' || state === 'gameover' || state === 'win') {
                // #1637 watch never lingers: game over and the credits release
                // the seat silently (racer rule) — the next run starts in your hands.
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); mode = 'play' }
                if (state === 'attract') attractTick()
                return
            }

            if (state === 'intro') { if (--introTimer <= 0) { state = 'play'; audioController.startMusic(bgUnder() ? 'underground' : 'overworld') } return }

            if (state === 'flag') {
                flagT++
                cameraX = Math.max(0, Math.min(mario.x - VIEW_W * 0.45, level.cols * TILE - VIEW_W))
                const baseY = (13 * TILE) - mario.h
                if (flagPhase === 'slide') {
                    if (mario.y < baseY) mario.y = Math.min(baseY, mario.y + 4)
                    else { flagPhase = 'walk'; flagT = 0; audioController.playTone(880, 0.12, 'square', 0.14) }
                } else {
                    mario.facing = 1; mario.x += 1.8; mario.anim += 2
                    if (flagT > 72 || mario.x > level.castleCol * TILE + 24) advanceLevel()
                }
                return
            }

            if (state === 'warp') {
                warpT++
                cameraX = Math.max(0, Math.min(mario.x - VIEW_W * 0.5, level.cols * TILE - VIEW_W))
                if (warpDir === 'in') {
                    mario.y += 4
                    if (warpT >= 34) { loadRoom(warpDest, true, 40, { state: 'play' }); audioController.startMusic(warpDest.bg === 'under' ? 'underground' : 'overworld') }
                } else {
                    const baseY = (13 * TILE) - mario.h
                    mario.y -= 4
                    if (mario.y <= baseY) { mario.y = baseY; state = 'play'; audioController.startMusic('overworld') }
                }
                return
            }

            if (state === 'dying') {
                mario.vy = Math.min(mario.vy + 0.4, 10)
                mario.y += mario.vy
                transitionTimer--
                if (transitionTimer <= 0) {
                    lives--
                    if (lives > 0) loadRoom(level, false, undefined, { setIndex: levelIndex })
                    else { state = 'gameover'; audioController.stopMusic() }
                }
                return
            }

            if (state === 'levelclear') {
                transitionTimer--
                if (transitionTimer <= 0) {
                    if (levelIndex < LEVELS.length - 1) loadLevel(levelIndex + 1, true)
                    else state = 'win'
                }
                return
            }

            // timer
            timerAcc++
            if (timerAcc >= 24) {
                timerAcc = 0; timer--
                if (timer <= 0) die()
                else if (timer <= 100 && !hurried) {
                    // #9893: the cabinet doubles its tempo under 100. The
                    // setMusicStep seam existed with nothing riding it; this is
                    // the seam's reason. startMusic resets the step per room.
                    hurried = true
                    const mus = audioController.music
                    if (mus && mus.playing) audioController.setMusicStep(mus.stepDur * 0.55)
                    audioController.playSweep(988, 1976, 0.16, 'square', 0.1)
                }
            }

            // autopilot / neuroevolution drive input instead of a human
            if (mode === 'autopilot') autopilot()
            else if (mode === 'evolve') evolveDrive()

            // ---- Mario horizontal ----
            const accel = keys.run ? RUN_ACCEL : WALK_ACCEL
            const maxSpd = keys.run ? RUN_MAX : WALK_MAX
            if (keys.left) { mario.vx -= accel; mario.facing = -1 }
            else if (keys.right) { mario.vx += accel; mario.facing = 1 }
            else { mario.vx *= FRICTION; if (Math.abs(mario.vx) < 0.05) mario.vx = 0 }
            mario.vx = Math.max(-maxSpd, Math.min(maxSpd, mario.vx))

            // ---- Jump ----
            if (mario.jumpPressed && mario.onGround) {
                mario.vy = JUMP_VEL - Math.abs(mario.vx) * 0.18
                mario.onGround = false
                audioController.playSweep(300, 700, 0.18, 'square', 0.12)
            }
            mario.jumpPressed = false

            // gravity (variable height)
            const g = (keys.jump && mario.vy < 0) ? GRAVITY_HOLD : GRAVITY
            mario.vy = Math.min(mario.vy + g, MAX_FALL)

            // integrate + collide
            const prevFeet = mario.y + mario.h
            mario.onGround = false
            mario.x += mario.vx; collideX()
            mario.y += mario.vy; collideY()

            // ---- Lifts (#9943): the 1-3 ferries — one-way decks. ----
            // Tick first so this frame's dx drives the carry and a riding coin moves
            // with its deck, then the land/carry pass. One-way law: land only while
            // falling (vy >= 0) with the feet crossing the deck top inside the deck's
            // x-span — rising from below passes through (no head bump, no side push,
            // no crush), and walking off the edge drops you. Standing re-lands every
            // tick (prevFeet == top), which is what glues the ride; the carry is the
            // deck's own dx, so a rider never slides against a moving deck.
            for (const L of lifts) {
                const old = L.x
                let nx = old + L.dir * L.spd
                const lo = L.c1 * TILE, hi = lo + L.span
                if (nx <= lo) { nx = lo; L.dir = 1 } else if (nx >= hi) { nx = hi; L.dir = -1 }
                L.x = nx
                L.dx = nx - old
                for (const co of coinsArr) if (co.lift === L && !co.taken) co.x = L.x + co.liftOff
            }
            if (mario.vy >= 0) {
                for (const L of lifts) {
                    if (mario.x + mario.w <= L.x || mario.x >= L.x + L.w) continue
                    const top = L.r * TILE
                    if (prevFeet <= top + 0.6 && mario.y + mario.h >= top) {
                        mario.y = top - mario.h; mario.vy = 0; mario.onGround = true
                        mario.x += L.dx   // carry: the deck moved under him this frame
                        break
                    }
                }
            }

            // fall in pit
            if (mario.y > VIEW_H + 40) { die(); return }

            // level bounds (left wall)
            if (mario.x < 0) mario.x = 0

            if (Math.abs(mario.vx) > 0.3 && mario.onGround) mario.anim += Math.abs(mario.vx)

            // skid when input opposes motion on the ground
            mario.skid = mario.onGround && Math.abs(mario.vx) > 1.2 &&
                ((keys.left && mario.vx > 0) || (keys.right && mario.vx < 0))
            if (mario.skid && tick % 4 === 0) {
                particles.push({ x: mario.x + mario.w / 2, y: mario.y + mario.h - 3, vx: -mario.facing * 0.6, vy: -0.4, life: 14, color: '#e8d8b0' })
            }

            if (mario.invuln > 0) mario.invuln--
            // #9927: the star's clock — when it runs out the room's own bed
            // returns, at the hurry tempo if the cabinet already hurried
            // (#9893's seam). The clock runs only in 'play': a flag walk or a
            // warp ride freezes it, and a room load spawns a fresh Mario, so
            // pipes wash the charge away (the original is silent; the timer is
            // the contract, and the detours are optional).
            if (mario.star > 0 && --mario.star === 0) {
                audioController.startMusic(bgUnder() ? 'underground' : 'overworld')
                if (hurried) { const mus = audioController.music; if (mus && mus.playing) audioController.setMusicStep(mus.stepDur * 0.55) }
            }

            // ---- Coins ----
            for (const co of coinsArr) {
                if (co.taken) continue
                co.anim += 0.2
                if (overlap(mario, co)) {
                    co.taken = true; coins++; addScore(200, co.x, co.y - 6, '200')
                    audioController.playTone(988, 0.05, 'square', 0.12)
                    setTimeout(() => audioController.playTone(1319, 0.1, 'square', 0.12), 60)
                    if (coins % 100 === 0) extraLife()   // audible + consistent with ?-block coins (#6134)
                }
            }

            // ---- Mushrooms ----
            for (const s of shrooms) {
                if (s.emerging > 0) { s.emerging--; s.y -= 1; continue }
                s.vy = Math.min(s.vy + GRAVITY, MAX_FALL)
                s.y += s.vy
                let r = Math.floor((s.y + s.h) / TILE)
                let cl = Math.floor(s.x / TILE), cr = Math.floor((s.x + s.w - 1) / TILE)
                for (let c = cl; c <= cr; c++) if (solidAt(c, r)) { s.y = r * TILE - s.h; s.vy = 0; break }
                s.x += s.vx
                const mid = Math.floor((s.y + s.h / 2) / TILE)
                if (s.vx > 0) { const c = Math.floor((s.x + s.w) / TILE); if (solidAt(c, mid)) { s.x = c * TILE - s.w; s.vx *= -1 } }
                else { const c = Math.floor(s.x / TILE); if (solidAt(c, mid)) { s.x = (c + 1) * TILE; s.vx *= -1 } }
                if (overlap(mario, s)) { s.taken = true; if (s.kind === 'flower') fireUp(); else if (s.kind === 'oneup') extraLife(); else if (s.kind === 'star') starUp(); else grow() }
            }
            shrooms = shrooms.filter(s => !s.taken && s.y < VIEW_H + 40)

            // ---- Fireballs ----
            if (mario.power === 'fire' && firePressed && fireCooldown <= 0 && fireballs.length < 2) {
                fireballs.push({
                    x: mario.x + (mario.facing > 0 ? mario.w : -6), y: mario.y + (mario.big ? 12 : 6),
                    w: 8, h: 8, vx: mario.facing * 4.5, vy: -2, life: 150, anim: 0,
                })
                fireCooldown = 16
                audioController.playSweep(880, 240, 0.18, 'square', 0.14)
            }
            firePressed = false
            if (fireCooldown > 0) fireCooldown--
            for (const f of fireballs) {
                f.anim += 0.5
                f.vy = Math.min(f.vy + 0.4, 6)
                f.x += f.vx
                const midR = Math.floor((f.y + f.h / 2) / TILE)
                if (f.vx > 0) { const c = Math.floor((f.x + f.w) / TILE); if (solidAt(c, midR)) f.dead = true }
                else { const c = Math.floor(f.x / TILE); if (solidAt(c, midR)) f.dead = true }
                f.y += f.vy
                const bot = Math.floor((f.y + f.h) / TILE), topR = Math.floor(f.y / TILE)
                const cl = Math.floor(f.x / TILE), cr = Math.floor((f.x + f.w - 1) / TILE)
                if (f.vy > 0) { for (let c = cl; c <= cr; c++) if (solidAt(c, bot)) { f.y = bot * TILE - f.h; f.vy = -3.6; break } }
                else { for (let c = cl; c <= cr; c++) if (solidAt(c, topR)) { f.y = (topR + 1) * TILE; f.vy = 1; break } }
                if (f.x < cameraX - 24 || f.x > cameraX + VIEW_W + 24 || f.y > VIEW_H + 20) f.dead = true
                if (--f.life <= 0) f.dead = true
                for (const e of enemies) {
                    if (!e.alive || e.flip || e.squash) continue
                    // #9943: Bowser is fire-immune, but unlike the buzzy the flame
                    // DIES on contact — it bursts against him with no damage and no
                    // score. Only the axe kills him (LEVEL_4 design note).
                    if (e.type === 'bowser') {
                        if (overlap(f, e)) {
                            f.dead = true
                            spark(e.x + e.w / 2, e.y + 8, ['#ff8000', '#fcd800', '#ffffff'], 8, 2.0)
                            audioController.playNoise(0.08, 0.12)
                        }
                        continue
                    }
                    // #9943: buzzy beetles are fire-immune (original: hard-shell
                    // koopa variants shrug off fireballs). Skip BEFORE the overlap
                    // test so the fire passes through unconsumed — the flame only
                    // dies on terrain or its own lifetime, never on a buzzy.
                    if (e.type === 'buzzy') continue
                    // #9943: a fireball kill while Mario is airborne joins the
                    // jump table (chainScore: 100..8000, 10th pays a 1UP, evolve
                    // +40); a grounded fire is still the flat 200. The chain dies
                    // on landing (enemy loop) like every airborne combo.
                    if (overlap(f, e)) { e.flip = true; e.vy = -6; if (!mario.onGround) chainScore(e); else { addScore(200, e.x, e.y - 8, '200'); if (mode === 'evolve') evoBonus += 40 }; spark(e.x + e.w / 2, e.y + e.h / 2, ['#fff0a0', '#ff8000', '#ff2000'], 9, 2.2); audioController.playNoise(0.1, 0.18); f.dead = true }
                }
            }
            fireballs = fireballs.filter(f => !f.dead)

            // ---- Firebars (castle) ----
            // Rotate, then test every ball on the arm. Both the hit test and the draw loop
            // walk the SAME ball positions, so the flames you see are exactly the flames
            // that kill you - the classic way to ship an unfair firebar is to draw one set
            // of positions and collide another.
            // Fire and lava kill outright, as in the original: no power-up saves you from
            // the fire, so `die()` rather than `hurt()`.
            for (const b of bars) {
                b.ang += b.spd
                for (let i = 1; i <= b.len; i++) {
                    const bx = b.x + Math.cos(b.ang) * i * 14
                    const by = b.y + Math.sin(b.ang) * i * 14
                    if (bx > mario.x - 96 && bx < mario.x + 96) {
                        if (overlap(mario, { x: bx - 5, y: by - 5, w: 10, h: 10 })) {
                            spark(bx, by, ['#fff0a0', '#ff8000', '#ff2000'], 12, 2.6)
                            if (state === 'play') die()
                            break
                        }
                    }
                }
            }

            // ---- Podoo (#12605) ----
            // The lava flame that jumps: the pool rests, the flame launches from
            // the lava surface, gravity arcs it back under (~4.5 tiles up, the
            // original's leap), the pool rests again on a staggered cadence.
            // Off-camera pools freeze mid-cycle. The flame is fire: like every
            // other flame in the cabinet it kills outright (die(), not hurt() —
            // no power-up saves you from the fire, as in the original), the star
            // passes through it, and nothing Mario throws can touch it: it is not
            // in the enemy list, so fireballs, shells and stomps never meet it.
            for (const p of podoo) {
                p.anim += 0.25
                if (p.x < cameraX - 32 || p.x > cameraX + VIEW_W + 32) continue
                if (!p.up) {
                    if (--p.wait <= 0) { p.up = true; p.vy = -4.7; p.y = 13 * TILE }
                    continue
                }
                p.vy = Math.min(p.vy + 0.15, 6)
                p.y += p.vy
                if (p.y >= 13 * TILE && p.vy > 0) {
                    p.up = false; p.y = 13 * TILE
                    p.wait = 90 + (p.ph % 3) * 30
                    spark(p.x, 13 * TILE + 2, ['#ff5000', '#ffb000'], 6, 2.0)
                    continue
                }
                if (state === 'play' && mario.star <= 0 && overlap(mario, { x: p.x - 5, y: p.y - 12, w: 10, h: 14 })) {
                    spark(p.x, p.y, ['#fff0a0', '#ff8000', '#ff2000'], 12, 2.6)
                    die()
                }
            }

            // ---- Enemies ----
            if (mario.onGround) stompChain = 0 // #9893: the chain dies with the landing
            for (const e of enemies) {
                if (!e.alive) continue
                if (e.flip) { e.vy -= 0.5; e.y += e.vy; if (e.y > VIEW_H + 30) e.alive = false; continue }
                if (e.squash > 0) { e.squash--; if (e.squash <= 0) e.alive = false; continue }
                // activate only when near camera
                if (e.x > cameraX + VIEW_W + 16) continue
                e.anim++
                if (e.type === 'plant') plantTick(e); else if (e.type === 'hammerbro') hammerTick(e); else if (e.type === 'bill') billTick(e); else if (e.type === 'lakitu') lakituTick(e); else if (e.type === 'bowser') bowserTick(e)
                else {
                    enemyCollide(e)
                    // #10008: a dropped spiny converts on its landing frame —
                    // enemyCollide snapped it to the ground (vy === 0), so from
                    // here it is an ordinary #9943 spiny: it walks at Mario and
                    // hurts on any contact. Gravity ran first (vy > 0), so a
                    // spiny can never convert mid-air.
                    if (e.falling && e.vy === 0) {
                        e.falling = false
                        e.vx = (mario.x + mario.w / 2) < (e.x + e.w / 2) ? -0.6 : 0.6
                    }
                }
                if (e.y > VIEW_H + 30) { e.alive = false; continue }

                if (overlap(mario, e)) {
                    // #9927 Starman: impervious to any enemy attack (TMK) — every
                    // contact is a kill at the chart's value; the charge mows down.
                    // Lava/firebars stay lethal (they call die() outright, as before).
                    // #9943: Bowser is the one exception — the star passes through
                    // him untouched; the axe is the only kill that exists.
                    if (mario.star > 0) { if (e.type !== 'bowser') starKill(e); continue }
                    // Piranha plants are never stompable - there is no safe contact.
                    if (e.type === 'plant') { hurt(); continue }
                    // #9943 spiny — the spikes mean there is no safe contact either: a
                    // stomp hurts Mario exactly like a side bump (the original's rule),
                    // and the spiny is unharmed by it. Only fire, a sliding shell and the
                    // star kill it (fireball + shell loops below); the star check above
                    // already ran, so a charge mows it down for the charted 200.
                    // #10007: the Bullet Bill shares the spiny's no-safe-contact law —
                    // it is a projectile, not a foe you land on: any contact hurts and
                    // the bill is unharmed. Fire, a sliding shell and the star kill it
                    // (the fireball + shell-wipe loops below); the star check above
                    // already ran, so a charge mows it down for the charted 200.
                    // #9943: Bowser shares the law at boss scale — any contact
                    // hurts, stomp included (there is no shell to become), and
                    // nothing here harms him: fire is consumed, the star passes,
                    // a sliding shell wipes past him (loop below). The axe only.
                    if (e.type === 'spiny' || e.type === 'bill' || e.type === 'bowser') { hurt(); continue }
                    const marioBottom = mario.y + mario.h
                    const stomping = mario.vy > 0 && marioBottom - e.y < 12
                    const kickDir = (mario.x + mario.w / 2 < e.x + e.w / 2) ? 4 : -4
                    // #10001: the hammer bro shares the goomba's death law — a
                    // stomp kills it outright (squash + chain) and side contact
                    // hurts. It never becomes a shell, as in the original: the
                    // upright bro is not a shell-maker koopa. #10008 lakitu joins
                    // this branch by the same law: the stomp kills the rider
                    // outright (squash, never a shell), any other contact hurts.
                    if (e.type === 'goomba' || e.type === 'hammerbro' || e.type === 'lakitu') {
                        if (stomping) {
                            e.squash = 24; e.vx = 0
                            mario.vy = keys.jump ? -6.5 : -4.5
                            chainScore(e)
                            audioController.playTone(220, 0.08, 'square', 0.14)
                        } else hurt()
                    } else if (!e.shell) {
                        // walking koopa/buzzy -> stomp into a shell. The y-drop is
                        // derived from the enemy's own height (was hardcoded to
                        // koopa's 24->14) so any shell-capable enemy shrinks to the
                        // floor instead of sinking into it.
                        if (stomping) {
                            e.shell = true; e.still = true; e.vx = 0; e.y += e.h - 14; e.h = 14
                            mario.vy = keys.jump ? -6.5 : -4.5
                            chainScore(e)
                            audioController.playTone(330, 0.08, 'square', 0.14)
                        } else hurt()
                    } else if (stomping) {
                        // land on a shell -> kick it
                        e.still = false; e.vx = kickDir; e.grace = 14
                        mario.vy = keys.jump ? -6.5 : -4.5
                        addScore(400, e.x, e.y - 8, '400'); if (mode === 'evolve') evoBonus += 40
                        audioController.playTone(500, 0.08, 'square', 0.14)
                    } else if (!e.still) {
                        // ran into a sliding shell
                        if (!(e.grace > 0)) hurt()
                    } else {
                        // bump a stationary shell -> send it sliding
                        e.still = false; e.vx = kickDir; e.grace = 14
                        addScore(400, e.x, e.y - 8, '400'); if (mode === 'evolve') evoBonus += 40
                        audioController.playTone(500, 0.08, 'square', 0.14)
                    }
                }
            }
            // moving shells wipe out other enemies
            for (const s of enemies) {
                if (!s.alive || !s.shell || s.still) continue
                if (s.grace > 0) s.grace--
                for (const o of enemies) {
                    if (o === s || !o.alive || o.flip || o.squash || o.shell || o.type === 'plant' || o.type === 'bowser') continue // #9943: a sliding shell wipes past Bowser — the axe is the only kill
                    if (overlap(s, o)) {
                        o.flip = true; o.vy = -6; addScore(200, o.x, o.y - 8, '200'); if (mode === 'evolve') evoBonus += 40
                        audioController.playNoise(0.1, 0.18)
                    }
                }
            }
            enemies = enemies.filter(e => e.alive)

            // ---- Hammers (#10001) ----
            // The bro's thrown hammer: a projectile, not an enemy. It arcs under
            // its own gravity toward where Mario stood at throw time, passes
            // through terrain and fireballs (the flame never meets the hammer,
            // as in the original), hurts Mario on contact — the star passes
            // through it, TMK — and dies off camera, below the world, or on hit.
            for (const h of hammers) {
                h.anim += 0.35
                h.vy = Math.min(h.vy + 0.14, 6)
                h.x += h.vx
                h.y += h.vy
                if (h.x < cameraX - 24 || h.x > cameraX + VIEW_W + 24 || h.y > VIEW_H + 20 || --h.life <= 0) { h.dead = true; continue }
                if (state === 'play' && mario.star <= 0 && overlap(mario, h)) { hurt(); h.dead = true }
            }
            hammers = hammers.filter(h => !h.dead)

            // ---- Bowser's breath (#9943) ----
            // The flame projectile: horizontal, no gravity — the original's fire
            // flies flat across the bridge. It dies on terrain, off camera, or on
            // its own lifetime; fire is lethal outright like every other flame in
            // the cabinet (die(), not hurt()), and the star passes through it the
            // same way it passes the hammers.
            for (const f of bowserFires) {
                f.anim += 0.5
                f.x += f.vx
                const midR = Math.floor((f.y + f.h / 2) / TILE)
                const c = f.vx > 0 ? Math.floor((f.x + f.w) / TILE) : Math.floor(f.x / TILE)
                if (solidAt(c, midR)) { f.dead = true; continue }
                if (f.x < cameraX - 32 || f.x > cameraX + VIEW_W + 32 || --f.life <= 0) { f.dead = true; continue }
                if (state === 'play' && mario.star <= 0 && overlap(mario, f)) { die(); f.dead = true }
            }
            bowserFires = bowserFires.filter(f => !f.dead)

            // ---- The axe (#9943) ----
            // The one kill. Touching it drops the bridge: the planks stop being
            // floor, the span rains debris into the lava, and Bowser goes with it
            // (bowserTick's bridgeDown branch). One-shot per room — loadRoom
            // re-hangs the bridge on any reload, death included.
            if (level.axeCol && !axeTaken && state === 'play' &&
                overlap(mario, { x: level.axeCol * TILE + 2, y: 10 * TILE, w: 12, h: 3 * TILE })) {
                axeTaken = true
                bridgeDown = true
                const [b1, b2] = level.bridge
                for (let c = b1; c <= b2; c++) {
                    for (let i = 0; i < 3; i++) {
                        particles.push({
                            x: c * TILE + 2 + i * 5, y: 13 * TILE + 2,
                            vx: (rand() - 0.5) * 1.6, vy: -0.5 - rand() * 1.5, g: 0.3,
                            life: 40 + ((c * 7 + i * 13) % 30),
                            color: i % 2 ? '#b06830' : '#6a3818',
                        })
                    }
                }
                audioController.playSweep(220, 40, 0.5, 'square', 0.2)  // the groan of the span giving way
                audioController.playNoise(0.3, 0.24)
            }

            // ---- particles / popups ----
            for (const p of particles) { p.vy += (p.g != null ? p.g : 0.3); p.x += p.vx; p.y += p.vy; p.life-- }
            particles = particles.filter(p => p.life > 0)
            for (const p of popups) { p.y -= 0.6; p.life-- }
            popups = popups.filter(p => p.life > 0)

            // ---- Level completion ----
            if (level.warpCol && mario.onGround && keys.down &&
                Math.abs((mario.x + mario.w / 2) - (level.warpCol * TILE + TILE)) < 18) {
                enterBonus()
                return
            }
            if (level.downCol && mario.onGround && keys.down &&
                Math.abs((mario.x + mario.w / 2) - (level.downCol * TILE + TILE)) < 18) {
                enterUnder()
                return
            }
            // #10133: the marked pipe in 1-4's hazard approach — same down-press law.
            if (level.vaultCol && mario.onGround && keys.down &&
                Math.abs((mario.x + mario.w / 2) - (level.vaultCol * TILE + TILE)) < 18) {
                enterVault()
                return
            }
            if (level.flagCol && mario.x + mario.w >= level.flagCol * TILE) {
                // #9893: the cabinet pays for WHERE the pole is grabbed — the top
                // of the mast 5000, the bottom 100. Record the touch height and
                // slide from it instead of teleporting to one fixed high grab.
                const frac = clamp((13 * TILE - (mario.y + mario.h)) / (13 * TILE - 4 * TILE), 0, 1)
                const grabPts = frac >= 0.85 ? 5000 : frac >= 0.6 ? 2000 : frac >= 0.4 ? 800 : frac >= 0.2 ? 400 : 100
                addScore(grabPts, mario.x, mario.y - 10, String(grabPts))
                flagGrabY = mario.y
                startFlag(flagGrabY)
                return
            }
            if (level.exitCol && mario.onGround && mario.x + mario.w >= (level.exitCol - 1) * TILE) {
                completeLevel()
            }

            // ---- camera ----
            const target = mario.x - VIEW_W * 0.42
            cameraX = Math.max(0, Math.min(target, level.cols * TILE - VIEW_W))
        }

        // =================================================================
        // DRAWING
        // =================================================================
        const px = (x) => Math.round(x)

        const PAL_OVER = {
            ground: C.ground, groundDark: C.groundDark, groundLight: C.groundLight,
            brick: C.brick, brickLine: C.brickLine, block: C.block, blockDark: C.blockDark, blockLight: C.blockLight,
            used: C.used, pipe: C.pipe, pipeDark: C.pipeDark, pipeLight: C.pipeLight,
            solid: '#b06020', solidLight: '#e8a058', solidDark: '#6a2800',
            bridge: '#b06830', bridgeLight: '#d89050', bridgeDark: '#5a2c10',
            semi: '#00a800', semiLight: '#58d854', semiDark: '#005800',
        }
        // Castle palette: the dungeon palette of the original, but the ground is a dull
        // stone rather than the underground blue, so 1-4 reads as a different place from
        // 1-2 at a glance and not just a darker one.
        const PAL_CASTLE = {
            ground: '#7a5038', groundDark: '#4a2c1c', groundLight: '#c08860',
            brick: '#8a5a3c', brickLine: '#3a2010', block: C.block, blockDark: C.blockDark, blockLight: C.blockLight,
            used: '#5a3a26', pipe: '#0fb0a0', pipeDark: '#0a7d72', pipeLight: '#7ff0e0',
            solid: '#6e6e6e', solidLight: '#a8a8a8', solidDark: '#3c3c3c',
            bridge: '#a05828', bridgeLight: '#c88048', bridgeDark: '#4a2408',
            semi: '#8a8a8a', semiLight: '#c8c8c8', semiDark: '#4a4a4a',
        }
        // 'castle' shares every underground affordance (dark sky, white HUD text, the
        // minor-key track) - it differs only in tile colour. Keeping this one predicate
        // means a third biome cannot silently fall back to sky-blue text.
        const bgUnder = () => level.bg === 'under' || level.bg === 'castle'
        const pal = () => (level.bg === 'castle' ? PAL_CASTLE : level.bg === 'under' ? PAL_UNDER : PAL_OVER)
        const PAL_UNDER = {
            ground: '#1f3fae', groundDark: '#122a7a', groundLight: '#4f6fe0',
            brick: '#2647c0', brickLine: '#0f1f5a', block: C.block, blockDark: C.blockDark, blockLight: C.blockLight,
            used: '#16308f', pipe: '#0fb0a0', pipeDark: '#0a7d72', pipeLight: '#7ff0e0',
            solid: '#8a4ad0', solidLight: '#c088f0', solidDark: '#5a2a9a',
            semi: '#8a4ad0', semiLight: '#c088f0', semiDark: '#5a2a9a',
        }
        const drawTile = (t, x, y, c, r) => {
            const P = pal()
            if (t === GROUND) {
                // #6102: the flat orange field was the one surface in the frame
                // with no tile grammar. Now the shared one — a 2 px light lip
                // and a 1 px dark foot + right seam so the tiles read as
                // courses, like SOLID/BRICK — plus packed-soil grain (GRAIN)
                // in the interior. ART.md bar #3: the ground has grain.
                ctx.fillStyle = P.ground; ctx.fillRect(x, y, TILE, TILE)
                ctx.fillStyle = P.groundLight; ctx.fillRect(x, y, TILE, 2)
                ctx.fillStyle = P.groundDark
                ctx.fillRect(x, y + TILE - 1, TILE, 1); ctx.fillRect(x + TILE - 1, y + 2, 1, TILE - 2)
                const grain = GRAIN[((x >> 4) * 7 + (y >> 4) * 13) & 3]
                ctx.fillStyle = P.groundDark
                for (const [dx, dy, light] of grain) if (!light) ctx.fillRect(x + dx, y + dy, 1, 1)
                ctx.fillStyle = P.groundLight
                for (const [dx, dy, light] of grain) if (light) ctx.fillRect(x + dx, y + dy, 1, 1)
            } else if (t === BRICK) {
                ctx.fillStyle = P.brick; ctx.fillRect(x, y, TILE, TILE)
                ctx.fillStyle = P.brickLine
                ctx.fillRect(x, y + 7, TILE, 1); ctx.fillRect(x, y + 15, TILE, 1)
                ctx.fillRect(x + 7, y, 1, 7); ctx.fillRect(x + 3, y + 8, 1, 7); ctx.fillRect(x + 11, y + 8, 1, 7)
                ctx.fillStyle = P.groundLight; ctx.fillRect(x, y, TILE, 1)
                // #6495: packed-grain specks in the cell interiors — same idea
                // as GRAIN (#6102) / HILL_GRAIN (#6109) so the brick course
                // reads as a textured surface, not a flat ribbon.
                const grain = BRICK_GRAIN[((x >> 4) * 7 + (y >> 4) * 13) % 3]
                ctx.fillStyle = P.groundLight
                for (const [dx, dy, light] of grain) if (light) ctx.fillRect(x + dx, y + dy, 1, 1)
                ctx.fillStyle = P.brickLine
                for (const [dx, dy, light] of grain) if (!light) ctx.fillRect(x + dx, y + dy, 1, 1)
            } else if (t === QUESTION) {
                const bob = Math.sin(tick * 0.15) > 0 ? 0 : 1
                ctx.fillStyle = P.block; ctx.fillRect(x, y, TILE, TILE)
                ctx.fillStyle = P.blockDark
                ctx.fillRect(x, y, TILE, 1); ctx.fillRect(x, y + TILE - 1, TILE, 1)
                ctx.fillRect(x, y, 1, TILE); ctx.fillRect(x + TILE - 1, y, 1, TILE)
                ctx.fillRect(x + 2, y + 2, 1, 1); ctx.fillRect(x + 13, y + 2, 1, 1)
                ctx.fillRect(x + 2, y + 13, 1, 1); ctx.fillRect(x + 13, y + 13, 1, 1)
                ctx.fillStyle = P.blockLight
                ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'
                ctx.fillText('?', x + 8, y + 12 + bob)
            } else if (t === USED) {
                ctx.fillStyle = P.used; ctx.fillRect(x, y, TILE, TILE)
                ctx.fillStyle = P.brickLine
                ctx.fillRect(x, y, TILE, 1); ctx.fillRect(x, y + TILE - 1, TILE, 1)
                ctx.fillRect(x, y, 1, TILE); ctx.fillRect(x + TILE - 1, y, 1, TILE)
            } else if (t === SOLID) {
                ctx.fillStyle = P.solid; ctx.fillRect(x, y, TILE, TILE)
                ctx.fillStyle = P.solidLight; ctx.fillRect(x, y, TILE, 2); ctx.fillRect(x, y, 2, TILE)
                ctx.fillStyle = P.solidDark; ctx.fillRect(x, y + TILE - 2, TILE, 2); ctx.fillRect(x + TILE - 2, y, 2, TILE)
            } else if (t === PIPE) {
                const isWarp = level.warpCol && (c === level.warpCol || c === level.warpCol + 1)
                const isUnder = level.downCol && (c === level.downCol || c === level.downCol + 1)
                // #10133: the vault pipe wears the warp gold — one signal, one
                // meaning: a gold pipe is a pipe that warps to a room that pays.
                const isVault = level.vaultCol && (c === level.vaultCol || c === level.vaultCol + 1)
                const gold = isWarp || isVault
                const pc = gold ? '#e0a000' : isUnder ? '#5030c0' : P.pipe
                const pl = gold ? '#ffe888' : isUnder ? '#b89cff' : P.pipeLight
                const pd = gold ? '#8a5a00' : isUnder ? '#2a1870' : P.pipeDark
                const up = level.grid[r - 1] && level.grid[r - 1][c] === PIPE
                const rightIsPipe = level.grid[r][c + 1] === PIPE
                if (!up) {
                    ctx.fillStyle = pc; ctx.fillRect(x - (rightIsPipe ? 0 : 2), y, TILE + 2, 8)
                    ctx.fillStyle = pl; ctx.fillRect(x - (rightIsPipe ? 0 : 2), y, TILE + 2, 2)
                    ctx.fillStyle = pd; ctx.fillRect(x - (rightIsPipe ? 0 : 2), y + 6, TILE + 2, 2)
                    ctx.fillStyle = pc; ctx.fillRect(x, y + 8, TILE, TILE - 8)
                    ctx.fillStyle = pl; ctx.fillRect(x + 2, y + 8, 3, TILE - 8)
                    ctx.fillStyle = pd; ctx.fillRect(x + TILE - 2, y + 8, 2, TILE - 8)
                } else {
                    ctx.fillStyle = pc; ctx.fillRect(x, y, TILE, TILE)
                    ctx.fillStyle = pl; ctx.fillRect(x + 2, y, 3, TILE)
                    ctx.fillStyle = pd; ctx.fillRect(x + TILE - 2, y, 2, TILE)
                }
            } else if (t === BRIDGE) {
                // #9943: the Bowser bridge — plank lumber strung over lava, not
                // another course of masonry: a light walking lip, packed grain,
                // a seam splitting each tile into two planks, and a dark under
                // rim where the span hangs over the fire. When bridgeDown is set
                // the tile loop skips these entirely — the planks are in the lava.
                ctx.fillStyle = P.bridge; ctx.fillRect(x, y, TILE, TILE)
                ctx.fillStyle = P.bridgeLight; ctx.fillRect(x, y, TILE, 2)
                const grain = GRAIN[((x >> 4) * 5 + (y >> 4) * 11) & 3]
                ctx.fillStyle = P.bridgeDark
                for (const [dx, dy, light] of grain) if (!light) ctx.fillRect(x + dx, y + 2 + (dy % (TILE - 4)), 1, 1)
                ctx.fillRect(x + 7, y + 2, 2, TILE - 4)
                ctx.fillRect(x, y + TILE - 2, TILE, 2)
            } else if (t === SEMI) {
                // #10091: the canopy shelf — a thin one-way deck, not a course of
                // masonry and not the ferry's full BRICK: a 6px slab with the house
                // light-lip-on-top / dark-under-rim grammar, 1px end-seams so a run
                // of tiles reads as segmented planks, and a 1px shadow line hanging
                // under it so the deck reads as floating. The slab IS the collision
                // surface (feet land on the tile top); everything below it is
                // see-through — that is the whole point of the class.
                ctx.fillStyle = P.semi; ctx.fillRect(x, y, TILE, 6)
                ctx.fillStyle = P.semiLight; ctx.fillRect(x, y, TILE, 2)
                ctx.fillStyle = P.semiDark
                ctx.fillRect(x, y + 4, TILE, 2)                       // under-rim
                ctx.fillRect(x, y, 1, 6); ctx.fillRect(x + TILE - 1, y, 1, 6) // end-seams
                ctx.fillRect(x + 2, y + 6, TILE - 4, 1)               // floating shadow
            }
        }

        // Flickering wall torch (underground ambiance)
        const drawTorch = (x, y) => {
            ctx.fillStyle = '#6a3a10'; ctx.fillRect(x + 3, y + 4, 3, 9) // handle
            const fl = Math.floor(tick / 5) % 2
            ctx.fillStyle = '#ff8000'; ctx.fillRect(x + 1, y, 7, 5)
            ctx.fillStyle = '#ffd000'; ctx.fillRect(x + 2 + fl, y + 1, 4, 3)
            ctx.fillStyle = '#fff0a0'; ctx.fillRect(x + 3, y + 2 + (fl ? 0 : 1), 2, 2)
        }

        // Mirror-symmetric clouds (#6109 gap 3; #7286 polish gap 1): every lobe
        // mirrors the base about one vertical axis, and three variants cycle by
        // decor index so the sky is not one stamp repeated — v0 a small puff for
        // the high rows, v1 the classic two-lobe cloud, v2 a wide flat stratus
        // for the rows near the horizon. Same single fill, original geometry.
        const drawCloud = (x, y, v) => {
            ctx.fillStyle = C.cloud
            ctx.beginPath()
            // Rounded lobes on the bush step-in curve (#6092/#8407 language,
            // brought to the sky in #9657): 2px rows step toward the top so
            // each bulge curves instead of stacking right-angle squares — the
            // square-cornered stacks read as ziggurat slabs at play scale.
            // One union path per cloud: stacked same-colour fillRects each
            // anti-alias their own edges at fractional device scale, and the
            // blend gaps read as horizontal striation across the lobes.
            // top/h are ROWS RELATIVE TO y (the drawBush lobe contract): the
            // rect adds y itself. #9657 passed absolute rows (y+4, y-4, y-2)
            // and y got added twice — every dome/bulge floated at ~2y, a
            // detached white lump 40 px under its cloud (#9754).
            const lobe = (lx, lw, top, h) => {
                for (let i = top; i < top + h; i += 2) {
                    const inset = i === top ? 3 : i === top + 2 ? 1 : 0
                    ctx.rect(x + lx + inset, y + i, lw - inset * 2, 2)
                }
            }
            if (v === 0) {            // puff, 24x14 footprint
                lobe(6, 12, 4, 6)             // dome: rows y+4, y+6, y+8
                ctx.rect(x + 4, y + 8, 16, 6) // flat base, square bottom
            } else if (v === 2) {     // stratus, 48x12 footprint
                lobe(8, 12, -2, 4)            // left bulge: rows y-2, y+0, y+2
                lobe(28, 12, -2, 4)           // right bulge (mirror)
                ctx.rect(x + 8, y + 2, 32, 2) // mid band top, ends rounded in
                ctx.rect(x + 6, y + 4, 36, 2) // mid band
                ctx.rect(x, y + 6, 48, 6)     // wide base, flat full-width bottom
            } else {                  // classic two-lobe, 36x18 footprint
                lobe(4, 12, -4, 8)            // left bulge: rows y-4..y+2
                lobe(20, 12, -4, 8)           // right bulge (mirror)
                ctx.rect(x + 4, y + 2, 28, 4)   // valley floor between the bulges
                ctx.rect(x + 2, y + 6, 32, 2)   // base top row, corners rounded in
                ctx.rect(x, y + 8, 36, 6)       // base slab, flat full-width bottom
            }
            ctx.fill()
            // Underside shade: the bottom two rows of each variant's flat base
            // get the pale step (CLOUD_SHADE) — the era's cloud shadow row.
            // Same x/width as the base rect, so no new silhouette edge; the
            // step lands inside the white body as a hard 2px tone change.
            ctx.fillStyle = CLOUD_SHADE
            ctx.beginPath()
            if (v === 0) ctx.rect(x + 4, y + 12, 16, 2)
            else if (v === 2) ctx.rect(x, y + 10, 48, 2)
            else ctx.rect(x, y + 12, 36, 2)
            ctx.fill()
        }
        // Three-hump shrub (#6092 gap 1, #8407 gap 1): each hump is a rounded
        // crown — 2px rows inset toward the top along a step-in curve — over a
        // continuous mass, one green family (bush / plantLight crowns /
        // plantDark base). The old rectangular crowns read as stepped
        // terraces; the rounded lobes read as shrubbery. No face decals — the
        // old eye squares read as a creature. Bottom row sits on the ground
        // surface (y+16), not 4px above it.
        const drawBush = (x, y) => {
            // Rounded crown: inset 3 / 1 / 0 stepping toward the top, so each
            // hump curves instead of stacking rectangles.
            // One union path for the whole foliage mass: stacked same-colour
            // fillRects each anti-alias their own edges at fractional device
            // scale, and the blend gaps read as horizontal striation across the
            // lobes. A single fill() unions the humps and the mass so only the
            // silhouette edge blends.
            ctx.beginPath()
            const lobe = (lx, lw, top) => {
                for (let i = top; i < 12; i += 2) {
                    const inset = i === top ? 3 : i === top + 2 ? 1 : 0
                    ctx.rect(x + lx + inset, y + i, lw - inset * 2, 2)
                }
            }
            lobe(0, 12, 2)   // left hump
            lobe(10, 16, 0)  // middle hump (tallest)
            lobe(24, 12, 2)  // right hump
            ctx.rect(x, y + 12, 36, 4)       // continuous mass the humps seat on
            ctx.fillStyle = C.bush
            ctx.fill()
            // #7292 round 3 shade language (#7285) on the rounded lobes: a
            // light lip on every crown top, a dark brow directly under it so
            // each lobe reads as a volume, a junction under-shade where the
            // humps seat on the mass, 1px side shade on the hump and mass
            // edges where the bush meets sky. The 2px dark foot seats the
            // shrub on the ground.
            ctx.fillStyle = C.plantLight
            ctx.fillRect(x + 3, y + 2, 6, 2); ctx.fillRect(x + 13, y, 10, 2); ctx.fillRect(x + 27, y + 2, 6, 2)
            ctx.fillStyle = C.plantDark
            ctx.beginPath()
            ctx.rect(x + 3, y + 4, 6, 1); ctx.rect(x + 13, y + 2, 10, 1); ctx.rect(x + 27, y + 4, 6, 1)
            ctx.rect(x + 2, y + 11, 32, 1)
            ctx.rect(x, y + 6, 1, 6); ctx.rect(x + 35, y + 6, 1, 6)
            ctx.rect(x, y + 12, 1, 4); ctx.rect(x + 35, y + 12, 1, 4)
            ctx.rect(x, y + 14, 36, 2)
            ctx.fill()
            // #12182 west-light pass on the shrub: the mass was one flat
            // green like the dome was — a 1 px lit column inside the left
            // edge (hump + mass) lets the same sun cross it. Purely cosmetic.
            ctx.fillStyle = C.plantLight
            ctx.fillRect(x + 1, y + 4, 1, 10)
            // #11086 grain-shape lift: the isolated 1px speckles of the #6109 /
            // #10950 lifts read as noise dots floating on a flat mass at play
            // scale. The ground's law packs specks into its mortar grid, so the
            // shrub packs its stipple into 2x1 leaf clumps (cap + opposite-tone
            // foot) on two staggered rows in the body band — clear of the crown
            // lips, the junction brow and the dark foot — half-and-half tones.
            for (const [ry, off] of [[6, 0], [9, 3]]) {
                for (let cx = x + 3 + off; cx + 2 <= x + 34; cx += 6) {
                    const light = ((cx * 31 + ry * 17) % 7) < 3
                    ctx.fillStyle = light ? C.plantLight : C.plantDark
                    ctx.fillRect(cx, y + ry, 2, 1)
                    ctx.fillStyle = light ? C.plantDark : C.plantLight
                    ctx.fillRect(cx + 1, y + ry + 1, 1, 1)
                }
            }
        }

        const drawHill = (x, big) => {
            const g = 13 * TILE
            const W = big ? 64 : 32
            const H = big ? 44 : 22
            const crown = big ? 24 : 12
            const top = g - H
            const cox = (W - crown) >> 1
            // No face decals (#6092 gap 1): paired dots on the tiers read as eyes
            // and turn the foliage into a creature. Silhouette carries the read.
            // Rounded dome (#8407 gap 1): the three rectangular tiers read as a
            // stepped staircase and mis-signalled the terrain. Row width now
            // follows a sqrt curve from crown to full foot — a mound, the way
            // ground reads — with the same 1px/2px stroke language as
            // BRICK/GROUND (#6109): dark silhouette edges down the curve, a
            // light crown lip + dark brow on top, a seated dark foot, and the
            // packed grain below (every speckle verified inside the dome).
            // One union path per colour (same reason as drawBush): stacked
            // row fillRects each AA their own edges and the gaps striate the
            // dome; a single fill() unions the rows, silhouette edge only.
            ctx.beginPath()
            const edges = []
            for (let i = 0; i < H; i += 2) {
                const w = Math.round((crown + (W - crown) * Math.sqrt(i / (H - 2))) / 2) * 2
                const ox = (W - w) >> 1
                ctx.rect(x + ox, top + i, w, 2)
                edges.push(x + ox, top + i, x + ox + w - 1)
            }
            ctx.fillStyle = big ? '#00a800' : '#2fbf2f'
            ctx.fill()
            // #12182 west-light pass: the dome's body was one flat fill — the
            // lip, brow, foot and clumps gave it texture but no light
            // direction, so the mound read as a flat sticker with dots on it
            // while the sky gradient implied a sun the world never used. The
            // sun now crosses it: a plantLight band inside the left silhouette
            // edge and a plantDark band inside the right, both riding the same
            // sqrt curve as the silhouette, so the dome lights like a volume.
            // Same palette, same stroke language; purely cosmetic.
            const bw = big ? 3 : 2
            for (let i = 0; i < H; i += 2) {
                const w = Math.round((crown + (W - crown) * Math.sqrt(i / (H - 2))) / 2) * 2
                const ox = (W - w) >> 1
                if (w > bw * 2 + 4) {
                    ctx.fillStyle = C.plantLight
                    ctx.fillRect(x + ox + 1, top + i, bw, 2)
                    ctx.fillStyle = C.plantDark
                    ctx.fillRect(x + ox + w - 1 - bw, top + i, bw, 2)
                }
            }
            ctx.beginPath()
            for (let e = 0; e < edges.length; e += 3) {
                ctx.rect(edges[e], edges[e + 1], 1, 2)
                ctx.rect(edges[e + 2], edges[e + 1], 1, 2)
            }
            ctx.fillStyle = C.plantDark
            ctx.fill()
            // light crown lip on the dome top, dark brow directly under it
            ctx.fillStyle = C.plantLight
            ctx.fillRect(x + cox + 2, top, crown - 4, 2)
            ctx.fillStyle = C.plantDark
            ctx.fillRect(x + cox + 2, top + 2, crown - 4, 1)
            // seated dark foot where the mound meets the ground
            ctx.fillRect(x, g - 2, W, 2)
            // #11086 grain-shape lift: 2x1 leaf clumps (a light-or-dark cap with
            // an opposite-tone foot) on staggered 5px rows, half-and-half tones
            // like the ground's mortar law. Row width reuses the silhouette's
            // sqrt curve, so every clump and foot lands inside the dome and no
            // stipple floats in sky; rows stop clear of the crown lip and the
            // seated foot.
            for (let i = 6; i < H - 5; i += 5) {
                const w = Math.round((crown + (W - crown) * Math.sqrt(i / (H - 2))) / 2) * 2
                const ox = (W - w) >> 1
                for (let cx = ox + 2 + (((i / 5) | 0) % 2) * 3; cx + 2 <= ox + w - 2; cx += 7) {
                    const light = ((cx * 31 + i * 17) % 7) < 3
                    ctx.fillStyle = light ? C.plantLight : C.plantDark
                    ctx.fillRect(x + cx, top + i, 2, 1)
                    ctx.fillStyle = light ? C.plantDark : C.plantLight
                    ctx.fillRect(x + cx + 1, top + i + 1, 1, 1)
                }
            }
        }

        const drawFlag = (flagY) => {
            const fy = flagY == null ? 4 * TILE : flagY
            const fx = level.flagCol * TILE + 8
            ctx.fillStyle = '#d8d8d8'; ctx.fillRect(fx, 3 * TILE, 2, 10 * TILE)
            ctx.fillStyle = C.white; ctx.fillRect(fx - 2, 3 * TILE - 4, 6, 4)
            // flag
            ctx.fillStyle = C.flag
            ctx.beginPath()
            ctx.moveTo(fx, fy); ctx.lineTo(fx - 16, fy + 5); ctx.lineTo(fx, fy + 10)
            ctx.closePath(); ctx.fill()
        }
        const drawCastle = () => {
            // #6754 art pass: the castle was the one flat surface in the world -
            // a flat slab with black window squares and no lip, foot, seam or
            // speckle, while every other surface (ground, brick, hills, bushes,
            // flag, coins) wears the shared language. Same surface, same silhouette
            // and colours, just finished: biome-aware fill (P.ground, the dungeon
            // palette in 1-4), a light lip on the spire crown, mid-tower crown,
            // body shoulders and crenellation lips, 2 px dark foot, right-edge
            // seams, packed speckle in the body interior, 1 px light caps over
            // every window and a 2 px light lintel over the door. Purely cosmetic.
            const P = pal()
            const bx = level.castleCol * TILE, by = 8 * TILE
            // crenellations (behind the body and towers, same as the slab)
            ctx.fillStyle = P.ground
            for (let i = 0; i < 4; i++) ctx.fillRect(bx + i * 16, by + 10, 8, 8)
            ctx.fillStyle = P.groundLight
            for (let i = 0; i < 4; i++) ctx.fillRect(bx + i * 16, by + 10, 8, 1)
            // body: 64x64 (by+16 .. by+80)
            ctx.fillStyle = P.ground; ctx.fillRect(bx, by + 16, 64, 64)
            ctx.fillStyle = P.groundLight
            ctx.fillRect(bx, by + 16, 8, 2); ctx.fillRect(bx + 56, by + 16, 8, 2)  // body shoulders
            // dark foot + right-edge seam (body)
            ctx.fillStyle = P.groundDark
            ctx.fillRect(bx, by + 76, 64, 2)
            ctx.fillRect(bx + 63, by + 16, 1, 60)
            // packed speckle in the body interior (below the windows, above the door)
            const grain = CASTLE_GRAIN[level.castleCol % 4]
            for (const [dx, dy, light] of grain) {
                ctx.fillStyle = light ? P.groundLight : P.groundDark
                ctx.fillRect(bx + dx, by + dy, 1, 1)
            }
            // mid tower: 48x24 (by .. by+24), inset 8px from the body edge
            ctx.fillStyle = P.ground; ctx.fillRect(bx + 8, by, 48, 24)
            ctx.fillStyle = P.groundLight; ctx.fillRect(bx + 8, by, 48, 2)
            ctx.fillStyle = P.groundDark; ctx.fillRect(bx + 55, by, 1, 24)
            // spire: 24x20 (by-16 .. by+4), inset 20px
            ctx.fillStyle = P.ground; ctx.fillRect(bx + 20, by - 16, 24, 20)
            ctx.fillStyle = P.groundLight; ctx.fillRect(bx + 20, by - 16, 24, 2)
            ctx.fillStyle = P.groundDark; ctx.fillRect(bx + 42, by - 16, 1, 20)
            // door: black 16x24 at (bx+24, by+56), 2 px light lintel above it
            ctx.fillStyle = C.black; ctx.fillRect(bx + 24, by + 56, 16, 24)
            ctx.fillStyle = P.groundLight; ctx.fillRect(bx + 22, by + 54, 20, 2)
            // windows: black 8x10 with 1 px light caps
            ctx.fillStyle = C.black
            ctx.fillRect(bx + 12, by + 28, 8, 10); ctx.fillRect(bx + 44, by + 28, 8, 10)
            ctx.fillRect(bx + 28, by - 12, 8, 10)
            ctx.fillStyle = P.groundLight
            ctx.fillRect(bx + 12, by + 26, 8, 1); ctx.fillRect(bx + 44, by + 26, 8, 1)
            ctx.fillRect(bx + 28, by - 14, 8, 1)
        }

        const drawMario = () => {
            if (state !== 'dying' && mario.invuln > 0 && Math.floor(tick / 3) % 2 === 0) return
            const { x, y, w, h, big, facing } = mario
            const run = Math.abs(mario.vx) > 0.4 && mario.onGround
            const skid = !!mario.skid
            const frame = skid ? 3 : (run ? Math.floor(mario.anim / 6) % 3 : 0)
            const dying = state === 'dying'
            const airborne = !mario.onGround
            const rising = airborne && mario.vy < 0      // jump ascent: the one-arm spread
            const falling = !dying && airborne && mario.vy >= 0 // descent: flutter-kick
            const kick = Math.floor(tick / 4) % 2        // flutter phase (2 frames)
            ctx.save()
            ctx.translate(px(x + w / 2), px(y))
            ctx.scale(facing, 1)
            ctx.translate(-w / 2, 0)
            if (dying) {
                // death tumble: spin backwards about the sprite's centre as it falls
                const progress = (120 - transitionTimer) / 120
                ctx.translate(w / 2, h / 2)
                ctx.rotate(-progress * Math.PI * 1.5)
                ctx.translate(-w / 2, -h / 2)
            }
            const skin = C.marioSkin, shoe = C.marioShoe
            const fire = mario.power === 'fire'
            let red = fire ? C.fireTop : C.marioRed      // hat + shirt (top)
            let blue = fire ? C.marioRed : C.marioBlue    // overalls (bottom)
            // #9927: the star flash — the original cycled Mario's palette while
            // the star ran. Two schemes on a 3-tick cadence (the invuln blink's
            // clock): normal, then a hot invert — shine shirt, dark-red overalls.
            if (mario.star > 0 && Math.floor(tick / 3) % 2 === 1) { red = C.starShine; blue = C.marioRedDark }
            if (big) {
                // hat
                ctx.fillStyle = red; ctx.fillRect(2, 0, 11, 4); ctx.fillRect(0, 3, 13, 2)
                // face
                ctx.fillStyle = skin; ctx.fillRect(2, 5, 9, 5)
                ctx.fillStyle = C.black; ctx.fillRect(8, 6, 1, 2) // eye
                ctx.fillStyle = red; ctx.fillRect(0, 6, 2, 3) // sideburn
                ctx.fillStyle = C.black; ctx.fillRect(4, 8, 4, 1) // moustache
                // shirt/arms
                ctx.fillStyle = red; ctx.fillRect(1, 10, 12, 8)
                // overalls
                ctx.fillStyle = blue; ctx.fillRect(3, 14, 8, 8); ctx.fillRect(2, 12, 3, 4); ctx.fillRect(9, 12, 3, 4)
                // arms (raise front arm when jumping): red sleeve at the shoulder
                // end, skin hand beyond it — the arm joins the shirt, not floats
                ctx.fillStyle = red
                if (dying) { ctx.fillRect(0, 7, 2, 2); ctx.fillRect(12, 7, 3, 2) } // both sleeves thrown up
                else if (rising) { ctx.fillRect(0, 12, 2, 2); ctx.fillRect(12, 8, 3, 2) } // sleeves (raised arm caps at its bottom)
                else if (falling) { ctx.fillRect(0, 10, 2, 2); ctx.fillRect(12, 10, 3, 2) } // arms flung wide-up
                else { ctx.fillRect(0, 12, 2, 2); ctx.fillRect(12, 12, 2, 2) }
                ctx.fillStyle = skin
                if (dying) { ctx.fillRect(0, 4, 2, 3); ctx.fillRect(12, 4, 3, 3) } // hands above the hat
                else if (rising) { ctx.fillRect(0, 14, 2, 3); ctx.fillRect(12, 5, 3, 3) } // hands
                else if (falling) { ctx.fillRect(0, 7, 2, 3); ctx.fillRect(12, 7, 3, 3) } // hands wide-up
                else { ctx.fillRect(0, 14, 2, 4); ctx.fillRect(12, 14, 2, 4) }
                // legs
                ctx.fillStyle = blue
                if (dying || rising) { ctx.fillRect(1, 20, 5, 4); ctx.fillRect(8, 20, 5, 4) }
                else if (falling) {
                    ctx.fillRect(1, 20, 5, 4) // rear leg trails extended
                    if (kick === 0) ctx.fillRect(8, 20, 5, 4) // front leg extended
                    else ctx.fillRect(8, 19, 4, 3)            // front leg knee-tucked
                }
                else if (frame === 3) { ctx.fillRect(1, 22, 6, 4); ctx.fillRect(9, 20, 4, 4) }
                else if (frame === 1) { ctx.fillRect(2, 22, 5, 4); ctx.fillRect(7, 20, 5, 4) }
                else if (frame === 2) { ctx.fillRect(1, 20, 5, 4); ctx.fillRect(8, 22, 5, 4) }
                else { ctx.fillRect(3, 22, 4, 4); ctx.fillRect(7, 22, 4, 4) }
                // shoes
                ctx.fillStyle = shoe
                if (dying || rising) { ctx.fillRect(0, 24, 6, 3); ctx.fillRect(8, 24, 6, 3) }
                else if (falling) {
                    ctx.fillRect(0, 24, 6, 3) // rear shoe
                    if (kick === 0) ctx.fillRect(8, 24, 6, 3) // front shoe down
                    else ctx.fillRect(8, 17, 4, 2)            // front shoe tucked up
                }
                else if (frame === 3) { ctx.fillRect(0, 25, 7, 3); ctx.fillRect(9, 23, 5, 3) }
                else if (frame === 1) { ctx.fillRect(1, 25, 7, 3); ctx.fillRect(7, 23, 6, 3) }
                else if (frame === 2) { ctx.fillRect(0, 23, 6, 3); ctx.fillRect(8, 25, 7, 3) }
                else { ctx.fillRect(2, 25, 5, 3); ctx.fillRect(7, 25, 5, 3) }
            } else {
                // small mario
                ctx.fillStyle = red; ctx.fillRect(2, 0, 8, 3); ctx.fillRect(0, 2, 11, 2) // hat
                ctx.fillStyle = skin; ctx.fillRect(2, 4, 7, 4) // face
                ctx.fillStyle = C.black; ctx.fillRect(6, 5, 1, 1) // eye
                ctx.fillStyle = C.black; ctx.fillRect(4, 6, 4, 1) // moustache
                ctx.fillStyle = red; ctx.fillRect(0, 5, 2, 3) // sideburn
                ctx.fillStyle = red; ctx.fillRect(1, 8, 9, 4) // shirt
                ctx.fillStyle = blue; ctx.fillRect(2, 11, 7, 3) // shorts
                // arms: red sleeve at the shoulder end, skin hand beyond it —
                // the same face+arm grammar the big sprite carries
                ctx.fillStyle = red
                if (dying) { ctx.fillRect(0, 6, 1, 2); ctx.fillRect(10, 6, 2, 2) } // both sleeves thrown up
                else if (rising) { ctx.fillRect(0, 9, 1, 2); ctx.fillRect(10, 7, 2, 2) } // sleeves (raised arm caps at its bottom)
                else if (falling) { ctx.fillRect(0, 8, 1, 2); ctx.fillRect(10, 8, 2, 2) } // arms flung wide-up
                else { ctx.fillRect(0, 9, 1, 2); ctx.fillRect(10, 9, 1, 2) }
                ctx.fillStyle = skin
                if (dying) { ctx.fillRect(0, 4, 1, 2); ctx.fillRect(10, 4, 2, 2) } // hands above the hat
                else if (rising) { ctx.fillRect(0, 11, 1, 1); ctx.fillRect(10, 6, 2, 1) } // hands
                else if (falling) { ctx.fillRect(0, 6, 1, 2); ctx.fillRect(10, 6, 2, 2) } // hands wide-up
                else { ctx.fillRect(0, 11, 1, 1); ctx.fillRect(10, 11, 1, 1) }
                ctx.fillStyle = shoe
                if (dying || rising) { ctx.fillRect(1, 14, 4, 2); ctx.fillRect(7, 14, 4, 2) }
                else if (falling) {
                    ctx.fillRect(1, 14, 4, 2) // rear shoe
                    if (kick === 0) ctx.fillRect(7, 14, 4, 2) // front shoe down
                    else ctx.fillRect(7, 12, 4, 2)            // front shoe tucked up
                }
                else if (frame === 3) { ctx.fillRect(0, 14, 5, 2); ctx.fillRect(8, 13, 4, 2) } // skid
                else if (frame === 1) { ctx.fillRect(0, 14, 5, 2); ctx.fillRect(8, 13, 4, 2) }
                else if (frame === 2) { ctx.fillRect(2, 13, 4, 2); ctx.fillRect(7, 14, 5, 2) }
                else { ctx.fillRect(2, 14, 3, 2); ctx.fillRect(7, 14, 3, 2) }
            }
            ctx.restore()
        }

        const drawGoomba = (e) => {
            const x = px(e.x), y = px(e.y)
            if (e.squash > 0) {
                ctx.fillStyle = C.goomba; ctx.fillRect(x, y + 10, 14, 6)
                ctx.fillStyle = C.goombaLight; ctx.fillRect(x, y + 10, 14, 1)
                ctx.fillStyle = C.goombaDark; ctx.fillRect(x, y + 14, 14, 2)
                return
            }
            const step = Math.floor(e.anim / 8) % 2
            // head + body base (silhouette unchanged), then the shade pass: a light
            // cap row, a dark brow band over the eyes, side and under shade so the
            // enemy reads as a volume and not two flat rects (#7282 art pass)
            ctx.fillStyle = C.goomba
            ctx.fillRect(x + 1, y, 12, 9)      // head
            ctx.fillRect(x, y + 6, 14, 4)      // body
            ctx.fillStyle = C.goombaLight; ctx.fillRect(x + 2, y, 10, 2)
            ctx.fillStyle = C.goombaDark
            ctx.fillRect(x + 1, y + 2, 12, 1)  // brow band
            ctx.fillRect(x + 1, y + 7, 12, 2)  // head under-shade
            ctx.fillRect(x + 1, y + 2, 1, 5); ctx.fillRect(x + 12, y + 2, 1, 5) // head sides
            ctx.fillRect(x, y + 6, 1, 4); ctx.fillRect(x + 13, y + 6, 1, 4)     // body sides
            ctx.fillRect(x, y + 9, 14, 1)      // body under-shade
            // eyes
            ctx.fillStyle = C.white; ctx.fillRect(x + 2, y + 3, 3, 4); ctx.fillRect(x + 9, y + 3, 3, 4)
            ctx.fillStyle = C.black; ctx.fillRect(x + 3, y + 4, 1, 2); ctx.fillRect(x + 10, y + 4, 1, 2)
            // feet: dark top edge seats them on the ground, base keeps the shuffle
            ctx.fillStyle = C.goombaDark
            if (step === 0) { ctx.fillRect(x, y + 10, 5, 1); ctx.fillRect(x + 9, y + 10, 5, 1) }
            else { ctx.fillRect(x + 1, y + 10, 5, 1); ctx.fillRect(x + 8, y + 10, 5, 1) }
            ctx.fillStyle = C.goombaFoot
            if (step === 0) { ctx.fillRect(x, y + 11, 5, 3); ctx.fillRect(x + 9, y + 11, 5, 3) }
            else { ctx.fillRect(x + 1, y + 11, 5, 3); ctx.fillRect(x + 8, y + 11, 5, 3) }
        }

        // Piranha plant: 12x26 sprite drawn from its animated top-left, clipped at the
        // pipe lip so it appears to rise out of the pipe head-first.
        const drawPlant = (sx, e, clipped) => {
            const x = px(sx), y = px(e.y)
            ctx.save()
            // clip to the pipe's exact column, so a plant can never be drawn overlapping
            // the pipe wall it is rising through
            if (clipped) { ctx.beginPath(); ctx.rect(px(e.pipeCol * TILE), 0, TILE, e.pipeTop); ctx.clip() }
            // stem
            ctx.fillStyle = C.plant; ctx.fillRect(x + 4, y + 10, 4, 16)
            ctx.fillStyle = C.plantLight; ctx.fillRect(x + 5, y + 11, 1, 15)
            ctx.fillStyle = C.plantDark; ctx.fillRect(x + 7, y + 11, 1, 15)
            // leaves
            ctx.fillStyle = C.plant
            ctx.fillRect(x + 1, y + 15, 4, 4); ctx.fillRect(x + 7, y + 19, 4, 4)
            ctx.fillStyle = C.plantDark
            ctx.fillRect(x + 1, y + 18, 4, 1); ctx.fillRect(x + 7, y + 22, 4, 1)
            // head
            ctx.fillStyle = C.plantDark; ctx.fillRect(x, y + 1, 12, 8)
            ctx.fillStyle = C.marioRed
            ctx.fillRect(x + 1, y, 10, 7); ctx.fillRect(x, y + 2, 12, 4)
            ctx.fillStyle = C.white; ctx.fillRect(x, y + 6, 12, 2)          // upper lip
            ctx.fillStyle = C.plantJaw; ctx.fillRect(x + 1, y + 8, 10, 3)   // jaw
            ctx.fillStyle = C.white                                          // teeth
            ctx.fillRect(x + 2, y + 8, 2, 2); ctx.fillRect(x + 8, y + 8, 2, 2)
            ctx.fillStyle = C.black                                          // eyes
            ctx.fillRect(x + 3, y + 3, 1, 2); ctx.fillRect(x + 8, y + 3, 1, 2)
            ctx.restore()
        }

        const drawKoopa = (e) => {
            const x = px(e.x), y = px(e.y)
            if (e.shell) {
                ctx.fillStyle = C.koopaShell; ctx.fillRect(x + 1, y + 2, 13, 10)
                ctx.fillStyle = C.koopaShellDark; ctx.fillRect(x + 2, y + 2, 11, 2); ctx.fillRect(x + 1, y + 10, 13, 2)
                ctx.fillStyle = C.koopaSkin; ctx.fillRect(x + 3, y + 5, 8, 4)
                ctx.fillStyle = C.koopaShellDark; ctx.fillRect(x + 6, y + 5, 1, 4)
                return
            }
            const step = Math.floor(e.anim / 8) % 2
            const face = e.vx > 0 ? 1 : -1
            ctx.save(); ctx.translate(x + 7, y); ctx.scale(face, 1); ctx.translate(-7, 0)
            // shell
            ctx.fillStyle = C.koopaShell; ctx.fillRect(1, 8, 12, 10)
            ctx.fillStyle = C.koopaShellDark; ctx.fillRect(2, 8, 10, 2)
            ctx.fillStyle = C.koopaSkin; ctx.fillRect(4, 11, 6, 4)
            // head
            ctx.fillStyle = C.koopaSkin; ctx.fillRect(8, 0, 6, 7)
            ctx.fillStyle = C.black; ctx.fillRect(11, 2, 1, 2) // eye
            ctx.fillStyle = C.koopaShellDark; ctx.fillRect(8, 6, 4, 1)
            // feet
            ctx.fillStyle = C.koopaSkin
            if (step === 0) { ctx.fillRect(1, 18, 5, 3); ctx.fillRect(8, 18, 5, 3) }
            else { ctx.fillRect(2, 18, 5, 3); ctx.fillRect(7, 18, 5, 3) }
            ctx.restore()
        }

        // #9943 buzzy beetle: the koopa body in a hard blue-gray shell — taller
        // dome, smaller head, glossy light row, tan feet. Same 16x24 footprint,
        // same flip convention (translate/scale about the center, caller negates
        // y on the flip path). Shell state is a low dome: no head, no feet.
        const drawBuzzy = (e) => {
            const x = px(e.x), y = px(e.y)
            if (e.shell) {
                ctx.fillStyle = C.buzzyShell; ctx.fillRect(x + 1, y + 2, 13, 10)
                ctx.fillStyle = C.buzzyShellLight; ctx.fillRect(x + 3, y + 3, 9, 2)   // gloss
                ctx.fillStyle = C.buzzyShellDark; ctx.fillRect(x + 2, y + 2, 11, 1); ctx.fillRect(x + 1, y + 10, 13, 2)
                ctx.fillRect(x + 4, y + 5, 6, 1); ctx.fillRect(x + 7, y + 5, 1, 5)    // shell seams
                return
            }
            const step = Math.floor(e.anim / 8) % 2
            const face = e.vx > 0 ? 1 : -1
            ctx.save(); ctx.translate(x + 7, y); ctx.scale(face, 1); ctx.translate(-7, 0)
            // shell — a taller dome than the koopa's, dark top band, light gloss
            // row, dark under-rim: it reads as one hard volume, not a flat slab.
            ctx.fillStyle = C.buzzyShell; ctx.fillRect(1, 6, 12, 12)
            ctx.fillStyle = C.buzzyShellLight; ctx.fillRect(3, 7, 6, 1)
            ctx.fillStyle = C.buzzyShellDark
            ctx.fillRect(2, 6, 10, 2)
            ctx.fillRect(1, 16, 12, 2)
            // head — smaller and set lower than the koopa's (shell-dominant)
            ctx.fillStyle = C.buzzySkin; ctx.fillRect(8, 1, 6, 6)
            ctx.fillStyle = C.black; ctx.fillRect(11, 2, 1, 2) // eye
            ctx.fillStyle = C.buzzyShellDark; ctx.fillRect(8, 6, 4, 1)
            // feet
            ctx.fillStyle = C.buzzySkin
            if (step === 0) { ctx.fillRect(1, 18, 5, 3); ctx.fillRect(8, 18, 5, 3) }
            else { ctx.fillRect(2, 18, 5, 3); ctx.fillRect(7, 18, 5, 3) }
            ctx.restore()
        }

        // #9943 spiny: the castle spiked shell — goomba-sized (14x16), a dark red dome
        // with cream spike points that are the no-stomp signal, a small tan head at the
        // front (the only soft part), dark two-frame feet. Same flip convention as the
        // koopa/buzzy (translate/scale about the center; the caller negates y on the
        // flip-death path). It never becomes a shell — the spikes forbid a stomp.
        const drawSpiny = (e) => {
            const x = px(e.x), y = px(e.y)
            const step = Math.floor(e.anim / 8) % 2
            const face = e.vx > 0 ? 1 : -1
            ctx.save(); ctx.translate(x + 7, y); ctx.scale(face, 1); ctx.translate(-7, 0)
            // spikes — cream points rising off the shell's back and flanks
            ctx.fillStyle = C.spinySpike
            ctx.fillRect(2, 2, 2, 4)    // left spike
            ctx.fillRect(6, 1, 2, 5)    // middle spike (tallest)
            ctx.fillRect(10, 2, 2, 4)   // right spike
            ctx.fillRect(0, 7, 2, 2)    // left flank
            ctx.fillRect(12, 7, 2, 2)   // right flank
            // shell — one hard dark-red volume: gloss row on top, dark under-rim
            ctx.fillStyle = C.spinyShell; ctx.fillRect(1, 6, 12, 7)
            ctx.fillStyle = C.spinySpike; ctx.fillRect(3, 6, 8, 1)
            ctx.fillStyle = C.spinyShellDark; ctx.fillRect(1, 12, 12, 2)
            // head — small, set low at the front, with the cabinet's eye
            ctx.fillStyle = C.spinySkin; ctx.fillRect(9, 9, 4, 5)
            ctx.fillStyle = C.black; ctx.fillRect(11, 10, 1, 2)
            // feet — dark, two-frame shuffle like the goomba's
            ctx.fillStyle = C.spinyShellDark
            if (step === 0) { ctx.fillRect(2, 14, 4, 2); ctx.fillRect(8, 14, 4, 2) }
            else { ctx.fillRect(3, 14, 4, 2); ctx.fillRect(7, 14, 4, 2) }
            ctx.restore()
        }

        // #10001 hammer bro: the koopa body standing upright in a violet shell
        // under a cream helmet dome — 16x24 like the koopa/buzzy, same flip
        // convention (translate/scale about the center; the caller negates y on
        // the flip-death path). It never becomes a shell: the stomp kills it
        // outright (the goomba branch), so the only states are walking, the
        // two-frame shuffle, and the squash band. Original code art — the
        // helmet is our own dome, never the original's sprite.
        const drawHammerBro = (e) => {
            const x = px(e.x), y = px(e.y)
            if (e.squash > 0) {
                ctx.fillStyle = C.hammerShell; ctx.fillRect(x, y + 18, 14, 6)
                ctx.fillStyle = C.hammerShellLight; ctx.fillRect(x, y + 18, 14, 1)
                ctx.fillStyle = C.hammerShellDark; ctx.fillRect(x, y + 22, 14, 2)
                return
            }
            const step = Math.floor(e.anim / 8) % 2
            const face = e.vx > 0 ? 1 : -1
            ctx.save(); ctx.translate(x + 7, y); ctx.scale(face, 1); ctx.translate(-7, 0)
            // helmet — a cream dome over the head with a dark brim row
            ctx.fillStyle = C.hammerHelmet; ctx.fillRect(7, 0, 7, 5)
            ctx.fillStyle = C.hammerHelmetDark; ctx.fillRect(7, 4, 7, 1)
            // head — tan, set under the helmet, with the cabinet's eye
            ctx.fillStyle = C.hammerSkin; ctx.fillRect(8, 5, 6, 5)
            ctx.fillStyle = C.black; ctx.fillRect(11, 6, 1, 2)
            // shell — one violet volume: light gloss row, dark top band, dark under-rim
            ctx.fillStyle = C.hammerShell; ctx.fillRect(1, 9, 12, 10)
            ctx.fillStyle = C.hammerShellLight; ctx.fillRect(3, 10, 6, 1)
            ctx.fillStyle = C.hammerShellDark
            ctx.fillRect(2, 9, 10, 2)
            ctx.fillRect(1, 17, 12, 2)
            // arm — tan, reaching forward (the throwing arm)
            ctx.fillStyle = C.hammerSkin; ctx.fillRect(12, 11, 3, 3)
            // feet — tan, two-frame shuffle
            ctx.fillStyle = C.hammerSkin
            if (step === 0) { ctx.fillRect(1, 21, 5, 3); ctx.fillRect(8, 21, 5, 3) }
            else { ctx.fillRect(2, 21, 5, 3); ctx.fillRect(7, 21, 5, 3) }
            ctx.restore()
        }

        // #10007: the Bullet Bill — the castle's flying bill: a near-black rounded
        // projectile (16x14) with cream eyes on the leading edge and a tail fin on
        // the trailing one, a cool gloss row on top and a dark under-rim. It faces
        // its flight (always left); the flip-death path spins it like every other
        // foe. Original code art — our own bill, never the original's sprite.
        const drawBill = (e) => {
            const x = px(e.x), y = px(e.y)
            const face = e.vx > 0 ? 1 : -1
            ctx.save(); ctx.translate(x + 8, y + 7); ctx.scale(face, 1); ctx.translate(-8, -7)
            // tail fin — the rear block (the mirror puts it behind the flight)
            ctx.fillStyle = C.billFin; ctx.fillRect(0, 3, 3, 9)
            // body — a dark mass with a rounded top row, a cool gloss and an under-rim
            ctx.fillStyle = C.billBody; ctx.fillRect(1, 2, 14, 11)
            ctx.fillStyle = C.billBody; ctx.fillRect(3, 1, 10, 1)
            ctx.fillStyle = C.billBodyLight; ctx.fillRect(4, 2, 8, 2)
            ctx.fillStyle = C.billBody; ctx.fillRect(1, 12, 14, 1)
            // eyes — two cream eyes with dark pupils on the leading edge
            ctx.fillStyle = C.billEye; ctx.fillRect(8, 5, 3, 3); ctx.fillRect(12, 5, 3, 3)
            ctx.fillStyle = C.black; ctx.fillRect(10, 6, 1, 2); ctx.fillRect(14, 6, 1, 2)
            ctx.restore()
        }

        // #10008 lakitu: the cloud rider — a green koopa-cousin body perched on
        // a white cloud, 14x24 hitbox like the koopa, same flip convention
        // (translate/scale about the center; the caller negates y on the
        // flip-death path). It faces Mario — the rider always watches its
        // target — and its only states are the hover (the bob lives in the y
        // itself) and the squash band: it never walks, so there is no shuffle.
        // Original code art — our own cloud, never the original's sprite.
        const drawLakitu = (e) => {
            const x = px(e.x), y = px(e.y)
            if (e.squash > 0) {
                // the rider is gone; only the flattened cloud remains
                ctx.fillStyle = C.lakituCloud; ctx.fillRect(x, y + 18, 14, 4)
                ctx.fillStyle = C.lakituCloudShade; ctx.fillRect(x, y + 20, 14, 2)
                return
            }
            const face = (mario && (mario.x + mario.w / 2) < (e.x + e.w / 2)) ? -1 : 1
            ctx.save(); ctx.translate(x + 7, y); ctx.scale(face, 1); ctx.translate(-7, 0)
            // cloud — a white fluff bed with two lobes and a cool shade underside
            ctx.fillStyle = C.lakituCloud
            ctx.fillRect(0, 17, 14, 4)
            ctx.fillRect(1, 16, 5, 1)
            ctx.fillRect(8, 16, 5, 1)
            ctx.fillStyle = C.lakituCloudShade
            ctx.fillRect(0, 21, 14, 2)
            ctx.fillRect(2, 23, 10, 1)
            // head — green dome with a tan face and the cabinet's eye
            ctx.fillStyle = C.lakituBody
            ctx.fillRect(4, 4, 8, 6)
            ctx.fillStyle = C.lakituSkin
            ctx.fillRect(8, 6, 4, 4)
            ctx.fillStyle = C.black
            ctx.fillRect(10, 6, 1, 2)
            // shell — green with a dark rim, seated on the cloud
            ctx.fillStyle = C.lakituBodyDark
            ctx.fillRect(3, 10, 9, 6)
            ctx.fillStyle = C.lakituBody
            ctx.fillRect(4, 10, 7, 4)
            // arm — tan, reaching forward over the cloud (the throwing arm)
            ctx.fillStyle = C.lakituSkin
            ctx.fillRect(11, 11, 3, 2)
            ctx.restore()
        }

        // #10001 the thrown hammer: a cream-headed mallet on a tan handle, 8x8,
        // wobbling with its flight (the tilt follows the spin of the arc).
        const drawHammer = (h) => {
            const x = px(h.x), y = px(h.y)
            const face = h.vx > 0 ? 1 : -1
            ctx.save(); ctx.translate(x + 4, y + 4); ctx.scale(face, 1)
            ctx.rotate(0.25 * Math.sin(h.anim))
            ctx.translate(-4, -4)
            ctx.fillStyle = C.hammerHead; ctx.fillRect(0, 0, 8, 4)
            ctx.fillStyle = C.hammerHeadDark; ctx.fillRect(0, 3, 8, 1)
            ctx.fillStyle = C.hammerSkin; ctx.fillRect(3, 4, 2, 4)
            ctx.restore()
        }

        const drawShroom = (s) => {
            const x = px(s.x), y = px(s.y)
            // Green cap = 1-UP (#6134); red cap = grow mushroom. Same body, same spots.
            ctx.fillStyle = s.kind === 'oneup' ? C.shroom1up : C.shroom; ctx.fillRect(x, y + 3, 12, 6); ctx.fillRect(x + 2, y, 8, 4)
            ctx.fillStyle = C.shroomSpot; ctx.fillRect(x + 1, y + 3, 3, 3); ctx.fillRect(x + 8, y + 3, 3, 3); ctx.fillRect(x + 4, y + 1, 3, 3)
            ctx.fillStyle = C.shroomStem; ctx.fillRect(x + 3, y + 9, 6, 5)
            ctx.fillStyle = C.black; ctx.fillRect(x + 4, y + 10, 1, 2); ctx.fillRect(x + 7, y + 10, 1, 2)
        }

        // #9927: the Starman item — the same 12×14 footprint as the mushroom,
        // a four-point gold star with the cabinet's eyes, pulsing gold↔shine
        // every 6 ticks (the item's two-frame shimmer).
        const drawStar = (s) => {
            const x = px(s.x), y = px(s.y)
            ctx.fillStyle = Math.floor(tick / 6) % 2 === 0 ? C.starGold : C.starShine
            ctx.fillRect(x + 5, y, 2, 3)         // top spike
            ctx.fillRect(x + 4, y + 3, 4, 2)     // upper shoulders
            ctx.fillRect(x + 2, y + 4, 2, 1); ctx.fillRect(x + 8, y + 4, 2, 1) // upper diagonals
            ctx.fillRect(x, y + 5, 12, 3)        // arms
            ctx.fillRect(x + 2, y + 8, 2, 1); ctx.fillRect(x + 8, y + 8, 2, 1) // lower diagonals
            ctx.fillRect(x + 4, y + 8, 4, 2)     // lower shoulders
            ctx.fillRect(x + 5, y + 10, 2, 4)    // bottom spike
            ctx.fillStyle = C.black; ctx.fillRect(x + 4, y + 5, 1, 2); ctx.fillRect(x + 7, y + 5, 1, 2) // eyes
        }

        const drawFlower = (s) => {
            const x = px(s.x), y = px(s.y)
            const open = (tick % 20) < 10
            // stem
            ctx.fillStyle = C.flowerStem; ctx.fillRect(x + 5, y + 7, 2, 7)
            ctx.fillRect(x + 2, y + 10, 3, 2); ctx.fillRect(x + 7, y + 12, 3, 2)
            // petals
            ctx.fillStyle = C.flowerPetal
            ctx.fillRect(x + 2, y + 1, 8, 6)
            ctx.fillRect(x + (open ? 0 : 1), y + 3, 10, 3)
            ctx.fillStyle = C.flowerPetal2
            ctx.fillRect(x + 3, y + 2, 6, 4)
            // center
            ctx.fillStyle = C.flowerCenter; ctx.fillRect(x + 4, y + 3, 4, 3)
        }

        const drawFireball = (f) => {
            const x = px(f.x), y = px(f.y)
            const q = Math.floor(f.anim) % 4
            ctx.fillStyle = C.fireball
            ctx.fillRect(x + 1, y, 6, 8); ctx.fillRect(x, y + 1, 8, 6)
            ctx.fillStyle = C.fireballCore
            if (q < 2) { ctx.fillRect(x + 2, y + 2, 4, 4); ctx.fillRect(x + 3, y + 1, 2, 6) }
            else { ctx.fillRect(x + 2, y + 2, 2, 2); ctx.fillRect(x + 4, y + 4, 2, 2) }
        }

        // #9943 bowser: the world-final boss — 24x24, twice any enemy on screen.
        // He faces Mario the way lakitu does (the boss never turns his back on
        // his target), and his only animated states are the walk shuffle and the
        // breath tell (mouth open). Original code art — our own boss, never the
        // original's sprite.
        const drawBowser = (e) => {
            const x = px(e.x), y = px(e.y)
            const face = (mario && (mario.x + mario.w / 2) < (e.x + e.w / 2)) ? -1 : 1
            ctx.save(); ctx.translate(x + 12, y); ctx.scale(face, 1); ctx.translate(-12, 0)
            const step = Math.floor(e.anim / 12) % 2
            const open = e.mouth > 0
            // shell — dark green dome on the rear half, white spike tips along the top
            ctx.fillStyle = C.bowserShell; ctx.fillRect(0, 5, 15, 13); ctx.fillRect(2, 3, 11, 2)
            ctx.fillStyle = C.bowserSpike
            ctx.fillRect(1, 3, 2, 2); ctx.fillRect(6, 1, 2, 2); ctx.fillRect(11, 3, 2, 2)
            // head — green dome, heavy dark brow, two white eyes, snout at the front
            ctx.fillStyle = C.bowserSkin; ctx.fillRect(12, 1, 11, 9)
            ctx.fillStyle = C.bowserSkinDark; ctx.fillRect(12, 1, 11, 2)
            ctx.fillStyle = C.white; ctx.fillRect(15, 4, 3, 3); ctx.fillRect(19, 4, 3, 3)
            ctx.fillStyle = C.black; ctx.fillRect(17, 5, 1, 2); ctx.fillRect(21, 5, 1, 2)
            // mouth — dark red; opens on the breath tell. Fangs hang from the top
            // jaw when open, from the bottom jaw when closed, so the tell reads
            // even at a glance.
            ctx.fillStyle = C.bowserMouth
            ctx.fillStyle = C.bowserSpike
            if (open) {
                ctx.fillStyle = C.bowserMouth; ctx.fillRect(16, 10, 8, 5)
                ctx.fillStyle = C.bowserSpike; ctx.fillRect(17, 10, 2, 2); ctx.fillRect(21, 10, 2, 2)
            } else {
                ctx.fillStyle = C.bowserMouth; ctx.fillRect(16, 11, 8, 2)
                ctx.fillStyle = C.bowserSpike; ctx.fillRect(17, 13, 2, 2); ctx.fillRect(21, 13, 2, 2)
            }
            // belly — cream band under the head; the forepaw is green with a dark grip
            ctx.fillStyle = C.bowserBelly; ctx.fillRect(10, 10, 7, 8)
            ctx.fillStyle = C.bowserSkin; ctx.fillRect(14, 12, 4, 3)
            ctx.fillStyle = C.bowserSkinDark; ctx.fillRect(14, 15, 4, 1)
            // feet — cream with dark soles, alternating as he walks
            ctx.fillStyle = C.bowserBelly
            if (step === 0) { ctx.fillRect(3, 18, 7, 5); ctx.fillRect(13, 18, 7, 5) }
            else { ctx.fillRect(5, 18, 7, 5); ctx.fillRect(11, 18, 7, 5) }
            ctx.fillStyle = C.bowserSkinDark
            ctx.fillRect(3, 22, 7, 1); ctx.fillRect(13, 22, 7, 1)
            ctx.restore()
        }

        // #9943: Bowser's breath — a flat flame the size of a fist, distinct from
        // Mario's fireball (darker tail, yellow core, two-frame flicker). It
        // flies horizontal; the tail sits behind the head against the flight.
        const drawBowserFire = (f) => {
            const x = px(f.x), y = px(f.y)
            const q = Math.floor(f.anim) % 2
            ctx.fillStyle = '#c02800'
            ctx.fillRect(f.vx > 0 ? x - 4 : x + f.w, y + 2, 4, 4)
            ctx.fillStyle = '#f85818'
            ctx.fillRect(x, y + 1, f.w, f.h - 2); ctx.fillRect(x + 1, y, f.w - 2, f.h)
            ctx.fillStyle = '#fcd838'
            if (q) ctx.fillRect(x + 3, y + 2, 4, 4)
            else { ctx.fillRect(x + 2, y + 3, 3, 2); ctx.fillRect(x + 6, y + 2, 2, 3) }
            ctx.fillStyle = '#fff8d8'
            ctx.fillRect(x + 4, y + 3, 2, 2)
        }

        // One coin silhouette for the whole screen (#5202 e″ pass): a beveled
        // rest frame — cut corners, light top/left rim, dark inner face — so it
        // reads as a coin, not a yellow box. The spin narrows the silhouette but
        // keeps the bevel, and the HUD icon calls this same routine, so field and
        // scoreboard never disagree on what a coin looks like.
        const drawCoinAt = (sx, sy, f) => {
            const w = [6, 4, 2, 4][f]
            const ox = sx + Math.floor((6 - w) / 2)
            ctx.fillStyle = C.coin
            ctx.fillRect(ox + 1, sy, w - 2, 8)
            ctx.fillRect(ox, sy + 1, w, 6)
            ctx.fillStyle = C.coinLight
            ctx.fillRect(ox + 1, sy + 1, Math.max(1, w - 3), 1)
            ctx.fillRect(ox, sy + 2, 1, 3)
            ctx.fillStyle = C.coinDark
            ctx.fillRect(ox + (w > 2 ? 2 : 1), sy + 2, Math.max(1, w - 3), 4)
        }
        const drawCoin = (co) => drawCoinAt(px(co.x), px(co.y), Math.floor(co.anim) % 4)

        // Scoreboard columns live in [HUD_LEFT, HUD_RIGHT]. The left gutter is
        // the width the DOM chrome pills (ARCADE / FEEDBACK column) reach over
        // the canvas top-left at laptop scale (~3.4x on 1280x720: ~48 local px);
        // HUD_RIGHT keeps TIME off the DOM WATCH pill zone (#4646 — mariocheck
        // measures the pills live and pins both edges).
        const HUD_LEFT = 56, HUD_RIGHT = 206
        const drawHUD = () => {
            // Dark scoreboard strip (NES look) so text/icons stay legible over
            // parallax clouds and tiles.
            ctx.fillStyle = '#000000'
            ctx.fillRect(0, 0, VIEW_W, 31)
            const white = C.white
            ctx.font = 'bold 10px monospace'
            // MARIO + score (left, clear of the chrome pills)
            ctx.fillStyle = white; ctx.textAlign = 'left'
            ctx.fillText('MARIO', HUD_LEFT, 13)
            ctx.fillText(String(score).padStart(6, '0'), HUD_LEFT, 25)
            // coin icon + count — same routine as the field coins
            drawCoinAt(HUD_LEFT + 40, 17, 0)
            ctx.fillStyle = white
            ctx.fillText('x' + String(coins).padStart(2, '0'), HUD_LEFT + 48, 25)
            // WORLD + level (center of the free span)
            ctx.textAlign = 'center'
            ctx.fillText('WORLD', 140, 13)
            ctx.fillText(level.id, 140, 25)
            // lives: mini head in the field sprite's hat/face/eye language at
            // HUD scale (#6109 gap 2) — light lip over the crown, brim with a
            // dark underside, sideburn and a 1 px eye — so the glyph reads as a
            // capped head beside the count instead of two stacked blocks. Same
            // 6x8 footprint and gutters as before: no layout shift.
            ctx.fillStyle = C.marioRedLight; ctx.fillRect(160, 17, 3, 1)
            ctx.fillStyle = C.marioRed; ctx.fillRect(160, 18, 3, 1)
            ctx.fillRect(158, 19, 6, 1)
            ctx.fillStyle = C.marioRedDark; ctx.fillRect(158, 20, 6, 1)
            ctx.fillStyle = C.marioSkin; ctx.fillRect(159, 21, 4, 4)
            ctx.fillStyle = C.marioRed; ctx.fillRect(159, 21, 1, 3)
            ctx.fillStyle = C.black; ctx.fillRect(161, 22, 1, 1)
            ctx.fillStyle = white; ctx.textAlign = 'left'
            ctx.fillText('x' + lives, 166, 25)
            // TIME (right; kept clear of the DOM WATCH pill)
            ctx.textAlign = 'right'
            ctx.fillText('TIME', HUD_RIGHT, 13)
            ctx.fillText(String(Math.max(0, timer)).padStart(3, '0'), HUD_RIGHT, 25)
        }

        const centerText = (lines, y0 = VIEW_H / 2 - (lines.length - 1) * 8) => {
            ctx.textAlign = 'center'
            let y = y0
            for (const ln of lines) {
                ctx.fillStyle = ln.color || C.white
                ctx.font = ln.font || 'bold 10px monospace'
                ctx.fillText(ln.t, VIEW_W / 2, y)
                y += ln.gap || 16
            }
        }

        // Mirror the engine's menu/attract screen into React so DOM buttons can render.
        const syncUi = () => {
            const s = state === 'attract' ? 'attract' : state === 'menu' ? 'menu' : state === 'gameover' || state === 'win' ? 'end' : 'none'
            setUi(prev => (prev.screen === s && prev.sel === menuSel) ? prev : { screen: s, sel: menuSel })
        }
        apiRef.current = {
            openMenu: () => { state = 'menu'; menuSel = 0; audioController.init(); syncUi() },
            choose: (i) => { chooseOption(i); syncUi() },
            back: () => { state = 'attract'; syncUi() },
        }

        const draw = () => {
            syncUi()
            const scale = Math.min(viewWidth / VIEW_W, viewHeight / VIEW_H)
            const ox = Math.floor((viewWidth - VIEW_W * scale) / 2)
            const oy = Math.floor((viewHeight - VIEW_H * scale) / 2)

            // Level intro card (authentic black "WORLD x-x" transition)
            if (state === 'intro') {
                ctx.fillStyle = C.black; ctx.fillRect(0, 0, viewWidth, viewHeight)
                ctx.save(); ctx.translate(ox, oy); ctx.scale(scale, scale)
                ctx.beginPath(); ctx.rect(0, 0, VIEW_W, VIEW_H); ctx.clip()
                ctx.textAlign = 'center'
                ctx.fillStyle = C.white; ctx.font = 'bold 16px monospace'
                ctx.fillText('WORLD ' + level.id, VIEW_W * 0.40, VIEW_H / 2 + 6)
                const hx = VIEW_W * 0.60, hy = VIEW_H / 2 - 9
                ctx.fillStyle = C.marioRed; ctx.fillRect(hx, hy, 16, 4); ctx.fillRect(hx + 2, hy + 3, 12, 2)
                ctx.fillStyle = C.marioSkin; ctx.fillRect(hx + 2, hy + 5, 12, 9)
                ctx.fillStyle = C.black; ctx.fillRect(hx + 10, hy + 7, 2, 2)
                ctx.fillStyle = C.white; ctx.textAlign = 'left'; ctx.font = 'bold 15px monospace'
                ctx.fillText('x ' + lives, hx + 22, hy + 11)
                ctx.restore()
                return
            }

            // sky
            ctx.fillStyle = bgUnder() ? C.skyUnder : C.sky
            ctx.fillRect(0, 0, viewWidth, viewHeight)

            ctx.save()
            ctx.translate(ox, oy)
            ctx.scale(scale, scale)
            ctx.beginPath(); ctx.rect(0, 0, VIEW_W, VIEW_H); ctx.clip()

            const cam = Math.floor(cameraX)

            // Sky gradient under the decor — surface only; the dark biomes
            // keep their flat sky (bgUnder), so no biome loses its identity.
            if (!bgUnder()) ctx.drawImage(skyGradientCanvas(), 0, 0)

            // parallax decor (behind tiles): hills + clouds scroll slower than the ground
            // Cloud rows: the 31-row HUD strip eats the high rows during play, so
            // the cloud band drops below it while the scoreboard is up; on
            // attract/menu (no HUD) the clouds keep their high sky rows.
            const hudUp = state === 'play' || state === 'levelclear' || state === 'dying' || state === 'flag' || state === 'warp'
            if (level.decor) {
                if (level.decor.hills) level.decor.hills.forEach(([c, big]) => { const sx = c * TILE - cam * 0.6; if (sx > -96 && sx < VIEW_W) drawHill(sx, big) })
                if (level.decor.clouds) level.decor.clouds.forEach((c, i) => { const sx = c * TILE - cam * 0.4; const cy = (hudUp ? 40 : 16) + (i % 3) * 12; if (sx > -48 && sx < VIEW_W) drawCloud(sx, cy, i % 3) })
                for (const c of level.decor.bushes || []) { const sx = c * TILE - cam; if (sx > -40 && sx < VIEW_W) drawBush(sx, 12 * TILE) }
                if (level.decor.torches) for (const c of level.decor.torches) { const sx = c * TILE - cam; if (sx > -20 && sx < VIEW_W) drawTorch(sx, 3 * TILE) }
            }
            // #9943: the axe — the one kill, standing on solid ground just past
            // the bridge's far end. Taken once per room; the bridge hangs again
            // on any reload (loadRoom clears axeTaken).
            if (level.axeCol && !axeTaken) {
                const sx = level.axeCol * TILE + 8 - cam
                if (sx > -20 && sx < VIEW_W + 20) {
                    const ay = 11 * TILE
                    ctx.fillStyle = '#8a5a2c'; ctx.fillRect(sx - 1, ay + 6, 3, 26)      // handle, planted on the floor
                    ctx.fillStyle = '#5a3a18'; ctx.fillRect(sx - 1, ay + 6, 1, 26)     // handle shade
                    ctx.fillStyle = '#d8d8e0'; ctx.fillRect(sx + 1, ay, 8, 9)           // blade
                    ctx.fillStyle = '#f8f8ff'; ctx.fillRect(sx + 1, ay, 8, 2)           // honed edge light
                    ctx.fillStyle = '#909098'; ctx.fillRect(sx + 1, ay + 7, 8, 2)       // blade under-shade
                    const gl = Math.floor(tick / 10) % 2                                 // a slow glint so it reads as "take me"
                    ctx.fillStyle = '#ffffff'; ctx.fillRect(sx + (gl ? 6 : 2), ay + 2 + (gl ? 3 : 0), 2, 2)
                }
            }
            if (level.flagCol) {
                let flagY = 4 * TILE
                if (state === 'flag') {
                    const baseY = (13 * TILE) - mario.h
                    const p = flagPhase === 'slide' ? Math.max(0, Math.min(1, (mario.y - 4 * TILE) / (baseY - 4 * TILE))) : 1
                    flagY = 4 * TILE + p * ((12 * TILE) - 4 * TILE)
                }
                const sx = level.flagCol * TILE - cam
                if (sx > -20 && sx < VIEW_W + 40) { ctx.save(); ctx.translate(-cam, 0); drawFlag(flagY); ctx.restore() }
            }
            // Lava: drawn into the gap the pits already leave, so there is no second
            // collision path to fall out of sync with the tilemap. The kill is the same
            // fall-death the pits use; the lava is what makes the edge legible.
            for (const [c1, c2] of level.lava || []) {
                const x0 = c1 * TILE - cam, w = (c2 - c1 + 1) * TILE
                if (x0 > VIEW_W || x0 + w < 0) continue
                ctx.fillStyle = '#8a1800'; ctx.fillRect(x0, 13 * TILE, w, 2 * TILE)
                ctx.fillStyle = '#ff5000'
                for (let c = c1; c <= c2; c++) {
                    const sx = c * TILE - cam
                    const wob = Math.sin(timer * 0.06 + c * 0.9) * 2
                    ctx.fillRect(sx, 13 * TILE + 2 + wob, TILE, 4)
                    ctx.fillStyle = '#ffb000'
                    ctx.fillRect(sx + 2, 13 * TILE + 3 + wob, TILE - 4, 2)
                    ctx.fillStyle = '#ff5000'
                }
            }

            // Firebars. Same ball positions as the hit test: pivot, then i*14 along the arm.
            for (const b of bars) {
                const sx = b.x - cam, sy = b.y
                if (sx < -90 || sx > VIEW_W + 90) continue
                ctx.fillStyle = '#8a8a8a'; ctx.fillRect(sx - 6, sy - 6, 12, 12)
                ctx.fillStyle = '#5a5a5a'; ctx.fillRect(sx - 6, sy + 2, 12, 4)
                for (let i = 1; i <= b.len; i++) {
                    const bx = sx + Math.cos(b.ang) * i * 14
                    const by = sy + Math.sin(b.ang) * i * 14
                    const flick = (timer + i * 3) % 8 < 4
                    ctx.fillStyle = '#ff2000'; ctx.fillRect(bx - 6, by - 6, 12, 12)
                    ctx.fillStyle = flick ? '#ffb000' : '#ff8000'
                    ctx.fillRect(bx - 4, by - 4, 8, 8)
                    ctx.fillStyle = '#fff0a0'; ctx.fillRect(bx - 2, by - 2, 4, 4)
                }
            }

            // Podoo (#12605): the jumping lava flame — the cabinet's fire palette
            // (the same reds/oranges/cream as the firebar balls and the lava), a
            // two-frame flicker on the frame counter, the original's two dark
            // eyes, and a wick of flame trailing under the body. Sunk flames are
            // hidden: the pool's own fire covers the surface.
            for (const p of podoo) {
                const sx = p.x - cam
                if (sx < -24 || sx > VIEW_W + 24) continue
                if (p.y >= 13 * TILE + 4) continue
                const sy = p.y
                const f = Math.floor(p.anim) % 2
                const wob = f ? 1 : -1
                ctx.fillStyle = '#ff2000'; ctx.fillRect(sx - 5, sy - 12, 10, 12)
                ctx.fillStyle = f ? '#ff8000' : '#ffb000'; ctx.fillRect(sx - 4, sy - 11 + wob, 8, 9)
                ctx.fillStyle = '#fff0a0'; ctx.fillRect(sx - 2, sy - 8, 4, 5)
                ctx.fillStyle = '#ff5000'; ctx.fillRect(sx - 3 + wob, sy, 6, 4)
                ctx.fillStyle = '#400000'; ctx.fillRect(sx - 3, sy - 10, 2, 3); ctx.fillRect(sx + 1, sy - 10, 2, 3)
            }

            if (level.castleCol) { const sx = level.castleCol * TILE - cam; if (sx > -80 && sx < VIEW_W + 40) { ctx.save(); ctx.translate(-cam, 0); drawCastle(); ctx.restore() } }

            // warp pipe hint (bobbing down-arrow above the gold pipe)
            if (level.warpCol && (state === 'play' || state === 'intro')) {
                const sx = level.warpCol * TILE + TILE - cam
                if (sx > -20 && sx < VIEW_W + 40) {
                    const ay = 9 * TILE - 15 + Math.sin(tick * 0.12) * 3
                    ctx.fillStyle = '#ffe888'
                    ctx.beginPath(); ctx.moveTo(sx - 5, ay); ctx.lineTo(sx + 5, ay); ctx.lineTo(sx, ay + 8); ctx.closePath(); ctx.fill()
                }
            }
            // vault pipe hint (#10133): the same gold arrow, over the 2-tile pipe
            if (level.vaultCol && (state === 'play' || state === 'intro')) {
                const sx = level.vaultCol * TILE + TILE - cam
                if (sx > -20 && sx < VIEW_W + 40) {
                    const ay = 11 * TILE - 15 + Math.sin(tick * 0.12) * 3
                    ctx.fillStyle = '#ffe888'
                    ctx.beginPath(); ctx.moveTo(sx - 5, ay); ctx.lineTo(sx + 5, ay); ctx.lineTo(sx, ay + 8); ctx.closePath(); ctx.fill()
                }
            }
            // underground pipe hint (bobbing down-arrow above the purple pipe)
            if (level.downCol && (state === 'play' || state === 'intro')) {
                const sx = level.downCol * TILE + TILE - cam
                if (sx > -20 && sx < VIEW_W + 40) {
                    const ay = 10 * TILE - 15 + Math.sin(tick * 0.12) * 3
                    ctx.fillStyle = '#c9b3ff'
                    ctx.beginPath(); ctx.moveTo(sx - 5, ay); ctx.lineTo(sx + 5, ay); ctx.lineTo(sx, ay + 8); ctx.closePath(); ctx.fill()
                }
            }

            // tiles
            const c0 = Math.floor(cam / TILE)
            const c1 = Math.min(level.cols - 1, c0 + Math.ceil(VIEW_W / TILE) + 1)
            for (let c = c0; c <= c1; c++) {
                for (let r = 0; r < ROWS; r++) {
                    const t = level.grid[r][c]
                    if (t === EMPTY) continue
                    if (t === BRIDGE && bridgeDown) continue // #9943: the span has fallen — the planks are in the lava
                    drawTile(t, c * TILE - cam, r * TILE, c, r)
                }
            }

            // Lifts (#9943): the 1-3 ferries draw with the chain's own tile
            // language — a BRICK course on the shared painter — so the deck reads
            // as part of the athletic chain; the patrol motion is the tell. Drawn
            // after the grid (they float over pits) and before the coins (a riding
            // coin draws on top of its deck).
            for (const L of lifts) {
                const sx = L.x - cam
                if (sx < -L.w - TILE || sx > VIEW_W + TILE) continue
                const cols = Math.round(L.w / TILE)
                for (let i = 0; i < cols; i++) drawTile(BRICK, sx + i * TILE, L.r * TILE, 0, L.r)
            }

            // entities
            for (const co of coinsArr) if (!co.taken) drawCoin({ x: co.x - cam, y: co.y, anim: co.anim })
            for (const s of shrooms) { if (s.kind === 'flower') drawFlower({ x: s.x - cam, y: s.y }); else if (s.kind === 'star') drawStar({ x: s.x - cam, y: s.y }); else drawShroom({ x: s.x - cam, y: s.y }) }
            for (const f of fireballs) drawFireball({ x: f.x - cam, y: f.y, anim: f.anim })
            for (const f of bowserFires) drawBowserFire({ x: f.x - cam, y: f.y, anim: f.anim })
            for (const h of hammers) drawHammer({ x: h.x - cam, y: h.y, vx: h.vx, anim: h.anim })
            for (const e of enemies) {
                const sx = e.x - cam
                if (sx < -20 || sx > VIEW_W + 20) continue
                if (e.type === 'plant') {
                    if (e.out <= 0 && !e.flip) continue
                    if (e.flip) { ctx.save(); ctx.scale(1, -1); drawPlant(sx, { ...e, y: -(e.y + PLANT_H) }, false); ctx.restore() }
                    else drawPlant(sx, e, true)
                    continue
                }
                if (e.flip) { ctx.save(); ctx.translate(0, 0); ctx.scale(1, -1); drawKoopaOrGoomba(e, sx, -(e.y + e.h)); ctx.restore() }
                else if (e.type === 'goomba') drawGoomba({ ...e, x: sx })
                else if (e.type === 'buzzy') drawBuzzy({ ...e, x: sx })
                else if (e.type === 'spiny') drawSpiny({ ...e, x: sx })
                else if (e.type === 'hammerbro') drawHammerBro({ ...e, x: sx })
                else if (e.type === 'bill') drawBill({ ...e, x: sx })
                else if (e.type === 'lakitu') drawLakitu({ ...e, x: sx })
                else if (e.type === 'bowser') drawBowser({ ...e, x: sx })
                else drawKoopa({ ...e, x: sx })
            }
            for (const p of particles) {
                const cx = px(p.x - cam), cy = px(p.y)
                if (p.spark) {
                    const s = p.life > 16 ? 4 : p.life > 8 ? 3 : 2
                    ctx.globalAlpha = Math.min(1, p.life / 9)
                    ctx.fillStyle = p.color
                    ctx.fillRect(cx - s / 2, cy - s / 2, s, s)
                    ctx.fillRect(cx - 0.5, cy - s, 1, s * 2)
                    ctx.fillRect(cx - s, cy - 0.5, s * 2, 1)
                    ctx.globalAlpha = 1
                } else {
                    ctx.fillStyle = p.color; ctx.fillRect(cx, cy, 4, 4)
                }
            }

            if (state !== 'gameover') drawMarioAt(mario, cam)

            // popups
            ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'
            for (const p of popups) { ctx.fillStyle = C.white; ctx.fillText(p.text, px(p.x - cam), px(p.y)) }

            // HUD (evolve mode swaps the score bar for its own status bar)
            const showHud = state === 'play' || state === 'levelclear' || state === 'dying' || state === 'flag' || state === 'warp'
            if (showHud && mode !== 'evolve') drawHUD()

            // evolution HUD
            if (mode === 'evolve') {
                ctx.fillStyle = 'rgba(0,0,0,0.68)'; ctx.fillRect(0, 0, VIEW_W, 15)
                ctx.textAlign = 'left'; ctx.fillStyle = C.coin; ctx.font = 'bold 7px monospace'
                ctx.fillText('GEN ' + gen, 4, 10)
                ctx.fillText('BEST ' + Math.round(bestEverFit), 36, 10)
                const tx = 92, tw = 108, cols = level.cols || 1
                ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(tx, 6, tw, 5)
                ctx.fillStyle = C.coin; ctx.fillRect(tx, 6, Math.min(tw, tw * maxCol / cols), 5)
                const bx = tx + Math.min(tw, tw * bestCol / cols)
                ctx.fillStyle = '#ff5a5a'; ctx.fillRect(bx - 1, 3, 2, 11)
                ctx.textAlign = 'right'; ctx.fillStyle = evoShowcase ? '#7ff07f' : 'rgba(255,255,255,0.7)'
                ctx.fillText(evoShowcase ? '▶ SHOWCASE' : '»»' + (epIndex + 1) + '/' + POP, VIEW_W - 4, 10)
                if (evoBanner > 0) {
                    evoBanner--
                    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, VIEW_H / 2 - 14, VIEW_W, 28)
                    ctx.textAlign = 'center'; ctx.fillStyle = evoShowcase ? '#7ff07f' : C.coin; ctx.font = 'bold 15px monospace'
                    ctx.fillText(evoShowcase ? '★ NEW RECORD' : 'GENERATION ' + gen, VIEW_W / 2, VIEW_H / 2 + 5)
                }
            }

            // overlays
            if (state === 'attract') {
                ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H)
                // #7286 polish gap 3: the type block gets its own plate — a
                // soft-edged dim band behind the three lines (the edges fade, so
                // no hard seam) so the backdrop's brick/? row never reads as a
                // second message behind the first (ART.md bar 6).
                const plate = ctx.createLinearGradient(0, 38, 0, 130)
                plate.addColorStop(0, 'rgba(0,0,0,0)')
                plate.addColorStop(0.25, 'rgba(0,0,0,0.7)')
                plate.addColorStop(0.75, 'rgba(0,0,0,0.7)')
                plate.addColorStop(1, 'rgba(0,0,0,0)')
                ctx.fillStyle = plate; ctx.fillRect(0, 38, VIEW_W, 92)
                // one message at a time: title / sub-line / blinking press-any-key.
                // The OPTIONS affordance lives in the DOM OPTIONS button (top-right) + shared PAUSE chrome, never in this block.
                // y0 anchors the block in the upper third so the DOM WATCH cluster (bottom) never stacks on it.
                centerText([
                    { t: 'SUPER MARIO BROS', color: C.marioRed, font: 'bold 20px monospace', gap: 26 },
                    { t: 'WORLD 1-1 & 1-2', color: C.white, font: 'bold 10px monospace', gap: 22 },
                    { t: 'PRESS ANY KEY TO START', color: (tick % 60 < 36) ? C.coin : C.white, font: 'bold 9px monospace' },
                ], 70)
            } else if (state === 'menu') {
                // backdrop + title only; the interactive rows are DOM buttons (touch-friendly)
                ctx.fillStyle = 'rgba(0,0,0,0.82)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H)
                ctx.textAlign = 'center'
                ctx.fillStyle = C.coin; ctx.font = 'bold 16px monospace'
                ctx.fillText('OPTIONS', VIEW_W / 2, 34)
                ctx.fillStyle = C.white; ctx.font = 'bold 8px monospace'
                ctx.fillText('SUPER MARIO BROS', VIEW_W / 2, 47)
            } else if (state === 'gameover') {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H)
                centerText([
                    { t: 'GAME OVER', color: C.marioRed, font: 'bold 18px monospace', gap: 24 },
                    { t: 'SCORE ' + String(score).padStart(6, '0'), color: C.white, font: 'bold 10px monospace', gap: 22 },
                    { t: 'PRESS ANY KEY', color: (tick % 60 < 36) ? C.coin : C.white, font: 'bold 9px monospace' },
                ])
            } else if (state === 'win') {
                ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H)
                centerText([
                    { t: 'THANK YOU MARIO!', color: C.coin, font: 'bold 16px monospace', gap: 22 },
                    { t: 'WORLDS 1-1 & 1-2 CLEARED', color: C.white, font: 'bold 10px monospace', gap: 22 },
                    { t: 'SCORE ' + String(score).padStart(6, '0'), color: C.white, font: 'bold 10px monospace', gap: 22 },
                    { t: 'PRESS ANY KEY', color: (tick % 60 < 36) ? C.coin : C.white, font: 'bold 9px monospace' },
                ])
            } else if (state === 'levelclear') {
                centerText([
                    { t: 'WORLD ' + level.id + ' CLEAR!', color: C.coin, font: 'bold 14px monospace' },
                ])
            } else if (state === 'dying') {
                centerText([{ t: 'OUCH!', color: C.marioRed, font: 'bold 14px monospace' }])
            }

            ctx.restore()
        }

        const drawMarioAt = (m, cam) => {
            const saved = m.x
            m.x = m.x - cam
            drawMario()
            m.x = saved
        }
        const drawKoopaOrGoomba = (e, sx, sy) => {
            // flip path (star-kill / shell-wipe deaths spin upward): four-way
            // dispatch so a flipped buzzy shows the buzzy sprite, not a koopa.
            if (e.type === 'goomba') drawGoomba({ ...e, x: sx, y: sy })
            else if (e.type === 'buzzy') drawBuzzy({ ...e, x: sx, y: sy })
            else if (e.type === 'spiny') drawSpiny({ ...e, x: sx, y: sy })
            else if (e.type === 'hammerbro') drawHammerBro({ ...e, x: sx, y: sy })
            else if (e.type === 'bill') drawBill({ ...e, x: sx, y: sy })
            else if (e.type === 'lakitu') drawLakitu({ ...e, x: sx, y: sy })
            else drawKoopa({ ...e, x: sx, y: sy })
        }

        // ---- loop ----
        let lastTime = 0, accumulator = 0
        const FIXED_DT = 1000 / 60
        const loop = (ts) => {
            if (!lastTime) lastTime = ts
            const frame = Math.min(ts - lastTime, 100)
            lastTime = ts
            if (!pausedRef.current) {
                if (mode === 'evolve') {
                    const over = () => state === 'dying' || state === 'win' || state === 'gameover' || epSteps > EP_CAP
                    if (over()) {
                        endEpisode()
                    } else {
                        // fast montage is silent; record showcases play at normal speed with sound
                        const wantMute = !evoShowcase
                        if (wantMute && !audioController.muted) { audioController.setMuted(true); evoMuted = true }
                        else if (!wantMute && evoMuted) { audioController.setMuted(false); evoMuted = false }
                        const steps = evoShowcase ? 1 : TURBO
                        for (let s = 0; s < steps; s++) { evolveDrive(); update(); if (over()) break }
                    }
                } else {
                    if (evoMuted) { audioController.setMuted(false); evoMuted = false }
                    accumulator += frame
                    while (accumulator >= FIXED_DT) { update(); accumulator -= FIXED_DT }
                }
                draw()
            }
            animationFrameId = requestAnimationFrame(loop)
        }

        // init
        mario = spawnMario('small')
        loadLevel(0)
        state = 'attract'
        if (new URLSearchParams(window.location.search).get('menu') === '1') { state = 'menu'; menuSel = 0 }
        animationFrameId = requestAnimationFrame(loop)

        // DEV-only visual-test hook (never present in production builds)
        if (import.meta.env.DEV) {
            window.__marioTest = {
                getState: () => ({ state, power: mario && mario.power, score, coins, timer, lives, level: level.id, col: Math.round((mario ? mario.x : 0) / TILE), x: mario ? Math.round(mario.x) : 0, y: mario ? Math.round(mario.y) : 0, h: mario ? mario.h : 0, w: mario ? mario.w : 0, big: mario ? !!mario.big : false, star: mario ? mario.star : 0, onGround: mario ? mario.onGround : false, mode, menuSel, chain: stompChain }),
                // #4646: scoreboard gutter, world size + the canvas box, so the
                // chrome-clear law can project HUD columns to screen px.
                hudGeom: () => ({ hudLeft: HUD_LEFT, hudRight: HUD_RIGHT, viewW: VIEW_W, viewH: VIEW_H }),
                start: () => { if (state === 'attract' || state === 'gameover' || state === 'win') resetGame() },
                openMenu: () => { state = 'menu'; menuSel = 0 },
                choose: (i) => chooseOption(i),
                autoplay: () => startAutopilot(),
                trace: () => apTrace,
                traceReset: () => { apTrace.length = 0 },
                // WATCH (#1637 b31): the seat truth + the shared handoff log.
                watching: () => watchingRef.current,
                watchSfx: watchSfxLog,
                // #2139: the live key-holds, so the nightly flagpole-release gate can
                // prove handback is CLEAN — a held run button must never leak into 1-3.
                held: () => ({ left: keys.left, right: keys.right, run: keys.run, down: keys.down, jump: keys.jump }),
                // #12582: the autopilot's pit-lip state machine (deck wait / retreat /
                // jump hold), so a probe can see WHY a verdict fired, not just what.
                apState: () => ({ wait: apWait, back: apBack, hold: apHold, waitX: apWaitX }),
                evolve: () => startEvolve(),
                evoTrain: (g) => evoTrain(g || 5),
                evoBest: () => bestEverWeights ? Array.from(bestEverWeights) : null,
                evoProbe: (w, detail) => {
                    const savePop = pop, saveGenome = genome
                    const g = w ? Float64Array.from(w) : randWeights()
                    pop = [g]; genome = g
                    maxCol = 0; epSteps = 0; evoBonus = 0; evoJumpHold = 0; evoH = new Float64Array(NH)
                    resetGame(); state = 'play'
                    let jumps = 0; const trace = []
                    const stride = detail ? 4 : 12
                    while (epSteps < 1500 && state === 'play') {
                        evolveDrive(); if (mario.jumpPressed && mario.onGround) jumps++; update()
                        if (epSteps > 120 && epSteps % stride === 0) {
                            const plant = enemies.find(e => e.alive && e.type === 'plant' && !e.flip && e.x > mario.x - 16 && e.x < mario.x + 160)
                            const foe = enemies.find(e => e.alive && e.type !== 'plant' && !e.flip && e.x > mario.x - 16 && e.x < mario.x + 120)
                            if (detail) trace.push([Math.round(mario.x / TILE), Math.round(mario.y), Math.round(mario.vy), mario.onGround ? 1 : 0, mario.power === 'fire' ? 2 : mario.power === 'big' ? 1 : 0, plant ? +plant.out.toFixed(2) : -1, plant ? plant.type : 0, foe ? Math.round(foe.x / TILE) : -1])
                            else trace.push([Math.round(mario.x / TILE), Math.round(mario.y), Math.round(mario.vy), mario.onGround ? 1 : 0])
                        }
                    }
                    const r = { maxCol, epSteps, state, jumps, trace: trace.slice(detail ? -60 : -24) }
                    pop = savePop; genome = saveGenome
                    return r
                },
                evoReset: () => resetEvolve(),
                evoState: () => ({ mode, gen, bestFit: Math.round(bestEverFit), bestCol, col: maxCol, epIndex, showcase: evoShowcase, pop: pop.length, NI, NH, NO, WLEN }),
                // teleport(col[, standRow]) - col only keeps the current height (drops
                // onto whatever is below). Pass standRow = the solid row to stand ON to
                // place Mario precisely, e.g. on top of a 4-tile pipe at row 9.
                teleport: (col, standRow) => {
                    if (!mario) return
                    mario.x = col * TILE
                    if (standRow !== undefined) { mario.y = standRow * TILE - mario.h; mario.vy = 0 }
                    cameraX = Math.max(0, Math.min(mario.x - VIEW_W * 0.42, level.cols * TILE - VIEW_W))
                },
                // #9741 motion-set polish: force the two airborne poses so the fall
                // flutter-kick and the death tumble are photographable (DEV only).
                // airborne(dy) lifts Mario and lets gravity carry him down (fall pose);
                // die() runs the real death so the tumble + blink guard are exercised.
                airborne: (dy) => {
                    if (!mario) return
                    mario.onGround = false; mario.vy = 0; mario.y -= (dy || 100)
                },
                die: () => { if (state === 'play') die() },
                setPower: (p) => {
                    if (!mario) return
                    if (p === 'small') { if (mario.power !== 'small') mario.y += 12; mario.power = 'small'; mario.big = false; mario.h = 16 }
                    else if (p === 'big') { if (mario.power === 'small') mario.y -= 12; mario.power = 'big'; mario.big = true; mario.h = 28 }
                    else if (p === 'fire') { if (mario.power === 'small') mario.y -= 12; mario.power = 'fire'; mario.big = true; mario.h = 28 }
                },
                setCoins: (n) => { coins = n },
                // #9893: seat the clock so checks can reach the hurry-up band
                // without waiting four hundred ticks for it.
                setTimer: (n) => { timer = n; hurried = false },
                // #9927: grant or reset the star's clock without the payout, so
                // checks can test the charge, its kills and its expiry directly.
                setStar: (n) => { if (mario) mario.star = n },
                throwFire: () => { firePressed = true },
                powerUp: () => { fireUp() },
                startFlag: () => { if (state === 'intro') { state = 'play' } startFlag() },
                clearLevel: () => { if (state === 'intro') state = 'play'; levelClear() },
                // Skip the 110-frame level intro: checks that load a level want to measure
                // the level, not wait out a cosmetic freeze.
                gotoLevel: (i) => { if (LEVELS[i]) { loadLevel(i, true); state = 'play' } },
                enterBonus: () => { if (state === 'intro') state = 'play'; enterBonus() },
                enterUnder: () => { if (state === 'intro') state = 'play'; enterUnder() },
                enterVault: () => { if (state === 'intro') state = 'play'; enterVault() },
                warpUp: () => { warpUp() },
                isDetour: () => !!(level && (level.bonus || level.detour)),
                // #12605: the podoo roster + a forced launch, so a check can
                // prove the jump arc, the rest cadence and the contact law
                // without waiting on a staggered pool phase.
                podoos: () => podoo.map(p => ({ x: Math.round(p.x), y: Math.round(p.y), up: p.up, wait: p.wait })),
                podooLaunch: (i) => { const p = podoo[i]; if (p) { p.up = true; p.vy = -4.7; p.y = 13 * TILE } },
                plants: () => enemies.filter(e => e.type === 'plant').map(e => ({
                    col: Math.round(e.x / TILE), pipeCol: e.pipeCol, x: Math.round(e.x), w: e.w,
                    pipeTop: e.pipeTop, out: +e.out.toFixed(3),
                    h: e.h, y: Math.round(e.y), alive: e.alive, flip: !!e.flip, squash: e.squash,
                })),
                // power-ups currently on the field, so a check can prove the fire flower
                // at col 16 actually got bumped and collected
                powerups: () => shrooms.map(s => ({
                    kind: s.kind, col: +(s.x / TILE).toFixed(1), y: Math.round(s.y),
                    taken: !!s.taken, emerging: s.emerging,
                })),
                enemies: () => enemies.filter(e => e.type !== 'plant').map(e => ({
                    type: e.type, col: +(e.x / TILE).toFixed(1), y: Math.round(e.y),
                    shell: !!e.shell, still: !!e.still, flip: !!e.flip, squash: e.squash,
                    // #10008: the dropped-spiny fields, so a check can prove the
                    // drop falls and converts to a walker on its landing frame.
                    falling: !!e.falling, vx: +(e.vx || 0).toFixed(2),
                    active: e.x <= cameraX + VIEW_W + 16,
                })),
                // #10001: the live hammers, so a check can prove the bro throws,
                // the arc falls and the projectile dies on its laws.
                hammers: () => hammers.map(h => ({
                    col: +(h.x / TILE).toFixed(1), y: Math.round(h.y),
                    vx: +h.vx.toFixed(2), vy: +h.vy.toFixed(2),
                })),
                // #9943: Mario's live fireballs, so bowsercheck can prove the
                // flame is CONSUMED on Bowser (dead here) rather than passing
                // through or damaging him.
                fireballs: () => fireballs.map(f => ({ col: +(f.x / TILE).toFixed(1), y: Math.round(f.y), dead: !!f.dead })),
                // Tilemap probe for the geometry audit (scripts/levelcheck.mjs). A level
                // built by hand-placing platform gaps can contain a jump that is simply
                // impossible, and that is invisible in a screenshot taken at x=0.
                cell: (c, r) => (r >= 0 && r < ROWS && c >= 0 && c < level.cols ? level.grid[r][c] : -1),
                bars: () => bars.map(b => ({ c: b.c, r: b.r, len: b.len, ang: +b.ang.toFixed(3), spd: b.spd })),
                // #9943: the 1-3 lift ferries, so a check can prove the deck patrols
                // its corridor, carries Mario (dx) and that its coin rides with it.
                lifts: () => lifts.map(L => ({
                    col: +(L.x / TILE).toFixed(2), r: L.r, w: L.w / TILE,
                    c1: L.c1, c2: L.c2, dir: L.dir, dx: +L.dx.toFixed(3),
                })),
                liftCoins: () => coinsArr.filter(co => co.lift).map(co => ({
                    col: +(co.x / TILE).toFixed(2), y: co.y, taken: !!co.taken,
                })),
                levelInfo: () => ({ id: level.id, bg: level.bg, cols: level.cols, flagCol: level.flagCol, castleCol: level.castleCol, lava: level.lava || [], firebars: (level.firebars || []).length, axeCol: level.axeCol || 0, bridge: level.bridge || null, vaultCol: level.vaultCol || 0 }),
                // #9943: Bowser and his breath, so scripts/bowsercheck.mjs can
                // prove the immunity laws (fire consumed, star passes, stomp
                // hurts) and the axe-only kill (bridge falls, he goes with it).
                boss: () => {
                    const b = enemies.find(e => e.type === 'bowser')
                    return b ? {
                        col: +(b.x / TILE).toFixed(2), y: Math.round(b.y), w: b.w, h: b.h,
                        vx: +b.vx.toFixed(2), alive: b.alive, dying: !!b.dying,
                        minX: +(b.minX / TILE).toFixed(2), maxX: +(b.maxX / TILE).toFixed(2),
                        fires: bowserFires.map(f => ({ col: +(f.x / TILE).toFixed(2), y: Math.round(f.y), vx: +f.vx.toFixed(2) })),
                        bridgeDown, axeTaken,
                    } : { fires: bowserFires.map(f => ({ col: +(f.x / TILE).toFixed(2), y: Math.round(f.y), vx: +f.vx.toFixed(2) })), bridgeDown, axeTaken }
                },
                musicState: () => audioController._musicState(),
                musicPeak: () => audioController._peak(),
            }
        }

        // QA contract (#377)
        exposeGame({
            id: 'supermario',
            buttons: ['left', 'right', 'up', 'down', 'a', 'b'],
            reset: () => { mode = 'play'; resetGame() },
            tick: (pad) => {
                if (state === 'attract' || state === 'gameover' || state === 'win') { resetGame(); return }
                keys.left = !!pad.left
                keys.right = !!pad.right
                keys.jump = !!pad.a
                keys.run = !!pad.up
                keys.down = !!pad.down
                firePressed = !!pad.b
                if (keys.jump && mario && mario.onGround) mario.jumpPressed = true
                update()
            },
            state: () => ({
                tick,
                score,
                done: state === 'gameover' || state === 'win',
                seed: seed ?? 0,
                lives,
                coins,
                level: level ? level.id : 'unknown',
                col: mario ? Math.round(mario.x / TILE) : 0,
                power: mario ? mario.power : 'small',
            }),
            canvas: () => canvas,
        })

        // production report carries the seed (#1473)
        exposeFeedbackState(() => ({
            tick,
            score,
            done: state === 'gameover' || state === 'win',
            seed: seed ?? 0,
            lives,
            coins,
            level: level ? level.id : 'unknown',
        }))

        return () => {
            apiRef.current = null
            audioController.stopMusic()
            window.removeEventListener('resize', resize)
            window.removeEventListener('keydown', handleKeyDown)
            window.removeEventListener('keyup', handleKeyUp)
            canvas.removeEventListener('pointerdown', handleCanvasTap)
            cancelAnimationFrame(animationFrameId)
            clearTimeout(noGuideTimer.current)
            unexposeGame()
            unexposeFeedbackState()
        }
    }, [])

    return (
        <div className="fixed inset-0 bg-black flex items-center justify-center p-4">
            <div ref={containerRef} className="relative w-full max-w-[760px] aspect-[16/15] border-2 border-neutral-800 rounded-lg overflow-hidden shadow-2xl shadow-neutral-900 bg-[#5c94fc]">
                <canvas ref={canvasRef} className="block w-full h-full" />

                {ui.screen === 'attract' && (
                    <button onClick={() => apiRef.current?.openMenu()}
                        className="absolute top-2 right-2 z-30 px-3 py-1.5 rounded-md bg-black/70 border border-yellow-400 text-yellow-300 font-mono font-bold text-xs tracking-wider active:scale-95 transition">
                        OPTIONS ▸
                    </button>
                )}

                {ui.screen === 'attract' && (
                    <div className="absolute inset-x-0 z-[70] flex flex-col items-center gap-3" style={{ bottom: '24%' }}>
                        <span className="inline-block font-mono text-[11px] font-bold tracking-widest text-emerald-300" style={HINT_PLATE}>{WATCH_ATTRACT_HINT}</span>
                        <AttractWatchButton />
                    </div>
                )}

                {ui.screen === 'none' && watching && <WatchToast className="absolute z-50" />}

                {ui.screen === 'none' && !paused && (
                    <div className="absolute pointer-events-auto z-50" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                        <WatchButton on={watching} />
                    </div>
                )}

                {ui.screen === 'none' && noGuide && !watching && (
                    <div className="absolute left-1/2 -translate-x-1/2 z-50 bg-amber-400/90 border border-amber-100 text-amber-950 font-mono text-[11px] font-bold tracking-widest px-3 py-1 rounded-full shadow-lg pointer-events-none whitespace-nowrap" style={{ top: 'calc(8rem + var(--sat, 0px))' }}>
                        {`${NO_GUIDE.toUpperCase()} HERE — PRESS Y IN 1-1`}
                    </div>
                )}

                {ui.screen === 'menu' && (
                    <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 px-5 pt-16 pb-8">
                        {MENU.map((m, i) => (
                            <button key={m.label} onClick={() => apiRef.current?.choose(i)}
                                className={`w-full max-w-[440px] text-left px-4 py-2 rounded-md border font-mono transition active:scale-[0.98] ${i === ui.sel ? 'bg-yellow-400/20 border-yellow-400' : 'bg-white/5 border-white/20'}`}>
                                <div className={`text-[13px] font-bold ${i === ui.sel ? 'text-yellow-300' : 'text-white'}`}>{i + 1}. {m.label}</div>
                                <div className={`text-[10px] ${i === ui.sel ? 'text-yellow-100/90' : 'text-white/55'}`}>{m.hint}</div>
                            </button>
                        ))}
                        <button onClick={() => apiRef.current?.back()}
                            className="mt-1 px-4 py-1.5 rounded-md bg-white/10 border border-white/25 text-white/80 font-mono text-xs active:scale-95">
                            ◂ BACK
                        </button>
                        <div className="mt-1 text-[9px] font-mono text-white/45">tap an option · or keys 1–4 / arrows · ESC</div>
                    </div>
                )}

                {ui.screen === 'end' && (
                    <button onClick={() => apiRef.current?.choose(0)}
                        className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 px-5 py-2 rounded-md bg-black/70 border border-yellow-400 text-yellow-300 font-mono font-bold text-sm tracking-wider active:scale-95 transition">
                        ▶ PLAY AGAIN
                    </button>
                )}

                {paused && <PauseOverlay game={GAMES.find(g => g.label === 'SUPER MARIO BROS')} onResume={handleResume} />}
            </div>
            {ui.screen === 'none' && <VirtualControls />}
        </div>
    )
}

export default SuperMarioGame
