// SMASH TV — every sprite and texture synthesized at runtime (no assets).
// Chunky broadcast-arena pixel art: chrome walls, camera-droids, a crowned
// ANNOUNCER, panicked dot-matrix contestants, glass weapon crates.
// Every enemy runs a four-frame cycle and wears its own 1px outline rim.

import { PLAYER_FRAMES } from './sprite.js'
import { OUTLINE } from './enemies.js'

function sheet(w, h) {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const g = c.getContext('2d')
    g.imageSmoothingEnabled = false
    return [c, g]
}
const px = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h) }

// 1px rim in the kind's outline colour, stamped around every opaque pixel
function rim(c, col) {
    const w = c.width, h = c.height
    const g = c.getContext('2d')
    const d = g.getImageData(0, 0, w, h).data
    const mark = new Uint8Array(w * h)
    for (let i = 0; i < w * h; i++) mark[i] = d[i * 4 + 3] > 0 ? 1 : 0
    const n = parseInt(col.slice(1), 16)
    const [cr, cg, cb] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    const rc = document.createElement('canvas')
    rc.width = w; rc.height = h
    const rg = rc.getContext('2d')
    const rd = rg.createImageData(w, h)
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = y * w + x
            if (mark[i]) continue
            if ((x > 0 && mark[i - 1]) || (x < w - 1 && mark[i + 1]) || (y > 0 && mark[i - w]) || (y < h - 1 && mark[i + w])) {
                rd.data[i * 4] = cr; rd.data[i * 4 + 1] = cg; rd.data[i * 4 + 2] = cb; rd.data[i * 4 + 3] = 255
            }
        }
    }
    rg.putImageData(rd, 0, 0)
    g.drawImage(rc, 0, 0)
    return c
}

// #8576 — the squad's own value language: every chassis mass sits in this dark
// gunmetal ramp, clearly below the lit studio floor's pool value, so a
// silhouette reads against the concrete at chase distance instead of merging
// with it. The per-kind hue survives in the hot accents (eyes, sights, glints,
// the thrower's moss vest) and in the outline rim; the masses never climb back
// into the floor's value band.
export const CHAS = { body: '#1b202b', plate: '#2a3140', limb: '#39424f' }

// the studio's tungsten pool rims every upward face: a 1px warm key light on
// the top edge of each sprite — the same lamp that carves the stage out of the
// concrete now reads on the squad too (#8576)
export const KEY = '#ffcf87'

// 1px warm key light stamped on every opaque pixel whose sky is clear — the
// overhead pool hitting each droid from above. Runs before rim(): the outline
// stamps outside the silhouette, the key inside the top edge.
function key(c, col) {
    const w = c.width, h = c.height
    const g = c.getContext('2d')
    const d = g.getImageData(0, 0, w, h)
    const a = d.data
    const n = parseInt(col.slice(1), 16)
    const [cr, cg, cb] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = y * w + x
            if (!a[i * 4 + 3]) continue
            if (y > 0 && a[(i - w) * 4 + 3]) continue
            a[i * 4] = cr; a[i * 4 + 1] = cg; a[i * 4 + 2] = cb
        }
    }
    g.putImageData(d, 0, 0)
    return c
}

// walkcam: a rolling camera-droid on spider legs — a four-phase leg gait
// (feet stay planted) with a flickering red lens, chrome outline
function walkcam(f) {
    const [c, g] = sheet(18, 16)
    const L = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 1, 2]][f]
    px(g, 3, 2, 12, 9, CHAS.body)
    px(g, 3, 2, 12, 2, CHAS.plate)
    px(g, 5, 4, 8, 5, '#10141f')
    px(g, 6, 5, 4, 3, f % 2 ? '#ff4f4f' : '#c92020')
    px(g, 11, 5, 2, 2, '#5dc8ff')
    px(g, 2, 11 + L[0], 2, 5 - L[0], CHAS.limb)
    px(g, 8, 11 + L[1], 2, 5 - L[1], CHAS.limb)
    px(g, 14, 11 + L[2], 2, 5 - L[2], CHAS.limb)
    px(g, 1, 14, 3, 2, '#2b2f3d'); px(g, 7, 15, 3, 1, '#2b2f3d'); px(g, 14, 14, 3, 2, '#2b2f3d')
    return rim(key(c, KEY), OUTLINE.walkcam)
}

// runner: a sprinting contestant-hunter — a DARK skull helmet (never the
// contestant's white head), dark-crimson jersey at squad value, four-frame
// sprint, red outline
function runner(f) {
    const [c, g] = sheet(14, 16)
    px(g, 4, 1, 6, 5, '#20242f')
    px(g, 5, 3, 4, 2, '#10141f')
    px(g, 5, 3, 1, 1, '#ff4f4f'); px(g, 8, 3, 1, 1, '#ff4f4f')
    px(g, 4, 6, 6, 6, '#8f2730')
    px(g, 4, 6, 6, 1, '#ff7d6d')
    const ARM = [[0, 2], [2, 0], [1, 1], [2, 0]]
    const LEG = [[[0, 1], [1, -1]], [[1, -1], [0, 1]], [[0, 0], [0, 0]], [[1, 0], [0, 0]]]
    const [[lx, ly], [rx, ry]] = LEG[f]
    px(g, 2, 7 + ARM[f][0], 2, 5, CHAS.limb)
    px(g, 10, 12 - ARM[f][1], 2, 5, CHAS.limb)
    px(g, 4 + lx, 12 + ly, 3, 4, '#2b3a5c')
    px(g, 8 - rx, 12 + ry, 3, 4, '#2b3a5c')
    return rim(key(c, KEY), OUTLINE.runner)
}

// turret: a deployed tripod gun — a four-frame dish sweep with a blinking
// sight; while it charges, the renderer adds the tracking barrel + muzzle
// glow on top of this idle body
function turret(f) {
    const [c, g] = sheet(16, 16)
    const DX = [5, 6, 9, 8]
    px(g, 5, 2, 6, 6, CHAS.plate)
    px(g, 6, 4, 4, 2, f % 2 ? '#ffd23f' : '#ff8a3f')
    px(g, DX[f], 0, 2, 3, CHAS.limb)
    px(g, 3, 8, 10, 3, CHAS.body)
    px(g, 2, 11, 2, 5, CHAS.limb)
    px(g, 8, 11, 2, 5, CHAS.limb)
    px(g, 12, 11, 2, 5, CHAS.limb)
    return rim(key(c, KEY), OUTLINE.turret)
}

// thrower: a hunched grenade lobber — the grenade arm winds up through the
// four frames (highest on frame 2), dark-moss vest, green outline
function thrower(f) {
    const [c, g] = sheet(16, 16)
    const ARM = [3, 2, 0, 1]
    px(g, 4, 2, 8, 6, '#26421e')
    px(g, 5, 3, 6, 2, '#10141f')
    px(g, 6, 3, 1, 1, '#8fff9f'); px(g, 9, 3, 1, 1, '#8fff9f')
    px(g, 3, 8, 10, 5, '#1c3014')
    px(g, 12, ARM[f], 3, 3, CHAS.limb)
    px(g, 13, ARM[f] - 1, 2, 2, '#ffd23f')
    px(g, 4, 13, 3, 3, '#2b3a1c'); px(g, 9, 13, 3, 3, '#2b3a1c')
    return rim(key(c, KEY), OUTLINE.thrower)
}

// heavy: a walking tank — a four-frame tread roll (body bob 0/1/2/0 plus the
// shoulder-cannon phase), gold outline
function heavy(f) {
    const [c, g] = sheet(20, 18)
    const b = [0, 1, 2, 0][f]
    px(g, 5, 2 + b, 10, 4, CHAS.plate)
    px(g, 6, 3 + b, 8, 2, '#10141f')
    px(g, 7, 3 + b, 2, 1, '#ff4f4f'); px(g, 11, 3 + b, 2, 1, '#ff4f4f')
    px(g, 3, 6 + b, 14, 8, CHAS.body)
    px(g, 3, 6 + b, 14, 1, CHAS.limb)
    px(g, 4, 8 + b, 3, 4, '#2b2f3d'); px(g, 13, 8 + b, 3, 4, '#2b2f3d')
    px(g, 1, 5 + (f % 2), 3, 3, CHAS.limb); px(g, 16, 5 + (1 - f % 2), 3, 3, CHAS.limb)
    px(g, 5, 14, 4, 4, '#20242f'); px(g, 11, 14, 4, 4, '#20242f')
    return rim(key(c, KEY), OUTLINE.heavy)
}

// #13305 gap 1 stage 2 — the orb-train's head: a gunmetal orb with a violet
// lens socket and two blade fins that step per frame (the chain's read: the
// head leads, the body rides its trail). The lens pulses through four heat
// steps — the kind's telegraph colour riding the gait like the walkcam's
// lens — and the fins scissor toward each other as the frame advances, so a
// moving head reads as ROLLING, not sliding. Violet rim (#c07fff), tungsten
// KEY on the lid, masses in the squad's dark gunmetal ramp (#8576).
// the lens never dips to a dark phase: the cabinet telegraphs everything, and
// the head is the chain's leader — its glow is the read a player dodges by
const TRAIN_CORE = ['#9a5fd4', '#c07fff', '#e6c8ff', '#c07fff']
function train(f) {
    const [c, g] = sheet(16, 16)
    const F = [0, 1, 2, 1][f]
    // blade fins: 2x3 gunmetal ticks flanking the orb, violet tips on the
    // outer edges, stepping vertically per frame (the rolling read)
    px(g, 1, 5 + F, 2, 3, CHAS.limb); px(g, 1, 5 + F, 1, 1, '#c07fff')
    px(g, 13, 8 - F, 2, 3, CHAS.limb); px(g, 14, 8 - F, 1, 1, '#c07fff')
    // orb mass: gunmetal body, plate lid (the squad's value language)
    px(g, 3, 3, 10, 10, CHAS.body)
    px(g, 3, 3, 10, 2, CHAS.plate)
    px(g, 4, 12, 8, 1, '#10141f') // underside shade — the orb grounds by value
    // lens socket + pulsing violet core (the head's telegraph, brightest kind-accent on the board)
    px(g, 5, 6, 6, 4, '#10141f')
    px(g, 6, 7, 4, 2, TRAIN_CORE[f])
    return rim(key(c, KEY), OUTLINE.train)
}

// the train's body segment: the same orb language one size down — dimmer core
// (the head is the leader), blade notches swapping flanks per frame so the
// chain shimmers as it snakes. The renderer phase-shifts this frame down the
// chain, so the ripple travels backward from the head (#13305 gap 1 stage 2).
const TRAIN_SEG_CORE = ['#5d2f8f', '#9a5fd4', '#c07fff', '#9a5fd4']
function trainseg(f) {
    const [c, g] = sheet(12, 12)
    px(g, 2, 2, 8, 8, CHAS.body)
    px(g, 2, 2, 8, 2, CHAS.plate)
    px(g, 3, 9, 6, 1, '#10141f') // underside shade
    px(g, 4, 5, 4, 3, '#10141f') // lens socket
    px(g, 5, 6, 2, 1, TRAIN_SEG_CORE[f])
    if (f % 2) { px(g, 1, 4, 1, 3, CHAS.limb); px(g, 10, 6, 1, 3, CHAS.limb) }
    else { px(g, 10, 4, 1, 3, CHAS.limb); px(g, 1, 6, 1, 3, CHAS.limb) }
    return rim(key(c, KEY), OUTLINE.train)
}

// #13305 gap 1 stage 2 — the snake: a dark moss mass with an acid-lime crest
// and a forked tongue that flicks per frame (the slither's read). The body
// sits in the squad's dark value band like every chassis (#8576) — the hue is
// the accent: lime crest pulsing through four heat steps, tungsten eye pins,
// and the tongue counting the frames. Lime rim (#b6ff3f) — the next distinct
// rim on the board, never confused with the thrower's pale mint.
const SNAKE_CREST = ['#7aa32b', '#b6ff3f', '#d6ff8f', '#b6ff3f']
function snake(f) {
    const [c, g] = sheet(16, 16)
    const F = [0, 1, 2, 1][f]
    // coil: the tail mass below the head, stepping per frame (the slither)
    px(g, 3, 9 + F, 6, 5, CHAS.body)
    px(g, 4, 10 + F, 4, 3, CHAS.plate)
    // head wedge: broad jaw, narrow snout up-board
    px(g, 4, 4, 8, 6, CHAS.body)
    px(g, 5, 2, 6, 3, CHAS.plate)
    px(g, 4, 9, 8, 1, '#10141f') // underside shade — the mass grounds by value
    // crest: the lime ridge down the skull, four heat steps
    px(g, 7, 2, 2, 6, SNAKE_CREST[f])
    // eyes: tungsten pins either side of the crest
    px(g, 5, 5, 1, 1, KEY); px(g, 10, 5, 1, 1, KEY)
    // forked tongue: flicks out of the snout on frames 1 and 3 — the count
    if (f === 1 || f === 3) { px(g, 7, 0, 1, 2, '#ff5d5d'); px(g, 6, 0, 1, 1, '#ff5d5d'); px(g, 9, 0, 1, 1, '#ff5d5d') }
    return rim(key(c, KEY), OUTLINE.snake)
}

// #13305 gap 1 — the tank: the cabinet's armoured push. A low, wide hull in
// the squad's dark value band (#8576) — the heavy walker's width at half the
// height: no cannon, no lens, the read is the ram plate across the front and
// the indigo armour core glowing through four heat steps in the hull's spine.
// The tread notches step per frame on opposite flanks (the roll the push
// counts on — heavy's tread language, one band lower and twice as wide).
// Ninth rim, OUTLINE.tank (#6d7dff) — indigo, the only blue on the board and
// nowhere near the turret's sky cyan or the seat's red/green rims.
const TANK_CORE = ['#3d4a9e', '#6d7dff', '#a8b4ff', '#6d7dff']
function tank(f) {
    const [c, g] = sheet(20, 14)
    const F = [0, 1, 2, 1][f]
    // treads: dark track beds flanking the hull, limb notches stepping per
    // frame on opposite phases — the crawl reads as a roll, not a slide
    px(g, 0, 2, 3, 8, '#20242f'); px(g, 17, 2, 3, 8, '#20242f')
    px(g, 1, 2 + F, 1, 2, CHAS.limb); px(g, 1, 6 + F, 1, 2, CHAS.limb)
    px(g, 18, 4 - F, 1, 2, CHAS.limb); px(g, 18, 8 - F, 1, 2, CHAS.limb)
    // hull: the low wedge, plate lid on top (the squad's value language)
    px(g, 3, 3, 14, 7, CHAS.body)
    px(g, 3, 3, 14, 2, CHAS.plate)
    // armour core: the indigo glow in the hull's spine, four heat steps —
    // the kind's telegraph accent, brightest on the peak frame
    px(g, 7, 5, 6, 3, '#10141f')
    px(g, 8, 6, 4, 1, TANK_CORE[f])
    // ram plate: the push's face — a thick limb band across the front
    px(g, 2, 10, 16, 3, CHAS.limb)
    px(g, 2, 10, 16, 1, CHAS.plate)
    return rim(key(c, KEY), OUTLINE.tank)
}

// boss: THE ANNOUNCER — giant crowned monitor head over a chrome torso,
// a four-frame idle (mouth colour and eye heat cycle)
function boss(f) {
    const [c, g] = sheet(40, 34)
    px(g, 8, 0, 24, 4, '#ffd23f')
    px(g, 8, 0, 4, 8, '#ffd23f'); px(g, 18, 0, 4, 6, '#ffd23f'); px(g, 28, 0, 8, 8, '#ffd23f')
    px(g, 6, 6, 28, 18, '#5a6079')
    px(g, 9, 9, 22, 12, '#10141f')
    px(g, 12, 12, 5, 4, f % 2 ? '#ff4f4f' : '#ff8a3f')
    px(g, 23, 12, 5, 4, f % 2 ? '#ff4f4f' : '#ff8a3f')
    px(g, 14, 18, 12, 2, ['#8fb0ff', '#5d7094', '#8fb0ff', '#c8d8ff'][f])
    px(g, 10, 24, 20, 8, '#8d99b5')
    px(g, 10, 24, 20, 1, '#e8eef8')
    px(g, 4, 26, 5, 8, '#4a5568'); px(g, 31, 26, 5, 8, '#4a5568')
    return rim(c, OUTLINE.boss)
}

// civilians: dot-matrix contestants, arms up, two frames
function civ(f, tint) {
    const [c, g] = sheet(10, 14)
    px(g, 3, 1, 4, 4, tint.skin)
    px(g, 4, 2, 2, 1, '#10141f')
    px(g, 3, 5, 4, 5, tint.shirt)
    px(g, 1, f % 2 ? 0 : 2, 2, 3, tint.skin)
    px(g, 7, f % 2 ? 2 : 0, 2, 3, tint.skin)
    px(g, 3, 10, 1, 4, '#2b3a5c'); px(g, 6, 10, 1, 4, '#2b3a5c')
    return c
}

// the contestant: white camera visor, sponsor jersey, pale boots — a 4-frame
// run cycle, boots the lowest layer so the gun layer passes over the feet.
// #496: the palette is a parameter so seat 2 reads as its own contestant at
// a glance (green jersey, amber visor lights) without a second sprite sheet.
// The star of the show wears the same 1px rim every enemy wears (#7403): the
// pale jersey had no stroke language of its own and read as a blob at play
// distance, so each seat's rim is its sponsor stripe colour.
export const PLAYER_PAL = [
    { visor: '#e8eef8', light: '#ff4f4f', jersey: '#e8eef8', trim: '#2b3a5c', stripe: '#d43a3a', limb: '#cfd8ff', pauld: '#8d99b5', shine: '#cfd8ff', rim: '#d43a3a' },
    { visor: '#e8f2e8', light: '#ffd23f', jersey: '#d9f2dc', trim: '#20422c', stripe: '#3fd45a', limb: '#c9e8cf', pauld: '#7fbf8f', shine: '#e8f8ea', rim: '#3fd45a' },
]

// pauldron bob (#1950): per run-cycle frame, in px. The caps lift 1px as the
// feet plant and seat again on the push-off frames, so the chrome rides the
// gait. Frame 0 doubles as the idle frame — a resting contestant's shoulders
// stay exactly where #1945 put them.
export const PAULDRON_BOB = [0, -1, 0, -1]

function player(f, pal = PLAYER_PAL[0]) {
    const [c, g] = sheet(12, 16)
    px(g, 3, 1, 6, 5, pal.visor)
    px(g, 4, 3, 4, 2, '#10141f')
    px(g, 4, 3, 1, 1, pal.light); px(g, 7, 3, 1, 1, pal.light)
    px(g, 3, 6, 6, 6, pal.jersey)
    px(g, 3, 6, 6, 1, pal.trim); px(g, 3, 6, 1, 6, pal.trim); px(g, 8, 6, 1, 6, pal.trim)
    px(g, 4, 8, 4, 1, pal.stripe)
    px(g, 1, 7, 2, 3, pal.limb); px(g, 9, 7, 2, 3, pal.limb)
    // chrome pauldrons capping the shoulder line (#1945) — the guns mount here.
    // #1950: the caps ride the gait — lifted 1px as the feet plant, seated on
    // the push-off frames, so the shoulders move with the run cycle.
    const bob = PAULDRON_BOB[f % PLAYER_FRAMES]
    px(g, 0, 6 + bob, 3, 3, pal.pauld); px(g, 0, 6 + bob, 3, 1, pal.shine)
    px(g, 9, 6 + bob, 3, 3, pal.pauld); px(g, 9, 6 + bob, 3, 1, pal.shine)
    const LEGS = [[[0, 1], [1, -1]], [[0, 0], [0, 0]], [[1, -1], [0, 1]], [[1, 0], [0, 0]]]
    const [[lx, ly], [rx, ry]] = LEGS[f % PLAYER_FRAMES]
    px(g, 3 + lx, 12 + ly, 2, 3, pal.limb)
    px(g, 7 + rx, 12 + ry, 2, 3, pal.limb)
    return rim(c, pal.rim)
}

// glass weapon crate with the gun silhouette inside — #8577: the crate wears
// the squad's stroke language. Same 1px rim weight as the per-kind outlines,
// in the equipment accent (cyan, the turret's rim colour): the lamp reads on
// the lid via key(), cyan retreats inside the glass as the side reflection.
function crate(weapon, f) {
    const [c, g] = sheet(16, 16)
    px(g, 1, 2, 14, 12, '#1d3a52')
    px(g, 2, 3, 12, 10, 'rgba(93,200,255,0.25)')
    px(g, 1, 13, 14, 1, '#2b5a7a')
    px(g, 1, 2, 1, 12, '#5dc8ff'); px(g, 14, 2, 1, 12, '#2b5a7a')
    const cols = { spread: '#ffd23f', laser: '#ff4f4f', gun: '#8fff9f', homing: '#ffb04f', flame: '#ff8a3f', blades: '#c8d8e8' }
    px(g, 4, 7, 8, 2, cols[weapon] || '#8d99b5')
    px(g, 10, 5, 2, 2, cols[weapon] || '#8d99b5')
    if (weapon === 'homing') px(g, 3, 5, 2, 2, '#ffe9cf') // warhead tip in the glass
    if (weapon === 'flame') px(g, 3, 5, 2, 2, '#ffd23f') // a flame licks inside
    if (f % 2) { px(g, 3, 4, 2, 1, '#e9f7ff'); px(g, 11, 10, 2, 1, '#e9f7ff') }
    return rim(key(c, KEY), '#5dc8ff')
}

// weapon icon for the HUD
function icon(weapon) {
    const [c, g] = sheet(12, 8)
    const cols = { twin: '#8d99b5', gun: '#8fff9f', spread: '#ffd23f', laser: '#ff4f4f', homing: '#ffb04f', flame: '#ff8a3f' }
    px(g, 1, 3, 8, 2, cols[weapon])
    if (weapon === 'twin') { px(g, 2, 1, 6, 1, cols[weapon]); px(g, 2, 6, 6, 1, cols[weapon]) }
    if (weapon === 'spread') { px(g, 9, 0, 2, 1, cols[weapon]); px(g, 9, 7, 2, 1, cols[weapon]) }
    if (weapon === 'laser') { px(g, 9, 3, 3, 2, '#ffb0a0') }
    if (weapon === 'gun') { px(g, 0, 5, 3, 3, '#4a5568') }
    if (weapon === 'homing') { px(g, 9, 2, 3, 4, '#4a5568'); px(g, 10, 3, 2, 2, '#ffe9cf') } // launch tube + warhead
    if (weapon === 'flame') { px(g, 9, 3, 1, 2, '#4a5568'); px(g, 10, 2, 2, 1, '#ffd23f'); px(g, 10, 5, 2, 1, '#ffd23f') } // nozzle + licks
    if (weapon === 'blades') {
        // the manual's icon: a triangle of three cutters
        px(g, 5, 1, 2, 2, '#c8d8e8'); px(g, 2, 5, 2, 2, '#c8d8e8'); px(g, 8, 5, 2, 2, '#c8d8e8')
        px(g, 5, 1, 2, 1, '#e8f7ff'); px(g, 2, 5, 2, 1, '#e8f7ff'); px(g, 8, 5, 2, 1, '#e8f7ff')
    }
    return c
}

export function buildSprites() {
    const SP = {}
    for (const f of [0, 1, 2, 3]) {
        SP[`walkcam${f}`] = walkcam(f)
        SP[`runner${f}`] = runner(f)
        SP[`turret${f}`] = turret(f)
        SP[`thrower${f}`] = thrower(f)
        SP[`heavy${f}`] = heavy(f)
        SP[`train${f}`] = train(f)
        SP[`trainseg${f}`] = trainseg(f)
        SP[`snake${f}`] = snake(f)
        SP[`tank${f}`] = tank(f)
        SP[`boss${f}`] = boss(f)
        if (f < 2) SP[`crate${f}`] = crate('spread', f)
    }
    for (const f of [0, 1, 2, 3]) {
        SP[`player${f}`] = player(f, PLAYER_PAL[0])
        SP[`player2_${f}`] = player(f, PLAYER_PAL[1])
    }
    const TINTS = [
        { skin: '#e8b04f', shirt: '#d43a3a' },
        { skin: '#f0c8a0', shirt: '#3a7dd4' },
        { skin: '#c98a5c', shirt: '#5dcc6d' },
    ]
    TINTS.forEach((t, i) => {
        SP[`civ${i}0`] = civ(0, t)
        SP[`civ${i}1`] = civ(1, t)
    })
    for (const w of ['twin', 'gun', 'spread', 'laser', 'homing', 'flame', 'blades']) SP[`icon_${w}`] = icon(w)
    return SP
}

// arena floor: dark broadcast-studio concrete with a grid and seeded grain.
// Width follows the room (#1973): standard boards are screen-wide, big rooms
// paint wider than the camera so a pan shows real floor, walls and crowd.
export function buildFloor(roomIdx, seed, w = 256) {
    const [c, g] = sheet(w, 224)
    let v = (seed * 7919 + roomIdx * 104729) | 0
    const rnd = () => { v = (v * 1103515245 + 12345) & 0x7fffffff; return v / 0x7fffffff }
    const tint = ['#15151f', '#161218', '#121519', '#171316'][roomIdx % 4]
    // lit-stage gradient: a soft pool edge up top, darker cab stand down here
    const grad = g.createLinearGradient(0, 0, 0, 224)
    grad.addColorStop(0, '#252a3b')
    grad.addColorStop(0.35, tint)
    grad.addColorStop(1, '#0b0c13')
    g.fillStyle = grad
    g.fillRect(0, 0, w, 224)
    // warm spotlight pool centered on the board: strong enough to carve the
    // stage out of the concrete, with house-light falloff at the wings so the
    // pool reads as stage light from above, not an even wash (#8570)
    // #12856 art pass: the pool was a whisper — at play distance the board read
    // as an even dim grey and the look page's "warm spotlight pool on dark
    // studio concrete" vanished. The pool now carries real value with a warm
    // tungsten core and a visible falloff ring, so the stage is carved out of
    // the concrete at a glance while the wings stay house-dark.
    const pool = g.createRadialGradient(w / 2, 108, 8, w / 2, 108, Math.max(w, 224) * 0.62)
    pool.addColorStop(0, 'rgba(255,236,190,0.58)')
    pool.addColorStop(0.30, 'rgba(255,224,168,0.34)')
    pool.addColorStop(0.62, 'rgba(255,205,140,0.12)')
    pool.addColorStop(1, 'rgba(255,205,140,0)')
    g.fillStyle = pool
    g.fillRect(0, 0, w, 224)
    const wing = g.createLinearGradient(0, 0, w, 0)
    wing.addColorStop(0, 'rgba(5,6,10,0.34)')
    wing.addColorStop(0.16, 'rgba(5,6,10,0)')
    wing.addColorStop(0.84, 'rgba(5,6,10,0)')
    wing.addColorStop(1, 'rgba(5,6,10,0.34)')
    g.fillStyle = wing
    g.fillRect(0, 0, w, 224)
    // seeded grain: fewer, lighter motes that read as dust in the spotlight
    // (the old near-black speckle field read as grime, not studio concrete)
    for (let i = 0; i < Math.round(460 * w / 256); i++) {
        const x = Math.floor(rnd() * w), y = Math.floor(rnd() * 224)
        const b = rnd()
        px(g, x, y, 1, 1, b < 0.55 ? 'rgba(255,236,190,0.16)' : '#1b1b26')
    }
    // concrete expansion joints: sparse seeded seams with a lit lip — the old
    // uniform cyan grid read as graph paper over the stage, and cyan is the
    // equipment-accent colour (crate tops, cam glints), not the floor's (#8570)
    g.lineWidth = 1
    for (let x = 24 + Math.floor(rnd() * 24); x < w; x += 56 + Math.floor(rnd() * 32)) {
        g.strokeStyle = 'rgba(5,6,10,0.30)'
        g.beginPath(); g.moveTo(x + 0.5, 16); g.lineTo(x + 0.5, 224); g.stroke()
        px(g, x + 1, 16, 1, 208, 'rgba(255,236,190,0.09)') // joint lip catches the pool
    }
    for (let y = 44 + Math.floor(rnd() * 24); y < 224; y += 64 + Math.floor(rnd() * 32)) {
        g.strokeStyle = 'rgba(5,6,10,0.26)'
        g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); g.stroke()
    }
    // painted stage graphics in the centre decal's language: a cream boundary
    // line inset from the board edge, taped cable runs at the wings, and
    // rubber scuff arcs where the contestants drift (#8570)
    g.strokeStyle = 'rgba(255,236,190,0.16)'
    g.strokeRect(8.5, 24.5, w - 17, 176)
    for (const cy of [30, 190]) {
        px(g, 0, cy, w, 2, '#10131d') // cable jacket lies against the wing
        px(g, 0, cy, w, 1, '#191d2b')
        for (let x = 6 + Math.floor(rnd() * 10); x < w; x += 26 + Math.floor(rnd() * 12))
            px(g, x, cy - 1, 4, 4, 'rgba(255,236,190,0.14)') // tape ticks
    }
    g.strokeStyle = 'rgba(5,6,10,0.20)'
    for (let i = 0; i < 12; i++) {
        const a0 = rnd() * Math.PI * 2
        const r = 34 + rnd() * 46
        const cx = w / 2 + Math.cos(a0) * r
        const cy = 112 + Math.sin(a0) * r * 0.6
        g.beginPath(); g.arc(cx, cy, 4 + rnd() * 7, a0, a0 + 0.5 + rnd() * 0.7); g.stroke()
    }
    // studio center logo: a cracked SMASH diamond — a soft floor decal under the
    // action, not a hazard zone. Painted in the stroke language (#8577): flat
    // fills and hard 1px pixel runs, no anti-aliased diagonals. The old
    // lineWidth-4 stroke ring read as a translucent vector hologram over the
    // concrete — smooth diagonals in a frame of pixel steps, and the loudest
    // thing on the board despite the decal's value. The #11768 pass corrects the
    // over-toning-down that left it a stain: the paint field carries real value
    // (a painted surface, still under the actors' reads) and a stepped double
    // rim, chipped by nicks that show the local concrete through the paint.
    const mx = Math.round(w / 2)
    const dTop = 86, dMid = 113, dBot = 144, dHalf = 28
    const up = dMid - dTop, dn = dBot - dMid
    const halfAt = (y) => (y < dMid
        ? Math.round((dHalf * (y - dTop)) / up)
        : Math.round((dHalf * (dBot - y)) / dn))
    // #12856 art pass: a soft red glow under the paint so the emblem catches the
    // house lights like a painted decal under a spotlight — the look page's
    // "cracked SMASH diamond with a soft glow". The glow sits UNDER the paint
    // field, so the paint edges stay hard and the pixel language unbroken.
    const lg = g.createRadialGradient(mx, dMid, 4, mx, dMid, dHalf + 14)
    lg.addColorStop(0, 'rgba(255,93,93,0.16)')
    lg.addColorStop(0.7, 'rgba(255,93,93,0.07)')
    lg.addColorStop(1, 'rgba(255,93,93,0)')
    g.fillStyle = lg
    g.fillRect(mx - dHalf - 14, dTop - 14, (dHalf + 14) * 2, dBot - dTop + 29)
    // worn paint field: flat red laid row by row, edges never blurred — value
    // enough to read as a painted surface at play distance (#11768, lifted #12856)
    for (let y = dTop; y <= dBot; y++) {
        const hw = halfAt(y)
        if (hw > 0) px(g, mx - hw, y, hw * 2, 1, 'rgba(255,93,93,0.30)')
    }
    // stepped double rim: the outer paint line plus a 1px echo stripe inside it,
    // stage-marking style; the vertex rows hw=0 cap the points
    for (let y = dTop; y <= dBot; y++) {
        const hw = halfAt(y)
        px(g, mx - hw, y, 1, 1, 'rgba(255,93,93,0.80)')
        px(g, mx + hw, y, 1, 1, 'rgba(255,93,93,0.80)')
        if (hw > 2) {
            px(g, mx - hw + 2, y, 1, 1, 'rgba(255,93,93,0.42)')
            px(g, mx + hw - 2, y, 1, 1, 'rgba(255,93,93,0.42)')
        }
    }
    // chipped nicks: the paint wears off in seeded bites that show the local
    // concrete through (sampled from the pool-lit floor beside the rim), so the
    // emblem reads painted-and-old rather than printed
    const box = g.getImageData(mx - dHalf - 3, dTop, dHalf * 2 + 7, dBot - dTop + 1)
    const bw = dHalf * 2 + 7
    const bare = (x, y) => {
        const i = ((y - dTop) * bw + (x - (mx - dHalf - 3))) * 4
        return `rgb(${box.data[i]},${box.data[i + 1]},${box.data[i + 2]})`
    }
    for (let i = 0; i < 16; i++) {
        const y = dTop + 3 + Math.floor(rnd() * (dBot - dTop - 6))
        const hw = halfAt(y)
        if (hw < 4) continue
        const side = rnd() < 0.5 ? -1 : 1
        const col = bare(mx + side * (hw + 2), y)
        px(g, mx + side * hw, y, 1, 1 + (rnd() < 0.4 ? 1 : 0), col)
        if (rnd() < 0.5) px(g, mx + side * (hw - 2), y, 1, 1, col)
    }
    // cracks: seeded hairlines crawling in from two vertices toward the heart,
    // stepped 1px runs so the break in the paint keeps the pixel language
    const crack = (x0, y0, x1, y1) => {
        let x = x0, y = y0
        for (let i = 1; i <= 9; i++) {
            const nx = x0 + Math.round(((x1 - x0) * i) / 9 + (rnd() - 0.5) * 4)
            const ny = y0 + Math.round(((y1 - y0) * i) / 9 + (rnd() - 0.5) * 3)
            while (x !== nx || y !== ny) {
                px(g, x, y, 1, 1, 'rgba(10,6,8,0.55)')
                x += Math.sign(nx - x)
                y += Math.sign(ny - y)
            }
            x = nx
            y = ny
        }
        px(g, x, y, 1, 1, 'rgba(10,6,8,0.55)')
    }
    crack(mx - dHalf, dMid, mx + 5, dMid + 2)
    crack(mx, dBot, mx - 7, dMid + 1)
    // broadcast gantry along the top edge (#6031): the chrome border frame paints
    // over floor rows 0-8, so an audience band drawn up there survived only as
    // its body tips - colored 1px dashes dangling into the arena, read as a
    // render glitch. The rig instead lives in the visible strip below the border:
    // a steel catwalk with grating slats, cable loops and parked arena cams with
    // red tally lights, shedding a soft shadow onto the play surface.
    const gy = 9
    const shadow = g.createLinearGradient(0, gy, 0, gy + 14)
    shadow.addColorStop(0, 'rgba(5,6,10,0.50)')
    shadow.addColorStop(1, 'rgba(5,6,10,0)')
    g.fillStyle = shadow
    g.fillRect(0, gy, w, 14)
    px(g, 0, gy, w, 1, '#3a4158') // catwalk top rail catches the studio lights
    px(g, 0, gy + 1, w, 5, '#23283a')
    for (let x = 2; x < w; x += 4) px(g, x, gy + 1, 1, 5, '#161a28') // grating slats
    px(g, 0, gy + 6, w, 1, '#10131d') // underside shade
    g.strokeStyle = '#191d2b' // cable loops sag between the mounts
    for (let x = 12; x < w - 12; x += 24) {
        const sag = 2 + Math.floor(rnd() * 3)
        g.beginPath(); g.moveTo(x + 0.5, gy + 7); g.quadraticCurveTo(x + 6.5, gy + 7 + sag, x + 12.5, gy + 7); g.stroke()
    }
    // parked arena cams: body, lens into the arena, glint, tally light.
    // #10643 rung 7: the look page's Remember line promises them "watching from
    // the top edge", but a 5x4 cool-on-cool body with a 60%-chance 1px tally
    // vanished after the app upscale — the top edge read as a dark band. Each cam
    // now wears the crate's stroke language hand-drawn at this scale: the 1px
    // equipment-cyan rim (lit side left, shade side right, as on the crate), the
    // tungsten KEY lid on its one upward face, and a lit tally on EVERY cam —
    // bright core plus a dark-red housing pixel so the lamp reads as lit rather
    // than as a stray speck. Still 1px runs and flat fills, no gameplay change.
    for (let x = 20; x < w - 8; x += 44 + Math.floor(rnd() * 8)) {
        px(g, x + 1, gy, 2, 1, '#ff4f4f') // tally core
        px(g, x + 3, gy, 1, 1, '#7a1616') // tally housing
        px(g, x - 1, gy + 1, 1, 5, '#5dc8ff') // rim, lit side
        px(g, x + 6, gy + 1, 1, 5, '#2b5a7a') // rim, shade side
        px(g, x, gy + 1, 6, 1, KEY) // one lamp on the upward face
        px(g, x, gy + 2, 6, 4, '#2b3145') // body
        px(g, x + 1, gy + 6, 3, 1, '#10141f') // lens barrel aiming at the floor
        px(g, x + 2, gy + 6, 1, 1, '#5dc8ff') // glint in the barrel
    }
    return c
}
