// GRIND CITY — the lobby's card faces (#9768, squad slice: the THPS-picker
// law). Each lobby card wears its park's FACE before selection: a small
// vignette drawn in code at lobby resolution from the park's own grade
// language — the SAME sky ladders the renderer's grade layer paints
// (ambience.js's LOOK tables, the plaza's SKY_GRAD), over that park's
// silhouette. The law the slice sets: the face is visible up front and
// distinct per park. Seven parks, seven faces, zero new machinery: pure
// data + canvas 2D, no THREE, no randomness — the same card draws the same
// face every run, at a fixed internal resolution, so the check can hash
// them (identical within a park, distinct across parks).
//
// Faces are silhouettes of what each park IS, at the size a thumb sees:
// PLAZA the tower ring and the roof deck's gap; EAST the crane over the
// canal; QUARRY the pit's bowl under its rim steel; COMMONS the berms and
// trees of the green edge; LOT the parking structure mid-build; TERMINAL
// the shed roof with the skylight shaft; YARDS the container maze under
// the gantry beam. All original, all generated in code (docs/ART.md).

import { SKY_GRAD } from './art.js'
import { EAST_LOOK, QUARRY_LOOK, COMMONS_LOOK, LOT_LOOK, TERMINAL_LOOK, YARDS_LOOK } from './ambience.js'

export const FACE_W = 160
export const FACE_H = 48
const HZ = 36 // the horizon: the ground pour runs HZ..FACE_H

// One face per park: the park's own sky ladder (the grade's stops — the
// light signature), its disc, its silhouette ink and its ground pour. The
// inks sit under the sky's own values so the silhouette reads at thumbnail
// size without inventing a hue the park never wears.
const FACES = {
    PLAZA: { sky: SKY_GRAD, disc: '#ffbe6e', ink: '#2a3247', ground: '#77603f', deep: '#54432c' },
    'east-district': { sky: EAST_LOOK.sky, disc: EAST_LOOK.sunSkyCol, ink: '#26333b', ground: '#3d4a45', deep: '#1f2c33' },
    'the-quarry': { sky: QUARRY_LOOK.sky, disc: QUARRY_LOOK.sunSkyCol, ink: '#3d2e30', ground: '#6f5c40', deep: '#4f3f2a' },
    'the-commons': { sky: COMMONS_LOOK.sky, disc: COMMONS_LOOK.sunSkyCol, ink: '#2b3d2d', ground: '#48603a', deep: '#33472a' },
    'the-lot': { sky: LOT_LOOK.sky, disc: LOT_LOOK.sunSkyCol, ink: '#23272e', ground: '#34373d', deep: '#22252b' },
    'the-terminal': { sky: TERMINAL_LOOK.sky, disc: TERMINAL_LOOK.sunSkyCol, ink: '#272d36', ground: '#564b3e', deep: '#3d352c' },
    'the-yards': { sky: YARDS_LOOK.sky, disc: YARDS_LOOK.sunSkyCol, ink: '#20262e', ground: '#39393e', deep: '#28282e' },
}

const rect = (ctx, x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h) }
const disc = (ctx, x, y, r, col, a = 1) => {
    ctx.globalAlpha = a
    ctx.fillStyle = col
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = 1
}
const ground = (ctx, f) => rect(ctx, 0, HZ, FACE_W, FACE_H - HZ, f.ground)

// ── the seven silhouettes ───────────────────────────────────────────────────
// Each drawer paints above the horizon first, then the ground pour, then
// the foreground the park is known for. Bold shapes only — a face reads at
// 80×24 CSS px, so every mark is ≥1.5 px at the fixed resolution.

const drawPlaza = (ctx, f) => {
    // the tower ring at dusk — downtown's own skyline, sun low behind it
    disc(ctx, 147, 9, 5, f.disc, 0.9)
    const T = [[8, 20, 13], [24, 28, 10], [37, 14, 15], [55, 24, 11], [69, 32, 9],
        [81, 18, 13], [97, 26, 11], [111, 13, 14], [128, 22, 10], [141, 16, 12]]
    for (const [x, h, w] of T) rect(ctx, x, HZ - h, w, h, f.ink)
    ground(ctx, f)
    // the roof deck in front — and THE GAP, the plaza's own jump
    rect(ctx, 0, 41, 70, 3, f.ink)
    rect(ctx, 88, 41, 72, 3, f.ink)
    rect(ctx, 68, 38, 2, 3, f.ink)   // the gap's lips wear the rail nubs
    rect(ctx, 88, 38, 2, 3, f.ink)
}

const drawEast = (ctx, f) => {
    // the harbour haze: a dimmed disc, the docks' shed, the crane over it all
    disc(ctx, 26, 11, 4, f.disc, 0.5)
    rect(ctx, 12, 23, 40, 2.5, f.deep)      // the shed's roof line
    rect(ctx, 14, 25, 36, 11, f.ink)        // the loading dock
    rect(ctx, 106, 6, 3.5, 30, f.ink)       // the crane's mast
    rect(ctx, 80, 8, 58, 2.5, f.ink)        // its jib, out over the yard
    rect(ctx, 126, 10.5, 1.5, 10, f.ink)    // the hook line
    rect(ctx, 124.5, 20.5, 4.5, 3, f.deep)  // the hook
    ground(ctx, f)
    // the drained canal — damp and dark, two air highlights on the water
    rect(ctx, 0, 40, FACE_W, 6, f.deep)
    rect(ctx, 20, 42, 14, 1, 'rgba(200,212,206,0.35)')
    rect(ctx, 92, 44, 18, 1, 'rgba(200,212,206,0.28)')
}

const drawQuarry = (ctx, f) => {
    // golden hour over the pit: low gold sun, dust in the air, the bowl
    // sunk between its shoulders, the old steel on the rim
    disc(ctx, 130, 13, 5.5, f.disc, 1)
    rect(ctx, 10, 20, 60, 1.5, 'rgba(232,200,138,0.30)')
    rect(ctx, 92, 26, 48, 1.5, 'rgba(232,200,138,0.22)')
    ground(ctx, f)
    // the bowl — the rounded transition the whole card flows on
    ctx.beginPath()
    ctx.moveTo(22, HZ)
    ctx.quadraticCurveTo(80, 62, 138, HZ)
    ctx.closePath()
    ctx.fillStyle = f.deep
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(22, HZ)
    ctx.quadraticCurveTo(80, 62, 138, HZ)
    ctx.strokeStyle = f.ink
    ctx.lineWidth = 2
    ctx.stroke()
    // the rim steel — short old-steel segments on both shoulders
    rect(ctx, 20, HZ - 4, 2, 4, f.ink)
    rect(ctx, 138, HZ - 4, 2, 4, f.ink)
    rect(ctx, 22, HZ - 3, 12, 1.5, f.ink)
    rect(ctx, 126, HZ - 3, 12, 1.5, f.ink)
}

const drawCommons = (ctx, f) => {
    // the green edge, morning: two berms, two trees, the kicker's step-off
    disc(ctx, 142, 10, 4.5, f.disc, 0.9)
    ground(ctx, f)
    const mound = (x0, cx, x1, top) => {
        ctx.beginPath()
        ctx.moveTo(x0, HZ)
        ctx.quadraticCurveTo(cx, top, x1, HZ)
        ctx.closePath()
        ctx.fillStyle = f.ink
        ctx.fill()
    }
    mound(10, 42, 74, 16)
    mound(96, 122, 148, 22)
    // the trees — lollipop crowns on the green
    rect(ctx, 83, 28, 1.8, 8, f.deep)
    disc(ctx, 84, 26, 4.5, f.ink)
    rect(ctx, 152, 27, 1.6, 9, f.deep)
    disc(ctx, 153, 25, 3.5, f.ink)
    // the kicker — the berm's crown feeds the same carry
    ctx.beginPath()
    ctx.moveTo(56, HZ)
    ctx.lineTo(70, HZ)
    ctx.lineTo(70, 29)
    ctx.closePath()
    ctx.fillStyle = f.deep
    ctx.fill()
}

const drawLot = (ctx, f) => {
    // the work-light hour: the parking structure mid-build, two poured
    // decks on their columns, tripod lights on the top deck, one barricade
    rect(ctx, 108, 24, 52, 12, 'rgba(255,217,160,0.16)')  // the low sun through the dust
    rect(ctx, 18, 15, 124, 3.5, f.ink)   // deck one
    rect(ctx, 18, 26, 124, 3.5, f.ink)   // deck two
    for (const x of [22, 46, 70, 94, 118, 138]) {
        rect(ctx, x, 18.5, 3, 7.5, f.ink)  // the columns between the decks
        rect(ctx, x, 29.5, 3, 6.5, f.ink)  // and down to the pour
    }
    ground(ctx, f)
    // tripod work lights hold the grid's corners
    for (const x of [30, 80, 130]) {
        rect(ctx, x - 0.6, 11.5, 1.2, 3.5, f.ink)
        disc(ctx, x, 10, 1.6, '#ffd9a0')
    }
    // the barricade at the ramp's mouth
    rect(ctx, 20, 33, 13, 2.5, '#b3542e')
}

const drawTerminal = (ctx, f) => {
    // the first park with a roof: the shed's arc, the skylight shaft's
    // beam through its notch, the mezzanine slab under it all
    rect(ctx, 72, 2, 16, 27, 'rgba(255,233,192,0.40)')   // the shaft light
    ctx.beginPath()
    ctx.moveTo(8, 28)
    ctx.quadraticCurveTo(40, 10, 72, 11)
    ctx.strokeStyle = f.ink
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(88, 11)
    ctx.quadraticCurveTo(120, 10, 152, 28)
    ctx.strokeStyle = f.ink
    ctx.lineWidth = 3
    ctx.stroke()
    ground(ctx, f)
    // the mezzanine — the card's own steel, on its columns
    rect(ctx, 16, 37, 128, 2, f.ink)
    for (const x of [30, 80, 130]) rect(ctx, x, 39, 2, 5, f.deep)
}

const drawYards = (ctx, f) => {
    // the freight side: the container maze, the gantry's crossbeam over
    // it, the worn rail-head running out along the ballast
    rect(ctx, 14, 29, 17, 7, '#8a4a34')   // oxide
    rect(ctx, 14, 22, 17, 7, '#4a5a6a')   // steel
    rect(ctx, 33, 29, 17, 7, '#a05a3a')   // rust
    rect(ctx, 33, 22, 17, 7, '#8a4a34')
    rect(ctx, 52, 29, 17, 7, '#4a5a6a')
    rect(ctx, 84, 11, 66, 3, f.ink)       // the crossbeam
    rect(ctx, 88, 14, 3, 22, f.ink)       // its legs
    rect(ctx, 143, 14, 3, 22, f.ink)
    rect(ctx, 112, 14, 5, 4, f.deep)      // the trolley
    ground(ctx, f)
    // the worn yard-track — two rail-heads out along the ballast
    rect(ctx, 62, 41, 98, 1.5, '#6a6a72')
    rect(ctx, 62, 44.5, 98, 1.5, '#565660')
}

const DRAW = {
    PLAZA: drawPlaza,
    'east-district': drawEast,
    'the-quarry': drawQuarry,
    'the-commons': drawCommons,
    'the-lot': drawLot,
    'the-terminal': drawTerminal,
    'the-yards': drawYards,
}

// Draw one card's face: the stage's park face at the canvas' own size.
// Junk-safe by the clampStage law — a stage with no park grades as the
// plaza, so a bad index can never blank a card.
export function drawStageFace(ctx, w, h, stage) {
    const key = stage && FACES[stage.park] ? stage.park : 'PLAZA'
    const f = FACES[key]
    ctx.save()
    ctx.scale(w / FACE_W, h / FACE_H)
    // the park's own sky ladder — the grade's stops, top to horizon
    const g = ctx.createLinearGradient(0, 0, 0, FACE_H)
    for (const [o, c] of f.sky) g.addColorStop(o, c)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, FACE_W, FACE_H)
    ;(DRAW[key] || drawPlaza)(ctx, f)
    ctx.restore()
}