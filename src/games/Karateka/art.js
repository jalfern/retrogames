// KARATEKA — runtime art. Dusk over the desert: the sun low behind a fortress
// on the far ridge, the gorge falling away left of the bridge, and Akira, a
// calm white-clad master, one enforcer short of the gate. Every pixel drawn
// in code, no assets. No font or palette is imported: this table is ours.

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

export function paintGorge(ctx, W, H, t) {
    const top = 118
    // the fall — dark gradient with drifting dust streaks
    const g = ctx.createLinearGradient(0, top, 0, H)
    g.addColorStop(0, PAL.gorgeNear)
    g.addColorStop(1, PAL.gorge)
    ctx.fillStyle = g
    ctx.fillRect(0, top, W, H - top)
    // dust specks falling, deterministic from t
    ctx.fillStyle = 'rgba(190,120,70,0.35)'
    for (let i = 0; i < 12; i++) {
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
        // plank band with grain
        ctx.fillStyle = PAL.plankDark
        ctx.fillRect(x0, deckTop, x1 - x0, deckH + 2)
        for (let x = x0; x < x1; x += 16) {
            const worn = (x * 7919) % 13
            ctx.fillStyle = worn === 0 ? PAL.plankLight : PAL.plank
            ctx.fillRect(x, deckTop, Math.min(15, x1 - x), 4)
            ctx.fillStyle = PAL.plankLight
            ctx.fillRect(x, deckTop + 1, Math.min(15, x1 - x), 1)
            // grain line
            ctx.fillStyle = PAL.plankDark
            ctx.fillRect(x + 2, deckTop + 4, Math.min(11, x1 - x - 2), 1)
            // nails
            ctx.fillStyle = PAL.nail
            ctx.fillRect(x + 2, deckTop + 3, 1, 1)
            ctx.fillRect(x + 13, deckTop + 3, 1, 1)
        }
        // support beams below
        ctx.fillStyle = '#241209'
        ctx.fillRect(x0, deckTop + deckH, x1 - x0, 3)
        for (let x = x0 + 8; x < x1; x += 32) {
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

// Every figure is drawn as code-visible shapes, 3-frame cycles. The
// character breathes: a 2px vertical bounce on idle, a 4px sway on walk.
function drawPlayer(ctx, p, t) {
    const x = Math.round(p.x), y = 118 - 14 // feet at deck, head above
    const lean = p.face >= 0 ? 0 : 0
    const frame = p.state === 'walk' ? Math.floor(t / 4) % 2 : 0
    const attack = p.state === 'attack'
    const block = p.state === 'block'
    const stagger = p.state === 'stagger'
    const downed = p.state === 'downed'
    ctx.save()
    ctx.translate(x, 0)
    ctx.translate(0, y)
    if (p.face < 0) ctx.scale(-1, 1)

    // body — gi torso: white with black belt, dark shade on the back side
    const torso = attack ? (p.move === 'throw' ? 4 : 5) : 6
    ctx.fillStyle = PAL.gi
    ctx.fillRect(-3, -torso, 6, torso - 1)
    ctx.fillStyle = PAL.giHi
    ctx.fillRect(-3, -torso, 2, 1)
    ctx.fillStyle = PAL.giShade
    ctx.fillRect(2, -torso + 1, 1, torso - 1)
    // belt — black band across the waist
    ctx.fillStyle = PAL.belt
    ctx.fillRect(-3, -3, 6, 2)
    // legs
    ctx.fillStyle = PAL.gi
    if (downed) {
        ctx.fillRect(-8, -2, 9, 2)
        ctx.fillRect(1, -2, 8, 2)
    } else if (stagger) {
        ctx.fillRect(-2, torso + 0, 2, 3)
        ctx.fillRect(2, 1, 3, 2)
    } else if (block) {
        ctx.fillRect(-4, 1, 3, 3)
        ctx.fillRect(2, 1, 3, 3)
    } else if (frame) {
        ctx.fillRect(-4, 1, 2, 3)
        ctx.fillRect(2, 2, 2, 2)
    } else {
        ctx.fillRect(-3, 1, 2, 3)
        ctx.fillRect(2, 1, 2, 3)
    }
    // head — skin, calm hair
    const hy = -torso - 4
    ctx.fillStyle = PAL.ikinskin
    ctx.fillRect(-2, hy, 4, 4)
    ctx.fillStyle = PAL.hair
    ctx.fillRect(-2, hy - 1, 4, 2)
    // arms by pose
    ctx.fillStyle = PAL.gi
    if (attack) {
        const len = p.move === 'throw' ? 11 : p.move === 'kick' ? 3 : 8
        if (p.move === 'punch' || p.move === 'throw') {
            ctx.fillRect(len - 3, -torso - 1, len, 2)
            ctx.fillStyle = PAL.ikinskin
            ctx.fillRect(len - 1, -torso - 1, 2, 2)
        }
        if (p.move === 'kick') {
            ctx.fillRect(-3, 2, 3, 3)
            ctx.fillStyle = PAL.gi
            ctx.fillRect(1, 2, len, 2)
            ctx.fillStyle = PAL.ikinskin
            ctx.fillRect(len - 2, 2, 2, 2)
        }
        if (p.move === 'throw') {
            // the two-hand clasp
            ctx.fillRect(6, -torso - 2, 4, 2)
            ctx.fillStyle = PAL.ikinskin
            ctx.fillRect(10, -torso - 2, 2, 2)
        }
        // back arm tucked
        ctx.fillStyle = PAL.giShade
        ctx.fillRect(-4, -torso - 1, 2, 4)
    } else if (block) {
        ctx.fillStyle = PAL.gi
        ctx.fillRect(-4, -torso - 1, 3, 2)
        ctx.fillRect(2, -torso - 1, 3, 2)
        ctx.fillStyle = PAL.giHi
        ctx.fillRect(-4, -torso - 2, 3, 1)
    } else if (stagger || downed) {
        ctx.fillStyle = PAL.giShade
        ctx.fillRect(-4, -torso - 1, 3, 4)
        ctx.fillRect(2, -torso, 3, 4)
    } else {
        const sway = frame ? 1 : 0
        ctx.fillStyle = PAL.gi
        ctx.fillRect(-4, -torso - 1 + sway, 3, 5)
        ctx.fillRect(2, -torso - 1 - sway, 3, 5)
    }
    ctx.restore()

    // stagger flash — a small impact notch under the figure
    if (stagger) {
        ctx.fillStyle = 'rgba(255,120,40,' + (0.6) + ')'
        ctx.fillRect(x - 4, 118 - 2, 8, 2)
    }
    void lean
    void t
}

function drawEnemy(ctx, e, t) {
    const x = Math.round(e.x)
    const deck = 118
    const downed = e.state === 'downed'
    const telegraph = e.state === 'telegraph'
    const swing = e.state === 'swing'
    const hit = e.state === 'hit'
    ctx.save()
    ctx.translate(x, 0)
    if (e.face < 0) ctx.scale(-1, 1) // facing the player
    // legs
    ctx.fillStyle = PAL.foeShade
    if (downed) {
        ctx.fillRect(-8, deck - 2, 9, 2)
        ctx.fillRect(1, deck - 2, 8, 2)
    } else {
        const walk = e.state === 'idle' && Math.floor(t / 5) % 2
        ctx.fillRect(-4, deck - 4, 3, 4)
        ctx.fillRect(2, deck - (walk ? 2 : 4), 3, walk ? 2 : 4)
    }
    // torso — maroon gi, shade on the back, grey headband
    const torsoH = 7
    const hy = deck - 4 - torsoH
    ctx.fillStyle = PAL.foeGi
    ctx.fillRect(-3, hy, 6, torsoH)
    ctx.fillStyle = PAL.foeGiHi
    ctx.fillRect(-3, hy, 2, 2)
    ctx.fillStyle = PAL.foeShade
    ctx.fillRect(2, hy + 1, 1, torsoH - 1)
    // belt
    ctx.fillStyle = '#181014'
    ctx.fillRect(-3, hy + 4, 6, 2)
    // head
    const headY = hy - 4
    ctx.fillStyle = PAL.ikinskin
    if (downed) ctx.fillRect(9, deck - 3, 4, 3)
    else ctx.fillRect(-2, headY, 4, 4)
    if (downed) {
        ctx.fillStyle = PAL.hair
        ctx.fillRect(9, deck - 4, 4, 1)
    } else {
        // the grey war-band, hair slicked back
        ctx.fillStyle = PAL.foeBand
        ctx.fillRect(-2, headY + 1, 4, 1)
        ctx.fillStyle = PAL.hair
        ctx.fillRect(-2, headY, 4, 2)
    }
    // arms: telegraph = raised back with shake; swing = extended low
    ctx.fillStyle = PAL.foeGi
    if (telegraph) {
        const shake = Math.floor(t / 2) % 2 ? 1 : 0
        ctx.fillRect(-1, hy - 6 + shake, 5, 2)
        ctx.fillStyle = PAL.ikinskin
        ctx.fillRect(4, hy - 6 + shake, 2, 2)
    } else if (swing) {
        ctx.fillRect(2, hy - 2, 9, 2)
        ctx.fillStyle = PAL.ikinskin
        ctx.fillRect(10, hy - 2, 2, 2)
    } else if (hit) {
        ctx.fillStyle = PAL.foeShade
        ctx.fillRect(-4, hy - 1, 3, 4)
        ctx.fillRect(2, hy, 3, 4)
    } else if (downed) {
        ctx.fillStyle = PAL.foeShade
        ctx.fillRect(-8, deck - 4, 3, 2)
        ctx.fillRect(6, deck - 4, 3, 2)
    } else {
        ctx.fillRect(-4, hy - 1, 3, 5)
        ctx.fillRect(2, hy - 1, 3, 5)
    }
    ctx.restore()

    // telegraph tell: a small flashing notch over the head
    if (telegraph) {
        const flash = Math.floor(t / 2) % 2
        if (flash) {
            ctx.fillStyle = '#e84a2e'
            ctx.fillRect(x - 1, 118 - 26, 2, 3)
        }
    }
}

// ---------------------------------------------------------------- draw ---

export function paintWorld(ctx, gs, t) {
    paintSky(ctx, 320, 180, t)
    paintFortress(ctx, 320, t)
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
