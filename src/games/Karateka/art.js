// KARATEKA — runtime art. Dusk over the desert: the sun low behind a fortress
// on the far ridge, the gorge falling away left of the bridge, and Akira, a
// calm white-clad master, one enforcer short of the gate. Every pixel drawn
// in code, no assets. No font or palette is imported: this table is ours.

import { MOVES, GROUND_Y } from './sim.js'

export const PAL = {
    skyTop: '#160b26',
    skyHorizon: '#c44e1c',
    sun: '#ffb347',
    sunCore: '#ffe08a',
    fort: '#2a1530',
    fortHi: '#431f3a',
    ridge: '#1d1128',
    ridgeHi: '#33203a',
    gorge: '#0b0508',
    gorgeNear: '#220d10',
    plank: '#6b4126',
    plankDark: '#3f2413',
    plankLight: '#8a5a34',
    nail: '#2a160b',
    crack: '#120a05',
    rimRock: '#46301f',
    rimRockHi: '#6b4a2a',
    rimDark: '#241708',
    ikinskin: '#c8895a',
    skinShade: '#9c6238',
    ikinDark: '#8a5636',
    gi: '#f0e6d2',
    giHi: '#fffaf0',
    giShade: '#c9b89e',
    belt: '#161210',
    hair: '#1a1410',
    foeGi: '#5b1f1a',
    foeGiHi: '#7d2e26',
    foeShade: '#3d1310',
    foeBand: '#c8c0ac',
  }

// ---------------------------------------------------------------- font ---
// A 5x5 pixel font (unikernel-style, ours). Glyphs are five rows of five
// characters; '1' is on. Anything not in the table falls back to space.
const FONT_ROWS = {
    'A': ['01110','10001','10001','11111','10001'],
    'B': ['11110','10001','11110','10001','11110'],
    'C': ['01110','10001','10000','10001','01110'],
    'D': ['11100','10010','10010','10010','11100'],
    'E': ['11111','10000','11110','10000','11111'],
    'F': ['11111','10000','11110','10000','10000'],
    'G': ['01110','10001','10000','10001','01111'],
    'H': ['10001','10001','11111','10001','10001'],
    'I': ['01110','00100','00100','00100','01110'],
    'J': ['00001','00001','00001','10001','01110'],
    'K': ['10001','10010','11100','10010','10001'],
    'L': ['10000','10000','10000','10000','11111'],
    'M': ['10001','11011','10101','10001','10001'],
    'N': ['10001','11001','10101','10011','10001'],
    'O': ['01110','10001','10001','10001','01110'],
    'P': ['11110','10001','11110','10000','10000'],
    'Q': ['01110','10001','10001','11001','01101'],
    'R': ['11110','10001','11110','10010','10001'],
    'S': ['01111','10000','01110','00001','11110'],
    'T': ['11111','00100','00100','00100','00100'],
    'U': ['10001','10001','10001','10001','01110'],
    'V': ['10001','10001','10001','01010','00100'],
    'W': ['10001','10001','10101','11011','10001'],
    'X': ['10001','01010','00100','01010','10001'],
    'Y': ['10001','01010','00100','00100','00100'],
    'Z': ['11111','00001','00110','01100','11111'],
    '0': ['01110','10001','10011','11001','01110'],
    '1': ['00100','01100','00100','00100','01110'],
    '2': ['01110','10001','00010','00100','11111'],
    '3': ['11111','00010','01110','00001','11110'],
    '4': ['00010','00110','01010','10001','11111'],
    '5': ['11111','10000','11110','00001','11110'],
    '6': ['01110','10000','11110','10001','01110'],
    '7': ['11111','00001','00010','00100','00100'],
    '8': ['01110','10001','01110','10001','01110'],
    '9': ['01110','10001','01111','00001','01110'],
    '!': ['00100','00100','00100','00000','00100'],
    '-': ['00000','00000','11111','00000','00000'],
    '.': ['00000','00000','00000','00000','00100'],
    ':': ['00000','00100','00000','00100','00000'],
    '+': ['00000','00100','01110','00100','00000'],
    '/': ['00001','00010','00100','01000','10000'],
    '?': ['01110','10001','00010','00100','00100'],
    '\'': ['00100','00100','00000','00000','00000'],
    ',': ['00000','00000','00000','00100','01000'],
}

export function text5(ctx, str, x, y, color = '#fff', scale = 1) {
    ctx.fillStyle = color
    let cx = Math.round(x)
    for (const ch of String(str).toUpperCase()) {
        const glyph = FONT_ROWS[ch] || FONT_ROWS[' ']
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

// ------------------------------------------------------------ world ------

function ridgeLine(x) {
    // Two overlapping ridge silhouettes: near ridge (taller, darker) and
    // far ridge (lower, lighter warm). Drawn from fixed sine-ish pseudo-
    // randoms so the table is stable, never Math.random.
    const far = 88 + Math.floor(Math.sin(x * 0.017) * 9 + Math.sin(x * 0.041 + 1.7) * 7)
    const near = 108 + Math.floor(Math.sin(x * 0.011 + 4.2) * 11 + Math.sin(x * 0.053 + 2.1) * 5)
    return { far, near }
}

export function paintSky(ctx, W, H, t) {
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, PAL.skyTop)
    g.addColorStop(0.55, '#4a1c3a')
    g.addColorStop(0.82, PAL.skyHorizon)
    g.addColorStop(1, '#3a140e')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    // the sun: a big hazy disc low on the right where the fortress sits
    const sx = W * 0.68, sy = 88, sr = 26
    const halo = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr * 2.1)
    halo.addColorStop(0, 'rgba(255,200,90,0.85)')
    halo.addColorStop(0.35, 'rgba(255,160,60,0.4)')
    halo.addColorStop(1, 'rgba(255,120,40,0)')
    ctx.fillStyle = halo
    ctx.beginPath(); ctx.arc(sx, sy, sr * 2.1, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = PAL.sun
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = PAL.sunCore
    ctx.beginPath(); ctx.arc(sx, sy, sr * 0.55, 0, Math.PI * 2); ctx.fill()
    // thin haze bands drifting with tick (deterministic float)
    ctx.fillStyle = 'rgba(255,170,90,0.10)'
    for (let i = 0; i < 4; i++) {
        const y = 96 + i * 6 + Math.sin(t * 0.01 + i * 1.9) * 2
        ctx.fillRect(0, Math.round(y), W, 2)
    }
}

export function paintFortress(ctx, W, t) {
    // Far ridge crenellated silhouette + the gate, low and dark.
    const base = 98
    ctx.fillStyle = PAL.fort
    ctx.beginPath()
    ctx.moveTo(0, base)
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, ridgeLine(x).far)
    ctx.lineTo(W, base); ctx.closePath(); ctx.fill()
    // the keep: three towers across the right half
    const keepX = W * 0.55
    ctx.fillStyle = PAL.fort
    ctx.fillRect(keepX, 44, 74, 52)
    ctx.fillRect(keepX + 8, 36, 12, 16)
    ctx.fillRect(keepX + 30, 32, 14, 20)
    ctx.fillRect(keepX + 54, 38, 12, 14)
    // crenellations
    for (let i = 0; i < 5; i++) ctx.fillRect(keepX + i * 15, 40, 6, 5)
    // gate: dark slit + amber light leaking from behind it
    const gateX = keepX + 30, gateY = 74
    ctx.fillStyle = '#0c0810'
    ctx.fillRect(gateX, gateY, 14, 26)
    ctx.fillStyle = 'rgba(255,178,64,' + (0.16 + Math.sin(t * 0.02) * 0.06) + ')'
    ctx.fillRect(gateX + 2, gateY + 2, 10, 22)
    // rim highlight on the keep's eaves
    ctx.fillStyle = PAL.fortHi
    ctx.fillRect(keepX, 43, 74, 2)
    ctx.fillRect(keepX + 8, 35, 12, 2)
    ctx.fillRect(keepX + 30, 31, 14, 2)
    ctx.fillRect(keepX + 54, 37, 12, 2)
}

export function paintNearRidge(ctx, W) {
    // The near ridge (#12823 gap 2): ridgeLine() always computed it — its own
    // comment promises "near ridge (taller, darker)" — but only .far reached
    // the canvas, so the mid-ground read as one flat layer. Now a second
    // silhouette in front of the far ridge: base at the gorge rim (the fall's
    // opaque gradient trims it at 118), body the darker PAL.ridge, and a 1px
    // dusk-warm crest rim strongest under the sun's column — the same lit-lip
    // language the gorge shelves wear. Same fixed sines, never Math.random.
    const RIM = 120
    ctx.fillStyle = PAL.ridge
    ctx.beginPath()
    ctx.moveTo(0, RIM)
    for (let x = 0; x <= W; x += 4) ctx.lineTo(x, ridgeLine(x).near)
    ctx.lineTo(W, RIM)
    ctx.closePath()
    ctx.fill()
    const sunX = W * 0.68
    for (let x = 0; x <= W; x += 4) {
        const sun = Math.max(0, 1 - Math.abs(x - sunX) / (W * 0.42))
        ctx.fillStyle = 'rgba(255,150,70,' + (0.10 + 0.22 * sun).toFixed(3) + ')'
        ctx.fillRect(x, ridgeLine(x).near, 4, 1)
    }
}

export function paintGorge(ctx, W, H, t) {
    const top = 118
    // the fall — dark gradient with drifting dust streaks
    const g = ctx.createLinearGradient(0, top, 0, H)
    g.addColorStop(0, PAL.gorgeNear)
    g.addColorStop(1, PAL.gorge)
    ctx.fillStyle = g
    ctx.fillRect(0, top, W, H - top)
    // the near wall (#10477, depth pass #11761): rock shelves receding into the
    // fall — flat pixel bands stepping down and darker, each wearing a jagged
    // dusk-lit lip that is warmer under the sun's column, so the chasm reads as
    // depth instead of a void. The first pass (#10477) put the bands at ~1.2:1
    // against the fall gradient with 1px lips at alpha <=0.10, which merged into
    // one mass at cabinet scale; the depth pass separates them: brighter body
    // tones, 2px lips that stay readable with depth, vertical rock joints between
    // shelves, and a floor bounce so the fall ends in light instead of black.
    // Jags and breaks are deterministic (the *7919 register ridgeLine and the
    // plank grain use), never Math.random; the shelf is behind the bridge, which
    // paintWorld draws over it.
    const sunX = W * 0.68
    const shelfY = [126, 140, 155, 169]
    const shelfBody = ['#2e1c11', '#26160c', '#1c0f09', '#140a07']
    const shelfLip = ['#6b4a2a', '#46301f', '#382616', '#2a1b0f']
    const shelfLit = [0.3, 0.2, 0.13, 0.08]
    for (let s = 0; s < shelfY.length; s++) {
        const sy = shelfY[s]
        ctx.fillStyle = shelfBody[s]
        ctx.fillRect(0, sy, W, H - sy)
        // jagged lip: 8px steps with 0-2px of relief from a deterministic hash
        ctx.fillStyle = shelfLip[s]
        for (let x = 0; x < W; x += 8) {
            const j = (x * 7919 + s * 104729) % 3
            ctx.fillRect(x, sy - j, 8, 2)
        }
        // the lit lip: warm segments near the sun's column, dimmer with depth
        for (let x = 0; x < W; x += 8) {
            const d = Math.abs(x + 4 - sunX)
            if (d < 110 && (x * 7919 + s * 6151) % 5 !== 0) {
                ctx.fillStyle = 'rgba(255,170,90,' + (shelfLit[s] * (1 - d / 110)).toFixed(3) + ')'
                ctx.fillRect(x, sy - ((x * 7919 + s * 104729) % 3), 8, 1)
            }
        }
        // vertical rock joints: 1px seams so each band reads as rock, not paint
        ctx.fillStyle = 'rgba(0,0,0,0.35)'
        const yEnd = s < shelfY.length - 1 ? shelfY[s + 1] : H
        for (let x = (s * 13) % 24; x < W; x += 24) ctx.fillRect(x, sy + 2, 1, yEnd - sy - 2)
    }
    // the sun's shaft falling into the chasm (#11761): a column with edges, not
    // a soft smear — three nested pixel quanta widening down the fall, shimmering
    // like the haze bands
    const shimmer = Math.sin(t * 0.013) * 0.02
    for (const st of [{ w: 34, a: 0.05 }, { w: 22, a: 0.06 }, { w: 10, a: 0.08 }]) {
        ctx.fillStyle = 'rgba(255,160,60,' + (st.a + shimmer).toFixed(3) + ')'
        for (let y = top; y < H; y += 4) {
            const f = (y - top) / (H - top)
            const w = st.w + Math.round((f * st.w * 1.2) / 4) * 4
            ctx.fillRect(Math.round(sunX - w / 2), y, w, 4)
        }
    }
    // chasm-floor bounce: the last rows catch a faint warm glow so the fall ends
    // in depth instead of pure black
    const floor = ctx.createLinearGradient(0, H - 14, 0, H)
    floor.addColorStop(0, 'rgba(255,120,40,0)')
    floor.addColorStop(1, 'rgba(255,120,40,0.10)')
    ctx.fillStyle = floor
    ctx.fillRect(0, H - 14, W, 14)
    // dust specks falling, deterministic from t
    ctx.fillStyle = 'rgba(190,120,70,0.35)'
    for (let i = 0; i < 16; i++) {
        const px = Math.floor((i * 97 + t * (1.2 + (i % 3) * 0.4)) % W)
        const py = top + Math.floor((i * 41 + t * 2.6) % (H - top - 4))
        ctx.fillRect(px, py, 2, 1)
    }
}

export function paintBridge(ctx, W, gapX) {
    const deckTop = 118
    const deckH = 8
    const x0 = Math.max(0, Math.round(gapX))
    const x1 = W - 24
    if (x1 > x0) {
        // plank band with grain — the stage's protagonist surface carries its
        // weight now (#12823 gap 3): a warm dusk crest rim on the top row in
        // the lit-lip language the ridge (#12857) and the gorge shelves
        // (#11761) wear, three wear tiers so the run of planks reads as timber
        // and not paint, and a fascia of banded board ends with joints and a
        // contact shadow, so the deck separates from the gorge instead of
        // merging into it at cabinet scale. Deterministic register only, never
        // Math.random; no geometry moves — GROUND_Y and the fighters' plant
        // stay put, only the drawn timber gains its mass.
        const sunX = W * 0.68
        ctx.fillStyle = PAL.plankDark
        ctx.fillRect(x0, deckTop, x1 - x0, deckH + 2)
        for (let x = x0; x < x1; x += 16) {
            const worn = (x * 7919) % 13
            const pw = Math.min(15, x1 - x)
            // face: sun-bleached, mid or shaded board
            ctx.fillStyle = worn === 0 ? PAL.plankLight : PAL.plank
            ctx.fillRect(x, deckTop, pw, 4)
            if (worn > 9) {
                ctx.fillStyle = 'rgba(0,0,0,0.22)'
                ctx.fillRect(x, deckTop, pw, 4)
            }
            ctx.fillStyle = PAL.plankLight
            ctx.fillRect(x, deckTop + 1, pw, 1)
            // grain line
            ctx.fillStyle = PAL.plankDark
            ctx.fillRect(x + 2, deckTop + 4, Math.min(11, pw - 2), 1)
            // nails
            ctx.fillStyle = PAL.nail
            ctx.fillRect(x + 2, deckTop + 3, 1, 1)
            ctx.fillRect(x + 13, deckTop + 3, 1, 1)
            // fascia: the board's end grain, banded with the plank above and
            // jointed at the board ends, so the mass under the face reads as
            // carpentry and not void
            ctx.fillStyle = worn < 4 ? 'rgba(255,170,90,0.07)' : worn > 9 ? 'rgba(0,0,0,0.30)' : 'rgba(0,0,0,0.12)'
            ctx.fillRect(x, deckTop + 5, pw, 3)
            if (x + 15 < x1) {
                ctx.fillStyle = 'rgba(0,0,0,0.45)'
                ctx.fillRect(x + 15, deckTop + 5, 1, 3)
            }
        }
        // the face overhangs the fascia: a contact shadow on the fascia's top
        // row, so the lit face reads as a lid on a timber mass
        ctx.fillStyle = 'rgba(0,0,0,0.30)'
        ctx.fillRect(x0, deckTop + 5, x1 - x0, 1)
        // the warm crest rim: the deck's top row catches the dusk, brightest
        // under the sun's column — the same ramp the near ridge wears
        for (let x = x0; x < x1; x += 4) {
            const sun = Math.max(0, 1 - Math.abs(x - sunX) / (W * 0.42))
            ctx.fillStyle = 'rgba(255,150,70,' + (0.10 + 0.22 * sun).toFixed(3) + ')'
            ctx.fillRect(x, deckTop, Math.min(4, x1 - x), 1)
        }
        // support beams below
        ctx.fillStyle = '#241209'
        ctx.fillRect(x0, deckTop + deckH, x1 - x0, 3)
        // the bridge's cast shadow into the fall: two flat bands fading down
        // the gorge's first shelf, so the deck's mass hangs over the void
        ctx.fillStyle = 'rgba(0,0,0,0.30)'
        ctx.fillRect(x0, deckTop + deckH + 3, x1 - x0, 2)
        ctx.fillStyle = 'rgba(0,0,0,0.15)'
        ctx.fillRect(x0, deckTop + deckH + 5, x1 - x0, 2)
        for (let x = x0 + 8; x < x1; x += 32) {
            ctx.fillStyle = '#241209'
            ctx.fillRect(x, deckTop + deckH + 2, 3, 6)
        }
        // near-side rail (thin, light) with posts
        ctx.fillStyle = '#7d5628'
        ctx.fillRect(x0, deckTop - 14, x1 - x0, 2)
        for (let x = x0 + 6; x < x1; x += 30) {
            ctx.fillStyle = '#4a3016'
            ctx.fillRect(x, deckTop - 14, 2, 14)
            ctx.fillStyle = '#8a5a34'
            ctx.fillRect(x, deckTop - 15, 2, 1)
        }
    }
    // the crumbled edge: broken plank-ends pointing into the fall
    if (x0 > 0) {
        for (let i = 0; i < 4; i++) {
            const len = 5 - i
            ctx.fillStyle = i % 2 ? PAL.plankLight : PAL.plank
            ctx.fillRect(Math.max(0, x0 - len), deckTop + i * 2, len, 2)
        }
        // the near end dips — the deck is going
        ctx.fillStyle = PAL.crack
        ctx.fillRect(x0, deckTop + deckH - 2, 4, 3)
    }
    // the far rim: a rock ledge with cracks — the goal
    const rimX = W - 24
    ctx.fillStyle = PAL.rimRock
    ctx.fillRect(rimX, deckTop, W - rimX, 10)
    ctx.fillStyle = PAL.rimRockHi
    ctx.fillRect(rimX, deckTop, W - rimX, 2)
    ctx.fillStyle = PAL.rimDark
    ctx.fillRect(rimX, deckTop + 6, W - rimX, 4)
    ctx.fillRect(rimX + 10, deckTop + 2, 2, 2)
    ctx.fillRect(rimX + 18, deckTop + 7, 2, 2)
    // glow under the gate as a goal light
    ctx.fillStyle = 'rgba(255,178,64,0.18)'
    ctx.fillRect(rimX, 30, W - rimX, 4)
}

// ------------------------------------------------------------ figures ----
// Both fighters are drawn in one pixel language: 2 px limbs on a 22 px body,
// feet planted on DECK, gi torso + belt + head with a hair cap, and every
// sim state gets a distinct silhouette. Attacks are phased off the sim's own
// windup/active/recover clocks (MOVES), so the strike reads before it lands.
// The character breathes: a 1 px bob on idle and block, a 4-frame stride on
// walk. Nothing here touches the simulation — poses follow gs state only.

const DECK = GROUND_Y

// walk stride, 4 frames: [backFootX, backW, frontFootX, frontW] foot lifts
// come from the frame index below.
const STRIDE = [
    [-5, 2, 3, 2],   // stride: back leg trailing, front leg reaching
    [-2, 2, 1, 2],   // pass: legs under the body
    [3, 2, -5, 2],   // stride, swapped
    [1, 2, -2, 2],   // pass, other leg lifted
]

// Akira, the white gi. Origin at the feet centre on DECK, facing +x.
function drawPlayer(ctx, p, t) {
    const x = Math.round(p.x)
    const st = p.state
    ctx.save()
    ctx.translate(x, DECK)
    if (p.face < 0) ctx.scale(-1, 1)

    if (st === 'downed') {
        // lying on the deck: gi horizontal, head away from the foe
        ctx.fillStyle = PAL.giShade
        ctx.fillRect(-9, -4, 10, 4)
        ctx.fillStyle = PAL.gi
        ctx.fillRect(-9, -4, 10, 2)
        ctx.fillStyle = PAL.belt
        ctx.fillRect(-4, -4, 2, 4)
        ctx.fillStyle = PAL.ikinskin
        ctx.fillRect(-13, -4, 4, 3)
        ctx.fillStyle = PAL.hair
        ctx.fillRect(-13, -5, 4, 1)
        ctx.fillStyle = PAL.gi
        ctx.fillRect(1, -3, 8, 2)
        ctx.restore()
        return
    }

    const bob = (st === 'idle' || st === 'block') ? (Math.floor(t / 22) % 2) : 0
    const attack = st === 'attack'
    const m = attack ? MOVES[p.move] : null
    // phase off the sim's own clocks: 0 windup, 1 active, 2 recover
    const phase = attack ? (p.stateT < m.windup ? 0 : p.stateT < m.windup + m.active ? 1 : 2) : -1
    const kick = attack && p.move === 'kick'
    // lean: into the strike on active, cocked back on windup, recoil on stagger
    const lean = attack ? (phase === 1 ? 2 : phase === 0 ? -1 : 0) : st === 'stagger' ? -2 : 0
    const hipY = -8 - bob + (st === 'block' ? 1 : 0)

    // ---- legs, planted on the deck ----
    const leg = (fx, w, lift) => {
        if (w <= 0) return
        ctx.fillStyle = PAL.gi
        ctx.fillRect(fx, hipY, w, -hipY - lift)
        ctx.fillStyle = PAL.giShade
        ctx.fillRect(fx, hipY, 1, -hipY - lift)                  // back edge of the trouser
        ctx.fillRect(fx, -1 - lift, w, 1)                        // hem flare over the ankle
    }
    if (kick) {
        if (phase === 0) { leg(-4, 2, 0); leg(1, 3, 5) }        // knee cocked up
        else if (phase === 1) { leg(-4, 2, 0); ctx.fillRect(1, -7, 8, 2); ctx.fillStyle = PAL.ikinskin; ctx.fillRect(8, -7, 2, 2); ctx.fillStyle = PAL.gi }
        else { leg(-4, 2, 0); leg(1, 3, 3) }                    // leg dropping
    } else if (st === 'walk') {
        const s = STRIDE[Math.floor(t / 5) % 4]
        leg(s[0], s[1], Math.floor(t / 5) % 4 === 1 || Math.floor(t / 5) % 4 === 3 ? 1 : 0)
        leg(s[2], s[3], Math.floor(t / 5) % 4 === 1 || Math.floor(t / 5) % 4 === 3 ? 0 : 1)
    } else if (st === 'block') {
        leg(-4, 2, 0); leg(2, 2, 0)                             // knees bent, feet wide
    } else if (st === 'stagger') {
        leg(-5, 2, 0); leg(1, 2, 0)                             // trailing stance
    } else if (attack) {
        leg(-4, 2, 0); leg(2 + lean, 2, 0)                      // lunge on active
    } else {
        leg(-4, 2, 0); leg(2, 2, 0)                             // guard stance
    }

    // ---- torso: gi with collar shade, belt with a hanging tail ----
    const tx = -3 + lean
    ctx.fillStyle = PAL.gi
    ctx.fillRect(tx, hipY - 8, 6, 8)
    ctx.fillStyle = PAL.giHi
    ctx.fillRect(tx, hipY - 8, 2, 1)
    ctx.fillStyle = PAL.giShade
    ctx.fillRect(tx + 5, hipY - 7, 1, 7)
    ctx.fillRect(tx + 2, hipY - 8, 1, 3)                        // collar line
    ctx.fillStyle = PAL.belt
    ctx.fillRect(tx, hipY - 2, 6, 2)
    ctx.fillRect(tx - 1, hipY, 1, 3)                            // belt tail
    ctx.fillStyle = '#3a2c22'
    ctx.fillRect(tx + 2, hipY - 2, 2, 2)                        // knot, lighter than the strap
    ctx.fillStyle = PAL.giShade
    ctx.fillRect(tx + 3, hipY - 6, 1, 3)                        // chest fold below the collar
    ctx.fillRect(tx + 1, hipY - 4, 1, 2)                        // lapel shadow, gi crosses over

    // ---- head: skin, hair cap, one eye pixel for a facing read ----
    const hy = hipY - 13
    ctx.fillStyle = PAL.ikinskin
    ctx.fillRect(tx + 1, hy, 4, 4)
    ctx.fillStyle = PAL.hair
    ctx.fillRect(tx + 1, hy - 1, 4, 2)
    ctx.fillRect(tx, hy, 1, 3)
    ctx.fillStyle = PAL.belt
    ctx.fillRect(tx + 4, hy + 1, 1, 1)                          // eye
    ctx.fillStyle = PAL.hair
    ctx.fillRect(tx + 2, hy - 2, 2, 1)                          // topknot above the cap
    ctx.fillRect(tx + 4, hy, 1, 1)                              // swept fringe at the brow

    // ---- arms by pose ----
    const arm = (ax, ay, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(tx + ax, ay, w, h) }
    const fist = (fx, fy) => { ctx.fillStyle = PAL.ikinskin; ctx.fillRect(tx + fx, fy, 2, 2) }
    if (attack) {
        if (p.move === 'punch') {
            if (phase === 0) { arm(-1, -12, 3, 2, PAL.gi); fist(-2, -13) }          // cocked at the chest
            else if (phase === 1) { arm(3, -13, 8, 2, PAL.gi); fist(10, -13) }      // full extension
            else { arm(3, -13, 4, 2, PAL.gi); fist(6, -13) }                        // pulling back
        } else if (p.move === 'throw') {
            if (phase === 0) { arm(0, -17, 5, 2, PAL.gi); fist(4, -18) }            // clasped overhead
            else if (phase === 1) { arm(3, -13, 7, 2, PAL.gi); fist(9, -12) }       // swung down-forward
            else { arm(2, -11, 4, 2, PAL.gi) }
        }
        arm(-5, -12, 2, 4, PAL.giShade)                                             // back arm tucked
    } else if (st === 'block') {
        arm(3, -15, 2, 6, PAL.gi)
        arm(5, -13, 2, 6, PAL.giHi)                                                 // crossed forearms
        arm(-5, -11, 2, 4, PAL.giShade)
    } else if (st === 'stagger') {
        arm(-6, -13, 3, 2, PAL.giShade)
        arm(-5, -10, 3, 2, PAL.giShade)
    } else if (st === 'walk') {
        arm(3, -13, 2, 5, PAL.giHi)
        fist(3, -14)
        arm(-5, -12, 2, 4, PAL.giShade)
    } else {
        // idle guard: lead forearm up, rear fist at the hip, breath bob
        arm(3, -14 + bob, 2, 5, PAL.giHi)
        fist(3, -15 + bob)
        arm(-5, -12, 2, 4, PAL.giShade)
    }
    ctx.restore()

    // stagger flash — a small impact notch under the figure
    if (st === 'stagger') {
        ctx.fillStyle = 'rgba(255,120,40,0.6)'
        ctx.fillRect(x - 4, DECK - 2, 8, 2)
    }
}

// The enforcer: bulkier than Akira (8 px torso), maroon gi, grey war-band
// with a fluttering tail. Same pixel language, same DECK plant.
function drawEnemy(ctx, e, t) {
    const x = Math.round(e.x)
    const st = e.state
    ctx.save()
    // the body goes with the bridge (#12075): once the falling flag is set the
    // downed pose sinks below the deck line into the gorge, out of the frame.
    ctx.translate(x, DECK + (e.falling ? Math.round(e.fallY) : 0))
    // Dusk backlight (#12823 art pass): the maroon gi sits at the same value
    // as the horizon band behind it, so at cabinet scale the enforcer read as
    // a smudge at the duel's focus. A warm halo behind the silhouette separates
    // him from any backdrop in any pose; the sun-edge on the legs/torso then
    // reads as the halo's source. Poses untouched — this is behind the pixels.
    const halo = ctx.createRadialGradient(0, -11, 2, 0, -11, 15)
    halo.addColorStop(0, 'rgba(255,150,70,0.20)')
    halo.addColorStop(1, 'rgba(255,150,70,0)')
    ctx.fillStyle = halo
    ctx.fillRect(-16, -27, 32, 30)
    if (e.face < 0) ctx.scale(-1, 1)

    if (st === 'downed') {
        ctx.fillStyle = PAL.foeShade
        ctx.fillRect(-9, -4, 11, 4)
        ctx.fillStyle = PAL.foeGi
        ctx.fillRect(-9, -4, 11, 2)
        ctx.fillStyle = '#181014'
        ctx.fillRect(-3, -4, 2, 4)
        ctx.fillStyle = PAL.ikinskin
        ctx.fillRect(-13, -4, 4, 3)
        ctx.fillStyle = PAL.hair
        ctx.fillRect(-13, -5, 4, 1)
        ctx.fillStyle = PAL.foeShade
        ctx.fillRect(2, -3, 8, 2)
        ctx.restore()
        return
    }

    const telegraph = st === 'telegraph'
    const swing = st === 'swing'
    const hit = st === 'hit'
    const shake = telegraph ? (Math.floor(t / 2) % 2 ? 1 : 0) : 0
    const lean = swing ? 2 : hit ? -2 : 0
    const bob = st === 'idle' ? (Math.floor(t / 26) % 2) : 0
    const hipY = -9 - bob

    // ---- legs ----
    const leg = (fx, w, lift) => {
        ctx.fillStyle = PAL.foeShade
        ctx.fillRect(fx, hipY, w, -hipY - lift)
        ctx.fillStyle = PAL.foeGi
        ctx.fillRect(fx + w - 1, hipY, 1, -hipY - lift)         // front edge catches the sun
    }
    if (st === 'idle') {
        const sh = Math.floor(t / 5) % 2                          // the approach shuffle
        leg(-4, 3, sh ? 1 : 0)
        leg(2, 3, sh ? 0 : 1)
    } else if (swing) {
        leg(-5, 3, 0)
        leg(3, 3, 0)                                             // lunge stride
    } else {
        leg(-4, 3, 0)
        leg(2, 3, 0)
    }

    // ---- torso: maroon gi, shade on the back, belt ----
    const tx = -4 + lean
    ctx.fillStyle = PAL.foeGi
    ctx.fillRect(tx, hipY - 8, 8, 8)
    ctx.fillStyle = PAL.foeGiHi
    ctx.fillRect(tx, hipY - 8, 2, 2)
    ctx.fillStyle = PAL.foeShade
    ctx.fillRect(tx + 7, hipY - 7, 1, 7)
    ctx.fillRect(tx + 4, hipY - 6, 1, 4)                         // chest fold down the gi
    ctx.fillStyle = '#181014'
    ctx.fillRect(tx, hipY - 2, 8, 2)
    ctx.fillStyle = PAL.foeShade
    ctx.fillRect(tx + 3, hipY - 2, 2, 2)                         // belt knot

    // ---- head + grey war-band, tail fluttering with the tick ----
    const hy = hipY - 12
    ctx.fillStyle = PAL.ikinskin
    ctx.fillRect(tx + 2, hy, 4, 4)
    ctx.fillStyle = PAL.hair
    ctx.fillRect(tx + 2, hy - 1, 4, 2)
    ctx.fillStyle = PAL.foeBand
    ctx.fillRect(tx + 1, hy + 1, 6, 1)
    ctx.fillRect(tx - 1, hy + 1 + (Math.floor(t / 8) % 2), 2, 1) // band tail
    ctx.fillRect(tx, hy + 1, 1, 2)                               // knot at the temple

    // ---- arms ----
    const arm = (ax, ay, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(tx + ax, ay, w, h) }
    const fist = (fx, fy) => { ctx.fillStyle = PAL.ikinskin; ctx.fillRect(tx + fx, fy, 2, 2) }
    if (telegraph) {
        arm(-2, -16 + shake, 4, 2, PAL.foeGi)                     // arm cocked overhead
        fist(-3, -17 + shake)
        arm(3, -13, 2, 5, PAL.foeGiHi)                            // lead guard stays up
    } else if (swing) {
        arm(3, -13, 9, 2, PAL.foeGiHi)                            // full extension
        fist(11, -13)
        arm(-5, -11, 3, 3, PAL.foeShade)
    } else if (st === 'recover') {
        arm(3, -13, 4, 2, PAL.foeGiHi)                            // arming back
        fist(6, -13)
        arm(-4, -12, 3, 4, PAL.foeShade)
    } else if (hit) {
        arm(-5, -12, 3, 4, PAL.foeShade)                          // arms drop, head snaps back
        arm(3, -12, 3, 4, PAL.foeShade)
    } else {
        arm(3, -14 + bob, 2, 5, PAL.foeGiHi)                      // fists-up guard
        fist(3, -15 + bob)
        arm(-6, -13, 3, 4, PAL.foeGi)
    }
    ctx.restore()

    // telegraph tell: a small flashing notch over the head
    if (telegraph) {
        const flash = Math.floor(t / 2) % 2
        if (flash) {
            ctx.fillStyle = '#e84a2e'
            ctx.fillRect(x - 1, DECK - 26, 2, 3)
        }
    }
}

// ---------------------------------------------------------------- draw ---

export function paintWorld(ctx, gs, t) {
    paintSky(ctx, 320, 180, t)
    paintFortress(ctx, 320, t)
    paintNearRidge(ctx, 320)
    paintGorge(ctx, 320, 180, t)
    paintBridge(ctx, 320, gs.gapX)
    drawEnemy(ctx, gs.enemy, t)
    drawPlayer(ctx, gs.player, t)
    // the bridge warning: a flashing amber notch when the gap nears
    if (gs.gapX > gs.player.x - 24 && gs.phase !== 'won') {
        ctx.fillStyle = Math.floor(t / 6) % 2 ? '#f8d800' : '#f84a00'
        ctx.fillRect(Math.max(2, Math.round(gs.gapX) - 6), 128, 12, 2)
    }
}

export function paintHud(ctx, gs, topScore) {
    // Akira's side: name + white hp pips
    text5(ctx, 'AKIRA', 4, 3, '#f8f8f8', 1)
    for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < gs.player.hp ? '#f0e6d2' : '#3a2a20'
        ctx.fillRect(4 + i * 8, 11, 4, 4)
    }
    // enemy side: name + maroon pips
    text5(ctx, 'THE ENFORCER', 320 - 4 - textWidth('THE ENFORCER', 1), 3, '#e88a72', 1)
    for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i < gs.enemy.hp ? '#b8584a' : '#2a1814'
        ctx.fillRect(320 - 4 - (i + 1) * 8, 11, 4, 4)
    }
    // the crumble bar: how much bridge is left under the feet
    const gapPct = Math.max(0, Math.min(1, (gs.gapX - 6) / (gs.player.x - 6)))
    const bw = 120
    const bx = (320 - bw) / 2
    ctx.fillStyle = '#241208'
    ctx.fillRect(bx, 6, bw, 4)
    ctx.fillStyle = gapPct > 0.7 ? '#f84a00' : gapPct > 0.4 ? '#f8a800' : '#f8d800'
    ctx.fillRect(bx, 6, Math.max(1, Math.round(bw * (1 - gapPct))), 4)
    ctx.fillStyle = '#0a0505'
    ctx.fillRect(bx, 6, bw, 1)
    // score
    text5(ctx, String(gs.score).padStart(5, '0'), 4, 17, '#c8b890', 1)
    const top = Math.max(topScore, gs.score)
    text5(ctx, 'TOP ' + String(top).padStart(5, '0'), 320 - 4 - textWidth('TOP 00000', 1), 17, '#c8c8d8', 1)
}