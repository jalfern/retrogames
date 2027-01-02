import React, { useEffect, useRef, useState } from 'react'
import { audioController } from '../../utils/AudioController'
import PauseOverlay from '../../components/PauseOverlay'
import VirtualControls from '../../components/VirtualControls'
import { GAMES } from '../../config/games'
import { exposeFeedbackState, unexposeFeedbackState } from '../../utils/gameContract'
import WatchButton, { WatchToast, AttractWatchButton } from '../../components/WatchButton'
import { isWatchKey, isTakeoverKey, playWatchStart, playWatchStop, watchSfxLog, WATCH_ATTRACT_HINT } from '../../utils/watch'
import { makeGame, step, SWORD_PLACES, RECORDER_PLACE, RAFT_PLACE, BOOMERANG_PLACE, LADDER_PLACE } from './sim'
import { makePlanner } from './planner'
import { screenOf, at, TILE, COLS, ROWS } from './world'
import { trackFor } from './music' // #11245 gap 6: the bed map — which original bed each screen kind deserves

// =====================================================================
// THE LEGEND OF ZELDA (demo) — 3x3 overworld, bomb shop, Level-1 hall.
// sim.js is a pure step(state, input); this file only reads state and
// draws it. Every tile, sprite and note is generated here (no assets).
// =====================================================================

const W = 256
const PLAY_H = 176
const H = 240
const HUD = H - PLAY_H

const GRASS = '#60b050'
const GRASS_D = '#388838'
const GRASS_L = '#7cc864'
const DK_BG = '#301010'
// #8839 item 5 art pass: the masonry ramp moved from red-orange to
// brown-tan — the NES overworld wall reads as sunlit tan brick with dark
// seams, not a rust-red house wall.
const BRICK_L = '#b8905c'
const BRICK_M = '#906838'
const BRICK_V = '#705020'
const BRICK_D = '#483010'
const CAVE_D = '#0c0804'

// #8881 art pass (rung 7): the world's own legend (world.js line 9) calls '#'
// a tree, but the renderer drew it with the grey stone masonry — the field's
// decorations read as crates and the screen lost the tree-fringed meadow the
// original overworld is recognisable by. Now an NES-idiom tree: a canopy dome
// in stacked rows with a 1px outline in its own shade, a top-left highlight,
// two foliage notches, a brown trunk and a ground-contact shadow; a per-tile
// hash shifts the highlight and notches so a cluster doesn't stamp. Palette
// stays inside the file's greens and browns. Presentation only: isWall, sim
// and hitboxes untouched.
function drawTree(ctx, x, y, c, r) {
    const h = (c * 7 + r * 13) & 3
    ctx.fillStyle = GRASS_D                                            // ground shadow
    ctx.fillRect(x + 5, y + 15, 6, 1)
    ctx.fillStyle = '#783818'                                           // trunk
    ctx.fillRect(x + 6, y + 11, 4, 4)
    ctx.fillStyle = '#502008'
    ctx.fillRect(x + 9, y + 12, 1, 3)
    ctx.fillStyle = '#004010'                                           // canopy outline
    ctx.fillRect(x + 6, y, 4, 1)
    ctx.fillRect(x + 4, y + 1, 8, 1)
    ctx.fillRect(x + 2, y + 2, 12, 1)
    ctx.fillRect(x + 1, y + 3, 14, 7)
    ctx.fillRect(x + 2, y + 10, 12, 1)
    ctx.fillRect(x + 4, y + 11, 8, 1)
    ctx.fillRect(x + 6, y + 12, 4, 1)
    ctx.fillStyle = '#00a800'                                           // canopy body
    ctx.fillRect(x + 6, y + 1, 4, 1)
    ctx.fillRect(x + 4, y + 2, 8, 1)
    ctx.fillRect(x + 3, y + 3, 10, 1)
    ctx.fillRect(x + 2, y + 4, 12, 5)
    ctx.fillRect(x + 3, y + 9, 10, 1)
    ctx.fillRect(x + 4, y + 10, 8, 1)
    ctx.fillRect(x + 6, y + 11, 4, 1)
    ctx.fillStyle = '#007800'                                           // shaded underside
    ctx.fillRect(x + 3, y + 9, 10, 1)
    ctx.fillRect(x + 4, y + 10, 8, 1)
    ctx.fillRect(x + 6, y + 11, 4, 1)
    ctx.fillStyle = '#30c040'                                           // top-left highlight
    ctx.fillRect(x + 6, y + 1, 2, 1)
    ctx.fillRect(x + 5, y + 2, 2, 1)
    ctx.fillRect(x + 4, y + 3, 1, 2)
    ctx.fillRect(x + 8 + h, y + 2, 1, 1)
    ctx.fillStyle = '#004010'                                           // foliage notches
    ctx.fillRect(x + 5 + (h & 1), y + 6, 1, 1)
    ctx.fillRect(x + 10 - (h >> 1), y + 8, 1, 1)
}

// #7956 art pass: the wall reads as staggered brick courses with 1px mortar
// lines — not the old two punched dark squares per tile.
function drawBrick(ctx, x, y, c, r) {
    ctx.fillStyle = BRICK_M
    ctx.fillRect(x, y, TILE, TILE)
    if ((c * 3 + r * 5) % 5 === 0) { ctx.fillStyle = BRICK_V; ctx.fillRect(x + 8, y + 8, 7, 7) }
    ctx.fillStyle = BRICK_L
    ctx.fillRect(x, y, 7, 1)
    ctx.fillRect(x + 8, y, 8, 1)
    ctx.fillRect(x, y + 8, 3, 1)
    ctx.fillRect(x + 4, y + 8, 7, 1)
    ctx.fillRect(x + 12, y + 8, 4, 1)
    ctx.fillStyle = BRICK_D
    ctx.fillRect(x, y + 7, TILE, 1)
    ctx.fillRect(x, y + 15, TILE, 1)
    ctx.fillRect(x + 7, y, 1, 7)
    ctx.fillRect(x + 3, y + 8, 1, 7)
    ctx.fillRect(x + 11, y + 8, 1, 7)
}

// #8839 item 5 art pass: the cave mouth is a dark arch carved into the same
// masonry as the rock mass it sits in — the old grey slab with two black
// humps read as a garage door. Two adjacent C tiles share one wide arch;
// the stepped rows keep the 1px-curve idiom instead of a vector arc.
function drawCave(ctx, x, y, c, r, scr) {
    drawBrick(ctx, x, y, c, r)
    const leftC = c > 0 && scr.rows[r][c - 1] === 'C'
    const rightC = c < COLS - 1 && scr.rows[r][c + 1] === 'C'
    const wide = leftC !== rightC // one half of a two-tile arch
    const cx = wide ? (rightC ? x + TILE : x) : x + 8
    const hw = (dy) => {
        if (wide) return dy < 4 ? 0 : dy === 4 ? 5 : dy === 5 ? 7 : dy === 6 ? 9 : dy === 7 ? 10 : 11
        return dy < 5 ? 0 : dy === 5 ? 3 : dy === 6 ? 4 : 5
    }
    ctx.fillStyle = CAVE_D
    for (let dy = 0; dy < TILE; dy++) {
        const h = hw(dy)
        if (!h) continue
        const lo = Math.max(cx - h, x)
        const hi = Math.min(cx + h - 1, x + TILE - 1)
        ctx.fillRect(lo, y + dy, hi - lo + 1, 1)
    }
}

function tileColor(ch, kind, t, c, r) {
    if (ch === 'W') return `hsl(215,85%,${38 + 8 * Math.sin((t + c * 4 + r * 2) * 0.06)}%)`
    return null
}

const NES = {
    'R': ['#783818', '#502008'], x: ['#6868a0', '#383868'],
    g: ['#a8a8a8', '#707070'], D: ['#783818', '#000000'],
    S: ['#783818', '#a04040'], T: ['#887050', '#584028'],
}

function drawTile(ctx, ch, x, y, kind, t, c, r, scr, g) {
    const over = kind === 'over'
    const bg = over ? GRASS : (kind === 'shop' ? '#382008' : DK_BG)
    ctx.fillStyle = bg
    ctx.fillRect(x, y, TILE, TILE)
    // grass grain (#11104 art pass, rung 7): the #8839 regular dot lattice
    // read at play scale as a pattern stamped on a flat slab — ART.md Rule 3
    // wants grain in the ground, and the house grain direction packs it per
    // tile (art(super-mario) #10949, art(mario) #11086: stipple packs into
    // clumps). So: two seeded blade clumps (connected 1px blades with a light
    // tip — tufts, not loose pixels, so the field never reads as noise the
    // way the #7956 scatter did) plus four packed specks, all from one
    // integer hash of (c, r). Presentation only: no sim, hitbox or probe
    // change; palette stays inside the file's three greens.
    if (over) {
        // #12914 art pass (rung 7): the ground was one flat slab — every grain
        // mark sat high-contrast on a single tone, so the eye read scattered
        // noise instead of turf (ART.md Rule 3: ground has grain). Seeded 2x2
        // turf patches in two quiet tones of the same green: patches, not a
        // checker, so the field reads as mown ground and the #11104 grain sits
        // on texture. Presentation only: no sim, hitbox or probe change; the
        // tones stay inside the file's green family.
        const ph = ((c >> 1) * 73 + (r >> 1) * 151) & 3
        const tone = ph === 1 ? '#58a848' : ph === 2 ? '#68b856' : GRASS
        ctx.fillStyle = tone
        ctx.fillRect(x, y, TILE, TILE)
        // #13180: the #12914 patches toned whole tiles, so every tone step
        // landed on a tile edge and at play scale the lawn read as square
        // seams like woven cloth (ART.md Rule 3: ground has grain — the grain
        // sat ON the patches). Keep the patches, break the seam: where a
        // neighbour's patch tone differs, dither that tone along the shared
        // edge in a ragged 1-2px band, so the boundary reads as grain
        // transitioning, not a stitched line. Presentation only: no sim,
        // hitbox or probe change; tones stay inside the file's green family.
        const patchTone = (nc, nr) => {
            const nph = ((nc >> 1) * 73 + (nr >> 1) * 151) & 3
            return nph === 1 ? '#58a848' : nph === 2 ? '#68b856' : GRASS
        }
        const seam = (nc, nr, horiz) => {
            const nt = patchTone(nc, nr)
            if (nt === tone) return
            ctx.fillStyle = nt
            for (let i = 0; i < TILE; i++) {
                const s = c * 31 + r * 17 + i * 53 + (horiz ? 0 : 7)
                if ((s & 3) === 0) continue // gaps so the band never reads solid
                const d = 1 + ((s >> 2) & 1) // ragged depth, 1-2px
                if (horiz) ctx.fillRect(x + i, y, 1, d)
                else ctx.fillRect(x, y + i, d, 1)
            }
        }
        seam(c, r - 1, true)
        seam(c, r + 1, true)
        seam(c - 1, r, false)
        seam(c + 1, r, false)
        const h = (c * 131 + r * 197 + ((c * r) & 63)) & 255
        const h2 = (c * 67 + r * 211 + (((c + r) * 7) & 63)) & 255
        const clump = (bx, by, lit) => {
            ctx.fillStyle = GRASS_D
            ctx.fillRect(x + bx, y + by + 1, 1, 3)
            ctx.fillRect(x + bx + 2, y + by, 1, 3)
            ctx.fillStyle = lit ? GRASS_L : GRASS_D
            ctx.fillRect(x + bx + 2, y + by, 1, 1)
        }
        clump(2 + (h % 10), 3 + (h2 % 9), h & 1)
        clump(8 + (h2 % 6), 8 + (h % 6), (h2 >> 1) & 1)
        ctx.fillStyle = GRASS_D
        ctx.fillRect(x + 2 + (h2 % 12), y + 2 + (h % 12), 1, 1)
        ctx.fillRect(x + 11 - (h % 9), y + 12 - (h2 % 9), 1, 1)
        ctx.fillStyle = GRASS_L
        ctx.fillRect(x + 6 + (h % 5), y + 5 + (h2 % 6), 1, 1)
        ctx.fillRect(x + 3 + (h2 % 8), y + 11 - (h % 7), 1, 1)
    }
    if (ch === 'C') drawCave(ctx, x, y, c, r, scr) // #8839 item 5 art pass
    if (ch === '#') drawTree(ctx, x, y, c, r)      // #8881: the legend's tree, not stone
    // #11245: the burnable tree — a tree until the candle's flame eats it,
    // then a black staircase spot (the original's burnt-bush stairs). It
    // looks exactly like the forest's other trees: the original's bushes gave
    // no hint either, and the flame only ever eats this one.
    if (ch === 'Y' && !(g && g.flags.burnt)) drawTree(ctx, x, y, c, r)
    if (ch === 'Y' && g && g.flags.burnt) {
        ctx.fillStyle = '#000'; ctx.fillRect(x + 3, y + 4, 10, 10)
        ctx.fillStyle = '#783818'; ctx.fillRect(x + 3, y + 5, 10, 2); ctx.fillRect(x + 4, y + 8, 8, 2); ctx.fillRect(x + 5, y + 11, 6, 2)
    }
    // #11245 gap 5: the chasm — the ladder's country. A rift in the ground:
    // the grass gives way to a dark drop, with broken rock lips on every
    // edge that faces non-rift ground (the screen edge counts as ground, so
    // the rift reads as bounded). Original to this game; the palette stays
    // inside the NES table's earth tones.
    if (ch === 'G') {
        const isGap = (cc, rr) => at(scr, cc, rr) === 'G'
        ctx.fillStyle = '#000'; ctx.fillRect(x, y, TILE, TILE)
        ctx.fillStyle = '#502008'
        if (!isGap(c, r - 1)) ctx.fillRect(x, y, TILE, 3)
        if (!isGap(c, r + 1)) ctx.fillRect(x, y + TILE - 3, TILE, 3)
        if (!isGap(c - 1, r)) ctx.fillRect(x, y, 3, TILE)
        if (!isGap(c + 1, r)) ctx.fillRect(x + TILE - 3, y, 3, TILE)
        ctx.fillStyle = '#783818'
        if (!isGap(c, r - 1)) { ctx.fillRect(x + 2, y + 3, 4, 2); ctx.fillRect(x + 9, y + 3, 4, 2) }
        if (!isGap(c, r + 1)) { ctx.fillRect(x + 3, y + TILE - 5, 5, 2); ctx.fillRect(x + 10, y + TILE - 5, 3, 2) }
        ctx.fillStyle = '#301808'
        ctx.fillRect(x + 3, y + 6, 4, 2); ctx.fillRect(x + 9, y + 8, 4, 2); ctx.fillRect(x + 5, y + 11, 5, 2)
    }
    const w = NES[ch]
    if (w) {
        if (ch === 'R') drawBrick(ctx, x, y, c, r)
        else {
            ctx.fillStyle = w[0]; ctx.fillRect(x, y, TILE, TILE)
            ctx.fillStyle = w[1]
            if (ch === 'x') { ctx.fillRect(x, y + 12, TILE, 4); ctx.fillRect(x + 11, y, 5, 12) }
            if (ch === 'g') { ctx.fillRect(x + 3, y + 2, 10, 12); ctx.fillStyle = '#38200a'; ctx.fillRect(x + 6, y + 6, 4, 6) }
            if (ch === 'D') { ctx.fillStyle = '#000'; ctx.fillRect(x + 2, y + 3, 12, 13); ctx.fillStyle = '#f8d878'; ctx.fillRect(x + 7, y + 9, 2, 2) }
            if (ch === 'S') { ctx.fillStyle = '#000'; ctx.fillRect(x + 2, y + 4, 12, 12) }
            if (ch === 'T') { ctx.fillStyle = '#301808'; ctx.fillRect(x + 6, y + 1, 3, 14); ctx.fillRect(x + 3, y + 7, 3, 3) }
        }
    }
    const wc = tileColor(ch, kind, t, c, r)
    if (wc) { ctx.fillStyle = wc; ctx.fillRect(x, y, TILE, TILE) }
    // #11282: the locked door — the legend's L tile, at last a door. Closed:
    // the same wood as a D door with a keyhole under the knob (the 1986
    // cabinet's locked doors read as doors, not walls). Open: nothing — the
    // open doorway shows the floor, like every other door in the dungeon.
    if (ch === 'L' && !(g && g.flags.keyDoor)) {
        ctx.fillStyle = '#783818'; ctx.fillRect(x, y, TILE, TILE)
        ctx.fillStyle = '#000'; ctx.fillRect(x + 2, y + 3, 12, 13)
        ctx.fillStyle = '#f8d878'; ctx.fillRect(x + 7, y + 7, 2, 2)
        ctx.fillStyle = '#f8d878'; ctx.fillRect(x + 7, y + 10, 2, 1)
        ctx.fillStyle = '#000'; ctx.fillRect(x + 7, y + 11, 2, 2)
    }
    // #6946: the old man's tile — 'K' had no entry anywhere, so the cave
    // spoken to a vacancy. He stands here (robe, hood, beard) between two
    // flickering flames; the sword itself is drawn in drawScene (it leaves
    // when taken, and drawTile has no state).
    if (ch === 'K') {
        const fl = (t >> 3) % 2
        for (const fx of [x + 1, x + 12]) { // flames flanking him
            ctx.fillStyle = '#f85800'; ctx.fillRect(fx, y + 7 - fl, 3, 6 + fl)
            ctx.fillStyle = '#f8d800'; ctx.fillRect(fx + 1, y + 9 - fl, 1, 3)
        }
        ctx.fillStyle = '#502008'; ctx.fillRect(x + 4, y + 1, 8, 3)      // hood
        ctx.fillStyle = '#f8d878'; ctx.fillRect(x + 5, y + 4, 6, 4)      // face
        ctx.fillStyle = '#e8e8e8'; ctx.fillRect(x + 5, y + 7, 6, 3)      // beard
        ctx.fillStyle = '#a04040'; ctx.fillRect(x + 4, y + 10, 8, 6)     // robe
        ctx.fillStyle = '#783818'; ctx.fillRect(x + 4, y + 14, 8, 2)     // robe shade
        ctx.fillStyle = '#f8d800'; ctx.fillRect(x + 7, y + 11, 2, 2)     // belt clasp
    }
    if (ch === 'f') {
        ctx.fillStyle = '#00a800'; ctx.fillRect(x + 7, y + 7, 2, 7)
        ctx.fillStyle = (t >> 4) % 2 ? '#f8d800' : '#f85800'; ctx.fillRect(x + 5, y + 3, 6, 5)
        ctx.fillStyle = '#f8f8f8'; ctx.fillRect(x + 7, y + 5, 2, 2)
    }
    // #7956 art pass: bladed tuft with a shaded base — the thin 1px strokes
    // were the frame's last loose stroke language.
    if (ch === ',') {
        const h = (c * 11 + r * 7) & 3
        ctx.fillStyle = GRASS_D
        ctx.fillRect(x + 3, y + 14, 10, 1)
        ctx.fillStyle = '#00a800'
        ctx.fillRect(x + 3, y + 10, 2, 5)
        ctx.fillRect(x + 7, y + 8 - (h & 1), 2, 6 + (h & 1))
        ctx.fillRect(x + 11, y + 10, 2, 5)
        ctx.fillStyle = GRASS_L
        ctx.fillRect(x + 7, y + 8 - (h & 1), 1, 2)
    }
    if (ch === 'F') { ctx.fillStyle = '#f8d800'; ctx.fillRect(x + 4, y + 4, 8, 9); ctx.fillRect(x + 6, y + 2, 4, 2); ctx.fillStyle = '#a85000'; ctx.fillRect(x + 6, y + 13, 4, 3) }
    // #11245: the bow cache — a low stone pedestal with the bow standing in
    // it, arrow nocked. Once taken the pedestal stays, empty (drawTile sees
    // g, so the taken state is honest without a second tile char).
    if (ch === 'V') {
        ctx.fillStyle = '#585878'; ctx.fillRect(x + 3, y + 10, 10, 4)  // pedestal
        ctx.fillStyle = '#383868'; ctx.fillRect(x + 3, y + 13, 10, 1)  // pedestal shade
        if (!(g && g.flags.bow)) {
            ctx.fillStyle = '#c88850'                                   // limbs curving right
            ctx.fillRect(x + 8, y + 1, 3, 2)
            ctx.fillRect(x + 10, y + 3, 2, 6)
            ctx.fillRect(x + 8, y + 9, 3, 2)
            ctx.fillStyle = '#f8f8f8'; ctx.fillRect(x + 8, y + 3, 1, 6) // string
            ctx.fillStyle = '#e8e8e8'; ctx.fillRect(x + 4, y + 5, 5, 1) // nocked arrow
            ctx.fillRect(x + 3, y + 4, 2, 3)                            // arrowhead
        }
    }
}

function drawLink(ctx, s) {
    const x = Math.round(s.px + 3); const y0 = Math.round(s.py + 1)
    // #5673 art pass: the walk cycle. The sim already counts walking ticks
    // (s.walk, +1 per moving tick, 0 when idle — sim.js) but this file ignored
    // it, so Link was a static slab mid-run. Now a 2-frame leg stride + 1px bob
    // off that counter: front view alternates wide stance / legs together, side
    // view strides along the facing. Presentation only — sim.js untouched; the
    // legs draw before the tunic so the hem caps them, dark green reads as
    // shaded legs, palette unchanged.
    const walking = s.walk > 0 && !s.dieT
    const ph = walking ? (s.walk >> 2) & 1 : 0
    const y = y0 - (walking && ph ? 1 : 0)
    if (s.dieT || s.inv) { ctx.globalAlpha = (s.dieT ? s.dieT : s.tick) % 8 < 4 ? 1 : 0.3 }
    if (walking) {
        ctx.fillStyle = '#583018' // #8839: stride legs match the boots
        if (s.dir === 'left' || s.dir === 'right') {
            const sgn = s.dir === 'left' ? -1 : 1
            if (ph) { ctx.fillRect(x + 6 + sgn * 3, y + 13, 3, 5); ctx.fillRect(x + 3 - sgn * 2, y + 14, 3, 4) }
            else { ctx.fillRect(x + 2, y + 14, 3, 4); ctx.fillRect(x + 6, y + 14, 3, 4) }
        } else if (ph) { ctx.fillRect(x - 1, y + 13, 3, 5); ctx.fillRect(x + 8, y + 13, 3, 5) }
        else { ctx.fillRect(x + 2, y + 14, 2, 4); ctx.fillRect(x + 6, y + 14, 2, 4) }
    }
    // #8839 art pass (rung 7): the slab read as a stack of stripes, so rebuild
    // the silhouette in NES idiom — cap dome over a brim with side flaps, a
    // shaded face with eyes and a chin line, sleeves at the tunic sides, a
    // flared hem and separate brown boots. The #f8b800 face geometry (the
    // zeldaplay probe: >=8 px of #f8b800 in the box the sim puts him in —
    // side/chin shades leave ~26 centre px) and the 10px footprint are
    // unchanged. Presentation only; palette unchanged — bright highlight
    // #30c040, shadow #004010, brim #005818, belt/boots #583018, chin #d89800.
    // #13132 art pass (rung 7): at play scale the hero read as a gold band
    // under a pronged cap on an unoutlined green slab — the one sprite the
    // eye follows all session was the flattest in the frame, and the only
    // body on the board with no stroke language (trees, bricks and enemies
    // wear the #11107 outline). Rebuild the silhouette in that language: a
    // 1px ring in his own dark shade (#004010, the hem's own) hugging cap,
    // brim ends and torso, and one pointed cap with a top-left highlight
    // instead of the fragmented bright rows that read as a crown. The
    // #f8b800 face geometry the zeldaplay probe counts, the eyes, the walk
    // legs and the swing beats are untouched. Presentation only: no sim,
    // hitbox or probe change.
    const OL = '#004010'
    ctx.fillStyle = OL
    ctx.fillRect(x + 3, y - 6, 4, 1)                              // over the cap tip
    ctx.fillRect(x + 3, y - 5, 1, 1); ctx.fillRect(x + 6, y - 5, 1, 1)
    ctx.fillRect(x + 2, y - 4, 1, 1); ctx.fillRect(x + 7, y - 4, 1, 1)
    ctx.fillRect(x + 1, y - 3, 1, 1); ctx.fillRect(x + 8, y - 3, 1, 1)
    ctx.fillRect(x, y - 2, 1, 1); ctx.fillRect(x + 9, y - 2, 1, 1)
    ctx.fillRect(x - 2, y - 1, 1, 2); ctx.fillRect(x + 11, y - 1, 1, 2)   // brim ends
    ctx.fillRect(x - 2, y + 8, 1, 7); ctx.fillRect(x + 11, y + 8, 1, 7)   // torso sides
    ctx.fillStyle = '#583018'                                   // boots, under the hem
    if (!walking) { ctx.fillRect(x + 2, y + 15, 2, 3); ctx.fillRect(x + 6, y + 15, 2, 3) }
    ctx.fillStyle = '#007800'; ctx.fillRect(x - 1, y + 8, 1, 4); ctx.fillRect(x + 10, y + 8, 1, 4)  // sleeves
    ctx.fillStyle = '#f8b800'; ctx.fillRect(x - 1, y + 12, 1, 2); ctx.fillRect(x + 10, y + 12, 1, 2) // hands
    ctx.fillStyle = '#30c040'; ctx.fillRect(x, y + 7, 10, 1)      // shoulder highlight
    ctx.fillStyle = '#00a800'; ctx.fillRect(x, y + 8, 10, 5)      // tunic body
    ctx.fillStyle = '#583018'; ctx.fillRect(x, y + 11, 10, 1)      // belt
    ctx.fillStyle = '#00a800'; ctx.fillRect(x - 1, y + 13, 12, 1)  // flared hem
    ctx.fillStyle = '#004010'; ctx.fillRect(x - 1, y + 14, 12, 1)  // hem shade
    if (s.dir === 'up') {
        // #13181: the back of the head. The up view was an eyeless gold band
        // — drawLink skipped the eyes but kept the skin, and spawn faces up,
        // so the first sprite a player ever saw was a blank face. The
        // original's up-facing sprite shows the back of the cap; here hair
        // (#583018, the boots'/belt's own brown) fills the face rows under
        // the brim, side + under shades in the darker #502008, no jaw. Eyes
        // stay on down/left/right only. Palette unchanged; the zeldaplay
        // face probe moved to a face view in the same PR.
        ctx.fillStyle = '#583018'; ctx.fillRect(x + 1, y, 8, 6)     // hair
        ctx.fillStyle = '#502008'
        ctx.fillRect(x + 1, y, 1, 5); ctx.fillRect(x + 8, y, 1, 5)  // hair-side shade
        ctx.fillRect(x + 1, y + 5, 8, 1)                            // under-shade
    } else {
        ctx.fillStyle = '#f8b800'; ctx.fillRect(x + 1, y, 8, 6)     // face
        ctx.fillStyle = '#d89800'
        ctx.fillRect(x + 1, y, 1, 5); ctx.fillRect(x + 8, y, 1, 5)  // head-side shade
        ctx.fillRect(x + 1, y + 5, 8, 1)                            // chin shade
    }
    ctx.fillStyle = '#00a800'                                       // one pointed cap
    ctx.fillRect(x + 4, y - 5, 2, 1); ctx.fillRect(x + 3, y - 4, 4, 1)
    ctx.fillRect(x + 2, y - 3, 6, 1); ctx.fillRect(x + 1, y - 2, 8, 1)
    ctx.fillStyle = '#30c040'; ctx.fillRect(x + 3, y - 4, 1, 1); ctx.fillRect(x + 2, y - 3, 1, 1) // top-left light
    ctx.fillStyle = '#005818'; ctx.fillRect(x + 7, y - 2, 2, 1)     // cap side shade
    ctx.fillStyle = '#005818'; ctx.fillRect(x, y, 1, 2); ctx.fillRect(x + 9, y, 1, 2)  // cap side flaps
    ctx.fillStyle = '#005818'; ctx.fillRect(x - 1, y - 1, 12, 2)     // brim, solid
    ctx.fillStyle = '#000'; const eo = s.dir === 'left' ? -1 : s.dir === 'right' ? 2 : 1
    if (s.dir !== 'up') { ctx.fillRect(x + 2 + eo, y + 2, 1, 2); ctx.fillRect(x + 6 + eo, y + 2, 1, 2) }
    if (s.swing) {
        const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[s.swingDir]
        const prog = Math.sin((s.swing / 12) * Math.PI)
        const len = 6 + 14 * prog
        ctx.fillStyle = (BLADE[s.flags.swordTier] || BLADE[1])[0] // #11245 gap 5: the swing shows its blade's tier
        const bx = x + 5 + dx * 8; const by = y + 8 + dy * 8
        if (dx) ctx.fillRect(Math.min(bx, bx + dx * len), by - 1, Math.abs(len), 3)
        else ctx.fillRect(bx - 1, Math.min(by, by + dy * len), 3, Math.abs(len))
    }
    // #6946 sword-get: the moment the old man's gift lands, Link raises the
    // blade overhead for ~1.5s so the acquisition has a visible beat.
    // #11245: the bow gets its own beat — the bow held overhead, not the blade.
    if (s.gotT > 0 && s.gotWhat === 'bow') {
        ctx.fillStyle = '#c88850'; ctx.fillRect(x + 4, y - 15, 2, 11)   // limbs, held high
        ctx.fillStyle = '#f8f8f8'; ctx.fillRect(x + 6, y - 15, 1, 11)   // string
        ctx.fillStyle = '#e8e8e8'; ctx.fillRect(x + 2, y - 11, 4, 1)    // nocked arrow
        ctx.fillRect(x + 1, y - 12, 2, 3)                               // arrowhead
        if ((s.tick >> 2) % 2) { ctx.fillStyle = '#f8f8f8'; ctx.fillRect(x + 1, y - 18, 2, 2); ctx.fillRect(x + 8, y - 14, 2, 2) }
    } else if (s.gotT > 0 && s.flags.sword) {
        ctx.fillStyle = (BLADE[s.flags.swordTier] || BLADE[1])[0]; ctx.fillRect(x + 4, y - 16, 3, 12)   // blade up — tinted by tier (#11245 gap 5)
        ctx.fillStyle = '#f8d800'; ctx.fillRect(x + 2, y - 5, 7, 2)     // crossguard
        ctx.fillStyle = '#583018'; ctx.fillRect(x + 4, y - 4, 3, 3)     // grip
        if ((s.tick >> 2) % 2) { ctx.fillStyle = '#f8f8f8'; ctx.fillRect(x + 1, y - 18, 2, 2); ctx.fillRect(x + 8, y - 14, 2, 2) }
    } else if (s.emptyT > 0) {
        // #6946: empty-hand jab — a fist thrust in the facing direction, no
        // blade. Visible feedback that A registered before the sword exists.
        const [dx, dy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[s.dir]
        const reach = 4 + Math.round(4 * Math.sin((s.emptyT / 16) * Math.PI))
        ctx.fillStyle = '#00a800'
        if (dx) ctx.fillRect(dx > 0 ? x + 9 : x + 1 - reach + 4, y + 8 + dy * 2, reach, 3)
        else ctx.fillRect(x + 3 + dx * 3, dy > 0 ? y + 12 : y + 1 - reach + 4, 3, reach)
        ctx.fillStyle = '#f8b800' // fist
        if (dx) ctx.fillRect(dx > 0 ? x + 8 + reach : x - reach + 2, y + 8 + dy * 2, 3, 3)
        else ctx.fillRect(x + 3 + dx * 3, dy > 0 ? y + 11 + reach : y - reach + 2, 3, 3)
    }
    ctx.globalAlpha = 1
}

const E_COL = {
    octorok: '#d82800', blueoc: '#0058f8', moblin: '#8850f8', tektite: '#00a800',
    keese: '#503080', zol: '#00e8d8', gel: '#00b8a8', stalfos: '#d8d8c8',
    aquamentus: '#00b800',
}

// #11107 art pass: one stroke language across every enemy body — the pair
// drawTree and drawBrick already wear: a 1px outline in the sprite's own dark
// shade, a shaded underside and a top-left highlight in a lighter own hue.
// Per type, so a body never shades in a foreign hue. Presentation only:
// hitboxes, sim and probes untouched.
const E_SHADE = {
    octorok: ['#a00000', '#f87048'], blueoc: ['#003080', '#5890f8'],
    moblin: ['#503080', '#b088f8'], tektite: ['#006800', '#58d858'],
    keese: ['#301850', '#7850a8'], zol: ['#009888', '#80f8e8'],
    gel: ['#007868', '#60e0d0'], stalfos: ['#909088', '#f8f8e8'],
    aquamentus: ['#007800', '#58d858'],
}

function drawEnemy(ctx, e, t) {
    const x = Math.round(e.x); const y = Math.round(e.y)
    ctx.fillStyle = E_COL[e.type] || '#f8d878'
    if (e.type === 'aquamentus') {
        const bob = Math.round(Math.sin(t * 0.05) * 3)
        ctx.fillStyle = '#007800'; ctx.fillRect(x - 5, y - 7 + bob, 26, 22)   // outline block
        ctx.fillStyle = E_COL.aquamentus; ctx.fillRect(x - 4, y - 6 + bob, 24, 20)
        ctx.fillStyle = '#007800'; ctx.fillRect(x - 4, y + 11 + bob, 24, 3)   // shaded underside
        ctx.fillStyle = '#58d858'; ctx.fillRect(x - 3, y - 5 + bob, 6, 1)     // top-left highlight
        ctx.fillStyle = '#005800'; ctx.fillRect(x + 2, y - 12 + bob, 12, 8)
        ctx.fillStyle = '#007800'; ctx.fillRect(x + 2, y - 5 + bob, 12, 1)    // head underside
        ctx.fillStyle = '#58d858'; ctx.fillRect(x + 3, y - 11 + bob, 4, 1)    // head highlight
        ctx.fillStyle = '#f8d800'; ctx.fillRect(x + 4, y - 2 + bob, 2, 2); ctx.fillRect(x + 10, y - 2 + bob, 2, 2)
        ctx.fillStyle = '#d82800'; if (t % 40 < 6) ctx.fillRect(x + 6, y + 4 + bob, 4, 2)
        return
    }
    if (e.type === 'keese') {
        const flap = (t >> 2) % 2 ? 3 : 0
        ctx.fillStyle = '#301850'; ctx.fillRect(x, y + 3, 16, 8)              // outline block
        ctx.fillStyle = E_COL.keese; ctx.fillRect(x + 1, y + 4, 14, 6)        // body
        ctx.fillStyle = '#301850'; ctx.fillRect(x + 1, y + 8, 14, 2)          // shaded underside
        ctx.fillStyle = '#7850a8'; ctx.fillRect(x + 2, y + 5, 4, 1)           // top-left highlight
        ctx.fillStyle = E_COL.keese; ctx.fillRect(x - 1, y + 2 - flap, 4, 3); ctx.fillRect(x + 13, y + 2 - flap, 4, 3) // wings
        ctx.fillStyle = '#301850'; ctx.fillRect(x - 1, y + 4 - flap, 4, 1); ctx.fillRect(x + 13, y + 4 - flap, 4, 1) // wing undersides
        return
    }
    if (e.type === 'tektite') {
        const hop = Math.round(e.hop * 6)
        ctx.fillStyle = '#006800'; ctx.fillRect(x + 2, y + 2 - hop, 12, 10)   // outline block
        ctx.fillStyle = E_COL.tektite; ctx.fillRect(x + 3, y + 3 - hop, 10, 8)
        ctx.fillStyle = '#006800'; ctx.fillRect(x + 3, y + 9 - hop, 10, 2)    // shaded underside
        ctx.fillStyle = '#58d858'; ctx.fillRect(x + 4, y + 4 - hop, 3, 1)     // top-left highlight
        ctx.fillStyle = '#f8d800'; ctx.fillRect(x + 5, y + 5 - hop, 2, 2)     // eye
        ctx.fillStyle = '#e8e8a0'; ctx.fillRect(x - 1, y + 12 - Math.round(hop * 0.4), 3, 4); ctx.fillRect(x + 14, y + 12 - Math.round(hop * 0.4), 3, 4)
        return
    }
    if (e.type === 'zol' || e.type === 'gel') {
        const [dark, light] = E_SHADE[e.type]
        const sq = Math.abs(Math.sin(e.t * 0.12))
        const hh = (e.type === 'zol' ? 12 : 8)
        const top = y + 16 - hh - Math.round(sq * 2); const bh = hh + Math.round(sq * 2)
        ctx.fillStyle = dark; ctx.fillRect(x + 1, top - 1, 14, bh + 1)        // outline block
        ctx.fillStyle = E_COL[e.type]; ctx.fillRect(x + 2, top, 12, bh)
        ctx.fillStyle = dark; ctx.fillRect(x + 2, top + bh - 2, 12, 2)        // shaded underside
        ctx.fillStyle = light; ctx.fillRect(x + 3, top + 1, 4, 1)             // top-left highlight
        ctx.fillStyle = '#000'; ctx.fillRect(x + 5, y + 16 - hh, 2, 2); ctx.fillRect(x + 9, y + 16 - hh, 2, 2); return
    }
    // #8839 item 2 (art pass): the octorok family stops being a flat square —
    // NES idiom, original pixel work: a domed body in stacked rows narrowing
    // upward, a trunk that points where it walks, dark eyes on the face side
    // and two stubby feet. Presentation only: hitbox and sim untouched.
    if (e.type === 'octorok' || e.type === 'blueoc') {
        const col = E_COL[e.type]
        const [shade, light] = E_SHADE[e.type]
        const bob = e.run ? Math.round(Math.sin(e.t * 0.4) * 1.5) : 0
        const bx = x + 2; const by = y + 3 + bob // body cell 12 wide, 11 tall
        ctx.fillStyle = col
        ctx.fillRect(bx + 2, by, 8, 1)            // crown
        ctx.fillRect(bx + 1, by + 1, 10, 1)       // dome shoulder
        ctx.fillRect(bx, by + 2, 12, 5)           // body core
        ctx.fillRect(bx + 1, by + 7, 10, 2)       // belly
        ctx.fillStyle = light
        ctx.fillRect(bx + 2, by, 3, 1)            // crown highlight (#11107)
        ctx.fillRect(bx + 1, by + 1, 2, 1)
        ctx.fillStyle = shade
        ctx.fillRect(bx + 1, by + 8, 10, 1)       // belly shade
        ctx.fillRect(bx + 1, by + 9, 3, 2); ctx.fillRect(bx + 8, by + 9, 3, 2) // stubby feet
        ctx.fillStyle = col
        if (e.dir === 'left') {
            ctx.fillRect(bx - 3, by + 3, 3, 3)   // trunk, pointing where it walks
            ctx.fillStyle = '#000'; ctx.fillRect(bx - 3, by + 4, 1, 1) // mouth at the tip
            ctx.fillRect(bx + 2, by + 2, 2, 2)   // eye on the face side
        } else if (e.dir === 'right') {
            ctx.fillRect(bx + 12, by + 3, 3, 3)
            ctx.fillStyle = '#000'; ctx.fillRect(bx + 14, by + 4, 1, 1)
            ctx.fillRect(bx + 8, by + 2, 2, 2)
        } else {
            // up/down: front or back view — trunk below (or above) the face,
            // eyes only when it faces the camera
            ctx.fillRect(bx + 4, e.dir === 'down' ? by + 9 : by - 2, 4, 3)
            if (e.dir === 'down') { ctx.fillStyle = '#000'; ctx.fillRect(bx + 3, by + 2, 2, 2); ctx.fillRect(bx + 7, by + 2, 2, 2) }
        }
        return
    }
    // #8839 item 2: the moblin gets its read — pointed ears on the crown, a
    // long pink snout that points where it walks, dark eyes under the brow, a
    // hunched torso over the same stubby feet; the sword stays where it was.
    if (e.type === 'moblin') {
        ctx.fillStyle = E_COL.moblin
        ctx.fillRect(x + 4, y + 1, 7, 1)            // crown
        ctx.fillRect(x + 2, y + 1, 2, 2); ctx.fillRect(x + 11, y + 1, 2, 2) // ears
        ctx.fillRect(x + 3, y + 2, 9, 5)            // head
        ctx.fillStyle = '#b088f8'                   // crown highlight (#11107)
        ctx.fillRect(x + 4, y + 1, 3, 1)
        ctx.fillRect(x + 2, y + 1, 1, 1); ctx.fillRect(x + 3, y + 2, 2, 1)
        ctx.fillStyle = '#503080'
        ctx.fillRect(x + 4, y + 7, 7, 1)            // neck shade
        ctx.fillStyle = E_COL.moblin
        ctx.fillRect(x + 4, y + 8, 7, 4)            // hunched torso
        ctx.fillStyle = '#503080'
        ctx.fillRect(x + 4, y + 12, 7, 1)           // waist shade
        ctx.fillRect(x + 4, y + 13, 2, 1); ctx.fillRect(x + 9, y + 13, 2, 1) // legs
        ctx.fillStyle = '#583000'; ctx.fillRect(x + 3, y + 14, 4, 3); ctx.fillRect(x + 9, y + 14, 4, 3) // feet
        ctx.fillStyle = '#f8b8b8'                   // snout toward the facing
        if (e.dir === 'left') {
            ctx.fillRect(x, y + 5, 3, 2)
            ctx.fillStyle = '#000'; ctx.fillRect(x, y + 5, 1, 1); ctx.fillRect(x + 4, y + 4, 2, 2)
        } else if (e.dir === 'right') {
            ctx.fillRect(x + 12, y + 5, 3, 2)
            ctx.fillStyle = '#000'; ctx.fillRect(x + 14, y + 5, 1, 1); ctx.fillRect(x + 9, y + 4, 2, 2)
        } else if (e.dir === 'down') {
            ctx.fillRect(x + 6, y + 7, 4, 2)
            ctx.fillStyle = '#000'; ctx.fillRect(x + 4, y + 4, 2, 2); ctx.fillRect(x + 9, y + 4, 2, 2)
        } // up: the back of the head — ears and crown only
        ctx.fillStyle = '#e8e8e8'; ctx.fillRect(x + (e.dir === 'left' ? -5 : 15), y + 6, 6, 1) // sword
        return
    }
    const [dark, light] = E_SHADE[e.type] || ['#909088', '#f8f8e8']
    const wob = e.run ? Math.round(Math.sin(e.t * 0.4) * 1.5) : 0
    ctx.fillStyle = dark; ctx.fillRect(x + 1, y + 2 + wob, 14, 13)            // outline block (#11107)
    ctx.fillStyle = E_COL[e.type] || '#f8d878'; ctx.fillRect(x + 2, y + 3 + wob, 12, 11)
    ctx.fillStyle = dark; ctx.fillRect(x + 2, y + 12 + wob, 12, 2)            // shaded underside
    ctx.fillStyle = light; ctx.fillRect(x + 3, y + 4 + wob, 4, 1)             // top-left highlight
    ctx.fillStyle = '#000'; ctx.fillRect(x + 4, y + 6, 2, 2); ctx.fillRect(x + 9, y + 6, 2, 2)
}

// #8839 item 6: ground pickups stop being flat slabs. Each one is a pixel map
// with a dark outline in its own hue (the NES idiom: every sprite carries one
// dedicated shade color), two-tone shading and a glint — the heart is nubs over
// a shaded body, the rupee a cut diamond matching the HUD gem (static, the
// era's rupees did not blink), the container a beveled gold frame around a
// heart window with one slow sparkle. Original maps, code-generated; the
// outlines come from a 4-neighbour pass over the body silhouettes.
const HEART_ITEM = [
    '..OO.OO...',
    '.OXXOXXOO.',
    'OXHHXXXXXO',
    'OXXXXXXXXO',
    '.OXXXXXXO.',
    '..ORRRRO..',
    '...ORRO...',
    '....OO....',
]
const GEM_ITEM = [
    '....O....',
    '...OGO...',
    '..OWGGO..',
    '.OLLGGDO.',
    'OLLGGGDDO',
    '.OGGGDDO.',
    '..OGGDO..',
    '...ODO...',
    '....O....',
]
const CONTAINER_ITEM = [
    '.OOOOOOOOOOOO.',
    'OWGGGGGGGGSSO',
    'OGGGGGGGGGSSO',
    'OGGIIIIIIISSO',
    'OGG.XX.XX.SSO',
    'OGGXHHXXXXSSO',
    'OGGXXXXXXXXSSO',
    'OGG.XXXXXX.SSO',
    'OGG..RRRR..SSO',
    'OGG...RR...SSO',
    'OGGIIIIIIISSO',
    'OSSSSSSSSSSSSO',
    'OSSSSSSSSSSSSO',
    '.OOOOOOOOOOOO.',
]
// #11282: the key — a ringed bow with a hole, a two-pixel shaft and two
// teeth, gold on the dungeon's dark wood. Original map, code-generated; the
// hole is the difference between a key and a gold brick at 8px.
const KEY_ITEM = [
    '.OOOO...',
    'OG..GO..',
    'OG..GO..',
    '.OOOO...',
    '..OG....',
    '..OG....',
    '..OGGG..',
    '..OG....',
    '..OGGG..',
]
const ITEM_PAL = {
    heart: { O: '#500000', X: '#f80000', R: '#a00000', H: '#f8b8b8' },
    rupee: { O: '#004000', G: '#00d800', L: '#78f878', D: '#007800', W: '#f8f8f8' },
    container: { O: '#402000', G: '#f8d800', S: '#a85000', I: '#000000', X: '#f80000', R: '#a00000', H: '#f8b8b8' },
    key: { O: '#402000', G: '#f8d800' }, // #11282
}
function drawMap(ctx, map, x, y, pal) {
    for (let r = 0; r < map.length; r++) for (let c = 0; c < map[r].length; c++) {
        const col = pal[map[r][c]]
        if (col) { ctx.fillStyle = col; ctx.fillRect(x + c, y + r, 1, 1) }
    }
}
function drawItem(ctx, it, t) {
    const x = Math.round(it.x); const y = Math.round(it.y)
    if (it.kind === 'heart') drawMap(ctx, HEART_ITEM, x + 3, y + 3, ITEM_PAL.heart)
    else if (it.kind === 'rupee') drawMap(ctx, GEM_ITEM, x + 3, y + 3, ITEM_PAL.rupee)
    else if (it.kind === 'container') drawMap(ctx, CONTAINER_ITEM, x + 1, y, { ...ITEM_PAL.container, W: (t >> 5) % 2 ? '#f8f8f8' : '#f8d800' })
    else if (it.kind === 'key') drawMap(ctx, KEY_ITEM, x + 4, y + 3, ITEM_PAL.key) // #11282
}

function drawShot(ctx, q) {
    if (q.kind === 'flame') {
        // #11245: the candle's flame — a chunky two-tone tongue that flickers
        // with its own remaining life. The original's fire idiom: blocky, not
        // a particle system.
        ctx.fillStyle = '#f85800'; ctx.fillRect(q.x - 4, q.y - 4, 8, 8)
        ctx.fillStyle = '#f8d800'; ctx.fillRect(q.x - 2, q.y - 3 + (q.life % 2), 4, 5)
        return
    }
    if (q.kind === 'arrow') {
        // #11245: the arrow — shaft, steel head, pale fletching, rotated to
        // its flight. The original's projectile idiom: chunky 2px strokes.
        const ang = Math.atan2(q.vy, q.vx)
        ctx.save(); ctx.translate(Math.round(q.x), Math.round(q.y)); ctx.rotate(ang)
        ctx.fillStyle = '#c88850'; ctx.fillRect(-5, -1, 8, 2)                        // shaft
        ctx.fillStyle = '#e8e8e8'; ctx.fillRect(3, -2, 3, 4)                         // head
        ctx.fillStyle = '#f8f8f8'; ctx.fillRect(-6, -3, 2, 2); ctx.fillRect(-6, 1, 2, 2) // fletching
        ctx.restore()
        return
    }
    if (q.kind === 'boomerang') {
        // #11245: the boomerang — a two-tone L that spins through its flight
        // (the spin is the tell: out, back, home). The original's idiom:
        // chunky pixels, one color pair.
        ctx.save(); ctx.translate(Math.round(q.x), Math.round(q.y)); ctx.rotate(((q.ttl >> 2) % 4) * (Math.PI / 2))
        ctx.fillStyle = '#c88850'; ctx.fillRect(-5, -5, 3, 8)   // the outer arm
        ctx.fillStyle = '#f8d800'; ctx.fillRect(-2, 0, 7, 3)    // the inner arm
        ctx.restore()
        return
    }
    ctx.fillStyle = q.kind === 'magic' ? '#f8d800' : q.kind === 'spear' ? '#e8e8e8' : '#a0a0a0'
    if (q.kind === 'magic') { ctx.fillRect(q.x - 4, q.y - 2, 8, 5); ctx.fillStyle = '#f85800'; ctx.fillRect(q.x - 2, q.y - 1, 4, 3) }
    else ctx.fillRect(q.x - 3, q.y - 3, 6, 6)
}

// #3132: the HUD band moved to the TOP strip of the canvas (like the NES
// original) — bottom-edge chrome sat in the VirtualControls pad zone on every
// view where the canvas reaches the screen bottom. drawScene now renders under
// this band (translate by HUD); coordinates below are band-relative (y 0..64).
// #5990 art pass: the LIFE hearts read as red crowns, never a heart. NES-era
// shape — nubs + body — redrawn as a pixel map, with a shade on the bottom rows
// and a glint on the top-left nub (the era's own heart silhouette, original to
// this game). v is 2 = full, 1 = half (left lit), 0 = empty.
const HEART = [
    '.XX.XX..',
    'XXXXXXXX',
    'XXXXXXXX',
    '.XXXXXX.',
    '..XXXX..',
    '...XX...',
]
function drawHeart(ctx, x, y, v) {
    for (let r = 0; r < HEART.length; r++) for (let c = 0; c < 8; c++) {
        if (HEART[r][c] !== 'X') continue
        let col
        if (v >= 2) col = r >= 4 ? '#a00000' : '#f80000'
        else if (v === 1) col = c < 4 ? (r >= 4 ? '#a00000' : '#f80000') : '#400000'
        else col = '#400000'
        ctx.fillStyle = col
        ctx.fillRect(x + c, y + r, 1, 1)
    }
    if (v >= 1) { ctx.fillStyle = '#f8b8b8'; ctx.fillRect(x + 1, y + 1, 2, 1) }
}

// #8839 item 4: the status bar goes icon-driven, NES idiom. The gem is a cut
// diamond — light facet top-left, dark facet bottom-right, one glint pixel —
// and the bomb is a round body with a neck, a fuse and a spark that blinks on
// the game tick. Original pixel maps, no assets.
const GEM = [
    '...G...',
    '..WGG..',
    '.LLGGD.',
    'LLGGGDD',
    '.GGGDD.',
    '..GGD..',
    '...D...',
]
const BOMB_ICON = [
    '....S..',
    '...F...',
    '..N....',
    '.BBBB..',
    'HBBBBB.',
    'HBBBBB.',
    '.DDDD..',
]
function drawGem(ctx, x, y) {
    for (let r = 0; r < GEM.length; r++) for (let c = 0; c < 7; c++) {
        const ch = GEM[r][c]
        if (ch === '.') continue
        ctx.fillStyle = ch === 'L' ? '#78f878' : ch === 'D' ? '#007800' : ch === 'W' ? '#f8f8f8' : '#00d800'
        ctx.fillRect(x + c, y + r, 1, 1)
    }
}
function drawBombIcon(ctx, x, y, tick) {
    for (let r = 0; r < BOMB_ICON.length; r++) for (let c = 0; c < 7; c++) {
        const ch = BOMB_ICON[r][c]
        if (ch === '.') continue
        let col
        if (ch === 'S') col = (tick >> 4) % 2 ? '#f8d800' : '#f8f8f8'
        else if (ch === 'F') col = '#d8d8d8'
        else if (ch === 'B') col = '#686868'
        else if (ch === 'H') col = '#a8a8a8'
        else if (ch === 'D') col = '#404040'
        else col = '#686868' // N: neck, same as the body
        ctx.fillStyle = col
        ctx.fillRect(x + c, y + r, 1, 1)
    }
}

// #11245: the bow glyph for the HUD's item row — straight string (S) on the
// left, limbs curving right (L): the D-shape reads as a bow at 7x6, the same
// silhouette the annex tile's cache wears. Original to this game.
const BOW_ICON = [
    '.SSS..',
    'S...L.',
    'S....L',
    'S....L',
    'S...L.',
    '.SSS..',
]
function drawBowIcon(ctx, x, y) {
    for (let r = 0; r < BOW_ICON.length; r++) for (let c = 0; c < 7; c++) {
        const ch = BOW_ICON[r][c]
        if (ch === '.') continue
        ctx.fillStyle = ch === 'S' ? '#f8f8f8' : '#c88850'
        ctx.fillRect(x + c, y + r, 1, 1)
    }
}

// #6946: a tiny sword glyph for the HUD's weapon slot — lit when earned,
// grey when not. #8839 item 4: shaped further — a tapered tip, a two-tone
// blade (light edge / shaded edge), a gold crossguard and a pommel, so the
// silhouette reads as a sword even in the dim "not yet" state. No assets.
// #11245 gap 7: the attract's title emblem — an ORIGINAL master-sword motif
// in this game's own pixel vocabulary (drawSwordIcon's palette family), planted
// point-down in a stone with a glint walking the blade and a slow gold pulse
// behind. Drawn in the black top band's pill-clear center column, above the
// blinking prompt; nothing borrowed from any original's artwork.
function drawTitleEmblem(c, t) {
    const cx = 128, top = 6
    const pulse = (Math.sin(t / 36) + 1) / 2 // 0..1, ~3.8s at 60fps
    // soft gold pixel-glow behind the blade: nested diamond rings (widths
    // stepping with distance), NOT a flat box — the halo must read as light.
    const glow = (rad, a) => {
        c.globalAlpha = a
        c.fillStyle = '#f8d800'
        for (let dy = -rad; dy <= rad; dy++) {
            const w = rad - Math.abs(dy)
            c.fillRect(cx - w, top + 16 + dy, w * 2 + 1, 1)
        }
    }
    glow(13, 0.05 + 0.05 * pulse)
    glow(9, 0.07 + 0.06 * pulse)
    glow(5, 0.09 + 0.07 * pulse)
    c.globalAlpha = 1
    // pommel + grip
    c.fillStyle = '#f8d800'; c.fillRect(cx - 2, top, 4, 2)
    c.fillStyle = '#583018'; c.fillRect(cx - 1, top + 2, 2, 5)
    // crossguard
    c.fillStyle = '#f8d800'; c.fillRect(cx - 7, top + 7, 14, 3)
    // blade, point down: bright face + shaded right edge, tapering to the tip
    c.fillStyle = '#f8f8f8'; c.fillRect(cx - 2, top + 10, 4, 12)
    c.fillStyle = '#b8b8b8'; c.fillRect(cx, top + 10, 2, 12)
    c.fillStyle = '#f8f8f8'; c.fillRect(cx - 1, top + 22, 2, 2)
    // glint: a white spot walking down the blade, ~1.7s per pass
    const gy = top + 10 + ((t >> 3) % 13)
    c.fillStyle = '#ffffff'; c.fillRect(cx - 1, gy, 2, 2)
    // the stone it is planted in: lit top edge over a grey body
    c.fillStyle = '#707070'; c.fillRect(cx - 6, top + 25, 12, 3)
    c.fillStyle = '#a0a0a0'; c.fillRect(cx - 6, top + 25, 12, 1)
}

// #11245 gap 5: blade palettes per tier — the wooden sword's duller steel,
// the white sword's bright blade, the magical sword's pale blue. The gold
// crossguard family is shared; only the blade changes. No assets.
const BLADE = { 1: ['#d0d0d0', '#909090'], 2: ['#f8f8f8', '#b8b8b8'], 3: ['#a8d8f8', '#68a8d8'] }

// #11245 gap 5: a blade planted point-up in its shrine tile — white sword on
// the lake's east shore, magical sword under the graveyard's west
// gravestone. A white glint walks the blade every ~1.7s so the shrine reads
// as "take me" at a glance. Gone the moment the tier is taken.
function drawSwordShrine(c, cx, cy, tier, t) {
    const [blade, edge] = BLADE[tier] || BLADE[2]
    const top = cy - 9
    c.fillStyle = blade; c.fillRect(cx - 1, top, 3, 10)         // blade, point up
    c.fillStyle = edge; c.fillRect(cx + 1, top, 1, 10)          // shaded edge
    c.fillStyle = '#f8d800'; c.fillRect(cx - 4, top + 10, 9, 2) // crossguard
    c.fillStyle = '#583018'; c.fillRect(cx - 1, top + 12, 3, 3) // grip
    c.fillStyle = '#f8d800'; c.fillRect(cx - 2, top + 15, 5, 1) // pommel
    const gy = top + ((t >> 3) % 10)
    c.fillStyle = '#ffffff'; c.fillRect(cx - 1, gy, 1, 2)       // walking glint
}

function drawSwordIcon(ctx, x, y, dim, tier = 1) {
    // #10032: the "not yet" state was #585858/#404040 on black — ~3:1, an
    // unreadable smudge at 7-8px. Lifted to a legible grey family so the
    // quest-state row reads; still visibly colder than the acquired white/gold.
    // #11245 gap 5: an acquired icon wears its tier's blade palette.
    const [lite, edge] = dim ? ['#a0a0a0', '#707070'] : (BLADE[tier] || BLADE[1])
    const gold = dim ? '#a0a0a0' : '#f8d800'
    const grip = dim ? '#707070' : '#583018'
    ctx.fillStyle = lite; ctx.fillRect(x + 2, y - 1, 1, 1) // tapered tip
    ctx.fillStyle = lite; ctx.fillRect(x + 1, y, 3, 6) // blade
    ctx.fillStyle = edge; ctx.fillRect(x + 3, y, 1, 6) // shaded right edge
    ctx.fillStyle = gold; ctx.fillRect(x, y + 6, 6, 2) // crossguard
    ctx.fillStyle = grip; ctx.fillRect(x + 2, y + 8, 1, 3) // grip
    ctx.fillStyle = gold; ctx.fillRect(x + 1, y + 11, 3, 1) // pommel
}

// #4524: the shell chrome pills (ARCADE/FEEDBACK left, PAUSE/PADS/WATCH right)
// park ON this band, so the band's left/right edges are inert black — the
// painted content lives in the pill-clear center column at the top and in the
// full-width second row below (the one region no pill reaches on a short
// viewport). Attract/gameover/win draw no HUD at all.
function drawHud(ctx, s) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, HUD)
    ctx.font = '8px monospace'
    // Row A (y 4..26): LIFE hearts + RUPEE + BOMB — the center column.
    ctx.fillStyle = '#f8f8f8'
    ctx.fillText('LIFE', 52, 13)
    for (let i = 0; i < Math.ceil(s.maxHearts / 2); i++) {
        drawHeart(ctx, 84 + i * 11, 5, s.hearts - i * 2)
    }
    // #8839 item 4: icon-driven status bar — the RUPEE/BOMB words are gone
    // (RUPEE was a singular non-word); the gem and bomb glyphs carry the
    // meaning the way the NES bar does, with the count beside each.
    drawGem(ctx, 122, 17)
    ctx.fillStyle = '#f8f8f8'; ctx.fillText(String(s.rupees), 131, 25)
    drawBombIcon(ctx, 152, 17, s.tick)
    ctx.fillStyle = '#f8f8f8'; ctx.fillText(String(s.bombs), 161, 25)
    // #6946: the pink RING bar is gone — no game rule ever fed it.
    // Row B (y 34..60): MAP + minimap (left), screen name (center-left), flags
    // (right) — full width, clear of every pill on every viewport.
    ctx.fillStyle = '#f8f8f8'; ctx.font = '8px monospace'
    ctx.fillText('MAP', 6, 42)
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const cur = s.scr === `${c},${r}`
        ctx.fillStyle = cur ? '#f8d800' : '#585858'
        ctx.fillRect(34 + c * 8, 36 + r * 6, 6, 4)
    }
    const it = s.scr
    if (it.startsWith('D') || it.startsWith('CAVE') || it === 'SHOP') { ctx.fillStyle = '#f85800'; ctx.fillText('INDOORS', 34, 58) }
    const scr = screenOf(s.scr)
    ctx.fillStyle = '#f8f8f8'
    ctx.font = '7px monospace'
    // #4524: right cluster stays inside the pill-clear center zone.
    // #6946: icons + plain words replace the 'BR:'/'IT:' readouts and the
    // '- - - - - -' placeholder dashes a first-time player can't parse.
    const name = ((scr.name || '').slice(0, 12))
    ctx.fillText(name, 76, 44)
    drawSwordIcon(ctx, 134, 36, !s.flags.sword, s.flags.swordTier)
    // #10032: dim quest-state text lifted out of the ~3:1 smudge — legible
    // grey, still clearly the "not yet" step below the acquired #f8f8f8.
    ctx.fillStyle = s.flags.sword ? '#f8f8f8' : '#a0a0a0'
    // #11245 gap 5: the HUD row names the blade you carry — the original's
    // three swords had three names, and "MASTER SWORD" for a wooden blade
    // read wrong.
    const SWORD_NAME = { 1: 'WOODEN SWORD', 2: 'WHITE SWORD', 3: 'MAGICAL SWORD' }
    ctx.fillText(SWORD_NAME[s.flags.swordTier] || 'NO SWORD', 144, 44)
    if (s.flags.bombsTaken || s.flags.bought) {
        drawBombIcon(ctx, 134, 48, s.tick)
        ctx.fillStyle = '#f8f8f8'; ctx.fillText('BOMB', 144, 55)
    } else if (s.flags.bow) {
        // #11245: the bow takes the item slot when bombs aren't carried — the
        // progression item wins the slot, the bow still reads on the bar.
        drawBowIcon(ctx, 134, 49)
        ctx.fillStyle = '#f8f8f8'; ctx.fillText('BOW', 144, 55)
    } else if (s.flags.candle) {
        // #11245: the blue candle joins the slot chain — a two-tone flame, the
        // same idiom the flying flame wears. Original to this game.
        ctx.fillStyle = '#f85800'; ctx.fillRect(134, 49, 6, 7)
        ctx.fillStyle = '#f8d800'; ctx.fillRect(135, 50 + ((s.tick >> 4) % 2), 4, 4)
        ctx.fillStyle = '#f8f8f8'; ctx.fillText('CANDLE', 144, 55)
    } else if (s.flags.recorder) {
        // #11245: the recorder joins the slot chain last — a gold whistle on
        // the grass, the same idiom the field draw wears. Original to this game.
        ctx.fillStyle = '#c8a038'; ctx.fillRect(133, 50, 9, 3)
        ctx.fillStyle = '#f8d800'; ctx.fillRect(133, 50, 2, 3)
        ctx.fillStyle = '#f8f8f8'; ctx.fillText('REC', 144, 55)
    } else if (s.flags.raft) {
        // #11245: the raft joins the slot chain after the recorder — a plank
        // hull on the water, the same idiom the sailing draw wears. Original to
        // this game.
        ctx.fillStyle = '#a85000'; ctx.fillRect(133, 51, 9, 3)
        ctx.fillStyle = '#c8a038'; ctx.fillRect(133, 50, 9, 1)
        ctx.fillStyle = '#f8f8f8'; ctx.fillText('RAFT', 144, 55)
    } else if (s.flags.boomerang) {
        // #11245: the boomerang closes the slot chain — a crescent of two
        // tones, the same idiom the flight draw wears. Original to this game.
        ctx.fillStyle = '#c88850'; ctx.fillRect(133, 49, 3, 8)
        ctx.fillStyle = '#f8d800'; ctx.fillRect(136, 50, 3, 6)
        ctx.fillStyle = '#f8f8f8'; ctx.fillText('BOOM', 144, 55)
    } else if (s.flags.ladder) {
        // #11245 gap 5: the ladder joins the slot chain after the boomerang —
        // two rails with rungs, the same idiom the field draw wears. Original
        // to this game.
        ctx.fillStyle = '#a85000'; ctx.fillRect(133, 49, 2, 8); ctx.fillRect(138, 49, 2, 8)
        ctx.fillStyle = '#c8a038'; ctx.fillRect(133, 51, 7, 1); ctx.fillRect(133, 54, 7, 1)
        ctx.fillStyle = '#f8f8f8'; ctx.fillText('LADDER', 144, 55)
    } else {
        ctx.fillStyle = '#a0a0a0'; ctx.fillText('NO ITEMS', 134, 55)
    }
}

export default function Zelda() {
    const canvasRef = useRef(null)
    const gameRef = useRef(null)
    const stateRef = useRef({ screen: 'attract' })
    const keysRef = useRef({})
    const pausedRef = useRef(false)
    const [paused, setPaused] = useState(false)
    const [screen, setScreen] = useState('attract')
    const [watching, setWatching] = useState(false) // #1637 WATCH: planner.js drives the quest
    const watchingRef = useRef(false)

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = false
        const game = makeGame()
        gameRef.current = game
        const g = game
        const keys = keysRef.current
        let raf = 0
        let acc = 0
        let last = performance.now()
        let wipe = 0
        const killFx = [] // #13559: transient death effects, presentation only — sim.js untouched
        let msg = null
        let bedKind = null // #11245 gap 6: the screen kind whose bed is playing; null = silence
        let watcher = null // #1637 the seated planner (planner.js — the route zeldacheck wins with)
        // #11245 gap 7: the attract demo — a SECOND quest instance the seated
        // planner drives behind the title (ART.md rule 6: the attract shows the
        // game off, not a static title). The real g stays untouched; the demo
        // is silent (events dropped) and resets on win/death/route-end.
        let demoG = makeGame()
        let demoWatcher = makePlanner()
        const go = (scr) => { stateRef.current.screen = scr; setScreen(scr) }

        const sfx = (evs) => {
            for (const ev of evs) {
                if (ev.e === 'swing') audioController.playSweep(880, 1600, 0.06, 'square', 0.05)
                if (ev.e === 'empty') audioController.playTone(150, 0.05, 'square', 0.05) // #6946: dull thud — A is heard even before the sword
                if (ev.e === 'hurt') audioController.playSweep(300, 90, 0.25, 'sawtooth', 0.1)
                if (ev.e === 'wake') audioController.playSweep(392, 784, 0.35, 'triangle', 0.08) // #11212: wake-at-home chime — death is a setback, not the end
                if (ev.e === 'kill') { audioController.playNoise(0.1, 0.12); killFx.push({ x: ev.x, y: ev.y, t: 0, col: E_COL[ev.type] || '#f8d878', w: ev.type === 'aquamentus' ? 24 : 12, h: ev.type === 'aquamentus' ? 20 : 13 }) } // #13559: the kill gets an impact — a white strobe, then shards (ART.md bar 5)
                if (ev.e === 'rupee') audioController.playTone(1320, 0.06, 'square', 0.08)
                if (ev.e === 'heart') audioController.playSweep(660, 990, 0.1, 'square', 0.08)
                if (ev.e === 'key') audioController.playSweep(660, 1320, 0.12, 'square', 0.08) // #11282: the key joins the purse — brighter than a rupee, it is progress
                if (ev.e === 'keyuse') audioController.playTone(1568, 0.06, 'square', 0.07) // #11282: the lock turns — a bright click, then the door is history
                if (ev.e === 'secret' || ev.e === 'boom') audioController.playNoise(0.35, 0.2)
                if (ev.e === 'ding') audioController.playTone(1760, 0.04, 'triangle', 0.08)
                if (ev.e === 'give') audioController.playSweep(523, 1046, 0.3, 'square', 0.09)
                if (ev.e === 'buy') audioController.playTone(990, 0.08, 'square', 0.08)
                if (ev.e === 'buyfail') audioController.playTone(110, 0.09, 'square', 0.06) // #6981: duller and heavier than `empty` — the merchant's no, not a whiff
                if (ev.e === 'candle') audioController.playSweep(220, 660, 0.12, 'sawtooth', 0.07) // #11245: the candle strikes — a rising whoosh, fire waking up
                if (ev.e === 'burn') audioController.playNoise(0.25, 0.16) // #11245: the tree eats the flame — a dry crackle, then the staircase is history
                if (ev.e === 'ehit') audioController.playTone(196, 0.03, 'square', 0.035) // #6981: short tick — the sword connected, not a kill
                if (ev.e === 'pot') audioController.playNoise(0.06, 0.1) // #6981: ceramic snap
                if (ev.e === 'bomb') audioController.playTone(85, 0.1, 'triangle', 0.09) // #6981: the drop thud; `boom` is the blast
                if (ev.e === 'push') audioController.playNoise(0.07, 0.035) // #6981: quiet scrape of a block across the floor
                if (ev.e === 'switch') audioController.playSweep(330, 660, 0.07, 'square', 0.05) // #6981: click — something opened
                if (ev.e === 'shoot') audioController.playSweep(600, 350, 0.06, 'square', 0.03) // #6981: quiet — shooters are frequent, the shot is not the threat
                if (ev.e === 'bowshot') audioController.playSweep(1400, 500, 0.07, 'square', 0.05) // #11245: the string's snap — a short bright fall, distinct from an enemy's shoot
                if (ev.e === 'throw') audioController.playSweep(700, 300, 0.09, 'triangle', 0.05) // #11245: the boomerang leaves the hand — a short airy fall, softer than the swing
                if (ev.e === 'fireball') audioController.playSweep(950, 380, 0.16, 'sawtooth', 0.07) // #6981: the boss volley — the core threat, audibly so
                if (ev.e === 'talk') audioController.playTone(988, 0.03, 'square', 0.04) // #6981: page blip per line, the original's text beep
                if (ev.e === 'talkStart') audioController.playTone(740, 0.05, 'square', 0.06)
                if (ev.e === 'wipe' || ev.e === 'caveOut') { if (ev.e === 'wipe') wipe = 36; audioController.playSweep(900, 200, 0.2, 'triangle', 0.06) } // #6981: caveOut joins the wipe sweep — same transition, sound only, no flash change
                if (ev.e === 'warp') audioController.playSweep(260, 1400, 0.35, 'triangle', 0.05) // #11245: the whirlwind's rise — a long bright climb under the wipe
                if (ev.e === 'warpfail') audioController.playTone(196, 0.09, 'square', 0.03) // #11245: the song plays, the whirlwind does not come
                if (ev.e === 'bossdown') audioController.playNoise(0.6, 0.25)
                if (ev.e === 'container') audioController.playSweep(440, 1320, 0.4, 'square', 0.1)
                if (ev.e === 'triforce') audioController.playSweep(260, 2100, 0.8, 'square', 0.12)
                if (ev.e === 'die') audioController.playSweep(400, 40, 0.7, 'sawtooth', 0.15)
            }
        }

        const frame = (now) => {
            raf = requestAnimationFrame(frame)
            const st = stateRef.current
            if (pausedRef.current) { draw(ctx, g, st, game.tick); last = now; return }
            acc += Math.min(now - last, 250); last = now
            while (acc >= 1000 / 60) {
                acc -= 1000 / 60
                g.tick++
                if (st.screen === 'play') {
                    const s = keys
                    const before = g.events.length
                    let inp = { u: !!s.ArrowUp, d: !!s.ArrowDown, l: !!s.ArrowLeft, r: !!s.ArrowRight, a: !!s.KeyZ || !!s.Space, b: !!s.KeyX || !!s.KeyB, c: !!s.KeyC, e: !!s.KeyV, rec: !!s.KeyR, g: !!s.KeyG } // #11245: C is the bow's face button; #11245: E (KeyV) is the candle's — the fourth pad action; #11245: R (KeyR) is the recorder's — the fifth; #11245: G (KeyG) is the boomerang's — the sixth
                    if (watchingRef.current && watcher) {
                        if (watcher.done()) { // #1637 the guide ran out of proven route — honest handback
                            watchingRef.current = false; setWatching(false); watcher = null; playWatchStop()
                        } else inp = watcher.decide(g)
                    }
                    // step() drains and RETURNS the events (sim.js drain()) — the
                    // old `sfx(g.events.splice(0))` spliced an already-empty array,
                    // so every sfx below was dead code at runtime (#13559 audit).
                    sfx(step(g, inp))
                    void before
                    if (g.end === 'dead') { go('gameover'); st.t = 0 }
                    if (g.end === 'win') { go('win') }
                    if (g.end && watchingRef.current) { watchingRef.current = false; setWatching(false); watcher = null } // #1637 the quest ends in your hands
                } else if (st.screen === 'gameover') {
                    st.t = (st.t || 0) + 1
                    if (st.t > 180) { Object.assign(g, makeGame()); g.tick = game.tick; watcher = null; go('attract') }
                } else if (st.screen === 'attract') {
                    // #11245 gap 7: the demo quest runs while the title waits —
                    // the same proven tick stream WATCH seats, on its own instance.
                    if (demoG.end || demoWatcher.done()) { demoG = makeGame(); demoWatcher = makePlanner() }
                    else { step(demoG, demoWatcher.decide(demoG)); demoG.events.length = 0 }
                }
                void msg
            }
            // #11245 gap 6: the bed follows the screen kind — the overworld (and
            // the safe caves nested in it) keeps the pastoral bed, LEVEL-1's halls
            // get the dungeon's. startMusic no-ops on the same track; the kind
            // guard just keeps the intent readable. Off play, the bed goes quiet.
            if (st.screen === 'play') {
                const kind = screenOf(g.scr).kind
                if (kind !== bedKind) { bedKind = kind; audioController.startMusic(trackFor(kind)) }
            } else if (bedKind) { bedKind = null; audioController.stopMusic() }
            draw(ctx, g, st, game.tick)
        }

        // The scene under the top HUD band — same pixels in play, attract,
        // gameover and win (attract/gameover draw it dimmed, not black).
        // #4524: a local clock keeps the scene alive behind the title —
        // #11245 gap 7: in attract that scene is the live demo quest, in
        // gameover/win it is the frozen frame of the real run.
        const drawScene = (c, g, st, t) => {
            const scr = screenOf(g.scr)
            c.save(); c.translate(0, HUD) // #3132: scene renders under the top HUD band
            for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
                drawTile(c, scr.rows[r][cc], cc * TILE, r * TILE, scr.kind, t, cc, r, scr, g)
            }
            if (scr.blocksState !== false) { for (const b of g.blocks) { c.fillStyle = '#885030'; c.fillRect(b.c * TILE + 1, b.r * TILE + 1, 14, 14); c.fillStyle = '#583018'; c.fillRect(b.c * TILE + 4, b.r * TILE + 4, 8, 8) } }
            for (const p of g.pots) if (!p.smashed) { c.fillStyle = '#c86818'; c.fillRect(p.c * TILE + 3, p.r * TILE + 2, 10, 13); c.fillStyle = '#783808'; c.fillRect(p.c * TILE + 5, p.r * TILE + 4, 6, 3) }
            for (const it of g.items) drawItem(c, it, t)
            // #11245 gap 5: the world's two blade shrines — white sword on the
            // lake's east shore, magical sword under the graveyard's west
            // gravestone. Drawn under the cast; gone once the tier is taken.
            for (const pl of SWORD_PLACES) {
                if (pl.scr !== g.scr || g.flags.swordTier >= pl.tier) continue
                drawSwordShrine(c, pl.c * TILE + 8, pl.r * TILE + 8, pl.tier, t)
            }
            // #11245: the recorder waits in the graveyard's northeast field —
            // a small gold whistle on the grass, gone once the take lands.
            if (RECORDER_PLACE.scr === g.scr && !g.flags.recorder) {
                const rx = RECORDER_PLACE.c * TILE + 8; const ry = RECORDER_PLACE.r * TILE + 8
                c.fillStyle = '#c8a038'; c.fillRect(rx - 6, ry - 1, 12, 3)       // the whistle's body
                c.fillStyle = '#f8d800'; c.fillRect(rx - 6, ry - 1, 3, 3)        // the mouthpiece
                c.fillStyle = '#583018'; c.fillRect(rx - 1, ry, 1, 1); c.fillRect(rx + 2, ry, 1, 1) // finger holes
                if ((t >> 4) % 2 === 0) { c.fillStyle = '#f8f8f8'; c.fillRect(rx + 4, ry - 3, 2, 2) } // a glint
            }
            // #11245: the raft waits on LAKE SHORE's south bank — a small plank
            // hull at the water's edge, gone once the take lands. The same
            // vocabulary the sailing hull and the HUD slot wear.
            if (RAFT_PLACE.scr === g.scr && !g.flags.raft) {
                const ax = RAFT_PLACE.c * TILE + 8; const ay = RAFT_PLACE.r * TILE + 8
                c.fillStyle = '#a85000'; c.fillRect(ax - 7, ay - 2, 14, 4)       // the hull
                c.fillStyle = '#c8a038'; c.fillRect(ax - 7, ay - 2, 14, 1)       // the lit plank edge
                c.fillStyle = '#583018'; c.fillRect(ax - 4, ay, 2, 2); c.fillRect(ax + 2, ay, 2, 2) // plank seams
                if ((t >> 4) % 2 === 0) { c.fillStyle = '#f8f8f8'; c.fillRect(ax + 5, ay - 4, 2, 2) } // a glint
            }
            // #11245: the boomerang waits on D1's open south corridor — a small
            // two-tone crescent on the grass, gone once the take lands. The
            // same vocabulary the HUD slot and the flight draw wear.
            if (BOOMERANG_PLACE.scr === g.scr && !g.flags.boomerang) {
                const ox = BOOMERANG_PLACE.c * TILE + 8; const oy = BOOMERANG_PLACE.r * TILE + 8
                c.fillStyle = '#c88850'; c.fillRect(ox - 6, oy - 3, 4, 7)       // the outer arm
                c.fillStyle = '#f8d800'; c.fillRect(ox - 2, oy - 1, 7, 3)       // the inner arm
                if ((t >> 4) % 2 === 0) { c.fillStyle = '#f8f8f8'; c.fillRect(ox + 3, oy - 5, 2, 2) } // a glint
            }
            // #11245 gap 5: the ladder waits on TEKTITE FLATS' open field — a
            // small wooden ladder leaning on the grass, gone once the take
            // lands. The same vocabulary the HUD slot wears.
            if (LADDER_PLACE.scr === g.scr && !g.flags.ladder) {
                const lx = LADDER_PLACE.c * TILE + 8; const ly = LADDER_PLACE.r * TILE + 8
                c.fillStyle = '#a85000'; c.fillRect(lx - 5, ly - 6, 2, 13); c.fillRect(lx + 3, ly - 6, 2, 13) // the rails
                c.fillStyle = '#c8a038'; c.fillRect(lx - 5, ly - 3, 10, 2); c.fillRect(lx - 5, ly + 2, 10, 2) // the rungs
                if ((t >> 4) % 2 === 0) { c.fillStyle = '#f8f8f8'; c.fillRect(lx + 4, ly - 7, 2, 2) } // a glint
            }
            for (const e of g.enemies) drawEnemy(c, e, t)
            // #13559 rung 7: the kill has an impact. The cabinet's enemies popped
            // off the screen with nothing but a noise burst (ART.md bar 5: flash
            // and a death animation). Presentation only — a transient list fed by
            // the kill event: a white strobe of the enemy's block for five ticks,
            // then hard 2px shards fly out on the diagonals, one pixel per tick.
            // NES vocabulary — no glow, no alpha, no particle system (#11245's
            // law holds: blocky is the idiom, not a miss).
            for (let i = killFx.length - 1; i >= 0; i--) {
                const f = killFx[i]
                f.t++
                const cx = f.x + f.w / 2; const cy = f.y + f.h / 2
                if (f.t <= 5) {
                    if (f.t % 2) { // the strobe: white block, the enemy's colour kept as its core
                        c.fillStyle = '#f8f8f8'; c.fillRect(f.x - 1, f.y - 1, f.w + 2, f.h + 2)
                        c.fillStyle = f.col; c.fillRect(f.x + 1, f.y + 1, f.w - 2, f.h - 2)
                    }
                } else {
                    const d = f.t - 5
                    c.fillStyle = f.col
                    c.fillRect(cx - 1 - d, cy - 1 - d, 2, 2); c.fillRect(cx + d, cy - 1 - d, 2, 2)
                    c.fillRect(cx - 1 - d, cy + d, 2, 2); c.fillRect(cx + d, cy + d, 2, 2)
                    c.fillStyle = '#f8f8f8'
                    c.fillRect(cx, cy - 3 - d, 2, 2); c.fillRect(cx, cy + 3 + d, 2, 2)
                }
                if (f.t >= 14) killFx.splice(i, 1)
            }
            for (const q of g.shots) drawShot(c, q)
            if (g.bomb) { c.fillStyle = t % 12 < 6 ? '#e8e8e8' : '#a0a0a0'; c.beginPath(); c.arc(g.bomb.x, g.bomb.y, 5, 0, 7); c.fill(); c.fillStyle = '#f85800'; c.fillRect(g.bomb.x - 1, g.bomb.y - 8, 2, 3) }
            // #6946: the sword waits in the ground below the old man until it
            // is taken — the cave stops showing it the moment the gift lands.
            if (scr.talk && scr.talk.gives === 'sword' && !g.flags.swordTaken) {
                const sx = scr.talk.at[0] * TILE + 8; const sy = (scr.talk.at[1] + 1) * TILE + 1
                c.fillStyle = '#f8f8f8'; c.fillRect(sx - 1, sy, 3, 9)        // blade, point down
                c.fillStyle = '#f8d800'; c.fillRect(sx - 4, sy + 8, 9, 2)    // crossguard
                c.fillStyle = '#583018'; c.fillRect(sx - 1, sy + 10, 3, 4)   // grip
            }
            // #11245: sailing — with the raft, Link crosses water tiles; a plank
            // hull rides under his boots so the raft reads as a vehicle, not a
            // walk-on-water bug. Drawn before him: the boots cap the hull's edge.
            if (g.flags.raft && at(scr, Math.floor((g.px + 8) / TILE), Math.floor((g.py + 10) / TILE)) === 'W') {
                const hx = Math.round(g.px) + 8; const hy = Math.round(g.py) + 15
                c.fillStyle = '#a85000'; c.fillRect(hx - 9, hy, 18, 4)        // the hull
                c.fillStyle = '#c8a038'; c.fillRect(hx - 9, hy, 18, 1)        // the lit plank edge
                c.fillStyle = '#583018'; c.fillRect(hx - 6, hy + 2, 2, 2); c.fillRect(hx + 4, hy + 2, 2, 2) // plank seams
            }
            drawLink(c, g)
            if (g.talk) {
                c.fillStyle = '#f8d800'; c.font = 'bold 9px monospace'
                c.fillText(g.talk.lines[Math.min(g.talk.i, g.talk.lines.length - 1)] || '', 24, PLAY_H - 20)
                c.fillStyle = '#f8f8f8'; c.fillText((g.talk.who === 'old' ? 'OLD MAN' : 'MERCHANT') + ':', 24, PLAY_H - 32)
                // #6946: blinking A prompt — the talk only advances on A, and
                // the first-time pass sat on line one with no hint.
                if ((t >> 4) % 2 === 0) {
                    c.font = 'bold 8px monospace'; c.fillStyle = '#f8d800'
                    c.fillText('PRESS Z / A', 24, PLAY_H - 8)
                }
            }
            // #6946: the sword-get moment — a banner while the raise plays.
            // #11245: the bow-get moment banners the same way (gotWhat picks).
            if (g.gotT > 0 && (g.flags.sword || g.flags.bow || g.flags.recorder || g.flags.raft || g.flags.boomerang || g.flags.ladder)) {
                const msg = g.gotWhat === 'bow' ? 'YOU GOT THE BOW!' : g.gotWhat === 'recorder' ? 'YOU GOT THE RECORDER!' : g.gotWhat === 'raft' ? 'YOU GOT THE RAFT!' : g.gotWhat === 'boomerang' ? 'YOU GOT THE BOOMERANG!' : g.gotWhat === 'ladder' ? 'YOU GOT THE LADDER!' : 'YOU GOT THE SWORD!'
                c.font = 'bold 9px monospace'; c.textAlign = 'center'
                c.fillStyle = '#000'; c.fillText(msg, W / 2 + 1, 41)
                c.fillStyle = (t >> 3) % 2 ? '#f8d800' : '#f8f8f8'; c.fillText(msg, W / 2, 40)
                c.textAlign = 'left'
            }
            if (wipe > 0) {
                wipe--
                const p = 1 - Math.abs(wipe - 18) / 18
                c.fillStyle = '#000'
                for (let i = 0; i < 8; i++) { const bh = (PLAY_H / 8); const h2 = i % 2 ? p * bh : (1 - p) * bh; c.fillRect(i * (W / 8), 0, W / 8, h2) }
            }
            c.restore() // end of the #3132 scene translate — HUD + attract text stay screen-fixed
        }

        const draw = (c, g, st, t) => {
            c.fillStyle = '#000'; c.fillRect(0, 0, W, H)
            if (st.screen === 'attract' || st.screen === 'gameover' || st.screen === 'win') {
                // #4524: the game off, not a void — a dimmed frame behind
                const at = (st.at || 0) + 1; st.at = at
                // #11245 gap 7: during attract the DEMO QUEST frame plays behind
                // the title (the seated planner drives its own instance — ART.md
                // rule 6: the attract shows the game off). gameover/win keep the
                // frozen real frame. The demo's dim is a shade lighter: the game
                // must read as playing, not hidden.
                drawScene(c, st.screen === 'attract' ? demoG : g, st, at)
                c.fillStyle = st.screen === 'attract' ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.66)'
                c.fillRect(0, 0, W, H)
                // #11245 gap 7: the original sword-in-stone emblem rides the top
                // band's pill-clear center column, above the title text.
                if (st.screen === 'attract') drawTitleEmblem(c, at)
                c.textAlign = 'center'
                c.fillStyle = '#f8d800'; c.font = 'bold 20px monospace'
                c.fillText('THE LEGEND OF', W / 2, 70)
                c.fillText('Z E L D A', W / 2, 96)
                c.fillStyle = '#f8f8f8'; c.font = '8px monospace'
                c.fillText('HYRULE DEMO  -  FAN TRIBUTE', W / 2, 120)
                // #5374 art pass: the prompt rides the top band (canvas y~44,
                // above the title) so it never lands under the bottom-anchored
                // DOM WATCH pill + hint stack (canvas y~145+ on the tightest
                // landscape viewport), nor on the subtitle (y=120).
                if (st.screen === 'attract' && (at >> 5) % 2) { c.fillText('PRESS ANY KEY', W / 2, 44) }
                if (st.screen === 'gameover') { c.fillStyle = '#f80000'; c.fillText('GAME OVER', W / 2, 150) }
                if (st.screen === 'win') {
                    c.fillStyle = '#f8d800'; c.fillText('YOU GOT THE TRIFORCE', W / 2, 140)
                    c.fillStyle = '#f8f8f8'; c.fillText('PEACE RETURNS TO HYRULE', W / 2, 158)
                }
                c.textAlign = 'left'
                return
            }
            drawScene(c, g, st, t)
            drawHud(c, g)
        }

        const kd = (e) => {
            const st = stateRef.current
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
            const code = e.shiftKey && e.code === 'Slash' ? 'Question' : e.code
            if (code === 'Question') { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); return }
            if (st.screen === 'attract') { audioController.unlock && audioController.unlock(); go('play'); return }
            if (st.screen === 'win' || st.screen === 'gameover') { watcher = null; go('attract'); return }
            // #1637 WATCH: Y seats planner.js at any live quest state (it re-decides
            // every tick); any driving key takes over; Y re-seats from the same phase.
            if (isWatchKey(e)) {
                if (watchingRef.current) { watchingRef.current = false; setWatching(false); playWatchStop() }
                else if (!g.end) {
                    if (!watcher) watcher = makePlanner() // keep the phase on re-seat — watch from HERE
                    watchingRef.current = true; setWatching(true); playWatchStart()
                }
                return
            }
            if (watchingRef.current && isTakeoverKey(e)) { watchingRef.current = false; setWatching(false); playWatchStop() }
            keys[e.code] = true
        }
        const ku = (e) => { keys[e.code] = false }
        window.addEventListener('keydown', kd)
        window.addEventListener('keyup', ku)
        raf = requestAnimationFrame(frame)
        window.__zeldaTest = { game: () => gameRef.current, screen: () => stateRef.current.screen, paused: () => pausedRef.current, keys, press: (k) => { keys[k] = true; setTimeout(() => { keys[k] = false }, 120) } }
        window.__zeldaTest.watching = () => watchingRef.current // #1637 WATCH probes
        window.__zeldaTest.watchSfx = watchSfxLog
        window.__zeldaTest.probe = () => ({ tick: g.tick, px: g.px, py: g.py, scr: g.scr, screen: stateRef.current.screen, end: g.end, rupees: g.rupees, keys: g.keys, keyDoor: g.flags.keyDoor, bow: g.flags.bow, arrows: g.flags.arrows, candle: g.flags.candle, burnt: g.flags.burnt, recorder: g.flags.recorder, raft: g.flags.raft, boomerang: g.flags.boomerang, ladder: g.flags.ladder, items: g.items.map((i) => i.kind), swings: g.ledger.swings, kills: Object.values(g.ledger.kills).reduce((n, v) => n + v, 0) }) // #11282: keys + the key door join the probe; #11245: the bow + arrows join; #11245: the candle + the burnt tree join; #11245: the raft joins; #11245: the boomerang joins; #11245 gap 5: the ladder joins
        window.__zeldaTest.demo = () => ({ tick: demoG.tick, scr: demoG.scr, end: demoG.end, px: demoG.px, py: demoG.py }) // #11245 gap 7: the attract demo's own clock
        // #1473: production-safe feedback state, every build. Zelda's sim (sim.js/
        // world.js) is audited zero-Math.random — every screen, enemy script and
        // drop is authored in tables, so there is no per-run seed to report. The
        // gameover restart mutates the live object (Object.assign(g, makeGame()))
        // while keeping the global tick, so tick identifies the whole session;
        // score is rupees collected (ledger, monotonic). Seedless:
        // {tick,score,done,screen,triforce}.
        exposeFeedbackState(() => ({ tick: g.tick, score: g.ledger.rupeeGot, done: g.end != null, screen: g.scr, triforce: g.flags.triforce }))

        return () => { unexposeFeedbackState(); audioController.stopMusic(); cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); delete window.__zeldaTest }
    }, [])

    return (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-black select-none overflow-hidden" style={{ touchAction: 'none' }}>
            {/* art pass (#3870): the shell contract is "native resolution, CSS-scaled to
                fit" — the canvas used to render at its natural 256x240 and float in a
                black void on every wide screen. Fit it like BlobBattle/QBert do: fill the
                viewport (16px side margin, 64px bottom for the pad zone) at the exact
                256:240 aspect, crisp nearest-neighbour, never bend the game. */}
            <canvas ref={canvasRef} width={W} height={H} className="block"
                style={{ imageRendering: 'pixelated', width: `min(calc(100vw - 16px), calc((100svh - 64px) * ${W / H}))`, height: 'auto' }} />

            {/* #1637 WATCH — the planner walks the quest; any input takes over.
                (pill first in the DOM, #1637: the phone contract wants its window
                clear of the attract block's bottom anchor; z-index keeps the look) */}
            {screen === 'play' && watching && <WatchToast className="absolute z-50" />}
            {screen === 'play' && !paused && (
                <div className="absolute z-50 pointer-events-auto" style={{ top: 'calc(4.75rem + var(--sat, 0px))', right: 'calc(0.75rem + var(--sar, 0px))' }}>
                    <WatchButton on={watching} />
                </div>
            )}

            {/* #1656 — the forgotten-how-to-play tap: start AND watch, one button.
                The route hint rides the same bottom-anchored wrapper as the pill
                (house pattern, BubbleBobble) instead of the canvas, so it never
                lands under the pill — 24% is the gate-pinned clear-band anchor
                and the hint is 11px of real text, not a tiny in-canvas line. */}
            {screen === 'attract' && (
                <div className="absolute z-[70] left-0 right-0 flex flex-col items-center gap-2 pointer-events-none" style={{ bottom: '24%' }}>
                    <span className="text-emerald-200/70 font-mono text-[11px] tracking-widest">{WATCH_ATTRACT_HINT}</span>
                    <AttractWatchButton />
                </div>
            )}
            {/* #13132: the stick zone was invisible at rest on the black band —
                the well floors the thumb's rest anchor in the BOARD's own
                greens (GRASS #60b050 ring, dark-grass well so the white ring
                and knob stay findable, the family's law) with NES hard edges,
                no arcade cyan and no soft glow. Look only; the drag law is
                unchanged. */}
            <VirtualControls visible={screen === 'play' && !paused} stickWell stickWellStyle={{ background: 'radial-gradient(circle, rgba(14,36,14,0.92) 0%, rgba(24,56,24,0.55) 62%, rgba(24,56,24,0) 100%)', border: '2px solid rgba(96,176,80,0.45)', boxShadow: 'inset 0 0 0 2px rgba(0,0,0,0.5), 0 2px 0 rgba(0,0,0,0.45)' }} secondAction={{ label: 'BOMB', code: 'KeyB' }} thirdAction={{ label: 'ARROW', code: 'KeyC' }} fourthAction={{ label: 'CANDLE', code: 'KeyV' }} fifthAction={{ label: 'REC', code: 'KeyR' }} sixthAction={{ label: 'BOOM', code: 'KeyG' }} /> {/* #11245: the bow's face button — C fires an arrow (rupee per shot); #11245: the candle — V throws the one flame per screen; #11245: the recorder — R plays the whirlwind song (face UP to warp) */}
            {paused && <PauseOverlay game={GAMES.find((x) => x.label === 'ZELDA')} onResume={() => { pausedRef.current = false; setPaused(false) }} />}
        </div>
    )
}
