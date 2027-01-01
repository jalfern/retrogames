// WHIP & CANDLE — the look of Graymount Keep's vigil halls, drawn in code.
// NES-era discipline: a fixed 256x240 cabinet, a restrained stone palette,
// 2–4 frame sprites, texture on every surface, flicker on every flame. Two
// halls share one look: the Gate Hall (ledge + floating candle + bonewright)
// and the Vigil Hall (gallery + stair strip + iron candle + Iron Knight).
// Nothing here touches the sim; paintWorld/paintHud only read gs + tick.

import {
    W, H, GROUND_Y, WALL_L, WALL_R, PLAT, SKEL_HP, KNIGHT_HP, LIVES,
    GALLERY, STAIR_BASE_X, STAIR_TOP_X, stairLine, DESCENT_TICKS, THROW_TICKS,
    NICHE, STOP_NICHE, BOSS_EXPOSED, CLOCK_TICKS, BOSS_WINDUP, BOSS_DASH_WINDUP,
    BOSS_CONVERGE, BOSS_RISE, BOSS_DEMON_WINDUP, BOSS_HP_DEMON,
    BONE_DOOR_X, CORRIDOR_PILLAR_XS, GORGON_DEAD, GORGON_HP,
} from './sim.js'

// ── palette ────────────────────────────────────────────────────────────────
const STONE_D = '#20242e'   // mortar / deepest shadow
const STONE = '#3a4150'     // brick body
const STONE_L = '#4b5364'   // brick highlight
const STONE_H = '#5f6a7e'   // ledge top / brightest stone
const FLOOR = '#2a303c'
const FLOOR_L = '#343b4a'   // floor slab tone, lit half
const FLOOR_D = '#232834'   // floor slab tone, sunk half
const NIGHT = '#0a0e20'     // window night
const MOON = '#c8d4e8'
const FLAME_A = '#f8d800'
const FLAME_B = '#f8a800'
const FLAME_C = '#f85800'
const WAX = '#f0e6d2'
const CURSE = '#a058e0'
const CURSE_D = '#5828a0'
const HEART_R = '#f83600'
const HEART_L = '#f87858'
const SKIN = '#e8b088'
const HAIR = '#7a4420'
const TUNIC = '#4458b8'
const TUNIC_D = '#2a3470'
const BOOT = '#6b3a20'
const BELT = '#8a5a30'
const SASH = '#8e2430'     // the keeper's sash — oxblood leather: reads against
const SASH_D = '#5c1620'   // stone, oak door and blue tunic alike (ART.md rule 2)
const WOOD = '#7a4a28'      // the keeper's door — oak planks (warm hall)
const WOOD_D = '#4e3018'    // plank shadow
const WOOD_L = '#9a6438'    // plank highlight
const BONE = '#e8e0c8'
const BONE_D = '#b0a888'
const EYE = '#44ddcc'
const AXE_W = '#c8c8d8'
const AXE_H = '#8a5a30'
const WHIP = '#c89050'
const TIER_C = ['#c89050', '#f8d878', '#d070f8']  // tap / hold / full
const IRON = '#787888'      // the Iron Knight's plate
const IRON_L = '#b8b8c8'    // plate highlight
const IRON_D = '#3a3a4a'    // plate shadow / joints
const VISOR = '#f83600'     // the slit's ember
const SAND = '#f8d070'      // hourglass sand — the gold of spent time
const SAND_D = '#b8863c'    // sand in shadow
const AMBER = '#f8a038'     // the clock's first alarm — sand turning on its keeper
const ALARM_D = '#7c2828'   // the alarm's dark half — the blink's other beat
const PGLASS = '#cfe0ee'    // the hourglass's pale glass — never the curse's violet
const ORB = '#c8c8d8'       // the blessed quiver — the dagger's own steel (accent law: never sand-gold)
// the throne room (slice 6): the keep's heart gone out — ash wash, and two
// lights that belong to the Sovereign alone (look page, slice-6 addendum)
const ROBE = '#38304e'       // the veiled robe — ash with a violet undertone
const ROBE_D = '#221c32'     // robe shadow / the guarded folds
const ROBE_L = '#4e4468'     // robe highlight — the front edge catches the sconces
const HOOD_D = '#0e0a18'     // the darkness where a face goes
const CROWN = '#f8e088'      // the bare crown — paler and brighter than any sand
const CROWN_D = '#a87830'    // crown in shadow — the guarded crown
const LIGHT = '#f8ecd0'      // the emerge column: the pale light that hardens
const SHAFT = '#fff8e6'      // the unfold's core — the same pale light, near-white at its heart
const ASH = '#6a6470'        // what the king is when he crumbles
// the demon beneath the crown (#8629, stage 1): the king's vessel is spent —
// what rises wears the robe's ash deeper, horned and crown-fused, and the
// curse's violet is gone from him: the flame is his light now (the look
// page's flame law — the torch's own family, FLAME_A/B/C above).
const DEMON = '#2a2038'      // the demon's body — the robe's ash, deeper still
const DEMON_D = '#161020'    // the demon's shadow folds / the hem's tatters
const DEMON_L = '#3c3052'    // the demon's front highlight — the one sconce it catches
const HORN = '#181226'       // the horns — darker than the robe's shadow

// the item economy (#8127 stage 3): the keep's own gold — deeper and more
// struck than spent time's sand, the coin's home color in every hall. The
// accent law still holds: this gold is the keep's pay, never the curse's.
const GOLD = '#f8c848'      // the keep's coin
const GOLD_D = '#a07020'    // struck metal in shadow — the coin's rim

// the fallen's meat (#12323): the wage law's turn — every fourth coin-wage
// becomes a roast instead. Red of the chop, shadow of its underside, the
// bone still in it the corridor's own bone-white.
const MEAT = '#a85030'      // the chop's red
const MEAT_D = '#602818'    // the shadow side of the chop

// ── our own 5x5 font (every game owns its glyphs; these are ours) ─────────
const FONT_ROWS = {
    A: '01110 10001 11111 10001 10001', B: '11110 10001 11110 10001 11110',
    C: '01111 10000 10000 10000 01111', D: '11110 10001 10001 10001 11110',
    E: '11111 10000 11110 10000 11111', F: '11111 10000 11110 10000 10000',
    G: '01111 10000 10011 10001 01111', H: '10001 10001 11111 10001 10001',
    I: '11111 00100 00100 00100 11111', J: '00111 00010 00010 10010 01100',
    K: '10001 10010 11100 10010 10001', L: '10000 10000 10000 10000 11111',
    M: '10001 11011 10101 10001 10001', N: '10001 11001 10101 10011 10001',
    O: '01110 10001 10001 10001 01110', P: '11110 10001 11110 10000 10000',
    Q: '01110 10001 10101 10010 01101', R: '11110 10001 11110 10010 10001',
    S: '01111 10000 01110 00001 11110', T: '11111 00100 00100 00100 00100',
    U: '10001 10001 10001 10001 01110', V: '10001 10001 10001 01010 00100',
    W: '10001 10001 10101 11011 10001', X: '10001 01010 00100 01010 10001',
    Y: '10001 01010 00100 00100 00100', Z: '11111 00010 00100 01000 11111',
    '0': '01110 10011 10101 11001 01110', '1': '00100 01100 00100 00100 11111',
    '2': '11110 00001 01110 10000 11111', '3': '11110 00001 01110 00001 11110',
    '4': '10010 10010 11111 00010 00010', '5': '11111 10000 11110 00001 11110',
    '6': '01110 10000 11110 10001 01110', '7': '11111 00010 00100 01000 01000',
    '8': '01110 10001 01110 10001 01110', '9': '01110 10001 01111 00001 01110',
    ' ': '00000 00000 00000 00000 00000', ':': '00000 00100 00000 00100 00000',
    '-': '00000 00000 11111 00000 00000', '!': '00100 00100 00100 00000 00100',
    '.': '00000 00000 00000 00000 00100', '?': '01110 10001 00110 00000 00100',
    '/': '00001 00010 00100 01000 10000', "'": '00100 00100 00000 00000 00000',
}
const GLYPH = {}
for (const k of Object.keys(FONT_ROWS)) GLYPH[k] = FONT_ROWS[k].split(' ')

export function text5(ctx, str, x, y, color = '#fff', scale = 1) {
    ctx.fillStyle = color
    let cx = Math.round(x)
    for (const ch of String(str).toUpperCase()) {
        const glyph = GLYPH[ch] || GLYPH[' ']
        if (glyph) {
            for (let r = 0; r < 5; r++) {
                for (let c = 0; c < 5; c++) {
                    if (glyph[r][c] === '1') ctx.fillRect(cx + c * scale, Math.round(y + r * scale), scale, scale)
                }
            }
        }
        cx += 6 * scale
    }
    return cx
}

export function textWidth(str, scale = 1) {
    return String(str).length * 6 * scale - scale
}

export function textCenter(ctx, str, y, color, scale = 1) {
    return text5(ctx, str, Math.round((W - textWidth(str, scale)) / 2), y, color, scale)
}

// ── static backgrounds, cached (walls, windows, door, floor, set pieces) ──
let bg = null    // the Gate Hall (room 0)
let bg1 = null   // the Vigil Hall (room 1)
let bg2 = null   // the throne room (room 2)
let bg3 = null   // the clock room (room 3)
let bg4 = null   // the bone-pillar corridor (room 4)
let bg5 = null   // the cathedral top (room 5)

function brickHash(r, c) {
    let h = (r * 73856093) ^ (c * 19349663)
    h = (h ^ (h >> 13)) * 1274126177
    return ((h ^ (h >> 16)) >>> 0) / 4294967295
}

function newCanvas() {
    const cv = document.createElement('canvas')
    cv.width = W
    cv.height = H
    return cv
}

// the shared bones: brick wall, floor slabs, the keeper's door, wall shadow
//
// The wall's carved-stone light model (#10897 art pass): the floor already had
// this care — lit lip, foot-sheen, grain — but the wall, the keep's largest
// mass, was one hash-chosen tone per brick: a flat fill (ART.md rule 3). Now
// every brick wears the era's three-tone shading — a lit top lip where the
// light rakes it, the body, a shadowed foot where the course below casts —
// plus sparse deterministic grain, so the masonry reads carved, not printed.
const BRICK_SHADES = [
    { body: '#333947', lit: '#3f4657', foot: '#272c39' },   // sunk course
    { body: STONE, lit: '#485061', foot: '#2c3240' },       // body course
    { body: STONE_L, lit: STONE_H, foot: STONE },           // raised course
]

function paintBricks(g) {
    g.fillStyle = STONE_D
    g.fillRect(0, 0, W, GROUND_Y)
    for (let r = 0; r * 8 < GROUND_Y; r++) {
        const off = r % 2 ? 8 : 0
        for (let c = -1; c * 16 + off < W; c++) {
            const x = c * 16 + off, y = r * 8
            const hsh = brickHash(r, c)
            const sh = BRICK_SHADES[hsh > 0.86 ? 2 : hsh > 0.5 ? 1 : 0]
            g.fillStyle = sh.body
            g.fillRect(x + 1, y + 1, 14, 6)
            g.fillStyle = sh.lit                        // the lit top lip
            g.fillRect(x + 1, y + 1, 14, 1)
            g.fillStyle = sh.foot                       // the shadowed foot
            g.fillRect(x + 1, y + 6, 14, 1)
            // grain — a speck or two per brick, deterministic like the rest
            const hgr = brickHash(r + 200, c * 3 + 7)
            if (hgr > 0.62) {
                g.fillStyle = hgr > 0.88 ? sh.lit : sh.foot
                g.fillRect(x + 3 + Math.floor(hgr * 10), y + 3, 1, 1)
            }
            if (hsh > 0.93) { g.fillStyle = STONE_H; g.fillRect(x + 2, y + 2, 3, 1) }  // chipped highlight
            if (hsh < 0.06) { g.fillStyle = STONE_D; g.fillRect(x + 9, y + 4, 4, 2) }  // soot
        }
    }
    paintArchitecture(g)
}

// the keep's composed architecture (#11984 rung-7 gap #1): the brick field was
// one uniform wallpaper edge-to-edge — the original's halls are COMPOSED, with
// pilasters bay-dividing the wall, a cornice and a string course capping it,
// and a plinth dado seating the masonry on the floor. Same hue law (the three
// course tones, no new hues), same pixel language (1px mortar joints, lit top
// lips, shadowed feet), deterministic — drawn once into the cached bg.
const PILASTER_XS = [8, 124, 212]
function paintArchitecture(g) {
    // cornice (top course) + string course above the window crowns: protruding
    // bands a shade raised, lit top, shadowed foot, joints on the wall's rhythm
    for (const y0 of [16, 40]) {
        g.fillStyle = STONE_L
        g.fillRect(0, y0, W, 8)
        g.fillStyle = STONE_H
        g.fillRect(0, y0, W, 1)
        g.fillStyle = STONE_D
        g.fillRect(0, y0 + 7, W, 1)
        for (let x = 8; x < W; x += 16) g.fillRect(x, y0 + 1, 1, 6)
    }
    // plinth dado — the sunk tone seating wall on floor, lit lip on top
    g.fillStyle = '#272c39'
    g.fillRect(0, GROUND_Y - 8, W, 8)
    g.fillStyle = STONE
    g.fillRect(0, GROUND_Y - 8, W, 1)
    g.fillStyle = STONE_D
    for (let x = 12; x < W; x += 24) g.fillRect(x, GROUND_Y - 7, 1, 6)
    // pilasters: lit left edge, body, shadowed right edge; course joints every
    // 16 so the shaft reads as stacked stone, not a stripe; capital at the
    // cornice, base at the dado — both proud of the shaft like real masonry
    for (const px of PILASTER_XS) {
        const top = 24, bot = GROUND_Y - 12
        g.fillStyle = '#485061'
        g.fillRect(px, top, 3, bot - top)
        g.fillStyle = STONE_L
        g.fillRect(px + 3, top, 3, bot - top)
        g.fillStyle = '#2c3240'
        g.fillRect(px + 6, top, 2, bot - top)
        g.fillStyle = STONE_D
        for (let y = top + 8; y < bot; y += 16) g.fillRect(px, y, 8, 1)
        g.fillStyle = STONE_H
        g.fillRect(px - 2, 12, 12, 2)
        g.fillStyle = STONE_L
        g.fillRect(px - 2, 14, 12, 10)
        g.fillStyle = STONE_D
        g.fillRect(px - 2, 22, 12, 2)
        g.fillStyle = STONE_L
        g.fillRect(px - 2, bot, 12, 4)
        g.fillStyle = STONE_D
        g.fillRect(px - 2, bot + 2, 12, 2)
    }
}

// the floor is walked on, so it is worn: a chipped lit lip, two staggered
// courses of slabs in three tones, foot-sheen, grain specks and the rare
// crack — all deterministic (brickHash), all drawn once into the cached bg.
function paintFloor(g) {
    // the lit lip — the top face catching the torches, chipped by use
    g.fillStyle = STONE_H
    g.fillRect(0, GROUND_Y, W, 2)
    for (let x = 0; x < W; x++) {
        const h = brickHash(GROUND_Y, x)
        if (h > 0.95) { g.fillStyle = STONE_D; g.fillRect(x, GROUND_Y, 1, 2) }
        else if (h > 0.86) { g.fillStyle = STONE_D; g.fillRect(x, GROUND_Y + 1, 1, 1) }
    }
    // mortar base — the joints read as the wall's own darkness
    g.fillStyle = STONE_D
    g.fillRect(0, GROUND_Y + 2, W, 20)
    // two staggered courses of slabs (24x10 pitch, the wall's own rhythm)
    for (let r = 0; r < 2; r++) {
        const y0 = GROUND_Y + 2 + r * 10
        const off = r * 12
        for (let c = -1; c * 24 + off < W; c++) {
            const x0 = c * 24 + off
            const h = brickHash(r + 40, c)
            g.fillStyle = h > 0.78 ? FLOOR_L : h > 0.3 ? FLOOR : FLOOR_D
            g.fillRect(x0 + 1, y0 + 1, 22, 8)
            // foot-sheen on the worn top of the slab
            const hs = brickHash(r + 60, c)
            if (hs > 0.7) {
                g.fillStyle = STONE_L
                g.fillRect(x0 + 2 + Math.floor(hs * 2) * 6, y0 + 1, 4 + Math.floor(hs * 4), 1)
            }
            // grain — deterministic specks, light and dark
            for (let i = 0; i < 3; i++) {
                const hx = brickHash(r * 7 + i, c * 3 + 11 + i)
                const hy = brickHash(r * 7 + 31 + i, c * 3 + 53 + i)
                g.fillStyle = hx > 0.5 ? FLOOR_L : FLOOR_D
                g.fillRect(x0 + 2 + Math.floor(hx * 19), y0 + 2 + Math.floor(hy * 6), 1, 1)
            }
            // the rare crack
            const hc = brickHash(r + 80, c)
            if (hc > 0.9) {
                g.fillStyle = STONE_D
                const cx = x0 + 4 + Math.floor(hc * 4) * 4
                g.fillRect(cx, y0 + 2, 1, 3)
                g.fillRect(cx + 1, y0 + 5, 1, 2)
            }
        }
    }
    // the plinth band — the floor's shadowed foot, kept dark, faint grain
    g.fillStyle = '#1c202b'
    g.fillRect(0, H - 10, W, 10)
    for (let i = 0; i < 40; i++) {
        const hx = brickHash(200 + i, i * 5 + 3)
        if (hx > 0.62) {
            g.fillStyle = hx > 0.85 ? '#2a3040' : '#242a38'
            g.fillRect(Math.floor(hx * W), H - 9 + Math.floor(brickHash(i, 900 + i) * 8), 1, 1)
        }
    }
}

// the keeper's door — oak planks with iron bands in the warm hall (room 0),
// iron-banded and dark in the cold hall (room 1)
function paintDoor(g, wood) {
    g.fillStyle = STONE_D
    g.fillRect(WALL_L - 2, GROUND_Y - 58, 26, 58)
    if (wood) {
        g.fillStyle = WOOD_D
        g.fillRect(WALL_L + 1, GROUND_Y - 54, 20, 54)
        for (let px = 0; px < 4; px++) {                 // oak planks
            g.fillStyle = px % 2 ? WOOD : '#6e4224'
            g.fillRect(WALL_L + 2 + px * 5, GROUND_Y - 53, 4, 52)
            g.fillStyle = WOOD_L
            g.fillRect(WALL_L + 2 + px * 5, GROUND_Y - 53, 1, 52)
        }
        g.fillStyle = '#3a3a4a'                          // iron bands
        g.fillRect(WALL_L + 1, GROUND_Y - 40, 20, 3)
        g.fillRect(WALL_L + 1, GROUND_Y - 16, 20, 3)
    } else {
        g.fillStyle = '#181c26'
        g.fillRect(WALL_L + 1, GROUND_Y - 54, 20, 54)
        g.fillStyle = '#787888'
        g.fillRect(WALL_L + 1, GROUND_Y - 40, 20, 2)
        g.fillRect(WALL_L + 1, GROUND_Y - 16, 20, 2)
        g.fillStyle = '#0b0e16'
        g.fillRect(WALL_L + 1, GROUND_Y - 54, 20, 4)
    }
}

function paintWallShadow(g) {
    g.fillStyle = 'rgba(10,8,16,0.5)'
    g.fillRect(0, GROUND_Y - 6, W, 6)
}

function archWindow(g, wx, wy, ww, wh, moon) {
    g.fillStyle = STONE_D
    g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6)
    // night glass: a vertical gradient — deep indigo at the arch crown,
    // lifting to a horizon glow at the sill — so the pane reads as sky seen
    // through glass, not a hole cut in the wall (#10904 art pass)
    const glass = g.createLinearGradient(0, wy - ww / 2, 0, wy + wh)
    glass.addColorStop(0, '#060913')
    glass.addColorStop(0.55, NIGHT)
    glass.addColorStop(1, '#1a2440')
    g.fillStyle = glass
    g.fillRect(wx, wy, ww, wh)
    g.beginPath()
    g.arc(wx + ww / 2, wy, ww / 2, Math.PI, 0)
    g.fill()
    // moon-sheen: two faint 45° streaks on the upper panes — the reflection
    // that tells the eye the void is glass (#10904)
    g.fillStyle = 'rgba(150,170,215,0.13)'
    for (const [sx, sy, len] of [[wx + 4, wy + 3, 12], [wx + 9, wy + 1, 9]]) {
        for (let d = 0; d < len; d++) g.fillRect(sx + d, sy + d, 1, 2)
    }
    // sill frost (#13104, remainder of #13091): the pane's third element. The
    // streaks say "this is glass"; the frost says "this glass has been cold all
    // night" — the keep's own weather gathered at the pane's coldest edge, so
    // the pane seats against its sill instead of floating. A static band on the
    // inner sill with crystal teeth whose heights hash off the window's own
    // position: every pane frosts differently, none of it flickers. Same cold
    // pale family as the Vigil's moon shafts — frost is moonlight's cousin.
    const sillY = wy + wh
    const frostSeed = (wx * 31 + wy * 17) % 7
    g.fillStyle = 'rgba(159,184,216,0.20)'
    g.fillRect(wx + 1, sillY - 2, ww - 2, 2)
    g.fillStyle = 'rgba(207,224,238,0.30)'
    for (let fx = wx + 1; fx < wx + ww - 1; fx += 3) {
        const th = 1 + (((frostSeed + fx * 3) % 4) === 0 ? 1 : 0)
        g.fillRect(fx, sillY - 2 - th, 1, th)
    }
    g.fillStyle = 'rgba(200,212,232,0.35)'
    g.fillRect(wx + 1, sillY - 3, 1, 1)                    // frost climbs the jambs
    g.fillRect(wx + ww - 2, sillY - 3, 1, 1)
    // mullion shadow: the stone bars cast a 1px shadow down-right on the
    // glass, seating them in front of the pane (#10904)
    g.fillStyle = 'rgba(4,6,14,0.5)'
    g.fillRect(wx + ww / 2 + 1, wy - ww / 2 + 4, 1, wh + ww / 2 - 4)
    g.fillRect(wx + 1, wy + wh / 2 + 1, ww - 2, 1)
    g.fillStyle = STONE_D
    g.fillRect(wx + ww / 2 - 1, wy - ww / 2, 2, wh + ww / 2)   // mullion
    g.fillRect(wx, wy + wh / 2 - 1, ww, 2)
    if (moon) {
        g.fillStyle = MOON
        g.fillRect(wx + 5, wy + 3, 6, 6)
        g.fillRect(wx + 4, wy + 4, 8, 4)
        g.fillStyle = '#a8b4cc'
        g.fillRect(wx + 7, wy + 5, 2, 2)
    } else {
        g.fillStyle = '#28304c'
        g.fillRect(wx + ww - 8, wy + 6, 2, 2)                   // a star, maybe
        g.fillRect(wx + 6, wy + wh - 7, 1, 1)
    }
}

// ── the Gate Hall (room 0): ledge, floating candle, the way down ──────────
function buildBackground() {
    const cv = newCanvas()
    const g = cv.getContext('2d')

    paintBricks(g)
    // firelight wash — the warm hall. Faint, as the look page promises: at 0.10
    // the flat amber collapsed the hue-220 cold stone into olive-brown and the
    // wall lost Graymount's identity (#10897 art pass); the torch pools below
    // carry the firelight, the wash only warms it.
    g.fillStyle = 'rgba(248,168,0,0.06)'
    g.fillRect(0, 0, W, GROUND_Y)
    // firelight pools under the two torches (#8127): a five-percent wash is a
    // whisper — the pools are the firelight the look page promises on the wall
    for (const [tx, ty] of [[30, 120], [226, 120]]) {
        const pool = g.createRadialGradient(tx, ty - 6, 4, tx, ty - 6, 46)
        pool.addColorStop(0, 'rgba(248,168,0,0.22)')
        pool.addColorStop(0.55, 'rgba(248,140,0,0.10)')
        pool.addColorStop(1, 'rgba(248,140,0,0)')
        g.fillStyle = pool
        g.fillRect(tx - 46, ty - 52, 92, 92)
    }

    // arched windows — night behind, moon in the left one
    archWindow(g, 60, 48, 40, 48, true)
    archWindow(g, 156, 48, 40, 48, false)

    // the Vigil-keeper's door (spawn side) — braced, dark
    paintDoor(g, true)

    // the way down: a stair arch cut into the right wall, steps falling
    // into the dark — hold right at the edge and the descent takes you
    g.fillStyle = STONE_D
    g.fillRect(WALL_R - 12, GROUND_Y - 66, 26, 66)
    g.fillStyle = '#0b0e16'
    g.fillRect(WALL_R - 8, GROUND_Y - 60, 20, 60)
    g.beginPath()
    g.arc(WALL_R + 2, GROUND_Y - 60, 10, Math.PI, 0)
    g.fillStyle = '#0b0e16'
    g.fill()
    for (let i = 0; i < 5; i++) {                    // steps falling away
        g.fillStyle = i % 2 ? STONE : STONE_D
        g.fillRect(WALL_R - 8 + i * 2, GROUND_Y - 12 - i * 8, 16 - i * 2, 3)
    }

    paintFloor(g)

    // Firelight lands on the floor it lights (#13069 rung-7 pass): the wall's
    // pools stopped at the masonry, so the walked band — the surface the eye
    // lives on for the whole run — read as a void slab under a lit wall, the
    // darkest mass in the frame directly under its two brightest points. The
    // torches' own light now falls on the slabs: a warm core riding the lit
    // lip, falloff across the first course and the lip's chips. A wash over
    // the floor's own law, never a recolor — sunk tones stay sunk.
    for (const tx of [30, 226]) {
        const pool = g.createRadialGradient(tx, GROUND_Y + 2, 2, tx, GROUND_Y + 5, 30)
        pool.addColorStop(0, 'rgba(248,168,0,0.20)')
        pool.addColorStop(0.55, 'rgba(248,140,0,0.09)')
        pool.addColorStop(1, 'rgba(248,140,0,0)')
        g.fillStyle = pool
        g.fillRect(tx - 30, GROUND_Y - 4, 60, 40)
    }

    // the one-way ledge — corbelled stone shelf, weathered in the keep's own
    // language (#10088): the flat bands read as a dropped grey bar beside the
    // wall's chips and the floor's worn lip (ART.md bar 3 — texture, not flat
    // fills). Same silhouette, same teeth: chipped lit nose on the top band,
    // slab seams + foot-sheen + a soot pit on the face, per-corbel tone shift
    // with a lit top edge. All deterministic (brickHash), all drawn once.
    const pw = PLAT.r - PLAT.l
    g.fillStyle = STONE_H
    g.fillRect(PLAT.l, PLAT.y, pw, 3)
    for (let x = 0; x < pw; x++) {                 // the nose — broken by use
        const h = brickHash(PLAT.y, PLAT.l + x)
        if (h > 0.9) { g.fillStyle = STONE; g.fillRect(PLAT.l + x, PLAT.y, 1, 2) }
        else if (h > 0.8) { g.fillStyle = STONE_L; g.fillRect(PLAT.l + x, PLAT.y, 1, 1) }
        else if (h < 0.06) { g.fillStyle = STONE_D; g.fillRect(PLAT.l + x, PLAT.y + 1, 1, 2) }
    }
    g.fillStyle = STONE
    g.fillRect(PLAT.l, PLAT.y + 3, pw, 5)
    for (let x = 0; x < pw; x += 12) {             // one course of slab seams
        const h = brickHash(PLAT.y + 3, PLAT.l + x + 7)
        g.fillStyle = STONE_D
        g.fillRect(PLAT.l + x + (h > 0.5 ? 0 : 6), PLAT.y + 3, 1, 5)
        if (h > 0.62) {                            // foot-sheen on the worn top
            g.fillStyle = STONE_L
            g.fillRect(PLAT.l + x + 2, PLAT.y + 3, 5 + Math.floor(h * 4), 1)
        }
        if (h < 0.1) {                             // a soot pit in the face
            g.fillStyle = STONE_D
            g.fillRect(PLAT.l + x + 8, PLAT.y + 5, 3, 2)
        }
    }
    g.fillStyle = STONE_D
    g.fillRect(PLAT.l, PLAT.y + 8, pw, 2)
    for (let x = PLAT.l + 6; x < PLAT.r - 4; x += 14) {
        const h = brickHash(x, PLAT.y + 10)
        g.fillStyle = h > 0.5 ? STONE : '#333947'  // the corbel's own tone
        g.fillRect(x, PLAT.y + 10, 6, 4)
        g.fillStyle = h > 0.5 ? STONE_L : STONE    // its lit top edge
        g.fillRect(x, PLAT.y + 10, 6, 1)
        if (h > 0.86) { g.fillStyle = STONE_H; g.fillRect(x + 1, PLAT.y + 10, 2, 1) }
        if (h < 0.08) {                            // soot breathing under it
            g.fillStyle = '#181c26'
            g.fillRect(x + 2, PLAT.y + 12, 2, 2)
        }
        g.fillStyle = STONE_D
        g.fillRect(x + 1, PLAT.y + 14, 4, 3)
    }

    // The ledge's cast shadow (#13073 gap 1): the shelf blocks the wall's
    // ambient light, so the masonry beneath it must sink — without the shadow
    // the corbelled teeth read as a grey comb stuck to the wall at play
    // scale, the exact float the first pass left ranked. The right torch
    // (226,120) is the shelf's nearest light by far, so the cast leans
    // down-LEFT: a hard edge under the slab's drip, each corbel tooth
    // shading the wall under its own drip a step left, over a soft
    // occlusion gradient fading down the courses below. Cool shadow tone —
    // the wall's own dark half, never black. Deterministic, drawn once.
    const shTop = PLAT.y + 17
    const occl = g.createLinearGradient(0, shTop, 0, shTop + 18)
    occl.addColorStop(0, 'rgba(12,10,20,0.34)')
    occl.addColorStop(0.55, 'rgba(12,10,20,0.14)')
    occl.addColorStop(1, 'rgba(12,10,20,0)')
    g.fillStyle = occl
    g.fillRect(PLAT.l - 3, shTop, pw + 3, 18)
    for (let x = PLAT.l + 6; x < PLAT.r - 4; x += 14) {
        g.fillStyle = 'rgba(12,10,20,0.40)'       // the tooth's own shadow
        g.fillRect(x - 1, shTop, 6, 3)
        g.fillStyle = 'rgba(12,10,20,0.20)'
        g.fillRect(x - 2, shTop + 3, 6, 3)
    }

    paintWallShadow(g)
    return cv
}

// The Vigil Hall's own stone (#8127 stage 12, the sameness pass; re-bonded
// #9208): courses of 18x10 cut stone, each course shifted half a pitch so no
// vertical joint runs the field — the unbonded grid of the first cut read as
// wallpaper on the contact sheet, which is the failure the sameness pass
// exists to catch. Tone moves in slow four-step bands (a coarse course/bay
// hash) and per-block weathering shifts one step at most, so the field reads
// as cut stone lit from one side instead of salt-and-pepper. The quoin bays —
// the long-and-short rhythm — survive, shifting with the bond. Two mouldings
// give the field its architecture: a string course under the windows, a
// cap-lit dado at the play line (docs/ART.md Rule 3).
const VSTONE = ['#242b3a', '#293040', '#2e3648', '#343d52']   // cold hue-220 family
function paintVigilStone(g) {
    g.fillStyle = '#171c26'                     // the joint — cold, deep
    g.fillRect(0, 0, W, GROUND_Y)
    for (let r = 0; r * 10 < GROUND_Y; r++) {
        const off = r % 2 ? 9 : 0               // half-pitch bond per course
        for (let c = -1; c * 18 + off < W; c++) {
            const x = c * 18 + off, y = r * 10
            const band = brickHash(r >> 1, (c >> 2) + (r >> 1) * 7)
            const grain = brickHash(r, c)
            let step = band > 0.72 ? 3 : band > 0.45 ? 2 : band > 0.2 ? 1 : 0
            if (((c >> 2) + 64) % 4 === 0) step = Math.min(3, step + 1)  // a quoin bay
            if (grain > 0.9) step = Math.min(3, step + 1)                // one step of weather
            else if (grain < 0.08) step = Math.max(0, step - 1)
            g.fillStyle = VSTONE[step]
            g.fillRect(x + 1, y + 1, 16, 8)
            g.fillStyle = '#3a445c'                   // the cold top light
            g.fillRect(x + 1, y + 1, 16, 1)
            if (grain < 0.05) {                      // a pit in the cut, sparse by course
                g.fillStyle = '#161b25'
                g.fillRect(x + 3 + (Math.floor(grain * 400) % 9), y + 4, 4, 2)
            }
        }
    }
    // the string course under the windows: lit nose, face, shadow under
    g.fillStyle = '#465166'
    g.fillRect(0, 86, W, 1)
    g.fillStyle = '#313949'
    g.fillRect(0, 87, W, 2)
    g.fillStyle = '#12161f'
    g.fillRect(0, 89, W, 1)
    // the dado at the play line: a cap course, then a recessed dark base
    g.fillStyle = '#465166'
    g.fillRect(0, 186, W, 2)
    g.fillStyle = '#1d2330'
    g.fillRect(0, 188, W, GROUND_Y - 188)
}

// ── the Vigil Hall (room 1): the gallery, the stair strip, no ledge ────────
function buildBackground1() {
    const cv = newCanvas()
    const g = cv.getContext('2d')

    paintVigilStone(g)
    g.fillStyle = 'rgba(70,100,180,0.08)'   // cold wash — the keep's heart
    g.fillRect(0, 0, W, GROUND_Y)
    // a soft base shadow deepens the wall/floor seam so the floor reads as
    // its own stone and not the wall's feet (#9208, value separation)
    const bs = g.createLinearGradient(0, GROUND_Y - 40, 0, GROUND_Y)
    bs.addColorStop(0, 'rgba(8,10,16,0)')
    bs.addColorStop(1, 'rgba(8,10,16,0.32)')
    g.fillStyle = bs
    g.fillRect(0, GROUND_Y - 40, W, 40)

    // windows higher and closer together — this hall is narrower in feel
    archWindow(g, 104, 40, 36, 44, false)
    archWindow(g, 176, 40, 36, 44, true)

    // moon shafts (#8127 stage 12): the Vigil keeps watch by moon, not by
    // fire — a pale cold shaft falls from each window to the gallery shelf
    // and pools on its lip. The Gate Hall answers with torch pools; this hall
    // answers with moon, so the two read apart at a glance (Rule 3).
    for (const wx of [104, 176]) {
        const grad = g.createLinearGradient(0, 84, 0, GALLERY.y)
        grad.addColorStop(0, 'rgba(159,184,216,0.16)')
        grad.addColorStop(1, 'rgba(159,184,216,0.02)')
        g.fillStyle = grad
        g.fillRect(wx + 2, 84, 32, GALLERY.y - 84)
        g.fillStyle = 'rgba(207,224,238,0.30)'
        g.fillRect(wx + 2, GALLERY.y - 1, 32, 1)     // the pool's lip on the shelf
    }

    // the door back up to the Gate Hall (left wall, where you arrive)
    paintDoor(g, false)

    paintFloor(g)

    // the gallery: a corbelled stone shelf across the hall, one-way from
    // above — the stairs are the only way up
    g.fillStyle = STONE_H
    g.fillRect(GALLERY.l, GALLERY.y, GALLERY.r - GALLERY.l, 3)
    g.fillStyle = STONE
    g.fillRect(GALLERY.l, GALLERY.y + 3, GALLERY.r - GALLERY.l, 5)
    g.fillStyle = STONE_D
    g.fillRect(GALLERY.l, GALLERY.y + 8, GALLERY.r - GALLERY.l, 2)
    for (let x = GALLERY.l + 8; x < GALLERY.r - 6; x += 16) {
        g.fillStyle = STONE
        g.fillRect(x, GALLERY.y + 10, 6, 5)          // corbels
        g.fillRect(x + 1, GALLERY.y + 15, 4, 4)
    }

    // the stair strip: 45° stone steps from the floor to the gallery
    for (let sx = STAIR_BASE_X; sx < STAIR_TOP_X; sx += 4) {
        const sy = stairLine(sx)
        g.fillStyle = STONE_H
        g.fillRect(sx, sy, 4, 2)                     // tread
        g.fillStyle = STONE
        g.fillRect(sx, sy + 2, 4, GROUND_Y - sy - 2) // the mass below
        g.fillStyle = STONE_D
        g.fillRect(sx, sy + 2, 1, 4)                 // riser shadow
    }
    // a banister line along the strip's open side
    g.fillStyle = STONE_L
    for (let sx = STAIR_BASE_X; sx < STAIR_TOP_X; sx += 4) {
        g.fillRect(sx, stairLine(sx) - 10, 2, 10)
    }

    paintWallShadow(g)
    return cv
}

// The throne room's own stone (#8127 stage 6, the sameness pass): carved
// ashlar — great drafted blocks in two courses' depth, joints two pixels deep,
// a violet cast in every shadow. The halls above speak in small brick; down
// here the keep's heart has gone out and the masonry was cut for it, so the
// room reads as a place at a glance and not the vigil hall with the lights
// lowered (docs/ART.md Rule 3).
function paintAshlar(g) {
    g.fillStyle = '#16131f'                     // the joint — violet-black, deep
    g.fillRect(0, 0, W, GROUND_Y)
    for (let r = 0; r * 14 < GROUND_Y; r++) {
        const off = r % 2 ? 16 : 0
        for (let c = -1; c * 32 + off < W; c++) {
            const x = c * 32 + off, y = r * 14
            const hsh = brickHash(r, c)
            g.fillStyle = hsh > 0.86 ? '#39324c' : hsh > 0.5 ? '#2c2739' : '#262132'
            g.fillRect(x + 2, y + 2, 28, 10)
            g.fillStyle = hsh > 0.93 ? '#463e5e' : '#342e45'   // the drafted top
            g.fillRect(x + 2, y + 2, 28, 1)
            g.fillStyle = '#1a1624'                     // the drafted under-shadow
            g.fillRect(x + 2, y + 11, 28, 1)
            if (hsh > 0.95) { g.fillStyle = '#4e4568'; g.fillRect(x + 4, y + 4, 4, 1) }  // a chisel mark
            if (hsh < 0.08) { g.fillStyle = '#131019'; g.fillRect(x + 20, y + 6, 6, 3) } // a pit in the cut
        }
    }
}

// ── the throne room (room 2): under the keep, windowless, lit only by the
//    Sovereign — his own carved ashlar under an ash wash, his alcove under a
//    relieving arch, his throne, his two violet sconces on hung banners, and
//    the dark stair arch he arrived by (look page, slice-6 addendum: a third
//    temperature, the keep's heart gone out; stage 6: a fourth masonry)
function buildBackground2() {
    const cv = newCanvas()
    const g = cv.getContext('2d')

    paintAshlar(g)
    g.fillStyle = 'rgba(8,6,16,0.42)'   // the ash wash — colder than the cold hall
    g.fillRect(0, 0, W, GROUND_Y)

    // the stair arch he arrived by (left wall) — dark, and the way back up:
    // hold left at its foot and the keep gives the Vigil Hall back (#8122)
    g.fillStyle = STONE_D
    g.fillRect(14, GROUND_Y - 62, 40, 62)
    g.fillStyle = '#07050e'
    g.fillRect(18, GROUND_Y - 56, 32, 56)
    g.beginPath()
    g.arc(34, GROUND_Y - 56, 16, Math.PI, 0)
    g.fillStyle = '#07050e'
    g.fill()
    // the way back up has to READ as one (#8127 rule 2): a voussoir ring like
    // the keep's other openings, jambs to the floor, and treads CLIMBING into
    // the dark — the Vigil Hall's cold air spills down the stairwell and catches
    // their nosings, so the eye reads steps going up, not a pit going down
    for (let i = 0; i <= 6; i++) {                   // voussoirs fanning over the crown
        const a = Math.PI + (i / 6) * Math.PI
        g.fillStyle = i % 2 ? STONE : STONE_L
        g.fillRect(Math.round(34 + Math.cos(a) * 19) - 2, Math.round(GROUND_Y - 56 + Math.sin(a) * 19) - 2, 4, 4)
    }
    g.fillStyle = STONE                              // jambs, worn pale at the foot
    g.fillRect(14, GROUND_Y - 56, 4, 56)
    g.fillStyle = STONE_L
    g.fillRect(50, GROUND_Y - 56, 4, 56)
    g.fillStyle = 'rgba(150,160,190,0.16)'
    g.fillRect(20, GROUND_Y - 54, 28, 12)            // the cold spill at the crown
    for (let i = 0; i < 4; i++) {                    // treads climbing into the dark
        const ty = GROUND_Y - 8 - i * 12
        g.fillStyle = i % 2 ? '#26233a' : '#1c1a2c'
        g.fillRect(20 + i * 2, ty, 28 - i * 4, 3)
        g.fillStyle = 'rgba(150,170,210,0.28)'       // cold light on each nosing
        g.fillRect(20 + i * 2, ty, 28 - i * 4, 1)
    }
    g.fillStyle = '#3d3a55'                          // worn stone at the threshold
    g.fillRect(18, GROUND_Y - 2, 32, 2)

    // the alcove: a pointed arch at the Sovereign's vigil post, near-black
    // inside — the throne set into the dark like a blade into a sheath
    const ax = 176                                   // the alcove's heart (= BOSS_X)
    g.fillStyle = STONE_D
    g.fillRect(ax - 30, 96, 60, GROUND_Y - 96)      // the arch's mass
    g.fillStyle = '#0b0812'
    g.fillRect(ax - 24, 104, 48, GROUND_Y - 104)    // the dark inside
    g.beginPath()
    g.moveTo(ax - 24, 104)
    g.lineTo(ax, 72)
    g.lineTo(ax + 24, 104)
    g.closePath()
    g.fillStyle = '#0b0812'
    g.fill()
    g.strokeStyle = STONE
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(ax - 26, GROUND_Y)
    g.lineTo(ax - 26, 104)
    g.lineTo(ax, 70)
    g.lineTo(ax + 26, 104)
    g.lineTo(ax + 26, GROUND_Y)
    g.stroke()
    // the relieving arch's voussoirs — wedge stones radiating down both haunches,
    // one keystone crowning the apex with the curse's own seam through it: the
    // alcove was built, not drawn
    const aLen = Math.hypot(26, 34)
    for (const side of [-1, 1]) {
        const x0 = ax + side * 26, y0 = 104
        const dx = ax - x0, dy = 70 - y0
        const nx = side * -dy / aLen, ny = side * dx / aLen   // outward normal
        for (let i = 0; i < 6; i++) {
            const t0 = 0.05 + i * 0.15, t1 = t0 + 0.12
            const bx0 = x0 + dx * t0, by0 = y0 + dy * t0
            const bx1 = x0 + dx * t1, by1 = y0 + dy * t1
            const hsh = brickHash(i + 3, side + 1)
            g.fillStyle = hsh > 0.5 ? STONE : '#333a48'
            g.beginPath()
            g.moveTo(bx0, by0)
            g.lineTo(bx1, by1)
            g.lineTo(bx1 + nx * 5, by1 + ny * 5)
            g.lineTo(bx0 + nx * 5, by0 + ny * 5)
            g.closePath()
            g.fill()
            g.fillStyle = STONE_H                             // the outer arris catches light
            g.beginPath()
            g.moveTo(bx1 + nx * 5, by1 + ny * 5)
            g.lineTo(bx0 + nx * 5, by0 + ny * 5)
            g.lineTo(bx0 + nx * 4, by0 + ny * 4)
            g.lineTo(bx1 + nx * 4, by1 + ny * 4)
            g.closePath()
            g.fill()
        }
    }
    g.fillStyle = STONE_L                                     // the keystone — wider than its stones
    g.beginPath()
    g.moveTo(ax - 5, 62)
    g.lineTo(ax + 5, 62)
    g.lineTo(ax + 4, 74)
    g.lineTo(ax - 4, 74)
    g.closePath()
    g.fill()
    g.fillStyle = STONE_D
    g.fillRect(ax - 4, 73, 8, 1)
    g.fillStyle = CURSE_D
    g.fillRect(ax, 63, 1, 10)                                 // the seam — the curse's mark
    // a curse seep at the alcove's floor — the violet waits under the throne
    g.globalAlpha = 0.14
    g.fillStyle = CURSE
    g.fillRect(ax - 24, GROUND_Y - 8, 48, 8)
    g.globalAlpha = 1

    // the throne itself: stone seat, iron-banded high back, stepped base —
    // scenery; the king is the sprite drawn in front of it
    g.fillStyle = STONE_D
    g.fillRect(ax - 20, GROUND_Y - 8, 40, 8)        // the stepped base
    g.fillStyle = STONE
    g.fillRect(ax - 16, GROUND_Y - 12, 32, 4)
    g.fillStyle = STONE_H
    g.fillRect(ax - 16, GROUND_Y - 12, 32, 1)       // the base catches light
    g.fillStyle = STONE
    g.fillRect(ax - 13, GROUND_Y - 34, 26, 22)      // the seat block
    g.fillStyle = STONE_L
    g.fillRect(ax - 13, GROUND_Y - 34, 26, 2)
    g.fillStyle = STONE_D
    g.fillRect(ax - 16, GROUND_Y - 30, 4, 14)       // armrests
    g.fillRect(ax + 12, GROUND_Y - 30, 4, 14)
    g.fillStyle = STONE
    g.fillRect(ax - 10, GROUND_Y - 76, 20, 44)      // the high back
    g.fillStyle = STONE_L
    g.fillRect(ax - 10, GROUND_Y - 76, 2, 44)
    g.fillRect(ax + 8, GROUND_Y - 76, 2, 44)
    g.fillStyle = IRON_D                            // the iron bands
    g.fillRect(ax - 10, GROUND_Y - 66, 20, 2)
    g.fillRect(ax - 10, GROUND_Y - 52, 20, 2)
    g.fillRect(ax - 10, GROUND_Y - 38, 20, 2)
    g.fillStyle = STONE_H                           // the finial — a blunt peak
    g.fillRect(ax - 6, GROUND_Y - 82, 12, 6)
    g.fillRect(ax - 3, GROUND_Y - 86, 6, 4)

    // the two pillars that carry his sconces — free-standing, floor to dark
    for (const px of [132, 220]) {
        g.fillStyle = STONE_D
        g.fillRect(px - 6, 40, 12, GROUND_Y - 40)
        g.fillStyle = STONE
        g.fillRect(px - 5, 44, 4, GROUND_Y - 48)    // the lit face
        g.fillStyle = STONE_H
        g.fillRect(px - 7, 40, 14, 4)               // the capital
        g.fillRect(px - 7, GROUND_Y - 6, 14, 6)     // the base
        g.fillStyle = IRON_D                        // the sconce bracket's shadow
        g.fillRect(px - 4, 122, 8, 3)
    }

    // the violet banners hung from the capitals — the keep's only cloth, and the
    // Sovereign's fire burns against them: swallowtail hems, a curse-diamond at
    // each heart. The court dresses the keep's wound in violet.
    for (const px of [132, 220]) {
        g.fillStyle = IRON_D                        // the hanging rod, under the capital
        g.fillRect(px - 7, 45, 14, 1)
        g.fillStyle = '#2a1548'                     // the cloth — dark violet
        g.fillRect(px - 5, 46, 10, 96)
        g.fillStyle = '#1e0f36'                     // the fold's shadow
        g.fillRect(px - 2, 46, 2, 96)
        g.fillStyle = '#4a2488'                     // the lit edge
        g.fillRect(px + 4, 46, 1, 96)
        g.beginPath()                               // the swallowtail hem
        g.moveTo(px - 5, 142)
        g.lineTo(px + 5, 142)
        g.lineTo(px, 152)
        g.closePath()
        g.fillStyle = '#2a1548'
        g.fill()
        g.fillStyle = CURSE_D                       // the diamond — the curse's mark
        g.fillRect(px - 2, 62, 4, 4)
        g.fillStyle = CURSE
        g.fillRect(px - 1, 63, 2, 2)
    }

    paintFloor(g)
    // the throne room's own floor: a violet cast over the keeper's stone, and
    // the Sovereign's inlay line — diamonds of the curse set into the march
    g.fillStyle = 'rgba(88,40,160,0.10)'
    g.fillRect(0, GROUND_Y + 2, W, H - GROUND_Y - 2)
    g.fillStyle = CURSE_D
    g.fillRect(0, GROUND_Y + 4, W, 1)
    for (let x = 16; x < W; x += 32) {
        g.fillRect(x - 1, GROUND_Y + 3, 3, 3)
        g.fillStyle = CURSE
        g.fillRect(x, GROUND_Y + 4, 1, 1)
        g.fillStyle = CURSE_D
    }
    paintWallShadow(g)
    return cv
}
// ── the clock room (room 3): the keep's spent time — neither the warm Gate
//    Hall nor the cold Vigil Hall. The same hue-220 masonry under a sand-gold
//    wash (the accent law reserves sand-gold for the hourglass and spent
//    time, and this room IS spent time), lit only by its own gilded candles.
//    The great face on the back wall is scenery; the pendulum hanging under
//    it is the room's one moving piece (look page, slice-7 addendum). The two
//    arches are the doors: the one it came by (left) and the way back (right).
function buildBackground3() {
    const cv = newCanvas()
    const g = cv.getContext('2d')

    paintBricks(g)
    g.fillStyle = 'rgba(24,16,6,0.30)'      // the room is dim — its own candles are the light
    g.fillRect(0, 0, W, GROUND_Y)
    g.fillStyle = 'rgba(248,208,112,0.07)'  // the sand-gold wash — spent time over stone
    g.fillRect(0, 0, W, GROUND_Y)

    // the great face — a stone ring, a dark dial, sand-gold hours. The hands
    // are frozen; the pendulum under it is the only thing here that moves.
    const fx = 128, fy = 78
    g.fillStyle = STONE_D
    g.beginPath(); g.arc(fx, fy, 32, 0, Math.PI * 2); g.fill()
    g.fillStyle = STONE
    g.beginPath(); g.arc(fx, fy, 30, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#1a1620'
    g.beginPath(); g.arc(fx, fy, 27, 0, Math.PI * 2); g.fill()
    for (let i = 0; i < 12; i++) {           // the hours — cardinals in sand-gold
        const a = (i / 12) * Math.PI * 2
        const cardinal = i % 3 === 0
        const r0 = cardinal ? 21 : 23
        g.fillStyle = cardinal ? SAND : STONE_L
        g.fillRect(fx + Math.cos(a) * r0 - (cardinal ? 1 : 0), fy + Math.sin(a) * r0 - (cardinal ? 2 : 1),
            cardinal ? 2 : 1, cardinal ? 4 : 2)
    }
    // the frozen hands — iron, stopped at the room's own hour
    g.strokeStyle = IRON_D
    g.lineWidth = 2
    g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx - 9, fy - 12); g.stroke()   // the hour, past ten
    g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + 14, fy - 8); g.stroke()   // the minute, at two
    g.lineWidth = 1
    g.fillStyle = SAND
    g.fillRect(fx - 1, fy - 1, 2, 2)        // the hub

    // the pendulum slot — a narrow dark case under the face; the rod and bob
    // swing inside it, drawn per-tick in paintWorld
    g.fillStyle = STONE_D
    g.fillRect(118, 112, 20, 84)
    g.fillStyle = '#0a0810'
    g.fillRect(121, 115, 14, 78)
    g.fillStyle = STONE_L
    g.fillRect(118, 112, 20, 2)             // the case catches the wash

    // the two doors — arches at both ends, gold-trimmed, a faint glow
    // breathing inside: the way in and the way back (the room is a door,
    // not a one-way like the throne's)
    for (const dx of [30, 226]) {
        g.fillStyle = STONE_D
        g.fillRect(dx - 20, GROUND_Y - 62, 40, 62)
        g.fillStyle = '#0a0810'
        g.fillRect(dx - 16, GROUND_Y - 56, 32, 56)
        g.beginPath(); g.arc(dx, GROUND_Y - 56, 16, Math.PI, 0); g.fillStyle = '#0a0810'; g.fill()
        g.strokeStyle = 'rgba(248,208,112,0.35)'
        g.lineWidth = 1
        g.beginPath()
        g.moveTo(dx - 17, GROUND_Y)
        g.lineTo(dx - 17, GROUND_Y - 56)
        g.arc(dx, GROUND_Y - 56, 17, Math.PI, 0)
        g.lineTo(dx + 17, GROUND_Y)
        g.stroke()
    }

    paintFloor(g)
    paintWallShadow(g)
    return cv
}

// Room 4 — the bone-pillar corridor (#8135): the first optional hall off the
// keep's graph. Darker than the clock room and colder — the bone wash is the
// room's own light, spent over stone. Two arches: the west one is the door
// you came through (dark, no glow — it is behind you), the east one is the
// way back to the Gate Hall (a faint bone glow breathing inside, the room's
// only living light). The pillars and the bonewright are drawn per-tick in
// paintWorld — they change; the walls do not.
function buildBackground4() {
    const cv = newCanvas()
    const g = cv.getContext('2d')

    paintBricks(g)
    g.fillStyle = 'rgba(10,8,14,0.38)'       // the corridor is darker than the clock room
    g.fillRect(0, 0, W, GROUND_Y)
    g.fillStyle = 'rgba(232,224,200,0.045)'  // the bone wash — spent bone over stone
    g.fillRect(0, 0, W, GROUND_Y)

    // the two arches — the way in (west, dark) and the way back (east, glowing)
    for (const [dx, glow] of [[18, false], [236, true]]) {
        g.fillStyle = STONE_D
        g.fillRect(dx - 20, GROUND_Y - 62, 40, 62)
        g.fillStyle = '#0a0810'
        g.fillRect(dx - 16, GROUND_Y - 56, 32, 56)
        g.beginPath(); g.arc(dx, GROUND_Y - 56, 16, Math.PI, 0); g.fillStyle = '#0a0810'; g.fill()
        g.strokeStyle = 'rgba(232,224,200,0.30)'   // bone trim, not gold — the corridor's own light
        g.lineWidth = 1
        g.beginPath()
        g.moveTo(dx - 17, GROUND_Y)
        g.lineTo(dx - 17, GROUND_Y - 56)
        g.arc(dx, GROUND_Y - 56, 17, Math.PI, 0)
        g.lineTo(dx + 17, GROUND_Y)
        g.stroke()
        if (glow) {
            g.globalAlpha = 0.08
            g.fillStyle = BONE
            g.fillRect(dx - 14, GROUND_Y - 54, 28, 54)
            g.globalAlpha = 1
        }
    }

    paintFloor(g)
    paintWallShadow(g)
    return cv
}

// ── the cathedral top (room 5, #8629 stage 2): the keep's first open sky.
//    Night above the summit, the moon its only light, two cathedral arches, a
//    rose window of amber glass, and the Sovereign's true throne — EMPTY (he
//    reigned below; the demon rose below; our king was never the original's
//    lord). A fifth masonry, moon-bleached: the hue-220 family run pale and
//    cool, the oldest stone in the keep, worn by a century of open sky. The
//    sameness ban holds twice over: not the throne room with the sky let in
//    (the violet sconces and drafted ashlar stay below), nor the Vigil with its
//    ceiling torn off (no gallery, no stair strip — one open floor, two arches,
//    a window and a throne).
const APEX_STONE_D = '#2b3140'   // mortar / deepest shadow
const APEX_STONE = '#525c70'     // the moon-bleached body
const APEX_STONE_L = '#68738a'   // the moonlit highlight
const APEX_STONE_H = '#78839a'   // the brightest, moon-struck edge
const ROSE_GLASS = '#c89038'     // the rose window's amber body
const ROSE_PETAL = '#f0c060'     // its lit petals

function paintApexArch(g, cx) {
    // a tall cathedral arch flanking the summit — stone frame rising from the
    // floor into the sky, the night reading through its open throat
    const topY = 78
    g.fillStyle = APEX_STONE_D
    g.fillRect(cx - 22, topY, 44, GROUND_Y - topY)          // the mass
    g.fillStyle = APEX_STONE
    g.fillRect(cx - 19, topY + 3, 38, GROUND_Y - topY - 3)
    // the open throat — the night sky through the arch
    g.fillStyle = NIGHT
    g.fillRect(cx - 13, topY + 22, 26, GROUND_Y - topY - 22)
    g.beginPath(); g.arc(cx, topY + 22, 13, Math.PI, 0); g.fillStyle = NIGHT; g.fill()
    // the moon-bleached frame: lit edges, a keystone
    g.strokeStyle = APEX_STONE_H
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(cx - 14, GROUND_Y); g.lineTo(cx - 14, topY + 22)
    g.arc(cx, topY + 22, 14, Math.PI, 0); g.lineTo(cx + 14, GROUND_Y)
    g.stroke()
    g.fillStyle = APEX_STONE_L
    g.fillRect(cx - 3, topY + 6, 6, 8)                      // the keystone
    // weathering — deterministic pits and a lichenless clean face (the moon leaches it)
    for (let i = 0; i < 10; i++) {
        const h = brickHash(i + cx, 400 + i)
        if (h > 0.5) { g.fillStyle = h > 0.8 ? APEX_STONE_H : APEX_STONE_L; g.fillRect(cx - 18 + Math.floor(h * 36), topY + 10 + Math.floor(brickHash(i, 500 + i) * (GROUND_Y - topY - 20)), 2, 1) }
    }
}

function buildBackground5() {
    const cv = newCanvas()
    const g = cv.getContext('2d')

    // the first open sky — the window night opened whole, upper two thirds
    g.fillStyle = NIGHT
    g.fillRect(0, 0, W, GROUND_Y)
    // the keep's deterministic star field: sparse, moon-tinted, never a
    // twinkle — the sky is stone-cold, not festive
    for (let i = 0; i < 70; i++) {
        const sx = Math.floor(brickHash(i, 300 + i) * W)
        const sy = Math.floor(brickHash(300 + i, i * 7 + 13) * 120)
        const b = brickHash(i * 3, 700 + i)
        g.fillStyle = b > 0.72 ? MOON : b > 0.42 ? '#8a94a8' : '#5f6a7e'
        g.fillRect(sx, sy, 1, 1)
        if (b > 0.92) { g.fillStyle = 'rgba(200,212,232,0.45)'; g.fillRect(sx, sy - 1, 1, 3); g.fillRect(sx - 1, sy, 3, 1) }
    }
    // ONE full moon high east — the room's light: a pale limb on the dark, a
    // faint halo, three deterministic craters
    const mx = 198, my = 42
    g.fillStyle = 'rgba(200,212,232,0.08)'
    g.beginPath(); g.arc(mx, my, 22, 0, Math.PI * 2); g.fill()
    g.fillStyle = MOON
    g.beginPath(); g.arc(mx, my, 13, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#eef2fa'
    g.beginPath(); g.arc(mx - 2, my - 2, 11, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#aab6ca'
    g.fillRect(mx - 5, my - 2, 3, 3); g.fillRect(mx + 3, my + 3, 2, 2); g.fillRect(mx - 1, my + 5, 2, 2)

    // the rose window — center-rear above the throne, the keep's first round
    // window: amber-gold glass in deep tracery, moonlight bleeding through as a
    // pale halo. Geometric petals only, the keep's own geometry; cold gold
    // (moonlit amber), never flame, never the purple-navy of the standing ban.
    const rx = 128, ry = 92, rr = 26
    g.fillStyle = 'rgba(200,212,232,0.06)'
    g.beginPath(); g.arc(rx, ry, rr + 8, 0, Math.PI * 2); g.fill()   // the halo
    g.fillStyle = APEX_STONE_D
    g.beginPath(); g.arc(rx, ry, rr + 3, 0, Math.PI * 2); g.fill()   // the outer ring
    g.fillStyle = ROSE_GLASS
    g.beginPath(); g.arc(rx, ry, rr, 0, Math.PI * 2); g.fill()       // the glass
    // petals — eight, deterministic, lit toward the moon
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        const px = rx + Math.cos(a) * (rr * 0.55), py = ry + Math.sin(a) * (rr * 0.55)
        g.fillStyle = i % 2 ? ROSE_PETAL : '#a87028'
        g.beginPath(); g.arc(px, py, 5, 0, Math.PI * 2); g.fill()
    }
    g.fillStyle = ROSE_PETAL
    g.beginPath(); g.arc(rx, ry, 5, 0, Math.PI * 2); g.fill()        // the heart
    // tracery — the deep spokes and rings over the glass
    g.strokeStyle = APEX_STONE_D
    g.lineWidth = 2
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8
        g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx + Math.cos(a) * rr, ry + Math.sin(a) * rr); g.stroke()
    }
    g.lineWidth = 1
    g.beginPath(); g.arc(rx, ry, rr * 0.62, 0, Math.PI * 2); g.stroke()
    g.beginPath(); g.arc(rx, ry, rr, 0, Math.PI * 2); g.stroke()

    // the two cathedral arches — flanking the summit, their throats open to the
    // night. The way in (west) and the way back (east) read in their light.
    paintApexArch(g, 40)
    paintApexArch(g, 216)

    // the Sovereign's true throne — center, on a low three-step dais, EMPTY.
    // A plain weathered stone seat, NO alcove (the sky is its alcove), NO iron
    // — the throne room's stone-and-iron pointed alcove stays below (the
    // sameness ban). Moonlit, and it is empty: the silence IS the stage.
    const tx = 128
    // the dais — three steps up from the floor
    for (let s = 0; s < 3; s++) {
        const w = 60 - s * 12, y = GROUND_Y - 4 - s * 4
        g.fillStyle = APEX_STONE_D
        g.fillRect(tx - w / 2, y, w, 4)
        g.fillStyle = s === 2 ? APEX_STONE_H : APEX_STONE_L
        g.fillRect(tx - w / 2, y, w, 1)                          // the lit lip
    }
    // the seat — a plain stone chair, weathered, moonstruck on its left edge
    const seatY = GROUND_Y - 16
    g.fillStyle = APEX_STONE
    g.fillRect(tx - 9, seatY, 18, 12)                            // the block
    g.fillStyle = APEX_STONE_D
    g.fillRect(tx - 9, seatY + 10, 18, 2)                        // the seat's shadow
    g.fillStyle = APEX_STONE_L
    g.fillRect(tx - 8, seatY - 22, 4, 24)                        // the left post
    g.fillRect(tx + 4, seatY - 22, 4, 24)                        // the right post
    g.fillStyle = APEX_STONE_H
    g.fillRect(tx - 8, seatY - 22, 4, 1); g.fillRect(tx + 4, seatY - 22, 4, 1)
    g.fillStyle = APEX_STONE
    g.fillRect(tx - 9, seatY - 26, 18, 5)                        // the headstone (plain, no crown)
    g.fillStyle = APEX_STONE_D
    g.fillRect(tx - 7, seatY + 1, 14, 8)                         // the seat's face, sunk
    // weathering on the stone — deterministic
    for (let i = 0; i < 8; i++) {
        const h = brickHash(i + 900, i * 5 + 3)
        if (h > 0.55) { g.fillStyle = h > 0.85 ? APEX_STONE_H : APEX_STONE_L; g.fillRect(tx - 8 + Math.floor(h * 16), seatY - 20 + Math.floor(brickHash(i, 950 + i) * 30), 2, 1) }
    }

    paintFloor(g)
    // the moon's wash over the summit's own floor — pale, cold, the room's light
    g.fillStyle = 'rgba(160,180,210,0.06)'
    g.fillRect(0, 0, W, GROUND_Y)
    paintWallShadow(g)
    return cv
}

// The cursed heads — the keep's masonry language made mobile: a pale marble
// visage, two or three serpent locks writhing above (the two frames are the
// locks' two poses), and the eye sockets holding the curse's single ember. The
// only curse-color on the top, and it is the heads', never the throne's. They
// read as architecture first, foe second.
function drawGorgon(g, gh, tick) {
    const x = Math.round(gh.x), y = Math.round(gh.y)
    if (gh.state === 'dead') {
        // the crumble: the head sinks and thins into its own stone
        const a = Math.max(0, 1 - gh.deadT / GORGON_DEAD)
        if (a <= 0) return
        g.globalAlpha = a
        const dy = Math.floor(gh.deadT / 6)
        g.fillStyle = '#5f6a7e'
        g.fillRect(x - 6, y - 6 + dy, 12, 12)
        g.globalAlpha = 1
        return
    }
    const flash = gh.flash > 0
    // the serpent locks — procedural curves, two poses by the beat
    const wr = Math.sin(tick * 0.16 + x * 0.3)
    g.strokeStyle = flash ? '#c8d4e8' : '#6a7488'
    g.lineWidth = 1
    for (let i = -1; i <= 1; i++) {
        const lx = x + i * 4
        g.beginPath()
        g.moveTo(lx, y - 6)
        g.quadraticCurveTo(lx + i * 2 + wr * 2, y - 11, lx + i * 3 + wr * 3, y - 14)
        g.stroke()
    }
    // the visage — pale marble, shadowed on its turning side
    const face = flash ? '#e8eef8' : '#8a94a8'
    const shade = flash ? '#c8d4e8' : '#5f6a7e'
    g.fillStyle = shade
    g.fillRect(x - 6, y - 6, 12, 12)
    g.fillStyle = face
    g.fillRect(x - 6, y - 6, 10, 10)
    g.fillStyle = shade
    g.fillRect(x + 2, y - 6, 2, 12)                              // the turned edge
    g.fillStyle = face
    g.fillRect(x - 5, y + 4, 8, 2)                               // the chin
    // the eye sockets — the curse's single ember in each
    g.fillStyle = '#1a1424'
    g.fillRect(x - 4, y - 3, 3, 3); g.fillRect(x + 1, y - 3, 3, 3)
    const ember = flash ? '#f0c060' : CURSE
    g.fillStyle = ember
    g.fillRect(x - 3, y - 2, 1, 1); g.fillRect(x + 2, y - 2, 1, 1)
    // the glow — a faint curse aura, the heads' own light
    g.globalAlpha = 0.12 + 0.04 * Math.sin(tick * 0.2 + x)
    g.fillStyle = CURSE
    g.fillRect(x - 8, y - 8, 16, 16)
    g.globalAlpha = 1
}
// ── flames ─────────────────────────────────────────────────────────────────
function flame(g, x, y, tick, seed, size = 1, cols = null) {
    const [fc, fb, fa] = cols || [FLAME_C, FLAME_B, FLAME_A]
    const f = Math.sin(tick * 0.31 + seed) + Math.sin(tick * 0.17 + seed * 2.3)
    const h = Math.round((5 + f) * size)
    g.fillStyle = fc
    g.fillRect(x - 2 * size, y - h + 2, 4 * size, h - 1)
    g.fillStyle = fb
    g.fillRect(x - 1 * size, y - h + 1, 2 * size, h - 2)
    g.fillStyle = fa
    g.fillRect(x - Math.max(0, size - 1) / 2, y - h + 3, Math.max(1, size), Math.max(1, h - 5))
    // glow
    g.globalAlpha = 0.10 + 0.03 * f
    g.fillStyle = fb
    g.fillRect(x - 7 * size, y - h - 4, 14 * size, h + 10)
    g.globalAlpha = 1
}

function torch(g, x, y, tick, seed, cols = null) {
    g.fillStyle = '#181c26'
    g.fillRect(x - 3, y - 2, 6, 8)
    g.fillStyle = AXE_H
    g.fillRect(x - 1, y - 6, 3, 6)
    flame(g, x, y - 6, tick, seed, 1, cols)
}

// the throne room's sconces: iron brackets with the curse's own fire —
// violet, because they belong to the Sovereign (look page: two lights, both his)
const VFLAME = [CURSE_D, CURSE, '#d898f8']
function sconce(g, x, y, tick, seed) {
    g.fillStyle = '#14121e'
    g.fillRect(x - 4, y - 2, 8, 10)              // the iron bracket
    g.fillRect(x - 2, y - 8, 4, 7)
    g.fillStyle = IRON_D
    g.fillRect(x - 3, y - 3, 6, 2)
    flame(g, x, y - 8, tick, seed, 1.2, VFLAME)
}

// the whip trail (#8127): the lash is a motion, not a line — two after-arcs at
// earlier reach, one pixel thin and faded, so a single frame reads the arc.
// Drawn from the whip's existing state only; the sim carries no trail.
function lashTrail(g, c, prog, whipReach, y) {
    const seg = 4
    g.save()
    for (const [lag, alpha] of [[0.30, 0.28], [0.60, 0.15]]) {
        const tprog = prog - lag
        if (tprog <= 0) continue
        const treach = Math.round(whipReach * Math.min(1, tprog * 1.6))
        if (treach < seg) continue
        g.globalAlpha = alpha
        g.fillStyle = c
        for (let i = 0; i < treach; i += seg) {
            const wob = Math.round(Math.sin(i * 0.35 + tprog * 6) * 2 * (1 - tprog * 0.5))
            g.fillRect(8 + i, y + wob, Math.min(seg, treach - i), 1)
        }
    }
    g.restore()
}

// ── the keeper's sash (ART.md rule 2, #8127) ──────────────────────────────
// The house bar: something on the hero trails, sways or settles after the
// motion ends — the PRINCE's sash is the named model. A damped chain, wind
// as tick arithmetic (never a random source), inertia from the anchor's
// motion. Presentation only: the chain lives here in art.js, the audited
// sim never learns it happened (clock-voice / boss-juice precedent).
function makeChain(n, seg) {
    const nodes = []
    for (let i = 0; i < n; i++) nodes.push({ x: 0, y: 0, px: 0, py: 0 })
    return { nodes, seg }
}

function stepChain(chain, ax, ay, pvx, wind, gravity) {
    const { nodes, seg } = chain
    nodes[0].x = ax; nodes[0].y = ay
    nodes[0].px = ax; nodes[0].py = ay
    for (let i = 1; i < nodes.length; i++) {
        const nd = nodes[i]
        const vx = (nd.x - nd.px) * 0.86
        const vy = (nd.y - nd.py) * 0.86
        nd.px = nd.x; nd.py = nd.y
        nd.x += vx - pvx * 0.1 * i + wind * (0.4 + i * 0.16)
        nd.y += vy + gravity
    }
    for (let iter = 0; iter < 3; iter++) {
        nodes[0].x = ax; nodes[0].y = ay
        for (let i = 1; i < nodes.length; i++) {
            const a = nodes[i - 1]
            const b = nodes[i]
            const dx = b.x - a.x
            const dy = b.y - a.y
            const d = Math.hypot(dx, dy) || 0.0001
            const diff = (d - seg) / d
            b.x -= dx * diff
            b.y -= dy * diff
        }
    }
}

const sash = makeChain(5, 3.5)
let sashSeeded = false
let sashAnchorX = 0, sashAnchorY = 0

function stepKeeperSash(p, tick) {
    const t = p.state
    if (t === 'dead') { sashSeeded = false; return }
    // the belt's back edge — the anchor rides the pose (crouch sits lower)
    const low = t === 'crouch' || (t === 'whip' && p.whipLow)
    const ax = p.x - p.facing * 5
    const ay = p.y - (low ? 8 : 10)
    // a jump — reset, room change, attract→play — re-lays the chain behind him
    if (!sashSeeded || Math.abs(ax - sashAnchorX) > 24 || Math.abs(ay - sashAnchorY) > 24) {
        for (let i = 0; i < sash.nodes.length; i++) {
            const nd = sash.nodes[i]
            nd.x = ax - p.facing * i * sash.seg
            nd.y = ay + i * sash.seg * 0.7
            nd.px = nd.x; nd.py = nd.y
        }
        sashSeeded = true
    }
    sashAnchorX = ax; sashAnchorY = ay
    // the keep's draught: torch air, two slow sines — ambient sway at idle
    const wind = Math.sin(tick * 0.05) * 0.05 + Math.sin(tick * 0.013 + 1.7) * 0.03
    // the lash throws the sash back as the body snaps; damping settles it after
    let kick = 0
    if (t === 'whip') {
        const prog = Math.min(1, p.whipT / Math.max(1, p.whipDur))
        kick = p.facing * 2.6 * Math.sin(Math.min(1, prog * 1.4) * Math.PI)
    }
    stepChain(sash, ax, ay, p.vx + kick, wind, 0.2)
}

function drawKeeperSash(g, p, flash) {
    if (!sashSeeded || p.state === 'dead') return
    // pixel-consistent: a beaded ribbon, 3px at the knot tapering to 1px
    for (let i = 1; i < sash.nodes.length; i++) {
        const nd = sash.nodes[i]
        const w = i === 1 ? 3 : i === 2 ? 3 : i === 3 ? 2 : 1
        g.fillStyle = flash ? '#f8f8f8' : (i % 2 ? SASH : SASH_D)
        g.fillRect(Math.round(nd.x) - (w >> 1), Math.round(nd.y) - (w >> 1), w, w)
    }
}

// ── the Vigil-keeper ───────────────────────────────────────────────────────
// 16w x 26h, feet at (x, y). facing via transform; drawn facing right.
function drawKeeper(g, p, tick) {
    const t = p.state
    const bob = t === 'idle' ? (Math.floor(tick / 30) % 2) : 0
    const legF = Math.floor(p.anim) % 4
    const hurtFlash = p.inv > 0 && Math.floor(tick / 3) % 2 === 0
    // the sash steps and draws in world space, behind the body (#8127 rule 2)
    stepKeeperSash(p, tick)
    drawKeeperSash(g, p, hurtFlash)
    g.save()
    g.translate(Math.round(p.x), Math.round(p.y))
    if (p.facing < 0) g.scale(-1, 1)

    const px = (x, y, w, h, c) => { g.fillStyle = hurtFlash ? '#f8f8f8' : c; g.fillRect(x, y - bob, w, h) }

    if (t === 'dead') {
        // fallen: lying on his back, fading with deadT
        g.globalAlpha = Math.max(0.25, 1 - p.deadT / 100)
        px(-8, -6, 16, 5, TUNIC)
        px(-11, -5, 4, 4, SKIN)
        px(6, -4, 5, 3, BOOT)
        g.globalAlpha = 1
        g.restore()
        return
    }

    if (t === 'crouch') {
        // the crouch: knees folded, body planted low, coil held at the hip
        px(-6, -7, 5, 5, TUNIC_D)                // folded thighs
        px(1, -7, 5, 5, TUNIC_D)
        px(-6, -3, 5, 3, BOOT); px(1, -3, 5, 3, BOOT)
        px(-6, -14, 12, 8, TUNIC)                // torso, low
        px(-6, -8, 12, 2, BELT)
        px(-6, -14, 12, 2, '#5a6ed0')            // shoulder highlight
        px(-4, -20, 8, 6, SKIN)                  // head, low
        px(-5, -21, 9, 3, HAIR)
        px(-5, -19, 2, 3, HAIR)
        px(2, -17, 2, 1, '#1a1424')              // eye
        px(5, -12, 3, 5, SKIN)                   // front arm, hand on the hip
        g.fillStyle = WHIP                       // the coil, ready to throw
        g.fillRect(6, -7, 2, 4)
        g.fillRect(5, -3, 4, 2)
        g.restore()
        return
    }

    if (t === 'charge' && p.low) {
        // the squat's lash (#8070): charging FROM the crouch — the keeper
        // never stands. Folded legs, low torso, coil wound at the hip, and
        // the tier glow rides low with it.
        px(-6, -7, 5, 5, TUNIC_D)                // folded thighs
        px(1, -7, 5, 5, TUNIC_D)
        px(-6, -3, 5, 3, BOOT); px(1, -3, 5, 3, BOOT)
        px(-6, -14, 12, 8, TUNIC)                // torso, low
        px(-6, -8, 12, 2, BELT)
        px(-6, -14, 12, 2, '#5a6ed0')            // shoulder highlight
        px(-4, -20, 8, 6, SKIN)                  // head, low
        px(-5, -21, 9, 3, HAIR)
        px(-5, -19, 2, 3, HAIR)
        px(2, -17, 2, 1, '#1a1424')              // eye
        const tier = p.charge >= 32 ? 2 : p.charge >= 14 ? 1 : 0
        px(-9, -12, 4, 3, SKIN)                  // rear arm cocked at the hip
        px(5, -10, 3, 4, SKIN)                   // front arm, holding low
        const gr = 4 + tier * 3 + Math.sin(tick * 0.4) * 1.5
        g.globalAlpha = 0.5
        g.fillStyle = TIER_C[tier]
        g.fillRect(-9 - gr / 2, -11 - gr / 2, gr, gr)
        g.globalAlpha = 1
        g.fillStyle = WHIP                       // the coil, wound at the hip
        g.fillRect(-11, -12, 3, 3)
        g.fillRect(-12, -11, 1, 1)
        g.restore()
        return
    }

    if (t === 'whip' && p.whipLow) {
        // the low sweep (#8070): crouched body, the lash extended along the
        // floor — tier-colored, same wobble and crack tip as the standing arc,
        // but riding at hip height instead of head height.
        px(-6, -7, 5, 5, TUNIC_D)                // folded thighs
        px(1, -7, 5, 5, TUNIC_D)
        px(-6, -3, 5, 3, BOOT); px(1, -3, 5, 3, BOOT)
        px(-6, -14, 12, 8, TUNIC)                // torso, low
        px(-6, -8, 12, 2, BELT)
        px(-6, -14, 12, 2, '#5a6ed0')            // shoulder highlight
        px(-4, -20, 8, 6, SKIN)                  // head, low
        px(-5, -21, 9, 3, HAIR)
        px(-5, -19, 2, 3, HAIR)
        px(2, -17, 2, 1, '#1a1424')              // eye
        const prog = Math.min(1, p.whipT / Math.max(1, p.whipDur))
        const reach = Math.round(p.whipReach * Math.min(1, prog * 1.6))
        const c = TIER_C[p.whipTier] ?? WHIP
        px(4, -13, 5, 3, SKIN)                   // extended arm, low
        lashTrail(g, c, prog, p.whipReach, -11)  // the arc's after-image
        g.fillStyle = c
        const seg = 4
        for (let i = 0; i < reach; i += seg) {
            const wob = Math.round(Math.sin(i * 0.35 + prog * 6) * 2 * (1 - prog * 0.5))
            g.fillRect(8 + i, -11 + wob - (i > reach * 0.7 ? 1 : 0), Math.min(seg, reach - i), 2)
        }
        if (prog > 0.75) {                       // crack tip, at the floor line
            g.fillStyle = '#f8f8f8'
            g.fillRect(6 + reach, -13, 3, 5)
        }
        if (p.ms) msBall(g, 8 + reach, -10)     // the morning star ends the lash
        g.restore()
        return
    }

    if (t === 'idle' && p.landT > 0) {
        // the landing settle (#8127 rule 2 — land is its own pose): the
        // keeper takes the fall on folded knees, body low, arms swung wide to
        // steady; over the last beats he rises out of the brace into idle
        const rise = Math.max(0, 3 - p.landT)          // the rise out, last beats
        px(-6, -7, 5, 5, TUNIC_D)                      // folded thighs
        px(1, -7, 5, 5, TUNIC_D)
        px(-7, -3, 5, 3, BOOT); px(1, -3, 6, 3, BOOT) // boots planted wide
        px(-6, -14 - rise, 12, 8, TUNIC)               // torso, low — rising
        px(-6, -8 - rise, 12, 2, BELT)
        px(-6, -14 - rise, 12, 2, '#5a6ed0')           // shoulder highlight
        px(-4, -20 - rise, 8, 6, SKIN)                 // head, low
        px(-5, -21 - rise, 9, 3, HAIR)
        px(-5, -19 - rise, 2, 3, HAIR)
        px(2, -17 - rise, 2, 1, '#1a1424')             // eye
        px(-9, -13 - rise, 4, 3, SKIN)                 // arms swung wide, steadying
        px(6, -13 - rise, 4, 3, SKIN)
        g.restore()
        return
    }

    // legs
    if (t === 'air') {
        if (p.vy < 0) {
            // the rise: a knee driven up, the trailing leg under — the jump's
            // lift, the first beats of the arc (#8127 rule 2: jump reads)
            px(-5, -12, 4, 6, TUNIC_D); px(1, -8, 4, 6, TUNIC_D)
            px(-5, -8, 4, 3, BOOT); px(1, -4, 5, 3, BOOT)
        } else {
            // the fall: both legs reaching for the floor he is coming down to
            px(-6, -8, 4, 8, TUNIC_D); px(2, -8, 4, 8, TUNIC_D)
            px(-7, -2, 5, 2, BOOT); px(2, -2, 5, 2, BOOT)
        }
    } else if (t === 'walk') {
        const sw = [[-4, 0, 3, -3], [-1, 0, 3, 0], [2, -3, 3, 0], [-1, 0, 3, 0]][legF]
        px(-5 + sw[0], -8 + sw[1], 4, 8 - Math.max(0, sw[1]), TUNIC_D)
        px(1 + sw[2], -8 + sw[3], 4, 8 - Math.max(0, sw[3]), TUNIC_D)
        px(-5 + sw[0], -2, 5, 2, BOOT); px(1 + sw[2], -2, 5, 2, BOOT)
    } else if (t === 'throw') {
        px(-6, -8, 4, 8, TUNIC_D); px(2, -8, 5, 8, TUNIC_D)   // wide brace
        px(-7, -2, 5, 2, BOOT); px(2, -2, 6, 2, BOOT)
    } else {
        px(-5, -8, 4, 8, TUNIC_D); px(1, -8, 4, 8, TUNIC_D)
        px(-6, -2, 5, 2, BOOT); px(1, -2, 5, 2, BOOT)
    }
    // torso + belt
    px(-6, -18, 12, 10, TUNIC)
    px(-6, -11, 12, 2, BELT)
    px(-6, -18, 12, 2, '#5a6ed0')            // shoulder highlight
    // head
    px(-4, -25, 8, 7, SKIN)
    px(-5, -26, 9, 3, HAIR)                  // hair
    px(-5, -24, 2, 3, HAIR)
    px(2, -22, 2, 1, '#1a1424')              // eye
    // arms + whip
    const shoulderY = -16
    if (t === 'charge') {
        // wound back, glow grows with charge tier
        const tier = p.charge >= 32 ? 2 : p.charge >= 14 ? 1 : 0
        px(-9, shoulderY, 4, 3, SKIN)        // rear arm cocked
        px(4, shoulderY - 1, 4, 3, SKIN)
        const gr = 4 + tier * 3 + Math.sin(tick * 0.4) * 1.5
        g.globalAlpha = 0.5
        g.fillStyle = TIER_C[tier]
        g.fillRect(-2 - gr / 2, shoulderY - 2 - gr / 2, gr, gr)
        g.globalAlpha = 1
        // coiled whip in hand
        g.fillStyle = WHIP
        g.fillRect(-11, shoulderY, 3, 3)
        g.fillRect(-12, shoulderY + 1, 1, 1)
    } else if (t === 'whip') {
        // the lash: extends over whipT, tier-colored, slight sine
        const prog = Math.min(1, p.whipT / Math.max(1, p.whipDur))
        const reach = Math.round(p.whipReach * Math.min(1, prog * 1.6))
        const c = TIER_C[p.whipTier] ?? WHIP
        px(4, shoulderY - 1, 5, 3, SKIN)     // extended arm
        lashTrail(g, c, prog, p.whipReach, shoulderY)  // the arc's after-image
        g.fillStyle = c
        const seg = 4
        for (let i = 0; i < reach; i += seg) {
            const wob = Math.round(Math.sin(i * 0.35 + prog * 6) * 2 * (1 - prog * 0.5))
            g.fillRect(8 + i, shoulderY + wob - (i > reach * 0.7 ? 1 : 0), Math.min(seg, reach - i), 2)
        }
        if (prog > 0.75) {                    // crack tip
            g.fillStyle = '#f8f8f8'
            g.fillRect(6 + reach, shoulderY - 2, 3, 5)
        }
        if (p.ms) msBall(g, 8 + reach, shoulderY - 1)  // the morning star ends the lash
    } else if (t === 'throw') {
        // the hurl: body-locked; arm winds back over the first third, then
        // drives forward — the dagger is already its own sprite in flight
        const prog = Math.min(1, p.stateT / THROW_TICKS)
        if (prog < 0.35) {
            px(-9, shoulderY, 4, 3, SKIN)        // arm wound back
            px(4, shoulderY, 3, 4, SKIN)
        } else {
            px(4, shoulderY - 2, 6, 3, SKIN)     // the drive, arm extended
            g.fillStyle = WHIP                   // coil kicks up on the back
            g.fillRect(-9, shoulderY - 5, 3, 3)
        }
    } else if (t === 'hurt') {
        px(-8, shoulderY - 2, 5, 3, SKIN)    // arms thrown back
        px(5, shoulderY - 3, 4, 3, SKIN)
    } else {
        px(5, shoulderY, 3, 6, SKIN)         // front arm holds the coil
        g.fillStyle = WHIP
        g.fillRect(6, shoulderY + 6, 2, 5)
        g.fillRect(5, shoulderY + 11, 4, 2)
        g.fillRect(4, shoulderY + 12, 2, 2)
    }
    g.restore()
}

// ── the bonewright ─────────────────────────────────────────────────────────
// 14w x 26h, feet at (x, y). facing via transform.
// The roost's wing (#12312): a charcoal body over grey membrane and one red
// eye that reads at a distance — the keep's only foe that comes from above.
// Perched it is a hanging teardrop that breathes on the torch sine; in the
// air the membrane flaps on its own clock; the dead swoop tumbles and leaves
// a fading pile of wing-dust where it landed.
function drawBat(g, b, tick) {
    const BODY = '#33333e', MEM = '#5a5a6c', MEM_D = '#42424e', EYE = '#d04848'
    g.save()
    g.translate(Math.round(b.x), Math.round(b.y))
    if (b.state === 'gone') {
        const k = Math.min(1, b.deadT / 40)
        g.globalAlpha = 1 - k
        g.fillStyle = MEM_D
        g.fillRect(-6, -2, 12, 2)
        g.fillStyle = BODY
        g.fillRect(-3, -4, 6, 2)
        g.globalAlpha = 1
        g.restore()
        return
    }
    if (b.state === 'fall') {
        g.rotate((GROUND_Y - b.y) * 0.12)
        g.fillStyle = MEM_D
        g.fillRect(-5, -4, 10, 8)
        g.fillStyle = BODY
        g.fillRect(-3, -6, 6, 6)
        g.restore()
        return
    }
    if (b.state === 'perch') {
        const sway = Math.sin(tick * 0.05)
        g.fillStyle = MEM
        g.fillRect(-5 + sway, -11, 2, 3); g.fillRect(3 + sway, -11, 2, 3)   // ear tufts
        g.fillStyle = MEM_D
        g.fillRect(-4 + sway, -8, 8, 12)                                    // folded wings
        g.fillStyle = BODY
        g.fillRect(-3 + sway, -10, 6, 5)                                    // shoulders + head
        g.fillStyle = MEM
        g.fillRect(-2 + sway, -2, 4, 5)                                     // hanging feet
        g.fillStyle = EYE
        g.fillRect(-1 + sway, -8, 2, 2)                                     // the eye that reads
        g.restore()
        return
    }
    // dive | hover | climb: the membrane on its own flap clock
    const wy = Math.round(Math.sin(b.t * 0.5) * 4)
    g.fillStyle = MEM
    g.fillRect(-10, -4 + wy, 7, 6)
    g.fillRect(3, -4 - wy, 7, 6)
    g.fillStyle = MEM_D
    g.fillRect(-12, -2 + wy, 4, 4)
    g.fillRect(8, -2 - wy, 4, 4)
    g.fillStyle = BODY
    g.fillRect(-3, -4, 6, 8)
    g.fillRect(-2, -7, 4, 3)
    g.fillStyle = EYE
    g.fillRect(-2, -6, 2, 2); g.fillRect(1, -6, 2, 2)
    g.fillStyle = MEM_D
    g.fillRect(-2, 4, 2, 2); g.fillRect(1, 4, 2, 2)
    g.restore()
}

function drawSkel(g, s, tick) {
    g.save()
    g.translate(Math.round(s.x), Math.round(s.y))
    if (s.facing < 0) g.scale(-1, 1)

    if (s.state === 'dead') {
        // crumble: bones scatter over SKEL_DEAD ticks, then a pile
        const k = Math.min(1, s.deadT / 40)
        g.globalAlpha = 1 - k * 0.7
        const spread = Math.round(k * 10)
        g.fillStyle = BONE
        g.fillRect(-7 - spread, -3, 4, 3)
        g.fillRect(-2, -2 - Math.round(k * 2), 5, 3)
        g.fillRect(4 + spread, -4 + Math.round(k * 3), 4, 3)
        g.fillRect(-4 + spread / 2, -8 + Math.round(k * 6), 3, 3)
        g.fillStyle = BONE_D
        g.fillRect(1 - spread / 2, -6 + Math.round(k * 5), 3, 2)
        g.globalAlpha = 1
        if (k >= 1) {                          // the pile that remains
            g.fillStyle = BONE_D
            g.fillRect(-8, -3, 16, 3)
            g.fillStyle = BONE
            g.fillRect(-5, -5, 4, 2); g.fillRect(2, -4, 3, 2)
        }
        g.restore()
        return
    }

    const hurtFlash = s.state === 'hurt' && Math.floor(tick / 2) % 2 === 0
    const px = (x, y, w, h, c) => { g.fillStyle = hurtFlash ? '#f8f8f8' : c; g.fillRect(x, y, w, h) }
    // The creep cadence (#13091): one leg swap per TICK aliased to a shimmer —
    // the column read as a pale totem with no motion at all. One swap per 8
    // ticks is the bonewright's own pace (SKEL_WALK is a creep): the walk reads
    // as steps, and standing its ground inside 12px becomes a slow weight
    // shift — bones shifting before the fight, the look page's idle law.
    const step = s.state === 'walk' ? (Math.floor(s.anim / 8) % 2) : 0
    // The breath: the skull rides a slow sine on the foe's OWN clock (s.anim),
    // the same law as the pendulum's micro-swing and the gilded candles'
    // breath — so the hourglass halves it and the stopwatch stills it with the
    // whole world. Motion, not fill: the same bones, one pixel apart.
    const bob = Math.round(Math.sin(s.anim * 0.055))

    // legs (bone shins)
    if (step) {
        px(-4, -9, 3, 7, BONE); px(2, -8, 3, 6, BONE_D)
        px(-5, -2, 4, 2, BONE_D); px(2, -2, 5, 2, BONE_D)
    } else {
        px(-4, -8, 3, 6, BONE); px(2, -8, 3, 6, BONE)
        px(-5, -2, 4, 2, BONE_D); px(2, -2, 4, 2, BONE_D)
    }
    // pelvis + spine + ribs
    px(-4, -12, 8, 3, BONE_D)
    px(-1, -20, 2, 8, BONE)
    px(-4, -19, 8, 2, BONE)
    px(-4, -16, 7, 2, BONE)
    px(-3, -13, 6, 2, BONE_D)
    // skull — the breath rides it (#13091): one pixel up on the inhale, one
    // down on the exhale, against the fixed ribcage
    px(-4, -26 + bob, 8, 6, BONE)
    px(-3, -20 + bob, 5, 2, BONE_D)                 // jaw
    px(-3, -24 + bob, 2, 2, hurtFlash ? '#f83600' : EYE)
    px(1, -24 + bob, 2, 2, hurtFlash ? '#f83600' : EYE)
    // arms + axe by state
    if (s.state === 'windup') {
        px(-6, -22, 3, 5, BONE)               // rear arm raised
        px(3, -26, 3, 6, BONE)
        drawAxe(g, 4, -30, -0.9)              // axe cocked overhead
    } else if (s.state === 'throw') {
        px(4, -21, 5, 3, BONE)                // arm extended after the release
        px(-6, -18, 3, 5, BONE)
    } else if (s.state === 'hurt') {
        px(-7, -20, 4, 3, BONE)
        px(4, -22, 4, 3, BONE)
        drawAxe(g, 5, -18, 0.6)
    } else {
        px(4, -19, 3, 6, BONE)                // walking axe, low
        drawAxe(g, 6, -14, 0.4 + step * 0.2)
        px(-6, -19, 3, 6, BONE)
    }
    g.restore()
}

function drawAxe(g, x, y, rot) {
    g.save()
    g.translate(x, y)
    g.rotate(rot)
    g.fillStyle = AXE_H
    g.fillRect(-1, -6, 2, 12)
    g.fillStyle = AXE_W
    g.fillRect(1, -6, 4, 3)
    g.fillRect(1, -3, 3, 2)
    g.fillStyle = '#8888a0'
    g.fillRect(1, -6, 1, 5)
    g.restore()
}

// ── the Iron Knight ────────────────────────────────────────────────────────
// 16w x 30h, feet at (x, y). facing via transform; drawn facing right. He
// never climbs — the floor is his hall, the gallery is yours to defend.
function drawKnight(g, k, tick) {
    g.save()
    g.translate(Math.round(k.x), Math.round(k.y))
    if (k.facing < 0) g.scale(-1, 1)

    if (k.state === 'dead') {
        // shatter: plates scatter over KNIGHT_DEAD ticks, then a wrecks pile
        const kk = Math.min(1, k.deadT / 40)
        g.globalAlpha = 1 - kk * 0.7
        const spread = Math.round(kk * 10)
        g.fillStyle = IRON
        g.fillRect(-8 - spread, -3, 5, 3)
        g.fillRect(-2, -2 - Math.round(kk * 2), 5, 3)
        g.fillRect(4 + spread, -4 + Math.round(kk * 3), 5, 3)
        g.fillRect(-4 + spread / 2, -9 + Math.round(kk * 7), 4, 3)
        g.fillStyle = IRON_D
        g.fillRect(1 - spread / 2, -7 + Math.round(kk * 5), 4, 2)
        g.globalAlpha = 1
        if (kk >= 1) {                          // the wreck that remains
            g.fillStyle = IRON_D
            g.fillRect(-9, -3, 18, 3)
            g.fillStyle = IRON
            g.fillRect(-6, -5, 5, 2); g.fillRect(2, -4, 4, 2)
        }
        g.restore()
        return
    }

    const hurtFlash = k.state === 'hurt' && Math.floor(tick / 2) % 2 === 0
    const px = (x, y, w, h, c) => { g.fillStyle = hurtFlash ? '#f8f8f8' : c; g.fillRect(x, y, w, h) }
    const step = k.state === 'walk' ? (Math.floor(k.anim) % 2) : 0

    // legs: plate greaves, heavy treads
    if (step) {
        px(-5, -10, 4, 8, IRON_D); px(2, -9, 4, 7, IRON_D)
        px(-6, -2, 5, 2, IRON); px(2, -2, 6, 2, IRON)
    } else {
        px(-5, -9, 4, 7, IRON_D); px(2, -9, 4, 7, IRON_D)
        px(-6, -2, 5, 2, IRON); px(2, -2, 5, 2, IRON)
    }
    // torso: cuirass, faulds, belt
    px(-7, -20, 14, 11, IRON)
    px(-7, -20, 14, 2, IRON_L)               // chest highlight
    px(-7, -16, 14, 1, IRON_D)               // belt line
    px(-6, -12, 12, 3, IRON_D)               // faulds
    // helm: great helm, ember slit
    px(-5, -28, 10, 8, IRON)
    px(-5, -28, 10, 2, IRON_L)               // crown highlight
    px(-4, -24, 8, 2, '#14141c')             // the slit
    px(-3, -24, 2, 2, hurtFlash ? '#f8f8f8' : VISOR)
    px(1, -24, 2, 2, hurtFlash ? '#f8f8f8' : VISOR)
    // arms + heavy axe by state
    if (k.state === 'windup') {
        px(-7, -24, 4, 6, IRON_D)            // rear arm raised
        px(4, -28, 4, 7, IRON_D)
        drawHeavyAxe(g, 5, -33, -1.0)        // axe cocked overhead
    } else if (k.state === 'throw') {
        px(5, -22, 6, 4, IRON_D)             // arm extended after the release
        px(-7, -19, 4, 6, IRON_D)
    } else if (k.state === 'hurt') {
        px(-9, -22, 5, 4, IRON_D)
        px(6, -24, 5, 4, IRON_D)
        drawHeavyAxe(g, 7, -20, 0.7)
    } else {
        px(5, -20, 4, 7, IRON_D)             // walking axe, low
        drawHeavyAxe(g, 7, -14, 0.4 + step * 0.2)
        px(-8, -20, 4, 7, IRON_D)
    }
    g.restore()
}

function drawHeavyAxe(g, x, y, rot) {
    g.save()
    g.translate(x, y)
    g.rotate(rot)
    g.fillStyle = IRON_D
    g.fillRect(-1, -8, 3, 16)                // long haft
    g.fillStyle = IRON_L
    g.fillRect(2, -8, 5, 5)                  // broad blade
    g.fillRect(2, -3, 4, 3)
    g.fillStyle = IRON
    g.fillRect(2, -8, 1, 8)
    g.restore()
}

// ── the Ashen Sovereign ────────────────────────────────────────────────────
// Two forms, one law drawn in pixels: the hood hides the crown, and the
// crown gleams only when it is bare — BOSS_EXPOSED, the one set whip,
// dagger and art read alike. ~38px tall, feet at (x, y), facing via
// transform. The veiled form is a hooded A-line robe with darkness where a
// face goes; the unveiled king is bone-white, a bare crown, a tattered hem.
// The unfold is the room's whole story: thirty-six ticks of burning veil.

// The unfold's light, one law: a shaft that fills the alcove's dark from the
// apex (y≈-134 local) to the floor — tapered, stepped bands with a near-white
// core and a pool laid on the throne's base. `lit` 0..1 is how fully the light
// burns; `gain` gutters it to nothing; the caller's feet are the origin.
function shaftOfLight(g, lit, tick, gain = 1) {
    if (gain <= 0) return
    const base = (0.24 + 0.36 * Math.min(1, lit) + 0.05 * Math.sin(tick * 0.5)) * gain
    // the shaft: eight stepped bands, narrow at the apex, wide at the floor —
    // never wider than the alcove's dark inside (±24); each band is layered so
    // the light falls off from the core instead of reading as a stone slab
    for (let i = 0; i < 8; i++) {
        const y = -134 + i * 17
        const hw = Math.round(4 + i * 1.6)
        g.fillStyle = LIGHT
        g.globalAlpha = Math.max(0, (base - i * 0.01) * 0.5)
        g.fillRect(-hw, y, hw * 2, 17)
        g.globalAlpha = Math.max(0, (base - i * 0.01) * 0.8)
        g.fillRect(-(hw - 3), y, (hw - 3) * 2, 17)
    }
    // the core: near-white, full height, widening where the shaft meets stone
    g.fillStyle = SHAFT
    g.globalAlpha = Math.min(0.9, base * 1.05)
    g.fillRect(-3, -130, 6, 96)
    g.fillRect(-5, -34, 10, 34)
    // the pool: light laid on the throne's stepped base and the stones around it
    g.fillStyle = LIGHT
    g.globalAlpha = Math.min(0.9, base * 0.9)
    g.fillRect(-22, -6, 44, 6)
    g.globalAlpha = Math.min(0.95, base * 1.2)
    g.fillRect(-14, -4, 28, 4)
    g.globalAlpha = 1
}

function drawSovereign(g, b, tick) {
    g.save()
    g.translate(Math.round(b.x), Math.round(b.y))
    if (b.facing < 0) g.scale(-1, 1)

    const flash = b.flash > 0 && Math.floor(tick / 2) % 2 === 0
    const px = (x, y, w, h, c) => { g.fillStyle = flash ? '#f8f8f8' : c; g.fillRect(x, y, w, h) }
    const bare = BOSS_EXPOSED.has(b.state)
    const king = b.phase === 2
    const demon = b.phase === 3
    const sway = b.state === 'stalk' ? (Math.floor(b.anim / 10) % 2) : 0

    if (b.state === 'dead') {
        // the crumble: the king comes apart into ash over BOSS_DEAD ticks,
        // and the crown outlives him — gold on the pile, under the wash.
        // The demon crumbles the same way (#8629): bone where the king had
        // bone, the robe's deeper ash where he had robe — and a few flame
        // embers ride his ash, because fire was his light.
        const kk = Math.min(1, b.deadT / 60)
        g.globalAlpha = Math.max(0, 1 - kk * 0.85)
        const fall = Math.round(kk * 22)
        px(-8, -24 + fall, 6, 10 - Math.round(kk * 6), demon ? DEMON : ROBE)
        px(2 + Math.round(kk * 3), -20 + fall, 6, 8, demon ? DEMON_D : ROBE_D)
        px(-3, -30 + Math.round(kk * 16), 7, 7, (king || demon) ? BONE : ROBE_D)
        g.fillStyle = ASH
        for (let i = 0; i < 7; i++) {
            const ax = -9 + ((i * 37 + b.deadT * 3) % 19)
            const ay = -6 + ((i * 23 + b.deadT * 5) % 14) - Math.round(kk * 10)
            g.fillRect(ax, ay, 2, 2)
        }
        if (demon) {
            for (let i = 0; i < 4; i++) {
                const seed = i * 61 + b.deadT * 2
                g.globalAlpha = Math.max(0, 0.8 - kk)
                g.fillStyle = i % 2 ? FLAME_B : FLAME_C
                g.fillRect(-8 + ((seed * 3) % 17), -8 + ((seed * 7) % 15) - Math.round(kk * 12), 2, 2)
            }
        }
        g.globalAlpha = 1
        if (kk >= 0.8) {                       // the pile that remains, and the crown
            g.fillStyle = ASH
            g.fillRect(-10, -4, 20, 4)
            g.fillStyle = ROBE_D
            g.fillRect(-6, -6, 5, 3); g.fillRect(3, -5, 4, 2)
            px(-3, -8, 7, 3, CROWN_D)
            px(-2, -9, 2, 2, CROWN)
        }
        g.restore()
        return
    }

    // ── the demon beneath the crown (#8629): its own cycle, drawn apart ──
    // The pale light was the king's; the demon brings the dark and the
    // fire. No shaft of light, no hood, no guarded crown — the crown is
    // fused between the horns and it never dims, because there is no weak
    // point left to guard.
    if (demon) {
        if (b.state === 'vanish') {
            // the fold-away: the demon sinks into his own shadow — the flame
            // guttering out with him, the alcove's dark closing back over
            const kk = b.stateT / 18
            g.globalAlpha = Math.max(0, 0.9 - kk)
            g.translate(0, Math.round(kk * 8))
            drawDemon(g, px, 0, 0, tick)
            g.globalAlpha = 1
            g.restore()
            return
        }
        if (b.state === 'emerge') {
            // materialising in his own flame — the column is fire now: the
            // figure rises through it over the grace beats
            const kk = Math.min(1, b.stateT / 8)
            flameColumn(g, 0.5 + 0.5 * kk, tick)
            g.globalAlpha = kk
            const rise = Math.round((1 - kk) * 6)
            g.translate(0, rise)
            drawDemon(g, px, 0, sway, tick)
            g.globalAlpha = 1
            g.restore()
            return
        }
        // the stalk, the recover, the volley's gather — the charge is flame's
        // own color at the leading hand, growing with the windup
        let charge = 0
        if (b.state === 'windup') charge = b.stateT / BOSS_DEMON_WINDUP
        drawDemon(g, px, leanOf(b.state), sway, tick, charge)
        g.restore()
        return
    }

    // ── the held breath between forms (#8629): the converge and the rise ──
    if (b.state === 'converge') {
        // the win wash interrupted: the pale light gutters out as the curse
        // gathers — violet embers falling INWARD to the crown's ash, the
        // king's figure thinning into the gathering. The room holds its
        // breath; the keeper watches the curse make something of itself.
        const kk = Math.min(1, b.stateT / BOSS_CONVERGE)
        shaftOfLight(g, Math.max(0, 0.8 - kk * 1.4), tick)
        g.save()
        g.globalAlpha = Math.max(0, 0.8 - kk)
        drawFigure(g, px, false, true, 0, 0, tick)
        g.restore()
        const n = 14
        for (let i = 0; i < n; i++) {
            const seed = i * 47
            const ang = (seed / n) * Math.PI * 2 + kk * 2.2
            const rad = (1 - kk) * (14 + (seed % 9))
            const ex = Math.round(Math.cos(ang) * rad)
            const ey = Math.round(-18 + Math.sin(ang) * rad * 0.6)
            g.globalAlpha = 0.5 + 0.4 * kk
            g.fillStyle = i % 3 === 0 ? CURSE_D : CURSE
            g.fillRect(ex, ey, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1)
        }
        // the crown's ash: a pale-gold point at the heart of the gathering
        g.globalAlpha = 0.3 + kk * 0.7
        g.fillStyle = CROWN
        g.fillRect(-2, -20, 4, 3)
        g.globalAlpha = 1
        g.restore()
        return
    }
    if (b.state === 'rise') {
        // the true form rises — the column is fire now (the pale light was
        // the king's): flame bands from the alcove's apex to the floor, the
        // demon rising through them, the fused crown catching the light last
        const kk = Math.min(1, b.stateT / BOSS_RISE)
        flameColumn(g, 0.4 + 0.6 * kk, tick)
        g.globalAlpha = Math.min(1, kk * 1.4)
        const rise = Math.round((1 - kk) * 10)
        g.translate(0, rise)
        drawDemon(g, px, 0, 0, tick, kk * 0.5)
        g.globalAlpha = 1
        g.restore()
        return
    }

    if (b.state === 'vanish') {
        // the fold-away: the figure rises into the shaft and thins, the light
        // guttering out with him — the alcove's dark closes back over the throne
        const kk = b.stateT / 18
        shaftOfLight(g, 1, tick, Math.max(0, 0.9 - kk) / 0.9)
        g.globalAlpha = Math.max(0, 0.9 - kk)
        const lift = -Math.round(kk * 10)
        px(-8, -24 + lift, 16, 24, ROBE)
        px(-5, -36 + lift, 10, 12, ROBE_D)
        g.globalAlpha = 1
        g.restore()
        return
    }

    if (b.state === 'emerge') {
        // materialising in the pale light — the shaft fills the alcove first,
        // the figure rises through it over the grace beats, the light hardening
        const kk = Math.min(1, b.stateT / 8)
        shaftOfLight(g, 0.5 + 0.5 * kk, tick)
        g.globalAlpha = kk
        const rise = Math.round((1 - kk) * 6)
        g.translate(0, rise)
        drawFigure(g, px, bare, king, 0, sway, tick)
        g.globalAlpha = 1
        g.restore()
        return
    }

    if (b.state === 'unveil') {
        // the curse sheds the robe: the shaft fills the alcove from apex to
        // floor as the veil burns away in violet embers — the king rises bare
        // into the light, the room holds its breath
        const kk = b.stateT / 36
        shaftOfLight(g, kk, tick)
        // the veil, burning out — the hood hides the crown even as it burns:
        // the bare crown belongs to the king rising, never to the veil falling
        if (kk < 0.9) {
            g.save()
            g.globalAlpha = Math.max(0, 1 - kk) * (1 - kk * 0.6)
            drawFigure(g, px, false, false, 0, 0, tick)
            g.restore()
            // the embers the veil burns into: violet, rising the shaft's
            // height, gathering as the burn takes hold
            const n = 8 + Math.round(kk * 8)
            const burn = Math.min(1, (1 - kk) * 2.2)
            for (let i = 0; i < n; i++) {
                const seed = i * 53
                const ex = -11 + ((seed + tick * (2 + (i % 3))) % 23)
                const ey = -4 - ((seed * 7 + tick * (5 + (i % 5))) % 126)
                const big = i % 5 !== 0
                g.globalAlpha = (i % 3 === 0 ? 0.9 : 0.55) * burn
                g.fillStyle = i % 4 === 0 ? CURSE_D : CURSE
                g.fillRect(ex, ey, big ? 2 : 1, big ? 2 : 1)
            }
        }
        g.globalAlpha = kk                     // the king, rising bare
        g.save()
        g.globalAlpha *= kk
        g.translate(0, Math.round((1 - kk) * 3))
        drawFigure(g, px, true, true, 0, 0, tick)
        g.restore()
        g.globalAlpha = 1
        g.restore()
        return
    }

    // the volley windup falls the hood back and gathers the curse; the dash
    // windup gathers it too — the king has no hood to fall, the lean is his
    let wind = 0, charge = 0
    if (b.state === 'windup') {
        wind = Math.min(1, b.stateT / 10)            // the hood falls in the first beats
        charge = b.stateT / BOSS_WINDUP              // the curse gathers to the bolts
    } else if (b.state === 'windup2') {
        charge = b.stateT / BOSS_DASH_WINDUP         // the king coils into the dash
    }
    drawFigure(g, px, bare, king, leanOf(b.state), sway, tick, wind, charge)
    g.restore()
}

// the charge's lean: back for the windup and the recoil, through for the dash
function leanOf(state) {
    if (state === 'windup2' || state === 'recover2') return -2
    if (state === 'dash') return 3
    return 0
}

// the figure itself — robe, hood or bone, crown or its absence, sleeves by
// state. `lean` shifts the upper body along the facing axis: back for the
// windup and the recoil, through for the dash; the hem stays planted.
// `bare` is the crown's law, read once. `wind` (0..1) falls the hood back in
// the volley windup; `charge` (0..1) gathers the curse's glow before the
// bolts or the dash leave (#8127 rule 2: the Sovereign's phases read).
function drawFigure(g, px, bare, king, lean, sway, tick, wind = 0, charge = 0) {
    const hem = sway ? 1 : 0
    const lx = lean                                  // upper-body shift (facing axis)
    // the robe: A-line to the floor, front edge catching the sconces
    px(-9 - hem, -6, 18 + hem * 2, 6, king ? ROBE_D : ROBE)     // hem (tattered when king)
    if (king) {
        px(-9, -2, 3, 2, ROBE); px(-4, -1, 4, 1, ROBE)          // the tatters
        px(2, -2, 3, 2, ROBE); px(6, -1, 3, 1, ROBE)
    }
    px(-7 + lx, -24, 14, 18, ROBE)                         // torso
    px(-7 + lx, -24, 3, 18, ROBE_D)                        // back shadow
    px(5 + lx, -24, 2, 18, ROBE_L)                         // front highlight
    px(-8 + lx, -26, 16, 3, ROBE)                          // shoulders
    // the curse's underglow at the hem — his light, violet
    g.globalAlpha = 0.5
    px(-8, -1, 16, 1, CURSE_D)
    g.globalAlpha = 1

    // sleeves by state: raised for the windup, trailing for the dash
    if (lean === -2) {                            // leaning back — one sleeve up behind
        px(-11 + lx, -30, 3, 9, ROBE_D)
        px(6 + lx, -20, 3, 7, ROBE_D)
    } else if (lean === 3) {                      // through the dash — arms tucked, hem trailing
        px(-12, -6, 5, 3, ROBE_D)
        px(6 + lx, -22, 3, 6, ROBE_D)
    } else {
        px(-10 + lx, -23, 3, 9, ROBE_D)
        px(7 + lx, -23, 3, 9, ROBE_D)
    }

    if (king) {
        // the unveiled king: bone-white (the dead), sockets lit by the curse
        px(-4 + lx, -33, 8, 7, BONE)
        px(-3 + lx, -31, 2, 2, '#14141c')
        px(1 + lx, -31, 2, 2, '#14141c')
        px(-3 + lx, -31, 1, 1, CURSE)
        px(2 + lx, -31, 1, 1, CURSE)
        px(-3 + lx, -27, 6, 1, BONE_D)         // the jaw's shadow
    } else {
        // the veiled form: the hood, and the darkness where a face goes.
        // In the volley windup the hood falls back off the head — thrown back
        // and up — baring the crown and the face's dark before the bolts
        // leave his hand (#8127 rule 2: the Sovereign's phases read)
        const hb = wind ? -Math.round(wind * 6) : 0
        const hv = wind ? -Math.round(wind * 3) : 0
        px(-5 + lx + hb, -36 + hv, 10, 10, ROBE)
        px(-3 + lx + hb, -38 + hv, 6, 2, ROBE)         // the peak
        if (wind) {
            px(-10 + lx + hb, -36 + hv, 2, 10, ROBE_D) // the back edge in shadow —
            px(-9 + lx + hb, -27 + hv, 4, 3, ROBE_D)   // cloth falling away, hem trailing
        }
        px(-3 + lx, -32, 6, 6, HOOD_D)                 // the face's dark, bared
    }

    // the crown: hidden under the hood, dim when guarded, gleaming when bare
    if (bare) {
        g.globalAlpha = 0.16 + 0.05 * Math.sin(tick * 0.35)
        g.fillStyle = CROWN
        g.fillRect(-8 + lx, -40, 16, 12)       // the gleam
        g.globalAlpha = 1
        px(-5 + lx, -35, 10, 3, CROWN)         // the band
        px(-5 + lx, -38, 2, 3, CROWN)          // the points
        px(-1 + lx, -39, 2, 4, CROWN)
        px(3 + lx, -38, 2, 3, CROWN)
        px(-5 + lx, -33, 10, 1, CROWN_D)
    } else if (king) {
        px(-5 + lx, -35, 10, 3, CROWN_D)       // guarded: the crown, dimmed
        px(-1 + lx, -37, 2, 2, CROWN_D)
    }
    // veiled and guarded: the hood keeps its secret — nothing drawn

    // the curse gathers before the volley / the dash — violet light building
    // at the Sovereign's leading hand, growing with the windup; the bolts (or
    // the dash) leave on the beat it has been gathering toward (#8127 rule 2)
    if (charge > 0) {
        const cr = Math.round(3 + charge * 8)
        const cx = 8, cy = -18
        g.globalAlpha = 0.18 + charge * 0.35
        g.fillStyle = CURSE_D
        g.fillRect(cx - Math.floor(cr / 2), cy - Math.floor(cr / 2), cr, cr)
        g.globalAlpha = 0.4 + charge * 0.5
        g.fillStyle = CURSE
        g.fillRect(cx - 2, cy - 2, 4, 4)
        g.globalAlpha = 1
    }
}

// the demon beneath the crown (#8629): the king's vessel is spent — what
// rises is broader, horned, crown-fused; bone-white face, sockets lit with
// fire's own orange, the curse's violet gone from him (the flame is his
// light now). ~42px tall, feet at the origin, facing via the caller's
// transform. `charge` (0..1) gathers the volley's flame at the leading
// hand, in the look page's flame family — never the curse's violet.
function drawDemon(g, px, lean, sway, tick, charge = 0) {
    const hem = sway ? 1 : 0
    const lx = lean
    // the body: broad-shouldered, A-line to the floor, tattered hem
    px(-10 - hem, -6, 20 + hem * 2, 6, DEMON_D)             // hem
    px(-10, -2, 4, 2, DEMON); px(-4, -1, 5, 1, DEMON)       // the tatters
    px(3, -2, 4, 2, DEMON); px(7, -1, 3, 1, DEMON)
    px(-8 + lx, -26, 16, 20, DEMON)                         // torso
    px(-8 + lx, -26, 4, 20, DEMON_D)                        // back shadow
    px(6 + lx, -26, 2, 20, DEMON_L)                         // front highlight
    px(-9 + lx, -28, 18, 3, DEMON)                          // shoulders (broad)
    // the flame's underglow at the hem — his light, orange now
    g.globalAlpha = 0.5
    px(-9, -1, 18, 1, FLAME_C)
    g.globalAlpha = 1
    // sleeves: trailing, the arms heavy
    px(-11 + lx, -25, 3, 10, DEMON_D)
    px(8 + lx, -25, 3, 10, DEMON_D)
    // the head: horned, bone-white, sockets lit with fire
    px(-5 + lx, -36, 10, 8, HORN)                           // the skull's dark
    px(-4 + lx, -35, 8, 6, BONE)                            // the bone face
    px(-3 + lx, -33, 2, 2, FLAME_C)                         // the sockets' fire
    px(1 + lx, -33, 2, 2, FLAME_C)
    px(-3 + lx, -33, 1, 1, FLAME_A)
    px(2 + lx, -33, 1, 1, FLAME_A)
    px(-3 + lx, -29, 6, 1, BONE_D)                          // the jaw's shadow
    // the horns: curved up from the skull, darker than the robe's shadow
    px(-7 + lx, -40, 2, 5, HORN)
    px(-8 + lx, -42, 2, 3, HORN)
    px(5 + lx, -40, 2, 5, HORN)
    px(6 + lx, -42, 2, 3, HORN)
    // the crown, fused between the horns — pale gold, and it never dims:
    // there is no hood left to hide it, and no weak point left to guard
    px(-4 + lx, -38, 8, 2, CROWN)
    px(-4 + lx, -40, 2, 2, CROWN)
    px(-1 + lx, -41, 2, 3, CROWN)
    px(2 + lx, -40, 2, 2, CROWN)
    // the charge gathers in flame at the leading hand — orange, not violet;
    // the white-hot heart reads before the volley leaves (#8127 rule 2's
    // law, the demon's own color)
    if (charge > 0) {
        const cr = Math.round(3 + charge * 8)
        const cx = 9, cy = -20
        g.globalAlpha = 0.18 + charge * 0.35
        g.fillStyle = FLAME_B
        g.fillRect(cx - Math.floor(cr / 2), cy - Math.floor(cr / 2), cr, cr)
        g.globalAlpha = 0.4 + charge * 0.5
        g.fillStyle = FLAME_C
        g.fillRect(cx - 2, cy - 2, 4, 4)
        g.fillStyle = FLAME_A
        g.fillRect(cx - 1, cy - 1, 2, 2)
        g.globalAlpha = 1
    }
}

// the rise's column — flame, not the king's pale light: the same stepped
// bands from the alcove's apex (y≈-134 local) to the floor, in the look
// page's flame family, with a white-hot core and a pool laid on the
// throne's base. `lit` 0..1 is how fully the fire burns.
function flameColumn(g, lit, tick) {
    const base = (0.3 + 0.4 * Math.min(1, lit) + 0.06 * Math.sin(tick * 0.7))
    for (let i = 0; i < 8; i++) {
        const y = -134 + i * 17
        const hw = Math.round(4 + i * 1.6)
        g.fillStyle = i % 2 ? FLAME_B : FLAME_C
        g.globalAlpha = Math.max(0, (base - i * 0.015) * 0.45)
        g.fillRect(-hw, y, hw * 2, 17)
        g.fillStyle = FLAME_A
        g.globalAlpha = Math.max(0, (base - i * 0.015) * 0.25)
        g.fillRect(-(hw - 3), y, (hw - 3) * 2, 17)
    }
    // the core: white-hot at the heart of the fire
    g.fillStyle = FLAME_A
    g.globalAlpha = Math.min(0.9, base)
    g.fillRect(-3, -130, 6, 96)
    // the pool: fire laid on the throne's stepped base and the stones around it
    g.fillStyle = FLAME_B
    g.globalAlpha = Math.min(0.8, base * 0.9)
    g.fillRect(-22, -6, 44, 6)
    g.globalAlpha = 1
}

// the Sovereign's curse bolts: flat violet shards at the keeper's height —
// the glow, the body, the hot center; the hitbox is the body (±4, ±3).
// The demon's flame (#8629) rides the same list and the same box, in
// fire's own colors — the glow, the body, the white-hot heart.
function drawBolts(g, gs) {
    for (const bo of gs.bolts) {
        if (bo.flame) {
            g.globalAlpha = 0.22
            g.fillStyle = FLAME_B
            g.fillRect(bo.x - 6, bo.y - 5, 12, 10)
            g.globalAlpha = 1
            g.fillStyle = FLAME_C
            g.fillRect(bo.x - 4, bo.y - 3, 8, 6)
            g.fillStyle = FLAME_B
            g.fillRect(bo.x - 4, bo.y - 1, 8, 2)
            g.fillStyle = FLAME_A
            g.fillRect(bo.x - 1, bo.y - 2, 3, 3)
            continue
        }
        g.globalAlpha = 0.22
        g.fillStyle = CURSE
        g.fillRect(bo.x - 6, bo.y - 5, 12, 10)
        g.globalAlpha = 1
        g.fillStyle = CURSE
        g.fillRect(bo.x - 4, bo.y - 3, 8, 6)
        g.fillStyle = CURSE_D
        g.fillRect(bo.x - 4, bo.y - 1, 8, 2)
        g.fillStyle = '#d898f8'
        g.fillRect(bo.x - 1, bo.y - 2, 3, 3)
    }
}

// ── set pieces ─────────────────────────────────────────────────────────────
function drawCandle(g, c, tick, iron = false) {
    if (!c.alive) return
    const x = Math.round(c.x), y = Math.round(c.y)
    const pulse = Math.sin(tick * 0.08)
    // curse aura
    g.globalAlpha = 0.25 + 0.1 * pulse
    g.fillStyle = CURSE
    g.fillRect(x - 9, y - 22, 18, 26)
    g.globalAlpha = 0.5
    g.fillStyle = CURSE_D
    g.fillRect(x - 7, y - 20, 14, 22)
    g.globalAlpha = 1
    if (iron) {
        // the iron candle: a blackened bracket rings the wax
        g.fillStyle = IRON_D
        g.fillRect(x - 5, y - 3, 10, 4)
        g.fillStyle = IRON
        g.fillRect(x - 4, y - 2, 8, 2)
    }
    // the candle itself — wax, drips, wick
    g.fillStyle = WAX
    g.fillRect(x - 3, y - 14, 6, 14)
    if (!iron) g.fillRect(x - 4, y - 2, 8, 3)  // pooled base
    g.fillStyle = '#d8ccb0'
    g.fillRect(x - 3, y - 10, 2, 5)           // drip shadow
    g.fillStyle = '#1a1424'
    g.fillRect(x, y - 17, 1, 3)               // wick
    flame(g, x, y - 16, tick, 7, 1)
}

function drawHeart(g, h, tick) {
    const x = Math.round(h.x), y = Math.round(h.y) + (h.landed ? Math.round(Math.sin(tick * 0.12) * 1.5) : 0)
    g.fillStyle = HEART_R
    g.fillRect(x - 3, y - 5, 3, 3); g.fillRect(x + 1, y - 5, 3, 3)
    g.fillRect(x - 4, y - 3, 9, 3)
    g.fillRect(x - 3, y, 7, 2)
    g.fillRect(x - 2, y + 2, 5, 2)
    g.fillRect(x - 1, y + 4, 3, 1)
    g.fillStyle = HEART_L
    g.fillRect(x - 3, y - 4, 2, 2)
}

// ── the hourglass ───────────────────────────────────────────────────────────
// Iron caps, pale glass in two bulbs, sand-gold charge in the top one and a
// flickering thread through the neck. The same glass hangs in the niche and
// rides the drop — one object, two homes.
function drawHourglass(g, x, y, tick) {
    g.fillStyle = IRON_D
    g.fillRect(x - 5, y - 9, 10, 2)
    g.fillRect(x - 5, y + 7, 10, 2)
    g.fillStyle = IRON
    g.fillRect(x - 5, y - 9, 10, 1)
    g.fillRect(x - 5, y + 8, 10, 1)
    // the pale bulbs — two triangles meeting at the neck
    g.fillStyle = PGLASS
    g.beginPath(); g.moveTo(x - 4, y - 7); g.lineTo(x + 4, y - 7); g.lineTo(x, y); g.closePath(); g.fill()
    g.beginPath(); g.moveTo(x - 4, y + 7); g.lineTo(x + 4, y + 7); g.lineTo(x, y); g.closePath(); g.fill()
    // the charge: sand fills the top bulb, a thread runs the neck
    g.fillStyle = SAND
    g.beginPath(); g.moveTo(x - 3, y - 6); g.lineTo(x + 3, y - 6); g.lineTo(x, y - 1); g.closePath(); g.fill()
    g.fillRect(x - 2, y + 6, 4, 1)                    // the mound below
    g.fillRect(x, y - 1 + (tick % 3), 1, 2)           // the flickering thread
    g.fillStyle = SAND_D
    g.fillRect(x - 3, y - 6, 1, 1)
}

// The cracked sconce: an arched niche cut into the brick above the ledge,
// iron-framed. While it stands the hourglass waits inside; broken, the frame
// is split and the sand lies scattered on the sill.
function drawNiche(g, gs, tick) {
    const x = NICHE.x, y = NICHE.y
    // the recess — an arched dark inset, sill resting on the ledge
    g.fillStyle = STONE_D
    g.fillRect(x - 12, y - 10, 24, 32)
    g.fillStyle = '#10131c'
    g.fillRect(x - 10, y - 8, 20, 30)
    g.beginPath(); g.arc(x, y - 8, 10, Math.PI, 0); g.fillStyle = '#10131c'; g.fill()
    g.fillStyle = STONE
    g.fillRect(x - 13, y + 22, 26, 3)
    if (gs.niche.alive) {
        // the iron jambs, whole
        g.fillStyle = IRON_D
        g.fillRect(x - 12, y - 8, 2, 30)
        g.fillRect(x + 10, y - 8, 2, 30)
        g.fillStyle = IRON
        g.fillRect(x - 12, y - 8, 1, 30)
        g.fillRect(x + 10, y - 8, 1, 30)
        // the shelf the glass stands on, and the glass
        g.fillStyle = IRON_D
        g.fillRect(x - 6, y + 16, 12, 2)
        drawHourglass(g, x, y + 6, tick)
    } else {
        // broken: jambs split, glass shards and sand on the sill
        g.fillStyle = IRON_D
        g.fillRect(x - 12, y - 8, 2, 11)
        g.fillRect(x + 10, y + 9, 2, 13)
        g.fillStyle = PGLASS
        g.fillRect(x - 4, y + 18, 2, 2)
        g.fillRect(x + 2, y + 20, 2, 1)
        g.fillStyle = SAND
        g.fillRect(x - 7, y + 21, 2, 1)
        g.fillRect(x + 3, y + 22, 3, 1)
        g.fillRect(x - 1, y + 23, 2, 1)
    }
}

// The hourglass on the floor of its hall: the same bob the heart rides once
// it lands, under a faint catch-light so the pale glass reads on stone.
function drawGlassdrop(g, d, tick) {
    const x = Math.round(d.x)
    const y = Math.round(d.y) + (d.landed ? Math.round(Math.sin(tick * 0.12) * 1.5) : 0)
    if (d.landed) {
        g.globalAlpha = 0.14 + 0.07 * Math.sin(tick * 0.12)
        g.fillStyle = PGLASS
        g.fillRect(x - 7, y - 14, 14, 20)
        g.globalAlpha = 1
    }
    drawHourglass(g, x, y - 4, tick)
}

// The banked cross of the knight's drop: the same bob the hourglass rides,
// under the same faint catch-light — steel, not glass (#7904 stage 2).
function drawCrossdrop(g, d, tick) {
    const x = Math.round(d.x)
    const y = Math.round(d.landed ? d.restY : d.y) + (d.landed ? Math.round(Math.sin(tick * 0.12) * 1.5) : 0)
    if (d.landed) {
        g.globalAlpha = 0.14 + 0.07 * Math.sin(tick * 0.12)
        g.fillStyle = ORB
        g.fillRect(x - 7, y - 12, 14, 18)
        g.globalAlpha = 1
    }
    g.fillStyle = IRON_D                      // the shadow ring behind the steel
    g.fillRect(x - 2, y - 9, 4, 14)
    g.fillStyle = AXE_W                       // the cross itself
    g.fillRect(x - 1, y - 8, 2, 12)
    g.fillRect(x - 4, y - 5, 8, 2)
    g.fillStyle = '#fff'
    g.fillRect(x - 1, y - 8, 1, 2)            // the catch-light on the shaft
}

// The banked axe of the knight's drop: the same bob the cross rides, the same
// faint catch-light — but the blade in the Iron Knight's own plate-tint, so
// held steel reads apart from the blessed cross (#8127 item 2).
function drawAxedrop(g, d, tick) {
    const x = Math.round(d.x)
    const y = Math.round(d.landed ? d.restY : d.y) + (d.landed ? Math.round(Math.sin(tick * 0.12) * 1.5) : 0)
    if (d.landed) {
        g.globalAlpha = 0.14 + 0.07 * Math.sin(tick * 0.12)
        g.fillStyle = IRON_L
        g.fillRect(x - 7, y - 12, 14, 18)
        g.globalAlpha = 1
    }
    g.fillStyle = AXE_H                       // the haft
    g.fillRect(x - 1, y - 7, 2, 11)
    g.fillStyle = IRON_L                      // the double blade
    g.fillRect(x - 4, y - 9, 3, 4)
    g.fillRect(x + 1, y - 9, 3, 4)
    g.fillStyle = '#fff'
    g.fillRect(x - 1, y - 7, 1, 2)            // the catch-light on the haft
}

// The holy water's drop: a corked flask of blessed water lying on the stone —
// the knight's second prize, pale glass where the axe is iron. It waits in its
// hall and banks on the walk-over, like every drop (#8127 stage 8).
function drawHwdrop(g, d, tick) {
    const x = Math.round(d.x)
    const y = Math.round(d.landed ? d.restY : d.y) + (d.landed ? Math.round(Math.sin(tick * 0.12) * 1.5) : 0)
    if (d.landed) {
        g.globalAlpha = 0.14 + 0.07 * Math.sin(tick * 0.12)
        g.fillStyle = '#c8dce8'
        g.fillRect(x - 7, y - 12, 14, 18)
        g.globalAlpha = 1
    }
    g.fillStyle = '#5c4a38'                    // the cork
    g.fillRect(x - 1, y - 10, 2, 3)
    g.fillStyle = '#c8dce8'                    // the glass
    g.fillRect(x - 3, y - 7, 6, 9)
    g.fillStyle = '#8fb8cc'                    // the water inside
    g.fillRect(x - 3, y - 3, 6, 5)
    g.fillStyle = '#e8f4fc'
    g.fillRect(x - 2, y - 6, 1, 2)            // the catch-light on the glass
}

// ── the stopwatch (#7904 stage 3) ───────────────────────────────────────────
// A steel pocket watch: the orb's own grey made clocklike — iron-ringed face,
// a crown on top, two white hands. One object, two homes: the sconce and the
// drop, exactly as the hourglass and the cross ride.
function drawWatch(g, x, y) {
    g.fillStyle = ORB
    g.beginPath(); g.arc(x, y, 3.4, 0, Math.PI * 2); g.fill()
    g.strokeStyle = IRON_D
    g.lineWidth = 1
    g.beginPath(); g.arc(x, y, 3.4, 0, Math.PI * 2); g.stroke()
    g.fillStyle = IRON_D
    g.fillRect(x - 1, y - 6, 2, 2)            // the crown
    g.strokeStyle = '#f4f4f8'
    g.beginPath()
    g.moveTo(x, y); g.lineTo(x + 1.8, y - 0.6)   // the minute hand
    g.moveTo(x, y); g.lineTo(x - 0.6, y + 2)     // the hour hand
    g.stroke()
}

// The stopwatch sconce: the cracked sconce's own arch in the east gallery
// wall — same recess, same iron jambs, same sill on the gallery ledge — but
// the watch inside is steel, and so are its shards when the whip breaks it.
function drawStopNiche(g, gs) {
    const x = STOP_NICHE.x, y = STOP_NICHE.y
    // the recess — an arched dark inset, sill resting on the gallery ledge
    g.fillStyle = STONE_D
    g.fillRect(x - 12, y - 10, 24, 32)
    g.fillStyle = '#10131c'
    g.fillRect(x - 10, y - 8, 20, 30)
    g.beginPath(); g.arc(x, y - 8, 10, Math.PI, 0); g.fillStyle = '#10131c'; g.fill()
    g.fillStyle = STONE
    g.fillRect(x - 13, y + 22, 26, 3)
    if (gs.stopNiche.alive) {
        // the iron jambs, whole
        g.fillStyle = IRON_D
        g.fillRect(x - 12, y - 8, 2, 30)
        g.fillRect(x + 10, y - 8, 2, 30)
        g.fillStyle = IRON
        g.fillRect(x - 12, y - 8, 1, 30)
        g.fillRect(x + 10, y - 8, 1, 30)
        // the shelf the watch stands on, and the watch
        g.fillStyle = IRON_D
        g.fillRect(x - 6, y + 16, 12, 2)
        drawWatch(g, x, y + 12)
    } else {
        // broken: jambs split, steel shards and iron dust on the sill
        g.fillStyle = IRON_D
        g.fillRect(x - 12, y - 8, 2, 11)
        g.fillRect(x + 10, y + 9, 2, 13)
        g.fillStyle = ORB
        g.fillRect(x - 4, y + 18, 2, 2)
        g.fillRect(x + 2, y + 20, 2, 1)
        g.fillStyle = IRON
        g.fillRect(x - 7, y + 21, 2, 1)
        g.fillRect(x + 3, y + 22, 3, 1)
        g.fillRect(x - 1, y + 23, 2, 1)
    }
}

// The banked stopwatch of the sconce's drop: the same bob the hourglass and
// the cross ride, under the same faint catch-light — steel, not glass.
function drawStopdrop(g, d, tick) {
    const x = Math.round(d.x)
    const y = Math.round(d.landed ? d.restY : d.y) + (d.landed ? Math.round(Math.sin(tick * 0.12) * 1.5) : 0)
    if (d.landed) {
        g.globalAlpha = 0.14 + 0.07 * Math.sin(tick * 0.12)
        g.fillStyle = ORB
        g.fillRect(x - 7, y - 10, 14, 16)
        g.globalAlpha = 1
    }
    drawWatch(g, x, y)
}

// ── the morning star (#8127) ────────────────────────────────────────────────
// The iron candle's relic: a steel orb with four iron flanges and one
// catch-light — the ORB's own grey, never sand-gold. One head, two homes:
// the drop on the gallery floor, and the ball that ends the keeper's lash
// once it is banked.
function msBall(g, x, y) {
    g.fillStyle = ORB
    g.fillRect(x - 2, y - 2, 5, 5)
    g.fillStyle = IRON_D
    g.fillRect(x - 3, y, 7, 1)             // the flanges, four directions
    g.fillRect(x, y - 3, 1, 7)
    g.fillRect(x - 3, y - 3, 1, 1)
    g.fillRect(x + 2, y - 3, 1, 1)
    g.fillRect(x - 3, y + 2, 1, 1)
    g.fillRect(x + 2, y + 2, 1, 1)
    g.fillStyle = '#fff'
    g.fillRect(x - 1, y - 1, 1, 1)         // the catch-light
}

// The morning star's drop: the same bob the hourglass, the cross and the
// watch ride, under the same faint catch-light — steel, not glass.
function drawMsdrop(g, d, tick) {
    const x = Math.round(d.x)
    const y = Math.round(d.landed ? d.restY : d.y) + (d.landed ? Math.round(Math.sin(tick * 0.12) * 1.5) : 0)
    if (d.landed) {
        g.globalAlpha = 0.14 + 0.07 * Math.sin(tick * 0.12)
        g.fillStyle = ORB
        g.fillRect(x - 6, y - 8, 12, 14)
        g.globalAlpha = 1
    }
    msBall(g, x, y)
}

// ── the item economy (#8127 stage 3) ────────────────────────────────────────
// The keep's pay, drawn in the shared drop grammar: the landed bob, the
// breathing glow, the catch-light. The coin is struck metal; the bell is the
// corridor's bone made tollable; the ring is the Sovereign's own — his gold,
// his violet, the one prize the throne room keeps for itself.
function drawCoin(g, d, tick) {
    const x = Math.round(d.x)
    const y = Math.round(d.landed ? d.restY : d.y) + (d.landed ? Math.round(Math.sin(tick * 0.12) * 1.5) : 0)
    if (d.landed) {
        g.globalAlpha = 0.14 + 0.07 * Math.sin(tick * 0.12)
        g.fillStyle = GOLD
        g.fillRect(x - 5, y - 8, 10, 12)
        g.globalAlpha = 1
    }
    g.fillStyle = GOLD_D                      // the rim — struck metal in shadow
    g.beginPath(); g.arc(x, y - 3, 4, 0, Math.PI * 2); g.fill()
    g.fillStyle = GOLD                        // the struck face
    g.beginPath(); g.arc(x, y - 3, 3, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#fff8e6'
    g.fillRect(x - 1, y - 5, 1, 2)            // the catch-light on the face
}

// The fallen's meat (#12323): the wage law's turn — every fourth coin-wage
// the keep pays becomes a roast instead. A chop of red meat with the bone
// still in it, resting on the floor like any drop, breathing a warm glow
// once it lands. No gold anywhere: this is blood's color, not the keep's.
function drawMeat(g, d, tick) {
    const x = Math.round(d.x)
    const y = Math.round(d.landed ? d.restY : d.y) + (d.landed ? Math.round(Math.sin(tick * 0.12) * 1.5) : 0)
    if (d.landed) {
        g.globalAlpha = 0.12 + 0.06 * Math.sin(tick * 0.12)
        g.fillStyle = MEAT
        g.fillRect(x - 6, y - 10, 12, 13)
        g.globalAlpha = 1
    }
    g.fillStyle = MEAT_D                      // the shadow side of the chop
    g.fillRect(x - 5, y - 5, 10, 5)
    g.fillStyle = MEAT                        // the red of the meat
    g.fillRect(x - 5, y - 8, 8, 5)
    g.fillStyle = '#c87850'                   // the sear's catch-light
    g.fillRect(x - 4, y - 8, 3, 1)
    g.fillStyle = BONE                        // the bone still in the chop
    g.fillRect(x + 3, y - 10, 2, 6)
    g.fillRect(x + 2, y - 11, 4, 2)
}

// The ancestral bell: the bonewright's own toll — bone-white, the corridor's
// color, with the keep's gold clapper at its heart. One per run; it hangs in
// the air where the wright fell, like any drop.
function drawBell(g, d, tick) {
    const x = Math.round(d.x)
    const y = Math.round(d.landed ? d.restY : d.y) + (d.landed ? Math.round(Math.sin(tick * 0.12) * 1.5) : 0)
    if (d.landed) {
        g.globalAlpha = 0.14 + 0.07 * Math.sin(tick * 0.12)
        g.fillStyle = BONE
        g.fillRect(x - 6, y - 10, 12, 14)
        g.globalAlpha = 1
    }
    const by = y - 5                          // the bell's body, above its rest point
    g.fillStyle = BONE_D                      // the far side, in shadow
    g.beginPath(); g.moveTo(x - 4, by + 3); g.quadraticCurveTo(x, by - 6, x + 4, by + 3); g.closePath(); g.fill()
    g.fillStyle = BONE                        // the bone-white face
    g.beginPath(); g.moveTo(x - 3, by + 3); g.quadraticCurveTo(x - 0.5, by - 5, x + 2, by + 3); g.closePath(); g.fill()
    g.fillStyle = GOLD                        // the clapper — the toll's heart
    g.beginPath(); g.arc(x, by + 4, 1.4, 0, Math.PI * 2); g.fill()
    g.fillStyle = BONE_D
    g.fillRect(x - 1, by - 6, 2, 2)           // the hanger loop
}

// The Sovereign's ring: his gold band, his violet gem — the throne room's own
// prize, dropped where the veil burned. No glow box beyond the shared grammar:
// the ring is small, and it knows what it is.
function drawRingdrop(g, d, tick) {
    const x = Math.round(d.x)
    const y = Math.round(d.landed ? d.restY : d.y) + (d.landed ? Math.round(Math.sin(tick * 0.12) * 1.5) : 0)
    if (d.landed) {
        g.globalAlpha = 0.14 + 0.07 * Math.sin(tick * 0.12)
        g.fillStyle = GOLD
        g.fillRect(x - 5, y - 9, 10, 12)
        g.globalAlpha = 1
    }
    const ry = y - 3
    g.strokeStyle = GOLD                      // the band
    g.lineWidth = 2
    g.beginPath(); g.arc(x, ry, 3.4, 0, Math.PI * 2); g.stroke()
    g.fillStyle = CURSE                       // the gem — the Sovereign's own violet
    g.beginPath(); g.arc(x, ry - 4, 1.8, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#fff8e6'
    g.fillRect(x - 1, ry - 5, 1, 1)           // the gem's catch-light
}

// ── the clock room (slice 7) ────────────────────────────────────────────────
// The pendulum: the room's one moving piece of scenery — deterministic like
// everything here (a sine of the tick, no rng), sand-gold under the frozen
// face. The gilded candles: the hall candles' own shape with spent time's
// colors — a sand-gold aura, a gold band, a gold flame (the accent law:
// sand-gold is the hourglass and spent time, never the curse's violet).
function drawPendulum(g, tick) {
    const px = 128, py = 116
    const ang = 0.30 * Math.sin(tick * 0.045)
    const len = 60
    const bx = px + Math.sin(ang) * len
    const by = py + Math.cos(ang) * len
    g.strokeStyle = IRON_D
    g.lineWidth = 2
    g.beginPath(); g.moveTo(px, py); g.lineTo(bx, by); g.stroke()
    g.lineWidth = 1
    g.fillStyle = SAND_D
    g.beginPath(); g.arc(bx, by, 6, 0, Math.PI * 2); g.fill()
    g.fillStyle = SAND
    g.beginPath(); g.arc(bx - 1, by - 1, 4, 0, Math.PI * 2); g.fill()
}

// The gilded flame's own voice (#7887 item 3): the hall flames flicker
// nervous and fast; spent time does not — it BREATHES. One slow sine at the
// pendulum's own pace swells and dims the whole candle, and the core is a
// warm near-white heart that climbs and brightens on the inhale, so the room
// reads as time made visible rather than five hall candles in gold. The
// silhouette stays the hall flame's own (the accent law's shape, spent
// time's colors) — only the motion language is the gilded one's.
const GCORE = '#fff4d0'     // the warm core — spent time's near-white heart

function gildedFlame(g, x, y, tick, seed) {
    const breathe = Math.sin(tick * 0.045 + seed)        // the pendulum's pace
    const waver = Math.sin(tick * 0.11 + seed * 1.9)     // a soft edge, not a flicker
    const h = 5 + Math.round(breathe * 1.4 + waver * 0.6)
    g.fillStyle = SAND_D
    g.fillRect(x - 2, y - h + 2, 4, h - 1)
    g.fillStyle = SAND
    g.fillRect(x - 1, y - h + 1, 2, h - 2)
    // the warm core — climbs with the inhale
    const ch = Math.max(1, h - 3 + Math.round((breathe + 1) / 2))
    g.globalAlpha = 0.65 + 0.35 * (breathe + 1) / 2
    g.fillStyle = GCORE
    g.fillRect(x, y - h + 3, 1, ch)
    g.globalAlpha = 1
    // the breathing halo — sand-gold, swelling with the flame
    g.globalAlpha = 0.08 + 0.07 * (breathe + 1) / 2
    g.fillStyle = SAND
    g.fillRect(x - 6, y - h - 3, 12, h + 8)
    g.globalAlpha = 1
}

function drawTimeCandle(g, tc, tick) {
    if (!tc.alive) return
    const x = Math.round(tc.x), y = Math.round(tc.y)
    // one slow breath across the whole candle — aura and flame share the phase
    const breathe = Math.sin(tick * 0.045 + x % 7)
    // the sand-gold aura
    g.globalAlpha = 0.22 + 0.1 * breathe
    g.fillStyle = SAND
    g.fillRect(x - 9, y - 22, 18, 26)
    g.globalAlpha = 0.40 + 0.08 * breathe
    g.fillStyle = SAND_D
    g.fillRect(x - 7, y - 20, 14, 22)
    g.globalAlpha = 1
    // the candle — pale wax, a gold band, a gold flame
    g.fillStyle = WAX
    g.fillRect(x - 3, y - 14, 6, 14)
    g.fillRect(x - 4, y - 2, 8, 3)
    g.fillStyle = SAND
    g.fillRect(x - 3, y - 8, 6, 2)
    g.fillStyle = '#d8ccb0'
    g.fillRect(x - 3, y - 10, 2, 5)
    g.fillStyle = '#1a1424'
    g.fillRect(x, y - 17, 1, 3)
    gildedFlame(g, x, y - 16, tick, x % 7)
}

// The gilded block on the Vigil gallery, and the doorway its breaking leaves:
// the original's point-block language ("whip the block for 1000 pts") — but
// the prize here is the room, so the block itself pays nothing (the niche's
// law: no score for scenery). Broken, the gallery's left end opens: an arch
// down into the dark, gold-trimmed, a faint glow breathing inside, and the
// block's rubble on the sill where it stood.
function drawClockBlock(g, gs, tick) {
    const b = gs.clockBlock
    if (b.alive) {
        const x = Math.round(b.x), y = Math.round(b.y)
        g.fillStyle = STONE_D
        g.fillRect(x - 8, y - 8, 16, 16)
        g.fillStyle = STONE
        g.fillRect(x - 7, y - 7, 14, 14)
        g.fillStyle = STONE_L
        g.fillRect(x - 7, y - 7, 14, 2)
        // the veins — deterministic, the weathering's own language
        g.fillStyle = SAND
        g.fillRect(x - 5, y - 4, 3, 1); g.fillRect(x - 3, y - 3, 1, 3)
        g.fillRect(x + 1, y - 6, 1, 4); g.fillRect(x + 2, y - 3, 4, 1)
        g.fillRect(x - 2, y + 2, 4, 1); g.fillRect(x + 3, y + 1, 1, 4)
        g.fillStyle = SAND_D
        g.fillRect(x - 6, y + 5, 2, 2); g.fillRect(x + 4, y - 5, 2, 1)
        // the shimmer — the block knows what it hides
        g.globalAlpha = 0.14 + 0.08 * Math.sin(tick * 0.06)
        g.fillStyle = '#fff0b0'
        g.fillRect(x - 8, y - 8, 16, 16)
        g.globalAlpha = 1
    } else {
        const dx = GALLERY.l + 6
        const dy = GALLERY.y
        g.fillStyle = STONE_D
        g.fillRect(dx - 12, dy - 40, 24, 40)
        g.fillStyle = '#0a0810'
        g.fillRect(dx - 9, dy - 36, 18, 36)
        g.beginPath(); g.arc(dx, dy - 36, 9, Math.PI, 0); g.fillStyle = '#0a0810'; g.fill()
        g.strokeStyle = 'rgba(248,208,112,0.5)'
        g.lineWidth = 1
        g.beginPath()
        g.moveTo(dx - 10, dy)
        g.lineTo(dx - 10, dy - 36)
        g.arc(dx, dy - 36, 10, Math.PI, 0)
        g.lineTo(dx + 10, dy)
        g.stroke()
        g.globalAlpha = 0.10 + 0.05 * Math.sin(tick * 0.05)
        g.fillStyle = SAND
        g.fillRect(dx - 8, dy - 34, 16, 34)
        g.globalAlpha = 1
        // the pendulum's idle micro-swing (#7887 item 6): the door is open and
        // the keep breathes around it — a whisper of the room's one moving piece
        // swings inside the arch at the pendulum's own pace (the same
        // deterministic sine, tick·0.045) at micro-amplitude: a faint iron rod
        // and the small sand-gold glint where the glow catches the bob. The
        // secret reads as "something in there never rests" without opening the
        // room — presentation only, the audited sim never learns it happened.
        const swing = 0.12 * Math.sin(tick * 0.045)
        const pvx = dx, pvy = dy - 34
        const sbx = pvx + Math.sin(swing) * 26
        const sby = pvy + Math.cos(swing) * 26
        g.strokeStyle = 'rgba(58,58,74,0.55)'   // the real rod's own iron, a whisper
        g.lineWidth = 1
        g.beginPath(); g.moveTo(pvx, pvy); g.lineTo(sbx, sby); g.stroke()
        g.fillStyle = SAND_D
        g.beginPath(); g.arc(sbx, sby, 2, 0, Math.PI * 2); g.fill()
        g.fillStyle = SAND
        g.fillRect(Math.round(sbx) - 1, Math.round(sby) - 1, 1, 1)   // the glint
        // the rubble where the block stood
        const x = Math.round(b.x)
        g.fillStyle = STONE_D
        g.fillRect(x - 6, dy - 3, 4, 3); g.fillRect(x + 1, dy - 2, 3, 2); g.fillRect(x - 2, dy - 2, 2, 2)
        g.fillStyle = SAND
        g.fillRect(x - 5, dy - 4, 2, 1); g.fillRect(x + 2, dy - 3, 1, 1)
    }
}

// ── the corridor's bone (#8135) ─────────────────────────────────────────────
// The bone pillar: the corridor's architecture, standing floor to skull. The
// whip answers it (the clock block's own law — the block knows what it hides;
// the pillar knows the lash): a faint shimmer while it stands. Broken, it is
// rubble — the pillars stay broken; a room is a place, not a once.
function drawBonePillar(g, x, alive, tick) {
    const top = GROUND_Y - 40
    if (alive) {
        // the shaft — a dark body, a lit face, four courses of bone
        g.fillStyle = BONE_D
        g.fillRect(x - 8, top, 16, 40)
        g.fillStyle = BONE
        g.fillRect(x - 7, top + 1, 14, 38)
        g.fillStyle = BONE_D
        for (let i = 1; i < 4; i++) g.fillRect(x - 7, top + 1 + i * 9, 14, 1)
        // the rib notches — the weathering's own language, deterministic
        g.fillRect(x - 5, top + 4, 2, 3)
        g.fillRect(x + 3, top + 13, 2, 3)
        g.fillRect(x - 4, top + 22, 2, 3)
        g.fillRect(x + 2, top + 31, 2, 3)
        // the skull crown — a small skull caps the column
        g.fillStyle = BONE
        g.fillRect(x - 5, top - 7, 10, 8)
        g.fillStyle = '#1a1620'
        g.fillRect(x - 3, top - 5, 2, 2)
        g.fillRect(x + 1, top - 5, 2, 2)
        g.fillStyle = BONE_D
        g.fillRect(x - 2, top - 1, 4, 1)
        // the shimmer — the pillar knows the whip
        g.globalAlpha = 0.10 + 0.06 * Math.sin(tick * 0.06 + x * 0.7)
        g.fillStyle = '#fff0d8'
        g.fillRect(x - 8, top - 7, 16, 47)
        g.globalAlpha = 1
    } else {
        // the rubble — bone scattered at the base, the crown on its side
        g.fillStyle = BONE
        g.fillRect(x - 7, GROUND_Y - 3, 4, 3)
        g.fillRect(x - 2, GROUND_Y - 2, 3, 2)
        g.fillRect(x + 3, GROUND_Y - 4, 4, 4)
        g.fillStyle = BONE_D
        g.fillRect(x - 5, GROUND_Y - 1, 3, 1)
        g.fillRect(x + 1, GROUND_Y - 1, 2, 1)
        g.fillRect(x + 6, GROUND_Y - 2, 2, 2)
        // the skull, on its side among the shards
        g.fillStyle = BONE
        g.fillRect(x - 1, GROUND_Y - 7, 6, 5)
        g.fillStyle = '#1a1620'
        g.fillRect(x + 1, GROUND_Y - 6, 1, 2)
        g.fillStyle = BONE_D
        g.fillRect(x + 3, GROUND_Y - 3, 2, 1)
    }
}

// The bone door of the Gate Hall — the pillar standing in the west corner,
// and the arch it leaves when broken. The door is not a prize (no score — the
// clock block's law): the arch is the corridor's mouth, and the bone light
// inside is the corridor's own.
function drawBoneDoor(g, gs, tick) {
    if (gs.boneDoor.alive) {
        drawBonePillar(g, BONE_DOOR_X, true, tick)
        return
    }
    const dx = BONE_DOOR_X
    const dy = GROUND_Y
    g.fillStyle = STONE_D
    g.fillRect(dx - 12, dy - 40, 24, 40)
    g.fillStyle = '#0a0810'
    g.fillRect(dx - 9, dy - 36, 18, 36)
    g.beginPath(); g.arc(dx, dy - 36, 9, Math.PI, 0); g.fillStyle = '#0a0810'; g.fill()
    g.strokeStyle = 'rgba(232,224,200,0.4)'   // bone trim, not gold — the corridor's own light
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(dx - 10, dy)
    g.lineTo(dx - 10, dy - 36)
    g.arc(dx, dy - 36, 10, Math.PI, 0)
    g.lineTo(dx + 10, dy)
    g.stroke()
    g.globalAlpha = 0.10 + 0.05 * Math.sin(tick * 0.05)
    g.fillStyle = BONE
    g.fillRect(dx - 8, dy - 34, 16, 34)
    g.globalAlpha = 1
    // the rubble where the pillar stood — the doorway remembers what broke it
    g.fillStyle = BONE_D
    g.fillRect(dx - 10, dy - 2, 4, 2)
    g.fillRect(dx + 5, dy - 3, 3, 3)
    g.fillStyle = BONE
    g.fillRect(dx - 7, dy - 4, 3, 2)
    g.fillRect(dx + 2, dy - 2, 2, 2)
}

function drawAxes(g, gs) {
    for (const a of gs.axes) {
        g.save()
        g.translate(Math.round(a.x), Math.round(a.y))
        g.rotate(a.spin)
        g.fillStyle = AXE_H
        g.fillRect(-1, -5, 2, 10)
        g.fillStyle = AXE_W
        g.fillRect(1, -5, 3, 3)
        g.fillRect(-4, -5, 3, 3)
        g.restore()
    }
}

// ── the keeper's steel ─────────────────────────────────────────────────────
// A dagger in flight: flat, fast, no arc — a hilt, a crossguard, and a
// straight blade pointing where it travels. One heart bought this throw.
function drawDaggers(g, gs) {
    for (const d of gs.daggers) {
        g.save()
        g.translate(Math.round(d.x), Math.round(d.y))
        if (d.vx < 0) g.scale(-1, 1)
        g.fillStyle = BOOT                          // grip
        g.fillRect(-6, -1, 3, 2)
        g.fillStyle = BELT                          // crossguard
        g.fillRect(-3, -2, 1, 4)
        g.fillStyle = AXE_W                         // blade steel
        g.fillRect(-2, -1, 6, 2)
        g.fillStyle = '#8888a0'
        g.fillRect(4, -1, 2, 1)                     // tip catches less light
        g.globalAlpha = 0.4                         // the whiff of speed
        g.fillStyle = AXE_W
        g.fillRect(-10, 0, 4, 1)
        g.globalAlpha = 1
        g.restore()
    }
}

// The keeper's own hurled axe: the knight's steel arcing under its own weight,
// turning end over end — one heart and one banked charge bought this throw
// (#8127 item 2). The blade rides the plate-tint, apart from the cross's
// blessed steel, so two kinds of thrown steel never read alike.
function drawPaxes(g, gs) {
    for (const a of gs.paxes) {
        const px = Math.round(a.x)
        const py = Math.round(a.y)
        g.globalAlpha = 0.35                          // the whiff of speed
        g.fillStyle = IRON_L
        g.fillRect(px - (a.vx >= 0 ? 8 : -4), py, 4, 1)
        g.globalAlpha = 1
        g.save()
        g.translate(px, py)
        g.rotate(a.spin)
        g.fillStyle = AXE_H                          // the haft
        g.fillRect(-1, -5, 2, 10)
        g.fillStyle = IRON_L                        // the double blade
        g.fillRect(1, -5, 3, 3)
        g.fillRect(-4, -5, 3, 3)
        g.restore()
    }
}

// The keeper's flask: glass and cork turning end over end, the water inside
// sloshing pale — one heart and one banked charge bought this lob (#8127
// stage 8). The whiff of speed trails it like the axe's, but the glass is its
// own color: water, never steel.
function drawBottles(g, gs) {
    for (const b of gs.bottles) {
        const bx = Math.round(b.x)
        const by = Math.round(b.y)
        g.globalAlpha = 0.35                          // the whiff of speed
        g.fillStyle = '#c8dce8'
        g.fillRect(bx - (b.vx >= 0 ? 8 : -4), by, 4, 1)
        g.globalAlpha = 1
        g.save()
        g.translate(bx, by)
        g.rotate(b.spin)
        g.fillStyle = '#5c4a38'                       // the cork
        g.fillRect(-1, -7, 2, 3)
        g.fillStyle = '#c8dce8'                       // the glass
        g.fillRect(-3, -4, 6, 9)
        g.fillStyle = '#8fb8cc'                       // the water inside
        g.fillRect(-3, -1, 6, 6)
        g.fillStyle = '#e8f4fc'
        g.fillRect(-2, -3, 1, 2)                      // the catch-light
        g.restore()
    }
}

// The holy water's pillar: blessed fire, pale gold where the hall's own flame
// is iron-orange — the water's voice in light. It gutters with its last ticks
// and the base glow thins with it (#8127 stage 8).
const HW_FLAME = ['#f8c860', '#f8e0a0', '#fff8d8']
function drawFlames(g, gs, tick) {
    for (const fl of gs.flames) {
        const life = Math.min(1, fl.t / 30)           // gutters in the last half-second
        const size = 0.5 + 1.3 * life
        g.globalAlpha = 0.10 + 0.08 * life
        g.fillStyle = '#f8e0a0'
        g.fillRect(fl.x - 8, GROUND_Y - 5, 16, 5)     // the base glow on the stone
        g.globalAlpha = 1
        flame(g, fl.x, GROUND_Y, tick, fl.x * 0.7, size, HW_FLAME)
        flame(g, fl.x - 3, GROUND_Y, tick * 1.13, fl.x * 0.7 + 2.1, size * 0.65, HW_FLAME)
        flame(g, fl.x + 3, GROUND_Y, tick * 0.87, fl.x * 0.7 + 4.2, size * 0.65, HW_FLAME)
    }
}

// The hurled cross: the same steel cross turning as it flies, the whiff of
// speed trailing behind it — one heart bought this throw too (#7904 stage 2).
function drawCrosses(g, gs) {
    for (const c of gs.crosses) {
        const x = Math.round(c.x)
        const y = Math.round(c.y)
        g.globalAlpha = 0.35
        g.fillStyle = AXE_W
        if (c.vx >= 0) g.fillRect(x - 9, y - 1, 5, 2)
        else g.fillRect(x + 5, y - 1, 5, 2)
        g.globalAlpha = 1
        g.save()
        g.translate(x, y)
        g.rotate(c.t * 0.25)
        g.fillStyle = AXE_W
        g.fillRect(-1, -5, 2, 10)
        g.fillRect(-4, -3, 8, 2)
        g.fillStyle = '#fff'
        g.fillRect(-1, -5, 1, 2)
        g.restore()
    }
}

// ── the world frame ────────────────────────────────────────────────────────
export function paintWorld(ctx, gs, tick) {
    const room2 = gs.room === 2
    const room1 = gs.room === 1
    const room3 = gs.room === 3
    const room4 = gs.room === 4
    const room5 = gs.room === 5
    if (room5) { if (!bg5) bg5 = buildBackground5() }
    else if (room4) { if (!bg4) bg4 = buildBackground4() }
    else if (room3) { if (!bg3) bg3 = buildBackground3() }
    else if (room2) { if (!bg2) bg2 = buildBackground2() }
    else if (room1) { if (!bg1) bg1 = buildBackground1() } else if (!bg) bg = buildBackground()
    ctx.drawImage(room5 ? bg5 : room4 ? bg4 : room3 ? bg3 : room2 ? bg2 : room1 ? bg1 : bg, 0, 0)

    if (room5) {
        // the cathedral top: the vigil candles are the only warm lights, the
        // heads the only curse — and the empty throne is the room (in bg5)
        for (const ac of gs.apex.candles) drawCandle(ctx, ac, tick)
        for (const gh of gs.gorgons) drawGorgon(ctx, gh, tick)
    } else if (room4) {
        // the corridor: the pillars stand or lie, the bonewright walks — and
        // two torches hold the dark back a little. The corridor's own light
        // is bone; the torches are a concession to the keeper's eyes.
        torch(ctx, 56, 120, tick, 2.2)
        torch(ctx, 200, 120, tick, 5.1)
        for (let i = 0; i < gs.corridor.pillars.length; i++) {
            drawBonePillar(ctx, CORRIDOR_PILLAR_XS[i], gs.corridor.pillars[i], tick)
        }
        drawSkel(ctx, gs.corridorFoe, tick)
    } else if (room3) {
        // the clock room: the pendulum is the only moving scenery, the gilded
        // candles the only lights — and no foe walks here
        drawPendulum(ctx, tick)
        for (const tc of gs.clock.candles) drawTimeCandle(ctx, tc, tick)
    } else if (room2) {
        // the throne room: no torches — the two violet sconces on the pillars
        // and the Sovereign's own column are the only lights down here
        sconce(ctx, 132, 126, tick, 2.9)
        sconce(ctx, 220, 126, tick, 5.6)
        drawSovereign(ctx, gs.boss, tick)
        drawBolts(ctx, gs)
    } else {
        torch(ctx, 30, 120, tick, 1.7)
        if (room1) {
            // the east torch yields the wall to the stopwatch sconce (#7904):
            // at 226 its bracket would straddle the sconce's arch, so room 1
            // hangs it a bay west, clear of the niche
            torch(ctx, 200, 120, tick, 4.2)
            drawStopNiche(ctx, gs)
            drawCandle(ctx, gs.ironCandle, tick, true)
            drawClockBlock(ctx, gs, tick)
            drawKnight(ctx, gs.knight, tick)
        } else {
            torch(ctx, 226, 120, tick, 4.2)
            drawBoneDoor(ctx, gs, tick)
            drawNiche(ctx, gs, tick)
            drawCandle(ctx, gs.candle, tick)
            drawSkel(ctx, gs.skeleton, tick)
            drawBat(ctx, gs.bat, tick)
        }
    }
    if (gs.heart) drawHeart(ctx, gs.heart, tick)
    if (gs.glassdrop) drawGlassdrop(ctx, gs.glassdrop, tick)
    if (gs.crossdrop) drawCrossdrop(ctx, gs.crossdrop, tick)
    if (gs.axedrop) drawAxedrop(ctx, gs.axedrop, tick)
    if (gs.hwdrop) drawHwdrop(ctx, gs.hwdrop, tick)
    if (gs.stopdrop) drawStopdrop(ctx, gs.stopdrop, tick)
    if (gs.msdrop) drawMsdrop(ctx, gs.msdrop, tick)
    for (const c of gs.coins) drawCoin(ctx, c, tick)
    if (gs.bell) drawBell(ctx, gs.bell, tick)
    if (gs.meatdrop) drawMeat(ctx, gs.meatdrop, tick)
    if (gs.ringdrop) drawRingdrop(ctx, gs.ringdrop, tick)
    drawAxes(ctx, gs)
    drawDaggers(ctx, gs)
    drawCrosses(ctx, gs)
    drawPaxes(ctx, gs)
    drawBottles(ctx, gs)
    drawFlames(ctx, gs, tick)
    drawKeeper(ctx, gs.player, tick)

    // the slowed hall: a pale wash over everything while the glass runs —
    // time thinning, the keeper still whole inside it
    if (gs.slowT > 0) {
        ctx.fillStyle = 'rgba(190,214,240,0.06)'
        ctx.fillRect(0, 0, W, H)
    }

    // the held hall (#7904): a steel glint over each foe the watch has frozen
    // — the freeze made visible on the bodies it holds — and a steel wash
    // over the whole keep. The dead do not glint: a crumble already begun
    // keeps falling inside the stop (the sim's own law).
    if (gs.stopT > 0) {
        ctx.fillStyle = '#f4f4f8'
        if (gs.room === 0 && gs.skeleton.state !== 'dead') ctx.fillRect(gs.skeleton.x - 1, gs.skeleton.y - 26, 2, 2)
        if (gs.room === 1 && gs.knight.state !== 'dead') ctx.fillRect(gs.knight.x - 1, gs.knight.y - 34, 2, 2)
        if (gs.room === 4 && gs.corridorFoe.state !== 'dead') ctx.fillRect(gs.corridorFoe.x - 1, gs.corridorFoe.y - 26, 2, 2)
        if (gs.room === 5) { for (const gh of gs.gorgons) { if (gh.state !== 'dead') ctx.fillRect(gh.x - 1, gh.y - 7, 2, 2) } }
        ctx.fillStyle = 'rgba(206,210,224,0.09)'
        ctx.fillRect(0, 0, W, H)
    }

    // the throne room's end: as the king crumbles the room fills with gold —
    // the crumble is BOSS_DEAD + WIN_HOLD ticks (120), and the wash reaches
    // full exactly as the win lands; the frozen final frame keeps it
    if (room2 && gs.boss.state === 'dead') {
        const a = Math.min(0.55, (gs.boss.deadT / 120) * 0.55)
        ctx.fillStyle = `rgba(248,224,136,${a})`
        ctx.fillRect(0, 0, W, H)
    }

    // the descent: the world holds its breath under a fade — dark in, dark
    // out, the hall swaps at the midpoint (the sim owns that moment)
    if (gs.trans) {
        const half = DESCENT_TICKS / 2
        const a = gs.trans.t < half ? gs.trans.t / half : (DESCENT_TICKS - gs.trans.t) / half
        ctx.fillStyle = `rgba(0,0,0,${Math.min(1, Math.max(0, a))})`
        ctx.fillRect(0, 0, W, H)
    }
}

// ── HUD (topHud: the game owns the band; chrome pills recede, #4715) ──────
const pad6 = (n) => String(Math.max(0, Math.round(n))).padStart(6, '0')

function heartPip(g, x, y, on) {
    g.fillStyle = on ? HEART_R : '#3a2030'
    g.fillRect(x, y, 2, 2); g.fillRect(x + 3, y, 2, 2)
    g.fillRect(x - 1, y + 1, 7, 2)
    g.fillRect(x, y + 3, 5, 1)
    g.fillRect(x + 1, y + 4, 3, 1)
    if (on) { g.fillStyle = HEART_L; g.fillRect(x, y + 1, 1, 1) }
}

function glassPip(g, x, y, on) {
    g.fillStyle = on ? IRON : '#3a3a44'
    g.fillRect(x, y, 5, 1); g.fillRect(x, y + 6, 5, 1)
    g.fillStyle = on ? SAND : '#3a3428'
    g.fillRect(x + 1, y + 1, 3, 2)
    g.fillStyle = on ? PGLASS : '#2a2c38'
    g.fillRect(x + 1, y + 4, 3, 2)
    if (on) { g.fillStyle = SAND; g.fillRect(x + 2, y + 3, 1, 1) }
}

function orbPip(g, x, y, on) {
    // the blessed quiver: one steel bead — the dagger's own white, iron-ringed,
    // a catch-light at the corner so it reads on stone
    g.fillStyle = on ? IRON_D : '#3a3a44'
    g.fillRect(x, y, 5, 6)
    g.fillStyle = on ? ORB : '#3a3a46'
    g.fillRect(x + 1, y + 1, 3, 4)
    if (on) { g.fillStyle = '#f8f8f8'; g.fillRect(x + 1, y + 1, 1, 1) }
}

function crossPip(g, x, y, on) {
    // the blessed cross: a Latin cross in the dagger's own steel — thrown,
    // turned at the wall, come home. A catch-light on the top of the shaft so
    // it reads on stone.
    g.fillStyle = on ? ORB : '#3a3a46'
    g.fillRect(x + 2, y, 1, 7)        // the shaft
    g.fillRect(x, y + 2, 5, 1)        // the arm
    if (on) { g.fillStyle = '#f8f8f8'; g.fillRect(x + 2, y, 1, 1) }
}

function stopPip(g, x, y, on) {
    // the stopwatch: a steel pocket watch — the orb's own steel with a crown
    // on top and a white hand across the face, so held time reads as time
    g.fillStyle = on ? IRON_D : '#3a3a44'
    g.fillRect(x + 2, y, 1, 1)               // the crown
    g.fillRect(x + 1, y + 1, 3, 1)
    g.fillRect(x, y + 2, 5, 3)
    g.fillRect(x + 1, y + 5, 3, 1)
    g.fillStyle = on ? ORB : '#3a3a46'
    g.fillRect(x + 1, y + 2, 3, 3)           // the face
    if (on) {
        g.fillStyle = '#f8f8f8'
        g.fillRect(x + 2, y + 3, 2, 1)       // the hand
        g.fillRect(x + 1, y + 2, 1, 1)       // the catch-light
    }
}

function axePip(g, x, y, on) {
    // the knight's axe: a haft with a double blade — the Iron Knight's own
    // steel, a shade down from the cross's, so held steel reads apart
    g.fillStyle = on ? AXE_H : '#3a3a40'
    g.fillRect(x + 2, y + 1, 1, 5)               // the haft
    g.fillStyle = on ? IRON_L : '#3a3a46'
    g.fillRect(x, y, 2, 3)                       // the left blade
    g.fillRect(x + 3, y, 2, 3)                   // the right blade
    if (on) {
        g.fillStyle = '#f8f8f8'
        g.fillRect(x + 2, y + 1, 1, 1)           // the catch-light on the haft
    }
}

export function paintHud(ctx, gs, topScore, payT = 0) {
    // score strip — one row of text, pips beneath, all inside y<=17
    text5(ctx, 'SCORE', 4, 3, '#8888a8', 1)
    text5(ctx, pad6(gs.score), 38, 3, '#f8f8f8', 1)
    const secs = Math.ceil(gs.timeLeft / 60)
    const slow = gs.slowT > 0
    // the held clock (#7904 stage 3): while the watch runs the seconds do not
    // fall — the readout goes still steel-white, neither the glass's pale
    // blink nor the alarm's red
    const stopped = gs.stopT > 0
    // the clock's payout flash (#7887 item 4): for a beat after clockclear
    // the TIME readout strobes in payout sand-gold and white, so the refund
    // has a body — the seconds no longer just change
    const payOn = payT > 0 && gs.tick % 12 < 6
    text5(ctx, 'TIME', 118, 3, payT > 0 ? (payOn ? SAND : '#f8f8f8') : stopped ? '#f4f4f8' : slow ? PGLASS : secs <= 60 ? '#f85858' : '#8888a8', 1)
    const numCol = payT > 0 ? (payOn ? '#f8f8f8' : SAND) : stopped ? '#f4f4f8' : slow ? (gs.tick % 24 < 12 ? PGLASS : '#f8d800') : secs <= 60 ? '#f85858' : '#f8d800'
    text5(ctx, String(secs).padStart(3, '0'), 146, 3, numCol, 1)
    if (payT > 0) {
        // the refund's sweep: a sand-gold line draws out under the readout as
        // the seconds return, then fades with the flash
        const w = Math.min(50, Math.round((110 - payT) * 50 / 18))
        ctx.globalAlpha = payT > 30 ? 1 : payT / 30
        ctx.fillStyle = SAND
        ctx.fillRect(118, 9, w, 1)
        ctx.globalAlpha = 1
    }
    if (topScore > 0) {
        text5(ctx, 'HI', 196, 3, '#8888a8', 1)
        text5(ctx, pad6(topScore), 210, 3, '#8888a8', 1)
    }
    // lives + heart ammo pips
    for (let i = 0; i < LIVES; i++) heartPip(ctx, 5 + i * 9, 12, i < gs.lives)
    if (gs.hearts > 0) {
        heartPip(ctx, 40, 12, true)
        text5(ctx, 'X' + gs.hearts, 50, 11, HEART_L, 1)
    }
    // the banked hourglass charge — one flip in hand, until it is spent
    if (gs.glass > 0) {
        glassPip(ctx, 66, 11, true)
        text5(ctx, 'X' + gs.glass, 74, 11, SAND, 1)
    }
    // the blessed quiver — the clock room's payout, until the last volley
    if (gs.orb > 0) {
        orbPip(ctx, 92, 11, true)
        text5(ctx, 'X' + gs.orb, 100, 11, ORB, 1)
    }
    // the banked cross — the knight's payout. Its count rides a sub-row under
    // the pip (y=19, the one thing outside the y<=17 strip): the strip's own
    // width is spent by the room names, so the cross count goes beneath.
    if (gs.cross > 0) {
        crossPip(ctx, 112, 11, true)
        text5(ctx, 'X' + gs.cross, 112, 19, ORB, 1)
    }
    // the banked stopwatch — the sconce's payout (#7904 stage 3). Its pip
    // rides the cross's sub-row: the strip's own width is spent by the room
    // names, so the watch pip sits at 130 with its count beneath at 138.
    if (gs.stop > 0) {
        stopPip(ctx, 130, 18, true)
        text5(ctx, 'X' + gs.stop, 138, 19, ORB, 1)
    }
    // the banked axe — the knight's own drop (#8127 item 2). Its pip rides the
    // stopwatch's sub-row: the axe pip at 148 with its count beneath at 156,
    // the count's row clear of the room names above.
    if (gs.axe > 0) {
        axePip(ctx, 148, 18, true)
        text5(ctx, 'X' + gs.axe, 156, 19, IRON_L, 1)
    }
    // the room's foe's stance, once it is awake
    if (gs.room === 2) {
        const b = gs.boss
        if (b.state !== 'dead') {
            // the Sovereign: veil-crown violet, king-crown gold, the demon's
            // pips in fire (#8629) — the name left of the pips, never under
            // them; the demon's seven pips reach further left, so the name
            // steps left with them
            text5(ctx, 'ASHEN SOVEREIGN', b.phase === 3 ? 100 : 120, 11, '#8888a8', 1)
            const max = b.phase === 3 ? BOSS_HP_DEMON : b.phase === 2 ? 5 : 3
            for (let i = 0; i < max; i++) {
                ctx.fillStyle = i < b.hp
                    ? (b.phase === 3 ? FLAME_C : b.phase === 2 ? CROWN : CURSE)
                    : '#3a3448'
                ctx.fillRect(252 - (i + 1) * 7, 12, 4, 4)
            }
        }
    } else if (gs.room === 1) {
        const k = gs.knight
        if (k.state !== 'dead') {
            // name left of the plate pips (4 * 7), never under them
            text5(ctx, 'IRON KNIGHT', 156, 11, '#8888a8', 1)
            for (let i = 0; i < KNIGHT_HP; i++) {
                ctx.fillStyle = i < k.hp ? IRON_L : '#3a3448'
                ctx.fillRect(252 - (i + 1) * 7, 12, 4, 4)
            }
        }
    } else if (gs.room === 3) {
        // the clock room: its own clock burns in the band — a sand-gold bar
        // counting down, and the candles left standing. No foe plate: the
        // room holds no foe. The last third escalates so the keeper feels the
        // seal coming without reading numbers (#7887 item 2): sand-gold until
        // 200, amber through the third, then the alarm red — blinking as the
        // last two minutes burn (a cleared clock holds its color, still).
        const left = gs.clock.left
        const secs = Math.ceil(left / 60)
        const esc = left <= 120 ? 2 : left <= CLOCK_TICKS / 3 ? 1 : 0
        const beat = esc === 2 && !gs.clock.done && gs.tick % 12 < 6
        text5(ctx, 'CLOCK', 120, 11, esc === 2 ? '#f85858' : esc === 1 ? AMBER : SAND, 1)
        text5(ctx, String(Math.max(0, secs)).padStart(2, '0'), 156, 11, esc === 2 ? '#f85858' : esc === 1 ? AMBER : '#f8d800', 1)
        ctx.fillStyle = '#3a3428'
        ctx.fillRect(176, 11, 72, 3)
        ctx.fillStyle = beat ? ALARM_D : esc === 2 ? '#f85858' : esc === 1 ? AMBER : SAND
        ctx.fillRect(176, 11, Math.max(0, Math.round(72 * left / CLOCK_TICKS)), 3)
        for (let i = 0; i < 5; i++) {
            ctx.fillStyle = gs.clock.candles[i].alive ? SAND : '#3a3428'
            ctx.fillRect(178 + i * 7, 15, 2, 2)
        }
    } else if (gs.room === 5) {
        // the top's heads — the keep's stone come unliving, and the curse's
        // ember is the only tell they carry, so the plate wears the curse.
        // Two heads at GORGON_HP each: the pips count the vigil's whole
        // stance (four), a fallen head contributing nothing.
        const heads = gs.gorgons.reduce((a, g) => a + (g.state === 'dead' ? 0 : g.hp), 0)
        if (heads > 0) {
            text5(ctx, 'CURSED HEADS', 150, 11, '#8888a8', 1)
            for (let i = 0; i < GORGON_HP * gs.gorgons.length; i++) {
                ctx.fillStyle = i < heads ? CURSE : '#3a3448'
                ctx.fillRect(252 - (i + 1) * 7, 12, 4, 4)
            }
        }
    } else {
        // the Gate Hall's bonewright — or the corridor's, when the keeper is
        // down in room 4 (#8135). Same bone, same plate; the room decides
        // which body the pips count.
        const s = gs.room === 4 ? gs.corridorFoe : gs.skeleton
        if (s.state !== 'dead') {
            // name left of the bone pips (3 * 7 + 2 gap), never under them
            text5(ctx, 'BONEWRIGHT', 170, 11, '#8888a8', 1)
            for (let i = 0; i < SKEL_HP; i++) {
                ctx.fillStyle = i < s.hp ? BONE : '#3a3448'
                ctx.fillRect(252 - (i + 1) * 7, 12, 4, 4)
            }
        }
    }
}