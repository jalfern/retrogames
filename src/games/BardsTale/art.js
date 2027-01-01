// THE BARD'S TALE — the painter. Everything here draws from a pure sim state;
// it never mutates or reads the clock except the animation phase `t` handed in.
// Dungeons render as coloured first-person walls (raycast DDA, shaded per floor
// palette — deliberately warmer and fuller than TEN-DEEP's green wireframe);
// Skara Brae renders as a bright overhead town; monsters are animated procedural
// portraits sized by their range band. No images, no external assets.

import { BANDS } from './sim.js'

export const VW = 256
export const VH = 224

const HX = [1, 0, -1, 0], HY = [0, 1, 0, -1]

function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16)
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
    r = Math.max(0, Math.min(255, Math.round(r * k)))
    g = Math.max(0, Math.min(255, Math.round(g * k)))
    b = Math.max(0, Math.min(255, Math.round(b * k)))
    return `rgb(${r},${g},${b})`
}

// Blend two hex colours — the torch pool tints near faces toward amber without
// disturbing the floor's own palette (#11196).
function mix(a, b, k) {
    const na = parseInt(a.slice(1), 16), nb = parseInt(b.slice(1), 16)
    const r = Math.round(((na >> 16) & 255) * (1 - k) + ((nb >> 16) & 255) * k)
    const g = Math.round(((na >> 8) & 255) * (1 - k) + ((nb >> 8) & 255) * k)
    const bl = Math.round((na & 255) * (1 - k) + (nb & 255) * k)
    return `#${((r << 16) | (g << 8) | bl).toString(16).padStart(6, '0')}`
}

// Stable per-column grain/jitter — never shimmers, never Math.random. Used as a
// deterministic texture on the raycast walls so corridors read as stone, not paint.
function grainHash(x, y, z) {
    let h = (x * 374761393 + y * 668265263 + z * 2246822519) | 0
    h = (h ^ (h >> 13)) * 1274126177
    return ((h ^ (h >> 16)) >>> 0) / 4294967296
}

// ---------------------------------------------------------------- dungeon view ----
// DDA raycast, symmetric FOV. depth in cells; brightness falls off with distance.
export function drawDungeon(ctx, st, t) {
    const pal = st.map.palette
    const horizon = Math.round(VH * 0.44)
    const bob = Math.sin(t / 260) * 2
    // #11196 torch language: the corridor wears a light source. A flickering
    // warm pool wraps the near faces (amber mix + lifted value) and falls off
    // with range; the masonry joints take the contrast to read at play scale.
    // Before this the signature view was one flat brown plane at every range.
    const flick = 0.9 + 0.1 * (Math.sin(t / 95) * 0.6 + Math.sin(t / 41 + 1.7) * 0.4)
    const TORCH = '#ffb066'

    // ceiling + floor
    const cg = ctx.createLinearGradient(0, 0, 0, horizon)
    cg.addColorStop(0, shade(pal.ceil, 0.6)); cg.addColorStop(1, pal.ceil)
    ctx.fillStyle = cg; ctx.fillRect(0, 0, VW, horizon)
    const fg = ctx.createLinearGradient(0, horizon, 0, VH)
    fg.addColorStop(0, shade(pal.floor, 0.7)); fg.addColorStop(1, shade(pal.floor, 1.6))
    ctx.fillStyle = fg; ctx.fillRect(0, horizon, VW, VH - horizon)

    // floor rungs for a sense of travel — deeper rungs + cross tufts so the floor
    // reads as paved stone, not a single fill.
    ctx.strokeStyle = shade(pal.floor, 1.35); ctx.lineWidth = 1
    for (let i = 1; i <= 6; i++) {
        const y = horizon + Math.pow(i / 6, 2) * (VH - horizon)
        const rungAlpha = 0.28 + (i / 6) * 0.3
        const rungY = y + bob * (i / 6)
        ctx.globalAlpha = rungAlpha
        ctx.beginPath(); ctx.moveTo(0, rungY); ctx.lineTo(VW, rungY); ctx.stroke()
        // faint cross-tufts so the rungs read as individual stones, not a band
        ctx.globalAlpha = rungAlpha * 0.6
        const tuftCount = 4 + i * 2
        for (let k = 0; k < tuftCount; k++) {
            const fx = (k + 0.5 + Math.sin(i * 3.1 + k * 1.7) * 0.35) / tuftCount * VW
            const tuftW = 9 + grainHash(k, i, 7) * 22
            ctx.beginPath(); ctx.moveTo(fx, rungY - 1); ctx.lineTo(fx + tuftW, rungY - 1); ctx.stroke()
        }
    }
    ctx.globalAlpha = 1

    const size = st.map.size
    const dirX = HX[st.dir], dirY = HY[st.dir]
    const planeX = -dirY * 0.66, planeY = dirX * 0.66
    // 128 rays: block corners land on 2-px columns, so wall silhouettes stop
    // stair-stepping and the face between two corners reads as one slab.
    const N = 128
    const colW = VW / N
    // #5263 pass-2 stores: mortar joints are drawn after every column, because
    // columns overlap by 1px and per-block boundary jitter (±1px) makes a
    // later band overwrite an earlier column's joint pixel — in one pass the
    // courses chop into dashes. colW is constant (VW/N = 2), so w is 3.
    const colMason = new Uint8Array(N)
    const colX = new Int32Array(N)
    const colTop = new Int32Array(N)
    const colStep = new Float32Array(N)
    const colCourses = new Int32Array(N)
    const colMort = new Array(N)
    // #8013: per-column grazing flag. Pass-2 course joints are skipped on sloped
    // (grazing) faces: there top/step drift column to column, so the joint row
    // stair-steps into a diagonal dash ribbon instead of a level course line —
    // and the original drew such side panels flat (the silhouette shows corners).
    const colSlope = new Uint8Array(N)
    // #5513: previous column's brick index per course. A vertical mortar joint
    // is drawn on the ONE column whose brick index changes — the boundary — so
    // joints land as single 2px lines instead of the multi-column zigzag the
    // wrapped u-coordinate produced (#5513 round 1).
    const prevWB = new Int32Array(64).fill(-1)
    // #6400: u of the previous column — the corner seam is drawn on the ONE
    // column where u crosses the block edge, not on every column of the
    // u<0.08/u>0.92 band (a band is ~20 columns on a square face: the hatch).
    let prevU = 0
    const capH = 2
    const range = 8
    const rayOX = st.x + 0.5, rayOY = st.y + 0.5
    for (let s = 0; s < N; s++) {
        const camX = (2 * s) / N - 1
        let rdx = dirX + planeX * camX, rdy = dirY + planeY * camX
        let mapX = Math.floor(st.x + 0.5), mapY = Math.floor(st.y + 0.5)
        const ddx = Math.abs(1 / (rdx || 1e-6)), ddy = Math.abs(1 / (rdy || 1e-6))
        let stepX, stepY, sideX, sideY
        if (rdx < 0) { stepX = -1; sideX = (st.x + 0.5 - mapX) * ddx } else { stepX = 1; sideX = (mapX + 1 - (st.x + 0.5)) * ddx }
        if (rdy < 0) { stepY = -1; sideY = (st.y + 0.5 - mapY) * ddy } else { stepY = 1; sideY = (mapY + 1 - (st.y + 0.5)) * ddy }
        let hit = 0, side = 0
        for (let g = 0; g < 64 && !hit; g++) {
            if (sideX < sideY) { sideX += ddx; mapX += stepX; side = 0 } else { sideY += ddy; mapY += stepY; side = 1 }
            if (mapX < 0 || mapY < 0 || mapX >= size || mapY >= size) { hit = 1; break }
            if (st.map.grid[mapY * size + mapX] === 1) hit = 1
        }
        const perp = side === 0 ? sideX - ddx : sideY - ddy
        const dist = Math.max(0.6, perp)
        // Where along the cell face this ray hit (0..1). Block seams belong at
        // block CORNERS (u ≈ 0/1), not at every screen column — that per-column
        // hatch is what made the walls read as corduroy.
        const wallC = side === 0 ? rayOY + perp * rdy : rayOX + perp * rdx
        const u = wallC - Math.floor(wallC)
        const lineH = Math.min(VH * 2, Math.floor(VH / dist))
        const top = horizon - lineH / 2 + bob
        // grazing test: on a wall seen edge-on the cells are a few px wide,
        // so per-block vertical breaks degrade into hatching (the original drew
        // such faces flat — the silhouette already shows every corner)
        const facing = side === 0 ? Math.abs(dirX) : Math.abs(dirY)
        // #5263: at a grazing angle each screen column is its own block, so the
        // full per-block grain stripe-reads as corduroy beside the smooth runs.
        // Calm the jitter there (the courses below carry the texture instead);
        // square faces keep the full amplitude.
        const grainAmp = facing > 0.5 ? 0.28 : 0.10
        const grain = 1 - grainAmp / 2 + grainHash(mapX, mapY, side) * grainAmp
        const lit = Math.max(0.3, 1 - dist / range) * grain * flick
        const base = side === 1 ? pal.wall : pal.wallLit
        // the torch pool: nearest faces catch amber, deep faces stay cool
        // #12968 gap 2: the pool peaks AT the player's face — the old ramp
        // thinned to nothing by the time a wall filled the frame, which is
        // why the point-blank plane read unlit. Near faces get the full mix.
        const face = dist < 2.5 ? mix(base, TORCH, (1 - dist / 2.5) * 0.5 * flick)
            : dist < 4 ? mix(base, TORCH, (1 - dist / 4) * 0.3 * flick) : base
        const x = Math.floor(s * colW)
        const w = Math.ceil(colW) + 1
        const hI = Math.max(1, Math.round(lineH))
        // brick joints only where a block is big on screen: square to the view
        // and close — beyond that the cells alias into hatching, and the original
        // drew far faces as flat color anyway (#4279 guard unchanged)
        // #5513: vertical joints only near-square faces. At 45° the bond's
        // half-brick stagger compresses into an S-stair ribbon (the joints are
        // mortar-dark and the bricks a few px wide); side walls keep the
        // horizontal courses, which converge smoothly at any angle.
        const brickWear = facing > 0.85 && dist < 5
        // #12968 gap 2: POINT-BLANK masonry. Inside ~2.5 cells a square face
        // fills the frame, and the old treatment read as one flat brown plane:
        // the per-brick tint jitter was a few RGB units (invisible), the
        // vertical joints were 1px, and the torch pool thinned out exactly
        // where the wall is largest. Near square faces get the machine's
        // close-up read — wide tone spread between bricks, a carved top/bottom
        // edge per course, 2px joints, a full amber pool. Sloped and far faces
        // keep the #8013/#12360 seamless treatment untouched.
        const nearFace = facing > 0.85 && dist < 2.5
        // #5263: course count scales with the on-screen wall height so a brick
        // stays brick-sized at every range. The old fixed 3-4 courses made a
        // near wall (lineH clamps at VH*2) one or two giant smooth bands —
        // the flat-fill read that dominated the corridor frame.
        // #5513: course size is uniform per face. The old per-block course-count
        // jitter stepped the course height between cells; on a 45° side wall
        // every screen column is its own cell, so the steps stacked into
        // chevrons. Uniform courses converge smoothly at every angle — the
        // per-brick tint and vertical joints below carry the brick read.
        // #6400: the course FACTOR stays fractional so course rows move smoothly
        // with distance; the old per-column Math.round stepped the whole row
        // stack by ~step/(courses+1) whenever hI crossed a 26px threshold, and
        // on a grazing face (hI varies per column) every step became a dark
        // vertical smear bar — the stair-step zigzag ribbon. floor() only caps
        // how many rows we draw; row positions never depend on it.
        const coursesF = (hI - capH - 3) / 26
        const courses = Math.max(3, Math.floor(coursesF))
        const courseStep = (hI - capH - 3) / (Math.max(coursesF, 3) + 1)
        if (courseStep >= 3) {
            // coursed masonry (#4695): the column wears mortar-dark and flat brick
            // flats lie on top. The original drew flat-coloured bricks in courses,
            // not a gradient — quantised flats with per-brick tint jitter read as
            // brickwork at a glance, where the old single gradient read as one
            // smooth plane.
            ctx.fillStyle = shade(face, lit * 0.42)
            ctx.fillRect(x, top, w, hI)
            // #5263: on grazing faces the per-block bias and per-brick jitter
            // stripe-read between neighbouring blocks; wear them down there too
            const wear = facing > 0.5 ? 1 : 0.4
            // #12360: wear 0.4 still stripe-read — on a grazing face every screen
            // column is its own block, so the residual bias + per-brick jitter
            // dash into the diagonal scratch ribbon the near wall wore. Zero both
            // there; a per-course alternating shade carries the masonry read
            // instead — clean bands converging with the perspective, no mortar
            // gap, so the #8013 seamless sloped-face treatment holds.
            const detail = facing > 0.5 ? 1 : 0
            const blockBias = (grainHash(mapX, mapY, side) - 0.5) * 0.10 * wear * detail
            for (let c = 0; c <= courses; c++) {
                const y0 = top + capH + Math.round(c * courseStep)
                const y1 = top + capH + Math.round((c + 1) * courseStep)
                // #8013: on a sloped (grazing) face the 1px mortar gap aliases
                // into a stair-step dash ribbon running down the wall — the
                // original's side panels were seamless colour, the jointed bond
                // is for square faces. Sloped faces tile the courses seam-less.
                const bh = facing > 0.5 ? Math.max(1, y1 - y0 - 1) : Math.max(1, y1 - y0)
                // #5513: running bond — four bricks per cell face (a half-cell
                // brick reads as a plank at combat range), odd courses staggered
                // a half brick so the joints zigzag into a bond instead of
                // stacking into plank seams. wb is the brick coordinate in WORLD
                // units (wallC is continuous; u wraps at cell edges), bi keys the
                // tint on the BRICK, not the screen column: neighbouring bricks
                // differ while a brick's own face stays uniform (the old
                // per-column key stripe-read).
                const wb = (wallC + (c & 1) * 0.125) * 4
                const bi = Math.floor(wb)
                // torch light rises across the courses — lower bricks catch more
                // #8013: the torch rise across courses steps too on a sloped
                // face; scale it with the same wear as the jitter so grazing
                // walls shade smoothly instead of banding.
                const tint = lit * (0.88 + (c / (courses + 1)) * 0.3 * wear + blockBias
                    + (grainHash(mapX * 2 + bi, mapY + 7 * c, side + 13) - 0.5) * (nearFace ? 0.34 : 0.16) * wear * detail
                    + (c & 1) * 0.08 * (1 - detail))
                ctx.fillStyle = shade(face, tint)
                ctx.fillRect(x, y0, w, bh)
                // #12968 gap 2: carved course edges on near square faces — a
                // lit chip line under the mortar gap and a settling shadow at
                // the brick's foot. Per-column consistent (same rows for every
                // column of the brick), so no stripe-read; together with the
                // widened tone spread above they give the point-blank plane
                // the hand-laid stone the original's close walls wore.
                if (nearFace) {
                    ctx.fillStyle = shade(face, tint * 1.22)
                    ctx.fillRect(x, y0, w, 1)
                    ctx.fillStyle = shade(face, tint * 0.78)
                    ctx.fillRect(x, y0 + bh - 1, w, 1)
                }
                // #5513: vertical mortar joint on the one column where the brick
                // index changes (#5263: gated by brickWear so far/grazing faces,
                // where cells are a few px wide, stay flat — the pass-2
                // horizontals carry those)
                const pb = prevWB[c]
                prevWB[c] = bi
                if (brickWear && pb >= 0 && pb !== bi) {
                    ctx.fillStyle = shade(face, lit * 0.42)
                    // #12968 gap 2: a 1px joint vanishes on a face that fills
                    // the frame; near square faces get the full 2px column.
                    ctx.fillRect(x, y0, nearFace ? 2 : 1, bh)
                }
            }
            colMason[s] = 1
            colSlope[s] = facing <= 0.5 ? 1 : 0
            colX[s] = x
            colTop[s] = top
            colStep[s] = courseStep
            colCourses[s] = courses
            colMort[s] = shade(face, lit * 0.42)
        } else {
            // far face: flat colour at the block's own grain, like the original
            ctx.fillStyle = shade(face, lit)
            ctx.fillRect(x, top, w, hI)
        }
        // lighter cap at the top edge of the wall — soft, so faces read as slabs,
        // not as a row of lit pipes
        ctx.fillStyle = shade(face, lit * 1.28)
        ctx.fillRect(x, top, w, capH)
        // dark baseboard at the bottom edge
        ctx.fillStyle = shade(face, lit * 0.55)
        ctx.fillRect(x, top + hI - 3, w, 3)
        // block-corner seam: only where two different blocks meet AND the face
        // nearly squares the view (see facing test above). #6400: drawn on the
        // crossing column alone — per-band columns read as a hatch strip.
        if (brickWear && ((u < 0.08 && prevU >= 0.08) || (u > 0.92 && prevU <= 0.92))) {
            ctx.fillStyle = shade(pal.wall, lit * 0.62)
            ctx.fillRect(x, top + 2, 1, lineH - 5)
        }
        prevU = u
    }

    // #5263 pass 2: mortar course joints over every masonry column, drawn last
    // so no neighbouring column's band can chop them. The ±1px per-block jitter
    // in each column's own top/step reads as hand-laid courses converging on
    // the horizon; square faces keep them level.
    for (let s = 0; s < N; s++) {
        if (!colMason[s] || colSlope[s]) continue
        ctx.fillStyle = colMort[s]
        const top = colTop[s], step = colStep[s], courses = colCourses[s]
        for (let c = 1; c <= courses; c++) {
            const row = top + capH + Math.round(c * step) - 1
            // smear this column's joint over the neighbour's row too: the two
            // rows zigzag by ±1-2px, and a single-row rect leaves the other
            // row's gap pixel bare — that is what chopped courses into dashes
            let r0 = row, r1 = row
            if (s + 1 < N && colMason[s + 1] && !colSlope[s + 1] && colCourses[s + 1] >= c) {
                r1 = colTop[s + 1] + capH + Math.round(c * colStep[s + 1]) - 1
            }
            ctx.fillRect(colX[s], Math.min(r0, r1), 3, Math.abs(r0 - r1) + 1)
        }
    }

    // soft vignette so the edges fall dark — depth cues at every range, not just the centre
    const vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.3, VW / 2, VH / 2, VH * 0.95)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(1, 'rgba(0,0,0,0.42)')
    ctx.fillStyle = vg
    ctx.fillRect(0, 0, VW, VH)
}

// ---------------------------------------------------------------- town view ----
// Skara Brae in FIRST PERSON — the way the 1985 original walks it (#11564).
// The town is a place, not a map: a daylight sky over village green, raycast
// building facades (coursed stone or plaster with oak beams, lit windows,
// slate rooflines), and the seven specials as named doorway billboards you
// walk up to. Same DDA camera as the dungeons (st.x/st.y/st.dir), daylight
// lighting instead of torchlight, and a per-column z-buffer so walls occlude
// the billboards. Every decoration is deterministic (grainHash — stable,
// never shimmers); torches and windows flicker with `t` so the town breathes.
const STALL = {
    guild: '#c9a227', garth: '#d08a3a', tavern: '#b0563a', temple: '#d8d8e8',
    board: '#7aa0c8', sewer: '#5a8a5a', towergate: '#9a6ad0',
}
// #11596: the temple's door glyph was '+' while the town legend printed P —
// one letter per doorway, everywhere (door, automap, legend). Exported so the
// legend chips and the automap read from the same source of truth.
const GLYPH = { guild: 'G', garth: 'E', tavern: 'T', temple: 'P', board: 'R', sewer: 'S', towergate: 'M' }
export { STALL, GLYPH }

// Town palette — the overhead town's materials, read from street level.
const TOWN_STONE = '#6b5f4e'   // warm mortared stone (the overhead face colour)
const TOWN_PLASTER = '#7d6e58' // lime-washed plaster between the stones
const TOWN_TIMBER = '#3a2e22'  // dark oak beams
const TOWN_ROOF = '#4a5468'    // slate roof planes
// #12968 gap 3: the sky is daylight with depth, not a wash — a deep zenith
// falling through mid and pale blue into the warm horizon haze the facades
// and the ground fade mix toward.
const SKY_DEEP = '#3e7ec2', SKY_MID = '#6fb7e8', SKY_PALE = '#a9d3ec', SKY_HAZE = '#fdeecd'
const GRASS_FAR = '#3a6b44', GRASS_NEAR = '#2c5a36'

// shade() but returns #rrggbb so results can feed mix() (aerial perspective).
function shadeHex(hex, k) {
    const n = parseInt(hex.slice(1), 16)
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
    r = Math.max(0, Math.min(255, Math.round(r * k)))
    g = Math.max(0, Math.min(255, Math.round(g * k)))
    b = Math.max(0, Math.min(255, Math.round(b * k)))
    return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

export function drawTown(ctx, st, t) {
    const m = st.map
    const HZ = VH / 2                          // horizon — camera at eye height 0.5
    const camX = st.x + 0.5, camY = st.y + 0.5
    const dirX = HX[st.dir], dirY = HY[st.dir]
    const plX = -dirY * 0.66, plY = dirX * 0.66   // camera plane, ~66° fov

    // ---- sky: four-stop depth gradient, haloed sun, six shaded cloud puffs ----
    // #12968 gap 3: the old two-stop fill + one pale disk + three 26px dashes read
    // as a flat wash. The town has a real sky: deeper at the zenith, pale at the
    // horizon, a sun with air around it, and clouds with volume.
    const sky = ctx.createLinearGradient(0, 0, 0, HZ)
    sky.addColorStop(0, SKY_DEEP); sky.addColorStop(0.45, SKY_MID)
    sky.addColorStop(0.75, SKY_PALE); sky.addColorStop(1, SKY_HAZE)
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, HZ)
    // Sun: a disk in three tone steps inside a wide soft halo — it sits in the
    // sky instead of floating as a flat pale disc.
    const sunX = VW - 52, sunY = 26
    const halo = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, 30)
    halo.addColorStop(0, 'rgba(255,250,230,0.8)')
    halo.addColorStop(0.4, 'rgba(255,246,215,0.3)')
    halo.addColorStop(1, 'rgba(255,246,215,0)')
    ctx.fillStyle = halo; ctx.fillRect(sunX - 30, sunY - 30, 60, 60)
    ctx.fillStyle = '#fdf6dd'
    ctx.beginPath(); ctx.arc(sunX, sunY, 9, 0, 7); ctx.fill()
    ctx.fillStyle = '#fffbe9'
    ctx.beginPath(); ctx.arc(sunX, sunY, 5, 0, 7); ctx.fill()
    // Clouds: six clusters at two heights, each overlapping rects with a shaded
    // base row and a lit crown, drifting at their own slow speed (blocky on
    // purpose — RETRO pixel scale, not soft sprites). World-locked hashes, so
    // they never shimmer; the field wraps, so none pops out of nowhere.
    const CLOUD_N = 6, FIELD = VW + 64
    for (let i = 0; i < CLOUD_N; i++) {
        const h1 = grainHash(i, 91, 3), h2 = grainHash(i, 57, 7)
        const speed = 0.006 + h1 * 0.008
        const w = 30 + Math.floor(h1 * 26)
        const span = FIELD + w
        const cx = (((h2 * span + t * speed) % span) + span) % span - w
        const cy = 14 + Math.floor(h2 * 0.55 * HZ)
        const depth = 0.75 + h1 * 0.25 // far puffs sit a touch hazier
        const base = mix('#eef4f8', SKY_HAZE, (1 - depth) * 0.5)
        const dark = mix('#c9d8e4', SKY_HAZE, (1 - depth) * 0.5)
        const puff = (px, py, pw, ph) => {
            ctx.fillStyle = dark; ctx.fillRect(px, py + ph - 2, pw, 2)
            ctx.fillStyle = base; ctx.fillRect(px, py, pw, ph - 2)
        }
        puff(cx, cy, w, 6)
        puff(cx + Math.floor(w * 0.18), cy - 3, Math.floor(w * 0.4), 5)
        puff(cx + Math.floor(w * 0.52), cy - 4, Math.floor(w * 0.3), 6)
        puff(cx + Math.floor(w * 0.3), cy + 4, Math.floor(w * 0.5), 3)
    }

    // ---- ground: perspective grass with world-locked tufts and pebbles ----
    const gnd = ctx.createLinearGradient(0, HZ, 0, VH)
    gnd.addColorStop(0, GRASS_FAR); gnd.addColorStop(1, GRASS_NEAR)
    ctx.fillStyle = gnd; ctx.fillRect(0, HZ, VW, VH - HZ)
    ctx.fillStyle = 'rgba(253,238,202,0.35)'; ctx.fillRect(0, HZ - 1, VW, 2)  // horizon haze
    // one ray direction per column, shared by the ground sampler and the wall pass
    const rdx = new Float32Array(VW), rdy = new Float32Array(VW)
    for (let x = 0; x < VW; x++) {
        const cam = 2 * x / VW - 1
        rdx[x] = dirX + plX * cam; rdy[x] = dirY + plY * cam
    }
    // #12968: scatter, not lattice. The old pass sampled a screen-space grid
    // (x+=3, y+=2) against a world-locked hash: near the camera many screen
    // rows land inside the same 1/3-cell, so one cell's hash re-fired down a
    // whole column of rows and the tufts stacked into dotted lines across the
    // field — a lattice artifact, not grain. Now every tuft/pebble lives once,
    // at its own jittered world point in a cell ring around the camera, and is
    // projected through the same camera the ground gradient and walls use.
    for (let cy = Math.floor(camY) - 9; cy <= Math.floor(camY) + 9; cy++) {
        for (let cx = Math.floor(camX) - 9; cx <= Math.floor(camX) + 9; cx++) {
            const hs = grainHash(cx, cy, 31)
            const nTuft = hs < 0.2 ? 0 : hs < 0.55 ? 1 : 2
            const hPe = grainHash(cx, cy, 47)
            const nPe = hPe < 0.8 ? 0 : 1
            for (let k = 0; k < nTuft + nPe; k++) {
                const isTuft = k < nTuft
                const wx = cx + 0.15 + grainHash(cx * 7 + k, cy * 13 + k, 5) * 0.7
                const wy = cy + 0.15 + grainHash(cx * 13 + k, cy * 7 + k, 9) * 0.7
                const dx = wx - camX, dy = wy - camY
                const perp = dx * dirX + dy * dirY          // depth along view
                if (perp < 0.8 || perp > 12) continue
                const cam = (dx * plX + dy * plY) / perp    // -1..1 across screen
                if (cam < -0.98 || cam > 0.98) continue
                const sx = Math.floor((cam + 1) / 2 * VW)
                const sy = Math.floor(HZ + (VH * 0.5) / perp)
                if (sx < 0 || sx >= VW || sy < HZ + 2 || sy >= VH) continue
                const fog = Math.min(0.75, perp / 13)
                const h = grainHash(cx * 3 + (isTuft ? k : 100 + k), cy * 5 + k, 21)
                if (isTuft) {                               // grass tuft
                    ctx.fillStyle = mix(mix('#2c5a36', '#8fce77', 0.25 + h * 0.3), GRASS_FAR, fog * 0.8)
                    ctx.fillRect(sx, sy, perp < 5 ? 2 : 1, 1)
                } else {                                    // pebble
                    ctx.fillStyle = mix(mix('#2c5a36', '#a89f92', 0.55), GRASS_FAR, fog * 0.8)
                    ctx.fillRect(sx, sy, 1, 1)
                }
            }
        }
    }

    // ---- facades: DDA against the town grid, daylight materials ----
    const zbuf = new Float32Array(VW)
    for (let x = 0; x < VW; x++) {
        let mapX = Math.floor(camX), mapY = Math.floor(camY)
        const rx = rdx[x], ry = rdy[x]
        const ddx = Math.abs(1 / (rx || 1e-6)), ddy = Math.abs(1 / (ry || 1e-6))
        let stepX, stepY, sideX, sideY
        if (rx < 0) { stepX = -1; sideX = (camX - mapX) * ddx } else { stepX = 1; sideX = (mapX + 1 - camX) * ddx }
        if (ry < 0) { stepY = -1; sideY = (camY - mapY) * ddy } else { stepY = 1; sideY = (mapY + 1 - camY) * ddy }
        let hit = 0, side = 0
        for (let g = 0; g < 64 && !hit; g++) {
            if (sideX < sideY) { sideX += ddx; mapX += stepX; side = 0 } else { sideY += ddy; mapY += stepY; side = 1 }
            if (m.wall(mapX, mapY)) hit = 1       // wall() covers out-of-bounds = town edge
        }
        const perp = Math.max(0.6, side === 0 ? sideX - ddx : sideY - ddy)
        zbuf[x] = perp
        let wallX = side === 0 ? camY + perp * ry : camX + perp * rx
        wallX -= Math.floor(wallX)
        const lineH = VH / perp
        const y0 = Math.floor(HZ - lineH / 2), y1 = Math.floor(HZ + lineH / 2)
        const cy0 = Math.max(0, y0), cy1 = Math.min(VH, y1)
        if (cy1 <= cy0) continue
        // material: coursed stone or lime plaster, per-cell deterministic
        const hMat = grainHash(mapX, mapY, 7)
        const stone = hMat > 0.55
        const base = stone ? TOWN_STONE : TOWN_PLASTER
        const fog = Math.min(0.62, perp / 15)
        let col = shadeHex(base, 0.9 + grainHash(mapX, mapY, 9) * 0.2)
        if (side === 1) col = shadeHex(col, 0.72)
        col = mix(col, SKY_HAZE, fog)
        ctx.fillStyle = col
        ctx.fillRect(x, cy0, 1, cy1 - cy0)
        // slate roof cap with a hard eave shadow
        const roofH = Math.max(1, lineH * 0.16)
        if (cy0 < y0 + roofH) {
            ctx.fillStyle = mix(shadeHex(TOWN_ROOF, side === 1 ? 0.6 : 0.88), SKY_HAZE, fog)
            ctx.fillRect(x, cy0, 1, Math.min(roofH, cy1 - cy0))
            ctx.fillStyle = mix('#141820', SKY_HAZE, fog * 0.7)
            ctx.fillRect(x, cy0 + Math.min(roofH, cy1 - cy0) - 1, 1, 1)
        }
        const faceTop = cy0 + Math.min(roofH, cy1 - cy0)
        // ashlar masonry on stone: bed joint per course, head joint staggered
        // per course (the offset rides the cell + course so walls don't stripe)
        if (stone) {
            ctx.fillStyle = mix(shadeHex(base, 0.55), SKY_HAZE, fog)
            const course = Math.max(3, lineH * 0.14)
            for (let ci = 0, yy = faceTop; yy < cy1; ci++, yy += course) {
                ctx.fillRect(x, Math.min(cy1 - 1, yy + course - 1), 1, 1)
                const u = (ci + mapX + mapY) % 2 ? 0.3 : 0.7
                if (Math.abs(wallX - u) < 0.025) ctx.fillRect(x, yy, 1, Math.min(course - 1, cy1 - yy))
            }
        } else {
            // timber frame on plaster: mid beam, a stud, and one diagonal brace
            if (grainHash(mapX, mapY, 17) > 0.35) {
                ctx.fillStyle = mix(TOWN_TIMBER, SKY_HAZE, fog)
                ctx.fillRect(x, faceTop + (cy1 - faceTop) * 0.45, 1, Math.max(1, lineH * 0.05))
            }
            if (cy1 - faceTop > 6) {
                ctx.fillStyle = mix(TOWN_TIMBER, SKY_HAZE, fog)
                ctx.fillRect(x, faceTop + (cy1 - faceTop) * (0.18 + 0.64 * wallX), 1, Math.max(1, lineH * 0.06))
            }
        }
        // oak posts at every cell edge — buildings read as framed, not painted
        if (wallX < 0.05 || wallX > 0.95) {
            ctx.fillStyle = mix(TOWN_TIMBER, SKY_HAZE, fog)
            ctx.fillRect(x, faceTop, 1, cy1 - faceTop)
        } else if (!stone && grainHash(mapX, mapY, 17) > 0.5 && Math.abs(wallX - 0.5) < 0.03) {
            ctx.fillStyle = mix(TOWN_TIMBER, SKY_HAZE, fog)   // plaster stud at mid-span
            ctx.fillRect(x, faceTop, 1, cy1 - faceTop)
        }
        // lit windows — the town has people in it; they flicker with t
        if (grainHash(mapX, mapY, 13) > 0.52 && wallX > 0.36 && wallX < 0.64) {
            const wy0 = faceTop + (cy1 - faceTop) * 0.22
            const wy1 = wy0 + (cy1 - faceTop) * 0.34
            ctx.fillStyle = mix('#1a1d24', SKY_HAZE, fog * 0.6)
            ctx.fillRect(x, wy0, 1, wy1 - wy0)
            if (wallX > 0.4 && wallX < 0.6 && wy1 - wy0 > 3) {
                ctx.fillStyle = `rgba(255,205,110,${0.5 + 0.25 * Math.sin(t / 340 + mapX * 1.7 + mapY)})`
                ctx.fillRect(x, wy0 + 1, 1, wy1 - wy0 - 2)
            }
        }
        // a plain door on some houses, low and dark
        if (grainHash(mapX, mapY, 19) > 0.72 && wallX > 0.42 && wallX < 0.58) {
            const dy0 = cy1 - (cy1 - faceTop) * 0.42
            ctx.fillStyle = mix('#241a12', SKY_HAZE, fog * 0.5)
            ctx.fillRect(x, dy0, 1, cy1 - dy0)
        }
    }

    // ---- specials: named doorway billboards, z-buffered against the facades ----
    const sprites = []
    const invDet = 1 / (plX * dirY - dirX * plY)
    m.specials.forEach((sp, idx) => {
        const relX = (idx % m.w) + 0.5 - camX, relY = Math.floor(idx / m.w) + 0.5 - camY
        const tx = invDet * (dirY * relX - dirX * relY)
        const ty = invDet * (-plY * relX + plX * relY)
        if (ty > 0.25) sprites.push({ sp, idx, tx, ty })
    })
    sprites.sort((a, b) => b.ty - a.ty)          // far first, near paints over
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
    for (const s of sprites) {
        const col = STALL[s.sp.kind] || '#c9a227'
        const fog = Math.min(0.6, s.ty / 15)
        const awning = mix(col, SKY_HAZE, fog)
        const wPx = (VH / s.ty) * 0.66, hPx = (VH / s.ty) * 0.9
        const cx = (VW / 2) * (1 + s.tx / s.ty)
        const x0 = Math.max(0, Math.round(cx - wPx / 2)), x1 = Math.min(VW - 1, Math.round(cx + wPx / 2))
        if (x1 < x0) continue
        const yBot = HZ + (VH * 0.5) / s.ty
        const yTop = yBot - hPx
        const awH = Math.max(2, hPx * 0.24)
        const drawRun = (xa, xb) => {
            const w = xb - xa + 1
            // doorway: dark interior, warm pool at the threshold
            ctx.fillStyle = mix('#171310', SKY_HAZE, fog * 0.5)
            ctx.fillRect(xa, yTop + awH, w, yBot - yTop - awH)
            if (w > 4) {
                ctx.fillStyle = `rgba(255,190,110,${0.16 + 0.06 * Math.sin(t / 260 + s.idx)})`
                ctx.fillRect(xa + 1, yBot - Math.max(2, hPx * 0.12), w - 2, Math.max(2, hPx * 0.12))
            }
            // awning in the place's colour, dark valance, legend glyph on it
            ctx.fillStyle = awning
            ctx.fillRect(xa, yTop, w, awH)
            ctx.fillStyle = mix(shadeHex(col, 0.5), SKY_HAZE, fog)
            ctx.fillRect(xa, yTop + awH - 1, w, 1)
            if (wPx > 12 && awH >= 6) {
                ctx.fillStyle = '#10131a'
                ctx.font = `bold ${Math.max(5, Math.round(awH * 0.75))}px monospace`
                ctx.fillText(GLYPH[s.sp.kind] || '?', cx, yTop + awH - 2)
            }
            // torch beside the places people gather
            if ((s.sp.kind === 'tavern' || s.sp.kind === 'temple' || s.sp.kind === 'garth') && w > 6) {
                const fl = 0.4 + 0.3 * Math.sin(t / 150 + s.idx * 2.3)
                ctx.fillStyle = `rgba(255,170,70,${Math.max(0.15, fl)})`
                ctx.beginPath(); ctx.arc(xb - 2, yTop + awH + 3, 2.2, 0, 7); ctx.fill()
            }
        }
        let run = -1                              // contiguous visible stripes only
        for (let x = x0; x <= x1; x++) {
            const vis = s.ty < zbuf[x]
            if (vis && run < 0) run = x
            if (!vis && run >= 0) { drawRun(run, x - 1); run = -1 }
        }
        if (run >= 0) drawRun(run, x1)
        // name plate when you're close enough to read it — and only while the
        // doorway itself is visible, so a plate never floats over a wall
        const cc = Math.min(VW - 1, Math.max(0, Math.round(cx)))
        if (s.ty < 6 && s.ty < zbuf[cc] && cx > -20 && cx < VW + 20) {
            ctx.font = 'bold 7px monospace'
            const tw = ctx.measureText(s.sp.name).width
            const py = Math.min(VH - 12, Math.max(40, yTop - 12))   // below the party HUD band
            ctx.fillStyle = 'rgba(10,12,16,0.75)'
            ctx.fillRect(cx - tw / 2 - 2, py, tw + 4, 10)
            ctx.fillStyle = '#ffe9b0'
            ctx.fillText(s.sp.name, cx, py + 8)
        }
    }
    ctx.textAlign = 'left'
}

// ---------------------------------------------------------------- minimap ----
// #11596: `townTop` is where the party bar ends, in canvas px — the town
// automap dodges it (the bar's height in canvas px changes with the viewport,
// so the caller measures it; the dungeon map keeps its corner).
export function drawMinimap(ctx, st, townTop = 0) {
    if (st.fi < 0) { drawTownMap(ctx, st, townTop); return }
    const size = st.map.size
    const cell = 2, ox = VW - size * cell - 6, oy = 6
    ctx.fillStyle = 'rgba(10,12,16,0.4)'; ctx.fillRect(ox - 3, oy - 3, size * cell + 6, size * cell + 6)
    ctx.strokeStyle = 'rgba(245,196,90,0.7)'; ctx.lineWidth = 1
    ctx.strokeRect(ox - 3 + 0.5, oy - 3 + 0.5, size * cell + 5, size * cell + 5)
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            if (!st.explored.has(y * size + x)) continue
            ctx.fillStyle = st.map.wall(x, y) ? '#4a5262' : '#20242c'
            ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell)
        }
    }
    const mark = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(ox + x * cell - 1, oy + y * cell - 1, cell + 2, cell + 2) }
    if (st.map.stairs) mark(st.map.stairs.x, st.map.stairs.y, '#5ad1ff')
    if (st.map.boss) mark(st.map.boss.x, st.map.boss.y, '#ff5ad1')
    if (st.map.key && !st.hasFloorKey && st.explored.has(st.map.key.y * size + st.map.key.x)) mark(st.map.key.x, st.map.key.y, '#ffe14a')
    mark(st.x, st.y, '#7dffa0')
}

// #11596: the Skara Brae automap — the legend's letters live HERE now. The town
// is hand-authored and fully known, so no fog gate: every wall and street is
// drawn, and the seven doorway places wear their stall colour and their glyph,
// the same two the awnings and the legend chips carry. `townTop` (canvas px)
// pushes the panel below the party bar so the glyph rows stay readable.
function drawTownMap(ctx, st, townTop = 0) {
    const m = st.map
    const cell = 5
    const w = m.w * cell, h = m.h * cell
    const ox = VW - w - 8, oy = 6 + Math.round(townTop)
    ctx.fillStyle = 'rgba(10,12,16,0.55)'; ctx.fillRect(ox - 3, oy - 3, w + 6, h + 6)
    ctx.strokeStyle = 'rgba(245,196,90,0.7)'; ctx.lineWidth = 1
    ctx.strokeRect(ox - 3 + 0.5, oy - 3 + 0.5, w + 5, h + 5)
    for (let y = 0; y < m.h; y++) {
        for (let x = 0; x < m.w; x++) {
            ctx.fillStyle = m.wall(x, y) ? '#4a5262' : '#20242c'
            ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell)
        }
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.font = 'bold 5px monospace'
    m.specials.forEach((sp, idx) => {
        const x = idx % m.w, y = Math.floor(idx / m.w)
        ctx.fillStyle = STALL[sp.kind] || '#c9a227'
        ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell)
        ctx.fillStyle = '#10131a'
        ctx.fillText(GLYPH[sp.kind] || '?', ox + x * cell + cell / 2, oy + y * cell + cell / 2 + 0.5)
    })
    ctx.fillStyle = '#7dffa0'
    ctx.fillRect(ox + st.x * cell - 1, oy + st.y * cell - 1, cell + 2, cell + 2)
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
}

// ---------------------------------------------------------- monster portraits ----
// Each art key is a distinct silhouette drawn procedurally, bobbing with t and
// flashing red on hit (hitFlash 0..1). Sized by caller via s (0..1 scale).
export function drawMonster(ctx, art, cx, cy, s, t, hitFlash = 0) {
    const bob = Math.sin(t / 220 + cx) * 3 * s
    const pal = {
        rat: '#7a5a3a', spider: '#2a2430', ratking: '#8a6a2a', slime: '#4ad14a', troll: '#5f9462',
        skelet: '#e8e8d8', ghost: '#bcd0e0', wight: '#7d6a8a', gargoyle: '#6a7080', orc: '#5a7a3a',
        warlord: '#b04040', gremlin: '#7aa02a', mage: '#6f86d8', demon: '#c03030', wraith: '#3a2a4a',
        mangar: '#6e4fa0',
    }[art] || '#c8b050'
    const flash = hitFlash > 0 ? `rgb(255,${Math.round(120 * (1 - hitFlash))},${Math.round(120 * (1 - hitFlash))})` : pal
    // Three-stop torch ramp (#8931): every portrait is lit from above by the
    // party's light — bright crown, true mid body, shaded feet — from the
    // monster's own palette, so each keeps its identity but gains volume.
    // A hit frame stays flat white-red; the ramp is for the idle look.
    let body = flash
    if (hitFlash <= 0) {
        const g = ctx.createLinearGradient(0, -28, 0, 28)
        g.addColorStop(0, shade(pal, 1.4)); g.addColorStop(0.55, pal); g.addColorStop(1, shade(pal, 0.5))
        body = g
    }
    // Breathing idle (#8931, ART.md bar 2): a slow squash-and-stretch under the
    // whole-body bob, phase-shifted per mob so a group never breathes in sync.
    const breathe = Math.sin(t / 340 + cx * 0.7) * 0.025
    ctx.save(); ctx.translate(cx, cy + bob); ctx.scale(s * (1 - breathe * 0.6), s * (1 + breathe))
    ctx.lineJoin = 'round'
    const E = () => { // shared eye glint
        ctx.fillStyle = body
    }
    switch (art) {
        case 'rat': case 'ratking': {
            // Rebuilt in parts (#8931): the first monster every party meets
            // gets a face — muzzle, inner ears, forepaws, whiskers, and a
            // tail that sways as the idle frame between attacks.
            const tail = Math.sin(t / 300 + cx * 0.5) * 4
            ctx.strokeStyle = shade(pal, 0.75); ctx.lineWidth = 3; ctx.lineCap = 'round'
            ctx.beginPath(); ctx.moveTo(16, 12); ctx.quadraticCurveTo(30 + tail, 8, 27 + tail, -6); ctx.stroke()
            ctx.lineCap = 'butt'
            ctx.fillStyle = body
            ctx.beginPath(); ctx.ellipse(0, 8, 20, 13, 0, 0, 7); ctx.fill()          // body
            ctx.beginPath(); ctx.arc(0, -8, 12, 0, 7); ctx.fill()                     // head
            ctx.beginPath(); ctx.arc(-9, -17, 5.5, 0, 7); ctx.arc(9, -17, 5.5, 0, 7); ctx.fill() // ears
            ctx.fillStyle = shade(pal, 1.5)
            ctx.beginPath(); ctx.arc(-9, -17, 3, 0, 7); ctx.arc(9, -17, 3, 0, 7); ctx.fill()     // inner ears
            ctx.beginPath(); ctx.ellipse(0, -3, 5, 4, 0, 0, 7); ctx.fill()            // muzzle
            ctx.fillStyle = '#241209'
            ctx.beginPath(); ctx.arc(0, -2, 1.6, 0, 7); ctx.fill()                    // nose
            ctx.beginPath(); ctx.arc(-5, -10, 2.2, 0, 7); ctx.arc(5, -10, 2.2, 0, 7); ctx.fill() // eyes
            ctx.fillStyle = '#fff'
            ctx.beginPath(); ctx.arc(-4.4, -10.8, 0.7, 0, 7); ctx.arc(5.6, -10.8, 0.7, 0, 7); ctx.fill()
            ctx.fillStyle = shade(pal, 0.7)
            ctx.beginPath(); ctx.ellipse(-8, 19, 3.5, 2.5, 0, 0, 7); ctx.ellipse(8, 19, 3.5, 2.5, 0, 0, 7); ctx.fill() // forepaws
            ctx.strokeStyle = shade(pal, 1.6); ctx.lineWidth = 1; ctx.globalAlpha = 0.7
            ctx.beginPath()
            ctx.moveTo(-3, -3); ctx.lineTo(-14, -6); ctx.moveTo(-3, -1); ctx.lineTo(-14, 0)
            ctx.moveTo(3, -3); ctx.lineTo(14, -6); ctx.moveTo(3, -1); ctx.lineTo(14, 0)
            ctx.stroke(); ctx.globalAlpha = 1
            if (art === 'ratking') { ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.moveTo(-10, -22); ctx.lineTo(-6, -30); ctx.lineTo(-2, -22); ctx.lineTo(2, -30); ctx.lineTo(6, -22); ctx.lineTo(10, -30); ctx.lineTo(12, -21); ctx.lineTo(-12, -21); ctx.closePath(); ctx.fill() }
            break
        }
        case 'spider': {
            ctx.strokeStyle = flash; ctx.lineWidth = 3
            for (let i = -2; i <= 2; i++) {
                if (i === 0) continue
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(i * 12, -14); ctx.lineTo(i * 16, 4); ctx.stroke()
                ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(i * 12, 18); ctx.lineTo(i * 16, 30); ctx.stroke()
            }
            ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.fill()
            ctx.fillStyle = '#ff3030'; ctx.beginPath(); ctx.arc(-4, -2, 2, 0, 7); ctx.arc(4, -2, 2, 0, 7); ctx.fill()
            break
        }
        case 'slime': {
            ctx.fillStyle = body; ctx.globalAlpha = 0.85
            ctx.beginPath(); ctx.moveTo(-20, 18); ctx.quadraticCurveTo(-22, -12, 0, -14); ctx.quadraticCurveTo(22, -12, 20, 18); ctx.closePath(); ctx.fill()
            ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-6, 0, 3, 0, 7); ctx.arc(6, 0, 3, 0, 7); ctx.fill()
            break
        }
        case 'troll': case 'orc': {
            ctx.fillStyle = body
            ctx.beginPath(); ctx.moveTo(-18, 24); ctx.lineTo(-14, -6); ctx.lineTo(14, -6); ctx.lineTo(18, 24); ctx.closePath(); ctx.fill()
            ctx.beginPath(); ctx.arc(0, -14, 13, 0, 7); ctx.fill()
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-7, -12); ctx.lineTo(-3, -6); ctx.lineTo(-9, -6); ctx.fill(); ctx.moveTo(7, -12); ctx.lineTo(3, -6); ctx.lineTo(9, -6); ctx.fill()
            ctx.fillStyle = '#180a0a'; ctx.beginPath(); ctx.arc(-5, -16, 2, 0, 7); ctx.arc(5, -16, 2, 0, 7); ctx.fill()
            break
        }
        case 'skelet': {
            ctx.fillStyle = body
            ctx.beginPath(); ctx.arc(0, -14, 12, 0, 7); ctx.fill()
            ctx.fillRect(-3, -6, 6, 26)
            ctx.strokeStyle = flash; ctx.lineWidth = 3
            ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(14, 2); ctx.moveTo(-12, 10); ctx.lineTo(12, 10); ctx.stroke()
            ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-5, -14, 3, 0, 7); ctx.arc(5, -14, 3, 0, 7); ctx.fill()
            break
        }
        case 'ghost': case 'wraith': {
            ctx.globalAlpha = 0.8
            ctx.fillStyle = body
            ctx.beginPath(); ctx.moveTo(-14, 24); ctx.quadraticCurveTo(-18, -16, 0, -18); ctx.quadraticCurveTo(18, -16, 14, 24);
            ctx.lineTo(7, 16); ctx.lineTo(2, 24); ctx.lineTo(-4, 16); ctx.lineTo(-9, 24); ctx.closePath(); ctx.fill()
            ctx.globalAlpha = 1; ctx.fillStyle = art === 'wraith' ? '#ff2040' : '#20304a'
            ctx.beginPath(); ctx.arc(-5, -8, 2.5, 0, 7); ctx.arc(5, -8, 2.5, 0, 7); ctx.fill()
            break
        }
        case 'gargoyle': {
            ctx.fillStyle = body
            ctx.beginPath(); ctx.moveTo(-16, 20); ctx.lineTo(-10, -8); ctx.lineTo(10, -8); ctx.lineTo(16, 20); ctx.closePath(); ctx.fill()
            ctx.beginPath(); ctx.moveTo(-12, -6); ctx.lineTo(-20, -20); ctx.lineTo(-6, -12); ctx.fill(); ctx.moveTo(12, -6); ctx.lineTo(20, -20); ctx.lineTo(6, -12); ctx.fill()
            ctx.beginPath(); ctx.arc(0, -12, 9, 0, 7); ctx.fill()
            ctx.fillStyle = '#ff8020'; ctx.beginPath(); ctx.arc(-4, -12, 2, 0, 7); ctx.arc(4, -12, 2, 0, 7); ctx.fill()
            break
        }
        case 'gremlin': {
            ctx.fillStyle = body
            ctx.beginPath(); ctx.arc(0, -8, 11, 0, 7); ctx.fill()
            ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(-15, -24); ctx.lineTo(-4, -16); ctx.fill(); ctx.moveTo(10, -12); ctx.lineTo(15, -24); ctx.lineTo(4, -16); ctx.fill()
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-4, -9, 2, 0, 7); ctx.arc(4, -9, 2, 0, 7); ctx.fill()
            ctx.fillRect(-8, 4, 16, 14)
            break
        }
        case 'mage': case 'wizard': {
            ctx.fillStyle = body
            ctx.beginPath(); ctx.moveTo(-16, 24); ctx.lineTo(-6, -6); ctx.lineTo(6, -6); ctx.lineTo(16, 24); ctx.closePath(); ctx.fill()
            ctx.beginPath(); ctx.moveTo(-12, -6); ctx.lineTo(0, -28); ctx.lineTo(12, -6); ctx.closePath(); ctx.fill()
            ctx.fillStyle = '#1a1a2a'; ctx.beginPath(); ctx.arc(0, -6, 6, 0, 7); ctx.fill()
            ctx.fillStyle = '#8fe0ff'; ctx.beginPath(); ctx.arc(-3, -7, 1.5, 0, 7); ctx.arc(3, -7, 1.5, 0, 7); ctx.fill()
            break
        }
        case 'warlord': {
            ctx.fillStyle = body
            ctx.beginPath(); ctx.moveTo(-20, 26); ctx.lineTo(-15, -4); ctx.lineTo(15, -4); ctx.lineTo(20, 26); ctx.closePath(); ctx.fill()
            ctx.beginPath(); ctx.arc(0, -12, 12, 0, 7); ctx.fill()
            ctx.fillStyle = '#2a1010'; ctx.fillRect(-11, -14, 22, 5)
            ctx.strokeStyle = '#d0b060'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(16, -18); ctx.lineTo(26, 8); ctx.stroke()
            ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-4, -11, 2, 0, 7); ctx.arc(4, -11, 2, 0, 7); ctx.fill()
            break
        }
        case 'demon': {
            ctx.fillStyle = body
            ctx.beginPath(); ctx.moveTo(-16, 22); ctx.lineTo(-12, -6); ctx.lineTo(12, -6); ctx.lineTo(16, 22); ctx.closePath(); ctx.fill()
            ctx.beginPath(); ctx.arc(0, -12, 11, 0, 7); ctx.fill()
            ctx.strokeStyle = flash; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-10, -18); ctx.lineTo(-16, -28); ctx.moveTo(10, -18); ctx.lineTo(16, -28); ctx.stroke()
            ctx.fillStyle = '#ffe040'; ctx.beginPath(); ctx.arc(-4, -12, 2, 0, 7); ctx.arc(4, -12, 2, 0, 7); ctx.fill()
            break
        }
        case 'mangar': {
            ctx.fillStyle = body
            ctx.beginPath(); ctx.moveTo(-22, 28); ctx.lineTo(-10, -6); ctx.lineTo(10, -6); ctx.lineTo(22, 28); ctx.closePath(); ctx.fill()
            ctx.beginPath(); ctx.arc(0, -12, 13, 0, 7); ctx.fill()
            ctx.beginPath(); ctx.moveTo(-11, -18); ctx.lineTo(-20, -34); ctx.lineTo(-6, -22); ctx.fill(); ctx.moveTo(11, -18); ctx.lineTo(20, -34); ctx.lineTo(6, -22); ctx.fill()
            ctx.fillStyle = '#120b1c'; ctx.beginPath(); ctx.arc(0, -12, 7, 0, 7); ctx.fill()
            ctx.fillStyle = '#b060ff'; ctx.beginPath(); ctx.arc(-4, -13, 2, 0, 7); ctx.arc(4, -13, 2, 0, 7); ctx.fill()
            ctx.strokeStyle = '#7040b0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(20, -22); ctx.lineTo(28, 16); ctx.stroke()
            break
        }
        default: {
            ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill()
        }
    }
    ctx.restore()
    E()
}

// monsters of a combat placed across the view, scaled by their band distance
export function drawCombatMobs(ctx, st, t) {
    if (!st.combat) return
    const alive = st.combat.mobs.map((m, i) => ({ m, i })).filter((x) => x.m.hp > 0)
    const n = alive.length
    alive.forEach((x, k) => {
        const frac = n === 1 ? 0.5 : (k + 1) / (n + 1)
        const cx = Math.round(VW * frac)
        const depthScale = Math.max(0.45, 1.5 - x.m.band * 0.28)
        const cy = Math.round(VH * 0.40)
        if (x.i === st.target) {
            ctx.strokeStyle = 'rgba(255,240,120,0.8)'; ctx.lineWidth = 2
            ctx.beginPath(); ctx.arc(cx, cy, 34 * depthScale, 0, 7); ctx.stroke()
        }
        const flash = x.m.flash || 0
        drawMonster(ctx, x.m.art, cx, cy, depthScale, t + k * 90, flash)
    })
}
