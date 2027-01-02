// OUT RUN — art.js : every pixel is generated at runtime. No image assets, no
// copied artwork — original shapes and the arcade's palette. Sprites are baked to
// offscreen canvases once; the renderer blits and scales them by the projected
// road scale so a palm shrinks into the distance and the road rushes past you.

export const SPR = {}

function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }

// ---- cars ----------------------------------------------------------------
// `frame` (0..2) is the suspension/hair-flap cycle: the body rides a pixel of
// bounce against the planted wheels, and the passenger's hair streams harder on
// the extended frame. The renderer picks the frame from tick + speed, so the
// car breathes and the hair flaps instead of sliding as one baked sticker.
const BOUNCE = [1, 0, -1]
const FLOW = [0.6, 1.0, 1.35]

function carCanvas(w, h, col, withCouple, frame = 1) {
    const c = cv(w, h), x = c.getContext('2d')
    const bw = w, bh = h
    const dy = BOUNCE[frame % 3]             // suspension stroke of the body group
    const r = (a, b, cw, ch, fill) => { x.fillStyle = fill; x.fillRect(Math.round(a), Math.round(b + dy), Math.round(cw), Math.round(ch)) }
    // drop shadow (planted — the body strokes over it)
    x.fillStyle = 'rgba(0,0,0,0.28)'; x.beginPath(); x.ellipse(bw / 2, bh - 2, bw * 0.46, bh * 0.14, 0, 0, Math.PI * 2); x.fill()
    // wheels (planted — drawn raw, they never stroke with the body)
    const pw = (a, b, cw, ch, fill) => { x.fillStyle = fill; x.fillRect(Math.round(a), Math.round(b), Math.round(cw), Math.round(ch)) }
    pw(bw * 0.06, bh * 0.58, bw * 0.16, bh * 0.40, '#111')
    pw(bw * 0.78, bh * 0.58, bw * 0.16, bh * 0.40, '#111')
    pw(bw * 0.09, bh * 0.62, bw * 0.10, bh * 0.30, '#2a2a2a')
    pw(bw * 0.81, bh * 0.62, bw * 0.10, bh * 0.30, '#2a2a2a')
    // body: dark bottom valance + main coat, shaded in three horizontal bands
    // (lit deck over mid coat over shadowed flank tops) so the coat reads curved
    r(bw * 0.08, bh * 0.74, bw * 0.84, bh * 0.20, shade(col, -0.35))
    r(bw * 0.06, bh * 0.40, bw * 0.88, bh * 0.42, col)
    r(bw * 0.06, bh * 0.40, bw * 0.88, bh * 0.07, shade(col, 0.26))
    r(bw * 0.10, bh * 0.47, bw * 0.80, bh * 0.06, shade(col, 0.10))
    // flanks in shadow — the sides of the coat turn away from the sun
    r(bw * 0.06, bh * 0.47, bw * 0.09, bh * 0.35, shade(col, -0.18))
    r(bw * 0.85, bh * 0.47, bw * 0.09, bh * 0.35, shade(col, -0.18))
    // rear window / cowl
    r(bw * 0.20, bh * 0.26, bw * 0.60, bh * 0.20, '#101820')
    r(bw * 0.22, bh * 0.28, bw * 0.56, bh * 0.06, '#26313d')
    // tail lights
    r(bw * 0.12, bh * 0.52, bw * 0.12, bh * 0.12, '#ff2b2b')
    r(bw * 0.76, bh * 0.52, bw * 0.12, bh * 0.12, '#ff2b2b')
    r(bw * 0.13, bh * 0.54, bw * 0.05, bh * 0.06, '#ff8a8a')
    r(bw * 0.82, bh * 0.54, bw * 0.05, bh * 0.06, '#ff8a8a')
    // exhaust
    r(bw * 0.44, bh * 0.90, bw * 0.12, bh * 0.05, '#333')
    if (withCouple) {
        // shoulders first — wider than the headrests so jacket/top flank them
        // and the heads sit ON torsos, not float over the cowl
        r(bw * 0.25, bh * 0.30, bw * 0.21, bh * 0.10, '#20486e')   // driver jacket
        r(bw * 0.52, bh * 0.30, bw * 0.21, bh * 0.10, '#e8e0d0')   // passenger top
        // driver (left) + passenger (right), wind-in-hair passenger head —
        // heads ride the body stroke (dy), the hair streams by frame flow
        head(x, bw * 0.36, bh * 0.24 + dy, bh * 0.14, '#e8b48a', false)
        head(x, bw * 0.62, bh * 0.24 + dy, bh * 0.14, '#e8b48a', true, FLOW[frame % 3])
        // headrests
        r(bw * 0.30, bh * 0.34, bw * 0.12, bh * 0.08, '#5a1414')
        r(bw * 0.56, bh * 0.34, bw * 0.12, bh * 0.08, '#5a1414')
    }
    return c
}

function head(x, cx, cy, r, skin, hair, flow = 1) {
    const c = x
    if (hair) {                              // long hair streaming back in the wind
        c.fillStyle = '#5a3413'
        c.beginPath(); c.moveTo(cx - r * 0.4, cy - r * 0.2)
        c.quadraticCurveTo(cx - r * 2.4 * flow, cy - r * 0.6, cx - r * 2.6 * flow, cy + r * (0.7 + 0.4 * flow))
        c.quadraticCurveTo(cx - r * 1.4 * flow, cy + r * 0.4, cx - r * 0.2, cy + r * 0.7)
        c.closePath(); c.fill()
        c.fillStyle = '#6e4118'
        // the strand slides LEFT as the wind picks up — never past the head's
        // right edge, where it read as a flag rather than hair
        c.fillRect(cx - r * (0.9 + 0.5 * (flow - 1)), cy - r * 0.5, r * 1.6, r * 0.5)
    }
    c.fillStyle = skin; c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill()
    c.fillStyle = hair ? '#6e4118' : '#1a1a1a'
    c.beginPath(); c.arc(cx, cy - r * 0.35, r * 0.9, Math.PI, 0); c.fill()   // hair cap
}

// ---- roadside props ------------------------------------------------------
function propCanvas(w, h, draw) { const c = cv(w, h); draw(c.getContext('2d'), w, h); return c }
const rr = (x, a, b, cw, ch, fill) => { x.fillStyle = fill; x.fillRect(Math.round(a), Math.round(b), Math.round(cw), Math.round(ch)) }

function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16)
    let r = (n >> 16) + Math.round(255 * amt), g = ((n >> 8) & 255) + Math.round(255 * amt), b = (n & 255) + Math.round(255 * amt)
    r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b))
    return `rgb(${r},${g},${b})`
}

export function buildSprites() {
    if (SPR.built) return SPR
    SPR.built = true
    SPR.player = [0, 1, 2].map((f) => carCanvas(96, 60, '#d81f26', true, f))
    const trafficCols = ['#2a6fd0', '#e0e0e6', '#2fa04a', '#f0a81e', '#8a4ad0', '#18b8c8']
    SPR.traffic = trafficCols.map((col) => carCanvas(76, 52, col, false))
    SPR.trafficHues = trafficCols.length

    SPR.props = {
        palm: propCanvas(48, 150, (x, w, h) => {
            x.strokeStyle = '#8a5a2a'; x.lineWidth = 7; x.beginPath(); x.moveTo(w / 2, h); x.quadraticCurveTo(w / 2 + 4, h * 0.5, w / 2 - 2, h * 0.22); x.stroke()
            x.fillStyle = '#1f7a3a'
            for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.42; x.save(); x.translate(w / 2 - 2, h * 0.22); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(20, -6, 30, 6); x.quadraticCurveTo(18, 2, 0, 4); x.fill(); x.restore() }
            x.fillStyle = '#6e4a1f'; x.beginPath(); x.arc(w / 2 - 2, h * 0.24, 3, 0, Math.PI * 2); x.fill()
        }),
        cactus: propCanvas(40, 130, (x, w, h) => {
            x.fillStyle = '#2f7f3a'; rr(x, w / 2 - 6, h * 0.16, 12, h * 0.84, '#2f7f3a')
            rr(x, w / 2 - 20, h * 0.40, 10, 8, '#2f7f3a'); rr(x, w / 2 - 20, h * 0.30, 8, 20, '#2f7f3a')
            rr(x, w / 2 + 10, h * 0.50, 10, 8, '#2f7f3a'); rr(x, w / 2 + 12, h * 0.36, 8, 22, '#2f7f3a')
            x.fillStyle = shade('#2f7f3a', -0.12); rr(x, w / 2 + 2, h * 0.16, 4, h * 0.84, shade('#2f7f3a', -0.12))
        }),
        pine: propCanvas(56, 150, (x, w, h) => {
            rr(x, w / 2 - 4, h * 0.72, 8, h * 0.28, '#5a3a1a')
            x.fillStyle = '#185f2f'
            for (let i = 0; i < 3; i++) { const yy = h * 0.2 + i * h * 0.22, ww = w * (0.4 + i * 0.28); x.beginPath(); x.moveTo(w / 2, yy - 10); x.lineTo(w / 2 - ww / 2, yy + h * 0.28); x.lineTo(w / 2 + ww / 2, yy + h * 0.28); x.fill() }
            x.fillStyle = '#eaf4ff'; x.beginPath(); x.moveTo(w / 2, h * 0.14); x.lineTo(w / 2 - 6, h * 0.24); x.lineTo(w / 2 + 6, h * 0.24); x.fill()
        }),
        boulder: propCanvas(64, 44, (x, w, h) => { x.fillStyle = '#7a7f8a'; x.beginPath(); x.ellipse(w / 2, h * 0.62, w * 0.42, h * 0.38, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#9aa0ab'; x.beginPath(); x.ellipse(w * 0.42, h * 0.5, w * 0.2, h * 0.16, 0, 0, Math.PI * 2); x.fill() }),
        rock: propCanvas(48, 34, (x, w, h) => { x.fillStyle = '#8a8072'; x.beginPath(); x.ellipse(w / 2, h * 0.64, w * 0.42, h * 0.36, 0, 0, Math.PI * 2); x.fill() }),
        boulderr: null,
        windmill: propCanvas(60, 160, (x, w, h) => {
            x.strokeStyle = '#c8b890'; x.lineWidth = 4; x.beginPath(); x.moveTo(w / 2 - 8, h); x.lineTo(w / 2, h * 0.34); x.lineTo(w / 2 + 8, h); x.stroke()
            x.fillStyle = '#e0d0a0'; x.beginPath(); x.arc(w / 2, h * 0.32, 5, 0, Math.PI * 2); x.fill()
            x.strokeStyle = '#f0e6c0'; x.lineWidth = 4
            for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.5; x.beginPath(); x.moveTo(w / 2, h * 0.32); x.lineTo(w / 2 + Math.cos(a) * 26, h * 0.32 + Math.sin(a) * 26); x.stroke() }
        }),
        mesa: propCanvas(120, 70, (x, w, h) => { x.fillStyle = '#a86a3a'; x.beginPath(); x.moveTo(0, h); x.lineTo(w * 0.16, h * 0.34); x.lineTo(w * 0.62, h * 0.30); x.lineTo(w * 0.78, h); x.fill(); x.fillStyle = shade('#a86a3a', 0.1); x.beginPath(); x.moveTo(w * 0.16, h * 0.34); x.lineTo(w * 0.62, h * 0.30); x.lineTo(w * 0.58, h * 0.42); x.lineTo(w * 0.20, h * 0.44); x.fill() }),
        tree: propCanvas(56, 90, (x, w, h) => { rr(x, w / 2 - 5, h * 0.6, 10, h * 0.4, '#5a3a1a'); x.fillStyle = '#2f8f3a'; x.beginPath(); x.arc(w / 2, h * 0.42, w * 0.34, 0, Math.PI * 2); x.fill(); x.fillStyle = shade('#2f8f3a', 0.12); x.beginPath(); x.arc(w * 0.42, h * 0.34, w * 0.18, 0, Math.PI * 2); x.fill() }),
        bush: propCanvas(44, 30, (x, w, h) => { x.fillStyle = '#2f7f3a'; x.beginPath(); x.arc(w * 0.35, h * 0.6, h * 0.5, 0, Math.PI * 2); x.arc(w * 0.65, h * 0.6, h * 0.44, 0, Math.PI * 2); x.fill() }),
        flower: propCanvas(26, 34, (x, w, h) => { x.strokeStyle = '#2f7f3a'; x.lineWidth = 2; x.beginPath(); x.moveTo(w / 2, h); x.lineTo(w / 2, h * 0.4); x.stroke(); const cols = ['#ff5d5d', '#ffd23f', '#ff8ad0']; cols.forEach((col, i) => { x.fillStyle = col; x.beginPath(); x.arc(w / 2 + (i - 1) * 5, h * 0.34 - (i === 1 ? 4 : 0), 4, 0, Math.PI * 2); x.fill() }) }),
        lamp: propCanvas(30, 120, (x, w, h) => { x.strokeStyle = '#d0d0d8'; x.lineWidth = 4; x.beginPath(); x.moveTo(4, h); x.lineTo(4, h * 0.16); x.lineTo(w * 0.7, h * 0.16); x.stroke(); x.fillStyle = '#fff0a0'; x.beginPath(); x.arc(w * 0.7, h * 0.18, 5, 0, Math.PI * 2); x.fill() }),
        tower: propCanvas(70, 150, (x, w, h) => { x.strokeStyle = '#c0c0c8'; x.lineWidth = 4; x.beginPath(); x.moveTo(w * 0.28, h); x.lineTo(w * 0.42, h * 0.36); x.moveTo(w * 0.72, h); x.lineTo(w * 0.58, h * 0.36); x.stroke(); x.fillStyle = '#d8d8e0'; x.beginPath(); x.arc(w / 2, h * 0.28, w * 0.24, Math.PI, 0); x.fill(); x.fillRect(w / 2 - w * 0.24, h * 0.28, w * 0.48, h * 0.1) }),
        // #8494 art pass: signage reads as signage, not static. Old signs/billboards
        // were saturated rects with 2-3 thin white "text" bars — at mid distance the
        // bars collapse to 1px white lines and the roadside turns into a wall of
        // noise. Now one bold glyph on a framed panel: a chevron sign, a logo-circle
        // billboard on two posts. Same canvas sizes, so projection scale and the
        // collidable footprint are unchanged (density is gameplay, art is not).
        sign: propCanvas(56, 60, (x, w, h) => {
            rr(x, w / 2 - 3, h * 0.5, 6, h * 0.5, '#9aa0ab')
            x.fillStyle = '#0e3f80'; x.fillRect(2, 4, w - 4, h * 0.5)          // dark frame
            x.fillStyle = '#1560c0'; x.fillRect(5, 7, w - 10, h * 0.5 - 6)    // blue panel
            x.strokeStyle = '#e8eef8'; x.lineWidth = 3; x.lineJoin = 'round'  // one chevron glyph
            x.beginPath(); x.moveTo(w * 0.3, h * 0.15); x.lineTo(w * 0.54, h * 0.28); x.lineTo(w * 0.3, h * 0.41); x.stroke()
            x.beginPath(); x.moveTo(w * 0.54, h * 0.15); x.lineTo(w * 0.78, h * 0.28); x.lineTo(w * 0.54, h * 0.41); x.stroke()
        }),
        billboard: propCanvas(96, 80, (x, w, h) => {
            rr(x, w * 0.26, h * 0.56, 7, h * 0.44, '#5a5a62'); rr(x, w * 0.68, h * 0.56, 7, h * 0.44, '#5a5a62')
            x.fillStyle = '#23232a'; x.fillRect(2, 2, w - 4, h * 0.56)         // dark frame
            x.fillStyle = '#f4b41a'; x.fillRect(6, 6, w - 12, h * 0.56 - 8)   // yellow field
            // two shaded courses on the field (#12622): a sunlit top band and a
            // shadowed bottom band give the face a material read without adding
            // distance noise — the #8494 bold-glyph law keeps the logo dominant
            const fy = 6, fh = h * 0.56 - 8
            x.fillStyle = 'rgba(255,255,255,0.16)'; x.fillRect(6, fy, w - 12, fh * 0.26)
            x.fillStyle = 'rgba(0,0,0,0.14)'; x.fillRect(6, fy + fh * 0.72, w - 12, fh * 0.28)
            x.fillStyle = '#d8402f'; x.beginPath(); x.arc(w / 2, 6 + (h * 0.56 - 8) / 2, h * 0.17, 0, Math.PI * 2); x.fill()
            x.fillStyle = shade('#d8402f', -0.25); x.beginPath(); x.arc(w / 2, 6 + (h * 0.56 - 8) / 2, h * 0.17, 0.2, Math.PI - 0.2); x.fill()
        }),
    }
    SPR.props.boulderr = SPR.props.boulder
    SPR.goal = goalCanvas(220, 150)
    SPR.fork = forkCanvas(420, 160)
    return SPR
}

function goalCanvas(w, h) {
    const c = cv(w, h), x = c.getContext('2d')
    x.fillStyle = '#c8ccd4'; x.fillRect(8, h * 0.24, 14, h * 0.76); x.fillRect(w - 22, h * 0.24, 14, h * 0.76)
    x.fillStyle = '#101820'; x.fillRect(4, 4, w - 8, h * 0.28)
    x.fillStyle = '#ffd23f'; x.font = 'bold 22px monospace'; x.textAlign = 'center'; x.fillText('GOAL', w / 2, h * 0.24)
    for (let i = 0; i < w; i += 16) { x.fillStyle = (i / 16) % 2 ? '#fff' : '#111'; x.fillRect(4 + i, h * 0.28, 8, 6) }
    return c
}

// #13289 the fork signpost gantry — the cabinet's signature fork frame: two
// posts just outside the tarmac, a dark crossbeam, and two green highway
// panels (bold LEFT / RIGHT arrows) hanging over the road. Wide and low on
// purpose: at the cabinet's proportions the beam rides ~2.4 camera-heights up,
// so the gantry reads ahead from mid-distance and whooshes overhead as you
// pass under — a taller canvas would leave the top of the screen before the
// frames that matter. #8494 bold-glyph law: the arrow is the dominant glyph on
// each panel; the small monospace label is secondary, legible up close only.
// Render-only prop (seg.gantry) — the sim never sees it, driving through is
// free.
function forkCanvas(w, h) {
    const c = cv(w, h), x = c.getContext('2d')
    // posts — galvanized gray with a shaded inner edge
    for (const px of [12, w - 28]) {
        x.fillStyle = '#c8ccd4'; x.fillRect(px, h * 0.30, 16, h * 0.70)
        x.fillStyle = '#9aa0ab'; x.fillRect(px + 10, h * 0.30, 6, h * 0.70)
    }
    // crossbeam — the dark frame band spanning both posts
    x.fillStyle = '#101820'; x.fillRect(2, 4, w - 4, h * 0.36)
    // two green panels, one bold arrow glyph each
    const py = 10, ph = h * 0.36 - 12
    const panel = (px, pw, dir, label) => {
        x.fillStyle = '#0a6e3c'; x.fillRect(px, py, pw, ph)                          // highway green
        x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(px, py, pw, ph * 0.3)    // sunlit top course
        x.strokeStyle = '#f4f8ff'; x.lineWidth = 8; x.lineCap = 'round'; x.lineJoin = 'round'
        const cy = py + ph * 0.42
        const x0 = px + pw / 2 - dir * pw * 0.20, x1 = px + pw / 2 + dir * pw * 0.16
        x.beginPath(); x.moveTo(x0, cy); x.lineTo(x1, cy); x.stroke()               // shaft
        x.beginPath()
        x.moveTo(x1 - dir * pw * 0.14, cy - ph * 0.26)
        x.lineTo(x1 + dir * pw * 0.06, cy)
        x.lineTo(x1 - dir * pw * 0.14, cy + ph * 0.26)
        x.stroke()                                                                  // head
        x.fillStyle = '#eef4ff'; x.font = `bold ${Math.round(ph * 0.30)}px monospace`; x.textAlign = 'center'
        x.fillText(label, px + pw / 2, py + ph * 0.94)
    }
    panel(12, w / 2 - 18, -1, 'LEFT')
    panel(w / 2 + 6, w / 2 - 18, 1, 'RIGHT')
    return c
}

// ---- backdrops -----------------------------------------------------------
// A wide parallax strip (sky + sun + a distant silhouette band) that the renderer
// scrolls sideways as you curve, so the horizon slides when the road bends.
export function makeBackdrop(theme) {
    const W = 512, H = 122
    // STATIC sky: gradient + grain + sun, drawn once and never scrolled. The sun
    // used to ride the parallax strip, so whenever the tile seam crossed it the
    // renderer's two blits surfaced it as duplicated half-suns at both frame
    // edges; the arcade cabinet keeps the sun fixed in the sky too.
    const sky = cv(W, H), s = sky.getContext('2d')
    const g = s.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, theme.sky[0]); g.addColorStop(0.45, theme.sky[1]); g.addColorStop(0.78, theme.sky[2])
    s.fillStyle = g; s.fillRect(0, 0, W, H)

    // seeded grain — tiny speckles over the sky so it isn't one flat fill
    let seed = (theme.band.length * 2654435761 + 1013904223) >>> 0
    const grand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
    for (let i = 0; i < 130; i++) {
        s.fillStyle = `rgba(255,255,255,${0.05 + (i % 3 === 0 ? 0.04 : 0)})`
        s.fillRect(Math.floor(grand() * W), Math.floor(grand() * H), 1 + Math.floor(grand() * 2), 1)
    }

    // #7347: shaped cloud bands — stacked-ellipse silhouettes, warm-white so the
    // sunset light catches their undersides. The 1px grain above read as noise;
    // the cabinet's sky carries clouds, not speckle. Drawn BEFORE the sun so the
    // disc's glow still punches through.
    const cloudBand = (cy, sc, alpha) => {
        for (let i = 0; i < 5; i++) {
            const cx = (i * 137 + 40) % W
            s.fillStyle = `rgba(255,244,228,${alpha})`
            s.beginPath()
            s.ellipse(cx, cy, 26 * sc, 7 * sc, 0, 0, Math.PI * 2)
            s.ellipse(cx + 18 * sc, cy + 2 * sc, 16 * sc, 5 * sc, 0, 0, Math.PI * 2)
            s.ellipse(cx - 16 * sc, cy + 3 * sc, 14 * sc, 4.5 * sc, 0, 0, Math.PI * 2)
            s.fill()
        }
    }
    cloudBand(26, 1.0, 0.40)
    cloudBand(48, 0.7, 0.28)

    if (theme.sun) {
        // disc sits ON the silhouette band (band top = H - 26): it sets into the
        // water instead of floating above it. No spoke rays — glow rings + disc.
        const cx = Math.round(W * 0.62), cy = H - 26 - 16
        s.fillStyle = 'rgba(255,214,150,0.18)'; s.beginPath(); s.arc(cx, cy, 46, 0, Math.PI * 2); s.fill()
        s.fillStyle = 'rgba(255,206,130,0.35)'; s.beginPath(); s.arc(cx, cy, 34, 0, Math.PI * 2); s.fill()
        s.fillStyle = 'rgba(255,240,190,0.95)'; s.beginPath(); s.arc(cx, cy, 22, 0, Math.PI * 2); s.fill()
    }

    // SCROLLING strip: silhouette band + warm haze only, transparent sky above.
    // One tile wide; the renderer blits it twice (-off, -off + w) to wrap.
    const c = cv(W, H), x = c.getContext('2d')
    // #7347: ocean glints are short varied dashes at staggered depths — the old
    // uniform 24px bars read as white confetti on the water
    if (theme.band === 'ocean') { x.fillStyle = '#2a6fae'; x.fillRect(0, H - 26, W, 26); x.fillStyle = 'rgba(255,255,255,0.22)'; for (let i = 0; i < 14; i++) x.fillRect((i * 37 + 11) % W, H - 6 - (i % 4) * 5, 5 + ((i * 53) % 12), 1) }
    else if (theme.band === 'mountain') { x.fillStyle = '#4a5f8a'; for (let i = 0; i < 6; i++) { const bx = i * (W / 6), bw = W / 6; x.beginPath(); x.moveTo(bx, H); x.lineTo(bx + bw * 0.5, H * 0.30 + (i % 2) * 14); x.lineTo(bx + bw, H); x.fill(); x.fillStyle = '#eaf2ff'; x.beginPath(); x.moveTo(bx + bw * 0.5, H * 0.30 + (i % 2) * 14); x.lineTo(bx + bw * 0.5 - 8, H * 0.42 + (i % 2) * 14); x.lineTo(bx + bw * 0.5 + 8, H * 0.42 + (i % 2) * 14); x.fill(); x.fillStyle = '#4a5f8a' } }
    else if (theme.band === 'mesa') { x.fillStyle = '#b07a44'; for (let i = 0; i < 5; i++) { const bx = i * (W / 5) + 8, bw = W / 5 - 14; x.beginPath(); x.moveTo(bx, H); x.lineTo(bx + bw * 0.2, H * 0.58); x.lineTo(bx + bw * 0.8, H * 0.55); x.lineTo(bx + bw, H); x.fill() } }
    else if (theme.band === 'skyline') { x.fillStyle = '#3a4a6a'; for (let i = 0; i < 16; i++) { const bx = i * (W / 16), bh = 24 + ((i * 37) % 40); x.fillRect(bx + 2, H - bh, W / 16 - 4, bh); x.fillStyle = 'rgba(255,240,160,0.5)'; for (let wy = H - bh + 4; wy < H - 4; wy += 8) x.fillRect(bx + 5, wy, 3, 3); x.fillStyle = '#3a4a6a' } }
    else { x.fillStyle = '#5a8f5a'; x.fillRect(0, H - 16, W, 16) }

    // warm haze ON TOP of the silhouette band: the sunset light lands on the water /
    // ridge tops instead of being buried under them (the old under-band haze never
    // reached the eye, leaving the sky flat blue to the horizon)
    const haze = x.createLinearGradient(0, H - 44, 0, H - 10)
    haze.addColorStop(0, 'rgba(255,206,140,0)'); haze.addColorStop(1, 'rgba(255,206,140,0.34)')
    x.fillStyle = haze; x.fillRect(0, H - 44, W, 34)
    return { canvas: c, w: W, h: H, sky }
}
