// JOUST — runtime art. Every sprite (riders, eggs, troll hand, stone, lava,
// sky) is drawn in code, Williams-arcade palette, no assets.

export const PAL = {
    p1: { knight: '#38b8f8', knightHi: '#c8f0fc', plume: '#f8f8f8', mount: '#b858f8', mountHi: '#ecc8f8', mountDark: '#6830a8', wing: '#8828c8', wingHi: '#b868d8', beak: '#f8d800' },
    p2: { knight: '#58f878', knightHi: '#c8fad8', plume: '#f8f8f8', mount: '#28a858', mountHi: '#8ce8ae', mountDark: '#145830', wing: '#187838', wingHi: '#3cc070', beak: '#f8d800' },
    bounder: { knight: '#f83800', knightHi: '#fcc070', plume: '#f8d800', mount: '#f8a800', mountHi: '#fcd860', mountDark: '#804800', wing: '#c06800', wingHi: '#e88018', beak: '#f8f8f8' },
    hunter: { knight: '#f8d800', knightHi: '#fcff8a', plume: '#f83800', mount: '#a85800', mountHi: '#d8a040', mountDark: '#542a00', wing: '#783800', wingHi: '#a06010', beak: '#f8f8f8' },
    shadow: { knight: '#181818', knightHi: '#3c3c60', plume: '#a800cc', mount: '#282850', mountHi: '#4a4a80', mountDark: '#121230', wing: '#141430', wingHi: '#2a2a50', beak: '#a8a8a8' },
}

const SPR = new Map()

function sprite(key, w, h, draw) {
    if (SPR.has(key)) return SPR.get(key)
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    g.imageSmoothingEnabled = false
    draw(g, w, h)
    SPR.set(key, c)
    return c
}

const px = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h) }

// The bare mount — wings, body, head, legs — with no knight. Shared by the
// rider sprite (knight painted on top) and the riderless buzzard that comes
// down for a hatchling (#10951). Wings vary by flap frame (0 raised,
// 1 spread/glide, 2 lowered) drawn as stepped 2-px bands so the flap reads as
// an arc, leading edge highlighted. Origin at the mount's centre.
function mountParts(g, cx, cy, p, frame) {
    // wing rows as [dy, x0, x1] (left side); the right side mirrors to
    // [-x1, -x0]. Raised sweeps up-and-out, glide spreads flat, lowered
    // sweeps down-and-out — three readable beats of one flap.
    const rows = frame === 0
        ? [[-4, -8, -4], [-6, -10, -5], [-8, -12, -6], [-10, -14, -7], [-12, -16, -8], [-14, -18, -9], [-16, -20, -10], [-18, -21, -12]]
        : frame === 2
            ? [[0, -8, -4], [2, -10, -5], [4, -12, -6], [6, -14, -7], [8, -16, -8], [10, -17, -10]]
            : [[-3, -14, -5], [-2, -19, -5], [-1, -21, -6]]
    // Each row is cut into 4 px feather segments with 1 px sky gaps, so a
    // wing reads as overlapping primaries at play distance instead of one
    // solid slab; every feather keeps its own lit leading edge.
    // (#7312: the glide frame was a featureless pancake.)
    const wing = (s) => {
        for (const [dy, x0, x1] of rows) {
            let a = x0
            while (a <= x1) {
                const b = Math.min(x1, a + 3)
                const sa = s < 0 ? a : -b
                const sb = s < 0 ? b : -a
                px(g, cx + sa, cy + dy, sb - sa + 1, 2, p.wing)
                // leading edge catches the light: hi column on the outer tip
                px(g, cx + (s < 0 ? a : sb), cy + dy, 1, 2, p.wingHi)
                a = b + 2 // 1 px sky gap between feathers
            }
        }
    }
    wing(-1)
    wing(1)

    // Glide underside (#8388): the spread frame was a 6 px fringe — depth-
    // less at play distance. Give the airfoil a shadow line under the inner
    // wing and drooped primaries at the tips, so the spread reads as a wing
    // seen slightly from above instead of a flat slab. Visual only.
    if (frame === 1) {
        // shadow line under the inner wing (body paints over the inner end)
        px(g, cx - 19, cy + 1, 13, 1, p.mountDark)
        px(g, cx + 7, cy + 1, 13, 1, p.mountDark)
        // drooped primaries at the tips + a dark trailing edge under them
        px(g, cx - 22, cy + 1, 4, 2, p.wing)
        px(g, cx + 19, cy + 1, 4, 2, p.wing)
        px(g, cx - 21, cy + 3, 3, 1, p.mountDark)
        px(g, cx + 19, cy + 3, 3, 1, p.mountDark)
    }

    // tail tapers back from the body (#8388: the old 2-px stubs vanished at
    // play distance — a longer taper with a dark tip reads as a tail)
    px(g, cx - 14, cy - 2, 5, 2, p.mount)
    px(g, cx - 16, cy - 1, 2, 2, p.mountDark)

    // mount body — hi shoulder cap + dark belly line. 8 px tall, not 6:
    // under the knight's 10 px torso the old body read as a thin plank
    // (#8388). Hitboxes are the abstract ellipse in sim.js (CFG.rx/ry),
    // so this is visual mass only.
    px(g, cx - 9, cy - 3, 18, 8, p.mount)
    px(g, cx - 9, cy - 3, 18, 1, p.mountHi)
    px(g, cx - 9, cy + 4, 18, 1, p.mountDark)

    // saddle block + strap: the knight sits ON something, not glued to the
    // mount's back (#7312)
    px(g, cx - 6, cy - 3, 12, 2, p.mountDark)
    px(g, cx - 6, cy - 3, 12, 1, p.knight)

    // head + swept-back crest (faces travel dir; index.jsx mirrors).
    // Crest steps stay at x >= cx+4 so the knight's torso (x cx-4..cx+3)
    // never covers them, and each step touches the next orthogonally.
    px(g, cx + 5, cy - 6, 2, 2, p.mount)
    px(g, cx + 4, cy - 8, 2, 2, p.mount)
    px(g, cx + 4, cy - 10, 1, 2, p.mountDark)
    px(g, cx + 7, cy - 6, 5, 6, p.mount)
    px(g, cx + 7, cy - 6, 5, 1, p.mountHi)
    px(g, cx + 9, cy - 4, 2, 2, '#101018')
    // hooked beak: upper mandible over a dark mouth slit over the lower
    px(g, cx + 12, cy - 2, 3, 2, p.beak)
    px(g, cx + 12, cy - 4, 4, 2, p.beak)
    px(g, cx + 12, cy - 2, 3, 1, '#101018')

    // legs tucked back in flight — short angled thighs with trailing feet,
    // not straight table-leg posts (#7312)
    // (legs ride 2 px lower so they stay clear of the taller body, #8388)
    px(g, cx - 4, cy + 5, 2, 2, p.wing)
    px(g, cx - 6, cy + 6, 2, 2, p.wing)
    px(g, cx - 7, cy + 7, 3, 1, p.mountDark)
    px(g, cx + 2, cy + 5, 2, 2, p.wing)
    px(g, cx + 1, cy + 7, 2, 2, p.wing)
    px(g, cx, cy + 8, 3, 1, p.mountDark)
}

// A rider, origin at the mount's centre: the bare mount with the knight and
// lance painted on top. Lance held upright — the jousting weapon.
export function riderSprite(kind, frame) {
    const p = PAL[kind] || PAL.p1
    return sprite(`rider-${kind}-${frame}`, 48, 48, (g, w, h) => {
        const cx = w / 2
        const cy = h / 2 + 8
        mountParts(g, cx, cy, p, frame)

        // knight torso with shoulder highlight + belt line (#7312)
        px(g, cx - 4, cy - 13, 7, 10, p.knight)
        px(g, cx - 4, cy - 13, 7, 2, p.knightHi)
        px(g, cx - 4, cy - 7, 7, 1, p.mountDark)

        // gauntlet arm ties the torso to the lance — no more floating spear (#7312)
        px(g, cx + 3, cy - 12, 3, 2, p.knight)
        px(g, cx + 3, cy - 12, 3, 1, p.knightHi)

        // helmet + hi cap + visor; plume trailed back as a thin ribbon
        px(g, cx - 1, cy - 18, 6, 5, '#c8c8d8')
        px(g, cx - 1, cy - 18, 6, 1, '#e8e8f8')
        px(g, cx + 3, cy - 16, 2, 2, '#101018')
        px(g, cx - 3, cy - 20, 2, 1, p.plume)
        px(g, cx - 4, cy - 19, 3, 1, p.plume)
        px(g, cx - 5, cy - 18, 2, 1, p.plume)

        // lance, held high in front of the knight: shaped as a weapon, not a
        // hair — a leaf head (point, waist, lit left edge, shaded right edge),
        // a socket row so the head never melts into the shaft, a two-tone round
        // shaft and a dark butt cap below the grip. Paint only: the joust
        // hitbox stays in sim.js, and the span matches the old hair tip-to-butt.
        const lx = cx + 6
        px(g, lx, cy - 32, 1, 2, '#f8f8f8')       // point
        px(g, lx - 1, cy - 30, 3, 1, '#e8e8f0')   // waist shoulder
        px(g, lx - 1, cy - 29, 3, 3, '#e8e8f0')   // leaf waist
        px(g, lx - 1, cy - 29, 1, 3, '#f8f8f8')   // lit left edge
        px(g, lx + 1, cy - 29, 1, 3, '#9898a8')   // shaded right edge
        px(g, lx, cy - 26, 2, 1, '#585868')       // socket: head meets shaft
        px(g, lx, cy - 25, 2, 15, '#e0d8c0')      // shaft body
        px(g, lx, cy - 25, 1, 15, '#f8f4e0')      // lit left column
        px(g, lx + 1, cy - 25, 1, 15, '#a89878')  // shaded right column
        // fist wrapped over the shaft at grip height (#7312)
        px(g, lx, cy - 12, 2, 2, p.knight)
        px(g, lx, cy - 12, 2, 1, p.knightHi)
        px(g, lx, cy - 10, 2, 2, '#585868')       // butt cap below the grip
    })
}

// The riderless buzzard (#10951): the same mount with no knight — it has one
// job, carrying a hatchling off. Flap frames match riderSprite's so the
// descent reads as the same creature mid-flight.
export function buzzardSprite(kind, frame) {
    const p = PAL[kind] || PAL.p1
    return sprite(`buzzard-${kind}-${frame}`, 48, 48, (g, w, h) => {
        mountParts(g, w / 2, h / 2 + 8, p, frame)
    })
}

// The stall punisher's pterodactyl (#10982): riderless, and NOT a buzzard —
// a prehistoric flyer with a long straight beak, a crest swept straight back
// off the skull, and membranous wings stretched over finger struts (the
// buzzard's feathered wing is a different creature). Same 48x48 convention as
// riderSprite (origin at cx, cy = h/2 + 8) and the same three flap beats
// (0 raised, 1 glide, 2 lowered) so index.jsx's frame picker drives it
// unchanged. Faces right; index.jsx mirrors on travel. Mossy green against
// the dusk sky — no rider palette comes close to it.
export function pteroSprite(frame) {
    return sprite(`ptero-${frame}`, 48, 48, (g, w, h) => {
        const cx = w / 2
        const cy = h / 2 + 8
        const body = '#6c9c50'
        const hi = '#a0cc78'
        const dark = '#385828'
        const membrane = '#548044'
        const horn = '#e8e0c0'

        // wing rows as [dy, x0, x1] on the left side, mirrored right — the
        // membrane is a solid stepped fan, and the LEADING edge carries the
        // dark finger strut (the bone the membrane stretches over), so the
        // wing reads as a pterodactyl wing and not a feathered slab.
        const rows = frame === 0
            ? [[-4, -7, -3], [-6, -9, -4], [-8, -11, -5], [-10, -13, -6], [-12, -15, -7], [-14, -17, -8], [-16, -18, -9]]
            : frame === 2
                ? [[2, -7, -3], [4, -9, -4], [6, -11, -5], [8, -13, -6], [10, -15, -7], [12, -17, -8]]
                : [[-2, -12, -4], [-1, -18, -4], [0, -23, -5]]
        const wing = (s) => {
            for (const [dy, x0, x1] of rows) {
                let a = x0
                while (a <= x1) {
                    const b = Math.min(x1, a + 4)
                    const sa = s < 0 ? a : -b
                    const sb = s < 0 ? b : -a
                    px(g, cx + sa, cy + dy, sb - sa + 1, 2, membrane)
                    a = b + 1
                }
                // strut: dark pixel at the outer tip of each band, plus the
                // leading-edge line for the raised/lowered arcs
                px(g, cx + (s < 0 ? x0 : -x1), cy + dy, 1, 2, dark)
            }
            // the arm bone: one dark line from the shoulder out to the tip
            if (frame !== 1) {
                const tipY = frame === 0 ? -16 : 12
                const tipX = frame === 0 ? -18 : -17
                for (let i = 0; i <= 6; i++) {
                    const t = i / 6
                    // the arm bone runs from the shoulder (-3) out to the wing
                    // tip the bands declare, so tipX/tipY are the line's end
                    // and not unused notes — and the two wings mirror exactly
                    const dx = -3 + t * (tipX + 3)
                    px(g, cx + (s < 0 ? Math.round(dx) : Math.round(-dx)), cy + Math.round(-2 + t * (tipY + 2)), 1, 2, dark)
                }
            }
        }
        wing(-1)
        wing(1)

        // body: a horizontal barrel, lit on the back, ink belly line
        px(g, cx - 8, cy - 3, 16, 7, body)
        px(g, cx - 8, cy - 3, 16, 1, hi)
        px(g, cx - 8, cy + 3, 16, 1, dark)

        // tail: a short taper with an ink tip
        px(g, cx - 12, cy - 1, 4, 2, body)
        px(g, cx - 14, cy, 2, 1, dark)

        // head + the long straight beak + the crest swept STRAIGHT back off
        // the skull (the pterodactyl's tell — the buzzard's crest curves)
        px(g, cx + 6, cy - 6, 5, 5, body)
        px(g, cx + 6, cy - 6, 5, 1, hi)
        // the crest: three bands sweeping straight back off the skull, each
        // edge-joined to the one before (overlapping x AND row) so it reads as
        // one ridge on the skull — corner-touching squares read as a floating
        // staircase at 1x, which is how the first cut looked on the shelf.
        px(g, cx + 6, cy - 8, 3, 2, horn)
        px(g, cx + 4, cy - 9, 3, 2, horn)
        px(g, cx + 2, cy - 10, 3, 2, horn)
        px(g, cx + 2, cy - 9, 1, 1, dark) // ink on the ridge's trailing edge
        // beak: upper mandible long and pointed, dark mouth slit, short lower
        px(g, cx + 11, cy - 4, 6, 2, horn)
        px(g, cx + 17, cy - 3, 3, 1, horn)
        px(g, cx + 11, cy - 2, 4, 1, '#b0a880')
        px(g, cx + 11, cy - 2, 3, 1, '#101018')
        // eye
        px(g, cx + 8, cy - 5, 1, 1, '#101018')

        // legs tucked under, small clawed feet trailing back
        px(g, cx - 3, cy + 4, 2, 2, dark)
        px(g, cx - 4, cy + 6, 3, 1, dark)
        px(g, cx + 2, cy + 4, 2, 2, dark)
        px(g, cx + 1, cy + 6, 3, 1, dark)
    })
}

// The hatchling (#10951): the small thing the shell cracked open — a chick
// buzzard, all eyes and down, no rider and no lance. 14x12, palette from the
// rider it will become. Feet at the sprite's bottom row (the sim's hatchling
// origin is its centre, feet +6).
export function hatchlingSprite(kind) {
    const p = PAL[kind] || PAL.p1
    return sprite(`hatchling-${kind}`, 14, 12, (g) => {
        // downy body: round blob, hi back, dark belly line
        px(g, 4, 3, 6, 1, p.mount)
        px(g, 3, 4, 8, 5, p.mount)
        px(g, 4, 4, 3, 2, p.mountHi)
        px(g, 4, 9, 6, 1, p.mountDark)
        // head bump with a fluff tuft + big eye + tiny beak
        px(g, 8, 2, 4, 4, p.mount)
        px(g, 9, 1, 2, 1, p.mountHi)
        px(g, 10, 3, 1, 1, '#101018')
        px(g, 12, 4, 2, 1, p.beak)
        // wing nub + tail nub
        px(g, 2, 5, 2, 3, p.wing)
        px(g, 1, 6, 1, 2, p.wingHi)
        px(g, 11, 8, 2, 2, p.mountDark)
        // feet
        px(g, 5, 10, 1, 2, p.beak)
        px(g, 8, 10, 1, 2, p.beak)
    })
}

export function eggSprite(kind, cracked) {
    const col = kind === 'bounder' ? '#58d8f8' : kind === 'hunter' ? '#f8b800' : '#a058f8'
    const dark = kind === 'bounder' ? '#2088a8' : kind === 'hunter' ? '#a86800' : '#6018a0'
    return sprite(`egg-${kind}-${cracked ? 1 : 0}`, 12, 14, (g) => {
        px(g, 3, 1, 6, 1, col)
        px(g, 2, 2, 8, 8, col)
        px(g, 1, 3, 10, 6, col)
        px(g, 3, 10, 6, 2, dark)
        px(g, 2, 4, 2, 4, dark)
        px(g, 4, 3, 2, 2, '#f8f8f8')
        if (cracked) {
            px(g, 5, 2, 1, 3, '#101010')
            px(g, 6, 5, 1, 2, '#101010')
            px(g, 4, 6, 1, 2, '#101010')
            px(g, 6, 7, 2, 1, '#101010')
        }
    })
}

// The troll hand is a HAND, not a pitchfork (#5255). The ledge slabs split the
// sprite in two windows when a hand is fully out: the top ~9 px (fingertips +
// thumb) and everything below the slab (forearm). So the design works per
// window — up top, staggered clawed fingers with clefts filled from the
// shorter tip down (prongs need sky between them; fingers share shadow) plus
// the thumb plane, which is what reads "hand"; below, a clean tapered forearm
// with the pit's ember kick at the lava line (wave 3's middle hand rises
// straight through the flame). The palm and its knuckle light serve the rise,
// when the whole hand is visible under the ledge. Stone stays cold; only the
// wrist carries warmth.
export function handSprite() {
    const raw = sprite('hand', 20, 34, (g) => {
        const g1 = '#b8b8c8'   // lit stone
        const g2 = '#787888'   // shade
        const g3 = '#484858'   // cleft / claw
        const h1 = '#d8d8e4'   // knuckle light

        // forearm: a wrist that jogs left into the elbow, not a pedestal shaft —
        // the silhouette must never hang a flat wide band below a ledge, or the
        // hand reads as a post again. Two-tone for roundness, ember-kissed base.
        px(g, 7, 18, 7, 5, g1)      // wrist, tucked under the slab
        px(g, 7, 18, 2, 5, g2)
        px(g, 12, 18, 2, 5, g2)
        px(g, 6, 23, 7, 4, g1)      // elbow jogs left
        px(g, 6, 23, 2, 4, g2)
        px(g, 11, 23, 2, 4, g2)
        px(g, 8, 27, 5, 7, g1)      // taper into the pit
        px(g, 8, 27, 1, 7, g2)
        px(g, 12, 27, 1, 7, g2)
        px(g, 8, 31, 5, 1, g3)
        px(g, 8, 32, 5, 1, '#f85800')
        px(g, 9, 33, 3, 1, '#f8a800')

        // palm: a fist on the rise — light on the knuckle line, shade under it,
        // creases broken short so the face never reads as a slot or a visor
        px(g, 2, 12, 16, 3, g1)
        px(g, 3, 15, 14, 3, g1)
        px(g, 2, 14, 16, 1, g2)
        px(g, 4, 17, 12, 1, g2)
        px(g, 16, 12, 2, 3, g2)
        px(g, 5, 13, 2, 1, g3)
        px(g, 10, 13, 3, 1, g3)

        // thumb: juts left at finger height — visible in the top window even
        // when the slab hides the palm; clawed tip, right edge in shadow
        px(g, 0, 5, 3, 8, g1)
        px(g, 2, 5, 1, 8, g2)
        px(g, 0, 4, 2, 1, g3)
        px(g, 0, 12, 2, 1, g2)

        // three fingers, staggered lengths; light from the left so each
        // finger's right edge falls into its cleft
        px(g, 3, 3, 3, 9, g1)    // index
        px(g, 7, 1, 3, 11, g1)   // middle
        px(g, 11, 4, 3, 8, g1)   // ring
        px(g, 5, 3, 1, 9, g2)
        px(g, 9, 1, 1, 11, g2)
        px(g, 13, 4, 1, 8, g2)
        // clefts: shadow from the shorter tip down — never sky, or the tips
        // above a ledge read as separate prongs again
        px(g, 6, 3, 1, 9, g3)
        px(g, 10, 4, 1, 8, g3)
        // claw tips: one dark row across each tip — rounded read at 3 px,
        // no machined square corners
        px(g, 3, 3, 3, 1, g3)
        px(g, 7, 1, 3, 1, g3)
        px(g, 11, 4, 3, 1, g3)
        // knuckle light where fingers meet the palm (the rise view)
        px(g, 3, 12, 3, 1, h1)
        px(g, 7, 12, 3, 1, h1)
        px(g, 11, 12, 3, 1, h1)
    })
    // #8388: a 1 px dark silhouette ring around the raw sprite, computed once.
    // At play scale the pale stone had no edge of its own, so against sky or
    // rock the hand read as ambiguous scenery; the ring separates it from
    // anything behind it. Raw stays at (1,1) so callers' width/2 centering holds.
    return sprite('hand-edge', 22, 36, (g) => {
        g.drawImage(raw, 1, 1)
        const d = raw.getContext('2d').getImageData(0, 0, 20, 34).data
        const solid = (xx, yy) => xx >= 0 && yy >= 0 && xx < 20 && yy < 34 && d[(yy * 20 + xx) * 4 + 3] > 0
        g.fillStyle = '#101018'
        for (let oy = 0; oy < 36; oy++) {
            for (let ox = 0; ox < 22; ox++) {
                const rx = ox - 1
                const ry = oy - 1
                if (solid(rx, ry)) continue
                let edge = false
                for (let dy = -1; dy <= 1 && !edge; dy++)
                    for (let dx = -1; dx <= 1 && !edge; dx++) edge = solid(rx + dx, ry + dy)
                if (edge) g.fillRect(ox, oy, 1, 1)
            }
        }
    })
}

// #8388 — the emergence anchor. The hand read as scenery because it hung in
// open air: no hole, no rubble, nothing tying it to the surface it climbs
// through. The fissure is the hole's lip (jagged, dark, deepest mid-span), the
// chips are stone the hand shoved aside when it broke through, and the embers
// are the hole still breathing heat. Paint-only: every hitbox stays in sim.js.
// #13317 item 3: the gray spawn pads — the cabinet's "gray spaces on top of
// the ledges" where riders materialize ("noted by the gray platforms", the
// arcade walkthrough). A flat cool-grey slab with a lit top edge and a slow
// glint, deliberately apart from the warm sandstone of the ride surfaces: the
// pads read as MARKED ground, not more rock. Original art, generated in code.
export function paintPads(ctx, pads, t) {
    if (!pads) return
    for (const [x, y] of pads) {
        const w = 30, h = 4
        const px = Math.round(x - w / 2), py = Math.round(y - h)
        ctx.fillStyle = '#3c3c46'
        ctx.fillRect(px, py + 1, w, h - 1)
        ctx.fillStyle = '#8c8c9c'
        ctx.fillRect(px, py, w, 2)
        // the glint rides the top edge while the wave is live — the eye finds
        // the spawn points before a rider does
        const gl = Math.floor(t / 20) % 10
        ctx.fillStyle = '#c8c8d8'
        ctx.fillRect(px + gl * 3, py, 3, 1)
    }
}

export function paintHandAnchor(ctx, x, surfY, t, out, lava) {
    const seed = (x * 7919) >>> 0
    const rnd = (n) => ((Math.imul(seed + n * 31, 2654435761) >>> 16) & 255) / 255
    // fissure lip: 13 px of jagged crack, one px deeper through the middle
    ctx.fillStyle = '#101018'
    for (let i = 0; i < 13; i++) {
        const d = 1 + Math.round(rnd(i) * 2) + (i > 4 && i < 9 ? 1 : 0)
        ctx.fillRect(x - 6 + i, surfY, 1, d)
    }
    // the far wall catches a shade pixel, so the crack has depth, not a slot
    ctx.fillStyle = '#383848'
    for (let i = 4; i < 9; i += 2) ctx.fillRect(x - 6 + i, surfY + 1, 1, 1)
    if (lava) {
        // over a well the lip is scorched black, not chipped stone
        ctx.fillStyle = '#282838'
        ctx.fillRect(x - 9, surfY, 2, 1)
        ctx.fillRect(x + 8, surfY, 2, 1)
    } else {
        ctx.fillStyle = '#8c7458'
        ctx.fillRect(x - 9, surfY - 1, 2, 1)
        ctx.fillRect(x + 8, surfY - 1, 2, 1)
        ctx.fillStyle = '#6c5848'
        ctx.fillRect(x - 11, surfY - 1, 1, 1)
        ctx.fillRect(x + 10, surfY - 1, 1, 1)
    }
    // rising embers: more while the hand is out, guttering to two when it rests
    const n = out ? 5 : 2
    for (let k = 0; k < n; k++) {
        const cyc = ((t * 0.9 + k * 53 + x) % 64) / 64
        if ((t + k * 7 + x) % 5 === 0) continue // gutter
        ctx.fillStyle = cyc > 0.66 ? '#f83800' : cyc > 0.33 ? '#f8a800' : '#f8d800'
        ctx.fillRect(x - 4 + ((rnd(k + 40) * 9) | 0), surfY - 1 - Math.round(cyc * 8), 1, cyc < 0.5 ? 2 : 1)
    }
}

// #8388 — while a hold leaves the forearm adrift above the surface, a narrow
// shadowed shaft ties the hand to its fissure: the limb's own shade falling
// into the hole, with heat crawling up one edge. Drawn only while the gap
// exists; never a hitbox, never a rule.
export function paintHandShaft(ctx, x, yTop, yBot, t) {
    const h = yBot - yTop
    for (let y = 0; y < h; y++) {
        const d = y / h
        ctx.fillStyle = d < 0.4 ? '#383848' : d < 0.75 ? '#282838' : '#181820'
        const w = d < 0.5 ? 3 : 2
        ctx.fillRect(x - (w >> 1), yTop + y, w, 1)
    }
    for (let k = 0; k < 2; k++) {
        if ((t + k * 3) % 4 === 0) continue // gutter
        ctx.fillStyle = k === 0 ? '#f85800' : '#f8a800'
        ctx.fillRect(x + (k === 0 ? -2 : 2), yTop + (((t * 0.7 + k * 41) % h) | 0), 1, 1)
    }
}

// Carved-rock derivation, pure of any canvas so joustcheck can audit it in
// Node. Every tile position carries its own chip: a chipped cap notch (the
// highlight is never a machined straight line), a STEPPED seam (no column ever
// carries a full-height vertical mortar — that was the girder), a broken
// strata line, an asymmetric mineral glint pair and one chisel facet. Seeded
// by tile index, so a long run of ledge never repeats its 16 px stamp.
export function stoneCarve(ti) {
    let s = (Math.imul(ti + 1, 2654435761) >>> 16) >>> 0
    const rnd = (m) => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 16) % m }
    const nx = 2 + rnd(10)            // cap notch start, 2..11
    const nw = 2 + rnd(3)             // notch width, 2..4
    const hiHalf = rnd(2) ? 0 : 8     // which half keeps the bright cap row
    const seamC = 5 + rnd(4)          // seam top column, 5..8
    const seamStep = rnd(2) ? 1 : -1  // the seam walks one column per two rows
    const seam = [[seamC, 2], [seamC, 3], [seamC + seamStep, 4], [seamC + seamStep, 5], [seamC, 6]]
    const strataRow = 3 + rnd(2)
    const gp = 3 + rnd(8)
    const gw = 2 + rnd(3)
    const fx = 1 + rnd(11)
    return {
        cap: { notch: [nx, nx + nw], hiHalf },
        seam,
        strata: { row: strataRow, gap: [gp, gp + gw] },
        facet: [[fx, 2], [fx + 1, 3], [fx + 2, 3], [fx + 3, 4]],
        glints: [[1 + rnd(13), 2 + rnd(2)], [6 + rnd(9), 5 + rnd(2)]],
        pit: [2 + rnd(12), 6],
    }
}

// Ridge silhouette height field, pure of any canvas so joustcheck can audit
// it in Node. The old sky ridge was `(x*seed)%37` sawtooth — identical
// triangles every 37 px, drawn as the only anti-aliased canvas-path stroke
// in an otherwise fillRect frame (#5952 art pass). This is seeded value
// noise: two octaves (broad hills ~41 px, crags ~9 px) with offsets that
// share no wavelength, quantized to 2 px steps, so paintSky draws it as
// integer columns and nothing tiles.
const hash1 = (n) => {
    let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b)
    h ^= h >>> 13
    h = Math.imul(h, 0xc2b2ae35)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
}
const smooth = (t) => t * t * (3 - 2 * t)

/**
 * Ridge height at column x for seed s: silhouette top measured up from its
 * base, in whole 2px steps. Deterministic — same (s, x) → same height.
 */
export function ridgeHeight(s, x) {
    const oct = (period, amp, off) => {
        const p = x / period + off
        const i = Math.floor(p)
        const t = smooth(p - i)
        const a = hash1(s * 131071 + i)
        const b = hash1(s * 131071 + i + 1)
        return (a + (b - a) * t) * amp
    }
    const h = oct(41, 26, s % 7) + oct(9, 8, (s * 3) % 11)
    return Math.round(h / 2) * 2
}

// Stone ledge: 8px of carved rock — chipped cap, stepped seam, broken strata,
// facet and glints from stoneCarve. Cracked variant for ledges that will not
// forgive a second visit. `ti` (tile index) picks the carve so neighbours differ.
export function stoneTile(cracked, warm = 0, ti = 0) {
    return sprite(`stone-${cracked ? 1 : 0}-${warm}-${ti}`, 16, 8, (g) => {
        const base = warm ? '#6c5848' : '#58606c'
        const lite = warm ? '#b09878' : '#a0b0c0'
        const mid = warm ? '#8c7458' : '#707c88'
        const c = stoneCarve(ti)
        px(g, 0, 0, 16, 8, base)
        // cap: bright row 0 everywhere but the chip notch; row 1 only on one
        // half, so the light falls unevenly across the stone
        const [nx0, nx1] = c.cap.notch
        for (let x = 0; x < 16; x++) {
            if (x >= nx0 && x < nx1) continue
            px(g, x, 0, 1, 1, lite)
            if ((x < 8) === (c.cap.hiHalf === 0)) px(g, x, 1, 1, 1, lite)
        }
        px(g, nx0, 1, nx1 - nx0, 1, base)
        px(g, nx0, 2, 1, 1, '#28303c')
        px(g, 0, 7, 16, 1, '#28303c')
        for (const [sx, sy] of c.seam) px(g, sx, sy, 1, 1, '#303840')
        const [g0, g1] = c.strata.gap
        px(g, 0, c.strata.row, g0, 1, '#404854')
        px(g, g1, c.strata.row, 16 - g1, 1, '#404854')
        for (const [fx, fy] of c.facet) px(g, fx, fy, 1, 1, mid)
        for (const [gx, gy] of c.glints) px(g, gx, gy, 1, 1, lite)
        px(g, c.pit[0], c.pit[1], 1, 1, '#38404c')
        if (cracked) {
            px(g, 4, 2, 1, 3, '#181c22')
            px(g, 5, 5, 1, 2, '#181c22')
            px(g, 10, 1, 1, 4, '#181c22')
            px(g, 11, 4, 2, 1, '#181c22')
        }
        if (warm > 0) {
            px(g, 0, 6, 16, 1, `rgba(248,120,0,${0.25 * warm})`)
        }
    })
}

// The belly of a floating ledge (#7312 gap 2): the carved cap band ended in
// one flat dark row, so against the sky the slab still read as a girder.
// This is the rock's shadowed underside — a dark junction row where the
// stone turns under, a pitted body, and a jagged break-off edge whose runs
// vary per tile, so no two ledges end alike and nothing hangs a flat band
// below a ledge. Pure of the canvas like stoneCarve, so joustcheck audits it
// in Node. Seeded on its own stream — the belly must not repeat the cap's
// carve, or the two bands would stamp as one machined piece.
export function ledgeBelly(ti) {
    let s = (Math.imul(ti + 7, 2246822519) >>> 16) >>> 0
    const rnd = (m) => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 16) % m }
    // break-off edge: 1-3px runs separated by 1-2px sky gaps; a run never
    // spans the tile, because one flat full-width line IS the girder tell
    const runs = []
    let x = rnd(2)
    let guard = 0
    while (x < 15 && guard++ < 12) {
        const w = 1 + rnd(3)
        const end = Math.min(16, x + w)
        if (end > x) runs.push([x, end])
        x = end + 1 + rnd(2)
    }
    const pits = [[rnd(14), 1 + rnd(2)], [rnd(14), 1 + rnd(2)]]
    const crack = rnd(3) ? -1 : 3 + rnd(10)
    return { runs, pits, crack }
}

export function slabUnderside(cracked, warm = 0, ti = 0) {
    return sprite(`under-${cracked ? 1 : 0}-${warm}-${ti}`, 16, 3, (g) => {
        const b = ledgeBelly(ti)
        const join = warm ? '#302014' : '#1c222c'
        const body = warm ? '#463222' : '#252c38'
        const deep = warm ? '#241608' : '#181c24'
        px(g, 0, 0, 16, 1, join)
        px(g, 0, 1, 16, 1, body)
        for (const [qx, qy] of b.pits) px(g, qx, qy, 1, 1, deep)
        for (const [x0, x1] of b.runs) px(g, x0, 2, x1 - x0, 1, deep)
        if (cracked && b.crack >= 0) px(g, b.crack, 0, 1, 3, deep)
        // crumble ledges hang over the lava wells: the belly catches a sliver
        // of their underlight, same law as the cap's warm rim
        if (warm > 0) px(g, 0, 2, 16, 1, `rgba(248,120,0,${0.22 * warm})`)
    })
}

const FONT = {
    '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '111', '001', '111'],
    '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'],
    '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'],
    A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'],
    C: ['011', '100', '100', '100', '011'], D: ['110', '101', '101', '101', '110'],
    E: ['111', '100', '111', '100', '111'], F: ['111', '100', '111', '100', '100'],
    G: ['011', '100', '101', '101', '011'], H: ['101', '101', '111', '101', '101'],
    I: ['111', '010', '010', '010', '111'], J: ['001', '001', '001', '101', '010'],
    K: ['101', '110', '100', '110', '101'], L: ['100', '100', '100', '100', '111'],
    M: ['101', '111', '111', '101', '101'], N: ['101', '111', '111', '111', '101'],
    O: ['010', '101', '101', '101', '010'], P: ['110', '101', '110', '100', '100'],
    Q: ['010', '101', '101', '110', '011'], R: ['110', '101', '110', '110', '101'],
    S: ['011', '000', '010', '001', '110'], T: ['111', '010', '010', '010', '010'],
    U: ['101', '101', '101', '101', '111'], V: ['101', '101', '101', '101', '010'],
    W: ['10001', '10001', '10101', '01010', '01110'], X: ['101', '101', '010', '101', '101'],
    Y: ['101', '101', '010', '010', '010'], Z: ['111', '001', '010', '100', '111'],
    '-': ['000', '000', '111', '000', '000'], ':': ['000', '010', '000', '010', '000'],
    '.': ['000', '000', '000', '000', '010'], '!': ['010', '010', '010', '000', '010'],
    ' ': ['000', '000', '000', '000', '000'], '?': ['110', '001', '010', '000', '010'],
}

// glyphs are 3 columns wide, except W (5) — a 3-wide W read as H.
const WIDE_GLYPHS = { W: 5 }
function glyphW(ch) { return (ch in WIDE_GLYPHS) ? WIDE_GLYPHS[ch] : 3 }

export function text5(ctx, str, x, y, color = '#fff', scale = 1) {
    ctx.fillStyle = color
    let cx = x
    for (const ch of String(str).toUpperCase()) {
        const glyph = FONT[ch] || FONT[' ']
        const gw = glyphW(ch)
        for (let r = 0; r < 5; r++) {
            for (let c = 0; c < gw; c++) {
                if (glyph[r][c] === '1') ctx.fillRect(cx + c * scale, y + r * scale, scale, scale)
            }
        }
        cx += (gw + 1) * scale
    }
    return cx
}

export function textWidth(str, scale = 1) {
    const s = String(str).toUpperCase()
    let w = 0
    for (let i = 0; i < s.length; i++) {
        w += glyphW(s[i]) * scale
        if (i < s.length - 1) w += scale
    }
    return w
}

// deterministic starfield: three depth tiers at fixed seeded positions. The
// old field was one population of white dots — every star the same 1-2 px at
// even density, and the 2 px ones were the brightest ones (size rode the
// twinkle phase, so stars strobed). Now the void has depth: a deep dim tier
// fills the whole sky, a mid tier sits below it, and a bright near tier
// lives in the upper sky with seeded 1 or 2 px sizes. Twinkle is
// brightness-only — size is seeded per star and never flickers, so stars
// breathe instead of strobing (#7312 gap 3).
const TIERS = []
{
    const defs = [
        // deep: dim, spans sky-to-horizon, the density floor
        { n: 46, y0: 6, y1: 150, cols: ['#4e4e7c', '#5a5a8a'], big: 0 },
        // mid: the depth step, upper two thirds
        { n: 22, y0: 6, y1: 120, cols: ['#8a8ab0', '#a8a8cc'], big: 0 },
        // near: bright, upper sky only, a third of them 2 px
        { n: 12, y0: 4, y1: 90, cols: ['#d8d8ee', '#f8f8f8'], big: 1 },
    ]
    let s = 20261013
    for (const d of defs) {
        for (let i = 0; i < d.n; i++) {
            s = (Math.imul(s, 1103515245) + 12345) >>> 0
            const x = (s >>> 8) % 256
            s = (Math.imul(s, 1103515245) + 12345) >>> 0
            const y = d.y0 + ((s >>> 8) % (d.y1 - d.y0))
            s = (Math.imul(s, 1103515245) + 12345) >>> 0
            const w = d.big && (s >>> 9) % 3 === 0 ? 2 : 1
            TIERS.push([x, y, w, d.cols, (x * 7 + y * 13) % 8])
        }
    }
}

export function paintSky(ctx, W, H, groundY, t) {
    // Dusk gradient: deep navy at the top, indigo mid, warm ember at the
    // horizon line — the gradient has to READ across the void, not just darken
    // toward the ground.
    // The ember ramp has to land ABOVE the far crest (topBase - 1.25 * 34 ≈
    // groundY - 55): every warm stop at or below groundY - 30 was painted and
    // then filled over by the ridge columns, so the dusk read as the shelf's
    // generic navy-and-stars night sky — the one look the look page forbids
    // (#12574). Stops ride the horizon line the ridges actually expose.
    const grd = ctx.createLinearGradient(0, 0, 0, groundY)
    grd.addColorStop(0, '#11113e')
    grd.addColorStop(0.34, '#2a2768')
    grd.addColorStop(0.55, '#42306e')
    grd.addColorStop(0.68, '#63406e')
    grd.addColorStop(0.82, '#8a4e54')
    grd.addColorStop(1, '#a25a4e')
    ctx.fillStyle = grd
    ctx.fillRect(0, 0, W, groundY)
    // a soft warm glow hugging the horizon line, behind the ridges: tall
    // enough that its top sits over the far crest, so the haze reads in the
    // sky gap the silhouettes leave, not only under them
    const glow = ctx.createLinearGradient(0, groundY - 44, 0, groundY)
    glow.addColorStop(0, 'rgba(252,170,80,0)')
    glow.addColorStop(0.5, 'rgba(252,174,84,0.22)')
    glow.addColorStop(1, 'rgba(252,178,88,0.45)')
    ctx.fillStyle = glow
    ctx.fillRect(0, groundY - 44, W, 44)
    // stars: the three depth tiers, fixed positions; twinkle steps
    // brightness between the tier's two tones by phase + time — never size,
    // never hide-and-show. The deep tier keeps the void from reading empty
    // near the horizon; the near tier's 2 px stars are the only ones that
    // get bigger, and they stay bigger across frames.
    for (const [x, y, w, cols, ph] of TIERS) {
        px(ctx, x, y, w, w, cols[(ph + (t >> 4)) % 2])
    }
    // distant mountain silhouettes, two ridges — pixel-native: every column
    // is an integer fillRect from the ridgeHeight field, and the haze rim is
    // a 1px row on the column tops, so the sky keeps the frame's fillRect
    // discipline (the old sawtooth path/stroke repeated every 37 px, #5952)
    // A ridge is land, not a paper cut-out: base sheet + a 2 px crest band in
    // the ridge's own hi tone (volume under the lit crest) + seeded strata
    // speckle in the body (grain at the era's density, same LCG discipline as
    // the star echo row) + the horizon light on the crest at a readable alpha.
    // Flat bands only — no gradients, no strokes; the fillRect discipline holds.
    const ridge = (col, hi, lo, rim, seed, topBase, scale) => {
        const tops = []
        ctx.fillStyle = col
        for (let x = 0; x < W; x++) {
            const top = Math.round((topBase - ridgeHeight(seed, x) * scale) / 2) * 2
            tops.push(top)
            ctx.fillRect(x, top, 1, groundY - top)
        }
        ctx.fillStyle = hi
        for (let x = 0; x < W; x++) ctx.fillRect(x, tops[x] + 1, 1, 2)
        let s = seed >>> 0
        ctx.fillStyle = lo
        for (let x = 0; x < W; x++) {
            const depth = groundY - tops[x]
            for (let k = 0; k < 3; k++) {
                s = (Math.imul(s, 1103515245) + 12345) >>> 0
                if ((s >> 8) % 3 !== 0) continue
                const dy = 4 + (s % Math.max(1, depth - 4))
                ctx.fillRect(x, tops[x] + dy, 1, 1)
            }
        }
        // the horizon light catches the peaks, so the ridge reads as a
        // silhouette, not a cut-out
        ctx.fillStyle = rim
        for (let x = 0; x < W; x++) ctx.fillRect(x, tops[x], 1, 1)
    }
    // Atmospheric second layer (#7312 gap 4): the farthest range, read through
    // the dusk haze so the backdrop is three planes, not one flat silhouette.
    // Aerial perspective: distant land is the LIGHTEST value in the frame —
    // backlit distance catches the horizon light — so the near ridges below
    // read as dark silhouettes against it. Broader hills (the height field
    // sampled at half rate), no strata grain (distance dissolves texture),
    // one soft warm rim on the crest. Flat bands, integer columns — the
    // fillRect discipline holds.
    const far = (col, hi, rim, seed, topBase, scale) => {
        const tops = []
        ctx.fillStyle = col
        for (let x = 0; x < W; x++) {
            const top = Math.round((topBase - ridgeHeight(seed, x >> 1) * scale) / 2) * 2
            tops.push(top)
            ctx.fillRect(x, top, 1, groundY - top)
        }
        ctx.fillStyle = hi
        for (let x = 0; x < W; x++) ctx.fillRect(x, tops[x] + 1, 1, 2)
        ctx.fillStyle = rim
        for (let x = 0; x < W; x++) ctx.fillRect(x, tops[x], 1, 1)
    }
    // Hue sits at blue-violet (~258°), not mauve (~282°): P1's mount magenta
    // (~276°) flew into the old band and vanished against it (#8388). Value
    // and warm rim unchanged — aerial perspective still holds.
    // Rims carry the horizon light now that the ember ramp reads above the
    // crests (#12574): a 1 px catch-line at 0.4 alpha vanished against the
    // violet, so the near ranges take a stronger catch and the far one keeps
    // its haze-softened 0.4.
    far('#615089', '#71609a', 'rgba(252,178,88,0.40)', 31337, groundY - 12, 1.25)
    ridge('#241c50', '#2e2560', '#1b1440', 'rgba(252,178,88,0.52)', 7919, groundY - 10, 1)
    ridge('#2e2258', '#392b6a', '#251b48', 'rgba(252,178,88,0.34)', 104729, groundY - 6, 0.62)
}

export function paintLava(ctx, x0, x1, top, H, t) {
    const h = Math.max(4, H - top)
    // hot at a glance top-to-bottom: the hazard band is only ~12 px tall, so a
    // near-black floor read as empty sky. Deep ember stays below, never night.
    const grd = ctx.createLinearGradient(0, top, 0, H)
    grd.addColorStop(0, '#f8a800')
    grd.addColorStop(0.55, '#f83800')
    grd.addColorStop(1, '#a02000')
    ctx.fillStyle = grd
    ctx.fillRect(x0, top, x1 - x0, H - top)
    // two molten bands drifting opposite ways — flat hot colour, era shimmer
    for (let x = x0; x < x1; x += 4) {
        const b = ((x * 31 + t) >> 4) % 3
        if (b === 0) px(ctx, x, top + 2 + ((((x >> 2) + t) >> 5) % 2), 3, 1, '#f8d800')
        else if (b === 2) px(ctx, x + 1, top + Math.max(3, h - 4) + (((x + t) >> 6) % 2), 2, 1, '#f85800')
    }
    // rising bubbles seeded per column, popping sparks at the crust line
    for (let x = x0 + 2; x < x1 - 1; x += 7) {
        const ph = ((x * 1103515245 + 12345) >>> 8) % 60
        const y = H - 1 - (((t >> 1) + ph) % Math.max(6, h - 1))
        if (y > top + 1) {
            px(ctx, x, y, 2, 2, '#f8d800')
            if (y <= top + 3) px(ctx, x - 1, y - 2, 1, 1, '#f8e000')
        }
    }
    // flicker crust
    for (let x = x0; x < x1; x += 6) {
        const ph = ((x * 31 + t) >> 3) % 5
        if (ph === 0) px(ctx, x, top + 1 + ((x + t >> 4) % 3) * 2, 4, 1, '#f8e000')
        else if (ph === 3) px(ctx, x + 2, top + 4 + ((x * 7 + t >> 5) % 4) * 2, 3, 1, '#a02000')
    }
    px(ctx, x0, top, x1 - x0, 1, '#f8f800')
}

// Bedrock under the ground row (#6516): the arena is cut into stone, not
// floated over a void. Paint-only stratum from the lava crust line to the
// canvas floor; paintLava punches the wells through it afterwards, so only
// the pit-facing walls need the ember light.
export function paintBedrock(ctx, W, top, H, pits, t) {
    const h = H - top
    // cool stone, always lit from above by the slab line
    const grd = ctx.createLinearGradient(0, top, 0, H)
    grd.addColorStop(0, '#333a4c')
    grd.addColorStop(0.45, '#262b39')
    grd.addColorStop(1, '#161922')
    ctx.fillStyle = grd
    ctx.fillRect(0, top, W, h)
    // strata seams in stoneTile's carve language: dashed, never solid
    for (const [ry, col] of [[2, '#3c4356'], [6, '#1d212c']]) {
        for (let x = 0; x < W; x += 3) {
            if (((x * 7 + ry * 13) >> 3) % 4 === 0) continue
            px(ctx, x, top + ry, 2, 1, col)
        }
    }
    // The ground/bedrock seam was one unbroken horizontal across the frame —
    // the last machined line in a carved rock. Seeded shadow chips bite the
    // seam so the boundary reads as a rock line; wells skip (their crust is
    // the bright line paintLava owns).
    let sm = 7919
    for (let x = 0; x < W; x += 3) {
        sm = (Math.imul(sm, 1103515245) + 12345) >>> 0
        if ((sm >> 11) % 4 !== 0) continue
        if (pits.some(([a, b]) => x >= a - 2 && x < b + 2)) continue
        const w = 2 + (sm >> 9) % 3
        // stoneCarve's language: every bite carries a lit lip, so the chip
        // reads on the cold stone as well as on the glow-warmed seam
        px(ctx, x, top, w, 1, '#4a5166')
        px(ctx, x, top + 1, w, 1 + (sm >> 12) % 2, '#141720')
    }
    // grain specks — deterministic seed, breathe by brightness only
    let sd = 4194301
    for (let i = 0; i < 90; i++) {
        sd = (Math.imul(sd, 1103515245) + 12345) >>> 0
        const gx = sd % W
        sd = (Math.imul(sd, 1103515245) + 12345) >>> 0
        const gy = sd % h
        const tw = ((t >> 5) + gx + gy) % 7
        if (tw === 0) continue
        px(ctx, gx, top + gy, 1, 1, tw === 1 ? '#454d62' : '#20242f')
    }
    // ember-lit pit walls: the bedrock columns facing each well catch the
    // lava light, falling off with distance
    for (const [x0, x1] of pits) {
        for (let d = 0; d < 6; d++) {
            const a = 0.4 - d * 0.06
            if (a <= 0) break
            const lx = x0 - 1 - d
            if (lx >= 0) px(ctx, lx, top, 1, h, `rgba(248,110,0,${a})`)
            const rx = x1 + d
            if (rx < W) px(ctx, rx, top, 1, h, `rgba(248,110,0,${a * 0.85})`)
        }
        // sparks licking up the walls, seeded per well
        for (const wx of [x0 - 1, x1]) {
            if (wx < 0 || wx >= W) continue
            const ph = ((wx * 1103515245 + 977) >>> 9) % 14
            px(ctx, wx, top + (((t >> 2) + ph) % 8), 1, 1, '#f8a030')
            px(ctx, wx, top, 1, 1, '#f87818')
        }
        // #10606: the well walls were two machined vertical light lines. Chip
        // them in stoneCarve's language — seeded lip+ink bites into the bedrock
        // beside the well — static per well (no t), so nothing shimmers between
        // frames. The ink tone reads on the glow column and the cold stone alike.
        let cs = (Math.imul(x0 + 1, 2654435761) >>> 0)
        for (let y = top + 3; y < H - 3; y += 2) {
            cs = (Math.imul(cs, 1103515245) + 12345) >>> 0
            if ((cs >> 10) % 2 === 0) {
                const w = 1 + (cs >> 8) % 2
                const dy = (cs >> 12) % 2
                px(ctx, x0 - 1 - w, y + dy, w, 1, '#3c4356')
                px(ctx, x0 - 1 - w, y + dy + 1, w, 1, '#0d0f16')
                px(ctx, x0 - 1, y + dy, 1, 2, '#0d0f16')
            }
            cs = (Math.imul(cs, 1103515245) + 12345) >>> 0
            if ((cs >> 10) % 2 === 0) {
                const w = 1 + (cs >> 8) % 2
                const dy = (cs >> 12) % 2
                px(ctx, x1 + 1, y + dy, w, 1, '#3c4356')
                px(ctx, x1 + 1, y + dy + 1, w, 1, '#0d0f16')
                px(ctx, x1, y + dy, 1, 2, '#0d0f16')
            }
        }
    }
}

// tiny knight glyph for the lives row
export function lifeGlyph(ctx, x, y, col) {
    // #7356 gap 5: the life count read as one purple ribbon — the old glyph's
    // 11px footprint overlapped the next life's at the 10px HUD pitch, and a
    // flat fill gave each life no structure of its own. Now it speaks the rider
    // sprite's language (lit crest, wing over the back, head with eye, beak,
    // lit crown over the mount colour over an ink belly line) inside an 8px
    // slot, so the pitch leaves a sky gap between lives and the count reads at
    // a glance. Paint-only.
    const lit = '#c8c8d8'
    const ink = '#101018'
    px(ctx, x + 4, y, 2, 1, lit)            // crest catch-light, swept back
    px(ctx, x + 1, y + 1, 2, 2, col)        // wing raised over the back
    px(ctx, x + 4, y + 1, 3, 2, col)        // head
    px(ctx, x + 5, y + 2, 1, 1, ink)        // eye
    px(ctx, x + 7, y + 2, 1, 1, '#f8d800')  // beak
    px(ctx, x + 1, y + 3, 6, 1, lit)        // lit shoulder crown
    px(ctx, x + 1, y + 4, 6, 1, col)        // mount body
    px(ctx, x + 1, y + 5, 6, 1, ink)        // belly shadow line
}
